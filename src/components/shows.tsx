"use client";

import { useEffect, useState } from "react";
import { useRoulette } from "./wrapped";

/** Playful full-screen reveals for late in the Wrapped round. One winner only. */
export type ShowProps = { names: string[]; winner: string; elapsed: number; picked?: string; after: React.ReactNode };

const BODY = ["#ff4d3d", "#4df261", "#5b8cff", "#ffa598"]; // the backdrop's own colours

/** How many of these moments (0 to 1 of the wait) have passed. */
function useBeats(total: number, moments: number[]) {
  const [n, setN] = useState(0);
  const key = moments.join();
  useEffect(() => {
    const timers = key.split(",").map((m, i) => setTimeout(() => setN(i + 1), Number(m) * total));
    return () => timers.forEach(clearTimeout);
  }, [total, key]);
  return n;
}

/** Clears the page down to its moving backdrop, and hands it back after the landing. */
function Stage({ done, live, winner, after, children }: { done: boolean; live: boolean; winner: string; after: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      {done ? after : <p aria-hidden className="wide text-[3.8em] leading-[0.95]">&nbsp;</p>}
      {live && (
        <div aria-hidden className={`show ${done ? "is-done" : ""}`}>
          <div className="show-in">
            {children}
            {done && <p className="wide win" style={{ "--len": Math.max(4, winner.length) } as React.CSSProperties}>{winner}</p>}
          </div>
        </div>
      )}
    </>
  );
}

const Tag = ({ name, mine }: { name: string; mine: boolean }) => <span className={`guy-tag ${mine ? "is-mine" : ""}`}>{name}</span>;

function Face({ out, mad }: { out: boolean; mad: boolean }) {
  if (out)
    return (
      <g stroke="#121212" strokeWidth="5" strokeLinecap="round" fill="none">
        <path d="M30 50l12 12M42 50l-12 12M58 50l12 12M70 50l-12 12" />
        <path d="M40 80q10-9 20 0" />
      </g>
    );
  return (
    <g>
      <circle cx="36" cy="55" r="10" fill="#fff" />
      <circle cx="64" cy="55" r="10" fill="#fff" />
      <g className="eyes"><circle cx="36" cy="56" r="4.5" fill="#121212" /><circle cx="64" cy="56" r="4.5" fill="#121212" /></g>
      {mad && <path d="M25 42l20 6M75 42l-20 6" stroke="#121212" strokeWidth="5" strokeLinecap="round" />}
      <path d={mad ? "M38 80h24" : "M42 81q8 7 16 0"} stroke="#121212" strokeWidth="5" strokeLinecap="round" fill="none" />
    </g>
  );
}

function Cowboy({ color, out, mad }: { color: string; out: boolean; mad: boolean }) {
  return (
    <svg viewBox="0 0 100 130" className="guy-svg">
      <path d="M34 112v12M66 112v12" stroke="#121212" strokeWidth="9" strokeLinecap="round" />
      <rect x="14" y="26" width="72" height="90" rx="34" fill={color} stroke="#121212" strokeWidth="4" />
      <Face out={out} mad={mad} />
      <path d="M24 92q26 16 52 0l-26 22z" fill="#fff" stroke="#121212" strokeWidth="3" />
      <g className="hat">
        <path d="M4 32q46 14 92 0q-8 12-46 12t-46-12z" fill="#fff" stroke="#121212" strokeWidth="3" />
        <path d="M27 34q-2-30 14-30q9 6 18 0q16 0 14 30q-23 7-46 0z" fill="#fff" stroke="#121212" strokeWidth="3" />
        <path d="M27 31q23 7 46 0v-6q-23 7-46 0z" fill={color} />
      </g>
    </svg>
  );
}

/** Four at the bar. One stands up, and then there was one. */
export function Duel({ names, winner, elapsed, picked, after }: ShowProps) {
  const { done, live, total } = useRoulette(names.length, elapsed);
  const beat = useBeats(total, [0.5, 0.66, 0.79, 0.92]); // stands up, then three shots
  const losers = names.filter((n) => n !== winner);
  const shot = beat - 2; // index of the latest one hit
  // Where the gun points, from the middle of the stage down to the row of seats.
  const aim = (n: string) => {
    const w = Math.min(innerWidth, 480);
    const dx = ((names.indexOf(n) + 0.5) / names.length - 0.5) * w;
    const dy = innerHeight * 0.39;
    return { deg: (Math.atan2(dy, dx) * 180) / Math.PI, len: Math.hypot(dx, dy) };
  };
  const target = aim(losers[Math.min(losers.length - 1, Math.max(0, shot))] ?? winner);
  return (
    <Stage done={done} live={live} winner={winner} after={after}>
      <div key={shot} className={shot >= 0 && !done ? "shake" : ""}>
        {!done && beat > 0 && <span className={`gun ${target.deg > 90 ? "is-left" : ""}`} style={{ rotate: `${target.deg}deg` }}><Gun /></span>}
        {shot >= 0 && shot < losers.length && !done && <span className="bullet" style={{ rotate: `${target.deg}deg`, width: target.len }} />}
      </div>
      {names.map((n, i) => {
        const k = losers.indexOf(n);
        const out = k >= 0 && k <= shot;
        return (
          <div key={n} className={`guy ${n === winner && beat > 0 ? "is-up" : ""} ${out ? "is-shot" : ""}`} style={{ left: `${(i / names.length) * 100}%`, width: `${100 / names.length}%`, "--i": i, "--way": i % 2 ? 1 : -1 } as React.CSSProperties}>
            <Cowboy color={BODY[i % 4]} out={out} mad={!out} />
            {!(n === winner && done) && <Tag name={n} mine={n === picked} />}
            {k >= 0 && k === shot && !done && <span className="bang" />}
          </div>
        );
      })}
    </Stage>
  );
}

const Gun = () => (
  <svg viewBox="0 0 80 50">
    <path d="M6 12h66v13H34l-4 8H20l-4 13H4l5-21z" fill="#fff" stroke="#121212" strokeWidth="4" strokeLinejoin="round" />
    <circle cx="74" cy="18" r="5" fill="#ffa598" stroke="#121212" strokeWidth="3" />
  </svg>
);

/** Four pins with faces and one very big ball. */
export function Bowling({ names, winner, elapsed, picked, after }: ShowProps) {
  const { done, live, total } = useRoulette(names.length, elapsed);
  const beat = useBeats(total, [0.5, 0.64, 0.8]); // the hit, then one more falls each time
  const losers = names.filter((n) => n !== winner);
  return (
    <Stage done={done} live={live} winner={winner} after={after}>
      <div className="lane" />
      {names.map((n, i) => {
        const k = losers.indexOf(n);
        const down = k >= 0 && beat > k;
        return (
          <div key={n} className={`guy pin ${down ? "is-down" : beat ? "is-wobbling" : ""} ${done && k < 0 ? "is-up" : ""}`} style={{ left: `${(i / names.length) * 100}%`, width: `${100 / names.length}%`, "--i": i, "--way": i % 2 ? 1 : -1 } as React.CSSProperties}>
            <svg viewBox="0 0 100 200" className="guy-svg">
              <path d="M50 4c18 0 26 14 26 30c0 18-10 26-8 44c2 22 22 40 22 72c0 22-8 34-14 46h-52c-6-12-14-24-14-46c0-32 20-50 22-72c2-18-8-26-8-44c0-16 8-30 26-30z" fill="#fff" stroke="#121212" strokeWidth="5" />
              <path d="M33 74h34M32 86h36" stroke="#ff4d3d" strokeWidth="7" />
              <g transform="translate(0 78)"><Face out={down} mad={false} /></g>
            </svg>
            {!(k < 0 && done) && <Tag name={n} mine={n === picked} />}
          </div>
        );
      })}
      {!done && <div className="ball" style={{ animationDuration: `${Math.round(total * 0.62)}ms` }}><i /><i /><i /></div>}
      {beat > 0 && !done && <span className="shockwave" />}
    </Stage>
  );
}
