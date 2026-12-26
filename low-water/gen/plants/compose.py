"""Puts the three renders together: plants.png (sRGB colour + cut-out) and plants_n.png (bumps + light passing through)."""
import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
import cv2, json, numpy as np
from scipy.ndimage import distance_transform_edt
OUT = LW+'/assets/plants/'
def srgb(x): return np.where(x <= .0031308, x*12.92, 1.055*np.clip(x, 0, None)**(1/2.4)-.055)
def bleed(rgb, a):
    m = a > .35; i = distance_transform_edt(~m, return_distances=False, return_indices=True); f = rgb[i[0], i[1]]
    b = cv2.GaussianBlur(f, (0, 0), 2.0); far = np.clip((.35-a)/.35, 0, 1)[..., None]; return np.where(m[..., None], rgb, f*(1-far*.7)+b*far*.7)
def main():
    rd = lambda n: cv2.imread('/tmp/plants/r_%s.png' % n, -1).astype(np.float32)/65535
    c = rd('col'); a = c[..., 3]; rgb = bleed(srgb(c[..., 2::-1]), a); n = bleed(rd('nrm')[..., 2::-1], a); t = bleed(rd('thk')[..., 2::-1], a)[..., 0]
    v = n[..., :2]*2-1; v *= np.minimum(1, .8/np.maximum(1e-4, np.linalg.norm(v, axis=2)))[..., None]
    # one shared grade so every green belongs to the same warm October light: greens lean to olive and sit a little darker
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]; w = np.clip((g-r)/.16, 0, 1); y = np.clip((g-b)/.3, 0, 1)*(1-np.clip((r-g)/.12, 0, 1))
    rgb = np.dstack([r+.30*np.clip(g-r, 0, 1), g, b*(1-.10*w)])*(1-.115*np.maximum(w, .55*y))[..., None]
    # last touches per tile (colour multiplier, light-through multiplier)
    lay = json.load(open('/tmp/plants/layout.json'))
    for pre, m, k in (('ms_', (.86, .84, .80), .45), ('oat_', (.95, .80, .64), .9), ('gr_plume', (.98, .87, .80), .9), ('fern_wood', (.88, .87, .82), .9), ('fern_hair', (.92, .91, .86), .9), ('as_sprig', (.86, .86, .88), .9), ('bl_russet', (1.0, .92, .84), 1.), ('gv_', (.95, .92, .86), .9), ('ww_', (.92, .92, .88), .9), ('bl_oat', (.95, .94, .88), .92), ('fw_head', (1., .985, .93), .8), ('iv_', (.96, .95, .88), .9)):
        for n_, (x, y_, w_, h_) in lay.items():
            if n_.startswith(pre): s = np.s_[y_-5:y_+h_+5, x-5:x+w_+5]; rgb[s] *= m; t[s] *= k
    A = np.clip(a*1.06, 0, 1)
    cv2.imwrite('/tmp/plants/base_c.png', np.round(np.dstack([rgb[..., ::-1], A]).clip(0, 1)*255).astype(np.uint8)); cv2.imwrite('/tmp/plants/base_n.png', np.round(np.dstack([t, v[..., 1]*.5+.5, v[..., 0]*.5+.5]).clip(0, 1)*255).astype(np.uint8))
main()
