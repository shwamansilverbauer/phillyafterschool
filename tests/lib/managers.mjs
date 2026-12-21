// A listing's tools on /managers/ in a browser, in either layout: on tabs (the switch "listingPage" off) or on the
// listing's own page (step M3, on: the tests' copy has it on). A test opens one part with openPart() and gets back the
// place its tools are in, so it reads the same either way. Parts, by their names on the listing's page:
//   asking  Families asking            (on tabs: Overview)      dates    Days, hours and price  (Update)
//   events  Your events                (Events)                 numbers  Who's looking          (Overview)
//   photos  Photos and words           (Photo, Photos & logo)   words    the same part          (Words & offer)
//   share   Spread the word            (Spread the word)        tile     the same part          (Sponsored tile)
//   premium Premium                    (Premium)                space    the last row of "What now?" (Overview)
const TAB = { asking: 'over', events: 'events', photos: 'photos', words: 'words', dates: 'update', numbers: 'over', share: 'word', tile: 'sponsor', premium: 'premium', space: 'over' };
const PART = { words: 'photos', tile: 'share' };

// name: which listing, when the account holds several (a part of its name).
export async function openPart(page, part, name = '') {
  await page.waitForSelector('#claims .claim', { timeout: 10000 });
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

// The listing's page switched off for one browser: the mark the build puts on the menu's account button goes before
// the page's scripts read it, so the page draws the tabs, the account strip and the menu as they were.
export async function lpOff(t) {
  await t.ctx.addInitScript(() => { new MutationObserver(() => { const a = document.querySelector('.nav-cta[data-lp]'); if (a) a.removeAttribute('data-lp'); }).observe(document, { childList: true, subtree: true }); });
  await t.ctx.setExtraHTTPHeaders({ 'X-PAS-Test-Lp': 'off' });
}
