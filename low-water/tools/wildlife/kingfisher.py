# Belted kingfisher. Skin: iNaturalist photo 757703067 (CC0).
import sys
from body import *
W = sys.argv[1]
S, X0, Y0 = 6200.0, 1130.0, 1478.0
T = lambda P: np.stack([(P[..., 0] - X0) / S, (Y0 - P[..., 1]) / S, P[..., 2] / S], -1)
SRC = W + "/src/kingfisher_757703067.jpg"
m = cv2.imread(W + "/king_m.png", 0)
cv2.fillPoly(m, [np.int32([(1560, 672), (1600, 665), (1700, 657), (1950, 652), (2030, 648), (2030, 690), (1700, 684), (1560, 690)])], 0)
cv2.fillPoly(m, [np.int32([(1620, 600), (1700, 604), (1850, 620), (2030, 648), (1950, 650), (1700, 656), (1620, 664)])], 255)
cv2.fillPoly(m, [np.int32([(1560, 692), (1700, 688), (1850, 690), (2022, 703), (1900, 722), (1760, 734), (1640, 734)])], 255)
cv2.imwrite(W + "/king_m2.png", m)
ph = Photo(SRC, W + "/king_m2.png", 9, 7)
at = Atlas(2048, 1400)
M = Mesh()
tone = lambda c, gain=1.45, sat=.8: TONE(c, gain, sat, (.92, 1.0, 1.06))

# ---- body, wings and tail in one skin, back against belly. bones: 1 tail, 2 body, 3 head
body = Loft([
    (1230, 600, 1460, 660, 60, 3, 0, .8), (1150, 690, 1520, 765, 118, 2.7, 0, .8), (1060, 738, 1562, 862, 158, 2.3, 0, .8), (955, 762, 1572, 940, 190, 2, 0, .8), (845, 812, 1556, 1030, 212, 2, 0, .8), (745, 888, 1500, 1135, 224, 2, 0, .8),
    (655, 980, 1400, 1235, 226, 2, 0, .8), (588, 1068, 1290, 1335, 216, 2, 0, .8), (530, 1142, 1180, 1432, 196, 2, 0, .8), (482, 1212, 1050, 1484, 168, 2, 0, .8), (434, 1290, 890, 1488, 138, 1.9, 0, .8), (404, 1352, 720, 1462, 106, 1.7, 0, .8),
    (362, 1402, 565, 1506, 84, 1.3, 0, .7), (318, 1448, 440, 1540, 74, 1, .1, .55), (262, 1504, 350, 1562, 74, 1, .2, .45), (180, 1572, 262, 1606, 80, 1, .2, .38), (100, 1638, 150, 1660, 86, 1, .1, .35), (38, 1694, 66, 1712, 84, 1, 0, .35)])
edge = np.array([(0, 1800), (340, 1512), (560, 1442), (720, 1402), (890, 1342), (925, 1288), (1080, 1242), (1200, 1190), (1290, 1082), (1370, 990), (1396, 900), (1430, 600)], float)


def wing(x, y, z):
    d = (y - np.interp(x, edge[:, 0], edge[:, 1])) / 11
    s = 1 / (1 + np.exp(-np.clip(d, -20, 20)))
    return z * (1 - s * (1 - np.interp(x, [420, 700, 1100, 1300, 1420], [.72, .74, .84, .93, 1])))


R1 = (0, 0, 1500, 900)
img, u, th = body.bake(ph, R1[2], R1[3], inset=(16, 14))
at.put(R1, tone(img))
body.mesh(M, T, 70, 52, R1, at, disp=wing)

# ---- head, seen as a rounded skull; the crest is laid on as cards
head = Loft([(1655, 603, 1652, 664, 30, 3), (1612, 572, 1606, 700, 62, 3), (1566, 510, 1578, 770, 96, 3), (1500, 462, 1525, 822, 122, 3), (1412, 440, 1450, 838, 138, 3), (1312, 446, 1350, 824, 142, 3), (1212, 474, 1250, 804, 134, 3),
             (1124, 528, 1150, 786, 116, 2.9), (1054, 592, 1072, 768, 86, 2.8), (1010, 662, 1022, 752, 46, 2.7), (994, 706, 1000, 738, 8, 2.7)])
R2 = (0, 904, 900, 496)
img, u, th = head.bake(ph, R2[2], R2[3], inset=(4, 8))
at.put(R2, tone(img))
headP = head.mesh(M, T, 44, 33, R2, at)

# ---- bill, closed from the photographed call
up = Loft([(1560, 585, 1556, 690, 40, 3, .2), (1620, 598, 1612, 668, 37, 3, .2), (1700, 603, 1700, 660, 29, 3, .1), (1800, 612, 1800, 655, 22, 3), (1900, 626, 1900, 652, 15, 3), (1985, 641, 1985, 652, 8, 3), (2030, 649, 2029, 652, 1, 3)])
lo = Loft([(1560, 678, 1566, 745, 36, 3), (1620, 690, 1626, 738, 33, 3), (1700, 687, 1700, 734, 26, 3), (1800, 689, 1800, 730, 20, 3), (1900, 695, 1900, 722, 13, 3), (1980, 701, 1980, 713, 7, 3), (2022, 704, 2021, 707, 1, 3)])
for L, r, ang in ((up, (1504, 0, 540, 90), 0.), (lo, (1504, 94, 540, 80), np.radians(6.9))):
    img, u, th = L.bake(ph, r[2], r[3], edge=.55, inset=(4, 4)); at.put(r, tone(img) * .9)

    def Q(P, a=ang):
        x, y = P[..., 0] - 1560, P[..., 1] - 690
        return T(np.stack([1560 + x * np.cos(a) + y * np.sin(a), 690 - x * np.sin(a) + y * np.cos(a), P[..., 2]], -1))
    L.mesh(M, Q, 18, 13, r, at, kind=.6)

# ---- eyes
R4 = (1504, 180, 100, 100)
g = np.linspace(-1, 1, 100); gx, gy = np.meshgrid(g, g)
e = np.ones((100, 100, 3)) * np.array([.006, .005, .0045]); e += .02 * np.clip(1 - abs(np.hypot(gx, gy) - .55) * 5, 0, 1)[..., None] * np.array([1, .6, .35])
at.put(R4, e)
z0 = headP[..., 2].ravel()[np.argmin(np.hypot(headP[..., 0] - 1467, headP[..., 1] - 625).ravel())]
for s in (1, -1):
    r, f = np.meshgrid(np.linspace(0, 1, 6), np.linspace(0, 2 * np.pi, 19), indexing="ij"); R = 35
    P = np.stack([1467 + R * r * np.cos(f), 625 + R * .9 * r * np.sin(f), (z0 - 4 + 20 * np.sqrt(1 - .94 * r * r)) * s], -1)
    n = np.stack([np.cos(f) * r * .8, -np.sin(f) * r * .8, np.sqrt(1 - .64 * r * r) * s], -1)
    uv = np.stack([(R4[0] + 50 + 46 * r * np.cos(f)) / at.w, (R4[1] + 50 + 46 * r * np.sin(f)) / at.h], -1)
    M.grid(T(P), n, uv, 3., 1.0, flip=s > 0)

# ---- crest: the photographed feathers cut out, in five splayed layers
cx, cy, cw, ch = 960, 170, 650, 480
R5 = (904, 904, 650, 480)
gx, gy = np.meshgrid(np.arange(cw) + cx, np.arange(ch) + cy)
c = samp(ph.a, gx, gy); Lm = srgb(c) @ np.array([.3, .5, .2]); bg = np.median(Lm[:60, :200])
al = np.clip((bg - .055 - Lm) / (bg - .055 - .40), 0, 1)
fade = np.interp(gy, [470, 560, 600], [1, 1, 0]) * np.clip((1600 - gx) / 20, 0, 1)
k = np.clip(al, .05, 1)[..., None]; col = np.clip((c - lin(np.full(3, bg)) * (1 - k)) / k, .0, 1)
col = np.where(k > .5, col, cv2.GaussianBlur(np.float32(np.where(k > .5, col, .035)), (0, 0), 3))
al = al * fade; al[:16] = al[:, :16] = al[:, -16:] = 0; al[-4:] = 0
Lc = col @ np.array([.3, .5, .2]); col = Lc[..., None] * np.array([.93, 1, 1.12])
at.put(R5, tone(np.clip(col, 0.004, .2), .95), al)
for z, lay in ((0, 0), (20, 1), (-20, 1), (46, 2), (-46, 2), (74, 3), (-74, 3)):
    nu, nv = 13, 9
    U, V = np.meshgrid(np.linspace(.015, .985, nu), np.linspace(.025, .97, nv), indexing="ij")
    px, py = cx + U * cw, cy + V * ch
    hgt = np.clip((560 - py) / 400, 0, 1)
    sx, sy = 1 - .05 * lay, 1 - .11 * lay
    qx = 1420 + (px - 1420) * sx + 14 * lay * np.sin(lay * 2.1 + U * 5) * hgt; qy = 560 + (py - 560) * sy
    zz = z * (1 + .55 * hgt) * np.sqrt(np.clip(1 - ((px - 1350) / 520) ** 2, .08, 1))
    P = T(np.stack([qx, qy, zz], -1)); n = np.broadcast_to(unit(np.array([0, .45, np.sign(z) if z else .6])), P.shape)
    M.grid(P, n, np.stack([(R5[0] + U * (cw - 1) + .5) / at.w, (R5[1] + V * (ch - 1) + .5) / at.h], -1), 3., .03, col=(1 - .07 * lay,) * 3)

# ---- loose feathers
short = []
for j in range(4):
    r = (1560 + j * 120, 904, 116, 220); al, br = strands(116, 220, [30, 40, 50, 36][j], .46, width=[2.2, 1.9, 1.6, 2.4][j], seed=j + 51, barb=.9, base=.5)
    at.put(r, np.clip(br[..., None] * .85, 0, 1), al); short.append(r)
pick = lambda: short[rng.integers(4)]
back = lambda P: (P[0] * S + X0, Y0 - P[1] * S)
for j in range(230):
    u = .08 + rng.random() * .52; th = np.pi - rng.random() ** 1.3 * (1.35 if rng.random() < .5 else .4)
    P, n, d = surf(T, body, u, th, wing); q = back(P)
    if np.interp(q[0], edge[:, 0], edge[:, 1]) + 12 > q[1]: continue
    cc = body.at(np.array(u)); mid = ((cc[0] + cc[2]) / 2, (cc[1] + cc[3]) / 2); k = .07
    c = tone(samp(ph.low, [[q[0] * (1 - k) + mid[0] * k]], [[q[1] * (1 - k) + mid[1] * k]])[0, 0])
    both(M, P - n * .001, n, d, .013 + .009 * rng.random(), .0062, pick(), at, float(cc[5]), lift=.14, curl=-.08, droop=.1, col=np.clip(c * (.9 + .4 * rng.random()), 0, 1), segs=3)
for j in range(70):  # chin and collar
    u = .10 + rng.random() * .55; th = np.pi - rng.random() * .5
    P, n, d = surf(T, head, u, th); q = back(P)
    c = tone(samp(ph.low, [[q[0]]], [[q[1] - 14]])[0, 0])
    both(M, P - n * .001, n, d, .010 + .006 * rng.random(), .007, pick(), at, 2.9, lift=.2, droop=.2, col=np.clip(c * 1.1, 0, 1), segs=2)

# ---- feet gripping the branch
at.put((1504, 290, 64, 64), np.ones((64, 64, 3)) * np.array([.05, .038, .034]) * (.7 + .6 * rng.random((64, 64, 1))))
a, b = (1508 / at.w, 294 / at.h), (1562 / at.w, 350 / at.h)
for s in (1, -1):
    A = np.array([.004, .0, .015 * s])
    tube(M, A + np.array([(.0, .018, 0), (.001, .006, 0), (.002, .0035, 0)]), [.0034, .0030, .0034], a, b, bone=0., n=7)
    for g in (-.28, .05, .36):
        d = np.array([np.cos(g * 1.0), 0, np.sin(g) * s])
        tube(M, A + d * np.array([0, .006, .012, .018, .021])[:, None] + np.array([0, 1, 0]) * np.array([.003, .004, .0015, -.005, -.010])[:, None], [.0028, .0026, .0024, .0016, .0003], a, b, bone=0., n=6)
    tube(M, A + np.array([(0, .003, 0), (-.008, .002, 0), (-.014, -.006, 0)]), [.0026, .0022, .0004], a, b, bone=0., n=6)
at.save(W + "/a_kingfisher.webp", 80)
M.dump(W + "/kingfisher", "kingfisher", {"pivots": [T(np.array([400., 1400, 0])).tolist(), T(np.array([1100., 1300, 0])).tolist(), T(np.array([1270., 720, 0])).tolist()]})
