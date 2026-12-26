import { PRICE_RANGE } from './servicePolicy.js';
import { cities, localCitySlugs } from './cities.js';
// Shared JSON-LD LocalBusiness node. Every page whose Service schema points at
// provider {'@id': `${SITE}/#business`} embeds this node in its own @graph so
// crawlers can read complete business details without fetching another page.
// Single source of truth: edit NAP/hours/links here and every page updates.
// City coordinates belong to a Service's areaServed, never this business node.

export const SITE = 'https://dakotavalleyjunkremovalservice.com';
export const BUSINESS_ID = `${SITE}/#business`;

export const SAME_AS = [
  'https://www.facebook.com/dakotavalleyjunkremoval',
  'https://www.yelp.com/biz/dakota-valley-junk-removal-saint-paul',
];

export const businessNode = {
  '@type': 'LocalBusiness',
  '@id': BUSINESS_ID,
  name: 'Dakota Valley Junk Removal',
  url: SITE,
  telephone: '+1-952-232-5107',
  email: 'info@dakotavalleyjunkremovalservice.com',
  priceRange: PRICE_RANGE,
  image: `${SITE}/og-card.png`,
  address: {
    '@type': 'PostalAddress',
    streetAddress: '1964 Rahncliff Ct, Ste 200, #22342',
    addressLocality: 'Eagan',
    addressRegion: 'MN',
    postalCode: '55122',
    addressCountry: 'US',
  },
  // Matches the pin on the Google Business Profile.
  geo: { '@type': 'GeoCoordinates', latitude: 44.7892178, longitude: -93.2047456 },
  hasMap: 'https://maps.google.com/maps?cid=16566525764077431698',
  areaServed: localCitySlugs.slice(0, 14).map((slug) => ({ '@type': 'City', name: `${cities[slug].name}, MN` })),
  foundingDate: '2023',
  sameAs: SAME_AS,
  openingHoursSpecification: {
    '@type': 'OpeningHoursSpecification',
    // All 7 days — confirmed by owner 2026-05-22.
    dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    opens: '08:00',
    closes: '21:00',
  },
};
