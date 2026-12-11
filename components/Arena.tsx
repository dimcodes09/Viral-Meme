"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ENDS_AT, type Score, type Side } from "@/lib/config";

const NAME: Record<Side, string> = { w: "Washington", e: "Ezhuthachan" };

const CHANTS: Record<Side, string[]> = {
  w: [
    "Absolute Washington",
    "WASHINGTON",
    "washington.",
    "Washington 🦅",
    "absolute washington 🇺🇸",
    "Washington!!!",
    "it was always washington",
  ],
  e: [
    "Absolute Ezhuthachan",
    "എഴുത്തച്ഛൻ",
    "EZHUTHACHAN 🔥",
    "ezhuthachan.",
    "🦜 Ezhuthachan",
    "mallus assemble",
    "Absolute എഴുത്തച്ഛൻ",
    "Ezhuthachan!!!",
  ],
};

type Stage = "intro" | "choose" | "locking" | "results";

const LS_KEY = "av_side";
const SS_INTRO = "av_intro";
const POLL_MS = 3000;
const LOCK_MS = 1500;

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const fmt = (n: number) => n.toLocaleString("en-US");
const pad = (n: number) => String(n).padStart(2, "0");

function flag(code: string) {
  if (!/^[A-Z]{2}$/.test(code) || code === "ZZ") return "🌍";
  return String.fromCodePoint(...[...code].map((c) => 0x1f1a5 + c.charCodeAt(0)));
}

let regionNames: Intl.DisplayNames | null = null;
function countryName(code: string) {
  if (code === "ZZ") return "Somewhere";
  try {
    regionNames ??= new Intl.DisplayNames(["en"], { type: "region" });
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
}

/** Number that rolls toward its target instead of jumping. */
function Rolling({ value, from }: { value: number; from?: number }) {
  const [shown, setShown] = useState(from ?? value);
  const cur = useRef(from ?? value);
  useEffect(() => {
    const start = cur.current;
    if (start === value) return;
    if (reduced()) {
      cur.current = value;
      setShown(value);
      return;
    }
    const t0 = performance.now();
    const dur = 900;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / dur);
      const v = Math.round(start + (value - start) * (1 - Math.pow(1 - p, 3)));
      cur.current = v;
      setShown(v);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{fmt(shown)}</>;
}

function useCountdown() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  if (now === null) return { ready: false, over: false, d: 0, h: 0, m: 0, s: 0 };
  const sec = Math.floor(Math.max(0, ENDS_AT - now) / 1000);
  return {
    ready: true,
    over: sec === 0,
    d: Math.floor(sec / 86400),
    h: Math.floor((sec % 86400) / 3600),
    m: Math.floor((sec % 3600) / 60),
    s: sec % 60,
  };
}

export default function Arena() {
  const [stage, setStage] = useState<Stage>("intro");
  const [phase, setPhase] = useState(0); // intro beats: 0, 1, 2 then done
  const [introGone, setIntroGone] = useState(false);
  const [score, setScore] = useState<Score | null>(null);
  const [mine, setMine] = useState<Side | null>(null);
  const [lock, setLock] = useState<Side | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [sicnorp, setSicnorp] = useState(false);
  const [shake, setShake] = useState(false);
  const fxRef = useRef<HTMLDivElement>(null);
  const savedRef = useRef<Side | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const lastVoteAt = useRef(0);
  const cd = useCountdown();

  // ---- opening sequence ----
  const enter = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    sessionStorage.setItem(SS_INTRO, "1");
    setPhase(3);
    setStage(savedRef.current || Date.now() >= ENDS_AT ? "results" : "choose");
    setTimeout(() => setIntroGone(true), 480);
  }, []);

  useEffect(() => {
    // localhost only: /?fresh replays the whole thing as a first-time visitor.
    if (location.hostname === "localhost" && location.search.includes("fresh")) {
      localStorage.removeItem(LS_KEY);
      sessionStorage.removeItem(SS_INTRO);
    }
    const saved = localStorage.getItem(LS_KEY);
    if (saved === "w" || saved === "e") {
      savedRef.current = saved;
      setMine(saved);
    }
    if (reduced() || sessionStorage.getItem(SS_INTRO)) {
      enter();
      return;
    }
    timers.current = [
      setTimeout(() => setPhase(1), 950),
      setTimeout(() => setPhase(2), 2000),
      setTimeout(enter, 3650),
    ];
    return () => timers.current.forEach(clearTimeout);
  }, [enter]);

  // ---- live score ----
  const pull = useCallback(async () => {
    try {
      const res = await fetch("/api/score", { cache: "no-store" });
      if (!res.ok) return;
      const next = (await res.json()) as Score;
      // Right after voting, a cached reply can lag behind; never show a
      // number lower than the one the voter has already seen.
      setScore((prev) =>
        prev && Date.now() - lastVoteAt.current < 8000
          ? { ...next, w: Math.max(next.w, prev.w), e: Math.max(next.e, prev.e) }
          : next,
      );
    } catch {
      /* offline: keep the last score */
    }
  }, []);

  useEffect(() => {
    pull();
    const id = setInterval(() => {
      if (document.visibilityState === "visible") pull();
    }, POLL_MS);
    const onVis = () => document.visibilityState === "visible" && pull();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [pull]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(id);
  }, [toast]);

  // ---- effects ----
  const burst = useCallback((side: Side, x: number, y: number) => {
    navigator.vibrate?.(20);
    if (reduced()) return;
    const layer = fxRef.current;
    if (layer) {
      for (let i = 0; i < 18 && layer.childElementCount < 60; i++) {
        const el = document.createElement("span");
        const list = CHANTS[side];
        el.textContent = list[Math.floor(Math.random() * list.length)];
        el.className = `chip chip-burst chip-${side}`;
        el.style.left = `${x}px`;
        el.style.top = `${y}px`;
        const ang = Math.random() * Math.PI * 2;
        const dist = 90 + Math.random() * 190;
        el.style.setProperty("--dx", `${Math.cos(ang) * dist}px`);
        el.style.setProperty("--dy", `${Math.sin(ang) * dist}px`);
        el.style.setProperty("--rot", `${(Math.random() - 0.5) * 50}deg`);
        el.style.setProperty("--dur", `${900 + Math.random() * 500}ms`);
        el.addEventListener("animationend", () => el.remove());
        layer.appendChild(el);
      }
    }
    setShake(true);
    setTimeout(() => setShake(false), 420);
  }, []);

  // The comment section, drifting up behind each fighter.
  useEffect(() => {
    if (stage !== "choose" && stage !== "results") return;
    if (reduced()) return;
    const id = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const side: Side = Math.random() < 0.5 ? "w" : "e";
      const host = document.querySelector<HTMLElement>(`[data-side="${side}"] .chips`);
      if (!host || host.childElementCount > 5) return;
      const r = host.getBoundingClientRect();
      const el = document.createElement("span");
      const list = CHANTS[side];
      el.textContent = list[Math.floor(Math.random() * list.length)];
      el.className = `chip chip-${side}`;
      el.style.left = `${8 + Math.random() * Math.max(10, r.width - 150)}px`;
      el.style.top = `${r.height * (0.4 + Math.random() * 0.3)}px`;
      el.style.setProperty("--dx", `${(Math.random() - 0.5) * 30}px`);
      el.style.setProperty("--dy", `${-(110 + Math.random() * 120)}px`);
      el.style.setProperty("--rot", `${(Math.random() - 0.5) * 12}deg`);
      el.style.setProperty("--dur", `${2600 + Math.random() * 1600}ms`);
      el.addEventListener("animationend", () => el.remove());
      host.appendChild(el);
    }, 650);
    return () => clearInterval(id);
  }, [stage]);

  // ---- voting ----
  const vote = useCallback(
    async (side: Side, ev: React.MouseEvent) => {
      const px = ev.clientX || window.innerWidth / 2;
      const py = ev.clientY || window.innerHeight / 2;
      if (stage === "results") {
        if (mine === side) burst(side, px, py);
        else if (mine) setToast(`you locked in ${NAME[mine]}. no switching sides.`);
        return;
      }
      if (stage !== "choose") return;

      // The lock-in plays straight away; the request runs underneath it.
      const t0 = Date.now();
      setLock(side);
      setStage("locking");
      burst(side, px, py);
      try {
        const res = await fetch("/api/vote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ side }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setStage("choose");
          setLock(null);
          setToast(
            res.status === 429
              ? "too many votes from your network. try again in a few minutes."
              : res.status === 403
                ? "voting is closed."
                : "that didn't count. try again.",
          );
          return;
        }
        const final: Side = data.side === "w" || data.side === "e" ? data.side : side;
        lastVoteAt.current = Date.now();
        if (data.score) setScore(data.score as Score);
        localStorage.setItem(LS_KEY, final);
        savedRef.current = final;
        setMine(final);
        if (data.already) setToast("this device already voted. nice try.");
        setTimeout(
          () => {
            setStage("results");
            setLock(null);
          },
          Math.max(0, LOCK_MS - (Date.now() - t0)),
        );
      } catch {
        setStage("choose");
        setLock(null);
        setToast("no connection. try again.");
      }
    },
    [burst, mine, stage],
  );

  const total = (score?.w ?? 0) + (score?.e ?? 0);
  const shareW = total ? score!.w / total : 0.5;
  const pctW = total ? Math.round(shareW * 100) : 50;
  const pctE = 100 - pctW;
  const diff = Math.abs((score?.w ?? 0) - (score?.e ?? 0));
  const leader: Side | null = !total || diff === 0 ? null : score!.w > score!.e ? "w" : "e";

  const shareLine = mine
    ? `I voted Absolute ${NAME[mine]}. It's Washington ${pctW}% – ${pctE}% Ezhuthachan right now. Voting closes 15 Dec. Pick your side:`
    : "Washington vs Ezhuthachan, the final battle. Voting closes 15 Dec. Pick your side:";

  // One tap opens the phone's own share sheet with the link ready to send.
  // Where the browser has none (desktop, some in-app browsers), our own
  // sheet offers the direct targets instead.
  const share = useCallback(async () => {
    const url = window.location.origin;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text: shareLine, url });
        return;
      } catch (err) {
        if ((err as DOMException)?.name === "AbortError") return; // closed by the user
      }
    }
    setShareOpen(true);
  }, [shareLine]);

  const copyLink = useCallback(async () => {
    const full = `${shareLine} ${window.location.origin}`;
    try {
      await navigator.clipboard.writeText(full);
      setToast("link copied. go recruit.");
    } catch {
      setToast("couldn't copy. long-press the address bar instead.");
    }
    setShareOpen(false);
  }, [shareLine]);

  const shareTargets = () => {
    const url = window.location.origin;
    const t = encodeURIComponent(shareLine);
    const u = encodeURIComponent(url);
    return [
      { id: "wa", label: "WhatsApp", href: `https://wa.me/?text=${t}%20${u}` },
      { id: "x", label: "X", href: `https://twitter.com/intent/tweet?text=${t}&url=${u}` },
      { id: "tg", label: "Telegram", href: `https://t.me/share/url?url=${u}&text=${t}` },
    ];
  };

  const openSicnorp = () => {
    setSicnorp(true);
    navigator.vibrate?.([10, 40, 10]);
    setTimeout(() => setSicnorp(false), 2400);
  };

  const split =
    stage === "locking" && lock ? (lock === "w" ? 1 : 0) : stage === "results" ? clamp(shareW, 0.3, 0.7) : 0.5;

  const shareLabel = cd.over
    ? "share the result"
    : !mine
      ? "share the battle"
      : !leader
        ? "break the tie"
        : leader === mine
          ? "rub it in"
          : "call for backup";

  const fighter = (side: Side) => (
    <button
      type="button"
      className={`fighter fighter-${side}${mine === side ? " is-mine" : ""}`}
      data-side={side}
      onClick={(ev) => vote(side, ev)}
      aria-label={stage === "choose" ? `Vote for ${NAME[side]}` : `${NAME[side]}${mine === side ? ", your side" : ""}`}
    >
      <span className="f-img" aria-hidden="true" />
      <span className="f-shade" aria-hidden="true" />
      <span className="chips" aria-hidden="true" />
      <span className="f-label">
        {stage === "results" && leader === side && <span className="tag tag-lead">in the lead</span>}
        {stage === "results" && mine === side && <span className="tag">your side</span>}
        <span className="eyebrow">Absolute</span>
        <span className="name">{NAME[side]}</span>
        {side === "e" && (
          <span className="ml" lang="ml">
            എഴുത്തച്ഛൻ
          </span>
        )}
      </span>
    </button>
  );

  const entered = phase >= 3;

  return (
    <main
      className={`arena stage-${stage}${shake ? " is-shaking" : ""}${lock ? ` lock-${lock}` : ""}`}
      style={{ "--split": split } as React.CSSProperties}
    >
      {entered && (
        <>
          <header className="top">
            <p className="kicker">
              <span className="live-dot" aria-hidden="true" />
              {cd.over ? "final result" : "the final battle"}
            </p>
            {cd.ready && !cd.over && (
              <p className="clock" aria-label={`Voting closes in ${cd.d} days ${cd.h} hours ${cd.m} minutes`}>
                <span>
                  <b>{cd.d}</b>d
                </span>
                <span>
                  <b>{pad(cd.h)}</b>h
                </span>
                <span>
                  <b>{pad(cd.m)}</b>m
                </span>
                <span className="sec">
                  <b key={cd.s}>{pad(cd.s)}</b>s
                </span>
              </p>
            )}
          </header>

          <section className="versus" aria-label="Washington versus Ezhuthachan">
            {fighter("w")}
            {fighter("e")}
            <div className="seam" aria-hidden="true">
              <span className="vs">VS</span>
            </div>
            <span className="impact" aria-hidden="true" />
            {stage === "locking" && lock && (
              <>
                <span className="impact impact-lock" aria-hidden="true" />
                <span className={`stamp stamp-${lock}`} role="status">
                  locked in
                </span>
              </>
            )}
          </section>

          {(stage === "choose" || stage === "locking") && (
            <section className="controls" key="choose">
              <h1 className="prompt">Choose your side</h1>
              <p className="sub">
                {total > 0
                  ? `${fmt(total)} ${total === 1 ? "vote" : "votes"} in. the score unlocks when you pick.`
                  : "nobody has voted yet. be the first."}
              </p>
              <div className="picks">
                <button type="button" className="pick pick-w" onClick={(ev) => vote("w", ev)} disabled={stage !== "choose"}>
                  <small>absolute</small>
                  <span>Washington</span>
                </button>
                <button type="button" className="third" onClick={openSicnorp} aria-label="sicnorp, the third option">
                  sicnorp
                </button>
                <button type="button" className="pick pick-e" onClick={(ev) => vote("e", ev)} disabled={stage !== "choose"}>
                  <small>absolute</small>
                  <span>Ezhuthachan</span>
                </button>
              </div>
              <p className="fineprint">one tap · no login · no switching sides</p>
            </section>
          )}

          {stage === "results" && (
            <section className="controls controls-results" key="results">
              <div className="board">
                <div className="col col-w">
                  <span className="who">Washington</span>
                  <span className="pct">{score ? <Rolling value={pctW} from={0} /> : "—"}%</span>
                  <span className="cnt">{score ? <Rolling value={score.w} from={0} /> : "—"} votes</span>
                </div>
                <div className="col col-e">
                  <span className="who">Ezhuthachan</span>
                  <span className="pct">{score ? <Rolling value={pctE} from={0} /> : "—"}%</span>
                  <span className="cnt">{score ? <Rolling value={score.e} from={0} /> : "—"} votes</span>
                </div>
              </div>
              <div className="bar" aria-hidden="true">
                <i style={{ width: `${score ? pctW : 50}%` }} />
              </div>
              <p className="gap">
                {cd.over
                  ? leader
                    ? `Absolute ${NAME[leader]} wins the trend.`
                    : "it ended in a tie. somehow."
                  : !leader
                    ? "dead even. one vote decides it."
                    : `${NAME[leader]} leads by ${fmt(diff)}. ${
                        mine ? (mine === leader ? "you're winning." : "you're losing.") : ""
                      }`}
              </p>
              <button type="button" className="share" onClick={share}>
                {shareLabel}
              </button>
              <div className="minor">
                <button type="button" onClick={() => setSheet(true)}>
                  🌍 who&apos;s winning where
                </button>
                <button type="button" className="minor-sic" onClick={openSicnorp}>
                  sicnorp
                </button>
              </div>
            </section>
          )}
        </>
      )}

      <div className="grain" aria-hidden="true" />
      <div className="fx" ref={fxRef} aria-hidden="true" />

      {!introGone && (
        <div className={`intro intro-p${Math.min(phase, 3)}${entered ? " is-out" : ""}`} onClick={enter}>
          <span className="intro-rays" aria-hidden="true" />
          {phase >= 2 && <span className="intro-flash" aria-hidden="true" />}
          {phase === 0 && (
            <p className="intro-line" key="l0">
              two names.
            </p>
          )}
          {phase === 1 && (
            <p className="intro-line" key="l1">
              one comment section.
            </p>
          )}
          {phase >= 2 && (
            <div className="intro-title-wrap" key="t">
              <p className="intro-title">
                <span>The</span>
                <span>Final</span>
                <span>Battle</span>
              </p>
              <p className="intro-sub">Washington vs Ezhuthachan</p>
            </div>
          )}
          {!entered && <span className="skip">tap to skip</span>}
        </div>
      )}

      {sicnorp && (
        <div className="sicnorp-screen" role="status">
          <strong>SICNORP</strong>
          <span>third option unlocked. it does nothing.</span>
          <span className="vorp">vorp?</span>
        </div>
      )}

      {sheet && (
        <div className="sheet-wrap" onClick={() => setSheet(false)}>
          <section className="sheet" role="dialog" aria-label="Votes by country" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-head">
              <h2>who&apos;s winning where</h2>
              <button type="button" onClick={() => setSheet(false)} aria-label="Close">
                ✕
              </button>
            </div>
            {score && score.countries.length > 0 ? (
              <ul className="rows">
                {score.countries.map((c) => {
                  const t = c.w + c.e;
                  const pw = t ? Math.round((c.w / t) * 100) : 50;
                  return (
                    <li key={c.code}>
                      <span className="row-name">
                        {flag(c.code)} {countryName(c.code)}
                        <small>
                          {fmt(t)} {t === 1 ? "vote" : "votes"}
                        </small>
                      </span>
                      <span className="row-pct">
                        <b className="tw">{pw}%</b>
                        <b className="te">{100 - pw}%</b>
                      </span>
                      <span className="row-bar">
                        <i style={{ width: `${pw}%` }} />
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="empty">no votes yet. be the first.</p>
            )}
            <p className="fine">
              the internet&apos;s count, not an official result. one vote per device. no login, nothing personal
              stored. built by{" "}
              <a href="https://www.instagram.com/dimcodes09/" target="_blank" rel="noreferrer">
                @dimcodes09
              </a>
              . <a href="/credits">image credits</a>
            </p>
          </section>
        </div>
      )}

      {shareOpen && (
        <div className="sheet-wrap" onClick={() => setShareOpen(false)}>
          <section className="sheet" role="dialog" aria-label="Share the battle" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-head">
              <h2>{mine ? "recruit your side" : "share the battle"}</h2>
              <button type="button" onClick={() => setShareOpen(false)} aria-label="Close">
                ✕
              </button>
            </div>
            <p className="share-preview">{shareLine}</p>
            <div className="share-grid">
              {shareTargets().map((t) => (
                <a
                  key={t.id}
                  className={`share-to share-${t.id}`}
                  href={t.href}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setShareOpen(false)}
                >
                  {t.label}
                </a>
              ))}
              <button type="button" className="share-to share-copy" onClick={copyLink}>
                Copy link
              </button>
            </div>
          </section>
        </div>
      )}

      {toast && (
        <p className="toast" role="status">
          {toast}
        </p>
      )}
    </main>
  );
}
