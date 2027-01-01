# Packs the ground scans into assets/pack: python3 tools/ground.py <folder with Poly Haven 2k jpgs> <aerial image> [layers|aerial]
# g_alb.webp  7 albedo layers stacked, 1024 px each; g_nrh.webp the same layers as normal x, normal y, height
# g_air.webp  aerial photograph of the site in winter tones, same extent as the terrain grid
import sys, numpy as np
from PIL import Image
SRC, AIR = sys.argv[1], sys.argv[2]
ONLY = sys.argv[3] if len(sys.argv) > 3 else 'all'
OUT = 'assets/pack/'
N = 1024
L = np.array([.2126, .7152, .0722])
def lin(a): return np.clip(a, 0, 1) ** 2.2
def enc(a): return np.clip(a, 0, 1) ** (1 / 2.2)
def load(n, m, mode='RGB'):
    return np.asarray(Image.open(f'{SRC}/{n}_{m}_2k.jpg').convert(mode).resize((N, N), Image.BOX)).astype(np.float32) / 255
def flat(a, r):  # remove large stains that would show as a repeat
    b = a.reshape(64, N // 64, 64, N // 64, 3).mean((1, 3)); r = max(1, r // 16)
    for ax in (0, 1):
        b = sum(np.roll(b, k, ax) for k in range(-r, r + 1)) / (2 * r + 1)
    q = np.linspace(-.5, 63.5, N, endpoint=False) + .5 / 16; i0 = np.floor(q).astype(int); f = (q - i0)[:, None]
    b = b[i0 % 64] * (1 - f[..., None]) + b[(i0 + 1) % 64] * f[..., None]
    im = b[:, i0 % 64] * (1 - f) + b[:, (i0 + 1) % 64] * f
    return a * (a.mean((0, 1)) / np.maximum(im, .01))
def sat(a, s):
    g = (a @ L)[..., None]; return g + (a - g) * s
def degreen(a, tint):  # green and orange leaves turn brown, keep light and dark
    g = (a @ L)[..., None]
    k = np.clip((a[..., 1:2] - a[..., 0:1] * .84) * 30, 0, 1)
    return a * (1 - k) + g * np.array(tint) * k
def level(a, mean, con=1.):  # mean: linear colour the layer should have on average
    m = a.mean((0, 1)); g = a @ L; gm = g.mean()
    a = a * (np.maximum(g, .002) / gm)[..., None] ** (con - 1)
    return a * (np.array(mean) / a.mean((0, 1)))
S = lambda r, g, b: [(x / 255) ** 2.2 for x in (r, g, b)]
def orange(a):
    g = (a @ L)[..., None]; s = (a.max(-1) - a.min(-1)) / np.maximum(a.max(-1), .01)
    k = np.clip((s - .62) * 4, 0, 1)[..., None]
    return a * (1 - k) + g * np.array([1.25, .96, .68]) * .62 * k
LAYERS = [
    ('ganges_river_pebbles', lambda a: level(sat(a, .36), S(152, 142, 125), 1.05), 1.),
    ('brown_mud_03', lambda a: level(sat(flat(a, 200), .8), S(104, 91, 75), .9), 1.),
    ('forest_leaves_03', lambda a: level(sat(degreen(a, (1.25, .97, .68)), .8), S(106, 90, 71), 1.05), 1.),
    ('leaves_forest_ground', lambda a: level(sat(orange(flat(a, 250)), .5), S(108, 93, 76), .74), 1.),
    ('withered_grass', lambda a: level(sat(flat(a, 200), .72), S(163, 142, 106), 1.5), 1.),
    ('gravel_floor_02', lambda a: level(sat(a, .8), S(160, 153, 139), .9), 1.),
    ('river_small_rocks', lambda a: level(sat(flat(a, 250), .7), S(122, 113, 97), 1.1), 1.),
]
def save(a, name, q):
    Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(OUT + name, 'webp', quality=q, method=6)
if ONLY in ('all', 'layers'):
    alb, nrh = [], []
    for n, f, k in LAYERS:
        alb.append(enc(f(lin(load(n, 'Diffuse')))))
        h = load(n, 'Displacement', 'L'); lo, hi = np.percentile(h, [.5, 99.5]); h = np.clip((h - lo) / (hi - lo), 0, 1)
        t = load(n, 'nor_gl')
        nrh.append(np.dstack([t[..., 0], t[..., 1], h]))
        print(n, 'mean', (alb[-1].mean((0, 1)) * 255).round(), 'height', h.mean().round(2))
    save(np.concatenate(alb), 'g_alb.webp', 70); save(np.concatenate(nrh), 'g_nrh.webp', 68)
if ONLY in ('all', 'aerial'):
    im = Image.open(AIR).convert('RGB').resize((2048, 2294), Image.LANCZOS)
    a = lin(np.asarray(im).astype(np.float32) / 255)
    g = (a @ L)[..., None]
    k = np.clip((a[..., 1:2] / np.maximum(a[..., 0:1], .01) - .86) * 3.2, 0, 1)  # greenness
    brown = g * np.array([1.2, .985, .68])
    a = a * (1 - k * .85) + brown * k * .85
    a = a * .9 + g * .1
    save(enc(a * 1.02), 'g_air.webp', 52)
