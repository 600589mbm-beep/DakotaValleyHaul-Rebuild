import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { cities, isLocalCity, localCitySlugs } from '../src/data/cities.js';
import { counties, isLocalCounty, localCountySlugs } from '../src/data/counties.js';
import { services, isSpecialtyService } from '../src/data/services.js';
import { businessNode, BUSINESS_ID, SITE } from '../src/data/schemaBusiness.js';
import { photos, homepagePhotos, pickPhotos, describePhoto } from '../src/data/photos.js';

const page = (route) => readFile(`dist${route}index.html`, 'utf8');
function graph(html) {
  return [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
    .flatMap((match) => { const schema = JSON.parse(match[1]); return schema['@graph'] || [schema]; });
}
function checkBusiness(html, route) {
  const nodes = graph(html);
  const businesses = nodes.filter((node) => node['@type'] === 'LocalBusiness');
  assert.equal(businesses.length, 1, `${route}: one complete business entity`);
  assert.deepEqual(businesses[0], businessNode, `${route}: shared business address, coordinates and identity`);
  const service = nodes.find((node) => node['@type'] === 'Service');
  assert.equal(service?.provider?.['@id'], BUSINESS_ID, `${route}: complete provider referenced by stable ID`);
  return nodes;
}
function checkIllustrations(html, route) {
  for (const [tag] of html.matchAll(/<img\b[^>]*>/g)) {
    if (/src="\/illustrations\//.test(tag)) assert.match(tag, /alt="Illustration: /, `${route}: accurate illustration alt text`);
  }
}
const decode = (text) => text.replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const attribute = (tag, name) => decode(tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] || '');
const photoRegistry = new Map(photos.map((photo) => [photo.src, photo]));
const pageSitemap = await readFile('dist/sitemap-0.xml', 'utf8');
const sitemapPages = new Set([...pageSitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]));
const imageSitemap = await readFile('dist/image-sitemap.xml', 'utf8');
const sitemapImages = new Map([...imageSitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, entry]) => [
  decode(entry.match(/<loc>([\s\S]*?)<\/loc>/)?.[1] || ''),
  [...entry.matchAll(/<image:image><image:loc>([\s\S]*?)<\/image:loc><image:title>([\s\S]*?)<\/image:title><\/image:image>/g)]
    .map(([, src, title]) => ({ src: decode(src), title: decode(title) })),
]));
function checkPhotos(html, route, expectedPhotos, includeSitemap = false) {
  const photoTags = [...html.matchAll(/<img\b[^>]*>/g)].map(([tag]) => tag).filter((tag) => photoRegistry.has(attribute(tag, 'src')));
  const renderedSources = photoTags.map((tag) => attribute(tag, 'src'));
  assert.deepEqual(renderedSources, expectedPhotos.map((photo) => photo.src), `${route}: expected job photos are rendered`);
  assert.equal(new Set(renderedSources).size, expectedPhotos.length, `${route}: no duplicate job photos`);
  for (const tag of photoTags) {
    const photo = photoRegistry.get(attribute(tag, 'src'));
    assert.equal(attribute(tag, 'alt'), describePhoto(photo), `${route}: alt text describes the photo without invented city or service provenance`);
    assert.equal(Number(attribute(tag, 'width')), photo.width, `${route}: intrinsic photo width`);
    assert.equal(Number(attribute(tag, 'height')), photo.height, `${route}: intrinsic photo height`);
  }
  if (includeSitemap) assert.deepEqual(sitemapImages.get(`${SITE}${route}`), expectedPhotos.map((photo) => ({ src: `${SITE}${photo.src}`, title: describePhoto(photo) })), `${route}: image sitemap matches rendered photos and factual captions`);
}
function checkSpecialty(html, nodes, route) {
  const title = html.match(/<title>([\s\S]*?)<\/title>/)?.[1] || '';
  const description = html.match(/<meta\b[^>]*name="description"[^>]*content="([^"]*)"/)?.[1] || '';
  assert.doesNotMatch(`${title} ${description}`, /\$85/, `${route}: specialty search metadata does not advertise standard pickup minimum`);
  for (const [tag] of html.matchAll(/<span class="price-floor">[\s\S]*?<\/span>/g)) {
    assert.doesNotMatch(tag, /\$85/, `${route}: specialty price badge does not imply standard pickup pricing`);
  }
  const costFaqs = nodes.find((node) => node['@type'] === 'FAQPage')?.mainEntity.filter((node) => /\bcost\b|\bpric/i.test(node.name)) || [];
  for (const costFaq of costFaqs) assert.doesNotMatch(costFaq.acceptedAnswer.text, /\$85/, `${route}: cost FAQ uses a separate project quote`);
  assert.match(html, /data-specialty-scope/, `${route}: specialty acceptance and scope are visible`);
  assert.match(html, /standard pickup minimum is not a project quote/, `${route}: separate project pricing is explained`);
}

// Pages beyond the pickup area stay online but out of search engines and sitemaps.
function checkReach(html, route, local) {
  assert.match(html, local ? /<meta name="robots" content="index, follow/ : /<meta name="robots" content="noindex, follow"/, `${route}: search visibility matches the pickup area`);
}
let count = 0;
let specialtyCount = 0;
const homepage = await page('/');
assert.match(homepage, /<meta name="google-site-verification" content="V8RS45JjVrTquoTLsjhnrA8MSd-4fm8e2ctcikk_7IM"/);
assert.equal(homepagePhotos.length, 6, 'Homepage has six selected job photos');
assert.match(homepage, /id="job-photos"/, 'Homepage job photos have a direct section link');
assert.match(homepage, /data-authentic-photos/, 'Homepage identifies the real job photo collection');
assert.doesNotMatch(homepage, /data-ba-target|ba-range|real job photos coming soon/i, 'Homepage has no placeholder before/after slider or stale photo promise');
const galleryLinks = [...homepage.matchAll(/<a\b[^>]*class="job-photo-link"[^>]*>[\s\S]*?<\/a>/g)].map(([tag]) => tag);
assert.equal(galleryLinks.length, homepagePhotos.length, 'Homepage renders each selected photo in the gallery');
for (const [i, link] of galleryLinks.entries()) {
  const photo = homepagePhotos[i];
  const tag = link.match(/<img\b[^>]*>/)?.[0] || '';
  assert.equal(attribute(link.match(/^<a\b[^>]*>/)?.[0] || '', 'href'), photo.src, 'Homepage opens the original JPEG');
  const thumb = attribute(tag, 'src');
  assert.match(thumb, new RegExp(`^/_astro/${photo.id}[^/]*\.webp$`), 'Homepage serves a WebP thumbnail of the linked JPEG');
  assert.equal(Number(attribute(tag, 'width')), Math.min(600, photo.width), 'Homepage thumbnail is capped at 600px without enlarging small photos');
  assert.equal(attribute(tag, 'alt'), describePhoto(photo), 'Homepage photo alt remains factual');
  assert.equal(attribute(tag, 'loading'), 'lazy');
  assert.ok(attribute(tag, 'srcset').includes('320w') && attribute(tag, 'sizes'), 'Homepage offers a responsive small preview');
  assert.ok((await readFile(`dist${thumb}`)).length < (await readFile(`dist${photo.src}`)).length, 'Thumbnail is smaller than the JPEG original');
}
assert.deepEqual(sitemapImages.get(SITE + '/'), homepagePhotos.map((photo) => ({ src: SITE + photo.src, title: describePhoto(photo) })), 'Homepage sitemap retains original photo URLs');
for (const route of ['/', '/quote/']) {
  const html = await page(route);
  assert.match(html, /class="skip-to-quote" href="#quote">Skip to quote form/);
  assert.match(html, /id="quote" tabindex="-1"/);
  assert.match(html, /Photos are used solely to calculate your written quote and are not shared publicly\./);
}
assert.match(homepage, /href="#quote">Get a Web Quote/);
assert.match(homepage, /href="#quote">Get a Quote<\/a>/, 'mobile shortcut stays on the in-progress form');
assert.ok(homepage.includes('trustbar-item trustbar-rating'), 'the homepage links to verified customer reviews');
assert.ok(!homepage.includes('aria-hidden="true">★★★★★'), 'no hardcoded perfect aggregate rating');
for (const citySlug of ['eagan', 'apple-valley', 'burnsville', 'inver-grove-heights', 'farmington', 'lakeville', 'edina']) {
  const html = await page(`/cities/${citySlug}/`);
  assert.match(html, /class="skip-to-quote" href="\/quote\/#quote">Skip to quote form/);
  assert.match(html, /id="city-disposal-heading"/, `${citySlug}: has city-specific disposal options`);
}
assert.doesNotMatch(await page('/cities/minneapolis/'), /id="city-disposal-heading"/, 'No invented disposal notes for other cities');
for (const [citySlug, city] of Object.entries(cities)) {
  const route = `/cities/${citySlug}/`;
  const html = await page(route);
  const nodes = checkBusiness(html, route);
  const local = isLocalCity(citySlug);
  checkReach(html, route, local);
  assert.equal(sitemapPages.has(SITE + route), local, `${route}: sitemap lists city pages inside the pickup area only`);
  assert.equal(sitemapImages.has(SITE + route), local, `${route}: image sitemap lists the same city pages`);
  assert.ok(html.includes(`rel="canonical" href="${SITE}${route}"`), `${route}: city must be canonical`);
  assert.equal(nodes.find((node) => node['@type'] === 'Service').areaServed.name, city.name, `${route}: city is the service area`);
  assert.equal(nodes.find((node) => node['@type'] === 'BreadcrumbList').itemListElement[1].item, `${SITE}/service-areas/`);
  assert.match(html, new RegExp(`href="/quote/${citySlug}/"`), `${route}: crawlable city quote preparation link`);
  assert.ok(html.includes(`href="/quote/?city=${encodeURIComponent(city.name)}"`), `${route}: quote CTA opens the prefilled form`);
  assert.match(html, /data-authentic-photos/, `${route}: gallery shows authentic job photos`);
  assert.match(html, /data-photo-provenance/, `${route}: photo collection source is disclosed without assigning a capture location`);
  assert.doesNotMatch(html, /data-illustration-disclosure|Pickup illustrations|Real loads, real curbs\./, `${route}: no stale gallery claims`);
  checkPhotos(html, route, pickPhotos(citySlug, 3), local);
  checkIllustrations(html, route);
  count++;

  const quoteRoute = `/quote/${citySlug}/`;
  const quoteHtml = await page(quoteRoute);
  const quoteNodes = checkBusiness(quoteHtml, quoteRoute);
  checkReach(quoteHtml, quoteRoute, local);
  assert.equal(sitemapPages.has(SITE + quoteRoute), local, `${quoteRoute}: sitemap lists local quote pages only`);
  assert.equal(quoteNodes.find((node) => node['@type'] === 'Service').offers?.price, undefined, `${quoteRoute}: a minimum is not an exact Offer price`);
  assert.ok(quoteHtml.includes(`href="/quote/?city=${encodeURIComponent(city.name)}"`), `${quoteRoute}: direct form destination`);
  assert.match(quoteHtml, /does not reserve an appointment/, `${quoteRoute}: inquiry and confirmed pickup are distinguished`);
  count++;

  for (const serviceSlug of Object.keys(services)) {
    const comboRoute = `/cities/${citySlug}/${serviceSlug}/`;
    const comboHtml = await page(comboRoute);
    const comboNodes = checkBusiness(comboHtml, comboRoute);
    const alias = serviceSlug === 'junk-pickup';
    const destination = SITE + (alias ? route : comboRoute);
    checkReach(comboHtml, comboRoute, local);
    assert.equal(sitemapPages.has(SITE + comboRoute), !alias && local, `${comboRoute}: sitemap must contain only preferred local paths`);
    assert.ok(comboHtml.includes(`rel="canonical" href="${destination}"`), `${comboRoute}: wrong canonical`);
    assert.equal(comboHtml.includes('http-equiv="refresh"'), alias, `${comboRoute}: unexpected redirect behavior`);
    assert.equal(comboHtml.includes('id="dv-tracking-config"'), !alias, `${comboRoute}: track real pages exactly once`);
    if (alias) assert.ok(comboHtml.includes(`content="0;url=${destination}"`), `${comboRoute}: forward directly to city`);
    checkPhotos(comboHtml, comboRoute, pickPhotos(serviceSlug, 1));
    checkIllustrations(comboHtml, comboRoute);
    if (isSpecialtyService(serviceSlug)) { checkSpecialty(comboHtml, comboNodes, comboRoute); specialtyCount++; }
    count++;
  }
}
for (const serviceSlug of Object.keys(services)) {
  const route = `/services/${serviceSlug}/`;
  const html = await page(route);
  const nodes = checkBusiness(html, route);
  checkPhotos(html, route, pickPhotos(serviceSlug, 1), true);
  assert.equal(nodes.find((node) => node['@type'] === 'BreadcrumbList').itemListElement[1].item, `${SITE}/services/`);
  checkIllustrations(html, route);
  if (isSpecialtyService(serviceSlug)) { checkSpecialty(html, nodes, route); specialtyCount++; }
  count++;
}
for (const countySlug of Object.keys(counties)) {
  const route = `/counties/${countySlug}/`;
  const html = await page(route);
  const nodes = checkBusiness(html, route);
  checkReach(html, route, isLocalCounty(countySlug));
  assert.equal(sitemapPages.has(SITE + route), isLocalCounty(countySlug), `${route}: sitemap lists local counties only`);
  assert.equal(nodes.find((node) => node['@type'] === 'BreadcrumbList').itemListElement[1].item, `${SITE}/service-areas/`);
  count++;
}
assert.deepEqual(new Set(localCountySlugs), new Set(Object.keys(counties).filter(isLocalCounty)), 'Every local county is listed');

// Nothing a search engine can index should point customers at a page beyond the pickup area.
const farPages = new Set(Object.keys(cities).filter((slug) => !isLocalCity(slug)).flatMap((slug) => [`/cities/${slug}/`, `/quote/${slug}/`])
  .concat(Object.keys(counties).filter((slug) => !isLocalCounty(slug)).map((slug) => `/counties/${slug}/`)));
let localPages = 0;
for (const entry of await readdir('dist', { recursive: true, withFileTypes: true })) {
  if (!entry.name.endsWith('.html')) continue;
  const path = `${entry.parentPath}/${entry.name}`;
  const html = await readFile(path, 'utf8');
  if (/<meta name="robots" content="noindex/.test(html)) continue;
  localPages++;
  for (const [, href] of html.matchAll(/href="(\/(?:cities|quote|counties)\/[^/"]+\/)/g)) assert.ok(!farPages.has(href), `${path}: links to out-of-area page ${href}`);
}
console.log(`Local focus passed: ${localPages} indexable pages, ${localCitySlugs.length} cities and ${localCountySlugs.length} counties in the pickup area, ${farPages.size} city, quote and county pages beyond it kept out of search.`);
console.log(`SEO templates passed: ${count} pages use the shared business entity, ${Object.keys(cities).length} city quote pages have incoming city links, authentic photo galleries and their sitemap agree, and ${specialtyCount} specialty pages use project pricing.`);

const { southMetroCities, southMetroContent, localJobRecords } = await import('../src/data/southMetroContent.js');
const { guides } = await import('../src/data/allGuides.js');
const serviceAreasHtml = await page('/service-areas/');
for (const slug of southMetroCities) {
  const route = `/cities/${slug}/`;
  const html = await page(route);
  for (const [source, content] of [['homepage', homepage], ['service areas', serviceAreasHtml]]) {
    assert.match(content, new RegExp(`href="${route}"`), `${source} must link to ${route}`);
    assert.match(content, /data-south-metro-links/, `${source} has visible South Metro hub links`);
  }
  assert.match(html, /data-local-pickup-planning/);
  assert.match(html, /Job location not recorded/);
  assert.match(html, /Individual job locations and dates were not supplied/);
  assert.match(html, /data-local-job-records/);
  assert.match(html, /2026 pickup records from/);
  assert.match(html, /actual 2026 business text-message records/);
  for (const job of localJobRecords[slug]) {
    assert.ok(html.includes(job.month), `${route}: dated job record`);
    assert.ok(html.includes(job.title), `${route}: matching job title`);
    assert.ok(html.includes(job.status), `${route}: documented status`);
  }
  assert.ok(html.includes('href="/reviews/"'));
  for (const neighbor of southMetroCities.filter(city => city !== slug)) assert.ok(html.includes(`href="/cities/${neighbor}/"`), `${route}: nearby city link`);
  assert.ok(html.includes('href="/counties/dakota-county/"'));
  for (const scenario of southMetroContent[slug].scenarios) {
    const serviceRoute = `${route}${scenario.service}/`;
    const guideRoute = `/guides/${scenario.guide}/`;
    for (const target of [serviceRoute, guideRoute]) {
      assert.ok(html.includes(`href="${target}"`), `${route}: links to ${target}`);
      assert.ok(sitemapPages.has(SITE + target), target);
    }
    const guideHtml = await page(guideRoute);
    assert.ok(guideHtml.includes(`href="${route}"`), `${guideRoute}: reciprocal link to ${route}`);
    const serviceHtml = await page(`/services/${scenario.service}/`);
    assert.ok(serviceHtml.includes(`href="${serviceRoute}"`), `Service links to ${serviceRoute}`);
  }
}
console.log('South Metro city hubs: crawlable city, service, guide and county links; honest job provenance; reciprocal guide links.');

// City + service pages show only the records filed under that service.
let recordPages = 0;
for (const citySlug of Object.keys(cities)) {
  for (const serviceSlug of Object.keys(services).filter((slug) => slug !== 'junk-pickup')) {
    const route = `/cities/${citySlug}/${serviceSlug}/`;
    const html = await page(route);
    const expected = (localJobRecords[citySlug] || []).filter((job) => job.service === serviceSlug);
    const shown = html.match(/<section[^>]*data-local-job-records[\s\S]*?<\/section>/)?.[0];
    if (!expected.length) { assert.equal(shown, undefined, `${route}: no records for this service`); continue; }
    recordPages++;
    assert.equal(shown.match(/<article/g).length, expected.length, `${route}: record count`);
    for (const job of expected) assert.ok(shown.includes(job.title) && shown.includes(job.status), `${route}: record and its documented status`);
  }
  assert.match(await page(`/cities/${citySlug}/`), /srcset="[^"]+\.webp \d+w/, `${citySlug}: resized job photos`);
}
console.log(`City service records: ${recordPages} pages show their matching dated records.`);
