import assert from "node:assert/strict";
import test from "node:test";
import { TypingSession, normalizeText } from "../app/site/studio/trainer.js";

const create = (texts, mode = "lesson", seconds = 60) =>
  new TypingSession({
    id: "exercise",
    title: "Practice",
    mode,
    seconds,
    items: texts.map((text) => ({ text })),
  });

test("typing normalizes typographic punctuation, Japanese full-width Latin input, and Unicode code points", () => {
  assert.equal(normalizeText("“Ｉ’m ＯＫ！”"), '"I\'m OK!"');
  const session = create(["   É\t😀—“yes”  "], "drill");
  assert.equal(session.item.text, 'É 😀-"yes"');
  for (const [i, key] of Array.from('É 😀-"yes"').entries())
    session.press(key, i * 300);
  assert.equal(session.finished, true);
  assert.equal(session.correct, 9);
});

test("mistakes retain the cursor, count expected keys, and remain in the accuracy denominator", () => {
  const session = create(["abcde"]);
  for (const [i, key] of Array.from("axbcde").entries())
    session.press(key, 1000 + i * 200);
  assert.equal(session.waiting, true);
  assert.equal(session.press("x", 9999), "ignored");
  assert.equal(session.result(9999).durationMs, 1000);
  assert.equal(session.result(9999).wpm, 48);
  assert.equal(session.result(9999).speedCharacters, 4);
  assert.equal(session.result(9999).accuracy, 83);
  assert.deepEqual(session.result(9999).misses, { b: 1 });
  assert.deepEqual(session.result(9999).keyAttempts, {
    a: 1,
    b: 2,
    c: 1,
    d: 1,
    e: 1,
  });
  session.advance();
  assert.equal(session.finished, true);
});

test("untimed lessons exclude reading and pause time across items", () => {
  const session = create(["ab", "cd"]);
  session.pause(0);
  session.resume(500);
  session.press("a", 1500);
  session.pause(1600);
  assert.equal(session.press("b", 2000), "ignored");
  session.resume(2300);
  session.press("b", 2800);
  session.advance();
  session.pause(3500);
  session.resume(3600);
  session.press("c", 4500);
  session.press("d", 5500);
  session.advance();
  assert.equal(session.elapsed(11000), 1600);
  assert.equal(session.result(11000).completedItems, 2);
});

test("timed tests start with a mistake or correct key, cycle passages, and reject late input", () => {
  const session = create(["ab"], "timed", 5);
  assert.equal(session.tick(60000), false);
  session.press("x", 60050);
  session.press("a", 61000);
  session.press("b", 62000);
  assert.equal(session.completedItems, 1);
  assert.equal(session.expected, "a");
  session.pause(63050);
  session.resume(65050);
  session.press("a", 66050);
  assert.equal(session.press("b", 67050), "ignored");
  const result = session.result(68000);
  assert.equal(session.finished, true);
  assert.equal(result.durationMs, 5000);
  assert.equal(result.totalItems, 2);
  assert.equal(result.correct, 3);
  assert.equal(result.attempts, 4);
});

test("explicit reveal is counted once per dictation item and restart clears all session evidence", () => {
  const session = create(["a", "b"], "dictation");
  session.reveal();
  session.reveal();
  assert.equal(session.revealedItems, 1);
  session.press("a", 100);
  session.advance();
  assert.equal(session.revealed, false);
  session.press("x", 200);
  session.pause(250);
  session.reset();
  assert.equal(session.expected, "a");
  assert.equal(session.revealedItems, 0);
  assert.equal(session.result(500).durationMs, 0);
  assert.equal(session.result(500).attempts, 0);
  assert.deepEqual(session.result(500).misses, {});
});

test("empty content cannot create an unfinishable session", () => {
  assert.throws(() => create(["\n", ""]), /no text/);
  assert.equal(create(["", "a"]).items.length, 1);
});

test("automatic exercises include the transition between prompts in active typing time", () => {
  const session = create(["a", "b"], "drill");
  session.press("a", 1000);
  session.pause(1200);
  session.resume(2000);
  session.press("b", 2800);
  assert.equal(session.finished, true);
  assert.equal(session.elapsed(9999), 1000);
  assert.equal(session.result(9999).wpm, 12);
});

test("one-character lesson items count toward accuracy without inventing a typing speed", () => {
  const session = create(["A", "B"]);
  session.press("A", 1000);
  session.advance();
  session.press("B", 12000);
  session.advance();
  const result = session.result(14000);
  assert.equal(result.correct, 2);
  assert.equal(result.accuracy, 100);
  assert.equal(result.durationMs, 0);
  assert.equal(result.speedCharacters, 0);
  assert.equal(result.wpm, null);
});

test("a timed run includes its opening key, and an initial error in untimed typing starts a measurable interval", () => {
  const timed = create(["abc"], "timed", 2);
  timed.press("a", 0);
  timed.press("b", 800);
  timed.tick(2000);
  assert.equal(timed.result(9999).wpm, 12);
  const practice = create(["a"]);
  practice.press("x", 0);
  practice.press("a", 1000);
  practice.advance();
  assert.equal(practice.result(9999).wpm, 12);
});
