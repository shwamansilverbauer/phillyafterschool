// Who is in a group (step C10; docs/accounts.md, "Who's in a group"), on the server: every member gets the number of
// adults and their names, with no address and no child tied to an adult; someone who joined before is counted and not
// named until they agree, or leaves with their children; the one notice, sent once by an owner from Needs you, and the
// thirty days after it; everyone told when someone joins, once a group a day; twenty adults, counting invitations; a
// week shared with one person left alone; and with the switch off (test_who), all of it as it was. The clock is
// test_clock's, so nothing depends on the hour the tests run at. Made-up people only.
import { test, ok, eq, deepEq, includes, excludes, matches, person, someone, sleep } from '../lib/harness.mjs';
import { pickupPair, programs } from '../lib/data.mjs';

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const week = id => ({ ...Object.fromEntries(DAYS.map(d => [d, []])), ...(id ? { mon: [id] } : {}) });
const PROGRAM = pickupPair().program.id;
const ny = (t, o) => new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', ...o }).format(new Date(t * 1000));
// So many days from now at that hour in Philadelphia, as a Unix time.
const at = (days, hour, min = 0) => {
  const [m, d, y] = ny(Date.now() / 1000 + days * 86400, { year: 'numeric', month: '2-digit', day: '2-digit' }).split('/');
  let t = Date.parse(`${y}-${m}-${d}T${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}:00-05:00`) / 1000;
  if (+ny(t, { hour: '2-digit' }) !== hour) t -= 3600;   // summer time
  return t;
};
const read = (c, gid, q = '') => c.okay('GET', 'group', 'g=' + gid + q);
const run = (api, clock, more = {}) => api().okay('POST', 'push_run', { who_go: true, test_clock: clock, ...more }).then(r => r.groupWho);
const names = w => w.names.map(x => x.name + (x.as ? ` (${x.as})` : ''));
const joinedMail = (mail, c) => mail.to(c.email).filter(m => /joined/.test(m.Subject));
// A group with these people in it, invited and joined: { who: Person, kid, viewer, old }. "old" joined before the step.
async function group(ctx, owner, name, people, { old = false, clock = at(1, 9) } = {}) {
  const off = old ? { test_who: 'off' } : {};
  const g = await owner.okay('POST', 'group_create', { name, ...off });
  for (const p of people) {
    await owner.okay('POST', 'invite_add', { group: g.id, emails: p.who.email, ...off });
    await p.who.okay('POST', 'group_join', { code: g.code, test_clock: clock, ...(p.old || old ? { test_who: 'off' } : { named: true }), ...(p.kid ? { kid: { name: p.kid, now: week(PROGRAM), next: week() } } : { viewer: true }) });
  }
  return g;
}
const forgetNotice = site => { for (const k of ['who_notice_at', 'who_notice_upto', 'who_notice_done', 'who_notice_shut']) site.unmeta(k); };
const tally = (site, k) => +(site.sql(`SELECT COALESCE(SUM(n), 0) AS n FROM tally WHERE k = '${k}'`)[0].n);
const needs = async (site, cookie, body) => {
  const r = await fetch(`${site.base}/edit/needs/`, { headers: { Cookie: cookie, ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) }, redirect: 'manual', ...(body ? { method: 'POST', body: new URLSearchParams(body).toString() } : {}) });
  return { status: r.status, said: decodeURIComponent((/said=([^#&]*)/.exec(r.headers.get('location') || '') || ['', ''])[1]), html: await r.text() };
};
const csrf = html => /name="csrf" value="([0-9a-f]{64})"/.exec(html)[1];

test('who’s in a group: every member gets the number of adults and their names, “viewing only” for one who only looks, never an address or whose child is whose; the number alone before joining; nothing for anyone outside', async (ctx) => {
  const pat = person(ctx, 'Pat', 'Lee'), dana = person(ctx, 'Dana', 'Reyes', 'dana'), jo = person(ctx, 'Jo', 'Alder', 'jo'), sam = person(ctx, 'Sam', 'Ortiz', 'sam'), sly = person(ctx, 'Sly', 'Fox', 'sly');
  const g = await group(ctx, pat, 'Room 12', [{ who: dana, kid: 'Rae' }, { who: jo }]);
  await pat.okay('POST', 'invite_add', { group: g.id, emails: sam.email });
  for (const [c, role] of [[dana, 'member'], [jo, 'viewer']]) {
    const r = await c.get('group', 'g=' + g.id), d = r.body;
    eq(d.role, role); eq(d.who.n, 3); eq(d.who.ask, 0); eq(d.who.invited, 1); eq(d.who.mine, null);
    deepEq(names(d.who), ['Pat Lee (owner)', 'Jo Alder (viewer)', 'Dana Reyes'].sort((a, b) => (/owner/.test(b) - /owner/.test(a)) || a.localeCompare(b)), 'the person who made it, then A to Z');
    excludes(r.text, '@', 'no address, nor the one invited'); ok(!('members' in d) && !('code' in d) && !('size' in d.who));
    excludes(JSON.stringify(d.who), 'Rae'); deepEq(Object.keys(d.who.names[0]).sort(), ['as', 'name'], 'a name and nothing to tie a child to'); eq(d.kids.length, 1); ok(!('by' in d.kids[0]) && !/Dana/.test(JSON.stringify(d.kids)));
    deepEq((await c.okay('GET', 'group_who', 'g=' + g.id)).who, d.who, 'the same on its own, for the places a week goes in');
  }
  const own = await read(pat, g.id);
  eq(own.members.length, 3); deepEq(own.members.find(x => x.email === dana.email).kids, ['Rae'], 'the creator’s own list is as it was'); eq(own.who.size, 4); eq(own.who.max, 20);
  // about to join: how many, and no names
  const peek = await sam.raw('POST', 'group_peek', { code: g.code }); eq(peek.body.adults, 3); excludes(peek.text, 'Lee'); excludes(peek.text, 'Reyes');
  // outside: nothing
  for (const a of ['group', 'group_who']) { const r = await sly.get(a, 'g=' + g.id); eq(r.status, 403); excludes(r.text, 'Reyes'); excludes(r.text, 'Room 12'); }
  eq((await sly.post('group_named', { group: g.id })).status, 403); await sly.fails('POST', 'group_peek', { code: g.code }, 'notinvited');
  eq((await ctx.api().get('group_who', 'g=' + g.id)).status, 401);
  // someone who leaves, and an account deleted, are gone from the names and the number
  await jo.okay('POST', 'group_leave', { group: g.id }); await dana.okay('POST', 'delete_account', {});
  const after = (await read(pat, g.id)).who; eq(after.n, 1); deepEq(names(after), ['Pat Lee (owner)']);
  await pat.okay('POST', 'group_delete', { group: g.id });
});

test('who’s in a group: someone who joined before is in the number and not the names until they agree, one answer a group; “Leave this group” takes their children out; a page left open from before counts as before', async (ctx) => {
  const { site } = ctx, pat = person(ctx, 'Pat', 'Lee'), dana = person(ctx, 'Dana', 'Reyes', 'dana'), jo = person(ctx, 'Jo', 'Alder', 'jo'), sam = person(ctx, 'Sam', 'Ortiz', 'sam');
  const g = await group(ctx, pat, 'Carpool', [{ who: dana, kid: 'Rae' }, { who: jo, kid: 'Max' }], { old: true }), g2 = await group(ctx, pat, 'Chess', [{ who: dana }], { old: true });
  const said = tally(site, 'who_named'), left = tally(site, 'who_left');
  let d = await read(dana, g.id);
  eq(d.who.n, 3); eq(d.who.ask, 2); deepEq(names(d.who), ['Pat Lee (owner)'], 'the creator is named from the start'); deepEq(d.who.mine, { state: 'ask', others: 2, by: '' }, 'asked, with no day while no notice has gone');
  eq(d.kids.length, 2, 'and the group is open to them meanwhile'); eq((await read(pat, g.id)).who.mine, null, 'the creator isn’t asked');
  eq((await dana.okay('GET', 'me')).groups.filter(x => x.ask === 'ask').length, 2);
  await dana.okay('POST', 'group_named', { group: g.id }); await dana.okay('POST', 'group_named', { group: g.id });
  eq(tally(site, 'who_named'), said + 1, 'counted once');
  d = await read(jo, g.id); deepEq(names(d.who), ['Pat Lee (owner)', 'Dana Reyes']); eq(d.who.ask, 1);
  eq((await read(dana, g2.id)).who.mine.state, 'ask', 'the other group has a question of its own'); ok(site.sql(`SELECT named FROM members WHERE group_id = '${g.id}' AND named > 0`).length === 1, 'the time they agreed is kept');
  await jo.okay('POST', 'group_leave', { group: g.id, asked: true });
  eq(tally(site, 'who_left'), left + 1); d = await read(dana, g.id); eq(d.who.n, 2); deepEq(d.kids.map(k => k.name), ['Rae'], 'their child went with them');
  await dana.okay('POST', 'group_leave', { group: g2.id }); eq(tally(site, 'who_left'), left + 1, 'leaving without being asked isn’t an answer');
  // a join form from before the switch: it promised the old thing, so they are asked too, and the others aren't given the name
  await pat.okay('POST', 'invite_add', { group: g.id, emails: sam.email }); ctx.mail.clear();
  await sam.okay('POST', 'group_join', { code: g.code, viewer: true, test_clock: at(2, 9) });
  eq((await read(sam, g.id)).who.mine.state, 'ask'); const m = await ctx.mail.waitFor(dana.email, /joined Carpool/); excludes(m.TextBody + m.HtmlBody + m.Subject, 'Ortiz'); includes(m.Subject, '(viewing only)');
  for (const x of [g, g2]) await pat.okay('POST', 'group_delete', { group: x.id });
});

test('who’s in a group: the notice waits on Needs you for an owner alone, goes once to each adult already in a group, and thirty days on closes the group to whoever hasn’t answered until they do; with no notice nobody is shut out', async (ctx) => {
  const { site, api, mail } = ctx; forgetNotice(site);
  const pat = person(ctx, 'Pat', 'Lee'), dana = person(ctx, 'Dana', 'Reyes', 'dana'), jo = person(ctx, 'Jo', 'Alder', 'jo'), kim = person(ctx, 'Kim', 'Vale', 'kim');
  const g = await group(ctx, pat, 'Tuesday crew', [{ who: dana, kid: 'Rae' }, { who: jo, kid: 'Max' }, { who: kim }], { old: true }), g2 = await group(ctx, dana, 'Swim <b>', [{ who: jo }], { old: true });
  await kim.okay('POST', 'group_named', { group: g.id });   // answered before the notice: nothing to tell
  eq((await read(jo, g.id, '&test_clock=' + at(200, 12))).who.n, 4, 'no notice: open however long it has been');
  const waiting = +site.sql("SELECT COUNT(DISTINCT m.user_id) AS n FROM members m JOIN grp g ON g.id = m.group_id WHERE g.solo = 0 AND m.status = 'approved' AND m.named = 0")[0].n; ok(waiting >= 3);
  // Needs you: an owner sees it with the number and the words; someone with Decide doesn't, and can't send it
  const owner = site.adminCookie(), ed = someone('nt'); site.oldEditor(ed, 'Robin'); const editor = 'pas_s=' + site.seed(ed, 'Robin').sid;
  let p = await needs(site, owner); includes(p.html, 'Tell people in share groups'); includes(p.html, `One email to the ${waiting} adults already in a group`); includes(p.html, `Send it to ${waiting} people`);
  includes(p.html, 'every parent should know who can see them'); includes(p.html, '“Show my name”, or “Leave this group”'); excludes(p.html, dana.email); excludes(p.html, '{groups}');
  const pe = await needs(site, editor); eq(pe.status, 200); excludes(pe.html, 'Tell people in share groups');
  includes((await needs(site, editor, { csrf: csrf(pe.html), do: 'groups_notice', sure: '1' })).said, 'only an owner can');
  includes((await fetch(`${site.base}/edit/home/`, { headers: { Cookie: owner } }).then(r => r.text())), '1 notice to people in share groups');
  const now = Math.floor(Date.now() / 1000); mail.clear(); eq((await run(api, now)).notice, 0, 'turning the switch on sends nothing'); eq(mail.messages.length, 0);
  includes((await needs(site, owner, { csrf: csrf(p.html), do: 'groups_notice' })).said, 'Tick the box first'); eq(mail.messages.length, 0);
  includes((await needs(site, owner, { csrf: csrf(p.html), do: 'groups_notice', sure: '1' })).said, 'On its way');
  p = await needs(site, owner); excludes(p.html, 'Tell people in share groups', 'gone once it is sent');
  includes((await needs(site, owner, { csrf: csrf(p.html), do: 'groups_notice', sure: '1' })).said, 'already sent');
  eq((await run(api, now)).notice, waiting); const again = await Promise.all([run(api, now), run(api, now + 600)]); eq(again.reduce((a, r) => a + r.notice, 0), 0, 'and never again');
  const about = c => mail.to(c.email).filter(m => /can now see who’s in it/.test(m.Subject));
  for (const c of [pat, dana, jo]) eq(about(c).length, 1, 'one each'); eq(about(kim).length, 0);
  const [mj] = about(jo), [mp] = about(pat), [md] = about(dana), by = ny(now + 30 * 86400, { month: 'long', day: 'numeric' });
  includes(mj.TextBody, 'When you joined “Tuesday crew” and “Swim b”'); includes(mj.TextBody, `by ${by}`); includes(mj.TextBody, '/groups/?g=' + g.id); includes(mj.TextBody, '/groups/?g=' + g2.id); excludes(mj.TextBody, 'You made');
  includes(mp.TextBody, 'You made “Tuesday crew”.'); excludes(mp.TextBody, 'pick one', 'the creator has nothing to choose'); includes(md.TextBody, 'When you joined “Tuesday crew”'); includes(md.TextBody, 'You made “Swim b”.');
  for (const m of [mj, mp, md]) { excludes(m.TextBody + m.HtmlBody, 'Rae'); excludes(m.HtmlBody, '<b>”'); ok(![pat, dana, jo, kim].some(c => c.email !== m.To && (m.TextBody + m.HtmlBody).includes(c.email)), 'nobody else’s address'); }
  // before the day: open, and the page says when; after it: closed to them, and nothing of theirs is gone
  let d = await read(jo, g.id, '&test_clock=' + (now + 29 * 86400)); eq(d.who.mine.state, 'ask'); matches(d.who.mine.by, /^\d{4}-\d\d-\d\d$/); eq(d.kids.length, 2);
  const late = now + 30 * 86400 + 60, q = '&test_clock=' + late, r = await jo.get('group', 'g=' + g.id + q);
  eq(r.body.shut, true); eq(r.body.who.mine.state, 'shut'); eq(r.body.who.mine.others, 3); ok(!('kids' in r.body) && !('names' in r.body.who)); excludes(r.text, 'Reyes'); excludes(r.text, 'Rae');
  const w = (await jo.okay('GET', 'group_who', 'g=' + g.id + q)); eq(w.shut, true); excludes(JSON.stringify(w), 'Reyes');
  eq((await jo.okay('GET', 'me', q.slice(1))).groups.find(x => x.id === g.id).ask, 'shut');
  await jo.fails('POST', 'kid_save', { group: g.id, kid: { name: 'Max', now: week(), next: week() }, test_clock: late }, 'answer', 403); await jo.fails('POST', 'group_join', { code: g.code, kid: { name: 'Zed', now: week(), next: week() }, named: true, test_clock: late }, 'answer', 403);
  d = await read(pat, g.id, q); eq(d.who.n, 2, 'the ones who can see it'); eq(d.who.shut, 2); eq(d.who.ask, 0); eq(d.who.names.length, d.who.n, 'every adult who can see it is named'); deepEq(d.kids.map(k => k.name).sort(), ['Max', 'Rae'], 'their children are still in it');
  const shut = tally(site, 'who_shut'); await run(api, late); const n = tally(site, 'who_shut') - shut; ok(n >= 3, 'how many are shut out is counted, by membership'); await run(api, late + 86400); eq(tally(site, 'who_shut') - shut, n, 'once');
  // Site numbers: how many haven't answered, and what those who did said
  const stats = await fetch(`${site.base}/edit/stats/`, { headers: { Cookie: owner } }).then(x => x.text()); includes(stats, 'adults in groups who haven’t said whether their name can show'); includes(stats, 'groups over 20 adults'); includes(stats, 'answers of “Show my name” so far');
  await jo.okay('POST', 'group_named', { group: g.id, test_clock: late }); d = await read(jo, g.id, q); eq(d.who.mine, null); deepEq(names(d.who), ['Pat Lee (owner)', 'Jo Alder', 'Kim Vale (viewer)']); eq(d.kids.length, 2, 'straight back in');
  // someone who comes in on an old page after the notice gets thirty days of their own
  const sam = person(ctx, 'Sam', 'Ortiz', 'sam'); await pat.okay('POST', 'invite_add', { group: g.id, emails: sam.email }); await sam.okay('POST', 'group_join', { code: g.code, viewer: true }); eq((await read(sam, g.id)).who.mine.state, 'ask');
  await pat.okay('POST', 'group_delete', { group: g.id }); await dana.okay('POST', 'group_delete', { group: g2.id }); forgetNotice(site);
});

test('who’s in a group: everyone is told when someone joins, with no address: the first of the day at once, any more together the next morning, at most one email a group a day; the creator’s own is as it was; nobody who left is told', async (ctx) => {
  const { api, mail } = ctx, pat = person(ctx, 'Pat', 'Lee'), dana = person(ctx, 'Dana', 'Reyes', 'dana'), jo = person(ctx, 'Jo', 'Alder', 'jo'), sam = person(ctx, 'Sam', 'Ortiz', 'sam'), kim = person(ctx, 'Kim', 'Vale', 'kim'), lou = person(ctx, 'Lou', 'Penn', 'lou'), max = person(ctx, 'Max', 'Hill', 'max');
  const g = await pat.okay('POST', 'group_create', { name: 'Swim' });
  await pat.okay('POST', 'invite_add', { group: g.id, emails: [dana, jo, sam, kim, lou, max].map(c => c.email).join(' ') });
  const join = (c, clock, more = { viewer: true }) => c.okay('POST', 'group_join', { code: g.code, named: true, test_clock: clock, ...more });
  await join(dana, at(1, 10)); mail.clear();   // day 1: nobody but the creator is there yet
  eq((await run(api, at(2, 7, 59))).told, 0);
  // day 2: the first at once, the next two wait for the morning
  await join(jo, at(2, 10), { kid: { name: 'Rae', now: week(PROGRAM), next: week() } });
  const m = await mail.waitFor(dana.email, /^Jo Alder joined Swim$/); includes(m.TextBody, '/groups/?g=' + g.id); excludes(m.TextBody + m.HtmlBody, jo.email); excludes(m.TextBody + m.HtmlBody, 'Rae'); excludes(m.TextBody, 'viewing only');
  const own = await mail.waitFor(pat.email, /^Jo Alder joined Swim$/); includes(own.TextBody, `from the address you invited (${jo.email})`, 'the creator’s email keeps the address'); eq(joinedMail(mail, jo).length, 0, 'nobody is told about themselves');
  await join(sam, at(2, 11)); await join(kim, at(2, 23, 30)); eq(joinedMail(mail, dana).length, 1); eq(joinedMail(mail, jo).length, 0); eq(joinedMail(mail, pat).length, 3, 'the creator hears of each, as before');
  eq((await run(api, at(2, 20))).told, 0, 'not the same day'); eq((await run(api, at(3, 3))).told, 0, 'nor at night');
  // one more in the small hours joins the ones waiting, and someone who left by the morning is told nothing
  await join(lou, at(3, 1)); eq(joinedMail(mail, dana).length, 1); await sam.okay('POST', 'group_leave', { group: g.id });
  const [a, b] = await Promise.all([run(api, at(3, 8, 5)), run(api, at(3, 8, 5))]); eq(a.told + b.told, 3, 'Dana, Jo and Kim, once, though two runs came together');
  const two = await mail.waitFor(dana.email, /^2 people joined Swim$/); includes(two.TextBody, 'Kim Vale (viewing only) and Lou Penn (viewing only) joined the group “Swim”'); excludes(two.TextBody + two.HtmlBody, '@example.test'); excludes(two.TextBody, 'Ortiz');
  eq(joinedMail(mail, jo).length, 1); deepEq(joinedMail(mail, kim).map(x => x.Subject), ['Lou Penn (viewing only) joined Swim'], 'Kim hears only of whoever came after her'); eq(joinedMail(mail, sam).length, 0); eq(joinedMail(mail, lou).length, 0);
  // the morning's email was day 3's: a join that afternoon waits for day 4
  await join(max, at(3, 15)); eq(joinedMail(mail, dana).length, 2); eq((await run(api, at(3, 16))).told, 0); eq((await run(api, at(4, 8, 30))).told, 4); eq(joinedMail(mail, dana).length, 3); eq((await run(api, at(4, 9))).told, 0);
  await pat.okay('POST', 'group_delete', { group: g.id });
});

test('who’s in a group: twenty adults, counting invitations not used yet; an invitation has its place already; a group over it keeps everyone, and takes no invitation and no join until there is room', async (ctx) => {
  const { site } = ctx, pat = person(ctx, 'Pat', 'Lee'), dana = person(ctx, 'Dana', 'Reyes', 'dana'), jo = person(ctx, 'Jo', 'Alder', 'jo'), more = n => Array.from({ length: n }, () => someone('inv'));
  const g = await pat.okay('POST', 'group_create', { name: 'Full house' });
  let r = await pat.okay('POST', 'invite_add', { group: g.id, emails: [dana.email, ...more(17)].join(' ') }); eq(r.sent, 18); eq(r.full, false);
  r = await pat.okay('POST', 'invite_add', { group: g.id, emails: [jo.email, someone('inv')].join(' ') }); eq(r.sent, 1, 'the twentieth place'); eq(r.full, true); eq(r.invites.length, 19);
  await dana.okay('POST', 'group_join', { code: g.code, viewer: true, named: true }); await jo.okay('POST', 'group_join', { code: g.code, viewer: true, named: true });   // the last place, taken by using its invitation
  let own = (await read(pat, g.id)).who; eq(own.size, 20); eq(own.n, 3); eq(own.invited, 17); eq((await pat.okay('POST', 'invite_add', { group: g.id, emails: someone('inv') })).full, true);
  await jo.okay('POST', 'group_leave', { group: g.id }); eq((await read(pat, g.id)).who.size, 20, 'someone who left can still come back, so their place is kept');
  await pat.okay('POST', 'group_delete', { group: g.id });
  // made before: 23 with the ones invited
  const big = await group(ctx, pat, 'From before', [{ who: dana, kid: 'Rae' }], { old: true }), sam = person(ctx, 'Sam', 'Ortiz', 'sam'), extra = more(20);
  eq((await pat.okay('POST', 'invite_add', { group: big.id, emails: [sam.email, ...extra].join(' '), test_who: 'off' })).sent, 21, 'sixty addresses, as it was, with the switch off');
  own = (await read(pat, big.id)).who; eq(own.size, 23); eq(own.n, 2, 'everyone in it stays');
  r = await pat.okay('POST', 'invite_add', { group: big.id, emails: someone('inv') }); eq(r.full, true); eq(r.sent, 0); eq((await pat.okay('POST', 'invite_add', { group: big.id, emails: sam.email })).full, true, 'nor is one that won’t open sent again');
  includes((await sam.fails('POST', 'group_peek', { code: big.code }, 'limit')).message, 'holds 20 adults'); await sam.fails('POST', 'group_join', { code: big.code, viewer: true, named: true }, 'limit');
  await dana.okay('POST', 'kid_save', { group: big.id, kid: { name: 'Zoe', now: week(), next: week() } });   // someone in it goes on as before
  const over = html => +/<b>([\d,]+)<\/b>\s*(?:<span>)?\s*groups over 20 adults/.exec(html.replace(/<span[^>]*>/g, '<span>'))?.[1];
  const stats = () => fetch(`${site.base}/edit/stats/`, { headers: { Cookie: site.adminCookie() } }).then(x => x.text()); const one = over(await stats()); ok(one >= 1, 'on Site numbers');
  for (const e of extra.slice(0, 3)) await pat.okay('POST', 'invite_remove', { group: big.id, email: e });
  await sam.okay('POST', 'group_join', { code: big.code, viewer: true, named: true }); eq((await read(pat, big.id)).who.size, 20); eq(over(await stats()), one - 1);
  await pat.okay('POST', 'group_delete', { group: big.id });
});

test('who’s in a group: a week shared with one person is as it was: no names, no question, no email to the others, no limit of twenty, and not in the notice', async (ctx) => {
  const { site } = ctx, pat = person(ctx, 'Pat', 'Lee'), dana = person(ctx, 'Dana', 'Reyes', 'dana'), jo = person(ctx, 'Jo', 'Alder', 'jo');
  const untold = () => +site.sql("SELECT COUNT(*) AS n FROM members m JOIN grp g ON g.id = m.group_id WHERE g.solo = 0 AND m.named = 0")[0].n, was = untold();
  const kid = { name: 'Rae', now: week(PROGRAM), next: week() }, s = await pat.okay('POST', 'share_one', { email: dana.email, kid });
  const code = /#([A-Z0-9-]+)/.exec((await ctx.mail.waitFor(dana.email, /shared/)).TextBody)[1]; await pat.okay('POST', 'share_one', { email: jo.email, group: s.id });
  const peek = await dana.okay('POST', 'group_peek', { code }); ok(!('adults' in peek)); await dana.okay('POST', 'group_join', { code, test_clock: at(1, 9) }); ctx.mail.clear(); await jo.okay('POST', 'group_join', { code, test_clock: at(1, 10) });
  for (const c of [pat, dana, jo]) { const d = await read(c, s.id, '&test_clock=' + at(400, 9)); ok(!('who' in d) && !d.shut); eq(d.kids.length, 1); eq((await c.okay('GET', 'group_who', 'g=' + s.id)).who, null); }
  eq(ctx.mail.to(dana.email).length, 0, 'Dana isn’t told about Jo'); await ctx.mail.waitFor(pat.email, /^Jo Alder \(viewing only\) joined Rae’s week$/); eq(untold(), was); ok(!(await dana.okay('GET', 'me')).groups.some(x => x.ask));
  for (let i = 0; i < 2; i++) eq((await pat.okay('POST', 'share_one', { email: someone('g'), group: s.id })).sent, true);
  await pat.okay('POST', 'group_delete', { group: s.id });
});

test('who’s in a group, switched off: members see what they saw, only the creator is told of a join, the invitation and the limits are the old ones, and nothing is asked, sent or closed', async (ctx) => {
  const { site, api, mail } = ctx, off = { test_who: 'off' }, Q = '&test_who=off', pat = person(ctx, 'Pat', 'Lee'), dana = person(ctx, 'Dana', 'Reyes', 'dana'), jo = person(ctx, 'Jo', 'Alder', 'jo');
  const g = await pat.okay('POST', 'group_create', { name: 'As before', ...off }); await pat.okay('POST', 'invite_add', { group: g.id, emails: [dana.email, jo.email, ...Array.from({ length: 22 }, () => someone('o'))].join(' '), ...off });
  const inv = await mail.waitFor(dana.email, /As before/); includes(inv.TextBody, 'a group shows first names and programs only'); excludes(inv.TextBody, 'name of each adult');
  ok(!('adults' in await dana.okay('POST', 'group_peek', { code: g.code, ...off }))); await dana.okay('POST', 'group_join', { code: g.code, viewer: true, named: true, ...off }); mail.clear(); await jo.okay('POST', 'group_join', { code: g.code, viewer: true, ...off });
  await mail.waitFor(pat.email, /^Jo Alder \(viewing only\) joined As before$/); await sleep(150); eq(mail.to(dana.email).length, 0); eq(site.sql("SELECT COUNT(*) AS n FROM throttle WHERE k LIKE 'whowait:" + g.id + "%'")[0].n, 0);
  const d = await read(dana, g.id, Q); deepEq(Object.keys(d).sort(), ['expires', 'id', 'kids', 'name', 'ok', 'role', 'solo', 'status']); deepEq(Object.keys(await read(pat, g.id, Q)).sort(), ['code', 'expires', 'id', 'invites', 'kids', 'members', 'name', 'ok', 'role', 'solo', 'status']);
  eq((await dana.okay('GET', 'group_who', 'g=' + g.id + Q)).who, null); ok(!(await dana.okay('GET', 'me', 'test_who=off')).groups.some(x => 'ask' in x));
  deepEq(await run(api, at(1, 9), off), { notice: 0, told: 0 }); eq(+site.sql(`SELECT SUM(named) AS n FROM members WHERE group_id = '${g.id}'`)[0].n, 0, 'nothing is kept about agreeing either');
  await pat.okay('POST', 'group_delete', { group: g.id });
});

test('who’s in a group: the invitation says everyone in it sees everyone’s name', async (ctx) => {
  const pat = person(ctx, 'Pat', 'Lee'), dana = person(ctx, 'Dana', 'Reyes', 'dana'), g = await pat.okay('POST', 'group_create', { name: 'New ways' });
  await pat.okay('POST', 'invite_add', { group: g.id, emails: dana.email }); const m = await ctx.mail.waitFor(dana.email, /New ways/);
  for (const b of [m.TextBody, m.HtmlBody]) { includes(b, 'if you join, everyone in it sees yours, and you see theirs'); excludes(b, 'first names and programs only'); }
  await pat.okay('POST', 'group_delete', { group: g.id }); void programs;
});
