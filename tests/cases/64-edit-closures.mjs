// School closings on the owner's pages (step P8; docs/closures.md): /edit/closures/ shows what the watch read and each
// closing it found with who was told; Take it back (Publish) takes a closing off the public pages at once and sends a
// correction to everyone it reached, once each; the dry run (Publish) reads the District's feed now and changes nothing.
// Someone with Decide and not Publish sees the page without the buttons and is refused them on the server; someone not
// on the team doesn't get in. The District's feed is stood in by files under links/ in the stand-in GitHub, and the
// closings' clock is the harness's fixed day (test_clock), as in 62-api-closures.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { test, ok, eq, includes, excludes, matches, someone, ROOT, NOW } from '../lib/harness.mjs';

const SRC = 'links/www.philasd.org/wp-json/wp/v2/posts';
const PAC = 'p:philly-art-center-qv';
const CLOCK = Math.floor(NOW.getTime() / 1000);
const iso = ts => new Date(ts * 1000).toISOString().slice(0, 19);
const ny = ts => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(ts * 1000));
const plus = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const OFF = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/days-off.json'), 'utf8')).days.flatMap(d => { const out = []; for (let x = d.date; x <= (d.end || d.date); x = plus(x, 1)) out.push(x); return out; }));
const schoolDays = (() => { const out = []; for (let i = 1; i <= 6; i++) { const d = plus(ny(CLOCK), i), w = new Date(d + 'T12:00:00Z').getUTCDay(); if (w >= 1 && w <= 5 && !OFF.has(d)) out.push(d); } return out; })();
const words = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
function district(github, posts) {
  const one = p => ({ id: p.id, modified_gmt: iso(p.mod), link: `https://www.philasd.org/blog/test/${p.id}/`, title: { rendered: p.title } });
  github.repo.put(SRC, JSON.stringify(posts.map(one)));
  for (const p of posts) github.repo.put(`${SRC}/${p.id}`, JSON.stringify({ ...one(p), content: { rendered: p.html } }));
}
function page(site, cookie) {
  const url = `${site.base}/edit/closures/?test_clock=${CLOCK}`;
  const get = async (q = '') => { const r = await fetch(url + q, { headers: { Cookie: cookie }, redirect: 'manual' }); return { status: r.status, location: r.headers.get('location') || '', html: await r.text() }; };
  const post = async body => { const r = await fetch(url, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(body).toString(), redirect: 'manual' }); return { status: r.status, location: r.headers.get('location') || '', html: await r.text() }; };
  const csrf = h => (/name="csrf" value="([0-9a-f]{64})"/.exec(h) || [])[1];
  return { get, post, csrf };
}

test('the School closings page: the owner sees each closing and who was told, takes one back (off the public pages at once, a correction to each person it reached, once), and runs a dry run that changes nothing; Decide without Publish sees no buttons and is refused them; someone off the team is turned away', async ({ api, site, github, mail }) => {
  const D = schoolDays[2] || schoolDays[schoolDays.length - 1], t = Date.now().toString(36);
  const parent = api().as(someone('clrec'), 'Rae', 'Lee');
  await parent.okay('POST', 'closure_optin', { school: 'meredith', on: true });
  const m = api().as(`mrec${t}@phillyartcenter.com`, 'Dana', 'Reyes');
  await m.okay('POST', 'claim_add', { listing: PAC });
  const post = { id: 9501, mod: CLOCK - 120, title: `All Schools Closed on ${words(D)} Due to the Storm`, html: '<p>All School District of Philadelphia schools will be closed.</p>' };
  district(github, [post]);
  mail.clear();
  await api().okay('POST', 'closures_watch', { force: true, test_clock: CLOCK });
  eq((await api().okay('POST', 'closures_watch', { force: true, test_clock: CLOCK + 400 })).made, 1);
  await mail.waitFor(parent.email, /^Schools closed .*: Meredith$/);
  await mail.waitFor(m.email, /open\?$/);
  const id = +site.sql(`SELECT id FROM closure_events WHERE sentence = '${post.title}'`)[0].id;
  // The owner: the closing, who was told, and Take it back.
  const owner = page(site, site.adminCookie());
  let p = await owner.get();
  eq(p.status, 200); includes(p.html, '<h1>School closings</h1>'); includes(p.html, 'noindex');
  includes(p.html, post.title); includes(p.html, 'https://www.philasd.org/blog/test/9501/'); includes(p.html, 'Take it back');
  matches(p.html, /Told: [1-9]\d* families, [1-9]\d* program managers/);
  excludes(p.html, parent.email, 'nobody is named'); excludes(p.html, m.email);
  includes(p.html, 'href="../closures/"', 'in the side menu');
  // Someone with Decide and not Publish: the page, no buttons, and the server refuses them.
  const ed = someone('cled'); site.oldEditor(ed, 'Robin');
  const editor = page(site, 'pas_s=' + site.seed(ed, 'Robin').sid);
  const ep = await editor.get();
  eq(ep.status, 200); excludes(ep.html, '>Take it back<'); includes(ep.html, 'Taking it back needs Publish.'); excludes(ep.html, 'a dry run');
  let r = await editor.post({ csrf: owner.csrf(p.html), do: 'recall', e: String(id) });   // a good form, from someone without Publish
  eq(r.status, 303); includes(decodeURIComponent(r.location), 'It needs Publish');
  eq(site.sql(`SELECT state FROM closure_events WHERE id = ${id}`)[0].state, 'live');
  r = await editor.post({ csrf: owner.csrf(p.html), do: 'dry' });
  eq(r.status, 303, 'no dry run either');
  // Off the team: turned away.
  const stranger = page(site, 'pas_s=' + site.seed(someone('clx'), 'Jo').sid);
  eq((await stranger.get()).status, 303);
  // A dry run: what the watch would do now, with nothing saved.
  const seen = site.sql('SELECT COUNT(*) AS n FROM closure_seen')[0].n;
  r = await owner.post({ csrf: owner.csrf(p.html), do: 'dry' });
  eq(r.status, 200); includes(r.html, 'The dry run'); includes(r.html, 'Nothing was saved and nobody was told.'); includes(r.html, post.title);
  eq(site.sql('SELECT COUNT(*) AS n FROM closure_seen')[0].n, seen, 'nothing saved');
  // Take it back: off the public answer at once; corrections go once to each person it reached.
  mail.clear();
  r = await owner.post({ csrf: owner.csrf(p.html), do: 'recall', e: String(id) });
  eq(r.status, 303); includes(r.location, 'sent=1'); includes(decodeURIComponent(r.location), 'Taken back');
  eq(site.sql(`SELECT state FROM closure_events WHERE id = ${id}`)[0].state, 'recalled');
  ok(!(await api().okay('GET', 'closures', `test_clock=${CLOCK}`)).events.some(e => e.id === id), 'off the public pages at once');
  await api().okay('POST', 'closures_watch', { send: 1, test_clock: CLOCK + 500 });
  const fix = await mail.waitFor(parent.email, /^Correction: ignore our alert about/);
  includes(fix.TextBody, 'It was a mistake'); includes(fix.TextBody, 'https://www.philasd.org/blog/test/9501/');
  await mail.waitFor(m.email, /^Correction/);
  await api().okay('POST', 'closures_watch', { send: 1, test_clock: CLOCK + 600 });
  eq(mail.to(parent.email).length, 1, 'once each');
  p = await owner.get();
  includes(p.html, 'Taken back'); matches(p.html, /Corrections sent: [1-9]/);
  r = await owner.post({ csrf: owner.csrf(p.html), do: 'recall', e: String(id) });
  includes(decodeURIComponent(r.location), 'already taken back');
  // The roll call's links stop working once it's taken back.
  const roll = site.sql(`SELECT COUNT(*) AS n FROM closure_answers WHERE event_id = ${id}`)[0].n;
  eq(roll, 0);
});

test('the site’s emails list the closings’ emails, so their wording can be edited like the rest', async ({ site }) => {
  const r = await fetch(`${site.base}/edit/emails/`, { headers: { Cookie: site.adminCookie() } });
  const html = await r.text();
  for (const name of ['School closings: what each kind of change is called in the emails below', 'School closings: the alert to a family that asked for it', 'School closings: the roll call to the people who run a program', 'School closings: the correction when an alert is taken back']) includes(html, name);
});
