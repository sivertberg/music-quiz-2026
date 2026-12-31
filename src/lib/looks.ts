import type { PublicState } from "./quiz";

export const SONG_LOOKS = { record: "Plate", tape: "Kassett", speaker: "Høyttaler", disco: "Disco" } as const;
export type Looks = { song: keyof typeof SONG_LOOKS; wavy: boolean };

/** What the quiz wears tonight. Try the others at /looks. */
export const LOOKS: Looks = { song: "record", wavy: false };

/** Wavy Wrapped changes pattern and colours with every question. */
export const sceneOf = (q: PublicState["question"], looks = LOOKS) =>
  q?.round === "wrapped" && looks.wavy ? (q.number % 3) + 1 : 0;
