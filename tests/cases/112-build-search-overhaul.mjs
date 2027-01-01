// What a listing's page tells search engines (docs/search-and-analytics.md, "Being found by search engines"): a
// program's own name first in its title, then Philadelphia; pickup named only where a program picks up; nothing said
// twice; a neighborhood's title only what is there; a list's rows the opening of a long text, and never surer than the
// whole of it, which is on the listing's page; and no page that search engines can reach only from the sitemap.
import fs from 'node:fs';
import path from 'node:path';
import { test, ok, eq, deepEq, includes, excludes, ROOT } from '../lib/harness.mjs';
import { TITLE_MAX, DESC_MAX, firstSentences } from '../../scripts/snippets.mjs';

const plain = t => String(t || '').replace(/<(script|style|template)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const titleOf = h => plain((h.match(/<title>([^<]*)<\/title>/) || [])[1]);
const descOf = h => plain((h.match(/<meta name="description" content="([^"]*)"/) || [])[1]);
const h1Of = h => plain((h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1]);
const programs = (x => Array.isArray(x) ? x : x.programs)(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/programs.json'), 'utf8'))).filter(p => !p.hidden);
const pages = (site, dir) => fs.readdirSync(path.join(site.pub, dir), { withFileTypes: true }).filter(d => d.isDirectory() && fs.existsSync(path.join(site.pub, dir, d.name, 'index.html'))).map(d => d.name);

test('the opening of a long text: whole sentences that fit, never a cut one, and a short text as it is', () => {
  eq(firstSentences('Short.'), 'Short.');
  eq(firstSentences(''), '');
  eq(firstSentences('Full days from nine to three for grades K to 5. Bring lunch. Dates go up in the fall, a month at a time.', 65), 'Full days from nine to three for grades K to 5. Bring lunch.');
  eq(firstSentences(`${'Word '.repeat(40)}ends. Next one.`, 60), `${'Word '.repeat(40)}ends.`, 'a long first sentence is kept whole');
  eq(firstSentences(`Free. ${'Word '.repeat(40)}ends. Next one.`, 60), `Free. ${'Word '.repeat(40)}ends.`, 'a word or two on its own takes the next sentence with it');
  eq(firstSentences('Camp runs at Mt. Airy from 9 a.m. to 3 p.m. on days off. Bring lunch every day.', 60), 'Camp runs at Mt. Airy from 9 a.m. to 3 p.m. on days off.', 'an abbreviation isn’t the end of a sentence');
});

// What a listing says when it may not hold, in this file's own words rather than the rule's (UNSURE in
// scripts/snippets.mjs), so a rule cut short by mistake fails here. The test under it checks the rule knows every one of
// them, so a run's or a manager's new text can't stop a publish at the test after that: only a change to the code can.
const MAY_NOT_HOLD = ['on hold', 'until further notice', 'no longer', 'cancelled', 'postponed', 'tentative', 'registration is closed', 'registration is currently closed',
  'marked closed', 'may change', 'too few sign up', 'fully booked', 'sold out', 'waitlist', 'aren’t posted', 'weren’t posted', 'not posted', 'not been posted', 'not confirmed', 'doesn’t say',
  'doesn’t give', 'doesn’t print', 'no dates', 'so far', 'announced', 'in one place', 'dates here are', 'ask the center', 'so ask', 'or ask', 'call to', 'so call', 'or call', 'confirm', 'check with',
  'when we checked', 'when we read it', 'last year', 'last season', 'entered in', 'out of date'];
const mayNotHold = s => MAY_NOT_HOLD.some(w => new RegExp(`\\b${w}\\b`, 'i').test(s));

test('a short row never reads surer than the full text: a sentence that says it may not be running, or that what’s here is old or unconfirmed, stays; the rest is still left out', () => {
  // The two the review of #215 found, as they read on Dec 31, 2026 (here in full, so the test holds when the listings move on).
  const skate = ['Holiday and school-day-off skateboard camps for ages 7–13, all levels, at its West Philly indoor skatepark.',
    'On November 1 its camp page said “Camps are on hold until further notice. Registration is currently closed,” and no dates were listed (the Election Day camp it had posted is gone).',
    'When they run, the page gives 8:30 am to 3 pm, $130 a day or $230 for two days, with a $30 registration fee included.', 'Bring a skateboard, helmet and pads.'];
  eq(firstSentences(skate.join(' ')), `${skate[0]} ${skate[1]}`, 'on hold, with registration closed');
  const fishtown = 'The City’s listing has an “OST for Off Days” program here on School District days off, generally 8 am to 4 pm, for kindergarten to 4th grade, at $30 a day. It was entered in 2023, so call to ask which days it runs this year.';
  eq(firstSentences(fishtown), fishtown, 'an entry from 2023');
  // One of each other kind the listings had, after an opening that fills the row and a sentence that is left out.
  const opening = 'Full-day camps on days schools are closed, 9 am to 3 pm, for kindergarten to 6th grade, with art, games and time outdoors, in the big hall and yard.', plainly = 'Aftercare from 3 to 6 pm costs extra.';
  const row = s => firstSentences(`${opening} ${plainly} ${s} Snacks provided; bring lunch.`);
  for (const s of ['Camp dates had not been posted when we checked.', 'Dates and hours aren’t posted on the program page; ask the center.', 'Fall dates are posted so far.', 'Dates are announced during the year.',
    'The page lists no dates or prices for this school year, so ask the branch which days it will run.', 'The page gives December 31 as 9 to 4 in one place and 9 to 5 in another.', 'Its calendar marks camp days by school; the dates here are the district’s.',
    'Its page doesn’t print the year on the break dates.', 'Registration closes a week before each day, and a day is cancelled a week out if too few sign up.', 'Several sections were full with a waitlist when we checked.',
    'All three Saturday classes show as fully booked.', 'Both days are sold out.', 'Lessons are expected to begin in late November.', 'The dates are from 2025.', 'The page still describes last summer.', 'It isn\'t running this winter.'])
    eq(row(s), `${opening} ${s}`, s);
  for (const w of MAY_NOT_HOLD) includes(row(`The camp ${w} here.`), w, `the rule knows “${w}”`);
  // What is simply so is left to the listing's page: Josh approved the shorter rows.
  for (const s of ['It is $80 a day, or $1,120 for all 16 days, and financial aid is offered.', 'The price is not on its page.', 'Prices are on its sign-up page.', 'No camp on November 25 or Memorial Day.', 'It closes at 4 pm on December 23, and is closed Dec 24–25.',
    'Registration runs November 12 to December 15.', 'Sign-up closes 48 hours before each camp.', 'Its calendar posts the dates.', 'Players need full protective equipment.', 'These are full days.', 'There is no school pickup on those days.', 'Kids ask big questions and build a robot.'])
    eq(row(s), opening, s);
});

test('every listing: when its day-camp or weekend text says it may not hold, so does its row, on every page that has one', ({ site }) => {
  const byId = Object.fromEntries(programs.map(p => [p.id, p])), said = t => plain(t).split(/(?<=[.!?])\s+(?=[A-Z0-9“"‘(])/).filter(mayNotHold);
  let checked = 0;
  for (const p of programs) for (const t of [p.daysOff && p.daysOff.summary, p.weekend && p.weekend.summary].filter(Boolean))
    for (const s of said(t)) { checked++; includes(firstSentences(plain(t)), s, `${p.id}: its short text drops “${s}”`); }
  ok(checked > 0, 'some listing says so');
  // The rows as built: the lists (`listRow()`), and the weekend classes near a school not covered yet, a link to the
  // weekend list. A weekend-only listing's row on a list is its one-line description, never a cut summary.
  const rows = [], read = (page, h) => {
    for (const m of h.matchAll(/<a class="prow row-(off|weekend)" id="([^"]+)"[\s\S]*?<span class="what">([\s\S]*?)<\/span>/g)) if (m[1] === 'off' || (Object.keys(byId[m[2]].schools || {}).length && byId[m[2]].scope !== 'weekend')) rows.push([page, m[2], m[1], plain(m[3])]);
    for (const m of h.matchAll(/<a class="prow" href="[^"]*weekends\/(?:index\.html)?#([^"]+)"><h3>[\s\S]*?<span class="what">([\s\S]*?)<\/span>/g)) rows.push([page, m[1], 'weekend', plain(m[2])]);
  };
  for (const page of ['day-camps', 'weekends', 'summer-camps/free-and-low-cost']) read(page, site.read(`${page}/index.html`));
  for (const dir of ['schools', 'neighborhoods', 'types']) for (const id of pages(site, dir)) read(`${dir}/${id}`, site.read(`${dir}/${id}/index.html`));
  for (const [page, id, kind, text] of rows) for (const s of said(kind === 'off' ? byId[id].daysOff.summary : byId[id].weekend.summary)) includes(text, s, `${id} on ${page}/: its row drops “${s}”`);
  const on = (page, kind) => new Set(rows.filter(r => r[0].startsWith(page) && r[2] === kind).map(r => r[1]));
  deepEq(programs.filter(p => p.daysOff && !on('day-camps', 'off').has(p.id)).map(p => p.id), [], 'every day camp’s row was read');
  ok(on('weekends', 'weekend').size && on('schools/', 'weekend').size && on('neighborhoods/', 'off').size && on('summer-camps/', 'off').size, 'and the other pages’ rows');
});

test('every program: its name first in the title, then Philadelphia when there’s room; pickup only where it picks up; no name says a place twice; a description that fits and names the schools it picks up from', ({ site }) => {
  let withCity = 0, picks = 0, named = 0;
  for (const p of programs) {
    const h = site.read(`programs/${p.id}/index.html`), t = titleOf(h), d = descOf(h), n = h1Of(h), short = n.replace(/ \([^()]+\)$/, '');
    ok(t.startsWith(n) || t.startsWith(short), `${p.id}: the title starts with its name: ${t}`);
    ok(t.length <= TITLE_MAX || t === n || t === short, `${p.id}: longer than ${TITLE_MAX} only when the name alone is: ${t}`);
    const said = t.replace(n, '').replace(short, ''), pickup = Object.values(p.schools || {}).some(x => x.relation === 'pickup');
    if (/pickup/.test(said)) ok(pickup, `${p.id}: says pickup, and doesn’t pick up: ${t}`);
    if (/Phil(?:ly|adelphia)/.test(t)) withCity++;
    ok(!/ at ([^:,]+) at \1/.test(n), `${p.id}: the place once: ${n}`);
    ok(d.length <= DESC_MAX, `${p.id}: ${d}`);
    if (pickup) { picks++; if (/pick(?:s|ed)?[- ]?up/i.test(d)) named++; }
    if (!/id="rv-parents-|class="revlist/.test(h)) excludes(d, 'Parent reviews', `${p.id}: no reviews yet, so none promised`);
  }
  ok(withCity > programs.length * 0.75, `most titles name the city (${withCity} of ${programs.length})`);
  ok(named > picks * 0.85, `most programs that pick up say so in their description (${named} of ${picks})`);
  ok(titleOf(site.read('programs/coco-academy/index.html')).startsWith('CoCo Academy, Philadelphia: '), 'a name another city could have too');
  includes(descOf(site.read('programs/coco-academy/index.html')), 'Picks up from ');
});

test('camps: “summer camp” is said once; a neighborhood’s title promises weekend classes or camps only when its page has them', ({ site }) => {
  for (const id of pages(site, 'summer-camps')) {
    const t = titleOf(site.read(`summer-camps/${id}/index.html`));
    ok(!/summer\b.*\bcamps?:.*summer camp/i.test(t), `${id}: ${t}`);
    ok(t.length <= TITLE_MAX || !t.includes(': '), `${id}: ${t}`);
  }
  for (const id of pages(site, 'neighborhoods')) {
    const h = site.read(`neighborhoods/${id}/index.html`), t = titleOf(h);
    ok(t.length <= TITLE_MAX, t);
    if (/camps/.test(t)) ok(/id="list-(off|summer)"/.test(h), `${id}: camps in the title, none on the page`);
    if (/weekend/.test(t)) ok(h.includes('id="list-weekend"'), `${id}: weekend classes in the title, none on the page`);
  }
});

test('days off: every title fits, and goes by what parents type (“MLK Day”, “Spring break”), with the full name as the page’s heading', ({ site }) => {
  const days = pages(site, 'days-off'), titles = Object.fromEntries(days.map(id => [id, titleOf(site.read(`days-off/${id}/index.html`))]));
  for (const id of days) ok(titles[id].length <= TITLE_MAX, titles[id]);
  const mlk = days.find(id => id.startsWith('dr-martin-luther-king'));
  if (mlk) { ok(titles[mlk].startsWith('MLK Day 20'), titles[mlk]); includes(h1Of(site.read(`days-off/${mlk}/index.html`)), 'Martin Luther King'); }
  const spring = days.find(id => id.startsWith('spring-break'));
  if (spring) ok(/^Spring break camps in Philadelphia, .*20\d\d$/.test(titles[spring]), titles[spring]);
});

test('a row on a list opens a long day-camp summary; the listing’s own page has all of it', ({ site }) => {
  const html = site.read('day-camps/index.html'), row = id => plain(html.split(`<a class="prow row-off" id="${id}"`)[1].split('<span class="what">')[1].split('</span>')[0]);
  const long = programs.filter(p => p.daysOff && p.daysOff.summary && firstSentences(p.daysOff.summary) !== plain(p.daysOff.summary));
  ok(long.length > 5, 'there are long ones to check');
  for (const p of long) {
    const all = plain(p.daysOff.summary);
    eq(row(p.id), firstSentences(all), `${p.id}: the row is the opening and what may not hold, and nothing else`);
    ok(row(p.id).length < all.length, `${p.id}: the rest isn’t on the list`);
    includes(plain(site.read(`programs/${p.id}/index.html`)), all, `${p.id}: its own page has the whole text`);
  }
});

test('nothing is reachable only from the sitemap: the week-by-week camp chart, the closings page and schools not covered yet are linked from the pages beside them', ({ site }) => {
  includes(site.read('summer-camps/index.html'), 'href="../summer-camps/weeks/"');
  includes(site.read('day-camps/index.html'), 'href="../closures/"'); includes(site.read('days-off/index.html'), 'href="../closures/"');
  const ids = pages(site, 'schools'), html = Object.fromEntries(ids.map(id => [id, site.read(`schools/${id}/index.html`)]));
  const open = ids.filter(id => !/name="robots" content="[^"]*noindex/.test(html[id]) && html[id].includes('data-request-page'));
  ok(open.length > 50, 'schools not covered yet, in search');
  const linked = open.filter(id => ids.some(x => x !== id && html[x].includes(`schools/${id}/"`)));
  ok(linked.length > open.length * 0.9, `${linked.length} of ${open.length} are linked from another school’s page`);
  for (const id of ids) for (const m of (html[id].split('id="schools-by"')[1] || '').split('</section>')[0].matchAll(/schools\/([a-z0-9-]+)\/"/g)) ok(open.includes(m[1]), `${id} links to ${m[1]}, which is kept out of search`);
});

test('a program’s address in its structured data: street, town and state in their own fields, and both places of a program with two', ({ site }) => {
  const ld = JSON.parse(site.read('programs/coco-academy/index.html').match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'][0];
  deepEq(ld.address, { '@type': 'PostalAddress', streetAddress: '1001 Christian St', addressLocality: 'Philadelphia', addressRegion: 'PA', addressCountry: 'US' });
  eq(ld.location.length, 2); eq(ld.location[1].address.streetAddress, '615 S 3rd St');
});
