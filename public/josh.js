import { coach, onLang, t } from './i18n.js';
// Josh himself. One drawing, five moods. The shirt takes its colour from --shirt, so he stands out on every background.
const SKIN = '#b8704a', SHADE = '#8f5236', INK = '#141c30';
const line = (d, stroke, width) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const shirt = (tag, how) => `<${tag} style="${how}:var(--shirt,#4aa6ff)"`;

const waving = `<g class="wave">${line('M236 246L306 206L290 104', SKIN, 32)}${shirt('path', 'stroke')} d="M236 246L276 223" fill="none" stroke-width="54" stroke-linecap="round"/><circle cx="290" cy="92" r="23" fill="${SKIN}"/>${line('M277 86l-7 -26M288 80l0 -30M300 84l9 -26M273 100l-20 -8', SKIN, 12)}</g>`;
const armUp = `${line('M236 246L300 196L288 96', SKIN, 32)}${shirt('path', 'stroke')} d="M236 246L272 218" fill="none" stroke-width="54" stroke-linecap="round"/><circle cx="288" cy="84" r="23" fill="${SKIN}"/>${line('M278 76v12M289 74v13M300 77v11', SHADE, 4)}`;
const body = `${shirt('path', 'fill')} d="M34 304Q36 220 108 208H192Q264 220 266 304Z"/><path d="M120 208Q150 250 180 208Z" fill="${SHADE}"/><rect x="126" y="170" width="48" height="52" rx="20" fill="${SHADE}"/>${line('M112 209L146 262M188 209L154 262', '#fff', 6)}<rect x="136" y="258" width="34" height="20" rx="10" fill="${INK}"/><circle cx="146" cy="268" r="4" fill="#fff"/>
<circle cx="92" cy="136" r="13" fill="${SHADE}"/><circle cx="208" cy="136" r="13" fill="${SHADE}"/><rect x="92" y="62" width="116" height="136" rx="56" fill="${SKIN}"/><path d="M90 104Q82 66 100 50Q104 22 136 26Q166 6 192 26Q222 36 212 70Q216 88 210 104Z" fill="${INK}"/><path d="M88 88Q150 74 212 88V106Q150 92 88 106Z" fill="#fff"/>${line('M150 134q8 10 -2 12', SHADE, 5)}`;
const eyes = [127, 173].map(x => `<circle cx="${x}" cy="130" r="7" fill="${INK}"/><circle cx="${x + 2.5}" cy="127.5" r="2.2" fill="#fff"/>`).join('');
const smile = `${line('M114 114q12 -9 25 -3M186 114q-12 -9 -25 -3', INK, 7)}${eyes}<path d="M122 154H178Q174 182 150 182Q126 182 122 154Z" fill="#fff"/>`;

const MOODS = {
  wave: ['Josh, your coach, waving', waving + body + smile],
  smile: ['Josh, your coach, smiling', body + smile],
  talk: ['Josh talking', `${body}${line('M114 112q12 -10 25 -4M186 108q-12 -11 -25 -3', INK, 7)}${eyes}<path d="M128 156Q150 150 172 156Q172 184 150 184Q128 184 128 156Z" fill="${INK}"/><path d="M135 176Q150 166 165 176Q160 184 150 184Q140 184 135 176Z" fill="#ff8f86"/>`],
  // His mouth is its own group, so that it can open and close with his voice. See avatar.js.
  live: ['Josh', `<g class="breath">${body}<g class="brow">${line('M114 113q12 -9 25 -3M186 113q-12 -9 -25 -3', INK, 7)}</g><g class="eyes">${eyes}</g><path class="shut" d="M126 156Q150 178 174 156" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><g class="mouth"><path d="M126 154Q150 149 174 154Q174 186 150 186Q126 186 126 154Z" fill="${INK}"/><path d="M134 177Q150 167 166 177Q160 186 150 186Q140 186 134 177Z" fill="#ff8f86"/></g></g>`],
  gentle: ['Josh with a gentle smile', body + line('M115 117q11 -3 23 -9M185 117q-11 -3 -23 -9', INK, 7) + eyes + line('M128 162Q150 180 172 162', INK, 7)],
  cheer: ['Josh cheering with both arms up', `${armUp}<g transform="translate(300 0) scale(-1 1)">${armUp}</g>${body}${line('M114 113q12 -10 25 -5M186 113q-12 -10 -25 -5', INK, 7)}${line('M117 133q10 -13 20 0M163 133q10 -13 20 0', INK, 6)}<path d="M118 150H182Q180 190 150 190Q120 190 118 150Z" fill="${INK}"/><path d="M123 150H177L175 160H125Z" fill="#fff"/><path d="M132 182Q150 168 168 182Q161 190 150 190Q139 190 132 182Z" fill="#ff8f86"/>`]
};
// Shanti, in the same moods: a side plait, a teal top, and a smaller, softer smile.
const HAIR = '#4a2c3f', TEAL = '#2fc0ae';
const herArm = `${line('M232 250L298 200L288 100', SKIN, 26)}<path d="M232 250L268 223" fill="none" stroke="${TEAL}" stroke-width="46" stroke-linecap="round"/><circle cx="288" cy="88" r="20" fill="${SKIN}"/>`;
const herWave = `<g class="wave">${herArm}${line('M277 80l-6 -23M286 76l0 -27M297 79l8 -23M272 94l-17 -7', SKIN, 10)}</g>`;
const plait = [[92, 204, -14], [87, 224, 14], [92, 244, -14], [88, 263, 14]].map(([x, y, turn]) => `<ellipse cx="${x}" cy="${y}" rx="15" ry="13" transform="rotate(${turn} ${x} ${y})" fill="${HAIR}" stroke="#2f1a28" stroke-width="2.5"/>`).join('') + `<rect x="80" y="273" width="19" height="9" rx="4" fill="#fff"/><path d="M81 282Q90 306 98 282Z" fill="${HAIR}"/>`;
const herBody = `<path d="M82 128Q74 24 150 22Q226 24 218 128L210 192Q150 214 90 192Z" fill="${HAIR}"/><path d="M46 304Q48 226 112 211H188Q252 226 254 304Z" fill="${TEAL}"/><path d="M116 210Q150 262 184 210Z" fill="${SHADE}"/><rect x="129" y="170" width="42" height="52" rx="19" fill="${SHADE}"/>
<circle cx="95" cy="138" r="11" fill="${SHADE}"/><circle cx="205" cy="138" r="11" fill="${SHADE}"/><circle cx="94" cy="155" r="5" fill="#ffd27a"/><circle cx="206" cy="155" r="5" fill="#ffd27a"/><rect x="95" y="58" width="110" height="139" rx="55" fill="${SKIN}"/><path d="M90 132Q80 34 150 30Q220 34 210 132Q206 92 174 62Q144 102 90 132Z" fill="${HAIR}"/>${plait}${line('M150 136q6 8 -1 10', SHADE, 4)}`;
const herBrow = line('M116 116q11 -7 22 -3M184 116q-11 -7 -22 -3', HAIR, 5);
const herEyes = [127, 173].map(x => { const out = x < 150 ? -1 : 1; return `<circle cx="${x}" cy="131" r="6.5" fill="${INK}"/><circle cx="${x + 2.2}" cy="128.5" r="2" fill="#fff"/>${line(`M${x - out * 7} 126q${out * 8} -6 ${out * 16} 1`, INK, 3.5)}`; }).join('');
const restful = line('M118 131q9 7 18 0M164 131q9 7 18 0', INK, 4.5), lips = '#a8434f', herSmile = `<path d="M130 160Q150 166 170 160Q165 178 150 178Q135 178 130 160Z" fill="#fff" stroke="${lips}" stroke-width="4" stroke-linejoin="round"/>`;
const HERS = {
  wave: herWave + herBody + herBrow + herEyes + herSmile,
  smile: herBody + herBrow + herEyes + herSmile,
  talk: `${herBody}${herBrow}${herEyes}<path d="M134 160Q150 155 166 160Q165 180 150 180Q135 180 134 160Z" fill="${INK}" stroke="${lips}" stroke-width="4"/>`,
  live: `<g class="breath">${herBody}<g class="brow">${herBrow}</g><g class="eyes">${herEyes}</g><path class="shut" d="M132 162Q150 175 168 162" fill="none" stroke="${lips}" stroke-width="6" stroke-linecap="round"/><g class="mouth"><path d="M132 159Q150 154 168 159Q167 182 150 182Q133 182 132 159Z" fill="${INK}" stroke="${lips}" stroke-width="4"/></g></g>`,
  gentle: herBody + herBrow + restful + line('M132 163Q150 176 168 163', lips, 6),
  cheer: `${herArm}<g transform="translate(300 0) scale(-1 1)">${herArm}</g>${herBody}${herBrow}${restful}${herSmile}`
};
// Draws the chosen coach, or the one named in who.
export function drawJosh(svg, mood, who = coach()) {
  if (svg.dataset.drawn === mood && svg.dataset.who === who) return;
  svg.dataset.drawn = mood; svg.dataset.who = who; svg.setAttribute('role', 'img'); svg.setAttribute('preserveAspectRatio', 'xMidYMax meet'); // always standing on the bottom edge
  svg.setAttribute('aria-label', t(MOODS[mood][0])); svg.innerHTML = who === 'her' ? HERS[mood] : MOODS[mood][1];
}
// A small head and shoulders for the coach picker, where the name stands beside it.
export function portrait(who) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '62 8 176 176'); svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = who === 'her' ? HERS.smile : MOODS.smile[1]; return svg;
}
for (const svg of document.querySelectorAll('svg[data-josh]')) drawJosh(svg, svg.dataset.josh);
onLang(() => { for (const svg of document.querySelectorAll('svg[data-drawn]')) svg.setAttribute('aria-label', t(MOODS[svg.dataset.drawn][0])); });
document.addEventListener('coach', () => { for (const svg of document.querySelectorAll('svg[data-drawn]')) drawJosh(svg, svg.dataset.drawn); });

// The row under Josh's words. The bars move only while he can really hear you. text is the English, which also says what the bars do.
export function setEars(spans, text, vals) {
  for (const s of spans) { s.textContent = t(text, vals); s.parentElement.classList.toggle('on', /^(Listening|Heard|Josh heard|Mic is on)/.test(text)); s.parentElement.classList.toggle('thinking', /^Josh heard/.test(text)); }
}
for (const s of document.querySelectorAll('.ears span')) s.insertAdjacentHTML('beforebegin', '<i class="bars" aria-hidden="true"><b></b><b></b><b></b><b></b></i>');
// Long lines, and languages with long words, get smaller type so that the buttons stay on the screen.
export function setCaption(els, text) { for (const e of els) { e.textContent = text; e.classList.toggle('long', text.length > 80); } }

// One segment for each part, filled from 0 to 1.
export function setBars(box, parts) {
  while (box.children.length > parts.length) box.lastChild.remove();
  while (box.children.length < parts.length) box.append(document.createElement('i'));
  parts.forEach((p, i) => box.children[i].style.setProperty('--p', p));
}
// Big numbers shrink as they gain digits.
export function setBig(el, text) { el.textContent = text; el.style.setProperty('--d', String(text).length); }
