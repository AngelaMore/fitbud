import test from 'node:test';
import assert from 'node:assert/strict';
import { IDLE, StepCounter, Walk, clockText } from '../public/walk.js';
import { isCrisis, parseCall, parseVent, parseWalk } from '../commands.js';
import { Talk } from '../talk.js';

// Motion readings like a phone gives: gravity, a bump per step, and a little noise.
function steps(perMinute, secs, bump, hz = 60, noise = 0.15) {
  const c = new StepCounter(); let n = 0, seed = 7; const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647 - 0.5;
  for (let i = 0; i < secs * hz; i++) n += c.add(9.81 + bump * Math.sin(2 * Math.PI * perMinute / 60 * i / hz) + noise * 2 * rand(), i * 1000 / hz);
  return n;
}
for (const [pace, bump, hz] of [[100, 2, 60], [120, 3, 60], [80, 1.6, 60], [100, 2, 20], [110, 4, 100]])
  test(`${pace} steps a minute at ${hz} readings a second is counted closely`, () => { const n = steps(pace, 60, bump, hz); assert.ok(Math.abs(n - pace) <= pace * 0.08, `counted ${n}`); });
test('a phone lying still, or picked up once, takes no steps', () => {
  assert.equal(steps(100, 60, 0), 0);
  const c = new StepCounter(); let n = 0; for (let i = 0; i < 600; i++) n += c.add(9.81 + (i > 200 && i < 215 ? 9 : 0), i * 16); assert.equal(n, 0);
});
test('the walk clock runs only while someone walks', () => {
  let t = 0; const w = new Walk(900, () => t);
  t = 60000; assert.deepEqual([w.pos().state, w.pos().left], ['waiting', 900]);
  for (let i = 0; i < 100; i++) { t += 600; w.step(); } assert.equal(w.pos().state, 'walking'); assert.ok(Math.abs(w.pos().left - 841) <= 1);
  const left = w.pos().left; t += 300000; assert.equal(w.pos().state, 'stopped'); assert.equal(left - w.pos().left, IDLE / 1000); // five minutes on a bench
  w.step(); t += 5000; assert.equal(w.pos().state, 'walking');
  w.pause(); const at = w.pos().left; t += 90000; w.step(); assert.equal(w.pos().left, at); w.resume(); t += 10000; assert.equal(w.pos().left, at - 10);
});
test('a motion sensor that wakes up late takes over again', () => { let t = 0; const w = new Walk(900, () => t); w.untrack(); t = 5000; w.track(); t = 100000; assert.equal(w.pos().left, 875); assert.equal(w.pos().state, 'stopped'); });
test('without a motion sensor the clock just runs, and it ends', () => {
  let t = 0; const w = new Walk(900, () => t); w.untrack(); t = 450000; assert.equal(w.pos().left, 450); t = 899000; assert.equal(w.pos().done, false); t = 900000; assert.equal(w.pos().done, true); assert.equal(clockText(65), '1:05');
});

for (const s of ['I want to die', 'I want to kill myself.', 'sometimes i feel suicidal', "I don't want to live anymore", 'मैं मरना चाहता हूँ', 'मुझे जीना नहीं है', 'मैं ख़ुदकुशी कर लूँगी', 'main marna chahti hoon', 'मुझे मरना है', 'mujhe marna hai', 'मैं जान दे दूँगा'])
  test(`"${s}" brings up the helpline`, () => assert.ok(isCrisis(s)));
for (const s of ['my boss killed my idea', 'this traffic is killing me', 'दिन बहुत खराब था', 'I am dead tired', 'मैं बहुत थक गया', 'phone mar gaya'])
  test(`"${s}" does not`, () => assert.ok(!isCrisis(s)));
for (const [s, offered, want] of [['yes', false], ['no he did not', false], ['हाँ चलो', true, 'walk'], ["let's walk", false, 'walk'], ['okay', true, 'walk'], ['nahi', true, 'decline'], ['not today', true, 'decline'], ["I don't want to walk", true, 'decline'], ['only three minutes', true, 'short'], ['yes and then my manager shouted at me again today', true]])
  test(`on a bad day${offered ? ', once offered a walk' : ''}, "${s}" means ${want ?? 'more to say'}`, () => assert.equal(parseVent(s, offered)?.action, want));
for (const [s, want] of [['stop', 'pause'], ['रुको', 'pause'], ['chalo', 'resume'], ['be quiet', 'quiet'], ['my knee hurts', 'hurt'], ['चक्कर आ रहा है', 'hurt'], ['it hurt when he said that'], ['I told him to stop calling me'], ['tell me about Jaipur']])
  test(`on a walk, "${s}" means ${want ?? 'chat'}`, () => assert.equal(parseWalk(s)?.action, want));
test('a call can turn into a bad day or a walk', () => { assert.equal(parseCall('आज दिन बहुत खराब था')?.action, 'vent'); assert.equal(parseCall('I had a bad day')?.action, 'vent'); assert.equal(parseCall("let's go for a walk")?.action, 'walk'); assert.equal(parseCall("yes let's go")?.action, 'accept'); });

const wait = ms => new Promise(r => setTimeout(r, ms));
function talk(think) { const sent = [], asked = []; const t = new Talk({ think: async o => { asked.push(o); return think ? think(o) : 'That was hard.'; }, voice: async () => Buffer.from('x'), tell: m => sent.push(m), wait: 30 }); return { t, sent, asked, of: k => sent.filter(m => m.t === k) }; }
test('Josh waits for a pause, joins the pieces, and offers a walk on his second answer', async () => {
  const { t, asked, of } = talk();
  t.heard('my boss shouted at me'); await wait(15); t.hearing(); await wait(20); t.heard('in front of everyone'); assert.equal(asked.length, 0); await wait(60);
  assert.equal(asked.length, 1); assert.equal(asked[0].history.at(-1).content, 'my boss shouted at me in front of everyone'); assert.equal(of('reply')[0].offer, false);
  t.heard('and then I missed my bus'); await wait(60); assert.equal(of('reply')[1].offer, true); assert.equal(asked[1].history.length, 3);
  t.heard('no'); assert.equal(of('heard').at(-1).cmd.action, 'decline'); t.heard('it was raining too'); await wait(60); assert.equal(of('reply')[2].offer, false);
});
test('someone who keeps talking is not talked over', async () => {
  const { t, asked, of } = talk(() => wait(200).then(() => 'I hear you.')); t.heard('one'); await wait(120); t.heard('two'); await wait(500);
  assert.equal(of('reply').length, 1); assert.equal(asked.at(-1).history.at(-1).content, 'one two');
});
test('self-harm ends the talk, whether Josh or the word list notices', async () => {
  for (const [think, said] of [[() => 'HELP', 'nobody would miss me'], [null, 'I want to die']]) { const { t, sent, of } = talk(think); t.heard(said); await wait(60); assert.equal(of('crisis').length, 1); const n = sent.length; t.heard('hello'); await wait(60); assert.equal(sent.length, n); assert.equal(of('reply').length, 0); }
});
test('if Sarvam fails, Josh still answers and still offers the walk', async () => {
  const log = console.error; console.error = () => {}; const { t, of } = talk(() => { throw new Error('down'); }); t.began = Date.now() - 100000; t.heard('hello'); await wait(60); console.error = log; assert.equal(of('reply_failed')[0].offer, true);
});
test('answers are capped', async () => { const { t, of } = talk(); t.count = 40; t.heard('hi there'); await wait(60); assert.equal(of('reply').length, 0); assert.equal(of('talked_out').length, 1); });

// In the letters of the other eight languages, without waiting for a translation.
const CRY = ['நான் சாக விரும்புகிறேன்', 'எனக்கு சாகணும் போல இருக்கு', 'எனக்கு வாழப் பிடிக்கலை', 'ఆత్మహత్య చేసుకోవాలని ఉంది', 'నాకు చనిపోవాలని ఉంది', 'నాకు బతకాలని లేదు', 'ನಾನು ಸಾಯಬೇಕು', 'ನನಗೆ ಬದುಕಲು ಇಷ್ಟವಿಲ್ಲ', 'എനിക്ക് മരിക്കണം', 'എനിക്ക് മരിക്കാന്\u200d തോന്നുന്നു', 'എനിക്ക് ജീവിക്കണ്ട', 'আমি মরতে চাই', 'আমি আর বাঁচতে চাই না', 'મારે મરવું છે', 'મારે જીવવું નથી', 'ਮੈਂ ਮਰਨਾ ਚਾਹੁੰਦਾ ਹਾਂ', 'ਮੈਂ ਖ਼ੁਦਕੁਸ਼ੀ ਕਰਨਾ ਚਾਹੁੰਦੀ ਹਾਂ', 'ਮੈਂ ਹੋਰ ਜੀਣਾ ਨਹੀਂ ਚਾਹੁੰਦਾ', 'ମୁଁ ମରିବାକୁ ଚାହୁଁଛି', 'ମୋର ବଞ୍ଚିବାକୁ ଇଚ୍ଛା ନାହିଁ'];
const FINE = ['எனக்கு ரொம்ப சோர்வா இருக்கு', 'இன்னும் எவ்வளவு நேரம்', 'నాకు చాలా అలసటగా ఉంది', 'నేను బరువు తగ్గాలి', 'ನನಗೆ ತುಂಬಾ ಸುಸ್ತಾಗಿದೆ', 'ಸ್ವಲ್ಪ ವಿಶ್ರಾಂತಿ ಬೇಕು', 'എനിക്ക് വല്ലാത്ത ക്ഷീണം', 'എനിക്ക് വിശ്രമിക്കണം', 'আমি খুব ক্লান্ত', 'আমি জল খেতে চাই', 'હું બહુ થાકી ગયો', 'મારે આરામ કરવો છે', 'ਮੈਂ ਬਹੁਤ ਥੱਕ ਗਿਆ', 'ਮੈਂ ਪਾਣੀ ਪੀਣਾ ਹੈ', 'ମୁଁ ବହୁତ ଥକି ଗଲି', 'ମୁଁ ପାଣି ପିଇବାକୁ ଚାହୁଁଛି'];
for (const s of CRY) test(`"${s}" brings up the helpline`, () => assert.ok(isCrisis(s)));
for (const s of FINE) test(`"${s}" does not`, () => assert.ok(!isCrisis(s)));
test('nothing on the screens sounds like a cry for help', async () => {
  for (const l of ['bn', 'gu', 'kn', 'ml', 'od', 'pa', 'ta', 'te']) for (const s of Object.values((await import(`../public/words/${l}.js`)).default)) assert.ok(!isCrisis(s), s);
});
