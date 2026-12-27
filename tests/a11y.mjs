import { withSite } from './browser-kit.mjs';
import { perfect, tape } from './runs.mjs';
import { version } from '../site/play/tape.js';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const script = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const audit = async (p, tag) => {
  await p.evaluate(() => document.fonts.ready);
  const list = await p.evaluate(async () => {
    const results = await window.axe.run(document, {
      rules: { 'label-content-name-mismatch': { enabled: true } },
    });
    return results.violations.map((issue) => ({
      rule: issue.id,
      impact: issue.impact,
      examples: issue.nodes.slice(0, 4).map((node) => [node.target, node.failureSummary]),
    }));
  });
  if (list.length) console.log(tag, JSON.stringify(list));
  return list.length;
};
let issues = 0;
await withSite(async (browser, name, url) => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    const p = await browser.newPage({ viewport, reducedMotion: 'reduce' });
    await p.goto(url);
    await p.addScriptTag({ path: script });
    await p.waitForSelector('.dots button', { state: 'attached' });
    issues += await audit(p, 'home');
    await p.locator('.cta.primary').first().hover();
    issues += await audit(p, 'play hover');
    await p.locator('.tape').click();
    await p.locator('[data-dad="3"]').click();
    issues += await audit(p, 'tape');
    await p.locator('.trailer').first().click();
    issues += await audit(p, 'trailer');
    await p.keyboard.press('Escape');
    await p.goto(url + 'play/');
    await p.addScriptTag({ path: script });
    await p.waitForSelector('#start');
    issues += await audit(p, 'start');
    await p.locator('#learn').click();
    await p.locator('#guide .return').hover();
    issues += await audit(p, 'controls');
    await p.locator('#guide .return').click();
    await p.locator('#prefs').click();
    issues += await audit(p, 'settings');
    await p.locator('#settings .return').click();
    await p.locator('#start').click();
    issues += await audit(p, 'first hop');
    await p.locator('[data-key="1"]').click();
    issues += await audit(p, 'jogging');
    await p.locator('#pause').click();
    issues += await audit(p, 'pause');
    await p.evaluate(
      ({ version, log }) => {
        localStorage.setItem(version + 'best', JSON.stringify({ ticks: 7726, log }));
      },
      { version, log: tape(perfect, 7726) },
    );
    await p.reload();
    await p.addScriptTag({ path: script });
    await p.waitForSelector('#record');
    issues += await audit(p, 'ticket');
    await p.locator('#record').click();
    await p.waitForSelector('#download[href]');
    issues += await audit(p, 'album');
    await p.locator('#flip').click();
    issues += await audit(p, 'finish photo');
    console.log(name, viewport.width + 'px complete');
    await p.close();
  }
});
assert.equal(issues, 0, 'Please review axe findings');
