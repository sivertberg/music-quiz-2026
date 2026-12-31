"use client";

import { useEffect, useRef } from "react";
import type { Looks } from "@/lib/looks";
import { MysteryRecord } from "./record";

type DeckProps = Parameters<typeof MysteryRecord>[0];

export function SongDeck({ look, ...p }: DeckProps & { look: Looks["song"] }) {
  if (look === "tape") return <MysteryTape {...p} />;
  if (look === "speaker") return <MysterySpeaker {...p} />;
  if (look === "disco") return <MysteryDisco {...p} />;
  return <MysteryRecord {...p} />;
}

const deckClass = (kind: string, p: DeckProps) =>
  `deck deck-${kind} ${p.tight ? "is-tight" : ""} ${p.revealed ? "is-revealed" : ""} ${p.playing ? "" : "is-stopped"}`;

const Art = ({ cover, n, className }: { cover: string; n: number; className: string }) => (
  <div className={className}>
    {/* eslint-disable-next-line @next/next/no-img-element -- remote art at its final size already */}
    {cover ? <img src={cover} alt="" /> : <span className="tall">{n}</span>}
  </div>
);

const Reel = ({ x }: { x: number }) => (
  <g transform={`translate(${x} 104)`}>
    <circle r="23" fill="#fff8ea" />
    <g className="reel">
      {[0, 60, 120, 180, 240, 300].map((a) => <rect key={a} x="-3" y="-22" width="6" height="9" fill="#17142b" transform={`rotate(${a})`} />)}
      <circle r="12" fill="none" stroke="#17142b" strokeWidth="2" />
    </g>
  </g>
);

/** A mixtape. The case with the cover slides in over it. */
function MysteryTape(p: DeckProps) {
  return (
    <div aria-hidden className={deckClass("tape", p)}>
      <svg viewBox="0 0 320 204" className="tape">
        <rect x="2" y="2" width="316" height="200" rx="14" fill="#17142b" />
        <rect x="18" y="16" width="284" height="138" rx="8" fill="#fff8ea" />
        <path d="M18 74h284v14H18z" fill="var(--label)" />
        <path d="M18 92h284v14H18z" fill="var(--bg)" />
        <path d="M18 110h284v14H18z" fill="var(--label)" />
        <text className="tall" x="30" y="58" fontSize="38" fill="#17142b">{`Spor ${p.q.number}`}</text>
        <text className="tall" x="290" y="58" fontSize="38" textAnchor="end" fill="#17142b">Hvem?</text>
        <path d="M30 65h260" stroke="#17142b" strokeWidth="2" />
        <rect x="66" y="74" width="188" height="60" rx="30" fill="#17142b" />
        <circle cx="104" cy="104" r="29" fill="#5b3a2e" />
        <path d="M138 90h44v28h-44z" fill="#5b3a2e" />
        <Reel x={104} />
        <Reel x={216} />
        <path d="M66 202l10-34h168l10 34z" fill="#2f2a4d" />
        {[98, 222].map((x) => <circle key={x} cx={x} cy="186" r="6" fill="var(--bg)" />)}
        {[[11, 11], [309, 11], [11, 193], [309, 193]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="3" fill="#6c6690" />)}
      </svg>
      {p.revealed && <Art cover={p.cover} n={p.q.number} className="sleeve" />}
    </div>
  );
}

/** A speaker thumping away. The cover bursts out of the cone. */
function MysterySpeaker(p: DeckProps) {
  return (
    <div aria-hidden className={deckClass("speaker", p)}>
      <div className="speaker">
        {[0, 1, 2].map((i) => <i key={i} className="wave" style={{ animationDelay: `${i * -0.73}s` }} />)}
        <div className="cone">
          <div className="cone-in"><span className="tall">?</span></div>
        </div>
        {p.revealed && <Art cover={p.cover} n={p.q.number} className="burst" />}
      </div>
    </div>
  );
}

const noise = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5;
  return x - Math.floor(x);
};
const GLINTS = ["#ff5fa2", "#ffc93c", "#5fd4ff", "#b9a2ff", "#fff8ea"];

/** Mirror tiles on a turning sphere. */
function drawBall(c: CanvasRenderingContext2D, t: number) {
  const R = c.canvas.width / 2;
  c.clearRect(0, 0, R * 2, R * 2);
  c.fillStyle = "#1b1140";
  c.beginPath();
  c.arc(R, R, R - 1, 0, 7);
  c.fill();
  const rows = 15;
  for (let r = 0; r < rows; r++) {
    const a = ((r + 0.05) / rows - 0.5) * Math.PI;
    const b = ((r + 0.95) / rows - 0.5) * Math.PI;
    const mid = (a + b) / 2;
    const n = Math.max(5, Math.round(30 * Math.cos(mid)));
    for (let i = 0; i < n; i++) {
      const w = (Math.PI * 2) / n;
      const lon = ((i * w + t * 0.45) % (Math.PI * 2)) - Math.PI;
      if (Math.abs(lon) > Math.PI / 2 - w * 0.3) continue;
      const id = r * 41 + i;
      const at = (l: number, k: number) => [R + (R - 2) * Math.cos(k) * Math.sin(l), R + (R - 2) * Math.sin(k)] as const;
      const light = Math.cos(mid + 0.55) * Math.cos(lon + 0.5);
      const flash = Math.max(0, Math.sin(t * (1 + noise(id)) + id * 2.4)) ** 14;
      c.fillStyle = flash > 0.35 ? "#ffffff" : GLINTS[Math.floor(noise(id + 9) * GLINTS.length)];
      c.globalAlpha = flash > 0.35 ? 1 : Math.min(1, Math.max(0.12, light * (0.35 + 0.65 * noise(id + 3))));
      c.beginPath();
      c.moveTo(...at(lon - w * 0.45, a));
      c.lineTo(...at(lon + w * 0.45, a));
      c.lineTo(...at(lon + w * 0.45, b));
      c.lineTo(...at(lon - w * 0.45, b));
      c.fill();
    }
  }
  c.globalAlpha = 1;
}

/** Spots of light sweeping the whole room. */
function drawRoom(c: CanvasRenderingContext2D, t: number, party: number) {
  const { width: W, height: H } = c.canvas;
  c.clearRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) {
    const u = (noise(i) + t * (0.018 + 0.03 * party) * (i % 2 ? 1 : 0.7)) % 1;
    const x = (u * 1.3 - 0.15) * W;
    const y = noise(i + 100) * H + Math.sin(u * Math.PI) * -0.08 * H;
    const s = (0.012 + 0.022 * noise(i + 200)) * Math.max(W, H * 0.6);
    c.globalAlpha = (0.12 + 0.3 * noise(i + 300)) * (0.6 + 0.4 * Math.sin(t * 1.5 + i)) * (1 + party * 0.6);
    c.fillStyle = GLINTS[i % GLINTS.length];
    c.beginPath();
    c.ellipse(x, y, s, s * 0.72, (u - 0.5) * 1.2, 0, 7);
    c.fill();
  }
  c.globalAlpha = 1;
}

/** New Year's disco ball. The cover drops in under it. */
function MysteryDisco(p: DeckProps) {
  const ball = useRef<HTMLCanvasElement>(null);
  const room = useRef<HTMLCanvasElement>(null);
  const mode = useRef({ playing: p.playing, revealed: p.revealed });
  useEffect(() => {
    mode.current = { playing: p.playing, revealed: p.revealed };
  }, [p.playing, p.revealed]);
  useEffect(() => {
    const b = ball.current?.getContext("2d");
    const r = room.current?.getContext("2d");
    if (!b || !r) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, last = 0, t = 3;
    const draw = (now: number) => {
      if (!still) raf = requestAnimationFrame(draw);
      if (now - last < 30 && !still) return; // ~30 fps spares batteries
      const { playing, revealed } = mode.current;
      if (playing) t += Math.min(0.1, (now - last) / 1000) * (revealed ? 1.8 : 1);
      last = now;
      drawBall(b, t);
      drawRoom(r, t, revealed ? 1 : 0);
    };
    const size = () => {
      r.canvas.width = innerWidth / 1.5;
      r.canvas.height = innerHeight / 1.5;
      if (still) draw(0);
    };
    size();
    addEventListener("resize", size);
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("resize", size);
    };
  }, []);
  return (
    <>
      <canvas ref={room} aria-hidden className="disco-room" />
      <div aria-hidden className={deckClass("disco", p)}>
        <div className="ball">
          <canvas ref={ball} width={600} height={600} />
        </div>
        {p.revealed && <Art cover={p.cover} n={p.q.number} className="drop" />}
      </div>
    </>
  );
}
