"use client";

import { useState } from "react";
import { Cover } from "./wrapped";
import { ROUND_ORDER, ROUNDS, sortQuestions, type Question, type Quiz, type Round } from "@/lib/quiz";

type Props = { quiz: Quiz; act: (body: Record<string, unknown>) => Promise<boolean>; busy: boolean };

const noSong = (r: Round) => r === "hints" || r === "warmup";

export function Editor({ quiz, act, busy }: Props) {
  // null means "no unsaved edits": show what the server has.
  const [draft, setDraft] = useState<Quiz | null>(null);
  const [names, setNames] = useState<string | null>(null);
  const cur = draft ?? quiz;
  const dirty = draft !== null || names !== null;

  const parseNames = (s: string) => [...new Set(s.split(/[\n,]/).map((x) => x.trim()).filter(Boolean))];
  const participants = names === null ? cur.participants : parseNames(names);
  const setQs = (questions: Question[]) => setDraft({ ...cur, questions });
  const patch = (id: string, p: Partial<Question>) => setQs(cur.questions.map((q) => (q.id === id ? { ...q, ...p } : q)));
  const add = (round: Round) =>
    setQs(sortQuestions([...cur.questions, { id: crypto.randomUUID(), round, title: "", artist: "", lyrics: "", people: [], hints: round === "hints" ? ["", "", ""] : [] }]));
  const move = (q: Question, by: number) => {
    const group = cur.questions.filter((x) => x.round === q.round);
    const i = group.indexOf(q);
    if (!group[i + by]) return;
    [group[i], group[i + by]] = [group[i + by], group[i]];
    setQs(ROUND_ORDER.flatMap((r) => (r === q.round ? group : cur.questions.filter((x) => x.round === r))));
  };
  async function save() {
    if (await act({ action: "quiz", quiz: { participants, questions: cur.questions } })) {
      setDraft(null);
      setNames(null);
    }
  }

  return (
    <div className="space-y-10">
      <div>
        <label htmlFor="names" className="text-2xl font-extrabold">Deltakere</label>
        <p className="mb-2 text-paper/75">Ett navn per linje. Wrapped viser den riktige og tre tilfeldige andre.</p>
        <textarea id="names" rows={5} className="input" value={names ?? cur.participants.join("\n")} onChange={(e) => setNames(e.target.value)} />
      </div>
      {ROUND_ORDER.map((r) => (
        <section key={r}>
          <h2 className="text-2xl font-extrabold">{ROUNDS[r].name}</h2>
          <p className="mb-3 text-paper/75">{ROUNDS[r].rule}</p>
          <ul className="space-y-3">
            {cur.questions.filter((q) => q.round === r).map((q, i) => (
              <li key={q.id} className="space-y-2 rounded-xl bg-paper/10 p-3">
                <div className="flex items-center gap-2">
                  <span className="mr-auto font-bold">{i + 1}</span>
                  <button className="btn-sm" aria-label="Flytt opp" onClick={() => move(q, -1)}>↑</button>
                  <button className="btn-sm" aria-label="Flytt ned" onClick={() => move(q, 1)}>↓</button>
                  <button className="btn-sm" onClick={() => setQs(cur.questions.filter((x) => x.id !== q.id))}>Slett</button>
                </div>
                <input className="input" aria-label={noSong(r) ? "Svar" : "Låt"} placeholder={r === "warmup" ? "Svar (kan stå tomt, da bestemmer du hvem som har rett)" : noSong(r) ? "Svar" : "Låt"} value={q.title} onChange={(e) => patch(q.id, { title: e.target.value, cover: "" })} />
                {!noSong(r) && <input className="input" aria-label="Artist" placeholder="Artist" value={q.artist} onChange={(e) => patch(q.id, { artist: e.target.value, cover: "" })} />}
                {!noSong(r) && (
                  <div className="flex items-center gap-3">
                    <Cover src={q.cover ?? ""} className="size-14" />
                    <input className="input" aria-label="Lenke til cover" placeholder="Cover: finnes automatisk når du lagrer" value={q.cover ?? ""} onChange={(e) => patch(q.id, { cover: e.target.value })} />
                  </div>
                )}
                {r === "warmup" && <input className="input" aria-label="Spørsmål" placeholder="Spørsmål" value={q.lyrics} onChange={(e) => patch(q.id, { lyrics: e.target.value })} />}
                {r === "wrapped" && <input className="input" aria-label="Eget spørsmål" placeholder={`Eget spørsmål (ellers: ${ROUNDS.wrapped.rule})`} value={q.lyrics} onChange={(e) => patch(q.id, { lyrics: e.target.value })} />}
                {r === "translate" && <textarea className="input" rows={4} aria-label="Oversatt tekst" placeholder="Oversatt tekst (vises på skjermen, kan stå tom)" value={q.lyrics} onChange={(e) => patch(q.id, { lyrics: e.target.value })} />}
                {r === "hints" && [0, 1, 2].map((h) => (
                  <input key={h} className="input" aria-label={`Hint ${h + 1}`} placeholder={`Hint ${h + 1}${h === 0 ? " (vanskeligst)" : ""}`} value={q.hints[h] ?? ""}
                    onChange={(e) => patch(q.id, { hints: [0, 1, 2].map((k) => (k === h ? e.target.value : q.hints[k] ?? "")) })} />
                ))}
                {r === "wrapped" && (
                  <div className="flex flex-wrap gap-2">
                    {participants.map((p) => {
                      const on = q.people.includes(p);
                      return <button key={p} aria-pressed={on} className={`btn-sm ${on ? "bg-[#3ddc84] text-ink" : ""}`} onClick={() => patch(q.id, { people: on ? q.people.filter((x) => x !== p) : [...q.people, p] })}>{p}</button>;
                    })}
                    {!participants.length && <p className="text-sun">Legg inn deltakere øverst først.</p>}
                  </div>
                )}
              </li>
            ))}
          </ul>
          <button className="btn-sm mt-3" onClick={() => add(r)}>+ Legg til</button>
        </section>
      ))}
      <p className="text-paper/75">Flere godkjente svar? Skill dem med |, for eksempel «KOS | Karpe KOS». Det første vises som fasit.</p>
      {dirty && (
        <div className="fixed inset-x-0 bottom-0 flex items-center justify-center gap-3 bg-sun p-3 text-ink">
          <span className="font-bold">Ulagrede endringer</span>
          <button className="rounded-xl bg-ink px-5 py-3 font-bold text-paper" disabled={busy} onClick={save}>Lagre</button>
          <button className="font-semibold underline" onClick={() => { setDraft(null); setNames(null); }}>Forkast</button>
        </div>
      )}
    </div>
  );
}
