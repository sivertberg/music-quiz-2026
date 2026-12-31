import { CHEER, db, fail, load, run } from "@/lib/db";
import { MAX_CHEERS } from "@/lib/quiz";

const count = (v: unknown) => Math.min(MAX_CHEERS, Math.max(0, Math.trunc(Number(v)) || 0));

/** The phone sends its running totals, so a lost or repeated request does no harm. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const { state, quiz, teams, cheers } = await load();
  const me = teams.find((t) => t.token === req.headers.get("x-team-token"));
  if (!me) return fail(401, "Laget finnes ikke lenger. Bli med på nytt.");
  // Reactions belong to the Wrapped round.
  if (!quiz.questions.some((q) => q.id === state.qid && q.round === "wrapped")) return fail(409, "Ikke i denne runden.");
  if (state.phase !== "reveal" || !state.qid || body?.qid !== state.qid) return fail(409, "For sent.");
  const had = cheers.find((c) => c.team_id === me.id && c.qid === state.qid)?.payload;
  const payload = { fire: Math.max(count(body.fire), had?.fire ?? 0), skull: Math.max(count(body.skull), had?.skull ?? 0) };
  await run(db().from("answers").upsert({ team_id: me.id, qid: CHEER + state.qid, hint: 0, payload, marks: {} } as never));
  return Response.json({ ok: true });
}
