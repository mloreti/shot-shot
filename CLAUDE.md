# Shot Shot

A public site that turns a Garmin walk plus the player's recap into strokes gained. The rounds page lists
translated rounds and each round has a page. `SPEC.md` is the source of truth.
To add a round, follow `docs/translate-a-round.md`.

## Working rules

- Never invent benchmark, course or round data. Cite sources in the repo. Ask if stuck.
- Commit after each working step. Never commit API keys or anything from `private/`.
- Pushing to `main` tests and deploys to GitHub Pages.

## Invariants

- A shot's end is the next shot's start. Never store or ask for it twice.
- SG = expected(start) - expected(end) - 1 - penalties; holed = 0 expected.
- For every hole, total SG = expected(first shot) - hole score.
- Yards off the green, feet on it.
- SG is derived when the page loads, never stored.
- The scratch comparison is always labeled "estimated".
- The player's recap beats the watch. Anything neither one said is marked as a guess on the page.
- The repo and site are public: no names, dates, times, heart rate, handicap, activity links, or track
  away from the course.

## Stack

React, strict TypeScript, Vite (one HTML page per round), vite-plugin-pwa (offline, updates by itself),
Vitest, Playwright.

- `npm test` logic, `npm run e2e` browser tests (builds first), `npm run typecheck`
- `src/domain` pure logic, `src/data` benchmark tables, courses and rounds, `src/site` pages,
  `tools` for translating

## Design

- Green and orange mean strokes gained and lost, nothing else, and always come with a sign.
- The course is drawn in muted pine. No outlined boxes.
- Archivo is bundled in `src/assets` so it works offline. Light theme only.
- Pages must fit a 320 px phone without sideways scrolling (tested).
