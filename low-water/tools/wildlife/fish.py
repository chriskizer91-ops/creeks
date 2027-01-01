# Repaints the first release's bright sunfish and minnow skins to the muted colours of the creek's own photographs (p22, p25).
import sys
import numpy as np
from PIL import Image
W, out = sys.argv[1:3]
for n in ("sunfish", "minnow"):
    a = np.asarray(Image.open(f"{W}/{n}0.webp").convert("RGBA")).astype(float) / 255
    c = a[..., :3] ** 2.2; l = c @ [.2126, .7152, .0722]
    if n == "sunfish":
        warm = np.clip((c[..., 0] - c[..., 2]) * 2.2, 0, 1)[..., None]; teal = np.clip((c[..., 2] - c[..., 0]) * 3, 0, 1)[..., None]
        k = np.clip(l / .30, .1, 1.5)[..., None]
        o = np.array([.075, .080, .040]) * k; o = o * (1 - warm) + np.array([.17, .135, .060]) * k * warm
        o = o * (1 - teal * .7) + np.array([.13, .23, .21]) * k * teal * .7
    else:
        o = np.where(l[..., None] > .25, l[..., None] * np.array([.52, .50, .42]), c * np.array([.75, .7, .55]))
    Image.fromarray((np.dstack([np.clip(o, 0, 1) ** (1 / 2.2), a[..., 3]]) * 255 + .5).astype(np.uint8)).save(f"{out}/a_{n}.webp", quality=84, exact=True, method=6)
