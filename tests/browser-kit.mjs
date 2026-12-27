import { chromium, firefox, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { serve } from '../scripts/serve.mjs';
import assert from 'node:assert/strict';

const browsers = { chromium, firefox, webkit };
export async function withSite(run) {
  const temp = process.env.SITE_URL ? null : await serve(0, '/six-dads-in-a-caterpillar/');
  const url = process.env.SITE_URL || temp.url;
  if (!url.endsWith('/')) throw new Error('SITE_URL must end with a slash.');
  try {
    for (const name of (process.env.BROWSERS || 'chromium').split(',')) {
      const executablePath = process.env[name.toUpperCase() + '_PATH'] || undefined;
      const browser = await browsers[name].launch({ executablePath, headless: true });
      console.log(name, browser.version(), url);
      await mkdir('test-results/' + name, { recursive: true });
      try {
        await run(browser, name, url);
      } finally {
        await browser.close();
      }
    }
  } finally {
    temp?.server.close();
  }
}

export function audit(page) {
  const faults = [];
  page.on('pageerror', (e) => faults.push(e.message));
  page.on('response', (res) => {
    if (res.status() >= 400) faults.push(res.status() + ' ' + res.url());
  });
  return () => assert.deepEqual(faults, [], 'Unexpected requests or uncaught errors: ' + faults.join(', '));
}

export const state = (page) => page.evaluate(() => document.body.dataset.page);
export async function until(page, where) {
  await page.waitForFunction((page) => document.body.dataset.page === page, where, {
    polling: 40,
    timeout: 20000,
  });
}
export async function center(page, selector) {
  const el = page.locator(selector).first();
  await el.evaluate((e) => e.scrollIntoView({ block: 'nearest' }));
  const rect = await el.boundingBox();
  assert.ok(rect, selector + ' is not visible');
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
}
export async function click(page, selector, touch = false) {
  const { x, y } = await center(page, selector);
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

// Own the animation clock and the browser's standard controller interface.
// Never change game state, menus, canvas methods, or the Wasm functions.
// Every simulated frame still passes through the production frame callback.
export function testClock({ blocked = false, pad = false }) {
  if (blocked)
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Cookies off', 'SecurityError');
      },
    });
  let time = 1000,
    id = 0;
  const frames = new Map();
  Object.defineProperty(performance, 'now', { value: () => time });
  window.requestAnimationFrame = (cb) => {
    frames.set(++id, cb);
    return id;
  };
  window.cancelAnimationFrame = (n) => frames.delete(n);
  window.framesFor = (ticks, step = 14) => {
    do {
      const count = Math.min(ticks, step);
      time += (count * 1000) / 120 + 0.0001;
      const list = [...frames.values()];
      frames.clear();
      for (const cb of list) cb(time);
      ticks -= count;
    } while (ticks > 0);
  };
  if (pad) {
    window.padKeys = [];
    window.padStick = [0, 0];
    Object.defineProperty(navigator, 'getGamepads', {
      configurable: true,
      value: () =>
        window.padKeys === null
          ? []
          : [
              {
                id: 'Standard test gamepad',
                mapping: 'standard',
                connected: true,
                axes: window.padStick,
                buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: window.padKeys.includes(i) })),
              },
            ],
    });
  }
}
export const advance = (p, ticks) => p.evaluate((n) => window.framesFor(n), ticks);
export const pad = (p, keys, ticks = 1) =>
  p.evaluate(
    ([b, n]) => {
      window.padKeys = b;
      window.framesFor(n);
    },
    [keys, ticks],
  );
export async function push(p, key) {
  await pad(p, [key]);
  await pad(p, []);
}
export const fileFor = (name, tag) => 'test-results/' + name + '/' + tag + '.png';
export const shot = (p, name, tag) =>
  p.screenshot({ path: fileFor(name, tag), fullPage: false, scale: 'css' });
