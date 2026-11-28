import { availablePickupSlots, centralNow, closedHoliday, dateObject, isFuturePreferenceDate, pickupSelectionError } from './pickup-schedule.js';

export function initPickupCalendar(form, now = () => new Date()) {
  const root = form.querySelector('[data-pickup-calendar]');
  if (!root) return null;
  const document = form.ownerDocument;
  const date = form.elements.namedItem('date');
  const time = form.elements.namedItem('pickupTime');
  const days = root.querySelector('[data-calendar-days]');
  const title = root.querySelector('[data-month-title]');
  const prev = root.querySelector('[data-month-prev]');
  const next = root.querySelector('[data-month-next]');
  const clear = root.querySelector('[data-pickup-clear]');
  const status = root.querySelector('[data-pickup-status]');
  const error = root.querySelector('#tg-pickup-error');
  let month = centralNow(now()).date.slice(0, 7);
  const labelDate = value => dateObject(value).toLocaleDateString('en-US', { timeZone:'UTC', weekday:'long', month:'long', day:'numeric', year:'numeric' });
  function renderMonth() {
    const first = dateObject(`${month}-01`);
    title.textContent = first.toLocaleDateString('en-US', {timeZone:'UTC',month:'long',year:'numeric'});
    days.replaceChildren();
    for (let i = 0; i < first.getUTCDay(); i++) days.append(document.createElement('span'));
    const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    for (let day = 1; day <= count; day++) {
      const value = `${month}-${String(day).padStart(2,'0')}`;
      const current = now();
      const slots = availablePickupSlots(value, current);
      const holiday = closedHoliday(value);
      const future = isFuturePreferenceDate(value, current);
      const button = document.createElement('button');
      button.type = 'button'; button.disabled = !slots.length; button.dataset.date = value;
      button.setAttribute('aria-pressed', String(date.value === value));
      const past = value < centralNow(current).date;
      const state = past || holiday ? 'Closed' : future ? 'Request' : slots.length ? (slots[0].value === '18:00' ? '6 PM+' : 'Open') : 'Booked';
      button.setAttribute('aria-label', `${labelDate(value)}: ${past ? 'unavailable, past date' : holiday ? `closed for ${holiday}` : future ? 'request a window, pending route confirmation' : slots.length ? `${slots.length} one-hour preferences` : 'no available hours'}`);
      button.append(String(day));
      const small = document.createElement('small'); small.textContent = state; button.append(small);
      button.addEventListener('click', () => { date.value = value; date.dispatchEvent(new document.defaultView.Event('change', {bubbles:true})); });
      days.append(button);
    }
  }
  function refresh() {
    const current = now();
    date.min = centralNow(current).date;
    const selected = time.value;
    const slots = availablePickupSlots(date.value, current);
    const holiday = closedHoliday(date.value);
    const future = isFuturePreferenceDate(date.value, current);
    time.replaceChildren(new document.defaultView.Option(date.value ? (future ? 'Choose a preferred window' : 'Choose a one-hour time') : 'Choose a date first', ''));
    for (const slot of slots) time.add(new document.defaultView.Option(slot.label, slot.value));
    time.value = slots.some(slot => slot.value === selected) ? selected : '';
    time.disabled = !slots.length;
    time.required = !!date.value;
    clear.hidden = !date.value && !time.value;
    status.textContent = !date.value ? 'Choose a date to see its pickup preferences.' : holiday ? `Pickup is closed for ${holiday}. Choose another date.` : future ? `${labelDate(date.value)}: choose a requested window, pending route confirmation.` : slots.length ? `${labelDate(date.value)}: ${slots.length} one-hour preferences. The crew confirms the pickup after quote approval.` : 'No available hours on this date. Choose an open date on the calendar.';
    if (dateObject(date.value)) month = date.value.slice(0,7);
    error.hidden = true; date.removeAttribute('aria-invalid'); time.removeAttribute('aria-invalid');
    renderMonth();
  }
  function validate() {
    const message = pickupSelectionError(date.value, time.value, now());
    error.textContent = message; error.hidden = !message;
    const invalid = message ? (!date.value || !availablePickupSlots(date.value, now()).length ? date : time) : null;
    for (const input of [date,time]) { if (input === invalid) input.setAttribute('aria-invalid','true'); else input.removeAttribute('aria-invalid'); }
    return invalid;
  }
  date.addEventListener('change', refresh);
  time.addEventListener('change', () => {validate(); clear.hidden = !date.value && !time.value;});
  clear.addEventListener('click', () => {date.value = ''; time.value = ''; refresh(); date.focus();});
  function shiftMonth(offset) {
    const value = dateObject(`${month}-01`); value.setUTCMonth(value.getUTCMonth() + offset); month = value.toISOString().slice(0,7); renderMonth();
  }
  prev.addEventListener('click', () => shiftMonth(-1)); next.addEventListener('click', () => shiftMonth(1));
  form.addEventListener('reset', () => {document.defaultView.setTimeout(refresh,0);});
  root.querySelector('[data-calendar-ui]').hidden = false;
  refresh();
  return { validate, refresh };
}

