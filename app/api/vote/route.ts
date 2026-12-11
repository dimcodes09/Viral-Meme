import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { ENDS_AT, type Side } from "@/lib/config";
import { addVote, bumpRateLimit, getScore, StoreUnavailable } from "@/lib/store";

const COOKIE = "av_side";
const WINDOW_SEC = 600;
// Phones on the same mobile network or campus Wi-Fi share one address,
// so the per-network cap is generous. The cookie handles one-per-device.
const MAX_PER_WINDOW = 40;

function isSide(v: unknown): v is Side {
  return v === "w" || v === "e";
}

export async function POST(req: NextRequest) {
  let side: unknown;
  try {
    side = (await req.json())?.side;
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  if (!isSide(side)) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  if (Date.now() >= ENDS_AT) {
    return Response.json({ error: "closed" }, { status: 403 });
  }

  try {
    const prior = req.cookies.get(COOKIE)?.value;
    // The one-vote lock is skipped in local development so the flow can be replayed.
    if (isSide(prior) && process.env.NODE_ENV === "production") {
      return Response.json({ ok: true, already: true, side: prior, score: await getScore() });
    }

    // Only a short-lived, one-way hash of the address is kept, for 10 minutes.
    const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
    const key = createHash("sha256").update(`av:${ip}`).digest("hex").slice(0, 24);
    const used = await bumpRateLimit(key, WINDOW_SEC);
    if (used > MAX_PER_WINDOW) {
      return Response.json({ error: "slow_down" }, { status: 429 });
    }

    const raw = (req.headers.get("x-vercel-ip-country") ?? "").toUpperCase();
    const country = /^[A-Z]{2}$/.test(raw) ? raw : "ZZ";
    await addVote(side, country);

    const res = Response.json({ ok: true, already: false, side, score: await getScore() });
    const maxAge = 60 * 60 * 24 * 60;
    const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
    res.headers.append(
      "Set-Cookie",
      `${COOKIE}=${side}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure}`,
    );
    return res;
  } catch (err) {
    const status = err instanceof StoreUnavailable ? 503 : 500;
    return Response.json({ error: "unavailable" }, { status });
  }
}
