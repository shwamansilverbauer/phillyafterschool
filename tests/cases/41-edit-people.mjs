// People and permissions (step A1 of the master plan): /edit/people/ for owners, and each admin page and button checking
// its permission on the server. An owner adds a person from the page with a preset (Marketing, Creative, Editor), ticks
// or unticks what they can do, or takes them off; the person and each owner are emailed. Each preset opens only its
// pages, gets a menu of only those, and is refused the rest whatever its browser sends. A row from before permissions
// keeps everything an editor could do. Made-up names and addresses only; nothing reaches GitHub or an inbox.
import fs from 'node:fs';
import path from 'node:path';
import { test, ok, eq, includes, excludes, matches } from '../lib/harness.mjs';

const form = o => { const p = new URLSearchParams(); for (const [k, v] of Object.entries(o)) for (const x of [].concat(v)) p.append(k, x); return p.toString(); };
const sid = (site, email, first) => 'pas_s=' + site.seed(email, first).sid;
function pages(site, cookie) {
  const get = async rel => { const r = await fetch(`${site.base}/edit/${rel}`, { headers: cookie ? { Cookie: cookie } : {}, redirect: 'manual' }); return { status: r.status, to: r.headers.get('location') || '', html: await r.text() }; };
  const post = async (rel, fields) => { const r = await fetch(`${site.base}/edit/${rel}`, { method: 'POST', headers: { ...(cookie ? { Cookie: cookie } : {}), 'Content-Type': 'application/x-www-form-urlencoded' }, body: form(fields), redirect: 'manual' }); const to = r.headers.get('location') || ''; return { status: r.status, to, said: decodeURIComponent(to.replace(/^.*?said=/, '').replace(/#.*$/, '')) }; };
  const send = async body => { const r = await fetch(`${site.base}/edit/send.php${body ? '' : '?action=notes'}`, { method: body ? 'POST' : 'GET', headers: { ...(cookie ? { Cookie: cookie } : {}), 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, body: await r.json().catch(() => null) }; };
  return { get, post, send };
}
const token = html => /name="csrf" value="([0-9a-f]{64})"/.exec(html)[1];
const limitFile = site => path.join(site.dir, 'phillyafterschool-people-write.json');
const rowOf = (site, email) => site.sql(`SELECT email, name, preset, can, added_by FROM editors WHERE email = '${email}'`)[0];
// Who the server says an account is: the team list it tells that account alone.
const teamOf = async (ctx, email) => (await ctx.api().as(email).okay('GET', 'me')).user;
// An owner adds someone from People: the page's own token, then the form.
async function add(site, owner, email, name, preset) {
  const tok = token((await owner.get('people/')).html);
  return owner.post('people/', { csrf: tok, do: 'add', email, name, preset });
}

test('People: only an owner opens it; an owner adds Marketing and Creative from the page, each person and each owner is emailed, and the limits hold', async ({ site, mail }) => {
  fs.rmSync(limitFile(site), { force: true });
  const t = Date.now().toString(36);
  const owner = pages(site, site.adminCookie());
  // A stranger is sent to sign in; a parent's account is not on the team.
  eq((await pages(site).get('people/')).status, 303);
  const parent = await pages(site, sid(site, `ppl-parent-${t}@example.test`, 'Pat')).get('people/');
  eq(parent.status, 303); eq(parent.to, '../', 'a parent goes to the sign-in');
  // The page: owners first, from site.config.json, with no buttons; kept out of search engines.
  let p = await owner.get('people/');
  eq(p.status, 200); includes(p.html, '<h1>People</h1>'); includes(p.html, 'noindex');
  includes(p.html, site.admins[0]); includes(p.html, 'Owners are changed in <code>site.config.json</code>');
  for (const preset of ['Marketing', 'Creative', 'Editor']) includes(p.html, `>${preset}: `);
  excludes(p.html, 'value="publish"', 'Publish is not offered before step A5'); excludes(p.html, 'value="mail"'); excludes(p.html, 'value="switches"'); excludes(p.html, 'value="accounts"');
  includes(p.html, 'come with a second step at sign-in');

  // Marketing, from the page.
  const sam = `ppl-sam-${t}@example.test`, rae = `ppl-rae-${t}@example.test`;
  let r = await add(site, owner, sam, 'Sam', 'marketing');
  eq(r.status, 303); includes(r.said, 'Sam is on the team as Marketing, and has been emailed');
  let row = rowOf(site, sam);
  eq(row.preset, 'marketing'); eq(row.can, 'wording,numbers,listings'); eq(row.added_by, site.admins[0]);
  const hello = await mail.waitFor(sam, /on the team at/);
  includes(hello.TextBody, 'Admin added you to the team'); includes(hello.TextBody, sam);
  for (const name of ['Admin home', 'Site numbers', 'Claims', 'Updates to approve', 'Families asking', 'Edit the site’s wording']) includes(hello.TextBody, name);
  for (const name of ['Needs you', 'The queue', 'The site’s emails', 'People']) excludes(hello.TextBody, name);
  includes(hello.TextBody, '/edit/home/');
  for (const o of site.admins) { const m = await mail.waitFor(o, /Sam was added to the team/); includes(m.TextBody, 'as Marketing'); includes(m.TextBody, '/edit/people/'); }
  // Creative.
  r = await add(site, owner, rae, 'Rae', 'creative');
  includes(r.said, 'Rae is on the team as Creative');
  eq(rowOf(site, rae).can, 'wording,emails');
  await mail.waitFor(rae, /on the team at/);
  p = await owner.get('people/');
  includes(p.html, `data-person="${sam}" data-preset="marketing"`); includes(p.html, `data-person="${rae}" data-preset="creative"`);
  includes(p.html, 'not signed in yet');

  // What isn't let through: twice, an owner's address, no preset, no name, not an address, a stale form.
  const tok = token(p.html), before = site.sql('SELECT COUNT(*) AS n FROM editors')[0].n;
  includes((await owner.post('people/', { csrf: tok, do: 'add', email: sam, name: 'Sam', preset: 'creative' })).said, 'on the team already');
  includes((await owner.post('people/', { csrf: tok, do: 'add', email: site.admins[0], name: 'Me', preset: 'editor' })).said, 'That address is an owner');
  includes((await owner.post('people/', { csrf: tok, do: 'add', email: `x-${t}@example.test`, name: 'X', preset: 'admin' })).said, 'Pick a preset');
  includes((await owner.post('people/', { csrf: tok, do: 'add', email: `x-${t}@example.test`, name: '', preset: 'creative' })).said, 'Give them a name');
  includes((await owner.post('people/', { csrf: tok, do: 'add', email: 'not an address', name: 'X', preset: 'creative' })).said, 'doesn’t look like an email');
  includes((await owner.post('people/', { csrf: 'f'.repeat(64), do: 'add', email: `x-${t}@example.test`, name: 'X', preset: 'creative' })).said, 'had run out');
  // An owner can't be changed or removed here either.
  includes((await owner.post('people/', { csrf: tok, do: 'remove', email: site.admins[0] })).said, 'That address is an owner');
  eq(site.sql('SELECT COUNT(*) AS n FROM editors')[0].n, before, 'nothing added');

  // Someone on the team who isn't an owner can't open People or post to it, with a real token or not.
  const samPages = pages(site, sid(site, sam, 'Sam'));
  const sp = await samPages.get('people/');
  eq(sp.status, 303); eq(sp.to, '../home/', 'sent to the admin home');
  const sr = await samPages.post('people/', { csrf: tok, do: 'add', email: `y-${t}@example.test`, name: 'Y', preset: 'editor' });
  eq(sr.to, '../home/'); eq(site.sql(`SELECT COUNT(*) AS n FROM editors WHERE email = 'y-${t}@example.test'`)[0].n, 0, 'nobody added');
  includes((await samPages.send({ action: 'editor_add', email: `y-${t}@example.test`, name: 'Y' })).body.message, 'Only an owner');

  // Twenty changes an hour: the twenty-first waits, and writes nothing.
  fs.writeFileSync(limitFile(site), JSON.stringify({ hour: new Date().toISOString().slice(0, 13).replace('T', '-'), n: 20 }));
  r = await owner.post('people/', { csrf: tok, do: 'add', email: `z-${t}@example.test`, name: 'Z', preset: 'creative' });
  includes(r.said, 'twenty changes in one hour'); eq(site.sql(`SELECT COUNT(*) AS n FROM editors WHERE email = 'z-${t}@example.test'`)[0].n, 0);
  fs.rmSync(limitFile(site), { force: true });
});

test('each preset opens only its pages: Marketing edits wording, sees numbers and which listings are claimed with no names or buttons; Creative edits wording and opens the emails; neither opens Needs you', async (ctx) => {
  const { site } = ctx;
  fs.rmSync(limitFile(site), { force: true });
  const t = Date.now().toString(36);
  const ownerCookie = site.adminCookie(), owner = pages(site, ownerCookie);
  const sam = `pre-sam-${t}@example.test`, rae = `pre-rae-${t}@example.test`;
  await add(site, owner, sam, 'Sam', 'marketing');
  await add(site, owner, rae, 'Rae', 'creative');
  // A listing claimed by a manager, so the claims page has a name and an address to keep from Marketing.
  const ownerClaims = (await owner.get('claims/')).html;
  const listing = /<option value="(p:[^"]+)">/.exec(ownerClaims)[1];
  const mgr = `pre-mgr-${t}@example.test`; site.seed(mgr, 'Mo', 'Reyes');
  let g = await owner.post('claims/', { csrf: token(ownerClaims), do: 'claim_grant', email: mgr, listing });
  includes(g.said, 'now holds');

  const S = pages(site, sid(site, sam, 'Sam'));
  // The admin home: only Marketing's cards.
  let h = await S.get('home/');
  eq(h.status, 200);
  for (const rel of ['../stats/', '../switches/', '../claims/', '../requests/', '../"']) includes(h.html, `href="${rel}`);
  for (const rel of ['../needs/', '../queue/', '../autopilot/', '../emails/', '../people/']) excludes(h.html, `href="${rel}"`);
  includes(h.html, 'These are the pages your account opens');
  // Its pages open; the others send it to the admin home.
  eq((await S.get('')).status, 200); includes((await S.get('')).html, '<title>Edit the copy |');
  for (const rel of ['stats/', 'requests/', 'switches/']) eq((await S.get(rel)).status, 200, rel);
  for (const rel of ['needs/', 'queue/', 'autopilot/', 'emails/', 'people/']) { const x = await S.get(rel); eq(x.status, 303, rel); eq(x.to, '../home/', rel); }
  // Claims and changes, to read: which listings, since when, no name, no address, no button.
  const c = await S.get('claims/');
  eq(c.status, 200); includes(c.html, 'id="claims-read-only"');
  includes(c.html, '>Claimed listings ('); excludes(c.html, mgr); excludes(c.html, 'Reyes');
  excludes(c.html, 'name="csrf"', 'no form at all'); excludes(c.html, 'Give a listing to an account by hand'); excludes(c.html, 'class="cl-cell cl-who"');
  // Updates to approve, to read too: what waits, no name, no button.
  const u = await S.get('updates/');
  eq(u.status, 200); includes(u.html, 'id="claims-read-only"'); includes(u.html, '>Changes program managers have proposed (');
  excludes(u.html, mgr); excludes(u.html, 'name="csrf"', 'no form at all');
  // Whatever its browser sends, deciding is refused: a grant with the owner's own form token, and a photo.
  const other = `pre-other-${t}@example.test`; site.seed(other, 'Zoe', 'Lee');
  const refused = await S.post('claims/', { csrf: token(ownerClaims), do: 'claim_grant', email: other, listing });
  includes(refused.said, 'can see this page but not decide');
  eq(site.sql(`SELECT COUNT(*) AS n FROM claims c JOIN users u ON u.id = c.user_id WHERE u.email = '${other}'`)[0].n, 0, 'nothing given');
  eq((await fetch(`${site.base}/edit/claims/?photo=1`, { headers: { Cookie: 'pas_s=' + site.seed(sam, 'Sam').sid }, redirect: 'manual' })).status, 403, 'no photo without Decide');
  // A switch, a Needs-you button, a queue note, Undo: each refused on the server.
  const sw = await S.post('switches/', { t: 'f'.repeat(64), id: 'sponsored', to: 'off' });
  ok(/had run out|can see the switches but not turn/.test(sw.said), sw.said);
  for (const rel of ['needs/', 'queue/', 'autopilot/']) eq((await S.post(rel, { csrf: 'x', do: 'approve', pr: 1 })).to, '../home/', 'POST ' + rel);
  // The wording: notes and the editor, yes.
  eq((await S.send()).status, 200);

  const R = pages(site, sid(site, rae, 'Rae'));
  h = await R.get('home/');
  includes(h.html, 'href="../emails/"'); includes(h.html, 'href="../switches/"');
  for (const rel of ['../stats/', '../claims/', '../requests/', '../needs/', '../queue/', '../people/']) excludes(h.html, `href="${rel}"`);
  for (const rel of ['', 'emails/', 'switches/']) eq((await R.get(rel)).status, 200, rel || 'edit/');
  for (const rel of ['stats/', 'claims/', 'requests/', 'needs/', 'queue/', 'autopilot/', 'people/']) eq((await R.get(rel)).to, '../home/', rel);
  eq((await R.send()).status, 200);

  // The menu: the server tells each account its own pages, and an owner every one.
  const team = async email => (await teamOf(ctx, email)).team;
  eq((await team(sam)).join(' '), 'edit/home/ edit/stats/ edit/stats/schools/ edit/switches/ edit/listings/ edit/claims/ edit/premium/ edit/updates/ edit/requests/ edit/');   // Listings opens with Listings (step A3)
  eq((await team(rae)).join(' '), 'edit/home/ edit/switches/ edit/ edit/emails/ edit/sent/');   // Emails out opens with Emails (step A2)
  const own = await teamOf(ctx, site.admins[0]);
  ok(own.admin === true); ok(own.team.includes('edit/people/') && own.team.includes('edit/needs/') && own.team.length === 18, own.team.join(' '));   // 18 since step A4's Who did what
  ok(!('team' in (await teamOf(ctx, other))), 'a parent is told nothing');
  // site.js draws its one door, "Admin", while the account opens any admin page, and forgets it on signing out; the
  // server writes each person's side menu itself (step A10).
  const js = site.read('assets/site.js'), gjs = site.read('assets/groups.js');
  includes(js, "store('pas-team')"); includes(js, "a.id = 'admin-link'"); includes(gjs, "setItem('pas-team'"); includes(gjs, "noteTeam(null)");
});

test('ticks, presets and removal: a change reaches the next page, a person with only Numbers can’t edit the wording, and taking someone off closes every page at once', async ({ site, mail }) => {
  fs.rmSync(limitFile(site), { force: true });
  const t = Date.now().toString(36);
  const owner = pages(site, site.adminCookie());
  const jo = `chg-jo-${t}@example.test`;
  await add(site, owner, jo, 'Jo', 'creative');
  const J = pages(site, sid(site, jo, 'Jo'));
  eq((await J.get('stats/')).to, '../home/');
  // Ticks: Numbers only. The person's next page follows; the wording closes to them, page and handler.
  let tok = token((await owner.get('people/')).html);
  let r = await owner.post('people/', { csrf: tok, do: 'ticks', email: jo, 'can[]': ['numbers'] });
  includes(r.said, 'Jo is now Custom');
  eq(rowOf(site, jo).preset, 'custom'); eq(rowOf(site, jo).can, 'numbers');
  for (const o of site.admins) includes((await mail.waitFor(o, /What Jo can do on the team changed/)).TextBody, 'Custom, and can open: Admin home, Site numbers, By school, Switches.');
  eq((await J.get('stats/')).status, 200);
  const e = await J.get('');
  eq(e.status, 303); eq(e.to, 'home/', '/edit/ sends them to the admin home');
  eq((await J.send()).status, 403, 'the wording handler refuses them');
  eq((await J.send({ action: 'publish', edits: [] })).status, 403);
  // A permission that can't be given yet, no ticks at all, and the same again: refused, nothing written.
  includes((await owner.post('people/', { csrf: tok, do: 'ticks', email: jo, 'can[]': ['numbers', 'publish'] })).said, 'Only the permissions listed');
  includes((await owner.post('people/', { csrf: tok, do: 'ticks', email: jo })).said, 'Tick at least one');
  includes((await owner.post('people/', { csrf: tok, do: 'ticks', email: jo, 'can[]': ['numbers'] })).said, 'Nothing changed');
  eq(rowOf(site, jo).can, 'numbers');
  // A preset back: Editor, which includes Listings through Decide.
  r = await owner.post('people/', { csrf: tok, do: 'preset', email: jo, preset: 'editor' });
  includes(r.said, 'Jo is now Editor'); eq(rowOf(site, jo).can, 'wording,emails,numbers,decide');
  eq((await J.get('claims/')).status, 200); includes((await J.get('claims/')).html, 'Give a listing to an account by hand');
  // Only someone with Wording is someone a note can be left for.
  const notes = await owner.send();
  ok(notes.body.editors.some(x => x.email === jo), 'an editor gets notes');
  // Taken off: every page closes on the next request, the owners are told, and the person isn't emailed again.
  const before = mail.to(jo).length;
  r = await owner.post('people/', { csrf: tok, do: 'remove', email: jo });
  includes(r.said, 'Jo is off the team');
  for (const o of site.admins) includes((await mail.waitFor(o, /Jo was taken off the team/)).TextBody, 'Every admin page closed to them at once');
  eq(mail.to(jo).length, before, 'no email to the person taken off');
  for (const rel of ['home/', 'stats/', 'claims/', 'switches/']) eq((await J.get(rel)).to, '../', rel + ' closed');
  includes((await J.get('')).html, '<title>Sign in |');
  includes((await owner.post('people/', { csrf: tok, do: 'remove', email: jo })).said, 'isn’t on the team');
});

test('today’s editors keep what they could do (the Editor preset), Needs you shows each person only their blocks, and an owner can do everything', async (ctx) => {
  const { site } = ctx;
  const t = Date.now().toString(36);
  const ed = `old-ed-${t}@example.test`;
  site.oldEditor(ed, 'Robin');
  const E = pages(site, sid(site, ed, 'Robin'));
  for (const rel of ['home/', '', 'emails/', 'stats/', 'listings/', 'claims/', 'requests/', 'queue/', 'needs/', 'autopilot/', 'switches/']) eq((await E.get(rel)).status, 200, rel || 'edit/');
  eq((await E.get('people/')).to, '../home/', 'People is for owners');
  includes((await E.get('claims/')).html, 'Give a listing to an account by hand');
  eq((await teamOf(ctx, ed)).team.join(' '), 'edit/home/ edit/needs/ edit/stats/ edit/stats/schools/ edit/switches/ edit/listings/ edit/claims/ edit/premium/ edit/updates/ edit/requests/ edit/queue/ edit/autopilot/ edit/closures/ edit/ edit/emails/ edit/sent/');   // School closings opens with Decide (step P8); Emails out with Emails (A2)
  // Needs you: claims and the rest are theirs; the switch, Approve and Decline, publishing a review and the mail are not.
  const n = await E.get('needs/');
  excludes(n.html, 'value="approve"'); excludes(n.html, 'name="to" value="on"'); excludes(n.html, 'value="review_ok"');
  const csrf = /name="csrf" value="([0-9a-f]{64})"/.exec(n.html)[1];
  includes((await E.post('needs/', { csrf, do: 'switch', to: 'off' })).said, 'can’t change the autopilot');
  includes((await E.post('needs/', { csrf, do: 'approve', pr: 1 })).said, 'can’t approve or decline');
  includes((await E.post('needs/', { csrf, do: 'mail_send', mail: 1, text: 'hi' })).said, 'can’t answer mail');
  const apToken = token((await E.get('autopilot/')).html);
  includes((await E.post('autopilot/', { csrf: apToken, do: 'undo', pr: 1 })).said, 'can’t undo a merge');
  // The old row comes across as Editor the first time People reads the table.
  const owner = pages(site, site.adminCookie());
  const p = await owner.get('people/');
  includes(p.html, `data-person="${ed}" data-preset="editor"`);
  eq(rowOf(site, ed).preset, 'editor');
  // An owner: every page, every card on the home page, People, and the switch's and Needs-you's buttons.
  for (const rel of ['home/', '', 'emails/', 'stats/', 'claims/', 'requests/', 'queue/', 'needs/', 'autopilot/', 'switches/', 'people/']) eq((await owner.get(rel)).status, 200, rel || 'edit/');
  const home = await owner.get('home/');
  for (const rel of ['../needs/', '../stats/', '../switches/', '../claims/', '../requests/', '../queue/', '../autopilot/', '../emails/', '../people/']) includes(home.html, `href="${rel}"`);
  excludes(home.html, 'These are the pages your account opens');
  matches((await owner.get('')).html, /id="people-link"[\s\S]*href="people\/"/);
  excludes((await owner.get('')).html, 'id="editors-add"', 'the Editors box is a link to People now');
});

test('the team holds 25 people at most: the twenty-sixth is refused, with the page saying so', async ({ site }) => {
  fs.rmSync(limitFile(site), { force: true });
  const t = Date.now().toString(36), prefix = `cap-${t}-`;
  const owner = pages(site, site.adminCookie());
  const have = site.sql('SELECT COUNT(*) AS n FROM editors')[0].n;
  for (let i = have; i < 25; i++) site.oldEditor(`${prefix}${i}@example.test`, 'Cap');
  eq(site.sql('SELECT COUNT(*) AS n FROM editors')[0].n, 25);
  const p = await owner.get('people/');
  includes(p.html, '(25 of 25)'); includes(p.html, 'which is as many as it can have'); excludes(p.html, 'value="add"');
  includes((await owner.post('people/', { csrf: token(p.html), do: 'add', email: `${prefix}x@example.test`, name: 'X', preset: 'creative' })).said, 'as many as it can have');
  eq(site.sql('SELECT COUNT(*) AS n FROM editors')[0].n, 25);
  site.dropEditors(prefix);
});
