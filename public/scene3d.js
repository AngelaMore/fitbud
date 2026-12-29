// The 3D layer: Josh, the exercises, the big numbers and the things around them, drawn with Three.js over the flat drawings.
// The flat drawings stay in the page: they carry the labels for screen readers, and they show again if 3D is off, missing or slow.
// One hidden WebGL canvas draws every picture, and each picture is copied to its own canvas, so a list of ten costs one context.
// Loose things (floating props, swaying) come to rest after five seconds until you touch the page. Moves, the clock and Josh's mouth go on.
import * as T from './vendor/three.js';
import { exercise, faces, makeJosh, walk } from './body3d.js';
import { GLYPHS } from './glyphs.js';

// ?3d draws in 3D even where it would be too slow. The tests use it, with josh.3d in the browser's storage.
const forced = (() => { try { return new URLSearchParams(location.search).has('3d') || localStorage['josh.3d'] === 'true'; } catch { return false; } })();
const still = matchMedia('(prefers-reduced-motion: reduce)'), REST_AFTER = 5000, root = document.documentElement;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = x => 1 - (1 - x) ** 3;
const std = (color, o) => new T.MeshStandardMaterial({ color, roughness: 0.38, envMapIntensity: 0.7, ...o });
const mesh = (geometry, material, x = 0, y = 0, z = 0, r) => { const m = new T.Mesh(geometry, material); m.position.set(x, y, z); if (r) m.rotation.set(...r); return m; };
const group = (...kids) => { const g = new T.Group(); g.add(...kids); return g; };

// ---- Things around him. Each fits in a box about 1 wide. ----
function makeProps() {
  const blue = std('#4aa6ff'), deep = std('#1b5fc4'), white = std('#f3f7fc'), dark = std('#22304a', { roughness: 0.3, metalness: 0.4 }), steel = std('#b9c8de', { roughness: 0.22, metalness: 0.85 }), amber = std('#ffc24b'), hot = std('#ff9a3c', { emissive: '#ff6a00', emissiveIntensity: 0.35 }), sun = std('#ffe08a', { emissive: '#ffb200', emissiveIntensity: 0.5 }), coral = std('#ff8d7d'), glass = std('#0a1730', { roughness: 0.08, metalness: 0.3 }), screen = std('#4aa6ff', { emissive: '#2f8dff', emissiveIntensity: 0.7 });
  const side = [0, 0, Math.PI / 2], round = (r, h) => new T.CylinderGeometry(r, r, h, 40), solid = (draw, depth, bevel = 0.06) => { const s = new T.Shape(); draw(s); const g = new T.ExtrudeGeometry(s, { depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 20 }); g.translate(0, 0, -depth / 2); return g; };
  const slab = (w, h, r) => s => { const x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); };
  const heart = s => { s.moveTo(0, -0.42); s.bezierCurveTo(-0.62, 0.02, -0.46, 0.44, -0.2, 0.4); s.bezierCurveTo(-0.08, 0.39, 0, 0.28, 0, 0.22); s.bezierCurveTo(0, 0.28, 0.08, 0.39, 0.2, 0.4); s.bezierCurveTo(0.46, 0.44, 0.62, 0.02, 0, -0.42); };
  const star = s => { for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.2 : 0.42; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } };
  const flame = k => s => { s.moveTo(0, -0.5 * k); s.bezierCurveTo(-0.44 * k, -0.5 * k, -0.42 * k, -0.02 * k, -0.2 * k, 0.16 * k); s.bezierCurveTo(-0.16 * k, 0.04 * k, -0.12 * k, 0.02 * k, -0.08 * k, 0.02 * k); s.bezierCurveTo(-0.12 * k, 0.3 * k, 0.0, 0.46 * k, 0.1 * k, 0.56 * k); s.bezierCurveTo(0.1 * k, 0.28 * k, 0.4 * k, 0.12 * k, 0.38 * k, -0.16 * k); s.bezierCurveTo(0.36 * k, -0.4 * k, 0.2 * k, -0.5 * k, 0, -0.5 * k); };
  const tail = s => { s.moveTo(-0.24, -0.14); s.lineTo(-0.3, -0.42); s.lineTo(0.04, -0.2); };
  const shoe = s => { s.moveTo(-0.46, -0.16); s.lineTo(-0.46, 0.26); s.quadraticCurveTo(-0.36, 0.3, -0.3, 0.2); s.quadraticCurveTo(-0.2, 0.12, -0.08, 0.24); s.lineTo(0.12, 0.04); s.quadraticCurveTo(0.48, 0.0, 0.48, -0.16); s.lineTo(-0.46, -0.16); };
  const make = {
    dumbbell: () => group(mesh(round(0.055, 0.62), steel, 0, 0, 0, side), ...[-1, 1].flatMap(s => [mesh(round(0.25, 0.12), blue, s * 0.25, 0, 0, side), mesh(round(0.19, 0.1), deep, s * 0.36, 0, 0, side), mesh(round(0.07, 0.05), steel, s * 0.43, 0, 0, side)])),
    kettlebell: () => group(mesh(new T.SphereGeometry(0.33, 40, 28), blue, 0, -0.14), mesh(round(0.2, 0.06), deep, 0, -0.45), mesh(new T.TorusGeometry(0.2, 0.055, 18, 44, Math.PI * 1.15), steel, 0, 0.2, 0, [0, 0, -0.24]), mesh(round(0.15, 0.02), white, 0, -0.14, 0.325, [Math.PI / 2, 0, 0])),
    heart: () => mesh(solid(heart, 0.16, 0.08), coral), star: () => mesh(solid(star, 0.12, 0.07), amber), ring: () => mesh(new T.TorusGeometry(0.36, 0.1, 22, 56), blue),
    flame: () => group(mesh(solid(flame(0.92), 0.14, 0.07), hot), mesh(solid(flame(0.5), 0.26, 0.05), sun, 0.01, -0.2, 0)),
    phone: () => group(mesh(solid(slab(0.44, 0.84, 0.09), 0.05, 0.03), dark), mesh(solid(slab(0.42, 0.8, 0.07), 0.01, 0.005), screen, 0, 0, 0.055), mesh(new T.CircleGeometry(0.1, 32), white, 0, 0.12, 0.072), mesh(solid(slab(0.22, 0.1, 0.05), 0.01, 0.006), white, 0, -0.2, 0.066)),
    bubble: () => group(mesh(solid(slab(0.82, 0.5, 0.2), 0.12, 0.06), blue, 0, 0.08), mesh(solid(tail, 0.1, 0.04), blue), ...[-0.2, 0, 0.2].map(x => mesh(new T.SphereGeometry(0.055, 20, 14), white, x, 0.08, 0.12))),
    shoe: () => group(mesh(solid(shoe, 0.2, 0.07), blue), mesh(solid(slab(1, 0.09, 0.04), 0.24, 0.05), white, 0, -0.24), ...[0, 1, 2].map(i => mesh(new T.CapsuleGeometry(0.016, 0.24, 4, 10), white, -0.02 + i * 0.09, 0.2 - i * 0.075, 0, [Math.PI / 2, 0, 0]))),
    camera: () => group(mesh(solid(slab(0.78, 0.5, 0.1), 0.18, 0.05), blue), mesh(solid(slab(0.26, 0.1, 0.03), 0.12, 0.03), deep, 0, 0.32), mesh(round(0.2, 0.14), white, 0, 0, 0.18, [Math.PI / 2, 0, 0]), mesh(round(0.155, 0.16), glass, 0, 0, 0.18, [Math.PI / 2, 0, 0]), mesh(new T.SphereGeometry(0.03, 16, 12), white, -0.05, 0.06, 0.26)),
    clipboard: () => group(mesh(solid(slab(0.6, 0.8, 0.07), 0.04, 0.03), blue), mesh(solid(slab(0.48, 0.64, 0.04), 0.01, 0.005), white, 0, -0.03, 0.055), mesh(solid(slab(0.24, 0.1, 0.03), 0.06, 0.02), steel, 0, 0.38, 0.03), ...[0.12, 0, -0.12, -0.24].map((y, i) => mesh(new T.BoxGeometry(i === 3 ? 0.18 : 0.34, 0.035, 0.01), deep, i === 3 ? -0.08 : 0, y, 0.07))),
    trophy: () => group(mesh(new T.LatheGeometry([[0.06, -0.2], [0.07, -0.12], [0.16, -0.04], [0.26, 0.1], [0.29, 0.38], [0.26, 0.38], [0.22, 0.12], [0, 0.0]].map(p => new T.Vector2(...p)), 44), amber), mesh(round(0.2, 0.1), dark, 0, -0.4), mesh(round(0.05, 0.2), amber, 0, -0.26), ...[-1, 1].map(s => mesh(new T.TorusGeometry(0.12, 0.028, 14, 32), amber, s * 0.3, 0.2)))
  };
  const kept = {}; return name => (kept[name] ||= make[name]()).clone();
}
// What floats on each page: [thing, across, down, size, depth], as parts of the picture. They keep to the edges, away from words.
const AROUND = {
  hi: [['dumbbell', 0.15, 0.17, 0.2, -60, -0.5], ['star', 0.84, 0.13, 0.13, -40, 0.3], ['heart', 0.5, 0.09, 0.11, -90, 0], ['ring', 0.93, 0.33, 0.1, -120, 0.7], ['kettlebell', 0.08, 0.36, 0.13, -120, -0.2]],
  login: [['dumbbell', 0.13, 0.66, 0.17, -40, -0.5], ['star', 0.2, 0.5, 0.08, -60, 0.3]], about: [['kettlebell', 0.12, 0.58, 0.17, -40, -0.2], ['heart', 0.88, 0.52, 0.13, -40, 0.2]],
  goal: [['ring', 0.12, 0.72, 0.13, -40, 0.6], ['flame', 0.88, 0.7, 0.16, -40, 0]], moves: [], cam: [['camera', 0.86, 0.42, 0.18, -40, -0.3]],
  home: [['flame', 0.5, 0.36, 0.13, -30, 0.1]], ring: [['phone', 0.86, 0.42, 0.19, 20, -0.25], ['bubble', 0.12, 0.45, 0.14, -20, 0.2]], vent: [['heart', 0.86, 0.4, 0.13, -40, 0.2]],
  done: [['trophy', 0.15, 0.66, 0.2, -20, 0], ['star', 0.86, 0.62, 0.14, -40, 0.3]], plan: [], end: [['heart', 0.86, 0.5, 0.13, -40, 0.2]]
};
const CALM = ['help', 'vent', 'end']; // nothing bounces on the pages for hard moments

// ---- Numbers and the name, with depth ----
const letters = new Map();
function letter(ch) {
  if (letters.has(ch)) return letters.get(ch);
  const path = new T.ShapePath(), num = /-?\d+/g; path.moveTo ??= () => {};
  for (const [, op, args] of GLYPHS[ch][1].matchAll(/([MLQCZ])([^MLQCZ]*)/g)) { const n = (args.match(num) || []).map(v => v / 1000); if (op === 'M') path.moveTo(...n); if (op === 'L') path.lineTo(...n); if (op === 'Q') path.quadraticCurveTo(...n); if (op === 'C') path.bezierCurveTo(...n); }
  const g = new T.ExtrudeGeometry(path.toShapes(false), { depth: 0.1, bevelThickness: 0.028, bevelSize: 0.012, bevelOffset: -0.008, bevelSegments: 4, curveSegments: 8 }), mid = GLYPHS[ch][0] / 2000;
  g.translate(-mid, -0.3, -0.1); letters.set(ch, g); return g;
}
const WORDS = '#streak,#bmi,#doneStreak,#count,#walkLeft,.logo,.three span';
const readable = e => e.textContent.trim() && [...e.textContent.trim()].every(c => GLYPHS[c]);

function start() {
  let renderer;
  try {
    const canvas = document.createElement('canvas');
    renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power', failIfMajorPerformanceCaveat: !forced }); // a computer without a graphics chip keeps the flat drawings
    const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'); if (!forced && info && /swiftshader|llvmpipe|softpipe|basic render/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))) return renderer.dispose();
  } catch { return; }
  renderer.toneMapping = T.NeutralToneMapping; renderer.setScissorTest(true); renderer.setClearColor(0, 0);
  const pic = renderer.domElement; let gone = false;

  // Light: soft from above, a white one from the left, and the app's blue from behind
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, 10, 9000), room = new T.Scene();
  room.add(mesh(new T.SphereGeometry(20, 24, 16), new T.MeshBasicMaterial({ color: '#16294a', side: T.DoubleSide }))); for (const [c, x, y, z, w, h] of [['#ffffff', -7, 8, 7, 7, 4], ['#4aa6ff', 9, 3, -6, 5, 9], ['#8fc4ff', 0, 12, 0, 9, 9]]) { const m = mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(5), side: T.DoubleSide }), x, y, z); m.lookAt(0, 0, 0); room.add(m); }
  const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(room, 0.03).texture; pm.dispose();
  const key = new T.DirectionalLight('#fff6ea', 2.6), rim = new T.DirectionalLight('#6fb6ff', 2.1), fill = new T.DirectionalLight('#9cc8ff', 0.5), from = new T.Vector3(-1.6, 3.4, 3.2).normalize(); let shadows = true; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0008; key.shadow.radius = 3; scene.add(key.target); key.position.copy(from); rim.position.set(3, 2.2, -2.6); fill.position.set(3, -0.5, 3); scene.add(key, rim, fill, new T.HemisphereLight('#dcebff', '#1b2a44', 0.85));

  const soft = (stops, blend) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(([at, color]) => r.addColorStop(at, color)); g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return { map: t, transparent: true, depthWrite: false, ...(blend && { blending: T.AdditiveBlending }) }; };
  const halo = new T.Sprite(new T.SpriteMaterial(soft([[0, '#2f8dffb0'], [0.45, '#1f6fe04d'], [1, '#1f6fe000']]))); halo.renderOrder = -2; scene.add(halo);
  // The coaches. data-coach on the page says which one: 'josh', or 'her' for Shanti. Each is about 1 MB and is loaded when first needed; the flat drawing stands in until then, and stays if the body can't be loaded.
  const bodies = new Map(), man = new T.Group(); scene.add(man); let josh = null;
  function pickCoach() {
    const who = root.dataset.coach === 'her' ? 'her' : 'josh'; let b = bodies.get(who); if (!b) { bodies.set(who, b = { body: null }); makeJosh(who).then(made => { b.body = made; wake(); }, () => { b.failed = true; }); }
    if (b.body === josh) return; if (josh) man.remove(josh.root); josh = b.body; if (josh) man.add(josh.root); for (const v of views.values()) { v.seen = ''; v.memory = {}; if (!josh) v.art?.classList.remove('deep'); }
  }
  // Shadows follow the size he is drawn at.
  function shine(on, s, high) { key.castShadow = on && shadows; const c = man.position; key.target.position.set(c.x, c.y + high * s, c.z); key.position.copy(from).multiplyScalar(s * 5).add(key.target.position); if (!key.castShadow) return; const cam = key.shadow.camera; cam.left = cam.bottom = -s * 1.3; cam.right = cam.top = s * 1.3; cam.near = s; cam.far = s * 9; cam.updateProjectionMatrix(); key.shadow.normalBias = s * 0.006; }
  // What he stands or lies on, and the road he walks on
  const stand = new T.Group(), top = std('#17335f', { roughness: 0.55 }), glow = new T.MeshBasicMaterial({ color: '#4aa6ff' });
  const disc = group(mesh(new T.CylinderGeometry(0.62, 0.66, 0.09, 64), top, 0, -0.046), mesh(new T.TorusGeometry(0.635, 0.013, 12, 72), glow, 0, -0.008, 0, [Math.PI / 2, 0, 0])); disc.scale.set(1, 1, 1);
  const pad = (() => { const s = new T.Shape(), x = 1.12, z = 0.46, r = 0.12; s.moveTo(-x + r, -z); s.lineTo(x - r, -z); s.quadraticCurveTo(x, -z, x, -z + r); s.lineTo(x, z - r); s.quadraticCurveTo(x, z, x - r, z); s.lineTo(-x + r, z); s.quadraticCurveTo(-x, z, -x, z - r); s.lineTo(-x, -z + r); s.quadraticCurveTo(-x, -z, -x + r, -z); const plate = (d, grow, m, y) => { const g = new T.ExtrudeGeometry(s, { depth: d, bevelThickness: 0.012, bevelSize: 0.012 + grow, bevelSegments: 3, curveSegments: 10 }); return mesh(g, m, 0, y, 0, [-Math.PI / 2, 0, 0]); }; return group(plate(0.03, 0, top, -0.043), plate(0.004, 0.014, glow, -0.04)); })();
  const shade = mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial(soft([[0, '#02071290'], [0.5, '#0207124d'], [1, '#02071200']])), 0, 0.006, 0, [-Math.PI / 2, 0, 0]); shade.renderOrder = 1;
  const road = new T.Group(), leaf = std('#2f7fd6', { roughness: 0.7 }), leaf2 = std('#1d5bb0', { roughness: 0.7 }), bark = std('#5a4a5c'), dash = new T.MeshBasicMaterial({ color: '#cfe2fb' }), lane = mesh(new T.PlaneGeometry(16, 0.95), top, 0, -0.004, 0, [-Math.PI / 2, 0, 0]);
  const dashes = [...Array(12)].map((_, i) => { const m = mesh(new T.PlaneGeometry(0.42, 0.045), dash, i, 0.004, 0.4, [-Math.PI / 2, 0, 0]); road.add(m); return m; });
  // None is taller than his shoulder, so they stay clear of the words above him.
  const trees = [...Array(8)].map((_, i) => { const tall = 0.6 + (i * 37 % 10) / 32, t = i % 3 === 2 ? group(mesh(new T.CylinderGeometry(0.025, 0.03, 1.5, 12), std('#b9c8de', { metalness: 0.6 }), 0, 0.75), mesh(new T.SphereGeometry(0.1, 20, 14), new T.MeshBasicMaterial({ color: '#ffe3a1' }), 0, 1.55)) : group(mesh(new T.CylinderGeometry(0.045, 0.06, 0.5, 12), bark, 0, 0.25), ...[0, 1, 2].map(j => mesh(new T.ConeGeometry(0.42 - j * 0.1, 0.55, 22), j % 2 ? leaf : leaf2, 0, 0.62 + j * 0.3))); t.scale.setScalar(t.children.length === 2 ? 0.82 : tall); t.userData.at = i; road.add(t); return t; });
  road.add(lane); for (const m of [disc.children[0], pad.children[0], lane]) m.receiveShadow = true; stand.add(disc, pad, shade, road); man.add(stand);

  const prop = makeProps(), loose = new T.Group(), words = new T.Group(); scene.add(loose, words);
  const dustGeometry = new T.IcosahedronGeometry(1, 1), dustLook = new T.MeshBasicMaterial({ color: '#5fb0ff', transparent: true, opacity: 0.55 }), DUST = 26, dust = new T.InstancedMesh(dustGeometry, dustLook, DUST), one = new T.Object3D(); dust.frustumCulled = false; scene.add(dust);
  const seed = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const PAPER = 60, paper = new T.InstancedMesh(new T.PlaneGeometry(1, 0.6), new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.5 }), PAPER); paper.frustumCulled = false; scene.add(paper); for (let i = 0; i < PAPER; i++) paper.setColorAt(i, new T.Color(['#4aa6ff', '#ffffff', '#ffc24b', '#9fd0ff', '#ff8d7d'][i % 5]));
  const waves = [0, 1, 2].map(() => { const m = mesh(new T.TorusGeometry(1, 0.012, 10, 90), new T.MeshBasicMaterial({ color: '#4aa6ff', transparent: true, opacity: 0.5 })); scene.add(m); return m; });
  const paints = new Map(), paint = color => { if (!paints.has(color)) paints.set(color, std(color, { roughness: 0.3, emissive: color, emissiveIntensity: 0.32 })); return paints.get(color); };

  // ---- One picture for each place that has a drawing ----
  const CLOSE = 1.3, FACE = 1.75; // his head is of a real size, so the camera comes closer than it did to the drawing
  const views = new Map(); let sharp = Math.min(devicePixelRatio || 1, 2), awake = performance.now(), calm = 1, clock = 0, last = 0, slow = 0, frames = -40, idle = 0, aim = [0, 0], eye = [0, 0];
  const isBig = e => e.matches('.stage,.hero,.move,.open');
  function viewOf(host) {
    let v = views.get(host); if (v) return v;
    const canvas = document.createElement('canvas'); canvas.className = 'three-d'; canvas.setAttribute('aria-hidden', 'true'); host.classList.add('holds3d'); host.prepend(canvas);
    v = { host, canvas, g: canvas.getContext('2d'), big: isBig(host), id: host.closest('section')?.id, props: new T.Group(), text: new Map(), seen: '', born: performance.now(), walked: 0 }; loose.add(v.props);
    const list = host.dataset.prop ? [[host.dataset.prop, 0.5, 0.5, 0.86, 0, -0.35]] : host.matches('.open') || !v.big ? [] : AROUND[v.id] || [];
    v.floats = list.map(([name, x, y, size, z, yaw], i) => { const o = prop(name); v.props.add(o); return { o, x, y, size, z, yaw, i }; }); views.set(host, v); return v;
  }
  function find() {
    const now = new Set(), section = document.querySelector('main section:not([hidden])'); if (!section) return now;
    for (const e of section.querySelectorAll('.stage,.hero,.move,.open,[data-prop]')) now.add(viewOf(e));
    for (const e of section.querySelectorAll('svg[data-fig],svg[data-josh],.face svg')) { const host = e.closest('.stage,.hero,.move') || e.parentElement; const v = viewOf(host); v.art = e; now.add(v); }
    for (const [host, v] of views) if (!host.isConnected) { loose.remove(v.props); for (const t of v.text.values()) words.remove(t.g); views.delete(host); }
    return now;
  }
  // Where words are, so that nothing floats behind them.
  const wordsIn = (host, b) => [...host.querySelectorAll('h1,h2,p,b,select,button,.track')].flatMap(e => { if (!visible(e) || e.closest('.three')) return []; const q = document.createRange(); q.selectNodeContents(e); const r = e.matches('select,button,.track') ? e.getBoundingClientRect() : q.getBoundingClientRect(); return [[r.left - b.left - b.width / 2, b.height / 2 - (r.bottom - b.top), r.right - b.left - b.width / 2, b.height / 2 - (r.top - b.top)]]; });
  // x and y from the middle of the picture. Things further back look nearer to the middle.
  const behind = (v, x, y, z, half, far) => { const k = far / (far - z); return (v.said || []).some(([l, b, r, t]) => x * k + half > l && x * k - half < r && y * k + half > b && y * k - half < t); };
  const visible = e => e && (e.checkVisibility?.() ?? true) && e.getBoundingClientRect().width > 4 ? e.getBoundingClientRect() : null;

  // Josh, where his flat drawing is. The viewBox says how that drawing maps to the page: 100 of its units are 0.3 m, with his face at 150, 130.
  function placeJosh(v, r, box, t) {
    const [x0, y0, w, h] = v.art.getAttribute('viewBox').split(/\s+/).map(Number), px = Math.min(r.width / w, r.height / h), mood = v.art.dataset.drawn || v.art.dataset.josh || 'smile', loud = parseFloat(v.art.parentElement?.style.getPropertyValue('--loud')) || 0;
    const { head: H, moving } = josh.portrait(mood, t, loud, still.matches ? 0 : 1, v.memory ||= {}, performance.now(), eye); stand.visible = false; josh.light(); const s = px * 100 / 0.3 * (v.big ? CLOSE : FACE);
    man.scale.setScalar(s); man.rotation.set(eye[1] * 0.06, eye[0] * 0.14 - (mood === 'wave' ? 0.1 : 0), 0);
    man.position.set(r.left + r.width / 2 + (150 - x0 - w / 2) * px - box.cx, box.cy - (r.bottom - (y0 + h - 130) * px), 0); const o = H.clone().multiplyScalar(s).applyEuler(man.rotation); man.position.sub(o); if (!v.big) man.position.y += r.height * 0.09; shine(v.big, s, 0.5);
    if (v.big) { halo.visible = true; halo.position.set(r.left + r.width / 2 + (150 - x0 - w / 2) * px - box.cx, box.cy - (r.bottom - (y0 + h - 150) * px), -140); halo.scale.setScalar(px * 460); }
    return moving || mood === 'live' && loud > 0.01;
  }
  function placeMove(v, r, box, t, now) {
    const f = v.art.fig?.(); if (!f) return false; const going = v.art.id === 'walkFig', side = faces(f.move); if (going) { if (f.k !== v.k) v.walked += clamp((now - (v.was || now)) / 1000, 0, 0.1) * 1.15; v.was = now; }
    josh.ready(); const life = still.matches ? 0 : 1, p = going ? walk(v.walked) : exercise(f.move, f.A, f.B, f.k, f.beat); josh.put(p, now / 1000 * life, life, going ? 0 : p.k); josh.light(v.art.dataset.main, v.art.dataset.also); josh.glow(life && v.big ? 0.62 + 0.55 * p.k : 1); stand.visible = true;
    const { width, height, lies } = p.room, tilt = v.big ? 0.26 : 0.2, wide = going ? 1.7 : lies ? Math.max(2.05, width) : Math.max(1.3, width), tall = Math.max(lies ? 0.95 : 0, height) + (v.big ? lies ? 0.42 : 0.3 : 0.2), s = Math.min(r.width * 0.97 / wide, r.height * 0.97 / tall);
    const sway = v.big ? Math.sin(t * 0.55) * 0.22 : 0; man.scale.setScalar(s); man.rotation.set(tilt, (lies ? 0.42 : side ? -side * 0.72 : 0.2) + sway + eye[0] * 0.3, 0);
    man.position.set(r.left + r.width / 2 - box.cx, box.cy - r.bottom + r.height * (lies ? 0.17 : 0.09), 0); if (!v.big || lies) man.position.y += Math.max(0, (r.height - tall * s) / 2) * (v.big ? 0.5 : 1);
    disc.visible = !lies && !going; pad.visible = lies && !going; road.visible = going; let x0 = 9, x1 = -9; for (const q of [p.P, p.S, ...p.legs.map(l => l.end), ...p.arms.filter(a => a.end.y < 0.2).map(a => a.end)]) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); } shade.position.x = (x0 + x1) / 2; shade.scale.set((x1 - x0) * 1.15 + 0.45, 0.75, 1);
    shine(v.big, s, lies ? 0.2 : 0.85);
    if (going) { dashes.forEach((d, i) => { d.position.x = 6 - (i + v.walked) % 12; }); trees.forEach((d, i) => { d.position.set(5.5 - (i * 1.4 + v.walked) % 11.2, 0, -0.95 - (i % 2) * 0.5); }); }
    if (v.big) { halo.visible = true; halo.position.set(man.position.x, man.position.y + tall * s * 0.45, -160); halo.scale.setScalar(Math.max(r.width * 0.5, r.height * 1.3)); }
    const change = v.k !== f.k || v.beat !== f.beat || v.move !== f.move; v.k = f.k; v.beat = f.beat; v.move = f.move; return change;
  }
  // Each letter sits exactly where the page put it, so sizes, wrapping and languages stay the page's job.
  function placeWords(v, box, now) {
    let moving = false; const here = new Set();
    for (const e of v.host.querySelectorAll(WORDS)) {
      const ok = visible(e) && readable(e); e.classList.toggle('in3d', !!ok); if (!ok) continue; here.add(e);
      let w = v.text.get(e); if (!w) { w = { g: new T.Group(), said: null }; words.add(w.g); v.text.set(e, w); } const text = e.textContent.trim();
      if (w.said !== text || w.spots.some(([q]) => q.startContainer.nodeType !== 3)) { const before = w.said ?? ''; w.said = text; w.spots = []; const keep = w.g.children.slice(); w.g.clear(); const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let i = 0; for (let n; (n = walk.nextNode());) for (let c = 0; c < n.data.length; c++) { const ch = n.data[c]; if (!ch.trim()) continue; const range = document.createRange(); range.setStart(n, c); range.setEnd(n, c + 1); const same = keep[i]?.userData.ch === ch && before.length === text.length, m = same ? keep[i] : mesh(letter(ch), null); m.userData.ch = ch; if (!same) m.userData.from = now + i * 60; w.g.add(m); w.spots.push([range, n.parentElement]); i++; } }
      const clockwork = e.matches('#count,#walkLeft'); // these change each second, so they stay easy to read
      w.g.children.forEach((m, i) => {
        const [range, el] = w.spots[i], r = range.getBoundingClientRect(), style = getComputedStyle(el), size = parseFloat(style.fontSize), age = still.matches ? 1 : clamp((now - m.userData.from) / (clockwork ? 220 : 420), 0, 1), turn = (1 - ease(age)) * (clockwork ? 0.4 : 1); if (age < 1) moving = true;
        m.material = paint(style.color); m.scale.setScalar(size); m.position.set(r.left + r.width / 2 - box.cx, box.cy - (r.top + (r.height - size * 1.602) / 2 + size * (1.078 - 0.3)), 0); m.rotation.set(-turn * 1.4, eye[0] * 0.25 + Math.sin(clock * 1.1 + i * 0.7) * 0.13 - 0.1, 0);
      });
    }
    for (const [e, w] of v.text) w.g.visible = here.has(e); return moving;
  }

  function draw(v, now) {
    const b = v.host.getBoundingClientRect(); if (b.width < 8 || b.height < 8 || b.bottom < -40 || b.top > innerHeight + 40) return false;
    if (v.big) v.said = wordsIn(v.host, b);
    const box = { cx: b.left + b.width / 2, cy: b.top + b.height / 2 }, art = v.art && visible(v.art), t = clock;
    for (const o of views.values()) { o.props.visible = o === v; if (o !== v) for (const w of o.text.values()) w.g.visible = false; } halo.visible = man.visible = false; if (!josh) v.art?.classList.remove('deep'); let moving = placeWords(v, box, now);
    if (art && josh) { man.visible = true; moving = ((v.art.dataset.fig ? placeMove(v, art, box, t, now) : placeJosh(v, art, box, t))) || moving; v.art.classList.add('deep'); }
    const far = Math.max(b.width, b.height, 160) * 1.9, small = Math.min(b.width, b.height * 1.1, 620), quiet = CALM.includes(v.id), section = v.host.closest('section'), look = section?.dataset.look, narrow = b.height < 200 && !v.host.dataset.prop;
    for (const f of v.floats) { const s = v.host.dataset.prop ? Math.min(b.width, b.height) * f.size : small * f.size, hide = narrow || (v.id === 'home' && v.host.querySelector('#streak')?.textContent === '0' && f.i === 0) || (v.id === 'ring' && look === 'short') || section?.classList.contains('result'); f.o.visible = !hide && !(v.big && behind(v, (f.x - 0.5) * b.width, (0.5 - f.y) * b.height, f.z, s * 0.6, far)); f.o.scale.setScalar(s); f.o.position.set((f.x - 0.5) * b.width, (0.5 - f.y) * b.height + Math.sin(t * 1.3 + f.i * 1.9) * s * 0.07, f.z); f.o.rotation.set(0.14 + Math.sin(t * 0.8 + f.i) * 0.1, f.yaw + Math.sin(t * 0.9 + f.i * 2.3) * (v.host.dataset.prop ? 0.35 : 0.5) + eye[0] * 0.4, (f.i % 2 ? 0.16 : -0.2) * (v.host.dataset.prop ? 0.5 : 1)); if (v.id === 'ring' && look === 'calling' && f.i === 0 && !still.matches) { f.o.rotation.z += Math.sin(now / 28) * 0.13 * (Math.sin(now / 420) > 0 ? 1 : 0); moving = true; } }
    dust.visible = v.big && !v.host.matches('.open'); if (dust.visible) { for (let i = 0; i < DUST; i++) { const up = (seed(i + 60) + t * 0.012 * (0.5 + seed(i))) % 1; one.position.set((seed(i) - 0.5) * b.width * 1.2, (up - 0.5) * b.height * 1.15, -260 + seed(i + 30) * 200); one.rotation.set(0, 0, 0); { const size = small * (0.0025 + seed(i + 90) * 0.005); one.scale.setScalar(behind(v, one.position.x, one.position.y, one.position.z, size + 2, far) ? 0 : size); } one.updateMatrix(); dust.setMatrixAt(i, one.matrix); } dust.instanceMatrix.needsUpdate = true; }
    paper.visible = v.id === 'done' && v.big; if (paper.visible) { const age = still.matches ? 1.4 : Math.min(5, (now - v.born) / 1000); if (age < 5) moving = true; for (let i = 0; i < PAPER; i++) { const fall = age * (0.36 + seed(i) * 0.14) + seed(i + 7) * 0.9 - 0.8; one.position.set((seed(i + 200) - 0.5) * b.width * 1.05 + Math.sin(age * 2 + i) * 9, (0.5 - fall) * b.height, -180 + seed(i + 20) * 160); one.rotation.set(age * 3 * seed(i + 3) + i, age * 2 + i, i); one.scale.setScalar(small * 0.026 * (fall > 1.05 || behind(v, one.position.x, one.position.y, one.position.z, small * 0.02, far) ? 0 : 1)); one.updateMatrix(); paper.setMatrixAt(i, one.matrix); } paper.instanceMatrix.needsUpdate = true; }
    waves.forEach((w, i) => { w.visible = v.id === 'ring' && v.big && (look === 'calling' || look === 'line') && !!art; if (!w.visible) return; const run = look === 'calling' && !still.matches; if (run) moving = true; const k = run ? (now / 2200 + i / 3) % 1 : i / 3 + 0.2; w.position.set(halo.position.x, halo.position.y, -110); w.scale.setScalar(small * (0.3 + k * 0.5)); w.material.opacity = 0.75 * (1 - k); });
    if (quiet) dustLook.opacity = 0.3; else dustLook.opacity = 0.55;

    const W = Math.round(b.width * sharp), Hh = Math.round(b.height * sharp); if (v.canvas.width !== W || v.canvas.height !== Hh) { v.canvas.width = W; v.canvas.height = Hh; }
    if (pic.width < W || pic.height < Hh) renderer.setSize(Math.max(pic.width, W), Math.max(pic.height, Hh), false);
    camera.fov = 2 * Math.atan(b.height / 2 / far) * 180 / Math.PI; camera.aspect = b.width / b.height; camera.position.z = far; camera.near = far * 0.2; camera.far = far * 3; camera.updateProjectionMatrix();
    renderer.setViewport(0, 0, W, Hh); renderer.setScissor(0, 0, W, Hh); renderer.render(scene, camera);
    v.g.clearRect(0, 0, W, Hh); v.g.drawImage(pic, 0, pic.height - Hh, W, Hh, 0, 0, W, Hh); return moving;
  }

  // ---- When to draw. A picture is drawn again only if something in it changed. ----
  const wake = () => { awake = performance.now(); };
  for (const e of ['pointerdown', 'keydown', 'scroll', 'resize']) addEventListener(e, wake, { passive: true });
  if (matchMedia('(hover: hover)').matches) addEventListener('pointermove', e => { aim = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; wake(); }, { passive: true });
  let list = new Set(), looked = 0, page = null;
  const same = v => { const b = v.host.getBoundingClientRect(), a = v.art?.getBoundingClientRect(), f = v.art?.fig?.(), said = [...v.host.querySelectorAll(WORDS)].map(e => e.textContent + getComputedStyle(e).color + e.getBoundingClientRect().top).join(); const now = [b.width, b.height, b.top > innerHeight || b.bottom < 0, a && [a.left - b.left, a.top - b.top, a.width, a.height], v.art?.dataset.drawn, f?.move, f?.k, v.art?.dataset.main, v.art?.dataset.also, v.art?.parentElement?.style.getPropertyValue('--loud'), said, v.host.closest('section')?.dataset.look].join('|'); const eq = now === v.seen; v.seen = now; return eq; };
  function stop(why) { gone = true; for (const [host, v] of views) { v.canvas.remove(); host.classList.remove('holds3d'); } for (const e of document.querySelectorAll('.deep,.in3d')) e.classList.remove('deep', 'in3d'); root.classList.remove('has3d'); root.dataset.flat = why; if (why === 'slow') try { sessionStorage['josh.slow'] = '1'; } catch { /* private window */ } renderer.dispose(); }
  pic.addEventListener('webglcontextlost', () => { if (!gone) stop('lost'); });
  function frame(now) {
    if (gone) return; requestAnimationFrame(frame); if (document.hidden || calm === 0 && idle > 20 && now - last < 80) return; // at rest it only looks for changes, twelve times a second
    const gap = now - last; last = now; const section = document.querySelector('main section:not([hidden])'); if (section !== page) { page = section; wake(); looked = 0; for (const v of views.values()) if (v.id === section?.id) v.born = now; }
    if (now - looked > 400) { looked = now; pickCoach(); list = find(); }
    calm += ((still.matches || now - awake > REST_AFTER ? 0 : 1) - calm) * Math.min(1, gap / 500); if (calm < 0.004) calm = 0; clock += Math.min(gap, 60) / 1000 * calm; const swing = Math.min(1, gap / 160); const goal = still.matches ? [0, 0] : aim; eye = eye.map((v, i) => v + (goal[i] - v) * swing); if (Math.abs(goal[0] - eye[0]) + Math.abs(goal[1] - eye[1]) < 0.002) eye = goal.slice();
    let drew = 0; for (const v of list) if (v.host.isConnected && (!same(v) | v.moving | (calm > 0 && !still.matches && (v.big || v.host.dataset.prop)))) { v.moving = draw(v, now); drew++; }
    if (drew) { idle = 0; root.classList.add('has3d'); } else idle++;
    // Too slow: first less sharp, and then back to the flat drawings.
    if (drew && gap < 1000) { if (++frames > 0) slow += gap; if (frames === 45) { const each = slow / frames; frames = slow = 0; if (each > 45 && !forced) { if (sharp > 1 || shadows) { sharp = 1; shadows = false; } else stop('slow'); } } }
  }
  document.addEventListener('coach', () => { pickCoach(); wake(); });
  requestAnimationFrame(frame); window.fitbud3d = { get ready() { return !!josh; }, stop, get drawn() { return views.size; } };
}

export const can3d = () => { try { return !(matchMedia('(forced-colors: active)').matches || navigator.connection?.saveData || navigator.deviceMemory <= 1 || localStorage['josh.flat'] === 'true' || sessionStorage['josh.slow']); } catch { return true; } };
if (can3d()) start();
