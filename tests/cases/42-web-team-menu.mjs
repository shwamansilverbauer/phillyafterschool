// The Admin menu in a browser (step A1): someone on the team gets a menu for the first time, with only the pages their
// account opens, as the server told that account; an owner gets every page, People included; a parent gets none; and
// a change on People reaches the menu the next time the account is read, or at once on any admin page.
import fs from 'node:fs';
import path from 'node:path';
import { test, ok, eq, someone } from '../lib/harness.mjs';

const form = o => { const p = new URLSearchParams(); for (const [k, v] of Object.entries(o)) for (const x of [].concat(v)) p.append(k, x); return p.toString(); };
async function people(site, cookie, fields) {
  const page = await (await fetch(`${site.base}/edit/people/`, { headers: { Cookie: cookie } })).text();
  const csrf = /name="csrf" value="([0-9a-f]{64})"/.exec(page)[1];
  const r = await fetch(`${site.base}/edit/people/`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ csrf, ...fields }), redirect: 'manual' });
  return decodeURIComponent((r.headers.get('location') || '').replace(/^.*?said=/, ''));
}
// The Admin menu's links on the home page, after the account page has read who is signed in.
async function menu(t) {
  const page = await t.open('/account/');
  await page.waitForFunction(() => document.documentElement.classList.contains('signed'));
  await t.open('/');
  return page.$$eval('#admin-menu a', as => as.map(a => a.getAttribute('href')));
}

test('the Admin menu: Marketing sees only its pages, an owner every one with People, a parent none, and a change on People reaches the menu', async (ctx) => {
  const { site } = ctx;
  fs.rmSync(path.join(site.dir, 'phillyafterschool-people-write.json'), { force: true });
  const owner = site.adminCookie();
  const sam = someone('menu');
  const said = await people(site, owner, { do: 'add', email: sam, name: 'Sam', preset: 'marketing' });
  ok(said.includes('Sam is on the team as Marketing'), said);
  const b = await ctx.browser();

  const ts = await b.context(site, { sid: site.seed(sam, 'Sam').sid });
  eq((await menu(ts)).join(' '), 'edit/home/ edit/stats/ edit/switches/ edit/claims/ edit/premium/ edit/updates/ edit/requests/ edit/');
  // Creative now: the next time the account is read, the menu follows.
  ok((await people(site, owner, { do: 'preset', email: sam, preset: 'creative' })).includes('Sam is now Creative'));
  eq((await menu(ts)).join(' '), 'edit/home/ edit/switches/ edit/ edit/emails/');
  eq(ts.errors.length, 0, ts.errors.join('\n'));
  await ts.close();

  const to = await b.context(site, { sid: owner.replace(/^pas_s=/, '') });
  const all = await menu(to);
  eq(all.length, 13); ok(all.includes('edit/premium/') && all.includes('edit/updates/'), all.join(' ')); ok(all.includes('edit/people/') && all.includes('edit/needs/'), all.join(' '));
  // A browser whose note is from before pages were added (Premium listings, Updates to approve): any admin page it
  // opens brings the menu up to date, without a visit to the account pages.
  const pg = await to.open('/');
  await pg.evaluate(() => localStorage.setItem('pas-team', 'edit/home/,edit/claims/'));
  await to.open('/');
  eq((await pg.$$eval('#admin-menu a', as => as.length)), 2, 'the stale note draws two doors');
  await to.open('/edit/switches/');
  const fresh = await pg.$$eval('#admin-menu a', as => as.map(a => a.getAttribute('href').replace(/^(\.\.\/)+/, '')));
  eq(fresh.length, 13); ok(fresh.includes('edit/premium/') && fresh.includes('edit/updates/'), fresh.join(' '));
  eq(to.errors.length, 0, to.errors.join('\n'));
  await to.close();

  const tp = await b.context(site, { sid: site.seed(someone('menu-parent'), 'Pat').sid });
  eq((await menu(tp)).length, 0, 'a parent has no Admin menu');
  await tp.close();
});
