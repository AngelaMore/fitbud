"""Reads the MakeHuman base body (CC0) and shapes it into Josh. See build.py."""
import json, math
from pathlib import Path
import numpy as np


def read_obj(path):
    v, vt, groups, g = [], [], {}, None
    for line in open(path):
        p = line.split()
        if not p:
            continue
        if p[0] == 'v':
            v.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt':
            vt.append([float(x) for x in p[1:3]])
        elif p[0] == 'g':
            g = groups.setdefault(p[1], [])
        elif p[0] == 'f':
            f = [[int(i) - 1 if i else -1 for i in (c.split('/') + [''])[:2]] for c in p[1:]]
            (g if g is not None else groups.setdefault('all', [])).append(f)
    return np.array(v), np.array(vt), groups


class Human:
    def __init__(self, data):
        self.data = Path(data)
        self.v, self.vt, self.groups = read_obj(self.data / '3dobjs/base.obj')
        self.skel = json.load(open(self.data / 'rigs/default.mhskel'))
        self.weights = json.load(open(self.data / 'rigs/default_weights.mhw'))['weights']

    def target(self, name, k=1.0):
        for line in open(self.data / 'targets' / (name + '.target')):
            if line.startswith('#') or not line.strip():
                continue
            i, x, y, z = line.split()
            self.v[int(i)] += k * np.array([float(x), float(y), float(z)])

    def shape(self, sex, race, muscle, weight, height, proportion, details):
        for r, k in race.items():
            self.target(f'macrodetails/{r}-{sex}-young', k)
        for m, a in muscle.items():
            for w, b in weight.items():
                n = f'{sex}-young-{m}muscle-{w}weight'
                self.target(f'macrodetails/universal-{n}', a * b)
                self.target(f'macrodetails/height/{n}-maxheight', a * b * height)
                self.target(f'macrodetails/proportions/{n}-idealproportions', a * b * proportion)
        for d, k in details.items():
            if '/*-' in d:
                for s in 'lr':
                    self.target(d.replace('*', s), k)
            else:
                self.target(d, k)

    def joint(self, name):
        return self.v[self.skel['joints'][name]].mean(0)

    def head(self, bone):
        return self.joint(self.skel['bones'][bone]['head'])

    def tail(self, bone):
        return self.joint(self.skel['bones'][bone]['tail'])

    # ---- Faces: MakeHuman ships them as small turns of the bones of the face ----
    def face_units(self):
        lines = open(self.data / 'poseunits/face-poseunits.bvh').read().split('\n')
        names, order, i = [], [], 0
        while not lines[i].startswith('MOTION'):
            p = lines[i].split()
            if p and p[0] in ('ROOT', 'JOINT'):
                names.append(p[1])
            if p and p[0] == 'CHANNELS':
                order.append(p[2:])
            i += 1
        frames = [[float(x) for x in l.split()] for l in lines[i + 3:] if l.strip()]
        units = json.load(open(self.data / 'poseunits/face-poseunits.json'))['framemapping']
        out = {}
        for u, fr in zip(units, frames):
            at, rot = 0, {}
            for n, ch in zip(names, order):
                R = np.eye(3)
                for c, val in zip(ch, fr[at:at + len(ch)]):
                    if c.endswith('rotation'):
                        R = R @ rotation({'X': (1, 0, 0), 'Y': (0, 0, -1), 'Z': (0, 1, 0)}[c[0]], math.radians(val))
                at += len(ch)
                if abs(R - np.eye(3)).max() > 1e-4:
                    rot[n] = R
            out[u] = rot
        return out

    def pose_face(self, units, mix, verts):
        """Where the points land when several face units are used together."""
        turn = {}
        for u, k in mix.items():
            for b, R in units[u].items():
                turn[b] = power(R, k) @ turn.get(b, np.eye(3))
        world, bones = {}, self.skel['bones']

        def get(b):
            if b is None:
                return np.eye(4)
            if b not in world:
                h, M = self.head(b), np.eye(4)
                R = turn.get(b, np.eye(3))
                M[:3, :3], M[:3, 3] = R, h - R @ h
                world[b] = get(bones[b]['parent']) @ M
            return world[b]
        out, total = np.zeros((len(self.v), 3)), np.zeros(len(self.v))
        for b, ws in self.weights.items():
            if not ws:
                continue
            i = np.array([w[0] for w in ws]); k = np.array([w[1] for w in ws]); M = get(b)
            np.add.at(out, i, k[:, None] * (self.v[i] @ M[:3, :3].T + M[:3, 3])); np.add.at(total, i, k)
        ok = total > 1e-6
        out[ok] /= total[ok, None]; out[~ok] = self.v[~ok]
        return out[verts]


def rotation(axis, a):
    x, y, z = np.array(axis, float) / np.linalg.norm(axis); c, s = math.cos(a), math.sin(a); t = 1 - c
    return np.array([[t*x*x+c, t*x*y-s*z, t*x*z+s*y], [t*x*y+s*z, t*y*y+c, t*y*z-s*x], [t*x*z-s*y, t*y*z+s*x, t*z*z+c]])


def power(R, k):
    a = math.acos(max(-1, min(1, (np.trace(R) - 1) / 2)))
    if a < 1e-6:
        return np.eye(3)
    return rotation([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]], a * k)


def normals(v, tris):
    n = np.zeros_like(v); f = np.cross(v[tris[:, 1]] - v[tris[:, 0]], v[tris[:, 2]] - v[tris[:, 0]])
    for i in range(3):
        np.add.at(n, tris[:, i], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
