// What a listing's page tells search engines (docs/search-and-analytics.md, "Being found by search engines"): a
// program's own name first in its title, then Philadelphia; pickup named only where a program picks up; nothing said
// twice; a neighborhood's title only what is there; a list's rows the opening of a long text, with the whole of it on
// the listing's page; and no page that search engines can reach only from the sitemap.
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
  const html = site.read('day-camps/index.html'), row = id => plain('<a ' + html.split(`<a class="prow row-off" id="${id}"`)[1].split('</a>')[0]);
  const long = programs.filter(p => p.daysOff && p.daysOff.summary && firstSentences(p.daysOff.summary) !== p.daysOff.summary);
  ok(long.length > 5, 'there are long ones to check');
  for (const p of long) {
    const all = plain(p.daysOff.summary), rest = all.slice(firstSentences(all).length).trim();
    includes(row(p.id), firstSentences(all), `${p.id}: the opening is on the list`);
    excludes(row(p.id), rest, `${p.id}: the rest isn’t`);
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
