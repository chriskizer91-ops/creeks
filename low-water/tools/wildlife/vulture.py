# Turkey vulture on the wing: dark linings, paler silvery flight feathers, fingered tips. Colours only, no skin texture.
import sys
from body import *
W = sys.argv[1]
M = Mesh(); uv = (.5, .5)
dark, pale = np.array([.028, .023, .020]), np.array([.105, .098, .092])


def fan(P, col, bone, two=True):
    """P (rows along span, 2.. columns front to back)"""
    n = gridnormals(P, False); n *= np.sign(n[..., 1].sum())
    M.grid(P, n, np.broadcast_to([.5, .5], P.shape[:2] + (2,)), bone, .15, col)


for s in (1, -1):
    z = np.array([.03, .10, .22, .36, .50, .60, .68]); le = np.array([.10, .125, .15, .165, .12, .085, .05]); te = np.array([-.20, -.235, -.235, -.215, -.18, -.165, -.13])
    c = np.array([0, .35, .55, .78, 1.0])
    X = le[:, None] * (1 - c) + te[:, None] * c; wob = np.zeros_like(X); wob[:, -1] = .010 * np.cos(np.arange(7) * np.pi)
    Y = .035 * z[:, None] * 0 + .018 * np.sin(c * np.pi)[None] + .02 * 0
    P = np.stack([X + wob, Y, np.broadcast_to(z[:, None] * s, X.shape)], -1)
    col = np.where((c > .5)[None, :, None], pale, dark) * np.ones((7, 5, 3))
    fan(P, col, np.broadcast_to(np.clip(z / .5, 0, 1)[:, None] + (1 if s > 0 else 3) * 0, X.shape) * 0 + (1 if s > 0 else 2))
    for j in range(7):  # separated outer primaries
        t = np.linspace(0, 1, 5); a = np.radians(10 + 17 * j - (4 if j == 0 else 0)); L = [.20, .245, .262, .255, .225, .185, .15][j]
        r0 = np.array([.045 - .028 * j, .004 * (6 - j) * .5, (.66 - .010 * j) * s]); d = np.array([-np.sin(a) * .75 + .10, 0, np.cos(a * .8) * s]); d /= np.linalg.norm(d); q = np.array([d[2], 0, -d[0]])
        w = .021 * np.array([1, 1.05, .95, .75, .2])
        C = r0 + d * (t * L)[:, None] + np.array([0, 1, 0]) * (.05 * t ** 2)[:, None]
        fan(np.stack([C - q * w[:, None], C + q * w[:, None]], 1), pale * .75, 1. if s > 0 else 2.)
# tail and body
t = np.linspace(-1, 1, 7); P = np.stack([np.stack([np.full(7, -.17), np.zeros(7), t * .045], -1), np.stack([np.full(7, -.30), np.zeros(7) - .004, t * .07], -1), np.stack([-.40 + .018 * t ** 2, np.zeros(7) - .006, t * .078], -1)])
fan(P, pale * .6, 0.)
tube(M, [(-.24, 0, 0), (-.16, .0, 0), (-.05, -.008, 0), (.08, -.006, 0), (.15, 0, 0), (.185, .004, 0)], [.012, .045, .072, .066, .040, .024], uv, uv, 0., kind=.15, n=10, col=dark)
tube(M, [(.18, .002, 0), (.205, .002, 0), (.235, -.002, 0), (.25, -.010, 0), (.262, -.022, 0)], [.022, .026, .020, .010, .002], uv, uv, 0., kind=.3, n=8, col=(.22, .045, .04))
M.dump(W + "/vulture", "vulture", {"pivots": [[0, 0, .03], [0, 0, -.03]]})
