// Emails out (/edit/sent/, step A2) and "Send it to me" on The site's emails: who opens the page (Emails, so Creative
// and an owner, not Marketing or a stranger); the site's own emails each under the name it has on The site's emails,
// linking there, sent and refused by day, notes to the site's own address apart, and the ones not sent listed; the
// morning job's totals; outreach while the site's sender is on, and the sheet's line while it's off; "Tomorrow
// morning" giving what push_due() gives, with the API's own code; "Send it to me" sending one email to the person who
// asked and nobody else, in the site's layout with the made-up words, uncounted, ten an hour; and the page on a phone.
// Made-up people only; nothing reaches an inbox.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { test, ok, eq, includes, excludes, person, someone } from '../lib/harness.mjs';
import { daysOn, rebuilt } from '../lib/data.mjs';

const form = o => new URLSearchParams(o).toString();
const sid = (site, email, first) => 'pas_s=' + site.seed(email, first).sid;
function pages(site, cookie) {
  const get = async rel => { const r = await fetch(`${site.base}/edit/${rel}`, { headers: cookie ? { Cookie: cookie } : {}, redirect: 'manual' }); return { status: r.status, to: r.headers.get('location') || '', html: await r.text() }; };
  const post = async (rel, fields) => { const r = await fetch(`${site.base}/edit/${rel}`, { method: 'POST', headers: { ...(cookie ? { Cookie: cookie } : {}), 'Content-Type': 'application/x-www-form-urlencoded' }, body: form(fields), redirect: 'manual' }); return { status: r.status, to: r.headers.get('location') || '' }; };
  return { get, post };
}
// An owner puts someone on the team from People, with a preset.
async function add(site, owner, email, name, preset) {
  const tok = /name="csrf" value="([0-9a-f]{64})"/.exec((await owner.get('people/')).html)[1];
  return owner.post('people/', { csrf: tok, do: 'add', email, name, preset });
}
const nyDay = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const dayName = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }).replace(',', '');
const ent = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
const emailsOut = html => [...html.matchAll(/<details class="sent-row" id="sent-([a-z0-9-]+)">/g)].map(m => m[1]);
const block = (html, id) => { const m = new RegExp(`<section id="${id}">[\\s\\S]*?</section>`).exec(html); ok(m, 'the block ' + id); return m[0]; };
const configOf = (site, name) => JSON.parse(new RegExp(`\\$${name} = json_decode\\('(.*?)', true\\);`).exec(site.read('edit/sent/index.php'))[1].replace(/\\'/g, "'").replace(/\\\\/g, '\\'));

test('Emails out opens with Emails: an owner and Creative open it, Marketing goes to the admin home, a stranger to the sign-in; it is in the side menu and on the admin home for Creative', async ({ site }) => {
  const t = Date.now().toString(36);
  const owner = pages(site, site.adminCookie());
  const cre = `sent-cre-${t}@example.test`, mkt = `sent-mkt-${t}@example.test`;
  try {
    eq((await add(site, owner, cre, 'Rae', 'creative')).status, 303);
    eq((await add(site, owner, mkt, 'Sam', 'marketing')).status, 303);
    const o = await owner.get('sent/');
    eq(o.status, 200); includes(o.html, '<h1>Emails out</h1>'); includes(o.html, 'noindex');
    const C = pages(site, sid(site, cre, 'Rae'));
    const c = await C.get('sent/');
    eq(c.status, 200); includes(c.html, 'aria-current="page"><span class="adm-name">Emails out</span>');
    includes((await C.get('home/')).html, 'href="../sent/"');
    const M = pages(site, sid(site, mkt, 'Sam'));
    eq((await M.get('sent/')).to, '../home/', 'Marketing has no Emails');
    excludes((await M.get('home/')).html, 'href="../sent/"');
    eq((await pages(site).get('sent/')).to, '../', 'a stranger signs in first');
    eq((await pages(site, sid(site, someone('sent-parent'), 'Pat')).get('sent/')).to, '../', 'a parent too');
  } finally { site.dropEditors('sent-'); }
});

test('the site’s own emails: each under its name on The site’s emails and linking there, sent and refused by day; notes to the site’s own address apart; the rest listed as not sent; nobody named', async (ctx) => {
  const { site, mail } = ctx;
  // One of each: an invitation sent, one refused, and a note to the site's own address.
  const pat = person(ctx, 'Pat', 'Lee', 'so'), dana = someone('sod');
  eq((await pat.okay('POST', 'coparent_invite', { email: dana })).sent, true);
  await mail.waitFor(dana, /share all plans/);
  eq((await person(ctx, 'Rae', 'Kim', 'so').okay('POST', 'coparent_invite', { email: `so${Date.now().toString(36)}bounced@example.test` })).sent, false);
  const html = (await pages(site, site.adminCookie()).get('sent/')).html;
  const b = block(html, 'site');
  const out = configOf(site, 'EMAILS_OUT');
  const invite = out.find(e => e[1] === 'An invitation to share everything, from a co-parent');
  ok(invite && invite[2] === true, 'the invitation is one of the site’s own emails, on The site’s emails');
  const row = new RegExp(`<details class="sent-row" id="sent-${invite[0]}">[\\s\\S]*?</details>`).exec(b)[0];
  includes(row, `<a href="../emails/#email-${invite[0]}">An invitation to share everything, from a co-parent</a>`);
  ok(/\d+ sent/.test(row), 'how many went'); includes(row, 'refused</b>');
  includes(row, `<th scope="row">${dayName(nyDay())}</th>`, 'today, as a row of its days');
  includes(b, 'id="sent-notice"'); includes(b, 'Notes to the site’s own address');
  // Every email on The site's emails that the site's mailer sends is either a row or in the "not sent" line, and the
  // claims page's and People's are among them.
  const rows = emailsOut(b), quiet = [...b.matchAll(/<a href="\.\.\/emails\/#email-([a-z0-9-]+)">/g)].map(m => m[1]);
  for (const [id, name, shown] of out) if (shown) ok(rows.includes(id) || quiet.includes(id), 'listed: ' + name);
  for (const name of ['Your claim is approved (sent from the claims page)', 'You’re on the team (to someone an owner adds on People)', 'Sign-in link and code']) ok(out.some(e => e[1] === name), 'one of the site’s own: ' + name);
  ok(!out.some(e => /^(Mailbox|Outreach:)/.test(e[1])), 'the mailbox script’s emails aren’t the site’s mailer’s');
  // Every link it makes lands on a section of The site's emails.
  const emailsPage = (await pages(site, site.adminCookie()).get('emails/')).html;
  for (const id of new Set([...quiet, ...rows.filter(id => out.some(e => e[0] === id && e[2]))])) includes(emailsPage, `id="email-${id}"`, id);
  // Nobody named, and no email's words.
  excludes(html, dana); excludes(html, 'bounced@'); excludes(html, 'wants to share all plans');
});

test('the morning and Sunday emails show the morning job’s totals; outreach shows the script’s counts while the site’s sender is on, and the sheet’s line while it’s off; notifications by morning', async ({ api, site }) => {
  const today = nyDay();
  await api().okay('POST', 'push_run', { today, any: true, emails: { people: 37, dates: 4 } });
  const html = (await pages(site, site.adminCookie()).get('sent/')).html;
  const m = block(html, 'morning');
  ok(new RegExp(`<th scope="row">${dayName(today)}</th><td>37</td><td>4</td>`).test(m), 'today’s totals: ' + m.slice(0, 600));
  // The tests' copy has outreach on; the live settings (off) build the sheet's line in place of the counts.
  includes(site.read('edit/sent/index.php'), '$OUTREACH_ON = true;');
  includes(site.read('edit/sent/index.php'), 'Outreach is sent from the mail-merge sheet, not from the site: the sheet’s “Sent on” and “Replied” columns are its record.');
  const KEY = crypto.randomBytes(24).toString('hex'), keyFile = path.join(site.dir, 'phillyafterschool-mailin.key');
  const had = fs.existsSync(keyFile) ? fs.readFileSync(keyFile) : null;
  fs.writeFileSync(keyFile, KEY + '\n');
  try {
    const t = Math.floor(Date.now() / 1000), n = crypto.randomBytes(12).toString('hex');
    const body = JSON.stringify({ beat: { version: 'test', alias: true, errors: [], outreach: { on: true, paused: true, cap: 40, today: 6, days: { [today]: { sent: 6, bounced: 1, optout: 0, replied: 2 } } } } });
    const s = crypto.createHmac('sha256', KEY).update(`${t}.${n}.mail_out.${body}`, 'utf8').digest('hex');
    ok((await (await fetch(`${site.base}/groups/api.php?action=mail_out`, { method: 'POST', headers: { 'X-PAS': '1', 'Content-Type': 'application/json', 'X-PAS-Sign': `t=${t},n=${n},s=${s}` }, body })).json()).ok);
    const o = block((await pages(site, site.adminCookie()).get('sent/')).html, 'outreach');
    includes(o, '6 sent today against a cap of 40 a day.'); includes(o, 'Paused');
    includes(o, `<th scope="row">${dayName(today)}</th><td>6</td><td>1</td><td><span class="nil">0</span></td><td>2</td>`);
  } finally { if (had) fs.writeFileSync(keyFile, had); else fs.rmSync(keyFile, { force: true }); site.unmeta('mail_info'); }
  const p = block(html, 'notifications');
  ok(p.includes('None delivered in the last 60 days.') || p.includes('<th scope="col">Delivered</th>'), 'the notifications block');
});

test('Tomorrow morning: a school’s or a listing’s dates due that morning, worded as the notification is, by the API’s own push_due(); nothing due says so; nothing about anyone', async ({ site }) => {
  // The feed with a sign-up date of this test's own on a listing, in the place of the site's while this runs.
  const FEED = 'data/alerts.json', was = site.read(FEED);
  const own = rebuilt(site, [FEED], ({ programs }) => { programs.find(p => Object.keys(p.schools || {}).length && !p.scope).register.dates = [{ date: daysOn(20), label: 'Winter sign-ups open', kind: 'open' }]; })[FEED];
  fs.writeFileSync(path.join(site.pub, FEED), own);
  try { await tomorrow(site, JSON.parse(own)); } finally { fs.writeFileSync(path.join(site.pub, FEED), was); }
});
async function tomorrow(site, feed) {
  // The same rules as push_due() for one follow, worked out here to compare.
  const stage = a => (a.kind === 'soon' ? 1 : a.kind === 'today' ? 2 : 0), base = a => a.id.replace(/-(eve|day)$/, '');
  const dueFor = (match, day) => {
    const wanted = feed.alerts.filter(a => (a.expires || a.date) >= day && match(a));
    const got = new Set(wanted.map(a => a.id));
    const due = wanted.filter(a => a.sendOn === day && !(a.within && got.has(a.within)));
    return due.filter(a => !due.some(b => b.id !== a.id && base(b) === base(a) && stage(b) < stage(a)));
  };
  const reg = feed.alerts.find(a => a.kind === 'register' && (a.programs || []).length);
  ok(reg, 'a sign-up date in the feed');
  const pid = reg.programs[0], day = reg.sendOn;
  const want = dueFor(a => (a.programs || []).includes(pid), day);
  const owner = pages(site, site.adminCookie());
  let t = block((await owner.get(`sent/?for=p:${encodeURIComponent(pid)}&day=${day}`)).html, 'tomorrow');
  includes(t, `<option value="p:${pid}" selected>`);
  includes(t, want.length === 1 ? 'is due one date tomorrow morning' : `is due ${want.length} dates tomorrow morning`);
  includes(t, ent((reg.say || reg.title).slice(0, 40)), 'worded as the notification words it');
  includes(t, 'On a phone that takes notifications, it is one notification');
  // A school: its programs' dates and the District's days off, by the same rules.
  const off = feed.alerts.find(a => a.kind === 'dayoff' && (a.schools || []).includes('*'));
  const sid = feed.schools[0].id;
  const wantS = dueFor(a => { const s = a.schools || []; return (s.includes('*') && !(a.notSchools || []).includes(sid)) || s.includes(sid); }, off.sendOn);
  // On the first Sunday of a month the page has what's new at the school too (step P9d), which is worked out on the site
  // from what other tests have claimed there.
  const fresh = (await (await fetch(`${site.base}/groups/api.php?action=new_at&day=${off.sendOn}`, { headers: { 'X-PAS': '1' } })).json()).new.filter(a => a.newAt === sid && a.sendOn === off.sendOn).length, nS = wantS.length + fresh;
  t = block((await owner.get(`sent/?for=s:${sid}&day=${off.sendOn}`)).html, 'tomorrow');
  includes(t, nS === 1 ? 'is due one date tomorrow morning' : `is due ${nS} dates tomorrow morning`);
  // Nothing due that morning, and a key that isn't a school or a listing shows nothing.
  t = block((await owner.get(`sent/?for=p:${encodeURIComponent(pid)}&day=2031-01-01`)).html, 'tomorrow');
  includes(t, 'Nothing is due tomorrow morning for a family that follows');
  t = block((await owner.get('sent/?for=p:no-such-thing')).html, 'tomorrow');
  excludes(t, 'class="panel sent-due"');
  // The page runs the API's own functions, as the API has them.
  const fn = (src, name) => { const i = src.indexOf(`function ${name}(`); ok(i >= 0, name); return src.slice(i, src.indexOf('\n}\n', i)); };
  const page = site.read('edit/sent/index.php'), api = site.read('groups/api.php');
  for (const name of ['push_feed', 'push_due', 'push_note', 'push_ahead']) eq(fn(page, name), fn(api, name), name + ' is the API’s');
}

test('“Send it to me”: one email to the person who asked and nobody else, in the site’s layout with the page’s made-up words and “Test” in front, uncounted; ten an hour; a stale form, an unknown email and Marketing refused', async ({ site, mail }) => {
  const t = Date.now().toString(36);
  const owner = pages(site, site.adminCookie());
  const cre = `send-cre-${t}@example.test`, mkt = `send-mkt-${t}@example.test`;
  fs.rmSync(path.join(site.dir, 'phillyafterschool-email-tests.json'), { force: true });
  try {
    await add(site, owner, cre, 'Rae', 'creative'); await add(site, owner, mkt, 'Sam', 'marketing');
    const C = pages(site, sid(site, cre, 'Rae'));
    const html = (await C.get('emails/')).html;
    const id = /<section class="panel email-sample" id="email-([a-z0-9-]+)"><h2>Sign-in link and code<\/h2>/.exec(html)[1];
    const tok = /<input type="hidden" name="t" value="([0-9a-f]{64})">/.exec(html)[1];
    includes(html, `<input type="hidden" name="send" value="${id}"><button type="submit" class="btn">Send it to me</button>`);
    const counted = () => site.sql(`SELECT COALESCE(SUM(n), 0) AS n FROM tally WHERE k = 'sent:${id}'`)[0].n;
    const before = counted(), seen = mail.messages.length;
    let r = await C.post('emails/', { t: tok, send: id });
    eq(r.status, 303); eq(r.to, `./?said=sent&e=${id}#email-${id}`);
    const m = await mail.waitFor(cre, /^Test: Sign-in link and code$/);
    includes(m.TextBody, '123 456', 'the page’s made-up code'); excludes(m.TextBody, '{code}');
    includes(m.HtmlBody, 'background:#96C9FF'); includes(m.HtmlBody, '<h1 style="margin:0 0 12px;font-size:22px;line-height:1.25">Sign-in link and code</h1>');
    eq(mail.messages.slice(seen).filter(x => /^Test: /.test(x.Subject)).map(x => x.To).join(','), cre, 'to the person who asked, and nobody else');
    eq(counted(), before, 'not counted on Emails out');
    includes((await C.get(`emails/?said=sent&e=${id}`)).html, 'Sent to your own address.');
    // Ten an hour for each person: nine more, then the eleventh is refused.
    for (let i = 0; i < 9; i++) eq((await C.post('emails/', { t: tok, send: id })).to, `./?said=sent&e=${id}#email-${id}`);
    eq((await C.post('emails/', { t: tok, send: id })).to, `./?said=busy&e=${id}#email-${id}`);
    includes((await C.get(`emails/?said=busy&e=${id}`)).html, 'That’s ten tests in an hour');
    // A stale form, and an email that isn't on the page.
    eq((await C.post('emails/', { t: 'f'.repeat(64), send: id })).to, `./?said=stale&e=${id}#email-${id}`);
    eq((await C.post('emails/', { t: tok, send: 'no-such-email-0000' })).to, './?said=gone');
    // Marketing can't open The site's emails, so it can't send from it either.
    const M = pages(site, sid(site, mkt, 'Sam'));
    const n = mail.messages.length;
    eq((await M.post('emails/', { t: tok, send: id })).to, '../home/');
    eq(mail.messages.slice(n).filter(x => /^Test: /.test(x.Subject)).length, 0);
    // Every email on the page has the button, and the button is the page's own form.
    eq((html.match(/class="panel email-sample"/g) || []).length, (html.match(/>Send it to me<\/button>/g) || []).length);
  } finally { site.dropEditors('send-'); fs.rmSync(path.join(site.dir, 'phillyafterschool-email-tests.json'), { force: true }); }
});

test('Emails out on a phone: nothing wider than the screen, an email’s days open with a tap, and nothing asked of another site', async (ctx) => {
  const { site } = ctx;
  const b = await ctx.browser();
  const t = await b.context(site, { sid: site.adminCookie().replace(/^pas_s=/, ''), mobile: true });
  const page = await t.open('/edit/sent/');
  ok(await page.locator('h1', { hasText: 'Emails out' }).isVisible());
  eq(await page.evaluate(() => [...document.querySelectorAll('.adm-main *')].filter(e => e.getBoundingClientRect().right > window.innerWidth + 1 && getComputedStyle(e).overflowX !== 'auto' && !e.closest('.stat-scroll')).map(e => e.tagName + '.' + e.className).slice(0, 5).join(' ')), '', 'nothing wider than the phone');
  const row = page.locator('details.sent-row').first();
  if (await row.count()) {
    await row.locator('summary .sent-sum').click();
    ok(await row.locator('table').isVisible(), 'its days open with a tap');
  }
  await page.selectOption('#sent-for', { index: 1 });
  await Promise.all([page.waitForNavigation(), page.click('.sent-pick button')]);
  ok(await page.locator('#tomorrow .sent-due').isVisible(), 'tomorrow morning for the first school');
  eq(t.outside.length, 0, 'nothing asked of another site: ' + t.outside.join(' '));
  eq(t.errors.length, 0, t.errors.join('\n'));
  await t.close();
});
