// Following events and adding them (step B3) on the site's side: the follow keys and what each is called, signing in from
// a tick, "Put them on my calendar automatically", an event put on My kids' calendar and taken off for both co-parents
// with nothing counted but a number, the profile's Upcoming events and Upcoming notifications and what stopping one does
// to them, the morning's notification, stop links, a listing stopped on the site taking its events with it (for the email
// job and the notifications too), the one email when an event on a calendar is cancelled or changed
// (after ten minutes, not at night, once), the account deleted, and the switch off. The tests' pages are built for a day
// of their own, so most requests here say which day it is (test_evday). No real inbox, device or program is touched.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test, ok, eq, deepEq, includes, excludes, matches, person, someone, TODAY } from '../lib/harness.mjs';
import { OPEN, NIGHT, OFF, ONLINE, LATE, PAC, MADE, MJ_CAMP, plus } from '../lib/events.mjs';
import { dueFor, withoutStopped } from '../../scripts/send-alerts.mjs';

const DAY = 'test_evday=' + TODAY, on = (key, o = {}) => ({ key, on: true, test_evday: TODAY, ...o });
const prof = (who, day = DAY) => who.okay('GET', 'profile', day);
const names = list => list.map(e => e.id);
const near = async site => { const e = JSON.parse(site.read('data/alerts.json')).alerts.find(a => a.id === 'ev-' + OPEN.id).events; return e.hoods.includes('bella-vista') ? 'bella-vista' : e.hoods[0]; };
const device = (who, standin, tag) => { const d = crypto.createECDH('prime256v1'); d.generateKeys(); return who.okay('POST', 'push_on', { endpoint: `${standin.base}/push/${tag}`, p256dh: d.getPublicKey().toString('base64url'), auth: crypto.randomBytes(16).toString('base64url') }); };
// No GitHub key on the host, whatever an earlier test left: a manager's change stays here and goes to no repository.
const noKey = site => { for (const f of ['phillyafterschool-github.key', 'phillyafterschool-github-check.json']) fs.rmSync(path.join(site.dir, f), { force: true }); };
const count = (site, id, k) => +(site.sql(`SELECT SUM(n) AS n FROM event_hits WHERE event = '${id}' AND k = '${k}'`)[0].n || 0);

test('following events (step B3): one program’s, or a kind near a neighborhood, each with its own name; nobody who follows a listing gets its events; what isn’t one is refused; switched off they are kept and quiet', async ctx => {
  const { site, api } = ctx, pat = person(ctx), hood = await near(site), hn = JSON.parse(site.read('data/alerts.json')).events.hoods[hood];
  let m = await pat.okay('POST', 'follow', on('p:philly-art-center-qv')); ok(!m.follows.some(f => f.k.startsWith('e:'))); eq((await prof(pat)).events.length, 0, 'following a listing brings none of its events');
  m = await pat.okay('POST', 'follow', on('e:' + PAC)); const own = m.follows.find(f => f.k === 'e:' + PAC); matches(own.n, /^Events from Philly Art Center/); eq(own.auto, false);
  m = await pat.okay('POST', 'follow', on(`e:music@${hood}`)); eq(m.follows.find(f => f.k === `e:music@${hood}`).n, `Music near ${hn}`); m = await pat.okay('POST', 'follow', on(`e:all@${hood}`)); eq(m.follows.find(f => f.k === `e:all@${hood}`).n, `Every event near ${hn}`);
  ok(m.sync.some(x => x.k === `e:all@${hood}` && x.on), 'the browser tells the email list'); m = await pat.okay('POST', 'follow_synced', { keys: m.sync }); eq(m.sync.length, 0);
  for (const bad of ['e:p:nobody', 'e:party@' + hood, 'e:music@nowhere', 'e:music', 'e:s:nebinger', 'e:']) await pat.fails('POST', 'follow', on(bad), 'key');
  await pat.fails('POST', 'fav', { key: 'e:' + PAC, on: true }, 'key');
  m = await pat.okay('POST', 'follow', { key: `e:music@${hood}`, on: false }); ok(!m.follows.some(f => f.k === `e:music@${hood}`)); ok(m.sync.some(x => x.k === `e:music@${hood}` && !x.on));
  // off: not in the marks, nothing for the email list to be told, and there again once it is back on
  const off = await pat.okay('GET', 'marks', 'test_ef=off'); ok(!off.follows.concat(off.sync).some(x => x.k.startsWith('e:'))); ok(!('adds' in off)); const po = await pat.okay('GET', 'profile', 'test_ef=off'); ok(!('events' in po) && !('ahead' in po));
  await pat.fails('POST', 'event_add', { id: OPEN.id, test_ef: 'off' }, 'off', 403); await pat.fails('POST', 'follow', { ...on('e:' + PAC), test_ef: 'off' }, 'key'); await pat.fails('POST', 'follow', { ...on('e:' + PAC), test_events: 'off' }, 'key');
  eq((await pat.okay('GET', 'marks')).follows.filter(f => f.k.startsWith('e:')).length, 2);
  for (const a of ['event_add', 'event_remove']) eq((await api().post(a, { id: OPEN.id })).status, 401, 'signed out');
});

test('following events (step B3): signing in from an Events tick, or from “Get events like these”, follows it, from whichever device the sign-in finishes on', async ({ api, standin, site }) => {
  const hood = await near(site); site.unthrottleIp();
  for (const k of ['e:' + PAC, `e:art@${hood}`]) {
    const who = api(), mail = someone('evs'); const fin = await who.signIn(mail, 'f:' + k); eq(fin.next, 'f:' + k); ok((await who.okay('GET', 'marks')).follows.some(f => f.k === k), k);
  }
  const x = api(); eq((await x.signIn(someone('evs'), 'f:e:s:nebinger')).next, 'account', 'anything else is just a sign-in'); eq((await x.okay('GET', 'marks')).follows.length, 0);
  site.unthrottleIp();
});

test('following events (step B3): an event goes on the calendar once for a household, the co-parent has it, either takes it off; an automatic follow adds what it brings and never puts back one that was taken off', async ctx => {
  const { site, api } = ctx, pat = person(ctx, 'Pat', 'Lee'), dana = person(ctx, 'Dana', 'Lee', 'd'), was = count(site, OPEN.id, 'add');
  let r = await pat.okay('POST', 'event_add', { id: OPEN.id, test_evday: TODAY }); deepEq(r.adds, [OPEN.id]); ok(!('events' in r), 'an event’s own page is told only which are on'); await pat.okay('POST', 'event_add', { id: OPEN.id, test_evday: TODAY }); eq(count(site, OPEN.id, 'add'), was + 1, 'counted once, as a number');
  for (const id of ['bffffffffff', OFF.id, 'x']) await pat.fails('POST', 'event_add', { id, test_evday: TODAY }, 'gone', 404);
  await dana.okay('POST', 'event_add', { id: NIGHT.id, test_evday: TODAY });
  // co-parents: one calendar, with the events both had
  await pat.okay('POST', 'coparent_invite', { email: dana.email }); await dana.okay('POST', 'coparent_accept', { keep: 'theirs' });
  deepEq(names((await prof(dana)).events.filter(e => e.on)), [OPEN.id, NIGHT.id]); deepEq(names((await prof(pat)).events.filter(e => e.on)), [OPEN.id, NIGHT.id]);
  r = await dana.okay('POST', 'event_remove', { id: OPEN.id, mine: true, test_evday: TODAY }); deepEq(names(r.events), [NIGHT.id]); deepEq((await pat.okay('GET', 'marks')).adds, [NIGHT.id]);
  // the tick: what is coming up goes on at once, except the one the family took off
  let m = await pat.okay('POST', 'follow', on('e:' + PAC, { auto: true })); eq(m.follows.find(f => f.k === 'e:' + PAC).auto, true); deepEq(m.adds.sort(), [NIGHT.id, ONLINE.id].sort()); eq(count(site, ONLINE.id, 'auto') > 0, true); eq(count(site, OPEN.id, 'auto'), 0);
  let p = await prof(dana); deepEq(names(p.events.filter(e => e.on)), [NIGHT.id, ONLINE.id], 'the co-parent has it too'); eq(p.eventFollows.length, 0, 'what each follows stays their own'); p = await prof(pat); ok(p.events.find(e => e.id === OPEN.id).on === false, 'still off, and still listed for the parent who follows it'); eq(p.events.find(e => e.id === ONLINE.id).auto, true); eq(p.eventFollows[0].auto, true);
  await pat.okay('POST', 'event_add', { id: OPEN.id, test_evday: TODAY }); eq((await prof(pat)).events.find(e => e.id === OPEN.id).on, true, 'the family can put it back itself'); eq(count(site, OPEN.id, 'add'), was + 1);
  m = await pat.okay('POST', 'follow', on('e:' + PAC, { auto: false })); eq(m.follows[0].auto, false); ok(m.adds.includes(ONLINE.id), 'what is on stays on');
  // what a page can count is what it could before: an add is counted by the site itself
  const before = count(site, OPEN.id, 'add'); for (const k of ['add', 'auto']) await api().okay('POST', 'event_hit', { id: OPEN.id, k }); eq(count(site, OPEN.id, 'add'), before);
  // nothing about who, or a child, in what is kept
  const row = site.sql(`SELECT * FROM event_adds WHERE event = '${OPEN.id}' AND home = ${pat.id}`)[0]; deepEq(Object.keys(row).filter(k => !/^\d+$/.test(k)).sort(), ['day', 'event', 'home', 'how', 'live', 'made', 'told', 'user_id', 'was']); excludes(JSON.stringify(row), 'Pat');
  // the account that holds the plans deleted: its calendar goes with it
  await pat.okay('POST', 'delete_account'); eq(site.sql(`SELECT * FROM event_adds WHERE home = ${pat.id}`).length, 0); eq((await prof(dana)).events.length, 1, 'the co-parent is back to what was theirs');
});

test('Upcoming events and Upcoming notifications (step B3): what a follower has ahead, on which morning and because of which follow; stopping one takes its lines away; the same answer the morning’s job gives', async ctx => {
  const { site, standin, api, push } = ctx, pat = person(ctx), hood = await near(site);
  await pat.okay('POST', 'follow', on('e:' + PAC)); await pat.okay('POST', 'follow', on(`e:all@${hood}`)); await pat.okay('POST', 'follow', on('s:nebinger'));
  let p = await prof(pat); ok(names(p.events).includes(OPEN.id) && names(p.events).includes(ONLINE.id) && names(p.events).includes(NIGHT.id)); ok(!names(p.events).includes(OFF.id), 'a cancelled one nobody added isn’t offered');
  const o = p.events.find(e => e.id === OPEN.id); deepEq(o.why.sort(), [`e:all@${hood}`, 'e:' + PAC].sort()); eq(o.when, 'Saturday, November 14, 2026, 10 am to noon'); eq(o.us, '20261114T150000Z'); eq(o.ue, '20261114T170000Z'); eq(o.u, `bulletin/${OPEN.slug}/`); eq(o.on, false); eq(p.events.find(e => e.id === ONLINE.id).ue, '20261210T010000Z', 'an hour, when no end is given');
  ok(p.events.every((e, i, a) => !i || a[i - 1].d <= e.d), 'in date order');
  const lines = x => x.ahead.flatMap(d => d.items.map(i => ({ day: d.day, ...i }))), mine = lines(p), soon = mine.find(i => i.id === `ev-${OPEN.id}-soon-2026-11-14`);
  eq(soon.day, '2026-11-11'); eq(soon.t, 'Coming up: Winter Open House, Sat Nov 14'); eq(soon.u, `bulletin/${OPEN.slug}/`); deepEq(soon.why.map(w => w.k).sort(), ['e:' + PAC, `e:all@${hood}`].sort()); ok(mine.some(i => i.kind === 'dayoff' && i.why[0].k === 's:nebinger'), 'everything it follows, not only events');
  ok(mine.every(i => i.day >= TODAY && i.day <= plus(TODAY, 29) && i.why.length)); ok(!mine.some(i => i.kind === 'register' && plus(i.day, 1) !== i.id.slice(-10)), 'an emailed account isn’t shown news that has gone out');
  // "Stop these" is that follow's own stop
  await pat.okay('POST', 'follow', { key: 's:nebinger', on: false }); await pat.okay('POST', 'follow', { key: `e:all@${hood}`, on: false }); p = await prof(pat);
  ok(!lines(p).some(i => i.why.some(w => w.k !== 'e:' + PAC))); ok(!names(p.events).includes(NIGHT.id)); await pat.okay('POST', 'follow', { key: 'e:' + PAC, on: false }); p = await prof(pat); eq(p.ahead.length, 0); eq(p.events.length, 0);
  // the morning's notification, from the same answer: one for the day, once
  const kim = person(ctx, 'Kim', 'Roe', 'k'); await device(kim, standin, 'evf-kim'); await kim.okay('POST', 'follow', on('e:' + PAC)); const at = () => push.posts.filter(x => x.path.endsWith('/evf-kim')).length, was = at();
  const run = day => api().okay('POST', 'push_run', { any: true, today: day }); await run('2026-11-10'); eq(at(), was, 'nothing due'); await run('2026-11-11'); eq(at(), was + 1); await run('2026-11-11'); eq(at(), was + 1, 'told once');
  await api().okay('POST', 'push_run', { any: true, today: '2026-12-06', test_ef: 'off' }); eq(at(), was + 1, 'switched off, none'); await run('2026-12-06'); eq(at(), was + 2);
  await kim.okay('POST', 'push_off', { all: true });
});

test('following events (step B3): the stop link stops one follow; stopping a program from an email stops its events with it, and undo puts both back; a program’s events can be stopped on their own', async ctx => {
  const { site, api } = ctx, pat = person(ctx), hood = await near(site), stop = async (k, d, o = {}) => api().okay('POST', 'stop', { c: (await pat.okay('GET', 'marks')).stop, k, do: d, test_evday: TODAY, ...o });
  await pat.okay('POST', 'follow', on('p:philly-art-center-qv')); await pat.okay('POST', 'follow', on('e:' + PAC)); await pat.okay('POST', 'follow', on(`e:all@${hood}`));
  let r = await stop(PAC, 'stop'); eq(r.events, true); deepEq(r.left.map(x => x.k), [`e:all@${hood}`]); let p = await prof(pat); ok(!names(p.events).includes(OPEN.id), 'nor by way of the neighborhood'); ok(names(p.events).includes(NIGHT.id));
  r = await stop(PAC, 'undo', { follow: true, events: true }); deepEq(r.left.map(x => x.k).sort(), [PAC, 'e:' + PAC, `e:all@${hood}`].sort());
  // just its events
  r = await stop('e:' + PAC, 'look'); matches(r.name, /^Events from/); eq(r.on, true); r = await stop('e:' + PAC, 'stop'); eq(r.muted, true); ok(r.left.some(x => x.k === PAC), 'its dates carry on'); p = await prof(pat); ok(!names(p.events).includes(OPEN.id));
  const m = await pat.okay('GET', 'marks'); ok(m.muted.some(x => x.k === 'e:' + PAC && /^Events from/.test(x.n))); await pat.okay('POST', 'unmute', { key: 'e:' + PAC }); ok(names((await prof(pat)).events).includes(OPEN.id), 'allowed again, by way of the neighborhood');
  r = await stop(`e:all@${hood}`, 'stop'); deepEq(r.left.map(x => x.k), [PAC]); await stop('*', 'stop'); eq((await pat.okay('GET', 'marks')).follows.length, 0); await api().fails('POST', 'stop', { c: 'a'.repeat(32), k: 'e:' + PAC, do: 'look' }, 'gone', 404);
});

test('following events (step B3): stopping only the listing on the site, whatever page that is done from, stops its events too; both are for the email list to be told, and neither the email job nor the morning’s notifications bring anything from it again; the same for a camp', async ctx => {
  const { site, standin, api, push } = ctx, built = site.read('data/alerts.json'), feed = JSON.parse(built), SOON = '2026-11-11';
  // The made-up camp's only event is cancelled, so the feed gets one from the camp while this runs: the open house's two entries, under its name.
  feed.alerts.push(...feed.alerts.filter(a => a.events && a.events.id === OPEN.id).map(a => ({ ...a, id: a.id.replace(OPEN.id, 'b0000000098'), events: { ...a.events, id: 'b0000000098', host: MJ_CAMP, hoods: [] } })));
  // What the email job would send over the next weeks to an address the email list still has both follows for, as when no browser has told it yet.
  const emailed = async (who, key) => {
    const stops = new Set((await api().okay('GET', 'stopped')).list), id = key.slice(2), at = { email: who.email, school: '', schools: [], programs: key[0] === 'p' ? [id] : [], camps: key[0] === 'c' ? [id] : [], waiting: [], weeks: [], events: [key], muted: [], only: {}, stopCode: (await who.okay('GET', 'marks')).stop, joined: '2026-10-01' };
    const p = withoutStopped(at, stops, feed); return [...Array(45)].flatMap((_, i) => dueFor(p, feed, plus(TODAY, i)).flatMap(d => d.items.map(a => a.id)));
  };
  const posts = tag => push.posts.filter(x => x.path.endsWith('/' + tag)).length, people = [];
  try {
    fs.writeFileSync(path.join(site.pub, 'data/alerts.json'), JSON.stringify(feed));
    for (const [key, event, t] of [[PAC, OPEN.id, 'prog'], [MJ_CAMP, 'b0000000098', 'camp']]) {
      const pat = person(ctx), lee = person(ctx, 'Lee', 'Roe', 'l'), soon = `ev-${event}-soon-2026-11-14`; people.push(pat, lee);
      for (const [who, tag] of [[pat, 'stop-' + t], [lee, 'keep-' + t]]) { await device(who, standin, tag); await who.okay('POST', 'follow', on(key)); const m = await who.okay('POST', 'follow', on('e:' + key, { auto: true })); await who.okay('POST', 'follow_synced', { keys: m.sync }); }
      ok((await emailed(pat, key)).includes(soon), 'before: the email job has its event'); ok((await prof(pat)).ahead.some(d => d.items.some(i => i.id === soon)));
      const m = await pat.okay('POST', 'follow', { key, on: false, test_evday: TODAY });
      eq(m.follows.length, 0, 'both are off'); deepEq([...m.sync].sort((a, b) => a.k.length - b.k.length), [{ k: key, on: false }, { k: 'e:' + key, on: false }], 'both are for the email list to be told');
      deepEq(await emailed(pat, key), [], 'nothing from it by email, even before the email list has been told'); ok((await emailed(lee, key)).includes(soon), 'someone who didn’t stop it still has it');
      const p = await prof(pat); eq(p.ahead.length, 0); eq(p.eventFollows.length, 0); ok(!p.events.some(e => e.why.length));
      await api().okay('POST', 'push_run', { any: true, today: SOON }); eq(posts('stop-' + t), 0, 'no notification from it'); eq(posts('keep-' + t), 1, 'and one for who still follows it');
      eq((await pat.okay('POST', 'follow_synced', { keys: m.sync })).sync.length, 0); ok(!(await pat.okay('GET', 'marks')).muted.length, 'stopped, not muted, like the listing');
    }
    // following a listing without its events, there is only the one to stop; stopping the events leaves the listing
    const kim = person(ctx, 'Kim', 'Roe', 'k'); await kim.okay('POST', 'follow', on(PAC)); deepEq((await kim.okay('POST', 'follow', { key: PAC, on: false })).sync, [{ k: PAC, on: false }]);
    await kim.okay('POST', 'follow', on(PAC)); await kim.okay('POST', 'follow', on('e:' + PAC)); deepEq((await kim.okay('POST', 'follow', { key: 'e:' + PAC, on: false })).follows.map(x => x.k), [PAC]);
    // with the switch off an event follow is kept as it was, whatever is stopped meanwhile
    await kim.okay('POST', 'follow', on('e:' + PAC)); deepEq((await kim.okay('POST', 'follow', { key: PAC, on: false, test_ef: 'off' })).follows, []); deepEq((await kim.okay('GET', 'marks')).follows.map(x => x.k), ['e:' + PAC]);
  } finally { fs.writeFileSync(path.join(site.pub, 'data/alerts.json'), built); for (const who of people) await who.okay('POST', 'push_off', { all: true }).catch(() => {}); }
});

test('following events (step B3): an event on a calendar that its program moves or cancels: one email and one notification to whoever added it, after ten minutes, not at night, once for each change; the page and the calendar say so at once', async ctx => {
  const { site, standin, api, push } = ctx, t = Date.now().toString(36), m = api().as(`evtell${t}@made-institute.com`, 'Robin', 'Vale'), pat = person(ctx, 'Pat', 'Lee'), dana = person(ctx, 'Dana', 'Lee', 'd'), follower = person(ctx, 'Fay', 'Orr', 'f');
  const tell = (o = {}) => api().okay('POST', 'push_run', { events_go: true, events_hour: '10', events_wait: 0, ...o }).then(r => r.eventsTold), mails = who => standin.mail.to(who.email).filter(x => /Sewing Open Studio/.test(x.Subject));
  const save = { listing: MADE, id: LATE.id, title: LATE.title, kind: LATE.kind, topics: LATE.topics, date: LATE.date, start: LATE.start, end: LATE.end, where: 'ours', at: 0, place: '', address: '', ages: LATE.ages, cost: 'free', price: '', signup: 'none', link: '', note: '' };
  noKey(site);
  try {
    await m.okay('POST', 'claim_add', { listing: MADE }); site.eventLive(LATE);
    await pat.okay('POST', 'coparent_invite', { email: dana.email }); await dana.okay('POST', 'coparent_accept', { keep: 'theirs' });
    await dana.okay('POST', 'event_add', { id: LATE.id }); await device(dana, standin, 'evf-dana'); await follower.okay('POST', 'follow', { key: 'e:' + MADE, on: true });
    eq((await tell()).told, 0, 'nothing has changed');
    await m.okay('POST', 'event_save', { ...save, date: plus(LATE.date, 1), start: '14:00', end: '16:00' });
    const seen = (await pat.okay('GET', 'profile')).events.find(e => e.id === LATE.id); eq(seen.d, plus(LATE.date, 1)); eq(seen.ch, true); includes(seen.when, '2 to 4 pm', 'on the calendar at once');
    eq((await tell({ events_wait: 600 })).told, 0, 'the program gets ten minutes to finish'); eq((await tell({ events_hour: '23' })).told, 0, 'not at night'); eq((await tell({ test_ef: 'off' })).told, 0);
    const posts = push.posts.filter(x => x.path.endsWith('/evf-dana')).length;
    eq((await tell()).told, 1); let got = mails(dana); eq(got.length, 1); eq(got[0].Subject, 'Changed: Sewing Open Studio'); includes(got[0].TextBody, '2 to 4 pm'); includes(got[0].TextBody, 'It was '); includes(got[0].TextBody, '/account/#upcoming-events'); includes(got[0].TextBody, 'Hi Dana,'); eq(push.posts.filter(x => x.path.endsWith('/evf-dana')).length, posts + 1);
    eq(mails(pat).length + mails(follower).length, 0, 'the one who added it, not the co-parent or a follower'); eq((await tell()).told, 0, 'once');
    await m.okay('POST', 'event_cancel', { listing: MADE, id: LATE.id }); eq((await tell()).told, 1); got = mails(dana); eq(got.length, 2); matches(got[1].Subject, /^Cancelled: Sewing Open Studio, /); includes(got[1].TextBody, 'has cancelled'); excludes(got[1].TextBody, 'Vale');
    const gone = (await dana.okay('GET', 'profile')).events.find(e => e.id === LATE.id); eq(gone.x, true); eq(gone.on, true, 'it stays, marked, until the family takes it off'); eq((await follower.okay('GET', 'profile')).events.length, 0);
    const pub = (await (await fetch(`${site.base}/groups/api.php?action=claimed`, { headers: { 'X-PAS': '1' } })).json()).events[LATE.id]; eq(pub.x, true);
    // taken off, nothing more comes
    await dana.okay('POST', 'event_remove', { id: LATE.id }); site.eventLive(LATE); eq((await tell()).told, 0);
  } finally { site.eventLive(LATE); await m.okay('POST', 'claim_drop', { listing: MADE }).catch(() => {}); await dana.okay('POST', 'push_off', { all: true }).catch(() => {}); }
});
