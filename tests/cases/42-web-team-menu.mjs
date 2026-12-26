// The way into the admin, in a browser (step A1, and step A10's frame): someone on the team gets one link, "Admin", in
// the public menu, where a parent gets none; it opens the admin home in its own frame, with only that person's pages
// down the side in groups, and moving between admin pages never shows the public menu. A change on People reaches the
// side menu on the next page, and the link follows the account the next time it is read, or at once on any admin page.
import fs from 'node:fs';
import path from 'node:path';
import { test, ok, eq, deepEq, someone } from '../lib/harness.mjs';

const form = o => { const p = new URLSearchParams(); for (const [k, v] of Object.entries(o)) for (const x of [].concat(v)) p.append(k, x); return p.toString(); };
async function people(site, cookie, fields) {
  const page = await (await fetch(`${site.base}/edit/people/`, { headers: { Cookie: cookie } })).text();
  const csrf = /name="csrf" value="([0-9a-f]{64})"/.exec(page)[1];
  const r = await fetch(`${site.base}/edit/people/`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ csrf, ...fields }), redirect: 'manual' });
  return decodeURIComponent((r.headers.get('location') || '').replace(/^.*?said=/, ''));
}
// The public home page after the account page has read who is signed in: its admin links.
async function adminLinks(t) {
  const page = await t.open('/account/');
  await page.waitForFunction(() => document.documentElement.classList.contains('signed'));
  await t.open('/');
  return page.$$eval('#site-nav a[href*="edit/"]', as => as.map(a => [a.id, a.textContent, a.getAttribute('href')]));
}
// The side menu as the browser shows it: each group's heading and the names of its pages.
const sideMenu = page => page.$$eval('.adm-side .adm-group', gs => gs.map(g => [(g.querySelector('.adm-gh') || { textContent: '' }).textContent, [...g.querySelectorAll('.adm-name')].map(s => s.textContent)]));

test('the way in: one "Admin" link for someone on the team and none for a parent; it opens the admin home in its frame with only their pages down the side; a change on People reaches it', async (ctx) => {
  const { site } = ctx;
  fs.rmSync(path.join(site.dir, 'phillyafterschool-people-write.json'), { force: true });
  const owner = site.adminCookie();
  const sam = someone('menu');
  const said = await people(site, owner, { do: 'add', email: sam, name: 'Sam', preset: 'marketing' });
  ok(said.includes('Sam is on the team as Marketing'), said);
  const b = await ctx.browser();

  const ts = await b.context(site, { sid: site.seed(sam, 'Sam').sid });
  deepEq(await adminLinks(ts), [['admin-link', 'Admin', 'edit/home/']], 'one link, to the admin home');
  const pg = ts.page;
  // It sits in the bar with the rest, just before the account's own links.
  eq(await pg.evaluate(() => { const a = document.getElementById('admin-link'); return a.nextElementSibling && a.nextElementSibling.classList.contains('nav-acct'); }), true);
  // Tapping it lands in the frame: the admin home, with no public menu and no footer, and Marketing's pages down the side.
  await Promise.all([pg.waitForURL(/\/edit\/home\/$/), pg.click('#admin-link')]);
  eq(await pg.locator('#site-nav').count(), 0, 'no public menu'); eq(await pg.locator('footer.foot').count(), 0, 'no footer');
  ok(await pg.locator('.adm-side').isVisible(), 'the side menu');
  deepEq(await sideMenu(pg), [['', ['Admin home']], ['To do', ['Claims', 'Updates to approve']], ['Listings', ['Listings', 'Premium listings', 'Families asking']], ['Words and emails', ['Edit the site’s wording']], ['Numbers', ['Site numbers', 'By school']], ['Running the site', ['Switches']]]);
  eq(await pg.locator('.adm-side a[aria-current="page"] .adm-name').textContent(), 'Admin home');
  // From one admin page to another by the side menu: still in the frame, and the new page is the one marked.
  await Promise.all([pg.waitForURL(/\/edit\/stats\/$/), pg.click('.adm-side a:has-text("Site numbers")')]);
  eq(await pg.locator('#site-nav').count(), 0); eq(await pg.locator('.adm-side a[aria-current="page"] .adm-name').textContent(), 'Site numbers');
  ok((await pg.locator('.adm-main h1').textContent()).includes('Site numbers'));
  // "View the site" goes back to the public site, where the link is still one link.
  await Promise.all([pg.waitForURL(u => new URL(u).pathname === '/'), pg.click('.adm-acct a:has-text("View the site")')]);
  eq(await pg.locator('#admin-link').count(), 1);
  // Creative now: the next admin page has the new menu, and the link stays one link.
  ok((await people(site, owner, { do: 'preset', email: sam, preset: 'creative' })).includes('Sam is now Creative'));
  await ts.open('/edit/home/');
  deepEq(await sideMenu(pg), [['', ['Admin home']], ['Words and emails', ['Edit the site’s wording', 'The site’s emails', 'Emails out']], ['Running the site', ['Switches']]]);
  deepEq(await adminLinks(ts), [['admin-link', 'Admin', 'edit/home/']]);
  eq(ts.errors.length, 0, ts.errors.join('\n'));
  // Off the team: the next admin page sends Sam to sign in, and the next read of the account takes the link away.
  ok((await people(site, owner, { do: 'remove', email: sam })).includes('Sam is off the team'));
  await ts.open('/edit/home/');
  eq(await pg.locator('.adm-side').count(), 0, 'no frame for someone off the team');
  deepEq(await adminLinks(ts), [], 'no link once the account is read again');
  await ts.close();

  // An owner: one link, and every page down the side, People included.
  const to = await b.context(site, { sid: owner.replace(/^pas_s=/, '') });
  deepEq(await adminLinks(to), [['admin-link', 'Admin', 'edit/home/']]);
  const op = to.page;
  // A browser whose note is from before (two pages, say): the link shows all the same, and any admin page writes the
  // note afresh, so the side menu is never the note's: the server writes it.
  await op.evaluate(() => localStorage.setItem('pas-team', 'edit/home/,edit/claims/'));
  await to.open('/');
  eq(await op.locator('#admin-link').count(), 1, 'a stale note still draws the one door');
  await to.open('/edit/switches/');
  eq(await op.evaluate(() => localStorage.getItem('pas-team').split(',').length), 18, 'the note is brought up to date');   // 18 pages since step A4's Who did what
  const all = await sideMenu(op);
  eq(all.flatMap(g => g[1]).length, 18); deepEq(all.map(g => g[0]), ['', 'To do', 'Listings', 'Words and emails', 'Numbers', 'Running the site', 'People']);
  eq(to.errors.length, 0, to.errors.join('\n'));
  await to.close();

  const tp = await b.context(site, { sid: site.seed(someone('menu-parent'), 'Pat').sid });
  deepEq(await adminLinks(tp), [], 'a parent has no Admin link');
  await tp.close();
});
