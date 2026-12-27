// Offline capture stage. All gameplay frames come from the public scene
// and the binary in site/play. This file is never loaded by the game.
import { chromium } from 'playwright';
import { resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { perfect, arch, earlyTail, comeback } from '../tests/runs.mjs';

const root = fileURLToPath(new URL('../site/', import.meta.url));
const types = {
  '.wasm': 'application/wasm',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.png': 'image/png',
};
const source = 'https://field-day.test/';
const recordings = {
  perfect,
  arch,
  earlyTail,
  comeback,
  stumble: () => 1,
  ceiling: (t) => (t < 2938 ? perfect(t) : t < 3010 ? 5 : 1),
};

export async function studio(w = 1600, h = 900) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', (e) => console.error(e));
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url === source)
      return route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="assets/fonts.css"><canvas></canvas>',
      });
    const path = resolve(root, decodeURIComponent(url.slice(source.length)));
    if (!url.startsWith(source) || !path.startsWith(root)) return route.abort();
    return route.fulfill({ path, contentType: types[extname(path)] });
  });
  await page.goto(source);
  const logs = {};
  for (const [name, inputs] of Object.entries(recordings))
    logs[name] = Array.from({ length: 8700 }, (_, n) => inputs(n));
  await page.evaluate(
    async ({ w, h, logs }) => {
      const { loadRace } = await import('./play/engine.js');
      const { makeScene } = await import('./play/scene.js');
      const { loadArt, artURL, texture } = await import('./play/paint.js');
      const { raceHud } = await import('./play/hud.js');
      const [engine, art] = await Promise.all([loadRace(), loadArt()]);
      const game = engine.create(),
        s = game.state;
      const picture = document.querySelector('canvas'),
        scene = makeScene(picture, art, engine.course);
      scene.resize(w, h, 1);
      for (const key of ['title', 'field-day']) {
        const img = new Image();
        img.src = artURL(key);
        await img.decode();
        art[key] = img;
      }
      let last = '',
        cursor = 0;
      const expose = (name, tick, hud = true, seconds = tick / 120, lens = null) => {
        if (last !== name || cursor > tick) {
          game.reset();
          cursor = 0;
          last = name;
        }
        if (tick < 0 || tick > logs[name].length) throw Error('Frame outside tape');
        while (cursor < tick) game.step(logs[name][cursor++]);
        const view = scene.draw(s, {
          seconds,
          lens,
          after: hud ? (c, v, w, h) => raceHud(c, v, w, h, s, art, { x: 26, y: 26, right: 26 }, true) : null,
        });
        return view;
      };
      const output = document.createElement('canvas');
      output.width = w;
      output.height = h;
      const c = output.getContext('2d', { alpha: false });
      c.lineJoin = 'round';
      c.lineCap = 'round';
      const grain = texture(c);
      window.studio = { w, h, expose, s, art, output, c, picture, grain };
    },
    { w, h, logs },
  );
  return { page, close: () => browser.close() };
}
