// The parts of the city the camps and weekend classes are grouped into (CAMP_AREAS in build.mjs). A neighborhood
// missing from them puts a camp under "Elsewhere in the city" and makes the build print a note, which holds a whole
// camp run's pull request at the gate. Built from a copy of the data with two made-up city camps, so the real data is
// left alone.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test, ok, includes, excludes, ROOT, TODAY } from '../lib/harness.mjs';

const camp = (id, hood, address) => ({
  id, name: 'Area Test ' + hood, what: 'A day camp for kids, with art and games.', types: ['daycamp'], ages: 'Ages 6 to 12', ageMin: 6, ageMax: 12,
  season: 2026, weeks: 'July 6 to August 14, 2026', hours: '9 am to 3 pm', cost: '$350', price: 'paid',
  address, neighborhoods: [hood], website: 'https://area-test.example/',
  sources: [{ label: 'Area Test', url: 'https://area-test.example/camp' }], checked: TODAY,
  check: { url: 'https://area-test.example/camp', how: 'fetch', look: 'The camp page.' },
});

test('Olney shows with Kensington, Fishtown and North, and Elmwood with West Philly, with no note from the build', async () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-areas-'));
  try {
    for (const f of ['build.mjs', 'site.config.json', 'data', 'src', 'email', 'scripts']) fs.cpSync(path.join(ROOT, f), path.join(work, f), { recursive: true });
    const file = path.join(work, 'data/camps.json'), camps = JSON.parse(fs.readFileSync(file, 'utf8'));
    camps.camps.push(camp('area-test-olney', 'Olney', '571 W Spencer St'), camp('area-test-elmwood', 'Elmwood', '6744 Regent St'));
    fs.writeFileSync(file, JSON.stringify(camps, null, 1) + '\n');
    const r = spawnSync('node', ['build.mjs'], { cwd: work, encoding: 'utf8', env: { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1' }, maxBuffer: 64e6 });
    const out = (r.stdout || '') + (r.stderr || '');
    ok(r.status === 0, out.slice(-2000));
    const note = out.split('\n').find(l => l.includes('not in a part of the city')) || '';
    excludes(note, 'Olney', 'the build has no note about Olney'); excludes(note, 'Elmwood', 'the build has no note about Elmwood');
    const page = id => fs.readFileSync(path.join(work, 'dist/summer-camps', id, 'index.html'), 'utf8');
    const olney = page('area-test-olney'), elmwood = page('area-test-elmwood');
    includes(olney, '<span class="hint">Kensington, Fishtown and North</span>', 'the Olney camp’s page names its part of the city');
    includes(elmwood, '<span class="hint">West Philly</span>', 'the Elmwood camp’s page names its part of the city');
    for (const p of [olney, elmwood]) excludes(p, 'Elsewhere in the city');
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
});
