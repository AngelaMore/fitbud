"""Makes the bodies of the coaches: public/josh.* and public/her.* hold body, clothes, bones, face shapes and skin.

    python tools/josh/build.py josh|her path/to/makehuman/data path/to/mpfb/data

The body starts from the MakeHuman base mesh, which its makers released as CC0:
  https://github.com/makehumancommunity/makehuman  (makehuman/data)
  https://github.com/makehumancommunity/mpfb2      (src/mpfb/data, for the masks of lips, nails and so on)
Needs numpy, scipy and pillow."""
import json, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from human import Human, normals
import cloth, skin, shoe

OUT = Path(__file__).resolve().parents[2] / 'public'
WHO = sys.argv[1]; HER = WHO == 'her'; h = Human(sys.argv[2]); masks = Path(sys.argv[3]) / 'textures'

# ---- Who they are: both fit, and about 28 ----
RACE = {'caucasian': 0.62, 'asian': 0.26, 'african': 0.12}
if HER:
    h.shape(sex='female', race=RACE, muscle={'average': 1}, weight={'average': 0.8, 'min': 0.2}, height=0.0, proportion=0.6, details={
        'head/head-oval': 0.5, 'chin/chin-width-decr': 0.15, 'nose/nose-width2-decr': 0.2, 'nose/nose-scale-vert-decr': 0.15, 'eyes/*-eye-scale-incr': 0.45, 'eyes/*-eye-height2-incr': 0.25, 'mouth/mouth-angles-up': 0.2, 'mouth/mouth-lowerlip-volume-incr': 0.2, 'ears/*-ear-wing-decr': 0.6, 'ears/*-ear-scale-decr': 0.35})
else:
    h.shape(sex='male', race=RACE, muscle={'average': 0.45, 'max': 0.55}, weight={'average': 1}, height=0.12, proportion=0.55, details={
        'head/head-oval': 0.35, 'head/head-square': 0.25, 'chin/chin-prominent-incr': 0.25, 'chin/chin-width-incr': 0.2, 'nose/nose-width2-decr': 0.35, 'nose/nose-width3-decr': 0.4, 'nose/nose-hump-incr': 0.15, 'nose/nose-scale-vert-decr': 0.1,
        'eyes/*-eye-scale-incr': 0.3, 'eyes/*-eye-height2-incr': 0.2, 'mouth/mouth-angles-up': 0.25, 'ears/*-ear-wing-decr': 0.5, 'ears/*-ear-scale-decr': 0.25, 'neck/neck-scale-horiz-incr': 0.15, 'torso/torso-vshape-incr': 0.35, 'eyebrows/eyebrows-trans-down': 0.1})
units = h.face_units()
ALL = np.arange(len(h.v))
FACES = {  # each is a mix of the face units
    'blink': {'LeftUpperLidClosed': 1, 'RightUpperLidClosed': 1, 'LeftLowerLidUp': 0.25, 'RightLowerLidUp': 0.25},
    'squint': {'LeftLowerLidUp': 0.8, 'RightLowerLidUp': 0.8, 'LeftCheekUp': 0.7, 'RightCheekUp': 0.7},
    'smile': {'MouthLeftPullUp': 0.6, 'MouthRightPullUp': 0.6, 'MouthLeftPullSide': 0.85, 'MouthRightPullSide': 0.85, 'NasolabialDeepener': 0.5, 'LeftCheekUp': 0.35, 'RightCheekUp': 0.35},
    'teeth': {'UpperLipUp': 0.8, 'lowerLipDown': 0.12},
    'jaw': {'JawDrop': 0.75}, 'round': {'LipsKiss': 0.8, 'JawDrop': 0.12}, 'wide': {'UpperLipStretched': 0.5, 'MouthLeftPullSide': 0.6, 'MouthRightPullSide': 0.6, 'lowerLipDown': 0.4},
    'brows': {'LeftOuterBrowUp': 0.8, 'RightOuterBrowUp': 0.8, 'LeftInnerBrowUp': 0.8, 'RightInnerBrowUp': 0.8}, 'kind': {'LeftInnerBrowUp': 1, 'RightInnerBrowUp': 1, 'LeftBrowDown': 0.15, 'RightBrowDown': 0.15}, 'effort': {'LeftBrowDown': 0.9, 'RightBrowDown': 0.9, 'NoseWrinkler': 0.35, 'LeftLowerLidUp': 0.5, 'RightLowerLidUp': 0.5}}
moved = {n: h.pose_face(units, m, ALL) - h.pose_face(units, {}, ALL) for n, m in FACES.items()}
# At rest he looks friendly, with his lips together
h.v[ALL] += h.pose_face(units, {'MouthLeftPullUp': 0.28, 'MouthRightPullUp': 0.28, 'MouthLeftPullSide': 0.12, 'MouthRightPullSide': 0.12, 'lowerLipUp': 0.3, 'LeftUpperLidClosed': 0.1, 'RightUpperLidClosed': 0.1, 'LeftCheekUp': 0.15, 'RightCheekUp': 0.15}, ALL) - h.pose_face(units, {}, ALL)

# ---- Metres, with the floor at 0 ----
body = np.unique([c[0] for f in h.groups['body'] for c in f]); floor = h.v[body, 1].min(); tall = h.v[body, 1].max() - floor; SCALE = (1.67 if HER else 1.79) / tall
real = lambda p: (np.asarray(p) - [0, floor, 0]) * SCALE
SOLE = 0.022  # his shoes lift him this much
V = real(h.v) + [0, SOLE, 0]; J = lambda b: real(h.head(b)) + [0, SOLE, 0]; JT = lambda b: real(h.tail(b)) + [0, SOLE, 0]
moved = {n: d * SCALE for n, d in moved.items()}

# ---- Bones: MakeHuman's 163, folded into the ones he moves with ----
bones, fold = [], {}
def bone(name, parent, at, takes):
    bones.append((name, parent, at)); [fold.__setitem__(t, len(bones) - 1) for t in takes]
bone('hips', None, (J('upperleg01.L') + J('upperleg01.R')) / 2, ['root', 'pelvis.L', 'pelvis.R', 'spine05'])
bone('belly', 'hips', J('spine04'), ['spine04', 'spine03']); bone('ribs', 'belly', J('spine02'), ['spine02', 'breast.L', 'breast.R']); bone('chest', 'ribs', J('spine01'), ['spine01'])
bone('neck', 'chest', J('neck01'), ['neck01', 'neck02']); bone('head', 'neck', J('head'), ['neck03', 'head'])
for s in 'LR':
    n = lambda b: f'{b}.{s}'
    bone(n('collar'), 'chest', J(n('clavicle')), [n('clavicle'), n('shoulder01')]); bone(n('arm'), n('collar'), J(n('upperarm01')), [n('upperarm01'), n('upperarm02')])
    bone(n('fore'), n('arm'), J(n('lowerarm01')), [n('lowerarm01')]); bone(n('twist'), n('fore'), J(n('lowerarm02')), [n('lowerarm02')])
    bone(n('hand'), n('twist'), J(n('wrist')), [n('wrist')] + [n(f'metacarpal{i}') for i in range(1, 5)])
    for f in range(1, 6):
        for k in range(1, 4):
            bone(n(f'f{f}{k}'), n('hand') if k == 1 else n(f'f{f}{k-1}'), J(n(f'finger{f}-{k}')), [n(f'finger{f}-{k}')])
    bone(n('thigh'), 'hips', J(n('upperleg01')), [n('upperleg01'), n('upperleg02')]); bone(n('shin'), n('thigh'), J(n('lowerleg01')), [n('lowerleg01'), n('lowerleg02')])
    bone(n('foot'), n('shin'), J(n('foot')), [n('foot')]); bone(n('toes'), n('foot'), J(n('toe1-1')) * [0, 1, 1] + J(n('toe3-1')) * [1, 0, 0], [n(f'toe{i}-{k}') for i in range(1, 6) for k in range(1, 4)])
NAMES = [b[0] for b in bones]; W = np.zeros((len(V), len(bones)))
for b, ws in h.weights.items():
    k = b
    while k not in fold:
        k = h.skel['bones'][k]['parent']  # the small bones of the face belong to his head
    for i, w in ws:
        W[i, fold[k]] += w
W[W.sum(1) < 1e-6, NAMES.index('head')] = 1; W /= W.sum(1, keepdims=True)

# ---- Pieces ----
parts = {}
def piece(name, v, tris, w, uv=None, color=None, shapes=None, n=None):
    parts[name] = dict(v=v, t=tris, w=w, uv=uv, c=color, s=shapes or {}, n=normals(v, tris) if n is None else n)
def cut(faces, want_uv=False):
    """The faces of a group with only the points they use. Points are split where the picture is split."""
    seen, vi, ti, tris = {}, [], [], []
    for f in faces:
        q = []
        for a, t in f:
            key = (a, t) if want_uv else a
            if key not in seen:
                seen[key] = len(vi); vi.append(a); ti.append(t)
            q.append(seen[key])
        tris += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] if len(q) == 4 and q[2] != q[3] else [q[:3]]
    return np.array(vi), np.array(ti), np.array(tris)
bodyN = np.zeros_like(V); vi, _, tr = cut(h.groups['body']); bodyN[vi] = normals(V[vi], tr)

arm = {s: (J(f'upperarm01.{s}'), J(f'lowerarm01.{s}')) for s in 'LR'}
def along(p, a, b):
    d = b - a; return (p - a) @ d / (d @ d)
armw = np.maximum(W[:, [i for i, n in enumerate(NAMES) if n[-2:] == '.L' and n[:3] in ('arm', 'for', 'twi', 'han') or n[0] == 'f' and n[1].isdigit() and n.endswith('.L')]].sum(1), W[:, [i for i, n in enumerate(NAMES) if n[-2:] == '.R' and n[:3] in ('arm', 'for', 'twi', 'han') or n[0] == 'f' and n[1].isdigit() and n.endswith('.R')]].sum(1))
downarm = np.where(V[:, 0] > 0, along(V, *arm['L']), along(V, *arm['R'])); downarm = np.where(armw > 0.5, downarm, np.minimum(downarm, 0.3))
neck, headj = J('neck01'), J('head')
vi, _, tr = cut(h.groups['body']); W2 = W.copy(); W2[vi] = cloth.smooth(W[vi], cloth.edges_of(tr)[0], 5, 0.5)  # clothes bend more softly than skin, and all of them alike, so that one never shows through another
ctx = dict(V=V, N=bodyN, W=W, W2=W2, NAMES=NAMES, J=J, JT=JT, downarm=downarm, armw=armw, faces=h.groups['body'], cut=cut, neck=neck, headj=headj, her=HER)

collar = lambda m: m[1] - (neck[1] - 0.012) - 0.62 * np.clip(neck[2] - m[2], -0.2, 0.2)  # above 0 is outside his shirt
headf = [f for f in h.groups['body'] if collar(np.mean([V[a] for a, _ in f], 0)) > -0.035 and np.mean([V[a][1] for a, _ in f]) > neck[1] - (0.13 if HER else 0.075) and np.mean([armw[a] for a, _ in f]) < 0.6 and abs(np.mean([V[a][0] for a, _ in f])) < (0.2 if HER else 0.15)]
vi, ti, tris = cut(headf, True); uv = skin.unwrap(h.vt[ti]); uv[(h.vt[ti][:, 0] < 0.64) | (h.vt[ti][:, 1] > 0.83)] = skin.PLAIN  # the base of the neck has no place in the picture, so it takes plain skin
under = cloth.ease(collar(V[vi].T), 0.05, 0.02)[:, None]; piece('head', V[vi], tris, W[vi] + (W2[vi] - W[vi]) * under, uv,  # skin by the collar moves as the cloth does
      None, {n: d[vi] for n, d in moved.items()}, bodyN[vi])
sock = [f for f in h.groups['body'] if J('foot.L')[1] + 0.012 < np.mean([V[a][1] for a, _ in f]) < J('foot.L')[1] + 0.09]
handf = [f for f in h.groups['body'] if np.mean([downarm[a] for a, _ in f]) > 0.38]
vi, ti, tris = cut(handf + sock, True); piece('hands', V[vi], tris, W[vi], None, skin.arms(V[vi], bodyN[vi], h.vt[ti], masks, ctx), None, bodyN[vi])
for name, groups in {'teeth': ['helper-upper-teeth'], 'tongue': ['helper-tongue'], 'lashes': [g for g in h.groups if 'eyelashes-2' in g]}.items():
    vi, ti, tris = cut([f for g in groups for f in h.groups[g]]); at = V[vi] * 1.0
    if name != 'lashes': at = (at - [0, 0, at[:, 2].max()]) * [0.93, 1, 1] + [0, 0, at[:, 2].max() - (0.0045 if name == 'teeth' else 0.010)]  # far enough back that a wide smile never touches them
    piece(name, at, tris, W[vi], None, None, {n: d[vi] for n, d in moved.items() if abs(d[vi]).max() > 1e-4})
eye = {}
for s, g in (('L', 'helper-l-eye'), ('R', 'helper-r-eye')):
    p = V[np.unique([c[0] for f in h.groups[g] for c in f])]; eye[s] = [*((p.min(0) + p.max(0)) / 2), float((p.max(0) - p.min(0))[1] / 2)]
for name, f in {'shirt': cloth.shirt, 'trousers': cloth.trousers}.items():
    v, t, w, uv = f(ctx); piece(name, v, t, w, uv)
for name, (v, t, w, c) in shoe.pair(ctx).items():
    piece(name, v, t, w, None, c)
skin.paint(parts['head'], ctx, h, masks, eye, OUT / f'{WHO}-skin.webp', OUT / f'{WHO}-bumps.webp')

# ---- Write it down small: 16-bit points, 8-bit everything else ----
blob, head = bytearray(), {'her': HER, 'bones': [[n, p, [round(float(x), 5) for x in a]] for n, p, a in bones], 'eyes': eye, 'marks': skin.marks(h, V, J, JT), 'parts': {}}
def put(a):
    while len(blob) % 4:
        blob.append(0)
    at = len(blob); blob.extend(a.tobytes()); return at
for name, p in parts.items():
    v, t = p['v'], p['t'].astype(np.uint16); assert len(v) < 65536
    top = np.argsort(-p['w'], 1)[:, :4]; ww = np.take_along_axis(p['w'], top, 1); ww /= ww.sum(1, keepdims=True); q = np.round(ww * 255).astype(int); q[:, 0] += 255 - q.sum(1)
    d = {'n': len(v), 'i': len(t) * 3, 'index': put(t), 'position': put(np.round(v / 2 * 32767).astype(np.int16)), 'normal': put(np.round(p['n'] * 127).astype(np.int8)), 'bone': put(top.astype(np.uint8)), 'weight': put(q.astype(np.uint8))}
    if p['uv'] is not None: d['uv'] = put(np.round(np.clip(p['uv'], 0, 1) * 65535).astype(np.uint16))
    if p['c'] is not None: d['color'] = put(np.round(np.clip(p['c'], 0, 1) * 255).astype(np.uint8))
    if p['s']:
        d['shapes'] = {}
        for n, m in p['s'].items():
            use = np.nonzero(np.abs(m).max(1) > 1e-4)[0]; big = float(np.abs(m).max()) or 1
            if len(use): d['shapes'][n] = {'n': len(use), 'size': round(big, 6), 'which': put(use.astype(np.uint16)), 'move': put(np.round(m[use] / big * 127).astype(np.int8))}
    head['parts'][name] = d; print(name, len(v), 'points', len(t), 'triangles')
while len(blob) % 4: blob.append(0)
js = json.dumps(head, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
(OUT / f'{WHO}.bin').write_bytes(b'JOSH' + struct.pack('<I', len(js)) + js + blob); print(WHO, (OUT / f'{WHO}.bin').stat().st_size // 1024, 'KB')
print({n: [round(float(x), 3) for x in a] for n, p, a in bones if n[0] != 'f' or not n[1].isdigit()})
