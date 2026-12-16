// Only recognized campaign values and site-owned canonical paths are retained.
// Never store a full URL, search term, referrer URL, or customer form value.
export const ATTRIBUTION_KEY = 'dv_attribution_v1';
export const PENDING_LEAD_KEY = 'dv_pending_lead_v1';
const PARTIAL_LEAD_KEY = 'dv_partial_lead_v1';
const SESSION_MS = 30 * 60 * 1000;
export const ID_PATTERN = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

export function safeSitePath(value) {
  const path = String(value || '').split(/[?#]/)[0];
  return /^\/(?:[a-z-]+\/){0,3}$/.test(path) && path.length <= 180 ? path : '/';
}

export function cleanAttribution(value = {}) {
  const source = ['google', 'bing', 'facebook', 'direct', 'other'].includes(value.source) ? value.source : 'direct';
  const medium = ['organic', 'referral', 'paid', 'none'].includes(value.medium) ? value.medium : 'none';
  return {
    source,
    medium,
    campaign: source === 'google' && medium === 'organic' && value.campaign === 'google_business_profile' ? 'google_business_profile' : '',
    landing_path: safeSitePath(value.landing_path),
    session_id: ID_PATTERN.test(value.session_id || '') ? value.session_id : '',
  };
}

export function randomId(view = globalThis) {
  if (view.crypto?.randomUUID) return view.crypto.randomUUID();
  const bytes = new Uint8Array(16);
  view.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  return [...bytes].map((byte, index) => ([4, 6, 8, 10].includes(index) ? '-' : '') + byte.toString(16).padStart(2, '0')).join('');
}

function readStorage(view, key) {
  try { return JSON.parse(view.sessionStorage.getItem(key) || 'null'); } catch { return null; }
}
function writeStorage(view, key, value) {
  try { view.sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* private browsing must not block a quote */ }
}

export function canonicalPath(view) {
  try {
    const url = new view.URL(view.document.querySelector('link[rel="canonical"]')?.href);
    return safeSitePath(url.pathname);
  } catch { return '/'; }
}

// Only read recognized campaign markers. Never retain click IDs, search terms or raw UTMs.
function entryChannel(view) {
  // A static city redirect changes document.referrer to our own domain.
  // Carry one recognized search engine through that one hop, never a raw URL.
  const handoff = readStorage(view, 'dv_city_entry');
  if (handoff) {
    try { view.sessionStorage.removeItem('dv_city_entry'); } catch { /* optional */ }
  }
  const query = new view.URLSearchParams(view.location.search);
  const source = (query.get('utm_source') || '').toLowerCase();
  const medium = (query.get('utm_medium') || '').toLowerCase();
  const googleAd = ['gclid', 'dclid', 'gbraid', 'wbraid', 'gad_source', 'gad_campaignid'].some(key => query.has(key));
  const bingAd = query.has('msclkid');
  const paid = /^(?:cpc|ppc|cpm|cpa|cpv|display|retargeting|paid.*|.*[_ -]paid)$/.test(medium);
  if (googleAd || bingAd || paid) {
    return { source: googleAd ? 'google' : bingAd ? 'bing' : ['google', 'bing', 'facebook'].includes(source) ? source : 'other', medium: 'paid' };
  }
  if (medium === 'organic' && ['google', 'bing'].includes(source)) {
    const campaign = source === 'google' && query.get('utm_campaign') === 'google_business_profile' ? 'google_business_profile' : '';
    return { source, medium, campaign };
  }
  if (medium && medium !== 'organic') return { source: 'other', medium: 'referral' };
  if (handoff && handoff.path === canonicalPath(view) &&
      ['google', 'bing'].includes(handoff.engine) &&
      handoff.at <= Date.now() && Date.now() - handoff.at < 60000) {
    return { source: handoff.engine, medium: 'organic' };
  }
  try {
    const ref = new view.URL(view.document.referrer);
    if (ref.origin !== view.location.origin) {
      // Keep mail, docs, maps and Google-like hostnames out of search.
      if (/^(?:www\.|m\.)?google\.(?:com|ca|co\.uk|com\.mx|com\.au|de|fr|co\.in|co\.jp)$/.test(ref.hostname)) return { source: 'google', medium: 'organic' };
      if (/^(?:www\.|m\.)?bing\.com$/.test(ref.hostname)) return { source: 'bing', medium: 'organic' };
      if (/(^|\.)facebook\.com$/.test(ref.hostname)) return { source: 'facebook', medium: 'referral' };
      return { source: 'other', medium: 'referral' };
    }
  } catch { /* empty referrer */ }
  return { source: 'direct', medium: 'none' };
}

export function captureAttribution(view, now = Date.now()) {
  // A document's referrer and campaign tags describe its original entry only.
  // A quote submit or back/forward restore must not replay those signals or
  // consume the one-time city redirect intended for a different document.
  const current = view.__dvAttribution;
  const channel = current ? { source: 'direct', medium: 'none' } : entryChannel(view);
  const stored = readStorage(view, ATTRIBUTION_KEY);
  const cached = current && (!stored || current.last_seen > stored.last_seen) ? current : stored;
  const newCampaign = (channel.medium === 'organic' || channel.medium === 'paid') &&
    (channel.source !== cached?.source || channel.medium !== cached?.medium ||
      (channel.campaign || '') !== (cached?.campaign || ''));
  if (!newCampaign && cached && ID_PATTERN.test(cached.session_id || '') && now - cached.last_seen < SESSION_MS) {
    const record = { ...cleanAttribution(cached), last_seen: now, reported: Boolean(cached.reported) };
    view.__dvAttribution = record;
    writeStorage(view, ATTRIBUTION_KEY, record);
    return record;
  }
  const record = { ...cleanAttribution({ ...channel, landing_path: canonicalPath(view), session_id: randomId(view) }), last_seen: now, reported: false };
  view.__dvAttribution = record;
  writeStorage(view, ATTRIBUTION_KEY, record);
  return record;
}

export function markVisitReported(view) {
  // A delayed response for a previous page cannot acknowledge a new session.
  const record = view.__dvAttribution;
  if (!record) return;
  const stored = readStorage(view, ATTRIBUTION_KEY);
  if (stored && stored.session_id !== record.session_id) return;
  record.reported = true;
  writeStorage(view, ATTRIBUTION_KEY, { ...record, last_seen: Math.max(record.last_seen, stored?.last_seen || 0) });
}

export function pendingLeadId(view) {
  const saved = view.__dvPendingLead || readStorage(view, PENDING_LEAD_KEY);
  const id = ID_PATTERN.test(saved || '') ? saved : randomId(view);
  view.__dvPendingLead = id;
  writeStorage(view, PENDING_LEAD_KEY, id);
  return id;
}

export function clearPendingLead(view) {
  delete view.__dvPendingLead;
  delete view.__dvPartialLead;
  try {
    view.sessionStorage.removeItem(PENDING_LEAD_KEY);
    view.sessionStorage.removeItem(PARTIAL_LEAD_KEY);
  } catch { /* optional persistence */ }
}

export function markPendingLeadPartial(view) {
  const id = pendingLeadId(view);
  view.__dvPartialLead = id;
  writeStorage(view, PARTIAL_LEAD_KEY, id);
}

export function hasPartialPendingLead(view) {
  const partial = view.__dvPartialLead || readStorage(view, PARTIAL_LEAD_KEY);
  const pending = view.__dvPendingLead || readStorage(view, PENDING_LEAD_KEY);
  return ID_PATTERN.test(partial || '') && partial === pending;
}

export function attributionDetails(attribution, leadId) {
  const data = cleanAttribution(attribution);
  return [
    '[Website lead reference]',
    `Lead ID: ${ID_PATTERN.test(leadId || '') ? leadId : 'unavailable'}`,
    `Source: ${data.source} / ${data.medium}`,
    `Campaign: ${data.campaign || 'none'}`,
    `Landing page: ${data.landing_path}`,
  ].join('\n');
}
