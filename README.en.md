# Kotoba 言葉

<p align="center">
  <b>An offline-first JLPT vocabulary study desk for Japanese learners.</b><br />
  10,654 words · 18,215 example sentences · FSRS scheduling · five quiz types · Windows / Android / PWA
</p>

<p align="center">
  <img alt="license" src="https://img.shields.io/badge/license-MIT%20%2B%20CC%20BY--NC%204.0-blue" />
  <img alt="version" src="https://img.shields.io/badge/version-0.1.0-green" />
  <img alt="platforms" src="https://img.shields.io/badge/platform-Windows%20%7C%20Android%20%7C%20Web-8a5cf5" />
  <img alt="status" src="https://img.shields.io/badge/status-active-brightgreen" />
  <br />
  <img alt="CI" src="https://github.com/passlife02/kotoba/actions/workflows/ci.yml/badge.svg" />
  <img alt="Pages" src="https://github.com/passlife02/kotoba/actions/workflows/pages.yml/badge.svg" />
  <img alt="Release" src="https://img.shields.io/github/v/release/passlife02/kotoba" />
</p>

<p align="center">
  <a href="README.md">简体中文</a> ·
  <a href="https://passlife02.github.io/kotoba/">Live demo</a> ·
  <a href="https://github.com/passlife02/kotoba/releases/latest">Download</a> ·
  <a href="docs/USAGE.md">Usage</a> ·
  <a href="docs/FAQ.md">FAQ</a> ·
  <a href="CONTRIBUTING.md">Contributing</a>
</p>

![Learning desk](screenshots/dashboard-light.png)

## What is Kotoba?

Kotoba is a local-first Japanese study app built around one of the best open JLPT vocabulary datasets: 10,654 words, 18,215 example / related / antonym sentences, and 27,097 audio references. It combines a searchable lexicon, a "test-first" new-word flow, FSRS spaced repetition, five quiz formats, and a learning dashboard.

It ships as:

- a **Windows portable app** (Electron),
- an **Android APK** (Capacitor + native Japanese TTS),
- an **offline PWA** that can be installed from a browser,
- and a **server build** (`npm start`) that can play the original deck audio and connect to an OpenAI-compatible AI tutor.

## Why this project?

Most Japanese vocabulary tools force a trade-off:

- Anki decks have excellent content but weak lookup, statistics, and mobile ergonomics;
- mainstream apps have polished UX but closed word lists, ads, and subscriptions;
- online courses require a constant connection.

Kotoba keeps the content open and traceable, schedules reviews with FSRS, and ships the same UI as desktop, Android, and web builds. Learning data never leaves the device.

## Features

| Area | What it does |
| --- | --- |
| Dashboard | daily new/review rings, streak, JLPT progress, word of the day, heatmap, recent accuracy |
| Lexicon | search by kanji / kana / romaji / Chinese, filter by level, frequency, POS, status, favorites |
| New words | pre-test with an example-sentence blank and four definitions, reveal, four-button self-rating |
| Review | due queue, flip card (WAAPI, 7° overshoot), four ratings with next-interval labels |
| Quiz | JP→CN, CN→JP, listening, spelling, sentence fill; server-side grading in server mode, in-browser grading offline |
| Statistics | one-year heatmap, 7-day forecast, 14-day trend, mastery distribution, level progress, mistakes |
| AI tutor | OpenAI-compatible provider adapter; local dictionary explanation when no key is configured |
| Data | local SQLite (server) or IndexedDB (offline), JSON export, reset |
| Accessibility | keyboard shortcuts, reduced motion, responsive down to 390px |

## Install & run

### Option 1 — Windows portable app

Download `Kotoba-0.1.0-win-x64.exe` from the latest GitHub Release and double-click it. The build is unsigned, so Windows SmartScreen may ask for confirmation.

### Option 2 — Android APK

Download `Kotoba-0.1.0-android-debug.apk` from the latest Release, allow installation from unknown sources, and install. The APK is debug-signed; for store distribution, configure a release keystore (see [docs/PACKAGING.md](docs/PACKAGING.md)).

### Option 3 — PWA

Open **[https://passlife02.github.io/kotoba/](https://passlife02.github.io/kotoba/)** and use **Add to Home Screen**. After the first visit, the app and word data are cached for offline use.

### Option 4 — From source (server build)

Requires **Node.js 24+**.

```bash
git clone https://github.com/passlife02/kotoba.git
cd kotoba
npm install
npm run build
npm start
```

Open <http://127.0.0.1:5178>. The first start imports the word data (about 1 second).

Development:

```bash
npm run dev
# web http://127.0.0.1:5173
# API http://127.0.0.1:5178
```

Optional audio directory:

```bash
MEDIA_ROOT=/path/to/anki-jlpt-decks/deck-source/medias npm start
```

### Build the installers

```bash
npm run build:web        # offline PWA -> dist/
npm run desktop:build    # Windows portable exe -> release/
npm run android:sync     # Android project sync
cd android && ./gradlew assembleDebug
```

See [docs/PACKAGING.md](docs/PACKAGING.md) for Android SDK requirements, signing, SmartScreen, and GitHub Actions.

## Tech stack

- React 19 · TypeScript 5.9 · Vite 7 · custom CSS design system
- Express 5 · `node:sqlite` (WAL) for the server build
- `ts-fsrs` for FSRS scheduling
- Electron 45 · Capacitor 8 · `@capacitor-community/text-to-speech`
- IndexedDB + PWA Manifest/Service Worker for the offline build
- OpenAI-compatible `/chat/completions` behind a provider adapter

## Architecture

```text
src/                    React UI (shared by server and offline builds)
├─ components/          layout, word sheet, heatmap, search palette, flip card
├─ pages/               dashboard, lexicon, study, review, quiz, stats, tutor, settings
└─ lib/
   ├─ http-api.ts       server mode
   └─ local/            offline mode: IndexedDB, FSRS, quiz, stats
server/                 Express API, SQLite, FSRS, quiz, AI adapter
electron/               Electron main process (local static server + window)
android/                Capacitor Android project
data/                   jlpt.json, media manifest, runtime SQLite
screenshots/            real UI screenshots
tests/                  FSRS and kana unit tests
```

The server and offline builds implement the same `KotobaApi` contract, so every feature must have a counterpart in both `src/lib/http-api.ts` and `src/lib/local/backend.ts`.

## Data & license

- Words, sentences, definitions, and audio come from **egg rolls · JLPT N1–N5 一万词 v3.5** ([upstream](https://github.com/5mdld/anki-jlpt-decks)), licensed **CC BY-NC 4.0**.
- Project code is **MIT**.
- Because the content is non-commercial, the project and its installers are for **personal, non-commercial use only**. Do not sell the decks or bundle them into paid products.
- The UI is inspired by Sakurairo and VerbaGather; no protected assets or code were copied. See [docs/LICENSE_AUDIT.md](docs/LICENSE_AUDIT.md).

## Roadmap

Grammar, listening, reading, exam papers, a Flutter client, accounts and sync, and a content admin/MCP workflow. See [docs/ROADMAP.md](docs/ROADMAP.md).

## Contributing

Issues, corrections, and pull requests are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), and [SECURITY.md](SECURITY.md) first.

## Support

If Kotoba helps your Japanese study, a GitHub Star, a share, or a bug report is appreciated.

## Contact

- [GitHub Issues](https://github.com/passlife02/kotoba/issues)
- [GitHub Discussions](https://github.com/passlife02/kotoba/discussions)

## Acknowledgements

- egg rolls and all deck contributors.
- The FSRS and `ts-fsrs` community.
- Sakurairo and VerbaGather for design inspiration.
