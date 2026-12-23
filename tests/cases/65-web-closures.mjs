// School closings in a browser (step P8; docs/closures.md): while the District has announced an early dismissal at
// Nebinger, Nebinger's page shows the strip with the District's words and a way to the closings page; a manager's
// one-tap link opens the answer page, which asks once more and takes the answer; the closings page then lists the
// program under that answer; the manager sets the program's usual answers on /managers/; a parent asks to be told on
// the account page. The District's feed is stood in by files under links/ in the stand-in GitHub, and the pages'
// requests carry the closings' clock (the X-PAS-Test-Clock header), so the tests hold on any day.
import fs from 'node:fs';
import path from 'node:path';
import { test, ok, eq, includes, ROOT, NOW } from '../lib/harness.mjs';
import { openPart } from '../lib/managers.mjs';

const SRC = 'links/www.philasd.org/wp-json/wp/v2/posts';
const PAC = 'p:philly-art-center-qv';
const CLOCK = Math.floor(NOW.getTime() / 1000);
const iso = ts => new Date(ts * 1000).toISOString().slice(0, 19);

test('closings in a browser: the strip on a school’s page, the answer page from a manager’s link, the closings page by answer, the managers’ usual answers and a parent’s request', async (ctx) => {
  const { site, github, api, mail } = ctx;
  const t = Date.now().toString(36);
  // The District: an early dismissal today at Nebinger, among schools not on the site.
  const post = { id: 9601, mod: CLOCK - 60, title: 'Early Dismissal Today Due to Extreme Heat', html: '<p>Schools without cooling dismiss early today.</p><ul><li>George W. Nebinger School</li><li>Central High School</li></ul>' };
  const one = { id: post.id, modified_gmt: iso(post.mod), link: 'https://www.philasd.org/blog/test/9601/', title: { rendered: post.title } };
  github.repo.put(SRC, JSON.stringify([one])); github.repo.put(`${SRC}/${post.id}`, JSON.stringify({ ...one, content: { rendered: post.html } }));
  const mEmail = `mweb${t}@phillyartcenter.com`, mAcct = site.seed(mEmail, 'Dana', 'Reyes', 'managers'), m = api().as(mEmail, 'Dana', 'Reyes');
  await m.okay('POST', 'claim_add', { listing: PAC });
  mail.clear();
  await api().okay('POST', 'closures_watch', { force: true, test_clock: CLOCK });
  eq((await api().okay('POST', 'closures_watch', { force: true, test_clock: CLOCK + 400 })).made, 1);
  const roll = await mail.waitFor(mEmail, /open\?$/);
  const url = roll.TextBody.match(/https?:\/\/[^\s]+\/closures\/answer\/\?t=[0-9.a-f]+&l=[^&\s]+&a=early/)[0];
  const b = await ctx.browser();
  try {
    // Nebinger's page: the strip, with the District's words and the way to the closings page.
    const v = await b.context(site);
    await v.ctx.setExtraHTTPHeaders({ 'X-PAS-Test-Clock': String(CLOCK + 500) });
    const p = await v.open('/nebinger/');
    await p.locator('.closure-strip:not([hidden])').waitFor();
    const stripText = await p.locator('.closure-strip').textContent();
    includes(stripText, 'Early dismissal today'); includes(stripText, post.title); includes(stripText, 'See which programs are open');
    eq(v.errors.length, 0, v.errors.join(' | '));
    // The manager's link: the question again, the tapped answer first, and the answer taken.
    const pathOnly = url.replace(/^https?:\/\/[^/]+/, '');
    const q = await b.context(site);
    await q.ctx.setExtraHTTPHeaders({ 'X-PAS-Test-Clock': String(CLOCK + 600) });
    const ap = await q.open(pathOnly);
    await ap.locator('.cl-choices button').first().waitFor();
    const h2 = await ap.locator('.cl-answer h2').textContent();   // the site's headings are upper case on screen
    includes(h2, 'Early dismissal today'); includes(h2, 'Philly Art Center');
    eq(await ap.locator('.cl-choices button.primary').textContent(), 'Picking up at the early time');
    await ap.locator('.cl-choices button.primary').click();
    await ap.locator('.g-status', { hasText: 'shows on your listing' }).waitFor();
    eq(q.outside.length, 0, 'the answer page asks no other site for anything');
    // The closings page, for Nebinger: the program under its answer.
    const cp = await v.open('/closures/?s=nebinger');
    await cp.locator('.cl-event h3', { hasText: 'Picking up at the early time' }).waitFor();
    const evText = await cp.locator('.cl-event').first().textContent();
    includes(evText, 'Philly Art Center'); includes(evText, post.title);
    eq(v.errors.length, 0, v.errors.join(' | '));
    await v.close(); await q.close();
    // The manager's usual answers, on /managers/.
    const mg = await b.context(site, { sid: mAcct.sid });
    await mg.ctx.setExtraHTTPHeaders({ 'X-PAS-Test-Clock': String(CLOCK + 700) });
    const mp = await mg.open('/managers/');
    await openPart(mp, 'dates');
    const box = mp.locator('.claim-closure').first();
    await box.waitFor();
    await box.locator('button', { hasText: 'Open all day' }).click();
    await mp.locator('.claim-closure button[aria-pressed="true"]', { hasText: 'Open all day' }).first().waitFor();
    eq((await api().okay('GET', 'claimed')).closure[PAC].c, 'allday');
    eq(mg.errors.length, 0, mg.errors.join(' | '));
    await mg.close();
    // A parent with Nebinger kept asks to be told, on the account page.
    const pEmail = `pweb${t}@example.test`, pAcct = site.seed(pEmail, 'Rae', 'Lee');
    await api().as(pEmail, 'Rae', 'Lee').okay('POST', 'school_save', { school: 'nebinger' });
    const pa = await b.context(site, { sid: pAcct.sid });
    const pp = await pa.open('/account/#emails');
    const tick = pp.locator('#closings input[data-cl-school="nebinger"]');
    await tick.waitFor();
    ok(!(await tick.isChecked()), 'off until ticked');
    await tick.check();
    await pp.locator('#closings .hint', { hasText: 'On.' }).waitFor();
    ok((await api().as(pEmail).okay('GET', 'profile')).closures.includes('nebinger'));
    eq(pa.errors.length, 0, pa.errors.join(' | '));
    await pa.close();
  } finally { for (const x of [...b.live]) await x.close().catch(() => {}); }
});
