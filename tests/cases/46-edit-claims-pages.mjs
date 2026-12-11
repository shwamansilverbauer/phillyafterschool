// Claims and Updates to approve, two pages (Dec 11, at the owner's ask): /edit/claims/ has the claims waiting for a yes
// and every claimed listing, 25 to a page; /edit/updates/ has what managers sent (proposed changes, photos and logos,
// words, lines and pins). Each links to the other with what waits there, a button pressed on a page of claimed
// listings comes back to that page, the admin home has a card for each, and the owner's emails about a manager's
// update open Updates to approve.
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
const rows = h => { const a = h.indexOf('id="claimed"'); const t = h.slice(a, h.indexOf('</table>', a)); return (t.match(/<tr><th scope="row">/g) || []).length; };

test('two pages: Claims has the claims and every claimed listing, 25 to a page; Updates to approve has what managers sent; each links to the other', async (ctx) => {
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
  ok(/href="\.\.\/updates\/">Updates to approve \(\d+ waiting\)/.test(c.html), 'the other page, with what waits there');
  eq(rows(c.html), 25, 'a page of 25');
  includes(c.html, `Listings 1 to 25 of ${n + 1}, newest claim first.`);
  includes(c.html, 'href="./?page=2#claimed" rel="next">Older</a>');
  includes(c.html, '<span class="pager-at" aria-current="page">1</span>');
  const last = Math.ceil((n + 1) / 25);
  const p2 = await page(site, `claims/?page=${last}`);
  eq(rows(p2.html), (n + 1) - (last - 1) * 25, 'the rest on the last page');
  includes(p2.html, 'rel="prev">Newer</a>');
  eq(rows((await page(site, 'claims/?page=99')).html), rows(p2.html), 'past the end is the last page');
  eq(rows((await page(site, 'claims/?page=x')).html), 25, 'nonsense is the first page');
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
  includes(u.html, 'href="../claims/">Claims');
  // Its buttons work where they are, and come back to it.
  const eid = site.sql(`SELECT id FROM edits WHERE listing = '${mine}' AND status = 'new'`)[0].id;
  eq((await post(site, 'updates/', { csrf: csrf(u.html), id: String(eid), do: 'edit_no', why: 'other', why_text: 'Test' })).slice(0, 8), './?said=');
  // The admin home has a card for each.
  const home = (await page(site, 'home/')).html;
  includes(home, 'href="../claims/"'); includes(home, 'href="../updates/"'); includes(home, '<h2>Updates to approve</h2>');
});
