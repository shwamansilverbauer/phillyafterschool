// Following events and adding them (step B3) in the build and in the morning email job, with made-up events
// (tests/lib/events.mjs). On: the feed's two entries for each event with what a follow is matched on, the Events tick on
// a listing that has one coming up, "Get events like these" on the bulletin, the button on an event's page, the
// calendar address (bulletin/feed.php) against each event's own file, the weekend's events in a school's week and its
// Sunday email, My kids' calendar's parts, and what the API is told. Off: none of it. Then who the email job writes to
// (dueFor), what each email says (eventFor), and what a program changed since the build (withChanges).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { test, ok, eq, deepEq, includes, excludes, matches, ROOT, TODAY } from '../lib/harness.mjs';
import { FIXTURES, OPEN, NIGHT, OFF, ONLINE, PAC, COCO, event, plus, asFile } from '../lib/events.mjs';
import { dueFor, eventFor, eventFits, withChanges, withoutStopped } from '../../scripts/send-alerts.mjs';

function build(list, sw) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-evfollow-'));
  for (const f of ['build.mjs', 'site.config.json', 'data', 'src', 'email', 'scripts']) fs.cpSync(path.join(ROOT, f), path.join(work, f), { recursive: true });
  // "Who's in a group" and asks about space are off in this copy, whatever the owner has them set to: each gives the
  // privacy page a later date of its own.
  const swFile = path.join(work, 'data/switches.json'), now = JSON.parse(fs.readFileSync(swFile, 'utf8'));
  fs.writeFileSync(swFile, JSON.stringify({ ...now, groupWho: false, requests: ['pickup'], newAtSchool: false, schoolSearch: false, ...sw }, null, 2));
  fs.writeFileSync(path.join(work, 'data/events.json'), asFile(list));
  // The privacy page's own date, fixed in this copy: the real one moves whenever the page changes, and what is checked is
  // that the lines about events bring a date of their own only while the switch is on.
  const cfgFile = path.join(work, 'site.config.json'); fs.writeFileSync(cfgFile, JSON.stringify({ ...JSON.parse(fs.readFileSync(cfgFile, 'utf8')), privacyUpdated: '2026-12-15' }, null, 2));
  const r = spawnSync('node', ['build.mjs'], { cwd: work, encoding: 'utf8', env: { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1' }, maxBuffer: 64e6 });
  return { r, work, read: rel => fs.readFileSync(path.join(work, 'dist', rel), 'utf8'), has: rel => fs.existsSync(path.join(work, 'dist', rel)), done: () => fs.rmSync(work, { recursive: true, force: true }) };
}
const text = html => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
// The calendar address, asked the way the server would.
const feedOf = (b, get) => execFileSync('php', ['-r', '$_GET = json_decode($argv[1], true); $_SERVER["DOCUMENT_ROOT"] = $argv[2]; require $argv[2] . "/bulletin/feed.php";', '--', JSON.stringify(get), path.join(b.work, 'dist')], { encoding: 'utf8' });
const entries = ics => [...ics.matchAll(/BEGIN:VEVENT\r\n[\s\S]*?END:VEVENT\r\n/g)].map(m => m[0]);
const rad = x => x * Math.PI / 180, miles = (a, b) => { const h = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2; return 2 * 3958.8 * Math.asin(Math.sqrt(h)); };

// Two more, on a weekend a week out: one on the doorstep of a school, one two days after it was posted.
const NEBINGER = [39.93814, -75.15325];
const SAT = event(31, { title: 'Clay Saturday', slug: 'clay-saturday-0031', date: '2026-11-14', start: '13:00', end: '14:30', place: { name: 'The park', address: '601 Carpenter St', ll: NEBINGER }, topics: ['art'], posted: TODAY });
const QUICK = event(32, { title: 'Quick One', slug: 'quick-one-0032', date: plus(TODAY, 2), posted: TODAY });
const LIST = [...FIXTURES, SAT, QUICK];
// What the privacy page says about opening My kids' calendar, with the switch on and off, with the sentence on each side of it.
const CALENDAR_ON = 'the ones in your profile. Opening it sends nothing about your plans, and stores nothing new except events that something you follow puts on it by itself. It has no link of its own,';
const CALENDAR_OFF = 'the ones in your profile. Opening it stores nothing new and sends nothing about your plans. It has no link of its own,';
let made = null;   // one build with it on, for the tests here that read it
const on = () => (made = made || build(LIST, { events: true, eventsFollow: true }));

test('following events (step B3), on: the feed has each live event twice, with who runs it, its kinds and every neighborhood within a mile; one cancelled, one online and one at short notice are as they should be', () => {
  const b = on();
  eq(b.r.status, 0, (b.r.stderr || b.r.stdout).slice(0, 600));
  const feed = JSON.parse(b.read('data/alerts.json')), of = e => feed.alerts.filter(a => a.events && a.events.id === e.id);
  const [news, soon] = of(OPEN);
  eq(news.id, 'ev-' + OPEN.id); eq(news.kind, 'event'); eq(news.sendOn, '2026-11-03', 'the morning after it went live'); eq(news.say, 'New: Winter Open House, Sat Nov 14');
  eq(soon.id, `ev-${OPEN.id}-soon-2026-11-14`); eq(soon.kind, 'event-soon'); eq(soon.sendOn, '2026-11-11', 'three days before'); eq(soon.say, 'Coming up: Winter Open House, Sat Nov 14');
  eq(news.when, 'Saturday, November 14, 2026, 10 am to noon'); matches(news.text, /^Open house from Philly Art Center.*\. 514 Bainbridge St\. All ages\. Free\.$/); matches(news.url, /\/bulletin\/winter-open-house-philly-art-center-0001\/\?utm_source=klaviyo/);
  eq(news.events.host, PAC); deepEq(news.events.topics, ['art']); deepEq(news.schools, []); deepEq(news.programs, []);
  // every neighborhood whose middle is within the mile, and none past it except the listing's own
  const api = b.read('groups/api.php'), hoods = JSON.parse(/data-ev-like-hood>([\s\S]*?)<\/select>/.exec(b.read('bulletin/index.html'))[1].replace(/[\s\S]*/, s => JSON.stringify([...s.matchAll(/value="([a-z0-9-]+)" data-ll="([\d.-]+),([\d.-]+)"/g)].map(m => [m[1], +m[2], +m[3]]))));
  ok(hoods.length > 60, 'the neighborhoods are offered');
  const inside = hoods.filter(h => miles([h[1], h[2]], SAT.place.ll) <= 1).map(h => h[0]).sort(), outside = hoods.filter(h => miles([h[1], h[2]], SAT.place.ll) > 1).map(h => h[0]);
  deepEq(of(SAT)[0].events.hoods, inside); ok(inside.includes('bella-vista') && outside.length > 40);
  // one at short notice has the news and no reminder; one cancelled, or paused, or over, says nothing
  deepEq(of(QUICK).map(a => a.kind), ['event']); eq(of(QUICK)[0].sendOn, plus(TODAY, 1));
  eq(of(OFF).length, 0); eq(feed.alerts.filter(a => a.events).length, 11);
  deepEq(of(ONLINE)[0].events.hoods, [], 'an online one is near nowhere');
  ok(of(NIGHT)[0].events.hoods.length > 0, 'one with no place on the map takes its listing’s neighborhoods');
  // the words are the owner's to edit, and the API knows the same things about each event
  const words = b.read('edit/emails/index.php'); for (const w of ['New: {title}, {day}', 'Coming up: {title}, {day}', 'you follow {kind} near {hood}', 'Cancelled: {event}, {eventday}', 'Changed: {event}']) includes(words, w);
  const conf = JSON.parse(/json_decode\('(\{"closures"[\s\S]*?\})', true\)/.exec(api)[1].replace(/\\(['\\])/g, '$1'));
  eq(conf.eventsFollow, true); eq(conf.eventHoods['bella-vista'], 'Bella Vista'); deepEq(conf.events[SAT.id].g, inside); eq(conf.events[SAT.id].w, 'The park, 601 Carpenter St'); eq(conf.events[OFF.id].x, 'cancelled');
});

test('following events (step B3), on: the Events tick only where an event is coming up, the bulletin’s box, the button on an event’s page, My kids’ calendar, the privacy page', () => {
  const b = on(), prog = id => b.read(`programs/${id}/index.html`);
  const tick = /data-follow-events="([^"]+)"/;
  eq(tick.exec(prog(PAC.slice(2)))[1].split(' ')[0], 'e:' + PAC); includes(text(prog(PAC.slice(2))), 'An email the morning after it posts an event, and another 3 days before.');
  ok(!/data-follow-ev[^>]*checked/.test(prog(PAC.slice(2))), 'it starts unticked');
  excludes(prog('mister-johns-music'), 'data-follow-events');   // its only event is cancelled
  includes(prog(PAC.slice(2)), 'feed.php?l=p:philly-art-center-qv'); includes(prog(PAC.slice(2)), 'Google’s can take 12 hours or more');
  const bul = b.read('bulletin/index.html');
  includes(bul, 'data-ev-like'); includes(bul, 'Get events like these'); includes(bul, '<option value="music">'); includes(bul, 'webcal://phillyafterschool.org/bulletin/feed.php"');
  const page = b.read(`bulletin/${OPEN.slug}/index.html`);
  matches(page, new RegExp(`<button type="button" class="btn primary when-in" data-ev-add="${OPEN.id}"`)); matches(page, /<a class="btn primary when-out" href="[^"]+" data-event-file="file"><span[^>]*>Add to my calendar/); includes(page, 'data-track="event"');
  // whether an event is on a family's calendar is part of its plans: the button and the line under it are hidden from recordings
  matches(page, /<button [^>]*data-ev-add="[^>]*data-clarity-mask="true"[^>]*>/); matches(page, /<p [^>]*data-ev-said[^>]*data-clarity-mask="true"[^>]*>/);
  excludes(b.read(`bulletin/${OFF.slug}/index.html`), 'data-ev-add');
  const cal = b.read('calendar/index.html'); includes(cal, 'id="year-o-ev"'); includes(cal, 'id="year-evf"');
  includes(text(b.read('privacy/index.html')), 'Events you put on My kids’ calendar'); includes(text(b.read('privacy/index.html')), 'Last updated December 23, 2026');
  // an automatic follow puts its events on the calendar when the page is opened, and the page says so
  includes(text(b.read('privacy/index.html')), CALENDAR_ON); excludes(b.read('privacy/index.html'), 'stores nothing new and sends');
  includes(b.read('account/index.html'), 'data-events-follow="1"');
});

test('following events (step B3), on: “Subscribe on my phone” gives, word for word, the entries each event’s own file has, for a listing, a kind near a neighborhood, or everything; nothing in it says who asked', () => {
  const b = on(), file = e => entries(b.read(`cal/event-${e.id}.ics`))[0], shown = LIST.filter(e => e.status !== 'paused' && e.date >= TODAY).sort((x, y) => x.date.localeCompare(y.date) || x.start.localeCompare(y.start) || x.title.localeCompare(y.title));
  const all = feedOf(b, {}); deepEq(entries(all), shown.map(file)); eq(entries(all).length, 7);
  includes(all, `UID:${OFF.id}@`); includes(all, 'STATUS:CANCELLED'); includes(all, 'X-WR-CALNAME:Philly After School events\r\n'); ok(all.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n') && all.endsWith('END:VCALENDAR\r\n'));
  deepEq(entries(feedOf(b, { l: PAC })), shown.filter(e => e.host === PAC).map(file)); matches(feedOf(b, { l: PAC }), /X-WR-CALNAME:Events from Philly Art Center/);
  const near = feedOf(b, { near: 'bella-vista', t: 'art' }); ok(entries(near).includes(file(SAT)) && !entries(near).includes(file(ONLINE)) && !entries(near).includes(file(NIGHT))); includes(near, 'X-WR-CALNAME:Art & making events near Bella Vista');
  ok(entries(feedOf(b, { near: 'bella-vista' })).includes(file(NIGHT)), 'every kind');
  eq(entries(feedOf(b, { l: 'p:nobody-here' })).length, 0, 'an unknown listing is an empty calendar');
  for (const bad of [{ near: 'nowhere' }, { t: 'party' }, { l: 'x' }, { l: PAC, near: 'bella-vista' }, { l: ['a'] }]) includes(feedOf(b, bad), 'isn\'t one of this site');
});

test('following events (step B3), on: a school’s week has up to three weekend events within a mile, a week with only those counts, and the Sunday email says where every event is', () => {
  const b = on(), feed = JSON.parse(b.read('data/alerts.json'));
  const page = b.read('nebinger/index.html'), week = page.slice(page.indexOf('id="this-week"'), page.indexOf('</section>', page.indexOf('id="this-week"')));
  includes(text(week), 'Winter Open House'); includes(text(week), 'Clay Saturday'); includes(week, `data-event="${SAT.id}"`); includes(week, 'See every event coming up');
  const mail = feed.alerts.find(a => a.id === 'week-nebinger-2026-11-09');
  ok(mail, 'the week is worth an email'); const evs = mail.lines.filter(l => l.ev);
  deepEq(evs.map(l => l.when), ['Saturday', 'Saturday', 'More events']); matches(evs[0].what, /^Winter Open House, Philly Art Center.*, 10 am to noon$/); eq(evs[2].what, 'Every event coming up is at phillyafterschool.org/bulletin/'); eq(evs[1].at, 'Saturday, November 14, 2026, 1 to 2:30 pm');
  // a school far away has none of them
  const far = feed.alerts.filter(a => a.kind === 'week' && !a.lines.some(l => l.ev)); ok(far.length > 10);
  ok(!feed.alerts.some(a => a.kind === 'week' && a.lines.filter(l => l.ev && l.ev !== '*').length > 3));
});

test('following events (step B3), off: no tick, no box, no calendar address, no entries in the feed or the week, the file for everyone, and nothing told to the API; on without “Events” does nothing', () => {
  for (const sw of [{ events: true, eventsFollow: false }, { events: false, eventsFollow: true }]) {
    const b = build(LIST, sw);
    try {
      eq(b.r.status, 0, (b.r.stderr || b.r.stdout).slice(0, 600));
      const feed = JSON.parse(b.read('data/alerts.json'));
      ok(!feed.events && !feed.alerts.some(a => a.events || (a.lines || []).some(l => l.ev))); ok(!b.has('bulletin/feed.php'));
      for (const f of [`programs/${PAC.slice(2)}/index.html`, 'account/index.html', 'calendar/index.html', 'nebinger/index.html']) { const h = b.read(f); for (const w of ['data-follow-events', 'data-events-follow', 'year-o-ev', 'year-evf', 'ev-phone', 'wk-event"']) excludes(h, w); }
      excludes(b.read('privacy/index.html'), 'Events you put on'); includes(text(b.read('privacy/index.html')), 'Last updated December 15, 2026');
      includes(text(b.read('privacy/index.html')), CALENDAR_OFF); excludes(b.read('privacy/index.html'), 'puts on it by itself');
      excludes(b.read('edit/emails/index.php'), 'New: {title}, {day}'); excludes(b.read('groups/api.php'), '"eventHoods"');
      includes(b.read('edit/switches/index.php'), 'Follow events and add them to a calendar');
      if (sw.events) { const p = b.read(`bulletin/${OPEN.slug}/index.html`); excludes(p, 'data-ev-add'); excludes(p, 'when-in" data-ev'); excludes(p, 'data-track="event"'); matches(p, new RegExp(`<a class="btn primary" href="../../cal/event-${OPEN.id}.ics" data-event-file="file"><span[^>]*>Add to my calendar`)); excludes(b.read('bulletin/index.html'), 'data-ev-like'); }
    } finally { b.done(); }
  }
});

// ----- the morning email job -----
const person = (o = {}) => ({ email: 'pat@example.test', school: '', schools: [], programs: [], camps: [], waiting: [], weeks: [], events: [], muted: [], only: {}, stopCode: 'a'.repeat(32), joined: '2026-10-01', ...o });
const days = (p, feed, from = '2026-11-01', n = 45) => { const out = {}; for (let i = 0; i < n; i++) { const d = plus(from, i); for (const x of dueFor(p, feed, d).filter(y => y.id === 'weekly-' + d)) out[d] = x.items.map(a => a.id); } return out; };

test('the email job (step B3): a follower of one program’s events hears about each twice; a follower of a kind near a neighborhood only inside the mile; whoever follows only the listing, nothing; a muted listing stays muted', () => {
  const b = on(), feed = JSON.parse(b.read('data/alerts.json'));
  const mine = days(person({ events: [PAC] }), feed);
  deepEq(mine['2026-11-03'], ['ev-' + OPEN.id, 'ev-' + ONLINE.id], 'the morning after, one email with both'); deepEq(mine['2026-11-11'], [`ev-${SAT.id}-soon-2026-11-14`, `ev-${OPEN.id}-soon-2026-11-14`].sort()); ok(mine[plus(TODAY, 1)].includes('ev-' + QUICK.id));
  deepEq(days(person({ programs: [PAC.slice(2)] }), feed)['2026-11-03'] || [], [], 'following the listing alone brings no events');
  const hoods = feed.alerts.find(a => a.id === 'ev-' + SAT.id).events.hoods, nearly = Object.keys(feed.events.hoods).find(h => !hoods.includes(h));
  const near = k => Object.values(days(person({ events: [k] }), feed)).flat();
  ok(near(`art@${hoods[0]}`).includes('ev-' + SAT.id), 'just inside the mile'); ok(!near(`art@${nearly}`).includes('ev-' + SAT.id), 'outside it'); ok(!near(`music@${hoods[0]}`).includes('ev-' + SAT.id), 'another kind'); ok(near(`all@${hoods[0]}`).includes('ev-' + SAT.id), 'every kind');
  ok(!near('all@' + hoods[0]).includes('ev-' + ONLINE.id), 'an online one is for the program’s own followers');
  // stopped: that program's events, or the whole listing; following the events themselves again wins over the listing's stop
  const key = `all@${hoods[0]}`;
  for (const muted of [['e:' + PAC], [PAC]]) ok(!Object.values(days(person({ events: [key], muted }), feed)).flat().some(id => id.includes(SAT.id)), 'muted: ' + muted);
  ok(Object.values(days(person({ events: [PAC], muted: [PAC] }), feed)).flat().length > 0);
  const h = k => createHash('sha256').update('a'.repeat(32) + '|' + k).digest('hex');
  deepEq(withoutStopped(person({ events: [PAC, key] }), new Set([h('e:' + key)]), feed).events, [PAC]); deepEq(withoutStopped(person({ events: [PAC] }), new Set([h('mute|e:' + PAC)]), feed).muted, ['e:' + PAC]); deepEq(withoutStopped(person({ events: [PAC] }), new Set([h('*')]), feed).events, []);
});

test('the email job (step B3): one email a morning, worded from the feed: the subject, why it came, and a stop link for the follow and for that program’s events', () => {
  const b = on(), feed = JSON.parse(b.read('data/alerts.json')), hoods = feed.alerts.find(a => a.id === 'ev-' + OPEN.id).events.hoods, key = `art@${hoods.includes('bella-vista') ? 'bella-vista' : hoods[0]}`, hood = feed.events.hoods[key.split('@')[1]];
  const p = person({ events: [key] }), due = dueFor(p, feed, '2026-11-03').find(d => d.id === 'weekly-2026-11-03'), m = eventFor(p, due, feed);
  eq(m.subject, 'New: Winter Open House, Sat Nov 14'); eq(m.heading, 'Just posted'); eq(m.reason, `you follow art & making near ${hood}`); eq(m.dates[0].button, 'See the event'); matches(m.preview, /^Winter Open House: Open house from/);
  deepEq(m.stops.map(s => s.url.split('&k=')[1]), ['e:' + key, 'e:' + PAC]); eq(m.stops[0].name, `art & making events near ${hood}`); matches(m.stops[1].name, /^events from Philly Art Center/);
  const s = dueFor(p, feed, '2026-11-11').find(d => d.id === 'weekly-2026-11-11'), sm = eventFor(p, s, feed); matches(sm.subject, /^Coming up: .*, Sat Nov 14, plus 1 more date$/); eq(sm.heading, 'Coming up'); includes(sm.intro, '3 days ahead');
  // with a school's dates in the same email, it is still one email and says both reasons
  const both = person({ school: 'nebinger', events: [PAC] }), every = Object.keys(feed.alerts.reduce((o, a) => ({ ...o, [a.sendOn]: 1 }), {})).sort().map(d => dueFor(both, feed, d).filter(x => x.id === 'weekly-' + d)).filter(x => x.length);
  ok(every.every(x => x.length === 1), 'one a morning'); const mix = every.map(x => x[0]).find(x => x.items.some(a => a.events) && x.items.some(a => !a.events)); if (mix) matches(eventFor(both, mix, feed).reason, /you asked for Nebinger dates.* and you follow events from/);
  // someone new gets what is already coming up in the welcome, each event once
  const w = dueFor(person({ events: [PAC], joined: '2026-11-11' }), feed, '2026-11-12').find(d => d.kind === 'welcome'); eq(new Set(w.items.map(a => a.events.id)).size, w.items.length); includes(eventFor(person({ events: [PAC] }), w, feed).intro, 'Here are the events already coming up.');
});

test('the email job (step B3): an event cancelled or moved since the build is left out or carries its new day, and its reminder moves with it; the Sunday email leaves a cancelled one out', () => {
  const b = on(), feed = JSON.parse(b.read('data/alerts.json')), c = (id, x) => withChanges(feed, { [id]: x });
  eq(withChanges(feed, {}), feed);
  ok(!c(OPEN.id, { x: true, d: OPEN.date, when: 'x' }).alerts.some(a => a.events && a.events.id === OPEN.id), 'cancelled');
  const moved = c(OPEN.id, { x: false, d: '2026-11-21', when: 'Saturday, November 21, 2026, 10 am to noon', where: 'Free Library, 1901 Vine St', price: '$5' }).alerts.filter(a => a.events && a.events.id === OPEN.id);
  deepEq(moved.map(a => [a.id, a.sendOn, a.date]), [['ev-' + OPEN.id, '2026-11-03', '2026-11-21'], [`ev-${OPEN.id}-soon-2026-11-21`, '2026-11-18', '2026-11-21']]); eq(moved[0].say, 'New: Winter Open House, Sat Nov 21'); matches(moved[0].text, /\. Free Library, 1901 Vine St\. All ages\. \$5\.$/); eq(moved[0].when, 'Saturday, November 21, 2026, 10 am to noon');
  eq(c(OPEN.id, { x: false, d: '2026-11-05', when: 'Thursday', where: '', price: '' }).alerts.filter(a => a.events && a.events.id === OPEN.id).length, 1, 'too soon for a reminder now');
  includes(c(OPEN.id, { m: true }).alerts.find(a => a.id === 'ev-' + OPEN.id).text, 'Its details may have changed');
  const wk = f => f.alerts.find(a => a.id === 'week-nebinger-2026-11-09'), one = wk(c(SAT.id, { x: true })); ok(!one.lines.some(l => l.ev === SAT.id) && one.lines.some(l => l.ev === OPEN.id)); excludes(one.text, 'Clay Saturday');
  const none = wk(withChanges(feed, { [SAT.id]: { x: true }, [OPEN.id]: { x: true } })); ok(!none || !none.lines.some(l => l.ev), 'nor the line about more events');
  const only = wk(feed).only; eq(!none, !!only, 'and a week with nothing else sends nothing');
  // the site's own copy of the two rules says the same (event_fits, push_events and push_due in groups-api.php)
  const src = fs.readFileSync(path.join(ROOT, 'src/server/groups-api.php'), 'utf8'), fn = n => { const i = src.indexOf(`function ${n}(`); return src.slice(i, src.indexOf('\n}\n', i) + 2); };
  const php = (follows, muted, f, ch, day) => JSON.parse(execFileSync('php', ['-r', ['event_fits', 'push_events', 'push_due'].map(fn).join('\n') + '\n$in = json_decode(stream_get_contents(STDIN), true); $o = array(); foreach ($in["days"] as $d) $o[] = array_map(function ($a) { return array($a["id"], $a["text"]); }, push_due($in["f"], $in["m"], push_events($in["feed"], $in["ch"]), $d)); echo json_encode($o);'], { encoding: 'utf8', input: JSON.stringify({ f: follows, m: muted, feed: f, ch, days: day }), maxBuffer: 64e6 }));
  const span = [...Array(40)].map((_, i) => plus('2026-11-01', i)), hood = feed.alerts.find(a => a.id === 'ev-' + SAT.id).events.hoods[0];
  for (const [ev, muted, ch] of [[[PAC], [], {}], [[`all@${hood}`], [], { [SAT.id]: { x: true } }], [[`art@${hood}`, COCO], ['e:' + PAC], {}], [[`all@${hood}`], [PAC], {}], [[PAC], [PAC], { [OPEN.id]: { d: '2026-11-21', when: 'W', where: 'P', price: 'F' } }]]) {
    const js = span.map(d => { const f = withChanges(feed, ch), x = dueFor(person({ events: ev, muted }), f, d).find(y => y.id === 'weekly-' + d); return (x ? x.items : []).map(a => [a.id, a.text]); });
    deepEq(php(ev.map(k => 'e:' + k), muted, feed, ch, span), js, JSON.stringify([ev, muted, ch]));
  }
});

test('following events (step B3): the Tag Manager file sends each new event with its own fields, and nothing that names a neighborhood, a listing or an event', () => {
  const v = JSON.parse(fs.readFileSync(path.join(ROOT, 'analytics/gtm-import-ga4-clarity.json'), 'utf8')).containerVersion, vars = v.variable.map(x => x.name);
  for (const [name, fields] of Object.entries({ pas_event_follow: ['follow_kind', 'program_type'], pas_event_add: ['method'], pas_events: ['step'] })) {
    const tag = v.tag.find(x => x.name === 'GA4 - Event - ' + name), trigger = v.trigger.find(x => x.triggerId === tag.firingTriggerId[0]); eq(trigger.name, 'CE - ' + name);
    deepEq(tag.parameter.find(x => x.key === 'eventSettingsTable').list.map(x => x.map[0].value), fields); ok(fields.every(f => vars.includes('DLV - ' + f)));
  }
  for (const list of [v.tag.map(x => x.tagId), v.trigger.map(x => x.triggerId), v.variable.map(x => x.variableId), vars]) eq(new Set(list).size, list.length, 'each number and name once');
});

test('following events (step B3): a neighborhood’s follow and a listing’s are told apart, and the made-up build is put away', () => {
  const ev = { host: 'p:a', topics: ['music'], hoods: ['bella-vista'] };
  deepEq(eventFits({ events: ['p:a', 'music@bella-vista', 'all@bella-vista', 'music@newbold', 'art@bella-vista'] }, ev), ['p:a', 'music@bella-vista', 'all@bella-vista']);
  deepEq(eventFits({}, ev), []);
  if (made) made.done(); made = null;
});
