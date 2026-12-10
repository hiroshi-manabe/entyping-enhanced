import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import {
  buildExercise,
  parseCourse,
  sourceId,
  lessonConfig,
  restoreNext,
  courseProgress,
} from "../app/site/studio/library.js";
import { foundations } from "../app/site/studio/catalog.js";

test("daily warm-ups follow the local calendar with a repeatable bilingual scene", () => {
  const day = buildExercise("daily", [], { date: "2026-12-10" });
  const same = buildExercise("daily", [], {
    date: new Date(2026, 11, 10, 23, 50),
  });
  const next = buildExercise("daily", [], { date: new Date(2026, 11, 11) });
  assert.equal(day.id, "daily-2026-12-10");
  assert.deepEqual(day, same);
  assert.notDeepEqual(day.items, next.items);
  assert.ok(
    day.items.length >= 3 && day.items.every((item) => item.text && item.ja),
  );
});

test("timed tests have a fixed, nonempty benchmark and respect the requested duration", () => {
  const first = buildExercise("timed", [], { seconds: 15 });
  const second = buildExercise("timed", [], { seconds: 60 });
  assert.equal(first.seconds, 15);
  assert.equal(first.id, "timed-15");
  assert.deepEqual(first.items, second.items);
  assert.ok(first.items.length >= 30);
  assert.throws(() => buildExercise("timed", [], { seconds: -4 }));
});

test("foundations recommend the first uncompleted stage and let a learner revisit any stage", () => {
  const first = buildExercise("drill");
  const incomplete = {
    id: first.id,
    mode: "drill",
    completedItems: 2,
    totalItems: first.items.length,
  };
  assert.equal(buildExercise("drill", [incomplete]).id, first.id);
  const completed = { ...incomplete, completedItems: first.items.length };
  assert.equal(buildExercise("drill", [completed]).id, first.next().id);
  assert.equal(buildExercise("drill", [completed], { level: 0 }).id, first.id);
  assert.equal(
    buildExercise("drill", [], { level: foundations.length - 1 }).next,
    undefined,
  );
});

test("review ranks a troublesome key by error rate and uses real prompts to practice it", () => {
  const record = {
    endedAt: "2026-12-10T00:00:00Z",
    keyAttempts: { a: 300, q: 4, " ": 4, "?": 5 },
    misses: { a: 5, q: 3, " ": 1, "?": 2 },
  };
  const plan = buildExercise("review", [record]);
  assert.deepEqual(plan.focusKeys, ["q", "?", " "]);
  for (const key of plan.focusKeys)
    assert.ok(plan.items.some((item) => item.text.includes(key)));
  assert.ok(plan.items.some((item) => item.ja));
  assert.deepEqual(buildExercise("review").focusKeys, []);
});

test("review supports imported older records, case and keys outside the seed corpus", () => {
  const review = buildExercise("review", [
    { misses: { "§": 5, Q: 3, "'": 2 } },
  ]);
  for (const key of ["§", "Q", "'"])
    assert.ok(review.items.some((item) => item.text.includes(key)));
});

test("custom text preserves case, punctuation and Unicode and handles pasted blank lines", () => {
  assert.deepEqual(
    buildExercise("custom", [], { text: " I’m here!\r\n\r\n  夏\tです。  " })
      .items,
    [{ text: "I’m here!" }, { text: "夏 です。" }],
  );
  assert.throws(() => buildExercise("custom", [], { text: " \t\n" }));
});

const base = "https://courses.example/unit/content.json";
const data = {
  content: { id: "course", title: "English" },
  units: [
    {
      id: "u/1",
      label: "First",
      parts: [
        {
          id: "same",
          label: "Part",
          items: [
            { text: "Let's go.", ja: "行こう。", audio_url: "audio/1.mp3" },
          ],
        },
      ],
    },
    {
      id: "u2",
      label: "Next",
      parts: [
        { id: "same", label: "Part", items: [{ text: "Listen." }] },
        {
          id: "p2",
          label: "More",
          items: [
            { text: "Yes!", audio_url: "https://audio.example/item.mp3" },
          ],
        },
      ],
    },
  ],
};

test("courses resolve recordings relative to their JSON URL, and preserve absolute recordings", () => {
  const course = parseCourse(data, base);
  assert.equal(
    course.units[0].parts[0].items[0].audio_url,
    "https://courses.example/unit/audio/1.mp3",
  );
  assert.equal(
    course.units[1].parts[1].items[0].audio_url,
    "https://audio.example/item.mp3",
  );
  assert.equal(course.units[0].parts[0].items[0].ja, "行こう。");
});

test("invalid schemas, duplicate sibling IDs and unsupported media URLs produce useful errors", () => {
  assert.throws(() => parseCourse({}, base), /content.id/);
  assert.throws(() => parseCourse({ ...data, units: [] }, base), /no practice/);
  assert.throws(
    () => parseCourse({ ...data, units: [data.units[0], data.units[0]] }, base),
    /Duplicate/,
  );
  const invalid = structuredClone(data);
  invalid.units[1].parts[0].items[0].text = "   ";
  assert.throws(() => parseCourse(invalid, base), /Missing text/);
  invalid.units[1].parts[0].items[0] = {
    text: "Okay",
    audio_url: "data:text/plain,hello",
  };
  assert.throws(() => parseCourse(invalid, base), /http/);
});

test("course playback keeps separate sources and parts distinct and continues in the selected mode", () => {
  const course = parseCourse(data, base);
  const start = (url) =>
    lessonConfig(
      { id: sourceId(url), url },
      course,
      course.units[0],
      course.units[0].parts[0],
      "dictation",
    );
  const first = start(base);
  const next = first.next();
  assert.equal(first.mode, "dictation");
  assert.equal(next.mode, "dictation");
  assert.equal(next.partId, "p2");
  assert.equal(next.next, undefined);
  assert.notEqual(start("https://another.example/content.json").id, first.id);
  assert.notEqual(next.id, first.id);
});

test("the bundled course has 500 bilingual prompts and all referenced recordings", async () => {
  const path = new URL("../content/jhs1_typing_500/content.json", import.meta.url);
  const parsed = parseCourse(
    JSON.parse(await readFile(path, "utf8")),
    "https://studio.example/content/jhs1_typing_500/content.json",
  );
  const parts = parsed.units.flatMap((unit) => unit.parts);
  const items = parts.flatMap((part) => part.items);
  assert.equal(parsed.units.length, 10);
  assert.equal(parts.length, 50);
  assert.equal(items.length, 500);
  for (const item of items) {
    assert.ok(item.ja && item.study_note && item.audio_url);
    await access(new URL(".." + new URL(item.audio_url).pathname, import.meta.url));
  }
});

test("bundled progress travels with exported history while custom URLs remain separate", () => {
  const course = parseCourse(data, base);
  const unit = course.units[0];
  const part = unit.parts[0];
  const configId = (id, url) =>
    lessonConfig({ id, url }, course, unit, part).id;
  assert.equal(
    configId("jhs1_typing_500", base),
    configId(
      "jhs1_typing_500",
      "https://another.example/school/program.json",
    ),
  );
  assert.notEqual(
    configId("jhs1_typing_500", base),
    configId("teacher", base),
  );
  assert.notEqual(
    configId("teacher", base),
    configId("teacher", "https://another.example/unit/content.json"),
  );
});

test("changing language updates exercise titles and hints without changing English prompts or IDs", async () => {
  const { setLanguage } = await import("../app/site/studio/locale.js");
  setLanguage("en");
  const english = buildExercise("drill");
  const englishNote = english.items[0].study_note;
  try {
    setLanguage("ja");
    const japanese = buildExercise("drill");
    assert.equal(japanese.id, english.id);
    assert.equal(japanese.title, "ホームキー");
    assert.notEqual(japanese.items[0].study_note, englishNote);
    assert.equal(japanese.items[0].text, english.items[0].text);
    assert.equal(
      buildExercise("timed", [], { seconds: 30 }).title,
      "30秒スピードテスト",
    );
    assert.match(
      buildExercise("daily", [], { date: "2026-12-10" }).topic,
      /[ぁ-んァ-ヿ一-龯]/,
    );
  } finally {
    setLanguage("en");
  }
});

test("refresh rebuilds next dashboard and library drills, including the end of the course", async () => {
  const dashboard = { mode: "drill", id: "stage-1" };
  const library = {
    ...dashboard,
    sourceId: "foundations",
    unitId: "keyboard",
    partId: "stage-1",
  };
  assert.equal((await restoreNext(dashboard)).id, "stage-2");
  assert.equal((await restoreNext(library)).id, "stage-2");
  assert.equal(await restoreNext({ ...dashboard, id: "stage-8" }), null);
  assert.equal(await restoreNext({ ...dashboard, id: "missing" }), null);
  assert.equal(await restoreNext({ mode: "daily" }), null);
});

test("refresh recovers the next bundled lesson by stable ID and preserves dictation mode", async (t) => {
  const fetchCourse = t.mock.method(globalThis, "fetch", async () => ({
    ok: true,
    url: base,
    json: async () => data,
  }));
  const config = {
    sourceId: "jhs1_typing_500",
    unitId: "u/1",
    partId: "same",
    mode: "dictation",
  };
  const next = await restoreNext(config);
  assert.match(
    fetchCourse.mock.calls[0].arguments[0],
    /content\/jhs1_typing_500\/content\.json$/,
  );
  assert.equal(next.mode, "dictation");
  assert.equal(next.unitId, "u2");
  assert.equal(next.partId, "p2");
  assert.equal(await restoreNext({ ...config, partId: "missing" }), null);
  assert.equal(
    await restoreNext({ ...config, partId: "p2", unitId: "u2" }),
    null,
  );
});

test("refresh can recover a custom package from the retained exact URL with no registry", async (t) => {
  const normalized = parseCourse(data, base);
  const source = { id: sourceId(base), url: base, custom: true };
  const live = lessonConfig(
    source,
    normalized,
    normalized.units[0],
    normalized.units[0].parts[0],
  );
  const { next: _next, ...retained } = live;
  const fetchCourse = t.mock.method(globalThis, "fetch", async () => ({
    ok: true,
    url: base,
    json: async () => data,
  }));
  const next = await restoreNext(retained);
  assert.equal(fetchCourse.mock.calls[0].arguments[0], base);
  assert.equal(next.sourceUrl, base);
  assert.equal(next.partId, "same");
  assert.equal(next.unitId, "u2");
  assert.equal(
    await restoreNext({ ...retained, sourceUrl: "https://other.example/test" }),
    null,
  );
  assert.equal(await restoreNext({ ...retained, sourceUrl: undefined }), null);
});

test("lesson progress keeps copy and dictation attempts with different reveal conditions separate", () => {
  const parsed = parseCourse(data, base);
  const source = { id: "jhs1_typing_500", url: base };
  const unit = parsed.units[0];
  const part = unit.parts[0];
  const template = {
    id: lessonConfig(source, parsed, unit, part).id,
    completedItems: 4,
    totalItems: 4,
  };
  const results = [
    { ...template, mode: "lesson", accuracy: 88 },
    { ...template, mode: "dictation", accuracy: 90, revealedItems: 0 },
    { ...template, mode: "dictation", accuracy: 89, revealedItems: 0 },
    { ...template, mode: "dictation", accuracy: 100, revealedItems: 1 },
    { ...template, mode: "dictation", accuracy: 92 },
    {
      ...template,
      mode: "dictation",
      accuracy: 99,
      revealedItems: 0,
      completedItems: 3,
    },
  ];
  const legacy = { [sourceId(base)]: { "u/1/same": { bestAccuracy: 91 } } };
  const score = courseProgress(results, legacy);
  assert.deepEqual(score(source, parsed, unit, part), {
    copy: 91,
    hidden: 90,
    revealed: 100,
    dictation: 92,
  });
  assert.deepEqual(
    score(source, parsed, parsed.units[1], parsed.units[1].parts[0]),
    {},
  );
});

test("older custom sessions recover from the registered source instead of a matching content ID", async (t) => {
  const other = "https://other.example/unit/content.json";
  const registry = [other, base].map((url) => ({
    id: sourceId(url),
    url,
    contentId: "course",
  }));
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem(key) {
        return key === "entyping.sources" ? JSON.stringify(registry) : null;
      },
    },
  });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else delete globalThis.localStorage;
  });
  const fetchCourse = t.mock.method(globalThis, "fetch", async () => ({
    ok: true,
    url: base,
    json: async () => data,
  }));
  const next = await restoreNext({
    sourceId: sourceId(base),
    unitId: "u/1",
    partId: "same",
    mode: "lesson",
  });
  assert.equal(fetchCourse.mock.calls[0].arguments[0], base);
  assert.equal(next.sourceUrl, base);
});
