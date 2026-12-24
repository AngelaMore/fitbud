// Each move is two drawn poses; the figure glides between them so you can copy it.
// Joints: h head, s shoulder, p hip, then elbow/hand (a,b) and knee/ankle (a,b).
const lying = { h: [60, 180], s: [90, 188], p: [172, 188] };
const bent = { ka: [208, 146], fa: [230, 196], kb: [202, 148], fb: [222, 197] };
const POSES = {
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
POSES.rest = [{ ...POSES.childspose[0] }, { ...POSES.childspose[1] }];

const PARTS = [['s', 'eb', 'hb', 'skin2', 13], ['p', 'kb', 'fb', 'leg2', 19], ['s', 'p', null, 'top', 30], ['p', 'ka', 'fa', 'leg', 19], ['s', 'ea', 'ha', 'skin', 13]];
export function mountFigure(svg) {
  const NS = 'http://www.w3.org/2000/svg';
  svg.setAttribute('viewBox', '0 0 320 216');
  const mk = (tag, cls) => { const e = document.createElementNS(NS, tag); e.setAttribute('class', cls); svg.append(e); return e; };
  const mat = mk('rect', 'mat'); for (const [k, v] of Object.entries({ x: 14, y: 204, width: 292, height: 9, rx: 4.5 })) mat.setAttribute(k, v);
  const limbs = PARTS.map(([a, b, c, cls, w]) => { const e = mk('polyline', 'limb ' + cls); e.style.strokeWidth = w; return [e, a, b, c]; });
  const head = mk('circle', 'head'); head.setAttribute('r', 17);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let move = 'march', frozen = false;
  (function draw(now) {
    const [A, B] = POSES[move], slow = ['plank', 'childspose', 'rest', 'cobra', 'kneestochest'].includes(move) ? 5000 : 2600;
    if (!frozen) {
      const raw = (1 - Math.cos((now % slow) / slow * 2 * Math.PI)) / 2;
      const k = still.matches ? Math.round(raw) : raw;
      const at = j => [A[j][0] + (B[j][0] - A[j][0]) * k, A[j][1] + (B[j][1] - A[j][1]) * k];
      for (const [e, a, b, c] of limbs) e.setAttribute('points', [a, b, c].filter(Boolean).map(j => at(j).join()).join(' '));
      const [x, y] = at('h'); head.setAttribute('cx', x); head.setAttribute('cy', y);
    }
    requestAnimationFrame(draw);
  })(performance.now());
  return { set(m) { move = POSES[m] ? m : 'rest'; }, freeze(v) { frozen = v; } };
}
