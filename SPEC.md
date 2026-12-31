# Spec

A public site that turns a golf round walked with a Garmin watch into strokes gained.

- **Index:** a list of the rounds translated so far, newest first.
- **Round page:** the story of one round. Score, course map with every shot and the walked path, where
  strokes went, every shot at a green, a card per hole, and how it was worked out.
- **Practice page:** one page worked out from every round. The plan, where strokes go, the mistakes to
  cut, and each round side by side. Round pages don't give practice advice of their own.
- **Translating** happens outside the site, in a conversation: a Garmin link plus the player's recap.
  See `docs/translate-a-round.md`.

Out of scope: entering rounds on the site, accounts, a backend, reading Garmin from the browser.

The earlier app (round entry, course editor, trends) was removed in December 2026. It is in git history
up to commit `c17313e`.
