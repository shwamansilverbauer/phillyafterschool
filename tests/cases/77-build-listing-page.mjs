// The managers page opening on the listing (step M3) in the build: its switch ("listingPage") is a row on the switches
// page and a key in data/switches.json, which the build lays over site.config.json; with it on (the tests' copy) every
// page's account button carries the mark site.js and groups.js go by, and the API is told; built from a copy with it
// off, no page carries the mark and the API is told it's off.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test, ok, eq, includes, excludes, ROOT, TODAY } from '../lib/harness.mjs';

const PAGES = ['index.html', 'managers/index.html', 'account/index.html', 'profile/index.html', 'about/index.html'];
const button = html => (/<a class="nav-cta when-in"[^>]*>/.exec(html) || [''])[0];

test('the switch: a row on the switches page and a key of its own in the switches file', async ({ site }) => {
  const sw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/switches.json'), 'utf8'));
  eq(typeof sw.listingPage, 'boolean', 'in the switches file');   // (what it is set to is Josh's: never read here)
  const page = await (await fetch(`${site.base}/edit/switches/`, { headers: { Cookie: site.adminCookie() } })).text();
  includes(page, 'The managers page opens on the listing');
  includes(page, 'Step M3');
});

test('on (the tests’ copy): every page’s account button carries the mark, and the API is told', ({ site }) => {
  for (const rel of PAGES) includes(button(site.read(rel)), 'data-lp="1"', rel);
  includes(site.read('groups/api.php'), '"listingPage":true');
});

test('built with it off: no page carries the mark, and the API is told it’s off', () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-lp-'));
  try {
    for (const f of ['build.mjs', 'site.config.json', 'data', 'src', 'email', 'scripts']) fs.cpSync(path.join(ROOT, f), path.join(work, f), { recursive: true });
    const swFile = path.join(work, 'data/switches.json'), sw = JSON.parse(fs.readFileSync(swFile, 'utf8'));
    fs.writeFileSync(swFile, JSON.stringify({ ...sw, listingPage: false }, null, 2));
    const r = spawnSync('node', ['build.mjs'], { cwd: work, encoding: 'utf8', env: { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1' }, maxBuffer: 64e6 });
    eq(r.status, 0, (r.stderr || r.stdout).slice(0, 600));
    const read = rel => fs.readFileSync(path.join(work, 'dist', rel), 'utf8');
    for (const rel of PAGES) { const b = button(read(rel)); ok(b, rel + ': the button is there'); excludes(b, 'data-lp', rel); }
    includes(read('groups/api.php'), '"listingPage":false');
  } finally { fs.rmSync(work, { recursive: true, force: true }); }
});
