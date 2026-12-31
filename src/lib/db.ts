import "server-only";
import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { autoStep, sortQuestions, type Answer, type CheerRow, type GameState, type Quiz, type Team } from "./quiz";

let client: ReturnType<typeof createClient> | null = null;

export function db() {
  if (client) return client;
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase env vars are missing");
  client = createClient(url, key, { auth: { persistSession: false } });
  return client;
}

/** Unwrap a Supabase result, throwing instead of silently returning null. */
export async function run<T>(q: PromiseLike<{ data: unknown; error: { message: string } | null }>) {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data as T;
}

const PAGE = 1000; // Supabase caps each response at 1000 rows

async function allAnswers() {
  const out: Answer[] = [];
  for (let from = 0; ; from += PAGE) {
    const page = await run<Answer[]>(
      db().from("answers").select("*").order("team_id").order("qid").order("hint").range(from, from + PAGE - 1),
    );
    out.push(...page);
    if (page.length < PAGE) return out;
  }
}

/** Reactions share the answers table under their own keys, well away from scoring. */
export const CHEER = "cheer:";

export async function load() {
  const [game, teams, rows] = await Promise.all([
    run<{ state: GameState; quiz: Quiz }>(db().from("game").select("state,quiz").eq("id", 1).single()),
    run<Team[]>(db().from("teams").select("*").order("created_at")),
    allAnswers(),
  ]);
  const quiz = { ...game.quiz, questions: sortQuestions(game.quiz.questions) };
  const answers = rows.filter((a) => !a.qid.startsWith(CHEER));
  const cheers = rows
    .filter((a) => a.qid.startsWith(CHEER))
    .map((a) => ({ team_id: a.team_id, qid: a.qid.slice(CHEER.length), payload: a.payload }) as CheerRow);
  return { state: game.state, quiz, teams, answers, cheers };
}

/**
 * Load, and take any automatic step that is due. Every poll calls this, so the
 * quiz moves on even if the host's browser tab is asleep.
 */
export async function loadAndStep() {
  const all = await load();
  const next = autoStep(all.quiz, all.state, all.teams, all.answers, Date.now());
  if (!next) return all;
  return (await setState(next, all.state.at)) ? { ...all, state: next } : load();
}

/**
 * Move the quiz, but only if it is still on the step that began at `from`.
 * Returns false when someone else, host or phone, got there first.
 */
export async function setState(next: GameState, from?: number) {
  let q = db().from("game").update({ state: next } as never).eq("id", 1);
  if (from !== undefined) q = q.eq("state->>at", String(from));
  return (await run<unknown[]>(q.select("id"))).length > 0;
}

export function isHost(req: Request) {
  const want = Buffer.from(process.env.HOST_PIN ?? "");
  const got = Buffer.from(req.headers.get("x-host-pin") ?? "");
  return want.length > 0 && want.length === got.length && timingSafeEqual(want, got);
}

export const fail = (status: number, error: string) => Response.json({ error }, { status });
