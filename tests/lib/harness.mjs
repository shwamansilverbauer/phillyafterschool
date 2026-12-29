// The test harness: a copy of the site built for one fixed day, served by PHP's own server on this machine, with
// stand-ins for the services the site talks to (the mail service, Google's sign-in check, the push services).
// Nothing here touches the live site. See tests/README.md.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

// The day the site is built for and the browser's clock is set to: a Monday in the school year the data describes.
// Move it (one place) when the data moves to a new school year, and keep it a Monday so "this week" is a school week.
export const TODAY = '2026-11-09';
export const NOW = new Date(TODAY + 'T15:00:00-05:00');   // 3pm Philadelphia time on that day

// ---------- the test registry ----------
const tests = [];
let currentFile = '';
export function setFile(f) { currentFile = f; }
export function test(name, fn, opts = {}) { tests.push({ name, fn, file: currentFile, ...opts }); }
export function allTests() { return tests; }

// ---------- tiny assertions ----------
export class Failure extends Error { constructor(msg) { super(msg); this.name = 'Failure'; } }
export const ok = (v, msg = 'expected a truthy value') => { if (!v) throw new Failure(msg); };
export const eq = (a, b, msg = '') => { if (a !== b) throw new Failure(`${msg ? msg + ': ' : ''}expected ${show(b)}, got ${show(a)}`); };
export const deepEq = (a, b, msg = '') => { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw new Failure(`${msg ? msg + ': ' : ''}expected ${y}, got ${x}`); };
export const includes = (hay, needle, msg = '') => { if (!(typeof hay === 'string' ? hay.includes(needle) : Array.isArray(hay) && hay.includes(needle))) throw new Failure(`${msg ? msg + ': ' : ''}expected ${show(hay).slice(0, 300)} to include ${show(needle)}`); };
export const excludes = (hay, needle, msg = '') => { if (typeof hay === 'string' ? hay.includes(needle) : Array.isArray(hay) && hay.includes(needle)) throw new Failure(`${msg ? msg + ': ' : ''}expected ${show(hay).slice(0, 300)} not to include ${show(needle)}`); };
export const matches = (s, re, msg = '') => { if (!re.test(s)) throw new Failure(`${msg ? msg + ': ' : ''}expected ${show(s).slice(0, 300)} to match ${re}`); };
const show = v => typeof v === 'string' ? JSON.stringify(v) : JSON.stringify(v) ?? String(v);

// ---------- a free port ----------
export const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); s.on('error', rej); });

// ---------- the stand-in for the outside world ----------
// One small HTTP server plays every service the site posts to:
//   /postmark        what the site would email (Postmark's API shape); tests read it back from `mail.messages`
//   /tokeninfo       Google's check of a sign-in credential; a test registers a credential with `google.allow()`
//   /push/...        a browser's notification service; what the site posts lands in `push.posts`
//   /github/...      GitHub's API: the key check, the private "-backups" and "-ops" repositories, pull requests
export async function startStandin() {
  const mail = { messages: [], clear() { this.messages.length = 0; },
    // The newest message to an address, waiting a little for it to arrive.
    async waitFor(to, re = null, ms = 4000) {
      const until = Date.now() + ms;
      for (;;) {
        const m = [...this.messages].reverse().find(x => x.To.toLowerCase() === to.toLowerCase() && (!re || re.test(x.Subject)));
        if (m) return m;
        if (Date.now() > until) throw new Failure(`no email to ${to}${re ? ' matching ' + re : ''} (${this.messages.length} sent in all)`);
        await sleep(50);
      }
    },
    to(addr) { return this.messages.filter(x => x.To.toLowerCase() === addr.toLowerCase()); },
  };
  const google = { tokens: new Map(), allow(credential, claims) { this.tokens.set(credential, claims); } };
  const push = { posts: [] };
  const github = { calls: [], expires: '', refuse: false };   // a test can set when the key "runs out", or have the key refused
  // A private "-backups" repository, for the copy off the host: a small git store (blobs, trees, commits, main),
  // started with one commit as GitHub's "Add a README file" does. github.backup.file(path) reads main.
  const gid = () => crypto.randomBytes(20).toString('hex');
  const bk = { blobs: new Map(), trees: new Map(), commits: new Map(), main: '', noAccess: false };
  { const t = gid(), c = gid(); bk.trees.set(t, new Map()); bk.commits.set(c, { tree: t, parents: [], message: 'Initial commit' }); bk.main = c; }
  bk.file = p => { const sha = bk.trees.get(bk.commits.get(bk.main).tree).get(p); return sha ? bk.blobs.get(sha) : null; };
  bk.log = () => { const out = []; for (let c = bk.main; c; c = (bk.commits.get(c).parents || [])[0]) out.push(bk.commits.get(c).message); return out; };
  github.backup = bk;
  // The private "-ops" repository, for the queue: files by path through the contents API (GET a file or a folder, PUT
  // a file with the sha it replaces), each PUT one commit. A test puts a run's outcome file in with ops.put(path, text).
  const ops = { files: new Map(), commits: [], noAccess: false,
    put(p, text, message = 'test') { const sha = gid(); this.files.set(p, { text: Buffer.from(text), sha }); this.commits.push({ path: p, message }); return sha; },
    read(p) { const f = this.files.get(p); return f ? f.text.toString() : null; } };
  github.ops = ops;
  // Pull requests on the main repository, as GET /repos/o/r/pulls/<n> answers: a test sets github.pulls[n] =
  // { state, merged, merged_at }. One that isn't set answers as open.
  github.pulls = {};
  // The public repository itself, for the Needs-you page, the autopilot log and the morning summary. A pull request
  // with a head (a whole one, as GitHub gives it) is also listed by GET /pulls; github.repo.prFiles[n] lists its files
  // and github.repo.comments[n] its comments; PUT .../merge merges it (refused when the sha isn't its head), PATCH
  // closes it. Files on a branch or at a commit: github.repo.put(path, text, ref = 'main'), and PUT /contents writes one
  // (github.repo.commits has each write). POST /graphql makes GitHub's revert of a merged pull request (a new pull
  // request), or answers github.repo.revertFails as an error. github.repo.runs: the publish workflow's runs;
  // github.repo.stagingRuns: the staging copy's (step S2); github.repo.issues: the open issues. github.repo.merges
  // records each merge.
  // As GitHub does, a file over 1 MB (repo.big, which a test can lower) comes back from GET /contents with no content
  // ("encoding": "none"), and GET /git/blobs/<sha> gives it.
  const repo = { files: new Map(), branches: new Set(), commits: [], merges: [], prFiles: {}, comments: {}, runs: [], stagingRuns: [], issues: [], revertFails: '', big: 1048576,
    put(p, text, ref = 'main') { const sha = gid(); this.files.set(ref + ':' + p, { text: Buffer.from(text), sha }); return sha; },
    read(p, ref = 'main') { const f = this.files.get(ref + ':' + p); return f ? f.text.toString() : null; } };
  github.repo = repo;
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', c => { body += c; });
    req.on('end', () => {
      const u = new URL(req.url, 'http://x');
      const json = (code, o) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
      if (u.pathname === '/postmark') {
        let m = null; try { m = JSON.parse(body); } catch (e) { /* not json */ }
        if (!m || !m.To) return json(422, { ErrorCode: 300, Message: 'bad' });
        if (/bounced@/.test(m.To)) return json(422, { ErrorCode: 406, Message: 'inactive recipient' });   // a stand-in for an address Postmark won't send to
        mail.messages.push({ ...m, at: Date.now(), token: req.headers['x-postmark-server-token'] || '' });
        return json(200, { ErrorCode: 0, Message: 'OK', To: m.To, MessageID: 'test-' + mail.messages.length });
      }
      if (u.pathname === '/tokeninfo') {
        const c = google.tokens.get(u.searchParams.get('id_token') || '');
        return c ? json(200, c) : json(400, { error: 'invalid_token' });
      }
      if (u.pathname.startsWith('/push')) { push.posts.push({ path: u.pathname, headers: req.headers, body: Buffer.from(body, 'binary'), at: Date.now() }); res.writeHead(201); return res.end(); }
      if (u.pathname.startsWith('/github')) {
        github.calls.push({ method: req.method, path: u.pathname, headers: req.headers, body });
        if (github.refuse) return json(401, { message: 'Bad credentials' });
        const g = u.pathname.match(/^\/github\/repos\/[^/]+\/[^/]+-backups\/git\/(.+)$/);
        if (g) {
          if (bk.noAccess) return json(404, { message: 'Not Found' });
          let b = {}; try { b = JSON.parse(body || '{}'); } catch (e) { /* not json */ }
          const [kind, ...rest] = g[1].split('/'), id = rest.join('/');
          if (req.method === 'GET' && kind === 'ref' && id === 'heads/main') return json(200, { object: { sha: bk.main } });
          if (req.method === 'GET' && kind === 'commits' && bk.commits.has(id)) return json(200, { sha: id, tree: { sha: bk.commits.get(id).tree } });
          if (req.method === 'GET' && kind === 'blobs' && bk.blobs.has(id)) return json(200, { sha: id, encoding: 'base64', content: bk.blobs.get(id).toString('base64').replace(/(.{60})/g, '$1\n') });
          if (req.method === 'POST' && kind === 'blobs') { const sha = gid(); bk.blobs.set(sha, Buffer.from(b.content || '', 'base64')); return json(201, { sha }); }
          if (req.method === 'POST' && kind === 'trees') { const t = new Map(bk.trees.get(b.base_tree) || []); for (const e of b.tree || []) t.set(e.path, e.sha); const sha = gid(); bk.trees.set(sha, t); return json(201, { sha }); }
          if (req.method === 'POST' && kind === 'commits') { const sha = gid(); bk.commits.set(sha, { tree: b.tree, parents: b.parents, message: b.message }); return json(201, { sha }); }
          if (req.method === 'PATCH' && kind === 'refs' && id === 'heads/main') { if (!bk.commits.has(b.sha) || (bk.commits.get(b.sha).parents || [])[0] !== bk.main) return json(422, { message: 'Update is not a fast forward' }); bk.main = b.sha; return json(200, { object: { sha: b.sha } }); }
          return json(404, { message: 'Not Found' });
        }
        const o = u.pathname.match(/^\/github\/repos\/[^/]+\/[^/]+-ops\/contents\/(.+)$/);
        if (o) {
          if (ops.noAccess) return json(404, { message: 'Not Found' });
          const p = decodeURIComponent(o[1]);
          if (req.method === 'GET') {
            const f = ops.files.get(p);
            if (f) return json(200, { type: 'file', name: p.split('/').pop(), path: p, sha: f.sha, encoding: 'base64', content: f.text.toString('base64').replace(/(.{60})/g, '$1\n') });
            const kids = [...ops.files].filter(([k]) => k.startsWith(p + '/') && !k.slice(p.length + 1).includes('/'));
            return kids.length ? json(200, kids.map(([k, f]) => ({ type: 'file', name: k.split('/').pop(), path: k, sha: f.sha }))) : json(404, { message: 'Not Found' });
          }
          if (req.method === 'PUT') {
            let b = {}; try { b = JSON.parse(body || '{}'); } catch (e) { /* not json */ }
            const had = ops.files.get(p);
            if (had && b.sha !== had.sha) return json(409, { message: 'sha does not match' });
            if (!had && b.sha) return json(422, { message: 'sha given for a new file' });
            const sha = ops.put(p, Buffer.from(b.content || '', 'base64').toString(), b.message || '');
            return json(had ? 200 : 201, { content: { path: p, sha }, commit: { sha: gid(), html_url: 'https://github.test/commit' } });
          }
          return json(405, { message: 'no' });
        }
        const pull = u.pathname.match(/^\/github\/repos\/[^/]+\/[^/]+\/pulls\/(\d+)$/);
        if (pull && req.method === 'GET') return json(200, { number: +pull[1], state: 'open', merged: false, merged_at: null, ...(github.pulls[pull[1]] || {}) });
        let b = {}; try { b = JSON.parse(body || '{}'); } catch (e) { /* not json */ }
        const stamp = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');
        if (u.pathname === '/github/graphql' && req.method === 'POST') {
          if (repo.revertFails) return json(200, { data: { revertPullRequest: null }, errors: [{ message: repo.revertFails }] });
          const id = b.variables && b.variables.id;
          const was = Object.values(github.pulls).find(p => p && p.node_id === id && p.merged);
          if (!/revertPullRequest/.test(b.query || '') || !was) return json(200, { errors: [{ message: 'Could not resolve to a node with the global id' }] });
          const number = Math.max(0, ...Object.keys(github.pulls).map(Number)) + 1, sha = gid();
          github.pulls[number] = { number, state: 'open', merged: false, merged_at: null, title: b.variables.title, node_id: 'PR_' + number, user: { login: was.user.login }, created_at: stamp(), updated_at: stamp(),
            head: { ref: `revert-${was.number}-${was.head.ref}`, sha, repo: was.head.repo }, base: { ref: 'main', repo: was.base.repo } };
          return json(200, { data: { revertPullRequest: { revertPullRequest: { number, headRefOid: sha, url: 'https://github.test/pull/' + number } } } });
        }
        const r = u.pathname.match(/^\/github\/repos\/[^/]+\/[^/]+\/(.+)$/);
        if (r) {
          const rest = r[1]; let m;
          // Branches, for the site's own pull requests (a program manager's edit): a new branch starts as main's files.
          if ((m = /^git\/ref\/heads\/(.+)$/.exec(rest)) && req.method === 'GET') return m[1] === 'main' || repo.branches.has(m[1]) ? json(200, { object: { sha: gid() } }) : json(404, { message: 'Not Found' });
          if (rest === 'git/refs' && req.method === 'POST') {
            const name = String(b.ref || '').replace(/^refs\/heads\//, '');
            if (!name || repo.branches.has(name)) return json(422, { message: 'Reference already exists' });
            repo.branches.add(name);
            for (const [k, f] of [...repo.files]) if (k.startsWith('main:')) repo.files.set(name + ':' + k.slice(5), { ...f });
            return json(201, { ref: 'refs/heads/' + name, object: { sha: b.sha } });
          }
          if (rest === 'pulls' && req.method === 'POST') {
            const number = Math.max(100, ...Object.keys(github.pulls).map(Number)) + 1;
            github.pulls[number] = { number, state: 'open', merged: false, merged_at: null, title: b.title, body: b.body, node_id: 'PR_' + number, user: { login: 'shwamansilverbauer' }, created_at: stamp(), updated_at: stamp(),
              head: { ref: b.head, sha: gid(), repo: { full_name: 'o/r' } }, base: { ref: b.base || 'main', repo: { full_name: 'o/r' } } };
            return json(201, { number, html_url: 'https://github.test/pull/' + number });
          }
          if (rest === 'pulls' && req.method === 'GET') {
            const st = u.searchParams.get('state') || 'open';
            const list = Object.values(github.pulls).filter(p => p && p.head && (st === 'all' || p.state === st));
            return json(200, list.sort((x, y) => String(y.updated_at || '').localeCompare(String(x.updated_at || ''))));
          }
          if ((m = /^pulls\/(\d+)\/files$/.exec(rest)) && req.method === 'GET') return json(200, (repo.prFiles[m[1]] || []).map(filename => ({ filename })));
          if ((m = /^pulls\/(\d+)\/merge$/.exec(rest)) && req.method === 'PUT') {
            const p = github.pulls[m[1]];
            if (!p || !p.head) return json(404, { message: 'Not Found' });
            if (p.state !== 'open' || p.mergeable === false) return json(405, { message: 'Pull Request is not mergeable' });
            if (b.sha && b.sha !== p.head.sha) return json(409, { message: 'Head branch was modified' });
            Object.assign(p, { state: 'closed', merged: true, merged_at: stamp(), closed_at: stamp(), updated_at: stamp(), merge_commit_sha: gid(), merged_by: { login: 'shwamansilverbauer' } });
            repo.merges.push({ pr: +m[1], ...b });
            return json(200, { merged: true, sha: p.merge_commit_sha, message: 'Pull Request successfully merged' });
          }
          if ((m = /^pulls\/(\d+)$/.exec(rest)) && req.method === 'PATCH') {
            const p = github.pulls[m[1]];
            if (!p) return json(404, { message: 'Not Found' });
            if (b.state === 'closed') Object.assign(p, { state: 'closed', closed_at: stamp(), updated_at: stamp() });
            return json(200, p);
          }
          if ((m = /^issues\/(\d+)\/comments$/.exec(rest)) && req.method === 'GET') return json(200, repo.comments[m[1]] || []);
          if (rest === 'issues' && req.method === 'GET') return json(200, repo.issues);
          if (rest === 'actions/workflows/publish.yml/runs' && req.method === 'GET') return json(200, { total_count: repo.runs.length, workflow_runs: repo.runs });
          if (rest === 'actions/workflows/staging.yml/runs' && req.method === 'GET') return json(200, { total_count: repo.stagingRuns.length, workflow_runs: repo.stagingRuns });
          // The history of a file on main, newest first, as GET /commits?path= gives it (the switches page lists it).
          if (rest === 'commits' && req.method === 'GET') { const p = u.searchParams.get('path'); return json(200, repo.commits.filter(c => (!p || c.path === p) && (c.branch || 'main') === 'main').slice().reverse().slice(0, +(u.searchParams.get('per_page') || 30)).map(c => ({ sha: gid(), html_url: 'https://github.test/commit', commit: { message: c.message, committer: { date: c.at || stamp() } } }))); }
          if ((m = /^git\/blobs\/([0-9a-f]+)$/.exec(rest)) && req.method === 'GET') {
            const f = [...repo.files.values()].find(x => x.sha === m[1]);
            return f ? json(200, { sha: m[1], size: f.text.length, encoding: 'base64', content: f.text.toString('base64').replace(/(.{60})/g, '$1\n') }) : json(404, { message: 'Not Found' });
          }
          if ((m = /^contents\/(.+)$/.exec(rest))) {
            const p = decodeURIComponent(m[1]);
            if (req.method === 'GET') {
              const f = repo.files.get((u.searchParams.get('ref') || 'main') + ':' + p);
              if (f && f.text.length > repo.big) return json(200, { type: 'file', name: p.split('/').pop(), path: p, sha: f.sha, size: f.text.length, encoding: 'none', content: '' });
              return f ? json(200, { type: 'file', name: p.split('/').pop(), path: p, sha: f.sha, encoding: 'base64', content: f.text.toString('base64').replace(/(.{60})/g, '$1\n') }) : json(404, { message: 'Not Found' });
            }
            if (req.method === 'PUT') {
              const ref = b.branch || 'main', had = repo.files.get(ref + ':' + p);
              if (had && b.sha !== had.sha) return json(409, { message: 'sha does not match' });
              const sha = repo.put(p, Buffer.from(b.content || '', 'base64').toString(), ref);
              repo.commits.push({ path: p, message: b.message || '', branch: ref });
              return json(had ? 200 : 201, { content: { path: p, sha }, commit: { sha: gid(), html_url: 'https://github.test/commit' } });
            }
          }
        }
        if (github.expires) res.setHeader('github-authentication-token-expiration', github.expires);
        return json(200, { ok: true });
      }
      res.writeHead(404); res.end();
    });
  });
  const port = await freePort();
  await new Promise(r => server.listen(port, '127.0.0.1', r));
  return { port, base: `http://127.0.0.1:${port}`, mail, google, push, github, stop: () => new Promise(r => server.close(r)) };
}

// ---------- the site: built for TODAY and served locally ----------
export async function startSite({ scratch, standin, log = () => {} } = {}) {
  const dir = scratch || fs.mkdtempSync(path.join(os.tmpdir(), 'pas-tests-'));
  const copy = path.join(dir, 'repo'), pub = path.join(dir, 'public'), dataDir = path.join(dir, 'phillyafterschool-data');
  fs.rmSync(copy, { recursive: true, force: true }); fs.rmSync(pub, { recursive: true, force: true }); fs.rmSync(dataDir, { recursive: true, force: true });
  for (const f of ['phillyafterschool-github.key', 'phillyafterschool-github-check.json']) fs.rmSync(path.join(dir, f), { force: true });   // left by a run that stopped part way
  for (const f of ['phillyafterschool-suggestions.log', 'phillyafterschool-queue.json', 'phillyafterschool-school-requests.log', 'phillyafterschool-queue-rush.json', 'phillyafterschool-needs-write.json', 'phillyafterschool-needs-sync.json', 'phillyafterschool-mailin.key', 'phillyafterschool-contact-times.json']) fs.rmSync(path.join(dir, f), { force: true });   // the queue starts empty, and the owner's pages' hourly caps with it
  fs.mkdirSync(copy, { recursive: true });
  // A copy of what the build reads, so the repository's own dist/ is left alone.
  for (const f of ['build.mjs', 'site.config.json', 'site.config.staging.json', 'data', 'src', 'email', 'scripts']) fs.cpSync(path.join(ROOT, f), path.join(copy, f), { recursive: true });   // the staging file: the admin home links to staging (step S2)
  // /edit/ opens for the accounts in "admins" (and the editors they add): no shared password to make up.
  const cfgFile = path.join(copy, 'site.config.json'), cfg = JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
  // The live site leaves people's mail in the inbox and has outreach and answer copies off; the tests run the whole
  // mailbox, answers and copies included. Each switch's off side is tested on its own (test_people, test_outreach).
  cfg.mail = { ...(cfg.mail || {}), people: 'site', outreach: 'on' };
  cfg.ownerNotes = { ...(cfg.ownerNotes || {}), answerCopies: 'on' };
  // Payments through Stripe (step P7): a made-up customer portal link and sponsored-place Payment Link (test ones,
  // never opened), and two places a season so a full season is quick to reach.
  cfg.groups = { ...(cfg.groups || {}), premiumBilling: 'https://billing.stripe.com/p/login/test_portal0001', stripeLinkIds: { premium: ['plink_testpremiummonth01', 'plink_testpremiumyear01'] } };
  fs.writeFileSync(cfgFile, JSON.stringify(cfg, null, 2) + '\n');
  // The switches (data/switches.json, turned from /edit/switches/): the tests run every one on, whatever the live site
  // has: asks for pickup (Phase 14, Part 1) and about space (C3), the Sponsored page (step P7), reading a manager's update back to them
  // (step M1), sign-up dates needing an account, school closings, the watch and families' side (P8),
  // events from listings (B1), with made-up events in place of the live file's (tests/lib/events.mjs), and the
  // managers page opening on the listing (M3), that page in a frame of its own (M5), bringing events in from a page
  // or a sheet (B2), "Get premium" in the frame (M6), following events and adding them (B3), who is in a group (C10), the share kit (P9b),
  // what's new at a school once a month (P9d), and search on the school pages (P9e).
  // The builds with them off are tested on their own (34-build-requests.mjs, 101-build-spots.mjs, 43-api-stripe.mjs,
  // 50-build-dates-gate.mjs; read-back off in 48-api-read-back.mjs; closings off and the watch alone in
  // 62-api-closures.mjs and 63-build-closures.mjs; events off in 70-build-events.mjs and 71-api-events.mjs; the listing's page off in
  // 77-build-listing-page.mjs, 78-api-listing-page.mjs and 79-web-listing-page.mjs; the frame off in
  // 79-web-listing-page.mjs, 81-web-premium-page.mjs, 84-build-managers-frame.mjs and 85-web-managers-frame.mjs;
  // bringing events in off in 82-api-events-import.mjs; "Get premium" off in 85-web-managers-frame.mjs,
  // 88-build-get-premium.mjs and 89-web-get-premium.mjs; following events off in 90-build-events-follow.mjs and
  // 91-api-events-follow.mjs; who is in a group off in 95-api-group-who.mjs and 96-build-group-who.mjs; the share kit off in
  // 98-build-share-kit.mjs; what's new at a school off in 106-build-new-at-school.mjs and 107-api-new-at-school.mjs; search
  // on the school pages off in 109-build-school-search.mjs and 110-api-search-misses.mjs).
  const swFile = path.join(copy, 'data/switches.json');
  const sw = fs.existsSync(swFile) ? JSON.parse(fs.readFileSync(swFile, 'utf8')) : {};
  fs.writeFileSync(swFile, JSON.stringify({ ...sw, requests: ['pickup', 'spot', 'space'], sponsored: true, readBack: true, datesNeedAccount: true, closures: ['watch', 'families'], events: true, listingPage: true, listingFrame: true, eventsImport: true, premiumCta: true, eventsFollow: true, groupWho: true, shareKit: true, newAtSchool: true, schoolSearch: true }, null, 2) + '\n');
  const made = await import('./events.mjs');
  fs.writeFileSync(path.join(copy, 'data/events.json'), made.asFile(made.FIXTURES));
  log(`building for ${TODAY} …`);
  const out = execFileSync('node', ['build.mjs'], { cwd: copy, encoding: 'utf8', env: { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1' }, maxBuffer: 64e6 });
  fs.renameSync(path.join(copy, 'dist'), pub);
  fs.mkdirSync(dataDir, { recursive: true });
  // A stand-in Postmark key (the shape is checked, the value never leaves this machine): with it, the site mails through the stand-in.
  fs.writeFileSync(path.join(dir, 'phillyafterschool-postmark.key'), '00000000-0000-4000-8000-000000000000\n');
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (/^(https?_proxy|no_proxy|all_proxy)$/i.test(k)) delete env[k];   // the test server never needs the outside world
  Object.assign(env, { NO_PROXY: '*', PAS_TEST_POSTMARK: standin.base + '/postmark', PAS_TEST_TOKENINFO: standin.base + '/tokeninfo', PAS_TEST_PUSH: standin.base + '/push', PAS_TEST_GITHUB: standin.base + '/github' });
  const logFile = path.join(dir, 'php.log');
  const logFd = fs.openSync(logFile, 'a');
  const php = spawn('php', ['-S', `127.0.0.1:${port}`, '-t', pub], { cwd: dir, env, stdio: ['ignore', logFd, logFd] });
  const until = Date.now() + 15000;
  for (;;) {
    try { const r = await fetch(`${base}/groups/api.php?action=health`); if (r.ok) break; } catch (e) { /* not up yet */ }
    if (Date.now() > until) throw new Error('the PHP server did not start; see ' + logFile);
    await sleep(100);
  }
  log(`serving ${pub} at ${base}`);
  return {
    dir, copy, pub, dataDir, base, port, buildOutput: out, logFile, admins: Array.isArray(cfg.admins) ? cfg.admins.map(a => String(a).toLowerCase()) : [],
    dbBytes() {   // everything SQLite has on disk for the accounts database, journal included
      const parts = [];
      for (const f of ['groups.sqlite', 'groups.sqlite-wal', 'groups.sqlite-journal']) { const p = path.join(dataDir, f); if (fs.existsSync(p)) parts.push(fs.readFileSync(p)); }
      return Buffer.concat(parts);
    },
    read(rel) { return fs.readFileSync(path.join(pub, rel), 'utf8'); },
    exists(rel) { return fs.existsSync(path.join(pub, rel)); },
    // An account with a session, made straight in the database: how most tests get a signed-in person without
    // spending one of the sign-in emails the server allows an address (the sign-in tests use the real flow).
    seed(email, first = '', last = '', origin = '') {
      const out = execFileSync('php', [path.join(ROOT, 'tests/lib/db.php'), path.join(dataDir, 'groups.sqlite'), 'seed', email, first, last, origin], { encoding: 'utf8' });
      return JSON.parse(out);
    },
    // A Cookie header for a fresh session on a site admin's account: the way into /edit/ and the owner's pages.
    adminCookie() {
      if (!this.admins.length) throw new Failure('no address in "admins" in site.config.json');
      return 'pas_s=' + this.seed(this.admins[0], 'Admin').sid;
    },
    // Make a sign-in look as if it was last used, and began, so many days ago.
    ageSession(sid, idleDays, ageDays) { return JSON.parse(execFileSync('php', [path.join(ROOT, 'tests/lib/db.php'), path.join(dataDir, 'groups.sqlite'), 'age', sid, String(idleDays), String(ageDays)], { encoding: 'utf8' })); },
    // Forget the sign-in emails counted against the address every test comes from, so a late test can use the real
    // email flow (the server allows ten an address a quarter hour; the per-email limit still holds).
    unthrottleIp() { return JSON.parse(execFileSync('php', [path.join(ROOT, 'tests/lib/db.php'), path.join(dataDir, 'groups.sqlite'), 'unthrottle-ip'], { encoding: 'utf8' })); },
    // Forget one of the server's own values in its meta table (the morning summary's "done today", say).
    unmeta(k) { return JSON.parse(execFileSync('php', [path.join(ROOT, 'tests/lib/db.php'), path.join(dataDir, 'groups.sqlite'), 'unmeta', k], { encoding: 'utf8' })); },
    // A row of the editors table as it was before people had permissions (step A1): no preset, nothing listed.
    oldEditor(email, name = 'Robin') { return JSON.parse(execFileSync('php', [path.join(ROOT, 'tests/lib/db.php'), path.join(dataDir, 'groups.sqlite'), 'editor', email, name], { encoding: 'utf8' })); },
    // Moves when a premium listing's renewal first failed this many days back (step P7), as if that much time had passed.
    spaceAge(listing, days) { return JSON.parse(execFileSync('php', [path.join(ROOT, 'tests/lib/db.php'), path.join(dataDir, 'groups.sqlite'), 'space-age', listing, String(days)], { encoding: 'utf8' })); },   // a manager's answer about space, given that many days ago (step M3)
    premiumUnpaid(listing, days) { return JSON.parse(execFileSync('php', [path.join(ROOT, 'tests/lib/db.php'), path.join(dataDir, 'groups.sqlite'), 'premium-unpaid', listing, String(days)], { encoding: 'utf8' })); },
    // A reading emailed, and its update's queue item settled, this many days back (step M1), as if that much time had passed.
    readbackAge(editId, days) { return JSON.parse(execFileSync('php', [path.join(ROOT, 'tests/lib/db.php'), path.join(dataDir, 'groups.sqlite'), 'readback-age', String(editId), String(days)], { encoding: 'utf8' })); },
    // An event that is on the tests' pages (tests/lib/events.mjs), as if its listing's manager had posted it (step B1).
    eventLive(e) { return JSON.parse(execFileSync('php', [path.join(ROOT, 'tests/lib/db.php'), path.join(dataDir, 'groups.sqlite'), 'event-live', JSON.stringify(e)], { encoding: 'utf8' })); },
    sponsoredClear() { return JSON.parse(execFileSync('php', [path.join(ROOT, 'tests/lib/db.php'), path.join(dataDir, 'groups.sqlite'), 'sponsored-clear'], { encoding: 'utf8' })); },
    // The Sponsored page's season on the test server: 'c' (camps, January to April) or 'p' (after-school programs); null for the real date.
    sponsorSeason(k) { const f = path.join(dir, 'pas-test-season'); if (k) fs.writeFileSync(f, k); else fs.rmSync(f, { force: true }); },
    // Takes a test's own team rows (addresses starting with the prefix) off again.
    dropEditors(prefix) { return JSON.parse(execFileSync('php', [path.join(ROOT, 'tests/lib/db.php'), path.join(dataDir, 'groups.sqlite'), 'editors-drop', prefix], { encoding: 'utf8' })); },
    // One SELECT against the test database, as rows.
    // The day a program ("p:<id>"), a school ("s:<id>") or a review ("r:<id>") was first on the site, as the host has it:
    // a day, '' for one that was always there, or null to forget it (step P9d). And a claim, as if it had stood that long.
    seen(k, day) { return JSON.parse(execFileSync('php', [path.join(ROOT, 'tests/lib/db.php'), path.join(dataDir, 'groups.sqlite'), 'seen', k, day === null ? 'forget' : day], { encoding: 'utf8' })); },
    // Words searched for that found nothing, as if typed that many days ago; n 0 forgets them (step P9e).
    miss(words, school, list, days, n) { return JSON.parse(execFileSync('php', [path.join(ROOT, 'tests/lib/db.php'), path.join(dataDir, 'groups.sqlite'), 'miss', words, school, list, String(days), String(n)], { encoding: 'utf8' })); },
    claimAge(listing, days) { return JSON.parse(execFileSync('php', [path.join(ROOT, 'tests/lib/db.php'), path.join(dataDir, 'groups.sqlite'), 'claim-age', listing, String(days)], { encoding: 'utf8' })); },
    askTold(listing, days) { return JSON.parse(execFileSync('php', [path.join(ROOT, 'tests/lib/db.php'), path.join(dataDir, 'groups.sqlite'), 'ask-told', listing, String(days)], { encoding: 'utf8' })); },   // families told about space that many days ago (step C3)
    sql(q) { return JSON.parse(execFileSync('php', [path.join(ROOT, 'tests/lib/db.php'), path.join(dataDir, 'groups.sqlite'), 'select', q], { encoding: 'utf8' })); },
    async stop() { php.kill('SIGTERM'); await new Promise(r => php.on('exit', r)); fs.closeSync(logFd); },
  };
}

// ---------- talking to the API the way the pages do ----------
export function client(site, standin) {
  const c = {
    cookie: '', email: '',
    headers(extra = {}) { return { 'X-PAS': '1', Origin: site.base, 'Content-Type': 'application/json', ...(c.cookie ? { Cookie: 'pas_s=' + c.cookie } : {}), ...extra }; },
    async raw(method, action, body, extra = {}) {
      const r = await fetch(`${site.base}/groups/api.php?action=${encodeURIComponent(action)}${extra.query ? '&' + extra.query : ''}`, {
        method, headers: c.headers(extra.headers || {}), body: method === 'POST' ? JSON.stringify(body || {}) : undefined, redirect: 'manual',
      });
      const sc = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
      for (const s of sc) { const m = /^pas_s=([^;]*)/.exec(s); if (m) c.cookie = (m[1] === '' || m[1] === 'deleted') ? '' : m[1]; }
      const text = await r.text();
      let json = null; try { json = JSON.parse(text); } catch (e) { /* not json */ }
      return { status: r.status, body: json, text };
    },
    get: (action, query = '') => c.raw('GET', action, null, { query }),
    post: (action, body = {}) => c.raw('POST', action, body),
    // A call that must succeed: gives the body.
    async okay(method, action, body) {
      const r = method === 'GET' ? await c.get(action, body || '') : await c.post(action, body);
      if (!r.body || r.body.ok !== true) throw new Failure(`${method} ${action} failed (${r.status}): ${r.text.slice(0, 300)}`);
      return r.body;
    },
    // A call that must fail with a given error code (and status).
    async fails(method, action, body, error, status = null) {
      const r = method === 'GET' ? await c.get(action, body || '') : await c.post(action, body);
      if (!r.body || r.body.ok !== false) throw new Failure(`${method} ${action} should have failed with "${error}" but gave ${r.status}: ${r.text.slice(0, 300)}`);
      if (r.body.error !== error) throw new Failure(`${method} ${action} failed with "${r.body.error}" (${r.body.message}), expected "${error}"`);
      if (status !== null && r.status !== status) throw new Failure(`${method} ${action}: expected status ${status}, got ${r.status}`);
      return r.body;
    },
    // Sign in the way a person does: ask for the email, read the code out of it, type it in.
    async signIn(email, next = 'account') {
      const start = await c.okay('POST', 'login_start', { email, next });
      const m = await standin.mail.waitFor(email, /sign-in/i);
      const code = codeIn(m);
      const fin = await c.okay('POST', 'login_finish', { req: start.req, code });
      if (!c.cookie) throw new Failure('sign-in gave no session cookie');
      c.email = email;
      return fin;
    },
    // A signed-in account made in the database (no email spent). With a first and last name it is "ready" to share.
    as(email, first = '', last = '', origin = '') { const s = site.seed(email, first, last, origin); c.cookie = s.sid; c.email = email; c.id = s.id; return c; },
  };
  return c;
}
// A named, signed-in account for a test to use: `const pat = person(ctx, 'Pat', 'Lee')`.
export const person = (ctx, first = 'Pat', last = 'Lee', tag = 'p') => ctx.api().as(someone(tag), first, last);
export const codeIn = m => { const x = /(\d{3}) (\d{3})/.exec(m.TextBody || ''); if (!x) throw new Failure('no code in the email: ' + (m.TextBody || '').slice(0, 200)); return x[1] + x[2]; };
export const linkIn = m => { const x = /#t=([A-Za-z0-9_-]+)/.exec(m.TextBody || ''); if (!x) throw new Failure('no sign-in link in the email'); return x[1]; };

export const sleep = ms => new Promise(r => setTimeout(r, ms));
// A fresh address for a test, so tests never share accounts.
let n = 0;
export const someone = (tag = 'p') => `${tag}${Date.now().toString(36)}${(n++).toString(36)}@example.test`;
