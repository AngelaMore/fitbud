// Made-up people for testing the rep counter: a stick body in metres, seen by a camera from any side. Down is positive and z points away.
const S = Math.sin, C = Math.cos, rad = d => d * Math.PI / 180, add = (a, b) => a.map((v, i) => v + b[i]);
const X = { L: 1, R: -1 };
// Someone on their feet, facing the camera. bend is the knee angle away from straight for each leg, lean is the back.
function standing({ bend = 0, lean = 0, arms = 'down', spread = 0.1, lift = [0, 0], tilt = 0, lunge = 0 } = {}) {
  const b = rad(bend / 2), hipY = lunge ? -(0.86 - 0.3 * lunge) : -0.84 * C(b) - 0.02, hipZ = lunge ? 0.2 * lunge : 0.42 * S(b) * 0.8, up = 0.5, j = {};
  const s = [S(rad(tilt)) * up, hipY - up * C(rad(lean)) * C(rad(tilt)), hipZ - up * S(rad(lean))];
  for (const [side, i] of [['L', 0], ['R', 1]]) {
    const x = X[side]; j['h' + side] = [x * 0.1, hipY, hipZ]; j['s' + side] = add(s, [x * 0.18, 0, 0]);
    j['a' + side] = [x * spread, -0.02, 0]; j['k' + side] = [x * (0.1 + spread) / 2, -0.02 - 0.42 * C(b), -0.42 * S(b)];
    if (lift[i]) { const a = rad(90 * lift[i]); j['k' + side] = [x * 0.1, hipY + 0.42 * C(a), hipZ - 0.42 * S(a)]; j['a' + side] = add(j['k' + side], [0, 0.4, 0.05]); }
    if (lunge) { j['k' + side] = i ? [x * 0.1, -0.44 + 0.34 * lunge, 0.2 * lunge + 0.05] : [x * 0.1, -0.44, -0.12 * lunge]; j['a' + side] = i ? [x * 0.1, -0.05, 0.6 * lunge] : [x * 0.1, -0.02, 0]; }
    const reach = { down: [x * 0.05, 0.28, 0], up: [x * 0.12, -0.27, 0], front: [0, 0.02, -0.28] }[arms] ?? [x * (0.05 + 0.2 * S(rad(arms * 180))), 0.28 * C(rad(arms * 180)), 0];
    j['e' + side] = add(j['s' + side], reach); j['w' + side] = add(j['e' + side], reach);
  }
  return j;
}
// Head to the left. high is how far the shoulders are from the floor, elbow bends as they come down.
function plank({ low = 0, hipDrop = 0, knee = [0, 0] } = {}) {
  const j = {}, sy = -0.55 + 0.33 * low;
  for (const [side, i] of [['L', 0], ['R', 1]]) {
    const z = X[side]; j['s' + side] = [-0.5, sy, z * 0.18]; j['h' + side] = [0, sy * 0.62 - 0.02 + hipDrop, z * 0.1]; j['k' + side] = [0.42, sy * 0.35 - 0.02 + hipDrop / 2, z * 0.1]; j['a' + side] = [0.84, -0.06, z * 0.1];
    if (knee[i]) { j['k' + side] = [0.42 - 0.72 * knee[i], sy * 0.35 + 0.02, z * 0.1]; j['a' + side] = [0.84 - 0.66 * knee[i], -0.06, z * 0.1]; }
    j['w' + side] = [-0.5, -0.02, z * 0.2]; const d = -0.02 - sy, out = Math.sqrt(Math.max(0, 0.275 ** 2 - (d / 2) ** 2)); j['e' + side] = [-0.5 + out, sy + d / 2, z * 0.2];
  }
  return j;
}
// On the back, knees bent. curl lifts the shoulders and hips lifts the hips.
function lying({ curl = 0, hips = 0 } = {}) {
  const j = {}, a = rad(28 * curl);
  for (const side of ['L', 'R']) {
    const z = X[side], hy = -0.1 - 0.26 * hips; j['h' + side] = [0, hy, z * 0.1]; j['s' + side] = [-0.5 * C(a), -0.1 - 0.5 * S(a), z * 0.18]; j['k' + side] = [0.3, -0.42, z * 0.1]; j['a' + side] = [0.36, -0.02, z * 0.1];
    j['e' + side] = add(j['s' + side], [0.2, 0.04, z * 0.05]); j['w' + side] = add(j['e' + side], [0.22, 0, 0]);
  }
  return j;
}
const AT = { s: 11, e: 13, w: 15, h: 23, k: 25, a: 27 };
// yaw turns the person: 0 faces the camera, 90 is from the side. shake is how unsure the points are, in metres.
export function seen(j, { yaw = 0, shake = 0, size = 0.42, x = 0.5, y = 0.92, random = () => 0.5 } = {}) {
  const c = C(rad(yaw)), s = S(rad(yaw)), blur = () => (random() - 0.5) * 2 * shake, real = Array.from({ length: 33 }, () => [0, 0, 0, 1]), flat = Array.from({ length: 33 }, () => [0.5, 0.2, 0, 1]);
  const mid = [0, 1, 2].map(i => (j.hL[i] + j.hR[i]) / 2);
  for (const [name, p] of Object.entries(j)) {
    const i = AT[name[0]] + (name[1] === 'R' ? 1 : 0), q = [p[0] * c + p[2] * s + blur(), p[1] + blur(), -p[0] * s + p[2] * c + blur() * 2];
    real[i] = [...q.map((v, n) => v - mid[n]), 0.99]; flat[i] = [x + q[0] * size / 0.75, y + q[1] * size, q[2], 0.99];
  }
  return { real, flat, wide: 0.75 };
}
export const POSES = {
  squats: k => standing({ bend: 105 * k, lean: 30 * k, arms: 'front' }), squathold: k => standing({ bend: 100 * k, lean: 28 * k, arms: 'front' }),
  reverselunges: k => standing({ lunge: k }), jumpingjacks: k => standing({ spread: 0.1 + 0.28 * k, arms: 0.85 * k }),
  highknees: k => standing({ lift: [Math.max(0, -k), Math.max(0, k)] }), march: k => standing({ lift: [Math.max(0, -k) * 0.7, Math.max(0, k) * 0.7] }), sidebends: k => standing({ tilt: 24 * k }),
  pushups: k => plank({ low: k }), widepushups: k => plank({ low: k }), climbers: k => plank({ knee: [Math.max(0, -k), Math.max(0, k)] }),
  crunches: k => lying({ curl: k }), bridge: k => lying({ hips: k }), plank: k => plank({ hipDrop: -0.3 * (1 - k) }),
  still: () => standing(), hinge: k => standing({ lean: 80 * k }), wave: k => standing({ arms: 0.9 * k })
};
export const PAIRED = new Set(['highknees', 'march', 'sidebends', 'climbers']); // k goes from -1 to 1, one side and then the other
// Runs a move for some reps. each is the length of one there-and-back in ms, deep how far they go.
export function act(set, pose, { reps = 10, each = 2000, deep = 1, from = 0, fps = 11, ...view } = {}) {
  let seed = 7; const random = () => (seed = seed * 16807 % 2147483647) / 2147483647, got = []; let now = from;
  for (const end = from + reps * each + 400; now < end; now += 1000 / fps) {
    const t = Math.min(1, (now - from) / (reps * each)) * reps, wave = PAIRED.has(pose) ? S(t * Math.PI) : (1 - C(t * 2 * Math.PI)) / 2;
    const r = set.see(seen(POSES[pose](wave * deep), { random, ...view }), now); if (r) got.push(r);
  }
  return { now, got };
}
