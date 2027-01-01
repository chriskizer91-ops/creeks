# Great blue heron. Skin: iNaturalist photos 729941218 (side) and 729941224 (front), both CC0.
import sys
from body import *
W = sys.argv[1]  # work dir with src/ photos and heron_m.png matte
S, X0, Y0 = 1850.0, 1250.0, 1795.0
T = lambda P: np.stack([-(P[..., 0] - X0) / S, (Y0 - P[..., 1]) / S, P[..., 2] / S], -1)
m = cv2.imread(W + "/heron_m.png", 0)
cv2.fillPoly(m, [np.int32([(76, 479), (110, 446), (150, 411), (200, 380), (200, 436), (165, 454), (112, 471)])], 255); cv2.imwrite(W + "/heron_m2.png", m)
ph = Photo(W + "/src/heron_729941218.jpg", W + "/heron_m2.png", 11, 5, patch=[[(738, 560), (738, 505), (760, 470), (775, 415), (812, 382), (826, 392), (800, 440), (786, 500), (770, 556), (752, 564)], [(846, 440), (880, 432), (905, 500), (880, 512), (858, 490)]])
fr = Photo(W + "/src/heron_729941224.jpg", None, 11)
at = Atlas(2048, 1424)
M = Mesh()


tone = lambda c, gain=3.3, sat=.32: TONE(c, gain, sat)


# ---- head, neck and breast: back outline, front outline, half width, bone
neck = Loft([
    (77, 477, 81, 481, 1, 6), (110, 447, 118, 467, 5, 6), (150, 412, 163, 452, 9, 6), (250, 335, 268, 402, 17, 6), (330, 282, 345, 384, 25, 6),
    (390, 234, 420, 362, 36, 6), (450, 166, 480, 336, 48, 6), (512, 113, 535, 310, 54, 6), (590, 92, 588, 286, 54, 6), (668, 106, 612, 292, 50, 6),
    (738, 146, 626, 308, 47, 5.8), (780, 212, 632, 325, 45, 5.4), (793, 268, 632, 338, 43, 5.1), (786, 325, 622, 352, 42, 4.8), (772, 382, 562, 362, 42, 4.5),
    (735, 438, 527, 403, 42, 4.2), (694, 470, 505, 452, 43, 3.9), (660, 502, 494, 508, 45, 3.5), (658, 530, 500, 558, 49, 3.1), (684, 556, 530, 622, 55, 2.6),
    (742, 562, 590, 700, 64, 2), (800, 556, 662, 766, 76, 1.5), (870, 565, 765, 828, 93, 1.15), (950, 610, 872, 900, 104, 1), (1040, 690, 985, 985, 98, 1), (1120, 810, 1085, 1030, 50, 1)])
R1 = (0, 0, 2048, 416)
img, u, th = neck.bake(ph, R1[2], R1[3], inset=(13, 5))
# streaked front of the neck from the front photograph
k = neck.knots
fy = np.interp(u, k[[12, 15, 17, 20, 21, 22, 23, 25]], [215, 400, 490, 690, 790, 890, 980, 1150])
fx = np.interp(fy, [200, 300, 400, 500, 600, 700, 800, 900, 1000], [998, 1002, 1014, 1023, 1027, 1024, 1032, 1040, 1045])
hw = np.interp(fy, [200, 400, 600, 700, 800, 900, 1100], [36, 36, 44, 56, 74, 92, 100])
phi = np.pi - th
over = np.clip(samp(fr.full, fx - np.sin(phi) * hw, fy), 0, 1) ** 1.7 * .42
a = np.clip((1.15 - phi) / 0.55, 0, 1); a = a * a * (3 - 2 * a) * np.clip((u - k[12]) / 0.03, 0, 1) * np.clip((k[24] - u) / 0.05, 0, 1)
img = img * (1 - a[..., None]) + over * a[..., None]
at.put(R1, tone(img))
headk = lambda P: np.interp(P[..., 0], [330, 430], [.6, .15])
neckP = neck.mesh(M, T, 0, 17, R1, at, kind=headk, us=np.unique(np.r_[np.linspace(0, k[9], 30), np.linspace(k[9], k[20], 44), np.linspace(k[20], 1, 16)]))

# ---- body with folded wings
body = Loft([
    (750, 548, 756, 560, 6, 1), (764, 480, 800, 650, 62, 1), (797, 420, 862, 765, 106, 1), (852, 372, 932, 872, 136, 1), (930, 345, 1012, 965, 152, 1, .05),
    (1030, 340, 1100, 1035, 161, 1, .08), (1130, 362, 1190, 1078, 165, 1, .1), (1230, 402, 1290, 1088, 163, 1, .1), (1340, 458, 1390, 1105, 155, 1, .1), (1450, 528, 1475, 1132, 143, 1, .1),
    (1560, 608, 1565, 1185, 125, 1, .1), (1660, 693, 1655, 1232, 102, 1, .1), (1750, 798, 1742, 1292, 77, 1, .1), (1830, 928, 1812, 1312, 52, 1), (1900, 1058, 1872, 1290, 33, 1), (1958, 1188, 1936, 1288, 16, 1), (1980, 1250, 1966, 1278, 3, 1)])
edge = np.array([(700, 700), (940, 700), (1000, 805), (1062, 882), (1150, 945), (1215, 1003), (1300, 1022), (1345, 1028), (1400, 1058), (1440, 1064), (1462, 1035), (1480, 1040), (1515, 1095), (1560, 1121), (1592, 1096), (1606, 1070), (1650, 1085), (1720, 1100), (1800, 1185), (1900, 1230), (1990, 1290)], float)


def wing(x, y, z):
    d = (y - np.interp(x, edge[:, 0], edge[:, 1])) / 9
    s = 1 / (1 + np.exp(-np.clip(d, -20, 20)))
    belly = np.interp(x, [900, 1100, 1500, 1800, 1950], [1, .80, .70, .62, .8])
    return z * (1 - s * (1 - belly))


R2 = (0, 420, 1340, 1000)
img, u, th = body.bake(ph, R2[2], R2[3], inset=(26, 6))
at.put(R2, tone(img))
bodyP = body.mesh(M, T, 76, 56, R2, at, disp=wing, ao=lambda P: np.clip(1.05 - np.clip((P[..., 1] - np.interp(P[..., 0], edge[:, 0], edge[:, 1])) / 60, 0, 1) * .45, 0, 1))

# ---- legs: rusty tibia, scaled shank. The photographed near leg serves both sides.
legph = Loft([(1075, 1010, 1150, 1000, 40, 0), (1100, 1100, 1172, 1090, 36, 0), (1125, 1165, 1170, 1162, 22, 0), (1142, 1250, 1186, 1245, 20, 0), (1148, 1320, 1208, 1318, 24, 0), (1146, 1375, 1205, 1380, 25, 0),
              (1146, 1430, 1190, 1440, 19, 0), (1128, 1560, 1166, 1565, 17, 0), (1104, 1690, 1140, 1690, 17, 0), (1085, 1745, 1122, 1755, 18, 0)])
R3 = (1350, 420, 690, 112)
img, u, th = legph.bake(ph, R3[2], R3[3], edge=.6, inset=(3, 3))
img = tone(img, 2.3, .5) * np.array([1.08, 1.0, .78])
at.put(R3, img)
lp = lambda u: (R3[0] + 1 + u * (R3[2] - 2)) / at.w
lv = lambda v: (R3[1] + 1 + v * (R3[3] - 2)) / at.h
LEG = {1: [(1110, 985, 62), (1120, 1060, 62), (1140, 1120, 62), (1152, 1180, 62), (1168, 1290, 63), (1179, 1350, 63), (1172, 1420, 64), (1148, 1560, 66), (1121, 1690, 68), (1108, 1760, 69), (1100, 1788, 69)],
       -1: [(1395, 985, 60), (1408, 1060, 60), (1428, 1120, 60), (1444, 1180, 60), (1470, 1290, 62), (1484, 1352, 62), (1482, 1420, 63), (1472, 1560, 65), (1462, 1690, 67), (1457, 1760, 68), (1452, 1788, 68)]}
LR = np.array([46, 40, 31, 22, 22, 29, 21, 18, 18, 20, 17]) / 1.05
LU = np.array([0, .07, .17, .28, .42, .5, .57, .75, .92, .97, 1])
for s, C in LEG.items():
    C = np.array(C, float); f = PchipInterpolator(LU, np.c_[C, LR], axis=0); t = np.linspace(0, 1, 30); q = f(t)
    P = T(np.c_[q[:, :2], q[:, 2] * s])
    tube(M, P, q[:, 3] / S * np.interp(t, [0, .1, .25], [1.15, 1.0, .95]), (lp(0), lv(0)), (lp(1), lv(1)), bone=np.clip(1 - t * 1.25, 0, 1), kind=np.interp(t, [0, .16, .24], [.15, .15, .42])[:, None], n=10)
    A = P[-1]
    for ang, L in ((0, .098), (.62, .088), (-.55, .092), (3.0, .056)):
        d = np.array([np.cos(ang), 0, np.sin(ang) * s])
        k = np.array([0, .12, .3, .36, .55, .62, .85, .9, 1.0])
        h = np.array([.004, .006, .005, .0065, .003, .0045, 0.0005, 0.001, -.005])
        r = np.array([.0085, .0068, .0055, .0066, .005, .0058, .0045, .003, .0006])
        tube(M, A + d * (k * L)[:, None] + np.array([0, 1, 0]) * h[:, None], r, (lp(.62), lv(0)), (lp(.98), lv(1)), bone=0., kind=.42, n=7)

# ---- eyes: cut from the photograph, domed and wet
R4 = (1350, 540, 128, 128)
g = np.linspace(-1, 1, 128); gx, gy = np.meshgrid(g, g)
e = samp(ph.a, 496.5 + gx * 24, 202.5 + gy * 24)
rr = np.hypot(gx, gy)[..., None]
e = tone(e, 1.9, .8) * np.where(rr < .32, .15, 1) * (1 - .55 * np.clip((rr - .75) * 6, 0, 1))
at.put(R4, e)
i0 = np.argmin(np.hypot(neckP[..., 0] - 497, neckP[..., 1] - 203).ravel()); z0 = neckP[..., 2].ravel()[i0]
for s in (1, -1):
    r, f = np.meshgrid(np.linspace(0, 1, 6), np.linspace(0, 2 * np.pi, 19), indexing="ij")
    R = 19.0
    P = np.stack([497 + R * r * np.cos(f), 203 + R * r * np.sin(f), (z0 - 3 + 11 * np.sqrt(1 - .94 * r * r)) * s], -1)
    n = np.stack([-np.cos(f) * r * .75, -np.sin(f) * r * .75, np.sqrt(1 - .56 * r * r) * s], -1)
    uv = np.stack([(R4[0] + 64 + 60 * .80 * r * np.cos(f)) / at.w, (R4[1] + 64 + 60 * .80 * r * np.sin(f)) / at.h], -1)
    M.grid(T(P), n, uv, 6., 1.0, flip=s < 0)

# ---- plumes
TX, TY = 1352, 680
long = []
for j in range(6):
    r = (TX + j * 114, TY, 112, 430); al, br = strands(112, 430, [9, 14, 20, 7, 26, 3][j], [.38, .4, .42, .3, .45, .08][j], width=[2.3, 1.9, 1.6, 2.4, 1.5, 3.4][j], seed=j + 3, barb=.5 if j < 5 else .2)
    at.put(r, np.clip(br[..., None] * .8, 0, 1), al); long.append(r)
short = []
for j in range(6):
    r = (TX + j * 114, TY + 436, 112, 250); al, br = strands(112, 250, [26, 34, 44, 30, 40, 50][j], .46, width=[2.0, 1.7, 1.6, 2.4, 1.6, 1.4][j], seed=j + 23, barb=.9, base=.5)
    at.put(r, np.clip(br[..., None] * .8, 0, 1), al); short.append(r)
pick = lambda L: L[rng.integers(len(L))]


def colour(p, gain=1.0, sat=.5):
    return tone(samp(ph.low, [[p[0]]], [[p[1]]])[0, 0], 2.3 * gain, sat)


back = lambda P: (X0 - P[0] * S, Y0 - P[1] * S)
# breast plumes: long pale filaments from the lower neck, hanging over the breast and the bend of the wing
for j in range(74):
    q = rng.random() ** .7; u = neck.knots[19] + q * (neck.knots[23] - neck.knots[19]); th = np.pi - abs(rng.normal()) * .62 - .06
    if th < 1.5: continue
    P, n, d = surf(T, neck, u, th, flow=(1, -.04 + .12 * rng.normal()))
    c = tone((np.array([.055, .057, .066]) if rng.random() < .22 else np.array([.185, .195, .205]) * (0.4 + .9 * rng.random())), 1.0, 1)
    both(M, P - n * .002, n, d, .10 + .13 * rng.random(), .022 + .02 * rng.random(), pick(long[:5]), at, 1. if u > neck.knots[21] else 1.6, droop=.06 + .26 * rng.random(), lift=.05 + .10 * rng.random(), curl=-.04, col=c, segs=6)
# scapular plumes: thin pale streaks falling over the wing
for j in range(52):
    u = .12 + .52 * rng.random(); th = .42 + .55 * rng.random()
    P, n, d = surf(T, body, u, th, wing, flow=(1, .42 + .25 * rng.random()))
    c = tone(np.array([.115, .125, .145]) * (.6 + 1.2 * rng.random()), 1.0, 1)
    both(M, P, n, d, .13 + .11 * rng.random(), .020 + .012 * rng.random(), pick([long[0], long[3], long[1]]), at, 1., droop=.18, lift=.045, curl=-.06, col=c, segs=6)
# nape plumes
for a, L in ((.06, .15), (.02, .12), (.3, .10), (.16, .13)):
    P, n, d = surf(T, neck, neck.knots[9] + (.012 if L < .13 else 0), a)
    both(M, P - n * .003, n, d, L, .010, long[5], at, 6., droop=.05, lift=.35, curl=-.5, col=(.05, .055, .07), segs=7)
# soft edge along head and neck
for j in range(230):
    u = neck.knots[6] + rng.random() ** .9 * (neck.knots[21] - neck.knots[6]); up = rng.random() < .55
    th = rng.random() * .5 if up else np.pi - rng.random() * .5
    if (u < neck.knots[8] and up) or (not up and neck.knots[10] < u < neck.knots[14] + .01): continue
    P, n, d = surf(T, neck, u, th); q = back(P); cc = neck.at(np.array(u))
    qx = (q[0] * .86 + (cc[0] + cc[2]) / 2 * .14, q[1] * .86 + (cc[1] + cc[3]) / 2 * .14)
    both(M, P - n * .004, n, d, .028 + .022 * rng.random(), .020, pick(short), at, float(cc[5]), lift=.16, curl=-.1, col=colour(qx, 1.15) * (.8 + .5 * rng.random()), segs=3)
# the shoulder, where the photograph was sun-struck
for j in range(90):
    u = .004 + .11 * rng.random(); th = .25 + 1.9 * rng.random()
    P, n, d = surf(T, body, u, th, wing, flow=(1, .25))
    both(M, P - n * .003, n, d, .035 + .025 * rng.random(), .022, pick(short), at, 1., lift=.07, curl=-.05, col=np.array([.145, .155, .180]) * (.75 + .5 * rng.random()), segs=3)
# ragged belly, thighs and under-tail coverts
for j in range(150):
    u = .30 + .36 * rng.random(); th = np.pi - rng.random() * .75
    P, n, d = surf(T, body, u, th, wing); dark = rng.random() < (.97 if u < .44 else .8)
    c = np.array([.030, .032, .038]) if dark else np.array([.26, .26, .25]) * (.5 + .5 * rng.random())
    both(M, P - n * .004, n, d, .05 + .05 * rng.random(), .032, pick(short), at, 1., droop=.3, lift=.12, col=c, segs=3)
for j in range(36):
    u = .62 + .16 * rng.random(); th = np.pi - rng.random() * .7
    P, n, d = surf(T, body, u, th, wing)
    both(M, P - n * .004, n, d, .06 + .04 * rng.random(), .034, pick(short), at, 1., droop=.05, lift=.05, col=np.array([.70, .70, .66]) * (.75 + .25 * rng.random()), segs=3)
for s, C in LEG.items():
    for j in range(34):
        t = rng.random() * .16; C_ = PchipInterpolator(LU, np.c_[np.array(C, float), LR], axis=0)(t); a = rng.random() * 6.283
        n = np.array([np.cos(a), 0, np.sin(a)]); P = T(np.r_[C_[:2], C_[2] * s]) + n * C_[3] / S * .9
        tuft(M, P, (-.1, -1, 0), n, .045 + .02 * rng.random(), .024, pick(short), at, float(1 - t), lift=.06, col=np.array([.10, .066, .050]) * (.6 + .6 * rng.random()), segs=3)

piv = []
for b in range(1, 7):
    uu = np.linspace(0, 1, 800); d = neck.at(uu); v = d[:, 5]
    i = np.argmin(np.abs(v - (b - .5)) + (uu < .2) * 9) if b > 1 else None
    piv.append([0.02, .28, 0] if b == 1 else T(np.array([(d[i, 0] + d[i, 2]) / 2, (d[i, 1] + d[i, 3]) / 2, 0.])).round(4).tolist())
at.save(W + "/a_heron.webp")
M.dump(W + "/heron", "heron", {"pivots": piv})
