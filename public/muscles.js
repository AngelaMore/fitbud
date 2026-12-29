// Which muscles each move works, where they are on the body, and how they grow. No page is needed here, so the tests and the server can read it too.
// The muscles are general anatomy, and have not been checked by a physiotherapist. The advice comes from SOURCES, at the end.
import { listOf, t } from './i18n.js';

export const MUSCLES = {
  chest: { name: 'Chest', latin: 'Pectorals', does: 'Pushes your arms forward, like shoving a heavy door.', grow: 'Push-ups work it best. When 15 feel easy, go lower and slower, or put your feet on a step.' },
  shoulders: { name: 'Shoulders', latin: 'Deltoids', does: 'Lift your arms and keep them steady.', grow: 'They help in every push-up and plank. Shoulder taps make them hold you up on one arm.' },
  triceps: { name: 'Back of arms', latin: 'Triceps', does: 'Straighten your elbows.', grow: 'Push-ups with your hands under your shoulders work them. Closer hands make it harder.' },
  biceps: { name: 'Front of arms', latin: 'Biceps', does: 'Bend your elbows and help you pull.', grow: "Muscles that pull need something to pull on, and FitBud's moves need no equipment. Curl a loaded bag or do pull-ups, and add it to your calendar by hand." },
  abs: { name: 'Abs', latin: 'Rectus abdominis and obliques', does: 'Bend your trunk and keep it from sagging.', grow: 'Slow beats fast. Hold a straight plank, or lower for three counts in a crunch.' },
  hipflexors: { name: 'Front of hips', latin: 'Hip flexors', does: 'Lift your knees.', grow: 'High knees and dead bugs work them. After a day of sitting, stretch them too.' },
  quads: { name: 'Thighs', latin: 'Quadriceps', does: 'Straighten your knees, so you can stand up and climb stairs.', grow: 'Squat lower, or stay down longer. Later, hold a bag of books.' },
  hamstrings: { name: 'Back of thighs', latin: 'Hamstrings', does: 'Bend your knees and push your hips back.', grow: 'They help in bridges and lunges. Move your feet further away in a bridge to work them more.' },
  glutes: { name: 'Glutes', latin: 'Gluteus maximus', does: 'Drive your hips forward when you stand, climb and run.', grow: 'Bridges, squats and lunges. Squeeze for two counts at the top.' },
  calves: { name: 'Calves', latin: 'Gastrocnemius and soleus', does: 'Lift you onto your toes, and push off when you walk.', grow: 'Rise all the way up and lower slowly. Later, do it on one leg.' },
  upperback: { name: 'Upper back', latin: 'Trapezius, rhomboids and lats', does: 'Pull your shoulder blades together and hold you upright.', grow: 'Floor angels and superman wake it up. To grow it, add something to pull: rows with a loaded bag, logged by hand.' },
  lowerback: { name: 'Lower back', latin: 'Spinal erectors', does: 'Keeps your spine steady.', grow: 'Superman and bird dog. Small, slow lifts are enough, and never jerk.' }
};
// main: the muscles that do most of the work. also: the ones that help. easy: 'warm' or 'stretch', which don't count as hard work.
const m = (main, also = [], easy = '') => ({ main, also, easy });
export const WORKS = {
  march: m(['hipflexors'], ['calves'], 'warm'), armcircles: m(['shoulders'], ['upperback'], 'warm'), sidebends: m(['abs'], ['lowerback'], 'warm'),
  jumpingjacks: m(['calves'], ['shoulders', 'quads', 'glutes']), highknees: m(['hipflexors', 'calves'], ['quads', 'abs']),
  pushups: m(['chest', 'triceps'], ['shoulders', 'abs']), widepushups: m(['chest'], ['triceps', 'shoulders', 'abs']), shouldertaps: m(['shoulders'], ['abs', 'chest', 'triceps']), floorangels: m(['upperback'], ['shoulders']),
  squats: m(['quads', 'glutes'], ['hamstrings', 'lowerback']), squathold: m(['quads'], ['glutes']), reverselunges: m(['quads', 'glutes'], ['hamstrings', 'calves']), bridge: m(['glutes'], ['hamstrings', 'lowerback']), calfraises: m(['calves']),
  deadbug: m(['abs'], ['hipflexors']), crunches: m(['abs']), heeltaps: m(['abs']), plank: m(['abs'], ['shoulders', 'glutes']), climbers: m(['abs'], ['shoulders', 'hipflexors', 'quads']),
  superman: m(['lowerback'], ['glutes', 'upperback', 'hamstrings']), birddog: m(['lowerback'], ['glutes', 'abs', 'shoulders']),
  cobra: m(['abs'], ['hipflexors'], 'stretch'), catcow: m(['lowerback'], ['upperback'], 'stretch'), childspose: m(['lowerback'], ['upperback'], 'stretch'), kneestochest: m(['lowerback'], ['glutes'], 'stretch'), hipflexor: m(['hipflexors'], ['quads'], 'stretch')
};
export const worksOf = move => Object.hasOwn(WORKS, move ?? '') ? WORKS[move] : null;

export const nameList = ids => listOf(ids.map(id => t(MUSCLES[id].name).toLowerCase()));

// Sets for each muscle in a list of log entries. A muscle that only helps gets half a set.
export function setsFor(entries) {
  const sum = Object.fromEntries(Object.keys(MUSCLES).map(id => [id, 0]));
  for (const e of entries) { const w = worksOf(e.move); if (!w || w.easy) continue; for (const id of w.main) sum[id] += e.sets || 1; for (const id of w.also) sum[id] += (e.sets || 1) / 2; }
  return sum;
}
export const WEEK_SETS = 10; // a good weekly aim for each muscle, from the 2026 ACSM guidelines

export const GROWTH = [
  ['Muscle grows when it pulls hard', 'Each hard rep loads the muscle, and that load tells it to build. Your own body weight is enough.'],
  ['Stop a little before you have to', 'End a set when you could do about two more good reps. Going until you fail adds little for most people.'],
  ['Growth happens while you rest', 'After hard work, give that muscle one full day off. That is why your calendar spaces them out.'],
  ['Aim for about 10 sets a week', 'Try to work each muscle on two days a week, and add a little at a time.'],
  ["Tearing and soreness aren't the goal", 'Muscles grow just as well with little or no damage. Being very sore means it was too much.']
];
export const SOURCES = [
  ['ACSM resistance training guidelines, 2026', 'https://acsm.org/resistance-training-guidelines-update-2026/'],
  ['How muscle grows: a review, 2025', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12927080'],
  ['Muscle damage and growth, 2018', 'https://pubmed.ncbi.nlm.nih.gov/29282529/'],
  ['Rest between sessions, Mayo Clinic', 'https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/strength-training/art-20046670']
];
export const CARE_SOURCES = [
  ['Sprains and strains, NHS', 'https://www.nhs.uk/conditions/sprains-and-strains/'],
  ['Signs of muscle breakdown, CDC', 'https://cdc.gov/niosh/rhabdo/signs-symptoms']
];

// ---- The drawing: a front and a back, with every muscle as its own shape. The left half is drawn and then mirrored. ----
const oval = (x, y, rx, ry, turn = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"${turn ? ` transform="rotate(${turn} ${x} ${y})"` : ''}/>`, path = d => `<path d="${d}"/>`;
const SHAPES = {
  front: {
    chest: path('M49 43L36 42Q30 50 34 59Q42 66 49 60Z'), shoulders: oval(28, 45, 6.5, 8, 18), biceps: oval(23.5, 64, 4.6, 11, 12),
    abs: path('M43 68h6v8h-6zM43 78h6v8h-6zM43.500 88h5.500v13q-4 0-5.500-5z') + path('M35 66L40.500 69V94L36.500 98Q34 80 35 66Z'), hipflexors: oval(39, 108, 3.6, 8, -24), quads: oval(39.500, 137, 7.6, 20, 3)
  },
  back: {
    shoulders: oval(28, 45, 6.5, 8, 18), triceps: oval(23.5, 63, 4.8, 12, 12), upperback: path('M49 37L37 43Q33 58 40 74L49 81Z'), lowerback: path('M42 80L49 84V101H43Q41 90 42 80Z'),
    glutes: oval(41, 112, 8, 9), hamstrings: oval(39.500, 142, 7, 17, 3), calves: oval(38.500, 178, 5.6, 14)
  }
};
export const SIDES = { front: Object.keys(SHAPES.front), back: Object.keys(SHAPES.back) };
const LIMBS = '<path d="M28 45L21 80L16 112" stroke-width="12"/><path d="M40 118L39 160" stroke-width="20"/><path d="M39 160L38.500 206" stroke-width="13"/><path d="M38 211L34 214" stroke-width="8"/>';
const mirror = s => `${s}<g transform="translate(100 0) scale(-1 1)">${s}</g>`;
// level says how strongly a muscle is lit: 'main', 'also' or nothing.
export function bodyMap(side, level) {
  const lit = Object.entries(SHAPES[side]).map(([id, shape]) => { const l = level(id); return `<g class="mus${l ? ' ' + l : ''}">${mirror(shape)}</g>`; }).join('');
  return `<g class="skinny"><g class="arms">${mirror(LIMBS)}</g><circle cx="50" cy="16" r="11"/><path d="M45 25h10v12h-10z"/><path d="M29 39Q50 33 71 39L73 58Q69 80 65 97L69 117Q50 127 31 117L35 97Q31 80 27 58Z"/></g>${lit}`;
}
// The side that shows the main muscles of a move best.
export const sideOf = w => w.main.filter(id => SIDES.back.includes(id)).length > w.main.filter(id => SIDES.front.includes(id)).length ? 'back' : 'front';
