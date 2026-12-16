import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { attributionDetails, captureAttribution, cleanAttribution, clearPendingLead, markVisitReported, pendingLeadId } from './lead-attribution.js';
import { initLeadTracking, safeEventProps } from './lead-tracking.js';

const page = (query = '') => new JSDOM('<link rel="canonical" href="https://dakotavalleyjunkremovalservice.com/cities/apple-valley/"><span id="dv-tracking-config" data-endpoint="https://worker.invalid"></span>', { url: `https://dakotavalleyjunkremovalservice.com/cities/apple-valley/${query}` });

test('recognized Business Profile tags survive navigation without retaining other query values', (t) => {
  const dom = page('?utm_source=google&utm_medium=organic&utm_campaign=google_business_profile&email=private@example.com&city=Personal');
  t.after(() => dom.window.close());
  const first = captureAttribution(dom.window, 1000);
  dom.window.history.replaceState({}, '', '/quote/?city=Eagan');
  const next = captureAttribution(dom.window, 2000);
  assert.equal(first.session_id, next.session_id);
  assert.equal(next.campaign, 'google_business_profile');
  assert.equal(next.landing_path, '/cities/apple-valley/');
  assert.doesNotMatch(JSON.stringify(next), /email|private|Personal|Eagan|\?/);
  assert.notEqual(captureAttribution(dom.window, 2_000_000).session_id, first.session_id);
});

test('arbitrary UTM values, unsafe paths, and forged identifiers are removed', () => {
  const data = cleanAttribution({ source: 'private@example.com', medium: '5551234567', campaign: 'customer-name', landing_path: '/quote/?name=Private', session_id: 'customer-name' });
  assert.deepEqual(data, { source: 'direct', medium: 'none', campaign: '', landing_path: '/quote/', session_id: '' });
  assert.equal(cleanAttribution({ landing_path: '/name@example.com/' }).landing_path, '/');
  assert.doesNotMatch(attributionDetails(data, 'fake'), /example|555|customer-name/);
});

test('retry lead references are stable until acknowledgement and storage errors do not block them', (t) => {
  const dom = page();
  t.after(() => dom.window.close());
  const first = pendingLeadId(dom.window);
  assert.equal(pendingLeadId(dom.window), first);
  clearPendingLead(dom.window);
  assert.notEqual(pendingLeadId(dom.window), first);
  Object.defineProperty(dom.window, 'sessionStorage', { get() { throw new Error('Blocked'); } });
  assert.doesNotThrow(() => captureAttribution(dom.window));
  assert.equal(pendingLeadId(dom.window), pendingLeadId(dom.window));
});

test('analytics strips contact details, photos, full hrefs and query strings', (t) => {
  assert.deepEqual(safeEventProps({ name: 'Private', phone: '123', address: 'Private', details: 'Private', href: 'sms:123?body=Private', photos: ['Private'], step: 'full', delivery: 'received', target_path: '/quote/?city=Private' }), { step: 'full', delivery: 'received', target_path: '/quote/' });
  const dom = page('?utm_source=google&utm_medium=organic&utm_campaign=google_business_profile&name=Private');
  t.after(() => dom.window.close());
  const requests = [];
  dom.window.fetch = async (...args) => { requests.push(args); return { json: async () => ({ recorded: true }) }; };
  initLeadTracking(dom.window.document);
  dom.window.dvTrack('quote_form_submitted', { step: 'full', phone: '123', name: 'Private' });
  dom.window.dvTrack('job_completed', { step: 'full' });
  assert.equal(requests.length, 1);
  assert.doesNotMatch(requests[0][1].body, /Private|name|\?/);
  assert.deepEqual(dom.window.dataLayer.at(-1), { event: 'dv_quote_form_submitted', step: 'full' });
  assert.doesNotMatch(JSON.stringify(dom.window.dataLayer), /Private|123|job_completed/);
});

function displayPage(query, referrer, path = '/', storage = new Map()) {
  const doc = new EventTarget();
  const view = Object.assign(new EventTarget(), {
    URL, URLSearchParams, crypto, document: doc, CustomEvent,
    location: new URL(path + query, 'https://dakotavalleyjunkremovalservice.com'),
    sessionStorage: {
      getItem(key) { return storage.get(key) ?? null; },
      setItem(key, value) { storage.set(key, value); },
      removeItem(key) { storage.delete(key); },
    },
  });
  const sent = [];
  doc.defaultView = view;
  doc.referrer = referrer;
  doc.getElementById = (key) => key === 'dv-tracking-config' ? { dataset: { endpoint: 'https://worker.invalid' } } : null;
  doc.querySelector = () => ({ href: new URL(path, view.location.origin).href });
  view.fetch = async (_url, request) => {
    assert.equal(request.referrerPolicy, 'no-referrer');
    sent.push(JSON.parse(request.body));
    return { json: async () => ({ recorded: true }) };
  };
  return { doc, view, sent };
}

test('search attribution rejects deceptive domains, paid clicks and referrer details', () => {
  for (const [query, referrer, source, medium] of [
    ['', 'https://www.google.com/search?q=Private', 'google', 'organic'],
    ['', 'https://bing.com/search?q=Private', 'bing', 'organic'],
    ['', 'https://google.com.example.org/', 'other', 'referral'],
    ['', 'https://mail.google.com/', 'other', 'referral'],
    ['?gclid=Private&utm_source=google&utm_medium=organic&utm_campaign=google_business_profile', 'https://google.com/', 'google', 'paid'],
    ['?msclkid=Private', 'https://bing.com/', 'bing', 'paid'],
    ['?utm_medium=CPC&utm_source=google', 'https://www.google.com/', 'google', 'paid'],
    ['?utm_medium=paid_search&utm_source=bing', 'https://www.bing.com/', 'bing', 'paid'],
    ['?utm_medium=email', 'https://google.com/', 'other', 'referral'],
  ]) {
    const { view } = displayPage(query, referrer);
    const record = captureAttribution(view);
    assert.equal(record.source, source);
    assert.equal(record.medium, medium);
    assert.equal(record.campaign, '');
    assert.doesNotMatch(JSON.stringify(record), /Private|gclid|msclkid|https:/i);
  }
});

test('a different recognized entry starts a session while internal navigation preserves it', () => {
  const storage = new Map();
  const google = 'https://www.google.com/search?q=Private';
  const profile = '?utm_source=google&utm_medium=organic&utm_campaign=google_business_profile';
  const direct = displayPage('', '', '/', storage);
  let prior = captureAttribution(direct.view);
  for (const [query, referrer, source, medium, campaign] of [
    ['', google, 'google', 'organic', ''],
    [profile, google, 'google', 'organic', 'google_business_profile'],
    ['', google, 'google', 'organic', ''],
    ['?gclid=Private', google, 'google', 'paid', ''],
    ['?msclkid=Private', '', 'bing', 'paid', ''],
    ['?utm_medium=organic&utm_source=bing', '', 'bing', 'organic', ''],
    ['', google, 'google', 'organic', ''],
  ]) {
    const entry = displayPage(query, referrer, '/cities/eagan/', storage);
    const record = captureAttribution(entry.view);
    assert.notEqual(record.session_id, prior.session_id);
    assert.deepEqual([record.source, record.medium, record.campaign], [source, medium, campaign]);
    assert.equal(record.landing_path, '/cities/eagan/');
    assert.equal(record.reported, false);
    markVisitReported(entry.view);
    const next = displayPage('', entry.view.location.href, '/quote/', storage);
    prior = captureAttribution(next.view);
    assert.equal(prior.session_id, record.session_id);
    assert.equal(prior.landing_path, record.landing_path);
    assert.equal(prior.reported, true);
  }
});

test('redirect attribution survives repeated captures and a restored page cannot replay a stale referrer', () => {
  const storage = new Map();
  const original = displayPage('', 'https://www.google.com/', '/', storage);
  const initial = captureAttribution(original.view, 1000);
  const path = '/cities/apple-valley/';
  storage.set('dv_city_entry', JSON.stringify({ engine: 'bing', path, at: Date.now() }));
  markVisitReported(original.view);
  const redirect = displayPage('', 'https://www.google.com/', path, storage);
  const landed = captureAttribution(redirect.view, 2000);
  assert.equal(storage.has('dv_city_entry'), false);
  assert.equal(landed.source, 'bing');
  assert.notEqual(landed.session_id, initial.session_id);
  const repeated = captureAttribution(redirect.view, 3000);
  assert.equal(repeated.session_id, landed.session_id);
  assert.equal(repeated.source, 'bing');
  const ad = displayPage('?gclid=Private', '', '/pricing/', storage);
  const paid = captureAttribution(ad.view, 4000);
  markVisitReported(redirect.view);
  const restored = captureAttribution(original.view, 5000);
  assert.equal(restored.session_id, paid.session_id);
  assert.equal(restored.reported, false);
  assert.equal(restored.medium, 'paid');
  assert.equal(restored.landing_path, '/pricing/');
  const expired = captureAttribution(original.view, 2_000_000);
  assert.notEqual(expired.session_id, restored.session_id);
  assert.equal(expired.source, 'direct');
});

test('each displayed document sends one view, keeping acquisition and page paths distinct across a tab', async () => {
  const storage = new Map();
  const first = displayPage('?name=Private', 'https://www.google.com/', '/cities/eagan/', storage);
  initLeadTracking(first.doc);
  initLeadTracking(first.doc);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(first.sent.length, 1);
  assert.equal(first.sent[0].event, 'visit');
  const next = displayPage('?phone=Private', first.view.location.href, '/quote/', storage);
  initLeadTracking(next.doc);
  next.view.dispatchEvent(new Event('pageshow'));
  assert.equal(next.sent.length, 1);
  assert.equal(next.sent[0].event, 'pageview');
  assert.equal(next.sent[0].medium, 'organic');
  assert.equal(next.sent[0].session_id, first.sent[0].session_id);
  assert.notEqual(next.sent[0].view_id, first.sent[0].view_id);
  assert.equal(next.sent[0].landing_path, '/cities/eagan/');
  assert.equal(next.sent[0].page_path, '/quote/');
  next.view.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
  assert.equal(next.sent.length, 2);
  assert.notEqual(next.sent[0].view_id, next.sent[1].view_id);
  assert.doesNotMatch(JSON.stringify([first.sent, next.sent]), /Private|\?|https:/i);
  const ad = displayPage('?gclid=Private', 'https://google.com/', '/', storage);
  initLeadTracking(ad.doc);
  assert.equal(ad.sent[0].medium, 'paid');
  assert.notEqual(ad.sent[0].session_id, first.sent[0].session_id);
});

test('a test tab can opt out of first-party views, and prerendered pages wait for display', () => {
  const storage = new Map();
  for (const query of ['?dv_internal=1', '', '?dv_internal=0']) {
    const { doc, sent } = displayPage(query, '', '/', storage);
    initLeadTracking(doc);
    assert.equal(sent.length, query === '?dv_internal=0' ? 1 : 0);
  }
  const { doc, sent } = displayPage('', '');
  doc.prerendering = true;
  initLeadTracking(doc);
  assert.equal(sent.length, 0);
  doc.dispatchEvent(new Event('prerenderingchange'));
  assert.equal(sent.length, 1);
});

test('only a recent matching city redirect can carry search attribution and paid traffic still wins', (t) => {
  for (const [path, age, query, expected] of [
    ['/cities/apple-valley/', 1000, '', 'organic'],
    ['/cities/eagan/', 1000, '', 'none'],
    ['/cities/apple-valley/', 65000, '', 'none'],
    ['/cities/apple-valley/', 1000, '?gclid=example', 'paid'],
  ]) {
    const dom = page(query);
    t.after(() => dom.window.close());
    dom.window.sessionStorage.setItem('dv_city_entry', JSON.stringify({ engine: 'google', path, at: Date.now() - age }));
    assert.equal(captureAttribution(dom.window).medium, expected);
    assert.equal(dom.window.sessionStorage.getItem('dv_city_entry'), null);
  }
});
