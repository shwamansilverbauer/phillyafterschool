// Who did what (/edit/actions/, step A4) in a browser, on a computer and on a phone: an owner gives a listing by hand and
// finds the line at the top, narrows it by person and by kind, opens the listing from it, and sees the same line there;
// the way in is on the admin home and in the side menu; nothing is wider than the screen and nothing asks another site
// for anything. Made-up people only.
import { test, ok, eq, includes, excludes, someone } from '../lib/harness.mjs';
import { programs } from '../lib/data.mjs';

const cookie = site => site.adminCookie().replace(/^pas_s=/, '');
const wide = page => page.evaluate(() => [...document.querySelectorAll('.adm-main *')].filter(e => e.getBoundingClientRect().right > window.innerWidth + 1 && !e.closest('.stat-scroll')).map(e => e.tagName + '.' + e.className).slice(0, 5).join(' '));

for (const mobile of [false, true]) test(`Who did what on ${mobile ? 'a phone' : 'a computer'}: give a listing by hand, find the line, filter it, open what it’s about, and see it on the listing’s own page`, async (ctx) => {
  const { site } = ctx, taken = new Set(site.sql('SELECT listing FROM claims').map(r => r.listing));
  const p = programs().filter(x => !x.scope && !x.clubs && !taken.has('p:' + x.id) && /^[A-Za-z ]+$/.test(x.name))[0], P = 'p:' + p.id;
  const mgr = someone('didweb'); site.seed(mgr, 'Marlowe', 'Quill');
  const b = await ctx.browser(), t = await b.context(site, { sid: cookie(site), mobile, width: 1360 });
  try {
    let page = await t.open('/edit/listings/?l=' + encodeURIComponent(P));
    excludes(await t.text('#did'), mgr); await page.click('.lst-more summary'); await page.fill('#lst-give', mgr);
    await Promise.all([page.waitForNavigation(), page.click('.lst-give button')]);
    const own = await t.text('#did'); ok(own.includes('Gave ' + p.name) && own.includes('to an account by hand'), own); excludes(own, 'Marlowe'); eq(await wide(page), '');
    // In by the admin home.
    page = await t.open('/edit/home/'); await Promise.all([page.waitForNavigation(), page.click('.adm-main a[href="../actions/"]')]);
    includes((await t.text('h1')).toLowerCase(), 'who did what'); eq(await wide(page), '');
    const first = page.locator('.did-row').first(); eq(await first.getAttribute('data-did'), 'claim_grant'); includes(await first.innerText(), p.name); includes(await first.innerText(), site.admins[0]); excludes(await t.text('.adm-main'), mgr);
    ok(await page.locator('.did-day').first().isVisible());
    if (mobile) { const box = await first.locator('.did-what a').boundingBox(); ok(box.height >= 24 && box.x >= 0 && box.x + box.width <= 390, JSON.stringify(box)); }
    // Narrowed by who and what.
    const all = await page.locator('.did-row').count();
    await page.selectOption('#did-kind', { label: 'Claims' }); await page.selectOption('#did-who', { index: 1 });
    await Promise.all([page.waitForNavigation(), page.click('.did-page form button')]);
    eq(await page.inputValue('#did-kind'), 'claims', 'what was picked is still picked'); excludes(page.url(), '@', 'no address in the page’s own address');
    const kinds = await page.locator('.did-row').evaluateAll(xs => [...new Set(xs.map(x => x.dataset.did.split('_')[0]))]); eq(kinds.join(), 'claim'); ok(await page.locator('.did-row').count() <= all); eq(await wide(page), '');
    // What it is about, and back to its lines.
    await Promise.all([page.waitForNavigation(), page.locator('.did-row').first().locator('.did-what a').click()]);
    includes(page.url(), `/edit/listings/?l=${encodeURIComponent(P)}#claim`); ok((await t.text('h1')).toLowerCase().startsWith(p.name.toLowerCase()), await t.text('h1'));
    await Promise.all([page.waitForNavigation(), page.click('#did a')]);
    includes((await t.text('#did')).toLowerCase(), 'about ' + p.name.toLowerCase()); eq(await page.locator('.did-row').count(), 1);
    await Promise.all([page.waitForNavigation(), page.click('.did-page form a')]); ok(await page.locator('.did-row').count() >= 1); ok(!/[?]/.test(page.url()), page.url());
    eq(t.outside.length, 0, 'nothing asked of another site: ' + t.outside.join(' ')); eq(t.errors.length, 0, t.errors.join('\n'));
  } finally { await t.close(); }
});
