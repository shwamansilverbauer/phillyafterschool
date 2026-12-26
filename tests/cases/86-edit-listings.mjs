// Listings (/edit/listings/, step A3): every program and camp with whether it is claimed, since when and how, premium,
// when a manager last did anything, what it has and how many families ask; the filters and the download as filtered;
// one page for each listing, with the claims page's own buttons, which come back to it; the listing names on Claims,
// Premium listings and Updates to approve linking there; and the search on the admin home. Someone with Listings and
// not Decide never sees a manager's name or address, what a manager wrote (an event's title too, until the site has
// it), or a button, on the page or in the file.
// Made-up people only.
import fs from 'node:fs';
import path from 'node:path';
import { test, ok, eq, deepEq, includes, excludes, matches, person, someone, ROOT } from '../lib/harness.mjs';
import { programs, camps, schools } from '../lib/data.mjs';
import { LATE, MADE, asFile, event, plus, today } from '../lib/events.mjs';

const form = o => new URLSearchParams(o).toString();
const sid = (site, email, first) => 'pas_s=' + site.seed(email, first).sid;
function pages(site, cookie) {
  const get = async rel => { const r = await fetch(`${site.base}/edit/${rel}`, { headers: cookie ? { Cookie: cookie } : {}, redirect: 'manual' }); return { status: r.status, to: r.headers.get('location') || '', type: r.headers.get('content-type') || '', file: r.headers.get('content-disposition') || '', html: await r.text() }; };
  const post = async (rel, fields) => { const r = await fetch(`${site.base}/edit/${rel}`, { method: 'POST', headers: { ...(cookie ? { Cookie: cookie } : {}), 'Content-Type': 'application/x-www-form-urlencoded' }, body: form(fields), redirect: 'manual' }); return { status: r.status, to: r.headers.get('location') || '' }; };
  return { get, post };
}
async function add(site, owner, email, name, preset) {
  fs.rmSync(path.join(site.dir, 'phillyafterschool-people-write.json'), { force: true });
  const tok = csrf((await owner.get('people/')).html);
  return owner.post('people/', { csrf: tok, do: 'add', email, name, preset });
}
const csrf = h => /name="csrf" value="([0-9a-f]{64})"/.exec(h)[1];
const ent = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
const keysOn = h => [...h.matchAll(/<li class="cl-row" data-listing="([^"]+)"/g)].map(m => m[1]);
const rowOf = (h, key) => { const a = h.indexOf(`data-listing="${key}"`); ok(a > 0, 'a row for ' + key); return h.slice(a, h.indexOf('</li>', a)); };
const part = (h, id) => { const m = new RegExp(`<section id="${id}">[\\s\\S]*?</section>`).exec(h); ok(m, 'the part ' + id); return m[0]; };
const words = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(/ ([.,:])/g, '$1');
const link = key => `../listings/?l=${encodeURIComponent(key)}`;
const nyDay = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(d);
const shown = (d = new Date()) => new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', year: 'numeric' }).format(d);
// A CSV file read back: rows of cells.
function csv(text) {
  const rows = [[]]; let cell = '', q = false;
  for (let i = 0; i < text.length; i++) { const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell.replace(/\r$/, '')); cell = ''; rows.push([]); } else if (c !== '\r') cell += c; }
  if (rows.at(-1).length === 0) rows.pop();
  return rows;
}
const slug = n => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Programs nobody in the tests has claimed yet, with a neighborhood of their own and a school they don't pick up from.
const spare = (site, n) => { const taken = new Set(site.sql('SELECT listing FROM claims').map(r => r.listing)); return programs().filter(p => !p.scope && p.neighborhoods?.length && Object.keys(p.schools || {}).length && !taken.has('p:' + p.id)).slice(-n); };
const give = async (owner, email, key) => { const to = (await owner.post('claims/', { csrf: csrf((await owner.get('claims/')).html), do: 'claim_grant', email, listing: key })).to; includes(decodeURIComponent(to), 'now holds'); };

test('Listings opens with Listings: Marketing filters to claimed listings in one neighborhood and downloads the list, with no manager’s name, address or button in either; an owner has them in both', async ({ site }) => {
  const t = Date.now().toString(36);
  const owner = pages(site, site.adminCookie()), mkt = `lst-mkt-${t}@example.test`, cre = `lst-cre-${t}@example.test`;
  const [a, b] = spare(site, 2), A = 'p:' + a.id, B = 'p:' + b.id, hood = slug(a.neighborhoods[0]);
  const mgr = someone('lstmgr'); site.seed(mgr, 'Marlowe', 'Quillfeather'); await give(owner, mgr, A);
  try {
    await add(site, owner, mkt, 'Sam', 'marketing'); await add(site, owner, cre, 'Rae', 'creative');
    const M = pages(site, sid(site, mkt, 'Sam'));
    // The whole table: every program and camp but the hidden test listings, A to Z, 25 to a page.
    const all = await M.get('listings/');
    eq(all.status, 200); includes(all.html, '<h1>Listings</h1>'); includes(all.html, 'noindex');
    const total = programs().length + camps().camps.length;
    includes(all.html, `<h2 id="listings">${total} listings</h2>`); eq(keysOn(all.html).length, 25);
    includes(all.html, `Listings 1 to 25 of ${total}, A to Z.`); includes(all.html, 'href="./?page=2#listings" rel="next">Next</a>');
    eq(keysOn((await M.get('listings/?page=2')).html).length, 25); eq(keysOn((await M.get('listings/?page=99')).html).length, total % 25 || 25, 'past the end is the last page');
    includes(all.html, 'Your test listings aren’t counted'); excludes(all.html, 'data-listing="p:test-listing');
    // Claimed, in one neighborhood.
    const f = `claimed=yes&hood=${hood}`, one = await M.get('listings/?' + f);
    const keys = keysOn(one.html); ok(keys.includes(A), 'the claimed one is there'); ok(!keys.includes(B));
    const inHood = new Set(programs().filter(p => (p.neighborhoods || []).map(slug).includes(hood)).map(p => 'p:' + p.id).concat(camps().camps.filter(c => (c.neighborhoods || []).map(slug).includes(hood)).map(c => 'c:' + c.id)));
    const standing = new Set(site.sql("SELECT DISTINCT listing FROM claims WHERE status = 'ok'").map(r => r.listing));
    for (const k of keys) ok(standing.has(k), 'claimed: ' + k);
    for (const k of inHood) eq(keys.includes(k), standing.has(k), 'in the neighborhood and claimed: ' + k);
    includes(one.html, ` claimed, in ${ent(a.neighborhoods[0])}</h2>`);
    const row = rowOf(one.html, A);
    includes(row, `<a href="./?l=${encodeURIComponent(A)}">`); includes(row, shown()); includes(row, 'given by hand'); includes(row, 'Nothing yet');
    // Nobody is named, nothing can be pressed.
    for (const h of [all.html, one.html]) { excludes(h, mgr); excludes(h, 'Quillfeather'); excludes(h, 'name="csrf"'); excludes(h, 'method="post"'); excludes(h, 'cl-mail'); }
    const href = /href="(\.\/\?[^"]*download=1)"/.exec(one.html)[1].replace(/&amp;/g, '&');
    const file = await M.get('listings/' + href.slice(2));
    eq(file.type, 'text/csv; charset=utf-8'); eq(file.file, `attachment; filename="listings-${nyDay()}.csv"`);
    const rows = csv(file.html.replace(/^\uFEFF/, '')), head = rows[0], cell = (r, h) => r[head.indexOf(h)];
    ok(!head.includes('Managers') && !head.includes('Their addresses'), head.join());
    eq(rows.length - 1, keys.length, 'the table as filtered');
    const mine = rows.find(r => cell(r, 'Page').endsWith(`/programs/${a.id}/`));
    eq(cell(mine, 'Claimed'), 'yes'); eq(cell(mine, 'Claimed since'), nyDay()); eq(cell(mine, 'How'), 'given by hand'); eq(cell(mine, 'Premium'), 'no'); eq(cell(mine, 'Last checked'), a.lastVerified);
    excludes(file.html, mgr); excludes(file.html, 'Quillfeather'); excludes(file.html, '@');
    // An owner: the same rows, with who runs each, in the table and the file.
    const o = await owner.get('listings/?' + f);
    deepEq(keysOn(o.html), keys); includes(rowOf(o.html, A), 'Marlowe Quillfeather'); includes(rowOf(o.html, A), mgr);
    const of = csv((await owner.get(`listings/?${f}&download=1`)).html.replace(/^\uFEFF/, ''));
    eq(of[0].at(-2), 'Managers'); eq(of[0].at(-1), 'Their addresses');
    const om = of.find(r => r.at(-1).includes(mgr)); ok(om); eq(om.at(-2), 'Marlowe Quillfeather');
    // Who opens it: in Marketing's side menu and on its admin home with the same count; Creative and strangers don't.
    includes(all.html, 'aria-current="page"><span class="adm-name">Listings</span>');
    const n = +/(\d+) of \d+ claimed\./.exec((await M.get('home/')).html)[1];
    eq(n, [...standing].filter(k => !k.startsWith('p:test-listing')).length); includes(words(all.html), `${n} of all ${total} are claimed.`);
    const C = pages(site, sid(site, cre, 'Rae'));
    eq((await C.get('listings/')).to, '../home/'); eq((await C.get(`listings/?l=${A}`)).to, '../home/'); eq((await C.get('listings/?download=1')).to, '../home/');
    excludes((await C.get('home/')).html, '../listings/', 'no door and no search on a home that can’t open it');
    eq((await pages(site).get('listings/?download=1')).to, '../', 'a stranger signs in first');
    eq((await pages(site, sid(site, someone('lst-parent'), 'Pat')).get(`listings/?l=${A}`)).to, '../', 'a parent too');
  } finally { site.dropEditors('lst-'); }
});

test('the filters each do what they say, together and alone; a value that isn’t one is ignored; and a name typed to be a formula is only text in the file', async (ctx) => {
  const { site } = ctx, owner = pages(site, site.adminCookie());
  const all = async q => { const r = csv((await owner.get('listings/?download=1&' + q)).html.replace(/^\uFEFF/, '')); return r.slice(1).map(x => x[r[0].indexOf('Page')].replace(/^https?:\/\/[^/]+\//, '')); };
  const P = programs(), C = camps().camps, total = P.length + C.length;
  const url = p => `programs/${p.id}/`;
  eq((await all('')).length, total);
  deepEq((await all('kind=summer')).sort(), (await all('')).filter(u => u.startsWith('summer-camps/')).sort());
  deepEq((await all('kind=weekend')).sort(), P.filter(p => p.weekend).map(url).sort());
  deepEq((await all('kind=off')).sort(), P.filter(p => p.daysOff).map(url).sort());
  const s = schools()[0];
  deepEq((await all('school=' + s.id)).sort(), P.filter(p => p.schools?.[s.id]).map(url).sort());
  const page = await owner.get('listings/?school=' + s.id); includes(page.html, `on ${ent(s.shortName)}’s page</h2>`); matches(words(page.html), new RegExp(`(runs at|picks up from|near, no pickup:) ${s.shortName}`));
  // claimed and premium, against the database
  const claimed = await all('claimed=yes'), free = await all('claimed=no'); eq(claimed.length + free.length, total);
  const prem = await all('premium=yes'); eq(prem.length + (await all('premium=no')).length, total);
  const live = site.sql("SELECT listing FROM premium WHERE (ends = 0 OR ends > strftime('%s','now')) AND (unpaid = 0 OR unpaid > strftime('%s','now') - 604800)").map(r => r.listing).filter(k => !k.startsWith('p:test-listing'));
  eq(prem.length, live.length, 'premium by the rule the rest of the site goes by');
  // words in the name, whatever the apostrophe, the case or the order
  const x = P.find(p => /['’]/.test(p.name)) || P[0], q = x.name.replace(/['’]/g, '').toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean).reverse().join(' ');
  ok((await all('q=' + encodeURIComponent(q))).includes(url(x)), q);
  const none = await owner.get('listings/?q=zzzznothing'); includes(none.html, 'No listing fits all of that.'); excludes(none.html, 'download=1');
  includes((await owner.get('listings/?q=%3Cb%3Ehi')).html, 'with “&lt;b&gt;hi” in the name', 'what is typed is only text');
  // values that aren't one
  for (const bad of ['claimed=maybe', 'premium=1', 'kind=music', 'hood=atlantis', 'school=hogwarts', 'claimed[]=yes', 'page[]=2', 'q[]=x']) eq((await all(bad)).length, total, bad);
  // a claim waiting for a yes
  const city = site.sql("SELECT COUNT(DISTINCT c.listing) AS n FROM claims c WHERE c.status = 'pending' AND c.via != 'code-sent'")[0].n;
  ok((await all('claimed=waiting')).length >= city, 'the ones waiting');
  // a name a spreadsheet would run
  const [a] = spare(site, 1), bad = someone('lstcsv'); site.seed(bad, '=HYPERLINK("x")', '+1'); await give(owner, bad, 'p:' + a.id);
  const text = (await owner.get('listings/?claimed=yes&download=1&q=' + encodeURIComponent(a.name))).html;
  includes(text, `"'=HYPERLINK(""x"") +1"`); excludes(text, ',"=');
});

test('one listing’s page: its claim, premium, space, asks, numbers, events, words and what its managers sent, on one page; the same for Marketing with nobody named, nothing a manager wrote and no button', async (ctx) => {
  const { site } = ctx, t = Date.now().toString(36), owner = pages(site, site.adminCookie());
  const mkt = `lst-one-${t}@example.test`;
  const [a] = spare(site, 1), A = 'p:' + a.id, email = someone('lstone');
  try {
    await add(site, owner, mkt, 'Sam', 'marketing'); const M = pages(site, sid(site, mkt, 'Sam'));
    // Nobody has claimed it: the facts, and only the button that gives it by hand.
    let o = (await owner.get(`listings/?l=${A}`)).html;
    includes(o, `<h1>${ent(a.name)}`); includes(o, `href="../../programs/${a.id}/">See it on the site</a>`); matches(o, new RegExp(`href="https://github\\.com/[\\w.-]+/[\\w.-]+/blob/main/data/programs\\.json#L\\d+" target="_blank" rel="noopener">Open on GitHub`));
    const line = +/programs\.json#L(\d+)"/.exec(o)[1]; includes(fs.readFileSync(path.join(ROOT, 'data/programs.json'), 'utf8').split('\n')[line - 1], `"id": "${a.id}"`, 'the line its record starts on');
    includes(part(o, 'claim'), 'Nobody has claimed it.'); includes(part(o, 'claim'), 'value="claim_grant"'); excludes(o, 'value="claim_remove"'); excludes(o, 'value="premium_on"');
    includes(part(o, 'premium'), 'Not premium.'); includes(part(o, 'space'), 'No answer.'); includes(part(o, 'asks'), 'No family is waiting'); includes(part(o, 'updates'), 'Nothing yet.');
    includes(o, new Date(a.lastVerified + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }));
    // Give it by hand from here: the claims page does it and comes back with what it said.
    site.seed(email, 'Marlowe', 'Quillfeather');
    let to = (await owner.post('claims/', { csrf: csrf(o), back: A, listing: A, email, do: 'claim_grant' })).to;
    ok(to.startsWith(`../listings/?l=${encodeURIComponent(A)}&said=`), to); includes(decodeURIComponent(to), 'now holds');
    o = (await owner.get(to.slice(3))).html; includes(o, '<p class="flag" role="status">Done. Marlowe Quillfeather now holds');
    const cid = site.sql(`SELECT id FROM claims WHERE listing = '${A}'`)[0].id;
    includes(part(o, 'claim'), 'given by hand'); includes(part(o, 'claim'), 'Marlowe Quillfeather'); includes(part(o, 'claim'), email); includes(part(o, 'claim'), 'Nobody who runs it has done anything with it since.');
    // Make it premium, and Events: up to 10, from here.
    const press = async f => { const r = (await owner.post('claims/', { csrf: csrf(o), back: A, id: String(cid), ...f })).to; ok(r.startsWith(`../listings/?l=${encodeURIComponent(A)}&said=`), r); o = (await owner.get(r.slice(3))).html; return decodeURIComponent(r); };
    includes(await press({ do: 'premium_on' }), 'premium now'); includes(part(o, 'premium'), 'made premium by hand'); includes(part(o, 'premium'), 'Events: one at a time.');
    await press({ do: 'events_on' }); includes(part(o, 'premium'), 'Events: up to 10.'); includes(part(o, 'premium'), 'value="events_off"');
    // Its manager says there's space, sends an update, an offer and words; families ask; its page is opened.
    const m = ctx.api().as(email);
    await m.okay('POST', 'space_set', { listing: A, state: 'waitlist' });
    await m.okay('POST', 'edit_add', { listing: A, body: `Our gym moved upstairs, says the desk ${t}.` });
    const until = nyDay(new Date(Date.now() + 20 * 864e5));
    await m.okay('POST', 'extra_save', { listing: A, kind: 'offer', body: `Two weeks half off ${t}`, until });
    await m.okay('POST', 'extra_save', { listing: A, kind: 'words', body: `We have run this room for ten years, and kids pick the projects ${t}.` });
    const school = schools().find(s => !a.schools[s.id] || a.schools[s.id].relation === 'nearby');
    for (const f of ['Pat', 'Dana']) await person(ctx, f, 'Lee', 'lstask').okay('POST', 'request_add', { kind: 'pickup', listing: A, school: school.id });
    for (let i = 0; i < 3; i++) await ctx.api().okay('POST', 'hit', { l: A, k: 'view', s: school.id });
    await ctx.api().okay('POST', 'hit', { l: A, k: 'signup' });
    o = (await owner.get(`listings/?l=${A}`)).html;
    const k = (await owner.get('listings/?q=' + encodeURIComponent(a.name))).html;
    includes(words(part(o, 'space')), 'Waitlist, said ' + shown()); includes(rowOf(k, A), 'Waitlist');
    includes(words(part(o, 'asks')), 'Families asking (2)'); includes(words(part(o, 'asks')), `${school.shortName}: 2 families waiting`); includes(words(rowOf(k, A)), 'Families asking 2');
    // The numbers are the ones its manager sees.
    const c = (await m.okay('GET', 'claims')).claims.find(x => x.listing === A);
    const num = (h, label) => +new RegExp(`<th scope="row">${label}</th><td>(?:<span class="nil">)?([\\d,]+)`).exec(part(h, 'numbers'))[1];
    eq(num(o, 'Page opened'), c.stats.now.view); eq(num(o, 'Page opened'), 3); eq(num(o, 'Clicks to sign up'), c.stats.now.signup); eq(num(o, 'Asked about pickup'), c.stats.now.request);
    includes(part(o, 'numbers'), 'Month by month'); includes(words(part(o, 'numbers')), `${school.shortName} (3)`);
    includes(part(o, 'has'), `Two weeks half off ${t}`); includes(words(part(o, 'has')), 'waiting for a look'); includes(rowOf(k, A), '2 waiting for a look');
    includes(part(o, 'updates'), `Our gym moved upstairs, says the desk ${t}.`); includes(words(part(o, 'updates')), 'Waiting for the queue run'); includes(part(o, 'claim'), 'A manager last did something ' + shown());
    // Marketing: the same facts, and none of the rest.
    const l = await M.get(`listings/?l=${A}`); eq(l.status, 200);
    for (const id of ['space', 'asks', 'numbers', 'premium', 'reviews']) eq(words(part(l.html, id)).replace(/\s/g, ''), words(part(o, id).replace(/<form[\s\S]*?<\/form>/g, '')).replace(/\s/g, ''), id + ' says the same');
    includes(words(part(l.html, 'has')), 'Offer or event line: waiting for a look'); includes(words(part(l.html, 'updates')), 'Waiting for the queue run'); includes(part(l.html, 'claim'), 'given by hand');
    for (const hid of [email, 'Quillfeather', t + '.', 'half off', 'gym moved', '<form method="post"', 'name="csrf"', 'type="submit"', '<pre', 'review-photo']) excludes(l.html.replace(/<nav[\s\S]*?<\/nav>/g, ''), hid);
    includes(decodeURIComponent((await M.post('claims/', { csrf: csrf(o), back: A, id: String(cid), do: 'premium_off' })).to), 'can see this page but not decide');
    ok(site.sql(`SELECT 1 FROM premium WHERE listing = '${A}'`).length, 'nothing changed');
    // Nobody who asked is anywhere on it, for anyone.
    for (const h of [o, l.html, k]) { excludes(h, 'lstask'); excludes(h, 'Dana'); }
    // Turn premium off, then take the claim away with a reason, from here.
    await press({ do: 'premium_off' }); includes(part(o, 'premium'), 'Not premium.'); includes(part(o, 'premium'), 'value="premium_on"');
    includes(await press({ do: 'claim_remove', why: 'other', why_text: 'Test' }), 'told'); includes(part(o, 'claim'), 'Nobody has claimed it.'); includes(part(o, 'claim'), '1 claim declined or taken away'); excludes(part(o, 'claim'), 'Quillfeather');
    // A camp's page, a test listing's, one that isn't there, and an address that isn't a listing's at all.
    const camp = camps().camps[0], cp = (await owner.get(`listings/?l=c:${camp.id}`)).html;
    includes(cp, ent(camp.name)); includes(cp, 'Summer camps'); matches(cp, /data\/camps\.json#L\d+/); includes(words(part(cp, 'asks')), 'No family is waiting to hear about space.'); excludes(part(cp, 'asks'), 'about pickup', 'nobody asks a camp for pickup');
    includes((await owner.get('listings/?l=p:test-listing-free')).html, 'a test listing, hidden from the rest of the site');
    for (const no of ['p:no-such-listing', '<script>', '../../x']) { const r = await owner.get('listings/?l=' + encodeURIComponent(no)); eq(r.status, 404); includes(r.html, 'There’s no listing at that address on the site now.'); excludes(r.html, '<script>"'); }
  } finally { site.dropEditors('lst-'); }
});

test('a listing’s events are on its page with where each stands', async (ctx) => {
  const { site } = ctx, owner = pages(site, site.adminCookie());
  const email = someone('lstev'); const m = ctx.api().as(email, 'Robin', 'Vale'); let made = false;
  try {
    const had = site.sql(`SELECT 1 FROM claims WHERE listing = '${MADE}' AND status = 'ok'`).length;
    if (!had) { site.seed(email, 'Robin', 'Vale'); await give(owner, email, MADE); made = true; }
    site.eventLive(LATE);
    const h = part((await owner.get(`listings/?l=${MADE}`)).html, 'events');
    includes(h, `<a href="../../bulletin/${LATE.slug}/">${ent(LATE.title)}</a>`); includes(words(h), 'Live.'); includes(h, 'can have up at once');
  } finally { if (made) await m.post('claim_drop', { listing: MADE }); }
});

test('someone without Decide sees an event that isn’t on the site by its kind, day and state only, and one that is under the title the site has; a title turned down for naming a child or a person shows to nobody', async (ctx) => {
  const { site, github } = ctx, t = Date.now().toString(36), owner = pages(site, site.adminCookie()), mkt = `lst-ev-${t}@example.test`;
  const file = github.repo.read('data/events.json'); github.repo.put('data/events.json', asFile([LATE]));   // main has the one that is on the site, whatever an earlier test left there
  const email = someone('lstevm'), m = ctx.api().as(email, 'Robin', 'Vale'); let made = false;
  const day = n => plus(today(), n), long = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const send = o => m.okay('POST', 'event_save', { listing: MADE, id: '', topics: ['art'], start: '10:00', end: '12:00', where: 'signup', at: 0, place: '', address: '', ages: 'Ages 5 to 10', cost: 'free', price: '', signup: 'none', link: '', note: '', ...o });
  const of = title => site.sql(`SELECT id, ver, state, hold, entry FROM events WHERE listing = '${MADE}'`).find(r => JSON.parse(r.entry).title === title);
  const decline = async (title, why) => { const r = of(title); includes(decodeURIComponent((await owner.post('updates/', { csrf: csrf((await owner.get('updates/')).html), event: r.id, ver: String(r.ver), do: 'event_no', why })).to), 'Declined'); const now = of(title); eq(now.state, 'off'); eq(now.hold, why); };
  const press = async does => owner.post('claims/', { csrf: csrf((await owner.get('claims/')).html), id: String(site.sql(`SELECT id FROM claims WHERE listing = '${MADE}' AND status = 'ok'`)[0].id), do: does });
  // The page as someone sees it: all of it, and the line for the event on one day.
  const see = async who => { const r = await who.get(`listings/?l=${MADE}`); eq(r.status, 200); const li = [...part(r.html, 'events').matchAll(/<li>([\s\S]*?)<\/li>/g)].map(x => x[1]); return { html: r.html, on: d => { const a = li.filter(x => x.includes(long(d))); eq(a.length, 1, 'one event on ' + d); return { raw: a[0], says: words(a[0]).trim() }; } }; };
  try {
    if (!site.sql(`SELECT 1 FROM claims WHERE listing = '${MADE}' AND status = 'ok'`).length) { site.seed(email, 'Robin', 'Vale'); await give(owner, email, MADE); made = true; }
    ok(made, 'nobody else holds it, so its manager here can post');
    await press('premium_on'); await press('events_on');   // room for all of them at once
    await add(site, owner, mkt, 'Sam', 'marketing'); const M = pages(site, sid(site, mkt, 'Sam'));
    // One turned down for a claim; then one that names someone, first while it waits and then turned down for it.
    const best = `Best Quilts ${t}`, named = `Sewing with Miss Quillfeather ${t}`, wait = `Button Day ${t}`, fresh = `Zipper Club ${t}`, past = `Thread Fair ${t}`;
    await send({ title: best, kind: 'workshop', date: day(31), note: 'The best sewing in Philadelphia, guaranteed.' }); await decline(best, 'claim');
    await send({ title: named, kind: 'show', date: day(32) }); eq(of(named).state, 'held'); eq(of(named).hold, 'child-named');
    let o = await see(owner), k = await see(M);
    includes(o.on(day(32)).says, `${named} (Show or performance), ${long(day(32))}, 10 am to noon. Waiting: It names a child.`, 'whoever decides on it reads it first');
    eq(k.on(day(32)).says, `Show or performance, ${long(day(32))}. Waiting: It names a child.`); excludes(k.html, 'Quillfeather');
    await decline(named, 'child-named');
    // One that waits for the queue run; one on the site, whose new title waits; and one that was up and is over.
    await send({ title: wait, kind: 'family', date: day(33) }); eq(of(wait).state, 'sent');
    site.eventLive(LATE); site.eventLive(event(86, { host: MADE, title: past, kind: 'info', date: day(-3) }));
    o = await see(owner); k = await see(M);
    const onSite = `<a href="../../bulletin/${LATE.slug}/">${ent(LATE.title)}</a>`;
    for (const x of [o, k]) { includes(x.on(LATE.date).raw, onSite); includes(x.on(LATE.date).says, '(Free trial class)'); includes(x.on(LATE.date).says, 'Live.'); }
    await send({ id: LATE.id, title: fresh, kind: 'night-out', topics: LATE.topics, date: LATE.date, start: LATE.start, end: LATE.end, ages: LATE.ages });
    o = await see(owner); k = await see(M);
    // An owner reads every title but the one that named someone: that one is its kind, day and state, with no link.
    includes(o.on(day(31)).says, `${best} (Workshop or one-day class), ${long(day(31))}, 10 am to noon. Not posted:`); includes(o.on(day(33)).says, `${wait} (Family event)`); includes(o.on(LATE.date).says, `${fresh} (Parents’ night out)`); includes(o.on(day(-3)).says, `${past} (Info session)`);
    // Marketing: the kind, the day and the state of each that isn't on the site, and the title the site has for the one that is.
    eq(k.on(day(31)).says, `Workshop or one-day class, ${long(day(31))}. Not posted: It makes a guarantee or a “best” claim.`);
    eq(k.on(day(33)).says, `Family event, ${long(day(33))}. Waiting: The queue run hasn’t read it yet.`);
    eq(k.on(day(-3)).says, `Info session, ${long(day(-3))}. Over.`);
    includes(k.on(LATE.date).raw, onSite); includes(k.on(LATE.date).says, '(Free trial class)'); includes(k.on(LATE.date).says, 'Live, with its earlier words. The new ones wait: The queue run hasn’t read it yet.');
    for (const x of [best, wait, fresh, past, 'guaranteed']) for (const y of [x, slug(x)]) excludes(k.html, y);
    for (const x of [o, k]) {
      const li = x.on(day(32)); eq(li.says, `Show or performance, ${long(day(32))}. Not posted: It names a child.`); excludes(li.raw, 'href'); for (const y of [named, slug(named), 'Quillfeather']) excludes(x.html, y);
    }
  } finally { if (file) github.repo.put('data/events.json', file); site.eventLive(LATE); if (made) { await press('premium_off'); await m.post('claim_drop', { listing: MADE }); } site.dropEditors('lst-'); }
});

test('when a manager last did anything: space, an answer to families, an event, a change or an offer line count; their own words don’t; and only for someone who holds the listing now', async (ctx) => {
  const { site } = ctx, owner = pages(site, site.adminCookie());
  const src = fs.readFileSync(path.join(ROOT, 'src/server/listings.php'), 'utf8');
  deepEq([...(/const MGR_DID = array\((.*?)\);/.exec(src)[1]).matchAll(/'(\w+)' =>/g)].map(x => x[1]), ['space', 'ask', 'event', 'edit', 'offer'], 'the plan’s definition of an active manager');
  const [a] = spare(site, 1), A = 'p:' + a.id, one = someone('lstdid'), two = someone('lstdid');
  site.seed(one, 'Kai', 'Ortiz'); site.seed(two, 'Mo', 'Reyes'); await give(owner, one, A); await give(owner, two, A);
  const did = async () => words(rowOf((await owner.get('listings/?q=' + encodeURIComponent(a.name))).html, A)).split('Manager last active')[1].split('What it has')[0].trim();
  eq(await did(), 'Nothing yet');
  const id = site.sql(`SELECT c.id FROM claims c JOIN users u ON u.id = c.user_id WHERE u.email = '${one}'`)[0].id;
  await owner.post('claims/', { csrf: csrf((await owner.get('claims/')).html), id: String(id), do: 'premium_on' });
  await ctx.api().as(one).okay('POST', 'extra_save', { listing: A, kind: 'words', body: 'We have run this room for ten years, and the kids choose what we make.' });
  eq(await did(), 'Nothing yet', 'their own words aren’t on the list');
  await ctx.api().as(one).okay('POST', 'space_set', { listing: A, state: 'open' });
  eq(await did(), shown() + ' said whether there’s space');
  site.spaceAge(A, 9); eq(await did(), shown(new Date(Date.now() - 9 * 864e5)) + ' said whether there’s space');
  const school = schools().find(s => !a.schools[s.id]);
  await person(ctx, 'Pat', 'Lee', 'lstdidask').okay('POST', 'request_add', { kind: 'pickup', listing: A, school: school.id });
  await ctx.api().as(two).okay('POST', 'request_answer', { listing: A, kind: 'pickup', school: school.id, answer: 'looking' });
  eq(await did(), shown() + ' answered families asking', 'either of its managers');
  includes(words(part((await owner.get(`listings/?l=${A}`)).html, 'asks')), `1 family waiting. Answered ${shown()}: looking into it`);
  // The one who answered gives the listing up: what they did no longer says anybody runs it.
  await ctx.api().as(two).okay('POST', 'claim_drop', { listing: A });
  eq(await did(), shown(new Date(Date.now() - 9 * 864e5)) + ' said whether there’s space');
  // An answer about space past its month is gone from what the listing has, and its page says when it ran out.
  site.spaceAge(A, 31); excludes(rowOf((await owner.get('listings/?q=' + encodeURIComponent(a.name))).html, A), 'Spots open');
  includes(part((await owner.get(`listings/?l=${A}`)).html, 'space'), 'the last one ran out ' + shown(new Date(Date.now() - 864e5)));
});

test('the page works out a listing’s numbers, space, asks and events with the API’s own code, and every listing name on Claims, Premium listings and Updates to approve opens its page', async (ctx) => {
  const { site } = ctx, owner = pages(site, site.adminCookie());
  const page = site.read('edit/listings/index.php'), api = site.read('groups/api.php');
  for (const f of ['stats_of', 'stats_more', 'space_of', 'is_premium', 'requests_for_listing', 'request_answer_of', 'events_limit', 'events_used', 'event_state_words', 'now', 'today_ny']) {
    const code = src => { const i = src.search(new RegExp(`^function ${f}\\(`, 'm')); ok(i >= 0, f); const l = src.slice(i, src.indexOf('\n', i)); return l.trimEnd().endsWith('}') ? l : src.slice(i, src.indexOf('\n}\n', i) + 2); };
    eq(code(page), code(api), f);
  }
  for (const c of ['HIT_KINDS', 'SPACE_DAYS', 'UNPAID_DAYS', 'REQUEST_KINDS']) { const at = src => new RegExp(`^const ${c} = [^\\n]*?;`, 'm').exec(src)[0]; eq(at(page), at(api), c); }
  // Listed newest first: a claim, premium and an update of its own.
  const [a] = spare(site, 1), A = 'p:' + a.id, email = someone('lstlink'); site.seed(email, 'Kai', 'Ortiz'); await give(owner, email, A);
  const id = site.sql(`SELECT id FROM claims WHERE listing = '${A}'`)[0].id, tok = csrf((await owner.get('claims/')).html);
  await owner.post('claims/', { csrf: tok, id: String(id), do: 'premium_on' });
  await ctx.api().as(email).okay('POST', 'edit_add', { listing: A, body: 'Our hours are now 3 to 6 pm.' });
  for (const [p, what] of [['claims/', 'Claims'], ['premium/', 'Premium listings'], ['updates/', 'Updates to approve']]) includes((await owner.get(p)).html, `<a href="${link(A)}">${ent(a.name)}`, what);
  // Settled, it links there too; and a button on Claims itself still comes back to Claims, whatever "back" says.
  const eid = site.sql(`SELECT id FROM edits WHERE listing = '${A}'`)[0].id;
  ok((await owner.post('updates/', { csrf: tok, id: String(eid), do: 'edit_no', why_text: 'Test' })).to.startsWith('./?said='));
  matches((await owner.get('updates/')).html, new RegExp(`data-edit="${eid}"><summary><b><a href="${link(A).replace(/[.?]/g, '\\$&')}">`));
  for (const back of ['https://example.com/', '//example.com', 'p:no-such-listing', '../people/']) ok((await owner.post('claims/', { csrf: tok, id: String(id), back, do: 'premium_off' })).to.startsWith('./?said='), back);
});

test('the search on the admin home finds listings and schools by any part of their names, from the site as it was built', async ({ site }) => {
  const owner = pages(site, site.adminCookie());
  const home = (await owner.get('home/')).html;
  includes(home, 'id="ah-q" type="search" name="q" value=""'); excludes(home, 'class="ah-found"', 'nothing found before anything is asked');
  includes(home, 'href="../listings/"'); includes(home, '<h3>Listings</h3>');
  const s = schools()[0], p = programs().find(x => x.name.split(' ').length > 1 && !x.name.includes('(')), c = camps().camps[0];
  const find = async q => (await owner.get('home/?q=' + encodeURIComponent(q))).html;
  let h = await find(p.name.toUpperCase().split(' ').reverse().join('  ')); includes(h, `<a href="../listings/?l=${encodeURIComponent('p:' + p.id)}">`);
  h = await find(c.name); includes(h, `<a href="../listings/?l=${encodeURIComponent('c:' + c.id)}">`);
  h = await find(s.shortName); includes(h, `<a href="../listings/?school=${s.id}">${ent(s.shortName)}</a>`); includes(h, `href="../../${s.id}/">see it on the site`);
  h = await find('zzzznothing'); includes(h, 'Nothing on the site has “zzzznothing” in its name.');
  h = await find('"><script>x</script>'); excludes(h, '<script>x'); includes(h, 'value="&quot;&gt;&lt;script&gt;x&lt;/script&gt;"');
  h = await find('art'); includes(h, 'Fleisher Art Memorial'); excludes(h.slice(h.indexOf('id="find"'), h.indexOf('id="staging"')), 'Charter', 'the start of a word, not the middle');
  h = await find('s'); ok((h.match(/\.\.\/listings\/\?l=/g) || []).length <= 30, 'no more than fit'); matches(h, /All \d+ on Listings/); excludes(await find('leisher'), 'Fleisher Art Memorial');
  excludes(await find('  '), 'class="ah-found"');
});
