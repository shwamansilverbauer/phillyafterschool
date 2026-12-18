// Camps just outside the city (December 2026): day camps within 15 miles of City Hall, in Pennsylvania or New Jersey,
// or farther with a bus that stops in Philadelphia; who stands behind a camp ("vouch") shown to parents; and the camp
// run's own lists (makers, sweeps). Built from a copy of the data with made-up camps added, so the real data is left alone.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test, ok, eq, includes, excludes, deepEq, ROOT, TODAY } from '../lib/harness.mjs';
import { streetAddresses, addressKey, townOf } from '../../scripts/addresses.mjs';

function buildWith(change) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-nearby-'));
  for (const f of ['build.mjs', 'site.config.json', 'data', 'src', 'email', 'scripts']) fs.cpSync(path.join(ROOT, f), path.join(work, f), { recursive: true });
  const file = path.join(work, 'data/camps.json'), geoFile = path.join(work, 'data/geo.json');
  const camps = JSON.parse(fs.readFileSync(file, 'utf8')), geo = JSON.parse(fs.readFileSync(geoFile, 'utf8'));
  change(camps, geo.places || geo);
  fs.writeFileSync(file, JSON.stringify(camps, null, 1) + '\n');
  fs.writeFileSync(geoFile, JSON.stringify(geo, null, 1) + '\n');
  const r = spawnSync('node', ['build.mjs'], { cwd: work, encoding: 'utf8', env: { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1' }, maxBuffer: 64e6 });
  return { work, ok: r.status === 0, out: (r.stdout || '') + (r.stderr || ''), read: p => fs.readFileSync(path.join(work, 'dist', p), 'utf8') };
}
const done = b => fs.rmSync(b.work, { recursive: true, force: true });
const camp = (id, o = {}) => ({
  id, name: 'Nearby Test ' + id, what: 'A day camp in the woods for kids.', types: ['daycamp'], ages: 'Ages 5 to 10', ageMin: 5, ageMax: 10,
  season: 2026, weeks: 'June 22 to August 14, 2026', hours: '9 am to 3:30 pm', cost: '$450 a week', weekly: 450, price: 'paid',
  address: '400 Harts Ln, Conshohocken, PA 19428', town: 'Conshohocken, PA', website: 'https://nearby-test.example/',
  sources: [{ label: 'Nearby Test', url: 'https://nearby-test.example/camp' }], checked: TODAY,
  check: { url: 'https://nearby-test.example/camp', how: 'fetch', look: 'The camp page.' }, ...o,
});
const placeAt = (places, address, pt) => { for (const a of streetAddresses(address)) places[addressKey(a)] = pt; };

test('addresses outside the city keep their town, so they never land on a Philadelphia street of the same name', async () => {
  deepEq(streetAddresses('2025 Harts Ln, Conshohocken, PA 19428'), ['2025 Harts Ln, Conshohocken, PA']);
  deepEq(streetAddresses('1 Main St, Haddonfield, New Jersey 08033'), ['1 Main St, Haddonfield, NJ']);
  eq(townOf('2025 Harts Ln, Conshohocken, PA'), 'Conshohocken, PA');
  // A Philadelphia address reads as it always did: no town, the same key as before.
  deepEq(streetAddresses('3500 Germantown Ave, Philadelphia, PA 19140'), ['3500 Germantown Ave']);
  eq(townOf('3500 Germantown Ave'), '');
  ok(addressKey('100 Main St, Moorestown, NJ') !== addressKey('100 Main St'), 'a Moorestown Main Street is not Manayunk’s');
});

test('a camp just outside the city builds: its town on the list and its page, “Outside Philadelphia”, who stands behind it, the disclaimer, and an area of its own in the filter', async () => {
  const b = buildWith((d, places) => {
    d.camps.push(camp('nearby-a', { vouch: { kind: 'nonprofit', ein: '231234567' } }));
    d.camps.push(camp('nearby-b', { address: '100 Kings Hwy, Cherry Hill, NJ 08034', town: 'Cherry Hill, NJ', vouch: { kind: 'guide', url: 'https://www.inquirer.com/life/summer-camps-2027.html' } }));
    placeAt(places, '400 Harts Ln, Conshohocken, PA', [40.0626, -75.2569]);   // 9.7 miles from City Hall
    placeAt(places, '100 Kings Hwy, Cherry Hill, NJ', [39.9348, -75.0307]);   // 7 miles
  });
  ok(b.ok, b.out.slice(-2000));
  const page = b.read('summer-camps/nearby-a/index.html');
  includes(page, '400 Harts Ln, Conshohocken, PA 19428');
  includes(page, 'Outside Philadelphia');
  includes(page, 'Backed by');
  includes(page, 'Run by a registered nonprofit');
  includes(page, 'ask any camp about its staff background checks');
  includes(page, 'near Philadelphia', 'its title says near Philadelphia, not in it');
  includes(b.read('summer-camps/nearby-b/index.html'), 'Written up by The Philadelphia Inquirer');
  includes(page, 'or a local newsroom that wrote about it');
  const list = b.read('summer-camps/index.html');
  includes(list, 'Pennsylvania suburbs');
  includes(list, 'New Jersey');
  includes(list, 'Conshohocken, PA');
  includes(list, 'data-hoods="pennsylvania-suburbs"');
  includes(b.read('summer-schedule/index.html'), '"hood":"Conshohocken, PA"', 'the summer planner shows its town');
  // A camp with nothing written in for who stands behind it shows no "Backed by" line.
  excludes(b.read('summer-camps/philly-art-center/index.html'), 'Backed by');
  done(b);
});

test('the build refuses a camp past 15 miles with no bus, a town its address doesn’t carry, a town-less outside address, neighborhoods on an outside camp, and a vouch in the wrong shape', async () => {
  // Lancaster, 60 miles out, no bus: refused. With a bus that stops in the city: listed.
  let b = buildWith((d, places) => { d.camps.push(camp('nearby-far', { address: '1 Main St, Lancaster, PA 17602', town: 'Lancaster, PA' })); placeAt(places, '1 Main St, Lancaster, PA', [40.0379, -76.3055]); });
  ok(!b.ok); includes(b.out, 'miles from City Hall, past the 15 the site reaches');
  done(b);
  b = buildWith((d, places) => { d.camps.push(camp('nearby-far', { address: '1 Main St, Lancaster, PA 17602', town: 'Lancaster, PA', bus: 'Buses stop at Broad and Oregon and at Wissahickon Transportation Center.' })); placeAt(places, '1 Main St, Lancaster, PA', [40.0379, -76.3055]); });
  ok(b.ok, b.out.slice(-1500));
  includes(b.read('summer-camps/nearby-far/index.html'), 'Bus from Philadelphia');
  done(b);
  b = buildWith(d => {
    d.camps.push(camp('nearby-c', { town: 'Ardmore, PA' }));   // its address says Conshohocken
    d.camps.push(camp('nearby-d', { town: undefined }));   // an outside address with no town
    d.camps.push(camp('nearby-e', { neighborhoods: ['Roxborough'] }));
    d.camps.push(camp('nearby-f', { vouch: { kind: 'nonprofit', ein: '12-345' } }));
    d.camps.push(camp('nearby-g', { vouch: { kind: 'school' } }));
    d.camps.push(camp('nearby-h', { vouch: { kind: 'guide', url: 'https://phillyfamily.com/directory/nearby-h/' } }));
    d.camps.push(camp('nearby-j', { vouch: { kind: 'since', since: 2015 } }));
    d.camps.push(camp('nearby-i', { vouch: { kind: 'friend' } }));
  });
  ok(!b.ok);
  includes(b.out, 'camp "nearby-c": write its address with the town');
  includes(b.out, 'camp "nearby-d": its address is in Conshohocken, PA: add "town"');
  includes(b.out, 'camp "nearby-e": a camp outside the city has no Philadelphia neighborhoods');
  includes(b.out, 'camp "nearby-f": a "nonprofit" vouch needs the organization\'s 9-digit EIN');
  includes(b.out, 'camp "nearby-g": a "school" vouch needs the url of the page that names the camp');
  includes(b.out, 'camp "nearby-h": a "guide" vouch is a page from one of these newsrooms: The Philadelphia Inquirer, Billy Penn, WHYY, Philadelphia Magazine');
  includes(b.out, 'camp "nearby-j": "vouch" needs a kind', 'the years a camp page has been up no longer count');
  includes(b.out, 'camp "nearby-i": "vouch" needs a kind');
  done(b);
});

test('a camp that asked to be listed ("travel") goes up a little past 15 miles, up to 25, and its page says it’s a drive; the build refuses it farther out, inside the city, or as anything but true', async () => {
  // Bensalem, 15.9 miles out: refused as an ordinary camp, listed with "travel".
  const bensalem = (d, places, o = {}) => { d.camps.push(camp('nearby-trip', { address: '3499 Street Rd, Bensalem, PA 19020', town: 'Bensalem, PA', ...o })); placeAt(places, '3499 Street Rd, Bensalem, PA', [40.124121, -74.962462]); };
  let b = buildWith((d, places) => bensalem(d, places));
  ok(!b.ok); includes(b.out, 'past the 15 the site reaches'); includes(b.out, 'when it asked to be listed itself ("travel")');
  done(b);
  b = buildWith((d, places) => bensalem(d, places, { travel: true }));
  ok(b.ok, b.out.slice(-1500));
  const page = b.read('summer-camps/nearby-trip/index.html');
  includes(page, 'Getting there');
  includes(page, 'About {miles} miles from City Hall', 'the line is editable wording');
  includes(page, '&quot;miles&quot;:16');
  includes(page, 'a drive from the city');
  includes(page, 'Outside Philadelphia');
  excludes(b.read('summer-camps/philly-art-center/index.html'), 'Getting there', 'an ordinary camp has no such line');
  done(b);
  // Lancaster, 60 miles out: too far even for a camp that asked. A city camp with "travel", or "travel": "yes": refused.
  b = buildWith((d, places) => {
    d.camps.push(camp('nearby-trip-far', { address: '1 Main St, Lancaster, PA 17602', town: 'Lancaster, PA', travel: true })); placeAt(places, '1 Main St, Lancaster, PA', [40.0379, -76.3055]);
    d.camps.push(camp('nearby-trip-city', { address: '1500 Market St', town: undefined, travel: true }));
    d.camps.push(camp('nearby-trip-yes', { travel: 'yes' }));
  });
  ok(!b.ok);
  includes(b.out, 'camp "nearby-trip-far": it is');
  includes(b.out, 'past the 25 a camp that asked to be listed ("travel") can be');
  includes(b.out, 'camp "nearby-trip-city": "travel" is only for a camp outside the city');
  includes(b.out, 'camp "nearby-trip-yes": "travel" is true');
  done(b);
});

test('the camp run’s lists: places that run camps and the sweeps that find them are checked, and never shown on the site', async () => {
  let sweepAt = -1;
  let b = buildWith(d => {
    sweepAt = d.sweeps.length;
    d.makers.push({ name: 'Bad Kind', kind: 'mall', website: 'https://bad.example/', town: 'Philadelphia', camp: null, checked: null });
    d.makers.push({ name: 'No Such Camp', kind: 'nature', website: 'https://nature.example/', town: 'Media, PA', camp: 'not-a-camp', checked: null });
    d.sweeps.push({ kind: 'arts', area: 'Bucks County, PA', done: 'last week' });
  });
  ok(!b.ok);
  includes(b.out, '(Bad Kind): "kind" is one of');
  includes(b.out, '(No Such Camp): camp "not-a-camp" is not in the list');
  includes(b.out, `sweeps[${sweepAt}]: needs a kind`);
  done(b);
  b = buildWith(() => {});
  ok(b.ok, b.out.slice(-1500));
  excludes(b.read('summer-camps/index.html'), 'The Miquon School', 'the list of places that run camps is the run’s, not the page’s');
  done(b);
});
