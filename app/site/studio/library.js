import { isJapanese, tr } from "./locale.js";
import { buildExercise, foundations } from "./catalog.js";
export { buildExercise };

const courseUrl = (slug) =>
  new URL("../content/" + slug + "/content.json", import.meta.url).href;
const builtin = [
  {
    id: "jhs1_typing_500",
    get title() {
      return tr("500 English sentences", "中1英語 500文タイピング");
    },
    url: courseUrl("jhs1_typing_500"),
  },
  {
    id: "foundations",
    get title() {
      return tr("Keyboard foundations", "キーボードの基礎");
    },
    url: null,
  },
];

const foundationCourse = {
  id: "foundations",
  get title() {
    return tr("Keyboard foundations", "キーボードの基礎");
  },
  units: [
    {
      id: "keyboard",
      get label() {
        return tr("Keyboard foundations", "キーボードの基礎");
      },
      parts: foundations,
    },
  ],
};

const activeKey = "entyping.studio.librarySource";
const registryKey = "entyping.sources";
const classicActiveKey = "entyping.activeSourceId";
// A learner returning from practice can continue at the same row and search.
let returnToLesson;

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function readJson(key, fallback) {
  try {
    return JSON.parse(read(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function remember(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Keep this visit usable without storage. */
  }
}

function registeredSources() {
  const sources = readJson(registryKey, []);
  return Array.isArray(sources)
    ? sources.filter((s) => typeof s?.url === "string")
    : [];
}

// Keep the source IDs used by the original app for same-origin saved progress.
export function sourceId(url) {
  let hash = 0;
  for (const char of url) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return "source_" + Math.abs(hash).toString(36);
}

function httpUrl(value, base) {
  const url = new URL(value, base);
  if (!["http:", "https:"].includes(url.protocol))
    throw new Error(
      tr(
        "Use an http or https URL.",
        "http または https のURLを指定してください。",
      ),
    );
  return url.href;
}

function catalogSources() {
  const list = new Map(builtin.map((source) => [source.url, source]));
  const legacyUrl = read("entyping.datasetUrl");
  const saved = registeredSources();
  if (legacyUrl) saved.push({ url: legacyUrl });
  for (const entry of saved) {
    try {
      const url = httpUrl(entry.url, globalThis.location?.href);
      if (!list.has(url))
        list.set(url, {
          url,
          id: sourceId(url),
          contentId: entry.contentId,
          title: entry.title || url,
          custom: true,
        });
    } catch {
      /* Ignore obsolete or malformed entries. */
    }
  }
  return [...list.values()];
}

function string(value) {
  return typeof value === "string" ? value.trim() : "";
}

function groupRows(rows, label, mapRow) {
  const group = label === "Unit" ? "ユニット" : "パート";
  if (!Array.isArray(rows))
    throw new Error(
      tr("Missing " + label + " list.", group + "の一覧がありません。"),
    );
  const seen = new Set();
  return rows.map((row, index) => {
    if (!row || typeof row !== "object")
      throw new Error(
        tr(
          "Invalid " + label + " entry.",
          group + "の形式が正しくありません。",
        ),
      );
    const id = String(row.id ?? row.label ?? index + 1);
    if (seen.has(id))
      throw new Error(
        tr(
          "Duplicate " + label + " ID: " + id,
          group + "のIDが重複しています：" + id,
        ),
      );
    seen.add(id);
    return {
      id,
      label: string(row.label) || tr(label, group) + " " + (index + 1),
      subtitle: string(row.subtitle),
      ...mapRow(row),
    };
  });
}

export function parseCourse(data, finalUrl) {
  if (!string(data?.content?.id))
    throw new Error(
      tr(
        "The JSON needs a content.id.",
        "教材のJSONに content.id がありません。",
      ),
    );
  const units = groupRows(data.units, "Unit", (unit) => ({
    parts: groupRows(unit.parts, "Part", (part) => {
      if (!Array.isArray(part.items))
        throw new Error(
          tr(
            "Missing item list in " + (part.label || "a part") + ".",
            (part.label || "パート") + "の問題一覧がありません。",
          ),
        );
      const items = part.items.map((item, index) => {
        const text = string(item?.text).replace(/\s+/gu, " ");
        if (!text)
          throw new Error(
            tr(
              "Missing text in " +
                (part.label || "a part") +
                ", item " +
                (index + 1) +
                ".",
              (part.label || "パート") +
                "の" +
                (index + 1) +
                "問目に英文がありません。",
            ),
          );
        let audio_url;
        if (item.audio_url != null && item.audio_url !== "") {
          if (typeof item.audio_url !== "string")
            throw new Error(
              tr(
                "An audio URL must be text.",
                "音声ファイルのURLは文字列で指定してください。",
              ),
            );
          audio_url = httpUrl(item.audio_url, finalUrl);
        }
        return {
          text,
          ja: string(item.ja),
          study_note: string(item.study_note),
          audio_url,
        };
      });
      return { items };
    }).filter((part) => part.items.length),
  })).filter((unit) => unit.parts.length);
  if (!units.length)
    throw new Error(
      tr(
        "This course has no practice items.",
        "この教材には練習できる問題がありません。",
      ),
    );
  return {
    id: data.content.id,
    title: string(data.content.title) || data.content.id,
    units,
  };
}

async function loadCourse(source, signal) {
  if (!source.url) return foundationCourse;
  const response = await fetch(source.url, { signal });
  if (!response.ok)
    throw new Error(
      tr(
        "The server returned HTTP " + response.status + ".",
        "サーバーの応答コードは HTTP " + response.status + " です。",
      ),
    );
  return parseCourse(await response.json(), response.url || source.url);
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function button(label, className, click) {
  const node = element("button", className, label);
  node.type = "button";
  node.addEventListener("click", click);
  return node;
}

function plural(n, noun) {
  if (isJapanese()) {
    if (noun === "matching lesson") return "該当するレッスン：" + n + "件";
    return n + { unit: "ユニット", lesson: "レッスン", prompt: "問" }[noun];
  }
  return n + " " + noun + (n === 1 ? "" : "s");
}

function counts(course) {
  const parts = course.units.flatMap((unit) => unit.parts);
  return {
    unitCount: course.units.length,
    partCount: parts.length,
    itemCount: parts.reduce((n, part) => n + part.items.length, 0),
  };
}

function lessonId(source, unit, part) {
  if (!source.url) return part.id;
  const scope = builtin.some((entry) => entry.id === source.id)
    ? source.id
    : sourceId(source.url);
  return [scope, unit.id, part.id].map(encodeURIComponent).join("/");
}

export function lessonConfig(source, course, unit, part, mode = "lesson") {
  const sequence = course.units.flatMap((unit) =>
    unit.parts.map((part) => ({ unit, part })),
  );
  const index = sequence.findIndex(
    (entry) => entry.unit.id === unit.id && entry.part.id === part.id,
  );
  const following = sequence
    .slice(index + 1)
    .find(
      (entry) =>
        mode !== "dictation" ||
        entry.part.items.every((item) => item.audio_url),
    );
  return {
    id: lessonId(source, unit, part),
    title: part.label,
    mode: source.url ? mode : "drill",
    sourceId: source.id,
    sourceUrl: source.custom ? source.url : undefined,
    unitId: unit.id,
    partId: part.id,
    items: part.items,
    next: following
      ? () => lessonConfig(source, course, following.unit, following.part, mode)
      : undefined,
  };
}

/** Rebuild the continuation of a completed session from its saved source and part identity. */
export async function restoreNext(config, { signal } = {}) {
  if (!config || !["drill", "lesson", "dictation"].includes(config.mode))
    return null;
  if (config.next) return config.next();
  if (config.mode === "drill" && !config.sourceId) {
    const level = foundations.findIndex((stage) => stage.id === config.id);
    if (level < 0 || level + 1 === foundations.length) return null;
    return buildExercise("drill", [], { level: level + 1 });
  }
  if (!config.unitId || !config.partId) return null;
  const sources = catalogSources();
  let source = sources.find((entry) => entry.id === config.sourceId);
  if (config.sourceUrl) {
    // The saved URL still identifies the course if its registry entry was later removed.
    const url = httpUrl(config.sourceUrl);
    if (sourceId(url) !== config.sourceId) return null;
    source = { id: config.sourceId, url, custom: true };
  }
  if (!source) return null;
  const course = await loadCourse(source, signal);
  const unit = course.units.find((entry) => entry.id === config.unitId);
  const part = unit?.parts.find((entry) => entry.id === config.partId);
  if (!part) return null;
  return lessonConfig(source, course, unit, part, config.mode).next?.() ?? null;
}

function addBest(scores, category, accuracy) {
  if (Number.isFinite(accuracy) && accuracy >= 0 && accuracy <= 100)
    scores[category] = Math.max(scores[category] ?? 0, accuracy);
}

export function courseProgress(history, classic = {}) {
  const results = new Map();
  for (const result of history) {
    if (
      result.completedItems !== result.totalItems ||
      !(result.completedItems > 0)
    )
      continue;
    if (!["lesson", "dictation", "drill"].includes(result.mode)) continue;
    const scores = results.get(result.id) ?? {};
    let category = "copy";
    if (result.mode === "dictation") {
      category = "dictation";
      if (result.revealedItems === 0) category = "hidden";
      if (result.revealedItems > 0) category = "revealed";
    }
    addBest(scores, category, result.accuracy);
    results.set(result.id, scores);
  }
  return (source, course, unit, part) => {
    const scores = { ...results.get(lessonId(source, unit, part)) };
    if (source.url) {
      const oldStudioId = [sourceId(source.url), unit.id, part.id]
        .map(encodeURIComponent)
        .join("/");
      for (const [category, accuracy] of Object.entries(
        results.get(oldStudioId) ?? {},
      ))
        addBest(scores, category, accuracy);
      const scoped = classic[sourceId(source.url)] ?? classic[course.id];
      const old = scoped?.[[unit.id, part.id].join("/")];
      addBest(scores, "copy", old?.bestAccuracy);
    }
    return scores;
  };
}

function scoreLabels(scores) {
  const labels = {
    copy: tr("Copy", "タイピング練習"),
    hidden: tr("Dictation without reveals", "聞き取り（英文表示なし）"),
    revealed: tr("Dictation with reveals", "聞き取り（英文表示あり）"),
    dictation: tr("Dictation", "聞き取り"),
  };
  return Object.entries(labels)
    .filter(([category]) => category in scores)
    .map(
      ([category, label]) =>
        label + tr(": Best ", "：最高正確率 ") + scores[category] + "%",
    );
}

/** Mount a keyboard-accessible, source-aware course browser. */
export function mountLibrary(
  root,
  { onStart, history = [], initialSource, initialUnit, initialPart } = {},
) {
  let sources = catalogSources();
  let source;
  let course;
  let request;
  let alive = true;
  let loading = false;
  const openUnits = new Set();
  let focusLesson;
  const progress = courseProgress(
    history,
    readJson("entyping.partProgress", {}),
  );
  const page = element("section", "lesson-library");
  const header = element("header", "lib-header");
  const title = element("h1", "", tr("Lesson library", "教材ライブラリ"));
  const intro = element(
    "p",
    "",
    tr(
      "Practice a keyboard skill or work through an English course with Japanese notes and recorded audio.",
      "キーの位置を練習したり、日本語の解説と音声で英文を学んだりできます。",
    ),
  );
  header.append(title, intro);
  const controls = element("div", "lib-controls");
  const pickerLabel = element("label", "lib-field");
  const picker = element("select", "lib-select");
  pickerLabel.append(element("span", "", tr("Course", "教材")), picker);
  const searchLabel = element("label", "lib-field");
  const search = element("input", "lib-search");
  search.type = "search";
  search.placeholder = tr("Search lessons", "例：school、学校");
  searchLabel.append(
    element("span", "", tr("Find a lesson", "レッスンを検索")),
    search,
  );
  const sourceToggle = button(
    tr("Manage sources", "教材の管理"),
    "lib-button",
    () => {
      manager.hidden = !manager.hidden;
      sourceToggle.setAttribute("aria-expanded", String(!manager.hidden));
      if (!manager.hidden) urlInput.focus();
    },
  );
  sourceToggle.setAttribute("aria-expanded", "false");
  sourceToggle.setAttribute("aria-controls", "lib-manager");
  controls.append(pickerLabel, searchLabel, sourceToggle);

  const manager = element("div", "lib-manager");
  manager.id = "lib-manager";
  manager.hidden = true;
  const form = element("form", "lib-add-form");
  const addLabel = element("label", "lib-field");
  const urlInput = element("input", "lib-url");
  urlInput.type = "text";
  urlInput.inputMode = "url";
  urlInput.placeholder = "https://example.org/course/content.json";
  urlInput.required = true;
  addLabel.append(
    element("span", "", tr("Course JSON URL", "教材JSONのURL")),
    urlInput,
  );
  const add = element(
    "button",
    "lib-button lib-primary",
    tr("Load course", "教材を読み込む"),
  );
  add.type = "submit";
  form.append(addLabel, add);
  const savedList = element("ul", "lib-sources");
  manager.append(form, savedList);
  const info = element("p", "lib-status");
  info.setAttribute("role", "status");
  const retry = button(
    tr("Retry loading", "もう一度読み込む"),
    "lib-button",
    () => load(source, !sources.some((s) => s.url === source.url)),
  );
  retry.hidden = true;
  const list = element("div", "lib-list");
  page.append(header, controls, manager, info, retry, list);
  root.replaceChildren(page);

  function startPart(unit, part, mode) {
    returnToLesson = {
      source: source.url || source.id,
      unit: unit.id,
      part: part.id,
      mode,
      query: search.value,
    };
    onStart(lessonConfig(source, course, unit, part, mode));
  }

  function renderSources() {
    picker.replaceChildren();
    savedList.replaceChildren();
    for (const entry of sources) {
      const opt = element("option", "", entry.title);
      opt.value = entry.url || entry.id;
      picker.append(opt);
      if (!entry.custom) continue;
      const li = element("li", "");
      const text = element("div");
      text.append(
        element("strong", "", entry.title),
        element("small", "", entry.url),
      );
      const forget = button(
        tr("Forget source", "一覧から外す"),
        "lib-text-button",
        () => {
          sources = sources.filter((s) => s !== entry);
          remember(
            registryKey,
            JSON.stringify(
              registeredSources().filter((s) => s.url !== entry.url),
            ),
          );
          if (read("entyping.datasetUrl") === entry.url)
            remember("entyping.datasetUrl", "");
          renderSources();
          if (source?.url === entry.url) load(sources[0]);
          else if (source) picker.value = source.url || source.id;
          urlInput.focus();
        },
      );
      forget.setAttribute(
        "aria-label",
        tr("Forget source " + entry.title, entry.title + "を一覧から外す"),
      );
      li.append(text, forget);
      savedList.append(li);
    }
    if (source) picker.value = source.url || source.id;
  }

  function renderList() {
    list.replaceChildren();
    if (!course || loading) return;
    const query = search.value.trim().toLocaleLowerCase();
    const { unitCount, partCount, itemCount } = counts(course);
    let shown = 0;
    for (const unit of course.units) {
      const all =
        !query ||
        (unit.label + " " + unit.subtitle).toLocaleLowerCase().includes(query);
      const parts = all
        ? unit.parts
        : unit.parts.filter(
            (part) =>
              (part.label + " " + part.subtitle)
                .toLocaleLowerCase()
                .includes(query) ||
              part.items.some((item) =>
                (item.text + " " + (item.ja || ""))
                  .toLocaleLowerCase()
                  .includes(query),
              ),
          );
      if (!parts.length) continue;
      shown += parts.length;
      const details = element("details", "lib-unit");
      details.open = !!query || openUnits.has(unit.id);
      const summary = element("summary", "lib-unit-heading");
      const label = element("span", "", unit.label);
      if (unit.subtitle) label.append(element("small", "", unit.subtitle));
      const count = element(
        "span",
        "lib-count",
        plural(parts.length, "lesson"),
      );
      summary.append(label, count);
      details.append(summary);
      // Only render the open unit's practice controls.
      function showParts() {
        if (!details.open || details.children.length > 1) return;
        for (const part of parts) {
          const row = element("div", "lib-part");
          const copy = element("div", "lib-part-copy");
          const name = element("h2", "", part.label);
          const meta = [
            plural(part.items.length, "prompt"),
            ...scoreLabels(progress(source, course, unit, part)),
          ];
          if (part.subtitle && part.subtitle !== part.label)
            copy.append(name, element("small", "", part.subtitle));
          else copy.append(name);
          copy.append(element("span", "lib-part-meta", meta.join(" · ")));
          const actions = element("div", "lib-actions");
          if (source.url && part.items.every((item) => item.audio_url)) {
            const listen = button(
              tr("Dictation", "聞き取り"),
              "lib-button",
              () => startPart(unit, part, "dictation"),
            );
            listen.setAttribute(
              "aria-label",
              tr("Dictation: ", "聞き取り：") + part.label,
            );
            actions.append(listen);
          }
          const practice = button(
            tr("Practice", "タイピング練習"),
            "lib-button lib-practice",
            () => startPart(unit, part, "lesson"),
          );
          practice.setAttribute(
            "aria-label",
            tr("Practice: ", "タイピング練習：") + part.label,
          );
          if (focusLesson?.part === part.id && focusLesson.unit === unit.id) {
            row.classList.add("lib-selected-part");
            const resume =
              focusLesson.mode === "dictation"
                ? actions.firstElementChild || practice
                : practice;
            focusLesson = null;
            requestAnimationFrame(() => {
              if (alive && resume.isConnected) resume.focus();
            });
          }
          actions.append(practice);
          row.append(copy, actions);
          details.append(row);
        }
      }
      details.addEventListener("toggle", () => {
        if (!details.isConnected) return;
        if (!query) {
          if (details.open) openUnits.add(unit.id);
          else openUnits.delete(unit.id);
          remember(
            "entyping.studio.open." + source.id,
            JSON.stringify([...openUnits]),
          );
        }
        showParts();
      });
      showParts();
      list.append(details);
    }
    info.textContent = query
      ? plural(shown, "matching lesson")
      : [
          plural(unitCount, "unit"),
          plural(partCount, "lesson"),
          plural(itemCount, "prompt"),
        ].join(" · ");
    if (!shown)
      list.append(
        element(
          "p",
          "lib-empty",
          tr(
            "No lessons match this search. Try a unit name, an English word, or a Japanese meaning.",
            "一致するレッスンがありません。ユニット名、英単語、日本語の意味で検索できます。",
          ),
        ),
      );
  }

  async function load(entry, adding = false) {
    request?.abort();
    const controller = new AbortController();
    request = controller;
    loading = true;
    source = entry;
    course = null;
    search.value = "";
    search.disabled = true;
    info.textContent = tr("Loading course…", "教材を読み込んでいます…");
    list.replaceChildren();
    retry.hidden = true;
    try {
      const next = await loadCourse(entry, controller.signal);
      if (!alive || controller.signal.aborted) return;
      course = next;
      if (adding || entry.custom) {
        const record = {
          id: sourceId(entry.url),
          url: entry.url,
          contentId: next.id,
          title: next.title,
          ...counts(next),
          lastLoadedAt: new Date().toISOString(),
        };
        const saved = registeredSources().filter((s) => s.url !== entry.url);
        remember(registryKey, JSON.stringify([...saved, record]));
        if (entry.custom) entry.title = next.title;
        if (!sources.some((s) => s.url === entry.url)) sources.push(entry);
      }
      renderSources();
      if (adding) {
        urlInput.value = "";
        manager.hidden = true;
        sourceToggle.setAttribute("aria-expanded", "false");
        picker.focus();
      }
      remember(activeKey, entry.url || entry.id);
      // A built-in course need not be added to the classic registry just by browsing it.
      if (entry.custom) remember(classicActiveKey, sourceId(entry.url));
      openUnits.clear();
      const saved = readJson("entyping.studio.open." + entry.id, null);
      const classic = readJson("entyping.openUnits", {})?.[next.id];
      const opened = Array.isArray(saved)
        ? saved
        : Array.isArray(classic)
          ? classic
          : [next.units[0].id];
      opened.forEach((id) => openUnits.add(id));
      if (initialUnit) openUnits.add(initialUnit);
      const returningHere =
        returnToLesson?.source === (entry.url || entry.id) &&
        (!initialPart ||
          (returnToLesson.part === initialPart &&
            returnToLesson.unit === initialUnit));
      if (returningHere) {
        focusLesson = returnToLesson;
        search.value = returnToLesson.query;
        openUnits.add(returnToLesson.unit);
      } else if (initialPart && initialUnit) {
        focusLesson = { part: initialPart, unit: initialUnit };
      }
      initialPart = null;
      returnToLesson = null;
      search.disabled = false;
      loading = false;
      renderList();
    } catch (error) {
      if (!alive || controller.signal.aborted) return;
      loading = false;
      let detail = error.message;
      if (error instanceof TypeError)
        detail = tr(
          "Check the URL, connection, and whether the source allows access from this site.",
          "URLと接続状況、配信元がこのサイトからの読み込みを許可しているかを確認してください。",
        );
      if (error instanceof SyntaxError)
        detail = tr(
          "The response was not valid JSON.",
          "応答をJSONとして読み取れませんでした。",
        );
      info.textContent =
        tr("Could not open this course. ", "教材を開けませんでした。") + detail;
      retry.hidden = false;
      // Keep an unsaved failed URL available for editing and retrying.
      if (adding && !sources.some((s) => s.url === entry.url)) {
        renderSources();
        const pending = element(
          "option",
          "",
          tr("Course could not load", "教材の読み込みに失敗"),
        );
        pending.value = entry.url;
        picker.append(pending);
        picker.value = entry.url;
        manager.hidden = false;
        urlInput.value = entry.url;
        sourceToggle.setAttribute("aria-expanded", "true");
      }
    }
  }

  picker.addEventListener("change", () => {
    const entry = sources.find((s) => (s.url || s.id) === picker.value);
    if (entry) load(entry);
  });
  search.addEventListener("input", renderList);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    try {
      const url = httpUrl(urlInput.value.trim(), window.location.href);
      const entry = sources.find((s) => s.url === url) || {
        url,
        id: sourceId(url),
        title: url,
        custom: true,
      };
      load(entry, true);
    } catch {
      info.textContent = tr(
        "Enter a valid http or https dataset URL.",
        "http または https で始まる教材のURLを入力してください。",
      );
      urlInput.focus();
    }
  });
  renderSources();
  const desired = initialSource || read(activeKey) || read(classicActiveKey);
  const first =
    desired &&
    sources.find(
      (s) =>
        s.id === desired ||
        s.contentId === desired ||
        s.url === desired ||
        (s.url && sourceId(s.url) === desired),
    );
  let starting = first ?? sources[0];
  if (!first && /^https?:\/\//i.test(initialSource ?? "")) {
    try {
      const url = httpUrl(initialSource, window.location.href);
      starting = { url, id: sourceId(url), title: url, custom: true };
    } catch {
      /* Use the built-in collection if a saved route is malformed. */
    }
  }
  load(starting, starting.custom && !first);
  return () => {
    alive = false;
    request?.abort();
  };
}
