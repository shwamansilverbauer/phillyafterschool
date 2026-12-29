// A staging copy on its server (step S1; docs/staging.md), served by PHP's own server at its own address, with a
// Postmark key and a GitHub key next to its public folder as if put there by mistake, and a stand-in for the outside
// world of its own: the database starts with four made-up accounts, made once; an email, a notification and a commit
// each land in the outbox while the stand-in Postmark, push service and GitHub are sent nothing (GitHub is only read);
// a test account signs in with the code read from the outbox; a manager's own edit goes through a branch the copy only
// pretends to start; a request for another host name is turned away; and "Start over" empties it all and the four come
// back. The tests here share one copy, started by the first and stopped by the last.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { test, ok, eq, includes, excludes, matches, startStandin, ROOT } from '../lib/harness.mjs';
import { startStaging } from '../lib/staging.mjs';

let shared = null;
async function staging() {
  if (!shared) { const standin = await startStandin(); shared = { standin, st: await startStaging(standin) }; }
  return shared;
}
// The way the pages talk to the API, for one browser.
function browser(base) {
  const b = { cookie: '' };
  b.call = async (method, action, body) => {
    const r = await fetch(`${base}/groups/api.php?action=${action}`, { method, redirect: 'manual', body: method === 'POST' ? JSON.stringify(body || {}) : undefined,
      headers: { 'X-PAS': '1', Origin: base, 'Content-Type': 'application/json', ...(b.cookie ? { Cookie: 'pas_s=' + b.cookie } : {}) } });
    for (const s of r.headers.getSetCookie()) { const m = /^pas_s=([^;]*)/.exec(s); if (m) b.cookie = m[1] === 'deleted' ? '' : m[1]; }
    const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch (e) { /* not json */ }
    return { status: r.status, body: json, text };
  };
  return b;
}
const page = async (url, cookie = '') => { const r = await fetch(url, { headers: cookie ? { Cookie: cookie } : {}, redirect: 'manual' }); return { status: r.status, html: await r.text(), location: r.headers.get('location') || '' }; };
const writes = standin => standin.github.calls.filter(c => c.method !== 'GET');
let parent = null;   // the parent's browser, signed in by test 2

test('staging: the database starts with four made-up accounts at example.com, made once (a parent with a school and a week, a manager with three listings and one premium, Marketing, an owner)', async () => {
  const { st } = await staging();
  const users = st.sql('SELECT id, email, first, last, school, told FROM users ORDER BY id');
  eq(users.map(u => u.email).join(), 'parent@example.com,manager@example.com,team@example.com,owner@example.com');
  const [p, m] = users;
  eq(p.school, 'nebinger', 'the parent has a school saved');
  const weeks = st.sql(`SELECT name, now_json FROM weeks WHERE user_id = ${p.id}`);
  eq(weeks.length, 1, 'and a child’s week'); ok(weeks[0].name.startsWith('e1.') && weeks[0].now_json.startsWith('e1.'), 'sealed, like any plan');
  const claims = st.sql(`SELECT listing, status, domain FROM claims WHERE user_id = ${m.id} ORDER BY id`);
  eq(claims.length, 3); ok(claims.every(c => c.status === 'ok'));
  ok(claims[0].listing.startsWith('p:') && claims[1].listing.startsWith('p:') && claims[2].listing.startsWith('c:'), 'two programs and a summer camp');
  ok(claims[0].domain !== 'by hand' && claims[1].domain !== 'by hand' && claims[2].domain === 'by hand', 'two at the program’s own website, the camp by hand');
  eq(st.sql('SELECT listing FROM premium').map(r => r.listing).join(), claims[0].listing, 'the first is premium');
  const ed = st.sql('SELECT email, preset, can FROM editors');
  eq(ed.length, 1); eq(ed[0].email, 'team@example.com'); eq(ed[0].preset, 'marketing'); eq(ed[0].can, 'wording,numbers,listings');
  eq(st.sql("SELECT v FROM meta WHERE k = 'staging_seeded'")[0].v, '1');
  // and a share group from before names showed in one (step C10): the parent and the team member haven't answered, the owner has
  eq(st.sql('SELECT u.email, m.role, m.named > 0 AS yes FROM members m JOIN users u ON u.id = m.user_id ORDER BY m.id').map(x => `${x.email.split('@')[0]} ${x.role} ${+x.yes}`).join(', '), 'manager owner 0, parent member 0, team viewer 0, owner member 1');
  eq(st.sql('SELECT COUNT(*) AS n FROM kids')[0].n, 1); eq(st.sql('SELECT COUNT(*) AS n FROM invites')[0].n, 1);
  // the parent hears about the school, and two programs there count as new today (step P9d): the account's Upcoming
  // notifications have them for the next first Sunday of a month
  eq(st.sql(`SELECT k FROM follows WHERE user_id = ${p.id} AND k LIKE '%:nebinger' ORDER BY k`).map(r => r.k).join(), 's:nebinger,w:nebinger');
  eq(st.sql("SELECT COUNT(*) AS n FROM site_seen WHERE day != ''")[0].n, 2); const fresh = (await (await fetch(`${st.base}/groups/api.php?action=new_at`, { headers: { 'X-PAS': '1' } })).json()).new;
  ok(fresh.some(a => a.newAt === 'nebinger' && a.lines.filter(l => l.when === 'New listing').length === 2), 'New at Nebinger has both');
  // Who did what starts with something on it (step A4), by the owner and the team member
  eq(st.sql("SELECT who, what FROM edit_actions ORDER BY id").map(x => `${x.who.split('@')[0]} ${x.what}`).join(', '), 'owner person_add, owner claim_grant, owner premium_on, team copy_publish');
  // made once: more requests make nothing more
  for (let i = 0; i < 3; i++) await fetch(`${st.base}/groups/api.php?action=health`);
  eq(st.sql('SELECT COUNT(*) AS n FROM users')[0].n, 4); eq(st.sql('SELECT COUNT(*) AS n FROM claims')[0].n, 3);
  // the owner is this copy's owner, and the team member sees only Marketing's pages
  const own = await page(`${st.base}/edit/home/`, 'pas_s=' + st.session('owner@example.com'));
  eq(own.status, 200); includes(own.html, 'class="adm-top"'); includes(own.html, 'Staging: not the real site.'); includes(own.html, 'People');
  // two made-up searches that found nothing (step P9e) are leads on the queue's page
  const leads = (await page(`${st.base}/edit/queue/`, 'pas_s=' + st.session('owner@example.com'))).html; includes(leads, 'A search that found nothing'); includes(leads, 'made-up fencing club'); includes(leads, 'made-up kite camp');
  const team = 'pas_s=' + st.session('team@example.com');
  eq((await page(`${st.base}/edit/home/`, team)).status, 200);
  eq((await page(`${st.base}/edit/needs/`, team)).status, 303, 'Marketing can’t open Needs you');
});

test('staging: an email lands in the outbox in full and Postmark is sent nothing; the parent signs in with the code read from the outbox page', async () => {
  const { st, standin } = await staging();
  parent = browser(st.base);
  const start = await parent.call('POST', 'login_start', { email: 'parent@example.com', next: 'account' });
  eq(start.body && start.body.ok, true, start.text);
  const mail = st.outbox("SELECT id, kind, who, title, text, html, meta FROM outbox WHERE kind = 'email' ORDER BY id DESC");
  ok(mail.length >= 1); eq(mail[0].who, 'parent@example.com');
  matches(mail[0].text, /\d{3} \d{3}/, 'the code is in it'); ok(mail[0].html.startsWith('<!doctype html>'), 'and its HTML');
  includes(JSON.parse(mail[0].meta).from, '<contact@phillyafterschool.org>');
  // the outbox page: the test accounts, then the email, newest first; the email in full on its own page
  const list = await page(`${st.base}/outbox/`);
  eq(list.status, 200); includes(list.html, 'The outbox'); includes(list.html, 'Test accounts'); includes(list.html, 'manager@example.com');
  includes(list.html, `<a href="./?id=${mail[0].id}">`); includes(list.html, 'staging-bar'); includes(list.html, 'noindex');
  const one = await page(`${st.base}/outbox/?id=${mail[0].id}`);
  includes(one.html, 'parent@example.com'); includes(one.html, `./?id=${mail[0].id}&amp;html=1`);
  const code = /(\d{3}) (\d{3})/.exec(one.html);
  ok(code, 'the code is on the page');
  includes((await page(`${st.base}/outbox/?id=${mail[0].id}&html=1`)).html, code[0]);
  const fin = await parent.call('POST', 'login_finish', { req: start.body.req, code: code[1] + code[2] });
  eq(fin.body && fin.body.ok, true, fin.text); ok(parent.cookie, 'signed in');
  eq((await parent.call('GET', 'me')).body.user.email, 'parent@example.com');
  eq(standin.mail.messages.length, 0, 'Postmark was sent nothing, though its key is next to the public folder');
  eq((await page(`${st.base}/outbox/?id=99999`)).status, 404);
});

test('staging: a notification lands in the outbox and the push service is sent nothing', async () => {
  const { st, standin } = await staging();
  ok(parent && parent.cookie, 'the parent is signed in (the test before)');
  const { publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const jwk = publicKey.export({ format: 'jwk' });
  const p256dh = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')]).toString('base64url');
  const on = await parent.call('POST', 'push_on', { endpoint: standin.base + '/push/staging-phone', p256dh, auth: crypto.randomBytes(16).toString('base64url') });
  eq(on.body && on.body.ok, true, on.text);
  const t = await parent.call('POST', 'push_test', {});
  eq(t.body && t.body.ok, true, t.text); eq(t.body.sent, 1, 'taken as delivered');
  const push = st.outbox("SELECT who, title, text, meta FROM outbox WHERE kind = 'push' ORDER BY id DESC");
  eq(push[0].who, 'parent@example.com, one device'); eq(push[0].title, 'Philly After School'); includes(push[0].text, 'Notifications are on.');
  includes(JSON.parse(push[0].meta).url, '/account/#emails');
  eq(standin.push.posts.length, 0, 'the push service was sent nothing');
});

test('staging: a commit from an edit page (a switch turned off) lands in the outbox with the file, the branch, the message and what would change; GitHub is only read', async () => {
  const { st, standin } = await staging();
  const sw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/switches.json'), 'utf8'));
  standin.github.repo.put('data/switches.json', JSON.stringify({ ...sw, sponsored: true }, null, 2) + '\n');
  const owner = 'pas_s=' + st.session('owner@example.com');
  const ask = await page(`${st.base}/edit/switches/?ask=sponsored`, owner);
  eq(ask.status, 200); includes(ask.html, 'Turn off “The Sponsored page”?');
  const t = /name="t" value="([0-9a-f]{64})"/.exec(ask.html)[1];
  const r = await fetch(`${st.base}/edit/switches/`, { method: 'POST', redirect: 'manual', headers: { Cookie: owner, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ t, id: 'sponsored', to: 'off' }).toString() });
  eq(r.status, 303); includes(decodeURIComponent(r.headers.get('location') || ''), 'The Sponsored page is turning off');
  const c = st.outbox("SELECT who, title, text, meta FROM outbox WHERE kind = 'commit' ORDER BY id DESC")[0];
  eq(c.who, 'data/switches.json on main'); includes(c.title, 'Switches: The Sponsored page off');
  matches(c.text, /^- +"sponsored": true,?$/m, 'the line as it is'); matches(c.text, /^\+ +"sponsored": false,?$/m, 'and as it would be');
  const meta = JSON.parse(c.meta); eq(meta.method, 'PUT'); eq(meta.file, 'data/switches.json'); eq(meta.branch, 'main');
  const did = await page(`${st.base}/edit/actions/`, owner); eq(did.status, 200); matches(did.html, /data-did="switch_off">[\s\S]*?Turned off “The Sponsored page”/); includes(did.html, 'to the team as Marketing');   // Who did what (step A4)
  eq(writes(standin).length, 0, 'nothing written to GitHub'); eq(standin.github.repo.commits.length, 0);
  ok(standin.github.calls.some(x => x.method === 'GET' && x.path.endsWith('/contents/data/switches.json')), 'it was read');
});

test('staging: a manager’s own edit from a claim at the program’s website goes through a branch the copy only pretends to start: the branch, the listing’s change, its evidence and the pull request in the outbox, and nothing on GitHub', async () => {
  const { st, standin } = await staging();
  standin.github.repo.put('data/programs.json', fs.readFileSync(path.join(ROOT, 'data/programs.json'), 'utf8'));
  const m = browser(st.base); m.cookie = st.session('manager@example.com');
  const key = st.sql("SELECT c.listing FROM claims c JOIN users u ON u.id = c.user_id WHERE u.email = 'manager@example.com' ORDER BY c.id LIMIT 1")[0].listing;
  const r = await m.call('POST', 'listing_fields', { listing: key, cost: '$123 a week' });
  eq(r.body && r.body.ok, true, r.text); eq(r.body.live, true, 'on its way, as on the live site');
  const rows = st.outbox("SELECT who, title, text FROM outbox WHERE kind = 'commit' ORDER BY id DESC LIMIT 4").reverse();
  const branch = 'manager-edit-' + key.slice(2) + '-';
  ok(rows[0].title.startsWith('Start the branch ' + branch), rows[0].title);
  ok(rows[1].who.startsWith('data/programs.json on ' + branch), rows[1].who);
  matches(rows[1].text, /^\+ .*"\$123 a week"/m, 'the new price, against the file as main has it');
  ok(rows[1].text.split('\n').length < 40, 'only what would change');
  ok(rows[2].who.startsWith('evidence/' + branch), rows[2].who);
  includes(rows[3].title, 'Open a pull request: Program manager’s update');
  eq(writes(standin).length, 0, 'nothing written to GitHub'); eq(standin.github.repo.branches.size, 0);
  const pr = st.sql("SELECT pr FROM edits ORDER BY id DESC LIMIT 1")[0].pr;
  ok(pr > 990000, 'a pull request number no real one has');
  ok(st.outbox("SELECT who FROM outbox WHERE kind = 'email'").some(e => e.who === 'contact@phillyafterschool.org'), 'the owner’s note in the outbox too');
});

test('staging: asks about space (step C3): the outbox starts with “Is there still space?”, whose links work; an answer is told to the parent at once, in the outbox and nowhere else', async () => {
  const { st, standin } = await staging();
  const keys = st.sql("SELECT c.listing FROM claims c JOIN users u ON u.id = c.user_id WHERE u.email = 'manager@example.com' ORDER BY c.id").map(r => r.listing), to = who => st.outbox(`SELECT title, text FROM outbox WHERE kind = 'email' AND who = '${who}' ORDER BY id DESC`);
  eq(st.sql('SELECT listing, state FROM space ORDER BY updated DESC').map(x => x.listing + ' ' + x.state).join(), `${keys[0]} open,${keys[1]} waitlist`, 'the camp hasn’t said');
  eq(st.sql("SELECT listing, kind FROM requests WHERE state = 'open' ORDER BY id").map(x => x.listing + ' ' + x.kind).join(), `${keys[1]} spot,${keys[2]} space`, 'the parent waits for both');
  const mail = to('manager@example.com').find(m => /still right/.test(m.title)); ok(mail, 'the email about the answer that is running out');
  const link = new URL(mail.text.match(/https?:\/\/\S+\/managers\/space\/\?\S+/)[0]), t = link.searchParams.get('t'); eq(link.searchParams.get('l'), keys[1]);
  const b = browser(st.base), was = to('parent@example.com').length, r = await b.call('POST', 'space_answer', { t, listing: keys[1], answer: 'open' }); eq(r.body && r.body.ok, true, r.text);
  eq(to('parent@example.com').length, was + 1, 'told at once'); includes(to('parent@example.com')[0].title, 'says it has spots');
  const m = browser(st.base); m.cookie = st.session('manager@example.com'); eq((await m.call('POST', 'space_set', { listing: keys[2], state: 'waitlist' })).body.ok, true); includes(to('parent@example.com')[0].title, 'has a waitlist right now');
  eq(standin.mail.messages.length + standin.push.posts.length, 0, 'and nothing left the copy');
});

test('staging: a request for another host name is turned away, the API, the outbox and the admin pages alike', async () => {
  const { st } = await staging();
  const ask = (p, host) => new Promise((res, rej) => { const q = http.request({ host: '127.0.0.1', port: st.port, path: p, headers: { Host: host } }, x => { let b = ''; x.on('data', d => { b += d; }); x.on('end', () => res({ status: x.statusCode, body: b })); }); q.on('error', rej); q.end(); });
  for (const host of ['phillyafterschool.org', 'staging.phillyafterschool.org', 'www.example.com'])
    for (const p of ['/groups/api.php?action=health', '/outbox/', '/edit/home/', '/stripe/hook.php', '/edit/send.php']) {
      const r = await ask(p, host);
      eq(r.status, 403, `${host}${p}`); includes(r.body, 'It answers only at 127.0.0.1');
    }
  eq((await ask('/groups/api.php?action=health', '127.0.0.1:' + st.port)).status, 200, 'its own address works');
});

test('staging: “Start over” on the outbox empties the database and the outbox, and the four test accounts are made again; it is refused from anywhere but the page', async () => {
  const { st, standin } = await staging();
  try {
    ok(st.outbox().length > 3, 'the outbox has things in it');
    eq((await fetch(`${st.base}/outbox/`, { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'do=start-over' })).status, 403, 'no Origin: refused');
    eq((await fetch(`${st.base}/outbox/`, { method: 'POST', redirect: 'manual', headers: { Origin: 'https://example.com', 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'do=start-over' })).status, 403, 'another site: refused');
    ok(st.outbox().length > 3, 'nothing emptied');
    const r = await fetch(`${st.base}/outbox/`, { method: 'POST', redirect: 'manual', headers: { Origin: st.base, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'do=start-over' });
    eq(r.status, 303); eq(r.headers.get('location'), './?started=1');
    eq(st.outbox().length, 0, 'the outbox is empty');
    const after = await page(`${st.base}/outbox/?started=1`);
    includes(after.html, 'Started over.'); includes(after.html, 'Nothing yet.');
    eq((await fetch(`${st.base}/groups/api.php?action=health`)).status, 200);
    eq(st.sql('SELECT email FROM users ORDER BY id').map(u => u.email).join(), 'parent@example.com,manager@example.com,team@example.com,owner@example.com');
    eq(st.sql('SELECT COUNT(*) AS n FROM sessions')[0].n, 0, 'every sign-in gone');
    eq(st.sql('SELECT COUNT(*) AS n FROM claims')[0].n, 3); eq(st.sql('SELECT COUNT(*) AS n FROM push_subs')[0].n, 0);
    eq((await parent.call('GET', 'me')).body.user, null, 'the parent is signed out');
    eq(standin.mail.messages.length + standin.push.posts.length + writes(standin).length, 0, 'and nothing ever left');
  } finally { await shared.st.stop(); await shared.standin.stop(); shared = null; }
});
