import { ENDS_AT, type CountryRow, type Score, type Side } from "./config";

/**
 * Counter storage. In production this talks to Upstash Redis over its REST
 * API (no SDK needed). In local dev without credentials it falls back to an
 * in-memory map so the site can be built and tested offline.
 */

const URL_ = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
const TOKEN =
  process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;

export const hasRedis = Boolean(URL_ && TOKEN);
const allowMemory = process.env.NODE_ENV !== "production";

export class StoreUnavailable extends Error {}

type Cmd = (string | number)[];

async function pipeline(cmds: Cmd[]): Promise<unknown[]> {
  const res = await fetch(`${URL_}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(cmds),
    cache: "no-store",
  });
  if (!res.ok) throw new StoreUnavailable(`redis ${res.status}`);
  const out = (await res.json()) as { result?: unknown; error?: string }[];
  return out.map((r) => {
    if (r.error) throw new StoreUnavailable(r.error);
    return r.result;
  });
}

// ---- in-memory fallback (dev only) ----
type Mem = {
  w: number;
  e: number;
  cw: Map<string, number>;
  ce: Map<string, number>;
  rl: Map<string, { n: number; exp: number }>;
};
const g = globalThis as unknown as { __avMem?: Mem };
function mem(): Mem {
  if (!allowMemory) throw new StoreUnavailable("no store configured");
  g.__avMem ??= { w: 0, e: 0, cw: new Map(), ce: new Map(), rl: new Map() };
  return g.__avMem;
}

function topCountries(
  cw: Record<string, number>,
  ce: Record<string, number>,
): CountryRow[] {
  const codes = new Set([...Object.keys(cw), ...Object.keys(ce)]);
  return [...codes]
    .map((code) => ({ code, w: cw[code] ?? 0, e: ce[code] ?? 0 }))
    .sort((a, b) => b.w + b.e - (a.w + a.e))
    .slice(0, 8);
}

function hashToRecord(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (Array.isArray(v)) {
    for (let i = 0; i + 1 < v.length; i += 2) out[String(v[i])] = Number(v[i + 1]) || 0;
  } else if (v && typeof v === "object") {
    for (const [k, n] of Object.entries(v)) out[k] = Number(n) || 0;
  }
  return out;
}

export async function getScore(): Promise<Score> {
  if (hasRedis) {
    const [w, e, cw, ce] = await pipeline([
      ["GET", "av:w"],
      ["GET", "av:e"],
      ["HGETALL", "av:cw"],
      ["HGETALL", "av:ce"],
    ]);
    return {
      w: Number(w) || 0,
      e: Number(e) || 0,
      countries: topCountries(hashToRecord(cw), hashToRecord(ce)),
      endsAt: ENDS_AT,
    };
  }
  const m = mem();
  return {
    w: m.w,
    e: m.e,
    countries: topCountries(Object.fromEntries(m.cw), Object.fromEntries(m.ce)),
    endsAt: ENDS_AT,
  };
}

/** Returns how many votes this network has cast in the current window. */
export async function bumpRateLimit(key: string, windowSec: number): Promise<number> {
  if (hasRedis) {
    const [n] = await pipeline([
      ["INCR", `av:rl:${key}`],
      ["EXPIRE", `av:rl:${key}`, windowSec, "NX"],
    ]);
    return Number(n) || 0;
  }
  const m = mem();
  const now = Date.now();
  const cur = m.rl.get(key);
  if (!cur || cur.exp < now) {
    m.rl.set(key, { n: 1, exp: now + windowSec * 1000 });
    return 1;
  }
  cur.n += 1;
  return cur.n;
}

export async function addVote(side: Side, country: string): Promise<void> {
  if (hasRedis) {
    await pipeline([
      ["INCR", `av:${side}`],
      ["HINCRBY", `av:c${side}`, country, 1],
    ]);
    return;
  }
  const m = mem();
  m[side] += 1;
  const map = side === "w" ? m.cw : m.ce;
  map.set(country, (map.get(country) ?? 0) + 1);
}
