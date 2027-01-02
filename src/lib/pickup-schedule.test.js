import assert from 'node:assert/strict';
import test from 'node:test';
import { availablePickupSlots, centralNow, pickupRequestLabel, pickupSelectionError, structuredScheduleEnd } from './pickup-schedule.js';
const now = new Date('2026-10-04T15:00:00Z');
test('every weekday and weekend offers the full set of one-hour windows', () => {
  for (let day = 5; day <= 24; day++) {
    const date = `2026-10-${String(day).padStart(2,'0')}`;
    const slots = availablePickupSlots(date,now);
    assert.equal(slots.length,13); assert.equal(slots[0].value,'08:00');
    assert.equal(slots.at(-1).label,'8 PM–9 PM Central');
    assert.equal(pickupSelectionError(date,'08:00',now),'');
  }
  assert.ok(pickupSelectionError('2026-10-07','07:00',now));
  assert.ok(pickupSelectionError('2026-10-07','21:00',now));
});
test('Central Time boundaries, daylight saving, malformed dates and elapsed slots', () => {
  assert.equal(centralNow(new Date('2026-10-05T02:00:00Z')).date,'2026-10-04');
  assert.equal(centralNow(new Date('2026-11-01T07:00:00Z')).minutes,60);
  assert.deepEqual(availablePickupSlots('2026-10-03',now),[]);
  assert.deepEqual(availablePickupSlots('2026-02-30',now),[]);
  assert.deepEqual(availablePickupSlots('invalid',now),[]);
  assert.equal(availablePickupSlots('2026-10-04',now)[0].value,'11:00');
  assert.equal(pickupSelectionError('','',now),'');
  assert.ok(pickupSelectionError('','18:00',now));
  assert.ok(pickupSelectionError('2026-10-07','',now));
});

test('only today can request text scheduling once the final start has passed', () => {
  const before = new Date('2026-10-05T00:59:00Z');
  const atEight = new Date('2026-10-05T01:00:00Z');
  const today = '2026-10-04';
  assert.deepEqual(availablePickupSlots(today,before).map(slot=>slot.value),['20:00']);
  assert.ok(pickupSelectionError(today,'',before));
  assert.deepEqual(availablePickupSlots(today,atEight),[]);
  assert.equal(pickupSelectionError(today,'',atEight),'');
  assert.match(pickupRequestLabel(today,'',atEight),/text/i);
  assert.ok(pickupSelectionError(today,'20:00',atEight));
  assert.ok(pickupSelectionError('2026-10-03','',atEight));
  assert.ok(pickupSelectionError('2026-10-05','',atEight));
});

test('rolling three-week cutoff switches between hourly and daypart preferences', () => {
  const monday = new Date('2026-10-05T15:00:00Z');
  assert.equal(structuredScheduleEnd(monday),'2026-10-26');
  assert.equal(availablePickupSlots('2026-10-25',monday).length,13);
  for (const date of ['2026-10-26','2026-10-27','2026-10-29','2026-10-30']) {
    assert.deepEqual(availablePickupSlots(date,monday).map(slot => slot.value),['morning','afternoon','evening']);
    assert.equal(pickupSelectionError(date,'afternoon',monday),'');
    assert.ok(pickupSelectionError(date,'13:00',monday));
    assert.equal(pickupRequestLabel(date,'13:00',monday,{compatible:true}),'Afternoon Central (pending route confirmation)');
  }
  assert.equal(availablePickupSlots('2026-10-26',new Date('2026-10-06T15:00:00Z')).length,13);
  assert.equal(structuredScheduleEnd(new Date('2026-10-12T04:30:00Z')),'2026-11-01');
  assert.equal(structuredScheduleEnd(new Date('2026-12-20T16:00:00Z')),'2027-01-10');
});

test('holidays are open on both sides of the rolling cutoff', () => {
  for (const date of ['2026-11-26','2026-12-24','2026-12-25','2027-01-01','2027-07-04']) {
    assert.equal(pickupSelectionError(date,'morning',now),'');
    assert.equal(pickupRequestLabel(date,'08:00',now,{compatible:true}),'Morning Central (pending route confirmation)');
    const morning = new Date(`${date}T12:00:00Z`);
    assert.equal(availablePickupSlots(date,morning).length,13);
    assert.equal(pickupSelectionError(date,'08:00',morning),'');
  }
  const within = new Date('2026-12-23T19:00:00Z');
  assert.equal(pickupSelectionError('2026-12-25','18:00',within,{compatible:true}),'');
  assert.equal(pickupRequestLabel('2026-12-26','evening',within,{compatible:true}),'Evening Central (pending route confirmation)');
});
