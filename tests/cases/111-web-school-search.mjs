// Search on the school pages (step P9e) in a browser: on a phone, the way to the quick answers and what they say, with
// nothing wider than the screen; and a search that finds nothing, sent to the site once the typing stops, once from a
// device, with the words, the list and the school and nothing else; nothing sent for a search that finds something, for
// one the filters hide, for half a word, or by a browser a script drives. Made-up words in the test database only.
import fs from 'node:fs';
import { test, ok, eq, deepEq, includes, excludes } from '../lib/harness.mjs';
import { programs, schools } from '../lib/data.mjs';

const T = Date.now().toString(36).replace(/\d/g, 'z').slice(-5), S = schools().find(s => s.id === 'nebinger') || schools()[0];
const flat = s => s.replace(/\s+/g, ' ').trim();
const SHOTS = process.env.PAS_SHOTS || '';
const rows = site => site.sql(`SELECT q, school, list, n FROM search_misses WHERE q LIKE '%${T}%' ORDER BY q`);
const until = async (fn, what) => { for (let i = 0; i < 120; i++) { if (await fn()) return; await new Promise(r => setTimeout(r, 50)); } ok(false, what); };
const person = t => t.ctx.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));   // the site counts nothing for a browser a script drives

for (const mobile of [true, false]) test(`school search in a browser (step P9e), on ${mobile ? 'a phone' : 'a computer'}: the link near the top leads to the quick answers, whose links work, and nothing is wider than the screen`, async (ctx) => {
  const { site } = ctx, b = await ctx.browser(), t = await b.context(site, { mobile, width: 1280 });
  try {
    const page = await t.open(`/${S.id}/`); await page.getByRole('link', { name: `Quick answers about ${S.shortName}` }).click();
    const box = page.locator('#questions'); await page.waitForFunction(() => { const r = document.querySelector('#questions').getBoundingClientRect(); return r.top >= -5 && r.top < innerHeight / 2; });
    includes(flat(await box.innerText()), `Who picks up from ${S.shortName}?`); ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing wider than the screen');
    if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: `${SHOTS}/p9e-${mobile ? 'phone' : 'computer'}.png` }); }
    await page.locator('#keep-looking a').first().click(); await page.waitForLoadState(); ok(/\/neighborhoods\/|\/types\//.test(page.url()), page.url()); eq(t.errors.length, 0, t.errors.join(' | '));
  } finally { await t.close(); }
});

test('school search in a browser: a search that finds nothing is sent once the typing stops, once from this device, with the words, the list and the school only', async (ctx) => {
  const { site } = ctx, b = await ctx.browser(), t = await b.context(site, { mobile: true }); site.unthrottleIp(); await person(t);
  try {
    const page = await t.open(`/${S.id}/`), box = page.locator('#prog-search'), sent = []; page.on('request', r => { if (/action=search_miss/.test(r.url())) sent.push(JSON.parse(r.postData())); });
    await box.pressSequentially(`Zither ${T}`, { delay: 20 }); eq(sent.length, 0, 'not while typing');
    await until(() => rows(site).length === 1, 'kept'); deepEq(sent, [{ q: `zither ${T}`, l: 'after', s: S.id }]); eq(rows(site)[0].school, S.id);
    // The same words again, on another list and after a reload, aren't sent again; leaving the box sends new ones at once.
    await box.fill(''); await box.fill(`zither ${T}`); await box.blur(); await t.open('/programs/'); const other = page.locator('#prog-search'); await other.fill(`ZITHER ${T}`); await other.blur(); await page.waitForTimeout(300); eq(sent.length, 1, 'once from a device');
    await other.fill(`oboe ${T}`); await other.blur(); await until(() => rows(site).length === 2, 'the new words'); deepEq(sent[1], { q: `oboe ${T}`, l: 'after', s: '' });
    const left = await page.evaluate(() => localStorage.getItem('pas-miss')); excludes(left, T, 'this device keeps numbers, not the words'); eq(JSON.parse(left).length, 2);
    ok(!t.outside.some(r => /search_miss/.test(r.url || r)), 'to this site only'); eq(t.errors.length, 0, t.errors.join(' | '));
  } finally { await t.close(); }
});

test('school search in a browser: nothing is sent for a search that finds something, for half a word, or for a match the filters hide; or by a browser a script drives', async (ctx) => {
  const { site } = ctx, b = await ctx.browser(); let t = await b.context(site, {}); await person(t); site.unthrottleIp(); const was = +site.sql('SELECT COALESCE(SUM(n), 0) AS n FROM search_misses')[0].n;
  try {
    let page = await t.open(`/${S.id}/`), box = page.locator('#prog-search'); const sent = []; page.on('request', r => { if (/action=search_miss/.test(r.url())) sent.push(r.url()); });
    const here = programs().find(p => p.schools?.[S.id]?.relation === 'onsite'); for (const w of [here.name, 'qz']) { await box.fill(w); await box.blur(); }
    await page.evaluate(() => document.querySelector('#rel-nearby').click()); await box.fill(here.name); await box.blur(); ok(await page.locator('#search-more').isVisible(), 'it matches, and the filter hides it');
    await page.waitForTimeout(400); eq(sent.length, 0); eq(t.errors.length, 0, t.errors.join(' | ')); await t.close();
    t = await b.context(site, {}); page = await t.open(`/${S.id}/`); page.on('request', r => { if (/action=search_miss/.test(r.url())) sent.push(r.url()); });
    box = page.locator('#prog-search'); await box.fill(`viola ${T}`); await box.blur(); await page.waitForTimeout(400); eq(sent.length, 0); eq(+site.sql('SELECT COALESCE(SUM(n), 0) AS n FROM search_misses')[0].n, was);
  } finally { await t.close(); }
});
