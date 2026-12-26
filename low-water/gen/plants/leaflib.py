"""Builds real 3D leaves, stems and flower parts (numpy meshes with a colour and a 'light passes through' value per vertex).
Units here are atlas pixels: x right, y UP, z toward the viewer."""
import numpy as np, cv2
from scipy.spatial import Delaunay, cKDTree
from scipy.ndimage import map_coordinates

rng = np.random.default_rng(7)
def reseed(s):
    global rng; rng = np.random.default_rng(s)
def R(): return rng

def lin(c):
    """'#rrggbb' or 0-255 triple -> linear rgb"""
    if isinstance(c, str): c = [int(c[i:i+2], 16) for i in (1, 3, 5)]
    c = np.asarray(c, float)/255
    return np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4)
def mix(a, b, t):
    t = np.asarray(t)[..., None] if np.ndim(t) else t
    return a*(1-t)+b*t
def ss(a, b, x):
    t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)

_g = np.random.default_rng(99).random((64, 256, 256)).astype(np.float32)
def noise(p, scale, seed=0, oct=3):
    """smooth noise 0..1 at points p (N,2)"""
    out = np.zeros(len(p)); amp = 1; tot = 0
    for o in range(oct):
        g = _g[(seed*7+o) % 64]; off = ((seed*37.7) % 91, (seed*53.3) % 97)
        q = np.stack([(p[:, 1]/scale+off[0]) % 255, (p[:, 0]/scale+off[1]) % 255])
        out += amp*map_coordinates(g, q, order=1 if o else 3, mode='grid-wrap'); tot += amp; amp *= .5; scale *= .5
    return np.clip(out/tot, 0, 1)

class Geo:
    def __init__(s): s.p = []; s.c = []; s.t = []; s.f = []; s.n = 0
    def add(s, p, c, t, f):
        p = np.asarray(p, np.float32); c = np.broadcast_to(np.asarray(c, np.float32), (len(p), 3)); t = np.broadcast_to(np.asarray(t, np.float32), (len(p),))
        s.p.append(p); s.c.append(np.clip(c, .004, .95)); s.t.append(t); s.f.append(np.asarray(f, np.int64)+s.n); s.n += len(p)
    def arrays(s): return np.concatenate(s.p), np.concatenate(s.c), np.concatenate(s.t), np.concatenate(s.f)

# ---------- outlines: unit leaf, base at (0,0), tip at (0,1) ----------
def resample(P, n, closed=True):
    Q = np.vstack([P, P[:1]]) if closed else P
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]
    s = np.linspace(0, d[-1], n, endpoint=not closed)
    return np.stack([np.interp(s, d, Q[:, 0]), np.interp(s, d, Q[:, 1])], 1)

def simple(w=.4, a=.7, b=.9, teeth=0, depth=.06, fine=0, falc=0., asym=0., wob=.02, seed=1, rnd=0):
    """ordinary leaf; w = full width / length, a,b = roundness at base and tip"""
    t = np.linspace(0, 1, 500)
    k = (a/(a+b))**a*(b/(a+b))**b
    prof = t**a*(1-t)**b/k*w/2
    out = []
    for sgn in (-1, 1):
        r = prof*(1+asym*sgn)
        if teeth:
            ph = t*teeth+(.3 if sgn > 0 else 0)
            saw = (np.abs(np.sin(np.pi*ph))**.7 if rnd else (ph % 1))
            env = ss(.04, .2, t)*ss(1.0, .86, t)
            r = r*(1+depth*(saw-.5)*2*env)
            if fine: r = r*(1+depth*.45*((ph*fine) % 1-.5)*env)
        r = r*(1+wob*(noise(np.stack([t*400, t*0+sgn*50], 1), 70, seed)-.5)*2)
        out.append(np.stack([sgn*r, t+(depth*.1*0)], 1))
    P = np.vstack([out[0], out[1][::-1]])
    P[:, 0] += falc*(P[:, 1]**2-P[:, 1]*.6)
    return P

def xf(P, ang=0., s=1., o=(0, 0), flip=False):
    """ang in degrees, 0 = pointing up, + = leaning right"""
    P = np.asarray(P, float).copy()
    if flip: P[:, 0] *= -1
    a = np.radians(-ang); c, q = np.cos(a), np.sin(a)
    return np.stack([P[:, 0]*c-P[:, 1]*q, P[:, 0]*q+P[:, 1]*c], 1)*s+np.asarray(o)

def union(polys, blur=5, res=900):
    """joins shapes into one outline, rounding the inner corners"""
    A = np.vstack(polys); lo = A.min(0)-.05; hi = A.max(0)+.05; k = res/(hi-lo).max()
    m = np.zeros((int((hi[1]-lo[1])*k)+2, int((hi[0]-lo[0])*k)+2), np.uint8)
    for P in polys: cv2.fillPoly(m, [np.round((P-lo)*k*16).astype(np.int32)], 255, shift=4)
    base = m.copy()
    if blur:
        g = cv2.GaussianBlur(m, (0, 0), blur); m = np.maximum(base, (g > 127).astype(np.uint8)*255)
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = max(cs, key=cv2.contourArea)[:, 0, :].astype(float)
    c = resample(c, len(c)); f = np.array([1, 2, 3, 2, 1.])/9
    for _ in range(2): c = sum(np.roll(c, i-2, 0)*f[i] for i in range(5))
    return c/k+lo

def curve(a, b, bow=0., n=24):
    a = np.asarray(a, float); b = np.asarray(b, float); t = np.linspace(0, 1, n)[:, None]
    d = b-a; q = np.array([-d[1], d[0]])
    return a+d*t+q*bow*4*t*(1-t)

def sideveins(P, n=7, ang=50, t0=.08, t1=.9, bow=-.08, r=.006, jig=.02):
    """midrib + side veins that run out to the edge of outline P (pointing up)"""
    V = [(np.stack([np.zeros(40)+0., np.linspace(0, .985, 40)], 1), r*2.2, r*.5)]
    poly = P.astype(np.float32).reshape(-1, 1, 2)
    for sgn in (-1, 1):
        for i in range(n):
            t = t0+(t1-t0)*(i+(.35 if sgn > 0 else 0))/n+rng.uniform(-jig, jig)
            a = np.radians(ang*(1-.25*t))
            d = np.array([sgn*np.sin(a), np.cos(a)]); L = 0
            while cv2.pointPolygonTest(poly, tuple(map(float, np.array([0, t])+d*(L+.01))), False) > 0 and L < 1.2: L += .01
            if L > .03: V.append((curve([0, t], np.array([0, t])+d*L*.97, bow*sgn), r*1.15, r*.35))
    return V
def xfv(V, *a, **k):
    s = k.get('s', a[1] if len(a) > 1 else 1.)
    return [(xf(p, *a, **k), r0*s, r1*s) for p, r0, r1 in V]

# ---------- a real leaf ----------
def leaf(G, P, V, size, o, ang=0., z=0., col=None, step=1.35, relief=1., fold=.12, curl=.10, cup=.0, seed=None, flip=False, spots=0, squash=1., thk=1., pucker=1.):
    """P outline, V veins (unit) ; col: dict(between, along, vein, edge, edgew, spot, base, patch, patchamt)"""
    if seed is None: seed = int(rng.integers(1, 9999))
    c = {k: (lin(v) if isinstance(v, (str, tuple, list)) else v) for k, v in col.items()}
    Pp = P*size; per = np.linalg.norm(np.diff(np.vstack([Pp, Pp[:1]]), axis=0), axis=1).sum()
    B = resample(Pp, max(12, int(per/min(step, 1.1))))
    lo, hi = B.min(0), B.max(0)
    gx, gy = np.meshgrid(np.arange(lo[0], hi[0], step), np.arange(lo[1], hi[1], step*.87))
    gx = gx+(np.arange(gx.shape[0])[:, None] % 2)*step*.5
    q = np.stack([gx.ravel(), gy.ravel()], 1)
    k = 6 if size < 300 else 4
    M = np.zeros((int((hi[1]-lo[1])*k)+4, int((hi[0]-lo[0])*k)+4), np.uint8)
    cv2.fillPoly(M, [np.round((B-lo+1/k)*k*16).astype(np.int32)], 1, shift=4)
    def inside(a):
        i = np.round((a-lo+1/k)*k).astype(int); i[:, 0] = i[:, 0].clip(0, M.shape[1]-1); i[:, 1] = i[:, 1].clip(0, M.shape[0]-1)
        return M[i[:, 1], i[:, 0]] > 0
    q = q[inside(q)]
    tb = cKDTree(B); de = tb.query(q)[0] if len(q) else np.zeros(0)
    q = q[de > step*.55]; X = np.vstack([B, q])
    T = Delaunay(X).simplices; T = T[inside(X[T].mean(1))]
    a, b, d = X[T[:, 0]], X[T[:, 1]], X[T[:, 2]]
    ar = (b[:, 0]-a[:, 0])*(d[:, 1]-a[:, 1])-(b[:, 1]-a[:, 1])*(d[:, 0]-a[:, 0])
    T = np.where(ar[:, None] < 0, T[:, [0, 2, 1]], T); T = T[np.abs(ar) > 1e-4]
    de = tb.query(X)[0]
    # distance to veins, in multiples of the vein's own radius and in pixels
    vp = []; vr = []; main = []
    for i, (vv, r0, r1) in enumerate(V):
        w = resample(vv*size, max(6, int(np.linalg.norm(np.diff(vv*size, axis=0), axis=1).sum()/1.0)), closed=False)
        vp.append(w); vr.append(np.linspace(r0, r1, len(w))*size); main.append(np.full(len(w), i == 0))
    if vp:
        vp = np.vstack(vp); vr = np.maximum(np.concatenate(vr), .55); dv, iv = cKDTree(vp).query(X); rv = dv/vr[iv]; rad = vr[iv]
    else: dv = np.full(len(X), 1e3); rv = dv; rad = np.ones(len(X))
    onv = np.exp(-(rv*.9)**2)
    gap = max(2., size*.035)
    along = np.exp(-(dv/gap)**2)
    n1 = noise(X, size*.35+4, seed); n2 = noise(X, max(3, size*.06), seed+1); n3 = noise(X, 2.6, seed+2, 1)
    C = mix(c['between'], c.get('along', c['between']), np.clip(along*.95+(n2-.5)*.5, 0, 1))
    if 'patch' in c:
        amt = c.get('patchamt', .5); C = mix(C, c['patch'], ss(1-amt-.12, 1-amt+.12, n1+(n2-.5)*.22)*.9)
    if 'base' in c: C = mix(C, c['base'], ss(.45, .0, X[:, 1]/size)*.8)
    if 'edge' in c:
        ew = c.get('edgew', .05)*size; C = mix(C, c['edge'], np.clip(np.exp(-de/ew)*(1.5*n1+.7*n2)*1.0, 0, 1))
    if spots:
        sp = B.mean(0)+(rng.random((spots, 2))-.5)*(hi-lo); sr = rng.uniform(.006, .022, spots)*size; sc = c.get('spot', lin('#4a3018'))
        for s_, r_ in zip(sp, sr): C = mix(C, sc, np.exp(-(np.linalg.norm(X-s_, axis=1)/r_)**4)*rng.uniform(.4, .85))
    C = mix(C, c.get('vein', C*1.2), onv*.62)
    C = C*(.90+.2*n2+.10*(n3-.5))[:, None]*(1-.16*np.exp(-((rv-2.2)/1.1)**2))[:, None]
    # finest network of tiny veins between the side veins
    net = 0
    if size > 110 and vp is not None and len(V) > 4:
        cs = max(5.5, size*.024); m = int((hi-lo).prod()/cs**2)+8; cp = lo+rng.random((m, 2))*(hi-lo)
        for _ in range(2):  # even the cells out a little
            i_ = cKDTree(cp).query(X)[1]; cnt = np.bincount(i_, minlength=m); cp = np.where(cnt[:, None] > 0, np.stack([np.bincount(i_, X[:, k_], m) for k_ in (0, 1)], 1)/np.maximum(cnt, 1)[:, None], cp)
        d2 = cKDTree(cp).query(X, k=2)[0]; net = np.exp(-((d2[:, 1]-d2[:, 0])/1.5)**2)*np.clip(rv/2.5-.4, 0, 1)
        C = mix(C, mix(C, c.get('vein', C*1.2), .35), net*.55)*(1-.10*net)[:, None]
    # shape: veins sit in grooves, skin puffs up between them, edges curl, folded on the midrib
    h = -relief*rad*.75*np.exp(-(rv*.7)**2)+relief*pucker*np.minimum(dv, gap)*.16
    h += size*.012*(n1-.5)*2+relief*.35*(n2-.5)*min(4, size*.02)
    h = h-relief*.55*net
    xx = np.abs(X[:, 0]); h += fold*xx*(1-.3*xx/max(1, xx.max()))-curl*size*.4*np.exp(-de/(size*.05+1))*(.4+n1)
    h += cup*size*((X[:, 1]/size-.5)**2)
    t = thk*(1-.45*onv)*(1-.25*np.clip(1-rv/3, 0, 1))
    X2 = X*np.array([squash, 1.])
    if flip: X2[:, 0] *= -1; T = T[:, ::-1]
    W = xf(X2, ang, 1., o)
    G.add(np.c_[W, h+z], C, t, T)
    return seed

def wire(G, pts, r0, r1, col, z=0., thk=.35, n=None, col2=None, bands=None):
    """a thin round stem following pts (pixels)"""
    pts = np.asarray(pts, float); L = np.linalg.norm(np.diff(pts, axis=0), axis=1).sum()
    n = n or max(4, int(L/2.5)); P = resample(pts, n, closed=False)
    t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]+1e-9; q = np.stack([-t[:, 1], t[:, 0]], 1)
    r = np.linspace(r0, r1, n); u = np.array([-1, -.72, -.3, .3, .72, 1.])
    X = (P[:, None]+q[:, None]*(r[:, None, None]*u[None, :, None])).reshape(-1, 2)
    Z = (np.asarray(z)*np.ones(n))[:, None]+r[:, None]*np.sqrt(np.clip(1-u**2, 0, 1))[None]
    s = np.linspace(0, 1, n); C = mix(lin(col), lin(col2) if col2 else lin(col), s)
    C = np.repeat(C[:, None], 6, 1)*(.8+.3*np.sqrt(np.clip(1-u**2, 0, 1)))[None, :, None]*(.9+.2*rng.random((n, 1, 1)))
    i = np.arange(n-1)[:, None]*6+np.arange(5)[None]; i = i.ravel()
    F = np.vstack([np.stack([i, i+1, i+6], 1), np.stack([i+1, i+7, i+6], 1)])
    Xf = np.c_[X, Z.ravel()]
    F = F[:, ::-1]
    G.add(Xf, C.reshape(-1, 3), thk, F)
    return P

def dome(G, o, r, col, z=0., h=None, thk=.3, sq=1., ang=0.):
    n = max(6, int(r*2.6)); a = np.linspace(0, 2*np.pi, n, endpoint=False); k = [1., .75, .4]
    X = [[0, 0, 1.]]; 
    for kk in k: X += [[np.cos(t)*kk, np.sin(t)*kk, np.sqrt(max(0, 1-kk*kk))] for t in a]
    X = np.array(X); F = []
    for j in range(2):
        A = 1+j*n; Bn = 1+(j+1)*n
        for i in range(n): F += [[A+i, A+(i+1) % n, Bn+i], [A+(i+1) % n, Bn+(i+1) % n, Bn+i]]
    A = 1+2*n
    for i in range(n): F.append([A+i, A+(i+1) % n, 0])
    P = xf(X[:, :2]*np.array([r*sq, r]), ang, 1., o); c = lin(col)*rng.uniform(.88, 1.12)
    G.add(np.c_[P, z+X[:, 2]*(h if h is not None else r)], c[None]*(.72+.33*X[:, 2:3]), thk, F)

def strip(G, w, h, o, stops, nerves=9, relief=1., seed=1, tip=None, midrib=None, spots=0, streak=.25, thk=.95, over=3, tube=False, blotch=None, blotchamt=.3):
    """long grass-blade or stem skin, root at the bottom. stops=[(t,colour)...]"""
    x = np.arange(-over, w+over+.01, 1.0); y = np.arange(-over, h+over+.01, 2.0)
    gx, gy = np.meshgrid(x, y); P = np.stack([gx.ravel(), gy.ravel()], 1); u = (P[:, 0]/w).clip(0, 1); t = (P[:, 1]/h).clip(0, 1)
    ts = [s[0] for s in stops]; cs = np.array([lin(s[1]) for s in stops])
    wob = t+(noise(P*[4, .35], 40, seed)-.5)*.22
    C = np.stack([np.interp(wob, ts, cs[:, i]) for i in range(3)], 1)
    st = noise(np.stack([P[:, 0]*1.0, P[:, 1]*.012], 1), 3.2, seed+3, 2); C = C*(1+streak*(st-.5)*2)[:, None]
    if blotch: C = mix(C, lin(blotch), ss(1-blotchamt-.1, 1-blotchamt+.15, noise(P*[2.2, .5], 34, seed+9))*.8)
    ph = u*nerves*np.pi; nv = np.abs(np.sin(ph)); z = relief*1.0*nv
    C = C*(.9+.13*nv)[:, None]
    if tip: C = mix(C, lin(tip[1]), ss(tip[0]-.05, 1, t+(noise(P*[1, .4], 14, seed+5)-.5)*.2)*ss(-.2, .8, np.abs(u-.5)*2+t-.2))
    if midrib: m = np.exp(-((u-.5)*w/(max(1.3, w*.05)))**2); C = mix(C, lin(midrib), m*.75); z -= m*relief*1.6
    for _ in range(spots):
        s_ = np.array([rng.uniform(0, w), rng.uniform(.1, .95)*h]); r_ = rng.uniform(1.5, 4.5)
        C = mix(C, lin('#4c3219'), np.exp(-(np.hypot((P[:, 0]-s_[0]), (P[:, 1]-s_[1])*.4)/r_)**4)*rng.uniform(.3, .8))
    if tube: z = z+0  # roundness comes from the mesh
    C = C*(.95+.1*noise(P, 2.5, seed+6, 1))[:, None]
    nx = len(x); ny = len(y); i = (np.arange(ny-1)[:, None]*nx+np.arange(nx-1)).ravel()
    F = np.vstack([np.stack([i, i+1, i+nx], 1), np.stack([i+1, i+nx+1, i+nx], 1)])
    G.add(np.c_[P+np.asarray(o), z], C, thk, F)
    return P, C, z
