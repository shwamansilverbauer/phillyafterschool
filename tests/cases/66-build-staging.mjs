// The staging build (step S1; docs/staging.md), from a copy of the repository built with STAGING=1: every switch on, the
// bar and noindex on every page, robots.txt shutting search engines out and no sitemap, nothing on any page loaded from
// another site, no Klaviyo key or Google sign-in anywhere, every PHP file starting with the host check, the password
// rule with Stripe's webhook let through, and the copy written to staging/, never dist/. Then the builds that stop or
// lock themselves (no password file, a bad one, PREVIEW and STAGING together), and the tests' ordinary build holding
// none of it.
import fs from 'node:fs';
import path from 'node:path';
import { test, ok, eq, includes, excludes, matches } from '../lib/harness.mjs';
import { buildStaging, filesIn, PASSWORD_FILE } from '../lib/staging.mjs';

const BAR = 'Staging: not the real site.';
const HOST = 'staging.phillyafterschool.org';

test('a staging build: every switch on, the bar, “Staging:” and noindex on every page, robots.txt shutting search engines out, no sitemap, nothing loaded from another site, and the copy written to staging/', async () => {
  const b = buildStaging();
  try {
    eq(b.r.status, 0, b.r.stderr);
    includes(b.r.stdout, 'into staging/');
    ok(!fs.existsSync(path.join(b.work, 'dist')), 'nothing written to dist/');
    // every switch on, whatever data/switches.json says: the switches page as this build has them
    const sw = JSON.parse(/\$SWITCHES = json_decode\('(.*?)', true\);/.exec(b.read('edit/switches/index.php'))[1].replace(/\\'/g, "'").replace(/\\\\/g, '\\'));
    ok(sw.length >= 9, 'the switches are listed');
    for (const s of sw) ok(s.live === true, `${s.name} is on`);
    for (const page of ['sign-up-dates/index.html', 'sponsored/index.html', 'closures/index.html']) ok(b.has(page), page + ' is built: its switch is on');
    const conf = JSON.parse(/\$CFG = json_decode\('(.*?)', true\);/s.exec(b.read('groups/api.php'))[1].replace(/\\'/g, "'").replace(/\\\\/g, '\\'));
    eq(conf.readBack, true); eq(conf.moreFields, true); deepIncl(conf.requests, 'pickup');
    eq(conf.closures.watch, true); eq(conf.closures.families, true);
    // the staging settings: its own address, a made-up owner, no ops or backup repository, no Google sign-in
    eq(conf.siteUrl, 'https://' + HOST); eq(conf.admins.join(), 'owner@example.com'); eq(conf.opsRepo, ''); eq(conf.backupRepo, ''); eq(conf.googleClientId, '');
    // every page: the bar after <body>, "Staging:" before its title, noindex
    const pages = filesIn(b.out, /\.html$/);
    ok(pages.length > 500, 'the pages are there');
    let barred = 0;
    for (const rel of pages) {
      const h = b.read(rel);
      matches(h, /<meta name="robots" content="noindex/, rel + ' is noindex');
      if (h.includes('<body>')) { includes(h, '<body>\n<div class="staging-bar"', rel + ' has the bar'); eq(h.split(BAR).length, 2, rel + ' has the bar once'); barred++; }
      else matches(h, /http-equiv="refresh"/, rel + ' has no <body> because it only sends the visitor on');
      // nothing loaded from another site, and no Klaviyo, Tag Manager or Google sign-in
      for (const m of h.matchAll(/\b(?:src|srcset|poster)="([^"]*)"/g)) ok(!/^(https?:)?\/\//.test(m[1]) || m[1].startsWith('https://' + HOST + '/'), `${rel} loads ${m[1]}`);
      for (const m of h.matchAll(/<link\b[^>]*\bhref="([^"]*)"[^>]*>/g)) ok(!/^(https?:)?\/\//.test(m[1]) || m[1].startsWith('https://' + HOST + '/'), `${rel} links ${m[1]} into the page`);
      for (const w of ['googletagmanager', 'static.klaviyo.com', 'a.klaviyo.com', 'accounts.google.com', 'data-google=', 'data-kl-key=', 'clarity.ms']) excludes(h, w, rel);
      ok(!/data-dates-key="[^"]/.test(h), rel + ' has no Klaviyo key');
    }
    ok(barred > 500, 'the pages carry the bar');
    matches(b.read('index.html'), /<title>Staging: /);
    // the sign-up form for dates by email sends nothing on staging (it says it is a preview)
    if (b.has('alerts/index.html')) ok(!/data-alerts\b(?![^>]*data-preview="1")[^>]*>/.test(b.read('alerts/index.html')), 'the alerts form sends nothing');
    // the admin pages: the bar in the frame, and nothing from another site
    const needs = b.read('edit/needs/index.php');
    includes(needs, '<body>\n<div class="staging-bar"'); includes(needs, 'class="adm-top"'); includes(needs, '<title>Staging: ');
    // search engines: shut out, and no sitemap or IndexNow key
    eq(b.read('robots.txt'), 'User-agent: *\nDisallow: /\n');
    ok(!b.has('sitemap.xml'), 'no sitemap');
    ok(!filesIn(b.out, /^[a-f0-9]{32}\.txt$/).length, 'no IndexNow key file');
  } finally { b.done(); }
});

// the API's config, which has every kind of a list switch on
function deepIncl(list, x) { ok(Array.isArray(list) && list.includes(x), `expected ${JSON.stringify(list)} to include ${x}`); }

test('a staging build’s server files: every PHP file starts with the host check and parses, the outbox page is there, the mail, GitHub, push and Google calls are swapped for the outbox’s, and .htaccess asks for the password everywhere but Stripe’s webhook', async () => {
  const b = buildStaging();
  try {
    eq(b.r.status, 0, b.r.stderr);
    const php = filesIn(b.out, /\.php$/);
    ok(php.includes('outbox/index.php') && php.includes('groups/api.php') && php.includes('edit/send.php'), 'the server files are there');
    for (const rel of php) {
      const s = b.read(rel);
      includes(s, `define('PAS_STAGING', '${HOST}');`, rel + ' has the host check');
      const lint = (await import('node:child_process')).spawnSync('php', ['-l', path.join(b.out, rel)], { encoding: 'utf8' });
      eq(lint.status, 0, rel + ' parses: ' + lint.stdout + lint.stderr);
      excludes(s, 'api.postmarkapp.com', rel + ' has no Postmark mailer');
    }
    // the API: strict types first, then the host check; the swapped functions kept as *_real and the outbox's in their place
    const api = b.read('groups/api.php');
    ok(api.indexOf('declare(strict_types=1);') < api.indexOf("define('PAS_STAGING'"), 'the host check comes after declare(strict_types=1)');
    for (const f of ['db', 'offsite_gh', 'push_send', 'owner_push', 'http_get', 'lf_link_opens']) { includes(api, `function ${f}_real(`); eq(api.split(`function ${f}(`).length, 2, f + '() once, the outbox’s'); }
    includes(api, "function pas_postmark($fromName, $from, $to, $subject, $text, $html = '', $replyTo = '', $kind = '') {\n  pas_outbox_add('email'");
    includes(api, 'function cl_fetch_real('); includes(api, "function staging_seed(PDO $db)");
    const sw = b.read('edit/switches/index.php');
    includes(sw, 'function gh_real('); includes(sw, "function gh($method, $path, $body = null) { return pas_staging_github(");
    includes(b.read('edit/closures/index.php'), 'function cl_fetch_real(');
    // the password: every address, from the path the build was given; Stripe's webhook let through by its own folder
    const ht = b.read('.htaccess');
    includes(ht, `AuthType Basic\nAuthName "Philly After School staging"\nAuthUserFile "${PASSWORD_FILE}"\nRequire valid-user\n`);
    ok(ht.indexOf('AuthType Basic') < ht.indexOf('ErrorDocument'), 'the password comes first');
    includes(ht, `RewriteCond %{HTTP_HOST} !^staging\\.phillyafterschool\\.org$ [NC]\nRewriteRule ^ - [F,L]`);
    excludes(ht, 'RewriteRule ^ https://staging', 'no www rule');
    includes(ht, 'Header always set X-Robots-Tag "noindex, nofollow"');
    matches(ht, /Header always set Content-Security-Policy "default-src 'self';[^"]*connect-src 'self';[^"]*"/);
    excludes(ht, 'htpasswd"\nRequire all granted');
    eq(b.read('stripe/.htaccess').trim().split('\n').pop(), 'Require all granted');
    ok(b.has('stripe/hook.php'), 'the webhook is there');
    ok(!filesIn(b.out, /^\.htaccess$/).some(f => f !== '.htaccess' && f !== 'stripe/.htaccess'), 'no other folder lets anyone in');
    // no secret and no key file in the copy
    for (const f of ['phillyafterschool-postmark.key', 'phillyafterschool-github.key', 'phillyafterschool-stripe.key']) ok(!b.has(f), f);
  } finally { b.done(); }
});

test('a staging build without STAGING_PASSWORD_FILE turns everyone away; a bad path, and PREVIEW with STAGING, stop the build', async () => {
  const no = buildStaging({ env: { STAGING_PASSWORD_FILE: null } });
  try {
    eq(no.r.status, 0, no.r.stderr);
    includes(no.r.stdout, 'STAGING_PASSWORD_FILE isn');
    matches(no.read('.htaccess'), /^# A staging copy built without STAGING_PASSWORD_FILE[^\n]*\nRequire all denied\n/);
    excludes(no.read('.htaccess'), 'AuthUserFile');
  } finally { no.done(); }
  const bad = buildStaging({ env: { STAGING_PASSWORD_FILE: 'relative/.htpasswd' } });
  try { eq(bad.r.status, 1); includes(bad.r.stderr, 'STAGING_PASSWORD_FILE must be the full path'); } finally { bad.done(); }
  const both = buildStaging({ env: { PREVIEW: '1' } });
  try { eq(both.r.status, 1); includes(both.r.stderr, 'PREVIEW=1 and STAGING=1 are two different builds'); } finally { both.done(); }
});

test('the tests’ ordinary build holds none of staging: no outbox, no bar, no host check, no seed, and robots.txt and the sitemap as before', async ({ site }) => {
  ok(!site.exists('outbox/index.php'), 'no outbox');
  for (const rel of ['index.html', 'nebinger/index.html', 'account/index.html']) { excludes(site.read(rel), 'staging-bar'); excludes(site.read(rel), 'Staging:'); }
  for (const rel of ['groups/api.php', 'edit/send.php', 'edit/needs/index.php', 'outbox/index.php'].filter(r => site.exists(r))) {
    const s = site.read(rel);
    for (const w of ['PAS_STAGING', 'pas_outbox', 'staging_seed', '_real(']) excludes(s, w, rel);
  }
  includes(site.read('robots.txt'), 'Allow: /'); ok(site.exists('sitemap.xml'));
  excludes(fs.readFileSync(path.join(site.pub, '.htaccess'), 'utf8'), 'AuthType');
});
