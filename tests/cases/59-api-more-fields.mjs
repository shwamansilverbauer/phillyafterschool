// More of the listing in the manager's own tools (step M2): a manager sets a program's weekend classes, sign-up dates,
// sign-up link, next term and day-off camp dates, and a camp's weeks, hours, care, price and sign-up dates
// (listing_more). Each value is written in the data's own shape and words. From a claim at the program's own domain a
// save opens a manager-edit- pull request the gate confirms (told_check); from any other claim, with weekend classes
// added to a listing that had none, or a word the text rules catch, it waits for the owner as a reading the manager
// already confirmed, with Apply. The tests use the hidden test listing, claims on four real listings made in the test
// database only, and the stand-in GitHub (a sign-up page is a file under links/ there), so no real program, repository
// or inbox is touched.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { test, ok, eq, includes, excludes, matches, deepEq, ROOT } from '../lib/harness.mjs';

const FREE = 'p:test-listing-free';                       // claimDomain joshsilverbauer.com; signs up online; no weekend classes
const MADE = 'p:made-institute-sunday-sewing';            // Sunday classes and no weekday program (made-institute.com)
const PAC = 'p:philly-art-center-qv';                     // camps on days off (phillyartcenter.com); its dates are each test's own, by ownDates()
const PAC_CAMP = 'c:philly-art-center';                   // a summer camp with one range of weeks and no "runs" (the same domain)
const MJ_CAMP = 'c:mister-johns-music-camp';              // a camp whose weeks are "runs" (misterjohnsmusic.com)
const fakeKey = () => ['github', 'pat', 'n'.repeat(48)].join('_');   // key-shaped, made here: nothing in the repository looks like a token
const withKey = site => fs.writeFileSync(path.join(site.dir, 'phillyafterschool-github.key'), fakeKey() + '\n');
const noKey = site => { for (const f of ['phillyafterschool-github.key', 'phillyafterschool-github-check.json', 'phillyafterschool-claims-write.json']) fs.rmSync(path.join(site.dir, f), { force: true }); };
const dataFile = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const program = id => dataFile('data/programs.json').find(p => p.id === id);
const camp = id => dataFile('data/camps.json').camps.find(c => c.id === id);
const testListing = () => dataFile('data/test-listings.json').find(p => 'p:' + p.id === FREE);
// main as the stand-in repository holds it: the listing the test changes, beside another left alone.
const seedPrograms = (github, ...recs) => github.repo.put('data/programs.json', JSON.stringify([{ id: 'someone-else', name: 'Someone Else', hours: 'x', cost: 'y', what: 'z' }, ...recs], null, 2) + '\n');
const seedCamps = (github, ...recs) => { const f = dataFile('data/camps.json'); github.repo.put('data/camps.json', JSON.stringify({ season: f.season, checked: f.checked, camps: recs }, null, 1) + '\n'); };
// Days as the site's own server counts them (its clock, in Philadelphia), so the tests hold whenever they run.
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
const plus = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const md = (iso, year = false) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', ...(year ? { year: 'numeric' } : {}), timeZone: 'UTC' });
const mondayOf = iso => plus(iso, -((new Date(iso + 'T12:00:00Z').getUTCDay() + 6) % 7));
const lastEdit = (site, key) => site.sql(`SELECT id, status, pr, sum, body FROM edits WHERE listing = '${key}' AND kind = 'fields' ORDER BY id DESC LIMIT 1`)[0];
const more = (who, listing, part, body) => who.okay('POST', 'listing_more', { listing, part, ...body });
const refused = (who, listing, part, body, error) => who.fails('POST', 'listing_more', { listing, part, ...body }, error);
const mine = async (who, key) => (await who.okay('GET', 'claims')).claims.find(c => c.listing === key);
// The pull request an edit opened: its branch, the record as the branch has it, and the evidence. The gate's sum of the
// evidence is the one the site holds, and told_check says yes for those values only.
async function opened(api, site, github, key, edit) {
  const branch = github.pulls[edit.pr].head.ref;
  ok(branch.startsWith(`manager-edit-${key.slice(2)}-${edit.id}`), branch);
  const file = key[0] === 'c' ? 'data/camps.json' : 'data/programs.json';
  const doc = JSON.parse(github.repo.read(file, branch));
  const rec = (key[0] === 'c' ? doc.camps : doc).find(x => x.id === key.slice(2));
  const ev = JSON.parse(github.repo.read(`evidence/${branch}.json`, branch)).items[0];
  eq(ev.kind, 'told'); eq(ev.edit, +edit.id); eq(ev.listing, key);
  const g = await import('../../scripts/gate.mjs');
  const sum = crypto.createHash('sha256').update(g.toldLines(+edit.id, key, ev.fields)).digest('hex');
  eq(sum, edit.sum, 'the gate words the values as the site did');
  let c = await api().okay('GET', 'told_check', `id=${edit.id}&listing=${encodeURIComponent(key)}&sum=${sum}`);
  ok(c.known && c.match && c.verified, 'told_check says yes for those values');
  c = await api().okay('GET', 'told_check', `id=${edit.id}&listing=${encodeURIComponent(key)}&sum=${'2'.repeat(64)}`);
  ok(c.known && !c.match, 'and no for any others');
  const told = rec.told.at(-1);
  eq(told.by, 'program manager'); eq(told.how, 'from its listing tools');
  return { branch, rec, ev, told, text: github.repo.read(file, branch), pr: github.pulls[edit.pr] };
}
function edPage(site, where, cookie = site.adminCookie()) {
  const get = async () => { const r = await fetch(`${site.base}/edit/${where}/`, { headers: { Cookie: cookie }, redirect: 'manual' }); return { status: r.status, html: await r.text() }; };
  const post = async body => { const r = await fetch(`${site.base}/edit/${where}/`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(body).toString(), redirect: 'manual' }); return { status: r.status, said: decodeURIComponent((r.headers.get('location') || '').replace(/^.*?said=/, '')) }; };
  const csrf = h => /name="csrf" value="([0-9a-f]{64})"/.exec(h)[1];
  return { get, post, csrf };
}
// A listing with the dates a test needs, in a copy of its own. The real one's pass, and the monthly check takes them out.
// The record goes to main in the stand-in GitHub, as any does; what the listing has now comes from the build, in the
// accounts API's settings, so the same dates go in a copy of that file, and this account's calls go to the copy. (A file
// of its own, because PHP can hold a rewritten one for a second or two.) Gives back what takes the copy away.
function ownDates(site, who, rec) {
  const name = `api-own-${rec.id}.php`, file = path.join(site.pub, 'groups', name);
  fs.writeFileSync(file, site.read('groups/api.php').replace(/^(\$CFG = json_decode\(')(.*)(', true\);)$/m, (_, a, text, z) => {
    const cfg = JSON.parse(text.replace(/\\(['\\])/g, '$1'));
    Object.assign(cfg.listings['p:' + rec.id].x, { dates: rec.register.dates, off: rec.daysOff.dates });
    return a + JSON.stringify(cfg).replace(/['\\]/g, '\\$&') + z;
  }));
  who.raw = async (method, action, body, { query = '' } = {}) => {
    const r = await fetch(`${site.base}/groups/${name}?action=${action}${query ? '&' + query : ''}`, { method, headers: who.headers(), body: method === 'POST' ? JSON.stringify(body || {}) : undefined });
    const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch (e) { /* not json */ }
    return { status: r.status, body: json, text };
  };
  return () => fs.rmSync(file, { force: true });
}
const drop = async (who, ...keys) => { for (const k of keys) await who.okay('POST', 'claim_drop', { listing: k }).catch(() => {}); };

test('more fields (step M2): each listing says what it has now, a program and a camp', async ({ api }) => {
  const t = Date.now().toString(36);
  const m = api().as(`moff${t}@joshsilverbauer.com`, 'Robin', 'Vale');
  const c = api().as(`moffc${t}@misterjohnsmusic.com`, 'Pat', 'Lee');
  try {
    await m.okay('POST', 'claim_add', { listing: FREE });
    await c.okay('POST', 'claim_add', { listing: MJ_CAMP });
    // What each listing has now, the site's day, and whether it runs a weekday program.
    const f = (await mine(m, FREE)).fields;
    ok(f.now, 'the listing tools’ fields');
    eq(f.more.wd, 1); eq(f.more.wk, null); eq(f.more.how, 'online'); eq(f.more.off, null); eq(f.today, today());
    const cf = (await mine(c, MJ_CAMP)).fields;
    eq(cf.camp, true); ok(cf.live, 'a claim at the camp’s own domain goes on by itself');
    deepEq(cf.more.runs, camp(MJ_CAMP.slice(2)).runs); eq(cf.more.weekly, camp(MJ_CAMP.slice(2)).weekly);
  } finally { await drop(m, FREE); await drop(c, MJ_CAMP); }
});

test('more fields: weekend classes from a claim at the program’s own domain, written as the data writes them (each class’s times and ages, a session with its days off, the price) in a pull request the gate confirms; a weekend-only listing is told it has no weekday program; and each refusal', async ({ api, site, github }) => {
  const t = Date.now().toString(36);
  withKey(site);
  seedPrograms(github, program(MADE.slice(2)));
  const m = api().as(`mwk${t}@made-institute.com`, 'Robin', 'Vale');
  try {
    eq((await m.okay('POST', 'claim_add', { listing: MADE })).status, 'ok');
    const f = (await mine(m, MADE)).fields;
    eq(f.more.wd, 0, 'Sunday classes and no weekday program'); ok(f.more.wk && f.more.wk.days.includes('sun'));
    ok(f.live);
    const two = { sun: [{ from: '10:00', to: '12:00', ages: '6 to 10' }, { from: '14:00', to: '16:00', ages: '11 and up' }] };
    // Refusals, each with a sentence and nothing sent.
    await refused(m, MADE, 'weekend', { days: [] }, 'days');
    await refused(m, MADE, 'weekend', { days: ['sun'], classes: { sun: [{ from: '10:00', to: '12:00' }, { from: '14:00', to: '16:00' }] } }, 'classes');
    await refused(m, MADE, 'weekend', { days: ['sun'], classes: { sun: [{ from: '12:00', to: '10:00' }] } }, 'classes');
    await refused(m, MADE, 'weekend', { days: ['sun'], sessions: [{ name: 'Fall', first: plus(today(), -90), last: plus(today(), -1) }] }, 'sessions');
    await refused(m, MADE, 'weekend', { days: ['sun'], sessions: [{ name: 'Spring', first: plus(today(), 40), last: plus(today(), 80), off: [plus(today(), 90)] }] }, 'sessions');
    await refused(m, MADE, 'weekend', { days: ['sun'], sessions: [{ first: plus(today(), 40), last: plus(today(), 80) }] }, 'sessions');
    await refused(m, MADE, 'weekend', { days: ['sun'], cost: '$600, pay at www.example.com' }, 'cost');
    await refused(m, MADE, 'weekend', { days: ['sun'] }, 'same');
    eq(site.sql(`SELECT COUNT(*) AS n FROM edits WHERE listing = '${MADE}'`)[0].n, 0, 'nothing was sent');
    // The change: two Sunday classes with their ages, one session with two days off, a new price.
    const s1 = plus(today(), 40), s2 = plus(today(), 120), o1 = plus(today(), 54), o2 = plus(today(), 75);
    const y = s1.slice(0, 4) !== s2.slice(0, 4);
    const r = await more(m, MADE, 'weekend', { days: ['sun'], classes: two, sessions: [{ name: 'Spring session', first: s1, last: s2, off: [o2, o1] }], cost: '$650 for the 11-session term.' });
    ok(r.live, 'it went in a pull request'); eq(r.why, '');
    const edit = lastEdit(site, MADE);
    eq(edit.status, 'pr'); ok(+edit.pr > 0);
    const o = await opened(api, site, github, MADE, edit);
    const term = `Spring session: ${md(s1, y)} to ${md(s2, y)}, with no class ${md(o1, y)} or ${md(o2, y)}.`;
    eq(o.rec.weekend.times.sun, '10 am to noon (ages 6 to 10), 2 to 4 pm (ages 11 and up)');
    eq(o.rec.weekend.term, term); eq(o.rec.weekend.cost, '$650 for the 11-session term.');
    eq(o.rec.weekend.summary, program(MADE.slice(2)).weekend.summary, 'what wasn’t sent stays');
    deepEq(o.rec.weekend.days, ['sun']); eq(o.rec.weekend.url, program(MADE.slice(2)).weekend.url);
    deepEq(o.told.fields, ['weekend.times', 'weekend.term', 'weekend.cost'], 'only what changed');
    includes(o.told.says, 'Weekend term: ' + term.replace(/\.$/, '') + '.');
    eq(o.text, JSON.stringify(JSON.parse(o.text), null, 2) + '\n', 'the repository’s own layout');
    for (const x of [o.pr.title, o.pr.body, o.text]) { excludes(x, m.email); excludes(x, 'Robin'); }
    eq(site.sql(`SELECT state FROM queue_items WHERE id = 'e${edit.id}'`)[0].state, 'waiting', 'it waits for its pull request, like the listing tools’ edits');
  } finally { await drop(m, MADE); noKey(site); }
});

test('more fields: sign-up dates with their kinds (the ones gone by kept), the sign-up link checked for where it points and that it opens for anyone, and when next term’s sign-ups open', async ({ api, site, github }) => {
  const t = Date.now().toString(36);
  withKey(site);
  // One sign-up date gone by, which a save keeps, and one still ahead, which the manager's own list takes the place of.
  const pac = program(PAC.slice(2));
  pac.register.dates = [{ date: plus(today(), -25), label: 'Last day to change a fall registration', kind: 'last' }, { date: plus(today(), 30), label: 'Spring sign-ups open', kind: 'open' }];
  seedPrograms(github, pac, testListing());
  const p = api().as(`mdates${t}@phillyartcenter.com`, 'Pat', 'Lee');
  const m = api().as(`mlink${t}@joshsilverbauer.com`, 'Robin', 'Vale');
  const away = ownDates(site, p, pac);
  try {
    eq((await p.okay('POST', 'claim_add', { listing: PAC })).status, 'ok');
    eq((await m.okay('POST', 'claim_add', { listing: FREE })).status, 'ok');
    // Sign-up dates: a past day, a kind not among the four, and a date with no words: refused, then taken.
    const d1 = plus(today(), 20), d2 = plus(today(), 45);
    await refused(p, PAC, 'dates', { dates: [{ date: plus(today(), -1), kind: 'open', label: 'Spring' }] }, 'dates');
    await refused(p, PAC, 'dates', { dates: [{ date: d1, kind: 'deadline', label: 'Spring' }] }, 'dates');
    await refused(p, PAC, 'dates', { dates: [{ date: d1, kind: 'open', label: 'Call 215-555-0100 to sign up' }] }, 'dates');
    let r = await more(p, PAC, 'dates', { dates: [{ date: d2, kind: 'last', label: 'Spring 2027 registration closes' }, { date: d1, kind: 'early', label: '' }] });
    ok(r.live);
    let o = await opened(api, site, github, PAC, lastEdit(site, PAC));
    const gone = pac.register.dates.filter(d => d.date < today());
    ok(gone.length, 'the fixture listing has a sign-up date gone by');
    deepEq(o.rec.register.dates, [...gone, { date: d1, label: 'The lower price ends', kind: 'early' }, { date: d2, label: 'Spring 2027 registration closes', kind: 'last' }], 'the ones gone by kept as they were, the new in date order, a date with no words given its kind’s');
    includes(o.told.says, 'Sign-up dates:'); includes(o.told.says, 'a lower price ends');
    // The sign-up link: off the listing's site, not https, no page there, a sign-in page: refused. On its site: taken.
    await refused(m, FREE, 'link', { url: 'https://elsewhere.example/sign-up' }, 'url');
    await refused(m, FREE, 'link', { url: 'http://joshsilverbauer.com/sign-up' }, 'url');
    const none = await m.post('listing_more', { listing: FREE, part: 'link', url: `https://joshsilverbauer.com/nothing-${t}` });
    eq(none.body.error, 'url'); includes(none.body.message, 'doesn’t open');
    github.repo.put(`links/joshsilverbauer.com/account/login`, '<p>Sign in</p>');
    const login = await m.post('listing_more', { listing: FREE, part: 'link', url: 'https://joshsilverbauer.com/account/login' });
    eq(login.body.error, 'url'); includes(login.body.message, 'sign in');
    github.repo.put(`links/joshsilverbauer.com/sign-up-${t}`, '<p>Sign up for spring</p>');
    r = await more(m, FREE, 'link', { url: `https://joshsilverbauer.com/sign-up-${t}` });
    ok(r.live);
    o = await opened(api, site, github, FREE, lastEdit(site, FREE));
    eq(o.rec.register.url, `https://joshsilverbauer.com/sign-up-${t}`); eq(o.rec.register.how, 'online');
    // A sign-up service the site knows (signupHosts) is fine too.
    github.repo.put(`links/philly.hisawyer.com/schedule-${t}`, '<p>Classes</p>');
    ok((await more(m, FREE, 'link', { url: `https://philly.hisawyer.com/schedule-${t}` })).live);
    // When next term's sign-ups open: from a term's name and a day, in the site's sentence.
    const nd = plus(today(), 60);
    await refused(m, FREE, 'next', { term: 'Fall 2027', date: plus(today(), -3) }, 'date');
    await refused(m, FREE, 'next', { term: '', date: nd }, 'term');
    r = await more(m, FREE, 'next', { term: 'Fall 2027', date: nd });
    o = await opened(api, site, github, FREE, lastEdit(site, FREE));
    eq(o.rec.register.nextTerm, `Sign-ups for Fall 2027 open ${md(nd, true)}.`);
    deepEq(o.told.fields, ['register.nextTerm']);
    // A listing families sign up for another way (by getting in touch) can't set a link: that change goes to a person.
    const other = api().as(`mhow${t}@martialposture.com`, 'Sam', 'Reed');
    await other.okay('POST', 'claim_add', { listing: 'p:martial-posture' });
    eq((await mine(other, 'p:martial-posture')).fields.more.how, 'contact');
    await refused(other, 'p:martial-posture', 'link', { url: 'https://martialposture.com/sign-up' }, 'url');
    await drop(other, 'p:martial-posture');
  } finally { await drop(p, PAC); await drop(m, FREE); away(); noKey(site); }
});

test('more fields: day-off camp dates ticked from the District’s days off ahead, any other day the listing has kept; a listing with no camps on days off is refused', async ({ api, site, github }) => {
  const t = Date.now().toString(36);
  withKey(site);
  // The District's weekdays off ahead, as data/days-off.json gives them.
  const cal = dataFile('data/days-off.json'), ahead = [];
  for (const d of cal.days) for (let x = d.date; x <= (d.end || d.date); x = plus(x, 1)) { const w = new Date(x + 'T12:00:00Z').getUTCDay(); if (w >= 1 && w <= 5 && x >= today()) ahead.push(x); }
  ahead.sort();
  // Camps on the first two of them, and on two days the District doesn't offer: one gone by and one still ahead.
  let other = plus(today(), 10); while (ahead.includes(other)) other = plus(other, 1);
  const pac = program(PAC.slice(2));
  pac.daysOff.dates = [plus(today(), -20), other, ...ahead.slice(0, 2)].sort();
  seedPrograms(github, pac);
  const p = api().as(`moffd${t}@phillyartcenter.com`, 'Pat', 'Lee');
  const m = api().as(`moffn${t}@joshsilverbauer.com`, 'Robin', 'Vale');
  const away = ownDates(site, p, pac);
  try {
    await p.okay('POST', 'claim_add', { listing: PAC });
    await m.okay('POST', 'claim_add', { listing: FREE });
    await refused(m, FREE, 'off', { dates: [] }, 'off');
    const f = (await mine(p, PAC)).fields;
    deepEq(f.district.map(x => x[0]), ahead, 'the District’s days off ahead, each with its name');
    if (!ahead.length) return;   // the school year in data/days-off.json is over: nothing to tick until it moves on
    deepEq(f.more.off, pac.daysOff.dates);
    // Tick the ones it has, and one more (or take one off when it has them all).
    const has = ahead.filter(d => pac.daysOff.dates.includes(d)), add = ahead.find(d => !pac.daysOff.dates.includes(d));
    const ticks = add ? [...has, add] : has.slice(1);
    const r = await more(p, PAC, 'off', { dates: [...ticks, '2026-01-01', 'not a day'] });
    ok(r.live);
    const o = await opened(api, site, github, PAC, lastEdit(site, PAC));
    const kept = pac.daysOff.dates.filter(d => !ahead.includes(d));
    eq(kept.length, 2, 'the two days the District doesn’t offer');
    deepEq(o.rec.daysOff.dates, [...new Set([...kept, ...ticks])].sort(), 'only the District’s days ahead change; a day not offered is ignored');
    deepEq(o.told.fields, ['daysOff.dates']);
  } finally { await drop(p, PAC); await drop(m, FREE); away(); noKey(site); }
});

test('more fields: a camp’s weeks written as one range, and as runs and skips with a week off; its hours, care, price and sign-up dates; and the refusals', async ({ api, site, github }) => {
  const t = Date.now().toString(36);
  withKey(site);
  const pc = camp(PAC_CAMP.slice(2)), mj = camp(MJ_CAMP.slice(2));
  seedCamps(github, pc, mj);
  const c = api().as(`mcamp${t}@phillyartcenter.com`, 'Pat', 'Lee');
  const j = api().as(`mcampj${t}@misterjohnsmusic.com`, 'Sam', 'Reed');
  try {
    await c.okay('POST', 'claim_add', { listing: PAC_CAMP });
    await j.okay('POST', 'claim_add', { listing: MJ_CAMP });
    // The summer the manager moves the camp to. It has to differ from the one the real listing is on, or "season" isn't a
    // changed field: next summer, unless the camp has posted it already (Philly Art Center did on December 30, 2026);
    // then this summer before July, the one after from July on. Each falls inside the two years the site accepts.
    const y0 = +today().slice(0, 4);
    const Y = pc.season !== y0 + 1 ? y0 + 1 : today() < `${y0}-07-01` ? y0 : y0 + 2, first = `${Y}-06-14`, last = `${Y}-08-20`;
    await refused(c, PAC_CAMP, 'camp', { first: last, last: first }, 'weeks');
    await refused(c, PAC_CAMP, 'camp', { first: `${Y}-06-14`, last: `${Y + 1}-08-20` }, 'weeks');
    await refused(c, PAC_CAMP, 'camp', { first: plus(today(), -400), last: plus(today(), -300) }, 'weeks');
    await refused(c, PAC_CAMP, 'camp', { first, last, off: [`${Y}-09-06`] }, 'weeks');
    await refused(c, PAC_CAMP, 'camp', { from: '15:00', to: '09:00' }, 'hours');
    await refused(c, PAC_CAMP, 'camp', { weekly: 'four hundred' }, 'weekly');
    await refused(c, PAC_CAMP, 'camp', { extended: 'Email care@example.com for late pick-up' }, 'extended');
    await refused(c, PAC_CAMP, 'camp', { weekly: String(pc.weekly), cost: pc.cost }, 'same');
    // One range: the weeks line and the summer, and no "runs".
    let r = await more(c, PAC_CAMP, 'camp', { first, last, from: '09:00', to: '16:00', extended: 'Late care to 5:30 pm, $105 a week.', weekly: '450', cost: '$450 a week' });
    ok(r.live);
    let o = await opened(api, site, github, PAC_CAMP, lastEdit(site, PAC_CAMP));
    eq(o.rec.weeks, `June 14 to August 20, ${Y}`); eq(o.rec.season, Y); eq(o.rec.runs, undefined); eq(o.rec.skips, undefined);
    eq(o.rec.hours, '9 am to 4 pm'); eq(o.rec.extended, 'Late care to 5:30 pm, $105 a week.'); eq(o.rec.weekly, 450); eq(o.rec.cost, '$450 a week');
    eq(o.rec.what, pc.what, 'the rest as it was');
    eq(o.text, JSON.stringify(JSON.parse(o.text), null, 1) + '\n', 'one space, as data/camps.json keeps it');
    includes(o.told.says, 'Price a week: $450 a week.');
    // A week off: the line says so, and "runs" and "skips" carry it for the summer schedule.
    const off = mondayOf(`${Y}-07-06`);
    r = await more(c, PAC_CAMP, 'camp', { first, last, off: [plus(off, 2)] });
    o = await opened(api, site, github, PAC_CAMP, lastEdit(site, PAC_CAMP));
    eq(o.rec.weeks, `June 14 to August 20, ${Y}, no camp the week of ${md(off)}`);
    deepEq(o.rec.runs, [[first, last]]); deepEq(o.rec.skips, [off]);
    deepEq(o.told.fields, ['weeks', 'runs', 'skips', 'season']);
    // A camp whose weeks are "runs" gets them rewritten, so the old ones never outrank the new line.
    r = await more(j, MJ_CAMP, 'camp', { first, last });
    o = await opened(api, site, github, MJ_CAMP, lastEdit(site, MJ_CAMP));
    deepEq(o.rec.runs, [[first, last]]); eq(o.rec.weeks, `June 14 to August 20, ${Y}`);
    // A camp's own sign-up dates.
    const d1 = plus(today(), 25);
    r = await more(c, PAC_CAMP, 'dates', { dates: [{ date: d1, kind: 'open', label: `Summer ${Y} registration opens` }] });
    o = await opened(api, site, github, PAC_CAMP, lastEdit(site, PAC_CAMP));
    deepEq(o.rec.dates.filter(d => d.date === d1), [{ date: d1, label: `Summer ${Y} registration opens`, kind: 'open' }]);
    deepEq(o.told.fields, ['dates']);
  } finally { await drop(c, PAC_CAMP); await drop(j, MJ_CAMP); noKey(site); }
});

test('more fields that wait for the owner: a claim not at the program’s own domain, weekend classes added to a listing that had none, a word the text rules catch; never the queue run; Apply writes them to main, a new weekend block with its link and source', async ({ api, site, github, mail }) => {
  const t = Date.now().toString(36);
  withKey(site);
  seedPrograms(github, testListing(), program(MADE.slice(2)));
  const admin = site.adminCookie();
  const email = `mhand${t}@example.test`;
  const hand = api().as(email, 'Dana', 'Reyes');
  const own = api().as(`mown${t}@joshsilverbauer.com`, 'Robin', 'Vale');
  const made = api().as(`mword${t}@made-institute.com`, 'Sam', 'Reed');
  try {
    // A listing given by hand: not a claim at the program's own domain.
    const cl = edPage(site, 'claims', admin);
    await cl.post({ csrf: cl.csrf((await cl.get()).html), do: 'claim_grant', email, listing: FREE });
    const f = (await mine(hand, FREE)).fields;
    eq(f.live, false, 'the page says a person checks it first');
    mail.clear();
    const nd = plus(today(), 70);
    const r = await more(hand, FREE, 'next', { term: 'Spring 2027', date: nd });
    eq(r.live, false); eq(r.why, 'claim');
    const e = lastEdit(site, FREE);
    eq(e.status, 'new'); eq(+e.pr, 0);
    const rd = site.sql(`SELECT state, why, run, records FROM edit_readings WHERE edit_id = ${e.id}`)[0];
    eq(rd.state, 'confirmed'); eq(rd.why, 'claim'); eq(rd.run, 'listing-tools');
    eq(JSON.parse(rd.records)[0].new, `Sign-ups for Spring 2027 open ${md(nd, true)}.`);
    eq(site.sql(`SELECT state FROM queue_items WHERE id = 'e${e.id}'`)[0].state, 'held');
    matches((await mine(hand, FREE)).edits.find(x => x.id === +e.id).state, /^Confirmed: a person checks it next$/);
    const note = await mail.waitFor(site.admins[0], /A manager’s update waits for you/);
    includes(note.TextBody, 'confirmed, but the claim isn’t at the program’s own domain'); includes(note.TextBody, 'What the manager set in the listing’s tools'); includes(note.TextBody, 'Next term');
    // Never the queue run: the queue it writes leaves it out.
    await api().okay('POST', 'push_run', { queue_force: true });
    const open = JSON.parse(github.ops.read('queue/open.json') || '{"items":[]}');
    ok(!open.items.some(x => x.id === 'e' + e.id), 'not in queue/open.json');
    // Updates to approve: why it waits, the values, and Apply, which writes main in one commit.
    const up = edPage(site, 'updates', admin);
    let u = await up.get();
    includes(u.html, 'Waiting for you: confirmed, but the claim isn’t at the program’s own domain'); includes(u.html, '<dt>Next term</dt>'); includes(u.html, 'value="rb_apply"');
    const before = github.repo.commits.length;
    const ap = await up.post({ csrf: up.csrf(u.html), id: String(e.id), do: 'rb_apply' });
    includes(ap.said, 'Applied (commit');
    eq(github.repo.commits.length, before + 1); eq(github.repo.commits.at(-1).branch, 'main');
    let main = JSON.parse(github.repo.read('data/programs.json')).find(x => x.id === 'test-listing-free');
    eq(main.register.nextTerm, `Sign-ups for Spring 2027 open ${md(nd, true)}.`); eq(main.told.at(-1).how, 'from its update, applied on Updates to approve');
    excludes(JSON.stringify(main), email);
    // Weekend classes added to a listing that had none, from the program's own domain: a person adds them.
    await own.okay('POST', 'claim_add', { listing: FREE });
    await refused(own, FREE, 'weekend', { days: ['sat'], classes: { sat: [{ from: '09:00', to: '11:00' }] } }, 'summary');
    await refused(own, FREE, 'weekend', { days: ['sat'], summary: 'Saturday drumming for ages 8 to 12.' }, 'sessions');
    const r2 = await more(own, FREE, 'weekend', { days: ['sat'], summary: 'Saturday drumming for ages 8 to 12.', classes: { sat: [{ from: '09:00', to: '11:30', ages: '' }] }, cost: '$200 for the term.' });
    eq(r2.live, false); eq(r2.why, 'adds');
    const e2 = lastEdit(site, FREE);
    eq(+e2.pr, 0); eq(site.sql(`SELECT why FROM edit_readings WHERE edit_id = ${e2.id}`)[0].why, 'adds');
    u = await up.get();
    includes(u.html, 'Waiting for you: it adds weekend classes to a listing that had none');
    await up.post({ csrf: up.csrf(u.html), id: String(e2.id), do: 'rb_apply' });
    main = JSON.parse(github.repo.read('data/programs.json')).find(x => x.id === 'test-listing-free');
    deepEq(main.weekend.days, ['sat']); eq(main.weekend.times.sat, '9 to 11:30 am'); eq(main.weekend.summary, 'Saturday drumming for ages 8 to 12.'); eq(main.weekend.cost, '$200 for the term.');
    eq(main.weekend.url, main.website, 'the block the build needs: its link'); deepEq(main.weekend.sources, [{ label: 'Test Listing (Free), from the program', url: main.website }]);
    excludes(main.told.at(-1).fields.join(','), 'weekend.url', 'the told entry names only what the manager set');
    // A word the text rules catch, from the program's own domain: a person reads it first.
    await made.okay('POST', 'claim_add', { listing: MADE });
    const r3 = await more(made, MADE, 'weekend', { days: ['sun'], cost: `The best deal in the city, $600 a term (${t})` });
    eq(r3.live, false); eq(r3.why, 'words');
    includes((await up.get()).html, 'Waiting for you: the site’s text rules caught a word in it');
  } finally { await drop(hand, FREE); await drop(own, FREE); await drop(made, MADE); noKey(site); }
});

test('more fields: “Not quite” on a reading gives what the run read back for step M2’s fields, beside the manager’s own lines', async ({ api, site, github }) => {
  const t = Date.now().toString(36);
  withKey(site);
  seedPrograms(github, testListing());
  const m = api().as(`mfix${t}@joshsilverbauer.com`, 'Robin', 'Vale');
  try {
    await m.okay('POST', 'claim_add', { listing: FREE });
    const reading = async () => {
      await m.okay('POST', 'edit_add', { listing: FREE, body: 'Dates: Fall sign-ups open March 1.' });
      const id = +site.sql(`SELECT id FROM edits WHERE listing = '${FREE}' AND status = 'new' ORDER BY id DESC LIMIT 1`)[0].id;
      await api().okay('POST', 'push_run', { queue_force: true });
      const tag = `queue-more-${t}-${id}`;
      github.ops.put(`outcomes/${tag}.json`, JSON.stringify({ run: tag, items: [{ item: 'e' + id, listing: FREE, outcome: 'held' }] }));
      github.ops.put(`readings/${tag}.json`, JSON.stringify({ run: tag, items: [{ item: 'e' + id, listing: FREE, records: [{ path: 'register.nextTerm', old: null, new: 'Sign-ups for Fall 2027 open March 1, 2027.' }] }] }));
      await api().okay('POST', 'push_run', { queue_force: true });
      return id;
    };
    const id = await reading();
    const a = await m.okay('POST', 'readback_answer', { id, a: 'no' });
    ok(a.fixed); eq(a.values['register.nextTerm'], 'Sign-ups for Fall 2027 open March 1, 2027.'); includes(a.said, 'in your listing’s fields');
  } finally { await drop(m, FREE); noKey(site); }
});
