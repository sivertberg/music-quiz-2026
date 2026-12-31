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

function Guy({ wear, color, out = false, mad = false }: { wear: "cowboy" | "cap" | "shades" | "hands" | "none"; color: string; out?: boolean; mad?: boolean }) {
  return (
    <svg viewBox="0 0 100 130" className="guy-svg">
      <path d="M34 112v12M66 112v12" stroke="#121212" strokeWidth="9" strokeLinecap="round" />
      <rect x="14" y="26" width="72" height="90" rx="34" fill={color} stroke="#121212" strokeWidth="4" />
      <Face out={out} mad={mad} />
      {wear === "cowboy" && (
        <>
        <path d="M24 92q26 16 52 0l-26 22z" fill="#fff" stroke="#121212" strokeWidth="3" />
        <g className="hat">
          <path d="M4 32q46 14 92 0q-8 12-46 12t-46-12z" fill="#fff" stroke="#121212" strokeWidth="3" />
          <path d="M27 34q-2-30 14-30q9 6 18 0q16 0 14 30q-23 7-46 0z" fill="#fff" stroke="#121212" strokeWidth="3" />
          <path d="M27 31q23 7 46 0v-6q-23 7-46 0z" fill={color} />
        </g>
        </>
      )}
      {wear === "cap" && (
        <g className="hat">
          <path d="M16 42q-2-34 34-34t34 34q-34-12-68 0z" fill="#fff" stroke="#121212" strokeWidth="4" />
          <path d="M80 34q22 0 26 12q-14 2-28-4z" fill={color} stroke="#121212" strokeWidth="4" />
        </g>
      )}
      {wear === "hands" && (
        <g fill={color} stroke="#121212" strokeWidth="4" strokeLinecap="round">
          <g className="palm-up"><path d="M20 88l-14 6" strokeWidth="9" /><path d="M-22 90q14 12 30 0q2-8-6-8h-18q-8 0-6 8z" /></g>
          <g className="palm-up is-other"><path d="M80 88l14 6" strokeWidth="9" /><path d="M92 90q14 12 30 0q2-8-6-8h-18q-8 0-6 8z" /></g>
        </g>
      )}
      {wear === "shades" && (
        <>
          <path d="M16 46h68l-4 16q-3 7-12 7t-13-9l-2-5h-6l-2 5q-3 9-13 9t-12-7z" fill="#121212" />
          <path d="M26 51l9 10M61 51l9 10" stroke="#fff" strokeWidth="3" opacity="0.7" />
          <path d="M26 92q24 20 48 0" fill="none" stroke="#fff" strokeWidth="5" strokeDasharray="2 6" strokeLinecap="round" />
        </>
      )}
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
            <Guy wear="cowboy" color={BODY[i % 4]} out={out} mad={!out} />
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

const spot = (i: number, n: number) => ({ left: `${(i / n) * 100}%`, width: `${100 / n}%`, "--i": i, "--way": i % 2 ? 1 : -1 }) as React.CSSProperties;

const Car = ({ children }: { children?: React.ReactNode }) => (
  <>
    {children}
    <svg viewBox="0 0 240 90" className="car-svg">
      <path d="M8 58q0-20 22-22l44-4h70q40 0 70 12q18 6 18 22v6q0 6-8 6H16q-8 0-8-8z" fill="#ffa598" stroke="#121212" strokeWidth="5" />
      <path d="M150 34l-22-22" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      <path d="M14 56h212" stroke="#fff" strokeWidth="4" />
      <circle cx="224" cy="52" r="6" fill="#fff" />
      {[56, 184].map((x) => (
        <g key={x} transform={`translate(${x} 72)`}>
          <circle r="17" fill="#121212" />
          <g className="wheel"><circle r="9" fill="#fff" /><path d="M-9 0h18M0-9v18" stroke="#121212" strokeWidth="3" /></g>
        </g>
      ))}
    </svg>
  </>
);

/** A car rolls by. Whoever is still standing gets the ride. */
export function DriveBy({ names, winner, elapsed, picked, after }: ShowProps) {
  const { done, live, total } = useRoulette(names.length, elapsed);
  const n = names.length;
  // The car takes the whole wait to cross; each moment is when it is level with someone.
  const START = 0.18;
  const beat = useBeats(total, names.map((_, i) => START + (1 - START) * ((((i + 0.5) / n) * 100 + 40) / 180)));
  const at = beat - 1; // who it is level with now
  const hit = at >= 0 && names[at] !== winner;
  return (
    <Stage done={done} live={live} winner={winner} after={after}>
      <div className="road" />
      {!done && (
        <div className="car" style={{ animationDuration: `${Math.round(total * (1 - START))}ms`, animationDelay: `${Math.round(total * START)}ms` }}>
          <Car><span className="gun car-gun"><Gun /></span></Car>
        </div>
      )}
      {done && (
        <div className="car is-ride">
          <Car><div className="rider"><Guy wear="cap" color={BODY[names.indexOf(winner) % 4]} /></div></Car>
        </div>
      )}
      {hit && !done && <span key={at} className="bullet car-bullet" style={{ left: `${((at + 0.5) / n) * 100}%` }} />}
      {names.map((name, i) => {
        const out = name !== winner && i <= at;
        if (name === winner && done) return null;
        return (
          <div key={name} className={`guy ${out ? "is-shot" : ""}`} style={spot(i, n)}>
            <Guy wear="cap" color={BODY[i % 4]} out={out} />
            <Tag name={name} mine={name === picked} />
            {out && i === at && !done && <span className="bang" />}
          </div>
        );
      })}
    </Stage>
  );
}

const Palm = ({ flip }: { flip?: boolean }) => (
  <svg viewBox="0 0 120 260" className={`palm ${flip ? "is-right" : ""}`}>
    <path d="M52 260q-10-100 8-180l8 2q-14 80-2 178z" fill="#121212" />
    <path d="M62 82q-30-34-60-14q34-2 58 16q-38 0-46 36q22-26 48-32q-8 26 6 48q2-30 0-48q26 8 40 36q0-34-38-40q26-14 52 0q-22-34-58-6q4-30 28-38q-32 0-32 42z" fill="#121212" />
  </svg>
);

/** Vice sunset, a helicopter overhead, and one of the four is wanted. */
export function Wanted({ names, winner, elapsed, picked, after }: ShowProps) {
  const { i, done, live, total } = useRoulette(names.length, elapsed);
  const stars = useBeats(total, [0.08, 0.3, 0.52, 0.74, 0.96]);
  const n = names.length;
  const lit = done ? names.indexOf(winner) : [0, 2, 1, 3][i % 4] % n;
  const x = done ? 0 : ((lit + 0.5) / n - 0.5) * Math.min(typeof innerWidth === "number" ? innerWidth : 390, 480);
  const y = (typeof innerHeight === "number" ? innerHeight : 800) * 0.6;
  return (
    <Stage done={done} live={live} winner={winner} after={after}>
      <div className="sun" />
      <Palm /><Palm flip />
      <div className="wanted">
        {[0, 1, 2, 3, 4].map((k) => (
          <svg key={k} viewBox="0 0 24 24" className={k < stars || done ? "is-on" : ""}><path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3l-5.3-5 7.2-.9z" /></svg>
        ))}
      </div>
      <div className="beam" style={{ rotate: `${(-Math.atan2(x, y) * 180) / Math.PI}deg` }} />
      <svg viewBox="0 0 160 70" className="heli">
        <path d="M20 8h110" stroke="#fff" strokeWidth="5" strokeLinecap="round" className="rotor" />
        <path d="M75 8v12M100 34l50-10v-10M58 64h50M68 54v10M96 54v10" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" />
        <path d="M40 38q0-18 34-18q32 0 34 16q-2 20-34 20t-34-18z" fill="#121212" stroke="#fff" strokeWidth="4" />
        <path d="M46 36q4-10 20-10v12z" fill="#5b8cff" />
      </svg>
      {done && <div className="sirens" />}
      {names.map((name, k) => {
        const it = name === winner;
        return (
          <div key={name} className={`guy ${done ? (it ? "is-up" : "is-off") : k === lit ? "is-spotted" : "is-dim"}`} style={spot(k, n)}>
            <Guy wear="shades" color={BODY[k % 4]} />
            <Tag name={name} mine={name === picked} />
          </div>
        );
      })}
    </Stage>
  );
}

/** Six, seven. All four weigh it up; one of them means it. */
export function SixSeven({ names, winner, elapsed, picked, after }: ShowProps) {
  const { done, live, total } = useRoulette(names.length, elapsed);
  const beat = useBeats(total, [0.42, 0.64, 0.86]);
  const losers = names.filter((n) => n !== winner);
  return (
    <Stage done={done} live={live} winner={winner} after={after}>
      <span className="wide digit">6</span>
      <span className="wide digit is-seven">7</span>
      {names.map((name, i) => {
        const k = losers.indexOf(name);
        const gone = k >= 0 && (done || beat > k);
        return (
          <div key={name} className={`guy is-weighing ${gone ? "is-shot" : ""} ${done && k < 0 ? "is-up" : ""}`} style={spot(i, names.length)}>
            <Guy wear="hands" color={BODY[i % 4]} />
            <Tag name={name} mine={name === picked} />
          </div>
        );
      })}
    </Stage>
  );
}

/** An arcade claw. It drops the first one it picks, as they always do. */
export function Claw({ names, winner, elapsed, picked, after }: ShowProps) {
  const { done, live, total } = useRoulette(names.length, elapsed);
  // Over the wrong one, down, up, whoops; over the right one, down, up.
  const beat = useBeats(total, [0.04, 0.2, 0.35, 0.5, 0.58, 0.72, 0.87]);
  const losers = names.filter((n) => n !== winner);
  const target = beat < 5 ? (losers[1] ?? winner) : winner;
  const down = beat === 2 || beat === 6;
  const held = beat === 3 ? target : beat === 7 ? winner : null;
  const x = done || !beat ? 50 : ((names.indexOf(target) + 0.5) / names.length) * 100;
  return (
    <Stage done={done} live={live} winner={winner} after={after}>
      <div className="rail" />
      <div className={`claw ${down ? "is-low" : ""} ${done ? "is-home" : ""}`} style={{ left: `${x}%` }}>
        <i />
        <svg viewBox="0 0 80 60" className={held || down ? "is-shut" : ""}>
          <path className="prong" d="M34 14q-26 6-24 26l12 16" />
          <path className="prong is-right" d="M46 14q26 6 24 26l-12 16" />
          <rect x="26" y="0" width="28" height="18" rx="6" fill="#ffa598" stroke="#121212" strokeWidth="4" />
        </svg>
      </div>
      {names.map((name, i) => (
        <div key={name} className={`guy in-pit ${name === held && !done ? "is-held" : ""} ${done ? (name === winner ? "is-up" : "is-off") : ""}`} style={spot(i, names.length)}>
          <Guy wear="none" color={BODY[i % 4]} mad={beat >= 4 && beat < 7 && name === losers[1]} />
          <Tag name={name} mine={name === picked} />
        </div>
      ))}
    </Stage>
  );
}

const Sparks = ({ x, y, delay }: { x: number; y: number; delay: number }) => (
  <div className="burst" style={{ left: `${x}%`, top: `${y}%` }}>
    {Array.from({ length: 18 }, (_, k) => (
      <i key={k} style={{ "--a": `${k * 20}deg`, "--far": k % 2 ? 1 : 0.6, background: k % 5 ? BODY[k % 4] : "#fff", animationDelay: `${delay}s` } as React.CSSProperties} />
    ))}
  </div>
);

/** Four rockets go up. Three are duds. */
export function Rocket({ names, winner, elapsed, picked, after }: ShowProps) {
  const { done, live, total } = useRoulette(names.length, elapsed);
  const beat = useBeats(total, [0.14, 0.42, 0.62, 0.82]); // lift-off, then one dud at a time
  const losers = names.filter((n) => n !== winner);
  return (
    <Stage done={done} live={live} winner={winner} after={after}>
      {done && <><Sparks x={50} y={36} delay={0} /><Sparks x={20} y={22} delay={0.25} /><Sparks x={80} y={26} delay={0.45} /><Sparks x={50} y={14} delay={0.7} /></>}
      {names.map((name, i) => {
        const k = losers.indexOf(name);
        const dud = k >= 0 && (done || beat - 1 > k);
        return (
          <div key={name} className={`guy rocket ${beat ? "is-launched" : ""} ${dud ? "is-shot" : ""} ${done && k < 0 ? "is-up" : ""}`} style={{ ...spot(i, names.length), "--climb": `${Math.round(total * 0.86)}ms` } as React.CSSProperties}>
            {done && k < 0 ? <Guy wear="none" color={BODY[i % 4]} /> : (
              <svg viewBox="0 0 100 180" className="guy-svg">
                {beat > 0 && !dud && <path className="flame" d="M34 138q16 56 32 0z" fill="#fff" stroke="#ff4d3d" strokeWidth="6" />}
                <path d="M24 96l-18 34v12l22-10zM76 96l18 34v12l-22-10z" fill="#fff" stroke="#121212" strokeWidth="4" />
                <path d="M50 0q32 30 30 78l-6 62H26l-6-62q-2-48 30-78z" fill={BODY[i % 4]} stroke="#121212" strokeWidth="4" />
                <path d="M50 0q19 17 26 40H24q7-23 26-40z" fill="#fff" stroke="#121212" strokeWidth="4" />
                <g transform="translate(10 24) scale(0.8)"><Face out={dud} mad={false} /></g>
              </svg>
            )}
            <Tag name={name} mine={name === picked} />
          </div>
        );
      })}
    </Stage>
  );
}
