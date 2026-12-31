import assert from "node:assert/strict";
import { test } from "node:test";
import { matches, publicState, questionPoints, scoreboard, type Answer, type Question } from "../src/lib/quiz.ts";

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

test("wrapped points never go below zero", () => {
  const w = q({ round: "wrapped", people: ["Ola", "Kari"] });
  assert.equal(questionPoints(w, [a({ people: ["Ola", "Kari"] })]), 2);
  assert.equal(questionPoints(w, [a({ people: ["Ola", "Per"] })]), 0);
  assert.equal(questionPoints(w, [a({ people: ["Per", "Pål"] })]), 0);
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
