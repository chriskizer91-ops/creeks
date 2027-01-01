# Shared parts of the animal builder: photo decoding, lofted bodies whose skin is baked from a side-on photograph,
# tubes, feather tufts, and the raw vertex dump that pack.mjs compresses.
import sys, os, json
import numpy as np, cv2
from scipy.interpolate import PchipInterpolator

lin = lambda a: np.power(np.clip(a, 0, 1), 2.2)
srgb = lambda a: np.power(np.clip(a, 0, 1), 1 / 2.2)
rng = np.random.default_rng(7)
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def samp(img, x, y):
    return cv2.remap(img, np.float32(x), np.float32(y), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)


class Photo:
    """Linear photo split into low frequencies (colour) and detail (ratio), both free of background."""

    def __init__(s, path, matte=None, sigma=10, erode=3, patch=()):
        im = cv2.imread(path)[..., ::-1].copy()
        for poly in patch:  # sun-struck spots: fill from their surroundings
            k = np.zeros(im.shape[:2], np.uint8); cv2.fillPoly(k, [np.int32(poly)], 255)
            x, y, w, h = cv2.boundingRect(np.int32(poly)); q = np.s_[max(y - 40, 0):y + h + 40, max(x - 40, 0):x + w + 40]
            im[q] = cv2.inpaint(im[q].copy(), k[q], 9, cv2.INPAINT_TELEA)
        s.a = lin(im.astype(np.float32) / 255)
        m = np.ones(s.a.shape[:2], np.float32) if matte is None else cv2.imread(matte, 0).astype(np.float32) / 255
        s.m = m
        m = cv2.erode(m, np.ones((erode, erode)))
        num, den, out = s.a * m[..., None], m.copy(), None
        # fill the background from ever wider blurs of the animal
        fill, have = num.copy(), m.copy()
        for k in (2, 5, 12, 30, 80):
            n, d = cv2.GaussianBlur(num, (0, 0), k), cv2.GaussianBlur(den, (0, 0), k)
            w = np.clip(1 - have, 0, 1) * np.clip(d * 30, 0, 1)
            fill += (n / np.maximum(d, 1e-5)[..., None]) * w[..., None]
            have += w
        s.full = np.clip(fill, 0, 1)
        s.low = cv2.GaussianBlur(s.full, (0, 0), sigma)
        s.det = np.clip((s.full + 0.004) / (s.low + 0.004), 0.2, 4)


class Atlas:
    def __init__(s, w, h):
        s.w, s.h = w, h
        s.rgb = np.zeros((h, w, 3), np.float32)
        s.al = np.ones((h, w), np.float32)

    def put(s, rect, img, al=None):
        x, y, w, h = rect
        s.rgb[y:y + h, x:x + w] = img
        if al is not None: s.al[y:y + h, x:x + w] = al

    def save(s, path, q=82):
        from PIL import Image
        o = (srgb(s.rgb) * 255 + 0.5).astype(np.uint8)
        if s.al.min() < 1: o = np.dstack([o, (np.clip(s.al, 0, 1) * 255).astype(np.uint8)])
        Image.fromarray(o).save(path, quality=q, method=6, exact=True, alpha_quality=70)
        print(path, o.shape, os.path.getsize(path))


class Mesh:
    """pos(3) normal(3) uv(2) bones(a,b,w) kind colour(3) ao; kind: 0 tuft, .15 feather, .4 skin, .6 bill, 1 eye"""

    def __init__(s):
        s.v, s.i, s.n = [], [], 0

    def add(s, pos, nor, uv, bone, kind, col, idx, ao=1.0):
        k = len(pos)
        bone = np.asarray(bone, float)
        if bone.ndim < 2: bone = np.stack([np.floor(bone), np.ceil(bone), bone - np.floor(bone)], -1) * np.ones((k, 1))
        r = np.hstack([pos, nor, uv, bone, np.broadcast_to(np.reshape(kind, (-1, 1)), (k, 1)), np.broadcast_to(col, (k, 3)), np.broadcast_to(np.reshape(ao, (-1, 1)), (k, 1))])
        s.v.append(r.astype(np.float32)); s.i.append(np.asarray(idx).reshape(-1) + s.n); s.n += k

    def grid(s, P, N, UV, bone, kind=0, col=(1, 1, 1), flip=False, ao=1.0):
        a, b = P.shape[:2]
        q = np.arange(a * b).reshape(a, b)
        A, B, C, D = q[:-1, :-1].ravel(), q[:-1, 1:].ravel(), q[1:, 1:].ravel(), q[1:, :-1].ravel()
        t = np.stack([A, B, C, A, C, D] if flip else [A, C, B, A, D, C], 1)
        f = lambda X, k: np.reshape(np.broadcast_to(np.asarray(X, float), (a, b, k)), (-1, k))
        bone = np.asarray(bone, float)
        bone = f(bone, 3) if bone.ndim == 3 or bone.shape == (3,) else np.broadcast_to(bone, (a, b)).ravel()
        s.add(f(P, 3), f(N, 3), f(UV, 2), bone, np.broadcast_to(kind, (a, b)).ravel(), f(col, 3), t, np.broadcast_to(ao, (a, b)).ravel())

    def dump(s, path, name, meta):
        v, i = np.vstack(s.v), np.concatenate(s.i).astype(np.uint32)
        v.tofile(path + ".v"); i.tofile(path + ".i")
        json.dump(meta, open(path + ".json", "w"))
        print(name, len(v), "verts", len(i) // 3, "tris", v[:, :3].min(0).round(3), v[:, :3].max(0).round(3))


def gridnormals(P, wrapz=True):
    du = np.gradient(P, axis=0); dv = np.gradient(P, axis=1)
    n = np.cross(du, dv)
    if wrapz: n[:, 0, 2] = n[:, -1, 2] = 0
    L = np.linalg.norm(n, axis=-1)
    bad = L < 1e-10
    n = unit(n); n[bad] = 0
    return n


class Loft:
    """stations: top point, bottom point (photo pixels), half width, bone, optional skew. Sections are superellipses
    between top and bottom; the same half skin is used on both sides."""

    def __init__(s, st, cols=("tx", "ty", "bx", "by", "w", "bone", "skew", "pow")):
        d = np.array([list(r) + [0, 1][len(r) - 6:] if len(r) < 8 else r for r in st], float)
        c = (d[:, :2] + d[:, 2:4]) / 2
        L = np.r_[0, np.cumsum(np.maximum(np.linalg.norm(np.diff(c, axis=0), axis=1), 1e-3))]
        s.L = L[-1]; s.f = PchipInterpolator(L / L[-1], d, axis=0)
        s.knots = L / L[-1]

    def at(s, u): return s.f(np.clip(u, 0, 1))

    def point(s, u, th, disp=None):
        """photo x, photo y, half depth for station u (array) and angle th 0 (top) .. pi (bottom)"""
        d = s.at(u); c, sn = np.cos(th), np.sin(th)
        x = (d[..., 0] + d[..., 2]) / 2 + (d[..., 0] - d[..., 2]) / 2 * c
        y = (d[..., 1] + d[..., 3]) / 2 + (d[..., 1] - d[..., 3]) / 2 * c
        z = d[..., 4] * np.power(np.maximum(sn, 0), d[..., 7]) * (1 + d[..., 6] * c)
        if disp is not None: z = disp(x, y, z)
        return np.stack([x, y, z], -1)

    def bake(s, ph, w, h, edge=0.5, inset=(0.0, 0.0), ulim=(0, 1), low=None):
        u, th = np.meshgrid(np.linspace(*ulim, w), np.linspace(0, np.pi, h))
        d = s.at(u); hh = np.hypot(d[..., 0] - d[..., 2], d[..., 1] - d[..., 3]) / 2
        t0 = np.arcsin(edge); c = np.cos(th)
        t = np.minimum(th, np.pi - th)
        # near the outline the photo is foreshortened to nothing: reuse detail from further in, mirrored
        r = np.where(t < t0, np.cos(t0) - (t0 - t) * edge * 1.6, np.abs(c)) * np.sign(np.where(c == 0, 1, c))
        P = lambda k: ((d[..., 0] + d[..., 2]) / 2 + (d[..., 0] - d[..., 2]) / 2 * k, (d[..., 1] + d[..., 3]) / 2 + (d[..., 1] - d[..., 3]) / 2 * k)
        ins = np.where(c > 0, inset[0], inset[1]) / np.maximum(hh, 1)
        cl = np.clip(c, -1 + np.where(c < 0, ins, 0), 1 - np.where(c > 0, ins, 0))
        return samp(ph.low if low is None else low, *P(cl)) * samp(ph.det, *P(r)), u, th

    def mesh(s, M, T, nu, nv, rect, atlas, kind=.15, disp=None, ulim=(0, 1), us=None, ao=None):
        """T maps (photo x, y, z px) to model space. Writes both halves."""
        u = np.linspace(*ulim, nu) if us is None else us
        nu = len(u); th = np.linspace(0, np.pi, nv)
        U, H = np.meshgrid(u, th, indexing="ij")
        P = s.point(U, H, disp)
        x, y, w, h = rect
        uv = np.stack([(x + 0.5 + (U - ulim[0]) / (ulim[1] - ulim[0]) * (w - 1)) / atlas.w, (y + 0.5 + H / np.pi * (h - 1)) / atlas.h], -1)
        b = s.at(U)[..., 5]
        A = 1.0 if ao is None else ao(P)
        for side in (1, -1):
            Q = T(P * [1, 1, side]); n = gridnormals(Q)
            n *= np.sign(np.sum(n * (Q - T(np.stack([P[..., 0] * 0 + P[:, [0, -1], 0].mean(1)[:, None], P[..., 1] * 0 + P[:, [0, -1], 1].mean(1)[:, None], P[..., 2] * 0], -1))), -1).sum() + 1e-9)
            k = kind(P) if callable(kind) else kind
            M.grid(Q, n, uv, b, k, flip=side > 0, ao=A)
        return P


def tube(M, C, R, uv0, uv1, bone, kind=.4, n=8, flat=None, col=(1, 1, 1), ao=1.0):
    """Round tube through C (k,3) with radii R; uv strip uv0..uv1 (x along, y across, mirrored)."""
    C = np.asarray(C, float); R = np.broadcast_to(np.asarray(R, float), (len(C),))
    t = unit(np.gradient(C, axis=0)); up = np.array([0, 0, 1.0]) if abs(t[0, 2]) < 0.8 else np.array([1.0, 0, 0])
    a = unit(np.cross(t, up)); b = np.cross(t, a)
    f = np.linspace(0, 2 * np.pi, n + 1)
    F = a[:, None] * np.cos(f)[None, :, None] + b[:, None] * np.sin(f)[None, :, None]
    S = R[:, None, None] * F
    if flat is not None: S = S * flat
    P = C[:, None] + S
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; L /= L[-1]
    v = 1 - np.abs(1 - f / np.pi)
    uv = np.stack(np.broadcast_arrays((uv0[0] + (uv1[0] - uv0[0]) * L)[:, None], (uv0[1] + (uv1[1] - uv0[1]) * v)[None]), -1)
    bone = np.asarray(bone, float)
    if bone.ndim == 1 and len(bone) == len(C): bone = np.broadcast_to(bone[:, None], P.shape[:2])
    nrm = gridnormals(P, False); nrm[:, [0, -1]] = unit(nrm[:, [0]] + nrm[:, [-1]])
    nrm *= np.sign((nrm * F).sum())
    M.grid(P, nrm, uv, bone, kind, col, flip=True, ao=ao)


def tuft(M, root, d, n, L, w, rect, atlas, bone, droop=0.0, curl=0.0, col=(1, 1, 1), segs=4, kind=0, lift=0.0, grav=(0, -1, 0)):
    """One feather tuft: a bent card. d = direction along the body, n = outward normal."""
    d, n = unit(np.asarray(d, float)), unit(np.asarray(n, float))
    t = np.linspace(0, 1, segs + 1)
    dirs = unit(d[None] + n[None] * (lift + curl * t[:, None]) + np.asarray(grav, float)[None] * droop * t[:, None])
    c = np.asarray(root, float) + np.r_[np.zeros((1, 3)), np.cumsum((dirs[1:] + dirs[:-1]) / 2 * L / segs, 0)]
    s = unit(np.cross(dirs, n[None]))
    P = np.stack([c - s * w / 2, c + s * w / 2], 1)
    N = unit(np.cross(s, dirs)); N *= np.sign((N * n).sum() + 1e-9); N = unit(N + n * 0.7)
    x, y, rw, rh = rect; m = 2
    U = np.stack([np.broadcast_to([(x + m) / atlas.w, (x + rw - m) / atlas.w], (segs + 1, 2)), np.broadcast_to(((y + m + t * (rh - 2 * m)) / atlas.h)[:, None], (segs + 1, 2))], -1)
    M.grid(P, np.repeat(N[:, None], 2, 1), U, bone, kind, col)


def strands(w, h, n, spread=0.35, taper=0.8, width=2.2, seed=1, barb=0, base=0.25, ss=3):
    """Alpha and brightness of a tuft of filaments running downwards."""
    r = np.random.default_rng(seed); W, H = w * ss, h * ss
    al = np.zeros((H, W), np.float32); br = np.full((H, W), 0.8, np.float32)
    for k in range(n):
        x0 = W / 2 + r.normal() * W * 0.10; x1 = W / 2 + (r.random() * 2 - 1) * W * spread; e = H * (1 - r.random() ** 2 * base * 3 * 0.33) * 0.985
        t = np.linspace(0, 1, 60); bow = (r.random() - 0.5) * W * 0.18
        x = x0 + (x1 - x0) * t ** 1.3 + bow * np.sin(t * 3.1); y = t * e
        b = 0.55 + 0.6 * r.random(); th = width * ss * (0.7 + 0.6 * r.random())
        for j in range(59):
            g = max(1, int(round(th * (1 - taper * t[j] ** 2))))
            p, q = (int(x[j]), int(y[j])), (int(x[j + 1]), int(y[j + 1]))
            cv2.line(al, p, q, 1.0, g, cv2.LINE_AA); cv2.line(br, p, q, float(b * (0.75 + 0.35 * t[j])), g, cv2.LINE_AA)
            if barb and r.random() < barb:
                s = r.choice([-1, 1]); q = (int(x[j] + s * W * 0.05), int(y[j] + H * 0.035)); cv2.line(al, p, q, 0.6, 1, cv2.LINE_AA); cv2.line(br, p, q, float(b), 1, cv2.LINE_AA)
    f = lambda a: cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA)
    br = cv2.GaussianBlur(br, (0, 0), ss * 0.4)
    return f(al), f(br)


def TONE(c, gain, sat, white=(1.03, 1.0, .95)):
    l = c @ np.array([.2126, .7152, .0722]); c = l[..., None] + (c - l[..., None]) * sat
    c = c * np.array(white) * gain
    return np.clip(0.86 * (1 - np.exp(-c / 0.86)) ** 1.0, 0.004, 0.86)


def surf(T, loft, u, th, disp=None, flow=(1, 0)):
    """position, outward normal and along-body direction in model space on the +z side"""
    e = 2e-3
    p = lambda a, b: T(loft.point(np.array(a), np.array(b), disp))
    P, du, dv = p(u, th), p(u + e, th) - p(u - e, th), p(u, th + e) - p(u, th - e)
    n = unit(np.cross(du, dv)); d = loft.at(np.array(u)); c = T(np.array([(d[0] + d[2]) / 2, (d[1] + d[3]) / 2, 0.]))
    if np.dot(n, P - c) < 0: n = -n
    return P, n, unit(unit(du) * flow[0] + unit(dv) * flow[1])


def both(M, P, n, d, *a, **k):
    for s in (1, -1):
        m = np.array([1, 1, s]); tuft(M, P * m, d * m, n * m, *a, **k)
