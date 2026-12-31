import { loadAndStep } from "@/lib/db";
import { publicState } from "@/lib/quiz";

export async function GET(req: Request) {
  const { state, quiz, teams, answers, cheers } = await loadAndStep();
  const token = req.headers.get("x-team-token");
  const me = (token && teams.find((t) => t.token === token)) || null;
  return Response.json(publicState(quiz, state, teams, answers, me, Date.now(), cheers), {
    headers: { "cache-control": "no-store" },
  });
}
