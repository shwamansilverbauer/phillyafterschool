// Claims, Premium listings and Updates to approve, three pages (Dec 11, at the owner's ask): /edit/claims/ has the
// claims waiting for a yes and every claimed listing, 10 to a page, a row each that never scrolls sideways;
// /edit/premium/ has only the premium listings, the same way, with their Sponsored tiles; /edit/updates/ has what
// managers sent (proposed changes, photos and logos, words, lines and pins). Each is its own item in the Admin menu,
// and every admin page tells the browser its menu, so a page added later shows at once. A button pressed on a page of
// listings comes back to that page, the admin home has a card for each, and the owner's emails about a manager's
// update open Updates to approve.
import fs from 'node:fs';
import path from 'node:path';
import { test, ok, eq, includes, excludes, someone } from '../lib/harness.mjs';
import { programs } from '../lib/data.mjs';

const form = o => new URLSearchParams(o).toString();
async function page(site, rel, cookie = site.adminCookie()) {
  const r = await fetch(`${site.base}/edit/${rel}`, { headers: { Cookie: cookie }, redirect: 'manual' });
  return { status: r.status, html: await r.text() };
}
async function post(site, rel, fields, cookie = site.adminCookie()) {
  const r = await fetch(`${site.base}/edit/${rel}`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: form(fields), redirect: 'manual' });
  return r.headers.get('location') || '';
}
const csrf = h => /name="csrf" value="([0-9a-f]{64})"/.exec(h)[1];
const rows = (h, id = 'claimed') => { const a = h.indexOf(`id="${id}"`); const t = h.slice(a, h.indexOf('</ol>', a)); return (t.match(/<li class="cl-row">/g) || []).length; };
// The admin pages the page wrote down for the menu, before site.js draws it.
const menuNote = h => { const m = /localStorage\.setItem\("pas-team",("[^"]*")\)/.exec(h); return m ? JSON.parse(m[1]).split(',') : null; };

test('Claims has the claims and every claimed listing, 10 to a page; Updates to approve has what managers sent; each is in the Admin menu', async (ctx) => {
  const { site, mail } = ctx;
  // Enough claimed listings for two pages, given by hand to made-up managers.
  let c = await page(site, 'claims/');
  const have = () => site.sql("SELECT COUNT(*) AS n FROM claims WHERE status = 'ok'")[0].n;
  const taken = new Set(site.sql('SELECT listing FROM claims').map(r => r.listing));
  const free = programs().filter(p => !p.scope && !taken.has('p:' + p.id));
  for (let i = 0; have() < 30; i++) {
    const email = someone('pages' + i); site.seed(email, 'Mo', 'Reyes');
    includes(decodeURIComponent(await post(site, 'claims/', { csrf: csrf(c.html), do: 'claim_grant', email, listing: 'p:' + free[i].id })), 'now holds');
  }
  const n = have();
  // A manager's update waiting, so Updates to approve has something.
  const mgr = someone('pages-upd'), mine = 'p:' + free[40].id;
  site.seed(mgr, 'Mo', 'Reyes');
  await post(site, 'claims/', { csrf: csrf(c.html), do: 'claim_grant', email: mgr, listing: mine });
  await ctx.api().as(mgr).okay('POST', 'edit_add', { listing: mine, body: 'Our hours are now 3 to 6 pm, Monday to Friday.' });
  const told = await mail.waitFor('contact@phillyafterschool.org', /Proposed change/);
  includes(told.TextBody + (told.HtmlBody || ''), '/edit/updates/', 'the owner’s email opens Updates to approve');

  // Claims: the claims, the claimed listings a page at a time, the Sponsored tiles and giving by hand; no updates.
  c = await page(site, 'claims/');
  eq(c.status, 200);
  includes(c.html, '<title>Claims |'); includes(c.html, '>Waiting for your yes ('); includes(c.html, 'Give a listing to an account by hand');
  excludes(c.html, 'Changes program managers have proposed'); excludes(c.html, 'Photos waiting');
  excludes(c.html, 'claims-other', 'no button to the other page: it is in the Admin menu');
  const note = menuNote(c.html);
  ok(note && note.includes('edit/updates/') && note.includes('edit/premium/') && note.includes('edit/claims/'), 'the page tells the menu every page: ' + note);
  // A row a listing, no table to scroll sideways, and the reason form for taking a claim away folded under a button.
  excludes(c.html.slice(c.html.indexOf('id="claimed"')), '<table'); excludes(c.html, 'stat-scroll');
  includes(c.html, '<details class="cl-away"><summary>Take the claim away</summary>');
  eq(rows(c.html), 10, 'a page of 10');
  includes(c.html, `Listings 1 to 10 of ${n + 1}, newest claim first.`);
  includes(c.html, 'href="./?page=2#claimed" rel="next">Older</a>');
  includes(c.html, '<span class="pager-at" aria-current="page">1</span>');
  const last = Math.ceil((n + 1) / 10);
  const p2 = await page(site, `claims/?page=${last}`);
  eq(rows(p2.html), (n + 1) - (last - 1) * 10, 'the rest on the last page');
  includes(p2.html, 'rel="prev">Newer</a>');
  eq(rows((await page(site, 'claims/?page=99')).html), rows(p2.html), 'past the end is the last page');
  eq(rows((await page(site, 'claims/?page=x')).html), 10, 'nonsense is the first page');
  // A button pressed on page 2 comes back to page 2.
  const onP2 = /name="id" value="(\d+)"><input type="hidden" name="page" value="2">/.exec((await page(site, 'claims/?page=2')).html);
  ok(onP2, 'the forms carry their page');
  const back = await post(site, 'claims/', { csrf: csrf(c.html), id: onP2[1], page: '2', do: 'premium_off' });
  ok(back.startsWith('./?page=2&said='), back);

  // Updates to approve: the update, and no claims.
  const u = await page(site, 'updates/');
  eq(u.status, 200);
  includes(u.html, '<title>Updates to approve |'); includes(u.html, '>Changes program managers have proposed (');
  includes(u.html, 'Our hours are now 3 to 6 pm, Monday to Friday.');
  excludes(u.html, 'id="claimed"'); excludes(u.html, 'Give a listing to an account by hand');
  excludes(u.html, 'claims-other'); ok(menuNote(u.html).includes('edit/claims/'), 'Claims is in the menu instead');
  // Its buttons work where they are, and come back to it.
  const eid = site.sql(`SELECT id FROM edits WHERE listing = '${mine}' AND status = 'new'`)[0].id;
  eq((await post(site, 'updates/', { csrf: csrf(u.html), id: String(eid), do: 'edit_no', why: 'other', why_text: 'Test' })).slice(0, 8), './?said=');
  // The admin home has a card for each.
  const home = (await page(site, 'home/')).html;
  includes(home, 'href="../claims/"'); includes(home, 'href="../updates/"'); includes(home, '<h3>Updates to approve</h3>');
});

test('Premium listings: only the premium ones, 10 to a page, newest first, with how each is paid for and its Sponsored tile; Turn premium off and the tile buttons come back to it', async (ctx) => {
  const { site } = ctx;
  // After-school season whatever the day, so the programs’ tiles are on the page (January to April it shows camps).
  site.sponsorSeason('p');
  try {
    const live = () => site.sql("SELECT listing FROM premium WHERE (ends = 0 OR ends > strftime('%s','now')) AND (unpaid = 0 OR unpaid > strftime('%s','now') - 604800)").map(r => r.listing);
    let c = await page(site, 'claims/');
    // Enough premium listings for two pages: claimed listings given by hand, then made premium by hand from Claims. Each
    // has a name no other listing has, since the page is read by name and many schools' clubs share one; and none that
    // charges, which later files are short of.
    const taken = new Set(site.sql('SELECT listing FROM claims').map(r => r.listing));
    const all = programs(), free = all.filter(p => !p.scope && p.price !== 'paid' && !taken.has('p:' + p.id) && all.filter(x => x.name.includes(p.name)).length === 1);
    const made = [];
    for (let i = 0; live().length < 12; i++) {
      const email = someone('prem' + i), key = 'p:' + free[i].id; site.seed(email, 'Kai', 'Ortiz');
      await post(site, 'claims/', { csrf: csrf(c.html), do: 'claim_grant', email, listing: key });
      const id = site.sql(`SELECT c.id FROM claims c JOIN users u ON u.id = c.user_id WHERE u.email = '${email}'`)[0].id;
      includes(decodeURIComponent(await post(site, 'claims/', { csrf: csrf(c.html), id: String(id), do: 'premium_on' })), 'premium now');
      made.push({ key, id, email, name: free[i].name });
    }
    // A claimed listing that isn't premium stays off the page.
    const plain = someone('prem-plain'), plainKey = 'p:' + free[made.length].id; site.seed(plain, 'Kai', 'Ortiz');
    await post(site, 'claims/', { csrf: csrf(c.html), do: 'claim_grant', email: plain, listing: plainKey });
    const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');

    const n = live().length;
    let p = await page(site, 'premium/');
    eq(p.status, 200);
    includes(p.html, '<title>Premium listings |'); includes(p.html, `>Premium listings (`);
    excludes(p.html, 'id="claimed"'); excludes(p.html, 'Give a listing to an account by hand'); excludes(p.html, '<table');
    eq(rows(p.html, 'premium'), 10, 'a page of 10');
    includes(p.html, 'newest premium first.');
    includes(p.html, 'href="./?page=2#premium" rel="next">Older</a>');
    const first = p.html.slice(p.html.indexOf('id="premium"'));
    ok(first.indexOf(esc(made.at(-1).name)) > 0 && first.indexOf(esc(made.at(-1).name)) < first.indexOf(esc(made.at(-2).name)), 'newest premium first');
    excludes(p.html, esc(free[made.length].name), 'a plain claim isn’t premium');
    includes(first, 'made premium by hand'); includes(first, 'On the page'); includes(first, 'Seen 0, opened 0 this season');
    includes(first, 'Take the tile off'); includes(first, 'Turn premium off'); includes(first, made.at(-1).email);
    ok(menuNote(p.html).includes('edit/premium/'), 'in the Admin menu');
    const p2 = await page(site, 'premium/?page=2');
    // The count in the heading takes in a claimed test listing that is always premium, which has no premium row.
    const total = +/>Premium listings \((\d+)\)</.exec(p.html)[1];
    ok(total >= n, `${total} listed, ${n} premium rows`);
    includes(p.html, `Listings 1 to 10 of ${total}, newest premium first.`);
    eq(rows(p2.html, 'premium'), Math.min(total, 20) - 10, 'the rest on page 2');

    // Take the tile off from page 2 comes back to page 2; Put it back undoes it. The listing stays premium.
    const tileOn2 = /name="tile" value="([^"]+)"><input type="hidden" name="page" value="2"><button class="btn" type="submit" name="do" value="tile_off">/.exec(p2.html);
    ok(tileOn2, 'a tile form on page 2 carries its page');
    let to = await post(site, 'premium/', { csrf: csrf(p.html), tile: tileOn2[1], page: '2', do: 'tile_off' });
    ok(to.startsWith('./?page=2&said='), to); includes(decodeURIComponent(to), 'still premium');
    includes((await page(site, 'premium/?page=2')).html, 'Taken off this season');
    await post(site, 'premium/', { csrf: csrf(p.html), tile: tileOn2[1], do: 'tile_on' });
    ok(live().includes(tileOn2[1]), 'still premium');

    // Turn premium off from here: gone from the page, still claimed.
    const last = made.at(-1);
    to = await post(site, 'premium/', { csrf: csrf(p.html), id: String(last.id), do: 'premium_off' });
    ok(to.startsWith('./?said='), to);
    ok(!live().includes(last.key)); excludes((await page(site, 'premium/')).html, esc(last.name));
    eq(site.sql(`SELECT status FROM claims WHERE id = ${last.id}`)[0].status, 'ok', 'the claim stands');

    // Premium that outlived its claim: listed with nobody named, and turned off by its listing.
    const orphan = made.at(-2);
    await post(site, 'claims/', { csrf: csrf(c.html), id: String(orphan.id), do: 'claim_remove', why: 'other', why_text: 'Test' });
    p = await page(site, 'premium/');
    const row = p.html.slice(p.html.indexOf(esc(orphan.name)), p.html.indexOf('</li>', p.html.indexOf(esc(orphan.name))));
    includes(row, 'Nobody holds the claim now.'); includes(row, 'None while nobody holds the claim.');
    includes(row, `name="listing" value="${orphan.key}"`);
    to = await post(site, 'premium/', { csrf: csrf(p.html), listing: orphan.key, do: 'premium_off' });
    includes(decodeURIComponent(to), 'Nobody held its claim'); ok(!live().includes(orphan.key));

    // Someone with Listings alone sees the list with no names, addresses or buttons, and is refused anyway.
    fs.rmSync(path.join(site.dir, 'phillyafterschool-people-write.json'), { force: true });
    const lou = someone('prem-mkt'), owner = site.adminCookie();
    const pt = await page(site, 'people/', owner);
    await post(site, 'people/', { csrf: /name="csrf" value="([0-9a-f]{64})"/.exec(pt.html)[1], do: 'add', email: lou, name: 'Lou', preset: 'marketing' }, owner);
    const louCookie = 'pas_s=' + site.seed(lou, 'Lou').sid;
    const lp = await page(site, 'premium/', louCookie);
    eq(lp.status, 200); includes(lp.html, 'id="claims-read-only"');
    eq(rows(lp.html, 'premium'), 10);
    excludes(lp.html, 'name="csrf"', 'no form at all'); excludes(lp.html, 'class="cl-cell cl-who"'); excludes(lp.html, made[0].email);
    includes(decodeURIComponent(await post(site, 'premium/', { csrf: csrf(p.html), id: String(made[0].id), do: 'premium_off' }, louCookie)), 'can see this page but not decide');
    ok(live().includes(made[0].key), 'nothing changed');
    ok(menuNote(lp.html).includes('edit/premium/') && !menuNote(lp.html).includes('edit/people/'), 'the menu note is only what Lou opens');

    // The admin home has its card, with the count.
    const home = (await page(site, 'home/')).html;
    includes(home, 'href="../premium/"'); includes(home, '<h3>Premium listings</h3>'); includes(home, `${live().length} listings have premium on.`);
  } finally { site.sponsorSeason(null); }
});
