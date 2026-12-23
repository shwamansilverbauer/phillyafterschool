// Events from listings (step B1) on the site's side: a manager posts one from the listing tools (event_save) with the
// refusals said field by field, the free limit and a premium listing's ten, the queue item a run reads with nothing
// about who sent it, the run's word applied, the pull request with its evidence and the gate's question (event_check),
// a change to the date or place shown at once with no reading, new words read again, a cancel, what waits for the owner
// with Publish and Decline, the two emails, what a Stripe payment and a free premium listing get, and the account
// deleted. Uses claims on real listings made in the test database only, at their own web addresses, and the stand-in
// GitHub (an address lookup is a file under census/ there, a link one under links/): no program, repository, address
// service or inbox is touched.
import fs from 'node:fs';
import path from 'node:path';
import { test, ok, eq, deepEq, includes, excludes, matches } from '../lib/harness.mjs';
import { LATE, MADE, COCO, plus, today, event, asFile } from '../lib/events.mjs';
const { eventSum } = await import('../../scripts/gate.mjs?events-api');   // a copy of its own: the gate's tests set theirs up before they load it

const FREE = 'p:test-listing-free', PAC_CAMP = 'c:philly-art-center';
const key = site => path.join(site.dir, 'phillyafterschool-github.key');
const withKey = site => fs.writeFileSync(key(site), ['github', 'pat', 'e'.repeat(48)].join('_') + '\n');
const noKey = site => { for (const f of ['phillyafterschool-github.key', 'phillyafterschool-github-check.json', 'phillyafterschool-claims-write.json']) fs.rmSync(path.join(site.dir, f), { force: true }); };
const setSwitch = (site, github, mode) => { github.repo.put('data/autopilot.json', JSON.stringify({ about: 'The autopilot switch. Only the owner changes it.', mode }, null, 2) + '\n'); site.unmeta('ap_mode_at'); };
const hourly = async api => (await api().okay('POST', 'push_run', { queue_force: true })).queue;
const openItems = github => JSON.parse(github.ops.read('queue/open.json') || '{"items":[]}').items;
const row = (site, id) => site.sql(`SELECT * FROM events WHERE id = '${id}'`)[0];
const form = (listing, o = {}) => ({ listing, id: '', title: 'Robot Open House', kind: 'open-house', topics: ['stem'], date: plus(today(), 12), start: '10:00', end: '12:00', where: 'ours', at: 0, place: '', address: '', ages: 'Ages 5 to 10', cost: 'free', price: '', signup: 'none', link: '', note: 'Try the robots and meet the teachers.', ...o });
const tab = async (who, listing, query = '') => (await who.okay('GET', 'claims', query)).claims.find(c => c.listing === listing).events;
const decide = (github, run, items) => github.ops.put(`decisions/${run}.json`, JSON.stringify({ run, items }));
// The pull request merged a while ago, as the hourly merge leaves it, with the branch's file on main.
const merge = (github, pr) => { const p = github.pulls[pr]; github.repo.put('data/events.json', github.repo.read('data/events.json', p.head.ref)); Object.assign(p, { state: 'closed', merged: true, merged_at: new Date(Date.now() - 45 * 6e4).toISOString() }); };
function edPage(site, where, cookie = site.adminCookie()) {
  const get = async () => (await fetch(`${site.base}/edit/${where}/`, { headers: { Cookie: cookie }, redirect: 'manual' })).text();
  const post = async body => { const r = await fetch(`${site.base}/edit/updates/`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(body).toString(), redirect: 'manual' }); return decodeURIComponent((r.headers.get('location') || '').replace(/^.*?said=/, '')).replace(/\+/g, ' '); };
  return { get, post, csrf: h => /name="csrf" value="([0-9a-f]{64})"/.exec(h)[1] };
}
// What an admin page shows of one event: its own panel.
const panel = (html, id) => { const i = html.indexOf(`data-event="${id}"`); return i < 0 ? '' : html.slice(i, html.indexOf('</select>', i) > 0 ? html.indexOf('</form></div>', i) : i + 4000); };
const drop = async (who, ...keys) => { for (const k of keys) await who.okay('POST', 'claim_drop', { listing: k }).catch(() => {}); };

test('events (step B1): a manager posts one; what isn’t right is said field by field; one at a time free; the queue has it with nothing about who sent it; switched off, none of it', async ({ api, site, github }) => {
  const t = Date.now().toString(36), m = api().as(`evform${t}@cocoacademyphl.com`, 'Robin', 'Vale');
  try {
    await m.okay('POST', 'claim_add', { listing: COCO });
    let e = await tab(m, COCO);
    eq(e.limit, 1); eq(e.used, 0); eq(e.max, 10); eq(e.more, false); deepEq(e.at.map(a => a[0]), ['1001 Christian St', '615 S 3rd St']); deepEq(e.topics, ['stem']); eq(e.list.length, 0); eq(e.today, today());
    const no = (o, field) => m.fails('POST', 'event_save', form(COCO, o), field);
    await no({ title: 'Hi' }, 'title'); await no({ title: 'x'.repeat(71) }, 'title'); await no({ kind: 'party' }, 'kind'); await no({ topics: [] }, 'topics'); await no({ topics: ['stem', 'art', 'music'] }, 'topics');
    await no({ date: '' }, 'date'); await no({ date: plus(today(), -1) }, 'date'); await no({ date: today() }, 'date'); await no({ date: plus(today(), 121) }, 'date'); await no({ start: '' }, 'start'); await no({ end: '09:00' }, 'end');
    await no({ where: '' }, 'where'); await no({ where: 'ours', at: 7 }, 'where'); await no({ where: 'else' }, 'place'); await no({ where: 'else', address: 'the big park' }, 'address');
    await no({ ages: '' }, 'ages'); await no({ cost: '' }, 'cost'); await no({ cost: 'paid' }, 'price');
    await no({ link: 'http://www.cocoacademyphl.com/x' }, 'link'); await no({ link: 'https://somewhere-else.example/x' }, 'link'); includes((await no({ link: `https://www.cocoacademyphl.com/not-there-${t}` }, 'link')).message, 'didn’t open');
    // The words: no link, no contact details and nothing at all in the price or the place, said on the spot.
    includes((await no({ note: 'Write to robin@example.test to come.' }, 'note')).message, 'no email addresses'); await no({ note: 'See www.example.test for more.' }, 'note'); await no({ cost: 'paid', price: 'The best price in the city, guaranteed' }, 'price');
    // An address far outside, then one the lookup places, and one it can't (it goes up with no map).
    const census = (addr, x, y, city = 'PHILADELPHIA') => github.repo.put('census/' + addr.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), JSON.stringify({ result: { addressMatches: [{ coordinates: { x, y }, addressComponents: { city } }] } }));
    census('12 Main St, Pittsburgh, PA', -79.99, 40.44, 'PITTSBURGH'); await no({ where: 'else', address: '12 Main St, Pittsburgh, PA' }, 'address');
    census('900 Federal St', -75.1585, 39.9366);
    github.repo.put(`links/www.cocoacademyphl.com/open-house-${t}`, '<p>Robot Open House</p>');
    const r = await m.okay('POST', 'event_save', form(COCO, { where: 'else', place: 'Capitolo Playground', address: '900 Federal St', link: `https://www.cocoacademyphl.com/open-house-${t}` }));
    e = r.claims.find(c => c.listing === COCO).events;
    eq(e.used, 1); eq(e.list.length, 1); const x = e.list[0];
    matches(x.id, /^b[0-9a-f]{10}$/); matches(x.entry.slug, /^robot-open-house-coco-academy-[0-9a-f]{4}$/); deepEq(x.entry.place, { name: 'Capitolo Playground', address: '900 Federal St', ll: [39.9366, -75.1585] }); eq(x.look, 'pending'); includes(x.state, 'Being checked');
    // One at a time: the second is refused, saying what premium has. Somebody else's listing is refused, and one's own with no claim.
    const full = await m.fails('POST', 'event_save', form(COCO, { title: 'A second event' }), 'limit', 403); includes(full.message, 'Premium listings can have up to 10');
    await m.fails('POST', 'event_save', form(MADE), 'claim', 403); await api().as(`evno${t}@example.test`, 'Sam', 'Lee').fails('POST', 'event_save', form(COCO), 'claim', 403); await api().fails('POST', 'event_save', form(COCO), 'signin', 401);
    // The queue: its exact entry and version, and nothing about who sent it, on disk or in the file.
    withKey(site); await hourly(api);
    const it = openItems(github).find(i => i.id === `${x.id}-1`);
    eq(it.kind, 'event'); eq(it.listing, COCO); deepEq(it.entry.title, 'Robot Open House'); eq(it.entry.id, x.id);
    const raw = JSON.stringify(it); excludes(raw, 'Robin'); excludes(raw, 'Vale'); excludes(raw, '@');
    // Off for a request (whatever the tests' copy has): no tab, and both routes refuse.
    eq(await tab(m, COCO, 'test_events=off'), null);
    await m.fails('POST', 'event_save', form(COCO, { test_events: 'off' }), 'off', 403); await m.fails('POST', 'event_cancel', { listing: COCO, id: x.id, test_events: 'off' }, 'off', 403);
    const off = await fetch(`${site.base}/groups/api.php?action=claimed&test_events=off`, { headers: { 'X-PAS': '1' } }); eq((await off.json()).events, undefined);
    // Never published, so a cancel just takes it back, and there is room again.
    const c = (await m.okay('POST', 'event_cancel', { listing: COCO, id: x.id })).claims.find(k => k.listing === COCO).events;
    eq(c.used, 0); eq(c.list[0].state, 'Taken back'); await hourly(api); ok(!openItems(github).some(i => i.id.startsWith(x.id)), 'and no run reads it');
  } finally { noKey(site); await drop(m, COCO); }
});

test('events (step B1): the runs rate it; in shadow it waits with “would publish”, switched on it goes out in a pull request of its own that the gate’s question confirms; merged, its manager hears once', async ({ api, site, github, mail }) => {
  const t = Date.now().toString(36), email = `evrun${t}@cocoacademyphl.com`, m = api().as(email, 'Robin', 'Vale');
  withKey(site); github.repo.put('data/events.json', asFile([event(90, { slug: 'another-programs-event-0090' })]));
  try {
    await m.okay('POST', 'claim_add', { listing: COCO });
    let x = (await m.okay('POST', 'event_save', form(COCO))).claims.find(c => c.listing === COCO).events.list[0];
    setSwitch(site, github, 'shadow'); await hourly(api);
    // A word on another version counts for nothing; one on this version, in shadow, waits for the owner.
    decide(github, `queue-${t}-0541`, [{ item: `${x.id}-9`, decision: 'ok' }]); await hourly(api); eq(row(site, x.id).say, '');
    decide(github, `queue-${t}-1241`, [{ item: `${x.id}-1`, decision: 'ok' }]); await hourly(api);
    let r = row(site, x.id); eq(r.state, 'sent'); eq(r.say, 'ok'); eq(+r.pr, 0);
    includes(panel(await edPage(site, 'needs').get(), x.id), 'A run would publish this');
    includes((await tab(m, COCO)).list[0].state, 'once a person has looked at it');
    // Switched on: it passes by itself at the next hour, in a pull request with its evidence.
    setSwitch(site, github, 'on'); await hourly(api);
    r = row(site, x.id); eq(r.state, 'ready'); ok(+r.pr > 0, 'a pull request');
    const pr = github.pulls[r.pr], branch = pr.head.ref; matches(branch, /^manager-event-coco-academy-/);
    const file = JSON.parse(github.repo.read('data/events.json', branch)).events, mine = file.find(e => e.id === x.id);
    eq(file.length, 2, 'the other program’s is left as it was'); eq(mine.rev, 1); eq(mine.posted, today()); eq(mine.host, COCO);
    const ev = JSON.parse(github.repo.read(`evidence/${branch}.json`, branch)); deepEq(ev.items, [{ item: x.id, kind: 'event', listing: 'b:' + x.id, outcome: 'published' }]);
    for (const s of [pr.title, pr.body, github.repo.read(`evidence/${branch}.json`, branch)]) { excludes(s, 'Robin'); excludes(s, 'Vale'); excludes(s, email); }
    const check = async e => api().okay('GET', 'event_check', `id=${e.id}&sum=${eventSum(e)}`);
    let c = await check(mine); ok(c.known && c.match && c.clean, 'the site says yes to this entry');
    c = await check({ ...mine, title: 'Another title' }); ok(c.known && !c.match && !c.clean, 'and no to any other'); c = await check({ ...mine, id: 'bffffffffff' }); eq(c.known, false);
    // Merged: live, and told once, with its page.
    mail.clear(); merge(github, r.pr); await hourly(api);
    r = row(site, x.id); eq(r.state, 'live'); eq(+r.pr, 0); ok(JSON.parse(r.live).id === x.id);
    const told = await mail.waitFor(email, /Your event is live/); includes(told.TextBody, 'Robot Open House'); includes(told.TextBody, '/bulletin/' + mine.slug + '/');
    await hourly(api); eq(mail.to(email).filter(k => /event/i.test(k.Subject)).length, 1, 'once');
    // Only the date is different: nothing to read, a pull request at once with the next version, and no second email.
    x = { ...x, entry: mine }; mail.clear();
    const day = plus(today(), 14); await m.okay('POST', 'event_save', form(COCO, { id: x.id, date: day }));
    r = row(site, x.id); ok(+r.pr > 0); eq(r.state, 'live'); let out = JSON.parse(r.out); eq(out.date, day); eq(out.rev, 2); eq(out.posted, mine.posted);
    c = await check(out); ok(c.clean); const older = +r.pr;
    // New words: read again, and meanwhile the earlier ones stay, with the new date.
    await m.okay('POST', 'event_save', form(COCO, { id: x.id, date: day, title: 'Robot Party' }));
    r = row(site, x.id); eq(r.state, 'sent'); eq(JSON.parse(r.out).title, 'Robot Open House', 'what is on its way keeps the words that passed');
    includes((await tab(m, COCO)).list.find(k => k.id === x.id).state, 'Your new words'); await hourly(api);
    const again = openItems(github).find(i => i.id.startsWith(x.id + '-')); eq(again.entry.title, 'Robot Party'); eq(again.onSite.title, 'Robot Open House');
    decide(github, `queue-${t}-1841`, [{ item: again.id, decision: 'ok' }]); await hourly(api);
    r = row(site, x.id); out = JSON.parse(r.out); eq(out.title, 'Robot Party'); ok(+r.pr !== older, 'a newer pull request'); eq(github.pulls[older].state, 'closed', 'in place of the older one');
    // Cancelled while that waits: what goes to the data is the cancelled event, and it is clean.
    merge(github, r.pr); await hourly(api);
    await m.okay('POST', 'event_cancel', { listing: COCO, id: x.id }); r = row(site, x.id); out = JSON.parse(r.out); eq(out.status, 'cancelled'); ok((await check(out)).clean);
    const l = await tab(m, COCO); eq(l.used, 0, 'a cancelled one takes no place'); includes(l.list.find(k => k.id === x.id).state, 'Cancelled');
    await m.fails('POST', 'event_save', form(COCO, { id: x.id }), 'gone');
    eq(mail.to(email).filter(k => /event/i.test(k.Subject)).length, 0, 'a change or a cancel sends no email');
    // The account deleted: its address leaves the queue's rows too.
    const kept = () => +site.sql(`SELECT COUNT(*) AS n FROM queue_items WHERE kind = 'event' AND email = '${email}'`)[0].n; ok(kept() > 0); await m.okay('POST', 'delete_account'); eq(kept(), 0);
  } finally { noKey(site); setSwitch(site, github, 'shadow'); await drop(m, COCO); }
});

test('events (step B1): the rules and a run hold one for the owner, who publishes it as one commit or declines it with a reason its manager is emailed; only Decide sees who sent it', async ({ api, site, github, mail }) => {
  const t = Date.now().toString(36), email = `evheld${t}@phillyartcenter.com`, m = api().as(email, 'Robin', 'Vale'), m2 = api().as(`evheld${t}@made-institute.com`, 'Robin', 'Vale');
  withKey(site); github.repo.put('data/events.json', asFile([])); setSwitch(site, github, 'on');
  try {
    await m.okay('POST', 'claim_add', { listing: PAC_CAMP });
    const post = async o => (await m.okay('POST', 'event_save', form(PAC_CAMP, { topics: ['art'], ...o }))).claims.find(c => c.listing === PAC_CAMP).events.list.find(x => x.look !== 'declined');
    // The site's own rules caught a claim in the words: it waits for a person, and no run is asked.
    let x = await post({ title: 'Paint Day', note: 'The best art teachers in Philadelphia, guaranteed fun.' });
    eq(x.look, 'pending'); includes(x.state, 'Held'); await hourly(api); ok(!openItems(github).some(i => i.id.startsWith(x.id)), 'not in the queue');
    const up = edPage(site, 'updates'); let html = await up.get(), box = panel(html, x.id);
    includes(box, 'Paint Day'); includes(box, email); includes(box, '<option value="claim">');
    // Declined with the reason: off, and its manager is emailed why.
    includes(await up.post({ csrf: up.csrf(html), event: x.id, ver: 1, do: 'event_no', why: 'claim' }), 'Declined'); mail.clear(); await hourly(api);
    const no = await mail.waitFor(email, /couldn’t post this one yet/i); includes(no.TextBody, 'guarantee'); includes(no.TextBody, 'Paint Day'); eq(row(site, x.id).state, 'off');
    // A run held the next one: the panel says so, an old version's button is refused, and Publish is one commit.
    x = await post({ title: 'Clay Day', note: 'Make a pot.' }); await hourly(api);
    decide(github, `queue-${t}-0541`, [{ item: `${x.id}-1`, decision: 'hold', rule: 'not-event' }]); await hourly(api);
    html = await edPage(site, 'needs').get(); includes(panel(html, x.id), 'It’s a class, a camp or a sign-up date'); includes((await tab(m, PAC_CAMP)).list.find(k => k.id === x.id).state, 'Those go in your listing’s own fields');
    html = await up.get(); includes(await up.post({ csrf: up.csrf(html), event: x.id, ver: 7, do: 'event_ok' }), 'changed'); const n = github.repo.commits.length;
    includes(await up.post({ csrf: up.csrf(html), event: x.id, ver: 1, do: 'event_ok' }), 'Published'); eq(github.repo.commits.length, n + 1, 'one commit');
    const on = JSON.parse(github.repo.read('data/events.json')).events; eq(on.length, 1); eq(on[0].title, 'Clay Day'); eq(on[0].host, PAC_CAMP); excludes(github.repo.commits.at(-1).message, 'Robin'); eq(row(site, x.id).state, 'live');
    // Its pull request closed without a merge, or its entry taken off main by hand: it waits for the owner again.
    await m.okay('POST', 'event_save', form(PAC_CAMP, { topics: ['art'], title: 'Clay Day', note: 'Make a pot.', id: x.id, date: plus(today(), 20) })); let r = row(site, x.id); ok(+r.pr > 0);
    Object.assign(github.pulls[r.pr], { state: 'closed' }); github.repo.put('data/events.json', asFile([])); await hourly(api); r = row(site, x.id); eq(r.state, 'held'); eq(r.hold, 'pr-closed');
    // Someone on the team with Listings and not Decide (Marketing) sees which listing, the event's kind, its day and why it
    // waits, and nothing its manager wrote, who sent it or a button. This one was published and has no page on the site.
    const owner = edPage(site, 'people'), jo = `evhelp${t}@example.test`; fs.rmSync(path.join(site.dir, 'phillyafterschool-people-write.json'), { force: true });
    await fetch(`${site.base}/edit/people/`, { method: 'POST', headers: { Cookie: site.adminCookie(), 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf: owner.csrf(await owner.get()), do: 'add', email: jo, name: 'Jo Admin', preset: 'marketing' }).toString(), redirect: 'manual' });
    const as = edPage(site, 'updates', 'pas_s=' + site.seed(jo, 'Jo', 'Admin').sid), seen = await as.get();
    const long = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
    const box1 = (html, id) => { const i = html.indexOf(`data-event="${id}"`); ok(i > 0, 'its panel is there'); return html.slice(html.indexOf('>', i) + 1, html.indexOf('</div>', i)); }, says = h => h.replace(/<\/(h3|p)>/g, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    const mine = box1(seen, x.id); eq(says(mine), `Philly Art Center (summer camp) Event: new words Open house, ${long(plus(today(), 20))}. Its pull request was closed without a merge. Waiting for a decision.`);
    includes(mine, `../listings/?l=${encodeURIComponent(PAC_CAMP)}`); for (const s of ['Clay Day', 'clay-day', 'Make a pot', 'Ages 5', email, 'Robin', 'event_ok', 'event_no']) excludes(seen, s);
    html = await up.get(); for (const s of ['Clay Day', 'Make a pot.', 'Ages 5 to 10', email, 'value="event_ok"', 'value="event_no"']) includes(panel(html, x.id), s);
    // One that is on the site, with new words waiting: the title and kind families see there, and none of the new ones.
    await m2.okay('POST', 'claim_add', { listing: MADE }); site.eventLive(LATE); github.repo.put('data/events.json', asFile([LATE])); github.repo.put(`links/www.made-institute.com/zipper-${t}`, '<p>Zipper Club</p>');
    await m2.okay('POST', 'event_save', form(MADE, { id: LATE.id, title: 'Zipper Club', kind: 'night-out', topics: ['art'], date: LATE.date, start: LATE.start, end: LATE.end, where: 'else', place: 'The Button Loft', ages: 'Ages 9 to 12', cost: 'paid', price: '$12 a person', link: `https://www.made-institute.com/zipper-${t}`, note: 'Bring a jacket.' }));
    const theirs = ['Zipper Club', 'Parents’ night out', 'The Button Loft', 'Ages 9 to 12', '$12 a person', `zipper-${t}`, 'Bring a jacket.', 'On the site meanwhile'], jos = await as.get();
    eq(says(box1(jos, LATE.id)), `MADE Institute: Sunday Sewing Event: new words ${LATE.title} (Free trial class), ${long(LATE.date)}, 1 to 3 pm. The queue run hasn’t read it yet. Waiting for a decision.`); for (const s of theirs) excludes(box1(jos, LATE.id), s);
    html = await up.get(); for (const s of [...theirs, `On the site meanwhile: “${LATE.title}”`]) includes(panel(html, LATE.id), s);
    await as.post({ csrf: up.csrf(await up.get()), event: x.id, ver: row(site, x.id).ver, do: 'event_no', why: 'other' }); eq(row(site, x.id).state, 'held', 'and a button pressed anyway does nothing');
    site.dropEditors('evhelp');
  } finally { noKey(site); setSwitch(site, github, 'shadow'); await drop(m, PAC_CAMP); await drop(m2, MADE); site.eventLive(LATE); github.repo.put('data/events.json', asFile([])); }
});

test('events (step B1): an event on the site that its manager moves or cancels says so in the public answer at once, as the words the page shows; ten for a listing that pays, one for a free premium one', async ({ api, site, github }) => {
  const t = Date.now().toString(36), m = api().as(`evlive${t}@made-institute.com`, 'Robin', 'Vale');
  const pub = async () => (await (await fetch(`${site.base}/groups/api.php?action=claimed`, { headers: { 'X-PAS': '1' } })).json()).events || {};
  noKey(site);
  try {
    await m.okay('POST', 'claim_add', { listing: MADE }); site.eventLive(LATE);
    eq((await pub())[LATE.id], undefined, 'nothing while it is as the page has it'); const e = await tab(m, MADE); eq(e.used, 1); eq(e.list[0].state, 'Live'); eq(e.list[0].on, true);
    const same = { ...form(MADE), id: LATE.id, title: LATE.title, kind: LATE.kind, topics: LATE.topics, date: LATE.date, start: '14:00', end: '15:30', ages: LATE.ages, note: '' };
    await m.okay('POST', 'event_save', same);
    let a = (await pub())[LATE.id]; eq(a.x, false); includes(a.when, '2 to 3:30 pm'); eq(a.d, LATE.date); eq(a.price, 'Free');
    await m.okay('POST', 'event_save', { ...same, start: LATE.start, end: LATE.end }); eq((await pub())[LATE.id], undefined, 'put back as it was, it is gone again');
    await m.okay('POST', 'event_cancel', { listing: MADE, id: LATE.id }); a = (await pub())[LATE.id]; eq(a.x, true); excludes(JSON.stringify(await pub()), 'Vale');
    // Counted: opened, saved, and nothing but a number kept; an event the site doesn't have isn't.
    for (const k of ['view', 'view', 'file']) await api().okay('POST', 'event_hit', { id: LATE.id, k });
    await api().post('event_hit', { id: 'bffffffffff', k: 'view' }); const hits = site.sql("SELECT event, k, n FROM event_hits ORDER BY k"); deepEq(hits.filter(h => h.event === LATE.id).map(h => [h.k, +h.n]), [['file', 1], ['view', 2]]); ok(!hits.some(h => h.event === 'bffffffffff'));
    // Premium on by hand is free and has one; "Events: up to 10" on Claims gives it ten.
    const up = edPage(site, 'claims'), csrf = up.csrf(await up.get());
    const press = async body => { const r = await fetch(`${site.base}/edit/claims/`, { method: 'POST', headers: { Cookie: site.adminCookie(), 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf, listing: MADE, ...body }).toString(), redirect: 'manual' }); return decodeURIComponent((r.headers.get('location') || '').replace(/^.*?said=/, '')).replace(/\+/g, ' '); };
    const st = () => tab(m, MADE); eq((await st()).limit, 1);
    const cid = site.sql(`SELECT id FROM claims WHERE listing = '${MADE}' AND status = 'ok' ORDER BY id DESC LIMIT 1`)[0].id;
    await press({ do: 'premium_on', id: cid }); eq((await st()).limit, 1, 'premium turned on by hand has one event until “up to 10” is on');
    includes(await press({ do: 'events_on', id: cid }), 'up to 10 events'); let now = await st(); eq(now.limit, 10); eq(now.more, true);
    for (const n of [1, 2, 3]) await m.okay('POST', 'event_save', form(MADE, { title: `Sewing night ${n}`, topics: ['art'], where: 'signup' }));
    now = await st(); eq(now.used, 3);
    // Premium off again: what it has up stays, and it can’t post another.
    await press({ do: 'events_off', id: cid }); await m.fails('POST', 'event_save', form(MADE, { title: 'One more' }), 'limit', 403); now = await st(); eq(now.used, 3); eq(now.limit, 1);
    await press({ do: 'premium_off', id: cid });
    // The account deleted: what was never published goes with it; the one on the site stays, with nobody's name on it.
    await m.okay('POST', 'delete_account'); const left = site.sql(`SELECT id, claim_id FROM events WHERE listing = '${MADE}'`); deepEq(left.map(x => x.id), [LATE.id]); eq(left[0].claim_id, null);
  } finally { await drop(m, MADE); }
});

test('events (step B1): a test listing’s is checked and stops there', async ({ api, site }) => {
  const m = api().as(`evtest${Date.now().toString(36)}@joshsilverbauer.com`, 'Robin', 'Vale');
  try {
    await m.okay('POST', 'claim_add', { listing: FREE });
    const e = (await m.okay('POST', 'event_save', form(FREE, { where: 'else', place: 'The test studio' }))).claims.find(c => c.listing === FREE).events;
    eq(e.test, true); includes(e.list[0].state, 'test listing'); eq(row(site, e.list[0].id).state, 'test');
  } finally { await drop(m, FREE); }
});
