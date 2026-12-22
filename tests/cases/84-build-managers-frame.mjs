// The managers page in a frame of its own (step M5) in the build: its switch ("listingFrame") is a row on the switches
// page and a key in data/switches.json; with it on (the tests' copy) the managers page, and no other public page, carries
// the mark groups.js goes by, the frame's styles, and the few lines in its head that decide before anything is drawn;
// the admin pages load the same frame styles, so there is one set of rules; built from a copy with it off, or with "The
// managers page opens on the listing" off, the managers page has none of it. The frame itself is 85-web-managers-frame.mjs.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test, ok, eq, includes, excludes, matches, ROOT, TODAY } from '../lib/harness.mjs';

const OTHERS = ['index.html', 'account/index.html', 'profile/index.html', 'premium/index.html', 'register/index.html', 'about/index.html'];

test('the switch: a row on the switches page that says what it needs, and a key of its own in the switches file', async ({ site }) => {
  const sw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/switches.json'), 'utf8'));
  eq(typeof sw.listingFrame, 'boolean', 'in the switches file');   // (what it is set to is Josh's: never read here)
  const page = await (await fetch(`${site.base}/edit/switches/`, { headers: { Cookie: site.adminCookie() } })).text();
  includes(page, 'The managers page in a frame of its own'); includes(page, 'Step M5');
  includes(page, 'It needs “The managers page opens on the listing” on.');
});

test('on (the tests’ copy): the managers page alone has the mark, the frame’s styles and the lines that decide before anything is drawn; the admin pages use the same styles', async ({ site }) => {
  const html = site.read('managers/index.html'), head = html.slice(0, html.indexOf('</head>'));
  matches(html, /<div class="g-page" id="claims"[^>]* data-frame="1"/);
  matches(head, /<link rel="stylesheet" href="[^"]*assets\/frame\.css\?v=/);
  ok(head.indexOf('assets/frame.css') > head.indexOf('assets/site.css'), 'after the site’s own styles');
  for (const k of ['pas-in', 'pas-role', 'pas-claims', 'pas-edit']) includes(head, `'${k}'`, 'read in the head: ' + k);
  includes(html, 'class="band sitebar', 'the public page is still what is sent: its menu'); includes(html, '<footer class="foot">', 'and its footer');
  excludes(html, 'adm-top', 'the frame is drawn for whoever has a listing, never sent to everyone');
  for (const rel of OTHERS) { excludes(site.read(rel), 'frame.css', rel); excludes(site.read(rel), 'data-frame', rel); }
  const admin = await (await fetch(`${site.base}/edit/home/`, { headers: { Cookie: site.adminCookie() } })).text();
  includes(admin, 'assets/frame.css'); includes(admin, 'assets/admin.css');
  const frame = site.read('assets/frame.css'), own = site.read('assets/admin.css');
  for (const rule of ['.adm-top{', '.adm-side{', '.adm-n{', '.adm-menu{', '.adm-skip{']) { includes(frame, rule); excludes(own, rule, 'in one place only'); }
});

test('built with it off, and with the listing’s page off: the managers page has none of it', () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-lf-'));
  try {
    for (const f of ['build.mjs', 'site.config.json', 'data', 'src', 'email', 'scripts']) fs.cpSync(path.join(ROOT, f), path.join(work, f), { recursive: true });
    const swFile = path.join(work, 'data/switches.json'), sw = JSON.parse(fs.readFileSync(swFile, 'utf8'));
    for (const [set, lp] of [[{ listingPage: true, listingFrame: false }, true], [{ listingPage: false, listingFrame: true }, false]]) {
      fs.writeFileSync(swFile, JSON.stringify({ ...sw, ...set }, null, 2));
      const r = spawnSync('node', ['build.mjs'], { cwd: work, encoding: 'utf8', env: { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1' }, maxBuffer: 64e6 });
      eq(r.status, 0, (r.stderr || r.stdout).slice(0, 600));
      const html = fs.readFileSync(path.join(work, 'dist/managers/index.html'), 'utf8'), say = JSON.stringify(set);
      excludes(html, 'data-frame', say); excludes(html, 'frame.css', say); excludes(html, 'pas-lf', say);
      eq(/<a class="nav-cta when-in"[^>]* data-lp="1"/.test(html), lp, say + ': the listing’s page as its own switch says');
    }
  } finally { fs.rmSync(work, { recursive: true, force: true }); }
});
