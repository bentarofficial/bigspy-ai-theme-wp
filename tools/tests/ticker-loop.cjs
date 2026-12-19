// Run with node tools/tests/ticker-loop.cjs (BST_CHROME optionally selects a local browser).
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('../lib/env.cjs').playwright();
const theme = path.resolve(__dirname, '../../bigspy-ai-theme-wp');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.BST_CHROME });
  try {
    for (const direction of ['left', 'right']) {
      const page = await browser.newPage({ reducedMotion: 'no-preference' });
      const config = { widths: ['395px', '420px', '85%'], direction, speed: 26, mode: 'loop' };
      const slides = ['A', 'B', 'C'].map(label =>
        `<div class="bs-ticker__slide"><a href="#" class="bs-animate bs-animate--fade-up">${label}</a></div>`
      ).join('');
      // Simulate the original slides still waiting for the scroll observer at clone time.
      await page.setContent(`<body class="bs-animations" style="margin:0">
        <div class="bs-ticker" style="--bs-ticker-gap:30px" data-bs-ticker='${JSON.stringify(config)}'>
          <div class="bs-ticker__track"><div class="bs-ticker__sequence">${slides}</div></div>
        </div></body>`);
      await page.addStyleTag({ path: path.join(theme, 'assets/css/blocks.css') });
      await page.addScriptTag({ path: path.join(theme, 'blocks/ticker/view.js') });
      for (const width of [1920, 390]) {
        await page.setViewportSize({ width, height: 800 });
        await page.waitForFunction(w => document.querySelector('.bs-ticker__track').children.length > 1 &&
          Math.abs(document.querySelector('.bs-ticker__slide').offsetWidth - (w < 768 ? w * .85 : 395)) < 1, width);
        const result = await page.evaluate(() => {
          const [original, ...copies] = document.querySelectorAll('.bs-ticker__sequence');
          const track = original.parentElement;
          const animation = track.getAnimations()[0];
          animation.pause();
          const covered = [0, .5, .99999].every(progress => {
            animation.currentTime = progress * animation.effect.getTiming().duration;
            return original.getBoundingClientRect().left <= .1 &&
              track.lastElementChild.getBoundingClientRect().right >= innerWidth - .1;
          });
          return {
            covered,
            originalUntouched: !original.querySelector('.is-visible'),
            inert: copies.every(copy => copy.inert && copy.getAttribute('aria-hidden') === 'true' &&
              [...copy.querySelectorAll('a')].every(link => link.tabIndex === -1)),
            visible: copies.every(copy => [...copy.querySelectorAll('a')].every(link => getComputedStyle(link).opacity === '1'))
          };
        });
        assert.deepEqual(result, { covered: true, originalUntouched: true, inert: true, visible: true });
      }
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.waitForFunction(() => document.querySelectorAll('.bs-ticker__sequence').length === 1);
      await page.close();
    }
    console.log('Ticker loop OK');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
