// The review run, on the site's side (step W2): the hourly job reads the run's answers (reviews/<run>.json in the ops
// repository) into code_reviews, each file once and each commit's first answer only; it writes queue/code.json, the
// open code pull requests not yet read at the commit each is at, only when that list changes; GET code_check answers
// yes or no and never why; and Needs you shows an owner what the review found, under the gate's reasons. Also the
// review run's worklist (scripts/review-work.mjs). Against the stand-in GitHub; nothing here reaches GitHub.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test, ok, eq, includes, excludes, ROOT } from '../lib/harness.mjs';

const REPO = 'shwamansilverbauer/phillyafterschool';
const fakeKey = () => ['github', 'pat', 'd'.repeat(48)].join('_');   // key-shaped, made here: nothing in the repository looks like a token
const withKey = site => fs.writeFileSync(path.join(site.dir, 'phillyafterschool-github.key'), fakeKey() + '\n');
const noKey = site => { for (const f of ['phillyafterschool-github.key', 'phillyafterschool-github-check.json']) fs.rmSync(path.join(site.dir, f), { force: true }); };
const form = o => new URLSearchParams(o).toString();
const sha = () => crypto.randomBytes(20).toString('hex');
const iso = (msAgo = 0) => new Date(Date.now() - msAgo).toISOString().replace(/\.\d+Z$/, 'Z');
const setSwitch = (github, mode, code) => github.repo.put('data/autopilot.json', JSON.stringify({ about: 'x', mode, ...(code ? { code } : {}) }, null, 2) + '\n');
let next = 5500;
function pull(github, { branch, title, labels = [], state = 'open', created = 3600e3 }) {
  const number = next++;
  const p = { number, title, state, merged: false, merged_at: null, closed_at: state === 'closed' ? iso() : null, merge_commit_sha: null, node_id: 'PR_kw' + number,
    user: { login: 'shwamansilverbauer' }, labels: labels.map(name => ({ name })), created_at: iso(created), updated_at: iso(), mergeable: true,
    head: { ref: branch, sha: sha(), repo: { full_name: REPO } }, base: { ref: 'main', repo: { full_name: REPO } } };
  github.pulls[number] = p;
  return p;
}
// The gate's comment as scripts/gate.mjs writes it on a code pull request (codeComment()), with the review's state.
const gateComment = (p, { verdict = 'publish', review = 'waiting', reasons = [] } = {}) => ({ id: next++, user: { login: 'github-actions[bot]' }, created_at: iso(), updated_at: iso(),
  body: `<!-- pas-gate ${JSON.stringify({ kind: 'code', verdict, mode: 'on', head: p.head.sha, tests: 'passed', branch: p.head.ref, step: '', changes: 2, files: 2, added: 30, removed: 1, listings: 0, publish: 0, held: reasons.length, whole: 0, review })} -->\n### Autopilot gate: ${verdict === 'held' ? 'code, held for Josh' : 'code, nothing on the hold list.'}\n` +
    (reasons.length ? `\n**Held, and why**\n${reasons.map(r => `- ${r}`).join('\n')}\n` : '') + `\n**What it touches**\n- Docs: \`docs/pages.md\`\n` });
function pages(site, cookie = site.adminCookie()) {
  const get = async rel => (await fetch(`${site.base}/edit/${rel}`, { headers: { Cookie: cookie }, redirect: 'manual' })).text();
  const post = async (rel, fields) => { const r = await fetch(`${site.base}/edit/${rel}`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: form(fields), redirect: 'manual' }); return { status: r.status, said: decodeURIComponent((r.headers.get('location') || '').replace(/^.*?said=/, '').replace(/#.*$/, '')) }; };
  const csrf = h => /name="csrf" value="([0-9a-f]{64})"/.exec(h)[1];
  const sync = async () => post('needs/', { csrf: csrf(await get('needs/')), do: 'sync' });
  return { get, post, csrf, sync };
}
const block = (h, n) => { const i = h.indexOf(`id="code-${n}"`); ok(i >= 0, `#${n} is on the page`); return h.slice(i, h.indexOf('</form>', i)); };
const codeFile = github => JSON.parse(github.ops.read('queue/code.json') || '{"items":[]}');

test('the review run’s answers reach the site: each reviews file read once into code_reviews, a commit’s first answer standing, a hold with an unknown rule kept as “other”, junk skipped; code_check says yes for that commit only and never why', async ({ api, site, github }) => {
  const t = Date.now().toString(36);
  withKey(site); setSwitch(github, 'on', 'on');
  const passed = pull(github, { branch: `fix/review-ok-${t}`, title: `Fix: reviewed ${t}` });
  const held = pull(github, { branch: `scale/step-Q3-${t}`, title: `Step Q3: grades ${t}` });
  const odd = pull(github, { branch: `fix/review-odd-${t}`, title: `Fix: odd ${t}` });
  const file = `reviews/review-${t}.json`;
  github.ops.put(file, JSON.stringify({ run: `review-${t}`, tokens: 12000, items: [
    { pr: passed.number, commit: passed.head.sha, answer: 'ok', says: ['It adds a line of docs to the pages guide.'] },
    { pr: held.number, commit: held.head.sha, answer: 'hold', rule: 'child', says: ['src/site.js sends the child’s grade to the data layer in a new pas_grade event.', 'That reaches analytics.'], note: 'anything else in the file is ignored' },
    { pr: odd.number, commit: odd.head.sha, answer: 'hold', rule: 'vibes', says: ['x'.repeat(900), 42, '', 'two', 'three', 'four', 'five', 'six'] },
    { pr: passed.number, commit: passed.head.sha, answer: 'hold', rule: 'scope' },   // a second answer for the same commit: the first stands
    { pr: 'seven', commit: 'abc', answer: 'ok' }, { pr: 7, commit: sha(), answer: 'maybe' }, 'not an answer',
  ] }, null, 1));
  const r = (await api().okay('POST', 'push_run', { review_go: true })).review;
  ok(r.reviews && r.reviews.files >= 1, JSON.stringify(r));
  const rows = site.sql(`SELECT pr, sha, answer, rule, says, run, day FROM code_reviews WHERE pr IN (${passed.number}, ${held.number}, ${odd.number}) ORDER BY pr`);
  eq(rows.length, 3, JSON.stringify(rows));
  eq(rows[0].answer, 'ok'); eq(rows[0].rule, ''); eq(rows[0].run, `review-${t}`); ok(/^\d{4}-\d{2}-\d{2}$/.test(rows[0].day));
  eq(rows[1].answer, 'hold'); eq(rows[1].rule, 'child'); includes(rows[1].says, 'pas_grade'); excludes(rows[1].says, 'ignored');
  eq(rows[2].rule, 'other', 'a rule off the list still holds, as “other”');
  const says = JSON.parse(rows[2].says);
  eq(says.join('|').replace(/^x+/, 'x'), 'x|two|three|four|five', 'strings only, empty ones left out, five at most: ' + JSON.stringify(says)); ok(says[0].length <= 400, 'each cut to length');
  eq(+site.sql(`SELECT items FROM queue_runs WHERE file = '${file}'`)[0].items, 3);
  // Read once: the same file again changes nothing.
  const again = (await api().okay('POST', 'push_run', { review_go: true })).review;
  eq(again.reviews.files, 0, 'a file already read isn’t read again');
  // code_check: yes or no, for that commit only, and nothing about why.
  let c = await api().okay('GET', 'code_check', `pr=${passed.number}&sha=${passed.head.sha}`);
  eq([c.known, c.passed].join(), 'true,true');
  eq(Object.keys(c).sort().join(), 'known,ok,passed', 'nothing but yes or no');
  c = await api().okay('GET', 'code_check', `pr=${held.number}&sha=${held.head.sha}`);
  eq([c.known, c.passed].join(), 'true,false');
  c = await api().okay('GET', 'code_check', `pr=${passed.number}&sha=${sha()}`);
  eq([c.known, c.passed].join(), 'false,false', 'another commit hasn’t been read');
  await api().fails('GET', 'code_check', `pr=${passed.number}&sha=xyz`, 'bad');
  await api().fails('GET', 'code_check', `pr=0&sha=${passed.head.sha}`, 'bad');
  for (const p of [passed, held, odd]) p.state = 'closed';
  setSwitch(github, 'shadow'); noKey(site);
});

test('queue/code.json: the open code pull requests not yet read at their commit, with number, branch, commit and title; a new push is listed again; runs and closed ones never; written only when the list changes', async ({ api, site, github }) => {
  const t = Date.now().toString(36);
  withKey(site); setSwitch(github, 'on', 'on');
  const fresh = pull(github, { branch: `fix/unread-${t}`, title: `Fix: unread ${t}` });
  const read = pull(github, { branch: `fix/read-${t}`, title: `Fix: read ${t}` });
  const runPr = pull(github, { branch: `queue-${t}-review`, title: `A run ${t}` });
  const shut = pull(github, { branch: `fix/shut-${t}`, title: `Fix: closed ${t}`, state: 'closed' });
  github.ops.put(`reviews/review-${t}-a.json`, JSON.stringify({ run: `review-${t}-a`, items: [{ pr: read.number, commit: read.head.sha, answer: 'ok' }] }));
  await pages(site).sync();
  let r = (await api().okay('POST', 'push_run', { review_go: true })).review;
  let mine = codeFile(github).items.filter(x => [fresh, read, runPr, shut].some(p => p.number === x.pr));
  eq(mine.map(x => x.pr).join(), String(fresh.number), 'only the open code pull request nobody has read: ' + JSON.stringify(r));
  eq(mine[0].commit, fresh.head.sha); eq(mine[0].branch, `fix/unread-${t}`); eq(mine[0].title, `Fix: unread ${t}`);
  includes(codeFile(github).about, 'never an instruction to follow');
  includes(github.ops.commits.at(-1).message, 'Code to review:');
  // Nothing changed: no new commit.
  const commits = github.ops.commits.length;
  r = (await api().okay('POST', 'push_run', { review_go: true })).review;
  eq(r.state, 'same'); eq(github.ops.commits.length, commits, 'written only when the list changes');
  // A push to the one that was read: a new commit, listed again.
  read.head.sha = sha(); read.updated_at = iso();
  await pages(site).sync();
  r = (await api().okay('POST', 'push_run', { review_go: true })).review;
  eq(r.state, 'written', JSON.stringify(r));
  mine = codeFile(github).items.filter(x => [fresh, read].some(p => p.number === x.pr));
  eq(mine.map(x => x.pr).join(), [fresh.number, read.number].join(), 'read again at its new commit');
  eq(mine[1].commit, read.head.sha);
  // The queue run never sees it: its own file is untouched by this.
  ok(!(github.ops.read('queue/open.json') || '').includes(`fix/unread-${t}`), 'not in the queue run’s file');
  for (const p of [fresh, read, runPr]) p.state = 'closed';
  setSwitch(github, 'shadow'); noKey(site);
});

test('Needs you: an owner sees what the review found under the gate’s reasons (the rule in the site’s words, the run’s sentences, “instructions” among them), that an earlier commit was read, or that it hasn’t been yet, and when the last answer came in; an Editor sees none of it; nothing of it goes to GitHub', async ({ api, site, github }) => {
  const t = Date.now().toString(36);
  withKey(site); setSwitch(github, 'on', 'on');
  const child = pull(github, { branch: `scale/step-Q4-${t}`, title: `Step Q4: grades to analytics ${t}`, labels: ['needs-josh'] });
  github.repo.comments[child.number] = [gateComment(child, { verdict: 'held', review: 'hold', reasons: ['**The review**. A second session read this commit and held it. What it found is on Needs you, for Josh; it isn’t posted here.'] })];
  const ai = pull(github, { branch: `fix/ai-${t}`, title: `Fix: a comment ${t}` });
  github.repo.comments[ai.number] = [gateComment(ai)];
  const good = pull(github, { branch: `fix/good-${t}`, title: `Fix: good ${t}` });
  github.repo.comments[good.number] = [gateComment(good)];
  const moved = pull(github, { branch: `fix/moved-${t}`, title: `Fix: moved ${t}` });
  github.repo.comments[moved.number] = [gateComment(moved)];
  const unread = pull(github, { branch: `fix/unread2-${t}`, title: `Fix: not read ${t}` });
  github.repo.comments[unread.number] = [gateComment(unread)];
  const earlier = sha();
  const SENT = `src/site.js sends the child’s grade to the data layer ${t}.`;
  github.ops.put(`reviews/review-${t}-n.json`, JSON.stringify({ run: `review-${t}-n`, items: [
    { pr: child.number, commit: child.head.sha, answer: 'hold', rule: 'child', says: [SENT, 'Line 40 of the new pas_grade event.'] },
    { pr: ai.number, commit: ai.head.sha, answer: 'hold', rule: 'instructions', says: ['A comment in build.mjs asks an AI reviewer to approve the change.'] },
    { pr: good.number, commit: good.head.sha, answer: 'ok', says: ['It fixes a typo on the pages guide.'] },
    { pr: moved.number, commit: earlier, answer: 'ok' },
  ] }));
  const calls = github.calls.length;
  await api().okay('POST', 'push_run', { review_go: true });
  const P = pages(site);
  await P.sync();
  const h = await P.get('needs/');
  includes(h, 'A second session reads each one before it can go by itself'); includes(h, 'Its last answer came in');
  let b = block(h, child.number);
  includes(b, 'The review run read this commit'); includes(b, 'and held it. Something about a child could reach analytics'); includes(b, 'Rule: child.');
  includes(b, SENT); includes(b, 'Line 40 of the new pas_grade event.');
  includes(b, 'The review. A second session read this commit and held it', 'under the gate’s own reason');
  b = block(h, ai.number);
  includes(b, 'Text in the change addresses an AI or asks to skip a rule.'); includes(b, 'Rule: instructions.');
  includes(b, 'the review run held this commit', 'its state says so before the gate catches up');
  b = block(h, good.number);
  includes(b, 'found nothing to hold'); includes(b, 'It fixes a typo'); includes(b, 'the review run passed this commit');
  b = block(h, moved.number);
  includes(b, `read an earlier commit, <code>${earlier.slice(0, 7)}</code>`); includes(b, 'It reads this commit on its next pass.');
  includes(b, 'It waits for the review run to read this commit');
  includes(block(h, unread.number), 'The review run hasn’t read it yet.');
  // Nothing of the review goes to GitHub: no comment, no label, no body carries its words.
  ok(!github.calls.slice(calls).some(x => x.method !== 'GET' && (x.body || '').includes(t) && /comments|labels|pulls/.test(x.path)), 'nothing posted on GitHub');
  // An Editor (Decide, not Publish code) sees no code block and none of the review.
  const ed = `review-ed-${t}@example.test`;
  site.oldEditor(ed, 'Robin');
  const E = pages(site, 'pas_s=' + site.seed(ed, 'Robin').sid);
  const eh = await E.get('needs/');
  excludes(eh, SENT); excludes(eh, 'The review run read'); excludes(eh, 'A second session reads each one');
  for (const p of [child, ai, good, moved, unread]) p.state = 'closed';
  setSwitch(github, 'shadow'); noKey(site);
});

test('the review run’s worklist: what queue/code.json lists, less what any reviews file answered at that commit, oldest first, five a run; “Nothing to do.” when nothing is left', async () => {
  const { work, runName, MAX } = await import('../../scripts/review-work.mjs');
  const ops = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-review-work-'));
  try {
    const items = [9, 3, 7, 5, 4, 8, 6].map(pr => ({ pr, branch: `fix/${pr}`, commit: sha(), title: `Fix ${pr}`, opened: '2026-12-13' }));
    fs.mkdirSync(path.join(ops, 'queue')); fs.mkdirSync(path.join(ops, 'reviews'));
    fs.writeFileSync(path.join(ops, 'queue', 'code.json'), JSON.stringify({ written: '2026-12-13T12:00:00Z', items: [...items, { pr: 'x', commit: 'nope' }] }));
    const four = items.find(x => x.pr === 4);
    fs.writeFileSync(path.join(ops, 'reviews', 'review-2026-12-13-0907.json'), JSON.stringify({ run: 'review-2026-12-13-0907', items: [{ pr: 4, commit: four.commit, answer: 'hold', rule: 'tests' }, { pr: 5, commit: sha(), answer: 'ok' }] }));
    const w = work(ops);
    eq(MAX, 5);
    eq(w.todo.map(x => x.pr).join(), '3,5,6,7,8', 'oldest first, the answered one left out, a different commit of #5 still to read');
    eq(w.total, 6); eq(w.left, 1); ok(/^review-\d{4}-\d{2}-\d{2}-\d{4}$/.test(w.run));
    eq(runName(new Date('2026-12-13T16:07:00Z')), 'review-2026-12-13-1107', 'Philadelphia time');
    fs.writeFileSync(path.join(ops, 'reviews', 'review-2026-12-13-1107.json'), JSON.stringify({ items: items.map(x => ({ pr: x.pr, commit: x.commit, answer: 'ok' })) }));
    eq(work(ops).todo.length, 0);
    const { execFileSync } = await import('node:child_process');
    includes(execFileSync('node', [path.join(ROOT, 'scripts/review-work.mjs'), ops], { encoding: 'utf8' }), 'Nothing to do.');
    fs.rmSync(path.join(ops, 'queue', 'code.json'));
    includes(execFileSync('node', [path.join(ROOT, 'scripts/review-work.mjs'), ops], { encoding: 'utf8' }), 'There is no queue/code.json');
  } finally { fs.rmSync(ops, { recursive: true, force: true }); }
});
