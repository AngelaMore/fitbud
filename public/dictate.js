// "Say what you did": records a short clip, and puts what was understood into the form for adding an exercise. Nothing is saved until they press Add.
import { count } from './plan.js';
const $ = id => document.getElementById(id), MOST = 15;

function wav(parts) {
  const n = parts.reduce((a, p) => a + p.byteLength, 0), b = new ArrayBuffer(44 + n), v = new DataView(b), s = (at, t) => [...t].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  s(0, 'RIFF'); v.setUint32(4, 36 + n, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n, true);
  let at = 44; for (const p of parts) { new Uint8Array(b, at).set(new Uint8Array(p)); at += p.byteLength; }
  return new Blob([b], { type: 'audio/wav' });
}

export function mountDictate() {
  let turn = 0, rec = null, queue = [];
  const button = $('sayIt'), tell = t => { $('sayStatus').textContent = t; }, wrong = t => { $('sayError').textContent = t; }, look = t => { button.textContent = t; };
  fetch('/api/status').then(r => r.json()).then(s => { $('sayBox').hidden = !s.voice || !navigator.mediaDevices?.getUserMedia; }).catch(() => {});

  function letGo() { if (!rec) return; clearTimeout(rec.timer); rec.node?.disconnect(); rec.stream?.getTracks().forEach(t => t.stop()); rec.ctx?.close().catch(() => {}); rec = null; }
  function stop() { turn++; letGo(); queue = []; button.disabled = false; look('Say what you did'); tell(''); wrong(''); $('addSecsAsk').hidden = true; }

  async function start() {
    stop(); const mine = turn, r = rec = { parts: [] }; button.disabled = true;
    try {
      r.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (mine !== turn) return r.stream.getTracks().forEach(t => t.stop());
      r.ctx = new AudioContext(); await r.ctx.resume(); await r.ctx.audioWorklet.addModule('/mic.js'); if (mine !== turn) return;
      r.node = new AudioWorkletNode(r.ctx, 'mic'); r.node.port.onmessage = e => r.parts.push(e.data); r.ctx.createMediaStreamSource(r.stream).connect(r.node);
      r.timer = setTimeout(send, MOST * 1000); button.disabled = false; look('Stop and fill it in'); tell('Listening. Say it like: 3 sets of 10 squats, and I weigh 61 kilos.');
    } catch (e) {
      if (mine !== turn) return; stop();
      wrong(e.name === 'NotAllowedError' ? 'The microphone is off for FitBud. Turn it on in your browser, or type it in below.' : "The microphone didn't start. Type it in below.");
    }
  }
  async function send() {
    const parts = rec.parts, mine = turn; letGo(); button.disabled = true; look('Working it out'); tell('Working out what you said.');
    try {
      if (parts.length < 5) throw new Error('That was too short. Say what you did, then press stop.');
      let r; try { r = await fetch('/api/dictate', { method: 'POST', headers: { 'content-type': 'audio/wav' }, body: wav(parts) }); } catch { throw new Error("Can't reach FitBud. Check your internet, or type it in below."); }
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "That didn't work. Try again, or type it in below.");
      if (mine !== turn) return; stop();
      const weigh = j.weight && !$('dayWeigh').hidden && !$('weighForm').hidden; if (weigh) $('weighKg').value = j.weight;
      queue = j.exercises; const also = weigh ? ` Your weight, ${j.weight} kg, is filled in further down. Press Save weight to keep it.` : '';
      if (queue.length) next(also); else if (weigh) { tell(also.trim()); $('weighKg').focus(); } else throw new Error("I didn't catch an exercise. Try again, or type it in below.");
    } catch (e) { if (mine === turn || !rec) { stop(); wrong(e.message); } }
  }
  function next(also = '') {
    const e = queue.shift(); $('addSecsAsk').hidden = !e?.secs; $('addSecs').value = e?.secs ?? ''; if (!e) return tell('');
    const known = e.move && [...$('addMove').options].some(o => o.value === e.move);
    $('dayAdd').open = true; $('addMove').value = known ? e.move : 'other'; $('addMove').onchange(); $('addName').value = known ? '' : e.name;
    $('addSets').value = e.sets ?? ''; $('addReps').value = e.reps ?? ''; $('addKg').value = e.kg ?? ''; $('addMove').focus();
    tell(`Heard: ${e.name}. Check it, then press Add to this day.${queue.length ? ` Then ${count(queue.length, 'more exercise')}.` : ''}${also}`);
  }
  button.onclick = () => rec ? send() : start();
  return { stop, next: () => queue.length ? next() : ($('addSecsAsk').hidden = true, $('addSecs').value = '', tell('')) };
}
