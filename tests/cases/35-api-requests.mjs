// Asks (Phase 14, Part 1): a family asks a program to pick up from its school; the program's managers see how many,
// never who, and answer; the family is told once. Uses the hidden test listings (data/test-listings.json), which pick up
// from Nebinger only, so every other school is one a family can ask about. Each test asks about schools of its own.
import { test, ok, eq, deepEq, includes, excludes, person } from '../lib/harness.mjs';
import { schools, camps, programs, holder } from '../lib/data.mjs';

const L = 'p:test-listing-premium';   // premium without a payment; claimDomain phillyafterschool.org
const FREE = 'p:test-listing-free';   // not premium; claimDomain joshsilverbauer.com
const S = schools().map(s => s.id).filter(id => id !== 'nebinger');   // schools the test listings don't serve
const name = id => schools().find(s => s.id === id).shortName;
const pickup = (listing, school, days) => ({ kind: 'pickup', listing, school, ...(days ? { days } : {}) });
const morning = (api, extra = {}) => api().okay('POST', 'push_run', { any: true, ...extra });

test('an ask: one tap, once for a household, shared with a co-parent, never for a school the program already serves, and stopped', async (ctx) => {
  const [s1] = S.slice(0, 1);
  const pat = person(ctx, 'Pat', 'Lee', 'req');
  await ctx.api().fails('POST', 'request_add', pickup(L, s1), 'signin', 401);
  await pat.fails('POST', 'request_add', pickup(L, 'nebinger'), 'served');
  await pat.fails('POST', 'request_add', pickup(L, 'no-such-school'), 'school');
  await pat.fails('POST', 'request_add', pickup('c:' + camps().camps[0].id, s1), 'listing');
  await pat.fails('POST', 'request_add', pickup('p:no-such-program', s1), 'listing');
  await pat.fails('POST', 'request_add', { kind: 'tax', listing: L, school: s1 }, 'off', 403);   // not a kind of ask yet
  // The page no longer offers days (a program that picks up from a school picks up every day), but the server still
  // keeps weekdays from the list if they're sent, in weekday order, and drops anything else.
  const r = await pat.okay('POST', 'request_add', pickup(L, s1, ['wed', 'mon', 'sat', 'x']));
  eq(r.request.listing, L); eq(r.request.school, s1); eq(r.request.sn, name(s1)); deepEq(r.request.days, ['mon', 'wed']);
  eq(r.request.state, 'open'); eq(r.request.others, 0, 'nobody else has asked'); eq(r.request.served, false);
  eq(r.requests.length, 1, 'the household’s asks come back with it');
  await pat.fails('POST', 'request_add', pickup(L, s1), 'already');
  // It is kept with choices only: no free text, nothing about a child.
  const row = ctx.site.sql(`SELECT * FROM requests WHERE home = ${pat.id}`)[0];
  deepEq(Object.keys(row).sort(), ['days', 'home', 'id', 'kind', 'listing', 'made', 'school', 'state', 'told', 'user_id']);
  eq(row.days, 'mon,wed');
  // The profile and the marks carry it; the co-parent shares it and can't ask again for the household.
  eq((await pat.okay('GET', 'profile')).requests[0].school, s1);
  eq((await pat.okay('GET', 'marks')).requests[0].listing, L);
  const dana = person(ctx, 'Dana', 'Reyes', 'req2');
  await pat.okay('POST', 'coparent_invite', { email: dana.email });
  await dana.okay('POST', 'coparent_accept', { keep: 'theirs' });
  const theirs = (await dana.okay('GET', 'profile')).requests;
  eq(theirs.length, 1, 'one ask for the household'); eq(theirs[0].school, s1);
  await dana.fails('POST', 'request_add', pickup(L, s1), 'already');
  // Stopped: gone from the lists, and asked again later in one tap (with new days).
  const st = await dana.okay('POST', 'request_stop', pickup(L, s1));
  eq(st.requests.length, 0);
  eq((await pat.okay('GET', 'profile')).requests.length, 0, 'stopped for both of them');
  const again = await pat.okay('POST', 'request_add', pickup(L, s1, ['fri']));
  deepEq(again.request.days, ['fri']);
  eq(ctx.site.sql(`SELECT COUNT(*) AS n FROM requests WHERE home = ${pat.id}`)[0].n, 1, 'still one row for the household, listing and school');
});

test('the limit on open asks, the count beside other families once there are enough, and nothing left when the account goes', async (ctx) => {
  const many = S.slice(10, 23);   // 13 schools: one more than a household may have waiting
  const jo = person(ctx, 'Jo', 'Park', 'reqlim');
  for (const s of many.slice(0, 12)) await jo.okay('POST', 'request_add', pickup(L, s));
  await jo.fails('POST', 'request_add', pickup(L, many[12]), 'limit');
  await jo.okay('POST', 'request_stop', pickup(L, many[0]));
  await jo.okay('POST', 'request_add', pickup(L, many[12]));   // a stopped ask frees a place
  // "You and 3 other families have asked" shows once three other households have asked, and not before.
  const s = S[30];
  const others = [];
  for (let i = 0; i < 3; i++) { const p = person(ctx, 'Zoe', 'Ng' + i, 'reqo' + i); others.push(p); const r = await p.okay('POST', 'request_add', pickup(L, s)); eq(r.request.others, 0, 'too few to say: ' + i); }
  const fourth = person(ctx, 'Rae', 'Cho', 'reqo4');
  eq((await fourth.okay('POST', 'request_add', pickup(L, s))).request.others, 3);
  // Deleting the account deletes its asks.
  const id = fourth.id;
  await fourth.okay('POST', 'delete_account');
  eq(ctx.site.sql(`SELECT COUNT(*) AS n FROM requests WHERE home = ${id} OR user_id = ${id}`)[0].n, 0);
});

test('the program’s managers see a count by school, premium or not, and the asks in their numbers; never who', async (ctx) => {
  const t = Date.now().toString(36);
  const [s1, s2] = S.slice(40, 42);
  const prem = await holder(ctx, L, `mgrreq${t}@phillyafterschool.org`);
  const free = await holder(ctx, FREE, `mgrreq${t}@joshsilverbauer.com`, 'Sam', 'Reed');
  const a = person(ctx, 'Ana', 'Diaz', 'reqm1'), b = person(ctx, 'Ben', 'Ito', 'reqm2');
  await a.okay('POST', 'request_add', pickup(L, s1, ['mon', 'wed']));
  await b.okay('POST', 'request_add', pickup(L, s1));
  await a.okay('POST', 'request_add', pickup(FREE, s2, ['tue']));
  const mine = (await prem.okay('GET', 'claims')).claims.find(c => c.listing === L);
  const row = mine.requests.find(r => r.school === s1);
  ok(row, 'the school is listed'); eq(row.n, 2); eq(row.sn, name(s1)); eq(row.kind, 'pickup');
  eq(row.days, undefined, 'no days: a program that picks up from a school picks up every day');
  ok(!mine.requests.some(r => r.school === 'nebinger'), 'never a school it already serves');
  excludes(JSON.stringify(mine.requests), a.email); excludes(JSON.stringify(mine.requests), 'Ana');
  ok(mine.stats.now.request >= 2, 'the asks are in the 30-day numbers');
  const fr = (await free.okay('GET', 'claims')).claims.find(c => c.listing === FREE).requests.find(r => r.school === s2);
  eq(fr.n, 1, 'a listing that isn’t premium sees the count too');
  // A page can't count one: "request" is the server's own.
  const before = (await prem.okay('GET', 'claims')).claims.find(c => c.listing === L).stats.now.request;
  await ctx.api().okay('POST', 'hit', { l: L, k: 'request' });
  eq((await prem.okay('GET', 'claims')).claims.find(c => c.listing === L).stats.now.request, before);
  // Only someone whose claim stands can answer, with one of the fixed words.
  await a.fails('POST', 'request_answer', { listing: L, kind: 'pickup', school: s1, answer: 'no' }, 'claim', 403);
  await prem.fails('POST', 'request_answer', { listing: L, kind: 'pickup', school: s1, answer: 'maybe' }, 'answer');
  const ans = await prem.okay('POST', 'request_answer', { listing: L, kind: 'pickup', school: s1, answer: 'looking' });
  eq(ans.claims.find(c => c.listing === L).requests.find(r => r.school === s1).answer.a, 'looking');
  eq((await a.okay('GET', 'profile')).requests.find(r => r.school === s1).answer.a, 'looking', 'the family sees the answer on its own pages');
  await prem.okay('POST', 'request_answer', { listing: L, kind: 'pickup', school: s1, answer: '' });
  eq((await prem.okay('GET', 'claims')).claims.find(c => c.listing === L).requests.find(r => r.school === s1).answer, null, 'taken back');
  if (prem.made) await prem.okay('POST', 'claim_drop', { listing: L });
  if (free.made) await free.okay('POST', 'claim_drop', { listing: FREE });
});

test('the third family’s ask sends the managers one email, once; the month’s one thing to do names the asks first', async (ctx) => {
  const t = Date.now().toString(36);
  const s = S[50];
  const mgr = await holder(ctx, L, `mgr3${t}@phillyafterschool.org`);
  await morning(ctx.api);   // the first morning run only notes where things stand
  const fams = [person(ctx, 'Ana', 'One', 'req31'), person(ctx, 'Ben', 'Two', 'req32')];
  for (const f of fams) await f.okay('POST', 'request_add', pickup(L, s));
  await morning(ctx.api);
  const about = new RegExp('asked about pickup from ' + name(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$');   // other tests' asks at other schools have their own emails
  ok(!ctx.mail.to(mgr.email).some(m => about.test(m.Subject)), 'two families: no email yet');
  const third = person(ctx, 'Cy', 'Three', 'req33');
  await third.okay('POST', 'request_add', pickup(L, s));
  await morning(ctx.api);
  const m = await ctx.mail.waitFor(mgr.email, about);
  includes(m.Subject, `3 families asked about pickup from ${name(s)}`);
  includes(m.TextBody, 'Test Listing (Premium)'); includes(m.TextBody, 'Not this year'); includes(m.TextBody, '/managers/');
  for (const f of [...fams, third]) { excludes(m.TextBody, f.email); excludes(m.HtmlBody, f.email); }
  excludes(m.TextBody, 'Ana');
  const fourth = person(ctx, 'Di', 'Four', 'req34');
  await fourth.okay('POST', 'request_add', pickup(L, s));
  await morning(ctx.api);
  eq(ctx.mail.to(mgr.email).filter(x => about.test(x.Subject)).length, 1, 'once for that school, however many more ask');
  // The month's numbers: the asks counted, and answering them as the one thing to do.
  const nextMonth = new Date(Date.now() + 40 * 86400000).toISOString().slice(0, 7) + '-01';
  const monthsBefore = ctx.mail.to(mgr.email).filter(x => /this month/.test(x.Subject)).length;
  await morning(ctx.api, { mgr_day: nextMonth, mgr_fresh: 0 });
  const month = await ctx.mail.waitFor(mgr.email, /this month/);
  eq(ctx.mail.to(mgr.email).filter(x => /this month/.test(x.Subject)).length, monthsBefore + 1, 'the month’s email went');
  includes(month.TextBody, 'asked about pickup');
  includes(month.TextBody, `asked about pickup from ${name(s)}`);
  includes(month.TextBody, 'Answer them');
  if (mgr.made) await mgr.okay('POST', 'claim_drop', { listing: L });
});

test('the family is told once: the morning after the listing shows its school, and once for a fixed answer', async (ctx) => {
  const t = Date.now().toString(36);
  const [sServed, sNo, sLooking] = S.slice(60, 63);
  const fam = person(ctx, 'Ana', 'Told', 'reqt');
  const famNo = person(ctx, 'Ben', 'Told', 'reqt2');
  await fam.okay('POST', 'request_add', pickup(L, sServed));
  await famNo.okay('POST', 'request_add', pickup(L, sNo));
  await fam.okay('POST', 'request_add', pickup(L, sLooking));
  // The program adds the school: the next build's listing shows it as pickup.
  const serves = { [L]: { [sServed]: 'pickup' } };
  await morning(ctx.api, { req_serves: serves });
  const m = await ctx.mail.waitFor(fam.email, /now picks up/);
  eq(m.Subject, `Test Listing (Premium) now picks up from ${name(sServed)}`);
  includes(m.TextBody, '/programs/test-listing-premium/'); includes(m.TextBody, '/profile/#asked');
  await morning(ctx.api, { req_serves: serves });
  eq(ctx.mail.to(fam.email).filter(x => /now picks up/.test(x.Subject)).length, 1, 'told once');
  eq(ctx.site.sql(`SELECT state FROM requests WHERE home = ${fam.id} AND school = '${sServed}'`)[0].state, 'answered');
  // A fixed answer from a manager: "not this year" closes the ask and is told once; "looking into it" is told once and
  // keeps the ask open.
  const mgr = await holder(ctx, L, `mgrt${t}@phillyafterschool.org`);
  await mgr.okay('POST', 'request_answer', { listing: L, kind: 'pickup', school: sNo, answer: 'no' });
  await mgr.okay('POST', 'request_answer', { listing: L, kind: 'pickup', school: sLooking, answer: 'looking' });
  await morning(ctx.api);
  const no = await ctx.mail.waitFor(famNo.email, /About pickup/);
  includes(no.TextBody, `can’t add pickup from ${name(sNo)} this year`);
  const look = await ctx.mail.waitFor(fam.email, /looking into pickup/);
  includes(look.TextBody, `looking into pickup from ${name(sLooking)}`);
  await morning(ctx.api);
  eq(ctx.mail.to(famNo.email).filter(x => /About pickup/.test(x.Subject)).length, 1, '“not this year” told once');
  eq(ctx.mail.to(fam.email).filter(x => /looking into pickup/.test(x.Subject)).length, 1, '“looking into it” told once');
  const states = Object.fromEntries(ctx.site.sql(`SELECT school, state FROM requests WHERE home IN (${fam.id}, ${famNo.id})`).map(r => [r.school, r.state]));
  eq(states[sNo], 'answered'); eq(states[sLooking], 'open', 'still waiting for the school itself');
  // The household can ask again after "not this year".
  await famNo.okay('POST', 'request_add', pickup(L, sNo));
  if (mgr.made) await mgr.okay('POST', 'claim_drop', { listing: L });
});

test('signing in from the button makes the ask, with its days, on whichever device the sign-in finishes', async (ctx) => {
  // Google's sign-in goes through the same sign_in() as the emailed code, and spends none of the sign-in emails the
  // server allows one machine.
  const s = S[70];
  const client = JSON.parse((await import('node:fs')).readFileSync(new URL('../../site.config.json', import.meta.url), 'utf8')).groups.googleClientId;
  const cred = tag => `h.${tag}${Date.now().toString(36)}.s`;
  const claims = email => ({ aud: client, iss: 'https://accounts.google.com', exp: Math.floor(Date.now() / 1000) + 600, email, email_verified: 'true', given_name: 'Dana', family_name: 'Reyes' });
  const one = cred('req'), email = `greq${Date.now().toString(36)}@gmail.com`;
  ctx.google.allow(one, claims(email));
  const c = ctx.api();
  const fin = await c.okay('POST', 'login_google', { credential: one, next: `r:pickup:${L}:${s}:mon.thu` });
  ok(fin.request && !fin.request.error, JSON.stringify(fin.request));
  eq(fin.request.listing, L); eq(fin.request.school, s); deepEq(fin.request.days, ['mon', 'thu']);
  eq(fin.next, `r:pickup:${L}:${s}:mon.thu`);
  eq((await c.okay('GET', 'marks')).requests.length, 1);
  // One the site refuses (a school it already serves) is said so, and the sign-in still works.
  const two = cred('req2');
  ctx.google.allow(two, claims(`greq2${Date.now().toString(36)}@gmail.com`));
  const fin2 = await ctx.api().okay('POST', 'login_google', { credential: two, next: `r:pickup:${L}:nebinger` });
  eq(fin2.request && fin2.request.error, 'served', 'refused, and the sign-in went through anyway');
  ok(fin2.user && fin2.user.email, 'signed in');
});

test('/edit/requests/: every listing with open asks, by school, with a line to copy that names no one, behind the edit sign-in', async (ctx) => {
  // A program nobody holds in the test database, and a school it doesn't serve (the test listings are claimed by now).
  const held = new Set(ctx.site.sql(`SELECT DISTINCT listing FROM claims`).map(r => r.listing));
  const prog = programs().find(p => !held.has('p:' + p.id) && p.schools && Object.keys(p.schools).length && !p.scope);
  const s = S.find(id => !prog.schools[id]);
  const fam = person(ctx, 'Ana', 'Copy', 'reqcopy'), fam2 = person(ctx, 'Ben', 'Copy', 'reqcopy2');
  await fam.okay('POST', 'request_add', pickup('p:' + prog.id, s));
  await fam2.okay('POST', 'request_add', pickup('p:' + prog.id, s));
  const shut = await fetch(`${ctx.site.base}/edit/requests/`, { redirect: 'manual' });
  ok(shut.status === 303 || shut.status === 302, 'signed out: sent to the sign-in');
  const page = await (await fetch(`${ctx.site.base}/edit/requests/`, { headers: { Cookie: ctx.site.adminCookie() } })).text();
  includes(page, 'Families asking');
  const line = `2 families at ${name(s)} have asked whether you pick up there`;
  const at = page.indexOf(line.replace(/&/g, '&amp;'));
  ok(at > -1, 'the line to copy: ' + line);
  includes(page.slice(page.lastIndexOf('<section', at), at), '(not claimed)');
  includes(page, 'Copy for the outreach sheet');
  for (const f of [fam, fam2]) excludes(page, f.email);
  excludes(page, 'Ana'); excludes(page, 'Ben Copy');
  // The numbers page counts them, and the share of accounts that follow something.
  const stats = await (await fetch(`${ctx.site.base}/edit/stats/`, { headers: { Cookie: ctx.site.adminCookie() } })).text();
  includes(stats, 'asks for pickup waiting'); includes(stats, 'asks answered'); includes(stats, 'percent of accounts follow something');
});
