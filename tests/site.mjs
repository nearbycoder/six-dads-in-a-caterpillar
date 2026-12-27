import { withSite, audit, shot, until } from './browser-kit.mjs';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';

async function testHome(browser, name, url, phone) {
  const p = await browser.newPage({
    viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    hasTouch: phone,
    deviceScaleFactor: phone ? 2 : 1,
    reducedMotion: 'reduce',
  });
  const check = audit(p);
  const tag = phone ? 'phone' : 'desktop';
  const movies = [];
  p.on('request', (req) => {
    if (req.url().endsWith('.mp4')) movies.push(req.url());
  });
  const click = async (selector) => p.locator(selector).first()[phone ? 'tap' : 'click']();
  await p.goto(url);
  await p.waitForSelector('.dots button', { state: 'attached' });
  await p.evaluate(async () => {
    await document.fonts.ready;
    await document.getElementById('running').decode();
  });
  await shot(p, name, 'site-' + tag);
  const width = () => p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  assert.equal(...(await width()));
  if (phone) {
    await click('.menu');
    assert.equal(await p.locator('#links').isVisible(), true);
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('#links').isVisible(), false);
  }
  assert.equal(await p.locator('.primary').first().getAttribute('href'), 'play/');
  await click('#shutter');
  assert.equal(await p.locator('#counter').textContent(), '02');
  const original = p.locator('#cinema .original');
  assert.equal(await original.getAttribute('href'), 'media/trailer.mp4');
  assert.equal(await original.getAttribute('download'), '');
  assert.equal(await p.locator('footer a[download][href="media/trailer.mp4"]').count(), 1);
  assert.equal(await p.locator('a.trailer[href="media/trailer.mp4"]').count(), 2);
  await click('.trailer');
  assert.ok(await original.isVisible());
  const running = () =>
    p
      .locator('video')
      .evaluate((v) => [
        v.paused,
        v.currentTime,
        v.duration,
        v.videoWidth,
        v.videoHeight,
        v.textTracks.length,
      ]);
  await p.waitForFunction(() => document.querySelector('video').currentTime > 0.15);
  const [paused, , duration, w, h, n] = await running();
  assert.deepEqual([paused, w, h, n], [false, 1280, 720, 1]);
  assert.ok(Math.abs(duration - 43) < 0.1);
  assert.equal(await p.locator('video').evaluate((v) => v.currentSrc), url + 'media/trailer-720.mp4');
  assert.ok(movies.length > 0 && movies.every((src) => src === url + 'media/trailer-720.mp4'));
  assert.equal(await p.locator('video track').getAttribute('src'), 'media/trailer.vtt');
  await p.waitForFunction(() => document.querySelector('video').textTracks[0].cues?.length === 13);
  await p.locator('video').evaluate((v) => {
    v.currentTime = 25.2;
  });
  await p.waitForFunction(() =>
    /half seconds/.test(document.querySelector('video').textTracks[0].activeCues?.[0]?.text || ''),
  );
  await shot(p, name, 'cinema-' + tag);
  await click('summary');
  assert.equal(await p.locator('details[open]').count(), 1);
  await p.locator('video').evaluate((v) => {
    v.textTracks[0].mode = 'disabled';
  });
  if (phone) await click('#cinema .close');
  else await p.keyboard.press('Escape');
  await p.waitForFunction(() => document.querySelector('video').paused);
  // The other trailer link must restart the film, preserving a viewer's
  // caption preference and closing the transcript.
  await click('.listen.trailer');
  await p.waitForFunction(() => {
    const v = document.querySelector('video');
    return !v.paused && v.currentTime > 0.1 && v.currentTime < 5;
  });
  assert.equal(await p.locator('video').evaluate((v) => v.textTracks[0].mode), 'disabled');
  assert.equal(await p.locator('details[open]').count(), 0);
  await click('#cinema .close');
  await p.waitForFunction(() => document.querySelector('video').paused);
  for (const [i, file] of ['wave', 'cake', 'roof', 'lights', 'slide'].entries()) {
    if (i > 0) await click('#next');
    await p.evaluate(() => document.getElementById('scene').decode());
    assert.equal(await p.locator('#scene').getAttribute('src'), 'media/' + file + '.webp');
    await click('#enlarge');
    const pic = p.locator('#lightbox img');
    await pic.evaluate((img) => img.decode());
    assert.equal(await pic.evaluate((img) => img.naturalWidth), 1600);
    if (i === 4) {
      await p.keyboard.press('ArrowRight');
      assert.equal(await pic.getAttribute('src'), 'media/wave.jpg');
    }
    await click('#lightbox .close');
  }
  for (const [method, control] of [
    ['keys', 'Space'],
    ['touch', 'Brake'],
    ['pad', 'X + B'],
    ['pointer', 'Left click'],
  ]) {
    await click('[data-input="' + method + '"]');
    assert.ok((await p.locator('#guide').textContent()).includes(control));
  }
  await click('#pip');
  await p.waitForFunction(() =>
    getComputedStyle(document.querySelector('.kid')).backgroundImage.includes('pip.webp'),
  );
  await p.waitForFunction(() => document.getElementById('pip').getAttribute('aria-pressed') === 'true');
  await click('#pip');
  for (let id = 0; id < 6; id++) {
    await click('[data-dad="' + id + '"]');
    const words = await p.locator('#quote').textContent();
    assert.ok(words.includes(['Bruno', 'Dev', 'Kit', 'Rafi', 'Gus', 'Len'][id]));
    if (id === 3) assert.match(words, /a sign/);
  }
  await p.waitForFunction(() => {
    const canvas = document.getElementById('crew');
    return canvas
      .getContext('2d')
      .getImageData(0, 0, canvas.width, canvas.height)
      .data.some((v) => v !== 0);
  });
  const crew = () => p.locator('#crew').evaluate((c) => c.toDataURL().slice(-6000));
  const before = await crew();
  await click('#test-hop');
  await p.waitForTimeout(421);
  assert.notEqual(before, await crew());
  await click('.tape');
  await p.waitForFunction(() =>
    getComputedStyle(document.querySelector('.ref')).backgroundImage.includes('judge.webp'),
  );
  assert.ok((await p.locator('#decision').textContent()).includes('4.80 m'));
  await p.locator('.tape').focus();
  await p.keyboard.press('Enter');
  assert.match(await p.locator('#decision').textContent(), /20 cm/);
  await shot(p, name, 'ruling-' + tag);
  await click('.sign-up .primary');
  await until(p, 'title');
  assert.equal(p.url(), url + 'play/');
  await click('#home');
  await p.waitForURL(url);
  check();
  await p.close();
  console.log('  ' + tag + ': gallery, voice, demo, tape, trailer, VTT, play and return passed');
}

// Run on a different origin and port, with storage refused in the iframe.
// This also proves media is readable across origins. Merely seeing the
// poster or a successful HEAD response would not prove that.
async function embedded(browser, name, url, movie) {
  const p = await browser.newPage({ viewport: { width: 1190, height: 820 }, reducedMotion: 'reduce' });
  const check = audit(p);
  const html =
    '<!doctype html><title>Cross-origin QA</title><body style="margin:0;height:1700px">' +
    '<iframe width="1024" height="650" allow="gamepad; fullscreen" src="' +
    url +
    'play/"></iframe>' +
    '<video crossorigin="anonymous" preload="none" controls playsinline width="600" src="' +
    url +
    'media/' +
    movie +
    '">' +
    '<track src="' +
    url +
    'media/trailer.vtt" kind="captions" srclang="en" default></video>' +
    '<button>Play test</button><script>document.querySelector("button").onclick=async()=>{' +
    'document.querySelector("video").textTracks[0].mode="showing";' +
    'const video=document.querySelector("video"),ctx=window.audio=new AudioContext(),an=window.analyser=ctx.createAnalyser();' +
    'ctx.createMediaElementSource(video).connect(an);an.connect(ctx.destination);' +
    'await ctx.resume();await video.play();}</script></body>';
  const host = createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8' });
    res.end(html);
  });
  await new Promise((ok) => host.listen(0, '127.0.0.1', ok));
  host.unref();
  const source = 'http://127.0.0.1:' + host.address().port + '/';
  await p.addInitScript(() => {
    if (window === window.top) return;
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Storage off', 'SecurityError');
      },
    });
    const Native = window.AudioContext;
    window.AudioContext = class extends Native {
      constructor(...args) {
        super(...args);
        window.audio = this;
        window.analyser = this.createAnalyser();
      }
      createDynamicsCompressor() {
        const out = super.createDynamicsCompressor();
        out.connect(window.analyser);
        return out;
      }
    };
  });
  await p.goto(source);
  host.close();
  const child = p.frames().find((f) => f.url().startsWith(url));
  assert.ok(child, 'Race must have an actual iframe document');
  await child.locator('#start').waitFor();
  // A selector click may scroll an iframe's parent to its target. Use
  // the actual screen position so scroll checks measure the game alone.
  const hit = await child.locator('#start').boundingBox();
  await p.mouse.click(hit.x + hit.width / 2, hit.y + hit.height / 2);
  await p.keyboard.down('d');
  await p.keyboard.down('Space');
  const nonzero = () => {
    if (!window.analyser) return false;
    const a = new Uint8Array(window.analyser.fftSize);
    window.analyser.getByteTimeDomainData(a);
    return a.some((v) => Math.abs(v - 128) > 2);
  };
  await child.waitForFunction(nonzero, null, { timeout: 12000 });
  await p.keyboard.up('Space');
  await p.waitForTimeout(350);
  await p.keyboard.up('d');
  assert.equal(await p.evaluate(() => window.scrollY), 0);
  await p.keyboard.press('p');
  await child.locator('#resume').waitFor();
  assert.ok(await child.locator('#volatile').isVisible());
  await child.waitForFunction(() => window.audio.state === 'suspended');
  await p.locator('iframe').evaluate((el) => {
    el.width = '390';
    el.height = '700';
  });
  await child.locator('#resume').click();
  await child.waitForFunction(() => window.innerWidth === 390 && window.audio.state === 'running');
  await p.keyboard.press('p');
  await p.locator('button').click();
  await p.waitForFunction(nonzero, null, { timeout: 12000 });
  await p.waitForFunction(() => document.querySelector('track').readyState === 2);
  const stats = await p.evaluate(async () => {
    const video = document.querySelector('video');
    video.pause();
    const seeked = new Promise((resolve) => (video.onseeked = resolve));
    video.currentTime = 22.47;
    await seeked;
    const canvas = document.createElement('canvas');
    canvas.width = 100;
    canvas.height = 60;
    const c = canvas.getContext('2d');
    c.drawImage(video, 0, 0, 100, 60);
    const pixels = c.getImageData(0, 0, 100, 60).data;
    const frames = Array.from(new Set(pixels)).length;
    return [
      frames,
      video.textTracks.length,
      video.textTracks[0].cues.length,
      video.videoWidth,
      video.videoHeight,
    ];
  });
  assert.ok(stats[0] > 120, 'Video frame must contain a decoded image');
  assert.deepEqual(stats.slice(1), [1, 13, 1280, 720]);
  // Check the standalone voice preview through a distinct audio element
  // and analyser. GitHub Pages uses audio/mp3 while local builds use audio/mpeg.
  await p.evaluate((src) => {
    const voice = new Audio();
    voice.crossOrigin = 'anonymous';
    voice.src = src;
    document.body.append(voice);
    const analyser = (window.analyser = window.audio.createAnalyser());
    window.audio.createMediaElementSource(voice).connect(analyser);
    analyser.connect(window.audio.destination);
    document.querySelector('button').onclick = () => voice.play();
  }, url + 'assets/audio/that-jump.mp3');
  await p.locator('button').click();
  await p.waitForFunction(nonzero, null, { timeout: 12000 });
  const duration = await p.locator('audio').evaluate((a) => a.duration);
  assert.ok(Math.abs(duration - 3.5) < 0.1, 'Pip voice preview must play across origins');
  check();
  await p.close();
  console.log(
    '  Separate origin (' +
      movie +
      '): frame focus, storage denied, resize, voice preview, game audio, H.264 seek and 13 cues passed',
  );
}
await withSite(async (browser, name, url) => {
  if (!process.env.EMBED_ONLY) {
    await testHome(browser, name, url, false);
    await testHome(browser, name, url, true);
  }
  for (const film of ['trailer-720.mp4', 'trailer.mp4']) await embedded(browser, name, url, film);
});
