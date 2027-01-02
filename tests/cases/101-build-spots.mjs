// Asks about space (step C3) in the built pages: the "Tell me when a spot opens" / "Ask about space" slots, the page a
// manager's one-tap answer lands on, what the date emails' feed carries, the filter's mark and the privacy page; the two
// switches one at a time, and nothing at all with both off. The tests' own site is built with both on
// (tests/lib/harness.mjs); the other ways are built here from a copy of the repository.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test, ok, eq, deepEq, includes, excludes, ROOT, TODAY } from '../lib/harness.mjs';
import { programs, schools, camps, upcomingDaysOff, daysOn, rebuilt } from '../lib/data.mjs';

const slotsOf = html => html.match(/<div class="ask-pickup ask-spot"[^>]*>/g) || [];
const pages = () => {
  const p = programs().find(x => !x.scope && Object.keys(x.schools || {}).length), s = schools().find(x => p.schools[x.id]);
  const c = camps().camps.find(x => !x.program), tied = camps().camps.find(x => x.program && programs().some(y => y.id === x.program));
  return { p, s, c, tied };
};

test('on: a slot on a program’s page, a camp’s and a camp’s inside its program’s; on a school page’s cards “Tell me when a spot opens” alone; the answer page, quiet and out of search', async (ctx) => {
  const { p, s, c, tied } = pages(), read = f => ctx.site.read(f);
  const prog = slotsOf(read(`programs/${p.id}/index.html`)).filter(x => x.includes(`data-spot="p:${p.id}"`));
  eq(prog.length, 1); includes(prog[0], 'id="ask-spot"'); includes(prog[0], 'data-spot-kinds="spot space"'); includes(prog[0], 'data-accounts='); includes(prog[0], ' hidden');
  const camp = slotsOf(read(`summer-camps/${c.id}/index.html`)).filter(x => x.includes(`data-spot="c:${c.id}"`));
  eq(camp.length, 1, 'a camp’s own page'); includes(camp[0], 'id="ask-spot"');
  if (tied) { const t = slotsOf(read(`programs/${tied.program}/index.html`)).filter(x => x.includes(`data-spot="c:${tied.id}"`)); eq(t.length, 1, 'a camp on its program’s page'); includes(t[0], `id="ask-spot-${tied.id}"`); }
  const school = read(`${s.id}/index.html`), cards = slotsOf(school);
  ok(cards.length > 0, 'the school page’s cards have one');
  for (const x of cards) { includes(x, 'data-spot-kinds="spot"'); excludes(x, 'id="ask-spot"'); }
  includes(school, 'data-has-space="1"');
  excludes(read('programs/index.html'), 'data-has-space', 'the filter is on school pages alone');
  // the answer page: no address in search or the sitemap, and nothing loaded from another site
  const ans = read('managers/space/index.html');
  includes(ans, 'data-space-answer'); includes(ans, 'noindex'); excludes(ans, 'googletagmanager'); excludes(ans, 'klaviyo');
  excludes(read('sitemap.xml'), 'managers/space');
  includes(read('privacy/index.html'), 'If you ask to hear when a program or camp has a spot');
  includes(read('privacy/index.html'), 'Five days before that answer comes down');
});

test('the date emails’ feed: the words, the 14 days, and on each entry the listings it names; a day off carries its camps, an event nothing', async (ctx) => {
  // Two programs with a camp on the first day off ahead, and one of them with a sign-up date: this test's own.
  const feed = JSON.parse(rebuilt(ctx.site, ['data/alerts.json'], ({ programs }) => {
    const [a, b] = programs.filter(x => x.daysOff && !x.hidden), day = upcomingDaysOff()[0];
    for (const x of [a, b]) x.daysOff.dates = [...new Set([...x.daysOff.dates, day])].sort();
    a.register.dates = [{ date: daysOn(20), label: 'Winter sign-ups open', kind: 'open' }];
  })['data/alerts.json']);
  eq(feed.space.days, 14); deepEq(Object.keys(feed.space.words).sort(), ['full', 'named', 'one', 'open', 'waitlist']);
  const off = feed.alerts.find(a => a.kind === 'dayoff' && a.space && a.space.length > 1);
  ok(off, 'a day off with camps'); for (const [k, n] of off.space) { ok(/^p:/.test(k)); includes(off.text, n); }
  const one = feed.alerts.find(a => a.kind === 'register' && a.programs.length === 1);
  if (one) deepEq(one.space.map(x => x[0]), ['p:' + one.programs[0]]);
  ok(!feed.alerts.some(a => a.events && a.space), 'not on an event');
  ok(!feed.alerts.some(a => 'hosts' in a), 'nothing of the build’s own left in the file');
  const emails = ctx.site.read('edit/emails/index.php');
  for (const t of ['A spot opened', 'An answer about space', 'Is there still space', 'What a program says about space']) includes(emails, t);
  const sw = ctx.site.read('edit/switches/index.php');
  includes(sw, '“Tell me when a spot opens”'); includes(sw, '“Ask about space”');
});

test('each switch by itself, and both off: no slot, page, filter, privacy line or feed words, and the server told', async () => {
  const { p, s, c } = pages();
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-spots-'));
  try {
    for (const f of ['build.mjs', 'site.config.json', 'data', 'src', 'email', 'scripts']) fs.cpSync(path.join(ROOT, f), path.join(work, f), { recursive: true });
    const build = kinds => {
      fs.writeFileSync(path.join(work, 'data/switches.json'), JSON.stringify({ requests: kinds }, null, 2));
      const r = spawnSync('node', ['build.mjs'], { cwd: work, encoding: 'utf8', env: { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1' }, maxBuffer: 64e6 });
      eq(r.status, 0, (r.stdout || '') + (r.stderr || ''));
      return f => fs.readFileSync(path.join(work, 'dist', f), 'utf8');
    };
    let read = build(['pickup']);
    for (const f of [`programs/${p.id}/index.html`, `summer-camps/${c.id}/index.html`, `${s.id}/index.html`]) { excludes(read(f), 'data-spot='); excludes(read(f), 'data-has-space'); }
    ok(!fs.existsSync(path.join(work, 'dist/managers/space/index.html')), 'no answer page');
    excludes(read('privacy/index.html'), 'has a spot'); excludes(read('privacy/index.html'), 'Five days before that answer');
    const feed = JSON.parse(read('data/alerts.json')); ok(!('space' in feed)); ok(!feed.alerts.some(a => a.space || a.hosts || (a.lines || []).some(l => l.space)), 'the feed is as it was');
    includes(read('groups/api.php'), '"requests":["pickup"]'); includes(read('account/index.html'), 'data-requests="pickup"');
    // one kind at a time: its own button, and what the two share
    read = build(['space']);
    includes(slotsOf(read(`programs/${p.id}/index.html`))[0], 'data-spot-kinds="space"');
    eq(slotsOf(read(`${s.id}/index.html`)).length, 0, 'a card never has “Ask about space”'); includes(read(`${s.id}/index.html`), 'data-has-space="1"');
    excludes(read(`programs/${p.id}/index.html`), 'data-ask=', 'pickup is a switch of its own');
    includes(read('edit/requests/index.php'), '$on = true;'); ok(fs.existsSync(path.join(work, 'dist/managers/space/index.html')));
  } finally { fs.rmSync(work, { recursive: true, force: true }); }
});
