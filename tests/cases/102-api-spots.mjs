// Asks about space (step C3) on the site's side: what can be asked and when, one message a household for a change in
// what a listing says (after ten minutes, never at night, once a day at most, and none while nothing changed), by email
// or as a notification; what its managers see (a count, never who), on the page, in "What now?" and in the month's
// email; the email five days before an answer runs out, and its one-tap links; signing in from the button; the program's
// word at the end of a date email's entry, with a fresh, an old and no answer, the same in the notifications; the
// owner's pages; and all of it off for a request. Uses real programs and camps given by hand to made-up accounts, in the
// test database only. No real inbox is touched.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { test, ok, eq, deepEq, includes, excludes, matches, person, someone } from '../lib/harness.mjs';
import { programs, camps, FEED, dated } from '../lib/data.mjs';
import { withSpace } from '../../scripts/send-alerts.mjs';

const job = (api, extra = {}) => api().okay('POST', 'push_run', { spots_go: true, spots_hour: '12', spots_wait: 0, ...extra });
const morning = (api, extra = {}) => api().okay('POST', 'push_run', { any: true, ...extra });
const say = (m, key, state) => m.okay('POST', 'space_set', { listing: key, state });
const ask = (who, kind, key) => who.okay('POST', 'request_add', { kind, listing: key });
const NY = d => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(d);
const short = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'America/New_York' });
async function adminPost(site, path, body) {
  const cookie = site.adminCookie(), page = await (await fetch(`${site.base}/${path}`, { headers: { Cookie: cookie } })).text(), csrf = /name="csrf" value="([0-9a-f]{64})"/.exec(page)[1];
  await fetch(`${site.base}/${path}`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf, ...body }).toString(), redirect: 'manual' });
}
const adminPage = async (site, path) => (await fetch(`${site.base}/${path}`, { headers: { Cookie: site.adminCookie() } })).text();
// A program (or a camp) nobody in the tests has touched, and a manager for it. One with no price posted: the later files
// draw on the paid and the free ones, and there are only so many.
const fresh = (site, what = 'p') => {
  const used = new Set(site.sql('SELECT listing FROM claims UNION SELECT listing FROM requests UNION SELECT listing FROM events UNION SELECT listing FROM space').map(r => r.listing));
  const x = what === 'c' ? camps().camps.findLast(c => !used.has('c:' + c.id)) : programs().find(p => !p.price && !p.scope && !p.clubs && !used.has('p:' + p.id) && Object.keys(p.schools || {}).length);
  ok(x, 'a listing nobody has touched');
  return { key: what + ':' + x.id, name: x.name, x };
};
const manager = async (ctx, key, tag = 'spm') => { const email = someone(tag), m = ctx.api().as(email, 'Rae', 'Cho', 'managers'); await adminPost(ctx.site, 'edit/claims/', { do: 'claim_grant', email, listing: key }); return m; };
const claimOf = async (m, key, q = '') => (await m.okay('GET', 'claims', q)).claims.find(c => c.listing === key);
const mine = async (who, key) => ((await who.okay('GET', 'profile')).requests || []).filter(r => r.listing === key);
const count = (ctx, who) => ctx.mail.to(who.email).filter(m => /says it/.test(m.Subject)).length;

test('asking: “space” on a listing that hasn’t said, claimed or not; “spot” where it says Waitlist or Full; neither where it says it has spots; once for a household; stopped, and “Got a spot”', async ctx => {
  const { site } = ctx, L = fresh(site), C = (ok(true), fresh(site, 'c'));
  const pat = person(ctx, 'Pat', 'Lee', 'sp'), dana = person(ctx, 'Dana', 'Reyes', 'sp2');
  await ctx.api().fails('POST', 'request_add', { kind: 'spot', listing: L.key }, 'signin', 401);
  await pat.fails('POST', 'request_add', { kind: 'space', listing: 'p:nobody' }, 'listing');
  // nobody has claimed it: the ask is taken all the same, with no school and no days
  let r = await ask(pat, 'space', L.key);
  eq(r.request.kind, 'space'); eq(r.request.school, ''); eq(r.request.state, 'open'); eq(r.request.space, null); ok(!('days' in r.request) && !('served' in r.request), 'nothing about pickup in it');
  await pat.fails('POST', 'request_add', { kind: 'space', listing: L.key }, 'already');
  r = await ask(pat, 'space', C.key); eq(r.request.listing, C.key, 'a camp too');
  // the ask is the household's
  await pat.okay('POST', 'coparent_invite', { email: dana.email }); await dana.okay('POST', 'coparent_accept', { keep: 'theirs' });
  await dana.fails('POST', 'request_add', { kind: 'space', listing: L.key }, 'already'); eq((await mine(dana, L.key)).length, 1);
  // it isn't a question about pickup: not in those numbers
  eq(site.sql(`SELECT COUNT(*) AS n FROM hits WHERE listing = '${L.key}' AND k = 'request'`)[0].n, 0);
  const m = await manager(ctx, L.key);
  await say(m, L.key, 'waitlist');
  const sam = person(ctx, 'Sam', 'Park', 'sp3');
  await sam.fails('POST', 'request_add', { kind: 'space', listing: L.key }, 'said');
  r = await ask(sam, 'spot', L.key); deepEq([r.request.kind, r.request.space.s], ['spot', 'waitlist']);
  await say(m, L.key, 'open');
  const lee = person(ctx, 'Lee', 'Ng', 'sp4');
  await lee.fails('POST', 'request_add', { kind: 'spot', listing: L.key }, 'said'); await lee.fails('POST', 'request_add', { kind: 'space', listing: L.key }, 'said');
  // stopped, and "Got a spot", which is a stop counted by itself; off for a request
  const tally = k => +(site.sql(`SELECT SUM(n) AS n FROM tally WHERE k = '${k}'`)[0].n || 0), was = [tally('spot_got'), tally('spot_stop')];
  eq((await sam.okay('POST', 'request_stop', { kind: 'spot', listing: L.key, got: true })).requests.length, 0);
  await dana.okay('POST', 'request_stop', { kind: 'space', listing: L.key }); eq((await mine(pat, L.key)).length, 0, 'stopped for both of them');
  deepEq([tally('spot_got'), tally('spot_stop')], [was[0] + 1, was[1] + 1]);
  await pat.fails('POST', 'request_add', { kind: 'spot', listing: C.key, test_asks: 'pickup' }, 'off', 403);
  ok(!(await pat.okay('GET', 'profile', 'test_asks=pickup')).requests.length, 'kept, and not shown while they are off'); eq((await mine(pat, C.key)).length, 1);
});

test('a spot opens: each family waiting is told once, ten minutes after its manager says so and never at night; none when open stays open; and not twice in a day', async ctx => {
  const { site, api } = ctx, L = fresh(site), m = await manager(ctx, L.key);
  await say(m, L.key, 'full');
  const ana = person(ctx, 'Ana', 'Diaz', 'sw'), ben = person(ctx, 'Ben', 'Ito', 'sw2');
  await ask(ana, 'spot', L.key); await ask(ben, 'spot', L.key);
  await job(api); eq(count(ctx, ana), 0, 'full is what it said when they asked: nothing to tell');
  await say(m, L.key, 'open');
  await job(api, { spots_wait: 600 }); eq(count(ctx, ana), 0, 'not in the first ten minutes: a wrong tap is put right first');
  for (const h of ['06', '22', '23']) await job(api, { spots_hour: h }); eq(count(ctx, ana), 0, 'never at night');
  const r = await job(api); ok(r.spots.told >= 2);
  const mail = await ctx.mail.waitFor(ana.email, /says it has spots/);
  includes(mail.TextBody, 'Hi Ana,'); includes(mail.TextBody, `as of ${short(new Date())}`); includes(mail.TextBody, '/programs/' + L.key.slice(2) + '/'); includes(mail.TextBody, '/profile/#asked');
  excludes(mail.TextBody, ben.email); excludes(mail.TextBody, 'Ben');
  eq(count(ctx, ben), 1); const [a] = await mine(ana, L.key); eq(a.state, 'answered'); eq(a.told, NY(new Date()));
  await job(api); await say(m, L.key, 'open'); await job(api); eq(count(ctx, ana), 1, 'open stays open: nothing new to tell');
  // full again the same day, asked again, and open again: that waits for tomorrow, and still goes then
  await say(m, L.key, 'full'); await ask(ana, 'spot', L.key); await say(m, L.key, 'open'); await job(api);
  eq(count(ctx, ana), 1, 'one a day at most for one listing'); eq((await mine(ana, L.key))[0].state, 'open', 'still waiting');
  eq(site.askTold(L.key, 1).changed, 2);
  await job(api); eq(count(ctx, ana), 2, 'told the next day'); eq(count(ctx, ben), 1, 'and Ben, who didn’t ask again, isn’t');
});

test('an answer to “is there space?”: Waitlist or Full tells the family once, and offers the other button; off, nothing goes and nothing is lost', async ctx => {
  const { site, api } = ctx, C = fresh(site, 'c'), m = await manager(ctx, C.key), ana = person(ctx, 'Ana', 'Diaz', 'sa'), ben = person(ctx, 'Ben', 'Ito', 'sa2');
  await ask(ana, 'space', C.key); await ask(ben, 'space', C.key);
  await say(m, C.key, 'waitlist');
  eq((await job(api, { test_asks: 'pickup' })).spots.told, 0); eq(count(ctx, ana), 0);
  await job(api);
  const mail = await ctx.mail.waitFor(ana.email, /has a waitlist right now/); includes(mail.TextBody, 'Tell me when a spot opens'); eq(count(ctx, ben), 1);
  await job(api); eq(count(ctx, ana), 1);
  // the same day it opens: Ana asked for that, and waits for the morning
  await ask(ana, 'spot', C.key); await say(m, C.key, 'open'); await job(api); eq(count(ctx, ana), 1, 'once a day, whichever way they asked');
});

test('an account that chose notifications gets one notification and no email; with no device left, the email', async ctx => {
  const { site, api, standin } = ctx, L = fresh(site), m = await manager(ctx, L.key), cy = person(ctx, 'Cy', 'Ode', 'sn'), di = person(ctx, 'Di', 'Ode', 'sn2');
  await say(m, L.key, 'full');
  const tag = 'spot-' + Date.now().toString(36), at = n => `${standin.base}/push/${n}`;
  for (const [who, name] of [[cy, tag], [di, tag + 'x']]) { const d = crypto.createECDH('prime256v1'); d.generateKeys(); await who.okay('POST', 'push_on', { endpoint: at(name), p256dh: d.getPublicKey().toString('base64url'), auth: crypto.randomBytes(16).toString('base64url') }); await who.okay('POST', 'push_mode', { only: true }); }
  await di.okay('POST', 'push_off', { endpoint: at(tag + 'x') });
  await ask(cy, 'spot', L.key); await ask(di, 'spot', L.key);
  const was = standin.push.posts.filter(x => x.path.endsWith(tag)).length;
  await say(m, L.key, 'open'); await job(api);
  eq(standin.push.posts.filter(x => x.path.endsWith(tag)).length, was + 1); eq(count(ctx, cy), 0); eq(count(ctx, di), 1);
});

test('its managers see how many wait, never who, at a program and a camp; second in “What now?”, in the month’s email and its numbers; gone once it says Spots open', async ctx => {
  const { site, api } = ctx, L = fresh(site), m = await manager(ctx, L.key, 'spmm'), a = person(ctx, 'Ana', 'Diaz', 'sm'), b = person(ctx, 'Ben', 'Ito', 'sm2');
  let c = await claimOf(m, L.key); deepEq(c.spots, { spot: 0, space: 0, n: 0 }); ok(!c.next.includes('spots'));
  await ask(a, 'space', L.key); await ask(b, 'space', L.key);
  c = await claimOf(m, L.key); deepEq(c.spots, { spot: 0, space: 2, n: 2 }); eq(c.next[0], 'spots', 'before the event to post'); ok(c.next.indexOf('spots') < c.next.indexOf('event'));
  for (const x of [a.email, b.email, 'Ana', 'Diaz']) excludes(JSON.stringify(c), x);
  ok(!(await claimOf(m, L.key, 'test_asks=pickup')).spots, 'off: nothing in the claim');
  await say(m, L.key, 'full'); await ask(a, 'spot', L.key);
  c = await claimOf(m, L.key); deepEq(c.spots, { spot: 1, space: 2, n: 2 }, 'a household that asked both ways counts once');
  // the month's email: the count, and the one thing to do
  await morning(api); await morning(api, { mgr_day: new Date(Date.now() + 40 * 864e5).toISOString().slice(0, 7) + '-01', mgr_fresh: 0 });
  const month = await ctx.mail.waitFor(m.email, /this month/); includes(month.TextBody, '2 families waiting to hear about a spot'); includes(month.TextBody, '2 families asked to hear when a spot opens'); excludes(month.TextBody, a.email);
  await say(m, L.key, 'open'); c = await claimOf(m, L.key); ok(!c.next.includes('spots'), 'said: they are about to be told'); eq(c.spots.n, 2);
  await job(api); eq((await claimOf(m, L.key)).spots.n, 0);
  // a camp's manager has the same count, and nothing about pickup
  const C = fresh(site, 'c'), cm = await manager(ctx, C.key); await ask(a, 'space', C.key); c = await claimOf(cm, C.key); eq(c.spots.n, 1); eq(c.requests, null); eq(c.next[0], 'spots');
  await cm.fails('POST', 'request_answer', { listing: C.key, kind: 'space', school: '', answer: 'no' }, 'off', 403);
});

test('five days before an answer runs out: one email with three links for each listing, once; a link works with no sign-in, once, for a week, for its own listing, and opening it changes nothing', async ctx => {
  const { site, api } = ctx, L = fresh(site), m = await manager(ctx, L.key, 'spr'), O = fresh(site), other = await manager(ctx, O.key, 'spr2'), fam = person(ctx, 'Ana', 'Diaz', 'sr');
  const asked = () => ctx.mail.to(m.email).filter(x => /still right/.test(x.Subject));
  await say(m, L.key, 'waitlist'); await say(other, O.key, 'full'); await ask(fam, 'spot', L.key);
  site.spaceAge(L.key, 24); await morning(api); eq(asked().length, 0, 'not yet');
  site.spaceAge(L.key, 26); await morning(api, { test_asks: 'pickup' }); eq(asked().length, 0, 'off: no email');
  await morning(api); await ctx.mail.waitFor(m.email, /still right/); await morning(api); eq(asked().length, 1, 'once');
  const mail = asked()[0]; includes(mail.Subject, 'Is “Waitlist” still right'); includes(mail.TextBody, '1 family is waiting to hear about a spot'); excludes(mail.TextBody, fam.email); excludes(mail.HtmlBody, 'Ana');
  const links = mail.TextBody.match(/https:\/\/\S+\/managers\/space\/\?\S+/g).map(x => new URL(x)); eq(links.length, 3); deepEq(links.map(u => u.searchParams.get('a')), ['open', 'waitlist', 'full']);
  const t = links[0].searchParams.get('t'), l = links[0].searchParams.get('l'); eq(l, L.key);
  const q = (tok, key = l) => 't=' + encodeURIComponent(tok) + '&l=' + encodeURIComponent(key), state = () => site.sql(`SELECT state, updated FROM space WHERE listing = '${L.key}'`)[0];
  // opened: the three answers and what it says now, and nothing changes (a mail scanner opens links)
  const was = state(), look = await api().okay('GET', 'space_answer', q(t)); deepEq(look.now, ['Waitlist', was.updated]); eq(look.waiting, 1); eq(look.choices.length, 3); deepEq(state(), was);
  excludes(JSON.stringify(look), m.email);
  // not for another listing, not with a changed code, not after its week, not once the claim is gone
  await api().fails('GET', 'space_answer', q(t, O.key), 'link', 404); await api().fails('GET', 'space_answer', q(t.slice(0, -1) + (t.endsWith('0') ? '1' : '0')), 'link', 404);
  await api().fails('GET', 'space_answer', q((Math.floor(Date.now() / 1000) - 5) + t.slice(t.indexOf('.'))), 'link', 404); await api().fails('GET', 'space_answer', q('x'), 'link', 404);
  await api().fails('GET', 'space_answer', q(t) + '&test_asks=pickup', 'link', 404);
  await api().fails('POST', 'space_answer', { t, listing: L.key, answer: 'maybe' }, 'answer'); deepEq(state(), was);
  // tapped: on the listing with today's date, the family told, and the link is spent
  const r = await api().okay('POST', 'space_answer', { t, listing: L.key, answer: 'open' }); eq(r.said, 'Spots open');
  const now = state(); eq(now.state, 'open'); ok(now.updated > Date.now() / 1000 - 60); eq((await claimOf(m, L.key)).space.s, 'open'); eq((await api().okay('GET', 'claimed')).space[L.key].s, 'open');
  await api().fails('POST', 'space_answer', { t, listing: L.key, answer: 'full' }, 'link', 404);
  await job(api); eq(count(ctx, fam), 1);
  // said again, and running out again: asked again, and a link for a claim that has gone is no use. After 30 days there is nothing to ask about
  site.spaceAge(L.key, 27); await morning(api); eq(asked().length, 2); const t2 = new URL(asked()[1].TextBody.match(/https:\/\/\S+\/managers\/space\/\?\S+/)[0]).searchParams.get('t'); await api().okay('GET', 'space_answer', q(t2)); await m.okay('POST', 'claim_drop', { listing: L.key }); await api().fails('POST', 'space_answer', { t: t2, listing: L.key, answer: 'open' }, 'link', 404); site.spaceAge(O.key, 31); await morning(api); eq(ctx.mail.to(other.email).filter(x => /still right/.test(x.Subject)).length, 0);
});

test('signing in from the button makes the ask, on whichever device the sign-in finishes; one the listing has answered since says so', async ctx => {
  const { site, api } = ctx, L = fresh(site); site.unthrottleIp();
  const who = api(), fin = await who.signIn(someone('ssi'), 'r:space:' + L.key); eq(fin.next, 'r:space:' + L.key); eq(fin.request.kind, 'space'); eq((await who.okay('GET', 'marks')).requests[0].listing, L.key);
  const m = await manager(ctx, L.key); await say(m, L.key, 'open'); site.unthrottleIp();
  const late = await api().signIn(someone('ssi'), 'r:spot:' + L.key); eq(late.request.error, 'said'); includes(late.request.message, 'has spots');
  site.unthrottleIp(); eq((await api().signIn(someone('ssi'), 'r:tax:' + L.key)).next, 'account'); site.unthrottleIp();
});

test('a date email’s entry ends with the program’s own word and its day while it is 14 days old or less; an old answer, or none, adds nothing; by name where there are several; the same in the notifications', async ctx => {
  // The feed dated() builds, and in it the entry for its sign-up date under the name of a listing nobody has touched.
  const { site } = ctx, L = fresh(site), was = site.read(FEED), own = dated(site), feed = JSON.parse(own.feed);
  feed.alerts.push(...feed.alerts.filter(x => x.kind === 'register' && x.programs.join() === own.one).slice(0, 1).map(x => ({ ...x, id: x.id.replace(own.one, L.x.id), programs: [L.x.id], title: L.name, space: [[L.key, L.name]] })));
  const today = NY(new Date()), sec = n => Math.floor(Date.now() / 1000) - n * 86400, day = n => short(new Date(Date.now() - n * 864e5));
  const e = (id, text, space, extra = {}) => ({ id, kind: 'register', text, space, ...extra });
  const made = { space: feed.space, alerts: [e('a', 'Fall sign-ups open.', [['p:x', 'X Arts']]), e('b', 'Fall sign-ups open.', [['p:old', 'Old']]), e('c', 'Fall sign-ups open.', [['p:none', 'None']]), e('d', '2 listed programs have posted a camp: X Arts and Old.', [['p:x', 'X Arts'], ['p:old', 'Old'], ['p:y', 'Y Dance']]), { id: 'z', kind: 'event', text: 'A show.' },
    { id: 'w', kind: 'week', text: 'Monday: Sign-ups open, X Arts: Fall. Tuesday: Picture day; Sign-ups open, Y Dance: Fall.', lines: [{ when: 'Monday', what: 'Sign-ups open, X Arts: Fall', space: [['p:x', 'X Arts']] }, { when: 'Tuesday', what: 'Picture day; Sign-ups open, Y Dance: Fall', space: [['p:y', 'Y Dance']], named: true }] }] };
  const space = { 'p:x': { s: 'open', t: sec(3) }, 'p:old': { s: 'open', t: sec(16) }, 'p:y': { s: 'waitlist', t: sec(14) } };
  const out = withSpace(made, space, today).alerts, text = id => out.find(a => a.id === id).text;
  eq(text('a'), `Fall sign-ups open. Spots open, said ${day(3)}.`); eq(text('b'), 'Fall sign-ups open.'); eq(text('c'), 'Fall sign-ups open.'); eq(text('z'), 'A show.');
  eq(text('d'), `2 listed programs have posted a camp: X Arts and Old. X Arts: Spots open, said ${day(3)}. Y Dance: Waitlist, said ${day(14)}.`);
  eq(text('w'), `Monday: Sign-ups open, X Arts: Fall. Spots open, said ${day(3)}. Tuesday: Picture day; Sign-ups open, Y Dance: Fall. Y Dance: Waitlist, said ${day(14)}.`);
  ok(!out.find(a => a.id === 'w').lines.some(l => l.space || l.named), 'only the words go to the mail service');
  deepEq(withSpace(made, {}, today).alerts.map(a => a.text), made.alerts.map(a => a.text), 'nobody has said: as it was'); const bare = { alerts: made.alerts.slice(0, 1) }; eq(withSpace(bare, space, today), bare, 'a feed from before this step');
  // the notifications and Emails out: the same rule, in the API's own code, on the real feed
  const free = k => !site.sql(`SELECT 1 AS n FROM claims WHERE listing = '${k}'`).length, a = feed.alerts.find(x => x.kind === 'register' && x.programs.join() === L.x.id && free(L.key)); ok(a, 'a sign-up date at a listing nobody holds');
  const key = 'p:' + a.programs[0], m = await manager(ctx, key), pick = async d => (await adminPage(site, `edit/sent/?for=${encodeURIComponent(key)}&day=${d}`));
  try {
    fs.writeFileSync(path.join(site.pub, FEED), JSON.stringify(feed));   // the site's feed while this runs
    includes(await pick(a.sendOn), 'Winter sign-ups open'); excludes(await pick(a.sendOn), 'Waitlist, said '); await say(m, key, 'waitlist');
    const recent = Date.parse(a.sendOn) <= Date.now() + 13 * 864e5; eq((await pick(a.sendOn)).includes(`Waitlist, said ${day(0)}.`), recent, 'its word as of today, ' + a.sendOn);
    await say(m, key, ''); excludes(await pick(a.sendOn), 'Waitlist, said ');
  } finally { fs.writeFileSync(path.join(site.pub, FEED), was); }
});

test('the team’s pages: Families asking lists asks about space at a program and a camp, with a line to copy and nobody’s name; Listings, the numbers and the listing’s own page count them', async ctx => {
  const { site } = ctx, L = fresh(site), C = (() => { const x = fresh(site, 'c'); return x; })(), a = person(ctx, 'Ana', 'Diaz', 'st'), b = person(ctx, 'Ben', 'Ito', 'st2');
  await ask(a, 'space', L.key); await ask(b, 'space', L.key); await ask(a, 'space', C.key);
  const h = await adminPage(site, 'edit/requests/'); includes(h, '2 families have asked whether you have space'); includes(h, C.name.replace(/&/g, '&amp;')); includes(h, '1 family has asked whether you have space');
  for (const x of [a.email, b.email, 'Diaz']) excludes(h, x);
  const own = await adminPage(site, 'edit/listings/?l=' + encodeURIComponent(L.key)); includes(own, 'Families asking (2)'); matches(own, /2 families whether there’s any/); excludes(own, a.email);
  includes(await adminPage(site, 'edit/listings/?l=' + encodeURIComponent(C.key)), 'Families asking (1)');
  const stats = await adminPage(site, 'edit/stats/'); includes(stats, 'families waiting to hear about space'); includes(stats, 'asks for pickup waiting');
  site.unthrottleIp();   // this file ran the timed job many times over: the next file's count starts again
});
