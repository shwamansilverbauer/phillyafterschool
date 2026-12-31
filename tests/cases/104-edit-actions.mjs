// Who did what (/edit/actions/, step A4): one line for each approve, decline, publish, Undo, switch and change of people
// made from the admin pages, with the person who did it; none for a press that was refused or changed nothing; the
// filters, the pages of a hundred and the links; who may open it; a listing's own lines on its page, and who approved a
// pull request on What the autopilot merged. No parent's or manager's name or address, nothing about a child and no
// email's words in any line. Made-up people only, against the stand-in GitHub and mail.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { test, ok, eq, deepEq, includes, excludes, matches, someone, ROOT } from '../lib/harness.mjs';
import { programs, schools } from '../lib/data.mjs';
import { asFile, plus, today } from '../lib/events.mjs';

const REPO = 'shwamansilverbauer/phillyafterschool';
const KEYS = ['github.key', 'github-check.json', 'needs-write.json', 'claims-write.json', 'switches-write.json', 'people-write.json', 'publish.json'].map(f => 'phillyafterschool-' + f);
const reset = site => { for (const f of KEYS) fs.rmSync(path.join(site.dir, f), { force: true }); };
const withKey = site => { reset(site); fs.writeFileSync(path.join(site.dir, KEYS[0]), ['github', 'pat', 'w'.repeat(48)].join('_') + '\n'); };   // key-shaped, made here
const form = o => { const b = new URLSearchParams(); for (const [k, v] of Object.entries(o)) for (const x of Array.isArray(v) ? v : [v]) b.append(k, x); return b.toString(); };
const sha = () => crypto.randomBytes(20).toString('hex');
const iso = (ago = 0) => new Date(Date.now() - ago).toISOString().replace(/\.\d+Z$/, 'Z');
const csrf = h => /name="csrf" value="([0-9a-f]{64})"/.exec(h)[1];
const words = h => h.replace(/<[^>]+>/g, ' ').replace(/&#039;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const SRC = fs.readFileSync(path.join(ROOT, 'src/server/actions.php'), 'utf8');
const DID = [...SRC.matchAll(/^  '(\w+)' => array\('(\w+)', '([\w#]+)', '(.+)'\),$/gm)].map(m => ({ what: m[1], kind: m[2], to: m[3], say: m[4] }));
// One statement on the tests' own database, and an email sealed the way the site seals one.
const put = (site, sql, args = []) => JSON.parse(execFileSync('php', ['-r', '$d = new PDO("sqlite:" . $argv[1]); $d->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION); $d->exec("PRAGMA busy_timeout=4000"); $s = $d->prepare($argv[2]); $s->execute(json_decode($argv[3], true)); echo json_encode((int) $d->lastInsertId());', '--', path.join(site.dataDir, 'groups.sqlite'), sql, JSON.stringify(args)], { encoding: 'utf8' }));
const sealed = (site, m) => execFileSync('php', ['-r', 'eval(file_get_contents($argv[1])); echo mail_seal(mail_seal_key(mail_host_secret($argv[2])), $argv[3]);', '--', path.join(ROOT, 'src/server/mail.php'), site.dir, JSON.stringify(m)], { encoding: 'utf8' });
function pages(site, cookie) {
  const get = async rel => { const r = await fetch(`${site.base}/edit/${rel}`, { headers: { Cookie: cookie }, redirect: 'manual' }); return { status: r.status, to: r.headers.get('location') || '', html: await r.text() }; };
  const post = async (rel, fields) => { const r = await fetch(`${site.base}/edit/${rel}`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: form(fields), redirect: 'manual' }); return decodeURIComponent((r.headers.get('location') || '').replace(/^.*?said=/, '').replace(/&e=.*$/, '').replace(/#.*$/, '')); };
  // A button on that page. The three claims pages share one token, and the claims page always has a form to read it from.
  const press = async (rel, fields) => post(rel, { csrf: csrf((await get(/^(updates|premium)/.test(rel) ? 'claims/' : rel)).html), ...fields });
  const send = async body => { const r = await fetch(`${site.base}/edit/send.php`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return r.json(); };
  return { get, post, press, send };
}
const last = site => site.sql('SELECT id, who, what, about, line FROM edit_actions ORDER BY id DESC LIMIT 1')[0];
const count = site => (site.sql("SELECT 1 FROM sqlite_master WHERE name = 'edit_actions'").length ? site.sql('SELECT COUNT(*) AS n FROM edit_actions')[0].n : 0);   // no table until the first line
// Programs nobody in the tests has touched, with no price posted, so the later files' paid and free ones are left alone;
// each with a name the site shows as it is (it adds "at Mifflin" to one that runs at that school alone and doesn't say so).
const plainName = p => { const at = schools().filter(s => p.schools[s.id]); return at.length !== 1 || p.schools[at[0].id].relation !== 'onsite' || p.name.includes(at[0].shortName); };
const spare = (site, n) => {
  const used = new Set(site.sql('SELECT listing FROM claims UNION SELECT listing FROM requests UNION SELECT listing FROM events UNION SELECT listing FROM space').map(r => r.listing));
  const list = programs().filter(p => !p.price && !p.scope && !p.clubs && !p.weekend && !(p.notPosted || []).length && Object.keys(p.schools || {}).length && !used.has('p:' + p.id) && plainName(p)).slice(-n);
  eq(list.length, n, 'listings nobody has touched');
  return list;
};
let next = 7100;
function pull(github, { branch, title, labels = [], merged = null, byHand = false }) {
  const number = next++;
  const p = { number, title, state: merged !== null ? 'closed' : 'open', merged: merged !== null, merged_at: merged !== null ? iso(merged) : null, closed_at: merged !== null ? iso(merged) : null, merge_commit_sha: merged !== null ? sha() : null,
    merged_by: merged !== null ? { login: byHand ? 'shwamansilverbauer' : 'github-actions[bot]' } : null, node_id: 'PR_did' + number, user: { login: 'shwamansilverbauer' }, labels: labels.map(name => ({ name })), created_at: iso(3600e3), updated_at: iso(), mergeable: true,
    head: { ref: branch, sha: sha(), repo: { full_name: REPO } }, base: { ref: 'main', repo: { full_name: REPO } } };
  github.pulls[number] = p; github.repo.prFiles[number] = ['data/programs.json'];
  return p;
}
// The later files count what the stand-in GitHub was sent and what waits on Needs you, so each test here puts both back.
function keep(site, github) {
  const r = github.repo, was = { pulls: { ...github.pulls }, files: new Map(r.files), branches: new Set(r.branches), prFiles: { ...r.prFiles }, comments: { ...r.comments }, commits: r.commits.length, merges: r.merges.length };
  const prs = "SELECT name FROM sqlite_master WHERE name = 'ap_prs'", had = site.sql(prs).length ? site.sql('SELECT pr FROM ap_prs').map(x => x.pr) : [];
  return () => {
    github.pulls = was.pulls; r.files = was.files; r.branches = was.branches; r.prFiles = was.prFiles; r.comments = was.comments; r.commits.length = was.commits; r.merges.length = was.merges;
    if (site.sql(prs).length) for (const t of ['ap_prs', 'ap_changes']) put(site, `DELETE FROM ${t} WHERE pr NOT IN (${had.join(',') || 0})`);
  };
}
const codeOk = p => [{ id: next++, user: { login: 'github-actions[bot]' }, created_at: iso(), updated_at: iso(), body: `<!-- pas-gate ${JSON.stringify({ kind: 'code', verdict: 'publish', mode: 'on', head: p.head.sha, tests: 'passed', files: 1, added: 1, removed: 0, held: 0 })} -->\n### Autopilot gate` }];

test('the record: a line for each kind of thing done on the admin pages, with the person who did it, one line each, and no parent’s, manager’s or child’s name, address or words in any', async (ctx) => {
  const { site, github } = ctx, t = Date.now().toString(36);
  withKey(site); const back = keep(site, github);
  // The API makes the key that mail is sealed with the first time it needs one; on its own, this file never asks it to.
  const lock = path.join(site.dataDir, 'secret.key'); if (!fs.existsSync(lock)) fs.writeFileSync(lock, crypto.randomBytes(32).toString('hex'));
  const owner = pages(site, site.adminCookie()), boss = site.admins[0], ed = `did-ed-${t}@example.test`;
  const [a, b, c] = spare(site, 3), A = 'p:' + a.id, B = 'p:' + b.id, C = 'p:' + c.id, nm = p => p.name;
  const mgr = someone('didmgr'), other = someone('didother'), parent = someone('didpar');
  const mid = site.seed(mgr, 'Marlowe', 'Quillfeather').id, oid = site.seed(other, 'Ottoline', 'Brackenbury').id, pid = site.seed(parent, 'Perpetua', 'Wrenfield').id;
  const secrets = [mgr, other, parent, 'Marlowe', 'Quillfeather', 'Ottoline', 'Brackenbury', 'Perpetua', 'Wrenfield', 'Zebedee', 'purple octopus', '215-555-0199'];
  const started = count(site), now = Math.floor(Date.now() / 1000);
  let n = started;
  // Each step: do it, then exactly one new line, with this word, this person, this about, and these words in it.
  const line = (what, who, about, ...say) => {
    const r = last(site); eq(count(site), ++n, `${what}: one line`);
    eq(r.what, what); eq(r.who, who, `${what}: who`); eq(r.about, about, `${what}: about`);
    for (const s of say) includes(r.line, s, what);
    for (const s of secrets) excludes(r.line, s, what);
    return r;
  };
  try {
    // People.
    includes(await owner.press('people/', { do: 'add', email: ed, name: 'Edda', preset: 'editor' }), 'is on the team as Editor'); line('person_add', boss, ed, 'Added Edda to the team as Editor');
    includes(await owner.press('people/', { do: 'ticks', email: ed, 'can[]': ['wording', 'decide'] }), 'is now Custom'); line('person_change', boss, ed, 'Changed what Edda can do, to Custom (wording, decide)');
    await owner.press('people/', { do: 'ticks', email: ed, 'can[]': ['wording', 'decide'] }); eq(count(site), n, 'nothing changed: no line');
    const E = pages(site, 'pas_s=' + site.seed(ed, 'Edda').sid);

    // Claims, by someone who decides.
    includes(await E.press('claims/', { do: 'claim_grant', email: mgr, listing: A }), 'now holds'); line('claim_grant', ed, A, `Gave ${nm(a)}`);
    await E.press('claims/', { do: 'claim_grant', email: mgr, listing: A }); eq(count(site), n, 'they hold it already: no line');
    const cid = site.sql(`SELECT id FROM claims WHERE listing = '${A}'`)[0].id;
    await E.press('claims/', { do: 'claim_remove', id: cid, why: 'other', why_text: 'Perpetua Wrenfield rang 215-555-0199' }); line('claim_remove', ed, A, `Took away the claim on ${nm(a)}`);
    await E.press('claims/', { do: 'claim_ok', id: cid }); line('claim_ok', ed, A, `Approved the claim on ${nm(a)}`);
    const pend = put(site, "INSERT INTO claims (user_id, listing, status, domain, created) VALUES (?, ?, 'pending', 'example.test', ?)", [oid, B, now]);
    await E.press('claims/', { do: 'claim_no', id: pend, why: 'other', why_text: 'Not Ottoline' }); line('claim_no', ed, B, `Declined a claim on ${nm(b)}`);

    // Photos, and what a manager wrote.
    const photo = (kind = 'photo', status = 'new') => put(site, 'INSERT INTO photos (claim_id, listing, alt, kind, status, created) VALUES (?, ?, ?, ?, ?, ?)', [cid, A, 'Zebedee painting', kind, status, now]);
    let id = photo(); await E.press('updates/', { do: 'photo_ok', id }); line('photo_ok', ed, A, `Published a photo on ${nm(a)}`);
    await E.press('updates/', { do: 'photo_no', id }); line('photo_off', ed, A, `Took a photo off ${nm(a)}`);
    await E.press('updates/', { do: 'photo_no', id: photo('logo') }); line('photo_no', ed, A, `Declined a logo for ${nm(a)}`);
    const extra = (kind, body) => put(site, "INSERT INTO extras (claim_id, listing, kind, body, until, status, created) VALUES (?, ?, ?, ?, '', 'new', ?)", [cid, A, kind, body, now]);
    id = extra('words', 'Zebedee loves the purple octopus'); await E.press('updates/', { do: 'extra_ok', id }); line('extra_ok', ed, A, `Published words of its own on ${nm(a)}`);
    await E.press('updates/', { do: 'extra_no', id }); line('extra_off', ed, A, `Took words of its own off ${nm(a)}`);
    await E.press('updates/', { do: 'extra_no', id: extra('offer', 'Half off for Zebedee') }); line('extra_no', ed, A, `Declined an offer line for ${nm(a)}`);

    // Events: the kind and the day, never the title.
    const day = plus(today(), 21), ev = i => { const eid = 'b' + sha().slice(0, 10); put(site, "INSERT INTO events (id, listing, claim_id, entry, state, hold, created, changed) VALUES (?, ?, ?, ?, 'held', 'too-new', ?, ?)", [eid, A, cid, JSON.stringify({ id: eid, slug: 'did-' + eid, host: A, title: 'Zebedee’s purple octopus ' + i, kind: 'open-house', topics: ['art'], date: day, start: '10:00', end: '', place: { online: true }, ages: 'All ages', cost: 'free', price: '', signup: 'none', link: '', note: '', from: 'form', status: 'live', posted: '', rev: 1 }), now, now]); return eid; };
    github.repo.put('data/events.json', asFile([]));
    let eid = ev(1); includes(await E.press('updates/', { do: 'event_ok', event: eid, ver: 1 }), 'needs Publish'); eq(count(site), n, 'refused: no line');
    includes(await owner.press('updates/', { do: 'event_ok', event: eid, ver: 1 }), 'Published'); line('event_ok', boss, A, `Published an event from ${nm(a)} (Open house, `);
    await E.press('updates/', { do: 'event_no', event: ev(2), ver: 1, why: 'not-family' }); line('event_no', ed, A, `Declined an event from ${nm(a)} (Open house, `);
    // An events page on another site: the one-time yes, or no.
    for (const [k, do_, say] of [[A, 'source_yes', 'Said yes to'], [B, 'source_no', 'Said no to']]) { const s = put(site, "INSERT INTO event_sources (listing, kind, url, claim_id, ok, created) VALUES (?, 'page', 'https://elsewhere.example/', ?, 0, ?)", [k, cid, now]); await E.press('needs/', { do: do_, source: s }); line(do_, ed, k, say); }

    // Premium, by hand.
    includes(await E.press('claims/', { do: 'premium_on', id: cid }), 'premium now'); line('premium_on', ed, A, `Made ${nm(a)} premium`);
    await E.press('claims/', { do: 'events_on', id: cid }); line('events_on', ed, A, 'up to 10 events at once');
    await E.press('claims/', { do: 'events_off', id: cid }); line('events_off', ed, A, 'back to one event at a time');
    await E.press('premium/', { do: 'tile_off', tile: A }); line('tile_off', ed, A, 'off the Sponsored page');
    await E.press('premium/', { do: 'tile_on', tile: A }); line('tile_on', ed, A, 'back on the Sponsored page');
    await E.press('premium/', { do: 'tile_off', tile: `p:nobody ${mgr}` }); eq(count(site), n, 'a listing that isn’t one: no line');
    await E.press('claims/', { do: 'premium_off', id: cid }); line('premium_off', ed, A, `Turned premium off for ${nm(a)}`);
    put(site, "INSERT INTO stripe_events (id, type, listing, what, state, why, amount, created) VALUES (?, 'checkout.session.completed', ?, 'premium', 'held', 'no-claim', 1900, ?)", ['evt_did' + t, B, now]);
    await E.press('needs/', { do: 'pay_aside', pay: 'evt_did' + t }); line('pay_aside', ed, B, 'Set aside a payment');

    // A manager's updates: the four things that can be done with one.
    const edit = () => put(site, "INSERT INTO edits (claim_id, listing, body, link, status, created) VALUES (?, ?, 'Call Marlowe on 215-555-0199', '', 'new', ?)", [cid, A, now]);
    await E.press('updates/', { do: 'edit_done', id: edit() }); eq(count(site), n, 'the box wasn’t ticked: no line');
    await E.press('updates/', { do: 'edit_done', id: edit(), sure: 1 }); line('edit_done', ed, A, `a manager’s update to ${nm(a)}`);
    await E.press('updates/', { do: 'edit_no', id: edit(), why_text: 'Zebedee said no' }); line('edit_no', ed, A, `Declined a manager’s update to ${nm(a)}`);
    const rec = { ...JSON.parse(JSON.stringify(a)), hours: 'Dismissal to 5:30 pm', cost: '$20 a day' }; delete rec.notPosted;
    github.repo.put('data/programs.json', JSON.stringify([rec], null, 2) + '\n');
    const reading = (path_, was, now_) => { const e = edit(); put(site, "INSERT INTO edit_readings (edit_id, listing, records, state, why, created) VALUES (?, ?, ?, 'confirmed', 'claim', ?)", [e, A, JSON.stringify([{ path: path_, old: was, new: now_ }]), now]); return e; };
    id = reading('hours', 'Dismissal to 5:30 pm', 'Dismissal to 6 pm');
    includes(await E.press('updates/', { do: 'rb_apply', id }), 'needs Publish'); eq(count(site), n, 'refused: no line');
    includes(await owner.press('updates/', { do: 'rb_apply', id }), 'Applied (commit'); matches(line('rb_apply', boss, A, `Applied a manager’s update to ${nm(a)}`).line, /\(commit [0-9a-f]{7}\)$/);
    includes(await owner.press('updates/', { do: 'rb_edit_apply', id: reading('hours', 'Dismissal to 6 pm', 'Dismissal to 6:15 pm'), 'f[hours]': 'Dismissal to 6:30 pm' }), 'Applied (commit'); line('rb_edit_apply', boss, A, 'then applied it');
    const was = { weekend: false, hours: 'Dismissal to 6:30 pm', pickupBy: rec.pickupBy || '', cost: '$20 a day', days: rec.days || [], 'register.url': rec.register?.url || '', 'register.nextTerm': rec.register?.nextTerm || '', 'register.dates': rec.register?.dates || [] };
    includes(await owner.press('updates/', { do: 'edit_push', id: edit(), was: JSON.stringify(was), 'f[hours]': 'Dismissal to 6 pm', 'f[pickupBy]': was.pickupBy, 'f[cost]': '$20 a day', 'f[days][]': was.days, 'f[url]': was['register.url'], 'f[next]': was['register.nextTerm'], ...Object.fromEntries(was['register.dates'].flatMap((d, i) => [[`f[dates][${i}][date]`, d.date], [`f[dates][${i}][kind]`, d.kind || 'open'], [`f[dates][${i}][label]`, d.label]])) }), 'Pushed live (commit'); line('edit_push', boss, A, `Pushed a manager’s update to ${nm(a)} live`);

    // Reviews: which program's, never whose or a word of it.
    const review = uid => { const v = 'v' + sha().slice(0, 10); put(site, "INSERT INTO reviews (id, user_id, listing, school, stars, comment, name, status, hold, created) VALUES (?, ?, ?, 'nebinger', 5, 'Zebedee and the purple octopus', 'Perpetua', 'held', 'name', ?)", [v, uid, C, now]); return v; };
    github.repo.put('data/reviews.json', '{\n  "reviews": []\n}\n');
    const rno = review(pid), rok = review(oid);
    await E.press('needs/', { do: 'review_no', review: rno }); line('review_no', ed, C, `Declined a review of ${nm(c)}`);
    includes(await E.press('needs/', { do: 'review_ok', review: rok }), 'needs Publish'); eq(count(site), n, 'refused: no line');
    const said = await owner.press('needs/', { do: 'review_ok', review: rok }); includes(said, 'Published', said); line('review_ok', boss, C, `Published a review of ${nm(c)}`);

    // Pull requests, a run's and code: approved, declined, undone. A second press on one already done writes nothing.
    github.repo.put('data/autopilot.json', JSON.stringify({ about: 'x', mode: 'on', code: 'on' }, null, 2) + '\n');
    const r1 = pull(github, { branch: `weekly-${t}-1`, title: `Weekly ${t}: one`, labels: ['needs-josh'] }), r2 = pull(github, { branch: `camps-${t}`, title: `Camps ${t}`, labels: ['needs-josh'] }), r3 = pull(github, { branch: `weekly-${t}-3`, title: `Weekly ${t}: three`, merged: 6e5 }), r4 = pull(github, { branch: `weekly-${t}-4`, title: `Weekly ${t}: four`, merged: 6e5 });
    const e1 = pull(github, { branch: `manager-event-${t}`, title: 'Program manager’s event: Zebedee’s purple octopus', labels: ['needs-josh'] }); github.repo.prFiles[e1.number] = ['data/events.json'];
    const c1 = pull(github, { branch: `fix/did-${t}`, title: `Fix: one ${t}` }), c2 = pull(github, { branch: `fix/did2-${t}`, title: `Fix: two ${t}` }), c3 = pull(github, { branch: `fix/did3-${t}`, title: `Fix: three ${t}`, merged: 6e5 }), c4 = pull(github, { branch: `fix/did4-${t}`, title: `Fix: four ${t}`, merged: 6e5 });
    github.repo.comments[c1.number] = codeOk(c1);
    await owner.press('needs/', { do: 'sync' }); eq(count(site), n, 'a look at GitHub isn’t a decision');
    await E.press('needs/', { do: 'approve', pr: r1.number, head: r1.head.sha }); eq(count(site), n, 'refused: no line');
    await owner.press('needs/', { do: 'approve', pr: r1.number, head: sha() }); eq(count(site), n, 'it moved: no line');
    includes(await owner.press('needs/', { do: 'approve', pr: r1.number, head: r1.head.sha }), 'Merged #'); line('run_ok', boss, '#' + r1.number, `#${r1.number}: Weekly ${t}: one`);
    includes(await owner.press('needs/', { do: 'approve', pr: r1.number, head: r1.head.sha }), 'already merged'); eq(count(site), n, 'already merged: no line');
    includes(await owner.press('needs/', { do: 'approve', pr: e1.number, head: e1.head.sha }), 'Merged #'); line('run_ok', boss, '#' + e1.number, 'a program manager’s event');
    await owner.press('needs/', { do: 'decline', pr: r2.number }); line('run_no', boss, '#' + r2.number, `Camps ${t}`);
    includes(await owner.press('needs/', { do: 'code_approve', pr: c1.number, head: c1.head.sha }), 'Merged #'); line('code_ok', boss, '#' + c1.number, 'Approved a code pull request', `Fix: one ${t}`);
    await owner.press('needs/', { do: 'code_decline', pr: c2.number }); line('code_no', boss, '#' + c2.number, `Fix: two ${t}`);
    includes(await owner.press('autopilot/', { do: 'undo', pr: r3.number }), 'Undone'); line('run_undo', boss, '#' + r3.number, `Undid #${r3.number}: Weekly ${t}: three`);
    await owner.press('autopilot/', { do: 'undo', pr: r3.number }); eq(count(site), n, 'already undone: no line');
    includes(await owner.press('autopilot/', { do: 'undo', pr: c3.number }), 'Undone'); line('code_undo', boss, '#' + c3.number, 'Undid a code merge');
    // An undo GitHub hasn't merged yet: one line when it is asked for, and one when a later press finishes it.
    const pulls = github.pulls; github.pulls = new Proxy(pulls, { set(o, k, v) { if (/^Undo #/.test(v?.title || '')) v.mergeable = false; o[k] = v; return true; } });
    includes(await owner.press('autopilot/', { do: 'undo', pr: r4.number }), 'hasn’t let it merge yet'); line('run_undoing', boss, '#' + r4.number, `Asked for an undo of #${r4.number}`);
    includes(await owner.press('autopilot/', { do: 'undo', pr: r4.number }), 'hasn’t let it merge yet'); eq(count(site), n, 'pressed again while it waits: no second line');
    includes(await owner.press('autopilot/', { do: 'undo', pr: c4.number }), 'hasn’t let it merge yet'); line('code_undoing', boss, '#' + c4.number, 'Asked for an undo of a code merge');
    github.pulls = pulls; for (const p of Object.values(pulls)) if (/^Undo #/.test(p.title || '')) p.mergeable = true;
    includes(await owner.press('autopilot/', { do: 'undo', pr: r4.number }), 'Undone'); line('run_undo', boss, '#' + r4.number, `Undid #${r4.number}`);

    // The switches, the autopilot's mode, and "Code merges by itself".
    github.repo.put('data/switches.json', JSON.stringify({ about: 'x', requests: ['pickup'], sponsored: true, readBack: true }, null, 2) + '\n');
    const tok = /name="t" value="([0-9a-f]{64})"/.exec((await owner.get('switches/?ask=sponsored')).html)[1];
    await owner.post('switches/', { t: tok, id: 'sponsored', to: 'off' }); line('switch_off', boss, 'sponsored', 'Turned off “The Sponsored page”');
    await owner.post('switches/', { t: tok, id: 'sponsored', to: 'off' }); eq(count(site), n, 'already off: no line');
    await owner.post('switches/', { t: tok, id: 'sponsored', to: 'on' }); line('switch_on', boss, 'sponsored', 'Turned on “The Sponsored page”');
    await owner.press('needs/', { do: 'switch', to: 'shadow' }); line('ap_mode', boss, 'autopilot', 'Set the autopilot to shadow');
    await owner.press('needs/', { do: 'switch', to: 'shadow' }); eq(count(site), n, 'already so: no line');
    await owner.press('needs/', { do: 'code_mode', to: 'off' }); line('ap_code', boss, 'code', 'Turned “Code merges by itself” off');

    // The wording: whatever name is typed, who is the account.
    github.repo.put('data/copy.json', '{}\n');
    const original = JSON.parse(/\$ORIGINAL = json_decode\(<<<'PAS_JSON'\n(.*)\n/.exec(site.read('edit/send.php'))[1]), [k0] = Object.keys(original);
    const pub = await E.send({ action: 'publish', name: 'Perpetua', edits: [{ id: k0, now: 'Zebedee wrote this sentence' }] }); ok(pub.ok, pub.message); matches(line('copy_publish', ed, pub.commit, 'Published 1 change to the site’s wording').about, /^[0-9a-f]{7}$/);
    const older = sha(); github.repo.put('data/copy.json', '{}\n', older);
    const res = await E.send({ action: 'restore', sha: older, name: 'Perpetua' }); ok(res.ok, res.message); line('copy_restore', ed, res.commit, `Put back the wording from version ${older.slice(0, 7)}`);

    // Mail for you: that it was answered, closed or passed on, never who wrote it or a word of it.
    const mail = i => put(site, "INSERT INTO mail_in (gid, thread, via, sealed, subject, state, hold, created) VALUES (?, ?, 'mail', ?, '', 'held', 'person', ?)", [`did${t}${i}`, `did${t}${i}`, sealed(site, { from: parent, name: 'Perpetua Wrenfield', subject: 'About Zebedee', text: 'purple octopus' }), now]);
    let m = mail(1); includes(await E.press('needs/', { do: 'mail_send', mail: m, text: 'Hi' }), 'needs Mail'); eq(count(site), n, 'refused: no line');
    await owner.press('needs/', { do: 'mail_send', mail: m, text: '' }); eq(count(site), n, 'an empty reply: no line');
    includes(await owner.press('needs/', { do: 'mail_send', mail: m, text: 'Hi Perpetua, Zebedee is welcome.' }), 'on its way'); line('mail_send', boss, 'm' + m, 'Sent a reply from Mail for you');
    m = mail(2); await owner.press('needs/', { do: 'mail_done', mail: m }); line('mail_done', boss, 'm' + m, 'with no reply');
    m = mail(3); await owner.press('needs/', { do: 'mail_queue', mail: m }); line('mail_queue', boss, 'm' + m, 'to the runs');

    // The queue: the kind of item and its listing, never what its sender wrote.
    const q1 = 's' + sha().slice(0, 10), q2 = 's' + sha().slice(0, 10);
    put(site, "INSERT INTO queue_items (id, kind, email, listing, what, seen, state) VALUES (?, 'program', ?, '', 'Zebedee’s club', ?, 'open')", [q1, parent, now]);
    put(site, "INSERT INTO queue_items (id, kind, email, listing, what, seen, state) VALUES (?, 'update', ?, ?, 'Zebedee’s club', ?, 'held')", [q2, parent, B, now]);
    includes(await E.press('queue/', { do: 'drop:' + q1 }), 'Taken off the queue'); line('queue_drop', ed, q1, 'a program that’s missing');
    await E.press('queue/', { do: 'drop:' + q1 }); eq(count(site), n, 'off already: no line');
    await E.press('queue/', { do: 'drop:' + q2 }); line('queue_drop', ed, B, `an update to a listing (${nm(b)})`);

    // What goes to families: a closing taken back, and the notice to people in share groups.
    const ce = put(site, "INSERT INTO closure_events (k, day, kind, schools, sentence, link, seen, made, state) VALUES (?, ?, 'closed', '*', 'Made up', 'https://example.test/', ?, ?, 'live')", ['did' + t, plus(today(), 1), now, now]);
    includes(await E.post('closures/', { csrf: csrf((await owner.get('closures/')).html), do: 'recall', e: ce }), 'needs Publish'); eq(count(site), n, 'refused: no line');
    await owner.press('closures/', { do: 'recall', e: ce }); line('closure_back', boss, String(ce), 'Took back a school closings alert');
    const had = site.sql("SELECT k, v FROM meta WHERE k LIKE 'who_notice%'"); for (const x of had) site.unmeta(x.k);
    const gid = 'did' + t; put(site, 'INSERT INTO grp (id, name, owner_id, code_mac, code_enc, created, expires) VALUES (?, ?, ?, ?, ?, ?, ?)', [gid, 'x', pid, 'did' + t, 'x', now, now + 9e6]); put(site, "INSERT INTO members (group_id, user_id, role, status, created, named) VALUES (?, ?, 'owner', 'approved', ?, 0)", [gid, pid, now]);
    includes(await owner.press('needs/', { do: 'groups_notice', sure: 1 }), 'On its way'); line('groups_notice', boss, '', 'Sent the notice to people in share groups');
    includes(await owner.press('needs/', { do: 'groups_notice', sure: 1 }), 'already sent'); eq(count(site), n, 'it only goes once: no line');
    for (const k of ['who_notice_at', 'who_notice_upto']) site.unmeta(k); for (const x of had) put(site, 'INSERT OR REPLACE INTO meta (k, v) VALUES (?, ?)', [x.k, x.v]);
    put(site, 'DELETE FROM grp WHERE id = ?', [gid]);

    // The download that has managers' addresses in it, and not the one that hasn't.
    await E.get('listings/?download=1&claimed=yes'); line('listings_file', ed, '', 'with their managers’ names and addresses');
    await owner.press('people/', { do: 'preset', email: ed, preset: 'marketing' }); line('person_change', boss, ed, 'to Marketing');
    await E.get('listings/?download=1'); eq(count(site), n, 'no address in it: no line');
    includes(await owner.press('people/', { do: 'remove', email: ed }), 'is off the team'); line('person_remove', boss, ed, 'Took Edda off the team');
    // The old way of changing who is on the team, which still works for an owner.
    const old = `did-old-${t}@example.test`;
    ok((await owner.send({ action: 'editor_add', email: old, name: 'Olga' })).ok); line('person_add', boss, old, 'Added Olga to the team as Editor');
    ok((await owner.send({ action: 'editor_add', email: old, name: 'Olga' })).ok); eq(count(site), n, 'there already: no line');
    ok((await owner.send({ action: 'editor_drop', email: old })).ok); line('person_remove', boss, old, 'Took Olga off the team');

    // Every word on the list was written here, so a new one can't be added without a test of it.
    const seen = new Set(site.sql(`SELECT DISTINCT what FROM edit_actions WHERE id > ${started ? site.sql(`SELECT MAX(id) AS x FROM (SELECT id FROM edit_actions ORDER BY id LIMIT ${started})`)[0].x : 0}`).map(r => r.what));
    deepEq(DID.map(d => d.what).filter(w => !seen.has(w)), [], 'words nothing here wrote');
  } finally {
    back();
    const mine = `(SELECT id FROM claims WHERE user_id IN (${mid}, ${oid}))`;
    put(site, `DELETE FROM edit_readings WHERE edit_id IN (SELECT id FROM edits WHERE claim_id IN ${mine})`); for (const x of ['edits', 'photos', 'extras', 'events', 'event_sources']) put(site, `DELETE FROM ${x} WHERE claim_id IN ${mine}`);
    put(site, `DELETE FROM claims WHERE user_id IN (${mid}, ${oid})`); put(site, 'DELETE FROM premium WHERE listing IN (?, ?)', [A, B]); put(site, 'DELETE FROM reviews WHERE listing = ?', [C]);
    put(site, 'DELETE FROM stripe_events WHERE id = ?', ['evt_did' + t]); put(site, 'DELETE FROM closure_events WHERE k = ?', ['did' + t]); put(site, 'DELETE FROM queue_items WHERE email = ?', [parent]);
    put(site, 'DELETE FROM mail_out WHERE mail_id IN (SELECT id FROM mail_in WHERE gid LIKE ?)', [`did${t}%`]); put(site, 'DELETE FROM mail_in WHERE gid LIKE ?', [`did${t}%`]);
    site.dropEditors('did-'); reset(site);
  }
});

test('the page: newest first with who, by day, each line opening what it is about; filtered by person, by kind and by listing, together and alone; a hundred to a page; a value that isn’t one ignored', async ({ site }) => {
  const owner = pages(site, site.adminCookie()), t = Date.now().toString(36), now = Math.floor(Date.now() / 1000), me = `did-two-${t}@example.test`;
  const add = (at, who, what, about, line) => put(site, 'INSERT INTO edit_actions (at, who, what, about, line) VALUES (?, ?, ?, ?, ?)', [at, who, what, about, line]);
  const rows = h => [...h.matchAll(/<li class="did-row" data-did="(\w+)">([\s\S]*?)<\/li>/g)].map(m => ({ what: m[1], html: m[2], text: words(m[2]).trim() }));
  const key = email => crypto.createHash('sha256').update(email).digest('hex').slice(0, 12);
  const p = programs().find(x => !x.scope), P = 'p:' + p.id;
  await owner.press('people/', { do: 'add', email: me, name: 'Tove', preset: 'editor' });
  try {
    add(now - 5, me, 'claim_ok', P, `Approved the claim on ${p.name}`); add(now - 4, me, 'premium_on', P, `Made ${p.name} premium`); add(now - 3, me, 'run_ok', '#123', 'Approved a run’s pull request, #123: Weekly');
    add(now - 2, me, 'claim_no', 'p:gone-from-the-site', 'Declined a claim on Somewhere <b>gone</b>'); add(now - 1, me, 'switch_on', 'events', 'Turned on “Events from listings”');
    let g = await owner.get('actions/'); eq(g.status, 200); includes(g.html, '<h1>Who did what</h1>'); includes(g.html, 'content="noindex"'); includes(g.html, 'aria-current="page"><span class="adm-name">Who did what</span>');
    const top = rows(g.html).slice(0, 5);
    deepEq(top.map(r => r.what), ['switch_on', 'claim_no', 'run_ok', 'premium_on', 'claim_ok'], 'newest first');
    ok(top.every(r => r.text.includes('Tove') && r.text.includes(me)), 'who, by the name on People, with the address');
    matches(top[0].text, /^\d{1,2}:\d\d [ap]m Tove /); includes(g.html, `<h3 class="did-day">${new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date((now - 1) * 1000))}</h3>`);
    // Where each leads; nowhere for a listing off the site; markup in a line is only text.
    includes(top[0].html, 'href="../switches/#sw-events"'); excludes(top[1].html, '<a '); includes(top[1].html, '&lt;b&gt;gone&lt;/b&gt;'); includes(top[2].html, `href="https://github.com/${REPO}/pull/123" target="_blank" rel="noopener"`);
    includes(top[3].html, `href="../listings/?l=${encodeURIComponent(P)}#premium"`); includes(top[4].html, `href="../listings/?l=${encodeURIComponent(P)}#claim"`);
    const added = rows(g.html).find(r => r.what === 'person_add' && r.text.includes(me) && r.text.includes('Added Tove')); includes(added.html, `href="../people/#p-${crypto.createHash('sha256').update(me).digest('hex').slice(0, 10)}"`); includes((await owner.get('people/')).html, `id="p-${crypto.createHash('sha256').update(me).digest('hex').slice(0, 10)}"`);
    // The filters. An address is never in the page's own address.
    includes(g.html, `<option value="${key(me)}">Tove</option>`);
    g = await owner.get('actions/?who=' + key(me)); deepEq(rows(g.html).map(r => r.what), ['switch_on', 'claim_no', 'run_ok', 'premium_on', 'claim_ok']); includes(words(g.html), '5 lines by Tove');
    g = await owner.get(`actions/?who=${key(me)}&kind=claims`); deepEq(rows(g.html).map(r => r.what), ['claim_no', 'claim_ok']); includes(g.html, '<option value="claims" selected>'); includes(words(g.html), '2 lines by Tove, under Claims');
    g = await owner.get(`actions/?l=${encodeURIComponent(P)}&who=${key(me)}`); deepEq(rows(g.html).map(r => r.what), ['premium_on', 'claim_ok']); includes(g.html, `name="l" value="${P}"`); includes(g.html, '>Show everything</a>');
    ok(rows((await owner.get('actions/?kind=claims')).html).every(r => /^claim_/.test(r.what)), 'one kind, whoever');
    const all = +/<h2 id="did">([\d,]+) lines?<\/h2>/.exec((await owner.get('actions/')).html)[1].replace(',', '');
    for (const q of ['who=nobody', 'kind=nothing', 'l=p:nope', 'who[]=x', 'page=0', 'kind=<script>']) { const h = (await owner.get('actions/?' + q)).html; includes(h, `<h2 id="did">${all.toLocaleString('en-US')} lines</h2>`, q); excludes(h, '<script>alert'); }
    g = await owner.get(`actions/?who=${key(me)}&kind=mail`); eq(rows(g.html).length, 0); includes(g.html, 'Nothing matches.');
    // A hundred to a page.
    execFileSync('php', ['-r', '$d = new PDO("sqlite:" . $argv[1]); $d->exec("PRAGMA busy_timeout=4000"); $d->beginTransaction(); $s = $d->prepare("INSERT INTO edit_actions (at, who, what, about, line) VALUES (?, ?, ?, ?, ?)"); for ($i = 1; $i <= 205; $i++) $s->execute(array(time(), $argv[2], "review_no", "", "Line number " . $i . ".")); $d->commit();', '--', path.join(site.dataDir, 'groups.sqlite'), me]);
    g = await owner.get(`actions/?who=${key(me)}&kind=reviews`); let r = rows(g.html); eq(r.length, 100); includes(r[0].text, 'Line number 205.'); includes(g.html, '1 to 100 of 205, newest first.'); includes(g.html, `href="./?who=${key(me)}&amp;kind=reviews&amp;page=2#did" rel="next">Older</a>`);
    r = rows((await owner.get(`actions/?who=${key(me)}&kind=reviews&page=3`)).html); eq(r.length, 5); includes(r[4].text, 'Line number 1.');
    eq(rows((await owner.get(`actions/?who=${key(me)}&kind=reviews&page=99`)).html).length, 5, 'past the end is the last page');
    // Two years, and then it isn't shown.
    add(now - 731 * 86400, me, 'mail_done', 'm1', 'Too old to show'); add(now - 729 * 86400, me, 'mail_send', 'm2', 'Nearly two years old');
    g = await owner.get('actions/?kind=mail&who=' + key(me)); includes(g.html, 'Nearly two years old'); excludes(g.html, 'Too old to show');
    // Off the team: their lines stay, by the name on their account, or their address.
    await owner.press('people/', { do: 'remove', email: me });
    g = await owner.get(`actions/?who=${key(me)}&kind=claims`); eq(rows(g.html).length, 2); includes(rows(g.html)[0].html, `<b>${me}</b>`);
  } finally { put(site, 'DELETE FROM edit_actions WHERE who = ?', [me]); site.dropEditors('did-'); reset(site); }
});

test('who opens it: an owner; not Marketing, Creative or Editor, on the server, whatever their browser asks for, and no door to it on theirs; a stranger signs in first', async ({ site }) => {
  const owner = pages(site, site.adminCookie()), t = Date.now().toString(36);
  try {
    for (const preset of ['marketing', 'creative', 'editor']) {
      const email = `did-${preset}-${t}@example.test`; await owner.press('people/', { do: 'add', email, name: 'Pim', preset });
      const P = pages(site, 'pas_s=' + site.seed(email, 'Pim').sid);
      for (const q of ['', '?kind=people', '?page=2']) { const g = await P.get('actions/' + q); eq(g.status, 303, preset); eq(g.to, '../home/'); excludes(g.html, 'did-row'); }
      const h = (await P.get('home/')).html; excludes(h, 'Who did what'); excludes(h, 'actions/');
    }
    const parent = pages(site, 'pas_s=' + site.seed(someone('didnone'), 'Pat').sid); eq((await parent.get('actions/')).to, '../');
    eq((await pages(site, 'x=1').get('actions/')).to, '../');
    const h = (await owner.get('home/')).html; matches(h, /<a class="panel ah-page" href="\.\.\/actions\/">\s*<h3>Who did what<\/h3>/);
  } finally { site.dropEditors('did-'); reset(site); }
});

test('a listing’s page has its own last lines for someone with Decide, and none for Marketing; What the autopilot merged says who approved the ones a person approved', async ({ site, github }) => {
  withKey(site); const back = keep(site, github);
  const owner = pages(site, site.adminCookie()), t = Date.now().toString(36), now = Math.floor(Date.now() / 1000), dec = `did-dec-${t}@example.test`, mkt = `did-mkt-${t}@example.test`;
  const [p, q] = spare(site, 2), P = 'p:' + p.id;
  const add = (who, what, about, line) => put(site, 'INSERT INTO edit_actions (at, who, what, about, line) VALUES (?, ?, ?, ?, ?)', [now, who, what, about, line]);
  const part = h => (/<section id="did">[\s\S]*?<\/section>/.exec(h) || [''])[0];
  try {
    await owner.press('people/', { do: 'add', email: dec, name: 'Ditte', preset: 'editor' }); await owner.press('people/', { do: 'add', email: mkt, name: 'Mika', preset: 'marketing' });
    const D = pages(site, 'pas_s=' + site.seed(dec, 'Ditte').sid), M = pages(site, 'pas_s=' + site.seed(mkt, 'Mika').sid), url = 'listings/?l=' + encodeURIComponent(P);
    put(site, 'DELETE FROM edit_actions WHERE about = ?', [P]); includes(part((await D.get(url)).html), 'Nothing yet, or nothing since this began to be kept.');
    for (let i = 1; i <= 12; i++) add(dec, 'premium_on', P, `Made line ${i}`); add(dec, 'premium_on', 'p:' + q.id, 'About another listing');
    let s = part((await D.get(url)).html); includes(s, 'What the team did (the last 10 of 12)'); eq((s.match(/<li>/g) || []).length, 10); ok(s.indexOf('Made line 12') < s.indexOf('Made line 11')); excludes(s, 'Made line 2.'); excludes(s, 'About another listing'); includes(s, '<b>Ditte</b>'); excludes(s, dec, 'the name, not the address'); excludes(s, '../actions/', 'no door they can’t open');
    includes(part((await owner.get(url)).html), `href="../actions/?l=${encodeURIComponent(P)}"`);
    const m = (await M.get(url)).html; eq(m.includes('id="claim"'), true); eq(part(m), ''); excludes(m, 'Made line'); excludes(m, 'Ditte');
    // What the autopilot merged.
    github.repo.put('data/autopilot.json', JSON.stringify({ about: 'x', mode: 'on', code: 'on' }, null, 2) + '\n');
    const mine = pull(github, { branch: `weekly-${t}-a`, title: `Approved here ${t}`, labels: ['needs-josh'] }), hand = pull(github, { branch: `weekly-${t}-b`, title: `Merged on GitHub ${t}`, merged: 6e5, byHand: true }), bot = pull(github, { branch: `weekly-${t}-c`, title: `By the autopilot ${t}`, merged: 6e5 });
    await owner.press('needs/', { do: 'sync' }); includes(await owner.press('needs/', { do: 'approve', pr: mine.number, head: mine.head.sha }), 'Merged #'); await owner.press('autopilot/', { do: 'sync' });
    const log = (await D.get('autopilot/')).html, item = x => { const a = log.indexOf(`id="pr-${x.number}"`); ok(a > 0, x.title); return words(log.slice(a, log.indexOf('on GitHub', a))); };
    matches(item(mine), /by hand, approved on Needs you by Admin/); excludes(item(hand), 'approved'); excludes(item(bot), 'approved');
  } finally { put(site, "DELETE FROM edit_actions WHERE who IN (?, ?)", [dec, mkt]); back(); site.dropEditors('did-'); reset(site); }
});

test('the list of things in the code: every word a page writes is on it and every word on it is written, each kind has a name, a sentence takes nothing typed, an address never gets into one, and a line that can’t be kept stops nothing', async ({ site }) => {
  ok(DID.length > 40, `${DID.length} read from actions.php`); eq(new Set(DID.map(d => d.what)).size, DID.length);
  const kinds = [...SRC.slice(SRC.indexOf('const DID_KINDS'), SRC.indexOf('const DID =')).matchAll(/'(\w+)' => '/g)].map(m => m[1]);
  deepEq([...new Set(DID.map(d => d.kind))].sort(), [...kinds].sort(), 'each kind has a name, and each name a use');
  // The words the pages pass, read from the source: a plain word, or one of the buttons' own ("$do").
  const dir = path.join(ROOT, 'src/server'), files = [...fs.readdirSync(dir).filter(f => f !== 'actions.php').map(f => path.join(dir, f)), path.join(ROOT, 'build.mjs')].map(f => fs.readFileSync(f, 'utf8')).join('\n');
  const passed = [...files.matchAll(/edit_did(?:_pr)?\('(\w+)'(?! \.)/g)].map(m => m[1]);
  for (const w of passed) ok(DID.some(d => d.what === w), `${w} is on the list`);
  // Only these words go into a sentence, and the pages fill them from the site's own names.
  for (const d of DID) for (const [, w] of d.say.matchAll(/\{(\w+)\}/g)) ok(['name', 'thing', 'n', 'commit'].includes(w), `${d.what}: {${w}}`);
  const php = code => execFileSync('php', ['-r', `function edit_account() { return array('email' => 'dana@example.test', 'name' => 'Dana'); } eval(file_get_contents($argv[1])); ${code}`, '--', path.join(ROOT, 'src/server/actions.php')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  eq(php(`echo did_line('claim_ok', array('name' => "A  club\\n for pat.lee@example.test, and more"));`), 'Approved the claim on A club for (an address), and more');
  eq(php(`echo mb_strlen(did_line('claim_ok', array('name' => str_repeat('é', 900))));`), String('Approved the claim on '.length + 140));
  // On its own connection: kept though the page still holds a half-read query from before somebody else's write. With no
  // database yet, or one that can't be written, no line and no error.
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-did-')), data = path.join(base, 'phillyafterschool-data'), at = `$_SERVER['DOCUMENT_ROOT'] = '${base}/public';`;
  try {
    eq(php(`${at} echo json_encode(edit_did('mail_done', 'm1'));`), 'false', 'no database yet');
    fs.mkdirSync(data);
    eq(php(`${at} $o = function () { $d = new PDO('sqlite:${data}/groups.sqlite'); $d->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION); $d->exec('PRAGMA busy_timeout=200'); return $d; }; $page = $o(); $page->exec('PRAGMA journal_mode=WAL'); $page->exec('CREATE TABLE x (y)'); $page->exec('INSERT INTO x VALUES (1), (2), (3)');
      $st = $page->prepare('SELECT y FROM x'); $st->execute(); $st->fetch(); $o()->exec('INSERT INTO x VALUES (4)'); $stuck = false; try { $page->exec('INSERT INTO x VALUES (5)'); } catch (Exception $e) { $stuck = true; }
      echo json_encode(array($stuck, edit_did('nothing', ''), edit_did('mail_done', 'm1'), (int) $o()->query('SELECT COUNT(*) FROM edit_actions')->fetchColumn()));`), '[true,false,true,1]');
    eq(php(`${at} $w = new PDO('sqlite:${data}/groups.sqlite'); $w->exec('BEGIN IMMEDIATE'); $t = microtime(true); $r = edit_did('mail_done', 'm2'); echo json_encode(array($r, microtime(true) - $t > 2.5, microtime(true) - $t < 6));`), '[false,true,true]', 'the database held by someone else: it waits three seconds, then lets the page go on');
  } finally { fs.rmSync(base, { recursive: true, force: true }); }
  // Cleared after two years by the API, which has to know the same number.
  includes(site.read('groups/api.php'), "DELETE FROM edit_actions WHERE at < ?', array($t - 730 * 86400)"); includes(SRC, 'const DID_DAYS = 730;');
});
