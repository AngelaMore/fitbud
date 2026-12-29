// Lights up the working muscles on the flat moving figure. They get brighter as he moves from the first pose of a move to the second.
import { worksOf } from './muscles.js';

// Where each muscle sits: along a line between two joints (from, to: 0 to 1), how far off its middle (plus is his front, minus his back), and how wide.
const TORSO = ['p', 's'], both = (a, b, ...rest) => ['a', 'b'].map(x => [a.length > 1 ? a : a + (a === 'p' || a === 's' ? '' : x), b + x, ...rest]);
const AT = {
  chest: [[...TORSO, 0.7, 0.92, 7, 10]], abs: [[...TORSO, 0.12, 0.6, 7, 9]], upperback: [[...TORSO, 0.6, 0.95, -8, 10]], lowerback: [[...TORSO, 0.1, 0.45, -8, 9]], hipflexors: both('p', 'k', 0, 0.22, 5, 9), glutes: both('p', 'k', -0.05, 0.12, -7, 13),
  shoulders: both('s', 'e', 0, 0.2, 0, 13), triceps: both('s', 'e', 0.3, 0.85, -3, 6), biceps: both('s', 'e', 0.3, 0.85, 3, 6), quads: both('p', 'k', 0.28, 0.88, 4, 9), hamstrings: both('p', 'k', 0.28, 0.88, -4, 8), calves: both('k', 'f', 0.12, 0.55, -4, 8)
};
// Which way he faces in the drawing: 1 right (or up, on his back), 0 towards you, and otherwise left (or down).
const FACES = { armcircles: 0, sidebends: 0, jumpingjacks: 0, calfraises: 0, march: 1, highknees: 1, deadbug: 1, crunches: 1, heeltaps: 1, kneestochest: 1, bridge: 1, floorangels: 1 };
const base = move => move.replace('easy_', '');

// Gives back light(move) for a new move, and draw(at, k) for each picture, where at(joint) is a place and k is how far the move has gone.
// Chest and arm muscles go over the near arm, which would hide them in a push-up. The rest go under it.
const OVER = new Set(['chest', 'shoulders', 'triceps', 'biceps']);
export function mountGlow(svg, mk, before, head) {
  let lines = [], face = 1;
  return {
    light(move) {
      const w = worksOf(base(move)); for (const l of lines) l.e.remove(); lines = []; face = FACES[base(move)] ?? -1;
      svg.dataset.main = w ? w.main.join(' ') : ''; svg.dataset.also = w ? w.also.join(' ') : ''; svg.classList.toggle('lit', !!w); // the 3D body reads these names
      for (const [level, ids] of w ? [['also', w.also], ['main', w.main]] : []) for (const id of ids) for (const [a, b, from, to, off, width] of AT[id]) { const e = mk('line', `glow ${level}`); (OVER.has(id) ? head : before).before(e); e.style.strokeWidth = level === 'main' ? width : width - 2; lines.push({ e, a, b, from, to, off, level }); }
    },
    draw(at, k) {
      for (const { e, a, b, from, to, off, level } of lines) {
        const [ax, ay] = at(a), [bx, by] = at(b), dx = bx - ax, dy = by - ay, far = Math.hypot(dx, dy) || 1, up = a === 'p' && b === 's' ? 1 : -1; // up points towards his head
        const ox = -face * dy / far * up * off, oy = face * dx / far * up * off;
        e.setAttribute('x1', ax + dx * from + ox); e.setAttribute('y1', ay + dy * from + oy); e.setAttribute('x2', ax + dx * to + ox); e.setAttribute('y2', ay + dy * to + oy); e.style.opacity = level === 'main' ? 0.6 + 0.4 * k : 0.5;
      }
    }
  };
}
