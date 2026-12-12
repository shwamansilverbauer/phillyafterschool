// What a page shows in a search result: a title short enough not to be cut in the middle of the site's name, and a
// description that ends where a sentence or a clause ends, not on a chopped word with "…" (Google printed the home
// page's "…hours, cost, pickup and…" as it was). The rules are in scripts/snippets.mjs; the pages are the tests' build.
import { test, ok, eq, includes, excludes } from '../lib/harness.mjs';
import { TITLE_MAX, DESC_MAX, withSiteName, firstFit, fitDescription } from '../../scripts/snippets.mjs';

test('a long description ends at a whole sentence, then at a colon or dash, then at a comma, and never inside brackets', () => {
  const s1 = 'Imagine That Philly: Morning care and after-school care run inside the school building. Runs at Nebinger and Coppin. Grades, hours, cost, registration and parent reviews.';
  eq(fitDescription(s1), 'Imagine That Philly: Morning care and after-school care run inside the school building. Runs at Nebinger and Coppin.', 'whole sentences');
  // "Dr." and "Jr." are not the ends of sentences; the colon is the last clean break that fits
  const s2 = '7 day camps listed for Dr. Martin Luther King Jr. Day, Monday, January 18, 2027, when Philadelphia district schools are closed: what each runs, where it is, ages, hours and cost.';
  eq(fitDescription(s2), '7 day camps listed for Dr. Martin Luther King Jr. Day, Monday, January 18, 2027, when Philadelphia district schools are closed.', 'a colon, past the abbreviations');
  // a comma that closes a hanging phrase ("with single-day") is passed over for the one before it
  const s3 = 'Allens Lane Art Center summer art camp: A new workshop, medium and theme each week, from painting and ceramics to improv and film, with time in the park and a Friday showcase.';
  eq(fitDescription(s3), 'Allens Lane Art Center summer art camp: A new workshop, medium and theme each week, from painting and ceramics to improv and film.', 'a comma');
  const s4 = 'School clubs and teams at MYA: Football, soccer, volleyball, basketball, baseball, softball and track teams, and the string, wind and concert bands and drumline MYA lists on its own site. Runs at MYA.';
  eq(fitDescription(s4), 'School clubs and teams at MYA: Football, soccer, volleyball, basketball, baseball, softball and track teams.', 'not at “, and the string”');
  const s5 = 'School clubs and teams at Stanton: Dance Club, African Drum Club (with Bainbridge House, which the school says has run drum and dance there for more than twenty years), chess and more.';
  const f5 = fitDescription(s5);
  excludes(f5, '(with Bainbridge House.', 'not cut inside the brackets');
  ok(f5.length <= DESC_MAX, 'it fits');
  // nothing clean says enough: a word cut, marked with "…"
  const s6 = 'The Schuylkill Center for Environmental Education: A 365-acre nature center in Roxborough with day-off camps for grades K–6 on most of the district’s days off this year and every year since the center first opened its doors.';
  const f6 = fitDescription(s6);
  ok(f6.endsWith('…') && f6.length <= DESC_MAX && !/\s…$/.test(f6), 'a word cut: ' + f6);
  eq(fitDescription('Short and whole.'), 'Short and whole.', 'a short one is left alone');
  eq(fitDescription('A summary that already ended in a full stop.. Runs at Locke.'), 'A summary that already ended in a full stop. Runs at Locke.', 'no double full stop');
});

test('a title gets the site’s name only when both fit in 60 characters', () => {
  eq(TITLE_MAX, 60);
  eq(withSiteName('Nebinger after-school programs and aftercare', 'Philly After School'), 'Nebinger after-school programs and aftercare');
  eq(withSiteName('Calendar & sharing', 'Philly After School'), 'Calendar & sharing | Philly After School');
  eq(firstFit('x'.repeat(61), 'y'.repeat(60), 'z'), 'y'.repeat(60), 'the first that fits');
  eq(firstFit('x'.repeat(61), 'y'.repeat(62)), 'y'.repeat(62), 'or the last');
});

test('the built pages: the home page’s title and description fit whole, no title is cut in the site’s name, every description fits, and the home page tells Google its name', async ({ site }) => {
  const home = site.read('index.html');
  const title = (home.match(/<title>([^<]*)<\/title>/) || [])[1];
  ok(title.startsWith('Philly After School: ') && title.length <= TITLE_MAX, 'home title: ' + title);
  const desc = (home.match(/<meta name="description" content="([^"]*)"/) || [])[1];
  ok(desc.length <= DESC_MAX && !desc.endsWith('…'), 'home description: ' + desc);
  includes(home, '"@type":"WebSite"'); includes(home, '"name":"Philly After School","alternateName":"PhillyAfterSchool"');
  for (const p of ['nebinger/index.html', 'summer-camps/index.html', 'day-camps/index.html', 'weekends/index.html', 'neighborhoods/bella-vista/index.html']) {
    const h = site.read(p), t = (h.match(/<title>([^<]*)<\/title>/) || [])[1], d = (h.match(/<meta name="description" content="([^"]*)"/) || [])[1];
    ok(!t.endsWith('| Philly After School') || t.length <= TITLE_MAX, `${p}: the site’s name only when it fits: ${t}`);
    ok(d.length <= DESC_MAX && !d.endsWith('…'), `${p}: ${d}`);
  }
});
