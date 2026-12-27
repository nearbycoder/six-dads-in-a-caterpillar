// Real-time, cold-cache playback in the production dialog. Keep the
// browser clock and the native media controls. CDP limits all requests.
import { withSite, audit, shot } from './browser-kit.mjs';
import assert from 'node:assert/strict';

const rate = 512 * 1024;
let ran = false;
await withSite(async (browser, name, url) => {
  if (name !== 'chromium') return;
  ran = true;
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: Number(process.env.STREAM_DPR || 2),
    serviceWorkers: 'block',
  });
  const check = audit(page);
  const session = await page.context().newCDPSession(page);
  await session.send('Network.enable');
  await session.send('Network.setCacheDisabled', { cacheDisabled: true });
  await session.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 90,
    downloadThroughput: rate,
    uploadThroughput: rate,
  });
  const transfers = new Map();
  session.on('Network.requestWillBeSent', (event) => {
    if (event.request.url.endsWith('.mp4'))
      transfers.set(event.requestId, {
        url: event.request.url,
        start: event.timestamp,
        bytes: 0,
      });
  });
  session.on('Network.responseReceived', (event) => {
    const transfer = transfers.get(event.requestId);
    if (transfer) transfer.status = event.response.status;
  });
  session.on('Network.dataReceived', (event) => {
    const transfer = transfers.get(event.requestId);
    if (!transfer) return;
    transfer.bytes += event.dataLength;
    transfer.elapsed = event.timestamp - transfer.start;
  });
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  const trigger = page.locator('.trailer').first();
  await trigger.waitFor();
  await page.evaluate(() => {
    const v = document.querySelector('video');
    const track = v.textTracks[0];
    const stats = (window.film = { waiting: [], stalled: [], playing: [], heard: [], cues: [], peak: 0 });
    const now = () => performance.now() - stats.click;
    for (const event of ['waiting', 'stalled'])
      v.addEventListener(event, () => {
        if (stats.playing.length && !v.ended) stats[event].push(v.currentTime);
      });
    v.onplaying = () => stats.playing.push(now());
    v.onended = () => {
      stats.elapsed = now() - stats.playing[0];
    };
    track.oncuechange = () => {
      for (const cue of track.activeCues || []) {
        if (!stats.cues.includes(cue.startTime)) stats.cues.push(cue.startTime);
      }
    };
    // Route the live element through an analyser on the user's gesture.
    // Check for audible samples in each part of the film, not just metadata.
    document.querySelector('.trailer').addEventListener(
      'click',
      () => {
        stats.click = performance.now();
        const ctx = new AudioContext();
        const an = ctx.createAnalyser();
        ctx.createMediaElementSource(v).connect(an);
        an.connect(ctx.destination);
        ctx.resume();
        const data = new Float32Array(an.fftSize);
        const tick = setInterval(() => {
          if (v.ended) {
            clearInterval(tick);
            return;
          }
          an.getFloatTimeDomainData(data);
          let peak = 0;
          for (const f of data) peak = Math.max(peak, Math.abs(f));
          stats.peak = Math.max(stats.peak, peak);
          const part = Math.floor(v.currentTime / 10);
          if (peak > 0.01 && !stats.heard.includes(part)) stats.heard.push(part);
        }, 100);
      },
      { capture: true, once: true },
    );
  });
  await trigger.tap();
  await page.waitForFunction(() => window.film.playing.length > 0, null, { timeout: 15000 });
  await page.waitForFunction(() => window.film.elapsed > 0, null, { timeout: 85000 });
  const result = await page.locator('video').evaluate((v) => ({
    ...window.film,
    source: v.currentSrc,
    width: v.videoWidth,
    height: v.videoHeight,
    duration: v.duration,
    tracks: v.textTracks.length,
    mode: v.textTracks[0].mode,
    audible: !v.muted && v.volume > 0,
    controls: v.controls && v.playsInline,
    frames: v.getVideoPlaybackQuality().totalVideoFrames,
    dropped: v.getVideoPlaybackQuality().droppedVideoFrames,
  }));
  console.log('512 KiB/s · 90 ms', JSON.stringify(result));
  console.log('Transfers', JSON.stringify([...transfers.values()]));
  assert.equal(result.source, url + 'media/trailer-720.mp4');
  assert.deepEqual([result.width, result.height, result.duration], [1280, 720, 43]);
  assert.deepEqual([result.controls, result.audible, result.tracks, result.mode], [true, true, 1, 'showing']);
  assert.deepEqual(result.heard, [0, 1, 2, 3, 4]);
  assert.equal(result.cues.length, 13);
  assert.ok(result.frames >= 1289 && result.dropped < result.frames * 0.05, 'Check decoder performance');
  assert.deepEqual(result.waiting, []);
  assert.deepEqual(result.stalled, []);
  assert.equal(result.playing.length, 1);
  assert.ok(Math.abs(result.elapsed - 43000) < 1500, 'Playback drifted from the live clock');
  const media = [...transfers.values()];
  assert.ok(media.length && media.every((t) => t.url === result.source && t.status === 206));
  assert.ok(
    media.some((t) => t.bytes > 1000000 && t.elapsed >= (t.bytes / rate) * 0.95),
    'Check the CDP limit',
  );
  await page.locator('video').evaluate((v) => {
    v.currentTime = 25.2;
  });
  await page.waitForFunction(() => {
    const v = document.querySelector('video');
    return !v.seeking && /half seconds/.test(v.textTracks[0].activeCues?.[0]?.text || '');
  });
  await shot(page, name, 'stream-seek');
  await page.locator('#cinema .close').tap();

  // Start again with the cache still disabled. Exercise a real range
  // request for a section that the player has not yet downloaded.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await trigger.tap();
  await page.waitForFunction(() => document.querySelector('video').currentTime > 0.2);
  const video = page.locator('video');
  assert.ok((await video.evaluate((v) => v.buffered.end(v.buffered.length - 1))) < 32);
  const partial = page.waitForResponse(
    (r) =>
      r.url() === result.source && r.status() === 206 && /^bytes [1-9]/.test(r.headers()['content-range']),
  );
  for (const [time, cue] of [
    [33.3, 'borrowed'],
    [8.1, 'another dad jumps'],
  ]) {
    await video.evaluate((v, t) => (v.currentTime = t), time);
    await page.waitForFunction(
      ([t, text]) => {
        const v = document.querySelector('video');
        return !v.seeking && v.currentTime > t + 0.09 && v.textTracks[0].activeCues?.[0]?.text.includes(text);
      },
      [time, cue],
      { timeout: 15000 },
    );
  }
  console.log('Unbuffered seek', (await partial).headers()['content-range']);
  await page.locator('#cinema .close').tap();

  // A quick dismissal must cancel a pending start even if the video
  // becomes ready (or the startup timeout expires) after the dialog closes.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await trigger.tap();
  await page.locator('#cinema .close').tap();
  await page.waitForFunction(() => !document.querySelector('#cinema').open);
  await video.evaluate((v) => {
    v.onplaying = () => (window.lateStart = true);
  });
  await page.waitForTimeout(3700);
  assert.ok(await video.evaluate((v) => v.paused && !v.hasAttribute('aria-busy') && !window.lateStart));
  check();
  await page.close();
  console.log('Uninterrupted audio and video, 13 cues, byte ranges, seeks and early close passed');
});
assert.ok(ran, 'Run qa:stream with Chromium');
