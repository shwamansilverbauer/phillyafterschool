// Sign-up dates need an account ("datesNeedAccount", a switch on /edit/switches/; docs/pages.md "Sign-up dates need an
// account"). Built from a copy of the repository with fixtures: a program given a next term and two dates in one school
// week (sign-ups open, and the day the price goes up), a second program with only a sign-ups-open date and its own next
// term, and a camp of its own given a sign-ups-open date, an aid deadline and its "Signing up" words. Once with the
// switch on, once off. On, the day sign-ups open shows to everyone; the other kinds, and the words beside them, are in
// the page behind .when-in with a lock that comes back to the same page; the sign-up calendar locks those rows' dates;
// the home page's Sign-up dates box is for signed-in visitors; and the structured data says which parts are for
// signed-in visitors. Off, nothing of that is in any page.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test, ok, eq, includes, excludes, ROOT, TODAY } from '../lib/harness.mjs';

const DATES = [
  { date: '2026-11-17', label: 'Winter 2027 registration opens', kind: 'open' },
  { date: '2026-11-18', label: 'Last day for the early-bird price ($40 off)', kind: 'early' },
];
const NEXT_TERM = 'Winter 2027 runs January 9 to March 6; the early-bird price ends November 18.';
const OPEN_ONLY = { date: '2026-11-20', label: 'Spring session registration opens', kind: 'open' };
const OPEN_TERM = 'Spring 2027 runs February 1 to May 15.';
const CAMP_DATES = [{ date: '2026-12-01', label: 'Summer 2027 registration opens', kind: 'open' }, { date: '2026-12-05', label: 'Financial aid applications due', kind: 'aid' }];
const CAMP_SIGNUP = 'Summer 2027 registration opens December 1 at 9 am; aid applications are due December 5.';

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
  const fits = x => !x.scope && !x.notPosted && x.register && !x.clubs && !x.weekend && !x.daysOff;
  const p = programs.find(x => fits(x) && Object.entries(x.schools || {}).some(([id, l]) => l.relation === 'pickup' && schools.some(s => s.id === id)));
  const school = schools.find(s => p.schools[s.id] && p.schools[s.id].relation === 'pickup');
  p.register.dates = DATES.map(d => ({ ...d })); p.register.nextTerm = NEXT_TERM;
  const q = programs.find(x => fits(x) && x.id !== p.id);
  q.register.dates = [{ ...OPEN_ONLY }]; q.register.nextTerm = OPEN_TERM;
  const campsFile = JSON.parse(fs.readFileSync(path.join(work, 'data/camps.json'), 'utf8'));
  const c = campsFile.camps.find(x => !x.program);
  c.dates = CAMP_DATES.map(d => ({ ...d })); c.signup = CAMP_SIGNUP;
  fs.writeFileSync(path.join(work, 'data/programs.json'), JSON.stringify(programs, null, 2) + '\n');
  fs.writeFileSync(path.join(work, 'data/camps.json'), JSON.stringify(campsFile, null, 1) + '\n');
  const r = spawnSync('node', ['build.mjs'], { cwd: work, encoding: 'utf8', env: { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1' }, maxBuffer: 64e6 });
  const read = rel => fs.readFileSync(path.join(work, 'dist', rel), 'utf8');
  return { ok: r.status === 0, out: (r.stdout || '') + (r.stderr || ''), read, p, q, school, c, done: () => fs.rmSync(work, { recursive: true, force: true }) };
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
// the sign-up calendar's row with that id
function row(html, id) {
  const at = html.indexOf(`id="${id}"`); if (at < 0) return '';
  return element(html.slice(html.lastIndexOf('<div class="drow', at)), '<div class="drow');
}

test('sign-up dates need an account (on): sign-ups open for everyone; the other kinds and the words beside them behind .when-in with a lock that comes back to the page; the calendar’s rows locked to match; the home page’s box for signed-in visitors; search engines told', async () => {
  const b = buildWith(true);
  try {
    ok(b.ok, b.out.slice(-2000));
    // The program's own page: the opening day shows; the early-price day and the words beside it are locked.
    const page = b.read(`programs/${b.p.id}/index.html`);
    includes(page, '<span class="cal" data-date="2026-11-17">', 'sign-ups open: for everyone');
    includes(page, '<span class="cal when-in dates-gated" data-date="2026-11-18">', 'the day the price goes up: signed in');
    includes(page, '<div class="when-in dates-gated">Winter 2027 runs January 9 to March 6; the early-bird price ends November 18.</div>', 'and the words beside it');
    includes(page, '<span class="anchor" id="signup-dates"></span>', 'where a sign-in from the lock lands');
    const lock = element(page, '<span class="cal date-lock when-out">');
    includes(lock, 'When the price goes up is posted.'); includes(lock, 'Log in to see it'); includes(lock, 'Create a free account');
    includes(lock, `account/?next=d:p:${b.p.id}"`); includes(lock, `register/?next=d:p:${b.p.id}"`); includes(lock, 'data-plan-cta="dates-listing"');
    excludes(lock, '2026-11-18', 'no date in the lock');
    ok(paywalled(page), 'the program page’s structured data marks .dates-gated as for signed-in visitors');
    // A program with only a sign-ups-open date: nothing locked, no lock, no paywall markup.
    const open = b.read(`programs/${b.q.id}/index.html`);
    includes(open, OPEN_TERM); includes(open, '<span class="cal" data-date="2026-11-20">');
    excludes(open, 'dates-gated'); excludes(open, 'date-lock'); excludes(open, 'isAccessibleForFree');
    // Its card on the school's page, and the school's week.
    const sp = b.read(`${b.school.id}/index.html`);
    const card = element(sp, `<article class="prog" id="${b.p.id}"`);
    includes(card, '<span class="cal" data-date="2026-11-17">'); includes(card, '<span class="cal when-in dates-gated" data-date="2026-11-18">');
    includes(card, `account/?next=d:p:${b.p.id}"`); excludes(card, 'id="signup-dates"', 'no anchor on a card');
    const week = element(sp, '<section class="section this-week" id="this-week">');
    ok(/<span class="wk-signup"><a [^>]*>Sign-ups, /.test(week), 'the week’s sign-ups-open line: for everyone');
    ok(/<span class="wk-signup when-in dates-gated"><a [^>]*>Price goes up, /.test(week), 'its price line: signed in');
    includes(week, `account/?next=d:s:${b.school.id}"`); includes(week, 'data-plan-cta="dates-week"'); includes(week, 'When the price goes up is posted.');
    ok(paywalled(sp), 'and the school page’s');
    // A camp of its own: the opening day shows; the aid deadline and the "Signing up" words beside it are locked.
    const cp = b.read(`summer-camps/${b.c.id}/index.html`);
    const dd = element(cp, '<dd class="dates">');
    includes(dd, '<span class="anchor" id="signup-dates"></span>'); includes(dd, '<span class="cal" data-date="2026-12-01">'); includes(dd, '<span class="cal when-in dates-gated" data-date="2026-12-05">');
    const campLock = element(dd, '<span class="cal date-lock when-out">');
    includes(campLock, 'When aid applications are due is posted.'); includes(campLock, `account/?next=d:c:${b.c.id}"`);
    includes(cp, `<dt class="when-in dates-gated">Signing up</dt><dd class="when-in dates-gated">${CAMP_SIGNUP}</dd>`);
    ok(paywalled(cp), 'and the camp page’s');
    // The sign-up calendar: every row stays (the page is for search), the locked rows' date, label and calendar links
    // behind the login, a line above the list.
    const dp = b.read('sign-up-dates/index.html');
    const openRow = row(dp, `d-p-${b.p.id}-2026-11-17`), earlyRow = row(dp, `d-p-${b.p.id}-2026-11-18`), aidRow = row(dp, `d-c-${b.c.id}-2026-12-05`);
    includes(openRow, '<p class="drow-when"><span>'); excludes(openRow, 'dates-gated'); excludes(openRow, 'drow-locked');
    for (const r of [earlyRow, aidRow]) {
      includes(r, '<p class="drow-when when-in dates-gated">'); includes(r, '<p class="drow-when drow-locked when-out">');
      includes(r, '<p class="drow-label when-in dates-gated">'); includes(r, '<p class="drow-acts when-in dates-gated">');
      includes(r, '<p class="drow-acts drow-lockline when-out">'); includes(r, 'account/?next=dates"'); includes(r, 'data-plan-cta="dates-page"');
      includes(r, 'class="drow-name"', 'its name still shows');
    }
    const band = element(dp, '<div class="cal date-lock date-band when-out">');
    includes(band, 'When sign-ups open is for everyone.'); includes(band, 'register/?next=dates"');
    ok(/<p class="dkind-key">/.test(dp), 'the key to the kinds is for everyone');
    ok(paywalled(dp), 'the calendar’s structured data marks the locked parts');
    ok(ld(dp).some(j => (j['@graph'] || []).some(n => n['@type'] === 'ItemList')), 'and keeps its list of listings');
    excludes(dp, 'noindex', 'the page stays in search');
    // The home page: Sign-up dates in the parents' box is for someone signed in.
    const home = b.read('index.html');
    ok(/<span class="when-in" style="display:contents"><a class="start-go" href="sign-up-dates\/">/.test(home), 'the home page’s Sign-up dates is for signed-in visitors');
    // Every sentence of the locks and the line is editable on /edit/ (T()).
    for (const s of ['Log in to see it', 'When the price goes up is posted.', 'Free with an account']) ok(new RegExp(`<span data-copy="[0-9a-f]{10}">${s.replace('.', '\\.')}</span>`).test(dp + page), s);
  } finally { b.done(); }
});

test('sign-up dates need an account (off): every date and its words show as before, with no lock, no locked rows and no paywall markup, and the home page’s box for everyone', async () => {
  const b = buildWith(false);
  try {
    ok(b.ok, b.out.slice(-2000));
    for (const rel of [`programs/${b.p.id}/index.html`, `${b.school.id}/index.html`, `summer-camps/${b.c.id}/index.html`, 'sign-up-dates/index.html', 'index.html']) {
      const html = b.read(rel);
      excludes(html, 'dates-gated', rel); excludes(html, 'date-lock', rel); excludes(html, 'drow-locked', rel); excludes(html, 'isAccessibleForFree', rel);
      excludes(html, 'id="signup-dates"', rel);
    }
    const page = b.read(`programs/${b.p.id}/index.html`);
    includes(page, NEXT_TERM); includes(page, '<span class="cal" data-date="2026-11-18">');
    includes(b.read(`summer-camps/${b.c.id}/index.html`), `<dt>Signing up</dt><dd>${CAMP_SIGNUP}</dd>`);
    ok(/<span class="wk-signup"><a [^>]*>Price goes up, /.test(b.read(`${b.school.id}/index.html`)), 'the week’s price line is plain');
    ok(/<div class="start-list">\s*<a class="start-go" href="[^"]*"[^>]*>[\s\S]*?<a class="start-go" href="sign-up-dates\/">/.test(b.read('index.html')), 'the home page’s Sign-up dates for everyone');
  } finally { b.done(); }
});
