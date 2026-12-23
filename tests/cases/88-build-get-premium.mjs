// "Get premium" in the managers' frame (step M6) in the build: its switch ("premiumCta") is a row on the switches page
// and a key in data/switches.json; with it on (the tests' copy) the managers page, and no other page, carries the mark
// groups.js goes by, and the button itself is never in what everyone is sent; built from a copy with it off, or with
// "The managers page in a frame of its own" off, the managers page has none of it. The button and what it opens are
// 89-web-get-premium.mjs.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test, eq, includes, excludes, matches, ROOT, TODAY } from '../lib/harness.mjs';

test('the switch: a row on the switches page that says what it needs, and a key of its own in the switches file', async ({ site }) => {
  const sw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/switches.json'), 'utf8'));
  eq(typeof sw.premiumCta, 'boolean', 'in the switches file');   // (what it is set to is Josh's: never read here)
  const page = await (await fetch(`${site.base}/edit/switches/`, { headers: { Cookie: site.adminCookie() } })).text();
  includes(page, '“Get premium” in the managers’ frame'); includes(page, 'Step M6');
  includes(page, 'It needs “The managers page in a frame of its own” on.');
});

test('on (the tests’ copy): the managers page alone has the mark, and what everyone is sent has no button', ({ site }) => {
  const html = site.read('managers/index.html');
  matches(html, /<div class="g-page" id="claims"[^>]* data-frame="1" data-pm-cta="1"/);
  excludes(html, 'Get premium', 'drawn for whoever has a listing, never sent to everyone');
  for (const rel of ['index.html', 'account/index.html', 'profile/index.html', 'premium/index.html', 'register/index.html']) excludes(site.read(rel), 'data-pm-cta', rel);
});

test('built with it off, and with the frame off: the managers page has none of it', () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-gp-'));
  try {
    for (const f of ['build.mjs', 'site.config.json', 'data', 'src', 'email', 'scripts']) fs.cpSync(path.join(ROOT, f), path.join(work, f), { recursive: true });
    const swFile = path.join(work, 'data/switches.json'), sw = JSON.parse(fs.readFileSync(swFile, 'utf8'));
    for (const [set, frame] of [[{ listingPage: true, listingFrame: true, premiumCta: false }, true], [{ listingPage: true, listingFrame: false, premiumCta: true }, false]]) {
      fs.writeFileSync(swFile, JSON.stringify({ ...sw, ...set }, null, 2));
      const r = spawnSync('node', ['build.mjs'], { cwd: work, encoding: 'utf8', env: { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1' }, maxBuffer: 64e6 });
      eq(r.status, 0, (r.stderr || r.stdout).slice(0, 600));
      const html = fs.readFileSync(path.join(work, 'dist/managers/index.html'), 'utf8'), say = JSON.stringify(set);
      excludes(html, 'data-pm-cta', say); eq(html.includes('data-frame="1"'), frame, say + ': the frame as its own switch says');
    }
  } finally { fs.rmSync(work, { recursive: true, force: true }); }
});
