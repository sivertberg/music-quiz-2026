"use client";

import { useState } from "react";
import { useRoulette } from "./wrapped";

type Props = {
  names: string[];
  picked?: string;
  onPick?: (name: string) => void; // absent once the answer is locked
  sent: boolean;
  answer?: string[];
  elapsed: number;
  won: boolean;
};

const cell = (i: number) => ({ "--i": i, "--col": i % 2, "--row": i >> 1 }) as React.CSSProperties;

/** The four names, on screen from first tap to final answer. */
export function NameCards(p: Props) {
  if (p.answer) return <Hunt {...p} answer={p.answer} />;
  return (
    <div className={`cards ${p.picked ? "has-pick" : ""} ${p.sent && p.picked ? "is-sent" : ""}`}>
      {p.names.map((n, i) => (
        <button key={n} type="button" disabled={!p.onPick} aria-pressed={n === p.picked} onClick={() => p.onPick?.(n)}
          className={`card !cursor-pointer ${n === p.picked ? "is-picked" : ""}`} style={cell(i)}>
          {n}
        </button>
      ))}
    </div>
  );
}

/** A light jumps between the cards and stops; the wrong ones are knocked out. */
function Hunt({ names, picked, answer, elapsed, won }: Props & { answer: string[] }) {
  const { i: tick, done } = useRoulette(names.length, elapsed);
  // Diagonal, across, diagonal, down: never the card it just left.
  const lit = names[[0, 3, 2, 1][tick % 4] % names.length];
  return (
    <div className={`cards ${done ? "is-landed" : "is-hunting"}`}>
      {names.map((n, i) => {
        const right = answer.includes(n);
        const state = done ? (right ? `is-winner wide ${answer.length === 1 ? "is-alone" : ""}` : "is-out") : n === lit ? "is-lit" : "";
        return (
          <div key={n} aria-hidden={!done || !right} className={`card ${n === picked ? "is-picked" : ""} ${state}`} style={{ ...cell(i), "--len": Math.max(5, n.length) } as React.CSSProperties}>
            {done && right && n === picked && <span className="card-tag">Dere tok den!</span>}
            {n}
          </div>
        );
      })}
      {done && <p role="status" className="sr-only">{answer.join(", ") || "Ingen"}</p>}
      {done && won && <Confetti />}
    </div>
  );
}

const PAPER = ["#ff4d3d", "#4df261", "#3873ff", "#ffa598", "#fff"];

function Confetti() {
  const [bits] = useState(() =>
    Array.from({ length: 44 }, (_, i) => {
      const a = Math.random() * Math.PI * 2;
      const d = 6 + Math.random() * 14;
      return {
        background: PAPER[i % PAPER.length], "--x": `${Math.cos(a) * d}rem`, "--y": `${Math.sin(a) * d - 5}rem`, "--r": `${Math.random() * 1000 - 500}deg`,
      } as React.CSSProperties;
    }),
  );
  return bits.map((style, i) => <span key={i} aria-hidden className="confetti" style={style} />);
}
