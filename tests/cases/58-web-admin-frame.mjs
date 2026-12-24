// The admin's frame in a browser (step A10): on a computer, the side menu down the left beside the page, and the page
// using the width that is left; on a phone, the menu folded behind "Menu" in the top bar, opening with a tap and with
// scripts off; every admin page opening without an error and asking no other site for anything; and a keyboard that
// can skip straight to the page.
import { test, ok, eq } from '../lib/harness.mjs';

const PAGES = ['home/', 'needs/', 'claims/', 'updates/', 'queue/', 'premium/', 'requests/', '', 'emails/', 'stats/', 'stats/schools/', 'autopilot/', 'switches/', 'people/'];

test('the frame on a computer: the menu down the side, the page beside it with the room that is left, every admin page without an error, and a skip link for the keyboard', async (ctx) => {
  const { site } = ctx;
  const b = await ctx.browser();
  const t = await b.context(site, { sid: site.adminCookie().replace(/^pas_s=/, ''), width: 1280 });
  for (const rel of PAGES) {
    const page = await t.open('/edit/' + rel);
    const at = 'edit/' + rel;
    ok(await page.locator('.adm-side').isVisible(), `${at}: the side menu`);
    eq(await page.locator('.adm-menu').isVisible(), false, `${at}: no Menu button on a computer`);
    eq(await page.locator('#site-nav, footer.foot').count(), 0, `${at}: no public menu or footer`);
    const box = await page.evaluate(() => { const s = document.querySelector('.adm-side').getBoundingClientRect(), m = document.querySelector('.adm-main').getBoundingClientRect(); return { side: s.right, main: m.left, width: m.width }; });
    ok(box.main >= box.side - 1, `${at}: the page sits beside the menu`);
    ok(box.width > 900, `${at}: the page has the room that is left (${Math.round(box.width)}px)`);
    ok(await page.locator('.adm-main h1').isVisible(), `${at}: its own heading`);
  }
  eq(t.outside.length, 0, 'nothing asked of another site: ' + t.outside.join(' '));
  eq(t.errors.length, 0, t.errors.join('\n'));
  // The keyboard: the first Tab is the skip link, and it moves to the page.
  const page = await t.open('/edit/home/');
  await page.keyboard.press('Tab');
  eq(await page.evaluate(() => document.activeElement && document.activeElement.className), 'adm-skip');
  ok(await page.locator('.adm-skip').isVisible(), 'shown when it has the focus');
  await page.keyboard.press('Enter');
  eq(await page.evaluate(() => document.activeElement && document.activeElement.id), 'adm-page');
  await t.close();
});

test('the frame on a phone: the menu folded behind "Menu" in the top bar, opening with a tap, and with scripts off too', async (ctx) => {
  const { site } = ctx;
  const b = await ctx.browser();
  const sid = site.adminCookie().replace(/^pas_s=/, '');
  const t = await b.context(site, { sid, mobile: true });
  const page = await t.open('/edit/claims/');
  eq(await page.locator('.adm-side').isVisible(), false, 'no side menu on a phone');
  const menu = page.locator('.adm-menu > summary');
  ok(await menu.isVisible(), 'the Menu button'); eq((await menu.textContent()).trim(), 'Menu');
  eq(await page.locator('.adm-menu nav').isVisible(), false, 'closed at first');
  await menu.click();
  ok(await page.locator('.adm-menu nav').isVisible(), 'open after a tap');
  eq(await page.locator('.adm-menu a[aria-current="page"] .adm-name').textContent(), 'Claims');
  // The page is still the width of the phone: nothing runs off the side.
  eq(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, 'nothing wider than the phone');
  await Promise.all([page.waitForURL(/\/edit\/needs\/$/), page.locator('.adm-menu a:has-text("Needs you")').click()]);
  eq(await page.locator('.adm-menu nav').isVisible(), false, 'closed again on the next page');
  eq(t.errors.length, 0, t.errors.join('\n'));
  await t.close();
  // Scripts off: the <details> still opens.
  const ctxOff = await b.browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, javaScriptEnabled: false });
  await ctxOff.addCookies([{ name: 'pas_s', value: sid, domain: '127.0.0.1', path: '/' }]);
  const off = await ctxOff.newPage();
  await off.goto(site.base + '/edit/home/');
  await off.locator('.adm-menu > summary').click();
  ok(await off.locator('.adm-menu nav a:has-text("Switches")').isVisible(), 'the menu opens without scripts');
  await ctxOff.close();
});
