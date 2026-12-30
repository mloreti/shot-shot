# 18-hole test round

`e2e/entry.spec.ts` enters the round in `e2e/round18.json` through the real
screens, then compares the app's score and strokes gained with
`tools/check-round.py`, a separate calculation that shares no code with it.
It covers a gimme, an out-of-bounds replay, a penalty drop, and every lie.

Strokes gained per shot, against the PGA Tour table. `start` is the expected
score from the tee, so each row's shots add up to `start` minus `score`.

```
 1 par 4 400 yd  score 4  start 3.990  +0.045 +0.071 -0.174 +0.048
 2 par 5 520 yd  score 4  start 4.540  -0.245 +0.000 +0.089 +0.696
 3 par 3 165 yd  score 3  start 3.005  -0.475 -0.022 +0.502
 4 par 4 380 yd  score 6  start 3.960  -2.000 +0.050 -0.068 -0.158 +0.136
 5 par 4 420 yd  score 5  start 4.020  -0.875 +0.145 -0.033 -0.225 +0.008
 6 par 4 360 yd  score 3  start 3.920  +0.095 +0.483 +0.342
 7 par 3 185 yd  score 4  start 3.067  -0.028 -0.147 -0.766 +0.008
 8 par 5 505 yd  score 5  start 4.442  -0.138 -0.200 +0.217 -0.441 +0.004
 9 par 4 410 yd  score 4  start 4.005  -0.265 -0.320 +0.161 +0.429
10 par 4 395 yd  score 4  start 3.982  +0.020 +0.029 -0.075 +0.008
11 par 3 150 yd  score 3  start 2.980  +0.137 -0.161 +0.004
12 par 5 540 yd  score 6  start 4.650  -0.062 -1.278 +0.090 -0.148 +0.048
13 par 4 350 yd  score 4  start 3.890  -0.340 +0.213 -0.119 +0.136
14 par 4 430 yd  score 5  start 4.050  -0.058 -0.593 +0.085 -0.389 +0.004
15 par 3 200 yd  score 2  start 3.120  -0.525 +1.645
16 par 4 405 yd  score 5  start 3.998  +0.018 -0.076 -0.286 -0.662 +0.004
17 par 5 495 yd  score 4  start 4.378  -0.072 +0.315 -0.001 +0.136
18 par 4 415 yd  score 4  start 4.012  -0.298 +0.349 -0.047 +0.008
{"score": 75, "par": 72, "ott": -4.13, "approach": -1.67, "short": 2.09, "putting": -1.28, "total": -5.0}
check: expected 70.010 - score 75 = -4.990; sum of shots -4.990
```
