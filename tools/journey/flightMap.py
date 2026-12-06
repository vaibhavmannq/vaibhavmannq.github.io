"""Draws a flight map (plan F1 Task 3) from .superpowers/flight/map-<name>.json (flight_map_report.test.ts).

Usage: python tools/journey/flightMap.py <name> [px_per_m]
Writes .superpowers/flight/map-<name>.png: ground shaded by height (sea blue), 5 m contours, obstacle points (red,
brighter higher), the path (yellow, its height every ~25 m), the keys (white dots), clearance hits (magenta), the stop
cameras with their view direction.
"""
import json
import math
import sys

import numpy as np
from PIL import Image, ImageDraw

name = sys.argv[1]
src = f'.superpowers/flight/map-{name}.json'
d = json.load(open(src, encoding='utf-8'))
x0, x1, y0, y1, step, nx, ny = (d[k] for k in ('x0', 'x1', 'y0', 'y1', 'step', 'nx', 'ny'))
Z = np.array(d['heights'], dtype=float).reshape(ny, nx)
S = float(sys.argv[2]) if len(sys.argv) > 2 else max(0.5, min(4.0, 1400 / max(x1 - x0, y1 - y0)))
W, H = int((x1 - x0) * S), int((y1 - y0) * S)
# resample the grid to pixels
gi = np.clip(((np.arange(W) / S) / step).astype(int), 0, nx - 1)
gj = np.clip(((np.arange(H) / S) / step).astype(int), 0, ny - 1)
z = Z[gj][:, gi]
img = np.zeros((H, W, 3), np.uint8)
top = max(5.0, float(np.percentile(Z, 99)))
land = np.clip(z / top, 0, 1)
img[..., 0] = (60 + 170 * land).astype(np.uint8)
img[..., 1] = (90 + 130 * land).astype(np.uint8)
img[..., 2] = (60 + 60 * land).astype(np.uint8)
sea = z < 0.3
img[sea] = [30, 60, 110]
band = 5 if top < 80 else 20
c = (np.floor(z / band) != np.floor(np.roll(z, 1, 0) / band)) | (np.floor(z / band) != np.floor(np.roll(z, 1, 1) / band))
img[c & ~sea] = [25, 25, 25]
im = Image.fromarray(img)
dr = ImageDraw.Draw(im)
P = lambda x, y: ((x - x0) * S, (y1 - y) * S)
grid = 50 if max(x1 - x0, y1 - y0) < 800 else 200
for gx in range(int(math.ceil(x0 / grid) * grid), int(x1) + 1, grid):
    dr.line([P(gx, y0), P(gx, y1)], fill=(200, 200, 200))
    dr.text(P(gx + 1, y0 + 4 / S * 3), str(gx), fill='white')
for gy in range(int(math.ceil(y0 / grid) * grid), int(y1) + 1, grid):
    dr.line([P(x0, gy), P(x1, gy)], fill=(200, 200, 200))
    dr.text(P(x0 + 2 / S, gy + 1), str(gy), fill='white')
for p in d['obstacles']:
    q = P(p[0], p[1])
    r = min(255, 120 + int(p[2] * 3))
    im.putpixel((int(q[0]), int(q[1])), (r, 30, 30)) if 0 <= q[0] < W and 0 <= q[1] < H else None
path = d['path']
dr.line([P(p[0], p[1]) for p in path], fill='yellow', width=2)
acc = 0.0
for a, b in zip(path, path[1:]):
    acc += math.hypot(b[0] - a[0], b[1] - a[1])
    if acc >= 25:
        acc = 0
        if x0 <= b[0] <= x1 and y0 <= b[1] <= y1:
            dr.text(P(b[0] + 1, b[1] + 1), f'{b[2]:.0f}', fill='yellow')
for k in d['keys']:
    q = P(k[0], k[1])
    dr.ellipse([q[0] - 3, q[1] - 3, q[0] + 3, q[1] + 3], outline='white')
for h in d['hits']:
    q = P(h[0], h[1])
    dr.ellipse([q[0] - 4, q[1] - 4, q[0] + 4, q[1] + 4], fill='magenta')
for nm, (cx, cy, cz, yaw) in d['cams'].items():
    if not (x0 <= cx <= x1 and y0 <= cy <= y1):
        continue
    q = P(cx, cy)
    dr.ellipse([q[0] - 4, q[1] - 4, q[0] + 4, q[1] + 4], fill='white')
    a = math.radians(yaw)
    dr.line([q, P(cx + 30 / S * 3 * math.sin(a), cy + 30 / S * 3 * math.cos(a))], fill='white', width=2)
    dr.text((q[0] + 5, q[1] - 12), f'{nm} {cz:.0f}', fill='white')
out = f'.superpowers/flight/map-{name}.png'
im.save(out)
print(out, im.size)
