// Where a visitor first came from (step P9a) in a browser: the first tagged link is kept on the device as a word and a
// school, whatever page it opened and whatever comes after it; a tag that isn't one of ours leaves nothing, and neither
// does a visit by someone signed in; signing up hands it over, tells analytics the word alone, and takes it off the
// device; the review form's sign-in does the same. The browser's list is the server's, and the Tag Manager file sends
// the new field. Opening a planner isn't planning, whatever the page tidies as it opens; a change on any of the three is,
// and so is one made with no connection. And By school on a computer and a phone, asking no other site for anything.
// Made-up accounts only.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { test, ok, eq, deepEq, includes, excludes, matches, someone, codeIn, sleep, ROOT, TODAY } from '../lib/harness.mjs';
import { programs, schools, daysOff, pickupPair, dayOffProgram, upcomingDaysOff, schoolYearStart } from '../lib/data.mjs';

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

const empty = () => Object.fromEntries(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map(d => [d, []]));
// A day off that has gone by on the fixed day, and two still to come.
const GONE = daysOff().days.filter(d => d.date < TODAY).map(d => d.date).pop(), [NEXT, LATER] = upcomingDaysOff();
// The summer the planner plans, two of its weeks and a camp it lists. Not the camps' own season: from September that is the summer gone by.
const summerOf = async site => { const d = JSON.parse(/id="summer-data">([\s\S]*?)<\/script>/.exec(await (await fetch(site.base + '/summer-schedule/')).text())[1]); return { y: d.year, w1: d.weeks[2].d, w2: d.weeks[3].d, camp: Object.keys(d.camps)[0] }; };
// The two planners that keep themselves the same way: the page, its list, the field in the profile and a child's picks there.
const OFF = { rel: '/days-off/', box: '#off-days', field: 'daysoff', picks: 'd' }, SUM = { rel: '/summer-schedule/', box: '#sum-weeks', field: 'summer', picks: 'w' };
// Someone with plans kept forty days ago, on a browser of their own. planned() is the day the account has now, was the one
// it had and today the one a change gives it; sent is what each save said about itself, [action, changed].
async function family(ctx, plans) {
  const { site } = ctx, b = await ctx.browser(), pat = ctx.api().as(someone('look'), 'Pat', 'Lee'); ok(GONE && LATER, 'days off on both sides of the fixed day');
  for (const [action, body] of plans) await pat.okay('POST', action, body);
  const planned = () => site.sql(`SELECT planned FROM users WHERE email = '${pat.email}'`)[0].planned, today = planned();
  const age = () => { execFileSync('php', [path.join(ROOT, 'tests/lib/db.php'), path.join(site.dataDir, 'groups.sqlite'), 'user-age', pat.email, '40']); return planned(); };
  const was = age(); ok(was !== today, 'forty days ago');
  const t = await b.context(site, { sid: pat.cookie }), sent = [], profile = () => pat.okay('GET', 'profile');
  t.ctx.on('request', r => { const m = /action=(sync|daysoff_save|summer_save)\b/.exec(r.url()); if (m) sent.push([m[1], JSON.parse(r.postData()).changed]); });
  // Until the site has answered a save, which the page sends by itself.
  const saved = async (action, go) => { sent.length = 0; const [, page] = await Promise.all([t.page.waitForResponse(r => r.url().includes('action=' + action), { timeout: 10000 }), go()]); return page; };
  const visit = async (rel, action, what) => { await saved(action, () => t.open(rel)); eq(planned(), was, `${rel} ${what}`); deepEq(sent, [[action, false]], `${rel} ${what}`); };
  const change = async (action, what, go) => { await saved(action, go); eq(planned(), today, what); deepEq(sent, [[action, true]], what); eq(age(), was); };
  // With no connection: the change is made and the page left, and it reaches the profile when the planner is next opened.
  const offline = async (rel, action, go) => {
    const page = t.page; await page.evaluate(() => { window.fetch = () => Promise.reject(new TypeError('Failed to fetch')); });   // Playwright's own offline lets the send as a page is left through
    await go(page); await sleep(1800); await page.goto('about:blank'); await sleep(300); eq(planned(), was, `${rel} not there yet`); await change(action, `${rel} a change made with no connection`, () => t.open(rel));
  };
  return { pat, t, sent, planned, today, was, age, profile, saved, visit, change, offline };
}
// "At home" on the first day or week with nothing on it yet.
const atHome = async (page, box) => { await page.locator(box + ' li:not(.has) .sum-add').first().click(); await page.locator(box + ' .sum-choose .own-opts .sum-opt', { hasText: /home/i }).first().click(); };

test('looking at a kept plan isn’t planning: opening each planner again, turning a tab, My kids’ calendar and the To do list leave the day alone; changing a week puts today on the account, and so does a change made with no connection, once it reaches the profile', async (ctx) => {
  const { site } = ctx, { entry } = pickupPair(), S = await summerOf(site);
  const { pat, t, sent, planned, today, was, age } = await family(ctx, [
    ['week_save', { week: { name: 'Sam', now: { ...empty(), mon: [entry] }, next: { ...empty(), tue: [entry] } } }],
    ['daysoff_save', { daysoff: { y: schoolYearStart(), kids: [{ name: 'Sam', d: { [GONE]: 'home', [NEXT]: 'home' } }] } }],
    ['summer_save', { summer: { y: S.y, kids: [{ name: 'Sam', w: { [S.w1]: [S.camp] } }] } }]]);
  const look = async (what, go) => { await go(); await sleep(2200); eq(planned(), was, what); };   // a change is sent a second and a half after it is made
  try {
    let page; const open = async rel => { page = await t.open(rel); };
    for (const rel of ['/board/', '/board/', '/days-off/', '/days-off/', '/summer-schedule/', '/summer-schedule/', '/schedules/', '/schedules/', '/calendar/', '/to-do/']) await look(rel, () => open(rel));
    await look('a tab', async () => { await open('/board/'); await page.locator('#board-tabs [data-board="now"]').click(); });
    ok(['sync', 'daysoff_save', 'summer_save'].every(a => sent.some(x => x[0] === a)) && sent.every(x => x[1] === false), 'each plan did go along, and said it hadn’t changed: ' + JSON.stringify(sent));
    // The week cleared on the page is a change, said once.
    sent.length = 0; await page.locator('#board-clear').click(); await page.waitForResponse(r => /action=sync\b/.test(r.url())); eq(planned(), today); deepEq(sent, [['sync', true]]);
    eq((await pat.okay('GET', 'profile')).weeks[0].now.mon.length, 0, 'and it reached the profile'); age(); await look('opened again after it', () => open('/board/'));
    // Changed with no connection, and the page left: the next time it is open the profile takes the change, and that counts.
    const sync = /action=sync\b/; await t.ctx.route(sync, r => r.abort()); await page.locator('#board-tabs [data-board="next"]').click(); await page.locator('#board-clear').click(); await sleep(2200);
    eq((await pat.okay('GET', 'profile')).weeks[0].next.tue.length, 1, 'not there yet'); eq(planned(), was);
    await page.goto('about:blank'); await t.ctx.unroute(sync); await open('/board/'); await sleep(2200);
    eq((await pat.okay('GET', 'profile')).weeks[0].next.tue.length, 0); eq(planned(), today, 'a change made with no connection'); eq(t.errors.length, 0, t.errors.join(' | '));
  } finally { await t.close(); }
});

// Each planner with someone of its own, side by side.
const both = (ctx, run) => Promise.all([OFF, SUM].map(P => run({ ...P, save: P.field + '_save' })));
const plansFor = (S, field, camp, more) => field === 'daysoff' ? { y: schoolYearStart(), kids: [{ name: 'Sam', d: { [GONE]: camp, [NEXT]: camp, ...(more ? { [LATER]: 'home' } : {}) }, ok: more ? [GONE, NEXT] : [] }] }
  : { y: S.y, kids: [{ name: 'Sam', w: { [S.w1]: [S.camp], ...(more ? { [S.w2]: ['home'] } : {}) }, ok: more ? { [S.w1]: [S.camp] } : {} }] };

test('opening the days-off or the summer planner isn’t planning, whatever the page saves as it opens: a day gone by, a child added since, nothing at all, last year’s plan; nor is a second send because the first was slow, or the one sent as the page is left', async (ctx) => {
  const S = await summerOf(ctx.site), camp = dayOffProgram().id;
  await both(ctx, async ({ rel, field, save }) => {
    const { pat, t, sent, planned, was, profile, saved, visit } = await family(ctx, [[save, { [field]: plansFor(S, field, camp, true) }]]);
    try {
      // Opened once, the plan is put on this device. The second time, the days-off page knows only the days still to come.
      await t.open(rel); eq(planned(), was); await visit(rel, save, 'opened again');
      if (field === 'daysoff') deepEq((await profile()).daysoff.kids, [{ name: 'Sam', d: { [NEXT]: camp, [LATER]: 'home' }, ok: [NEXT] }], 'the day gone by is off it: still saved');
      // A child added on the profile gets a place on the planner, with nothing planned.
      await pat.okay('POST', 'kids_save', { kids: [{ n: 'Sam' }, { n: 'Rae' }] }); await visit(rel, save, 'a child added'); deepEq((await profile())[field].kids.map(k => k.name), ['Sam', 'Rae'], 'saved with the plan'); await visit(rel, save, 'and again');
      // An answer that takes its time: the page sends again a second and a half on, and says the same.
      await pat.okay('POST', 'kids_save', { kids: [{ n: 'Sam' }, { n: 'Rae' }, { n: 'Bo' }] });
      const at = u => u.href.includes('action=' + save); await t.ctx.route(at, async r => { await sleep(2000); await r.continue(); });
      await saved(save, () => t.open(rel, 'load')); await t.page.waitForResponse(r => r.url().includes('action=' + save)); deepEq(sent, [[save, false], [save, false]], rel + ' slow'); eq(planned(), was, rel + ' slow'); await t.ctx.unroute(at);
      // Left at once: what was waiting goes as the page is left. (Playwright doesn't see that one, so the profile says it came.)
      await sleep(1100); const before = (await profile())[field].updated, page = await t.open(rel); await page.goto('about:blank'); await sleep(500); ok((await profile())[field].updated > before, rel + ' left: it went'); eq(planned(), was, rel + ' left');
      // The profile out of reach as the page opens: with nothing to compare, nothing goes as it is left.
      await t.ctx.route(/action=profile\b/, r => r.abort()); await t.open(rel); await page.goto('about:blank'); await sleep(500); await t.ctx.unroute(/action=profile\b/); eq(planned(), was, rel + ' the profile out of reach');
      // A year on: the plan kept is for days and weeks that are over, and the page has none of them.
      await t.open(rel); const old = field === 'daysoff' ? { y: schoolYearStart() - 1, kids: [{ name: 'Sam', d: { [`${schoolYearStart() - 1}-11-26`]: camp } }] } : { y: S.y - 1, kids: [{ name: 'Sam', w: { [`${S.y - 1}-06-22`]: [S.camp] } }] };
      await pat.okay('POST', save, { [field]: old, changed: false }); await t.page.evaluate(() => { const r = JSON.parse(localStorage.getItem('pas-rosters')); r.kids.forEach(k => { k.off = {}; k.offOk = {}; k.sum = null; }); localStorage.setItem('pas-rosters', JSON.stringify(r)); });
      await visit(rel, save, 'last year’s plan'); eq(t.errors.length, 0, t.errors.join(' | '));
    } finally { await t.close(); }
  });
});

test('a change on the days-off or the summer planner is planning: a pick, a tick, a pick taken off, and one made with no connection, even as a day goes by and a child is added', async (ctx) => {
  const S = await summerOf(ctx.site), camp = dayOffProgram().id;
  await both(ctx, async ({ rel, box, field, picks, save }) => {
    const { pat, t, profile, visit, change, offline } = await family(ctx, [[save, { [field]: plansFor(S, field, camp, false) }]]), page = t.page;
    try {
      await t.open(rel); await visit(rel, save, 'opened again');
      await change(save, rel + ' a day or a week at home', () => atHome(page, box));
      await change(save, rel + ' a tick', () => page.locator(box + ' .sum-ok input').first().check());
      await change(save, rel + ' a pick taken off', () => page.locator(box + ' .sum-x').first().click());
      // Made with no connection, and a child added on the profile before it arrives.
      await pat.okay('POST', 'kids_save', { kids: [{ n: 'Sam' }, { n: 'Rae' }] }); await offline(rel, save, () => atHome(page, box));
      const kids = (await profile())[field].kids; deepEq(kids.map(k => k.name), ['Sam', 'Rae']); eq(Object.keys(kids[0][picks]).length, 2, 'both are in the profile'); eq(t.errors.length, 0, t.errors.join(' | '));
    } finally { await t.close(); }
  });
});

test('the same picks: a day gone by, a child with nothing planned, another order and a name given since are no difference; plans swapped between two children, a pick moved to the other one, a tick and a pick gone are', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/groups.js'), 'utf8'), fn = name => new RegExp(`\\n  function ${name}\\((?:.*\\}|[\\s\\S]*?\\n  \\})\\n`).exec(src)[0];
  const same = new Function(`${fn('firstWord')}${fn('samePicks')}return samePicks;`)(), shown = k => ['b', 'c'].filter(d => (k.d || {})[d]).map(d => d + k.d[d] + ((k.ok || []).includes(d) ? ' ok' : '')).join(';');   // day "a" has gone by
  const kid = (name, d = {}, ok = []) => ({ name, d, ok }), is = (a, b, want, what) => { for (const [x, y] of [[a, b], [b, a]]) eq(same({ kids: x }, { kids: y }, shown), want, what); };
  const sam = kid('Sam', { b: 'home' }), rae = kid('Rae', { c: 'camp' });
  is([sam, rae], [sam, rae], true, 'the same'); is([kid('Sam', { a: 'camp', b: 'home' }, ['a'])], [sam], true, 'a day gone by'); is([sam, kid('Rae')], [sam], true, 'a child added'); is([rae, sam], [sam, rae], true, 'another order');
  is([kid('', { b: 'home' }), kid('')], [sam], true, 'named since'); is([], [kid('Sam')], true, 'nothing on either'); is([kid('sam', { b: 'home' })], [sam], true, 'however it is typed');
  is([kid('Sam', { c: 'camp' }), kid('Rae', { b: 'home' })], [sam, rae], false, 'swapped'); is([kid('Sam'), kid('Rae', { b: 'home' })], [sam, kid('Rae')], false, 'moved to the other child');
  is([kid('Rae', { c: 'camp' }, ['c'])], [rae], false, 'a tick'); is([sam], [sam, rae], false, 'a child’s picks gone'); is([kid('', { b: 'away' })], [sam], false, 'named since, with another pick');
});

test('Build your week: a kept week with a program at a school it no longer lists, or a weekend class on a day it has left, isn’t changed by being opened; a change to a pick beside it is', async (ctx) => {
  const { program, entry } = pickupPair(), other = schools().find(s => !program.schools[s.id]).id;
  const wk = programs().find(p => p.weekend && p.weekend.days.length === 1), left = wk && (wk.weekend.days[0] === 'sat' ? 'sun' : 'sat');
  const { t, profile, visit, offline } = await family(ctx, [['week_save', { week: { name: 'Sam', now: { ...empty(), mon: [entry] }, next: empty() } }]]);
  try {
    // As this device has it from before the program left that school: the server keeps no such pick, and the page does.
    await t.open('/board/'); await t.page.evaluate(([gone, left, id]) => { const r = JSON.parse(localStorage.getItem('pas-rosters')), k = r.kids[0]; k.now.days.wed = [gone]; if (id) k.now.wk[left] = [id]; localStorage.setItem('pas-rosters', JSON.stringify(r)); }, [`${program.id}.${other}`, left, wk && wk.id]);
    for (const n of [1, 2, 3]) await visit('/board/', 'sync', 'visit ' + n);
    const w = (await profile()).weeks[0].now; deepEq([w.mon, w.wed, w.sat, w.sun], [[entry], [], [], []], 'the profile has only what the site lists');
    eq(await t.page.evaluate(() => JSON.parse(localStorage.getItem('pas-rosters')).kids[0].now.days.wed.length), 1, 'and the page still has the pick');
    await offline('/board/', 'sync', async page => { await page.locator('#board-tabs [data-board="now"]').click(); await page.locator('#week button', { hasText: /^Remove$/ }).first().click(); });
    eq((await profile()).weeks[0].now.mon.length, 0, 'and reached the profile'); eq(t.errors.length, 0, t.errors.join(' | '));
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
