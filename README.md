# Entyping Enhanced

A local-first English typing studio for Japanese learners. Type a daily passage, follow a bilingual course, or listen to a recording and write what you hear. Both the interface and the keyboard guide can adapt to a Japanese learner’s setup.

[Open the public studio](https://entyping-enhanced.manabe-hiroshi.workers.dev/).

## Run the studio

From this directory, run the following with Python 3.9+ installed.

```sh
python3 scripts/dev_server.py
```

Open [the local studio](http://127.0.0.1:4173/). You can also run `npm run dev`. The app runs in the browser with no account or API keys. It starts in English or Japanese according to the browser language. Use **Settings → Display language** to change it.

## Choose a practice session

| Practice | What it does |
| --- | --- |
| Daily warm-up | Four short sentences from a rotating set of bilingual scenes. Everyone using the same local date gets the same exercise. |
| Keyboard foundations | Eight stages progress from the home row through words, capitals, punctuation and numbers. The studio opens the first unfinished stage. The library lets you pick any stage. |
| Course lessons | The bundled course provides 500 English prompts across 10 units and 50 parts, each with a Japanese meaning, study note and recorded audio. Search the text or Japanese meaning, choose a part, then type at your own pace. |
| Dictation | Listen, type, replay at a different speed, or reveal the sentence. Results record how often you revealed the English text. |
| Speed test | Choose 15, 30, 60 or 120 seconds. Each duration uses a repeatable passage sequence. Compare like-for-like results in Progress. |
| Mistake review | Recent errors and attempts identify up to three expected keys that need practice. Review from a result to work on that session’s misses, or from the studio to use recent history. A new learner starts with an accuracy warm-up. |
| Custom text | Paste your own passage. Each nonempty line becomes a prompt. The progress backup contains the score and expected-key counts. The passage stays out of the backup. |

The player highlights the next character and shows a written correction after a mistake. Toggle the US/JIS QWERTY guide as needed. Japanese full-width Latin letters and common typographic punctuation are accepted. **Esc** pauses. After a course sentence, **Enter** advances when you are ready. Leaving the browser tab pauses the session.

## Read your results

Accuracy divides correct characters by all printable attempts. A wrong key counts even after you correct it. WPM uses five measured correct characters per standardized word, including spaces and punctuation. A timed test runs from the first attempt until its active time limit. In untimed practice the first correct key that starts a clock segment has no measured interval and is excluded from its speed numerator. In a course, reading between items is excluded. A dash means there was insufficient timing evidence.

Progress shows the last week of activity, a personal daily goal, practice streak, missed keys, and a filterable history. The speed chart compares runs of the same benchmark. Settings exports and imports studio results and preferences as JSON. Import merges completed sessions, making the same backup safe to import twice.

## Use your own course

In **Library → Manage sources**, enter a URL to a compatible Entyping JSON package. The package contains a `content` descriptor, `units`, `parts` and `items`. Items have English `text` and can include `ja`, `study_note` and `audio_url`. Relative recordings resolve against the dataset URL. Cross-origin hosts must permit the browser to fetch the JSON. The [500-sentence dataset](content/jhs1_typing_500/content.json) is a working example.

The studio reads same-origin original source registrations and recognizes classic part records. **Classic Entyping** in the footer opens the upstream player with its original saved data and practice routes. Browser storage belongs to the site origin. Keep a backup when changing browsers or hosts and re-register any external course URLs in the new browser.

## Build and test

Development and static builds use Python’s standard library. Node.js 20+ is needed for the test commands.

```sh
npm ci
npm test
npx playwright install chromium
npm run test:browser
npm run build
npm run preview
```

Open [the production preview](http://127.0.0.1:4174/). The static build works at a domain root or under a project subdirectory. On HTTPS or localhost its service worker caches the studio, the bundled course index and the built-in exercises after the first online visit. Bundled sentence recordings become available offline after playback. External course availability depends on its host. The development server serves live source files.

The browser suite builds its own production site under a project subdirectory. It covers actual input, audio, timing, persistence, localization, mobile layout, content packages, and offline replay. To exercise Firefox or WebKit as well, run `npx playwright install firefox webkit` and `npm run test:browser -- --browser=all`. On Linux CI use Playwright’s `--with-deps` installation option.

## Publish an update

From the repository root, run `npm run build` and then `npx wrangler deploy` with access to the project’s Cloudflare account. The Worker serves the files in `dist/`.

## Research and origin

The [research report](docs/research.md) connects motor-learning studies, text-entry measurement, Japanese English learning, existing tutors and accessibility guidance to design decisions and test scenarios. It also describes a classroom evaluation for measuring learning gains.

The studio builds on Entyping’s original player. The public build includes the 500-sentence course and keyboard foundations. A live installation can offer additional material through compatible course packages.
