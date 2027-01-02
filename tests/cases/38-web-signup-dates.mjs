// The sign-up calendar (Phase 14, Part 2) in a browser: the kind-of-date filter narrows the list and says so, the
// address keeps it, analytics hears the filter's type and value only, and a row's Follow follows that listing. A saved
// school narrows it to what fits that school, with "Show everything" and distances; the type and area are kept.
// The page is built from a copy of the tests' site with sign-up dates of its own on three listings, beside whatever the
// real ones have: theirs pass, and the monthly check takes them out.
import { test, ok, eq, includes, excludes, matches, someone } from '../lib/harness.mjs';
import { daysOn, rebuilt, serve } from '../lib/data.mjs';

const flat = s => s.replace(/\s+/g, ' ').trim();
// The sign-up calendar with every kind of date ahead: two after-school programs that share no school (so a school's list
// is never the whole page), each with an address (so a row has a distance), and a camp. Built once, for all three tests.
const PAGE = 'sign-up-dates/index.html';
let built = null;
const calendar = site => built ||= rebuilt(site, [PAGE], ({ programs, camps }) => {
  const ids = p => Object.keys(p.schools || {}), at = x => /^\d+ [^;,]+$/.test(x.address || '');
  const list = programs.filter(p => ids(p).length && !p.scope && !p.clubs && !p.notPosted && at(p));
  const one = list[0], two = list.find(p => !ids(p).some(id => ids(one).includes(id)));
  one.register.dates = [{ date: daysOn(8), label: 'Winter sign-ups open', kind: 'open' }, { date: daysOn(15), label: 'Last day for the early-bird price', kind: 'early' }];
  two.register.dates = [{ date: daysOn(22), label: 'Last day to enroll for winter', kind: 'last' }];
  camps.find(c => !c.program && at(c)).dates = [{ date: daysOn(36), label: 'Financial aid applications due', kind: 'aid' }, { date: daysOn(64), label: 'Summer sign-ups open', kind: 'open' }];
});

test('the sign-up calendar: filtering by the kind of date, the count and the address, the analytics event, and Follow on a row', async (ctx) => {
  const html = calendar(ctx.site)[PAGE];
  const rows = [...html.matchAll(/<div class="drow dk-\w+" id="([^"]+)"[^>]*data-dkind="(\w+)"/g)].map(m => ({ id: m[1], k: m[2] }));
  const kinds = [...new Set(rows.map(r => r.k))];
  ok(kinds.length > 1, 'the data has more than one kind of date ahead: ' + kinds.join(', '));
  const k = kinds.find(x => x !== 'open') || kinds[0], n = rows.filter(r => r.k === k).length;
  const b = await ctx.browser();
  const pat = ctx.api().as(someone('webdates'), 'Pat', 'Lee');
  const t = await b.context(ctx.site, { sid: pat.cookie });
  await serve(t, calendar(ctx.site));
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

test('the sign-up calendar starts from the saved school: its after-school programs and the camps and classes in its part of the city, “Show everything” and back, distances, and the type and area kept on the device', async (ctx) => {
  const html = calendar(ctx.site)[PAGE];
  const unq = v => v.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#39;/g, "'");
  const fit = JSON.parse(unq(/data-fit="([^"]*)"/.exec(html)[1]));
  const attr = (a, k) => (new RegExp(`${k}="([^"]*)"`).exec(a) || [])[1] || '';
  const rows = [...html.matchAll(/<div class="drow dk-\w+" id="([^"]+)"([^>]*)>/g)].map(m => ({ id: m[1], kinds: attr(m[2], 'data-kinds'), schools: attr(m[2], 'data-schools').split(' '), hoods: attr(m[2], 'data-hoods').split(' ') }));
  // A school whose list is narrower than the whole page, and has something on it.
  const fitsRow = (id, r) => r.kinds === 'after' ? r.schools.includes(id) : fit[id].a.some(a => r.hoods.includes(a));
  const sid = Object.keys(fit).find(id => { const n = rows.filter(r => fitsRow(id, r)).length; return n > 0 && n < rows.length; });
  ok(sid, 'a school with some of the dates and not all');
  const want = rows.filter(r => fitsRow(sid, r)).map(r => r.id).sort();
  const b = await ctx.browser();
  const t = await b.context(ctx.site, {});
  await serve(t, calendar(ctx.site));
  await t.ctx.addInitScript(id => { try { localStorage.setItem('pas-my-school', JSON.stringify({ id, name: 'Our School' })); } catch (e) { /* storage blocked */ } }, sid);
  const page = await t.open('/sign-up-dates/');
  const shown = async () => (await page.locator('.drow:visible').evaluateAll(els => els.map(e => e.id))).sort();
  eq(JSON.stringify(await shown()), JSON.stringify(want), 'only what fits the school');
  const line = (await page.locator('[data-fit-line]').innerText()).replace(/\s+/g, ' ');
  includes(line, 'Showing what fits Our School'); includes(line, fit[sid].n);
  await page.click('[data-fit-line] button');
  eq((await shown()).length, rows.length, 'Show everything');
  includes((await page.locator('[data-fit-line]').innerText()), 'Just what fits Our School');
  await page.click('[data-fit-line] button');
  eq((await shown()).length, want.length, 'and back');
  // Distances from the school, where a row has a place; the date order doesn't move.
  ok(await page.locator('[data-mi]:not([hidden])').count() > 0, 'some rows say how far they are');
  matches(await page.locator('[data-mi]:not([hidden])').first().innerText(), /(\d+\.\d mi from|Next to) Our School/);
  const order = await page.locator('.drow').evaluateAll(els => els.map(e => e.id.slice(-10)));
  eq(JSON.stringify(order), JSON.stringify([...order].sort()), 'still in date order');
  // A type and an area picked here are kept on this device: the next visit opens with them.
  await page.click('#filters-toggle');
  const type = await page.locator('[data-f="type"]:not([data-v="ALL"])').first().getAttribute('data-v');
  await page.click(`[data-f="type"][data-v="${type}"]`);
  const hood = await page.locator('[data-f="hood"]:not([data-v="ALL"])').first().getAttribute('data-v');
  await page.click(`[data-f="hood"][data-v="${hood}"]`);
  const again = await t.open('/sign-up-dates/');
  eq(await again.locator(`[data-f="type"][data-v="${type}"]`).getAttribute('aria-pressed'), 'true', 'the type is kept');
  eq(await again.locator(`[data-f="hood"][data-v="${hood}"]`).getAttribute('aria-pressed'), 'true', 'and the area');
  eq(t.errors.length, 0, t.errors.join(' | '));
});

test('the sign-up calendar, signed in with plans: “On my plans” and each plan narrow the list to the family’s own listings, the line says so, and the choice is kept', async (ctx) => {
  const html = calendar(ctx.site)[PAGE];
  const rows = [...html.matchAll(/<div class="drow dk-\w+" id="([^"]+)"[^>]*data-kinds="(\w+)"[^>]*data-key="([^"]+)"/g)].map(m => ({ id: m[1], kinds: m[2], key: m[3] }));
  const progs = JSON.parse(ctx.site.read('data/programs.json')), list = Array.isArray(progs) ? progs : progs.programs || [];
  const camp = rows.find(r => r.key.startsWith('c:'));
  const prog = rows.find(r => r.key.startsWith('p:') && r.kinds === 'after' && (() => { const p = list.find(x => 'p:' + x.id === r.key); return p && p.schools && Object.keys(p.schools).length; })());
  ok(camp && prog, 'a camp and an after-school program with dates ahead');
  const p = list.find(x => 'p:' + x.id === prog.key), school = Object.keys(p.schools)[0];
  const campsFile = JSON.parse(ctx.site.read('data/camps.json'));
  const season = campsFile.season || new Date().getFullYear();
  const pat = ctx.api().as(someone('webplans'), 'Pat', 'Lee');
  const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], empty = () => Object.fromEntries(DAYS.map(d => [d, []]));
  await pat.okay('POST', 'week_save', { week: { name: 'Sam', now: { ...empty(), wed: [`${p.id}.${school}`] }, next: empty() } });
  await pat.okay('POST', 'summer_save', { summer: { y: season, kids: [{ name: 'Sam', w: { [`${season}-07-06`]: [camp.key.slice(2)] } }] } });
  const mine = rows.filter(r => r.key === camp.key || r.key === prog.key).map(r => r.id).sort();
  const b = await ctx.browser();
  const t = await b.context(ctx.site, { sid: pat.cookie });
  await serve(t, calendar(ctx.site));
  const page = await t.open('/sign-up-dates/');
  await page.waitForSelector('#by-plan', { state: 'attached' });
  const shown = async () => (await page.locator('.drow:visible').evaluateAll(els => els.map(e => e.id))).sort();
  includes(await page.locator('[data-fit-line]').innerText(), `Just what’s on my plans (${mine.length})`);
  await page.click('#filters-toggle');
  await page.click('#plan-any');
  eq(JSON.stringify(await shown()), JSON.stringify(mine), 'only the family’s own listings');
  includes(await page.locator('[data-fit-line]').innerText(), 'Showing the dates for what’s on your plans');
  await page.click('#plan-summer');
  eq(JSON.stringify(await shown()), JSON.stringify(rows.filter(r => r.key === camp.key).map(r => r.id).sort()), 'My summer: the camp’s dates');
  const ev = await page.evaluate(() => (window.dataLayer || []).filter(x => x.event === 'pas_filter' && x.filter_type === 'plan'));
  ok(ev.some(x => x.filter_value === 'summer'), JSON.stringify(ev)); excludes(JSON.stringify(ev), camp.key.slice(2));
  // Kept for the next visit, and "Show everything" lets go of it.
  const again = await t.open('/sign-up-dates/');
  await again.waitForSelector('#by-plan', { state: 'attached' });
  eq(await again.locator('#plan-summer').getAttribute('aria-pressed'), 'true', 'the plan is kept');
  await again.click('[data-fit-line] button');
  eq(await again.locator('.drow:visible').count(), rows.length, 'Show everything');
  eq(t.errors.length, 0, t.errors.join(' | '));
});
