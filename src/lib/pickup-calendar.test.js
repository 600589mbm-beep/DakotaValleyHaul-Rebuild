import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { initPickupCalendar } from './pickup-calendar.js';
import { initQuoteForm } from './quote-form.js';
const html = readFileSync(new URL('../../dist/quote/index.html',import.meta.url),'utf8');
function fixture(t) {
  const dom = new JSDOM(html,{url:'https://dakotavalleyjunkremovalservice.com/quote/'});
  t.after(()=>dom.window.close());
  const form = dom.window.document.getElementById('tg-form');
  const field = name=>form.elements.namedItem(name);
  const change = name=>field(name).dispatchEvent(new dom.window.Event('change',{bubbles:true}));
  return {window:dom.window,form,field,change};
}
test('calendar blocks booked weekdays, updates hourly choices, clears stale times and handles months', t => {
  const f = fixture(t);
  const calendar = initPickupCalendar(f.form,()=>new Date('2026-10-04T15:00:00Z'));
  for (const date of ['2026-10-05','2026-10-06','2026-10-08']) assert.equal(f.form.querySelector(`[data-date="${date}"]`).disabled,true);
  assert.equal(f.form.querySelector('[data-date="2026-10-03"] small').textContent,'Closed');
  f.form.querySelector('[data-month-prev]').click();
  assert.match(f.form.querySelector('[data-month-title]').textContent,/September 2026/);
  for (const button of f.form.querySelectorAll('[data-calendar-days] button')) {assert.equal(button.disabled,true);assert.equal(button.querySelector('small').textContent,'Closed');}
  f.form.querySelector('[data-month-next]').click();
  assert.equal(f.form.querySelector('[data-date="2026-10-26"]').disabled,false);
  f.form.querySelector('[data-date="2026-10-30"]').click();
  assert.equal(f.field('pickupTime').options.length,4);
  assert.equal(f.form.querySelector('[data-date="2026-10-30"] small').textContent,'Request');
  assert.match(f.form.querySelector('[data-pickup-status]').textContent,/pending route confirmation/);
  f.form.querySelector('[data-date="2026-10-07"]').click();
  assert.equal(f.field('date').value,'2026-10-07');
  assert.equal(f.field('pickupTime').options.length,14);
  f.field('pickupTime').value='13:00'; assert.equal(calendar.validate(),null);
  f.form.querySelector('[data-date="2026-10-09"]').click();
  assert.equal(f.field('pickupTime').value,''); assert.equal(f.field('pickupTime').options.length,4);
  assert.equal(calendar.validate(),f.field('pickupTime'));
  f.field('pickupTime').value='18:00'; assert.equal(calendar.validate(),null);
  f.field('date').value='2026-10-08'; f.change('date');
  assert.equal(f.field('pickupTime').disabled,true); assert.equal(calendar.validate(),f.field('date'));
  f.form.querySelector('[data-month-next]').click();
  assert.match(f.form.querySelector('[data-month-title]').textContent,/November 2026/);
  assert.equal(f.form.querySelectorAll('[data-calendar-days] button').length,30);
  const thanksgiving=f.form.querySelector('[data-date="2026-11-26"]');
  assert.equal(thanksgiving.disabled,true);
  assert.match(thanksgiving.getAttribute('aria-label'),/closed for Thanksgiving/);
  f.form.querySelector('[data-pickup-clear]').click(); assert.equal(calendar.validate(),null);
  assert.equal(f.field('date').value,''); assert.equal(f.field('pickupTime').value,'');
});
test('a future daypart is submitted with details and unavailable days cannot send', async t => {
  const f = fixture(t);
  f.window.URL.createObjectURL=()=> 'blob:test'; f.window.URL.revokeObjectURL=()=>{};
  const requests=[];
  f.window.fetch=async (url,request)=>{requests.push(request);return {ok:false,status:500,json:async()=>({})};};
  initQuoteForm(f.window.document);
  for (const [name,value] of Object.entries({name:'Test Person',phone:'9525550123',address:'100 Test St',city:'Eagan',details:'Test sofa'})) f.field(name).value=value;
  Object.defineProperty(f.field('photos'),'files',{value:[new f.window.File(['test'],'test.jpg',{type:'image/jpeg'})]}); f.change('photos');
  const future='2099-10-09'; // Friday, well beyond the current date.
  f.field('date').value=future; f.change('date'); f.field('pickupTime').value='evening';
  f.form.dispatchEvent(new f.window.Event('submit',{bubbles:true,cancelable:true}));
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(requests.length,1); assert.equal(requests[0].body.get('date'),future);
  assert.equal(requests[0].body.get('pickupTime'),'evening');
  assert.equal(requests[0].body.get('preferredWindow'),'Evening Central (pending route confirmation)');
  assert.match(requests[0].body.get('details'),/Preferred pickup: 2099-10-09, Evening Central/);
  assert.equal(f.field('date').value,future); assert.equal(f.field('pickupTime').value,'evening');
  f.field('date').value='2000-10-08'; f.change('date');
  f.form.dispatchEvent(new f.window.Event('submit',{bubbles:true,cancelable:true}));
  await new Promise(resolve=>setImmediate(resolve)); assert.equal(requests.length,1);
});

