// The hourly merge and code pull requests (step W1; scripts/merger.mjs): one ready code pull request an hour, alone,
// its test merge staged whole for the read-only job; merged at the commit the gate checked, keeping its title, with one
// publish; held when its build or a test fails or it no longer merges cleanly; and a second step that changes parents'
// emails left for the next day. On a small git repository against a stand-in GitHub; nothing here reaches GitHub.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { test, ok, eq, includes, ROOT } from '../lib/harness.mjs';
// A copy of the scripts with the review (step W2) off in its gate.config.json, so these tests check step W1 as built.
const reviewOff = dir => { const f = path.join(dir, 'scripts/gate.config.json'); const c = JSON.parse(fs.readFileSync(f, 'utf8')); c.code.review = false; fs.writeFileSync(f, JSON.stringify(c, null, 2) + '\n'); };

const run = promisify(execFile);
const BOT = 'github-actions[bot]';
const gh = { calls: [], pulls: new Map(), comments: new Map(), labels: new Map(), main: '' };
let server = null, origin = '', nextId = 1;
async function standin() {
  if (server) return;
  server = http.createServer((req, res) => {
    let body = ''; req.on('data', c => { body += c; });
    req.on('end', () => {
      const u = new URL(req.url, 'http://x'), p = u.pathname, data = body ? JSON.parse(body) : null;
      gh.calls.push({ method: req.method, path: p, body: data });
      const json = (code, o) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
      const withLabels = pr => ({ ...pr, labels: [...(gh.labels.get(pr.number) || [])].map(name => ({ name })) });
      let m;
      if (req.method === 'GET' && p === '/repos/o/r/pulls') return json(200, [...gh.pulls.values()].filter(x => u.searchParams.get('state') === 'all' || x.state === u.searchParams.get('state')).map(withLabels));
      if (req.method === 'GET' && (m = /^\/repos\/o\/r\/pulls\/(\d+)$/.exec(p))) return json(200, withLabels(gh.pulls.get(+m[1])));
      if (req.method === 'PUT' && (m = /^\/repos\/o\/r\/pulls\/(\d+)\/merge$/.exec(p))) { const pr = gh.pulls.get(+m[1]); if (pr.head.sha !== data.sha) return json(409, {}); pr.state = 'closed'; pr.merged_at = new Date().toISOString(); return json(200, { merged: true }); }
      if ((m = /^\/repos\/o\/r\/issues\/(\d+)\/comments$/.exec(p))) {
        const list = gh.comments.get(+m[1]) || [];
        if (req.method === 'GET') return json(200, list);
        const c = { id: nextId++, user: { login: BOT }, body: data.body }; list.push(c); gh.comments.set(+m[1], list); return json(201, c);
      }
      if (req.method === 'PATCH' && (m = /^\/repos\/o\/r\/issues\/comments\/(\d+)$/.exec(p))) { for (const list of gh.comments.values()) for (const c of list) if (c.id === +m[1]) c.body = data.body; return json(200, {}); }
      if (req.method === 'POST' && (m = /^\/repos\/o\/r\/issues\/(\d+)\/labels$/.exec(p))) { const s = gh.labels.get(+m[1]) || new Set(); for (const l of data.labels) s.add(l); gh.labels.set(+m[1], s); return json(200, []); }
      if (req.method === 'DELETE' && (m = /^\/repos\/o\/r\/issues\/(\d+)\/labels\/(.+)$/.exec(p))) { const s = gh.labels.get(+m[1]); const name = decodeURIComponent(m[2]); if (!s || !s.has(name)) return json(404, {}); s.delete(name); return json(200, []); }
      if (req.method === 'GET' && p === '/repos/o/r/git/ref/heads/main') return json(200, { object: { sha: gh.main } });
      if (req.method === 'POST' && /\/dispatches$/.test(p)) { res.writeHead(204); return res.end(); }
      return json(404, { message: 'Not Found' });
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  server.unref();
  origin = `http://127.0.0.1:${server.address().port}`;
}
const codeMeta = (head, over = {}) => ({ kind: 'code', verdict: 'publish', mode: 'on', head, tests: 'passed', branch: 'x', changes: 1, files: 1, added: 1, removed: 0, listings: 0, publish: 0, held: 0, whole: 0, ...over });
const codeBody = m => `<!-- pas-gate ${JSON.stringify(m)} -->\n### Autopilot gate: code, nothing on the hold list.\n_Code merges by itself is on: this merges at the next hourly merge, by itself, after its test merge with main is built and tested once more._\n\n**What it touches**\n- Docs: \`docs/a.md\`\n`;
const calls = (method, re) => gh.calls.filter(c => c.method === method && re.test(c.path));

test('the hourly merge and code: one ready code pull request an hour, alone and before the runs’ data, staged whole; a failed test holds it; a pass merges it at the commit checked with its own title and one publish; a conflict is held; and with code off it is left alone', async () => {
  await standin();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-merge-code-'));
  const work = path.join(tmp, 'work'), bare = path.join(tmp, 'origin.git'), mainco = path.join(tmp, 'main'), stage = path.join(tmp, 'stage');
  const env = { ...process.env, GATE_API: origin, GATE_REPO: 'o/r', GITHUB_TOKEN: 'test-token', GITHUB_OUTPUT: path.join(tmp, 'out.txt'), GATE_TODAY: '2026-12-14', GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.test', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.test' };
  const g = (...a) => execFileSync('git', a, { cwd: work, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const writeIn = (f, t) => { fs.mkdirSync(path.dirname(path.join(work, f)), { recursive: true }); fs.writeFileSync(path.join(work, f), t); };
  const merger = (...a) => run('node', [path.join(mainco, 'scripts/merger.mjs'), ...a], { cwd: mainco, env, encoding: 'utf8', maxBuffer: 64e6 });
  const outputs = () => Object.fromEntries(fs.readFileSync(env.GITHUB_OUTPUT, 'utf8').trim().split('\n').filter(Boolean).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
  try {
    fs.mkdirSync(work);
    fs.cpSync(path.join(ROOT, 'scripts'), path.join(work, 'scripts'), { recursive: true });
    reviewOff(work);   // step W1's own behaviour; the review (step W2) is in 56-gate-code-review.mjs
    writeIn('data/programs.json', JSON.stringify([{ id: 'alpha', name: 'Alpha', hours: '3:00 to 6:00 pm' }], null, 2) + '\n');
    writeIn('data/autopilot.json', JSON.stringify({ mode: 'on', code: 'on' }));
    writeIn('docs/a.md', '# A\n'); writeIn('docs/b.md', '# B\n');
    execFileSync('git', ['init', '-q', '--bare', bare]);
    g('init', '-q', '-b', 'main'); g('add', '-A'); g('commit', '-q', '-m', 'main'); g('remote', 'add', 'origin', 'file://' + bare); g('push', '-q', 'origin', 'main');
    gh.main = g('rev-parse', 'HEAD');
    const pr = (n, branch, title, change, { ready = true, mergeable = true } = {}) => {
      g('checkout', '-q', '-b', branch, 'main'); change(); g('add', '-A'); g('commit', '-q', '-m', branch); g('push', '-q', 'origin', branch);
      const head = g('rev-parse', 'HEAD');
      g('checkout', '-q', '--detach', 'main'); g('merge', '-q', '--no-ff', '--no-edit', branch); g('push', '-q', 'origin', `HEAD:refs/pull/${n}/merge`); g('checkout', '-q', 'main');
      gh.pulls.set(n, { number: n, state: 'open', title, mergeable, user: { login: 'shwamansilverbauer' }, head: { ref: branch, sha: head, repo: { full_name: 'o/r' } }, base: { ref: 'main', repo: { full_name: 'o/r' } } });
      gh.labels.set(n, new Set(ready ? ['autopilot-ready'] : []));
      gh.comments.set(n, [{ id: nextId++, user: { login: BOT }, body: isRun(branch) ? `<!-- pas-gate ${JSON.stringify({ verdict: 'publish', mode: 'on', head, tests: 'passed' })} -->` : codeBody(codeMeta(head)) }]);
      return head;
    };
    const isRun = b => b.startsWith('queue-');
    const h1 = pr(1, 'fix/docs-a', 'Fix: the A docs', () => writeIn('docs/a.md', '# A, better\n'));
    pr(2, 'fix/docs-b', 'Fix: the B docs', () => writeIn('docs/b.md', '# B, better\n'));
    pr(3, 'queue-2026-12-14-1435', 'Queue run', () => writeIn('data/programs.json', JSON.stringify([{ id: 'alpha', name: 'Alpha', hours: '3:00 to 6:30 pm' }], null, 2) + '\n'));
    execFileSync('git', ['clone', '-q', '--depth', '1', '--branch', 'main', 'file://' + bare, mainco]);

    // The stage: #1 alone, its whole test merge; #2 next hour; the run's data waits for an hour with no code.
    fs.writeFileSync(env.GITHUB_OUTPUT, '');
    let r = await merger('--stage', stage);
    let out = outputs(), batch = JSON.parse(out.batch);
    eq(batch.kind, 'code', r.stdout); eq(batch.prs.map(p => p.n).join(','), '1'); eq(batch.prs[0].head, h1); eq(out.code, 'on'); eq(out.skip, 'false');
    eq(fs.readFileSync(path.join(stage, 'docs/a.md'), 'utf8'), '# A, better\n', 'its own files, to build and test');
    ok(fs.existsSync(path.join(stage, 'scripts/merger.mjs')), 'and everything else in its test merge');
    const d2 = batch.dropped.find(d => d.n === 2);
    eq(d2.act, 'wait'); includes(d2.why, 'one code pull request an hour');
    ok(!batch.prs.some(p => p.n === 3), 'the run waits: code goes alone');

    // The build or a test failed on today's main: held for Josh, with the reason in the gate's comment.
    env.BATCH = out.batch; gh.calls.length = 0;
    await merger('--merge', '--tests', 'failed');
    eq(calls('PUT', /\/merge$/).length, 0, 'nothing merged');
    ok(gh.labels.get(1).has('needs-josh') && !gh.labels.get(1).has('autopilot-ready'), 'held');
    const held = gh.comments.get(1)[0].body;
    includes(held, 'Held at the hourly merge, for Josh'); includes(held, 'code, held at the hourly merge'); includes(held, '"verdict":"held"');
    ok(gh.labels.get(2).has('autopilot-ready'), '#2 keeps its label for next hour');

    // It passed: merged at the commit checked, keeping its title, and one publish.
    gh.labels.set(1, new Set(['autopilot-ready'])); gh.comments.set(1, [{ id: nextId++, user: { login: BOT }, body: codeBody(codeMeta(h1)) }]);
    gh.calls.length = 0;
    r = await merger('--merge', '--tests', 'passed');
    const merges = calls('PUT', /\/merge$/);
    eq(merges.length, 1, r.stdout); eq(merges[0].path, '/repos/o/r/pulls/1/merge'); eq(merges[0].body.sha, h1); eq(merges[0].body.merge_method, 'squash');
    eq(merges[0].body.commit_title, 'Fix: the A docs (#1)', 'its own title');
    eq(calls('POST', /publish\.yml\/dispatches$/).length, 1, 'one publish');

    // main moved while it was tested: nothing this hour.
    gh.pulls.get(1).state = 'open'; gh.main = 'a'.repeat(40); gh.calls.length = 0;
    r = await merger('--merge', '--tests', 'passed');
    eq(calls('PUT', /\/merge$/).length, 0); includes(r.stdout, 'main moved');
    gh.main = batch.base; gh.pulls.get(1).state = 'closed';

    // A conflict: held, for a session to bring it up to date.
    gh.pulls.get(2).mergeable = false;
    fs.writeFileSync(env.GITHUB_OUTPUT, '');
    await merger('--stage', stage);
    out = outputs(); batch = JSON.parse(out.batch);
    const d = batch.dropped.find(x => x.n === 2);
    eq(d.act, 'hold'); includes(d.why, 'no longer merges cleanly');
    gh.pulls.get(2).mergeable = true;

    // Code off: the hourly merge leaves code alone (labels too), and the runs' data goes as before.
    fs.writeFileSync(path.join(mainco, 'data/autopilot.json'), JSON.stringify({ mode: 'on', code: 'off' }));
    gh.labels.set(2, new Set(['autopilot-ready']));
    fs.writeFileSync(env.GITHUB_OUTPUT, ''); gh.calls.length = 0;
    r = await merger('--stage', stage);
    out = outputs(); batch = JSON.parse(out.batch);
    eq(batch.kind, 'data', r.stdout); eq(batch.prs.map(p => p.n).join(','), '3', 'the run’s data');
    ok(!batch.dropped.some(x => x.n === 2), 'code is neither taken nor touched while it is off');
    env.BATCH = out.batch;
    await merger('--merge', '--tests', 'passed');
    ok(!calls('DELETE', /\/issues\/2\/labels\//).length, 'its label stays');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); delete env.BATCH; }
});

test('two steps that change what parents are emailed never merge on the same day: the second waits for tomorrow (New York), whatever its label', async () => {
  await standin();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-merge-email-'));
  const work = path.join(tmp, 'work'), bare = path.join(tmp, 'origin.git'), mainco = path.join(tmp, 'main'), stage = path.join(tmp, 'stage');
  const env = { ...process.env, GATE_API: origin, GATE_REPO: 'o/r', GITHUB_TOKEN: 'test-token', GITHUB_OUTPUT: path.join(tmp, 'out.txt'), GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.test', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.test' };
  delete env.GATE_TODAY;
  const g = (...a) => execFileSync('git', a, { cwd: work, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const writeIn = (f, t) => { fs.mkdirSync(path.dirname(path.join(work, f)), { recursive: true }); fs.writeFileSync(path.join(work, f), t); };
  const outputs = () => Object.fromEntries(fs.readFileSync(env.GITHUB_OUTPUT, 'utf8').trim().split('\n').filter(Boolean).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
  const stageOn = async day => { fs.writeFileSync(env.GITHUB_OUTPUT, ''); const r = await run('node', [path.join(mainco, 'scripts/merger.mjs'), '--stage', stage], { cwd: mainco, env: { ...env, PAS_TODAY: day }, encoding: 'utf8' }); return { r, batch: JSON.parse(outputs().batch) }; };
  try {
    gh.pulls.clear(); gh.labels.clear(); gh.comments.clear();
    fs.mkdirSync(work);
    fs.cpSync(path.join(ROOT, 'scripts'), path.join(work, 'scripts'), { recursive: true });
    reviewOff(work);   // step W1's own behaviour; the review (step W2) is in 56-gate-code-review.mjs
    writeIn('data/autopilot.json', JSON.stringify({ mode: 'off', code: 'on' })); writeIn('docs/m.md', '# M\n');
    execFileSync('git', ['init', '-q', '--bare', bare]);
    g('init', '-q', '-b', 'main'); g('add', '-A'); g('commit', '-q', '-m', 'main'); g('remote', 'add', 'origin', 'file://' + bare); g('push', '-q', 'origin', 'main');
    gh.main = g('rev-parse', 'HEAD');
    g('checkout', '-q', '-b', 'scale/step-M2-fields'); writeIn('docs/m.md', '# M2\n'); g('commit', '-q', '-am', 'M2'); g('push', '-q', 'origin', 'scale/step-M2-fields');
    const head = g('rev-parse', 'HEAD');
    g('checkout', '-q', '--detach', 'main'); g('merge', '-q', '--no-ff', '--no-edit', 'scale/step-M2-fields'); g('push', '-q', 'origin', 'HEAD:refs/pull/20/merge'); g('checkout', '-q', 'main');
    execFileSync('git', ['clone', '-q', '--depth', '1', '--branch', 'main', 'file://' + bare, mainco]);
    gh.pulls.set(20, { number: 20, state: 'open', title: 'Step M2: more of the listing in the manager’s tools', mergeable: true, user: { login: 'shwamansilverbauer' }, head: { ref: 'scale/step-M2-fields', sha: head, repo: { full_name: 'o/r' } }, base: { ref: 'main', repo: { full_name: 'o/r' } } });
    gh.labels.set(20, new Set(['autopilot-ready']));
    gh.comments.set(20, [{ id: nextId++, user: { login: BOT }, body: codeBody(codeMeta(head)) }]);
    // Step P8 merged at 9 pm New York on December 14 (2 am UTC on the 15th).
    gh.pulls.set(19, { number: 19, state: 'closed', title: 'Step P8: closures and surprise early dismissals', merged_at: '2026-12-15T02:00:00Z', user: { login: 'shwamansilverbauer' }, head: { ref: 'scale/step-P8-closures', sha: 'b'.repeat(40), repo: { full_name: 'o/r' } }, base: { ref: 'main', repo: { full_name: 'o/r' } } });
    let { r, batch } = await stageOn('2026-12-14');
    eq(batch.prs.length, 0, r.stdout);
    const d = batch.dropped.find(x => x.n === 20);
    eq(d.act, 'wait'); includes(d.why, 'Step M2 changes what parents are emailed'); includes(d.why, '#19'); includes(d.why, 'goes tomorrow');
    ({ r, batch } = await stageOn('2026-12-15'));
    eq(batch.kind, 'code', r.stdout); eq(batch.prs.map(p => p.n).join(','), '20', 'the next day it goes');
    // A step that doesn't change parents' emails isn't held back by one that did.
    gh.pulls.get(20).title = 'Step A3: who’s claimed';
    ({ batch } = await stageOn('2026-12-14'));
    eq(batch.prs.map(p => p.n).join(','), '20');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
