import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../telegram-worker.js';
import { leadReport, saveLead } from './lead-tracking.js';
import { MAX_PHOTO_BYTES, MAX_QUOTE_BYTES, quotePhotoFormat, readQuoteForm } from './quote-upload.js';
import { centralNow, dateObject } from '../src/lib/pickup-schedule.js';

const ID = '11111111-1111-4111-8111-111111111111';
const SESSION = '22222222-2222-4222-8222-222222222222';
const origin = 'https://dakotavalleyjunkremovalservice.com';

function store() {
  const records = new Map();
  return {
    records,
    async get(key, type) { const value = records.get(key)?.value; return value === undefined ? null : type === 'json' ? JSON.parse(value) : value; },
    async put(key, value, options = {}) { records.set(key, { value, metadata: options.metadata }); },
    async list({ prefix }) { return { keys: [...records].filter(([key]) => key.startsWith(prefix)).map(([name, value]) => ({ name, metadata: value.metadata })), list_complete: true }; },
  };
}

function fixture(t, options = {}) {
  const env = { TELEGRAM_BOT_TOKEN: 'mock-token', TELEGRAM_CHAT_ID: '-12345', TELEGRAM_WEBHOOK_SECRET: 'mock-secret', LEAD_STORE: store() };
  const calls = [];
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async (url, request) => {
    calls.push({ url, body: request.body });
    const fileRequest = /sendPhoto|sendDocument/.test(url);
    if (/sendMessage$/.test(url) && options.pauseLead && calls.length === 1) await options.pauseLead();
    if (fileRequest && options.photoNetworkError) throw new Error('Mock photo network error');
    const ok = !(fileRequest && options.photoError) && !options.messageError && !(options.editError && /editMessageText$/.test(url));
    return new Response(JSON.stringify({ ok, result: { message_id: 55 } }), { status: 200 });
  };
  t.after(() => { globalThis.fetch = previousFetch; });
  const quote = (schedule = {}, photo = new Blob([new Uint8Array([0xff,0xd8,0xff,0xe0,0,2,0xff,0xd9])], { type: 'image/jpeg' })) => {
    const form = new FormData();
    for (const [key, value] of Object.entries({ name: 'Private Test Person', phone: '(952) 555-0123', address: '123 Private Street', city: 'Eagan', details: 'Private sofa details', leadId: ID, attribution: JSON.stringify({ source: 'google', medium: 'organic', campaign: 'google_business_profile', session_id: SESSION, landing_path: '/cities/eagan/?secret=Private' }) })) form.set(key, value);
    form.set('photos', photo, 'private-test.jpg');
    for (const [key, value] of Object.entries(schedule)) form.set(key, value);
    return new Request('https://worker.invalid/', { method: 'POST', headers: { Origin: origin }, body: form });
  };
  const webhook = (data, secret = 'mock-secret') => new Request('https://worker.invalid/telegram-webhook', { method: 'POST', headers: { 'content-type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': secret }, body: JSON.stringify(data) });
  return { env, calls, quote, webhook };
}

test('Worker rejects unavailable calendar choices before sending a lead, including native forms', async t => {
  const f = fixture(t);
  const tomorrow = dateObject(centralNow().date);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const date = tomorrow.toISOString().slice(0, 10);
  for (const schedule of [
    { date, pickupTime: '07:00' },
    { date, pickupTime: '21:00' },
    { date, pickupTime: '' },
    { date, pickupScheduleVersion: '1' },
    { date: '2000-12-25', pickupTime: 'evening' },
    { date: '2000-12-24', preferredWindow: 'evening' },
    { date: '2099-02-30', pickupTime: '18:00' },
  ]) {
    const response = await worker.fetch(f.quote(schedule),f.env);
    assert.equal(response.status,400); assert.equal((await response.json()).success,false);
  }
  assert.equal(f.calls.length,0);
  const response = await worker.fetch(f.quote({date:'2099-12-25',pickupTime:'18:00',preferredWindow:'forged'}),f.env);
  assert.equal(response.status,200);
  assert.match(JSON.parse(f.calls[0].body).text,/Evening Central \(pending route confirmation\)/);
  assert.doesNotMatch(JSON.parse(f.calls[0].body).text,/forged/);
});

test('Worker accepts an early afternoon request next Monday', async t => {
  const f = fixture(t);
  const monday = dateObject(centralNow().date);
  do { monday.setUTCDate(monday.getUTCDate() + 1); } while (monday.getUTCDay() !== 1);
  const response = await worker.fetch(f.quote({date: monday.toISOString().slice(0, 10), pickupTime: '13:00'}), f.env);
  assert.equal(response.status, 200);
  assert.match(JSON.parse(f.calls[0].body).text, /1 PM–2 PM Central/);
});

test('Worker accepts weekday and morning preferences beyond the structured window',async t => {
  const f = fixture(t);
  const response = await worker.fetch(f.quote({date:'2099-10-08',pickupTime:'morning'}),f.env);
  assert.equal(response.status,200);
  assert.match(JSON.parse(f.calls[0].body).text,/Morning Central \(pending route confirmation\)/);
});

test('acknowledged quote stores no customer information and sequential retries do not send duplicate leads', async (t) => {
  const f = fixture(t);
  const result = await (await worker.fetch(f.quote(), f.env)).json();
  assert.equal(result.success, true);
  assert.equal(result.received, true);
  const lead = await f.env.LEAD_STORE.get(`lead:${ID}`, 'json');
  assert.equal(lead.status, 'received');
  assert.equal(lead.delivery, 'received');
  assert.equal(lead.attribution.campaign, 'google_business_profile');
  assert.doesNotMatch(JSON.stringify([...f.env.LEAD_STORE.records]), /Private|555|private-test|\?/);
  const sent = JSON.parse(f.calls[0].body);
  assert.match(sent.text, /Quote Request/);
  assert.equal(sent.reply_markup, undefined);
  assert.equal(JSON.parse(f.calls.find((call) => /editMessageReplyMarkup/.test(call.url)).body).reply_markup.inline_keyboard[2][0].callback_data, `dv:completed:${ID}`);
  const sentCount = f.calls.length;
  const retry = await (await worker.fetch(f.quote(), f.env)).json();
  assert.equal(retry.duplicate, true);
  assert.equal(f.calls.length, sentCount);
});

test('partial delivery is acknowledged when photo APIs reject or the network fails, and does not resubmit details', async (t) => {
  const f = fixture(t, { photoNetworkError: true });
  const response = await worker.fetch(f.quote(), f.env);
  const data = await response.json();
  assert.equal(response.status, 502);
  assert.equal(data.received, true);
  assert.equal(data.success, false);
  assert.equal((await f.env.LEAD_STORE.get(`lead:${ID}`, 'json')).delivery, 'partial');
  const edit = JSON.parse(f.calls.find(call => /editMessageText/.test(call.url)).body);
  assert.equal(edit.message_id, 55);
  assert.match(edit.text, /Photos incomplete:.*1 of 1 photos failed to arrive/);
  assert.match(edit.text, /Manually text the customer/);
  assert.ok(edit.reply_markup?.inline_keyboard);
  const sentCount = f.calls.length;
  assert.equal((await (await worker.fetch(f.quote(), f.env)).json()).received, true);
  assert.equal(f.calls.length, sentCount);
});

test('HTTP 200 alone does not acknowledge a rejected Telegram message or count a lead', async (t) => {
  const f = fixture(t, { messageError: true });
  const response = await worker.fetch(f.quote(), f.env);
  assert.equal(response.status, 502);
  assert.equal((await response.json()).received, false);
  assert.equal(f.env.LEAD_STORE.records.size, 0);
});

test('quotes remain available with missing or failing reporting storage', async (t) => {
  const f = fixture(t);
  delete f.env.LEAD_STORE;
  assert.equal((await (await worker.fetch(f.quote(), f.env)).json()).success, true);
  assert.equal(JSON.parse(f.calls[0].body).reply_markup, undefined);
  f.env.LEAD_STORE = { async get() { throw new Error('Storage unavailable'); }, async put() { throw new Error('Storage unavailable'); } };
  assert.equal((await (await worker.fetch(f.quote(), f.env)).json()).success, true);
});

test('only authenticated callbacks from the configured chat and original message can mark jobs complete', async (t) => {
  const f = fixture(t);
  await worker.fetch(f.quote(), f.env);
  const update = { callback_query: { id: 'callback-1', data: `dv:completed:${ID}`, message: { message_id: 55, chat: { id: -12345 } } } };
  assert.equal((await worker.fetch(f.webhook(update, 'wrong'), f.env)).status, 401);
  await worker.fetch(f.webhook({ callback_query: { ...update.callback_query, message: { message_id: 55, chat: { id: 999 } } } }), f.env);
  assert.equal((await f.env.LEAD_STORE.get(`lead:${ID}`, 'json')).status, 'received');
  await worker.fetch(f.webhook({ callback_query: { ...update.callback_query, message: { message_id: 99, chat: { id: -12345 } } } }), f.env);
  assert.equal((await f.env.LEAD_STORE.get(`lead:${ID}`, 'json')).status, 'received');
  assert.equal((await worker.fetch(f.webhook(update), f.env)).status, 200);
  assert.equal((await f.env.LEAD_STORE.get(`lead:${ID}`, 'json')).status, 'completed');
  await worker.fetch(f.webhook(update), f.env);
  const reminders = f.calls.filter(call => /sendMessage$/.test(call.url)).map(call => JSON.parse(call.body)).filter(body => /Google review/.test(body.text));
  assert.equal(reminders.length, 1, 'one crew reminder per completed job, even when Telegram repeats the tap');
  assert.equal(reminders[0].chat_id, '-12345');
  assert.equal(reminders[0].reply_to_message_id, 55);
  assert.doesNotMatch(reminders[0].text, /Private|555/);
  const report = await leadReport(f.env, new Date().toISOString().slice(0, 7));
  assert.match(report, /Job completed: 1 \(1 from Business Profile\)/);
  assert.match(report, /Quote requests received: 1/);
  assert.doesNotMatch(report, /Private|555/);
});

test('public events only record anonymous visits; reports are restricted to the Telegram chat', async (t) => {
  const f = fixture(t);
  const event = (event = 'visit') => new Request('https://worker.invalid/events', { method: 'POST', headers: { Origin: origin, 'content-type': 'application/json' }, body: JSON.stringify({ event, source: 'google', medium: 'organic', campaign: 'google_business_profile', session_id: SESSION, details: 'Private' }) });
  assert.equal((await worker.fetch(event('completed'), f.env)).status, 400);
  assert.equal((await (await worker.fetch(event(), f.env)).json()).recorded, true);
  assert.equal((await (await worker.fetch(event(), f.env)).json()).recorded, true);
  assert.equal([...f.env.LEAD_STORE.records.keys()].filter((key) => key.startsWith('visit:')).length, 1);
  assert.doesNotMatch(JSON.stringify([...f.env.LEAD_STORE.records]), /Private/);
  const before = f.calls.length;
  await worker.fetch(f.webhook({ message: { chat: { id: 999 }, text: '/leadreport' } }), f.env);
  assert.equal(f.calls.length, before);
  await worker.fetch(f.webhook({ message: { chat: { id: -12345 }, text: '/leadreport' } }), f.env);
  assert.match(JSON.parse(f.calls.at(-1).body).text, /Tagged Google Business Profile sessions: 1/);
});

test('KV rate-limited writes retry before acknowledging a saved crew status', async (t) => {
  const f = fixture(t);
  await worker.fetch(f.quote(), f.env);
  const lead = await f.env.LEAD_STORE.get(`lead:${ID}`, 'json');
  const original = f.env.LEAD_STORE.put;
  let attempts = 0;
  f.env.LEAD_STORE.put = async (...args) => {
    attempts += 1;
    if (attempts === 1) throw new Error('KV PUT failed: 429 Too Many Requests');
    return original(...args);
  };
  lead.status = 'completed';
  assert.equal(await saveLead(f.env, lead), true);
  assert.equal((await f.env.LEAD_STORE.get(`lead:${ID}`, 'json')).status, 'completed');
  assert.equal(attempts, 3);
});

test('a replayed callback repairs a failed keyboard edit without rewriting status, and accepts an unchanged keyboard', async (t) => {
  const f = fixture(t);
  await worker.fetch(f.quote(), f.env);
  const normalFetch = globalThis.fetch;
  const editedKeyboards = [];
  globalThis.fetch = async (url, request) => {
    if (/editMessageReplyMarkup/.test(url)) {
      editedKeyboards.push(JSON.parse(request.body).reply_markup);
      if (editedKeyboards.length === 1) return new Response(JSON.stringify({ ok: false, error_code: 500, description: 'Temporary failure' }), { status: 500 });
      if (editedKeyboards.length === 3) return new Response(JSON.stringify({ ok: false, error_code: 400, description: 'Bad Request: message is not modified' }), { status: 400 });
    }
    return normalFetch(url, request);
  };
  const originalPut = f.env.LEAD_STORE.put;
  let writes = 0;
  f.env.LEAD_STORE.put = async (...args) => { writes += 1; return originalPut(...args); };
  const update = { callback_query: { id: 'retry-callback', data: `dv:completed:${ID}`, message: { message_id: 55, chat: { id: -12345 } } } };

  assert.equal((await worker.fetch(f.webhook(update), f.env)).status, 503);
  assert.equal((await f.env.LEAD_STORE.get(`lead:${ID}`, 'json')).status, 'completed');
  assert.equal(writes, 2);
  assert.equal((await worker.fetch(f.webhook(update), f.env)).status, 200);
  assert.equal(editedKeyboards.length, 2);
  assert.equal(editedKeyboards[1].inline_keyboard[0][0].text, 'Status: Job completed');
  assert.equal(writes, 2);
  assert.equal((await worker.fetch(f.webhook(update), f.env)).status, 200);
  assert.equal(editedKeyboards.length, 3);
  assert.equal(writes, 2);
});


test('concurrent stable-reference retry in one isolate does not send another lead', async t => {
  let start, release;
  const started = new Promise(resolve => { start = resolve; });
  const hold = new Promise(resolve => { release = resolve; });
  t.after(release);
  const f = fixture(t, { pauseLead: async () => { start(); await hold; } });
  const first = worker.fetch(f.quote(), f.env);
  await started;
  const overlapping = await worker.fetch(f.quote(), f.env);
  assert.equal(overlapping.status,429);
  assert.equal(f.calls.filter(call => /sendMessage$/.test(call.url)).length,1);
  release();
  assert.equal((await first).status,200);
  const completedRetry = await worker.fetch(f.quote(), f.env);
  assert.equal((await completedRetry.json()).duplicate,true);
  assert.equal(f.calls.filter(call => /sendMessage$/.test(call.url)).length,1);
});

test('partial photo edit failure falls back to a reply to the original crew message', async t => {
  const f = fixture(t, { photoError: true, editError: true });
  f.env.TELEGRAM_THREAD_ID = '77';
  const response = await worker.fetch(f.quote(), f.env);
  assert.equal(response.status,502);
  const messages = f.calls.filter(call => /sendMessage$/.test(call.url)).map(call => JSON.parse(call.body));
  assert.equal(messages.length,2);
  assert.equal(messages[1].message_thread_id,77);
  assert.equal(messages[1].reply_parameters.message_id,55);
  assert.match(messages[1].text,/Photos incomplete/);
  assert.match(messages[1].text,new RegExp(ID));
  assert.doesNotMatch(messages[1].text,/Private Test Person/);
});

function ftyp(major, ...compatible) {
  const buffer = Buffer.alloc(16 + 4 * compatible.length);
  buffer.writeUInt32BE(buffer.length,0);
  buffer.write('ftyp',4);
  buffer.write(major,8);
  compatible.forEach((brand,index) => buffer.write(brand,16 + index * 4));
  return buffer;
}

test('recognizes supported image headers, rejects malformed and mismatched formats', async () => {
  const png = Buffer.from('89504e470d0a1a0a0000000d494844520000000100000001','hex');
  const jpeg = Buffer.from('ffd8ffe00002ffd9','hex');
  const webp = Buffer.from('524946460c000000574542505650384c00000000','hex');
  for (const [bytes,type,expected] of [
    [png,'image/png','png'], [jpeg,'image/jpeg','jpeg'], [webp,'image/webp','webp'],
    [ftyp('mif1','heic'),'application/octet-stream','heic'],
    [ftyp('mif1'),'image/heif','heif'],
    [ftyp('hevc','msf1'),'image/heic-sequence','heic'],
    [ftyp('avif','mif1'),'image/heic',null],
    [ftyp('mp42','isom'),'image/heic',null],
    [ftyp('heic').subarray(0,12),'image/heic',null],
    [png,'image/jpeg',null], [Buffer.from('not an image'),'image/jpeg',null],
  ]) assert.equal(await quotePhotoFormat(new Blob([bytes],{type})),expected,type);
});

test('quote rejects invalid contents before Telegram and delivers HEIC as a document', async t => {
  const f = fixture(t);
  const rejected = await worker.fetch(f.quote({},new Blob(['not a JPEG'],{type:'image/jpeg'})),f.env);
  assert.equal(rejected.status,400);
  assert.equal(f.calls.length,0);
  const accepted = await worker.fetch(f.quote({},new Blob([ftyp('heic','mif1')],{type:'image/heic'})),f.env);
  assert.equal(accepted.status,200);
  assert.equal(f.calls.filter(call => /sendPhoto$/.test(call.url)).length,0);
  assert.equal(f.calls.find(call => /sendDocument$/.test(call.url)).body.get('document').name,'job-photo-1.heic');
});

test('multipart body cap applies to declared length and streaming uploads; malformed forms fail closed', async () => {
  const contentType = 'multipart/form-data; boundary=test';
  const header = new Request('https://worker.invalid/',{
    method:'POST',body:'small',headers:{'content-type':contentType,'content-length':String(MAX_QUOTE_BYTES+1)},
  });
  assert.equal((await readQuoteForm(header)).status,413);
  const body = new ReadableStream({ pull(controller) {
    for (let remaining=MAX_QUOTE_BYTES+1; remaining>0; remaining-=1024*1024) {
      controller.enqueue(new Uint8Array(Math.min(remaining,1024*1024)));
    }
    controller.close();
  } });
  const stream = new Request('https://worker.invalid/',{method:'POST',body,duplex:'half',headers:{'content-type':contentType}});
  assert.equal((await readQuoteForm(stream)).status,413);
  const malformed = new Request('https://worker.invalid/',{method:'POST',body:'not multipart',headers:{'content-type':contentType}});
  assert.equal((await readQuoteForm(malformed)).status,400);
});

test('per-file, aggregate, and count limits fail before Telegram delivery', async t => {
  const f = fixture(t);
  const oversized = new Blob([new Uint8Array(MAX_PHOTO_BYTES+1)],{type:'image/jpeg'});
  assert.equal((await worker.fetch(f.quote({},oversized),f.env)).status,413);
  const multiple = new Blob([new Uint8Array(Math.floor(8.5*1024*1024))],{type:'image/jpeg'});
  const defaultForm = await f.quote().formData();
  for (let i=0;i<3;i++) defaultForm.append('photos',multiple,`test-${i}.jpg`);
  const wrap = form => new Request('https://worker.invalid/',{method:'POST',headers:{Origin:origin},body:form});
  assert.equal((await worker.fetch(wrap(defaultForm),f.env)).status,413);
  const count = await f.quote().formData();
  for (let i=0;i<6;i++) count.append('photos',new Blob(['marker'],{type:'image/jpeg'}),`test-${i}.jpg`);
  assert.equal((await worker.fetch(wrap(count),f.env)).status,413);
  assert.equal(f.calls.length,0);
});

test('one first view per visit, additional pageviews and repeat-safe IDs keep channels separate', async t => {
  const f = fixture(t);
  const month = new Date().toISOString().slice(0, 7);
  const send = (body) => worker.fetch(new Request('https://worker.invalid/events', {
    method: 'POST', headers: { Origin: origin, 'content-type': 'application/json' }, body: JSON.stringify(body),
  }), f.env);
  const first = {
    event: 'visit', source: 'google', medium: 'organic', session_id: SESSION, view_id: ID,
    landing_path: '/cities/eagan/?email=Private', page_path: '/cities/eagan/#Private', details: 'Private',
  };
  for (const invalid of [{ event: 'completed' }, { view_id: 'Private' }, { event: 'pageview', view_id: undefined }]) {
    assert.equal((await send({ ...first, ...invalid })).status, 400);
  }
  for (let i = 0; i < 2; i++) assert.equal((await (await send(first)).json()).recorded, true);
  assert.equal(f.env.LEAD_STORE.records.size, 1);
  const second = { ...first, event: 'pageview', page_path: '/quote/?phone=Private', view_id: crypto.randomUUID() };
  for (let i = 0; i < 2; i++) assert.equal((await (await send(second)).json()).recorded, true);
  assert.equal(f.env.LEAD_STORE.records.size, 2);
  // Two document loads can arrive before the first request has been acknowledged.
  await send({ ...first, view_id: crypto.randomUUID(), page_path: '/unrecognized-private-name/' });
  for (const tags of [
    { source: 'bing', landing_path: '/cities/apple-valley/mattress-removal/' },
    { campaign: 'google_business_profile' },
    { medium: 'paid', campaign: 'google_business_profile' },
    { source: 'direct', medium: 'none' },
  ]) {
    const result = await send({ ...first, ...tags, session_id: crypto.randomUUID(), view_id: crypto.randomUUID() });
    assert.equal(result.status, 200);
  }
  assert.doesNotMatch(JSON.stringify([...f.env.LEAD_STORE.records]), /private|email|phone|\?|#/i);
  assert.match(JSON.stringify([...f.env.LEAD_STORE.records]), /"page_path":"\/quote\/"/);
  assert.equal(f.env.LEAD_STORE.records.size, 7);
  const report = await leadReport(f.env, month);
  assert.match(report, /Website sessions recorded: 5/);
  assert.match(report, /Organic search sessions: 2/);
  assert.match(report, /Website pageviews recorded: 7/);
  assert.match(report, /Organic search pageviews: 4 \(Google 3, Bing 1\)/);
  assert.match(report, /Tagged Google Business Profile pageviews: 1/);
  assert.match(report, /Paid pageviews: 1/);
  assert.match(report, /Other or unknown pageviews: 1/);
  assert.match(report, /3  \/cities\/eagan\//);
  assert.match(report, /1  \/cities\/apple-valley\/mattress-removal\//);
  assert.doesNotMatch(report, /Partial coverage|Private/);
});

test('monthly reports paginate metadata, preserve legacy counts and flag bursts without deleting traffic', async () => {
  const rows = Array.from({ length: 20 }, () => ({ metadata: {
    source: 'bing', medium: 'organic', landing_path: '/', page_path: '/', minute: '18T17:03',
  } }));
  const env = { LEAD_STORE: {
    async list({ prefix, cursor }) {
      if (prefix !== 'visit:2026-11:') return { keys: [], list_complete: true };
      if (!cursor) return { keys: [{ metadata: { campaign: 'google_business_profile' } }], list_complete: false, cursor: 'more' };
      assert.equal(cursor, 'more');
      return { keys: rows, list_complete: true };
    },
  } };
  const report = await leadReport(env, '2026-11');
  assert.match(report, /Website sessions recorded: 21/);
  assert.match(report, /Tagged Google Business Profile sessions: 1/);
  assert.match(report, /Tagged Google Business Profile pageviews: 0/);
  assert.match(report, /Organic search pageviews: 20/);
  assert.match(report, /Partial coverage: 1 sessions/);
  assert.match(report, /Peak 20 at 2026-11-18 17:03 UTC/);
  assert.match(await leadReport(env, '2026-10'), /Website pageviews recorded: 0/);
});

test('monthly quote totals distinguish search and profile traffic, including older requests', async () => {
  const env = { LEAD_STORE: {
    async list({ prefix }) {
      const records = prefix.startsWith('lead-month:') ? [
        { source: 'google', medium: 'organic', campaign: 'google_business_profile' },
        { source: 'bing', medium: 'organic' }, { source: 'google', medium: 'organic' },
        { source: 'google', medium: 'paid' }, { status: 'received' },
      ] : [];
      return { keys: records.map(metadata => ({ metadata })), list_complete: true };
    },
  } };
  const result = await leadReport(env, '2026-12');
  assert.match(result, /From organic search: 2 \(Google 1, Bing 1\)/);
  assert.match(result, /From tagged Business Profile sessions: 1/);
  assert.match(result, /Older requests without channel data: 1/);
  assert.doesNotMatch(result, /NaN|Infinity/);
});

test('contact actions are anonymous, repeat-safe and separate from visits, quotes and completed jobs', async t => {
  const f = fixture(t);
  const month = new Date().toISOString().slice(0, 7);
  const send = body => worker.fetch(new Request('https://worker.invalid/events', {
    method: 'POST', headers: { Origin: origin, 'content-type': 'application/json' }, body: JSON.stringify(body),
  }), f.env);
  const contact = {
    event: 'phone_click', action_id: ID, source: 'google', medium: 'organic',
    phone: 'Private', details: 'Private', page_path: '/private/', href: 'tel:Private', session_id: SESSION,
  };
  for (const invalid of [
    { action_id: 'Private' }, { event: 'quote_form_submitted' }, { event: 'constructor' },
    { event: ['sms_click'] }, { event: 'completed' },
  ]) assert.equal((await send({ ...contact, ...invalid })).status, 400);
  assert.equal(f.env.LEAD_STORE.records.size, 0);
  for (let i = 0; i < 2; i++) assert.equal((await (await send(contact)).json()).recorded, true);
  for (const row of [
    { campaign: 'google_business_profile' },
    { event: 'sms_click', source: 'bing' },
    { event: 'sms_click', medium: 'paid' },
    { event: 'quote_form_started', source: 'direct', medium: 'none' },
  ]) assert.equal((await send({ ...contact, ...row, action_id: crypto.randomUUID() })).status, 200);
  assert.equal(f.env.LEAD_STORE.records.size, 5);
  for (const [key, record] of f.env.LEAD_STORE.records) {
    assert.ok(key.startsWith(`action:${month}:`));
    assert.deepEqual(Object.keys(record.metadata).sort(), ['campaign', 'event', 'medium', 'source']);
    assert.doesNotMatch(JSON.stringify(record), /private|tel:|session_id/i);
  }
  const summary = await leadReport(f.env, month);
  assert.match(summary, /Phone link clicks: 2 \(1 from organic search\) · 1 from tagged profile/);
  assert.match(summary, /Text link clicks: 2 \(1 from organic search\)/);
  assert.match(summary, /Quote form starts: 1 \(0 from organic search\)/);
  for (const label of ['Quote requests received', 'Website pageviews recorded', 'Website sessions recorded', 'Job completed']) {
    assert.ok(summary.includes(`${label}: 0`));
  }
  assert.equal(f.calls.length, 0);
});

test('the browser sends contact actions without link or form data and skips internal tests', async () => {
  const { initLeadTracking } = await import('../src/lib/lead-tracking.js');
  const recorded = [];
  const storage = new Map();
  const doc = new EventTarget();
  const view = Object.assign(new EventTarget(), {
    document: doc, URL, URLSearchParams, crypto, CustomEvent,
    location: new URL('/quote/?name=Private', origin),
    sessionStorage: {
      getItem(key) { return storage.get(key) ?? null; },
      setItem(key, value) { storage.set(key, value); },
      removeItem(key) { storage.delete(key); },
    },
    async fetch(url, request) {
      recorded.push({ url, payload: JSON.parse(request.body), referrer: request.referrerPolicy, keepalive: request.keepalive });
      return { json: async () => ({ recorded: true }) };
    },
  });
  doc.defaultView = view;
  doc.referrer = 'https://www.google.com/search?q=Private';
  doc.getElementById = key => key === 'dv-tracking-config' ? { dataset: { endpoint: 'https://worker.invalid/' } } : null;
  doc.querySelector = () => ({ href: origin + '/quote/' });
  initLeadTracking(doc);
  await new Promise(resolve => setImmediate(resolve));
  const click = href => {
    doc.closest = () => ({ getAttribute: key => key === 'href' ? href : null });
    doc.dispatchEvent(new Event('click'));
  };
  click('tel:Private');
  click('sms:Private?body=Private');
  view.dvTrack('quote_form_started', { name: 'Private', details: 'Private', step: 'full' });
  view.dvTrack('pricing_view');
  view.dvTrack('quote_form_submitted');
  assert.deepEqual(recorded.map(row => row.payload.event), ['visit', 'phone_click', 'sms_click', 'quote_form_started']);
  const actions = recorded.slice(1);
  assert.equal(new Set(actions.map(row => row.payload.action_id)).size, 3);
  for (const { url, payload, referrer, keepalive } of actions) {
    assert.equal(url, 'https://worker.invalid/events');
    assert.equal(keepalive, true);
    assert.equal(referrer, 'no-referrer');
    assert.equal(payload.source, 'google');
    assert.equal(payload.medium, 'organic');
    assert.deepEqual(Object.keys(payload).sort(), ['action_id', 'campaign', 'event', 'medium', 'source']);
    assert.doesNotMatch(JSON.stringify(payload), /private|tel:|sms:|form_data/i);
  }
  view.location.search = '?dv_internal=1';
  click('tel:Private');
  view.location.search = '';
  click('sms:Private');
  view.dvTrack('quote_form_started');
  assert.equal(recorded.length, 4);
});
