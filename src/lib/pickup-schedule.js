export const PICKUP_TIME_ZONE = 'America/Chicago';
export const STRUCTURED_SCHEDULE_WEEKS = 3;
// One-hour appointments must finish by the existing 9 PM closing time.
export const PICKUP_HOURS = Object.freeze(Array.from({ length: 13 }, (_, i) => 8 + i));

export const PICKUP_DAYPARTS = Object.freeze([
  { value: 'morning', label: 'Morning', start: 8, end: 12 },
  { value: 'afternoon', label: 'Afternoon', start: 12, end: 17 },
  { value: 'evening', label: 'Evening', start: 17, end: 21 },
]);

export function centralNow(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: PICKUP_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  const get = type => parts.find(part => part.type === type).value;
  return { date: `${get('year')}-${get('month')}-${get('day')}`, minutes: Number(get('hour')) * 60 + Number(get('minute')) };
}

export function dateObject(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const value = new Date(`${date}T12:00:00Z`);
  return Number.isFinite(value.getTime()) && value.toISOString().slice(0, 10) === date ? value : null;
}

export function hourLabel(hour) { return `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}`; }
export function slotLabel(hour) { return `${hourLabel(hour)}–${hourLabel(hour + 1)} Central`; }

export function structuredScheduleEnd(now = new Date()) {
  const day = dateObject(centralNow(now).date);
  day.setUTCDate(day.getUTCDate() + STRUCTURED_SCHEDULE_WEEKS * 7);
  return day.toISOString().slice(0, 10);
}

export function isOpenPickupDate(date, now = new Date()) {
  return Boolean(dateObject(date) && date >= centralNow(now).date);
}

export function isFuturePreferenceDate(date, now = new Date()) {
  return Boolean(dateObject(date) && date >= structuredScheduleEnd(now));
}

export function availablePickupSlots(date, now = new Date()) {
  if (!isOpenPickupDate(date, now)) return [];
  if (isFuturePreferenceDate(date, now)) return PICKUP_DAYPARTS;
  const current = centralNow(now);
  return PICKUP_HOURS
    .filter(hour => date !== current.date || hour * 60 > current.minutes)
    .map(hour => ({ value: `${String(hour).padStart(2, '0')}:00`, label: slotLabel(hour) }));
}

function hourOf(value) {
  return /^(?:0[89]|1[0-9]|20):00$/.test(value) ? Number(value.slice(0, 2)) : null;
}

export function pickupRequestLabel(date, time, now = new Date(), { compatible = false } = {}) {
  if (!isOpenPickupDate(date, now)) return '';
  const slots = availablePickupSlots(date, now);
  // Today's last start has passed. Accept a request without offering an elapsed time.
  if (!slots.length) return time ? '' : 'Arrange by text (no one-hour windows left today)';
  if (!time) return '';
  const future = isFuturePreferenceDate(date, now);
  const exact = slots.find(slot => slot.value === time);
  if (exact) return future ? `${exact.label} Central (pending route confirmation)` : exact.label;
  if (!compatible) return '';

  // A cached form or the native fallback may submit an hour for a future date.
  // Preserve the preference without telling the crew the time was available.
  const hour = hourOf(time);
  const part = future
    ? PICKUP_DAYPARTS.find(option => hour !== null && hour >= option.start && hour < option.end)
    : PICKUP_DAYPARTS.find(option => option.value === time && slots.some(slot => {
      const availableHour = hourOf(slot.value);
      return availableHour !== null && availableHour >= option.start && availableHour < option.end;
    }));
  return part ? `${part.label} Central (pending route confirmation)` : '';
}

export function pickupSelectionError(date, time, now = new Date(), options) {
  if (!date && !time) return '';
  if (!date) return 'Choose a pickup date, or clear the time to arrange it by text.';
  if (!isOpenPickupDate(date, now)) return 'Choose a pickup date that hasn’t passed.';
  if (pickupRequestLabel(date, time, now, options)) return '';
  const future = isFuturePreferenceDate(date, now);
  if (!time) return future ? 'Choose a morning, afternoon, or evening preference.' : 'Choose an available one-hour pickup time.';
  return future ? 'Choose a morning, afternoon, or evening preference.' : 'This hour is unavailable. Choose an available one-hour pickup time.';
}
