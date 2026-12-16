import { canonicalPath, captureAttribution, cleanAttribution, markVisitReported, randomId, safeSitePath } from './lead-attribution.js';

const EVENTS = new Set(['profile_landing', 'quote_form_started', 'quote_form_submitted', 'quote_form_partial', 'quote_form_failed', 'quote_helper_opened', 'pricing_view', 'sms_click', 'phone_click', 'reviews_click', 'city_click', 'county_click', 'service_click', 'guide_click']);
const CONTACT_EVENTS = new Set(['phone_click', 'sms_click', 'quote_form_started']);

export function safeEventProps(props = {}) {
  const result = {};
  if (['full', 'quick'].includes(props.step)) result.step = props.step;
  if (['received', 'partial', 'failed'].includes(props.delivery)) result.delivery = props.delivery;
  if (props.target_path) result.target_path = safeSitePath(props.target_path);
  return result;
}

function internalTest(view) {
  const setting = new view.URLSearchParams(view.location.search).get('dv_internal');
  try {
    if (setting === '1') view.sessionStorage.setItem('dv_internal', '1');
    if (setting === '0') view.sessionStorage.removeItem('dv_internal');
    return view.sessionStorage.getItem('dv_internal') === '1';
  } catch { return setting === '1'; }
}

// Actions carry only a fresh event ID and channel. Links, form contents, session
// IDs and paths are unnecessary for measuring how often a contact option is used.
async function measureEvent(root, view, action) {
  if (internalTest(view) || (action && root.prerendering)) return;
  const endpoint = root.getElementById('dv-tracking-config')?.dataset.endpoint;
  if (!endpoint) return;
  try {
    const attribution = captureAttribution(view);
    const first = !action && !attribution.reported;
    const { source, medium, campaign } = attribution;
    const payload = action ? {
      event: action, action_id: randomId(view), source, medium, campaign,
    } : {
      event: first ? 'visit' : 'pageview', ...cleanAttribution(attribution),
      view_id: randomId(view), page_path: canonicalPath(view),
    };
    if (first && attribution.campaign === 'google_business_profile') view.dvTrack('profile_landing');
    const response = await view.fetch(`${endpoint.replace(/\/$/, '')}/events`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload), keepalive: true, referrerPolicy: 'no-referrer',
    });
    if (first && (await response.json())?.recorded === true && view.__dvAttribution?.session_id === attribution.session_id) {
      markVisitReported(view);
    }
  } catch { /* Analytics must never prevent a quote or navigation. */ }
}

export function initLeadTracking(root = document) {
  const view = root.defaultView;
  if (!view || view.__dvTrackingInitialized) return;
  view.__dvTrackingInitialized = true;
  view.dataLayer = view.dataLayer || [];
  view.dvTrack = (event, raw = {}) => {
    if (!EVENTS.has(event)) return;
    if (CONTACT_EVENTS.has(event)) void measureEvent(root, view, event);
    const props = safeEventProps(raw);
    view.dataLayer.push({ event: `dv_${event}`, ...props });
    try { view.dispatchEvent(new view.CustomEvent(`dv:${event}`, { detail: props })); } catch { /* optional analytics */ }
    try { view.gtag?.('event', event, props); } catch { /* optional analytics */ }
    try {
      if (event === 'quote_form_submitted' && props.step === 'full') view.fbq?.('track', 'Lead', { content_name: 'Written quote request', ...props });
      else if (event === 'sms_click' || event === 'phone_click') view.fbq?.('track', 'Contact', { contact_method: event === 'sms_click' ? 'sms' : 'phone' });
      else view.fbq?.('trackCustom', `DV_${event}`, props);
    } catch { /* optional analytics */ }
  };
  const measure = () => measureEvent(root, view);
  if (root.prerendering) root.addEventListener('prerenderingchange', measure, { once: true });
  else measure();
  // A back/forward cache restore displays an existing document without running init again.
  view.addEventListener('pageshow', (event) => { if (event.persisted) measure(); });
  root.addEventListener('click', (event) => {
    const link = event.target.closest?.('a[href], [data-track]');
    if (!link) return;
    const href = link.getAttribute('href') || '';
    const named = link.getAttribute('data-track');
    const eventName = named || (href.startsWith('sms:') ? 'sms_click' : href.startsWith('tel:') ? 'phone_click' : '');
    if (!eventName) return;
    let targetPath;
    if (href.startsWith('/') && !href.startsWith('//')) targetPath = safeSitePath(href);
    view.dvTrack(eventName, targetPath ? { target_path: targetPath } : {});
  }, true);
  const pricing = root.getElementById('pricing-preview');
  if (pricing && view.IntersectionObserver) {
    const observer = new view.IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) { view.dvTrack('pricing_view'); observer.disconnect(); }
    }, { threshold: 0.4 });
    observer.observe(pricing);
  }
}
