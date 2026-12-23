// A listing's tools on /managers/ in a browser, in any of its three layouts: in the frame (step M5, the switch
// "listingFrame": the tests' copy has it on), on the listing's own page as one column ("listingPage" alone, step M3), or
// on tabs (both off). A test opens one part with openPart() and gets back the place its tools are in, so it reads the
// same whichever it is. Parts, by their names on the listing's page:
//   asking  Families asking            (on tabs: Overview)      dates    Days, hours and price  (Update)
//   events  Your events                (Events)                 numbers  Who's looking          (Overview)
//   photos  Photos and words           (Photo, Photos & logo)   words    the same part          (Words & offer)
//   share   Spread the word            (Spread the word)        tile     the same part          (Sponsored tile)
//   premium Premium                    (Premium)                space    the last row of "What now?" (Overview)
// ("premium" is the tab, or in the frame "What you get with premium" or "Your premium" with step M6's switch on.)
const TAB = { asking: 'over', events: 'events', photos: 'photos', words: 'words', dates: 'update', numbers: 'over', share: 'word', tile: 'sponsor', premium: 'premium', space: 'over' };
const PART = { words: 'photos', tile: 'share' };

// name: which listing, when the account holds several (a part of its name).
export async function openPart(page, part, name = '') {
  await page.waitForSelector('#claims .claim', { timeout: 10000 });
  if (await page.locator('#claims .claim.lf').count()) {   // the frame: its item in the side menu, or in "Menu" on a phone
    const fold = page.locator('.adm-menu > summary'), narrow = await fold.isVisible();
    const menu = async () => { if (narrow && !(await page.locator('.adm-menu nav').isVisible())) await fold.click(); return page.locator(narrow ? '.adm-menu nav' : '.adm-side'); };
    if (name) {
      const pick = (await menu()).locator('.lp-pick-btn', { hasText: name }).first();
      if (await pick.count() && (await pick.getAttribute('aria-pressed')) !== 'true') await pick.click();
    }
    const id = PART[part] || part, item = (await menu()).locator(`a[data-item="${id === 'space' ? 'now' : id}"]`);
    if ((await item.getAttribute('aria-current')) !== 'page') await item.click(); else if (narrow) await fold.click();
    const sec = page.locator('#' + id);
    await sec.waitFor();
    return sec;
  }
  if (await page.locator('#claims .claim.lp').count()) {
    if (name) {
      const pick = page.locator('.lp-pick-btn', { hasText: name }).first();
      if (await pick.count() && (await pick.getAttribute('aria-pressed')) !== 'true') await pick.click();
    }
    const sec = page.locator('#' + (PART[part] || part));
    await sec.waitFor({ state: 'attached' });
    const row = sec.locator('.lp-row');
    if (await row.count() && (await row.getAttribute('aria-expanded')) !== 'true') await row.click();
    return sec;
  }
  const box = name ? page.locator('.claim', { has: page.locator('h3', { hasText: name }) }) : page.locator('.claim').first();
  await box.locator(`button[data-tab-go="${TAB[part]}"]`).click();
  return box.locator(`[data-tab="${TAB[part]}"]`);
}

// The frame switched off for one browser: the mark the build puts on the page's box goes before the page's scripts read
// it, so the page draws the one column (steps M3 and M4) under the site's own menu.
export async function frameOff(t) {
  await t.ctx.addInitScript(() => { new MutationObserver(() => { const a = document.querySelector('#claims[data-frame]'); if (a) a.removeAttribute('data-frame'); }).observe(document, { childList: true, subtree: true }); });
}

// A browser with the frame off, for a test of the one column.
export async function column(b, site, opts) { const t = await b.context(site, opts); await frameOff(t); return t; }

// "Get premium" switched off for one browser (step M6): its mark on the page's box goes the same way, so the frame is as
// step M5 built it. plainFrame() is a browser with it off, for a test of that frame.
export async function ctaOff(t) {
  await t.ctx.addInitScript(() => { new MutationObserver(() => { const a = document.querySelector('#claims[data-pm-cta]'); if (a) a.removeAttribute('data-pm-cta'); }).observe(document, { childList: true, subtree: true }); });
}
export async function plainFrame(b, site, opts) { const t = await b.context(site, opts); await ctaOff(t); return t; }

// The listing's page switched off for one browser (and the frame with it, which needs it): the mark the build puts on
// the menu's account button goes before the page's scripts read it, so the page draws the tabs, the account strip and
// the menu as they were.
export async function lpOff(t) {
  await t.ctx.addInitScript(() => { new MutationObserver(() => { const a = document.querySelector('.nav-cta[data-lp]'); if (a) a.removeAttribute('data-lp'); }).observe(document, { childList: true, subtree: true }); });
  await t.ctx.setExtraHTTPHeaders({ 'X-PAS-Test-Lp': 'off' });
}

// What a listing's tabs hold, and the same on its page and in the frame: nothing anyone could do before is gone. (The
// Premium tab's offer, .pm-tease with "See what premium adds" and a free program's "Turn premium on, at no charge", is
// shown inside the listing's page from step M4: test 81 has it.)
const TOOLS = ['.claim-stats', '.claim-req', '.claim-space:not(.claim-closure)', '.claim-closure', '.claim-ask:not(.claim-badge)', '.claim-badge', 'form.claim-fields', 'form.more-weekend', 'form.more-dates', 'form.more-link', 'form.more-next', 'form.more-camp', 'form.claim-edit', '.claim-edits', '.ev-count', '.claim-premium', '.claim-billing', 'form.claim-photo', '#claim-mail', 'button.btn[aria-label^="Cancel"]'];
const BUTTONS = ['Give up this claim', 'Claim another listing', 'How claiming works', 'Send the update', 'Post an event', 'Make the flyer'];
export const inventory = page => page.evaluate(([tools, buttons]) => {
  const box = document.getElementById('claims'), out = {};
  tools.forEach(s => { out[s] = box.querySelectorAll(s).length; });
  buttons.forEach(w => { out['“' + w + '”'] = Array.from(box.querySelectorAll('button, a')).filter(x => x.textContent.trim() === w && !x.closest('#now')).length; });
  out.signedIn = /Signed in as/.test(box.textContent);
  return out;
}, [TOOLS, BUTTONS]);
