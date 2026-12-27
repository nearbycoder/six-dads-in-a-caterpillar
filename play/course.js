import {
  ink,
  navy,
  red,
  paper,
  yellow,
  teal,
  clamp,
  mix,
  hash,
  smooth,
  grad,
  line,
  rect,
  oval,
  shape,
  sprite,
  label,
  star,
  tau,
} from './paint.js';
import { NOODLE, BALE, TABLE, AWNING, STEP, ARCH, PHOTO } from './engine.js';

const flags = ['#ec4c32', '#ffc326', '#1b8c8c', '#fff1bb', '#e44737', '#305376'];
function bunting(c, x, y, w, sag, time, step = 42) {
  const at = (t) => y + Math.sin(t * Math.PI) * sag;
  c.beginPath();
  c.moveTo(x, y);
  for (let i = 1; i <= 24; i++) c.lineTo(x + (i * w) / 24, at(i / 24));
  c.strokeStyle = '#594029';
  c.lineWidth = 2;
  c.stroke();
  const count = Math.floor(w / step);
  for (let i = 0; i < count; i++) {
    const u = (i + 0.09) / count,
      v = (i + 0.8) / count,
      xx = x + u * w,
      yy = at(u);
    const shift = Math.sin(i * 1.48 + time * 3) * 4 + 4;
    shape(
      c,
      flags[i % flags.length],
      xx,
      yy,
      x + v * w,
      at(v),
      xx + (v - u) * w * 0.5 + shift,
      yy + step * 0.96,
    );
    line(c, '#fff7bb90', 1.8, xx + 3, yy + 4, xx + (v - u) * w * 0.5 + shift, yy + step * 0.79);
  }
}
export function backdrop(c, art, w, h, s, time, base, worldScale) {
  const x = s.dads[0].x,
    sunset = smooth((x - 7850) / 1550);
  c.fillStyle = grad(c, 0, h, '#75ceec', '#f4e8b9', '#ffd579');
  c.fillRect(0, 0, w, h);
  function panorama(img, t, opacity, dy, sky) {
    const width = Math.max(w * 1.6, h * 1.98),
      height = (width * img.height) / img.width;
    const left = (w - width) * t;
    const top = base - height * dy;
    c.save();
    c.globalAlpha = opacity;
    if (top > 0) {
      c.fillStyle = grad(c, 0, top + 4, sky, '#c2dee1');
      c.fillRect(0, 0, w, top + 1);
    }
    c.drawImage(img, left, top, width, height);
    if (top > 0) {
      c.fillStyle = grad(c, top - 2, top + height * 0.24, '#c2dee1', '#c2dee100');
      c.fillRect(0, top - 2, w, height * 0.24 + 3);
    }
    c.restore();
  }
  panorama(art.school, clamp(0.06 + x / 10800), 1, 0.923, '#61bedf');
  if (sunset) panorama(art.sunset, clamp((x - 7600) / 5350), sunset, 0.943, '#92bddd');
  const wash = grad(c, 0, base, '#ffe0a700', '#fff5d01a', '#fff0b682');
  c.fillStyle = wash;
  c.fillRect(0, 0, w, base + 20);
  // Tiny airborne seeds in the band of light above the hill.
  c.save();
  c.globalAlpha = 0.78;
  for (let i = 0; i < 22; i++) {
    const t = hash(i + 5),
      dx = (((t * 2000 + time * (5 + (i % 5)) - x * 0.051) % 2010) + 2010) % 2010;
    const yy = h * (0.2 + hash(i * 7.24) * 0.5) + Math.sin(time + i) * 6;
    oval(
      c,
      (dx / 2010) * w,
      yy,
      (1.5 + t * 1.5) * worldScale,
      1.1 * worldScale,
      '#fffeda',
      Math.sin(i + time * 0.78),
    );
  }
  c.restore();
}

function chalk(c, x, y, number) {
  c.save();
  c.translate(x, y);
  c.transform(1, 0, -0.53, 0.7, 0, 0);
  label(c, number, 0, 0, 38, '#fff3d4b8', 'Lilita');
  c.restore();
}
function petals(c, x, y, size) {
  line(c, '#306250', 2, x, y, x + 1, y - size);
  oval(c, x + 4, y - size * 0.53, 5, 2, '#719327', -0.6);
  for (let i = 0; i < 5; i++)
    oval(
      c,
      x + 1 + Math.cos((i * tau) / 5) * 4,
      y - size + Math.sin((i * tau) / 5) * 4,
      3.2,
      2.4,
      paper,
      (i * tau) / 5,
    );
  oval(c, x + 1, y - size, 2.4, 2.4, '#f3b620');
}

function grass(c, view, at, offset, deep = false) {
  const { left, right, low } = view;
  const points = [];
  for (let x = Math.floor(left / 8) * 8 - 8; x <= right + 18; x += 8) {
    points.push(x, -at(x) + offset - hash(x) * 6);
  }
  shape(c, deep ? '#548439' : '#acc458', ...points, right + 20, low, left - 20, low);
  for (let x = Math.floor(left / 13) * 13; x <= right + 13; x += 13) {
    const y = -at(x) + offset;
    const r = hash(x * 0.01);
    shape(
      c,
      deep ? '#669337' : '#c3d65a',
      x - 8,
      y + 8,
      x - 3,
      y - 6 - 15 * r,
      x + 1,
      y,
      x + 10,
      y - 9,
      x + 4,
      y + 7,
    );
    if (r > 0.78) petals(c, x, y + 4, 14 + 12 * r);
  }
}

function band(c, left, right, fn, dy1, dy2, color) {
  const points = [];
  for (let x = left; x < right + 16; x += 16) points.push(x, -fn(x) + dy1);
  for (let x = left + 16 * Math.ceil((right - left) / 16); x >= left; x -= 16) points.push(x, -fn(x) + dy2);
  shape(c, color, ...points);
}
function chalkLine(c, left, right, fn, offset, size = 4, alpha = 0.9) {
  c.save();
  c.globalAlpha = alpha;
  c.beginPath();
  for (let x = left; x <= right + 10; x += 10) c.lineTo(x, -fn(x) + offset + hash(Math.floor(x / 10)) * 0.8);
  c.strokeStyle = '#fff1c6';
  c.lineWidth = size;
  c.stroke();
  c.setLineDash([7, 4, 3, 1]);
  c.lineWidth = size * 0.45;
  c.translate(0, size);
  c.stroke();
  c.restore();
}
function stands(c, view, art, t) {
  const { left, right } = view;
  const seatColors = ['#395661', '#884736', '#ab5e43'];
  for (let j = 2; j >= 0; j--) {
    const rowY = -522 - j * 65;
    if (left < 10330) {
      rect(c, 9050, rowY - 9, 1170, 343, 4, seatColors[j]);
      for (let x = 9060; x < 10100; x += 505)
        if (x + 500 > left && x < right) {
          sprite(
            c,
            art.sidelines,
            j % 2,
            x + (j % 2) * 46,
            rowY - 111 + Math.sin(t * 3 + j) * 1.4,
            510,
            112,
            1,
            2,
          );
        }
      line(c, '#e6ac72', 6, 9040, rowY, 10220, rowY);
      for (let x = 9050; x < 10220; x += 170) {
        line(c, '#f6dead', 4, x, rowY - 25, x, rowY + 8);
      }
      line(c, '#f9dfa7', 4, 9040, rowY - 27, 10200, rowY - 27);
    }
  }
}

function fence(c, art, view, course, time) {
  const { left, right } = view,
    fn = course.terrain;
  // Uneven scalloped barrier and its sunlit top edge behind the runners.
  if (left < 9270) {
    const end = Math.min(9270, right + 10);
    for (let x = Math.floor(left / 135) * 135; x <= end + 8; x += 135) {
      const y = -fn(x) - 73;
      line(c, '#775035', 8, x, y - 30, x, y + 52);
      line(c, '#c88948', 4, x - 2, y - 32, x - 2, y + 45);
      const next = -fn(x + 135) - 73;
      c.beginPath();
      c.moveTo(x, y - 14);
      c.quadraticCurveTo(x + 67, (y + next) * 0.5 + 2, x + 135, next - 14);
      c.strokeStyle = '#fff2cd';
      c.lineWidth = 4;
      c.stroke();
    }
    c.save();
    c.globalAlpha = 0.87;
    for (let j = Math.floor((left - 640) / 740); j * 740 < end; j++) {
      const x = 110 + j * 740,
        w = 395 + hash(j) * 118;
      if (x > 3900 && x < 5310) continue;
      if (x > 6220 && x < 7820) continue;
      const y = -fn(x) - 75;
      c.save();
      c.translate(x, y);
      c.rotate(-Math.atan((fn(x + w) - fn(x)) / w));
      sprite(c, art.sidelines, Math.abs(j) % 2, 0, -100 + Math.sin(time * 4 + j) * 1.4, w, 108, 1, 2);
      c.restore();
    }
    c.restore();
  }
  if (right > 8970 && left < 10250) stands(c, view, art, time);
  if (right > 11820) {
    c.save();
    for (let j = 0; j < 13; j++) {
      const x = 11826 + j * 137;
      rect(c, x, -1094, 139, 204, 2, '#654535');
      rect(c, x, -1083, 136, 26, 2, '#af6547');
      line(c, '#332e32', 8, x, -1070, x + 131, -949);
      line(c, '#c88455', 10, x + 131, -1074, x, -952);
      line(c, '#372431', 8, x, -1088, x, -946);
      line(c, '#e59a5b', 6, x + 4, -1087, x + 4, -942);
    }
    line(c, '#e8aa65', 8, 11822, -1090, 13600, -1090);
    c.globalAlpha = 0.82;
    for (let i = 0; i < 3; i++)
      sprite(c, art.sidelines, i % 2, 11820 + i * 550, -1204 + Math.sin(time * 2 + i) * 2, 560, 120, 1, 2);
    c.restore();
  }
}

export function field(c, art, view, course, s, time, grain) {
  const { left, right, low, high } = view;
  const fn = course.terrain;
  const start = Math.floor(left / 16) * 16 - 16,
    end = Math.ceil(right / 16) * 16 + 16;
  if (left < 9080) grass(c, { ...view, right: Math.min(9100, right) }, fn, -76);
  fence(c, art, view, course, time);
  // Stripe of the clay track gives way to a pitched sheet-metal roof.
  const edge = Math.min(end, 9330);
  if (start < edge) {
    band(c, start, edge, fn, -47, 1800, '#c55436');
    band(c, start, edge, fn, -49, 124, '#e97b40');
    band(c, start, edge, fn, -46, -38, '#ffbd62');
    band(c, start, edge, fn, -25, 49, '#f59a50');
    band(c, start, edge, fn, 56, 120, '#e58240');
    for (const off of [-30, 48, 119, 198])
      chalkLine(c, start, edge, fn, off, off === 48 ? 5 : 3.3, off === 198 ? 0.42 : 0.92);
    for (let j = Math.floor(start / 370); j * 370 < edge; j++) {
      const x = 370 * j;
      chalk(c, x + 27, -fn(x + 27) + 85, String((Math.abs(j) % 6) + 1).padStart(2, '0'));
    }
    for (let x = Math.floor(start / 47) * 47; x < edge; x += 47) {
      for (let j = 0; j < 5; j++) {
        const xx = x + hash(x + j) * 48,
          y = -fn(xx) - 25 + hash(x * 4 + j) * 193;
        oval(c, xx, y, hash(x - j) * 4 + 1, 1.25, j % 2 ? '#ffed9b7a' : '#9d3f2f50', hash(xx) * 0.5 - 0.25);
      }
    }
    if (start < 9050) grass(c, { ...view, right: Math.min(9130, right) }, fn, 219, true);
  }
  if (end > 9150) {
    const edge = Math.max(start, 9150);
    band(c, edge, end, fn, -32, 1800, '#383d50');
    band(c, edge, end, fn, -32, 176, '#40697a');
    for (let off = -25; off < 628; off += 49) {
      band(c, edge, end, fn, off, off + 34, off > 140 ? '#253e55' : '#365568');
      band(c, edge, end, fn, off + 35, off + 38, off > 140 ? '#795a54' : '#ac8970');
    }
    for (let x = Math.floor(edge / 100) * 100; x < end; x += 100) {
      const y = -fn(x);
      if (x < edge) continue;
      line(c, '#243a46', 5, x, y - 30, x - 119, y + 350);
      line(c, '#7c9995', 2, x + 2, y - 29, x - 115, y + 350);
      oval(c, x - 16, y + 20, 4, 2, '#ecac69');
    }
    band(c, edge, end, fn, -36, 3, '#f0924d');
    band(c, edge, end, fn, -3, 8, '#ffcf70');
    if (end > 9330) chalkLine(c, Math.max(9330, edge), end, fn, -20, 3.6);
    if (left < 9330) {
      rect(c, 9147, -378, 66, 560, 3, '#965440');
      for (let n = 0; n < 10; n++) line(c, '#ecaa63', 7, 9163, -360 + n * 49, 9201, -360 + n * 49);
    }
  }
  c.save();
  c.globalAlpha = 0.88;
  c.fillStyle = grain;
  c.fillRect(left, high, right - left, low - high);
  c.restore();
  // The red vinyl return lane lies below the climb. Its edge is visible
  // before it is needed, so the direction of a long fall reads instantly.
  if (right > 6900 && left < 12790) {
    const x0 = Math.max(6880, start),
      x1 = Math.min(12880, end);
    const ch = (u) => Math.min(course.terrain(u), course.chute(u));
    if (!s.onChute) {
      band(c, x0, x1, ch, 123, 219, '#983845');
      band(c, x0, x1, ch, 117, 206, '#eb5440');
      band(c, x0, x1, ch, 119, 131, '#ff9560');
      for (let j = Math.floor(x0 / 146); j * 146 < x1; j++) {
        const x = j * 146,
          y = -ch(x) + 163;
        line(c, '#ffdf9677', 9, x + 12, y - 22, x - 10, y, x + 12, y + 18);
      }
    }
  }
}

function board(c, x, y, big, small, tint = teal, width = 220) {
  c.save();
  c.translate(x, y);
  c.rotate(-0.046);
  line(c, '#724232', 15, 1, -83, 1, 68);
  line(c, '#eba563', 7, -1, -85, -1, 65);
  rect(c, -width / 2, -150, width, 84, 7, '#764932', ink, 3);
  rect(c, -width / 2 - 2, -155, width, 83, 7, tint, '#fff4ce', 4);
  label(c, small, 0, -135, 17, '#fff2a5', 'Nunito');
  label(c, big, 0, -102, 31, paper, 'Lilita');
  for (const dir of [-1, 1]) oval(c, dir * (width / 2 - 11), -115, 3, 3, '#fbcd7e');
  c.restore();
}

function noodle(c, p, s, art, secs) {
  const x = p.x + p.w * 0.5,
    y = -p.top + p.h;
  const q = p.id === s.noodle ? s.noodleAge : 0;
  const flattened = q > 0 ? smooth((158 - q) / 12) * smooth(q / 38) : 0;
  if (p.id === 0 || q > 0) {
    const pose = q > 0 ? 0 : s.waves > 0 ? 1 : 2;
    const bx = x + 26 + 34 * (1 - flattened);
    sprite(c, art.pip, pose, bx - 71, y - 162 - (q > 0 ? 0 : Math.sin(secs * 3.4) * 2), 134, 145);
  }
  c.save();
  c.translate(x, y);
  oval(c, -5, 4, 36, 6, '#65243266', 0.03);
  const h = p.h * (1 - flattened * 0.94);
  for (const [col, wt, offset] of [
    ['#922e22', 18, 3],
    ['#fb382b', 16, 0],
    ['#ff9470', 4, -4],
  ]) {
    const z = h + offset * -1;
    c.beginPath();
    c.moveTo(-18 + offset, 0);
    c.lineTo(-14 + offset, -z + 12);
    c.quadraticCurveTo(-14 + offset, -z, 0, -z);
    c.lineTo(9, -z);
    c.quadraticCurveTo(19, -z, 19, -z + 10);
    c.lineTo(19, 0);
    c.strokeStyle = col;
    c.lineWidth = wt;
    c.stroke();
  }
  for (let k = 0; k < 2; k++) line(c, paper, 4, -16 + k * 2, -h + 9 + k * 7, -9 + k * 3, -h + 10 + k * 7);
  oval(c, 20, 1, 8, 4, '#c42d20');
  oval(c, 20, 1, 3, 2, '#7d2c24');
  c.restore();
}

function table(c, art, p, grain) {
  const { x, w, h, top } = p,
    y = -top;
  const color = p.id === 11 ? '#287883' : '#db3835';
  for (let j = 0; j < w - 46; j += 92) {
    const size = 52 + hash(j + p.id) * 24;
    sprite(c, art.kit, 3, x + j, y - size + 2, size, size);
  }
  rect(c, x, y, w, h + 7, 5, color, ink, 3);
  c.save();
  c.beginPath();
  c.rect(x, y, w, h + 8);
  c.clip();
  for (let j = 0; j < w; j += 36) rect(c, x + j, y, 17, h + 6, 0, '#fff4d057');
  for (let j = 0; j < h; j += 36) rect(c, x, y + j, w, 17, 0, '#fff4d057');
  rect(c, x, y, w, h + 8, 0, grain);
  c.restore();
  rect(c, x - 3, y, w + 6, 16, 4, '#ffc373', '#853b28', 3);
  line(c, '#fff9d8', 4, x, y + 1, x + w, y + 1);
  label(
    c,
    p.id === 11 ? 'JAM' : p.id === 8 ? 'CAKE   •   25¢' : 'LAST SLICE',
    x + w * 0.48,
    y + h * 0.57,
    Math.min(44, h * 0.48),
    paper,
    'Lilita',
    'center',
    6,
    '#8b2c29',
  );
}
function awning(c, p, time, grain) {
  const { x, w, top } = p,
    y = -top;
  if (p.id === 19) {
    for (const q of [x + 7, x + w - 7]) {
      line(c, '#492e26', 14, q, y - 75, q, y + 203);
      line(c, '#cb8957', 6, q - 2, y - 78, q - 2, y + 201);
      line(c, '#fff5b4', 4, q - 3, y - 76, q - 3, y - 39);
    }
    rect(c, x - 4, y - 64, w + 8, 63, 6, navy, '#382921', 4);
    rect(c, x, y - 17, w, 16, 0, '#ffd04d');
    for (let k = 3; k < w - 13; k += 20)
      shape(c, '#453133', x + k, y - 2, x + k + 6, y - 16, x + k + 15, y - 16, x + k + 9, y - 2);
    label(c, 'PRESS BOX', x + w / 2, y - 37, 25, paper);
    return;
  }
  const count = Math.max(4, Math.round(w / 40));
  const blue = p.id === 14 || p.id === 19;
  const base = blue ? '#317580' : '#d62e25';
  for (const xx of [x + 11, x + w - 11]) {
    line(c, '#71432a', 12, xx, y - 50, xx, y + 234);
    line(c, '#f1b566', 6, xx - 2, y - 54, xx - 2, y + 231);
  }
  shape(c, '#783722', x - 5, y - 17, x + w + 3, y - 17, x + w - 20, y - 93, x + 17, y - 93);
  for (let j = 0; j < count; j++) {
    const x0 = x + (w * j) / count,
      x1 = x + (w * (j + 1)) / count;
    const start = x + 16 + ((w - 32) * j) / count,
      end = x + 16 + ((w - 32) * (j + 1)) / count;
    const color = j % 2 ? '#ffe8b2' : base;
    const lit = j % 2 ? '#fff3ce' : blue ? '#40a3a1' : '#ff6743';
    shape(c, lit, x0 - 1, y - 28, x1 + 1, y - 28, end + 1, y - 92, start - 1, y - 92);
    shape(c, grain, x0, y - 27, x1, y - 27, end, y - 92, start, y - 92);
    rect(c, x0 - 0.5, y - 31, x1 - x0 + 1, 31, [0, 0, 22, 22], color);
    line(c, j % 2 ? '#deab70' : '#7b302e', 1.7, x0 + 8, y - 8, x1 - 8, y - 8);
  }
  line(c, '#813525', 5, x - 3, y - 30, x + w + 3, y - 30);
  line(c, '#ffe9af', 4, x + 15, y - 91, x + w - 15, y - 91);
  if (w > 180) {
    c.save();
    c.translate(x + w * 0.5, y - 64);
    c.rotate(-0.025);
    rect(c, -110, -26, 220, 52, 5, '#fff0c7', '#713a2b', 4);
    label(c, blue ? 'BAKE SALE' : 'CAKE STALL', 0, 3, 32, base);
    c.restore();
  }
}

function step(c, p, grain, course) {
  const { x, top, w, h } = p,
    y = -top;
  const end = p.id === 24;
  const b = Math.max(0, top - course.terrain(x + w));
  c.save();
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + w, y);
  for (let z = w; z > 0; z -= 5) c.lineTo(x + z, -course.terrain(x + z) + 16);
  c.lineTo(x, y + h + 16);
  c.closePath();
  c.fillStyle = '#653e30';
  c.fill();
  c.clip();
  for (let j = 0; j < h + 5; j += 25) {
    const len = w;
    rect(c, x, y + j, len + 1, 22, 2, j % 2 === 0 ? '#b76c46' : '#925037');
    rect(c, x, y + j, len, 22, 1, grain);
    line(c, '#f8aa5d77', 2, x + 3, y + j + 3, x + len - 1, y + j + 3);
  }
  c.restore();
  rect(c, x - 3, y, w + 6, 15, 3, end ? '#c14030' : '#d99856', '#58331f', 2);
  line(c, '#ffeb97', 4, x - 1, y + 2, x + w, y + 2);
  if (!end) {
    for (let i = 0; i < w; i += 130) {
      oval(c, x + 9 + i, y + 8, 3, 3, '#583929');
      line(c, '#ffdf8a', 4, x + i + 23, y + 27, x + i + 32, y + 20, x + i + 41, y + 27);
    }
  }
}

function arch(c, art, p, s, time) {
  const x = p.x + p.w / 2,
    y = -p.top;
  const lit = s.bulbs;
  const catching = s.reason === ARCH && s.mode !== 0 && s.mode !== PHOTO;
  const pose = catching ? 2 : lit > 0 ? 1 : 0;
  const floor = -1004;
  sprite(c, art.judge, pose, x + 167, floor - 244, 180, 201, 3, 1);
  // Supports behind the runner. Actual collidable lintel is the striped bar.
  for (const side of [-1, 1]) {
    const xx = x + side * 34;
    line(c, navy, 15, xx, y - 26, xx, floor + 7);
    line(c, '#fff1bf', 10, xx, y - 27, xx, floor + 5);
    c.save();
    c.setLineDash([17, 17]);
    line(c, red, 10, xx, y - 20, xx, floor);
    c.restore();
  }
  c.save();
  c.translate(x, y);
  if (catching) c.rotate(Math.sin(s.age * 0.4) * 0.09 * clamp(1 - s.age / 48));
  rect(c, -47, -40, 94, 40, 6, red, ink, 4);
  for (let i = -40; i <= 27; i += 21) shape(c, paper, i, -36, i + 9, -36, i + 3, -3, i - 6, -3);
  rect(c, -155, -142, 310, 107, 18, navy, '#ed9a3a', 6);
  rect(c, -147, -134, 294, 91, 12, null, '#fff5c2', 2);
  label(c, 'F I N I S H', 0, -107, 37, paper);
  for (let i = 0; i < 6; i++) {
    const xx = -109 + i * 43.5;
    if (i < lit) {
      c.save();
      c.shadowColor = '#f7cf25';
      c.shadowBlur = 22;
      oval(c, xx, -67, 16, 16, '#ffe55e', 0, '#edb54b', 2.5);
      c.restore();
      oval(c, xx - 5, -72, 4, 4, '#fffbd9');
    } else oval(c, xx, -67, 15, 15, '#263b52', 0, '#938559', 2.5);
    label(c, i + 1, xx, -65, 18, i < lit ? '#64351f' : '#b2b7ae');
  }
  c.restore();
  const wx = p.x + 28;
  line(c, '#ffe9b7', 10, wx, floor - 4, wx - 31, floor + 66);
  if (!lit && !catching) {
    line(c, red, 8, wx, floor - 105, wx - 26, floor - 40);
    c.setLineDash([8, 8]);
    line(c, paper, 7, wx, floor - 105, wx - 26, floor - 40);
    c.setLineDash([]);
  } else {
    const wave = Math.sin(time * 7) * 17;
    line(c, red, 7, wx - 17, floor - 18, wx - 3, floor - 43, wx + 15 + wave, floor - 39, wx + 56, floor - 46);
  }
}

export function obstacles(c, art, view, course, s, time, grain) {
  const { left, right } = view;
  const show = (x) => x > left - 260 && x < right + 240;
  for (let i = Math.floor((left - 675) / 980); i * 980 < right; i++) {
    const x = 980 * i - 226;
    if ((x > 9050 && x < 10400) || x > 11400) continue;
    const y = -course.terrain(x) - 388;
    for (const edge of [0, 620]) {
      line(c, '#785039', 7, x + edge, y + 7, x + edge, -course.terrain(x + edge) - 25);
      line(c, '#e4ac61', 3, x + edge - 2, y, x + edge - 2, -course.terrain(x + edge) - 30);
      oval(c, x + edge, y - 4, 6, 6, '#ce5032');
    }
    bunting(c, x, y + 8, 620, 52, time, 34);
  }
  if (show(-411)) board(c, -411, -94, 'FIELD DAY', 'WILLOW SCHOOL', teal, 217);
  if (show(1320)) board(c, 1320, -course.terrain(1320) - 79, 'BALES', 'HOLD FOR HEIGHT', '#bf482d');
  if (show(4300)) board(c, 4300, -course.terrain(4300) - 75, 'CAKE STALL', 'NEXT STOP', teal);
  if (show(6850)) board(c, 6850, -course.terrain(6850) - 77, 'LOW ROOF', 'WATCH YOUR HEAD', '#b7362b');
  if (show(8880)) board(c, 8880, -course.terrain(8880) - 74, 'GRANDSTAND', 'UP WE GO', teal, 266);
  if (show(11850)) board(c, 11850, -course.terrain(11850) - 80, 'LOW ARCH', 'LAST HOP', red);
  for (const p of course.props) {
    if (p.x > right + 180 || p.x + p.w < left - 420) continue;
    const { x, w, h, top, kind } = p;
    if (!p.bar) {
      const y = -course.terrain(x);
      oval(c, x + w / 2 - 8, y + 4, w * 0.64 + 2, 7, '#6032333f');
      // Chalk takeoff marks are hints, never collision triggers.
      const tx = x - (kind === NOODLE ? 62 : p.id === 24 ? 75 : 86);
      const z = -course.support(tx) + 30;
      for (let n = 0; n < 3; n++) line(c, '#fff8c8', 4, tx - 14 + n * 9, z, tx - 9 + n * 9, z - 11);
    }
    if (kind === NOODLE) noodle(c, p, s, art, time);
    if (kind === BALE) {
      sprite(c, art.kit, 2, x - w * 0.088, -top - h * 0.18, w * 1.14, h * 1.42);
      if (p.id === 10 || p.id === 15) sprite(c, art.kit, 3, x + 10, -top - 54, 65, 60);
    }
    if (kind === TABLE) table(c, art, p, grain);
    if (kind === AWNING) awning(c, p, time, grain);
    if (kind === STEP) step(c, p, grain, course);
    if (kind === ARCH) arch(c, art, p, s, time);
  }
  if (show(12868)) sprite(c, art.pip, s.mode === PHOTO ? 4 : 2, 12800, -1167, 142, 153);

  if (s.onChute) {
    const a = Math.floor(left / 16) * 16 - 16,
      b = right + 16,
      fn = course.chute;
    band(c, a, b, fn, -48, 144, '#913244');
    band(c, a, b, fn, -44, 126, '#f0523b');
    band(c, a, b, fn, -32, 14, '#ff9460');
    for (let x = Math.floor(left / 125) * 125; x < right + 125; x += 125) {
      const yy = -fn(x) + 63;
      line(c, '#ffe7a8', 13, x + 16, yy - 27, x - 16, yy, x + 16, yy + 18);
    }
    chalkLine(c, a, b, fn, 111, 7);
    if (show(9850)) board(c, 9850, -fn(9850) - 60, 'CAKE STALL', '←  RETURN TO', red);
  }
}
