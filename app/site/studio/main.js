import { icon } from "./icons.js";
import { language, setLanguage, tr } from "./locale.js";
import { buildExercise, mountLibrary, restoreNext } from "./library.js";
import { mountTrainer } from "./trainer.js";
import {
  preferences,
  savePreferences,
  readHistory,
  saveResult,
  resultHash,
  exportHistory,
  importHistory,
} from "./records.js";
import { dashboard, resultView, progressView, esc } from "./views.js";

const main = document.querySelector("#main");
const dialog = document.querySelector("#studio-dialog");
const settings = document.querySelector("#preferences");
document
  .querySelectorAll("[data-icon]")
  .forEach((node) =>
    node.replaceWith(
      document.createRange().createContextualFragment(icon(node.dataset.icon)),
    ),
  );
let cleanup;
let activeConfig;
let activeResult;
let saved = true;
let filter = "all";
let historyLimit = 15;
let benchmark;
let activeEntry;
let returnTo = "#/studio";
let previousHash;
let dialogTrigger;
let dialogEvents;

function routeParts() {
  try {
    return location.hash
      .slice(1)
      .split("/")
      .filter(Boolean)
      .map(decodeURIComponent);
  } catch {
    return ["studio"];
  }
}
function navigate(hash, state = null, replace = false) {
  if (replace) history.replaceState(state, "", hash);
  else history.pushState(state, "", hash);
  renderRoute();
}
function start(config) {
  if (!["session", "result"].includes(routeParts()[0]))
    returnTo = location.hash || "#/studio";
  if (config.sourceId && config.unitId)
    returnTo =
      "#/library/" +
      [config.sourceId, config.unitId, config.partId]
        .map(encodeURIComponent)
        .join("/");
  activeConfig = config;
  activeEntry = crypto.randomUUID?.() ?? Math.random().toString(36).slice(2);
  const { next, ...restorable } = config;
  // history.state belongs to this navigation entry and can restore a reload without
  // persisting the user's custom passage in the long-term practice record.
  navigate("#/session/" + encodeURIComponent(config.id), {
    exercise: restorable,
    entry: activeEntry,
    hasNext: typeof next === "function",
    returnTo,
  });
}
function finish(result) {
  result.sessionId =
    crypto.randomUUID?.() ?? Math.random().toString(36).slice(2);
  saved = saveResult(result);
  activeResult = result;
  navigate(resultHash(result), history.state, true);
}
function localizeShell() {
  document.documentElement.lang = language();
  const labels = {
    studio: tr("Studio", "スタジオ"),
    library: tr("Library", "教材"),
    progress: tr("Progress", "記録"),
  };
  document.querySelectorAll(".primary-nav a").forEach((link) => {
    link.replaceChildren(
      document
        .createRange()
        .createContextualFragment(
          icon(
            { studio: "studio", library: "book", progress: "chart" }[
              link.dataset.page
            ],
          ),
        ),
      labels[link.dataset.page],
    );
  });
  settings.setAttribute("aria-label", tr("Settings", "設定"));
  settings.title = tr("Settings", "設定");
  document
    .querySelector(".primary-nav")
    .setAttribute("aria-label", tr("Main navigation", "メインメニュー"));
  document
    .querySelector(".wordmark")
    .setAttribute("aria-label", tr("Entyping studio", "Entyping スタジオ"));
  document.querySelector(".skip-link").textContent = tr(
    "Skip to content",
    "本文へ移動",
  );
  document.querySelector(".site-footer a").innerHTML =
    tr("Classic Entyping", "従来版 Entyping") + " " + icon("external");
}
function hydrateNext(config) {
  if (!config || config.next || !history.state?.hasNext) return null;
  const controller = new AbortController();
  restoreNext(config, { signal: controller.signal })
    .then((next) => {
      if (!next || controller.signal.aborted) return;
      config.next = () => next;
      const button = document.createElement("button");
      button.className = "primary";
      button.dataset.action = "next";
      button.textContent =
        config.mode === "drill"
          ? tr("Next drill", "次のキー練習")
          : tr("Next part", "次のパート");
      button.insertAdjacentHTML("beforeend", " " + icon("arrow"));
      main.querySelector("[data-action=retry]")?.before(button);
    })
    .catch(() => {
      /* A remote course can be unavailable while the saved result remains usable. */
    });
  return () => controller.abort();
}
function renderRoute() {
  const [page = "studio", first, second, third] = routeParts();
  if (page === "main") {
    main.focus();
    return;
  }
  if (page === "practice" && first && second) {
    location.replace("./classic.html" + location.hash);
    return;
  }
  localizeShell();
  cleanup?.();
  cleanup = null;
  if (dialog.open) dialog.close();
  const records = readHistory();
  const section =
    page === "progress"
      ? "progress"
      : page === "library"
        ? "library"
        : "studio";
  settings.disabled = page === "session";
  document.querySelectorAll(".primary-nav a").forEach((a) => {
    if (a.dataset.page === section) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  if (page === "session") {
    if (!activeConfig || activeEntry !== history.state?.entry)
      activeConfig = history.state?.exercise;
    activeEntry = history.state?.entry;
    if (!activeConfig) {
      navigate("#/studio", null, true);
      return;
    }
    returnTo = history.state?.returnTo || "#/studio";
    cleanup = mountTrainer(
      main,
      { ...activeConfig, preferences: preferences() },
      { onExit: () => navigate(returnTo, null, true), onFinish: finish },
    );
  } else if (page === "result") {
    activeResult = records.find(
      (r) =>
        r.endedAt === first &&
        r.id === second &&
        (!third || r.sessionId === third),
    );
    if (!activeResult) {
      navigate("#/progress", null, true);
      return;
    }
    const entryConfig = history.state?.exercise;
    if (!entryConfig || activeEntry !== history.state?.entry)
      activeConfig = entryConfig;
    activeEntry = history.state?.entry;
    returnTo = history.state?.returnTo || "#/studio";
    main.innerHTML = resultView(
      activeResult,
      records.filter(
        (r) => r !== activeResult && r.endedAt <= activeResult.endedAt,
      ),
      saved,
      activeConfig,
    );
    cleanup = hydrateNext(activeConfig);
  } else if (page === "library") {
    cleanup = mountLibrary(main, {
      onStart: start,
      history: records,
      initialSource: first,
      initialUnit: second,
      initialPart: third,
    });
  } else if (page === "progress") {
    main.innerHTML = progressView(records, filter, historyLimit, benchmark);
  } else {
    main.innerHTML = dashboard(
      records,
      preferences(),
      buildExercise("daily", records),
    );
  }
  document.title =
    (main.querySelector("h1")?.textContent ||
      tr("Practice studio", "練習スタジオ")) + " · Entyping";
  if (previousHash !== undefined && page !== "session") {
    const heading = main.querySelector("h1");
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }
  previousHash = location.hash;
  window.scrollTo(0, 0);
}
function openDialog(title, html) {
  dialogEvents?.abort();
  dialogEvents = new AbortController();
  dialogTrigger = document.activeElement;
  dialog.innerHTML =
    '<div class="dialog-title"><h2 id="dialog-title">' +
    esc(title) +
    '</h2><button type="button" class="icon-button" aria-label="' +
    tr("Close dialog", "閉じる") +
    '">' +
    icon("close") +
    "</button></div>" +
    html;
  dialog.querySelector("button").onclick = () => dialog.close();
  dialog.showModal();
  return dialogEvents.signal;
}
dialog.addEventListener("close", () => {
  dialogEvents?.abort();
  if (dialogTrigger?.isConnected && !settings.disabled)
    dialogTrigger.focus({ preventScroll: true });
});
dialog.addEventListener("click", (event) => {
  if (event.target !== dialog) return;
  const box = dialog.getBoundingClientRect();
  if (
    event.clientX < box.left ||
    event.clientX > box.right ||
    event.clientY < box.top ||
    event.clientY > box.bottom
  )
    dialog.close();
});
function openExercise(kind) {
  const custom = kind === "custom";
  const field = custom
    ? "<label>" +
      tr("Practice text", "練習する英文") +
      '<textarea name="text" placeholder="' +
      tr(
        "Type or paste an English passage…",
        "練習したい英文を入力するか、貼り付けてください…",
      ) +
      '" maxlength="30000" required></textarea></label>'
    : "<label>" +
      tr("Duration", "制限時間") +
      '<select name="seconds">' +
      [15, 30, 60, 120]
        .map(
          (n) =>
            '<option value="' +
            n +
            '" ' +
            (n === 60 ? "selected" : "") +
            ">" +
            n +
            tr(" seconds", "秒") +
            "</option>",
        )
        .join("") +
      "</select></label>";
  const title = custom
    ? tr("Custom text", "自由練習")
    : tr("Speed test", "速度テスト");
  const hint = custom
    ? tr("Each line becomes a separate prompt.", "1行ずつ問題になります。")
    : tr(
        "Use the same passage to compare runs of the same length. The clock starts with your first key.",
        "同じ長さのテストでは同じ英文が出ます。最初のキーを打つとタイマーが始まります。",
      );
  const action = custom
    ? tr("Start practice", "練習を始める")
    : tr("Start test", "テストを始める");
  openDialog(
    title,
    "<p>" +
      hint +
      "</p><form>" +
      field +
      '<button class="primary" type="submit">' +
      action +
      " " +
      icon("arrow") +
      '</button><p role="status"></p></form>',
  );
  dialog.querySelector("select,textarea").focus();
  dialog.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    try {
      const config = buildExercise(
        kind,
        readHistory(),
        Object.fromEntries(new FormData(e.target)),
      );
      dialog.close();
      start(config);
    } catch (error) {
      dialog.querySelector("[role=status]").textContent = error.message;
    }
  };
}
function status(message) {
  dialog.querySelector("[role=status]").textContent = message;
}
function openSettings() {
  const p = preferences();
  const goals = [1, 2, 3, 5]
    .map(
      (n) =>
        '<option value="' +
        n +
        '" ' +
        (p.goal === n ? "selected" : "") +
        ">" +
        tr(
          n + " " + (n === 1 ? "session" : "sessions") + " per day",
          "1日" + n + "回",
        ) +
        "</option>",
    )
    .join("");
  const signal = openDialog(
    tr("Settings", "設定"),
    `<form id="settings-form">
    <label>${tr("Display language", "表示言語")}<select name="language"><option value="en" ${language() === "en" ? "selected" : ""}>English</option><option value="ja" ${language() === "ja" ? "selected" : ""}>日本語</option></select></label>
    <label>${tr("Daily goal", "1日の練習目標")}<select name="goal">${goals}</select></label>
    <label class="check-option">${tr("Show keyboard guide", "キーボードガイドを表示")}<input type="checkbox" name="keyboard" ${p.keyboard ? "checked" : ""}></label>
    <label class="check-option">${tr("Play lesson recordings automatically", "教材の音声を自動で再生")}<input type="checkbox" name="sound" ${p.sound ? "checked" : ""}></label>
    <button type="submit" class="primary">${tr("Save settings", "設定を保存")}</button></form><hr>
    <h3>${tr("Progress backup", "記録のバックアップ")}</h3><p>${tr("Export your studio history and settings. Importing merges sessions and restores the settings in the file.", "練習記録と設定をファイルに保存できます。読み込むと、記録を統合し、設定を復元します。")}</p>
    <div class="dialog-actions"><button class="secondary" id="export-backup">${tr("Export backup", "書き出す")}</button><button class="secondary" id="import-backup">${tr("Import backup", "読み込む")}</button>
    <input type="file" id="backup-file" accept=".json,application/json" hidden></div><p role="status" aria-live="polite"></p>`,
  );
  dialog.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    const values = new FormData(e.target);
    setLanguage(values.get("language"));
    const stored = savePreferences({
      goal: Number(values.get("goal")),
      keyboard: values.has("keyboard"),
      sound: values.has("sound"),
    });
    if (!stored) {
      status(
        tr(
          "Settings are available for this visit. Browser storage is unavailable.",
          "ブラウザに保存できないため、設定はこの画面を閉じるまで有効です。",
        ),
      );
      return;
    }
    dialog.close();
    renderRoute();
  };
  dialog.querySelector("#export-backup").onclick = () => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(exportHistory(), null, 2)], {
        type: "application/json",
      }),
    );
    const link = document.createElement("a");
    link.download = "entyping-studio-backup.json";
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    status(tr("Backup exported.", "バックアップを書き出しました。"));
  };
  const fileInput = dialog.querySelector("#backup-file");
  dialog.querySelector("#import-backup").onclick = () => fileInput.click();
  fileInput.onchange = async () => {
    const file = fileInput.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (signal.aborted) return;
      const stored = importHistory(data);
      if (!stored) {
        status(
          tr(
            "Imported for this visit. Browser storage is unavailable.",
            "読み込みました。ブラウザに保存できないため、記録はこの画面を閉じると消えます。",
          ),
        );
        return;
      }
      dialog.close();
      renderRoute();
    } catch (error) {
      status(
        tr(
          "Import failed. " + error.message,
          "読み込めませんでした。Entyping のバックアップファイルを選んでください。",
        ),
      );
    } finally {
      fileInput.value = "";
    }
  };
}
settings.addEventListener("click", openSettings);
main.addEventListener("click", (event) => {
  if (!main.contains(event.target)) return;
  const action = event.target.closest("[data-action]")?.dataset.action;
  if (!action || routeParts()[0] === "session") return;
  if (action === "timed" || action === "custom") {
    openExercise(action);
    return;
  }
  if (action === "retry" && activeConfig) {
    start(activeConfig);
    return;
  }
  if (action === "next" && activeConfig?.next) {
    start(activeConfig.next());
    return;
  }
  if (action === "more") {
    historyLimit += 15;
    main.innerHTML = progressView(
      readHistory(),
      filter,
      historyLimit,
      benchmark,
    );
    (main.querySelector("[data-action=more]") ?? main).focus();
    return;
  }
  if (["daily", "drill", "review"].includes(action)) {
    let records = readHistory();
    if (action === "review" && routeParts()[0] === "result")
      records = [activeResult];
    if (
      action === "review" &&
      routeParts()[0] === "progress" &&
      filter !== "all"
    )
      records = records.filter((r) => r.mode === filter);
    start(buildExercise(action, records));
  }
});
main.addEventListener("change", (event) => {
  const id = event.target.id;
  if (id === "mode-filter" || id === "benchmark-filter") {
    if (id === "mode-filter") {
      filter = event.target.value;
      historyLimit = 15;
    } else benchmark = event.target.value;
    main.innerHTML = progressView(
      readHistory(),
      filter,
      historyLimit,
      benchmark,
    );
    document.getElementById(id)?.focus();
  }
});
document.querySelector(".skip-link").onclick = (e) => {
  e.preventDefault();
  main.focus();
};
window.addEventListener("hashchange", renderRoute);
window.addEventListener("storage", (event) => {
  if (
    !dialog.open &&
    event.key?.startsWith("entyping.studio.v1.") &&
    ["studio", "progress", undefined].includes(routeParts()[0])
  )
    renderRoute();
});
renderRoute();
if (
  document.documentElement.hasAttribute("data-built") &&
  "serviceWorker" in navigator
) {
  navigator.serviceWorker
    .register(new URL("../sw.js", import.meta.url))
    .catch(() => {
      /* The online studio also works without a service worker. */
    });
}
