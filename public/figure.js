import { mountGlow } from './glow.js';
// Each move is two drawn poses; the figure glides between them so you can copy it.
// Joints: h head, s shoulder, p hip, then elbow/hand (a,b) and knee/ankle (a,b).
const lying = { h: [60, 180], s: [90, 188], p: [172, 188] };
const bent = { ka: [208, 146], fa: [230, 196], kb: [202, 148], fb: [222, 197] };
export const POSES = {
  march: [
    { h: [160, 42], s: [160, 76], p: [160, 124], ka: [190, 122], fa: [188, 160], kb: [159, 162], fb: [159, 200], ea: [142, 98], ha: [160, 112], eb: [180, 96], hb: [186, 72] },
    { h: [160, 42], s: [160, 76], p: [160, 124], ka: [159, 162], fa: [159, 200], kb: [190, 122], fb: [188, 160], ea: [180, 96], ha: [186, 72], eb: [142, 98], hb: [160, 112] }],
  sidebends: [
    { h: [122, 52], s: [140, 80], p: [160, 126], ka: [147, 163], fa: [143, 200], kb: [173, 163], fb: [177, 200], ea: [128, 106], ha: [130, 134], eb: [146, 48], hb: [118, 24] },
    { h: [198, 52], s: [180, 80], p: [160, 126], ka: [147, 163], fa: [143, 200], kb: [173, 163], fb: [177, 200], ea: [174, 48], ha: [202, 24], eb: [192, 106], hb: [190, 134] }],
  deadbug: [
    { ...lying, ka: [174, 146], fa: [214, 146], kb: [212, 172], fb: [254, 182], ea: [92, 156], ha: [92, 124], eb: [62, 158], hb: [32, 164] },
    { ...lying, ka: [212, 172], fa: [254, 182], kb: [174, 146], fb: [214, 146], ea: [62, 158], ha: [32, 164], eb: [92, 156], hb: [92, 124] }],
  crunches: [
    { ...lying, ...bent, ea: [92, 158], ha: [66, 164], eb: [88, 160], hb: [62, 166] },
    { h: [84, 142], s: [104, 168], p: [172, 188], ...bent, ea: [116, 138], ha: [90, 128], eb: [112, 140], hb: [86, 130] }],
  heeltaps: [
    { h: [72, 162], s: [98, 180], p: [172, 188], ...bent, ea: [142, 184], ha: [184, 194], eb: [148, 190], hb: [212, 194] },
    { h: [72, 162], s: [98, 180], p: [172, 188], ...bent, ea: [148, 190], ha: [212, 194], eb: [142, 184], hb: [184, 194] }],
  plank: [
    { h: [62, 128], s: [94, 146], p: [184, 158], ka: [236, 170], fa: [286, 188], kb: [234, 172], fb: [282, 190], ea: [94, 192], ha: [58, 194], eb: [98, 192], hb: [62, 194] },
    { h: [62, 125], s: [94, 143], p: [184, 156], ka: [236, 169], fa: [286, 188], kb: [234, 171], fb: [282, 190], ea: [94, 192], ha: [58, 194], eb: [98, 192], hb: [62, 194] }],
  climbers: [
    { h: [64, 98], s: [94, 120], p: [184, 142], ka: [146, 164], fa: [180, 184], kb: [236, 164], fb: [286, 190], ea: [94, 156], ha: [92, 194], eb: [98, 156], hb: [98, 194] },
    { h: [64, 98], s: [94, 120], p: [184, 142], ka: [236, 164], fa: [286, 190], kb: [146, 164], fb: [180, 184], ea: [94, 156], ha: [92, 194], eb: [98, 156], hb: [98, 194] }],
  cobra: [
    { h: [80, 170], s: [108, 182], p: [182, 190], ka: [234, 192], fa: [288, 194], kb: [234, 192], fb: [288, 194], ea: [120, 176], ha: [92, 194], eb: [122, 178], hb: [96, 194] },
    { h: [92, 112], s: [112, 140], p: [182, 188], ka: [234, 192], fa: [288, 194], kb: [234, 192], fb: [288, 194], ea: [120, 168], ha: [98, 194], eb: [122, 168], hb: [102, 194] }],
  kneestochest: [
    { ...lying, ka: [176, 144], fa: [216, 156], kb: [172, 146], fb: [212, 158], ea: [122, 166], ha: [168, 146], eb: [120, 168], hb: [164, 148] },
    { ...lying, ka: [146, 148], fa: [188, 146], kb: [142, 150], fb: [184, 148], ea: [106, 160], ha: [142, 146], eb: [104, 162], hb: [138, 148] }],
  childspose: [
    { h: [112, 182], s: [140, 168], p: [226, 162], ka: [176, 194], fa: [244, 196], kb: [172, 194], fb: [240, 196], ea: [102, 190], ha: [62, 196], eb: [106, 190], hb: [66, 196] },
    { h: [112, 184], s: [140, 171], p: [226, 164], ka: [176, 194], fa: [244, 196], kb: [172, 194], fb: [240, 196], ea: [102, 190], ha: [60, 196], eb: [106, 190], hb: [64, 196] }]
};
const stand = { h: [160, 42], s: [160, 76], p: [160, 124], ka: [152, 162], fa: [150, 200], kb: [168, 162], fb: [170, 200] };
const high = { h: [64, 98], s: [94, 120], p: [184, 148], ka: [236, 168], fa: [286, 188], kb: [234, 170], fb: [282, 190], ea: [94, 156], ha: [92, 194], eb: [98, 156], hb: [98, 194] };
const fours = { h: [72, 124], s: [102, 136], p: [184, 140], ka: [184, 192], fa: [234, 194], kb: [188, 192], fb: [238, 194], ea: [104, 166], ha: [102, 194], eb: [108, 166], hb: [106, 194] };
const low = { h: [150, 87], s: [158, 120], p: [178, 164], ka: [140, 168], fa: [160, 200], kb: [146, 168], fb: [168, 200], ea: [130, 122], ha: [102, 118], eb: [132, 126], hb: [104, 124] };
Object.assign(POSES, {
  armcircles: [
    { ...stand, ea: [130, 78], ha: [104, 76], eb: [190, 78], hb: [216, 76] },
    { ...stand, ea: [138, 54], ha: [118, 32], eb: [182, 54], hb: [202, 32] }],
  jumpingjacks: [
    { ...stand, ka: [156, 162], fa: [155, 200], kb: [164, 162], fb: [165, 200], ea: [142, 98], ha: [136, 124], eb: [178, 98], hb: [184, 124] },
    { ...stand, ka: [140, 160], fa: [122, 198], kb: [180, 160], fb: [198, 198], ea: [130, 52], ha: [122, 22], eb: [190, 52], hb: [198, 22] }],
  highknees: [
    { ...stand, ka: [194, 108], fa: [190, 148], kb: [158, 162], fb: [156, 200], ea: [140, 98], ha: [160, 108], eb: [182, 94], hb: [188, 68] },
    { ...stand, ka: [158, 162], fa: [156, 200], kb: [194, 108], fb: [190, 148], ea: [182, 94], ha: [188, 68], eb: [140, 98], hb: [160, 108] }],
  squats: [{ ...stand, ka: [158, 162], fa: [160, 200], kb: [164, 162], fb: [168, 200], ea: [134, 90], ha: [106, 90], eb: [136, 94], hb: [108, 96] }, low],
  squathold: [low, { ...low, h: [150, 84], s: [158, 117], p: [178, 161], ea: [130, 119], ha: [102, 115], eb: [132, 123], hb: [104, 121] }],
  reverselunges: [
    { h: [150, 42], s: [150, 76], p: [150, 124], ka: [144, 162], fa: [138, 200], kb: [154, 162], fb: [156, 200], ea: [132, 98], ha: [148, 118], eb: [170, 98], hb: [154, 118] },
    { h: [168, 68], s: [170, 102], p: [172, 150], ka: [136, 162], fa: [138, 200], kb: [190, 184], fb: [226, 194], ea: [152, 124], ha: [168, 144], eb: [190, 124], hb: [174, 144] }],
  bridge: [
    { ...lying, ...bent, ea: [124, 194], ha: [160, 197], eb: [120, 196], hb: [154, 198] },
    { ...lying, ...bent, p: [164, 153], ea: [124, 194], ha: [160, 197], eb: [120, 196], hb: [154, 198] }],
  calfraises: [
    { ...stand, ea: [142, 98], ha: [148, 124], eb: [178, 98], hb: [172, 124] },
    { h: [160, 34], s: [160, 68], p: [160, 116], ka: [153, 154], fa: [150, 192], kb: [167, 154], fb: [170, 192], ea: [142, 90], ha: [148, 116], eb: [178, 90], hb: [172, 116] }],
  superman: [
    { h: [64, 180], s: [96, 188], p: [182, 190], ka: [234, 192], fa: [286, 194], kb: [232, 194], fb: [282, 196], ea: [56, 194], ha: [20, 196], eb: [60, 196], hb: [24, 198] },
    { h: [68, 158], s: [98, 174], p: [182, 190], ka: [232, 180], fa: [280, 164], kb: [230, 184], fb: [276, 170], ea: [60, 158], ha: [24, 144], eb: [64, 162], hb: [28, 150] }],
  birddog: [fours, { ...fours, eb: [66, 130], hb: [28, 124], ka: [236, 138], fa: [286, 134] }],
  catcow: [{ ...fours, h: [68, 112], s: [102, 138], p: [184, 134] }, { ...fours, h: [82, 164], s: [102, 128], p: [184, 142] }],
  pushups: [high, { ...high, h: [62, 156], s: [94, 166], p: [184, 176], ka: [236, 184], fa: [286, 192], kb: [234, 185], fb: [282, 193], ea: [126, 164], eb: [128, 168] }],
  shouldertaps: [{ ...high, eb: [116, 148], hb: [96, 124] }, { ...high, ea: [116, 148], ha: [96, 124] }],
  floorangels: [
    { ...lying, ...bent, ea: [126, 176], ha: [160, 178], eb: [122, 180], hb: [156, 182] },
    { ...lying, ...bent, ea: [58, 160], ha: [24, 172], eb: [54, 164], hb: [20, 178] }],
  hipflexor: [
    { h: [176, 82], s: [176, 116], p: [176, 164], ka: [140, 164], fa: [136, 200], kb: [196, 196], fb: [232, 198], ea: [158, 138], ha: [172, 158], eb: [194, 138], hb: [180, 158] },
    { h: [166, 86], s: [164, 120], p: [164, 168], ka: [128, 166], fa: [136, 200], kb: [196, 196], fb: [232, 198], ea: [146, 142], ha: [160, 162], eb: [182, 142], hb: [168, 162] }]
});
POSES.widepushups = POSES.pushups;
// Easier versions, named easy_ and then the move. Knees go down, jumps become steps, and most others move half as far.
const part = (A, B, k) => Object.fromEntries(Object.keys(A).map(j => [j, [0, 1].map(i => A[j][i] + (B[j][i] - A[j][i]) * k)]));
const kneel = { ka: [232, 194], fa: [268, 176], kb: [228, 195], fb: [264, 180] };
for (const m of ['armcircles', 'sidebends', 'crunches', 'heeltaps', 'cobra', 'squats', 'reverselunges', 'bridge', 'calfraises', 'floorangels', 'catcow', 'hipflexor', 'childspose', 'march']) POSES['easy_' + m] = [POSES[m][0], part(...POSES[m], 0.5)];
const only = (m, joints) => { const [A, B] = POSES[m]; return [A, { ...A, ...Object.fromEntries(joints.map(j => [j, B[j]])) }]; };
Object.assign(POSES, {
  easy_highknees: POSES.march,
  easy_jumpingjacks: [{ ...stand, ea: [142, 98], ha: [136, 124], eb: [178, 98], hb: [184, 124] }, { ...stand, kb: [180, 160], fb: [198, 198], ea: [138, 78], ha: [112, 72], eb: [182, 78], hb: [208, 72] }],
  easy_plank: POSES.plank.map(p => ({ ...p, p: [176, 168], ...kneel })),
  easy_pushups: [{ ...high, p: [178, 158], ...kneel }, { ...high, h: [64, 150], s: [94, 160], p: [178, 176], ea: [126, 164], eb: [128, 168], ...kneel }],
  easy_widepushups: [{ ...high, p: [178, 158], ...kneel }, { ...high, h: [64, 126], s: [94, 142], p: [178, 168], ea: [116, 162], eb: [118, 166], ...kneel }],
  easy_shouldertaps: POSES.shouldertaps.map(p => ({ ...p, p: [178, 158], ...kneel })),
  easy_climbers: [{ ...high }, { ...high, ka: [146, 164], fa: [180, 184] }],
  easy_squathold: POSES.squathold.map(p => part(POSES.squats[0], p, 0.6)),
  easy_deadbug: only('deadbug', ['ka', 'fa', 'kb', 'fb']), easy_birddog: only('birddog', ['ka', 'fa']), easy_superman: only('superman', ['h', 's', 'ea', 'ha', 'eb', 'hb']),
  easy_kneestochest: [{ ...lying, ka: [176, 144], fa: [216, 156], kb: [212, 172], fb: [254, 182], ea: [122, 166], ha: [168, 146], eb: [120, 168], hb: [164, 148] }, { ...lying, ka: [146, 148], fa: [188, 146], kb: [212, 172], fb: [254, 182], ea: [106, 160], ha: [142, 146], eb: [104, 162], hb: [138, 148] }]
});
POSES.rest = [{ ...POSES.childspose[0] }, { ...POSES.childspose[1] }];

const PARTS = [['s', 'eb', 'hb', 'skin2', 13], ['p', 'kb', 'fb', 'leg2', 19], ['s', 'p', null, 'top', 30], ['p', 'ka', 'fa', 'leg', 19], ['s', 'ea', 'ha', 'skin', 13]];
export const hasFigure = m => Object.hasOwn(POSES, m);
// still: one picture that never moves, for lists. muscles: light up the ones that work.
export function mountFigure(svg, { still: fixed = false, muscles = false } = {}) {
  const NS = 'http://www.w3.org/2000/svg';
  const mk = (tag, cls, to = svg) => { const e = document.createElementNS(NS, tag); e.setAttribute('class', cls); to.append(e); return e; };
  const mat = mk('rect', 'mat'); for (const [k, v] of Object.entries({ x: 14, y: 204, width: 292, height: 9, rx: 4.5 })) mat.setAttribute(k, v);
  const limbs = PARTS.map(([a, b, c, cls, w]) => { const e = mk('polyline', 'limb ' + cls); e.style.strokeWidth = w; return [e, a, b, c]; });
  const head = mk('g', 'head'); mk('circle', 'face', head).setAttribute('r', 18);
  mk('path', 'hair', head).setAttribute('d', 'M-18.5 -2A18.5 18.5 0 0 1 18.5 -2Z');
  const band = mk('rect', 'band', head); for (const [k, v] of Object.entries({ x: -19, y: -5, width: 38, height: 7, rx: 2 })) band.setAttribute(k, v);
  const glow = muscles && mountGlow(svg, mk, limbs[4][0], head);
  // Moves on the floor need less height, so they are drawn larger.
  const fit = m => { const top = Math.min(62, ...POSES[m].flatMap(p => Object.entries(p).map(([j, [, y]]) => y - (j === 'h' ? 26 : 14)))); svg.setAttribute('viewBox', `10 ${top} 300 ${218 - top}`); };
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let move = 'march', frozen = false, now3d; svg.dataset.fig = fixed ? 'still' : 'live'; svg.fig = () => now3d;
  const draw = now => {
    const [A, B] = POSES[move], slow = ['plank', 'childspose', 'rest', 'cobra', 'kneestochest', 'squathold', 'hipflexor'].includes(move.replace('easy_', '')) ? 5000 : ['jumpingjacks', 'highknees'].includes(move) ? 1100 : 2600;
    if (!frozen) {
      const raw = fixed ? 1 : (1 - Math.cos((now % slow) / slow * 2 * Math.PI)) / 2;
      const k = still.matches ? Math.round(raw) : raw;
      now3d = { move, A, B, k, beat: fixed || still.matches ? undefined : (now % slow) / slow }; if (svg.classList.contains('deep')) return fixed || requestAnimationFrame(draw); // scene3d.js shows this one
      const at = j => [A[j][0] + (B[j][0] - A[j][0]) * k, A[j][1] + (B[j][1] - A[j][1]) * k];
      for (const [e, a, b, c] of limbs) e.setAttribute('points', [a, b, c].filter(Boolean).map(j => at(j).join()).join(' '));
      if (glow) glow.draw(at, still.matches ? 1 : k);
      const [x, y] = at('h'), [sx, sy] = at('s'); head.setAttribute('transform', `translate(${x} ${y}) rotate(${Math.atan2(y - sy, x - sx) * 180 / Math.PI + 90})`);
    }
    if (!fixed) requestAnimationFrame(draw);
  };
  if (glow) glow.light(move); draw(performance.now()); fit(move);
  return { set(m) { m = POSES[m] ? m : 'rest'; if (m !== move) { move = m; fit(m); if (glow) glow.light(m); if (fixed) draw(0); } }, freeze(v) { frozen = v; } };
}
