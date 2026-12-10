import test from "node:test";
import assert from "node:assert/strict";
import {
  localDay,
  summarize,
  saveResult,
  readHistory,
  importHistory,
  exportHistory,
  savePreferences,
  preferences,
} from "../app/site/studio/records.js";
const map = new Map();
globalThis.localStorage = {
  get length() {
    return map.size;
  },
  key: (i) => [...map.keys()][i],
  setItem: (k, v) => map.set(k, v),
  getItem: (k) => map.get(k) ?? null,
};
const record = {
  id: "a",
  title: "A",
  mode: "daily",
  endedAt: "2026-11-03T12:00:00Z",
  durationMs: 30000,
  correct: 90,
  attempts: 100,
  wpm: 36,
  accuracy: 90,
  completedItems: 2,
  totalItems: 2,
  misses: { t: 10 },
};
test("saved sessions merge idempotently and invalid backups do not partially import", () => {
  map.clear();
  saveResult(record);
  savePreferences({ goal: 2, sound: true, keyboard: false });
  const backup = exportHistory();
  importHistory(backup);
  assert.equal(readHistory().length, 1);
  assert.equal(preferences().goal, 2);
  assert.throws(() =>
    importHistory({ ...backup, sessions: [{ ...record, id: "other" }, {}] }),
  );
  assert.equal(readHistory().length, 1);
});
test("calendar streak survives an unpracticed morning and crosses month boundaries", () => {
  const records = [new Date(2026, 9, 31, 22), new Date(2026, 10, 1, 9)].map(
    (date) => ({ endedAt: date.toISOString() }),
  );
  assert.equal(summarize(records, new Date(2026, 10, 2, 8)).streak, 2);
  assert.equal(summarize(records, new Date(2026, 10, 3, 8)).streak, 0);
  assert.equal(localDay(new Date(2026, 0, 3, 22)), "2026-01-03");
});
test("a malformed session ID is rejected before a backup writes any records", () => {
  const valid = { ...record, id: "valid-import" };
  const before = readHistory().length;
  assert.throws(() =>
    importHistory({
      format: "entyping-studio",
      version: 1,
      sessions: [valid, { ...record, id: "\uD800" }],
    }),
  );
  assert.equal(readHistory().length, before);
});
test("simultaneous completions from separate tabs survive a backup round trip", () => {
  map.clear();
  saveResult({ ...record, sessionId: "run-a" });
  saveResult({ ...record, sessionId: "run-b", title: "Second tab" });
  importHistory(exportHistory());
  assert.equal(readHistory().length, 2);
  assert.deepEqual(
    readHistory()
      .map((r) => r.sessionId)
      .sort(),
    ["run-a", "run-b"],
  );
});
