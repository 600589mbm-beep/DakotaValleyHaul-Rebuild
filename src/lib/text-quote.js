// Pre-written text messages for every "Text" button.
//
// The button opens the customer's own messaging app with this message ready to
// send, so each one is written the way the customer would say it, never as an
// instruction from Dakota Valley. Keep messages under 160 plain characters.
import { cities } from '../data/cities.js';
import { counties } from '../data/counties.js';

const PHONE = '+19522325107';

// How a customer would name each job. Services not listed fall back to "junk pickup".
const JOB = {
  'furniture-removal': 'furniture pickup',
  'appliance-recycling': 'appliance pickup',
  'garage-cleanout': 'a garage cleanout',
  'yard-debris': 'yard debris pickup',
  'dumpster-rental': 'a dumpster or trailer rental',
  'mattress-removal': 'mattress pickup',
  'hot-tub-removal': 'hot tub removal',
  'scrap-metal-removal': 'scrap metal pickup',
  'electronics-removal': 'electronics pickup',
  // Nobody should have to send the word "hoarder" to get a price.
  'hoarder-cleanout': 'a cleanout',
  'estate-cleanout': 'an estate cleanout',
  'attic-cleanout': 'an attic cleanout',
  'basement-cleanout': 'a basement cleanout',
  'fence-removal': 'fence removal',
  'shed-removal': 'shed removal',
  'single-item-pickup': 'a single-item pickup',
  'demolition': 'light demolition',
};

export function smsHref(message) {
  return `sms:${PHONE}?&body=${encodeURIComponent(message)}`;
}

export function quoteText({ place = '', service = '', askCity = !place } = {}) {
  const photos = service === 'dumpster-rental' ? 'Here are photos of the spot.' : 'Here are photos of what needs to go.';
  return [
    `Hi Dakota Valley! I'd like a quote for ${JOB[service] || 'junk pickup'}${place ? ` in ${place}` : ''}.`,
    photos,
    // The trailing space lets the customer start typing right away.
    ...(askCity ? ['My city or ZIP: '] : []),
  ].join(' ');
}

// One message per page, so the menu, buttons and footer always agree.
export function quoteSms(pathname = '/') {
  const [section, slug, service] = pathname.split('/').filter(Boolean);
  if ((section === 'cities' || section === 'quote') && cities[slug]) {
    return smsHref(quoteText({ place: cities[slug].name, service }));
  }
  if (section === 'counties' && counties[slug]) {
    return smsHref(quoteText({ place: counties[slug].name, askCity: true }));
  }
  return smsHref(quoteText({ service: section === 'services' ? slug : '' }));
}

export const questionSms = smsHref('Hi Dakota Valley! I have a question: ');
export const addressSms = smsHref('Hi Dakota Valley! Do you pick up at my address? It is: ');
