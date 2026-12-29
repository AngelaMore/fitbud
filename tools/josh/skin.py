"""The colours of his skin. Nothing here is a photo of a person: it is all painted from where each point is on his head."""
import numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import gaussian_filter, distance_transform_edt

SIZE = 1024
PLAIN = np.array([0.012, 0.012])  # a corner of the picture that is only skin
def srgb(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
BASE, WARM, DARK, LIP, HAIR = srgb('#b97c56'), srgb('#b0603f'), srgb('#7d4a30'), srgb('#9c5748'), srgb('#1d1512')
ease = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
bump = lambda x, m, s: np.exp(-((x - m) / s) ** 2)


# The head's part of the MakeHuman layout, with the face made larger and the back of the head smaller.
def spread(x, mid, wide): f = lambda t: np.arctan((t - mid) / wide); return (f(x) - f(0)) / (f(1) - f(0))
def unwrap(vt):
    u, v = (vt[:, 0] - 0.64) / 0.36, (vt[:, 1] - 0.145) / 0.68; return np.clip(np.stack([spread(v, 0.5, 0.2), 1 - spread(u, 0.60, 0.26)], 1), 0, 1)


def raster(uv, tris, data, size=SIZE):
    """Fills each triangle of the layout with its points' values."""
    out = np.zeros((size, size, data.shape[1])); hit = np.zeros((size, size), bool); p = uv * [size, size]; p[:, 1] = size - p[:, 1]
    for t in tris:
        a, b, c = p[t]; lo = np.maximum(np.floor(p[t].min(0)).astype(int) - 1, 0); hi = np.minimum(np.ceil(p[t].max(0)).astype(int) + 1, size); d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9 or (hi <= lo).any(): continue
        X, Y = np.meshgrid(np.arange(lo[0], hi[0]) + 0.5, np.arange(lo[1], hi[1]) + 0.5); w1 = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / d; w2 = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / d; w0 = 1 - w1 - w2
        m = (w0 > -1e-3) & (w1 > -1e-3) & (w2 > -1e-3)
        if m.any(): out[lo[1]:hi[1], lo[0]:hi[0]][m] = np.stack([w0[m], w1[m], w2[m]], 1) @ data[t]; hit[lo[1]:hi[1], lo[0]:hi[0]] |= m
    i = distance_transform_edt(~hit, return_distances=False, return_indices=True); return out[i[0], i[1]], hit


def mask(path, vt):
    im = np.asarray(Image.open(path).convert('L'), float) / 255; s = im.shape[0] - 1; x, y = np.clip(vt[..., 0], 0, 1) * s, (1 - np.clip(vt[..., 1], 0, 1)) * s; i, j = np.floor(y).astype(int), np.floor(x).astype(int); fy, fx = y - i, x - j; i1, j1 = np.minimum(i + 1, s), np.minimum(j + 1, s)
    return im[i, j] * (1 - fy) * (1 - fx) + im[i, j1] * (1 - fy) * fx + im[i1, j] * fy * (1 - fx) + im[i1, j1] * fy * fx


def noise(p, seed, octaves=3):
    """Smooth noise in space, so it has no seams."""
    r = np.random.default_rng(seed); total, amp = np.zeros(p.shape[:-1]), 1.0
    for o in range(octaves):
        T = r.random((32, 32, 32)); q = p * 2 ** o + r.random(3) * 32; i = np.floor(q).astype(int); f = q - i; f = f * f * (3 - 2 * f); s = 0
        for dx in (0, 1):
            for dy in (0, 1):
                for dz in (0, 1):
                    s = s + T[(i[..., 0] + dx) % 32, (i[..., 1] + dy) % 32, (i[..., 2] + dz) % 32] * (f[..., 0] if dx else 1 - f[..., 0]) * (f[..., 1] if dy else 1 - f[..., 1]) * (f[..., 2] if dz else 1 - f[..., 2])
        total += amp * (s - 0.5); amp *= 0.5
    return total


def marks(h, V, J, JT):
    f = lambda p: [round(float(x), 5) for x in p]
    return {'mouth': f(V[h.skel['joints'].get('oris05____tail', [0])].mean(0)), 'chin': f(JT('jaw')), 'top': f(V[np.argmax(np.where(np.arange(len(V)) < 13380, V[:, 1], 0))]), 'brow': f((JT('oculi01.L') + JT('oculi01.R')) / 2)}


def arms(v, n, vt, masks, ctx):
    nail = mask(masks / 'mpfb_fingernails.jpg', vt); m = noise(v * 40, 3); c = BASE * (1 + 0.10 * m[:, None]); hand = ease(ctx['W'][:, 0] * 0 + 0, 0, 1) if False else 0
    c = c * (1 - 0.0) ; tip = np.zeros(len(v)); c = c + (srgb('#d9a183') - c) * (0.75 * nail)[:, None]; c[v[:, 1] < 0.4] = 0.93; return c  # and white socks


def paint(part, ctx, h, masks, eye, colour_file, bump_file):
    uv, t = part['uv'], part['t']; keep = part['v']; vt = None
    d, hit = raster(uv, t, np.concatenate([keep, part['n']], 1)); p, n = d[..., :3], d[..., 3:]; n /= np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-9)
    L, R = np.array(eye['L'][:3]), np.array(eye['R'][:3]); ey = L[1]; ex = L[0]; rad = eye['L'][3]; X, Y, Z = abs(p[..., 0]), p[..., 1], p[..., 2]; mk = marks(h, ctx['V'], ctx['J'], ctx['JT']); mouth, chin = np.array(mk['mouth']), np.array(mk['chin']); fz = ease(n[..., 2], -0.1, 0.6)
    # the layout of the masks is the MakeHuman one: undo unwrap()
    H, Wd = np.mgrid[0:SIZE, 0:SIZE]; a, b = (Wd + 0.5) / SIZE, (H + 0.5) / SIZE; un = lambda y, mid, wide: mid + wide * np.tan(y * (np.arctan((1 - mid) / wide) - np.arctan(-mid / wide)) + np.arctan(-mid / wide)); vt = np.stack([un(b, 0.60, 0.26) * 0.36 + 0.64, un(a, 0.5, 0.2) * 0.68 + 0.145], 2)
    lips = mask(masks / 'mpfb_lips.jpg', vt); lids = mask(masks / 'mpfb_eyelids.jpg', vt); lips = gaussian_filter(lips, 1.5)
    big, mid_, fine = noise(p * 22, 1), noise(p * 90, 2), noise(p * 700, 4, 2); c = np.tile(BASE, (SIZE, SIZE, 1)) * (1 + 0.07 * big + 0.05 * mid_ + 0.05 * fine)[..., None]
    lay = lambda c, col, k: c + (col - c) * np.clip(k, 0, 1)[..., None]
    nose = np.array([0, (ey + mouth[1]) / 2 - 0.012, mouth[2] + 0.02]); dist = lambda q, s: np.exp(-(((X - q[0]) / s[0]) ** 2 + ((Y - q[1]) / s[1]) ** 2)) * fz
    c = lay(c, WARM, 0.42 * dist([0.043, ey - 0.045], [0.026, 0.022]) + 0.35 * dist([0, nose[1]], [0.02, 0.016]) + 0.25 * dist([0.0, chin[1] + 0.012], [0.022, 0.014])); c = lay(c, WARM, 0.35 * ease(X, 0.07, 0.085) * bump(Y, ey - 0.02, 0.04))
    c = lay(c, c * [1.10, 1.09, 1.07], 0.9 * dist([0, ey + 0.055], [0.05, 0.022])); under = dist([ex, ey - 0.016], [0.019, 0.007]); c = lay(c, DARK, 0.38 * under); c = lay(c, DARK, 0.5 * lids + 0.22 * dist([ex, ey + 0.004], [0.024, 0.012]))
    # beard: short stubble along the jaw, round the mouth and on the lip
    side_ = 0; jaw = ease(Y, ey - 0.050, ey - 0.075) * ease(Y, chin[1] - 0.045, chin[1] - 0.012); line = np.interp(X, [0, 0.02, 0.035, 0.05, 0.062, 0.075], [mouth[1] - 0.014, mouth[1] - 0.013, mouth[1] - 0.006, mouth[1] - 0.002, mouth[1] + 0.012, mouth[1] + 0.05]); beard = ease(Y, line + 0.010, line - 0.012) * ease(Y - 0.42 * (chin[2] - Z), chin[1] - 0.030, chin[1] - 0.004) * ease(Z, mouth[2] - 0.108, mouth[2] - 0.085)
    tache = bump(Y, mouth[1] + 0.0145, 0.0062) * ease(X, 0.034, 0.024) * fz * 0.95; joinm = bump(X, 0.031, 0.006) * ease(Y, mouth[1] + 0.016, mouth[1] + 0.006) * ease(Y, mouth[1] - 0.03, mouth[1] - 0.01) * fz * 0.9; soul = bump(X, 0, 0.008) * bump(Y, mouth[1] - 0.019, 0.006) * fz * 0.7
    her = ctx['her']
    beard = np.clip(np.maximum.reduce([beard, tache, joinm, soul]) * (1 - lips * 1.3), 0, 1); beard = gaussian_filter(beard, 3) * (not her); hairs = ease(noise(p * [1500, 520, 1500], 7, 2), -0.15, 0.25); c = lay(c, HAIR * 1.25, beard * (0.30 + 0.40 * hairs))
    c = lay(c, (srgb('#a94f4c') if her else LIP) * (1 + 0.12 * noise(p * [900, 200, 900], 9, 2))[..., None], (0.85 if her else 0.78) * lips); c = lay(c, DARK * 0.55, lips * bump(Y, mouth[1], 0.0016) * 0.0)
    # eyebrows: hairs that lie outwards
    bx = np.clip((X - ex * 0.42) / (ex * 1.62 - ex * 0.42), 0, 1); by = ey + 0.0178 + 0.0052 * np.sin(np.clip(bx, 0, 1) * np.pi * 0.68) - 0.0035 * ease(bx, 0.7, 1); wide = (0.0034 if ctx['her'] else 0.0050) * (1 - 0.6 * bx ** 1.6) * ease(X, ex * 0.36, ex * 0.62); strand = noise(np.stack([(X * 0.55 - Y * 0.9) * 1500, (X + Y * 0.4) * 260, Z * 0], 2), 11, 2)
    brow = ease(np.abs(Y - by), wide + 0.0022, wide * 0.35) * ease(X, ex * 0.34, ex * 0.5) * ease(X, ex * 1.72, ex * 1.5) * fz; c = lay(c, HAIR, np.clip(brow * (0.86 + 0.5 * strand), 0, 0.95))
    # where hair grows on his head: the skin there is already dark, so no gap shows
    grow = scalp(p, ey, L, ctx); c = lay(c, HAIR * 1.1, grow * (0.78 + 0.25 * hairs)); c = lay(c, DARK * 0.35, 0.8 * ease(n[..., 1] * 0 + (mk['mouth'][2] - Z), 0.028, 0.04) * lips)
    c[-26:, :26] = BASE * 0.985
    im = Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)); im.save(colour_file, quality=84, method=6)
    pores = noise(p * 1500, 21, 2) * 0.55 + noise(p * 420, 22, 2) * 0.35; bumps = 0.5 + 0.30 * pores * (0.6 + 0.4 * fz) + 0.10 * (beard * (hairs - 0.5)) + 0.25 * brow * (strand + 0.3) + 0.12 * lips * noise(p * [1100, 160, 1100], 23, 2)
    bumps[-26:, :26] = 0.5
    Image.fromarray((np.clip(bumps, 0, 1) * 255).astype(np.uint8)).resize((SIZE, SIZE)).save(bump_file, quality=70, method=6)


HERS = [0.070, 0.068, 0.062, 0.048, 0.026, 0.004, 0.000, 0.018, 0.006, -0.036, -0.058, -0.064]
def scalp(p, ey, eye, ctx):
    """1 where hair grows. The hairline runs over the forehead, down in front of the ear and round the neck."""
    X, Y, Z = abs(p[..., 0]), p[..., 1], p[..., 2]; k = ctx['V'][:, 1].max() / 1.812; back = eye[2] - Z  # how far behind the eyes
    line = np.interp(back, [-0.05, -0.015, 0.0, 0.018, 0.034, 0.052, 0.068, 0.078, 0.10, 0.125, 0.16, 0.2], [0.074, 0.072, 0.066, 0.052, 0.030, -0.012, -0.016, 0.020, 0.008, -0.034, -0.052, -0.056] if not ctx['her'] else HERS) - 0.006 * np.cos(X * 60) * (back < 0.02)
    return ease(Y - ey - line, -0.004, 0.006)
