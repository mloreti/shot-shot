# Translating a round

Input: a public Garmin Connect link to the walk, and the player's recap.
Output: one data file and one small page.

1. **Get the stops.** `npm run translate -- <garmin link> <course id>` prints every place the watch
   stopped and draws them in `private/stops.svg`. `private/` is ignored by git, because the track holds
   times and heart rate.
2. **Match stops to shots.** Ask which tees were played, and whether the others played different ones: a
   stop at a forward tee may be a wait, not the shot. Landing spots are clear. Near greens they are not, and the watch
   may be in the bag, away from the ball.
3. **Ask for the recap:** tees, clubs, yards in, where each approach finished, chips, first putts, score,
   penalties, and fairway or rough after each drive. Check that the shots add up to the score.
4. **The recap wins.** Move the ball or flag so the map matches the yards the player had. Mark every lie
   or distance nobody stated with `guess`. For shots on the green, set `side` if the player said which side of
   the flag.
5. **Write the round.** Copy `src/data/rounds/the-gate.ts`, add it to `ROUNDS` in
   `src/data/rounds/index.ts` (newest first), and copy `the-gate/index.html` into a folder named after
   its id. For the walked path, run step 1 again with the stop number of each tee and then the last
   green (`1,9,14,...`) and paste `private/walk.json`. That also cuts off the walk before and after.
6. **Update the practice page.** Its numbers include the new round by themselves. Mark chunks and bad
   drives with `mistake`, then reread `src/data/plan.ts` and change the priorities if they no longer fit.
7. **Check.** `npm test` and `npm run e2e` cover every round in the list. Read the privacy rule in
   `src/data/rounds/types.ts` before publishing.

A new course needs its shapes first: see `map-sources.md`.
