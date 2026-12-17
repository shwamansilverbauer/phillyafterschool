// Payments through Stripe, and the Sponsored page (step P7). Stripe's webhook (stripe/hook.php) with events in
// Stripe's own shape, signed with a made-up signing secret: a payment turns premium on with no click by the owner, once;
// unsigned, stale and wrongly signed events change nothing; a cancellation keeps premium to the end of what was paid; a
// failed renewal emails once and ends premium seven days later unless paid; a payment that names no listing, or one
// nobody holds, waits on the Needs-you page; a free program turns premium on at no charge; and premium paid through
// Stripe comes with a labeled tile on the Sponsored page (camps January to April, after-school programs the rest of the
// year), with its line checked and its views counted. Nothing reaches Stripe or an inbox.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test, ok, eq, includes, excludes, someone, ROOT, TODAY } from '../lib/harness.mjs';
import { programs, camps } from '../lib/data.mjs';

// A made-up signing secret, put together here so the secret scan in 01-build.mjs doesn't mistake it for a real one.
const SECRET = ['whsec', 'testsecret0123456789'].join('_');
const keyFile = site => path.join(site.dir, 'phillyafterschool-stripe.key');
let n = 0;
const evId = () => 'evt_test' + Date.now().toString(36) + (n++).toString(36) + 'x';
// An event as Stripe sends it, and the Stripe-Signature header over its exact bytes.
const event = (type, object, live = false) => ({ id: evId(), object: 'event', type, livemode: live, created: Math.floor(Date.now() / 1000), data: { object } });
const sign = (raw, secret = SECRET, t = Math.floor(Date.now() / 1000)) => `t=${t},v1=${crypto.createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex')}`;
async function hook(site, ev, { secret = SECRET, t, header } = {}) {
  const raw = JSON.stringify(ev);
  const r = await fetch(`${site.base}/stripe/hook.php`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(header === null ? {} : { 'Stripe-Signature': header || sign(raw, secret, t) }) }, body: raw });
  return { status: r.status, body: await r.json().catch(() => null) };
}
// A checkout through one of the site's premium Payment Links (the ids in the tests' settings) for a subscription,
// unless another link is given.
const LINKS = { subscription: 'plink_testpremiumyear01' };
const session = (ref, mode, extra = {}) => ({ id: 'cs_test_' + crypto.randomBytes(6).toString('hex'), object: 'checkout.session', mode, payment_status: 'paid', payment_link: LINKS[mode] || null, client_reference_id: ref, customer: 'cus_' + crypto.randomBytes(5).toString('hex'), subscription: mode === 'subscription' ? 'sub_' + crypto.randomBytes(5).toString('hex') : null, amount_total: mode === 'subscription' ? 19000 : 25000, ...extra });
const ref = key => key.replace(':', '_');
const premiumRow = (site, key) => site.sql(`SELECT * FROM premium WHERE listing = '${key}'`)[0];
const eventRow = (site, id) => site.sql(`SELECT * FROM stripe_events WHERE id = '${id}'`)[0];
// The owner gives a listing to a manager by hand (the claims page's own form), so its claim stands.
async function grant(site, email, key, first = 'Mo', last = 'Reyes') {
  site.seed(email, first, last);
  const cookie = site.adminCookie();
  const page = await (await fetch(`${site.base}/edit/claims/`, { headers: { Cookie: cookie } })).text();
  const csrf = /name="csrf" value="([0-9a-f]{64})"/.exec(page)[1];
  const r = await fetch(`${site.base}/edit/claims/`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf, do: 'claim_grant', email, listing: key }).toString(), redirect: 'manual' });
  ok(decodeURIComponent(r.headers.get('location') || '').includes('now holds'), 'the listing was given by hand');
}
const claimOf = async (ctx, email, key) => (await ctx.api().as(email).okay('GET', 'claims')).claims.find(c => c.listing === key);
// Listings no earlier test has claimed or made premium (the tests share one database), the i-th of them.
const untouched = (site, keys) => {
  const used = new Set(site.sql("SELECT listing FROM claims UNION SELECT listing FROM premium UNION SELECT listing FROM sponsored").map(r => r.listing));
  return keys.filter(k => !used.has(k));
};
const paidProgram = (site, i) => programs().find(p => 'p:' + p.id === untouched(site, programs().filter(x => x.price === 'paid' && !x.scope).map(x => 'p:' + x.id))[i]);
const freeProgram = site => programs().find(p => 'p:' + p.id === untouched(site, programs().filter(x => x.price === 'free' && !x.scope).map(x => 'p:' + x.id))[0]);
const camp = (site, i) => camps().camps.find(c => 'c:' + c.id === untouched(site, camps().camps.filter(x => !x.program).map(x => 'c:' + x.id))[i]);

test('the webhook: a signed payment makes a listing premium with no click, once; unsigned, stale, wrongly signed and unknown events change nothing', async (ctx) => {
  const { site, mail } = ctx;
  const p = paidProgram(site, 0), key = 'p:' + p.id, mgr = someone('pay-mgr');
  fs.rmSync(keyFile(site), { force: true });
  const s0 = session(ref(key), 'subscription');
  // No signing secret on the host yet: Stripe is told to try again later, and nothing is written.
  eq((await hook(site, event('checkout.session.completed', s0))).status, 503);
  fs.writeFileSync(keyFile(site), SECRET + '\n');
  await grant(site, mgr, key);
  await ctx.api().as(mgr).okay('POST', 'premium_ask', { listing: key, plan: 'year' });
  // Refused: no signature, another secret, too old, a body changed after signing, an event of the wrong shape.
  const ev = event('checkout.session.completed', s0);
  eq((await hook(site, ev, { header: null })).status, 400);
  eq((await hook(site, ev, { secret: ['whsec', 'somebodyelse000000'].join('_') })).status, 400);
  eq((await hook(site, ev, { t: Math.floor(Date.now() / 1000) - 1000 })).status, 400);
  const raw = JSON.stringify(ev), tampered = raw.replace('19000', '1');
  eq((await fetch(`${site.base}/stripe/hook.php`, { method: 'POST', headers: { 'Stripe-Signature': sign(raw) }, body: tampered })).status, 400);
  eq((await hook(site, { id: 'not-an-event', type: 'x', data: {} })).status, 400);
  ok(!premiumRow(site, key), 'nothing turned on');
  // The groups API won't take the event straight, even with the site's own header.
  eq((await ctx.api().post('stripe_hook', ev)).status, 403);
  // Signed: premium at once, with Stripe's ids and the plan the manager signed up for, and the manager is emailed.
  let r = await hook(site, ev);
  eq(r.status, 200); eq(r.body.state, 'done');
  const row = premiumRow(site, key);
  eq(row.via, 'stripe'); eq(row.sub, s0.subscription); eq(row.customer, s0.customer); eq(row.plan, 'year'); eq(row.ends, 0); eq(row.events, 1, 'up to ten events come with it (step B1)');
  const m = await mail.waitFor(mgr, /is a premium listing now/);
  includes(m.TextBody, 'Your payment came through'); includes(m.TextBody, 'Manage billing'); includes(m.TextBody, '/managers/');
  // Once: the same event again is "seen", and nobody is emailed twice.
  const before = mail.to(mgr).length;
  r = await hook(site, ev);
  eq(r.body.state, 'seen'); eq(mail.to(mgr).length, before);
  eq(site.sql(`SELECT COUNT(*) AS n FROM stripe_events WHERE id = '${ev.id}'`)[0].n, 1);
  // An event type the site doesn't act on is answered and left alone.
  eq((await hook(site, event('customer.created', { id: 'cus_x' }))).body.state, 'ignored');
  // Only the site's own Payment Links count. Another link of the account (the Support page's monthly one, a dollar a
  // month) carrying a listing's key turns nothing on and waits for the owner; with no key it is none of the site's
  // business; the premium link set up as a one-time payment is held too.
  const q = paidProgram(site, 0), qkey = 'p:' + q.id;
  await grant(site, someone('pay-link'), qkey);
  const other = event('checkout.session.completed', session(ref(qkey), 'subscription', { payment_link: 'plink_supportmonthly01', amount_total: 100 }));
  eq((await hook(site, other)).body.state, 'held'); eq(eventRow(site, other.id).why, 'link'); ok(!premiumRow(site, qkey), 'not premium for a dollar');
  eq((await hook(site, event('checkout.session.completed', session('', 'payment', { payment_link: 'plink_supportonce0001', amount_total: 500 })))).body.state, 'ignored');
  eq((await hook(site, event('checkout.session.completed', session(ref(qkey), 'payment', { payment_link: null })))).body.state, 'held');
  const odd = event('checkout.session.completed', session(ref(qkey), 'payment', { payment_link: 'plink_testpremiummonth01' }));
  eq((await hook(site, odd)).body.state, 'held'); eq(eventRow(site, odd.id).why, 'mode'); ok(!premiumRow(site, qkey));
  const needsNow = await (await fetch(`${site.base}/edit/needs/`, { headers: { Cookie: site.adminCookie() } })).text();
  includes(needsNow, 'isn’t one of the premium ones');
  // The manager's tools: premium, paid through Stripe, with Manage billing; the sign-up no longer waits for the owner.
  const c = await claimOf(ctx, mgr, key);
  ok(c.premium, 'premium tools'); eq(c.premium.billing.via, 'stripe'); eq(c.premium.billing.link, 'https://billing.stripe.com/p/login/test_portal0001');
  const needs = await (await fetch(`${site.base}/edit/needs/`, { headers: { Cookie: site.adminCookie() } })).text();
  excludes(needs.slice(needs.indexOf('Premium sign-ups'), needs.indexOf('Premium sign-ups') + 2000), p.name, 'no longer a sign-up waiting');
  const prem = await (await fetch(`${site.base}/edit/premium/`, { headers: { Cookie: site.adminCookie() } })).text();
  includes(prem, 'paid through Stripe');
});

test('a cancellation keeps premium to the end of what was paid for; a failed renewal emails once and ends premium seven days later unless it is paid', async (ctx) => {
  const { site, mail } = ctx;
  fs.writeFileSync(keyFile(site), SECRET + '\n');
  const p = paidProgram(site, 0), key = 'p:' + p.id, mgr = someone('pay-cancel');
  await grant(site, mgr, key);
  const s = session(ref(key), 'subscription');
  eq((await hook(site, event('checkout.session.completed', s))).body.state, 'done');
  const now = Math.floor(Date.now() / 1000);
  // Cancelled in Stripe, paid to three days from now (newer Stripe versions keep the period on the item).
  let r = await hook(site, event('customer.subscription.deleted', { id: s.subscription, object: 'subscription', customer: s.customer, status: 'canceled', items: { data: [{ current_period_end: now + 3 * 86400 }] } }));
  eq(r.body.state, 'done');
  eq(premiumRow(site, key).ends, now + 3 * 86400);
  let c = await claimOf(ctx, mgr, key);
  ok(c.premium, 'still premium until then'); ok(c.premium.billing.ends, 'the manager sees when it ends');
  // A subscription that ended with nothing left to run: premium stops now, and the hourly job takes the row away.
  r = await hook(site, event('customer.subscription.deleted', { id: s.subscription, object: 'subscription', customer: s.customer, current_period_end: now - 60 }));
  c = await claimOf(ctx, mgr, key);
  eq(c.premium, null, 'premium off'); ok(premiumRow(site, key), 'the row is kept until the hourly job');
  await ctx.api().okay('POST', 'push_run', { dry: false });
  ok(!premiumRow(site, key), 'the hourly job took it away; what the program added is kept');
  // A failed renewal: one email, premium on for seven days, then off unless a payment comes in.
  const q = paidProgram(site, 0), qkey = 'p:' + q.id, qmgr = someone('pay-fail');
  await grant(site, qmgr, qkey);
  const qs = session(ref(qkey), 'subscription');
  await hook(site, event('checkout.session.completed', qs));
  const failed = () => event('invoice.payment_failed', { id: 'in_' + crypto.randomBytes(5).toString('hex'), object: 'invoice', customer: qs.customer, parent: { subscription_details: { subscription: qs.subscription } }, amount_due: 1900 });
  eq((await hook(site, failed())).body.state, 'done');
  const told = await mail.waitFor(qmgr, /didn’t go through/);
  includes(told.TextBody, 'Premium stays on until'); includes(told.TextBody, 'https://billing.stripe.com/p/login/test_portal0001');
  const count = mail.to(qmgr).length;
  await hook(site, failed());
  eq(mail.to(qmgr).length, count, 'Stripe’s own retries don’t email again');
  ok((await claimOf(ctx, qmgr, qkey)).premium.billing.unpaid, 'the manager sees the date');
  // Paid after all: the date is cleared.
  await hook(site, event('invoice.paid', { id: 'in_' + crypto.randomBytes(5).toString('hex'), object: 'invoice', customer: qs.customer, subscription: qs.subscription }));
  eq(premiumRow(site, qkey).unpaid, 0);
  // Failed again, and seven days pass with no payment: off.
  await hook(site, failed());
  site.premiumUnpaid(qkey, 8);
  eq((await claimOf(ctx, qmgr, qkey)).premium, null, 'premium off after seven unpaid days');
});

test('payments the site can’t match wait on the Needs-you page for Decide: Make it premium attaches one, Set aside clears one', async (ctx) => {
  const { site } = ctx;
  fs.writeFileSync(keyFile(site), SECRET + '\n');
  const p = paidProgram(site, 0), key = 'p:' + p.id;
  // Nobody holds the claim: held, nothing turned on.
  const s = session(ref(key), 'subscription'), ev = event('checkout.session.completed', s);
  eq((await hook(site, ev)).body.state, 'held');
  ok(!premiumRow(site, key)); eq(eventRow(site, ev.id).why, 'no-claim');
  // Paid without the site's link, and a test payment for a listing that isn't there.
  const ev2 = event('checkout.session.completed', session('', 'subscription'));
  eq((await hook(site, ev2)).body.state, 'held');
  const ev3 = event('checkout.session.completed', session('p_no-such-listing-here', 'subscription'));
  eq((await hook(site, ev3)).body.state, 'held'); eq(eventRow(site, ev3.id).why, 'no-listing');
  // The owner's Needs-you page lists them, with Stripe's link; someone with Listings alone doesn't get the page.
  const owner = site.adminCookie();
  let needs = await (await fetch(`${site.base}/edit/needs/`, { headers: { Cookie: owner } })).text();
  includes(needs, 'Payments that match no listing'); includes(needs, `id="pay-${ev.id}"`); includes(needs, 'Nobody holds this listing’s claim');
  includes(needs, `https://dashboard.stripe.com/test/events/${ev.id}`); includes(needs, 'test payment');
  const home = await (await fetch(`${site.base}/edit/home/`, { headers: { Cookie: owner } })).text();
  ok(/\d+ payments?/.test(home), 'the admin home counts them');
  // The manager comes along; Make it premium attaches the held payment, so Stripe's later events reach the listing.
  const mgr = someone('pay-late');
  await grant(site, mgr, key);
  const claims = await (await fetch(`${site.base}/edit/claims/`, { headers: { Cookie: owner } })).text();
  const csrf = /name="csrf" value="([0-9a-f]{64})"/.exec(claims)[1];
  const cid = site.sql(`SELECT c.id FROM claims c JOIN users u ON u.id = c.user_id WHERE u.email = '${mgr}' AND c.listing = '${key}'`)[0].id;
  const r = await fetch(`${site.base}/edit/claims/`, { method: 'POST', headers: { Cookie: owner, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf, do: 'premium_on', id: String(cid) }).toString(), redirect: 'manual' });
  includes(decodeURIComponent(r.headers.get('location')), 'held payment through Stripe is attached');
  eq(premiumRow(site, key).sub, s.subscription); eq(eventRow(site, ev.id).state, 'done');
  // Set aside, for the one paid without the site's link.
  needs = await (await fetch(`${site.base}/edit/needs/`, { headers: { Cookie: owner } })).text();
  const ncsrf = /name="csrf" value="([0-9a-f]{64})"/.exec(needs)[1];
  const post = (cookie, fields) => fetch(`${site.base}/edit/needs/`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(fields).toString(), redirect: 'manual' });
  let a = await post(owner, { csrf: ncsrf, do: 'pay_aside', pay: ev2.id });
  includes(decodeURIComponent(a.headers.get('location')), 'Set aside'); eq(eventRow(site, ev2.id).state, 'aside');
  // Someone on the team without Decide doesn't get the page, and is refused whatever they send.
  const tok = (await (await fetch(`${site.base}/edit/people/`, { headers: { Cookie: owner } })).text()).match(/name="csrf" value="([0-9a-f]{64})"/)[1];
  const add = (email, name, preset) => fetch(`${site.base}/edit/people/`, { method: 'POST', headers: { Cookie: owner, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf: tok, do: 'add', email, name, preset }).toString(), redirect: 'manual' });
  const pub = someone('pay-creative'), mkt = someone('pay-marketing');
  await add(pub, 'Rae', 'creative'); await add(mkt, 'Lou', 'marketing');
  eq(site.sql(`SELECT COUNT(*) AS n FROM editors WHERE email IN ('${pub}', '${mkt}')`)[0].n, 2, 'both are on the team');
  const asMkt = 'pas_s=' + site.seed(mkt, 'Lou').sid;
  eq((await fetch(`${site.base}/edit/needs/`, { headers: { Cookie: asMkt }, redirect: 'manual' })).headers.get('location'), '../home/');
  excludes(await (await fetch(`${site.base}/edit/home/`, { headers: { Cookie: asMkt } })).text(), 'payment', 'nothing about payments on their home');
  a = await post('pas_s=' + site.seed(pub, 'Rae').sid, { csrf: ncsrf, do: 'pay_aside', pay: ev3.id });
  eq(a.headers.get('location'), '../home/'); eq(eventRow(site, ev3.id).state, 'held');
});

test('a free program turns premium on at no charge with one button; a program with a price can’t', async (ctx) => {
  const { site } = ctx;
  const f = freeProgram(site), fkey = 'p:' + f.id, fm = someone('free-mgr');
  await grant(site, fm, fkey);
  let c = await claimOf(ctx, fm, fkey);
  eq(c.free, true); eq(c.premium, null);
  await ctx.api().as(fm).okay('POST', 'premium_free', { listing: fkey });
  c = await claimOf(ctx, fm, fkey);
  ok(c.premium, 'premium now'); eq(c.premium.billing.via, 'free'); eq(premiumRow(site, fkey).events, 0, 'free premium has the one free event'); eq(c.events.limit, 1); eq(c.premium.billing.link, '', 'nothing to bill');
  const p = paidProgram(site, 0), pkey = 'p:' + p.id, pm = someone('paid-mgr');
  await grant(site, pm, pkey);
  await ctx.api().as(pm).fails('POST', 'premium_free', { listing: pkey }, 'paid', 403);
  await ctx.api().as(someone('not-mgr')).fails('POST', 'premium_free', { listing: fkey }, 'claim', 403);
  ok(!premiumRow(site, pkey));
});

// A listing made premium by a payment through Stripe, for a manager who holds it.
async function paidPremium(site, key, mgr) {
  await grant(site, mgr, key);
  eq((await hook(site, event('checkout.session.completed', session(ref(key), 'subscription')))).body.state, 'done');
}
const esc = t => t.replace(/&/g, '&amp;').replace(/'/g, '&#039;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

test('the Sponsored page: premium (paid through Stripe or made by hand) comes with a labeled tile, camps from January to April and after-school programs the rest of the year; a free program’s no-charge premium and plain listings get none; the line is checked first, views and clicks are counted, and the owner can take a tile off', async (ctx) => {
  const { site, mail } = ctx;
  fs.writeFileSync(keyFile(site), SECRET + '\n');
  site.sponsoredClear();
  site.sponsorSeason('c');
  try {
    // The page: built with its switch on, labeled, out of search engines, in the footer, and on the premium page.
    const page = site.read('sponsored/index.html');
    includes(page, 'What’s a sponsored post?'); includes(page, 'A sponsored post comes with a premium account.'); excludes(page, 'sp-flag'); includes(page, 'data-sponsored'); includes(page, 'noindex');
    includes(page, 'Sponsored summer camps'); includes(page, 'Sponsored after-school programs');
    includes(site.read('index.html'), 'href="sponsored/"');
    excludes(site.read('sitemap.xml'), '/sponsored/');
    includes(site.read('premium/index.html'), 'And a tile on the Sponsored page.');
    const campsMain = site.read('summer-camps/index.html'); excludes(campsMain.slice(campsMain.indexOf('<main'), campsMain.indexOf('</main>')), 'Sponsored', 'nothing paid on the camps list (the menu and the footer link to the page)');
    // A camp whose premium is paid through Stripe has a tile in camp season, and its email says so.
    const c1 = camp(site, 0), k1 = 'c:' + c1.id, m1 = someone('sp-camp');
    await paidPremium(site, k1, m1);
    includes((await mail.waitFor(m1, /is a premium listing now/)).TextBody, 'It also comes with a tile on the site’s Sponsored page');
    let d = await ctx.api().okay('GET', 'sponsored');
    eq(d.on, true); eq(d.kind, 'camps');
    let t = d.tiles.find(x => x.l === k1);
    ok(t, 'its tile'); eq(t.n, c1.name); ok(t.u && !/^https?:/.test(t.u), 'opens its listing on this site'); ok(!('line' in t), 'the line waits for its check');
    eq(d.tiles.length, 1, 'only premium');
    let cl = await claimOf(ctx, m1, k1);
    eq(cl.sponsor.paid, true); eq(cl.sponsor.showing, true); eq(cl.sponsor.inSeason, true); eq(cl.sponsor.tile.n, c1.name);
    // A camp that is claimed but not premium: no tile and no tab. Made premium by hand, it gets one; premium off, it goes.
    const c2 = camp(site, 0), k2 = 'c:' + c2.id, m2 = someone('sp-plain');
    await grant(site, m2, k2);
    eq((await claimOf(ctx, m2, k2)).sponsor, null);
    await ctx.api().as(m2).fails('POST', 'extra_save', { listing: k2, kind: 'sponsor', body: 'A line for a camp without premium' }, 'off', 403);
    const owner = site.adminCookie();
    const claims = await (await fetch(`${site.base}/edit/claims/`, { headers: { Cookie: owner } })).text();
    const csrf = /name="csrf" value="([0-9a-f]{64})"/.exec(claims)[1];
    const cid = site.sql(`SELECT c.id FROM claims c JOIN users u ON u.id = c.user_id WHERE u.email = '${m2}' AND c.listing = '${k2}'`)[0].id;
    await fetch(`${site.base}/edit/claims/`, { method: 'POST', headers: { Cookie: owner, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf, do: 'premium_on', id: String(cid) }).toString(), redirect: 'manual' });
    cl = await claimOf(ctx, m2, k2);
    eq(cl.sponsor.paid, true); eq(cl.sponsor.showing, true);
    ok((await ctx.api().okay('GET', 'sponsored')).tiles.some(x => x.l === k2), 'premium made by hand gets a tile too');
    await fetch(`${site.base}/edit/claims/`, { method: 'POST', headers: { Cookie: owner, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf, do: 'premium_off', id: String(cid) }).toString(), redirect: 'manual' });
    ok(!(await ctx.api().okay('GET', 'sponsored')).tiles.some(x => x.l === k2), 'premium off by hand, the tile goes with it');
    eq((await claimOf(ctx, m2, k2)).sponsor, null, 'and the tab');
    // A program paid through Stripe waits for its season.
    const p1 = paidProgram(site, 0), pk = 'p:' + p1.id, pm = someone('sp-prog');
    await paidPremium(site, pk, pm);
    cl = await claimOf(ctx, pm, pk);
    eq(cl.sponsor.inSeason, false); eq(cl.sponsor.showing, false); ok(!(await ctx.api().okay('GET', 'sponsored')).tiles.some(x => x.l === pk));
    // The line, checked like an offer line before it shows.
    await ctx.api().as(m1).fails('POST', 'extra_save', { listing: k1, kind: 'sponsor', body: 'short' }, 'short');
    await ctx.api().as(m1).okay('POST', 'extra_save', { listing: k1, kind: 'sponsor', body: 'Outdoor science by the creek, ages 6 to 12.' });
    const xid = site.sql(`SELECT id FROM extras WHERE listing = '${k1}' AND kind = 'sponsor' AND status = 'new'`)[0].id;
    await fetch(`${site.base}/edit/claims/`, { method: 'POST', headers: { Cookie: owner, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf, do: 'extra_ok', id: String(xid) }).toString(), redirect: 'manual' });
    d = await ctx.api().okay('GET', 'sponsored');
    eq(d.tiles.find(x => x.l === k1).line, 'Outdoor science by the creek, ages 6 to 12.');
    // Seen and opened: counted for the listing, a number, and never its own managers' visits.
    await ctx.api().okay('POST', 'sponsored_hit', { k: 'view', ls: [k1, k2, pk] });
    await ctx.api().okay('POST', 'sponsored_hit', { k: 'click', l: k1 });
    await ctx.api().as(m1).okay('POST', 'sponsored_hit', { k: 'click', l: k1 });
    cl = await claimOf(ctx, m1, k1);
    eq(cl.sponsor.views, 1); eq(cl.sponsor.clicks, 1);
    eq(site.sql(`SELECT COUNT(*) AS n FROM sponsored_hits WHERE listing IN ('${k2}', '${pk}')`)[0].n, 0, 'only tiles on the page are counted');
    // Premium listings shows each premium listing's tile this season; taking one off keeps it premium, and Put it back
    // undoes it.
    let cp = await (await fetch(`${site.base}/edit/premium/`, { headers: { Cookie: owner } })).text();
    let part = cp.slice(cp.indexOf('id="tiles"'), cp.indexOf('</ol>', cp.indexOf('id="tiles"')));
    includes(part, '<b>1</b> on the Sponsored page now'); excludes(part, esc(c2.name), 'premium off: not listed');
    const row1 = part.slice(part.indexOf(esc(c1.name)), part.indexOf('</li>', part.indexOf(esc(c1.name))));
    includes(row1, 'On the page'); includes(row1, 'Seen 1, opened 1 this season'); includes(row1, 'Take the tile off');
    let r = await fetch(`${site.base}/edit/premium/`, { method: 'POST', headers: { Cookie: owner, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf, do: 'tile_off', tile: k1 }).toString(), redirect: 'manual' });
    includes(decodeURIComponent(r.headers.get('location') || ''), 'still premium');
    ok(!(await ctx.api().okay('GET', 'sponsored')).tiles.some(x => x.l === k1), 'off the page');
    cl = await claimOf(ctx, m1, k1); eq(cl.sponsor.off, true); ok(cl.premium, 'still premium');
    cp = await (await fetch(`${site.base}/edit/premium/`, { headers: { Cookie: owner } })).text();
    includes(cp, '<b>0</b> on the Sponsored page now, <b>1</b> taken off this season'); includes(cp, 'Taken off this season'); includes(cp, 'Put it back');
    await fetch(`${site.base}/edit/premium/`, { method: 'POST', headers: { Cookie: owner, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf, do: 'tile_on', tile: k1 }).toString(), redirect: 'manual' });
    ok((await ctx.api().okay('GET', 'sponsored')).tiles.some(x => x.l === k1), 'back on');
    // Someone with Listings alone sees the list but no button.
    const lm = someone('sp-tiles-mkt');
    const ptok = (await (await fetch(`${site.base}/edit/people/`, { headers: { Cookie: owner } })).text()).match(/name="csrf" value="([0-9a-f]{64})"/)[1];
    await fetch(`${site.base}/edit/people/`, { method: 'POST', headers: { Cookie: owner, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf: ptok, do: 'add', email: lm, name: 'Lou', preset: 'marketing' }).toString(), redirect: 'manual' });
    cp = await (await fetch(`${site.base}/edit/premium/`, { headers: { Cookie: 'pas_s=' + site.seed(lm, 'Lou').sid } })).text();
    includes(cp, '<b>1</b> on the Sponsored page now'); includes(cp, 'On the page'); excludes(cp, 'Take the tile off');
    // The tile follows premium: a cancellation keeps it to the end of what was paid for, then it goes.
    const sub = premiumRow(site, k1).sub, now = Math.floor(Date.now() / 1000);
    await hook(site, event('customer.subscription.deleted', { id: sub, object: 'subscription', customer: premiumRow(site, k1).customer, current_period_end: now + 86400 }));
    ok((await ctx.api().okay('GET', 'sponsored')).tiles.some(x => x.l === k1), 'on to the end of what was paid for');
    await hook(site, event('customer.subscription.deleted', { id: sub, object: 'subscription', customer: premiumRow(site, k1).customer, current_period_end: now - 60 }));
    ok(!(await ctx.api().okay('GET', 'sponsored')).tiles.some(x => x.l === k1), 'gone with premium');
    // After-school season: the program shows, the camps don't, and a free program's no-charge premium gets no tile.
    site.sponsorSeason('p');
    const f = freeProgram(site), fk = 'p:' + f.id, fm = someone('sp-free');
    await grant(site, fm, fk);
    await ctx.api().as(fm).okay('POST', 'premium_free', { listing: fk });
    d = await ctx.api().okay('GET', 'sponsored');
    eq(d.kind, 'programs');
    t = d.tiles.find(x => x.l === pk);
    ok(t, 'the program’s tile'); eq(t.u, `programs/${p1.id}/`);
    ok(!d.tiles.some(x => x.l === fk || x.l[0] === 'c'), 'no free program, no camps');
    eq((await claimOf(ctx, fm, fk)).sponsor.paid, false);
    cl = await claimOf(ctx, pm, pk); eq(cl.sponsor.showing, true); eq(cl.sponsor.kind, 'p');
    await ctx.api().as(pm).okay('POST', 'extra_save', { listing: pk, kind: 'sponsor', body: 'Homework help, then chess or soccer until 6.' });
  } finally { site.sponsorSeason(null); }
});

test('the Sponsored page with its switch off: no page, no footer link, nothing on the premium page', async () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-sponsored-'));
  try {
    for (const f of ['build.mjs', 'site.config.json', 'data', 'src', 'email', 'scripts']) fs.cpSync(path.join(ROOT, f), path.join(work, f), { recursive: true });
    // Off in this copy, whatever the repository says (the owner turns it on at /edit/switches/).
    const swFile = path.join(work, 'data/switches.json');
    fs.writeFileSync(swFile, JSON.stringify({ ...JSON.parse(fs.readFileSync(swFile, 'utf8')), sponsored: false }, null, 2));
    const r = spawnSync('node', ['build.mjs'], { cwd: work, encoding: 'utf8', env: { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1' }, maxBuffer: 64e6 });
    eq(r.status, 0, (r.stdout || '') + (r.stderr || ''));
    ok(!fs.existsSync(path.join(work, 'dist/sponsored/index.html')), 'no page');
    excludes(fs.readFileSync(path.join(work, 'dist/index.html'), 'utf8'), 'href="sponsored/"');
    const pp = path.join(work, 'dist/premium/index.html');
    if (fs.existsSync(pp)) excludes(fs.readFileSync(pp, 'utf8'), 'And a tile on the Sponsored page.');
    includes(fs.readFileSync(path.join(work, 'dist/groups/api.php'), 'utf8'), '"sponsored":false');
    ok(fs.existsSync(path.join(work, 'dist/stripe/hook.php')), 'the webhook is there whatever the switch says');
  } finally { fs.rmSync(work, { recursive: true, force: true }); }
});
