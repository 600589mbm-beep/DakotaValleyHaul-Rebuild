import { availablePickupSlots, centralNow, dateObject, isFuturePreferenceDate, pickupSelectionError } from './pickup-schedule.js';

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
  const view = document.defaultView;
  let clock = centralNow(now());
  let month = clock.date.slice(0, 7);
  const labelDate = value => dateObject(value).toLocaleDateString('en-US', { timeZone:'UTC', weekday:'long', month:'long', day:'numeric', year:'numeric' });
  function renderMonth() {
    const first = dateObject(`${month}-01`);
    title.textContent = first.toLocaleDateString('en-US', {timeZone:'UTC',month:'long',year:'numeric'});
    days.replaceChildren();
    for (let i = 0; i < first.getUTCDay(); i++) days.append(document.createElement('span'));
    const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    for (let day = 1; day <= count; day++) {
      const value = `${month}-${String(day).padStart(2,'0')}`;
      const past = value < clock.date;
      const button = document.createElement('button');
      button.type = 'button';
      button.disabled = past;
      button.dataset.date = value;
      button.setAttribute('aria-pressed', String(!past && date.value === value));
      if (value === clock.date) button.setAttribute('aria-current', 'date');
      button.setAttribute('aria-label', `${labelDate(value)}, ${past ? 'unavailable, past date' : 'open for pickup requests'}`);
      button.append(String(day));
      const small = document.createElement('small');
      small.textContent = past ? '✓' : 'Open';
      button.append(small);
      button.addEventListener('click', () => { date.value = value; date.dispatchEvent(new view.Event('change', {bubbles:true})); });
      days.append(button);
    }
  }
  function refresh({ followSelection = true } = {}) {
    const current = now();
    clock = centralNow(current);
    date.min = clock.date;
    const selected = time.value;
    const slots = availablePickupSlots(date.value, current);
    const future = isFuturePreferenceDate(date.value, current);
    const byText = date.value === clock.date && !slots.length;
    const placeholder = byText ? 'Arrange by text' : !slots.length ? 'Choose an open date'
      : future ? 'Choose a preferred window' : 'Choose a one-hour time';
    time.replaceChildren(new view.Option(placeholder, ''));
    for (const slot of slots) time.add(new view.Option(slot.label, slot.value));
    time.value = slots.some(slot => slot.value === selected) ? selected : '';
    time.disabled = !slots.length;
    time.required = !time.disabled;
    clear.hidden = !date.value && !time.value;

    if (!date.value) status.textContent = 'Choose a date to see pickup times.';
    else if (byText) status.textContent = 'The last one-hour window for today has already started. Send your request and we’ll text you the next available time.';
    else if (!slots.length) status.textContent = 'That date has passed. Choose today or a later date.';
    else if (future) status.textContent = `Choose a window for ${labelDate(date.value)}, pending route confirmation.`;
    else status.textContent = `Choose a one-hour window for ${labelDate(date.value)}.`;

    if (followSelection && dateObject(date.value)) month = date.value.slice(0,7);
    error.hidden = true; date.removeAttribute('aria-invalid'); time.removeAttribute('aria-invalid');
    renderMonth();
  }
  // Keep a tab left open or restored from history in sync with Central Time.
  function syncClock() {
    if (form.hasAttribute('aria-busy')) return;
    const current = centralNow(now());
    const dayChanged = current.date !== clock.date;
    const hourChanged = Math.floor(current.minutes / 60) !== Math.floor(clock.minutes / 60);
    if (!dayChanged && !(hourChanged && date.value === current.date)) return;
    if (dayChanged && month === clock.date.slice(0,7)) month = current.date.slice(0,7);
    refresh({ followSelection: false });
  }
  function validate() {
    const message = pickupSelectionError(date.value, time.value, now());
    error.textContent = message; error.hidden = !message;
    const invalid = message ? (!date.value || !availablePickupSlots(date.value, now()).length ? date : time) : null;
    for (const input of [date,time]) { if (input === invalid) input.setAttribute('aria-invalid','true'); else input.removeAttribute('aria-invalid'); }
    return invalid;
  }
  date.addEventListener('change', () => refresh());
  time.addEventListener('change', () => {validate(); clear.hidden = !date.value && !time.value;});
  clear.addEventListener('click', () => {date.value = ''; time.value = ''; refresh(); date.focus();});
  function shiftMonth(offset) {
    const value = dateObject(`${month}-01`); value.setUTCMonth(value.getUTCMonth() + offset); month = value.toISOString().slice(0,7); renderMonth();
  }
  prev.addEventListener('click', () => shiftMonth(-1)); next.addEventListener('click', () => shiftMonth(1));
  form.addEventListener('reset', () => {view.setTimeout(refresh,0);});
  view.addEventListener('pageshow', syncClock);
  document.addEventListener('visibilitychange', syncClock);
  // Central hour boundaries align with UTC hours, including daylight-saving changes.
  function scheduleHourChange() {
    view.setTimeout(() => {
      syncClock();
      scheduleHourChange();
    }, 3_600_000 - (now().getTime() % 3_600_000));
  }
  scheduleHourChange();
  root.querySelector('[data-calendar-ui]').hidden = false;
  refresh();
  return { validate, refresh };
}

