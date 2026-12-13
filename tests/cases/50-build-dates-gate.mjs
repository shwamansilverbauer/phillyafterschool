// Sign-up dates need an account ("datesNeedAccount", a switch on /edit/switches/; docs/pages.md "Sign-up dates need an
// account"). Built from a copy of the repository with a fixture program given a next term and two dates (one the day
// the price goes up) in one school week, and a camp of its own given a date and its "Signing up" words: once with the
// switch on, once off. On, every date and those words are in the page behind .when-in, with a lock in their place
// that comes back to the same page, the sign-up calendar shows a preview instead of its list, and the structured data
// says which parts are for signed-in visitors. Off, nothing of that is in any page.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test, ok, eq, includes, excludes, ROOT, TODAY } from '../lib/harness.mjs';

const WEEK = '2026-11-16';   // the Monday after the tests' fixed day (2026-11-09): the school page's "The week after"
const DATES = [
  { date: '2026-11-17', label: 'Winter 2027 registration opens', kind: 'open' },
  { date: '2026-11-18', label: 'Last day for the early-bird price ($40 off)', kind: 'early' },
];
const NEXT_TERM = 'Winter 2027 runs January 9 to March 6; new students can register until November 19.';
const CAMP_DATE = { date: '2026-12-01', label: 'Summer 2027 registration opens', kind: 'open' };
const CAMP_SIGNUP = 'Summer 2027 registration opens December 1 at 9 am.';

function buildWith(on) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-gate-'));
  for (const f of ['build.mjs', 'site.config.json', 'data', 'src', 'email', 'scripts']) fs.cpSync(path.join(ROOT, f), path.join(work, f), { recursive: true });
  const cfg = JSON.parse(fs.readFileSync(path.join(work, 'site.config.json'), 'utf8'));
  delete cfg.groups.datesNeedAccount; delete cfg.groups.signupDates;
  fs.writeFileSync(path.join(work, 'site.config.json'), JSON.stringify(cfg, null, 2));
  const swFile = path.join(work, 'data/switches.json'), sw = fs.existsSync(swFile) ? JSON.parse(fs.readFileSync(swFile, 'utf8')) : {};
  fs.writeFileSync(swFile, JSON.stringify({ ...sw, signupDates: true, datesNeedAccount: on }, null, 2));   // as /edit/switches/ turns it
  const programs = JSON.parse(fs.readFileSync(path.join(work, 'data/programs.json'), 'utf8'));
  const schools = JSON.parse(fs.readFileSync(path.join(work, 'data/schools.json'), 'utf8'));
  const p = programs.find(x => !x.scope && !x.notPosted && x.register && !x.clubs && Object.entries(x.schools || {}).some(([id, l]) => l.relation === 'pickup' && schools.some(s => s.id === id)));
  const school = schools.find(s => p.schools[s.id] && p.schools[s.id].relation === 'pickup');
  p.register.dates = DATES.map(d => ({ ...d })); p.register.nextTerm = NEXT_TERM;
  const campsFile = JSON.parse(fs.readFileSync(path.join(work, 'data/camps.json'), 'utf8'));
  const c = campsFile.camps.find(x => !x.program);
  c.dates = [{ ...CAMP_DATE }]; c.signup = CAMP_SIGNUP;
  fs.writeFileSync(path.join(work, 'data/programs.json'), JSON.stringify(programs, null, 2) + '\n');
  fs.writeFileSync(path.join(work, 'data/camps.json'), JSON.stringify(campsFile, null, 1) + '\n');
  const r = spawnSync('node', ['build.mjs'], { cwd: work, encoding: 'utf8', env: { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1' }, maxBuffer: 64e6 });
  const read = rel => fs.readFileSync(path.join(work, 'dist', rel), 'utf8');
  return { ok: r.status === 0, out: (r.stdout || '') + (r.stderr || ''), read, p, school, c, done: () => fs.rmSync(work, { recursive: true, force: true }) };
}
const ld = html => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
const paywalled = html => ld(html).some(j => (j['@graph'] || [j]).some(n => n['@type'] === 'WebPage' && n.isAccessibleForFree === false && n.hasPart && n.hasPart.cssSelector === '.dates-gated'));
// the HTML of the element that starts at the first match of `open` (a tag's opening text), to its closing tag
function element(html, open) {
  const at = html.indexOf(open); if (at < 0) return '';
  const tag = /^<(\w+)/.exec(open)[1], re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'g');
  re.lastIndex = at; let depth = 0, m;
  while ((m = re.exec(html))) { depth += m[1] ? -1 : 1; if (!depth) return html.slice(at, re.lastIndex); }
  return html.slice(at);
}

test('sign-up dates need an account (on): each listing’s dates, its next term and a camp’s “Signing up” are behind .when-in with a lock that comes back to the page; the sign-up calendar is a preview; search engines are told', async () => {
  const b = buildWith(true);
  try {
    ok(b.ok, b.out.slice(-2000));
    // The program's own page: "Next term" (the words and both dates) behind the lock, with the anchor the sign-in lands on.
    const page = b.read(`programs/${b.p.id}/index.html`);
    const hidden = element(page, '<div class="when-in dates-gated"><span class="anchor" id="signup-dates">');
    ok(hidden, 'the next term is in a gated block with the anchor');
    includes(hidden, 'new students can register until November 19'); includes(hidden, `cal/${b.p.id}-2026-11-17.ics`); includes(hidden, 'data-date="2026-11-18"');
    const lock = element(page, '<div class="cal date-lock when-out">');
    includes(lock, '2 sign-up dates are posted, including when the price goes up.');
    includes(lock, `account/?next=d:p:${b.p.id}"`); includes(lock, `register/?next=d:p:${b.p.id}"`);
    includes(lock, 'Log in to see them'); includes(lock, 'Create a free account'); includes(lock, 'data-plan-cta="dates-listing"');
    excludes(lock, '2026-11-1', 'no date in the lock');
    ok(paywalled(page), 'the program page’s structured data marks .dates-gated as for signed-in visitors');
    // Its card on the school's page, and the school's week.
    const sp = b.read(`${b.school.id}/index.html`);
    const card = element(sp, `<article class="prog" id="${b.p.id}"`);
    includes(card, '<div class="when-in dates-gated">'); includes(card, `account/?next=d:p:${b.p.id}"`); excludes(card, 'id="signup-dates"', 'no anchor on a card');
    const week = element(sp, '<section class="section this-week" id="this-week">');
    ok(/<span class="wk-signup when-in dates-gated"><a [^>]*>Sign-ups, /.test(week) && /<span class="wk-signup when-in dates-gated"><a [^>]*>Price goes up, /.test(week), 'each sign-up line of the week is gated');
    includes(week, `account/?next=d:s:${b.school.id}"`); includes(week, 'data-plan-cta="dates-week"');
    includes(week, 'A sign-up date is posted.'); includes(week, 'A sign-up date is posted: the day the price goes up.');
    ok(paywalled(sp), 'and the school page’s');
    // A camp of its own: "Signing up" and "Dates" gated, and a "Signing up" row with the lock in their place.
    const cp = b.read(`summer-camps/${b.c.id}/index.html`);
    ok(cp.includes(`<dt class="when-in dates-gated">Signing up</dt><dd class="when-in dates-gated"><span class="anchor" id="signup-dates"></span>`), 'its words, with the anchor');
    includes(cp, `<dt class="when-in dates-gated">Dates</dt><dd class="dates when-in dates-gated">`);
    const campLock = element(cp, '<dd class="when-out">');
    includes(campLock, 'A sign-up date is posted.'); includes(campLock, `account/?next=d:c:${b.c.id}"`); includes(campLock, 'Log in to see it');
    excludes(campLock, 'December 1', 'the words stay behind the lock');
    ok(paywalled(cp), 'and the camp page’s');
    // The sign-up calendar: its list gated in one block, a preview in its place.
    const dp = b.read('sign-up-dates/index.html');
    const list = element(dp, '<div class="when-in dates-gated" id="dates-list">');
    const rows = (dp.match(/<div class="drow dk-/g) || []).length;
    ok(rows > 2, 'the page has rows'); eq((list.match(/<div class="drow dk-/g) || []).length, rows, 'every row is inside the gated block');
    includes(list, 'data-filters'); includes(list, 'id="no-match"');
    const tease = element(dp, '<section class="section date-tease when-out" id="see-dates">');
    includes(tease, `${rows} dates ahead, in one list`);
    const counts = [...tease.matchAll(/<li class="dk-(\w+)"><b>(\d+)<\/b>/g)].map(m => +m[2]);
    eq(counts.reduce((a, n) => a + n, 0), rows, 'the counts by kind add up to the rows');
    // Who has posted: each listing once, A to Z, the first twelve as links and a count of the rest.
    const keys = new Set([...list.matchAll(/data-key="([pc]:[a-z0-9-]+)"/g)].map(m => m[1]));
    const names = [...element(tease, '<p class="tease-who">').matchAll(/<a href="[^"]+">([^<]+)<\/a>/g)].map(m => m[1]);
    includes(tease, 'Posted so far by'); eq(names.length, Math.min(12, keys.size), 'twelve names at most');
    eq(JSON.stringify(names), JSON.stringify([...names].sort((x, y) => x.localeCompare(y))), 'A to Z');
    if (keys.size > 12) includes(tease, `and ${keys.size - 12} more`);
    includes(tease, 'account/?next=dates"'); includes(tease, 'register/?next=dates"'); includes(tease, 'data-plan-cta="dates-page"');
    excludes(tease, 'data-date=', 'no dates in the preview');
    ok(/<p class="dkind-key when-in">/.test(dp), 'the key to the kinds goes with the list');
    ok(paywalled(dp), 'the calendar’s structured data marks the list');
    ok(ld(dp).some(j => (j['@graph'] || []).some(n => n['@type'] === 'ItemList')), 'and keeps its list of listings');
    excludes(dp, 'noindex', 'the page stays in search');
    // Every sentence of the lock and the preview is editable on /edit/ (T()).
    for (const s of ['Log in to see them', 'Free with an account', 'Posted so far by']) ok(new RegExp(`<span data-copy="[0-9a-f]{10}">${s}</span>`).test(dp + lock), s);
  } finally { b.done(); }
});

test('sign-up dates need an account (off): every date shows as before, with no lock, no preview and no paywall markup', async () => {
  const b = buildWith(false);
  try {
    ok(b.ok, b.out.slice(-2000));
    for (const rel of [`programs/${b.p.id}/index.html`, `${b.school.id}/index.html`, `summer-camps/${b.c.id}/index.html`, 'sign-up-dates/index.html']) {
      const html = b.read(rel);
      excludes(html, 'dates-gated', rel); excludes(html, 'date-lock', rel); excludes(html, 'date-tease', rel); excludes(html, 'isAccessibleForFree', rel);
      excludes(html, 'id="signup-dates"', rel);
    }
    const page = b.read(`programs/${b.p.id}/index.html`);
    includes(page, 'new students can register until November 19'); includes(page, `cal/${b.p.id}-2026-11-18.ics`);
    includes(b.read(`summer-camps/${b.c.id}/index.html`), `<dt>Signing up</dt><dd>${CAMP_SIGNUP}</dd>`);
    ok(/<span class="wk-signup"><a /.test(b.read(`${b.school.id}/index.html`)), 'the week’s sign-up lines are plain');
  } finally { b.done(); }
});
