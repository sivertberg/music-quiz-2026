"use client";

import { useEffect, useState } from "react";
import { WaitingFeed } from "@/components/feed";
import { Board, Lost, QuestionBody, Reveal, RoundHeader } from "@/components/shared";
import { Late, WrappedBackdrop } from "@/components/wrapped";
import { call, usePoll, useStored } from "@/lib/client";
import { coverOf, pageOf, type Payload, type PublicState } from "@/lib/quiz";

export default function TeamPage() {
  const [token, setToken] = useStored("quiz-token");
  const { data, lost, refresh } = usePoll<PublicState>("/api/state", "x-team-token", token ?? null, pageOf, coverOf);

  // The host can hand a team its link if their phone dies: /?team=<token>
  useEffect(() => {
    const t = new URLSearchParams(location.search).get("team");
    if (!t) return;
    history.replaceState(null, "", "/");
    setToken(t);
  }, [setToken]);

  if (token === undefined || !data)
    return <main className="stage grid place-items-center text-xl">{lost ? <Lost /> : "Laster …"}</main>;

  const me = token ? data.me : null;
  const q = me ? data.question : null;
  return (
    <main data-round={q?.round ?? "lobby"} data-tint={q ? q.number % 5 : undefined} className="stage">
      {q?.round === "wrapped" && <WrappedBackdrop excited={!!data.answer} />}
      {lost && <Lost />}
      <div className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 p-5 text-lg">
        {!me ? (
          <Join onJoin={setToken} />
        ) : (
          <>
            <div className="flex justify-between gap-4 font-bold">
              <span className="min-w-0 break-words">{me.name}</span>
              {/* Held back in Wrapped so the total can't spoil the roulette. */}
              <span className="shrink-0 tabular-nums">
                {q?.round === "wrapped" && data.answer ? <Late key={q.id} elapsed={data.elapsed}>{me.points} poeng</Late> : `${me.points} poeng`}
              </span>
            </div>
            {q ? (
              <Play key={`${q.id}-${q.hint}`} data={data} q={q} me={me} token={token!} refresh={refresh} />
            ) : data.scores ? (
              <>
                <h1 className="text-5xl font-extrabold tracking-tight">Stillingen</h1>
                <Board rows={data.scores} me={me.id} />
              </>
            ) : (
              <>
                <div>
                  <h1 className="text-3xl leading-none font-extrabold tracking-tight">Dere er med!</h1>
                  <p className="mt-1.5 text-base">Vi starter snart. La denne siden stå åpen.</p>
                </div>
                <WaitingFeed />
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}

function Join({ onJoin }: { onJoin: (token: string) => void }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      onJoin((await call<{ token: string }>("/api/join", {}, { name })).token);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="my-auto flex flex-col gap-4">
      <h1 className="text-6xl leading-[0.95] font-extrabold tracking-tight">
        Musikk&shy;quiz <span className="text-sun">2026</span>
      </h1>
      <p className="text-xl">Én telefon per lag.</p>
      <label className="font-bold" htmlFor="name">Hva heter laget?</label>
      <input id="name" className="field" value={name} maxLength={30} autoComplete="off" onChange={(e) => setName(e.target.value)} />
      {error && <p role="alert" className="font-semibold text-sun">{error}</p>}
      <button className="btn !bg-sun !text-ink" disabled={busy || !name.trim()}>Bli med</button>
    </form>
  );
}

type PlayProps = {
  data: PublicState;
  q: NonNullable<PublicState["question"]>;
  me: NonNullable<PublicState["me"]>;
  token: string;
  refresh: () => Promise<void>;
};

function Play({ data, q, me, token, refresh }: PlayProps) {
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
      await call("/api/answer", { "x-team-token": token }, { qid: q.id, hint: q.hint, ...draft });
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

  return (
    <>
      <RoundHeader q={q} />
      <QuestionBody q={q} answer={data.answer} open={data.phase === "open"} form={showForm} />
      {data.answer && <Reveal q={q} answer={data.answer} elapsed={data.elapsed} />}
      {data.answer && (
        <p className="text-2xl font-extrabold">
          {q.round === "wrapped" ? <Late elapsed={data.elapsed}>{result}</Late> : result}
        </p>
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
