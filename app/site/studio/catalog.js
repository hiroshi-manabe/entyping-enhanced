import { tr } from "./locale.js";

/* Original English prompts with Japanese glosses for independent practice. */
const passages = [
  [
    "The morning train",
    "朝の電車",
    [
      ["The sky is still pink.", "空はまだピンク色です。"],
      ["I wait for the train with my sister.", "妹と一緒に電車を待ちます。"],
      ["She finds a seat by the window.", "妹は窓側の席を見つけます。"],
      ["We watch the river slide past.", "川が流れ去るのを一緒に眺めます。"],
    ],
  ],
  [
    "At the library",
    "図書館で",
    [
      ["This room is quiet.", "この部屋は静かです。"],
      ["I look for a book about the sea.", "海についての本を探します。"],
      ["A small map falls out of the book.", "本から小さな地図が落ちます。"],
      ["Who drew the island in blue?", "誰がその島を青で描いたのでしょう。"],
    ],
  ],
  [
    "Rain after school",
    "放課後の雨",
    [
      ["It starts to rain.", "雨が降り始めます。"],
      ["My friend opens her green umbrella.", "友達が緑色の傘を開きます。"],
      ["We step around a deep puddle.", "深い水たまりをよけて歩きます。"],
      [
        "Our shoes are wet, but we laugh.",
        "靴はぬれていますが、私たちは笑います。",
      ],
    ],
  ],
  [
    "A picnic plan",
    "ピクニックの計画",
    [
      ["Let's eat outside today.", "今日は外で食べましょう。"],
      [
        "I pack two rice balls and an apple.",
        "おにぎり二つとりんごを一つ詰めます。",
      ],
      [
        "Ken brings cold tea in a bottle.",
        "ケンは水筒に冷たいお茶を入れてきます。",
      ],
      [
        "We sit under the big oak tree.",
        "私たちは大きなオークの木の下に座ります。",
      ],
    ],
  ],
  [
    "The art room",
    "美術室で",
    [
      ["I mix blue and yellow.", "青と黄色を混ぜます。"],
      ["The paint turns a bright green.", "絵の具が明るい緑色になります。"],
      ["I add a tiny frog to my picture.", "絵に小さなカエルを描き足します。"],
      ["Can you find it in the grass?", "草むらの中に見つけられますか。"],
    ],
  ],
  [
    "A new recipe",
    "新しいレシピ",
    [
      ["Dad cuts an onion.", "父が玉ねぎを切ります。"],
      ["I wash the beans in cold water.", "私は冷たい水で豆を洗います。"],
      [
        "We stir the soup with a wooden spoon.",
        "木のスプーンでスープをかき混ぜます。",
      ],
      ["It smells good already!", "もういいにおいがします。"],
    ],
  ],
  [
    "In the garden",
    "庭で",
    [
      ["A leaf moves in the wind.", "葉が風に揺れます。"],
      [
        "One bee visits the purple flowers.",
        "一匹のハチが紫色の花にやってきます。",
      ],
      ["I sit very still and watch.", "私はじっと座って見守ります。"],
      [
        "Soon another bee joins the first.",
        "やがてもう一匹のハチがやってきます。",
      ],
    ],
  ],
  [
    "Postcards",
    "絵はがき",
    [
      ["I choose a card with a fox.", "キツネの絵のはがきを選びます。"],
      ["I write the date in the corner.", "隅に日付を書きます。"],
      ["Dear Yui, how was your trip?", "ユイへ、旅行はどうでしたか。"],
      [
        "I hope you can visit us soon.",
        "近いうちに遊びに来てくれるとうれしいです。",
      ],
    ],
  ],
  [
    "The night sky",
    "夜空",
    [
      ["The moon looks very close.", "月がとても近くに見えます。"],
      ["We turn off the light by the door.", "ドアのそばの明かりを消します。"],
      ["How many stars can you see?", "星はいくつ見えますか。"],
      [
        "I lose count and start again.",
        "数が分からなくなって、もう一度数え始めます。",
      ],
    ],
  ],
  [
    "On the team",
    "チームの試合",
    [
      ["Our match begins at noon.", "私たちの試合は正午に始まります。"],
      [
        "I tie my shoes and join my team.",
        "靴ひもを結んでチームに合流します。",
      ],
      [
        "The ball rolls right to my feet.",
        "ボールが私の足元へ転がってきます。",
      ],
      ["I pass it to my friend on the left.", "左側にいる友達にパスします。"],
    ],
  ],
  [
    "Before the show",
    "開演前",
    [
      ["My jacket has a broken zip.", "ジャケットのファスナーが壊れています。"],
      [
        "May I borrow your blue one?",
        "あなたの青いジャケットを借りてもいいですか。",
      ],
      ["The music starts at six.", "音楽は6時に始まります。"],
      [
        "We reach the hall just in time.",
        "私たちはぎりぎりでホールに着きます。",
      ],
    ],
  ],
  [
    "At the bakery",
    "パン屋で",
    [
      ["There is a queue by the door.", "店の入り口に人が並んでいます。"],
      [
        "That round loaf smells wonderful.",
        "あの丸いパンはとてもいい香りがします。",
      ],
      ["I'll take two rolls, please.", "ロールパンを二つください。"],
      ["We share them on the way home.", "帰り道に二人で分けて食べます。"],
    ],
  ],
];

const scenes = passages.map(([title, jaTitle, lines]) => ({
  get title() {
    return tr(title, jaTitle);
  },
  items: lines.map(([text, ja]) => ({ text, ja })),
}));

const stages = [
  [
    "Home keys",
    "ホームキー",
    "Find F and J by touch, then reach for D and K.",
    "FとJの突起を指先で探し、そこからDとKへ指を伸ばしましょう。",
    ["ff jj", "fj jf", "dd kk", "fd jk", "dj fk", "fjd kdj"],
  ],
  [
    "Home row",
    "ホームポジション",
    "Reach sideways from the home keys.",
    "ホームポジションから横に指を伸ばして打ちましょう。",
    [
      "aa ss ll",
      "as sad",
      "ask dad",
      "lad fall",
      "a sad lad",
      "dad adds a salad",
    ],
  ],
  [
    "Top row",
    "上の段",
    "Reach up for a letter, then return to the home row.",
    "上の段の文字を打ったら、指をホームポジションに戻しましょう。",
    [
      "we to it",
      "query",
      "quiet water",
      "write a reply",
      "we wait for you",
      "a little poetry",
    ],
  ],
  [
    "Bottom row",
    "下の段",
    "Bring the lower row into familiar words.",
    "身近な単語を打ちながら、下の段のキーに慣れましょう。",
    [
      "zinc box",
      "mix and zip",
      "very calm",
      "a brown fox",
      "move back",
      "bring a blue mug",
    ],
  ],
  [
    "Capital letters",
    "大文字",
    "Use Shift for names and the start of a sentence.",
    "名前の先頭や文のはじめでは、Shiftを押しながら文字キーを押します。",
    [
      "I am Ken",
      "Yui and Jun",
      "Lake Biwa",
      "Visit Kyoto",
      "May I help",
      "We read English",
    ],
  ],
  [
    "Sentence marks",
    "英文の句読点",
    "Keep a steady pace through commas, quotes and endings.",
    "コンマや引用符、文末の記号も、あわてずに打ちましょう。",
    [
      "Hi, Ken.",
      "I'm ready.",
      "How are you?",
      "Yes, please!",
      "It's Yui's hat.",
      '"See you," he said.',
    ],
  ],
  [
    "Numbers and time",
    "数字と時刻",
    "Read dates, prices and times before you type.",
    "日付や値段、時刻をよく見てから入力しましょう。",
    [
      "Room 305",
      "18 students",
      "7:42 am",
      "June 9, 2026",
      "4 + 3 = 7",
      "Bring $5.80.",
    ],
  ],
  [
    "Everyday symbols",
    "よく使う記号",
    "Locate symbols on your own keyboard layout.",
    "自分のキーボードで、それぞれの記号の位置を確かめましょう。",
    ["A/B", "a_b.txt", "two (2)", "high-five", "you@example.com", "#4 & #5"],
  ],
];

export const foundations = stages.map(
  ([title, jaTitle, note, jaNote, lines], index) => ({
    id: "stage-" + (index + 1),
    get label() {
      return tr(title, jaTitle);
    },
    get subtitle() {
      return tr(note, jaNote);
    },
    items: lines.map((text) => ({
      text,
      get study_note() {
        return tr(note, jaNote);
      },
    })),
  }),
);

// The pace check always starts with the same material for a given duration.
const benchmark = scenes.flatMap((scene, index) =>
  scene.items.map(
    (_, line) => scenes[(index + line * 3) % scenes.length].items[line],
  ),
);
const allPrompts = [
  ...scenes.flatMap((scene) => scene.items),
  ...foundations.flatMap((stage) => stage.items),
];

function dayNumber(date) {
  return Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000,
  );
}

function localDateId(date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((value) => String(value).padStart(2, "0"))
    .join("-");
}

function localDay(value) {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day);
  }
  return value ? new Date(value) : new Date();
}

function recentMisses(history) {
  const mistakes = new Map();
  const attempts = new Map();
  const recent = [...history]
    .sort((a, b) =>
      String(b.endedAt ?? "").localeCompare(String(a.endedAt ?? "")),
    )
    .slice(0, 15);
  recent.forEach((result, rank) => {
    const weight = 0.82 ** rank;
    for (const [key, count] of Object.entries(result.keyAttempts ?? {})) {
      if (Number.isFinite(count) && count > 0)
        attempts.set(key, (attempts.get(key) ?? 0) + count * weight);
    }
    for (const [key, count] of Object.entries(result.misses ?? {})) {
      if (
        [...key].length !== 1 ||
        !Number.isFinite(count) ||
        count <= 0 ||
        /[\p{C}]/u.test(key)
      )
        continue;
      mistakes.set(key, (mistakes.get(key) ?? 0) + count * weight);
      if (!result.keyAttempts?.[key])
        attempts.set(key, (attempts.get(key) ?? 0) + count * weight);
    }
  });
  // Four additional opportunities moderate the influence of a single rare typo.
  const score = ([key, misses]) => misses / ((attempts.get(key) ?? misses) + 4);
  return [...mistakes]
    .sort((a, b) => score(b) - score(a))
    .slice(0, 3)
    .map(([key]) => key);
}

function reviewConfig(history) {
  const focusKeys = recentMisses(history);
  if (!focusKeys.length) {
    return {
      id: "review-baseline",
      title: tr("Accuracy warm-up", "正確さのウォームアップ"),
      mode: "review",
      focusKeys,
      items: [
        ["I can see a small boat.", "小さな船が見えます。"],
        ["We walk to school.", "私たちは歩いて学校に行きます。"],
        ["Can I sit here?", "ここに座ってもいいですか。"],
        ["Yes, of course.", "はい、もちろんです。"],
      ].map(([text, ja]) => ({ text, ja })),
    };
  }
  const chosen = [];
  for (const key of focusKeys) {
    const occurrences = (text) =>
      [...text].filter((character) => character === key).length;
    const matches = allPrompts
      .filter((item) => !chosen.includes(item) && occurrences(item.text))
      .map((item) => ({ item, count: occurrences(item.text) }))
      .sort((a, b) => b.count - a.count);
    if (matches.length) {
      chosen.push(...matches.slice(0, 2).map((match) => match.item));
    } else {
      chosen.push({
        text: [key, key, key, key].join(" "),
        study_note: tr(
          "Locate the highlighted key and repeat it slowly.",
          "次に押すキーを確かめて、ゆっくり繰り返しましょう。",
        ),
      });
    }
  }
  return {
    id: "targeted-review",
    title: tr("Targeted review", "苦手なキーの復習"),
    mode: "review",
    focusKeys,
    items: chosen,
  };
}

export function buildExercise(kind, history = [], options = {}) {
  if (kind === "daily") {
    const date = localDay(options.date);
    if (Number.isNaN(date.getTime()))
      throw new Error(
        tr("Choose a valid date.", "正しい日付を指定してください。"),
      );
    const number = dayNumber(date);
    const scene =
      scenes[((number % scenes.length) + scenes.length) % scenes.length];
    return {
      id: "daily-" + localDateId(date),
      title: tr("Daily warm-up", "今日の腕ならし"),
      topic: scene.title,
      mode: kind,
      items: scene.items,
    };
  }
  if (kind === "timed") {
    const seconds = Number(options.seconds ?? 60);
    if (!Number.isInteger(seconds) || seconds < 1 || seconds > 3600)
      throw new Error(
        tr(
          "Choose a duration of 1 to 3600 seconds.",
          "練習時間を1秒から3600秒の間で指定してください。",
        ),
      );
    return {
      id: "timed-" + seconds,
      title: tr(seconds + "-second pace check", seconds + "秒スピードテスト"),
      mode: kind,
      seconds,
      items: benchmark,
    };
  }
  if (kind === "review") return reviewConfig(history);
  if (kind === "drill") {
    const finished = new Set(
      history
        .filter(
          (result) =>
            result.mode === "drill" &&
            result.totalItems > 0 &&
            result.completedItems >= result.totalItems,
        )
        .map((result) => result.id),
    );
    const next = foundations.findIndex((stage) => !finished.has(stage.id));
    const index = options.level ?? (next >= 0 ? next : 0);
    const stage = foundations[index];
    if (!stage)
      throw new Error(
        tr(
          "Choose a keyboard stage from the library.",
          "ライブラリからキー練習の段階を選んでください。",
        ),
      );
    return {
      id: stage.id,
      title: stage.label,
      mode: kind,
      items: stage.items,
      next:
        index + 1 < foundations.length
          ? () => buildExercise("drill", history, { level: index + 1 })
          : undefined,
    };
  }
  if (kind === "custom") {
    const text = String(options.text ?? "").trim();
    if (!text)
      throw new Error(
        tr(
          "Enter some text to practice.",
          "練習したい文章を入力してください。",
        ),
      );
    // Copy rows as separate prompts. Collapse line-wrap and tab whitespace to ordinary spaces.
    const items = text
      .split(/\r\n|[\r\n]/)
      .map((line) => line.trim().replace(/\s+/gu, " "))
      .filter(Boolean)
      .map((text) => ({ text }));
    return {
      id: "custom",
      title: String(options.title || tr("Custom text", "好きな文章で練習")),
      mode: kind,
      items,
    };
  }
  throw new Error(
    tr("Unknown exercise type.", "この練習の種類には対応していません。"),
  );
}
