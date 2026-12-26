// The first pages in Chrome: opening, log in, about you, goal, ten exercises. Then the same account on a second phone.
import assert from 'node:assert/strict';
import { launch } from './harness.js';
const port = 4960, url = `http://localhost:${port}`, t = await launch(port, { voice: false }), errors = []; let step = '';
const phone = async (o = {}) => { const c = await t.browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', first: true, ...o }); await c.route(/fonts\.g/, r => r.abort()); const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); await p.goto(url); return p; };
const on = (p, id) => p.waitForSelector(`#${id}:not([hidden])`, { timeout: 8000 }), text = (p, id) => p.locator('#' + id).innerText();
try {
  const p = await phone();
  step = 'opening'; await on(p, 'hi'); await p.click('#hiGo'); await on(p, 'login');
  step = 'wrong details'; await p.fill('#email', 'asha@'); await p.click('#loginGo'); assert.match(await text(p, 'loginError'), /name@example\.com/); assert.equal(await p.evaluate(() => document.activeElement.id), 'email');
  await p.fill('#email', 'asha@example.com'); assert.equal(await text(p, 'loginError'), ''); await p.fill('#password', 'short'); await p.click('#loginGo'); assert.match(await text(p, 'loginError'), /8 characters/);
  await p.click('#peek'); assert.equal(await p.getAttribute('#password', 'type'), 'text'); await p.fill('#password', 'long enough');
  step = 'account'; await p.click('#loginGo'); await on(p, 'about'); assert.equal(await p.evaluate(() => document.activeElement.tagName), 'H1'); assert.equal(await p.title(), 'About you - FitBud');
  step = 'reload halfway'; await p.reload(); await on(p, 'about');
  step = 'BMI'; await p.fill('#meetName', 'Asha'); await p.fill('#age', '26'); await p.fill('#height', '16'); await p.fill('#weight', '68'); await p.click('#aboutGo'); assert.match(await text(p, 'aboutError'), /100 to 230 cm/);
  await p.fill('#height', '165'); await p.selectOption('#unit', 'ft'); assert.deepEqual([await p.inputValue('#height'), await p.inputValue('#inches')], ['5', '5']); await p.selectOption('#unit', 'cm'); assert.equal(await p.inputValue('#height'), '165');
  await p.click('#aboutGo'); assert.equal(await text(p, 'bmi'), '25.0'); assert.match(await text(p, 'bandText'), /51 to 62 kg/);
  step = 'goal'; await p.click('#aboutGo'); await on(p, 'goal'); assert.ok(await p.isChecked('[name=goal][value=loss]')); await p.keyboard.press('Tab'); await p.keyboard.press('ArrowDown'); assert.ok(await p.isChecked('[name=goal][value=gain]')); assert.match(await text(p, 'goalWord'), /protein/);
  step = 'exercises'; await p.click('#goalGo'); await on(p, 'moves'); assert.equal(await p.locator('#ten li').count(), 10); assert.match(await text(p, 'movesTitle'), /Weight gain/);
  step = 'workout'; await p.click('#movesGo'); await p.click('#camSkip'); await t.until(p, 'move', 'Arm circles'); assert.equal((await text(p, 'round')) + (await p.locator('#moveNo').textContent()), 'Move 1 of 10, set 1 of 2'); assert.equal(await p.locator('#bars i').count(), 10);
  await p.click('#next'); await t.until(p, 'move', '^Push-ups'); await p.click('#quit'); await on(p, 'home');
  step = 'home'; assert.match(await text(p, 'goMoves'), /My 10 exercises/); for (const id of ['goMoves', 'talk', 'callNow', 'goWalk', 'badDay', 'camCheck', 'myWeek']) assert.ok(await p.isVisible('#' + id), id); assert.ok(await p.isVisible('a[href="/physio.html"]'));
  assert.equal(await p.locator('#monthBody [aria-current=date]').count(), 1); await p.click('#monthBack'); assert.equal(await p.locator('#monthBody [aria-current=date]').count(), 0);
  step = 'saved to the account'; const day = await p.evaluate(() => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); });
  await p.evaluate(d => { localStorage['josh.days'] = JSON.stringify([d]); }, day); await p.reload(); await on(p, 'home'); await p.waitForTimeout(800);
  const kept = await p.evaluate(async () => (await fetch('/api/account')).json()); assert.deepEqual(kept.data.days, [day]); assert.equal(kept.data.goal, 'gain'); assert.ok(!JSON.stringify(kept).includes('165'), 'height left the phone');
  step = 'second phone'; const q = await phone(); await q.click('#hiLogin'); await q.fill('#email', 'asha@example.com'); await q.fill('#password', 'not this one'); await q.click('#loginGo'); await t.until(q, 'loginError', "don't match");
  await q.fill('#password', 'long enough'); await q.click('#loginGo'); await on(q, 'home'); assert.equal(await text(q, 'streak'), '1'); assert.match(await text(q, 'goMoves'), /Weight gain/);
  step = 'log out'; await q.click('#inOut'); await t.until(q, 'inOut', 'Log in'); assert.equal(await text(q, 'streak'), '0'); assert.equal((await q.evaluate(async () => (await fetch('/api/account')).status)), 401); assert.equal(await q.evaluate(() => localStorage['josh.goal'] ?? null), null);
  step = 'other sites'; assert.equal((await fetch(url + '/api/account/login', { method: 'POST', body: 'x=1', headers: { 'content-type': 'application/x-www-form-urlencoded' } })).status, 415);
  step = 'same email'; await q.click('#inOut'); await q.click('#loginSwap'); await q.fill('#email', 'asha@example.com'); await q.fill('#password', 'long enough'); await q.click('#loginGo'); await t.until(q, 'loginError', 'already has an account'); assert.equal(await text(q, 'loginGo'), 'Log in');
  step = 'guest under 18'; const g = await phone(); await g.click('#hiGuest'); await g.fill('#age', '15'); await g.fill('#height', '160'); await g.fill('#weight', '80'); await g.click('#aboutGo'); assert.ok(await g.isHidden('#scale')); await g.click('#aboutGo'); assert.ok(await g.isChecked('[name=goal][value=fit]'));
  assert.deepEqual(errors, []); console.log('PASS: the first pages, accounts on two phones, and home.');
} catch (e) { console.error(`FAIL at "${step}":`, e.message); process.exitCode = 1; } finally { await t.close(); }
