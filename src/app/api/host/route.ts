import { db, fail, isHost, load, loadAndStep, run, setState } from "@/lib/db";
import { addCovers } from "@/lib/covers";
import { ROUND_ORDER, scoreboard, type Quiz } from "@/lib/quiz";

export async function GET(req: Request) {
  if (!isHost(req)) return fail(401, "Feil vertskode.");
  const all = await loadAndStep();
  return Response.json(
    { ...all, board: scoreboard(all.quiz, all.state, all.teams, all.answers) },
    { headers: { "cache-control": "no-store" } },
  );
}

const PHASES = ["lobby", "open", "closed", "reveal", "scores"];
const strings = (v: unknown) =>
  (Array.isArray(v) ? v : []).filter((x) => typeof x === "string").map((x: string) => x.trim()).filter(Boolean);
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

function cleanQuiz(input: { participants?: unknown; questions?: unknown }): Quiz | null {
  if (!input || !Array.isArray(input.questions)) return null;
  const participants = [...new Set(strings(input.participants))];
  const questions = [];
  for (const q of input.questions) {
    if (!q || !ROUND_ORDER.includes(q.round) || !str(q.id)) return null;
    questions.push({
      id: str(q.id),
      round: q.round,
      title: str(q.title),
      artist: str(q.artist),
      lyrics: str(q.lyrics),
      people: strings(q.people).filter((p) => participants.includes(p)),
      hints: strings(q.hints).slice(0, 3),
      others: strings(q.others).filter((p) => participants.includes(p)),
      cover: /^https:\/\//.test(str(q.cover)) ? str(q.cover) : "",
    });
  }
  return { participants, questions };
}

export async function POST(req: Request) {
  if (!isHost(req)) return fail(401, "Feil vertskode.");
  const b = await req.json().catch(() => null);
  switch (b?.action) {
    case "state": {
      if (!PHASES.includes(b.phase)) return fail(400, "Ugyldig steg.");
      const state = {
        phase: b.phase, qid: b.qid ?? null, hint: Number(b.hint) || 0,
        at: Date.now(), paused: !!b.paused, hold: !!b.hold,
      };
      // A click based on a step that has since passed is dropped; the page
      // refreshes right after and shows where the quiz really is.
      await setState(state, typeof b.from === "number" ? b.from : undefined);
      break;
    }
    case "pause": {
      const { state } = await load();
      // Resuming restarts the clock, so the quiz doesn't jump at once.
      await setState({ ...state, paused: !!b.paused, at: b.paused ? state.at : Date.now() }, state.at);
      break;
    }
    case "quiz": {
      const quiz = cleanQuiz(b.quiz);
      if (!quiz) return fail(400, "Ugyldig quiz.");
      await addCovers(quiz.questions);
      quiz.off = (await load()).quiz.off; // set by the switch, not the editor
      await run(db().from("game").update({ quiz } as never).eq("id", 1));
      break;
    }
    case "round": {
      if (!ROUND_ORDER.includes(b.round)) return fail(400, "Ukjent runde.");
      const { quiz } = await load();
      const off = (quiz.off ?? []).filter((r) => r !== b.round);
      if (!b.on) off.push(b.round);
      await run(db().from("game").update({ quiz: { ...quiz, off } } as never).eq("id", 1));
      break;
    }
    case "mark": {
      const key = { team_id: b.team, qid: b.qid, hint: b.hint };
      const row = await run<{ marks: object }>(db().from("answers").select("marks").match(key).single());
      const marks = { ...row.marks, [b.field === "artist" ? "artist" : "title"]: !!b.value };
      await run(db().from("answers").update({ marks } as never).match(key));
      break;
    }
    case "bonus":
      await run(db().from("teams").update({ bonus: Math.trunc(Number(b.bonus)) || 0 } as never).eq("id", b.team));
      break;
    case "removeTeam":
      await run(db().from("teams").delete().eq("id", b.team));
      break;
    case "reset": // teams and answers go, questions stay
      await run(db().from("teams").delete().not("id", "is", null));
      await run(db().from("game").update({ state: { phase: "lobby", qid: null, hint: 0 } } as never).eq("id", 1));
      break;
    default:
      return fail(400, "Ukjent handling.");
  }
  return Response.json({ ok: true });
}
