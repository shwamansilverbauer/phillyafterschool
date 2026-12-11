// The Sponsored camps page and the managers' Sponsored tile tab in a browser (step P7). A family sees labeled tiles that
// open each camp's own listing on this site, and the page counts a view once per tab and a click per click, on the
// site's own server: no other site is told which tile was seen or opened. A claimed camp's manager sees the places left, the tile as families will see it, and
// Stripe's Payment Link carrying the camp's key; once paid, the tab shows the counts and no Pay button.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test, ok, eq, includes, excludes, someone } from '../lib/harness.mjs';
import { camps } from '../lib/data.mjs';

// A made-up signing secret, put together here so the secret scan in 01-build.mjs doesn't mistake it for a real one.
const SECRET = ['whsec', 'testsecret0123456789'].join('_');
const flat = s => s.replace(/\s+/g, ' ').trim();
async function pay(site, key) {
  const now = Math.floor(Date.now() / 1000);
  const ev = { id: 'evt_web' + crypto.randomBytes(6).toString('hex'), object: 'event', type: 'checkout.session.completed', livemode: false, created: now,
    data: { object: { id: 'cs_test_' + crypto.randomBytes(6).toString('hex'), object: 'checkout.session', mode: 'payment', payment_status: 'paid', payment_link: 'plink_testsponsorplace01', client_reference_id: key.replace(':', '_'), customer: 'cus_web', amount_total: 25000 } } };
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
// A camp no earlier test has claimed (the tests share one database).
const freshCamp = site => {
  const used = new Set(site.sql('SELECT listing FROM claims UNION SELECT listing FROM sponsored').map(r => r.listing));
  return camps().camps.filter(x => !x.program).find(x => !used.has('c:' + x.id));
};
const hits = (site, key, k) => site.sql(`SELECT COALESCE(SUM(n), 0) AS n FROM sponsored_hits WHERE listing = '${key}' AND k = '${k}'`)[0].n;

test('the Sponsored camps page on a phone: labeled tiles that open the camp’s listing, a view counted once per tab and a click per click, by the site alone', async (ctx) => {
  const { site } = ctx;
  fs.writeFileSync(path.join(site.dir, 'phillyafterschool-stripe.key'), SECRET + '\n');
  site.sponsoredClear();
  const c = freshCamp(site), key = 'c:' + c.id;
  await grant(site, someone('websp'), key);
  eq(await pay(site, key), 'done');
  const b = await ctx.browser();
  const t = await b.context(site, { mobile: true });
  // The page counts nothing for a browser a script drives (as the listing counts don't); this one passes for a person.
  await t.ctx.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
  const page = await t.open('/sponsored-camps/', 'load');
  await page.waitForSelector('.sp-tile');
  includes(flat(await page.locator('main').innerText()), 'Every camp on this page paid to be here.');
  const tile = page.locator('.sp-tile', { hasText: c.name });
  eq(await tile.locator('.sp-tag').textContent(), 'Sponsored');
  includes(flat(await tile.innerText()), 'See the camp’s listing');
  includes(await tile.getAttribute('href'), `summer-camps/${c.id}/`);
  ok(/left|taken/.test(flat(await page.locator('#sp-left').innerText())), 'the places left');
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
});

test('a camp manager’s Sponsored tile tab: places left, the tile as families see it, and Stripe’s link with the camp’s key; once paid, the counts and no Pay button', async (ctx) => {
  const { site } = ctx;
  fs.writeFileSync(path.join(site.dir, 'phillyafterschool-stripe.key'), SECRET + '\n');
  site.sponsoredClear();
  const c = freshCamp(site), key = 'c:' + c.id, mgr = someone('websptab');
  await grant(site, mgr, key);
  const b = await ctx.browser();
  const t = await b.context(site, { sid: site.seed(mgr, 'Mo', 'Reyes').sid });
  let page = await t.open('/managers/');
  await page.click('button[data-tab-go="sponsor"]');
  const box = page.locator('.claim-sponsor');
  await box.waitFor();
  includes(flat(await box.innerText()), 'left for');
  includes(flat(await box.locator('.sp-tile').innerText()), c.name);
  const href = await box.locator('a', { hasText: 'Pay on Stripe' }).getAttribute('href');
  eq(href, 'https://buy.stripe.com/test_sponsorplace01?client_reference_id=' + encodeURIComponent(key.replace(':', '_')));
  // The line shows in the preview as it's typed, and goes for a look.
  await box.locator('input[type="text"]').fill('Outdoor science by the creek.');
  includes(flat(await box.locator('.sp-line').innerText()), 'Outdoor science by the creek.');
  await box.locator('button', { hasText: 'Send it for a look' }).click();
  await page.locator('.claim-sponsor .claim-status.pending', { hasText: 'Waiting to be approved' }).waitFor();
  // Paid: on, with its last day and the counts, and nothing to pay.
  eq(await pay(site, key), 'done');
  page = await t.open('/managers/');
  await page.click('button[data-tab-go="sponsor"]');
  await page.locator('.claim-sponsor .claim-status.ok', { hasText: 'Your tile is on until' }).waitFor();
  includes(flat(await page.locator('.claim-sponsor .claim-nums').innerText()), 'times your tile was seen');
  eq(await page.locator('.claim-sponsor a', { hasText: 'Pay on Stripe' }).count(), 0);
  excludes(flat(await page.locator('.claim-sponsor').innerText()), 'Mo Reyes');
  eq(t.errors.length, 0, t.errors.join(' | '));
  await t.close();
});
