import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { loadRace, HZ, PHOTO } from '../site/play/engine.js';
import { Director } from '../site/play/director.js';
import { lines } from '../site/play/lines.js';
import { perfect, comeback, earlyTail } from './runs.mjs';

const game = (await loadRace(await readFile(new URL('../site/play/race.wasm', import.meta.url)))).create();
const saved = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key) => saved.get(key),
    setItem: (key, value) => saved.set(key, value),
  },
});

function listen(inputs, length, retry = false) {
  let now = 0,
    caption;
  const heard = [];
  const mixer = {
    say(id) {
      assert.deepEqual([caption.name, caption.body], lines[id].slice(0, 2));
      heard.push([id, now]);
    },
    play() {},
    steps() {},
    hush() {},
    stop() {},
    musicOn() {},
    off() {},
    warm() {},
  };
  const director = new Director(mixer, (value) => (caption = value));
  game.reset();
  director.start(game.state, false, retry);
  while (now < length) {
    game.step(inputs(now++));
    director.tick(game.state);
    if (game.state.mode === PHOTO) break;
  }
  for (let i = 0; i < 20 * HZ; i++) director.drain(++now);
  assert.equal(caption, null);
  return heard;
}

test('Pip gets the first and last word, with distinct lines on replay', () => {
  const heard = listen(perfect, 7726);
  assert.deepEqual(
    heard.map((r) => r[0]),
    [
      'opening',
      'sack',
      'dad',
      'missing',
      'shirt',
      'cake',
      'stitches',
      'photos',
      'climb',
      'timer',
      'wait',
      'six',
      'lens',
      'stitched',
      'laughing',
    ],
  );
  for (let i = 1; i < heard.length; i++) {
    const [previous, tick] = heard[i - 1];
    assert.ok(heard[i][1] - tick >= lines[previous][2] * HZ);
  }
  const replay = listen(comeback, 8613, true).map((r) => r[0]);
  assert.equal(replay.includes('opening'), false);
  assert.ok(replay.includes('medal'));
  assert.ok(replay.includes('bruno-got'));
  assert.equal(replay.at(-1), 'on-end');
  assert.equal(lines['on-end'][1], "That's us, on the end.");
});
test('repeated noodle failures leave quiet stretches', () => {
  const first = listen(earlyTail, 1500, true);
  const second = listen(earlyTail, 1500, true);
  const again = listen(earlyTail, 1500, true);
  for (const [id] of first) assert.ok(!second.some((v) => v[0] === id));
  assert.ok(again.length < 4);
});
test('every voiced caption and effect has a file, with no surplus takes', async () => {
  const root = new URL('../site/assets/audio/', import.meta.url);
  const selected = [
    ...Object.keys(lines),
    'hop',
    'pop',
    'shutter',
    'thump',
    'stitch',
    'bonk',
    'spring',
    'bell',
    'feet',
    'whistle',
    'bump',
    'hooray',
    'field',
    'strides',
    'fanfare',
  ];
  const files = await readdir(root);
  assert.deepEqual(files.sort(), selected.map((k) => k + '.mp3').sort());
  for (const [speaker, transcript, duration] of Object.values(lines)) {
    assert.ok(speaker && transcript && duration > 0);
  }
  assert.equal(lines['that-jump'][1], 'That jump was two and a half seconds ago.');
});
