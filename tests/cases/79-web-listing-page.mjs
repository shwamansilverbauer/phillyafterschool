// The managers page opening on the listing (step M3), in a browser, with the switch on as the tests' copy has it and off
// for one browser (lpOff() in tests/lib/managers.mjs): the menu's button for a manager who hasn't paid, a premium one,
// one with no listing yet, one with several, one who is also a parent, and a parent, on a phone and on a computer;
// "What now?" in the server's order with its buttons putting the cursor in the field, the space question as its last
// row, when the answer ran out, and "You're all set"; every tool the tabs have found on the listing's page, for a
// program, a premium one, a free program's and a camp's; a link to each part, two listings, the last one opened kept;
// and with the switch off the tabs, the account strip and the menu as they were. Real listings given by hand to made-up
// accounts, in the test database only.
import { test, ok, eq, deepEq, includes, excludes, matches, person, someone } from '../lib/harness.mjs';
import { programs, camps, schools } from '../lib/data.mjs';
import { openPart, lpOff } from '../lib/managers.mjs';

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
const askFor = async (ctx, p) => { const sid = schools().map(s => s.id).find(id => !(p.schools || {})[id]); await person(ctx, 'Ana', 'Ask', 'lpwa' + p.id.slice(0, 6)).okay('POST', 'request_add', { kind: 'pickup', listing: 'p:' + p.id, school: sid }); };
const steps = page => page.evaluate(() => (window.dataLayer || []).filter(x => x && x.event === 'pas_claim').map(x => x.step));

test('the menu’s button: “Your listing” for a manager who hasn’t paid and one who has, “Claim your listing” before one, “Your listings” for several, beside Parent Portal for a parent too, and nothing new for a parent; in the bar beside Menu on a phone', async (ctx) => {
  const { site } = ctx;
  const who = {};
  const mk = async (name, keys, extra) => { const email = someone('lpm' + name); const s = site.seed(email, 'Pat', 'Lee', 'managers'); for (const k of keys) await grant(site, email, k); if (extra) await extra(ctx.api().as(email, 'Pat', 'Lee')); who[name] = s; };
  const pFree = freshProgram(site); await mk('free', ['p:' + pFree.id]);
  const pPrem = freshProgram(site); await mk('prem', ['p:' + pPrem.id]); await premiumOn(site, 'p:' + pPrem.id);
  await mk('none', []);
  const pB = freshProgram(site); const cS = freshCamp(site); await mk('several', ['p:' + pB.id, 'c:' + cS.id]);
  const pBoth = freshProgram(site); await mk('both', ['p:' + pBoth.id], a => a.okay('POST', 'week_save', { week: { name: 'Sam', now: { mon: [], tue: [], wed: [], thu: [], fri: [] }, next: { mon: [], tue: [], wed: [], thu: [], fri: [] } } }));
  who.parent = site.seed(someone('lpmparent'), 'Rae', 'Cho');
  const WORDS = { free: 'Your listing', prem: 'Your listing', none: 'Claim your listing', several: 'Your listings', both: 'Your listing' };
  const b = await ctx.browser();
  for (const phone of [false, true]) {
    for (const name of ['free', 'prem', 'none', 'several', 'both', 'parent']) {
      const t = await b.context(site, { sid: who[name].sid, ...(phone ? { mobile: true } : { width: 1280 }) });
      const page = await t.open('/account/');   // the account pages ask the server who this is, and the device keeps it
      if (name !== 'parent') await page.waitForFunction(() => !!document.querySelector('.nav-mgr-lp, .nav-cta-mgr'), null, { timeout: 8000 });
      await t.open('/about/');   // a page that asks nobody: the menu from what the device kept
      const nav = page.locator('header.sitebar nav'), cta = nav.locator('a.nav-cta.when-in'), bar = page.locator('header.sitebar .nav-lp-bar');
      eq(await page.getByText('Go premium', { exact: true }).count(), 0, name + ': no “Go premium”');
      ok(await page.evaluate(() => { const b = document.querySelector('.sitebar .bar'); return b.scrollWidth <= b.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth; }), name + ': the bar is on one line and nothing is wider than the screen');
      if (name === 'parent') {
        matches(flat(await cta.innerText()), /^Parent Portal/); eq(await nav.locator('a.nav-mgr').count(), 0); eq(await bar.count(), 0, 'nothing in the bar');
      } else if (!phone) {
        eq(await bar.isVisible(), false, 'the bar’s button is for a phone');
        if (name === 'both') {
          const mine = nav.locator('a.nav-mgr-lp');
          eq(flat(await mine.innerText()), WORDS[name]); ok(await mine.isVisible());
          matches(flat(await cta.innerText()), /^Parent Portal/, 'Parent Portal beside it'); ok(await cta.isVisible()); includes(await cta.getAttribute('class'), 'nav-cta-pp');
        } else {
          eq(flat(await cta.innerText()), WORDS[name]); matches(await cta.getAttribute('href'), /managers\/(index\.html)?$/); includes(await cta.getAttribute('class'), 'nav-cta-mgr');
          eq(await nav.locator('a.nav-kc').isVisible(), false, 'no Kids’ Playground for a manager with no family');
        }
      } else {
        ok(await bar.isVisible(), name + ': in the bar'); eq(flat(await bar.innerText()), WORDS[name]); matches(await bar.getAttribute('href'), /managers\/(index\.html)?$/);
        ok(await page.locator('header.sitebar .menu-btn').isVisible(), 'beside Menu');
        if (name === 'none') {   // the longest of the words, on a smaller phone too
          await page.setViewportSize({ width: 360, height: 740 });
          ok(await page.evaluate(() => { const b = document.querySelector('.sitebar .bar'); return b.scrollWidth <= b.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth; }), 'one line at 360 wide');
          await page.setViewportSize({ width: 390, height: 844 });
        }
        await page.locator('header.sitebar .menu-btn').click();
        if (name === 'both') { ok(await cta.isVisible(), 'Parent Portal at the top of the opened menu'); matches(flat(await cta.innerText()), /^Parent Portal/); eq(await nav.locator('a.nav-mgr-lp').isVisible(), false, 'not twice'); }
        else eq(await cta.isVisible(), false, 'not twice');
      }
      // On the managers page itself the button says so.
      if (name !== 'parent' && name !== 'none') {
        await t.open('/managers/');
        await page.locator(phone ? 'header.sitebar .nav-lp-bar[aria-current="page"]' : 'header.sitebar nav a[aria-current="page"]', { hasText: WORDS[name] }).first().waitFor();
      }
      eq(t.errors.length, 0, name + ': ' + t.errors.join(' | '));
      await t.close();
    }
  }
});

test('“What now?”: up to three things in the server’s order, each button putting the cursor in its field and counted; the space question as the last row, saying when its answer ran out; “You’re all set” when nothing waits', async (ctx) => {
  const { site } = ctx;
  const p = freshProgram(site, false, x => !((x.register || {}).dates || []).length), key = 'p:' + p.id, email = someone('lpnow');   // no sign-up date posted
  const s = site.seed(email, 'Pat', 'Lee', 'managers'); await grant(site, email, key);
  const m = ctx.api().as(email, 'Pat', 'Lee');
  const next = (await m.okay('GET', 'claims')).claims.find(c => c.listing === key).next;
  const want = next.filter(id => ['asks', 'event', 'date', 'review'].includes(id)).slice(0, 3);
  const b = await ctx.browser(), t = await b.context(site, { sid: s.sid });
  try {
    const page = await t.open('/managers/');
    await page.locator('#now').waitFor();
    includes(flat(await page.locator('.hero h1').innerText()).toLowerCase(), p.name.toLowerCase(), 'the listing’s name is the heading');
    includes(flat(await page.locator('.hero .lede').innerText()), 'Claimed by you. See your public page');
    deepEq(await page.locator('#now [data-now]').evaluateAll(l => l.map(x => x.getAttribute('data-now'))), want, 'the server’s order: ' + next.join(', '));
    eq(want[0], 'event', 'nothing coming up: post an event first');
    // the space question: the last row, not one of the three
    const rows = await page.locator('#now > *').evaluateAll(l => l.map(x => x.id || x.className));
    eq(rows[rows.length - 1], 'space'); includes(flat(await page.locator('#space').innerText()), 'Is there space right now?');
    eq(await page.locator('#now [data-now="space"], #now [data-now="update"]').count(), 0);
    // each button: the exact field, with the cursor in it, and its count
    await page.locator('[data-now="date"] button').click();
    ok(await page.evaluate(() => !!document.activeElement && document.activeElement.matches('#dates form.more-dates input[type="date"]')), 'the sign-up date field');
    await page.locator('[data-now="review"] button').click();
    ok(await page.evaluate(() => !!document.activeElement && document.activeElement.matches('#share input.rv-link')), 'the review link');
    await page.locator('[data-now="event"] button').click();
    await page.locator('#events form.ev-form').waitFor();
    ok(await page.evaluate(() => !!document.activeElement && !!document.activeElement.closest('#events form.ev-form')), 'the event form, open');
    const st = await steps(page);
    for (const x of ['now_date', 'now_review', 'now_event', 'tab_update', 'tab_word', 'tab_events']) ok(st.includes(x), x + ' counted');
    excludes(JSON.stringify(await page.evaluate(() => window.dataLayer.filter(x => x && x.event === 'pas_claim'))), p.id, 'nothing about which listing');
    // A family asks: the asks come first, and the button lands on the first answer.
    await askFor(ctx, p);
    await page.reload({ waitUntil: 'networkidle' }); await page.locator('#now').waitFor();
    eq(await page.locator('#now [data-now]').first().getAttribute('data-now'), 'asks');
    includes(flat(await page.locator('[data-now="asks"]').innerText()), '1 family asked about pickup from');
    await page.locator('[data-now="asks"] button').click();
    ok(await page.evaluate(() => !!document.activeElement && document.activeElement.matches('#asking .claim-req li .actions button')), 'the first answer');
    eq(await page.locator('#now [data-now]').count(), 3, 'three at most');
    // Space answered, then run out: the row says so.
    await page.locator('#space button', { hasText: 'Spots open' }).click();
    await page.locator('#space button[aria-pressed="true"]', { hasText: 'Spots open' }).waitFor();
    site.spaceAge(key, 33);
    await page.reload({ waitUntil: 'networkidle' }); await page.locator('#space').waitFor();
    includes(flat(await page.locator('#space').innerText()), 'Your last answer ran out on');
    eq(t.errors.length, 0, t.errors.join(' | '));
  } finally { await t.close(); }
  // A camp with its space answered and events off for this browser: nothing waits.
  const c = freshCamp(site), ckey = 'c:' + c.id, cemail = someone('lpallset');
  const cs = site.seed(cemail, 'Sam', 'Reed', 'managers'); await grant(site, cemail, ckey);
  await ctx.api().as(cemail, 'Sam', 'Reed').okay('POST', 'space_set', { listing: ckey, state: 'waitlist' });
  const t2 = await b.context(site, { sid: cs.sid });
  try {
    await t2.ctx.setExtraHTTPHeaders({ 'X-PAS-Test-Events': 'off' });
    const page = await t2.open('/managers/');
    await page.locator('#now').waitFor();
    eq(flat(await page.locator('#now .lp-now-all').innerText()), 'You’re all set. Nothing needs you right now.');
    eq(await page.locator('#now [data-now]').count(), 0);
    ok(await page.locator('#space').isVisible(), 'the space question is still there');
    eq(t2.errors.length, 0, t2.errors.join(' | '));
  } finally { await t2.close(); }
});

// What a listing's tabs hold, and the same on its page: nothing anyone could do before is gone. (The Premium tab's
// offer, .pm-tease with "See what premium adds" and a free program's "Turn premium on, at no charge", is shown inside the
// listing's page from step M4: test 81 has it.)
const TOOLS = ['.claim-stats', '.claim-req', '.claim-space:not(.claim-closure)', '.claim-closure', '.claim-ask:not(.claim-badge)', '.claim-badge', 'form.claim-fields', 'form.more-weekend', 'form.more-dates', 'form.more-link', 'form.more-next', 'form.more-camp', 'form.claim-edit', '.claim-edits', '.ev-count', '.claim-premium', '.claim-billing', 'form.claim-photo', '#claim-mail', 'button.btn[aria-label^="Cancel"]'];
const BUTTONS = ['Give up this claim', 'Claim another listing', 'How claiming works', 'Send the update', 'Post an event', 'Make the flyer'];
const inventory = page => page.evaluate(([tools, buttons]) => {
  const box = document.getElementById('claims'), out = {};
  tools.forEach(s => { out[s] = box.querySelectorAll(s).length; });
  buttons.forEach(w => { out['“' + w + '”'] = Array.from(box.querySelectorAll('button, a')).filter(x => x.textContent.trim() === w && !x.closest('#now')).length; });
  out.signedIn = /Signed in as/.test(box.textContent);
  return out;
}, [TOOLS, BUTTONS]);

test('every tool on the tabs is on the listing’s page, for a program, a premium one, a free program’s and a camp’s; the strip of account tabs goes; and switched off, the tabs, the strip and the menu as they were', async (ctx) => {
  const { site } = ctx;
  const b = await ctx.browser();
  const cases = [];
  const p = freshProgram(site); cases.push(['a program', p, 'p:' + p.id]);
  const pp = freshProgram(site); cases.push(['a premium program', pp, 'p:' + pp.id]);
  const pf = freshProgram(site, true); if (pf) cases.push(['a free program', pf, 'p:' + pf.id]);
  const c = freshCamp(site); cases.push(['a camp', c, 'c:' + c.id]);
  for (const [what, x, key] of cases) {
    const email = someone('lpinv' + x.id.slice(0, 8)); const s = site.seed(email, 'Pat', 'Lee', 'managers');
    await grant(site, email, key);
    if (what === 'a premium program') await premiumOn(site, key);
    if (key[0] === 'p') await askFor(ctx, x);   // so "Families asking" has something on both layouts
    const off = await b.context(site, { sid: s.sid }); await lpOff(off);
    const p0 = await off.open('/managers/'); await p0.locator('#claims .tabs-bar').waitFor();
    const before = await inventory(p0);
    ok(await p0.locator('#claims .acct-tabs').count() === 1, what + ', off: the strip of account tabs');
    eq(await p0.locator('#claims .lp-now').count(), 0, what + ', off: no “What now?”');
    await off.close();
    const on = await b.context(site, { sid: s.sid });
    const p1 = await on.open('/managers/'); await p1.locator('#claims .claim.lp #now').waitFor();
    const after = await inventory(p1);
    deepEq(after, before, what + ': the same tools');
    eq(await p1.locator('#claims .acct-tabs, #claims .tabs-bar').count(), 0, what + ': no tabs and no strip');
    eq(await p1.locator('.hero a', { hasText: 'See your public page' }).getAttribute('href').then(h => /(programs|summer-camps)\//.test(h)), true);
    // the parts in their order, and a camp with no "Families asking" or "When schools close"
    const parts = await p1.locator('#claims .lp-part').evaluateAll(l => l.map(e => e.id));
    const ORDER = ['asking', 'events', 'photos', 'dates', 'numbers', 'share'];
    deepEq(parts, ORDER.filter(id => parts.includes(id)), what + ': parts in order');
    if (key[0] === 'c') { ok(!parts.includes('asking')); eq(await p1.locator('.claim-closure').count(), 0); }
    else ok(parts.includes('asking') && parts.includes('dates') && parts.includes('numbers') && parts.includes('share'), what + ': ' + parts.join(', '));
    if (what === 'a premium program') ok(parts.includes('photos') && !parts.includes('premium'), 'premium: photos and words, no Premium part');
    includes(flat(await p1.locator('#foot').innerText()), 'Signed in as');
    eq(on.errors.length, 0, what + ': ' + on.errors.join(' | '));
    await on.close();
  }
});

test('a link to each part opens that listing and that part; with two listings their names are buttons, one with something waiting has a dot a screen reader hears, and the last one opened is kept; on a phone each part is a row that opens in place, counted as its tab was', async (ctx) => {
  const { site } = ctx;
  const p = freshProgram(site), key = 'p:' + p.id, c = freshCamp(site), ckey = 'c:' + c.id, email = someone('lplinks');
  const s = site.seed(email, 'Pat', 'Lee', 'managers'); await grant(site, email, key); await grant(site, email, ckey); await premiumOn(site, key);
  await askFor(ctx, p);
  const b = await ctx.browser();
  const t = await b.context(site, { sid: s.sid, mobile: true });
  try {
    for (const part of ['dates', 'events', 'asking', 'space', 'photos', 'numbers']) {
      const page = await t.open(`/managers/?l=${encodeURIComponent(key)}#${part}`);
      const box = page.locator('#' + part); await box.waitFor();
      includes(flat(await page.locator('.hero h1').innerText()).toLowerCase(), p.name.toLowerCase().slice(0, 12), part + ': that listing');
      const row = box.locator('.lp-row');
      if (await row.count()) eq(await row.getAttribute('aria-expanded'), 'true', part + ': open');
      ok(await box.evaluate(e => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }), part + ': in view');
    }
    // the camp, by its link, and its row closed until tapped; opening it is counted as its tab was
    let page = await t.open(`/managers/?l=${encodeURIComponent(ckey)}#now`);
    await page.locator('.hero h1').filter({ hasText: new RegExp(c.name.slice(0, 10), 'i') }).waitFor();
    eq(await page.locator(`.lp-pick-btn[data-listing="${ckey}"]`).getAttribute('aria-pressed'), 'true');
    const dates = page.locator('#dates .lp-row');
    eq(await dates.getAttribute('aria-expanded'), 'false');
    ok(!(await page.locator('#dates .lp-body').isVisible()), 'closed');
    includes(flat(await dates.innerText()), 'Days, hours and price');
    await dates.click(); ok(await page.locator('#dates form.more-camp').isVisible(), 'opens in place');
    ok((await steps(page)).includes('tab_update'), 'counted as the Update tab was');
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing wider than the phone');
    // the program has families waiting: its name has a dot, said in words too
    const progBtn = page.locator(`.lp-pick-btn[data-listing="${key}"]`);
    eq(await progBtn.locator('.lp-dot').count(), 1); includes(await progBtn.innerText(), 'something needs you');
    // the last one opened is kept on the device
    page = await t.open('/managers/'); await page.locator('#now').waitFor();
    eq(await page.locator(`.lp-pick-btn[data-listing="${ckey}"]`).getAttribute('aria-pressed'), 'true', 'the camp, opened last');
    await progBtn.click();
    includes(flat(await page.locator('.hero h1').innerText()).toLowerCase(), p.name.toLowerCase().slice(0, 12));
    page = await t.open('/managers/'); await page.locator('#now').waitFor();
    eq(await page.locator(`.lp-pick-btn[data-listing="${key}"]`).getAttribute('aria-pressed'), 'true');
    eq(t.errors.length, 0, t.errors.join(' | '));
  } finally { await t.close(); }
});

test('the account’s tab to the listing says “Your listing”: first for a manager with no kids or plans, last for a parent; switched off, “Listings” as before', async (ctx) => {
  const { site } = ctx;
  const p = freshProgram(site), email = someone('lptab'); const s = site.seed(email, 'Pat', 'Lee', 'managers'); await grant(site, email, 'p:' + p.id);
  const p2 = freshProgram(site), email2 = someone('lptab2'); const s2 = site.seed(email2, 'Rae', 'Cho', 'managers'); await grant(site, email2, 'p:' + p2.id);
  await ctx.api().as(email2, 'Rae', 'Cho').okay('POST', 'week_save', { week: { name: 'Sam', now: { mon: [], tue: [], wed: [], thu: [], fri: [] }, next: { mon: [], tue: [], wed: [], thu: [], fri: [] } } });
  const b = await ctx.browser();
  const tabs = async (sid, off) => {
    const t = await b.context(site, { sid }); if (off) await lpOff(t);
    const page = await t.open('/account/'); await page.waitForSelector('#account .acct-tabs');
    await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('#account .acct-tabs');   // the second time the device knows the role and the family
    const out = await page.locator('#account .acct-tabs a').evaluateAll(l => l.map(a => [a.getAttribute('data-tab-go'), a.textContent.trim()]));
    eq(t.errors.length, 0, t.errors.join(' | ')); await t.close();
    return out;
  };
  const mgr = await tabs(s.sid, false);
  deepEq(mgr[0], ['listings', 'Your listing'], 'first, for a manager with no kids or plans');
  const both = await tabs(s2.sid, false);
  deepEq(both[both.length - 1], ['listings', 'Your listing'], 'last, for a parent');
  const old = await tabs(s.sid, true);
  deepEq(old[old.length - 1], ['listings', 'Listings'], 'off: as before');
  const t = await b.context(site, { sid: s.sid }); await lpOff(t);
  const page = await t.open('/managers/'); await page.locator('#claims .acct-tabs').waitFor();
  matches(flat(await page.locator('header.sitebar nav a.nav-cta.when-in').innerText()), /^(Go premium|Your listings)$/, 'off: the menu as before');
  eq(await page.locator('header.sitebar .nav-lp-bar').count(), 0);
  await t.close();
});
