// Where a visitor first came from (step P9a) in a browser: the first tagged link is kept on the device as a word and a
// school, whatever page it opened and whatever comes after it; a tag that isn't one of ours leaves nothing, and neither
// does a visit by someone signed in; signing up hands it over, tells analytics the word alone, and takes it off the
// device; the review form's sign-in does the same. The browser's list is the server's, and the Tag Manager file sends
// the new field. And By school on a computer and a phone, asking no other site for anything. Made-up accounts only.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { test, ok, eq, deepEq, includes, excludes, matches, someone, codeIn, sleep, ROOT } from '../lib/harness.mjs';
import { pickupPair, upcomingDaysOff, schoolYearStart, twoCamps } from '../lib/data.mjs';

const SHOTS = process.env.PAS_SHOTS || '';
const shot = async (page, name, opts = {}) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true, ...opts }); } };
const kept = page => page.evaluate(() => localStorage.getItem('pas-src'));
// What the pages told analytics about signing up, kept over the move to the next page.
const listen = t => t.ctx.addInitScript(() => { const d = window.dataLayer = window.dataLayer || [], push = d.push; d.push = function (x) { try { if (x && x.event === 'pas_signup') sessionStorage.setItem('heard', JSON.stringify((JSON.parse(sessionStorage.getItem('heard') || '[]')).concat([x]))); } catch (e) { /* storage blocked */ } return push.apply(d, arguments); }; });
const heard = async page => (await page.evaluate(() => JSON.parse(sessionStorage.getItem('heard') || '[]'))).map(x => { const o = { ...x }; delete o['gtm.uniqueEventId']; return o; });

test('the first tagged link is kept on the device, whatever page it opens: the word and the school; a later one, a tag that isn’t ours and a signed-in visit change nothing; the site’s own emails count as email', async (ctx) => {
  const { site } = ctx, b = await ctx.browser(), t = await b.context(site, { mobile: true });
  const forget = page => page.evaluate(() => localStorage.removeItem('pas-src'));
  try {
    let page = await t.open('/'); eq(await kept(page), null, 'a plain visit leaves nothing');
    for (const q of ['utm_source=homescreen&utm_medium=app', 'utm_source=week_card&utm_medium=share', 'utm_source=google&utm_medium=cpc&utm_campaign=nebinger', 'utm_source=', 'utm_source=<b>group', 'xutm_source=group', 'utm_campaign=nebinger']) { page = await t.open('/?' + q); eq(await kept(page), null, q); }
    page = await t.open('/nebinger/?utm_source=group&utm_medium=share&utm_campaign=nebinger#programs'); eq(await kept(page), 'group:nebinger');
    page = await t.open('/meredith/?utm_source=flyer&utm_campaign=meredith'); eq(await kept(page), 'group:nebinger', 'the first one stands');
    await forget(page); page = await t.open('/?utm_campaign=meredith&utm_source=Captain'); eq(await kept(page), 'captain:meredith', 'in either order, in any case');
    await forget(page); page = await t.open('/?utm_source=flyer&utm_medium=qr'); eq(await kept(page), 'flyer', 'with no school when the link names none');
    await forget(page); page = await t.open('/sign-up-dates/?utm_source=klaviyo&utm_medium=email&utm_campaign=dates'); eq(await kept(page), 'email:dates');
    eq(t.errors.length, 0, t.errors.join(' | '));
  } finally { await t.close(); }
  const me = site.seed(someone('sr'), 'Pat', 'Lee'), s = await b.context(site, { sid: me.sid });
  try { eq(await kept(await s.open('/?utm_source=group&utm_campaign=nebinger')), null, 'someone signed in has an account already'); } finally { await s.close(); }
});

test('signing up hands it over: the account keeps the word and the school, analytics hears the word alone and only for a new account, and the device forgets it', async (ctx) => {
  const { site, standin } = ctx, b = await ctx.browser(), t = await b.context(site), email = someone('sr'); site.unthrottleIp();
  const signIn = async (page, button) => {
    await page.fill('.signin input[type=email]', email); await page.click(`.signin button:has-text("${button}")`);
    const m = await standin.mail.waitFor(email, /sign-in/i); await page.waitForSelector('.signin-code:not([hidden]) input.code-input');
    await page.fill('.signin-code input.code-input', codeIn(m)); await page.click('.signin-code button:has-text("Sign in")'); await page.waitForURL(/\/(profile|account)\//, { timeout: 10000 });
  };
  try {
    await listen(t); let page = await t.open('/nebinger/?utm_source=group&utm_campaign=nebinger');
    page = await t.open('/register/'); await signIn(page, 'Create Free Account'); await page.waitForSelector('text=Finish your account');
    const [u] = site.sql(`SELECT source, source_school FROM users WHERE email = '${email}'`); deepEq([u.source, u.source_school], ['group', 'nebinger']); eq(await kept(page), null);
    deepEq(await heard(page), [{ event: 'pas_signup', step: 'code_sent', method: 'email', role: 'parent' }, { event: 'pas_signup', step: 'signed_in', method: 'email', role: 'parent', account: 'new', signup_source: 'group' }]);
    for (const r of t.outside) excludes(r.body, 'group:nebinger', 'told to nobody else: ' + r.url);
    // The same person, signed out, back by another link: no source goes with a returning account.
    await page.evaluate(() => { localStorage.removeItem('pas-in'); sessionStorage.removeItem('heard'); }); await t.ctx.clearCookies(); standin.mail.clear();
    page = await t.open('/register/?utm_source=social'); eq(await kept(page), 'social'); await signIn(page, 'Create Free Account');
    deepEq((await heard(page)).at(-1), { event: 'pas_signup', step: 'signed_in', method: 'email', role: 'parent', account: 'returning' }); eq(await kept(page), null);
    eq(site.sql(`SELECT source FROM users WHERE email = '${email}'`)[0].source, 'group'); eq(t.errors.length, 0, t.errors.join(' | '));
  } finally { await t.close(); }
});

test('the browser’s list of words is the server’s, the Tag Manager file sends signup_source with a sign-up, and the review form’s own sign-in hands it over too', () => {
  const words = (file, re) => re.exec(fs.readFileSync(path.join(ROOT, file), 'utf8'))[1].split(',').map(w => w.trim().replace(/'/g, ''));
  deepEq(words('src/site.js', /var SOURCES = \[([^\]]+)\];/), words('src/server/groups-api.php', /const SIGNUP_SOURCES = array\(([^)]+)\);/));
  const v = JSON.parse(fs.readFileSync(path.join(ROOT, 'analytics/gtm-import-ga4-clarity.json'), 'utf8')).containerVersion, tag = v.tag.find(x => x.name === 'GA4 - Event - pas_signup');
  deepEq(tag.parameter.find(x => x.key === 'eventSettingsTable').list.map(x => x.map[0].value), ['step', 'method', 'role', 'account', 'signup_source']); ok(v.variable.some(x => x.name === 'DLV - signup_source'));
  matches(fs.readFileSync(path.join(ROOT, 'src/site.js'), 'utf8'), /post\('login_start', \{ email: f\.email, next: 'review', source: store\('pas-src'\) \|\| '' \}\)/);
});

test('looking at a kept plan isn’t planning: opening each planner again, turning a tab, My kids’ calendar and the To do list leave the day alone; changing a week puts today on the account, and so does a change made with no connection, once it reaches the profile', async (ctx) => {
  const { site } = ctx, b = await ctx.browser(), { entry } = pickupPair(), pat = ctx.api().as(someone('look'), 'Pat', 'Lee'), { season, ids } = twoCamps();
  const empty = () => Object.fromEntries(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map(d => [d, []]));
  await pat.okay('POST', 'week_save', { week: { name: 'Sam', now: { ...empty(), mon: [entry] }, next: { ...empty(), tue: [entry] } } });
  await pat.okay('POST', 'daysoff_save', { daysoff: { y: schoolYearStart(), kids: [{ name: 'Sam', d: { [upcomingDaysOff()[0]]: 'home' } }] } });
  await pat.okay('POST', 'summer_save', { summer: { y: season, kids: [{ name: 'Sam', w: { [`${season}-06-22`]: [ids[0]] } }] } });
  const planned = () => site.sql(`SELECT planned FROM users WHERE email = '${pat.email}'`)[0].planned, today = planned();
  const age = () => { execFileSync('php', [path.join(ROOT, 'tests/lib/db.php'), path.join(site.dataDir, 'groups.sqlite'), 'user-age', pat.email, '40']); return planned(); };
  const was = age(); ok(was !== today, 'forty days ago');
  const t = await b.context(site, { sid: pat.cookie }), sent = [];
  t.ctx.on('request', r => { if (/action=sync\b/.test(r.url())) sent.push(JSON.parse(r.postData()).changed); });
  const look = async (what, go) => { await go(); await sleep(2200); eq(planned(), was, what); };   // a change is sent a second and a half after it is made
  try {
    let page; const open = async rel => { page = await t.open(rel); };
    for (const rel of ['/board/', '/board/', '/summer-schedule/', '/summer-schedule/', '/schedules/', '/schedules/', '/calendar/', '/to-do/']) await look(rel, () => open(rel));
    await look('a tab', async () => { await open('/board/'); await page.locator('#board-tabs [data-board="now"]').click(); });
    ok(sent.length > 0 && sent.every(x => x === false), 'the week did go along, and said it hadn’t changed: ' + sent);
    // The week cleared on the page is a change, said once.
    sent.length = 0; await page.locator('#board-clear').click(); await page.waitForResponse(r => /action=sync\b/.test(r.url())); eq(planned(), today); deepEq(sent, [true]);
    eq((await pat.okay('GET', 'profile')).weeks[0].now.mon.length, 0, 'and it reached the profile'); age(); await look('opened again after it', () => open('/board/'));
    // Changed with no connection, and the page left: the next time it is open the profile takes the change, and that counts.
    const sync = /action=sync\b/; await t.ctx.route(sync, r => r.abort()); await page.locator('#board-tabs [data-board="next"]').click(); await page.locator('#board-clear').click(); await sleep(2200);
    eq((await pat.okay('GET', 'profile')).weeks[0].next.tue.length, 1, 'not there yet'); eq(planned(), was);
    await page.goto('about:blank'); await t.ctx.unroute(sync); await open('/board/'); await sleep(2200);
    eq((await pat.okay('GET', 'profile')).weeks[0].next.tue.length, 0); eq(planned(), today, 'a change made with no connection'); eq(t.errors.length, 0, t.errors.join(' | '));
  } finally { await t.close(); }
});

test('By school in a browser: the headline number, the ladder, where accounts came from and every school, on a computer and a phone, with nothing asked of another site', async (ctx) => {
  const { site } = ctx, b = await ctx.browser(), sid = site.adminCookie().replace(/^pas_s=/, ''); ok(pickupPair().program);
  for (const [name, o] of [['computer', { width: 1280 }], ['phone', { mobile: true }]]) {
    const t = await b.context(site, { sid, ...o });
    try {
      const page = await t.open('/edit/stats/'); await page.getByRole('link', { name: 'Numbers by school' }).click(); await page.waitForURL(/\/edit\/stats\/schools\/$/);
      matches(await t.text('#active'), /planned or followed something in the last 30 days/); eq(await page.locator('.ladder li').count(), 5);
      ok(await page.locator('.school-table tbody tr').count() > 100); ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${name}: the wide table scrolls inside its own box`);
      if (name === 'computer') { eq(await page.locator('.adm-side a[aria-current="page"] .adm-name').textContent(), 'By school'); includes(await t.text('.adm-side'), 'By school'); }
      const first = page.locator('.school-table tbody tr').first().locator('a'), href = await first.evaluate(a => a.href); await shot(page, name, { fullPage: false }); await page.locator('#schools').scrollIntoViewIfNeeded(); await shot(page, name + '-table', { fullPage: false });
      eq((await page.request.get(href)).status(), 200); eq(t.outside.length, 0, t.outside.join(' ')); eq(t.errors.length, 0, t.errors.join(' | '));
    } finally { await t.close(); }
  }
});
