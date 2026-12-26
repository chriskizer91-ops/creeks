"""Builds every plant mesh (near and middle levels; far level with --far after impostors.py). Y up, metres."""
import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
import numpy as np, json, cv2, sys, zlib
from scipy.spatial import cKDTree
OUT = LW+'/assets/plants/'; S = 2048
LAY = json.load(open('/tmp/plants/layout.json')); ALPHA = cv2.imread('/tmp/plants/base_c.png', -1)[..., 3]
UP = np.array([0, 1., 0])
def nz(v): v = np.asarray(v, float); return v/(np.linalg.norm(v, axis=-1, keepdims=True)+1e-12)
def rot(v, ax, a):
    c, s = np.cos(a), np.sin(a); return v*c+np.cross(ax, v)*s+ax*np.sum(ax*v, -1, keepdims=True)*(1-c)
r = np.random.default_rng(1)
U = lambda a=0., b=1.: r.uniform(a, b)
def hz(a, y=0.): return np.array([np.sin(a), y, np.cos(a)])

class Mesh:
    def __init__(s): s.P = []; s.N = []; s.T = []; s.E = []; s.I = []; s.n = 0
    def add(s, p, n, t, sway, phase, hue, idx, op=-1):
        k = len(p); e = np.zeros((k, 4)); e[:, 0] = np.clip(sway, 0, 1)*255; e[:, 1] = phase; e[:, 2] = op; e[:, 3] = hue
        s.P.append(np.asarray(p, float)); s.N.append(np.asarray(n, float)); s.T.append(np.asarray(t, float)); s.E.append(e); s.I.append(np.asarray(idx, int).reshape(-1, 3)+s.n); s.n += k
    def done(s, opfn):
        p, n, t, e, i = map(np.concatenate, (s.P, s.N, s.T, s.E, s.I)); n = nz(n); o = opfn(p); e[:, 2] = np.where(e[:, 2] < 0, np.clip(o, 0, 1)*255, e[:, 2])
        g = np.cross(p[i[:, 1]]-p[i[:, 0]], p[i[:, 2]]-p[i[:, 0]]); ok = np.linalg.norm(g, axis=1) > 1e-10; i, g = i[ok], g[ok]
        f = np.sum(g*n[i].sum(1), 1) < 0; i[f] = i[f][:, [0, 2, 1]]
        key = np.round(np.c_[p*2e4, n*60, t*8192, e], 0); _, a, b = np.unique(key, axis=0, return_index=True, return_inverse=True); i = b.ravel()[i]
        u, j = np.unique(i.ravel(), return_inverse=True); a = a[u]  # drop unused, keep order of first use
        return dict(pos=p[a].astype(np.float32), nrm=n[a].astype(np.float32), uv=t[a].astype(np.float32), ext=np.round(e[a]).astype(np.uint8), idx=j.reshape(-1, 3).astype(np.uint32))

def uv(tile, u, t):
    x, y, w, h = LAY[tile]; return np.stack([(x+np.asarray(u)*w)/S, (y+(1-np.asarray(t))*h)/S], -1)
_pc = {}
def profile(tile, ts, pad=.02):
    """left and right edge of the drawn leaf at each row t (0 bottom .. 1 top)"""
    if tile not in _pc:
        x, y, w, h = LAY[tile]; a = ALPHA[y:y+h, x:x+w][::-1] > 70; l = np.where(a.any(1), a.argmax(1), w//2)/w; q = np.where(a.any(1), w-a[:, ::-1].argmax(1), w//2)/w; _pc[tile] = (l, q)
    l, q = _pc[tile]; h = len(l); ts = np.asarray(ts); st = np.diff(ts).max()*.55; L = []; Rr = []
    for t in ts:
        a, b = int(max(0, (t-st)*h)), int(min(h, (t+st)*h))+1; L.append(l[a:b].min()-pad); Rr.append(q[a:b].max()+pad)
    return np.clip(L, 0, 1), np.clip(Rr, 0, 1)

def path(o, D, N, L, g=0., p=1., twist=0., m=24, wander=None):
    """a stem or leaf midline that starts along D and is bent down by its own weight. returns fn(t)->(C, S(side), N, T)"""
    d = nz(D); s = nz(np.cross(d, N)); C = [np.asarray(o, float)]; T = [d]
    for k in range(m):
        t = (k+.5)/m; f = np.array([0, -1., 0])*g*t**p; 
        if wander is not None: f = f+wander(t)
        d = nz(d+f/m*2); C.append(C[-1]+d*L/m); T.append(d)
    C = np.array(C); T = np.array(T); tt = np.linspace(0, 1, m+1)
    def at(t):
        t = np.asarray(t, float); c = np.stack([np.interp(t, tt, C[:, i]) for i in range(3)], -1); q = nz(np.stack([np.interp(t, tt, T[:, i]) for i in range(3)], -1))
        S_ = nz(s-q*np.sum(q*s, -1, keepdims=True)); n = np.cross(S_, q)
        if twist: a = (twist*t)[..., None]; S_, n = S_*np.cos(a)+n*np.sin(a), n*np.cos(a)-S_*np.sin(a)
        return c, S_, n, q
    return at

def sheet(M, at, ts, W, tile, cols=2, fold=0., sway=(0, 1), ph=0, hue=128, lean=.35, uvt=(0, 1), ul=None, ur=None, tip=True, wpx=None, op=-1, nout=None, wave=0.):
    """a blade or leaf: W = half widths at rows ts. With ul/ur given the sheet hugs the drawn leaf and W is the metre width of the whole tile."""
    ts = np.asarray(ts, float); c, s, n, q = at(ts); k = len(ts); us = np.linspace(-1, 1, cols); P = []; Nn = []; T = []; ids = []; sw = []; cnt = 0; W = np.broadcast_to(W, (k,))
    for i in range(k):
        pt = tip and i == k-1; row = []
        for u in ([0.] if pt else us):
            if ul is None: x = u*W[i]; tu = .5+.5*u
            else: tu = ul[i]+(ur[i]-ul[i])*(.5+.5*u) if cols < 3 or pt else (.5+(ur[i]-.5)*u if u > 0 else .5+(.5-ul[i])*u); x = (tu-.5)*W[i]
            half = W[i] if ul is None else W[i]*.5
            P.append(c[i]+s[i]*x+n[i]*(fold*abs(x)+wave*half*np.sin(i*2.1+u))); Nn.append(nz(nz(n[i]-s[i]*np.sign(u)*fold*(cols > 2))+UP*lean if nout is None else n[i]+np.asarray(nout))); T.append(uv(tile, tu, uvt[0]+(uvt[1]-uvt[0])*ts[i])); sw.append(sway[0]+(sway[1]-sway[0])*ts[i]**1.5); row.append(cnt); cnt += 1
        ids.append(row)
    F = []
    for a, b in zip(ids[:-1], ids[1:]):
        if len(b) == 1: F += [(a[j], a[j+1], b[0]) for j in range(len(a)-1)]
        else: F += sum([[(a[j], a[j+1], b[j]), (a[j+1], b[j+1], b[j])] for j in range(len(a)-1)], [])
    M.add(P, Nn, T, sw, ph, hue, F, op)

def card(M, at, tile, size, rows=2, cols=3, fold=.1, **k):
    """a leaf cut-out of real length `size`, trimmed close to its drawn edge"""
    ts = np.linspace(0, 1, rows+1); a, b = profile(tile, ts); w = LAY[tile][2]/LAY[tile][3]*size*k.pop('wide', 1.); sheet(M, at, ts, w, tile, cols, fold, ul=a, ur=b, tip=False, **k)

def blade(M, o, D, N, L, w, tile, seg=4, g=.6, p=1., twist=0., fold=.35, lod=0, shape='grass', **k):
    if lod: seg = max(2, seg-1 if lod == 1 else 2); fold = 0
    ts = np.linspace(0, 1, seg+1); at = path(o, D, N, L, g, p, twist)
    if shape == 'grass': W = w*np.interp(ts, [0, .12, .45, .8, 1], [.55, .85, 1, .62, 0])
    elif shape == 'oat': W = w*np.interp(ts, [0, .12, .33, .7, 1], [.22, .75, 1, .62, 0])
    else: W = w*np.interp(ts, [0, .2, .6, .9, 1], [1, 1, .85, .4, 0])
    sheet(M, at, ts, np.maximum(W, 0), tile, 2 if lod else 3, fold, **k)

def tube(M, at, ts, R, tile, sides=3, sway=(0, .5), ph=0, hue=128, uvt=(0, 1), cap=False, lean=.15, op=-1, swp=1.5):
    ts = np.asarray(ts, float); c, s, n, q = at(ts); R = np.broadcast_to(R, ts.shape); a = np.linspace(0, 2*np.pi, sides+1); d = np.cos(a)[None, :, None]*s[:, None]+np.sin(a)[None, :, None]*n[:, None]
    P = (c[:, None]+d*R[:, None, None]).reshape(-1, 3); Nn = nz(d+UP*lean).reshape(-1, 3); T = uv(tile, np.broadcast_to(np.linspace(0, 1, sides+1), (len(ts), sides+1)).ravel(), np.repeat(uvt[0]+(uvt[1]-uvt[0])*ts, sides+1)); k = sides+1
    i = (np.arange(len(ts)-1)[:, None]*k+np.arange(sides)).ravel(); F = np.vstack([np.stack([i, i+1, i+k], 1), np.stack([i+1, i+k+1, i+k], 1)])
    M.add(P, Nn, T, np.repeat(sway[0]+(sway[1]-sway[0])*ts**swp, k), ph, hue, F, op)
    if cap: b = (len(ts)-1)*k; M.add(np.vstack([P[b:], c[-1:]+q[-1:]*R[-1]*1.2]), np.vstack([Nn[b:], q[-1:]]), np.vstack([T[b:], T[b:b+1]]), sway[1], ph, hue, [(j, j+1, k) for j in range(sides)], op)
def stemlet(M, at, n, R0, R1, tile, lod, **k):
    """round 3-sided stem up close, a flat ribbon farther off"""
    if lod == 0: tube(M, at, np.linspace(0, 1, n+1), np.linspace(R0, R1, n+1), tile, **k)
    else:
        n = max(1, n//2); ts = np.linspace(0, 1, n+1); k.pop('sides', 0); k.pop('cap', 0); sheet(M, at, ts, np.linspace(R0, R1, n+1)*1.25, tile, 2, 0, tip=False, **k)

hue = lambda s=18: int(np.clip(128+r.normal(0, s), 60, 196))
def clump(H, rad, base=.22):
    def f(p):
        h = np.clip(p[:, 1]/H, 0, 1); q = np.clip(np.hypot(p[:, 0], p[:, 2])/rad, 0, 1); return np.clip(base+(1-base)*h**.75+.28*q*(1-h), 0, 1)
    return f
PL = {}
def plant(name, **meta):
    def d(f): PL[name] = (f, meta); return f
    return d

# ------------------------------------------------------------------ sea oats
def seaoats(n, H, spread):
    def f(M, lod):
        for i in range(n):
            a = i*2.39996+U(-.35, .35); ph = U(0, 255); h_ = hz(a); o = hz(U(0, 6.3))*U(.0, .05); L = H*U(.86, 1.10); ln = U(.10, spread); hu = hue(); D = UP+h_*ln; g = U(1.5, 2.3)
            at = path(o, D, -h_, L, g, 3.6); arch = lambda t: t**1.5; stemlet(M, at, 5, .0021, .0011, 'st_straw', lod, sway=(0, .75), ph=ph, hue=hu)
            for k in range(6):
                t = .14+.105*k+U(-.025, .025); sd = a+np.pi/2*(1 if k % 2 else -1)+U(-.55, .55)+(.4 if k % 2 else -.4); c, s_, n_, q = at(np.array([t])); Ld = U(.15, .235)*(1-.25*abs(k-2.5)/2.5); D2 = q[0]*U(.55, .95)+hz(sd)*.9; tw = U(-.7, .7); hl = hue(22); gg = U(.9, 1.7); wd = U(.0105, .0138); keep = k in (0, 2, 3, 5)
                if lod and not keep: continue
                blade(M, c[0], D2, -hz(sd)+UP*.9, Ld*(1.12 if lod else 1), wd*(1.45 if lod else 1), 'bl_oat', 3, gg, .8, tw, .22, lod, 'oat', sway=(.75*arch(t), .75*arch(t)+.28), ph=ph, hue=hl)
            if lod == 0:
                for k in range(15):
                    t = .66+.34*(k/14)**.9; c, s_, n_, q = at(np.array([t])); sd = a+np.pi/2*(1 if k % 2 else -1)+U(-.7, .7); fa = U(0, 6.3); v = hz(sd)*U(.5, 1.25)*(1.1-.35*(k/14)); size = U(.052, .068)*(1-.12*k/14)
                    a2 = path(c[0], v+UP*.12, hz(fa)*.8+UP*.5, size, 3.6, .15); card(M, a2, 'oat_spk%d' % (1+int(U(0, 2.99))), size, 2, 2, 0, sway=(.75*arch(t), min(1, .75*arch(t)+.25)), ph=ph, hue=hue(12), lean=.5, op=min(255, 150+105*t))
            else:
                for _ in range(15): [U() for _ in range(6)]; r.normal()
                c, s_, n_, q = at(np.array([.62])); a2 = path(c[0], q[0], nz(np.cross(q[0], hz(a+1.2))), L*.42, g*.8, 1.); card(M, a2, 'oat_spray', L*.42, 3, 2, 0, sway=(.4, 1), ph=ph, hue=hu, lean=.5, wide=1.15)
        for i in range(8):
            a = U(0, 6.3); L = U(.2, .34); args = (hz(a)*.02, UP+hz(a)*U(.5, 1.1), -hz(a)+UP*.3, L, U(.006, .008)); g = U(.7, 1.2); ph = U(0, 255); hu = hue()
            if lod and i % 2: continue
            blade(M, *args, 'bl_oat', 3, g, 1, 0, .25, lod, 'oat', sway=(0, .5), ph=ph, hue=hu)
    return f
for k, a in (('a', (9, .82, .34)), ('b', (7, .94, .26)), ('c', (8, .66, .46))): PL['seaoats_'+k] = (seaoats(*a), dict(grow='shaded bank, wet edge', space=.35, op=(a[1]*.95, .4)))

# ------------------------------------------------------------------ grasses
def grass(n, L0, L1, w, tiles, wt, ln, g, seg=4, rad=.05, fold=.35, keep=2, wide=1.6, extra=None, hs=20):
    def f(M, lod):
        for i in range(n):
            a = i*2.39996+U(-.5, .5); q = np.sqrt((i+.5)/n); o = hz(a+U(-.4, .4))*rad*q; L = U(L0, L1)*(1-.12*q); lean = ln[0]+(ln[1]-ln[0])*q*U(.5, 1.25); tl = tiles[int(np.searchsorted(np.cumsum(wt), U(0, .999)))]; gg = U(*g); tw = U(-.9, .9); wd = w*U(.8, 1.2); hu = hue(hs); ph = U(0, 255)
            if lod and i % keep: continue
            blade(M, o, UP+hz(a)*lean, -hz(a)+UP*.15, L, wd*(wide if lod else 1), tl, seg, gg, 1.1, tw, fold, lod, sway=(0, min(1, L/L1)), ph=ph, hue=hu)
        if extra: extra(M, lod)
    return f
def bs_culms(M, lod):
    for i in range(15):
        a = i*2.39996+U(-.4, .4); o = hz(a)*U(0, .05); L = U(.50, .70); ph = U(0, 255); hu = hue(); at = path(o, UP+hz(a)*U(.06, .32), -hz(a), L, U(.10, .30), 1.6); fa = U(0, 3.1); s1 = U(.13, .18); tn = int(U(1, 2.99)); s2 = U(-.5, .5)
        if lod and i % 5 > 2: continue
        stemlet(M, at, 3, .0016, .0008, 'st_russet', lod, sway=(0, .75), ph=ph, hue=hu); c, s_, n_, q = at(np.array([.985])); card(M, path(c[0], q[0]+hz(fa)*.15, hz(fa), s1*(1.1 if lod else 1), .5, 1), 'bs_plume%d' % tn, s1*(1.1 if lod else 1), 2 if lod == 0 else 1, 2, 0, sway=(.75, 1), ph=ph, hue=hu, lean=.6, wide=1.25 if lod else 1)
        if lod == 0:
            c, s_, n_, q = at(np.array([.74])); D = q[0]+hz(a+s2*3)*.55; card(M, path(c[0], D, hz(fa+1), s1*.8, .6, 1), 'bs_plume%d' % (3-tn), s1*.8, 2, 2, 0, sway=(.5, .85), ph=ph, hue=hu, lean=.6)
PL['bunchgrass_a'] = (grass(72, .26, .60, .0027, ['bl_gold', 'bl_russet', 'bl_tan'], [.30, .45, .25], (.06, .70), (.35, 1.5), rad=.075, extra=bs_culms), dict(grow='sunny gravel, dry bank top', space=.45, op=(.75, .35)))
def sw_culms(M, lod):
    for i in range(9):
        a = i*2.39996+U(-.4, .4); o = hz(a)*U(0, .06); L = U(.74, .92); ph = U(0, 255); hu = hue(); at = path(o, UP+hz(a)*U(.05, .28), -hz(a), L, U(.10, .22), 1.6); fa = U(0, 3.1); s1 = U(.26, .33); la = U(0, 6.3); lg = U(.24, .36); t2 = U(.3, .55)
        if lod and i % 3 == 2: continue
        stemlet(M, at, 3, .0022, .0011, 'st_straw', lod, sway=(0, .7), ph=ph, hue=hu); c, s_, n_, q = at(np.array([.96]))
        for j in range(1 if lod else 2): card(M, path(c[0], q[0], hz(fa+j*1.6), s1, .35, 1), 'sw_panicle', s1, 2, 2, 0, sway=(.7, 1), ph=ph, hue=hu, lean=.6, wide=1.1)
        c, s_, n_, q = at(np.array([t2]))
        if lod == 0: blade(M, c[0], q[0]*.9+hz(la)*.6, -hz(la)+UP*.4, lg, .0042, 'bl_tan', 4, 1., 1, .3, .3, lod, sway=(.25, .8), ph=ph, hue=hu)
PL['bunchgrass_b'] = (grass(62, .38, .86, .0041, ['bl_tan', 'bl_gold', 'bl_green'], [.42, .26, .32], (.06, .62), (.45, 1.7), rad=.085, extra=sw_culms), dict(grow='bank top, sunny gravel', space=.6, op=(1.05, .45)))
PL['shortgrass_a'] = (grass(56, .09, .21, .0019, ['bl_green', 'bl_tan', 'bl_gold'], [.48, .37, .15], (.15, 1.1), (.3, 1.1), 3, .055, .3, 2, 1.7), dict(grow='bank, sunny gravel, between stones', space=.16, op=(.16, .16)))
PL['sedge_a'] = (grass(64, .32, .52, .0026, ['bl_sedge', 'bl_green'], [.8, .2], (.10, .75), (1.0, 2.2), 5, .05, .35, 2, 1.6), dict(grow='wet edge, shaded bank', space=.3, op=(.34, .35)))

# ------------------------------------------------------------------ water-willow, horsetail, cattail
def wwillow(n, H, rad):
    def f(M, lod):
        for i in range(n):
            a = i*2.39996+U(-.4, .4); o = hz(a)*rad*np.sqrt((i+.3)/n); ph = U(0, 255); L = H*U(.78, 1.08); hu = hue(); at = path(o, UP+hz(a)*U(.05, .30), -hz(a), L, U(-.1, .12), 1, wander=lambda t, z=U(-.5, .5): hz(a+1.5)*z*np.sin(t*5)); stemlet(M, at, 4, .0026, .0014, 'st_green', lod, sway=(0, .6), ph=ph, hue=hu)
            az = U(0, 3.1); np_ = 8
            for k in range(np_):
                t = .20+.79*k/(np_-1); c, s_, n_, q = at(np.array([t]))
                for sd in (0, np.pi):
                    b = az+k*np.pi/2+sd+U(-.25, .25); Lf = U(.12, .165)*(1-.32*abs(t-.6)/.4)*(1 if k < np_-1 else .7); up = .62+.9*max(0, t-.6)/.4+U(-.1, .1); gg = U(.9, 1.7); tn = 2 if U() < .32-.25*t+.08 else 1; hl = hue(16)
                    if lod and (k+(sd > 0)) % 2: continue
                    if lod: blade(M, c[0], hz(b)+UP*up, UP-hz(b)*.6, Lf*1.12, .0105, 'ww_leaf%d' % tn if 0 else 'bl_green', 2, gg, 1, 0, 0, 2, 'oat', sway=(.6*t**1.5, .6*t**1.5+.3), ph=ph, hue=hl)
                    else: card(M, path(c[0], hz(b)+UP*up, UP-hz(b)*.6, Lf, gg, 1), 'ww_leaf%d' % tn, Lf, 3, 2, 0, sway=(.6*t**1.5, .6*t**1.5+.3), ph=ph, hue=hl, lean=.35, wide=1.28)
    return f
PL['waterwillow_a'] = (wwillow(7, .52, .13), dict(grow='water, wet edge, gravel bar (colonies, stems stand in up to 15 cm of water)', space=.22, op=(.5, .28))); PL['waterwillow_b'] = (wwillow(8, .42, .17), dict(grow='water, wet edge, gravel bar (colonies)', space=.24, op=(.42, .3)))
@plant('horsetail_a', grow='wet edge, wet gravel', space=.2, op=(.55, .2))
def _(M, lod):
    for i in range(26):
        a = i*2.39996+U(-.6, .6); o = hz(a)*.11*np.sqrt((i+.3)/26); L = U(.34, .64); ph = U(0, 255); hu = hue(14); D = UP+hz(a)*U(.0, .20); g = U(-.05, .15); R = U(.0028, .0038); k = L/.64
        if lod and i % 3 == 2: continue
        at = path(o, D, -hz(a), L, g, 1.5); ts = [0, .45, .93, 1.] if lod == 0 else [0, .55, 1]
        if lod == 0: tube(M, at, ts, [R, R*.95, R*.8, R*.08], 'st_horsetail', 3, sway=(0, .55*k), ph=ph, hue=hu, uvt=(0, k*.98))
        else: sheet(M, path(o, D, hz(i*1.3), L, g, 1.5), ts, np.array([R, R*.95, 0])*1.7, 'st_horsetail', 2, 0, sway=(0, .55*k), ph=ph, hue=hu, uvt=(0, k*.98))
@plant('cattail_a', grow='water (to 30 cm), wet edge', space=.55, op=(1.7, .5))
def _(M, lod):
    for i in range(34):
        a = i*2.39996+U(-.5, .5); o = hz(a)*.12*np.sqrt((i+.3)/34); L = U(1.0, 1.95); ph = U(0, 255); hu = hue(); D = UP+hz(a)*U(.03, .26); g = U(.15, .95)*(2.6 if i % 6 == 5 else 1); w = U(.0085, .0125); tl = 'bl_cattail' if U() < .8 else 'bl_gold'; tw = U(-1.6, 1.6)
        if lod and i % 2: continue
        blade(M, o, D, -hz(a), L, w*(1.5 if lod else 1), tl, 5, g, 2.6, tw, .22, lod, 'reed', sway=(0, .8), ph=ph, hue=hu)
    for i in range(4):
        a = i*1.8+U(-.4, .4); o = hz(a)*.05; L = U(1.35, 1.72); ph = U(0, 255); at = path(o, UP+hz(a)*U(.03, .13), -hz(a), L, .05, 2); hu = hue(8); stemlet(M, at, 4, .0045, .003, 'st_straw', lod, sway=(0, .6), ph=ph, hue=hu)
        lh = U(.15, .19)/L; t0 = 1-lh-.07; R = .0125; tr = t0+lh*np.array([0, .03, .5, .97, 1.]); fa = U(0, 6.3); burst = i < 3; sz = U(.13, .17)
        if lod == 0: tube(M, at, tr, R*np.array([.3, .92, 1, .92, .3]), 'cat_head', 7, sway=(.45, .6), ph=ph, hue=128, swp=1, uvt=(-t0/lh*0, 1))
        elif 1: tube(M, at, [tr[0], tr[1], tr[3], tr[4]], R*np.array([.3, .95, .95, .3]), 'cat_head', 4, sway=(.45, .6), ph=ph, hue=128, swp=1)
        if burst:
            for j in range(3 if lod == 0 else 1):
                c, s_, n_, q = at(np.array([t0+lh*(.35+.22*j)])); b = fa+j*1.1; x, y, w, h = LAY['cat_fluff']; H = sz*(.95 if j == 0 else .7); Wd = H*w/h*.62; c0 = c[0]+hz(b)*R*.55; e1 = hz(b)*.95+UP*-.25; ts = np.linspace(0, 1, 3); P = []; T = []; N_ = []; F = []
                for y_ in range(3):
                    for x_ in range(3): u_ = x_/2; v_ = y_/2; P.append(c0+e1*Wd*u_*(.9 if v_ > .5 else 1)-UP*Wd*.35*u_*u_+UP*H*(v_-.5)+np.cross(UP, hz(b))*.018*np.sin(v_*3+u_*2)*u_); T.append(uv('cat_fluff', .06+.92*u_, .02+.96*v_)); N_.append(nz(np.cross(UP, hz(b))*.5+UP*.6+hz(b)*.3))
                for y_ in range(2):
                    for x_ in range(2): k = y_*3+x_; F += [(k, k+1, k+3), (k+1, k+4, k+3)]
                M.add(P, N_, T, .75, ph, 128, F)

# ------------------------------------------------------------------ ferns
@plant('fern_a', grow='wall (seeps in limestone); hangs, wall at z=0, origin = where it is rooted', space=.3, hang=1, op=None)
def _(M, lod):
    for i in range(34):
        x = U(-.16, .16); L = U(.24, .44)*(1-.7*abs(x)); a = x*4.2+U(-.7, .7); up = U(-.25, .85); ph = U(0, 255); hu = hue(14); g = U(1.5, 2.6); D = np.array([np.sin(a), up, np.cos(a)*.9+.15]); tw = U(-.4, .4)
        if lod and i % 5 > 1: continue
        k = 1.25 if lod else 1; o = np.array([x, U(-.03, .03)*0-abs(x)*.15, .008]); at = path(o, D, UP+np.array([0, 0, -.4]), L*k, g, .7, tw); card(M, at, 'fern_hair', L*k, 5 if lod == 0 else 3, 3, -.28, sway=(0, 1), ph=ph, hue=hu, lean=.35, wide=1.12)
@plant('fern_b', grow='shaded bank, wet edge, ledges and foot of walls', space=.55, op=(.35, .5))
def _(M, lod):
    for i in range(17):
        q = i/17; a = i*2.39996+U(-.25, .25); inner = i < 4; L = U(.30, .38) if inner else U(.46, .64); ph = U(0, 255); hu = hue(18); D = UP*(1.5 if inner else U(1.0, 1.7))+hz(a)*(.5 if inner else 1.); g = U(1.0, 1.35)*(.8 if inner else 1.1)
        if lod and i % 2 and not inner: continue
        at = path(hz(a)*.02+UP*.01, D, -hz(a)+UP*.8, L, g, .8, U(-.25, .25)); card(M, at, 'fern_wood', L, 6 if lod == 0 else 3, 5 if lod == 0 else 3, -.22 if lod == 0 else -.12, sway=(0, .8), ph=ph, hue=hu, lean=.35, wide=.86)

# ------------------------------------------------------------------ flowers
def frostweed(M, lod):
    for i in range(5):
        a = i*2.39996+U(-.4, .4); o = hz(a)*.06*np.sqrt((i+.2)/5); ph = U(0, 255); L = U(.60, .82); hu = hue(); at = path(o, UP+hz(a)*U(.05, .28), -hz(a), L, .05, 1, wander=lambda t, z=U(-.4, .4): hz(a+1.5)*z*np.sin(t*6)); stemlet(M, at, 4, .0040, .0022, 'st_green', lod, sway=(0, .6), ph=ph, hue=hu); az = U(0, 6.3)
        for k in range(11):
            t = .16+.76*k/10; c, s_, n_, q = at(np.array([t])); b = az+k*2.4; Lf = U(.12, .175)*np.interp(t, [0, .35, .7, 1], [.8, 1, .8, .45]); gg = U(.7, 1.5); tn = 2 if U() < .55-.65*t else 1; hl = hue(18); up = U(.25, .6); tw = U(-.3, .3)
            if lod and k % 2: continue
            card(M, path(c[0]+hz(b)*.003, hz(b)+UP*up, UP-hz(b)*.3, Lf*(1.15 if lod else 1), gg, .9, tw), 'fw_leaf%d' % tn, Lf*(1.15 if lod else 1), 3 if lod == 0 else 2, 3 if lod == 0 else 2, .16, sway=(.6*t**1.5, .6*t**1.5+.22), ph=ph, hue=hl, wide=1.0)
        c, s_, n_, q = at(np.array([.97])); fz = U(.115, .145); b0 = U(0, 6.3)
        for j in range(3 if lod == 0 else 2):
            b = b0+j*2.1; k_ = fz*(1 if j == 0 else .8); D = q[0]*1.0+hz(b)*.32; card(M, path(c[0]-q[0]*.012*j, D, -hz(b)+UP*.6, k_, .25 if j else .1, 1), 'fw_head', k_, 2, 3 if lod == 0 else 2, -.25 if j == 0 else 0, sway=(.6, .85), ph=ph, hue=128, lean=.7)
PL['forb_a'] = (frostweed, dict(grow='shaded bank, wood edge', space=.5, op=(.78, .3)))
def goldenrod(M, lod):
    for i in range(6):
        a = i*2.39996+U(-.4, .4); o = hz(a)*.06*np.sqrt((i+.2)/6); ph = U(0, 255); L = U(.52, .70); hu = hue(); at = path(o, UP+hz(a)*U(.05, .26), -hz(a), L, .12, 1.4); stemlet(M, at, 4, .0030, .0017, 'st_green', lod, sway=(0, .6), ph=ph, hue=hu); az = U(0, 6.3)
        for k in range(17):
            t = .10+.86*k/16; c, s_, n_, q = at(np.array([t])); b = az+k*2.4; Lf = U(.075, .115)*np.interp(t, [0, .4, 1], [1, 1, .45]); gg = U(.5, 1.4); tn = 2 if U() < .7-1.2*t else 1; hl = hue(18); up = U(.3, .8)
            if lod and k % 3: continue
            if lod: blade(M, c[0], hz(b)+UP*up, UP-hz(b)*.4, Lf*1.25, .0115, 'bl_green' if tn == 1 else 'bl_gold', 2, gg, 1, 0, 0, 2, 'oat', sway=(.6*t**1.5, .6*t**1.5+.2), ph=ph, hue=hl)
            else: card(M, path(c[0], hz(b)+UP*up, UP-hz(b)*.4, Lf, gg, 1), 'gr_leaf%d' % tn, Lf, 2, 3, .22, sway=(.6*t**1.5, .6*t**1.5+.2), ph=ph, hue=hl)
        c, s_, n_, q = at(np.array([.93])); fz = U(.17, .22); b0 = U(0, 6.3)
        for j in range(4 if lod == 0 else 2):
            b = b0+j*1.7; k_ = fz*(1 if j == 0 else U(.6, .8)); D = q[0]+hz(b)*(.12 if j == 0 else .5); cc = c[0]-q[0]*.03*j; card(M, path(cc, D, nz(np.cross(q[0], hz(b))), k_, .5 if j == 0 else .9, 1), 'gr_plume%d' % (1+j % 2), k_, 3 if lod == 0 else 2, 2, 0, sway=(.6, 1), ph=ph, hue=hue(8), lean=.6)
PL['forb_b'] = (goldenrod, dict(grow='bank top, sunny bank', space=.45, op=(.8, .3)))
@plant('aster_a', grow='sunny bank, bank top, between stones', space=.4, op=(.38, .3))
def _(M, lod):
    tips = []
    for i in range(40):
        q = np.sqrt((i+.5)/40); a = i*2.39996+U(-.3, .3); L = U(.27, .40)*(1-.1*q); ph = U(0, 255); hu = hue(); g = U(.3, .7); D = UP+hz(a)*q*1.35; N0 = nz(np.cross(UP, hz(a+U(-1, 1))))+UP*.1; at = path(hz(a)*.02, D, N0, L, g, 1.2); tips.append((at, ph, a))
        if lod and i % 5 > 2: continue
        card(M, at, 'as_sprig', L*(1.08 if lod else 1), 3 if lod == 0 else 1, 2, 0, sway=(0, .7), ph=ph, hue=hu, lean=.6, wide=1.15 if lod else 1)
    for i in range(104):
        at, ph, a = tips[i % 40]; t = .95 if i < 40 else U(.66, .93); c, s_, n_, q = at(np.array([t])); sz = U(.0125, .0165); n = nz(UP*U(.5, 1.2)+q[0]*.4+hz(a+U(-1, 1))*U(.2, .8)); o = c[0]+n*.007+(hz(U(0, 6.3))*U(.0, .016) if i >= 40 else 0); rr = U(0, 6.3); tl = 'as_flower%d' % (1+int(U(0, 2.99)))
        if lod and i % 5 > 1: continue
        sz *= 1.45 if lod else 1; s1 = nz(np.cross(n, hz(rr))); s2 = np.cross(n, s1); co = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; P = [o+(s1*x+s2*y)*sz+n*sz*(.28 if lod == 0 else 0) for x, y in co]; T = [uv(tl, .5+.5*x, .5+.5*y) for x, y in co]; Nn = [nz(n+UP*.3)]*4
        if lod == 0: P.append(o-n*sz*.12); T.append(uv(tl, .5, .5)); Nn.append(nz(n+UP*.3)); F = [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)]
        else: F = [(0, 1, 2), (0, 2, 3)]
        M.add(P, Nn, T, .72, ph, hue(10), F, 235)

# ------------------------------------------------------------------ vines
def bulge(x, y, H=1.8): return .035+.12*np.clip(1-(x/.62)**2, 0, 1)**.6*(.55+.45*np.sin(np.clip(-y/H, 0, 1)*2.6+.3))+.03*np.sin(x*9+y*5)*.6
@plant('creeper_a', grow='wall, hangs over a bank edge or a fallen trunk; wall at z=0, bulges toward +Z', space=1.0, hang=1, op=None)
def _(M, lod):
    V = []; nv = 9
    for i in range(nv):
        x0 = -.54+1.08*i/(nv-1)+U(-.04, .04); Lv = U(1.15, 1.72) if i % 3 else U(.75, 1.2); ph = U(0, 255); w1, w2 = U(.03, .06), U(5, 7); s0 = U(0, 6)
        yy = np.linspace(0, 1, 13); X = x0+w1*np.sin(yy*w2+s0)-w1*np.sin(s0); Y = -yy*Lv; Z = bulge(X, Y)-.022; Q = np.stack([X, Y, Z], 1); Q[0, 2] = .01; V.append((Q, Lv, ph))
        def at(t, Q=Q, yy=yy):
            c = np.stack([np.interp(t, yy, Q[:, k]) for k in range(3)], -1); q = nz(np.stack([np.interp(t, yy, np.gradient(Q[:, k])) for k in range(3)], -1)); s_ = nz(np.cross(q, [0, 0, 1.])); return c, s_, np.cross(s_, q), q
        if lod == 0: tube(M, at, np.linspace(0, 1, 7), np.linspace(.0042, .0014, 7), 'st_vine', 3, sway=(0, .8), ph=ph)
        elif i % 3 == 1: sheet(M, at, np.linspace(0, 1, 4), np.linspace(.006, .002, 4), 'st_vine', 2, 0, tip=False, sway=(0, .8), ph=ph)
    n = 172
    for i in range(n):
        Q, Lv, ph = V[i % nv]; t = ((i//nv)+U(.1, .9))/(n/nv); f = t*12; k = int(min(f, 11)); c = Q[k]+(Q[k+1]-Q[k])*(f-k); sz = U(.17, .275)*(1-.38*t**1.5); a = U(-1.25, 1.25); c = c+np.array([np.sin(a)*U(.0, .06), U(-.03, .03), U(-.03, .02)]); D = np.array([np.sin(a), -np.cos(a)*.8+.25, U(.25, .8)]); tl = 'cr_leaf%d' % (1+int(np.searchsorted([.42, .72], U()))); hu = hue(16); g = U(.8, 1.8); tw = U(-.5, .5)
        if lod and i % 2: continue
        sz *= 1.25 if lod else 1; card(M, path(c, D, np.array([np.sin(a)*.2, .75, .8]), sz, g, .8, tw), tl, sz, 2 if lod == 0 else 1, 3, -.22, sway=(.8*t**1.5, .8*t**1.5+.2), ph=ph, hue=hu, lean=.25)
@plant('grapevine_a', grow='wall, hangs from branches and undercut banks; hangs down from y=0', space=1.5, hang=1, op=None)
def _(M, lod):
    for j in range(3):
        Lv = (2.95, 2.1, 1.3)[j]; yy = np.linspace(0, 1, 25); s0 = U(0, 6); A = (.12, .20, .22)[j]; X = (0, .04, -.05)[j]+A*(np.sin(yy*(7, 5, 6)[j]+s0)-np.sin(s0)*(1-yy))*np.minimum(1, yy*3)**.7; Z = .12+A*.7*np.cos(yy*6+s0*.7)*yy**.4*.8; Q = np.stack([X, -yy*Lv, Z], 1); 
        if j == 0: Q[-4:, 1] += np.array([0, .03, .10, .22]); Q[-4:, 0] += np.array([.0, .04, .10, .13])
        ph = U(0, 255)
        def at(t, Q=Q, yy=yy):
            c = np.stack([np.interp(t, yy, Q[:, k]) for k in range(3)], -1); q = nz(np.stack([np.interp(t, yy, np.gradient(Q[:, k])) for k in range(3)], -1)); s_ = nz(np.cross(q, [0, 0, 1.])); return c, s_, np.cross(s_, q), q
        nr = (13, 9, 7)[j]
        if lod == 0: tube(M, at, np.linspace(0, 1, nr), np.linspace((.0105, .006, .005)[j], .0016, nr), 'st_vine', 5 if j == 0 else 3, sway=(0, 1), ph=ph, uvt=(0, 1))
        else: sheet(M, at, np.linspace(0, 1, nr//2+1), np.linspace((.012, .007, .006)[j], .0022, nr//2+1), 'st_vine', 2, 0, tip=False, sway=(0, 1), ph=ph, nout=(0, .2, .4))
        for k in range((19, 13, 9)[j]):
            n = (19, 13, 9)[j]; t = .03+.95*(k+U(.1, .9))/n; c, s_, n_, q = at(np.array([t])); a = U(-2.4, 2.4) if k % 2 else U(-1.2, 1.2); sz = U(.17, .27)*(1-.35*t*(j == 0)); D = hz(a)*U(.6, 1.)+UP*U(-.3, .5); hu = hue(18); g = U(2.6, 4.2); tl = 'gv_leaf%d' % (1 if U() < .55 else 2); tw = U(-.4, .4)
            if lod and k % 3 == 2: continue
            sz *= 1.12 if lod else 1; card(M, path(c[0], D, UP*.8+hz(a)*.8+np.array([0, 0, .5]), sz, g, .35, tw), tl, sz, 3 if lod == 0 else 1, 3 if lod == 0 else 2, -.18 if lod == 0 else 0, sway=(t**1.5, min(1, t**1.5+.2)), ph=ph, hue=hu, lean=.35)
@plant('ivy_ground_a', grow='shaded bank, foot of walls and trunks', space=.6, op=(.09, .5))
def _(M, lod):
    K = []
    for i in range(8):
        a = i*np.pi/4+U(-.3, .3); L = U(.28, .42); bw = U(-1.2, 1.2); ph = U(0, 255); at = path(hz(U(0, 6))*.02+UP*.008, hz(a)+UP*.12, UP, L, .12, 1, wander=lambda t: hz(a+1.57)*bw*np.cos(t*4)*.5); K.append((at, ph))
        if lod == 0: tube(M, at, np.linspace(0, 1, 5), np.linspace(.0028, .0012, 5), 'st_vine', 3, sway=(0, .1), ph=ph)
    n = 150
    for i in range(n):
        at, ph = K[i % 8]; t = np.sqrt(((i//8)+U(.0, 1.))/(n/8)); c, s_, n_, q = at(np.array([min(t, 1.)])); b = U(0, 6.3); o = c[0]+hz(b)*U(.01, .055)+UP*U(.012, .062)*(1.15-.6*t); o[1] = max(o[1], .012); sz = U(.060, .098)*(1.05-.3*t); D = hz(b)+UP*U(-.15, .35); tl = 'iv_leaf%d' % (1 if U() < .62 else 2); hu = hue(20); N0 = UP+hz(U(0, 6.3))*.35; g = U(.2, .8)
        if lod and i % 10 > 3: continue
        sz *= 1.45 if lod else 1; card(M, path(o, D, N0, sz, g, 1), tl, sz, 1, 3 if lod == 0 else 2, -.12 if lod == 0 else 0, sway=(.15, .35), ph=ph, hue=hu, lean=.3)

# ------------------------------------------------------------------ moss, fallen leaves, sticks, seedling
@plant('moss_a', grow='wet stones, ledges, foot of trunks (sit it 1 cm into the stone; stretch it to fit)', space=.1, op=(.022, .05))
def _(M, lod):
    nr, ns = ((8, 26) if lod == 0 else (4, 10) if lod == 1 else (2, 8)); jx = np.array([[.021, .3, .010], [-.024, 1.2, .012], [.004, -.027, .009], [-.012, .022, .011]]); jx[:, 1] = [.017, .010, -.026, .024]
    def hgt(x, z):
        a = np.arctan2(z, x); R = .060*(1+.16*np.sin(a*2+.6)+.09*np.sin(a*3+2)+.04*np.sin(a*5)); q = np.hypot(x, z)/R; h = .017*np.clip(1-q**2.2, 0, 1)**.9
        for b in jx: h = h+b[2]*np.exp(-((x-b[0])**2+(z-b[1])**2)/.00026)*np.clip(1-q**2, 0, 1)*.8
        return h
    P = [[0, hgt(0, 0), 0]]
    for i in range(1, nr+1):
        for j in range(ns):
            a = 2*np.pi*(j+.5*(i % 2))/ns; R = .060*(1+.16*np.sin(a*2+.6)+.09*np.sin(a*3+2)+.04*np.sin(a*5)); q = i/nr; P.append([np.cos(a)*R*q, 0, np.sin(a)*R*q])
    P = np.array(P); P[:, 1] = hgt(P[:, 0], P[:, 2]); e = 1e-3; nrm = lambda x, z: nz(np.stack([-(hgt(x+e, z)-hgt(x-e, z))/(2*e), np.ones_like(x), -(hgt(x, z+e)-hgt(x, z-e))/(2*e)], -1)); N_ = nrm(P[:, 0], P[:, 2]); P[-ns:, 1] = -.006
    F = [(0, 1+j, 1+(j+1) % ns) for j in range(ns)]
    for i in range(1, nr):
        A, B = 1+(i-1)*ns, 1+i*ns
        for j in range(ns): j2 = (j+1) % ns; F += [(A+j, B+j, A+j2), (A+j2, B+j, B+j2)] if i % 2 == 0 else [(A+j, B+j, B+j2), (A+j, B+j2, A+j2)]
    T = uv('ms_top', .5+P[:, 0]/.145, .5+P[:, 2]/.145); M.add(P, N_, T, 0, 0, 128, F)
    if lod < 2:
        n = 120
        for i in range(n):
            q = np.sqrt((i+.5)/n)*.97; a = i*2.39996+U(-.2, .2); R = .060*(1+.16*np.sin(a*2+.6)+.09*np.sin(a*3+2)+.04*np.sin(a*5)); x, z = np.cos(a)*R*q, np.sin(a)*R*q; c = np.array([x, hgt(x, z)-.0035, z]); nn = nrm(np.array([x]), np.array([z]))[0]; b = U(0, 6.3); s_ = nz(np.cross(nn, hz(b))); w = U(.013, .019); h = U(.0055, .0095); u0 = U(0, .6); lx = nz(nn+hz(U(0, 6.3))*.3); hu = hue(20)
            if lod and i % 8: continue
            if lod: w *= 1.6
            P = [c-s_*w, c+s_*w, c+s_*w+lx*h, c-s_*w+lx*h]; M.add(P, [nz(nn+UP*.3)]*4, [uv('ms_fuzz', u0+.4*x_, y_) for x_, y_ in ((0, .03), (1, .03), (1, .98), (0, .98))], 0, 0, hu, [(0, 1, 2), (0, 2, 3)])
LV = dict(sy_leaf1=.17, sy_leaf2=.15, ro_leaf1=.13, ro_leaf2=.125, po_leaf=.115, el_leaf1=.085, el_leaf2=.075, pe_leaf1=.12, pe_leaf2=.11)
def litter(n, wts, R):
    names = list(LV); w = np.array([wts.get(k[:2], 0)*(1 if k == 'po_leaf' else .5) for k in names]); w = np.cumsum(w/w.sum())
    def f(M, lod):
        G = 64; ex = .42; hm = np.zeros((G, G))
        order = []
        for i in range(n):
            q = np.sqrt(U())**1.15; a = U(0, 6.3); o = np.array([np.cos(a)*R*q*1.12, 0, np.sin(a)*R*q*.86]); nm = names[int(np.searchsorted(w, U(0, .9999)))]; sz = LV[nm]*U(.78, 1.12); b = U(0, 6.3); tilt = r.normal(0, .11, 2); cu = U(.05, .24)*(1 if U() < .75 else -1); cv = U(.02, .20); hu = hue(16); flip = U() < .3
            cols = 3; rows = 3 if sz > .1 else 2; ts = np.linspace(0, 1, rows+1); a0, b0 = profile(nm, ts); W = LAY[nm][2]/LAY[nm][3]*sz; X = []; T = []
            for t, l_, r_ in zip(ts, a0, b0):
                for u in (l_, .5 if abs(l_+r_-1) < .5 else (l_+r_)/2, r_): X.append([(u-.5)*W, (t-.45)*sz]); T.append((u, t))
            X = np.array(X); T = np.array(T); h = cu*(X[:, 0]**2)/(W*.5)*1.2+cv*(X[:, 1]**2)/(sz*.5)*np.sign(cu)*.8+X[:, 0]*tilt[0]+X[:, 1]*tilt[1]+np.sin(X[:, 1]/sz*7+b)*.004
            P = np.stack([X[:, 0]*np.cos(b)-X[:, 1]*np.sin(b)+o[0], h, X[:, 0]*np.sin(b)+X[:, 1]*np.cos(b)+o[2]], 1)
            ij = np.clip(((P[:, [0, 2]]/ex*.5+.5)*G).astype(int), 0, G-1); lift = np.max(hm[ij[:, 1], ij[:, 0]]*.58-P[:, 1]); lift = max(lift, .0015-P[:, 1].min()); P[:, 1] = np.minimum(P[:, 1]+lift, .055+P[:, 1]*.2)
            xx = np.linspace(-ex, ex, G); gx, gz = np.meshgrid(xx, xx); d = np.hypot(gx-o[0], gz-o[2]) < sz*.36; hm[d] = np.maximum(hm[d], np.mean(P[:, 1])+.003)
            if lod and i < n*.12: continue
            if lod: s_ = 1.08; m = P.mean(0); P = m+(P-m)*[s_, 1, s_]; pick = [0, 2, len(P)-3, len(P)-1]; P = P[pick]; T = T[pick]; F = [(0, 1, 2), (1, 3, 2)]
            else: F = sum([[(k*3+j, k*3+j+1, k*3+j+3), (k*3+j+1, k*3+j+4, k*3+j+3)] for k in range(rows) for j in range(2)], [])
            fn = np.zeros((len(P), 3))
            for t in F: g = np.cross(P[t[1]]-P[t[0]], P[t[2]]-P[t[0]]); g = g*np.sign(g[1]+1e-12); fn[list(t)] += g
            op = np.clip(.55+.45*(i/n)+P[:, 1]*3, 0, 1)*255
            M.add(P, nz(nz(fn)+UP*.25), uv(nm, T[:, 0], T[:, 1]), .12, U(0, 255), hu, F, op)
    return f
PL['litter_a'] = (litter(46, dict(sy=.45, el=.25, pe=.2, po=.1), .27), dict(grow='anywhere leaves gather: foot of ledges, eddies, between stones', space=.45, op=None)); PL['litter_b'] = (litter(58, dict(el=.5, pe=.35, ro=.15), .26), dict(grow='same; under elm and pecan', space=.4, op=None)); PL['litter_c'] = (litter(46, dict(ro=.5, po=.3, el=.2), .27), dict(grow='same; under oaks', space=.45, op=None))
def sticks(n, L0):
    def f(M, lod):
        for i in range(n):
            L = L0*U(.55, 1.0)*(1 if i else 1.05); a = U(0, 6.3); o = -hz(a)*L*.5+hz(U(0, 6.3))*U(0, .09); R = U(.0035, .0075)*(L/L0)**.6; o[1] = R*.8+i*.0035; bw = U(-1.4, 1.4); up = U(-.01, .05); wz = U(0, 6); at = path(o, hz(a)+UP*up, UP, L, .03, 1, wander=lambda t: hz(a+1.57)*bw*np.sin(t*9+wz)*.6+UP*.12*np.sin(t*7+wz)); u0 = U(0, .4)
            fk = [(U(.25, .85), 1 if U() < .5 else -1, U(.10, .2), U(-.1, .25)) for _ in range(3)]
            if lod == 0: tube(M, at, np.linspace(0, 1, 8), R*np.linspace(1, .35, 8), 'st_twig', 5, sway=(0, 0), hue=hue(14), uvt=(u0, u0+.6), cap=True)
            elif lod == 1: tube(M, at, np.linspace(0, 1, 4), R*np.linspace(1, .4, 4), 'st_twig', 3, sway=(0, 0), uvt=(u0, u0+.6))
            elif i < 6: hue(); sheet(M, at, [0, .5, 1], R*1.25*np.array([1, .8, .4]), 'st_twig', 2, 0, tip=False, sway=(0, 0), uvt=(u0, u0+.6)); continue
            if lod: r.normal()
            for t, sg, lf, uu in fk:
                c, s_, n_, q = at(np.array([t])); D = q[0]+s_[0]*sg*U(.6, 1.2)+UP*uu; w3 = U(-1, 1); a2 = path(c[0], D, UP, L*lf*1.6, .12, 1, wander=lambda t: s_[0]*w3*np.sin(t*8))
                if lod == 0: tube(M, a2, np.linspace(0, 1, 4), R*.55*np.array([1, .8, .55, .2]), 'st_twig', 3, sway=(0, 0), uvt=(.1, .5))
                elif t > .5: sheet(M, a2, [0, 1], R*.6*np.array([1, .3]), 'st_twig', 2, 0, tip=False, sway=(0, 0), uvt=(.1, .5))
    return f
PL['sticks_a'] = (sticks(6, .50), dict(grow='gravel bars, foot of banks, caught on stones', space=.8, op=(.03, .3))); PL['sticks_b'] = (sticks(4, .42), dict(grow='same', space=.8, op=(.03, .3)))
@plant('seedling_a', grow='damp soil, gravel, cracks in stone', space=.12, op=(.11, .08))
def _(M, lod):
    for s in range(3):
        a = s*2.1+U(-.4, .4); o = hz(a)*(.0 if s == 0 else U(.03, .045)); L = (.105, .075, .055)[s]; ph = U(0, 255); at = path(o, UP+hz(a)*.2, -hz(a), L, .05, 1); hu = hue(); np_ = (4, 3, 2)[s]
        if lod < 2: stemlet(M, at, 2, .0014, .0009, 'st_green', lod, sway=(0, .5), ph=ph, hue=hu)
        az = U(0, 3.1)
        for k in range(np_):
            t = .35+.65*k/max(1, np_-1); c, s_, n_, q = at(np.array([t]))
            for sd in (0, np.pi):
                b = az+k*1.57+sd+U(-.2, .2); Lf = U(.034, .046)*(1-.3*(k == np_-1))*(1-.12*s); up = .3+.7*(k == np_-1); g = U(.5, 1.3); hl = hue(12)
                if lod == 2 and (s == 2 or k == 0): continue
                card(M, path(c[0], hz(b)+UP*up, UP-hz(b)*.3, Lf*(1.2 if lod else 1), g, 1), 'sd_leaf', Lf*(1.2 if lod else 1), (2, 1, 1)[lod], 3 if lod == 0 else 2, .18 if lod == 0 else 0, sway=(.4*t, .4*t+.3), ph=ph, hue=hl)

def build(name, lod):
    global r
    f, m = PL[name]; r = np.random.default_rng(zlib.crc32(name.encode()) % 99991); M = Mesh(); f(M, lod)
    if m.get('op'): o = clump(*m['op'])
    elif name == 'creeper_a': o = lambda p: np.clip(.25+(p[:, 2]/np.maximum(.05, bulge(p[:, 0], p[:, 1])+.05))*.75, 0, 1)
    elif name == 'grapevine_a': o = lambda p: np.full(len(p), .95)
    elif name == 'fern_a': o = lambda p: np.clip(.25+np.hypot(p[:, 2], p[:, 0]*.6)/.22*.75, 0, 1)
    else: o = lambda p: np.full(len(p), .9)
    return M.done(o)

FARH = json.load(open('/tmp/plants/imp.json')) if '--far' in sys.argv else {}
def far(name, z0):
    """a few well-placed cards showing a small picture of the near plant"""
    if name in ('moss_a', 'sticks_a', 'sticks_b', 'seedling_a'): return build(name, 2)
    global r; r = np.random.default_rng(5); m = PL[name][1]; q = FARH[name]; x0, x1, y0, y1 = q['rect']; tile = 'im_'+name; M = Mesh(); H = max(abs(y1), abs(y0))
    if q['view'] == 'top':
        k = 4 if name[0] == 'i' else 3; g = np.linspace(0, 1, k); P = []; T = []; F = []; h = q['h']
        for a in g:
            for b in g: x = x0+(x1-x0)*b; z = y0+(y1-y0)*a; e = np.clip(1-(np.hypot(b-.5, a-.5)*2)**2, 0, 1); P.append([x, .004+h*e, z]); T.append(uv(tile, b, 1-a))
        for i in range(k-1):
            for j in range(k-1): c = i*k+j; F += [(c, c+1, c+k), (c+1, c+k+1, c+k)]
        M.add(P, [nz(UP+np.array([p[0], 0, p[2]])*1.2) for p in P], T, .1, 40, 128, F, 235)
    elif name == 'creeper_a':
        P = []; T = []; F = []; ny = 4
        for i in range(ny+1):
            for j in range(4): u = j/3; t = i/ny; x = x0+(x1-x0)*u; y = y0+(y1-y0)*t; P.append([x, y, max(.02, bulge(x*.97, y)+.02)]); T.append(uv(tile, u, t))
        for i in range(ny):
            for j in range(3): c = i*4+j; F += [(c, c+1, c+4), (c+1, c+5, c+4)]
        P = np.array(P); M.add(P, [nz([p[0]*.7, .35, .8]) for p in P], T, np.clip(-P[:, 1]/1.8, 0, 1)**1.5*.9, 40, 128, F)
    else:
        hang = name in ('fern_a', 'grapevine_a'); n = 2 if hang else 3; rows = 4 if name == 'grapevine_a' else 2
        if name == 'fern_a': angs = [0, 0]
        elif name == 'grapevine_a': angs = [0, 1.45]
        else: angs = [0, np.pi/3, 2*np.pi/3]
        for c, a in enumerate(angs):
            for_ = -1 if c == 1 else 1; s_ = np.array([np.cos(a), 0, -np.sin(a)]); d = hz(a); P = []; T = []; Nn = []; F = []; sw = []
            for i in range(rows+1):
                for u in (0, 1):
                    t = i/rows; y = y0+(y1-y0)*t; x = (x0+(x1-x0)*u); lx = 0
                    if name == 'fern_a': lx = (.05+.16*np.sin(min(1, 1-t)*1.9+.2)) if c == 0 else (.02+.07*(1-t)); x *= .8 if c else 1
                    p = s_*x+UP*y+d*(lx if name == 'fern_a' else (.05 if name == 'grapevine_a' else 0)); P.append(p); T.append(uv(tile, u if for_ > 0 else 1-u, t)); Nn.append(nz(nz([p[0], 0, p[2]])*.55+UP*.85) if not hang else nz([p[0]*2, .5, .8])); sw.append((abs(y)/H)**1.5*.85)
            for i in range(rows): k = i*2; F += [(k, k+1, k+2), (k+1, k+3, k+2)]
            M.add(P, Nn, T, sw, 40+90*c, 128, F)
    f = m.get('op'); return M.done(clump(*f) if f else (lambda p: np.full(len(p), .85)))

if __name__ == '__main__':
    only = [a for a in sys.argv[1:] if a[0] != '-']; man = {}
    for n in PL:
        if only and n not in only: continue
        ls = [build(n, 0), build(n, 1)]+([far(n, 0)] if FARH else [])
        for i, g in enumerate(ls): np.savez_compressed(OUT+'%s_lod%d.npz' % (n, i), **g)
        p = ls[0]['pos']; man[n] = dict(tris=[len(g['idx']) for g in ls], verts=[len(g['pos']) for g in ls], size=[p.min(0).round(3).tolist(), p.max(0).round(3).tolist()]); print('%-14s tris %-18s verts %-18s y %.2f..%.2f r %.2f' % (n, man[n]['tris'], man[n]['verts'], p[:, 1].min(), p[:, 1].max(), np.hypot(p[:, 0], p[:, 2]).max()))
    json.dump(man, open('/tmp/plants/counts.json', 'w'))
