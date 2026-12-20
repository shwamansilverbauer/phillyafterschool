// Emails out (step A2 of the master plan), the counting side: each email the site's own mailer sends is counted for
// the day under its email's id ("sent:<id>", or "failed:<id>" when the mail service refuses it), a note to the site's
// own address under "notice" with its X-PAS-Kind header as before, and nothing about who; the build gives every email
// its id and stops on a send_mail() that doesn't pass one; the morning job's totals kept by push_run (the last one
// standing for the day, nothing on a dry run or a malformed one); the mailbox script's outreach days kept for 60 days;
// and the morning job's own count (scripts/send-alerts.mjs, dayTotals). Made-up people only; nothing leaves the machine.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { test, ok, eq, deepEq, includes, excludes, person, someone, ROOT, TODAY } from '../lib/harness.mjs';
import { uncoveredSchool } from '../lib/data.mjs';
import { dayTotals } from '../../scripts/send-alerts.mjs';
import { SITE_ADDRESS } from '../lib/gas.mjs';

// The id the build gives an email's name (emailId() in build.mjs).
const emailId = name => {
  const words = String(name).replace(/\s*\(.*$/, '').toLowerCase().normalize('NFKD').replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const cut = words.length > 32 ? words.slice(0, 33).replace(/-[^-]*$/, '') : words;
  return (cut || 'email') + '-' + crypto.createHash('sha1').update(String(name)).digest('hex').slice(0, 4);
};
const nyDay = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const count = (site, k) => { const r = site.sql(`SELECT n FROM tally WHERE k = '${k}' AND day = '${nyDay()}'`); return r.length ? r[0].n : 0; };
const kind = m => ((m.Headers || []).find(h => h.Name === 'X-PAS-Kind') || {}).Value || '';
// Each call to send_mail() in a PHP source, with its arguments as text (strings and brackets stepped over).
function sendCalls(src) {
  const out = [];
  for (const m of src.matchAll(/(?<![\w$>:])send_mail\s*\(/g)) {
    if (/function\s+$/.test(src.slice(Math.max(0, m.index - 12), m.index))) continue;
    if (/\/\/|^\s*\*/.test(src.slice(src.lastIndexOf('\n', m.index) + 1, m.index))) continue;   // named in a comment
    const args = []; let depth = 0, cur = '';
    for (let i = m.index + m[0].length; i < src.length; i++) {
      const c = src[i];
      if (c === "'" || c === '"') { let j = i + 1; while (j < src.length && src[j] !== c) j += src[j] === '\\' ? 2 : 1; cur += src.slice(i, j + 1); i = j; continue; }
      if ('([{'.includes(c)) depth++;
      if (')]}'.includes(c)) { if (!depth) break; depth--; }
      if (c === ',' && !depth) { args.push(cur.trim()); cur = ''; continue; }
      cur += c;
    }
    if (cur.trim()) args.push(cur.trim());
    out.push({ line: src.slice(0, m.index).split('\n').length, args });
  }
  return out;
}
const INVITE = 'An invitation to share everything, from a co-parent';

test('each email the site sends is counted for the day under its own name, sent or refused, and a note to the site’s own address as a notice with its X-PAS-Kind as before; nothing about who', async (ctx) => {
  const { site, mail } = ctx;
  const id = emailId(INVITE);
  // The built API passes each email's id to send_mail(), and the emails page and Emails out know the same ids.
  const api = site.read('groups/api.php');
  includes(api, `'${id}'`); excludes(api, '__EMAIL_ID__');
  includes(site.read('edit/emails/index.php'), `id="email-${id}"`);
  includes(site.read('edit/sent/index.php'), `"${id}","${INVITE}",true`);
  // Sent: one more under its id, today.
  const before = count(site, 'sent:' + id);
  const pat = person(ctx, 'Pat', 'Lee', 'eo'), dana = someone('eod');
  eq((await pat.okay('POST', 'coparent_invite', { email: dana })).sent, true);
  ok(await mail.waitFor(dana, /share all plans/), 'the invitation went');
  eq(count(site, 'sent:' + id), before + 1, 'counted once, under its own id');
  // Refused: the mail service won't send to the address (the stand-in refuses one with "bounced@" in it).
  const failedBefore = count(site, 'failed:' + id);
  const rae = person(ctx, 'Rae', 'Kim', 'eo');
  eq((await rae.okay('POST', 'coparent_invite', { email: `eo${Date.now().toString(36)}bounced@example.test` })).sent, false);
  eq(count(site, 'failed:' + id), failedBefore + 1, 'counted as refused');
  // A note to the site's own address: counted as a notice, and still filed by its X-PAS-Kind.
  const notices = count(site, 'sent:notice');
  const zoe = person(ctx, 'Zoe', 'Park', 'eo');
  eq((await zoe.okay('POST', 'school_ask', { s: uncoveredSchool() })).new, true);
  const note = await mail.waitFor(SITE_ADDRESS, /School request:/);
  eq(kind(note), 'school-ask', 'X-PAS-Kind unchanged');
  eq(count(site, 'sent:notice'), notices + 1);
  // The counts are words and numbers: no address, no subject.
  for (const r of site.sql(`SELECT k FROM tally WHERE k LIKE 'sent:%' OR k LIKE 'failed:%'`)) { ok(/^(sent|failed):[a-z0-9-]{1,48}$/.test(r.k), r.k); excludes(r.k, '@'); }
});

test('the build gives every email an id from its name, and stops on a send_mail() that doesn’t say which email it sends', async () => {
  // Every send_mail() in the source passes the id: the placeholder after its mark, a helper's $eid, or "notice".
  const src = fs.readFileSync(path.join(ROOT, 'src/server/groups-api.php'), 'utf8');
  const calls = sendCalls(src);
  ok(calls.length >= 20, 'the sends are all there: ' + calls.length);
  for (const c of calls) ok(c.args.length === 7 && /^(__EMAIL_ID__|\$eid|'notice')$/.test(c.args[6]), `line ${c.line} names its email: ${c.args[6] || '(nothing)'}`);
  // One email's sentences under two marks of the same name are one email with one id.
  eq(emailId('Your listing this month (to the people who run a listing)'), emailId('Your listing this month (to the people who run a listing)'));
  ok(/^sign-in-link-and-code-[0-9a-f]{4}$/.test(emailId('Sign-in link and code')), emailId('Sign-in link and code'));
  // A copy of the repository with one send's id taken out doesn't build, and says where.
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-sent-'));
  try {
    for (const f of ['build.mjs', 'site.config.json', 'data', 'src', 'email', 'scripts']) fs.cpSync(path.join(ROOT, f), path.join(work, f), { recursive: true });
    const file = path.join(work, 'src/server/groups-api.php');
    const s = fs.readFileSync(file, 'utf8');
    const line = "  return send_mail($to, t(__T(\"{name} invited you to “{group}” on {site}\"), $v), $text, $html, '', '', __EMAIL_ID__);";
    includes(s, line);
    fs.writeFileSync(file, s.replace(line, "  return send_mail($to, t(__T(\"{name} invited you to “{group}” on {site}\"), $v), $text, $html);"));
    const r = spawnSync('node', ['build.mjs'], { cwd: work, encoding: 'utf8', env: { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1' }, maxBuffer: 64e6 });
    ok(r.status !== 0, 'the build stopped');
    includes(r.stderr + r.stdout, 'doesn’t say which email it sends');
    includes(r.stderr + r.stdout, `on line ${s.split('\n').indexOf(line) + 1} `, 'it names the line');
  } finally { fs.rmSync(work, { recursive: true, force: true }); }
});

test('the morning job’s totals: kept by push_run for the day, the last answer standing; nothing on a dry run or from a malformed one', async ({ api, site }) => {
  const day = '2026-11-03';   // a test day of its own, so other tests' runs don't meet it
  const rows = () => Object.fromEntries(site.sql(`SELECT k, n FROM tally WHERE day = '${day}' AND k LIKE 'alerts_%' ORDER BY k`).map(r => [r.k, r.n]));
  site.unmeta('push_ran');
  await api().okay('POST', 'push_run', { today: day, any: true, emails: { people: 12, dates: 3 } });
  deepEq(rows(), { alerts_dates: 3, alerts_people: 12 });
  site.unmeta('push_ran');
  await api().okay('POST', 'push_run', { today: day, any: true, emails: { people: 14, dates: 3 } });
  deepEq(rows(), { alerts_dates: 3, alerts_people: 14 }, 'a later run of the morning replaces the count');
  await api().okay('POST', 'push_run', { today: day, any: true, dry: true, emails: { people: 99, dates: 9 } });
  for (const bad of [{ people: '20', dates: 3 }, { people: 20 }, ['x'], 'twenty']) { site.unmeta('push_ran'); await api().okay('POST', 'push_run', { today: day, any: true, emails: bad }); }
  deepEq(rows(), { alerts_dates: 3, alerts_people: 14 }, 'a dry run and a malformed one change nothing');
  // Outside the morning (no "any"), nothing is kept either.
  site.unmeta('push_ran');
  const r = await api().okay('POST', 'push_run', { today: day, emails: { people: 50, dates: 5 } });
  if (r.ran === false && r.why === 'outside the morning') deepEq(rows(), { alerts_dates: 3, alerts_people: 14 });
});

test('the morning job counts the day’s emails: today’s own and a welcome on its day, never the made-up mornings Klaviyo already sent; dates counted once', async () => {
  const today = '2026-11-10';
  const feed = { alerts: [
    { id: 'a1', date: '2026-11-20', sendOn: today, kind: 'register', schools: ['nebinger'], programs: [], camps: [] },
    { id: 'a2', date: '2026-11-25', sendOn: today, kind: 'dayoff', schools: ['*'], programs: [], camps: [] },
    { id: 'a3', date: '2026-11-21', sendOn: '2026-11-09', kind: 'register', schools: ['nebinger'], programs: [], camps: [] },   // yesterday's, made up today
    { id: 'a4', date: '2026-12-01', sendOn: '2026-11-01', kind: 'register', schools: [], programs: ['p1'], camps: [] },
  ] };
  const person = o => ({ school: '', schools: [], programs: [], camps: [], waiting: [], weeks: [], joined: '2026-10-01', ...o });
  const people = [
    person({ school: 'nebinger' }),                          // a1, a2 today (and a3, yesterday's)
    person({ school: 'meredith' }),                          // a2 today
    person({ programs: ['p1'] }),                            // nothing new today
    person({ programs: ['p1'], joined: '2026-11-09' }),       // the welcome today, with a4
    person({ programs: ['p1'], joined: '2026-11-08' }),       // its welcome was yesterday, made up today
  ];
  deepEq(dayTotals(people, feed, today), { people: 3, dates: 3 });
  deepEq(dayTotals([], feed, today), { people: 0, dates: 0 });
  // The script hands them over in its push_run call, after the emails, and asks for the notifications whatever happened.
  const src = fs.readFileSync(path.join(ROOT, 'scripts/send-alerts.mjs'), 'utf8');
  includes(src, 'try { totals = await recordEmails(feed, today); } catch (err) { failed = err; }');
  includes(src, 'if (cfg.groups) await pushRun(feed.site, DRY, today, totals);');
  includes(src, 'return DRY ? null : dayTotals(people, feed, today);');
});

test('the mailbox script’s outreach counts are kept for 60 days, not 14, and older ones go', async ({ site }) => {
  const KEY = crypto.randomBytes(24).toString('hex');
  const keyFile = path.join(site.dir, 'phillyafterschool-mailin.key');
  const had = fs.existsSync(keyFile) ? fs.readFileSync(keyFile) : null;
  fs.writeFileSync(keyFile, KEY + '\n');
  const beat = async days => {
    const t = Math.floor(Date.now() / 1000), n = crypto.randomBytes(12).toString('hex');
    const body = JSON.stringify({ beat: { version: 'test', alias: true, errors: [], outreach: { on: true, paused: false, cap: 30, today: 4, days } } });
    const s = crypto.createHmac('sha256', KEY).update(`${t}.${n}.mail_out.${body}`, 'utf8').digest('hex');
    const r = await fetch(`${site.base}/groups/api.php?action=mail_out`, { method: 'POST', headers: { 'X-PAS': '1', 'Content-Type': 'application/json', 'X-PAS-Sign': `t=${t},n=${n},s=${s}` }, body });
    ok((await r.json()).ok, 'mail_out');
  };
  const ago = n => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
  const span = (from, to) => { const o = {}; for (let i = from; i >= to; i--) o[ago(i)] = { sent: i, bounced: 0, optout: 0, replied: 1 }; return o; };
  try {
    site.unmeta('mail_info');
    await beat({ [ago(75)]: { sent: 9, bounced: 0, optout: 0, replied: 0 }, ...span(40, 27) });
    await beat(span(13, 0));
    const kept = () => Object.keys(JSON.parse(site.sql(`SELECT v FROM meta WHERE k = 'mail_info'`)[0].v).outreach.days);
    const days = kept();
    eq(days.length, 28, 'the script’s 14 days twice over: ' + days.join(' '));
    ok(!days.includes(ago(75)), 'a day older than 60 goes');
    ok(days.includes(ago(40)) && days.includes(ago(0)));
  } finally { if (had) fs.writeFileSync(keyFile, had); else fs.rmSync(keyFile, { force: true }); site.unmeta('mail_info'); }
});
