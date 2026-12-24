// Numbers by school, and where a sign-up came from (step P9a), on the server: the word and the school a tagged link
// gives a new account, kept once when it is made, by the emailed code, by the link in the email on another device and
// with Google, with anything off the list counted as direct and an account that was there already left alone; the day a
// plan is kept or changed; the families, saved schools and follows counted from those, with two co-parents one family and
// a program manager's follow no family's; the ladder; the page itself (/edit/stats/schools/) for each preset, with counts
// and nobody's name or address; and the one number at the top of the morning summary. Made-up people only.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { test, ok, eq, deepEq, includes, excludes, matches, someone, codeIn, linkIn, ROOT, TODAY } from '../lib/harness.mjs';
import { OPEN } from '../lib/events.mjs';
import { programs, schools, pickupPair, upcomingDaysOff, schoolYearStart, twoCamps } from '../lib/data.mjs';

const form = o => new URLSearchParams(o).toString();
const csrf = h => /name="csrf" value="([0-9a-f]{64})"/.exec(h)[1];
const PAGE = 'stats/schools/';
const empty = () => Object.fromEntries(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map(d => [d, []]));
const pages = (site, cookie) => ({
  get: async rel => { const r = await fetch(`${site.base}/edit/${rel}`, { headers: cookie ? { Cookie: cookie } : {}, redirect: 'manual' }); return { status: r.status, to: r.headers.get('location') || '', html: await r.text() }; },
  post: async (rel, fields) => { const r = await fetch(`${site.base}/edit/${rel}`, { method: 'POST', headers: { ...(cookie ? { Cookie: cookie } : {}), 'Content-Type': 'application/x-www-form-urlencoded' }, body: form(fields), redirect: 'manual' }); return { status: r.status, to: r.headers.get('location') || '' }; },
});
const age = (site, email, days) => eq(JSON.parse(execFileSync('php', [path.join(ROOT, 'tests/lib/db.php'), path.join(site.dataDir, 'groups.sqlite'), 'user-age', email, String(days)], { encoding: 'utf8' })).changed, 1);
const came = (site, email) => { const r = site.sql(`SELECT source, source_school FROM users WHERE email = '${email}'`)[0]; return [r.source, r.source_school]; };
const num = s => Number(s.replace(/<[^>]+>/g, '').replace(/,/g, '').trim());
// The page read back: the headline number, how many stand on each step, each source's three counts, and a school's row.
async function read(site) {
  const { html } = await pages(site, site.adminCookie()).get(PAGE);
  const cells = tr => [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => m[1]);
  return { html, active: num(/id="active"><b>([\d,]+)<\/b>/.exec(html)[1]),
    source: k => { const m = new RegExp(`<tr data-source="${k}">([\\s\\S]*?)</tr>`).exec(html); return m ? cells(m[1]).map(num) : [0, 0, 0]; },
    school: id => { const m = new RegExp(`<tr data-school="${id}">([\\s\\S]*?)</tr>`).exec(html); ok(m, 'a row for ' + id); excludes(m[1], '<?'); const c = cells(m[1]); return { step: num(c[0]), next: c[1], added: c[2].replace(/<[^>]+>/g, ''), saved: num(c[3]), planned: num(c[4]), follows: num(c[5]), claimed: num(c[6].split('<span class="hint">')[0]), serve: num(c[6].split('of ')[1]), reviews: num(c[7]) }; } };
}

test('where a sign-up came from is kept once, when the account is made: the word and the school, whichever device finishes; anything off the list is direct; an account that was there keeps its own', async ({ api, site, mail, google }) => {
  site.unthrottleIp();
  const signUp = async (email, source, how = 'code') => {
    const c = api(), s = await c.okay('POST', 'login_start', { email, ...(source === undefined ? {} : { source }) }), m = await mail.waitFor(email, /sign-in/i);
    return how === 'link' ? api().okay('POST', 'login_finish', { token: linkIn(m) }) : c.okay('POST', 'login_finish', { req: s.req, code: codeIn(m) });
  };
  const a = someone('src'), made = await signUp(a, 'group:nebinger');
  eq(made.new, true); eq(made.source, 'group', 'the page is told the word, for its own count'); excludes(JSON.stringify(made), 'nebinger', 'and not the school');
  deepEq(came(site, a), ['group', 'nebinger']);
  // The link in the email, opened on another device, carries what the first page said.
  const b = someone('src'); await signUp(b, 'flyer', 'link'); deepEq(came(site, b), ['flyer', '']);
  // Off the list, a school with no page here, nothing said, and something that isn't a word at all.
  const c = someone('src'); eq((await signUp(c, 'homescreen')).source, 'direct'); deepEq(came(site, c), ['direct', '']);
  const d = someone('src'); await signUp(d, 'email:dates'); deepEq(came(site, d), ['email', ''], 'a campaign that is no school is dropped');
  const e = someone('src'); await signUp(e, undefined); deepEq(came(site, e), ['direct', '']);
  const f = someone('src'); await signUp(f, "group:x' OR 1=1 --<b>"); deepEq(came(site, f), ['direct', '']);
  // Signing in again from another link changes nothing, and isn't told as a source.
  site.unthrottleIp();
  const again = await signUp(a, 'captain:meredith'); eq(again.new, false); ok(!('source' in again)); deepEq(came(site, a), ['group', 'nebinger']);
  // With Google.
  const g = `src${Date.now().toString(36)}@gmail.com`, claims = { aud: JSON.parse(fs.readFileSync(path.join(site.copy, 'site.config.json'), 'utf8')).groups.googleClientId, iss: 'https://accounts.google.com', exp: String(Math.floor(Date.now() / 1000) + 600), email: g, email_verified: 'true', given_name: 'Gil', family_name: 'Test' };
  const cred = `src.${Date.now().toString(36)}.google`; google.allow(cred, claims);
  eq((await api().okay('POST', 'login_google', { credential: cred, next: 'account', source: 'social' })).source, 'social'); deepEq(came(site, g), ['social', '']);
  // What the sign-in email's row keeps is the cleaned word, never what was typed.
  const h = someone('src'); await api().okay('POST', 'login_start', { email: h, source: '<script>alert(1)</script>' });
  eq(site.sql(`SELECT source FROM logins WHERE email = '${h}'`)[0].source, 'direct');
  // The page counts them, and says which school's link.
  const p = await read(site);
  for (const [k, n] of [['group', 1], ['flyer', 1], ['email', 1], ['social', 1], ['direct', 3]]) { const [w, m, ever] = p.source(k); ok(w >= n && m >= w && ever >= m, `${k}: ${[w, m, ever]}`); }
  matches(p.html, /id="came-schools">From a link for one school, in the last 30 days: [^<]*Nebinger \(\d+\)/);
  // An older one leaves the week and the month, and stays in the total.
  const was = p.source('flyer'); age(site, b, 45); const now = (await read(site)).source('flyer');
  deepEq(now, [was[0] - 1, was[1] - 1, was[2]]);
});

test('a kept or changed plan puts the day on the account and nothing else; families are households, a manager’s follow isn’t one, and thirty days is thirty days', async (ctx) => {
  const { site } = ctx, api = () => ctx.api(), { entry } = pickupPair(), S = 'meredith';
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
  const day = who => site.sql(`SELECT planned FROM users WHERE email = '${who}'`)[0].planned;
  const base = await read(site), b0 = base.school(S);
  // Two co-parents with the school saved: two accounts saved it, one family planned.
  const pat = api().as(someone('num'), 'Pat', 'Lee'), dana = api().as(someone('num'), 'Dana', 'Lee');
  for (const x of [pat, dana]) { await x.okay('POST', 'school_save', { school: S }); eq(day(x.email), '', 'saving a school is no plan'); }
  await pat.okay('POST', 'coparent_invite', { email: dana.email }); await dana.okay('POST', 'coparent_accept', { keep: 'theirs' });
  const w = await pat.okay('POST', 'week_save', { week: { name: 'Sam', now: { ...empty(), mon: [entry] }, next: empty() } });
  eq(day(pat.email), today); eq(day(dana.email), '', 'the one who planned');
  let p = await read(site), b1 = p.school(S);
  eq(b1.saved, b0.saved + 2); eq(b1.planned, b0.planned + 1); eq(p.active, base.active + 1);
  // A page sends its kept week along when it is only opened, and says so: that is no plan. One that changed is.
  const send = more => dana.okay('POST', 'sync', { weeks: [{ id: w.week.id, name: 'Sam', now: { ...empty(), tue: [entry] }, next: empty() }], ...more });
  await send({}); eq(day(dana.email), ''); await send({ changed: false }); eq(day(dana.email), '', 'looking at a kept week isn’t planning');
  await send({ changed: true }); eq(day(dana.email), today, 'a change counts as planning');
  p = await read(site); eq(p.school(S).planned, b0.planned + 1, 'still one family'); eq(p.active, base.active + 1);
  // A sync with no kept week in it, and reading the profile, are no plan.
  const kim = api().as(someone('num'), 'Kim', 'Roe'); await kim.okay('POST', 'sync', { weeks: [], changed: true }); await kim.okay('GET', 'profile'); eq(day(kim.email), '');
  await kim.okay('POST', 'daysoff_save', { daysoff: { y: schoolYearStart(), kids: [{ name: 'Rae', d: { [upcomingDaysOff()[0]]: 'home' } }] } }); eq(day(kim.email), today, 'a days-off plan is one');
  const { season, ids: camp } = twoCamps(), lou = api().as(someone('num'), 'Lou', 'Ray'); await lou.okay('POST', 'summer_save', { summer: { y: season, kids: [{ name: 'Bo', w: { [`${season}-06-22`]: [camp[0]] } }] } }); eq(day(lou.email), today, 'and so is a summer');
  const eve = api().as(someone('num'), 'Eve', 'Orr'); await eve.okay('POST', 'event_add', { id: OPEN.id, test_evday: TODAY }); eq(day(eve.email), today, 'and an event put on My kids’ calendar (step B3)');
  // Following: the school's dates, its Sunday email, both one account.
  const f0 = (await read(site)), jo = api().as(someone('num'), 'Jo', 'Fay');
  await jo.okay('POST', 'follow', { key: 's:' + S, on: true }); await jo.okay('POST', 'follow', { key: 'w:' + S, on: true });
  let f1 = await read(site); eq(f1.school(S).follows, f0.school(S).follows + 1); eq(f1.active, f0.active + 1); eq(f1.school(S).saved, f0.school(S).saved, 'a follow is no saved school');
  // A program manager's follow is no family's; a plan of theirs is.
  const mgr = api().as(someone('num'), 'Max', 'Hill', 'managers'); await mgr.okay('POST', 'follow', { key: 's:' + S, on: true });
  let f2 = await read(site); eq(f2.active, f1.active); eq(f2.school(S).follows, f1.school(S).follows + 1);
  await mgr.okay('POST', 'week_save', { week: { name: 'Ty', now: { ...empty(), mon: [entry] }, next: empty() } }); eq((await read(site)).active, f1.active + 1);
  // Twenty-nine days ago is in, thirty is out.
  age(site, jo.email, 29); eq((await read(site)).active, f1.active + 1); age(site, jo.email, 31); eq((await read(site)).active, f1.active);
  for (const x of [pat, dana]) age(site, x.email, 31);
  p = await read(site); eq(p.active, base.active + 4, 'only Kim’s family, Lou’s, Eve’s and the manager’s are left'); eq(p.school(S).planned, b0.planned); eq(p.school(S).saved, b0.saved + 2, 'a saved school doesn’t run out');
  // The day counting began is kept once: a plan's day is written over, so it can't say it.
  const since = site.sql("SELECT v FROM meta WHERE k = 'numbers_since'")[0].v; matches(since, /^20\d\d-\d\d-\d\d$/);
  const said = new Date(since + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  includes(p.html, `Plans have been counted since ${said}.`); includes(p.html, `>Since ${said}</th>`); ok(site.sql("SELECT MIN(planned) AS d FROM users WHERE planned != ''")[0].d < since, 'though a plan’s day is older here');
  // Gone with the account.
  await pat.okay('POST', 'delete_account');
  eq(site.sql(`SELECT COUNT(*) AS n FROM users WHERE email = '${pat.email}'`)[0].n, 0); eq((await read(site)).school(S).saved, b0.saved + 1);
});

test('the ladder: a school stands on the last step it reached with none missed below, captains are passed over until there are some, and claims and reviews come from the programs on its page', async ({ site, api }) => {
  const src = fs.readFileSync(path.join(ROOT, 'src/server/edit-schools.php'), 'utf8');
  const code = src.slice(src.indexOf('const LADDER'), src.indexOf('// ---------- the counts')), at = r => JSON.parse(execFileSync('php', ['-r', `${code}; $a = school_ladder(json_decode($argv[1], true)); echo json_encode(array($a, ladder_next($a[1], $a[2])));`, JSON.stringify(r)], { encoding: 'utf8' }));
  const r = (saved, claimed, reviews, captains = null) => at({ saved, captains, claimed, reviews });
  deepEq(r(0, 0, 0), [[1, 2, 10], '10 more accounts']); deepEq(r(9, 4, 9), [[1, 2, 1], '1 more account'], 'a claim and reviews don’t jump the step below');
  deepEq(r(10, 0, 0), [[2, 4, 1], 'a claimed listing']); deepEq(r(10, 1, 0), [[4, 5, 3], '3 more reviews']); deepEq(r(25, 2, 2), [[4, 5, 1], '1 more review']); deepEq(r(10, 1, 3), [[5, 0, 0], 'Top of the ladder']);
  deepEq(r(10, 1, 3, 0), [[2, 3, 1], 'a captain'], 'once captains are counted, having none holds a school at step 2'); deepEq(r(10, 1, 3, 1), [[5, 0, 0], 'Top of the ladder']);
  // On the page: a claim at a program moves every school whose page it is on, however it serves it.
  const taken = new Set(site.sql('SELECT listing FROM claims').map(c => c.listing)), p = programs().filter(x => Object.keys(x.schools || {}).length > 1 && !taken.has('p:' + x.id)).at(-1), ids = Object.keys(p.schools);
  const before = await read(site), owner = pages(site, site.adminCookie()), who = someone('lad'); site.seed(who, 'Lee', 'Marlow');
  includes(decodeURIComponent((await owner.post('claims/', { csrf: csrf((await owner.get('claims/')).html), do: 'claim_grant', email: who, listing: 'p:' + p.id })).to), 'now holds');
  const after = await read(site);
  for (const id of ids) { eq(after.school(id).claimed, before.school(id).claimed + 1, id); eq(after.school(id).serve, programs().filter(x => x.schools && x.schools[id]).length); }
  // Ten accounts that saved it take a school with a claimed listing to step 4, past the captain's.
  const id = ids.find(x => after.school(x).saved < 10); eq(after.school(id).step, 1); eq(after.school(id).next, `${10 - after.school(id).saved} more ${after.school(id).saved === 9 ? 'account' : 'accounts'}`);
  for (let i = after.school(id).saved; i < 10; i++) await api().as(someone('lad' + i), 'Ann', 'Poe').okay('POST', 'school_save', { school: id });
  const up = await read(site), row = up.school(id); eq(row.saved, 10); eq(row.step, 4); eq(row.next, '3 more reviews');
  const first = /<tr data-school="([^"]+)"/.exec(up.html)[1]; eq(up.school(first).step, 4, 'the furthest up come first');
  eq([...up.html.matchAll(/<tr data-school="/g)].length, schools().length, 'every school with a page');
  const dated = schools().find(s => s.added), undated = schools().find(s => !s.added); matches(up.school(dated.id).added, /^[A-Z][a-z]{2} \d{1,2}, 20\d\d$/); if (undated) matches(up.school(undated.id).added, /^Before Oct 10, 2026$/);
  includes(up.html, 'captains aren’t on the site, so this step is passed over');
});

test('By school opens with Numbers and nothing else, is quiet and out of search engines, names nobody, and its number is the first line of the morning summary', async ({ site, api, mail }) => {
  const owner = pages(site, site.adminCookie()), t = Date.now().toString(36), mk = `num-mkt-${t}@example.test`, cr = `num-cre-${t}@example.test`;
  const add = async (email, name, preset) => { fs.rmSync(path.join(site.dir, 'phillyafterschool-people-write.json'), { force: true }); await owner.post('people/', { csrf: csrf((await owner.get('people/')).html), do: 'add', email, name, preset }); };
  try {
    await add(mk, 'Mia', 'marketing'); await add(cr, 'Cy', 'creative');
    const M = await pages(site, 'pas_s=' + site.seed(mk, 'Mia').sid).get(PAGE), C = await pages(site, 'pas_s=' + site.seed(cr, 'Cy').sid).get(PAGE), out = await pages(site, '').get(PAGE), plain = await pages(site, 'pas_s=' + site.seed(someone('num'), 'Al').sid).get(PAGE);
    eq(M.status, 200); includes(M.html, '<h1>Numbers by school</h1>'); includes(M.html, 'content="noindex"');
    eq(C.status, 303); eq(new URL(C.to, `${site.base}/edit/${PAGE}`).pathname, '/edit/home/', 'on the team without Numbers: the admin home'); eq(C.html, '');
    for (const x of [out, plain]) { eq(x.status, 303); excludes(x.html, 'data-school'); }
    // Its links, from one level further down than the other admin pages: the side menu, the stylesheet and a school.
    const at = h => new URL(h, `${site.base}/edit/${PAGE}`).pathname;
    for (const h of [...M.html.matchAll(/<a href="([^"]+)"(?: aria-current="page")?><span class="adm-name">/g)].map(m => m[1])) matches(at(h), /^\/edit\/([a-z]+\/)?(schools\/)?$/);
    matches(M.html, /<a href="[^"]*" aria-current="page"><span class="adm-name">By school<\/span>/);
    for (const re of [/<link rel="stylesheet" href="([^"?]+)/g, /<tr data-school="[^"]+"><th scope="row"><a href="([^"]+)"/g]) for (const m of [...M.html.matchAll(re)].slice(0, 5)) eq((await fetch(site.base + at(m[1]))).status, 200, m[1]);
    // Nobody is in it: no address of any account, and no name anyone gave.
    for (const u of site.sql("SELECT email, last FROM users WHERE email LIKE '%@example.test'")) { excludes(M.html, u.email); }
    excludes(M.html, '@example'); excludes(M.html, 'googletagmanager'); excludes(M.html, 'klaviyo'); excludes(M.html, '<form');
    includes((await owner.get('stats/')).html, 'href="schools/">Numbers by school</a>');
  } finally { site.dropEditors('num-'); }
  site.unmeta('summary_day'); mail.clear();
  eq((await api().okay('POST', 'push_run', { summary_go: true, summary_mode: 'on', summary_today: '2033-03-04', summary_clock: '07:42' })).summary.state, 'sent');
  const m = await mail.waitFor('contact@phillyafterschool.org', /this morning/), n = (await read(site)).active;
  includes(m.TextBody, `The number to watch\n- ${n} ${n === 1 ? 'family' : 'families'} planned or followed something in the last 30 days. `); includes(m.TextBody, '/edit/stats/schools/');
  ok(m.TextBody.indexOf('The number to watch') < m.TextBody.indexOf('Published yesterday'), 'before everything else');
  site.unmeta('summary_day');
});

test('a days-off plan or a summer that says it hasn’t changed is saved and leaves the day alone; only a plain false does, so a page that doesn’t say, and a tick on the To do page, count as they did', async ({ api, site }) => {
  const rae = api().as(someone('num'), 'Rae', 'Fox'), day = () => site.sql(`SELECT planned FROM users WHERE email = '${rae.email}'`)[0].planned, { season, ids } = twoCamps(), [d1, d2] = upcomingDaysOff();
  const plans = [['daysoff', d => ({ y: schoolYearStart(), kids: [{ name: 'Bo', d }] }), { [d1]: 'home' }, { [d1]: 'home', [d2]: 'away' }, k => k.d], ['summer', w => ({ y: season, kids: [{ name: 'Bo', w }] }), { [`${season}-06-22`]: [ids[0]] }, { [`${season}-06-22`]: ['home'] }, k => k.w]];
  for (const [field, plan, first, then, picks] of plans) {
    const save = async (p, more = {}) => { const r = await rae.okay('POST', field + '_save', { [field]: plan(p), ...more }); deepEq(picks(r[field].kids[0]), p, field + ': saved either way'); return day(); };
    if (field === 'daysoff') eq(await save(first, { changed: false }), '', 'nothing planned yet, and still nothing');
    const today = await save(first); matches(today, /^\d{4}-\d\d-\d\d$/);
    for (const more of [{ changed: false }, {}, { changed: true }, { changed: null }, { changed: 0 }, { changed: '' }, { changed: 'false' }]) { age(site, rae.email, 40); const was = day(); eq(await save(then, more), more.changed === false ? was : today, field + ' ' + JSON.stringify(more)); }
  }
});
