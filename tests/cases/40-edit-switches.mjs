// The switches page (/edit/switches/) and the admin home (/edit/home/), against the stand-in GitHub. A switch is turned
// by one commit to data/switches.json on main, after a step that says what turning it on or off does; only a site
// admin's account can turn one; the page says when a change is on its way and lists the recent ones. The admin home
// links every owner page with what waits on each. Nothing here reaches GitHub.
import fs from 'node:fs';
import path from 'node:path';
import { test, ok, eq, includes, excludes, matches } from '../lib/harness.mjs';

const fakeKey = () => ['github', 'pat', 'n'.repeat(48)].join('_');   // key-shaped, made here
const withKey = site => fs.writeFileSync(path.join(site.dir, 'phillyafterschool-github.key'), fakeKey() + '\n');
const noKey = site => { for (const f of ['phillyafterschool-github.key', 'phillyafterschool-github-check.json', 'phillyafterschool-switches-write.json']) fs.rmSync(path.join(site.dir, f), { force: true }); };
const form = o => new URLSearchParams(o).toString();
const ABOUT = 'Feature switches, turned on and off from /edit/switches/.';
// main's data/switches.json, as the tests' site was built with: every switch on.
const onMain = (github, v = { requests: ['pickup'], firstFollow: true, signupDates: true }) => github.repo.put('data/switches.json', JSON.stringify({ about: ABOUT, ...v }, null, 2) + '\n');
function pages(site, cookie = site.adminCookie()) {
  const get = async rel => { const r = await fetch(`${site.base}/edit/${rel}`, { headers: { Cookie: cookie }, redirect: 'manual' }); return { status: r.status, html: await r.text() }; };
  const post = async (rel, fields) => { const r = await fetch(`${site.base}/edit/${rel}`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: form(fields), redirect: 'manual' }); return { status: r.status, said: decodeURIComponent((r.headers.get('location') || '').replace(/^.*?said=/, '')) }; };
  const token = h => /name="t" value="([0-9a-f]{64})"/.exec(h)[1];
  return { get, post, token };
}

test('switches: each Phase 14 switch with what on and off do; turning one is a step that says what happens, then one commit to data/switches.json on main', async ({ site, github }) => {
  withKey(site); onMain(github);
  const { get, post, token } = pages(site);
  let p = await get('switches/');
  eq(p.status, 200);
  for (const name of ['Asks for pickup', 'The new account’s dates screen', 'The sign-up calendar']) includes(p.html, name);
  for (const id of ['pickup', 'firstFollow', 'signupDates']) includes(p.html, `data-switch="${id}" data-live="on"`);
  includes(p.html, 'noindex'); includes(p.html, 'Turn off');
  // The step before: what turning it off does, and a form with the page's own token.
  p = await get('switches/?ask=signupDates');
  includes(p.html, 'Turn off “The sign-up calendar”?'); includes(p.html, 'No page and no link to it'); includes(p.html, 'Yes, turn it off');
  const before = github.repo.commits.length, tok = token(p.html);
  let r = await post('switches/', { t: tok, id: 'signupDates', to: 'off' });
  eq(r.status, 303); includes(r.said, 'The sign-up calendar is turning off');
  eq(github.repo.commits.length, before + 1, 'one commit');
  const c = github.repo.commits.at(-1);
  eq(c.path, 'data/switches.json'); eq(c.branch, 'main'); includes(c.message, 'Switches: The sign-up calendar off'); excludes(c.message, '[skip ci]', 'the site publishes again');
  eq(github.repo.read('data/switches.json'), JSON.stringify({ about: ABOUT, requests: ['pickup'], firstFollow: true, signupDates: false }, null, 2).replace(/\[\n\s+"pickup"\n\s+\]/, '["pickup"]') + '\n', 'the same file, one line a switch, only that one changed');
  // The published site hasn't caught up yet: the page says the change is on its way, and lists it.
  p = await get('switches/');
  includes(p.html, 'data-switch="signupDates" data-live="on"'); includes(p.html, 'Turning off'); includes(p.html, 'The site is publishing this change');
  includes(p.html, 'Recent changes'); includes(p.html, 'Switches: The sign-up calendar off, from /edit/switches/');
  // A switch that is part of a list: only its own entry moves.
  r = await post('switches/', { t: tok, id: 'pickup', to: 'off' });
  includes(r.said, 'Asks for pickup is turning off');
  eq(JSON.parse(github.repo.read('data/switches.json')).requests.length, 0);
  r = await post('switches/', { t: tok, id: 'pickup', to: 'on' });
  eq(JSON.parse(github.repo.read('data/switches.json')).requests.join(','), 'pickup');
  // Already that way, an unknown switch, a word that isn't on or off, a stale token: nothing written.
  const n = github.repo.commits.length;
  r = await post('switches/', { t: tok, id: 'firstFollow', to: 'on' }); includes(r.said, 'was already on');
  r = await post('switches/', { t: tok, id: 'autopilot', to: 'on' }); includes(r.said, 'isn’t a switch on this page');
  r = await post('switches/', { t: tok, id: 'firstFollow', to: 'sideways' }); includes(r.said, 'isn’t a switch on this page');
  r = await post('switches/', { t: 'f'.repeat(64), id: 'firstFollow', to: 'off' }); includes(r.said, 'had run out');
  eq(github.repo.commits.length, n, 'nothing written');
  onMain(github); noKey(site);
});

test('switches: an editor sees them and can’t turn one; a stranger is sent to sign in; with no key on the server nothing can be turned', async ({ site, github }) => {
  const t = Date.now().toString(36);
  eq((await fetch(`${site.base}/edit/switches/`, { redirect: 'manual' })).status, 303, 'a stranger goes to sign in');
  eq((await fetch(`${site.base}/edit/home/`, { redirect: 'manual' })).status, 303);
  const admin = site.adminCookie();
  const editorEmail = `sw-editor-${t}@example.org`;
  eq((await fetch(`${site.base}/edit/send.php`, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: admin }, body: JSON.stringify({ action: 'editor_add', email: editorEmail, name: 'Robin' }) })).status, 200);
  withKey(site); onMain(github);
  const ed = pages(site, 'pas_s=' + site.seed(editorEmail, 'Robin').sid);
  const p = await ed.get('switches/');
  eq(p.status, 200); includes(p.html, 'The sign-up calendar'); excludes(p.html, '>Turn off<'); includes(p.html, 'Your account can see the switches but not turn them');
  excludes(p.html, 'name="t"', 'no form for an editor');
  // Even with the form's token (an admin's page has it), the server refuses an editor.
  const tok = ed.token((await pages(site, admin).get('switches/?ask=signupDates')).html);
  const before = github.repo.commits.length;
  const r = await ed.post('switches/', { t: tok, id: 'signupDates', to: 'off' });
  includes(r.said, 'Your account can see the switches but not turn them'); eq(github.repo.commits.length, before, 'an editor writes nothing');
  // No key on the server: the page shows what the site does and offers no buttons.
  noKey(site);
  const a = await pages(site).get('switches/');
  includes(a.html, 'the key file isn’t on the server'); excludes(a.html, '>Turn off<');
  await fetch(`${site.base}/edit/send.php`, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: admin }, body: JSON.stringify({ action: 'editor_drop', email: editorEmail }) });
});

test('the admin home: every owner page linked, what waits on Needs you, the switches, and the side menu listing them all', async ({ site, github }) => {
  withKey(site); onMain(github);
  const { get } = pages(site);
  const p = await get('home/');
  eq(p.status, 200);
  includes(p.html, '<h1>Admin home</h1>'); includes(p.html, 'noindex');
  for (const rel of ['../needs/', '../stats/', '../switches/', '../claims/', '../requests/', '../queue/', '../autopilot/', '../emails/', '../people/']) includes(p.html, `href="${rel}"`);
  matches(p.html, /(\d+ things? needs? you|Nothing needs you right now)/);
  matches(p.html, /\d+ accounts?\./);
  matches(p.html, /\b(\d+) of \1 on\./, 'the tests turn every switch on');
  excludes(p.html, '@example', 'nobody is named');
  // Every owner page opens for an admin, and links back home.
  for (const rel of ['switches/', 'home/', 'needs/', 'autopilot/', 'stats/', 'requests/', 'claims/', 'people/']) eq((await get(rel)).status, 200, rel);
  includes((await get('stats/')).html, 'href="../home/"'); includes((await get('needs/')).html, 'href="../home/"');
  // The side menu, written by the server into every admin page's frame (step A10), lists every page for an admin.
  const sideNav = p.html.slice(p.html.indexOf('<nav class="adm-side"'));
  for (const rel of ['../home/', '../needs/', '../switches/', '../stats/', '../claims/', '../premium/', '../updates/', '../requests/', '../queue/', '../autopilot/', '../', '../emails/', '../people/']) includes(sideNav, `<a href="${rel}"`);
  noKey(site);
});
