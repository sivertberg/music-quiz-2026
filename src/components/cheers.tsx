"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_CHEERS, type Cheers, type PublicState } from "@/lib/quiz";

const EMOJI = { fire: "🔥", skull: "💀" };
const NAMES = { fire: "Fyr", skull: "Død" };
const KINDS = ["fire", "skull"] as const;
type Kind = (typeof KINDS)[number];
type Float = { id: number; kind: Kind; style: React.CSSProperties };

const SPREAD_MS = 1400; // about one poll, so other teams' taps arrive as a stream
const MAX_BURST = 14;
const MAX_FLOATS = 40;

function useFloats() {
  const [floats, setFloats] = useState<Float[]>([]);
  const next = useRef(0);
  const add = useCallback((kind: Kind) => {
    const r = Math.random;
    const style = {
      left: `${6 + r() * 80}%`, "--drift": `${(r() - 0.5) * 9}rem`, "--turn": `${(r() - 0.5) * 60}deg`,
      "--size": 0.8 + r() * 0.8, "--time": `${2.2 + r() * 1.2}s`,
    } as React.CSSProperties;
    const id = next.current++;
    setFloats((all) => [...all.slice(1 - MAX_FLOATS), { id, kind, style }]);
  }, []);
  const layer = (
    <div aria-hidden className="cheer-rain">
      {floats.map((f) => (
        <span key={f.id} className="cheer" style={f.style} onAnimationEnd={() => setFloats((all) => all.filter((x) => x.id !== f.id))}>{EMOJI[f.kind]}</span>
      ))}
    </div>
  );
  return [layer, add] as const;
}

/** Float one emoji for every new tap since the last poll. */
function useIncoming(counts: Cheers, add: (kind: Kind) => void) {
  const { fire, skull } = counts;
  const seen = useRef(counts); // whatever was there on arrival is old news
  useEffect(() => {
    const now = { fire, skull };
    for (const kind of KINDS) {
      const n = Math.min(MAX_BURST, now[kind] - seen.current[kind]);
      for (let i = 0; i < n; i++) setTimeout(() => add(kind), (i / n) * SPREAD_MS + Math.random() * 100);
    }
    seen.current = now;
  }, [fire, skull, add]);
}

export function CheerRain({ counts }: { counts: Cheers }) {
  const [layer, add] = useFloats();
  useIncoming(counts, add);
  return layer;
}

export function CheerButtons({ cheers, send }: { cheers: PublicState["cheers"]; send: (counts: Cheers) => Promise<unknown> }) {
  const [layer, add] = useFloats();
  useIncoming(cheers.others, add);
  const mine = useRef(cheers.mine);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tap = (kind: Kind) => {
    add(kind); // own taps show at once
    if (mine.current[kind] >= MAX_CHEERS) return;
    mine.current = { ...mine.current, [kind]: mine.current[kind] + 1 };
    timer.current ??= setTimeout(() => {
      timer.current = null;
      send(mine.current).catch(() => {}); // the next tap carries the total anyway
    }, 400);
  };
  return (
    <>
      <div className="flex shrink-0 gap-2">
        {KINDS.map((k) => (
          <button key={k} type="button" aria-label={NAMES[k]} className="cheer-btn" onClick={() => tap(k)}>{EMOJI[k]}</button>
        ))}
      </div>
      {layer}
    </>
  );
}
