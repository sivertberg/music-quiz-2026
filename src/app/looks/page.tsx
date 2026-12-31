"use client";

import { useState } from "react";
import { Play } from "@/components/play";
import { REVEALS } from "@/components/reveals";
import { WrappedBackdrop } from "@/components/wrapped";
import type { Looks } from "@/lib/looks";
import type { Payload, PublicState } from "@/lib/quiz";

// Made-up questions on purpose: this page is public and must not hint at the quiz.
const art = (id: string) => `https://cdn-images.dzcdn.net/images/cover/${id}/1000x1000-000000-80-0-0.jpg`;
const SONGS = [
  ["Take On Me", "a-ha", art("c6e1c81758b0abb444888c863f686deb")],
  ["Mr. Brightside", "The Killers", art("38bb1c3329d465a3e6d4ebfe579df121")],
  ["Dancing Queen", "ABBA", art("6d99196c168eaf687e0d3c88a7a87604")],
];
const NAMES = ["Kari", "Per", "Anne-Lise", "Ola"];
const TABS: { name: string; looks: Looks; round: "song" | "wrapped" }[] = [
  { name: "Plate", looks: { mix: false }, round: "song" },
  { name: "Wrapped", looks: { mix: false }, round: "wrapped" },
  { name: "Wrapped miks", looks: { mix: true }, round: "wrapped" },
];

/** Try every look with demo songs. Nothing here touches the real quiz. */
export default function LooksPage() {
  const [tab, setTab] = useState(0);
  const [n, setN] = useState(0);
  const [open, setOpen] = useState(true);
  const [sent, setSent] = useState<Payload | null>(null);
  const { looks, round } = TABS[tab];
  const [title, artist, cover] = SONGS[n % SONGS.length];
  const go = (nextTab: number, next: number) => {
    setTab(nextTab);
    setN(next);
    setOpen(true);
    setSent(null);
  };

  const id = `${tab}-${n}`;
  const wrapped = round === "wrapped";
  const right = NAMES[(n + 2) % NAMES.length];
  const q: NonNullable<PublicState["question"]> = {
    id, round, number: (n % 13) + 1, total: 13, hint: 0, lyrics: "", ask: "", hints: [],
    participants: wrapped ? NAMES : [], song: wrapped ? { title, artist, cover } : null,
  };
  const me = { id: "me", name: "Testlaget", points: 7, answers: sent ? [{ hint: 0, payload: sent }] : [], solved: false, earned: open ? null : wrapped ? Number(sent?.people?.[0] === right) : 1 };
  const data: PublicState = {
    phase: open ? "open" : "reveal", elapsed: 0, teams: [{ id: "me", name: me.name, answered: !!sent }, { id: "b", name: "B", answered: false }],
    question: q, answer: open ? null : { title, artist, cover, people: [right] }, scores: null, me,
    cheers: { mine: { fire: 0, skull: 0 }, others: { fire: 0, skull: 0 } },
  };
  return (
    <div className="flex h-dvh flex-col" style={{ "--show-top": "8rem" } as React.CSSProperties}>
      <nav className="z-10 shrink-0 space-y-2 bg-ink p-2 text-paper">
        <div className="flex gap-2 overflow-x-auto">
          {TABS.map((t, i) => (
            <button key={t.name} aria-pressed={i === tab} onClick={() => go(i, n)} className={`btn-sm shrink-0 !px-2.5 ${i === tab ? "!bg-sun !text-ink" : ""}`}>{t.name}</button>
          ))}
        </div>
        <div className="flex gap-2">
          <button className="btn-sm flex-1" onClick={() => setOpen(!open)}>{open ? "Vis svaret" : "Skjul svaret"}</button>
          <button className="btn-sm flex-1" onClick={() => go(tab, n + 1)}>Neste spørsmål</button>
        </div>
        {looks.mix && <p className="text-center text-sm font-semibold">{`Animasjon ${(n % REVEALS.length) + 1} av ${REVEALS.length}: ${REVEALS[n % REVEALS.length].name}`}</p>}
      </nav>
      <main data-round={round} data-tint={q.number % 5} className="stage flex-1 !overflow-x-hidden !overflow-y-auto !min-h-0">
        {wrapped && <WrappedBackdrop excited={!open} />}
        <div className="mx-auto flex min-h-full max-w-md overflow-clip flex-col gap-6 p-5 text-lg">
          <Play key={id} data={data} q={q} me={me} looks={looks} refresh={async () => {}} cheer={async () => {}} send={async (d) => setSent(d)} />
        </div>
      </main>
    </div>
  );
}
