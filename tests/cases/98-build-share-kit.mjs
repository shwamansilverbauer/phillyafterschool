// The share kit (step P9b) in the build and on the server: its switch ("shareKit") is a row on the switches page and a
// key in data/switches.json; every school's page has the block and a share page of its own, out of search engines and
// the sitemap; each link in it carries one of the words By school counts and the school's id, and nothing else; the
// messages say only what that school's page shows, and an edit made on /edit/ reaches the button's message too; a school that
// isn't covered says "Know a program here? Tell us"; the two emails that say a claim stands carry the line for the
// program's families with the listing's link; and, from a copy built with it off, none of it, with those emails as they
// were. Made-up accounts only.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test, ok, eq, deepEq, includes, excludes, matches, someone, ROOT, TODAY } from '../lib/harness.mjs';
import { programs, camps, schools, config, uncoveredSchool } from '../lib/data.mjs';

const flat = h => h.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const SITE = config().siteUrl;
const uncovered = () => { const id = uncoveredSchool(); return { id, name: JSON.parse(fs.readFileSync(path.join(ROOT, 'data/all-schools.json'), 'utf8')).schools.find(x => x.id === id).name }; };
// The words a link can say it was shared by, as the browser has them (site.js; test 94 compares the server's).
const WORDS = /var SOURCES = \[([^\]]+)\]/.exec(fs.readFileSync(path.join(ROOT, 'src/site.js'), 'utf8'))[1].split(',').map(w => w.trim().replace(/'/g, ''));

test('the share kit: a row on the switches page and a key in the switches file', async ({ site }) => {
  eq(typeof JSON.parse(fs.readFileSync(path.join(ROOT, 'data/switches.json'), 'utf8')).shareKit, 'boolean', 'in the switches file');   // (what it is set to is the owner's choice: never read here)
  const page = await (await fetch(`${site.base}/edit/switches/`, { headers: { Cookie: site.adminCookie() } })).text();
  includes(page, 'The share kit on every school’s page'); includes(page, 'Step P9b');
});

test('the share kit: every school’s page has the block, and a share page out of search engines and the sitemap; each link says how it was shared and which school it is for, and nothing else', ({ site }) => {
  const map = site.read('sitemap.xml');
  for (const s of schools()) {
    const page = site.read(`${s.id}/index.html`), kit = site.read(`${s.id}/share/index.html`), text = flat(kit);
    includes(page, `data-kit-send="school" data-school="${s.id}"`, s.id); includes(page, 'href="../' + s.id + '/share/"', s.id); includes(page, 'assets/share-kit.js?v=', s.id);
    includes(kit, '<meta name="robots" content="noindex">', s.id); excludes(map, `/${s.id}/share/`, 'not in the sitemap');
    includes(kit, `data-kit-send="kit" data-school="${s.id}"`, s.id); eq((kit.match(/data-kit-copy="/g) || []).length, 3, 'three messages');
    const links = [...new Set([...kit.replace(/&amp;/g, '&').matchAll(new RegExp(SITE.replace(/[.]/g, '\\.') + '/[a-z0-9-]+/\\?[^"<\\s]*', 'g'))].map(m => m[0]))].sort();
    deepEq(links, ['utm_source=flyer&utm_medium=qr', 'utm_source=group', 'utm_source=school'].map(q => `${SITE}/${s.id}/?${q}&utm_campaign=${s.id}`), s.id);
    for (const l of links) ok(WORDS.includes(new URL(l).searchParams.get('utm_source')), 'a word By school counts: ' + l);
    // The messages say what this school's page has, and no more: most have nobody who picks up.
    const rel = r => programs().some(p => p.schools?.[s.id]?.relation === r);
    for (const [r, says] of [['onsite', 'what runs at the school'], ['pickup', 'who picks up'], ['nearby', 'what’s close by']]) (rel(r) ? includes : excludes)(text, says, `${s.id}: ${r}`);
    ok(!/\{(school|what|link)\}/.test(text), s.id + ': every word filled in');
    includes(kit, 'property="og:image" content="' + SITE + '/share.png', 'the share page itself has the site-wide picture'); includes(kit, `src="../../share/${s.id}.png?v=`, 'and shows the school page’s own');
  }
  for (const rel of ['programs/index.html', 'board/index.html', 'days-off/index.html', 'summer-schedule/index.html']) includes(site.read(rel), 'assets/share-kit.js?v=', rel);
  for (const rel of ['index.html', 'account/index.html', 'profile/index.html', 'kids/index.html', 'managers/index.html']) if (site.exists(rel)) excludes(site.read(rel), 'share-kit.js', rel);
});

test('the share kit: a school that isn’t covered yet says “Know a program here? Tell us”, once, and opens the form on that school', ({ site }) => {
  const x = uncovered(), page = site.read(`schools/${x.id}/index.html`), panel = /<div class="panel" id="req-panel"[\s\S]*?<\/div>\s*<section|<div class="panel" id="req-panel"[\s\S]*?<\/section>/.exec(page)[0];
  includes(flat(panel), 'Know a program here? Tell us.'); includes(panel, `suggest/?kind=program&amp;newschool=${encodeURIComponent(x.name)}"`); excludes(panel, 'Know which programs pick up from this school?', 'one line, not two that say nearly the same');
});

async function claims(site, data) {   // a form on /edit/claims/, as the owner
  const cookie = site.adminCookie(), page = await (await fetch(`${site.base}/edit/claims/`, { headers: { Cookie: cookie } })).text(), csrf = /name="csrf" value="([0-9a-f]{64})"/.exec(page)[1];
  const r = await fetch(`${site.base}/edit/claims/`, { method: 'POST', redirect: 'manual', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf, ...data }).toString() });
  return decodeURIComponent(r.headers.get('location') || '');
}

test('the share kit: the emails that say a claim stands, approved or given by hand, carry the line for the program’s families with its own link; a camp on its program’s page has that address; a decline doesn’t', async (ctx) => {
  const { site, standin } = ctx, taken = new Set(site.sql('SELECT listing FROM claims').map(r => r.listing));
  const p = programs().find(x => !x.clubs && !x.scope && !taken.has('p:' + x.id)), c = camps().camps.find(x => x.program && !taken.has('c:' + x.id)), alone = camps().camps.find(x => !x.program && !taken.has('c:' + x.id));
  const line = 'Our sign-up dates and reminders are on our Philly After School page:', wants = { ['p:' + p.id]: `${SITE}/programs/${p.id}/?utm_source=provider`, ['c:' + c.id]: `${SITE}/programs/${c.program}/?utm_source=provider#summer`, ['c:' + alone.id]: `${SITE}/summer-camps/${alone.id}/?utm_source=provider` };
  for (const [key, url] of Object.entries(wants)) {
    const email = someone('kit'); site.seed(email, 'Pat', 'Lee', 'managers'); standin.mail.clear();
    includes(await claims(site, { do: 'claim_grant', email, listing: key }), 'now holds');
    const m = await standin.mail.waitFor(email, /You now manage/); includes(m.TextBody, line + '\n' + url + '\n', key); includes(m.TextBody, 'Once your sign-up dates are on it, here’s a line ready to paste'); includes(m.TextBody, '/managers/', 'what it said before is still there');
  }
  // One that waited for a yes: approved, then taken away.
  const q = programs().find(x => !x.clubs && !x.scope && x.id !== p.id && !taken.has('p:' + x.id)), email = someone('kit'), who = ctx.api().as(email, 'Dana', 'Reyes', 'managers');
  await who.okay('POST', 'claim_add', { listing: 'p:' + q.id, ask: true, test_claim_code: true });
  const row = site.sql(`SELECT id, status FROM claims WHERE listing = 'p:${q.id}' ORDER BY id DESC LIMIT 1`)[0];
  ok(row && row.status === 'pending', 'a claim waiting for a yes');
  standin.mail.clear(); await claims(site, { do: 'claim_ok', id: String(row.id) });
  const yes = await standin.mail.waitFor(email, /is approved/); includes(yes.TextBody, line + `\n${SITE}/programs/${q.id}/?utm_source=provider\n`);
  standin.mail.clear(); await claims(site, { do: 'claim_remove', id: String(row.id), why: 'managed' });
  excludes((await standin.mail.waitFor(email, /About your claim/)).TextBody, 'Philly After School page:', 'nothing to paste when it is taken away');
  // Both are words that can be edited on /edit/emails/, under each email's name.
  const page = await (await fetch(`${site.base}/edit/emails/`, { headers: { Cookie: site.adminCookie() } })).text();
  for (const name of ['Your claim is approved', 'You now manage a listing']) includes(new RegExp(`<section class="panel email-sample"[^>]*><h2>${name}[\\s\\S]*?</section>`).exec(page)[0], line, name);
});

test('the share kit: built with a reworded message, the button sends the new words; built with the switch off, none of it, and the claim emails as they were', () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-kit-'));
  try {
    for (const f of ['build.mjs', 'site.config.json', 'data', 'src', 'email', 'scripts']) fs.cpSync(path.join(ROOT, f), path.join(work, f), { recursive: true });
    const swFile = path.join(work, 'data/switches.json'), sw = JSON.parse(fs.readFileSync(swFile, 'utf8')), copyFile = path.join(work, 'data/copy.json'), copy = JSON.parse(fs.readFileSync(copyFile, 'utf8'));
    const was = /const KIT_CHAT = `([^`]+)`/.exec(fs.readFileSync(path.join(ROOT, 'build.mjs'), 'utf8'))[1], sha = x => crypto.createHash('sha1').update(x).digest('hex').slice(0, 10), id = sha(was), send = 'Send to other parents at your school', more = 'or get materials to share';
    const build = () => { const r = spawnSync('node', ['build.mjs'], { cwd: work, encoding: 'utf8', env: { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1' }, maxBuffer: 64e6 }); eq(r.status, 0, r.stderr); return rel => fs.readFileSync(path.join(work, 'dist', rel), 'utf8'); };
    fs.writeFileSync(copyFile, JSON.stringify({ ...copy, [id]: { was, now: 'Hello {school} people, look at this.', on: TODAY }, [sha(send)]: { was: send, now: 'Pass it on', on: TODAY }, [sha(more)]: { was: more, now: 'or print a flyer', on: TODAY } })); fs.writeFileSync(swFile, JSON.stringify({ ...sw, shareKit: true }));
    let read = build();
    includes(flat(read('nebinger/share/index.html')), 'Hello Nebinger people, look at this.'); includes(read('nebinger/index.html'), 'data-msg="Hello {school} people, look at this."');
    // The button's words and the link's too: one edit changes the pages and what the script draws the two questions with.
    includes(flat(read('nebinger/share/index.html')), 'Pass it on'); includes(flat(read('nebinger/index.html')), 'Pass it on or print a flyer'); for (const rel of ['nebinger/index.html', 'board/index.html']) includes(read(rel), 'data-send="Pass it on" data-more="or print a flyer"', rel);
    fs.writeFileSync(copyFile, JSON.stringify(copy)); fs.writeFileSync(swFile, JSON.stringify({ ...sw, shareKit: false })); read = build();
    ok(!fs.existsSync(path.join(work, 'dist/nebinger/share')), 'no share page'); ok(!fs.existsSync(path.join(work, 'dist/assets/share-kit.js')), 'no script');
    for (const rel of ['nebinger/index.html', 'programs/index.html', 'board/index.html', 'days-off/index.html', 'summer-schedule/index.html', 'managers/index.html']) { excludes(read(rel), 'share-kit', rel); excludes(read(rel), 'data-kit', rel); }
    const x = uncovered(), page = read(`schools/${x.id}/index.html`); includes(page, 'Know which programs pick up from this school?'); excludes(page, 'Know a program here?');
    const php = read('edit/claims/index.php'); excludes(php, 'utm_source=provider'); excludes(php, 'Our sign-up dates and reminders'); matches(php, /\$SITE_URL \. '\/managers\/'\)\), 'your-claim-is-approved-/); excludes(read('edit/emails/index.php'), 'Our sign-up dates and reminders');
  } finally { fs.rmSync(work, { recursive: true, force: true }); }
});
