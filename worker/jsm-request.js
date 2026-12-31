// Request form for JSM Commercial Services (jsmcommercialservice.com).
// Checks each request, keeps spam out and sends the rest, with files, to Telegram.
// Dakota Valley's quote form does not use anything in this file.
//
// What a spammer has to get past, none of which a customer sees:
//   1. A signed start ticket from this Worker, at least a few seconds old and used once.
//   2. A small puzzle that the visitor's browser solves while they type. Scripts that
//      post straight to the form's address never get this far.
//   3. A work email whose domain really receives mail, a real US phone number, full name.
//   4. A limit on how many requests one connection or address can send.

const ORIGINS = new Set(['https://jsmcommercialservice.com', 'https://www.jsmcommercialservice.com']);
const MiB = 1024 * 1024;
export const MAX_FILES = 5;
export const MAX_FILE_BYTES = 20 * MiB;
export const MAX_TOTAL_BYTES = 25 * MiB;
const MAX_BODY_BYTES = MAX_TOTAL_BYTES + MiB;

const PUZZLE_BITS = 14; // about 16,000 tries: under a second on most phones
const MIN_TICKET_AGE = 4_000;
const MAX_TICKET_AGE = 12 * 60 * 60 * 1000;
// Room for a property manager who sends one request per building, and no use to a spammer.
const PER_HOUR = 6;
const PER_DAY = 12;
const OLD_FORM_GRACE = 24 * 60 * 60 * 1000;
const CALL = 'call (651) 447-8036';

const clean = (value) => String(value ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b-\u200f\u2028-\u202e\ufeff]/g, '').trim();
const oneLine = (value) => clean(value).replace(/\s+/g, ' ');
const encoder = new TextEncoder();

/* ---------- Replies ---------- */

// The page adds the phone number and an email link under every general error.

function reply(request, status, data) {
  const origin = request.headers.get('Origin') || '';
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...(ORIGINS.has(origin) ? { 'Access-Control-Allow-Origin': origin } : {}),
      Vary: 'Origin',
      'cache-control': 'no-store',
      'content-type': 'application/json; charset=utf-8',
    },
  });
}

/* ---------- Start ticket and puzzle ---------- */

const hex = (buffer) => [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('');

async function sign(env, text) {
  // The bot token is already a Worker secret. The label keeps this use separate from it.
  const key = await crypto.subtle.importKey('raw', encoder.encode(`${env.TELEGRAM_BOT_TOKEN}:jsm-request-form-v1`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, encoder.encode(text)));
}

export async function handleJsmStart(request, env) {
  if (!ORIGINS.has(request.headers.get('Origin') || '')) return reply(request, 403, { success: false });
  const body = `${Date.now()}.${crypto.randomUUID()}.${PUZZLE_BITS}`;
  return reply(request, 200, { ticket: `${body}.${await sign(env, body)}`, bits: PUZZLE_BITS, wait: MIN_TICKET_AGE });
}

export async function puzzleSolved(ticket, answer, bits) {
  if (!/^\d{1,12}$/.test(answer)) return false;
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(`${ticket}:${answer}`)));
  for (let bit = 0; bit < bits; bit += 1) if (digest[bit >> 3] & (128 >> (bit & 7))) return false;
  return true;
}

// Returns the ticket's id, or a reason the browser can act on.
async function checkTicket(env, ticket, answer) {
  const [issued, id, bits, signature, ...rest] = ticket.split('.');
  if (rest.length || !signature || signature !== await sign(env, `${issued}.${id}.${bits}`)) return { problem: 'ticket' };
  const age = Date.now() - Number(issued);
  if (age > MAX_TICKET_AGE) return { problem: 'ticket' };
  if (age < MIN_TICKET_AGE) return { problem: 'early', wait: MIN_TICKET_AGE - age };
  if (!await puzzleSolved(ticket, answer, Number(bits))) return { problem: 'ticket' };
  return { id };
}

/* ---------- Contact details ---------- */

// Personal mailboxes, home internet providers and throwaway addresses.
const THROWAWAY_SERVERS = /mailinator|yopmail|guerrillamail|temp-?mail|10minutemail|trash-?mail|maildrop|discard/i;
const PERSONAL_FAMILIES = /^(gmail|googlemail|yahoo|ymail|rocketmail|hotmail|outlook|icloud|gmx|yandex|protonmail|zohomail)\.[a-z]{2,3}(\.[a-z]{2})?$/;
const PERSONAL = new Set(`live.com live.ca live.co.uk msn.com aol.com aol.co.uk aim.com mail.com me.com mac.com proton.me pm.me tutanota.com tuta.io fastmail.com hey.com zoho.com email.com usa.com
  inbox.com hushmail.com mail.ru bk.ru list.ru inbox.ru qq.com 163.com 126.com sina.com naver.com web.de t-online.de
  comcast.net xfinity.com centurylink.net centurytel.net embarqmail.com q.com qwest.net qwestoffice.net charter.net spectrum.net
  att.net sbcglobal.net bellsouth.net verizon.net cox.net earthlink.net frontier.com frontiernet.net mediacombb.net mchsi.com
  midco.net tds.net windstream.net juno.com netzero.net optonline.net roadrunner.com rr.com usfamily.net popp.net
  mailinator.com guerrillamail.com guerrillamail.net sharklasers.com 10minutemail.com temp-mail.org tempmail.com tempmail.dev
  yopmail.com trashmail.com getnada.com dispostable.com maildrop.cc throwawaymail.com moakt.com emailondeck.com mohmal.com
  fakeinbox.com mintemail.com mailnesia.com spamgourmet.com burnermail.io example.com example.org example.net test.com`.split(/\s+/));

export const isPersonalDomain = (domain) => PERSONAL_FAMILIES.test(domain) || PERSONAL.has(domain);

export async function domainTakesMail(domain) {
  try {
    const response = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=MX`, {
      headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) return true;
    const { Status, Answer = [] } = await response.json();
    if (Status === 3) return false; // no such domain
    if (Status !== 0) return true; // the lookup failed, which says nothing about the domain
    return Answer.some(({ type, data }) => type === 15 && !/^\d+\s+\.?$/.test(String(data).trim()) && !THROWAWAY_SERVERS.test(data));
  } catch {
    return true; // never turn a customer away because a lookup was slow
  }
}

// "+1-651-447-8036 ext. 20", which Telegram makes tappable, or '' when it cannot be a US number.
export function usPhone(value) {
  const [, main, extension = ''] = clean(value).match(/^(.*?)(?:\s*(?:ext\.?|extension|x|#)\s*(\d{1,6}))?$/i) || [];
  if (/[a-z]/i.test(main || '')) return '';
  const digits = (main || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  const [, area, exchange, line] = digits.match(/^([2-9]\d\d)([2-9]\d\d)(\d{4})$/) || [];
  if (!area || area.endsWith('11') || exchange.endsWith('11') || /^(\d)\1+$/.test(digits)) return '';
  if (exchange === '555') return ''; // nobody has one; it is what people type to fill a box
  return `+1-${area}-${exchange}-${line}${extension ? ` ext. ${extension}` : ''}`;
}

// A period or comma may only end a word ("St. John", "Smith, Jr."), which keeps web addresses out.
const NAME = /^(?=.{2,60}$)\p{L}(?:[\p{L}\p{M}'’ -]|[.,](?=\s|$))+$/u;
// Bots love names like "QwErTyUiOp". "McDonald" and "DeAngelo" change case once.
const scrambled = (value) => (value.match(/\p{Ll}\p{Lu}/gu) || []).length > 2;
const hasLink = (value) => /https?:|www\.|\.(com|net|org|ru|info|xyz|top)\/|<a\s|\[url/i.test(value);

const PITCHES = [
  /\bseo\b|search engine optimi[sz]ation/i,
  /back ?links?\b|guest posts?\b|link building|domain authority/i,
  /first page of google|google rankings?\b|rank (your|higher|on google)/i,
  /\b(web ?site|app|logo) (re)?(design|development)/i,
  /lead generation|(qualified|exclusive|more|cleaning|janitorial) leads\b|increase (your )?(sales|traffic|revenue)|grow your business/i,
  /\b(crypto|bitcoin|forex|casino|viagra|cialis)\b/i,
  /merchant cash advance|business (loan|funding)/i,
];
export const pitchCount = (text) => PITCHES.filter((pitch) => pitch.test(text)).length;

/* ---------- Files ---------- */

const starts = (bytes, ...values) => values.every((value, index) => bytes[index] === value);
const isZip = (bytes) => starts(bytes, 0x50, 0x4b, 3, 4);
const isOffice97 = (bytes) => starts(bytes, 0xd0, 0xcf, 0x11, 0xe0);
const isJpeg = (bytes) => starts(bytes, 0xff, 0xd8, 0xff);
const isText = (bytes) => !bytes.includes(0) || starts(bytes, 0xff, 0xfe) || starts(bytes, 0xfe, 0xff);
const ascii = (bytes, from, to) => String.fromCharCode(...bytes.subarray(from, to));
// The contents have to match the name, so a renamed program is turned away.
const FILE_KINDS = {
  pdf: (bytes) => ascii(bytes, 0, 1024).includes('%PDF-'),
  docx: isZip, xlsx: isZip, doc: isOffice97, xls: isOffice97,
  jpg: isJpeg, jpeg: isJpeg,
  png: (bytes) => starts(bytes, 0x89, 0x50, 0x4e, 0x47),
  webp: (bytes) => ascii(bytes, 8, 12) === 'WEBP',
  heic: (bytes) => ascii(bytes, 4, 8) === 'ftyp',
  csv: isText, txt: isText,
};

// Office files can carry small programs called macros, the usual way to hide a virus in one.
async function hasMacros(file, extension) {
  if (/^(docx|xlsx)$/.test(extension)) return (await file.slice(-65536).text()).includes('vbaProject'); // the list of parts is at the end
  if (/^(doc|xls)$/.test(extension)) return new TextDecoder('utf-16le').decode(await file.arrayBuffer()).includes('_VBA_PROJECT');
  return false;
}

export function safeFileName(name) {
  const [, base, extension] = oneLine(name).split(/[\\/]/).pop().match(/^(.*)\.([a-z0-9]+)$/i) || [];
  if (!extension) return null;
  const tidy = base.replace(/[^\p{L}\p{N} ._()-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'file';
  return { name: `${tidy}.${extension.toLowerCase()}`, extension: extension.toLowerCase() };
}

async function checkFiles(files) {
  const accepted = [];
  if (files.length > MAX_FILES) return { error: `Send up to ${MAX_FILES} files.` };
  if (files.reduce((sum, file) => sum + file.size, 0) > MAX_TOTAL_BYTES) return { error: 'Those files are over 25 MB together. Send fewer, or paste a link to them.' };
  const macros = (name) => ({ error: `${name} contains macros, which we do not open. Save it as a PDF, or as a file without macros.` });
  for (const file of files) {
    const named = safeFileName(file.name);
    if (file.size > MAX_FILE_BYTES) return { error: `${named?.name || 'One file'} is over 20 MB.` };
    if (/^(doc|dot|xls|xlt|ppt)m$|^xlsb$/.test(named?.extension)) return macros(named.name);
    const matches = named && FILE_KINDS[named.extension];
    if (!matches) return { error: `${named?.name || 'One file'} is not a type we can open. Send PDF, Word, Excel, text or photos.` };
    if (!file.size || !matches(new Uint8Array(await file.slice(0, 4096).arrayBuffer()))) return { error: `${named.name} looks empty or damaged. Please check it and add it again.` };
    if (await hasMacros(file, named.extension)) return macros(named.name);
    accepted.push({ file, name: named.name });
  }
  return { accepted };
}

/* ---------- The request ---------- */

// Extra questions on the snow page, in the order they are shown in Telegram.
const SNOW_FIELDS = [
  ['facility_type', 'Property type'], ['building_name', 'Property'], ['building_address', 'Address'],
  ['number_of_locations', 'Locations'], ['parking_capacity', 'Parking'], ['sidewalk_area', 'Sidewalks'],
  ['business_hours', 'Business hours'], ['open_by_time', 'Open by'], ['weekend_operation', 'Weekends'],
  ['loading_access', 'Loading'], ['trigger_depth', 'Snow trigger'], ['priority_areas', 'Priority areas'],
  ['walkthrough_date', 'Site walk'], ['walkthrough_time', 'Site walk time'], ['alternate_date', 'Other date'],
  ['rfp_due_date', 'Proposal due'],
];

const readableDate = (value) => (/^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))
  ? new Date(`${value}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
  : value);

export async function readRequest(form) {
  const text = (key, limit = 160) => oneLine(form.get(key)).slice(0, limit);
  const errors = {};
  const need = (key, ok, message) => { if (!ok) errors[key] = message; };
  const snow = text('form_type') === 'snow-removal';

  const first = text('first_name', 60);
  const last = text('last_name', 60);
  need('first_name', NAME.test(first) && !scrambled(first), 'Enter your first name.');
  need('last_name', NAME.test(last) && !scrambled(last), 'Enter your last name.');

  const company = text('company', 120);
  need('company', company.length > 1 && !hasLink(company) && !company.split(' ').some(scrambled), 'Enter your company or property name.');

  const email = text('email', 254).toLowerCase();
  const domain = email.split('@')[1] || '';
  if (!/^[a-z0-9._%+'-]+@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24}$/.test(email)) errors.email = 'Enter your work email, like name@yourcompany.com.';
  else if (isPersonalDomain(domain)) errors.email = `Use your company email, not a personal one. No company email? Please ${CALL}.`;
  else if (!await domainTakesMail(domain)) errors.email = `We could not find a mailbox at ${domain}. Check the spelling, or ${CALL}.`;

  const phone = usPhone(text('phone', 60));
  need('phone', phone, 'Enter a 10-digit phone number.');

  const place = text('city_zip', 80);
  need('city_zip', /\p{L}{2}|\d{5}/u.test(place) && !hasLink(place), 'Enter the city or ZIP code of the building.');

  const services = [...new Set(form.getAll('services_needed').map((value) => oneLine(value).slice(0, 60)))].filter(Boolean).slice(0, 12);
  need('services_needed', services.length && !services.some(hasLink), 'Choose at least one service.');
  const frequency = text('frequency', 60);
  need('frequency', frequency && !hasLink(frequency), snow ? 'Choose a contract type.' : 'Choose how often you need service.');

  let size = '';
  if (!snow) {
    const typed = text('square_footage', 20).replace(/[,\s]|sq.*$/gi, '');
    const feet = /^[\d.]+k$/i.test(typed) ? parseFloat(typed) * 1000 : Number(typed);
    if (Number.isFinite(feet) && feet >= 100 && feet <= 10_000_000) size = `${Math.round(feet).toLocaleString('en-US')} sq ft`;
    else errors.square_footage = 'Enter the square feet as a number, like 12000. An estimate is fine.';
  } else {
    need('building_name', text('building_name'), 'Enter the property or building name.');
    need('building_address', text('building_address', 240), 'Enter the property address.');
    need('facility_type', text('facility_type'), 'Choose a property type.');
    need('trigger_depth', text('trigger_depth'), 'Choose a trigger depth.');
  }

  const scope = clean(form.get('scope')).slice(0, 6000);
  const notes = clean(form.get('current_challenge')).slice(0, 3000);
  need('scope', pitchCount(`${scope}\n${notes}`) < 2, `This reads like a sales offer, so we did not send it. If you need cleaning or snow service, please ${CALL}.`);

  const { accepted: files = [], error: fileError } = await checkFiles(form.getAll('files').filter((file) => typeof file === 'object' && (file.size || file.name)));
  if (fileError) errors.files = fileError;
  if (Object.keys(errors).length) return { errors };

  const page = text('page', 160);
  const lines = [
    snow ? '❄️ NEW JSM SNOW REQUEST' : '🧹 NEW JSM CLEANING REQUEST',
    ...(pitchCount(`${company}\n${scope}\n${notes}`) ? ['⚠️ This one reads a little like a sales pitch.'] : []),
    company, '',
    `Contact: ${first} ${last}`, `Phone: ${phone}`, `Email: ${email}`, `Location: ${place}`,
    ...(size ? [`Size: ${size}`] : []),
    ...(snow ? SNOW_FIELDS.flatMap(([key, label]) => {
      const value = key === 'priority_areas' ? clean(form.get(key)).slice(0, 2500) : text(key, 300);
      return value ? [`${label}: ${/_date$/.test(key) ? readableDate(value) : value}`] : [];
    }) : []),
    `Needs: ${services.join(', ')}`,
    `${snow ? 'Contract' : 'How often'}: ${frequency}`,
    ...(text('start_date') ? [`Start date: ${readableDate(text('start_date', 20))}`] : []),
    ...(notes ? ['', 'Notes:', notes] : []),
    ...(scope ? ['', 'Scope of work:', scope] : []),
    '',
    files.length ? `Files: ${files.length}, sent below` : 'Files: none',
    `Sent from: jsmcommercialservice.com${/^\/[a-z0-9/-]*$/.test(page) ? page : ''}`,
  ];
  return { message: lines.join('\n'), files, company, email };
}

/* ---------- Telegram ---------- */

async function telegram(env, method, body) {
  const json = !(body instanceof FormData);
  for (let attempt = 0; ; attempt += 1) {
    let status = 0;
    let result = {};
    try {
      const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
        method: 'POST',
        ...(json ? { headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify(body) } : { body }),
      });
      status = response.status;
      result = await response.json().catch(() => ({}));
      if (response.ok && result.ok === true) return result.result || {};
    } catch { /* treated as a temporary failure below */ }
    // One more try when Telegram is busy or unreachable. A lead is worth a short wait.
    if (attempt || (status && status !== 429 && status < 500)) return null;
    await new Promise((resolve) => setTimeout(resolve, Math.min(Number(result.parameters?.retry_after) || 1, 5) * 1000));
  }
}

function pieces(text, limit = 3800) {
  const parts = [];
  let rest = text;
  while (rest.length > limit) {
    const cut = rest.lastIndexOf('\n', limit);
    const at = cut > limit / 2 ? cut : limit;
    parts.push(rest.slice(0, at));
    rest = rest.slice(at).replace(/^\n/, '');
  }
  return [...parts, rest].map((part) => part.toWellFormed()); // Telegram refuses text with half an emoji
}

async function deliver(env, { message, files, company }) {
  const thread = env.TELEGRAM_THREAD_ID ? { message_thread_id: Number(env.TELEGRAM_THREAD_ID) } : {};
  let messageId;
  const missing = [];
  for (const [index, text] of pieces(message).entries()) {
    const sent = await telegram(env, 'sendMessage', {
      chat_id: env.TELEGRAM_CHAT_ID, ...thread, text, disable_web_page_preview: true,
      ...(index ? { reply_parameters: { message_id: messageId, allow_sending_without_reply: true } } : {}),
    });
    if (!sent && !index) return null;
    if (!sent) { missing.push('the end of the scope of work'); break; }
    messageId ??= sent.message_id;
  }
  for (const [index, { file, name }] of files.entries()) {
    const form = new FormData();
    form.append('chat_id', env.TELEGRAM_CHAT_ID);
    if (env.TELEGRAM_THREAD_ID) form.append('message_thread_id', env.TELEGRAM_THREAD_ID);
    form.append('caption', `${company}: file ${index + 1} of ${files.length}. From a website visitor, not virus-checked.`.slice(0, 1024));
    if (messageId) form.append('reply_parameters', JSON.stringify({ message_id: messageId, allow_sending_without_reply: true }));
    form.append('document', file, name);
    if (!await telegram(env, 'sendDocument', form)) missing.push(name);
  }
  if (missing.length) {
    await telegram(env, 'sendMessage', { chat_id: env.TELEGRAM_CHAT_ID, ...thread, text: `⚠️ ${company}: could not deliver ${missing.join(', ')}. Ask them to email it.` });
  }
  return { missing };
}

/* ---------- Limits ---------- */

const inFlight = new Set();

// One IPv6 connection has billions of addresses, so count its network, the first four groups.
export function network(ip) {
  if (!ip.includes(':')) return ip;
  const [before, after] = ip.split('::').map((side) => side.split(':').filter(Boolean));
  return (after ? [...before, ...Array(Math.max(0, 8 - before.length - after.length)).fill('0'), ...after] : before).slice(0, 4).join(':');
}

// Counts are kept in storage, and here as well: a burst of requests in the same moment would
// otherwise all read the same old number and all get through.
const counted = new Map();

async function limits(request, env, email) {
  // Addresses are hashed, so no IP or email is kept.
  const who = async (value) => (await sign(env, `limit:${value}`)).slice(0, 24);
  const visitor = await who(network(request.headers.get('CF-Connecting-IP') || 'unknown'));
  const hour = Math.floor(Date.now() / 3_600_000);
  const day = Math.floor(hour / 24);
  const rows = [
    [`jsm-limit:h:${hour}:${visitor}`, PER_HOUR, 7200],
    [`jsm-limit:d:${day}:${visitor}`, PER_DAY, 172800],
    [`jsm-limit:e:${day}:${await who(email)}`, PER_DAY, 172800],
  ];
  const stored = await Promise.all(rows.map(([key]) => env.LEAD_STORE?.get(key).then(Number, () => 0)));
  const counts = rows.map(([key], index) => Math.max(stored[index] || 0, counted.get(key) || 0));
  if (rows.some(([, max], index) => counts[index] >= max)) return { over: true };
  if (counted.size > 5000) counted.clear();
  rows.forEach(([key], index) => counted.set(key, counts[index] + 1));
  return {
    over: false,
    store: () => Promise.allSettled(rows.map(([key, , expirationTtl]) => env.LEAD_STORE.put(key, String(counted.get(key) || 1), { expirationTtl }))),
    undo: () => rows.forEach(([key]) => counted.set(key, Math.max(0, (counted.get(key) || 1) - 1))),
  };
}

async function readBody(request) {
  const length = Number(request.headers.get('content-length'));
  if (length > MAX_BODY_BYTES) return { status: 413 };
  let bytes = 0;
  // Browsers say how long a request is. Count along only when one does not.
  const body = length ? request.body : request.body?.pipeThrough(new TransformStream({
    transform(chunk, controller) {
      bytes += chunk.byteLength;
      if (bytes > MAX_BODY_BYTES) controller.error(new Error('too big')); else controller.enqueue(chunk);
    },
  }));
  try {
    return { form: await new Response(body, { headers: { 'content-type': request.headers.get('content-type') || '' } }).formData() };
  } catch {
    return { status: bytes > MAX_BODY_BYTES ? 413 : 400 };
  }
}

export async function handleJsmRequest(request, env, ctx) {
  if (!ORIGINS.has(request.headers.get('Origin') || '')) return reply(request, 403, { success: false, error: 'Origin not allowed.' });
  // The ticket is in the address, so a request without a good one is refused before its files are read.
  const { searchParams } = new URL(request.url);
  const ticket = await checkTicket(env, searchParams.get('ticket') || '', searchParams.get('answer') || '');
  if (ticket.problem) return reply(request, 409, { success: false, retry: ticket.problem, wait: ticket.wait || 0, error: 'Please send it again.' });

  const { form, status } = await readBody(request);
  if (status === 413) return reply(request, 422, { success: false, errors: { files: 'Those files are over 25 MB together. Send fewer, or paste a link to them.' } });
  if (!form) return reply(request, 400, { success: false, error: 'We could not read that request.' });
  // Only a script fills in the hidden field. Say so plainly, in case a browser add-on did it.
  if (clean(form.get('_gotcha'))) return reply(request, 400, { success: false, error: 'We could not send this request.' });

  const lead = await readRequest(form);
  if (lead.errors) return reply(request, 422, { success: false, errors: lead.errors });

  // A ticket is good for one request. The same request sent again, for example after a dropped
  // connection, is already delivered. A different one needs a new ticket, never a false "sent".
  const content = await sign(env, `sent:${lead.message}\n${lead.files.map(({ file, name }) => `${name}:${file.size}`).join()}`);
  const usedKey = `jsm-used:${ticket.id}`;
  const used = await env.LEAD_STORE?.get(usedKey).catch(() => null);
  if (used === content) return reply(request, 200, { success: true, missing: [] });
  if (used) return reply(request, 409, { success: false, retry: 'ticket', wait: 0, error: 'Please send it again.' });
  if (inFlight.has(ticket.id)) return reply(request, 409, { success: false, retry: 'busy', wait: 3000, error: 'Your request is already on its way.' });
  inFlight.add(ticket.id);
  try {
    const limit = await limits(request, env, lead.email);
    if (limit.over) return reply(request, 429, { success: false, error: 'We already have several requests from you today.' });
    const work = deliver(env, lead).then(async (delivered) => {
      if (delivered && env.LEAD_STORE) {
        await Promise.allSettled([
          env.LEAD_STORE.put(usedKey, content, { expirationTtl: 86400 }),
          limit.store(),
          env.LEAD_STORE.get('jsm-new-form-since').then((since) => since || env.LEAD_STORE.put('jsm-new-form-since', String(Date.now()))),
        ]);
      }
      if (!delivered) limit.undo();
      return delivered;
    });
    ctx?.waitUntil?.(work.catch(() => {})); // finish even if the visitor closes the page
    const delivered = await work;
    if (!delivered) return reply(request, 502, { success: false, error: 'Your request did not go through. Try again in a minute.' });
    return reply(request, 200, { success: true, missing: delivered.missing });
  } finally {
    inFlight.delete(ticket.id);
  }
}

/* ---------- The old form address ---------- */

// The previous forms posted to /jsm with no protection. That address stays open until the
// new form has been working for a day, so nobody with an old page open is cut off. Then it closes.
export async function oldFormClosed(env) {
  const since = Number(await env.LEAD_STORE?.get('jsm-new-form-since').catch(() => 0));
  return Boolean(since) && Date.now() - since > OLD_FORM_GRACE;
}

// Also shown when a browser could not run the new form's script and posted the old way.
export const oldFormPage = () => new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Your request was not sent | JSM Commercial Services</title>
<body style="margin:0;font:1.1rem/1.6 system-ui,sans-serif;color:#0e1824"><main style="max-width:34rem;margin:15vh auto;padding:0 1.5rem"><h1 style="line-height:1.15">Your request was not sent</h1><p>Please open our request form again and send it from there. It takes about two minutes.</p><p><a href="https://jsmcommercialservice.com/quote/" style="display:inline-block;padding:.8rem 1.4rem;background:#0657c4;color:#fff;text-decoration:none">Open the request form</a></p><p>If it does not work in your browser, call <a href="tel:+16514478036">(651) 447-8036</a> or email <a href="mailto:sales@jsmcommercialservices.com">sales@jsmcommercialservices.com</a>.</p></main></body></html>`, {
  status: 410, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
});
