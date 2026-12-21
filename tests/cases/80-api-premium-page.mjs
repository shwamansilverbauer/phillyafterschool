// Premium inside the managers page (step M4), on the site's side. While "listingPage" is on, each standing claim
// carries what "How families see you" shows of it (look: what it is, its grades or ages, its days or a camp's weeks,
// hours and price, as the listing has them, and whether a spot may name the Sponsored page); "Hide the premium extras
// on this page" is one column on the account (spots_hide), kept for it on every device, turned back with the same
// route, sent with the account's claims, and gone with the account; the managers page carries the yearly price beside
// the monthly one. With the switch off for a request, none of it. Real listings given by hand to made-up accounts, in
// the test database only.
import fs from 'node:fs';
import path from 'node:path';
import { test, ok, eq, includes, ROOT, someone } from '../lib/harness.mjs';
import { programs, camps } from '../lib/data.mjs';

async function grant(site, email, key) {   // "Give a listing to an account by hand" on /edit/claims/
  const cookie = site.adminCookie();
  const page = await (await fetch(`${site.base}/edit/claims/`, { headers: { Cookie: cookie } })).text();
  const csrf = /name="csrf" value="([0-9a-f]{64})"/.exec(page)[1];
  await fetch(`${site.base}/edit/claims/`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf, do: 'claim_grant', email, listing: key }).toString(), redirect: 'manual' });
}
const used = site => new Set(site.sql('SELECT listing FROM claims UNION SELECT listing FROM requests UNION SELECT listing FROM events UNION SELECT listing FROM space UNION SELECT listing FROM premium').map(r => r.listing));
const text = html => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, '\'').replace(/\s+/g, ' ');

test('“How families see you”: each claim carries what the listing says, for a program and a camp, from the listing’s own data; nothing for a request with the switch off', async (ctx) => {
  const { site } = ctx, u = used(site);
  const p = programs().find(x => x.price === 'paid' && !x.scope && !x.clubs && !u.has('p:' + x.id) && Array.isArray(x.days) && x.days.length && !(x.notPosted || []).length && Object.keys(x.schools || {}).length);
  const c = camps().camps.find(x => !x.program && !u.has('c:' + x.id) && x.hours && x.cost);
  ok(p && c, 'a program and a camp nobody has touched');
  const email = someone('pmlook'), m = ctx.api().as(email, 'Pat', 'Lee', 'managers');
  await grant(site, email, 'p:' + p.id); await grant(site, email, 'c:' + c.id);
  const claims = async (q = '') => (await m.okay('GET', 'claims', q)).claims;
  // The program: its own first sentence, its grades, its days as its page says them, its hours and price.
  let mine = await claims(), L = mine.find(x => x.listing === 'p:' + p.id).look;
  ok(L, 'a look with the claim');
  ok(L.what.length > 0 && L.what.length <= 140, 'what it is: ' + L.what);
  ok(p.what.replace(/\s+/g, ' ').startsWith(L.what.replace(/…$/, '')), 'what it is comes from the listing’s own words');
  ok(L.who === '' || /^Grades /.test(L.who), 'its grades: ' + L.who);
  ok(L.when.length > 0, 'its days'); includes(text(site.read(`programs/${p.id}/index.html`)), L.when, 'as its page says them');
  eq(L.hours, p.hours); eq(L.cost, p.cost);
  eq(L.tile, true, 'the Sponsored page is on in the tests’ copy');
  // The camp: its weeks, hours and price; its ages.
  L = mine.find(x => x.listing === 'c:' + c.id).look;
  ok(c.what.replace(/\s+/g, ' ').startsWith(L.what.replace(/…$/, '')), 'the camp’s own words');
  eq(L.hours, c.hours); eq(L.cost, c.cost);
  ok(L.when === '' || String(c.weeks).includes(L.when.replace(/, \d{4}$/, '')), 'its weeks: ' + L.when);
  ok(L.who === '' || /^(Ages|Up to age) /.test(L.who), 'its ages: ' + L.who);
  // Off for a request: no look, and the account's choice isn't sent either.
  const off = await m.okay('GET', 'claims', 'test_lp=off');
  ok(off.claims.every(x => !('look' in x)), 'no look'); ok(!('spotsOff' in off), 'no choice');
});

test('“Hide the premium extras on this page”: one column on the account, sent with its claims, the same from any device, turned back, and gone with the account', async (ctx) => {
  const { site } = ctx, u = used(site);
  const p = programs().find(x => x.price === 'paid' && !x.scope && !x.clubs && !u.has('p:' + x.id) && Object.keys(x.schools || {}).length);
  const email = someone('pmhide'), m = ctx.api().as(email, 'Pat', 'Lee', 'managers');
  await grant(site, email, 'p:' + p.id);
  eq((await m.okay('GET', 'claims')).spotsOff, false, 'shown to start with');
  eq((await m.okay('POST', 'spots_hide', { off: true })).spotsOff, true);
  eq((await m.okay('GET', 'claims')).spotsOff, true, 'hidden');
  const again = ctx.api().as(email, 'Pat', 'Lee', 'managers');   // the same account signed in a second time: another device
  eq((await again.okay('GET', 'claims')).spotsOff, true, 'on every device');
  eq((await again.okay('POST', 'spots_hide', { off: false })).spotsOff, false, 'back');
  eq((await m.okay('GET', 'claims')).spotsOff, false, 'back for the first device too');
  await ctx.api().fails('POST', 'spots_hide', { off: true }, 'signin', 401);
  // It changes nothing about the listing or what anyone else sees.
  eq(site.sql(`SELECT COUNT(*) AS n FROM premium WHERE listing = 'p:${p.id}'`)[0].n, 0);
  await m.okay('POST', 'spots_hide', { off: true });
  const id = site.sql(`SELECT id FROM users WHERE email = '${email}'`)[0].id;
  eq(site.sql(`SELECT spots_off FROM users WHERE id = ${id}`)[0].spots_off, 1);
  await m.okay('POST', 'delete_account');
  eq(site.sql(`SELECT COUNT(*) AS n FROM users WHERE id = ${id}`)[0].n, 0, 'deleted with the account');
});

test('the managers page carries the yearly price beside the monthly one, both from premiumPrice', ({ site }) => {
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8')), price = cfg.groups.premiumPrice;
  const div = (/<div class="g-page" id="claims"[^>]*>/.exec(site.read('managers/index.html')) || [''])[0];
  includes(div, `data-pm-from="${price.month}"`); includes(div, `data-pm-year="${price.year}"`);
});
