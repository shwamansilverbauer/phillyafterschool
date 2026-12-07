// Asks (Phase 14, Part 1) in the built pages: the "Ask for pickup" slot under a program's schools and on a school
// page's card for a program listed as nearby, and nowhere at all with asks switched off. The tests' own site is built
// with them on (tests/lib/harness.mjs); the off side is built here from a copy of the repository with both switches
// turned off in its data/switches.json.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test, ok, eq, includes, excludes, ROOT, TODAY } from '../lib/harness.mjs';
import { programs, schools } from '../lib/data.mjs';

const slotOf = (html, key) => { const m = new RegExp(`<div class="ask-pickup"[^>]*data-ask="${key}"[^>]*>`).exec(html); return m ? m[0] : ''; };
// A program listed as nearby a school (not picking up there), and one that picks up from a school.
const nearbyPair = () => {
  for (const s of schools()) for (const p of programs()) if (p.schools && p.schools[s.id] && p.schools[s.id].relation === 'nearby' && !p.scope) return { p, s };
  return null;
};

test('asks on: the slot sits under a program’s schools and on a school page’s nearby cards, never on a card for a school it serves', async (ctx) => {
  const prog = programs().find(p => p.schools && Object.values(p.schools).some(l => l.relation === 'pickup') && !p.scope);
  ok(prog, 'a program that picks up from a school');
  const page = ctx.site.read(`programs/${prog.id}/index.html`);
  const slot = slotOf(page, 'p:' + prog.id);
  ok(slot, 'the slot is on the program’s page');
  includes(slot, 'id="ask-pickup"'); includes(slot, 'hidden'); includes(slot, 'data-accounts='); includes(slot, 'data-schools-src=');
  const serves = /data-ask-serves="([^"]*)"/.exec(slot)[1].split(',');
  for (const [sid, l] of Object.entries(prog.schools)) eq(serves.includes(sid), l.relation !== 'nearby', `${sid} (${l.relation}) is ${l.relation !== 'nearby' ? '' : 'not '}one it already serves`);
  ok(page.indexOf(slot) > page.indexOf('id="snapshot"') && page.indexOf(slot) < page.indexOf('id="follow"'), 'under the school labels, in the spotlight');
  // A school page: the card of a program listed as nearby gets one for that school; pickup and on-site cards don't.
  const pair = nearbyPair();
  ok(pair, 'a program listed as nearby a school');
  const sp = ctx.site.read(`${pair.s.id}/index.html`);
  const card = slotOf(sp, 'p:' + pair.p.id);
  ok(card, 'the nearby card has one'); includes(card, `data-ask-school="${pair.s.id}"`); excludes(card, 'id="ask-pickup"');
  const served = programs().find(p => p.schools && p.schools[pair.s.id] && p.schools[pair.s.id].relation === 'pickup');
  if (served) eq(slotOf(sp, 'p:' + served.id), '', 'a card for a program that picks up there has none');
  // The All programs page: a slot after the row of each program near a school (outside its link), and one host element.
  const all = ctx.site.read('programs/index.html');
  const rowAt = all.indexOf(`id="${pair.p.id}"`);
  ok(rowAt > -1, 'the program is on the All programs page');
  const after = all.slice(all.indexOf('</a>', rowAt), all.indexOf('</a>', rowAt) + 600);
  includes(after, `<div class="ask-pickup ask-row" data-ask="p:${pair.p.id}"`); includes(after, `data-ask-near="`); includes(after, pair.s.id);
  includes(all, 'data-ask-host'); excludes(all, 'button class="day"');
  // The account pages know asks and the new account's dates screen are on.
  const acct = ctx.site.read('account/index.html');
  includes(acct, 'data-requests="pickup"'); includes(acct, 'data-first-follow="1"');
  includes(ctx.site.read('privacy/index.html'), 'If you ask a program to pick up from your school');
});

test('asks off: no slot, no switch on the account pages, and the owner’s page says they’re off', async () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-requests-'));
  try {
    for (const f of ['build.mjs', 'site.config.json', 'data', 'src', 'email', 'scripts']) fs.cpSync(path.join(ROOT, f), path.join(work, f), { recursive: true });
    const cfg = JSON.parse(fs.readFileSync(path.join(work, 'site.config.json'), 'utf8'));
    delete cfg.groups.requests; delete cfg.groups.firstFollow; delete cfg.groups.requestRules;
    fs.writeFileSync(path.join(work, 'site.config.json'), JSON.stringify(cfg, null, 2));
    const switches = v => fs.writeFileSync(path.join(work, 'data/switches.json'), JSON.stringify(v, null, 2));   // where the switches live (/edit/switches/)
    switches({ requests: [], firstFollow: false });   // both switches off
    const r = spawnSync('node', ['build.mjs'], { cwd: work, encoding: 'utf8', env: { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1' }, maxBuffer: 64e6 });
    eq(r.status, 0, (r.stdout || '') + (r.stderr || ''));
    const read = p => fs.readFileSync(path.join(work, 'dist', p), 'utf8');
    const pair = nearbyPair();
    excludes(read(`${pair.s.id}/index.html`), 'data-ask=');
    excludes(read(`programs/${pair.p.id}/index.html`), 'data-ask=');
    excludes(read('programs/index.html'), 'data-ask');
    excludes(read('account/index.html'), 'data-requests='); excludes(read('account/index.html'), 'data-first-follow');
    includes(read('edit/requests/index.php'), '$on = false;');
    // The server is told no kinds are on, so every route answers "off".
    includes(read('groups/api.php'), '"requests":[]');
    // A kind the build doesn't know yet is left off, with a note.
    switches({ requests: ['pickup', 'spot'] }); cfg.groups.requestRules = { tell: 4 };
    fs.writeFileSync(path.join(work, 'site.config.json'), JSON.stringify(cfg, null, 2));
    const r2 = spawnSync('node', ['build.mjs'], { cwd: work, encoding: 'utf8', env: { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1' }, maxBuffer: 64e6 });
    eq(r2.status, 0, (r2.stdout || '') + (r2.stderr || ''));
    includes(r2.stdout, '"spot" isn\'t a kind of ask this build knows');
    includes(read('groups/api.php'), '"requests":["pickup"],"requestRules":{"open":12,"tell":4,"others":3,"spaceDays":14}');
    // A rule that isn't a whole number stops the build.
    cfg.groups.requestRules = { tell: 'three' };
    fs.writeFileSync(path.join(work, 'site.config.json'), JSON.stringify(cfg, null, 2));
    const r3 = spawnSync('node', ['build.mjs'], { cwd: work, encoding: 'utf8', env: { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1' }, maxBuffer: 64e6 });
    ok(r3.status !== 0, 'refused'); includes(r3.stderr, 'groups.requestRules.tell');
  } finally { fs.rmSync(work, { recursive: true, force: true }); }
});
