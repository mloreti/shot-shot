"""Read the fitted putting curve from Figure 4 (p. 152) of Broadie (2012).

Usage: pdftocairo -svg -f 7 -l 7 paper.pdf page.svg && python3 extract-putting.py page.svg
Prints CSV rows. The axes are found from the figure's own tick marks.
"""
import re
import sys
from math import exp, log

svg = open(sys.argv[1]).read()
curve, ticks = [], None
for el in re.findall(r"<path[^>]*>", svg):
    d = re.search(r'\sd="([^"]*)"', el).group(1)
    t = re.search(r'transform="matrix\(([^)]*)\)"', el)
    if not t or 'fill="none"' not in el:
        continue
    m = [float(v) for v in re.split("[, ]+", t.group(1).strip())]
    n = [float(v) for v in re.findall(r"-?\d+\.?\d*", d)]
    p = [(m[0]*x + m[2]*y + m[4], m[1]*x + m[3]*y + m[5]) for x, y in zip(n[::2], n[1::2])]
    if not (340 < p[0][0] < 550 and 500 < p[0][1] < 655):
        continue  # outside Figure 4
    if len(p) == 43:
        ticks = p  # y ticks 1.0-2.4, then x ticks 2-60 ft (log scale)
    elif len(p) > 3:  # the 3-point path is the axis frame
        curve += p
x0, x1 = min(p[0] for p in ticks if p[1] > 642), max(p[0] for p in ticks)
y0, y1 = ticks[0][1], ticks[14][1]
pts = sorted((2*exp(log(30)*(x-x0)/(x1-x0)), 1 + 1.4*(y0-y)/(y0-y1)) for x, y in curve)
last = 0.0
for ft in [*range(2, 21), *range(22, 31, 2), *range(35, 61, 5)]:
    f = min(max(ft, pts[0][0]), pts[-1][0])  # the ends sit within 0.01 ft of 2 and 60
    assert abs(f - ft) < 0.05
    a, b = next(s for s in zip(pts, pts[1:]) if s[0][0] <= f <= s[1][0])
    v = b[1] if b[0] == a[0] else a[1] + (b[1]-a[1])*(f-a[0])/(b[0]-a[0])
    assert v > last, f"curve must rise with distance, at {ft} ft"
    last = v
    print(f"green,{ft},ft,{v:.3f},digitized")
