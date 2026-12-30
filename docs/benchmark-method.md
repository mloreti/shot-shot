# How the "estimated" target baseline is built

Code: `src/domain/benchmark.ts`. Data: `src/data/*.csv`. Sources and their
limits: `benchmark-sources.md`.

1. **Tour curve.** `benchmark-tour.csv`, straight lines between points. Its
   `source` column says `published` (Table B.1), `digitized` (read from
   Figure 4 with `tools/extract-putting.py`) or `estimated-fill` (ours):
   - tee under 100 yd: fairway value plus 0.12, the published gap at 100 yd;
   - off the green at 0 yd, and anything at 700 yd: a straight extension of
     the nearest published points;
   - putts at 0 ft: 1. Putts at 90 and 150 ft: a straight extension of 50-60 ft.
2. **Target total.** `average-score-by-handicap.csv` gives the typical average
   score. Values between its rows are interpolated; above 25 it uses 25,
   and better than scratch it uses scratch.
3. **Reference course.** `reference-course.csv` is a plain par 72 of 6,500
   yards. It is an assumption, not a real course. The source of the averages
   does not say how long or hard its courses were.
4. **Off the green.** `target = tour + k * (tour - 1)`. The constant `k` is
   solved so the reference course total equals the target total exactly.
5. **Putting.** A 90-shooter's putt plays like a tour putt 1.60 times longer at
   5 ft (8/5) and 1.74 times longer at 19 ft (33/19), from Broadie p. 152. The
   target gets a share of that stretch: (target total - tour total) divided by
   (90 - tour total).

Steps 4 and 5 decide how strokes divide between parts of the game. The total is
calibrated; **the division is an assumption**. "Practice next" therefore
recomputes its ranking with two other divisions that hit the same total (one
weighted to the long game, one to the short game and putting) and warns when
the top area changes.
