import { icon } from "./icons.js";
import {
  modeNames,
  localDay,
  shiftDate,
  summarize,
  resultHash,
} from "./records.js";
import { tr, language } from "./locale.js";

export const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const dateLabel = (date, options) =>
  date.toLocaleDateString(language() === "ja" ? "ja-JP" : "en-US", options);
const modeJa = {
  drill: "キー練習",
  timed: "速度テスト",
  review: "苦手キーの復習",
  custom: "自由練習",
  daily: "今日の腕ならし",
  dictation: "聞き取り練習",
  lesson: "教材レッスン",
};
const modeName = (mode) => tr(modeNames[mode], modeJa[mode]);
const number = (n) =>
  Number.isFinite(n) ? Number(n.toFixed(1)).toLocaleString(language()) : "—";
const countText = (n, singular, plural, ja) =>
  tr(n + " " + (n === 1 ? singular : plural), n + ja);
const sessionCount = (n) => countText(n, "session", "sessions", "回");
const modes = [
  [
    "drill",
    "keyboard",
    "Build muscle memory, one row at a time.",
    "ホームポジションから順番に、キーの位置を覚えよう。",
  ],
  [
    "timed",
    "gauge",
    "Measure your pace against the clock.",
    "同じ英文で、入力の速さを比べよう。",
  ],
  [
    "review",
    "target",
    "Revisit the keys that gave you trouble.",
    "打ち間違えた文字を含む英文で復習しよう。",
  ],
  [
    "custom",
    "edit",
    "Bring your own passage to practice.",
    "好きな英文を貼り付けて練習しよう。",
  ],
];
function weekStrip(records, date, goal) {
  const { days, today, streak } = summarize(records, date);
  const monday = shiftDate(date, -((date.getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = shiftDate(monday, i),
      key = localDay(d),
      count = days.get(key) || 0,
      isToday = key === localDay(date),
      dayName = dateLabel(d, { weekday: "long" });
    const label =
      dayName +
      " · " +
      sessionCount(count) +
      (isToday ? tr(", today", "、今日") : "");
    return `<li class="${count ? "done " : ""}${isToday ? "today" : ""}" aria-label="${esc(label)}"><span aria-hidden="true">${dayName[0]}</span><b aria-hidden="true">${count ? icon("check") : d.getDate()}</b></li>`;
  }).join("");
  const range =
    dateLabel(monday, { month: tr("short", "numeric"), day: "numeric" }) +
    " – " +
    dateLabel(shiftDate(monday, 6), {
      month: tr("short", "numeric"),
      day: "numeric",
    });
  return `<aside class="week-panel"><div class="panel-title"><span class="label"><i class="dot"></i>${range}</span>${icon("calendar")}</div>
    <h2>${tr("Your week", "今週の練習")}</h2><ol class="week-strip">${week}</ol>
    <div class="goal-line"><span>${tr("Daily goal", "今日の目標")}</span><strong>${today} / ${sessionCount(goal)}</strong></div>
    <progress aria-label="${tr("Daily session goal", "今日の練習目標")}" value="${Math.min(today, goal)}" max="${goal}"></progress>
    <div class="streak-line">${icon("flame")}<strong>${tr(streak + "-day streak", streak + "日連続")}</strong></div></aside>`;
}
export function dashboard(records, prefs, daily, date = new Date()) {
  const cards = modes
    .map(
      ([id, ic, en, ja]) =>
        `<button type="button" class="mode-card ${id}" data-action="${id}"><span class="mode-top"><span class="icon-tile">${icon(ic)}</span><span class="card-arrow">${icon("external")}</span></span><strong>${modeName(id)}</strong><span>${tr(en, ja)}</span></button>`,
    )
    .join("");
  return `<div class="page-intro"><div><h1>${tr("Practice studio", "練習スタジオ")}</h1><p>${tr("Choose a short drill or practice with a bilingual lesson.", "短いキー練習や、日本語の解説つきの英語レッスンに取り組もう。")}</p></div><span class="date-label">${icon("calendar")}${dateLabel(date, { weekday: "short", month: "short", day: "numeric", year: "numeric" })}</span></div>
    <div class="dashboard-top"><section class="daily-card"><div class="art-grid"></div><img class="typewriter" src="./assets/typewriter.webp" alt="" fetchpriority="high"><div class="daily-copy">
      <span class="label">${icon("sun")}${esc(daily.topic || tr("Daily session", "今日の練習"))}</span><h2>${tr("Daily warm-up", "今日の腕ならし")}</h2>
      <p>${tr("Find your rhythm with a fresh set of English sentences each day.", "日替わりの短い英文で、ゆっくり正確に打つ練習をしよう。")}</p>
      <div class="hero-meta"><span>${icon("layers")}${countText(daily.items.length, "sentence", "sentences", "文")}</span><span>${icon("time")}${tr("Untimed", "時間制限なし")}</span></div>
      <button type="button" data-action="daily" class="primary">${tr("Start warm-up", "練習を始める")} ${icon("arrow")}</button></div></section>
      ${weekStrip(records, date, prefs.goal)}</div>
    <section class="mode-section"><div class="section-heading"><h2>${tr("Practice modes", "練習モード")}</h2></div><div class="mode-grid">${cards}</div></section>
    <section class="course-section"><div class="section-heading"><h2>${tr("Lesson library", "教材ライブラリ")}</h2><a href="#/library" class="text-action">${tr("Browse library", "教材を選ぶ")} ${icon("arrow")}</a></div>
      <div class="course-grid">
      <a class="course-link" href="#/library/jhs1_typing_500"><span class="course-icon">${icon("book")}</span><span><strong>${tr("Junior High English · 500 sentences", "中1英語 500文タイピング")}</strong><small>${tr("10 units · 50 parts · Japanese notes &amp; audio", "全10ユニット・50パート・日本語解説と音声つき")}</small></span>${icon("arrow")}</a>
      <a class="course-link" href="#/library/foundations"><span class="course-icon">${icon("keyboard")}</span><span><strong>${tr("Keyboard foundations", "キーボードの基礎")}</strong><small>${tr("8 stages · Home row to full sentences", "全8段階・ホームポジションから英文まで")}</small></span>${icon("arrow")}</a>
      </div></section>`;
}
function missedKeys(records) {
  const totals = new Map();
  for (const r of records)
    for (const [key, count] of Object.entries(r.misses))
      totals.set(key, (totals.get(key) || 0) + count);
  return [...totals.entries()].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
  );
}
function keyList(entries) {
  if (!entries.length)
    return (
      "<p>" +
      tr("No missed keys recorded.", "打ち間違いの記録はありません。") +
      "</p>"
    );
  return (
    '<ul class="miss-list">' +
    entries
      .slice(0, 6)
      .map(
        ([key, n]) =>
          `<li><kbd>${key === " " ? tr("Space", "スペース") : esc(key)}</kbd><span>${countText(n, "miss", "misses", "回")}</span></li>`,
      )
      .join("") +
    "</ul>"
  );
}
function comparison(r, previous) {
  if (r.wpm === null || !["timed", "drill", "lesson", "daily"].includes(r.mode))
    return "";
  const last = previous.find(
    (p) => p.id === r.id && p.mode === r.mode && Number.isFinite(p.wpm),
  );
  if (!last) return "";
  const delta = Number((r.wpm - last.wpm).toFixed(1));
  if (!delta)
    return tr(
      "Same speed as your last run of this exercise.",
      "前回の同じ練習と同じ速度です。",
    );
  return tr(
    Math.abs(delta) +
      " WPM " +
      (delta > 0 ? "faster" : "slower") +
      " than your last run of this exercise.",
    "前回の同じ練習より " +
      Math.abs(delta) +
      " WPM " +
      (delta > 0 ? "速く" : "遅く") +
      "なりました。",
  );
}
export function resultView(r, previous, saved, config) {
  const score = tr(
    countText(r.correct, "correct character", "correct characters", "") +
      " in " +
      countText(r.attempts, "attempt", "attempts", "") +
      ".",
    r.attempts + "回の入力のうち、正しく打てたのは" + r.correct + "文字です。",
  );
  const reveals =
    r.mode === "dictation" && r.revealedItems !== null
      ? tr(
          " Revealed " + r.revealedItems + " of " + r.totalItems + " items.",
          " 英文を表示した問題は" +
            r.totalItems +
            "問中" +
            r.revealedItems +
            "問です。",
        )
      : "";
  return `<div class="result-wrap"><span class="label"><span class="mini-check">${icon("check")}</span>${tr("Session complete", "練習完了")}</span><h1>${esc(r.title)}</h1>
    <p class="subtle">${modeName(r.mode)} · ${tr(countText(r.completedItems, "item", "items", "") + " completed", r.completedItems + "問完了")}</p>
    <div class="result-stats"><div><small>${tr("Typing speed", "入力速度")}</small><strong>${number(r.wpm)} <em>WPM</em></strong></div><div><small>${tr("Accuracy", "正確さ")}</small><strong>${number(r.accuracy)}<em>%</em></strong></div><div><small>${tr("Active time", "練習時間")}</small><strong>${duration(r.durationMs)}</strong></div></div>
    <p>${score}${reveals} ${comparison(r, previous)}</p>
    <details class="metric-note"><summary>${tr("How scores work", "スコアの見方")}</summary><p>${tr("Accuracy counts every printable attempt, including corrected mistakes. WPM is measured correct characters per minute divided by five. An untimed segment starts at its first key, so its first correct starting key has no measured interval. A dash means there was too little input to measure speed.", "正確さは、打ち直しも含むすべての入力に対する正解の割合です。WPMは計測した1分あたりの正解文字数を5で割った値です。時間制限のない練習では最初の入力から計測を始めるため、計測開始時の正解文字を速度の計算から除きます。「—」は速度を測るのに十分な入力がなかったことを示します。")}</p></details>
    <section class="feedback-section"><h2>${tr("Keys to revisit", "復習するキー")}</h2>${keyList(missedKeys([r]))}</section>
    <div class="action-row">${Object.keys(r.misses).length ? '<button class="primary" data-action="review">' + tr("Practice missed keys", "苦手キーを練習") + " " + icon("arrow") + "</button>" : ""}${config?.next ? '<button class="primary" data-action="next">' + (r.mode === "drill" ? tr("Next drill", "次のキー練習") : tr("Next part", "次のパート")) + " " + icon("arrow") + "</button>" : ""}${config ? '<button class="secondary" data-action="retry">' + tr("Try again", "もう一度練習") + "</button>" : ""}<a class="secondary" href="#/progress">${tr("View progress", "練習記録を見る")}</a><a class="text-action" href="#/studio">${tr("Back to studio", "スタジオに戻る")}</a></div>
    ${saved ? "" : '<p role="status" class="notice">' + tr("This browser could only keep this session in memory. Export your backup in Settings before closing.", "記録はこの画面を閉じると消えます。設定からバックアップを書き出してください。") + "</p>"}</div>`;
}
export function duration(ms) {
  const sec = Math.round(ms / 1000);
  if (sec < 60) return sec + tr("s", "秒");
  return Math.floor(sec / 60) + tr("m ", "分") + (sec % 60) + tr("s", "秒");
}
function tableRows(records) {
  return records
    .map((r) => {
      const hash = resultHash(r);
      return `<tr><td><a class="record-link" href="${esc(hash)}">${esc(r.title)}</a><small>${modeName(r.mode)}</small></td><td>${esc(dateLabel(new Date(r.endedAt), { month: "short", day: "numeric", year: "numeric" }))}</td><td>${number(r.wpm)} WPM</td><td>${number(r.accuracy)}%</td><td>${duration(r.durationMs)}</td></tr>`;
    })
    .join("");
}
function speedTrend(records, chosen) {
  const tests = records.filter(
    (r) => r.mode === "timed" && Number.isFinite(r.wpm),
  );
  if (!tests.length) return "";
  const durations = [...new Map(tests.map((r) => [r.id, r.title])).entries()];
  const exercise = durations.some(([id]) => id === chosen)
    ? chosen
    : tests[0].id;
  const runs = tests
    .filter((r) => r.id === exercise)
    .slice(0, 10)
    .reverse();
  const max = Math.max(1, ...runs.map((r) => r.wpm));
  const bars = runs
    .map(
      (r) =>
        `<li><b>${number(r.wpm)}</b><div><i style="height:${(r.wpm / max) * 100}%"></i></div><small>${dateLabel(new Date(r.endedAt), { month: "numeric", day: "numeric" })}</small></li>`,
    )
    .join("");
  const options = durations
    .map(
      ([id, title]) =>
        `<option value="${esc(id)}" ${id === exercise ? "selected" : ""}>${esc(title)}</option>`,
    )
    .join("");
  return `<section class="paper-panel trend-panel"><div class="section-heading"><h2>${tr("Speed test trend", "入力速度の推移")}</h2><label class="filter">${tr("Benchmark", "テスト")}<select id="benchmark-filter">${options}</select></label></div><p>${tr("WPM across your last ten runs of the selected test, oldest first.", "選んだテストの最近10回分のWPMを、左から古い順に表示します。")}</p><ul class="bar-chart">${bars}</ul></section>`;
}
export function progressView(records, filter = "all", limit = 15, benchmark) {
  const selected = records.filter((r) => filter === "all" || r.mode === filter);
  const attempts = selected.reduce((v, r) => v + r.attempts, 0),
    correct = selected.reduce((v, r) => v + r.correct, 0),
    time = selected.reduce((v, r) => v + r.durationMs, 0);
  const dates = Array.from({ length: 7 }, (_, i) =>
    shiftDate(new Date(), i - 6),
  );
  const activity = summarize(selected).days,
    keys = missedKeys(selected);
  const max = Math.max(1, ...dates.map((d) => activity.get(localDay(d)) || 0));
  const chart = dates
    .map((d) => {
      const count = activity.get(localDay(d)) || 0,
        label = dateLabel(d, { weekday: "short" });
      return `<li aria-label="${label}, ${sessionCount(count)}"><span>${count}</span><div><i style="height:${(count / max) * 100}%"></i></div><small>${label}</small></li>`;
    })
    .join("");
  const headers = [
    tr("Exercise", "練習"),
    tr("Date", "日付"),
    tr("Speed", "速度"),
    tr("Accuracy", "正確さ"),
    tr("Active time", "練習時間"),
  ];
  const empty = records.length
    ? tr(
        "No sessions for this practice type.",
        "このモードの練習記録はありません。",
      )
    : tr(
        "Finish an exercise to see your first result here.",
        "練習を終えると、ここに記録が表示されます。",
      );
  return `<div class="page-intro"><div><h1>${tr("Your progress", "練習記録")}</h1><p>${tr("Review your sessions and the keys you missed.", "これまでの練習と、打ち間違えたキーを確認しよう。")}</p></div><label class="filter">${tr("Practice type", "練習モード")} <select id="mode-filter"><option value="all">${tr("All practice", "すべて")}</option>${Object.keys(
    modeNames,
  )
    .map(
      (v) =>
        '<option value="' +
        v +
        '" ' +
        (v === filter ? "selected" : "") +
        ">" +
        modeName(v) +
        "</option>",
    )
    .join("")}</select></label></div>
    <div class="progress-stats"><div><small>${tr("Sessions", "練習回数")}</small><strong>${selected.length}</strong></div><div><small>${tr("Attempt accuracy", "すべての入力の正確さ")}</small><strong>${attempts ? number((correct / attempts) * 100) + "%" : "—"}</strong></div><div><small>${tr("Active practice", "合計練習時間")}</small><strong>${duration(time)}</strong></div></div>
    <div class="progress-grid"><section class="paper-panel"><h2>${tr("Last seven days", "最近7日間")}</h2><ul class="bar-chart">${chart}</ul></section><section class="paper-panel"><h2>${tr("Most missed keys", "よく間違えるキー")}</h2>${keyList(keys)}${keys.length ? '<button class="text-action" data-action="review">' + tr("Start mistake review", "苦手キーを復習する") + " " + icon("arrow") + "</button>" : ""}</section></div>
    ${speedTrend(selected, benchmark)}
    <section class="paper-panel history-panel"><h2>${tr("Session history", "練習の履歴")}</h2>${selected.length ? `<div class="table-scroll"><table><thead><tr>${headers.map((h) => "<th>" + h + "</th>").join("")}</tr></thead><tbody>${tableRows(selected.slice(0, limit))}</tbody></table></div>${selected.length > limit ? '<button class="secondary" data-action="more">' + tr("Show more sessions", "続きを表示") + "</button>" : ""}` : "<p>" + empty + '</p><a class="text-action" href="#/studio">' + tr("Go to studio", "スタジオへ") + " " + icon("arrow") + "</a>"}</section>`;
}
