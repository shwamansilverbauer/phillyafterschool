// Following events and adding them (step B3) in a browser: on a phone, the "Events" tick on a listing (unticked for
// someone who already follows it, and the sign-in form in place for someone signed out), "Put them on my calendar
// automatically", "Get events like these" on the bulletin with its calendar address, "Add to my calendar" on an event's
// page signed in and signed out, the overview's "Coming up" and the account's two tabs with Remove, Add and Stop these,
// and My kids' calendar with the event in its month, its list and its file; a listing stopped from the sign-up calendar or
// the profile, where there is no "Events" tick, taking its events with it; what analytics hears, what the email list
// is told, and the account and the calendar asking no other site for anything. Made-up events and accounts only.
import fs from 'node:fs';
import { test, ok, eq, deepEq, includes, excludes, matches, someone, TODAY, codeIn } from '../lib/harness.mjs';
import { OPEN, NIGHT, ONLINE, PAC, LATE, MADE } from '../lib/events.mjs';
import { openPart } from '../lib/managers.mjs';
import { daysOn, rebuilt, serve } from '../lib/data.mjs';

const flat = s => s.replace(/\s+/g, ' ').trim();
const EV = { 'X-PAS-Test-EvDay': TODAY };   // the server's day, for the pages' made-up one
const SHOTS = process.env.PAS_SHOTS || '';
const shot = async (page, name, opts = {}) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true, ...opts }); } };
const fits = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const layer = (page, name) => page.evaluate(n => (window.dataLayer || []).filter(x => x && x.event === n).map(x => { const o = { ...x }; delete o['gtm.uniqueEventId']; return o; }), name);
const klaviyo = t => t.outside.filter(r => /klaviyo\.com\/client/.test(r.url)).map(r => r.body);
// The email list answering yes, so each step it is told is followed by the next one; nothing leaves this machine.
const listAnswers = t => t.ctx.route(/klaviyo\.com\/client/, route => { const r = route.request(); t.outside.push(Object.assign(new String(r.url()), { url: r.url(), method: r.method(), body: r.postData() || '' })); route.fulfill({ status: 202, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: '' }); });
const LIST = `/programs/${PAC.slice(2)}/`;

test('following events in a browser (step B3): on a phone, the Events tick on a listing is its own: off for someone who follows the listing, on in one tap, with the automatic tick under it; the email list hears it as an event follow', async (ctx) => {
  const { site } = ctx, who = site.seed(someone('evw'), 'Pat', 'Lee'), b = await ctx.browser(), t = await b.context(site, { sid: who.sid, mobile: true });
  try {
    await listAnswers(t); await t.ctx.setExtraHTTPHeaders(EV); const page = await t.open(LIST), box = page.locator('#by-email'), tick = box.getByRole('checkbox', { name: /^Events/ }), auto = box.getByRole('checkbox', { name: /^Put them on my calendar/ });
    await box.getByRole('button', { name: 'Follow', exact: true }).click(); const kinds = box.locator('.follow-kinds'); if (await kinds.count()) await kinds.getByRole('button', { name: 'Follow' }).click();
    await box.locator('.follow-status.good').waitFor(); eq(await tick.isChecked(), false, 'following the listing leaves its events alone'); ok(!(await auto.isVisible()));
    await tick.check(); await page.waitForFunction(() => /posts an event/.test(document.querySelector('[data-follow-status]').textContent)); ok(await auto.isVisible()); eq(await auto.isChecked(), false); ok(await fits(page), 'nothing wider than the phone');
    deepEq(await layer(page, 'pas_event_follow'), [{ event: 'pas_event_follow', follow_kind: 'program', program_type: 'art' }]);
    await auto.check(); await page.waitForFunction(() => /by themselves now/.test(document.querySelector('[data-follow-status]').textContent)); deepEq(await layer(page, 'pas_event_add'), [{ event: 'pas_event_add', method: 'auto' }]);
    await shot(page, '1-listing', { fullPage: false }); await box.screenshot(SHOTS ? { path: `${SHOTS}/1b-box.png` } : {});
    await page.reload(); await page.waitForFunction(() => document.querySelector('[data-follow-ev]').checked); eq(await auto.isChecked(), true, 'as it was left'); ok(await page.locator('#events .ev-phone').count() === 1);
    ok(klaviyo(t).some(x => x.includes(`"events":"${PAC}"`)), 'told to the email list as an event follow'); ok(!klaviyo(t).some(x => /Pat Lee|"kids"/.test(x)));
    await tick.uncheck(); await page.waitForFunction(() => /^Stopped/.test(document.querySelector('[data-follow-status]').textContent)); ok(!(await auto.isVisible()));
    // stopping the listing stops its events with it
    await tick.check(); await page.waitForFunction(() => document.querySelector('[data-follow-auto-row]').hidden === false); await box.locator('[data-follow-btn]').click(); if (await kinds.count()) { /* a listing with parts asks which; its Following button stops it */ }
    await page.waitForFunction(() => !document.querySelector('[data-follow-ev]').checked); eq(t.errors.length, 0, t.errors.join(' | '));
  } finally { await t.close(); }
});

test('following events in a browser (step B3): a listing with nothing coming up, stopped from its row on the sign-up calendar or from the profile’s Following row, stops its events with it; the email list is told about both', async (ctx) => {
  const { site, api } = ctx, pat = api().as(someone('evd'), 'Pat', 'Lee'), b = await ctx.browser(), t = await b.context(site, { sid: pat.cookie, mobile: true });
  // two listings on the calendar, a program and a camp, whose own pages have no Events tick: each with a date of this test's own
  const quiet = p => Object.keys(p.schools || {}).length && !p.scope && !site.read(`programs/${p.id}/index.html`).includes('data-follow-events');
  const calendar = rebuilt(site, ['sign-up-dates/index.html'], ({ programs, camps }) => { programs.find(quiet).register.dates = [{ date: daysOn(20), label: 'Winter sign-ups open', kind: 'open' }]; camps.find(c => !c.program).dates = [{ date: daysOn(40), label: 'Summer sign-ups open', kind: 'open' }]; });
  const rows = [...calendar['sign-up-dates/index.html'].matchAll(/class="follow follow-mini" data-follow="([pc]):([a-z0-9-]+)"/g)].map(m => ({ key: m[1] + ':' + m[2], id: m[2], prop: m[1] === 'p' ? 'programs' : 'camps' }));
  const prog = rows.find(r => r.prop === 'programs' && !site.read(`programs/${r.id}/index.html`).includes('data-follow-events')), camp = rows.find(r => r.prop === 'camps'); ok(prog && camp, 'a program and a camp with a date ahead');
  const told = (prop, value) => klaviyo(t).some(x => { const patch = ((JSON.parse(x).data || {}).meta || {}).patch_properties; return !!patch && !!patch.unappend && patch.unappend[prop] === value; });
  const both = async r => { for (let i = 0; i < 100 && !(told(r.prop, r.id) && told('events', r.key)); i++) await new Promise(go => setTimeout(go, 50)); ok(told(r.prop, r.id), 'told the listing stopped'); ok(told('events', r.key), 'and its events'); };
  try {
    await serve(t, calendar); await listAnswers(t); await t.ctx.setExtraHTTPHeaders(EV);
    for (const r of [prog, camp]) { await pat.okay('POST', 'follow', { key: r.key, on: true }); await pat.okay('POST', 'follow', { key: 'e:' + r.key, on: true }); } await pat.okay('POST', 'follow_synced', { keys: (await pat.okay('GET', 'marks')).sync });
    // the row's own button on the sign-up calendar
    const page = await t.open('/sign-up-dates/'), row = page.locator(`.follow-mini[data-follow="${prog.key}"]`).first(), button = row.locator('[data-follow-btn]'); await row.locator('[data-follow-btn].following').waitFor(); eq(await row.locator('[data-follow-ev]').count(), 0, 'no Events tick here');
    await button.click(); await page.waitForFunction(k => [...document.querySelectorAll('.follow-mini')].some(x => x.getAttribute('data-follow') === k && /^Stopped\. No more emails about /.test(x.querySelector('[data-follow-status]').textContent)), prog.key);
    deepEq((await pat.okay('GET', 'marks')).follows.map(x => x.k).sort(), [camp.key, 'e:' + camp.key].sort(), 'both are off, and the other listing is left alone'); await both(prog);
    // the profile's Following row
    await t.open('/profile/'); const following = page.locator('#following'); await following.locator('.pc-go').click(); const list = following.locator('.pc-editor li'); eq(await list.count(), 2); await list.getByRole('button', { name: /^Stop following (?!Events from)/ }).click();
    await page.waitForFunction(() => document.querySelectorAll('#following .pc-editor li').length === 0); deepEq((await pat.okay('GET', 'marks')).follows, []); await both(camp);
    eq(t.errors.length, 0, t.errors.join(' | '));
  } finally { await t.close(); }
});

test('following events in a browser (step B3): signed out, the tick opens the sign-in form in place and is on once signed in; the bulletin’s box follows a kind near a neighborhood, and its calendar address says the same', async (ctx) => {
  const { site, standin } = ctx, b = await ctx.browser(), t = await b.context(site, { mobile: true }); site.unthrottleIp();
  try {
    await t.ctx.setExtraHTTPHeaders(EV); const mail = someone('evo'), page = await t.open(LIST), box = page.locator('#by-email'), tick = box.getByRole('checkbox', { name: /^Events/ });
    await tick.click(); const form = box.locator('[data-follow-signin]'); await form.locator('input[type=email]').waitFor(); eq(await tick.isChecked(), false, 'not on until someone is signed in');
    await form.locator('input[type=email]').fill(mail); await form.locator('button[type=submit]').first().click(); const code = codeIn(await standin.mail.waitFor(mail, /sign-in/i)); await form.locator('input[inputmode=numeric], input[autocomplete=one-time-code]').first().fill(code); const go = form.locator('button[type=submit]:visible').first(); if (await go.count()) await go.click().catch(() => {});
    await page.waitForFunction(() => document.querySelector('[data-follow-ev]').checked, null, { timeout: 8000 });
    // the bulletin's box, from a link with the neighborhood and the kind in it
    await t.open('/bulletin/?near=bella-vista&type=art'); const like = page.locator('#like-these'), hood = like.getByLabel('Near'), kind = like.getByLabel('Kind'); eq(await hood.inputValue(), 'bella-vista'); eq(await kind.inputValue(), 'art');
    await like.getByText('Subscribe on my phone').click(); eq(await like.locator('[data-ev-address]').inputValue(), 'https://phillyafterschool.org/bulletin/feed.php?t=art&near=bella-vista'); eq(await like.locator('[data-ev-webcal]').getAttribute('href'), 'webcal://phillyafterschool.org/bulletin/feed.php?t=art&near=bella-vista'); includes(await like.locator('[data-ev-gcal]').getAttribute('href'), encodeURIComponent('webcal://phillyafterschool.org/bulletin/feed.php?t=art&near=bella-vista'));
    await like.getByRole('checkbox', { name: /^Put them on/ }).check(); await like.getByRole('button', { name: 'Email me these' }).click(); await like.locator('.follow-status.good').waitFor(); includes(flat(await like.locator('.follow-status').innerText()), 'You’ll hear about art & making events near Bella Vista'); ok(await fits(page));
    await like.screenshot(SHOTS ? { path: `${SHOTS}/2-like.png` } : {});
    deepEq(await layer(page, 'pas_event_follow'), [{ event: 'pas_event_follow', follow_kind: 'near', program_type: 'art' }], 'never the neighborhood'); excludes(JSON.stringify(await page.evaluate(() => (window.dataLayer || []).filter(x => /^pas_event/.test(x.event)))), 'bella');
    eq(await like.locator('[data-ev-like-btn]').innerText(), 'Following'); await kind.selectOption('music'); eq(await like.locator('[data-ev-like-btn]').innerText(), 'Email me these', 'another kind is another follow'); await hood.selectOption(''); await like.locator('[data-ev-like-btn]').click(); includes(await like.locator('.follow-status').innerText(), 'Pick a neighborhood first.');
    eq(t.errors.length, 0, t.errors.join(' | '));
  } finally { await t.close(); site.unthrottleIp(); }
});

test('following events in a browser (step B3): “Add to my calendar” signed in is one tap on and one off, and the file is beside it; the overview’s Coming up opens the two tabs; Remove, Add and Stop these; the calendar has it in its month, its list and its file; none of these pages asks another site for anything', async (ctx) => {
  const { site, api } = ctx, mail = someone('eva'), pat = api().as(mail, 'Pat', 'Lee'), b = await ctx.browser(), t = await b.context(site, { sid: pat.cookie, mobile: true });
  try {
    await t.ctx.setExtraHTTPHeaders(EV); const page = await t.open(`/bulletin/${OPEN.slug}/`), add = page.locator('[data-ev-add]'); eq(await add.innerText(), 'Add to my calendar'); ok(await page.getByRole('link', { name: 'Save it to my phone' }).isVisible()); ok(!(await page.locator('a.when-out[data-event-file]').isVisible()));
    await add.click(); await page.waitForFunction(() => document.querySelector('[data-ev-add]').getAttribute('aria-pressed') === 'true'); for (const x of [add, page.locator('[data-ev-said]')]) eq(await x.getAttribute('data-clarity-mask'), 'true', 'hidden from recordings'); includes(flat(await page.locator('[data-ev-said]').innerText()), 'It’s on My kids’ calendar. We’ll tell you if it moves or is cancelled. See the calendar'); deepEq(await layer(page, 'pas_event_add'), [{ event: 'pas_event_add', method: 'calendar' }]); ok(await fits(page));
    await shot(page, '3-event', { fullPage: false });
    await page.reload(); await page.waitForFunction(() => document.querySelector('[data-ev-add]').getAttribute('aria-pressed') === 'true'); await add.click(); await page.waitForFunction(() => document.querySelector('[data-ev-add]').getAttribute('aria-pressed') === 'false'); await add.click(); await page.waitForFunction(() => document.querySelector('[data-ev-add]').getAttribute('aria-pressed') === 'true');
    await pat.okay('POST', 'follow', { key: 'e:' + PAC, on: true }); await pat.okay('POST', 'follow', { key: 's:nebinger', on: true }); await pat.okay('POST', 'follow_synced', { keys: [{ k: 'e:' + PAC, on: true }, { k: 's:nebinger', on: true }] });
    // the account
    t.outside.length = 0; await t.open('/account/'); const card = page.locator('.ov-coming'); await page.waitForFunction(() => /in the next 60 days/.test(document.querySelector('.ov-coming').textContent)); includes(flat(await card.innerText()), 'Coming up'); await shot(page, '4-overview');
    await card.locator('[data-coming="upcoming-events"]').click(); const up = page.locator('#upcoming-events'); ok(await up.isVisible()); includes(page.url(), '#upcoming-events'); const row = up.locator('li', { hasText: OPEN.title }); includes(flat(await row.innerText()), 'Sat, Nov 14, 10 am to noon'); includes(flat(await row.innerText()), 'On My kids’ calendar');
    const other = up.locator('li', { hasText: ONLINE.title }); await other.getByRole('button', { name: /^Add/ }).click(); await up.locator('.g-status.good').waitFor(); includes(flat(await other.innerText()), 'On My kids’ calendar'); await other.getByRole('button', { name: /^Take/ }).click(); await page.waitForFunction(() => /^Taken off/.test(document.querySelector('#upcoming-events .g-status').textContent)); await shot(page, '5-upcoming-events'); ok(await fits(page));
    await t.open('/account/#upcoming-notifications'); const next = page.locator('#upcoming-notifications'); await next.locator('li').first().waitFor(); ok(await next.isVisible() && !(await up.isVisible()), 'a link opens the tab'); includes(flat(await next.innerText()), 'Coming up: Winter Open House, Sat Nov 14'); includes(flat(await next.innerText()), 'Because you follow Events from Philly Art Center'); includes(flat(await next.innerText()), 'under “On my plans”'); await shot(page, '6-upcoming-notifications'); ok(await fits(page));
    await next.locator('li', { hasText: 'Coming up: Winter Open House' }).getByRole('button', { name: /^Stop following Events from/ }).click(); await page.waitForFunction(() => /^Stopped: Events from/.test(document.querySelector('#upcoming-notifications .g-status').textContent)); excludes(flat(await next.innerText()), 'Winter Open House'); ok(await next.locator('li').count() > 0, 'the school’s are still there');
    ok(!t.outside.some(r => !/klaviyo\.com\/client/.test(r.url)), 'the account asks nobody for anything: ' + t.outside.map(r => r.url).join(', ')); ok(!klaviyo(t).some(x => /"events"/.test(x) && !/unappend/.test(x)), 'and tells the email list only what stopped');
    // My kids' calendar
    for (const key of ['e:' + PAC, 'e:all@bella-vista']) await pat.okay('POST', 'follow', { key, on: true }); await pat.okay('POST', 'follow_synced', { keys: ['e:' + PAC, 'e:all@bella-vista'].map(k => ({ k, on: true })) }); t.outside.length = 0; await t.open('/calendar/'); await page.locator('#year-cal').waitFor(); includes(flat(await page.locator('#year-cal').innerText()), 'Events');
    ok(await page.locator('.cal-m.m-ev').count() >= 1, 'in the month'); await page.locator('#year-views [data-view="list"]').click(); const line = page.locator('#year-agenda li.y-ev'); eq(await line.count(), 1); includes(flat(await line.innerText()), 'Sat, Nov 14 Event, 10 am to noon'); includes(flat(await line.innerText()), 'Winter Open House'); await shot(page, '7-calendar');
    // the night out goes on; the online one was taken off by hand, and stays off
    await page.locator('#year-views [data-view="own"]').click(); const ticks = page.locator('#year-evf'), tick = ticks.getByRole('checkbox', { name: /^Every event near Bella Vista/ }); eq(await tick.isChecked(), false); ok(await ticks.getByRole('checkbox', { name: /^Events from Philly Art Center/ }).isVisible()); await tick.check(); await page.waitForFunction(() => document.querySelectorAll('#year-agenda li.y-ev').length === 2); await shot(page, '8-add-dates');
    await page.locator('#year-views [data-view="share"]').click(); for (const x of ['off', 'signup']) await page.locator('#year-o-' + x).uncheck(); const file = page.waitForEvent('download'); await page.locator('#year-dl').click(); const ics = fs.readFileSync(await (await file).path(), 'utf8'), own = site.read(`cal/event-${OPEN.id}.ics`);
    for (const k of ['UID', 'DTSTART', 'DTEND', 'SUMMARY']) { const of = s => new RegExp(`\\r\\n${k}:[^\\r]*`).exec(s.slice(s.indexOf('UID:' + OPEN.id) - 20))[0]; eq(of(ics), of(own), `${k}: the same entry as the event’s own file`); }
    await page.locator('#year-o-ev').uncheck(); await page.locator('#year-dl').click(); includes(await page.locator('#year-status').innerText(), 'nothing to put in the file');
    await page.locator('#year-views [data-view="list"]').click(); await line.first().getByRole('button', { name: /^Take/ }).click(); await page.waitForFunction(() => document.querySelectorAll('#year-agenda li.y-ev').length === 1); eq(t.outside.length, 0, 'the calendar asks nobody for anything: ' + t.outside.map(r => r.url).join(', '));
    eq(t.errors.length, 0, t.errors.join(' | '));
  } finally { await t.close(); }
});

test('following events in a browser (step B3): signed out, an event’s page gives the file as before, and “Log in and add it” puts it on the calendar; the stop page says what it stops', async (ctx) => {
  const { site, standin, api } = ctx, b = await ctx.browser(), t = await b.context(site, { width: 1100 }); site.unthrottleIp();
  try {
    await t.ctx.setExtraHTTPHeaders(EV); const page = await t.open(`/bulletin/${NIGHT.slug}/`), mail = someone('evl'); ok(!(await page.locator('[data-ev-add]').isVisible())); const file = page.waitForEvent('download'); await page.getByRole('link', { name: 'Add to my calendar' }).click(); includes((await file).suggestedFilename(), '.ics'); await shot(page, '9-signed-out', { fullPage: false });
    await page.getByRole('button', { name: 'Log in and add it' }).click(); const form = page.locator('[data-ev-signin]'); await form.locator('input[type=email]').fill(mail); await form.locator('button[type=submit]').first().click(); const code = codeIn(await standin.mail.waitFor(mail, /sign-in/i)); await form.locator('input[inputmode=numeric], input[autocomplete=one-time-code]').first().fill(code); const go = form.locator('button[type=submit]:visible').first(); if (await go.count()) await go.click().catch(() => {});
    await page.waitForFunction(() => document.querySelector('[data-ev-add]').getAttribute('aria-pressed') === 'true', null, { timeout: 8000 }); ok(await page.locator('[data-ev-add]').isVisible());
    // an event follow's stop link
    const pat = api().as(someone('evs'), 'Pat', 'Lee'); await pat.okay('POST', 'follow', { key: 'e:all@bella-vista', on: true }); const c = (await pat.okay('GET', 'marks')).stop;
    await t.open(`/alerts/stop/#c=${c}&k=e:all@bella-vista`); const box = page.locator('#stop-box'); await box.getByRole('button', { name: 'Stop these emails' }).waitFor(); includes(flat(await box.innerText()).toLowerCase(), 'stop emails about every event near bella vista?'); await box.getByRole('button', { name: 'Stop these emails' }).click(); await box.getByRole('button', { name: 'Undo' }).waitFor(); includes(flat(await box.innerText()), 'Events already on My kids’ calendar stay there.'); eq((await pat.okay('GET', 'marks')).follows.length, 0);
    eq(t.errors.length, 0, t.errors.join(' | '));
  } finally { await t.close(); site.unthrottleIp(); }
});

test('following events in a browser (step B3): what a manager does with events is counted by its step, never the event; an event only moved keeps its button, and one cancelled loses it', async (ctx) => {
  const { site, api } = ctx, email = someone('evm').replace('@example.test', '@made-institute.com'), who = site.seed(email, 'Robin', 'Vale', 'managers'), m = api().as(email, 'Robin', 'Vale'), pat = site.seed(someone('evp'), 'Pat', 'Lee'), b = await ctx.browser(), t = await b.context(site, { sid: who.sid, mobile: true }), p = await b.context(site, { sid: pat.sid, mobile: true });
  for (const f of ['phillyafterschool-github.key', 'phillyafterschool-github-check.json']) fs.rmSync(`${site.dir}/${f}`, { force: true });
  try {
    await m.okay('POST', 'claim_add', { listing: MADE }); site.eventLive(LATE);
    await m.okay('POST', 'event_save', { listing: MADE, id: LATE.id, title: LATE.title, kind: LATE.kind, topics: LATE.topics, date: LATE.date, start: '16:00', end: '17:30', where: 'ours', at: 0, ages: LATE.ages, cost: 'free', signup: 'none', link: '', note: '' });
    const page = await p.open(`/bulletin/${LATE.slug}/`); await page.locator('[data-ev-changed]').first().waitFor({ state: 'visible' }); ok(await page.locator('[data-ev-add]').isVisible() && !(await page.locator('[data-ev-live]').first().isVisible()), 'the calendar has the new time already; the file doesn’t');
    const mine = await t.open('/managers/'), tab = await openPart(mine, 'events'), off = tab.getByRole('button', { name: 'Cancel ' + LATE.title }); await off.click(); await off.click(); await mine.waitForFunction(() => (window.dataLayer || []).some(x => x.event === 'pas_events'));
    deepEq(await layer(mine, 'pas_events'), [{ event: 'pas_events', step: 'cancelled' }]);
    await page.reload(); await page.locator('[data-ev-gone]').first().waitFor({ state: 'visible' }); ok(!(await page.locator('[data-ev-add]').isVisible())); eq(t.errors.concat(p.errors).length, 0, t.errors.concat(p.errors).join(' | '));
  } finally { await t.close(); await p.close(); site.eventLive(LATE); await m.okay('POST', 'claim_drop', { listing: MADE }).catch(() => {}); }
});
