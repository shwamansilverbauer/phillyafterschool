// Events from listings (step B1) in a browser: on a phone, an event's page counted once a tab by the site alone, its
// calendar file, and a map that loads nothing until it's asked for; the bulletin's month, filters and distances; what a
// manager changed or cancelled showing at once; and the Events tab: posting one, what was typed kept after a refusal,
// the free limit, changing and cancelling. Made-up events (tests/lib/events.mjs) and claims made in the test database
// only.
import { openPart } from '../lib/managers.mjs';
import { test, ok, eq, deepEq, includes, excludes, someone } from '../lib/harness.mjs';
import { OPEN, LATE, OFF, MADE, MJ_CAMP as CAMP, plus, today } from '../lib/events.mjs';

const flat = s => s.replace(/\s+/g, ' ').trim();
const hits = (site, id, k) => +site.sql(`SELECT COALESCE(SUM(n), 0) AS n FROM event_hits WHERE event = '${id}' AND k = '${k}'`)[0].n;
const until = async (fn, what) => { for (let i = 0; i < 60; i++) { if (await fn()) return; await new Promise(r => setTimeout(r, 50)); } ok(false, what); };

test('events in a browser: on a phone, an event’s page is counted once a tab, its file is counted when it’s taken, and the map asks nobody for anything until it’s tapped', async (ctx) => {
  const { site } = ctx, b = await ctx.browser(), t = await b.context(site, { mobile: true });
  try {
    await t.ctx.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));   // the page counts nothing for a browser a script drives
    const was = hits(site, OPEN.id, 'view'), page = await t.open(`/bulletin/${OPEN.slug}/`, 'load');
    eq(await page.locator('h1').innerText(), OPEN.title.toUpperCase()); includes(flat(await page.locator('main').innerText()), 'Not needed. Just come.');
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing wider than the phone');
    await until(() => hits(site, OPEN.id, 'view') === was + 1, 'the view is counted'); await page.reload({ waitUntil: 'load' }); eq(hits(site, OPEN.id, 'view'), was + 1, 'once a tab');
    const file = page.waitForEvent('download'); await page.getByRole('link', { name: 'Add to my calendar' }).click(); includes((await file).suggestedFilename(), '.ics'); await until(() => hits(site, OPEN.id, 'file') > 0, 'the file is counted');
    eq(t.outside.filter(u => /openstreetmap/.test(u)).length, 0, 'no map asked for yet');
    await page.getByRole('button', { name: 'Show the map' }).click(); await page.locator('.leaflet-container').waitFor(); ok(t.outside.some(u => /openstreetmap/.test(u)), 'now it is');
    ok(!t.outside.some(u => u.includes(OPEN.id)), 'no other site hears the event’s id by itself'); eq(t.errors.length, 0, t.errors.join(' | '));
    // A cancelled one says so, with nothing to add to a calendar.
    await t.open(`/bulletin/${OFF.slug}/`, 'load'); ok(await page.locator('[data-ev-gone]').first().isVisible()); eq(await page.getByRole('link', { name: 'Add to my calendar' }).count(), 0);
  } finally { await t.close(); }
});

test('events in a browser: the bulletin by month and by day, its filters in the address, and how far each one is with the days kept in order', async (ctx) => {
  const { site } = ctx, b = await ctx.browser(), t = await b.context(site, {});
  try {
    const page = await t.open('/bulletin/'), shown = async () => (await page.locator('a.row-event:visible h3').allInnerTexts()).map(flat);
    const all = await shown(); ok(all.includes('Winter Open House') && all.some(x => x.startsWith('Fall Recital')), all.join(', ')); ok(!all.includes('An event gone by'));
    const month = page.locator('[data-ev-month]'); includes(flat(await month.innerText()), 'November 2026'); includes(await month.innerText(), 'Winter Open House'); excludes(await month.innerText(), 'Fall Recital', 'a cancelled one is off the month');
    await page.getByRole('button', { name: /^Filters/ }).click(); await page.locator('#ekind-night-out').click();
    deepEq(await shown(), ['Parents’ Night Out']); includes(page.url(), 'ekind=night-out'); excludes(await month.innerText(), 'Winter Open House', 'the month follows the filters');
    await t.open('/bulletin/?ekind=night-out'); deepEq(await shown(), ['Parents’ Night Out'], 'and so does the address');
    await t.open('/bulletin/?when=weekend'); deepEq(await shown(), ['Winter Open House'], 'this weekend');
    await t.open('/bulletin/?near=queen-village'); await page.locator('.mi-pill').first().waitFor(); deepEq(await shown(), all, 'the days keep their order'); includes(flat(await page.locator('.focus-on').innerText()), 'Closest first each day, from Queen Village');
    await t.open('/'); await t.open('/bulletin/'); eq(await page.locator('.mi-pill').count(), 0, 'a link’s neighborhood isn’t kept on the device');
    eq(t.errors.length, 0, t.errors.join(' | '));
  } finally { await t.close(); }
});

test('events in a browser: what a manager changed shows on the page, the bulletin and the listing at once, and so does a cancel', async (ctx) => {
  const { site, api } = ctx, m = api().as(someone('evw').replace('@example.test', '@made-institute.com'), 'Robin', 'Vale'), b = await ctx.browser(), t = await b.context(site, {});
  try {
    await m.okay('POST', 'claim_add', { listing: MADE }); site.eventLive(LATE);
    const edit = { listing: MADE, id: LATE.id, title: LATE.title, kind: LATE.kind, topics: LATE.topics, date: LATE.date, start: '16:00', end: '17:30', where: 'ours', at: 0, ages: LATE.ages, cost: 'free', signup: 'none', link: '', note: '' };
    await m.okay('POST', 'event_save', edit);
    const page = await t.open(`/bulletin/${LATE.slug}/`); await page.locator('[data-ev-changed]').first().waitFor({ state: 'visible' });
    includes(flat(await page.locator('.spot').innerText()), '4 to 5:30 pm'); ok(!(await page.getByRole('link', { name: 'Add to my calendar' }).isVisible()), 'no file with the old time');
    await t.open('/bulletin/'); const row = page.locator(`#${LATE.id}`); await row.locator('.ev-new').waitFor(); includes(flat(await row.innerText()), '4 to 5:30 pm');
    await m.okay('POST', 'event_cancel', { listing: MADE, id: LATE.id });
    await t.open(`/bulletin/${LATE.slug}/`); await page.locator('[data-ev-gone]').first().waitFor({ state: 'visible' });
    await t.open('/programs/' + MADE.slice(2) + '/'); await page.locator('#events .ev-gone').first().waitFor({ state: 'visible' });
    eq(t.errors.length, 0, t.errors.join(' | '));
  } finally { await t.close(); await m.okay('POST', 'claim_drop', { listing: MADE }).catch(() => {}); }
});

test('the Events tab on a phone: a camp’s manager posts one, what was typed is kept when it’s refused, one at a time is free, and it can be changed and taken back', async (ctx) => {
  const { site, api } = ctx, email = someone('evtab').replace('@example.test', '@misterjohnsmusic.com'), sid = site.seed(email, 'Pat', 'Lee', 'managers').sid, m = api().as(email, 'Pat', 'Lee');
  const b = await ctx.browser(), t = await b.context(site, { sid, mobile: true });
  try {
    await m.okay('POST', 'claim_add', { listing: CAMP });
    const page = await t.open('/managers/'), tab = await openPart(page, 'events');   // the Events tab, or "Your events" on the listing's page (step M3)
    includes(flat(await tab.innerText()), 'You can have one event up at a time, free.');
    await tab.getByRole('button', { name: 'Post an event' }).click();
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing wider than the phone');
    includes(flat(await tab.innerText()), 'Classes, camps, terms and sign-up dates go in your listing’s own fields');
    await tab.getByLabel('What it’s called').fill('Paint Party'); await tab.getByLabel('What kind of event').selectOption('family'); ok(await tab.getByLabel('Music').isChecked(), 'starts from the listing’s own type');
    await tab.getByLabel('The day').fill(plus(today(), 9)); await tab.getByLabel('Starts').fill('13:00');
    await tab.getByLabel('Somewhere else').check(); await tab.getByLabel('The place’s name').fill('The rec center gym');
    await tab.getByLabel('Who it’s for').fill('Ages 4 and up'); await tab.getByLabel('There’s a charge').check();
    await tab.getByRole('button', { name: 'Post it' }).click(); includes(await tab.locator('.g-status').innerText(), 'Say whether families need to sign up.');
    await tab.getByLabel('No, just come').check(); await tab.getByRole('button', { name: 'Post it' }).click();
    await page.waitForFunction(() => /price/.test((document.querySelector('[data-tab="events"] .g-status, #events .g-status') || {}).textContent || '')); eq(await tab.getByLabel('What it’s called').inputValue(), 'Paint Party', 'what was typed is still there');
    await tab.getByLabel('The price, in a line').fill('$5 a child'); await tab.getByRole('button', { name: 'Post it' }).click();
    const mine = tab.locator('[data-my-event]').first(); await mine.waitFor(); let said = flat(await mine.innerText()); includes(said, 'Paint Party'); includes(said, 'The rec center gym'); includes(said, 'Being checked');
    eq(await tab.getByRole('button', { name: /Post another event/ }).count(), 0);
    // what premium adds: said in the line at the limit on tabs, and by the events spot on the listing's page (step M4)
    includes(flat(await tab.innerText()), (await page.locator('#events').count()) ? 'Post up to 10 at once.' : 'A premium listing, which is paid, can have up to 10 at once.');
    // Changed: the form opens with what it has.
    await mine.getByRole('button', { name: 'Change Paint Party' }).click(); eq(await tab.getByLabel('The place’s name').inputValue(), 'The rec center gym'); ok(await tab.getByLabel('There’s a charge').isChecked());
    await tab.getByLabel('Starts').fill('14:00'); await tab.getByRole('button', { name: 'Save the change' }).click(); await page.waitForFunction(() => /2 pm/.test((document.querySelector('[data-my-event]') || {}).textContent || ''));
    // Taken back in two taps; the place is free again.
    await mine.getByRole('button', { name: 'Cancel Paint Party' }).click(); await mine.getByRole('button', { name: 'Cancel Paint Party' }).click();
    await tab.getByRole('button', { name: 'Post another event' }).waitFor(); includes(flat(await tab.locator('[data-my-event]').first().innerText()), 'Taken back');
    eq(t.errors.length, 0, t.errors.join(' | ')); deepEq(t.outside.map(u => u + ' ' + (u.body || '')).filter(x => /Paint|rec(%20| |\+)center/.test(x)), [], 'nothing typed goes to another site');
  } finally { await t.close(); await m.okay('POST', 'claim_drop', { listing: CAMP }).catch(() => {}); }
});
