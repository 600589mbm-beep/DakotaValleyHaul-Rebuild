export const PICKUP_TIME_ZONE = 'America/Chicago';
export const STRUCTURED_SCHEDULE_WEEKS = 3;
// One-hour appointments must finish by the existing 9 PM closing time.
export const WEEKLY_PICKUP_HOURS = Object.freeze({ 0: [8, 21], 1: null, 2: null, 3: [8, 21], 4: null, 5: [18, 21], 6: [8, 21] });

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

export function availablePickupSlots(date, now = new Date()) {
  const day = dateObject(date);
  const current = centralNow(now);
  if (!day || date < current.date) return [];
  const hours = date < structuredScheduleEnd(now) ? WEEKLY_PICKUP_HOURS[day.getUTCDay()] : [8, 21];
  if (!hours) return [];
  return Array.from({ length: hours[1] - hours[0] }, (_, index) => hours[0] + index)
    .filter(hour => date !== current.date || hour * 60 > current.minutes)
    .map(hour => ({ value: `${String(hour).padStart(2, '0')}:00`, label: slotLabel(hour) }));
}

export function pickupSelectionError(date, time, now = new Date()) {
  if (!date && !time) return '';
  if (!date) return 'Choose a pickup date, or clear the time to arrange it by text.';
  const slots = availablePickupSlots(date, now);
  if (!slots.length) return 'This date has no available hours. Choose an open date on the calendar.';
  if (!time) return 'Choose an available one-hour pickup time.';
  return slots.some(slot => slot.value === time) ? '' : 'This hour is unavailable. Choose an available one-hour pickup time.';
}

