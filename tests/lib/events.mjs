// Made-up events (step B1; docs/events.md) for the tests' copy of the site: data/events.json there holds these and
// nothing of what the live file has. The hosts are real listings, the events are invented. Most are dated from the day
// the tests' site is built for; "later" is also ahead of this machine's own clock, which is the one the site's server
// goes by, so a test can have its manager change it.
import { TODAY } from './harness.mjs';

export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
export const plus = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const LATER = plus(today() > TODAY ? today() : TODAY, 20);

export const MADE = 'p:made-institute-sunday-sewing', PAC = 'p:philly-art-center-qv', COCO = 'p:coco-academy', MJ_CAMP = 'c:mister-johns-music-camp';
export const event = (n, over = {}) => ({
  id: 'b' + String(n).padStart(10, '0'), slug: `made-up-event-${n}`, host: PAC, title: `Made-up event ${n}`, kind: 'open-house', topics: ['art'],
  date: plus(TODAY, 5), start: '10:00', end: '12:00', place: { address: '514 Bainbridge St', ll: [39.94121, -75.1522] }, ages: 'All ages', cost: 'free', price: '', signup: 'none',
  link: '', note: '', from: 'form', status: 'live', posted: '2026-11-02', rev: 1, ...over });

export const OPEN = event(1, { slug: 'winter-open-house-philly-art-center-0001', title: 'Winter Open House', note: 'Meet the teachers & paint a tile.' });   // Saturday, November 14
export const NIGHT = event(2, { slug: 'parents-night-out-coco-academy-0002', host: COCO, title: 'Parents’ Night Out', kind: 'night-out', topics: ['stem', 'games'], date: plus(TODAY, 11), start: '17:00', end: '21:00',
  place: { name: 'The Bella Vista studio' }, ages: 'Ages 5 to 10', cost: 'paid', price: '$50 a child', signup: 'required', link: 'https://www.cocoacademyphl.com/night-out' });   // Friday, November 20, no place on the map
export const OFF = event(3, { slug: 'fall-recital-mister-johns-music-0003', host: MJ_CAMP, title: 'Fall Recital', kind: 'show', topics: ['music'], date: plus(TODAY, 19), start: '14:00', end: '', status: 'cancelled', rev: 2 });
export const PAUSED = event(4, { slug: 'paused-event-0004', title: 'A paused event', date: plus(TODAY, 26), status: 'paused' });
export const PAST = event(5, { slug: 'past-event-0005', title: 'An event gone by', date: plus(TODAY, -8) });
export const ONLINE = event(6, { slug: 'info-night-online-0006', title: 'Info Night Online', kind: 'info', date: plus(TODAY, 30), start: '19:00', end: '', place: { online: true }, ages: 'Grades K to 5' });
export const LATE = event(7, { slug: 'sewing-open-studio-made-institute-0007', host: MADE, title: 'Sewing Open Studio', kind: 'trial', date: LATER, start: '13:00', end: '15:00', place: { address: '4719 Pine St', ll: [39.94872, -75.2162] }, ages: 'Ages 8 and up' });
export const FIXTURES = [OPEN, NIGHT, OFF, PAUSED, PAST, ONLINE, LATE];
export const asFile = list => JSON.stringify({ events: list }, null, 2) + '\n';
