// Sign-up dates need an account, in a browser (the tests run the switch on): signed out, the sign-up calendar is a
// preview with no rows and a listing shows the lock instead of its dates; signing in from a lock comes back to the
// same listing with its dates showing; and the server keeps the new places a sign-in can come back to.
import fs from 'node:fs';
import { test, ok, eq, includes, someone, codeIn } from '../lib/harness.mjs';

const flat = s => s.replace(/\s+/g, ' ').trim();
// A program with a date ahead (from the calendar's own rows) whose page shows it: a weekend-only listing's page has no
// "Next term" row.
const datedProgram = site => [...new Set([...site.read('sign-up-dates/index.html').matchAll(/data-key="p:([a-z0-9-]+)"/g)].map(m => m[1]))]
  .find(id => site.read(`programs/${id}/index.html`).includes('<div class="cal date-lock when-out">'));

test('signed out: the sign-up calendar is a preview (no rows, no months in the strip), a listing shows the lock instead of its dates, and signed in both show the dates', async (ctx) => {
  const id = datedProgram(ctx.site);
  ok(id, 'a program with a date ahead');
  const b = await ctx.browser();
  const t = await b.context(ctx.site);
  const page = await t.open('/sign-up-dates/');
  ok(await page.locator('#see-dates').isVisible(), 'the preview shows');
  eq(await page.locator('.drow:visible').count(), 0, 'no row shows');
  ok(!(await page.locator('#dates-list').isVisible()), 'nor the filters');
  eq(await page.locator('.jump-wrap a[href^="#m-"]').count(), 0, 'and the strip under the menu names no month');
  includes(flat(await page.locator('#see-dates').innerText()), 'DATES AHEAD, IN ONE LIST');
  includes(await page.locator('#see-dates a.btn.primary').getAttribute('href'), 'register/?next=dates');
  const prog = await t.open(`/programs/${id}/`);
  ok(await prog.locator('.date-lock').first().isVisible(), 'the lock shows on the listing');
  eq(await prog.locator('.cal[data-date]:visible').count(), 0, 'and no date');
  includes(await prog.locator('.date-lock a').first().getAttribute('href'), `account/?next=d:p:${id}`);
  eq(t.errors.length, 0, t.errors.join(' | '));
  await t.close();
  // Signed in, the same two pages show the dates and no lock.
  const pat = ctx.api().as(someone('gate'), 'Pat', 'Lee');
  const s = await b.context(ctx.site, { sid: pat.cookie });
  const list = await s.open('/sign-up-dates/');
  ok(await list.locator('.drow:visible').count() > 0, 'the rows show');
  ok(!(await list.locator('#see-dates').isVisible()), 'and not the preview');
  const p2 = await s.open(`/programs/${id}/`);
  ok(await p2.locator('.cal[data-date]:visible').count() > 0, 'the listing’s dates show');
  eq(await p2.locator('.date-lock:visible').count(), 0, 'and no lock');
  eq(s.errors.length, 0, s.errors.join(' | '));
  await s.close();
});

test('“Log in to see them” on a listing: signing in with the emailed code comes back to that listing, at its dates', async (ctx) => {
  const id = datedProgram(ctx.site);
  const email = someone('gate');
  ctx.api().as(email, 'Rae', 'Lee');   // an account that is ready, so the sign-in goes straight back
  ctx.site.unthrottleIp();   // the earlier tests' sign-in emails all came from this machine's one address
  const b = await ctx.browser();
  const t = await b.context(ctx.site);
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
