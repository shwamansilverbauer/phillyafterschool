// The share kit (step P9b) in a browser, on a phone and a computer: "Send to other parents at your school" opening the phone's share
// sheet with the words and the tagged link, saying nothing when it is closed, and copying both where there is no sheet;
// the question after a school is saved (once, in the box that saved it, gone when it is taken off again) and after a plan
// is finished (once Eddie has gone, never again after "No thanks"); the share page's messages copied as shown, its flyer
// drawn and saved, one and two to a sheet; "Know a program here? Tell us" arriving on the form with that school chosen
// and its note naming it; and the line for a program's families on the managers page. What is sent names a school and
// nothing about a parent or a child. Made-up accounts only.
import fs from 'node:fs';
import path from 'node:path';
import { test, ok, eq, deepEq, includes, excludes, matches, someone, sleep, ROOT } from '../lib/harness.mjs';
import { programs, camps, config, uncoveredSchool } from '../lib/data.mjs';
import { openPart } from '../lib/managers.mjs';

const SHOTS = process.env.PAS_SHOTS || '';
const shot = async (page, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: false }); } };
const flat = s => s.replace(/\s+/g, ' ').trim(), SITE = config().siteUrl;
const LINK = `${SITE}/nebinger/?utm_source=group&utm_campaign=nebinger`, CHAT = 'Anyone else sorting out after-school for Nebinger? This page has the programs in one place, with hours and costs. It’s free.';
// The link beside the button, wherever the button is: where it goes, from the page it is on.
const more = async (box, id) => { const a = box.getByRole('link', { name: 'or get materials to share' }); eq(await a.count(), 1, 'one link'); ok((await a.evaluate(x => x.href)).endsWith(`/${id}/share/`), 'to that school’s share page'); return a; };
const fits = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
// The phone's share sheet stood in: what it was given, and how the parent leaves it (sheet: 'sent', 'closed' or 'none').
const phone = (t, sheet = 'sent') => t.ctx.addInitScript(how => {
  window.__sent = []; window.__copied = [];
  Object.defineProperty(navigator, 'share', { configurable: true, value: how === 'none' ? undefined : d => { window.__sent.push(d); return how === 'closed' ? Promise.reject(new DOMException('closed', 'AbortError')) : Promise.resolve(); } });
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: x => { window.__copied.push(x); return Promise.resolve(); } } });
}, sheet);
const sent = page => page.evaluate(() => window.__sent), copied = page => page.evaluate(() => window.__copied);
const heard = page => page.evaluate(() => (window.dataLayer || []).filter(x => x && x.event === 'pas_share').map(x => x.method + ' ' + x.place + ' ' + Object.keys(x).filter(k => k !== 'gtm.uniqueEventId').length));

test('“Send to other parents at your school” on a school’s page, with the way to the share page beside it: the share sheet gets the words and the tagged link; closing it says nothing; with no sheet both are copied', async ({ site, browser }) => {
  const b = await browser();
  let t = await b.context(site, { mobile: true });
  try {
    await phone(t); const page = await t.open('/nebinger/'), btn = page.locator('.kit-ask [data-kit-send]');
    await btn.click(); deepEq(await sent(page), [{ text: CHAT, url: LINK }]); await page.getByText('Sent. Thank you for passing it on.').waitFor();
    deepEq(await heard(page), ['sheet school 3'], 'how and where, never the school'); eq(await btn.innerText(), 'Send to other parents at your school'); await more(page.locator('.kit-ask'), 'nebinger'); ok(await fits(page)); eq(t.errors.length, 0, t.errors.join(' | '));
    await btn.scrollIntoViewIfNeeded(); await shot(page, 'kit-school-phone');
  } finally { await t.close(); }
  t = await b.context(site, { mobile: true });
  try { await phone(t, 'closed'); const page = await t.open('/nebinger/'); await page.locator('.kit-ask [data-kit-send]').click(); await sleep(150); eq(await page.locator('.kit-ask [data-kit-say]').textContent(), ''); deepEq(await copied(page), []); deepEq(await heard(page), []); } finally { await t.close(); }
  t = await b.context(site);
  try { await phone(t, 'none'); const page = await t.open('/nebinger/'); await page.locator('.kit-ask [data-kit-send]').click(); await page.getByText('Copied. Paste it into a message to other parents.').waitFor(); deepEq(await copied(page), [CHAT + ' ' + LINK]); deepEq(await heard(page), ['copy school 3']); } finally { await t.close(); }
});

test('right after a school is saved, one question in the box that saved it: on its page, on the after-school list and in the week builder; gone when the school is taken off, and not there on the next visit', async (ctx) => {
  const { site } = ctx, b = await ctx.browser(), me = site.seed(someone('kit'), 'Pat', 'Lee'), t = await b.context(site, { mobile: true, sid: me.sid });
  try {
    await phone(t); let page = await t.open('/nebinger/'); const q = page.locator('.kit-after'), save = page.locator('[data-my-school]');
    eq(await q.count(), 0, 'not before'); await save.click(); eq(await q.count(), 1); includes(flat(await page.locator('[data-mine]').innerText()), 'Know another Nebinger parent?'); await shot(page, 'kit-saved-phone');
    await more(q, 'nebinger'); await q.getByRole('button').click(); eq((await sent(page))[0].url, LINK); deepEq(await heard(page), ['sheet saved 3']);
    await save.click(); eq(await q.count(), 0, 'taken off again'); await save.click(); eq(await q.count(), 1);
    page = await t.open('/nebinger/'); eq(await q.count(), 0, 'only when it has just been saved');
    for (const [rel, pick] of [['/programs/', '.focus[data-focus="school"] .focus-pick'], ['/board/', '#board-focus .focus-pick']]) {
      page = await t.open('/about/'); await page.evaluate(() => localStorage.removeItem('pas-my-school'));
      page = await t.open(rel); await page.selectOption(pick, 'meredith'); await q.waitFor(); includes(flat(await q.innerText()), 'Know another Meredith parent?', rel); ok(await q.isVisible(), rel); ok(await fits(page), rel); await more(q, 'meredith');
      await q.getByRole('button').click(); eq((await sent(page)).at(-1).url, `${SITE}/meredith/?utm_source=group&utm_campaign=meredith`, rel);
    }
    eq(t.errors.length, 0, t.errors.join(' | '));
  } finally { await t.close(); }
});

test('after a plan is finished: once Eddie has gone, a small card with the family’s school, saying nothing about the plan or the child; “No thanks” is for good; with no school saved, nothing', async (ctx) => {
  const { site } = ctx, b = await ctx.browser(), me = site.seed(someone('kit'), 'Pat', 'Lee'), t = await b.context(site, { mobile: true, sid: me.sid });
  const card = t.page.locator('#kit-plan'), eddie = t.page.locator('.cheer');
  // One program that runs all week, picked on the week builder and put on every day that is still empty, as a parent
  // would; the next times Friday is taken off and put back, which finishes the week again.
  const p = programs().find(x => x.schools?.nebinger && Object.keys(x.schools).length === 1 && !x.clubs && !x.notPosted && (!x.days || x.days.length === 5));
  const finish = async () => {
    const page = await t.open('/board/'), day = d => page.locator(`#add-panel [data-day="${d}"]`); await page.waitForSelector('#add-search');
    if (await page.locator('#board-name').isVisible() && !await page.inputValue('#board-name')) { await page.fill('#board-name', 'Zoe'); await page.dispatchEvent('#board-name', 'change'); }
    await page.fill('#add-search', p.name); await page.locator('#add-list li[role="option"] button').first().click(); await page.waitForSelector('#add-panel:not([hidden])');
    if (await day('fri').getAttribute('aria-pressed') === 'true') await day('fri').click();
    for (const d of ['mon', 'tue', 'wed', 'thu', 'fri']) if (await day(d).getAttribute('aria-pressed') !== 'true') await day(d).click();
    return page;
  };
  // With reduced motion asked for he stands still with a Close button, so nobody waits for the tour.
  const wave = async () => { await eddie.waitFor(); await eddie.getByRole('button', { name: 'Close' }).click(); };
  try {
    await phone(t); await t.page.emulateMedia({ reducedMotion: 'reduce' }); let page = await finish(); await wave(); await sleep(900); eq(await card.count(), 0, 'no school saved: nothing to ask');
    await page.evaluate(() => localStorage.setItem('pas-my-school', JSON.stringify({ id: 'nebinger', name: 'Nebinger' })));
    page = await finish(); await eddie.waitFor(); await sleep(500); eq(await card.count(), 0, 'not while he is on the screen'); await wave(); await card.waitFor(); eq(await eddie.count(), 0);
    const words = flat(await card.innerText()); includes(words, 'Know another Nebinger parent'); includes(words, 'Only the page is sent, nothing from your plan.'); excludes(words, 'Zoe'); ok(await fits(page)); await shot(page, 'kit-planned-phone');
    await card.getByRole('button', { name: 'Send to other parents at your school' }).click(); const [s] = await sent(page); deepEq(s, { text: CHAT, url: LINK }); excludes(JSON.stringify(s), 'Zoe'); deepEq(await heard(page), ['sheet planned 3']);
    await page.evaluate(() => localStorage.removeItem('pas-kit'));
    page = await finish(); await wave(); await card.waitFor(); await card.getByRole('button', { name: 'No thanks' }).click(); eq(await card.count(), 0);
    // Opening the share page from the card is an answer too: it arrives there, and the card isn't shown again.
    await page.evaluate(() => localStorage.removeItem('pas-kit')); page = await finish(); await wave(); await card.waitFor(); await (await more(card, 'nebinger')).click(); await page.waitForURL(/\/nebinger\/share\/$/); await page.locator('.kit-flyer canvas').waitFor();
    eq(await page.evaluate(() => localStorage.getItem('pas-kit')), 'off');
    page = await finish(); await wave(); await sleep(900); eq(await card.count(), 0, 'never again on this device');
    eq(t.errors.length, 0, t.errors.join(' | '));
  } finally { await t.close(); }
});

for (const mobile of [true, false]) test(`a school’s share page on a ${mobile ? 'phone' : 'computer'}: each message copied as it is shown, the flyer drawn with the school’s own link and saved, one and two to a sheet`, async ({ site, browser }) => {
  const b = await browser(), t = await b.context(site, { mobile });
  try {
    await t.ctx.addInitScript(() => { let real; Object.defineProperty(window, 'pasQR', { configurable: true, get: () => real && (x => { window.__code = x; return real(x); }), set: f => { real = f; } }); });
    await phone(t, mobile ? 'sent' : 'none'); const page = await t.open('/nebinger/share/'), pic = page.locator('.kit-flyer canvas');
    await pic.waitFor(); ok(await fits(page)); await shot(page, `kit-page-${mobile ? 'phone' : 'computer'}`);
    for (const id of ['chat', 'facebook', 'newsletter']) {
      const card = page.locator('#' + id); await card.getByRole('button', { name: 'Copy it' }).click(); await card.getByText('Copied. Paste it where you want it.').waitFor();
      eq((await copied(page)).at(-1), (await card.locator('[data-kit-msg] p').allInnerTexts()).map(flat).join('\n\n'), id);
    }
    const [chat, , news] = await copied(page); eq(chat, CHAT + '\n\n' + LINK); matches(news, /isn’t part of the school or the School District\.\n\n\S+\?utm_source=school&utm_campaign=nebinger$/);
    eq(await page.evaluate(() => window.__code), `${SITE}/nebinger/?utm_source=flyer&utm_medium=qr&utm_campaign=nebinger`);
    deepEq(await pic.evaluate(c => [c.width, c.height]), [1650, 2550], 'half a letter page at 300 dots an inch'); includes(await pic.getAttribute('aria-label'), 'opens Nebinger’s page');
    for (const [name, file, w] of [['Save one flyer', 'nebinger-flyer.png', 1650], ['Save a sheet of two', 'nebinger-flyers-two-to-a-sheet.png', 3300]]) {
      const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name }).click()]); eq(d.suggestedFilename(), file);
      const png = fs.readFileSync(await d.path()); deepEq([png.readUInt32BE(16), png.readUInt32BE(20)], [w, 2550], file);
    }
    eq(await page.locator('#picture').isVisible(), false, 'the link’s picture is drawn when the site publishes: a copy without it leaves the part out');
    await page.locator('.hero [data-kit-send]').click(); if (mobile) eq((await sent(page))[0].url, LINK); else eq((await copied(page)).at(-1), CHAT + ' ' + LINK);
    deepEq(await heard(page), ['copy_chat kit 3', 'copy_facebook kit 3', 'copy_newsletter kit 3', 'flyer kit 3', 'flyer_sheet kit 3', (mobile ? 'sheet' : 'copy') + ' kit 3']); eq(t.errors.length, 0, t.errors.join(' | '));
  } finally { await t.close(); }
});

test('“Know a program here? Tell us” opens the form on a program with that school chosen, and the note says which school', async ({ site, browser, standin }) => {
  const id = uncoveredSchool(), name = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/all-schools.json'), 'utf8')).schools.find(x => x.id === id).name;
  const b = await browser(), t = await b.context(site, { mobile: true });
  try {
    const page = await t.open(`/schools/${id}/`); await page.getByRole('link', { name: 'Tell us.' }).click(); await page.waitForSelector('#f-program');
    ok(await page.getByRole('radio', { name: 'A program that’s missing' }).isChecked()); eq(await page.inputValue('#f-school'), name); ok(await page.locator('#f-school option', { hasText: 'Another school' }).count(), 'the rest of the list is still there');
    await page.fill('#f-program', 'Maple Street Arts Club'); await page.fill('#f-website', 'https://maplestreetarts.org'); await page.fill('#f-details', 'Runs in the gym on Tuesdays.'); await page.fill('#f-name', 'Pat Lee'); await page.fill('#f-email', someone('kit'));
    standin.mail.clear(); await page.click('#suggest-form button[type=submit]'); await page.waitForURL(/suggest\/thanks\//);
    const m = await standin.mail.waitFor(config().contactEmail, /Maple Street Arts Club/); includes(m.TextBody, 'Type: A program that’s missing\n'); includes(m.TextBody, `School: ${name}\n`); eq(t.errors.length, 0, t.errors.join(' | '));
  } finally { await t.close(); }
});

test('the line for a program’s families under “Spread the word”: ready to copy with the listing’s own link, for a program and for a camp on its program’s page, saying so when no sign-up date is on the listing', async (ctx) => {
  const { site } = ctx, taken = new Set(site.sql('SELECT listing FROM claims').map(r => r.listing)), dated = x => (x.register?.dates || []).some(d => d.date >= '2026-11-09');
  const free = x => !x.clubs && !x.scope && x.price === 'paid' && !taken.has('p:' + x.id), p = programs().find(x => free(x) && !dated(x)), c = camps().camps.find(x => x.program && !taken.has('c:' + x.id));
  const email = someone('kit'), me = site.seed(email, 'Pat', 'Lee', 'managers'), cookie = site.adminCookie(), csrf = /name="csrf" value="([0-9a-f]{64})"/.exec(await (await fetch(`${site.base}/edit/claims/`, { headers: { Cookie: cookie } })).text())[1];
  for (const listing of ['p:' + p.id, 'c:' + c.id]) await fetch(`${site.base}/edit/claims/`, { method: 'POST', redirect: 'manual', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf, do: 'claim_grant', email, listing }).toString() });
  const b = await ctx.browser(), t = await b.context(site, { sid: me.sid, mobile: true });
  try {
    await phone(t); const page = await t.open('/managers/?l=p:' + p.id);
    for (const [name, at, none] of [[p.name, `programs/${p.id}/?utm_source=provider`, true], [c.name, `programs/${c.program}/?utm_source=provider#summer`, false]]) {
      const part = await openPart(page, 'share', name), box = part.locator('.claim-kit'); await box.waitFor();
      const want = `Our sign-up dates and reminders are on our Philly After School page: ${site.base}/${at}`; eq(await box.locator('textarea').inputValue(), want, name);
      eq(await box.locator('.claim-kit-date').count(), none ? 1 : 0, name); await box.getByRole('button', { name: 'Copy the line' }).click(); await box.getByText('Copied. Paste it into an email or a newsletter to your families.').waitFor(); eq((await copied(page)).at(-1), want); ok(await fits(page));
      await shot(page, 'kit-line-' + (none ? 'program' : 'camp'));
    }
    eq((await page.evaluate(() => (window.dataLayer || []).filter(x => x && x.step === 'kit_line').length)), 2); eq(t.errors.length, 0, t.errors.join(' | '));
    // The link lands where it says: the camp's part of its program's page, with the word kept.
    const v = await b.context(site); try { const pg = await v.open(`/programs/${c.program}/?utm_source=provider#summer`); eq(await pg.evaluate(() => localStorage.getItem('pas-src')), 'provider'); ok(await pg.locator('#summer').count()); } finally { await v.close(); }
  } finally { await t.close(); }
});
