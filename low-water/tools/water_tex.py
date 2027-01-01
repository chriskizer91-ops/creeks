# Textures for the water surface and the built things, from Poly Haven scans (CC0).
# python3 tools/water_tex.py <folder with *_Diffuse/nor_gl/arm jpg> ; writes assets/pack/*.webp
import sys, os, math
import numpy as np
from PIL import Image
D = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../assets/pack/")
load = lambda n, s: np.asarray(Image.open(f"{D}/{n}.jpg").convert("RGB").resize((s, s), Image.LANCZOS)).astype(np.float32) / 255
save = lambda a, n, q=80, **k: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(OUT + n + ".webp", quality=q, method=6, **k)

def blur(a, r):  # wrapping box blur, three times
    for _ in range(3):
        for ax in (0, 1):
            k = 2 * r + 1
            a = sum(np.roll(a, o, ax) for o in range(-r, r + 1)) / k
    return a

def label(m):  # connected regions that wrap round the tile
    h, w = m.shape
    lab = np.where(m, np.arange(h * w).reshape(h, w) + 1, 0)
    while True:
        n = lab.copy()
        for ax in (0, 1):
            for s in (1, -1):
                n = np.maximum(n, np.roll(lab, s, ax))
        n = np.where(m, n, 0)
        for _ in range(6):  # jump
            n = np.where(m, np.maximum(n, n.ravel()[np.maximum(n.ravel() - 1, 0)].reshape(h, w)), 0)
        if (n == lab).all(): return lab
        lab = n

def structures():
    for src, name, s in (("concrete_layers_02", "s_concrete", 1024), ("rough_wood", "s_wood", 1024), ("asphalt_02", "s_asphalt", 512), ("rusty_metal_02", "s_rust", 512)):
        c = load(f"{src}_Diffuse_{'2k' if s > 900 else '1k'}", s)
        save(c, name, 86)
        n, r = load(f"{src}_nor_gl_1k", s), load(f"{src}_arm_1k", s)
        save(np.dstack([n[..., 0], n[..., 1], r[..., 1]]), name + "_n", 82)  # xy slope, roughness

def leaves():
    s = 1024
    c = load("forest_floor_Diffuse_2k", s)
    hi, lo = c.max(2), c.min(2)
    sat = (hi - lo) / (hi + .02)
    sand = blur(sat, 40)
    m = blur(((sat > .62) & (hi > .25)).astype(np.float32), 1) > .5
    lab = label(m)
    ids, inv, cnt = np.unique(lab, return_inverse=True, return_counts=True)
    inv = inv.reshape(lab.shape)
    rng = np.random.default_rng(5)
    pr = rng.uniform(.12, 1, len(ids)); pr[cnt < 60] = 0; pr[0] = 0
    pal = np.array([[.36, .27, .19], [.30, .22, .15], [.43, .34, .24], [.24, .18, .13], [.48, .41, .31], [.33, .29, .2]])
    tint = pal[rng.integers(0, len(pal), len(ids))]
    l = (c @ np.array([.35, .5, .15]))
    mean = np.bincount(inv.ravel(), l.ravel()) / cnt
    rel = np.clip(l / mean[inv], .45, 1.7)[..., None]
    col = tint[inv] * (rel * .85 + .15) * .8 + c * np.array([.62, .6, .55]) * .2
    a = pr[inv]
    k = (a > 0).astype(np.float32)
    fill, w = blur(col * k[..., None], 6), blur(k, 6)[..., None]  # colour bleeds past the edge so that mips stay clean
    col = np.where(k[..., None] > 0, col, np.where(w > .01, fill / np.maximum(w, .01), [.33, .26, .18]))
    save(np.dstack([col, a]), "w_leaves", 78, alpha_quality=70, exact=True)
    print("leaf cover", k.mean(), len(ids))

def film():
    # drifting seeds, duckweed and scum: flecks in clumps; the value says at which density a fleck shows
    s = 1024; a = np.zeros((s, s), np.float32); rng = np.random.default_rng(11)
    yy, xx = np.mgrid[-7:8, -7:8]
    def fleck(x, y, r, v):
        x0, y0 = int(x), int(y); t = rng.uniform(0, 3.15); e = rng.uniform(.55, 1)
        dx, dy = xx - (x - x0), yy - (y - y0)
        u, w = dx * math.cos(t) + dy * math.sin(t), (dy * math.cos(t) - dx * math.sin(t)) / e
        g = np.clip(r + .5 - np.hypot(u, w), 0, 1) * v
        ix, iy = (x0 + np.arange(-7, 8)) % s, (y0 + np.arange(-7, 8)) % s
        a[np.ix_(iy, ix)] = np.maximum(a[np.ix_(iy, ix)], g)
    for _ in range(330):  # clumps grow as branching walks
        cx, cy, v = rng.uniform(0, s), rng.uniform(0, s), rng.uniform(.25, 1)
        pts = [(cx, cy)]; n = int(rng.pareto(1.1) * 9 + 5)
        ang = rng.uniform(0, 6.3)
        for _ in range(min(n, 190)):
            px, py = pts[rng.integers(max(0, len(pts) - 14), len(pts))]
            t = ang + rng.normal(0, 1.25)
            q = (px + math.cos(t) * rng.uniform(2, 6.5), py + math.sin(t) * rng.uniform(2, 6.5)); pts.append(q)
            fleck(q[0], q[1], rng.uniform(1.1, 2.9), np.clip(v + rng.normal(0, .06), .1, 1))
    for _ in range(2600): fleck(rng.uniform(0, s), rng.uniform(0, s), rng.uniform(.8, 2.2), rng.uniform(.08, 1) ** 1.5)
    Image.fromarray((a * 255).astype(np.uint8)).save(OUT + "w_film.webp", quality=70, method=6)
    print("film cover", (a > .1).mean())

structures(); leaves(); film()
