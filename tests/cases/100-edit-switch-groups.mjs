// Fewer switches (step W3b; docs/setup.md, "Switches"). The switches page lists what is left in two groups: "Features",
// things there is a reason to turn off, and "Trying out", new looks marked "trial" in SWITCHES. The sign-up calendar, the
// new account's dates screen and the extra fields in a manager's tools have no switch any more and are always there. A
// key the build doesn't know in data/switches.json, such as one of theirs left behind, is ignored with a note, so it
// can't stop a publish. Nothing here reads what the repository's own switches are set to (rule 13), or checks that an old
// key is gone from that file: that check would be the thing that stops a publish.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test, ok, eq, deepEq, includes, excludes, ROOT, TODAY } from '../lib/harness.mjs';
import { programs, daysOn } from '../lib/data.mjs';

const FEATURES = ['pickup', 'spot', 'space', 'sponsored', 'readBack', 'closuresWatch', 'closures', 'events', 'eventsImport', 'eventsFollow', 'groupWho', 'shareKit', 'newAtSchool', 'schoolSearch', 'datesNeedAccount'];
const TRYING = ['listingPage', 'listingFrame', 'premiumCta'];
const GONE = ['signupDates', 'firstFollow', 'moreFields'];
const fakeKey = () => ['github', 'pat', 'n'.repeat(48)].join('_');   // key-shaped, made here
const get = async (site, rel) => { const r = await fetch(`${site.base}/edit/${rel}`, { headers: { Cookie: site.adminCookie() }, redirect: 'manual' }); return { status: r.status, html: await r.text() }; };
const ids = html => [...html.matchAll(/data-switch="([^"]+)"/g)].map(m => m[1]);
// The page's two groups: what is under each heading, up to the next one.
const groups = html => { const a = html.indexOf('id="features"'), b = html.indexOf('id="trying"'); ok(a > -1 && b > a, 'both headings, Features first'); return { features: html.slice(a, b), trying: html.slice(b) }; };

test('switches (step W3b): the page lists the fifteen features and the three new looks being tried out, each under its heading, and none of the three that went', async ({ site }) => {
  const p = await get(site, 'switches/');
  eq(p.status, 200);
  const g = groups(p.html);
  includes(g.features, '>Features</h2>'); includes(g.trying, '>Trying out</h2>');
  deepEq(ids(g.features).sort(), [...FEATURES].sort(), 'Features');
  deepEq(ids(g.trying).sort(), [...TRYING].sort(), 'Trying out');
  includes(g.trying, 'Once it has been on for two weeks its switch goes');
  for (const id of GONE) excludes(p.html, id);
  for (const name of ['The sign-up calendar', 'The new account’s dates screen', 'More of the listing in the manager’s own tools']) excludes(p.html, name);
  // Asked for by its address, one that went is no switch: no form.
  excludes((await get(site, 'switches/?ask=signupDates')).html, 'id="ask"');
  // The admin home counts and lists the same ones.
  const n = FEATURES.length + TRYING.length;
  includes((await get(site, 'home/')).html, `${n} of ${n} on.`);
});

test('switches: with nothing being tried out, the page says so under the heading', async ({ site }) => {
  // the page as the build makes it once no row of SWITCHES is a trial (after step W3a)
  const made = site.read('edit/switches/index.php'), none = path.join(site.pub, 'edit/switches/none.php');
  ok(made.includes('"trial":true'), 'the trial switches are marked');
  fs.writeFileSync(none, made.replaceAll('"trial":true', '"trial":false'));
  try {
    const g = groups((await get(site, 'switches/none.php')).html);
    eq(ids(g.features).length, FEATURES.length + TRYING.length); eq(ids(g.trying).length, 0);
    includes(g.trying, 'Nothing right now.');
  } finally { fs.rmSync(none, { force: true }); }
});

test('switches: turning one keeps an old key that main’s file still has, and changes only its own line', async ({ site, github }) => {
  const key = path.join(site.dir, 'phillyafterschool-github.key');
  const files = ['phillyafterschool-github-check.json', 'phillyafterschool-switches-write.json'].map(f => path.join(site.dir, f));
  fs.writeFileSync(key, fakeKey() + '\n');
  const file = on => '{\n  "about": "Feature switches.",\n  "moreFields": true,\n  "sponsored": ' + on + '\n}\n';
  github.repo.put('data/switches.json', file(true));
  try {
    const t = /name="t" value="([0-9a-f]{64})"/.exec((await get(site, 'switches/?ask=sponsored')).html)[1];
    const r = await fetch(`${site.base}/edit/switches/`, { method: 'POST', redirect: 'manual', headers: { Cookie: site.adminCookie(), 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ t, id: 'sponsored', to: 'off' }).toString() });
    includes(decodeURIComponent(r.headers.get('location') || ''), 'The Sponsored page is turning off');
    eq(github.repo.read('data/switches.json'), file(false));
  } finally { github.repo.put('data/switches.json', file(true)); for (const f of [key, ...files]) fs.rmSync(f, { force: true }); }
});

test('a key the build doesn’t know in data/switches.json is ignored with a note: the site still builds, with everything the three old switches used to turn off; one of the wrong shape still stops it', async () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-switches-'));
  try {
    for (const f of ['build.mjs', 'site.config.json', 'data', 'src', 'email', 'scripts']) fs.cpSync(path.join(ROOT, f), path.join(work, f), { recursive: true });
    // The sign-up calendar is in the sitemap once a date is ahead: one of this test's own.
    const list = programs(); list[0].register.dates = [{ date: daysOn(20), label: 'Winter sign-ups open', kind: 'open' }];
    fs.writeFileSync(path.join(work, 'data/programs.json'), JSON.stringify(list, null, 2) + '\n');
    const build = sw => { fs.writeFileSync(path.join(work, 'data/switches.json'), JSON.stringify(sw, null, 2)); return spawnSync('node', ['build.mjs'], { cwd: work, encoding: 'utf8', env: { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1' }, maxBuffer: 64e6 }); };
    const read = rel => fs.readFileSync(path.join(work, 'dist', rel), 'utf8');
    // The three as they would be left behind turned off, and one nobody has heard of.
    const r = build({ about: 'x', signupDates: false, firstFollow: false, moreFields: false, neverHeardOf: ['a'], events: true, eventsFollow: true });
    eq(r.status, 0, (r.stdout || '') + (r.stderr || ''));
    for (const k of [...GONE, 'neverHeardOf']) includes(r.stdout, `Note: data/switches.json: "${k}" isn't a switch this build knows, so it is ignored`);
    ok(fs.existsSync(path.join(work, 'dist/sign-up-dates/index.html')), 'the sign-up calendar is built');
    includes(read('index.html'), 'sign-up-dates/'); includes(read('sitemap.xml'), '/sign-up-dates/</loc>');
    const api = read('groups/api.php');
    for (const k of [...GONE, 'neverHeardOf']) excludes(api, k, 'the server is told nothing of it');
    includes(api, '"districtOff":[', 'the days off a manager picks camp dates from are still there');
    // A switch it does know, given a word where true or false goes.
    const bad = build({ events: 'yes' });
    ok(bad.status !== 0, 'the build stops'); includes(bad.stderr, '"events" must be true or false');
  } finally { fs.rmSync(work, { recursive: true, force: true }); }
});
