# Shot Shot (working name)

Personal golf analytics PWA: shows where strokes are lost and what to
practice. Rounds are entered after play, on a phone. `SPEC.md` is the source
of truth; it is currently incomplete, so ask rather than guess at the gaps.

## Working rules

- One phase at a time. Get the plan approved before coding. At the end of a
  phase: run tests, explain how to try it on a phone, stop.
- Never invent benchmark data, API endpoints or course data. Read current
  docs and cite sources in the repo. Ask if stuck.
- Commit after each working step. Never commit API keys.

## Invariants

- A shot's end is derived from the next shot's start. Never store or ask for
  it twice.
- SG = expected(start) - expected(end) - 1 - penalties; holed = 0 expected.
- For every completed hole, total SG = expected(first shot) - hole score.
- Yards off the green, feet on it. Keep units explicit in field names.
- Dexie schema changes always get a new version and a migration.
- No backend or login. The app must work offline once installed.

## Stack

React, strict TypeScript, Vite, vite-plugin-pwa, Dexie, Vitest, Playwright.
MapLibre GL arrives in Phase 2. No code or commands exist yet; add the
commands here when the project is scaffolded.
