const LEGACY_STORAGE_KEY = "entyping.datasetUrl";
const SOURCE_REGISTRY_STORAGE_KEY = "entyping.sources";
const ACTIVE_SOURCE_STORAGE_KEY = "entyping.activeSourceId";
const OPEN_UNITS_STORAGE_KEY = "entyping.openUnits";
const PART_PROGRESS_STORAGE_KEY = "entyping.partProgress";
const LOCAL_DATASET_PATH = "./content/jhs1_typing_500/content.json";
const UNIT_THEMES = [
  { accent: "#3478f6", soft: "rgba(52, 120, 246, 0.12)", border: "rgba(52, 120, 246, 0.34)" },
  { accent: "#37a354", soft: "rgba(55, 163, 84, 0.12)", border: "rgba(55, 163, 84, 0.34)" },
  { accent: "#f29a22", soft: "rgba(242, 154, 34, 0.14)", border: "rgba(242, 154, 34, 0.36)" },
  { accent: "#8f55e8", soft: "rgba(143, 85, 232, 0.13)", border: "rgba(143, 85, 232, 0.34)" },
  { accent: "#13a0a5", soft: "rgba(19, 160, 165, 0.13)", border: "rgba(19, 160, 165, 0.34)" },
  { accent: "#e65b8b", soft: "rgba(230, 91, 139, 0.12)", border: "rgba(230, 91, 139, 0.34)" },
];

const datasetForm = document.querySelector("#dataset-form");
const datasetUrlInput = document.querySelector("#dataset-url");
const datasetStatus = document.querySelector("#dataset-status");
const sourceSelect = document.querySelector("#source-select");
const sourceList = document.querySelector("#source-list");
const openSettingsButton = document.querySelector("#open-settings");
const settingsOverlay = document.querySelector("#settings-overlay");
const closeSettingsButton = document.querySelector("#close-settings");
const requestSaveResetButton = document.querySelector("#request-save-reset");
const contentConfirmation = document.querySelector("#content-confirmation");
const contentConfirmTitle = document.querySelector("#content-confirm-title");
const contentConfirmMessage = document.querySelector("#content-confirm-message");
const contentConfirmAction = document.querySelector("#content-confirm-action");
const contentConfirmSecondaryAction = document.querySelector("#content-confirm-secondary-action");
const contentConfirmCancel = document.querySelector("#content-confirm-cancel");
const saveConfirmation = document.querySelector("#save-confirmation");
const saveConfirmTitle = document.querySelector("#save-confirm-title");
const saveConfirmMessage = document.querySelector("#save-confirm-message");
const saveConfirmAction = document.querySelector("#save-confirm-action");
const saveConfirmCancel = document.querySelector("#save-confirm-cancel");
const contentsSummary = document.querySelector("#contents-summary");
const contentsList = document.querySelector("#contents-list");
const selectedPart = document.querySelector("#selected-part");
const selectedPartLabel = document.querySelector("#selected-part-label");
const hero = document.querySelector(".hero");
const contentsHeader = document.querySelector(".contents-header");
const practiceScreen = document.querySelector("#practice-screen");
const backToContentsButton = document.querySelector("#back-to-contents");
const practiceContext = document.querySelector("#practice-context");
const practiceTitle = document.querySelector("#practice-title");
const practiceProgressText = document.querySelector("#practice-progress-text");
const practiceProgressBar = document.querySelector("#practice-progress-bar");
const playAudioButton = document.querySelector("#play-audio");
const typingCard = document.querySelector(".typing-card");
const targetText = document.querySelector("#target-text");
const typingInput = document.querySelector("#typing-input");
const typingFeedback = document.querySelector("#typing-feedback");
const mistakeCount = document.querySelector("#mistake-count");
const accuracyValue = document.querySelector("#accuracy-value");
const translationText = document.querySelector("#translation-text");
const studyNoteText = document.querySelector("#study-note-text");
const previousItemButton = document.querySelector("#prev-item");
const nextItemButton = document.querySelector("#next-item");
const completionOverlay = document.querySelector("#completion-overlay");
const completionTitle = document.querySelector("#completion-title");
const completionSummary = document.querySelector("#completion-summary");
const completionItems = document.querySelector("#completion-items");
const completionMistakes = document.querySelector("#completion-mistakes");
const completionAccuracy = document.querySelector("#completion-accuracy");
const nextPartButton = document.querySelector("#next-part");
const retryPartButton = document.querySelector("#retry-part");
const completionBackButton = document.querySelector("#completion-back");

let activeDatasetUrl = "";
let activeDataset = null;
let activeSource = null;
let activeAudio = null;
let practiceSession = null;
let mistakeFlashTimer = null;
let settingsReturnFocus = null;
let pendingSettingsConfirmation = null;
let settingsConfirmationReturnFocus = null;
const SETTINGS_CONFIRMATION_SLOTS = {
  content: {
    box: contentConfirmation,
    title: contentConfirmTitle,
    message: contentConfirmMessage,
    action: contentConfirmAction,
    secondaryAction: contentConfirmSecondaryAction,
    cancel: contentConfirmCancel,
  },
  save: {
    box: saveConfirmation,
    title: saveConfirmTitle,
    message: saveConfirmMessage,
    action: saveConfirmAction,
    cancel: saveConfirmCancel,
  },
};

function isLocalDevelopmentHost() {
  return ["localhost", "127.0.0.1"].includes(window.location.hostname);
}

function getDefaultDatasetUrl() {
  return new URL(LOCAL_DATASET_PATH, window.location.href).toString();
}

function setStatus(message, state) {
  if (!datasetStatus) {
    return;
  }
  datasetStatus.textContent = message;
  datasetStatus.dataset.state = state;
}

function createSourceId(url) {
  let hash = 0;
  for (const char of url) {
    hash = (hash * 31 + char.charCodeAt(0)) | 0;
  }
  return `source_${Math.abs(hash).toString(36)}`;
}

function normalizeDatasetUrl(datasetUrl) {
  return new URL(datasetUrl, window.location.href).toString();
}

function loadSources() {
  const raw = window.localStorage.getItem(SOURCE_REGISTRY_STORAGE_KEY);
  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(
      (source) =>
        source &&
        typeof source === "object" &&
        typeof source.id === "string" &&
        typeof source.url === "string"
    );
  } catch {
    return [];
  }
}

function saveSources(sources) {
  window.localStorage.setItem(SOURCE_REGISTRY_STORAGE_KEY, JSON.stringify(sources));
}

function loadActiveSourceId() {
  return window.localStorage.getItem(ACTIVE_SOURCE_STORAGE_KEY);
}

function saveActiveSourceId(sourceId) {
  window.localStorage.setItem(ACTIVE_SOURCE_STORAGE_KEY, sourceId);
}

function clearActiveSourceId() {
  window.localStorage.removeItem(ACTIVE_SOURCE_STORAGE_KEY);
}

function loadLegacyDatasetUrl() {
  return window.localStorage.getItem(LEGACY_STORAGE_KEY);
}

function clearLegacyDatasetUrl() {
  window.localStorage.removeItem(LEGACY_STORAGE_KEY);
}

function makeSourceFromUrl(url, data = null) {
  const normalizedUrl = normalizeDatasetUrl(url);
  const { units, partCount, itemCount } = data ? getDatasetCounts(data) : {};
  return {
    id: createSourceId(normalizedUrl),
    url: normalizedUrl,
    contentId: data?.content?.id ?? null,
    title: data?.content?.title ?? normalizedUrl,
    unitCount: units?.length ?? null,
    partCount: partCount ?? null,
    itemCount: itemCount ?? null,
    lastLoadedAt: data ? new Date().toISOString() : null,
  };
}

function upsertSource(source) {
  const sources = loadSources();
  const existingIndex = sources.findIndex(
    (candidate) => candidate.id === source.id || candidate.url === source.url
  );
  if (existingIndex >= 0) {
    sources[existingIndex] = { ...sources[existingIndex], ...source };
  } else {
    sources.push(source);
  }
  saveSources(sources);
  return source;
}

function removeSource(sourceId) {
  const sources = loadSources().filter((source) => source.id !== sourceId);
  saveSources(sources);
  if (loadActiveSourceId() === sourceId) {
    const [nextSource] = sources;
    if (nextSource) {
      saveActiveSourceId(nextSource.id);
    } else {
      clearActiveSourceId();
    }
  }
  return sources;
}

function getSourceById(sourceId) {
  return loadSources().find((source) => source.id === sourceId) ?? null;
}

function getActiveSaveScopeId() {
  return activeSource?.id ?? activeDataset?.content?.id ?? "";
}

function clearSaveData(scopeId = null) {
  if (!scopeId) {
    window.localStorage.removeItem(PART_PROGRESS_STORAGE_KEY);
    return;
  }

  const progressByContent = loadPartProgressByContent();
  delete progressByContent[scopeId];
  window.localStorage.setItem(PART_PROGRESS_STORAGE_KEY, JSON.stringify(progressByContent));
}

function loadOpenUnitsByContent() {
  const raw = window.localStorage.getItem(OPEN_UNITS_STORAGE_KEY);
  if (!raw) {
    return {};
  }

  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function loadOpenUnitIds(contentId) {
  const saved = loadOpenUnitsByContent()[contentId];
  return Array.isArray(saved) ? saved.filter((id) => typeof id === "string") : null;
}

function saveOpenUnitIds(contentId, openUnitIds) {
  const saved = loadOpenUnitsByContent();
  saved[contentId] = [...openUnitIds];
  window.localStorage.setItem(OPEN_UNITS_STORAGE_KEY, JSON.stringify(saved));
}

function loadPartProgressByContent() {
  const raw = window.localStorage.getItem(PART_PROGRESS_STORAGE_KEY);
  if (!raw) {
    return {};
  }

  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function savePartProgressByContent(progressByContent) {
  window.localStorage.setItem(PART_PROGRESS_STORAGE_KEY, JSON.stringify(progressByContent));
}

function getOpenUnitIdsFromDom() {
  if (!contentsList) {
    return [];
  }
  return [...contentsList.querySelectorAll(".unit-card[open]")]
    .map((details) => details.dataset.unitId)
    .filter(Boolean);
}

function getPartItemCount(part) {
  return Array.isArray(part.items) ? part.items.length : 0;
}

function getRouteId(entity) {
  return entity?.id ?? null;
}

function encodeRoutePart(value) {
  return encodeURIComponent(value);
}

function getContentsHash() {
  return "#/";
}

function getPracticeHash(unit, part) {
  const unitId = getRouteId(unit);
  const partId = getRouteId(part);
  if (!unitId || !partId) {
    return null;
  }
  return `#/practice/${encodeRoutePart(unitId)}/${encodeRoutePart(partId)}`;
}

function parseRoute() {
  const hash = window.location.hash || getContentsHash();
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  if (!parts.length) {
    return { name: "contents" };
  }
  if (parts[0] === "practice" && parts.length >= 3) {
    return {
      name: "practice",
      unitId: decodeURIComponent(parts[1]),
      partId: decodeURIComponent(parts[2]),
    };
  }
  return { name: "contents" };
}

function getDatasetCounts(data) {
  const units = Array.isArray(data.units) ? data.units : [];
  const partCount = units.reduce((count, unit) => count + (unit.parts?.length ?? 0), 0);
  const itemCount = units.reduce(
    (count, unit) =>
      count +
      (unit.parts ?? []).reduce(
        (partTotal, part) => partTotal + getPartItemCount(part),
        0
      ),
    0
  );
  return { units, partCount, itemCount };
}

function getFirstItem(data) {
  const firstUnit = data.units?.[0];
  const firstPart = firstUnit?.parts?.[0];
  const firstItem = firstPart?.items?.[0];
  return { firstUnit, firstPart, firstItem };
}

function validateDataset(data) {
  if (!data || typeof data !== "object") {
    throw new Error("Response was not a JSON object.");
  }
  if (!data.content || typeof data.content.id !== "string") {
    throw new Error("Dataset is missing content.id.");
  }
  if (!Array.isArray(data.units)) {
    throw new Error("Dataset is missing units.");
  }
  const { firstItem } = getFirstItem(data);
  if (!firstItem) {
    throw new Error("Dataset does not contain any items.");
  }
  if (firstItem.audio_url !== undefined && typeof firstItem.audio_url !== "string") {
    throw new Error("Dataset item audio_url must be a string when present.");
  }
}

function resolveAudioUrl(datasetUrl, audioUrl) {
  return new URL(audioUrl, datasetUrl).toString();
}

function normalizeTypingCharacters(value) {
  return value
    .replaceAll("\u2013", "-")
    .replaceAll("’", "'")
    .replaceAll("‘", "'")
    .replaceAll("“", '"')
    .replaceAll("”", '"');
}

function makeElement(tagName, options = {}) {
  const element = document.createElement(tagName);
  if (options.className) {
    element.className = options.className;
  }
  if (options.text !== undefined) {
    element.textContent = options.text;
  }
  return element;
}

function getSourceLabel(source) {
  return source.title || source.contentId || source.url;
}

function getSourceMeta(source) {
  const counts = [];
  if (typeof source.unitCount === "number") {
    counts.push(`${source.unitCount} units`);
  }
  if (typeof source.partCount === "number") {
    counts.push(`${source.partCount} parts`);
  }
  if (typeof source.itemCount === "number") {
    counts.push(`${source.itemCount} items`);
  }
  return counts.length ? counts.join(", ") : source.url;
}

async function copyTextToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const textArea = document.createElement("textarea");
  textArea.value = text;
  textArea.setAttribute("readonly", "");
  textArea.style.position = "fixed";
  textArea.style.left = "-9999px";
  textArea.style.top = "0";
  document.body.append(textArea);
  textArea.select();
  const copied = document.execCommand("copy");
  textArea.remove();
  if (!copied) {
    throw new Error("Clipboard copy failed");
  }
}

async function copySourceUrl(source) {
  try {
    await copyTextToClipboard(source.url);
    setStatus(`Copied URL for ${getSourceLabel(source)}.`, "ok");
  } catch {
    setStatus("Could not copy the URL. Select and copy it from the source row.", "missing");
  }
}

function renderSourceControls() {
  const sources = loadSources();
  const activeSourceId = activeSource?.id ?? loadActiveSourceId();

  if (sourceSelect) {
    sourceSelect.textContent = "";
    if (!sources.length) {
      sourceSelect.append(makeElement("option", { text: "No content source" }));
      sourceSelect.disabled = true;
    } else {
      sourceSelect.disabled = false;
      for (const source of sources) {
        const option = makeElement("option", { text: getSourceLabel(source) });
        option.value = source.id;
        option.selected = source.id === activeSourceId;
        sourceSelect.append(option);
      }
    }
  }

  if (sourceList) {
    sourceList.textContent = "";
    if (!sources.length) {
      sourceList.append(
        makeElement("p", {
          className: "settings-description",
          text: "No saved content sources yet.",
        })
      );
    } else {
      for (const source of sources) {
        const row = makeElement("article", { className: "source-list-item" });
        const body = makeElement("div");
        body.append(
          makeElement("strong", { text: getSourceLabel(source) }),
          makeElement("span", { text: getSourceMeta(source) }),
          makeElement("span", { text: source.url })
        );
        const actions = makeElement("div", { className: "source-list-actions" });
        const copyButton = makeElement("button", {
          className: "button-secondary",
          text: "Copy URL",
        });
        copyButton.type = "button";
        copyButton.addEventListener("click", () => {
          void copySourceUrl(source);
        });
        const removeButton = makeElement("button", {
          className: source.id === activeSourceId ? "button-danger" : "button-secondary",
          text: "Remove",
        });
        removeButton.type = "button";
        removeButton.addEventListener("click", () => showInlineRemoveSourceConfirmation(row, source));
        actions.append(copyButton, removeButton);
        row.append(body, actions);
        sourceList.append(row);
      }
    }
  }
}

function renderEmptyState(message) {
  if (!contentsList) {
    return;
  }
  contentsList.innerHTML = "";
  contentsList.append(
    makeElement("div", {
      className: "empty-state",
      text: message,
    })
  );
}

function formatPartContext(unit, part) {
  return [unit.label, part.label].filter(Boolean).join(" / ");
}

function getActiveContentId() {
  return activeDataset?.content?.id ?? "";
}

function getPartProgressKey(unit, part) {
  return [unit.id ?? unit.label ?? "unit", part.id ?? part.label ?? "part"].join("/");
}

function getPartProgress(unit, part) {
  const scopeId = getActiveSaveScopeId();
  if (!scopeId) {
    return null;
  }
  const progressByContent = loadPartProgressByContent();
  const progressKey = getPartProgressKey(unit, part);
  const scopedProgress = progressByContent[scopeId];
  if (scopedProgress && typeof scopedProgress === "object") {
    return scopedProgress[progressKey] ?? null;
  }

  const legacyContentId = getActiveContentId();
  const legacyProgress = legacyContentId ? progressByContent[legacyContentId] : null;
  if (legacyProgress && typeof legacyProgress === "object") {
    return legacyProgress[progressKey] ?? null;
  }
  return null;
}

function formatLastPracticed(isoTimestamp) {
  if (!isoTimestamp) {
    return "";
  }

  const practicedDate = new Date(isoTimestamp);
  if (Number.isNaN(practicedDate.getTime())) {
    return "";
  }

  const today = new Date();
  const practicedDay = practicedDate.toDateString();
  const todayDay = today.toDateString();
  if (practicedDay === todayDay) {
    return "Today";
  }

  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (practicedDay === yesterday.toDateString()) {
    return "Yesterday";
  }

  return practicedDate.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function getPartProgressBadges(progress) {
  const labels = [];
  if (!progress) {
    return labels;
  }

  labels.push(`Completed ${progress.completedCount ?? 0}x`);
  if (typeof progress.bestAccuracy === "number") {
    labels.push(`Best ${progress.bestAccuracy}%`);
  }
  if (typeof progress.bestMistakes === "number") {
    labels.push(`Fewest mistakes ${progress.bestMistakes}`);
  }

  const lastPracticed = formatLastPracticed(progress.lastPracticedAt);
  if (lastPracticed) {
    labels.push(lastPracticed);
  }
  return labels;
}

function applyUnitTheme(element, index) {
  const theme = UNIT_THEMES[index % UNIT_THEMES.length];
  element.style.setProperty("--unit-accent", theme.accent);
  element.style.setProperty("--unit-soft", theme.soft);
  element.style.setProperty("--unit-border", theme.border);
}

function saveCurrentPartProgress() {
  if (!practiceSession) {
    return;
  }

  const scopeId = getActiveSaveScopeId();
  if (!scopeId) {
    return;
  }

  const progressByContent = loadPartProgressByContent();
  const contentProgress =
    progressByContent[scopeId] && typeof progressByContent[scopeId] === "object"
      ? progressByContent[scopeId]
      : {};
  const progressKey = getPartProgressKey(practiceSession.unit, practiceSession.part);
  const previous = contentProgress[progressKey] ?? {};
  const accuracy = getSessionAccuracy();
  const mistakes = practiceSession.mistakes;

  contentProgress[progressKey] = {
    attempts: (previous.attempts ?? 0) + 1,
    completedCount: (previous.completedCount ?? 0) + 1,
    bestAccuracy:
      typeof previous.bestAccuracy === "number"
        ? Math.max(previous.bestAccuracy, accuracy)
        : accuracy,
    bestMistakes:
      typeof previous.bestMistakes === "number"
        ? Math.min(previous.bestMistakes, mistakes)
        : mistakes,
    lastPracticedAt: new Date().toISOString(),
  };
  progressByContent[scopeId] = contentProgress;
  savePartProgressByContent(progressByContent);
}

function showContentsView() {
  document.body.dataset.screen = "contents";
  if (completionOverlay) {
    completionOverlay.hidden = true;
  }
  if (hero) {
    hero.hidden = false;
  }
  if (contentsHeader) {
    contentsHeader.hidden = false;
  }
  if (contentsList) {
    contentsList.hidden = false;
  }
  if (practiceScreen) {
    practiceScreen.hidden = true;
  }
  if (activeAudio) {
    activeAudio.pause();
  }
}

function showPracticeView() {
  document.body.dataset.screen = "practice";
  if (hero) {
    hero.hidden = true;
  }
  if (contentsHeader) {
    contentsHeader.hidden = true;
  }
  if (contentsList) {
    contentsList.hidden = true;
  }
  if (practiceScreen) {
    practiceScreen.hidden = false;
  }
}

function showPracticeItemPanels() {
  if (completionOverlay) {
    completionOverlay.hidden = true;
  }
}

function showCompletionPanel() {
  if (completionOverlay) {
    completionOverlay.hidden = false;
  }
}

function isCompletionDialogOpen() {
  return Boolean(completionOverlay && !completionOverlay.hidden);
}

function getCompletionFocusableElements() {
  if (!completionOverlay) {
    return [];
  }
  return [...completionOverlay.querySelectorAll("button, [href], input, select, textarea, [tabindex]")]
    .filter((element) => {
      if (!(element instanceof HTMLElement)) {
        return false;
      }
      return !element.disabled && element.tabIndex >= 0 && !element.hidden && !element.closest("[hidden]");
    });
}

function focusFirstCompletionAction() {
  const [firstElement] = getCompletionFocusableElements();
  firstElement?.focus({ preventScroll: true });
}

function isSettingsDialogOpen() {
  return Boolean(settingsOverlay && !settingsOverlay.hidden);
}

function getSettingsFocusableElements() {
  if (!settingsOverlay) {
    return [];
  }
  return [...settingsOverlay.querySelectorAll("button, [href], input, select, textarea, [tabindex]")]
    .filter((element) => {
      if (!(element instanceof HTMLElement)) {
        return false;
      }
      return !element.disabled && element.tabIndex >= 0 && !element.hidden && !element.closest("[hidden]");
    });
}

function hideSettingsConfirmation() {
  pendingSettingsConfirmation = null;
  settingsConfirmationReturnFocus = null;
  for (const slot of Object.values(SETTINGS_CONFIRMATION_SLOTS)) {
    if (slot.box) {
      slot.box.hidden = true;
    }
    if (slot.secondaryAction) {
      slot.secondaryAction.hidden = true;
      slot.secondaryAction.onclick = null;
    }
  }
  sourceList?.querySelectorAll(".source-remove-confirm").forEach((confirmation) => {
    confirmation.remove();
  });
}

function showSettingsConfirmation({
  slot: slotName = "content",
  tone = "warning",
  title,
  message,
  confirmLabel,
  secondaryLabel = "",
  onSecondaryConfirm = null,
  onConfirm,
}) {
  const slot = SETTINGS_CONFIRMATION_SLOTS[slotName];
  if (!slot?.box || !slot.title || !slot.message || !slot.action) {
    onConfirm();
    return;
  }

  hideSettingsConfirmation();
  pendingSettingsConfirmation = onConfirm;
  settingsConfirmationReturnFocus =
    document.activeElement instanceof HTMLElement ? document.activeElement : null;
  slot.box.dataset.tone = tone;
  slot.title.textContent = title;
  slot.message.textContent = message;
  slot.action.textContent = confirmLabel;
  slot.action.className = tone === "danger" ? "button-danger" : "";
  if (slot.secondaryAction) {
    slot.secondaryAction.hidden = !secondaryLabel || !onSecondaryConfirm;
    slot.secondaryAction.textContent = secondaryLabel;
    slot.secondaryAction.className = "button-danger";
    slot.secondaryAction.onclick = onSecondaryConfirm;
  }
  slot.box.hidden = false;
  slot.action.focus({ preventScroll: true });
}

function openSettings() {
  if (!settingsOverlay) {
    return;
  }
  settingsReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  hideSettingsConfirmation();
  settingsOverlay.hidden = false;
  const focusTarget = closeSettingsButton ?? getSettingsFocusableElements()[0];
  focusTarget?.focus({ preventScroll: true });
}

function closeSettings() {
  if (!settingsOverlay) {
    return;
  }
  settingsOverlay.hidden = true;
  hideSettingsConfirmation();
  settingsReturnFocus?.focus({ preventScroll: true });
  settingsReturnFocus = null;
}

function getPracticePartEntries() {
  const entries = [];
  for (const unit of activeDataset?.units ?? []) {
    for (const part of unit.parts ?? []) {
      if (getPartItemCount(part) > 0) {
        entries.push({ unit, part });
      }
    }
  }
  return entries;
}

function getCurrentPracticePartIndex(entries) {
  if (!practiceSession) {
    return -1;
  }
  return entries.findIndex(
    ({ unit, part }) => unit === practiceSession.unit && part === practiceSession.part
  );
}

function getNextPracticePart() {
  const entries = getPracticePartEntries();
  const currentIndex = getCurrentPracticePartIndex(entries);
  if (currentIndex < 0) {
    return null;
  }
  return entries[currentIndex + 1] ?? null;
}

function updateNextPartAction() {
  if (!nextPartButton) {
    return;
  }

  const nextPart = getNextPracticePart();
  nextPartButton.hidden = !nextPart;
  nextPartButton.disabled = !nextPart;
  nextPartButton.title = nextPart ? formatPartContext(nextPart.unit, nextPart.part) : "";
}

function findPracticePart(unitId, partId) {
  for (const unit of activeDataset?.units ?? []) {
    if (getRouteId(unit) !== unitId) {
      continue;
    }
    for (const part of unit.parts ?? []) {
      if (getRouteId(part) === partId && getPartItemCount(part) > 0) {
        return { unit, part };
      }
    }
  }
  return null;
}

function navigateToHash(nextHash) {
  if (window.location.hash === nextHash) {
    applyRoute();
    return;
  }
  window.location.hash = nextHash;
}

function navigateToContents() {
  navigateToHash(getContentsHash());
}

function navigateToPractice(unit, part) {
  const nextHash = getPracticeHash(unit, part);
  if (!nextHash) {
    startPractice(unit, part);
    return;
  }
  navigateToHash(nextHash);
}

function setSelectedPartStatus(unit, part) {
  if (!selectedPart || !selectedPartLabel) {
    return;
  }

  selectedPart.hidden = false;
  selectedPartLabel.textContent = `${formatPartContext(unit, part)} (${getPartItemCount(part)} items)`;

  const firstItem = part.items?.[0];
  if (firstItem?.audio_url) {
    const audioUrl = resolveAudioUrl(activeDatasetUrl, firstItem.audio_url);
    setStatus(`Selected ${part.label}. First audio resolves to ${audioUrl}`, "ok");
  } else {
    setStatus(`Selected ${part.label}.`, "ok");
  }
}

function handlePartSelect(unit, part) {
  navigateToPractice(unit, part);
}

function getCurrentItem() {
  return practiceSession?.items[practiceSession.currentIndex] ?? null;
}

function setTypingFeedback(message, state) {
  if (!typingFeedback) {
    return;
  }
  typingFeedback.textContent = message;
  typingFeedback.dataset.state = state;
}

function createTypingState(item) {
  return {
    displayText: item.text,
    expectedText: normalizeTypingCharacters(item.text),
    cursorIndex: 0,
    mistakeFlash: false,
  };
}

function getCurrentTypingState() {
  return practiceSession?.typingState ?? null;
}

function getTypedPrefix(state) {
  return state.expectedText.slice(0, state.cursorIndex);
}

function getSessionAccuracy() {
  if (!practiceSession?.totalKeys) {
    return 100;
  }
  return Math.round((practiceSession.correctKeys / practiceSession.totalKeys) * 100);
}

function getSessionAccuracyLabel() {
  return `${getSessionAccuracy()}%`;
}

function getKeyLabel(char) {
  if (char === " ") {
    return "space";
  }
  return char;
}

function renderSessionStats() {
  if (mistakeCount) {
    mistakeCount.textContent = String(practiceSession?.mistakes ?? 0);
  }
  if (accuracyValue) {
    accuracyValue.textContent = getSessionAccuracyLabel();
  }
}

function getInitialTargetTextScale(text) {
  const length = [...text].length;
  if (length >= 70) {
    return 0.62;
  }
  if (length >= 56) {
    return 0.7;
  }
  if (length >= 44) {
    return 0.78;
  }
  if (length >= 34) {
    return 0.88;
  }
  return 1;
}

function fitTargetTextToBox() {
  if (!targetText) {
    return;
  }

  const state = getCurrentTypingState();
  if (!state) {
    return;
  }

  let scale = getInitialTargetTextScale(state.displayText);
  targetText.style.setProperty("--target-text-scale", String(scale));

  const hasOverflow = () =>
    targetText.scrollHeight > targetText.clientHeight + 1 ||
    targetText.scrollWidth > targetText.clientWidth + 1;

  while (scale > 0.52 && hasOverflow()) {
    scale = Math.max(0.52, scale - 0.04);
    targetText.style.setProperty("--target-text-scale", String(scale));
  }
}

function scheduleTargetTextFit() {
  window.requestAnimationFrame(fitTargetTextToBox);
}

function createTargetChar(char, index, state) {
  const span = makeElement("span", { text: char === " " ? "\u00a0" : char });
  span.classList.add("target-char");
  if (char === " ") {
    span.classList.add("target-space");
  }
  if (index < state.cursorIndex) {
    span.classList.add("is-correct");
  } else if (index === state.cursorIndex) {
    span.classList.add("is-current");
    if (state.mistakeFlash) {
      span.classList.add("is-mistake");
    }
  } else {
    span.classList.add("is-pending");
  }
  return span;
}

function renderTargetCharacters() {
  const state = getCurrentTypingState();
  if (!state || !targetText) {
    return;
  }

  targetText.textContent = "";
  targetText.style.setProperty("--target-text-scale", "1");

  const chars = [...state.displayText];
  let word = null;

  for (const [index, char] of chars.entries()) {
    if (char === " ") {
      word = null;
      targetText.append(createTargetChar(char, index, state));
      continue;
    }

    if (!word) {
      word = makeElement("span", { className: "target-word" });
      targetText.append(word);
    }
    word.append(createTargetChar(char, index, state));
  }

  scheduleTargetTextFit();
}

function renderTypingState() {
  const state = getCurrentTypingState();
  if (!state) {
    return;
  }
  if (typingInput) {
    typingInput.value = getTypedPrefix(state);
  }
  renderTargetCharacters();
  renderSessionStats();
}

function isTypingComplete() {
  const state = getCurrentTypingState();
  return Boolean(state && state.cursorIndex >= state.expectedText.length);
}

function isEditableTarget(target) {
  if (!(target instanceof Element) || target === typingInput) {
    return false;
  }
  return Boolean(target.closest("input, textarea, select, [contenteditable]"));
}

function focusTypingInput() {
  if (!practiceSession || practiceSession.completed || !typingInput || practiceScreen?.hidden) {
    return;
  }
  typingInput.focus({ preventScroll: true });
}

function playCurrentAudio() {
  const item = getCurrentItem();
  if (!item?.audio_url) {
    return;
  }

  if (activeAudio) {
    activeAudio.pause();
  }
  activeAudio = new Audio(resolveAudioUrl(activeDatasetUrl, item.audio_url));
  activeAudio.play().catch(() => {
    setTypingFeedback("Audio is ready. Press the speaker button.", "neutral");
  });
}

function renderPracticeItem({ playAudio = false } = {}) {
  const item = getCurrentItem();
  if (!practiceSession || !item) {
    return;
  }

  const itemNumber = practiceSession.currentIndex + 1;
  const total = practiceSession.items.length;
  const progress = Math.round((itemNumber / total) * 100);

  practiceSession.completed = false;
  showPracticeItemPanels();
  practiceContext.textContent = formatPartContext(practiceSession.unit, practiceSession.part);
  practiceTitle.textContent = practiceSession.part.label ?? "Practice";
  practiceProgressText.textContent = `${itemNumber} / ${total}`;
  practiceProgressBar.style.width = `${progress}%`;
  practiceSession.typingState = createTypingState(item);
  translationText.textContent = item.ja || "-";
  studyNoteText.textContent = item.study_note || "-";
  typingInput.value = "";
  typingInput.disabled = false;
  typingInput.readOnly = true;
  previousItemButton.disabled = practiceSession.currentIndex === 0;
  nextItemButton.textContent = practiceSession.currentIndex === total - 1 ? "Finish" : "Next";
  if (playAudioButton) {
    playAudioButton.disabled = !item.audio_url;
    playAudioButton.hidden = !item.audio_url;
  }
  setTypingFeedback("", "neutral");
  renderTypingState();
  focusTypingInput();

  if (playAudio) {
    playCurrentAudio();
  }
}

function startPractice(unit, part) {
  const items = Array.isArray(part.items) ? part.items : [];
  if (!items.length) {
    setStatus(`${part.label} has no practice items.`, "missing");
    return;
  }

  practiceSession = {
    unit,
    part,
    items,
    currentIndex: 0,
    mistakes: 0,
    correctKeys: 0,
    totalKeys: 0,
    completed: false,
  };
  showPracticeView();
  renderPracticeItem({ playAudio: true });
}

function showCompletionView() {
  if (!practiceSession) {
    return;
  }

  practiceSession.completed = true;
  practiceSession.typingState = null;
  if (mistakeFlashTimer) {
    window.clearTimeout(mistakeFlashTimer);
    mistakeFlashTimer = null;
  }

  const partContext = formatPartContext(practiceSession.unit, practiceSession.part);
  const itemCount = practiceSession.items.length;
  practiceContext.textContent = partContext;
  practiceTitle.textContent = "Complete";
  practiceProgressText.textContent = `${itemCount} / ${itemCount}`;
  practiceProgressBar.style.width = "100%";
  renderSessionStats();

  if (completionTitle) {
    completionTitle.textContent = `${practiceSession.part.label ?? "Part"} complete`;
  }
  if (completionSummary) {
    completionSummary.textContent = `You finished ${partContext}.`;
  }
  if (completionItems) {
    completionItems.textContent = String(itemCount);
  }
  if (completionMistakes) {
    completionMistakes.textContent = String(practiceSession.mistakes);
  }
  if (completionAccuracy) {
    completionAccuracy.textContent = getSessionAccuracyLabel();
  }
  saveCurrentPartProgress();
  updateNextPartAction();

  showCompletionPanel();
  focusFirstCompletionAction();
  setStatus(`Finished ${practiceSession.part.label}.`, "ok");
}

function goToNextItem() {
  if (!practiceSession) {
    return;
  }
  if (practiceSession.currentIndex >= practiceSession.items.length - 1) {
    showCompletionView();
    return;
  }
  practiceSession.currentIndex += 1;
  renderPracticeItem({ playAudio: true });
}

function handleDebugShortcut(event) {
  if (
    !isLocalDevelopmentHost() ||
    !practiceSession ||
    practiceSession.completed ||
    practiceScreen?.hidden ||
    isCompletionDialogOpen() ||
    event.code !== "KeyJ" ||
    !event.ctrlKey ||
    !event.shiftKey ||
    event.metaKey ||
    event.altKey ||
    event.repeat
  ) {
    return;
  }

  event.preventDefault();
  event.stopImmediatePropagation();
  showCompletionView();
}

function handleTypingKeydown(event) {
  if (
    !practiceSession ||
    practiceScreen?.hidden ||
    isCompletionDialogOpen() ||
    isEditableTarget(event.target)
  ) {
    return;
  }

  const state = getCurrentTypingState();
  if (!state || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }

  if (event.key === "Enter") {
    event.preventDefault();
    if (isTypingComplete()) {
      goToNextItem();
    }
    return;
  }

  if (event.key === "Backspace") {
    event.preventDefault();
    return;
  }

  if (event.key.length !== 1) {
    return;
  }

  event.preventDefault();
  if (isTypingComplete()) {
    return;
  }

  const expectedChar = state.expectedText[state.cursorIndex];
  const typedChar = normalizeTypingCharacters(event.key);
  practiceSession.totalKeys += 1;

  if (typedChar === expectedChar) {
    state.mistakeFlash = false;
    if (mistakeFlashTimer) {
      window.clearTimeout(mistakeFlashTimer);
      mistakeFlashTimer = null;
    }
    state.cursorIndex += 1;
    practiceSession.correctKeys += 1;
    if (isTypingComplete()) {
      setTypingFeedback("Item complete. Press Enter or Next.", "correct");
    } else {
      setTypingFeedback("", "neutral");
    }
  } else {
    practiceSession.mistakes += 1;
    state.mistakeFlash = true;
    if (mistakeFlashTimer) {
      window.clearTimeout(mistakeFlashTimer);
    }
    mistakeFlashTimer = window.setTimeout(() => {
      state.mistakeFlash = false;
      renderTypingState();
      mistakeFlashTimer = null;
    }, 180);
    setTypingFeedback(`Expected "${getKeyLabel(expectedChar)}".`, "incorrect");
  }

  renderTypingState();
}

function goToPreviousItem() {
  if (!practiceSession || practiceSession.completed || practiceSession.currentIndex === 0) {
    return;
  }
  practiceSession.currentIndex -= 1;
  renderPracticeItem({ playAudio: true });
}

function showContentsRoute() {
  practiceSession = null;
  if (activeDataset) {
    renderContents(activeDataset);
  } else {
    showContentsView();
  }
}

function returnToContents() {
  navigateToContents();
}

function retryCurrentPart() {
  if (!practiceSession) {
    return;
  }
  startPractice(practiceSession.unit, practiceSession.part);
}

function startNextPart() {
  const nextPart = getNextPracticePart();
  if (!nextPart) {
    return;
  }
  setStatus(`Started ${formatPartContext(nextPart.unit, nextPart.part)}.`, "ok");
  navigateToPractice(nextPart.unit, nextPart.part);
}

function applyRoute() {
  const route = parseRoute();
  if (route.name === "contents") {
    showContentsRoute();
    return;
  }

  if (!activeDataset) {
    setStatus("Load a dataset before opening a practice route.", "missing");
    return;
  }

  const nextPracticePart = findPracticePart(route.unitId, route.partId);
  if (!nextPracticePart) {
    setStatus("Practice route not found. Returning to contents.", "missing");
    navigateToContents();
    return;
  }

  setSelectedPartStatus(nextPracticePart.unit, nextPracticePart.part);
  startPractice(nextPracticePart.unit, nextPracticePart.part);
}

function handleCompletionDialogKeydown(event) {
  if (!isCompletionDialogOpen()) {
    return;
  }

  if (event.key === "Escape") {
    event.preventDefault();
    returnToContents();
    return;
  }

  if (event.key !== "Tab") {
    return;
  }

  const focusableElements = getCompletionFocusableElements();
  if (!focusableElements.length) {
    event.preventDefault();
    return;
  }

  const firstElement = focusableElements[0];
  const lastElement = focusableElements[focusableElements.length - 1];
  const activeElement = document.activeElement;

  if (!completionOverlay?.contains(activeElement)) {
    event.preventDefault();
    firstElement.focus({ preventScroll: true });
    return;
  }

  if (event.shiftKey && activeElement === firstElement) {
    event.preventDefault();
    lastElement.focus({ preventScroll: true });
    return;
  }

  if (!event.shiftKey && activeElement === lastElement) {
    event.preventDefault();
    firstElement.focus({ preventScroll: true });
  }
}

function renderPartRow(unit, part) {
  const row = makeElement("article", { className: "part-row" });

  const body = makeElement("div", { className: "part-body" });
  const label = makeElement("h3", { text: part.label ?? "Part" });
  const meta = makeElement("div", { className: "part-meta" });
  const badges = [`${getPartItemCount(part)} items`, ...getPartProgressBadges(getPartProgress(unit, part))];
  for (const badge of badges) {
    meta.append(makeElement("span", { className: "part-badge", text: badge }));
  }
  body.append(label, meta);

  const action = makeElement("button", {
    className: "part-action",
    text: "Start",
  });
  action.type = "button";
  action.addEventListener("click", () => handlePartSelect(unit, part));

  row.append(body, action);
  return row;
}

function renderUnit(unit, index, openUnitIds, contentId) {
  const details = makeElement("details", { className: "unit-card" });
  applyUnitTheme(details, index);
  details.dataset.unitId = unit.id;
  details.open = openUnitIds.has(unit.id);
  details.addEventListener("toggle", () => {
    saveOpenUnitIds(contentId, getOpenUnitIdsFromDom());
  });

  const partCount = unit.parts?.length ?? 0;
  const itemCount = (unit.parts ?? []).reduce(
    (total, part) => total + getPartItemCount(part),
    0
  );

  const summary = makeElement("summary", { className: "unit-summary" });
  const unitTile = makeElement("span", { className: "unit-tile" });
  unitTile.append(
    makeElement("span", { className: "unit-tile-label", text: "Unit" }),
    makeElement("span", { className: "unit-tile-number", text: String(index + 1) })
  );
  const titleGroup = makeElement("span", { className: "unit-title-group" });
  titleGroup.append(makeElement("span", { className: "unit-title", text: unit.label ?? "Untitled" }));
  const counts = makeElement("span", {
    className: "unit-counts",
    text: `${partCount} parts / ${itemCount} items`,
  });
  summary.append(unitTile, titleGroup, counts);

  const parts = makeElement("div", { className: "part-list" });
  for (const part of unit.parts ?? []) {
    parts.append(renderPartRow(unit, part));
  }

  details.append(summary, parts);
  return details;
}

function renderContents(data) {
  if (!contentsList || !contentsSummary) {
    return;
  }

  const { units, partCount, itemCount } = getDatasetCounts(data);
  const validUnitIds = new Set(units.map((unit) => unit.id).filter(Boolean));
  const openUnitsScopeId = getActiveSaveScopeId() || data.content.id;
  const savedOpenUnitIds = loadOpenUnitIds(openUnitsScopeId);
  const initialOpenUnitIds = savedOpenUnitIds
    ? savedOpenUnitIds.filter((unitId) => validUnitIds.has(unitId))
    : [units[0]?.id].filter(Boolean);
  const openUnitIds = new Set(initialOpenUnitIds);

  contentsSummary.textContent = `${data.content.title ?? data.content.id}: ${units.length} units, ${partCount} parts, ${itemCount} items.`;
  selectedPart.hidden = true;
  selectedPartLabel.textContent = "-";
  showContentsView();

  contentsList.innerHTML = "";
  for (const [index, unit] of units.entries()) {
    contentsList.append(renderUnit(unit, index, openUnitIds, openUnitsScopeId));
  }
  renderSourceControls();
}

async function loadDataset(datasetUrl, { save = true, source = null } = {}) {
  const normalizedUrl = normalizeDatasetUrl(datasetUrl);
  activeDatasetUrl = normalizedUrl;
  activeDataset = null;
  activeSource = source;
  setStatus(`Loading dataset from ${normalizedUrl} ...`, "loading");

  const response = await fetch(normalizedUrl, {
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Failed to load dataset: HTTP ${response.status}`);
  }

  const data = await response.json();
  validateDataset(data);
  activeDataset = data;

  if (save) {
    activeSource = upsertSource(makeSourceFromUrl(normalizedUrl, data));
    saveActiveSourceId(activeSource.id);
  } else if (source) {
    activeSource = upsertSource({ ...source, ...makeSourceFromUrl(normalizedUrl, data), id: source.id });
  } else {
    activeSource = makeSourceFromUrl(normalizedUrl, data);
  }

  renderSourceControls();
  renderContents(data);

  const { units, partCount, itemCount } = getDatasetCounts(data);
  setStatus(
    `Loaded ${data.content.id} (${units.length} units, ${partCount} parts, ${itemCount} items).`,
    "ok"
  );
  if (datasetUrlInput) {
    datasetUrlInput.value = "";
  }
  applyRoute();
}

async function handleSubmit(event) {
  event.preventDefault();

  const candidateUrl = datasetUrlInput?.value.trim();
  if (!candidateUrl) {
    setStatus("Enter a dataset JSON URL first.", "missing");
    return;
  }
  let normalizedCandidateUrl = "";
  try {
    normalizedCandidateUrl = normalizeDatasetUrl(candidateUrl);
  } catch {
    setStatus("Enter a valid dataset JSON URL.", "missing");
    return;
  }

  if (activeDatasetUrl && normalizedCandidateUrl === activeDatasetUrl) {
    showSettingsConfirmation({
      slot: "content",
      tone: "info",
      title: "Reload active source?",
      message:
        "This source is already active. Reload it only if the content package was updated. Existing sources and practice progress are kept.",
      confirmLabel: "Reload source",
      onConfirm: () => {
        void loadDatasetFromSettings(normalizedCandidateUrl);
      },
    });
    return;
  }

  if (activeDataset || loadSources().length) {
    showSettingsConfirmation({
      slot: "content",
      tone: "info",
      title: "Add this content source?",
      message:
        "This will save the JSON URL as a selectable content source and switch to it. Existing sources and practice progress are kept. If this URL is already saved, only its metadata is refreshed.",
      confirmLabel: "Add and switch",
      onConfirm: () => {
        void loadDatasetFromSettings(normalizedCandidateUrl);
      },
    });
    return;
  }

  await loadDatasetFromSettings(normalizedCandidateUrl);
}

async function loadDatasetFromSettings(datasetUrl) {
  try {
    hideSettingsConfirmation();
    await loadDataset(datasetUrl, { save: true });
    renderSourceControls();
  } catch (error) {
    renderEmptyState("Dataset could not be loaded. Check the settings URL.");
    setStatus(error instanceof Error ? error.message : "Failed to load dataset.", "missing");
  }
}

function clearActiveDatasetState() {
  activeDatasetUrl = "";
  activeDataset = null;
  activeSource = null;
  practiceSession = null;
  if (activeAudio) {
    activeAudio.pause();
    activeAudio = null;
  }
}

function renderNoDatasetState() {
  renderEmptyState("Dataset contents will appear here after loading.");
  if (contentsSummary) {
    contentsSummary.textContent = "Add a dataset source to show available units and parts.";
  }
  if (selectedPart) {
    selectedPart.hidden = true;
  }
  showContentsView();
}

async function switchToSource(sourceId) {
  const source = getSourceById(sourceId);
  if (!source) {
    setStatus("Saved source was not found.", "missing");
    renderSourceControls();
    return;
  }

  saveActiveSourceId(source.id);

  try {
    await loadDataset(source.url, { save: false, source });
    setStatus(`Switched to ${getSourceLabel(source)}.`, "ok");
  } catch (error) {
    clearActiveDatasetState();
    renderNoDatasetState();
    setStatus(error instanceof Error ? error.message : "Failed to load dataset.", "missing");
  }
}

async function switchToFallbackSource() {
  const [nextSource] = loadSources();
  if (nextSource) {
    await switchToSource(nextSource.id);
    return;
  }

  clearActiveDatasetState();
  clearActiveSourceId();
  renderNoDatasetState();
  renderSourceControls();
}

async function handleRemoveSource(sourceId, { deleteSaveData = false } = {}) {
  hideSettingsConfirmation();
  const source = getSourceById(sourceId);
  if (!source) {
    renderSourceControls();
    return;
  }
  removeSource(sourceId);
  if (deleteSaveData) {
    clearSaveData(sourceId);
    if (source.contentId) {
      clearSaveData(source.contentId);
    }
  }
  renderSourceControls();
  if (datasetUrlInput) {
    datasetUrlInput.value = "";
  }
  setStatus(
    deleteSaveData
      ? `Removed ${getSourceLabel(source)} and deleted its save data.`
      : `Removed ${getSourceLabel(source)}. Save data was kept.`,
    "ok"
  );

  if (activeSource?.id === sourceId || !getSourceById(loadActiveSourceId())) {
    await switchToFallbackSource();
  }
}

function createRemoveSourceConfirmation(source) {
  const confirmation = makeElement("section", { className: "confirm-box source-remove-confirm" });
  confirmation.dataset.tone = "warning";
  confirmation.setAttribute("aria-live", "polite");

  const title = makeElement("h3", { text: "Remove this source?" });
  const message = makeElement("p", {
    text: "Remove this dataset source from this browser. You can keep its practice progress or delete it now.",
  });
  const actions = makeElement("div", { className: "confirm-actions" });

  const removeOnly = makeElement("button", { text: "Remove source" });
  removeOnly.type = "button";
  removeOnly.addEventListener("click", () => {
    void handleRemoveSource(source.id, { deleteSaveData: false });
  });

  const removeWithSaveData = makeElement("button", {
    className: "button-danger",
    text: "Remove source and delete data",
  });
  removeWithSaveData.type = "button";
  removeWithSaveData.addEventListener("click", () => {
    void handleRemoveSource(source.id, { deleteSaveData: true });
  });

  const cancel = makeElement("button", { className: "button-secondary", text: "Cancel" });
  cancel.type = "button";
  cancel.addEventListener("click", () => confirmation.remove());

  actions.append(removeOnly, removeWithSaveData, cancel);
  confirmation.append(title, message, actions);
  return confirmation;
}

function showInlineRemoveSourceConfirmation(row, source) {
  row.querySelector(".source-remove-confirm")?.remove();
  const confirmation = createRemoveSourceConfirmation(source);
  row.append(confirmation);
  confirmation.querySelector("button")?.focus({ preventScroll: true });
}

function handleRequestSaveReset() {
  showSettingsConfirmation({
    slot: "save",
    tone: "danger",
    title: "Reset save data?",
    message:
      "This will remove completed counts, best accuracy, and mistake records from this browser. Dataset source settings are not changed.",
    confirmLabel: "Reset save data",
    onConfirm: handleConfirmSaveReset,
  });
}

function handleConfirmSaveReset() {
  clearSaveData();
  hideSettingsConfirmation();
  if (activeDataset) {
    renderContents(activeDataset);
  }
  setStatus("Save data reset. Dataset source settings were kept.", "ok");
  requestSaveResetButton?.focus({ preventScroll: true });
}

function handleSettingsConfirmAction() {
  const action = pendingSettingsConfirmation;
  if (!action) {
    return;
  }
  action();
}

function handleSettingsDialogKeydown(event) {
  if (!isSettingsDialogOpen()) {
    return;
  }

  if (event.key === "Escape") {
    event.preventDefault();
    closeSettings();
    return;
  }

  if (event.key !== "Tab") {
    return;
  }

  const focusableElements = getSettingsFocusableElements();
  if (!focusableElements.length) {
    event.preventDefault();
    return;
  }

  const firstElement = focusableElements[0];
  const lastElement = focusableElements[focusableElements.length - 1];
  const activeElement = document.activeElement;

  if (!settingsOverlay?.contains(activeElement)) {
    event.preventDefault();
    firstElement.focus({ preventScroll: true });
    return;
  }

  if (event.shiftKey && activeElement === firstElement) {
    event.preventDefault();
    lastElement.focus({ preventScroll: true });
    return;
  }

  if (!event.shiftKey && activeElement === lastElement) {
    event.preventDefault();
    firstElement.focus({ preventScroll: true });
  }
}

async function bootstrap() {
  if (!datasetForm || !datasetUrlInput) {
    return;
  }

  datasetForm.addEventListener("submit", handleSubmit);
  sourceSelect?.addEventListener("change", () => {
    if (!sourceSelect.value) {
      return;
    }
    void switchToSource(sourceSelect.value);
  });
  openSettingsButton?.addEventListener("click", openSettings);
  closeSettingsButton?.addEventListener("click", closeSettings);
  settingsOverlay?.addEventListener("pointerdown", (event) => {
    if (event.target === settingsOverlay) {
      closeSettings();
    }
  });
  requestSaveResetButton?.addEventListener("click", handleRequestSaveReset);
  for (const slot of Object.values(SETTINGS_CONFIRMATION_SLOTS)) {
    slot.action?.addEventListener("click", handleSettingsConfirmAction);
    slot.cancel?.addEventListener("click", () => {
      const focusTarget = settingsConfirmationReturnFocus;
      hideSettingsConfirmation();
      focusTarget?.focus({ preventScroll: true });
    });
  }
  backToContentsButton?.addEventListener("click", returnToContents);
  playAudioButton?.addEventListener("click", () => {
    playCurrentAudio();
    window.requestAnimationFrame(focusTypingInput);
  });
  typingCard?.addEventListener("pointerdown", () => {
    window.requestAnimationFrame(focusTypingInput);
  });
  practiceScreen?.addEventListener("pointerdown", () => {
    window.requestAnimationFrame(focusTypingInput);
  });
  document.addEventListener("keydown", handleDebugShortcut, { capture: true });
  document.addEventListener("keydown", handleTypingKeydown);
  nextItemButton?.addEventListener("click", () => {
    if (isTypingComplete()) {
      goToNextItem();
    } else {
      setTypingFeedback("Finish typing the sentence first.", "incorrect");
      window.requestAnimationFrame(focusTypingInput);
    }
  });
  previousItemButton?.addEventListener("click", goToPreviousItem);
  nextPartButton?.addEventListener("click", startNextPart);
  retryPartButton?.addEventListener("click", retryCurrentPart);
  completionBackButton?.addEventListener("click", returnToContents);
  window.addEventListener("hashchange", applyRoute);
  document.addEventListener("keydown", handleCompletionDialogKeydown);
  document.addEventListener("keydown", handleSettingsDialogKeydown);

  const legacyUrl = loadLegacyDatasetUrl();
  if (legacyUrl && !loadSources().length) {
    upsertSource(makeSourceFromUrl(legacyUrl));
    saveActiveSourceId(createSourceId(normalizeDatasetUrl(legacyUrl)));
    clearLegacyDatasetUrl();
  }

  if (!loadSources().length) {
    const defaultSource = makeSourceFromUrl(getDefaultDatasetUrl());
    upsertSource(defaultSource);
    saveActiveSourceId(defaultSource.id);
  }

  renderSourceControls();

  const activeSourceId = loadActiveSourceId();
  const initialSource = activeSourceId ? getSourceById(activeSourceId) : loadSources()[0] ?? null;
  const initialUrl = initialSource?.url ?? "";
  datasetUrlInput.value = initialUrl;

  if (!initialUrl) {
    setStatus("Open settings and enter a dataset JSON URL to begin.", "missing");
    renderNoDatasetState();
    return;
  }

  try {
    await loadDataset(initialUrl, { save: false, source: initialSource });
    saveActiveSourceId(activeSource.id);
  } catch (error) {
    renderEmptyState("Dataset could not be loaded. Check the settings URL.");
    setStatus(error instanceof Error ? error.message : "Failed to load dataset.", "missing");
  }
}

bootstrap();
