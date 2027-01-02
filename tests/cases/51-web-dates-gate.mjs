// Sign-up dates need an account, in a browser (the tests run the switch on): signed out, the sign-up calendar shows
// every row, the days sign-ups open with their dates and the other kinds locked; a listing shows the lock in place of
// a locked date; the home page has no Sign-up dates box; signing in from a lock comes back to the same listing with its
// dates showing; and the server keeps the new places a sign-in can come back to.
import fs from 'node:fs';
import { test, ok, eq, includes, someone, codeIn } from '../lib/harness.mjs';
import { programs, daysOn, rebuilt, serve } from '../lib/data.mjs';

// A program with a day sign-ups open and a locked date ahead, both the tests' own, and the two pages that show them: the
// calendar and its own page (a weekend-only listing's has no "Next term" row, so it is one with a school).
const CALENDAR = 'sign-up-dates/index.html';
let built = null;
function dated(site) {
  if (built) return built;
  const { id } = programs().find(p => Object.keys(p.schools || {}).length && !p.scope && !p.clubs && !p.notPosted), own = `programs/${id}/index.html`;
  const pages = rebuilt(site, [CALENDAR, own], data => {
    data.programs.find(p => p.id === id).register.dates = [{ date: daysOn(8), label: 'Winter sign-ups open', kind: 'open' }, { date: daysOn(15), label: 'Last day for the early-bird price', kind: 'early' }];
  });
  ok(pages[CALENDAR].includes(`data-key="p:${id}"`) && pages[own].includes('<span class="cal date-lock when-out">'), 'a program with a locked date ahead');
  return built = { id, pages };
}

test('signed out: the sign-up calendar shows every row with the locked kinds’ dates hidden, a listing shows the lock instead of a locked date, the home page has no Sign-up dates; signed in, all of it shows', async (ctx) => {
  const { id, pages } = dated(ctx.site);
  ok(id, 'a program with a locked date ahead');
  const html = pages[CALENDAR];
  const all = (html.match(/<div class="drow dk-/g) || []).length, locked = (html.match(/<div class="drow dk-(early|aid|last)"/g) || []).length;
  ok(locked > 0 && locked < all, `some rows are locked and some aren’t (${locked} of ${all})`);
  const b = await ctx.browser();
  const t = await b.context(ctx.site);
  await serve(t, pages);
  const page = await t.open('/sign-up-dates/');
  eq(await page.locator('.drow:visible').count(), all, 'every row shows, for search and for parents');
  eq(await page.locator('.drow-locked:visible').count(), locked, 'the locked ones without their date');
  eq(await page.locator('.drow.dk-open .drow-when:visible').count(), all - locked, 'the days sign-ups open with theirs');
  eq(await page.locator('.drow-label.dates-gated:visible').count(), 0, 'no locked row’s label');
  ok(await page.locator('.date-band').isVisible(), 'the line above the list');
  includes(await page.locator('.drow-lockline a').first().getAttribute('href'), 'account/?next=dates');
  const home = await t.open('/');
  eq(await home.locator('#start a[href$="sign-up-dates/"]:visible').count(), 0, 'no Sign-up dates on the home page');
  const prog = await t.open(`/programs/${id}/`);
  ok(await prog.locator('.date-lock').first().isVisible(), 'the lock shows on the listing');
  eq(await prog.locator('.cal.dates-gated:visible').count(), 0, 'and no locked date');
  includes(await prog.locator('.date-lock a').first().getAttribute('href'), `account/?next=d:p:${id}`);
  eq(t.errors.length, 0, t.errors.join(' | '));
  await t.close();
  // Signed in, all of it shows and no lock.
  const pat = ctx.api().as(someone('gate'), 'Pat', 'Lee');
  const s = await b.context(ctx.site, { sid: pat.cookie });
  await serve(s, pages);
  const list = await s.open('/sign-up-dates/');
  eq(await list.locator('.drow-when:not(.drow-locked):visible').count(), all, 'every row’s date shows');
  eq(await list.locator('.drow-locked:visible').count(), 0, 'and no lock');
  ok(!(await list.locator('.date-band').isVisible()), 'nor the line');
  const h2 = await s.open('/');
  eq(await h2.locator('#start a[href$="sign-up-dates/"]:visible').count(), 1, 'Sign-up dates on the home page');
  const p2 = await s.open(`/programs/${id}/`);
  ok(await p2.locator('.cal.dates-gated:visible').count() > 0, 'the listing’s locked dates show');
  eq(await p2.locator('.date-lock:visible').count(), 0, 'and no lock');
  eq(s.errors.length, 0, s.errors.join(' | '));
  await s.close();
});

test('“Log in to see them” on a listing: signing in with the emailed code comes back to that listing, at its dates', async (ctx) => {
  const { id, pages } = dated(ctx.site);
  const email = someone('gate');
  ctx.api().as(email, 'Rae', 'Lee');   // an account that is ready, so the sign-in goes straight back
  ctx.site.unthrottleIp();   // the earlier tests' sign-in emails all came from this machine's one address
  const b = await ctx.browser();
  const t = await b.context(ctx.site);
  await serve(t, pages);
  const prog = await t.open(`/programs/${id}/`);
  await prog.locator('.date-lock a').first().click();
  await prog.waitForURL(new RegExp(`/account/\\?next=d:p:${id}$`));
  await prog.fill('.signin input[type=email]', email);
  await prog.locator('.signin-row button[type=submit]').first().click();
  const m = await ctx.mail.waitFor(email, /sign-in/i);
  await prog.waitForSelector('.signin-code:not([hidden]) input.code-input');
  await prog.fill('.signin-code input.code-input', codeIn(m));
  await prog.click('.signin-code button:has-text("Sign in")');
  await prog.waitForURL(new RegExp(`/programs/${id}/#signup-dates$`), { timeout: 10000 });
  ok(await prog.locator('.cal[data-date]:visible').count() > 0, 'its dates show');
  eq(t.errors.length, 0, t.errors.join(' | '));
  await t.close();
});

test('the server keeps “dates” and d:<listing> as where a sign-in goes next, by email and by Google, and nothing like them that isn’t one', async ({ api, mail, site, google }) => {
  site.unthrottleIp();
  for (const [asked, kept] of [['dates', 'dates'], ['d:p:some-program', 'd:p:some-program'], ['d:c:some-camp', 'd:c:some-camp'], ['d:s:nebinger', 'd:s:nebinger'], ['d:x:nope', 'account'], ['d:p:Bad_Id', 'account'], ['dates/../x', 'account']]) {
    const c = api(), email = someone('gate');
    const start = await c.okay('POST', 'login_start', { email, next: asked });
    const m = await mail.waitFor(email, /sign-in/i);
    const fin = await c.okay('POST', 'login_finish', { req: start.req, code: codeIn(m) });
    eq(fin.next, kept, `${asked} comes back as ${kept}`);
  }
  // Google's sign-in keeps the same list.
  const client = JSON.parse(fs.readFileSync(new URL('../../site.config.json', import.meta.url), 'utf8')).groups.googleClientId;
  for (const [asked, kept] of [['dates', 'dates'], ['d:p:some-program', 'd:p:some-program'], ['d:q:nope', 'account']]) {
    const cred = `h.gate${Math.random().toString(36).slice(2)}.s`;
    google.allow(cred, { aud: client, iss: 'https://accounts.google.com', exp: Math.floor(Date.now() / 1000) + 600, email: someone('gate').replace(/@.*/, '@gmail.com'), email_verified: 'true', given_name: 'Dana', family_name: 'Reyes' });
    const r = await api().okay('POST', 'login_google', { credential: cred, next: asked });
    eq(r.next, kept, `Google: ${asked} comes back as ${kept}`);
  }
});
