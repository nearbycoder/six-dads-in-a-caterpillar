// Public input recordings. The number in each pair is the number of
// simulation ticks before releasing Space, then the length of the hold.
// All four controls stay in the same 4-bit format as the live game.
import { DRIVE, BRAKE, HOP, BUNCH } from '../site/play/engine.js';
import { record } from '../site/play/tape.js';

export const clean = [
  [261, 12],
  [598, 18],
  [879, 32],
  [1152, 42],
  [1355, 54],
  [1653, 54],
  [1977, 54],
  [2152, 42],
  [2875, 54],
  [3609, 42],
  [3832, 32],
  [4294, 54],
  [4976, 54],
  [5541, 32],
  [5690, 32],
  [5836, 42],
  [6202, 42],
  [6453, 54],
  [6634, 43],
  [6918, 54],
  [7295, 25],
];
export const collapse = [...clean.slice(0, -1), [7287, 40]];
export function runner(plan = clean) {
  return (tick) => DRIVE | (plan.some(([end, len]) => tick >= end - len && tick < end) ? HOP : 0);
}
export const perfect = runner();
const risk = runner(collapse);
export function arch(tick) {
  return tick >= 7577 && tick < 7618 ? DRIVE | BUNCH : risk(tick);
}
export function catchSlide(tick) {
  return tick >= 7652 && tick < 7820 ? BRAKE | BUNCH : arch(tick);
}
export function tape(inputs, ticks) {
  const log = [];
  for (let n = 0; n < ticks; ++n) record(log, inputs(n));
  return log;
}
export function playback(game, inputs, ticks, before) {
  game.reset();
  for (let i = 0; i < ticks; ++i) {
    if (before) before(game.state);
    game.step(inputs(i));
  }
  return game.state;
}

// Coast long enough for the tail to jump early on the first noodle.
export const earlyTail = (tick) => (tick >= 553 && tick < 573 ? 0 : tick >= 573 ? DRIVE : perfect(tick));

// Dig in, catch a step, rebound over the lip and take the last hop low.
export function comeback(tick) {
  if (tick < 7820) return catchSlide(tick);
  if (tick < 7855) return DRIVE | HOP | BUNCH;
  if (tick >= 8160 && tick < 8186) return DRIVE | HOP;
  return DRIVE;
}

// A held brake and drawstring preload the suit at the first stand.
// Each dad's next landing is on the second row, one runner per 60 ticks.
const approach = runner(clean.slice(0, 13));
export function doubleStep(tick) {
  if (tick < 5600) return approach(tick);
  if (tick < 5678) return BRAKE | BUNCH;
  if (tick < 5732) return BRAKE | BUNCH | HOP;
  if (tick >= 5905 && tick < 5947) return DRIVE | HOP;
  return DRIVE;
}
