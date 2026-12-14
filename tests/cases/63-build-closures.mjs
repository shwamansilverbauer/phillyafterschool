// School closings in the build (step P8; docs/closures.md). The tests' copy has both closings switches on: the closings
// page and the answer page exist (the answer page quiet and out of search engines), each school page carries the strip
// the browser fills (saying whether the school goes by the District's calendar), each program page the line for its
// usual answers, the sitemap lists the closings page, and the account pages know which schools can be asked about.
// Then a copy of the repository built with fixtures: a program whose own site states its closing policy, a school's
// planned early dismissal with its time, once with families' side on and once off (nothing of it anywhere); and bad
// values that stop the build with a plain-English list.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test, ok, eq, includes, excludes, matches, ROOT, TODAY } from '../lib/harness.mjs';

const PAC = 'philly-art-center-qv';

test('closings in the tests’ build: the closings page and the quiet answer page, the strip on each school page, the line on each program page, the sitemap, and the account pages’ list of schools that can be asked about', async ({ site }) => {
  const c = site.read('closures/index.html');
  includes(c, 'School closings, late openings and early dismissals'); includes(c, 'data-closures-page');
  includes(c, 'never go by the weather, the news or another district');
  includes(c, 'https://www.philasd.org/inclement-weather-policy/');
  const data = JSON.parse(/<script type="application\/json" id="closures-data">([\s\S]*?)<\/script>/.exec(c)[1]);
  const pac = data.programs.find(p => p[0] === 'p:' + PAC);
  ok(pac && pac[3].includes('nebinger'), 'each program with the schools it serves');
  ok(data.schools.find(s => s[0] === 'nebinger')[2] === 1 && data.schools.find(s => s[0] === 'independence-charter')[2] === 0, 'District schools marked, charters not');
  const a = site.read('closures/answer/index.html');
  includes(a, 'data-closure-answer'); includes(a, 'noindex'); excludes(a, 'googletagmanager'); excludes(a, 'klaviyo');
  includes(site.read('nebinger/index.html'), 'data-closure-strip="nebinger" data-name="Nebinger" data-district="1"');
  includes(site.read('independence-charter/index.html'), 'data-district="0"');
  matches(site.read(`programs/${PAC}/index.html`), /data-closure="p:philly-art-center-qv"[^>]*hidden/);
  includes(site.read('sitemap.xml'), '/closures/</loc>');
  includes(site.read('account/index.html'), '"closures":1'); includes(site.read('account/index.html'), '{"id":"nebinger","name":"Nebinger","d":1}');
  includes(site.read('managers/index.html'), 'data-closures="1"');
  // The switches file has the setting, on or off: Josh turns it from /edit/switches/, so whether it is off is his to
  // say, not a test's (test 59's check that its switch stayed off stopped the publish once it was turned on, #113).
  const sw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/switches.json'), 'utf8'));
  ok(Array.isArray(sw.closures) && sw.closures.every(x => x === 'watch' || x === 'families'), 'in the switches file');
});

function buildWith(families, { policy = 'allday', early = 'early', time = '12:30 pm', kind = 'early' } = {}) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-closures-'));
  for (const f of ['build.mjs', 'site.config.json', 'data', 'src', 'email', 'scripts']) fs.cpSync(path.join(ROOT, f), path.join(work, f), { recursive: true });
  const swFile = path.join(work, 'data/switches.json'), sw = JSON.parse(fs.readFileSync(swFile, 'utf8'));
  fs.writeFileSync(swFile, JSON.stringify({ ...sw, closures: families ? ['watch', 'families'] : [] }, null, 2));
  const pf = path.join(work, 'data/programs.json'), programs = JSON.parse(fs.readFileSync(pf, 'utf8'));
  const p = programs.find(x => x.id === PAC); p.closurePolicy = policy; p.earlyPolicy = early;
  fs.writeFileSync(pf, JSON.stringify(programs, null, 2));
  const df = path.join(work, 'data/school-dates.json'), sd = JSON.parse(fs.readFileSync(df, 'utf8'));
  sd.schools.nebinger = sd.schools.nebinger || { weekly: [], dates: [] };
  sd.schools.nebinger.dates = [...(sd.schools.nebinger.dates || []), { date: TODAY, title: 'Report card conferences', by: 'school', url: 'https://nebinger.philasd.org/', kind, time }];
  fs.writeFileSync(df, JSON.stringify(sd, null, 2));
  const r = spawnSync('node', ['build.mjs'], { cwd: work, encoding: 'utf8', env: { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1' }, maxBuffer: 64e6 });
  const read = rel => fs.readFileSync(path.join(work, 'dist', rel), 'utf8');
  const has = rel => fs.existsSync(path.join(work, 'dist', rel));
  return { r, read, has, done: () => fs.rmSync(work, { recursive: true, force: true }) };
}

test('closings in a build with fixtures: a program’s own stated policy on its page, a school’s planned early dismissal with its time in “This week”; families’ side off leaves none of the closings pages, strips or lines; bad values stop the build', async () => {
  const on = buildWith(true);
  try {
    eq(on.r.status, 0, on.r.stderr);
    const prog = on.read(`programs/${PAC}/index.html`);
    includes(prog, 'Open all day when schools close. Picks up at the early time on early-dismissal days');
    includes(prog, '(from its website)');
    excludes(/data-closure="p:philly-art-center-qv"[^>]*>/.exec(prog)[0], 'hidden', 'shown before any script runs');
    const neb = on.read('nebinger/index.html');
    includes(neb, 'Early dismissal at 12:30 pm: Report card conferences'); includes(neb, 'wk-early');
    ok(on.has('closures/index.html'));
  } finally { on.done(); }
  const off = buildWith(false);
  try {
    eq(off.r.status, 0, off.r.stderr);
    ok(!off.has('closures/index.html') && !off.has('closures/answer/index.html'), 'no closings pages');
    excludes(off.read('nebinger/index.html'), 'data-closure-strip');
    excludes(off.read(`programs/${PAC}/index.html`), 'data-closure=');
    excludes(off.read(`programs/${PAC}/index.html`), 'when schools close');
    excludes(off.read('account/index.html'), '"closures":1');
    excludes(off.read('sitemap.xml'), '/closures/');
    includes(off.read('nebinger/index.html'), 'Early dismissal at 12:30 pm', 'a school’s own planned early dismissal shows either way');
  } finally { off.done(); }
  const bad = buildWith(true, { policy: 'sometimes', early: 'never', time: 'noon' });
  try {
    eq(bad.r.status, 1);
    includes(bad.r.stderr + bad.r.stdout, '"closurePolicy" must be closed, allday, normal or varies');
    includes(bad.r.stderr + bad.r.stdout, '"earlyPolicy" must be early, usual or ask');
    includes(bad.r.stderr + bad.r.stdout, '"time" must read like 12:30 pm');
  } finally { bad.done(); }
});
