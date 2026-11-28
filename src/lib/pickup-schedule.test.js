import assert from 'node:assert/strict';
import test from 'node:test';
import { availablePickupSlots, centralNow, closedHoliday, pickupRequestLabel, pickupSelectionError, structuredScheduleEnd } from './pickup-schedule.js';
const now = new Date('2026-10-04T15:00:00Z');
test('weekly capacity, Friday boundary and one-hour closing boundary', () => {
  for (const date of ['2026-10-05','2026-10-06','2026-10-08']) assert.deepEqual(availablePickupSlots(date,now),[]);
  for (const date of ['2026-10-07','2026-10-10','2026-10-11']) {
    const slots = availablePickupSlots(date,now);
    assert.equal(slots.length,13); assert.equal(slots[0].value,'08:00');
    assert.equal(slots.at(-1).label,'8 PM–9 PM Central');
  }
  assert.deepEqual(availablePickupSlots('2026-10-09',now).map(slot=>slot.value),['18:00','19:00','20:00']);
  assert.ok(pickupSelectionError('2026-10-09','17:00',now));
  assert.equal(pickupSelectionError('2026-10-09','18:00',now),'');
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

test('rolling three-week cutoff offers preferences rather than hourly availability', () => {
  const monday = new Date('2026-10-05T15:00:00Z');
  assert.equal(structuredScheduleEnd(monday),'2026-10-26');
  assert.deepEqual(availablePickupSlots('2026-10-19',monday),[]);
  assert.equal(availablePickupSlots('2026-10-23',monday)[0].value,'18:00');
  for (const date of ['2026-10-26','2026-10-27','2026-10-29','2026-10-30']) {
    assert.deepEqual(availablePickupSlots(date,monday).map(slot => slot.value),['morning','afternoon','evening']);
    assert.equal(pickupSelectionError(date,'afternoon',monday),'');
    assert.ok(pickupSelectionError(date,'13:00',monday));
    assert.equal(pickupRequestLabel(date,'13:00',monday,{compatible:true}),'Afternoon Central (pending route confirmation)');
  }
  assert.deepEqual(availablePickupSlots('2026-10-26',new Date('2026-10-06T15:00:00Z')),[]);
  assert.equal(structuredScheduleEnd(new Date('2026-10-12T04:30:00Z')),'2026-11-01');
  assert.equal(structuredScheduleEnd(new Date('2026-12-20T16:00:00Z')),'2027-01-10');
});


test('holiday closures win on both sides of the rolling cutoff and recur correctly', () => {
  assert.equal(closedHoliday('2026-11-26'),'Thanksgiving');
  assert.equal(closedHoliday('2027-11-25'),'Thanksgiving');
  assert.equal(closedHoliday('2027-11-18'),null);
  for (const date of ['2026-11-26','2026-12-24','2026-12-25','2027-01-01','2027-07-04']) {
    assert.deepEqual(availablePickupSlots(date,now),[]);
    assert.match(pickupSelectionError(date,'morning',now),/Pickup is closed/);
    assert.equal(pickupRequestLabel(date,'08:00',now,{compatible:true}),'');
  }
  const within = new Date('2026-12-23T19:00:00Z');
  assert.deepEqual(availablePickupSlots('2026-12-25',within),[]);
  assert.ok(pickupSelectionError('2026-12-25','18:00',within,{compatible:true}));
  assert.equal(pickupRequestLabel('2026-12-26','evening',within,{compatible:true}),'Evening Central (pending route confirmation)');
});
