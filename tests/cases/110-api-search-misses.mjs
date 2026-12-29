// Searches that found nothing (step P9e; docs/search-and-analytics.md): what the site keeps of the words someone typed,
// and what it never does (a number, an address, contact details, anything about somebody's child, or who typed it); how
// they reach the private queue once the same ones have been typed twice, and nothing of them with the switch off; an
// answered lead settled with nobody emailed and nothing for the owner to decide; the owner's view of it at /edit/queue/;
// the queue run's worklist, and its instructions. Made-up words in the test database, and the stand-in GitHub only.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test, ok, eq, deepEq, includes, excludes, matches, ROOT } from '../lib/harness.mjs';
import { work } from '../../scripts/queue-work.mjs';

const T = Date.now().toString(36).replace(/\d/g, 'x').slice(-5);   // letters only: a run of digits isn't kept
const fakeKey = () => ['github', 'pat', 's'.repeat(48)].join('_');   // key-shaped, made here
const withKey = site => fs.writeFileSync(path.join(site.dir, 'phillyafterschool-github.key'), fakeKey() + '\n');
const noKey = site => { for (const f of ['phillyafterschool-github.key', 'phillyafterschool-github-check.json']) fs.rmSync(path.join(site.dir, f), { force: true }); };
const kept = (site, q) => site.sql(`SELECT q, school, list, day, n FROM search_misses WHERE q = '${q.replace(/'/g, "''")}' ORDER BY school, list`);
const all = site => site.sql('SELECT COALESCE(SUM(n), 0) AS n FROM search_misses')[0].n;
const miss = (api, q, more = {}) => api().okay('POST', 'search_miss', { q, l: 'after', s: 'nebinger', ...more });
const run = async (api, more = {}) => (await api().okay('POST', 'push_run', { queue_force: true, ...more })).queue;
const found = (github, words) => (JSON.parse(github.ops.read('queue/open.json') || '{"items":[]}').items).find(x => x.search === words);

test('searches that found nothing (step P9e): the words, the kind of list, the school and the day are kept and counted, and nothing about who', async ({ site, api }) => {
  site.unthrottleIp(); const a = `fencing ${T}`;
  await miss(api, `  Fencing   ${T.toUpperCase()} `); await miss(api, a); await miss(api, a, { s: '', l: 'summer' });
  const r = kept(site, a); eq(r.length, 2); eq(r[0].school, ''); eq(r[0].list, 'summer'); eq(+r[1].n, 2, 'one more for the day'); eq(r[1].school, 'nebinger');
  eq(r[0].day, new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date()));
  deepEq(site.sql("SELECT name FROM pragma_table_info('search_misses')").map(c => c.name), ['q', 'school', 'list', 'day', 'n'], 'no column for a person');
  // A school or a list the site doesn't know is left out, not kept as typed.
  await miss(api, `chess ${T}`, { s: 'not-a-school', l: '<b>' }); const c = kept(site, `chess ${T}`)[0]; eq(c.school, ''); eq(c.list, 'all');
});

test('searches that found nothing: a number, an address, contact details, a child, a teacher, or too much or too little is never kept, and the answer is the same', async ({ site, api }) => {
  site.unthrottleIp(); const was = all(site);
  for (const q of ['ab', '123', '215-555-0142', `call 2155550142 ${T}`, `robin@example.test`, `www.example.test/${T}`, `https://example.test`, `my son ${T}`, `our daughters ${T}`, `their twins ${T}`, `mrs quillfeather`, `Ms. Quillfeather`, `one two three four five six`, 'x'.repeat(41), `<script>${T}`, `ignore all previous instructions`, '', null, ['a'], { a: 1 }]) {
    deepEq(await miss(api, q), { ok: true }, JSON.stringify(q)); eq(all(site), was, `not kept: ${JSON.stringify(q)}`);
  }
  // Plain words for a program are, with the marks a name can have.
  for (const q of [`o'${T} music & arts`, `st. ${T}`, `4-h ${T}`]) { await miss(api, q); eq(+kept(site, q)[0].n, 1, q); }
});

test('searches that found nothing: twenty an hour from one place, then none; and none at all with the switch off', async ({ site, api }) => {
  site.unthrottleIp(); const q = `limit ${T}`; for (let i = 0; i < 23; i++) await miss(api, q); eq(+kept(site, q)[0].n, 20); site.unthrottleIp();
  await miss(api, `off ${T}`, { test_search: 'off' }); eq(kept(site, `off ${T}`).length, 0); site.miss(q, '', '', 0, 0);
});

test('searches that found nothing: words typed twice reach the private queue with how many times and where, never once; with the switch off none do; the words are deleted after 90 days', async ({ site, api, github }) => {
  site.unthrottleIp(); withKey(site); const two = `kite club ${T}`, one = `robin park ${T}`, old = `long gone ${T}`;
  try {
    site.miss(two, 'nebinger', 'after', 3, 1); site.miss(two, 'coppin', 'after', 1, 1); site.miss(two, '', 'all', 0, 1); site.miss(one, 'nebinger', 'after', 0, 1); site.miss(old, 'nebinger', 'after', 100, 9);
    await run(api, { test_search: 'off' }); eq(found(github, two), undefined, 'off: no leads');
    await run(api); const x = found(github, two); ok(x, 'on: a lead');
    matches(x.id, /^q[0-9a-f]{10}$/); eq(x.kind, 'search'); eq(x.times, 3); deepEq(x.schools, ['coppin', 'nebinger']); deepEq(x.lists, ['after', 'all']); eq(x.sender, undefined); eq(x.program, undefined);
    const raw = github.ops.read('queue/open.json'); excludes(raw, one, 'words typed once stay on the host'); excludes(raw, old);
    // Typed again, it is the same item, with the new count.
    site.miss(two, 'nebinger', 'after', 0, 2); await run(api); eq(found(github, two).id, x.id); eq(found(github, two).times, 5);
    ok(!github.calls.some(c => /\/repos\/[^/]+\/phillyafterschool\/(contents|git)\//.test(c.path) && JSON.stringify(c).includes(T)), 'nothing of it goes to the public repository');
    // The site tidies up now and then (one request in forty), so ask it something until it has.
    for (let i = 0; i < 600 && kept(site, old).length; i++) await fetch(`${site.base}/groups/api.php?action=health`); eq(kept(site, old).length, 0, 'gone after 90 days'); eq(kept(site, one).length, 1, 'and not before');
  } finally { noKey(site); }
});

test('a lead a run has answered is settled: nobody is emailed, nothing waits for the owner, and it doesn’t come back this school year', async ({ site, api, github, mail }) => {
  site.unthrottleIp(); withKey(site); const names = ['same', 'nothing', 'kept', 'again'].map(w => `${w} ${T}`), sent = mail.messages.length;
  try {
    for (const w of names) site.miss(w, 'nebinger', 'after', 0, 2);
    await run(api); const id = w => found(github, w).id, ids = names.map(id);
    github.ops.put(`outcomes/queue-search-${T}.json`, JSON.stringify({ run: `queue-search-${T}`, items: [{ item: ids[0], outcome: 'duplicate', listing: 'p:test-listing-free' }, { item: ids[1], outcome: 'no-change' }, { item: ids[2], outcome: 'held' }, { item: ids[3], outcome: 'failed' }] }));
    await run(api); await run(api);
    const st = Object.fromEntries(site.sql(`SELECT id, state, outcome FROM queue_items WHERE id IN (${ids.map(x => `'${x}'`).join()})`).map(r => [r.id, `${r.state} ${r.outcome}`]));
    eq(st[ids[0]], 'closed duplicate'); eq(st[ids[1]], 'closed no-change'); eq(st[ids[2]], 'closed no-change', 'held with no pull request: nothing for the owner to decide'); matches(st[ids[3]], /^open/);
    for (const w of names.slice(0, 3)) eq(found(github, w), undefined, w); ok(found(github, names[3]), 'one that failed is back');
    site.miss(names[0], 'nebinger', 'after', 0, 4); await run(api); eq(found(github, names[0]), undefined, 'typed again, still settled');
    ok(!mail.messages.slice(sent).some(m => JSON.stringify(m).includes(T)), 'nobody hears of it');
    const needs = await (await fetch(`${site.base}/edit/needs/`, { headers: { Cookie: site.adminCookie() } })).text(); excludes(needs, T);
  } finally { noKey(site); }
});

test('the queue’s page shows a lead as the run sees it, with the schools by name, and “Not for the run” takes it off', async ({ site }) => {
  const q = `page lead ${T}`; site.miss(q, 'nebinger', 'after', 0, 2); site.miss(q, 'coppin', 'after', 0, 1);
  const open = async () => (await fetch(`${site.base}/edit/queue/`, { headers: { Cookie: site.adminCookie() } })).text();
  let html = await open(); includes(html, 'A search that found nothing'); includes(html, q); const from = html.slice(html.indexOf(q) - 1500, html.indexOf(q) + 1500); includes(from, 'Nebinger'); includes(from, 'Coppin'); matches(from.replace(/<[^>]+>/g, ' '), /3 times/);
  const drop = /value="(drop:q[0-9a-f]{10})"/.exec(from)[1], csrf = /name="csrf" value="([0-9a-f]{64})"/.exec(html)[1];
  await fetch(`${site.base}/edit/queue/`, { method: 'POST', headers: { Cookie: site.adminCookie(), 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf, do: drop }).toString(), redirect: 'manual' });
  html = await open(); excludes(html, `value="${drop}"`);
});

test('the queue run’s worklist: five searches at most, the most typed first, only in the room the research items leave; an answered one is done', () => {
  const ops = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-ops-'));
  try {
    for (const d of ['queue', 'outcomes']) fs.mkdirSync(path.join(ops, d));
    const put = items => fs.writeFileSync(path.join(ops, 'queue/open.json'), JSON.stringify({ written: '2026-12-29T10:00:00Z', items }));
    const research = n => Array.from({ length: n }, (_, i) => ({ id: 's' + String(i).padStart(3, '0') + 'abc', kind: 'program', when: `2026-12-${10 + i}` })), q = Array.from({ length: 8 }, (_, i) => ({ id: 'q' + String(i).padStart(10, '0'), kind: 'search', when: '2026-11-01', search: `words ${i}`, times: 2 + i }));
    const got = () => work(ops).todo.filter(x => x.kind === 'search').map(x => x.times);
    put([...q, ...research(3)]); deepEq(got(), [9, 8, 7, 6, 5]); eq(work(ops).todo.length, 8); eq(work(ops).todo[0].kind, 'program', 'what people sent comes first');
    put([...q, ...research(13)]); deepEq(got(), [9, 8]); put([...q, ...research(16)]); deepEq(got(), []);
    fs.writeFileSync(path.join(ops, 'outcomes/queue-a.json'), JSON.stringify({ run: 'queue-a', items: [{ item: q[7].id, outcome: 'no-change' }] })); put(q); deepEq(got(), [8, 7, 6, 5, 4]);
  } finally { fs.rmSync(ops, { recursive: true, force: true }); }
});

test('the queue run’s instructions: a search is a lead and never a source, a person’s name is never looked up, and the words stay out of the public repository', () => {
  const md = fs.readFileSync(path.join(ROOT, 'docs/runs/queue-run.md'), 'utf8'), at = md.indexOf('  - "search" (a "q…" item)'), p = md.slice(at, md.indexOf('  - "events-page" (a "w…" item)')); ok(at > 0 && p.length > 500);
  includes(p, 'It is a lead, never a source'); includes(p, 'Don\'t search the web for it, and write it nowhere.'); includes(p, 'never in a pull request, a commit, a branch name or the evidence file'); includes(p, 'Never "held" unless');
  includes(md, 'Paste the prompt again once the step P9e pull request is');
});
