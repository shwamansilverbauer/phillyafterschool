// A manager's written update, read into its listing's fields and read back to them (step M1). The queue run's reading
// arrives in readings/ in the stand-in ops repository; the site checks it, emails the manager with two links that work
// once and for 7 days, and on "That's right" from a claim at the program's own domain publishes it through a
// manager-edit- pull request the gate confirms (told_check), for a program or a camp. From any other claim, after 3 days
// with no answer, or with anything flagged, it waits for the owner on Updates to approve and Needs you, with Apply (a
// commit to main), Edit then apply, Decline and "I changed it myself". Uses the hidden test listing (claimed with an
// address at its claimDomain) and one camp, with the stand-in GitHub, so no real program or repository is touched.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { test, ok, eq, includes, excludes, matches, ROOT } from '../lib/harness.mjs';

const FREE = 'p:test-listing-free';   // claimDomain joshsilverbauer.com
const CAMP_ID = 'mister-johns-music-camp', CAMP = 'c:' + CAMP_ID;   // website misterjohnsmusic.com
const fakeKey = () => ['github', 'pat', 'r'.repeat(48)].join('_');   // key-shaped, made here
const withKey = site => fs.writeFileSync(path.join(site.dir, 'phillyafterschool-github.key'), fakeKey() + '\n');
const noKey = site => { for (const f of ['phillyafterschool-github.key', 'phillyafterschool-github-check.json', 'phillyafterschool-claims-write.json']) fs.rmSync(path.join(site.dir, f), { force: true }); };
const listing = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'data/test-listings.json'), 'utf8')).find(p => 'p:' + p.id === FREE);
const TERM = 'Winter 2027: January 3 to March 14.';
const SPRING = 'Winter 2027: January 3 to March 14. Spring 2027: March 21 to June 6, with no class Easter Sunday (March 28) or Mother’s Day (May 9).';
// The test listing as main holds it: Sunday classes with one term, beside another program left alone.
const record = () => ({ ...listing(), weekend: { summary: 'Sunday sewing for kids', days: ['sun'], times: { sun: '10 am to 4 pm' }, term: TERM, cost: '$600 a term.', url: 'https://phillyafterschool.org/', sources: [{ label: 'Test', url: 'https://phillyafterschool.org/' }] },
  register: { how: 'online', url: 'https://joshsilverbauer.com/sign-up', dates: [{ date: '2099-01-02', label: 'Winter sign-ups open', kind: 'open', posted: '2026-12-01' }] } });
const seedMain = github => github.repo.put('data/programs.json', JSON.stringify([{ id: 'someone-else', name: 'Someone Else', hours: 'x', cost: 'y', what: 'z' }, record()], null, 2) + '\n');
const branchProgs = (github, ref) => JSON.parse(github.repo.read('data/programs.json', ref));
const UPDATE = 'Dates: Our spring session runs March 21 to June 6, closed Easter Sunday and Mother’s Day. Call Robin at 215-555-0100.\nCost: $600, the same.';
const run = async (api, extra = {}) => (await api().okay('POST', 'push_run', { queue_force: true, ...extra })).queue;
const held = [];
async function letGo(site) { while (held.length) await held.pop().okay('POST', 'claim_drop', { listing: FREE }).catch(() => {}); noKey(site); }
// A manager's update on the free test listing, seen by the queue, and the queue run's answer: "held" with a reading.
async function readUpdate(api, site, github, manager, records, { outcome = { outcome: 'held' }, extra = {} } = {}) {
  await manager.okay('POST', 'edit_add', { listing: FREE, body: UPDATE });
  const id = +site.sql(`SELECT id FROM edits WHERE listing = '${FREE}' AND status = 'new' ORDER BY id DESC LIMIT 1`)[0].id;
  await run(api);
  const tag = `queue-${Date.now().toString(36)}-${id}`;
  github.ops.put(`outcomes/${tag}.json`, JSON.stringify({ run: tag, items: [{ item: 'e' + id, listing: FREE, ...outcome }] }));
  github.ops.put(`readings/${tag}.json`, JSON.stringify({ run: tag, items: [{ item: 'e' + id, listing: FREE, records }] }));
  const q = await run(api, extra);
  return { id, q };
}
const termRecord = () => [{ path: 'weekend.term', old: TERM, new: SPRING }];
const linkOf = (m, a) => decodeURIComponent(new RegExp(`\\?rb=([^&\\s]+)&a=${a}`).exec(m.TextBody)[1]);
function page(site, where, cookie = site.adminCookie()) {
  const get = async () => { const r = await fetch(`${site.base}/edit/${where}/`, { headers: { Cookie: cookie }, redirect: 'manual' }); return { status: r.status, html: await r.text() }; };
  const post = async body => { const r = await fetch(`${site.base}/edit/updates/`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(body).toString(), redirect: 'manual' }); return { status: r.status, said: decodeURIComponent((r.headers.get('location') || '').replace(/^.*?said=/, '')), to: r.headers.get('location') || '' }; };
  const csrf = h => /name="csrf" value="([0-9a-f]{64})"/.exec(h)[1];
  return { get, post, csrf };
}

test('read back: a written update read into fields reaches the manager by email; “That’s right” from the program’s own domain opens a manager-edit- pull request the gate confirms, with nobody’s name in it, and “Your update is live” follows the merge', async ({ api, site, github, mail }) => {
  const t = Date.now().toString(36);
  withKey(site); seedMain(github);
  try {
    const manager = api().as(`rb${t}@joshsilverbauer.com`, 'Robin', 'Vale');
    eq((await manager.okay('POST', 'claim_add', { listing: FREE })).status, 'ok'); held.push(manager);
    // Before the run reads it: waiting for the queue run, in the manager's words too.
    await manager.okay('POST', 'edit_add', { listing: FREE, body: 'Cost: $600.' });
    const first = (await manager.okay('GET', 'claims')).claims.find(c => c.listing === FREE);
    matches(first.edits[0].state, /^Waiting to be read \(next (today|tomorrow) at 2:35 pm\)$/);
    const u0 = await page(site, 'updates').get();
    matches(u0.html, /Waiting for the queue run \(next (today|tomorrow) at 2:35 pm\)/);
    mail.clear();
    const { id, q } = await readUpdate(api, site, github, manager, termRecord());
    eq(q.readings.readings, 1, 'the reading was kept');
    const r = site.sql(`SELECT state, why, sum, mailed FROM edit_readings WHERE edit_id = ${id}`)[0];
    eq(r.state, 'waiting'); eq(r.why, ''); ok(+r.mailed > 0); matches(r.sum, /^[0-9a-f]{64}$/);
    // The email: each field before and after, and two links that only open the managers page.
    const m = await mail.waitFor(manager.email, /Check how we read your update to Test Listing \(Free\)/);
    includes(m.TextBody, 'Weekend term: it says “Winter 2027: January 3 to March 14.” now, and would say “' + SPRING + '”.');
    includes(m.TextBody, 'goes on your listing within the hour');
    includes(m.TextBody, 'Each button works once, for 7 days'); includes(m.TextBody, 'after 3 days');
    const yes = linkOf(m, 'yes');
    eq(linkOf(m, 'no'), yes, 'one token, two answers');
    // Its own listing's tools say so, with the same two buttons; Updates to approve says it waits for the manager.
    const mine = (await manager.okay('GET', 'claims')).claims.find(c => c.listing === FREE);
    eq(mine.readings.length, 1); eq(mine.readings[0].id, id); eq(mine.readings[0].rows[0][0], 'Weekend term');
    matches(mine.edits.find(e => e.id === id).state, /^Read: check it and confirm \(since /);
    let u = await page(site, 'updates').get();
    matches(u.html, /Read, waiting for the manager to confirm \(since [A-Z][a-z]{2} \d+\)/);
    // Opening the link shows the reading and changes nothing.
    const view = await api().okay('GET', 'readback_view', 't=' + encodeURIComponent(yes));
    eq(view.reading.rows[0][2], SPRING); eq(view.said, '');
    eq(site.sql(`SELECT state FROM edit_readings WHERE edit_id = ${id}`)[0].state, 'waiting');
    await api().fails('GET', 'readback_view', 't=' + encodeURIComponent(yes.replace(/.$/, c => c === 'a' ? 'b' : 'a')), 'link');
    // "That's right": a pull request on a branch of its own, the change and a told entry in the manager's own lines.
    const a = await api().okay('POST', 'readback_answer', { t: yes, a: 'yes' });
    ok(a.confirmed); includes(a.said, 'within the hour');
    const e = site.sql(`SELECT status, pr FROM edits WHERE id = ${id}`)[0];
    eq(e.status, 'pr'); ok(+e.pr > 0);
    const branch = github.pulls[e.pr].head.ref;
    ok(branch.startsWith(`manager-edit-test-listing-free-${id}`), branch);
    const p = branchProgs(github, branch).find(x => x.id === 'test-listing-free');
    eq(p.weekend.term, SPRING); eq(p.weekend.cost, '$600 a term.', 'what the update didn’t change stays');
    const told = p.told.at(-1);
    eq(told.by, 'program manager'); eq(told.how, 'from its update, confirmed'); eq(told.fields.join(','), 'weekend.term');
    eq(told.says, 'Weekend term: ' + SPRING.replace(/\.$/, '') + '.', 'what the manager confirmed, in the site’s words'); excludes(told.says, '555-0100');
    eq(github.repo.read('data/programs.json', branch), JSON.stringify(branchProgs(github, branch), null, 2) + '\n', 'the repository’s own layout');
    // The evidence and the gate's sum: the one the site holds for what the manager confirmed.
    const ev = JSON.parse(github.repo.read(`evidence/${branch}.json`, branch)).items[0];
    eq(ev.kind, 'told'); eq(ev.edit, id);
    const g = await import('../../scripts/gate.mjs');
    const sum = crypto.createHash('sha256').update(g.toldLines(id, FREE, ev.fields)).digest('hex');
    eq(sum, r.sum, 'the gate words the values as the site did');
    let c = await api().okay('GET', 'told_check', `id=${id}&listing=${encodeURIComponent(FREE)}&sum=${sum}`);
    ok(c.known && c.match && c.verified, 'told_check says yes for those values');
    c = await api().okay('GET', 'told_check', `id=${id}&listing=${encodeURIComponent(FREE)}&sum=${'1'.repeat(64)}`);
    ok(c.known && !c.match, 'and no for any others');
    // No one's name or address in the branch, the evidence or the pull request.
    const pr = github.pulls[e.pr];
    for (const text of [pr.title, pr.body, github.repo.read('data/programs.json', branch), github.repo.read(`evidence/${branch}.json`, branch)]) { excludes(text, manager.email); excludes(text, 'Robin'); excludes(text, 'Vale'); }
    // Each link works once: the same token again, either answer, changes nothing.
    includes((await api().okay('POST', 'readback_answer', { t: yes, a: 'no' })).said, 'checking this update now');
    includes((await api().okay('GET', 'readback_view', 't=' + encodeURIComponent(yes))).said, 'answered already');
    u = await page(site, 'updates').get();
    includes(u.html, `Confirmed, publishing at the next hourly merge (#${e.pr})`);
    // Merged, and the publish has had its time: live, and the manager hears once.
    github.pulls[e.pr] = { ...pr, state: 'closed', merged: true, merged_at: new Date(Date.now() - 3600e3).toISOString() };
    mail.clear();
    await run(api);
    eq(site.sql(`SELECT state FROM edit_readings WHERE edit_id = ${id}`)[0].state, 'live');
    const live = await mail.waitFor(manager.email, /Your update is live/);
    includes(live.TextBody, 'marked as coming from the program manager');
    matches((await manager.okay('GET', 'claims')).claims.find(x => x.listing === FREE).edits.find(x => x.id === id).state, /^Live since /);
  } finally { await letGo(site); }
});

test('read back: from a claim not at the program’s own domain, “That’s right” waits for the owner; Updates to approve and Needs you show it with its reading, and Apply writes it to main in one commit, telling the manager only once it has published', async ({ api, site, github, mail }) => {
  const t = Date.now().toString(36);
  withKey(site); seedMain(github);
  const admin = site.adminCookie();
  try {
    // A listing given by hand: not a claim at the program's own domain.
    const email = `rbhand${t}@example.test`;
    const manager = api().as(email, 'Dana', 'Reyes');
    const cl = page(site, 'claims', admin);
    const tok = cl.csrf((await cl.get()).html);
    await fetch(`${site.base}/edit/claims/`, { method: 'POST', headers: { Cookie: admin, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf: tok, do: 'claim_grant', email, listing: FREE }).toString(), redirect: 'manual' });
    held.push(manager);
    mail.clear();
    const { id } = await readUpdate(api, site, github, manager, termRecord());
    const m = await mail.waitFor(email, /Check how we read your update/);
    includes(m.TextBody, 'a person puts it on your listing');
    const a = await manager.okay('POST', 'readback_answer', { id, a: 'yes' });
    includes(a.said, 'A person checks it next');
    const r = site.sql(`SELECT state, why FROM edit_readings WHERE edit_id = ${id}`)[0];
    eq(r.state, 'confirmed'); eq(r.why, 'claim');
    eq(site.sql(`SELECT COUNT(*) AS n FROM edits WHERE id = ${id} AND status = 'new'`)[0].n, 1, 'no pull request');
    const note = await mail.waitFor(site.admins[0], /A manager’s update waits for you/);
    includes(note.TextBody, 'confirmed, but the claim isn’t at the program’s own domain'); includes(note.TextBody, 'Weekend term');
    matches((await manager.okay('GET', 'claims')).claims.find(c => c.listing === FREE).edits.find(x => x.id === id).state, /^Confirmed: a person checks it next$/);
    // Updates to approve: the state, the manager's lines beside the reading, Apply and Edit then apply.
    const up = page(site, 'updates', admin);
    let u = await up.get();
    includes(u.html, 'Waiting for you: confirmed, but the claim isn’t at the program’s own domain');
    includes(u.html, 'In their words:'); includes(u.html, 'Our spring session runs March 21');
    includes(u.html, '<dt>Weekend term</dt>'); includes(u.html, 'value="rb_apply"'); includes(u.html, 'Edit then apply');
    excludes(u.html, `data-push="${id}"`, 'not Push it live: it has a reading');
    // Needs you: the same, with Apply.
    const n = await page(site, 'needs', admin).get();
    includes(n.html, 'Managers’ updates waiting for you'); includes(n.html, `id="upd-${id}"`); includes(n.html, 'value="rb_apply"');
    // Apply: one commit to main with a told entry; nothing emailed yet.
    mail.clear();
    const before = github.repo.commits.length;
    const ap = await up.post({ csrf: up.csrf(u.html), id: String(id), do: 'rb_apply' });
    includes(ap.said, 'Applied (commit'); includes(ap.said, 'Weekend term'); includes(ap.said, 'emailed once it’s live');
    eq(github.repo.commits.length, before + 1); eq(github.repo.commits.at(-1).branch, 'main');
    const p = branchProgs(github, 'main').find(x => x.id === 'test-listing-free');
    eq(p.weekend.term, SPRING); eq(p.told.at(-1).how, 'from its update, applied on Updates to approve');
    eq(JSON.stringify(p.register.dates[0]), JSON.stringify(record().register.dates[0]), 'a date already there keeps its own entry');
    excludes(JSON.stringify(p), email); excludes(github.repo.commits.at(-1).message, 'Dana');
    const rr = site.sql(`SELECT state, who FROM edit_readings WHERE edit_id = ${id}`)[0];
    eq(rr.state, 'applied'); eq(rr.who, site.admins[0]);
    eq(site.sql(`SELECT status FROM edits WHERE id = ${id}`)[0].status, 'done');
    await run(api);
    eq(mail.to(email).filter(x => /live|published/.test(x.Subject)).length, 0, 'nobody is told it’s live before it is');
    u = await up.get();
    includes(u.html, 'Applied, publishing now');
    // Once it has had time to publish, the hourly job tells the manager.
    site.readbackAge(id, 1);
    await run(api);
    await mail.waitFor(email, /Your update is live/);
    includes((await up.get()).html, 'Handled in the last 90 days');
  } finally { await letGo(site); }
});

test('read back: “Not quite” closes the reading with nothing changed and gives the manager’s own lines back for the form; a reading nobody confirms goes to the owner after 3 days; a link runs out after 7', async ({ api, site, github, mail }) => {
  const t = Date.now().toString(36);
  withKey(site); seedMain(github);
  try {
    const manager = api().as(`rbno${t}@joshsilverbauer.com`, 'Sam', 'Reed');
    await manager.okay('POST', 'claim_add', { listing: FREE }); held.push(manager);
    mail.clear();
    const one = await readUpdate(api, site, github, manager, termRecord());
    const tok = linkOf(await mail.waitFor(manager.email, /Check how we read/), 'no');
    // A week and a minute later the link has run out.
    const later = Math.floor(Date.now() / 1000) + 7 * 86400 + 60;
    await api().fails('GET', 'readback_view', `t=${encodeURIComponent(tok)}&test_now=${later}`, 'link');
    await api().fails('POST', 'readback_answer', { t: tok, a: 'no', test_now: later }, 'link');
    const before = github.repo.commits.length, branches = github.repo.branches.size;
    const no = await api().okay('POST', 'readback_answer', { t: tok, a: 'no' });
    ok(no.fixed); eq(no.listing, FREE); includes(no.body, 'spring session'); includes(no.said, 'Nothing has changed');
    eq(site.sql(`SELECT state FROM edit_readings WHERE edit_id = ${one.id}`)[0].state, 'fixed');
    eq(site.sql(`SELECT status FROM edits WHERE id = ${one.id}`)[0].status, 'fixed');
    eq(github.repo.commits.length, before, 'nothing written');
    eq(github.repo.branches.size, branches, 'no branch');
    matches((await manager.okay('GET', 'claims')).claims.find(c => c.listing === FREE).edits.find(x => x.id === one.id).state, /Not quite/);
    // A second update nobody answers: after 3 days it goes to the owner.
    mail.clear();
    const two = await readUpdate(api, site, github, manager, termRecord());
    await mail.waitFor(manager.email, /Check how we read/);
    site.readbackAge(two.id, 2.5);
    await run(api);
    eq(site.sql(`SELECT why FROM edit_readings WHERE edit_id = ${two.id}`)[0].why, '', 'not yet');
    site.readbackAge(two.id, 3.1);
    await run(api);
    eq(site.sql(`SELECT why FROM edit_readings WHERE edit_id = ${two.id}`)[0].why, 'late');
    await mail.waitFor(site.admins[0], /A manager’s update waits for you/);
    includes((await page(site, 'updates').get()).html, 'Waiting for you: the manager didn’t confirm it in 3 days');
    eq((await manager.okay('GET', 'claims')).claims.find(c => c.listing === FREE).readings.length, 0, 'its buttons are gone from the tools');
    // A link that came before then is spent too.
    const tok2 = linkOf(mail.to(manager.email).find(x => /Check how we read/.test(x.Subject)), 'yes');
    includes((await api().okay('POST', 'readback_answer', { t: tok2, a: 'yes' })).said, 'A person is checking this update now');
  } finally { await letGo(site); }
});

test('read back: what the run couldn’t place, a website change, and a value the site’s checks catch go to the owner, never by email, and Apply never writes the website; switched off, every reading waits for the owner', async ({ api, site, github, mail }) => {
  const t = Date.now().toString(36);
  withKey(site); seedMain(github);
  try {
    const manager = api().as(`rbflag${t}@joshsilverbauer.com`, 'Jo', 'Admin');
    await manager.okay('POST', 'claim_add', { listing: FREE }); held.push(manager);
    mail.clear();
    // A part the run couldn't place (its outcome says so).
    const a = await readUpdate(api, site, github, manager, termRecord(), { outcome: { outcome: 'held', reason: 'unplaced' } });
    eq(site.sql(`SELECT why FROM edit_readings WHERE edit_id = ${a.id}`)[0].why, 'unplaced');
    // A new website: kept aside, never applied.
    const b = await readUpdate(api, site, github, manager, [...termRecord(), { path: 'website', old: 'https://phillyafterschool.org/', new: 'https://elsewhere.example/' }]);
    const rb = site.sql(`SELECT why, aside, records FROM edit_readings WHERE edit_id = ${b.id}`)[0];
    eq(rb.why, 'contact'); includes(rb.aside, 'elsewhere.example'); excludes(rb.records, 'elsewhere.example');
    // A link in a price, a sign-up link on another site, and a date already gone: caught.
    const c = await readUpdate(api, site, github, manager, [{ path: 'weekend.cost', old: '$600 a term.', new: '$650, see www.example.com for details' }, { path: 'register.url', old: 'https://joshsilverbauer.com/sign-up', new: 'https://elsewhere.example/form' },
      { path: 'register.dates', old: record().register.dates, new: [...record().register.dates, { date: '2020-01-06', label: 'Sign-ups open', kind: 'open' }] }]);
    const rc = site.sql(`SELECT why, bad, records FROM edit_readings WHERE edit_id = ${c.id}`)[0];
    eq(rc.why, 'checks'); includes(rc.bad, 'Weekend cost'); includes(rc.bad, 'Sign-up link'); includes(rc.bad, 'already passed'); eq(rc.records, '[]');
    // None of the three emailed the manager; the owner heard of each.
    eq(mail.to(manager.email).filter(x => /Check how we read/.test(x.Subject)).length, 0);
    eq(mail.to(site.admins[0]).filter(x => /A manager’s update waits for you/.test(x.Subject)).length, 3);
    // Updates to approve: each with its reason; the website listed as never applied; Apply writes the term alone.
    const up = page(site, 'updates');
    const u = await up.get();
    includes(u.html, 'Waiting for you: part of it is something the listing has no field for');
    includes(u.html, 'Waiting for you: it changes the website, phone or email');
    includes(u.html, 'Waiting for you: part of the reading didn’t pass the site’s checks');
    includes(u.html, 'never applied from here'); includes(u.html, 'The run couldn’t put any of it in a field');
    const ap = await up.post({ csrf: up.csrf(u.html), id: String(b.id), do: 'rb_apply' });
    includes(ap.said, 'Applied');
    const p = branchProgs(github, 'main').find(x => x.id === 'test-listing-free');
    eq(p.website, listing().website, 'the website is the owner’s to change'); eq(p.weekend.term, SPRING);
    // Switched off: the reading waits for the owner and the manager gets no email.
    mail.clear();
    await manager.okay('POST', 'edit_add', { listing: FREE, body: 'Cost: $700 a term.' });
    const d = +site.sql(`SELECT id FROM edits WHERE listing = '${FREE}' AND status = 'new' ORDER BY id DESC LIMIT 1`)[0].id;
    await run(api);
    const tag = `queue-off-${t}`;
    github.ops.put(`outcomes/${tag}.json`, JSON.stringify({ run: tag, items: [{ item: 'e' + d, listing: FREE, outcome: 'held' }] }));
    github.ops.put(`readings/${tag}.json`, JSON.stringify({ run: tag, items: [{ item: 'e' + d, listing: FREE, records: [{ path: 'weekend.cost', old: '$600 a term.', new: '$700 a term.' }] }] }));
    await run(api, { readback: 'off' });
    eq(site.sql(`SELECT why FROM edit_readings WHERE edit_id = ${d}`)[0].why, 'off');
    eq(mail.to(manager.email).length, 0);
    includes((await up.get()).html, 'Waiting for you: reading updates back to managers is switched off');
    // A reading for an update already settled, or another listing's, is ignored; and a file is read once.
    github.ops.put(`readings/${tag}-again.json`, JSON.stringify({ run: tag, items: [{ item: 'e' + d, listing: FREE, records: termRecord() }, { item: 'e' + a.id, listing: 'p:test-listing-premium', records: termRecord() }] }));
    const q = await run(api);
    eq(q.readings.readings, 0); eq(q.readings.skipped, 2);
  } finally { await letGo(site); }
});

test('read back: a camp’s weeks and price, confirmed from the camp’s own domain, go into data/camps.json with a told entry in the file’s own layout, and told_check answers for the camp', async ({ api, site, github, mail }) => {
  const t = Date.now().toString(36);
  withKey(site);
  const camps = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/camps.json'), 'utf8'));
  const camp = camps.camps.find(c => c.id === CAMP_ID);
  ok(camp, 'the fixture camp is listed');
  github.repo.put('data/camps.json', JSON.stringify({ season: camps.season, checked: camps.checked, camps: [camp] }, null, 1) + '\n');
  const manager = api().as(`rbcamp${t}@misterjohnsmusic.com`, 'Pat', 'Lee');
  try {
    eq((await manager.okay('POST', 'claim_add', { listing: CAMP })).status, 'ok');
    await manager.okay('POST', 'edit_add', { listing: CAMP, body: 'Other: Summer 2027 runs June 14 to August 20, no camp the week of July 5. $450 a week.' });
    const id = +site.sql(`SELECT id FROM edits WHERE listing = '${CAMP}' AND status = 'new' ORDER BY id DESC LIMIT 1`)[0].id;
    await run(api);
    const tag = `queue-camp-${t}`;
    const records = [{ path: 'runs', old: camp.runs, new: [['2027-07-12', '2027-08-20'], ['2027-06-14', '2027-07-02']] }, { path: 'cost', old: camp.cost, new: '$450 a week' }, { path: 'weekly', old: camp.weekly, new: 450.0 }];
    github.ops.put(`outcomes/${tag}.json`, JSON.stringify({ run: tag, items: [{ item: 'e' + id, listing: CAMP, outcome: 'held' }] }));
    github.ops.put(`readings/${tag}.json`, JSON.stringify({ run: tag, items: [{ item: 'e' + id, listing: CAMP, records }] }));
    mail.clear();
    await run(api);
    const m = await mail.waitFor(manager.email, /Check how we read your update/);
    includes(m.TextBody, 'Weeks it runs:'); includes(m.TextBody, 'Price a week: it says “$425 a week” now, and would say “$450 a week”.');
    const a = await api().okay('POST', 'readback_answer', { t: linkOf(m, 'yes'), a: 'yes' });
    ok(a.confirmed, a.said);
    const branch = github.pulls[+site.sql(`SELECT pr FROM edits WHERE id = ${id}`)[0].pr].head.ref;
    ok(branch.startsWith(`manager-edit-${CAMP_ID}-${id}`), branch);
    const text = github.repo.read('data/camps.json', branch);
    const doc = JSON.parse(text);
    eq(text, JSON.stringify(doc, null, 1) + '\n', 'one space, as data/camps.json keeps it');
    const c = doc.camps[0];
    eq(JSON.stringify(c.runs), JSON.stringify([['2027-06-14', '2027-07-02'], ['2027-07-12', '2027-08-20']]), 'in date order');
    eq(c.cost, '$450 a week'); eq(c.weekly, 450); eq(c.hours, camp.hours, 'the rest as it was');
    eq(c.told.length, 1); eq(c.told[0].how, 'from its update, confirmed'); eq(c.told[0].fields.join(','), 'runs,cost,weekly');
    const ev = JSON.parse(github.repo.read(`evidence/${branch}.json`, branch)).items[0];
    eq(ev.listing, CAMP);
    const g = await import('../../scripts/gate.mjs');
    const sum = crypto.createHash('sha256').update(g.toldLines(id, CAMP, ev.fields)).digest('hex');
    const ck = await api().okay('GET', 'told_check', `id=${id}&listing=${encodeURIComponent(CAMP)}&sum=${sum}`);
    ok(ck.known && ck.match && ck.verified, 'told_check says yes for the camp');
    excludes(text, manager.email); excludes(github.pulls[+site.sql(`SELECT pr FROM edits WHERE id = ${id}`)[0].pr].body, 'Pat');
  } finally { await manager.okay('POST', 'claim_drop', { listing: CAMP }).catch(() => {}); noKey(site); }
});

test('read back on Updates to approve: Apply and Edit then apply refused without Publish; Decline and “I changed it myself” refused without Decide; Listings alone sees the state and no reading, names or buttons; Edit then apply checks each value', async ({ api, site, github, mail }) => {
  const t = Date.now().toString(36);
  withKey(site); seedMain(github);
  const admin = site.adminCookie();
  const edEmail = `rb-ed-${t}@example.org`, mkEmail = `rb-mk-${t}@example.org`;
  try {
    const manager = api().as(`rbperm${t}@joshsilverbauer.com`, 'Rae', 'Lin');
    await manager.okay('POST', 'claim_add', { listing: FREE }); held.push(manager);
    const { id } = await readUpdate(api, site, github, manager, termRecord(), { outcome: { outcome: 'held', reason: 'unplaced' } });
    // An editor (Decide, not Publish).
    eq((await fetch(`${site.base}/edit/send.php`, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: admin }, body: JSON.stringify({ action: 'editor_add', email: edEmail, name: 'Robin' }) })).status, 200);
    const ed = page(site, 'updates', 'pas_s=' + site.seed(edEmail, 'Robin').sid);
    let h = (await ed.get()).html;
    includes(h, 'Applying it is a commit to the site, which needs Publish'); excludes(h, 'value="rb_apply"');
    const before = github.repo.commits.length;
    includes((await ed.post({ csrf: ed.csrf(h), id: String(id), do: 'rb_apply' })).said, 'needs Publish');
    includes((await ed.post({ csrf: ed.csrf(h), id: String(id), do: 'rb_edit_apply', 'f[weekend.term]': 'Anything' })).said, 'needs Publish');
    eq(github.repo.commits.length, before);
    // Marketing (Listings, not Decide): the state line, no reading, no names, no buttons; refused anyway.
    const own = page(site, 'people', admin);
    const ptok = /name="csrf" value="([0-9a-f]{64})"/.exec((await own.get()).html)[1];
    await fetch(`${site.base}/edit/people/`, { method: 'POST', headers: { Cookie: admin, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf: ptok, do: 'add', email: mkEmail, name: 'Sam', preset: 'marketing' }).toString(), redirect: 'manual' });
    const mk = page(site, 'updates', 'pas_s=' + site.seed(mkEmail, 'Sam').sid);
    h = (await mk.get()).html;
    includes(h, 'Waiting for you: part of it is something the listing has no field for');
    excludes(h, 'Our spring session'); excludes(h, 'Rae'); excludes(h, manager.email); excludes(h, '<dt>Weekend term</dt>'); excludes(h, 'value="edit_no"'); excludes(h, 'value="edit_done"');
    const tokOwner = mk.csrf((await page(site, 'updates', admin).get()).html);   // the form token is the same for everyone: Marketing has no form of its own
    includes((await mk.post({ csrf: tokOwner, id: String(id), do: 'edit_no' })).said, 'can see this page but not decide');
    includes((await mk.post({ csrf: tokOwner, id: String(id), do: 'edit_done', sure: '1' })).said, 'can see this page but not decide');
    eq(site.sql(`SELECT status FROM edits WHERE id = ${id}`)[0].status, 'new');
    // The owner: Edit then apply checks each value the way a reading's are.
    const up = page(site, 'updates', admin);
    h = (await up.get()).html;
    includes((await up.post({ csrf: up.csrf(h), id: String(id), do: 'rb_edit_apply', 'f[weekend.term]': '   ' })).said, 'Weekend term: a value that isn’t one line of text');
    eq(github.repo.commits.length, before);
    const ok2 = await up.post({ csrf: up.csrf(h), id: String(id), do: 'rb_edit_apply', 'f[weekend.term]': 'Spring 2027: March 21 to June 6.' });
    includes(ok2.said, 'Applied');
    eq(branchProgs(github, 'main').find(x => x.id === 'test-listing-free').weekend.term, 'Spring 2027: March 21 to June 6.');
    includes(branchProgs(github, 'main').find(x => x.id === 'test-listing-free').told.at(-1).says, 'Weekend term: Spring 2027');
    // "I changed it myself" asks first: without the box ticked it does nothing; with it, settled and the manager told.
    const second = await readUpdate(api, site, github, manager, termRecord(), { outcome: { outcome: 'held', reason: 'unplaced' } });
    h = (await up.get()).html;
    includes((await up.post({ csrf: up.csrf(h), id: String(second.id), do: 'edit_done' })).said, 'tick the box first');
    eq(site.sql(`SELECT status FROM edits WHERE id = ${second.id}`)[0].status, 'new');
    mail.clear();
    includes((await up.post({ csrf: up.csrf(h), id: String(second.id), do: 'edit_done', sure: '1' })).said, 'Marked as on the site');
    await mail.waitFor(manager.email, /is published/);
    eq(site.sql(`SELECT state FROM edit_readings WHERE edit_id = ${second.id}`)[0].state, 'live');
    // Decline, with a reason in the email.
    const third = await readUpdate(api, site, github, manager, termRecord(), { outcome: { outcome: 'held', reason: 'unplaced' } });
    h = (await up.get()).html;
    mail.clear();
    includes((await up.post({ csrf: up.csrf(h), id: String(third.id), do: 'edit_no', why_text: 'The spring session isn’t on your website yet.' })).said, 'with your reason');
    includes((await mail.waitFor(manager.email, /About the change you sent/)).TextBody, 'isn’t on your website yet');
    eq(site.sql(`SELECT state FROM edit_readings WHERE edit_id = ${third.id}`)[0].state, 'declined');
  } finally {
    await fetch(`${site.base}/edit/send.php`, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: admin }, body: JSON.stringify({ action: 'editor_drop', email: edEmail }) }).catch(() => {});
    site.dropEditors(`rb-mk-${t}`);
    await letGo(site);
  }
});

test('read back: the managers page’s update form says what now happens, and the queue run’s prompt and the API agree on readings and “unplaced”', async ({ site }) => {
  const js = site.read('assets/groups.js');
  includes(js, 'We read it into your listing and email you to check it, usually within a day.');
  includes(js, 'readback_answer'); includes(js, 'pas-rb-fix');
  const prompt = fs.readFileSync(path.join(ROOT, 'docs/runs/queue-run.md'), 'utf8');
  includes(prompt, 'readings/<your branch name>.json'); includes(prompt, '"unplaced"');
  for (const p of ['weekend.term', 'register.dates', 'daysOff.dates', 'runs', 'weekly', 'registerUrl']) includes(prompt, p);
  const api = site.read('groups/api.php');
  includes(api, "'unplaced'"); excludes(api, '/*READBACK*/');
  // The email is on /edit/emails/ with the rest.
  includes(fs.readFileSync(path.join(site.pub, 'edit/emails/index.php'), 'utf8'), 'Read back: check how we read your update');
});
