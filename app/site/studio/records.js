import { language, setLanguage } from "./locale.js";

// Each completed session has its own key, so two tabs never replace each other's history.
const prefix = "entyping.studio.v1.session.";
const prefsKey = "entyping.studio.v1.preferences";
const memory = new Map();
export const defaults = { goal: 1, keyboard: true, sound: false };
export const modeNames = {
  daily: "Daily warm-up",
  drill: "Key drills",
  timed: "Speed test",
  review: "Mistake review",
  custom: "Custom text",
  lesson: "Lesson",
  dictation: "Dictation",
};
export function preferences() {
  let value;
  try {
    value = JSON.parse(localStorage.getItem(prefsKey));
  } catch {}
  return cleanPreferences(memory.get(prefsKey) ?? value);
}
export function cleanPreferences(value) {
  return {
    goal: [1, 2, 3, 5].includes(value?.goal) ? value.goal : defaults.goal,
    keyboard:
      typeof value?.keyboard === "boolean" ? value.keyboard : defaults.keyboard,
    sound: typeof value?.sound === "boolean" ? value.sound : defaults.sound,
  };
}
function store(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    memory.delete(key);
    return true;
  } catch {
    memory.set(key, value);
    return false;
  }
}
export function savePreferences(prefs) {
  return store(prefsKey, cleanPreferences(prefs));
}
export function localDay(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
export function shiftDate(date, days) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}
export function summarize(records, date = new Date()) {
  const days = new Map();
  for (const record of records) {
    const key = localDay(new Date(record.endedAt));
    days.set(key, (days.get(key) || 0) + 1);
  }
  const today = days.get(localDay(date)) || 0;
  let streak = 0;
  for (
    let cursor = today ? date : shiftDate(date, -1);
    days.has(localDay(cursor));
    cursor = shiftDate(cursor, -1)
  )
    streak++;
  return { days, today, streak };
}
const finite = (n) => typeof n === "number" && Number.isFinite(n) && n >= 0;
export function cleanRecord(r) {
  if (
    !r ||
    typeof r.id !== "string" ||
    !r.id ||
    /[\uD800-\uDFFF]/u.test(r.id) ||
    typeof r.title !== "string" ||
    !Object.hasOwn(modeNames, r.mode) ||
    typeof r.endedAt !== "string" ||
    !Number.isFinite(Date.parse(r.endedAt)) ||
    ![
      r.durationMs,
      r.correct,
      r.attempts,
      r.accuracy,
      r.completedItems,
      r.totalItems,
    ].every(finite) ||
    !(r.wpm === null || finite(r.wpm)) ||
    r.correct > r.attempts ||
    r.accuracy > 100 ||
    r.completedItems > r.totalItems
  )
    return null;
  const counts = (entries) =>
    Object.fromEntries(
      Object.entries(entries || {}).filter(
        ([k, n]) =>
          Array.from(k).length === 1 && Number.isSafeInteger(n) && n > 0,
      ),
    );
  return {
    id: r.id,
    sessionId:
      typeof r.sessionId === "string" && /^[a-z0-9-]{1,80}$/i.test(r.sessionId)
        ? r.sessionId
        : undefined,
    title: r.title,
    mode: r.mode,
    endedAt: new Date(r.endedAt).toISOString(),
    durationMs: r.durationMs,
    correct: r.correct,
    attempts: r.attempts,
    wpm: r.wpm,
    accuracy: r.accuracy,
    completedItems: r.completedItems,
    totalItems: r.totalItems,
    misses: counts(r.misses),
    speedCharacters: Number.isSafeInteger(r.speedCharacters)
      ? r.speedCharacters
      : r.correct,
    keyAttempts: counts(r.keyAttempts),
    revealedItems: Number.isSafeInteger(r.revealedItems)
      ? Math.max(0, r.revealedItems)
      : null,
  };
}
export function readHistory() {
  const values = new Map();
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(prefix)) continue;
      try {
        values.set(key, JSON.parse(localStorage.getItem(key)));
      } catch {}
    }
  } catch {}
  for (const [key, value] of memory)
    if (key.startsWith(prefix)) values.set(key, value);
  return [...values.values()]
    .map(cleanRecord)
    .filter(Boolean)
    .sort((a, b) => Date.parse(b.endedAt) - Date.parse(a.endedAt));
}
export function resultHash(r) {
  return (
    "#/result/" +
    [r.endedAt, r.id, r.sessionId]
      .filter(Boolean)
      .map(encodeURIComponent)
      .join("/")
  );
}
function sessionKey(r) {
  if (r.sessionId) return prefix + r.sessionId;
  return prefix + r.endedAt + "." + encodeURIComponent(r.id);
}
export function saveResult(record) {
  const clean = cleanRecord(record);
  if (!clean) throw new Error("Invalid session record.");
  return store(sessionKey(clean), clean);
}
export function exportHistory() {
  return {
    format: "entyping-studio",
    version: 1,
    sessions: readHistory(),
    preferences: preferences(),
    language: language(),
  };
}
export function importHistory(value) {
  if (
    value?.format !== "entyping-studio" ||
    value.version !== 1 ||
    !Array.isArray(value.sessions)
  )
    throw new Error("Choose a version 1 Entyping Studio backup.");
  const sessions = value.sessions.map(cleanRecord);
  if (sessions.some((s) => s === null))
    throw new Error("The backup contains an invalid session.");
  let saved = true;
  for (const session of sessions) if (!saveResult(session)) saved = false;
  if (
    value.preferences &&
    !savePreferences(cleanPreferences(value.preferences))
  )
    saved = false;
  if (["ja", "en"].includes(value.language)) setLanguage(value.language);
  return saved;
}
