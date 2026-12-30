// The pages in a browser: they load clean, the sign-up notice sits where it should, quiet pages call nobody,
// and signing in through the page works end to end.
import { test, ok, eq, deepEq, includes, excludes, matches, someone, codeIn, TODAY } from '../lib/harness.mjs';
import { schools, programs, daysOff, camps, weekendProgram, dayOffProgram } from '../lib/data.mjs';
const flat = s => s.replace(/\s+/g, ' ').trim();

const ANALYTICS = /googletagmanager|google-analytics|clarity\.ms|klaviyo/;

test('the home page loads without errors, the school finder finds a school, and analytics loads only there', async (ctx) => {
  const b = await ctx.browser();
  const t = await b.context(ctx.site);
  const page = await t.open('/');
  eq(t.errors.length, 0, 'no page errors: ' + t.errors.join(' | '));
  ok(t.outside.some(u => ANALYTICS.test(u)), 'the home page asked for the tag manager (a public page)');
  const s = schools()[0];
  await page.fill('#find-school', s.shortName.slice(0, 6));
  await page.waitForSelector('.finder-list li, .finder-list a', { timeout: 5000 });
  const hits = await page.locator('.finder-list').innerText();
  includes(hits, s.shortName, 'the finder lists the school');
  await t.close();
});

test('a school page, a program page, the camps and the weekend list load without errors', async (ctx) => {
  const b = await ctx.browser();
  const t = await b.context(ctx.site);
  const s = schools()[0], p = programs().find(x => Object.keys(x.schools || {}).includes(s.id)) || programs()[0];
  for (const rel of [`/${s.id}/`, `/programs/${p.id}/`, '/summer-camps/', '/weekends/', '/days-off/', '/privacy/']) {
    const page = await t.open(rel);
    eq(t.errors.length, 0, `${rel}: ${t.errors.join(' | ')}`);
    const h1 = await page.locator('h1').first().innerText();
    ok(h1.trim().length > 0, `${rel} has a heading`);
  }
  const school = await t.open(`/${s.id}/`);
  const cards = await school.locator('[data-search]').count();
  ok(cards > 0, 'the school page lists programs');
  await t.close();
});

test('the privacy page says what the account notice promises: encryption, no public page, co-parents', async (ctx) => {
  const b = await ctx.browser();
  const t = await b.context(ctx.site);
  const page = await t.open('/privacy/');
  const text = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  matches(text, /encrypted/i, 'encryption at rest');
  matches(text, /co-parent/i, 'co-parents');
  matches(text, /nothing is sold|never sold|not sold|don.t sell/i, 'nothing sold');
  await t.close();
});

test('the sign-up page: a line of fine print at the foot of the sign-in card opens how we use your info and your kids’ info', async (ctx) => {
  const b = await ctx.browser();
  const t = await b.context(ctx.site);
  const page = await t.open('/register/');
  await page.waitForSelector('#acct-notice:not([hidden])');
  const notice = page.locator('#acct-notice');
  const fine = (await notice.locator('.acct-fine').innerText()).replace(/\s+/g, ' ');
  includes(fine, 'Want to know how we use your and your kids’ data responsibly?');
  eq(await page.locator('#acct-data').isVisible(), false, 'the details wait in a popup');
  // It is inside the sign-in card, after the email form.
  const placed = await page.evaluate(() => {
    const n = document.getElementById('acct-notice'), card = n.closest('.signin'), form = card && card.querySelector('form.signin-row');
    return { inCard: !!card, afterForm: !!form && !!(form.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING) };
  });
  ok(placed.inCard, 'inside the sign-in card'); ok(placed.afterForm, 'under the email form');
  // "Click here!" opens it, with both parts and the link to who can see what; Esc closes it, and so does a tap outside.
  await notice.locator('[data-dialog="acct-data"]').click();
  await page.waitForSelector('#acct-data[open]');
  const text = (await page.locator('#acct-data').innerText()).replace(/\s+/g, ' ');
  includes(text, 'How we use your info:'); includes(text, 'How we use your kids’ info:'); includes(text, 'we don’t');
  includes(text, 'encrypted'); includes(text, 'no public link and no public page'); includes(text, 'Who can see what');
  matches(await page.locator('#acct-data a').first().getAttribute('href') || '', /privacy\/#groups$/, 'the link goes to "Who can see what"');
  await page.keyboard.press('Escape');
  eq(await page.locator('#acct-data').evaluate(d => d.open), false, 'Esc closes it');
  await notice.locator('[data-dialog="acct-data"]').click();
  await page.locator('#acct-data [data-dialog-close]').click();
  eq(await page.locator('#acct-data').evaluate(d => d.open), false, '“Got it” closes it');
  await notice.locator('[data-dialog="acct-data"]').click();
  await page.mouse.click(4, 4);
  eq(await page.locator('#acct-data').evaluate(d => d.open), false, 'a tap outside closes it');
  // Beside the heading: a few lines on what you get, and the example week.
  ok(await page.locator('.acct-gets li').count() >= 3, 'what a free account gets you');
  includes(await page.locator('.acct-hero-ex').innerText(), 'Sam’s week');
  // No intro line in the sign-in card here, and "Already have an account? Log in" sits under it, on the right.
  const side = await page.evaluate(() => {
    const login = document.getElementById('acct-login'), card = document.querySelector('.g-page .signin');
    return { text: (document.querySelector('.g-page') || {}).textContent || '', shown: !!login && !login.hidden && login.offsetParent !== null,
      inForm: !!login && !!login.closest('.acct-hero-form'), after: !!login && !!card && !!(card.compareDocumentPosition(login) & Node.DOCUMENT_POSITION_FOLLOWING) };
  });
  ok(!/One step for both/.test(side.text), 'no intro line on the sign-up page');
  ok(side.shown && side.inForm && side.after, 'the log-in line sits under the sign-in card');
  matches(await page.locator('#acct-login a').getAttribute('href') || '', /account\/$/, 'and goes to the log-in page');
  // The log-in page has the same example week beside its heading.
  const lp = await t.open('/account/');
  await lp.waitForSelector('.signin');
  includes(await lp.locator('.acct-hero-ex').innerText(), 'Sam’s week', 'the log-in page’s picture');
  includes(flat(await lp.locator('.signin-row button[type=submit]').first().innerText()), 'Email me a code', 'and its button stays');
  // Under Google's button, what Google passes on (its slot is there even when Google's script can't load), unless
  // that line has been taken off the page in the editor: then nothing shows there.
  const g = await page.evaluate(() => { const n = document.getElementById('acct-google'); return n ? { text: n.textContent.trim(), shown: !n.hidden, after: n.previousElementSibling && n.previousElementSibling.className } : null; });
  if (g && g.text) eq(g.after, 'g-google', 'the Google hint sits right under the Google button');
  else ok(!g || !g.shown, 'an empty Google hint stays hidden');
  eq(t.errors.length, 0, t.errors.join(' | '));
  await t.close();
});

test('signing in through the page: the code from the email lands a new account on "Finish your account"', async (ctx) => {
  const b = await ctx.browser();
  const t = await b.context(ctx.site);
  const page = await t.open('/register/');
  const email = someone('web');
  await page.fill('.signin input[type=email]', email);
  eq(flat(await page.locator('.signin-row button[type=submit]').first().innerText()), 'Create Free Account', 'the sign-up button');
  await page.click('.signin button:has-text("Create Free Account")');
  const m = await ctx.mail.waitFor(email, /sign-in/i);
  await page.waitForSelector('.signin-code:not([hidden]) input.code-input');
  await page.fill('.signin-code input.code-input', codeIn(m));
  await page.click('.signin-code button:has-text("Sign in")');
  await page.waitForURL(/\/profile\//, { timeout: 10000 });
  await page.waitForSelector('text=Finish your account');
  const text = (await page.locator('#account').innerText()).replace(/\s+/g, ' ');
  includes(text, email, 'signed in as the address');
  eq(t.errors.length, 0, t.errors.join(' | '));
  await t.close();
});

test('Account Features: a menu of its own for someone signed out, a page for each feature, About a plain link again', async (ctx) => {
  const b = await ctx.browser();
  const flat = x => x.replace(/\s+/g, ' ').trim();
  const t = await b.context(ctx.site);
  const home = await t.open('/');
  const menu = home.locator('header.sitebar details.nav-feat');
  eq(flat(await menu.locator('summary').innerText()), 'Account Features');
  const items = await menu.locator('a').evaluateAll(as => as.map(a => a.textContent.trim() + ' ' + a.getAttribute('href')));
  eq(items.join(' | '), 'All Account Features features/ | Calendar & Sharing features/calendar/ | Parent Portal features/parent-portal/ | Kids’ Playground features/kids-playground/');
  eq(await home.locator('header.sitebar details.menu[data-top$="about/"]').count(), 0, 'About is not a menu');
  eq(await home.locator('header.sitebar nav > a.nav-more[href$="about/"]').count(), 1, 'About is a link');
  includes(flat(await home.locator('footer .foot-cols').innerText()), 'ACCOUNT FEATURES');
  // The page that leads to all three, and each feature's own page with cards to the other two.
  const index = await t.open('/features/');
  eq(await index.locator('.feat > .feat-cards .feat-card').count(), 3);
  for (const [f, h1] of [['calendar', 'Calendar & sharing'], ['parent-portal', 'Parent Portal'], ['kids-playground', 'Kids’ Playground']]) {
    const page = await t.open(`/features/${f}/`);
    eq(flat(await page.locator('h1').innerText()).toLowerCase(), h1.toLowerCase(), f);
    eq(await page.locator('.feat-more .feat-card').count(), 2, f + ' leads to the other two');
    ok(await page.locator('a.btn[href*="register/"]').first().isVisible(), f + ' offers the account');
    eq(await page.locator('header.sitebar details.nav-feat.here').count(), 1, f + ': the menu shows where you are');
  }
  // Kids' Playground's page says nothing there is counted, so it runs no analytics either.
  const before = t.outside.length;
  const kc = await t.open('/features/kids-playground/');
  eq(t.outside.slice(before).filter(u => ANALYTICS.test(u)).length, 0, 'no analytics on the Kids’ Playground page');
  includes(flat(await kc.locator('#for-kids').innerText()), 'A PLAYGROUND JUST FOR YOU');
  eq(t.errors.length, 0, t.errors.join(' | '));
  await t.close();
  // Signed in, the Parent Portal and Kids' Playground buttons take its place.
  const pat = ctx.api().as(someone('feat'), 'Pat', 'Lee');
  const t2 = await b.context(ctx.site, { sid: pat.cookie });
  const p2 = await t2.open('/');
  ok(!(await p2.locator('header.sitebar details.nav-feat').isVisible()), 'no Account Features menu signed in');
  eq(t2.errors.length, 0, t2.errors.join(' | '));
  await t2.close();
});

test('each list starts with its question (the school, or a ZIP code that puts the closest first), and the week builder with the school', async (ctx) => {
  const b = await ctx.browser();
  const t = await b.context(ctx.site, { width: 390, height: 844, mobile: true });
  // After school: which school. Answered, it's one line, the list is narrowed, and it's "my school" from then on.
  let page = await t.open('/programs/');
  ok(await page.locator('.focus .focus-ask').isVisible(), 'the after-school list asks for the school');
  const everything = await page.locator('#count').innerText();
  const sid = await page.locator('#focus-pick option').nth(1).getAttribute('value');
  await page.selectOption('#focus-pick', sid);
  ok(await page.locator('.focus .focus-on').isVisible(), 'answered, the question is one line');
  matches(await page.locator('#count').innerText(), /works for /, 'and the list shows what works for that school');
  includes(await page.evaluate(() => localStorage.getItem('pas-my-school') || ''), `"id":"${sid}"`, 'kept as this device’s school');
  await page.reload();
  ok(await page.locator('.focus .focus-on').isVisible(), 'still answered after a reload');
  await page.locator('.focus-wide').click();
  ok(await page.locator('.focus .focus-ask').isVisible(), '"Every school" asks again');
  eq(await page.locator('#count').innerText(), everything, 'with the whole list back');
  // Day camps, a day off, weekend classes and summer camps: a ZIP code puts the closest first and hides nothing; one
  // ZIP code serves every list, and it stays in the browser.
  // Closest first inside each section (a list under headings keeps its headings, the one with the nearest place first).
  const closestFirst = async (what) => {
    const runs = await page.evaluate(() => {
      const by = new Map();
      for (const it of document.querySelectorAll('[data-item]:not([hidden])')) { const p = it.querySelector('.mi-pill'); if (!p) continue; if (!by.has(it.parentNode)) by.set(it.parentNode, []); by.get(it.parentNode).push(/Under/.test(p.textContent) ? 0 : parseFloat(p.textContent)); }
      return [...by.values()];
    });
    ok(runs.flat().length > 2, what + ': distances shown');
    for (const mi of runs) ok(mi.every((m, i) => i === 0 || m >= mi[i - 1]), what + ', closest first: ' + mi.join(', '));
    const firsts = runs.map(r => r[0]);
    ok(firsts.every((m, i) => i === 0 || m >= firsts[i - 1]), what + ', the section with the closest place first: ' + firsts.join(', '));
  };
  page = await t.open('/day-camps/');
  ok(await page.locator('.focus .focus-ask').isVisible(), 'the day-camp list asks for a ZIP code');
  const allCamps = await page.locator('#count').innerText();
  await page.fill('#focus-zip', '00000'); await page.locator('.focus form button[type=submit]').click();
  matches(await page.locator('.focus-say').innerText(), /isn’t one this site knows/, 'a ZIP code it doesn’t know is said plainly');
  await page.fill('#focus-zip', '19147'); await page.locator('.focus form button[type=submit]').click();
  includes(await page.locator('.focus-name').innerText(), '19147', 'answered with the ZIP code');
  eq(await page.locator('#count').innerText(), allCamps, 'nothing is filtered out, only put in order');
  await closestFirst('day camps');
  for (const u of ['/weekends/', '/summer-camps/']) {
    page = await t.open(u);
    ok(await page.locator('.focus .focus-on').isVisible(), u + ' already knows the ZIP code');
    includes(await page.locator('.focus-name').innerText(), '19147');
    await closestFirst(u);
  }
  ok(!t.outside.some(u => /19147/.test(u)), 'the ZIP code went nowhere');
  eq(t.errors.length, 0, 'no page errors: ' + t.errors.join(' | '));
  await t.close();
  // The week builder, signed in, with no school saved: it asks, then says where it starts from.
  const pat = ctx.api().as(someone('focus'), 'Pat', 'Lee');
  const t2 = await b.context(ctx.site, { sid: pat.cookie, width: 390, height: 844, mobile: true });
  page = await t2.open('/board/');
  await page.waitForSelector('#board-focus .focus-ask', { state: 'visible' });
  await page.selectOption('#board-focus-pick', schools()[0].id);
  ok(await page.locator('#board-focus .focus-on').isVisible(), 'the week builder starts from the school picked');
  includes(await page.locator('#board-focus .focus-name').innerText(), schools()[0].shortName);
  eq(await page.locator('#explore-school').inputValue(), schools()[0].id, 'and browsing starts there too');
  await t2.close();
});

test('the home page search: a tab for each part of the year, and a ZIP code or a neighborhood opens that list closest first', async (ctx) => {
  const b = await ctx.browser();
  const t = await b.context(ctx.site, { width: 390, height: 844, mobile: true });
  const trim = a => a.map(s => s.replace(/\s+/g, ' ').trim());
  const on = async pg => (await pg.locator('.hs-tab[aria-selected="true"]').innerText()).trim();
  let page = await t.open('/');
  // Four tabs above the box, After-School open: the school or program finder.
  eq(trim(await page.locator('.hs-tab').allInnerTexts()).join(' | '), 'After-School | Days Off | Summer Camps | Weekends', 'the tabs, in order');
  eq(await on(page), 'After-School', 'After-School opens first');
  ok(await page.locator('#find-school').isVisible(), 'with the school or program search');
  excludes(await page.locator('main').innerText(), 'When do you need coverage', 'the four tiles further down are gone: the tabs do their job');
  // The arrow keys move between tabs, and a tab is a tab to a screen reader.
  await page.locator('#hs-t-after').focus(); await page.keyboard.press('ArrowRight');
  eq(await on(page), 'Days Off', 'the right arrow moves to the next tab');
  eq(await page.locator('.hs-tabs').getAttribute('role'), 'tablist');
  // Summer Camps: a neighborhood picked from what's typed; the list opens with the closest first.
  await page.click('#hs-t-summer');
  ok(!(await page.locator('#find-school').isVisible()), 'the school box gives way to the ZIP code or neighborhood box');
  ok(await page.evaluate(() => (window.dataLayer || []).some(x => x.event === 'pas_hero_tab' && x.hero_tab === 'summer')), 'analytics hears which tab');
  await page.fill('#hs-q-summer', 'fish');
  await page.waitForSelector('#hs-q-summer-list:not([hidden])');
  const picks = trim(await page.locator('#hs-q-summer-list .place-hood b').allInnerTexts());
  eq(picks.filter(x => /fishtown/i.test(x)).length, 1, 'Fishtown is offered once: ' + picks.join(', '));
  await Promise.all([page.waitForURL(/\/summer-camps\/$/), page.locator('#hs-q-summer-list .place-hood').first().click()]);
  await page.waitForSelector('.focus .focus-on:not([hidden])');
  includes(await page.locator('.focus-name').innerText(), 'Fishtown', 'the summer list starts from the neighborhood');
  ok(await page.locator('[data-item] .mi-pill').count() > 2, 'with distances on the camps');
  // Back on the home page: the tab last used opens, with the place already in the box.
  page = await t.open('/');
  eq(await on(page), 'Summer Camps', 'the last tab used opens');
  includes(await page.inputValue('#hs-q-summer'), 'Fishtown', 'and the box remembers where');
  // Weekends with a ZIP code. One the site doesn't know is said plainly, and nothing moves.
  await page.click('#hs-t-weekend');
  await page.fill('#hs-q-weekend', '00000'); await page.click('#hs-p-weekend .hs-go');
  matches(await page.locator('#hs-p-weekend .hs-say').innerText(), /isn’t one this site knows/, 'an unknown ZIP code');
  await page.fill('#hs-q-weekend', 'qqqq'); await page.click('#hs-p-weekend .hs-go');
  await page.waitForFunction(() => document.querySelector('#hs-p-weekend .hs-say').textContent.length > 0);
  matches(await page.locator('#hs-p-weekend .hs-say').innerText(), /neighborhood or a weekend class this site knows/, 'neither a neighborhood nor a name');
  await page.fill('#hs-q-weekend', '19147');
  await Promise.all([page.waitForURL(/\/weekends\/$/), page.click('#hs-p-weekend .hs-go')]);
  await page.waitForSelector('.focus .focus-on:not([hidden])');
  includes(await page.locator('.focus-name').innerText(), '19147', 'the weekend list starts from the ZIP code');
  // Days Off: which day, the next one picked, or all of them for planning the year.
  page = await t.open('/');
  await page.click('#hs-t-off');
  const next = daysOff().days.find(d => (d.end || d.date) >= TODAY);
  matches(await page.locator('#hs-day option').first().innerText(), /All days off/, '"All days off" is in the list');
  includes(await page.locator('#hs-day option:checked').innerText(), next.name.replace(/\brecess\b/i, 'break'), 'the next day off is picked');
  includes(await page.locator('#hs-day').inputValue(), next.date, 'and leads to its own page');
  await page.selectOption('#hs-day', { index: 0 });
  await page.fill('#hs-q-off', 'south philly');
  await Promise.all([page.waitForURL(/\/day-camps\/$/), page.press('#hs-q-off', 'Enter')]);
  await page.waitForSelector('.focus .focus-on:not([hidden])');
  includes(await page.locator('.focus-name').innerText(), 'South Philadelphia', '"All days off" opens every day-off camp, closest first, from what people call it');
  // The list's own question takes a neighborhood too.
  await page.locator('.focus-change').click();
  await page.fill('#focus-zip', 'passyunk sq');
  await page.waitForSelector('#focus-zip-list:not([hidden])');
  await page.locator('#focus-zip-list button').first().click();
  includes(await page.locator('.focus-name').innerText(), 'Passyunk Square', 'picked from the list on the page');
  ok(!t.outside.some(u => /19147|fishtown|passyunk|philly/i.test(u)), 'where someone lives went nowhere');
  eq(t.errors.length, 0, 'no page errors: ' + t.errors.join(' | '));
  await t.close();
});

test('the home page search finds names on every tab: a camp or class opens its own page, and a name from another part of the year is still found', async (ctx) => {
  const b = await ctx.browser();
  const t = await b.context(ctx.site, { width: 390, height: 844, mobile: true });
  const words = s => s.toLowerCase().replace(/[’'.]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
  const holds = (name, typed) => words(typed).every(w => words(name).some(x => x.startsWith(w)));   // how the box matches a name
  // What analytics heard last, kept across the page change a pick makes.
  const listen = pg => pg.evaluate(() => { const d = window.dataLayer = window.dataLayer || []; const push = d.push; d.push = function (x) { try { if (x && x.event === 'pas_program_pick') sessionStorage.setItem('pick', JSON.stringify(x)); } catch (e) { /* no storage */ } return push.apply(d, arguments); }; });
  const heard = async pg => JSON.parse(await pg.evaluate(() => sessionStorage.getItem('pick') || 'null'));
  const C = camps().camps, own = C.find(c => !c.program), tied = C.find(c => c.program);
  // Summer Camps: a camp's name, picked from the list under the box, opens the camp's own page.
  let page = await t.open('/');
  await page.click('#hs-t-summer');
  includes(await page.getAttribute('#hs-q-summer', 'placeholder'), 'camp name', 'the box says names work');
  await listen(page);
  await page.fill('#hs-q-summer', own.name);
  const row = page.locator('#hs-q-summer-list a.place-name', { hasText: own.name }).first();
  await row.waitFor();
  includes(flat(await row.innerText()), 'Summer camp', 'labeled as a summer camp');
  await Promise.all([page.waitForURL(new RegExp(`/summer-camps/${own.id}/$`)), row.click()]);
  const pick = await heard(page);
  eq(pick && pick.camp_id, own.id, 'analytics hears which camp');
  eq(pick.hero_tab, 'summer'); eq(pick.method, 'home_search');
  // A camp that lives on its program's page leads there, to its Summer part.
  page = await t.open('/');
  await page.click('#hs-t-summer');
  await page.fill('#hs-q-summer', tied.name);
  const tiedRow = page.locator('#hs-q-summer-list a.place-name', { hasText: tied.name }).first();
  await tiedRow.waitFor();
  await Promise.all([page.waitForURL(new RegExp(`/programs/${tied.program}/#summer$`)), tiedRow.click()]);
  // Weekends: the name typed and sent (the keyboard's Go), with nothing picked, opens the first match: the class's
  // page, at Weekends.
  const wk = weekendProgram().program;
  page = await t.open('/');
  await page.click('#hs-t-weekend');
  await page.fill('#hs-q-weekend', wk.name);
  await Promise.all([page.waitForURL(new RegExp(`/programs/${wk.id}/#weekend$`)), page.press('#hs-q-weekend', 'Enter')]);
  // Days Off: the arrow keys reach a name, and Enter opens it, at Days off.
  const off = dayOffProgram();
  page = await t.open('/');
  await page.click('#hs-t-off');
  await page.fill('#hs-q-off', off.name);
  await page.locator('#hs-q-off-list a.place-name').first().waitFor();
  const offRows = (await page.locator('#hs-q-off-list li[role=option]').allInnerTexts()).map(flat);
  const at = offRows.findIndex(x => x.startsWith(off.name));
  ok(at > -1, 'the day-off camp is offered: ' + offRows.join(' | '));
  for (let i = 0; i <= at; i++) await page.keyboard.press('ArrowDown');
  await Promise.all([page.waitForURL(new RegExp(`/programs/${off.id}/#days-off$`)), page.keyboard.press('Enter')]);
  // A program with no weekend classes, typed on Weekends: no dead end. It's offered under a line saying so.
  const weekend = programs().filter(p => p.weekend);
  const other = programs().find(p => !p.weekend && !weekend.some(w => holds(w.name, p.name)) && words(p.name).length > 1);
  page = await t.open('/');
  await page.click('#hs-t-weekend');
  await page.fill('#hs-q-weekend', other.name);
  await page.locator('#hs-q-weekend-list .finder-note').waitFor();
  includes(await page.locator('#hs-q-weekend-list .finder-note').innerText(), 'No weekend class by that name');
  const otherRow = page.locator('#hs-q-weekend-list a.place-name', { hasText: other.name }).first();
  includes(flat(await otherRow.innerText()), 'Program', 'labeled as a program');
  eq(await otherRow.getAttribute('href'), `programs/${other.id}/`, 'and leads to its page');
  // A neighborhood still comes first, and nothing else is offered under it from another part of the year.
  await page.fill('#hs-q-weekend', 'fishtown');
  await page.locator('#hs-q-weekend-list .place-hood').first().waitFor();
  eq(await page.locator('#hs-q-weekend-list .finder-note').count(), 0, 'no "other programs" under a neighborhood');
  eq(t.errors.length, 0, 'no page errors: ' + t.errors.join(' | '));
  await t.close();
});

test('“Get the app”: on a phone the steps (or the browser’s own prompt), on a computer in the footer only, and not where a site can’t be installed', async (ctx) => {
  const b = await ctx.browser();
  const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
  const flat = s => s.replace(/\s+/g, ' ').trim();
  const t = await b.context(ctx.site, { mobile: true, userAgent: IPHONE });
  let page = await t.open('/');
  ok(await page.locator('.foot-app-btn').isVisible(), 'in the footer');
  await page.locator('.menu-btn').click();
  ok(await page.locator('.nav .nav-app').isVisible(), 'and in the menu, on a phone');
  await page.locator('.nav .nav-app').click();
  await page.waitForSelector('#getapp[open]');
  ok(await page.locator('#getapp [data-plat="ios"]').isVisible(), 'the iPhone steps');
  eq(await page.locator('#getapp [data-plat]:not([hidden])').count(), 1, 'and only those');
  includes(flat(await page.locator('#getapp').innerText()), 'Add to Home Screen');
  await page.locator('#getapp [data-dialog-close]').click();
  ok(!(await page.locator('#getapp').evaluate(d => d.open)), 'Got it closes it');
  eq(t.errors.length, 0, t.errors.join(' | '));
  await t.close();
  // A computer whose browser can install a site: the footer, not the menu. What such a browser offers differs from one
  // machine to the next (one has navigator.install(), another doesn't), so each case settles it before the page loads:
  // no install call, or one that works, or one that fails with the error named; and no prompt but one made up here.
  const computer = async (install = '') => {
    const t = await b.context(ctx.site, { width: 1280, height: 900 });
    await t.ctx.addInitScript(how => {
      window.asked = { install: 0, prompt: 0 };
      delete Navigator.prototype.install;
      if (how) Navigator.prototype.install = () => { window.asked.install++; return how === 'works' ? Promise.resolve({}) : Promise.reject(new DOMException('made up', how)); };
      if (!('onbeforeinstallprompt' in window)) window.onbeforeinstallprompt = null;
      window.addEventListener('beforeinstallprompt', e => { if (e.isTrusted) e.stopImmediatePropagation(); });   // the browser's own
    }, install);
    page = await t.open('/');
    eq(await page.evaluate(() => typeof navigator.install), install ? 'function' : 'undefined', 'the browser offers what the case says');
    ok(await page.locator('.foot-app-btn').isVisible(), 'in the footer on a computer');
    ok(!(await page.locator('.nav .nav-app').isVisible()), 'not in the menu bar');
    return t;
  };
  const steps = async () => { await page.waitForSelector('#getapp[open]', { timeout: 5000 }); ok(await page.locator('#getapp [data-plat="desktop"]').isVisible(), 'the computer’s steps'); };
  const added = async () => { await page.waitForFunction(() => (localStorage.getItem('pas-home') || '').includes('"off":1'), null, { timeout: 5000 }); ok(!(await page.locator('#getapp').evaluate(d => d.open)), 'and no steps'); };
  const asked = () => page.evaluate(() => window.asked);
  // No install call and no prompt: the steps for it.
  let t2 = await computer();
  await page.locator('.foot-app-btn').click();
  await steps();
  eq(t2.errors.length, 0, t2.errors.join(' | '));
  await t2.close();
  // An install call that works: the browser does the rest, and the device remembers it's added.
  t2 = await computer('works');
  await page.locator('.foot-app-btn').click();
  await added();
  deepEq(await asked(), { install: 1, prompt: 0 }, 'the install call, once');
  eq(t2.errors.length, 0, t2.errors.join(' | '));
  await t2.close();
  // One that fails for a reason of its own, not because the person said no (AbortError): the steps after all.
  t2 = await computer('DataError');
  await page.locator('.foot-app-btn').click();
  await steps();
  deepEq(await asked(), { install: 1, prompt: 0 }, 'after the install call');
  excludes(await page.evaluate(() => localStorage.getItem('pas-home') || ''), '"off":1', 'and not remembered as added');
  eq(t2.errors.length, 0, t2.errors.join(' | '));
  await t2.close();
  // The browser has offered its own prompt: the button opens that.
  t2 = await computer();
  await page.evaluate(() => window.dispatchEvent(Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: () => { window.asked.prompt++; return Promise.resolve(); }, userChoice: Promise.resolve({ outcome: 'accepted' }) })));
  await page.locator('.foot-app-btn').click();
  await added();
  deepEq(await asked(), { install: 0, prompt: 1 }, 'the prompt, once');
  eq(t2.errors.length, 0, t2.errors.join(' | '));
  await t2.close();
  // Firefox on a computer can't install a site: no button anywhere.
  const t3 = await b.context(ctx.site, { width: 1280, height: 900, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0' });
  page = await t3.open('/');
  eq(await page.locator('[data-getapp]:visible').count(), 0, 'nothing to install with');
  await t3.close();
});

test('a phone gets one “Put it on your home screen” card after something worth coming back to, never again after No thanks, and a computer never does', async (ctx) => {
  const b = await ctx.browser();
  const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
  const flat = s => s.replace(/\s+/g, ' ').trim();
  const sid = schools()[0].id;
  const t = await b.context(ctx.site, { mobile: true, userAgent: IPHONE });
  let page = await t.open('/' + sid + '/');
  await page.waitForTimeout(500);
  eq(await page.locator('#homecard').count(), 0, 'nothing before anything is done');
  await page.locator('[data-my-school]').first().click();   // saving the school is worth coming back to
  await page.waitForSelector('#homecard', { timeout: 8000 });
  const text = flat(await page.locator('#homecard').innerText());
  includes(text, 'Put Philly After School on your home screen'); includes(text, 'Add to Home Screen'); includes(text, 'notifications');
  await page.locator('#homecard .homecard-no').click();
  eq(await page.locator('#homecard').count(), 0, 'No thanks closes it');
  includes(await page.evaluate(() => localStorage.getItem('pas-home') || ''), '"off":1', 'and it is remembered');
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('[data-my-school]').first().click(); await page.locator('[data-my-school]').first().click();
  await page.waitForTimeout(3500);
  eq(await page.locator('#homecard').count(), 0, 'never again after No thanks');
  eq(t.errors.length, 0, t.errors.join(' | '));
  await t.close();
  // A computer: nothing, however much is saved.
  const t2 = await b.context(ctx.site);
  page = await t2.open('/' + sid + '/');
  await page.locator('[data-my-school]').first().click();
  await page.waitForTimeout(3500);
  eq(await page.locator('#homecard').count(), 0, 'no card on a computer');
  await t2.close();
});

test('quiet pages: signed in, the account and profile pages run no analytics, and the email list hears nothing about a child', async (ctx) => {
  const b = await ctx.browser();
  const pat = ctx.api().as(someone('quiet'), 'Pat', 'Lee');
  const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  await pat.okay('POST', 'week_save', { week: { name: 'Zelphina', now: Object.fromEntries(DAYS.map(d => [d, []])), next: Object.fromEntries(DAYS.map(d => [d, []])) } });
  await pat.okay('POST', 'kids_save', { kids: [{ n: 'Zelphina', g: '2' }, { n: 'Thaddeus', a: '9' }] });
  const t = await b.context(ctx.site, { sid: pat.cookie });
  for (const rel of ['/account/', '/profile/', '/account/#plans', '/kids-playground/', '/calendar/', '/to-do/']) {
    const page = await t.open(rel);
    if (rel.startsWith('/kids-playground')) await page.waitForSelector('#kc-app:not([hidden])');
    else if (rel.startsWith('/calendar') || rel.startsWith('/to-do')) await page.waitForFunction(() => { const w = document.querySelector('#year-wait, #todo-wait'); return !w || w.hidden; }, null, { timeout: 10000 });
    else await page.waitForSelector('#account .acct-tabs');
    await page.waitForTimeout(400);   // the list subscription goes out after the page is drawn
    const called = t.outside.filter(u => /googletagmanager|google-analytics|clarity\.ms|static\.klaviyo|klaviyo\.com\/onsite/.test(u));
    eq(called.length, 0, `${rel} ran analytics: ${called.join(', ')}`);
    // Nothing else leaves the page either (no fonts from Google, no outside scripts): only the adult's email-list
    // sign-up, which the account page sends once.
    const elsewhere = t.outside.filter(u => !/^https:\/\/a\.klaviyo\.com\/client\//.test(u));
    eq(elsewhere.length, 0, `${rel} asked another site for something: ${elsewhere.join(', ')}`);
    // The email list is told about the adult (that is what "news about the site" is), never about a child.
    for (const r of t.outside.filter(u => /a\.klaviyo\.com/.test(u))) {
      includes(r.body, pat.email, 'the list hears the adult’s address');
      excludes(r.body, 'Zelphina', 'nothing about a child'); excludes(r.body, 'Thaddeus');
    }
    const scripts = await page.evaluate(() => [...document.scripts].map(s => s.src).filter(Boolean));
    ok(!scripts.some(s => ANALYTICS.test(s)), `${rel} has an analytics script tag`);
    ok(!(await page.evaluate(() => Array.isArray(window.dataLayer) && window.dataLayer.length > 0)), `${rel} wrote to the data layer`);
  }
  eq(t.errors.length, 0, t.errors.join(' | '));
  await t.close();
});
