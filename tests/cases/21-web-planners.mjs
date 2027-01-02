// The three planners in a browser, signed in: a plan with a first name and a pick keeps itself in the profile,
// and comes back on another device.
import fs from 'node:fs';
import { test, ok, eq, deepEq, includes, matches, someone, sleep, Failure, TODAY } from '../lib/harness.mjs';
import { pickupPair, dayOffProgram, upcomingDaysOff, schoolYearStart } from '../lib/data.mjs';

const flat = s => s.replace(/\s+/g, ' ').trim();
// Wait for the profile to hold what the page should have saved.
async function until(api, pick, what, ms = 8000) {
  const end = Date.now() + ms; let last = null;
  while (Date.now() < end) { last = await api.okay('GET', 'profile'); const v = pick(last); if (v) return v; await sleep(250); }
  throw new Failure(`${what} never reached the profile: ${JSON.stringify(last).slice(0, 400)}`);
}

test('Build your week: a first name and a program on a day keep the week in the profile, and it comes back elsewhere', async (ctx) => {
  const b = await ctx.browser();
  const pat = ctx.api().as(someone('board'), 'Pat', 'Lee');
  const { program, school } = pickupPair();
  const t = await b.context(ctx.site, { sid: pat.cookie });
  const page = await t.open('/board/');
  await page.waitForSelector('#board-name');
  // Someone new starts on the upcoming week; this test plans the current one.
  includes(flat(await page.locator('#board-title').innerText()).toLowerCase(), 'upcoming week');
  await page.locator('#board-tabs [data-board="now"]').click();
  includes(flat(await page.locator('#board-title').innerText()).toLowerCase(), 'current week');
  await page.fill('#board-name', 'Sam');
  await page.dispatchEvent('#board-name', 'change');
  await page.fill('#add-search', program.name.slice(0, 12));
  await page.waitForSelector('#add-list li[role="option"] button');
  await page.locator('#add-list li[role="option"] button').first().click();
  await page.waitForSelector('#add-panel:not([hidden])');
  const which = page.locator(`#add-panel [data-school="${school}"]`);
  if (await which.count()) await which.click();
  await page.locator('#add-panel [data-day="mon"]').click();
  await page.locator('#add-panel [data-add-done]').click();
  const week = await until(pat, p => p.weeks.find(w => w.name === 'Sam' && (w.now.mon || []).some(e => e.startsWith(program.id + '.'))), 'Sam’s Monday');
  eq(week.now.mon.length, 1);
  includes(flat(await page.locator('#week').innerText()), program.name, 'the grid shows the program');
  // Another device: the week comes down from the profile.
  const t2 = await b.context(ctx.site, { sid: pat.cookie });
  const p2 = await t2.open('/board/');
  await p2.waitForSelector('#week');
  await p2.waitForFunction(() => (document.querySelector('#board-name') || {}).value === 'Sam', null, { timeout: 8000 });
  await p2.locator('#board-tabs [data-board="now"]').click();   // a new device opens on the upcoming week
  await p2.waitForFunction(name => (document.querySelector('#week') || {}).innerText.includes(name), program.name, { timeout: 8000 });
  eq(t.errors.length + t2.errors.length, 0, t.errors.concat(t2.errors).join(' | '));
  await t.close(); await t2.close();
});

test('Plan summer: a camp picked for a week is kept in the profile for that child', async (ctx) => {
  const b = await ctx.browser();
  const pat = ctx.api().as(someone('summer'), 'Pat', 'Lee');
  const t = await b.context(ctx.site, { sid: pat.cookie });
  const page = await t.open('/summer-schedule/');
  await page.waitForSelector('#sum-name');
  await page.fill('#sum-name', 'Rae');
  await page.dispatchEvent('#sum-name', 'change');
  await page.locator('#sum-weeks .sum-add').first().click();
  await page.waitForSelector('#sum-weeks .sum-choose');
  const listed = page.locator('#sum-weeks .sum-choose .sum-opts:not(.own-opts) .sum-opt').first();
  if (!(await listed.count())) throw new Failure('no listed camp to pick for the first week');
  const campName = flat(await listed.innerText());
  await listed.click();
  const summer = await until(pat, p => p.summer && p.summer.kids.find(k => k.name === 'Rae' && Object.values(k.w).some(v => v.length)), 'Rae’s summer');
  const picks = Object.values(summer.w).flat();
  eq(picks.length, 1, 'one camp picked');
  ok(!['home', 'away', 'other'].includes(picks[0]), 'a listed camp: ' + picks[0]);
  includes(flat(await page.locator('#sum-weeks').innerText()), campName.split(' ')[0], 'the week shows the camp');
  // A week at home is kept as "home", with nothing written in leaving the device.
  await page.locator('#sum-weeks .sum-add').nth(1).click();
  await page.waitForSelector('#sum-weeks .sum-choose');
  await page.locator('#sum-weeks .sum-choose .own-opts .sum-opt', { hasText: /home/i }).first().click();
  await until(pat, p => p.summer && p.summer.kids[0] && Object.values(p.summer.kids[0].w).flat().includes('home'), 'the week at home');
  eq(t.errors.length, 0, t.errors.join(' | '));
  await t.close();
});

// The weeks and camps the summer planner was built with, as the page has them.
const summerData = page => page.evaluate(() => JSON.parse(document.getElementById('summer-data').textContent));

test('Plan summer: each camp week has its own “Signed up?” tick, kept in the profile and on another device; the calendar, the text, the calendar file and My kids’ calendar show it, and taking a camp off its week clears its tick', async (ctx) => {
  const b = await ctx.browser();
  const pat = ctx.api().as(someone('sumtick'), 'Pat', 'Lee');
  const t = await b.context(ctx.site, { sid: pat.cookie });
  let page = await t.open('/summer-schedule/');
  await page.waitForSelector('#sum-name');
  const { year, weeks, camps } = await summerData(page);
  const [a, c] = Object.keys(camps).filter(id => camps[id].w.includes(2) && camps[id].w.includes(3));
  const w2 = weeks[2].d, w3 = weeks[3].d;
  await pat.okay('POST', 'summer_save', { summer: { y: year, kids: [{ name: 'Rae', w: { [w2]: [a, c], [w3]: [a], [weeks[4].d]: ['home'] } }] } });
  page = await t.open('/summer-schedule/');
  const box = (d, id) => page.locator(`[id="ok-${d}-${id}"]`);
  await box(w2, a).waitFor();
  eq(await page.locator('#sum-weeks .sum-ok').count(), 3, 'a box for each camp week, none for the week at home');
  includes(flat(await page.locator('#sum-todo-line').innerText()), '3 camp weeks still to sign up for. See your to-do list');
  // One of the two camps on the same week: the other stays to do.
  await box(w2, a).check();
  ok(await box(w2, a).isChecked(), 'ticked'); ok(!(await box(w2, c).isChecked()), 'the other camp that week isn’t'); ok(!(await box(w3, a).isChecked()), 'nor the same camp on another week');
  includes(flat(await page.locator('#sum-status').innerText()), `Marked: signed up for ${camps[a].n}, ${weeks[2].label}.`);
  eq(await page.evaluate(() => document.activeElement.id), `ok-${w2}-${a}`, 'the keyboard stays on the box');
  includes(flat(await page.locator('#sum-todo-line').innerText()), '2 camp weeks still to sign up for.');
  await until(pat, p => JSON.stringify(p.summer.kids[0].ok) === JSON.stringify({ [w2]: [a] }), 'the tick');
  // The month: a check mark and the words for a screen reader.
  await page.locator('#sum-views [data-view="cal"]').click();
  while (!(await page.locator(`#sum-month .cal-day[data-d="${w2}"]`).count())) await page.locator('#sum-month .cal-nav').nth(1).click();
  const day = page.locator(`#sum-month .cal-day[data-d="${w2}"]`);
  eq(await day.locator('.m-ok').count(), 1); eq(await day.locator('.m-need').count(), 1);
  const said = await day.getAttribute('aria-label');
  includes(said, camps[a].n + ', signed up'); includes(said, camps[c].n + ', still to sign up');
  includes(flat(await page.locator('#sum-month .cal-key').innerText()), '✓ Signed up Still to sign up');
  // The copied text and the calendar file say which is which.
  await page.locator('#sum-views [data-view="card"]').click();
  await page.evaluate(() => { navigator.clipboard.writeText = s => { window.copied = s; return Promise.resolve(); }; });
  await page.locator('#sum-copy').click();
  const line = (await page.evaluate(() => window.copied)).split('\n').find(l => l.startsWith(weeks[2].label + ':'));
  matches(line, /signed up\) \+ .*still to sign up\)$/);
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator('#sum-cal').click()]);
  const ics = fs.readFileSync(await file.path(), 'utf8').replace(/\r?\n[ \t]/g, '');
  eq((ics.match(/Signed up\./g) || []).length, 1, 'one entry signed up'); eq((ics.match(/Still to sign up\./g) || []).length, 2, 'two still to');
  // Another device has the tick, and My kids' calendar shows it.
  const t2 = await b.context(ctx.site, { sid: pat.cookie });
  const p2 = await t2.open('/summer-schedule/');
  await p2.locator(`[id="ok-${w2}-${a}"]`).waitFor();
  ok(await p2.locator(`[id="ok-${w2}-${a}"]`).isChecked(), 'there on the other device');
  const p3 = await t2.open('/calendar/');
  await p3.locator('#year-views [data-view="list"]').click();
  const row = flat(await p3.locator('#year-agenda li.y-week', { hasText: weeks[2].label }).first().innerText());
  includes(row, '✓ ' + camps[a].n); includes(row, 'signed up'); includes(row, 'still to sign up');
  // Off the week and back on: a new sign-up, so the tick is gone.
  await page.locator('#sum-views [data-view="list"]').click();
  await page.locator(`[id="w-${w2}"] .sum-pair`, { has: box(w2, a) }).locator('.sum-x').click();
  eq(await box(w2, a).count(), 0, 'off the week');
  await until(pat, p => JSON.stringify(p.summer.kids[0].ok) === '{}' && p.summer.kids[0].w[w2].join() === c, 'the cleared tick');
  eq(t.errors.length + t2.errors.length, 0, t.errors.concat(t2.errors).join(' | '));
  await t.close(); await t2.close();
});

test('the To do page: camp weeks beside camp days, ticked there into the profile, “Tick all”, and the count on the tab', async (ctx) => {
  const b = await ctx.browser();
  const pat = ctx.api().as(someone('todosum'), 'Pat', 'Lee');
  const t = await b.context(ctx.site, { sid: pat.cookie });
  let page = await t.open('/to-do/');
  await page.waitForSelector('#todo-page:not([hidden])');
  includes(flat(await page.locator('#todo-page').innerText()), 'Nothing to sign up for yet. Put a camp on a day off or on a week of summer');
  ok(await page.locator('#todo-off').isHidden() && await page.locator('#todo-sum').isHidden(), 'no empty sections');
  const { year, weeks, camps } = await summerData(await t.open('/summer-schedule/'));
  const [a, c] = Object.keys(camps).filter(id => camps[id].w.includes(2) && camps[id].w.includes(3));
  const w2 = weeks[2].d, w3 = weeks[3].d;
  const sum = { y: year, kids: [{ name: 'Rae', w: { [w2]: [a, c], [w3]: [a] } }, { name: 'Sam', w: { [w2]: ['home'], [w3]: [c] } }] };
  await pat.okay('POST', 'summer_save', { summer: sum });
  const program = dayOffProgram(), day = upcomingDaysOff()[0];
  await pat.okay('POST', 'daysoff_save', { daysoff: { y: schoolYearStart(), kids: [{ name: 'Rae', d: { [day]: program.id } }] } });
  page = await t.open('/to-do/');
  await page.waitForSelector('#todo-sum:not([hidden])');
  ok(await page.locator('#todo-none').isHidden());
  includes(flat(await page.locator('#todo-list').innerText()), program.name);
  const list = flat(await page.locator('#todo-sum-list').innerText());
  for (const want of [camps[a].n, camps[c].n, 'for Rae', 'for Sam', weeks[2].label, weeks[3].label, '2 weeks', 'weeks of summer, counting each child, have no plan yet']) includes(list, want);
  ok((await page.locator('#todo-sum-list .btn.primary').first().getAttribute('href')).startsWith('http'), 'a link to where it takes sign-ups');
  const tab = page.locator('.acct-tabs [data-tab-go="todo"] .tab-n');
  eq(await tab.innerText(), '5'); eq(await tab.getAttribute('aria-label'), '1 camp day and 4 camp weeks to sign up for');
  // One week, then all the weeks of the camp that has two.
  await page.locator(`[id="todo-w0-${w2}-${c}"]`).check();
  await until(pat, p => JSON.stringify(p.summer.kids[0].ok) === JSON.stringify({ [w2]: [c] }), 'Rae’s tick');
  includes(flat(await page.locator('#todo-sum-list .todo-done summary').innerText()), 'Signed up: 1 week');
  await page.locator('#todo-sum-list button', { hasText: 'Tick all 2' }).click();
  const after = await until(pat, p => p.summer.kids[0].ok[w3] && p.summer, 'all of them');
  deepEq(after.kids.map(k => k.ok), [{ [w2]: [a, c], [w3]: [a] }, {}], 'Sam’s week is still to do');
  deepEq(after.kids.map(k => k.w), sum.kids.map(k => k.w), 'and no pick has moved');
  // A day off still ticks as it did.
  await page.locator('#todo-list input[type=checkbox]').first().check();
  await until(pat, p => p.daysoff.kids[0].ok.join() === day, 'the day off');
  includes(flat(await page.locator('#todo-list').innerText()), 'You’re signed up for every camp day in your plan.');
  eq(t.errors.length, 0, t.errors.join(' | '));
  await t.close();
});

test('the summer planner: “Don’t see your camp?” and a camp written in for a week can be suggested, its name carried to the form on this device and never in the address', async (ctx) => {
  const b = await ctx.browser();
  const pat = ctx.api().as(someone('sumsug'), 'Pat', 'Lee');
  const t = await b.context(ctx.site, { sid: pat.cookie });
  const page = await t.open('/summer-schedule/');
  await page.waitForSelector('#sum-name');
  await page.fill('#sum-name', 'Ari');
  await page.dispatchEvent('#sum-name', 'change');
  await page.locator('#sum-weeks .sum-add').first().click();
  await page.waitForSelector('#sum-weeks .sum-choose');
  includes(flat(await page.locator('#sum-weeks .sum-choose').innerText()), 'Don’t see your camp? Suggest it');
  await page.fill('#sum-weeks .sum-choose .sum-writein input', 'Woods Day Camp');
  await page.locator('#sum-weeks .sum-choose .sum-writein button').click();
  await page.locator('#sum-weeks .sum-add').first().click();
  const line = page.locator('#sum-weeks .sum-writein .sum-suggest');
  await line.waitFor();
  includes(flat(await line.innerText()), 'Is “Woods Day Camp” a camp? Suggest it so other families can find it.');
  const href = await line.locator('a').getAttribute('href');
  ok(/kind=camp/.test(href) && !/woods/i.test(href), 'the name is not in the address: ' + href);
  await line.locator('a').click();
  await page.waitForSelector('#f-program');
  eq(await page.inputValue('#f-program'), 'Woods Day Camp');
  ok(!/woods/i.test(page.url()), 'not in the address: ' + page.url());
  eq(t.errors.length, 0, t.errors.join(' | '));
  await t.close();
});

// The planner with one camp posted on the first day off ahead, whatever the real listings have: the page's own data is
// changed on its way to this browser. A real listing's camp dates pass, the monthly check takes them out, and then no
// program is on the day's list. Gives back, once the page has loaded, the day and the program put on it.
async function campOnFirstDay(t) {
  const put = {};
  await t.ctx.route(u => u.pathname === '/days-off/', async r => {
    const res = await r.fetch(), html = await res.text();
    await r.fulfill({ response: res, body: html.replace(/(id="off-data">)([\s\S]*?)(<\/script>)/, (_, a, text, z) => {
      const data = JSON.parse(text), day = data.days.find(d => d.d >= TODAY);
      put.day = day.d; put.id = Object.keys(data.programs)[0]; put.name = data.programs[put.id].name; day.camps = [put.id];
      return a + JSON.stringify(data).replace(/</g, '\\u003c') + z;
    }) });
  });
  return put;
}

test('Plan the days off: a program picked for a closed day is kept in the profile, and "signed up" is a tick', async (ctx) => {
  const b = await ctx.browser();
  const pat = ctx.api().as(someone('off'), 'Pat', 'Lee');
  const t = await b.context(ctx.site, { sid: pat.cookie });
  const camp = await campOnFirstDay(t);
  const page = await t.open('/days-off/');
  await page.waitForSelector('#off-name');
  await page.fill('#off-name', 'Zoe');
  await page.dispatchEvent('#off-name', 'change');
  await page.locator('#off-days .sum-add').first().click();
  await page.waitForSelector('#off-days .sum-choose');
  const listed = page.locator('#off-days .sum-choose .sum-opts:not(.own-opts) .sum-opt').first();
  let picked = '';
  if (await listed.count()) { picked = flat(await listed.innerText()); await listed.click(); }
  else { await page.locator('#off-days .sum-choose .own-opts .sum-opt', { hasText: /home/i }).first().click(); picked = 'home'; }
  const plan = await until(pat, p => p.daysoff && p.daysoff.kids.find(k => k.name === 'Zoe' && Object.keys(k.d).length), 'Zoe’s day off');
  const [day, what] = Object.entries(plan.d)[0];
  ok(/^\d{4}-\d{2}-\d{2}$/.test(day), 'a date');
  if (picked === 'home') eq(what, 'home'); else ok(what !== 'home', 'a program: ' + what);
  includes(picked, camp.name, 'the camp posted for that day, first on its list'); eq(day, camp.day); eq(what, camp.id);
  eq(t.errors.length, 0, t.errors.join(' | '));
  await t.close();
});
