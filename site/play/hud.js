import {
  navy,
  ink,
  paper,
  red,
  yellow,
  teal,
  clamp,
  rect,
  oval,
  arcs,
  label,
  line,
  sprite,
  star,
  tau,
} from './paint.js';
import { phases, time, HZ, ARCH, PHOTO, SLIDE, TRIP } from './engine.js';

export function raceHud(
  c,
  view,
  w,
  h,
  s,
  art,
  margin = { x: 14, y: 14, right: 14 },
  compact = false,
  ghost = null,
) {
  const slim = w <= 850 || h <= 520;
  const portrait = w <= h;
  const scale = clamp(Math.min(w / 1000, h / 590), Math.min(w / 520, 0.71), 1.18);
  const offset = slim ? 8 : 14;
  const x = Math.max(margin.x, offset),
    y = Math.max(margin.y, offset);
  const width = slim ? 209 : 236,
    height = slim ? 53 : 61;
  const controls = compact ? 0 : slim ? 85 : w <= 1150 || h <= 625 ? 101 : 119;
  const timerSize = slim ? 114 : 139;
  const timerX = w - margin.right - controls - timerSize * scale;
  const gap = timerX - (x + width * scale);
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  rect(c, 1, 3, width, height, 15, navy);
  rect(c, 0, 0, width, height, 15, paper, navy, 2.6);
  const r = slim ? 16 : 19;
  oval(c, 29, height / 2, r, r, [teal, red, navy][s.stage]);
  label(c, String(s.stage + 1), 29, height / 2 + 1, r * 1.44, paper);
  label(c, phases[s.stage], 56, slim ? 18 : 21, slim ? 21 : 24, navy, 'Lilita', 'left');
  const edge = width - 69;
  rect(c, 56, height - 19, edge, 7, 4, '#ceb98e');
  rect(c, 56, height - 19, Math.max(6, s.progress * edge), 7, 4, teal);
  for (const f of [0.35, 0.71]) line(c, paper, 2, 56 + edge * f, height - 20, 56 + edge * f, height - 11);
  if (ghost) {
    const pos = 56 + ghost.progress * edge;
    c.save();
    c.setLineDash([2, 3]);
    line(c, navy, 2.5, pos, height - 26, pos, height - 7);
    c.restore();
    star(c, pos, height - 26, 5.2, navy);
  }
  oval(c, 56 + s.progress * edge, height - 15.5, 4.6, 4.6, red, 0, paper, 1.4);
  c.restore();
  c.save();
  c.translate(Math.max(x + width * scale + 4, timerX), y);
  c.scale(scale, scale);
  const room = timerX > x + width * scale;
  if (room) {
    rect(c, 0, 0, timerSize, height, 14, navy);
    label(c, time(s.tick), timerSize / 2, slim ? 18 : 21, slim ? 22 : 26, paper);
    const note =
      s.mode === TRIP
        ? 'TUMBLE!'
        : s.mode === SLIDE
          ? 'SLIDING!'
          : s.falls
            ? s.falls + (s.falls === 1 ? ' FALL' : ' FALLS')
            : 'NO FALLS';
    label(c, note, timerSize / 2, height - 13, 13, s.falls ? '#ffb0a4' : '#ffdd68', 'Nunito');
  }
  c.restore();
  const queueY = portrait ? y + height * scale + 12 : y;
  const size = portrait ? Math.min(w / 370, 0.95) : Math.min(scale, gap / 326);
  if (size > 0.59) {
    c.save();
    const cx = portrait ? w / 2 : (timerX + x + width * scale) / 2;
    c.translate(cx, queueY);
    c.scale(size, size);
    const end = s.dads[0].x > 12110 || (s.reason === ARCH && s.onChute);
    const hold = s.dads[5].due;
    rect(c, -148, 0, 296, 52, 25, '#112941ee', paper, 2.2);
    for (let n = 0; n < 6; n++) {
      const i = 5 - n,
        d = s.dads[i],
        xx = -121 + 35 * n;
      const hot = d.due > 0 && d.due <= 60;
      if (end) {
        const lit = i < s.bulbs;
        oval(c, xx, 26, 15, 15, lit ? yellow : '#304658', 0, lit ? '#fffee0' : '#88999c', 2);
        label(c, String(i + 1), xx, 27, 20, lit ? navy : paper);
        if (!lit && d.due) arcs(c, xx, 26, 15, 1 - d.due / (i * 60), hot ? '#ff6951' : yellow, 3.4);
        if (!lit && d.air && d.due === 0) arcs(c, xx, 26, 15, 1, '#ff8464', 3.4);
      } else {
        oval(c, xx, 26, 15, 15, d.limp ? '#ee8b64' : hot ? '#ffcf2c' : paper);
        sprite(c, d.limp ? art.stumble : art.cast, i, xx - 14, 12, 28, 28);
        if (d.due && i) arcs(c, xx, 26, 15, 1 - d.due / (i * 60), hot ? '#fa5634' : '#ffcb2f', 3.6);
        else if (d.air) arcs(c, xx, 26, 15, 1, '#87d2ba', 3.3);
      }
    }
    const falling = s.mode === SLIDE || s.mode === TRIP;
    const info = end ? 'LIGHTS' : falling ? 'HOLD' : hold ? 'TO LEN' : 'TAIL';
    const data = end
      ? s.bulbs + ' / 6'
      : falling
        ? 'TIGHT'
        : hold
          ? (Math.ceil(hold / 12) / 10).toFixed(1) + 's'
          : 'READY';
    label(c, info, 105, 16, 12, '#ffdf75', 'Nunito');
    label(c, data, 105, 34, 20, paper);
    c.restore();
  } else if (gap > 62 && s.dads[5].due) {
    c.save();
    c.translate((timerX + x + width * scale) * 0.5, y + 3);
    rect(c, -30, 0, 60, 31, 12, navy, paper, 1.8);
    label(c, (Math.ceil(s.dads[5].due / 12) / 10).toFixed(1) + 's', 0, 17, 18, paper);
    c.restore();
  }
  // The rescue indicator is independent of coaching text.
  if ((s.mode === SLIDE || s.mode === TRIP) && s.grip) {
    c.save();
    c.translate(w / 2, portrait ? h * 0.66 : y + height * scale + 19);
    c.scale(clamp(w / 900, 0.7, 1.3), clamp(w / 900, 0.7, 1.3));
    rect(c, -98, -8, 196, 16, 9, navy, paper, 2);
    rect(c, -95, -5, (190 * s.grip) / 30, 10, 6, yellow);
    c.restore();
  }
}

export function tip(s, device, cruise) {
  const pad = device === 'pad',
    keys = device === 'keys',
    mouse = device === 'pointer';
  const jump = keys ? 'Space' : pad ? 'A' : 'Hop';
  const save = keys ? 'A + Shift' : pad ? 'X + B' : mouse ? 'Brake' : 'Brake + Bunch';
  const bunch = keys ? 'Shift' : pad ? 'B' : 'Bunch';
  const x = s.dads[0].x;
  if (s.mode === PHOTO) return '';
  if (s.mode === TRIP || s.mode === SLIDE) {
    if (s.onChute && x >= 11780) return 'Hold ' + save + ' to catch the next lip!';
    return 'Hold ' + save + ' to stop the slide!';
  }
  if (s.rescue > 0) return 'Caught! Release ' + (mouse ? 'Brake' : bunch) + ' to spring forward.';
  if (s.anchor >= 42 && x < 9456) {
    if (s.charge === 1 && s.bunch > 0.9) return 'Let go and jog to spring up two steps!';
    return 'Braced! Hold ' + jump + ' for a double step.';
  }
  if (s.dads[0].jam > 20) return 'Hold ' + jump + ' for a high hop. Release to climb.';
  if (s.dads.some((d, i) => i > 0 && d.jam > 34)) return 'Tail stuck! Brake, bunch up and hop.';
  if (s.bulbs) return s.bulbs + ' of 6 across. Keep jogging!';
  if (x < 80 && !cruise && !s.keys)
    return keys ? 'Hold D to jog' : pad ? 'Push right to jog' : 'Tap Jog to keep running';
  if (s.furthest < 540 || (s.trigger < 2 && s.falls > 0 && x < 456)) {
    if (s.charge) return 'Release ' + jump + ' at the chalk marks ///';
    if (x < 390) return 'Hold ' + jump + ' early. Release at /// to hop.';
    if (s.tick < 340 && !s.waves) return 'Release ' + jump + ' now!';
  }
  if (x > 521 && x < 985 && s.dads[5].due) return 'Keep your pace. Watch the stripes!';
  if (x > 1110 && x < 1500) return 'Fill the hop meter for the bales.';
  if (x > 3880 && x < 4780) return 'Jump onto the counter. Mind the awning!';
  if (x > 5560 && x < 5830 && !s.bonks) return 'Short hops under the low roof.';
  if (x > 8800 && x < 9180) return 'Brake and bunch against a step. Add a full hop!';
  if (x > 11620 && x < 12089) return 'One medium hop. Then stay low!';
  return '';
}
