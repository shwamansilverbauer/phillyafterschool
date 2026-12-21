// The Sponsored page and the managers' Sponsored tile tab in a browser (step P7). A tile comes with premium paid through
// Stripe. In camp season a family sees the season's heading and labeled tiles that open each listing on this site, and
// the page counts a view once per tab and a click per click, on the site's own server: no other site is told which tile
// was seen or opened. A premium listing's manager sees when the tile shows, the tile as families will see it with the
// line as it's typed, and the counts.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { openPart } from '../lib/managers.mjs';
import { test, ok, eq, includes, excludes, someone } from '../lib/harness.mjs';
import { camps, programs } from '../lib/data.mjs';

// A made-up signing secret, put together here so the secret scan in 01-build.mjs doesn't mistake it for a real one.
const SECRET = ['whsec', 'testsecret0123456789'].join('_');
const flat = s => s.replace(/\s+/g, ' ').trim();
// Premium paid through Stripe: a subscription through one of the tests' premium Payment Links.
async function pay(site, key) {
  const now = Math.floor(Date.now() / 1000);
  const ev = { id: 'evt_web' + crypto.randomBytes(6).toString('hex'), object: 'event', type: 'checkout.session.completed', livemode: false, created: now,
    data: { object: { id: 'cs_test_' + crypto.randomBytes(6).toString('hex'), object: 'checkout.session', mode: 'subscription', payment_status: 'paid', payment_link: 'plink_testpremiummonth01', client_reference_id: key.replace(':', '_'), customer: 'cus_web' + crypto.randomBytes(4).toString('hex'), subscription: 'sub_web' + crypto.randomBytes(4).toString('hex'), amount_total: 1900 } } };
  const raw = JSON.stringify(ev), sig = crypto.createHmac('sha256', SECRET).update(`${now}.${raw}`).digest('hex');
  const r = await fetch(`${site.base}/stripe/hook.php`, { method: 'POST', headers: { 'Stripe-Signature': `t=${now},v1=${sig}` }, body: raw });
  return (await r.json()).state;
}
async function grant(site, email, key) {
  site.seed(email, 'Mo', 'Reyes');
  const cookie = site.adminCookie();
  const page = await (await fetch(`${site.base}/edit/claims/`, { headers: { Cookie: cookie } })).text();
  const csrf = /name="csrf" value="([0-9a-f]{64})"/.exec(page)[1];
  await fetch(`${site.base}/edit/claims/`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf, do: 'claim_grant', email, listing: key }).toString(), redirect: 'manual' });
}
// Listings no earlier test has claimed or made premium (the tests share one database).
const used = site => new Set(site.sql('SELECT listing FROM claims UNION SELECT listing FROM premium').map(r => r.listing));
const freshCamp = site => { const u = used(site); return camps().camps.filter(x => !x.program).find(x => !u.has('c:' + x.id)); };
const freshProgram = site => { const u = used(site); return programs().find(x => x.price === 'paid' && !x.scope && !u.has('p:' + x.id)); };
const hits = (site, key, k) => site.sql(`SELECT COALESCE(SUM(n), 0) AS n FROM sponsored_hits WHERE listing = '${key}' AND k = '${k}'`)[0].n;

test('the Sponsored page on a phone in camp season: the season’s heading, labeled tiles that open the camp’s listing, a view counted once per tab and a click per click, by the site alone', async (ctx) => {
  const { site } = ctx;
  fs.writeFileSync(path.join(site.dir, 'phillyafterschool-stripe.key'), SECRET + '\n');
  site.sponsoredClear();
  site.sponsorSeason('c');
  try {
    const c = freshCamp(site), key = 'c:' + c.id;
    await grant(site, someone('websp'), key);
    eq(await pay(site, key), 'done');
    const b = await ctx.browser();
    const t = await b.context(site, { mobile: true });
    // The page counts nothing for a browser a script drives (as the listing counts don't); this one passes for a person.
    await t.ctx.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
    const page = await t.open('/sponsored/', 'load');
    await page.waitForSelector('.sp-tile');
    eq(flat(await page.locator('#sp-title').textContent()), 'Sponsored summer camps');
    // At the bottom, "What's a sponsored post?" opens a small window that says what it is, and closes again.
    const what = page.locator('#sp-what');
    ok(!(await what.isVisible()), 'closed at first');
    await page.locator('button[data-dialog="sp-what"]', { hasText: 'What’s a sponsored post?' }).click();
    ok(await what.isVisible(), 'opens');
    includes(flat(await what.innerText()), 'A sponsored post comes with a premium account. They are randomized for now and show up in different orders each time. No other list on the website is determined by premium features currently.');
    await what.locator('button', { hasText: 'Got it' }).click();
    ok(!(await what.isVisible()), 'closes');
    const tile = page.locator('.sp-tile', { hasText: c.name });
    eq(await tile.locator('.sp-tag').textContent(), 'Sponsored');
    includes(flat(await tile.innerText()), 'See the camp’s listing');
    includes(await tile.getAttribute('href'), `summer-camps/${c.id}/`);
    await page.waitForTimeout(300);
    eq(hits(site, key, 'view'), 1);
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('.sp-tile');
    await page.waitForTimeout(300);
    eq(hits(site, key, 'view'), 1, 'once per tab');
    await tile.click();
    await page.waitForURL(u => u.pathname.includes(`/summer-camps/${c.id}/`));
    eq(hits(site, key, 'click'), 1);
    // Counted by the site's own server: no other site is told which tile was seen or opened.
    ok(!t.outside.some(u => /sponsor|sp-tile|data-sp/i.test(u.url + ' ' + u.body)), t.outside.join(' '));
    eq(t.errors.length, 0, t.errors.join(' | '));
    await t.close();
  } finally { site.sponsorSeason(null); }
});

test('a premium program’s Sponsored tile tab: when it shows, the tile as families see it with the line as it’s typed, sent for a look; on the page in after-school season', async (ctx) => {
  const { site } = ctx;
  fs.writeFileSync(path.join(site.dir, 'phillyafterschool-stripe.key'), SECRET + '\n');
  site.sponsorSeason('c');
  try {
    const p = freshProgram(site), key = 'p:' + p.id, mgr = someone('websptab');
    await grant(site, mgr, key);
    eq(await pay(site, key), 'done');
    const b = await ctx.browser();
    const t = await b.context(site, { sid: site.seed(mgr, 'Mo', 'Reyes').sid });
    let page = await t.open('/managers/');
    await openPart(page, 'tile');
    const box = page.locator('.claim-sponsor');
    await box.waitFor();
    includes(flat(await box.innerText()), 'It comes with premium.');
    await page.locator('.claim-sponsor .claim-status.pending', { hasText: 'Your tile shows from May to December' }).waitFor();
    includes(flat(await box.locator('.sp-tile').innerText()), p.name);
    includes(flat(await box.locator('.sp-tile').innerText()), 'See the program’s listing');
    eq(await box.locator('a', { hasText: 'Pay on Stripe' }).count(), 0, 'nothing more to pay');
    // The line shows in the preview as it's typed, and goes for a look.
    await box.locator('input[type="text"]').fill('Homework help, then chess or soccer until 6.');
    includes(flat(await box.locator('.sp-line').innerText()), 'Homework help, then chess or soccer until 6.');
    await box.locator('button', { hasText: 'Send it for a look' }).click();
    await page.locator('.claim-sponsor .claim-status.pending', { hasText: 'Waiting to be approved' }).waitFor();
    // In after-school season it is on the page.
    site.sponsorSeason('p');
    page = await t.open('/managers/');
    await openPart(page, 'tile');
    await page.locator('.claim-sponsor .claim-status.ok', { hasText: 'Your tile is on the page now.' }).waitFor();
    includes(flat(await page.locator('.claim-sponsor .claim-nums').innerText()), 'times your tile was seen');
    excludes(flat(await page.locator('.claim-sponsor').innerText()), 'Mo Reyes');
    page = await t.open('/sponsored/', 'load');
    await page.waitForSelector('.sp-tile');
    eq(flat(await page.locator('#sp-title').textContent()), 'Sponsored after-school programs');
    includes(await page.locator('.sp-tile', { hasText: p.name }).getAttribute('href'), `programs/${p.id}/`);
    eq(t.errors.length, 0, t.errors.join(' | '));
    await t.close();
  } finally { site.sponsorSeason(null); }
});

test('the Sponsored link in the header: on every open page, in the phone menu, still on one line on a narrow wide screen (signed out and as an owner), and never on the quiet pages', async (ctx) => {
  const { site } = ctx;
  const b = await ctx.browser();
  const fits = page => page.evaluate(() => { const bar = document.querySelector('.sitebar .bar'); return bar.scrollWidth <= bar.clientWidth + 1; });
  for (const [who, sid] of [['signed out', ''], ['an owner', site.adminCookie().replace(/^pas_s=/, '')]]) {
    for (const width of [1100, 1280]) {
      const t = await b.context(site, { width, sid });
      if (sid) { const a = await t.open('/account/'); await a.waitForFunction(() => document.documentElement.classList.contains('signed')); }
      const page = await t.open('/');
      const link = page.locator('header.sitebar nav > a.nav-sp');
      eq(await link.count(), 1, who);
      ok(await link.isVisible(), `${who} at ${width}: Sponsored is in the bar`);
      eq(await link.getAttribute('href'), 'sponsored/');
      ok(await fits(page), `${who} at ${width}: the bar still fits on one line`);
      eq(t.errors.length, 0, t.errors.join(' | '));
      await t.close();
    }
  }
  // On the page itself it is marked as the one you're on; deeper pages link back up to it.
  const t = await b.context(site);
  const sp = await t.open('/sponsored/', 'load');
  eq(await sp.locator('header.sitebar a.nav-sp[aria-current="page"]').count(), 1);
  const camp = await t.open('/summer-camps/');
  eq(await camp.locator('header.sitebar a.nav-sp').getAttribute('href'), '../sponsored/');
  // Never on the quiet pages: the account, Kids' Playground.
  for (const path of ['/account/', '/kids-playground/']) {
    const q = await t.open(path, 'load');
    eq(await q.locator('a.nav-sp, footer a[href$="sponsored/"]').count(), 0, path);
  }
  await t.close();
  // On a phone it is in the menu, with the rest.
  const m = await b.context(site, { mobile: true });
  const home = await m.open('/');
  await home.locator('.menu-btn').click();
  ok(await home.locator('#site-nav.open > a.nav-sp').isVisible(), 'in the phone menu');
  eq(m.errors.length, 0, m.errors.join(' | '));
  await m.close();
});
