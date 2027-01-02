// Things the tests pick out of the site's own data, so they keep working as listings come and go.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, TODAY, Failure } from './harness.mjs';

const json = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8'));
export const programs = () => json('programs.json');
export const schools = () => json('schools.json');
export const camps = () => json('camps.json');
export const daysOff = () => json('days-off.json');
// A school on the citywide list that has no page yet: what "Ask for this school" is for.
// The build counts a City school as covered when a page has its street address (finderData in build.mjs), even when
// the page's id differs from the City's (a-l-fitzpatrick-school is covered by fitzpatrick's page): skip those too.
export function uncoveredSchool() {
  const street = a => String(a || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const pages = schools();
  const have = new Set(pages.map(s => s.id));
  const streets = new Set(pages.map(s => street(String(s.address || '').split(',')[0])));
  const all = json('all-schools.json').schools;
  const s = all.find(x => !have.has(x.id) && !streets.has(street(x.address)) && !/^(nebinger|meredith|coppin)$/.test(x.id));
  if (!s) throw new Failure('every school on the city list is covered');
  return s.id;
}
export const config = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8'));

// A program that picks up from (or runs at) a school, with the school: the ordinary weekday entry "program.school".
export function pickupPair(prefer = 'nebinger') {
  const list = programs();
  const p = list.find(x => x.schools && x.schools[prefer] && x.schools[prefer].relation !== 'nearby') || list.find(x => x.schools && Object.values(x.schools).some(s => s.relation !== 'nearby'));
  if (!p) throw new Failure('no program with a school in data/programs.json');
  const school = p.schools[prefer] ? prefer : Object.keys(p.schools).find(s => p.schools[s].relation !== 'nearby');
  return { program: p, school, entry: `${p.id}.${school}` };
}
// A program with named classes, and one of its classes.
export function classPair() {
  const p = programs().find(x => Array.isArray(x.offers) && x.offers.length && x.schools && Object.keys(x.schools).length);
  if (!p) throw new Failure('no program with classes and a school');
  return { program: p, school: Object.keys(p.schools)[0], cls: p.offers[0] };
}
// A program with Saturday or Sunday classes.
export function weekendProgram() {
  const p = programs().find(x => x.weekend && Array.isArray(x.weekend.days) && x.weekend.days.length);
  if (!p) throw new Failure('no program with weekend classes');
  return { program: p, day: p.weekend.days[0] };
}
// A program that runs day-off camps, whether or not it has a date posted now: a test that needs one ahead has dated().
export function dayOffProgram() {
  const p = programs().find(x => x.daysOff);
  if (!p) throw new Failure('no program with day-off camps');
  return p;
}
// Two listed camps, and the summer the camp list describes.
export function twoCamps() { const c = camps(); return { season: c.season, ids: c.camps.slice(0, 2).map(x => x.id) }; }
// District days off on or after the fixed day.
export const upcomingDaysOff = () => daysOff().days.filter(d => d.date >= TODAY).map(d => d.date);
export const schoolYearStart = () => parseInt(daysOff().schoolYear.slice(0, 4), 10);
// The fixed day and so many days on, as YYYY-MM-DD.
export const daysOn = n => new Date(Date.parse(TODAY + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
// Dates ahead for the tests that need them: the tests' site built once more, from a copy of its data with dates of the
// tests' own on real listings, beside whatever those have. Theirs go by, and the monthly check takes them out. `one` is an
// after-school program with a day its sign-ups open and a day its price goes up; `two`, which shares no school with it, has
// a last day to enroll; `camp` has an aid deadline and a day its sign-ups open; and two programs run a camp on the first
// day off. Each has an address, and none has an event. Gives back their ids, the sign-up calendar and the page of `one`
// (`pages`, for serve()) and the date emails' feed. One build for the whole run: it takes several seconds.
export const CALENDAR = 'sign-up-dates/index.html', FEED = 'data/alerts.json';
let withDates = null;
export function dated(site) {
  if (withDates) return withDates;
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-dated-')), file = f => path.join(work, 'data', f);
  try {
    fs.cpSync(site.copy, work, { recursive: true });
    const list = JSON.parse(fs.readFileSync(file('programs.json'), 'utf8')), summer = JSON.parse(fs.readFileSync(file('camps.json'), 'utf8'));
    const ids = p => Object.keys(p.schools || {}), at = x => /^\d+ [^;,]+$/.test(x.address || ''), page = p => `programs/${p.id}/index.html`;
    const fit = list.filter(p => ids(p).length && !p.scope && !p.clubs && !p.notPosted && at(p) && !site.read(page(p)).includes('data-follow-events'));
    const one = fit[0], two = fit.find(p => !ids(p).some(id => ids(one).includes(id))), camp = summer.camps.find(c => !c.program && at(c)), off = upcomingDaysOff()[0];
    one.register.dates = [{ date: daysOn(8), label: 'Winter sign-ups open', kind: 'open' }, { date: daysOn(15), label: 'Last day for the early-bird price', kind: 'early' }];
    two.register.dates = [{ date: daysOn(22), label: 'Last day to enroll for winter', kind: 'last' }];
    camp.dates = [{ date: daysOn(36), label: 'Financial aid applications due', kind: 'aid' }, { date: daysOn(64), label: 'Summer sign-ups open', kind: 'open' }];
    for (const p of list.filter(x => x.daysOff).slice(0, 2)) p.daysOff.dates = [...new Set([...p.daysOff.dates, off])].sort();
    fs.writeFileSync(file('programs.json'), JSON.stringify(list, null, 2) + '\n'); fs.writeFileSync(file('camps.json'), JSON.stringify(summer, null, 1) + '\n');
    const r = spawnSync('node', ['build.mjs'], { cwd: work, encoding: 'utf8', env: { ...process.env, PAS_TODAY: TODAY, PAS_NO_HISTORY: '1' }, maxBuffer: 64e6 });
    if (r.status !== 0) throw new Failure('the copy did not build: ' + ((r.stdout || '') + (r.stderr || '')).slice(-2000));
    const read = f => fs.readFileSync(path.join(work, 'dist', f), 'utf8');
    return withDates = { one: one.id, two: two.id, camp: camp.id, pages: { [CALENDAR]: read(CALENDAR), [page(one)]: read(page(one)) }, feed: read(FEED) };
  } finally { fs.rmSync(work, { recursive: true, force: true }); }
}
// Those pages in the place of the site's own, for one browser.
export async function serve(t, pages) {
  for (const [f, body] of Object.entries(pages)) await t.ctx.route(u => u.pathname === '/' + f.replace(/index\.html$/, ''), r => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body }));
}
// The Monday of the fixed day's week and the next, as YYYY-MM-DD.
export const monday = (offsetWeeks = 0) => { const d = new Date(TODAY + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) + offsetWeeks * 7); return d.toISOString().slice(0, 10); };
// An account holding a hidden test listing's claim, for a test that needs the listing's manager. A listing takes five
// claimants and earlier tests leave theirs, so once it is full this signs in (a fresh session) as one of the accounts
// already holding it that still gets the managers' emails. `made` says whether this call made the claim, so the test
// gives up only a claim of its own.
export async function holder(ctx, listing, email, first = 'Pat', last = 'Lee') {
  const c = ctx.api().as(email, first, last);
  const r = await c.post('claim_add', { listing });
  if (r.body && r.body.ok && r.body.status === 'ok') return Object.assign(c, { made: true });
  if (!r.body || r.body.error !== 'limit') throw new Failure(`claim_add ${listing} failed (${r.status}): ${r.text.slice(0, 200)}`);
  const row = ctx.site.sql(`SELECT u.email FROM claims c JOIN users u ON u.id = c.user_id WHERE c.listing = '${listing.replace(/'/g, '')}' AND c.status = 'ok' AND u.mgr_mail = 1 ORDER BY c.id LIMIT 1`)[0];
  if (!row) throw new Failure(`${listing} is full, and nobody holding it gets the managers' emails`);
  return Object.assign(ctx.api().as(row.email), { made: false });
}
