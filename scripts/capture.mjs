import { mkdir, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { studio } from './studio.mjs';
import { setupCamera } from './camera.mjs';
import { shots, FPS, duration } from './storyboard.mjs';

await mkdir('site/media', { recursive: true });
await mkdir('.build/reel', { recursive: true });
const size = process.argv.includes('--contact') ? 800 : 1600;
const { page, close } = await studio(size, (size * 9) / 16);
async function frame(t, kind = 'reel') {
  const jpg = await page.evaluate(([tick, type]) => window.captureFrame(tick, type), [t, kind]);
  return Buffer.from(jpg, 'base64');
}
try {
  await page.evaluate(setupCamera, { shots, duration });
  if (process.argv.includes('--contact')) {
    for (let i = 0; i < shots.length; i++) {
      const start = shots[i][0],
        end = shots[i + 1]?.[0] ?? duration;
      await writeFile(
        '.build/reel/' + String(i + 1).padStart(2, '0') + '-' + start + '.jpg',
        await frame((start + end) / 2),
      );
    }
    await writeFile('.build/reel/cover.jpg', await frame(0, 'cover'));
  } else if (process.argv.includes('--video')) {
    const proc = spawn(
      'ffmpeg',
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-framerate',
        String(FPS),
        '-f',
        'image2pipe',
        '-vcodec',
        'mjpeg',
        '-i',
        'pipe:0',
        '-an',
        '-filter_threads',
        '2',
        '-vf',
        'scale=1280:720:flags=lanczos:in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,setsar=1',
        '-c:v',
        'libx264',
        '-preset',
        'slow',
        '-crf',
        '19',
        '-threads',
        '4',
        '-g',
        String(2 * FPS),
        '-color_primaries',
        'bt709',
        '-color_trc',
        'bt709',
        '-colorspace',
        'bt709',
        '-maxrate',
        '5500k',
        '-bufsize',
        '11M',
        '.build/footage.mp4',
      ],
      { stdio: ['pipe', 'inherit', 'inherit'] },
    );
    const complete = once(proc, 'close');
    for (let i = 0; i < duration * FPS; ++i) {
      if (i % (FPS * 5) === 0) console.log('Capturing', i / FPS, 's of', duration);
      if (!proc.stdin.write(await frame(i / FPS))) await once(proc.stdin, 'drain');
    }
    proc.stdin.end();
    if ((await complete)[0] !== 0) throw Error('Video encoder failed');
  } else {
    for (const [name, t, kind = 'perfect'] of [
      ['wave', 2218],
      ['cake', 3068],
      ['roof', 5870],
      ['lights', 7648, 'arch'],
      ['slide', 7850, 'arch'],
      ['poster', 0, 'poster'],
      ['cover', 0, 'cover'],
    ]) {
      await writeFile('site/media/' + name + '.jpg', await frame(t, kind));
    }
  }
} finally {
  await close();
}
