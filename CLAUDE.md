# Shot Shot (working name)

Personal golf analytics PWA: shows where strokes are lost and what to
practice. Rounds are entered after play, on a phone. `SPEC.md` is the source
of truth, including the scope of each phase.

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
- Changing the benchmark recalculates all past rounds: SG is derived, not stored.
- The target-handicap baseline is always labeled "estimated".
- No backend or login. Hosted on GitHub Pages. The app must work offline once installed.

## Stack

React, strict TypeScript, Vite, vite-plugin-pwa, Dexie, MapLibre GL (loaded only
when a map opens), Vitest, Playwright.

- `npm test` logic, `npm run e2e` browser tests (builds first), `npm run typecheck`
- `src/domain` pure logic, `src/actions.ts` every change to a round (undoable),
  `src/db.ts` storage, `src/ui` screens, `src/data` editable CSV tables
- Pushing to `main` tests and deploys to GitHub Pages

## Decisions

- A gimme counts as one holed putt. A picked-up hole keeps its score but is
  left out of strokes gained and stats.
- "Short-sided" is an optional flag on approaches that miss the green.
- The repo is public: keep the owner's personal details out of it.
- Map sources, terms and measuring rules: `docs/map-sources.md`. The photo layer
  is online only: never cache its tiles.
- A course (holes, lines, shapes) is one record in `courses`. Rounds link to it by id.
- A typed distance beats the map: correcting one clears the old map position.
- Ready-made courses ship in `src/data/courses` (listed in `src/library.ts`, sources in
  `docs/map-sources.md`). Don't say who plays them. Other tests use made-up layouts.
- `/the-gate/` is a one-off page about one round (`src/story`, data in
  `src/data/rounds`), scored by the app's own code. The player's yardages beat the
  watch. Never add a name, date, times or heart rate to it.
- Phase 2: the owner's first course was recently rebuilt, so check the age of
  map and satellite data before trusting it.

## Design

- Green and orange mean strokes gained and lost, nothing else, and always come
  with a sign or arrow. Pine marks panels, chosen items and main actions.
- No outlined boxes: white cards on cool gray, one dark panel per screen.
- Archivo is bundled in `src/assets` so it works offline. Light theme only, for sun.
- Entry must fit one phone screen (the browser tests check this).
