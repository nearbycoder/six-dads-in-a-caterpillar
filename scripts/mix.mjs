// Mix the selected, published Sound clips, then master the portable trailer.
// No raw sessions or private model continuation data are needed.
import { execFileSync, spawnSync } from 'node:child_process';
import { writeFile, mkdir } from 'node:fs/promises';
import { lines } from '../site/play/lines.js';
import { voices, effects, duration } from './storyboard.mjs';
const RATE = 48000;
const total = RATE * duration;
const bus = new Float32Array(total * 2);
const decoded = new Map();
const clamp = (t) => Math.min(1, Math.max(0, t));
const smoother = (t) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t));
const run = (...args) =>
  execFileSync('ffmpeg', ['-hide_banner', '-nostdin', '-y', ...args], { maxBuffer: 48e6 });
function get(name) {
  if (!decoded.has(name)) {
    const data = run(
      '-v',
      'error',
      '-i',
      'site/assets/audio/' + name + '.mp3',
      '-ar',
      String(RATE),
      '-ac',
      '2',
      '-f',
      'f32le',
      '-',
    );
    decoded.set(name, new Float32Array(data.buffer, data.byteOffset, data.byteLength / 4));
  }
  return decoded.get(name);
}
function clip(start, name, gain = 1, speed = 1, pan = 0) {
  const audio = get(name);
  const offset = Math.round(RATE * start);
  for (let i = 0; i < Math.min(audio.length / (2 * speed), total - offset); ++i) {
    const idx = i * speed,
      lo = Math.floor(idx),
      mix = idx - lo;
    const level = typeof gain === 'number' ? gain : gain(i / RATE);
    for (let ch = 0; ch < 2; ch++) {
      const sample = audio[2 * lo + ch] * (1 - mix) + (audio[2 * lo + 2 + ch] || 0) * mix;
      bus[2 * (offset + i) + ch] += sample * level * (ch ? 1 + pan : 1 - pan);
    }
  }
}
const spoken = voices.map(([at, key]) => [at, at + lines[key][2]]);
clip(0, 'fanfare', (time) => {
  let duck = 0;
  for (const [a, b] of spoken) {
    duck = Math.max(duck, smoother((time - a + 0.25) / 0.28) * smoother((b - time + 0.24) / 0.37));
  }
  return 0.94 - 0.58 * duck;
});
for (const [t, name] of voices) clip(t, name, 1.02);
for (const [i, [t, name, gain, speed]] of effects.entries()) clip(t, name, gain, speed, i % 2 ? 0.09 : -0.09);
clip(0.02, 'field', (t) => 0.13 * smoother((8.9 - t) / 1.6));
clip(14.34, 'field', (t) => 0.105 * smoother((7.92 - t) / 1.4));
for (let i = 0; i < total; i++) {
  const fade = smoother((total - i) / (RATE * 0.89));
  bus[i * 2] *= fade;
  bus[i * 2 + 1] *= fade;
}
await mkdir('.build', { recursive: true });
await writeFile('.build/mix.f32', Buffer.from(bus.buffer));
const input = ['-ar', String(RATE), '-f', 'f32le', '-ac', '2', '-i', '.build/mix.f32'];
const target = 'loudnorm=I=-16:TP=-2:LRA=9';
const probe = spawnSync(
  'ffmpeg',
  ['-hide_banner', '-nostdin', '-nostats', ...input, '-af', target + ':print_format=json', '-f', 'null', '-'],
  { encoding: 'utf-8' },
);
if (probe.status) throw Error(probe.stderr);
const stats = JSON.parse(
  probe.stderr.slice(probe.stderr.lastIndexOf('{'), probe.stderr.lastIndexOf('}') + 1),
);
const master =
  target +
  ':linear=true:measured_I=' +
  stats.input_i +
  ':measured_TP=' +
  stats.input_tp +
  ':measured_LRA=' +
  stats.input_lra +
  ':measured_thresh=' +
  stats.input_thresh +
  ':offset=' +
  stats.target_offset;
console.log('Pre-master', stats.input_i, 'LUFS, peak', stats.input_tp, 'dBTP');
run('-v', 'error', ...input, '-af', master, '-ar', String(RATE), '-c:a', 'pcm_s24le', '.build/audio.wav');
run(
  '-v',
  'error',
  '-i',
  '.build/footage.mp4',
  '-i',
  '.build/audio.wav',
  '-map',
  '0:v:0',
  '-map',
  '1:a:0',
  '-t',
  String(duration),
  '-map_metadata',
  '-1',
  '-metadata',
  'title=Six Dads in a Caterpillar — Gameplay trailer',
  '-c:v',
  'copy',
  '-c:a',
  'aac',
  '-b:a',
  '192k',
  '-movflags',
  '+faststart',
  'site/media/trailer.mp4',
);

const pad = (value, digits = 2) => String(value).padStart(digits, '0');
function code(t) {
  const ms = Math.round(t * 1000);
  return (
    '00:' + pad(Math.floor(ms / 60000)) + ':' + pad(Math.floor(ms / 1000) % 60) + '.' + pad(ms % 1000, 3)
  );
}
function wrap(str) {
  if (str.length < 43) return str;
  const options = [...str.matchAll(/ /g)].map((m) => m.index);
  const center = str.length / 2;
  const i = options.sort((a, b) => Math.abs(center - a) - Math.abs(center - b))[0];
  return str.slice(0, i) + '\n' + str.slice(i + 1);
}
const cues = voices.map(([at, key]) => {
  const [speaker, body, len] = lines[key];
  return [at, at + len, wrap(speaker + ' — ' + body)];
});
cues.push(
  [16.88, 18.3, '[A thump and a rattle of shoes]'],
  [22.17, 24.78, '[A bonk, then a long trombone slide]'],
  [36.6, 38.16, '[Camera clicks. The parents cheer.]'],
  [38.28, 42.8, 'Six Dads in a Caterpillar\nPlay free in your browser'],
);
const subs = cues
  .sort((a, b) => a[0] - b[0])
  .map(([start, end, words]) => code(start) + ' --> ' + code(end) + '\n' + words);
await writeFile('site/media/trailer.vtt', 'WEBVTT\n\n' + subs.join('\n\n') + '\n');
