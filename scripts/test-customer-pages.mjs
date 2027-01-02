import assert from 'node:assert/strict';
import { readFile, access, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { build } from 'esbuild';

const site = 'https://dakotavalleyjunkremovalservice.com';
const routes = ['/services/', '/pricing/', '/service-areas/', '/reviews/', '/faq/', '/quote/'];
const routeFile = (route) => resolve('dist', `.${route}`, 'index.html');
const titles = new Set();
const sitemap = await readFile('dist/sitemap-0.xml', 'utf8');

for (const route of ['/', '/quote/']) {
  const built = new JSDOM(await readFile(routeFile(route), 'utf8'));
  const doc = built.window.document;
  const form = doc.querySelector('#tg-form');
  assert.equal(form.querySelector('input, select, textarea, button').id, 'tg-photos', route);
  assert.ok(form.querySelector('.tg-form-submit ~ a[data-track="reviews_click"]'), route);
  const logo = doc.querySelector('.brand img');
  assert.equal(logo.getAttribute('src'), '/dakota-valley-logo.svg');
  assert.equal(logo.width / logo.height, 350 / 98);
  if (route === '/') {
    const hero = doc.querySelector('.dv-hero-grid');
    const job = hero.querySelector('figure img');
    assert.match(job.getAttribute('src'), /^\/photos\/jobs\/eagan-snow-thrower-loaded-jan-2027\.webp$/);
    assert.match(job.alt, /Eagan/);
    await access(resolve('dist', '.' + job.getAttribute('src')));
    assert.equal(hero.querySelectorAll('.dv-actions a').length, 2);
    assert.match(hero.querySelector('.dv-actions ~ a[href="#reviews"]').textContent, /Google reviews?/);
    assert.ok(doc.getElementById('reviews'));
    assert.equal(doc.querySelector('.mobile-cta').classList.contains('is-visible'), false);
  } else {
    assert.equal(doc.querySelector('.mobile-cta'), null, 'No floating quote links over the form');
  }
  built.window.close();
}

for (const route of routes) {
  const dom = new JSDOM(await readFile(routeFile(route), 'utf8'), { url: `${site}${route}` });
  const doc = dom.window.document;
  assert.equal(doc.querySelectorAll('h1').length, 1, `${route}: one descriptive main heading`);
  assert.ok(doc.title.length > 15 && !titles.has(doc.title), `${route}: unique descriptive title`);
  titles.add(doc.title);
  assert.ok(doc.querySelector('meta[name="description"]')?.content.length > 60, `${route}: useful meta description`);
  assert.equal(doc.querySelector('link[rel="canonical"]')?.href, `${site}${route}`);
  assert.ok(sitemap.includes(`${site}${route}`), `${route}: included in sitemap`);
  const menu = doc.querySelector('.site-mobile-menu');
  assert.ok(menu?.querySelector('summary')?.textContent.includes('Menu'), `${route}: mobile menu available`);
  for (const destination of routes) assert.ok(menu.querySelector(`a[href="${destination}"]`), `${route}: menu links to ${destination}`);
  for (const link of doc.querySelectorAll('a[href^="/"]')) {
    const url = new URL(link.href, site);
    const file = url.pathname.endsWith('/') ? routeFile(url.pathname) : resolve('dist', `.${url.pathname}`);
    await access(file).catch(() => assert.fail(`${route}: broken internal destination ${url.pathname}`));
  }
  for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) JSON.parse(script.textContent);
  dom.window.close();
}

// Run only locally built site modules. Third-party analytics and real requests
// are never loaded; a failure if any unmocked network request is attempted.
async function interactivePage(route) {
  const dom = new JSDOM(await readFile(routeFile(route), 'utf8'), { url: `${site}${route}`, runScripts: 'outside-only' });
  dom.window.matchMedia = () => ({ matches: false, addEventListener() {} });
  dom.window.fetch = async () => { throw new Error('Unexpected network call in customer-flow test'); };
  for (const script of dom.window.document.querySelectorAll('script[type="module"][src^="/_astro/"]')) {
    const bundled = await build({ entryPoints: [resolve('dist', `.${script.getAttribute('src')}`)], bundle: true, write: false, format: 'iife', platform: 'browser', logLevel: 'silent' });
    dom.window.eval(bundled.outputFiles[0].text);
  }
  return dom;
}

const dom = await interactivePage('/service-areas/');
const { document: doc, Event, KeyboardEvent, MouseEvent } = dom.window;
const input = doc.querySelector('[data-area-search]');
const matches = () => [...doc.querySelectorAll('[data-areas-slug]')].filter((link) => !link.hidden);
function search(value) { input.value = value; input.dispatchEvent(new Event('input', { bubbles: true })); }
search('55124');
assert.deepEqual(matches().map((link) => link.dataset.areasSlug), ['apple-valley']);
assert.match(doc.querySelector('[data-area-status]').textContent, /1 city/);
search('00000');
assert.equal(matches().length, 0);
assert.equal(doc.querySelector('[data-area-empty]').hidden, false);
assert.ok(doc.querySelector('[data-area-empty] a[href="/quote/"]'));
doc.querySelector('[data-area-reset]').click();
assert.equal(input.value, '');
assert.equal(matches().length, 50);
assert.equal(doc.querySelector('[data-area-empty]').hidden, true);
assert.equal(doc.activeElement, input);
search('saint paul');
assert.deepEqual(matches().map((link) => link.dataset.areasSlug), ['south-st-paul', 'st-paul', 'west-st-paul']);
doc.querySelector('[data-area-clear]').click();
assert.equal(matches().length, 50);
const menu = doc.querySelector('.site-mobile-menu');
const summary = menu.querySelector('summary');
summary.click();
assert.equal(menu.open, true);
summary.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
assert.equal(menu.open, false);
assert.equal(doc.activeElement, summary);
summary.click();
doc.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
assert.equal(menu.open, false);
dom.window.close();

// Catch regressions in the shared templates, including all city quote pages.
async function walk(dir) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) files.push(...await walk(path));
    else if (entry.name.endsWith('.html')) files.push(path);
  }
  return files;
}
const textBody = (href) => decodeURIComponent((href.replace(/&#38;|&amp;/g, '&').match(/[?&]body=([^&]*)/) || [])[1] || '');
let textLinks = 0;
const pages = await walk('dist');
for (const path of pages) {
  const html = await readFile(path, 'utf8');
  assert.ok(!/<a\b[^>]*>\s*(?:Book|Use the booking form|Use the quote helper)\s*<\/a>/i.test(html), `${path}: stale quote CTA`);
  assert.doesNotMatch(html, /<a\b[^>]*\bhref="(?:https:\/\/dakotavalleyjunkremovalservice\.com)?\/cities\/[^/"]+\/junk-pickup\/?(?:[?#"])/i, `${path}: internal link to an old city alias`);
  assert.ok(html.includes('site-mobile-menu'), `${path}: shared mobile navigation`);
  // A tapped "Text" button sends the pre-written words as the customer, so they
  // must read like the customer. Only the privacy contact opens a blank text.
  for (const [, href] of html.matchAll(/href="(sms:[^"]*)"/g)) {
    const body = textBody(href);
    if (!body) { assert.ok(path === 'dist/privacy/index.html', `${path}: blank text message`); continue; }
    assert.match(body, /^Hi Dakota Valley! (?:I'd like a quote for|I have a question|Do you pick up)/, `${path}: text message is in the customer's voice`);
    assert.ok(body.length <= 160 && /^[\x20-\x7e]+$/.test(body), `${path}: text message fits one plain SMS (${body.length})`);
    textLinks++;
  }
}
for (const [route, expected] of [
  ['/', "Hi Dakota Valley! I'd like a quote for junk pickup. Here are photos of what needs to go. My city or ZIP: "],
  ['/cities/eagan/', "Hi Dakota Valley! I'd like a quote for junk pickup in Eagan. Here are photos of what needs to go."],
  ['/cities/st-paul/mattress-removal/', "Hi Dakota Valley! I'd like a quote for mattress pickup in St. Paul. Here are photos of what needs to go."],
  ['/services/hoarder-cleanout/', "Hi Dakota Valley! I'd like a quote for a cleanout. Here are photos of what needs to go. My city or ZIP: "],
]) {
  const bodies = new Set([...(await readFile(routeFile(route), 'utf8')).matchAll(/href="(sms:[^"]*)"/g)].map(([, href]) => textBody(href)));
  assert.deepEqual([...bodies], [expected], `${route}: every text button opens the same message`);
}
console.log(`Text buttons passed: ${textLinks} links open a message written as the customer.`);
console.log(`Customer pages passed: ${pages.length} pages, six navigation destinations, SEO metadata/sitemap, ZIP search/reset/empty states, and menu keyboard behavior.`);
