"""His T-shirt and joggers. Each starts as the skin under it, is pulled smooth like cloth, and then hangs under its own weight."""
import numpy as np
from scipy.spatial import cKDTree
from human import normals

ease = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def edges_of(tris):
    e = np.sort(np.concatenate([tris[:, [0, 1]], tris[:, [1, 2]], tris[:, [2, 0]]]), 1); e = e[e[:, 0] != e[:, 1]]; u, n = np.unique(e, axis=0, return_counts=True); return u, u[n == 1]


def smooth(x, e, rounds, k=0.5, hold=None):
    n = np.zeros(len(x)); np.add.at(n, e[:, 0], 1); np.add.at(n, e[:, 1], 1)
    for _ in range(rounds):
        s = np.zeros_like(x); np.add.at(s, e[:, 0], x[e[:, 1]]); np.add.at(s, e[:, 1], x[e[:, 0]]); y = x + k * (s / n.reshape(-1, *[1] * (x.ndim - 1)) - x)
        if hold is not None: y[hold] = x[hold]
        x = y
    return x


def split(quads, *data):
    """Cuts every four-sided face into four, so folds have points to bend at."""
    n = len(data[0]); mids, extra = {}, [[] for _ in data]; out = []
    def mid(*ids):
        k = tuple(sorted(ids))
        if k not in mids:
            mids[k] = n + len(mids); [x.append(np.mean([d[i] for i in k], 0)) for x, d in zip(extra, data)]
        return mids[k]
    for q in quads:
        c = mid(*q); m = [mid(q[i], q[(i + 1) % len(q)]) for i in range(len(q))]
        out += [[q[i], m[i], c, m[i - 1]] for i in range(len(q))]
    return np.array(out), *[np.concatenate([d, np.array(x)]) for d, x in zip(data, extra)]


def tri(q): return np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])


def hang(x, tris, body, bodyN, gap, pinned, slack, steps=130, pull=0.9, stiff=0.35):
    """A small cloth simulation: threads keep their length, the body pushes back, and gravity does the rest."""
    e, _ = edges_of(tris); rest = np.linalg.norm(x[e[:, 0]] - x[e[:, 1]], axis=1) * slack[e].mean(1)
    # cloth resists bending: join the two far corners of each pair of neighbours
    side = {}; bend = []
    for t in tris:
        for i in range(3):
            k = tuple(sorted((t[i], t[(i + 1) % 3]))); o = t[(i + 2) % 3]
            if k in side: bend.append((side[k], o))
            else: side[k] = o
    bend = np.array(bend); brest = np.linalg.norm(x[bend[:, 0]] - x[bend[:, 1]], axis=1); tree = cKDTree(body); v = np.zeros_like(x); dt = 1 / 90; w = 1 - pinned
    share = np.zeros(len(x)); np.add.at(share, e.ravel(), 1); bshare = np.zeros(len(x)); np.add.at(bshare, bend.ravel(), 1)
    for s in range(steps):
        v = v * 0.97; v[:, 1] -= pull * dt; p = x + v * dt * w[:, None]
        for it in range(14):
            for E, R, S, k in ((e, rest, share, 1.6), (bend, brest, bshare, stiff)):
                d = p[E[:, 1]] - p[E[:, 0]]; L = np.linalg.norm(d, axis=1); wa, wb = w[E[:, 0]], w[E[:, 1]]; c = (k * (L - R) / np.maximum(L, 1e-9) / np.maximum(wa + wb, 1e-6))[:, None] * d
                m = np.zeros_like(p); np.add.at(m, E[:, 0], c * wa[:, None]); np.add.at(m, E[:, 1], -c * wb[:, None]); p += m / S[:, None]
        _, i = tree.query(p, k=4); inside = np.zeros_like(p); c = body[i]; nn = bodyN[i]; depth = ((p[:, None] - c) * nn).sum(2).mean(1); nm = nn.mean(1); nm /= np.linalg.norm(nm, axis=1, keepdims=True); push = np.maximum(0, gap - depth); p += nm * push[:, None]
        nv = (p - x) / dt; touching = push > 0; nv[touching] *= 0.6; sp = np.linalg.norm(nv, axis=1, keepdims=True); nv *= np.minimum(1, 1.5 / np.maximum(sp, 1e-9)); v, x = nv, p
    return x


def surface(ctx, want):
    """Points all over the skin, not only at its corners, each with the way out."""
    P, M, W = [], [], []; u = np.linspace(0, 1, 7)
    for f in ctx['faces']:
        ids = [a for a, _ in f]; c, cw = ctx['V'][ids], ctx['W2'][ids]
        if len(c) != 4 or not want(c.mean(0)): continue
        n = np.cross(c[2] - c[0], c[3] - c[1]); n = n / np.linalg.norm(n); mix = np.array([[(1 - a) * (1 - b), a * (1 - b), a * b, (1 - a) * b] for a in u for b in u])
        P.append(mix @ c); M.append(np.repeat(n[None], len(mix), 0)); W.append(mix @ cw)
    P = np.concatenate(P); return cKDTree(P), P, np.concatenate(M), np.concatenate(W)


def off(x, tree, P, M, W):
    """How far each point is off the skin, and which way is out."""
    i = tree.query(x, k=9)[1]; m = M[i].mean(1); m /= np.linalg.norm(m, axis=1, keepdims=True); return ((x - P[i[:, 0]]) * m).sum(1), m


def garment(ctx, want, gap, pin, slack, trim, pull=0.9, stiff=0.3, rounds=16):
    V, N, W = ctx['V'], ctx['N'], ctx['W']; faces = [f for f in ctx['faces'] if want(np.mean([V[a] for a, _ in f], 0), np.array([a for a, _ in f]))]
    ids = np.unique([a for f in faces for a, _ in f]); at = {a: i for i, a in enumerate(ids)}; quads = [list(dict.fromkeys(at[a] for a, _ in f)) for f in faces]
    x, n, w = V[ids], N[ids], ctx['W2'][ids]; q, base, bn, w, da = split(quads, x, n, w, ctx['downarm'][ids]); t = tri(q); e, rim = edges_of(t); g = gap(base, da)
    base, da = trim(base, da, np.unique(rim)); bn = smooth(bn, e, 8); bn /= np.linalg.norm(bn, axis=1, keepdims=True); x = base + bn * g[:, None]
    for _ in range(rounds):  # smooth over the hollows, then back out of the body
        y = smooth(x, e, 6, 0.5); edge = np.unique(rim); y[edge] = smooth(x, rim, 4, 0.5)[edge]; d = ((y - base) * bn).sum(1); x = y + bn * np.maximum(0, g - d)[:, None]
    if pull: x = hang(x, t, V[ctx['bodyids']], N[ctx['bodyids']], g * 0.8, pin(x, da), slack(x, da), pull=pull, stiff=stiff)
    return x, q, w, rim, da


def hem(x, q, w, rim, depth):
    """Turns the open edges inward, so the cloth looks as if it has a thickness."""
    t = tri(q); n = normals(x, t); quads = q.tolist(); has = {}
    for f in quads:
        for i in range(4): has[(f[i], f[(i + 1) % 4])] = True
    ids = np.unique(rim); a = {v: len(x) + i for i, v in enumerate(ids)}; b = {v: len(x) + len(ids) + i for i, v in enumerate(ids)}
    into = np.zeros_like(x); c = np.zeros(len(x))  # which way is into the cloth
    for f in quads:
        m = x[f].mean(0)
        for v in f:
            if v in a: into[v] += m - x[v]; c[v] += 1
    into = into[ids]; into /= np.linalg.norm(into, axis=1, keepdims=True)
    more = []
    for i, j in rim:
        if (i, j) not in has: i, j = j, i
        more += [[j, i, a[i], a[j]], [a[j], a[i], b[i], b[j]]]
    return np.concatenate([x, x[ids] - n[ids] * 0.003, x[ids] - n[ids] * 0.006 + into * depth]), np.array(quads + more), np.concatenate([w, w[ids], w[ids]])


def shirt(ctx):
    V, neck = ctx['V'], ctx['neck']; ctx['bodyids'] = np.unique([a for f in ctx['faces'] for a, _ in f]); hips = ctx['J']('upperleg01.L')[1]; da0 = ctx['downarm']; her = ctx['her']; end, low = 0.5 if her else 0.62, hips - (0.02 if her else 0.035)
    collar = lambda p: (p[..., 1] - (neck[1] - 0.012)) + 0.0 * p[..., 0] - 0.62 * np.clip(-(p[..., 2] - neck[2]) , -0.2, 0.2) * 1.0  # it is lower in front
    want = lambda m, a: da0[a].mean() < end and m[1] > low and collar(m) < 0 and (ctx['armw'][a].mean() > 0.4 or m[1] > low)
    def gap(p, da):
        body = np.where(collar(p) > -0.02, 0.0075, 0.010) + (0.015 if her else 0.018) * ease(p[:, 1], hips + 0.32, hips + 0.05); return np.where(da > 0.12, 0.009 + (0.006 if her else 0.013) * ease(da, 0.12, 0.6), body)
    near = cKDTree(V[ctx['bodyids']])
    def trim(p, da, rim):
        p = p.copy()
        for i in rim:
            if da[i] > 0.35: p[i] += (end - da[i]) * ((ctx['J']('lowerarm01.L') - ctx['J']('upperarm01.L')) * [np.sign(p[i][0]), 1, 1])
            elif p[i][1] < hips + 0.1: p[i][1] = low
            else:
                p[i][1] -= collar(p[i]); j = near.query(p[i])[1]; b, m = V[ctx['bodyids'][j]], ctx['N'][ctx['bodyids'][j]]; p[i] -= m * ((p[i] - b) @ m)  # it lies on his neck
        return p, da
    pin = lambda x, da: np.where(collar(x) > -0.03, 1.0, 0.0)
    slack = lambda x, da: 1.0 + 0.035 * ease(x[:, 1], neck[1] - 0.1, hips + 0.1) + 0.03 * (da > 0.2)
    x, q, w, rim, da = garment(ctx, want, gap, pin, slack, trim); uv = np.stack([np.arctan2(x[:, 0], x[:, 2]) / 6.283 + 0.5, x[:, 1] / 2], 1)
    # Cloth spans the chest instead of following it.
    t = tri(q); part = np.zeros(len(x)); area = np.linalg.norm(np.cross(x[t[:, 1]] - x[t[:, 0]], x[t[:, 2]] - x[t[:, 0]]), axis=1)
    for i in range(3): np.add.at(part, t[:, i], area)
    top = ctx['J']('upperarm01.L')[1]
    e, _ = edges_of(t); wide = (ease(x[:, 1], hips + 0.06, hips + 0.2) * ease(x[:, 1], top + 0.02, top - 0.05) * ease(w[:, [i for i, b in enumerate(ctx['NAMES']) if 'arm' in b]].sum(1), 0.45, 0.15))[:, None]; wide[np.unique(rim)] = 0; body = np.nonzero(w[:, [i for i, b in enumerate(ctx['NAMES']) if 'arm' in b]].sum(1) < 0.5)[0]
    for _ in range(3):  # and it drapes evenly: each point goes to the middle of the cloth around it, however fine the threads are there
        y = x.copy()
        for j in np.nonzero(wide[:, 0] > 0)[0]: g = np.exp(-((x[body] - x[j]) ** 2).sum(1) / 0.03 ** 2) * part[body]; y[j] = (g @ x[body]) / g.sum()
        x = x + (y - x) * wide
    # The collar is one even line, a little off the skin, and no skin comes through near it.
    skin = surface(ctx, lambda m: m[1] > top - 0.15); r = np.unique(rim); r = r[(x[r, 1] > top - 0.1) & (da[r] < 0.35)]
    for _ in range(12): x[r] = smooth(x, rim, 2, 0.5)[r]; o, m = off(x[r], *skin); x[r] += m * (0.006 - o)[:, None]
    ring = np.zeros(len(x)); ring[r] = 1; ring = (smooth(ring[:, None], e, 7, 0.5) > 0).astype(float); ring[np.unique(rim)] = 0  # the seven rows next to it spread out evenly
    for _ in range(4): x = x + (smooth(x, e, 60, 0.7, hold=ring[:, 0] == 0) - x) * ring; o, m = off(x, *skin); x = x + m * np.maximum(0, 0.007 - o)[:, None] * ring
    near_it = (ring[:, 0] > 0); near_it[r] = True; w = w.copy(); w[near_it] = skin[3][skin[0].query(x[near_it])[1]]  # it moves with the skin right under it
    x, q, w = hem(x, q, w, rim, np.where(np.isin(np.unique(rim), r), 0.005, 0.02)[:, None]); return x, tri(q), w, None


def trousers(ctx):
    V = ctx['V']; J = ctx['J']; hip, knee, ank = J('upperleg01.L')[1], J('lowerleg01.L')[1], J('foot.L')[1]; top, low = hip + 0.075, ank + 0.018; her = ctx['her']
    want = lambda m, a: ctx['armw'][a].mean() < 0.3 and low < m[1] < top
    def gap(p, da): return np.full(len(p), 0.0035) + 0.001 * ease(p[:, 1], hip, hip - 0.2) if her else 0.004 + 0.018 * ease(p[:, 1], hip - 0.05, hip - 0.24) + 0.012 * ease(p[:, 1], knee, knee - 0.18) - 0.022 * ease(p[:, 1], ank + 0.1, ank + 0.045)
    def trim(p, da, rim):
        p = p.copy(); p[rim, 1] = np.where(p[rim, 1] > hip - 0.1, top, low); return p, da
    pin = lambda x, da: np.where((x[:, 1] > hip + 0.03) | (x[:, 1] < ank + 0.045), 1.0, 0.0)
    slack = lambda x, da: 1.0 + 0.03 * ease(x[:, 1], hip, knee) * (not her) + 0.035 * (not her) * ease(x[:, 1], knee, ank)
    x, q, w, rim, da = garment(ctx, want, gap, pin, slack, trim)
    o, m = off(x, *surface(ctx, lambda c: hip - 0.05 < c[1] < hip + 0.2)); x = x + m * (np.clip(o, 0.003, 0.004) - o)[:, None] * ease(x[:, 1], hip + 0.01, hip + 0.04)[:, None]  # the waistband is snug, so it stays under the shirt
    x, q, w = hem(x, q, w, rim, 0.02); return x, tri(q), w, None
