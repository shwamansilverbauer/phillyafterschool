// "Get premium" in the managers' frame, and what premium includes (step M6), in a browser, on a phone and on a computer,
// with "premiumCta" on as the tests' copy has it and off for one browser (plainFrame(), column() and lpOff() in
// tests/lib/managers.mjs): the one yellow button in the bar for a listing that isn't premium, from any part of it, none
// for a premium one, "Finish signing up" for one signed up and not paid yet, and the right one after picking another
// listing; what it opens, for a paid program, a camp, a program free for families (no price, two lines fewer, and
// premium at no charge from there) and a premium listing ("Your premium"); each line landing in its part, on a premium
// listing at the tool; "Turn on premium" reaching the sign-up box; #premium and "See how it looks"; Hide on two devices
// and back; nothing of it in "What now?"; and switched off, the frame as it was, the column, and the old Premium tab's
// list as it was. Real listings given by hand to made-up accounts, in the test database only.
import { test, ok, eq, deepEq, includes, excludes, matches, someone } from '../lib/harness.mjs';
import { programs, camps } from '../lib/data.mjs';
import { openPart, column, plainFrame, lpOff, inventory } from '../lib/managers.mjs';

const flat = s => s.replace(/\s+/g, ' ').trim();
async function admin(site, data) {   // a form on /edit/claims/, as the owner
  const cookie = site.adminCookie();
  const page = await (await fetch(`${site.base}/edit/claims/`, { headers: { Cookie: cookie } })).text();
  const csrf = /name="csrf" value="([0-9a-f]{64})"/.exec(page)[1];
  await fetch(`${site.base}/edit/claims/`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf, ...data }).toString(), redirect: 'manual' });
}
const grant = (site, email, key) => admin(site, { do: 'claim_grant', email, listing: key });
async function premiumOn(site, key, events = false) {
  const id = String(site.sql(`SELECT id FROM claims WHERE listing = '${key}' AND status = 'ok' ORDER BY id DESC LIMIT 1`)[0].id);
  await admin(site, { do: 'premium_on', id }); if (events) await admin(site, { do: 'events_on', id });
}
// Listings nobody in the tests has claimed, asked about or posted for (the tests share one database).
const used = site => new Set(site.sql('SELECT listing FROM claims UNION SELECT listing FROM requests UNION SELECT listing FROM events UNION SELECT listing FROM space UNION SELECT listing FROM premium').map(r => r.listing));
const freshProgram = (site, free = false) => { const u = used(site); return programs().find(p => (free ? p.price === 'free' : p.price === 'paid') && !p.scope && !p.clubs && !u.has('p:' + p.id) && Object.keys(p.schools || {}).length); };
const freshCamp = site => { const u = used(site); return camps().camps.find(c => c.price === 'paid' && !c.program && !u.has('c:' + c.id)); };   // (one that charges: a camp free for families has no Sponsored tile)
const WEEK = { week: { name: 'Sam', now: { mon: [], tue: [], wed: [], thu: [], fri: [] }, next: { mon: [], tue: [], wed: [], thu: [], fri: [] } } };
async function manager(ctx, tag, keys) {   // an account holding the listings given
  const { site } = ctx, email = someone(tag), s = site.seed(email, 'Pat', 'Lee', 'managers');
  for (const k of keys) await grant(site, email, k);
  return { email, sid: s.sid, api: ctx.api().as(email, 'Pat', 'Lee', 'managers') };
}
const steps = page => page.evaluate(() => (window.dataLayer || []).filter(x => x && x.event === 'pas_claim').map(x => x.step));
const up = page => page.locator('#claims .claim.lf').waitFor();
const open = page => page.locator('#claims .lf-sec').evaluateAll(l => l.filter(e => e.offsetParent !== null).map(e => e.getAttribute('data-item')));
const CTA = '.adm-top .lf-cta a', cta = page => page.locator(CTA);
const lines = page => page.locator('#premium .lf-get-list li').evaluateAll(l => l.map(li => [li.querySelector('.lf-get-say').textContent, (li.querySelector('a') || { textContent: '' }).textContent, (li.querySelector('a') || { hash: '' }).hash]));
const menuItem = page => page.locator('.adm-side a[data-item="premium"] .adm-name').allInnerTexts();
const fits = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const claimOf = async (m, key) => (await m.api.okay('GET', 'claims')).claims.find(x => x.listing === key);
// What the old Premium tab has listed since it was built, and what the item says after it for a listing that pays.
const EIGHT = ['Up to six photos and your logo', 'A section in your own words', 'An offer or event line', 'Your social links, and up to three Instagram posts', 'A button parents use to send you a question', 'Month-by-month numbers, and the schools families come from', 'A flyer to print', 'A pin of your own in Kids’ Playground'];
const PARTS = ['photos', 'photos', 'photos', 'photos', 'photos', 'numbers', 'share', 'photos'], NAME = { photos: 'Photos and words', numbers: 'Who’s looking', share: 'Spread the word', events: 'Your events' };
const TILE = camp => 'A tile on the Sponsored page, from ' + (camp ? 'January to April' : 'May to December');
const TEN = 'Up to 10 events at once, and bringing them in from a page or a sheet';
const listOf = (...more) => EIGHT.map((say, i) => [say, NAME[PARTS[i]], '#' + PARTS[i]]).concat(more.map(([say, part]) => [say, NAME[part], '#' + part]));

test('“Get premium” is the bar’s one yellow button for a listing that isn’t premium, there from every part, on a computer and on a phone, for a parent too; none for a premium one; “Finish signing up” once signed up; the right one after picking another listing', async (ctx) => {
  const { site } = ctx, b = await ctx.browser();
  const p = freshProgram(site), m = await manager(ctx, 'gpone', ['p:' + p.id]); await m.api.okay('POST', 'week_save', WEEK);   // a parent too: the fullest bar there is
  const p1 = freshProgram(site), k1 = 'p:' + p1.id, m3 = await manager(ctx, 'gpmany', [k1]);
  const p2 = freshProgram(site), k2 = 'p:' + p2.id; await grant(site, m3.email, k2); const p3 = freshProgram(site), k3 = 'p:' + p3.id; await grant(site, m3.email, k3);
  await premiumOn(site, k1); await m3.api.okay('POST', 'premium_ask', { listing: k2, plan: 'year' });
  for (const phone of [false, true]) {
    const at = phone ? 'phone' : 'computer', size = phone ? { mobile: true } : { width: 1280 };
    let t = await b.context(site, { sid: m.sid, ...size }), page = await t.open('/managers/'); await up(page);
    eq(flat(await cta(page).innerText()), 'Get premium', at); eq(await cta(page).evaluate(e => getComputedStyle(e).backgroundColor), 'rgb(243, 198, 19)', at + ': yellow');
    eq(await page.locator('.adm-top a, .adm-top button, .adm-side a, main .btn').evaluateAll(l => l.filter(e => e.offsetParent !== null && getComputedStyle(e).backgroundColor === 'rgb(243, 198, 19)').length), 1, at + ': the one yellow button');
    deepEq(await page.locator('.adm-acct > *').allInnerTexts(), ['See your public page', 'View the site', 'Parent Portal', 'Sign out'], at + ': the bar’s links as they were');
    includes(flat(await page.locator('.adm-brand').innerText()).toLowerCase(), 'your listing', at + ': the mark keeps its name');
    const h = await page.locator('.adm-top').evaluate(e => e.getBoundingClientRect().height); ok(h <= (phone ? 96 : 64), `${at}: the bar is ${h} high`); ok(await fits(page), at);
    if (phone) for (const width of [360, 350]) { await page.setViewportSize({ width, height: 780 }); ok(await fits(page), width + ' wide'); ok(await page.locator('.adm-top').evaluate(e => e.getBoundingClientRect().height) <= 96, width + ' wide: still two lines'); }
    if (phone) await page.setViewportSize({ width: 390, height: 844 });
    // there from every part, one tap away
    for (const id of ['dates', 'photos', 'numbers', 'share', 'look', 'foot']) { await openPart(page, id); ok(await cta(page).isVisible(), `${at}: from ${id}`); }
    await cta(page).click(); deepEq(await open(page), ['premium'], at); eq(await page.evaluate(() => document.activeElement.id), 'lf-h-premium', at + ': the cursor on its heading');
    eq(t.errors.length, 0, t.errors.join(' | ')); await t.close();
    // three listings: a premium one, one signed up and not paid yet, one with nothing
    t = await b.context(site, { sid: m3.sid, ...size }); page = await t.open(`/managers/?l=${encodeURIComponent(k1)}`); await up(page);
    const pick = async key => { if (phone) await page.locator('.adm-menu > summary').click(); await page.locator(`${phone ? '.adm-menu nav' : '.adm-side'} .lp-pick-btn[data-listing="${key}"]`).click(); };
    eq(await cta(page).count(), 0, at + ': a premium listing has none'); eq(await page.locator('.lf-cta').isVisible(), false);
    await pick(k2); eq(flat(await cta(page).innerText()), 'Finish signing up', at); ok(await fits(page), at);
    matches(await cta(page).getAttribute('href'), new RegExp('premium/\\?l=' + encodeURIComponent(k2) + '#signup$'));
    if (phone) { await page.setViewportSize({ width: 350, height: 780 }); ok(await fits(page), 'the longer words, 350 wide'); ok(await page.locator('.adm-top').evaluate(e => e.getBoundingClientRect().height) <= 96); await page.setViewportSize({ width: 390, height: 844 }); }
    await pick(k3); eq(flat(await cta(page).innerText()), 'Get premium', at); await pick(k1); eq(await cta(page).count(), 0, at + ': and none again');
    await pick(k2); await cta(page).click(); await page.waitForURL(/\/premium\//); await page.locator('#premium-signup .pm-item h3').first().waitFor();
    includes((await page.locator('#premium-signup .pm-item h3').first().innerText()).toLowerCase(), p2.name.toLowerCase().slice(0, 12), at + ': the sign-up box, with that listing first');
    eq(t.errors.length, 0, t.errors.join(' | ')); await t.close();
  }
});

test('what it opens, for a program: last in the menu under “Premium”; one sentence, the list, the price, the button and “See how it looks”; each line opens its part; counted; “Turn on premium” reaches the sign-up box; nothing of it in “What now?”', async (ctx) => {
  const { site } = ctx, b = await ctx.browser();
  const p = freshProgram(site), key = 'p:' + p.id, m = await manager(ctx, 'gpitem', [key]), c = await claimOf(m, key);
  const WANT = listOf([TILE(false), 'share'], ...(c.events ? [[TEN, 'events']] : []));
  for (const phone of [false, true]) {
    const at = phone ? 'phone' : 'computer', t = await b.context(site, { sid: m.sid, ...(phone ? { mobile: true } : { width: 1280 }) });
    const page = await t.open('/managers/'); await up(page);
    const [from, year] = await page.locator('#claims').evaluate(e => [e.getAttribute('data-pm-from'), e.getAttribute('data-pm-year')]);
    // "What now?" sells nothing, and no price shows before it is asked for
    excludes(flat(await page.locator('#now').innerText()).toLowerCase(), 'premium', at); excludes(await page.locator('#now').innerText(), '$', at); eq(await page.locator('#now a, #now button').filter({ hasText: /premium/i }).count(), 0, at);
    excludes(await page.locator('body').innerText(), `$${from}`, at + ': no price on “What now?”');
    // the menu: a heading of its own, last
    const groups = await page.locator('.adm-side .adm-group').evaluateAll(gs => gs.map(g => [(g.querySelector('.adm-gh') || { textContent: '' }).textContent, [...g.querySelectorAll('a .adm-name')].map(a => a.textContent)]));
    deepEq(groups[groups.length - 1], ['Premium', ['What you get with premium']], at + ': last in the menu'); eq(groups[groups.length - 2][0], 'Your account');
    includes(flat(await page.locator('.adm-side a[data-item="premium"]').textContent()), 'not on yet');
    if (phone) includes(flat(await page.locator('.lf-list li').last().innerText()), 'What you get with premium', 'and in the list of parts');
    await cta(page).click(); deepEq(await open(page), ['premium'], at); eq(new URL(page.url()).hash, '#premium');
    deepEq(await steps(page), ['premium_cta', 'tab_premium'], at + ': the button, then the item');
    await cta(page).click(); deepEq(await steps(page), ['premium_cta', 'tab_premium', 'premium_cta'], at + ': open already, so the item isn’t counted again');
    eq(flat(await page.locator('main h1:visible').innerText()).toLowerCase(), 'what you get with premium');
    deepEq(await lines(page), WANT, at + ': the list');
    // in order: the sentence, the list, the price, the button, the line under it, "See how it looks"
    const text = flat(await page.locator('#premium').innerText()), order = ['which is free and stays free', EIGHT[0], TILE(false), `$${from} a month or $${year} a year.`, 'Turn on premium', 'Your place in every list stays the same either way.', 'See how it looks on your listing'].map(x => text.indexOf(x));
    ok(order.every((x, i) => x > (i ? order[i - 1] : -1)), at + ': in order: ' + order.join(', ')); eq(text.split(`$${from} a month`).length, 2, 'the price once');
    ok(await fits(page), at); ok((await page.locator('.lf-get-list li').evaluateAll(l => l.map(e => e.getBoundingClientRect().height))).every(h => h >= 44), at + ': each line easy to tap');
    // each line opens its part
    for (let i = 0; i < WANT.length; i++) {
      await openPart(page, 'premium'); await page.locator('#premium .lf-get-list li a').nth(i).click();
      const id = WANT[i][2].slice(1); deepEq(await open(page), [id], `${at}: ${WANT[i][0]}`); ok(await page.locator('#' + id).isVisible()); eq(new URL(page.url()).hash, '#' + id);
    }
    await page.goBack(); await page.waitForFunction(() => location.hash === '#premium'); deepEq(await open(page), ['premium'], at + ': Back comes to the item');
    // the whole line is the link
    await page.locator('#premium .lf-get-list li').nth(5).click({ position: { x: 60, y: 12 } }); deepEq(await open(page), ['numbers'], at + ': anywhere on the line');
    // "See how it looks on your listing": the preview, on With premium
    await openPart(page, 'premium'); await page.getByRole('button', { name: 'See how it looks on your listing' }).click();
    await page.locator('.lp-look-btn[data-view="premium"][aria-pressed="true"]').waitFor(); deepEq(await open(page), ['look'], at);
    includes(flat(await page.locator('.lp-look-buy:visible').innerText()), 'This, plus', at + ': the preview’s own words are as they were');
    // "Turn on premium"
    await openPart(page, 'premium'); const go = page.locator('#premium').getByRole('link', { name: 'Turn on premium' });
    matches(await go.getAttribute('href'), new RegExp('premium/\\?l=' + encodeURIComponent(key) + '#signup$'));
    await page.evaluate(() => document.addEventListener('click', e => { if (e.target.closest('a[href$="#signup"]')) e.preventDefault(); }));   // (stay on the page, to read what was counted)
    await go.click(); eq((await steps(page)).pop(), 'premium_open');
    excludes(JSON.stringify(await page.evaluate(() => (window.dataLayer || []).filter(x => x && x.event === 'pas_claim'))), p.id, 'nothing about which listing');
    eq(t.errors.length, 0, at + ': ' + t.errors.join(' | '));
    if (!phone) { await page.goto('about:blank'); await t.open(`/managers/?l=${encodeURIComponent(key)}#premium`); await up(page); await page.locator('#premium').getByRole('link', { name: 'Turn on premium' }).click(); await page.locator('#premium-signup .pm-item h3').first().waitFor(); includes((await page.locator('#premium-signup .pm-item h3').first().innerText()).toLowerCase(), p.name.toLowerCase().slice(0, 12), 'the sign-up box, for that listing'); }
    await t.close();
  }
});

test('#premium opens the item, with ?l= and without, on a new visit and on the open page; a spot’s “See how it looks” still opens the preview; signed up and not paid, “Finish signing up” on the item too', async (ctx) => {
  const { site } = ctx, b = await ctx.browser();
  const p = freshProgram(site), key = 'p:' + p.id, m = await manager(ctx, 'gplink', [key]);
  const t = await b.context(site, { sid: m.sid, width: 1280 }); let page;
  for (const l of ['?l=' + encodeURIComponent(key), '']) { page = await t.open(`/managers/${l}#premium`, 'domcontentloaded'); await up(page); await page.locator('#premium').waitFor(); deepEq(await open(page), ['premium'], l || 'no ?l='); await page.goto('about:blank'); }
  page = await t.open('/managers/'); await up(page);
  await page.evaluate(() => { location.hash = '#premium'; }); await page.locator('#premium').waitFor(); deepEq(await open(page), ['premium'], 'on the open page');
  await openPart(page, 'photos'); await page.locator('#photos .lp-spot-see').click(); await page.locator('.lp-look-btn[data-view="premium"][aria-pressed="true"]').waitFor(); deepEq(await open(page), ['look'], 'a spot’s “See how it looks”');
  await m.api.okay('POST', 'premium_ask', { listing: key, plan: 'month' }); await page.reload(); await up(page);
  await openPart(page, 'premium'); ok(await page.locator('#premium').getByRole('link', { name: 'Finish signing up' }).isVisible()); eq(await page.getByRole('link', { name: 'Turn on premium' }).count(), 0);
  includes(flat(await page.locator('.adm-side a[data-item="premium"]').textContent()), 'signed up');
  eq(t.errors.length, 0, t.errors.join(' | ')); await t.close();
});

test('a camp’s list; a program free for families: no price, without the tile and the ten events, and premium at no charge from there; a premium listing’s “Your premium”: no price, no button, each line at its tool', async (ctx) => {
  const { site } = ctx, b = await ctx.browser();
  const item = async (who, phone = false) => { const t = await b.context(site, { sid: who.sid, ...(phone ? { mobile: true } : { width: 1280 }) }); const page = await t.open('/managers/#premium'); await up(page); await page.locator('#premium').waitFor(); return { t, page }; };
  // A camp.
  const cp = freshCamp(site), ck = 'c:' + cp.id, mc = await manager(ctx, 'gpcamp', [ck]), cc = await claimOf(mc, ck);
  let { t, page } = await item(mc);
  const got = await lines(page); deepEq(got, listOf([TILE(true), 'share'], ...(cc.events ? [[TEN, 'events']] : [])).filter(x => got.some(g => g[0] === x[0])).map(x => (got.find(g => g[0] === x[0])[2] ? x : [x[0], '', ''])), 'a camp’s list, in order');
  deepEq(got.map(x => x[0]), EIGHT.concat([TILE(true)], cc.events ? [TEN] : [])); eq(t.errors.length, 0, t.errors.join(' | ')); await t.close();
  // A program that is free for families.
  const pf = freshProgram(site, true), kf = 'p:' + pf.id, mf = await manager(ctx, 'gpfree', [kf]);
  ({ t, page } = await item(mf, true));
  eq(flat(await cta(page).innerText()), 'Get premium'); deepEq(await lines(page), listOf(), 'no tile and no ten events');
  let text = flat(await page.locator('#premium').innerText()); includes(text, 'Your program is free for families, so premium is free for you too.'); excludes(text, '$'); excludes(text, 'Your place in every list');
  await page.locator('#premium').getByRole('button', { name: 'Turn premium on, at no charge' }).click();
  await page.locator('#claims .g-status.good', { hasText: 'is premium now' }).waitFor();
  deepEq(await open(page), ['premium'], 'still there'); eq(flat(await page.locator('main h1:visible').innerText()).toLowerCase(), 'your premium'); deepEq(await lines(page), listOf(), 'what its no-charge premium has'); eq(await cta(page).count(), 0, 'and no button');
  ok((await steps(page)).includes('premium_open') && (await steps(page)).includes('premium_free')); eq(t.errors.length, 0, t.errors.join(' | ')); await t.close();
  // A premium listing, with the ten events.
  const pp = freshProgram(site), kp = 'p:' + pp.id, mp = await manager(ctx, 'gpprem', [kp]); await premiumOn(site, kp, true); const pc = await claimOf(mp, kp);
  for (const phone of [false, true]) {
    ({ t, page } = await item(mp, phone));
    eq(await cta(page).count(), 0); if (!phone) deepEq(await menuItem(page), ['Your premium']); eq(await page.locator('.adm-side a[data-item="premium"] .adm-say').count(), 0);
    eq(flat(await page.locator('main h1:visible').innerText()).toLowerCase(), 'your premium');
    const want = listOf([TILE(false), 'share'], ...(pc.events ? [[TEN, 'events']] : [])); deepEq(await lines(page), want);
    text = flat(await page.locator('#premium').innerText()); excludes(text, '$'); eq(await page.locator('#premium button, #premium .btn').count(), 0, 'no button'); excludes(text, 'See how it looks');
    const TOOL = [/^photos \(/i, /^in your own words/i, /^an offer or event line/i, /^your social accounts/i, /^questions from parents/i, /^more numbers/i, /^a flyer/i, /^your pin in/i, /^your tile on the sponsored page/i, /^your events/i];
    for (let i = 0; i < want.length; i++) {
      await openPart(page, 'premium'); await page.locator('#premium .lf-get-list li a').nth(i).click(); deepEq(await open(page), [want[i][2].slice(1)], want[i][0]);
      const f = await page.evaluate(() => { const e = document.activeElement, r = e.getBoundingClientRect(); return { say: e.textContent, seen: r.top >= 0 && r.bottom <= innerHeight }; }); matches(f.say, TOOL[i], want[i][0]); ok(f.seen, want[i][0] + ': in view');
    }
    eq(t.errors.length, 0, t.errors.join(' | ')); await t.close();
  }
  // Made premium by hand, without "Events: up to 10": the line isn't there, since it doesn't have them.
  const pq = freshProgram(site), mq = await manager(ctx, 'gpprem1', ['p:' + pq.id]); await premiumOn(site, 'p:' + pq.id);
  ({ t, page } = await item(mq)); deepEq(await lines(page), listOf([TILE(false), 'share'])); await t.close();
});

test('Hide takes the button and the item away with the spots, on two devices; “See what premium adds” brings them back; “Your premium” isn’t an extra and stays', async (ctx) => {
  const { site } = ctx, b = await ctx.browser();
  const p1 = freshProgram(site), k1 = 'p:' + p1.id, m = await manager(ctx, 'gphide', [k1]), p2 = freshProgram(site), k2 = 'p:' + p2.id; await grant(site, m.email, k2); await premiumOn(site, k2);
  const one = await b.context(site, { sid: m.sid, width: 1280 }), two = await b.context(site, { sid: m.sid, mobile: true });
  const at = k => `/managers/?l=${encodeURIComponent(k)}`;
  let page = await one.open(at(k1)); await up(page); ok(await cta(page).isVisible());
  await openPart(page, 'look'); await page.getByRole('button', { name: 'Hide the premium extras on this page' }).click(); await page.locator('#claims .g-status.good', { hasText: 'under Billing and your claim' }).waitFor();
  eq(await cta(page).count(), 0, 'the button goes'); eq(await page.locator('.adm-side a[data-item="premium"], #premium, .lp-spot').count(), 0, 'and the item, and the spots'); deepEq(await open(page), ['look']);
  let other = await two.open(at(k1)); await up(other); eq(await cta(other).count(), 0, 'on the second device too'); eq(await other.locator('#premium, .lf-list a[href="#premium"]').count(), 0);
  await other.goto('about:blank'); other = await two.open(at(k1) + '#premium'); await up(other); deepEq(await open(other), ['now'], 'a link to it opens “What now?”');
  await other.goto('about:blank'); other = await two.open(at(k2) + '#premium'); await up(other); deepEq(await open(other), ['premium']); eq(flat(await other.locator('main h1:visible').innerText()).toLowerCase(), 'your premium', 'a premium listing keeps its own');
  await other.goto('about:blank'); other = await two.open(at(k1)); await up(other);
  await openPart(other, 'foot'); await other.getByRole('button', { name: 'See what premium adds' }).click(); await other.locator('.lp-look-btn[data-view="premium"][aria-pressed="true"]').waitFor();
  ok(await cta(other).isVisible(), 'the button is back'); eq(await other.locator('.adm-side a[data-item="premium"]').count(), 1);
  await page.reload(); await up(page); ok(await cta(page).isVisible(), 'on the first device too'); await cta(page).click(); deepEq(await open(page), ['premium']);
  eq(one.errors.length + two.errors.length, 0, one.errors.concat(two.errors).join(' | ')); await one.close(); await two.close();
});

test('switched off, the frame as it was; with the frame off, or the listing’s page off, nothing of it; the old Premium tab lists the same eight things; and every tool is still in the frame with it on', async (ctx) => {
  const { site } = ctx, b = await ctx.browser();
  const p = freshProgram(site), key = 'p:' + p.id, m = await manager(ctx, 'gpoff', [key]);
  const none = async (page, say) => { eq(await page.locator('.lf-cta, .lf-get, [data-pm-tool]').count(), 0, say); eq(await page.getByText('Get premium', { exact: true }).count(), 0, say); eq(await page.getByText('What you get with premium').count(), 0, say); };
  // "Get premium" off: step M5's frame
  let t = await plainFrame(b, site, { sid: m.sid, width: 1280 }), page = await t.open('/managers/#premium'); await up(page); await page.locator('#look').waitFor();
  await none(page, 'off'); deepEq(await open(page), ['look'], '#premium is the preview'); eq(await page.locator('.lp-look-btn[data-view="premium"]').getAttribute('aria-pressed'), 'true');
  eq(await page.locator('.adm-side .adm-gh').last().textContent(), 'Your account'); const was = await inventory(page), parts = await page.locator('.lp-part').evaluateAll(l => l.map(e => e.id).sort());
  eq(t.errors.length, 0, t.errors.join(' | ')); await t.close();
  // on: the same tools and parts
  t = await b.context(site, { sid: m.sid, width: 1280 }); page = await t.open('/managers/'); await up(page); deepEq(await inventory(page), was, 'the same tools'); deepEq(await page.locator('.lp-part').evaluateAll(l => l.map(e => e.id).sort()), parts, 'the same parts'); await t.close();
  // the frame off: the column
  t = await column(b, site, { sid: m.sid, width: 1280 }); page = await t.open('/managers/'); await page.locator('#claims .claim.lp #look').waitFor(); await none(page, 'the column'); eq(t.errors.length, 0, t.errors.join(' | ')); await t.close();
  // the listing's page off: the tabs, and the Premium tab's list as before
  t = await b.context(site, { sid: m.sid, width: 1280 }); await lpOff(t); page = await t.open('/managers/'); await page.locator('#claims .tabs-bar').first().waitFor(); await none(page, 'the tabs');
  await page.locator('#claims button[data-tab-go="premium"]').first().click(); deepEq(await page.locator('.pm-tease .pm-locks li').allInnerTexts(), EIGHT, 'the same eight, in the same order');
  includes(flat(await page.locator('.pm-tease').innerText()), 'a month.'); eq(t.errors.length, 0, t.errors.join(' | ')); await t.close();
});
