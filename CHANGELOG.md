# Changelog

All notable changes to Kotoba are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- Bilingual README, usage guide, FAQ, screenshot index, citation metadata, and `.editorconfig`.
- Social preview image and Open Graph / Twitter card metadata for the PWA.
- SHA-256 checksums in the v0.1.0 release notes; future releases attach `SHA256SUMS.txt`.

### Planned
- N5 grammar points and grammar exercises.
- Listening player with dictation and transcript hiding.
- Reading passages with tap-to-look-up.
- Flutter client and optional account/sync layer.
- Level-based audio packs for offline installs.

## [0.1.0] - 2026-11-28

### Added
- Offline-first JLPT study app with 10,654 words, 18,215 example / related / antonym sentences, and 27,097 audio references.
- Dashboard with daily new/review rings, streak, level progress, word of the day, heatmap, and recent accuracy.
- Lexicon search and filters by level, frequency, part of speech, learning state, and favorites.
- Word detail sheet with furigana, pitch accent, simplified/traditional definitions, related words, audio, and AI explanation link.
- Test-first new-word flow with four definition choices, reveal, and four-button FSRS self-rating.
- FSRS review queue with flip-card animation, interval previews, and keyboard shortcuts.
- Five quiz types (JP→CN, CN→JP, listening, spelling, sentence fill) with server-side grading in server mode and in-browser grading offline.
- Statistics: one-year heatmap, 7-day forecast, 14-day trend, mastery distribution, level progress, and mistakes.
- OpenAI-compatible AI tutor adapter, history, connection test, and offline local word explanation fallback.
- Settings for targets, daily limits, theme, furigana, pitch, reduced motion, audio, AI, export, and reset.
- Offline backend using bundled word data, IndexedDB, `ts-fsrs`, and browser-side quiz generation.
- Windows Electron portable build, Android Capacitor project with native Japanese TTS, and PWA.
- GitHub Actions for CI, GitHub Pages, and tagged releases (Windows exe, Android APK, web zip).
- Unit tests for FSRS and kana/romaji handling.

### Fixed
- `start.ps1` was saved as UTF-8 without BOM and failed to parse on Windows PowerShell 5.1; now UTF-8 with BOM.
- Pre-test distractor definitions were empty in offline mode.
- Correct answer was not highlighted when a quiz answer was wrong.
- Review card was too short for two example sentences.
- Audio buttons with labels were squeezed vertically.
- Heatmap month labels overlapped at the start of the year.
- Mobile bottom navigation was too transparent.

### Known limitations
- Installers do not bundle the 0.37GB deck audio; offline builds use system TTS.
- Android APK is debug-signed; store distribution requires a release keystore.
- Windows exe is unsigned and may trigger SmartScreen.
- AI chat requires the server build plus an OpenAI-compatible key.
- No accounts, multi-device sync, grammar, listening dictation, reading, or mock exams yet.
