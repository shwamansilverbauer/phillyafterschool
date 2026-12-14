// The autopilot gate and step M2's fields: a manager's edit from the listing tools that sets a program's weekend
// classes, sign-up dates, sign-up link, next term and day-off camp dates, or a camp's weeks (with runs and skips), hours,
// care, price and sign-up dates, passes with no quote once the site confirms it (told_check); held when the site
// doesn't, when it writes a weekend block's link (weekend classes added go to a person), and by the gate's usual holds
// on dates, prices and closing times. Its own copy of the gate (a fresh import), against a stand-in on this machine for
// the site's told_check: nothing here reaches a real site.
import http from 'node:http';
import crypto from 'node:crypto';
import { test, eq, includes } from '../lib/harness.mjs';

const TODAY = '2026-11-21';
const siteTold = new Map();   // edit id -> { listing, sum, verified }
let origin = '';
async function gate() {
  if (!origin) {
    const server = http.createServer((req, res) => {
      const u = new URL(req.url, 'http://x'), host = String(req.headers['x-test-host'] || '').replace(/^www\./, '');
      const json = (code, o) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
      if (host === 'phillyafterschool.org' && u.pathname === '/groups/api.php' && u.searchParams.get('action') === 'told_check') {
        const t = siteTold.get(+u.searchParams.get('id'));
        if (!t || t.listing !== u.searchParams.get('listing')) return json(200, { ok: true, known: false, match: false, verified: false });
        return json(200, { ok: true, known: true, match: t.sum === u.searchParams.get('sum'), verified: t.verified });
      }
      res.writeHead(404); res.end('no');
    });
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    server.unref();
    origin = `http://127.0.0.1:${server.address().port}`;
  }
  process.env.GATE_TEST_ORIGIN = origin; process.env.GATE_TODAY = TODAY;
  const g = await import('../../scripts/gate.mjs?step-m2');   // a copy of its own, reading this origin and day
  g._reset();
  return g;
}

const school = { id: 'bayside', name: 'Bayside Elementary School', shortName: 'Bayside', aliases: ['Bayside'], address: '100 Test St, Philadelphia, PA 19147', website: 'https://bayside.philasd.org/', grades: 'K-5', lastReviewed: '2026-11-01' };
const SITE = 'https://sunnyclub.example/';
const sunny = () => ({ id: 'sunny-club', name: 'Sunny Club', types: ['art'], website: SITE, hours: '3:00 to 6:00 pm', cost: '$200 a month', price: 'paid', pickupBy: '6:00 pm',
  schools: { bayside: { relation: 'pickup', checked: '2026-11-01' } }, sources: [{ label: 'Sunny Club', url: SITE + 'after-school/' }], lastVerified: '2026-11-01',
  register: { how: 'online', url: SITE + 'register', dates: [{ date: '2026-12-01', label: 'Winter sign-ups open', kind: 'open' }] },
  weekend: { summary: 'Sunday art for ages 6 to 10.', days: ['sun'], times: { sun: '10 am to noon' }, term: 'Winter 2027: January 3 to March 14.', cost: '$300 a term.', url: SITE + 'weekend', sources: [{ label: 'Weekend', url: SITE + 'weekend' }] },
  daysOff: { summary: 'Day camp when schools close.', url: SITE + 'camp', dates: ['2026-11-25'] } });
const sunnyCamp = () => ({ id: 'sunny-camp', name: 'Sunny Camp', what: 'Day camp', types: ['daycamp'], website: SITE + 'summer', season: 2026, weeks: 'June 15 to August 21, 2026', hours: '9 am to 3 pm',
  extended: 'Early care from 8 am.', cost: '$425 a week', weekly: 425, dates: [], sources: [{ label: 'Camp', url: SITE + 'summer' }], checked: TODAY, check: { url: SITE + 'summer', how: 'fetch', look: 'The weeks and the price' } });
const world = (programs, camps = []) => ({ 'data/programs.json': programs, 'data/schools.json': [school], 'data/camps.json': { camps }, 'data/geo.json': { places: {} }, 'data/reading.json': [], 'data/news.json': [], 'data/school-dates.json': { schools: {} }, 'data/reviews.json': [] });
const at = (o, p) => p.split('.').reduce((x, k) => (x == null ? undefined : x[k]), o);
const told = fields => ({ on: TODAY, by: 'program manager', how: 'from its listing tools', fields, says: 'What the manager set.' });
const reasons = v => [...v.whole, ...v.items.flatMap(i => i.held)].join(' | ');
// One manager's edit (manager-edit-…) as the site makes it: the change, a told entry, and the evidence records the
// gate sums; the site's told_check answers for edit 21 on that sum when "verified".
async function judge(kind, before, after, paths, { verified = true } = {}) {
  const g = await gate();
  const key = kind === 'c' ? 'c:sunny-camp' : 'p:sunny-club', branch = `manager-edit-${key.slice(2)}-21`;
  const recs = [...paths, 'told'].map(k => ({ path: k, old: at(before, k) ?? null, new: at(after, k) ?? null, source: SITE, quote: '', read: TODAY, how: 'person' }));
  siteTold.set(21, { listing: key, sum: crypto.createHash('sha256').update(g.toldLines(21, key, recs)).digest('hex'), verified });
  const file = kind === 'c' ? 'data/camps.json' : 'data/programs.json';
  const w = x => kind === 'c' ? world([sunny()], [x]) : world([x]);
  return g.judge({ before: w(before), after: w(after), changed: [file, `evidence/${branch}.json`], evidenceText: JSON.stringify({ run: branch, items: [{ item: 'e21', kind: 'told', outcome: 'published', listing: key, edit: 21, fields: recs }] }), branch, buildCheck: false });
}

test('the gate and step M2’s fields: a program’s weekend classes, sign-up dates, sign-up link, next term and day-off camp dates from the listing tools pass with no quote once the site confirms them, and are held when it doesn’t', async () => {
  const b = sunny();
  const paths = ['weekend.days', 'weekend.times', 'weekend.summary', 'weekend.term', 'weekend.cost', 'register.dates', 'register.url', 'register.nextTerm', 'daysOff.dates'];
  const a = { ...b,
    weekend: { ...b.weekend, days: ['sat', 'sun'], times: { sat: '9 to 11 am', sun: '10 am to noon' }, summary: 'Saturday and Sunday art for ages 6 to 10.', term: 'Spring 2027: March 21 to June 6, with no class March 28 or May 9.', cost: '$320 a term.' },
    register: { ...b.register, url: SITE + 'sign-up', nextTerm: 'Sign-ups for Fall 2027 open March 1, 2027.', dates: [...b.register.dates, { date: '2027-01-15', label: 'The lower price ends', kind: 'early' }] },
    daysOff: { ...b.daysOff, dates: ['2026-11-25', '2026-12-23'] }, told: [told(paths)] };
  let v = await judge('p', b, a, paths);
  eq(v.verdict, 'publish', reasons(v));
  v = await judge('p', b, a, paths, { verified: false });
  eq(v.verdict, 'held'); includes(reasons(v), 'couldn’t confirm it came from the program’s own claim');
  // Weekend classes added to a listing that had none write the block's link and source: not a field the tools set
  // by themselves, so the gate never lets that go by itself (the site sends it to a person anyway).
  const bare = { ...b }; delete bare.weekend;
  const added = { ...bare, weekend: { days: ['sat'], times: { sat: '9 to 11 am' }, summary: 'Saturday art.', url: SITE, sources: [{ label: 'Sunny Club, from the program', url: SITE }] }, told: [told(['weekend.days', 'weekend.times', 'weekend.summary'])] };
  v = await judge('p', bare, added, ['weekend.days', 'weekend.times', 'weekend.summary', 'weekend.url', 'weekend.sources']);
  eq(v.verdict, 'held'); includes(reasons(v), 'couldn’t confirm');
});

test('the gate and step M2’s fields: a camp’s weeks (with runs and skips), summer, hours, care, price and sign-up dates pass once the site confirms them; the usual holds still apply to a confirmed edit (a date a year out, a big price move, a closing time moved hours)', async () => {
  const b = sunnyCamp();
  const paths = ['weeks', 'runs', 'skips', 'season', 'hours', 'extended', 'weekly', 'cost', 'dates'];
  const a = { ...b, weeks: 'June 14 to August 20, 2027, no camp the week of July 5', runs: [['2027-06-14', '2027-08-20']], skips: ['2027-07-05'], season: 2027, hours: '9 am to 3:30 pm',
    extended: 'Early care from 8 am. Late care to 5:30 pm, $105 a week.', weekly: 450, cost: '$450 a week', dates: [{ date: '2027-01-11', label: 'Summer 2027 registration opens', kind: 'open' }], told: [told(paths)] };
  let v = await judge('c', b, a, paths);
  eq(v.verdict, 'publish', reasons(v));
  v = await judge('c', b, a, paths, { verified: false });
  eq(v.verdict, 'held');
  // Confirmed, and still held for Josh by the gate's own rules.
  const far = { ...a, dates: [{ date: '2028-02-01', label: 'Summer 2028 registration opens', kind: 'open' }] };
  v = await judge('c', b, far, paths);
  eq(v.verdict, 'held'); includes(reasons(v), 'more than 12 months away');
  const dear = { ...a, weekly: 900, cost: '$900 a week' };
  v = await judge('c', b, dear, paths);
  eq(v.verdict, 'held'); includes(reasons(v), 'A price moves by more than 40%');
  const late = { ...a, hours: '9 am to 6 pm' };
  v = await judge('c', b, late, paths);
  eq(v.verdict, 'held'); includes(reasons(v), 'A closing time moves by more than an hour');
});
