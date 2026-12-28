// "New at your school", once a month (step P9d; docs/emails.md, "New at your school"), as the build makes it: the words
// the dates feed carries and the emails page lists, the switch's row, the privacy page's line and date, what the
// follow boxes and the account page are told, the reviews the API is told of (a parent's, by the site's own id, and never
// a kid's), and its place among the steps that change parents' emails. Then a copy built with the switch off, with none
// of it. What is new isn't known to the build: 107-api-new-at-school.mjs has that.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test, ok, eq, includes, excludes, ROOT, TODAY } from '../lib/harness.mjs';
import { programs, schools } from '../lib/data.mjs';

const text = html => html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const LINE = 'the email on the first Sunday of the month also says what’s new at that school';
const BOX = 'On the first Sunday of the month, the email also says what’s new at the school, if anything is.';
const info = html => JSON.parse(/<script type="application\/json" id="groups-data">([\s\S]*?)<\/script>/.exec(html)[1]);

test('new at your school (step P9d), on: the feed carries its words, day and most lines, and no entry of its own; the emails page lists them, and the switches page has its row', ({ site }) => {
  const feed = JSON.parse(site.read('data/alerts.json')), n = feed.newAt;
  eq(n.day, 0, 'Sunday, the day of “This week at your school”'); eq(n.max, 8); eq(n.url, 'https://phillyafterschool.org/{id}/?utm_source=klaviyo&utm_medium=email&utm_campaign=dates');
  for (const k of ['title', 'since', 'button', 'listing', 'onsite', 'pickup', 'nearby', 'claimed', 'claimedWhat', 'review', 'reviews', 'reviewWhat', 'reviewsWhat', 'more', 'moreWhat', 'heading', 'intro', 'reason', 'stop', 'also', 'alsoNote']) ok(typeof n.words[k] === 'string' && n.words[k], k);
  ok(!feed.alerts.some(a => a.kind === 'new'), 'what is new is worked out by the site');
  const emails = text(site.read('edit/emails/index.php')); includes(emails, 'New at your school, once a month'); includes(emails, 'which picks up from'); includes(emails, 'The people who run it look after its listing now');
  const sw = site.read('edit/switches/index.php'); includes(sw, '"id":"newAtSchool"'); includes(sw, '“New at your school”, once a month');
  includes(site.read('groups/api.php'), '"newAtSchool":true');
});

test('new at your school, on: the privacy page and its date, the school’s follow box, and the account page’s data; a program’s box says nothing of it', ({ site }) => {
  const s = schools()[0], p = programs().find(x => !x.scope);
  includes(text(site.read('privacy/index.html')), LINE); includes(text(site.read('privacy/index.html')), 'It uses nothing about you but which school you follow.');
  for (const f of [`${s.id}/index.html`, 'alerts/index.html']) includes(text(site.read(f)), BOX, f);
  excludes(text(site.read(`programs/${p.id}/index.html`)), BOX);
  eq(info(site.read('account/index.html')).newAt, 1);
});

test('new at your school, off: no words in the feed, no line, no box, no date, nothing on the account page, and the API told; the reviews it knows are parents’ alone', () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-newat-')), s = schools()[0], p = programs().find(x => !x.scope);
  try {
    for (const f of ['build.mjs', 'site.config.json', 'data', 'src', 'email', 'scripts']) fs.cpSync(path.join(ROOT, f), path.join(work, f), { recursive: true });
    const cfgFile = path.join(work, 'site.config.json'), cfg = JSON.parse(fs.readFileSync(cfgFile, 'utf8')); cfg.privacyUpdated = '2026-01-02'; fs.writeFileSync(cfgFile, JSON.stringify(cfg, null, 2));
    // made-up reviews: a parent's with the site's own id, one from before reviews had ids, and a kid's
    const rv = { programId: p.id, school: s.id, name: 'Robin', stars: 5, comment: 'A made-up review for the tests.', date: '2026-11-01' };
    fs.writeFileSync(path.join(work, 'data/reviews.json'), JSON.stringify([{ id: 'vtesttesta', ...rv }, rv, { id: 'vtesttestk', ...rv, kid: { grade: '2' } }], null, 2));
    const build = on => {
      fs.writeFileSync(path.join(work, 'data/switches.json'), JSON.stringify({ requests: ['pickup'], newAtSchool: on }));
      const r = spawnSync('node', ['build.mjs'], { cwd: work, encoding: 'utf8', env: { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1' }, maxBuffer: 64e6 }); eq(r.status, 0, (r.stdout || '') + (r.stderr || ''));
      return f => fs.readFileSync(path.join(work, 'dist', f), 'utf8');
    };
    let read = build(false);
    ok(!('newAt' in JSON.parse(read('data/alerts.json')))); excludes(text(read('privacy/index.html')), LINE); includes(text(read('privacy/index.html')), 'Last updated January 2, 2026');
    for (const f of [`${s.id}/index.html`, 'alerts/index.html']) excludes(text(read(f)), BOX); ok(!('newAt' in info(read('account/index.html')))); excludes(text(read('edit/emails/index.php')), 'New at your school');
    includes(read('groups/api.php'), '"newAtSchool":false'); includes(read('groups/api.php'), `"reviewIds":{"vtesttesta":"p:${p.id}"}`);
    read = build(true); includes(text(read('privacy/index.html')), 'Last updated December 27, 2026', 'the date moves with the switch');
  } finally { fs.rmSync(work, { recursive: true, force: true }); }
});

test('new at your school: it is one of the steps that change parents’ emails, so it never merges on the same day as another', () => {
  ok(JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/gate.config.json'), 'utf8')).code.emailSteps.includes('P9d'));
});
