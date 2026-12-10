import { isJapanese, tr } from "./locale.js";

// Compare typographic punctuation and full-width Latin input with their keyboard forms.
export function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFC")
    .replace(/[！-～]/gu, (key) =>
      String.fromCharCode(key.charCodeAt(0) - 0xfee0),
    )
    .replace(/[‘’]/gu, "'")
    .replace(/[“”]/gu, '"')
    .replace(/[–—‑]/gu, "-")
    .replace(/\s/gu, " ");
}

export class TypingSession {
  constructor(config) {
    this.config = config;
    this.items = config.items.flatMap((item) => {
      const text = normalizeText(item.text).replace(/ +/gu, " ").trim();
      return text ? [{ ...item, text, characters: Array.from(text) }] : [];
    });
    if (!this.items.length)
      throw new Error(
        tr(
          "This exercise has no text to type.",
          "この練習には入力する英文がありません。",
        ),
      );
    this.limit =
      config.mode === "timed"
        ? Math.max(1, Number(config.seconds) || 60) * 1000
        : 0;
    this.waitForNext = ["lesson", "dictation"].includes(config.mode);
    this.reset();
  }

  reset() {
    this.index = 0;
    this.cursor = 0;
    this.correct = 0;
    this.speedCharacters = 0;
    this.attempts = 0;
    this.completedItems = 0;
    this.encountered = 0;
    this.misses = Object.create(null);
    this.keyAttempts = Object.create(null);
    this.activeMs = 0;
    this.runningSince = null;
    this.resumeClock = false;
    this.paused = false;
    this.waiting = false;
    this.finished = false;
    this.revealedItems = 0;
    this.revealed = false;
  }

  get item() {
    return this.items[this.index];
  }
  get expected() {
    return this.item.characters[this.cursor];
  }

  elapsed(now) {
    const total =
      this.activeMs +
      (this.runningSince === null ? 0 : Math.max(0, now - this.runningSince));
    return this.limit ? Math.min(total, this.limit) : total;
  }

  stopClock(now) {
    this.activeMs = this.elapsed(now);
    this.runningSince = null;
  }

  tick(now) {
    if (this.limit && this.elapsed(now) >= this.limit) {
      this.stopClock(now);
      this.finished = true;
    }
    return this.finished;
  }

  pause(now) {
    if (this.tick(now) || this.paused) return;
    this.resumeClock = this.runningSince !== null;
    this.stopClock(now);
    this.paused = true;
  }

  resume(now) {
    if (!this.paused || this.finished) return;
    this.paused = false;
    if (this.resumeClock) this.runningSince = now;
    this.resumeClock = false;
  }

  advance() {
    if (this.paused || this.finished || !this.waiting) return;
    if (!this.limit && this.completedItems >= this.items.length) {
      this.finished = true;
      return;
    }
    this.index = (this.index + 1) % this.items.length;
    this.cursor = 0;
    this.waiting = false;
    this.revealed = false;
  }

  reveal() {
    if (this.config.mode !== "dictation" || this.revealed || this.waiting)
      return;
    this.revealed = true;
    this.revealedItems += 1;
  }

  press(key, now) {
    if (this.tick(now) || this.paused || this.waiting) return "ignored";
    const firstKey = this.runningSince === null;
    if (firstKey) this.runningSince = now;
    const expected = this.expected;
    this.attempts += 1;
    this.encountered = this.completedItems + 1;
    this.keyAttempts[expected] = (this.keyAttempts[expected] ?? 0) + 1;
    if (normalizeText(key) !== expected) {
      this.misses[expected] = (this.misses[expected] ?? 0) + 1;
      return "miss";
    }
    this.cursor += 1;
    this.correct += 1;
    // A fixed-duration test observes its entire scoring window. Untimed items
    // have no measured interval preceding the keystroke that starts the clock.
    if (this.limit || !firstKey) this.speedCharacters += 1;
    if (this.cursor < this.item.characters.length) return "correct";
    this.completedItems += 1;
    this.waiting = true;
    if (
      !this.limit &&
      (this.waitForNext || this.completedItems === this.items.length)
    )
      this.stopClock(now);
    if (!this.waitForNext) this.advance();
    return "item-complete";
  }

  speed(durationMs) {
    if (durationMs < 1) return null;
    return Math.round((this.speedCharacters * 12000) / durationMs);
  }

  result(now) {
    const durationMs = Math.round(this.elapsed(now));
    return {
      id: this.config.id,
      title: this.config.title,
      mode: this.config.mode,
      endedAt: new Date().toISOString(),
      durationMs,
      correct: this.correct,
      attempts: this.attempts,
      wpm: this.speed(durationMs),
      speedCharacters: this.speedCharacters,
      accuracy: this.attempts
        ? Math.round((100 * this.correct) / this.attempts)
        : 0,
      misses: { ...this.misses },
      keyAttempts: { ...this.keyAttempts },
      completedItems: this.completedItems,
      totalItems: this.limit ? this.encountered : this.items.length,
      revealedItems: this.revealedItems,
    };
  }
}

const MODES = {
  lesson: ["Course lesson", "教材レッスン"],
  drill: ["Skill drill", "キー練習"],
  timed: ["Timed test", "スピードテスト"],
  daily: ["Daily practice", "今日の練習"],
  review: ["Weak-key review", "苦手なキーの復習"],
  custom: ["Custom text", "自由練習"],
  dictation: ["Listening practice", "聞き取り練習"],
};
// English input positions on US and Japanese 106/109-key QWERTY keyboards.
const LAYOUTS = {
  us: [
    [
      "`~",
      "1!",
      "2@",
      "3#",
      "4$",
      "5%",
      "6^",
      "7&",
      "8*",
      "9(",
      "0)",
      "-_",
      "=+",
    ],
    [..."qwertyuiop", "[{", "]}", "\\|"],
    [..."asdfghjkl", ";:", "'\""],
    ["Shift", ..."zxcvbnm", ",<", ".>", "/?", "Shift"],
  ],
  jis: [
    [
      "1!",
      '2"',
      "3#",
      "4$",
      "5%",
      "6&",
      "7'",
      "8(",
      "9)",
      "0",
      "-=",
      "^~",
      "\\|",
    ],
    [..."qwertyuiop", "@`", "[{"],
    [..."asdfghjkl", ";+", ":*", "]}"],
    ["Shift", ..."zxcvbnm", ",<", ".>", "/?", "\\_", "Shift"],
  ],
};
const keyName = (key) => (key === " " ? tr("Space", "スペース") : key);
const clockLabel = (ms) =>
  `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

export function mountTrainer(root, config, { onFinish, onExit }) {
  const session = new TypingSession(config);
  const dictation = config.mode === "dictation";
  const controller = new AbortController();
  const events = { signal: controller.signal };
  let cleaned = false;
  let currentAudio = null;
  let currentSpeech = null;
  let audioRevision = 0;
  let composing = false;
  let compositionTask;
  let feedbackType = "";
  let keyboardVisible = config.preferences?.keyboard !== false;
  let clockInterval;
  root.innerHTML = `
    <section class="et-trainer" aria-labelledby="trainer-heading">
      <div class="et-session-nav">
        <button type="button" data-action="exit"><span aria-hidden="true">←</span> ${tr("Back", "戻る")}</button>
        <button type="button" data-action="pause"><span aria-hidden="true">Ⅱ</span> ${tr("Pause", "一時停止")}</button>
      </div>
      <header class="et-title"><p class="et-mode"></p><h1 id="trainer-heading"></h1></header>
      <section class="et-player" aria-label="${tr("Typing exercise", "タイピング練習")}">
        <div class="et-player-status">
          <span class="et-item-index"></span>
          <div class="et-meters">
            <span><b class="et-clock"></b> <small class="et-clock-kind"></small></span>
            <span><b class="et-wpm">—</b> <small>WPM</small></span>
            <span><b class="et-accuracy">—</b> <small>${tr("accuracy", "正確さ")}</small></span>
          </div>
        </div>
        <progress class="et-progress" aria-label="${tr("Session progress", "練習の進み具合")}" max="1" value="0"></progress>
        <div class="et-work">
          <div class="et-prompt" aria-hidden="true"><span class="et-done"></span><span class="et-caret"></span><span class="et-remaining"></span></div>
          <label for="trainer-input" class="et-input-label"></label>
          <input id="trainer-input" class="et-field" type="text" autocomplete="off" autocapitalize="off" autocorrect="off"
                 spellcheck="false" enterkeyhint="next" aria-describedby="trainer-target trainer-instruction">
          <span class="et-sr et-announcement" aria-atomic="true"><span class="et-announced-item"></span><span id="trainer-target"><span class="et-target-prefix"></span><span class="et-target-text" lang="en"></span></span></span>
          <span id="trainer-instruction" class="et-sr">${tr("Incorrect keys do not advance the cursor.", "正しいキーを入力すると次の文字に進みます。")}</span>
          <div class="et-feedback" role="status" aria-atomic="true"></div>
          <div class="et-actions">
            <div class="et-audio-controls">
              <button type="button" data-action="listen"><span aria-hidden="true">▷</span> ${tr("Listen", "音声を聞く")}</button>
              <label class="et-rate">
                <span class="et-sr">${tr("Audio speed", "再生速度")}</span>
                <select aria-label="${tr("Audio speed", "再生速度")}">
                  <option value="0.75">0.75×</option><option value="1" selected>1×</option><option value="1.25">1.25×</option>
                </select>
              </label>
            </div>
            <button type="button" data-action="reveal">${tr("Reveal text", "英文を表示")}</button>
            <button type="button" class="et-next" data-action="next"></button>
          </div>
          <p class="et-audio-message" role="status"></p>
        </div>
      </section>
      <div class="et-support">
        <section class="et-notes" aria-label="${tr("Language notes", "学習メモ")}">
          <div class="et-meaning"><h2>${tr("Meaning", "日本語訳")}</h2><p lang="ja"></p></div>
          <div class="et-study"><h2>${tr("Study note", "学習のポイント")}</h2><p lang="ja"></p></div>
        </section>
        <section class="et-guide">
          <div class="et-guide-head">
            <button type="button" data-action="keyboard" aria-controls="trainer-keyboard"></button>
            <label class="et-layout">
              <span class="et-sr">${tr("Keyboard layout", "キーボード配列")}</span>
              <select aria-label="${tr("Keyboard layout", "キーボード配列")}">
                <option value="us">${tr("US QWERTY", "英語配列 (US)")}</option>
                <option value="jis">${tr("Japanese JIS", "日本語配列 (JIS)")}</option>
              </select>
            </label>
          </div>
          <div id="trainer-keyboard"><p class="et-key-hint"></p><div class="et-keys" aria-hidden="true"></div></div>
        </section>
      </div>
      <section class="et-break" aria-labelledby="trainer-break" hidden>
        <h2 id="trainer-break"></h2><p class="et-break-message"></p>
        <div>
          <button type="button" class="et-primary" data-action="resume">${tr("Resume", "再開する")}</button>
          <button type="button" data-action="restart">${tr("Start over", "はじめから")}</button>
          <button type="button" data-action="leave">${tr("Leave session", "練習をやめる")}</button>
        </div>
      </section>
    </section>`;
  const ui = root.querySelector(".et-trainer");
  const $ = (selector) => ui.querySelector(selector);
  const action = (name) => $(`[data-action="${name}"]`);
  const field = $("#trainer-input");
  const getTime = () => performance.now();
  const autoListen = () => config.preferences?.sound === true || dictation;
  const focusField = () => field.focus({ preventScroll: true });
  // Some browsers populate the list asynchronously after the first request.
  window.speechSynthesis?.getVoices();
  const setFeedback = (message, type = "") => {
    feedbackType = type;
    const node = $(".et-feedback");
    if (node.textContent !== message) node.textContent = message;
    node.dataset.type = type;
    $(".et-prompt").classList.toggle("et-has-error", type === "miss");
  };
  $(".et-mode").textContent = tr(
    ...(MODES[config.mode] ?? ["Practice", "練習"]),
  );
  $("#trainer-heading").textContent = config.title;
  field.placeholder = tr("Start typing…", "ここに入力…");
  $(".et-clock-kind").textContent = session.limit
    ? tr("left", "残り")
    : tr("active", "練習時間");
  $(".et-input-label").textContent = dictation
    ? tr("Type what you hear", "聞こえた英文を入力")
    : tr("Type the English text", "英文を入力");
  let keyboardKeys = [];
  const layoutSelect = $(".et-layout select");
  layoutSelect.value = isJapanese() ? "jis" : "us";
  function buildKeyboard() {
    keyboardKeys = [];
    $(".et-keys").replaceChildren();
    for (const row of [...LAYOUTS[layoutSelect.value], ["Space"]]) {
      const rowNode = document.createElement("div");
      for (const key of row) {
        const cap = document.createElement("span");
        cap.textContent =
          key === "Space" || key === "Shift" ? key : key[0].toUpperCase();
        if (key === "Space" || key === "Shift")
          cap.className = `et-${key.toLowerCase()}`;
        rowNode.append(cap);
        keyboardKeys.push([key, cap]);
      }
      $(".et-keys").append(rowNode);
    }
  }
  buildKeyboard();
  layoutSelect.addEventListener(
    "change",
    () => {
      buildKeyboard();
      renderKeys();
    },
    events,
  );

  function stopAudio() {
    audioRevision++;
    if (currentAudio) {
      currentAudio.pause();
      currentAudio = null;
    }
    if (currentSpeech) {
      window.speechSynthesis?.cancel();
      currentSpeech = null;
    }
  }

  function playAudio() {
    stopAudio();
    $(".et-audio-message").textContent = "";
    const revision = audioRevision;
    const rate = Number($(".et-rate select").value);
    const fallback = () => {
      if (revision !== audioRevision || cleaned) return;
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
        $(".et-audio-message").textContent = dictation
          ? tr(
              "Audio is unavailable. Reveal the text to continue.",
              "音声を再生できません。「英文を表示」を押すと練習を続けられます。",
            )
          : tr(
              "Audio is unavailable on this device.",
              "この端末では音声を再生できません。",
            );
        return;
      }
      const voice = window.speechSynthesis
        .getVoices()
        .find((v) => v.localService && /^en([-_]|$)/i.test(v.lang));
      if (!voice) {
        $(".et-audio-message").textContent = dictation
          ? tr(
              "No local English voice is available. Reveal the text to continue.",
              "この端末には英語の読み上げ音声がありません。「英文を表示」を押すと練習を続けられます。",
            )
          : tr(
              "No local English voice is available on this device.",
              "この端末には英語の読み上げ音声がありません。",
            );
        return;
      }
      currentSpeech = new SpeechSynthesisUtterance(session.item.text);
      currentSpeech.lang = voice.lang;
      currentSpeech.voice = voice;
      currentSpeech.rate = rate;
      currentSpeech.onerror = () => {
        if (revision !== audioRevision || cleaned) return;
        $(".et-audio-message").textContent = dictation
          ? tr(
              "Audio could not play. Try Listen or reveal the text.",
              "再生できませんでした。もう一度「音声を聞く」を押すか、英文を表示してください。",
            )
          : tr(
              "Audio could not play. Try Listen again.",
              "再生できませんでした。もう一度「音声を聞く」を押してください。",
            );
      };
      window.speechSynthesis.speak(currentSpeech);
    };
    if (session.item.audio_url) {
      currentAudio = new Audio(session.item.audio_url);
      currentAudio.playbackRate = rate;
      currentAudio.play().catch((error) => {
        if (revision !== audioRevision || cleaned) return;
        if (error.name === "NotAllowedError")
          $(".et-audio-message").textContent = tr(
            "Press Listen to play the recording.",
            "「音声を聞く」を押すと録音を再生します。",
          );
        else fallback();
      });
    } else {
      fallback();
    }
  }

  function renderClock() {
    const now = getTime();
    if (session.tick(now)) {
      finish();
      return;
    }
    const elapsed = session.elapsed(now);
    $(".et-wpm").textContent =
      elapsed < 1000 ? "—" : String(session.speed(elapsed));
    $(".et-clock").textContent = clockLabel(
      session.limit
        ? Math.ceil((session.limit - elapsed) / 1000) * 1000
        : elapsed,
    );
    $(".et-progress").value = session.limit
      ? elapsed / session.limit
      : session.completedItems / session.items.length;
  }

  function renderKeys() {
    const guideButton = action("keyboard");
    const hidden = dictation && !session.revealed && !session.waiting;
    guideButton.textContent = keyboardVisible
      ? tr("Hide keyboard guide", "キーボードガイドを閉じる")
      : tr("Show keyboard guide", "キーボードガイドを開く");
    guideButton.setAttribute("aria-expanded", String(keyboardVisible));
    $("#trainer-keyboard").hidden = !keyboardVisible;
    $(".et-layout").hidden = !keyboardVisible;
    if (!keyboardVisible) return;
    const next = hidden || session.waiting ? undefined : session.expected;
    const shifted =
      Boolean(next) &&
      (/[A-Z]/u.test(next) ||
        keyboardKeys.some(([key]) => key.length === 2 && key[1] === next));
    $(".et-key-hint").textContent = next
      ? `${tr("Next key", "次のキー")} · ${keyName(next)}`
      : hidden
        ? tr(
            "Listen for the next character.",
            "音声を聞いて、次の文字を入力しましょう。",
          )
        : tr("Item complete", "入力できました");
    for (const [key, cap] of keyboardKeys) {
      const active =
        Boolean(next) &&
        (key === "Shift"
          ? shifted
          : key === "Space"
            ? next === " "
            : key.includes(next.toLowerCase()));
      cap.classList.toggle("et-lit", active);
      if (key.length === 2)
        cap.textContent = (next === key[1] ? key[1] : key[0]).toUpperCase();
    }
  }

  function renderPrompt() {
    const hidden = dictation && !session.revealed && !session.waiting;
    const { text, characters } = session.item;
    const prefix = session.waiting
      ? text
      : characters.slice(0, session.cursor).join("");
    if (field.value !== prefix) field.value = prefix;
    field.readOnly = session.waiting;
    $(".et-done").textContent = prefix;
    $(".et-caret").textContent = session.waiting
      ? ""
      : hidden
        ? "·"
        : session.expected === " "
          ? "␣"
          : session.expected;
    $(".et-remaining").textContent = hidden
      ? prefix
        ? ""
        : tr(" Listen, then type", " 音声を聞いて入力しましょう")
      : characters.slice(session.cursor + 1).join("");
    $(".et-prompt").classList.toggle("et-masked", hidden);
    const targetPrefix = hidden
      ? tr(
          "Listen to the recording and type what you hear.",
          "音声を聞いて、聞こえた英文を入力してください。",
        )
      : tr("Target: ", "入力する英文：");
    // Keep the live region quiet while typing. A new item or reveal announces the target once.
    const prefixNode = $(".et-target-prefix");
    const textNode = $(".et-target-text");
    const targetText = hidden ? "" : text;
    if (prefixNode.textContent !== targetPrefix)
      prefixNode.textContent = targetPrefix;
    if (textNode.textContent !== targetText) textNode.textContent = targetText;
    action("reveal").hidden = !hidden;
    action("next").hidden = !session.waitForNext || !session.waiting;
    action("next").textContent =
      session.index + 1 === session.items.length
        ? tr("Finish session ↵", "練習を終える ↵")
        : tr("Next item ↵", "次の問題へ ↵");
    $(".et-accuracy").textContent = session.attempts
      ? `${Math.round((session.correct * 100) / session.attempts)}%`
      : "—";
    renderKeys();
    const prompt = $(".et-prompt");
    const caret = $(".et-caret");
    if (
      caret.offsetTop < prompt.scrollTop ||
      caret.offsetTop + caret.offsetHeight >
        prompt.scrollTop + prompt.clientHeight
    )
      prompt.scrollTop = Math.max(0, caret.offsetTop - prompt.clientHeight / 3);
  }

  function renderItem() {
    stopAudio();
    const displayIndex = session.limit
      ? session.completedItems + 1
      : session.index + 1;
    $(".et-item-index").textContent = session.limit
      ? tr(`Passage ${displayIndex}`, `第${displayIndex}問`)
      : tr(
          `Item ${displayIndex} of ${session.items.length}`,
          `${displayIndex} / ${session.items.length} 問`,
        );
    $(".et-announced-item").textContent =
      $(".et-item-index").textContent + tr(". ", "。");
    $(".et-audio-controls").hidden =
      !session.item.audio_url && !window.speechSynthesis && !dictation;
    $(".et-audio-message").textContent = "";
    const meaning = session.item.ja;
    const note = session.item.study_note;
    $(".et-meaning").hidden = !meaning;
    $(".et-meaning p").textContent = meaning ?? "";
    $(".et-study").hidden =
      !note || (dictation && !session.revealed && !session.waiting);
    $(".et-study p").textContent = note ?? "";
    $(".et-study p").lang =
      /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(note ?? "")
        ? "ja"
        : "en";
    $(".et-notes").hidden = $(".et-study").hidden && $(".et-meaning").hidden;
    setFeedback(
      !session.attempts
        ? session.limit
          ? tr(
              "The timer starts with your first key.",
              "最初のキーを押すと計測が始まります。",
            )
          : tr("Type at your own pace.", "自分のペースで入力しましょう。")
        : "",
    );
    $(".et-prompt").scrollTop = 0;
    renderPrompt();
    renderClock();
    if (autoListen() && (dictation || session.item.audio_url)) playAudio();
  }

  function finish() {
    if (cleaned) return;
    const result = session.result(getTime());
    cleanup();
    onFinish(result);
  }

  function setBreak(paused, exiting = false) {
    if (paused) session.pause(getTime());
    else session.resume(getTime());
    if (session.finished) {
      finish();
      return;
    }
    $(".et-player").hidden = paused;
    $(".et-support").hidden = paused;
    $(".et-break").hidden = !paused;
    $(".et-session-nav").hidden = paused;
    if (paused) {
      stopAudio();
      $("#trainer-break").textContent = exiting
        ? tr("Leave this session?", "練習をやめますか？")
        : tr("Session paused", "一時停止中");
      $(".et-break-message").textContent = exiting
        ? tr(
            "This unfinished session will not appear in your history.",
            "練習の途中でやめると、今回の記録は残りません。",
          )
        : tr(
            "Resume to keep typing from the same place. The clock is paused.",
            "時間の計測を止めました。「再開する」を押すと続きから練習できます。",
          );
      action("resume").focus();
    } else {
      renderClock();
      focusField();
    }
  }

  function advance() {
    if (!session.waiting || session.paused) return;
    session.advance();
    if (session.finished) {
      finish();
      return;
    }
    renderItem();
    focusField();
  }

  function readInput() {
    if (composing || cleaned || session.paused || session.waiting) return;
    const oldPrefix = session.item.characters.slice(0, session.cursor).join("");
    const value = normalizeText(field.value);
    if (!value.startsWith(oldPrefix)) {
      renderPrompt();
      return;
    }
    const typed = Array.from(value.slice(oldPrefix.length));
    if (!typed.length) return;
    let outcome;
    for (const char of typed) {
      outcome = session.press(char, getTime());
      if (session.finished) {
        finish();
        return;
      }
      if (outcome === "item-complete") {
        if (session.waiting) {
          renderPrompt();
          setFeedback(
            tr(
              "Item complete. Press Enter to continue.",
              "入力できました。Enter キーで次へ進めます。",
            ),
            "success",
          );
          $(".et-study").hidden = !session.item.study_note;
          $(".et-notes").hidden = !session.item.ja && !session.item.study_note;
        } else {
          renderItem();
        }
        // A composition or replacement targets only the item visible when it began.
        break;
      }
    }
    if (outcome === "miss") {
      const guidance =
        dictation && !session.revealed
          ? tr(
              "Listen again or reveal the text.",
              "もう一度聞くか、英文を表示してください。",
            )
          : tr(
              `Try ${keyName(session.expected)}.`,
              `「${keyName(session.expected)}」を入力してください。`,
            );
      setFeedback(
        `${tr("Incorrect key. ", "キーが違います。")}${guidance}`,
        "miss",
      );
    } else if (
      outcome === "correct" &&
      (feedbackType || $(".et-feedback").textContent)
    ) {
      setFeedback("");
    }
    renderPrompt();
    renderClock();
  }

  field.addEventListener(
    "compositionstart",
    () => {
      composing = true;
    },
    events,
  );
  field.addEventListener(
    "compositionend",
    () => {
      composing = false;
      clearTimeout(compositionTask);
      compositionTask = setTimeout(readInput, 0);
    },
    events,
  );
  field.addEventListener(
    "input",
    (e) => {
      if (!e.isComposing) readInput();
    },
    events,
  );
  field.addEventListener(
    "beforeinput",
    (e) => {
      if (composing || e.isComposing) return;
      if (/^delete|^history|^insertFrom(Paste|Drop|Yank)/u.test(e.inputType)) {
        e.preventDefault();
        return;
      }
      if (!session.waiting)
        field.setSelectionRange(field.value.length, field.value.length);
    },
    events,
  );
  for (const eventName of ["paste", "drop"])
    field.addEventListener(eventName, (e) => e.preventDefault(), events);
  field.addEventListener(
    "keydown",
    (e) => {
      if (e.isComposing || composing || e.keyCode === 229) return;
      if (e.key === "Enter") {
        e.preventDefault();
        advance();
      }
    },
    events,
  );
  $(".et-prompt").addEventListener("click", focusField, events);
  ui.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && !e.isComposing && !composing && !e.repeat) {
        e.preventDefault();
        setBreak(!session.paused);
      }
    },
    events,
  );
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden && !session.paused) setBreak(true);
    },
    events,
  );
  ui.addEventListener(
    "click",
    (e) => {
      const button = e.target.closest("[data-action]");
      if (!button) return;
      switch (button.dataset.action) {
        case "listen":
          playAudio();
          focusField();
          break;
        case "reveal":
          session.reveal();
          $(".et-study").hidden = !session.item.study_note;
          $(".et-notes").hidden = !session.item.ja && !session.item.study_note;
          renderPrompt();
          focusField();
          break;
        case "next":
          advance();
          break;
        case "keyboard":
          keyboardVisible = !keyboardVisible;
          renderKeys();
          break;
        case "pause":
          setBreak(true);
          break;
        case "resume":
          setBreak(false);
          break;
        case "restart":
          session.reset();
          setBreak(false);
          renderItem();
          break;
        case "exit":
          if (session.attempts) {
            setBreak(true, true);
            break;
          } // A fresh session can close immediately.
        case "leave":
          cleanup();
          onExit();
          break;
      }
    },
    events,
  );
  function cleanup() {
    cleaned = true;
    controller.abort();
    clearTimeout(compositionTask);
    clearInterval(clockInterval);
    stopAudio();
  }
  renderItem();
  focusField();
  $(".et-announcement").setAttribute("aria-live", "polite");
  clockInterval = setInterval(renderClock, 200);
  return cleanup;
}
