import { withSite, shot, testClock, until, advance, click } from './browser-kit.mjs';
import assert from 'node:assert/strict';
import { perfect, tape } from './runs.mjs';
import { version } from '../site/play/tape.js';

const sizes = [
  [320, 480],
  [480, 320],
  [667, 375],
  [500, 500],
  [1024, 600],
  [862, 414],
  [320, 568],
  [360, 640],
  [375, 667],
  [390, 844],
  [412, 915],
  [568, 320],
  [640, 360],
  [740, 360],
  [844, 390],
  [926, 428],
  [720, 720],
  [768, 1024],
  [820, 1180],
  [1024, 768],
  [1152, 648],
  [1280, 720],
  [1366, 768],
  [1440, 900],
  [1920, 1080],
  [2560, 1080],
];
const overlap = async (p, selectors) => {
  const problem = await p.evaluate((selectors) => {
    const rects = [];
    const issues = [];
    for (const selector of selectors) {
      const el = document.querySelector(selector);
      if (!el || !el.getClientRects().length) continue;
      const { left, right, top, bottom } = el.getBoundingClientRect();
      if (left < -0.5 || top < -0.5 || right > innerWidth + 0.5 || bottom > innerHeight + 0.5)
        issues.push(selector + ' outside viewport');
      for (const r of rects) {
        if (
          Math.min(r.right, right) > Math.max(r.left, left) + 0.5 &&
          Math.min(r.bottom, bottom) > Math.max(r.top, top) + 0.5
        ) {
          issues.push(r.selector + ' overlaps ' + selector);
        }
      }
      rects.push({ selector, left, right, top, bottom });
    }
    return issues;
  }, selectors);
  return problem;
};
const results = [];
await withSite(async (browser, name, url) => {
  const p = await browser.newPage({ reducedMotion: 'reduce' });
  await p.goto(url);
  await p.evaluate(() => document.fonts.ready);
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height });
    const errors = await p.evaluate(() => {
      // The tape on the rotated print overhangs the grid on purpose. Check the
      // entire document plus the actual picture and controls inside the hero.
      const selectors = [
        '.top',
        '#shutter',
        '.hero h1',
        '.actions',
        '.cta',
        '.frame',
        '#guide',
        '.manual',
        '.roster',
        '.listen',
        '.tape',
        '.menu',
        '.pin',
      ];
      const issues = [];
      if (document.documentElement.scrollWidth > innerWidth + 1) issues.push('body');
      for (const s of selectors)
        for (const item of document.querySelectorAll(s)) {
          const { left, right } = item.getBoundingClientRect();
          if (left < -2 || right > innerWidth + 2 || item.scrollWidth > item.clientWidth + 4) issues.push(s);
        }
      return issues;
    });
    if (errors.length) results.push([name, width, height, 'site', errors]);
  }
  await p.addInitScript(testClock, {});
  await p.goto(url + 'play/');
  await until(p, 'title');
  const resize = async (width, height) => {
    await p.setViewportSize({ width, height });
    await p.evaluate(
      ([width, height]) => {
        const horizontal = width === 844 || width === 926,
          portrait = height === 844 || height === 915;
        const root = document.documentElement.style;
        for (const key of ['R', 'L', 'T', 'B']) root.removeProperty('--safe' + key);
        if (horizontal) {
          root.setProperty('--safeR', '47px');
          root.setProperty('--safeL', '47px');
          root.setProperty('--safeB', '21px');
        }
        if (portrait) {
          root.setProperty('--safeT', '54px');
          root.setProperty('--safeB', '34px');
        }
        dispatchEvent(new Event('resize'));
      },
      [width, height],
    );
    await advance(p, 1);
    await p.evaluate(
      () =>
        new Promise((resolve) => {
          const obs = new ResizeObserver(() => {
            obs.disconnect();
            resolve();
          });
          obs.observe(document.documentElement);
        }),
    );
  };
  for (const [width, height] of sizes) {
    await resize(width, height);
    const issues = await overlap(p, ['#start', '#learn', '#home', '.coffee', '#tools', 'h1']);
    if (issues.length) results.push([name, width, height, 'title', issues]);
  }
  await p.evaluate(
    ({ version, log }) => {
      localStorage.setItem(version + 'best', JSON.stringify({ ticks: 7726, log }));
      localStorage.setItem(version + 'saved', JSON.stringify({ ticks: 276, log: [1, 276] }));
    },
    { version, log: tape(perfect, 7726) },
  );
  await p.reload();
  await until(p, 'title');
  for (const [width, height] of sizes) {
    await resize(width, height);
    const issues = await overlap(p, [
      '#start',
      '#learn',
      '#home',
      '.coffee',
      '#tools',
      'h1',
      '#fresh',
      '#record',
    ]);
    if (issues.length) results.push([name, width, height, 'saved', issues]);
    if ([320, 390, 480, 568, 640, 720, 768, 844, 1024, 1152, 1920].includes(width))
      await shot(p, name, 'continue-' + width + '-' + height);
  }
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await until(p, 'title');
  await click(p, '#start');
  await p.keyboard.down('d');
  await advance(p, 130);
  for (const [width, height] of sizes) {
    await resize(width, height);
    const issues = await overlap(p, ['.left', '.right', '#tools', '#caption', '#hint']);
    if (issues.length) results.push([name, width, height, 'race', issues]);
    if ([320, 390, 480, 568, 720, 768, 844, 1024, 1152, 1920].includes(width))
      await shot(p, name, 'layout-' + width + '-' + height);
  }
  await p.keyboard.up('d');
  await p.close();
});
console.log('Checked', sizes.length, 'viewports');
assert.deepEqual(results, []);
