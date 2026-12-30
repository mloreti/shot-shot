# Benchmark sources (proposed, awaiting owner approval)

No benchmark data is in the repo yet. Sources checked 2026-12-30.

## Tour baseline

Broadie, M. (2012), "Assessing Golfer Performance on the PGA TOUR",
*Interfaces* 42(2), 146-165, (c) 2012 INFORMS.
<https://business.columbia.edu/sites/default/files-efs/pubfiles/4996/assessing_golfer_performance.full.pdf>

- **Off the green:** Table B.1 (p. 164), average strokes to complete the hole
  for PGA TOUR golfers, over eight million shots, 2003-2010. Tee 100-600 yd;
  fairway, rough, sand and recovery 10-600 yd. Steps are 10 yd up to 100 yd,
  then 20 yd.
- **Putting:** no numeric table. Figure 4 (p. 152) plots the fitted curve for
  2-60 ft on a log axis. The PDF stores it as vector lines, so values can be
  read from the drawing. The one-putt formula (A1) is published with its
  parameters; the three-putt parameters are not.

Checks of the values read from Figure 4 against the paper's text:

| Paper says | Read from chart / formula A1 |
| --- | --- |
| Two putts on average from 33 ft | 2.002 at 33 ft |
| 50% one-putts from 8 ft | 50.4% at 8 ft (A1) |
| Three-putts do not exceed 10% until 40 ft | 10.0% at 40 ft (chart + A1) |

### Limits

- Tour players on tour courses in 2003-2010, not amateurs and not current.
- No tee values under 100 yd, no off-green values under 10 yd, no putts
  under 2 ft or over 60 ft. Any fill-in is ours and must be marked estimated.
- "Recovery" in the paper means the shot to the hole is impeded by obstacles.
- Copyrighted paper. Reuse terms for the table were not established.

## Amateur anchors

From Broadie p. 152, for golfers averaging 90: 50% one-putts from 5 ft, two
putts on average from 19 ft, about 2.3 three-putts per round.

## Average score by handicap

Break X Golf, 3,788 rounds from 1,116 golfers:
<https://breakxgolf.com/handicap-average-score/>

| Handicap | 0 | 5 | 10 | 15 | 20 | 25 |
| --- | --- | --- | --- | --- | --- | --- |
| Average score | 74.6 | 79.0 | 84.6 | 89.3 | 93.7 | 98.6 |

Limits: a company's app users rather than a random sample. We found no
adjustment for par, course rating or slope stated in the article.

## Known weakness of the target-handicap baseline

An 18-hole average fixes the total, not how it divides between driving,
approach, short game and putting. Only putting has published amateur anchors
here, so the split of the rest is an assumption, and "Practice next" depends
on it. The app must say so.

## Not used

- Putting calculators found by search: they disagree with each other.
- Roanoke College strokes gained pages: the site was unreachable.
