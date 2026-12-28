// "New at your school" (step P9d; docs/emails.md, "New at your school") in a browser, on a phone: the tick on the
// account page for each school an account hears about, off and on again; the entry in Upcoming notifications with what is
// new so far, stopped by itself; the page its link in an email opens, with Undo; the new account's screen saying it comes
// with the dates; and the account page asking no other site for anything. Made-up accounts only.
import fs from 'node:fs';
import { test, ok, eq, includes, excludes, matches, someone } from '../lib/harness.mjs';
import { programs, schools } from '../lib/data.mjs';

const NY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
const plus = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const firstSunday = month => { let d = month + '-01'; while (new Date(d + 'T12:00:00Z').getUTCDay() !== 0) d = plus(d, 1); return d; };
const NEXT = firstSunday(NY.slice(0, 7)) > NY ? firstSunday(NY.slice(0, 7)) : firstSunday(plus(NY.slice(0, 7) + '-28', 7).slice(0, 7));
const flat = s => s.replace(/\s+/g, ' ').trim();
const SHOTS = process.env.PAS_SHOTS || '';
const shot = async (page, name, opts = {}) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true, ...opts }); } };
const fits = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const S = schools().find(s => s.id === 'nebinger') || schools()[0], two = programs().filter(p => p.schools?.[S.id]).slice(0, 2);

test('new at your school in a browser (step P9d): the account page’s tick for a school it follows, on until it is turned off; none for an account that follows no school', async (ctx) => {
  const { site, api } = ctx, mail = someone('nwa'), pat = api().as(mail, 'Pat', 'Lee'), b = await ctx.browser(), t = await b.context(site, { sid: pat.cookie, mobile: true });
  try {
    const page = await t.open('/account/#emails'), box = page.locator('#new-at'); await page.locator('#prof-week').waitFor({ state: 'attached' }); await page.waitForFunction(() => window.pasMarks && window.pasMarks.state.loaded); ok(!(await box.isVisible()), 'nothing to turn off yet');
    await pat.okay('POST', 'follow', { key: 's:' + S.id, on: true }); await pat.okay('POST', 'follow_synced', { keys: [{ k: 's:' + S.id, on: true }] }); t.outside.length = 0;
    await page.reload(); const tick = box.getByRole('checkbox', { name: `Tell me what’s new at ${S.shortName}` }); await tick.waitFor(); eq(await tick.isChecked(), true);
    includes(flat(await box.innerText()), 'Once a month, in the first Sunday’s email'); ok(await fits(page), 'nothing wider than the phone'); await box.scrollIntoViewIfNeeded(); await shot(page, '1-account', { fullPage: false });
    await tick.uncheck(); await page.waitForFunction(() => /^Off\. The school’s dates still come\./.test(document.querySelector('#new-at').lastChild.textContent)); eq((await pat.okay('GET', 'marks')).newOff[0], S.id);
    await page.reload(); await tick.waitFor(); eq(await tick.isChecked(), false, 'as it was left'); await tick.check(); await page.waitForFunction(() => /^On\./.test(document.querySelector('#new-at').lastChild.textContent)); eq((await pat.okay('GET', 'marks')).newOff.length, 0);
    ok(!t.outside.some(r => !/klaviyo\.com\/client/.test(r.url)), 'the account asks nobody for anything'); ok(!t.outside.some(r => /"n:|newOff/.test(r.body || '')), 'and the email list isn’t told of it');
    eq(t.errors.length, 0, t.errors.join(' | '));
  } finally { await t.close(); }
});

test('new at your school in a browser: Upcoming notifications says what is new so far, and “Stop these” stops that and not the school; the link in an email does the same, with Undo', async (ctx) => {
  const { site, api } = ctx, mail = someone('nwb'), pat = api().as(mail, 'Pat', 'Lee'), b = await ctx.browser(), t = await b.context(site, { sid: pat.cookie, mobile: true });
  await api().okay('POST', 'push_run', { seen_go: true }); for (const p of two) site.seen('p:' + p.id, NY);
  try {
    await t.ctx.setExtraHTTPHeaders({ 'X-PAS-Test-EvDay': plus(NEXT, -1) }); await pat.okay('POST', 'follow', { key: 's:' + S.id, on: true }); await pat.okay('POST', 'follow_synced', { keys: [{ k: 's:' + S.id, on: true }] });
    const page = await t.open('/account/#upcoming-notifications'), item = page.locator('#upcoming-notifications li', { hasText: 'New at ' + S.shortName }); await item.waitFor();
    const said = flat(await item.innerText()); includes(said, 'New listing: '); includes(said, 'Once a month, with the school’s dates.'); excludes(said, 'Because you follow'); eq(await item.getByRole('link').first().getAttribute('href').then(h => h.replace(/^(\.\.\/)+/, '')), S.id + '/'); await shot(page, '2-upcoming');
    await item.getByRole('button', { name: /^Stop following New at/ }).click(); await page.waitForFunction(() => /^Stopped: New at/.test(document.querySelector('#upcoming-notifications .g-status').textContent)); const m = await pat.okay('GET', 'marks'); eq(m.newOff[0], S.id); eq(m.follows.length, 1, 'the school is still followed');
    // the link in the email
    await pat.okay('POST', 'follow', { key: 'n:' + S.id, on: true }); await t.open(`/alerts/stop/#c=${m.stop}&k=n:${S.id}`); const stop = page.locator('#stop-box'); await stop.getByRole('button', { name: 'Stop these emails' }).waitFor();
    includes(flat(await stop.innerText()).toLowerCase(), `stop “new at ${S.shortName.toLowerCase()}”?`); includes(flat(await stop.innerText()), 'Its dates and anything else you follow stay as they are.'); await shot(page, '3-stop', { fullPage: false });
    await stop.getByRole('button', { name: 'Stop these emails' }).click(); await stop.getByRole('button', { name: 'Undo' }).waitFor(); includes(flat(await stop.innerText()).toLowerCase(), `done. “new at ${S.shortName.toLowerCase()}” is off.`); eq((await pat.okay('GET', 'marks')).newOff.length, 1); await shot(page, '4-stopped', { fullPage: false });
    await stop.getByRole('button', { name: 'Undo' }).click(); await page.waitForFunction(() => /^Undone\./.test(document.querySelector('#stop-box').textContent)); eq((await pat.okay('GET', 'marks')).newOff.length, 0);
    await pat.okay('POST', 'follow', { key: 'n:' + S.id, on: false }); await t.open(`/alerts/stop/#c=${m.stop}&k=n:${S.id}`); await page.waitForFunction(() => /is already off/.test(document.querySelector('#stop-box').textContent));
    eq(t.errors.length, 0, t.errors.join(' | '));
  } finally { await t.close(); for (const p of two) site.seen('p:' + p.id, ''); }
});

test('new at your school in a browser: a new account is told it comes with the school’s dates before it says yes, and a school’s page says so by its Follow button', async (ctx) => {
  const { site, api } = ctx, mail = someone('nwc'), who = api().as(mail), b = await ctx.browser(), t = await b.context(site, { sid: who.cookie, mobile: true });
  try {
    const page = await t.open('/account/'); await page.locator('#new-first').fill('Pat'); await page.locator('#new-last').fill('Lee'); await page.locator('#account select').first().selectOption(S.id); await page.locator('#account form button[type=submit]').first().click();
    const box = page.locator('#first-follow'); await box.waitFor(); includes(flat(await box.innerText()), 'about two emails a month, and once a month what’s new there. Every email has a link that stops it'); await shot(page, '5-first');
    await t.open(`/${S.id}/`); matches(flat(await page.locator('#by-email').innerText()), /On the first Sunday of the month, the email also says what’s new at the school, if anything is\./); await page.locator('#by-email').scrollIntoViewIfNeeded(); await shot(page, '6-school', { fullPage: false });
    eq(t.errors.length, 0, t.errors.join(' | '));
  } finally { await t.close(); }
});
