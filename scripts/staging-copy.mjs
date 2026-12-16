// The staging copy, put up (step S2 of the master plan; docs/staging.md). Run by .github/workflows/staging.yml after
// each publish, in a checkout of the commit that publish built:
//
//   node scripts/staging-copy.mjs <folder>        build the staging copy, check it, and put it into <folder>
//   node scripts/staging-copy.mjs --check [dir]   only the checks, on a copy already built (staging/ unless given)
//
// <folder> is a clone of the staging-live branch, which staging.phillyafterschool.org deploys: everything in it but .git
// is replaced by the new copy, and the workflow commits and pushes it. The build is STAGING=1 node build.mjs, into
// staging/, with STAGING_PASSWORD_FILE as the job has it (without it the copy's .htaccess turns everyone away).
//
// Before anything goes up, the copy is checked for what makes it staging: the password (or everyone turned away) and
// the host rule in .htaccess, Stripe's webhook the only folder let through, noindex and the bar on every page, the host
// check at the top of every PHP file, the outbox, robots.txt shutting search engines out, no sitemap or IndexNow key,
// and nothing on a page loaded from another site. A build that stops, or a check that fails, ends here with what is
// wrong in plain words (exit 1): nothing goes up, and staging keeps the copy it had. This never writes dist/ or touches
// the live branch.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// What staging's own settings say: its address, and the IndexNow key a live build writes a file for.
export function stagingSettings(root = ROOT) {
  const live = JSON.parse(fs.readFileSync(path.join(root, 'site.config.json'), 'utf8'));
  const st = JSON.parse(fs.readFileSync(path.join(root, 'site.config.staging.json'), 'utf8'));
  const siteUrl = String(st.siteUrl || '').replace(/\/+$/, '');
  return { siteUrl, host: siteUrl.replace(/^https?:\/\//, ''), liveUrl: String(live.siteUrl || '').replace(/\/+$/, ''), indexNowKey: String(live.indexNowKey || '') };
}

// Every file under a folder, as paths relative to it.
function walk(dir) {
  const out = [];
  const go = d => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) go(p); else out.push(path.relative(dir, p).split(path.sep).join('/')); } };
  go(dir);
  return out;
}

// The checks. Gives a list of what is wrong, empty when the copy is fit to go up.
export function checkStaging(dir, { siteUrl, host, liveUrl, indexNowKey }) {
  const bad = [];
  if (!fs.existsSync(path.join(dir, 'index.html'))) return [`there is no staging copy in ${dir} (no index.html)`];
  const read = rel => fs.readFileSync(path.join(dir, rel), 'utf8');
  const has = rel => fs.existsSync(path.join(dir, rel));
  const files = walk(dir);
  if (!host || !/^[a-z0-9.-]+$/.test(host)) bad.push('site.config.staging.json has no siteUrl of its own');
  if (siteUrl && siteUrl === liveUrl) bad.push('site.config.staging.json gives the live site’s own address');
  // .htaccess: the password (or everyone turned away), the host rule, noindex, and the browser held to staging's own address
  const ht = has('.htaccess') ? read('.htaccess') : '';
  const locked = /\nAuthUserFile "\/[^"\n]+"\nRequire valid-user\n/.test(ht) || /\nRequire all denied\n/.test(ht);
  if (!locked) bad.push('.htaccess asks for no password and doesn’t turn everyone away');
  if (!ht.includes(`RewriteCond %{HTTP_HOST} !^${host.replace(/\./g, '\\.')}$ [NC]\nRewriteRule ^ - [F,L]`)) bad.push(`.htaccess doesn’t turn away every address but ${host}`);
  if (!ht.includes('Header always set X-Robots-Tag "noindex, nofollow"')) bad.push('.htaccess doesn’t tell search engines to stay out');
  if (!/Header always set Content-Security-Policy "default-src 'self';/.test(ht)) bad.push('.htaccess doesn’t hold pages to staging’s own address');
  for (const f of files.filter(f => /(^|\/)\.htaccess$/.test(f) && f !== '.htaccess')) {
    if (f === 'stripe/.htaccess') continue;   // Stripe's webhook: it can't give a password, and checks Stripe's signature itself
    if (/Require all granted|Satisfy any/i.test(read(f))) bad.push(`${f} lets people in without the password`);
  }
  // search engines
  if (!has('robots.txt') || read('robots.txt') !== 'User-agent: *\nDisallow: /\n') bad.push('robots.txt doesn’t shut search engines out');
  if (has('sitemap.xml')) bad.push('there is a sitemap.xml');
  if (indexNowKey && has(indexNowKey + '.txt')) bad.push('the IndexNow key file is there');
  // the outbox, and the host check at the top of every PHP file
  if (!has('outbox/index.php')) bad.push('there is no outbox page (outbox/index.php)');
  const php = files.filter(f => f.endsWith('.php'));
  for (const f of php) if (!read(f).includes(`define('PAS_STAGING', '${host}');`)) bad.push(`${f} has no staging host check`);
  // every page: noindex, the bar after <body>, and nothing loaded from another site
  const pages = files.filter(f => f.endsWith('.html'));
  if (!has('index.html') || !read('index.html').includes(`<link rel="canonical" href="${siteUrl}/">`)) bad.push(`the home page doesn’t say it is at ${siteUrl}`);
  const open = [], unbarred = [], outside = new Map();   // outside: a page, and the first thing it loads from elsewhere
  for (const f of [...pages, ...php.filter(f => f.endsWith('index.php'))]) {
    const h = read(f);
    if (/<head[\s>]/.test(h) && !/<meta name="robots" content="noindex/.test(h)) open.push(f);
    if (h.includes('<body>') && !h.includes('<body>\n<div class="staging-bar"')) unbarred.push(f);
    for (const m of h.matchAll(/\b(?:src|srcset|poster)="((?:https?:)?\/\/[^"]*)"/g)) if (!m[1].startsWith(siteUrl + '/') && !outside.has(f)) outside.set(f, m[1].slice(0, 80));
    for (const w of ['googletagmanager', 'static.klaviyo.com', 'accounts.google.com/gsi', 'clarity.ms']) if (h.includes(w) && !outside.has(f)) outside.set(f, w);
  }
  const some = (list, one, many) => { if (list.length) bad.push(`${list.length} ${list.length === 1 ? 'page ' + one : 'pages ' + many}: ${list.slice(0, 5).join(', ')}${list.length > 5 ? ', …' : ''}`); };
  some(open, 'isn’t noindex', 'aren’t noindex');
  some(unbarred, 'has no staging bar', 'have no staging bar');
  some([...outside].map(([f, what]) => `${f} (${what})`), 'loads something from another site', 'load something from another site');
  return bad;
}

// Puts the copy into the folder: everything there but .git goes first.
export function putInto(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const f of fs.readdirSync(to)) if (f !== '.git') fs.rmSync(path.join(to, f), { recursive: true, force: true });
  fs.cpSync(from, to, { recursive: true });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const stop = (why, list = []) => { console.error(`\nThe staging copy didn’t go up: ${why}${list.length ? ':\n- ' + list.join('\n- ') : '.'}\nStaging keeps the copy it had, and nothing on the live site changed.\n`); process.exit(1); };
  const settings = stagingSettings();
  if (args[0] === '--check') {
    const dir = path.resolve(args[1] || path.join(ROOT, 'staging'));
    const bad = checkStaging(dir, settings);
    if (bad.length) stop('the copy doesn’t say it is staging everywhere', bad);
    console.log(`The staging copy in ${path.relative(process.cwd(), dir) || '.'} says it is staging everywhere.`);
    process.exit(0);
  }
  if (args.length !== 1 || args[0].startsWith('-')) { console.error('Use: node scripts/staging-copy.mjs <folder>   (or --check [dir])'); process.exit(2); }
  const into = path.resolve(args[0]);
  if (into === ROOT || ROOT.startsWith(into + path.sep)) stop('the folder to put it into is this repository');
  const env = { ...process.env, STAGING: '1' };
  delete env.PREVIEW;
  const r = spawnSync(process.execPath, ['build.mjs'], { cwd: ROOT, env, stdio: 'inherit' });
  if (r.status !== 0) stop('the build stopped (its message is above)');
  const out = path.join(ROOT, 'staging');
  const bad = checkStaging(out, settings);
  if (bad.length) stop('the copy doesn’t say it is staging everywhere', bad);
  putInto(out, into);
  if (!/\nAuthUserFile "/.test(fs.readFileSync(path.join(out, '.htaccess'), 'utf8'))) console.log('Note: built without STAGING_PASSWORD_FILE, so staging turns everyone away until the Actions variable is set (docs/staging.md, "Putting staging up").');
  console.log(`The staging copy (${settings.siteUrl}) is ready in ${path.relative(process.cwd(), into) || '.'}.`);
}
