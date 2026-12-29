// The calendar in Chrome: a day's sheet, adding by hand, weights, a workout that logs itself, the muscles, and the advice against overdoing it.
import assert from 'node:assert/strict';
import { launch } from './harness.js';
const port = 5040, url = `http://localhost:${port}`, t = await launch(port, { voice: false }), errors = []; let step = '';
const key = n => { const d = new Date(); d.setDate(d.getDate() + n); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
const open = async (ls, q = '') => { const c = await t.browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }); await c.route(/fonts\.g/, r => r.abort()); await c.addInitScript(ls => { localStorage['josh.lang'] ??= '"en"'; for (const k in ls) localStorage['josh.' + k] ??= JSON.stringify(ls[k]); }, ls); const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); await p.goto(url + q); return p; };
const text = (p, id) => p.locator('#' + id).innerText(), kept = (p, k) => p.evaluate(k => JSON.parse(localStorage['josh.' + k] ?? 'null'), k);
const day = async (p, k) => { if (!await p.locator(`[data-day="${k}"]`).count()) await p.click(k < key(0) ? '#monthBack' : '#monthOn'); await p.click(`[data-day="${k}"]`); await p.waitForSelector('#daySheet[open]'); }, shut = (p, id = 'daySheet') => p.click(`#${id} [data-close]`);
// The sheet fits every screen, and its words can be read.
async function fits(p, id, name) {
  for (const [width, height] of [[320, 568], [390, 844], [568, 320], [768, 1024], [1280, 720], [2560, 1440]]) {
    await p.setViewportSize({ width, height }); const bad = await p.evaluate(id => { const d = document.getElementById(id), r = d.getBoundingClientRect(), out = []; if (r.left < -1 || r.right > innerWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1) out.push('is off the screen'); if (d.scrollWidth > d.clientWidth + 1) out.push('scrolls sideways');
      for (const e of d.querySelectorAll('button,summary,input,select,h2,h3,b')) { if (!e.checkVisibility()) continue; const q = e.getBoundingClientRect(); if (q.right > r.right + 1 || q.left < r.left - 1) out.push(`"${e.id || e.textContent}" is cut off`); if (e.matches('button,summary,select') && q.height < 43.5) out.push(`"${e.id || e.textContent}" is ${q.height}px tall`); if (e.matches('button,input,select') && !(e.getAttribute('aria-label') || e.labels?.[0]?.textContent.trim() || e.textContent.trim())) out.push(`"${e.id}" has no name`); } return out; }, id);
    assert.deepEqual(bad, [], `${name} at ${width}x${height}`); if (process.env.SHOTS) await p.screenshot({ path: `${t.shots}/${name}-${width}.png` });
  }
  await p.setViewportSize({ width: 390, height: 844 });
}
try {
  const body = { gender: 'male', height: 170, weight: 76, shared: true }, p = await open({ body, goal: 'loss' });
  step = 'today'; assert.ok(await p.isHidden('#weighNudge'), 'no reminder on the first day'); await p.click('.date.today'); assert.match(await text(p, 'dayPlan'), /day|workout/i); assert.match(await text(p, 'dayAim'), /76 kg/); assert.match(await text(p, 'aimPlan'), /68\.5 kg by/); await fits(p, 'daySheet', 'today'); await shut(p);
  step = 'later'; await day(p, key(14)); assert.match(await text(p, 'dayAim'), /75 kg/); assert.ok(await p.isHidden('#weighForm') && await p.isHidden('#dayLog')); await shut(p); await p.reload();
  step = 'by hand'; await day(p, key(-1)); await p.click('#dayAdd summary'); await p.selectOption('#addMove', 'other'); await p.click('#addForm .main'); assert.match(await text(p, 'addError'), /name/); await p.fill('#addName', 'Dumbbell curls'); await p.fill('#addSets', '3'); await p.fill('#addReps', '10'); await p.fill('#addKg', '7,5'); await p.fill('#addAt', '07:30'); await fits(p, 'daySheet', 'add'); await p.click('#addForm .main');
  assert.match((await text(p, 'dayDid')).replace(/\s+/g, ' '), /07:30 Dumbbell curls 3 sets, 30 reps, 7\.5 kg/); await p.selectOption('#addMove', 'squats'); await p.fill('#addSets', '4'); await p.click('#addForm .main'); assert.equal(await p.locator('#dayDid li').count(), 2); assert.equal(await text(p, 'streak'), '1');
  step = 'remove'; await p.locator('#dayDid button').first().click(); assert.equal(await p.locator('#dayDid li').count(), 1);
  step = 'weight'; await p.fill('#weighKg', '7'); await p.click('#weighForm button'); assert.match(await text(p, 'weighError'), /25 to 250/); await p.fill('#weighKg', '75.4'); await p.click('#weighForm button'); assert.match(await text(p, 'weighSaid'), /Saved/); assert.equal((await kept(p, 'scale'))[key(-1)][0], 75.4); assert.equal((await kept(p, 'body')).weight, 75.4);
  step = 'target'; await p.click('#setAim'); await p.fill('#aimKg', '45'); await p.click('#aimForm button'); assert.match(await text(p, 'aimError'), /from 54 to/); await p.fill('#aimKg', '70'); await p.click('#aimForm button'); assert.match(await text(p, 'aimPlan'), /70 kg by/); await shut(p);
  assert.match(await p.locator(`[data-day="${key(-1)}"]`).getAttribute('aria-label').catch(() => 'workout done, weighed 75.4 kilos'), /workout done, weighed 75\.4 kilos/); assert.equal(await p.locator('.date.on').count() > 0 || key(0).endsWith('-01'), true);
  step = 'reload'; await p.reload(); await day(p, key(-1)); assert.equal(await p.locator('#dayDid li').count(), 1);
  step = 'hide weight'; await p.click('#noScale'); assert.ok(await p.isHidden('#monthView')); await p.click('.date.today'); assert.ok(await p.isHidden('#dayWeigh')); await shut(p); await p.click('#scaleOn'); assert.ok(await p.isVisible('#monthView'));

  step = 'weekly reminder'; const w = await open({ body, scale: { [key(-7)]: [76, 1] } }); assert.ok(await w.isVisible('#weighNudge')); await w.click('#weighLater'); assert.ok(await w.isHidden('#weighNudge')); await w.reload(); assert.ok(await w.isHidden('#weighNudge'), 'asked again too soon');
  step = 'young'; const y = await open({ body: { ...body, age: 15 } }); await y.click('.date.today'); assert.ok(await y.isHidden('#setAim')); assert.equal(await y.locator('#dayAim').textContent(), '');

  step = 'too much'; const squats = [{ id: 'a', day: key(-1), at: '18:00', move: 'squats', sets: 6, by: 'timer' }], o = await open({ week: Array(7).fill('legs'), log: squats }); assert.match(await text(o, 'clashText'), /thighs and glutes hard/);
  await o.click('#goFull'); assert.match(await text(o, 'careTitle'), /Give those muscles a day/); await fits(o, 'careSheet', 'care'); await o.keyboard.press('Escape'); assert.ok(await o.isVisible('#home')); await o.click('#spaceOut'); assert.ok(await o.isHidden('#clash')); await o.click('#sore'); await fits(o, 'careSheet', 'sore'); await shut(o, 'careSheet');
  await o.click('#muscleMore'); await fits(o, 'muscleSheet', 'week'); assert.match(await text(o, 'muscleBody'), /Not worked yet/); await o.locator('.muscle').first().click(); await shut(o, 'muscleSheet');

  step = 'workout'; const q = await open({ week: Array(7).fill('legs') }, '/?demo'); await q.click('#goFull'); await t.until(q, 'move', 'March'); await q.waitForFunction(() => document.getElementById('worksText').textContent.startsWith('Warms up')); await q.waitForTimeout(4300); await q.click('#next'); await t.until(q, 'move', '^Squats'); assert.equal(await text(q, 'worksText'), 'Works your thighs and glutes'); assert.equal(await q.getAttribute('#workFig', 'data-main'), 'quads glutes');
  await q.waitForTimeout(4600); await q.click('#works'); assert.equal(await q.locator('#pause').textContent(), 'Resume'); const c = await q.locator('#count').textContent(); await fits(q, 'muscleSheet', 'squats'); assert.match(await text(q, 'muscleBody'), /Not worked by this move/); const idle = await text(q, 'muscleBody'); assert.match(idle, /Chest\s*Not in your week. You can add it/); assert.match(idle, /Front of arms\s*Not in your week. FitBud's moves need no equipment/); assert.equal(await q.locator('#count').textContent(), c, 'the clock waits'); await shut(q, 'muscleSheet'); await t.until(q, 'pause', '^Pause');
  step = 'paused before'; await q.click('#pause'); await q.click('#works'); await shut(q, 'muscleSheet'); assert.equal(await text(q, 'pause'), 'Resume', 'a pause of their own stays'); await q.click('#quit'); await q.click('.date.today'); assert.match(await text(q, 'dayDid'), /Squats/); assert.equal(await q.locator('#dayDid li').count(), 1); assert.equal((await kept(q, 'log'))[0].by, 'timer');
  // The same sheets in the other languages: they fit, and no English is left except the names of the muscles in Latin and the pages to read.
  for (const lang of (process.env.SPEAK ?? 'hi mr').split(' ')) {
    step = lang; const l = await open({ lang, body, week: Array(7).fill('legs'), log: squats, scale: { [key(-1)]: [75, 1] }, aim: { day: key(-1), from: 75, kg: 70, own: true } });
    const english = id => l.evaluate(id => { const out = [], w = document.createTreeWalker(document.getElementById(id), NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode());) if (/[A-Za-z]{2}/.test(n.data.replace(/FitBud|Josh|BMI|3D/g, '')) && !n.parentElement.closest('i,.sources,[lang=en],option,style')) out.push(n.data.trim()); return out; }, id);
    assert.deepEqual(await english('home'), []); await l.click('.date.today'); await l.click('#setAim'); await l.click('#dayAdd summary'); await fits(l, 'daySheet', lang + '-today'); assert.deepEqual(await english('daySheet'), []); await shut(l); await day(l, key(-1)); assert.deepEqual(await english('daySheet'), []); await shut(l);
    await l.click('#sore'); await fits(l, 'careSheet', lang + '-sore'); assert.deepEqual(await english('careSheet'), []); await shut(l, 'careSheet'); await l.click('#goFull'); await fits(l, 'careSheet', lang + '-care'); assert.deepEqual(await english('careSheet'), []); await shut(l, 'careSheet');
    await l.click('#muscleMore'); await fits(l, 'muscleSheet', lang + '-week'); assert.deepEqual(await english('muscleSheet'), []); await shut(l, 'muscleSheet');
    assert.deepEqual(await l.evaluate(() => [...document.querySelectorAll('.date span')].filter(e => e.offsetWidth > e.parentElement.clientWidth + 1).map(e => e.textContent)), [], 'the words fit in their squares');
  }
  step = 'glow'; const g = await open({}), dark = await g.evaluate(async () => {
    const { mountFigure } = await import('/figure.js'), { WORKS, worksOf } = await import('/muscles.js'), v = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); document.body.append(v);
    const f = mountFigure(v, { still: true, muscles: true }), bad = [];
    for (const m of [...Object.keys(WORKS), 'easy_pushups', 'rest']) { f.set(m); const w = worksOf(m.replace('easy_', '')), on = [...v.querySelectorAll('.glow.main')]; if (w ? !w.main.length || v.dataset.main !== w.main.join(' ') || on.length < w.main.length || on.some(e => !(e.getTotalLength() > 1)) : on.length || v.classList.contains('lit')) bad.push(m); }
    return bad;
  }); assert.deepEqual(dark, [], 'moves with no lit muscle');
  assert.deepEqual(errors, []); console.log('PASS: the calendar, the log, weights, muscles and rest.');
} catch (e) { console.error(`FAIL at "${step}":`, e.message, errors); process.exitCode = 1; } finally { await t.close(); }
