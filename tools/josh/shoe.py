"""His trainers: a last (the shape of a foot) wrapped in an upper, on a thick sole."""
import numpy as np
from human import normals


def loft(rings, close=(True, True)):
    n = rings.shape[1]; v = rings.reshape(-1, 3); q = []
    for i in range(len(rings) - 1):
        for j in range(n):
            k = (j + 1) % n; a, b, c, d = i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j; q += [[a, b, c], [a, c, d]]
    for end, on in ((0, close[0]), (len(rings) - 1, close[1])):
        if on:
            v = np.concatenate([v, rings[end].mean(0)[None]]); m = len(v) - 1
            q += [[m, end * n + (j + 1) % n, end * n + j] if end == 0 else [m, end * n + j, end * n + (j + 1) % n] for j in range(n)]
    return v, np.array(q)


def pair(ctx):
    J = ctx['J']; V = ctx['V']; out = {}; W = len(ctx['NAMES'])
    upper, sole = [[], [], [], []], [[], [], [], []]
    for s, sg in (('L', 1), ('R', -1)):
        ank, toe = J(f'foot.{s}'), J(f'toes.{s}' if False else f'toe3-1.{s}'); ids = [i for i in ctx['bodyids'] if V[i][0] * sg > 0 and V[i][1] < ank[1] + 0.02]; P = V[ids]
        fwd = J(f'toe3-1.{s}') - ank; fwd[1] = 0; fwd /= np.linalg.norm(fwd); side = np.array([fwd[2], 0, -fwd[0]]) * sg  # side points outwards
        z = P @ fwd; z0, z1 = z.min() - 0.012, z.max() + 0.016; mid = lambda q: 0.0
        def at(t, u, y):  # t from heel to toe, u from inside to outside
            c = z0 + (z1 - z0) * t; base = ank - fwd * (ank @ fwd) ; base = base * [1, 0, 1]; bend = -0.012 * np.clip((t - 0.45) / 0.55, 0, 1) ** 2; return base + fwd * c + side * (u + bend) + np.array([0, y, 0])
        T = np.linspace(0, 1, 26); knots = [0, 0.04, 0.12, 0.3, 0.5, 0.68, 0.82, 0.92, 0.97, 1]
        half = np.interp(T, knots, [0.004, 0.022, 0.033, 0.035, 0.037, 0.046, 0.046, 0.036, 0.023, 0.004]); high = np.interp(T, knots, [0.052, 0.086, 0.098, 0.104, 0.096, 0.073, 0.058, 0.047, 0.040, 0.026])
        for k in range(2): half[1:-1] = (half[:-2] + 2 * half[1:-1] + half[2:]) / 4; high[1:-1] = (high[:-2] + 2 * high[1:-1] + high[2:]) / 4
        n = 28; rings = []
        for t, a, b in zip(T, half, high):
            r = []
            for j in range(n):
                th = 2 * np.pi * j / n; cx, sy = np.cos(th), np.sin(th); p = 0.72 if sy > 0 else 0.35
                u = np.sign(cx) * abs(cx) ** p * a * (1 - 0.28 * max(sy, 0) ** 1.5); y = 0.018 + (b - 0.018) * max(sy, 0) ** 0.8 + 0.004 * min(sy, 0); r.append(at(t, u * 1.0, y))
            rings.append(r)
        v, t = loft(np.array(rings)); 
        if sg < 0: t = t[:, ::-1]
        add(upper, v, t, ctx, s, ank, fwd, toe)
        # collar round the ankle, and laces
        ring = [];  A = ank + [0, 0, 0]
        for y, r0, r1 in ((0.06, 0.030, 0.046), (0.085, 0.032, 0.047), (0.104, 0.0345, 0.048), (0.113, 0.0335, 0.0465), (0.114, 0.029, 0.041), (0.10, 0.026, 0.037)):
            ring.append([A * [1, 0, 1] + side * np.cos(a) * r0 + fwd * (np.sin(a) * r1 - 0.004) + np.array([0, y - 0.012 * np.cos(2 * a) * (y > 0.09) + 0.006 * np.sin(a) * (y > 0.09), 0]) for a in np.arange(24) * 2 * np.pi / 24])
        v, t = loft(np.array(ring), (False, False)); add(upper, v, t if sg > 0 else t[:, ::-1], ctx, s, ank, fwd, toe)
        for i in range(5):
            tt = 0.44 + i * 0.062; b = np.interp(tt, T, high); a = np.interp(tt, T, half) * 0.62; rr = []
            for u in np.linspace(-1, 1, 9):
                c = at(tt, u * a, 0.018 + (b - 0.018) * (1 - abs(u * 0.62) ** 2.4) ** 0.62 + 0.0028)
                rr.append([c + fwd * np.cos(q) * 0.0034 + np.array([0, np.sin(q) * 0.0026, 0]) for q in np.arange(6) * np.pi / 3])
            v, t = loft(np.array(rr)); add(sole, v, t if sg > 0 else t[:, ::-1], ctx, s, ank, fwd, toe, (1, 1, 1))
        # the sole
        m = 44; prof = [(0.0, 0.9), (0.0, 0.985), (0.004, 1.03), (0.012, 1.045), (0.021, 1.03), (0.027, 0.985), (0.027, 0.8)]; ts = []
        for j in range(m):
            th = 2 * np.pi * j / m; ts.append((0.5 - 0.5 * np.cos(th), 1 if th < np.pi else -1))
        rr = []
        for y, g in prof:
            r = []
            for t0, o in ts: r.append(at(0.5 + (t0 - 0.5) * (1 + (g - 1) * 0.35), o * np.interp(t0, T, half) * g + (0.004 * o * (g - 0.9)), y + 0.010 * max(0, t0 - 0.72) ** 1.2 * 2.2 + 0.006 * max(0, 0.25 - t0)))
            rr.append(r)
        v, t = loft(np.array(rr)); add(sole, v, t if sg > 0 else t[:, ::-1], ctx, s, ank, fwd, toe, None)
    for n, p in (('shoes', upper), ('soles', sole)):
        out[n] = (np.concatenate(p[0]), np.concatenate(p[1]), np.concatenate(p[2]), np.concatenate(p[3]))
    return out


def add(to, v, t, ctx, s, ank, fwd, toe, color=(1, 1, 1)):
    off = sum(len(x) for x in to[0]); w = np.zeros((len(v), len(ctx['NAMES']))); k = np.clip(((v - toe) @ fwd + 0.012) / 0.03, 0, 1); w[:, ctx['NAMES'].index(f'toes.{s}')] = k; w[:, ctx['NAMES'].index(f'foot.{s}')] = 1 - k
    # soles are blue at the bottom and white above
    c = np.where(v[:, 1:2] < 0.0115, [[0.12, 0.49, 1.0]], [[1.0, 1.0, 1.0]]) if color is None else np.tile(color, (len(v), 1)); to[0].append(v); to[1].append(np.asarray(t) + off); to[2].append(w); to[3].append(c)
