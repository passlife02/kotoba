# Contributing to Kotoba

Thanks for taking the time to contribute. Kotoba is a small, local-first project; issues, corrections, tests, and documentation improvements are all valuable.

Before starting, please read:

- [README.md](README.md) / [README.en.md](README.en.md)
- [AGENTS.md](AGENTS.md) — architecture and development rules
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)
- [SECURITY.md](SECURITY.md)

## Ways to help

- Report reproducible bugs with the issue template.
- Correct a word, definition, pitch accent, or example sentence (include the word and source).
- Add tests or improve the offline/server parity.
- Improve accessibility, keyboard navigation, and mobile layout.
- Write documentation, packaging notes, or screenshots.
- Propose a new learning feature in Discussions before opening a large PR.

## Development setup

Requirements: Node.js 24+, npm 11+.

```bash
git clone https://github.com/passlife02/kotoba.git
cd kotoba
npm install
npm run dev
```

- Web: <http://127.0.0.1:5173>
- API: <http://127.0.0.1:5178>

The word data is already in `data/jlpt.json`; no external deck is required to run the app. Audio is optional and resolved from `MEDIA_ROOT` / settings.

## Before opening a PR

Run the checks that apply to your change:

```bash
npm run check
node tests/srs.test.mjs
node tests/kana.test.mjs
npm run build
npm run build:web          # if you touched the offline build
npm run desktop:build      # if you touched Electron
npm run android:sync       # if you touched Capacitor
```

Please include:

- a short summary of the change;
- the commands you actually ran and their results;
- screenshots for UI changes (desktop and 390px mobile if relevant);
- a note on data/license impact if you add content or dependencies.

## Branches and commits

- Branch from `main`: `feature/<short-name>`, `fix/<short-name>`, `docs/<short-name>`.
- Keep one logical change per PR.
- Commit messages: `feat: ...`, `fix: ...`, `docs: ...`, `test: ...`, `chore: ...`.
- Do not commit `node_modules/`, `dist/`, `release/`, `.android-sdk/`, `.tmp/`, `data/app.db`, or any `.env` file.

## Code guidelines

- TypeScript strict; no `any` unless justified.
- UI text is Chinese by default; keep the English README in sync for user-facing changes.
- New API calls must be implemented in both `src/lib/http-api.ts` and `src/lib/local/backend.ts`.
- Use the existing design tokens and component classes in `src/styles/index.css`.
- Preserve keyboard access, reduced motion, and 390px layout.
- Server routes validate input and return `{ error }` consistently.

## Content and licensing

- Word data comes from the egg rolls JLPT deck, licensed **CC BY-NC 4.0**.
- Do not add copyrighted exam papers, textbook text, dictionary data, or audio without explicit permission.
- Do not remove the attribution in the app's About page or README.
- Project code is MIT; by contributing you agree your code is released under MIT and content contributions follow the upstream CC BY-NC terms.

## Security and privacy

- Never commit API keys, tokens, personal paths, user databases, or screenshots containing private data.
- Report vulnerabilities privately according to [SECURITY.md](SECURITY.md).
- AI features must remain optional and must not block offline study.

## Review process

A maintainer will review for correctness, scope, tests, accessibility, and licensing. Small PRs are merged faster. If a change touches architecture or content licensing, expect a discussion before merge.
