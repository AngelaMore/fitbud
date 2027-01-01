// Josh as a 3D body, made of simple shapes. Two ways to pose him:
//   exercise(move, A, B, k)  turns the two flat drawings of a move in figure.js into one body with depth and limbs of a fixed length
//   portrait(mood, t, loud)  stands him facing you, for the screens where he talks
// Lengths are in metres. y is up, the floor is y = 0, and z comes towards you.
import * as T from './vendor/three.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
const TORSO = 0.5, NECK = 0.265, UPPER = 0.27, FORE = 0.26, THIGH = 0.4, SHIN = 0.4, SHOULDER = 0.2, HIP = 0.08, HEAD = 0.3;

// ---- Where every joint is ----
// Which way he faces in the drawing: 1 right (or up, on his back), -1 left (or down), 0 towards you.
const FACES = { armcircles: 0, sidebends: 0, jumpingjacks: 0, calfraises: 0, march: 1, highknees: 1, deadbug: 1, crunches: 1, heeltaps: 1, kneestochest: 1, bridge: 1, floorangels: 1 };
const TIPTOE = ['plank', 'climbers', 'pushups', 'widepushups', 'shouldertaps'];
const base = m => m.replace('easy_', '');
export const faces = m => FACES[base(m)] ?? -1;

// Bends an arm or leg so that its end lands on a point. The middle joint stays on the side it was already on.
function reach(from, mid, end, to, a, b) {
  const d = to.clone().sub(from), far = clamp(d.length(), 0.05, (a + b) * 0.999), dir = d.normalize();
  const pole = mid.clone().sub(from); pole.addScaledVector(dir, -pole.dot(dir)); if (pole.lengthSq() < 1e-6) pole.set(0, 0.01, 0.02).addScaledVector(dir, -pole.dot(dir)); pole.normalize();
  const along = (a * a - b * b + far * far) / (2 * far), out = Math.sqrt(Math.max(0, a * a - along * along));
  mid.copy(from).addScaledVector(dir, along).addScaledVector(pole, out); end.copy(from).addScaledVector(dir, far);
}
const rests = y => { const k = clamp((y - 178) / 10, 0, 1); return k * k * (3 - 2 * k); }; // 1 when the drawing has this joint on the floor

function joints(move, A, B, k) {
  const m = base(move), f = faces(move), at = j => V(mix(A[j][0], B[j][0], k), -mix(A[j][1], B[j][1], k)), low = j => rests(mix(A[j][1], B[j][1], k));
  const s = at('s'), p = at('p'), up = s.clone().sub(p).normalize();
  const front = f ? V(f * up.y, -f * up.x) : V(0, 0, 1), side = f ? V(0, 0, 1) : V(up.y, -up.x); // side points to limb a in a side view and to limb b from the front
  const P = V(), S = up.clone().multiplyScalar(TORSO), H = S.clone().addScaledVector(at('h').sub(s).normalize(), NECK);
  const limb = (a, b, which, L1, L2, half, root, rootAt) => {
    const sign = f ? (which === 'a' ? 1 : -1) : (which === 'a' ? -1 : 1), from = root.clone().addScaledVector(side, sign * half), flat = rootAt.clone(); if (!f) flat.addScaledVector(side, sign * half * 88);
    const j1 = at(a), j2 = at(b), d1 = j1.clone().sub(flat).normalize(), d2 = j2.clone().sub(j1).normalize();
    const mid = from.clone().addScaledVector(d1, L1); return { sign, from, mid, end: mid.clone().addScaledVector(d2, L2) };
  };
  const arms = ['a', 'b'].map(w => limb('e' + w, 'h' + w, w, UPPER, FORE, SHOULDER, S.clone().addScaledVector(up, -0.05), s)), legs = ['a', 'b'].map(w => limb('k' + w, 'f' + w, w, THIGH, SHIN, HIP, P, p));
  arms.forEach((a, i) => { a.low = low(i ? 'hb' : 'ha'); a.midLow = low(i ? 'eb' : 'ea'); }); legs.forEach((l, i) => { l.low = low(i ? 'fb' : 'fa'); l.midLow = low(i ? 'kb' : 'ka'); });
  if (m === 'heeltaps') { // he bends to the side to reach a heel, first one and then the other
    const by = (1 - k * 2) * (move === m ? 0.32 : 0.16); for (const v of [S, H, up, ...arms.flatMap(a => [a.from, a.mid, a.end])]) v.applyAxisAngle(front, by * front.y);
  }
  const pose = { P, S, H, up, front, side, arms, legs };

  // Some arms go out to the side, which a drawing from the side can't show.
  const out = (a, x) => side.clone().multiplyScalar(a.sign * x);
  if (['reverselunges', 'hipflexor'].includes(m)) for (const a of arms) { a.mid.copy(a.from).add(out(a, 0.2)).addScaledVector(front, -0.1); reach(a.from, a.mid, a.end, P.clone().addScaledVector(up, 0.07).add(out(a, 0.17)).addScaledVector(front, 0.05), UPPER, FORE); }
  if (m === 'crunches') for (const a of arms) { a.mid.copy(a.from).add(out(a, 0.3)); reach(a.from, a.mid, a.end, H.clone().add(out(a, 0.17)).addScaledVector(front, -0.02), UPPER, FORE); }
  if (m === 'floorangels') for (const a of arms) { const t = mix(0.35, move === m ? 2.65 : 1.55, k), d = up.clone().multiplyScalar(-Math.cos(t)).add(out(a, Math.sin(t))).addScaledVector(front, -0.12).normalize(); a.mid.copy(a.from).addScaledVector(d, UPPER); a.end.copy(a.mid).addScaledVector(d, FORE); a.low = 0; }

  // Set him down: the height, and on the floor also the tilt, at which everything that should touch the floor does.
  const tipped = TIPTOE.includes(m) && !move.startsWith('easy_'), foot = i => tipped ? 0.15 : m === 'calfraises' ? mix(0.075, move === m ? 0.17 : 0.12, k) : m === 'reverselunges' && i ? mix(0.075, 0.15, k) : legs[i].midLow > 0.5 ? 0.06 : 0.075;
  legs.forEach((l, i) => { l.floor = foot(i); });
  const touch = [...arms.flatMap(a => [[a.end, a.low, 0.04], [a.mid, a.midLow, 0.05]]), ...legs.flatMap(l => [[l.end, l.low, l.floor], [l.mid, l.midLow, 0.075]]), [P, low('p'), 0.12], [S, low('s'), 0.12]];
  const lies = Math.abs(up.y) < 0.75; let n = 1e-4, sx = 0, sxx = 0.01, sy = 0, sxy = 0;
  for (const [q, w, r] of touch) { const d = r - q.y; n += w; sx += w * q.x; sxx += w * q.x * q.x; sy += w * d; sxy += w * d * q.x; }
  let tilt = lies ? clamp((n * sxy - sx * sy) / (n * sxx - sx * sx), -0.6, 0.6) : 0, lift = (sy - tilt * sx) / n;
  tilt = Math.atan(tilt); const Z = V(0, 0, 1), all = [P, S, H, ...arms.flatMap(a => [a.from, a.mid, a.end]), ...legs.flatMap(l => [l.from, l.mid, l.end])];
  for (const q of all) { q.applyAxisAngle(Z, tilt); q.y += lift; } for (const d of [up, front, side]) d.applyAxisAngle(Z, tilt);

  // Hands and feet that carry weight are planted exactly.
  const wide = m === 'widepushups' ? 0.42 : 0.23;
  for (const a of arms) if (a.low && a.midLow < 0.9) { const to = a.end.clone(); to.y = mix(to.y, 0.04, a.low); if (m.endsWith('pushups') || ['climbers', 'shouldertaps'].includes(m)) { to.z = a.sign * wide; a.mid.z += a.sign * 0.08; } reach(a.from, a.mid, a.end, to, UPPER, FORE); }
  for (const l of legs) if (l.low) { const to = l.end.clone(); to.y = mix(to.y, l.floor, l.low); reach(l.from, l.mid, l.end, to, THIGH, SHIN); }
  if (m === 'shouldertaps') arms.forEach((a, i) => { const w = clamp((i ? 1 - k : k) * 2 - 1, 0, 1), to = a.end.clone().lerp(arms[1 - i].from.clone().addScaledVector(front, 0.13), w); to.y -= Math.sin(w * Math.PI) * 0.05; reach(a.from, a.mid, a.end, to, UPPER, FORE); });
  // Nothing goes through the floor.
  let deep = 0; for (const [q, r] of [[H, 0.19], [P, 0.11], [S, 0.11], ...arms.map(a => [a.end, 0.03]), ...legs.flatMap(l => [[l.end, 0.055], [l.mid, 0.06]])]) deep = Math.max(deep, r - q.y); if (deep) for (const q of all) q.y += deep;
  // Toes point the way he faces, and lie flat where the floor is in the way.
  for (const l of legs) { const u = l.mid.clone().sub(l.end).normalize(); l.toe = f ? V(f * u.y, -f * u.x) : V(0, 0, 1).addScaledVector(u, -u.z); const least = (0.04 - l.end.y) / 0.13; if (l.toe.y < least) { const x = l.toe.x || u.x * -1, z = l.toe.z, flat = Math.hypot(x, z) || 1, r = Math.sqrt(Math.max(0, 1 - least * least)); l.toe.set(x / flat * r, least, z / flat * r); } if (m === 'calfraises') { l.toe.set(0, -(l.end.y - 0.055) / 0.14, 1).normalize(); } l.toe.normalize(); }
  return pose;
}
// Keeps the body in one place between the two ends of a move, and says how much room it needs.
const kept = new Map();
export function exercise(move, A, B, k) {
  let fix = kept.get(move);
  const held = j => rests(A[j][1]) > 0.8 && rests(B[j][1]) > 0.8, anchor = p => { let x = 0, n = 0; p.arms.forEach((a, i) => { if (held(i ? 'hb' : 'ha')) { x += a.end.x; n++; } }); if (!n) p.legs.forEach((l, i) => { if (held(i ? 'fb' : 'fa')) { x += l.end.x; n++; } }); if (held('p')) return p.P.x; return n ? x / n : p.P.x; };
  const points = p => [p.H.clone().add(V(0, 0.22, 0)), p.H.clone().add(V(-0.2, 0, 0)), p.H.clone().add(V(0.2, 0, 0)), p.P, p.S, ...p.arms.flatMap(a => [a.mid, a.end.clone().multiplyScalar(1.04)]), ...p.legs.flatMap(l => [l.mid, l.end.clone().addScaledVector(l.toe, 0.15)])];
  if (!fix) {
    let x0 = 9, x1 = -9, top = 0; const first = anchor(joints(move, A, B, 0));
    for (const q of [0, 0.5, 1]) { const p = joints(move, A, B, q), by = first - anchor(p); for (const v of points(p)) { x0 = Math.min(x0, v.x + by); x1 = Math.max(x1, v.x + by); top = Math.max(top, v.y); } }
    kept.set(move, fix = { first, mid: (x0 + x1) / 2, room: { width: x1 - x0, height: top, lies: top < 1.25 && x1 - x0 > 1 } });
  }
  const p = joints(move, A, B, k), by = fix.first - anchor(p) - fix.mid;
  for (const q of [p.P, p.S, p.H, ...p.arms.flatMap(a => [a.from, a.mid, a.end]), ...p.legs.flatMap(l => [l.from, l.mid, l.end])]) q.x += by;
  p.room = fix.room; return p;
}

// ---- What he looks like ----
const INK = '#141c30', mat = (color, o) => new T.MeshStandardMaterial({ color, roughness: 0.62, envMapIntensity: 0.55, ...o });
// The face is a capsule: this is how far forward its surface is at a point. One unit is the size of the head.
const surface = (x, y) => Math.sqrt(Math.max(0.01, 0.3136 - x * x - (y - clamp(y, -0.12, 0.12)) ** 2));
// A patch that lies on the face, between two edges that run from left to right.
function patch(material, cols = 18, rows = 6) {
  const g = new T.BufferGeometry(), index = []; g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array((cols + 1) * (rows + 1) * 3), 3));
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const a = r * (cols + 1) + c, b = a + cols + 1; index.push(a, b, a + 1, b, b + 1, a + 1); }
  g.setIndex(index); const mesh = new T.Mesh(g, material); mesh.frustumCulled = false;
  mesh.draw = (half, top, low, rise, x0 = 0) => { // top and low take -1 to 1
    const p = g.attributes.position; for (let r = 0, i = 0; r <= rows; r++) for (let c = 0; c <= cols; c++, i++) { const u = c / cols * 2 - 1, y = mix(top(u), low(u), r / rows), x = x0 + u * half; p.setXYZ(i, x, y, surface(x, y) + rise); }
    p.needsUpdate = true; g.computeVertexNormals(); mesh.visible = true;
  };
  return mesh;
}
export function makeJosh() {
  const look = { skin: mat('#cb835a'), shade: mat('#a5623f'), shirt: mat('#4aa6ff', { roughness: 0.5 }), trousers: mat('#e6edf8'), shoe: mat('#ffffff', { roughness: 0.4 }), sole: mat('#1f7dff'), hair: mat('#28344f', { roughness: 0.75 }), white: mat('#ffffff', { roughness: 0.5 }), ink: mat(INK, { roughness: 0.25 }), mouth: mat('#3a1420'), tongue: mat('#ff8f86') };
  const root = new T.Group(), add = (geometry, material, to = root) => { const m = new T.Mesh(geometry, material); to.add(m); return m; };
  const ball = new T.SphereGeometry(1, 28, 20), dot = (r, material, to, x, y, z) => { const m = add(ball, material, to); m.scale.setScalar(r); m.position.set(x, y, z); return m; };

  // Head
  const head = new T.Group(); root.add(head); const H = new T.Group(); H.scale.setScalar(HEAD); head.add(H);
  add(new T.CapsuleGeometry(0.56, 0.24, 14, 40), look.skin, H);
  for (const x of [-1, 1]) { dot(0.13, look.skin, H, x * 0.565, -0.06, 0); dot(0.075, look.shade, H, x * 0.625, -0.06, 0.055); }
  const nose = dot(1, look.skin, H, 0, -0.1, 0.56); nose.scale.set(0.066, 0.075, 0.065);
  for (const [x, y, z, r] of [[0, 0.52, -0.06, 0.52], [-0.34, 0.5, 0.12, 0.3], [0.34, 0.52, 0.1, 0.32], [-0.1, 0.74, 0.16, 0.34], [0.2, 0.74, 0.12, 0.33], [-0.28, 0.72, -0.12, 0.3], [0.0, 0.72, -0.24, 0.38], [0, 0.3, -0.24, 0.5], [0.42, 0.62, -0.08, 0.22], [-0.44, 0.58, -0.1, 0.22]]) dot(r, look.hair, H, x, y, z);
  const band = add(new T.CylinderGeometry(0.6, 0.6, 0.18, 48, 1, true), look.white, H); band.position.set(0, 0.31, 0.01); band.rotation.x = -0.1; band.material.side = T.DoubleSide;
  const eyes = new T.Group(); H.add(eyes); eyes.position.y = 0;
  for (const x of [-0.23, 0.23]) { const e = dot(1, look.ink, eyes, x, 0, surface(x, 0) - 0.012); e.scale.set(0.074, 0.084, 0.04); dot(0.022, look.white, eyes, x + 0.026, 0.028, surface(x, 0) + 0.028); }
  const shutEyes = [-0.23, 0.23].map(x => { const m = patch(look.ink, 14, 2); H.add(m); m.draw(0.1, u => 0.05 - u * u * 0.1 + 0.03, u => 0.05 - u * u * 0.1 - 0.03, 0.012, x); return m; });
  const brows = [-1, 1].map(s => { const m = patch(look.ink, 14, 2); m.sign = s; H.add(m); return m; });
  const inside = patch(look.mouth), teeth = patch(look.white), tongue = patch(look.tongue); H.add(inside, teeth, tongue);
  function face(mood, open, blink) {
    const cheer = mood === 'cheer', gentle = mood === 'gentle', lift = mood === 'talk' ? 0.03 : 0;
    eyes.visible = !cheer; eyes.scale.y = blink ? 0.12 : 1; for (const e of shutEyes) e.visible = cheer;
    for (const b of brows) b.draw(0.125, u => 0.2 + lift - b.sign * u * (gentle ? 0.045 : 0.022) - (gentle ? 0 : u * u * 0.045) + 0.032, u => 0.2 + lift - b.sign * u * (gentle ? 0.045 : 0.022) - (gentle ? 0 : u * u * 0.045) - 0.03, 0.014, b.sign * 0.25);
    const half = mood === 'smile' || mood === 'wave' ? 0.28 : cheer ? 0.31 : mood === 'talk' ? 0.22 : 0.23, round = u => Math.sqrt(Math.max(0, 1 - u * u));
    if (open < 0.08) { // a closed smile
      const y = u => -0.36 + u * u * 0.13; inside.draw(half, u => y(u) + 0.03 * round(u) + 0.004, u => y(u) - 0.03 * round(u) - 0.004, 0.012); inside.material = look.ink; teeth.visible = tongue.visible = false; return;
    }
    inside.material = look.mouth; const top = u => -0.23 + u * u * 0.02, tall = (cheer ? 0.36 : 0.3) * open, low = u => top(u) - tall * round(u);
    inside.draw(half, top, low, 0.01);
    const bite = mood === 'smile' || mood === 'wave' ? 0.8 : 0.3; teeth.draw(half * 0.93, u => top(u) - 0.012, u => top(u) - 0.012 - Math.min(tall * bite * round(u), tall * round(u) * 0.86), 0.018);
    if (bite < 0.5) tongue.draw(half * 0.62, u => mix(low(u * 0.62), top(u), 0.3 + 0.1 * round(u)), u => low(u * 0.62) + 0.02, 0.016); else tongue.visible = false;
  }

  // Body. Bones are drawn along y and then turned, so each one only needs its two ends.
  const Y = V(0, 1, 0), M = new T.Matrix4(), stick = (mesh, a, b, long) => { mesh.position.copy(a).add(b).multiplyScalar(0.5); const d = b.clone().sub(a), n = d.length(); mesh.quaternion.setFromUnitVectors(Y, d.divideScalar(n || 1)); mesh.scale.y = n / long; };
  const turn = (obj, side, up, front) => obj.quaternion.setFromRotationMatrix(M.makeBasis(side, up, front));
  const taper = (r0, r1, long, rows = 1) => { const pts = []; for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + i / 8 * Math.PI / 2; pts.push(new T.Vector2(Math.cos(a) * r0, -long / 2 + Math.sin(a) * r0)); } for (let i = 1; i < rows; i++) pts.push(new T.Vector2(mix(r0, r1, i / rows), (i / rows - 0.5) * long)); for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; pts.push(new T.Vector2(Math.cos(a) * r1, long / 2 + Math.sin(a) * r1)); } return new T.LatheGeometry(pts, 22); };
  const torso = new T.Group(); root.add(torso);
  const shape = [[0, -0.1], [0.12, -0.1], [0.176, -0.085], [0.178, 0], [0.16, 0.1], [0.165, 0.2], [0.19, 0.3], [0.215, 0.38], [0.222, 0.42], [0.205, 0.462], [0.155, 0.496], [0.09, 0.518], [0.0, 0.525]];
  const chest = add(new T.LatheGeometry(new T.CatmullRomCurve3(shape.map(([x, y]) => V(x, y))).getPoints(40).map(v => new T.Vector2(Math.max(0, v.x), v.y)), 36), look.shirt, torso); chest.scale.z = 0.7;
  const seat = add(ball, look.trousers, torso); seat.scale.set(0.172, 0.12, 0.125); seat.position.y = -0.07;
  // The neck hole of the shirt, and his whistle on its cord
  const hole = add(ball, look.shade, torso); hole.scale.set(0.105, 0.05, 0.1); hole.position.set(0, 0.488, 0.012);
  const wideAt = y => { for (let i = 1; i < shape.length; i++) if (y <= shape[i][1]) return mix(shape[i - 1][0], shape[i][0], (y - shape[i - 1][1]) / (shape[i][1] - shape[i - 1][1])); return 0; };
  const cord = [...Array(9)].map((_, i) => { const y = mix(0.515, 0.29, i / 8), x = -0.1 * (1 - i / 8), w = wideAt(y); return V(x, y, 0.7 * Math.sqrt(Math.max(0, w * w - x * x)) + 0.006); }); for (const s of [1, -1]) add(new T.TubeGeometry(new T.CatmullRomCurve3(cord.map(v => V(v.x * s, v.y, v.z))), 18, 0.0085, 8), look.white, torso);
  const whistle = add(new T.CapsuleGeometry(0.026, 0.045, 6, 14), look.ink, torso); whistle.rotation.z = Math.PI / 2; whistle.position.set(0, 0.28, 0.152); dot(0.011, look.white, torso, -0.018, 0.282, 0.177);
  const neck = add(taper(0.088, 0.082, 0.16), look.shade);
  const arms = [0, 1].map(() => {
    const hand = new T.Group(), open = new T.Group(), fist = new T.Group(); root.add(hand); hand.add(open, fist); // the hand points along y
    const palm = add(ball, look.skin, open); palm.scale.set(0.058, 0.06, 0.032); palm.position.y = 0.045;
    for (const [x, y, z, l] of [[-0.036, 0.095, 0.18, 0.045], [-0.012, 0.108, 0.05, 0.055], [0.013, 0.107, -0.06, 0.053], [0.037, 0.093, -0.2, 0.042]]) { const f = add(new T.CapsuleGeometry(0.0145, l, 5, 10), look.skin, open); f.position.set(x, y, 0); f.rotation.z = z; }
    const thumb = add(new T.CapsuleGeometry(0.017, 0.04, 5, 10), look.skin, open); thumb.position.set(0.06, 0.05, 0.008); thumb.rotation.z = -0.9;
    dot(0.068, look.skin, fist, 0, 0.045, 0); for (const x of [-0.036, -0.012, 0.012, 0.036]) { const f = add(new T.CapsuleGeometry(0.0145, 0.03, 5, 10), look.skin, fist); f.position.set(x, 0.055, 0.055); }
    return { hand, open, fist, upper: add(taper(0.056, 0.05, UPPER), look.skin), fore: add(taper(0.05, 0.041, FORE), look.skin), sleeve: add(taper(0.072, 0.076, 0.13), look.shirt) };
  });
  const legs = [0, 1].map(() => {
    const foot = new T.Group(); root.add(foot); const top = add(new T.CapsuleGeometry(0.052, 0.12, 8, 18), look.shoe, foot); top.rotation.x = Math.PI / 2; top.position.set(0, -0.012, 0.055); top.scale.set(1, 1, 0.92);
    const sole = add(new T.CapsuleGeometry(0.056, 0.125, 6, 18), look.sole, foot); sole.rotation.x = Math.PI / 2; sole.position.set(0, -0.052, 0.055); sole.scale.z = 0.3;
    const heel = add(ball, look.shoe, foot); heel.scale.setScalar(0.054); return { foot, thigh: add(taper(0.087, 0.068, THIGH), look.trousers), shin: add(taper(0.068, 0.05, SHIN), look.trousers) };
  });

  // Muscles at work: soft patches just off the surface of each part. They fade to nothing at their edges, and the names are those in muscles.js.
  const LIT = new T.Color('#1f8bff'), SHIRT = new T.Color('#4aa6ff'), DARK = new T.Color('#173f73'), fade = (v, a, b) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, within = (v, a, b, e) => fade(v, a - e, a + e) * (1 - fade(v, b - e, b + e)), lights = [];
  const glowing = (names, geometry, to, where) => { // where(x, y, z) says how strong it is at each point, with z the front of that part
    const at = geometry.attributes.position, rgba = new Float32Array(at.count * 4); for (let i = 0; i < at.count; i++) rgba.set([LIT.r, LIT.g, LIT.b, where(at.getX(i), at.getY(i), at.getZ(i))], i * 4);
    geometry.setAttribute('color', new T.Float32BufferAttribute(rgba, 4)); const m = add(geometry, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }), to); m.visible = false; lights.push({ name: names, m }); return m;
  };
  const sheet = new T.LatheGeometry(new T.CatmullRomCurve3(shape.map(([x, y]) => V(x, y))).getPoints(60).map(v => new T.Vector2(Math.max(0, v.x) + 0.004, v.y)), 60), onTorso = (name, where) => { glowing(name, sheet.clone(), torso, where).scale.z = 0.72; };
  onTorso('chest', (x, y, z) => within(y, 0.3, 0.43, 0.035) * fade(z, 0.05, 0.13) * (1 - 0.5 * fade(0.03 - Math.abs(x), 0, 0.03)) * (1 - fade(Math.abs(x), 0.12, 0.2)));
  onTorso('abs', (x, y, z) => within(y, 0.02, 0.24, 0.03) * fade(z, 0.08, 0.14) * (1 - fade(Math.abs(x), 0.06, 0.12)));
  onTorso('upperback', (x, y, z) => within(y, 0.26, 0.44, 0.04) * fade(-z, 0.04, 0.13) * (1 - fade(Math.abs(x), 0.13, 0.2)));
  onTorso('lowerback', (x, y, z) => within(y, 0, 0.18, 0.035) * fade(-z, 0.07, 0.13) * (1 - fade(Math.abs(x), 0.07, 0.13)));
  const onLimb = (r0, r1, long, k) => { const g = taper(r0 * k, r1 * k, long, 20), h = new T.Group(); root.add(h); return (name, where) => glowing(name, g.clone(), h, where) && h; };
  const sleeved = new T.LatheGeometry([...Array(41)].map((_, i) => { const y = (i / 40 - 0.5) * UPPER; return new T.Vector2(y < 0 ? 0.08 : Math.max(0.0565, Math.sqrt(Math.max(0, 0.0064 - y * y))), y); }), 28); // over the sleeve, then over the bare arm
  const bottom = glowing('glutes', new T.SphereGeometry(1, 40, 28), torso, (x, y, z) => fade(-z, 0.15, 0.6) * (1 - fade(y, 0.1, 0.5)) * (0.55 + 0.45 * fade(Math.abs(x), 0, 0.2))); bottom.scale.set(0.176, 0.124, 0.13); bottom.position.y = -0.07;
  const armLit = arms.map(() => { const h = new T.Group(); root.add(h); for (const [name, sign] of [['biceps', 1], ['triceps', -1]]) glowing(name, sleeved.clone(), h, (x, y, z) => within(y, -0.07, 0.1, 0.035) * fade(sign * z, -0.01, 0.045)); return { h, cap: glowing('shoulders', new T.SphereGeometry(0.083, 28, 20), root, (x, y) => fade(y, -0.05, 0.03)) }; });
  const legLit = legs.map(() => {
    const on = onLimb(0.087, 0.068, THIGH, 1.05), low = onLimb(0.068, 0.05, SHIN, 1.07); let h; // y = -0.2 is the hip
    for (const [name, sign, a, b] of [['quads', 1, -0.07, 0.15], ['hamstrings', -1, -0.06, 0.15], ['hipflexors', 1, -0.21, -0.14], ['glutes', -1, -0.27, -0.14]]) h = on(name, (x, y, z) => within(y, a, b, 0.035) * fade(sign * z, -0.005, 0.055));
    return { h, calf: low('calves', (x, y, z) => within(y, -0.14, 0.04, 0.04) * fade(-z, -0.005, 0.045)) };
  });
  let wanted = '';
  function light(main = '', also = '') { const key = main + '|' + also; if (key === wanted) return; wanted = key; const a = main.split(' '), b = also.split(' '); for (const l of lights) { l.level = a.includes(l.name) ? 1 : b.includes(l.name) ? 0.5 : 0; l.m.visible = l.level > 0; } look.shirt.color.copy(lights.some(l => l.level) ? DARK : SHIRT); } // as on the flat figure, a darker shirt lets the blue show
  const glow = k => { for (const l of lights) if (l.level) l.m.material.opacity = l.level * k; };
  // Turns a limb's patches so that z is the front of that limb, however it is bent.
  function dress(h, a, b, p, long) {
    const d = b.clone().sub(a), n = d.length() || 1; d.divideScalar(n); const right = new T.Vector3().crossVectors(p.up, p.front), z = new T.Vector3().crossVectors(d, right);
    if (z.lengthSq() < 0.05) z.copy(p.front).addScaledVector(d, -p.front.dot(d)); z.normalize(); turn(h, new T.Vector3().crossVectors(d, z), d, z); h.position.copy(a).add(b).multiplyScalar(0.5); h.scale.y = n / long;
  }

  function put(p, { fists = false, headFront, headUp, palms } = {}) {
    turn(torso, new T.Vector3().crossVectors(p.up, p.front).normalize(), p.up, p.front); torso.position.copy(p.P);
    const u = headUp || p.H.clone().sub(p.S).normalize(), f = (headFront || p.front).clone(); f.addScaledVector(u, -f.dot(u)).normalize();
    head.position.copy(p.H); turn(head, new T.Vector3().crossVectors(u, f), u, f);
    stick(neck, p.S.clone().addScaledVector(p.up, -0.03), p.H.clone().addScaledVector(u, -0.1), 0.16);
    p.arms.forEach((a, i) => {
      const r = arms[i]; stick(r.upper, a.from, a.mid, UPPER); stick(r.fore, a.mid, a.end, FORE); stick(r.sleeve, a.from, a.from.clone().lerp(a.mid, 0.48), 0.13);
      dress(armLit[i].h, a.from, a.mid, p, UPPER); armLit[i].cap.position.copy(a.from); armLit[i].cap.quaternion.setFromUnitVectors(Y, a.from.clone().sub(a.mid).normalize());
      const d = a.end.clone().sub(a.mid).normalize(), planted = a.end.y < 0.07 && a.low > 0.5; let y = d, z = (palms || p.front).clone();
      if (planted) { y = V(p.H.x < p.P.x ? -1 : 1, 0, 0); if (p.up.y > -0.2 && faceUp(p)) y = d.clone().setY(0).normalize(); z = V(0, -1, 0); }
      z.addScaledVector(y, -z.dot(y)); if (z.lengthSq() < 1e-4) z.set(0, 0, 1).addScaledVector(y, -y.z); z.normalize(); let x = new T.Vector3().crossVectors(y, z);
      turn(r.hand, x, y, z); r.hand.position.copy(a.end); const right = new T.Vector3().crossVectors(p.up, p.front).dot(a.from.clone().sub(p.S)) > 0; r.open.scale.x = (right ? -1 : 1) * (planted ? -1 : 1) || 1; r.open.visible = !fists; r.fist.visible = fists;
    });
    p.legs.forEach((l, i) => {
      const r = legs[i]; stick(r.thigh, l.from, l.mid, THIGH); stick(r.shin, l.mid, l.end, SHIN); dress(legLit[i].h, l.from, l.mid, p, THIGH); dress(legLit[i].calf, l.mid, l.end, p, SHIN); const z = l.toe.clone(), y = l.mid.clone().sub(l.end).normalize(); y.addScaledVector(z, -y.dot(z)); if (y.lengthSq() < 0.02) y.set(0, 1, 0).addScaledVector(z, -z.y); y.normalize();
      turn(r.foot, new T.Vector3().crossVectors(y, z), y, z); r.foot.position.copy(l.end);
    });
  }
  const faceUp = p => p.front.y > 0.5;

  // Standing and facing you. t is in seconds and stops when nothing should move.
  function portrait(mood, t, loud = 0, life = 1) {
    const breath = Math.sin(t * 1.5) * 0.004 * life, up = V(Math.sin(t * 0.8) * 0.012 * life, 1, 0).normalize(), P = V(0, 0, 0), S = up.clone().multiplyScalar(TORSO + breath);
    const nod = mood === 'talk' || mood === 'live' ? loud * 0.05 : 0, lean = mood === 'gentle' ? 0.12 : mood === 'cheer' ? Math.sin(t * 5) * 0.05 * life : Math.sin(t * 1.1) * 0.035 * life, hu = V(lean, 1, 0.02 + nod).normalize(), H = S.clone().addScaledVector(hu, NECK);
    const side = V(1, 0, 0), arms = [-1, 1].map(s => { const from = S.clone().add(V(s * SHOULDER, -0.05, 0)); return { sign: s, low: 0, from, mid: from.clone().add(V(s * 0.055, -UPPER * 0.97, -0.02)), end: from.clone().add(V(s * 0.05, -UPPER - FORE * 0.93, 0.07)) }; });
    const to = (a, x, y, z, x2, y2, z2) => { a.mid.copy(a.from).add(V(x, y, z).setLength(UPPER)); a.end.copy(a.mid).add(V(x2, y2, z2).setLength(FORE)); };
    if (mood === 'wave') { const w = Math.sin(t * 6) * 0.32 * life; to(arms[1], 0.8, 0.12, 0.22, 0.1 + w, 1, 0.12); }
    if (mood === 'cheer') for (const a of arms) { const w = Math.sin(t * 5 + (a.sign > 0 ? 0 : 0.5)) * 0.14 * life; to(a, a.sign * (0.85 + w), 0.5 + w, 0.1, a.sign * (0.02 - w), 1, 0.05); }
    if (mood === 'talk') { const w = Math.sin(t * 2.4) * 0.12 * life; to(arms[1], 0.35, -1, 0.1, 0.1 + w, 0.75 + w, 0.75); }
    const legs = [-1, 1].map(s => ({ from: V(s * HIP, 0, 0), mid: V(s * HIP, -THIGH, 0.01), end: V(s * HIP, -THIGH - SHIN, 0), toe: V(0, 0, 1) }));
    put({ P, S, H, up, front: V(0, 0, 1), side, arms, legs }, { fists: mood === 'cheer', headUp: hu, headFront: V(Math.sin(t * 0.7) * 0.13 * life, -nod, 1), palms: V(0, 0, 1) });
    const blink = life && t % 4.3 > 4.16; face(mood, mood === 'live' ? loud : mood === 'gentle' ? 0 : mood === 'talk' ? 0.55 + Math.sin(t * 7) * 0.25 * life : mood === 'cheer' ? 1 : 0.92, blink);
    return H;
  }
  return { root, look, light, glow, put(p) { put(p); face('live', 0, false); }, portrait };
}
