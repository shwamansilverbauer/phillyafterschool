// The job that puts staging up (step S2; docs/staging.md): scripts/staging-copy.mjs, from a copy of the repository and a
// folder standing in for a clone of the staging-live branch. It builds the staging copy, checks it says it is staging
// everywhere, and puts it into the folder in place of everything but .git. A build that stops, or a copy missing the
// password, the host rule, the bar, noindex, the host check or the outbox, or loading something from another site, or
// telling search engines anything, goes nowhere and leaves the folder as it was. Then the two workflows, read as text:
// staging.yml pushes only staging-live, one at a time, after its tests; publish.yml starts it last, and never fails for it.
// Last, the pay buttons on a staging copy with no sandbox links from Stripe: they say payments can't be tried there.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test, ok, eq, includes, excludes, matches, ROOT, TODAY } from '../lib/harness.mjs';
import { PASSWORD_FILE, buildStaging } from '../lib/staging.mjs';

const HOST = 'staging.phillyafterschool.org';
// A copy of the repository to run the script in, and a folder that stands in for the staging-live branch's clone: its
// .git, and a page from the copy before.
function fixture() {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-staging-job-'));
  for (const f of ['build.mjs', 'site.config.json', 'site.config.staging.json', 'data', 'src', 'email', 'scripts']) fs.cpSync(path.join(ROOT, f), path.join(work, f), { recursive: true });
  const live = path.join(work, 'staging-live');
  fs.mkdirSync(path.join(live, '.git'), { recursive: true });
  fs.writeFileSync(path.join(live, '.git', 'HEAD'), 'ref: refs/heads/staging-live\n');
  fs.writeFileSync(path.join(live, 'gone-page.html'), '<p>A page the copy before had.</p>\n');
  fs.writeFileSync(path.join(live, 'index.html'), '<p>The copy before.</p>\n');
  const run = (args, env = {}) => {
    const vars = { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1', STAGING_PASSWORD_FILE: PASSWORD_FILE, PREVIEW: '1', ...env };   // PREVIEW: the script must leave it out
    delete vars.STAGING;
    for (const [k, v] of Object.entries(vars)) if (v === null) delete vars[k];
    return spawnSync(process.execPath, ['scripts/staging-copy.mjs', ...args], { cwd: work, encoding: 'utf8', env: vars, maxBuffer: 64e6 });
  };
  return { work, live, run, read: rel => fs.readFileSync(path.join(live, rel), 'utf8'), has: rel => fs.existsSync(path.join(live, rel)), done: () => fs.rmSync(work, { recursive: true, force: true }) };
}

test('the staging job’s script: builds the staging copy, checks it, and puts it in the staging-live folder in place of everything but .git, writing nothing to dist/', async () => {
  const f = fixture();
  try {
    const r = f.run([f.live]);
    eq(r.status, 0, r.stderr + r.stdout);
    includes(r.stdout, 'into staging/'); includes(r.stdout, `The staging copy (https://${HOST}) is ready in`);
    ok(!fs.existsSync(path.join(f.work, 'dist')), 'nothing written to dist/');
    eq(f.read('.git/HEAD'), 'ref: refs/heads/staging-live\n', '.git is kept');
    ok(!f.has('gone-page.html'), 'what the copy before had and this one doesn’t is gone');
    includes(f.read('index.html'), '<body>\n<div class="staging-bar"'); includes(f.read('index.html'), `<link rel="canonical" href="https://${HOST}/">`);
    includes(f.read('.htaccess'), `AuthUserFile "${PASSWORD_FILE}"\nRequire valid-user\n`);
    ok(f.has('outbox/index.php') && f.has('groups/api.php') && f.has('stripe/hook.php'), 'the server files are there');
    eq(f.read('robots.txt'), 'User-agent: *\nDisallow: /\n'); ok(!f.has('sitemap.xml'), 'no sitemap');
    // the same copy, checked on its own
    const c = f.run(['--check']);
    eq(c.status, 0, c.stderr); includes(c.stdout, 'says it is staging everywhere');
  } finally { f.done(); }
});

test('the staging job’s checks: a copy without the password, the host rule, the bar, noindex or the host check, one that lets a folder in, loads from another site or tells search engines anything, doesn’t go up', async () => {
  const f = fixture();
  try {
    eq(f.run([f.live]).status, 0);
    const dir = path.join(f.work, 'staging');
    const at = rel => path.join(dir, rel);
    // Each change is made, checked and undone.
    const refused = (what, change, said) => {
      const files = change.files.map(rel => [rel, fs.existsSync(at(rel)) ? fs.readFileSync(at(rel)) : null]);
      change.make();
      const r = f.run(['--check', dir]);
      for (const [rel, was] of files) { if (was === null) fs.rmSync(at(rel), { force: true }); else fs.writeFileSync(at(rel), was); }
      eq(r.status, 1, what + ': ' + r.stdout);
      includes(r.stderr, 'The staging copy didn’t go up', what); includes(r.stderr, said, what);
      includes(r.stderr, 'nothing on the live site changed', what);
    };
    const edit = (rel, fn) => ({ files: [rel], make: () => fs.writeFileSync(at(rel), fn(fs.readFileSync(at(rel), 'utf8'))) });
    refused('no password', edit('.htaccess', s => s.replace(/AuthUserFile "[^"]+"\nRequire valid-user\n/, '')), 'asks for no password');
    refused('no host rule', edit('.htaccess', s => s.replace(/RewriteCond %\{HTTP_HOST\}[^\n]*\n/, '')), `turn away every address but ${HOST}`);
    refused('no noindex header', edit('.htaccess', s => s.replace('X-Robots-Tag', 'X-Nothing')), 'tell search engines to stay out');
    refused('a folder let in', { files: ['groups/.htaccess'], make: () => fs.writeFileSync(at('groups/.htaccess'), 'Require all granted\n') }, 'groups/.htaccess lets people in');
    refused('robots.txt', edit('robots.txt', () => 'User-agent: *\nDisallow:\n'), 'robots.txt doesn’t shut');
    refused('a sitemap', { files: ['sitemap.xml'], make: () => fs.writeFileSync(at('sitemap.xml'), '<urlset/>') }, 'there is a sitemap.xml');
    refused('no bar', edit('nebinger/index.html', s => s.replace('<body>\n<div class="staging-bar"', '<body>\n<div class="x"')), '1 page has no staging bar: nebinger/index.html');
    refused('not noindex', edit('about/index.html', s => s.replace(/<meta name="robots" content="noindex[^>]*>/, '')), '1 page isn’t noindex: about/index.html');
    refused('another site', edit('index.html', s => s.replace('</head>', '<script src="https://www.googletagmanager.com/gtm.js?id=GTM-X"></script></head>')), '1 page loads something from another site: index.html (https://www.googletagmanager.com/gtm.js');
    refused('no host check', edit('edit/send.php', s => s.replace(/define\('PAS_STAGING', '[^']*'\);/, '')), 'edit/send.php has no staging host check');
    refused('no outbox', { files: ['outbox/index.php'], make: () => fs.rmSync(at('outbox/index.php')) }, 'there is no outbox page');
    refused('the live address', edit('index.html', s => s.replace(`<link rel="canonical" href="https://${HOST}/">`, '<link rel="canonical" href="https://phillyafterschool.org/">')), `the home page doesn’t say it is at https://${HOST}`);
    eq(f.run(['--check', dir]).status, 0, 'undone, it passes again');
  } finally { f.done(); }
});

test('the staging job’s script: a build that stops puts nothing up; without the password file’s path the copy goes up shut, and says so', async () => {
  const f = fixture();
  try {
    const bad = f.run([f.live], { STAGING_PASSWORD_FILE: 'relative/.htpasswd' });
    eq(bad.status, 1); includes(bad.stderr, 'the build stopped'); includes(bad.stderr, 'Staging keeps the copy it had');
    ok(f.has('gone-page.html'), 'the folder is as it was'); eq(f.read('index.html'), '<p>The copy before.</p>\n');
    const shut = f.run([f.live], { STAGING_PASSWORD_FILE: null });
    eq(shut.status, 0, shut.stderr);
    includes(shut.stdout, 'Note: built without STAGING_PASSWORD_FILE, so staging turns everyone away');
    matches(f.read('.htaccess'), /\nRequire all denied\n/); excludes(f.read('.htaccess'), 'AuthUserFile');
    const into = f.run([f.work]);
    eq(into.status, 1); includes(into.stderr, 'the folder to put it into is this repository');
    eq(f.run([]).status, 2, 'no folder: how to use it');
  } finally { f.done(); }
});

test('the workflows: staging.yml is started by hand or by publish.yml, one at a time, runs the staging tests first, pushes only staging-live and tells no search engine; publish.yml starts it last, with the commit it published, and never fails for it', async () => {
  const st = fs.readFileSync(path.join(ROOT, '.github/workflows/staging.yml'), 'utf8');
  matches(st, /\non:\n  workflow_dispatch:\n/); excludes(st, '\n  push:'); excludes(st, '\n  schedule:');
  matches(st, /\npermissions:\n  contents: write[^\n]*\n\n/, 'only contents');
  matches(st, /\nconcurrency:\n  group: staging\n  cancel-in-progress: true\n/);
  ok(st.indexOf('node tests/run.mjs staging') > 0 && st.indexOf('node tests/run.mjs staging') < st.indexOf('node scripts/staging-copy.mjs'), 'the tests come first');
  includes(st, 'git push --quiet origin staging-live');
  eq(st.match(/git push/g).length, 1, 'one push');
  for (const w of ['origin live', 'HEAD:main', 'indexnow', 'code-map', 'secrets.STAGING']) excludes(st, w);
  includes(st, 'STAGING_PASSWORD_FILE: ${{ vars.STAGING_PASSWORD_FILE }}');
  includes(st, "grep -Eq '^[0-9a-f]{40}$'"); includes(st, 'git merge-base --is-ancestor "$WANT" HEAD');
  excludes(st.replace(/\n\s*#[^\n]*/g, ''), 'run: ${{', 'no input pasted into a script');
  const pub = fs.readFileSync(path.join(ROOT, '.github/workflows/publish.yml'), 'utf8');
  matches(pub, /\npermissions:\n  contents: write\n  actions: write[^\n]*\n/);
  const last = pub.trimEnd().split('\n      - name: ').pop();
  ok(last.startsWith('Start the staging copy'), 'the last step');
  includes(last, 'gh workflow run staging.yml --repo "$GITHUB_REPOSITORY" --ref main -f sha="$GITHUB_SHA" || echo');
  ok(pub.indexOf('Start the staging copy') > pub.indexOf('Publish dist/ to the live branch'), 'after the publish');
});

test('the pay buttons on staging: with no sandbox links the premium sign-up and the Support page say payments can’t be tried there; with sandbox links the premium page carries them; the live build has none of it', async ({ site }) => {
  const none = buildStaging();
  try {
    eq(none.r.status, 0, none.r.stderr);
    const pm = none.read('premium/index.html');
    includes(pm, 'id="premium-signup"'); includes(pm, 'data-nopay="staging"'); excludes(pm, 'data-pay-month'); excludes(pm, 'buy.stripe.com');
    const js = none.read('assets/groups.js');
    includes(js, "pmBox.getAttribute('data-nopay') === 'staging'"); includes(js, 'payments can’t be tried here: Stripe’s sandbox links aren’t set up for it yet');
    const sup = none.read('support/index.html');
    includes(sup, 'Payments can’t be tried on staging'); includes(sup, 'Stripe’s sandbox in site.config.staging.json'); excludes(sup, 'The link for chipping in is being set up'); excludes(sup, 'buy.stripe.com');
  } finally { none.done(); }
  const links = { month: 'https://buy.stripe.com/test_aaaaaaaa1', year: 'https://buy.stripe.com/test_bbbbbbbb2' };
  const sandbox = buildStaging({ overlay: { groups: { premiumPay: links, premiumBilling: '', stripeLinkIds: { premium: ['plink_test0000aaaa', 'plink_test0000bbbb'] } } } });
  try {
    eq(sandbox.r.status, 0, sandbox.r.stderr);
    const pm = sandbox.read('premium/index.html');
    includes(pm, `data-pay-month="${links.month}" data-pay-year="${links.year}"`); excludes(pm, 'data-nopay');
  } finally { sandbox.done(); }
  if (site.exists('premium/index.html')) excludes(site.read('premium/index.html'), 'data-nopay');
  if (site.exists('support/index.html')) excludes(site.read('support/index.html'), 'can’t be tried on staging');
});
