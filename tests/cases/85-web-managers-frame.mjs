// The managers page in a frame of its own (step M5), in a browser, on a phone and on a computer, with "listingFrame" on
// as the tests' copy has it and off for one browser (frameOff() and lpOff() in tests/lib/managers.mjs): the bar and the
// side menu for a manager with one listing, a premium one, a camp, several, and one who is also a parent; nothing of the
// public site in the page, by keyboard too, and none of it seen first by a returning manager; the public page for someone
// signed out, with no claim, with a claim that waits, and when the page's script never arrives; each item opening its
// part, marked, counted, in the address, and Back; the counts and words beside the names; every link, with and without
// ?l=; each "What now?" button in its field; "See how it looks" and Hide; every tool the one column has; what was typed
// kept; Sign out, and signing in on a new device; and switched off, the column, and the tabs. Real listings given by hand
// to made-up accounts, in the test database only. Every browser here has "Get premium" (step M6) off (plainFrame()), so
// this is the frame as step M5 built it; 89-web-get-premium.mjs has it on.
import { test, ok, eq, deepEq, includes, excludes, matches, person, someone } from '../lib/harness.mjs';
import { programs, camps, schools } from '../lib/data.mjs';
import { openPart, column, plainFrame, lpOff, inventory } from '../lib/managers.mjs';

const flat = s => s.replace(/\s+/g, ' ').trim();
async function admin(site, data) {   // a form on /edit/claims/, as the owner
  const cookie = site.adminCookie();
  const page = await (await fetch(`${site.base}/edit/claims/`, { headers: { Cookie: cookie } })).text();
  const csrf = /name="csrf" value="([0-9a-f]{64})"/.exec(page)[1];
  await fetch(`${site.base}/edit/claims/`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf, ...data }).toString(), redirect: 'manual' });
}
const grant = (site, email, key) => admin(site, { do: 'claim_grant', email, listing: key });
async function premiumOn(site, key) {
  const id = site.sql(`SELECT id FROM claims WHERE listing = '${key}' AND status = 'ok' ORDER BY id DESC LIMIT 1`)[0].id;
  await admin(site, { do: 'premium_on', id: String(id) });
}
// Listings nobody in the tests has claimed, asked about or posted for (the tests share one database).
const used = site => new Set(site.sql('SELECT listing FROM claims UNION SELECT listing FROM requests UNION SELECT listing FROM events UNION SELECT listing FROM space UNION SELECT listing FROM premium').map(r => r.listing));
const freshProgram = (site, free = false, more = () => true) => { const u = used(site); return programs().find(p => (free ? p.price === 'free' : p.price === 'paid') && !p.scope && !p.clubs && !u.has('p:' + p.id) && Object.keys(p.schools || {}).length && more(p)); };
const freshCamp = site => { const u = used(site); return camps().camps.find(c => !c.program && !u.has('c:' + c.id)); };
const askFor = async (ctx, p) => { const sid = schools().map(s => s.id).find(id => !(p.schools || {})[id]); await person(ctx, 'Ana', 'Ask', 'lfwa' + p.id.slice(0, 6)).okay('POST', 'request_add', { kind: 'pickup', listing: 'p:' + p.id, school: sid }); };
const WEEK = { week: { name: 'Sam', now: { mon: [], tue: [], wed: [], thu: [], fri: [] }, next: { mon: [], tue: [], wed: [], thu: [], fri: [] } } };
async function manager(ctx, tag, keys) {   // an account holding the listings given
  const { site } = ctx, email = someone(tag), s = site.seed(email, 'Pat', 'Lee', 'managers');
  for (const k of keys) await grant(site, email, k);
  return { email, sid: s.sid, api: ctx.api().as(email, 'Pat', 'Lee', 'managers') };
}
const steps = page => page.evaluate(() => (window.dataLayer || []).filter(x => x && x.event === 'pas_claim').map(x => x.step));
const up = page => page.locator('#claims .claim.lf').waitFor();
// The side menu as read: each group's heading and its items' names.
const side = (page, at = '.adm-side') => page.locator(`${at} .adm-group:not(:has(.lp-pick))`).evaluateAll(gs => gs.map(g => [(g.querySelector('.adm-gh') || { textContent: '' }).textContent, [...g.querySelectorAll('a .adm-name')].map(a => a.textContent)]));
const open = page => page.locator('#claims .lf-sec').evaluateAll(l => l.filter(e => e.offsetParent !== null).map(e => e.getAttribute('data-item')));
const PUBLIC = '.topstrip, .sitebar, #site-nav, .pagehead, footer.foot';
const fits = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

test('the frame, on a computer and on a phone: the bar, the side menu’s groups with only what the listing has, one part open, and nothing of the public site, for one listing, a premium one, a camp, several, and a parent too', async (ctx) => {
  const { site } = ctx, b = await ctx.browser(), who = {};
  const pOne = freshProgram(site); who.one = await manager(ctx, 'lfone', ['p:' + pOne.id]); await askFor(ctx, pOne);
  const pPrem = freshProgram(site); who.premium = await manager(ctx, 'lfprem', ['p:' + pPrem.id]); await premiumOn(site, 'p:' + pPrem.id);
  const cOne = freshCamp(site); who.camp = await manager(ctx, 'lfcamp', ['c:' + cOne.id]);
  const pMany = freshProgram(site), cMany = freshCamp(site); who.several = await manager(ctx, 'lfmany', ['p:' + pMany.id, 'c:' + cMany.id]);
  const pBoth = freshProgram(site); who.both = await manager(ctx, 'lfboth', ['p:' + pBoth.id]); await who.both.api.okay('POST', 'week_save', WEEK);
  const NAMES = { one: pOne.name, premium: pPrem.name, camp: cOne.name, both: pBoth.name };
  for (const phone of [false, true]) {
    for (const name of Object.keys(who)) {
      const at = name + (phone ? ', phone' : ', computer');
      const t = await plainFrame(b, site, { sid: who[name].sid, ...(phone ? { mobile: true } : { width: 1280 }) });
      const page = await t.open('/managers/'); await up(page);
      // nothing of the public site: taken out, not only hidden
      eq(await page.locator(PUBLIC).count(), 0, at + ': no public menu, band or footer');
      eq(await page.locator('main h1:visible').count(), 1, at + ': one heading'); eq(flat(await page.locator('main h1:visible').innerText()).toLowerCase(), 'what now?', at);
      // the bar
      eq(flat(await page.locator('.adm-brand').innerText()).toLowerCase(), name === 'several' ? 'your listings' : 'your listing', at);
      deepEq(await page.locator('.adm-acct > *').allInnerTexts(), ['See your public page', 'View the site', ...(name === 'both' ? ['Parent Portal'] : []), 'Sign out'], at + ': the bar’s links');
      matches(await page.locator('.adm-acct a').first().getAttribute('href'), /(programs|summer-camps)\/[a-z0-9-]+\/$/, at);
      if (NAMES[name]) includes(await page.locator('.lf-name').innerText(), NAMES[name].slice(0, 12), at + ': whose page it is');
      // the menu: down the side on a computer, behind "Menu" on a phone
      eq(await page.locator('.adm-side').isVisible(), !phone, at); eq(await page.locator('.adm-menu').isVisible(), phone, at);
      eq(await page.locator('.lf-list').isVisible(), phone, at + ': the list of parts under “What now?” is a phone’s');
      if (phone) { eq(await page.locator('.adm-menu nav').isVisible(), false, at + ': closed at first'); await page.locator('.adm-menu > summary').click(); }
      const nav = phone ? '.adm-menu nav' : '.adm-side', groups = await side(page, nav), has = groups.flatMap(g => g[1]);
      const ORDER = [['', ['What now?']], ['Your listing', ['How families see you', 'Days, hours and price', 'Photos and words', 'Your events']], ['Families', ['Families asking', 'Who’s looking']], ['Spread the word', ['Spread the word']], ['Your account', ['Billing and your claim']]];
      deepEq(groups, ORDER.map(([g, l]) => [g, l.filter(x => has.includes(x))]).filter(g => g[1].length), at + ': the groups and their order');
      for (const x of ['What now?', 'How families see you', 'Days, hours and price', 'Who’s looking', 'Billing and your claim']) ok(has.includes(x), `${at}: ${x}`);
      eq(has.includes('Families asking'), name === 'one', at + ': families asking only where somebody has'); ok(!has.includes('Premium'), at + ': no line for premium');
      eq(await page.locator(nav + ' a[aria-current="page"] .adm-name').allInnerTexts().then(x => x.join()), 'What now?', at + ': the open one marked');
      // several: their names at the top, with a dot said in words
      eq(await page.locator(nav + ' .lp-pick-btn').count(), name === 'several' ? 2 : 0, at);
      if (name === 'several') { eq(await page.locator(nav + ' .adm-group').first().locator('.lp-pick').count(), 1, at + ': first in the menu'); includes(await page.locator(nav + ' .lp-pick-btn').first().innerText(), 'something needs you'); }
      ok(await fits(page), at + ': nothing wider than the screen');
      if (name === 'both') {   // one line on a computer, two on a phone, with Parent Portal in it
        const h = await page.locator('.adm-top').evaluate(e => e.getBoundingClientRect().height); ok(h <= (phone ? 96 : 64), `${at}: the bar is ${h} high`);
      }
      eq(t.errors.length, 0, at + ': ' + t.errors.join(' | '));
      await t.close();
    }
  }
});

test('the counts and words beside the names, from the lines a phone’s rows had; the keyboard goes skip link, bar, menu, page, and never into the public site', async (ctx) => {
  const { site } = ctx, b = await ctx.browser();
  const p = freshProgram(site), m = await manager(ctx, 'lfsay', ['p:' + p.id]); await askFor(ctx, p);
  const t = await plainFrame(b, site, { sid: m.sid, width: 1280 });
  const page = await t.open('/managers/'); await up(page);
  const item = id => page.locator(`.adm-side a[data-item="${id}"]`);
  eq(flat(await item('asking').locator('.adm-n').innerText()), '1'); includes(await item('asking').locator('.adm-n').getAttribute('class'), 'adm-wait');
  includes(flat(await item('asking').textContent()), ': 1 family waiting', 'the count in words, for a screen reader');
  includes(flat(await item('photos').innerText()), 'no photo yet'); matches(flat(await item('numbers').innerText()), /opened (once|\d+ times)/);
  for (const id of ['now', 'look', 'foot']) eq(await item(id).locator('.adm-say, .adm-n').count(), 0, id + ': a name alone');
  // Tab from the top: the skip link first, then the bar, the side menu, and the page.
  await page.keyboard.press('Tab');
  eq(await page.evaluate(() => document.activeElement.className), 'adm-skip'); ok(await page.locator('.adm-skip').isVisible());
  const seen = [];
  for (let i = 0; i < 40; i++) { await page.keyboard.press('Tab'); const at = await page.evaluate(() => { const e = document.activeElement; return e.closest('.adm-top') ? 'bar' : e.closest('.adm-side') ? 'menu' : e.closest('main') ? 'page' : e === document.body ? 'end' : 'out:' + e.outerHTML.slice(0, 80); }); if (at === 'end') break; if (seen[seen.length - 1] !== at) seen.push(at); }
  deepEq(seen.slice(0, 3), ['bar', 'menu', 'page']); ok(!seen.some(x => x.startsWith('out:')), seen.join(', '));
  await page.locator('.adm-skip').focus(); await page.keyboard.press('Enter');
  eq(await page.evaluate(() => document.activeElement.id), 'lf-page', 'the skip link goes to the page');
  // An item from the keyboard: its part opens with the cursor on its heading, and the focus is easy to see on the way.
  await item('photos').focus(); await page.keyboard.press('Enter');
  eq(await page.evaluate(() => document.activeElement.id), 'lf-h-photos');
  eq(t.errors.length, 0, t.errors.join(' | '));
  await t.close();
});

test('a returning manager never sees the public menu, not even while the page’s script is on its way; if it never comes, the public page shows; signed out, with no claim, with a claim that waits, or while the wording is edited, the public page and no frame', async (ctx) => {
  const { site } = ctx, b = await ctx.browser();
  const p = freshProgram(site), m = await manager(ctx, 'lfback', ['p:' + p.id]);
  const t = await plainFrame(b, site, { sid: m.sid, width: 1280 });
  let page = await t.open('/managers/'); await up(page);   // the first visit on this device: the switch comes once the site has answered
  let let_go; const held = new Promise(r => { let_go = r; });
  await t.ctx.route(/assets\/groups\.js/, async r => { await held; await r.continue(); });
  await page.goto(site.base + '/managers/', { waitUntil: 'commit' }); await page.locator('#claims').waitFor({ state: 'attached' });
  ok(await page.evaluate(() => document.documentElement.classList.contains('mf')), 'decided in the head');
  eq(await page.locator(PUBLIC).evaluateAll(l => l.filter(e => e.offsetParent !== null || e.getClientRects().length).length), 0, 'nothing public to see while it waits');
  let_go(); await up(page); eq(await page.locator(PUBLIC).count(), 0);
  // while the site is asked who this is: the bar, and a line saying so, never the public search
  await t.ctx.unroute(/assets\/groups\.js/);
  let answer; const later = new Promise(r => { answer = r; });
  await t.ctx.route(/action=me\b/, async r => { await later; await r.continue(); });
  await page.goto('about:blank'); await page.goto(site.base + '/managers/#dates', { waitUntil: 'domcontentloaded' }); await page.locator('.lf-top').waitFor();
  includes(await page.locator('main').innerText(), 'Opening your listing…'); eq(await page.locator('#claim-search').count(), 0);
  answer(); await up(page); deepEq(await open(page), ['dates'], 'and then the part the link names');
  // the script never comes: the public page
  await t.ctx.unroute(/action=me\b/); await t.ctx.route(/assets\/groups\.js/, r => r.abort());
  await page.goto('about:blank'); await page.goto(site.base + '/managers/', { waitUntil: 'load' });
  await page.locator('header.sitebar').waitFor(); ok(await page.locator('footer.foot').isVisible());
  await t.close();
  // signed out
  const out = await plainFrame(b, site, { width: 1280 }); page = await out.open('/managers/');
  await page.locator('#claim-search').waitFor(); ok(await page.locator('header.sitebar').isVisible()); eq(await page.locator('.adm-top, .adm-side').count(), 0); eq(out.errors.length, 0, out.errors.join(' | ')); await out.close();
  // no claim yet, twice (the second time the device knows the role)
  const none = await manager(ctx, 'lfnone', []), tn = await plainFrame(b, site, { sid: none.sid, width: 1280 });
  for (let i = 0; i < 2; i++) { page = await tn.open('/managers/'); await page.locator('#claim-who').waitFor(); eq(await page.locator('.adm-top').count(), 0, 'no claim: no frame'); ok(await page.locator('header.sitebar').isVisible()); }
  await tn.close();
  // a claim that waits for a person: its page as before, and the next visit doesn't start in the frame either
  const pw = freshProgram(site), wait = await manager(ctx, 'lfwait', []);
  eq((await wait.api.okay('POST', 'claim_add', { listing: 'p:' + pw.id, ask: true })).status, 'pending');
  const tw = await plainFrame(b, site, { sid: wait.sid, width: 1280 });
  for (let i = 0; i < 2; i++) { page = await tw.open('/managers/'); await page.locator('#claims .claim.lp').waitFor(); eq(await page.locator('.adm-top').count(), 0, 'a claim that waits: no frame'); }
  await page.goto(site.base + '/managers/', { waitUntil: 'commit' }); await page.locator('#claims').waitFor({ state: 'attached' });
  eq(await page.evaluate(() => document.documentElement.classList.contains('mf')), false, 'nor for a moment');
  eq(tw.errors.length, 0, tw.errors.join(' | '));
  // with one that stands beside it: the frame, where the one that waits has its status and the foot alone
  const ps = freshProgram(site); await grant(site, wait.email, 'p:' + ps.id);
  page = await tw.open('/managers/'); await up(page);
  await page.locator('.adm-side .lp-pick-btn[data-listing="p:' + pw.id + '"]').click();
  deepEq((await side(page)).flatMap(g => g[1]), ['Billing and your claim']); deepEq(await open(page), ['foot']); includes(await page.locator('.lf-name').innerText(), 'Waiting for our yes'); ok(await page.getByRole('button', { name: 'Give up this claim' }).isVisible());
  eq(await page.locator('.adm-acct a', { hasText: 'See your public page' }).count(), 0);
  // while the owner edits the site's wording, the page's own words: no frame
  await page.evaluate(() => localStorage.setItem('pas-edit', '1')); await tw.open('/managers/', 'domcontentloaded'); await page.locator('#claims .claim.lp').waitFor();
  eq(await page.locator('.adm-top').count(), 0, 'editing the wording: no frame'); ok(await page.locator('header.sitebar').isVisible());
  await tw.close();
});

test('each item opens its part, one at a time, marked, counted as a phone’s row was and kept in the address, with Back; on a phone the list under “What now?” and a way back; what was typed is still there', async (ctx) => {
  const { site } = ctx, b = await ctx.browser();
  const p = freshProgram(site), m = await manager(ctx, 'lfopen', ['p:' + p.id]); await askFor(ctx, p);
  const STEP = { asking: 'tab_over', events: 'tab_events', photos: 'tab_photos', dates: 'tab_update', numbers: 'tab_over', share: 'tab_word' };
  let t = await plainFrame(b, site, { sid: m.sid, width: 1280 }), page = await t.open('/managers/'); await up(page);
  deepEq(await steps(page), [], 'nothing is counted for just landing');
  const ids = await page.locator('.adm-side a[data-item]').evaluateAll(l => l.map(a => a.getAttribute('data-item')));
  for (const id of ids.filter(x => x !== 'now')) {
    const before = (await steps(page)).length;
    await page.locator(`.adm-side a[data-item="${id}"]`).click();
    deepEq(await open(page), [id], id + ': the one open'); ok(await page.locator('#' + id).isVisible(), id);
    deepEq(await page.locator('.adm-side a[aria-current="page"]').evaluateAll(l => l.map(a => a.getAttribute('data-item'))), [id], id + ': marked');
    deepEq((await steps(page)).slice(before), STEP[id] ? [STEP[id]] : [], id + ': counted once, as its part is');
    eq(new URL(page.url()).hash, '#' + id); eq(await page.evaluate(() => scrollY), 0);
    await page.locator(`.adm-side a[data-item="${id}"]`).click(); eq((await steps(page)).length, before + (STEP[id] ? 1 : 0), id + ': pressed again, not counted again');
  }
  excludes(JSON.stringify(await page.evaluate(() => window.dataLayer.filter(x => x && x.event === 'pas_claim'))), p.id, 'nothing about which listing');
  // Back, Back again, and the mark in the bar, which is "What now?"
  await page.goBack(); await page.waitForFunction(id => location.hash === '#' + id, ids[ids.length - 2]); deepEq(await open(page), [ids[ids.length - 2]], 'Back');
  await page.locator('.adm-brand').click(); deepEq(await open(page), ['now']); eq(new URL(page.url()).hash, '');
  await page.goBack(); await page.waitForFunction(() => location.hash !== ''); deepEq(await open(page), [ids[ids.length - 2]]);
  // something half typed is still there after a look at another part
  await page.locator('.adm-side a[data-item="dates"]').click();
  await page.locator('.lf-sec #dates button', { hasText: 'Send an update' }).click();
  await page.locator('#dates textarea[id^="cd-"]').fill('Spring starts March 1');
  await page.locator('.adm-side a[data-item="numbers"]').click(); await page.locator('.adm-side a[data-item="dates"]').click();
  eq(await page.locator('#dates textarea[id^="cd-"]').inputValue(), 'Spring starts March 1');
  await page.setViewportSize({ width: 700, height: 900 }); await page.setViewportSize({ width: 1280, height: 900 });
  eq(await page.locator('#dates textarea[id^="cd-"]').inputValue(), 'Spring starts March 1', 'a phone turned sideways keeps it too');
  eq(t.errors.length, 0, t.errors.join(' | ')); await t.close();
  // On a phone.
  t = await plainFrame(b, site, { sid: m.sid, mobile: true }); page = await t.open('/managers/'); await up(page);
  const rows = page.locator('.lf-list a');
  deepEq(await rows.evaluateAll(l => l.map(a => a.getAttribute('href'))), ids.filter(x => x !== 'now').map(x => '#' + x), 'every part in the list');
  const ask = page.locator('.lf-list a[href="#asking"]'); includes(flat(await ask.innerText()), '1 family waiting'); ok(await ask.locator('.adm-n').isVisible());
  await page.locator('.lf-list a[href="#dates"]').click(); deepEq(await open(page), ['dates']); ok((await steps(page)).includes('tab_update'));
  ok(!(await page.locator('.lf-list').isVisible()), 'the part is the page');
  await page.locator('.lf-sec[data-item="dates"] .lf-back').click(); deepEq(await open(page), ['now'], 'the way back');
  await openPart(page, 'numbers'); deepEq(await open(page), ['numbers']); eq(await page.locator('.adm-menu nav').isVisible(), false, 'the menu closes behind it');
  ok(await fits(page)); eq(t.errors.length, 0, t.errors.join(' | ')); await t.close();
});

test('every link opens the same thing it did, with ?l= and without; several listings one at a time, the last one kept; each “What now?” button and “We pick up there now” in its field', async (ctx) => {
  const { site } = ctx, b = await ctx.browser();
  const p = freshProgram(site, false, x => !((x.register || {}).dates || []).length), key = 'p:' + p.id, c = freshCamp(site), ckey = 'c:' + c.id;
  const m = await manager(ctx, 'lflinks', [key, ckey]); await askFor(ctx, p);
  const ITEM = { now: 'now', space: 'now', look: 'look', premium: 'look', asking: 'asking', events: 'events', photos: 'photos', dates: 'dates', numbers: 'numbers', share: 'share', foot: 'foot' };
  for (const phone of [false, true]) {
    const t = await plainFrame(b, site, { sid: m.sid, ...(phone ? { mobile: true } : { width: 1280 }) });
    let page;
    const name = async () => flat(await page.locator('.lf-name b').innerText());
    for (const l of [key, '']) for (const [hash, item] of Object.entries(ITEM)) {   // the listing named first, then remembered
      page = await t.open(`/managers/${l ? '?l=' + encodeURIComponent(l) : ''}#${hash}`, 'domcontentloaded'); await up(page); await page.locator(`.lf-sec[data-item="${item}"]`).waitFor();
      deepEq(await open(page), [item], `#${hash}`); eq(await name(), p.name, `#${hash}: that listing`);
      if (hash === 'space') ok(await page.locator('#space').evaluate(e => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }), 'in view');
      if (hash === 'premium') eq(await page.locator('.lp-look-btn[data-view="premium"]').getAttribute('aria-pressed'), 'true');
      await page.goto('about:blank');
    }
    page = await t.open(`/managers/?l=${encodeURIComponent(ckey)}#dates`); await up(page); eq(await name(), await page.locator(`.adm-side .lp-pick-btn[data-listing="${ckey}"]`).evaluate(e => e.firstChild.nodeValue), 'the camp, by its link');
    await page.evaluate(() => { location.hash = '#numbers'; }); await page.waitForFunction(() => document.querySelector('.lf-sec[data-item="numbers"]').offsetParent !== null);
    // the other listing: "What now?" first, its own menu, and the address no longer names the first
    const nav = phone ? '.adm-menu nav' : '.adm-side'; if (phone) await page.locator('.adm-menu > summary').click();
    await page.locator(`${nav} .lp-pick-btn[data-listing="${key}"]`).click(); eq(await name(), p.name); deepEq(await open(page), ['now']); eq(new URL(page.url()).search + new URL(page.url()).hash, '');
    page = await t.open('/managers/'); await up(page); eq(await name(), p.name, 'the last one opened is kept');
    const at = sel => page.evaluate(s => !!document.activeElement && document.activeElement.matches(s) && document.activeElement.offsetParent !== null, sel), now = async id => { await page.locator('.adm-brand').click(); await page.locator(`[data-now="${id}"] button`).click(); };
    const list = await page.locator('#now [data-now]').evaluateAll(l => l.map(x => x.getAttribute('data-now'))); deepEq(list.slice(0, 2), ['asks', 'event']);
    await now('asks'); ok(await at('#asking .claim-req li .actions button'), 'the first answer'); deepEq(await open(page), ['asking']);
    await now('event'); await page.locator('#events form.ev-form').waitFor(); ok(await page.evaluate(() => !!document.activeElement.closest('#events form.ev-form')), 'the event form'); deepEq(await open(page), ['events']);
    if (list.includes('date')) { await now('date'); ok(await at('#dates form.more-dates input[type="date"]'), 'the sign-up date'); deepEq(await open(page), ['dates']); }
    const st = await steps(page); for (const x of ['now_asks', 'now_event', 'tab_over', 'tab_events']) ok(st.includes(x), x + ' counted');
    // "We pick up there now": the listing's own pickup schools, with the cursor in them
    await openPart(page, 'asking'); await page.locator('#asking button', { hasText: 'We pick up there now' }).click(); deepEq(await open(page), ['dates']); ok(await at('select[id^="lf-pick-"]'), 'the pickup schools');
    eq(t.errors.length, 0, t.errors.join(' | ')); await t.close();
  }
});

test('“See how it looks” opens “How families see you” on With premium; Hide takes the spots and that choice, leaves the item, and “See what premium adds” is under Billing and your claim; a premium listing has its real one', async (ctx) => {
  const { site } = ctx, b = await ctx.browser();
  const p = freshProgram(site), m = await manager(ctx, 'lfspot', ['p:' + p.id]);
  let t = await plainFrame(b, site, { sid: m.sid, width: 1280 }), page = await t.open('/managers/'); await up(page);
  const from = await page.locator('#claims').getAttribute('data-pm-from');
  eq(await page.locator('#now .lp-spot').count(), 0); excludes(await page.locator('body').innerText(), `$${from} a month`, 'no price until With premium');
  await openPart(page, 'photos'); await page.locator('#photos .lp-spot-see').click();
  await page.locator('.lp-look-btn[data-view="premium"][aria-pressed="true"]').waitFor(); deepEq(await open(page), ['look']);
  ok(await page.locator('.lp-look-btn[data-view="premium"]').evaluate(e => e === document.activeElement), 'the cursor on its choice');
  includes(await page.locator('#look').innerText(), `$${from} a month`); includes(await page.locator('#look').innerText(), 'Your place in every list stays the same either way.'); ok((await steps(page)).includes('spot_photos'));
  await page.goBack(); await page.waitForFunction(() => location.hash === '#photos'); deepEq(await open(page), ['photos'], 'Back to the part the spot is in');
  await openPart(page, 'look'); await page.getByRole('button', { name: 'Hide the premium extras on this page' }).click();
  await page.locator('#claims .g-status.good', { hasText: 'under Billing and your claim' }).waitFor();
  deepEq(await open(page), ['look'], 'the item stays'); ok(await page.locator('#look .lp-card').isVisible()); eq(await page.locator('.lp-spot, .lp-look-pick, .lp-look-buy').count(), 0);
  await openPart(page, 'foot'); await page.getByRole('button', { name: 'See what premium adds' }).click();
  await page.locator('.lp-look-btn[data-view="premium"][aria-pressed="true"]').waitFor(); deepEq(await open(page), ['look']);
  eq(t.errors.length, 0, t.errors.join(' | ')); await t.close();
  const pp = freshProgram(site), mp = await manager(ctx, 'lfspotp', ['p:' + pp.id]); await premiumOn(site, 'p:' + pp.id);
  t = await plainFrame(b, site, { sid: mp.sid, width: 1280 }); page = await t.open('/managers/'); await up(page);
  await openPart(page, 'look'); eq(await page.locator('.lp-spot, .lp-look-pick').count(), 0); includes(flat(await page.locator('#look').innerText()), 'with premium on');
  await openPart(page, 'photos'); ok(await page.locator('#photos .claim-premium').first().isVisible(), 'its real tools');
  eq(t.errors.length, 0, t.errors.join(' | ')); await t.close();
});

test('every tool the one column has is in the frame, for a program, a premium one, a free program’s and a camp’s; switched off, the column, and the tabs', async (ctx) => {
  const { site } = ctx, b = await ctx.browser(), cases = [];
  const p = freshProgram(site); cases.push(['a program', p, 'p:' + p.id]);
  const pp = freshProgram(site, false, x => x.id !== p.id); cases.push(['a premium program', pp, 'p:' + pp.id]);
  const pf = freshProgram(site, true); if (pf) cases.push(['a free program', pf, 'p:' + pf.id]);
  const c = freshCamp(site); cases.push(['a camp', c, 'c:' + c.id]);
  for (const [what, x, key] of cases) {
    const m = await manager(ctx, 'lfinv' + x.id.slice(0, 8), [key]);
    if (what === 'a premium program') await premiumOn(site, key);
    if (key[0] === 'p') await askFor(ctx, x);
    const col = await column(b, site, { sid: m.sid, width: 1280 }), p0 = await col.open('/managers/'); await p0.locator('#claims .claim.lp #now').waitFor();
    eq(await p0.locator('.adm-top, .lf-sec').count(), 0, what + ', off: no frame'); ok(await p0.locator('header.sitebar').isVisible() && await p0.locator('.lp-side #look').isVisible(), what + ', off: the site’s menu, and the preview beside the parts');
    const before = await inventory(p0), parts = await p0.locator('.lp-part').evaluateAll(l => l.map(e => e.id).sort()); await col.close();
    const on = await plainFrame(b, site, { sid: m.sid, width: 1280 }), p1 = await on.open('/managers/'); await up(p1);
    deepEq(await inventory(p1), before, what + ': the same tools'); deepEq(await p1.locator('.lp-part').evaluateAll(l => l.map(e => e.id).sort()), parts, what + ': the same parts');
    // each of them can be got to: every part's item opens it
    for (const id of parts) { await openPart(p1, id); ok(await p1.locator('#' + id).isVisible(), `${what}: ${id}`); }
    if (key[0] === 'c') ok(!parts.includes('asking'), 'a camp has no Families asking');
    eq(on.errors.length + col.errors.length, 0, what + ': ' + on.errors.concat(col.errors).join(' | ')); await on.close();
    if (what === 'a program') {
      const off = await plainFrame(b, site, { sid: m.sid, width: 1280 }); await lpOff(off); const p2 = await off.open('/managers/');
      await p2.locator('#claims .tabs-bar').waitFor(); eq(await p2.locator('.adm-top').count(), 0, '“The managers page opens on the listing” off: the tabs, and no frame'); ok(await p2.locator('header.sitebar').isVisible());
      eq(off.errors.length, 0, off.errors.join(' | ')); await off.close();
    }
  }
});

test('Billing and your claim: claiming another and how claiming works open there and nowhere else; giving up the last claim, and Sign out, bring the public page back with its own menu; signing in on a new device ends in the frame', async (ctx) => {
  const { site } = ctx, b = await ctx.browser();
  const p = freshProgram(site), m = await manager(ctx, 'lffoot', ['p:' + p.id]);
  let t = await plainFrame(b, site, { sid: m.sid, width: 1280 }), page = await t.open('/managers/'); await up(page);
  await openPart(page, 'foot');
  eq(await page.locator('#why').isVisible(), false); await page.getByRole('button', { name: 'How claiming works' }).click(); await page.locator('#why').waitFor(); deepEq(await open(page), ['foot']);
  await page.getByRole('button', { name: 'Claim another listing' }).click(); ok(await page.locator('#claim-find').isVisible() && await page.locator('#claim-find').evaluate(e => e === document.activeElement), 'the search, with the cursor in it');
  await page.locator('.adm-side a[data-item="numbers"]').click(); eq(await page.locator('#why').isVisible(), false, 'only there'); eq(await page.locator('#claim-search').isVisible(), false);
  // give the claim up
  await openPart(page, 'foot'); const drop = page.getByRole('button', { name: 'Give up this claim' }); await drop.click(); await page.getByRole('button', { name: 'Tap again to give it up' }).click();
  await page.locator('header.sitebar').waitFor(); eq(await page.locator('.adm-top, .adm-side').count(), 0); includes(await page.locator('#claims').innerText(), 'You no longer hold');
  ok(await page.locator('footer.foot').isVisible() && await page.locator('.hero h1').isVisible(), 'the band and the footer are back'); includes(flat(await page.locator('header.sitebar nav a.nav-cta.when-in').innerText()), 'Claim your listing');
  eq(t.errors.length, 0, t.errors.join(' | ')); await t.close();
  // Sign out, from the bar
  const p2 = freshProgram(site), m2 = await manager(ctx, 'lfout', ['p:' + p2.id]); t = await plainFrame(b, site, { sid: m2.sid, mobile: true }); page = await t.open('/managers/#dates'); await up(page);
  await page.locator('.adm-acct button', { hasText: 'Sign out' }).click(); await page.locator('header.sitebar').waitFor();
  eq(await page.locator('.adm-top').count(), 0); ok(await page.locator('#claim-search').isVisible(), 'the public search'); ok(await page.locator('a', { hasText: 'Create a free account' }).count() > 0); eq(new URL(page.url()).hash, '');
  deepEq(await page.locator('body > header, body > main, body > footer, body > .pagehead, body > .topstrip').evaluateAll(l => l.map(e => e.tagName + (e.classList.contains('pagehead') ? '.pagehead' : e.classList.contains('topstrip') ? '.topstrip' : ''))), ['DIV.topstrip', 'HEADER', 'DIV.pagehead', 'MAIN', 'FOOTER'], 'each back in its place');
  eq(t.errors.length, 0, t.errors.join(' | ')); await t.close();
  // A device that has never seen this account: public until the site answers, then the frame, with no reload.
  t = await plainFrame(b, site, { sid: m2.sid, width: 1280 }); page = t.page; let seen = false; await t.ctx.route(/action=me\b/, async r => { seen = await page.locator('header.sitebar').isVisible(); await r.continue(); });
  const s3 = site.seed(m2.email, 'Pat', 'Lee', 'managers'); await t.ctx.addCookies([{ name: 'pas_s', value: s3.sid, domain: '127.0.0.1', path: '/' }]);
  await t.open('/managers/'); await up(page); ok(seen, 'the public page first'); eq(await page.locator(PUBLIC).count(), 0);
  eq(t.errors.length, 0, t.errors.join(' | ')); await t.close();
});
