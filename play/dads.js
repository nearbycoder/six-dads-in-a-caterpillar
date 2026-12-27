import {
  ink,
  navy,
  red,
  paper,
  yellow,
  tau,
  clamp,
  mix,
  smooth,
  grad,
  line,
  rect,
  oval,
  shape,
  sprite,
  arcs,
  label,
  star,
} from './paint.js';
import { PHOTO, ARCH, AWNING } from './engine.js';

const skin = ['#ee9966', '#9c5536', '#ffad72', '#e68b5a', '#824025', '#fca377'];
const back = ['#c46344', '#683320', '#d67446', '#ac5738', '#562c26', '#d56b4a'];
const shoes = [
  ['#165487', '#184774'],
  ['#b32823', '#186c63'],
  ['#204872', '#c45522'],
  ['#58386c', '#2e8787'],
  ['#456331', '#d7a81d'],
  ['#b32f2c', '#215579'],
];
const stripes = ['#d22d22', '#eda812', '#264779', '#cc3024', '#588440', '#5f417a'];
const widths = [121, 114, 100, 117, 122, 112],
  heads = [80, 77, 79, 78, 85, 76];
const lift = [1, -1, 6, -2, -5, 0],
  steps = [124, 112, 105, 118, 134, 97];
const stride = [28, 22, 27, 25, 23, 19],
  bobs = [5, 4, 7, 6, 3, 5];

function makePose(s, d, i, seconds, motion) {
  const speed = clamp(Math.abs(d.vx) / 165);
  const phase = tau * (d.stride / steps[i] + i * 0.177 + 0.13);
  const limp = smooth(d.limp / 17);
  const squat = !i ? s.charge : d.due > 0 ? clamp(1 - d.due / 24) * 0.69 : 0;
  const wave = Math.sin(seconds * 3.4 + i * 1.1);
  const bob = (d.air ? 0 : (Math.abs(Math.sin(phase)) * bobs[i] - 1) * speed) + wave * 1.5 * motion;
  const h = 72 + lift[i] + bob - squat * 20;
  const lean = clamp(d.vx / 1650, -0.24, 0.17) - clamp(d.vy / 5300, -0.07, 0.12);
  const x = d.x,
    y = -d.y;
  return {
    x,
    y,
    phase,
    i,
    d,
    speed,
    limp,
    squat,
    wave,
    cx: x + (i === 5 ? -4 : 0) + lean * 13,
    cy: y - mix(h, 37 + Math.sin(i + seconds * 12) * 3 * motion, limp),
    angle: mix(
      lean + Math.cos(phase) * 0.038 * speed,
      -0.48 + 0.16 * Math.sin(i * 7 + seconds * 11) * motion,
      limp,
    ),
  };
}

function shoe(c, i, side, tilt) {
  c.rotate(tilt);
  c.fillStyle = shoes[i][side];
  c.strokeStyle = '#38242a';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(-8, -8);
  c.bezierCurveTo(-4, -5, 1, -6, 5, -9);
  c.lineTo(11, -5);
  c.quadraticCurveTo(24, -5, 22, 5);
  c.quadraticCurveTo(15, 8, -9, 5);
  c.quadraticCurveTo(-12, -2, -8, -8);
  c.fill();
  c.stroke();
  line(c, '#fff1c7', 3.2, -8, 4, 7, 5, 20, 3);
  line(c, '#fff9e0', 1.8, 5, -6, 2, -3);
  line(c, '#fff9e0', 1.8, 9, -4, 6, -1);
  line(c, '#ffffffab', 1.3, -7, -4, -3, -2);
}

// Two linked bones solve backward from a planted shoe. Their targets
// follow a stance/swing cycle on the ground and a kick arc in the air.
function leg(c, p, side) {
  const { x, y, i, d, cy, phase, speed, limp, squat } = p;
  const dir = side ? -1 : 1;
  const u = phase + side * Math.PI;
  const hipX = x + 10 * dir,
    hipY = cy + 19;
  let footX = x + dir * (10 + 2 * Math.sin(i * 5.35)) + Math.cos(u) * speed * stride[i];
  let footY = y - 7 - Math.max(0, -Math.sin(u)) ** 1.6 * speed * (i === 2 ? 28 : 21);
  let tilt = Math.min(0, Math.sin(u)) * speed * 0.88 + 0.05;
  if (d.air && !d.limp) {
    const reach = clamp((d.y - d.floor + 22) / 76);
    const t = clamp(d.vy / 450, -1, 1);
    footX = mix(footX, x + dir * (36 + 7 * t) + 9 * t, reach);
    footY = mix(footY, y - 14 - 14 * t - (side ? 8 : 2), reach);
    tilt = mix(tilt, dir * -0.49 - t * 0.2 + (side ? 1.1 : 0), reach);
  }
  footX = mix(footX + dir * squat * 3, x + dir * 47, limp);
  footY = mix(footY, y - 10 - side * 15, limp);
  tilt = mix(tilt, side ? 0.7 : -0.85, limp);
  const dx = footX - hipX,
    dy = footY - hipY;
  const distance = Math.max(1, Math.hypot(dx, dy));
  const bend = Math.sqrt(Math.max(9, 27 * 27 - distance * distance * 0.25));
  const kneeX = (footX + hipX) * 0.5 + (dy / distance) * bend;
  const kneeY = (footY + hipY) * 0.5 - (dx / distance) * bend;
  const thick = [15, 13, 10, 16, 18, 13][i];
  const sockX = mix(footX, kneeX, 0.72),
    sockY = mix(footY, kneeY, 0.72);
  line(c, '#503125', thick + 2, hipX, hipY, kneeX, kneeY);
  line(c, '#503125', thick * 0.77 + 2, kneeX, kneeY, footX, footY);
  line(c, side ? back[i] : skin[i], thick, hipX, hipY, kneeX, kneeY);
  line(c, side ? back[i] : skin[i], thick * 0.77, kneeX, kneeY, footX, footY);
  if (!side) line(c, '#ffe0a390', 2, kneeX + thick * 0.27, kneeY - 5, kneeX + thick * 0.3, kneeY - 2);
  line(c, side ? '#e7d2ae' : '#fff2d3', thick * 0.78, footX, footY, sockX, sockY);
  const a = Math.atan2(footY - kneeY, footX - kneeX);
  const vx = Math.sin(a) * thick * 0.35,
    vy = -Math.cos(a) * thick * 0.35;
  for (const amount of [0.05, 0.27]) {
    const xx = mix(sockX, footX, amount),
      yy = mix(sockY, footY, amount);
    line(c, stripes[i], 2, xx - vx, yy - vy, xx + vx, yy + vy);
  }
  c.save();
  c.translate(footX, footY);
  shoe(c, i, side, tilt);
  c.restore();
}

function seam(c, a, b, grain) {
  const length = Math.hypot(a.cx - b.cx, a.cy - b.cy);
  c.save();
  c.translate(b.cx, b.cy);
  c.rotate(Math.atan2(a.cy - b.cy, a.cx - b.cx));
  const r = clamp(36 - (length - 100) * 0.083, 23, 37);
  c.fillStyle = grad(c, -r, r, '#ffed68', '#bcd227', '#90aa1d', '#4c6611');
  c.strokeStyle = '#464217';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(0, -r);
  c.quadraticCurveTo(length / 2, -r + 9, length, -r);
  c.lineTo(length, r);
  c.quadraticCurveTo(length / 2, r + 5, 0, r);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = grain;
  c.fill();
  oval(c, length * 0.5, 0, 10, r - 1, '#516b1d66', -0.11);
  c.setLineDash([4, 6]);
  line(c, '#ffef9f', 3.8, 0, r - 6, length / 2, r - 4, length, r - 6);
  c.setLineDash([]);
  c.restore();
}

function antenna(c, art, p, secs, motion) {
  const bend = clamp(-p.d.vx / 14, -19, 16) + (Math.sin(secs * 11) * 5 + p.wave * 3) * motion;
  for (const dir of [-1, 1]) {
    let x = dir * 27 + bend,
      y = -94 + dir * (5 + Math.sin(secs * 13) * 4 * motion) + clamp(p.d.vy / 29, -7, 12);
    c.beginPath();
    c.moveTo(dir * 10, -53);
    c.quadraticCurveTo(dir * 17 + 5, -88, x, y);
    c.strokeStyle = ink;
    c.lineWidth = 4;
    c.stroke();
    c.setLineDash([3, 4]);
    c.strokeStyle = '#e45b31';
    c.lineWidth = 2.5;
    c.stroke();
    c.setLineDash([]);
    sprite(c, art.kit, 1, x - 14, y - 14, 28, 28);
  }
}

function badge(c, d, i, secs, motion) {
  const hot = d.due && d.due <= 60;
  const color = d.limp ? '#852529' : hot ? '#c92717' : navy;
  const r = 13.6 + (hot ? 2.3 + motion * 1.6 * Math.sin(14 * secs) : 0);
  if (d.due > 0) {
    c.save();
    c.translate(-23, 2);
    c.rotate(-0.16);
    if (hot && motion) {
      c.shadowColor = '#ffd519';
      c.shadowBlur = 12;
    }
    rect(c, -8, -30, 16, 56, 8, hot ? '#fff495' : '#ffbf36', '#894615', 2);
    c.setLineDash([3, 4]);
    line(c, '#ffffec', 2, -4, -24, -4, 22);
    c.setLineDash([]);
    c.restore();
  }
  oval(c, 3, 4, r + 2, r + 2, '#2d350e55');
  oval(c, 2, 2, r, r, color, 0, '#fff6ce', 2.6);
  if (d.due > 0) {
    arcs(c, 2, 2, r + 2, 1 - d.due / (60 * i), '#ffb817', 4.6);
  }
  label(c, d.limp ? '×' : String(i + 1), 2, 3, r * 1.42, '#ffffed');
}

function section(c, art, p, secs, motion, state) {
  const { d, i, angle, cx, cy, speed, limp, phase } = p;
  c.save();
  c.translate(cx, cy);
  c.rotate(angle);
  const w = widths[i] - state.bunch * 19;
  const h = 106 + (i === 4 ? 7 : 0) + state.bunch * 3 - p.squat * 8 - limp * 18;
  sprite(c, art.kit, 0, -w * 0.52, -h * 0.54, w, h * 1.06);
  c.save();
  c.translate(8 + (i === 2 ? 3 : 0), -25 + limp * 14 + state.bunch * 3);
  c.rotate(-angle * 0.67 + (Math.sin(phase) * 0.09 * speed + 0.03 * p.wave) * motion - limp * 0.53);
  if (!i) antenna(c, art, p, secs, motion);
  const size = heads[i] - state.bunch * 8;
  sprite(c, limp > 0.1 ? art.stumble : art.cast, i, -size * 0.5, -size * 0.86, size, size);
  c.restore();
  badge(c, d, i, secs, motion);
  c.restore();
  if (d.limp && d.limp < 110 && state.who === i) {
    for (let k = 0; k < 3; k++) {
      const u = (k * tau) / 3 + secs * 5 * motion;
      star(c, cx + Math.sin(u) * 38 - 12, cy - 87 + 14 * Math.cos(u), 10, '#ffd538', u);
    }
  }
}

// Only the fastest tape gets dotted contours. It never covers a live face.
export function ghost(c, state) {
  c.save();
  c.strokeStyle = '#153752bf';
  c.lineWidth = 3;
  c.setLineDash([3, 8]);
  for (const d of state.dads) {
    const x = d.x,
      y = -d.y;
    c.beginPath();
    c.moveTo(x - 17, y);
    c.lineTo(x - 25, y - 39);
    c.bezierCurveTo(x - 62, y - 43, x - 66, y - 102, x - 29, y - 107);
    c.bezierCurveTo(x - 52, y - 176, x + 44, y - 166, x + 35, y - 109);
    c.bezierCurveTo(x + 63, y - 94, x + 58, y - 42, x + 23, y - 41);
    c.lineTo(x + 17, y);
    c.closePath();
    c.stroke();
  }
  c.restore();
}

export function drawDads(c, art, s, secs, motion, grain) {
  const poses = s.dads.map((d, i) => makePose(s, d, i, secs, motion));
  c.save();
  for (const p of poses) {
    const elevation = clamp((p.d.y - p.d.floor) / 150);
    oval(
      c,
      p.x - 14,
      -p.d.floor + 3,
      54 - elevation * 19,
      7 - elevation * 2,
      'rgba(68,34,74,' + (0.3 - elevation * 0.2) + ')',
      -0.05,
    );
    if (elevation < 0.18) oval(c, p.x + 2, -p.d.floor + 1, 30, 3, '#5b271d45');
  }
  for (const p of poses) leg(c, p, 1);
  for (let i = 5; i > 0; i--) seam(c, poses[i - 1], poses[i], grain);
  for (const p of poses) leg(c, p, 0);
  for (let i = 5; i >= 0; i--) section(c, art, poses[i], secs, motion, s);
  if (!s.mode && s.charge > 0) {
    const p = poses[0],
      x = p.x + 63,
      y = p.cy + 19;
    rect(c, x - 5, y - 63, 21, 75, 10, navy, paper, 2);
    const f = s.charge * 62;
    rect(c, x - 1, y + 6 - f, 13, Math.max(f, 4), 6, s.charge === 1 ? '#ff6139' : yellow);
    for (const k of [0, 1]) line(c, navy, 2, x - 1, y - 15 - 20 * k, x + 12, y - 15 - 20 * k);
    if (s.charge === 1) star(c, x + 6, y - 71, 9, yellow);
  }
  for (const p of poses) {
    const d = p.d;
    if (d.due > 0 && d.due <= 60 && s.mode !== PHOTO) {
      const xx = p.cx + 2,
        yy = p.cy - 119 - clamp((60 - d.due) / 4, 0, 10) * motion;
      const near = d.x > 11920 || (s.reason === AWNING && s.mode) || s.reason === ARCH;
      const bg = near ? '#c6352a' : navy;
      shape(c, bg, xx - 7, yy + 10, xx + 7, yy + 10, xx, yy + 24);
      rect(c, xx - 26, yy - 16, 52, 31, 12, bg, paper, 2);
      label(c, (Math.ceil(d.due / 12) / 10).toFixed(1), xx, yy + 1, 22, paper);
    }
  }
  // Drawstring knot and swept yarn curls at the tail.
  const last = poses[5];
  c.save();
  c.translate(last.cx - 44 + s.bunch * 8, last.cy + 2);
  const curl = Math.sin(secs * 9) * motion * 5;
  for (const sign of [-1, 1]) {
    c.beginPath();
    c.moveTo(1, 1);
    c.bezierCurveTo(-8, -11 * sign, -21, -11 * sign, 0, 0);
    c.quadraticCurveTo(-13, 10 * sign + curl, -19, 10 * sign);
    c.strokeStyle = '#7d3a21';
    c.lineWidth = 5;
    c.stroke();
    c.strokeStyle = '#ffca53';
    c.lineWidth = 3;
    c.stroke();
  }
  c.restore();
  c.restore();
}
