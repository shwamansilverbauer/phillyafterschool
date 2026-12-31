// What search engines are told about camps: the home page's title names Philadelphia and camps; a program that holds
// a summer camp says "summer camp" in its title, with next summer's year once the camp has posted it; a camp's own page
// and the camps list name that year too; and the free and low-cost camps page (free camps, $250 a week or less, help
// with the cost for families who need it, free day camps on days off) with its sitemap entry. Built from a copy of the
// repository on the tests' fixed day (November 2026, so next summer is 2027), so the real data is left alone.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test, ok, eq, includes, excludes, ROOT, TODAY } from '../lib/harness.mjs';

function buildWith(change = () => {}) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-camp-seo-'));
  for (const f of ['build.mjs', 'site.config.json', 'data', 'src', 'email', 'scripts']) fs.cpSync(path.join(ROOT, f), path.join(work, f), { recursive: true });
  const file = path.join(work, 'data/camps.json'), camps = JSON.parse(fs.readFileSync(file, 'utf8'));
  const progFile = path.join(work, 'data/programs.json'), programs = JSON.parse(fs.readFileSync(progFile, 'utf8'));
  change(camps.camps, programs);
  fs.writeFileSync(file, JSON.stringify(camps, null, 2)); fs.writeFileSync(progFile, JSON.stringify(programs, null, 2));
  const r = spawnSync('node', ['build.mjs'], { cwd: work, encoding: 'utf8', env: { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1' }, maxBuffer: 64e6 });
  const read = p => fs.readFileSync(path.join(work, 'dist', p), 'utf8');
  return { ok: r.status === 0, out: (r.stdout || '') + (r.stderr || ''), read, title: p => (read(p).match(/<title>([^<]*)<\/title>/) || [])[1], camps: camps.camps, programs };
}
const FREE = 'summer-camps/free-and-low-cost/index.html';
const camp = (list, id) => { const c = list.find(x => x.id === id); if (!c) throw new Error(`no camp ${id} in data/camps.json`); return c; };

test('titles: the home page names Philadelphia and camps; a program with a summer camp says so, with 2027 only once its camp has posted 2027; a camp’s page and the camps list name 2027', () => {
  const b = buildWith((camps) => {
    Object.assign(camp(camps, 'zazz-summer-camp'), { season: 2026 });
    Object.assign(camp(camps, 'allens-lane-art-camp'), { season: 2026 });
  });
  ok(b.ok, b.out.slice(-2000));
  eq(b.title('index.html'), 'Philly After School: Philadelphia aftercare and camps', 'the home page');
  includes(b.read('index.html'), 'plus summer camps, day camps on days off and weekend classes', 'the home page’s description');
  eq(b.title('programs/zazz-dance/index.html'), 'ZAZZ, Philadelphia: after school and summer camp', 'a 2026 camp: summer camp, no year');
  eq(b.title('summer-camps/allens-lane-art-camp/index.html'), 'Allens Lane Art Center summer art camp, Philadelphia', 'a camp still on 2026: no year, and “summer camp” isn’t said twice');
  const plain = b.programs.find(p => !b.camps.some(c => c.program === p.id) && !p.daysOff && !p.weekend && Object.keys(p.schools || {}).length && !p.hidden);
  excludes(b.title(`programs/${plain.id}/index.html`), 'summer camp', 'a program with no camp is left as it was');
  const list = b.read('summer-camps/index.html');
  includes(b.title('summer-camps/index.html'), 'Philadelphia summer camps 2027', 'the camps list names next summer');
  const posted = b.camps.filter(c => c.season >= 2027).length;
  includes(list, `, ${posted} with 2027 dates posted so far:`, 'and says how many have posted it');

  const b2 = buildWith((camps) => {
    Object.assign(camp(camps, 'zazz-summer-camp'), { season: 2027 });
    Object.assign(camp(camps, 'allens-lane-art-camp'), { season: 2027 });
  });
  ok(b2.ok, b2.out.slice(-2000));
  eq(b2.title('programs/zazz-dance/index.html'), 'ZAZZ, Philadelphia: after school and summer camp 2027', 'its camp posted 2027 (the site’s name would take it past 60 characters)');
  eq(b2.title('summer-camps/allens-lane-art-camp/index.html'), 'Allens Lane Art Center summer art camp 2027, Philadelphia', 'a camp that posted 2027: its own name takes the year');
}, { timeout: 85000 });

test('the free and low-cost camps page: free camps, $250 a week or less cheapest first, help with the cost in the camp’s own words (a sibling discount isn’t that), free day camps on days off with their own cost line; linked and in the sitemap', () => {
  const b = buildWith((camps) => {
    Object.assign(camp(camps, 'allens-lane-art-camp'), { weekly: 900, aid: 'Full scholarships for families who need them.' });
    Object.assign(camp(camps, 'zazz-summer-camp'), { weekly: 600, aid: '10% off for siblings.' });
  });
  ok(b.ok, b.out.slice(-2000));
  const page = b.read(FREE);
  includes(b.title(FREE), 'Free and low-cost summer camps in Philadelphia');
  excludes(page, 'name="robots" content="noindex"', 'it is indexed');
  for (const c of b.camps.filter(c => c.weekly === 0 || (c.weekly === undefined && c.price === 'free'))) includes(page, `<h3>${c.name.replace(/&/g, '&amp;')}</h3>`, `free: ${c.id}`);
  const cheap = b.camps.filter(c => c.weekly > 0 && c.weekly <= 250).sort((x, y) => x.weekly - y.weekly);
  ok(cheap.length, 'there is a camp at $250 a week or less to check');
  const at = cheap.map(c => page.indexOf(`<h3>${c.name.replace(/&/g, '&amp;')}</h3>`));
  ok(at.every(i => i > 0) && at.every((i, k) => k === 0 || i > at[k - 1]), 'each cheap camp is there, cheapest first');
  includes(page, 'Full scholarships for families who need them.', 'help with the cost, in the camp’s own words');
  excludes(page, '<h3>ZAZZ', 'a sibling discount alone isn’t help with the cost');
  const offFree = b.programs.filter(p => p.daysOff && /\bfree\b/i.test(String(p.daysOff.cost || '')));
  ok(offFree.length, 'there is a free day camp on days off to check');
  for (const p of offFree) includes(page, `${String(p.daysOff.cost).replace(/\.$/, '').replace(/&/g, '&amp;')}. `, `days off: ${p.id} starts with its own cost line`);
  includes(b.read('sitemap.xml'), '/summer-camps/free-and-low-cost/</loc><lastmod>', 'in the sitemap, with a date');
  includes(b.read('summer-camps/index.html'), 'href="../summer-camps/free-and-low-cost/"', 'linked from the camps list');
  includes(b.read('day-camps/index.html'), 'free-and-low-cost/#days-off', 'linked from the days-off camps page');
}, { timeout: 85000 });

test('with fewer than three to show, the free and low-cost page is noindex, out of the sitemap and unlinked; a camp can’t take its address', () => {
  const b = buildWith((camps, programs) => {
    for (const c of camps) { c.weekly = 999; c.price = 'paid'; delete c.aid; }
    for (const p of programs) if (p.daysOff) p.daysOff.cost = '$80 a day';
  });
  ok(b.ok, b.out.slice(-2000));
  includes(b.read(FREE), 'name="robots" content="noindex"', 'noindex');
  excludes(b.read('sitemap.xml'), 'free-and-low-cost', 'out of the sitemap');
  excludes(b.read('summer-camps/index.html'), 'free-and-low-cost', 'not linked from the camps list');
  const bad = buildWith((camps) => { camps[0].id = 'free-and-low-cost'; });
  ok(!bad.ok, 'the build stops');
  includes(bad.out, 'that id is taken by a page of its own under summer-camps/');
}, { timeout: 85000 });
