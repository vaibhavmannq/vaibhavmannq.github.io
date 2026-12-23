"""Bake the volumetric clouds' tileable 3D noise (s43b; Horizon Zero Dawn's "Nubis" recipe, Schneider 2015/2017).

shape.bin   128^3 RGBA8: R Perlin-Worley (billowy base), G/B/A Worley fbm at 4, 8, 16 cells (erosion of the base)
detail.bin   32^3 RGBA8: R/G/B Worley fbm at 4, 8, 16 cells (wispy edges), A unused
weather.bin 512^2 RGBA8 (s44): R Perlin fbm at 4 cells (cover), G Perlin fbm at 16 cells (streaks, read stretched),
            B inverted Worley at 24 cells (altocumulus cells), A Worley fbm at 48 cells (fine break-up)
Run: python tools/world/cloud_noise.py  (numpy only; ~1-2 min); `--weather` bakes only weather.bin; `--pack` only packs
the weather.bin that is there again
weather-packed.bin: weather.bin with nothing lost, at half the size (`pack`); the browser unpacks it
"""
import os
import zlib
import numpy as np

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'world', 'clouds')
rng = np.random.default_rng(4317)


def worley(n, cells):
    """Tileable inverted Worley noise (1 near a feature point), n^3 voxels, cells^3 feature points."""
    pts = rng.random((cells, cells, cells, 3))
    out = np.empty((n, n, n), np.float32)
    ax = (np.arange(n) + 0.5) / n * cells
    gx, gy = np.meshgrid(ax, ax, indexing='ij')
    for z in range(n):
        pz = (z + 0.5) / n * cells
        cx = np.floor(gx).astype(int)
        cy = np.floor(gy).astype(int)
        cz = int(np.floor(pz))
        best = np.full(gx.shape, 9.0, np.float32)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    ix = cx + dx
                    iy = cy + dy
                    iz = cz + dz
                    p = pts[ix % cells, iy % cells, iz % cells]
                    d = (ix + p[..., 0] - gx) ** 2 + (iy + p[..., 1] - gy) ** 2 + (iz + p[..., 2] - pz) ** 2
                    best = np.minimum(best, d)
        out[z] = np.sqrt(best)
    return np.clip(1.0 - out, 0, 1).transpose(2, 0, 1)  # z,x,y -> x,y,z order irrelevant (isotropic), keep x-major


def worley_fbm(n, cells):
    return worley(n, cells) * 0.625 + worley(n, cells * 2) * 0.25 + worley(n, cells * 4) * 0.125


def perlin(n, cells):
    """Tileable gradient noise in [-1, 1]."""
    g = rng.normal(size=(cells, cells, cells, 3))
    g /= np.linalg.norm(g, axis=-1, keepdims=True)
    c = (np.arange(n) + 0.5) / n * cells
    X, Y, Z = np.meshgrid(c, c, c, indexing='ij')
    x0, y0, z0 = np.floor(X).astype(int), np.floor(Y).astype(int), np.floor(Z).astype(int)
    fx, fy, fz = X - x0, Y - y0, Z - z0
    fade = lambda t: t * t * t * (t * (t * 6 - 15) + 10)
    u, v, w = fade(fx), fade(fy), fade(fz)
    out = np.zeros_like(X)
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                gr = g[(x0 + dx) % cells, (y0 + dy) % cells, (z0 + dz) % cells]
                dot = gr[..., 0] * (fx - dx) + gr[..., 1] * (fy - dy) + gr[..., 2] * (fz - dz)
                wt = (u if dx else 1 - u) * (v if dy else 1 - v) * (w if dz else 1 - w)
                out += wt * dot
    return out


def perlin_fbm(n, cells, octaves=5):
    out = np.zeros((n, n, n))
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        out += perlin(n, cells * 2 ** o) * amp
        tot += amp
        amp *= 0.5
    return out / tot


def remap(v, lo, hi, nlo, nhi):
    return nlo + (v - lo) / (hi - lo) * (nhi - nlo)


def to8(a):
    return (np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)


def perlin2(n, cells, r):
    """Tileable 2D gradient noise in [-1, 1]."""
    a = r.random((cells, cells)) * 2 * np.pi
    g = np.stack([np.cos(a), np.sin(a)], -1)
    c = (np.arange(n) + 0.5) / n * cells
    X, Y = np.meshgrid(c, c, indexing='ij')
    x0, y0 = np.floor(X).astype(int), np.floor(Y).astype(int)
    fx, fy = X - x0, Y - y0
    fade = lambda t: t * t * t * (t * (t * 6 - 15) + 10)
    u, v = fade(fx), fade(fy)
    out = np.zeros_like(X)
    for dx in (0, 1):
        for dy in (0, 1):
            gr = g[(x0 + dx) % cells, (y0 + dy) % cells]
            out += (u if dx else 1 - u) * (v if dy else 1 - v) * (gr[..., 0] * (fx - dx) + gr[..., 1] * (fy - dy))
    return out


def perlin2_fbm(n, cells, r, octaves=6):
    out, amp, tot = np.zeros((n, n)), 1.0, 0.0
    for o in range(octaves):
        out += perlin2(n, cells * 2 ** o, r) * amp
        tot += amp
        amp *= 0.5
    out /= tot
    lo, hi = np.percentile(out, 1), np.percentile(out, 99)
    return np.clip((out - lo) / (hi - lo), 0, 1)


def worley2(n, cells, r):
    pts = r.random((cells, cells, 2))
    c = (np.arange(n) + 0.5) / n * cells
    X, Y = np.meshgrid(c, c, indexing='ij')
    cx, cy = np.floor(X).astype(int), np.floor(Y).astype(int)
    best = np.full(X.shape, 9.0)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            ix, iy = cx + dx, cy + dy
            p = pts[ix % cells, iy % cells]
            best = np.minimum(best, (ix + p[..., 0] - X) ** 2 + (iy + p[..., 1] - Y) ** 2)
    return np.clip(1.0 - np.sqrt(best), 0, 1)


def pack():
    """weather-packed.bin: weather.bin in half the bytes, nothing lost (volClouds.ts unpackPlanes undoes it). The four
    channels one after the other, each texel less left + upper - upper-left (bytes that wrap), then zlib."""
    rgba = np.fromfile(os.path.join(OUT, 'weather.bin'), np.uint8).reshape(512, 512, 4)
    planes = rgba.transpose(2, 0, 1)
    padded = np.pad(planes, ((0, 0), (1, 0), (1, 0)))
    left, upper, corner = padded[:, 1:, :-1], padded[:, :-1, 1:], padded[:, :-1, :-1]
    with open(os.path.join(OUT, 'weather-packed.bin'), 'wb') as f:
        f.write(zlib.compress((planes - left - upper + corner).tobytes(), 9))


def weather():
    r = np.random.default_rng(4401)
    n = 512
    w = np.stack([perlin2_fbm(n, 4, r), perlin2_fbm(n, 16, r, 5), worley2(n, 24, r),
                  worley2(n, 48, r) * 0.625 + worley2(n, 96, r) * 0.25 + worley2(n, 192, r) * 0.125], -1)
    to8(w).tofile(os.path.join(OUT, 'weather.bin'))
    pack()
    for i in range(4):
        c = w[..., i]
        print('weather', i, 'mean', c.mean().round(3), 'p10', np.percentile(c, 10).round(3), 'p90', np.percentile(c, 90).round(3))


def main():
    os.makedirs(OUT, exist_ok=True)
    if '--pack' in __import__('sys').argv:
        pack()
        return
    if '--weather' in __import__('sys').argv:
        weather()
        return
    n = 128
    pf = perlin_fbm(n, 4)
    lo, hi = np.percentile(pf, 2), np.percentile(pf, 98)
    p = np.clip(remap(pf, lo, hi, 0, 1), 0, 1)  # the fbm stretched to its full range
    w = worley_fbm(n, 4)
    pw = np.clip(remap(p, w - 1, 1, 0, 1), 0, 1)  # Perlin-Worley (Nubis): Perlin dilated by Worley
    shape = np.stack([pw, worley_fbm(n, 4), worley_fbm(n, 8), worley_fbm(n, 16)], -1)
    to8(shape).tofile(os.path.join(OUT, 'shape.bin'))
    m = 32
    detail = np.stack([worley_fbm(m, 2), worley_fbm(m, 4), worley_fbm(m, 8), np.zeros((m, m, m))], -1)
    to8(detail).tofile(os.path.join(OUT, 'detail.bin'))
    for i in range(4):
        c = shape[..., i]
        print('shape', i, 'mean', c.mean().round(3), 'p10', np.percentile(c, 10).round(3), 'p90', np.percentile(c, 90).round(3))
    print('detail', [detail[..., i].mean().round(3) for i in range(3)])
    weather()


if __name__ == '__main__':
    main()
