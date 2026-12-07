// The sign-up calendar (Phase 14, Part 2) in a browser: the kind-of-date filter narrows the list and says so, the
// address keeps it, analytics hears the filter's type and value only, and a row's Follow follows that listing.
import { test, ok, eq, includes, excludes, someone } from '../lib/harness.mjs';

const flat = s => s.replace(/\s+/g, ' ').trim();

test('the sign-up calendar: filtering by the kind of date, the count and the address, the analytics event, and Follow on a row', async (ctx) => {
  const html = ctx.site.read('sign-up-dates/index.html');
  const rows = [...html.matchAll(/<div class="drow dk-\w+" id="([^"]+)"[^>]*data-dkind="(\w+)"/g)].map(m => ({ id: m[1], k: m[2] }));
  const kinds = [...new Set(rows.map(r => r.k))];
  ok(kinds.length > 1, 'the data has more than one kind of date ahead: ' + kinds.join(', '));
  const k = kinds.find(x => x !== 'open') || kinds[0], n = rows.filter(r => r.k === k).length;
  const b = await ctx.browser();
  const pat = ctx.api().as(someone('webdates'), 'Pat', 'Lee');
  const t = await b.context(ctx.site, { sid: pat.cookie });
  const page = await t.open('/sign-up-dates/');
  await page.click('#filters-toggle');
  await page.click(`#dkind-${k}`);
  eq(await page.locator('.drow:visible').count(), n, `only the ${k} dates show`);
  const label = await page.locator(`#dkind-${k}`).getAttribute('data-label');
  eq(flat(await page.locator('#count').innerText()), `${n} ${n === 1 ? 'date' : 'dates'} (${label.toLowerCase()})`);
  includes(page.url(), `dkind=${k}`);
  const ev = await page.evaluate(() => (window.dataLayer || []).filter(x => x.event === 'pas_filter'));
  ok(ev.some(x => x.filter_type === 'date_kind' && x.filter_value === k), JSON.stringify(ev));
  // A month with none of them folds away; "Any date" brings every row back.
  await page.click('#dkind-ALL');
  eq(await page.locator('.drow:visible').count(), rows.length);
  // The address alone opens it filtered.
  const again = await t.open(`/sign-up-dates/?dkind=${k}`);
  eq(await again.locator('.drow:visible').count(), n);
  // Follow on the first row: signed in, one tap follows that listing.
  const first = again.locator('.drow:visible').first();
  const key = await first.locator('[data-follow]').getAttribute('data-follow');
  await first.locator('[data-follow-btn]').click();
  await first.locator('[data-follow-btn].following').waitFor();
  const marks = await pat.okay('GET', 'marks');
  ok(marks.follows.some(f => f.k === key), `${key} is followed: ${JSON.stringify(marks.follows)}`);
  eq(t.errors.length, 0, t.errors.join(' | '));
  excludes(JSON.stringify(ev), '@');
});
