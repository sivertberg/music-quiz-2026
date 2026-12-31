import { LOOKS } from "@/lib/looks";
import { ROUNDS, type PublicState } from "@/lib/quiz";
import { MysteryRecord } from "./record";
import { WrappedReveal } from "./reveals";
import { Cover, StoryBar, WrappedSong } from "./wrapped";

type Q = NonNullable<PublicState["question"]>;
type Row = NonNullable<PublicState["scores"]>[number];

export function RoundHeader({ q }: { q: Q }) {
  return (
    <header>
      {q.round === "wrapped" && <div className="mb-4"><StoryBar q={q} /></div>}
      <div className="flex items-baseline justify-between gap-4">
        <h1 className={q.round === "song" ? "tall text-[2.5em] whitespace-nowrap" : "text-[1.75em] leading-none font-extrabold tracking-tight"}>{ROUNDS[q.round].name}</h1>
        <span className="shrink-0 font-semibold tabular-nums">{q.number} av {q.total}</span>
      </div>
      <p className={`mt-2 ${q.ask ? "text-[1.2em] font-bold" : ""}`}>{q.ask || ROUNDS[q.round].rule}</p>
    </header>
  );
}

type BodyProps = { q: Q; answer: PublicState["answer"]; open: boolean; form?: boolean };

export function QuestionBody({ q, answer, open, form = false }: BodyProps) {
  if (q.round === "song")
    return <MysteryRecord q={q} cover={answer?.cover ?? ""} revealed={!!answer} playing={open || !!answer} tight={form} />;
  if (q.round === "translate" && q.lyrics)
    return <p className="text-[1.4em] leading-snug font-semibold whitespace-pre-line">{q.lyrics}</p>;
  if (q.round === "wrapped") return <WrappedSong q={q} small={!!answer} />;
  if (q.round === "hints")
    return (
      <ol className="space-y-3">
        {[0, 1, 2].map((i) => (
          <li key={i} className={`flex gap-3 rounded-2xl border-2 border-current p-4 ${q.hints[i] ? "" : "border-dashed opacity-50"}`}>
            <span className="font-extrabold tabular-nums">{3 - i} p</span>
            <span className="text-[1.15em] font-semibold">{q.hints[i] ?? "Kommer"}</span>
          </li>
        ))}
      </ol>
    );
  return null;
}

type RevealProps = { q: Q; answer: NonNullable<PublicState["answer"]>; elapsed: number; mix?: boolean; picked?: string };

export function Reveal({ q, answer, elapsed, mix = LOOKS.mix, picked }: RevealProps) {
  if (q.round === "wrapped") return <WrappedReveal style={mix ? q.number - 1 : 0} names={q.participants} people={answer.people} elapsed={elapsed} picked={picked} />;
  if (q.round === "song")
    return (
      <div role="status">
        <p className={`tall slam answer-title break-words ${answer.title.length > 22 ? "text-[2.6em]" : "text-[3.6em]"}`}>{answer.title}</p>
        <p className="slam mt-1 text-[1.3em] font-bold" style={{ animationDelay: "0.55s" }}>{answer.artist}</p>
      </div>
    );
  return (
    <div className="flex flex-wrap items-center gap-5 rounded-3xl bg-ink p-6 text-paper">
      {q.round !== "warmup" && <Cover src={answer.cover} className="size-[6.5em]" />}
      <div className="min-w-[8em] flex-1">
      <p className="font-semibold text-sun">Fasit</p>
      <p className="mt-1 text-[1.8em] leading-tight font-extrabold">{answer.title}</p>
      {answer.artist && <p className="text-[1.2em]">{answer.artist}</p>}
      </div>
    </div>
  );
}

export function Board({ rows, me }: { rows: Row[]; me?: string }) {
  return (
    <ol className="space-y-2">
      {rows.map((r) => (
        <li
          key={r.id}
          className={`flex items-baseline gap-4 rounded-2xl px-5 py-3 font-bold ${r.place === 1 ? "bg-sun text-[1.3em] text-ink" : "bg-paper/10"} ${r.id === me ? "ring-3 ring-paper" : ""}`}
        >
          <span className="w-[1.4em] shrink-0 tabular-nums">{r.place}</span>
          <span className="min-w-0 flex-1 break-words">{r.name}</span>
          <span className="tabular-nums">{r.points}</span>
        </li>
      ))}
    </ol>
  );
}

export const Lost = () => (
  <p role="status" className="fixed inset-x-0 top-0 z-10 bg-ink p-2 text-center font-semibold text-sun">
    Mistet kontakten. Prøver igjen …
  </p>
);
