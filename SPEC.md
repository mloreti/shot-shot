# SPEC

> Status: INCOMPLETE. The original message was cut off partway through
> "BENCHMARKS", and the "ABOUT ME" values are still placeholders. Everything
> below this note is the owner's text as received; nothing has been filled in.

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
- Find

> [Message ends here. The rest of BENCHMARKS and any later sections,
> including the definition of each phase, are missing.]
