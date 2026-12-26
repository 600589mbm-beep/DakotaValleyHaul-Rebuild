import assert from 'node:assert/strict';
import { cities, isLocalCity, localCitySlugs, milesFromBase, LOCAL_RADIUS_MILES } from '../src/data/cities.js';
import { serviceAreaZips } from '../src/data/serviceAreaZips.js';
import { searchServiceAreas, serviceAreaResultMessage } from '../src/lib/serviceAreaSearch.js';

const areas = localCitySlugs.map((slug) => ({ slug, name: cities[slug].name, zipCodes: serviceAreaZips[slug] || [] }));
const slugsFor = (query) => searchServiceAreas(areas, query).matches.map((area) => area.slug);

assert.equal(areas.length, 50, 'The service finder lists every city page inside the pickup area.');
assert.equal(Object.keys(cities).length, 64, 'Pages for farther cities stay online.');
assert.deepEqual(localCitySlugs.slice(0, 3), ['eagan', 'burnsville', 'apple-valley'], 'Nearest cities come first.');
for (const slug of Object.keys(cities)) assert.equal(isLocalCity(slug), milesFromBase(cities[slug]) <= LOCAL_RADIUS_MILES, slug);
for (const slug of ['duluth', 'moorhead', 'bemidji', 'rochester', 'st-cloud']) assert.ok(!isLocalCity(slug), `${slug} is beyond the pickup area.`);
for (const area of areas) {
  assert.ok(area.zipCodes.length, `${area.name} needs at least one verified ZIP hint.`);
  assert.ok(area.zipCodes.every((zip) => /^\d{5}$/.test(zip)), `${area.name} has an invalid ZIP.`);
  assert.ok(slugsFor(area.name).includes(area.slug), `${area.name} must remain searchable by name.`);
}
assert.deepEqual(slugsFor('55124'), ['apple-valley']);
assert.deepEqual(slugsFor('55124-1234'), ['apple-valley']);
assert.deepEqual(slugsFor('  APPLE VALLEY, MN  '), ['apple-valley']);
assert.deepEqual(slugsFor('Saint Paul').sort(), ['south-st-paul', 'st-paul', 'west-st-paul']);
assert.deepEqual(slugsFor('st.paul').sort(), ['south-st-paul', 'st-paul', 'west-st-paul']);
assert.deepEqual(slugsFor('West Saint Paul'), ['west-st-paul']);
assert.deepEqual(slugsFor('55118').sort(), ['mendota-heights', 'west-st-paul']);
assert.deepEqual(slugsFor('55075'), ['south-st-paul']);
assert.deepEqual(slugsFor('St. Louis Park Minnesota'), ['st-louis-park']);
assert.deepEqual(slugsFor('55122'), ['eagan']);
assert.deepEqual(slugsFor('55435').sort(), ['bloomington', 'edina']);
assert.deepEqual(slugsFor('90210'), []);
assert.deepEqual(slugsFor('Duluth'), []);
assert.deepEqual(slugsFor('not-a-city'), []);
assert.equal(searchServiceAreas(areas, '5512').kind, 'incomplete-zip');
assert.match(serviceAreaResultMessage(searchServiceAreas(areas, '5512')), /5-digit ZIP/);
assert.match(serviceAreaResultMessage(searchServiceAreas(areas, '90210')), /No city pages found/);
assert.match(serviceAreaResultMessage(searchServiceAreas(areas, '55124')), /1 city found/);
// Both Clear and All cities reset the input to this empty-query state.
assert.equal(searchServiceAreas(areas, '').matches.length, 50);
assert.equal(searchServiceAreas(areas, '   ').matches.length, 50);
assert.match(serviceAreaResultMessage(searchServiceAreas(areas, '')), /all 50 Minnesota cities/);
console.log('Service-area search passed: 50 cities, ZIP/ZIP+4, shared ZIPs, city aliases, empty states and reset.');
