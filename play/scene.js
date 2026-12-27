import {
  texture,
  clamp,
  smooth,
  mix,
  hash,
  line,
  oval,
  rect,
  label,
  paper,
  navy,
  red,
  yellow,
  star,
  sprite,
  grad,
  tau,
} from './paint.js';
import { field, backdrop, obstacles } from './course.js';
import { drawDads, ghost } from './dads.js';
import { ARCH, PHOTO, HZ, TRIP, SLIDE, RUN } from './engine.js';

function impact(c, s, t, motion) {
  if (s.mode === TRIP && s.age < 30) {
    const d = s.dads[s.who],
      x = d.x,
      y = -d.y - (s.reason === ARCH || s.reason === 4 ? 146 : 14);
    const r = 35 + s.age * 1.53 * motion;
    for (let i = 0; i < 11; i++) {
      const a = (i * tau) / 11 + 0.1;
      const w = r + 16 + 11 * hash(i);
      line(
        c,
        i % 3 ? '#fff2ac' : '#ff7a37',
        5,
        x + Math.cos(a) * r,
        y + Math.sin(a) * r,
        x + Math.cos(a) * w,
        y + Math.sin(a) * w,
      );
    }
  }
  if (!motion) return;
  if (s.bulbs > 0 || s.mode === PHOTO) {
    for (let i = 0; i < 64; i++) {
      const u = (hash(i) * 4 + t * 0.64) % 1;
      const angle = hash(i * 3.3) * 10 + t * 5;
      const x = 12256 + (hash(i + 0.24) - 0.4) * 1090 + Math.sin(7 * u + i) * 32;
      const y = -1530 + u * 536;
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = ['#f33e24', '#ffe581', '#34a4af', '#fff3ca', '#e9853f'][i % 5];
      c.fillRect(-5, -2, 10, 6 * Math.cos(angle));
      c.restore();
    }
  }
  if (s.mode === SLIDE) {
    const d = s.dads[0];
    for (let i = 0; i < 20; i++) {
      const u = (hash(i) * 3 + t * 2.4) % 1;
      const x = d.x + 35 + u * 245,
        y = -d.y - 27 - Math.sin(u * Math.PI) * (20 + 40 * hash(i * 2.6));
      c.save();
      c.globalAlpha = (1 - u) * 0.72;
      oval(c, x, y, 5 + u * 14, 3 + u * 8, '#ffedd1');
      c.restore();
    }
  }
}

function dust(c, s, time, motion) {
  if (!motion || s.mode !== RUN) return;
  for (let j = 0; j < 6; j++) {
    const d = s.dads[j];
    if (d.air || d.vx < 70) continue;
    for (let i = 0; i < 4; i++) {
      const t = (time * 3.4 + j * 0.13 + i * 0.35) % 1;
      const x = d.x - 19 - t * (32 + hash(i * j) * 23);
      const y = -d.y - 1 - Math.sin(t * Math.PI) * (7 + 10 * hash(i + 2 * j));
      c.save();
      c.globalAlpha = 0.55 * (1 - t);
      oval(c, x, y, 2 + t * 4, 2 + t, '#fff3c2');
      c.restore();
    }
  }
}

// Center on the terrain, not on the leading head. Even a high hop leaves
// the ground and the entire lagging suit in view.
export function framing(w, h, course, s, motion = 1) {
  const lead = s.dads[0].x;
  const portrait = w <= h;
  const width = portrait ? 1030 : w / h < 1.25 ? 1130 : 1240;
  const unit = Math.min(w / width, h / 615),
    vw = w / unit,
    vh = h / unit;
  const focus = clamp((vw - 1240) / 500);
  const atStart = smooth((320 - lead) / 320);
  const left = lead - vw * (portrait ? 0.608 : 0.548 - 0.041 * focus - 0.046 * atStart);
  let level = 0;
  for (let j = -5; j <= 4; j++) {
    const x = lead + j * 72;
    const y = course.terrain(x);
    level += (s.onChute ? course.chute(x) : y + (course.support(x) - y) * 0.58) * 0.1;
  }
  const base = h * (portrait ? 0.59 : 0.714);
  const shake = s.mode === TRIP && motion ? Math.max(0, 1 - s.age / 24) * Math.sin(s.age * 1.74) * 4 : 0;
  const offset = base / unit + level + shake;
  return { left, right: left + vw, low: vh - offset, high: -offset, offset, unit, vw, vh, base, portrait };
}

export function makeScene(canvas, art, course) {
  const c = canvas.getContext('2d', { alpha: false });
  const grain = texture(c);
  let w = 1280,
    h = 720,
    ratio = 1;
  function resize(width, height, dpr = 1) {
    w = width;
    h = height;
    ratio = Math.min(dpr, 2.4, Math.sqrt(3100000 / (w * h)));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.imageSmoothingQuality = 'medium';
  }
  function draw(
    state,
    { ghostState = null, seconds = state.tick / HZ, reduce = false, after = null, lens = null } = {},
  ) {
    const t = reduce ? 1 : seconds;
    const motion = reduce ? 0 : 1;
    const view = framing(w, h, course, state, motion);
    const { base, left, unit, offset } = view;
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    // Editorial crops are applied before drawing, preserving the source
    // painting detail in close-ups of the same race.
    if (lens) {
      const [zoom, x, y] = lens;
      c.translate(w * x * (1 - zoom), h * y * (1 - zoom));
      c.scale(zoom, zoom);
    }
    backdrop(c, art, w, h, state, t, base, unit);
    c.save();
    c.scale(unit, unit);
    c.translate(-left, offset);
    field(c, art, view, course, state, t, grain);
    obstacles(c, art, view, course, state, t, grain);
    if (ghostState) ghost(c, ghostState);
    dust(c, state, t, motion);
    drawDads(c, art, state, t, motion, grain);
    impact(c, state, t, motion);
    c.restore();
    if (after) after(c, view, w, h);
    return view;
  }
  resize(w, h);
  return { resize, draw };
}
