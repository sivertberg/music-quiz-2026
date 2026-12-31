import type { PublicState } from "@/lib/quiz";

type Q = NonNullable<PublicState["question"]>;

/**
 * The mystery record. It spins while teams guess, then slides out of its
 * sleeve with the answer. The disc is one element throughout, so it glides.
 */
export function MysteryRecord({ q, cover, revealed, playing, tight }: { q: Q; cover: string; revealed: boolean; playing: boolean; tight: boolean }) {
  const ring = `label-ring-${q.id}`;
  return (
    <div aria-hidden className={`deck ${tight ? "is-tight" : ""} ${revealed ? "is-revealed" : ""} ${playing ? "" : "is-stopped"}`}>
      <div className="disc">
        <div className="disc-shine" />
        <svg viewBox="0 0 100 100" className="disc-label">
          <circle cx="50" cy="50" r="50" fill="var(--label)" />
          <path id={ring} d="M50 50m-38 0a38 38 0 1 1 76 0a38 38 0 1 1 -76 0" fill="none" />
          <text className="tall" fontSize="13" fill="#17142b">
            <textPath href={`#${ring}`} textLength="232">{`SPOR ${q.number} ✶ HVEM ER DETTE? ✶ `}</textPath>
          </text>
          <text className="tall" x="50" y="43" fontSize="26" textAnchor="middle" fill="#17142b">?</text>
          <circle cx="50" cy="50" r="4" fill="var(--bg)" />
        </svg>
      </div>
      {revealed && (
        <div className="sleeve">
          {/* eslint-disable-next-line @next/next/no-img-element -- remote art at its final size already */}
          {cover ? <img src={cover} alt="" /> : <span className="tall">{q.number}</span>}
        </div>
      )}
    </div>
  );
}
