// Listings (/edit/listings/, step A3) in a browser: on a computer and on a phone, the filters narrow the table and the
// download is a file of the same listings; a name opens the listing's page, where giving it by hand works and comes
// back to it; the admin home's search gets there too; nothing is wider than the screen, nothing asks another site for
// anything and no script is needed. Made-up people only.
import fs from 'node:fs';
import { test, ok, eq, includes, excludes, someone } from '../lib/harness.mjs';
import { programs } from '../lib/data.mjs';

const cookie = site => site.adminCookie().replace(/^pas_s=/, '');
const wide = page => page.evaluate(() => [...document.querySelectorAll('.adm-main *')].filter(e => e.getBoundingClientRect().right > window.innerWidth + 1 && !e.closest('.stat-scroll')).map(e => e.tagName + '.' + e.className).slice(0, 5).join(' '));

for (const mobile of [false, true]) test(`Listings on ${mobile ? 'a phone' : 'a computer'}: filter, download, open one, give it by hand, and find it again from the admin home`, async (ctx) => {
  const { site } = ctx;
  const taken = new Set(site.sql('SELECT listing FROM claims').map(r => r.listing));
  const p = programs().filter(x => !x.scope && x.neighborhoods?.length && !taken.has('p:' + x.id) && /^[A-Za-z ]+$/.test(x.name))[0];
  const mgr = someone('lstweb'); site.seed(mgr, 'Dana', 'Reyes');
  const b = await ctx.browser(), t = await b.context(site, { sid: cookie(site), mobile, width: 1360 });
  try {
    const page = await t.open('/edit/listings/');
    eq(await page.locator('.lst .cl-row').count(), 25); eq(await wide(page), '');
    eq(await page.locator('.lst .cl-head').isVisible(), !mobile, 'column names at the top on a computer, beside each cell on a phone');
    // The filters.
    await page.selectOption('#lst-hood', { label: p.neighborhoods[0] }); await page.selectOption('#lst-claimed', 'no'); await page.fill('#lst-q', p.name.split(' ')[0].toLowerCase());
    await Promise.all([page.waitForNavigation(), page.click('.lst-filter button')]);
    const row = page.locator(`[data-listing="p:${p.id}"]`); ok(await row.isVisible());
    eq(await page.inputValue('#lst-claimed'), 'no', 'what was picked is still picked');
    includes((await t.text('#listings')).toLowerCase(), 'not claimed'); eq(await wide(page), '');
    // The download is a file with the same rows.
    const n = await page.locator('.lst .cl-row').count();
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('a[download]')]);
    ok(/^listings-\d{4}-\d{2}-\d{2}\.csv$/.test(file.suggestedFilename()), file.suggestedFilename());
    const text = fs.readFileSync(await file.path(), 'utf8'); eq(text.trim().split('\r\n').length, n + 1); includes(text, `/programs/${p.id}/`);
    // Its page, and giving it by hand from there.
    await Promise.all([page.waitForNavigation(), row.locator('.cl-name a').click()]);
    ok((await t.text('h1')).toLowerCase().startsWith(p.name.toLowerCase()), await t.text('h1')); includes(await t.text('#claim'), 'Nobody has claimed it.'); eq(await wide(page), '');
    ok(!(await page.locator('#lst-give').isVisible()), 'folded until asked for');
    await page.click('.lst-more summary'); await page.fill('#lst-give', mgr);
    await Promise.all([page.waitForNavigation(), page.click('.lst-give button')]);
    includes(page.url(), '/edit/listings/?l='); includes(await t.text('.flag'), 'now holds'); ok((await t.text('h1')).toLowerCase().startsWith(p.name.toLowerCase()), await t.text('h1'));
    includes(await t.text('#claim'), 'Dana Reyes'); includes(await t.text('#claim'), 'given by hand'); eq(await wide(page), '');
    // From the admin home, by part of its name.
    await t.open('/edit/home/'); await page.fill('#ah-q', p.name.slice(0, 6));
    await Promise.all([page.waitForNavigation(), page.press('#ah-q', 'Enter')]);
    eq(await wide(page), '');
    await Promise.all([page.waitForNavigation(), page.click(`.ah-found a[href="../listings/?l=${encodeURIComponent('p:' + p.id)}"]`)]);
    ok((await t.text('h1')).toLowerCase().startsWith(p.name.toLowerCase()), await t.text('h1'));
    eq(t.outside.length, 0, 'nothing asked of another site: ' + t.outside.join(' ')); eq(t.errors.length, 0, t.errors.join('\n'));
  } finally { await t.close(); }
});
