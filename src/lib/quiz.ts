export type Round = "song" | "translate" | "wrapped" | "hints";
export type Phase = "lobby" | "open" | "closed" | "reveal" | "scores";

export type Question = {
  id: string;
  round: Round;
  title: string; // song title, or the answer in the hints round
  artist: string;
  lyrics: string; // translated lyrics
  people: string[]; // participants who had the song high on their list
  hints: string[];
};

export type Quiz = { participants: string[]; questions: Question[] };
export type GameState = { phase: Phase; qid: string | null; hint: number; at?: number };
export type Payload = { title?: string; artist?: string; people?: string[] };
export type Marks = { title?: boolean; artist?: boolean };
export type Answer = {
  team_id: string;
  qid: string;
  hint: number;
  payload: Payload;
  marks: Marks;
};
export type Team = { id: string; token: string; name: string; bonus: number };

export const ROUND_ORDER: Round[] = ["song", "translate", "wrapped", "hints"];

export const ROUNDS: Record<Round, { name: string; rule: string }> = {
  song: { name: "Hør og gjett", rule: "Hvilken låt er det, og hvem er artisten? 1 poeng for hver." },
  translate: { name: "Tapt i oversettelsen", rule: "Teksten er oversatt. Hvilken låt er det egentlig? 1 poeng for låt, 1 for artist." },
  wrapped: { name: "Wrapped", rule: "Hvem hadde denne på topp i år? +1 for hver riktig, −1 for hver feil." },
  hints: { name: "Tre hint", rule: "Ett svar per hint. Riktig på første gir 3 poeng, så 2, så 1." },
};

export const sortQuestions = (questions: Question[]) =>
  ROUND_ORDER.flatMap((r) => questions.filter((q) => q.round === r));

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
    const picked = new Set(a.payload.people ?? []);
    let sum = 0;
    for (const p of picked) sum += q.people.includes(p) ? 1 : -1;
    return Math.max(0, sum);
  }
  const v = verdict(q, a);
  return Number(v.title) + Number(v.artist);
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

export type PublicState = ReturnType<typeof publicState>;

/** What phones and the big screen may see. Never put unrevealed answers here. */
export function publicState(
  quiz: Quiz,
  state: GameState,
  teams: Team[],
  answers: Answer[],
  me: Team | null,
  now = Date.now(),
) {
  const q = quiz.questions.find((x) => x.id === state.qid) ?? null;
  const inRound = q ? quiz.questions.filter((x) => x.round === q.round) : [];
  const revealed = state.phase === "reveal";
  const board = scoreboard(quiz, state, teams, answers);
  const mine = me && q ? answers.filter((a) => a.team_id === me.id && a.qid === q.id) : [];
  const done = (t: Team) =>
    !!q &&
    answers.some(
      (a) =>
        a.team_id === t.id &&
        a.qid === q.id &&
        (a.hint === state.hint || (q.round === "hints" && verdict(q, a).title)),
    );
  return {
    phase: q || state.phase === "scores" ? state.phase : ("lobby" as Phase),
    // Time since the host moved on, by the server's clock, so phones can sync up.
    elapsed: Math.max(0, now - (state.at ?? 0)),
    teams: teams.map((t) => ({ id: t.id, name: t.name, answered: done(t) })),
    question: q && state.phase !== "lobby" && state.phase !== "scores"
      ? {
          id: q.id,
          round: q.round,
          number: inRound.indexOf(q) + 1,
          total: inRound.length,
          hint: state.hint,
          lyrics: q.round === "translate" ? q.lyrics : "",
          hints: q.round === "hints" ? q.hints.slice(0, state.hint + 1) : [],
          participants: q.round === "wrapped" ? quiz.participants : [],
          // The wrapped song is played out loud, so naming it gives nothing away.
          song: q.round === "wrapped" ? { title: q.title, artist: q.artist } : null,
        }
      : null,
    answer: q && revealed ? { title: q.title.split("|")[0].trim(), artist: q.artist.split("|")[0].trim(), people: q.people } : null,
    scores: state.phase === "scores" ? board : null,
    me: me
      ? {
          id: me.id,
          name: me.name,
          points: board.find((r) => r.id === me.id)?.points ?? 0,
          answers: mine.map((a) => ({ hint: a.hint, payload: a.payload })),
          solved: !!q && q.round === "hints" && mine.some((a) => verdict(q, a).title),
          earned: q && revealed ? questionPoints(q, mine) : null,
        }
      : null,
  };
}
