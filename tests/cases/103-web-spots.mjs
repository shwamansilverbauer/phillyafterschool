// Asks about space (step C3) in a browser: the button on a program's and a camp's page for each thing the listing can
// say, asking, the page after it, Stop, and the sign-in in place; "Tell me when a spot opens" on a school page's cards and
// the "Has space" filter beside them; the profile's list with "Got a spot"; what the managers see and where its buttons
// go; and the page a link from "Is there still space?" lands on. Listings are real ones given by hand to made-up
// accounts, in the test database only.
import { test, ok, eq, deepEq, includes, excludes, person, someone } from '../lib/harness.mjs';
import { programs, schools, camps } from '../lib/data.mjs';
import { openPart } from '../lib/managers.mjs';

const flat = s => s.replace(/\s+/g, ' ').trim();
const say = (m, key, state) => m.okay('POST', 'space_set', { listing: key, state });
const ask = (who, kind, key) => who.okay('POST', 'request_add', { kind, listing: key });
const wide = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const used = site => new Set(site.sql('SELECT listing FROM claims UNION SELECT listing FROM requests UNION SELECT listing FROM events UNION SELECT listing FROM space').map(r => r.listing));
// (one with no price posted: the later files draw on the paid and the free ones, and there are only so many)
const fresh = (site, fits = () => true) => { const u = used(site), p = programs().find(x => !x.price && !x.scope && !x.clubs && !u.has('p:' + x.id) && Object.keys(x.schools || {}).length && fits(x)); ok(p, 'a program nobody has touched'); return p; };
async function manager(ctx, key) {   // "Give a listing to an account by hand" on /edit/claims/
  const { site } = ctx, email = someone('wsm'), m = ctx.api().as(email, 'Rae', 'Cho', 'managers'), cookie = site.adminCookie();
  const csrf = /name="csrf" value="([0-9a-f]{64})"/.exec(await (await fetch(`${site.base}/edit/claims/`, { headers: { Cookie: cookie } })).text())[1];
  await fetch(`${site.base}/edit/claims/`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf, do: 'claim_grant', email, listing: key }).toString(), redirect: 'manual' });
  return m;
}

test('a program’s page: “Ask about space” where it hasn’t said, “Tell me when a spot opens” at Waitlist or Full, neither at Spots open; asked, kept and stopped; a camp’s page the same', async ctx => {
  const { site } = ctx, p = fresh(site), key = 'p:' + p.id, b = await ctx.browser(), pat = person(ctx, 'Pat', 'Lee', 'ws');
  const t = await b.context(site, { sid: pat.cookie }), slot = '#ask-spot', url = `/programs/${p.id}/`, page = await t.open(url);
  await page.waitForSelector(slot + ' .ask-btn'); eq(await t.text(slot + ' .ask-btn'), 'Ask about space'); includes(await t.text(slot), 'has claimed this listing yet', 'nobody runs it here');
  await page.click(slot + ' .ask-btn'); await page.waitForSelector(slot + ' .ask-done'); includes(await t.text(slot), 'whether there’s space.');
  const ev = await page.evaluate(() => (window.dataLayer || []).filter(x => x.event === 'pas_request')); deepEq(ev.map(x => [x.request_kind, x.step, x.program_type]), [['space', 'asked', p.types[0]]]); excludes(JSON.stringify(ev), p.id);
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector(slot + ' .ask-done'); await page.click(slot + ' button.clear'); await page.waitForSelector(slot + ' .ask-btn'); includes(await t.text(slot), 'Stopped.');
  eq((await pat.okay('GET', 'profile')).requests.length, 0);
  // claimed, and each of the three words
  const m = await manager(ctx, key); await t.open(url); await page.waitForSelector(slot + ' .ask-btn'); includes(await t.text(slot), 'never who');
  await say(m, key, 'full'); await t.open(url); await page.waitForSelector(slot + ' .ask-btn'); eq(await t.text(slot + ' .ask-btn'), 'Tell me when a spot opens');
  await page.click(slot + ' .ask-btn'); await page.waitForSelector(slot + ' .ask-done'); includes(await t.text(slot), 'to hear when a spot opens.'); eq((await pat.okay('GET', 'marks')).requests[0].kind, 'spot');
  await say(m, key, 'open'); await t.open(url); await page.waitForSelector('.space-mark.open'); ok(await page.locator(slot).isHidden(), 'it says it has spots: nothing to ask');
  // a camp, on a phone, with nothing wider than the screen
  const c = camps().camps.findLast(x => !x.program && !used(site).has('c:' + x.id)), ph = await b.context(site, { sid: pat.cookie, mobile: true }), q = await ph.open(`/summer-camps/${c.id}/`);
  await q.waitForSelector(slot + ' .ask-btn'); await q.click(slot + ' .ask-btn'); await q.waitForSelector(slot + ' .ask-done'); ok(await wide(q) <= 0, 'fits a phone'); eq((await pat.okay('GET', 'marks')).requests.some(r => r.listing === 'c:' + c.id), true);
  eq(t.errors.concat(ph.errors).join(' | '), ''); await t.close(); await ph.close();
});

test('signed out: the sign-in opens in place, and finishing it makes the ask', async ctx => {
  const { site } = ctx, p = fresh(site), b = await ctx.browser(), t = await b.context(site), page = await t.open(`/programs/${p.id}/`), mail = someone('wsi'); site.unthrottleIp();
  await page.click('#ask-spot .ask-btn'); await page.waitForSelector('#ask-spot .ask-signin input[type=email]'); includes(await t.text('#ask-spot .ask-signin'), 'we’ll tell you when');
  await page.fill('#ask-spot .ask-signin input[type=email]', mail); await page.click('#ask-spot .ask-signin button[type=submit]');
  const m = await ctx.mail.waitFor(mail, /./), code = /(\d{3}) (\d{3})/.exec(m.TextBody); await page.waitForSelector('#ask-spot .ask-signin input[inputmode=numeric]'); await page.fill('#ask-spot .ask-signin input[inputmode=numeric]', code[1] + code[2]);
  const go = page.locator('#ask-spot .ask-signin button[type=submit]').last(); if (await go.count() && await go.isVisible()) await go.click().catch(() => {});
  await page.waitForSelector('#ask-spot .ask-done'); eq(site.sql(`SELECT kind FROM requests WHERE listing = 'p:${p.id}'`)[0].kind, 'space');
  eq(t.errors.join(' | '), ''); await t.close(); site.unthrottleIp();
});

test('a school’s page: “Tell me when a spot opens” on the card of one that’s full, nothing on the others; “Has space” joins the filters once one says so, and a link can ask for it', async ctx => {
  const { site } = ctx, u = used(site), free = s => programs().filter(p => p.schools && p.schools[s.id] && !p.scope && !u.has('p:' + p.id));
  const said = site.sql('SELECT listing FROM space').map(r => r.listing.slice(2)), plain = x => free(x).filter(p => !p.price), s = schools().find(x => free(x).length >= 3 && plain(x).length >= 2 && !programs().some(p => p.schools && p.schools[x.id] && said.includes(p.id))), [a, c] = plain(s), b = await ctx.browser(), t = await b.context(site, { sid: person(ctx).cookie }), page = await t.open(`/${s.id}/`);
  eq(await page.locator('#by-space').count(), 0, 'nobody on the page has said it has spots'); eq(await page.locator('.prog .ask-spot:visible').count(), 0, 'no button on a card that hasn’t said');
  const ma = await manager(ctx, 'p:' + a.id), mc = await manager(ctx, 'p:' + c.id); await say(ma, 'p:' + a.id, 'full');
  await t.open(`/${s.id}/`); const card = page.locator(`#${a.id} .ask-spot`); await card.locator('.ask-btn').waitFor(); eq(flat(await card.locator('.ask-btn').innerText()), 'Tell me when a spot opens'); eq(await page.locator('.prog .ask-spot:visible').count(), 1);
  eq(await page.locator('#by-space').count(), 0, 'full isn’t space'); await card.locator('.ask-btn').click(); await card.locator('.ask-done').waitFor();
  await say(mc, 'p:' + c.id, 'open'); await t.open(`/${s.id}/`); await page.waitForSelector('#by-space', { state: 'attached' });
  if (await page.locator('#filters-toggle').getAttribute('aria-expanded') !== 'true') await page.click('#filters-toggle');
  eq(await t.text('#space-open'), 'Has space (1)'); await page.click('#space-open');
  deepEq(await page.locator('[data-item]:visible').evaluateAll(x => x.map(e => e.id)), [c.id]); includes(await t.text('#count'), 'has space'); includes(page.url(), 'space=open');
  deepEq(await page.evaluate(() => (window.dataLayer || []).filter(x => x.event === 'pas_filter').map(x => [x.filter_type, x.filter_value])), [['space', 'open']]);
  await page.click('#clear'); ok(await page.locator('[data-item]:visible').count() > 1); excludes(page.url(), 'space=');
  await t.open(`/${s.id}/?space=open`); await page.waitForSelector('#by-space', { state: 'attached' }); deepEq(await page.locator('[data-item]:visible').evaluateAll(x => x.map(e => e.id)), [c.id], 'a link to it');
  await page.setViewportSize({ width: 390, height: 844 }); ok(await wide(page) <= 0, 'fits a phone'); eq(t.errors.join(' | '), ''); await t.close();
});

test('the profile lists them with what the listing says now, “Got a spot” and Stop; nothing about pickup in the line', async ctx => {
  const { site } = ctx, p = fresh(site), q = fresh(site, x => x.id !== p.id), m = await manager(ctx, 'p:' + p.id), pat = person(ctx, 'Pat', 'Lee', 'wsp');
  await say(m, 'p:' + p.id, 'waitlist'); await ask(pat, 'spot', 'p:' + p.id); await ask(pat, 'space', 'p:' + q.id);
  const b = await ctx.browser(), t = await b.context(site, { sid: pat.cookie }), page = await t.open('/profile/'), row = page.locator('#asked li'); await row.first().waitFor(); eq(await row.count(), 2);
  const one = row.filter({ hasText: 'To hear when a spot opens' }), two = row.filter({ hasText: 'Whether there’s space' });
  includes(flat(await one.innerText()), 'It says it has a waitlist, as of'); excludes(flat(await one.innerText()), 'Pickup'); eq(await two.locator('button', { hasText: 'Got a spot' }).count(), 0);
  includes(await one.locator('a').first().getAttribute('href'), '#ask-spot');
  await one.locator('button', { hasText: 'Got a spot' }).click(); await page.waitForFunction(() => document.querySelectorAll('#asked li').length === 1); await two.locator('button', { hasText: 'Stop' }).click(); await page.waitForFunction(() => !document.querySelector('#asked li'));
  includes(await t.text('#asked'), 'Tell me when a spot opens'); eq((await pat.okay('GET', 'profile')).requests.length, 0); eq(t.errors.join(' | '), ''); await t.close();
});

test('its managers: how many are waiting in the side menu, “What now?” and Families asking, never who; both buttons go to the space question, and answering it says who hears; a camp’s too', async ctx => {
  const { site } = ctx, p = fresh(site), key = 'p:' + p.id, m = await manager(ctx, key), a = person(ctx, 'Ana', 'Diaz', 'wsf'), c = person(ctx, 'Ben', 'Ito', 'wsf2');
  await ask(a, 'space', key); await ask(c, 'space', key);
  const b = await ctx.browser(), t = await b.context(site, { sid: m.cookie }), page = await t.open('/managers/'); await page.waitForSelector('[data-now="spots"]');
  includes(await t.text('[data-now="spots"]'), '2 families want to hear about space.'); includes(await t.text('.adm-side a[data-item="asking"]'), '2');
  await page.click('[data-now="spots"] button'); ok(await page.evaluate(() => !!document.activeElement.closest('.claim-space')), 'the cursor is on the space question'); ok(await page.evaluate(() => (window.dataLayer || []).some(x => x.event === 'pas_claim' && x.step === 'now_spots')));
  let sec = await openPart(page, 'asking'); let words = flat(await sec.innerText()); includes(words, 'About space: 2 families.'); includes(words, 'never who'); excludes(words, 'Ana'); excludes(words, a.email);
  await sec.locator('.claim-spots button').click(); ok(await page.evaluate(() => !!document.activeElement.closest('.claim-space')));
  await page.locator('.claim-space:not(.claim-closure) button', { hasText: 'Spots open' }).click(); await page.waitForFunction(() => /tell the 2 families who asked/.test(document.body.innerText)); eq(await page.locator('[data-now="spots"]').count(), 0, 'answered');
  sec = await openPart(page, 'asking'); includes(flat(await sec.innerText()), 'they’re told shortly'); eq(t.errors.join(' | '), ''); await t.close();
  const camp = camps().camps.findLast(x => !used(site).has('c:' + x.id)), cm = await manager(ctx, 'c:' + camp.id); await ask(a, 'space', 'c:' + camp.id);
  const ph = await b.context(site, { sid: cm.cookie, mobile: true }), q = await ph.open('/managers/'); await q.waitForSelector('[data-now="spots"]'); sec = await openPart(q, 'asking'); includes(flat(await sec.innerText()), 'About space: 1 family.'); ok(await wide(q) <= 0, 'fits a phone'); eq(ph.errors.join(' | '), ''); await ph.close();
});

test('a link from “Is there still space?”: it asks once more with the tapped answer first in line, takes it with no sign-in, and a used link says so; nothing loaded from another site', async ctx => {
  const { site } = ctx, p = fresh(site), key = 'p:' + p.id, m = await manager(ctx, key); await say(m, key, 'waitlist'); site.spaceAge(key, 26);
  for (let i = 0; i < 2; i++) await ctx.api().okay('POST', 'push_run', { any: true });   // the first morning run anywhere only notes where things stand
  const mail = await ctx.mail.waitFor(m.email, /still right/), link = new URL(mail.TextBody.match(/https:\/\/\S+\/managers\/space\/\?\S+/)[0]);
  const b = await ctx.browser(), t = await b.context(site, { mobile: true }), page = await t.open(link.pathname + link.search); await page.waitForSelector('[data-space-say]');
  includes(await t.text('[data-space-answer]'), 'You said “Waitlist”'); eq(await t.text('[data-space-answer] .btn.primary'), 'Spots open'); eq(await page.locator('[data-space-say]').count(), 3); ok(await wide(page) <= 0, 'fits a phone');
  eq(site.sql(`SELECT state FROM space WHERE listing = '${key}'`)[0].state, 'waitlist', 'opening it changed nothing');
  await page.click('[data-space-say="full"]'); await page.waitForFunction(() => /says “Full” now/.test(document.body.innerText)); eq(site.sql(`SELECT state FROM space WHERE listing = '${key}'`)[0].state, 'full'); eq(t.outside.length, 0, 'a quiet page');
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('.g-status.bad'); includes(await t.text('[data-space-answer]'), 'has been used');
  await t.open('/managers/space/'); await page.waitForSelector('.g-status.bad'); includes(await t.text('[data-space-answer]'), 'isn’t complete'); eq(t.errors.join(' | '), ''); await t.close();
});
