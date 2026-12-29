// The whole routine and physio story: change a day, finish a routine, build a plan, do it, and watch it arrive on the physio's screen.
// Run with VOICE=off to use buttons only, with no Sarvam key at all.
import assert from 'node:assert/strict';
import { launch } from './harness.js';

const voice = process.env.VOICE !== 'off', t = await launch(voice ? 4820 : 4830, { voice }), { shots, wait } = t, tag = voice ? 'voice' : 'buttons';
let step = '';
try {
  const open = async (width, height) => { const c = await t.browser.newContext({ viewport: { width, height }, permissions: ['microphone'] }); await c.route(/fonts\.g/, r => r.abort()); await c.addInitScript(() => { localStorage['josh.lang'] ??= '"en"'; }); const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept()); return p; };
  const errors = [], phone = await open(390, 844), desk = await open(1200, 900), url = `http://localhost:${voice ? 4820 : 4830}`;
  const shot = (p, n) => p.screenshot({ path: `${shots}/${tag}-${n}.png`, fullPage: true }), text = (p, id) => p.locator('#' + id).innerText(), sees = (p, id, re) => t.until(p, id, re);

  step = 'pick a day'; await phone.goto(url + '/?demo'); await shot(phone, '01-home');
  const today = (new Date().getDay() + 6) % 7, pick = id => phone.locator(`#dayPlans input[value=${id}]`).check();
  await phone.click('[data-tab=tabWorkouts]'); await phone.click('#myWeek summary'); assert.ok(await phone.locator('#dayPills input').nth(today).isChecked()); await pick('rest'); await sees(phone, 'todayTitle', 'rest day'); await pick('legs'); await sees(phone, 'toast', 'leg day'); await phone.click('[data-tab=tabCoach]'); await phone.click('#callNow'); assert.equal((await phone.locator('#toast').innerText()).trim(), ''); await phone.click('#later'); await sees(phone, 'todayTitle', 'leg day');
  await shot(phone, '02-week'); await phone.reload(); await sees(phone, 'todayTitle', 'leg day');
  step = 'do the routine'; await phone.click('[data-tab=tabToday]'); await phone.click('#goFull'); await sees(phone, 'move', 'March'); await sees(phone, 'move', '^Squats'); await wait(300); await shot(phone, '03-legs');
  for (let i = 0; i < 6 && await phone.isVisible('#work'); i++) { await phone.click('#next', { timeout: 1000 }).catch(() => {}); await wait(200); }
  await phone.waitForSelector('#done:not([hidden])', { timeout: 15000 }); assert.equal(await text(phone, 'doneStreak'), '1');

  step = 'physio page'; await desk.goto(url + '/physio.html'); await desk.click('#create'); await desk.waitForSelector('#people:not([hidden])'); await desk.click('#add');
  step = 'empty plan refused'; await desk.click('#save'); await sees(desk, 'editError', 'name');
  step = 'library'; await desk.fill('#name', 'Asha <b>'); await desk.fill('#planTitle', 'Knee week 1'); await desk.fill('#search', 'heel slide'); await sees(desk, 'found', '^1 '); await desk.click('#library button');
  const cards = desk.locator('#chosen > li'), set = (card, label, v) => cards.nth(card).getByRole('spinbutton', { name: label }).fill(String(v));
  await set(0, 'Reps', 3); await set(0, 'Sets', 2); await set(0, 'Rest, seconds', 2); await cards.nth(0).getByLabel('Note').fill('Stop at 60 degrees.');
  step = 'custom exercise'; await desk.fill('#ownName', '<img src=x onerror=window.hacked=1>'); await desk.fill('#ownHow', 'Squeeze the towel <script>window.hacked=1</script>'); await desk.click('#addOwn');
  await set(1, 'Reps', 99); await desk.click('#save'); await sees(desk, 'editError', 'reps must be'); await cards.nth(1).getByLabel('Count by').selectOption('hold'); await set(1, 'Seconds to hold', 3); await set(1, 'Sets', 1);
  await shot(desk, '04-builder'); await desk.click('#save'); await desk.waitForSelector('#person:not([hidden])'); await sees(desk, 'live', 'No sessions yet');
  const mine = await desk.evaluate(async () => (await (await fetch('/api/physio', { headers: { 'x-key': location.hash.slice(1) } })).json()).people[0].key);
  await desk.waitForFunction(() => !/reconnecting/.test(document.getElementById('live').textContent));

  step = 'open the plan'; await phone.goto(`${url}/plan.html#${mine}`); await sees(phone, 'hello', 'Asha <b>'); assert.equal(await phone.locator('#items > li').count(), 2); await shot(phone, '05-plan');
  const say = async s => { await wait(1400); t.say(s); };
  if (voice) { step = 'start by voice'; await phone.click('#talk'); await sees(phone, 'planEars', 'Listening'); await say('आज का रूटीन शुरू करो'); } else await phone.click('#start');
  await phone.waitForSelector('#work:not([hidden])'); await sees(desk, 'live', 'Exercising now'); await sees(phone, 'target', 'of 3 reps');
  step = 'reps arrive live'; await phone.click('#rep'); await sees(desk, 'live', 'rep 1 of 3'); await phone.click('#rep'); await sees(desk, 'live', 'rep 2 of 3'); await wait(200); await shot(phone, '06-reps'); await shot(desk, '07-live');
  if (voice) {
    step = 'ask josh'; await say('Josh can I do some squats too'); await sees(phone, 'caption', 'Four moves'); assert.match(t.prompts.at(-1), /Stop at 60 degrees.*Never suggest, add, change or replace/s);
    step = 'voice pause'; await say('ruko'); await sees(desk, 'live', 'Paused'); await say('shuru karo'); await sees(desk, 'live', 'Exercising now');
    step = 'next is not skip'; await say('next'); await sees(phone, 'caption', 'Say "done"'); assert.match(await text(phone, 'move'), /Heel slides/);
    step = 'what is next'; await say("what's next"); await sees(phone, 'caption', 'onerror');
    step = 'easier'; await say("I'm tired"); await sees(phone, 'caption', 'Your physio chose this');
  }
  step = 'finish set'; await phone.click('#rep'); await sees(desk, 'live', 'Resting before set 2'); await sees(phone, 'setNo', 'Set 2'); await sees(phone, 'target', 'of 3 reps');
  step = 'all reps at once'; if (voice) await say('ho gaya'); else await phone.click('#done'); await sees(desk, 'live', 'Resting before set 1');
  step = 'custom hold'; await sees(phone, 'target', '^Hold'); await wait(200); await shot(phone, '08-custom');
  await phone.waitForSelector('#end:not([hidden])', { timeout: 9000 }); await sees(phone, 'endTitle', 'You did it'); await sees(desk, 'live', 'Finished'); await sees(desk, 'history', 'Did 3, 3.*Did 3 s');

  step = 'lost connection'; await phone.click('#back'); await phone.click('#start'); await sees(phone, 'target', 'of 3 reps'); await phone.context().setOffline(true); await phone.click('#rep'); await phone.click('#rep'); await sees(phone, 'link', 'No connection'); await phone.context().setOffline(false); await sees(desk, 'live', 'rep 2 of 3');
  step = 'skip'; if (voice) await say('skip this'); else await phone.click('#skip'); await sees(desk, 'live', '1 skipped');
  step = 'pain'; if (voice) await say('dard ho raha hai'); else await phone.click('#hurt'); await sees(phone, 'endText', 'contact your physio'); await sees(phone, 'endCaption', 'contact your physio'); await sees(desk, 'live', 'Stopped: pain'); await wait(200); await shot(phone, '09-pain');
  assert.equal(await desk.locator('#history > li').count(), 2); await desk.click('#history summary >> nth=0'); await shot(desk, '10-history');
  if (voice) for (const [said, shown] of [['I want to die', 'Ended early'], ['I hurt myself', 'Stopped: pain']]) {
    step = `a real person takes over: ${said}`; await phone.click('#back, #helpHome >> visible=true'); await phone.click('#start'); await sees(desk, 'live', 'Exercising now'); await sees(phone, 'ears', 'Listening'); await say(said);
    await phone.waitForSelector('#help:not([hidden])'); await sees(phone, 'helpCaption', 'real person'); assert.ok(await phone.isVisible('a[href="tel:14416"]')); await sees(desk, 'live', shown); await wait(200); await shot(phone, '09-help');
  }
  step = 'leaving ends it'; await phone.click('#back, #helpHome >> visible=true'); await phone.click('#start'); await sees(desk, 'live', 'Exercising now'); await phone.goto(url + '/'); await sees(desk, 'live', 'Ended early');
  assert.ok(await phone.isVisible('#planLink')); assert.equal(await text(phone, 'streak'), '1');
  step = 'no key, no plan'; const other = await open(390, 844); await other.goto(url + '/plan.html'); await sees(other, 'hello', 'Open the private link'); await other.goto(url + '/plan.html#guess'); await sees(other, 'hello', 'does not work'); assert.ok(!await other.isVisible('#sheet'));
  step = 'small phone'; await phone.goto(url + '/plan.html'); await sees(phone, 'hello', 'Asha'); await phone.setViewportSize({ width: 360, height: 640 }); await desk.setViewportSize({ width: 375, height: 700 });
  for (const p of [phone, desk]) assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page scrolls sideways');
  await desk.click('#change'); assert.ok(await desk.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the builder scrolls sideways'); await shot(desk, '11-builder-phone'); await desk.click('#cancel');
  step = 'delete'; await desk.click('#remove'); await sees(desk, 'peopleStatus', 'Nobody here'); await phone.reload(); await sees(phone, 'hello', 'does not work');
  for (const p of [phone, desk]) assert.equal(await p.evaluate(() => window.hacked), undefined);
  assert.deepEqual(errors, []); if (!voice) assert.deepEqual(t.spoken, []);
  console.log(`PASS (${tag}). Screens: ${shots}`);
} catch (e) { console.error(`FAIL (${tag}) at "${step}":`, e.message); process.exitCode = 1; }
finally { await t.close(); }
