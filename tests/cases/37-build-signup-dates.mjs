// The sign-up calendar (Phase 14, Part 2): every date ahead on /sign-up-dates/, each date's kind beside it on the
// listing, and the emails, notifications and Sunday week worded by kind. Built from a copy of the repository with a
// fixture program given one date of each kind in one school week (and one already past), and a camp given an aid
// deadline: once with "signupDates" on, once with it taken out. The schedule of the emails must be the same both ways.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test, ok, eq, deepEq, includes, excludes, ROOT, TODAY } from '../lib/harness.mjs';
import { eventFor, dueFor } from '../../scripts/send-alerts.mjs';
import { kindOf } from '../../scripts/date-kinds.mjs';

const WEEK = '2026-11-16';   // the Monday after the tests' fixed day (2026-11-09)
const FIXTURE = [
  { date: '2026-11-02', label: 'Fall sign-ups opened', kind: 'open' },                       // already past: drops off
  { date: '2026-11-16', label: 'Winter 2027 registration opens', kind: 'open' },
  { date: '2026-11-17', label: 'Last day for the early-bird price ($40 off)', kind: 'early' },
  { date: '2026-11-18', label: 'Scholarship applications due' , kind: 'aid' },
  { date: '2026-11-19', label: 'Last day to enroll for winter', kind: 'last' },
];
const CAMP_DATE = { date: '2026-12-01', label: 'Financial aid applications for summer 2027 due', kind: 'aid' };

// A program that picks up from a school with a page (so it is in that school's week), and a camp tied to no program.
function fixtures() {
  const programs = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/programs.json'), 'utf8'));
  const schools = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/schools.json'), 'utf8'));
  const p = programs.find(x => !x.scope && !x.notPosted && x.register && Object.entries(x.schools || {}).some(([id, l]) => l.relation === 'pickup' && schools.some(s => s.id === id)));
  const school = schools.find(s => p.schools[s.id] && p.schools[s.id].relation === 'pickup');
  const campsFile = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/camps.json'), 'utf8'));
  const c = campsFile.camps.find(x => !x.program);
  return { programs, p, school, campsFile, c };
}
function buildWith(on, change = () => {}) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-dates-'));
  for (const f of ['build.mjs', 'site.config.json', 'data', 'src', 'email', 'scripts']) fs.cpSync(path.join(ROOT, f), path.join(work, f), { recursive: true });
  const cfg = JSON.parse(fs.readFileSync(path.join(work, 'site.config.json'), 'utf8'));
  delete cfg.groups.signupDates;
  fs.writeFileSync(path.join(work, 'site.config.json'), JSON.stringify(cfg, null, 2));
  const swFile = path.join(work, 'data/switches.json'), sw = fs.existsSync(swFile) ? JSON.parse(fs.readFileSync(swFile, 'utf8')) : {};
  fs.writeFileSync(swFile, JSON.stringify({ ...sw, signupDates: on }, null, 2));   // the switch, as /edit/switches/ turns it
  const f = fixtures();
  const p = f.programs.find(x => x.id === f.p.id); p.register.dates = FIXTURE.map(d => ({ ...d }));
  const c = f.campsFile.camps.find(x => x.id === f.c.id); c.dates = [{ ...CAMP_DATE }];
  change(f);
  fs.writeFileSync(path.join(work, 'data/programs.json'), JSON.stringify(f.programs, null, 2) + '\n');
  fs.writeFileSync(path.join(work, 'data/camps.json'), JSON.stringify(f.campsFile, null, 1) + '\n');
  const r = spawnSync('node', ['build.mjs'], { cwd: work, encoding: 'utf8', env: { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1' }, maxBuffer: 64e6 });
  const read = rel => fs.readFileSync(path.join(work, 'dist', rel), 'utf8');
  return { work, ok: r.status === 0, out: (r.stdout || '') + (r.stderr || ''), read, has: rel => fs.existsSync(path.join(work, 'dist', rel)), feed: () => JSON.parse(read('data/alerts.json')), p: f.p, school: f.school, c: f.c, done: () => fs.rmSync(work, { recursive: true, force: true }) };
}
const signupFeed = (feed, p, c) => feed.alerts.filter(a => (a.programs || []).includes(p.id) && /^reg-/.test(a.id) || (a.camps || []).includes(c.id) && /^campreg-/.test(a.id));
const person = (p, c) => ({ joined: '2026-10-01', programs: [p.id], camps: [c.id], schools: [], weeks: [] });

test('the sign-up calendar on: every date ahead in date order with its kind and filters, the kind beside each date on the listing, the links to the page, and nothing past', async () => {
  const b = buildWith(true);
  try {
    ok(b.ok, b.out.slice(-2000));
    const page = b.read('sign-up-dates/index.html');
    const rows = [...page.matchAll(/<div class="drow dk-(\w+)" id="d-([pc])-([a-z0-9-]+)-(\d{4}-\d{2}-\d{2})"[^>]*data-dkind="(\w+)"/g)].map(m => ({ kind: m[1], type: m[2], id: m[3], date: m[4], dkind: m[5] }));
    ok(rows.length > 4, 'the page has rows');
    deepEq(rows.map(r => r.date), [...rows.map(r => r.date)].sort(), 'in date order');
    ok(rows.every(r => r.date >= TODAY), 'nothing past');
    const mine = rows.filter(r => r.type === 'p' && r.id === b.p.id);
    deepEq(mine.map(r => [r.date, r.dkind]), FIXTURE.slice(1).map(d => [d.date, d.kind]), 'the fixture program’s four dates, each with its kind, and not the one that has passed');
    ok(rows.some(r => r.type === 'c' && r.id === b.c.id && r.dkind === 'aid' && r.date === CAMP_DATE.date), 'the camp’s aid deadline');
    for (const [k, label] of [['open', 'Opens'], ['early', 'Price goes up'], ['aid', 'Aid due'], ['last', 'Last day']]) {
      includes(page, `<span class="dkind dk-${k}"><span data-copy="`); includes(page, `>${label}</span></span>`);
      includes(page, `id="dkind-${k}" data-f="dkind" data-v="${k}"`);
    }
    includes(page, 'id="dkind-ALL"'); includes(page, 'data-remember="kind type hood plan" data-noun="date" data-nouns="dates"');
    includes(page, `data-key="p:${b.p.id}"`); includes(page, `data-key="c:${b.c.id}"`);
    includes(page, 'id="by-kind"'); includes(page, 'id="age-ALL"'); includes(page, 'id="type-ALL"'); excludes(page, 'id="grade-ALL"');
    // What fits each school: its part of the city, for the camps and classes (a saved school narrows the list to it).
    const unq = v => v.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#39;/g, "'");
    const fit = JSON.parse(unq(/data-fit="([^"]*)"/.exec(page)[1]));
    ok(fit[b.school.id] && fit[b.school.id].a.length && fit[b.school.id].n, 'the school has its part of the city: ' + JSON.stringify(fit[b.school.id]));
    ok(Object.keys(JSON.parse(unq(/data-fit-ll="([^"]*)"/.exec(page)[1]))).length > 10, 'and where the schools are, for the distances');
    includes(page, 'data-fit-line hidden'); includes(page, 'data-mi hidden');
    ok(page.indexOf('November 2026') < page.indexOf('December 2026'), 'a month at a time');
    includes(page, `cal/${b.p.id}-2026-11-17.ics`); includes(page, 'calendar.google.com/calendar/render');
    includes(page, `data-follow="p:${b.p.id}"`); includes(page, `data-follow="c:${b.c.id}"`);
    eq((page.match(/data-follow="[pc]:[^"]*"[^>]*data-groups/g) || []).length, 1, 'one row carries the accounts’ settings');
    includes(page, 'Get these by email'); includes(page, 'data-follow-pick');
    includes(page, '<title>When summer camp registration opens in Philadelphia');
    excludes(page, 'name="robots" content="noindex"');
    // The listing: the kind beside each date, and the past date gone.
    const listing = b.read(`programs/${b.p.id}/index.html`);
    for (const label of ['Opens', 'Price goes up', 'Aid due', 'Last day']) includes(listing, `>${label}</span></span> <b>`);
    excludes(listing, 'Fall sign-ups opened');
    const campPage = b.read(`summer-camps/${b.c.id}/index.html`);
    includes(campPage, '<span class="dkind dk-aid">'); includes(campPage, '/sign-up-dates/');
    // Linked from the menu and the footer, the summer camps list and the home page, and in the sitemap.
    const home = b.read('index.html');
    ok((home.match(/sign-up-dates\//g) || []).length >= 3, 'the menu, the footer and the parents’ box on the home page');
    includes(b.read('summer-camps/index.html'), 'sign-up-dates/');
    includes(b.read('sitemap.xml'), '/sign-up-dates/</loc>');
    // My kids' calendar is handed the kinds that aren't "open".
    includes(b.read('calendar/index.html'), '"label":"Last day for the early-bird price ($40 off)","k":"early"');
    // /edit/emails/ lists the new words.
    if (b.has('edit/emails/index.php')) includes(b.read('edit/emails/index.php'), 'Sign-up dates by kind');
  } finally { b.done(); }
});

test('the sign-up calendar on: the emails and notifications lead with the kind, the Sunday week names it, and when anything is sent doesn’t change', async () => {
  const on = buildWith(true), off = buildWith(false);
  try {
    ok(on.ok, on.out.slice(-2000)); ok(off.ok, off.out.slice(-2000));
    const fOn = on.feed(), fOff = off.feed();
    // The schedule: the same entries, sent the same days, expiring the same days.
    const plan = f => signupFeed(f, on.p, on.c).map(a => [a.id, a.kind, a.sendOn, a.expires || '']).sort();
    deepEq(plan(fOn), plan(fOff), 'the same entries and days, on or off');
    const who = person(on.p, on.c);
    for (const day of ['2026-11-15', '2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-30']) {
      const ids = f => dueFor(who, f, day).map(d => [d.id, d.items.map(a => a.id)]);
      deepEq(ids(fOn), ids(fOff), 'dueFor on ' + day);
    }
    // Each entry carries its kind and its words; off, none do.
    const items = signupFeed(fOn, on.p, on.c);
    const say = { open: `sign-ups open at ${on.p.name}`, early: `last day for the early price at ${on.p.name}`, aid: `aid applications due at ${on.p.name}`, last: `last day to enroll at ${on.p.name}` };
    for (const d of FIXTURE.slice(1)) {
      const news = items.find(a => a.id === `reg-${on.p.id}-${d.date}`);
      eq(news.dateKind, d.kind); eq(news.say, say[d.kind]);
      includes(news.when, ' · ');
    }
    ok(signupFeed(fOff, off.p, off.c).every(a => !('say' in a) && !('dateKind' in a) && !a.when.includes(' · ')), 'off: as before');
    eq(items.find(a => (a.camps || []).includes(on.c.id)).say, `aid applications due at ${on.c.name}`);
    // The email's subject.
    const subject = (feed, id) => { const a = feed.alerts.find(x => x.id === id); return eventFor({ programs: [on.p.id], camps: [], schools: [], weeks: [] }, { kind: 'weekly', id: 'weekly-x', items: [a] }, feed).subject; };
    eq(subject(fOn, `reg-${on.p.id}-2026-11-17-eve`), `Tomorrow: last day for the early price at ${on.p.name}`);
    eq(subject(fOn, `reg-${on.p.id}-2026-11-19-day`), `Today: last day to enroll at ${on.p.name}`);
    eq(subject(fOn, `reg-${on.p.id}-2026-11-18`), `Wed, Nov 18: aid applications due at ${on.p.name}`);
    eq(subject(fOn, `reg-${on.p.id}-2026-11-16-day`), `Today: sign-ups open at ${on.p.name}`);
    eq(subject(fOff, `reg-${on.p.id}-2026-11-17-eve`), `Tomorrow: ${on.p.name}`, 'off: as before');
    // The Sunday week at the school the program picks up from.
    const week = f => f.alerts.find(a => a.id === `week-${on.school.id}-${WEEK}`);
    const text = week(fOn).text;
    for (const w of ['Sign-ups, ', 'Price goes up, ', 'Aid due, ', 'Last day, ']) includes(text, w + on.p.name + ':');
    const offText = week(fOff).text;
    excludes(offText, 'Price goes up,'); includes(offText, `Sign-ups, ${on.p.name}: Last day for the early-bird price`);
    includes(on.read(`${on.school.id}/index.html`), `Price goes up, ${on.p.name}`);
    // The notification on a phone (push_note on the host), with and without the words.
    const src = fs.readFileSync(path.join(ROOT, 'src/server/groups-api.php'), 'utf8');
    const fn = /function push_note\(array \$items, array \$feed\): array \{[\s\S]*?\n\}\n/.exec(src)[0];
    const php = (a) => {
      const file = path.join(on.work, 'note.php');
      fs.writeFileSync(file, `<?php\n${fn}\n$a = json_decode(file_get_contents('php://stdin'), true);\necho json_encode(push_note(array($a), array('site' => 'https://example.test')));\n`);
      const r = spawnSync('php', [file], { input: JSON.stringify(a), encoding: 'utf8' });
      eq(r.status, 0, r.stderr); return JSON.parse(r.stdout);
    };
    eq(php(fOn.alerts.find(a => a.id === `reg-${on.p.id}-2026-11-17-eve`)).title.slice(0, 40), `Tomorrow: last day for the early price at ${on.p.name}`.slice(0, 40));
    eq(php(fOn.alerts.find(a => a.id === `reg-${on.p.id}-2026-11-18`)).title.slice(0, 30), `Wed, Nov 18: aid applications due at ${on.p.name}`.slice(0, 30));
    eq(php(fOff.alerts.find(a => a.id === `reg-${on.p.id}-2026-11-17-eve`)).title, `Tomorrow: ${on.p.name}`.slice(0, 90), 'off: as before');
  } finally { on.done(); off.done(); }
});

test('the sign-up calendar off: no page, no label beside a date, no link to it; a kind the build doesn’t know is refused either way', async () => {
  const b = buildWith(false);
  try {
    ok(b.ok, b.out.slice(-2000));
    ok(!b.has('sign-up-dates/index.html'), 'no page');
    excludes(b.read(`programs/${b.p.id}/index.html`), 'class="dkind');
    excludes(b.read('index.html'), 'sign-up-dates/');
    excludes(b.read('summer-camps/index.html'), 'sign-up-dates/');
    excludes(b.read('sitemap.xml'), 'sign-up-dates');
    excludes(b.read('calendar/index.html'), '"k":"early"');
    if (b.has('edit/emails/index.php')) excludes(b.read('edit/emails/index.php'), 'Sign-up dates by kind');
  } finally { b.done(); }
  const bad = buildWith(false, f => { f.programs.find(x => x.id === f.p.id).register.dates[1].kind = 'soon'; });
  try {
    ok(!bad.ok, 'the build stops');
    includes(bad.out, `"kind" on a date is one of "open", "early", "aid", "last" (it says "soon" for 2026-11-16)`);
  } finally { bad.done(); }
});

test('the script that set the kinds reads a label the way the dates in the data were read', async () => {
  eq(kindOf('Summer 2027 registration opens at 10 am').kind, 'open');
  eq(kindOf('Last day for the 5% early-bird discount').kind, 'early');
  eq(kindOf('Last day for $50 off the Youth Musical Theatre Camps').kind, 'early');
  eq(kindOf('Last day of early-bird tuition ($645 a week; $695 after)').kind, 'early');
  eq(kindOf('Scholarship applications due').kind, 'aid');
  eq(kindOf('Spring 2027 registration closes').kind, 'last');
  eq(kindOf('Last day to enroll in most classes for 2026–27 (tuition prorated)').kind, 'last');
  const odd = kindOf('Last day to change a Winter/Spring registration');
  eq(odd.kind, 'last'); eq(odd.check, true, 'a deadline that isn’t about signing up is marked to check');
  // Every date in the data has a kind, and it is one of the four.
  const all = [...JSON.parse(fs.readFileSync(path.join(ROOT, 'data/programs.json'), 'utf8')).flatMap(p => p.register?.dates || []), ...JSON.parse(fs.readFileSync(path.join(ROOT, 'data/camps.json'), 'utf8')).camps.flatMap(c => c.dates || [])];
  ok(all.every(d => ['open', 'early', 'aid', 'last'].includes(d.kind)), 'every date in the data has its kind');
});
