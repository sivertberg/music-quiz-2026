"use client";

import { useEffect, useState } from "react";
import { WaitingFeed } from "@/components/feed";
import { Play } from "@/components/play";
import { Board, Lost } from "@/components/shared";
import { Late, WrappedBackdrop } from "@/components/wrapped";
import { call, usePoll, useStored } from "@/lib/client";
import { LOOKS, sceneOf } from "@/lib/looks";
import { coverOf, pageOf, type PublicState } from "@/lib/quiz";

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
    <main data-round={q?.round ?? "lobby"} data-tint={q ? q.number % 5 : undefined} data-look={LOOKS.song} data-scene={sceneOf(q)} className="stage">
      {q?.round === "wrapped" && <WrappedBackdrop excited={!!data.answer} scene={sceneOf(q)} />}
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
              <Play key={`${q.id}-${q.hint}`} data={data} q={q} me={me} refresh={refresh}
                cheer={(counts) => call("/api/cheer", { "x-team-token": token! }, { qid: q.id, ...counts })}
                send={(draft) => call("/api/answer", { "x-team-token": token! }, { qid: q.id, hint: q.hint, ...draft })} />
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
