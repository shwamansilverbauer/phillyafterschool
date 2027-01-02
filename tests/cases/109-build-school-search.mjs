// Search on the school pages (step P9e; docs/search-and-analytics.md, "Search on school pages"), as the build makes it:
// the questions each school's page answers, only the ones its own data can, with the same words in its FAQPage markup;
// titles that say what the page has and fit; the links between a school, its neighborhood and its kinds of program; a
// summer camp's Event markup, and what never gets one; the lists that count a search that finds nothing; the privacy
// page's line and date. Then copies built with the switch off and on, with a made-up camp and made-up schools' data.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test, ok, eq, deepEq, includes, excludes, matches, ROOT, TODAY } from '../lib/harness.mjs';
import { programs, schools, daysOn, rebuilt } from '../lib/data.mjs';

const plainText = html => html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&#039;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const words = s => plainText(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();   // the page puts a list in bullets, the markup in a sentence
const title = html => /<title>([^<]*)<\/title>/.exec(html)[1].replace(/&amp;/g, '&');
const graph = html => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(m => { const j = JSON.parse(m[1]); return j['@graph'] || [j]; });
const faq = html => graph(html).find(x => x['@type'] === 'FAQPage');
const event = html => graph(html).find(x => x['@type'] === 'Event');
const items = html => Object.fromEntries([...html.matchAll(/<div class="qa-item" id="q-([a-z-]+)">([\s\S]*?)<\/div>/g)].map(m => [m[1], m[2]]));
const links = (html, id) => { const m = new RegExp(`<section class="section" id="${id}">([\\s\\S]*?)</section>`).exec(html); return m ? [...m[1].matchAll(/href="([^"]+)"/g)].map(x => x[1]) : null; };
const at = (id, rel) => programs().filter(p => p.schools?.[id]?.relation === rel);
const LINE = 'When you search a list and nothing matches, the words you typed are also sent to us';

test('school search (step P9e), on: every school’s page answers only what its data can, in the same words on the page and in its markup', ({ site }) => {
  for (const s of schools()) {
    const html = site.read(`${s.id}/index.html`), shown = items(html), f = faq(html);
    includes(html, 'href="#questions"', s.id); ok(html.indexOf('id="questions"') < html.indexOf('id="this-week"'), `${s.id}: above This week`);
    eq('dismissal' in shown, !!(s.dismissal || s.dismissalNote), `${s.id}: a dismissal question only with something to say`);
    ok('pickup' in shown && 'onsite' in shown, s.id);
    if (s.calendar) ok('day-off' in shown, `${s.id}: its own calendar`);
    deepEq(f.mainEntity.map(q => words(q.name)), Object.values(shown).map(h => words(/<h3>([\s\S]*?)<\/h3>/.exec(h)[1])), `${s.id}: the same questions in the same order`);
    const answers = Object.values(shown).map(h => words(h.replace(/<h3>[\s\S]*?<\/h3>/, '')));
    f.mainEntity.forEach((q, i) => { ok(q.acceptedAnswer.text.length > 10 && answers[i].startsWith(words(q.acceptedAnswer.text)), `${s.id}: ${q.name} ${q.acceptedAnswer.text} | ${answers[i]}`); excludes(q.acceptedAnswer.text, '{'); excludes(q.acceptedAnswer.text, 'undefined'); });
    if (s.dismissal) includes(f.mainEntity[0].acceptedAnswer.text, `lets out at ${s.dismissal}.`);
    const q = id => f.mainEntity[Object.keys(shown).indexOf(id)].acceptedAnswer.text;
    for (const [id, rel, none] of [['pickup', 'pickup', 'No program we’ve found says it picks up from'], ['onsite', 'onsite', 'We haven’t found one that runs at the school itself.']]) {
      const l = at(s.id, rel).filter(p => !p.hidden);
      if (l.length) for (const p of l) { includes(q(id), p.name, `${s.id}: ${id}`); includes(shown[id], `../programs/${p.id}/`); } else includes(q(id), none, `${s.id}: ${id}`);
    }
  }
});

test('school search, on: a school page’s title says only what the page has, fits a results page, and no two are the same', ({ site }) => {
  const seen = new Set();
  for (const s of schools()) {
    const t = title(site.read(`${s.id}/index.html`)), here = at(s.id, 'onsite').length, pick = at(s.id, 'pickup').length;
    ok(t.length <= 60, `${s.id}: ${t}`); includes(t, s.shortName); ok(!seen.has(t), `twice: ${t}`); seen.add(t);
    if (here) ok(t.startsWith(`After-school programs at ${s.shortName}`) || t.startsWith(`After-school programs and aftercare at ${s.shortName}`), t);
    else excludes(t, `at ${s.shortName}`, `${s.id}: nothing runs there`);
    if (!pick) ok(!/picks up/.test(t), `${s.id}: nobody picks up there: ${t}`);
  }
});

test('school search, on: a school links to its neighborhood and its kinds of program, a neighborhood to its kinds, a kind to its neighborhoods, each at its own address; the lists that count a search with no match are marked', ({ site }) => {
  const s = schools().find(x => x.id === 'nebinger') || schools()[0], from = links(site.read(`${s.id}/index.html`), 'keep-looking');
  const real = (list, base) => { for (const h of list) { excludes(h, '?'); excludes(h, '#'); ok(fs.existsSync(path.join(site.pub, base, h, 'index.html')), `${base}${h}`); } };
  real(from, s.id + '/'); const hood = from.find(h => h.startsWith('../neighborhoods/')), type = from.find(h => h.startsWith('../types/')); ok(hood && type, from.join(' '));
  const there = hood.replace('../', ''), kinds = links(site.read(`${there}index.html`), 'kinds-here'); real(kinds, there); ok(kinds.length && kinds.every(h => h.startsWith('../../types/')), kinds.join(' '));
  const kind = kinds[0].replace('../../', ''), hoods = links(site.read(`${kind}index.html`), 'type-hoods'); real(hoods, kind); includes(hoods, `../../${there}`, 'and back');
  const markOf = html => (/data-filters[^>]* data-leads="(\w+)"/.exec(html) || [])[1], mark = f => markOf(site.read(f));
  eq(mark(`${s.id}/index.html`), 'after'); eq(mark('programs/index.html'), 'after'); eq(mark('weekends/index.html'), 'weekend'); eq(mark('day-camps/index.html'), 'off'); eq(mark('summer-camps/index.html'), 'summer'); eq(mark(`${kind}index.html`), 'all');
  // (The sign-up calendar has its filters once a date is ahead: one of this test's own.)
  const CAL = 'sign-up-dates/index.html', dated = rebuilt(site, [CAL], data => { data.programs[0].register.dates = [{ date: daysOn(20), label: 'Winter sign-ups open', kind: 'open' }]; });
  for (const f of [CAL, 'bulletin/index.html']) { const html = dated[f] || site.read(f); includes(html, 'data-filters'); eq(markOf(html), undefined, f + ' isn’t a list of what the site has'); }
  includes(plainText(site.read('privacy/index.html')), LINE); includes(site.read('groups/api.php'), '"schoolSearch":true'); includes(site.read('edit/switches/index.php'), '"id":"schoolSearch"');
});

test('school search, on: the only Event on a camp’s or a program’s page is a whole summer camp, at a street address, with the day its sign-ups open still ahead', ({ site }) => {
  const pages = ['summer-camps', 'programs'].flatMap(d => fs.readdirSync(path.join(site.pub, d)).map(x => `${d}/${x}/index.html`)).filter(f => fs.existsSync(path.join(site.pub, f)));
  for (const f of pages) {
    const e = event(site.read(f)); if (!e) continue;
    matches(e.startDate, /^\d{4}-\d\d-\d\d$/); ok(e.startDate < e.endDate, `${f}: ${e.startDate} to ${e.endDate}`); ok(e.offers.validFrom > TODAY && e.offers.validFrom <= e.endDate, `${f}: opens ${e.offers.validFrom}`);
    for (const l of [].concat(e.location)) { matches(l.address.streetAddress, /^\d/, f); ok(l.address.addressLocality && l.address.addressRegion, f); }
    includes(e.name, e.startDate.slice(0, 4)); ok(e.description && e.url.startsWith('https://'), f);
  }
});

test('school search: off, the pages, titles, links, markup and privacy page are as they were; on, a made-up camp and schools with nothing posted show the rules', () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-search-'));
  try {
    for (const f of ['build.mjs', 'site.config.json', 'data', 'src', 'email', 'scripts']) fs.cpSync(path.join(ROOT, f), path.join(work, f), { recursive: true });
    const put = (f, change) => { const file = path.join(work, f), j = JSON.parse(fs.readFileSync(file, 'utf8')); change(j); fs.writeFileSync(file, JSON.stringify(j, null, 2)); };
    put('site.config.json', c => { c.privacyUpdated = '2026-01-02'; });
    let own = '', bare = '', camp = '', year = 0;
    put('data/schools.json', l => {
      const a = l.find(s => s.id === 'nebinger') || l[0], b = l.find(s => s.id !== a.id && !s.calendar && at(s.id, 'onsite').length); own = a.id; bare = b.id;
      a.dismissal = '3:01 pm'; delete a.dismissalNote; delete b.dismissal; delete b.dismissalNote;
    });
    put('data/camps.json', j => {
      const c = j.camps.find(x => !x.program && /^\d+ [^,;()]+$/.test(x.address || '') && !x.hidden); camp = c.id; year = 2027;
      Object.assign(c, { season: year, weeks: 'June 21 to August 13, 2027', weekly: 321, dates: [{ date: '2027-01-11', label: 'Sign-ups open for members', kind: 'open' }, { date: '2027-01-18', label: 'Sign-ups open to everyone', kind: 'open' }, { date: '2027-02-01', label: 'Made-up early price ends', kind: 'early' }] });
      delete c.runs; delete c.skips; delete c.told;
    });
    const build = on => {
      fs.writeFileSync(path.join(work, 'data/switches.json'), JSON.stringify({ requests: ['pickup'], datesNeedAccount: true, schoolSearch: on }));
      const r = spawnSync('node', ['build.mjs'], { cwd: work, encoding: 'utf8', env: { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1' }, maxBuffer: 64e6 }); eq(r.status, 0, (r.stdout || '') + (r.stderr || ''));
      return f => fs.readFileSync(path.join(work, 'dist', f), 'utf8');
    };
    let read = build(false), page = read(`${own}/index.html`); const s = schools().find(x => x.id === own);
    eq(title(page), `${s.shortName} after-school programs and aftercare`); for (const w of ['id="questions"', '#questions', 'keep-looking', 'data-leads']) excludes(page, w); eq(faq(page), undefined);
    excludes(read('types/music/index.html'), 'type-hoods'); excludes(read('summer-camps/index.html'), 'data-leads'); eq(event(read(`summer-camps/${camp}/index.html`)), undefined);
    excludes(plainText(read('privacy/index.html')), LINE); includes(plainText(read('privacy/index.html')), 'Last updated January 2, 2026'); includes(read('groups/api.php'), '"schoolSearch":false');

    read = build(true); page = read(`${own}/index.html`);
    eq(faq(page).mainEntity[0].acceptedAnswer.text, `${s.shortName} lets out at 3:01 pm.`); includes(plainText(read('privacy/index.html')), 'Last updated December 29, 2026', 'the date moves with the switch');
    ok(!('dismissal' in items(read(`${bare}/index.html`))), 'nothing posted, so nothing asked');
    const html = read(`summer-camps/${camp}/index.html`), e = event(html);
    eq(e.startDate, '2027-06-21'); eq(e.endDate, '2027-08-13'); eq(e.offers.validFrom, '2027-01-18', 'the day everyone can sign up, not members'); eq(String(e.offers.price), '321'); eq(e.offers.priceCurrency, 'USD');
    excludes(JSON.stringify(graph(html)), 'early price'); excludes(JSON.stringify(graph(html)), '2027-02-01', 'a date that needs an account stays out');
    // Without a street address, with its weeks still last summer's, or with sign-ups already open, there is no event.
    for (const [why, change] of [['no street address', c => { c.address = 'Somewhere in the park, Philadelphia'; }], ['no sign-up day ahead', c => { c.dates = c.dates.filter(d => d.kind !== 'open'); }]]) {
      const keep = fs.readFileSync(path.join(work, 'data/camps.json'), 'utf8'); put('data/camps.json', j => change(j.camps.find(x => x.id === camp)));
      eq(event(build(true)(`summer-camps/${camp}/index.html`)), undefined, why); fs.writeFileSync(path.join(work, 'data/camps.json'), keep);
    }
  } finally { fs.rmSync(work, { recursive: true, force: true }); }
}, { timeout: 170000 });
