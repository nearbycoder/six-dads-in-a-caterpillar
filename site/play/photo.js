import { makeScene } from './scene.js';
import { raceHud } from './hud.js';
import { time } from './engine.js';
import { ink, paper, red, label, sprite } from './paint.js';

export function finishPhoto(s, art, course) {
  const canvas = document.createElement('canvas');
  const scene = makeScene(canvas, art, course);
  scene.resize(1280, 720, 1.25);
  scene.draw(s, { after: (c, v, w, h) => raceHud(c, v, w, h, s, art, undefined, true) });
  return canvas;
}
export function keepsake(art, actual, s, kit) {
  const canvas = document.createElement('canvas');
  canvas.width = 1920;
  canvas.height = 1336;
  const c = canvas.getContext('2d');
  c.fillStyle = paper;
  c.fillRect(0, 0, 1920, 1336);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.setLineDash([12, 12]);
  c.lineWidth = 4;
  c.strokeStyle = '#b2622e';
  c.strokeRect(23, 23, 1874, 1290);
  c.setLineDash([]);
  label(c, 'WILLOW SCHOOL    •    FIELD DAY', 89, 105, 39, red, 'Nunito', 'left');
  label(c, 'Six Dads in a Caterpillar', 1836, 103, 54, ink, 'Lilita', 'right');
  c.drawImage(art, 84, 177, 1752, 975);
  c.save();
  c.translate(1520, 1085);
  c.rotate(-0.09);
  c.shadowColor = '#0d1c3470';
  c.shadowBlur = 20;
  c.shadowOffsetY = 7;
  c.fillStyle = '#fffdf5';
  c.fillRect(-303, -177, 606, 356);
  c.shadowBlur = 0;
  c.shadowOffsetY = 0;
  c.drawImage(actual, -287, -161, 574, 322);
  c.restore();
  if (!s.falls) sprite(c, kit, 5, 1645, 107, 244, 244);
  label(c, 'We got you in it, Dad.   — Pip', 87, 1231, 62, ink, 'Kalam', 'left');
  label(
    c,
    time(s.tick) + '  •  ' + s.falls + ' fall' + (s.falls === 1 ? '' : 's'),
    1160,
    1234,
    44,
    red,
    'Lilita',
    'right',
  );
  return canvas;
}
