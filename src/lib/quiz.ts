export type Round = "warmup" | "song" | "translate" | "wrapped" | "hints";
export type Phase = "lobby" | "open" | "closed" | "reveal" | "scores";

export type Question = {
  id: string;
  round: Round;
  title: string; // song title, or the answer in the hints round
  artist: string;
  lyrics: string; // translated lyrics, or the question itself in Wrapped and the warm-up
  people: string[]; // participants who had the song high on their list
  hints: string[];
  others?: string[]; // wrong names picked by hand for Wrapped; random ones fill up
  cover?: string; // image URL, looked up when the host saves
};

export type Quiz = { participants: string[]; questions: Question[];
  off?: Round[]; // rounds the host has switched off; their questions are skipped
};
export type GameState = { phase: Phase; qid: string | null; hint: number;
  at?: number; // when this step began, server clock
  paused?: boolean; // host has switched off automatic steps
  hold?: boolean; // host reopened this question, so don't close it for them
};
export type Payload = { title?: string; artist?: string; people?: string[] };
export type Marks = { title?: boolean; artist?: boolean };
export type Answer = {
  team_id: string;
  qid: string;
  hint: number;
  payload: Payload;
  marks: Marks;
};
/** One team's reactions to one answer. */
export type Cheers = { fire: number; skull: number };
export type CheerRow = { team_id: string; qid: string; payload: Cheers };
export const MAX_CHEERS = 300; // per team and answer
export type Team = { id: string; token: string; name: string; bonus: number };

export const ROUND_ORDER: Round[] = ["warmup", "song", "translate", "wrapped", "hints"];

export const ROUNDS: Record<Round, { name: string; rule: string }> = {
  warmup: { name: "Oppvarming", rule: "Ett svar. 1 poeng." },
  song: { name: "Hør og gjett", rule: "Låt og artist. 1 poeng for hver." },
  translate: { name: "Tapt i oversettelsen", rule: "Teksten er oversatt. Hvilken låt er det egentlig? 1 poeng for låt, 1 for artist." },
  wrapped: { name: "Wrapped", rule: "Hvem hadde denne på topp i år?" },
  hints: { name: "Tre hint", rule: "Ett svar per hint. Riktig på første gir 3 poeng, så 2, så 1." },
};

export const sortQuestions = (questions: Question[]) =>
  ROUND_ORDER.flatMap((r) => questions.filter((q) => q.round === r));

/** The question after `qid`, passing over rounds that are switched off. */
export const nextQuestion = (quiz: Quiz, qid: string | null): Question | undefined =>
  quiz.questions.slice(quiz.questions.findIndex((q) => q.id === qid) + 1).find((q) => !quiz.off?.includes(q.round));

function norm(s: string) {
  const n = s
    .toLowerCase()
    .replace(/ø/g, "o")
    .replace(/æ/g, "ae")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/\(.*?\)|\[.*?\]/g, " ")
    .replace(/\b(feat|ft|featuring)\b.*$/, " ")
    .replace(/&/g, " and ")
    .replace(/\bog\b/g, "and")
    .replace(/^\s*the\s+/, "")
    .replace(/[^\p{L}\p{N}]/gu, "");
  return n || s.toLowerCase().trim();
}

function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

/** Forgiving comparison. `answer` may list alternatives separated by "|". */
export function matches(guess: string | undefined, answer: string) {
  if (!guess?.trim()) return false;
  const g = norm(guess);
  return answer.split("|").some((alt) => {
    if (!alt.trim()) return false;
    const a = norm(alt);
    if (a === g) return true;
    // A year or number that is one digit off is wrong, not a typo.
    if (a.replace(/\D/g, "") !== g.replace(/\D/g, "")) return false;
    const slack = a.length < 4 ? 0 : a.length < 9 ? 1 : 2;
    return distance(a, g) <= slack;
  });
}

/** The host's mark wins; otherwise fall back to the automatic comparison. */
export function verdict(q: Question, a: Pick<Answer, "payload" | "marks">) {
  return {
    title: a.marks.title ?? matches(a.payload.title, q.title),
    artist: q.round !== "hints" && (a.marks.artist ?? matches(a.payload.artist, q.artist)),
  };
}

/** Points for one team on one question. `answers` must be that team's only. */
export function questionPoints(q: Question, answers: Answer[]) {
  const mine = answers.filter((a) => a.qid === q.id);
  if (q.round === "hints") {
    const right = mine.filter((a) => verdict(q, a).title).map((a) => a.hint);
    return right.length ? 3 - Math.min(...right) : 0;
  }
  const a = mine[0];
  if (!a) return 0;
  if (q.round === "wrapped") {
    const [pick] = a.payload.people ?? [];
    return pick && q.people.includes(pick) ? 1 : 0;
  }
  const v = verdict(q, a);
  return Number(v.title) + Number(v.artist);
}

const hasSolved = (q: Question, team: Team, answers: Answer[]) =>
  q.round === "hints" && answers.some((a) => a.team_id === team.id && a.qid === q.id && verdict(q, a).title);

/** Has this team nothing left to do on the current step? */
const isDone = (q: Question, state: GameState, team: Team, answers: Answer[]) =>
  hasSolved(q, team, answers) ||
  answers.some((a) => a.team_id === team.id && a.qid === q.id && a.hint === state.hint);

export const LAND_AT_MS = 2600; // the Wrapped roulette stops here
const SHOW_ANSWER_MS = 5000;

/** The step the quiz should take by itself now, or null to stay put. */
export function autoStep(quiz: Quiz, state: GameState, teams: Team[], answers: Answer[], now: number): GameState | null {
  const q = quiz.questions.find((x) => x.id === state.qid);
  if (!q || state.paused || state.at === undefined) return null;
  const to = (phase: Phase, qid = state.qid, hint = state.hint): GameState => ({ phase, qid, hint, at: now });

  if (state.phase === "open" && !state.hold && teams.length && teams.every((t) => isDone(q, state, t, answers))) {
    // The host judges the warm-up before the answer shows.
    if (q.round === "warmup") return to("closed");
    const moreHints = q.round === "hints" && state.hint < q.hints.length - 1;
    const allSolved = teams.every((t) => hasSolved(q, t, answers));
    return moreHints && !allSolved ? to("open", q.id, state.hint + 1) : to("reveal");
  }
  // The host checks the typed answers in these rounds before moving on.
  if (state.phase === "reveal" && q.round !== "song" && q.round !== "warmup") {
    const wait = SHOW_ANSWER_MS + (q.round === "wrapped" ? LAND_AT_MS + 500 : 0);
    if (now - state.at < wait) return null;
    const next = nextQuestion(quiz, q.id);
    return next ? to("open", next.id, 0) : to("scores");
  }
  return null;
}

const OPTIONS = 4;

function hash(s: string) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * The names teams choose between in Wrapped: everyone who is right, topped up
 * with the hand-picked wrong names, then random ones. Seeded by the question, so every phone gets the same ones.
 */
export function optionsFor(q: Question, participants: string[]) {
  const by = (salt: string) => (a: string, b: string) => hash(q.id + salt + a) - hash(q.id + salt + b);
  const right = participants.filter((p) => q.people.includes(p));
  const picked = (p: string) => Number(!!q.others?.includes(p));
  const others = participants.filter((p) => !q.people.includes(p)).sort((a, b) => picked(b) - picked(a) || by("pick")(a, b));
  return [...right, ...others.slice(0, Math.max(0, OPTIONS - right.length))].sort(by("order"));
}

/** Totals. The current question stays out until its answer is revealed. */
export function scoreboard(quiz: Quiz, state: GameState, teams: Team[], answers: Answer[]) {
  const hidden = state.phase === "open" || state.phase === "closed" ? state.qid : null;
  const rows = teams.map((t) => {
    const mine = answers.filter((a) => a.team_id === t.id);
    const points = quiz.questions.reduce(
      (sum, q) => (q.id === hidden ? sum : sum + questionPoints(q, mine)),
      t.bonus,
    );
    return { id: t.id, name: t.name, points };
  });
  return rows
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, "nb"))
    .map((r) => ({ ...r, place: 1 + rows.filter((o) => o.points > r.points).length }));
}

/** With no answer on file, it is whatever the host marked as right. */
const judged = (q: Question, answers: Answer[]) =>
  q.round === "warmup" ? (answers.find((a) => a.qid === q.id && a.marks.title)?.payload.title ?? "Ingen visste det") : "";

export type PublicState = ReturnType<typeof publicState>;

/** Identifies the "page" on show; a new one swipes in. */
export const pageOf = (s: PublicState) => s.question?.id ?? s.phase;

export const coverOf = (s: PublicState) => s.question?.song?.cover;

/** What phones and the big screen may see. Never put unrevealed answers here. */
export function publicState(
  quiz: Quiz,
  state: GameState,
  teams: Team[],
  answers: Answer[],
  me: Team | null,
  now = Date.now(),
  cheers: CheerRow[] = [],
) {
  const q = quiz.questions.find((x) => x.id === state.qid) ?? null;
  const inRound = q ? quiz.questions.filter((x) => x.round === q.round) : [];
  const revealed = state.phase === "reveal";
  const board = scoreboard(quiz, state, teams, answers);
  const mine = me && q ? answers.filter((a) => a.team_id === me.id && a.qid === q.id) : [];
  const cheersOf = (rows: CheerRow[]): Cheers => ({
    fire: rows.reduce((n, r) => n + r.payload.fire, 0),
    skull: rows.reduce((n, r) => n + r.payload.skull, 0),
  });
  const here = q && revealed ? cheers.filter((c) => c.qid === q.id) : [];
  return {
    phase: q || state.phase === "scores" ? state.phase : ("lobby" as Phase),
    // Time since the host moved on, by the server's clock, so phones can sync up.
    elapsed: Math.max(0, now - (state.at ?? 0)),
    teams: teams.map((t) => ({ id: t.id, name: t.name, answered: !!q && isDone(q, state, t, answers) })),
    question: q && state.phase !== "lobby" && state.phase !== "scores"
      ? {
          id: q.id,
          round: q.round,
          number: inRound.indexOf(q) + 1,
          total: inRound.length,
          hint: state.hint,
          lyrics: q.round === "translate" ? q.lyrics : "",
          ask: q.round === "wrapped" || q.round === "warmup" ? q.lyrics : "",
          hints: q.round === "hints" ? q.hints.slice(0, state.hint + 1) : [],
          participants: q.round === "wrapped" ? optionsFor(q, quiz.participants) : [],
          // The wrapped song is played out loud, so naming it gives nothing away.
          song: q.round === "wrapped" ? { title: q.title, artist: q.artist, cover: q.cover ?? "" } : null,
        }
      : null,
    answer: q && revealed ? { title: q.title.split("|")[0].trim() || judged(q, answers), artist: q.artist.split("|")[0].trim(), cover: q.cover ?? "", people: q.people } : null,
    scores: state.phase === "scores" ? board : null,
    cheers: { mine: cheersOf(here.filter((c) => c.team_id === me?.id)), others: cheersOf(here.filter((c) => c.team_id !== me?.id)) },
    me: me
      ? {
          id: me.id,
          name: me.name,
          points: board.find((r) => r.id === me.id)?.points ?? 0,
          answers: mine.map((a) => ({ hint: a.hint, payload: a.payload })),
          solved: !!q && hasSolved(q, me, answers),
          earned: q && revealed ? questionPoints(q, mine) : null,
        }
      : null,
  };
}
