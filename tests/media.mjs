// Check the release files themselves, including audio samples and timestamps.
// Run with ffmpeg + ffprobe on PATH. No browser or network needed.
import { readdir, readFile } from 'node:fs/promises';
import { execFileSync, spawnSync } from 'node:child_process';
import { strict as assert } from 'node:assert';
import sharp from 'sharp';
import { lines } from '../site/play/lines.js';
import { voices, FPS, duration } from '../scripts/storyboard.mjs';

const mp4 = 'site/media/trailer.mp4';
const info = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', mp4]));
assert.equal(info.streams.length, 2);
const [picture, sound] = info.streams;
assert.deepEqual(
  [picture.codec_name, picture.width, picture.height, picture.pix_fmt, picture.avg_frame_rate],
  ['h264', 1280, 720, 'yuv420p', FPS + '/1'],
);
assert.equal(+picture.nb_frames, FPS * duration);
assert.deepEqual([sound.codec_name, +sound.sample_rate, sound.channels], ['aac', 48000, 2]);
for (const stream of info.streams) assert.ok(Math.abs(+stream.duration - duration) < 0.05);
const bytes = await readFile(mp4);
let pos = 0,
  atoms = [];
while (pos < bytes.length) {
  const size = bytes.readUInt32BE(pos);
  assert.ok(size >= 8 && pos + size <= bytes.length);
  atoms.push(bytes.toString('ascii', pos + 4, pos + 8));
  pos += size;
}
assert.ok(atoms.includes('moov') && atoms.indexOf('moov') < atoms.indexOf('mdat'), 'MP4 must have faststart');
const decode = spawnSync(
  'ffmpeg',
  [
    '-nostdin',
    '-hide_banner',
    '-xerror',
    '-nostats',
    '-threads',
    '3',
    '-i',
    mp4,
    '-af',
    'loudnorm=I=-16:TP=-2:LRA=9:print_format=json',
    '-f',
    'null',
    '-',
  ],
  { encoding: 'utf8' },
);
assert.equal(decode.status, 0, decode.stderr);
const loudness = JSON.parse(
  decode.stderr.slice(decode.stderr.lastIndexOf('{'), decode.stderr.lastIndexOf('}') + 1),
);
assert.ok(Math.abs(+loudness.input_i + 16) < 1 && +loudness.input_tp <= -1);
console.log(
  'Decoded ' +
    picture.nb_frames +
    ' frames with stereo AAC at ' +
    loudness.input_i +
    ' LUFS, peak ' +
    loudness.input_tp +
    ' dBTP',
);

const [marker, ...blocks] = (await readFile('site/media/trailer.vtt', 'utf8')).trim().split(/\r?\n\r?\n/);
assert.equal(marker, 'WEBVTT');
assert.equal(blocks.length, 13);
const millis = (str) => {
  const [, h, m, s, ms] = str.match(/^(\d+):(\d\d):(\d\d)\.(\d\d\d)$/);
  return 3600000 * h + 60000 * m + 1000 * s + Number(ms);
};
let last = 0;
const cues = blocks.map((block) => {
  const [timing, ...rows] = block.split(/\r?\n/);
  const [start, end] = timing.split(' --> ').map(millis);
  assert.ok(start >= last && end > start && end <= 1000 * duration, block);
  assert.ok(rows.length > 0 && rows.length <= 2 && rows.every((r) => r.length <= 42));
  last = end;
  return [start, end, rows.join(' ')];
});
const transcript = (await readFile('site/index.html', 'utf8'))
  .split('<details>')[1]
  .split('</details>')[0]
  .replace(/<[^>]+>/g, ' ')
  .replaceAll('’', "'")
  .replace(/\s+/g, ' ');
for (const [at, key] of voices) {
  const [speaker, words, length] = lines[key];
  const ms = Math.round(at * 1000);
  assert.deepEqual(
    cues.find((c) => c[0] === ms),
    [ms, ms + Math.round(1000 * length), speaker + ' — ' + words],
  );
  assert.ok(transcript.includes(words), 'Missing transcript for ' + key);
}
console.log(cues.length + ' WebVTT cues match the edit, dialogue and transcript');

const folder = 'site/assets/audio/';
let allPeak = 0;
const files = await readdir(folder);
for (const file of files) {
  const raw = execFileSync(
    'ffmpeg',
    [
      '-nostdin',
      '-v',
      'error',
      '-xerror',
      '-i',
      folder + file,
      '-ar',
      '48000',
      '-ac',
      '2',
      '-f',
      'f32le',
      '-',
    ],
    { maxBuffer: 32e6 },
  );
  const samples = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
  let peak = 0;
  for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
  assert.ok(peak > 0.005 && peak < 0.99, file + ' is silent or clipping');
  allPeak = Math.max(allPeak, peak);
  const entry = lines[file.slice(0, -4)];
  if (entry)
    assert.ok(Math.abs(entry[2] - samples.length / 96000) < 0.04, file + ' and captions differ in length');
}
console.log(
  files.length + ' sound files decoded. Loudest sample ' + (20 * Math.log10(allPeak)).toFixed(2) + ' dBFS',
);
for (const name of ['cake', 'roof', 'slide', 'wave', 'lights', 'cover', 'poster', 'social']) {
  const { width, height } = await sharp('site/media/' + name + '.jpg').metadata();
  assert.deepEqual([width, height], name === 'social' ? [1200, 630] : [1600, 900]);
}
const manifest = JSON.parse(await readFile('site/play/manifest.webmanifest', 'utf8'));
for (const icon of manifest.icons) {
  const { width, height } = await sharp('site/play/' + icon.src).metadata();
  assert.equal(width + 'x' + height, icon.sizes);
}
console.log('Cover, poster, social image, five gameplay stills and app icons passed');
