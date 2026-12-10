const languageKey = "entyping.studio.language";
let preference;
export function language() {
  if (preference) return preference;
  try {
    const saved = globalThis.window?.localStorage?.getItem(languageKey);
    if (saved === "ja" || saved === "en") return saved;
  } catch {}
  return globalThis.navigator?.language?.toLowerCase().startsWith("ja")
    ? "ja"
    : "en";
}
export const isJapanese = () => language() === "ja";
export const tr = (english, japanese) => (isJapanese() ? japanese : english);
export function setLanguage(value) {
  preference = value === "ja" ? "ja" : "en";
  try {
    globalThis.window?.localStorage?.setItem(languageKey, preference);
  } catch {}
}
