// A staging copy of the site for the tests (step S1; docs/staging.md): built with STAGING=1 from a copy of the
// repository, and, for the server's tests, served by PHP's own server at its own address with a stand-in for the outside
// world of its own, so the tests can see that nothing reaches it. Nothing here touches the tests' main site.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { ROOT, TODAY, freePort, sleep } from './harness.mjs';

export const PASSWORD_FILE = '/home/example/domains/staging.example.org/.htpasswd';

// Builds a staging copy. overlay: changes to site.config.staging.json in the copy (siteUrl, say). env: more variables,
// or one set to null to leave it out. Gives the build's result, where it wrote, and read/has for its files.
export function buildStaging({ overlay = {}, env = {} } = {}) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-staging-'));
  for (const f of ['build.mjs', 'site.config.json', 'site.config.staging.json', 'data', 'src', 'email', 'scripts']) fs.cpSync(path.join(ROOT, f), path.join(work, f), { recursive: true });
  const sf = path.join(work, 'site.config.staging.json');
  fs.writeFileSync(sf, JSON.stringify({ ...JSON.parse(fs.readFileSync(sf, 'utf8')), ...overlay }, null, 2) + '\n');
  const vars = { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1', STAGING: '1', STAGING_PASSWORD_FILE: PASSWORD_FILE, ...env };
  for (const [k, v] of Object.entries(vars)) if (v === null) delete vars[k];
  const r = spawnSync('node', ['build.mjs'], { cwd: work, encoding: 'utf8', env: vars, maxBuffer: 64e6 });
  const out = path.join(work, 'staging');
  return { r, work, out, read: rel => fs.readFileSync(path.join(out, rel), 'utf8'), has: rel => fs.existsSync(path.join(out, rel)), done: () => fs.rmSync(work, { recursive: true, force: true }) };
}

// Every file under a folder whose name matches, as paths relative to it.
export function filesIn(dir, re) {
  const out = [];
  const walk = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (re.test(f)) out.push(path.relative(dir, p)); } };
  walk(dir);
  return out;
}

// A staging copy served at http://127.0.0.1:<port>/ (its siteUrl, so it answers there), pointed at the given stand-in
// with the PAS_TEST_ variables, and with a Postmark key and a GitHub key next to its public folder, as if they had been
// put there by mistake: the copy must still send nothing.
export async function startStaging(standin) {
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const b = buildStaging({ overlay: { siteUrl: base } });
  if (b.r.status !== 0) throw new Error('the staging build failed: ' + (b.r.stderr || b.r.stdout).slice(0, 800));
  const dataDir = path.join(b.work, 'phillyafterschool-data');
  fs.writeFileSync(path.join(b.work, 'phillyafterschool-postmark.key'), '00000000-0000-4000-8000-000000000000\n');
  fs.writeFileSync(path.join(b.work, 'phillyafterschool-github.key'), ['github', 'pat', 's'.repeat(48)].join('_') + '\n');
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (/^(https?_proxy|no_proxy|all_proxy)$/i.test(k)) delete env[k];
  Object.assign(env, { NO_PROXY: '*', PAS_TEST_POSTMARK: standin.base + '/postmark', PAS_TEST_TOKENINFO: standin.base + '/tokeninfo', PAS_TEST_PUSH: standin.base + '/push', PAS_TEST_GITHUB: standin.base + '/github' });
  const logFile = path.join(b.work, 'php.log'), logFd = fs.openSync(logFile, 'a');
  const php = spawn('php', ['-S', `127.0.0.1:${port}`, '-t', b.out], { cwd: b.work, env, stdio: ['ignore', logFd, logFd] });
  const until = Date.now() + 15000;
  for (;;) {
    try { const r = await fetch(`${base}/groups/api.php?action=health`); if (r.ok) break; } catch (e) { /* not up yet */ }
    if (Date.now() > until) throw new Error('the staging copy did not start; see ' + logFile);
    await sleep(100);
  }
  const db = (file, ...args) => JSON.parse(execFileSync('php', [path.join(ROOT, 'tests/lib/db.php'), path.join(dataDir, file), ...args], { encoding: 'utf8' }));
  return {
    base, port, dir: b.work, pub: b.out, dataDir, logFile,
    sql: q => db('groups.sqlite', 'select', q),
    outbox: (q = 'SELECT * FROM outbox ORDER BY id') => fs.existsSync(path.join(dataDir, 'outbox.sqlite')) ? db('outbox.sqlite', 'select', q) : [],
    // a session on an account the staging copy already has (one of its four), made straight in its database
    session: email => db('groups.sqlite', 'seed', email).sid,
    async stop() { php.kill('SIGTERM'); await new Promise(r => php.on('exit', r)); fs.closeSync(logFd); b.done(); },
  };
}
