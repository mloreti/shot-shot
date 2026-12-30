# SPEC

> Owner's text, complete as received. "ABOUT ME" still has placeholders.
> Later decision by the owner: host on GitHub Pages; the repo may be public.

Build me a personal golf analytics PWA. Its main job is to show where I
lose strokes and what to practice. I enter rounds AFTER playing, mostly
on my phone. Use an original name and design.

## ABOUT ME

- Current handicap: [X]    Target handicap: [Y]
- Handedness: [right/left]
- Phone: [iPhone/Android]
- Clubs and typical carry: [Driver 240, 3W 220, 7i 155, ...]
- Home course: [name, city, state]

## HOW TO WORK

- First save this spec as SPEC.md, write a short CLAUDE.md, and show me
  a plan for Phase 1. Wait for my approval before coding.
- Build one phase at a time. After each, run the tests, tell me how to
  try it on my phone, and stop.
- Never invent benchmark data, API endpoints or course data. Read the
  current docs, cite sources in the repo, and ask me if you're stuck.
- Commit to git after each working step.

## STACK

- React, TypeScript (strict), Vite, vite-plugin-pwa
- IndexedDB via Dexie, with versioned migrations
- Vitest for logic, Playwright for the main entry flow
- MapLibre GL in Phase 2
- No backend or login. It must work offline once installed.
- Deploy to a free static host with HTTPS. Keep any API key out of git
  and restrict it to my domain.

## DATA MODEL

- Round: date, course, tees, score, notes
- Hole: number, par, yardage
- Shot: order, club, start lie, start distance to hole, penalty strokes,
  optional target and finish coordinates, optional miss from target
  (yards left/right and long/short)
- Lies: tee, fairway, rough, sand, recovery, green
- Use yards off the green and feet on it.
- A shot's end is the next shot's start. Never make me enter it twice.

## STROKES GAINED

- SG = expected(start) - expected(end) - 1 - penalty strokes
- Expected strokes are 0 when the ball is holed.
- After a penalty, "end" is where the next shot is played from. Out of
  bounds with a replay from the same spot is therefore -2.
- Hole check: total SG must equal expected(first shot) minus hole score.
- Categories:
  - Off the tee: tee shots on par 4s and 5s
  - Approach: par 3 tee shots, and other shots over 50 yards
  - Short game: 50 yards or less, not on the green
  - Putting: any shot from the green
- Make the 50-yard cutoff a setting.

## BENCHMARKS

- Store expected strokes in editable CSV files by lie and distance, and
  interpolate between points.
- Find published baseline data and show me the source and its limits
  before using it. If you can't find it, give me an empty template.
- Build my target-handicap baseline by adjusting the published curves
  and calibrating the 18-hole total to that handicap's typical AVERAGE
  score, not its best score.
- Label it "estimated" in the app and document the method.
- Changing the benchmark must recalculate all past rounds.

## PHASE 1: TRACKER

- Fast one-handed entry: big buttons, numeric keypad, smart defaults,
  undo, autosave, resume an unfinished round, edit any past shot.
  Goal: a full round in under 10 minutes.
- Optional quick miss entry: left/right and short/long of my target.
- Round summary: score, SG by category, best and worst five shots.
- Trends: last 5, 10, 20 and all rounds.
- Filters: category, distance range, lie, club, course, date.
- Stats: fairways, greens, drives in play, penalties, big misses,
  short-sided approaches, up-and-downs, three-putts, make rate by
  distance. Define each one in the app.
- "Practice next": rank areas by strokes lost per round against my
  target. Show the number of shots, and mark small samples as low
  confidence instead of drawing strong conclusions.
- JSON backup and restore, plus CSV export. Remind me to back up after
  every round. Test that a restore reproduces the data exactly.
- Clearly labeled sample data that I can delete in one tap.

## PHASE 2: COURSES AND MAPS

- Import my course once from OpenStreetMap through Overpass: hole, tee,
  fairway, green, bunker, rough and water features. Cache it locally
  and credit OpenStreetMap. Respect rate limits.
- Match features to holes, flag anything ambiguous, and show me a
  coverage report BEFORE building the map screens.
- Editor to draw or correct features, including trees and out of bounds.
- Satellite layer: compare providers on cost, offline use and whether
  tracing is allowed, then let me choose.
- Rotate each hole so the tee is at the bottom and green at the top.
  Verify line direction using the green polygon.
- Tap start, target and finish to log shots. Suggest the lie from the
  map and let me override it. Let me set the day's pin position.
- Keep the Phase 1 entry method for courses without map data.
- Measure misses relative to the start-to-target line, never north or
  the hole centerline. Test shots aimed N, E, S and W with misses left,
  right, short and long.
- Dispersion chart by club with filters and sample size.

## PHASE 3: STRATEGY

- Overlay a club's dispersion on any hole and drag the target.
- Shot predictor: place my past misses around the target, find the lie
  each would finish in, look up expected strokes, add penalties and
  average them. Compare clubs and targets side by side.
- Show uncertainty. Warn me below 30 shots for a club, and don't call a
  winner when the options are too close.
- Save targets and notes per hole as a game plan.

## PHASE 4: EXTRAS (ask me which I want)

- Launch monitor CSV import, kept separate from on-course shots
- GPS distances while the app is open
- Elevation, wind, printable yardage book, PDF report

## OUT OF SCOPE

- Watch app, automatic swing detection, background tracking, green
  slope maps, social features, payments

## DONE MEANS

- All tests pass, including the SG hole check.
- Installs on my phone and works in airplane mode.
- Readable in bright sun, with no horizontal scrolling.
- You've entered a full 18-hole test round yourself and checked the
  totals by hand.

Start now: ask me anything that would change the design, then show me
the Phase 1 plan.
