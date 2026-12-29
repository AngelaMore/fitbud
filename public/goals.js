import { t } from './i18n.js';
// What someone wants from FitBud, and the ten exercises that go with it. Also the BMI behind Josh's suggestion.
// Each workout is ten exercises of two minutes: two sets of 45 seconds, with 15 seconds of rest after each. It starts gently and ends with a stretch.
// The choice of moves is general guidance and has not been checked by a physiotherapist.
const ten = moves => ({ moves, sets: 2, work: 45, rest: 15 });
export const GOALS = {
  loss: { name: 'Weight loss', short: 'Keep moving and burn more', title: 'Weight loss workout', icon: 'jumpingjacks', note: 'Lots of moving, short rests. Going steadily every day matters more than going hard once.',
    ...ten(['march', 'jumpingjacks', 'squats', 'highknees', 'reverselunges', 'climbers', 'shouldertaps', 'bridge', 'crunches', 'hipflexor']) },
  gain: { name: 'Weight gain', short: 'Build muscle, slow and strong', title: 'Weight gain workout', icon: 'pushups', note: 'Slow, strong moves that build muscle. Muscle needs food too, so eat a bit more than usual, with protein in every meal.',
    ...ten(['armcircles', 'pushups', 'squats', 'widepushups', 'reverselunges', 'bridge', 'squathold', 'superman', 'plank', 'cobra']) },
  fit: { name: 'General fitness', short: 'Feel stronger, move better', title: 'General fitness workout', icon: 'squats', note: 'A bit of everything: legs, arms, tummy, back and balance.',
    ...ten(['march', 'squats', 'pushups', 'birddog', 'calfraises', 'deadbug', 'reverselunges', 'superman', 'plank', 'childspose']) }
};

export const LIMITS = { height: [100, 230], weight: [25, 250] }; // centimetres, kilograms
export const within = (what, n) => Number.isFinite(n) && n >= LIMITS[what][0] && n <= LIMITS[what][1];
export const toCm = (ft, inch) => (ft * 12 + inch) * 2.54;
export const bmiOf = (cm, kg) => Math.round(kg / (cm / 100) ** 2 * 10) / 10;

// Ranges for Asian Indian adults: healthy from 18.5, overweight from 23 and obese from 25 (Indian consensus guidelines, 2009).
// They are for adults, and the page says so. An age is no longer asked, but some phones still hold one: under 18 a BMI only means something next to a growth chart, so there Josh gives the number and no verdict.
export const BANDS = [18.5, 23, 25];
export function readBody({ age, height, weight }) {
  const bmi = bmiOf(height, weight), kilos = [Math.ceil(18.5 * (height / 100) ** 2), Math.floor(22.9 * (height / 100) ** 2)];
  if (age < 18) return { bmi, band: 'young', goal: 'fit', title: t('Your BMI'), text: t("You're still growing, so the adult ranges don't fit you. A doctor can check it on a growth chart.") };
  const doctor = bmi < 16 || bmi >= 35 ? ` ${t('Please talk to a doctor before you start.')}` : '';
  if (bmi < 18.5) return { bmi, kilos, band: 'low', goal: 'gain', title: t('In the underweight range'), text: t("Let's build some muscle together.") + doctor };
  if (bmi < 23) return { bmi, kilos, band: 'good', goal: 'fit', title: t('In the healthy range'), text: t("Nice. Let's keep you strong.") };
  return { bmi, kilos, band: bmi < 25 ? 'over' : 'high', goal: 'loss', title: bmi < 25 ? t('In the overweight range') : t('In the obese range'), text: t("We'll take it one day at a time.") + doctor };
}
// Josh speaks up once when a choice doesn't suit the numbers. It stays their choice.
export function goalWord(goal, body) {
  if (goal === 'loss' && body?.band === 'low') return t("You're already below the healthy range. I'd pick weight gain or general fitness, and see a doctor before losing any weight.");
  if (goal !== 'fit' && body?.band === 'young') return t("While you're still growing, I'd pick general fitness.");
  return t(GOALS[goal]?.note ?? 'What are we working towards?');
}
