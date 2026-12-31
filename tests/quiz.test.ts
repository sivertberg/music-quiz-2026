import assert from "node:assert/strict";
import { test } from "node:test";
import { autoStep, matches, nextQuestion, optionsFor, publicState, questionPoints, scoreboard, type Answer, type Question } from "../src/lib/quiz.ts";

const q = (o: Partial<Question>): Question => ({
  id: "q", round: "song", title: "SECRET TITLE", artist: "SECRET ARTIST", lyrics: "", people: [], hints: [], ...o,
});
const a = (payload: Answer["payload"], o: Partial<Answer> = {}): Answer => ({
  team_id: "t", qid: "q", hint: 0, payload, marks: {}, ...o,
});
const team = { id: "t", token: "tok", name: "Lag", bonus: 0 };

test("matching forgives typos, case, accents and extras", () => {
  assert.ok(matches("billy jean", "Billie Jean"));
  assert.ok(matches("Beyonce", "Beyoncé"));
  assert.ok(matches("rolling stones", "The Rolling Stones"));
  assert.ok(matches("Simon og Garfunkel", "Simon & Garfunkel"));
  assert.ok(matches("Blodig alvor", "Blodig alvor (na-na-na-na-na)"));
  assert.ok(matches("kos", "Karpe | KOS"));
  assert.ok(matches("Mo", "MØ"));
});

test("matching rejects wrong answers", () => {
  assert.ok(!matches("", "ABBA"));
  assert.ok(!matches("Help", "Hello"));
  assert.ok(!matches("1995", "1994"));
  assert.ok(!matches("Summer of 68", "Summer of '69"));
  assert.ok(!matches("anything", ""));
});

test("song points, with host override", () => {
  assert.equal(questionPoints(q({ title: "One", artist: "U2" }), [a({ title: "one", artist: "u2" })]), 2);
  assert.equal(questionPoints(q({ title: "One", artist: "U2" }), [a({ title: "x", artist: "u2" }, { marks: { artist: false } })]), 0);
  assert.equal(questionPoints(q({}), [a({ title: "x" }, { marks: { title: true } })]), 1);
});

test("wrapped is one name, one point, no minus", () => {
  const w = q({ round: "wrapped", people: ["Ola", "Kari"] });
  assert.equal(questionPoints(w, [a({ people: ["Kari"] })]), 1);
  assert.equal(questionPoints(w, [a({ people: ["Per"] })]), 0);
  assert.equal(questionPoints(w, []), 0);
});

test("hints pay 3, 2, 1 and only the first right answer counts", () => {
  const h = q({ round: "hints", title: "Oslo" });
  assert.equal(questionPoints(h, [a({ title: "oslo" })]), 3);
  assert.equal(questionPoints(h, [a({ title: "bergen" }), a({ title: "oslo" }, { hint: 1 })]), 2);
  assert.equal(questionPoints(h, [a({ title: "oslo" }, { hint: 2 }), a({ title: "oslo" }, { hint: 1 })]), 2);
});

test("current question is hidden from the scoreboard until reveal", () => {
  const quiz = { participants: [], questions: [q({})] };
  const answers = [a({ title: "secret title" })];
  assert.equal(scoreboard(quiz, { phase: "closed", qid: "q", hint: 0 }, [team], answers)[0].points, 0);
  assert.equal(scoreboard(quiz, { phase: "reveal", qid: "q", hint: 0 }, [team], answers)[0].points, 1);
});

test("public state leaks no answers, future hints or tokens before reveal", () => {
  for (const round of ["song", "translate", "hints"] as const) {
    const quiz = { participants: ["Ola"], questions: [q({ round, people: ["SECRET PERSON"], hints: ["one", "SECRET HINT"] })] };
    for (const phase of ["lobby", "open", "closed", "scores"] as const) {
      const out = JSON.stringify(publicState(quiz, { phase, qid: "q", hint: 0 }, [team], [], team));
      assert.ok(!out.includes("SECRET"), `${round}/${phase}: ${out}`);
      assert.ok(!out.includes("tok"));
    }
  }
  const w = { participants: ["Ola", "Kari"], questions: [q({ round: "wrapped", people: ["Ola"] })] };
  const out = publicState(w, { phase: "open", qid: "q", hint: 0 }, [team], [], team);
  assert.equal(out.answer, null);
});

test("automatic steps", () => {
  const t2 = { ...team, id: "t2" };
  const quiz = { participants: [], questions: [q({ id: "s" }), q({ id: "w", round: "wrapped" }), q({ id: "h", round: "hints", title: "Oslo", hints: ["1", "2", "3"] })] };
  const step = (phase: "open" | "closed" | "reveal" | "scores" | "lobby", qid: string, hint: number, answers: Answer[], ms = 0, extra = {}) => {
    const s = autoStep(quiz, { phase, qid, hint, at: 1000, ...extra }, [team, t2], answers, 1000 + ms);
    return s && `${s.phase} ${s.qid} ${s.hint}`;
  };
  const by = (id: string, qid: string, hint = 0, title = "x") => a({ title }, { team_id: id, qid, hint });
  assert.equal(step("open", "s", 0, [by("t", "s")]), null);
  assert.equal(step("open", "s", 0, [by("t", "s"), by("t2", "s")]), "reveal s 0");
  assert.equal(step("open", "s", 0, [by("t", "s"), by("t2", "s")], 0, { paused: true }), null);
  assert.equal(step("open", "s", 0, [by("t", "s"), by("t2", "s")], 0, { hold: true }), null);
  assert.equal(autoStep(quiz, { phase: "open", qid: "s", hint: 0, at: 1 }, [], [], 9), null, "no teams");
  // hints: next hint while someone is still guessing, answer once all are right or hints run out
  assert.equal(step("open", "h", 0, [by("t", "h", 0, "oslo"), by("t2", "h")]), "open h 1");
  assert.equal(step("open", "h", 1, [by("t", "h", 0, "oslo"), by("t2", "h")]), null);
  assert.equal(step("open", "h", 0, [by("t", "h", 0, "oslo"), by("t2", "h", 0, "oslo")]), "reveal h 0");
  assert.equal(step("open", "h", 2, [by("t", "h", 2), by("t2", "h", 2)]), "reveal h 2");
  // after the answer
  assert.equal(step("reveal", "s", 0, [], 999_999), null, "the song round waits for the host");
  assert.equal(step("reveal", "w", 0, [], 8000), null);
  assert.equal(step("reveal", "w", 0, [], 8100), "open h 0");
  assert.equal(step("reveal", "h", 2, [], 5000), "scores h 2");
  for (const p of ["lobby", "closed", "scores"] as const) assert.equal(step(p, "s", 0, [by("t", "s"), by("t2", "s")], 99999), null);
});

test("wrapped options: four, stable, always with the right name, in varied places", () => {
  const names = ["Sjubba", "Eddi", "Rubbi", "Ulla", "Sivert", "Erlend", "Veire", "Roi", "Jonni", "Mari"];
  const places = [0, 0, 0, 0];
  const seen = new Map(names.map((n) => [n, 0]));
  for (let i = 0; i < 1000; i++) {
    const w = q({ id: `id-${i}`, round: "wrapped", people: ["Mari"] });
    const o = optionsFor(w, names);
    assert.equal(new Set(o).size, 4);
    assert.deepEqual(o, optionsFor(w, names));
    places[o.indexOf("Mari")]++; // index -1 would make the sums below fail
    o.forEach((n) => seen.set(n, seen.get(n)! + 1));
  }
  assert.ok(places.every((n) => n > 180 && n < 320), String(places));
  assert.ok(names.every((n) => n === "Mari" || (seen.get(n)! > 240 && seen.get(n)! < 430)), String([...seen]));
  assert.deepEqual(optionsFor(q({ people: ["Ola"] }), ["Ola", "Kari"]).sort(), ["Kari", "Ola"]);
});

test("reactions count only for the revealed question and never score", () => {
  const quiz = { participants: [], questions: [q({}), q({ id: "q2" })] };
  const cheers = [
    { team_id: "t", qid: "q", payload: { fire: 2, skull: 1 } },
    { team_id: "u", qid: "q", payload: { fire: 5, skull: 0 } },
    { team_id: "u", qid: "q2", payload: { fire: 9, skull: 9 } },
  ];
  const at = (phase: "open" | "reveal") => publicState(quiz, { phase, qid: "q", hint: 0 }, [team], [], team, 0, cheers);
  assert.deepEqual(at("reveal").cheers, { mine: { fire: 2, skull: 1 }, others: { fire: 5, skull: 0 } });
  assert.equal(at("reveal").me?.points, 0);
  assert.deepEqual(at("open").cheers.others, { fire: 0, skull: 0 });
});

test("a round that is switched off is skipped but keeps its points", () => {
  const questions = [q({ id: "s" }), q({ id: "t1", round: "translate", title: "One" }), q({ id: "t2", round: "translate" }), q({ id: "w", round: "wrapped" })];
  const on = { participants: [], questions };
  const off = { ...on, off: ["translate" as const] };
  assert.equal(nextQuestion(on, null)?.id, "s");
  assert.equal(nextQuestion(on, "s")?.id, "t1");
  assert.equal(nextQuestion(off, "s")?.id, "w");
  assert.equal(nextQuestion(off, "w"), undefined);
  // Switched off midway: finish this question, then leave the round.
  assert.equal(autoStep(off, { phase: "reveal", qid: "t1", hint: 0, at: 0 }, [team], [], 5000)?.qid, "w");
  assert.equal(autoStep(on, { phase: "reveal", qid: "t1", hint: 0, at: 0 }, [team], [], 5000)?.qid, "t2");
  assert.equal(scoreboard(off, { phase: "open", qid: "w", hint: 0 }, [team], [a({ title: "one" }, { qid: "t1" })])[0].points, 1);
});

test("hand-picked wrong names come first, random ones fill the gaps", () => {
  const names = ["Ola", "Kari", "Per", "Anne", "Nils", "Liv"];
  for (let i = 0; i < 50; i++) {
    const w = q({ id: `id-${i}`, round: "wrapped", people: ["Ola"], others: ["Per", "Liv", "Nils"] });
    assert.deepEqual(optionsFor(w, names).sort(), ["Liv", "Nils", "Ola", "Per"]);
    const two = optionsFor({ ...w, others: ["Per", "Ola", "Gone"] }, names);
    assert.ok(two.length === 4 && two.includes("Ola") && two.includes("Per") && !two.includes("Gone"));
  }
});

test("warm-up: the host judges, then the marked answer is shown", () => {
  const w = q({ id: "w", round: "warmup", title: "", artist: "", lyrics: "Hvem?" });
  const quiz = { participants: [], questions: [w, q({ id: "s" })] };
  const wrote = a({ title: "Per" }, { qid: "w" });
  assert.equal(autoStep(quiz, { phase: "open", qid: "w", hint: 0, at: 0 }, [team], [wrote], 1)?.phase, "closed");
  for (const phase of ["closed", "reveal"] as const) assert.equal(autoStep(quiz, { phase, qid: "w", hint: 0, at: 0 }, [team], [wrote], 99999), null);
  const show = (x: Answer) => publicState(quiz, { phase: "reveal", qid: "w", hint: 0 }, [team], [x], team);
  assert.equal(show(wrote).answer?.title, "Ingen visste det");
  assert.equal(show(wrote).me?.points, 0);
  const right = show({ ...wrote, marks: { title: true } });
  assert.deepEqual([right.answer?.title, right.me?.points, right.question?.ask], ["Per", 1, "Hvem?"]);
});
