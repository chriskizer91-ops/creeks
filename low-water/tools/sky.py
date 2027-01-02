# Real captured sky (Poly Haven "Aristea Wreck (Pure Sky)", CC0: broken white cloud, blue gaps, veiled sun) -> assets/pack/sky_dome.webp + src/sky.json
# usage: python3 tools/sky.py sky_4k.hdr
import sys, json, os, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from hdr import load, sun
root = os.path.join(os.path.dirname(__file__), '..')
a = load(sys.argv[1]); H, W = a.shape[:2]
e, z = sun(a); print('sun elev', e, 'az', z)
TARGET = 27.0                       # sun height about 10:30 am, New Year's Day, 32 N
h, w = 1024, 4096
lat = np.linspace(90, 0, h)         # output rows
# monotone stretch so the captured sun sits at TARGET
src = np.where(lat < TARGET, lat * e / TARGET, e + (lat - TARGET) * (90 - e) / (90 - TARGET))
src = np.maximum(src, 0.35)
# Opposite the sun the captured sky is clear low down, while on the hike broken cloud reached the horizon:
# there, stretch the cloud field that sits higher up down over the clear part
az = np.abs(((np.arange(W) + .5) / W - .5) * 360)                   # degrees from the sun
k = np.clip((az - 50) / 60, 0, 1); k = k * k * (3 - 2 * k)
a = np.roll(a, int(round((180 - z) / 360 * W)), 1)                  # sun to the middle column
g2 = src[:, None] * (1 - k) + (33 + src * (90 - 33) / 90)[:, None] * k
y = (90 - g2) / 180 * H - .5; y0 = np.clip(np.floor(y).astype(int), 0, H - 2); f = (y - y0)[..., None]; xi = np.arange(W)[None]
o = (a[y0, xi] * (1 - f) + a[y0 + 1, xi] * f).astype(np.float32)
lum = o @ np.array([.2126, .7152, .0722], np.float32)
ref = np.median(lum); o = o / ref * .92
# white clouds against the blue, as on the hike
sat = 1 - o.min(-1) / np.maximum(o.max(-1), 1e-4); t = np.clip((sat - .12) / .35, 0, 1); o = o * (1.45 - .45 * t * t * (3 - 2 * t))[..., None]
# hold the bright horizon back the way a camera's tone curve would
l2 = np.maximum(o @ np.array([.2126, .7152, .0722], np.float32), 1e-4)[..., None]
o = o * (l2 / .32) ** -.36
M, K = 9.0, 6.0
c = np.minimum(o, M)
# ease out the burned-in disc: the game draws its own sun
enc = np.log2(1 + c * K) / np.log2(1 + M * K)
rng = np.random.default_rng(1); enc = enc * 255 + rng.uniform(-.5, .5, enc.shape)
Image.fromarray(np.clip(np.round(enc), 0, 255).astype(np.uint8)).save(root + '/assets/pack/sky_dome.webp', quality=92, method=6)
# irradiance SH (sky without the disc). axes: y up, +z toward sun azimuth
th = np.radians(lat)[:, None]; ph = ((np.arange(w) + .5) / w - .5)[None] * 2 * np.pi
d = np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.ones_like(ph), np.cos(th) * np.cos(ph)], -1)
# cloud light is nearly white and the ground warms it: keep only a hint of blue in the shade
soft = np.minimum(o, 2.5); sl = (soft @ np.array([.2126, .7152, .0722]))[..., None]; soft = (sl + (soft - sl) * .35) * np.array([1.07, 1.0, .90]) * .74; dw = np.cos(th) * (np.pi / 2 / h) * (2 * np.pi / w)
def basis(d):
    x, y, z = d[..., 0], d[..., 1], d[..., 2]
    return [0.282095 + 0 * x, .488603 * y, .488603 * z, .488603 * x, 1.092548 * x * y, 1.092548 * y * z, .315392 * (3 * z * z - 1), 1.092548 * x * z, .546274 * (x * x - y * y)]
A = [1, 2/3, 2/3, 2/3, .25, .25, .25, .25, .25]      # cosine lobe / pi -> multiply by albedo directly
sh = np.array([[float((soft[..., k] * b * dw).sum()) * A[i] for k in range(3)] for i, b in enumerate(basis(d))])
# light bounced off tan winter ground fills the lower half
g = np.array([.26, .215, .16])
n = 64; tt = np.radians(-(np.arange(n) + .5) / n * 90)[:, None]; pp = ((np.arange(128) + .5) / 128 - .5)[None] * 2 * np.pi
dd = np.stack([np.cos(tt) * np.sin(pp), np.sin(tt) * np.ones_like(pp), np.cos(tt) * np.cos(pp)], -1); ww = np.cos(tt) * (np.pi / 2 / n) * (2 * np.pi / 128) * np.ones_like(pp)
sh += np.array([[float((g[k] * b * ww).sum()) * A[i] for k in range(3)] for i, b in enumerate(basis(dd))])
hz = o[int(h * .955):int(h * .985)].mean(0)           # horizon colour by azimuth, for the haze
hz = np.minimum(hz, 8); hl = hz @ np.array([.2126, .7152, .0722]); m = max(hl.mean() * .9, .95)
hz = (m + (hz - m) * .25) * np.array([1.0, 1.0, 1.02])  # milky, nearly neutral air
json.dump({'elev': TARGET, 'M': M, 'K': K, 'sh': np.round(sh, 4).tolist(),
  'hazeAway': np.round(hz[:300].mean(0), 3).tolist(), 'hazeSun': np.round(hz[w//2-120:w//2+120].mean(0), 3).tolist()}, open(root + '/src/sky.json', 'w'))
print(open(root + '/src/sky.json').read(), os.path.getsize(root + '/assets/pack/sky_dome.webp'))
