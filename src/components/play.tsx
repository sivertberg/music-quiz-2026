"use client";

import { useState } from "react";
import { CheerButtons } from "@/components/cheers";
import { NameCards } from "@/components/cards";
import { QuestionBody, Reveal, RoundHeader } from "@/components/shared";
import { Late } from "@/components/wrapped";
import { LOOKS, type Looks } from "@/lib/looks";
import type { Cheers, Payload, PublicState } from "@/lib/quiz";

type PlayProps = {
  data: PublicState;
  q: NonNullable<PublicState["question"]>;
  me: NonNullable<PublicState["me"]>;
  send: (draft: Payload) => Promise<unknown>;
  cheer: (counts: Cheers) => Promise<unknown>;
  refresh: () => Promise<void>;
  looks?: Looks;
};

export function Play({ data, q, me, send, cheer, refresh, looks = LOOKS }: PlayProps) {
  const saved = me.answers.find((a) => a.hint === q.hint)?.payload;
  const [draft, setDraft] = useState<Payload>(saved ?? {});
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isHints = q.round === "hints";
  const result = me.earned ? `Dere fikk ${me.earned} poeng!` : "Ingen poeng denne gangen.";
  const answered = data.teams.filter((t) => t.answered).length;
  const showForm = data.phase === "open" && !me.solved && (!saved || editing);
  const empty = q.round === "wrapped" ? !draft.people?.length : !draft.title?.trim() && !draft.artist?.trim();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await send(draft);
      await refresh();
      setEditing(false);
    } catch (err) {
      setError((err as Error).message);
      refresh();
    }
    setBusy(false);
  }
  const pick = (p: string) =>
    setDraft({ people: [p] });

  if (q.round === "wrapped" && looks.cards)
    return (
      <>
        <RoundHeader q={q} />
        <QuestionBody q={q} answer={data.answer} open={data.phase === "open"} />
        <form onSubmit={submit} className="mt-auto flex flex-col gap-4">
          <NameCards names={q.participants} picked={(showForm ? draft : saved)?.people?.[0]} onPick={showForm ? pick : undefined}
            sent={!showForm} answer={data.answer?.people} elapsed={data.elapsed} won={!!me.earned} />
          {error && <p role="alert" className="font-bold">{error}</p>}
          {/* One height throughout, so the cards never move under a finger. */}
          <div className="flex min-h-15 items-center justify-between gap-3">
            {data.answer ? (
              <>
                <p className="text-2xl leading-tight font-extrabold text-white"><Late elapsed={data.elapsed}>{result}</Late></p>
                <CheerButtons cheers={data.cheers} send={cheer} />
              </>
            ) : showForm ? (
              <button className="btn w-full" disabled={busy || empty}>{busy ? "Sender …" : "Lås svaret"}</button>
            ) : (
              <>
                <p className="late font-bold text-white">
                  {data.phase === "open" ? `Låst! ${answered} av ${data.teams.length} lag har svart` : "Svarene er stengt"}
                </p>
                {saved && data.phase === "open" && (
                  <button type="button" className="shrink-0 font-bold text-white underline underline-offset-4" onClick={() => { setDraft(saved); setEditing(true); }}>Endre</button>
                )}
              </>
            )}
          </div>
        </form>
      </>
    );

  return (
    <>
      <RoundHeader q={q} />
      <QuestionBody q={q} answer={data.answer} open={data.phase === "open"} form={showForm} />
      {data.answer && <Reveal q={q} answer={data.answer} elapsed={data.elapsed} />}
      {data.answer && (
        <div className="flex items-center justify-between gap-3">
          <p className="text-2xl leading-tight font-extrabold">
            {q.round === "wrapped" ? <Late elapsed={data.elapsed}>{result}</Late> : result}
          </p>
          {q.round === "wrapped" && <CheerButtons cheers={data.cheers} send={cheer} />}
        </div>
      )}
      {me.solved && !data.answer && <p className="text-3xl font-extrabold">Riktig! Hold det for dere selv.</p>}
      {showForm && (
        <form onSubmit={submit} className="mt-auto flex flex-col gap-3">
          {q.round === "wrapped" ? (
            <div className="grid grid-cols-2 gap-3">
              {q.participants.map((p) => {
                const on = draft.people?.includes(p) ?? false;
                return (
                  <button key={p} type="button" aria-pressed={on} onClick={() => pick(p)}
                    className={`chip min-w-0 rounded-2xl px-2 py-4 text-xl font-bold break-words ${on ? "chip-on" : ""}`}>
                    {p}
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              <label className="font-bold" htmlFor="title">{isHints ? "Svar" : "Låt"}</label>
              <input id="title" className="field" maxLength={120} autoComplete="off" autoCorrect="off"
                value={draft.title ?? ""} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
              {!isHints && (
                <>
                  <label className="font-bold" htmlFor="artist">Artist</label>
                  <input id="artist" className="field" maxLength={120} autoComplete="off" autoCorrect="off"
                    value={draft.artist ?? ""} onChange={(e) => setDraft({ ...draft, artist: e.target.value })} />
                </>
              )}
            </>
          )}
          {error && <p role="alert" className="font-bold">{error}</p>}
          <button className="btn" disabled={busy || empty}>{busy ? "Sender …" : "Send svar"}</button>
        </form>
      )}
      {!showForm && !data.answer && !me.solved && (
        <div className="panel mt-auto rounded-3xl border-2 border-current p-5">
          <p className="font-extrabold">
            {!saved ? "Svarene er stengt" : data.phase === "open" ? (isHints ? "Svar sendt. Vent på neste hint." : "Svar sendt") : "Svarene er stengt. Dere svarte:"}
          </p>
          {saved && <p className="mt-1 break-words">{saved.people?.join(", ") ?? [saved.title, saved.artist].filter(Boolean).join(" – ")}</p>}
          {data.phase === "open" && <p className="mt-1">{answered} av {data.teams.length} lag har svart</p>}
          {saved && data.phase === "open" && !isHints && (
            <button className="mt-3 font-bold underline underline-offset-4" onClick={() => { setDraft(saved); setEditing(true); }}>
              Endre svaret
            </button>
          )}
        </div>
      )}
    </>
  );
}
