# Security Policy

## Supported versions

| Version | Supported |
| --- | --- |
| 0.1.x | ✅ |
| < 0.1 | ❌ |

Kotoba is a local-first single-user app. The server build listens on `127.0.0.1` by default and has no authentication layer; do not expose it to the public internet without adding access control and TLS.

## Reporting a vulnerability

Please **do not** open a public issue for security problems.

- Use GitHub's private vulnerability reporting: **Security → Advisories → Report a vulnerability** in this repository.
- Include the affected version, platform (server / Electron / Android / PWA), reproduction steps, and impact.
- Avoid attaching real API keys, user databases, or personal data.

You can expect an acknowledgement within a few days. There is no bug bounty.

## Scope

In scope:

- API endpoints and data validation in `server/`;
- Electron main process and local static server;
- offline storage and export behavior;
- dependency vulnerabilities that affect the shipped builds;
- content injection through imported/displayed text.

Out of scope:

- users exposing the server to the internet without access control;
- keys stored by the user in a local browser/profile and then shared by them;
- third-party AI providers' own handling of prompts;
- issues in the upstream Anki deck content (report those to the deck maintainers).

## Security practices in this project

- API keys are stored only in the local SQLite database and are masked in API responses and excluded from exports.
- The Electron app uses `contextIsolation: true`, `nodeIntegration: false`, and loads from a local ephemeral HTTP server.
- Media serving uses the basename only and rejects path traversal.
- No analytics, telemetry, accounts, or cloud sync are included.
- `data/app.db`, `.env`, build artifacts, and SDK directories are gitignored.
