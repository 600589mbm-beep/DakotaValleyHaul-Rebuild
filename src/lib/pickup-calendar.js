import { availablePickupSlots, centralNow, dateObject, pickupSelectionError } from './pickup-schedule.js';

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
    prev.disabled = month <= centralNow(now()).date.slice(0, 7);
    days.replaceChildren();
    for (let i = 0; i < first.getUTCDay(); i++) days.append(document.createElement('span'));
    const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    for (let day = 1; day <= count; day++) {
      const value = `${month}-${String(day).padStart(2,'0')}`;
      const slots = availablePickupSlots(value, now());
      const button = document.createElement('button');
      button.type = 'button'; button.disabled = !slots.length; button.dataset.date = value;
      button.setAttribute('aria-pressed', String(date.value === value));
      const past = value < centralNow(now()).date;
      const state = past ? 'Past' : slots.length ? (dateObject(value).getUTCDay() === 5 ? '6 PM+' : 'Open') : 'Booked';
      button.setAttribute('aria-label', `${labelDate(value)}: ${past ? 'past date' : slots.length ? `${slots.length} available one-hour appointments` : 'no available hours'}`);
      button.append(String(day));
      const small = document.createElement('small'); small.textContent = state; button.append(small);
      button.addEventListener('click', () => { date.value = value; date.dispatchEvent(new document.defaultView.Event('change', {bubbles:true})); });
      days.append(button);
    }
  }
  function refresh() {
    date.min = centralNow(now()).date;
    const selected = time.value;
    const slots = availablePickupSlots(date.value, now());
    time.replaceChildren(new document.defaultView.Option(date.value ? 'Choose a one-hour time' : 'Choose a date first', ''));
    for (const slot of slots) time.add(new document.defaultView.Option(slot.label, slot.value));
    time.value = slots.some(slot => slot.value === selected) ? selected : '';
    time.disabled = !slots.length;
    time.required = !!date.value;
    clear.hidden = !date.value && !time.value;
    status.textContent = !date.value ? 'Choose an open date to see its available hours.' : slots.length ? `${labelDate(date.value)}: ${slots.length} one-hour appointments available.` : 'No available hours on this date. Choose an open date on the calendar.';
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

