// How Josh (and Shanti) stand and move. The body itself is in human.js. Three ways to pose it:
//   exercise(move, A, B, k, beat)  turns the two flat drawings of a move in figure.js into one body with depth, weight and rhythm
//   walk(distance)                 a walking step, with each foot staying where it landed
//   portrait(mood, t, loud)        stands him facing you, for the screens where he talks
// Lengths are in metres. y is up, the floor is y = 0, and z comes towards you.
import * as T from './vendor/three.js';
import { loadHuman } from './human.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
// Lengths of the body on the screen. measure() takes them from the body that was loaded.
let TORSO = 0.52, NECK = 0.2, UPPER = 0.264, FORE = 0.273, THIGH = 0.44, SHIN = 0.459, SHOULDER = 0.2, HIP = 0.1, ANKLE = 0.096, SOLE = 0.155;
function measure(info) {
  const b = Object.fromEntries(info.bones.map(([n, , p]) => [n, V(...p)])), long = (x, y) => b[x].distanceTo(b[y]);
  TORSO = b['arm.L'].y + 0.05 - b.hips.y; NECK = info.eyes.L[1] - b['arm.L'].y - 0.05; UPPER = long('arm.L', 'fore.L'); FORE = long('fore.L', 'hand.L'); THIGH = long('thigh.L', 'shin.L'); SHIN = long('shin.L', 'foot.L'); SHOULDER = b['arm.L'].x * 0.96; HIP = b['thigh.L'].x * 0.92; ANKLE = b['foot.L'].y; SOLE = Math.hypot(b['toes.L'].z - b['foot.L'].z, b['toes.L'].x - b['foot.L'].x); kept.clear();
}

// ---- Where every joint is ----
// Which way he faces in the drawing: 1 right (or up, on his back), -1 left (or down), 0 towards you.
const FACES = { armcircles: 0, sidebends: 0, jumpingjacks: 0, calfraises: 0, march: 1, highknees: 1, deadbug: 1, crunches: 1, heeltaps: 1, kneestochest: 1, bridge: 1, floorangels: 1 };
// Moves where one side works and then the other. 'up' ones pass through both feet down (or both back), 'out' ones through both knees in.
const TURNS = { march: 'up', highknees: 'up', climbers: 'up', deadbug: 'out' };
// How the back bends at each end of a move: 1 is rounded forwards, -1 is arched.
const BACK = { crunches: [0, 0.75], cobra: [-0.1, -0.85], catcow: [-0.55, 0.8], childspose: [0.7, 0.8], rest: [0.7, 0.8], superman: [0, -0.55], kneestochest: [0.1, 0.4], squats: [0, 0.08], squathold: [0.08, 0.08], bridge: [0, -0.12], heeltaps: [0.35, 0.35], hipflexor: [0, -0.15], armcircles: [0, -0.06], jumpingjacks: [0, -0.05], plank: [0.05, 0.05] };
// The rhythm of a move. beat runs from 0 to 1 over one repetition, there and back.
function rhythm(m, beat) {
  const part = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); }, there = (x, a, b, c, d) => part(x, a, b) * (1 - part(x, c, d)), at = x => ((x % 1) + 1) % 1;
  const [a, b, c, d] = { squats: [0.02, 0.52, 0.58, 0.92], reverselunges: [0.02, 0.48, 0.56, 0.94], pushups: [0.02, 0.5, 0.55, 0.88], widepushups: [0.02, 0.5, 0.55, 0.88], crunches: [0.02, 0.36, 0.5, 0.96], bridge: [0.02, 0.36, 0.54, 0.96], calfraises: [0.02, 0.32, 0.5, 0.94], superman: [0.02, 0.36, 0.56, 0.96], birddog: [0.02, 0.4, 0.58, 0.96], jumpingjacks: [0.08, 0.42, 0.58, 0.92], highknees: [0.06, 0.44, 0.56, 0.94], climbers: [0.05, 0.45, 0.55, 0.95], sidebends: [0.03, 0.45, 0.53, 0.95] }[m] || [0, 0.5, 0.5, 1];
  const go = x => there(at(x), a, b, c, d), hops = m === 'jumpingjacks' ? 0.055 : m === 'highknees' ? 0.035 : 0, air = x => { const u = x < 0.5 ? (x - a) / (b - a) : (x - c) / (d - c); return u > 0 && u < 1 ? Math.sin(u * Math.PI) : 0; };
  const loose = ['squats', 'jumpingjacks', 'highknees', 'march', 'armcircles', 'calfraises', 'superman', 'birddog', 'deadbug'].includes(m) ? 0.025 : 0; // free arms follow the body a moment later
  return { k: go(beat), arms: go(beat - loose), hop: hops * air(at(beat)), dip: hops ? 0.028 * (1 - air(at(beat))) ** 2 : 0 };
}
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

function joints(move, A, B, k, beat) {
  const m = base(move), f = faces(move), r = beat === undefined ? { k, arms: k, hop: 0, dip: 0 } : rhythm(m, beat), kind = TURNS[m]; k = r.k;
  const early = Math.min(1, k * 1.9), late = Math.max(0, k * 1.9 - 0.9), of = j => { const arm = j[0] === 'e' || (j[0] === 'h' && j.length > 1), leg = j[0] === 'k' || j[0] === 'f'; if (kind && leg || kind === 'out' && arm) return (j[1] === 'a') === (kind === 'up') ? early : late; return arm ? r.arms : k; };
  const at = j => V(mix(A[j][0], B[j][0], of(j)), -mix(A[j][1], B[j][1], of(j))), low = j => rests(mix(A[j][1], B[j][1], of(j)));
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
  const [c0, c1] = BACK[m] || [0, 0], sideways = m === 'sidebends' ? up.x : m === 'heeltaps' ? (1 - k * 2) * -0.3 : 0;
  const pose = { P, S, H, up, front, side, arms, legs, k, curl: mix(c0, c1, k), sway: -sideways * 0.45, hipRoll: sideways * 0.5, twist: kind === 'up' ? (k - 0.5) * (m === 'climbers' ? 0.1 : -0.35) * f : 0 };

  // Some arms go out to the side, which a drawing from the side can't show.
  const out = (a, x) => side.clone().multiplyScalar(a.sign * x);
  if (['reverselunges', 'hipflexor'].includes(m)) for (const a of arms) { a.mid.copy(a.from).add(out(a, 0.2)).addScaledVector(front, -0.1); reach(a.from, a.mid, a.end, P.clone().addScaledVector(up, 0.07).add(out(a, 0.17)).addScaledVector(front, 0.05), UPPER, FORE); }
  if (kind === 'up' && m !== 'climbers') for (const a of arms) { // elbows bent, swinging against the legs
    const w = (a.sign * f > 0 ? 1 : -1) * f * (r.arms * 2 - 1), swing = 0.12 + w * (m === 'march' ? 0.5 : 0.62), bend = (m === 'march' ? 1.25 : 1.55) + w * 0.25, dir = x => up.clone().multiplyScalar(-Math.cos(x)).addScaledVector(front, Math.sin(x)); a.mid.copy(a.from).addScaledVector(dir(swing), UPPER).add(out(a, 0.05)); a.end.copy(a.mid).addScaledVector(dir(swing + bend), FORE).add(out(a, -0.05)); a.fist = m === 'march' ? 0.55 : 0.85; }
  if (m === 'calfraises') for (const a of arms) { a.mid.add(out(a, 0.05)); a.end.add(out(a, 0.12)); }
  if (m === 'crunches') for (const a of arms) { a.mid.copy(a.from).add(out(a, 0.3)); reach(a.from, a.mid, a.end, H.clone().add(out(a, 0.17)).addScaledVector(front, -0.02), UPPER, FORE); }
  if (m === 'floorangels') for (const a of arms) { const t = mix(0.35, move === m ? 2.65 : 1.55, k), d = up.clone().multiplyScalar(-Math.cos(t)).add(out(a, Math.sin(t))).addScaledVector(front, -0.12).normalize(); a.mid.copy(a.from).addScaledVector(d, UPPER); a.end.copy(a.mid).addScaledVector(d, FORE); a.low = 0; }

  const lying = Math.abs(up.y) < 0.75, faceUp = front.y > 0.5;
  // Set him down: the height, and on the floor also the tilt, at which everything that should touch the floor does.
  const tipped = TIPTOE.includes(m) && !move.startsWith('easy_'), foot = i => tipped ? 0.17 : m === 'calfraises' ? ANKLE + (move === m ? 0.075 : 0.035) * k : ['reverselunges'].includes(m) && i ? mix(ANKLE, 0.175, k) : legs[i].midLow > 0.5 || (lying && !faceUp) ? 0.062 : ANKLE;
  legs.forEach((l, i) => { l.floor = foot(i); });
  const touch = [...arms.flatMap(a => [[a.end, a.low, 0.045], [a.mid, a.midLow, 0.05]]), ...legs.flatMap(l => [[l.end, l.low, l.floor], [l.mid, l.midLow, 0.07]]), [P, low('p'), 0.12], [S, low('s'), 0.12]];
  const lies = Math.abs(up.y) < 0.75; let n = 1e-4, sx = 0, sxx = 0.01, sy = 0, sxy = 0;
  for (const [q, w, r] of touch) { const d = r - q.y; n += w; sx += w * q.x; sxx += w * q.x * q.x; sy += w * d; sxy += w * d * q.x; }
  let tilt = lies ? clamp((n * sxy - sx * sy) / (n * sxx - sx * sx), -0.6, 0.6) : 0, lift = (sy - tilt * sx) / n;
  tilt = Math.atan(tilt); const Z = V(0, 0, 1), all = [P, S, H, ...arms.flatMap(a => [a.from, a.mid, a.end]), ...legs.flatMap(l => [l.from, l.mid, l.end])];
  for (const q of all) { q.applyAxisAngle(Z, tilt); q.y += lift; } for (const d of [up, front, side]) d.applyAxisAngle(Z, tilt);

  // Hands and feet that carry weight are planted exactly.
  const wide = m === 'widepushups' ? 0.42 : 0.23;
  for (const a of arms) if (a.low && a.midLow < 0.9) { const to = a.end.clone(); to.y = mix(to.y, 0.045, a.low); if (m.endsWith('pushups') || ['climbers', 'shouldertaps'].includes(m)) { to.z = a.sign * wide; a.mid.z += a.sign * 0.08; } reach(a.from, a.mid, a.end, to, UPPER, FORE); }
  for (const l of legs) if (l.low) { const to = l.end.clone(); to.y = mix(to.y, l.floor, l.low); reach(l.from, l.mid, l.end, to, THIGH, SHIN); }
  if (m === 'shouldertaps') arms.forEach((a, i) => { const w = clamp((i ? 1 - k : k) * 2 - 1, 0, 1), to = a.end.clone().lerp(arms[1 - i].from.clone().addScaledVector(front, 0.13), w); to.y -= Math.sin(w * Math.PI) * 0.05; reach(a.from, a.mid, a.end, to, UPPER, FORE); });
  // Nothing goes through the floor.
  let deep = 0; for (const [q, r] of [[H, 0.19], [P, 0.11], [S, 0.11], ...arms.map(a => [a.end, 0.03]), ...legs.flatMap(l => [[l.end, 0.055], [l.mid, 0.06]])]) deep = Math.max(deep, r - q.y); if (deep) for (const q of all) q.y += deep;
  if (r.hop || r.dip) { for (const q of all) q.y += r.hop; for (const q of [P, S, H, ...arms.flatMap(a => [a.from, a.mid, a.end]), ...legs.map(l => l.from)]) q.y -= r.dip; for (const l of legs) reach(l.from, l.mid, l.end, l.end.clone(), THIGH, SHIN); }
  // Which way each foot points. On tiptoe the toes stay on the floor and the heel is over them.
  const ball = 0.045, ahead = P.x < S.x ? 1 : -1;
  legs.forEach((l, i) => {
    const u = l.mid.clone().sub(l.end).normalize(), y = l.end.y, drop = clamp((y - ball) / SOLE, 0, 0.96), onToes = tipped || (m === 'reverselunges' && i) || (m === 'hipflexor' && i && false);
    if (m === 'calfraises') { const h = clamp((y - ANKLE) / SOLE, 0, 0.9); l.toe = V(0, -h, Math.sqrt(1 - h * h)); l.bend = Math.asin(h); return; }
    if (onToes && l.low > 0.3) { const h = clamp((y - ball - 0.012) / SOLE, 0, 0.96); l.toe = V(tipped ? ahead * Math.sqrt(1 - h * h) : f * Math.sqrt(1 - h * h), -h, 0); l.up = V(Math.sign(l.toe.x) * h, Math.sqrt(1 - h * h), 0); l.bend = Math.asin(h) * 0.9; return; }
    l.toe = f ? V(f * u.y, -f * u.x) : V(0, 0, 1).addScaledVector(u, -u.z); if (l.low > 0.5 && y < ANKLE + 0.02 && Math.abs(u.y) > 0.35 && l.midLow < 0.5) { l.toe = f ? V(f, 0, 0) : V((l.end.x - P.x) * 0.9, 0, 1).normalize(); return; }
    const least = (0.03 - y + (l.midLow > 0.5 || lying ? 0.02 : 0)) / SOLE; if (l.toe.y < least) { const x = l.toe.x || -u.x, z = l.toe.z, flat = Math.hypot(x, z) || 1, h = Math.max(-1, least), r = Math.sqrt(Math.max(0, 1 - h * h)); l.toe.set(x / flat * r, h, z / flat * r); }
    if (f && l.low < 0.5 && !lying) l.toe.applyAxisAngle(V(0, 0, 1), -f * 0.3); l.toe.normalize(); void drop;
  });
  return pose;
}
// Keeps the body in one place between the two ends of a move, and says how much room it needs.
const kept = new Map();
export function exercise(move, A, B, k, beat) {
  let fix = kept.get(move);
  const held = j => rests(A[j][1]) > 0.8 && rests(B[j][1]) > 0.8, anchor = p => { let x = 0, n = 0; p.arms.forEach((a, i) => { if (held(i ? 'hb' : 'ha')) { x += a.end.x; n++; } }); if (!n) p.legs.forEach((l, i) => { if (held(i ? 'fb' : 'fa')) { x += l.end.x; n++; } }); if (held('p')) return p.P.x; return n ? x / n : p.P.x; };
  const points = p => [p.H.clone().add(V(0, 0.22, 0)), p.H.clone().add(V(-0.2, 0, 0)), p.H.clone().add(V(0.2, 0, 0)), p.P, p.S, ...p.arms.flatMap(a => [a.mid, a.end.clone().multiplyScalar(1.04)]), ...p.legs.flatMap(l => [l.mid, l.end.clone().addScaledVector(l.toe, 0.15)])];
  if (!fix) {
    let x0 = 9, x1 = -9, top = 0; const first = anchor(joints(move, A, B, 0));
    for (const q of [0, 0.5, 1]) { const p = joints(move, A, B, q), by = first - anchor(p); for (const v of points(p)) { x0 = Math.min(x0, v.x + by); x1 = Math.max(x1, v.x + by); top = Math.max(top, v.y); } }
    kept.set(move, fix = { first, mid: (x0 + x1) / 2, room: { width: x1 - x0, height: top, lies: top < 1.25 && x1 - x0 > 1 } });
  }
  const p = joints(move, A, B, k, beat), by = fix.first - anchor(p) - fix.mid;
  for (const q of [p.P, p.S, p.H, ...p.arms.flatMap(a => [a.from, a.mid, a.end]), ...p.legs.flatMap(l => [l.from, l.mid, l.end])]) q.x += by;
  p.room = fix.room; return p;
}


// One step after another. distance is how far the road has moved under him, in metres.
const STRIDE = 1.24;
export function walk(distance) {
  const at = x => ((x % 1) + 1) % 1, turn = at(distance / STRIDE), swing = 2 * Math.PI, leg = THIGH + SHIN, height = leg * 0.965 + ANKLE + Math.cos(turn * 2 * swing) * -0.014 , up = V(0.045, 1, 0).normalize(), front = V(1, -0.045, 0).normalize(), side = V(0, 0, 1);
  const P = V(0, height, Math.sin(turn * swing) * -0.014), S = P.clone().addScaledVector(up, TORSO), H = S.clone().addScaledVector(V(0.1, 1, 0).normalize(), NECK);
  const legs = [1, -1].map(sign => { // each foot is on the ground for 60% of its turn
    const u = at(turn + (sign > 0 ? 0 : 0.5)), on = 0.6, half = on * STRIDE / 2, from = P.clone().add(V(0, 0, sign * HIP)), toe = V(1, 0, 0); let x, y = ANKLE, pitch = 0, bend = 0;
    if (u < on) { const q = u / on; x = half * (1 - 2 * q); pitch = q < 0.16 ? 0.3 * (1 - q / 0.16) : q > 0.55 ? -0.78 * ((q - 0.55) / 0.45) ** 1.6 : 0; if (pitch < 0) { y += Math.sin(-pitch) * SOLE * 0.92; x += (1 - Math.cos(pitch)) * SOLE; bend = -pitch * 0.9; } else y += pitch * 0.045; }
    else { const q = (u - on) / (1 - on), e = q * q * (3 - 2 * q); x = -half + 2 * half * e; pitch = mix(-0.78, 0.3, Math.min(1, e * 1.25)); y += Math.sin(0.78) * SOLE * 0.92 * (1 - q) ** 2 + Math.sin(q * Math.PI) * 0.045 + 0.0135 * q; bend = 0.7 * (1 - q) ** 3; x += (1 - Math.cos(0.78)) * SOLE * (1 - q) ** 3; }
    toe.set(Math.cos(pitch), Math.sin(pitch), sign * 0.08); const end = V(x + 0.02, y, sign * HIP * 0.7); const mid = from.clone().add(end).multiplyScalar(0.5).add(V(0.15, 0, 0)); reach(from, mid, end, end.clone(), THIGH, SHIN); return { sign, from, mid, end, toe: toe.normalize(), low: 1, midLow: 0, bend };
  });
  const arms = [1, -1].map(sign => { const w = Math.cos(turn * swing + (sign > 0 ? Math.PI : 0) - 0.25), a = 0.06 + w * 0.42, b = 0.42 + Math.max(0, w) * 0.38, from = S.clone().add(V(0, -0.05, sign * SHOULDER)), mid = from.clone().add(V(Math.sin(a) * UPPER, -Math.cos(a) * UPPER, sign * 0.045)), end = mid.clone().add(V(Math.sin(a + b) * FORE, -Math.cos(a + b) * FORE, sign * -0.005)); return { sign, from, mid, end, low: 0, midLow: 0 }; });
  return { P, S, H, up, front, side, arms, legs, k: 0, curl: 0.05, twist: Math.cos(turn * swing) * 0.12, sway: 0, hipRoll: Math.sin(turn * swing) * -0.04, room: { width: 1.7, height: 1.82, lies: false } };
}

// ---- The two coaches ----
// Smooth wandering, so that nothing repeats like a machine: a sum of waves that never line up.
const drift = (t, a) => (Math.sin(t * 0.71 + a) + Math.sin(t * 1.13 + a * 2.3) * 0.6 + Math.sin(t * 0.37 + a * 4.1) * 0.8) / 2.4;
const FACE = { smile: { smile: 0.5, squint: 0.14, brows: 0.08 }, wave: { smile: 0.62, teeth: 0.4, jaw: 0.08, squint: 0.2, brows: 0.25 }, talk: { smile: 0.25, brows: 0.18 }, live: { smile: 0.28, squint: 0.05 }, gentle: { smile: 0.22, kind: 0.55 }, cheer: { smile: 0.7, teeth: 0.55, jaw: 0.34, squint: 0.35, brows: 0.35 } };
export async function makeJosh(who = 'josh') {
  const man = await loadHuman(who), calmer = man.info.her; let size = man.info;
  // Blinks come at uneven times, sometimes twice. Eyes rest on you, and flick away now and then.
  const blink = (t, life) => { if (!life) return 0; const n = Math.floor(t / 3.7), r = Math.abs(Math.sin(n * 91.7) * 437.5) % 1, at = (t / 3.7 - n) * 3.7 - 0.6 - r * 2.2, one = x => x < 0 || x > 0.24 ? 0 : x < 0.08 ? x / 0.08 : 1 - (x - 0.08) / 0.16; return Math.max(one(at), r > 0.75 ? one(at - 0.34) : 0); };
  const glance = (t, life) => { const n = Math.floor(t / 1.9), r = i => (Math.abs(Math.sin((n + i) * 57.3) * 913.1) % 1) - 0.5; return life ? [r(0) * 0.07 * (n % 4 === 3 ? 3 : 1), r(0.5) * 0.04] : [0, 0]; };

  // memory keeps where he was in this picture, so that he moves from one mood to the next instead of jumping.
  function portrait(mood, t, loud = 0, life = 1, memory = {}, now = 0, eye = [0, 0]) {
    if (size !== current) { measure(size); current = size; } const pace = calmer ? 0.72 : 1, wide = calmer ? 0.8 : 1; t *= pace;
    const breath = Math.sin(t * 1.55) * 0.5 + 0.5, shift = drift(t * 0.55, 1) * life, talking = mood === 'talk' || mood === 'live', speech = mood === 'talk' ? 0.35 + 0.3 * life * Math.abs(Math.sin(t * 5.1) * Math.sin(t * 1.9 + 1)) : loud;
    const bounce = mood === 'cheer' ? Math.abs(Math.sin(t * 4.2)) * 0.03 * life : 0, up = V(shift * 0.022, 1, mood === 'gentle' ? 0.03 : 0).normalize(), P = V(shift * 0.014, bounce, 0), S = P.clone().addScaledVector(up, TORSO + breath * 0.004 * life);
    const tilt = (mood === 'gentle' ? 0.13 : mood === 'wave' ? -0.07 : 0.03) + drift(t * 0.8, 3) * 0.05 * life, nod = (talking ? Math.sin(t * 3.1) * 0.035 * life * Math.min(1, speech * 2) + loud * 0.05 : mood === 'gentle' ? 0.05 : 0) + drift(t * 0.9, 7) * 0.03 * life, hu = V(tilt, 1, nod).normalize(), H = S.clone().addScaledVector(hu, NECK);
    const root = s => S.clone().add(V(s * SHOULDER, -0.05, 0)), arms = [-1, 1].map(s => { const from = root(s); return { sign: s, low: 0, midLow: 0, from, mid: from.clone().add(V(s * 0.075, -UPPER * 0.95, -0.035)), end: from.clone().add(V(s * 0.055, -UPPER - FORE * 0.88, 0.055)), fist: 0.32 }; });
    const to = (a, x, y, z, x2, y2, z2) => { a.mid.copy(a.from).add(V(x, y, z).setLength(UPPER)); a.end.copy(a.mid).add(V(x2, y2, z2).setLength(FORE)); };
    if (mood === 'wave') { const w = Math.sin(t * 6.4) * life, lag = Math.sin(t * 6.4 - 0.7) * life; to(arms[1], 0.36 * wide, -0.78 + w * 0.02, 0.5, 0.2 + w * 0.2, 1, 0.12); arms[1].palm = V(0.05, 0, 1); arms[1].point = V(0.12 + lag * 0.36, 1, 0.1); arms[1].fist = 0.03; }
    if (mood === 'cheer') for (const a of arms) { const w = Math.sin(t * 8.4 + (a.sign > 0 ? 0 : 0.4)) * 0.1 * life; to(a, a.sign * 0.66, 0.5 + w, 0.3, a.sign * (-0.2 - w * 0.4), 1, 0.05); a.fist = 1; a.palm = V(-a.sign * 0.25, 0, 1); }
    if (mood === 'talk') { const beat = Math.sin(t * 2.3) * life, other = drift(t * 1.7, 5) * life; to(arms[1], 0.3 * wide, -1, 0.18, -0.12 + beat * 0.16, 0.62 + other * 0.25, 0.9); arms[1].palm = V(-0.55, 0.65 + beat * 0.25, -0.1); arms[1].fist = 0.16; to(arms[0], -0.28 * wide, -1, 0.1, 0.24, 0.12 + beat * 0.1, 0.95); arms[0].palm = V(0.6, 0.6, 0); arms[0].fist = 0.24; }
    // Arms and face glide to where they should be.
    const f = { ...(FACE[mood] || FACE.smile) }; if (speech > 0.02 && (talking)) { const s = now / 1000 || t, vowel = Math.sin(s * 7.3) * 0.5 + 0.5, lips = Math.sin(s * 11.9 + 1) * 0.5 + 0.5; f.jaw = speech * (0.55 + 0.4 * vowel); f.round = speech * 0.85 * (1 - vowel) * lips; f.wide = speech * 0.5 * vowel * lips; f.teeth = speech * 0.3 * (1 - lips * 0.5); f.brows = (f.brows || 0) + 0.3 * speech * Math.max(0, Math.sin(s * 1.7)); }
    const gone = memory.now === undefined || !life ? 1 : 1 - Math.exp(-Math.min(0.1, (now - memory.now) / 1000) * 9), quick = memory.now === undefined || !life ? 1 : 1 - Math.exp(-Math.min(0.1, (now - memory.now) / 1000) * 26); memory.now = now; let far = 0; memory.arms ||= arms.map(a => ({ mid: a.mid.clone().sub(a.from), end: a.end.clone().sub(a.from) })); memory.face ||= { ...f };
    if (memory.mood !== mood) { memory.mood = mood; memory.turn = now; } const settle = memory.turn && now - memory.turn < 900 ? gone : Math.max(gone, 0.5);
    arms.forEach((a, i) => { const m = memory.arms[i], mid = a.mid.clone().sub(a.from), end = a.end.clone().sub(a.from); m.mid.lerp(mid, settle); m.end.lerp(end, settle); far += m.end.distanceTo(end); a.mid.copy(a.from).add(m.mid); a.end.copy(a.from).add(m.end); if (m.end.distanceTo(end) > 0.12) delete a.palm; });
    for (const n of new Set([...Object.keys(f), ...Object.keys(memory.face)])) { const want = f[n] || 0, had = memory.face[n] || 0; memory.face[n] = had + (want - had) * (talking ? quick : gone); far += Math.abs(want - memory.face[n]) * 0.2; }
    const legs = [-1, 1].map(s => ({ from: V(s * HIP, 0, 0), mid: V(s * HIP, -THIGH, 0.03), end: V(s * HIP * 1.05, -THIGH - SHIN + 0.004, 0), toe: V(s * 0.12, 0, 1).normalize(), low: 0 })); const look = glance(t, life);
    const nose = V(eye[0] * 0.28 + drift(t * 0.6, 2) * 0.12 * life, -nod - eye[1] * 0.12, 1), head = man.put({ P, S, H, up, front: V(shift * 0.05, 0, 1).normalize(), side: V(1, 0, 0), arms, legs, sway: shift * -0.03, hipRoll: shift * 0.05 }, { hands: 0.32, headUp: hu, headFront: nose, breath: breath * 0.045 * life, look: [look[0] + eye[0] * 0.16 - nose.x * 0.6, look[1] - eye[1] * 0.1 + nod * 0.6] });
    man.wear({ ...memory.face, blink: Math.max(blink(t, life), 0) * (1 - (memory.face.squint || 0) * 0.3) }); return { head, moving: far > 0.02 };
  }
  // In a workout: he looks towards you where he can, breathes out on the hard part, and it shows on his face.
  function act(p, t, life = 1, hard = 0) {
    const stands = p.up.y > 0.75, breath = Math.sin(t * 2.6) * 0.5 + 0.5, u = p.H.clone().sub(p.S).normalize(), front = p.front.clone(); if (stands) { front.multiplyScalar(0.85).add(V(0, 0, 0.55)); u.addScaledVector(p.front, -0.12).normalize(); }
    man.put(p, { hands: 0.3, headFront: front, headUp: u, breath: breath * 0.06 * life, look: glance(t, life) }); man.wear({ smile: 0.32 * (1 - hard * 0.6), effort: hard * 0.45, jaw: 0.05 + 0.16 * hard * breath, round: 0.35 * hard * breath, blink: blink(t, life) });
  }
  return { root: man.root, look: man.look, mesh: man.mesh, light: man.light, glow: man.glow, portrait, put: act, ready() { if (size !== current) { measure(size); current = size; } } };
}
let current = null;
