// "Too hard": the same time slot, with a lower-impact version of the move. Josh says its easy_ line from lines.js,
// so each name here has to match those words.
import { MOVE_NAMES } from './lines.js';
import { LIBRARY } from './library.js';
import { screen, t } from './i18n.js';
const NAMES = {
  jumpingjacks: 'Step-out jacks', highknees: 'March on the spot', climbers: 'Slow step-ins', plank: 'Knee plank', pushups: 'Knee push-ups', widepushups: 'Half knee push-ups',
  shouldertaps: 'Kneeling shoulder taps', squats: 'Half squats', squathold: 'High squat hold', reverselunges: 'Small lunges', bridge: 'Low bridge', crunches: 'Small crunches', superman: 'Arms-only superman',
  birddog: 'Leg-only bird dog', deadbug: 'Legs-only dead bug', cobra: 'Low cobra', kneestochest: 'One knee to chest'
};
// What a move is called on the screen, in the screen's language.
export const moveHow = move => LIBRARY[move].how[screen()] ?? t(LIBRARY[move].how.en);
export const moveName = move => LIBRARY[move]?.name[screen()] ?? t(MOVE_NAMES[move]);
export const easyName = move => NAMES[move] ? t(NAMES[move]) : t('Gentle {move}', { move: moveName(move).toLowerCase() });
