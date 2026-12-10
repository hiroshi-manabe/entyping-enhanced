import { expect, test } from "@playwright/test";

const firstLesson = "Lesson 1: Be Verb with I/You";
const practiceFirst = "Practice: " + firstLesson;

test("a bundled bilingual lesson plays the right recording and advances by keyboard", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("link", { name: "Library", exact: true }).click();
  await page
    .getByRole("button", { name: practiceFirst, exact: true })
    .click();

  const field = page.getByLabel("Type the English text");
  await expect(field).toBeFocused();
  await expect(page.locator("#trainer-target")).toHaveText("Target: I'm Ken.");
  await expect(
    page.getByText("ケンです。", { exact: true }),
  ).toBeVisible();

  const recording = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname.endsWith(
        "/jhs1_typing_500/audio/item_00001.mp3",
      ) && response.ok(),
  );
  await page.getByRole("button", { name: "Listen", exact: true }).click();
  const response = await recording;
  expect(response.headers()["content-type"]).toMatch(/^audio\//);
  await field.pressSequentially("I'm Ken.");
  await expect(page.getByRole("button", { name: /Next item/ })).toBeVisible();
  await field.press("Enter");
  await expect(page.locator(".et-item-index")).toHaveText("Item 2 of 10");
  await expect(field).toHaveValue("");
});

test("dictation hides the English target until revealed and supports replay", async ({
  page,
}) => {
  await page.goto("./#/library");
  await page
    .getByRole("button", { name: "Dictation: " + firstLesson, exact: true })
    .click();
  await expect(page.getByLabel("Type what you hear")).toBeVisible();
  await expect(page.locator("#trainer-target")).not.toContainText("I'm Ken.");
  await expect(
    page.getByRole("button", { name: "Listen", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Reveal text" }).click();
  await expect(page.locator("#trainer-target")).toHaveText("Target: I'm Ken.");
  await expect(page.getByLabel("Type what you hear")).toBeFocused();
});

test("a completed course part retains its best score only for that source", async ({
  page,
  baseURL,
}) => {
  await page.goto("./#/library");
  await page
    .getByRole("button", { name: practiceFirst, exact: true })
    .click();
  const field = page.getByLabel("Type the English text");
  for (let item = 1; item <= 10; item++) {
    await expect(page.locator(".et-item-index")).toHaveText(
      `Item ${item} of 10`,
    );
    const text = (await page.locator("#trainer-target").textContent()).replace(
      /^Target: /,
      "",
    );
    await field.pressSequentially(text);
    await field.press("Enter");
  }
  await expect(
    page.getByText("Session complete", { exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Library", exact: true }).click();
  await expect(page.getByText(/Best 100%/)).toHaveCount(1);
  // A separately registered copy has the same content, unit and part IDs. Its URL
  // must still give the learner an independent progress record.
  const classCopy = new URL(
    "content/jhs1_typing_500/content.json?course=second-class",
    baseURL,
  ).href;
  await page.getByRole("button", { name: "Manage sources" }).click();
  await page.getByRole("textbox", { name: "Course JSON URL" }).fill(classCopy);
  await page.getByRole("button", { name: "Load course" }).click();
  const course = page.getByRole("combobox", { name: "Course", exact: true });
  await expect(course).toHaveValue(classCopy);
  await expect(
    page.getByRole("button", { name: practiceFirst, exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/Best 100%/)).toHaveCount(0);
  await course.selectOption({ label: "500 English sentences" });
  await expect(page.getByText(/Best 100%/)).toBeVisible();
});

test("a learner can register a package URL, reload it, and search Japanese meanings", async ({
  page,
  baseURL,
}) => {
  // A query distinguishes this URL (e.g. a teacher's copy) from the built-in source.
  const url = new URL(
    "content/jhs1_typing_500/content.json?course=class-a",
    baseURL,
  ).href;
  await page.goto("./#/library");
  await page.getByRole("button", { name: "Manage sources" }).click();
  await page.getByRole("textbox", { name: "Course JSON URL" }).fill(url);
  await page.getByRole("button", { name: "Load course" }).click();
  const course = page.getByRole("combobox", { name: "Course", exact: true });
  await expect(course).toHaveValue(url);
  await page.reload();
  await expect(course).toHaveValue(url);
  await page.getByRole("searchbox", { name: "Find a lesson" }).fill("ケンです");
  await page.getByRole("button", { name: /^Practice: Lesson 1:/ }).click();
  await expect(page.locator("#trainer-target")).toHaveText("Target: I'm Ken.");
});

test("a visited course recording supports offline range reads and decodes as audio", async ({
  page,
  context,
}) => {
  await page.goto("./#/library");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page
    .getByRole("button", { name: practiceFirst, exact: true })
    .click();
  const request = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname.endsWith(
        "/jhs1_typing_500/audio/item_00001.mp3",
      ) &&
      response.fromServiceWorker() &&
      response.ok(),
  );
  await page.getByRole("button", { name: "Listen", exact: true }).click();
  const recording = await request;
  await context.setOffline(true);
  const replay = await page.evaluate(async (url) => {
    const full = await (await fetch(url)).arrayBuffer();
    const subset = await fetch(url, { headers: { Range: "bytes=16-47" } });
    const sample = new Uint8Array(await subset.arrayBuffer());
    const expected = new Uint8Array(full, 16, 32);
    const decoder = new AudioContext();
    try {
      const track = await decoder.decodeAudioData(full.slice(0));
      return {
        status: subset.status,
        range: subset.headers.get("Content-Range"),
        total: full.byteLength,
        seconds: track.duration,
        sameBytes:
          sample.length === expected.length &&
          sample.every((byte, i) => byte === expected[i]),
      };
    } finally {
      await decoder.close();
    }
  }, recording.url());
  expect(replay.status).toBe(206);
  expect(replay.range).toBe(`bytes 16-47/${replay.total}`);
  expect(replay.sameBytes).toBe(true);
  expect(replay.seconds).toBeGreaterThan(0);
});

test("finishing a part by button keeps its results visible and restores Next part on reload", async ({
  page,
}) => {
  await page.goto("./#/library/jhs1_typing_500");
  await page
    .getByRole("button", { name: practiceFirst, exact: true })
    .click();
  const field = page.getByLabel("Type the English text");
  for (let i = 0; i < 10; i++) {
    const prompt = (
      await page.locator("#trainer-target").textContent()
    ).replace(/^Target: /, "");
    await field.pressSequentially(prompt);
    await page
      .getByRole("button", { name: i === 9 ? /Finish session/ : /Next item/ })
      .click();
  }
  await expect(
    page.getByText("Session complete", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Next part", exact: true }).click();
  await expect(field).toBeFocused();
  await expect(page.locator("#trainer-heading")).toHaveText("Lesson 2: Names, From, My/Your");
});

test("existing classic practice bookmarks open the same unit and part", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("./#/practice/unit_001/part_001");
  await expect(page).toHaveURL(/classic\.html#\/practice\/unit_001\/part_001$/);
  await expect(page.locator("#target-text")).toHaveText("I'm Ken.");
  await page.keyboard.type("I'm Ken.");
  await expect(page.locator("#next-item")).toBeEnabled();
  expect(errors).toEqual([]);
});
