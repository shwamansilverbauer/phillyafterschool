// Events from listings (step B1) in the build, from copies of the repository with made-up events (tests/lib/events.mjs):
// with the switch on, each event's page, calendar file and place in the listings, the bulletin listed once ten are
// coming up, what search engines are told, and where a past or paused event's address goes; with it off, nothing of it,
// whatever the data holds; and the build refusing an entry that isn't right. Then the lists the build, the API and the
// gate each keep, which have to be the same, and the two sums they compare.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { test, ok, eq, deepEq, includes, excludes, matches, ROOT, TODAY } from '../lib/harness.mjs';
import { FIXTURES, OPEN, NIGHT, OFF, PAUSED, PAST, ONLINE, PAC, COCO, event, plus, asFile } from '../lib/events.mjs';

function build(list, on) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-events-'));
  for (const f of ['build.mjs', 'site.config.json', 'data', 'src', 'email', 'scripts']) fs.cpSync(path.join(ROOT, f), path.join(work, f), { recursive: true });
  const swFile = path.join(work, 'data/switches.json'), sw = JSON.parse(fs.readFileSync(swFile, 'utf8'));
  fs.writeFileSync(swFile, JSON.stringify({ ...sw, events: on }, null, 2));
  fs.writeFileSync(path.join(work, 'data/events.json'), asFile(list));
  const r = spawnSync('node', ['build.mjs'], { cwd: work, encoding: 'utf8', env: { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1' }, maxBuffer: 64e6 });
  return { r, work, read: rel => fs.readFileSync(path.join(work, 'dist', rel), 'utf8'), has: rel => fs.existsSync(path.join(work, 'dist', rel)), done: () => fs.rmSync(work, { recursive: true, force: true }) };
}
const ld = html => JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)[1]);
const text = html => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');

test('events (step B1): ten or more coming up list the bulletin; each has a page, a calendar file and a place on its listing; a cancelled one says so, and a past or paused one’s address goes to the listing', () => {
  const more = [1, 2, 3, 4, 5, 6, 7, 8].map(n => event(20 + n, { date: plus(TODAY, 40 + n), title: `Made-up event ${n}` }));
  const b = build([...FIXTURES, ...more], true);
  try {
    eq(b.r.status, 0, (b.r.stderr || b.r.stdout).slice(0, 600));
    // An event's own page: what, when, where, what it costs, who posted it, and the two ways to keep it.
    const page = b.read(`bulletin/${NIGHT.slug}/index.html`), words = text(page);
    includes(page, '<h1>Parents’ Night Out</h1>'); includes(words, 'Friday, November 20, 2026, 5 to 9 pm'); includes(words, 'The Bella Vista studio'); includes(words, '$50 a child');
    includes(words, 'Ages 5 to 10'); includes(words, 'Posted by the program on November 2, 2026'); includes(words, 'Sign up on the program’s page');
    includes(page, `href="../../cal/event-${NIGHT.id}.ics"`); includes(page, 'calendar.google.com/calendar/render?action=TEMPLATE'); includes(page, 'cocoacademyphl.com/night-out');
    excludes(page, 'data-ev-map'); excludes(page, 'noindex');
    includes(b.read(`bulletin/${OPEN.slug}/index.html`), 'data-ev-map="39.94121,-75.1522"');   // a street address has a map, loaded only when it's asked for
    excludes(b.read(`bulletin/${OPEN.slug}/index.html`), '<script src="https://unpkg');
    // What search engines read: the event, with the day's own offset, and its place or its being online.
    const g = ld(page)['@graph'], e = g.find(x => x['@type'] === 'Event');
    eq(e.startDate, '2026-11-20T17:00:00-05:00'); eq(e.endDate, '2026-11-20T21:00:00-05:00'); eq(e.eventStatus, 'https://schema.org/EventScheduled'); eq(e.location.name, 'The Bella Vista studio'); eq(e.organizer.name.startsWith('CoCo Academy'), true); eq(e.offers.price, 50);
    const on = ld(b.read(`bulletin/${ONLINE.slug}/index.html`))['@graph'].find(x => x['@type'] === 'Event');
    eq(on.location['@type'], 'VirtualLocation'); eq(on.eventAttendanceMode, 'https://schema.org/OnlineEventAttendanceMode'); eq(on.endDate, undefined, 'no end it wasn’t given'); eq(on.offers.price, 0);
    // The calendar file: the event's own id, its version, the right moment anywhere, an hour when no end is given, and an alarm a day before.
    const ics = b.read(`cal/event-${NIGHT.id}.ics`);
    matches(ics, new RegExp(`UID:${NIGHT.id}@`)); includes(ics, 'DTSTART:20261120T220000Z'); includes(ics, 'DTEND:20261121T020000Z'); includes(ics, 'SEQUENCE:1'); includes(ics, 'TRIGGER:-P1D');
    includes(b.read(`cal/event-${ONLINE.id}.ics`), 'DTEND:20261210T010000Z');
    // Cancelled: its page stays and says so, with nothing to add to a calendar; the file tells a calendar that has it.
    const off = b.read(`bulletin/${OFF.slug}/index.html`);
    matches(off, /<p class="flag ev-flag" data-ev-gone>/); excludes(off, 'data-event-file'); eq(ld(off)['@graph'].find(x => x['@type'] === 'Event').eventStatus, 'https://schema.org/EventCancelled');
    includes(b.read(`cal/event-${OFF.id}.ics`), 'STATUS:CANCELLED'); excludes(b.read(`cal/event-${OFF.id}.ics`), 'VALARM');
    // Past and paused: no page, and the address goes to the listing, for good or for now.
    ok(!b.has(`bulletin/${PAST.slug}/index.html`) && !b.has(`bulletin/${PAUSED.slug}/index.html`), 'no page for a past or a paused one');
    const ht = b.read('.htaccess');
    matches(ht, new RegExp(`301[^\\n]*${PAST.slug}|${PAST.slug}[^\\n]*301`)); matches(ht, new RegExp(`302[^\\n]*${PAUSED.slug}|${PAUSED.slug}[^\\n]*302`));
    // The bulletin: by day, the notice, the filters, and, with ten coming up, in the menu and the sitemap.
    const bul = b.read('bulletin/index.html');
    excludes(bul, 'noindex'); includes(text(bul), 'Programs post their own events here.'); includes(text(bul), 'being here isn’t an endorsement');
    ok(bul.indexOf(OPEN.title) < bul.indexOf(NIGHT.title) && bul.indexOf(NIGHT.title) < bul.indexOf(ONLINE.title), 'in date order');
    for (const s of ['data-ekind="night-out"', 'id="ekind-open-house"', 'id="when-weekend"', 'data-keep-order', 'id="day-2026-11-14"']) includes(bul, s);
    const hits = ld(bul).itemListElement.map(x => x.name); ok(!hits.includes(OFF.title) && hits.includes(OPEN.title), 'a cancelled one isn’t offered to search engines');
    includes(b.read('sitemap.xml'), `/bulletin/${OPEN.slug}/`); includes(b.read('sitemap.xml'), '/bulletin/</loc>');
    matches(b.read('index.html'), /<a [^>]*href="bulletin\/"[^>]*>(<[^>]*>)*Events/);
    // On the listing's page, its card, and the pages of neighborhoods it is close to.
    const own = b.read('programs/philly-art-center-qv/index.html');
    includes(own, 'id="events"'); includes(own, 'Winter Open House'); excludes(own, PAST.title); excludes(own, PAUSED.title);
    const card = b.read('programs/index.html') + b.read('nebinger/index.html');
    ok(card.includes('class="ev-line"'), 'a line on its program’s card');
    includes(b.read('neighborhoods/queen-village/index.html'), 'Events in and near Queen Village'); includes(b.read('neighborhoods/queen-village/index.html'), 'bulletin/?near=queen-village');
    // Nothing paid moves one: the same markup for every host, and no word of who pays.
    excludes(text(bul), 'Premium listing'); excludes(bul, 'data-premium');
    const sw = JSON.parse(b.read('data/events.json')); eq(sw.events.some(x => x.id === OPEN.id), true); ok(!sw.events.some(x => x.id === PAST.id), 'the public file has what is ahead');
  } finally { b.done(); }
}, {});

test('events (step B1): switched off, no page, line, file or word of them, whatever the data holds; and an entry that isn’t right stops the build', () => {
  const off = build(FIXTURES, false);
  try {
    eq(off.r.status, 0, (off.r.stderr || '').slice(0, 600));
    ok(!off.has('bulletin/index.html') && !off.has(`cal/event-${OPEN.id}.ics`) && !off.has('data/events.json'), 'nothing made');
    const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(f => f.isDirectory() ? walk(path.join(d, f.name)) : /\.html$|^sitemap\.xml$|^\.htaccess$/.test(f.name) ? [path.join(d, f.name)] : []);
    const said = walk(path.join(off.work, 'dist')).filter(f => !/\/(edit|privacy)\//.test(f)).filter(f => { const h = fs.readFileSync(f, 'utf8'); return h.includes('bulletin/') || h.includes('ev-line') || h.includes('Winter Open House') || h.includes('data-event'); });
    deepEq(said.map(f => path.relative(off.work, f)), []);
    includes(off.read('groups/api.php'), '"eventsOn":false');
  } finally { off.done(); }
  const { posted, ...old } = event(31);
  const bad = build([event(1), event(1), { ...event(32), host: 'p:nobody-here' }, { ...event(33), phone: '215' }, old, { ...event(34), start: '25:00' }, { ...event(35), end: '09:00' }, { ...event(36), place: {} }, { ...event(37), kind: 'party' }, { ...event(38), topics: [] }, { ...event(39), title: 'x'.repeat(71) }, { ...event(40), status: 'gone' }], true);
  try {
    eq(bad.r.status, 1, 'the build stops');
    for (const w of ['duplicate id', 'same slug', 'isn\'t a listing on the site', 'has no "phone"', 'missing "posted"', 'start must be a time', 'end must be a time after the start', 'place needs a name, an address, or both', 'kind must be one of', 'topics are one or two of', 'title is one line of up to 70', 'status must be live']) includes(bad.r.stderr, w);
  } finally { bad.done(); }
});

test('events (step B1): the build, the API and the gate keep the same kinds, fields and sizes, and work out the same sums', async () => {
  const php = code => JSON.parse(execFileSync('php', ['-r', `eval(substr(file_get_contents(${JSON.stringify(path.join(ROOT, 'src/server/events.php'))}), 0)); ${code}`], { encoding: 'utf8' }));
  const src = fs.readFileSync(path.join(ROOT, 'build.mjs'), 'utf8'), line = n => new Function(`return ${new RegExp(`^const ${n} = (.+);`, 'm').exec(src)[1]}`)();
  const kinds = line('EVENT_KINDS'), fields = line('EVENT_FIELDS'), max = line('EVENT_MAX');
  const api = php('echo json_encode(array(EVENT_KINDS, EVENT_FIELDS, EVENT_MAX, array_merge(EVENT_FACTS, EVENT_WORDS), EVENT_A_PULL));');
  deepEq(Object.entries(api[0]), kinds); deepEq(api[1], fields);
  deepEq(Object.entries(api[2]).sort(), Object.entries(max).sort());
  deepEq([...api[3]].sort(), fields.filter(f => !['id', 'slug', 'host', 'from', 'posted', 'rev'].includes(f)).sort(), 'every field a manager sets is a fact or words');
  const gate = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/gate.config.json'), 'utf8')), cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8'));
  deepEq([...gate.events.kinds].sort(), kinds.map(k => k[0]).sort());
  const types = /const TYPES = \[([\s\S]*?)\n\];/.exec(src)[1], ids = [...types.matchAll(/id: '([a-z-]+)'/g)].map(m => m[1]);
  deepEq([...gate.events.topics].sort(), ids.sort(), 'the gate’s topics are the site’s types');
  for (const [k, v] of Object.entries(gate.events.max)) eq(v, max[k], `the gate's longest ${k}`);
  eq(gate.events.daysAhead, cfg.groups.eventsRules.daysAhead);
  const { eventSum } = await import('../../scripts/gate.mjs?events-build');
  const facts = new Function('createHash', `return ${/^const evFactsSum = (.+);/m.exec(src)[1]}`)((await import('node:crypto')).createHash);
  for (const e of FIXTURES) {
    const [sum, f, when, price] = php(`$e = json_decode(base64_decode('${Buffer.from(JSON.stringify(e)).toString('base64')}'), true); echo json_encode(array(ev_sum($e), ev_facts_sum($e), ev_when($e), ev_price($e)));`);
    eq(eventSum(e), sum, `${e.id}: the gate's sum`); eq(facts(e), f, `${e.id}: the pages' sum`); ok(when && price, 'and words for it');
  }
});
