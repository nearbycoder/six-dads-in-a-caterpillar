// Check every public byte from an empty, credential-free client. Default
// to a throwaway local server with the same base path as the release.
import { readdir, readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { relative, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '../scripts/serve.mjs';
import { loadRace, PHOTO } from '../site/play/engine.js';
import { playback, perfect } from './runs.mjs';

const directory = new URL('../site/', import.meta.url);
const temporary = process.env.SITE_URL ? null : await serve(0, '/six-dads-in-a-caterpillar/');
const root = new URL(process.env.SITE_URL || temporary.url);
assert.ok(root.href.endsWith('/'));
const types = {
  '.wasm': /^application\/wasm/,
  '.js': /^(application|text)\/javascript/,
  '.css': /^text\/css/,
  '.html': /^text\/html/,
  '.vtt': /^text\/vtt/,
  '.mp4': /^video\/mp4/,
  '.mp3': /^audio\/(mpeg|mp3)(;|$)/,
  '.webp': /^image\/webp/,
  '.jpg': /^image\/jpeg/,
  '.svg': /^image\/svg\+xml/,
};
const origin = 'https://games.nearbycoder.com';
const get = async (path, headers = {}) => {
  const url = new URL(path, root);
  const res = await fetch(url, {
    headers: { Origin: origin, ...headers },
    credentials: 'omit',
    signal: AbortSignal.timeout(60000),
  });
  assert.ok(res.ok, path + ' returned ' + res.status);
  return res;
};
const files = await readdir(directory, { recursive: true, withFileTypes: true });
const queue = files
  .filter((f) => f.isFile() && !f.name.startsWith('.'))
  .map((f) => relative(fileURLToPath(directory), join(f.parentPath, f.name)).split(sep).join('/'));
const all = queue.length;
let total = 0,
  verified = false;
async function check() {
  while (queue.length) {
    const path = queue.shift();
    const route = path.replace(/(^|\/)index\.html$/, '$1');
    const res = await get(route);
    const type = types[path.slice(path.lastIndexOf('.'))];
    if (type) assert.match(res.headers.get('content-type') || '', type, path + ' media type');
    const media = path.startsWith('media/') || path.startsWith('assets/audio/');
    if (media)
      assert.ok(['*', origin].includes(res.headers.get('access-control-allow-origin')), path + ' CORS');
    if (path === 'play/index.html') {
      assert.ok(!res.headers.get('x-frame-options'));
      assert.doesNotMatch(
        res.headers.get('content-security-policy') || '',
        /frame-ancestors\s+'(none|self)'\s*(;|$)/,
      );
    }
    const actual = Buffer.from(await res.arrayBuffer());
    const expected = await readFile(new URL(path, directory));
    assert.ok(expected.length && actual.equals(expected), path + ' differs from the tested release');
    total += actual.length;
    if (path === 'play/race.wasm') {
      const { create, module } = await loadRace(actual);
      assert.deepEqual(WebAssembly.Module.imports(module), []);
      const state = playback(create(), perfect, 7726);
      assert.deepEqual(
        [state.tick, state.mode, state.bulbs, state.falls, state.misses],
        [7726, PHOTO, 6, 0, 0],
      );
      console.log('Delivered Wasm finished in 7726 ticks on input alone');
      verified = true;
    }
  }
}
try {
  await Promise.all([check(), check(), check(), check()]);
  assert.ok(verified && all > 100);
  for (const path of ['media/trailer.mp4', 'media/trailer-720.mp4']) {
    const file = await readFile(new URL(path, directory));
    const start = Math.floor(file.length * 0.75);
    const end = start + 2047;
    const range = await get(path, { Range: 'bytes=' + start + '-' + end });
    assert.equal(range.status, 206);
    assert.ok(['*', origin].includes(range.headers.get('access-control-allow-origin')));
    assert.equal(range.headers.get('content-range'), 'bytes ' + start + '-' + end + '/' + file.length);
    assert.ok(Buffer.from(await range.arrayBuffer()).equals(file.subarray(start, end + 1)));
  }
  console.log(root.href, all + ' files, ' + total + ' bytes matched. CORS and trailer seeking passed.');
} finally {
  temporary?.server.close();
}
