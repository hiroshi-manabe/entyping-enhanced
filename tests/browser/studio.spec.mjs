import { expect, test } from "@playwright/test";

async function startCustom(page, text) {
  await page.goto("./");
  await page.getByRole("button", { name: /^Custom text/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Practice text").fill(text);
  await dialog.getByRole("button", { name: "Start practice" }).click();
  return page.getByLabel("Type the English text");
}

test("a corrected error is retained in history, a retry is separate, and review uses the missed key", async ({
  page,
}) => {
  const field = await startCustom(page, "A a.");
  await expect(field).toBeFocused();
  await field.pressSequentially("x");
  await expect(
    page.getByRole("status").filter({ hasText: "Incorrect key. Try A." }),
  ).toBeVisible();
  await expect(field).toHaveValue("");
  await field.pressSequentially("A a.");
  await expect(
    page.getByText("Session complete", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("4 correct characters in 5 attempts."),
  ).toBeVisible();
  await expect(page.getByText("80%", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Try again" }).click();
  await expect(field).toHaveValue("");
  await field.pressSequentially("A a.");
  await page.getByRole("link", { name: "View progress" }).click();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Your progress" }),
  ).toBeVisible();
  const rows = page.getByRole("table").locator("tbody tr");
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText("100%");
  await expect(rows.last()).toContainText("80%");
  await expect(page.getByText("88.9%", { exact: true })).toBeVisible();
  await page.getByLabel("Practice type").selectOption("timed");
  await expect(
    page.getByText("No sessions for this practice type."),
  ).toBeVisible();
  await page.getByLabel("Practice type").selectOption("custom");
  await page.getByRole("button", { name: /Start mistake review/ }).click();
  await expect(
    page.getByRole("heading", { name: "Targeted review" }),
  ).toBeVisible();
  await expect(page.locator(".et-prompt")).toContainText("A");
});

test("a native settings dialog can be opened and dismissed entirely by keyboard", async ({
  page,
}) => {
  await page.goto("./");
  await expect(
    page.getByRole("heading", { name: "Practice studio" }),
  ).toBeVisible();
  const trigger = page.getByRole("button", { name: "Settings", exact: true });
  for (let step = 0; step < 12; step++) {
    await page.keyboard.press("Tab");
    if (await trigger.evaluate((button) => button === document.activeElement))
      break;
  }
  await expect(trigger).toBeFocused();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((node) => node.matches("dialog:modal"))).toBe(
    true,
  );
  await page.keyboard.press("Tab");
  expect(
    await dialog.evaluate((node) => node.contains(document.activeElement)),
  ).toBe(true);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("a timed test starts with the first key and excludes paused time", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("./");
  await page.getByRole("button", { name: /^Speed test/ }).click();
  const dialog = page.getByRole("dialog");
  const duration = dialog.getByLabel("Duration");
  const seconds = Number(await duration.inputValue());
  expect(seconds).toBeGreaterThan(0);
  await dialog.getByRole("button", { name: "Start test" }).click();
  const field = page.getByLabel("Type the English text");
  await expect(field).toBeFocused();
  const first = (await page.locator(".et-caret").textContent()).trim();
  await page.clock.fastForward((seconds + 1) * 1000);
  await expect(field).toBeVisible();
  await field.pressSequentially(first);
  await field.press("Escape");
  await expect(page.getByRole("button", { name: "Resume" })).toBeFocused();
  await page.clock.fastForward((seconds + 2) * 1000);
  await page.keyboard.press("Enter");
  await expect(field).toBeFocused();
  await page.clock.fastForward((seconds + 1) * 1000);
  await expect(
    page.getByText("Session complete", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(/1 correct characters? in 1 attempts?\./),
  ).toBeVisible();
});

test("the offline studio reloads and saves a lesson when the host redirects index.html", async ({
  page,
  context,
  request,
  baseURL,
}) => {
  const index = await request.get("index.html", { maxRedirects: 0 });
  expect(index.status()).toBe(308);
  expect(new URL(index.headers().location, baseURL).href).toBe(baseURL);
  await page.goto("./");
  await page.evaluate(() =>
    navigator.serviceWorker.ready.then((registration) => registration.scope),
  );
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("button", { name: "Start warm-up" }).click();
  const field = page.getByLabel("Type the English text");
  for (let item = 1; item <= 4; item++) {
    await expect(page.locator(".et-item-index")).toHaveText(
      `Item ${item} of 4`,
    );
    const text = (await page.locator("#trainer-target").textContent()).replace(
      /^Target: /,
      "",
    );
    await field.pressSequentially(text);
  }
  await page.getByRole("link", { name: "View progress" }).click();
  await page.reload();
  await expect(
    page.getByRole("row").filter({ hasText: "Daily warm-up" }),
  ).toHaveCount(1);
  await expect(page.getByRole("cell", { name: "100%" })).toBeVisible();
});

test("a small touch viewport can navigate and complete a custom exercise", async ({
  browser,
  browserName,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 360, height: 760 },
    hasTouch: true,
    isMobile: browserName !== "firefox", // Firefox supports a touch viewport without the mobile emulation flag.
  });
  try {
    const page = await context.newPage();
    const field = await startCustom(page, "Hi!");
    await expect(field).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    // insertText follows the text-input path used by soft keyboards without a physical keydown.
    await field.tap();
    for (const character of "Hi!") await page.keyboard.insertText(character);
    await expect(
      page.getByText("Session complete", { exact: true }),
    ).toBeVisible();
    await page.getByRole("link", { name: "View progress" }).tap();
    await expect(page.getByRole("cell", { name: "100%" })).toBeVisible();
  } finally {
    await context.close();
  }
});

test("an IME composition counts the committed character once", async ({
  page,
}) => {
  const field = await startCustom(page, "Ab");
  // Chromium exposes composition events to JavaScript; model the browser's
  // intermediate and final updates without requiring a particular OS input method.
  await field.evaluate((input) => {
    input.dispatchEvent(
      new CompositionEvent("compositionstart", { bubbles: true }),
    );
    input.value = "あ";
    input.dispatchEvent(
      new InputEvent("input", {
        bubbles: true,
        data: "あ",
        isComposing: true,
        inputType: "insertCompositionText",
      }),
    );
  });
  await expect(page.locator(".et-accuracy")).toHaveText("—");
  await field.evaluate((input) => {
    input.value = "Ａ";
    input.dispatchEvent(
      new CompositionEvent("compositionend", { bubbles: true, data: "Ａ" }),
    );
    input.dispatchEvent(
      new InputEvent("input", {
        bubbles: true,
        data: "Ａ",
        isComposing: false,
        inputType: "insertText",
      }),
    );
  });
  await expect(field).toHaveValue("A");
  await field.pressSequentially("b");
  await expect(
    page.getByText("2 correct characters in 2 attempts."),
  ).toBeVisible();
});

test("exported progress imports on a fresh profile and merges repeated backups", async ({
  page,
  browser,
  baseURL,
}) => {
  const field = await startCustom(page, "Data.");
  await field.pressSequentially("Data.");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByLabel("Daily goal").selectOption("3");
  await page.getByRole("button", { name: "Save settings" }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const ready = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export backup" }).click();
  const file = await ready;
  const stream = await file.createReadStream();
  const chunks = [];
  for await (const data of stream) chunks.push(data);
  const buffer = Buffer.concat(chunks);
  expect(JSON.parse(buffer).sessions).toHaveLength(1);

  const other = await browser.newContext({ baseURL, locale: "en-US" });
  try {
    const receiver = await other.newPage();
    await receiver.goto("./#/progress");
    await expect(
      receiver.getByText("Finish an exercise to see your first result here."),
    ).toBeVisible();
    for (let repeat = 0; repeat < 2; repeat++) {
      await receiver
        .getByRole("button", { name: "Settings", exact: true })
        .click();
      const choose = receiver.waitForEvent("filechooser");
      await receiver.getByRole("button", { name: "Import backup" }).click();
      await (
        await choose
      ).setFiles({
        name: file.suggestedFilename(),
        mimeType: "application/json",
        buffer,
      });
      await expect(receiver.getByRole("dialog")).toBeHidden();
      await expect(receiver.getByRole("table").locator("tbody tr")).toHaveCount(
        1,
      );
    }
    await receiver.reload();
    await expect(receiver.getByRole("cell", { name: "100%" })).toBeVisible();
    await receiver
      .getByRole("button", { name: "Settings", exact: true })
      .click();
    await expect(receiver.getByLabel("Daily goal")).toHaveValue("3");
  } finally {
    await other.close();
  }
});

test("one untimed key saves an accuracy score without inventing typing speed", async ({
  page,
}) => {
  const field = await startCustom(page, "Z");
  await field.pressSequentially("Z");
  await expect(
    page.getByText("Session complete", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("— WPM", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "View progress" }).click();
  await page.reload();
  await expect(page.getByRole("cell", { name: "— WPM" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "100%" })).toBeVisible();
});

test("Japanese browser users can practise in Japanese and save a display-language override", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ baseURL, locale: "ja-JP" });
  try {
    const page = await context.newPage();
    await page.goto("./");
    await expect(page.locator("html")).toHaveAttribute("lang", "ja");
    await expect(
      page.getByRole("heading", { name: "練習スタジオ" }),
    ).toBeVisible();
    await page.getByRole("button", { name: /^自由練習/ }).click();
    await page.getByLabel("練習する英文").fill("Yes.");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "練習を始める" })
      .click();
    await page.getByLabel("英文を入力").pressSequentially("Yes.");
    await expect(page.getByText("練習完了", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: "練習記録を見る" }).click();
    await expect(page.getByRole("cell", { name: "100%" })).toBeVisible();
    await page.getByRole("button", { name: "設定", exact: true }).click();
    await page.getByLabel("表示言語").selectOption("en");
    await page.getByRole("button", { name: "設定を保存" }).click();
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(
      page.getByRole("heading", { name: "Your progress" }),
    ).toBeVisible();
    await expect(page.getByRole("cell", { name: "100%" })).toBeVisible();
  } finally {
    await context.close();
  }
});

test("history details and back-navigation retries select the original custom passage", async ({
  page,
}) => {
  const field = await startCustom(page, "Alpha.");
  await field.pressSequentially("Alpha.");
  await expect(
    page.getByText("6 correct characters in 6 attempts."),
  ).toBeVisible();
  await page.getByRole("link", { name: "Back to studio" }).click();
  await page.getByRole("button", { name: /^Custom text/ }).click();
  await page.getByLabel("Practice text").fill("Oak.");
  await page.getByRole("button", { name: "Start practice" }).click();
  await field.pressSequentially("Oak.");
  await expect(
    page.getByText("4 correct characters in 4 attempts."),
  ).toBeVisible();
  await page.getByRole("link", { name: "View progress" }).click();
  const rows = page.getByRole("table").locator("tbody tr");
  await expect(rows).toHaveCount(2);
  await rows.last().getByRole("link").click();
  await expect(
    page.getByText("6 correct characters in 6 attempts."),
  ).toBeVisible();
  // A history record has the score. Its originating browser entry also holds the prompt.
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Your progress" }),
  ).toBeVisible();
  await page.goBack();
  await expect(
    page.getByText("4 correct characters in 4 attempts."),
  ).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Practice studio" }),
  ).toBeVisible();
  await page.goBack();
  await expect(
    page.getByText("6 correct characters in 6 attempts."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator("#trainer-target")).toHaveText("Target: Alpha.");
  await expect(field).toBeFocused();
});

test("the speed chart compares runs of the selected duration in chronological order", async ({
  page,
}) => {
  await page.goto("./#/progress");
  await page.evaluate(() => {
    [
      [15, 18, "2026-12-06"],
      [60, 20, "2026-12-07"],
      [15, 22, "2026-12-08"],
    ].forEach(([seconds, wpm, day]) => {
      const endedAt = day + "T10:00:00.000Z";
      const r = {
        id: "timed-" + seconds,
        mode: "timed",
        title: seconds + "-second pace check",
        endedAt,
        wpm,
        durationMs: seconds * 1000,
        correct: 15,
        attempts: 16,
        accuracy: 94,
        completedItems: 1,
        totalItems: 2,
        misses: { p: 1 },
      };
      localStorage.setItem(
        "entyping.studio.v1.session." + endedAt + "." + r.id,
        JSON.stringify(r),
      );
    });
  });
  await page.reload();
  const chart = page.locator(".trend-panel .bar-chart b");
  await expect(chart).toHaveText(["18", "22"]);
  await page.getByLabel("Benchmark").selectOption("timed-60");
  await expect(chart).toHaveText(["20"]);
});
