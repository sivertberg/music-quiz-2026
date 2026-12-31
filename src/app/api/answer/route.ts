import { db, fail, load } from "@/lib/db";
import { optionsFor, verdict, type Payload } from "@/lib/quiz";

const text = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 120) : "");

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const { state, quiz, teams, answers } = await load();
  const token = req.headers.get("x-team-token");
  const me = teams.find((t) => t.token === token);
  if (!me) return fail(401, "Laget finnes ikke lenger. Bli med på nytt.");
  const q = quiz.questions.find((x) => x.id === state.qid);
  if (!q || state.phase !== "open" || body?.qid !== q.id || body?.hint !== state.hint)
    return fail(409, "For sent, svarene er stengt.");

  let payload: Payload;
  if (q.round === "wrapped") {
    const picked: unknown[] = Array.isArray(body.people) ? body.people : [];
    payload = { people: optionsFor(q, quiz.participants).filter((p) => picked.includes(p)) };
    if (payload.people?.length !== 1) return fail(400, "Velg én.");
  } else {
    payload = { title: text(body.title) };
    if (q.round !== "hints") payload.artist = text(body.artist);
    if (!payload.title && !payload.artist) return fail(400, "Skriv et svar først.");
  }

  const row = { team_id: me.id, qid: q.id, hint: state.hint, payload, marks: {} };
  if (q.round === "hints") {
    if (answers.some((a) => a.team_id === me.id && a.qid === q.id && verdict(q, a).title))
      return fail(409, "Dere har allerede svart riktig.");
    const { error } = await db().from("answers").insert(row as never);
    if (error?.code === "23505") return fail(409, "Dere har brukt svaret på dette hintet.");
    if (error) throw new Error(error.message);
  } else {
    const { error } = await db().from("answers").upsert(row as never);
    if (error) throw new Error(error.message);
  }
  return Response.json({ ok: true });
}
