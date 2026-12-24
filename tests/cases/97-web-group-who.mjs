// Who is in a group (step C10) in a browser, on a phone and a computer: the box on the group's page above the children,
// the question for someone who joined before and what each answer does, the group closed to someone who never answered,
// the join form saying how many adults there are and that everyone will see the name, the same box where a week is about
// to go into a group (the join page and the account page), and a full group's creator seeing why; with the switch off, the
// words and the pages as they were. None of these pages asks another site for anything. Made-up people only.
import fs from 'node:fs';
import { test, ok, eq, deepEq, includes, excludes, matches, person, someone } from '../lib/harness.mjs';
import { pickupPair } from '../lib/data.mjs';

const SHOTS = process.env.PAS_SHOTS || '';
const shot = async (page, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }); } };
const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], { program: PROGRAM, entry: ENTRY } = pickupPair();
const week = e => ({ ...Object.fromEntries(DAYS.map(d => [d, []])), ...(e ? { mon: [e] } : {}) });
const flat = s => s.replace(/\s+/g, ' ').trim();
const fits = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const OFF = { test_who: 'off' };
async function group(owner, name, people, old = []) {
  const g = await owner.okay('POST', 'group_create', { name });
  for (const [who, kid] of people) {
    const o = old.includes(who) ? OFF : { named: true };
    await owner.okay('POST', 'invite_add', { group: g.id, emails: who.email });
    await who.okay('POST', 'group_join', { code: g.code, ...o, ...(kid ? { kid: { name: kid, now: week(PROGRAM.id), next: week() } } : { viewer: true }) });
  }
  return g;
}
// Nothing asked of another site. The join page puts an account's own name on the email list, once, as it always has
// ("list"): that is let by, and must say nothing about a group or a child.
const quiet = (t, list = false) => { const out = t.outside.filter(r => !(list && /^https:\/\/a\.klaviyo\.com\/client\/subscriptions/.test(r.url) && !/Carpool|Late|Rae|Zoe/.test(r.body))); eq(out.length, 0, 'asked another site: ' + out.join(' ')); eq(t.errors.length, 0, t.errors.join(' | ')); };

for (const mobile of [true, false]) test(`who’s in a group in a browser, on a ${mobile ? 'phone' : 'computer'}: the box above the children, the question with “Show my name” and “Leave this group”`, async (ctx) => {
  const { site } = ctx, pat = person(ctx, 'Pat', 'Lee'), dana = person(ctx, 'Dana', 'Reyes', 'dana'), jo = person(ctx, 'Jo', 'Alder', 'jo'), kim = person(ctx, 'Kim', 'Vale', 'kim');
  const g = await group(pat, 'Tuesday crew', [[dana, 'Rae'], [jo, 'Max'], [kim]], [dana, jo]); await pat.okay('POST', 'invite_add', { group: g.id, emails: [someone('i'), someone('i'), someone('i')].join(' ') });
  const b = await ctx.browser(), t = await b.context(site, { sid: dana.cookie, mobile });
  try {
    const page = await t.open('/groups/?g=' + g.id), box = page.locator('.g-who'), ask = page.locator('.g-ask');
    await box.waitFor(); eq(await box.count(), 1);
    includes(flat(await box.innerText()), '4 adults can see this group. 2 are named below, and 2 haven’t answered yet.');
    deepEq((await box.locator('.g-who-list li').allInnerTexts()).map(flat), ['Pat Lee made this group', 'Kim Vale viewing only']); includes(flat(await box.innerText()), 'And 3 people are invited who haven’t joined.');
    excludes(await page.locator('#group').innerText(), '@', 'no address'); excludes(await box.innerText(), 'Rae');
    ok(await page.evaluate(() => { const at = s => document.querySelector(s).getBoundingClientRect().top; return at('.g-ask') < at('.g-who') && at('.g-who') < at('.g-week'); }), 'the question, who can see it, then the children');
    includes(flat(await ask.innerText()), 'Show your name to the other 3 adults in “Tuesday crew”?'); ok(await fits(page)); await shot(page, `group-ask-${mobile ? 'phone' : 'computer'}`);
    // Show my name
    await ask.getByRole('button', { name: 'Show my name' }).click(); await page.waitForFunction(() => !document.querySelector('.g-ask') && document.querySelector('.g-who'));
    includes(flat(await box.innerText()), '3 are named below, and 1 hasn’t answered yet.'); includes(await box.innerText(), 'Dana Reyes'); eq(await page.locator('.g-week').count(), 1);
    await page.reload(); await box.waitFor(); eq(await ask.count(), 0, 'asked once'); quiet(t);
  } finally { await t.close(); }
  // Leave this group, on another device
  const u = await b.context(site, { sid: jo.cookie, mobile });
  try {
    const page = await u.open('/groups/?g=' + g.id), no = page.locator('.g-ask').getByRole('button', { name: 'Leave this group' });
    await no.click(); await page.getByRole('button', { name: 'Tap again to leave and remove your weeks' }).click(); await page.waitForURL(/\/account\//);
    eq((await jo.get('group', 'g=' + g.id)).status, 403); deepEq((await dana.okay('GET', 'group', 'g=' + g.id)).kids.map(k => k.name), ['Rae']); eq(u.errors.length, 0, u.errors.join(' | '));
  } finally { await u.close(); }
  await pat.okay('POST', 'group_delete', { group: g.id });
});

test('who’s in a group in a browser: closed to someone who never answered, with the question alone; “Show my name” opens it', async (ctx) => {
  const { site } = ctx, pat = person(ctx, 'Pat', 'Lee'), dana = person(ctx, 'Dana', 'Reyes', 'dana'), g = await group(pat, 'Late', [[dana, 'Rae']], [dana]);
  for (const k of ['who_notice_at', 'who_notice_upto', 'who_notice_done', 'who_notice_shut']) site.unmeta(k);
  const page0 = await (await fetch(`${site.base}/edit/needs/`, { headers: { Cookie: site.adminCookie() } })).text(), csrf = /name="csrf" value="([0-9a-f]{64})"/.exec(page0)[1];
  await fetch(`${site.base}/edit/needs/`, { method: 'POST', redirect: 'manual', headers: { Cookie: site.adminCookie(), 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf, do: 'groups_notice', sure: '1' }).toString() });
  await ctx.api().okay('POST', 'push_run', { who_go: true });
  const late = Math.floor(Date.now() / 1000) + 31 * 86400, b = await ctx.browser(), t = await b.context(site, { sid: dana.cookie, mobile: true });
  try {
    const soon = await t.open('/groups/?g=' + g.id); await soon.locator('.g-ask').waitFor(); matches(flat(await soon.locator('.g-ask').innerText()), /If you haven’t answered by [A-Z][a-z]+ \d+, \d{4}, the group closes to you until you do\./); eq(await soon.locator('.g-week').count(), 1);
    await t.ctx.setExtraHTTPHeaders({ 'X-PAS-Test-Clock': String(late) });
    const page = await t.open('/groups/?g=' + g.id), ask = page.locator('.g-ask'); await ask.waitFor();
    matches(await ask.innerText(), /One question before you go in/i);   // (the style sheet sets headings in capitals)
    eq(await page.locator('.g-week').count(), 0); eq(await page.locator('.g-who').count(), 0); excludes(await page.locator('#group').innerText(), 'Rae'); ok(await fits(page)); quiet(t); await shot(page, 'group-shut-phone');
    // the account says so, and a week can't be added there meanwhile
    await page.goto(`${site.base}/join/?g=${g.id}`); await ask.waitFor(); eq(await page.locator('.g-opts').count(), 0, 'nor on the way to add a week');
    await page.goto(`${site.base}/groups/?g=${g.id}`); await ask.getByRole('button', { name: 'Show my name' }).click(); await page.locator('.g-week').waitFor(); includes(await page.locator('.g-who').innerText(), 'Dana Reyes'); quiet(t, true);
  } finally { await t.close(); for (const k of ['who_notice_at', 'who_notice_upto', 'who_notice_done', 'who_notice_shut']) site.unmeta(k); await pat.okay('POST', 'group_delete', { group: g.id }); }
});

test('who’s in a group in a browser: joining says how many adults there are and that everyone will see the name; a member adding a week, on the join page or the account page, sees who will see it first', async (ctx) => {
  const { site } = ctx, pat = person(ctx, 'Pat', 'Lee'), dana = person(ctx, 'Dana', 'Reyes', 'dana'), sam = ctx.api().as(someone('sam')), g = await group(pat, 'Carpool', [[dana, 'Rae']]);
  await pat.okay('POST', 'invite_add', { group: g.id, emails: sam.email });
  const b = await ctx.browser(), t = await b.context(site, { sid: sam.cookie, mobile: true });
  try {
    const page = await t.open('/join/#' + g.code); await page.getByRole('heading', { name: 'Your name' }).waitFor();   // an account with no name yet
    includes(flat(await page.locator('#join').innerText()), 'Everyone in a group sees the name of each adult in it, so they’ll see yours when you join, and you’ll see theirs.'); excludes(await page.locator('#join').innerText(), 'Other members don’t see it');
    await page.fill('#jn-first', 'Sam'); await page.fill('#jn-last', 'Ortiz'); await page.getByRole('button', { name: 'Next' }).click();
    await page.getByRole('heading', { name: 'Joining “Carpool”' }).waitFor(); const text = flat(await page.locator('#join').innerText());
    includes(text, '2 adults can see this group.'); includes(text, 'everyone in it sees your name, Sam Ortiz, and you see theirs'); excludes(text, 'Pat Lee', 'the names come after'); excludes(text, 'Dana'); ok(await fits(page)); await shot(page, 'join-phone');
    await page.getByText('Nobody. I only want to see the group').click(); await page.getByRole('button', { name: 'Join the group' }).click(); await page.getByRole('link', { name: 'Open the group' }).click();
    await page.locator('.g-who').waitFor(); eq(await page.locator('.g-ask').count(), 0, 'the form was their yes'); includes(flat(await page.locator('.g-who').innerText()), 'Sam Ortiz viewing only'); quiet(t, true);
  } finally { await t.close(); }
  // Dana adds another child's week: who will see it, on the join page and beside "Add it to" on the account page
  await dana.okay('POST', 'week_save', { week: { name: 'Zoe', now: week(ENTRY), next: week() } });
  const u = await b.context(site, { sid: dana.cookie });
  try {
    const page = await u.open('/join/?g=' + g.id); await page.locator('.g-who').waitFor(); includes(flat(await page.locator('.g-who').innerText()), '3 adults can see this group.'); includes(await page.locator('.g-who').innerText(), 'Pat Lee');
    ok(await page.evaluate(() => document.querySelector('.g-who').getBoundingClientRect().top < document.querySelector('.g-opts').getBoundingClientRect().top), 'before anything is picked'); await shot(page, 'join-add-computer');
    await page.goto(`${site.base}/account/#plans`); const way = page.locator('.g-who-at .g-who'); await way.waitFor({ state: 'attached' }); includes(flat(await way.evaluate(e => e.textContent)), '3 adults can see this group.'); eq(await page.locator('#group-pick').count(), 1);
    ok(await page.evaluate(() => /so does everyone in a group you’re in\./.test(document.body.textContent) && !/a group’s creator sees it when you join/.test(document.body.textContent)), 'the hint by the name'); eq(u.errors.length, 0, u.errors.join(' | '));
  } finally { await u.close(); await pat.okay('POST', 'group_delete', { group: g.id }); }
});

test('who’s in a group in a browser: a group over twenty tells its creator why, and offers no invitation form until there is room', async (ctx) => {
  const { site } = ctx, pat = person(ctx, 'Pat', 'Lee'), g = await pat.okay('POST', 'group_create', { name: 'Big one' }), inv = Array.from({ length: 21 }, () => someone('i'));
  await pat.okay('POST', 'invite_add', { group: g.id, emails: inv.join(' '), ...OFF });
  const b = await ctx.browser(), t = await b.context(site, { sid: pat.cookie, mobile: true });
  try {
    const page = await t.open('/groups/?g=' + g.id), full = page.locator('.g-full'); await full.waitFor(); eq(await page.locator('.g-invite').count(), 0);
    includes(flat(await page.locator('.g-who').innerText()), 'Only you can see this group right now.');
    includes(flat(await full.innerText()), 'This group has 22 adults, counting 21 invited who haven’t joined. A group now holds 20. Everyone already in it stays, but nobody new can be invited'); await shot(page, 'group-over-phone');
    for (const e of inv.slice(0, 2)) await pat.okay('POST', 'invite_remove', { group: g.id, email: e }); await page.reload(); await full.waitFor(); includes(flat(await full.innerText()), 'This group is full: it holds 20 adults, counting 19 invited who haven’t joined.');
    await pat.okay('POST', 'invite_remove', { group: g.id, email: inv[2] }); await page.reload(); await page.locator('.g-invite').waitFor(); eq(await full.count(), 0); includes(await page.locator('.g-invite').innerText(), 'A group holds 20 adults, counting the ones you’ve invited.'); quiet(t);
  } finally { await t.close(); await pat.okay('POST', 'group_delete', { group: g.id }); }
});

test('who’s in a group in a browser, switched off: the group’s page, the join form and the hint by the name as they were', async (ctx) => {
  const { site } = ctx, pat = person(ctx, 'Pat', 'Lee'), dana = person(ctx, 'Dana', 'Reyes', 'dana'), sam = ctx.api().as(someone('sam')), g = await group(pat, 'As it was', [[dana, 'Rae']], [dana]); await pat.okay('POST', 'invite_add', { group: g.id, emails: sam.email });
  const b = await ctx.browser();
  // the pages as a build with the switch off sends them (96 checks that the mark is all that differs), and the API with it off
  const off = async who => { const t = await b.context(site, { sid: who.cookie, mobile: true }); await t.ctx.setExtraHTTPHeaders({ 'X-PAS-Test-Who': 'off' }); await t.ctx.route(/\/(groups|join|account)\/(\?|#|$)/, async r => { const x = await r.fetch(); await r.fulfill({ response: x, body: (await x.text()).replace(/ data-group-who="1"/g, '') }); }); return t; };
  const t = await off(dana), u = await off(sam);
  try {
    const page = await t.open('/groups/?g=' + g.id); await page.locator('.g-week').waitFor(); eq(await page.locator('.g-who, .g-ask').count(), 0);
    await page.goto(`${site.base}/account/#you`); await page.waitForFunction(() => /a group’s creator sees it when you join\./.test(document.body.textContent)); eq(t.errors.length, 0, t.errors.join(' | '));
    const join = await u.open('/join/#' + g.code); await join.getByRole('heading', { name: 'Your name' }).waitFor(); includes(flat(await join.locator('#join').innerText()), 'Other members don’t see it.');
    await join.fill('#jn-first', 'Sam'); await join.fill('#jn-last', 'Ortiz'); await join.getByRole('button', { name: 'Next' }).click(); await join.getByRole('heading', { name: 'Joining “As it was”' }).waitFor(); eq(await join.locator('.g-who-at').count(), 0); excludes(await join.locator('#join').innerText(), 'can see this group'); eq(u.errors.length, 0, u.errors.join(' | '));
  } finally { await t.close(); await u.close(); await pat.okay('POST', 'group_delete', { group: g.id }); }
});
