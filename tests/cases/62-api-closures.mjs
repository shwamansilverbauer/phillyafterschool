// School closings (step P8; docs/closures.md): the watch reads the District's newest posts (its WordPress feed, stood in
// by files under links/ in the stand-in GitHub, so no test reaches the District's site), takes a closing only when two
// reads at least five minutes apart say the same thing, notifies the owner once with a way to take it back, tells each
// family that asked about an affected school once (by email, or by notification for an account that takes its dates that
// way), and sends each claimed program that serves one the roll call: three signed links that each work once. Saved
// copies of the District's posts stand in for a normal day, a closing for every school, a late opening, a heat list
// naming some schools, a post that can't be placed and a changed layout. The closings' clock is the harness's fixed day
// (test_clock), so the tests hold on any day of the year; both switches are on in the tests' copy and turned off for one
// request (test_closures) where a test checks "off" and "the watch alone".
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { test, ok, eq, includes, excludes, matches, someone, ROOT, NOW } from '../lib/harness.mjs';

const SRC = 'links/www.philasd.org/wp-json/wp/v2/posts';
const PAC = 'p:philly-art-center-qv';   // picks up from Nebinger and Meredith (phillyartcenter.com)
const CLOCK = Math.floor(NOW.getTime() / 1000);   // the harness's day, 3 pm in Philadelphia: inside the watch's window
const iso = ts => new Date(ts * 1000).toISOString().slice(0, 19);
const ny = ts => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(ts * 1000));
const plus = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
// The next school days after the clock's day: weekdays that aren't District days off, so the posts name real school days.
const OFF = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/days-off.json'), 'utf8')).days.flatMap(d => { const out = []; for (let x = d.date; x <= (d.end || d.date); x = plus(x, 1)) out.push(x); return out; }));
const schoolDays = (() => { const out = []; for (let i = 1; i <= 6; i++) { const d = plus(ny(CLOCK), i), w = new Date(d + 'T12:00:00Z').getUTCDay(); if (w >= 1 && w <= 5 && !OFF.has(d)) out.push(d); } return out; })();
const words = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });   // "Tuesday, November 10"
// The District's feed as the watch reads it: the list, newest change first, and each post with its content.
function district(github, posts) {
  const one = p => ({ id: p.id, modified_gmt: iso(p.mod), link: `https://www.philasd.org/blog/test/${p.id}/`, title: { rendered: p.title } });
  github.repo.put(SRC, JSON.stringify(posts.map(one)));
  for (const p of posts) github.repo.put(`${SRC}/${p.id}`, JSON.stringify({ ...one(p), content: { rendered: p.html } }));
}
const ordinary = id => ({ id, mod: CLOCK - 3600, title: 'Nathaniel Bartels &#8211; Teacher of the Month November 2026', html: '<p>Congratulations to our teacher of the month.</p>' });
const watch = (api, clock, extra = {}) => api().okay('POST', 'closures_watch', { force: true, test_clock: clock, ...extra });
const closures = async (api, extra = '') => api().okay('GET', 'closures', `test_clock=${CLOCK}${extra}`);
// A device for an account, at the stand-in push service: its own path, so the test counts what reached it.
async function device(who, standin, name) {
  const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
  await who.okay('POST', 'push_on', { endpoint: `${standin.base}/push/${name}`, p256dh: ecdh.getPublicKey().toString('base64url'), auth: crypto.randomBytes(16).toString('base64url') });
  return () => 0;
}
const reached = (push, name) => push.posts.filter(p => p.path === `/push/${name}`).length;
const answerLink = (text, a) => { const m = text.match(new RegExp(`https?://[^\\s]+/closures/answer/\\?t=([0-9.a-f]+)&l=([^&\\s]+)&a=${a}`)); ok(m, 'a link for ' + a + ' in: ' + text.slice(0, 400)); return { t: m[1], l: decodeURIComponent(m[2]) }; };

test('closings: a normal day finds nothing; a closing on the District’s page goes out only on a second read five minutes later; the owner is notified once; families who asked are told once, by email or by notification as each chose; programs get the roll call, answer once each, and the closings page shows it', async ({ api, site, github, mail, push, standin }) => {
  ok(schoolDays.length >= 2, 'two school days ahead of the harness’s day');
  const D1 = schoolDays[0], t = Date.now().toString(36);
  const admin = api().as(site.admins[0], 'Admin');
  await device(admin, standin, `owner-cl-${t}`);
  // A normal day: nothing that looks like a closing.
  district(github, [ordinary(9101)]);
  let w = await watch(api, CLOCK);
  eq(w.state, 'ok'); eq(w.looked, 0); eq(w.made, 0);
  // Families: one by email, one by notification only, one at another District school, and a charter refused.
  const pa = api().as(someone('cla'), 'Rae', 'Lee'), pb = api().as(someone('clb'), 'Zoe', 'Lee'), pc = api().as(someone('clc'), 'Sam', 'Reyes');
  const ea = pa.email, eb = pb.email, ec = pc.email;
  for (const [who, sid] of [[pa, 'nebinger'], [pb, 'nebinger'], [pc, 'meredith']]) deepIn((await who.okay('POST', 'closure_optin', { school: sid, on: true, test_clock: CLOCK })).closures, sid);
  await pa.fails('POST', 'closure_optin', { school: 'independence-charter', on: true }, 'school');
  await device(pb, standin, `parent-b-${t}`); await pb.okay('POST', 'push_mode', { only: true });
  deepIn((await pa.okay('GET', 'profile')).closures, 'nebinger');
  // A program's manager, with a claim at its own domain, says what it usually does.
  const m = api().as(`mcl${t}@phillyartcenter.com`, 'Dana', 'Reyes');
  eq((await m.okay('POST', 'claim_add', { listing: PAC })).status, 'ok');
  await m.fails('POST', 'closure_policy', { listing: PAC, closed: 'sometimes' }, 'closed');
  const mine = (await m.okay('POST', 'closure_policy', { listing: PAC, closed: 'allday', early: 'early', test_clock: CLOCK })).claims.find(c => c.listing === PAC);
  eq(mine.closure.c, 'allday'); eq(mine.closure.e, 'early');
  eq((await api().okay('GET', 'claimed')).closure[PAC].c, 'allday', 'on the listing at once');
  // The District posts: every school online-only on D1. The first read only notes it.
  const post = { id: 9102, mod: CLOCK - 600, title: `All Schools and Offices to Operate Virtually on ${words(D1)}`, html: `<p>Dear families,</p><p>On ${words(D1)}, all School District of Philadelphia schools will operate virtually.</p><ul><li>Meal sites stay open</li></ul>` };
  district(github, [post, ordinary(9101)]);
  mail.clear();
  const ownerBefore = reached(push, `owner-cl-${t}`);
  w = await watch(api, CLOCK);
  eq(w.hits, 1); eq(w.made, 0, 'one read is never enough');
  eq((await closures(api)).events.filter(e => e.day === D1 && e.kind === 'remote').length, 0);
  eq((await watch(api, CLOCK + 120)).made, 0, 'two minutes later is still too soon');
  w = await watch(api, CLOCK + 301);
  eq(w.made, 1, 'the second read, five minutes after the first, makes it');
  eq(reached(push, `owner-cl-${t}`), ownerBefore + 1, 'the owner is notified once');
  // The families: an email to the one who takes emails, a notification to the one who chose notifications.
  const ma = await mail.waitFor(ea, /classes online/i);
  matches(ma.Subject, /^School buildings closed, classes online (tomorrow|on \w{3}, \w{3} \d+): Nebinger$/);
  includes(ma.TextBody, post.title); includes(ma.TextBody, 'https://www.philasd.org/blog/test/9102/'); includes(ma.TextBody, '/closures/?s=nebinger');
  eq(mail.to(eb).length, 0, 'a notification only, as that account chose'); eq(reached(push, `parent-b-${t}`), 1);
  await mail.waitFor(ec, /Meredith$/);
  // The roll call: the program's manager gets three links, each working once.
  const roll = await mail.waitFor(m.email, /Is .* open\?$/);
  includes(roll.TextBody, 'Open all day'); includes(roll.TextBody, 'Until you answer, families see your usual answer: Open all day when schools close.');
  const link = answerLink(roll.TextBody, 'normal');
  eq(link.l, PAC);
  const view = await api().okay('GET', 'closure_answer', `t=${link.t}&l=${encodeURIComponent(link.l)}&test_clock=${CLOCK + 400}`);
  eq(view.choices.length, 3); eq(view.said, null); includes(view.sentence, 'Operate Virtually');
  await api().fails('GET', 'closure_answer', `t=${link.t.replace(/.$/, c => c === '0' ? '1' : '0')}&l=${encodeURIComponent(link.l)}&test_clock=${CLOCK}`, 'link');
  await api().fails('GET', 'closure_answer', `t=${link.t}&l=${encodeURIComponent('p:zhang-sah')}&test_clock=${CLOCK}`, 'link');
  eq((await api().okay('POST', 'closure_answer', { t: link.t, listing: link.l, answer: 'normal', test_clock: CLOCK + 400 })).said[0], 'Open normal hours');
  await api().fails('POST', 'closure_answer', { t: link.t, listing: link.l, answer: 'closed', test_clock: CLOCK + 500 }, 'done');
  // The closings page reads it: the District's words and link, the program's answer and its usual answers.
  const c = await closures(api);
  ok(c.on);
  const ev = c.events.find(e => e.day === D1 && e.kind === 'remote');
  ok(ev, 'the event is public'); deepIn(ev.schools, '*'); eq(ev.link, 'https://www.philasd.org/blog/test/9102/');
  eq(c.answers[ev.id][PAC][0], 'normal'); eq(c.policy[PAC][0], 'allday');
  excludes(JSON.stringify(c), '@', 'nothing about who');
  // Another read: nobody is told twice.
  w = await watch(api, CLOCK + 900);
  eq(w.made, 0); eq(mail.to(ea).length, 1); eq(mail.to(m.email).length, 1); eq(reached(push, `parent-b-${t}`), 1); eq(reached(push, `owner-cl-${t}`), ownerBefore + 1);
  // The link runs out the day after.
  await api().fails('GET', 'closure_answer', `t=${link.t}&l=${encodeURIComponent(link.l)}&test_clock=${CLOCK + 9 * 86400}`, 'link');
});

test('closings: a heat list naming some schools covers only those on the site; a late opening tells families but asks programs nothing; an early dismissal asks with its own three answers', async ({ api, github, mail }) => {
  const D2 = schoolDays[1] || schoolDays[0], t = Date.now().toString(36);
  const pn = api().as(someone('cln'), 'Jo', 'Lee'), pm = api().as(someone('clm'), 'Pat', 'Lee');
  await pn.okay('POST', 'closure_optin', { school: 'nebinger', on: true, test_clock: CLOCK });
  await pm.okay('POST', 'closure_optin', { school: 'meredith', on: true, test_clock: CLOCK });
  const m = api().as(`mheat${t}@phillyartcenter.com`, 'Robin', 'Vale');
  await m.okay('POST', 'claim_add', { listing: PAC });
  const heat = { id: 9201, mod: CLOCK - 300, title: `${words(D2).replace(/^\w+, /, '')} Early Dismissal Due to Extreme Heat`, html: '<p>Some schools still lack cooling.</p><h3>SCHOOL PROGRAMS SHIFTING TO EARLY DISMISSAL</h3><ul><li>Nebinger, George W.</li><li>Lincoln High School</li><li>Central High School</li></ul>' };
  district(github, [heat]);
  mail.clear();
  await watch(api, CLOCK);
  const w = await watch(api, CLOCK + 360);
  eq(w.made, 1);
  const ev = (await closures(api)).events.find(e => e.day === D2 && e.kind === 'early');
  ok(ev); eq(ev.schools.join(','), 'nebinger', 'only the school on the site'); eq(ev.named, 3);
  await mail.waitFor(pn.email, /^Early dismissal .*: Nebinger$/);
  eq(mail.to(pm.email).filter(x => /^Early dismissal/.test(x.Subject)).length, 0, 'Meredith isn’t on the list');
  const roll = await mail.waitFor(m.email, /open\?$/);
  includes(roll.TextBody, 'Picking up at the early time'); includes(roll.TextBody, 'Open at the usual time');
  // A late opening, the same day: the families who asked are told; programs aren't asked.
  district(github, [{ id: 9202, mod: CLOCK - 200, title: `Two-Hour Delay for All Schools on ${words(D2)}`, html: '<p>All schools will open two hours late.</p>' }, heat]);
  mail.clear();
  await watch(api, CLOCK + 400);
  eq((await watch(api, CLOCK + 800)).made, 1);
  await mail.waitFor(pm.email, /^Schools open late .*: Meredith$/);
  await mail.waitFor(pn.email, /^Schools open late/);
  eq(mail.to(m.email).length, 0, 'no roll call for a late opening');
});

test('closings: what the watch can’t read or place goes to the owner once and to nobody else; a past post and a reworded one make nothing new; outside its window it doesn’t read', async ({ api, site, github, mail, push, standin }) => {
  const t = Date.now().toString(36);
  const admin = api().as(site.admins[0], 'Admin');
  await device(admin, standin, `owner-cl2-${t}`);
  const at = () => reached(push, `owner-cl2-${t}`);
  // A post that looks like a closing but names no school: the owner, once.
  district(github, [{ id: 9301, mod: CLOCK - 100, title: 'Early Dismissal Today', html: '<p>Some buildings will dismiss early because of a water problem.</p>' }]);
  mail.clear();
  let n = at();
  let w = await watch(api, CLOCK);
  eq(w.unplaced, 1); eq(w.hits, 0); eq(at(), n + 1);
  await watch(api, CLOCK + 400);
  eq(at(), n + 1, 'once for each version of the post'); eq(mail.messages.length, 0, 'nobody else is told');
  // A title that says schools reopen as well: left for a person.
  district(github, [{ id: 9302, mod: CLOCK - 100, title: 'All Schools Closed Wednesday; Schools Reopen Thursday', html: '<p>Details.</p>' }]);
  eq((await watch(api, CLOCK + 500)).unplaced, 1);
  // A closing for a day already gone: set aside.
  district(github, [{ id: 9303, mod: CLOCK - 3000, title: `All Schools and Offices to Operate Virtually on ${words(plus(ny(CLOCK), -1))}`, html: '<p>All schools.</p>' }]);
  w = await watch(api, CLOCK + 600);
  eq(w.hits, 0); eq(w.unplaced, 0);
  // A changed layout: the site answers, but not with posts. No event, one notification, and one when it reads again.
  n = at();
  github.repo.put(SRC, '<!doctype html><html><body><h1>News</h1></body></html>');
  eq((await watch(api, CLOCK + 700)).state, 'blind'); eq(at(), n + 1);
  eq((await watch(api, CLOCK + 800)).state, 'blind'); eq(at(), n + 1, 'once for the whole stretch');
  district(github, [ordinary(9304)]);
  eq((await watch(api, CLOCK + 900)).state, 'ok'); eq(at(), n + 2, 'and once when it can read again');
  eq(mail.messages.length, 0);
  // Outside the window (3 am, and July), it doesn't read.
  const night = Math.floor(new Date(ny(CLOCK) + 'T03:00:00-05:00').getTime() / 1000);
  eq((await api().okay('POST', 'closures_watch', { test_clock: night })).state, 'closed');
  eq((await api().okay('POST', 'closures_watch', { test_clock: Math.floor(Date.parse('2027-07-14T15:00:00-04:00') / 1000) })).state, 'closed');
});

test('closings: switched off, nothing reads, shows or can be asked for; with the watch alone, the owner is told and families never are, then or later', async ({ api, site, github, mail, push, standin }) => {
  const t = Date.now().toString(36);
  eq((await api().okay('POST', 'closures_watch', { force: true, test_clock: CLOCK, test_closures: 'off' })).state, 'off');
  eq((await api().okay('GET', 'closures', 'test_closures=off')).on, false);
  const p = api().as(someone('cloff'), 'Jo', 'Off');
  await p.fails('POST', 'closure_optin', { school: 'nebinger', on: true, test_closures: 'off' }, 'off');
  ok(!('closures' in (await api().as(p.email).okay('GET', 'profile', 'test_closures=off'))), 'nothing on the profile');
  await p.okay('POST', 'closure_optin', { school: 'stanton', on: true });
  // The watch alone: an event is made and the owner told; nothing is public and nobody else is told.
  const admin = api().as(site.admins[0], 'Admin');
  await device(admin, standin, `owner-cl3-${t}`);
  const D = schoolDays[2] || schoolDays[0];
  district(github, [{ id: 9401, mod: CLOCK - 100, title: `Stanton School to Dismiss Early on ${words(D)}`, html: '<p>Because of a power outage, the building dismisses at noon.</p>' }]);
  mail.clear();
  await watch(api, CLOCK, { test_closures: 'watch' });
  eq((await watch(api, CLOCK + 400, { test_closures: 'watch' })).made, 1);
  eq(reached(push, `owner-cl3-${t}`), 1);
  eq(mail.messages.length, 0);
  ok(!(await closures(api)).events.some(e => e.day === D && e.schools.includes('stanton')), 'not public, even with families’ side on later');
  await watch(api, CLOCK + 900);
  eq(mail.to(p.email).filter(x => /^Early dismissal/.test(x.Subject)).length, 0, 'and never sent later (a closing still live from earlier does reach a family that asks now)');
  ok(site.sql("SELECT families FROM closure_events WHERE sentence LIKE 'Stanton School%'").every(r => +r.families === 0));
});

test('closings: an account’s requests go with it; a program’s standing answers need its claim', async ({ api, site }) => {
  const p = api().as(someone('cldel'), 'Jo', 'Gone');
  await p.okay('POST', 'closure_optin', { school: 'nebinger', on: true });
  const id = site.sql(`SELECT id FROM users WHERE email = '${p.email}'`)[0].id;
  eq(site.sql(`SELECT COUNT(*) AS n FROM closure_optins WHERE user_id = ${id}`)[0].n, 1);
  await p.okay('POST', 'delete_account', {});
  eq(site.sql(`SELECT COUNT(*) AS n FROM closure_optins WHERE user_id = ${id}`)[0].n, 0);
  const q = api().as(someone('clnoclaim'), 'Pat', 'Lee');
  await q.fails('POST', 'closure_policy', { listing: PAC, closed: 'closed' }, 'claim');
  // Off again: the request comes off the profile.
  const r = api().as(someone('cloptoff'), 'Rae', 'Lee');
  await r.okay('POST', 'closure_optin', { school: 'meredith', on: true });
  eq((await r.okay('POST', 'closure_optin', { school: 'meredith', on: false })).closures.length, 0);
});

function deepIn(list, x) { ok(Array.isArray(list) && list.includes(x), `expected ${JSON.stringify(list)} to include ${JSON.stringify(x)}`); }
