// Josh's head beside his words. data-state is idle, listening, thinking or speaking, and talk.css draws each one.
import { drawJosh } from './josh.js';
import { lines } from './subtitle.js';
// box holds the whole of what he says, for reading afterwards and for screen readers. sub shows one line of it at a time while he speaks.
export function mountAvatar(face, box, sub, level) {
  drawJosh(face.querySelector('svg'), 'live');
  let mouth, shut, raf = 0, open = 0; const find = () => { mouth = face.querySelector('.mouth'); shut = face.querySelector('.shut'); }; find();
  const show = v => { mouth.style.transform = `scaleY(${v.toFixed(2)})`; mouth.style.opacity = v > 0.12 ? 1 : 0; shut.style.opacity = v > 0.12 ? 0 : 1; face.style.setProperty('--loud', v.toFixed(2)); };
  show(0); document.addEventListener('coach', () => { find(); show(0); }); // the other coach has a mouth of their own
  const stop = () => { cancelAnimationFrame(raf); raf = 0; open = 0; show(0); box.classList.remove('live'); sub.hidden = true; };
  return {
    state(s) { if (face.dataset.state !== s) face.dataset.state = s; },
    speak(secs) {
      stop(); box.classList.add('live'); sub.hidden = false;
      const letters = sub.parentElement.clientWidth / (parseFloat(getComputedStyle(sub).fontSize) * 0.56); // about how many fit on one line
      const all = lines(box.textContent, Math.max(14, Math.floor(letters))), total = all.join('').length || 1, began = performance.now(); let at = -1;
      (function draw(now) {
        const gone = Math.max(0, now - began) / 1000 / secs * total; let i = 0, sum = all[0].length;
        while (i < all.length - 1 && gone >= sum) sum += all[++i].length;
        if (i !== at) { at = i; sub.textContent = all[i]; }
        open += (level() - open) * 0.5; show(open); raf = requestAnimationFrame(draw);
      })(began);
    },
    stop
  };
}
