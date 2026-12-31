"use client";

import { useEffect, useState } from "react";
import { useRoulette } from "./wrapped";

/** Silly full-screen reveals for late in the Wrapped round. One winner only. */
export type ShowProps = { names: string[]; winner: string; elapsed: number; picked?: string; after: React.ReactNode };

const BODY = ["#ff4d3d", "#3ddc84", "#5b8cff", "#ffc93c"];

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

/** The dark stage. Stays up a moment after the landing, then clears by itself. */
function Stage({ kind, done, live, winner, shout, after, children }: { kind: string; done: boolean; live: boolean; winner: string; shout: string; after: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      {done ? after : <p aria-hidden className="wide text-[3.8em] leading-[0.95]">&nbsp;</p>}
      {live && (
        <div aria-hidden className={`show show-${kind} ${done ? "is-done" : ""}`}>
          {done && <div className="rays" />}
          <div className="show-in">
            {children}
            {done && (
              <div className="win" style={{ "--len": Math.max(4, winner.length) } as React.CSSProperties}>
                <p className="tall win-shout">{shout}</p>
                <p className="tall win-name">{winner}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

const Tag = ({ name, mine }: { name: string; mine: boolean }) => <span className={`tall guy-tag ${mine ? "is-mine" : ""}`}>{name}</span>;

function Face({ out, mad }: { out: boolean; mad: boolean }) {
  if (out)
    return (
      <g stroke="#17142b" strokeWidth="5" strokeLinecap="round" fill="none">
        <path d="M30 50l12 12M42 50l-12 12M58 50l12 12M70 50l-12 12" />
        <path d="M40 80q10-9 20 0" />
      </g>
    );
  return (
    <g>
      <circle cx="36" cy="55" r="10" fill="#fff" />
      <circle cx="64" cy="55" r="10" fill="#fff" />
      <g className="eyes"><circle cx="36" cy="56" r="4.5" fill="#17142b" /><circle cx="64" cy="56" r="4.5" fill="#17142b" /></g>
      {mad && <path d="M25 42l20 6M75 42l-20 6" stroke="#17142b" strokeWidth="5" strokeLinecap="round" />}
      <path d={mad ? "M38 80h24" : "M42 81q8 7 16 0"} stroke="#17142b" strokeWidth="5" strokeLinecap="round" fill="none" />
    </g>
  );
}

function Cowboy({ color, out, mad }: { color: string; out: boolean; mad: boolean }) {
  return (
    <svg viewBox="0 0 100 130" className="guy-svg">
      <path d="M34 112v12M66 112v12" stroke="#17142b" strokeWidth="9" strokeLinecap="round" />
      <rect x="14" y="26" width="72" height="90" rx="34" fill={color} stroke="#17142b" strokeWidth="4" />
      <Face out={out} mad={mad} />
      <path d="M24 92q26 16 52 0l-26 22z" fill="#fff8ea" stroke="#17142b" strokeWidth="3" />
      <g className="hat">
        <path d="M4 32q46 14 92 0q-8 12-46 12t-46-12z" fill="#7a4a2b" stroke="#17142b" strokeWidth="3" />
        <path d="M27 34q-2-30 14-30q9 6 18 0q16 0 14 30q-23 7-46 0z" fill="#8f5a36" stroke="#17142b" strokeWidth="3" />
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
    <Stage kind="duel" done={done} live={live} winner={winner} shout="Sist igjen!" after={after}>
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
            {k >= 0 && k === shot && !done && <span className="tall bang">Pang!</span>}
          </div>
        );
      })}
      <div className="bar" />
    </Stage>
  );
}

const Gun = () => (
  <svg viewBox="0 0 80 50">
    <path d="M6 12h66v13H34l-4 8H20l-4 13H4l5-21z" fill="#ff9ed2" stroke="#17142b" strokeWidth="4" strokeLinejoin="round" />
    <circle cx="74" cy="18" r="5" fill="#ff4d3d" stroke="#17142b" strokeWidth="3" />
  </svg>
);

/** Four pins with faces and one very big ball. */
export function Bowling({ names, winner, elapsed, picked, after }: ShowProps) {
  const { done, live, total } = useRoulette(names.length, elapsed);
  const beat = useBeats(total, [0.5, 0.64, 0.8]); // the hit, then one more falls each time
  const losers = names.filter((n) => n !== winner);
  return (
    <Stage kind="bowling" done={done} live={live} winner={winner} shout="Nesten strike!" after={after}>
      <div className="lane" />
      {names.map((n, i) => {
        const k = losers.indexOf(n);
        const down = k >= 0 && beat > k;
        return (
          <div key={n} className={`guy pin ${down ? "is-down" : beat ? "is-wobbling" : ""} ${done && k < 0 ? "is-up" : ""}`} style={{ left: `${(i / names.length) * 100}%`, width: `${100 / names.length}%`, "--i": i, "--way": i % 2 ? 1 : -1 } as React.CSSProperties}>
            <svg viewBox="0 0 100 200" className="guy-svg">
              <path d="M50 4c18 0 26 14 26 30c0 18-10 26-8 44c2 22 22 40 22 72c0 22-8 34-14 46h-52c-6-12-14-24-14-46c0-32 20-50 22-72c2-18-8-26-8-44c0-16 8-30 26-30z" fill="#fff8ea" stroke="#17142b" strokeWidth="5" />
              <path d="M33 74h34M32 86h36" stroke="#ff4d3d" strokeWidth="7" />
              <g transform="translate(0 78)"><Face out={down} mad={false} /></g>
            </svg>
            {!(k < 0 && done) && <Tag name={n} mine={n === picked} />}
          </div>
        );
      })}
      {!done && <div className="ball" style={{ animationDuration: `${Math.round(total * 0.62)}ms` }}><i /><i /><i /></div>}
      {beat === 1 && <span className="tall bang bang-mid">Krasj!</span>}
    </Stage>
  );
}

const LOOT = ["🪙", "💎", "🍒", "🍋", "🪙", "🔔"];
const TURNS = 14;

/** Two reels agree at once. The third takes its time. */
export function Jackpot({ names, winner, elapsed, after }: ShowProps) {
  const { done, live, total } = useRoulette(names.length, elapsed);
  const stops = [0.38, 0.58, 0.96];
  const beat = useBeats(total, stops);
  const at = names.indexOf(winner);
  // The last reel shows someone else right up to the final notch.
  const reel = (r: number) => Array.from({ length: TURNS + 2 }, (_, k) => names[(((at - TURNS + k) * (r % 2 ? 3 : 1)) % 4 + 4 * 20) % names.length]);
  const [coins] = useState(() => Array.from({ length: 34 }, (_, i) => ({
    left: `${Math.random() * 96}%`, animationDelay: `${Math.random() * 0.9}s`, animationDuration: `${1 + Math.random() * 0.8}s`, fontSize: `${1.4 + Math.random() * 1.8}rem`, "--turn": `${(Math.random() - 0.5) * 900}deg`, zIndex: i % 3 ? 5 : 1,
  }) as React.CSSProperties));
  return (
    <Stage kind="jackpot" done={done} live={live} winner={winner} shout="Jackpot!" after={after}>
      <div className={`machine ${beat === 2 ? "is-tense" : ""}`}>
        <p className="tall machine-top">{beat === 2 && !done ? "Kom igjen …" : "Mega Wrapped"}</p>
        <div className="reels">
          {stops.map((s, r) => {
            const list = reel(r);
            list[TURNS] = winner;
            return (
              <div key={r} className={`reel-window ${beat > r ? "is-set" : ""}`}>
                <div className="reel-strip" style={{ animationDuration: `${Math.round(total * s)}ms`, animationTimingFunction: r === 2 ? "cubic-bezier(0.1, 0.62, 0.55, 1)" : undefined }}>
                  {list.map((n, k) => <span key={k} className="tall" style={{ background: BODY[names.indexOf(n) % 4], fontSize: `min(2.2rem, ${44 / Math.max(4, n.length)}cqw)` }}>{n}</span>)}
                </div>
              </div>
            );
          })}
        </div>
        <div className="bulbs">{Array.from({ length: 11 }, (_, i) => <i key={i} style={{ animationDelay: `${(i % 3) * -0.2}s` }} />)}</div>
      </div>
      {done && coins.map((style, i) => <span key={i} className="coin" style={style}>{LOOT[i % LOOT.length]}</span>)}
    </Stage>
  );
}
