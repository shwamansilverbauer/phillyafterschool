#!/usr/bin/env node
// Once a day, tell Klaviyo which subscribers are due a "dates" email.
//
// The site builds data/alerts.json: every upcoming sign-up date and day off, each with the day it should be
// announced (its sendOn). This script reads that file and the people on the Klaviyo list, works out who is due
// what today, and records one "School dates" event per person. A flow in Klaviyo turns each event into an email.
//
//   node build.mjs && node scripts/send-alerts.mjs            send what is due
//   node scripts/send-alerts.mjs --dry-run                    count what would be sent, send nothing
//   node scripts/send-alerts.mjs --today 2026-11-01           pretend it is another day (use with --dry-run)
//   node scripts/send-alerts.mjs --any-time                   send even outside the morning window
//
// It needs two secrets from the environment and does nothing without them:
//   KLAVIYO_API_KEY   a private Klaviyo key (Events: full, Profiles: read, Lists: read)
//   ALERTS_TOKEN      a shared word the Klaviyo flow checks, so only this script can trigger its emails
// Email addresses are never printed: the log of this job is public.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = name => args.includes(name);
const value = name => { const i = args.indexOf(name); return i > -1 ? args[i + 1] : null; };
const DRY = flag('--dry-run');
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8'));
const KEY = process.env.KLAVIYO_API_KEY || '';
const TOKEN = process.env.ALERTS_TOKEN || '';
const API = (process.env.KLAVIYO_API || 'https://a.klaviyo.com').replace(/\/$/, '');
const REVISION = '2026-07-15';
const ZONE = 'America/New_York';
const CATCH_UP = 2;   // a missed morning is made up on either of the next two
const WINDOW = ['07:50', '11:50'];   // Philadelphia time. The job is started every hour because GitHub runs scheduled jobs late, sometimes by hours; only a run that lands in the morning sends.

const isoAdd = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const localDay = when => new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(when);
const shortDay = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });

// ----- events (step B3; docs/events.md, "Following events and adding them") -----
// Which of a person's event follows an event answers to: its host's, or a kind (or "all") near a neighborhood it is
// near. None when they stopped emails about its host's events, or about the whole listing (unless they follow that
// listing's events themselves). The same rule as event_fits() in src/server/groups-api.php.
export function eventFits(person, ev) {
  const mine = person.events || [], muted = person.muted || [];
  if (muted.includes('e:' + ev.host) || (muted.includes(ev.host) && !mine.includes(ev.host))) return [];
  return mine.filter(k => {
    if (k === ev.host) return true;
    const [type, hood] = k.split('@');
    return !!hood && (type === 'all' || ev.topics.includes(type)) && ev.hoods.includes(hood);
  });
}
// The feed with what programs have changed since the site was built ("events" in the public "claimed" request): a
// cancelled event says nothing more, one that moved carries its new day, time, place and price and its reminder moves
// with it, and one whose details may have changed says so. The Sunday email leaves out a weekend event that was
// cancelled or moved. The same rule as push_events() in src/server/groups-api.php.
export function withChanges(feed, changed) {
  if (!changed || !Object.keys(changed).length) return feed;
  const mail = feed.events || {}, alerts = [];
  for (let a of feed.alerts) {
    if (a.events) {
      const c = changed[a.events.id];
      if (c && c.x) continue;
      if (c && c.d && c.when) {
        a = { ...a };
        if (a.kind === 'event-soon' && c.d !== a.date) {
          const on = isoAdd(c.d, -(mail.remindDays || 3));
          if (on <= a.events.told) continue;
          a.sendOn = on; a.id = `ev-${a.events.id}-soon-${c.d}`;
        }
        const fill = t => String(t || '').replace(/\{(day|where|price)\}/g, (m, k) => k === 'day' ? shortDay(c.d).replace(',', '') : String(c[k] ?? ''));
        a.date = c.d; a.when = c.when; a.say = fill(a.events.say); a.text = fill(a.events.text);
      }
      if (c && c.m && mail.words?.maybe) a = { ...a, text: `${a.text} ${mail.words.maybe}`.trim() };
    } else if (a.kind === 'week' && (a.lines || []).some(l => l.ev && changed[l.ev])) {
      const keep = a.lines.filter(l => { const c = l.ev && changed[l.ev]; return !(c && (c.x || (c.when && c.when !== l.at))); });
      if (keep.length < a.lines.length) {
        const left = keep.some(l => l.ev && l.ev !== '*');
        if (!left && a.only) continue;
        const lines = left ? keep : keep.filter(l => !l.ev);
        a = { ...a, lines, first: '', text: lines.map(l => `${l.when}: ${l.what}.`).join(' ') };
      }
    }
    alerts.push(a);
  }
  return { ...feed, alerts };
}
// The feed with the program's own word on space (step C3; docs/requests.md, "What a program says about space"). An entry
// names the listings whose answer its text can end with ("space"); space is the site's public answer: each listing's
// last word ("s") and when it was said ("t"). An answer "days" old or less goes at the end with its day ("Spots open,
// said Dec 3."), by the listing's name where the entry is about more than one, and in the Sunday email's lines the
// same. A listing that hasn't said, or said it too long ago, adds nothing: the site never guesses. The same rule as
// push_space() in src/server/groups-api.php.
export function withSpace(feed, space, today) {
  const say = feed.space;
  if (!say || !say.words) return feed;
  const oldest = isoAdd(today, -(say.days || 14));
  const words = (list, named) => list.map(([key, name]) => {
    const s = (space || {})[key];
    if (!s || !say.words[s.s] || localDay(new Date(s.t * 1000)) < oldest) return '';
    const day = new Date(s.t * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: ZONE });
    return String(named || list.length > 1 ? say.words.named : say.words.one).replace(/\{(\w+)\}/g, (m, k) => ({ answer: say.words[s.s], day, listing: name })[k] ?? m).trim();
  }).filter(Boolean).join(' ');
  return { ...feed, alerts: feed.alerts.map(a => {
    if (a.kind === 'week' && (a.lines || []).some(l => l.space)) {
      let did = false;
      const lines = a.lines.map(({ space: list, named, ...l }) => { const w = list ? words(list, named) : ''; if (!w) return l; did = true; return { ...l, what: `${l.what.replace(/\.$/, '')}. ${w.replace(/\.$/, '')}` }; });
      return did ? { ...a, lines, text: lines.map(l => `${l.when}: ${l.what}.`).join(' ') } : { ...a, lines };
    }
    const w = a.space ? words(a.space) : '';
    return w ? { ...a, text: `${a.text} ${w}`.trim() } : a;
  }) };
}
// The feed with what's new at each school this month (step P9d; docs/emails.md, "New at your school"): the entries the
// site worked out (GET new_at), after everything else, so a date always comes first. Nothing when the feed doesn't have
// its words ("newAt"), and only entries in the shape the site makes, for a school in this feed.
export function withNew(feed, list) {
  if (!feed.newAt || !Array.isArray(list)) return feed;
  const day = /^\d{4}-\d{2}-\d{2}$/, text = x => typeof x === 'string';
  const ok = a => a && a.kind === 'new' && feed.schools.some(s => s.id === a.newAt) && day.test(a.sendOn) && day.test(a.expires) && a.id === `new-${a.newAt}-${a.sendOn}` && [a.title, a.when, a.url, a.button].every(text)
    && a.url.startsWith(feed.site + '/') && Array.isArray(a.lines) && a.lines.every(l => l && [l.when, l.what, l.of, l.n].every(text));
  return { ...feed, alerts: [...feed.alerts, ...list.filter(ok).map(a => ({ ...a, schools: [], programs: [] }))] };
}
// A school's news as one person is told it, or null: only for a school whose dates or Sunday email an account of theirs
// gets (an address with no account has no way to stop this alone, so it isn't sent it), unless they stopped it by
// itself; without the listings they stopped from an email; and "max" lines at most, the rest as a number. The same rule
// as newat_for() in src/server/groups-api.php.
export function newFor(person, a, feed) {
  const muted = person.muted || [], mine = [person.school, ...(person.schools || []), ...(person.weeks || [])];
  if (!feed.newAt || !person.stopCode || !mine.includes(a.newAt) || muted.includes('n:' + a.newAt)) return null;
  const all = a.lines.filter(l => !muted.includes(l.of)), more = all.length - feed.newAt.max, w = feed.newAt.words;
  if (!all.length) return null;
  const left = more > 0 ? [...all.slice(0, feed.newAt.max), { when: w.more, what: w.moreWhat.replace('{n}', more).replace('{school}', a.school).replace(/\.$/, '') }] : all;
  const names = [...new Set(all.map(l => l.n))];
  return { ...a, lines: left.map(({ when, what }) => ({ when, what })), text: left.map(l => `${l.when}: ${l.what}.`).join(' '),
    first: names.length > 2 ? `${names[0]} and ${names.length - 1} more` : names.join(' and ') };
}
// The words for one event follow, for "you're getting this because" and for its "Stop emails about ..." link.
function eventWords(key, feed, a, use) {
  const m = feed.events || {}, w = m.words || {}, [type, hood] = key.split('@');
  const t = hood ? (type === 'all' ? w[use + 'All'] : w[use + 'Near']) : w[use + 'Program'];
  return String(t || '').replace('{program}', a.events.by).replace('{kind}', (m.topics || {})[type] || type).replace('{hood}', (m.hoods || {})[hood] || '');
}

// ----- what is each person due? (no network; exported so it can be tested) -----
// Everyone gets each date once. Dates already announced when someone joins come in one "welcome" email the
// morning after they join; later dates come in that week's email.
// A person can have a school (its dates and every day off; "all" means every school), follow programs (that
// program's dates, camps and updates only), follow summer camps (that camp's sign-up dates and notes only), be
// waiting for a school to be added (one email when it is), or any mix of these.
// Someone can also follow events (step B3): one listing's ("p:<id>", "c:<id>"), or a kind near a neighborhood
// ("music@bella-vista", "all@bella-vista"), whatever else they follow.
export function dueFor(person, feed, today) {
  const follows = person.programs || [], camps = person.camps || [], waiting = person.waiting || [];
  // The schools someone hears about: the one a sign-up form set, and any an account follows. "all" is every school.
  const mine = [person.school, ...(person.schools || [])].filter(Boolean);
  const bySchool = a => mine.length > 0 && (mine.includes('all') ? a.schools.length > 0 : a.schools.includes('*') || a.schools.some(s => mine.includes(s)));
  // A follow narrowed to some parts of a program ("day camps only") hears only about those parts.
  const only = person.only || {};
  const byProgram = a => (a.programs || []).some(id => follows.includes(id) && (!only[id] || !a.part || only[id].includes(a.part)));
  const byCamp = a => (a.camps || []).some(id => camps.includes(id));
  const byWaiting = a => (a.waiting || []).some(id => waiting.includes(id));
  const byWeek = a => (a.weeks || []).some(id => (person.weeks || []).includes(id));   // "This week at your school", for those who turned it on
  // A listing someone stopped from an email is muted: nothing about it reaches them, even by way of a school they follow.
  const muted = person.muted || [];
  const isMuted = a => (a.programs || []).some(id => muted.includes('p:' + id)) || (a.camps || []).some(id => muted.includes('c:' + id));
  const byEvent = a => !!a.events && eventFits(person, a.events).length > 0;
  const news = feed.alerts.filter(a => a.kind === 'new' && a.expires >= today).map(a => newFor(person, a, feed)).filter(Boolean);   // what's new at a school (step P9d)
  const wanted = feed.alerts.filter(a => a.kind !== 'new' && (a.expires || a.date) >= today && !isMuted(a) && (bySchool(a) || byProgram(a) || byCamp(a) || byWaiting(a) || byWeek(a) || byEvent(a)));
  const got = new Set(wanted.map(a => a.id));
  const ahead = [...wanted.filter(a => !(a.within && got.has(a.within))), ...news];   // a day-off entry already names the camp
  // A sign-up date has up to three entries: the news, a reminder the day before ("-eve") and one on the day ("-day").
  // One email never carries two of them: the earliest kind that is due stands for the date. An event has two, the news
  // and a reminder ("-soon-<its day>"), and the same holds.
  const stage = a => a.kind === 'soon' || a.kind === 'event-soon' ? 1 : a.kind === 'today' ? 2 : 0, baseOf = a => a.id.replace(/-(eve|day|soon-\d{4}-\d{2}-\d{2})$/, '');
  const once = items => items.filter(a => !items.some(b => b !== a && baseOf(b) === baseOf(a) && stage(b) < stage(a)));
  const welcomeDay = isoAdd(person.joined, 1);
  const out = [];
  if (today >= welcomeDay && today <= isoAdd(welcomeDay, CATCH_UP)) {
    const items = once(ahead.filter(a => a.sendOn <= welcomeDay && a.kind !== 'new'));   // nothing is new to someone who joined yesterday
    if (items.length) out.push({ kind: 'welcome', id: 'welcome', items });
  }
  for (let n = CATCH_UP; n >= 0; n--) {
    const day = isoAdd(today, -n);
    if (day <= welcomeDay) continue;
    const items = once(ahead.filter(a => a.sendOn === day));
    if (items.length) out.push({ kind: 'weekly', id: 'weekly-' + day, items });
  }
  return out;
}

export function eventFor(person, due, feed) {
  const mine = [...new Set([person.school, ...(person.schools || [])].filter(Boolean))];
  const everySchool = mine.includes('all');
  const known = mine.map(id => feed.schools.find(s => s.id === id)).filter(Boolean);
  const school = !everySchool && known.length === 1 ? known[0] : null;   // one school: the email is about that school
  const schoolNames = known.length > 1 ? `${known.slice(0, -1).map(s => s.name).join(', ')} and ${known[known.length - 1].name}` : '';
  const followed = [
    ...(person.programs || []).map(id => (feed.programs || []).find(p => p.id === id)?.name),
    ...(person.camps || []).map(id => (feed.camps || []).find(c => c.id === id)?.name),
  ].filter(Boolean);
  // What's new at a school (step P9d) is one more part of whatever goes that morning: the rest reads as it would without
  // it, and the subject says it is there. An email with nothing else in it has words of its own, from the feed.
  const isNew = a => a.kind === 'new', dates = due.items.filter(a => !isNew(a)), onlyNew = !dates.length, nw = (feed.newAt || {}).words || {};
  const newNames = due.items.filter(isNew).map(a => a.school), newSchools = newNames.length > 1 ? `${newNames.slice(0, -1).join(', ')} and ${newNames[newNames.length - 1]}` : newNames[0] || '';
  const onlyAdded = !onlyNew && dates.every(a => a.kind === 'added');
  const onlyWeek = !onlyNew && dates.every(a => a.kind === 'week');
  const weekNames = (person.weeks || []).map(id => feed.schools.find(x => x.id === id)?.name).filter(Boolean);
  const names = followed.length > 3 ? `${followed.slice(0, 2).join(', ')} and ${followed.length - 2} more` : followed.length > 1 ? `${followed.slice(0, -1).join(', ')} and ${followed[followed.length - 1]}` : followed[0];
  const whose = school ? ` for ${school.name} families` : everySchool ? '' : schoolNames ? ` for ${schoolNames}` : followed.length === 1 ? ` at ${followed[0]}` : followed.length ? ' at the programs you asked about' : '';
  // The school-added email's wording comes from the feed (it is edited at /edit/emails/); the words here stand in
  // for a feed that predates that.
  const added = { heading: 'Your school is here', intro: 'The school you were waiting for has its own page now.', reason: 'you asked to be told when this school was added', ...(feed.added || {}) };
  // Events (step B3): their words come from the feed, edited at /edit/emails/. An email with nothing else in it says so.
  const isEvent = a => a.kind === 'event' || a.kind === 'event-soon', onlyEvents = !onlyNew && dates.every(isEvent), ew = (feed.events || {}).words || {};
  const whyEvents = [...new Set(due.items.filter(isEvent).flatMap(a => eventFits(person, a.events).map(k => eventWords(k, feed, a, 'why'))))].filter(Boolean);
  const whyEvent = whyEvents.length > 3 ? `${whyEvents.slice(0, 2).join(', ')} and ${whyEvents.length - 2} more` : whyEvents.length > 1 ? `${whyEvents.slice(0, -1).join(', ')} and ${whyEvents[whyEvents.length - 1]}` : whyEvents[0] || '';
  const reason = onlyNew ? (nw.reason || 'you get emails about {school}').replace('{school}', newSchools)
    : onlyAdded ? added.reason
    : onlyEvents && whyEvent ? whyEvent
    : onlyWeek && weekNames.length ? `you turned on “This week at ${weekNames.join(' and ')}” in your profile`
    : [school ? `you asked for ${school.name} dates` : everySchool ? 'you asked for dates for every school' : schoolNames ? `you asked for ${schoolNames} dates` : '', followed.length ? `you asked to hear about ${names}` : '', weekNames.length && due.items.some(a => a.kind === 'week') ? `you turned on “This week at ${weekNames.join(' and ')}”` : '', whyEvent].filter(Boolean).join(' and ') || 'you asked for dates';
  const first = due.items[0];
  // A sign-up date whose kind the feed words ("say", from the sign-up calendar) leads with those words:
  // "Tomorrow: last day for the early price at Camp X". Without them, as before: "Tomorrow: Camp X".
  const said = a => a.say && ['register', 'soon', 'today'].includes(a.kind) ? (a.kind === 'soon' ? 'Tomorrow: ' : a.kind === 'today' ? 'Today: ' : `${shortDay(a.date)}: `) + a.say : '';
  const lead = isNew(first) ? first.title + (first.first ? ': ' + first.first : '') : isEvent(first) ? first.say || first.title : said(first) ? said(first) : first.kind === 'week' ? first.title + (first.first ? ': ' + first.first : '') : first.kind === 'added' ? first.title : first.kind === 'soon' ? `Tomorrow: ${first.title}` : first.kind === 'today' ? `Today: ${first.title}` : first.kind === 'dayoff' ? `No school ${shortDay(first.date)} (${first.title.replace(/^No school: /, '')})` : first.kind === 'update' ? `${first.title}: an update` : first.kind === 'camp' ? `${first.title.replace(/: camp on a day off$/, '')} camp, ${shortDay(first.date)}` : `${shortDay(first.date)}: ${first.title}`;
  const more = onlyNew ? 0 : dates.length - 1;
  const subject = due.kind === 'welcome'
    ? `You’re on the list. Here’s what’s coming up${school ? ' for ' + school.name : followed.length === 1 && !mine.length ? ' at ' + followed[0] : ''}`
    : lead + (more ? `, plus ${more} more date${more > 1 ? 's' : ''}` : '') + (onlyNew ? (newNames.length > 1 ? `, and ${newNames.length - 1} more school${newNames.length > 2 ? 's' : ''}` : '') : newNames.length && nw.also ? `, ${nw.also}` : '');
  const line = a => a.kind === 'week' || isNew(a) ? a.text : a.kind === 'dayoff' || a.kind === 'camp' ? a.title : `${a.title}: ${a.text.replace(/\.$/, '')}`;
  // One link for each listing in this email, and for each school followed that put something in it: it stops that
  // one, and nothing else. Only an address whose follows are kept by an account has a code for the links.
  const stops = [];
  if (person.stopCode) {
    const add = (key, name) => { if (name && stops.length < 8 && !stops.some(x => x.key === key)) stops.push({ key, name, url: `${feed.site}/alerts/stop/#c=${person.stopCode}&k=${key}` }); };
    for (const a of due.items.filter(isNew)) add('n:' + a.newAt, (nw.stop || '“New at {school}”').replace('{school}', a.school));   // this alone, not the school; first, so a long email still has it
    for (const a of due.items) {
      for (const id of a.programs || []) add('p:' + id, (feed.programs || []).find(p => p.id === id)?.name);
      for (const id of a.camps || []) add('c:' + id, (feed.camps || []).find(c => c.id === id)?.name);
      for (const id of mine) if (id === 'all' ? a.schools.length : a.schools.includes('*') || a.schools.includes(id)) add('s:' + id, id === 'all' ? 'every school' : feed.schools.find(x => x.id === id)?.name);
      if (a.events) {   // the follow (or follows) that brought it, and then this one program's events
        for (const k of eventFits(person, a.events)) add('e:' + k, eventWords(k, feed, a, 'stop'));
        add('e:' + a.events.host, eventWords(a.events.host, feed, a, 'stop'));
      }
      for (const id of a.weeks || []) if ((person.weeks || []).includes(id)) add('w:' + id, feed.schools.find(x => x.id === id) ? `“This week at ${feed.schools.find(x => x.id === id).name}”` : '');
    }
  }
  return {
    token: TOKEN,
    kind: due.kind,
    subject,
    preview: due.kind === 'welcome' ? `${due.items.length} date${due.items.length > 1 ? 's' : ''} already on the calendar.` : due.items.map(line).join(' · ').slice(0, 160),
    heading: onlyNew ? (newNames.length > 1 && nw.heading) || first.title : onlyAdded ? added.heading : onlyEvents && due.kind !== 'welcome' ? (dates.every(a => a.kind === 'event') ? ew.headNew : dates.every(a => a.kind === 'event-soon') ? ew.headSoon : ew.headBoth) || first.title : onlyWeek ? (dates.length === 1 ? first.title : 'This week at your schools') : due.kind === 'welcome' ? 'You’re on the list' : dates.every(a => a.kind === 'today') ? 'Today' : dates.every(a => a.kind === 'soon') ? 'Tomorrow' : dates.every(a => a.kind === 'soon' || a.kind === 'today') ? 'Today and tomorrow' : dates.every(a => a.kind === 'register' || a.kind === 'update') ? 'Just posted' : 'Dates coming up',
    intro: onlyNew ? (nw.intro || '').replace('{school}', newSchools)
      : onlyAdded ? added.intro
      : onlyEvents ? (due.kind === 'welcome' ? ew.introWelcome : dates.every(a => a.kind === 'event') ? ew.introNew : dates.every(a => a.kind === 'event-soon') ? ew.introSoon : ew.introBoth) || ''
      : onlyWeek ? 'Here’s the week ahead: days off, the school’s own dates and sign-ups at the programs that serve it.'
      : due.kind === 'welcome'
      ? `Here is what’s already on the calendar${whose}. After this you’ll hear from us the morning after a sign-up date is posted, then the day before and the morning of, and on ${feed.sendDay} mornings ahead of a day off.`
      : dates.every(a => a.kind === 'today') ? `It’s today${whose}.` : dates.every(a => a.kind === 'soon') ? `A reminder: this is tomorrow${whose}.` : dates.every(a => a.kind === 'soon' || a.kind === 'today') ? `Reminders${whose}.` : dates.every(a => a.kind === 'register' || a.kind === 'update') ? `Just posted${whose}.${dates.every(a => a.kind === 'register' && isoAdd(a.sendOn, 1) < a.date) ? ' We’ll remind you the day before and that morning.' : ''}` : `Here’s what’s coming up${whose}.`,
    reason,
    school: school ? school.id : everySchool ? 'all' : '',
    programs: person.programs || [],
    camps: person.camps || [],
    school_name: school ? school.name : '',
    school_url: school ? `${feed.site}/${school.id}/?utm_source=klaviyo&utm_medium=email&utm_campaign=dates` : `${feed.site}/?utm_source=klaviyo&utm_medium=email&utm_campaign=dates`,
    dates: due.items.map(a => ({ when: a.when, title: a.title, text: a.text, lines: a.lines || [], url: a.url, button: a.button, kind: a.kind })),
    stops: stops.map(({ name, url }) => ({ name, url })),
    manage: `${feed.site}/account/#following`,
  };
}

// ----- what people have stopped -----
// The site keeps the last word on what someone has stopped following: a tap on "Stop emails about ..." in an email
// lands there, with no sign-in, and Klaviyo may not have been told. The site publishes a list of scrambled entries
// (a hash of the person's own stop code and the listing), which means nothing to anyone without the code. The code
// is on the person's Klaviyo profile, so this script can tell which of their follows to leave out.
const stopHash = (code, key) => createHash('sha256').update(code + '|' + key).digest('hex');
// Three kinds of entry: "<key>" (that follow was turned off), "mute|<key>" (stopped from an email: nothing about
// that listing, even by way of a school) and "*" (everything).
// The same list says which parts of a program a follow is for ("only|p:<id>|after,off"): the site writes one entry
// for the parts chosen, and this reads it back by trying each way of choosing some of the program's parts.
const subsets = parts => { const out = []; for (let m = 1; m < (1 << parts.length) - 1; m++) out.push(parts.filter((_, i) => m & (1 << i)).sort()); return out; };
export function withoutStopped(person, stopped, feed) {
  if (!person.stopCode || !stopped || !stopped.size) return person;
  const has = key => stopped.has(stopHash(person.stopCode, key));
  if (has('*')) return { ...person, school: '', schools: [], programs: [], camps: [], weeks: [], events: [], muted: [], only: {} };
  const off = key => has(key) || has('mute|' + key);
  const only = {};
  (person.programs || []).forEach(id => {
    const parts = (feed?.programs || []).find(x => x.id === id)?.parts || [];
    const chosen = subsets(parts).find(sub => has('only|p:' + id + '|' + sub.join(',')));
    if (chosen) only[id] = chosen;
  });
  return { ...person, only,
    school: person.school && off('s:' + person.school) ? '' : person.school,
    schools: (person.schools || []).filter(id => !off('s:' + id)),
    programs: (person.programs || []).filter(id => !off('p:' + id)),
    camps: (person.camps || []).filter(id => !off('c:' + id)),
    weeks: (person.weeks || []).filter(id => !off('w:' + id)),
    events: (person.events || []).filter(k => !off('e:' + k)),
    muted: [...(feed?.programs || []).map(x => 'p:' + x.id), ...(feed?.camps || []).map(x => 'c:' + x.id)].flatMap(key => feed?.events ? [key, 'e:' + key] : [key]).concat(feed?.newAt ? feed.schools.map(x => 'n:' + x.id) : []).filter(key => has('mute|' + key)) };
}
// An account can choose notifications on its phone instead of these emails. The site says so in the same list, as
// one more scrambled entry ("nomail"), and only while the account still has a device that can get them.
export const emailOff = (person, stopped) => !!(person.stopCode && stopped && stopped.has(stopHash(person.stopCode, 'nomail')));
// The day's totals for Emails out (step A2): how many people get an email this morning, and how many dates those
// emails carry between them. Only the emails that belong to today count (the welcome on its day, and today's own),
// not the ones a missed morning is made up by, which Klaviyo already sent and ignores. Numbers only, never who.
export function dayTotals(people, feed, today) {
  let emailed = 0;
  const dates = new Set();
  for (const person of people) {
    const mine = dueFor(person, feed, today).filter(d => d.id === 'weekly-' + today || (d.id === 'welcome' && isoAdd(person.joined, 1) === today));
    if (!mine.length) continue;
    emailed++;
    for (const d of mine) for (const a of d.items) dates.add(a.id);
  }
  return { people: emailed, dates: dates.size };
}
// The site sends the notifications itself, from what each account follows. This only asks it to, which is safe to do
// any number of times: each date is told to each account once. Counts come back, never who. With the day's totals
// (dayTotals, after the emails were recorded), the site keeps them for Emails out (step A2).
async function pushRun(site, dry, today, emails = null) {
  try {
    const r = await fetch((process.env.PAS_SITE_API || site + '/groups/api.php') + '?action=push_run', { method: 'POST', headers: { 'X-PAS': '1', 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(emails ? { dry, today, emails } : { dry, today }) });
    const d = await r.json();
    if (!d || d.ok !== true) throw new Error('the site answered ' + r.status);
    if (d.told) console.log(`New-account notes to the owner: ${d.told}.`);   // a count, never who
    if (d.queue) console.log(`The private queue: ${d.queue.state}${typeof d.queue.items === 'number' ? ', ' + d.queue.items + ' item(s)' : ''}${d.queue.why ? ', ' + d.queue.why : ''}${d.queue.told && d.queue.told.sent ? ', ' + d.queue.told.sent + ' sender(s) answered' : ''}.`);   // counts, never who
    if (d.offsite) console.log(`Copy off the host: ${d.offsite.state}${d.offsite.day ? ' (' + d.offsite.day + ')' : ''}${d.offsite.why ? ', ' + d.offsite.why : ''}.`);
    if (d.ran === false && !d.dry) return console.log(`Notifications: the site didn’t send any this time (${d.why || 'no reason given'}).`);
    console.log(dry ? `Notifications: ${d.people || 0} account(s) with a device would be told something today.` : `Notifications: ${d.people || 0} account(s) were due something, and ${d.sent || 0} notification(s) were delivered.`);
  } catch (err) {
    console.log(`Notifications: couldn’t ask the site to send them (${String(err.message || err).slice(0, 120)}). The emails are not affected; the next run asks again.`);
  }
}
async function stoppedList(site) {
  const url = (process.env.PAS_SITE_API || site + '/groups/api.php') + '?action=stopped';
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await fetch(url, { headers: { 'X-PAS': '1', accept: 'application/json' } });
      if (!r.ok) throw new Error('the site answered ' + r.status);
      const d = await r.json();
      if (!d || d.ok !== true || !Array.isArray(d.list)) throw new Error('the answer was not a list');
      return new Set(d.list.filter(h => typeof h === 'string' && /^[a-f0-9]{64}$/.test(h)));
    } catch (err) {
      // a blip at the host is not a reason to skip a morning: keep asking for a couple of minutes before giving up
      if (attempt >= 6) throw new Error(`Couldn’t read the list of stopped follows from the site (${err.message}). Nothing was sent, so nobody is emailed about something they stopped; the next run tries again.`);
      await new Promise(done => setTimeout(done, attempt * 5000));
    }
  }
}

// What programs have changed about their events since the site was built (step B3), and what each last said about space
// (step C3), from the site's own public answer. Only asked for when the feed has a use for either. If the site can't
// say, the emails go with what the build knew, and with nothing about space.
async function siteSays(feed) {
  if (!feed.events && !feed.space) return { events: {}, space: {} };
  const part = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  try {
    const r = await fetch((process.env.PAS_SITE_API || feed.site + '/groups/api.php') + '?action=claimed', { headers: { 'X-PAS': '1', accept: 'application/json' } });
    const d = await r.json();
    if (!r.ok || !d || d.ok !== true) throw new Error('the site answered ' + r.status);
    return { events: feed.events ? part(d.events) : {}, space: part(d.space) };
  } catch (err) {
    console.log(`Events and space: couldn’t ask the site what changed since it was built (${String(err.message || err).slice(0, 120)}). The emails say what the last build knew.`);
    return { events: {}, space: {} };
  }
}

// What's new at each school this month (step P9d), from the site: only it knows who has claimed what, and when a listing
// was first here. Asked for only when the feed carries the words for it, and a few times over, because it goes once a
// month. If the site still can't say, the morning's other emails go without it.
async function siteNew(feed, today) {
  if (!feed.newAt) return [];
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await fetch((process.env.PAS_SITE_API || feed.site + '/groups/api.php') + '?action=new_at&day=' + today, { headers: { 'X-PAS': '1', accept: 'application/json' } });
      const d = await r.json();
      if (!r.ok || !d || d.ok !== true || !Array.isArray(d.new)) throw new Error('the site answered ' + r.status);
      return d.new;
    } catch (err) {
      if (attempt >= 3) { console.log(`New at your school: couldn’t ask the site what’s new (${String(err.message || err).slice(0, 120)}). The other emails go without it.`); return []; }
      await new Promise(done => setTimeout(done, attempt * 2000));
    }
  }
}

// ----- Klaviyo -----
async function call(method, url, body) {
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(url, { method, headers: { Authorization: `Klaviyo-API-Key ${KEY}`, revision: REVISION, accept: 'application/vnd.api+json', ...(body ? { 'content-type': 'application/vnd.api+json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    if ((r.status === 429 || r.status >= 500) && attempt < 5) { await new Promise(done => setTimeout(done, (Number(r.headers.get('retry-after')) || attempt * 2) * 1000)); continue; }
    if (!r.ok) {
      const text = await r.text();
      let why = ''; try { why = JSON.parse(text).errors.map(e => e.detail).join(' | '); } catch { why = text.slice(0, 200); }
      throw new Error(`Klaviyo answered ${r.status} to ${method} ${new URL(url).pathname}: ${why}`);
    }
    return r.status === 204 || r.status === 202 ? null : r.json();
  }
}

async function subscribers(listId) {
  const people = [];
  let url = `${API}/api/lists/${encodeURIComponent(listId)}/profiles?page[size]=100&fields[profile]=email,properties,joined_group_at`;
  while (url) {
    const page = await call('GET', url);
    for (const p of page.data || []) {
      const a = p.attributes || {};
      if (!a.email) continue;
      const school = String(a.properties?.school || '').toLowerCase();
      const ids = key => [].concat(a.properties?.[key] || []).map(x => String(x).toLowerCase()).filter(x => /^[a-z0-9-]+$/.test(x));
      const events = [].concat(a.properties?.events || []).map(x => String(x).toLowerCase()).filter(x => /^([pc]:[a-z0-9-]+|[a-z-]+@[a-z0-9-]+)$/.test(x));   // events (step B3)
      const programs = ids('programs'), camps = ids('camps'), waiting = ids('waiting_schools'), followedSchools = ids('schools'), weeks = ids('weeks');
      // An address whose follows are kept by an account hears about exactly what the account follows, even when that is
      // nothing: it is never treated as "added some other way".
      const managed = a.properties?.follows_from_account === true;
      const stopCode = /^[a-f0-9]{32}$/.test(String(a.properties?.stop_code || '')) ? String(a.properties.stop_code) : '';
      // Someone who only asked about a program, a camp or a school that isn't covered yet hears about that and nothing
      // else. An address with none of these was added some other way: send it everything.
      const narrow = programs.length || camps.length || waiting.length || followedSchools.length || weeks.length || events.length || managed;
      people.push({ id: p.id, email: a.email, school: /^[a-z0-9-]+$/.test(school) ? school : narrow ? '' : 'all', schools: followedSchools, programs, camps, waiting, weeks, events, stopCode, joined: localDay(new Date(a.joined_group_at || Date.now())) });
    }
    url = page.links?.next || null;
    if (url && API !== 'https://a.klaviyo.com') url = url.replace('https://a.klaviyo.com', API);
  }
  return people;
}

async function main() {
  const feedFile = path.resolve(ROOT, value('--feed') || 'dist/data/alerts.json');
  if (!cfg.alerts?.listId) return console.log('No list is set in site.config.json (alerts.listId). Nothing to do.');
  if (!fs.existsSync(feedFile)) throw new Error(`There is no ${path.relative(ROOT, feedFile)}. Run "node build.mjs" first.`);
  let feed = JSON.parse(fs.readFileSync(feedFile, 'utf8'));
  const today = value('--today') || localDay(new Date());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) throw new Error('--today needs a date like 2026-11-01');
  console.log(`Today is ${today} in Philadelphia. The feed has ${feed.alerts.length} dates; emails go out on ${feed.sendDay}s.`);
  console.log(`Secrets found: KLAVIYO_API_KEY ${KEY ? 'yes' : 'NO'}, ALERTS_TOKEN ${TOKEN ? 'yes' : 'NO'}.`);   // never the values
  if (!KEY) return console.log('There is no KLAVIYO_API_KEY secret, so nothing was sent.');
  if (!TOKEN && !DRY) return console.log('There is no ALERTS_TOKEN secret, so nothing was sent.');
  const clock = new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
  if (!DRY && !flag('--any-time') && (clock < WINDOW[0] || clock >= WINDOW[1])) return console.log(`It is ${clock} in Philadelphia. Emails only go out between ${WINDOW[0]} and ${WINDOW[1]}, so nothing was sent.`);

  // The emails first, then the site is asked to send the morning's notifications, with the day's totals for Emails out
  // (step A2). It is asked whatever happened with Klaviyo, so the notifications never wait on it.
  let totals = null, failed = null;
  const { events: changed, space } = cfg.groups ? await siteSays(feed) : { events: {}, space: {} };
  if (Object.keys(changed).length) console.log(`${Object.keys(changed).length} event(s) changed since the site was built.`);
  feed = withNew(withSpace(withChanges(feed, changed), space, today), cfg.groups ? await siteNew(feed, today) : []);
  const fresh = feed.alerts.filter(a => a.kind === 'new' && a.sendOn <= today).length;
  if (fresh) console.log(`New at your school: ${fresh} school(s) have something new this month.`);
  try { totals = await recordEmails(feed, today); } catch (err) { failed = err; }
  if (cfg.groups) await pushRun(feed.site, DRY, today, totals);
  if (failed) throw failed;
  if (totals) console.log(`Today: ${totals.people} people emailed, ${totals.dates} date(s) between them, told to the site for Emails out.`);
}

// Who is due an email this morning, and one Klaviyo event for each (none in a dry run). Gives the day's totals, or
// null in a dry run.
async function recordEmails(feed, today) {
  const listed = await subscribers(cfg.alerts.listId);
  const stopped = cfg.groups ? await stoppedList(feed.site) : new Set();
  const noMail = listed.filter(p => emailOff(p, stopped)).length;
  if (noMail) console.log(`${noMail} subscriber(s) get notifications on a device instead of these emails, so they are left out below.`);
  const mailed = listed.filter(p => !emailOff(p, stopped));
  const people = mailed.map(p => withoutStopped(p, stopped, feed));
  const fewer = people.filter((p, i) => (p.muted || []).length || p.programs.length + p.camps.length + p.schools.length + p.events.length + (p.school ? 1 : 0) < mailed[i].programs.length + mailed[i].camps.length + mailed[i].schools.length + mailed[i].events.length + (mailed[i].school ? 1 : 0)).length;
  console.log(`${stopped.size - noMail} stopped follow(s) on the site’s list; ${fewer} subscriber(s) have something left out because of it.`);
  const bySchool = {};
  for (const p of people) bySchool[p.school || 'no school'] = (bySchool[p.school || 'no school'] || 0) + 1;
  console.log(`${people.length} subscriber(s): ${Object.entries(bySchool).map(([k, n]) => `${k} ${n}`).join(', ') || 'none yet'}. ${people.filter(p => p.programs.length).length} follow at least one program, ${people.filter(p => p.camps.length).length} at least one camp, ${people.filter(p => p.waiting.length).length} are waiting for a school${feed.events ? `, ${people.filter(p => p.events.length).length} follow events` : ''}.`);

  let sent = 0;
  const tally = {};
  for (const person of people) {
    for (const due of dueFor(person, feed, today)) {
      tally[due.id] = (tally[due.id] || 0) + 1;
      if (DRY) continue;
      await call('POST', `${API}/api/events`, { data: { type: 'event', attributes: {
        properties: eventFor(person, due, feed),
        metric: { data: { type: 'metric', attributes: { name: feed.metric } } },
        profile: { data: { type: 'profile', attributes: { email: person.email } } },
        unique_id: due.id,   // Klaviyo keeps the first event with this id per person, so a second run can't send twice
      } } });
      sent++;
    }
  }
  const lines = Object.entries(tally).map(([id, n]) => `${id}: ${n}`).join(', ');
  console.log(DRY ? `Dry run. Would record: ${lines || 'nothing today'}.` : `Recorded ${sent} event(s)${lines ? ` (${lines})` : ''}. Repeats of an email already sent are ignored by Klaviyo.`);
  return DRY ? null : dayTotals(people, feed, today);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(err => { console.error(String(err.message || err).replace(/[^\s@]+@[^\s@]+/g, '[address]')); process.exit(1); });
}
