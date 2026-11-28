"""Check the parts baked from the Blender scene (aurora.json, cave.bin, arch.bin) against shots.json and coast.py's
pure data, without Blender."""
import json, math, os, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))
BASE = os.path.join(ROOT, "public", "world", "base")
shots = json.load(open(os.path.join(ROOT, "src", "journey", "shots.json"), encoding="utf-8"))
meta = json.load(open(os.path.join(BASE, "base.json"), encoding="utf-8"))


def canonical_order(T):
    sys.path.insert(0, os.path.join(HERE, "blender"))
    from export_parts import canonical_tris
    return canonical_tris(np.asarray(T, np.int64))


def need(path):
    if not os.path.exists(path):
        sys.exit(f"missing {path}: run `npm run world:blender` (needs Blender) and commit the result")
    return path


def test_aurora():
    data = json.load(open(need(os.path.join(BASE, "aurora.json")), encoding="utf-8"))
    n = data["samples"]
    assert n == 131, n
    for hour in ("night", "midnight"):
        cfg = shots[hour]["aurora"]; bands = data[hour]
        assert len(bands) == len(cfg["bands"]), (hour, len(bands))
        for flat, (az0, az1, el0, el1, hel, amp, k) in zip(bands, cfg["bands"]):
            a = np.array(flat).reshape(-1, 3)
            assert len(a) == n, (hour, len(a))
            az = a[:, 0] - cfg["yaw"]
            assert az.min() >= min(az0, az1) - 1.6 * amp - 1 and az.max() <= max(az0, az1) + 1.6 * amp + 1, (hour, az.min(), az.max())
            assert a[:, 1].min() > -5 and (a[:, 1] + a[:, 2]).max() < 90, (hour, a[:, 1].min())
            assert a[:, 2].min() >= 0.6 * hel - 0.01 and a[:, 2].max() <= 1.4 * hel + 0.01, (hour, a[:, 2].min(), a[:, 2].max())
    assert meta["aurora"]["file"] == "base/aurora.json"


def read_cave():
    m = meta["cave"]; cave = shots["beforedawn"]["cave"]
    buf = open(need(os.path.join(BASE, "cave.bin")), "rb").read()
    off = 0
    def take(dtype, count, pad=False):
        nonlocal off
        a = np.frombuffer(buf, dtype, count, off); off += a.nbytes
        if pad: off += off % 2
        return a
    sv, fv, nf = m["shellVerts"], m["floorVerts"], m["fungi"]
    shell = take("<i2", sv * 3).reshape(-1, 3) / m["scale"]
    opn = take(np.uint8, sv, True) / 255 * (m["openHi"] - m["openLo"]) + m["openLo"]
    light = take(np.uint8, sv, True)
    floor = take("<i2", fv * 3).reshape(-1, 3) / m["scale"]
    flight = take(np.uint8, fv, True)
    fungi = take("<i2", nf * 3).reshape(-1, 3) / m["scale"]
    frad = take(np.uint8, nf, True)
    stris = take("<u2", m["shellTris"] * 3).reshape(-1, 3)
    ftris = take("<u2", m["floorTris"] * 3).reshape(-1, 3)
    assert off == len(buf), (off, len(buf))
    return m, cave, shell, opn, light, floor, flight, fungi, frad, stris, ftris


def test_canonical_tris():
    """Blender hands out an evaluated mesh's triangles in a different order on every run; the files list them in one
    order (each from its smallest corner, winding kept, then sorted), so a re-export with no change is byte-identical."""
    sys.path.insert(0, os.path.join(HERE, "blender"))
    from export_parts import canonical_tris
    rng = np.random.default_rng(1)
    T = rng.integers(0, 500, (300, 3))
    shuffled = np.roll(T[rng.permutation(len(T))], 1, axis=1)          # another order, each triangle rotated
    assert (canonical_tris(shuffled) == canonical_tris(T)).all()
    C = canonical_tris(T)
    assert (C[:, 0] == C.min(1)).all()
    tri = lambda t: {tuple(np.roll(t, k)) for k in range(3)}          # the same triangle, same winding
    got = {tuple(t) for t in C}
    assert all(got & tri(t) for t in T)


def test_cave():
    m, cave, shell, opn, light, floor, flight, fungi, frad, stris, ftris = read_cave()
    assert (stris == canonical_order(stris)).all(), "cave.bin's shell triangles are not in canonical order: re-export"
    centre = np.array([0.0, 0.0, cave["centreZ"] - cave["floor"]])
    assert np.linalg.norm(shell - centre, axis=1).max() < 13.5
    assert stris.max() < len(shell) and ftris.max() < len(floor)
    d = (shell[opn > 0] - centre).mean(0)
    az = math.degrees(math.atan2(d[0], d[1]))
    assert abs(az - cave["az"]) < 12, az                               # the mouth faces the cove
    assert np.abs(floor[:, 2]).max() < 0.3, np.abs(floor[:, 2]).max()  # the floor sits at the cave's floor height
    assert 150 <= len(fungi) <= 700, len(fungi)
    assert light.min() == 0 and light.max() > 200, (light.min(), light.max())
    # the back wall faces the mouth and is lit by it; the rock beside the mouth faces inward, away from the light
    front = (shell - centre) @ np.array([math.sin(math.radians(cave["az"])), math.cos(math.radians(cave["az"])), 0.0])
    solid = opn < -0.5
    back, beside = light[solid & (front < -6)].mean(), light[solid & (front > 6)].mean()
    assert back > 2 * beside, (back, beside)
    assert frad.min() >= 1


def read_arch():
    """arch.bin (export_parts.py `export_arch`, in the headland pack): Int16 positions (coast axes, around ARCH pos,
    1/scale m), Int16 column coordinates, the baked light and the moss as one byte per vertex each (padded to 4 bytes), then the triangles
    (Uint16 or Uint32: meta indexBytes)."""
    if "arch" not in meta:
        sys.exit("base.json has no arch: run `npm run world:blender` (needs Blender) and commit the result")
    m = meta["arch"]
    assert m["file"] == "stops/headland/arch.bin", m["file"]          # ruling R15: rocks live in the place pack
    buf = open(need(os.path.join(BASE, "..", *m["file"].split("/"))), "rb").read()
    P = np.frombuffer(buf, "<i2", m["verts"] * 3, 0).reshape(-1, 3) / m["scale"]
    off = m["verts"] * 6
    col = np.frombuffer(buf, "<i2", m["verts"] * 2, off).reshape(-1, 2) / m["scale"]; off += m["verts"] * 4
    light = np.frombuffer(buf, np.uint8, m["verts"], off); off += m["verts"]
    moss = np.frombuffer(buf, np.uint8, m["verts"], off); off += m["verts"]; off += -off % 4
    T = np.frombuffer(buf, f"<u{m['indexBytes']}", m["tris"] * 3, off).reshape(-1, 3); off += T.nbytes; T = T.astype(np.int64)
    assert off == len(buf), (off, len(buf))
    assert np.abs(col - P[:, :2]).max() < 45.0, np.abs(col - P[:, :2]).max()     # a column's foot is near its point
    return m, P, light, moss, T


def components(T, P):
    """The mesh's connected pieces (vertices at the same place are one: flat-shaded faces have their own corners):
    lists of vertex indices."""
    _, weld = np.unique(np.round(P * 100).astype(np.int64), axis=0, return_inverse=True)
    weld = weld.ravel(); n = len(P); T = weld[T]
    parent = np.arange(n)
    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]; i = parent[i]
        return i
    for a_, b_, c_ in T:
        ra, rb, rc = root(a_), root(b_), root(c_); parent[rb] = ra; parent[rc] = ra
    roots = np.array([root(weld[i]) for i in range(n)])
    return [np.nonzero(roots == r)[0] for r in np.unique(roots)]


def arch_frame():
    """coast.py's arch axes: s along the spine (seaward +), q along the hole axis."""
    import coastlib
    c = coastlib.load("bluehour")
    rz = math.radians(c.ARCH["rotz"])
    return c, np.array([math.cos(rz), math.sin(rz)]), np.array([-math.sin(rz), math.cos(rz)])


def ray_hits(P, T, o, d):
    """Moller-Trumbore against every triangle: the distances along the ray (o + t d, t > 0) where it hits."""
    a, b, c_ = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]
    e1, e2 = b - a, c_ - a
    pv = np.cross(d, e2); det = (e1 * pv).sum(1)
    ok = np.abs(det) > 1e-12; inv = np.where(ok, 1.0 / np.where(ok, det, 1.0), 0.0)
    tv = o - a; u = (tv * pv).sum(1) * inv
    qv = np.cross(tv, e1); v = (qv * d).sum(1) * inv; t = (qv * e2).sum(1) * inv
    hit = ok & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > 0)
    return t[hit]


def slice_width(P, T, z, S):
    """Where the plane at height z cuts the mesh: the points of the cut, as their s along the spine."""
    zs = P[T, 2]                                          # (n, 3)
    out = []
    for i, j in ((0, 1), (1, 2), (2, 0)):
        za, zb = zs[:, i], zs[:, j]
        cross = (za - z) * (zb - z) < 0
        w = (z - za[cross]) / (zb[cross] - za[cross])
        out.append(S[T[cross, i]] * (1 - w) + S[T[cross, j]] * w)
    return np.concatenate(out)


def test_arch():
    m, P, light, moss, T = read_arch()
    c, u, n = arch_frame()
    ax, ay = c.ARCH["pos"]
    assert (m["x"], m["y"]) == (ax, ay), (m["x"], m["y"])
    assert T.max() < len(P) and m["tris"] <= 150_000, m["tris"]
    S, Q, Z = P[:, :2] @ u, P[:, :2] @ n, P[:, 2]
    s0, zm = c.ARCH_OPEN
    # the arch has a hole (ruling R5): a ray along the hole axis, through the opening's centre at its mid-height, hits
    # no rock; the same ray through either leg, and through the span above the opening, does
    def ray(s, z):
        o = np.array([*(u * s - n * 200.0), z]); d = np.array([*n, 0.0])
        return ray_hits(P, T, o, d)
    assert len(ray(s0, zm)) == 0, ("the opening is blocked", ray(s0, zm))
    for s, z, what in ((c.ARCH_LAND["s"], zm, "land leg"), (c.ARCH_SEA["s"], zm, "sea leg"),
                       (s0, (c.ARCH_SPAN["z0"] + c.ARCH_SPAN["z1"]) / 2 + c.ARCH_SPAN["rise"], "span")):
        assert len(ray(s, z)) >= 2, what
    # the legs differ in thickness by >= 1.6x (owner cliffs-and-columns 1: a thick landward leg, a thin seaward one):
    # the width along the spine where planes at three heights cut each leg
    for z in (6.0, 16.0, 26.0):
        cut = slice_width(P, T, z, S)
        land, sea = cut[cut < s0], cut[cut > s0]
        wl, ws = land.max() - land.min(), sea.max() - sea.min()
        assert wl >= 1.6 * ws, (z, wl, ws)
    # the opening is off-centre in the whole mass: its centre is >= 8 m seaward of the middle of the rock's spine
    assert s0 - (S.min() + S.max()) / 2 >= 8.0, (s0, S.min(), S.max())
    # the highest rock is ARCH_TOP (the headland line's heights step down from it) and the seaward leg's foot reaches
    # ARCH_LEG along the line at the waterline (the first stack's gap is measured from it)
    assert abs(Z.max() - c.ARCH_TOP) < 3.0, (Z.max(), c.ARCH_TOP)
    wl_ = np.abs(Z) < 0.3
    assert abs(S[wl_].max() - c.ARCH_LEG) < 3.0, (S[wl_].max(), c.ARCH_LEG)
    # a skirt: the rock runs on below the flats (no floating foot), and a fallen block breaks the water beneath the opening
    assert Z.min() < float(c.ground(ax, ay)) - 2.0, Z.min()
    under = (np.abs(S - s0) < 9.0) & (np.abs(Q) < 14.0)
    block = under & (Z < 5.0)
    assert block.sum() >= 20 and Z[block].max() > 1.2, (block.sum(), Z[block].max() if block.any() else None)
    assert not (under & (Z > 6.0) & (Z < zm + 6.0)).any(), "rock stands in the opening"
    # the baked light: some rock in deep shade (inside the opening's corners, under the span), some open to the sky
    assert light.min() < 90 and light.max() > 230, (light.min(), light.max())
    # fix round 1 (controller look check, owner cliffs-and-columns 1)
    # L4: a heap of 10-20 fallen blocks, 1-7.5 m across, each its own piece, under the opening and at the heavy
    # block's foot; some half under water
    comps = components(T, P)
    blocks = [c_ for c_ in comps if Z[c_].max() < 8.0]
    assert 10 <= len(blocks) <= 20, len(blocks)
    sizes = [max(np.ptp(S[c_]), np.ptp(Q[c_])) for c_ in blocks]
    assert min(sizes) >= 1.0 and max(sizes) <= 7.5, sizes
    at_open = sum(abs(S[c_].mean() - s0) < 14 for c_ in blocks); at_foot = sum(S[c_].mean() < c.ARCH_LAND["s"] + 14 for c_ in blocks)
    # s36 (Task 19, R273): under the opening 3-4 placed boulders (ARCH_OPEN_ROCKS), not the ten random blocks that
    # read from Blue hour as a row of boxes (was at_open >= 5); the foot keeps its nine
    assert 3 <= at_open <= 4 and at_foot >= 5, (at_open, at_foot)
    # and every block is a rounded boulder, shaded smooth: its corners are shared, where the old angular hulls gave
    # each flat face its own (coast.py boulder; test_coastlib checks their shapes and what Blue hour sees)
    assert all(len(np.unique(np.round(P[c_] * 100).astype(np.int64), axis=0)) == len(c_) for c_ in blocks)
    assert sum(Z[c_].min() < -0.3 and Z[c_].max() < 1.5 * np.ptp(Z[c_]) for c_ in blocks) >= 3   # half under water
    # L3: moss is a cap on each crown spilling 3-6 m down the upper faces, never in the spray
    assert moss[Z < 8.0].max() == 0, moss[Z < 8.0].max()
    crown = Z > c.ARCH_TOP - 3.0
    assert (moss[crown] > 128).mean() > 0.6, (moss[crown] > 128).mean()
    for leg in (c.ARCH_LAND, c.ARCH_SEA):
        near = (np.abs(S - leg["s"]) < leg["rs"] * 1.3) & (np.abs(Q) < leg["rq"] * 1.3)
        top = Z[near].max(); band = near & (Z < top - 3.0) & (Z > top - 6.0)
        assert (moss[band] > 60).mean() > 0.25, (leg["s"], (moss[band] > 60).mean())
    # L2: the crown is stepped column ends, not a dome: in its top 10 m many faces are near level and many near upright
    n_ = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); n_ /= np.linalg.norm(n_, axis=1, keepdims=True) + 1e-12
    cz = P[T, 2].mean(1); cs = S[T].mean(1); cq = Q[T].mean(1)
    land = (cz > c.ARCH_TOP - 10.0) & (np.abs(cs - c.ARCH_LAND["s"]) < 18) & (np.abs(cq) < 15)
    flat, wall_ = (np.abs(n_[land, 2]) > 0.95).mean(), (np.abs(n_[land, 2]) < 0.35).mean()
    assert flat > 0.2 and wall_ > 0.2, (flat, wall_)


def read_rock(key, pack="headland"):
    """A rock part in the headland pack (arch.bin, stacks.bin: export_parts.py `_rock_bin`): Int16 positions (coast
    axes around the meta's x, y at sea level, 1/scale m), Int16 column coordinates, the baked light and the moss as
    one byte per vertex each (padded to 4 bytes), then the triangles (Uint16 or Uint32: meta indexBytes)."""
    if key not in meta:
        sys.exit(f"base.json has no {key}: run `npm run world:blender` (needs Blender) and commit the result")
    m = meta[key]
    assert m["file"] == f"stops/{pack}/{key}.bin", m["file"]          # ruling R15: rocks live in the place pack
    buf = open(need(os.path.join(BASE, "..", *m["file"].split("/"))), "rb").read()
    P = np.frombuffer(buf, "<i2", m["verts"] * 3, 0).reshape(-1, 3) / m["scale"]
    off = m["verts"] * 6
    col = np.frombuffer(buf, "<i2", m["verts"] * 2, off).reshape(-1, 2) / m["scale"]; off += m["verts"] * 4
    light = np.frombuffer(buf, np.uint8, m["verts"], off); off += m["verts"]
    moss = np.frombuffer(buf, np.uint8, m["verts"], off); off += m["verts"]; off += -off % 4
    T = np.frombuffer(buf, f"<u{m['indexBytes']}", m["tris"] * 3, off).reshape(-1, 3); off += T.nbytes; T = T.astype(np.int64)
    assert off == len(buf), (off, len(buf))
    assert np.abs(col - P[:, :2]).max() < 45.0, np.abs(col - P[:, :2]).max()
    return m, P, light, moss, T


def section(P, T, z):
    """Where the plane at height z cuts a closed mesh: the area inside the cut (from the cut's segments, oriented by
    each triangle's outward normal) and the cut points."""
    a, b, c_ = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]
    nrm = np.cross(b - a, c_ - a)
    zs = P[T, 2] - (z + 0.00317)                         # never exactly on a vertex (positions are whole cm)
    cross = (zs.min(1) < 0) & (zs.max(1) > 0)
    pts, area = [], 0.0
    for i in np.nonzero(cross)[0]:
        q = []
        for j, k_ in ((0, 1), (1, 2), (2, 0)):
            za, zb = zs[i, j], zs[i, k_]
            if (za < 0) != (zb < 0):
                w = za / (za - zb); q.append(P[T[i, j], :2] * (1 - w) + P[T[i, k_], :2] * w)
        if len(q) != 2: continue
        p0, p1 = q
        d = p1 - p0
        if d[0] * nrm[i, 1] - d[1] * nrm[i, 0] > 0: p0, p1 = p1, p0        # the solid on the left of the segment
        area += 0.5 * (p0[0] * p1[1] - p0[1] * p1[0]); pts += [p0, p1]
    return abs(area), np.array(pts).reshape(-1, 2)


def test_stacks():
    """M2.5 Task 3c: the headland line in the live world (owner cove-and-stacks 12; reference-landforms §2)."""
    import coastlib
    c = coastlib.load("bluehour")
    m, P, light, moss, T = read_rock("stacks")
    assert T.max() < len(P) and m["tris"] <= 150_000, m["tris"]          # the hard cap (aim: <= 100 k)
    W = P + np.array([m["x"], m["y"], 0.0])                                  # coast axes
    rk = c.stack_rocks()
    # the part holds every HEADLAND piece within its footprint: every vertex is on some piece's shelf disc (with the
    # skirt's rounding) or on a skerry, and every rock of the line is there at its height
    discs = np.array([pc["disc"] for pc in c.HEADLAND])
    near = np.min(np.hypot(W[:, :1] - discs[:, 0], W[:, 1:2] - discs[:, 1]) - discs[:, 2], axis=1)
    sk = np.array([(t[0], t[1], t[2][0]) for t in c.SKERRIES])
    on_sk = np.min(np.hypot(W[:, :1] - sk[:, 0], W[:, 1:2] - sk[:, 1]) - sk[:, 2], axis=1) < 0.5
    assert near[~on_sk].max() < 2.0, near[~on_sk].max()
    comps = components(T, P)
    # fix round 3c-1: skerries (6-12 groups of low rocks off the shelves, 0.3-2 m above the sea) and a talus of angular
    # blocks heaped on every foot >= 8 m (separate pieces on the shelf discs, beside the fallen blocks)
    cxy = np.array([W[c_, :2].mean(0) for c_ in comps]); ctop = np.array([W[c_, 2].max() for c_ in comps])
    off = np.min(np.hypot(cxy[:, :1] - discs[:, 0], cxy[:, 1:2] - discs[:, 1]) - discs[:, 2], axis=1) > 0
    assert len(c.SKERRIES) <= off.sum() and 6 <= len({tuple(np.round(t[:2], -1)) for t in c.SKERRIES}), off.sum()
    assert ((ctop[off] >= 0.25) & (ctop[off] <= 2.1)).all(), ctop[off]
    tall = sum(k["h"] >= 8.0 for k in rk)
    fallen = sum(len(pc["blocks"]) for pc in c.HEADLAND)
    small = (~off) & (ctop < c.FOOT_TOP + 12.0) & np.array([len(c_) < 200 for c_ in comps])
    assert small.sum() >= fallen + 10 * tall, (small.sum(), fallen, tall)
    whose = np.zeros(len(P), np.int64)
    for i, c_ in enumerate(comps): whose[c_] = i
    eq = lambda Ts, z: math.sqrt(section(W, Ts, z)[0] / math.pi)
    report = []
    for k in rk:
        ax_ = lambda z: np.array([k["x"] + k["lean"] * k["h"] * (max(z, 0.0) / k["h"]) ** 2, k["y"]])
        zm = max(k["h"] / 2, 0.3)
        d = np.hypot(*(W[:, :2] - ax_(zm)).T) + 4 * np.abs(W[:, 2] - zm)
        own = comps[whose[int(np.argmin(d))]]
        Ts = T[np.isin(T[:, 0], own)]
        top = W[own, 2].max()
        assert k["h"] - 0.12 * k["h"] - 1.5 <= top <= k["h"] + 1.5, (k["form"], k["h"], top)
        assert W[own, 2].min() < float(c.ground(k["x"], k["y"])) - 2.0, (k["form"], W[own, 2].min())   # a skirt: no floating foot
        if k["h"] < 8.0: continue
        foot = np.mean([eq(Ts, z) for z in (1.5, 2.25, 3.0)]); mid = eq(Ts, k["h"] / 2)
        row = dict(form=k["form"], h=k["h"], foot=round(foot / mid, 2), notch=round(eq(Ts, 3.0) - eq(Ts, 0.45), 2))
        assert 1.3 <= foot / mid <= 1.6, row                                   # the flared foot
        assert eq(Ts, 3.0) - eq(Ts, 0.45) >= 0.4, row                          # the wave-cut notch
        if k["form"] == "spire":
            row["tip"] = round(eq(Ts, 0.75 * k["h"]) / k["r"], 2)
            assert row["tip"] <= 0.3, row
            # a tilted blade (fix round 3c-1): its top stands off its axis toward its facing, and is broken off,
            # not a point (the rock in its top 1.5 m spans some metres)
            f = math.radians(k["face"]); fu = np.array([math.cos(f), math.sin(f)])
            hi_ = own[W[own, 2] > top - 1.5]
            row["off"] = round(float((W[hi_, :2].mean(0) - ax_(top)) @ fu) / k["r"], 2)
            row["crest"] = round(float(np.ptp(W[hi_, :2] @ fu)), 1)
            assert row["off"] >= 0.25 and row["crest"] >= 1.5, row
        if k["form"] == "wedge":
            f = math.radians(k["face"]); fu = np.array([math.cos(f), math.sin(f)])
            zs = np.linspace(0.35 * k["h"], 0.9 * k["h"], 12)
            hi = [((section(W, Ts, z)[1] - ax_(z)) @ fu).max() for z in zs]
            lo = [((section(W, Ts, z)[1] - ax_(z)) @ fu).min() for z in zs]
            row["slope"] = round(math.degrees(math.atan(1 / abs(np.polyfit(zs, hi, 1)[0]))), 1)
            row["sheer"] = round(math.degrees(math.atan(1 / max(abs(np.polyfit(zs, lo, 1)[0]), 1e-9))), 1)
            assert 50.0 <= row["slope"] <= 65.0 and row["sheer"] >= 78.0, row
        if k["form"] == "block":                                               # a flat top, broken by a step
            a_, b_, c3 = W[Ts[:, 0]], W[Ts[:, 1]], W[Ts[:, 2]]
            n_ = np.cross(b_ - a_, c3 - a_); ar = np.linalg.norm(n_, axis=1); nz = np.abs(n_[:, 2]) / np.maximum(ar, 1e-12)
            cz = (a_[:, 2] + b_[:, 2] + c3[:, 2]) / 3; up = cz > 0.75 * k["h"]
            level = up & (nz > 0.9); top_ = up & (n_[:, 2] > 0.5 * ar)                 # level / facing up
            row["level"] = round(float(ar[level].sum() / ar[top_].sum()), 2)
            row["step"] = round(float(np.percentile(cz[level], 95) - np.percentile(cz[level], 5)), 1)
            assert row["level"] >= 0.5 and row["step"] >= 0.08 * k["h"], row
        if k["form"] == "blunt":                                               # Task 19e: rounded shoulders, not a cut edge
            row["shoulder"] = round(eq(Ts, 0.9 * k["h"]) / mid, 2)
            assert row["shoulder"] <= 0.95, row
        report.append(row)
    forms = [k["form"] for k in rk]
    # Task 19e (s37): until s37 three spires and two wedges; now one slender spire, no wedge, blunt stacks
    assert forms.count("spire") == 1 and forms.count("wedge") == 0 and forms.count("block") == 1 and forms.count("blunt") >= 3, forms
    # moss only on top (one mask in the shared material): none in the spray, some on every tall piece's top
    assert moss[W[:, 2] < 8.0].max() == 0, moss[W[:, 2] < 8.0].max()
    for k in rk:
        if k["h"] < 15.0: continue
        cap = (np.hypot(W[:, 0] - k["x"] - k["lean"] * k["h"], W[:, 1] - k["y"]) < k["r"] * 1.3) & (W[:, 2] > k["h"] - 3.0)
        assert (moss[cap] > 60).mean() > 0.3, (k["form"], k["h"], (moss[cap] > 60).mean())
    assert light.min() < 90 and light.max() > 230, (light.min(), light.max())
    return report


def test_leaf_cards():
    """M3 Task 2: leaf cards from a leaf cloud (foliage.py): about `target` cards, deterministic, and every bent
    normal points out of the crown's dome (front-lit crowns read round: spec §9.7)."""
    sys.path.insert(0, os.path.join(HERE, "blender"))
    from foliage import leaf_cards, crown_centre
    rng = np.random.default_rng(5)
    d = rng.normal(size=(40_000, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True)
    P = d * rng.uniform(1.6, 2.0, (len(d), 1)) * np.array([1.0, 1.0, 0.8]) + np.array([0.0, 0.0, 3.0])
    N = rng.normal(size=P.shape)
    corners, bent, own, cen, depth = leaf_cards(P, N, 500, 7)
    assert 300 <= len(corners) <= 500, len(corners)
    again = leaf_cards(P, N, 500, 7)
    assert all(np.array_equal(a, b) for a, b in zip((corners, bent, own, cen, depth), again))
    C = corners.mean(1)
    out = C - crown_centre(P)
    out /= np.linalg.norm(out, axis=1, keepdims=True)
    assert ((bent * out).sum(1) > 0.3).mean() > 0.97, ((bent * out).sum(1) > 0.3).mean()
    assert (bent[:, 2] > -0.8).all()                                          # never straight down: no dark underside
    assert ((bent * own).sum(1) > 0).all()                                    # its own facing on the dome's side
    side = np.linalg.norm(corners[:, 1] - corners[:, 0], axis=1)
    assert np.allclose(side, np.linalg.norm(corners[:, 3] - corners[:, 0], axis=1))
    assert 0.0 <= depth.min() and depth.max() == 1.0


def cove_pack_bytes():
    pack = os.path.join(BASE, "..", "stops", "cove")
    return sum(os.path.getsize(os.path.join(pack, f)) for f in os.listdir(pack))


def test_cove_cliffs():
    """M3 Task 2: the cliff columns at Golden (the right face) and Sunrise (the left) from coast.py cliff_rocks, in the cove
    pack, one mesh in the shared rock material: every column there at its height, standing in the ground."""
    import coastlib
    c = coastlib.load("bluehour")
    m, P, light, moss, T = read_rock("cliffs", "cove")
    assert T.max() < len(P) and m["tris"] <= 70_000, m["tris"]          # s36: 68 k with the left wall's columns
    W = P + np.array([m["x"], m["y"], 0.0])
    sys.path.insert(0, os.path.join(HERE, "blender"))
    from export_parts import cliff_columns, live_ground, CLIFF_CLEAR
    at = live_ground(BASE)
    cols = [t[2:] for t in cliff_columns(c.SHOTS, at)]
    assert len(cols) == 69                                                  # M8.5 #13: along the new faces, aprons, corner rocks; s36: +14 on the left wall
    # no column top just pokes out of the turf (s14: a moss blob seen from the land)
    assert all(h - at(x, y) >= CLIFF_CLEAR or h < at(x, y) for (x, y, r, h, lean) in cols)
    # each vertex belongs to the column whose axis is nearest (in its own radii)
    rel = np.stack([np.hypot(W[:, 0] - x - lean * h * np.clip(W[:, 2] / h, 0, 1) ** 2, W[:, 1] - y) / r for (x, y, r, h, lean) in cols])
    own = rel.argmin(0)
    assert rel.min(0).max() < 2.5, rel.min(0).max()                         # nothing outside the columns
    assert W[:, 2].max() <= 1.35 * max(h for (_, _, _, h, _) in cols) + 1.0, W[:, 2].max()
    for i, (x, y, r, h, lean) in enumerate(cols):
        mine = own == i
        assert mine.sum() > (100 if r >= 3.5 else 40), (x, y, mine.sum())   # s26: the apron blocks are small
        top = W[mine, 2].max()                     # (neighbours overlap into a wall: a taller one may own its top)
        assert 0.75 * h <= top, (x, y, h, top)
        assert W[mine, 2].min() < float(c.ground(x, y)) - 1.0, (x, y)        # no floating foot
    assert light.min() < 120 and light.max() > 200, (light.min(), light.max())
    assert cove_pack_bytes() <= 3.1e6, cove_pack_bytes()                   # D30: 5 MB per place, the headland's 1.9 MB in


def read_grove():
    """grove.bin (export_parts.py export_cove): the instances, then each model's wood and cards; see grove.ts."""
    if "grove" not in meta:
        sys.exit("base.json has no grove: run `npm run world:blender` (needs Blender) and commit the result")
    m = meta["grove"]
    assert m["file"] == "stops/cove/grove.bin", m["file"]
    buf = open(need(os.path.join(BASE, "..", *m["file"].split("/"))), "rb").read()
    inst = np.frombuffer(buf, "<f4", m["instances"] * 10, 0).reshape(-1, 10); off = inst.nbytes
    protos = []
    for pm in m["protos"]:
        wv, wt, nc = pm["woodVerts"], pm["woodTris"], pm["cards"]
        wp = np.frombuffer(buf, "<i2", wv * 3, off).reshape(-1, 3) / m["scale"]; off += wv * 6; off += -off % 4
        wn = np.frombuffer(buf, np.uint8, wv * 4, off).reshape(-1, 4)[:, :3] / 127.5 - 1; off += wv * 4
        wtri = np.frombuffer(buf, "<u2", wt * 3, off).reshape(-1, 3); off += wt * 6; off += -off % 4
        cp = np.frombuffer(buf, "<i2", nc * 12, off).reshape(-1, 4, 3) / m["scale"]; off += nc * 24
        cb = np.frombuffer(buf, np.uint8, nc * 16, off).reshape(-1, 4, 4); off += nc * 16
        protos.append(dict(meta=pm, wood=wp, woodN=wn, woodT=wtri.astype(np.int64), cards=cp,
                           bent=cb[:, :, :3] / 127.5 - 1, ao=cb[:, 0, 3] / 255))
    assert off == len(buf), (off, len(buf))
    return m, inst, protos


def test_grove():
    """M3 Task 2: the cove's trees and shrubs (coast.py grove_plants) in the cove pack: each Poly Haven model as
    simplified wood (<= 3 k triangles; island_tree_01 <= 6 k since s33) and leaf cards (<= 600), every plant where the renders put it, standing on the
    ground, and the cards' bent normals pointing out of their crown."""
    import coastlib
    sys.path.insert(0, os.path.join(HERE, "blender"))
    from foliage import crown_centre
    c = coastlib.load("bluehour")
    m, inst, protos = read_grove()
    plants = c.grove_plants()
    assert [p["kind"] for p in m["protos"]] == list(c.GROVE_KINDS)
    assert len(inst) == len(plants) >= 35, len(inst)   # s33: 7 crest plants out for Sunset's view (44 -> 37)
    for row, p in zip(inst, plants):
        assert c.GROVE_KINDS[int(row[0])] == p["kind"]
        assert np.allclose(row[1:4], (p["x"], p["y"], p["z"]), atol=0.01), (row[1:4], p)
        assert abs(row[3] - float(c.ground(p["x"], p["y"]))) <= 0.3, (p, float(c.ground(p["x"], p["y"])))
        assert np.allclose(row[4:7], p["scale"], atol=1e-4) and np.allclose(row[7:10], p["rot"], atol=1e-4)
    for pr in protos:
        pm = pr["meta"]
        assert pm["woodTris"] <= 6000 and 100 <= pm["cards"] <= 600, pm   # s33: island_tree_01 at 5.8 k (the framing tree)
        assert np.abs(np.linalg.norm(pr["bent"], axis=2) - 1).max() < 0.03
        assert pr["cards"][:, :, 2].max() > 1.0                                      # the crown above the root
        if pm["kind"].startswith("island_tree"):                                     # a trunk (the shrub's twigs: none)
            assert pm["woodTris"] >= 1000 and pr["woodT"].max() < len(pr["wood"]) == pm["woodVerts"]
            assert np.abs(np.linalg.norm(pr["woodN"], axis=1) - 1).max() < 0.03
            assert pr["wood"][:, 2].min() < 0.2                                      # stands on its origin
        if pm["kind"].startswith("island_tree"):                                     # one crown each
            C = pr["cards"].mean(1)
            out = C - crown_centre(C)
            out /= np.linalg.norm(out, axis=1, keepdims=True)
            share = ((pr["bent"][:, 0] * out).sum(1) > 0).mean()
            assert share > 0.9, (pm["kind"], share)
    assert cove_pack_bytes() <= 3.1e6, cove_pack_bytes()


if __name__ == "__main__":
    test_canonical_tris()
    test_aurora()
    test_cave()
    test_arch()
    stacks = test_stacks()
    test_leaf_cards()
    test_cove_cliffs()
    test_grove()
    print("ok parts: aurora", meta["aurora"], "cave", {k: meta["cave"][k] for k in ("shellVerts", "shellTris", "floorVerts", "fungi")},
          "arch", {k: meta["arch"][k] for k in ("verts", "tris")}, "stacks", {k: meta["stacks"][k] for k in ("verts", "tris")}, stacks,
          "cliffs", {k: meta["cliffs"][k] for k in ("verts", "tris")},
          "grove", [(p["kind"], p["woodTris"], p["cards"]) for p in meta["grove"]["protos"]], "cove pack", cove_pack_bytes())
