// Run after the Astro build. GitHub's Ubuntu runner includes Chrome. For local
// runs, set CHROME_PATH to a Chrome or Chromium executable before npm test.
import assert from 'node:assert/strict';
import { resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';

if (!process.env.GITHUB_ACTIONS && !process.env.CHROME_PATH) {
  console.log('Set CHROME_PATH to include the responsive browser checks locally.');
  process.exit(0);
}

const root = resolve('dist');
const origin = 'https://layout.test';
const routes = [
  '/', '/quote/', '/services/', '/pricing/', '/reviews/', '/faq/', '/service-areas/',
  '/cities/eagan/', '/services/mattress-removal/', '/cities/st-paul/mattress-removal/',
  '/quote/eagan/', '/counties/dakota-county/', '/guides/junk-removal-cost-minnesota/', '/about/',
];
const sizes = [
  [320, 568], [360, 800], [390, 844], [430, 932], [568, 320], [844, 390],
  [768, 1024], [881, 960], [921, 720], [981, 760], [1024, 768], [1101, 820],
  [1366, 768], [1440, 900], [1920, 1080],
];
const browser = await chromium.launch(process.env.CHROME_PATH
  ? { executablePath: process.env.CHROME_PATH }
  : { channel: 'chrome' });
try {
  const page = await browser.newPage({ reducedMotion: 'reduce', serviceWorkers: 'block' });
  // Serve the build from disk. Never reach analytics, third parties or the quote worker.
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    const path = resolve(root, '.' + decodeURIComponent(url.pathname), url.pathname.endsWith('/') ? 'index.html' : '');
    if (url.origin !== origin || !path.startsWith(root + sep) || route.request().method() !== 'GET') return route.abort();
    await route.fulfill({ path }).catch(() => route.abort());
  });
  page.setDefaultTimeout(6000);
  const issues = [];
  for (const route of routes) {
    const response = await page.goto(origin + route + '?dv_internal=1');
    assert.ok(response.ok(), route);
    const hasForm = route === '/' || route === '/quote/';
    if (hasForm) await page.locator('[data-calendar-days] button').first().waitFor();
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      const failures = await page.evaluate(() => {
        const errors = [];
        const bounds = selector => document.querySelector(selector)?.getBoundingClientRect();
        const limit = document.documentElement.clientWidth;
        if (document.documentElement.scrollWidth > limit + 1) errors.push('page overflow');
        const logo = bounds('.site-nav .brand');
        const menu = bounds('.site-mobile-menu summary');
        const links = bounds('.site-nav-desktop');
        if (!logo?.width || !(menu?.width || links?.width)) errors.push('missing navigation');
        else if (logo.right > (menu.width ? menu : links).left) errors.push('navigation overlaps logo');
        const elements = document.querySelectorAll('main :is(h1,h2,.button,.dv-btn,.dv-phone,.dv-reviews,.nav-call,.hero-meta,.pricing-card,.service-card-v2,.tg-form,.pickup-month,.tg-form-row input,select,textarea,.site-footer-actions a)');
        for (const el of elements) {
          const box = el.getBoundingClientRect();
          if (!box.width) continue;
          if (box.left < -1 || box.right > limit + 1) errors.push('offscreen ' + (el.className || el.tagName));
        }
        for (const day of document.querySelectorAll('[data-calendar-days] button')) {
          const box = day.getBoundingClientRect();
          if (box.width < 30 || box.height < 44 || day.scrollWidth > day.clientWidth + 1) {
            errors.push('cramped calendar day ' + Math.round(box.width) + 'x' + Math.round(box.height));
            break;
          }
        }
        return [...new Set(errors)];
      });
      if (failures.length) issues.push(route + ' ' + width + 'px: ' + failures.join(', '));
    }
    if (hasForm) {
      await page.setViewportSize({ width: 360, height: 760 });
      await page.locator('.site-mobile-menu summary').click();
      const panel = page.locator('.site-mobile-links');
      await panel.waitFor();
      const rect = await panel.boundingBox();
      assert.ok(rect.x >= 0 && rect.x + rect.width <= 361, route + ' menu fits');
      await page.keyboard.press('Escape');
      await panel.waitFor({ state: 'hidden' });
      await page.locator('[data-month-next]').click();
      await page.locator('[data-calendar-days] button:enabled').first().click();
      assert.ok(await page.locator('#tg-date').inputValue(), route + ' day selection');
      await page.locator('.mobile-cta').waitFor({ state: 'hidden' });
      await page.locator('[data-pickup-clear]').click();
      assert.equal(await page.locator('#tg-date').inputValue(), '');
    }
    console.log('Responsive layout checked ' + route);
  }
  assert.deepEqual(issues, []);
  console.log('Responsive layout passed: ' + routes.length + ' routes at ' + sizes.length + ' sizes, calendar selection and mobile menus.');
} finally {
  await browser.close();
}
