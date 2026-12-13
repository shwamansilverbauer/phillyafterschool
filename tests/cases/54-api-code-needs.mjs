// Code pull requests on the owner's pages (step W1): "Code waiting for you" on Needs you with Approve and Decline,
// "Code merges by itself" beside the autopilot's switch, code merges on the log with Undo, Publish code an owner's
// alone, the morning summary's line, and one notification for each held code pull request. Against the stand-in
// GitHub and the stand-in push service; nothing here reaches GitHub or a phone.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test, ok, eq, includes, excludes, matches, someone } from '../lib/harness.mjs';

const REPO = 'shwamansilverbauer/phillyafterschool';
const fakeKey = () => ['github', 'pat', 'c'.repeat(48)].join('_');   // key-shaped, made here: nothing in the repository looks like a token
const withKey = site => fs.writeFileSync(path.join(site.dir, 'phillyafterschool-github.key'), fakeKey() + '\n');
const noKey = site => { for (const f of ['phillyafterschool-github.key', 'phillyafterschool-github-check.json']) fs.rmSync(path.join(site.dir, f), { force: true }); };
const form = o => new URLSearchParams(o).toString();
const sha = () => crypto.randomBytes(20).toString('hex');
const iso = (msAgo = 0) => new Date(Date.now() - msAgo).toISOString().replace(/\.\d+Z$/, 'Z');
const ABOUT = 'The autopilot switch, read by .github/workflows/autopilot.yml from main. Only the owner changes it.';
const setSwitch = (github, mode, code) => github.repo.put('data/autopilot.json', JSON.stringify({ about: ABOUT, mode, ...(code ? { code } : {}) }, null, 2) + '\n');
let next = 2400;
function pull(github, { branch, title, labels = [], merged = null, byHand = false, created = 3600e3 }) {
  const number = next++;
  const p = { number, title, state: merged !== null ? 'closed' : 'open', merged: merged !== null, merged_at: merged !== null ? iso(merged) : null, closed_at: merged !== null ? iso(merged) : null,
    merge_commit_sha: merged !== null ? sha() : null, merged_by: merged !== null ? { login: byHand ? 'shwamansilverbauer' : 'github-actions[bot]' } : null, node_id: 'PR_kw' + number,
    user: { login: 'shwamansilverbauer' }, labels: labels.map(name => ({ name })), created_at: iso(created), updated_at: iso(), mergeable: true,
    head: { ref: branch, sha: sha(), repo: { full_name: REPO } }, base: { ref: 'main', repo: { full_name: REPO } } };
  github.pulls[number] = p;
  return p;
}
// The gate's comment on a code pull request, as scripts/gate.mjs writes it (codeComment()).
const codeComment = (p, { verdict = 'publish', tests = 'passed', mode = 'on', reasons = [] } = {}) => ({ id: next++, user: { login: 'github-actions[bot]' }, created_at: iso(), updated_at: iso(),
  body: `<!-- pas-gate ${JSON.stringify({ kind: 'code', verdict, mode, head: p.head.sha, tests, branch: p.head.ref, step: '', changes: 4, files: 4, added: 120, removed: 7, listings: 0, publish: 0, held: reasons.length, whole: 0 })} -->\n### Autopilot gate: ${verdict === 'held' ? 'code, held for Josh' : 'code, nothing on the hold list.'}\n` +
    (reasons.length ? `\n**Held, and why**\n${reasons.map(r => `- ${r}`).join('\n')}\n` : '') + `\n**What it touches**\n- Docs: \`docs/pages.md\`\n\n<sub>Checks: tests ✓.</sub>\n` });
function pages(site, cookie = site.adminCookie()) {
  const get = async rel => (await fetch(`${site.base}/edit/${rel}`, { headers: { Cookie: cookie }, redirect: 'manual' })).text();
  const post = async (rel, fields) => { const r = await fetch(`${site.base}/edit/${rel}`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: form(fields), redirect: 'manual' }); return { status: r.status, said: decodeURIComponent((r.headers.get('location') || '').replace(/^.*?said=/, '').replace(/#.*$/, '')), location: r.headers.get('location') || '' }; };
  const csrf = h => /name="csrf" value="([0-9a-f]{64})"/.exec(h)[1];
  const sync = async (rel = 'needs/') => post(rel, { csrf: csrf(await get(rel)), do: 'sync' });
  return { get, post, csrf, sync };
}

test('Code waiting for you: every open code pull request for an owner, held first with the gate’s reasons, one going by itself saying so; Approve merges the commit shown with its own title, refused for one that moved or whose tests didn’t pass; Decline closes', async ({ site, github }) => {
  const t = Date.now().toString(36);
  withKey(site); setSwitch(github, 'on', 'on');
  const going = pull(github, { branch: `fix/safe-${t}`, title: `Fix: safe ${t}`, labels: ['autopilot-ready'], created: 2 * 3600e3 });
  github.repo.comments[going.number] = [codeComment(going)];
  const held = pull(github, { branch: `scale/step-Q1-${t}`, title: `Step Q1: risky ${t}`, labels: ['needs-josh'] });
  github.repo.comments[held.number] = [codeComment(held, { verdict: 'held', reasons: ['**Money**: `stripe_apply` in `src/server/groups-api.php`. A mistake charges someone, or gives away what is sold.'] })];
  const untested = pull(github, { branch: `fix/untested-${t}`, title: `Fix: untested ${t}` });
  github.repo.comments[untested.number] = [codeComment(untested, { tests: 'skipped' })];
  const runPr = pull(github, { branch: `queue-${t}-code`, title: `A run ${t}`, labels: ['needs-josh'] });
  const { get, post, csrf, sync } = pages(site);
  await sync();
  let h = await get('needs/');
  includes(h, 'Code merges by itself: on');
  const block = h.slice(h.indexOf('id="code"'), h.indexOf('Pull requests from the runs'));
  includes(block, 'Code waiting for you (');
  ok(block.indexOf(`Step Q1: risky ${t}`) >= 0 && block.indexOf(`Step Q1: risky ${t}`) < block.indexOf(`Fix: safe ${t}`), 'the held one first');
  includes(block, 'Held for you.'); includes(block, 'Money: stripe_apply in src/server/groups-api.php. A mistake charges someone');
  includes(block, 'Going by itself at the next hourly merge.');
  includes(block, 'Its tests haven’t passed on this commit yet');
  includes(block, '4 files, +120 −7'); includes(block, `https://github.com/${REPO}/pull/${held.number}`);
  excludes(block, `A run ${t}`, 'a run isn’t code');
  const c = csrf(h);
  let r = await post('needs/', { csrf: c, do: 'code_approve', pr: going.number, head: sha() });
  includes(r.said, 'has changed since'); eq(github.repo.merges.filter(m => m.pr === going.number).length, 0);
  r = await post('needs/', { csrf: c, do: 'code_approve', pr: untested.number, head: untested.head.sha });
  includes(r.said, 'tests haven’t passed'); eq(github.repo.merges.filter(m => m.pr === untested.number).length, 0);
  r = await post('needs/', { csrf: c, do: 'code_approve', pr: runPr.number, head: runPr.head.sha });
  includes(r.said, 'isn’t a code pull request');
  // Josh in a hurry: Approve on one going by itself merges it now, the commit shown, keeping its title.
  r = await post('needs/', { csrf: c, do: 'code_approve', pr: going.number, head: going.head.sha });
  includes(r.said, `Merged #${going.number}`);
  const m = github.repo.merges.at(-1);
  eq(m.pr, going.number); eq(m.sha, going.head.sha); eq(m.merge_method, 'squash'); eq(m.commit_title, `Fix: safe ${t} (#${going.number})`);
  excludes(m.commit_message, 'Josh', 'no personal name in the commit');
  r = await post('needs/', { csrf: c, do: 'code_decline', pr: held.number });
  includes(r.said, `Closed #${held.number}`); eq(github.pulls[held.number].state, 'closed'); ok(!github.pulls[held.number].merged);
  h = await get('needs/');
  excludes(h, `Fix: safe ${t}`); excludes(h, `Step Q1: risky ${t}`);
  github.pulls[untested.number].state = 'closed'; github.pulls[runPr.number].state = 'closed';
  setSwitch(github, 'shadow'); noKey(site);
});

test('Code merges by itself: off and on from Needs you, one commit to data/autopilot.json keeping the runs’ mode and the about line, and the runs’ switch keeping it after; Switches only', async ({ site, github }) => {
  withKey(site); setSwitch(github, 'on');
  const { get, post, csrf, sync } = pages(site);
  await sync();
  let h = await get('needs/');
  includes(h, 'Code merges by itself: off'); includes(h, 'Every one waits for your Approve');
  const c = csrf(h), before = github.repo.commits.length;
  let r = await post('needs/', { csrf: c, do: 'code_mode', to: 'on' });
  includes(r.said, 'Code merges by itself');
  eq(github.repo.commits.length, before + 1);
  const commit = github.repo.commits.at(-1);
  eq(commit.path, 'data/autopilot.json'); eq(commit.branch, 'main'); includes(commit.message, '[skip ci]'); includes(commit.message, 'Code merges by itself: off to on');
  eq(github.repo.read('data/autopilot.json'), JSON.stringify({ about: ABOUT, mode: 'on', code: 'on' }, null, 2) + '\n', 'the about line and the runs’ mode kept, code on');
  includes(await get('needs/'), 'Code merges by itself: on');
  r = await post('needs/', { csrf: c, do: 'switch', to: 'shadow' });
  eq(JSON.parse(github.repo.read('data/autopilot.json')).code, 'on', 'the runs’ switch keeps the code mode');
  r = await post('needs/', { csrf: c, do: 'code_mode', to: 'sideways' });
  includes(r.said, 'either on or off');
  r = await post('needs/', { csrf: c, do: 'code_mode', to: 'off' });
  eq(JSON.parse(github.repo.read('data/autopilot.json')).code, 'off');
  setSwitch(github, 'shadow'); noKey(site);
});

test('Publish code is an owner’s alone: until step A5 nobody else has Publish, so an Editor (Decide) stands in for “someone without it”: no code block, and Approve, Decline, Undo and the code switch refused on the server; People says it is for owners', async ({ site, github }) => {
  const t = Date.now().toString(36);
  withKey(site); setSwitch(github, 'on', 'on');
  const open = pull(github, { branch: `fix/ed-${t}`, title: `Fix: for an editor ${t}`, labels: ['needs-josh'] });
  github.repo.comments[open.number] = [codeComment(open, { verdict: 'held', reasons: ['**A test**: `tests/cases/01-build.mjs` changed.'] })];
  const merged = pull(github, { branch: `fix/ed-merged-${t}`, title: `Fix: merged for an editor ${t}`, merged: 3600e3 });
  await pages(site).sync(); await pages(site).sync('autopilot/');
  const ed = `code-ed-${t}@example.test`;
  site.oldEditor(ed, 'Robin');
  const E = pages(site, 'pas_s=' + site.seed(ed, 'Robin').sid);
  const h = await E.get('needs/');
  excludes(h, 'Code waiting for you'); excludes(h, `Fix: for an editor ${t}`); excludes(h, 'value="code_approve"'); excludes(h, 'value="code_mode"');
  const c = E.csrf(h);
  includes((await E.post('needs/', { csrf: c, do: 'code_approve', pr: open.number, head: open.head.sha })).said, 'can’t approve or decline a code pull request');
  includes((await E.post('needs/', { csrf: c, do: 'code_decline', pr: open.number })).said, 'can’t approve or decline a code pull request');
  includes((await E.post('needs/', { csrf: c, do: 'code_mode', to: 'off' })).said, 'can’t change the autopilot');
  eq(github.pulls[open.number].state, 'open', 'nothing changed');
  const log = await E.get('autopilot/');
  includes(log, `Fix: merged for an editor ${t}`, 'the log shows code merges to anyone who opens it'); excludes(log, `?confirm=${merged.number}`);
  includes((await E.post('autopilot/', { csrf: E.csrf(log), do: 'undo', pr: merged.number })).said, 'can’t undo a code merge');
  const people = await pages(site).get('people/');
  includes(people, '<b>Publish code</b>'); includes(people, 'Owners only.');
  github.pulls[open.number].state = 'closed';
  setSwitch(github, 'shadow'); noKey(site);
});

test('the log: a code merge by its title, by the hourly merge or by a person, with no evidence to read, and Undo for an owner', async ({ site, github }) => {
  const t = Date.now().toString(36);
  withKey(site); setSwitch(github, 'on', 'on');
  const byBot = pull(github, { branch: `fix/log-${t}`, title: `Fix: logged ${t}`, merged: 2 * 3600e3 });
  const byHand = pull(github, { branch: `fix/log-hand-${t}`, title: `Fix: by hand ${t}`, merged: 3600e3, byHand: true });
  const { get, post, csrf, sync } = pages(site);
  await sync('autopilot/');
  let h = await get('autopilot/');
  const item = n => { const i = h.indexOf(`id="pr-${n}"`); return h.slice(i, h.indexOf('</div>', i)); };
  includes(item(byBot.number), 'Code</span>'); includes(item(byBot.number), 'by the hourly merge'); includes(item(byBot.number), 'A code change');
  includes(item(byHand.number), 'by a person'); excludes(item(byHand.number), 'No evidence file');
  h = await get(`autopilot/?confirm=${byBot.number}`);
  includes(h, `Undo #${byBot.number}?`);
  const r = await post('autopilot/', { csrf: csrf(h), do: 'undo', pr: byBot.number });
  includes(r.said, 'Undone:');
  const revert = Object.values(github.pulls).find(p => p.head && p.head.ref === `revert-${byBot.number}-fix/log-${t}`);
  ok(revert && revert.merged, 'GitHub made the revert and it was merged');
  setSwitch(github, 'shadow'); noKey(site);
});

test('the morning summary’s line for code: what merged yesterday by title, and what waits with how long the oldest has; code isn’t in the runs’ list; and a held code pull request is pushed to the owner once', async ({ api, site, github, mail, push, standin }) => {
  const t = Date.now().toString(36);
  withKey(site); setSwitch(github, 'on', 'on');
  const admin = api().as(site.admins[0], 'Admin');
  const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
  await admin.okay('POST', 'push_on', { endpoint: `${standin.base}/push/code-${t}`, p256dh: ecdh.getPublicKey().toString('base64url'), auth: crypto.randomBytes(16).toString('base64url') });
  const merged = pull(github, { branch: `fix/sum-${t}`, title: `Fix: merged ${t}`, merged: 60e3 });
  const waits = pull(github, { branch: `fix/sum-wait-${t}`, title: `Step Q2: waits ${t}`, labels: ['needs-josh'], created: 3 * 86400e3 });
  github.repo.comments[waits.number] = [codeComment(waits, { verdict: 'held', reasons: ['**Who gets in**: `edit_can` in `build.mjs`.'] })];
  await pages(site).sync();
  // One notification for each held code pull request, once.
  const mine = () => push.posts.filter(x => x.path.endsWith(`/code-${t}`)).length;   // this test's own device; other tests may have left the owner others
  const w = (await api().okay('POST', 'push_run', { code_go: true })).code;
  ok(w.told >= 1, JSON.stringify(w)); eq(mine(), w.told, 'one notification on the owner’s device for each');
  ok(+site.sql(`SELECT told FROM ap_prs WHERE pr = ${waits.number}`)[0].told > 0, 'marked as told');
  const again = (await api().okay('POST', 'push_run', { code_go: true })).code;
  eq(again.told, 0, 'once only'); eq(mine(), w.told);
  // The summary: one line for code.
  const tomorrow = new Date(Date.now() + 864e5).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
  site.unmeta('summary_day');
  mail.clear();
  const s = (await api().okay('POST', 'push_run', { summary_go: true, summary_mode: 'on', summary_today: tomorrow, summary_clock: '07:45' })).summary;
  eq(s.state, 'sent', JSON.stringify(s));
  const m = await mail.waitFor('contact@phillyafterschool.org', /this morning/);
  matches(m.TextBody, new RegExp(`Code: \\d+ merged yesterday \\([^)]*#${merged.number} Fix: merged ${t}[^)]*\\); \\d+ waiting for you, the oldest for \\d+ days\\.`));
  includes(m.TextBody, '/edit/needs/#code');
  excludes(m.TextBody, `#${merged.number} Fix: merged ${t}, merged by`, 'code isn’t listed with the runs');
  matches(m.TextBody, /\d+ code pull requests?/);
  github.pulls[waits.number].state = 'closed';
  await admin.okay('POST', 'push_off', { all: true });
  setSwitch(github, 'shadow'); noKey(site);
});
