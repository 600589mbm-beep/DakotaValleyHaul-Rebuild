import { cleanAttribution, ID_PATTERN, safeSitePath } from '../src/lib/lead-attribution.js';
import { cities } from '../src/data/cities.js';
import { services } from '../src/data/services.js';
import { counties } from '../src/data/counties.js';
import { guides } from '../src/data/allGuides.js';

const RETENTION_SECONDS = 400 * 24 * 60 * 60;
const CONTACT_LABELS = { phone_click: 'Phone link clicks', sms_click: 'Text link clicks', quote_form_started: 'Quote form starts' };
const STATUS_LABELS = { received: 'Quote received', quoted: 'Price sent', confirmed: 'Pickup confirmed', completed: 'Job completed', closed: 'Closed without pickup' };
const MONTH_PATTERN = /^20\d\d-(?:0[1-9]|1[0-2])$/;
const monthNow = () => new Date().toISOString().slice(0, 7);
export const trackingEnabled = (env) => Boolean(env.LEAD_STORE && env.TELEGRAM_WEBHOOK_SECRET);

// The business's Google listing. A short "Ask for reviews" link from the
// Business Profile can replace it and opens the review box directly.
const REVIEW_URL = 'https://maps.google.com/maps?cid=16566525764077431698';
const REVIEW_REMINDER = [
  'Job done. Copy the message below and text it to the customer today. Send it to every customer, and never offer anything for a review.',
  '',
  `Thanks for choosing Dakota Valley Junk Removal! If you have a minute, would you leave us an honest Google review? It helps neighbors find us: ${REVIEW_URL}`,
].join('\n');

export function leadButtons(id, status = 'received') {
  return { inline_keyboard: [
    [{ text: `Status: ${STATUS_LABELS[status] || STATUS_LABELS.received}`, callback_data: `dv:noop:${id}` }],
    [{ text: 'Price sent', callback_data: `dv:quoted:${id}` }, { text: 'Pickup confirmed', callback_data: `dv:confirmed:${id}` }],
    [{ text: 'Job completed', callback_data: `dv:completed:${id}` }, { text: 'Closed', callback_data: `dv:closed:${id}` }],
    [{ text: 'Reset to received', callback_data: `dv:received:${id}` }],
  ] };
}

export async function readLead(env, id) {
  if (!env.LEAD_STORE || !ID_PATTERN.test(id || '')) return null;
  return env.LEAD_STORE.get(`lead:${id}`, 'json');
}

export async function saveLead(env, lead) {
  if (!env.LEAD_STORE) return false;
  const options = { expirationTtl: RETENTION_SECONDS };
  await putWithRetry(env.LEAD_STORE, `lead:${lead.id}`, JSON.stringify(lead), options);
  // Metadata supports a private monthly summary without reading contact data.
  await putWithRetry(env.LEAD_STORE, `lead-month:${lead.created_at.slice(0, 7)}:${lead.id}`, '', {
    ...options, metadata: {
      status: lead.status, campaign: lead.attribution.campaign, delivery: lead.delivery,
      source: lead.attribution.source, medium: lead.attribution.medium,
    },
  });
  return true;
}

async function putWithRetry(store, key, value, options) {
  // KV permits one write per key per second. Small uploads and quick crew
  // taps can cross that limit, so retry a rate-limited write after one second.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try { await store.put(key, value, options); return; }
    catch (error) {
      if (attempt === 2 || !/429|rate.limit|too many requests/i.test(String(error?.message))) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1100 * (attempt + 1)));
    }
  }
}

// Check client-supplied paths against real published route names before saving or
// displaying them. Syntactically valid slugs can still contain personal details.
const staticPaths = new Set(['/', '/about/', '/quote/', '/pricing/', '/services/', '/service-areas/', '/faq/', '/guides/', '/reviews/', '/privacy/']);
function publicPath(value) {
  if (typeof value !== 'string') return '(other)';
  const path = safeSitePath(value);
  if (path === '/' && value.split(/[?#]/)[0] !== '/') return '(other)';
  if (staticPaths.has(path)) return path;
  const [, group, slug, item] = path.split('/');
  if (group === 'cities' && Object.hasOwn(cities, slug) && (!item || Object.hasOwn(services, item))) return path;
  const routes = { quote: cities, counties, services, guides };
  if (!item && Object.hasOwn(routes, group) && Object.hasOwn(routes[group], slug)) return path;
  return '(other)';
}

export async function recordVisit(request, env) {
  if (!env.LEAD_STORE) return { recorded: false, configured: false };
  const text = await request.text();
  if (text.length > 2048) throw new Error('Invalid event');
  const input = JSON.parse(text);
  const isVisit = input?.event === 'visit';
  const uuid = value => typeof value === 'string' && ID_PATTERN.test(value);
  if (typeof input?.event === 'string' && Object.hasOwn(CONTACT_LABELS, input.event)) {
    if (!uuid(input.action_id)) throw new Error('Invalid action');
    const { source, medium, campaign } = cleanAttribution(input);
    // Repeated delivery uses the same key. Never attach addresses, destinations,
    // session IDs, form fields or lead references to a contact event.
    await env.LEAD_STORE.put(`action:${monthNow()}:${input.action_id}`, '1', {
      expirationTtl: RETENTION_SECONDS, metadata: { event: input.event, source, medium, campaign },
    });
    return { recorded: true };
  }
  if ((!isVisit && input?.event !== 'pageview') || !uuid(input.session_id)) throw new Error('Invalid event');
  // An older site build can still send a session without a view ID.
  const legacy = isVisit && input.view_id === undefined;
  if (!legacy && !uuid(input.view_id)) throw new Error('Invalid view');
  const { source, medium, campaign } = cleanAttribution(input);
  const now = new Date().toISOString();
  const month = now.slice(0, 7);
  const metadata = {
    source, medium, campaign, landing_path: publicPath(input.landing_path),
    minute: now.slice(8, 16),
  };
  if (!legacy) metadata.page_path = publicPath(input.page_path);
  const options = { expirationTtl: RETENTION_SECONDS, metadata };
  if (isVisit) {
    const key = `visit:${month}:${input.session_id}`;
    const previous = await env.LEAD_STORE.get(key);
    if (!previous) {
      // Store the first view on the visit itself. No shared counters or second write.
      await env.LEAD_STORE.put(key, legacy ? '1' : input.view_id, options);
      return { recorded: true };
    }
    if (legacy || previous === input.view_id) return { recorded: true };
    // A new document appeared before the first session acknowledgement arrived.
  }
  // Retries share a key. Subsequent views need no session lookup or counter update.
  await env.LEAD_STORE.put(`pageview:${month}:${input.view_id}`, '1', options);
  return { recorded: true };
}

async function telegram(env, method, body) {
  const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  // Replayed callbacks repair a previously failed edit. Telegram rejects an
  // already-correct keyboard with this 400 response, which is safe to accept.
  if (method === 'editMessageReplyMarkup' && response.status === 400 && result.error_code === 400 && /message is not modified/i.test(result.description || '')) return true;
  if (!response.ok || result.ok !== true) throw new Error('Telegram action failed');
  return result.result;
}

async function scanMetadata(store, prefix, countRow) {
  let cursor;
  do {
    const result = await store.list({ prefix, limit: 1000, ...(cursor ? { cursor } : {}) });
    for (const key of result.keys) countRow(key.metadata || {});
    cursor = result.list_complete ? undefined : result.cursor;
    if (!result.list_complete && !cursor) throw new Error('Incomplete report');
  } while (cursor);
}

const trafficCounts = () => ({ total: 0, google: 0, bing: 0, profile: 0, paid: 0 });
const isProfile = row => row.campaign === 'google_business_profile';
function countTraffic(counts, row) {
  counts.total++;
  if (isProfile(row)) counts.profile++;
  else if (row.medium === 'paid') counts.paid++;
  else if (row.medium === 'organic' && (row.source === 'google' || row.source === 'bing')) {
    counts[row.source]++;
    return true;
  }
  return false;
}

export async function leadReport(env, month) {
  if (!MONTH_PATTERN.test(month)) return 'Use /leadreport or /leadreport YYYY-MM.';
  const visits = trafficCounts(), views = trafficCounts();
  const actions = new Map(Object.keys(CONTACT_LABELS).map(event => [event, trafficCounts()]));
  const leads = [], landings = new Map(), starts = new Map();
  const increment = (map, key) => map.set(key, (map.get(key) || 0) + 1);
  let legacy = 0;
  const addView = row => {
    if (countTraffic(views, row)) increment(landings, row.landing_path);
  };
  await Promise.all([
    scanMetadata(env.LEAD_STORE, `visit:${month}:`, row => {
      countTraffic(visits, row);
      if (row.minute) increment(starts, row.minute);
      if (row.page_path) addView(row);
      else legacy++;
    }),
    scanMetadata(env.LEAD_STORE, `pageview:${month}:`, addView),
    scanMetadata(env.LEAD_STORE, `action:${month}:`, row => {
      const counts = actions.get(row.event);
      if (counts) countTraffic(counts, row);
    }),
    scanMetadata(env.LEAD_STORE, `lead-month:${month}:`, row => leads.push(row)),
  ]);
  const top = [...landings].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const spikes = [...starts].filter(([, n]) => n >= 20).sort((a, b) => b[1] - a[1]);
  const profileLeads = leads.filter(isProfile);
  const requests = trafficCounts();
  for (const lead of leads) countTraffic(requests, lead);
  const missingSource = leads.filter((lead) => !lead.medium && !isProfile(lead)).length;
  return [
    `Dakota Valley lead report — ${month} (UTC)`,
    '',
    `Website sessions recorded: ${visits.total}`,
    `Tagged Google Business Profile sessions: ${visits.profile}`,
    `Organic search sessions: ${visits.google + visits.bing}`,
    `Website pageviews recorded: ${views.total}`,
    `Organic search pageviews: ${views.google + views.bing} (Google ${views.google}, Bing ${views.bing})`,
    `Tagged Google Business Profile pageviews: ${views.profile}`,
    `Paid pageviews: ${views.paid}`,
    `Other or unknown pageviews: ${views.total - views.google - views.bing - views.profile - views.paid}`,
    ...(legacy ? [`Partial coverage: ${legacy} sessions lack pageview tracking. Historical views cannot be reconstructed.`] : []),
    ...(top.length ? ['Organic pageviews by session landing page (top 5)', ...top.map(([path, n]) => `${n}  ${path}`)] : []),
    ...(spikes.length ? [`Review: ${spikes.length} minutes with 20+ session starts. Peak ${spikes[0][1]} at ${month}-${spikes[0][0].replace('T', ' ')} UTC. Included in totals.`] : []),
    '',
    'Website actions (each click or form start counts)',
    ...(month <= '2026-12' ? ['Tracking for these actions and the tagged profile link began December 16, 2026.'] : []),
    ...Array.from(actions, ([event, counts]) =>
      `${CONTACT_LABELS[event]}: ${counts.total} (${counts.google + counts.bing} from organic search) · ${counts.profile} from tagged profile`),
    'Clicks cannot confirm that a call connected or a message was sent.',
    '',
    `Quote requests received: ${leads.length}`,
    `From tagged Business Profile sessions: ${profileLeads.length}`,
    `From organic search: ${requests.google + requests.bing} (Google ${requests.google}, Bing ${requests.bing})`,
    ...(missingSource ? [`Older requests without channel data: ${missingSource}`] : []),
    ...(visits.total ? [`Requests per 100 sessions: ${(100 * leads.length / visits.total).toFixed(2)}`] : []),
    `Photo delivery incomplete: ${leads.filter((row) => row.delivery === 'partial').length}`,
    '',
    'Current status of requests received this month:',
    ...Object.entries(STATUS_LABELS).map(([status, label]) => `${label}: ${leads.filter((row) => row.status === status).length} (${profileLeads.filter((row) => row.status === status).length} from Business Profile)`),
    '',
    'Tap the status buttons on each quote after the real action occurs. A quote request never counts as a completed job. This report groups jobs by the month their request arrived, not completion month.',
    'Search excludes tagged profile visits and recognized ads. Untagged visits, bots, blocked scripts or disabled storage can affect totals. Updates can take about a minute. Retention is 400 days.',
  ].join('\n');
}

export async function handleTelegramWebhook(request, env) {
  if (!trackingEnabled(env)) return new Response('Tracking unavailable', { status: 503 });
  if (request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== env.TELEGRAM_WEBHOOK_SECRET) return new Response('Unauthorized', { status: 401 });
  const update = await request.json();
  const callback = update.callback_query;
  const message = callback?.message || update.message;
  if (!message || String(message.chat?.id) !== String(env.TELEGRAM_CHAT_ID) || (env.TELEGRAM_THREAD_ID && String(message.message_thread_id) !== String(env.TELEGRAM_THREAD_ID))) return new Response('Ignored');

  if (callback) {
    const match = /^dv:(noop|received|quoted|confirmed|completed|closed):([a-f0-9-]+)$/i.exec(callback.data || '');
    if (!match || !ID_PATTERN.test(match[2])) return new Response('Ignored');
    const [, status, id] = match;
    const lead = await readLead(env, id);
    if (!lead || lead.message_id !== message.message_id) {
      await telegram(env, 'answerCallbackQuery', { callback_query_id: callback.id, text: 'This lead record is unavailable. Check the original quote message.', show_alert: true });
      return new Response('OK');
    }
    if (status !== 'noop' && lead.status !== status) {
      lead.status = status;
      lead.updated_at = new Date().toISOString();
      await saveLead(env, lead);
      if (status === 'completed') {
        // Posted to the crew chat only; nothing is sent to the customer.
        await telegram(env, 'sendMessage', {
          chat_id: env.TELEGRAM_CHAT_ID,
          ...(env.TELEGRAM_THREAD_ID ? { message_thread_id: Number(env.TELEGRAM_THREAD_ID) } : {}),
          reply_to_message_id: message.message_id,
          text: REVIEW_REMINDER,
        }).catch(() => { /* The status is saved; a missed reminder is harmless. */ });
      }
    }
    if (status !== 'noop') {
      // Persisting the status and updating Telegram are separate operations.
      // Retry the keyboard update even when the stored status already matches.
      await telegram(env, 'editMessageReplyMarkup', { chat_id: env.TELEGRAM_CHAT_ID, message_id: message.message_id, reply_markup: leadButtons(id, lead.status) });
    }
    await telegram(env, 'answerCallbackQuery', { callback_query_id: callback.id, text: status === 'noop' ? STATUS_LABELS[lead.status] : `Saved: ${STATUS_LABELS[status]}` });
  } else {
    const command = /^\/leadreport(?:@[a-z0-9_]+)?(?:\s+(\S+))?\s*$/i.exec(message.text || '');
    if (command) {
      await telegram(env, 'sendMessage', {
        chat_id: env.TELEGRAM_CHAT_ID,
        ...(env.TELEGRAM_THREAD_ID ? { message_thread_id: Number(env.TELEGRAM_THREAD_ID) } : {}),
        text: await leadReport(env, command[1] || monthNow()),
      });
    }
  }
  return new Response('OK');
}
