"""Every atlas tile as real 3D leaves. Each function draws in its own box (pixels, y up). usage: python3 tiles.py -> /tmp/plants/tiles.npz"""
import numpy as np, json, sys, zlib
import leaflib as L
from leaflib import leaf, wire, dome, strip, simple, union, xf, xfv, curve, sideveins, resample
B = {}
def tile(n):
    def d(f): B[n] = f; return f
    return d
U = lambda a, b: L.rng.uniform(a, b)

# ---------------- blades and stems ----------------
@tile('bl_oat')
def _(G, w, h): strip(G, w, h, (0, 0), [(0, '#86934a'), (.25, '#7a9140'), (.6, '#93993f'), (.85, '#b89a4c'), (1, '#c2a068')], nerves=11, relief=.9, seed=11, tip=(.86, '#b48a52'), midrib='#b3b56a', spots=16, blotch='#c0a04e', blotchamt=.36)
@tile('bl_green')
def _(G, w, h): strip(G, w, h, (0, 0), [(0, '#a3a565'), (.18, '#7f9640'), (.7, '#7b983c'), (1, '#a8a34e')], nerves=6, seed=12, tip=(.92, '#b99c5e'), midrib='#a9b86a', spots=5, blotch='#a4a443', blotchamt=.25)
@tile('bl_tan')
def _(G, w, h): strip(G, w, h, (0, 0), [(0, '#9b9450'), (.25, '#9aa049'), (.55, '#b9a355'), (1, '#cdb06f')], nerves=6, seed=13, tip=(.8, '#c9a166'), midrib='#cdbc7c', spots=9, blotch='#c8a45c', blotchamt=.4)
@tile('bl_gold')
def _(G, w, h): strip(G, w, h, (0, 0), [(0, '#a58f4e'), (.3, '#c79f4f'), (.7, '#d3a458'), (1, '#d9b67c')], nerves=6, seed=14, midrib='#dfc182', spots=9, blotch='#bf7f43', blotchamt=.35)
@tile('bl_russet')
def _(G, w, h): strip(G, w, h, (0, 0), [(0, '#a18a52'), (.2, '#b9814a'), (.55, '#b8693f'), (.85, '#bd7a4c'), (1, '#cf9f6b')], nerves=6, seed=15, midrib='#d29a63', spots=6, blotch='#cf9a57', blotchamt=.38)
@tile('bl_sedge')
def _(G, w, h): strip(G, w, h, (0, 0), [(0, '#8c8f55'), (.12, '#6a7f3a'), (.7, '#657c38'), (.92, '#868c40'), (1, '#b19a5a')], nerves=7, seed=16, tip=(.93, '#ad8a50'), midrib='#7f9a55', spots=4, blotch='#6f8f3f', blotchamt=.3)
@tile('bl_cattail')
def _(G, w, h): strip(G, w, h, (0, 0), [(0, '#a79f68'), (.15, '#7d9047'), (.5, '#849442'), (.75, '#b19c50'), (1, '#c8a468')], nerves=12, seed=17, tip=(.78, '#c49d62'), spots=14, blotch='#c1a257', blotchamt=.38, streak=.32)
def stem(G, w, h, stops, seed, joints=0, jc='#6d5a33', **k):
    P, C, z = strip(G, w, h, (0, 0), stops, nerves=k.pop('nerves', 5), seed=seed, thk=k.pop('thk', .35), relief=k.pop('relief', .7), **k)
    if joints:
        t = P[:, 1]/h*joints; f = np.abs(t-np.round(t))*h/joints
        C[:] = L.mix(C, L.lin(jc), np.exp(-(f/2.6)**2)*.8); G.c[-1] = np.clip(C, .004, .95).astype(np.float32); G.p[-1][:, 2] += 2.0*np.exp(-(f/4)**2)
@tile('st_straw')
def _(G, w, h): stem(G, w, h, [(0, '#8c8b4c'), (.4, '#a39a50'), (1, '#c4a25c')], 21, 7, '#8a6236')
@tile('st_green')
def _(G, w, h): stem(G, w, h, [(0, '#7c7a45'), (.3, '#76893e'), (1, '#86973f')], 22, blotch='#8d6a45', blotchamt=.25)
@tile('st_russet')
def _(G, w, h): stem(G, w, h, [(0, '#8f8048'), (.35, '#a9713f'), (1, '#c08a52')], 23, 6, '#6e3f28')
@tile('st_dark')
def _(G, w, h): stem(G, w, h, [(0, '#5a3f28'), (.5, '#5c3626'), (1, '#7a4a30')], 24)
@tile('st_horsetail')
def _(G, w, h):
    n = 10; P, C, z = strip(G, w, h, (0, 0), [(0, '#6d7f42'), (.5, '#5f8440'), (.9, '#6f8f47'), (1, '#8d9a50')], nerves=11, seed=25, relief=1.5, thk=.4)
    t = P[:, 1]/h*n; f = (t-np.floor(t))*h/n; j = L.mix(C, L.lin('#cfc9a2'), np.exp(-((f-5)/4.0)**2)*.85)
    j = L.mix(j, L.lin('#2b2219'), np.exp(-((f-11+2*np.sin(P[:, 0]/w*np.pi*11))/2.2)**2)*.9); j = L.mix(j, L.lin('#3a2c1c'), np.exp(-(f/1.6)**2)*.8)
    G.c[-1] = np.clip(j, .004, .9).astype(np.float32); G.p[-1][:, 2] += 2.2*np.exp(-((f-7)/6)**2)
def bark(G, w, h, a, b, c, seed, crack):
    P, C, z = strip(G, w, h, (0, 0), [(0, a), (.5, b), (1, a)], nerves=0.001, seed=seed, thk=.02, relief=0, streak=.5)
    n1 = L.noise(P*[1.6, .22], 9, seed+1); n2 = L.noise(P*[1, .8], 5, seed+2); cr = np.exp(-((n1-.5)/.045)**2)
    C = C*(.75+.5*n2)[:, None]; C = L.mix(C, L.lin(c), cr*crack); C = L.mix(C, L.lin('#8c8f6d'), L.ss(.62, .75, L.noise(P*[1, .6], 26, seed+3))*.5)
    G.c[-1] = np.clip(C, .004, .9).astype(np.float32); G.p[-1][:, 2] += 3*n2-3.5*cr
@tile('st_vine')
def _(G, w, h): bark(G, w, h, '#7a5a3f', '#8d6b4a', '#3a281b', 31, .8)
@tile('st_twig')
def _(G, w, h): bark(G, w, h, '#8a7660', '#7a6148', '#40301f', 35, .55)

# ---------------- shapes ----------------
def lobed(parts, blur, res=900):
    """parts: (angle, length, dict for simple(), start) ; returns outline + veins"""
    polys = []; V = []
    for ang, ln, kw, st in parts:
        P = simple(**kw); polys.append(xf(P, ang, ln, st))
    out = union(polys, blur, res)
    for i, (ang, ln, kw, st) in enumerate(parts):
        P = simple(**{**kw, 'teeth': 0}); n = kw.get('_n', 5)
        r = .0060*(1 if i == 0 else .8)
        V += [(xf(p, ang, ln, st), a, b) for p, a, b in sideveins(P, max(3, int(6*ln)), 46, .16 if st[1] or i == 0 else .30, .9, -.07, r)]
    return out, V
def petiole(P, w=.018, l=.12, bow=.03):
    c = curve([0, .02], [0, -l], bow, 14); return union([P, np.vstack([c+[-w/2, 0], (c+[w/2, 0])[::-1]])], 0, 1100), (c, w*.5, w*.42)
def fit(P, w, h, ang=0, m=3):
    """scale + offset so that the outline fills the box"""
    Q = xf(P, ang); lo, hi = Q.min(0), Q.max(0); s = min((w-2*m)/(hi[0]-lo[0]), (h-2*m)/(hi[1]-lo[1])); o = np.array([w/2, h/2])-(lo+hi)/2*s
    return s, o
def big(G, P, V, w, h, col, ang=0, **k):
    s, o = fit(P, w, h, ang); leaf(G, P, V, s, o, ang, col=col, **k)

# ---------------- creek plants ----------------
def ww(seed, col):
    def f(G, w, h):
        P = simple(.098, .8, .95, wob=.05, falc=.05, seed=seed); V = sideveins(P, 13, 38, .05, .95, -.05, .0032); V[0] = (V[0][0], .006, .002)
        V[0][0][:, 0] += .05*(V[0][0][:, 1]**2-V[0][0][:, 1]*.6)
        big(G, P, V, w, h, col, fold=.15, curl=.02, seed=seed, spots=5)
    return f
B['ww_leaf1'] = ww(41, dict(between='#6f9044', along='#7d9c4a', vein='#b9c583', edge='#a39a48', edgew=.012, base='#93a056', patch='#9aa048', patchamt=.3))
B['ww_leaf2'] = ww(42, dict(between='#8a9843', along='#7c9443', vein='#c6c67c', edge='#a9753c', edgew=.02, base='#9a9c50', patch='#c2a247', patchamt=.55, spot='#5c3a20'))

def spk(seed, green, n=13):
    def f(G, w, h):
        # a flat, drooping sea-oat head on its thread; hangs DOWN the picture
        top = np.array([w/2+U(-6, 6), h-1]); neck = np.array([w/2, h-52.]); wire(G, curve(top, neck, U(-.12, .12)), 1.5, 1.25, '#b08c4e', z=2, thk=.5)
        ln = h-56; ax = lambda t: np.array([w/2+3*np.sin(t*2), h-50-t*(ln*.80)])
        for i in range(n-1, -1, -1):
            t = i/(n-1); sg = 1 if i % 2 else -1; a = 180+sg*(34-12*t)*1.0; s = w*.62*(1-.45*abs(t-.38)**1.1*1.3)
            P = simple(.40, .62, 1.05, wob=.03, seed=seed+i); V = [(curve([x*.6, .05], [x*.25, .95], x*.6), .012, .004) for x in (-.2, -.12, -.05, .03, .11, .19)]
            g = green*(1-t)*U(.4, 1.1)
            leaf(G, P, V, s, ax(t)-np.array([0, -2]), a, z=(n-i)*1.6, col=dict(between=L.mix(L.lin('#c29a5c'), L.lin('#9a9a50'), g), along='#c9a566', vein='#8f6638', edge='#dcc08c', edgew=.05, base=L.mix(L.lin('#a9763f'), L.lin('#8a9348'), g), patch='#aa7440', patchamt=.35), step=1.1, fold=-.35, curl=.02, relief=.9, thk=.75, seed=seed+i)
    return f
B['oat_spk1'] = spk(51, .5); B['oat_spk2'] = spk(71, .1); B['oat_spk3'] = spk(91, .25, 10)
def minispk(G, o, s, a, z):
    g = L.Geo(); spk(int(U(1, 900)), U(0, .4), 9)(g, 84, 190); p, c, t, F = g.arrays(); k = s/140.; q = xf((p[:, :2]-[42, 140])*[1.15, 1], a-180, k, o); G.add(np.c_[q, z+p[:, 2]*k], c, t, F)
@tile('oat_spray')
def _(G, w, h):
    # the whole drooping seed branch, for the farther levels
    ax = np.array([[w*.42, 0], [w*.45, h*.3], [w*.5, h*.6], [w*.6, h*.85], [w*.78, h*.97]]); M = resample(ax, 60, False); wire(G, M, 2.6, 1.4, '#a99450', z=1)
    for i in range(17):
        t = .2+.8*i/16; p = M[int(t*59)]; sg = 1 if i % 2 else -1
        e = p+np.array([sg*U(12, 52)*(1.15-t*.5), -U(10, 34)]); e[0] = np.clip(e[0], 16, w-16); e[1] = max(e[1], 66); wire(G, curve(p, e, sg*.3), 1.2, 1.0, '#ad8c4c', z=2, thk=.5); minispk(G, e, min(U(58, 70), e[1]-3), 180+U(-12, 12), 4+i*3)

def plume(seed):
    def f(G, w, h):
        L.reseed(seed); M = resample(np.array([[w*.5, 0], [w*.47, h*.35], [w*.52, h*.7], [w*.56, h-36.]]), 80, False)
        zz = M.copy(); zz[:, 0] += 1.6*np.sign(np.sin(np.arange(80)*.9)); wire(G, zz, 2.0, 1.2, '#b0683c', z=1, col2='#c98d5a')
        for i in range(27):
            t = .10+.88*i/26; p = M[int(t*79)]; sg = 1 if i % 2 else -1; a = sg*U(12, 30)
            for k in range(5):  # silky tuft
                leaf(G, simple(.11, .8, .8, seed=k+1), [], U(24, 34), p, a+sg*U(-6, 34), z=2+U(0, 3), col=dict(between='#e2cfae', along='#ead9bc'), step=1.2, relief=.1, thk=.95)
            leaf(G, simple(.22, .8, 1.3, seed=i+1), [(curve([0, 0], [0, 1]), .02, .02)], U(27, 34), p, a*.7, z=6, col=dict(between='#b5703f', along='#c58350', vein='#8c4e2c', edge='#d2a06c', edgew=.05), step=1.15, thk=.55)
            wire(G, curve(p+np.array([sg*5, 22]), p+np.array([sg*U(9, 17), U(38, 48)]), .1*sg), .9, .7, '#cf9f68', z=7, thk=.8)
    return f
B['bs_plume1'] = plume(1); B['bs_plume2'] = plume(2)
@tile('sw_panicle')
def _(G, w, h):
    M = resample(np.array([[w*.5, 0], [w*.49, h*.4], [w*.52, h*.75], [w*.55, h-6.]]), 100, False); wire(G, M, 2.6, 1.2, '#b28d4c', z=1, col2='#c9a566')
    def seed(p, a): leaf(G, simple(.46, .75, 1.0, seed=3), [(curve([0, 0], [0, 1]), .03, .02)], U(12, 15), p, a, z=5+U(0, 3), col=dict(between='#c2935a', along='#a86a45', vein='#8d5638', edge='#dcbd84', edgew=.08), step=1.05, thk=.7)
    for i in range(26):
        t = .10+.86*i/25; p = M[int(t*99)]; sg = 1 if i % 2 else -1; ln = (w*.50)*(1-t)**.55*U(.8, 1.05)+16; a = np.radians(U(32, 52)*sg)
        e = p+ln*np.array([np.sin(a), np.cos(a)]); e[0] = np.clip(e[0], 8, w-8); e[1] = min(e[1], h-14); c = curve(p, e, -.08*sg); wire(G, c, 1.25, .95, '#bd9756', z=2, thk=.6)
        for k in range(int(ln/13)+1):
            s = U(.25, 1); q = c[int(s*23)]; b = np.degrees(a)+U(-55, 55); r = U(8, 22); v = q+r*np.array([np.sin(np.radians(b)), np.cos(np.radians(b))]); v = np.clip(v, 6, [w-8, h-16]); wire(G, curve(q, v, .05), .95, .85, '#c29d5c', z=3, thk=.6); seed(v, b*.7)
        seed(e, np.degrees(a)*.7)
@tile('cat_head')
def _(G, w, h):
    P, C, z = strip(G, w, h, (0, 0), [(0, '#6b4024'), (.5, '#75462a'), (1, '#7d5030')], nerves=.001, seed=61, relief=0, thk=.05, streak=.12)
    n = L.noise(P, 3.2, 62, 2); m = L.ss(.60, .72, L.noise(P*[1, .7], 46, 66)+(n-.5)*.3); C = C*(.65+.7*n)[:, None]; C = L.mix(C, L.lin('#d8c4a0')*(.7+.5*n)[:, None], m*.95)
    G.c[-1] = np.clip(C, .004, .9).astype(np.float32); G.p[-1][:, 2] += 2.6*n+5*m
@tile('cat_fluff')
def _(G, w, h):
    # burst seed fluff: hundreds of silky hairs spilling from a torn edge on the left, ragged at the outside
    for i in range(520):
        c_ = i % 9; t = np.clip((c_+.5)/9+L.rng.normal(0, .045), .06, .94); p = np.array([w*.10+U(-5, 9), h*t]); a = 90+(t-.55)*-70+(c_*37 % 23-11)+U(-24, 24); far = (.45+.5*((c_*5) % 7)/6)*(.55+.45*np.sin(np.pi*t)); ln = far*w*(.35+.62*U(0, 1)**.8)
        ln = min(ln, (w-p[0]-4)/max(.3, abs(np.sin(np.radians(a))))); co = np.cos(np.radians(a)); ln = min(ln, (h-p[1]-4)/co if co > .05 else ((p[1]-4)/-co if co < -.05 else ln))
        if ln < 8: continue
        g = U(.82, 1.08); leaf(G, simple(.10, .5, .6, falc=U(-.35, .35), seed=i % 9+1), [], ln, p, a, z=U(0, 16), col=dict(between=L.lin('#d2bd96')*g, along='#ddcba8', base='#a9824f'), step=1.7, relief=.2, thk=.95)
        if i % 4 == 0: q = p+ln*np.array([np.sin(np.radians(a)), co]); [leaf(G, simple(.16, .6, .6, seed=2), [], U(6, 12), np.clip(q, 13, [w-13, h-13]), U(0, 360), z=17, col=dict(between='#e0d0ae', along='#e8dabd'), step=1.5, thk=1.) for _ in range(4)]
    for i in range(40): p = np.array([w*.09+U(-7, 9), h*U(.05, .95)]); leaf(G, simple(.3, .8, .8, seed=2), [], U(8, 16), p, U(20, 160), z=18, col=dict(between='#7c4c2c', along='#8f5c36'), step=1.3, thk=.2)

# ---------------- ferns ----------------
@tile('fern_wood')
def _(G, w, h):
    M = resample(np.array([[w*.5, 0], [w*.49, h*.3], [w*.51, h*.7], [w*.5, h-4.]]), 200, False); n = 21
    for i in range(n):
        for sg in (-1, 1):
            t = .10+.885*(i+(.25 if sg > 0 else 0))/n; p = M[int(min(t, .995)*199)]; ln = (w*.5-3)*min(1, .70+t*1.6)*(1-((t-.1)/.9)**2.1)**.85*U(.95, 1.03)+4
            ang = sg*(80-34*t**2.2); ln = min(ln, (w/2-3)/max(.2, abs(np.sin(np.radians(ang)))))
            nn = max(3, int(ln/8.5)); P = simple(.245, .42, .92, teeth=nn, depth=.52, rnd=1, wob=.02, seed=i % 7+1)
            V = [(curve([0, 0], [0, .98]), .014, .006)]+[(curve([0, .05+.9*k/nn], [s2*.10*(1-.6*k/nn), .05+.9*k/nn+.055], .05), .007, .004) for k in range(nn) for s2 in (-1, 1)]
            gold = np.clip(L.rng.normal(.12+.25*t**3, .16), 0, .9)
            leaf(G, P, V, ln, p, ang, z=i*.35+(3 if sg > 0 else 0), col=dict(between=L.mix(L.lin('#6a9040'), L.lin('#a9a043'), gold), along=L.mix(L.lin('#7a9c46'), L.lin('#b8a94c'), gold), vein='#b4bd72', edge='#93a044', edgew=.02, base='#5c7d38', patch='#b59a48', patchamt=.14), step=1.25, fold=-.10, curl=.03, relief=.9, flip=sg < 0)
    wire(G, M, 3.4, 1.2, '#8a6a3c', z=16, col2='#9aa450')
@tile('fern_hair')
def _(G, w, h):
    # southern maidenhair: black wiry stem, fan leaflets
    M = resample(np.array([[w*.46, 0], [w*.50, h*.25], [w*.47, h*.6], [w*.55, h-28.]]), 200, False); wire(G, M, 2.6, 1.3, '#2e1d18', z=3, col2='#4a2c20', thk=.1)
    def fan(p, a, s, z):
        th = np.linspace(-58, 58, 60); r = 1+.09*np.abs(np.sin(np.radians(th)*4.3))-.13*(np.abs(np.sin(np.radians(th)*2.2+.4)) < .16); r *= 1-.12*(np.abs(th)/58)**3
        P = np.vstack([[[0, 0]], np.stack([np.sin(np.radians(th))*r*.88, np.cos(np.radians(th))*r], 1)]); V = [(curve([0, 0], [np.sin(np.radians(q))*.82, np.cos(np.radians(q))*.93], 0), .02, .012) for q in (-48, -30, -12, 6, 24, 42)]
        g = np.clip(L.rng.normal(.25, .25), 0, 1); leaf(G, P, V, s, p, a, z=z, col=dict(between=L.mix(L.lin('#7ea446'), L.lin('#a8ac4c'), g), along='#8bb04e', vein='#a9c46a', edge='#b9b562', edgew=.05, base='#7c9a48'), step=1.15, relief=.55, fold=0, curl=.05, thk=1.)
    for i in range(14):
        t = .11+.85*i/13; p = M[int(t*199)]; sg = 1 if i % 2 else -1; ln = (w*.52)*(1-.70*t**1.4)*U(.92, 1.04); a = np.radians(sg*(66-26*t)); e = p+ln*np.array([np.sin(a), np.cos(a)]); e[0] = np.clip(e[0], 20, w-20); e[1] = min(e[1], h-18)
        c = curve(p, e, -.10*sg, 40); wire(G, c, 1.4, 1.0, '#38231b', z=4, thk=.1); m = max(3, int(ln/15))
        for k in range(m):
            s = (k+.8)/m; q = c[int(min(s, 1)*39)]; s2 = 1 if k % 2 else -1; b = np.degrees(a)+s2*U(38, 62); r = U(5, 9); v = q+r*np.array([np.sin(np.radians(b)), np.cos(np.radians(b))]); sz = U(27, 35)*(1-.25*t)
            v = np.clip(v, 22, [w-22, h-28]); wire(G, [q, v], 1, .9, '#4a2c20', z=4, thk=.1); fan(v, b+U(-12, 12), min(sz, 33), 5+U(0, 5))
        fan(np.clip(e, 22, [w-22, h-26]), np.degrees(a)+U(-15, 15), 26, 9)
    fan(M[-1], 5, 24, 10)

# ---------------- broadleaf ----------------
def gr(seed, col):
    def f(G, w, h): P = simple(.17, .75, 1.05, teeth=14, depth=.10, seed=seed); big(G, P, sideveins(P, 9, 34, .06, .9, -.07, .0045), w, h, col, fold=.15, curl=.03, seed=seed, spots=7)
    return f
B['gr_leaf1'] = gr(81, dict(between='#768d3e', along='#839a48', vein='#b5bd74', edge='#a08f42', edgew=.02, patch='#97993f', patchamt=.35))
B['gr_leaf2'] = gr(82, dict(between='#b08f3c', along='#8f963f', vein='#cdb56a', edge='#8f5a30', edgew=.03, patch='#b8713a', patchamt=.4, spot='#573319'))
B['as_leaf'] = lambda G, w, h: big(G, simple(.18, .8, 1., seed=3), [(curve([0, 0], [0, 1]), .015, .006)], w, h, dict(between='#74893f', along='#80944a', vein='#a5ae68', edge='#97903f', edgew=.03, patch='#a3953f', patchamt=.3), seed=4, curl=.03)
def fw(seed, col, w_=.56):
    def f(G, w, h): P = simple(w_, .62, 1.12, teeth=11, depth=.07, seed=seed, asym=.05, wob=.05); big(G, P, sideveins(P, 8, 48, .09, .88, -.09, .0048), w, h, col, fold=.14, curl=.06, seed=seed, spots=14, pucker=1.5)
    return f
B['fw_leaf1'] = fw(83, dict(between='#68893c', along='#7b984a', vein='#b9c283', edge='#95943f', edgew=.03, base='#7f9048', patch='#8b973e', patchamt=.35, spot='#6a4a24'))
B['fw_leaf2'] = fw(86, dict(between='#b7a03f', along='#8d9a42', vein='#d0c279', edge='#9a6230', edgew=.05, base='#93984a', patch='#c79a3d', patchamt=.45, spot='#5b371b'), .52)
def floret(G, p, r, z, n=5, col='#f0ecdd', disc='#c9c08a'):
    for k in range(n): leaf(G, simple(.62, .5, .35, seed=k+1), [(curve([0, 0], [0, 1]), .03, .02)], r*U(.88, 1.05), p, 360*k/n+U(-12, 12), z=z, col=dict(between=col, along='#fbf7ea', vein='#d9d6c0', base='#d6d8b4'), step=1.15, relief=.5, curl=.04, thk=.85)
    for _ in range(5): dome(G, p+L.rng.normal(0, r*.17, 2), r*.17, disc, z+1.5, thk=.4)
@tile('fw_head')
def _(G, w, h):
    # frostweed: a flat-topped branching cluster seen from above and the side
    root = np.array([w*.5, 0]); hubs = [np.array([w*x, h*y]) for x, y in ((.24, .42), (.40, .55), (.58, .56), (.76, .43), (.5, .34))]
    for q in hubs: wire(G, curve(root, q, (q[0]-w/2)/w*-.35), 3.0, 1.7, '#8f9a58', z=0)
    pts = []
    for _ in range(4000):
        x, y = U(17, w-17), U(h*.36, h-17)
        if ((x-w/2)/(w*.5-14))**2+((y-h*.60)/(h*.40-9))**2 > 1: continue
        if all((x-a)**2+((y-b)*1.15)**2 > 19**2 for a, b in pts): pts.append((x, y))
    pts.sort(key=lambda q: -q[1])
    for i, (x, y) in enumerate(pts):
        q = min(hubs, key=lambda b: abs(b[0]-x)+.4*abs(b[1]-y)); wire(G, curve(q, [x, y], .08), 1.5, 1.2, '#96a05e', z=1)
        if U(0, 1) < .20: dome(G, (x, y), U(6, 8), '#b7aa78', 4+i*.2, thk=.3); [dome(G, (x+U(-5, 5), y+U(-5, 5)), 2.4, '#8f7a4a', 9+i*.2) for _ in range(6)]
        else: floret(G, np.array([x, y]), U(11.5, 14.5), 6+i*.25, int(U(4, 6.9)))
def grp(seed):
    def f(G, w, h):
        L.reseed(seed); M = resample(np.array([[w*.30, 0], [w*.32, h*.35], [w*.42, h*.7], [w*.66, h*.965]]), 100, False); wire(G, M, 2.8, 1.3, '#8a8f45', z=0)
        def heads(c, a0, dens):
            for q in c[3:]:
                for _ in range(dens):
                    p = q+np.array([U(-4.5, 4.5), U(0, 9)]); r = U(3.6, 5.6); p = np.clip(p, r+3, [w-r-3, h-r-3])
                    b = L.rng.random(); cc = '#d6a125' if b < .6 else ('#e3b93c' if b < .85 else '#b28228')
                    for k in range(5): leaf(G, simple(.55, .6, .5, seed=2), [], r*1.25, p, a0+72*k+U(-20, 20), z=5+U(0, 7), col=dict(between=cc, along=cc, base='#b98a25'), step=1.6, relief=.1, thk=.8)
                    if b > .5: dome(G, p, r*.36, '#d59a22', 12, thk=.4)
        for i in range(24):
            t = .16+.80*i/23; p = M[int(t*99)]; sg = 1 if i % 2 else -1; ln = 80*(1-t*.58)*U(.85, 1.1); e = p+np.array([sg*ln*.78+6, ln*.42]); e = np.clip(e, 12, [w-12, h-14]); c = curve(p, e, sg*-.22, max(7, int(ln/5.2))); wire(G, c, 1.4, 1., '#8f9446', z=1); heads(c, 0, 2)
        heads(M[70:], 0, 2)
    return f
B['gr_plume1'] = grp(3); B['gr_plume2'] = grp(4)
def aster(seed, n, a, b):
    def f(G, w, h):
        c = np.array([w/2, h/2])
        for lay in range(2):
            for k in range(n):
                g = 360*(k+.5*lay)/n+U(-6, 6); leaf(G, simple(.19, .45, .42, seed=k % 9+1), [(curve([x, .1], [x, .95]), .012, .008) for x in (-.03, .03)], (w/2-3)*U(.88, 1.)*(1 if lay else .97), c, g, z=lay*4, col=dict(between=a, along=b, vein='#8d79b8', base='#d9cfe4', edge=b, edgew=.03), step=1.15, relief=.8, fold=-.2, curl=.03, thk=.9)
        for i in range(74):
            r = w*.125*np.sqrt((i+.5)/74); t = i*2.39996; dome(G, c+r*np.array([np.cos(t), np.sin(t)]), w*.017, '#d9a326' if r < w*.09 else '#b9762a', 8+4*np.cos(r/(w*.125)*1.4), thk=.3)
    return f
B['as_flower1'] = aster(1, 13, '#b9a8da', '#cabbe4'); B['as_flower2'] = aster(2, 12, '#a898cf', '#bbabdc'); B['as_flower3'] = aster(3, 11, '#cabde4', '#d8ceec')
@tile('as_sprig')
def _(G, w, h):
    M = resample(np.array([[w*.5, 0], [w*.46, h*.4], [w*.52, h*.75], [w*.55, h-12.]]), 100, False); wire(G, M, 2.5, 1.2, '#7a7040', z=0, col2='#84913f')
    tw = [M]
    for i in range(9): t = .18+.7*i/8; p = M[int(t*99)]; sg = 1 if i % 2 else -1; e = np.clip(p+np.array([sg*U(44, 74)*(1.1-t*.6), U(38, 66)]), 14, [w-14, h-14]); c = curve(p, e, -.15*sg, 60); wire(G, c, 1.4, 1, '#7f7d40', z=0); tw.append(c)
    for c in tw:
        n = len(c); L_ = np.linalg.norm(np.diff(c, axis=0), axis=1).sum()
        for k in range(int(L_/6)):
            q = c[int(U(.12, .99)*(n-1))]; a = U(-75, 75); s = U(18, 27); e = q+s*np.array([np.sin(np.radians(a)), np.cos(np.radians(a))])
            if not (3 < e[0] < w-3 and e[1] < h-3): continue
            g = L.rng.random(); leaf(G, simple(.21, .8, 1., seed=2), [(curve([0, 0], [0, 1]), .03, .015)], s, q, a, z=U(2, 6), col=dict(between='#6a7c42' if g < .6 else ('#82893f' if g < .85 else '#a88a48'), along='#788a4a', vein='#a5ae68'), step=1.2)

# ---------------- vines ----------------
def creeper(seed, cols):
    def f(G, w, h):
        hub = np.array([w*.5, h*.40]); wire(G, curve(hub, [w*.5, 2], .05), 2.6, 2.4, '#a03a2c', z=-2, thk=.3)
        for k, (a, s) in enumerate(((112, .56), (-112, .56), (58, .82), (-58, .82), (0, 1.0))):
            P = simple(.50, .95, .95, teeth=7, depth=.10, seed=seed+k, wob=.05); V = sideveins(P, 7, 44, .12, .9, -.08, .0062); R = h*.555*s*U(.96, 1.02)
            d = np.array([np.sin(np.radians(a)), np.cos(np.radians(a))]); P, pv = petiole(P, .02, .06)
            leaf(G, P, V+[pv], R, hub+d*R*.06, a+U(-3, 3), z=k*3.5, col=cols[k % len(cols)], fold=.16, curl=.07, seed=seed+k, spots=5, pucker=1.3)
    return f
red = dict(between='#a92a22', along='#8e2420', vein='#d0705a', edge='#7c1f1e', edgew=.03, base='#8d3226', patch='#bf3f28', patchamt=.4, spot='#451512')
crim = dict(between='#8f2226', along='#74282a', vein='#c0625a', edge='#a8372a', edgew=.04, base='#6c3a2a', patch='#a32c25', patchamt=.4, spot='#40130f')
half = dict(between='#b3492a', along='#7f7d38', vein='#c9b070', edge='#a32c22', edgew=.07, base='#7a8038', patch='#b83426', patchamt=.45, spot='#4a1d12')
gold = dict(between='#c9762e', along='#c08a38', vein='#e0bc78', edge='#a93a26', edgew=.06, base='#a39040', patch='#c4502a', patchamt=.4, spot='#55220f')
B['cr_leaf1'] = creeper(101, [red, crim, red]); B['cr_leaf2'] = creeper(111, [half, red, half, gold, half]); B['cr_leaf3'] = creeper(121, [crim, red, crim, crim, red])
def grape():
    k = lambda w, n, s: dict(w=w, a=.62, b=.95, teeth=n, depth=.085, seed=s)
    return lobed([(0, 1, k(.80, 9, 1), (0, 0)), (52, .80, k(.80, 7, 2), (0, 0)), (-52, .80, k(.80, 7, 3), (0, 0)), (112, .55, k(.85, 5, 4), (0, 0)), (-112, .55, k(.85, 5, 5), (0, 0))], 9)
def gv(seed, col):
    def f(G, w, h): P, V = grape(); P, pv = petiole(P, .022, .20, .04); big(G, P, V+[pv], w, h, col, fold=.05, curl=.08, seed=seed, spots=22, pucker=1.6)
    return f
B['gv_leaf1'] = gv(131, dict(between='#93993a', along='#74903e', vein='#c6c67e', edge='#b58a3a', edgew=.05, patch='#b3a23e', patchamt=.4, spot='#6b4322'))
B['gv_leaf2'] = gv(132, dict(between='#cda53c', along='#a3a042', vein='#dccb84', edge='#9c6430', edgew=.07, patch='#c98f35', patchamt=.45, spot='#63391b'))
def ivy(seed, col, a=52):
    def f(G, w, h):
        k = lambda w_, s: dict(w=w_, a=.45, b=.85, seed=s, wob=.05)
        P, V = lobed([(0, 1, k(.55, 1), (0, 0)), (a, .74, k(.52, 2), (0, 0)), (-a, .74, k(.52, 3), (0, 0)), (108, .44, k(.6, 4), (0, 0)), (-108, .44, k(.6, 5), (0, 0))], 16); P, pv = petiole(P, .03, .16); big(G, P, [(p, r0*1.45, r1*1.45) for p, r0, r1 in V]+[pv], w, h, col, fold=.06, curl=.05, seed=seed)
    return f
B['iv_leaf1'] = ivy(141, dict(between='#4f7236', along='#64833f', vein='#b7c28e', edge='#728644', edgew=.03, patch='#5f7f38', patchamt=.35)); B['iv_leaf2'] = ivy(142, dict(between='#65813a', along='#7f9447', vein='#c6c98f', edge='#8c7a3c', edgew=.04, patch='#8b8f3f', patchamt=.35), 56)

# ---------------- fallen leaves ----------------
def syc(seed, col):
    def f(G, w, h):
        k = lambda w_, n, s: dict(w=w_, a=.62, b=.72, teeth=n, depth=.30, seed=s)
        P, V = lobed([(0, 1, k(.50, 4.2, 1), (0, 0)), (50, .92, k(.47, 4.3, 2), (0, 0)), (-50, .90, k(.47, 4.1, 3), (0, 0)), (98, .62, k(.46, 3.4, 4), (0, 0)), (-98, .64, k(.46, 3.3, 5), (0, 0))], 11); P, pv = petiole(P, .024, .26, .06); big(G, P, V+[pv], w, h, col, fold=.04, curl=.12, seed=seed, spots=26, pucker=1.6)
    return f
B['sy_leaf1'] = syc(151, dict(between='#b98a52', along='#a87440', vein='#d6b27c', edge='#8a5a34', edgew=.06, patch='#c89f62', patchamt=.45, spot='#553420')); B['sy_leaf2'] = syc(152, dict(between='#c29a45', along='#95923f', vein='#ddc582', edge='#9a6233', edgew=.09, patch='#b47a3c', patchamt=.45, spot='#5b371d'))
def redoak(seed, col):
    def f(G, w, h):
        parts = [(0, 1, dict(w=.24, a=.5, b=.9, seed=1), (0, 0))]
        for y, a, ln in ((.24, 62, .30), (.43, 52, .44), (.62, 42, .40)):
            for sg in (-1, 1):
                l2 = ln*U(.92, 1.08); st = (0, y+U(-.02, .02)); parts.append((sg*a, l2, dict(w=.34, a=.45, b=.55, seed=2), st)); d = np.array([np.sin(np.radians(sg*a)), np.cos(np.radians(sg*a))])
                for q, s2 in ((-34, .46), (36, .44)): parts.append((sg*a+q, l2*s2, dict(w=.42, a=.5, b=1.1, seed=3), tuple(np.array(st)+d*l2*.56)))
        parts += [(-30, .20, dict(w=.42, a=.5, b=1.1, seed=3), (0, .78)), (30, .20, dict(w=.42, a=.5, b=1.1, seed=3), (0, .78))]
        P, V = lobed(parts, 11); P, pv = petiole(P, .02, .17, .04); big(G, P, V+[pv], w, h, col, fold=.10, curl=.12, seed=seed, spots=18)
    return f
B['ro_leaf1'] = redoak(161, dict(between='#96452c', along='#7a3a28', vein='#c58c5e', edge='#6d3322', edgew=.04, patch='#aa5c34', patchamt=.45, spot='#40201a')); B['ro_leaf2'] = redoak(162, dict(between='#a8713f', along='#8f5a34', vein='#cda06c', edge='#7a4a2c', edgew=.05, patch='#b9854c', patchamt=.4, spot='#4d2f1d'))
@tile('po_leaf')
def _(G, w, h):
    kw = lambda w_, s: dict(w=w_, a=.55, b=.36, seed=s, wob=.05); parts = [(0, 1, dict(w=.32, a=.75, b=.35, seed=1), (0, 0))]
    for y, a, ln in ((.18, 58, .20), (.36, 54, .31), (.56, 48, .37), (.76, 34, .25)):
        for sg in (-1, 1): parts.append((sg*a, ln*U(.92, 1.08), kw(.56, 2), (0, y+U(-.02, .02))))
    P, V = lobed(parts, 16); P, pv = petiole(P, .024, .08); big(G, P, V+[pv], w, h, dict(between='#a67a45', along='#93683a', vein='#cfa973', edge='#7e5731', edgew=.05, patch='#b78f55', patchamt=.4, spot='#4b301d'), fold=.10, curl=.12, seed=165, spots=16)
def elm(seed, col):
    def f(G, w, h): P = simple(.56, .55, .95, teeth=14, depth=.09, fine=3, asym=.07, seed=seed); V = sideveins(P, 13, 46, .06, .92, -.03, .0055); P, pv = petiole(P, .024, .06); big(G, P, V+[pv], w, h, col, fold=.14, curl=.08, seed=seed, spots=12, pucker=1.9)
    return f
B['el_leaf1'] = elm(171, dict(between='#cda43c', along='#c0a24a', vein='#e2c982', edge='#a8713a', edgew=.05, patch='#b9853c', patchamt=.35, spot='#5e3a1d')); B['el_leaf2'] = elm(172, dict(between='#a1773f', along='#93713d', vein='#cba66c', edge='#7d5430', edgew=.05, patch='#b8954a', patchamt=.35, spot='#4c301c'))
def pecan(seed, col):
    def f(G, w, h): P = simple(.27, .62, 1.0, teeth=22, depth=.05, falc=.24, asym=.07, seed=seed); V = sideveins(simple(.27, .62, 1.0), 14, 52, .05, .93, -.08, .0055); V = [(p+np.c_[.24*(p[:, 1]**2-p[:, 1]*.6), p[:, 1]*0], a, b) for p, a, b in V]; big(G, P, V, w, h, col, fold=.12, curl=.06, seed=seed, spots=9)
    return f
B['pe_leaf1'] = pecan(181, dict(between='#c3a044', along='#a49a44', vein='#dcc680', edge='#9c6a34', edgew=.03, patch='#a77f3c', patchamt=.4, spot='#53351c')); B['pe_leaf2'] = pecan(182, dict(between='#94693a', along='#a07743', vein='#c39d66', edge='#6f4a2c', edgew=.03, patch='#83583a', patchamt=.4, spot='#43291a'))
B['sd_leaf'] = lambda G, w, h: (lambda P: big(G, P, sideveins(P, 6, 48, .1, .85, -.09, .0065), w, h, dict(between='#7a9f41', along='#8dad4e', vein='#c3cf88', edge='#98a24a', edgew=.03, patch='#90a845', patchamt=.3), fold=.12, curl=.05, seed=191, pucker=1.5))(simple(.62, .6, .9, teeth=9, depth=.045, seed=9))

# ---------------- moss ----------------
@tile('ms_top')
def _(G, w, h):
    strip(G, w, h, (0, 0), [(0, '#39441a'), (1, '#40491d')], nerves=.001, relief=0, seed=201, thk=.2)
    q = L.rng.uniform(-1, w+1, (2600, 2)); q = q[np.argsort(L.rng.random(len(q)))]
    for i, p in enumerate(q):
        g = L.noise(p[None], 46, 202)[0]*.75+L.rng.random()*.35; c = L.mix(L.lin('#4f5f24'), L.lin('#8d9038'), np.clip(g*1.3-.2, 0, 1)); s = U(4.5, 7.5); n = 5; a0 = U(0, 72)
        P = simple(.42, .8, 1.2, seed=1)[::60]; 
        for k in range(n):
            Q = xf(P, a0+360*k/n, s, p); G.add(np.c_[Q, np.full(len(Q), 3+i*.004)+np.linalg.norm(Q-p, axis=1)*-.5], c*(.72+.55*np.linalg.norm(Q-p, axis=1)/s)[:, None], .7, [[0, j, j+1] for j in range(1, len(Q)-1)])
@tile('ms_fuzz')
def _(G, w, h):
    for i in range(330):
        x = U(7, w-7); H = h*U(.35, .93)*(.6+.4*np.sin(np.pi*x/w)**.5); a = np.array([x, 0]); e = np.array([np.clip(x+U(-12, 12), 6, w-6), H]); c = curve(a, e, U(-.1, .1), 14); g = np.clip(L.noise(np.array([[x*2, 0]]), 40, 203)[0]*.7+U(0, .5), 0, 1); z = U(0, 20)
        wire(G, c, 1.3, .9, '#6f7a30', z=z, thk=.7); cc = L.mix(L.lin('#56692a'), L.lin('#96973c'), g)
        for k in range(int(H/3.2)):
            q = c[int(min(1, (k+1)/(H/3.2))*13)]; sg = 1 if k % 2 else -1; s = U(7, 10)*(1-.35*k/(H/3.2)); P = simple(.34, .8, 1.1)[::50]; Q = np.clip(xf(P, sg*U(24, 46), s, q), [2, -2], [w-2, h-2]); G.add(np.c_[Q, np.full(len(Q), z+2)], cc*U(.8, 1.15), .9, [[0, j, j+1] for j in range(1, len(Q)-1)])

def build(only=None):
    """only = names to redraw; the others come from the last run (kept in /tmp/plants/tc)"""
    import os; os.makedirs('/tmp/plants/tc', exist_ok=True); lay = json.load(open('/tmp/plants/layout.json')); G = L.Geo(); miss = [n for n in lay if n not in B and not n.startswith('im_')]
    if miss: print('NO BUILDER', miss)
    for n, f in B.items():
        x, y, w, h = lay[n]; cf = '/tmp/plants/tc/%s.npz' % n
        if only and not any(n.startswith(o) for o in only) and os.path.exists(cf): z = np.load(cf); p, c, t, F = z['p'], z['c'], z['t'], z['f']
        else:
            g = L.Geo(); L.reseed(zlib.crc32(n.encode()) % 100000); f(g, w, h); p, c, t, F = g.arrays(); lo, hi = p.min(0), p.max(0)
            if lo[0] < -4 or lo[1] < -4 or hi[0] > w+4 or hi[1] > h+4: print('  over the edge', n, lo[:2].round(1), (hi[:2]-[w, h]).round(1))
            m = 4 if n.startswith(('bl_', 'st_', 'ms_top', 'cat_head')) else 1; p[:, 0] = p[:, 0].clip(-m, w+m); p[:, 1] = p[:, 1].clip(-m, h+m); np.savez(cf, p=p, c=c, t=t, f=F.astype(np.int32))
        p[:, 0] += x; p[:, 1] += 2048-y-h; G.add(p, c, t, F)
    p, c, t, F = G.arrays(); np.savez('/tmp/plants/tiles.npz', p=p.astype(np.float32), c=c.astype(np.float32), t=t.astype(np.float32), f=F.astype(np.int32)); print('verts', len(p), 'tris', len(F))
if __name__ == '__main__': build(sys.argv[1:] or None)
