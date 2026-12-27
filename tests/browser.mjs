// Interactive game acceptance suite. Tests under a nested directory and
// can also point at the public, statically hosted release with SITE_URL.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import {
  withSite,
  audit,
  until,
  click,
  center,
  shot,
  state,
  testClock,
  advance,
  pad,
  push,
} from './browser-kit.mjs';
import { tape, perfect, comeback } from './runs.mjs';
import { version, valid } from '../site/play/tape.js';
import { loadRace } from '../site/play/engine.js';
const local = await readFile(new URL('../site/play/race.wasm', import.meta.url));
const saved = (p, key) => p.evaluate((id) => JSON.parse(localStorage.getItem(id)), version + key);
const expectPage = async (p, value) => assert.equal(await state(p), value);
const each = async (p, selector) => p.locator(selector).allTextContents();
const focused = (p) =>
  p.evaluate(() => document.activeElement.id || document.activeElement.getAttribute('aria-label'));
const status = (p) => p.locator('#aria-race').textContent();
const hint = (p) => p.locator('#hint').textContent();
const key = (p) => (code) => p.keyboard.press(code);

async function load(browser, name, url, settings = {}) {
  const {
    width = 1200,
    height = 675,
    touch = false,
    blocked = false,
    controller = false,
    reduced = false,
  } = settings;
  const p = await browser.newPage({
    hasTouch: touch,
    viewport: { width, height },
    reducedMotion: reduced ? 'reduce' : 'no-preference',
    deviceScaleFactor: touch ? 2 : 1,
  });
  const check = audit(p);
  await p.addInitScript(testClock, { blocked, pad: controller });
  const response = p.waitForResponse((r) => r.url().endsWith('/play/race.wasm'));
  await p.goto(url + 'play/');
  const wasm = await response;
  assert.equal(wasm.status(), 200);
  assert.match(wasm.headers()['content-type'], /application\/wasm/);
  const bytes = await wasm.body();
  assert.ok(bytes.equals(local), 'Public binary and tested binary differ');
  await until(p, 'title');
  await advance(p, 0);
  p.check = async () => {
    check();
    await p.close();
  };
  return p;
}

async function keyboard(browser, name, url) {
  const p = await load(browser, name, url);
  const press = key(p);
  assert.equal(await focused(p), 'start');
  await shot(p, name, 'title');
  await press('ArrowDown');
  assert.equal(await focused(p), 'learn');
  await press('Enter');
  await expectPage(p, 'guide');
  assert.match((await each(p, '#instructions'))[0], /Space/);
  await shot(p, name, 'guide');
  await press('Escape');
  await press('Enter');
  await expectPage(p, 'race');
  await advance(p, 30);
  assert.match(await hint(p), /D/);
  await p.keyboard.down('d');
  await advance(p, 249);
  await p.keyboard.down('Space');
  await advance(p, 12);
  await p.keyboard.up('Space');
  await advance(p, 65);
  await shot(p, name, 'first-wave');
  await press('p');
  await expectPage(p, 'break');
  await p.keyboard.up('d');
  const first = await saved(p, 'saved');
  assert.deepEqual(first.log, tape(perfect, 326));
  await p.reload();
  await until(p, 'title');
  await advance(p, 1);
  assert.match(await p.locator('#start').textContent(), /Continue/);
  await press('Enter');
  await p.keyboard.down('d');
  await advance(p, 227);
  await p.keyboard.up('d');
  await advance(p, 20);
  await p.keyboard.down('d');
  await advance(p, 76);
  assert.match(await status(p), /1 fall$/);
  await shot(p, name, 'last-shoe-snag');
  await p.keyboard.down('a');
  await p.keyboard.down('Shift');
  await advance(p, 54);
  assert.match(await hint(p), /Caught/);
  await p.keyboard.up('a');
  await p.keyboard.up('Shift');
  await p.keyboard.up('d');
  await press('r');
  await advance(p, 3);
  await press('m');
  assert.equal((await saved(p, 'settings')).muted, true);
  await press('m');
  await press('Escape');
  await click(p, '#options');
  await expectPage(p, 'settings');
  await shot(p, name, 'settings');
  for (const id of ['reduced', 'captions', 'tips', 'showGhost']) await click(p, '#' + id);
  assert.equal((await saved(p, 'settings')).reduced, true);
  for (const id of ['reduced', 'captions', 'tips', 'showGhost']) await click(p, '#' + id);
  await press('Escape');
  await press('Enter');
  await expectPage(p, 'race');
  await p.check();
  console.log('  Keyboard, camera, instructions, volume, continue and first rescue passed');
}

async function mouse(browser, name, url) {
  const p = await load(browser, name, url, { width: 1000, height: 630 });
  await click(p, '#start');
  await click(p, '[data-key="1"]');
  await advance(p, 102);
  await p.mouse.move(490, 355);
  await p.mouse.down({ button: 'left' });
  await advance(p, 12);
  await p.mouse.down({ button: 'right' });
  await advance(p, 9);
  await p.mouse.up({ button: 'right' });
  await advance(p, 6);
  await p.mouse.up({ button: 'left' });
  await advance(p, 14);
  await click(p, '#pause');
  assert.deepEqual((await saved(p, 'saved')).log, [1, 102, 5, 12, 13, 9, 5, 6, 1, 14]);
  await click(p, '#resume');
  await advance(p, 170);
  assert.match(await status(p), /1 fall$/);
  const { x, y } = await center(p, '[data-key="2"]');
  await p.mouse.move(x, y);
  await p.mouse.down();
  await advance(p, 45);
  await p.mouse.up();
  assert.match(await hint(p), /Caught/);
  await click(p, '#pause');
  await click(p, '#again');
  await expectPage(p, 'race');
  await p.check();
  console.log('  Mouse cruise, chorded buttons, one-handed catch and retry passed');
}

async function controllers(browser, name, url) {
  const p = await load(browser, name, url, { controller: true, width: 1040, height: 600 });
  await push(p, 13);
  await push(p, 0);
  await expectPage(p, 'guide');
  assert.match((await each(p, '#instructions'))[0], /Stick/);
  await push(p, 1);
  await push(p, 12);
  assert.equal(await focused(p), 'prefs');
  await push(p, 0);
  assert.equal(await focused(p), 'Voices');
  await push(p, 14);
  assert.equal((await saved(p, 'settings')).voice, 0.89);
  for (let j = 0; j < 3; j++) await push(p, 13);
  assert.equal(await focused(p), 'muted');
  await push(p, 0);
  assert.equal((await saved(p, 'settings')).muted, true);
  await push(p, 0);
  await push(p, 1);
  await pad(p, [0], 14);
  await pad(p, [0], 30);
  await pad(p, [], 2);
  await expectPage(p, 'race');
  await pad(p, [7], 42);
  await pad(p, [7, 0], 15);
  await pad(p, [7], 12);
  await pad(p, [2, 1], 12);
  await pad(p, [9]);
  await expectPage(p, 'break');
  assert.deepEqual((await saved(p, 'saved')).log, [1, 42, 5, 15, 1, 12, 10, 12]);
  await pad(p, []);
  await push(p, 0);
  await pad(p, [3], 3);
  await pad(p, []);
  await pad(p, [15], 310);
  assert.match(await status(p), /1 fall$/);
  await pad(p, null);
  await expectPage(p, 'break');
  await pad(p, []);
  await push(p, 13);
  await push(p, 0);
  await expectPage(p, 'race');
  await p.check();
  console.log('  Emulated gamepad menu, mixer, triggers, D-pad, disconnect, pause and retry passed');
}

async function phone(browser, name, url) {
  const p = await load(browser, name, url, {
    touch: true,
    width: 390,
    height: 844,
    blocked: true,
    reduced: true,
  });
  await shot(p, name, 'phone-title');
  assert.equal(await p.locator('body').getAttribute('data-reduce'), 'true');
  await click(p, '#start', true);
  await advance(p, 0);
  await click(p, '[data-key="1"]', true);
  await advance(p, 140);
  await shot(p, name, 'phone-race');
  await advance(p, 171);
  assert.match(await status(p), /1 fall$/);
  await shot(p, name, 'phone-fall');
  await click(p, '#pause', true);
  await expectPage(p, 'break');
  await click(p, '#leave', true);
  await expectPage(p, 'title');
  assert.match(await p.locator('#start').textContent(), /Continue/);
  await click(p, '#start', true);
  await advance(p, 4);
  await expectPage(p, 'race');
  await p.setViewportSize({ width: 568, height: 320 });
  await advance(p, 0);
  await shot(p, name, 'tiny-landscape');
  await click(p, '#pause', true);
  await shot(p, name, 'tiny-pause');
  await click(p, '#options', true);
  await shot(p, name, 'tiny-settings');
  await click(p, '#settings .return', true);
  await click(p, '#again', true);
  await advance(p, 0);
  await p.setViewportSize({ width: 320, height: 568 });
  await advance(p, 0);
  await shot(p, name, 'tiny-portrait');
  await p.check();
  console.log('  Portrait, landscape, touch, reduced motion and blocked storage passed');
}

const modes = {
  keys: { width: 1280, height: 720 },
  mouse: { width: 900, height: 600 },
  pad: { controller: true, width: 1024, height: 768 },
  touch: { touch: true, width: 390, height: 844 },
};
async function winningRun(browser, name, url, kind) {
  const p = await load(browser, name, url, modes[kind]);
  const touch = kind === 'touch',
    controller = kind === 'pad',
    keys = kind === 'keys',
    mouse = kind === 'mouse';
  const plan = keys ? comeback : perfect;
  const duration = keys ? 8613 : 7726;
  const log = tape(plan, duration);
  if (controller) await push(p, 0);
  else if (keys) await p.keyboard.press('Enter');
  else await click(p, '#start', touch);
  if (touch || mouse) await click(p, '[data-key="1"]', touch);
  await advance(p, 0);
  const cdp = touch ? await p.context().newCDPSession(p) : null;
  const hop = await center(p, '[data-key="4"]');
  if (mouse) await p.mouse.move(hop.x, hop.y);
  let previous = 0;
  for (let i = 0; i < log.length; i += 2) {
    const bits = log[i],
      length = log[i + 1];
    if (keys) {
      for (const [mask, code] of [
        [1, 'd'],
        [2, 'a'],
        [4, 'Space'],
        [8, 'Shift'],
      ]) {
        if ((bits ^ previous) & mask) await p.keyboard[bits & mask ? 'down' : 'up'](code);
      }
    }
    if (mouse && (bits ^ previous) & 4) await p.mouse[bits & 4 ? 'down' : 'up']();
    if (touch && (bits ^ previous) & 4) {
      const pressed = !!(bits & 4);
      await cdp.send('Input.dispatchTouchEvent', {
        type: pressed ? 'touchStart' : 'touchEnd',
        touchPoints: pressed ? [{ id: 1, ...hop }] : [],
      });
    }
    if (controller) await pad(p, bits & 4 ? [0, 15] : [15], length);
    else await advance(p, length);
    previous = bits;
  }
  assert.match(await status(p), /6 across/);
  assert.equal(await saved(p, 'saved'), null);
  const best = await saved(p, 'best');
  assert.equal(best.ticks, duration);
  assert.deepEqual(best.log, log);
  assert.ok(valid(best.log));
  await shot(p, name, kind + '-tape');
  await advance(p, 212);
  await expectPage(p, 'win');
  await p.waitForFunction(() => document.getElementById('download').href.startsWith('blob:'), null, {
    polling: 50,
  });
  assert.equal(await p.locator('#time').textContent(), keys ? '1:11.77' : '1:04.38');
  const dimensions = await p.evaluate(async () => {
    const img = new Image();
    img.src = document.getElementById('download').href;
    await img.decode();
    return [img.width, img.height];
  });
  assert.deepEqual(dimensions, [1920, 1336]);
  await shot(p, name, kind + '-win');
  if (!controller) {
    await click(p, '#flip', touch);
    assert.equal(await p.locator('#snapshot').isVisible(), true);
    await shot(p, name, kind + '-photo');
    await click(p, '#rerun', touch);
  } else await push(p, 0);
  await expectPage(p, 'race');
  if (controller) await pad(p, [15], 80);
  else if (keys) {
    await p.keyboard.up('d');
    await p.keyboard.down('d');
    await advance(p, 80);
  } else {
    await click(p, '[data-key="1"]', touch);
    await advance(p, 80);
  }
  await advance(p, 90);
  await shot(p, name, kind + '-ghost');
  if (touch || keys) {
    await click(p, '#pause', touch);
    const pending = await saved(p, 'saved');
    assert.equal(pending.ticks, 170);
    await click(p, '#leave', touch);
    await p.reload();
    await until(p, 'title');
    await advance(p, 0);
    await shot(p, name, kind + '-album-title');
    await click(p, '#record', touch);
    await expectPage(p, 'win');
    assert.equal(await p.locator('#time').textContent(), keys ? '1:11.77' : '1:04.38');
    assert.equal(await p.locator('#ribbon').isVisible(), touch);
    await p.waitForFunction(() => document.getElementById('download').href.startsWith('blob:'), null, {
      polling: 50,
    });
    await advance(p, 2);
    await shot(p, name, kind + '-album');
    await click(p, '#done', touch);
    await click(p, '#start', touch);
    await click(p, '#pause', touch);
    assert.deepEqual(await saved(p, 'saved'), pending);
  }
  await p.check();
  console.log('  ' + kind + ': full win, input tape, photo, personal best and ghost replay passed');
}

const routines = { keyboard, mouse, controllers, phone };
await withSite(async (browser, name, url) => {
  const requested = (process.env.TESTS || 'keyboard,mouse,controllers,phone,wins').split(',');
  for (const test of requested) {
    if (test === 'wins') {
      for (const kind of (process.env.INPUTS || 'keys,mouse,pad,touch').split(',')) {
        if (kind === 'touch' && name !== 'chromium') continue; // touchStart/End through CDP
        await winningRun(browser, name, url, kind);
      }
    } else await routines[test](browser, name, url);
  }
});
