// The managers page opening on the listing (step M3), on the site's side. "What now?" is one list in the plan's one
// order (mgr_next() in the API: asks, an event to post, space, a sign-up date, a review, and "update" always last), sent
// with each standing claim while the switch is on, with the day the last answer about space ran out; the monthly email
// says the first thing in that same list it has words for ("post an event" has none until step B4), so its text is
// what it was; with the switch off for a request, no list; and the two emails that named "the Events tab" say "under
// Events" now, editable on /edit/emails/. Uses a real program given by hand to a made-up account, in the test
// database only.
import { test, ok, eq, deepEq, includes, excludes, person, someone } from '../lib/harness.mjs';
import { programs, schools } from '../lib/data.mjs';

const ORDER = ['asks', 'event', 'space', 'date', 'review', 'update'];
const WORDS = { asks: 'asked about pickup from', space: 'about space', date: 'No sign-up date is posted on your listing', review: 'Your listing has no reviews yet', update: 'Something new this term?' };   // the email's words for each
const morning = (api, extra = {}) => api().okay('POST', 'push_run', { any: true, ...extra });
async function grant(site, email, key) {   // "Give a listing to an account by hand" on /edit/claims/
  const cookie = site.adminCookie();
  const page = await (await fetch(`${site.base}/edit/claims/`, { headers: { Cookie: cookie } })).text();
  const csrf = /name="csrf" value="([0-9a-f]{64})"/.exec(page)[1];
  await fetch(`${site.base}/edit/claims/`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf, do: 'claim_grant', email, listing: key }).toString(), redirect: 'manual' });
}
// A program nobody in the tests has claimed, asked about or posted an event for (the tests share one database).
const fresh = site => {
  const used = new Set(site.sql('SELECT listing FROM claims UNION SELECT listing FROM requests UNION SELECT listing FROM events UNION SELECT listing FROM space').map(r => r.listing));
  return programs().find(p => p.price === 'paid' && !p.scope && !p.clubs && !used.has('p:' + p.id) && Object.keys(p.schools || {}).length);
};
const inOrder = list => list.every((id, i) => i === 0 || ORDER.indexOf(list[i - 1]) < ORDER.indexOf(id));

test('“What now?”: the one list in the plan’s order, with each claim while the switch is on; an event to post, space, asks first; when the space answer ran out; off for a request, no list', async (ctx) => {
  const { site } = ctx;
  const p = fresh(site), key = 'p:' + p.id, email = someone('lpnext');
  ok(p, 'a program nobody has touched');
  const m = ctx.api().as(email, 'Pat', 'Lee', 'managers');
  await grant(site, email, key);
  const claim = async (q = '') => (await m.okay('GET', 'claims', q)).claims.find(c => c.listing === key);
  // Off for this request: nothing new in the claim.
  const off = await claim('test_lp=off');
  eq(off.status, 'ok'); ok(!('next' in off), 'no list'); ok(!('spaceOut' in off), 'no space line');
  // On: nothing coming up and no answer about space, so an event to post comes first, then space, and "update" last.
  let c = await claim();
  ok(Array.isArray(c.next) && c.next.length > 1, 'a list'); ok(inOrder(c.next), 'in the one order: ' + c.next.join(', '));
  eq(c.next[c.next.length - 1], 'update', 'always last');
  eq(c.next[0], 'event', 'nothing coming up: post an event first'); eq(c.next[1], 'space');
  eq(c.spaceOut, 0, 'never answered');
  // Space answered: off the list. Answered 31 days ago: back, with the day it ran out.
  await m.okay('POST', 'space_set', { listing: key, state: 'open' });
  c = await claim(); ok(!c.next.includes('space'), 'answered'); eq(c.spaceOut, 0);
  eq(site.spaceAge(key, 31).changed, 1);
  c = await claim(); ok(c.next.includes('space'), 'ran out');
  const now = Math.floor(Date.now() / 1000);
  ok(c.spaceOut > now - 2 * 86400 && c.spaceOut < now, 'ran out a day ago: ' + c.spaceOut);
  // A family asks about pickup from a school it doesn't serve: that comes first.
  const sid = schools().map(s => s.id).find(id => !(p.schools || {})[id]);
  const fam = person(ctx, 'Ana', 'Ask', 'lpask');
  await fam.okay('POST', 'request_add', { kind: 'pickup', listing: key, school: sid });
  c = await claim(); eq(c.next[0], 'asks'); eq(c.next[1], 'event'); ok(inOrder(c.next));
  // A claim that doesn't stand has no list, and someone else's claims aren't in this account's answer.
  deepEq((await m.okay('GET', 'claims')).claims.filter(x => x.status !== 'ok' && 'next' in x), []);
  await fam.okay('POST', 'request_stop', { listing: key, kind: 'pickup', school: sid });
  await m.okay('POST', 'claim_drop', { listing: key });
});

test('the monthly email says the first thing in that list it has words for: not the event (step B4 words it), so space; then the asks', async (ctx) => {
  const { site } = ctx;
  const p = fresh(site), key = 'p:' + p.id, email = someone('lpmail');
  ok(p, 'a program nobody has touched');
  const m = ctx.api().as(email, 'Rae', 'Cho', 'managers');
  await grant(site, email, key);
  await morning(ctx.api);   // the first morning run anywhere only notes where things stand
  const month = async (day) => {
    const before = ctx.mail.to(email).filter(x => /this month/.test(x.Subject)).length;
    await morning(ctx.api, { mgr_day: day, mgr_fresh: 0 });
    await ctx.mail.waitFor(email, /this month/);
    const all = ctx.mail.to(email).filter(x => /this month/.test(x.Subject));
    eq(all.length, before + 1, 'one month’s email');
    return all[all.length - 1];
  };
  let c = (await m.okay('GET', 'claims')).claims.find(x => x.listing === key);
  eq(c.next[0], 'event', 'an event to post comes first on the page');
  let e = await month('2031-03-01');
  const first = id => c.next.filter(x => WORDS[x])[0] === id;
  ok(first('space'), 'the email’s first is space');
  includes(e.TextBody, 'One thing to do: Parents can see on your listing whether you have room.');
  includes(e.TextBody, 'Say if there’s space');
  excludes(e.TextBody, 'event');
  // With families asking, the asks.
  const sid = schools().map(s => s.id).find(id => !(p.schools || {})[id]);
  const fam = person(ctx, 'Ben', 'Ask', 'lpmailask');
  await fam.okay('POST', 'request_add', { kind: 'pickup', listing: key, school: sid });
  c = (await m.okay('GET', 'claims')).claims.find(x => x.listing === key);
  eq(c.next[0], 'asks');
  e = await month('2031-04-01');
  includes(e.TextBody, 'One thing to do: 1 family asked about pickup from'); includes(e.TextBody, 'Answer them');
  // Answered about space, no asks: the sign-up date or the review line, whichever the listing lacks, as before.
  await fam.okay('POST', 'request_stop', { listing: key, kind: 'pickup', school: sid });
  await m.okay('POST', 'space_set', { listing: key, state: 'waitlist' });
  c = (await m.okay('GET', 'claims')).claims.find(x => x.listing === key);
  const want = c.next.filter(x => WORDS[x])[0];
  e = await month('2031-05-01');
  includes(e.TextBody, WORDS[want]);
  await m.okay('POST', 'claim_drop', { listing: key });
});

test('the two emails that named “the Events tab” say “under Events in your listing’s tools”, and both are on /edit/emails/', async ({ site }) => {
  const api = site.read('groups/api.php');
  excludes(api, 'Events tab in your listing tools');
  includes(api, 'If anything changes, edit it or cancel it under Events in your listing’s tools.');
  includes(api, 'Change it under Events in your listing’s tools and send it again');
  const page = await (await fetch(`${site.base}/edit/emails/`, { headers: { Cookie: site.adminCookie() } })).text();
  includes(page, 'If anything changes, edit it or cancel it under Events in your listing’s tools.');
  includes(page, 'Change it under Events in your listing’s tools and send it again');
});
