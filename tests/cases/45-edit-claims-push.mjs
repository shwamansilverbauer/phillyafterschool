// Pushing a program manager's update live from /edit/claims/ (step M1a). Under each waiting update the owner sees the
// listing's fields as main has them, changes what the update asks for and presses "Push it live": one commit to
// data/programs.json on main through the stand-in GitHub, with a told entry, the update marked done and the manager
// told. Bad values, a listing that changed meanwhile and someone without Publish write nothing. Settled updates stay
// listed with what changed. A programs file over 1 MB is read by its sha, here and for a manager's own fields. Uses the
// hidden test listings, so no real program or repository is touched.
import fs from 'node:fs';
import path from 'node:path';
import { test, ok, eq, includes, excludes, matches, ROOT } from '../lib/harness.mjs';

const FREE = 'p:test-listing-free';   // claimDomain joshsilverbauer.com; each test gives its claim up again, even when it fails
const fakeKey = () => ['github', 'pat', 'q'.repeat(48)].join('_');   // key-shaped, made here
const withKey = site => fs.writeFileSync(path.join(site.dir, 'phillyafterschool-github.key'), fakeKey() + '\n');
const noKey = site => { for (const f of ['phillyafterschool-github.key', 'phillyafterschool-github-check.json', 'phillyafterschool-claims-write.json']) fs.rmSync(path.join(site.dir, f), { force: true }); };
const listing = key => JSON.parse(fs.readFileSync(path.join(ROOT, 'data/test-listings.json'), 'utf8')).find(p => 'p:' + p.id === key);
// The test listing as main's programs file holds it here: with Sunday classes and one sign-up date, beside another
// program the push must leave alone byte for byte.
const record = () => ({ ...listing(FREE), weekend: { summary: 'Sunday sewing for kids', days: ['sun'], times: { sun: '10 am to noon' }, term: 'Winter 2027: January 3 to March 14.', cost: '$600 a term.', url: 'https://phillyafterschool.org/', sources: [{ label: 'Test', url: 'https://phillyafterschool.org/' }] },
  register: { how: 'online', url: 'https://phillyafterschool.org/', dates: [{ date: '2099-01-02', label: 'Winter sign-ups open', kind: 'open', posted: '2026-12-01' }] } });
const other = () => ({ id: 'someone-else', name: 'Someone Else', hours: 'Dismissal to 6 pm', cost: '$1 a week', what: 'Not this one' });
const seedMain = github => github.repo.put('data/programs.json', JSON.stringify([other(), record()], null, 2) + '\n');
const mainProgs = github => JSON.parse(github.repo.read('data/programs.json'));

function claims(site, cookie = site.adminCookie()) {
  const get = async () => { const r = await fetch(`${site.base}/edit/updates/`, { headers: { Cookie: cookie }, redirect: 'manual' }); return { status: r.status, html: await r.text() }; };
  const post = async body => { const r = await fetch(`${site.base}/edit/updates/`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString(), redirect: 'manual' }); return { status: r.status, said: decodeURIComponent((r.headers.get('location') || '').replace(/^.*?said=/, '')) }; };
  const csrf = h => /name="csrf" value="([0-9a-f]{64})"/.exec(h)[1];
  const unhtml = s => s.replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  // What the form under one update showed, as the browser would send it back, with changes on top.
  const was = (h, id) => JSON.parse(unhtml(new RegExp(`data-push="${id}">.*?name="was" value="([^"]*)"`, 's').exec(h)[1]));
  const send = (h, id, change = {}, extra = {}) => {
    const w = was(h, id), f = { hours: w.hours, pickupBy: w.pickupBy, cost: w.cost, days: w.days, url: w['register.url'], next: w['register.nextTerm'], dates: w['register.dates'],
      ...(w.weekend ? { wdays: w['weekend.days'], wsat: w['weekend.times'].sat, wsun: w['weekend.times'].sun, wsummary: w['weekend.summary'], wterm: w['weekend.term'], wcost: w['weekend.cost'] } : {}), ...change };
    const b = new URLSearchParams({ csrf: csrf(h), id: String(id), do: 'edit_push', was: JSON.stringify(w), ...extra });
    for (const [k, v] of Object.entries(f)) {
      if (k === 'dates') v.forEach((d, i) => { b.append(`f[dates][${i}][date]`, d.date); b.append(`f[dates][${i}][kind]`, d.kind); b.append(`f[dates][${i}][label]`, d.label); });
      else if (Array.isArray(v)) for (const x of v) b.append(`f[${k}][]`, x);
      else b.append(`f[${k}]`, v);
    }
    return post(b);
  };
  return { get, post, csrf, was, send };
}
const held = [];   // managers to give their claim up at the end of a test, passed or not
async function update(api, site, t, body) {
  const manager = api().as(`push${t}@joshsilverbauer.com`, 'Pat', 'Lee');
  await manager.okay('POST', 'claim_add', { listing: FREE });
  held.push(manager);
  await manager.okay('POST', 'edit_add', { listing: FREE, body });
  const id = +site.sql(`SELECT id FROM edits WHERE listing = '${FREE}' AND status = 'new' ORDER BY id DESC LIMIT 1`)[0].id;
  return { manager, id };
}
async function letGo(site) { while (held.length) await held.pop().okay('POST', 'claim_drop', { listing: FREE }).catch(() => {}); noKey(site); }

test('claims page: under a manager’s update, the listing’s fields to change, and “Push it live” writes them to main in one commit with a told entry, settles the update and tells the manager', async ({ api, site, github, mail }) => {
  const t = Date.now().toString(36);
  withKey(site); seedMain(github);
  try {
  const { manager, id } = await update(api, site, t, 'Dates: the spring session runs March 21 to June 6, closed Easter Sunday and Mother’s Day. Cost: $600.');
  const c = claims(site);
  let p = await c.get();
  eq(p.status, 200);
  includes(p.html, `data-push="${id}"`); includes(p.html, 'Push it live'); includes(p.html, 'I changed it myself');
  excludes(p.html, 'paste it to Claude'); excludes(p.html, '>Mark published<');
  // The form starts from main: the weekend block, the sign-up date and the times are all in it.
  const w = c.was(p.html, id);
  eq(w.weekend, true); eq(w['weekend.term'], 'Winter 2027: January 3 to March 14.'); eq(w['weekend.times'].sun, '10 am to noon');
  eq(w['register.dates'].length, 1); eq(w['register.dates'][0].kind, 'open');
  includes(p.html, 'value="Winter sign-ups open"');
  const before = github.repo.commits.length, first = p.html;
  mail.clear();
  const term = 'Winter 2027: January 3 to March 14. Spring 2027: March 21 to June 6, with no class Easter Sunday or Mother’s Day.';
  const r = await c.send(p.html, id, { wterm: term, dates: [...w['register.dates'], { date: '2099-03-01', kind: 'last', label: 'Last day to sign up for spring' }] });
  eq(r.status, 303); includes(r.said, 'Pushed live (commit'); includes(r.said, 'Sign-up dates, Weekend term'); includes(r.said, 'about ten minutes');
  eq(github.repo.commits.length, before + 1, 'one commit');
  const cm = github.repo.commits.at(-1);
  eq(cm.path, 'data/programs.json'); eq(cm.branch, 'main'); includes(cm.message, 'a program manager’s update, pushed live');
  excludes(cm.message, 'Pat'); excludes(cm.message, manager.email);
  // The file: written the way the repository keeps it, only this listing changed, with a told entry.
  const all = mainProgs(github);
  eq(github.repo.read('data/programs.json'), JSON.stringify(all, null, 2) + '\n', 'the repository’s own layout');
  eq(JSON.stringify(all[0]), JSON.stringify(other()), 'another program untouched');
  const prog = all[1];
  eq(prog.weekend.term, term); eq(prog.weekend.cost, '$600 a term.', 'a field nobody changed stays as it was');
  eq(prog.register.dates.length, 2);
  eq(JSON.stringify(prog.register.dates[0]), JSON.stringify(record().register.dates[0]), 'the date that was there keeps its own entry');
  eq(prog.register.dates[1].kind, 'last');
  const told = prog.told.at(-1);
  eq(told.by, 'program manager'); eq(told.how, 'proposed from its claim, pushed live from the claims page');
  eq(told.fields.join(','), 'register.dates,weekend.term');
  includes(told.says, 'Weekend term: Winter 2027'); excludes(told.says, 'Pat');
  // The update is settled and the manager told; it now sits under the handled ones, with each field before and after.
  const e = site.sql(`SELECT status, decided, pushed FROM edits WHERE id = ${id}`)[0];
  eq(e.status, 'done'); ok(+e.decided > 0);
  const pd = JSON.parse(e.pushed); ok(pd.commit); eq(pd.fields[1][0], 'weekend.term');
  // The manager hears only once the site has had time to publish it (step M1): from the hourly job, not the button.
  includes(r.said, 'emailed once it’s live');
  const q = site.sql(`SELECT state, outcome, run FROM queue_items WHERE id = 'e${id}'`)[0];
  eq(q.state, 'closed'); eq(q.outcome, 'published'); eq(q.run, 'applied');
  await api().okay('POST', 'push_run', { queue_force: true });
  eq(mail.to(manager.email).length, 0, 'not before it is live');
  site.readbackAge(id, 1);
  await api().okay('POST', 'push_run', { queue_force: true });
  const m = await mail.waitFor(manager.email, /Your update is live/);
  includes(m.TextBody, 'are posted on');
  p = await c.get();
  excludes(p.html, `data-push="${id}"`, 'no longer waiting');
  includes(p.html, 'Handled in the last 90 days'); includes(p.html, `data-edit="${id}"`); includes(p.html, 'Pushed live from here');
  includes(p.html, 'Spring 2027: March 21 to June 6'); includes(p.html, 'the spring session runs March 21');
  // Pushing the same update again, from the page as it was: refused, nothing written.
  const n = github.repo.commits.length;
  includes((await c.send(first, id, { wcost: '$1 a term.' })).said, 'already settled');
  eq(github.repo.commits.length, n);
  } finally { await letGo(site); }
});

test('claims page: an empty price, a sign-up date already passed, nothing changed, or a listing that changed meanwhile pushes nothing and says why', async ({ api, site, github }) => {
  const t = Date.now().toString(36);
  withKey(site); seedMain(github);
  try {
  const { manager, id } = await update(api, site, t, 'Our price for the spring is now $650 for the session.');
  const c = claims(site);
  const p = await c.get();
  const before = github.repo.commits.length;
  includes((await c.send(p.html, id, { cost: '  ' })).said, 'Cost can’t be empty');
  includes((await c.send(p.html, id, { dates: [{ date: '2020-01-06', kind: 'open', label: 'Sign-ups open' }] })).said, 'has already passed');
  includes((await c.send(p.html, id, { dates: [{ date: '2099-13-40', kind: 'open', label: 'Sign-ups open' }] })).said, 'doesn’t have one the site can read');
  includes((await c.send(p.html, id, { url: 'http://insecure.example/' })).said, 'has to start with https://');
  includes((await c.send(p.html, id, { wdays: [] })).said, 'Tick Saturday, Sunday or both');
  includes((await c.send(p.html, id, { wsat: '9 to 11' })).said, 'isn’t ticked as a weekend day');
  includes((await c.send(p.html, id, {})).said, 'nothing to push');
  includes((await c.send(p.html, id, { cost: '$650 for the session' }, { csrf: 'f'.repeat(64) })).said, 'didn’t go through');
  // Main changed after the page was drawn (a run, say): refused rather than written over.
  const changed = [other(), { ...record(), cost: '$99 a week' }];
  github.repo.put('data/programs.json', JSON.stringify(changed, null, 2) + '\n');
  includes((await c.send(p.html, id, { cost: '$650 for the session' })).said, 'changed on the site since this page opened');
  eq(github.repo.commits.length, before, 'nothing written');
  eq(site.sql(`SELECT status FROM edits WHERE id = ${id}`)[0].status, 'new', 'still waiting');
  } finally { await letGo(site); }
});

test('claims page: someone who can decide but not publish gets no form and can’t push; with no key there’s no form either; “I changed it myself” still settles it', async ({ api, site, github, mail }) => {
  const t = Date.now().toString(36);
  withKey(site); seedMain(github);
  try {
  const { manager, id } = await update(api, site, t, 'Hours changed: Sundays 10 to 12 and 2 to 4.');
  const admin = site.adminCookie();
  const edEmail = `push-ed-${t}@example.org`;
  eq((await fetch(`${site.base}/edit/send.php`, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: admin }, body: JSON.stringify({ action: 'editor_add', email: edEmail, name: 'Robin' }) })).status, 200);
  const ed = claims(site, 'pas_s=' + site.seed(edEmail, 'Robin').sid);
  const p = await ed.get();
  eq(p.status, 200); includes(p.html, 'Hours changed: Sundays');
  excludes(p.html, 'Push it live'); includes(p.html, 'Pushing one live needs Publish');
  // Even with an owner's form, the server refuses an editor.
  const own = await claims(site, admin).get();
  const before = github.repo.commits.length;
  const r = await ed.send(own.html, id, { hours: 'Sundays, 10 am to noon and 2 to 4 pm' }, { csrf: ed.csrf(p.html) });
  includes(r.said, 'needs Publish'); eq(github.repo.commits.length, before);
  // No key on the server: no form for the owner either.
  noKey(site);
  const nk = await claims(site, admin).get();
  excludes(nk.html, `data-push="${id}"`); includes(nk.html, 'the GitHub key file isn’t on the server');
  // "I changed it myself" settles it and tells the manager it's live, once its box is ticked.
  mail.clear();
  includes((await ed.post(new URLSearchParams({ csrf: ed.csrf(p.html), id: String(id), do: 'edit_done' }))).said, 'tick the box first');
  const b = new URLSearchParams({ csrf: ed.csrf(p.html), id: String(id), do: 'edit_done', sure: '1' });
  includes((await ed.post(b)).said, 'Marked as on the site');
  eq(site.sql(`SELECT status FROM edits WHERE id = ${id}`)[0].status, 'done');
  await mail.waitFor(manager.email, /is published/);
  includes((await ed.get()).html, 'Done (marked here, or settled by the queue run)');
  await fetch(`${site.base}/edit/send.php`, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: admin }, body: JSON.stringify({ action: 'editor_drop', email: edEmail }) });
  } finally { await letGo(site); }
});

test('a programs file over 1 MB is read by its sha: the claims page still pushes, and a manager’s own fields still open their pull request', async ({ api, site, github }) => {
  const t = Date.now().toString(36);
  withKey(site); seedMain(github);
  const big = github.repo.big;
  github.repo.big = 200;   // the stand-in now answers as GitHub does past 1 MB
  try {
    const { manager, id } = await update(api, site, t, 'Our cost is now $700 for the spring session.');
    const c = claims(site);
    const p = await c.get();
    includes(p.html, `data-push="${id}"`, 'the form is drawn from the file read by its sha');
    const r = await c.send(p.html, id, { wcost: '$700 a term.' });
    includes(r.said, 'Pushed live');
    eq(mainProgs(github)[1].weekend.cost, '$700 a term.');
    ok(github.calls.some(x => /\/git\/blobs\//.test(x.path)), 'read through the blobs API');
        // A manager's own fields (lf_publish): the pull request is still made.
    github.repo.put('data/programs.json', JSON.stringify([listing(FREE)], null, 2) + '\n');
    const m2 = api().as(`pushbig${t}@joshsilverbauer.com`, 'Sam', 'Reed');
    await m2.okay('POST', 'claim_add', { listing: FREE }); held.push(m2);
    const lf = await m2.okay('POST', 'listing_fields', { listing: FREE, cost: '$80 a week' });
    ok(lf.live, 'it went in a pull request');
    const e = site.sql(`SELECT status, pr FROM edits WHERE listing = '${FREE}' AND kind = 'fields' ORDER BY id DESC LIMIT 1`)[0];
    eq(e.status, 'pr'); ok(+e.pr > 0);
    matches(github.repo.read('data/programs.json', `manager-edit-test-listing-free-${site.sql(`SELECT id FROM edits WHERE listing = '${FREE}' AND kind = 'fields' ORDER BY id DESC LIMIT 1`)[0].id}`), /\$80 a week/);
  } finally { github.repo.big = big; await letGo(site); }
});
