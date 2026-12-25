// Interface pieces modelled on Uilora's free web components (https://www.uilora.com), rebuilt here without React:
// Animated Pill and Plan Picker (selectors), Circular Rings (stats) and Clay Toast.
const el = (tag, cls = '', ...kids) => { const e = document.createElement(tag); e.className = cls; e.append(...kids); return e; };

// Radio buttons underneath, so arrow keys and screen readers work by themselves.
function radios(box, name, options, onpick) {
  const inputs = options.map(([value, ...kids]) => {
    const input = el('input'); input.type = 'radio'; input.name = name; input.value = value;
    input.onchange = () => onpick(value); box.append(el('label', '', input, ...kids)); return input;
  });
  return value => { inputs.forEach((x, i) => { x.checked = x.value === String(value); if (x.checked) box.style.setProperty('--at', i); }); };
}
export function pill(box, name, options, onpick) {
  box.style.setProperty('--of', options.length); box.append(el('i', 'thumb'));
  const set = radios(box, name, options.map(([value, text]) => [String(value), el('span', '', text)]), v => { set(v); onpick(v); });
  return set;
}
export const cards = (box, name, options, onpick) => radios(box, name, options.map(([value, title, note]) => [value, el('b', '', title), el('span', '', note)]), onpick);

// A ring that fills to show how much of the week is done.
export function ring(box, done, of) {
  box.hidden = !of; box.style.setProperty('--p', Math.min(1, done / (of || 1)));
  box.querySelector('b').textContent = `${done}/${of}`; box.setAttribute('aria-label', `${done} of ${of} workouts done this week`);
}

let timer;
export function untoast() { clearTimeout(timer); document.getElementById('toast')?.replaceChildren(); }
export function toast(text) {
  let box = document.getElementById('toast');
  if (!box) { box = el('div'); box.id = 'toast'; box.setAttribute('role', 'status'); document.body.append(box); }
  clearTimeout(timer); box.replaceChildren(el('p', '', el('i'), text)); timer = setTimeout(() => box.replaceChildren(), 3500);
}
