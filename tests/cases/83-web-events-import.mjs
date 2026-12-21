// Bringing events in (step B2) in a browser, on a phone: "Bring in your events" under the Events part of a paid premium
// listing, the events page typed in and read by the next queue run (a stand-in run's file), "Waiting for your OK" with
// one ready and one that needs who it's for, "Approve all" taking what's ready, the other filled in on the form and
// approved, "Update it" for a time the page says now, and the steps counted. A real listing given by hand to a made-up
// account, in the test database only.
import fs from 'node:fs';
import path from 'node:path';
import { openPart } from '../lib/managers.mjs';
import { test, ok, eq, includes, excludes, someone } from '../lib/harness.mjs';
import { programs } from '../lib/data.mjs';
import { plus, today } from '../lib/events.mjs';

const flat = s => s.replace(/\s+/g, ' ').trim();
const withKey = site => fs.writeFileSync(path.join(site.dir, 'phillyafterschool-github.key'), ['github', 'pat', 'e'.repeat(48)].join('_') + '\n');
async function admin(site, data) {   // a form on /edit/claims/, as the owner
  const cookie = site.adminCookie();
  const page = await (await fetch(`${site.base}/edit/claims/`, { headers: { Cookie: cookie } })).text();
  const csrf = /name="csrf" value="([0-9a-f]{64})"/.exec(page)[1];
  await fetch(`${site.base}/edit/claims/`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf, ...data }).toString(), redirect: 'manual' });
}
const used = site => new Set(site.sql('SELECT listing FROM claims UNION SELECT listing FROM requests UNION SELECT listing FROM events UNION SELECT listing FROM premium').map(r => r.listing));
const steps = page => page.evaluate(() => (window.dataLayer || []).filter(x => x && x.event === 'pas_claim').map(x => x.step));
const ev = (o = {}) => ({ title: 'Winter Open Studio', kind: 'open-house', date: plus(today(), 20), start: '16:00', end: '17:30', place: 'The main studio', address: '', ages: 'Ages 5 to 10', price: 'Free', signup: 'none', link: '', note: 'Meet the teachers.', quote: 'Saturday, 4 to 5:30 pm', decision: 'ok', ...o });

test('bringing events in on a phone (step B2): the events page typed in, what the run found waiting for an OK, “Approve all”, one filled in first, and “Update it” for a new time', async (ctx) => {
  const { site, api, github } = ctx;
  withKey(site);
  const email = someone('b2web'), sid = site.seed(email, 'Pat', 'Lee', 'managers').sid, m = api().as(email, 'Pat', 'Lee', 'managers');
  let key = '', p = null;
  for (const x of programs().filter(x => x.price === 'paid' && !x.scope && !x.clubs && /^https:\/\//.test(x.website || '') && !used(site).has('p:' + x.id))) {
    await admin(site, { do: 'claim_grant', email, listing: 'p:' + x.id });
    const c = (await m.okay('GET', 'claims')).claims.find(y => y.listing === 'p:' + x.id);
    if (c && c.events) { key = c.listing; p = x; break; }
    await m.okay('POST', 'claim_drop', { listing: 'p:' + x.id });
  }
  ok(key, 'a program that hosts events');
  const cid = String(site.sql(`SELECT id FROM claims WHERE listing = '${key}' AND status = 'ok' ORDER BY id DESC LIMIT 1`)[0].id);
  await admin(site, { do: 'premium_on', id: cid, listing: key }); await admin(site, { do: 'events_on', id: cid, listing: key });
  const own = `https://${new URL(p.website).hostname.toLowerCase()}/events-b2-web`;
  github.repo.put('links/' + new URL(own).hostname + new URL(own).pathname, '<html><body>Our events</body></html>');
  const b = await ctx.browser(), t = await b.context(site, { sid, mobile: true });
  try {
    let page = await t.open('/managers/'), tab = await openPart(page, 'events');
    includes(flat(await tab.innerText()), 'Bring in your events');
    await tab.getByLabel('Your events page').fill(own); await tab.getByRole('button', { name: 'Read my page' }).click();
    await tab.locator('.ev-src .claim-status').first().waitFor();
    includes(flat(await tab.innerText()), 'We read it at the next queue run');
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing wider than the phone');
    // The next queue run reads it: one ready, one without who it's for.
    await api().okay('POST', 'push_run', { queue_force: true });
    const item = JSON.parse(github.ops.read('queue/open.json')).items.find(i => i.kind === 'events-page' && i.listing === key);
    github.ops.put(`events/queue-b2-web.json`, JSON.stringify({ run: 'queue-b2-web', items: [{ item: item.id, listing: key, state: 'read', events: [ev(), ev({ title: 'Family Concert', kind: 'show', date: plus(today(), 30), start: '18:00', end: '19:00', ages: '' })], left: [{ title: 'Grown-ups Sing', why: 'adults' }] }] }));
    await api().okay('POST', 'push_run', { queue_force: true });
    page = await t.open('/managers/'); tab = await openPart(page, 'events');
    const found = tab.locator('.ev-found'); await found.waitFor();
    includes(flat(await found.innerText()), 'Waiting for your OK'); includes(flat(await found.innerText()), 'Add who it’s for first');
    ok(await found.getByRole('checkbox', { name: 'Winter Open Studio' }).isChecked(), 'ready: ticked'); ok(await found.getByRole('checkbox', { name: 'Family Concert' }).isDisabled(), 'needs something: not yet');
    includes(flat(await tab.locator('.ev-src').first().innerText()), '“Grown-ups Sing”: It’s for adults.');
    await found.getByRole('button', { name: 'Approve all' }).click();
    await page.waitForFunction(() => /1 event is approved/.test(document.body.textContent));
    includes(flat(await tab.locator('.ev-found').innerText()), 'Family Concert'); excludes(flat(await tab.locator('.ev-found').innerText()), 'Winter Open Studio', 'approved: with the listing’s events now');
    // Filled in on the form, then approved.
    await tab.getByRole('button', { name: 'Edit Family Concert' }).click();
    includes(flat(await tab.innerText()), 'Check “Family Concert”, then approve it');
    eq(await tab.getByLabel('What it’s called').inputValue(), 'Family Concert', 'what was found is filled in');
    await tab.getByLabel('Who it’s for').fill('All ages'); await tab.getByRole('button', { name: 'Approve it' }).click();
    await page.waitForFunction(() => !document.querySelector('.ev-found'));
    eq(site.sql(`SELECT state FROM events WHERE listing = '${key}' AND json_extract(entry, '$.title') = 'Family Concert'`)[0].state, 'sent');
    // A later read with another time: a question, and "Update it".
    const sid2 = site.sql(`SELECT id, n FROM event_sources WHERE listing = '${key}'`)[0];
    github.ops.put(`events/queue-b2-web-2.json`, JSON.stringify({ run: 'queue-b2-web-2', items: [{ item: `w${sid2.id}-${sid2.n}`, listing: key, state: 'read', events: [ev({ start: '17:00', end: '18:30' }), ev({ title: 'Family Concert', kind: 'show', date: plus(today(), 30), start: '18:00', end: '19:00', ages: 'All ages' })], left: [] }] }));
    await api().okay('POST', 'push_run', { queue_force: true });
    page = await t.open('/managers/'); tab = await openPart(page, 'events');
    const ask = tab.locator('.ev-ask'); await ask.waitFor();
    includes(flat(await ask.innerText()), 'Your page says 5 to 6:30 pm now');
    await ask.getByRole('button', { name: 'Update it: Winter Open Studio' }).click();
    await page.waitForFunction(() => /is updated, on its page at once/.test(document.body.textContent));
    excludes(flat(await tab.innerText()), 'Your page says');
    const s = await steps(page); ok(s.includes('import_answer_update'), s.join(', '));
    eq(t.errors.length, 0, t.errors.join(' | '));
  } finally { await t.close(); }
});
