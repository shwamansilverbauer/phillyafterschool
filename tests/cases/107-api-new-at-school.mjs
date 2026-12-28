// What's new at a school, once a month (step P9d; docs/emails.md, "New at your school"), on the site's side and in the
// job that sends the emails: the day each listing was first here, noted once; what counts as new between two first
// Sundays (a listing, a claim, a parent's review) and what doesn't (what was always there, a program that came with the
// school's own page, a kid's review, a test listing); who is told, by email and by notification, with the two rules
// compared; never a second email beside "This week at your school"; stopping it by itself, from an email and from the
// account; the whole job run against a stand-in for the email service; and all of it off for a request. Made-up accounts
// in the test database only. No real inbox or service is touched.
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { test, ok, eq, deepEq, includes, excludes, matches, person, someone, ROOT } from '../lib/harness.mjs';
import { programs, schools } from '../lib/data.mjs';
import { dueFor, eventFor, newFor, withNew, withoutStopped } from '../../scripts/send-alerts.mjs';

const NY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
const plus = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const firstSunday = month => { let d = month + '-01'; while (new Date(d + 'T12:00:00Z').getUTCDay() !== 0) d = plus(d, 1); return d; };
const monthOn = (month, n) => { const d = new Date(month + '-15T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); };
// The next morning it goes after today, the one before that, and the one after: what is noted today is in NEXT's.
const NEXT = firstSunday(NY.slice(0, 7)) > NY ? firstSunday(NY.slice(0, 7)) : firstSunday(monthOn(NY.slice(0, 7), 1));
const LAST = firstSunday(monthOn(NEXT.slice(0, 7), -1)), AFTER = firstSunday(monthOn(NEXT.slice(0, 7), 1));
const long = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });

const LONG = 900;   // days: longer ago than any day a test's feed has (the tests' site is built for a day of its own, so "last month" there isn't last month here)

const feedOf = site => JSON.parse(site.read('data/alerts.json'));
const news = async (api, day = NEXT, q = '') => (await api().okay('GET', 'new_at', `day=${day}${q}`)).new;
const at = (list, school, on = NEXT) => list.find(a => a.newAt === school && a.sendOn === on);
const note = (api, day = NY) => api().okay('POST', 'push_run', { seen_go: true, seen_day: day });
// A school with a program running there, one that picks up and one close by, none of them claimed by another test.
const pickSchool = site => {
  const taken = new Set(site.sql('SELECT listing FROM claims').map(r => r.listing));
  for (const s of schools()) {
    const by = rel => programs().filter(p => p.schools?.[s.id]?.relation === rel && !taken.has('p:' + p.id));
    if (by('onsite').length && by('pickup').length > 2 && by('nearby').length && by('pickup').length + by('nearby').length + by('onsite').length >= 10) {
      // the other tests' claims at this school would be news: as if they had been made long ago
      for (const k of taken) if (programs().some(p => 'p:' + p.id === k && p.schools?.[s.id])) site.claimAge(k, LONG);
      return { s, on: by('onsite'), up: by('pickup'), near: by('nearby') };
    }
  }
  throw new Error('no school in the data has one of each');
};
const grant = async (site, email, listing) => {
  const cookie = site.adminCookie(), page = await (await fetch(`${site.base}/edit/claims/`, { headers: { Cookie: cookie } })).text(), csrf = /name="csrf" value="([0-9a-f]{64})"/.exec(page)[1];
  await fetch(`${site.base}/edit/claims/`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf, do: 'claim_grant', email, listing }).toString(), redirect: 'manual' });
};
const device = (who, standin, tag) => { const d = crypto.createECDH('prime256v1'); d.generateKeys(); return who.okay('POST', 'push_on', { endpoint: `${standin.base}/push/${tag}`, p256dh: d.getPublicKey().toString('base64url'), auth: crypto.randomBytes(16).toString('base64url') }); };
// Everything put back as if it had always been there, whatever a test before this one noted.
const old = (site, ...ids) => { for (const id of ids) site.seen(id, ''); };

test('new at your school (step P9d): what is on the site the first time it is noted isn’t new; a program that turns up later is, from that day, and is noted once', async ({ site, api }) => {
  const { s, up } = pickSchool(site), k = 'p:' + up[0].id;
  await note(api);
  eq(site.sql("SELECT COUNT(*) AS n FROM site_seen WHERE day != ''")[0].n, 0, 'nothing here already has a day');
  ok(site.sql("SELECT COUNT(*) AS n FROM site_seen WHERE k LIKE 'p:%'")[0].n >= programs().length); eq(site.sql("SELECT COUNT(*) AS n FROM site_seen WHERE k LIKE 's:%'")[0].n, schools().length);
  ok(!(await news(api)).some(a => a.lines.some(l => l.when === 'New listing')), 'so no school has a new listing');
  site.seen(k, null); await note(api, NY);
  eq(site.sql(`SELECT day FROM site_seen WHERE k = '${k}'`)[0].day, NY);
  await note(api, plus(NY, 1)); eq(site.sql(`SELECT day FROM site_seen WHERE k = '${k}'`)[0].day, NY, 'the first day stands');
  const a = at(await news(api), s.id);
  deepEq([a.id, a.kind, a.title, a.when, a.sendOn, a.expires, a.school], [`new-${s.id}-${NEXT}`, 'new', `New at ${s.shortName}`, `Since ${long(LAST)}`, NEXT, plus(NEXT, 2), s.shortName]);
  deepEq(a.lines, [{ when: 'New listing', what: `${a.lines[0].n}, which picks up from ${s.shortName}`, of: k, n: a.lines[0].n }]);
  eq(a.url, `https://phillyafterschool.org/${s.id}/?utm_source=klaviyo&utm_medium=email&utm_campaign=dates`); eq(a.button, `See ${s.shortName}’s page`);
  old(site, k);
});

test('new at your school: each thing is told in one month, from one first Sunday up to the next, and a missed morning can be made up for two days', async ({ site, api }) => {
  const { s, up } = pickSchool(site), k = 'p:' + up[0].id, has = async (day, on) => !!at(await news(api, day), s.id, on);
  site.seen(k, LAST); ok(await has(NEXT, NEXT), 'the day of the last one is in the next');
  site.seen(k, plus(NEXT, -1)); ok(await has(NEXT, NEXT)); ok(!(await has(AFTER, AFTER)));
  ok(await has(plus(NEXT, 2), NEXT), 'still there two days on'); ok(!(await has(plus(NEXT, 3), NEXT)), 'and not three');
  site.seen(k, NEXT); ok(!(await has(NEXT, NEXT)), 'the day itself waits for the next one'); ok(await has(AFTER, AFTER)); ok(await has(NEXT, AFTER), 'which can already be seen coming');
  site.seen(k, plus(LAST, -1)); ok(!(await has(NEXT, NEXT)), 'told last month');
  for (const bad of ['2027-02-30', 'soon', '2027-13-01']) ok(Array.isArray(await news(api, bad)), 'a day that isn’t one is today');
  old(site, k);
});

test('new at your school: listings at the school, then picking up, then close by; a claim that stands is said once, a new listing isn’t said twice, and a program that came with the school’s own page isn’t new there', async (ctx) => {
  const { site, api } = ctx, { s, on, up, near } = pickSchool(site), keys = [near[0], on[0], up[0]].map(p => 'p:' + p.id), mail = someone('nam');
  site.seed(mail, 'Rae', 'Cho', 'managers');
  for (const k of keys) site.seen(k, NY);
  let a = at(await news(api), s.id);
  deepEq(a.lines.map(l => l.of), [keys[1], keys[2], keys[0]], 'in that order');
  matches(a.lines[0].what, new RegExp(`, right at ${s.shortName}$`)); matches(a.lines[1].what, new RegExp(`, which picks up from ${s.shortName}$`)); matches(a.lines[2].what, new RegExp(`, close to ${s.shortName}$`));
  // claimed: one that is new is only new; one that was here is newly claimed, by nobody named
  const c = 'p:' + up[1].id; await grant(site, mail, keys[2]); await grant(site, mail, c);
  a = at(await news(api), s.id); eq(a.lines.filter(l => l.of === keys[2]).length, 1); const line = a.lines.find(l => l.of === c);
  eq(line.when, 'Newly claimed'); eq(line.what, `${line.n}. The people who run it look after its listing now`); eq(a.lines.at(-1).of, c, 'after the listings');
  excludes(JSON.stringify(await news(api)), mail); excludes(JSON.stringify(await news(api)), 'Rae');
  site.claimAge(c, 70); ok(!at(await news(api), s.id).lines.some(l => l.of === c), 'claimed before the last one: not news');
  // a second person taking on a claimed listing isn't news either: the first claim that stands is the day
  const two = someone('nam2'); site.seed(two, 'Lee', 'Park', 'managers'); await grant(site, two, c); site.claimAge(c, 70); await grant(site, two, c);
  ok(!at(await news(api), s.id).lines.some(l => l.of === c));
  // a school whose page went up with them: whoever asked for it was told that day
  site.seen('s:' + s.id, NY); ok(!(at(await news(api), s.id)?.lines || []).some(l => l.when === 'New listing')); ok(!at(await news(api), s.id), 'nothing else is new, so there is nothing to send');
  site.seen('s:' + s.id, plus(NY, -1)); eq(at(await news(api), s.id).lines.length, 3, 'one added after the page is');
  // a hidden test listing never is
  const hid = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/test-listings.json'), 'utf8'))[0]; site.seen('p:' + hid.id, null); await note(api); eq(site.sql(`SELECT COUNT(*) AS n FROM site_seen WHERE k = 'p:${hid.id}'`)[0].n, 0);
  old(site, 's:' + s.id, ...keys); for (const [who, k] of [[mail, keys[2]], [mail, c], [two, c]]) await api().as(who).post('claim_drop', { listing: k });
  eq(site.sql(`SELECT COUNT(*) AS n FROM claims WHERE listing IN ('${keys[2]}', '${c}')`)[0].n, 0, 'left as they were found');
});

test('new at your school: a parent’s review is news once, by number and never by its words or who wrote it', async ({ site, api }) => {
  const { s, up } = pickSchool(site), k = 'p:' + up[2].id;
  // the reviews the build knows of, put in a copy of the API's settings: the site's own file has none in the tests
  const file = path.join(site.pub, 'groups/api-rv.php'), src = site.read('groups/api.php'); ok(/"reviewIds":(\[\]|\{\})/.test(src), 'none in the tests’ data');
  fs.writeFileSync(file, src.replace(/"reviewIds":(\[\]|\{\})/, `"reviewIds":{"vtesttesta":"${k}","vtesttestb":"${k}"}`));
  const ask = async () => (await (await fetch(`${site.base}/groups/api-rv.php?action=new_at&day=${NEXT}`, { headers: { 'X-PAS': '1' } })).json()).new;
  try {
    site.seen('r:vtesttesta', NY); let l = at(await ask(), s.id).lines; eq(l.length, 1); deepEq([l[0].when, l[0].what], ['New review', `A parent reviewed ${l[0].n}`]);
    site.seen('r:vtesttestb', NY); l = at(await ask(), s.id).lines; eq(l.length, 1); deepEq([l[0].when, l[0].what], ['New reviews', `2 parents reviewed ${l[0].n}`]);
    site.seen('r:vtesttesta', plus(LAST, -3)); eq(at(await ask(), s.id).lines[0].when, 'New review');
    site.seen('r:vtesttestb', NY); ok(!at(await news(api), s.id), 'one the build doesn’t know (taken down) isn’t counted');
  } finally { fs.rmSync(file, { force: true }); for (const r of ['r:vtesttesta', 'r:vtesttestb']) site.seen(r, null); }
});

test('new at your school: who is told by email: an account that follows the school or gets its Sunday email, once; not “every school”, not an address with no account, not whoever stopped it; a muted listing left out; eight lines and then a number', async ({ site, api }) => {
  const { s, on, up, near } = pickSchool(site), ten = [...on, ...up, ...near].slice(0, 10).map(p => 'p:' + p.id), feed0 = feedOf(site);
  for (const k of ten) site.seen(k, NY);
  const feed = withNew({ ...feed0, alerts: [] }, await news(api)), base = { stopCode: 'x'.repeat(32), joined: '2026-01-05', school: '', schools: [], programs: [], camps: [], waiting: [], weeks: [], events: [], muted: [] };
  const due = (p, day = NEXT) => dueFor({ ...base, ...p }, feed, day).flatMap(d => d.items.filter(a => a.newAt === s.id));
  eq(due({ schools: [s.id] }).length, 1); eq(due({ weeks: [s.id] }).length, 1, 'the Sunday email alone is enough'); eq(due({ schools: [s.id], weeks: [s.id], school: s.id }).length, 1, 'once');
  eq(due({ schools: ['all'] }).length, 0, 'not every school’s news'); eq(due({}).length, 0); eq(due({ programs: [ten[0].slice(2)] }).length, 0, 'following a program isn’t following its school');
  eq(due({ school: s.id, stopCode: '' }).length, 0, 'an address with no account couldn’t stop it alone'); eq(due({ schools: [s.id], muted: ['n:' + s.id] }).length, 0);
  const [a] = due({ schools: [s.id] }); eq(a.lines.length, 9); deepEq(a.lines[8], { when: 'And more', what: `2 more on ${s.shortName}’s page` }); ok(a.lines.every(l => !('of' in l)), 'nothing but the words goes out');
  const [b] = due({ schools: [s.id], muted: [ten[0], ten[1]] }); eq(b.lines.length, 8, 'the two stopped aren’t in it, or counted'); excludes(b.text, 'And more');
  eq(due({ schools: [s.id], muted: ten }).length, 0, 'nothing left, nothing sent');
  // the day it goes, and the two after for a missed morning, as the same email; not to someone who joined the day before
  const id = day => dueFor({ ...base, schools: [s.id] }, feed, day).map(d => d.id);
  deepEq(id(NEXT), ['weekly-' + NEXT]); deepEq(id(plus(NEXT, 1)), ['weekly-' + NEXT]); deepEq(id(plus(NEXT, 3)), []); deepEq(id(plus(NEXT, -1)), []);
  eq(due({ schools: [s.id], joined: plus(NEXT, -1) }).length, 0, 'nothing is new to someone who joined yesterday');
  // only what the site makes is taken from its answer
  const bad = [{ ...feed.alerts[0], id: 'new-x' }, { ...feed.alerts[0], newAt: 'nowhere' }, { ...feed.alerts[0], url: 'https://example.com/' }, { ...feed.alerts[0], lines: 'x' }, null, 'x'];
  eq(withNew({ ...feed0, alerts: [] }, bad).alerts.length, 0); eq(withNew({ ...feed0, alerts: [] }, null).alerts.length, 0); const { newAt, ...offFeed } = feed0; eq(withNew(offFeed, feed.alerts).alerts.length, offFeed.alerts.length, 'a feed with the switch off takes none');
  // the notifications' rule says the same, line for line (newat_for(), through Upcoming notifications)
  const pat = person({ api }, 'Pat', 'Lee', 'nap'); await pat.okay('POST', 'follow', { key: 's:' + s.id, on: true });
  const ahead = async () => (await pat.okay('GET', 'profile', 'test_evday=' + plus(NEXT, -1))).ahead.find(d => d.day === NEXT)?.items.find(i => i.kind === 'new');
  let it = await ahead(); eq(it.t, `New at ${s.shortName}`); eq(it.text, a.text); eq(it.u, s.id + '/'); deepEq(it.why, [{ k: 'n:' + s.id, n: `New at ${s.shortName}` }]);
  const code = (await pat.okay('GET', 'marks')).stop; for (const k of ten.slice(0, 2)) await api().okay('POST', 'stop', { c: code, k, do: 'stop' });
  it = await ahead(); eq(it.text, b.text, 'the same without the two'); const stopped = new Set((await api().okay('GET', 'stopped')).list);
  deepEq(withoutStopped({ ...base, stopCode: code, schools: [s.id] }, stopped, feed).muted.sort(), ten.slice(0, 2).sort()); eq(newFor(withoutStopped({ ...base, stopCode: code, schools: [s.id] }, stopped, feed), at(feed.alerts, s.id), feed).text, it.text);
  old(site, ...ten);
});

test('new at your school: in the same one email as “This week at your school”, which reads as it did, with a word in the subject; by itself it has words of its own, and a link that stops it alone', async ({ site, api }) => {
  const { s, on, up } = pickSchool(site), feed0 = feedOf(site), k = 'p:' + up[0].id, k2 = 'p:' + on[0].id, name = programs().find(p => 'p:' + p.id === k).name;
  site.seen(k, NY);
  const week = { ...feed0.alerts.find(a => a.kind === 'week' && a.weeks.includes(s.id)), sendOn: NEXT, date: plus(NEXT, 5), expires: plus(NEXT, 2) }; ok(week.id, 'the feed has a week for this school');
  const person0 = { stopCode: 'c'.repeat(32), joined: '2026-01-05', school: '', schools: [s.id], programs: [], camps: [], waiting: [], weeks: [s.id], events: [], muted: [] };
  const only = { ...feed0, alerts: [week] }, both = withNew(only, await news(api));
  const was = dueFor(person0, only, NEXT), now = dueFor(person0, both, NEXT); eq(was.length, 1); eq(now.length, 1, 'one email'); eq(now[0].id, was[0].id);
  const e0 = eventFor(person0, was[0], only), e = eventFor(person0, now[0], both);
  for (const f of ['heading', 'intro', 'reason', 'school_url']) eq(e[f], e0[f], f); eq(e.subject, `${e0.subject}, and what’s new at your school`);
  deepEq(e.dates.map(d => d.kind), ['week', 'new'], 'after the week'); deepEq(e.stops.map(x => x.name), [`“New at ${s.shortName}”`, `“This week at ${s.shortName}”`]); matches(e.stops[0].url, new RegExp(`/alerts/stop/#c=c{32}&k=n:${s.id}$`));
  // by itself: a school with nothing out of the ordinary that week
  const alone = withNew({ ...feed0, alerts: [] }, await news(api)), one = eventFor(person0, dueFor(person0, alone, NEXT)[0], alone);
  matches(one.subject, new RegExp(`^New at ${s.shortName}: `)); eq(one.heading, `New at ${s.shortName}`); includes(one.intro, `New for families at ${s.shortName}`); includes(one.intro, 'only when something is new'); eq(one.reason, `you get emails about ${s.shortName}`);
  eq(one.dates.length, 1); eq(one.dates[0].lines[0].when, 'New listing'); deepEq(one.stops.map(x => x.name), [`“New at ${s.shortName}”`]); includes(one.preview, 'New listing: ');
  // two schools: one email, both named
  const other = schools().find(x => x.id !== s.id && programs().some(p => 'p:' + p.id === k2 && p.schools[x.id])) || schools().find(x => x.id !== s.id), t = programs().find(p => p.schools?.[other.id] && !site.sql('SELECT listing FROM claims').some(r => r.listing === 'p:' + p.id)); site.seen('p:' + t.id, NY);
  const two = withNew({ ...feed0, alerts: [] }, await news(api)), p2 = { ...person0, schools: [s.id, other.id], weeks: [] }, e2 = eventFor(p2, dueFor(p2, two, NEXT)[0], two);
  eq(e2.dates.length, 2); eq(e2.heading, 'New at your schools'); matches(e2.subject, /, and 1 more school$/); includes(e2.intro, s.shortName); includes(e2.intro, other.shortName); eq(e2.stops.length, 2);
  // a long morning still has the link that stops it: eight at most, and this one first
  const many = { ...person0, programs: feed0.programs.slice(0, 12).map(p => p.id) }, lots = withNew({ ...feed0, alerts: many.programs.map((id, i) => ({ id: 'reg-' + id, kind: 'register', date: plus(NEXT, 9), sendOn: NEXT, schools: [], programs: [id], title: id, text: 'x.', when: 'x', url: 'x', button: 'x' })) }, await news(api));
  const el = eventFor(many, dueFor(many, lots, NEXT)[0], lots); eq(el.stops.length, 8); eq(el.stops[0].name, `“New at ${s.shortName}”`); includes(el.subject, 'plus 11 more dates, and what’s new'); ok(name);
  old(site, k, 'p:' + t.id);
});

test('new at your school: stopped by itself from an email and put back, or from the account; the school still comes; it is never a follow of its own; and it stays stopped', async ({ site, api }) => {
  const { s, up } = pickSchool(site), k = 'p:' + up[0].id, n = 'n:' + s.id; site.seen(k, NY); site.unthrottleIp();
  const pat = person({ api }, 'Pat', 'Lee', 'nas'); await pat.okay('POST', 'follow', { key: 's:' + s.id, on: true }); await pat.okay('POST', 'follow', { key: 'w:' + s.id, on: true });
  const marks = () => pat.okay('GET', 'marks'), code = (await marks()).stop; deepEq((await marks()).newOff, []);
  const link = body => api().okay('POST', 'stop', { c: code, k: n, ...body });
  let r = await link({ do: 'look' }); deepEq([r.name, r.on, r.muted], [`New at ${s.shortName}`, false, false]);
  r = await link({ do: 'stop' }); ok(r.muted); eq(r.left.length, 2, 'the school and its Sunday email are still followed'); deepEq((await marks()).newOff, [s.id]); eq((await marks()).muted.length, 0, 'it isn’t a listing that was stopped');
  const stopped = new Set((await api().okay('GET', 'stopped')).list), feed = withNew(feedOf(site), await news(api)), p = withoutStopped({ stopCode: code, school: '', schools: [s.id], weeks: [s.id], programs: [], camps: [], events: [], waiting: [] }, stopped, feed);
  ok(p.muted.includes(n)); deepEq([p.schools, p.weeks], [[s.id], [s.id]]); eq(newFor(p, at(feed.alerts, s.id), feed), null, 'the email job goes by it');
  r = await link({ do: 'undo', follow: false }); ok(!r.muted); deepEq((await marks()).newOff, []);
  // the account's tick, and what isn't followed or saved
  await pat.okay('POST', 'follow', { key: n, on: false }); deepEq((await marks()).newOff, [s.id]); const m = await pat.okay('POST', 'follow', { key: n, on: true }); deepEq(m.newOff, []); eq(m.follows.length, 2); eq(site.sql("SELECT COUNT(*) AS n FROM follows WHERE k LIKE 'n:%'")[0].n, 0);
  await pat.fails('POST', 'follow', { key: 'n:nowhere', on: false }, 'key'); await pat.fails('POST', 'fav', { key: n, on: true }, 'key'); await api().fails('POST', 'follow', { key: n, on: false }, 'signin', 401);
  await pat.okay('POST', 'follow', { key: n, on: false }); for (const on of [false, true]) await pat.okay('POST', 'follow', { key: 's:' + s.id, on }); deepEq((await marks()).newOff, [s.id], 'following the school again doesn’t bring it back');
  // off for a request: no word of it
  const off = await pat.okay('GET', 'marks', 'test_newat=off'); ok(!('newOff' in off)); deepEq(await news(api, NEXT, '&test_newat=off'), []);
  ok(!(await pat.okay('GET', 'profile', `test_evday=${plus(NEXT, -1)}&test_newat=off`)).ahead.some(d => d.items.some(i => i.kind === 'new')));
  old(site, k);
});

test('new at your school: a notification for an account with a device, once, on the day; none for one that stopped it; and Emails out says it for the school', async (ctx) => {
  const { site, api, standin } = ctx, { s, up } = pickSchool(site), k = 'p:' + up[0].id, id = `new-${s.id}-${NEXT}`; site.seen(k, NY);
  const pat = person(ctx, 'Pat', 'Lee', 'nad'), dana = person(ctx, 'Dana', 'Reyes', 'nae'); for (const [w, t] of [[pat, 'na1'], [dana, 'na2']]) { await w.okay('POST', 'follow', { key: 's:' + s.id, on: true }); await device(w, standin, t); } await dana.okay('POST', 'follow', { key: 'n:' + s.id, on: false });
  const told = w => site.sql(`SELECT day FROM push_sent WHERE user_id = ${w.id} AND k = '${id}'`).length, run = (today, x = {}) => api().okay('POST', 'push_run', { any: true, today, ...x });
  await run(plus(NEXT, -1)); eq(told(pat), 0, 'not the day before'); await run(NEXT, { test_newat: 'off' }); eq(told(pat), 0, 'nor while it is off');
  await run(NEXT); eq(told(pat), 1); eq(told(dana), 0, 'she turned it off'); await run(NEXT); eq(told(pat), 1);
  const page = async (day, key) => (await fetch(`${site.base}/edit/sent/?for=${key}&day=${day}`, { headers: { Cookie: site.adminCookie() } })).text(), due = h => h.slice(h.indexOf('id="due"'), h.indexOf('</section>', h.indexOf('id="due"')));
  includes(due(await page(NEXT, 's:' + s.id)), `New at ${s.shortName}`); includes(due(await page(NEXT, 's:' + s.id)), 'New listing: '); excludes(due(await page(plus(NEXT, -1), 's:' + s.id)), 'New at '); excludes(due(await page(NEXT, k)), 'New at ', 'not for a program');
  old(site, k);
});

test('new at your school: the whole job, against a stand-in for the email service: one “School dates” event for whoever is due it, nobody’s address in the log, and the emails still going when the site can’t say what is new', async (ctx) => {
  const { site, api } = ctx, { s, up } = pickSchool(site), k = 'p:' + up[0].id; site.seen(k, NY);
  const pat = person(ctx, 'Pat', 'Lee', 'naj'), dana = person(ctx, 'Dana', 'Reyes', 'nak'), got = []; for (const w of [pat, dana]) await w.okay('POST', 'follow', { key: 's:' + s.id, on: true }); await dana.okay('POST', 'follow', { key: 'n:' + s.id, on: false });
  const profile = (id, email, properties) => ({ id, attributes: { email, properties, joined_group_at: '2026-01-05T12:00:00Z' } }), of = async w => ({ follows_from_account: true, schools: [s.id], stop_code: (await w.okay('GET', 'marks')).stop });
  const people = [profile('1', pat.email, await of(pat)), profile('2', dana.email, await of(dana)), profile('3', 'form@example.test', { school: s.id })];
  let deaf = false;
  const srv = http.createServer((req, res) => { let b = ''; req.on('data', d => { b += d; }); req.on('end', async () => {
    const send = (code, o) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(o ? JSON.stringify(o) : ''); };
    if (/^\/api\/lists\//.test(req.url)) return send(200, { data: people, links: {} });
    if (req.url === '/api/events') { got.push(JSON.parse(b).data.attributes); return send(202); }
    if (deaf && /action=new_at/.test(req.url)) return send(503, { ok: false });   // the site, not answering this one thing
    const r = await fetch(`${site.base}${req.url}`, { method: req.method, headers: { 'X-PAS': '1', 'content-type': 'application/json' }, ...(b ? { body: b } : {}) }); send(r.status, await r.json());
  }); });
  await new Promise(done => srv.listen(0, '127.0.0.1', done)); const here = `http://127.0.0.1:${srv.address().port}`;
  const job = () => new Promise(done => { let out = ''; const env = { ...process.env, KLAVIYO_API: here, KLAVIYO_API_KEY: 'test', ALERTS_TOKEN: 'word', PAS_SITE_API: here + '/groups/api.php', NO_PROXY: '*' };
    const c = spawn('node', [path.join(ROOT, 'scripts/send-alerts.mjs'), '--feed', path.join(site.pub, 'data/alerts.json'), '--today', NEXT, '--any-time'], { env }); for (const x of [c.stdout, c.stderr]) x.on('data', d => { out += d; }); c.on('close', code => done({ code, out })); });
  const to = email => got.filter(e => e.profile.data.attributes.email === email).map(e => e.properties);
  try {
    let r = await job(); eq(r.code, 0, r.out); const mine = to(pat.email); eq(mine.length, 1, r.out); const item = mine[0].dates.find(d => d.kind === 'new');
    ok(item, 'it is in the email'); eq(item.title, `New at ${s.shortName}`); eq(got.find(e => e.profile.data.attributes.email === pat.email).unique_id, 'weekly-' + NEXT); eq(mine[0].token, 'word');
    for (const e of [dana.email, 'form@example.test']) ok(!to(e).some(p => p.dates.some(d => d.kind === 'new')), 'not to ' + (e === dana.email ? 'someone who stopped it' : 'an address with no account'));
    matches(r.out, /New at your school: \d+ school\(s\) have something new this month\./); for (const e of [pat.email, dana.email]) excludes(r.out, e);
    got.length = 0; deaf = true; r = await job(); eq(r.code, 0, r.out); includes(r.out, 'couldn’t ask the site what’s new'); ok(!got.some(e => e.properties.dates.some(d => d.kind === 'new')));
  } finally { srv.close(); old(site, k); }
});
