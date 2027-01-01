# Red-eared slider. Shell from iNaturalist photo 64270279 (seen from above), head, neck and legs from 120834277 (both CC0).
import sys
from body import *
from scipy.optimize import least_squares
from scipy.spatial import ConvexHull
W = sys.argv[1]
L, HW, HT, RIM = .118, .089, .060, .030  # half length, half width, dome height over the rim, rim height (m)
FRONT = 0.0  # lift of the rim over the neck (added after the camera fit)
at = Atlas(2048, 1024)
M = Mesh()


def dome(x, s):
    """x -1 (tail) .. 1 (front), s 0 (ridge) .. 1 (rim)"""
    k = x + .10 * (1 - x * x)  # widest and highest a little behind the middle
    w = HW * np.power(np.maximum(1 - np.abs(k) ** 2.5, 0), .5) * (1 - .04 * x)
    h = HT * np.power(np.maximum(1 - np.abs(k) ** 2.3, 0), .72)
    y = h * np.power(np.maximum(1 - s ** 2.3, 0), .80)
    return np.stack([x * L, RIM + y - .006 * s ** 6 * (1 - .4 * np.abs(x)) + .004 * np.maximum(-x - .6, 0) + FRONT * np.clip((x - .45) / .5, 0, 1) ** 2, w * s * (1 + .0 * s)], -1)


def cam(p, P):
    yaw, pitch, roll, k, tx, ty = p
    X = P[..., 0] * np.cos(yaw) + P[..., 2] * np.sin(yaw); Z = -P[..., 0] * np.sin(yaw) + P[..., 2] * np.cos(yaw)
    Y = P[..., 1] * np.cos(pitch) - Z * np.sin(pitch)
    a, b = k * X, -k * Y
    return np.stack([a * np.cos(roll) - b * np.sin(roll) + tx, a * np.sin(roll) + b * np.cos(roll) + ty], -1)


out = np.array([(200, 500), (212, 590), (290, 690), (390, 780), (500, 860), (600, 880), (700, 868), (800, 835), (852, 790), (886, 700), (880, 640), (840, 580), (780, 520), (650, 440), (550, 370), (430, 320), (330, 358), (250, 420)], float)
c0 = out.mean(0); ang = np.linspace(-np.pi, np.pi, 72, endpoint=False)


def radial(q):
    h = q[ConvexHull(q).vertices]; h = np.vstack([h, h[:1]]); t = np.linspace(0, 1, 30)[:, None]
    e = (h[:-1, None] * (1 - t) + h[1:, None] * t).reshape(-1, 2) - c0
    a = np.arctan2(e[:, 1], e[:, 0]); o = np.argsort(a)
    return np.interp(ang, a[o], np.hypot(*e.T)[o], period=2 * np.pi)


gx, gs = np.meshgrid(np.linspace(-1, 1, 60), np.linspace(0, 1, 20), indexing="ij")
D = dome(gx, gs); full = np.vstack([D.reshape(-1, 3), (D * [1, 1, -1]).reshape(-1, 3)]); tgt = radial(out)
lmk = [((1, 0), (326, 356)), ((.08, 0), (606, 540)), ((.55, 0), (455, 440)), ((-.95, 0), (868, 735))]


def cost(p):
    e = (radial(cam(p, full)) - tgt) * .5
    f = [cam(p, dome(np.array(a), np.array(b * 1.))) - q for (a, b), q in lmk]
    return np.r_[e, np.ravel(f) * .8]


best = min((least_squares(cost, (y, .9, 0, 3200, 560, 620)) for y in np.radians([150, 180, 210, 240, -150 + 40])), key=lambda r: r.cost)
p = best.x; print("camera", p.round(3), "cost", best.cost)
ph = Photo(W + "/src/slider_64270279.jpg", None, 10)
R1 = (0, 0, 1180, 760)
X, V = np.meshgrid(np.linspace(-1, 1, R1[2]), np.linspace(0, 1, R1[3]))
q = cam(p, dome(X, np.minimum(V, .975)) * [1, 1, -1])
dbg = cv2.imread(W + "/src/slider_64270279.jpg")
for a in np.linspace(-1, 1, 11):
    for s in (1, -1):
        l = cam(p, dome(np.full(30, a), np.linspace(0, 1, 30)) * [1, 1, s]); cv2.polylines(dbg, [np.int32(l)], False, (0, 255, 255) if s > 0 else (255, 0, 255), 1)
for b in (0, .35, .8, 1):
    l = cam(p, dome(np.linspace(-1, 1, 60), np.full(60, b))); cv2.polylines(dbg, [np.int32(l)], False, (0, 255, 0), 2)
cv2.imwrite(W + "/turtle_fit.jpg", dbg)
img = samp(ph.full, q[..., 0], q[..., 1])
low = samp(cv2.GaussianBlur(ph.full, (0, 0), 60), q[..., 0], q[..., 1])
img = img * (np.median(low, (0, 1)) / low) ** .75  # even out the photo's own light
img = np.clip((img - .012) * 1.25, 0.003, 1)
sky = (img[..., 2] > img[..., 0] * 1.02) & (V > .55)  # water seen past the rim
sky = cv2.dilate(np.uint8(sky) * 255, np.ones((9, 9))); sky = np.where(V > .55, sky, 0).astype(np.uint8)
img = lin(cv2.inpaint(np.uint8(srgb(img) * 255), sky, 9, cv2.INPAINT_TELEA) / 255.)
tone = lambda c, gain=1., sat=.9: TONE(c, gain, sat, (1, 1, .93))
dust = cv2.GaussianBlur(rng.random((R1[3], R1[2])).astype(np.float32), (0, 0), 26); dust = np.clip((dust - dust.min()) / np.ptp(dust) * 1.6 - .5, 0, 1)[..., None]
img = tone(img, .95, .78) * np.array([.96, 1, .88]); img = img * (1 - dust * .45) + np.array([.20, .18, .145]) * dust * .45 * (.6 + .8 * np.clip(lumi := img.mean(-1, keepdims=True) / img.mean(), 0, 2) / 2)
at.put(R1, img)
FRONT = .017
nx, ns = 65, 29
U = -np.cos(np.linspace(0, np.pi, nx)); U = U * .6 + np.linspace(-1, 1, nx) * .4; V = np.linspace(0, 1, ns) ** .9
X, SS = np.meshgrid(U, V, indexing="ij")
P = dome(X, SS)
# seams between the scutes and the growth ridges are pressed into the shell by the relief in the skin
for s in (1, -1):
    Q = P * [1, 1, s]; n = gridnormals(Q); n *= np.sign(n[..., 1].sum()); n[[0, -1]] = [0, .5, 0] + np.array([[[-.8, 0, 0]], [[.8, 0, 0]]]); n = unit(n)
    uv = np.stack([(R1[0] + .5 + (X + 1) / 2 * (R1[2] - 1)) / at.w, (R1[1] + .5 + SS * (R1[3] - 1)) / at.h], -1)
    M.grid(Q, n, uv, 1., .42, flip=s > 0)

# ---- underside: marginals turn in, bridge and plastron
ps = Photo(W + "/src/slider_120834277.jpg", None, 8)
R2 = (0, 764, 700, 240)
gx, gy = np.meshgrid(np.linspace(0, 1, R2[2]), np.linspace(0, 1, R2[3]))
a0, a1, b0, b1 = map(np.array, ((470, 745), (735, 590), (500, 800), (745, 690)))
xy = (a0 * (1 - gx[..., None]) + a1 * gx[..., None]) * (1 - gy[..., None]) + (b0 * (1 - gx[..., None]) + b1 * gx[..., None]) * gy[..., None]
at.put(R2, tone(samp(ps.full, xy[..., 0], xy[..., 1]), 1.5, .8))
T_ = np.linspace(0, 1, 9)
X, Q_ = np.meshgrid(U, T_, indexing="ij")
rim = dome(X, np.ones_like(X)); flat = np.interp(Q_, [0, .12, .4, .55, 1], [1, .90, .80, .68, 0]); drop = np.interp(Q_, [0, .12, .4, .55, 1], [0, .0035, .006, .018, .021])
E_ = np.clip(1 - np.abs(X) ** 6, .0, 1)
P = np.stack([X * L * np.interp(Q_, [0, .4, 1], [1, .97, .90]), rim[..., 1] - drop * (.3 + .7 * E_), rim[..., 2] * flat], -1)
for s in (1, -1):
    Q = P * [1, 1, s]; n = gridnormals(Q); n *= -np.sign(n[..., 1].sum() + 1e-9); n = unit(n - [0, 1e-3, 0])
    uv = np.stack([(R2[0] + 4 + (X + 1) / 2 * (R2[2] - 8)) / at.w, (R2[1] + 4 + Q_ * (R2[3] - 8)) / at.h], -1)
    M.grid(Q, n, uv, 1., .4, flip=s < 0, ao=np.interp(Q_, [0, .2, .6], [.9, .55, .35]), col=(.8, .8, .8))

def dull(c, top=.10):
    """take the sun glints out of wet skin but keep the yellow lines"""
    l = c @ np.array([.3, .6, .1]); sat = 1 - c.min(-1) / np.maximum(c.max(-1), 1e-4)
    t = top * (1 + 3 * np.clip(sat - .25, 0, 1)); return c * (t * (1 - np.exp(-l / t)) / np.maximum(l, 1e-4))[..., None]


# ---- head and neck, levelled from the photographed climb
S, A = 3280.0, np.radians(30)
sx, sy = .109, .034  # where photo point (893, 545) lies in the model


def TN(P):
    x, y = (P[..., 0] - 893) / S, (545 - P[..., 1]) / S
    return np.stack([sx + x * np.cos(A) + y * np.sin(A), sy - x * np.sin(A) + y * np.cos(A), P[..., 2] / S], -1)


neck = Loft([(1050, 215, 1060, 244, 5, 4), (1038, 207, 1060, 262, 17, 4), (1012, 214, 1054, 288, 30, 4), (972, 236, 1046, 318, 42, 4), (930, 268, 1032, 350, 50, 4), (900, 304, 1016, 376, 50, 3.8), (880, 350, 1000, 400, 43, 3.4), (879, 395, 980, 436, 40, 3),
             (885, 440, 955, 486, 42, 2.5), (888, 490, 932, 536, 46, 2), (868, 530, 905, 590, 54, 1.5), (820, 560, 850, 650, 64, 1), (760, 600, 790, 690, 50, 1)])
R3 = (1184, 0, 860, 330)
img, u, th = neck.bake(Photo(W + "/src/slider_120834277.jpg", None, 8), R3[2], R3[3], edge=.55, inset=(8, 8))
img = tone(dull(np.clip(img - .004, 0, 1), .13), 1.2, .82)
k = neck.knots; uc = (u - np.interp(4.55, range(len(k)), k)) / (k[6] - k[4]) / .62; tc = (th - .98 - .10 * uc) / .20
red = np.clip((1 - np.hypot(uc, tc) ** 2) * 2.2 + .25 * (cv2.GaussianBlur(rng.normal(size=u.shape).astype(np.float32), (0, 0), 3) * 4), 0, 1)[..., None]
ring = np.clip(1 - np.abs(np.hypot(uc, tc) - 1.12) * 6, 0, 1)[..., None]
img = img * (1 - .6 * ring); img = img * (1 - red) + np.array([.36, .055, .035]) * (.75 + .5 * np.clip(img.mean(-1, keepdims=True) / .06, 0, 1)) * red
at.put(R3, img)
HP = neck.mesh(M, TN, 52, 25, R3, at, kind=.34)
# eye
R4 = (1184, 334, 96, 96)
g = np.linspace(-1, 1, 96); gx, gy = np.meshgrid(g, g)
e = tone(samp(ps.full, 995 + gx * 17, 235 + gy * 13), 1.3, .8); rr = np.hypot(gx, gy)[..., None]
iris = np.array([.22, .20, .05]) * (.7 + .5 * rng.random((96, 96, 1))); iris = np.where((rr < .36) | (np.abs(gy[..., None] + .02) < .13), .006, iris)
at.put(R4, np.where(rr < .78, iris, .02))
z0 = HP[..., 2].ravel()[np.argmin(np.hypot(HP[..., 0] - 995, HP[..., 1] - 236).ravel())]
for s in (1, -1):
    r, f = np.meshgrid(np.linspace(0, 1, 5), np.linspace(0, 2 * np.pi, 15), indexing="ij"); R = 11.5
    P = np.stack([995 + R * r * np.cos(f), 236 + R * .8 * r * np.sin(f), (z0 - 3.5 + 6 * np.sqrt(1 - .94 * r * r)) * s], -1)
    n = np.stack([np.cos(f) * r * .8, -np.sin(f) * r * .8, np.sqrt(1 - .64 * r * r) * s], -1)
    M.grid(TN(P), n, np.stack([(R4[0] + 48 + 42 * r * np.cos(f)) / at.w, (R4[1] + 48 + 42 * r * np.sin(f)) / at.h], -1), 4., 1.0, flip=s > 0)

# ---- legs
fl = Loft([(752, 640, 832, 640, 30, 0), (748, 720, 826, 720, 30, 0), (742, 800, 822, 800, 30, 0), (744, 850, 832, 856, 30, 0)])
hl = Loft([(250, 845, 332, 845, 30, 0), (226, 890, 326, 885, 30, 0), (216, 950, 320, 940, 30, 0), (212, 1010, 320, 1000, 30, 0)])
R5, R6 = (1184, 434, 430, 200), (1618, 434, 426, 200)
for l, r in ((fl, R5), (hl, R6)):
    img, u, th = l.bake(ps, r[2], r[3], edge=.5, inset=(6, 6)); at.put(r, tone(dull(np.clip(img - .003, 0, 1), .07), 1.25, .8))


def leg(C, R, r, claws, spread, size, s, yaw):
    C = np.array(C) * [1, 1, s]; t = np.linspace(0, 1, 16)
    f = PchipInterpolator(np.linspace(0, 1, len(C)), np.c_[C, R], axis=0)(t)
    u0, u1 = (r[0] + 3) / at.w, (r[0] + r[2] - 3) / at.w; v0, v1 = (r[1] + 3) / at.h, (r[1] + r[3] - 3) / at.h
    tube(M, f[:, :3], f[:, 3], (u0, v0), (u0 + (u1 - u0) * .78, v1), bone=np.clip(1 - t * 1.3, 0, 1), kind=.38, n=14)
    A = f[-1, :3]
    for j in range(claws):
        a = yaw + (j - (claws - 1) / 2) * spread; d = np.array([np.cos(a), 0, np.sin(a) * s])
        k = size * (1 - .12 * abs(j - (claws - 1) / 2))
        tube(M, A + d * (np.array([-.25, .15, .5, .8, .98]) * k)[:, None] + np.array([0, 1, 0]) * np.array([.001, .002, .001, -.001, -.003])[:, None], np.array([.0058, .0060, .0050, .0036, .0026]) * size / .022, (u0 + (u1 - u0) * .7, v0), (u1, v1), bone=0., kind=.38, n=8)
        tube(M, A + d * (np.array([.92, 1.15, 1.5]) * k)[:, None] + np.array([0, 1, 0]) * np.array([-.002, -.001, -.0055])[:, None], [.0019, .0013, .0002], (1284 / at.w, 340 / at.h), (1380 / at.w, 424 / at.h), bone=0., kind=.55, n=6)


at.put((1284, 334, 100, 96), np.ones((96, 100, 3)) * np.array([.07, .06, .045]))
for s in (1, -1):
    leg([(.062, .030, .030), (.080, .024, .060), (.088, .012, .080), (.096, -.004, .088)], [.012, .0125, .0108, .0098], R5, 5, .30, .022, s, .25 if s > 0 else .5)
    leg([(-.060, .030, .030), (-.084, .021, .060), (-.100, .010, .074), (-.112, -.004, .080)], [.012, .0145, .0118, .0105], R6, 4, .30, .024, s, 2.5 if s > 0 else .6)
# tail
tube(M, [(-.095, .028, .0), (-.118, .020, .004), (-.136, .010, .012)], [.008, .0055, .001], (R6[0] / at.w + .01, R6[1] / at.h + .02), ((R6[0] + 300) / at.w, (R6[1] + 190) / at.h), bone=1., kind=.38, n=8)
# dark skin filling the openings of the shell
r, f = np.meshgrid(np.linspace(0, np.pi, 13), np.linspace(0, 2 * np.pi, 21), indexing="ij")
P = np.stack([np.cos(r) * .104, .034 + np.sin(r) * np.sin(f) * .016, np.sin(r) * np.cos(f) * .070], -1)
M.grid(P, unit(P - [0, .034, 0]), np.broadcast_to([1700 / at.w, 560 / at.h], P.shape[:2] + (2,)), 1., .38, col=(.5, .5, .5), flip=True, ao=.4)
at.save(W + "/a_turtle.webp", 80)
k = lambda a, b: TN(np.array([a, b, 0.])).round(4).tolist()
M.dump(W + "/turtle", "turtle", {"pivots": [[0, .03, 0], k(850, 600), k(905, 520), k(925, 400)]})
