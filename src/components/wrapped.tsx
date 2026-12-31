"use client";

import { useEffect, useRef, useState } from "react";
import { LAND_AT_MS, type PublicState } from "@/lib/quiz";

type Q = NonNullable<PublicState["question"]>;

const VERT = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
// Ripples of oil-slick colour, bent by a few layers of sine warping.
const FRAG = `precision highp float;
uniform vec2 r;uniform float t;uniform float e;
void main(){
  vec2 p=(gl_FragCoord.xy*2.-r)/min(r.x,r.y);
  vec2 q=p*.75;
  for(float i=1.;i<4.;i++){
    q.x+=.55/i*sin(i*1.4*q.y+t*.35+i*1.7);
    q.y+=.45/i*cos(i*1.2*q.x-t*.28+i*.9);
  }
  float d=length(q-vec2(.7,1.1))*(1.15+e*.35)-t*(.10+e*.05);
  float w=fract(d);
  float band=smoothstep(0.,.18,w)*smoothstep(1.,.55,w);
  vec3 c=mix(vec3(1.,.30,.24),vec3(.30,.95,.38),smoothstep(.12,.42,w));
  c=mix(c,vec3(.22,.45,1.),smoothstep(.38,.62,w));
  c=mix(c,vec3(1.,.66,.6),smoothstep(.62,.95,w));
  float sheen=pow(.5+.5*sin(d*12.566+q.x*3.),6.);
  c=c*band*(.8+e*.35)+sheen*band*.22;
  float g=fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5);
  gl_FragColor=vec4(c+(g-.5)*.07+.05,1.);
}`;

/** Full-bleed animated backdrop. Falls back to a CSS gradient without WebGL. */
export function WrappedBackdrop({ excited }: { excited: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const target = useRef(0);
  useEffect(() => {
    target.current = excited ? 1 : 0;
  }, [excited]);

  useEffect(() => {
    const canvas = ref.current;
    const gl = canvas?.getContext("webgl", { antialias: false, powerPreference: "low-power" });
    if (!canvas || !gl) return;
    const prog = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(prog, 0, "a");
    gl.vertexAttribPointer(gl.getAttribLocation(prog, "a"), 2, gl.FLOAT, false, 0, 0);
    const [r, t, e] = ["r", "t", "e"].map((n) => gl.getUniformLocation(prog, n));

    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, last = 0, time = 8, energy = 0;
    const draw = (now: number) => {
      if (!still) raf = requestAnimationFrame(draw);
      if (now - last < 30 && !still) return; // ~30 fps is plenty and spares batteries
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      energy += (target.current - energy) * Math.min(1, dt * 3);
      time += dt * (1 + energy * 5);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(r, canvas.width, canvas.height);
      gl.uniform1f(t, time);
      gl.uniform1f(e, energy);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const size = () => {
      const k = Math.min(1, 1100 / Math.max(innerWidth, innerHeight));
      canvas.width = innerWidth * k;
      canvas.height = innerHeight * k;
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

  return <canvas ref={ref} aria-hidden className={`wrapped-canvas ${excited ? "is-excited" : ""}`} />;
}

/** Story-style progress: one segment per question in the round. */
export function StoryBar({ q }: { q: Q }) {
  return (
    <div aria-hidden className="flex gap-1">
      {Array.from({ length: q.total }, (_, i) => (
        <span key={i} className={`h-1 flex-1 rounded-full bg-current ${i < q.number ? "" : "opacity-25"}`} />
      ))}
    </div>
  );
}

/** Album art. Sits above the title on phones, and fills the right side of a TV. */
export function Cover({ src, className = "" }: { src: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- remote art at its final size already
  return src ? <img src={src} alt="" className={`rounded-lg bg-black/30 object-cover ${className}`} /> : null;
}

export function WrappedSong({ q, small }: { q: Q; small: boolean }) {
  if (!q.song) return null;
  // Long titles get smaller type so they never fill the whole screen.
  const len = q.song.title.length;
  const size = small || q.song.cover ? (len > 13 ? "text-[1.6em]" : "text-[2em]") : len > 24 ? "text-[2em]" : len > 13 ? "text-[2.5em]" : "text-[3.2em]";
  return (
    <div key={q.id}>
      <Cover src={q.song.cover} className={`wrapped-cover`} />
      <p className={`wide leading-[0.95] break-words transition-[font-size] duration-500 ${size}`}>
        {q.song.title.split(" ").map((w, i) => (
          <span key={i} className="rise-clip">
            <span className="rise" style={{ animationDelay: `${i * 90}ms` }}>{w}</span>{" "}
          </span>
        ))}
      </p>
      <p className="rise mt-[0.5em] text-[1.25em] font-semibold text-white" style={{ animationDelay: "350ms" }}>{q.song.artist}</p>
    </div>
  );
}

/** Counted from the server's clock, so every phone lands together. */
const timeLeft = (elapsed: number) => Math.max(0, LAND_AT_MS - elapsed);

/** Fades in just after the roulette lands. */
export function Late({ elapsed, children }: { elapsed: number; children: React.ReactNode }) {
  const [delay] = useState(() => timeLeft(elapsed) + 400);
  return <span className="late" style={{ animationDelay: `${delay}ms` }}>{children}</span>;
}

/** Counts up, slower and slower, until the moment every phone should land. */
export function useRoulette(count: number, elapsed: number) {
  const [total] = useState(() => timeLeft(elapsed)); // fixed when the reveal arrives
  const [i, setI] = useState(0);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const quick = !total || count < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      const p = (performance.now() - start) / total;
      if (quick || p >= 1) return setDone(true);
      setI((n) => n + 1);
      timer = setTimeout(step, Math.min(55 + 260 * p ** 3, total * (1 - p) + 1));
    };
    timer = setTimeout(step, 0);
    return () => clearTimeout(timer);
  }, [count, total]);
  return { i, done };
}

/** Spins through every name, then lands on the answer. */
export function WrappedReveal({ names, people, elapsed }: { names: string[]; people: string[]; elapsed: number }) {
  const { i, done } = useRoulette(names.length, elapsed);

  if (!done)
    return (
      <p aria-hidden className="wide text-[3em] leading-none break-words opacity-70">{names[i % names.length]}</p>
    );
  return (
    <ul role="status" className={`wide leading-[0.95] text-white ${people.length > 2 ? "text-[2.2em]" : "text-[3.8em]"}`}>
      {(people.length ? people : ["Ingen!"]).map((p, k) => (
        <li key={p} className="land break-words" style={{ animationDelay: `${k * 350}ms` }}>{p}</li>
      ))}
    </ul>
  );
}
