// A stationary, input-only demonstration of the live game's jump queue.
import { loadRace, HOP, HZ } from './play/engine.js';
import { drawDads } from './play/dads.js';
import { texture, artURL, star } from './play/paint.js';

export async function mount(canvas, reduce) {
  const art = {};
  const [race] = await Promise.all([
    loadRace(),
    ...['kit', 'stumble', 'cast'].map(async (name) => {
      const image = new Image();
      image.src = artURL(name);
      await image.decode();
      art[name] = image;
    }),
    document.fonts.load('24px Lilita'),
  ]);
  const game = race.create(),
    s = game.state;
  const c = canvas.getContext('2d'),
    grain = texture(c);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  let selected = -1,
    frame = 0,
    left = 0,
    then = 0,
    remainder = 0;
  function draw() {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    const scale = canvas.width / 672;
    c.translate(canvas.width / 2 + scale * 250, canvas.height - 27);
    c.scale(scale, scale);
    drawDads(c, art, s, s.tick / HZ, reduce.matches ? 0 : 1, grain);
    if (selected >= 0 && !frame) {
      const x = s.dads[selected].x;
      for (let i = 0; i < 3; i++)
        star(
          c,
          x - 34 + i * 32,
          -188 - (selected === 0 ? 31 : 0) - (i % 2 ? 9 : 0),
          i === 1 ? 13 : 8,
          '#c53823',
        );
    }
  }
  function update(now) {
    remainder += Math.max(0, Math.min(0.125, (now - then) / 1000)) * HZ;
    then = now;
    while (remainder >= 1) {
      game.step(left > 0 ? HOP : 0);
      if (left > 0) left--;
      remainder--;
    }
    const active = left || s.charge || s.dads.some((d) => d.due || d.air);
    frame = active ? requestAnimationFrame(update) : 0;
    draw();
  }
  draw();
  return {
    hop() {
      if (frame) return;
      selected = -1;
      left = 22;
      then = performance.now();
      remainder = 0;
      frame = requestAnimationFrame(update);
    },
    pick(id) {
      selected = id;
      draw();
    },
  };
}
