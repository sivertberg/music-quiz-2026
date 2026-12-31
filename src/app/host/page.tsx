"use client";

import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { Editor } from "@/components/editor";
import { Lost } from "@/components/shared";
import { call, usePoll, useStored } from "@/lib/client";
import { ROUND_ORDER, ROUNDS, nextQuestion, questionPoints, verdict, type Answer, type GameState, type Question, type Quiz, type Team } from "@/lib/quiz";

type HostData = {
  state: GameState;
  quiz: Quiz;
  teams: Team[];
  answers: Answer[];
  board: { id: string; name: string; points: number; place: number }[];
};
export type Act = (body: Record<string, unknown>) => Promise<boolean>;

export default function HostPage() {
  const [pin, setPin] = useStored("quiz-pin");
  if (pin === undefined) return null;
  return pin ? <Host pin={pin} logout={() => setPin(null)} /> : <Login onPin={setPin} />;
}

function Login({ onPin }: { onPin: (pin: string) => void }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await call("/api/host", { "x-host-pin": value.trim() });
      onPin(value.trim());
    } catch (err) {
      setError((err as Error).message);
    }
  }
  return (
    <form onSubmit={submit} className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 p-5">
      <h1 className="text-4xl font-extrabold">Vert</h1>
      <label htmlFor="pin" className="font-bold">Vertskode</label>
      <input id="pin" type="password" className="input" value={value} onChange={(e) => setValue(e.target.value)} />
      {error && <p role="alert" className="text-sun">{error}</p>}
      <button className="btn !bg-sun !text-ink" disabled={!value.trim()}>Logg inn</button>
    </form>
  );
}

function Host({ pin, logout }: { pin: string; logout: () => void }) {
  const { data, status, lost, refresh } = usePoll<HostData>("/api/host", "x-host-pin", pin);
  const [tab, setTab] = useState<"run" | "edit">("run");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const act: Act = async (body) => {
    setBusy(true);
    setError("");
    try {
      await call("/api/host", { "x-host-pin": pin }, body);
      await refresh();
      return true;
    } catch (err) {
      setError((err as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (status === 401)
    return <p className="p-6">Vertskoden er feil. <button className="underline" onClick={logout}>Logg inn på nytt</button></p>;
  if (!data) return <p className="p-6">{lost ? "Får ikke kontakt med serveren. Prøver igjen …" : "Laster …"}</p>;
  return (
    <main className="mx-auto max-w-5xl p-4 pb-24">
      {lost && <Lost />}
      <nav className="mb-6 flex flex-wrap items-center gap-2">
        <button className={`btn-sm ${tab === "run" ? "bg-paper text-ink" : ""}`} onClick={() => setTab("run")}>Kjør quiz</button>
        <button className={`btn-sm ${tab === "edit" ? "bg-paper text-ink" : ""}`} onClick={() => setTab("edit")}>Spørsmål ({data.quiz.questions.length})</button>
        <a className="btn-sm ml-auto" href="/screen" target="_blank">Åpne storskjerm</a>
      </nav>
      {error && <p role="alert" className="mb-4 rounded-lg bg-sun p-3 font-bold text-ink">{error}</p>}
      {/* Hidden, not unmounted, so unsaved edits survive a tab switch. */}
      <div hidden={tab !== "run"}><Run data={data} act={act} busy={busy} /></div>
      <div hidden={tab !== "edit"}><Editor quiz={data.quiz} act={act} busy={busy} /></div>
    </main>
  );
}

// The warm-up may have a question but no answer on file.
const nameOf = (q: Question) => q.title || q.lyrics;

function Run({ data, act, busy }: { data: HostData; act: Act; busy: boolean }) {
  const { state, quiz, teams, answers, board } = data;
  const qs = quiz.questions.filter((x) => x.id === state.qid || !quiz.off?.includes(x.round));
  const index = qs.findIndex((x) => x.id === state.qid);
  const q = qs[index] as Question | undefined;
  const go = (phase: GameState["phase"], qid = state.qid, hint = state.hint, extra: Partial<GameState> = {}) =>
    act({ action: "state", phase, qid, hint, paused: state.paused, from: state.at, ...extra });
  const previous = qs[index - 1] as Question | undefined;
  const upcoming = nextQuestion(quiz, state.qid);
  // These rounds can be switched on or off until they have begun.
  const optional = (["warmup", "translate"] as const)
    .map((round) => ({ round, count: quiz.questions.filter((x) => x.round === round).length, on: !quiz.off?.includes(round) }))
    .filter((o) => o.count > 0 && (!q || ROUND_ORDER.indexOf(q.round) < ROUND_ORDER.indexOf(o.round)));
  const lastHint = q?.round === "hints" ? Math.max(0, q.hints.length - 1) : 0;
  const answeredNow = q ? answers.filter((a) => a.qid === q.id && a.hint === state.hint).length : 0;

  let main: { label: string; run: () => void } | null = null;
  if (q && state.phase === "open")
    main = state.hint < lastHint
      ? { label: `Vis hint ${state.hint + 2}`, run: () => go("open", q.id, state.hint + 1) }
      : { label: "Steng svar", run: () => go("closed") };
  else if (q && state.phase === "closed") main = { label: "Vis fasit", run: () => go("reveal") };
  else if (upcoming)
    main = {
      label: index < 0 ? "Start quizen" : upcoming.round !== q?.round ? `Start runden: ${ROUNDS[upcoming.round].name}` : "Neste spørsmål",
      run: () => go("open", upcoming.id, 0),
    };
  else if (q && state.phase === "reveal") main = { label: "Vis sluttstilling", run: () => go("scores") };

  return (
    <div className="grid gap-8 md:grid-cols-[1fr_18rem]">
      <section className="min-w-0 space-y-5">
        {q && state.phase !== "lobby" ? (
          <div className="rounded-2xl bg-paper/10 p-5">
            <p className="text-paper/75">
              {ROUNDS[q.round].name}, spørsmål {index + 1} av {qs.length} ·{" "}
              {{ open: "åpent for svar", closed: "stengt", reveal: "fasit vises", scores: "stillingen vises", lobby: "" }[state.phase]}
            </p>
            <p className="mt-1 text-3xl font-extrabold">{nameOf(q)}</p>
            {q.artist && <p className="text-xl">{q.artist}</p>}
            {q.round === "wrapped" && <p className="mt-2 text-sun">{q.people.join(", ") || "Ingen valgt"}</p>}
            {q.round === "translate" && <p className="mt-3 whitespace-pre-line">{q.lyrics}</p>}
            {q.round === "hints" && (
              <ol className="mt-3 list-decimal pl-5">
                {q.hints.map((h, i) => <li key={i} className={i <= state.hint ? "text-sun" : "text-paper/60"}>{h}</li>)}
              </ol>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-8">
            <div className="rounded-2xl bg-paper p-4 text-center font-bold text-ink">
              <QRCodeSVG value={location.origin} size={260} bgColor="#fff8ea" fgColor="#17142b" />
              <p className="mt-2">{location.host}</p>
            </div>
            <div className="min-w-60 flex-1">
            <h1 className="text-4xl font-extrabold">{qs.length ? "Klar til start" : "Ingen spørsmål ennå"}</h1>
            <p className="mt-2">{qs.length ? `${teams.length} lag er med. La folk skanne koden, eller send dem lenken.` : "Legg dem inn under Spørsmål."}</p>
            <button className="btn-sm mt-4" onClick={() => navigator.clipboard.writeText(location.origin)}>Kopier lenken</button>
            </div>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {main && <button className="btn flex-1 !bg-sun !text-ink" disabled={busy} onClick={main.run}>{main.label}</button>}
          {q && state.phase === "open" && state.hint < lastHint && <button className="btn-sm" disabled={busy} onClick={() => go("closed")}>Steng nå</button>}
          {q && state.phase === "closed" && <button className="btn-sm" disabled={busy} onClick={() => go("open", q.id, state.hint, { hold: true })}>Åpne igjen</button>}
          {q && state.phase === "reveal" && upcoming && <button className="btn-sm" disabled={busy} onClick={() => go("scores")}>Vis stillingen</button>}
        </div>
        {optional.map(({ round, count, on }) => (
          <button key={round} role="switch" aria-checked={on} disabled={busy} onClick={() => act({ action: "round", round, on: !on })}
            className="flex w-full cursor-pointer items-center gap-4 rounded-2xl bg-paper/10 p-4 text-left">
            <span aria-hidden className={`flex h-8 w-14 shrink-0 rounded-full p-1 transition-colors ${on ? "justify-end bg-[#3ddc84]" : "bg-paper/25"}`}>
              <span className="size-6 rounded-full bg-paper" />
            </span>
            <span className="min-w-0">
              <span className="block font-bold">{ROUNDS[round].name}: {on ? "på" : "av"}</span>
              <span className="block text-sm text-paper/75">
                {on ? "Kommer" : "Hoppes over"} {round === "warmup" ? "før" : "etter"} «{ROUNDS.song.name}». {count} spørsmål.
              </span>
            </span>
          </button>
        ))}
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <button className="btn-sm" disabled={busy} aria-pressed={!!state.paused} onClick={() => act({ action: "pause", paused: !state.paused })}>
            {state.paused ? "Skru på automatikk" : "Pause automatikk"}
          </button>
          <p className="min-w-48 flex-1 text-paper/75">
            {state.paused
              ? "Pauset. Du styrer alt selv."
              : state.phase === "open" && state.hold
                ? "Åpnet på nytt. Steng selv når alle er klare."
                : q?.round === "warmup"
                  ? "Svarene stenges når alle lag har svart. Trykk på dem som er riktige, og så «Vis fasit»."
                : q?.round === "song"
                  ? "Fasiten kommer når alle lag har svart. Sjekk svarene, og gå videre selv."
                  : "Fasiten kommer når alle lag har svart. Neste spørsmål kommer 5 sekunder etter fasiten."}
          </p>
        </div>
        {q && state.phase !== "lobby" && state.phase !== "scores" && (
          <div>
            <h2 className="mb-1 font-bold">Svar {state.phase === "open" && `(${answeredNow} av ${teams.length})`}</h2>
            {q.round !== "wrapped" && <p className="mb-3 text-sm text-paper/75">Trykk på et svar for å bytte mellom riktig og feil.</p>}
            <AnswerList q={q} teams={teams} answers={answers} act={act} busy={busy} />
          </div>
        )}
        {q && previous && state.phase !== "lobby" && (
          <details>
            <summary className="cursor-pointer font-bold">Rett forrige: {nameOf(previous)}</summary>
            <div className="mt-2"><AnswerList q={previous} teams={teams} answers={answers} act={act} busy={busy} /></div>
          </details>
        )}
      </section>
      <aside className="space-y-8">
        <div>
          <h2 className="mb-2 font-bold">Stilling</h2>
          <ul className="space-y-2">
            {board.map((r) => {
              const t = teams.find((x) => x.id === r.id)!;
              return (
                <li key={r.id}>
                  <details>
                    <summary className="cursor-pointer font-semibold break-words">{r.place}. {r.name}: {r.points}</summary>
                    <div className="flex flex-wrap gap-2 py-2">
                      <button className="btn-sm" aria-label={`Ett poeng mindre til ${r.name}`} disabled={busy} onClick={() => act({ action: "bonus", team: t.id, bonus: t.bonus - 1 })}>−1</button>
                      <button className="btn-sm" aria-label={`Ett poeng mer til ${r.name}`} disabled={busy} onClick={() => act({ action: "bonus", team: t.id, bonus: t.bonus + 1 })}>+1</button>
                      <button className="btn-sm" onClick={() => prompt("Åpne denne på lagets nye telefon:", `${location.origin}/?team=${t.token}`)}>Ny telefon</button>
                      <button className="btn-sm" disabled={busy} onClick={() => confirm(`Fjerne ${r.name} og alle svarene deres?`) && act({ action: "removeTeam", team: t.id })}>Fjern</button>
                    </div>
                  </details>
                </li>
              );
            })}
            {!board.length && <li className="text-paper/60">Ingen lag ennå</li>}
          </ul>
        </div>
        <details>
          <summary className="cursor-pointer font-bold">Hopp til spørsmål</summary>
          <ol className="mt-2 space-y-1">
            {qs.map((x, i) => (
              <li key={x.id}>
                <button className={`w-full py-1 text-left text-sm ${x.id === state.qid ? "text-sun" : ""}`} disabled={busy}
                  onClick={() => confirm(`Åpne spørsmål ${i + 1} for svar?`) && go("open", x.id, 0, { hold: answers.some((a) => a.qid === x.id) })}>
                  {i + 1}. {ROUNDS[x.round].name}: {nameOf(x)}
                </button>
              </li>
            ))}
          </ol>
        </details>
        <button className="btn-sm" disabled={busy}
          onClick={() => confirm("Slette alle lag og svar og starte på nytt? Spørsmålene beholdes.") && act({ action: "reset" })}>
          Nullstill quizen
        </button>
      </aside>
    </div>
  );
}

function AnswerList({ q, teams, answers, act, busy }: { q: Question; teams: Team[]; answers: Answer[]; act: Act; busy: boolean }) {
  return (
    <ul className="space-y-2">
      {teams.map((t) => {
        const mine = answers.filter((a) => a.team_id === t.id && a.qid === q.id);
        return (
          <li key={t.id} className="rounded-xl bg-paper/10 p-3">
            <div className="flex justify-between gap-3 font-bold">
              <span className="min-w-0 break-words">{t.name}</span>
              <span className="shrink-0">{questionPoints(q, mine)} p</span>
            </div>
            {!mine.length && <p className="text-paper/60">Ikke svart</p>}
            {mine.map((a) => <AnswerLine key={a.hint} q={q} a={a} act={act} busy={busy} />)}
          </li>
        );
      })}
    </ul>
  );
}

function AnswerLine({ q, a, act, busy }: { q: Question; a: Answer; act: Act; busy: boolean }) {
  if (q.round === "wrapped")
    return <p>{(a.payload.people ?? []).map((p) => `${p} ${q.people.includes(p) ? "✓" : "✗"}`).join(", ")}</p>;
  const v = verdict(q, a);
  const fields = q.round === "hints" ? (["title"] as const) : (["title", "artist"] as const);
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      {q.round === "hints" && <span className="text-sm">Hint {a.hint + 1}</span>}
      {fields.map((f) => a.payload[f] ? (
        <button key={f} disabled={busy} aria-pressed={v[f]}
          onClick={() => act({ action: "mark", team: a.team_id, qid: a.qid, hint: a.hint, field: f, value: !v[f] })}
          className={`rounded-lg px-3 py-2 text-left font-semibold break-words ${v[f] ? "bg-[#3ddc84] text-ink" : "bg-[#ff6b4a] text-ink"}`}>
          {v[f] ? "✓" : "✗"} {a.payload[f]}
        </button>
      ) : null)}
    </div>
  );
}
