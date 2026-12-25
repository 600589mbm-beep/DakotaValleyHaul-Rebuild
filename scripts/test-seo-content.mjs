import assert from 'node:assert/strict';
import test from 'node:test';
import { cities } from '../src/data/cities.js';
import { services, SPECIALTY_SERVICE_SLUGS } from '../src/data/services.js';
import { comboMeta, comboLocalNotes, comboIntro, comboFaqs, quoteContent, serviceAngles } from '../src/data/comboContent.js';

const cityEntries = Object.entries(cities);
const serviceEntries = Object.entries(services);

test('city, service, combination and quote metadata remains distinct and readable', () => {
  const rows = serviceEntries.map(([slug, service]) => ({
    path: `/services/${slug}/`, title: service.metaTitle, description: service.metaDescription,
  }));
  for (const [citySlug, city] of cityEntries) {
    rows.push({ path: `/cities/${citySlug}/`, title: city.metaTitle, description: city.metaDescription });
    rows.push({ path: `/quote/${citySlug}/`, ...quoteContent(city, citySlug) });
    for (const [serviceSlug, service] of serviceEntries) {
      rows.push({ path: `/cities/${citySlug}/${serviceSlug}/`, ...comboMeta(city, service, citySlug, serviceSlug) });
    }
  }
  assert.equal(new Set(rows.map((row) => row.title)).size, rows.length, 'Titles must be unique.');
  assert.equal(new Set(rows.map((row) => row.description)).size, rows.length, 'Descriptions must be unique.');
  for (const row of rows) {
    assert.ok(row.title && row.description, `${row.path}: metadata is required`);
    assert.doesNotMatch(`${row.title} ${row.description}`, /Dakota Valley Haul|\. an \$85|undefined/i, row.path);
    // Editorial budgets for this site, not search-engine eligibility limits.
    assert.ok(row.title.length <= 70, `${row.path}: title needs editing (${row.title.length})`);
    assert.ok(row.description.length <= 170, `${row.path}: description needs editing (${row.description.length})`);
  }
});

test('all specialty projects and rentals require their own written quote', () => {
  assert.deepEqual(new Set(SPECIALTY_SERVICE_SLUGS), new Set([
    'hot-tub-removal', 'fence-removal', 'shed-removal', 'demolition', 'dumpster-rental',
  ]));
  for (const [citySlug, city] of cityEntries) {
    for (const slug of SPECIALTY_SERVICE_SLUGS) {
      const service = services[slug];
      const intro = comboIntro(city, service, citySlug, slug);
      const faqs = comboFaqs(city, service, citySlug, slug);
      const metadata = comboMeta(city, service, citySlug, slug);
      assert.doesNotMatch(JSON.stringify({ intro, faqs, metadata }), /\$\s*85\b/, `${citySlug}/${slug}: pickup minimum is not a project price`);
      assert.match(intro, /writ(?:ten|ing)/i, `${citySlug}/${slug}: requires written project terms`);
      assert.match(intro, /approv/i, `${citySlug}/${slug}: approval must precede confirmation`);
    }
  }
});

test('cleanout and appliance answers agree with staged pickup requirements', () => {
  for (const [, city] of cityEntries) {
    for (const slug of ['hoarder-cleanout', 'estate-cleanout']) {
      const faqs = serviceAngles[slug].faqs.map((getFaq) => getFaq(city));
      for (const { a } of faqs) {
        assert.match(a, /stag/i, `${city.name}/${slug}: safe staging must be explained`);
        assert.doesNotMatch(a, /quoted on-site|crew sorts donations|selective room-by-room cleanouts|tax receipts|prepped around/i);
      }
    }
    const appliance = serviceAngles['appliance-recycling'].faqs[1](city).a;
    assert.match(appliance, /disconnected by a qualified person/i);
    assert.doesNotMatch(appliance, /do not need to .*prep/i);
    const garage = serviceAngles['garage-cleanout'].faqs[1](city).a;
    assert.match(garage, /^Yes\./);
    assert.doesNotMatch(garage, /just point|stage what you can/i);
  }
});

test('rental loading and route availability avoid unsupported promises', () => {
  for (const [slug, city] of cityEntries) {
    const quote = quoteContent(city, slug);
    assert.doesNotMatch(quote.routeCopy, /crews loop .* daily|most working days|routing is already done|regular .* loop|floor holds/i, slug);
    assert.match(quote.heroCopy, /does not reserve an appointment/i, slug);
    const rental = comboIntro(city, services['dumpster-rental'], slug, 'dumpster-rental');
    assert.match(rental, /DIY loading/);
    assert.match(rental, /load limits/);
    assert.match(rental, /does not reserve a container/);
  }
  assert.ok(!cities.eagan.neighborhoods.includes('Denmark Township'));
  assert.match(cities.faribault.intro, /Shattuck-St\. Mary's School/);
});

test('city guidance stays specific to the service and city beyond the city name', () => {
  const notes = new Set();
  for (const [citySlug, city] of cityEntries) {
    for (const [serviceSlug, service] of serviceEntries) {
      const copy = comboLocalNotes(city, service, citySlug, serviceSlug);
      assert.doesNotMatch(copy, /undefined|null|Pickup is by appointment after you approve/i);
      const key = copy.replaceAll(city.name, '').replaceAll(city.county, '').trim();
      assert.ok(!notes.has(key), `Repeated guidance for ${citySlug}/${serviceSlug}`);
      notes.add(key);
    }
  }
  assert.equal(notes.size, cityEntries.length * serviceEntries.length);
});

test('South Metro links resolve and anonymized local records are restricted to 2026', async () => {
  const { southMetroCities, southMetroContent, citiesForGuide, localJobRecords } = await import('../src/data/southMetroContent.js');
  const { guides } = await import('../src/data/allGuides.js');
  const { cityDisposal } = await import('../src/data/cityDisposal.js');
  assert.deepEqual(southMetroCities, ['eagan', 'apple-valley', 'burnsville', 'inver-grove-heights', 'farmington', 'lakeville']);
  for (const slug of southMetroCities) {
    const local = southMetroContent[slug];
    assert.ok(cities[slug] && cityDisposal[slug], slug);
    assert.equal(new Set(local.services).size, 6);
    for (const service of local.services) assert.ok(services[service] && service !== 'junk-pickup', service);
    for (const scenario of local.scenarios) {
      assert.ok(services[scenario.service], scenario.service);
      assert.ok(guides[scenario.guide], scenario.guide);
      assert.ok(citiesForGuide(scenario.guide).includes(slug));
    }
  }
  assert.ok(localJobRecords.eagan.length >= 5);
  assert.ok(localJobRecords['apple-valley'].length >= 5);
  assert.ok(localJobRecords.burnsville.length >= 3);
  assert.ok(localJobRecords['inver-grove-heights'].length >= 1);
  assert.ok(localJobRecords.farmington.length >= 2);
  assert.ok(localJobRecords.lakeville.length >= 3);
  for (const city of southMetroCities) {
    assert.ok(localJobRecords[city]?.length, city);
    assert.equal(new Set(localJobRecords[city].map(job => `${job.month}: ${job.title}`)).size, localJobRecords[city].length, 'Unique job records');
    for (const job of localJobRecords[city]) {
      assert.match(job.month, /^(January|February|March|April|May|June|July|August|September|October|November|December) 2026$/);
      assert.ok(services[job.service], job.service);
      assert.match(job.status, /documented$/);
      if (/booking|dispatch/i.test(job.status)) assert.match(job.summary, /Completion is not recorded\./, 'Do not present a booking or dispatch as completed');
      assert.doesNotMatch(JSON.stringify(job), /\$\d|https?:|\b\d{3}[- ]\d{3}[- ]\d{4}\b/i, 'No individual pricing, private source URLs or phone numbers');
    }
  }
});
