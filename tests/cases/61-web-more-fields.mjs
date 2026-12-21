// More of the listing in the manager's own tools (step M2), in a browser: with the switch on (the X-PAS-Test-More header,
// the tests' way of turning it on for their own requests), a listing with Sunday classes and no weekday program shows
// its weekend fields and none of the weekday boxes, and a session saved from the page goes in a pull request; a camp
// gets tools of its own, which say they are what families planning summer see; a listing with a weekday program keeps
// the weekday boxes and offers weekend classes folded away. With the switch off, none of it is there. Uses claims on
// two real listings made in the test database only, and the stand-in GitHub.
import fs from 'node:fs';
import path from 'node:path';
import { test, ok, eq, includes, ROOT } from '../lib/harness.mjs';
import { openPart } from '../lib/managers.mjs';

const MADE = 'p:made-institute-sunday-sewing', PAC_CAMP = 'c:philly-art-center', FREE = 'p:test-listing-free';
const keyFile = site => path.join(site.dir, 'phillyafterschool-github.key');
const dataFile = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
const plus = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
// What the listing's weekend classes say now, read from the data rather than written in here: its term, days and times
// change with the season, from the runs or its own manager, and the test checks the page shows whatever they are.
const MADE_WK = dataFile('data/programs.json').find(p => 'p:' + p.id === MADE).weekend;
const WDAY = { sat: 'Saturday', sun: 'Sunday' };

test('more fields in a browser: a weekend-only listing has weekend fields and no weekday boxes, and saves a session; a camp has its own tools; a weekday listing keeps its boxes and folds weekend classes away; switched off, none of it', async (ctx) => {
  const { site, github, api } = ctx;
  const t = Date.now().toString(36);
  fs.writeFileSync(keyFile(site), ['github', 'pat', 'v'.repeat(48)].join('_') + '\n');
  github.repo.put('data/programs.json', JSON.stringify([dataFile('data/programs.json').find(p => 'p:' + p.id === MADE)], null, 2) + '\n');
  const email = `mweb${t}@made-institute.com`;
  const account = site.seed(email, 'Robin', 'Vale', 'managers');
  const manager = api().as(email, 'Robin', 'Vale');
  const cEmail = `mwebc${t}@phillyartcenter.com`, cAccount = site.seed(cEmail, 'Pat', 'Lee', 'managers'), cMan = api().as(cEmail, 'Pat', 'Lee');
  const fEmail = `mwebf${t}@joshsilverbauer.com`, fAccount = site.seed(fEmail, 'Sam', 'Reed', 'managers'), fMan = api().as(fEmail, 'Sam', 'Reed');
  const b = await ctx.browser();
  const update = (p, name) => openPart(p, 'dates', name);   // the Update tab, or "Days, hours and price" on the listing's page (step M3)
  try {
    await manager.okay('POST', 'claim_add', { listing: MADE });
    await cMan.okay('POST', 'claim_add', { listing: PAC_CAMP });
    await fMan.okay('POST', 'claim_add', { listing: FREE });
    // Switched off (for this browser's requests, whatever the tests' copy has): the tools as before.
    const off = await b.context(site, { sid: account.sid, mobile: true });
    await off.ctx.setExtraHTTPHeaders({ 'X-PAS-Test-More': 'off' });
    const p0 = await off.open('/managers/');
    const u0 = await update(p0, 'MADE Institute');
    await u0.locator('form.claim-edit').waitFor({ state: 'attached' });   // (folded under its button on the listing's page)
    eq(await u0.locator('.claim-more').count(), 0, 'no step M2 fields');
    includes(await u0.locator('form.claim-fields h4').innerText(), 'Days, hours and price');
    eq(off.errors.length, 0, off.errors.join(' | '));
    await off.close();
    // On, on a phone: Sunday classes and no weekday program.
    const on = await b.context(site, { sid: account.sid, mobile: true });
    await on.ctx.setExtraHTTPHeaders({ 'X-PAS-Test-More': 'on' });
    const p1 = await on.open('/managers/');
    const u1 = await update(p1, 'MADE Institute');
    const wk = u1.locator('form.more-weekend');
    await wk.waitFor();
    const fields = u1.locator('form.claim-fields');
    eq(await fields.locator('h4').innerText(), 'Price and grades');
    eq(await fields.locator('.lf-days').count(), 0, 'no Monday to Friday boxes');
    eq(await fields.getByText('Starts at school dismissal').count(), 0, 'no dismissal box');
    eq(await fields.getByLabel('Ends at (pick up by)').count(), 0, 'no pick-up-by box');
    includes(await wk.locator('h4').first().innerText(), 'Weekend classes');
    for (const d of MADE_WK.days) ok(await wk.getByLabel(WDAY[d], { exact: true }).isChecked(), WDAY[d] + ' is ticked');
    includes(await wk.locator('.more-times .lf-now').first().innerText(), 'Your listing says now: ' + Object.keys(MADE_WK.times).map(d => WDAY[d] + ' ' + MADE_WK.times[d]).join('; '));
    includes(await wk.locator('.more-sessions .lf-now').first().innerText(), 'Your listing says now: ' + MADE_WK.term);
    for (const h of ['Sign-up dates', 'Sign-up link', 'When next term’s sign-ups open']) ok(await u1.locator('form.claim-more h4', { hasText: h }).count() === 1, h);
    // A session, saved from the page: it goes in a pull request, and the page says it goes on within the hour.
    const s1 = plus(today(), 40), s2 = plus(today(), 110);
    const row = wk.locator('.more-sessions .more-row').first();
    await row.getByLabel('Name').fill('Spring session');
    await row.getByLabel('First day').fill(s1);
    await row.getByLabel('Last day').fill(s2);
    await row.getByLabel('A day off inside it').fill(plus(s1, 14));
    await row.getByRole('button', { name: 'Add the day off' }).click();
    eq(await row.locator('.more-chips li').count(), 1);
    await wk.getByRole('button', { name: 'Save' }).click();
    // The answer the page shows once the save is through (the hint under each form already says "within the hour",
    // so waiting for those words alone could read the edit while it is still being sent).
    await p1.waitForFunction(() => /Saved\. It goes on .* within the hour/.test(document.body.innerText));
    const e = site.sql(`SELECT status, pr FROM edits WHERE listing = '${MADE}' AND kind = 'fields' ORDER BY id DESC LIMIT 1`)[0];
    eq(e.status, 'pr'); ok(+e.pr > 0);
    includes(JSON.parse(github.repo.read('data/programs.json', github.pulls[e.pr].head.ref))[0].weekend.term, 'Spring session:');
    eq(on.errors.length, 0, on.errors.join(' | '));
    await on.close();
    // A camp: its own tools, and none of a program's.
    const camp = await b.context(site, { sid: cAccount.sid });
    await camp.ctx.setExtraHTTPHeaders({ 'X-PAS-Test-More': 'on' });
    const p2 = await camp.open('/managers/');
    const u2 = await update(p2, 'Philly Art Center');
    const cf = u2.locator('form.more-camp');
    await cf.waitFor();
    includes(await cf.innerText(), 'This is what families planning their summer see');
    eq(await u2.locator('form.claim-fields').count(), 0); eq(await u2.locator('form.more-weekend').count(), 0);
    ok(await u2.locator('form.more-dates').count() === 1, 'and its sign-up dates');
    await cf.getByLabel('First day of camp').fill(`${+today().slice(0, 4) + 1}-06-14`);
    await cf.getByLabel('Last day of camp').fill(`${+today().slice(0, 4) + 1}-08-20`);
    ok(await cf.locator('.more-weeks-off input[type=checkbox]').count() >= 9, 'a box for each week, to tick the ones off');
    eq(camp.errors.length, 0, camp.errors.join(' | '));
    await camp.close();
    // A listing with a weekday program: its weekday boxes stay, and weekend classes are folded away until asked for.
    const wd = await b.context(site, { sid: fAccount.sid });
    await wd.ctx.setExtraHTTPHeaders({ 'X-PAS-Test-More': 'on' });
    const p3 = await wd.open('/managers/');
    const u3 = await update(p3, 'Test Listing (Free)');
    await u3.locator('details.more-fold').waitFor();
    ok(await u3.locator('form.claim-fields .lf-days').count() === 1, 'the weekday boxes stay');
    eq(await u3.locator('details.more-fold').getAttribute('open'), null, 'folded');
    includes(await u3.locator('details.more-fold summary').innerText(), 'Add them');
    eq(wd.errors.length, 0, wd.errors.join(' | '));
    await wd.close();
  } finally {
    await manager.okay('POST', 'claim_drop', { listing: MADE }).catch(() => {});
    await cMan.okay('POST', 'claim_drop', { listing: PAC_CAMP }).catch(() => {});
    await fMan.okay('POST', 'claim_drop', { listing: FREE }).catch(() => {});
    fs.rmSync(keyFile(site), { force: true });
  }
});
