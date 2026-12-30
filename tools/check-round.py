"""Second, separate calculation of the 18-hole test round against the tour table.

Shares no code with the app. Usage: python3 tools/check-round.py [-v]
"""
import csv
import json
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
table = {}
for r in csv.DictReader(open(root / "src/data/benchmark-tour.csv")):
    table.setdefault(r["lie"], []).append((float(r["distance"]), float(r["expected_strokes"])))


def exp(lie, d):
    p = table[lie]
    for (a, x), (b, y) in zip(p, p[1:]):
        if a <= d <= b:
            return x + (y - x) * (d - a) / (b - a)
    raise ValueError((lie, d))


tot = {"ott": 0.0, "approach": 0.0, "short": 0.0, "putting": 0.0}
score = par = 0
for n, h in enumerate(json.load(open(root / "e2e/round18.json")), 1):
    lie, d, strokes = "tee", h["yd"], 0
    line = []
    for s in h["shots"]:
        pen = 1 if s == "ob" or s.startswith("p1") else 0
        if s in ("in", "gimme"):
            nl, nd, after = None, 0, 0.0
        elif s == "ob":
            nl, nd, after = lie, d, exp(lie, d)
        else:
            nl, nd = s.replace("p1 ", "").split()
            nd = int(nd)
            after = exp(nl, nd)
        sg = exp(lie, d) - after - 1 - pen
        cat = "putting" if lie == "green" else ("ott" if h["par"] > 3 else "approach") if lie == "tee" else "approach" if d > 50 else "short"
        tot[cat] += sg
        strokes += 1 + pen
        line.append(f"{sg:+.3f}")
        lie, d = nl, nd
    score += strokes
    par += h["par"]
    if "-v" in sys.argv:
        print(f"{n:2} par {h['par']} {h['yd']} yd  score {strokes}  start {exp('tee', h['yd']):.3f}  {' '.join(line)}")
print(json.dumps({"score": score, "par": par, **{k: round(v, 2) for k, v in tot.items()}, "total": round(sum(tot.values()), 1)}))
start = sum(exp("tee", h["yd"]) for h in json.load(open(root / "e2e/round18.json")))
print(f"check: expected {start:.3f} - score {score} = {start - score:.3f}; sum of shots {sum(tot.values()):.3f}")
