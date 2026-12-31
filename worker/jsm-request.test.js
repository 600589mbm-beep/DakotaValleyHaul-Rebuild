import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import worker from '../telegram-worker.js';
import { domainTakesMail, isPersonalDomain, network, pitchCount, safeFileName, usPhone } from './jsm-request.js';

const SITE = 'https://jsmcommercialservice.com';
const HOUR = 3_600_000;
const PDF = new TextEncoder().encode('%PDF-1.7 test scope of work');

function store() {
  const records = new Map();
  return { records, async get(key) { return records.get(key) ?? null; }, async put(key, value) { records.set(key, value); } };
}

// Nothing here reaches the internet: Telegram and the mail lookup are both stand-ins.
let setups = 0;
function setup(t, options = {}) {
  // A different token each time also keeps one test's visitors apart from the next one's.
  const env = { TELEGRAM_BOT_TOKEN: `mock-token-${setups += 1}`, TELEGRAM_CHAT_ID: '-12345', LEAD_STORE: store() };
  const sent = [];
  const clock = { now: Date.UTC(2027, 0, 5, 15) };
  t.mock.method(Date, 'now', () => clock.now);
  t.mock.method(globalThis, 'setTimeout', (run) => { queueMicrotask(run); return 0; });
  t.mock.method(globalThis, 'fetch', async (url, request) => {
    if (String(url).startsWith('https://cloudflare-dns.com/')) {
      if (options.mailLookup) return options.mailLookup(String(url));
      return Response.json({ Status: 0, Answer: [{ type: 15, data: '10 mail.example.' }] });
    }
    const method = String(url).split('/').pop();
    const body = request.body instanceof FormData ? Object.fromEntries(request.body) : JSON.parse(request.body);
    const answer = options.telegram?.(method, body, sent.length);
    sent.push({ method, body });
    return answer || Response.json({ ok: true, result: { message_id: 700 + sent.length } });
  });
  const start = async (origin = SITE) => worker.fetch(new Request('https://worker.invalid/jsm/start', { headers: origin ? { Origin: origin } : {} }), env);
  // The puzzle, solved here with a different library than the one the Worker checks it with.
  const solve = (ticket, bits) => { for (let answer = 0; ; answer += 1) if (createHash('sha256').update(`${ticket}:${answer}`).digest().readUInt32BE() >>> (32 - bits) === 0) return String(answer); };
  const customer = { form_type: 'cleaning', first_name: 'Dana', last_name: "O'Brien", company: 'Cedar Office Park', email: 'dana@cedaroffices.com', phone: '(651) 447-8036', city_zip: 'Eagan 55122', square_footage: '24,000', frequency: '5 days a week', page: '/quote/' };
  const form = (changes = {}, files = []) => {
    const data = new FormData();
    for (const [key, value] of Object.entries({ ...customer, services_needed: ['Janitorial or office cleaning'], ...changes })) for (const item of [value].flat()) if (item !== undefined) data.append(key, item);
    for (const [name, bytes] of files) data.append('files', new Blob([bytes]), name);
    return data;
  };
  const post = (data, { origin = SITE, ip = '203.0.113.7', path = '/jsm/request', ticket = data.ticket, answer = data.answer } = {}) => worker.fetch(
    new Request(`https://worker.invalid${path}${ticket ? `?ticket=${ticket}&answer=${answer}` : ''}`, { method: 'POST', headers: { ...(origin ? { Origin: origin } : {}), 'CF-Connecting-IP': ip }, body: data }), env);
  // What a real browser does: get a ticket, solve the puzzle while the visitor types, then send.
  const ready = async (changes, files, seconds = 30) => {
    const { ticket, bits } = await (await start()).json();
    clock.now += seconds * 1000;
    return Object.assign(form(changes, files), { ticket, answer: solve(ticket, bits) });
  };
  const send = async (changes, files, where) => { const response = await post(await ready(changes, files), where); return { status: response.status, ...(await response.json()) }; };
  return { env, sent, clock, start, form, post, ready, send };
}

test('A complete request reaches Telegram with its files attached to it', async (t) => {
  const f = setup(t);
  const result = await f.send({ scope: 'Nightly cleaning of two floors.\nSee the RFP.', start_date: '2027-01-11' }, [['Building A RFP (final).pdf', PDF], ['Floor plan.PNG', new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1])]]);
  assert.deepEqual(result, { status: 200, success: true, missing: [] });
  const [lead, ...files] = f.sent;
  assert.equal(lead.method, 'sendMessage');
  assert.equal(lead.body.chat_id, '-12345');
  for (const line of ['🧹 NEW JSM CLEANING REQUEST', 'Cedar Office Park', "Contact: Dana O'Brien", 'Phone: +1-651-447-8036', 'Email: dana@cedaroffices.com', 'Location: Eagan 55122', 'Size: 24,000 sq ft', 'Needs: Janitorial or office cleaning', 'How often: 5 days a week', 'Start date: Monday, January 11, 2027', 'Nightly cleaning of two floors.', 'Files: 2, sent below', 'Sent from: jsmcommercialservice.com/quote/']) assert.ok(lead.body.text.includes(line), line);
  assert.deepEqual(files.map(({ method, body }) => [method, body.document.name]), [['sendDocument', 'Building A RFP (final).pdf'], ['sendDocument', 'Floor plan.png']]);
  assert.equal(JSON.parse(files[0].body.reply_parameters).message_id, 701);
});

test('Scripts that skip the form are turned away and nothing reaches Telegram', async (t) => {
  const f = setup(t);
  assert.equal((await f.start('https://spam.example')).status, 403);
  assert.equal((await f.start(null)).status, 403);
  assert.equal((await f.post(f.form())).status, 409);
  assert.equal((await f.post(await f.ready(), { origin: null })).status, 403);
  assert.equal((await f.post(await f.ready(), { origin: 'https://dakotavalleyjunkremovalservice.com' })).status, 403);
  assert.equal((await f.post(await f.ready({ _gotcha: 'http://spam.example' }))).status, 400);
  const good = await f.ready();
  assert.equal((await f.post(good, { ticket: good.ticket.replace(/.$/, (c) => (c === '0' ? '1' : '0')) })).status, 409, 'forged');
  assert.equal((await f.post(good, { ticket: good.ticket.replace(/\.14\./, '.1.') })).status, 409, 'made easier');
  assert.equal((await f.post(good, { answer: '-1' })).status, 409, 'guessed');
  assert.equal((await f.post(good, { answer: String(Number(good.answer) + 1) })).status, 409, 'wrong answer');
  const stale = await f.ready({}, [], 13 * 3600);
  assert.equal((await (await f.post(stale)).json()).retry, 'ticket');
  assert.equal(f.sent.length, 0);
});

test('A form sent in the first seconds is asked to wait, then goes through', async (t) => {
  const f = setup(t);
  const data = await f.ready({}, [], 1);
  const early = await (await f.post(data)).json();
  assert.equal(early.retry, 'early');
  assert.equal(early.wait, 3000);
  f.clock.now += early.wait;
  assert.equal((await f.post(data)).status, 200);
  assert.equal(f.sent.length, 1);
});

test('The same request sent twice is delivered once', async (t) => {
  const f = setup(t);
  const data = await f.ready();
  const both = await Promise.all([f.post(data), f.post(data)]);
  assert.deepEqual(both.map(({ status }) => status).sort(), [200, 409]);
  assert.equal((await both.find(({ status }) => status === 409).json()).retry, 'busy');
  assert.equal((await f.post(data)).status, 200);
  assert.equal(f.sent.length, 1);
});

test('Stray spaces around the saved Telegram settings do no harm', async (t) => {
  const f = setup(t);
  Object.assign(f.env, { TELEGRAM_BOT_TOKEN: ' mock-spaced \n', TELEGRAM_CHAT_ID: ' -12345\n' });
  assert.equal((await f.send()).status, 200);
  assert.equal(f.sent[0].body.chat_id, '-12345');
});

test('A second request from the same page is never mistaken for a repeat of the first', async (t) => {
  const f = setup(t);
  const first = await f.ready();
  assert.equal((await f.post(first)).status, 200);
  const second = await f.post(f.form({ city_zip: 'Edina 55435' }), { ticket: first.ticket, answer: first.answer });
  assert.equal(second.status, 409);
  assert.equal((await second.json()).retry, 'ticket', 'the page gets a new ticket and sends it again');
  assert.equal((await f.send({ city_zip: 'Edina 55435' })).status, 200);
  assert.ok(f.sent[1].body.text.includes('Location: Edina 55435'));
});

test('Delivery is finished even when the visitor closes the page', async (t) => {
  const f = setup(t);
  const kept = [];
  const data = await f.ready();
  await worker.fetch(new Request(`https://worker.invalid/jsm/request?ticket=${data.ticket}&answer=${data.answer}`, { method: 'POST', headers: { Origin: SITE }, body: data }), f.env, { waitUntil: (work) => kept.push(work) });
  assert.equal(kept.length, 1);
});

test('Only a working company email is accepted', async (t) => {
  for (const domain of ['gmail.com', 'yahoo.com', 'yahoo.co.uk', 'hotmail.com', 'outlook.com', 'live.com', 'aol.com', 'icloud.com', 'me.com', 'comcast.net', 'proton.me', 'mailinator.com', 'example.com']) assert.ok(isPersonalDomain(domain), domain);
  for (const domain of ['simon.com', 'cedaroffices.com', 'isd196.org', 'ci.eagan.mn.us', 'umn.edu', 'contoso.onmicrosoft.com', 'outlookinsurance.com', 'gmailmarketing.com', 'livenation.com']) assert.ok(!isPersonalDomain(domain), domain);
  const f = setup(t, { mailLookup: (url) => {
    if (url.includes('no-such-company')) return Response.json({ Status: 3 });
    if (url.includes('website-only')) return Response.json({ Status: 0 });
    if (url.includes('takes-no-mail')) return Response.json({ Status: 0, Answer: [{ type: 15, data: '0 .' }] });
    if (url.includes('hidden-throwaway')) return Response.json({ Status: 0, Answer: [{ type: 15, data: '10 mail.mailinator.com.' }] });
    if (url.includes('slow')) throw new Error('timed out');
    return Response.json({ Status: 0, Answer: [{ type: 15, data: '10 mx.example.' }] });
  } });
  const personal = await f.send({ email: 'dana@gmail.com' });
  assert.equal(personal.status, 422);
  assert.match(personal.errors.email, /company email/);
  assert.match(personal.errors.email, /447-8036/);
  for (const email of ['dana', 'dana@cedar', 'dana@no-such-company.com', 'dana@website-only.com', 'dana@takes-no-mail.com', 'dana@hidden-throwaway.com', 'a b@cedaroffices.com']) assert.ok((await f.send({ email })).errors.email, email);
  assert.equal(f.sent.length, 0);
  assert.equal(await domainTakesMail('slow.com'), true);
  assert.equal((await f.send({ email: 'Dana@Slow.com' })).status, 200);
});

test('Phone numbers have to be real US numbers', () => {
  for (const [typed, saved] of [['651-447-8036', '+1-651-447-8036'], ['(651) 447-8036', '+1-651-447-8036'], ['+1 651.447.8036', '+1-651-447-8036'], ['16514478036', '+1-651-447-8036'], ['651 447 8036 ext. 20', '+1-651-447-8036 ext. 20'], ['651-447-8036 x204', '+1-651-447-8036 ext. 204']]) assert.equal(usPhone(typed), saved, typed);
  for (const typed of ['', '123', '447-8036', '1234567890', '555-555-5555', '651-555-1234', '2222222222', '911-447-8036', '+44 20 7946 0958', '8 800 555 35 35 1', 'call me 651-447-8036']) assert.equal(usPhone(typed), '', typed);
});

test('Names, size and the other answers are checked with a clear message for each', async (t) => {
  const f = setup(t);
  let n = 0;
  for (const name of ['Al', 'Ng', 'José', 'Mary Ann', 'McDonald', 'DeAngelo-Smith', 'St. John', 'Smith, Jr.', 'Dana M.', 'O’Neill']) assert.equal((await f.send({ last_name: name, email: `name${n += 1}@cedaroffices.com` }, [], { ip: `ip${n}` })).status, 200, name);
  for (const name of ['', 'D', 'QwErTyUiOp', 'Dana1', 'www.spam.example', 'spam.example', '<b>Dana</b>']) assert.ok((await f.send({ last_name: name })).errors.last_name, name);
  for (const [typed, shown] of [['24,000', '24,000'], ['24000 sq ft', '24,000'], ['12k', '12,000'], ['900', '900']]) {
    assert.equal((await f.send({ square_footage: typed, email: `size${shown.length}${typed.length}@cedaroffices.com` }, [], { ip: typed })).status, 200, typed);
    assert.ok(f.sent.at(-1).body.text.includes(`Size: ${shown} sq ft`), typed);
  }
  const empty = await f.send({ first_name: '', last_name: '', company: '', email: '', phone: '', city_zip: '', square_footage: 'big', frequency: '', services_needed: [] });
  assert.deepEqual(Object.keys(empty.errors).sort(), ['city_zip', 'company', 'email', 'first_name', 'frequency', 'last_name', 'phone', 'services_needed', 'square_footage']);
  assert.ok((await f.send({ company: 'Best deals https://spam.example' })).errors.company);
  assert.equal((await f.send({ company: 'Beautiful Savvy Properties LLC' }, [], { ip: 'co' })).status, 200);
});

test('Office files with macros are refused, the same files without them are not', async (t) => {
  const f = setup(t);
  const zip = (tail) => new Uint8Array([0x50, 0x4b, 3, 4, ...new Uint8Array(3000), ...new TextEncoder().encode(tail)]);
  const old = (name) => new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, ...new Uint8Array(508), ...Buffer.from(name, 'utf16le')]);
  for (const [name, bytes] of [['bid.docx', zip('word/vbaProject.bin')], ['rooms.xlsx', zip('xl/vbaProject.bin')], ['bid.doc', old('_VBA_PROJECT')], ['rooms.xls', old('_VBA_PROJECT_CUR')], ['pricing.xlsm', zip('')]]) assert.match((await f.send({}, [[name, bytes]])).errors.files, /macros/, name);
  assert.equal(f.sent.length, 0);
  assert.equal((await f.send({}, [['bid.docx', zip('word/document.xml')], ['bid.doc', old('WordDocument')]])).status, 200);
});

test('Only real documents and photos are passed on', async (t) => {
  const f = setup(t);
  const program = new Uint8Array([0x4d, 0x5a, 0x90, 0]);
  for (const [name, bytes] of [['scope.exe', program], ['scope.pdf', program], ['scope.pdf.exe', PDF], ['scope.docm', new Uint8Array([0x50, 0x4b, 3, 4])], ['scope.html', PDF], ['scope.zip', new Uint8Array([0x50, 0x4b, 3, 4])], ['scope', PDF], ['scope.pdf', new Uint8Array()]]) {
    const result = await f.send({}, [[name, bytes]]);
    assert.equal(result.status, 422, name);
    assert.ok(result.errors.files, name);
  }
  assert.match((await f.send({}, Array.from({ length: 6 }, (_, i) => [`${i}.pdf`, PDF]))).errors.files, /up to 5/);
  const big = new Uint8Array(21 * 1024 * 1024); big.set(PDF);
  assert.match((await f.send({}, [['plans.pdf', big]])).errors.files, /over 20 MB/);
  assert.equal(f.sent.length, 0);
  assert.equal((await f.send({}, [['bid.docx', new Uint8Array([0x50, 0x4b, 3, 4, 5])], ['rooms.csv', new TextEncoder().encode('room,size')], ['old.doc', new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 1])]])).status, 200);
  assert.deepEqual(safeFileName('C:\\files\\Bid <1>\u202e.PDF'), { name: 'Bid 1.pdf', extension: 'pdf' });
  assert.equal(safeFileName('..'), null);
});

test('A sales pitch is refused, and a doubtful one is marked', async (t) => {
  const f = setup(t);
  assert.ok((await f.send({ scope: 'We offer SEO services and quality backlinks to grow your business.' })).errors.scope);
  assert.equal(f.sent.length, 0);
  assert.equal((await f.send({ company: 'Twin Cities SEO', scope: 'Clean our website design studio each night.' })).status, 200);
  assert.match(f.sent[0].body.text, /sales pitch/);
  assert.equal(pitchCount('Nightly janitorial for three floors, restrooms stocked, carpets quarterly. Insurance certificate and references required.'), 0);
});

test('One connection or address can only send a few requests', async (t) => {
  const f = setup(t);
  for (let i = 0; i < 6; i += 1) assert.equal((await f.send({ email: `a${i}@cedaroffices.com` })).status, 200);
  const seventh = await f.send({ email: 'a7@cedaroffices.com' });
  assert.equal(seventh.status, 429);
  assert.match(seventh.error, /several requests/);
  assert.equal(f.sent.length, 6);
  f.clock.now += HOUR;
  assert.equal((await f.send({ email: 'a8@cedaroffices.com' })).status, 200);
  for (let i = 0; i < 12; i += 1) assert.equal((await f.send({ email: 'same@cedaroffices.com' }, [], { ip: `198.51.100.${i}` })).status, 200);
  assert.equal((await f.send({ email: 'same@cedaroffices.com' }, [], { ip: '198.51.100.99' })).status, 429);
  assert.ok(![...f.env.LEAD_STORE.records].flat().some((text) => /203\.0\.113|cedaroffices/.test(text)), 'no IP or email is stored');
  assert.equal(network('2001:db8:1:2:aaaa::1'), network('2001:db8:1:2:bbbb:cccc:dddd:eeee'));
  assert.notEqual(network('2001:db8:1:2::1'), network('2001:db8:1:3::1'));
  assert.equal(network('2001:db8::1'), '2001:db8:0:0');
});

test('A burst in the same moment is held to the same limit', async (t) => {
  const f = setup(t);
  const burst = [];
  for (let i = 0; i < 20; i += 1) burst.push(await f.ready({ email: `burst${i}@cedaroffices.com` }));
  const results = await Promise.all(burst.map((data) => f.post(data)));
  assert.equal(results.filter(({ status }) => status === 200).length, 6);
  assert.equal(results.filter(({ status }) => status === 429).length, 14);
  assert.equal(f.sent.length, 6);
});

test('Requests that Telegram refused do not use up the limit', async (t) => {
  let down = true;
  const f = setup(t, { telegram: () => (down ? new Response('{}', { status: 400 }) : null) });
  for (let i = 0; i < 8; i += 1) assert.equal((await f.send()).status, 502);
  down = false;
  assert.equal((await f.send()).status, 200);
});

test('A customer is never told it worked when Telegram did not take it', async (t) => {
  let down = true;
  const f = setup(t, { telegram: () => (down ? new Response('{}', { status: 500 }) : null) });
  const data = await f.ready();
  const failed = await f.post(data);
  assert.equal(failed.status, 502);
  assert.match((await failed.json()).error, /did not go through/);
  assert.equal(f.sent.length, 2, 'tried twice');
  down = false;
  assert.equal((await f.post(data)).status, 200, 'the same form can be sent again');
});

test('A busy Telegram is tried again, and a lost file is reported to both sides', async (t) => {
  const f = setup(t, { telegram: (method, body, count) => {
    if (count === 0) return Response.json({ ok: false, parameters: { retry_after: 1 } }, { status: 429 });
    if (method === 'sendDocument' && body.document.name === 'lost.pdf') return Response.json({ ok: false }, { status: 400 });
    return null;
  } });
  const result = await f.send({}, [['kept.pdf', PDF], ['lost.pdf', PDF]]);
  assert.deepEqual(result, { status: 200, success: true, missing: ['lost.pdf'] });
  assert.match(f.sent.at(-1).body.text, /could not deliver lost\.pdf/);
});

test('A long scope of work arrives whole', async (t) => {
  const f = setup(t);
  const scope = Array.from({ length: 220 }, (_, i) => `Room ${i}: vacuum and dust`).join('\n').slice(0, 5900);
  assert.equal((await f.send({ scope })).status, 200);
  assert.ok(f.sent.length > 1);
  assert.ok(f.sent.every(({ body }) => body.text.length <= 4096));
  assert.ok(f.sent.map(({ body }) => body.text).join('\n').includes(scope.slice(-400)));
  for (const offset of [0, 1]) {
    const emoji = `${'x'.repeat(offset)}${'🧹'.repeat(2900)}`;
    assert.equal((await f.send({ scope: emoji, email: `emoji${offset}@cedaroffices.com` })).status, 200);
  }
  assert.ok(f.sent.every(({ body }) => body.text.isWellFormed()), 'Telegram refuses text with half an emoji');
});

test('Snow requests carry their own questions', async (t) => {
  const f = setup(t);
  const snow = { form_type: 'snow-removal', square_footage: undefined, facility_type: 'Retail / Shopping center', building_name: 'Cedar Plaza', building_address: '100 Cedar Ave', frequency: 'Seasonal agreement', trigger_depth: '2 inches', parking_capacity: '50–150 spaces', walkthrough_date: '2027-01-08', services_needed: ['Parking lot plowing', 'Salting / de-icing'], page: '/services/snow-removal/' };
  assert.equal((await f.send(snow)).status, 200);
  for (const line of ['❄️ NEW JSM SNOW REQUEST', 'Property: Cedar Plaza', 'Address: 100 Cedar Ave', 'Snow trigger: 2 inches', 'Site walk: Friday, January 8, 2027', 'Contract: Seasonal agreement', 'Needs: Parking lot plowing, Salting / de-icing']) assert.ok(f.sent[0].body.text.includes(line), line);
  assert.deepEqual(Object.keys((await f.send({ ...snow, trigger_depth: '', building_address: '', building_name: '' })).errors).sort(), ['building_address', 'building_name', 'trigger_depth']);
});

test('The old address keeps working until the new form has run for a day, then closes', async (t) => {
  const f = setup(t);
  const old = () => { const data = new FormData(); for (const [key, value] of Object.entries({ name: 'Dana', phone: '651-447-8036', city_zip: 'Eagan', facility_type: 'Office', frequency: 'Nightly' })) data.set(key, value); return f.post(data, { path: '/jsm' }); };
  assert.equal((await old()).status, 303);
  assert.equal((await f.send()).status, 200);
  f.clock.now += 23 * HOUR;
  assert.equal((await old()).status, 303);
  f.clock.now += 2 * HOUR;
  const before = f.sent.length;
  const closed = await old();
  assert.equal(closed.status, 410);
  assert.match(await closed.text(), /447-8036/);
  assert.equal(f.sent.length, before);
});

test('A visitor whose browser cannot run the new form gets the phone number, not silence', async (t) => {
  const f = setup(t);
  const response = await f.post(f.form(), { path: '/jsm' });
  assert.equal(response.status, 410);
  assert.match(await response.text(), /was not sent/);
  assert.equal(f.sent.length, 0);
});
