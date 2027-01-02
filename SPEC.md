# Spec

A public site that turns a golf round walked with a Garmin watch into strokes gained.

- **Home:** links to the rounds, dispersion and practice, and nothing else.
- **Rounds (`rounds/`):** a list of the rounds translated so far, newest first.
- **Round page:** the story of one round. Score, course map with every shot and the walked path, where
  strokes went, every shot at a green, a card per hole, and how it was worked out.
- **Practice page:** one short plan for all rounds, like a coach would hand over: a cue, a one-hour
  session, steps for the course, and goals for next round. The numbers behind it stay folded away.
  Round pages don't give practice advice of their own. Each drill can be tracked with one tap per ball.
  Practice scores stay on the phone, in local storage, and are never sent anywhere.
- **Translating** happens outside the site, in a conversation: a Garmin link plus the player's recap.
  See `docs/translate-a-round.md`.

Out of scope: entering rounds on the site, accounts, a backend, reading Garmin from the browser.

The earlier app (round entry, course editor, trends) was removed in December 2026. It is in git history
up to commit `c17313e`.

## Dispersion page

- Where drives and approach shots finish, from every round. Drives are measured from the middle of the fairway,
  approaches from the flag, grouped near 100, 125, 150, 175 and 200 yards.
- A shot on the green with no known side of the flag is drawn as a ring at its distance, never given a side.
- Filled means fairway or green, hollow means missed. Green and orange stay for strokes gained.
