// The admin's own frame (step A10 of the master plan; docs/setup.md, "Site admins"), read from the pages' source as the
// server writes it. Every admin page but the sign-in is in the frame (a top bar, the side menu in groups, the page
// beside it) with neither the public menu nor the footer, and loads nothing from another site. The side menu, written
// by the server, lists only the pages that person opens, in the groups of TEAM_GROUPS and only the groups that have
// one; it marks the open page; and a page's count there is the admin home's, worked out by the same helper. The admin
// home's cards sit under the same headings in the same order. The sign-in page is as it was, no public page carries an
// admin page's address, and the build stops on an admin page with no group or with two. Made-up names only.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test, ok, eq, deepEq, includes, excludes, someone, ROOT, TODAY } from '../lib/harness.mjs';
import { programs } from '../lib/data.mjs';

const form = o => { const p = new URLSearchParams(); for (const [k, v] of Object.entries(o)) for (const x of [].concat(v)) p.append(k, x); return p.toString(); };
async function get(site, rel, cookie) {
  const r = await fetch(`${site.base}/edit/${rel}`, { headers: cookie ? { Cookie: cookie } : {}, redirect: 'manual' });
  return { status: r.status, to: r.headers.get('location') || '', html: await r.text() };
}
async function post(site, rel, fields, cookie) {
  const r = await fetch(`${site.base}/edit/${rel}`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: form(fields), redirect: 'manual' });
  return decodeURIComponent((r.headers.get('location') || '').replace(/^.*?said=/, ''));
}
const csrf = h => /name="csrf" value="([0-9a-f]{64})"/.exec(h)[1];
// The side menu as the page has it: each group's heading and its links, with the count beside a name and its sentence.
function side(html) {
  const a = html.indexOf('<nav class="adm-side"');
  if (a < 0) return null;
  const nav = html.slice(a, html.indexOf('</nav>', a));
  return nav.split('<div class="adm-group">').slice(1).map(g => ({
    heading: (/<p class="adm-gh" aria-hidden="true">([^<]*)<\/p>/.exec(g) || [])[1] || '',
    pages: [...g.matchAll(/<a href="([^"]*)"( aria-current="page")?><span class="adm-name">([^<]*)<\/span>(?:<span class="adm-n( adm-wait)?" aria-hidden="true">([^<]*)<\/span><span class="vh">: ([^<]*)<\/span>)?<\/a>/g)]
      .map(m => ({ href: m[1], here: !!m[2], name: m[3], wait: !!m[4], n: m[5] || '', say: m[6] || '' })),
  }));
}
const names = groups => groups.map(g => [g.heading, g.pages.map(p => p.name)]);
// The admin home's cards: each heading and its cards, with the card's count line.
const cards = html => html.split('<section class="ah-group">').slice(1).map(g => ({
  heading: (/^\s*<h2>([^<]*)<\/h2>/.exec(g) || [])[1] || '',
  pages: [...g.matchAll(/<a class="panel ah-page" href="([^"]*)">\s*<h3>([^<]*)<\/h3>\s*(?:<p class="ah-count">([^<]*)<\/p>)?/g)].map(m => ({ href: m[1], name: m[2], count: m[3] || '' })),
}));

const OWNER = [
  ['', ['Admin home']],
  ['To do', ['Needs you', 'Claims', 'Updates to approve', 'The queue']],
  ['Listings', ['Listings', 'Premium listings', 'Families asking']],   // Listings: step A3
  ['Words and emails', ['Edit the site’s wording', 'The site’s emails', 'Emails out']],   // Emails out: step A2
  ['Numbers', ['Site numbers', 'By school']],
  ['Running the site', ['What the autopilot merged', 'School closings', 'Switches', 'Who did what']],   // School closings: step P8; Who did what: step A4
  ['People', ['People']],
];
const ADDRESSES = ['home/', 'needs/', 'claims/', 'updates/', 'queue/', 'listings/', 'premium/', 'requests/', '', 'emails/', 'sent/', 'stats/', 'stats/schools/', 'autopilot/', 'switches/', 'actions/', 'people/'];

test('the frame: every admin page is in it, with a top bar and the side menu and neither the public menu nor the footer; quiet and out of search engines; the sign-in page as it was', async ({ site }) => {
  const owner = site.adminCookie();
  for (const rel of ADDRESSES) {
    const p = await get(site, rel, owner);
    eq(p.status, 200, rel || 'edit/');
    const at = rel || 'edit/', up = '../'.repeat(rel.split('/').filter(Boolean).length);   // By school is one level further down (step P9a)
    includes(p.html, '<header class="adm-top">', at); includes(p.html, '<nav class="adm-side" aria-label="Admin pages">', at); includes(p.html, '<main class="adm-main" id="adm-page"', at);
    includes(p.html, 'class="adm-skip" href="#adm-page"', at); includes(p.html, '<details class="adm-menu"><summary>Menu</summary>', at);
    includes(p.html, 'assets/admin.css', at); includes(p.html, '<meta name="robots" content="noindex">', at);
    excludes(p.html, 'id="site-nav"', `${at}: no public menu`); excludes(p.html, '<footer class="foot"', `${at}: no footer`);
    excludes(p.html, 'googletagmanager', `${at}: quiet`); excludes(p.html, 'klaviyo', `${at}: quiet`);
    excludes(p.html, '<?php', `${at}: the server ran it all`);
    // the top bar: the mark and "Admin" to the admin home, the site, and the account's own links
    includes(p.html, `<a class="adm-brand" href="${up}home/">`, at);
    includes(p.html, `>View the site</a>`, at); includes(p.html, '>My Profile</a>', at); includes(p.html, `href="${up}?out=1">Sign out</a>`, at);
    // the page's own "Admin home" button is gone: the frame has one
    excludes(p.html, '<a class="btn" href="../home/">Admin home</a>', at);
    // the open page is marked, once, in the side menu
    const s = side(p.html), here = s.flatMap(g => g.pages).filter(x => x.here);
    eq(here.length, 1, `${at}: one page marked`);
    eq(here[0].href, up + rel || './', `${at}: the open page is the one marked`);
    // the same menu, folded behind "Menu" for a phone
    const fold = p.html.slice(p.html.indexOf('<details class="adm-menu">'), p.html.indexOf('</details>', p.html.indexOf('<details class="adm-menu">')));
    eq((fold.match(/<li>/g) || []).length, s.flatMap(g => g.pages).length, `${at}: the phone's menu has the same pages`);
  }
  // The sign-in page is unchanged: the public layout, no frame.
  const out = await get(site, '');
  eq(out.status, 200); includes(out.html, 'Sign in to edit'); includes(out.html, 'id="site-nav"'); includes(out.html, '<footer class="foot"');
  excludes(out.html, 'adm-top'); excludes(out.html, 'admin.css'); excludes(out.html, 'pas-team');
});

test('the side menu, from the server: an owner gets every page in the seven groups; Marketing, Creative and Editor only theirs, and only the groups that have one; the admin home’s cards under the same headings', async ({ site }) => {
  const owner = site.adminCookie();
  fs.rmSync(path.join(site.dir, 'phillyafterschool-people-write.json'), { force: true });
  let home = await get(site, 'home/', owner);
  deepEq(names(side(home.html)), OWNER, 'an owner: every page, every group, in order');
  // The admin home: the same headings in the same order, each with the cards of its pages (the admin home has none of
  // its own, so its group is left out).
  deepEq(cards(home.html).map(g => [g.heading, g.pages.map(c => c.name)]), OWNER.slice(1), 'the cards follow the side menu');
  // Each card opens its page, and the side menu's link goes to the same place.
  for (const g of cards(home.html)) for (const c of g.pages) eq(side(home.html).flatMap(x => x.pages).find(x => x.name === c.name).href, c.href, c.name);

  const people = [['marketing', 'Sam'], ['creative', 'Rae'], ['editor', 'Ed']].map(([preset, name]) => ({ preset, name, email: someone('frame-' + preset) }));
  let page = await get(site, 'people/', owner);
  for (const x of people) includes(await post(site, 'people/', { csrf: csrf(page.html), do: 'add', email: x.email, name: x.name, preset: x.preset }, owner), `${x.name} is on the team`);
  const want = {
    marketing: [['', ['Admin home']], ['To do', ['Claims', 'Updates to approve']], ['Listings', ['Listings', 'Premium listings', 'Families asking']], ['Words and emails', ['Edit the site’s wording']], ['Numbers', ['Site numbers', 'By school']], ['Running the site', ['Switches']]],
    creative: [['', ['Admin home']], ['Words and emails', ['Edit the site’s wording', 'The site’s emails', 'Emails out']], ['Running the site', ['Switches']]],
    editor: [['', ['Admin home']], ['To do', ['Needs you', 'Claims', 'Updates to approve', 'The queue']], ['Listings', ['Listings', 'Premium listings', 'Families asking']], ['Words and emails', ['Edit the site’s wording', 'The site’s emails', 'Emails out']], ['Numbers', ['Site numbers', 'By school']], ['Running the site', ['What the autopilot merged', 'School closings', 'Switches']]],   // Decide opens School closings (step P8)
  };
  for (const x of people) {
    const cookie = 'pas_s=' + site.seed(x.email, x.name).sid;
    // the same menu on every page they open, and the admin home's cards under the same headings
    for (const rel of ['home/', 'switches/', '']) {
      const p = await get(site, rel, cookie);
      eq(p.status, 200, `${x.preset} ${rel}`);
      deepEq(names(side(p.html)), want[x.preset], `${x.preset} on ${rel || 'edit/'}`);
    }
    home = await get(site, 'home/', cookie);
    deepEq(cards(home.html).map(g => [g.heading, g.pages.map(c => c.name)]), want[x.preset].slice(1), `${x.preset}: the admin home`);
    excludes(home.html, '>People<', `${x.preset}: no People anywhere`);
    // A page they can't open is still refused on the server, whatever the menu drew.
    eq((await get(site, 'people/', cookie)).to, '../home/', `${x.preset}: People refused`);
  }
  // Taking someone off: their menu, like their pages, is gone on the next request.
  page = await get(site, 'people/', owner);
  includes(await post(site, 'people/', { csrf: csrf(page.html), do: 'remove', email: people[0].email }, owner), 'is off the team');
  const gone = await get(site, 'home/', 'pas_s=' + site.seed(people[0].email, 'Sam').sid);
  eq(gone.status, 303); excludes(gone.html, 'adm-side');
  site.dropEditors('frame-');
});

test('counts: a page’s count in the side menu is the admin home’s, from one helper; Needs you’s, which needs GitHub, is on the admin home only', async (ctx) => {
  const { site } = ctx;
  const owner = site.adminCookie();
  // A manager's update waiting, so Updates to approve has something to count.
  const claims = await get(site, 'claims/', owner);
  const taken = new Set(site.sql('SELECT listing FROM claims').map(r => r.listing));
  const mine = 'p:' + programs().find(p => !p.scope && !taken.has('p:' + p.id)).id, mgr = someone('frame-mgr');
  site.seed(mgr, 'Mo', 'Reyes');
  includes(await post(site, 'claims/', { csrf: csrf(claims.html), do: 'claim_grant', email: mgr, listing: mine }, owner), 'now holds');
  await ctx.api().as(mgr).okay('POST', 'edit_add', { listing: mine, body: 'Our hours are now 3 to 6 pm, Monday to Friday.' });

  const home = await get(site, 'home/', owner);
  const menu = side(home.html).flatMap(g => g.pages), byHref = Object.fromEntries(cards(home.html).flatMap(g => g.pages).map(c => [c.href, c]));
  const counted = menu.filter(x => x.n);
  // Always a number: Site numbers, Switches, Listings (step A3), Premium listings and People. Updates to approve has one waiting. Families
  // asking has one only when an ask waits at a listing nobody has claimed, which earlier tests may have left.
  for (const name of ['Listings', 'People', 'Premium listings', 'Site numbers', 'Switches', 'Updates to approve']) ok(counted.some(x => x.name === name), `${name} has a count`);
  for (const x of counted) ok(['Listings', 'People', 'Premium listings', 'Site numbers', 'Switches', 'Updates to approve', 'Families asking'].includes(x.name), `${x.name}: only pages whose cards carry a count`);
  for (const x of counted) eq(x.say, byHref[x.href].count, `${x.name}: the side menu says what the card says`);
  const upd = counted.find(x => x.name === 'Updates to approve');
  ok(upd.wait && Number(upd.n) >= 1, 'something waiting is marked as waiting');
  eq(upd.say, `${upd.n} waiting.`);
  ok(!counted.find(x => x.name === 'Site numbers').wait, 'a plain number is not');
  eq(byHref['../stats/'].count, `${counted.find(x => x.name === 'Site numbers').n} accounts.`);
  // Needs you: a count on the admin home, none in the side menu.
  const needs = menu.find(x => x.name === 'Needs you');
  eq(needs.n, ''); ok(byHref['../needs/'].count.length > 0, 'the admin home still has its line');
  // The same counts on any other admin page.
  const stats = side((await get(site, 'stats/', owner)).html).flatMap(g => g.pages).filter(x => x.n);
  deepEq(stats.map(x => [x.name, x.n, x.say]), counted.map(x => [x.name, x.n, x.say]));
  // Counts only: nobody is named in the frame.
  const frame = home.html.slice(0, home.html.indexOf('<main'));
  excludes(frame, mgr); excludes(frame, 'Reyes'); excludes(frame, '@example');
});

test('the public site carries no admin page’s address: the one "Admin" link is drawn in the browser, from site.js', async ({ site }) => {
  const pages = ['index.html', 'schools/index.html', 'account/index.html', 'profile/index.html', 'managers/index.html', 'sign-up-dates/index.html'].filter(f => site.exists(f));
  ok(pages.length >= 4, pages.join(' '));
  for (const f of pages) {
    const html = site.read(f);
    for (const rel of ADDRESSES.filter(Boolean)) excludes(html, 'edit/' + rel, `${f}: edit/${rel}`);
    excludes(html, 'id="admin-link"', `${f}: the link isn't in the page`);
  }
  // site.js draws one link to the admin home, and no list of admin pages.
  const js = site.read('assets/site.js');
  includes(js, "a.id = 'admin-link'"); includes(js, "'edit/home/'"); includes(js, "store('pas-team')");
  for (const rel of ['needs/', 'claims/', 'updates/', 'queue/', 'people/', 'switches/', 'stats/']) excludes(js, `'edit/${rel}'`, `site.js has no edit/${rel}`);
  excludes(js, 'admin-menu'); excludes(site.read('assets/site.css'), 'has-admin');
  // The frame's styles are in a file only the admin pages load.
  ok(site.exists('assets/admin.css'));
  for (const f of pages) excludes(site.read(f), 'admin.css', f);
});

// A copy of the repository with TEAM_GROUPS changed, built.
function buildWith(change, env = {}) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-frame-'));
  for (const f of ['build.mjs', 'site.config.json', 'data', 'src', 'email', 'scripts']) fs.cpSync(path.join(ROOT, f), path.join(work, f), { recursive: true });
  const file = path.join(work, 'build.mjs'), src = fs.readFileSync(file, 'utf8'), changed = change(src);
  fs.writeFileSync(file, changed);
  const r = spawnSync('node', ['build.mjs'], { cwd: work, encoding: 'utf8', env: { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1', ...env }, maxBuffer: 64e6 });
  return { ok: r.status === 0, changed: changed !== src, out: (r.stdout || '') + (r.stderr || ''), work, done: () => fs.rmSync(work, { recursive: true, force: true }) };
}

test('the build stops on an admin page in no group, or in two; and the preview’s two edit pages are in the frame with their menu written in', async () => {
  const none = buildWith(src => src.replace("['To do', ['edit/needs/', 'edit/claims/', 'edit/updates/', 'edit/queue/']]", "['To do', ['edit/needs/', 'edit/claims/', 'edit/updates/']]"));
  try {
    ok(none.changed, 'TEAM_GROUPS has the To do group as the test expects');
    ok(!none.ok, 'the build stopped'); includes(none.out, 'The admin page edit/queue/ (The queue) is in no group in TEAM_GROUPS');
  } finally { none.done(); }
  const two = buildWith(src => src.replace("['Numbers', ['edit/stats/', 'edit/stats/schools/']]", "['Numbers', ['edit/stats/', 'edit/stats/schools/', 'edit/claims/']]"));
  try {
    ok(two.changed); ok(!two.ok, 'the build stopped'); includes(two.out, 'The admin page edit/claims/ (Claims) is in 2 groups');
  } finally { two.done(); }
  // The preview has no sign-in and no server: its edit page and emails page are in the frame, with no PHP in them.
  const pv = buildWith(src => src, { PREVIEW: '1' });
  try {
    ok(pv.ok, pv.out.slice(-800));
    for (const rel of ['edit/index.html', 'edit/emails/index.html']) {
      const html = fs.readFileSync(path.join(pv.work, 'preview', rel), 'utf8');
      excludes(html, '<?php', rel); includes(html, '<nav class="adm-side"', rel); excludes(html, 'id="site-nav"', rel);
      deepEq(names(side(html)), [['Words and emails', ['Edit the site’s wording', 'The site’s emails']]], rel);
      excludes(html, '?out=1', `${rel}: nothing to sign out of`);
    }
  } finally { pv.done(); }
});
