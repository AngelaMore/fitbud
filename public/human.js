// Josh's body: a human mesh on a skeleton, made by tools/josh/build.py. body3d.js decides where his joints go; this file puts skin, clothes and hair there.
import * as T from './vendor/three.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), cross = (a, b) => new T.Vector3().crossVectors(a, b), smooth = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const picture = (src, color) => new Promise((ok, no) => new T.TextureLoader().load(src, t => { if (color) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; ok(t); }, undefined, no));
const SIDES = ['R', 'L']; // his right is on the left of the picture when he faces you: x is below 0

async function read(url) {
  const res = await fetch(url); if (!res.ok) throw new Error('No body: ' + res.status); const buf = await res.arrayBuffer(), long = new DataView(buf).getUint32(4, true), info = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, long))), at = 8 + long;
  for (const p of Object.values(info.parts)) {
    const get = (A, o, n) => new A(buf, at + o, n); p.index = get(Uint16Array, p.index, p.i); p.position = Float32Array.from(get(Int16Array, p.position, p.n * 3), v => v / 32767 * 2); p.normal = Float32Array.from(get(Int8Array, p.normal, p.n * 3), v => v / 127);
    p.bone = get(Uint8Array, p.bone, p.n * 4); p.weight = Float32Array.from(get(Uint8Array, p.weight, p.n * 4), v => v / 255); if (p.uv !== undefined) p.uv = Float32Array.from(get(Uint16Array, p.uv, p.n * 2), v => v / 65535); if (p.color !== undefined) p.color = Float32Array.from(get(Uint8Array, p.color, p.n * 3), v => (v / 255) ** 2.2);
    for (const s of Object.values(p.shapes || {})) { const which = get(Uint16Array, s.which, s.n), move = get(Int8Array, s.move, s.n * 3), all = new Float32Array(p.n * 3); which.forEach((v, i) => { for (let k = 0; k < 3; k++) all[v * 3 + k] = move[i * 3 + k] / 127 * s.size; }); s.all = all; }
  }
  return info;
}

// Where each muscle shows on the clothes and skin of the resting body. x is how far from the middle.
const spot = (p, c, r) => Math.exp(-(((p.x - c[0]) / r[0]) ** 2 + ((p.y - c[1]) / r[1]) ** 2 + ((p.z - c[2]) / r[2]) ** 2));
export async function loadHuman(who = 'josh') {
  const [info, skinMap, bumpMap, eyeMap] = await Promise.all([read(`/${who}.bin`), picture(`/${who}-skin.webp`, true), picture(`/${who}-bumps.webp`), picture('/josh-eye.webp', true)]);
  const root = new T.Group(), id = {}, rest = info.bones.map(([n, , p], i) => { id[n] = i; return V(...p); }), parent = info.bones.map(b => b[1] === null ? -1 : id[b[1]]), at = n => rest[id[n]];
  const bones = info.bones.map(() => { const b = new T.Bone(); root.add(b); return b; }), her = info.her, skeleton = new T.Skeleton(bones, rest.map(p => new T.Matrix4().makeTranslation(-p.x, -p.y, -p.z)));

  const lit = { value: new T.Color('#4aa6ff') }, power = { value: 1 }, dim = { value: 0 }, glows = [];
  // Light passes a little way into skin, so the edge of a shadow on it is warm. Muscles at work glow through the clothes.
  const living = (m, skin) => { m.onBeforeCompile = s => {
    s.uniforms.glowColor = lit; s.uniforms.power = power; s.uniforms.dim = dim; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow; uniform vec3 glowColor; uniform float power, dim;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if ${skin ? 1 : 0} && NUM_DIR_LIGHTS > 0
        for (int i = 0; i < NUM_DIR_LIGHTS; i++) { float nl = dot(normal, directionalLights[i].direction); float soft = clamp((nl + 0.45) / 1.45, 0.0, 1.0); reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[i].color * max(0.0, soft * soft - max(nl, 0.0)) * vec3(0.34, 0.12, 0.07); }
      #endif`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      ${skin ? '' : 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.018, 0.035, 0.085), dim);'} float heat = smoothstep(0.08, 0.75, vGlow) * vGlow; totalEmissiveRadiance += (glowColor * 0.95 + vec3(0.05, 0.10, 0.12) * heat) * heat * power; diffuseColor.rgb = mix(diffuseColor.rgb, glowColor, heat * 0.6);`);
  }; m.customProgramCacheKey = () => 'living' + skin; return m; };
  const mat = (color, o) => new T.MeshStandardMaterial({ color, roughness: 0.8, envMapIntensity: 0.45, ...o });
  const look = {
    head: living(mat('#ffffff', { map: skinMap, bumpMap, bumpScale: 1.1, roughness: 0.52 }), true), hands: living(mat('#ffffff', { vertexColors: true, roughness: 0.55 }), true),
    shirt: living(mat(her ? '#1fa79b' : '#2f86ea', { roughness: 0.86, side: T.DoubleSide }), false), trousers: living(mat(her ? '#6f7b9c' : '#c3ccd9', { roughness: 0.92, side: T.DoubleSide }), false), shoes: mat('#f4f6fa', { roughness: 0.55, side: T.DoubleSide }), soles: mat('#ffffff', { vertexColors: true, roughness: 0.5 }),
    teeth: mat('#f6f1e8', { roughness: 0.45, envMapIntensity: 0.1, emissive: '#fff4e4', emissiveIntensity: 0.32 }), tongue: mat('#b8504c', { roughness: 0.4 }), lashes: mat('#120c0a', { side: T.DoubleSide, roughness: 0.9 }), hair: mat(her ? '#2a1d18' : '#1a1310', { roughness: her ? 0.6 : 0.75, envMapIntensity: 0.16, side: T.DoubleSide }), eye: mat('#ffffff', { map: eyeMap, roughness: 0.12, envMapIntensity: 0.8 }), cord: mat('#f4f7fb', { roughness: 0.6 }), whistle: mat('#c9d2de', { roughness: 0.25, metalness: 0.9 })
  };
  const skinned = (g, m) => { const o = new T.SkinnedMesh(g, m); o.bind(skeleton, new T.Matrix4()); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; root.add(o); return o; };
  const mesh = {}, shapes = new Set();
  for (const [name, p] of Object.entries(info.parts)) {
    const g = new T.BufferGeometry(); g.setIndex(new T.BufferAttribute(p.index, 1)); g.setAttribute('position', new T.BufferAttribute(p.position, 3)); g.setAttribute('normal', new T.BufferAttribute(p.normal, 3)); g.setAttribute('skinIndex', new T.BufferAttribute(p.bone, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(p.weight, 4));
    if (p.uv) g.setAttribute('uv', new T.BufferAttribute(p.uv, 2)); if (p.color) g.setAttribute('color', new T.BufferAttribute(p.color, 3)); if (look[name].onBeforeCompile && ['head', 'hands', 'shirt', 'trousers'].includes(name)) { g.setAttribute('glow', new T.BufferAttribute(new Float32Array(p.n), 1)); glows.push(g); }
    if (p.shapes) { g.morphTargetsRelative = true; g.morphAttributes.position = Object.entries(p.shapes).map(([n, s]) => { const a = new T.BufferAttribute(s.all, 3); a.name = n; shapes.add(n); return a; }); }
    mesh[name] = skinned(g, look[name]);
  }
  mesh.lashes.castShadow = mesh.teeth.castShadow = mesh.tongue.castShadow = mesh.teeth.receiveShadow = false;

  // Hair: short at the sides, longer on top. Every lock grows out of a point on his head.
  (() => {
    const p = info.parts.head, eyeY = info.eyes.L[1], eyeZ = info.eyes.L[2], pos = [], nor = [], index = [], col = []; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const P = i => V(p.position[i * 3], p.position[i * 3 + 1], p.position[i * 3 + 2]), N = i => V(p.normal[i * 3], p.normal[i * 3 + 1], p.normal[i * 3 + 2]);
    const line = back => { const xs = [-0.05, -0.015, 0, 0.018, 0.034, 0.052, 0.068, 0.078, 0.10, 0.125, 0.16, 0.2]; let ys = [0.074, 0.072, 0.066, 0.052, 0.030, -0.012, -0.016, 0.020, 0.008, -0.034, -0.052, -0.056]; if (her) ys = [0.070, 0.068, 0.062, 0.048, 0.026, 0.004, 0.000, 0.018, 0.006, -0.036, -0.058, -0.064]; let i = 1; while (i < xs.length - 1 && back > xs[i]) i++; return ys[i - 1] + (ys[i] - ys[i - 1]) * clamp((back - xs[i - 1]) / (xs[i] - xs[i - 1])); };
    const top = info.marks.top[1], long = q => { const up = smooth(q.y, eyeY + 0.040, top - 0.028); if (her) return 0.046; return 0.0045 + 0.018 * up ** 1.2 + 0.009 * up * smooth(q.z, eyeZ - 0.10, eyeZ - 0.01); };
    const grows = q => q.y - eyeY - line(eyeZ - q.z) + 0.006 * Math.cos(Math.abs(q.x) * 60) * (eyeZ - q.z < 0.02);
    const tail = V(0.035, eyeY - 0.055, eyeZ - 0.185); // her hair is drawn back to where the plait starts
    const crown = V(0.004, top + 0.03, eyeZ - 0.13), drawn = (q, n) => { const d = tail.clone().lerp(crown, smooth(q.z, eyeZ - 0.13, eyeZ - 0.075)).sub(q); return d.addScaledVector(n, -d.dot(n)).normalize(); }, swell = g => 0.007 * smooth(g, -0.004, 0.05), shells = {};
    const lock = (q, n, length, wide, bend) => { // three pieces that get thinner
      const comb = her ? drawn(q, n) : V(0.7 + bend * 0.45, 0.1, 0.45 - Math.abs(q.x) * 6 - smooth(q.z, eyeZ - 0.05, eyeZ) * 0.9).normalize(), side = cross(n, comb).normalize(), start = pos.length / 3, dir = n.clone().multiplyScalar(her ? 0.15 : 0.9).addScaledVector(comb, her ? 1 : 0.45 + 0.5 * rnd()).normalize(), c = q.clone().addScaledVector(n, her ? swell(grows(q)) - 0.0005 : -0.001), shade = 0.75 + rnd() * 0.6;
      for (let k = 0; k <= 3; k++) { const w = wide * (1 - (k / 3) ** 2 * 0.85); for (const s of [-1, 1]) { const v = c.clone().addScaledVector(side, s * w); pos.push(v.x, v.y, v.z); const m = n.clone().addScaledVector(dir, 0.35).addScaledVector(side, s * 0.55).normalize(); nor.push(m.x, m.y, m.z); const d = shade * (0.45 + 0.55 * k / 3); col.push(d, d, d); } c.addScaledVector(dir, length / 3); dir.addScaledVector(comb, 0.45).addScaledVector(n, her ? -0.13 : -0.2).normalize(); if (k < 3) index.push(start + k * 2, start + k * 2 + 1, start + k * 2 + 2, start + k * 2 + 1, start + k * 2 + 3, start + k * 2 + 2); }
    };
    for (let t = 0; t < p.index.length; t += 3) {
      const [a, b, c] = [p.index[t], p.index[t + 1], p.index[t + 2]], A = P(a), B = P(b), C = P(c), mid = A.clone().add(B).add(C).divideScalar(3); if (mid.y < eyeY - 0.06) continue; if (Math.max(grows(A), grows(B), grows(C)) < 0) continue;
      if (her) for (const v of [a, b, c]) { if (shells[v] === undefined) { shells[v] = pos.length / 3; const q = P(v), m = N(v); q.addScaledVector(m, swell(grows(q)) - 0.0006); pos.push(q.x, q.y, q.z); nor.push(m.x, m.y, m.z); col.push(0.8, 0.8, 0.8); } index.push(shells[v]); }
      const area = cross(B.clone().sub(A), C.clone().sub(A)).length() / 2; let n = area / (her ? 0.000011 : 0.0000085); n = Math.floor(n) + (rnd() < n % 1);
      for (let i = 0; i < n; i++) { let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const q = A.clone().multiplyScalar(1 - u - v).addScaledVector(B, u).addScaledVector(C, v), g = grows(q); if (g < 0.001) continue; const nn = N(a).multiplyScalar(1 - u - v).addScaledVector(N(b), u).addScaledVector(N(c), v).normalize(); const clump = Math.sin(q.x * 210 + Math.sin(q.z * 130) * 1.7) * Math.sin(q.z * 170 + q.x * 60), L = long(q) * (0.78 + 0.35 * rnd() + 0.2 * clump) * smooth(g, -0.012, 0.014); lock(q, nn, L, 0.0011 + (her ? 0.0016 : 0.0011) * smooth(L, 0.005, 0.03), clump); }
    }
    const plaitFrom = pos.length / 3, hang = [];
    if (her) { // the plait: three strands that cross over each other, down over her shoulder
      const a = at('arm.L'), path = new T.CatmullRomCurve3([tail.clone().add(V(-0.01, 0.022, 0.028)), tail.clone().add(V(0.012, -0.035, 0.004)), V(a.x * 0.47, a.y + 0.085, a.z - 0.05), V(a.x * 0.56, a.y + 0.062, a.z + 0.03), V(a.x * 0.6, a.y + 0.005, a.z + 0.105), V(a.x * 0.58, a.y - 0.07, a.z + 0.142), V(a.x * 0.55, a.y - 0.15, a.z + 0.155)]);
      const steps = 110, round = 9; for (let k = 0; k < 4; k++) { const start = pos.length / 3; for (let i = 0; i <= steps; i++) { const u = i / steps, c = path.getPointAt(u), along = path.getTangentAt(u), out = c.clone().sub(V(0, c.y, a.z - 0.03)).normalize(), side = cross(along, out).normalize(); out.copy(cross(side, along)).normalize(); const tie = k === 3, ph = u * 34 + k * 2.094, thin = 1 - 0.38 * u, r = tie ? 0.0115 : u > 0.93 ? 0.0085 * (1 - (u - 0.93) / 0.07 * 0.85) : 0.0098 * thin, x = u > 0.9 && !tie ? 0.4 : 1;
        const at0 = tie ? path.getPointAt(0.9 + 0.022 * u) : c.addScaledVector(side, Math.sin(ph) * 0.0105 * thin * x).addScaledVector(out, Math.sin(ph * 2) * 0.0048 * thin * x); for (let j = 0; j < round; j++) { const q = j / round * Math.PI * 2, m = side.clone().multiplyScalar(Math.cos(q)).addScaledVector(out, Math.sin(q)); pos.push(at0.x + m.x * r, at0.y + m.y * r, at0.z + m.z * r); nor.push(m.x, m.y, m.z); const d = tie ? 0 : 0.8 + 0.5 * Math.abs(Math.sin(q * 4.5 + ph)); if (tie) col.push(1.5, 14, 12); else col.push(d, d, d); hang.push(tie ? 1 : smooth(u, 0.08, 0.42)); if (i < steps) { const o = start + i * round + j, o2 = start + i * round + (j + 1) % round; index.push(o, o2, o + round, o2, o2 + round, o + round); } } } }
    }
    const g = new T.BufferGeometry(), n = pos.length / 3, si = new Uint8Array(n * 4).fill(id.head), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const w = i < plaitFrom ? 0 : hang[i - plaitFrom]; si[i * 4 + 1] = id.chest; sw[i * 4] = 1 - w; sw[i * 4 + 1] = w; }
    g.setIndex(n > 65535 ? new T.BufferAttribute(new Uint32Array(index), 1) : index); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4)); look.hair.vertexColors = true; mesh.hair = skinned(g, look.hair); mesh.hair.castShadow = false;
  })();

  // Eyes turn on their own inside the head.
  const face = new T.Group(); root.add(face); const eyes = SIDES.map(s => {
    const [x, y, z, r] = info.eyes[s], g = new T.SphereGeometry(r, 32, 24), uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) { const front = p.getZ(i) > 0; uv.setXY(i, 0.5 + p.getX(i) / r * (front ? 0.49 : 0.499), 0.5 + p.getY(i) / r * (front ? 0.49 : 0.499)); }
    const e = new T.Mesh(g, look.eye); e.receiveShadow = true; e.position.set(x, y, z).sub(at('head')); face.add(e); return e;
  });

  // ---- Moving him ----
  const M = new T.Matrix4(), I = new T.Matrix4(), basis = (d, b) => { const x = d.clone().normalize(), z = b.clone().addScaledVector(x, -b.dot(x)).normalize(); return new T.Matrix4().makeBasis(x, cross(z, x), z); };
  const between = (d0, b0, d1, b1) => new T.Quaternion().setFromRotationMatrix(M.multiplyMatrices(basis(d1, b1), I.copy(basis(d0, b0)).transpose()));
  const Q = bones.map(b => b.quaternion), place = (n, q) => { const i = id[n], up = parent[i]; if (q) Q[i].copy(q); bones[i].position.copy(rest[i]).sub(rest[up]).applyQuaternion(Q[up]).add(bones[up].position); return bones[i].position; };
  const dir = (a, b) => at(b).clone().sub(at(a)), known = {};
  for (const s of SIDES) {
    const u = dir(`arm.${s}`, `fore.${s}`), f = dir(`fore.${s}`, `hand.${s}`), t = dir(`thigh.${s}`, `shin.${s}`), sh = dir(`shin.${s}`, `foot.${s}`), hand = dir(`hand.${s}`, `f31.${s}`), across = dir(`f51.${s}`, `f21.${s}`), sg = s === 'L' ? 1 : -1, palm = cross(hand, across).multiplyScalar(sg).normalize();
    known[s] = { sg, u, f, hinge: cross(u, f).normalize(), t, sh, knee: V(1, 0, 0), U: u.length(), F: f.length(), TH: t.length(), SH: sh.length(), hand, palm, foot: dir(`foot.${s}`, `toes.${s}`).setY(0).normalize() };
  }
  // Bends a limb so that its end lands on a point.
  function solve(from, hint, to, a, b, spare) {
    const d = to.clone().sub(from), far = clamp(d.length(), 0.06, (a + b) * 0.9985), x = d.normalize(), pole = hint.clone().sub(from); pole.addScaledVector(x, -pole.dot(x)); const s = spare.clone().addScaledVector(x, -spare.dot(x)); pole.addScaledVector(s, 0.05); pole.normalize();
    const along = (a * a - b * b + far * far) / (2 * far), out = Math.sqrt(Math.max(0, a * a - along * along)); return { mid: from.clone().addScaledVector(x, along).addScaledVector(pole, out), end: from.clone().addScaledVector(x, far), hinge: cross(pole, x).normalize() };
  }
  const tq = new T.Quaternion(), tq2 = new T.Quaternion(), E = new T.Euler();
  // p has the joints. o can have: hands (0 flat, 0.3 loose, 1 fist), palms, headUp, headFront, curl (the back bends forwards), breath, look [x, y]
  function put(p, o = {}) {
    const side = cross(p.up, p.front).normalize(), body = new T.Quaternion().setFromRotationMatrix(M.makeBasis(side, p.up, p.front)), curl = p.curl || 0, sway = p.sway || 0, turn = p.twist || 0;
    const spin = (k, roll = 0, yaw = 0) => body.clone().multiply(tq.setFromEuler(E.set(k, yaw, roll)));
    const hips = spin(-curl * 0.55 + (p.tuck || 0), (p.hipRoll || 0), -turn * 0.4), chest = spin(curl * 0.75, sway, turn);
    Q[0].copy(hips); bones[0].position.copy(p.P); place('belly', hips.clone().slerp(chest, 0.3)); place('ribs', hips.clone().slerp(chest, 0.68)); place('chest', chest); bones[id.ribs].scale.set(1 + (o.breath || 0) * 0.6, 1, 1 + (o.breath || 0) * 1.6); bones[id.chest].scale.set(1 + (o.breath || 0) * 0.4, 1, 1 + (o.breath || 0));
    const hu = o.headUp || p.H.clone().sub(p.S).normalize(), hf = (o.headFront || p.front).clone(); hf.addScaledVector(hu, -hf.dot(hu)).normalize(); const head = new T.Quaternion().setFromRotationMatrix(M.makeBasis(cross(hu, hf), hu, hf)); place('neck', chest.clone().slerp(head, 0.45)); place('head', head);
    face.position.copy(bones[id.head].position); face.quaternion.copy(head); const [lx, ly] = o.look || [0, 0]; for (const e of eyes) e.rotation.set(clamp(-ly, -0.3, 0.3), clamp(lx, -0.45, 0.45), 0);
   
    p.arms.forEach((a, i) => {
      const s = a.sign * (cross(p.up, p.front).dot(a.from.clone().sub(p.S)) * a.sign > 0 ? 1 : -1) > 0 ? 'L' : 'R', k = known[s], n = b => `${b}.${s}`;
      // The shoulder blade goes with the arm when it rises.
      const want = a.mid.clone().sub(a.from).normalize().applyQuaternion(tq2.copy(chest).invert()), lift = smooth(want.y, -0.35, 1) * 0.44 - 0.05, ahead = clamp(want.z, -0.6, 1) * 0.22; place(n('collar'), chest.clone().multiply(tq.setFromEuler(E.set(0, -k.sg * ahead, k.sg * lift))));
      const from = place(n('arm')), spare = side.clone().multiplyScalar(k.sg * 0.35).addScaledVector(p.front, -0.8).addScaledVector(p.up, -0.2), r = solve(from, a.mid, a.end, k.U, k.F, spare), hinge = r.hinge.clone().multiplyScalar(1);
      Q[id[n('arm')]].copy(between(k.u, k.hinge, r.mid.clone().sub(from), hinge)); place(n('fore'), between(k.f, k.hinge, r.end.clone().sub(r.mid), hinge)); const fore = Q[id[n('fore')]];
      let hand = fore.clone(), fist = o.hands ?? 0.3; const down = a.low > 0.5 && a.end.y < 0.1; const d = r.end.clone().sub(r.mid).normalize();
      if (down) { let y = d.clone().setY(0); if (a.midLow < 0.9 && p.front.y < 0.5) y = V(p.H.x < p.P.x ? -1 : 1, 0, 0).addScaledVector(V(0, 0, 1), -0.0); y.normalize(); hand = between(k.hand, k.palm, y, p.front.y > 0.5 ? V(0, -1, 0) : V(0, -1, 0)); fist = 0.02; }
      else if (a.palm) { const y = a.point ? a.point.clone() : d; hand = between(k.hand, k.palm, y, a.palm); if (a.fist !== undefined) fist = a.fist; }
      else if (a.fist !== undefined) fist = a.fist;
      place(n('twist'), fore.clone().slerp(hand.clone().multiply(new T.Quaternion()), 0) ); { const rel = fore.clone().invert().multiply(hand), ax = k.f.clone().normalize(), w = V(rel.x, rel.y, rel.z).dot(ax), tw = 2 * Math.atan2(w, rel.w), half = Math.atan2(Math.sin(tw), Math.cos(tw)) * 0.55; Q[id[n('twist')]].copy(fore).multiply(tq.setFromAxisAngle(ax, half)); }
      place(n('hand'), hand); const palmAxis = cross(k.hand, k.palm).normalize();
      for (let f = 1; f <= 5; f++) for (let j = 1; j <= 3; j++) { const b = n(`f${f}${j}`), up = parent[id[b]], thumb = f === 1, loose = fist * (1 + (thumb ? 0 : (f - 3) * 0.12 * (1 - fist))); const bend = thumb ? loose * [0.25, 0.55, 0.7][j - 1] : loose * [1.35, 1.65, 1.0][j - 1] - 0.05; const axis = thumb ? k.palm.clone().multiplyScalar(-1).addScaledVector(palmAxis, 0.6).normalize() : palmAxis; tq.setFromAxisAngle(axis, bend * (thumb ? k.sg : 1)); if (!thumb && j === 1 && fist < 0.2) tq.premultiply(tq2.setFromAxisAngle(k.palm, (f - 3.4) * 0.07 * k.sg * (o.splay ?? 1))); Q[id[b]].copy(Q[up]).multiply(tq); place(b); }
    });
    p.legs.forEach(l => {
      const s = cross(p.up, p.front).dot(l.from.clone().sub(p.P)) > 0 ? 'L' : 'R', k = known[s], n = b => `${b}.${s}`, from = place(n('thigh')), toe = l.toe.clone().normalize(), spare = p.front.clone().addScaledVector(side, k.sg * 0.15), r = solve(from, l.mid, l.end, k.TH, k.SH, spare), hinge = r.hinge;
      Q[id[n('thigh')]].copy(between(k.t, k.knee, r.mid.clone().sub(from), hinge)); place(n('shin'), between(k.sh, k.knee, r.end.clone().sub(r.mid), hinge));
      const y = r.mid.clone().sub(r.end).normalize(); y.addScaledVector(toe, -y.dot(toe)); if (y.lengthSq() < 0.02 && !l.up) y.copy(p.front.y < -0.5 ? p.up : V(0, 1, 0)).addScaledVector(toe, -toe.y); if (l.up) y.copy(l.up); const foot = between(k.foot, V(0, 1, 0), toe, y.normalize()); place(n('foot'), foot);
      const bend = l.bend || 0; place(n('toes'), foot.clone().multiply(tq.setFromAxisAngle(cross(k.foot, V(0, 1, 0)), bend)));
    });
    return bones[id.head].position.clone().add(V(0, 0.045, 0.02).applyQuaternion(head));
  }
  const names = [...shapes], dicts = Object.values(mesh).filter(m => m.morphTargetInfluences);
  function wear(f) { for (const m of dicts) for (const n of names) if (m.morphTargetDictionary[n] !== undefined) m.morphTargetInfluences[m.morphTargetDictionary[n]] = f[n] || 0; }

  // Which muscles are lit: main ones strongly, helpers softly.
  const kneeY = at('shin.L').y, hipY = at('thigh.L').y, armY = at('arm.L').y, el = at('fore.L'), sh = at('arm.L'), onArm = (p, from, to) => { const d = el.clone().sub(sh), t = V(p.x, p.y, p.z).sub(sh).dot(d) / d.lengthSq(); return smooth(t, from - 0.12, from + 0.1) * (1 - smooth(t, to - 0.1, to + 0.12)) * smooth(p.x, 0.19, 0.23); };
  const MUSCLE = {
    chest: (p, n) => spot(p, [0.09, armY - 0.075, 0.12], [0.085, 0.07, 0.12]) * smooth(n.z, 0, 0.4) * 1.2, shoulders: p => spot(p, [sh.x + 0.02, armY + 0.005, 0.02], [0.065, 0.075, 0.1]) * 1.2, triceps: (p, n) => onArm(p, 0.35, 0.95) * smooth(-n.z, -0.1, 0.4), biceps: (p, n) => onArm(p, 0.35, 0.95) * smooth(n.z, 0, 0.5),
    abs: (p, n) => spot(p, [0, hipY + 0.17, 0.12], [0.09, 0.15, 0.14]) * smooth(n.z, 0.1, 0.5) * 1.2, hipflexors: (p, n) => spot(p, [0.1, hipY + 0.0, 0.1], [0.06, 0.07, 0.12]) * smooth(n.z, 0, 0.4), quads: (p, n) => smooth(p.y, kneeY + 0.03, kneeY + 0.12) * (1 - smooth(p.y, hipY - 0.1, hipY)) * smooth(n.z, -0.1, 0.5) * (p.y < hipY), hamstrings: (p, n) => smooth(p.y, kneeY, kneeY + 0.1) * (1 - smooth(p.y, hipY - 0.16, hipY - 0.06)) * smooth(-n.z, -0.05, 0.5),
    glutes: (p, n) => spot(p, [0.09, hipY - 0.02, -0.12], [0.1, 0.1, 0.12]) * smooth(-n.z, 0, 0.4) * 1.2, calves: (p, n) => spot(p, [p.x, kneeY - 0.13, 0], [1, 0.1, 1]) * smooth(-n.z, -0.05, 0.5), upperback: (p, n) => spot(p, [0.07, armY - 0.07, -0.12], [0.13, 0.13, 0.14]) * smooth(-n.z, 0, 0.4) * 1.2, lowerback: (p, n) => spot(p, [0.04, hipY + 0.14, -0.1], [0.08, 0.09, 0.12]) * smooth(-n.z, 0, 0.4) * 1.2
  };
  let shown = '';
  function light(main = '', also = '') {
    const key = main + '|' + also; if (key === shown) return; shown = key; const on = [...main.split(' ').map(m => [m, 1]), ...also.split(' ').map(m => [m, 0.5])].filter(([m]) => MUSCLE[m]);
    dim.value = on.length ? 0.9 : 0;
    for (const g of glows) { const a = g.attributes.glow, P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < a.count; i++) { let v = 0; if (on.length) { const p = { x: Math.abs(P.getX(i)), y: P.getY(i), z: P.getZ(i) }, n = { x: N.getX(i), y: N.getY(i), z: N.getZ(i) }; for (const [m, k] of on) v = Math.max(v, clamp(MUSCLE[m](p, n)) * k); } a.setX(i, v); } a.needsUpdate = true; }
  }
  return { root, look, mesh, put, wear, light, info, glow(v) { power.value = v; } };
}
