"use client";

import { useState } from "react";
import { Bowling, Claw, DriveBy, Duel, Rocket, SixSeven, Wanted, type ShowProps } from "./shows";
import { useRoulette } from "./wrapped";

type Props = { names: string[]; people: string[]; elapsed: number; picked?: string };

/** The show needs exactly one winner; anything else gets the plain spin. */
const show = (Show: React.ComponentType<ShowProps>) =>
  function ShowReveal(p: Props) {
    if (p.people.length !== 1 || !p.names.includes(p.people[0])) return <Spin {...p} />;
    return <Show names={p.names} winner={p.people[0]} elapsed={p.elapsed} picked={p.picked} after={<Answer people={p.people} />} />;
  };

const spin = { name: "Spinn", Style: Spin };
const cards = { name: "Kort", Style: Cards };
const knockout = { name: "Utslag", Style: Knockout };
const slots = { name: "Automat", Style: Slots };
const tunnel = { name: "Tunnel", Style: Tunnel };
const mandala = { name: "Mandala", Style: Mandala };
const bowling = { name: "Bowling", Style: show(Bowling) };
const duel = { name: "Duell", Style: show(Duel) };
const driveBy = { name: "Drive-by", Style: show(DriveBy) };
const sixSeven = { name: "67", Style: show(SixSeven) };
const claw = { name: "Klo", Style: show(Claw) };
const rocket = { name: "Rakett", Style: show(Rocket) };
const wanted = { name: "Ettersøkt", Style: show(Wanted) };

/** One per question. Smooth to begin with, sillier by the end. */
export const REVEALS = [spin, cards, knockout, slots, tunnel, mandala, sixSeven, bowling, duel, driveBy, claw, rocket, wanted];

/** Every reveal lands at the same moment; only the road there differs. */
export function WrappedReveal({ style, ...p }: Props & { style: number }) {
  const { Style } = REVEALS[style % REVEALS.length];
  return <Style {...p} />;
}

function Answer({ people }: { people: string[] }) {
  return (
    <ul role="status" className={`wide leading-[0.95] text-white ${people.length > 2 ? "text-[2.2em]" : "text-[3.8em]"}`}>
      {(people.length ? people : ["Ingen!"]).map((p, k) => (
        <li key={p} className="land break-words" style={{ animationDelay: `${k * 350}ms` }}>{p}</li>
      ))}
    </ul>
  );
}

/** The original: every name in turn, slower and slower. */
function Spin({ names, people, elapsed }: Props) {
  const { i, done } = useRoulette(names.length, elapsed);
  if (done) return <Answer people={people} />;
  return <p aria-hidden className="wide text-[3em] leading-none break-words opacity-70">{names[i % names.length]}</p>;
}

/** All the names in a list, crossed out one at a time until one is left. */
function Knockout({ names, people, elapsed, picked }: Props) {
  const { done, total } = useRoulette(names.length, elapsed);
  // Start from a name the answer doesn't decide, so the order gives nothing away.
  const out = names.filter((n) => !people.includes(n)).sort((a, b) => (names.indexOf(a) * 3 + 2) % 5 - ((names.indexOf(b) * 3 + 2) % 5));
  return (
    <ul className={`knockout wide ${done ? "is-landed" : ""}`}>
      {names.map((n) => {
        const k = out.indexOf(n);
        // The last cross comes just before the landing, so two names stay in it to the end.
        const at = total * (0.3 + (0.6 * k) / Math.max(1, out.length - 1));
        return (
          <li key={n} aria-hidden className={k < 0 ? "is-right" : "is-wrong"} style={{ "--at": `${Math.round(at)}ms`, "--len": Math.max(5, n.length) } as React.CSSProperties}>
            <span className="knockout-name">{n}</span>
            {n === picked && <span className="knockout-tag">Deres</span>}
          </li>
        );
      })}
      {done && <li role="status" className="sr-only">{people.join(", ") || "Ingen"}</li>}
    </ul>
  );
}

const ABC = "abdefghijklmnoprstuvyæøå";
const ROLL = 22;

/** One reel per letter, stopping from left to right. */
function Slots({ names, people, elapsed }: Props) {
  const { done, live, total } = useRoulette(names.length, elapsed);
  const answer = people[0] ?? "Ingen!";
  // As many reels as the longest name, so their number doesn't tell.
  const [reels] = useState(() => {
    const n = Math.max(answer.length, ...names.map((x) => x.length));
    return Array.from({ length: n }, (_, k) => {
      const any = () => ABC[Math.floor(Math.random() * ABC.length)];
      const letters = Array.from({ length: ROLL }, () => (k ? any() : any().toUpperCase()));
      return [...letters, answer[k] ?? ""];
    });
  });
  if (done || !live) return <Answer people={people} />;
  return (
    <div aria-hidden className="slots wide" style={{ "--n": reels.length } as React.CSSProperties}>
      {reels.map((letters, k) => (
        <span key={k} className="slot">
          <span className="slot-strip" style={{ animationDuration: `${Math.round(total * Math.min(0.97, 0.35 + (0.6 * (k + 1)) / answer.length))}ms` }}>
            {letters.map((c, i) => <span key={i}>{c}</span>)}
          </span>
        </span>
      ))}
    </div>
  );
}

const INKS = ["#ff4d3d", "#4df261", "#5b8cff", "#ffa598", "#fff"];

/** Holds the answer's place in the page while the show fills the screen. */
const Waiting = () => <p aria-hidden className="wide text-[3.8em] leading-[0.95]">&nbsp;</p>;

/** Falling down a hole lined with names. */
function Tunnel({ names, people, elapsed }: Props) {
  const { done, live } = useRoulette(names.length, elapsed);
  return (
    <>
      {done ? <Answer people={people} /> : <Waiting />}
      {live && (
        <div aria-hidden className={`trip ${done ? "is-done" : ""}`}>
          <div className="trip-spin">
            {Array.from({ length: 14 }, (_, k) => (
              <span key={k} className="wide tunnel-name" style={{ color: INKS[k % INKS.length], animationDelay: `${(k / 14) * -1.9}s`, rotate: `${k * 26}deg` }}>
                {names[k % names.length]}
              </span>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

/** Rings of names turning against each other, then sucked into the middle. */
function Mandala({ names, people, elapsed }: Props) {
  const { i, done, live } = useRoulette(names.length, elapsed);
  return (
    <>
      {done ? <Answer people={people} /> : <Waiting />}
      {live && (
        <div aria-hidden className={`trip ${done ? "is-done is-sucked" : ""}`}>
          {[0, 1, 2].map((ring) => (
            <div key={ring} className="mandala" style={{ "--ring": ring, animationDirection: ring % 2 ? "reverse" : "normal" } as React.CSSProperties}>
              {Array.from({ length: 10 }, (_, k) => (
                <span key={k} className="wide mandala-name" style={{ "--k": k, color: INKS[(k + ring + i) % INKS.length] } as React.CSSProperties}>
                  {names[(i + ring) % names.length]}
                </span>
              ))}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

const cell = (i: number) => ({ "--i": i, "--col": i % 2, "--row": i >> 1 }) as React.CSSProperties;

/** A light jumps between the cards and stops; the wrong ones are knocked out. */
function Cards({ names, people: answer, elapsed, picked }: Props) {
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
      {done && picked && answer.includes(picked) && <Confetti />}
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
