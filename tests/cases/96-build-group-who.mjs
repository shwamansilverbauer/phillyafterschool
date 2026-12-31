// Who is in a group (step C10) in the build: its switch ("groupWho") is a row on the switches page and a key in
// data/switches.json; the step is one of the gate's email steps; the three emails with something new are on the emails
// page; and, from copies built with it on and off, the mark the pages' script goes by, the join page's line, the privacy
// page's lines with a date of their own, and what the API and Needs you are told. Off, those pages are as they were.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test, ok, eq, includes, excludes, matches, ROOT, TODAY } from '../lib/harness.mjs';

const OLD = 'A group’s creator sees the name and email address of each adult in it; other members don’t.';
const NEW = 'Everyone in a group sees how many adults can see it and the first and last name of each one';

test('who’s in a group: a row on the switches page, a key in the switches file, and an email step for the gate', async ({ site }) => {
  const sw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/switches.json'), 'utf8'));
  eq(typeof sw.groupWho, 'boolean', 'in the switches file');   // (what it is set to is Josh's: never read here)
  const page = await (await fetch(`${site.base}/edit/switches/`, { headers: { Cookie: site.adminCookie() } })).text();
  includes(page, 'Who’s in a group'); includes(page, 'Step C10'); includes(page, 'Turning this on emails nobody');
  ok(JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/gate.config.json'), 'utf8')).code.emailSteps.includes('C10'));
});

test('who’s in a group: its emails can be edited on the emails page, each under its own name', async ({ site }) => {
  const page = await (await fetch(`${site.base}/edit/emails/`, { headers: { Cookie: site.adminCookie() } })).text();
  const part = name => { const m = new RegExp(`<section class="panel email-sample"[^>]*><h2>${name}[\\s\\S]*?</section>`).exec(page); ok(m, name); return m[0]; };
  includes(part('Someone joined a group you’re in'), 'It stops if you leave the group.');
  const notice = part('Everyone in a group can see who’s in it'); includes(notice, 'so every parent should know who can see them'); includes(notice, 'When you joined');
  includes(part('An invitation to a group'), 'if you join, everyone in it sees yours, and you see theirs');
  includes(part('Someone joined your group'), 'from the address you invited', 'the creator’s own is still there');
});

test('who’s in a group: built with the switch on and off, the marks, the join page, the privacy page and its date, the API and Needs you', () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-gw-'));
  try {
    for (const f of ['build.mjs', 'site.config.json', 'data', 'src', 'email', 'scripts']) fs.cpSync(path.join(ROOT, f), path.join(work, f), { recursive: true });
    const cfgFile = path.join(work, 'site.config.json'), cfg = JSON.parse(fs.readFileSync(cfgFile, 'utf8')); cfg.privacyUpdated = '2026-01-02'; fs.writeFileSync(cfgFile, JSON.stringify(cfg, null, 2));
    const swFile = path.join(work, 'data/switches.json'), sw = JSON.parse(fs.readFileSync(swFile, 'utf8')), seen = {};
    for (const on of [true, false]) {
      fs.writeFileSync(swFile, JSON.stringify({ ...sw, eventsFollow: false, requests: ['pickup'], newAtSchool: false, schoolSearch: false, groupWho: on }));
      const r = spawnSync('node', ['build.mjs'], { cwd: work, encoding: 'utf8', env: { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1' }, maxBuffer: 64e6 });
      eq(r.status, 0, r.stderr); const read = rel => fs.readFileSync(path.join(work, 'dist', rel), 'utf8');
      const has = on ? includes : excludes;
      for (const rel of ['groups/index.html', 'join/index.html', 'account/index.html', 'register/index.html', 'board/index.html']) has(read(rel), 'data-group-who="1"', rel);
      has(read('join/index.html'), 'everyone sees the name of each adult in it');
      const priv = read('privacy/index.html'); has(priv, NEW); has(priv, 'marked “viewing only”'); (on ? excludes : includes)(priv, OLD);
      matches(priv, on ? /Last updated December 24, 2026/ : /Last updated January 2, 2026/, 'the date moves with the switch');
      matches(read('groups/api.php'), new RegExp(`"groupWho":${on}`)); includes(read('edit/needs/index.php'), `$GROUP_WHO = ${on};`); includes(read('edit/home/index.php'), `$GROUP_WHO = ${on};`);
      const stats = read('edit/stats/index.php'); includes(stats, 'groups over 20 adults', 'worth a look before it is turned on'); has(stats, 'haven’t said whether their name can show');
      seen[on] = Object.fromEntries(['index.html', 'nebinger/index.html', 'terms/index.html', 'managers/index.html'].map(rel => [rel, read(rel).replace(/ data-group-who="1"/g, '')]));
    }
    for (const rel of Object.keys(seen[true])) ok(seen[true][rel] === seen[false][rel], rel + ' is the same either way, but for the mark');
  } finally { fs.rmSync(work, { recursive: true, force: true }); }
});
