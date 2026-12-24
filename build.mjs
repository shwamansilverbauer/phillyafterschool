// Builds the static site into dist/ from the data files. No dependencies: `node build.mjs`.
// PREVIEW=1 writes to preview/ with explicit index.html links, for viewing without a web server.
// STAGING=1 writes the staging copy to staging/ (step S1 of the master plan; docs/staging.md).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { streetAddresses, addressKey, townOf } from './scripts/addresses.mjs';
import { TITLE_MAX, DESC_MAX, withSiteName, firstFit, fitDescription } from './scripts/snippets.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PREVIEW = process.env.PREVIEW === '1';
// A staging copy (step S1 of the master plan; docs/staging.md): the site as main has it, built for a private address
// with made-up people. site.config.staging.json is laid over site.config.json, every switch is on, no page loads
// anything from another site, and on the server every email, notification and commit goes to an outbox
// (src/server/staging.php). It is written to staging/, never dist/, so it can't be published to the live site.
const STAGING = process.env.STAGING === '1';
const OUT = path.join(ROOT, PREVIEW ? 'preview' : STAGING ? 'staging' : 'dist');
const readJson = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const cfg = readJson('site.config.json');
if (STAGING) {
  if (PREVIEW) { console.error('\nPREVIEW=1 and STAGING=1 are two different builds: set one of them.\n'); process.exit(1); }
  // An object in the staging file is merged into the same object here; anything else (a word, a list) replaces it.
  const lay = (to, from) => { for (const [k, v] of Object.entries(from)) { if (k === 'about') continue; if (v && typeof v === 'object' && !Array.isArray(v) && to[k] && typeof to[k] === 'object' && !Array.isArray(to[k])) lay(to[k], v); else to[k] = v; } };
  lay(cfg, readJson('site.config.staging.json'));
}
// Where the staging copy's password file is on its host (next to its own public folder, never in it): from the
// STAGING_PASSWORD_FILE variable the build is run with (an Actions variable, step S2), so neither the password nor the
// path is in the repository. Without it a staging copy's .htaccess turns everyone away.
const STAGING_PASSWORD_FILE = STAGING ? (process.env.STAGING_PASSWORD_FILE || '') : '';
if (STAGING_PASSWORD_FILE && !/^\/[A-Za-z0-9._\/-]*[A-Za-z0-9._-]$/.test(STAGING_PASSWORD_FILE)) { console.error('\nSTAGING_PASSWORD_FILE must be the full path of the password file on the host (letters, numbers, dots, dashes and slashes), such as /home/you/domains/staging.example.org/.htpasswd\n'); process.exit(1); }
if (STAGING && !STAGING_PASSWORD_FILE) console.log('Note: STAGING_PASSWORD_FILE isn\'t set, so this staging copy\'s .htaccess turns everyone away (docs/staging.md).');
// Staging's own address (step S2), from site.config.staging.json in every build: the admin home links to it beside its
// line on how staging's last build went. Empty when the file gives no https address of its own.
const STAGING_URL = (() => { try { const u = String(readJson('site.config.staging.json').siteUrl || '').replace(/\/+$/, ''); return /^https:\/\/[a-z0-9.-]+$/.test(u) ? u : ''; } catch { return ''; } })();
// ---------- switches: the features Josh turns on and off from /edit/switches/ ----------
// data/switches.json holds them, and the page changes it by one commit to main (the site then publishes again). Each
// key is laid over "groups" in site.config.json, so the code that reads cfg.groups reads the switch; a key that isn't
// in the file falls back to site.config.json. SWITCHES is what the page shows: one row per switch, in plain words. A
// new feature's switch gets a key in data/switches.json and a row here (docs/setup.md, "Switches").
//   key: the setting under "groups"; item: for a setting that is a list ("requests"), the one entry the row turns on
const SWITCHES = [
  { id: 'pickup', key: 'requests', item: 'pickup', name: 'Asks for pickup', part: 'Phase 14, Part 1',
    on: 'Families can ask a program to pick up from their school in one tap. A program’s managers see how many families asked, never who, and the family is told when the program adds the school. You see asks at unclaimed listings on Families asking.',
    off: 'No “Ask for pickup” button anywhere, no “Families asking” for managers, and nothing about asks is emailed. Asks already made are kept, and come back if you turn it on again.',
    cost: 'Nothing new: a few emails a day through Postmark at most.' },
  { id: 'firstFollow', key: 'firstFollow', name: 'The new account’s dates screen', part: 'Phase 14, Part 1',
    on: 'After “Finish your account”, one screen asks a new account whether it wants its school’s dates by email, with nothing ticked, and offers the Sunday email.',
    off: 'New accounts skip that screen. Nothing else changes.',
    cost: 'Nothing.' },
  { id: 'sponsored', key: 'sponsored', name: 'The Sponsored page', part: 'Step P7',
    on: 'The /sponsored/ page, linked from the menu bar and the footer: a labeled tile for each premium listing (paid through Stripe or made premium by hand; not a free program’s no-charge premium), in a new order on every visit. Camps from January 1 to April 30, after-school programs the rest of the year. Each premium listing’s tools get a Sponsored tile tab: its line, its tile, and how often it was seen and opened. Nothing paid shows anywhere else.',
    off: 'No page, no menu or footer link, and no tab. Premium is the same either way.',
    cost: 'Nothing.' },
  { id: 'readBack', key: 'readBack', name: 'Reading a manager’s update back to them', part: 'Step M1',
    on: 'When the queue run has read a manager’s written update into the listing’s fields, the manager is emailed to check it, with “That’s right” and “Not quite” (and the same two buttons at the top of their listing tools). “That’s right” from a claim at the program’s own domain puts it on the listing at the next hourly merge with nothing from you. An update nobody confirms in a few days, from any other claim, or with anything flagged comes to you on Updates to approve, with Apply.',
    off: 'No email to the manager and no buttons in their tools. The run still reads each update into fields, and every reading waits for you on Updates to approve, with Apply.',
    cost: 'Nothing new: one email through Postmark for each update a manager sends.' },
  { id: 'moreFields', key: 'moreFields', name: 'More of the listing in the manager’s own tools', part: 'Step M2',
    on: 'A claimed listing’s tools on /managers/ get more fields: its weekend classes (the days, each class’s times and ages, the sessions with their days off, the price), its sign-up dates and what each one is, its sign-up link, when next term’s sign-ups open, and the days its camps run when schools are closed. A claimed summer camp gets tools of its own: its weeks and weeks off, hours, early and late care, price and sign-up dates. From a claim made with an address at the program’s own website, each change goes on the listing at the next hourly merge with nothing from you. From any other claim, or when a word or a link needs a look, or when weekend classes are added to a listing that had none, it waits for you on Updates to approve, with Apply. A listing with weekend classes and no weekday program stops seeing the weekday boxes.',
    off: 'The tools have days, hours, price, grades and pickup schools only, as before, and a camp has “Send an update” only. What managers already changed stays on their listings.',
    cost: 'Nothing.' },
  { id: 'signupDates', key: 'signupDates', name: 'The sign-up calendar', part: 'Phase 14, Part 2',
    on: 'The /sign-up-dates/ page with every date ahead (starting from a parent’s school, with “On my plans”), the kind beside each date on listings, and the date emails worded by kind (“Tomorrow: last day for the early price at …”).',
    off: 'No page and no link to it, no label beside a date, and the emails read as they did before. The kinds stay in the data.',
    cost: 'Nothing.' },
  // School closings (step P8; docs/closures.md): one setting that lists what is on. "watch" reads the District's site and
  // tells only the owners; "families" is the public side, and runs the watch too.
  { id: 'closuresWatch', key: 'closures', item: 'watch', name: 'The closings watch, for you only', part: 'Step P8',
    on: 'The site reads the District’s news from 4:30 am to 10:30 pm on school months, and when it posts a closing, a late opening or an early dismissal (seen on two reads at least five minutes apart), it notifies you on your phone, with a way to take it back. Nothing is public and no family or program is told. /edit/closures/ shows what it read.',
    off: 'Nothing reads the District’s site. The dry run on /edit/closures/ still works.',
    cost: 'Nothing: one small request to the District’s site every ten minutes in those hours.' },
  { id: 'closures', key: 'closures', item: 'families', name: 'School closings for families and programs', part: 'Step P8',
    on: 'Everything the watch finds is public at once: the /closures/ page (the District’s words, then which programs are open), a strip on each affected school’s page, and an email or notification to each family that asked about its school. Every claimed program that serves an affected school gets “Are you open?” with three one-tap answers. Managers set their usual answers on /managers/, families ask on their account page and on the new account’s dates screen. You’re notified of each one, and can take it back from /edit/closures/, which sends a correction. It runs the watch too.',
    off: 'No page, no strip, no alerts, no roll call, and nothing about closings on /managers/ or the account page. Answers and requests already given are kept.',
    cost: 'Nothing new: emails through Postmark (one to each family that asked, one to each manager) on the few days the District closes.' },
  { id: 'events', key: 'events', name: 'Events from listings', part: 'Step B1',
    on: 'The people who run a claimed listing can post events on /managers/: an open house, a trial class, a show, a parents’ night out. One at a time for any claimed listing, up to 10 with paid premium (the “Events: up to 10” button on Claims, or a payment through Stripe). Each is checked by the site and read by the queue run; what they hold waits for you on Needs you and Updates to approve. An event gets a page of its own, shows on its program’s listing, and goes on the bulletin at /bulletin/, which stays out of the menu and out of Google until it has 10 events coming up.',
    off: 'No Events tab for managers, no event pages, no bulletin, and nothing about events anywhere. Events already posted are kept, and come back if you turn it on again.',
    cost: 'Nothing new: two emails to a manager for an event at most, through Postmark. The queue run reads up to 20 events each time.' },
  // Bringing events in from a page or a sheet (step B2; docs/events.md, "Bringing events in"). Only with "events" on.
  { id: 'eventsImport', key: 'eventsImport', name: 'Bring events in from a page or a sheet', part: 'Step B2',
    on: 'A paid premium listing’s manager can give the site its events page, which the queue run reads once a week, or a Google Sheet made from the template, which the site reads once a day. What is found waits under Events for the manager, who approves it all in one tap, or changes or skips any first; nothing is public before that. When the page or the sheet later says something else about an approved event, or no longer has it, the manager is asked. A page on another site waits for your one-time yes on Needs you. The sheet needs the Sheets API key and the template’s link in eventsSheet.',
    off: 'No “Bring in your events”: managers type their events in, as before. Pages and sheets already given are kept and not read, and what was found waits until it is on again.',
    cost: 'Nothing new each month: the Sheets API is free at this size, a few emails to managers through Postmark, and the queue run reads up to 5 pages each time.' },
  // The managers' page opening on the listing (step M3; docs/program-managers.md, "The managers page, opening on the
  // listing"). Step M4 puts premium inside it under the same switch.
  { id: 'listingPage', key: 'listingPage', name: 'The managers page opens on the listing', part: 'Step M3 and step M4',
    on: 'A program manager’s menu button is “Your listing” (“Your listings”, or “Claim your listing” before they have one), to /managers/ whether or not they pay, and on a phone it sits in the bar beside Menu. The page opens on the listing: its name, “What now?” with up to three things that need the manager (asks, an event to post, a sign-up date, a review) and the question about space, then the listing’s tools as parts of one page in place of tabs: Families asking, Your events, Photos and words, Days, hours and price, Who’s looking, Spread the word, and the foot. Someone with several listings sees one at a time, with their names as buttons. For a listing that isn’t premium, premium shows inside the page in place of a tab (step M4): a quiet spot in a part saying what it would add there, and “How families see you”, the listing as a family sees it, Now or With premium, with the price and “Turn on premium” under it only on With premium. One link hides all of it for that account. Nothing anyone could do before is gone, and nobody gains or loses anything.',
    off: 'The tabs on each listing’s box, the Premium tab, the strip of account tabs and the menu’s “Go premium” button, as before.',
    cost: 'Nothing.' },
  // Follow events, add them, see them (step B3; docs/events.md, "Following events and adding them"). Only with "events" on.
  { id: 'eventsFollow', key: 'eventsFollow', name: 'Follow events and add them to a calendar', part: 'Step B3',
    on: 'A listing with an event coming up has an “Events” tick in its follow box, and the bulletin has “Get events like these”: a kind of event, or every kind, near one neighborhood. Whoever follows one gets an email or a notification the morning after an event goes live and again three days before it, in the same one-a-morning email as their dates. Nobody who follows a listing today starts getting its events without ticking it. “Add to my calendar” on an event puts it on My kids’ calendar for someone signed in, for both co-parents, and they are told if it is cancelled or its date, time or place changes. The account gets “Coming up”, with the tabs Upcoming events and Upcoming notifications (what the site will send and which morning, for the next 30 days). A listing’s events and the bulletin have “Subscribe on my phone”, a calendar address that keeps itself up to date. The Sunday email and a school’s “This week” show up to three weekend events within a mile. It needs “Events” on.',
    off: 'None of that: no Events tick, no emails or notifications about events, and “Add to my calendar” saves a file for everyone, as before. What families follow and have added is kept, and works again when it is turned back on.',
    cost: 'Nothing. The emails go through Klaviyo in the morning’s one date email; a notice that an added event changed goes through Postmark, inside the emails already paid for.' },
  // The managers' page in a frame of its own (step M5; docs/program-managers.md, "The managers page in a frame of its
  // own"). Only with "listingPage" on.
  { id: 'listingFrame', key: 'listingFrame', name: 'The managers page in a frame of its own', part: 'Step M5',
    on: 'For someone with a claimed listing, /managers/ becomes a place of its own, like the admin section: a bar across the top (“Your listing”, “See your public page”, “View the site”, Parent Portal for a manager who is also a parent, and Sign out), a menu down the side in groups, and one part of the listing open beside it, starting with “What now?”. The public menu and the footer are gone from it. Someone with several listings has their names at the top of the side menu. On a phone the side menu is behind “Menu”, “What now?” comes first with the list of parts under it, and an open part has a way back. The address stays the same, so every link in an email still opens the right part. Someone signed out, or with no claim yet, sees the public page as before. What is in each part, the premium spots, the price and every email stay as they are. On a computer a part is now counted when it is opened, as on a phone, so the tab_… steps rise there. It needs “The managers page opens on the listing” on.',
    off: 'One long page under the site’s own menu: “What now?”, then every part as a card (a row on a phone), with “How families see you” beside them.',
    cost: 'Nothing.' },
  // "Get premium" in the managers' frame, and what premium includes as an item there (step M6; docs/program-managers.md,
  // "“Get premium”, and what premium includes"). Only with "listingFrame" on.
  { id: 'premiumCta', key: 'premiumCta', name: '“Get premium” in the managers’ frame', part: 'Step M6',
    on: 'For a listing that isn’t premium, the bar across the top of the managers’ frame gets one yellow button, “Get premium”, one tap from any part of the listing. It opens a new item, last in the side menu: “What you get with premium”, everything premium includes on one screen, each line opening the part where it lives, then the price, “Turn on premium” and “See how it looks on your listing”. A listing that has signed up and not paid yet sees “Finish signing up” on the button. A program that is free for families sees the same with no price, and without the ten events and the Sponsored tile, which its premium doesn’t come with. A premium listing has no button and no price: the item is “Your premium”, what it has and where to use each thing. A link to #premium opens the item in place of the preview. “Hide the premium extras on this page” takes the button and the item away with the rest. What premium includes, its price and how it is paid for stay as they are. It needs “The managers page in a frame of its own” on.',
    off: 'No button in the bar and no item for premium: it shows as a spot beside each thing it extends, and under “How families see you”, with the price in that one place.',
    cost: 'Nothing.' },
  // Who is in a group (step C10; docs/accounts.md, "Who's in a group").
  { id: 'groupWho', key: 'groupWho', name: 'Who’s in a group', part: 'Step C10',
    on: 'In a share group, a parent can always see who can see their child’s week. A group’s page, and the places where a week goes into one, say how many adults can see it and name them (first and last name, “made this group” or “viewing only”), with how many are invited and haven’t joined. Never an email address, and never whose child is whose. New members are told so before they join. People already in a group joined when the site said the others wouldn’t see their name, so each is asked once per group, “Show my name” or “Leave this group”, and until then is counted and not named. Everyone in a group is emailed when someone joins, at most once a group a day. A group holds 20 adults, counting invitations not used yet; a bigger one keeps everyone it has and can’t add more (Site numbers says how many are over). Turning this on emails nobody: Needs you then has one email to send to the people already in groups, when you’re ready. Thirty days after that, a group closes to anyone who hasn’t answered, until they do. A week shared with one person stays as it is.',
    off: 'Only the person who made a group sees who is in it and is told when someone joins, and a group takes 80 people, as before. Answers already given are kept, and nobody is shut out.',
    cost: 'Nothing new: emails through Postmark, inside the ones already paid for.' },
  { id: 'datesNeedAccount', key: 'datesNeedAccount', name: 'Sign-up dates need an account', part: 'Dec 2026',
    on: 'When sign-ups open stays open to everyone (it’s what parents search for). When an early price ends, when aid is due and the last day to enroll show only to someone signed in: on /sign-up-dates/, on every program and camp page, on a school’s list and in its “This week”. Signed out, each spot says what is posted (“When the price goes up is posted.”) with “Log in to see it” and “Create a free account”, which bring the person back to the same page. The Sign-up dates box on the home page shows only signed in. The pages stay in Google.',
    off: 'Everyone sees every date, as before, and the home page shows Sign-up dates to everyone. Date emails and update emails need an account (a follow) either way.',
    cost: 'Nothing.' },
];
const SWITCH_FILE = fs.existsSync(path.join(ROOT, 'data/switches.json')) ? readJson('data/switches.json') : {};
{
  const keys = [...new Set(SWITCHES.map(s => s.key))], bad = [];
  for (const [k, v] of Object.entries(SWITCH_FILE)) {
    if (k === 'about') continue;
    if (!keys.includes(k)) { bad.push(`"${k}" isn't a switch this build knows (it knows ${keys.map(x => `"${x}"`).join(', ')})`); continue; }
    const list = SWITCHES.some(s => s.key === k && s.item);
    if (list ? !(Array.isArray(v) && v.every(x => typeof x === 'string')) : typeof v !== 'boolean') { bad.push(`"${k}" must be ${list ? 'a list of words' : 'true or false'}`); continue; }
    if (cfg.groups && k in cfg.groups) console.log(`Note: "${k}" is set in both data/switches.json and site.config.json. The switches file wins: take it out of site.config.json.`);
    if (cfg.groups) cfg.groups[k] = v;
  }
  if (bad.length) { console.error(`\ndata/switches.json: ${bad.join('; ')}\n`); process.exit(1); }
}
// A staging copy turns every switch on, whatever data/switches.json says, and a switch that is a list gets every kind a
// row of SWITCHES names: staging is where a step is tried before its switch is turned on for families (rule 3).
if (STAGING && cfg.groups) for (const s of SWITCHES) cfg.groups[s.key] = s.item ? [...new Set(SWITCHES.filter(x => x.key === s.key).map(x => x.item))] : true;
// Each switch as the build sees it now (what the published site does), for the switches page.
const switchOn = s => { const v = cfg.groups ? cfg.groups[s.key] : undefined; return s.item ? Array.isArray(v) && v.includes(s.item) : v === true; };
const schools = readJson('data/schools.json');
const programs = readJson('data/programs.json');
const reviews = fs.existsSync(path.join(ROOT, 'data/reviews.json')) ? readJson('data/reviews.json') : [];
// Events from listings (step B1; docs/events.md): what program managers posted, one entry each, never removed.
const eventsFile = fs.existsSync(path.join(ROOT, 'data/events.json')) ? readJson('data/events.json') : { events: [] };
const cityList = fs.existsSync(path.join(ROOT, 'data/all-schools.json')) ? readJson('data/all-schools.json') : { schools: [] };
const daysOff = fs.existsSync(path.join(ROOT, 'data/days-off.json')) ? readJson('data/days-off.json') : null;
// Summer camps are their own list with their own file: nothing in it is tied to a school or to the after-school pages.
const campsFile = fs.existsSync(path.join(ROOT, 'data/camps.json')) ? readJson('data/camps.json') : null;
const summerCamps = campsFile?.camps || [];
// The QR code printed on the week card: a short address (/w) that .htaccess sends to the home page with campaign tags.
const cardQr = fs.existsSync(path.join(ROOT, 'data/card-qr.json')) ? readJson('data/card-qr.json') : null;

const GRADES = ['PK', 'K', '1', '2', '3', '4', '5', '6', '7', '8'];
// Ages, for weekend classes, day camps and summer camps, which go by age rather than grade: 3 to 13, then "14+".
const AGES = ['3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14'];
const AGE_TOP = 14;
const ageStep = n => String(Math.min(AGE_TOP, Math.max(3, Math.round(n))));
// The ages a grade range covers: pre-K is 4 and 5, kindergarten 5 and 6, grade n is n+5 and n+6.
const gradesToAges = g => g === null ? null : [...new Set(g.flatMap(x => { const a = x === 'PK' ? 4 : x === 'K' ? 5 : Number(x) + 5; return [ageStep(a), ageStep(a + 1)]; }))].sort((a, b) => a - b);
const agesBetween = (lo, hi) => { const out = []; for (let a = Math.max(3, Math.floor(lo)); a <= Math.min(AGE_TOP, hi); a++) out.push(String(a)); if (hi >= AGE_TOP && !out.includes(String(AGE_TOP))) out.push(String(AGE_TOP)); return out; };
const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri'];
const DAY_NAME = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
const REL = {
  onsite: { pill: 'At {s}', title: 'Runs at the school', blurb: 'No travel. Children stay in the building or on school grounds.' },
  pickup: { pill: 'Picks up from {s}', title: 'Picks up from {s}', blurb: 'Staff collect children at dismissal and walk or drive them to the program.' },
  nearby: { pill: 'Nearby, no pickup', title: 'Nearby, no pickup found', blurb: 'Close to the school, but you or your child would need to get there. Best suited to older children or as a second stop.' },
};
const HOW = ['online', 'phone', 'contact', 'school', 'none'];
// What a provider hasn't posted yet (docs/listings.md, "Edit a listing"): a listing can go up on the minimum (it's real,
// it runs something for school-age kids, where it is, how to reach it) and say plainly what it doesn't know. The
// program's managers fill these in once they claim it; the monthly check fills them in when the site posts them.
const NOT_POSTED = ['days', 'hours', 'cost', 'grades', 'pickup'];
const NOT_POSTED_LINE = 'Not posted yet, ask the program';
const notPosted = (p, f) => Array.isArray(p.notPosted) && p.notPosted.includes(f);
// Program types: what a family is shopping for. Each has a color and a small icon, used on filters and roster cards.
// A program can have several; the first one listed in data/programs.json is the one its roster card wears.
const TYPES = [
  { id: 'aftercare', label: 'Aftercare', color: '#0F4D90', icon: 'M12 3 3 11h2.5v9h5v-6h3v6h5v-9H21z' },
  { id: 'music', label: 'Music', color: '#6B3FA0', icon: 'M9 4v10.2A3.5 3.5 0 1 0 11 17V8h7V4z' },
  { id: 'theater', label: 'Theater', color: '#A3162E', icon: 'M4 3h16v8a8 8 0 0 1-16 0zM8.5 6.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm7 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM8.5 12a3.5 3.5 0 0 0 7 0z' },
  { id: 'art', label: 'Art & making', color: '#C2410C', icon: 'M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.9 1.8-1.8 0-.5-.2-.9-.5-1.2-.3-.3-.4-.7-.4-1.1 0-.9.7-1.7 1.7-1.7H17a4 4 0 0 0 4-4c0-4.5-4-8.2-9-8.2zM6.5 12a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3-4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3 4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z' },
  { id: 'movement', label: 'Sports & movement', color: '#1F7A3A', icon: 'M13 2 4 14h6l-1 8 9-12h-6z' },
  { id: 'stem', label: 'STEM', color: '#0E7C86', icon: 'M9 3h6v2h-1v4.6l5.2 8.6A1.8 1.8 0 0 1 17.7 21H6.3a1.8 1.8 0 0 1-1.5-2.8L10 9.6V5H9z' },
  { id: 'academics', label: 'Reading & homework', color: '#A16207', icon: 'M4 5a2 2 0 0 1 2-2h13v16H6.5a.5.5 0 0 0 0 1H19v2H6a2 2 0 0 1-2-2z' },
  { id: 'games', label: 'Games', color: '#B4237A', icon: 'M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zm2.5 4a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm7 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM12 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM8.5 14a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm7 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z' },
  { id: 'nature', label: 'Nature & outdoors', color: '#4D6B1F', icon: 'M5 21c0-7 4-13 14-16-1 9-5 14-11 15l3-7-4 8z' },
  { id: 'daycamp', label: 'All-round day camp', color: '#0B6E99', icon: 'M12 2 2 20h20zm0 5.5 5.6 10.5H13v-4h-2v4H6.4z' },
  { id: 'clubs', label: 'School clubs', color: '#2166B8', icon: 'M5 3h2v1h11l-2.5 4L18 12H7v9H5z' },
  { id: 'rec-center', label: 'Rec centers', color: '#3F6212', icon: 'M12 2 6 10h3l-4 6h6v5h2v-5h6l-4-6h3z' },
];
const TYPE = Object.fromEntries(TYPES.map(t => [t.id, t]));
// Themed weeks on the roster page: pick a school and a theme, and the page fills Monday to Friday at random from the
// programs of those types. A "mix" theme tries for a different kind of program each day. "words" also lets in any
// program with one of those keywords (the "keywords" list in data/programs.json), whatever its type, so a theme
// with no type of its own fills up as matching programs are listed. To add a theme, add a line.
const DICE = 'M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zm2.5 4a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm7 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM12 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM8.5 14a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm7 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z';
const THEMES = [
  { id: 'music', name: 'Music Prodigy', blurb: 'Music every day', types: ['music'] },
  { id: 'mathlete', name: 'Mathlete', blurb: 'STEM, chess and homework help', types: ['stem', 'games'], words: ['homework help', 'math'] },
  { id: 'davinci', name: 'The Da Vinci', blurb: 'Art, science and music', types: ['art', 'stem', 'music'], mix: true },
  { id: 'move', name: 'Move It or Lose It', blurb: 'On their feet all week', types: ['movement'] },
  { id: 'crafts', name: 'Glitter and Glue', blurb: 'Arts and crafts all week', types: ['art'] },
  { id: 'bookworm', name: 'Bookworm', blurb: 'Reading, writing and the library', types: ['academics'] },
  { id: 'fun', name: 'Just for Fun', blurb: 'Games, play and rec time', types: ['games', 'rec-center'], words: ['play', 'games'] },
  { id: 'outside', name: 'Wild Child', blurb: 'Outside whenever possible', types: [], words: ['gardening', 'garden', 'nature', 'outdoors', 'outdoor', 'running', 'hiking', 'farm', 'environment'], icon: 'M12 2 6 10h3l-4 6h6v5h2v-5h6l-4-6h3z', color: '#3F6212' },
  { id: 'sampler', name: 'Jack of All Trades', blurb: 'Something different every day', types: ['music', 'art', 'movement', 'stem', 'academics', 'games'], mix: true, icon: DICE, color: '#0F4D90' },
];
const typeIcon = (t, size = 18) => `<svg class="ticon" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" fill-rule="evenodd" d="${t.icon}"/></svg>`;

// ---------- site copy ----------
// Every sentence of site copy goes through T(). data/copy.json can replace any of them without touching
// this file: entries are keyed by a fingerprint of the original sentence and hold { was, now }.
// {name} tokens inside a sentence are filled in per page (the school's name, the dismissal time).
const copyEdits = fs.existsSync(path.join(ROOT, 'data/copy.json')) ? readJson('data/copy.json') : {};
const copyRegistry = new Map();
const copyId = text => createHash('sha1').update(text).digest('hex').slice(0, 10);
// Each email's short id (step A2 of the master plan, "Emails out"): from the name its /*EMAIL …*/ mark gives it, the
// words before any "(…)" as a slug and four letters of a fingerprint of the whole name, so "Sign-in link and code"
// is "sign-in-link-and-code-1a2b". A send counts under it ("sent:<id>" in the accounts database's tally), /edit/sent/
// names it with the email's name, and /edit/emails/ anchors it (#email-<id>). The same name twice is one email.
// Renaming an email in the source starts its counts afresh under its new id.
const emailId = name => {
  const words = String(name).replace(/\s*\(.*$/, '').toLowerCase().normalize('NFKD').replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const cut = words.length > 32 ? words.slice(0, 33).replace(/-[^-]*$/, '') : words;
  return (cut || 'email') + '-' + createHash('sha1').update(String(name)).digest('hex').slice(0, 4);
};
// The emails the site's own mailer sends, id => name, as the build met them: each __EMAIL_ID__ a source file passes to
// its sender (phpCopy(), with the emails page), and the claims page's six. /edit/sent/ lists these as the site's own.
const SENT_IDS = new Map();
// An entry whose "now" is empty takes the sentence off the page: T() leaves a marker, and write() drops a list item,
// paragraph or heading that holds nothing else (so a benefit can be removed from a list in edit mode).
const REMOVED = '<!--pas-rm-->';
const isRemoved = id => typeof copyEdits[id]?.now === 'string' && copyEdits[id].now === '';
function T(original, vars) {
  const id = copyId(original);
  copyRegistry.set(id, original);
  if (isRemoved(id)) return REMOVED;
  const now = typeof copyEdits[id]?.now === 'string' ? copyEdits[id].now : original;
  const shown = vars ? now.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : now;
  // A sentence someone reworded carries the original too, so edit mode can show what it said (the editor's
  // "Show what’s changed"). Who changed it stays out of the page: edit mode asks the server for that.
  const was = now !== original ? ` data-was="${esc(original)}"` : '';
  return `<span data-copy="${id}"${was}${vars ? ` data-tpl="${esc(now)}" data-vars="${esc(JSON.stringify(vars))}"` : ''}>${esc(shown)}</span>`;
}
// The same sentence as plain text, with any approved edit applied: for places that can't hold a span, such as the
// description a link preview shows.
const copyNow = original => (typeof copyEdits[copyId(original)]?.now === 'string' ? copyEdits[copyId(original)].now : original);
// A sentence of an email the build words itself (the school-added email goes out through Klaviyo from the alerts
// feed): registered like a page sentence and listed at /edit/emails/ under the email's name, with any edit applied
// and {words} filled in from vars. An emptied sentence is ''.
const SITE_EMAILS = [];   // [{ name, sentences: [original, …] }], shown after the server's emails
function emailCopy(name, original, vars) {
  const id = copyId(original);
  copyRegistry.set(id, original);
  let e = SITE_EMAILS.find(x => x.name === name);
  if (!e) { e = { name, id: emailId(name), sentences: [] }; SITE_EMAILS.push(e); }
  if (!e.sentences.includes(original)) e.sentences.push(original);
  const now = isRemoved(id) ? '' : copyNow(original);
  return vars ? now.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : now;
}
// Drops the elements an emptied sentence left behind: a list item, paragraph or heading whose only content is the
// marker, whitespace, empty <b>/<strong>, or elements hidden from readers (a callout number). Then the markers go.
const EMPTYISH = String.raw`(?:\s|<!--pas-rm-->|<(?:b|strong|em|i)>(?:\s|<!--pas-rm-->)*</(?:b|strong|em|i)>|<a\b[^>]*>(?:\s|<!--pas-rm-->)*</a>|<i\b[^>]*aria-hidden="true"[^>]*>[^<]*</i>|<br\s*/?>)*`;
const DROP_RE = new RegExp(String.raw`<(li|p|h[1-6]|dt|dd)\b[^>]*>` + EMPTYISH + String.raw`</\1>\s*`, 'g');
function dropEmpty(html) {
  if (!html.includes(REMOVED)) return html;
  let out = html;
  for (let i = 0; i < 3; i++) { const next = out.replace(DROP_RE, m => (m.includes(REMOVED) ? '' : m)); if (next === out) break; out = next; }
  return out.replace(/<(b|strong)>\s*<!--pas-rm-->\s*<\/\1>\s*/g, '').replace(/<!--pas-rm-->/g, '');
}
// A short fingerprint of each asset, added to its URL. When the file changes, the URL changes,
// so browsers and the host's CDN fetch the new one instead of a cached copy.
const stamp = f => PREVIEW ? '' : '?v=' + createHash('sha1').update(fs.readFileSync(path.join(ROOT, f))).digest('hex').slice(0, 8);
// A page's own link-preview picture (shareImage: { page: true }): drawn after the build by scripts/share-pictures.js
// --pages from the page as built (its headline and first line, as edited, over its drawing), at share/<path>.png. Its
// stamp follows those words and the script, so a preview that changes gets a new address and the apps fetch it again.
const sharePagePath = pathName => 'share/' + (pathName.replace(/\/$/, '').replace(/\//g, '-') || 'home') + '.png';
const SHARE_JS = fs.readFileSync(path.join(ROOT, 'scripts/share-pictures.js'));
const sharePageStamp = (hero, scene) => PREVIEW ? '' : '?v=' + createHash('sha1').update(String(hero)).update(String(scene)).update(SHARE_JS).digest('hex').slice(0, 8);
const CSS_V = stamp('src/site.css'), JS_V = stamp('src/site.js'), EDIT_V = stamp('src/edit.js'), GROUPS_V = stamp('src/groups.js');

// ---------- helpers ----------
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const link = (to, depth) => {
  if (depth < 0) return '/' + to;                       // absolute, for the 404 page
  let p = '../'.repeat(depth) + to;
  if (PREVIEW && (to === '' || to.endsWith('/'))) p += 'index.html';
  return p || './';
};
const expandGrades = g => {
  if (g == null) return null;
  const [a, b] = String(g).replace('–', '-').split('-').map(x => x.trim());
  const i = GRADES.indexOf(a), j = b === undefined ? i : GRADES.indexOf(b);
  if (i < 0 || j < i) throw new Error(`Bad grades value "${g}"`);
  return GRADES.slice(i, j + 1);
};
const longDate = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
// When a listing was last checked: the day its details were confirmed, or a later day its sources were read without
// confirming them (the City's finder showing no program this year, say), which the listing's note then describes.
const checkedOn = p => p.looked && p.looked > p.lastVerified ? p.looked : p.lastVerified;
const checkedLine = p => checkedOn(p) === p.lastVerified ? `Checked ${longDate(p.lastVerified)}.` : `Checked ${longDate(p.looked)}. Details last confirmed ${longDate(p.lastVerified)}.`;
const telHref = p => 'tel:+1' + p.replace(/\D/g, '');

// ---------- validation: fail the build on bad data, so mistakes never reach the site ----------
const errors = [];
// What's on at each school (data/school-dates.json): weekly things and single days, each approved before it goes in.
const schoolDatesFile = fs.existsSync(path.join(ROOT, 'data/school-dates.json')) ? readJson('data/school-dates.json') : { schools: {} };
const WEEKDAY_IDS = ['mon', 'tue', 'wed', 'thu', 'fri'];
for (const [id, sd] of Object.entries(schoolDatesFile.schools || {})) {
  const at = `data/school-dates.json, "${id}"`;
  if (!schools.some(x => x.id === id)) errors.push(`${at}: there is no school with that id in data/schools.json`);
  const source = (e, where) => { if (!['school', 'parent'].includes(e?.by)) errors.push(`${where}: "by" must be "school" or "parent"`); if (e?.by === 'school' && !/^https?:\/\//.test(e.url || '')) errors.push(`${where}: an entry from the school needs the "url" it came from`); if (typeof e?.title !== 'string' || !e.title.trim() || e.title.length > 80) errors.push(`${where}: "title" is needed, up to 80 characters`); if (e?.note !== undefined && (typeof e.note !== 'string' || e.note.length > 160)) errors.push(`${where}: "note" is a sentence of up to 160 characters`); };
  for (const [i, e] of (sd.weekly || []).entries()) { const w = `${at}, weekly ${i + 1}`; source(e, w); if (!WEEKDAY_IDS.includes(e?.day)) errors.push(`${w}: "day" must be one of ${WEEKDAY_IDS.join(', ')}`); for (const k of ['from', 'until']) if (e?.[k] !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(e[k])) errors.push(`${w}: "${k}" must be YYYY-MM-DD`); }
  for (const [i, e] of (sd.dates || []).entries()) { const w = `${at}, dates ${i + 1}`; source(e, w); if (!/^\d{4}-\d{2}-\d{2}$/.test(e?.date || '')) errors.push(`${w}: "date" must be YYYY-MM-DD`); }
  // A planned early dismissal (step P8): "kind": "early" and the dismissal "time", from the school's own calendar.
  for (const [list, name] of [[sd.weekly || [], 'weekly'], [sd.dates || [], 'dates']]) for (const [i, e] of list.entries()) {
    const w = `${at}, ${name} ${i + 1}`;
    if (e?.kind !== undefined && e.kind !== 'early') errors.push(`${w}: "kind" can only be "early" (an early dismissal)`);
    if (e?.time !== undefined && !/^(1[0-2]|[1-9]):[0-5]\d (am|pm)$/.test(e.time)) errors.push(`${w}: "time" must read like 12:30 pm`);
    if (e?.time !== undefined && e?.kind !== 'early') errors.push(`${w}: a "time" goes with "kind": "early"`);
  }
}
// A program's standing answers about school closings (step P8), from its own site with evidence: one word each.
for (const p of programs) {
  if (p.closurePolicy !== undefined && !['closed', 'allday', 'normal', 'varies'].includes(p.closurePolicy)) errors.push(`data/programs.json, "${p.id}": "closurePolicy" must be closed, allday, normal or varies`);
  if (p.earlyPolicy !== undefined && !['early', 'usual', 'ask'].includes(p.earlyPolicy)) errors.push(`data/programs.json, "${p.id}": "earlyPolicy" must be early, usual or ask`);
}
const isUrl = u => /^https:\/\/\S+$/.test(u || '');
// ---------- links out to programs ----------
// Every link to a program's own site carries UTM tags, so the program can see in its own analytics what this
// site sent it: the source is this site, the campaign is the school the visitor was looking at (or "directory"),
// and the content is the kind of link (register, website, camp, source, calendar). The tags are added as plain
// text, so the rest of the address is left exactly as it was. Set "outboundUtm": false in site.config.json to
// switch them off, or "noUtm": true on one program if its site breaks with extra tags. District, city and library
// addresses are never tagged.
const UTM = cfg.outboundUtm === false ? null : { source: new URL(cfg.siteUrl).host, medium: 'referral', skip: ['philasd.org', 'phila.gov', 'freelibrary.org'], ...(cfg.outboundUtm || {}) };
const outUrl = (url, { type, school = null, program = null } = {}) => {
  if (!UTM || !url || program?.noUtm || /[?&]utm_/.test(url)) return url;
  const host = (url.match(/^https?:\/\/([^/?#]+)/) || [])[1] || '';
  if (UTM.skip.some(d => host === d || host.endsWith('.' + d))) return url;   // schools, the city and the library have no use for the tags
  const cut = url.indexOf('#'), base = cut < 0 ? url : url.slice(0, cut), hash = cut < 0 ? '' : url.slice(cut);
  const tags = `utm_source=${encodeURIComponent(UTM.source)}&utm_medium=${encodeURIComponent(UTM.medium)}&utm_campaign=${encodeURIComponent(school?.id || 'directory')}&utm_content=${encodeURIComponent(type || 'link')}`;
  return base + (base.includes('?') ? (/[?&]$/.test(base) ? '' : '&') : '?') + tags + hash;
};
const bareHost = u => { try { return new URL(u).host.replace(/^www\./, ''); } catch { return ''; } };
// A source link is tagged only when it points at the program's own site, not at a school or city page.
const ownHosts = p => new Set([p.website, p.register?.url, p.daysOff?.url, ...Object.values(p.schools || {}).map(l => l.registerUrl)].filter(Boolean).map(bareHost));
const ids = new Set();
const schoolIds = new Set(schools.map(s => s.id));
for (const p of programs) {
  const at = `program "${p.id || p.name}"`;
  if (!p.id || !/^[a-z0-9-]+$/.test(p.id)) errors.push(`${at}: id must be lowercase letters, numbers and dashes`);
  if (ids.has(p.id)) errors.push(`${at}: duplicate id`);
  ids.add(p.id);
  for (const f of ['name', 'what', 'hours', 'cost', 'lastVerified']) if (!p[f]) errors.push(`${at}: missing ${f}`);
  if (p.lastVerified && !/^\d{4}-\d{2}-\d{2}$/.test(p.lastVerified)) errors.push(`${at}: lastVerified must be YYYY-MM-DD`);
  if (p.looked !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(p.looked)) errors.push(`${at}: looked must be YYYY-MM-DD`);   // one no later than lastVerified is ignored
  if (!isUrl(p.website)) errors.push(`${at}: website must be an https URL`);
  try { p._grades = expandGrades(p.grades); } catch (e) { errors.push(`${at}: ${e.message}`); }
  if (!p.register || !HOW.includes(p.register.how)) errors.push(`${at}: register.how must be one of ${HOW.join(', ')}`);
  if (!p.sources?.length) errors.push(`${at}: needs at least one source`);
  for (const s of p.sources || []) if (!isUrl(s.url)) errors.push(`${at}: source "${s.label}" needs an https URL`);
  // A listing with no school is allowed only for a place that runs day camps and nothing on a weekday afternoon.
  if (!p.schools) p.schools = {};
  if (p.notPosted !== undefined && (!Array.isArray(p.notPosted) || !p.notPosted.length || p.notPosted.some(f => !NOT_POSTED.includes(f)) || new Set(p.notPosted).size !== p.notPosted.length)) errors.push(`${at}: notPosted lists what the provider hasn't posted yet, each once, from: ${NOT_POSTED.join(', ')}`);
  if (!Object.keys(p.schools).length && !p.daysOff && !p.weekend && !p.notPosted) errors.push(`${at}: not linked to any school (only a listing with "daysOff", "weekend" or "notPosted" may leave "schools" empty)`);
  if (!Object.keys(p.schools).length && p.notPosted && !p.daysOff && !p.weekend && !p.neighborhoods?.length) errors.push(`${at}: a listing with no school needs "neighborhoods", so it shows on its neighborhood page`);
  if (p.weekend !== undefined) {   // Saturday or Sunday classes
    const w = p.weekend;
    if (!w || typeof w.summary !== 'string' || !w.summary.trim()) errors.push(`${at}: weekend needs a summary`);
    else {
      if (!Array.isArray(w.days) || !w.days.length || w.days.some(d => !['sat', 'sun'].includes(d))) errors.push(`${at}: weekend.days must list "sat", "sun" or both`);
      if (!isUrl(w.url)) errors.push(`${at}: weekend.url must be an https URL`);
      if (!w.sources?.length || w.sources.some(x => !isUrl(x.url) || !x.label)) errors.push(`${at}: weekend needs at least one source with a label and an https URL`);
      if (w.times !== undefined && (!w.times || typeof w.times !== 'object' || Object.entries(w.times).some(([k, v]) => !(w.days || []).includes(k) || typeof v !== 'string' || !v.trim()))) errors.push(`${at}: weekend.times gives a short time range for a day in weekend.days, like { "sat": "9 am to 1 pm" }`);
      if (w.grades !== undefined) { try { w._grades = expandGrades(w.grades); } catch (e) { errors.push(`${at}: weekend.grades: ${e.message}`); } }
      if (w.check && (!isUrl(w.check.url) || !['fetch', 'browser', 'person'].includes(w.check.how) || !w.check.look)) errors.push(`${at}: weekend.check needs url, how (fetch, browser or person) and look`);
    }
  }
  for (const [sid, l] of Object.entries(p.schools || {})) {
    if (!schoolIds.has(sid)) errors.push(`${at}: unknown school "${sid}"`);
    if (!REL[l.relation]) errors.push(`${at}: relation for ${sid} must be onsite, pickup or nearby`);
    if (l.registerUrl && !isUrl(l.registerUrl)) errors.push(`${at}: registerUrl for ${sid} must be an https URL`);
    if (l.price !== undefined && !['free', 'paid', 'both'].includes(l.price)) errors.push(`${at}: price for ${sid} must be "free", "paid" or "both"`);
    for (const s of l.sources || []) if (!isUrl(s.url)) errors.push(`${at}: source "${s.label}" for ${sid} needs an https URL`);
    if (l.checked !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(l.checked)) errors.push(`${at}: checked for ${sid} must be YYYY-MM-DD`);
    if (p.register?.how === 'online' && !isUrl(l.registerUrl || p.register.url)) errors.push(`${at}: online registration needs a URL`);
  }
  if (['phone', 'school'].includes(p.register?.how) && !p.phone) errors.push(`${at}: register by phone needs a phone number`);
  // What the program itself told us, as opposed to what its site says: the fields it covers are its word, and a check
  // leaves them alone (see "Keeping it current"). A question for the program's managers ("asks") goes out by email once.
  if (p.told !== undefined) {
    if (!Array.isArray(p.told) || !p.told.length) errors.push(`${at}: told must be a list`);
    else for (const t of p.told) {
      if (!t || !/^\d{4}-\d{2}-\d{2}$/.test(t.on || '')) errors.push(`${at}: each told entry needs "on", the date (YYYY-MM-DD)`);
      if (!['program manager', 'provider', 'school'].includes(t?.by)) errors.push(`${at}: a told entry's "by" must be program manager, provider or school`);
      if (typeof t?.how !== 'string' || !t.how.trim()) errors.push(`${at}: a told entry needs "how" (an email through the suggestion form, a change proposed from the claim, …)`);
      if (!Array.isArray(t?.fields) || !t.fields.length || t.fields.some(f => typeof f !== 'string' || !f.trim())) errors.push(`${at}: a told entry needs "fields", the fields it covers`);
      if (typeof t?.says !== 'string' || !t.says.trim()) errors.push(`${at}: a told entry needs "says", what was said, in a sentence`);
    }
  }
  if (p.asks !== undefined) {
    if (!Array.isArray(p.asks)) errors.push(`${at}: asks must be a list`);
    else for (const a of p.asks) {
      if (!a || typeof a.id !== 'string' || !/^[a-z0-9-]{3,60}$/.test(a.id)) errors.push(`${at}: each ask needs an "id" of letters, digits and dashes`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(a?.on || '')) errors.push(`${at}: each ask needs "on", the date it was raised (YYYY-MM-DD)`);
      if (typeof a?.question !== 'string' || !a.question.trim() || a.question.length > 600) errors.push(`${at}: each ask needs a "question" of up to 600 characters`);
    }
    if (new Set((p.asks || []).map(a => a?.id)).size !== (p.asks || []).length) errors.push(`${at}: ask ids must be different from one another`);
  }
  // The provider's pickup lists, kept as they were last read, so the next check is a comparison and not fresh research.
  if (p.pickupLists !== undefined) {
    if (!Array.isArray(p.pickupLists) || !p.pickupLists.length) errors.push(`${at}: pickupLists must be a list`);
    else for (const x of p.pickupLists) {
      if (!x || typeof x.text !== 'string' || !x.text.trim()) { errors.push(`${at}: every pickup list needs its text`); continue; }
      if (!isUrl(x.url)) errors.push(`${at}: a pickup list needs the https URL it was read from`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(x.read || '')) errors.push(`${at}: a pickup list needs "read", the date it was read (YYYY-MM-DD)`);
      if (!['browser', 'fetch', 'person'].includes(x.how)) errors.push(`${at}: a pickup list's "how" must be browser, fetch or person`);
      if (x.by !== undefined && !['provider', 'school', 'third-party'].includes(x.by)) errors.push(`${at}: a pickup list's "by" must be provider, school or third-party`);
      for (const f of ['where', 'note']) if (x[f] !== undefined && (typeof x[f] !== 'string' || !x[f].trim())) errors.push(`${at}: a pickup list's ${f} must be text`);
    }
  }
}
// Pages that can't be trusted through a plain fetch: some serve an old copy, some are JavaScript apps, some block
// automated reading. The monthly check reads this before deciding what a page "says".
const reading = fs.existsSync(path.join(ROOT, 'data/reading.json')) ? readJson('data/reading.json') : [];
if (!Array.isArray(reading)) errors.push('data/reading.json must be a list');
else for (const r of reading) {
  if (!r || typeof r.match !== 'string' || !r.match.trim() || /^https?:/.test(r.match)) errors.push('data/reading.json: every entry needs "match", a site or page address without https://');
  else if (!['browser', 'person'].includes(r.how)) errors.push(`data/reading.json: "${r.match}" how must be browser or person`);
  else if (typeof r.why !== 'string' || !r.why.trim()) errors.push(`data/reading.json: "${r.match}" needs a "why"`);
}
const howToRead = url => { const bare = String(url).replace(/^https?:\/\/(www\.)?/, ''); return (Array.isArray(reading) ? reading : []).find(r => r && typeof r.match === 'string' && bare.startsWith(r.match.replace(/^www\./, ''))) || null; };
// Is this school named in a stored pickup list? Names are matched loosely ("Vare Washington" is "Vare-Washington").
const flat = v => String(v).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const namesSchool = (text, s) => [s.shortName, ...(s.aliases || [])].some(a => (' ' + flat(text) + ' ').includes(' ' + flat(a) + ' '));
// What the monthly check works from: every page to read (once, however many listings lean on it), what it said last
// time, and every program-to-school link with the date it was last confirmed and what backs it.
function checkList() {
  const pages = new Map();
  const page = url => { if (!pages.has(url)) { const r = howToRead(url); pages.set(url, { url, how: r ? r.how : 'fetch', ...(r ? { why: r.why } : {}), programs: [], lists: [] }); } return pages.get(url); };
  const links = [];
  for (const p of programs) {
    const mine = new Set([p.website, p.register?.url, ...(p.sources || []).map(x => x.url), ...(p.daysOff?.sources || []).map(x => x.url), p.daysOff?.url,
      ...Object.values(p.schools).flatMap(l => [l.registerUrl, ...(l.sources || []).map(x => x.url)]), ...(p.pickupLists || []).map(x => x.url)].filter(isUrl));
    for (const u of mine) page(u).programs.push(p.id);
    for (const x of p.pickupLists || []) page(x.url).lists.push({ program: p.id, ...(x.where ? { where: x.where } : {}), text: x.text, read: x.read, how: x.how, by: x.by || 'provider' });
    for (const [sid, l] of Object.entries(p.schools)) {
      const s = schools.find(x => x.id === sid);
      const row = { program: p.id, school: sid, relation: l.relation, checked: l.checked || p.lastVerified };
      if (l.relation === 'pickup') {
        const named = (p.pickupLists || []).filter(x => namesSchool(x.text, s));
        const own = named.find(x => (x.by || 'provider') !== 'third-party') || null;
        const hit = own || named[0] || null;
        row.basis = own ? 'list' : (l.sources || []).length ? 'own-source' : hit ? 'third-party-list' : 'none';
        if (hit) row.list = { ...(hit.where ? { where: hit.where } : {}), read: hit.read, how: hit.how, by: hit.by || 'provider' };
        // The provider publishes a list, it has been read, and this school isn't on it.
        if (!own && (p.pickupLists || []).some(x => (x.by || 'provider') === 'provider')) row.notOnProviderList = true;
      }
      links.push(row);
    }
  }
  const rank = r => (r.basis === 'none' ? 0 : r.notOnProviderList ? 1 : 2);
  links.sort((a, b) => rank(a) - rank(b) || a.checked.localeCompare(b.checked) || a.program.localeCompare(b.program) || a.school.localeCompare(b.school));
  const pickup = links.filter(r => r.relation === 'pickup');
  return {
    about: 'Made by build.mjs from data/programs.json, data/schools.json and data/reading.json. docs/listings.md, "Keeping it current", says how to use it.',
    summary: { pages: pages.size, pagesNeedingABrowser: [...pages.values()].filter(x => x.how === 'browser').length, pagesNeedingAPerson: [...pages.values()].filter(x => x.how === 'person').length,
      links: links.length, pickupLinks: pickup.length, pickupOnAStoredList: pickup.filter(r => r.basis === 'list').length, pickupFromAThirdPartyList: pickup.filter(r => r.basis === 'third-party-list').length,
      pickupOnItsOwnSource: pickup.filter(r => r.basis === 'own-source').length, pickupWithNothingBehindIt: pickup.filter(r => r.basis === 'none').length, pickupNotOnTheProvidersList: pickup.filter(r => r.notOnProviderList).length,
      oldestCheck: links.map(r => r.checked).sort()[0] || '' },
    links,
    pages: [...pages.values()].sort((a, b) => b.programs.length - a.programs.length || a.url.localeCompare(b.url)),
    // Weekend classes: one row per listing with a "weekend" block, oldest check first, each with the quickest way to read it again.
    weekend: programs.filter(p => p.weekend).map(p => ({ program: p.id, term: p.weekend.term || '', checked: p.weekend.checked || p.lastVerified, ...(p.weekend.check || { url: p.weekend.url, how: 'fetch', look: '' }) }))
      .sort((a, b) => a.checked.localeCompare(b.checked) || a.program.localeCompare(b.program)),
    // What programs told us themselves: those fields are the program's word, and a check never changes them from the site.
    // "stale" means it is older than TOLD_DAYS with nothing newer covering the same fields: the morning job asks the
    // program's managers to confirm it; a listing with no manager is for the owner to ask.
    // Camps have them too since step M1 (a manager's confirmed update): "camp" in place of "program".
    told: [...programs.filter(p => p.told).flatMap(p => p.told.map(t => ({ program: p.id, name: fullName(p), on: t.on, by: t.by, how: t.how, fields: t.fields, says: t.says, daysAgo: daysSince(t.on), stale: staleTold(p).includes(t) }))),
      ...summerCamps.filter(c => c.told).flatMap(c => c.told.map(t => ({ camp: c.id, name: c.name, on: t.on, by: t.by, how: t.how, fields: t.fields, says: t.says, daysAgo: daysSince(t.on), stale: staleTold(c).includes(t) })))]
      .sort((a, b) => a.on.localeCompare(b.on) || (a.program || a.camp).localeCompare(b.program || b.camp)),
    // Open questions for programs' managers, each emailed once by the morning job to whoever holds the listing.
    asks: programs.filter(p => asksFor(p).length).map(p => ({ program: p.id, name: fullName(p), asks: asksFor(p) })),
    // Summer camps: the camps still showing an older summer come first, then the oldest checks. "todo" is the camps not read yet.
    camps: campsFile ? {
      season: campsFile.season,
      summary: { camps: summerCamps.length, showingNextSummer: summerCamps.filter(c => c.season > campsFile.season).length, needingABrowser: summerCamps.filter(c => c.check.how === 'browser').length, needingAPerson: summerCamps.filter(c => c.check.how === 'person').length, notReadYet: (campsFile.todo || []).length },
      list: summerCamps.map(c => ({ camp: c.id, name: c.name, season: c.season || null, checked: c.checked, ...c.check, ...(c.signup ? { signup: c.signup } : {}) }))
        .sort((a, b) => (a.season || 0) - (b.season || 0) || a.checked.localeCompare(b.checked) || a.camp.localeCompare(b.camp)),
      todo: campsFile.todo || [],
      dropped: campsFile.dropped || [],
    } : null,
  };
}
// A school's own clubs can be listed one by one under "clubs": each with a name and, when the school says, what it
// is, its days, time, grades, season, sign-up status, a note, and tags (program types and keywords, for the themed
// weeks). They become the listing's classes, so a roster can say which club and which day. "roster": false keeps
// one off the roster (a lunchtime club, say) while still listing it.
for (const p of programs) {
  if (p.clubs === undefined) continue;
  const at = `program "${p.id}"`;
  if (!Array.isArray(p.clubs) || !p.clubs.length) { errors.push(`${at}: clubs must be a list`); continue; }
  if (p.offers !== undefined || p.offerDays !== undefined) errors.push(`${at}: use clubs or offers, not both`);
  p._cls = {};
  for (const c of p.clubs) {
    if (!c || typeof c.name !== 'string' || !c.name.trim()) { errors.push(`${at}: every club needs a name`); continue; }
    for (const f of ['what', 'time', 'when', 'status', 'note', 'gradeNote']) if (c[f] !== undefined && (typeof c[f] !== 'string' || !c[f].trim())) errors.push(`${at}: club "${c.name}" ${f} must be text`);
    if (c.days !== undefined && !(Array.isArray(c.days) && c.days.length && c.days.every(d => WEEK.includes(d)))) errors.push(`${at}: club "${c.name}" days must list some of ${WEEK.join(', ')}`);
    if (c.tags !== undefined && (!Array.isArray(c.tags) || c.tags.some(x => typeof x !== 'string'))) errors.push(`${at}: club "${c.name}" tags must be a list of words`);
    try { c._grades = expandGrades(c.grades); } catch (e) { errors.push(`${at}: club "${c.name}": ${e.message}`); c._grades = null; }
    if (c.roster !== false) p._cls[c.name] = { g: c._grades, t: (c.tags || []).map(t => t.toLowerCase()) };
  }
  for (const c of p.clubs) for (const t of c.tags || []) if (TYPE[t] && Array.isArray(p.types) && !p.types.includes(t)) p.types.push(t);
  const onRoster = p.clubs.filter(c => c.roster !== false && typeof c.name === 'string');
  p.offers = onRoster.map(c => c.name);
  const od = Object.fromEntries(onRoster.filter(c => Array.isArray(c.days)).map(c => [c.name, c.days]));
  if (Object.keys(od).length) p.offerDays = od;
}
for (const p of programs) {
  if (p.keywords !== undefined && (!Array.isArray(p.keywords) || p.keywords.some(x => typeof x !== 'string'))) errors.push(`program "${p.id}": keywords must be a list of words`);
  // Class names travel inside roster share links, so they can't contain the characters links use as separators.
  if (p.offers !== undefined && (!Array.isArray(p.offers) || p.offers.some(x => typeof x !== 'string' || /[~,&=#]/.test(x)))) errors.push(`program "${p.id}": offers must be a list of class names without commas or the symbols ~ & = #`);
}
for (const p of programs) {
  if (!Array.isArray(p.types) || !p.types.length || p.types.some(x => !TYPE[x])) errors.push(`program "${p.id}": types must list at least one of ${TYPES.map(t => t.id).join(', ')}`);
  if (p.price !== undefined && !['free', 'paid', 'both'].includes(p.price)) errors.push(`program "${p.id}": price must be "free", "paid" or "both" (leave it out when the provider doesn't publish a price)`);
  if (p.free !== undefined) errors.push(`program "${p.id}": "free" was replaced by "price" ("free", "paid" or "both")`);
  if (p.neighborhoods !== undefined && (!Array.isArray(p.neighborhoods) || !p.neighborhoods.length || p.neighborhoods.some(x => typeof x !== 'string' || !x.trim()))) errors.push(`program "${p.id}": neighborhoods must be a list of neighborhood names`);
}
// Days of the week a program runs, and what it does when school is closed.
const isIso = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
const okDays = a => Array.isArray(a) && a.length > 0 && a.every(x => WEEK.includes(x)) && new Set(a).size === a.length;
for (const p of programs) {
  const at = `program "${p.id}"`;
  if (p.days !== undefined) { if (!okDays(p.days)) errors.push(`${at}: days must list some of ${WEEK.join(', ')} (leave it out when the provider doesn't say)`); else p.days = WEEK.filter(d => p.days.includes(d)); }
  if (p.daysNote !== undefined && (typeof p.daysNote !== 'string' || !p.daysNote.trim())) errors.push(`${at}: daysNote must be a sentence`);
  if (p.offerDays !== undefined) {
    if (!p.offerDays || typeof p.offerDays !== 'object' || Array.isArray(p.offerDays)) errors.push(`${at}: offerDays must map a class name to its days`);
    else for (const [o, a] of Object.entries(p.offerDays)) {
      if (!(p.offers || []).includes(o)) errors.push(`${at}: offerDays names "${o}", which isn't in offers`);
      if (!okDays(a)) errors.push(`${at}: offerDays for "${o}" must list some of ${WEEK.join(', ')}`); else p.offerDays[o] = WEEK.filter(d => a.includes(d));
    }
  }
  if (p.rate !== undefined) {   // a published price in a form the roster can add up
    const r = p.rate, num = x => typeof x === 'number' && x >= 0, amt = x => num(x) || (Array.isArray(x) && x.length === 2 && x.every(num) && x[0] <= x[1]);
    const shapes = ['flat', 'eachDay', 'byDays'].filter(k => r?.[k] !== undefined);
    if (!r || !['day', 'week', 'month', 'term'].includes(r.per)) errors.push(`${at}: rate.per must be day, week, month or term`);
    else if (shapes.length !== 1) errors.push(`${at}: rate needs exactly one of flat, eachDay or byDays`);
    else if (shapes[0] === 'byDays' ? !(r.byDays && Object.entries(r.byDays).length && Object.entries(r.byDays).every(([k, v]) => /^[1-5]$/.test(k) && num(v))) : !amt(r[shapes[0]])) errors.push(`${at}: rate amounts must be numbers (or a [low, high] pair), and byDays keys 1 to 5`);
    else if (r.per === 'day' && shapes[0] !== 'eachDay') errors.push(`${at}: a per-day rate uses eachDay`);
  }
  if (p.daysOff !== undefined) {
    const o = p.daysOff;
    if (!o || typeof o.summary !== 'string' || !o.summary.trim()) errors.push(`${at}: daysOff needs a summary`);
    else {
      if (!isUrl(o.url)) errors.push(`${at}: daysOff.url must be an https URL`);
      if (!Array.isArray(o.dates) || o.dates.some(d => !isIso(d))) errors.push(`${at}: daysOff.dates must be a list of YYYY-MM-DD dates (an empty list when none are posted)`);
      if (!o.sources?.length || o.sources.some(x => !isUrl(x.url) || !x.label)) errors.push(`${at}: daysOff needs at least one source with a label and an https URL`);
      for (const k of ['hours', 'cost']) if (o[k] !== undefined && (typeof o[k] !== 'string' || !o[k].trim())) errors.push(`${at}: daysOff.${k} must be a short line of text when given`);
      for (const k of ['ageMin', 'ageMax']) if (o[k] !== undefined && (!Number.isInteger(o[k]) || o[k] < 2 || o[k] > 19)) errors.push(`${at}: daysOff.${k} must be a whole number of years when given`);
      if (o.ageMin && o.ageMax && o.ageMin > o.ageMax) errors.push(`${at}: daysOff.ageMin is above ageMax`);
    }
  }
}
for (const sc of schools.filter(x => x.calendar !== undefined)) {
  const c = sc.calendar, at = `data/schools.json, "${sc.id}": calendar`;
  if (!c || !c.source?.label || !isUrl(c.source?.url) || !isIso(c.checked) || !isIso(c.lastDay) || !Array.isArray(c.days)) errors.push(`${at} needs source (label and url), checked, lastDay and days`);
  else for (const d of c.days) if (!isIso(d.date) || !d.name || (d.end !== undefined && (!isIso(d.end) || d.end < d.date))) errors.push(`${at}: each day needs a date and a name, and an end on or after it (${d.date || '?'})`);
}
if (daysOff) {
  if (!daysOff.schoolYear || !isUrl(daysOff.source?.url) || !isIso(daysOff.checked) || !Array.isArray(daysOff.days)) errors.push('data/days-off.json: needs schoolYear, source.url, checked and days');
  else for (const d of daysOff.days) if (!isIso(d.date) || !d.name || (d.end !== undefined && (!isIso(d.end) || d.end < d.date))) errors.push(`data/days-off.json: each day needs a date and a name, and an end on or after it (${d.date || '?'})`);
}
// A sign-up date's kind (Phase 14, Part 2): "open" (sign-ups open, and what a date without one means), "early" (a
// lower price ends), "aid" (aid or scholarship applications due) or "last" (the last day to enroll). "signupDates":
// true under "groups" in site.config.json shows the kinds: the /sign-up-dates/ page, the label beside each date, and
// the emails' wording. Off, the kinds are still checked here but nothing shows them.
const DATE_KINDS = ['open', 'early', 'aid', 'last'];
const SIGNUP_DATES = !!(cfg.groups && cfg.groups.signupDates === true);
const datesPath = 'sign-up-dates/';   // the sign-up calendar: every date ahead on one page (datesPage)
const kindError = (d, where) => d.kind !== undefined && !DATE_KINDS.includes(d.kind) ? `${where}: "kind" on a date is one of ${DATE_KINDS.map(k => `"${k}"`).join(', ')} (it says "${d.kind}" for ${d.date || '?'})` : '';
for (const p of programs) for (const d of p.register?.dates || []) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date || '') || !d.label) errors.push(`program "${p.id}": each register.dates entry needs a date (YYYY-MM-DD) and a label`);
  if (d.posted !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(d.posted)) errors.push(`program "${p.id}": "posted" on a register.dates entry is the day it was added here (YYYY-MM-DD)`);
  if (kindError(d, `program "${p.id}"`)) errors.push(kindError(d, `program "${p.id}"`));
}
// A school's "added" is the day its page went up. People who asked to be told get one email that morning or the next.
for (const s of schools) if (s.added !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(s.added)) errors.push(`school "${s.id}": added must be YYYY-MM-DD, the day its page went live`);
// "updates" are short dated notes about a program (a new price, a new class). They are emailed to the people following it.
for (const p of programs) if (p.updates !== undefined) {
  if (!Array.isArray(p.updates) || p.updates.some(u => !/^\d{4}-\d{2}-\d{2}$/.test(u?.date || '') || typeof u.text !== 'string' || !u.text.trim() || u.text.length > 300)) errors.push(`program "${p.id}": each updates entry needs a date (YYYY-MM-DD) and a text of up to 300 characters`);
}
reviews.forEach((r, i) => {
  const at = `review ${i + 1}`;
  if (!ids.has(r.programId)) errors.push(`${at}: unknown programId "${r.programId}"`);
  if (!schoolIds.has(r.school)) errors.push(`${at}: unknown school "${r.school}"`);
  if (!Number.isInteger(r.stars) || r.stars < 1 || r.stars > 5) errors.push(`${at}: stars must be a whole number from 1 to 5`);
  if (!r.name || !r.comment) errors.push(`${at}: needs a name and a comment`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date || '')) errors.push(`${at}: date must be YYYY-MM-DD`);
  if (r.kid !== undefined) {   // in a child's words: the grade, and the first name only when the parent said to show it
    if (!r.kid || typeof r.kid !== 'object' || !GRADES.includes(String(r.kid.grade))) errors.push(`${at}: "kid" needs a grade from ${GRADES.join(', ')}`);
    else if (r.kid.name !== undefined && (typeof r.kid.name !== 'string' || !/^[\p{L}\p{M}][\p{L}\p{M} '’.-]{0,19}$/u.test(r.kid.name))) errors.push(`${at}: "kid.name" is a first name (letters only, up to 20), or left out`);
  }
});
for (const [id, e] of Object.entries(copyEdits)) {
  if (!e || typeof e.now !== 'string') errors.push(`data/copy.json: entry "${id}" needs a "now" with the new wording (an empty one takes the sentence off the page)`);
}
// Accounts that open the owner's pages (/edit/, the numbers, the claims) by signing in to the site like anyone else.
const ADMINS = [...new Set((Array.isArray(cfg.admins) ? cfg.admins : []).map(a => String(a).trim().toLowerCase()))];
if (cfg.admins !== undefined && (!Array.isArray(cfg.admins) || ADMINS.some(a => !/^[^@\s"'<>\\]+@[^@\s"'<>\\]+\.[a-z]{2,}$/.test(a)))) errors.push('site.config.json: admins must be a list of email addresses');
// /edit/ and the owner's pages open only for an admin's account or an editor's account. The shared username and
// password that came before ("editLogin") is retired: refuse it, so nobody puts one back thinking it still works. And
// refuse a real build with no way in, because without one the edit pages would be open to anyone.
if (cfg.editLogin !== undefined) errors.push('site.config.json: "editLogin" is retired. /edit/ opens for the accounts in "admins" and the editors they add; take "editLogin" out');
if (!PREVIEW && (!cfg.groups || !cfg.contactEmail || !ADMINS.length)) errors.push('site.config.json: /edit/ needs accounts ("groups" and "contactEmail") and at least one address in "admins", or the edit pages would have no sign-in');
// Camps reach past the city line (Josh, December 2026): a day camp in Pennsylvania or New Jersey within CAMP_REACH.miles
// of City Hall, or farther with a bus that stops in Philadelphia ("bus"). Miquon, 9.7 miles out, is the one this was
// drawn around: 11 to 13 miles from South Philly. A camp outside the city carries its "town" ("Conshohocken, PA").
// A camp that asked to be listed itself and looks reputable can go a little farther, as an option for families happy
// to drive (Josh, December 17, 2026): "travel": true, up to CAMP_REACH.travel miles, and its page says it's a drive.
const CAMP_REACH = { center: [39.9526, -75.1636], miles: 15, travel: 25 };
const reachMiles = pt => { const rad = x => x * Math.PI / 180, [a, b] = [CAMP_REACH.center, pt], h = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2; return 2 * 3958.8 * Math.asin(Math.sqrt(h)); };
// Who outside the camp stands behind it ("vouch", checked by the gate when a run adds it), and the line a parent sees.
const VOUCH = { city: 'Run or listed by the City of Philadelphia', school: 'Named on a school’s own website', provider: 'Run by a program already on the site', aca: 'Accredited by the American Camp Association', nonprofit: 'Run by a registered nonprofit', guide: 'Written up by {guide}' };
// The newsrooms whose own camp roundups count as someone standing behind a camp ("guide"), never their paid pages:
// the list lives with the gate's settings (scripts/gate.config.json "camps.guides"), so the gate and the pages agree.
const CAMP_GUIDES = (() => { try { return (readJson('scripts/gate.config.json').camps || {}).guides || []; } catch { return []; } })();
const guideOf = u => { const h = (() => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } })(); return CAMP_GUIDES.find(g => h === g.host || h.endsWith('.' + g.host)) || null; };
// The places that run camps (campsFile.makers), by kind, and the sweeps that find them, one kind in one area at a time.
const MAKER_KINDS = { school: 'Independent and Quaker schools', nature: 'Nature centers, arboretums, museums and zoos', college: 'Colleges and universities', community: 'Ys, JCCs, Boys & Girls Clubs and township rec departments', arts: 'Music schools, theater companies and art centers', sports: 'Sports clubs', city: 'The City’s rec centers, libraries and the District’s summer programs' };
{
  const GEO_NOW = fs.existsSync(path.join(ROOT, 'data/geo.json')) ? readJson('data/geo.json').places || {} : {};
  const TOWN_RE = /^[A-Z][A-Za-z.'’ -]+, (PA|NJ)$/;
  const seenCamp = new Set();
  for (const c of summerCamps) {
    const at = `camp "${c.id || c.name || '?'}"`;
    // Inside the city, or just outside it with its town; never both a town and Philadelphia neighborhoods.
    const streets = streetAddresses(c.address || ''), towns = [...new Set(streets.map(townOf).filter(Boolean))];
    if (c.town !== undefined) {
      if (typeof c.town !== 'string' || !TOWN_RE.test(c.town)) errors.push(`${at}: "town" is the town and state of a camp outside the city, like "Conshohocken, PA" or "Cherry Hill, NJ"`);
      else if (!streets.length || streets.some(a => townOf(a) !== c.town)) errors.push(`${at}: write its address with the town, like "2025 Harts Ln, ${c.town} 19428", so it is placed there and not on a Philadelphia street of the same name`);
      if ((c.neighborhoods || []).length) errors.push(`${at}: a camp outside the city has no Philadelphia neighborhoods; leave "neighborhoods" out`);
    } else if (towns.length) errors.push(`${at}: its address is in ${towns[0]}: add "town": "${towns[0]}"`);
    if (c.bus !== undefined && (typeof c.bus !== 'string' || !c.bus.trim() || c.bus.length > 300)) errors.push(`${at}: "bus" is what the camp says about its bus stops in Philadelphia (300 characters at most)`);
    if (c.travel !== undefined && c.travel !== true) errors.push(`${at}: "travel" is true, for a camp past ${CAMP_REACH.miles} miles that asked to be listed; leave it out otherwise`);
    else if (c.travel === true && c.town === undefined) errors.push(`${at}: "travel" is only for a camp outside the city, with its "town"`);
    if (c.town !== undefined && !c.bus) for (const a of streets) {
      const pt = GEO_NOW[addressKey(a)];
      if (!pt) continue;
      if (c.travel === true) { if (reachMiles(pt) > CAMP_REACH.travel) errors.push(`${at}: it is ${reachMiles(pt).toFixed(1)} miles from City Hall, past the ${CAMP_REACH.travel} a camp that asked to be listed ("travel") can be; farther out it needs a bus that stops in Philadelphia ("bus")`); }
      else if (reachMiles(pt) > CAMP_REACH.miles) errors.push(`${at}: it is ${reachMiles(pt).toFixed(1)} miles from City Hall, past the ${CAMP_REACH.miles} the site reaches; a camp farther out is listed only with a bus that stops in Philadelphia ("bus"), or, up to ${CAMP_REACH.travel} miles, when it asked to be listed itself ("travel")`);
    }
    if (c.vouch !== undefined) {
      const v = c.vouch;
      if (!v || typeof v !== 'object' || !VOUCH[v.kind]) errors.push(`${at}: "vouch" needs a kind: ${Object.keys(VOUCH).join(', ')}`);
      else {
        if (['city', 'school', 'provider', 'aca', 'guide'].includes(v.kind) && !isUrl(v.url)) errors.push(`${at}: a "${v.kind}" vouch needs the url of the page that names the camp`);
        if (v.kind === 'nonprofit' && !/^\d{9}$/.test(String(v.ein || ''))) errors.push(`${at}: a "nonprofit" vouch needs the organization's 9-digit EIN ("ein")`);
        if (v.kind === 'guide' && isUrl(v.url) && !guideOf(v.url)) errors.push(`${at}: a "guide" vouch is a page from one of these newsrooms: ${CAMP_GUIDES.map(g => g.name).join(', ')}`);
        if (v.url !== undefined && !isUrl(v.url)) errors.push(`${at}: vouch.url must be an https URL`);
      }
    }
    if (!/^[a-z0-9-]+$/.test(c.id || '')) errors.push(`${at}: id must be lowercase letters, digits and dashes`);
    if (seenCamp.has(c.id)) errors.push(`${at}: duplicate id`); seenCamp.add(c.id);
    if (['weeks', 'free-and-low-cost'].includes(c.id)) errors.push(`${at}: that id is taken by a page of its own under summer-camps/`);
    for (const k of ['name', 'what']) if (!c[k]) errors.push(`${at}: missing ${k}`);
    if (!Array.isArray(c.types) || !c.types.length || c.types.some(x => !TYPE[x])) errors.push(`${at}: types must list at least one of ${TYPES.map(t => t.id).join(', ')}`);
    if (!isUrl(c.website)) errors.push(`${at}: website must be an https URL`);
    if (c.registerUrl !== undefined && !isUrl(c.registerUrl)) errors.push(`${at}: registerUrl must be an https URL`);
    if (!c.sources?.length || c.sources.some(x => !isUrl(x.url) || !x.label)) errors.push(`${at}: needs at least one source with a label and an https URL`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(c.checked || '')) errors.push(`${at}: checked must be YYYY-MM-DD`);
    if (c.season !== undefined && !(Number.isInteger(c.season) && c.season >= 2025 && c.season <= 2100)) errors.push(`${at}: season is the summer the details describe, like 2026 (leave it out when the listing has no dated details)`);
    for (const k of ['ageMin', 'ageMax', 'weekly']) if (c[k] !== undefined && !(typeof c[k] === 'number' && c[k] >= 0)) errors.push(`${at}: ${k} must be a number`);
    if (c.price !== undefined && !['free', 'paid'].includes(c.price)) errors.push(`${at}: price must be "free" or "paid"`);
    if (c.program !== undefined && !programs.some(p => p.id === c.program)) errors.push(`${at}: program "${c.program}" is not a listing in data/programs.json`);
    // "dates" are the camp's own sign-up dates and "updates" are short dated notes. Both are emailed to the people who asked about the camp.
    if (c.dates !== undefined && (!Array.isArray(c.dates) || c.dates.some(d => !/^\d{4}-\d{2}-\d{2}$/.test(d?.date || '') || typeof d.label !== 'string' || !d.label.trim() || d.label.length > 120))) errors.push(`${at}: each dates entry needs a date (YYYY-MM-DD) and a label of up to 120 characters`);
    if (Array.isArray(c.dates) && c.dates.some(d => d?.posted !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(d.posted))) errors.push(`${at}: "posted" on a dates entry is the day it was added here (YYYY-MM-DD)`);
    if (Array.isArray(c.dates)) for (const d of c.dates) if (d && kindError(d, at)) errors.push(kindError(d, at));
    if (c.updates !== undefined && (!Array.isArray(c.updates) || c.updates.some(u => !/^\d{4}-\d{2}-\d{2}$/.test(u?.date || '') || typeof u.text !== 'string' || !u.text.trim() || u.text.length > 300))) errors.push(`${at}: each updates entry needs a date (YYYY-MM-DD) and a text of up to 300 characters`);
    if (!c.check || !isUrl(c.check.url) || !['fetch', 'browser', 'person'].includes(c.check.how) || !c.check.look) errors.push(`${at}: check needs url, how (fetch, browser or person) and look: the quickest way to read this camp again`);
    // What the camp itself told us (step M1: a manager's confirmed update), in the same shape as a program's "told":
    // the fields it covers are the camp's word, and the camp run and the monthly check leave them alone.
    if (c.told !== undefined) {
      if (!Array.isArray(c.told) || !c.told.length) errors.push(`${at}: told must be a list`);
      else for (const t of c.told) {
        if (!t || !/^\d{4}-\d{2}-\d{2}$/.test(t.on || '')) errors.push(`${at}: each told entry needs "on", the date (YYYY-MM-DD)`);
        if (!['program manager', 'provider', 'school'].includes(t?.by)) errors.push(`${at}: a told entry's "by" must be program manager, provider or school`);
        if (typeof t?.how !== 'string' || !t.how.trim()) errors.push(`${at}: a told entry needs "how" (from its update, confirmed, …)`);
        if (!Array.isArray(t?.fields) || !t.fields.length || t.fields.some(f => typeof f !== 'string' || !f.trim())) errors.push(`${at}: a told entry needs "fields", the fields it covers`);
        if (typeof t?.says !== 'string' || !t.says.trim()) errors.push(`${at}: a told entry needs "says", what was said, in a sentence`);
      }
    }
    if (c.runs !== undefined && (!Array.isArray(c.runs) || c.runs.some(r => !Array.isArray(r) || r.length !== 2 || r.some(d => !/^\d{4}-\d{2}-\d{2}$/.test(d)) || r[0] > r[1]))) errors.push(`${at}: "runs" is a list of [first day, last day] pairs (YYYY-MM-DD)`);
    if (c.skips !== undefined && (!Array.isArray(c.skips) || c.skips.some(d => !/^\d{4}-\d{2}-\d{2}$/.test(d)))) errors.push(`${at}: "skips" is a list of days (YYYY-MM-DD), one in each week the camp doesn't run`);
    // Grades for the shared grade picker, worked out from ages: pre-K is 3 and 4, kindergarten 5, 1st grade 6, and so on.
    const lo = c.ageMin ?? null, hi = c.ageMax ?? null;
    c._grades = lo === null && hi === null ? null : GRADES.filter(g => { const a = g === 'PK' ? 4 : g === 'K' ? 5 : Number(g) + 5; return (lo === null || a >= Math.floor(lo)) && (hi === null || a <= hi); });
    if (c._grades && !c._grades.length) c._grades = null;
    c.schools = {};
  }
  // The places that run camps, worked by the camp run, and the sweeps that find them (not shown on the site).
  if (campsFile && campsFile.makers !== undefined) {
    if (!Array.isArray(campsFile.makers)) errors.push('data/camps.json: "makers" is a list of the places that run camps');
    else campsFile.makers.forEach((m, i) => {
      const at = `data/camps.json makers[${i}] (${m && m.name || '?'})`;
      if (!m || typeof m.name !== 'string' || !m.name.trim()) errors.push(`${at}: needs a name`);
      if (!m || !MAKER_KINDS[m.kind]) errors.push(`${at}: "kind" is one of ${Object.keys(MAKER_KINDS).join(', ')}`);
      if (!m || !isUrl(m.website)) errors.push(`${at}: website must be an https URL`);
      if (m && m.town !== undefined && !(m.town === 'Philadelphia' || TOWN_RE.test(m.town))) errors.push(`${at}: "town" is "Philadelphia" or a town like "Conshohocken, PA"`);
      if (m && m.camp !== undefined && m.camp !== null && !summerCamps.some(c => c.id === m.camp)) errors.push(`${at}: camp "${m.camp}" is not in the list`);
      if (m && m.checked !== undefined && m.checked !== null && !/^\d{4}-\d{2}-\d{2}$/.test(m.checked)) errors.push(`${at}: checked is YYYY-MM-DD, or null before it is read`);
    });
  }
  if (campsFile && campsFile.sweeps !== undefined) {
    if (!Array.isArray(campsFile.sweeps)) errors.push('data/camps.json: "sweeps" is a list of { kind, area, done }');
    else campsFile.sweeps.forEach((w, i) => {
      if (!w || !MAKER_KINDS[w.kind] || typeof w.area !== 'string' || !w.area.trim() || !(w.done === null || /^\d{4}-\d{2}-\d{2}$/.test(w.done || ''))) errors.push(`data/camps.json sweeps[${i}]: needs a kind (${Object.keys(MAKER_KINDS).join(', ')}), an area, and "done" (YYYY-MM-DD, or null until it is swept)`);
    });
  }
}
// ---------- events from listings: the data (step B1; docs/events.md) ----------
// data/events.json holds what program managers posted: one entry each, put there only by the site's own manager-event-
// pull requests and the owner's Publish, and never taken out. Its kinds, fields and limits are the same three places
// over: here, src/server/events.php (the site's checks and sums) and scripts/gate.mjs (the gate's); a test compares them.
const EVENT_KINDS = [['open-house', 'Open house'], ['trial', 'Free trial class'], ['show', 'Show or performance'], ['workshop', 'Workshop or one-day class'], ['night-out', 'Parents’ night out'], ['family', 'Family event'], ['info', 'Info session']];
const EVENT_KIND = Object.fromEntries(EVENT_KINDS);
const EVENT_FIELDS = ['id', 'slug', 'host', 'title', 'kind', 'topics', 'date', 'start', 'end', 'place', 'ages', 'cost', 'price', 'signup', 'link', 'note', 'from', 'status', 'posted', 'rev'];
const EVENT_MAX = { title: 70, note: 280, price: 60, place: 80, address: 120, ages: 60, link: 500 };
const allEvents = Array.isArray(eventsFile.events) ? eventsFile.events : [];
{
  if (!Array.isArray(eventsFile.events) || Object.keys(eventsFile).some(k => !['about', 'events'].includes(k))) errors.push('data/events.json: it holds one list, "events"');
  const seenIds = new Set(), seenSlugs = new Set(), hm = /^([01]\d|2[0-3]):[0-5]\d$/, iso = x => /^\d{4}-\d{2}-\d{2}$/.test(x || '') && new Date(x + 'T12:00:00Z').toISOString().slice(0, 10) === x;
  allEvents.forEach((e, i) => {
    const at = `data/events.json, event ${e && e.id ? `"${e.id}"` : i + 1}`;
    if (!e || typeof e !== 'object' || Array.isArray(e)) { errors.push(`${at}: isn't an entry`); return; }
    const odd = Object.keys(e).filter(k => !EVENT_FIELDS.includes(k)), none = EVENT_FIELDS.filter(k => !(k in e));
    if (odd.length) errors.push(`${at}: an event has no ${odd.map(k => `"${k}"`).join(', ')}`);
    if (none.length) { errors.push(`${at}: missing ${none.map(k => `"${k}"`).join(', ')}`); return; }
    if (!/^b[0-9a-f]{10}$/.test(e.id)) errors.push(`${at}: id is the site's own, "b" and ten letters and numbers`);
    if (seenIds.has(e.id)) errors.push(`${at}: duplicate id`); seenIds.add(e.id);
    if (typeof e.slug !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(e.slug) || e.slug.length > 120) errors.push(`${at}: slug is lowercase letters, numbers and dashes`);
    if (seenSlugs.has(e.slug)) errors.push(`${at}: another event has the same slug`); seenSlugs.add(e.slug);
    const host = /^([pc]):([a-z0-9-]+)$/.exec(e.host || '');
    if (!host || !(host[1] === 'p' ? programs : summerCamps).some(x => x.id === host[2])) errors.push(`${at}: host "${e.host}" isn't a listing on the site`);
    for (const k of ['title', 'ages', 'price', 'note', 'link']) if (typeof e[k] !== 'string' || e[k].length > EVENT_MAX[k] || /[\r\n]/.test(e[k])) errors.push(`${at}: ${k} is one line of up to ${EVENT_MAX[k]} characters`);
    if (!String(e.title).trim()) errors.push(`${at}: needs a title`);
    if (!EVENT_KIND[e.kind]) errors.push(`${at}: kind must be one of ${EVENT_KINDS.map(k => k[0]).join(', ')}`);
    if (!Array.isArray(e.topics) || !e.topics.length || e.topics.length > 2 || e.topics.some(t => !TYPE[t])) errors.push(`${at}: topics are one or two of ${TYPES.map(t => t.id).join(', ')}`);
    if (!iso(e.date)) errors.push(`${at}: date must be YYYY-MM-DD`);
    if (!iso(e.posted)) errors.push(`${at}: posted must be YYYY-MM-DD, the day it went on the site`);
    if (!hm.test(e.start || '')) errors.push(`${at}: start must be a time like "16:00"`);
    if (e.end !== '' && (!hm.test(e.end || '') || e.end <= e.start)) errors.push(`${at}: end must be a time after the start, or empty`);
    const pl = e.place && typeof e.place === 'object' && !Array.isArray(e.place) ? e.place : {}, keys = Object.keys(pl).sort().join(',');
    if (!(keys === 'online' && pl.online === true) && !(keys === 'onSignup' && pl.onSignup === true)) {
      if ((!pl.name && !pl.address) || Object.keys(pl).some(k => !['name', 'address', 'll'].includes(k)) || ['name', 'address'].some(k => pl[k] !== undefined && (typeof pl[k] !== 'string' || !pl[k].trim() || pl[k].length > (k === 'name' ? EVENT_MAX.place : EVENT_MAX.address)))) errors.push(`${at}: place needs a name, an address, or both; or { "online": true }; or { "onSignup": true }`);
      if (pl.ll !== undefined && (!Array.isArray(pl.ll) || pl.ll.length !== 2 || pl.ll.some(x => typeof x !== 'number') || Math.abs(pl.ll[0] - 40) > 1 || Math.abs(pl.ll[1] + 75.2) > 1.2)) errors.push(`${at}: place.ll is a latitude and longitude near Philadelphia`);
    }
    if (!['free', 'paid'].includes(e.cost)) errors.push(`${at}: cost must be "free" or "paid"`);
    if (!['none', 'required'].includes(e.signup)) errors.push(`${at}: signup must be "none" or "required"`);
    if (e.link !== '' && !isUrl(e.link)) errors.push(`${at}: link must be an https URL, or empty`);
    if (!['form', 'page', 'sheet'].includes(e.from)) errors.push(`${at}: from must be form, page or sheet`);
    if (!['live', 'cancelled', 'paused'].includes(e.status)) errors.push(`${at}: status must be live, cancelled or paused`);
    if (!Number.isInteger(e.rev) || e.rev < 1) errors.push(`${at}: rev is a whole number, 1 or more`);
  });
}
if (errors.length) {
  console.error('Data problems found. Nothing was built.\n- ' + errors.join('\n- '));
  process.exit(1);
}

// ---------- page shell ----------
const gtmHead = cfg.gtmId && !PREVIEW ? `<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${esc(cfg.gtmId)}');</script>` : '';
// Who is looking, in one word: "visitor" (never signed in on this device), "parent" or "manager". It is set before Tag
// Manager loads, so every visit and event can be split by it, and handed to Clarity as a custom tag. No name, no
// address, no listing: the word comes from the last sign-in on this device (see noteRole in src/groups.js).
const roleHead = cfg.gtmId && !PREVIEW ? `<script>(function(w){var r='visitor',s='no';try{var v=localStorage.getItem('pas-role');if(v==='parent'||v==='manager')r=v;if(localStorage.getItem('pas-in')==='1')s='yes'}catch(e){}w.dataLayer=w.dataLayer||[];w.dataLayer.push({pas_role:r,pas_signed_in:s});w.clarity=w.clarity||function(){(w.clarity.q=w.clarity.q||[]).push(arguments)};w.clarity('set','role',r);w.clarity('set','signed_in',s)})(window);</script>
` : '';
// Klaviyo's own site script, on the same pages as Tag Manager and never on the quiet ones (account, profile,
// groups, invitations, the calendar, to-do, stop links, the edit tools). It sets Klaviyo's cookie so a visit that
// started from one of its emails can be tied to that address, and records the pages seen. The key is the public one.
const KLAVIYO_KEY = cfg.alerts && cfg.alerts.klaviyoKey && !PREVIEW ? String(cfg.alerts.klaviyoKey) : '';
const klaviyoHead = KLAVIYO_KEY ? `<script async type="text/javascript" src="https://static.klaviyo.com/onsite/js/${esc(KLAVIYO_KEY)}/klaviyo.js?company_id=${esc(KLAVIYO_KEY)}"></script>
<script>!function(){if(!window.klaviyo){window._klOnsite=window._klOnsite||[];try{window.klaviyo=new Proxy({},{get:function(n,i){return"push"===i?function(){var n;(n=window._klOnsite).push.apply(n,arguments)}:function(){for(var n=arguments.length,o=new Array(n),w=0;w<n;w++)o[w]=arguments[w];var t="function"==typeof o[o.length-1]?o.pop():void 0,e=new Promise((function(n){window._klOnsite.push([i].concat(o,[function(i){t&&t(i),n(i)}]))}));return e}}})}catch(n){window.klaviyo=window.klaviyo||[],window.klaviyo.push=function(){var n;(n=window._klOnsite).push.apply(n,arguments)}}}}();</script>
` : '';
const gtmBody = cfg.gtmId && !PREVIEW ? `<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${esc(cfg.gtmId)}" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>` : '';
const correctionHref = (subject) => cfg.contactEmail ? `mailto:${cfg.contactEmail}?subject=${encodeURIComponent(subject)}` : null;

// The block: a row of rowhouses, a school with the city flag, and a bus. Drawn from a fixed seed so it never changes between builds.
// The day-off scene: the same block on a weekday with no school. Morning light, the school shut, the bus asleep
// out front, an empty swing and a kite going up. It sits on a yellow band, so the page reads as a different day.
function dayScene() {
  let seed = 23;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const G = 122;   // where things stand on the grass
  // the block behind the park, hazy in the morning sun
  let far = '', x = -10;
  while (x < 2010) { const w = 40 + Math.floor(rnd() * 26), h = 30 + Math.floor(rnd() * 40); far += `<rect class="far" x="${x}" y="${G - h - 4}" width="${w + 1}" height="${h + 8}"/>`; x += w; }
  const tree = (tx, r) => `<rect class="trunk" x="${tx - 2.5}" y="${G - r - 14}" width="5" height="${r + 16}"/><circle class="leaf2" cx="${tx - r * 0.35}" cy="${G - r - 20}" r="${r}"/><circle class="leaf" cx="${tx + r * 0.3}" cy="${G - r - 26}" r="${r * 0.9}"/>`;
  const trees = [[120, 20], [330, 16], [520, 22], [705, 17], [1265, 21], [1430, 16], [1620, 22], [1830, 18]].map(([tx, r]) => tree(tx, r)).join('');
  // the school, shades down
  const sx = 820, sw = 130, sy = 44;
  let school = `<rect class="sc" x="${sx}" y="${sy}" width="${sw}" height="${G - sy}"/><rect class="sct" x="${sx - 2}" y="${sy - 5}" width="${sw + 4}" height="6"/><polygon class="sc" points="${sx + 35},${sy - 5} ${sx + 65},${sy - 20} ${sx + 95},${sy - 5}"/>`;
  for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++) school += `<rect class="shade" x="${sx + 10 + c * 23.5}" y="${sy + 12 + r * 26}" width="14" height="16"/>`;
  school += `<rect class="sct" x="${sx + 54}" y="${G - 24}" width="22" height="24"/>`;
  // the bus, parked and asleep
  let bus = `<rect class="by" x="0" y="0" width="50" height="21" rx="4"/><rect class="by" x="44" y="8" width="13" height="13" rx="3"/>`;
  for (let i = 0; i < 4; i++) bus += `<rect class="bw" x="${5 + i * 10.5}" y="4" width="7.5" height="7" rx="1"/>`;
  bus += `<circle class="wh" cx="12" cy="22" r="5"/><circle class="hub" cx="12" cy="22" r="1.8"/><circle class="wh" cx="42" cy="22" r="5"/><circle class="hub" cx="42" cy="22" r="1.8"/>`;
  const zs = [[1012, G - 30, 9], [1021, G - 41, 12], [1033, G - 54, 15]].map(([zx, zy, size]) => `<text class="zz" x="${zx}" y="${zy}" font-size="${size}">z</text>`).join('');
  // a swing set, one seat moving
  const wx = 1064, top = G - 50;
  const swing = `<path class="frame" d="M${wx - 22},${G} L${wx - 14},${top} H${wx + 34} L${wx + 42},${G}"/><g class="swing" style="transform-origin:${wx + 10}px ${top}px"><path class="rope" d="M${wx + 4},${top} V${G - 14} M${wx + 16},${top} V${G - 14}"/><rect class="seat" x="${wx + 1}" y="${G - 15}" width="18" height="4" rx="2"/></g>`;
  // someone small flying a kite: the string turns about the hand that holds it
  const hx = 1152, hy = G - 22, kx = 1112, ky = 28;
  const flyer = `<circle class="kid" cx="${hx + 5}" cy="${G - 27}" r="4.5"/><path class="kid" d="M${hx + 1},${G - 21} h8 l2,21 h-12z"/><path class="arm" d="M${hx + 3},${G - 19} L${hx},${hy}"/>`;
  const kite = `<g class="kite" style="transform-origin:${hx}px ${hy}px"><path class="string" d="M${hx},${hy} L${kx},${ky + 16}"/><path class="tail" d="M${kx},${ky + 16} q-7,8 0,15 t0,15"/><polygon class="bow" points="${kx - 5},${ky + 28} ${kx + 4},${ky + 31} ${kx - 4},${ky + 35}"/><polygon class="bow" points="${kx + 5},${ky + 41} ${kx - 4},${ky + 44} ${kx + 4},${ky + 48}"/><polygon class="kt" points="${kx},${ky - 16} ${kx + 12},${ky} ${kx},${ky + 16} ${kx - 12},${ky}"/><path class="spar" d="M${kx},${ky - 16} V${ky + 16} M${kx - 12},${ky} H${kx + 12}"/></g>`;
  return `<svg class="street dayscene" viewBox="0 0 2000 140" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">${far}<path class="grass" d="M0,${G - 6} Q500,${G - 16} 1000,${G - 4} T2000,${G - 8} V140 H0Z"/>${trees}${school}<path class="grass2" d="M0,${G + 2} Q520,${G - 4} 1000,${G} T2000,${G} V140 H0Z"/><g transform="translate(962,${G - 26})">${bus}</g>${zs}${swing}${flyer}${kite}</svg>`;
}

// Saturday on the block, for the weekend classes page: the same row houses with a studio where the school would be,
// notes drifting up from its window, balloons by the door and someone arriving by bike.
function weekendScene() {
  let seed = 37;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const G = 128;
  const house = (x, w) => {
    const h = 54 + Math.floor(rnd() * 44), y = G - h, cols = w >= 56 ? 3 : 2, rows = Math.max(1, Math.floor((h - 38) / 22));
    const gap = (w - cols * 8) / (cols + 1);
    let s = `<rect class="hs${1 + Math.floor(rnd() * 3)}" x="${x}" y="${y}" width="${w}" height="${h}"/><rect class="cn" x="${x - 1}" y="${y - 4}" width="${w + 2}" height="5"/>`;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++)
      s += `<rect class="${rnd() < 0.18 ? 'wl' : 'wd'}" x="${(x + gap + c * (8 + gap)).toFixed(1)}" y="${y + 10 + r * 22}" width="8" height="12"/>`;
    return s + `<rect class="dr" x="${(x + w / 2 - 5).toFixed(1)}" y="${G - 18}" width="10" height="18"/>`;
  };
  const run = (from, to) => { let s = '', x = from; while (x < to) { let w = 44 + Math.floor(rnd() * 22); if (to - x - w < 40) w = to - x; s += house(x, w); x += w; } return s; };
  // the studio: a sign over the top, a striped awning, one big lit window and a door
  const sx = 868, sw = 124, sy = 56;
  let studio = `<rect class="sc" x="${sx}" y="${sy}" width="${sw}" height="${G - sy}"/><rect class="sct" x="${sx - 2}" y="${sy - 5}" width="${sw + 4}" height="6"/><rect class="sign" x="${sx + 22}" y="${sy - 21}" width="${sw - 44}" height="16" rx="3"/>`;
  for (let i = 0; i < 5; i++) studio += `<circle class="bulb" cx="${sx + 34 + i * 14}" cy="${sy - 13}" r="2.6"/>`;
  for (let i = 0; i < 8; i++) studio += `<polygon class="${i % 2 ? 'aw2' : 'aw1'}" points="${sx - 4 + i * 16.5},${sy + 22} ${sx + 12.5 + i * 16.5},${sy + 22} ${sx + 10.5 + i * 16.5},${sy + 34} ${sx - 6 + i * 16.5},${sy + 34}"/>`;
  studio += `<rect class="scw" x="${sx + 12}" y="${sy + 40}" width="58" height="22" rx="2"/><rect class="sct" x="${sx + 40}" y="${sy + 40}" width="2" height="22"/><rect class="sct" x="${sx + 86}" y="${G - 32}" width="24" height="32"/><circle class="knob" cx="${sx + 105}" cy="${G - 15}" r="1.6"/>`;
  // three notes rising from the window, one after another
  const note = (nx, ny, k) => `<g class="note n${k}"><ellipse cx="${nx}" cy="${ny}" rx="3.6" ry="2.7" transform="rotate(-20 ${nx} ${ny})"/><path d="M${nx + 3.2},${ny - 1} V${ny - 13} q5,1 5.5,6"/></g>`;
  const notes = note(sx + 26, sy + 30, 1) + note(sx + 44, sy + 26, 2) + note(sx + 60, sy + 32, 3);
  // two balloons tied by the door
  const bx = sx + sw + 9;
  const balloons = `<g class="balloons"><path class="bstr" d="M${bx},${G - 4} Q${bx - 3},${G - 24} ${bx - 4},${G - 44} M${bx},${G - 4} Q${bx + 5},${G - 22} ${bx + 7},${G - 36}"/><ellipse class="bal1" cx="${bx - 4}" cy="${G - 52}" rx="6.5" ry="8"/><ellipse class="bal2" cx="${bx + 7}" cy="${G - 44}" rx="6.5" ry="8"/></g>`;
  // someone small on a bike, riding in from the left and stopping outside
  const kx = sx - 44, wy = G - 7;
  const bike = `<g class="bike"><g transform="translate(${kx},0)"><circle class="tyre" cx="0" cy="${wy}" r="6.5"/><circle class="tyre" cx="23" cy="${wy}" r="6.5"/><path class="bfr" d="M0,${wy} L8,${wy - 11} H18 L23,${wy} M8,${wy - 11} L12,${wy} L18,${wy - 11} M18,${wy - 11} L20,${wy - 16} h4 M6,${wy - 13} h6"/><path class="rider" d="M9,${wy - 13} L12,${wy - 26} L20,${wy - 17}"/><circle class="rhead" cx="12.5" cy="${wy - 31}" r="4.4"/><path class="rhelm" d="M8,${wy - 32} a4.6,4.6 0 0 1 9.2,0z"/></g></g>`;
  return `<svg class="street wkndscene" viewBox="0 0 2000 140" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">${run(-10, sx)}${studio}${run(sx + sw, 2010)}<rect class="st" x="0" y="${G}" width="2000" height="12"/>${notes}${balloons}${bike}</svg>`;
}

// A summer day, for the summer camps page: a turning sun, slow clouds, tents on the grass with a pennant flying,
// and two kids running through a sprinkler.
function summerScene() {
  let seed = 53;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const G = 124;
  let far = '', x = -10;
  while (x < 2010) { const w = 38 + Math.floor(rnd() * 30), h = 22 + Math.floor(rnd() * 34); far += `<rect class="far" x="${x}" y="${G - h - 8}" width="${w + 1}" height="${h + 12}"/>`; x += w; }
  const cx = 1126, cy = 34;
  let rays = '';
  for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; rays += `<line x1="${(cx + Math.cos(a) * 20).toFixed(1)}" y1="${(cy + Math.sin(a) * 20).toFixed(1)}" x2="${(cx + Math.cos(a) * 28).toFixed(1)}" y2="${(cy + Math.sin(a) * 28).toFixed(1)}"/>`; }
  const sun = `<g class="rays" style="transform-origin:${cx}px ${cy}px">${rays}</g><circle class="sun" cx="${cx}" cy="${cy}" r="14"/>`;
  const cloud = (px, py, k, sc) => `<g class="cloud c${k}" transform="translate(${px},${py}) scale(${sc})"><ellipse cx="0" cy="0" rx="22" ry="8"/><ellipse cx="-12" cy="-6" rx="11" ry="8"/><ellipse cx="8" cy="-8" rx="13" ry="10"/></g>`;
  const clouds = `<g class="drift d1">${cloud(880, 30, 1, 1)}${cloud(300, 26, 1, 1.2)}${cloud(1560, 34, 1, 1.1)}</g><g class="drift d2">${cloud(1010, 52, 2, .7)}${cloud(560, 48, 2, .8)}${cloud(1800, 50, 2, .75)}</g>`;
  const tree = (tx, r) => `<rect class="trunk" x="${tx - 2.5}" y="${G - r - 12}" width="5" height="${r + 14}"/><circle class="leaf2" cx="${tx - r * 0.35}" cy="${G - r - 18}" r="${r}"/><circle class="leaf" cx="${tx + r * 0.3}" cy="${G - r - 24}" r="${r * 0.9}"/>`;
  const trees = [[90, 19], [270, 15], [470, 21], [660, 16], [812, 18], [1210, 17], [1390, 21], [1590, 16], [1790, 20], [1940, 15]].map(([tx, r]) => tree(tx, r)).join('');
  const tent = (tx, w, h, k) => `<polygon class="tent${k}" points="${tx},${G} ${tx + w / 2},${G - h} ${tx + w},${G}"/><polygon class="flap" points="${tx + w / 2 - w * 0.13},${G} ${tx + w / 2},${G - h * 0.62} ${tx + w / 2 + w * 0.13},${G}"/>`;
  const tents = tent(862, 62, 44, 1) + tent(918, 46, 32, 2);
  const px = 990;
  const flag = `<line class="pole" x1="${px}" y1="${G}" x2="${px}" y2="${G - 58}"/><g class="pennant" style="transform-origin:${px}px ${G - 52}px"><polygon points="${px},${G - 58} ${px + 26},${G - 52} ${px},${G - 46}"/></g>`;
  // the sprinkler: three arcs of drops, and two kids either side of it
  const qx = 1052;
  const spray = `<rect class="spk" x="${qx - 3}" y="${G - 5}" width="6" height="5" rx="1"/><path class="drops" d="M${qx},${G - 5} q-16,-40 -34,-2"/><path class="drops" d="M${qx},${G - 5} q0,-46 0,-34"/><path class="drops" d="M${qx},${G - 5} q16,-40 34,-2"/>`;
  const kid = (ax, up) => `<circle class="kid" cx="${ax}" cy="${G - 27}" r="4.4"/><path class="kid" d="M${ax - 4},${G - 21} h8 l2,21 h-12z"/><path class="arm" d="M${ax - 3},${G - 19} l${up ? '-7,-9' : '-7,4'} M${ax + 3},${G - 19} l${up ? '7,-9' : '7,4'}"/>`;
  const kids = `<g class="hop h1">${kid(qx - 30, true)}</g><g class="hop h2">${kid(qx + 32, false)}</g>`;
  return `<svg class="street summerscene" viewBox="0 0 2000 140" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">${clouds}${sun}${far}<path class="grass" d="M0,${G - 6} Q500,${G - 18} 1000,${G - 5} T2000,${G - 9} V140 H0Z"/>${trees}${tents}${flag}<path class="grass2" d="M0,${G + 3} Q520,${G - 3} 1000,${G + 1} T2000,${G} V140 H0Z"/>${spray}${kids}</svg>`;
}

function street(mode) {   // 'go': the bus drives in; 'parked': still; 'out': school's out, the kids board and the bus leaves
  let seed = 11;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const G = 128; // ground line
  const house = (x, w) => {
    const h = 58 + Math.floor(rnd() * 46), y = G - h, cols = w >= 56 ? 3 : 2, rows = Math.max(1, Math.floor((h - 38) / 22));
    const gap = (w - cols * 8) / (cols + 1);
    let s = `<rect class="hs${1 + Math.floor(rnd() * 3)}" x="${x}" y="${y}" width="${w}" height="${h}"/><rect class="cn" x="${x - 1}" y="${y - 4}" width="${w + 2}" height="5"/>`;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++)
      s += `<rect class="${rnd() < 0.3 ? 'wl' : 'wd'}" x="${(x + gap + c * (8 + gap)).toFixed(1)}" y="${y + 10 + r * 22}" width="8" height="12"/>`;
    return s + `<rect class="dr" x="${(x + w / 2 - 5).toFixed(1)}" y="${G - 18}" width="10" height="18"/>`;
  };
  const run = (from, to) => { let s = '', x = from; while (x < to) { let w = 44 + Math.floor(rnd() * 22); if (to - x - w < 40) w = to - x; s += house(x, w); x += w; } return s; };
  const sx = 820, sw = 140, sy = 30;
  let school = `<rect class="sc" x="${sx}" y="${sy}" width="${sw}" height="${G - sy}"/><rect class="sct" x="${sx - 2}" y="${sy - 5}" width="${sw + 4}" height="6"/><polygon class="sc" points="${sx + 40},${sy - 5} ${sx + 70},${sy - 22} ${sx + 100},${sy - 5}"/>`;
  for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++) school += `<rect class="${r === 1 && c === 2 ? 'sc' : 'scw'}" x="${sx + 12 + c * 25}" y="${sy + 14 + r * 30}" width="14" height="18"/>`;
  school += `<rect class="sct" x="${sx + 58}" y="${G - 30}" width="24" height="30"/><line class="pole" x1="${sx + sw - 16}" y1="${sy - 5}" x2="${sx + sw - 16}" y2="${sy - 36}"/><rect class="fb" x="${sx + sw - 15}" y="${sy - 36}" width="6" height="11"/><rect class="fy" x="${sx + sw - 9}" y="${sy - 36}" width="6" height="11"/><rect class="fb" x="${sx + sw - 3}" y="${sy - 36}" width="6" height="11"/>`;
  let bus = `<rect class="by" x="0" y="0" width="50" height="21" rx="4"/><rect class="by" x="44" y="8" width="13" height="13" rx="3"/><rect class="stop" x="0" y="11" width="2.5" height="5"/>`;
  for (let i = 0; i < 4; i++) bus += `<rect class="bw" x="${5 + i * 10.5}" y="4" width="7.5" height="7" rx="1"/>`;
  bus += `<circle class="wh" cx="12" cy="22" r="5"/><circle class="hub" cx="12" cy="22" r="1.8"/><circle class="wh" cx="42" cy="22" r="5"/><circle class="hub" cx="42" cy="22" r="1.8"/>`;
  // the afternoon sky behind the block: a sun in the gap between two rowhouses, and a few clouds over the roofs
  const ux = 1040, uy = 43;
  let rays = '';
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; rays += `<line x1="${(ux + Math.cos(a) * 26).toFixed(1)}" y1="${(uy + Math.sin(a) * 26).toFixed(1)}" x2="${(ux + Math.cos(a) * 33).toFixed(1)}" y2="${(uy + Math.sin(a) * 33).toFixed(1)}"/>`; }
  const cloud = (px, py, k, sc) => `<g class="cloud c${k}" transform="translate(${px},${py}) scale(${sc})"><ellipse cx="0" cy="0" rx="22" ry="8"/><ellipse cx="-12" cy="-6" rx="11" ry="8"/><ellipse cx="8" cy="-8" rx="13" ry="10"/></g>`;
  const sky = `<g class="sky"><g class="sunwrap"><g class="rays" style="transform-origin:${ux}px ${uy}px">${rays}</g><circle class="sun" cx="${ux}" cy="${uy}" r="21"/></g><g class="drift d1">${cloud(1128, 20, 1, .85)}${cloud(590, 22, 1, 1)}${cloud(1700, 18, 1, .9)}</g><g class="drift d2">${cloud(1380, 26, 2, .7)}${cloud(330, 24, 2, .75)}${cloud(1900, 30, 2, .7)}</g></g>`;
  // school's out: five kids come through the door one by one, hop along the sidewalk to the bus door and climb in
  const KID = [['#F2C9A5', '#6B3FA0', '#F3C613'], ['#8D5524', '#2C8444', '#CC3000'], ['#E0AC69', '#CC3000', '#1763B8'], ['#5C3A21', '#1763B8', '#6B3FA0'], ['#C68642', '#C8541E', '#2C8444']];
  const kids = mode === 'out' ? `<g transform="translate(${sx + 72},${G}) scale(1.25)">${KID.map(([skin, shirt, pack], i) => `<g class="kid" style="--d:${(0.5 + i * 0.75).toFixed(2)}s"><g class="hop"><rect class="kp" x="-9" y="-13" width="5" height="8" rx="2" fill="${pack}"/><rect x="-5.5" y="-14" width="11" height="12" rx="3.5" fill="${shirt}"/><circle cx="0" cy="-18.5" r="4.6" fill="${skin}"/><rect x="-4.5" y="-3" width="3.4" height="4" rx="1" fill="#0B2140"/><rect x="1.1" y="-3" width="3.4" height="4" rx="1" fill="#0B2140"/></g></g>`).join('')}</g>` : '';
  return `<svg class="street${mode === 'go' ? ' go' : mode === 'out' ? ' out' : ''}" viewBox="0 0 2000 140" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">${sky}${run(-10, sx)}${school}${run(sx + sw, 2010)}<rect class="st" x="0" y="${G}" width="2000" height="12"/>${kids}<g class="bus"><g transform="translate(968,${G - 22})">${bus}</g></g></svg>`;
}

// Kids' Playground's little bulb, on its menu button
const KC_BULB = '<svg class="nav-kc-bulb" viewBox="0 0 24 30" width="20" height="25" aria-hidden="true" focusable="false"><path d="M8.5 20C8.5 17 3 15 3 10C3 5 7 1.5 12 1.5S21 5 21 10C21 15 15.5 17 15.5 20Z" fill="#F3C613" stroke="#0B2140" stroke-width="1.6"/><rect x="8.3" y="20" width="7.4" height="3" rx="1.5" fill="#E6F2FF" stroke="#0B2140" stroke-width="1.3"/><rect x="8.8" y="23" width="6.4" height="3" rx="1.5" fill="#96C9FF" stroke="#0B2140" stroke-width="1.3"/><circle cx="9.3" cy="9.5" r="1.4" fill="#0B2140"/><circle cx="14.7" cy="9.5" r="1.4" fill="#0B2140"/><path d="M9.3 12.6Q12 15.4 14.7 12.6" fill="none" stroke="#0B2140" stroke-width="1.4" stroke-linecap="round"/></svg>';
// "Get the app" (the menu on a phone, the footer, the Parent Portal): where the browser offers its own install prompt
// (Chrome, Edge and Samsung Internet, on Android and on computers) the button opens it; everywhere else site.js opens
// this window at the steps for that device (data-plat): an iPhone or iPad, Safari on a Mac, an Android browser that
// didn't offer a prompt, a computer whose browser didn't (most often because it's already installed).
const APP_PHONE = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M7 1h10a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2zm0 3v14h10V4zm5 15.2a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z"/></svg>';
const getAppDialog = () => `
<dialog id="getapp" class="pas-dialog getapp" aria-labelledby="getapp-h"><div class="pas-dialog-in">
  <img class="getapp-ic" src="/icon-192.png${stamp('src/static/icon-192.png')}" alt="" width="64" height="64">
  <h2 id="getapp-h">${T(`Get the Philly After School app`)}</h2>
  <div data-plat="ios" hidden>
    <p>${T(`On an iPhone or iPad, Apple has you add it yourself. It takes three taps:`)}</p>
    <ol class="getapp-steps"><li>${T(`Tap Share (the square with an arrow).`)}</li><li>${T(`Choose “Add to Home Screen”, then “Add”.`)}</li><li>${T(`Open it from your Home Screen. With an account, log in there once.`)}</li></ol>
    <p class="hint">${T(`Reading this inside Instagram or Facebook? Open the page in Safari first.`)} ${T(`On an iPhone, the Home Screen copy is also how notifications for the dates you follow reach you.`)}</p>
  </div>
  <div data-plat="android" hidden>
    <ol class="getapp-steps"><li>${T(`Open your browser’s menu (the three dots).`)}</li><li>${T(`Choose “Add to Home screen” or “Install app”.`)}</li></ol>
    <p class="hint">${T(`Reading this inside Instagram or Facebook? Open the page in Chrome first.`)}</p>
  </div>
  <div data-plat="mac" hidden>
    <ol class="getapp-steps"><li>${T(`In the menu bar at the top of the screen, choose File.`)}</li><li>${T(`Choose “Add to Dock”, then “Add”.`)}</li></ol>
    <p class="hint">${T(`It opens in its own window, from the Dock. Safari on an older Mac doesn’t have this; Chrome or Edge can install it there.`)}</p>
  </div>
  <div data-plat="desktop" hidden>
    <p>${T(`Your browser didn’t offer to install it just now. Most often that means it’s already installed, so look for it with your apps. If not:`)}</p>
    <ol class="getapp-steps"><li>${T(`Click the install icon at the right end of the address bar.`)}</li><li>${T(`Or open the browser’s menu and choose “Install Philly After School” (Chrome keeps it under “Cast, save and share”, Edge under “Apps”).`)}</li></ol>
  </div>
  <p class="hint">${T(`It’s this same site, kept like an app: free, nothing from an app store, and it opens right to your plans.`)}</p>
  <button type="button" class="btn primary" data-dialog-close>${T(`Got it`)}</button>
</div></dialog>`;
function layout({ title, description, pathName, depth, current, hero, body, scripts = '', fragment = false, showStreet = false, noindex = false, jsonLd = null, roomy = false, first = '', theme = '', shareImage = null, shareText = '', quiet = false, next = '', headEnd = '' }) {
  const canonical = cfg.siteUrl + '/' + pathName;
  jsonLd = withGatedLd(jsonLd, (hero || '') + (body || ''));   // sign-up dates for signed-in visitors: say so to search engines
  // Search results show about 60 characters of a title and 155 of a description (scripts/snippets.mjs). The site name
  // is added to a title only when both fit; a long description ends at a whole sentence, or a clause, that fits.
  const fullTitle = pathName === '' ? (PREVIEW ? cfg.siteName : `${cfg.siteName}: ${cfg.tagline}`) : withSiteName(title, cfg.siteName);
  description = fitDescription(description);
  // The menu: Programs and Schedule Builder, each a <details> group (so it works without scripts) whose first item is
  // the whole list; on a wide screen the script opens a group on hover and sends the label itself to that list, and the
  // first item is hidden there. Then Sponsored (while its switch is on), Suggestion Box and About as plain links, and the
  // account button.
  // the Kids' Playground button's little bulb, drawn like the bulbs on Kids' Playground
  const navHref = to => { const p = to.split(/[#?]/)[0]; return link(p, depth) + to.slice(p.length); };   // a link may carry ?kind= or #part
  const menus = [
    ['Programs', 'all-programs/', [['all-programs/', 'All Programs'], ['programs/', 'After School'], ...(programs.some(p => p.weekend) ? [['weekends/', 'Weekend Activities']] : []), ...(daysOff ? [[dayCampsPath, 'Day Camps']] : []), ...(summerCamps.length ? [['summer-camps/', 'Summer Camps']] : []), ...(SIGNUP_DATES ? [[datesPath, 'Sign-up Dates']] : []), ...(BULLETIN_LISTED ? [[bulletinPath, 'Events']] : [])]],
    ['Schedule Builder', 'schedules/', [['schedules/', 'Build a Schedule'], ['board/', 'After School'], ...(daysOff ? [[offPath, 'Days Off']] : []), ...(summerCamps.length ? [['summer-schedule/', 'Summer']] : []), ...(GROUPS && daysOff ? [['calendar/', 'My Calendar']] : [])]],
  ];
  // Account Features: a page for each thing an account does, for someone signed out (signed in, the Parent Portal and
  // Kids' Playground buttons take its place). It's the one way to Kids' Playground before signing in: the open site doesn't
  // push kids' things anywhere else.
  const featMenu = GROUPS ? ['Account Features', featPath, [[featPath, 'All Account Features'], ...FEATS().map(([f, label]) => [featPath + f + '/', label])], 'when-out nav-feat'] : null;
  const group = ([label, top, items, cls]) => {
    const here = items.some(([to]) => !to.includes('#') && pathName.startsWith(to));
    return `<details class="menu${cls ? ' ' + cls : ''}${here ? ' here' : ''}" data-top="${navHref(top)}"><summary>${label}</summary><ul>${items.map(([to, text]) => `<li${to === top ? ' class="menu-all"' : ''}><a href="${navHref(to)}"${to === pathName ? ' aria-current="page"' : ''}>${text}</a></li>`).join('')}</ul></details>`;
  };
  // The Sponsored page (step P7), while its switch is on: a plain link in the bar, first after the menus, so the listings
  // that pay for a tile are a tap away from any page, not only from the footer. Not on the quiet pages (the account,
  // the profile, Kids' Playground, the edit pages): nothing paid is pointed to from a child's screen or a private one.
  const sponsoredLink = SPONSORED && !quiet ? `<a class="nav-sp" href="${link(sponsoredPath, depth)}"${pathName === sponsoredPath ? ' aria-current="page"' : ''}>Sponsored</a>` : '';
  const nav = menus.map(group).join('') + (featMenu ? group(featMenu) : '') + sponsoredLink + `${GROUPS && !PREVIEW ? '<a class="nav-app" href="#getapp" data-getapp>Get the app</a>' : ''}<a class="nav-more" href="${link('suggest/', depth)}"${pathName.startsWith('suggest/') || pathName.startsWith('ideas/') || pathName.startsWith('schools/request/') ? ' aria-current="page"' : ''}>Suggestion Box</a><a class="nav-more" href="${link('about/', depth)}"${pathName === 'about/' ? ' aria-current="page"' : ''}>About</a>${GROUPS
    ? `<a class="when-in nav-acct" href="${link('profile/', depth)}"${pathName === 'profile/' ? ' aria-current="page"' : ''}>My Profile</a><a class="nav-cta when-out" href="${link('register/', depth)}${next ? '?next=' + next : ''}">Create a free account</a><a class="nav-cta when-in" href="${link('account/', depth)}"${pathName === 'account/' ? ' aria-current="page"' : ''}${NEWS.length ? ` data-news="${NEWS[0].date}"` : ''}${PM_LISTED ? ' data-pm="1"' : ''}${LISTING_PAGE ? ' data-lp="1"' : ''}>Parent Portal<span class="news-dot" hidden><span class="vh"> (something new)</span></span></a>${KIDS ? `<a class="when-in nav-kc" href="${link(kidsPath, depth)}"${pathName === kidsPath ? ' aria-current="page"' : ''}>${KC_BULB}<span class="vh">Kids’ </span>Playground</a>` : ''}`
    : `<a class="nav-cta" href="${link('support/', depth)}"${current === 'support/' ? ' aria-current="page"' : ''}>Help the site keep going</a>`}`;
  const head = `${first}${fragment || quiet ? '' : roleHead + gtmHead + '\n' + klaviyoHead}<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canonical)}">${noindex ? '\n<meta name="robots" content="noindex">' : ''}
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(shareText || description)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:site_name" content="${esc(cfg.siteName)}">
<meta property="og:image" content="${cfg.siteUrl}/${shareImage && shareImage.page ? sharePagePath(pathName) + sharePageStamp(hero, showStreet) : (shareImage ? shareImage.file : 'share.png') + stamp('src/static/' + (shareImage ? shareImage.file : 'share.png'))}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(shareImage ? shareImage.alt : `${cfg.siteName}: a row of Philadelphia rowhouses, a school and a yellow school bus`)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${link('favicon.svg', depth)}${stamp('src/static/favicon.svg')}" type="image/svg+xml">
<link rel="icon" href="${link('favicon.png', depth)}${stamp('src/static/favicon.png')}" type="image/png" sizes="48x48">
<link rel="apple-touch-icon" href="${link('apple-touch-icon.png', depth)}${stamp('src/static/apple-touch-icon.png')}">${GROUPS && !PREVIEW ? `
<link rel="manifest" href="${link('manifest.json', depth)}">` : ''}
<meta name="color-scheme" content="only light">
<meta name="theme-color" content="#0A3566">
<link rel="preload" href="${link('assets/fonts/atkinson-hyperlegible-latin-400-normal.woff2', depth)}" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${link('assets/fonts/luckiest-guy-latin-400-normal.woff2', depth)}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${link('assets/site.css', depth)}${CSS_V}">${headEnd}${jsonLd ? '\n<script type="application/ld+json">' + JSON.stringify(jsonLd).replace(/</g, '\\u003c') + '</script>' : ''}`;
  // Edit mode (see /edit/) loads a second script. This tells site.js where to find it and where edits are sent.
  const editCfg = { js: link('assets/edit.js', depth) + EDIT_V, send: PREVIEW ? '' : link('edit/send.php', depth), home: link('edit/', depth), contact: cfg.contactEmail || '' };
  // The strip above the menu holds "Log in" for someone who isn't signed in, and, on its other side, the way in for
  // the people who run a program: "Claim your listing". The menu's own button is "Create a free
  // account" for them and "Your account" once this browser has signed in. Which shows is decided before the page
  // paints, from a flag the account pages keep in this browser (no request is made).
  const topbar = GROUPS ? `<div class="band topstrip when-out${theme ? ' ' + theme : ''}"><div class="topbar"><div class="in">
    <span class="top-claim"><span class="top-wide">Run a program or camp?</span><span class="top-narrow">Run a program?</span> <a href="${link('managers/', depth)}">Claim your listing</a></span>
    <span class="top-login"><span class="top-wide">Already have an account?</span> <a href="${link('account/', depth)}${next ? '?next=' + next : ''}">Log in</a></span>
  </div></div></div>
` : '';
  const page = `${quiet ? '' : gtmBody}<script>document.documentElement.className+=' js';${quiet ? "document.documentElement.setAttribute('data-quiet','');" : ''}try{if(localStorage.getItem('pas-in')==='1'){document.documentElement.className+=' signed';if(localStorage.getItem('pas-role')==='parent')document.documentElement.className+=' parent'}}catch(e){}</script>
${topbar}<header class="band sitebar${theme ? ' ' + theme : ''}">
  <div class="in bar">
    <a class="brand" href="${link('', depth)}"><img class="logo" src="${link('logo.png', depth)}${stamp('src/static/logo.png')}" alt="${esc(cfg.siteName)}" width="773" height="240"></a>
    <button type="button" class="menu-btn" aria-expanded="false" aria-controls="site-nav"><span class="menu-bars" aria-hidden="true"></span>Menu</button>
    <nav class="nav" id="site-nav" aria-label="Site">${nav}</nav>
  </div>
</header>
<div class="band pagehead${theme ? ' ' + theme : ''}">
  <div class="in hero">
${hero}
  </div>
  ${showStreet === 'dayoff' ? dayScene() : showStreet === 'weekend' ? weekendScene() : showStreet === 'summer' ? summerScene() : showStreet ? street(showStreet) : ''}
</div>
<main class="wrap${roomy ? ' roomy' : ''}">
${body}
</main>
<footer class="foot"><div class="in">
  <nav class="foot-cols" aria-label="Footer">
    <div class="foot-brand">
      <a class="brand" href="${link('', depth)}"><img class="logo" src="${link('logo-text.png', depth)}${stamp('src/static/logo-text.png')}" alt="${esc(cfg.siteName)}" width="479" height="184"></a>
      <p>${T(`After-school programs in Philadelphia, sorted by the school your child goes to.`)}</p>
      ${cfg.supportUrl ? `<p class="foot-support"><span>${T(`Created and run by the Silverbauers.`)}</span> <a class="btn foot-cta" href="${link('support/', depth)}">Help the site keep going</a></p>` : ''}
      ${GROUPS && !PREVIEW ? `<p class="foot-app"><button type="button" class="btn foot-app-btn" data-getapp>${APP_PHONE}${T(`Get the app`)}</button></p>` : ''}
      ${isUrl(cfg.instagram) ? `<p class="foot-social"><a href="${esc(cfg.instagram)}" target="_blank" rel="noopener me"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r="1.1" fill="currentColor" stroke="none"/></svg>${T(`@phillyafterschool on Instagram`)}</a></p>` : ''}
    </div>
    <div>
      <h2><a href="${link('all-programs/', depth)}">${T(`Programs`)}</a></h2>
      <ul>
        <li><a href="${link('programs/', depth)}">${T(`After School`)}</a></li>
        ${programs.some(p => p.weekend) ? `<li><a href="${link('weekends/', depth)}">${T(`Weekend Activities`)}</a></li>` : ''}
        ${daysOff ? `<li><a href="${link(dayCampsPath, depth)}">${T(`Day Camps`)}</a></li>` : ''}
        ${summerCamps.length ? `<li><a href="${link('summer-camps/', depth)}">${T(`Summer Camps`)}</a></li>` : ''}
        ${SPONSORED && !quiet ? `<li><a href="${link(sponsoredPath, depth)}">${T(`Sponsored`)}</a></li>` : ''}
        ${SIGNUP_DATES ? `<li><a href="${link(datesPath, depth)}">${T(`Sign-up Dates`)}</a></li>` : ''}
        ${BULLETIN_LISTED ? `<li><a href="${link(bulletinPath, depth)}">${T(`Events`)}</a></li>` : ''}
        <li><a href="${link('schools/', depth)}">${T(`By School`)}</a></li>
        <li><a href="${link('neighborhoods/', depth)}">${T(`By Neighborhood`)}</a></li>
        <li><a href="${link('types/', depth)}">${T(`By Type`)}</a></li>
        <li><a href="${link('by-day/', depth)}">${T(`By Day of Week`)}</a></li>
      </ul>
    </div>
    <div>
      <h2><a href="${link('schedules/', depth)}">${T(`Schedule Builder`)}</a></h2>
      <ul>
        <li><a href="${link('board/', depth)}">${T(`After School`)}</a></li>
        ${daysOff ? `<li><a href="${link(offPath, depth)}">${T(`Days Off`)}</a></li>` : ''}
        ${summerCamps.length ? `<li><a href="${link('summer-schedule/', depth)}">${T(`Summer`)}</a></li>` : ''}
        ${GROUPS && daysOff ? `<li><a href="${link('calendar/', depth)}">${T(`My Calendar`)}</a></li>` : ''}
        ${ALERTS ? `<li><a href="${link(alertsPath, depth)}">${T(`Reminders by Email`)}</a></li>` : ''}
        ${GROUPS ? `<li><a href="${link('profile/', depth)}">${T(`My Profile`)}</a></li>` : ''}
      </ul>
    </div>${GROUPS ? `
    <div>
      <h2><a href="${link(featPath, depth)}">${T(`Account Features`)}</a></h2>
      <ul>
        ${FEATS().map(([f, label]) => `<li><a href="${link(featPath + f + '/', depth)}">${T(label)}</a></li>`).join('\n        ')}
        <li class="when-out"><a href="${link('register/', depth)}">${T(`Create a free account`)}</a></li>
      </ul>
    </div>` : ''}
    <div>
      <h2><a href="${link('about/', depth)}">${T(`About`)}</a></h2>
      <ul>
        <li><a href="${link('about/', depth)}">${T(`The Story`)}</a></li>
        <li><a href="${link('suggest/', depth)}">${T(`Suggestion Box`)}</a></li>
        <li><a href="${link('review/', depth)}">${T(`Write a Review`)}</a></li>${GROUPS ? `
        <li><a href="${link('managers/', depth)}">${T(`For Program Managers`)}</a></li>` : ''}
        <li><a href="${link('contact/', depth)}">${T(`Contact`)}</a></li>
        <li><a href="${link('privacy/', depth)}">${T(`Privacy`)}</a></li>${TERMS ? `
        <li><a href="${link('terms/', depth)}">${T(`Terms of Use`)}</a></li>` : ''}
      </ul>
    </div>
  </nav>
  <div class="foot-fine">
    <img class="foot-bulb" src="${link('bulb-line.png', depth)}${stamp('src/static/bulb-line.png')}" alt="" width="130" height="160">
    <div class="foot-fine-text">
    <p>${T(`Listings come from each provider’s public pages and are not endorsements. Prices, hours and pickup routes change, so confirm with the provider before you enroll.`)}</p>
    <p>${T(`{site} is an independent community project. It is not affiliated with the School District of Philadelphia or any provider listed.`, { site: cfg.siteName })}</p>
    ${cfg.builtBy ? `<p>Created, managed, and meticulously vibe coded by <a href="${esc(cfg.builtBy.url)}" target="_blank" rel="noopener">${esc(cfg.builtBy.name)}</a>.</p>` : ''}
    ${cfg.writtenBy ? `<p>Written, edited, and humanized by ${esc(cfg.writtenBy.name)}.</p>` : ''}
    ${cfg.designBy ? `<p>Logo and design zhuzhing by ${esc(cfg.designBy.name)}.</p>` : ''}
    </div>
  </div>
</div></footer>${GROUPS && !PREVIEW ? getAppDialog() : ''}
<script src="${link('assets/site.js', depth)}${JS_V}" data-edit="${esc(JSON.stringify(editCfg))}"${GROUPS && !PREVIEW ? ` data-api="${link('groups/api.php', depth)}"` : ''}></script>
${scripts}`;
  if (fragment) return head + '\n' + page;
  return `<!doctype html>
<html lang="en"${GATE ? ' data-gate="1"' : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
${head}
</head>
<body>
${page}
</body>
</html>
`;
}

// ---------- calendar files for registration dates ----------
// Today, as the pages know it. PAS_TODAY=2026-10-12 builds the site as if it were another day: that is for the
// browser tests that are written around particular dates, and never for a build that is published.
const PINNED_DAY = /^\d{4}-\d{2}-\d{2}$/.test(process.env.PAS_TODAY || '') ? process.env.PAS_TODAY : '';
if (PINNED_DAY) console.log(`Note: building as if today were ${PINNED_DAY} (PAS_TODAY). Don't publish this copy.`);
const TODAY = PINNED_DAY || new Date().toISOString().slice(0, 10);
// ----- days of the week, and days off -----
const daysText = days => !days ? '' : days.length === 5 ? 'Monday to Friday' : listNames(days.map(d => DAY_NAME[d]));
const daysLine = p => [daysText(p.days), p.daysNote].filter(Boolean).join('. ');
const pickyDays = p => !!p.days && p.days.length < 5;   // runs on some weekdays only
const isoAdd = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const weekday = iso => new Date(iso + 'T12:00:00Z').getUTCDay();
const dayDate = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
// Each closed day or break, with the weekdays inside it, from the district calendar in data/days-off.json.
const closedDays = list => (list || []).map(d => {
  const dates = [];
  for (let x = d.date; x <= (d.end || d.date); x = isoAdd(x, 1)) if (weekday(x) >= 1 && weekday(x) <= 5) dates.push(x);
  return { ...d, until: d.end || d.date, dates };
}).filter(d => d.until >= TODAY).sort((a, b) => a.date.localeCompare(b.date));
const offDays = closedDays(daysOff?.days);
// A school that keeps its own calendar (a charter school, say) has "calendar" in data/schools.json, and its page,
// its week and its day-off emails go by that instead of the district's. The planners still go by the district's.
const schoolOff = s => s.calendar ? closedDays(s.calendar.days) : offDays;
const schoolLastDay = s => s.calendar ? s.calendar.lastDay : daysOff?.lastDay;
const ownCalendars = schools.filter(s => s.calendar);
const campPrograms = programs.filter(p => p.daysOff).sort((a, b) => a.name.localeCompare(b.name));
const campsOn = (d, list = campPrograms) => list.filter(p => p.daysOff && p.daysOff.dates.some(x => d.dates.includes(x)));
const offPath = 'days-off/';          // the days-off planner ("Day-camp schedule")
const dayCampsPath = 'day-camps/';   // the reference page: who's open each day off, the days, who runs camps
if (daysOff) {
  const closed = new Set((daysOff.days || []).flatMap(d => { const out = []; for (let x = d.date; x <= (d.end || d.date); x = isoAdd(x, 1)) out.push(x); return out; }));
  for (const p of campPrograms) { const odd = p.daysOff.dates.filter(x => x >= TODAY && !closed.has(x)); if (odd.length) console.log(`Note: ${p.name} lists a camp on ${odd.join(', ')}, which isn't a district day off in data/days-off.json.`); }
}
// The next day off, for the line on the home page and each school's page. The script picks the first one still ahead.
// A school with its own calendar passes its days: a day the district also has off links to that day's page.
const nextOff = (depth, list, days = offDays) => !days.length ? '' : `<p class="nextoff"><b data-next-off="${esc(JSON.stringify(days.slice(0, 12).map(d => { const dist = days === offDays ? d : offDays.find(o => o.dates.includes(d.dates[0] || d.date)); return { u: d.until, s: d.date, d: d.dates, w: d.end ? `${shortDate(d.date)} to ${shortDate(d.end)}` : dayDate(d.date), n: d.name, c: campsOn(d, list).length, p: link(dist ? dayPath(dist) : dayCampsPath, depth) }; })))}" hidden></b> <a data-next-off-day hidden>${T(`Who’s open that day`)}</a> <a href="${link(dayCampsPath, depth)}">${T(`Days off this year, and who’s open`)}</a></p>`;
// A day off that is already planned on this device (every child, every date of the break, in the days-off planner)
// is not news, so the line and the bar skip it for the next one still unplanned, and say nothing when that one is
// more than 60 days away (offPlanned() in site.js).
// On the home page the next day off is a bar that stays along the bottom of the screen until it is closed: a question
// ("Do you know where your kids will be on Election Day?") and a way to that day's page. The words for each day off
// are made here; the script picks the first one still ahead and remembers, in this browser, which one was closed.
const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd', 'th', 'th', 'th', 'th', 'th', 'th'][n % 10]);
const ordDate = iso => `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+iso.slice(5, 7) - 1]} ${ordinal(+iso.slice(8, 10))}`;
const offSpan = d => !d.end || d.end === d.date ? ordDate(d.date) : d.end.slice(0, 7) === d.date.slice(0, 7) ? `${ordDate(d.date)} to ${ordinal(+d.end.slice(8, 10))}` : `${ordDate(d.date)} to ${ordDate(d.end)}`;
const lowerSeason = n => n.replace(/^(Winter|Spring|Summer|Fall|Staff|Report)\b/, w => w.toLowerCase());
const offAsk = d => /recess|break/i.test(d.name) ? `over ${lowerSeason(d.name)}` : /development|conference/i.test(d.name) ? `when school’s closed for ${lowerSeason(d.name)}` : `on ${d.name}`;
const nextOffBar = depth => !offDays.length ? '' : `<aside class="offbar" id="offbar" aria-label="The next day school is closed" data-offbar="${esc(JSON.stringify(offDays.slice(0, 12).map(d => ({ u: d.until, s: d.date, d: d.dates, q: `Do you know where your kids will be ${offAsk(d)}?`, g: `Get coverage for ${offSpan(d)}`, p: link(dayPath(d), depth) }))))}" hidden>
  <div class="in offbar-in"><p><span class="offbar-q"></span> <a class="offbar-go" data-track="offbar"></a></p><button type="button" class="offbar-x" aria-label="Close this note"><span aria-hidden="true">×</span></button></div>
</aside>`;
const ymd = iso => iso.replace(/-/g, '');
const nextDay = iso => new Date(Date.parse(iso + 'T12:00:00Z') + 86400000).toISOString().slice(0, 10);
const shortDate = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const upcomingDates = p => (p.register.dates || []).filter(d => d.date >= TODAY);
// What kind of date it is (DATE_KINDS, above), and the word for it beside the date. With the sign-up calendar off,
// every date reads as it did before kinds: no label.
const dateKind = d => DATE_KINDS.includes(d && d.kind) ? d.kind : 'open';
const DATE_KIND_LABEL = { open: 'Opens', early: 'Price goes up', aid: 'Aid due', last: 'Last day' };
const kindTag = d => SIGNUP_DATES ? `<span class="dkind dk-${dateKind(d)}">${T(DATE_KIND_LABEL[dateKind(d)])}</span> ` : '';
const calTitle = (p, d) => `${p.name}: ${d.label}`;
const calDetails = p => `${outUrl(p.register.url || p.website, { type: 'calendar', program: p })}\n\nFrom ${cfg.siteName}: ${cfg.siteUrl}/`;
const gcalUrl = (p, d) => 'https://calendar.google.com/calendar/render?action=TEMPLATE'
  + '&text=' + encodeURIComponent(calTitle(p, d))
  + '&dates=' + ymd(d.date) + '/' + ymd(nextDay(d.date))
  + '&details=' + encodeURIComponent(calDetails(p));
// A calendar file's own way of writing text, and one entry as a whole file, its long lines folded.
const icsText = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const icsLines = entry => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//' + cfg.siteName + '//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT', ...entry, 'END:VEVENT', 'END:VCALENDAR'].map(line => line.match(/.{1,60}/gu).join('\r\n ')).join('\r\n') + '\r\n';
function icsFile(p, d) {
  const text = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const fold = line => line.match(/.{1,60}/gu).join('\r\n ');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//' + cfg.siteName + '//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    'UID:' + p.id + '-' + d.date + '@' + (cfg.calendarIdHost || cfg.siteUrl.replace(/^https?:\/\//, '')),   // the id keeps its first name when the site's address changes, so a saved entry updates instead of doubling
    'DTSTAMP:' + ymd(TODAY) + 'T120000Z',
    'DTSTART;VALUE=DATE:' + ymd(d.date),
    'DTEND;VALUE=DATE:' + ymd(nextDay(d.date)),
    'SUMMARY:' + text(calTitle(p, d)),
    'DESCRIPTION:' + text(calDetails(p)),
    'URL:' + (p.register.url || p.website),
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + text(calTitle(p, d)), 'TRIGGER:PT9H', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].map(fold).join('\r\n') + '\r\n';
}

// ---------- reviews ----------
const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);
const allReviewsFor = id => reviews.filter(r => r.programId === id).sort((a, b) => b.date.localeCompare(a.date));
const reviewsFor = id => allReviewsFor(id).filter(r => !r.kid);        // parents' reviews: the rating and the count
const kidReviewsFor = id => allReviewsFor(id).filter(r => !!r.kid);    // in a child's words, submitted by their parent
const gradeWord = g => g === 'PK' ? 'pre-K' : g === 'K' ? 'kindergarten' : /^\d+$/.test(g) ? `${g}${{ 1: 'st', 2: 'nd', 3: 'rd' }[g] || 'th'} grade` : g;
// How a kid's review is signed: the first name when the parent chose to show it, otherwise "a 2nd grader".
const kidBy = r => r.kid.name ? `${r.kid.name}, ${gradeWord(r.kid.grade)}` : `A ${gradeWord(r.kid.grade).replace(/ grade$/, '')} grader`.replace('A kindergarten grader', 'A kindergartner').replace('A pre-K grader', 'A pre-K kid');
const monthYear = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const schoolShort = id => (schools.find(s => s.id === id) || {}).shortName || '';
const BOARD_DAYS = [['mon', 'Mon'], ['tue', 'Tue'], ['wed', 'Wed'], ['thu', 'Thu'], ['fri', 'Fri']];

// ---------- pieces shared by the program card and the program page ----------
const gradeText = p => { const g = p._grades; return g === null ? 'not published' : g.length === 1 ? g[0] : `${g[0]} to ${g[g.length - 1]}`; };
const gradeStrip = p => {
  const g = p._grades;
  const cells = GRADES.map(x => `<i class="cell${g === null ? ' unk' : g.includes(x) ? ' on' : ''}">${x}</i>`).join('');
  return `<div class="strip" role="img" aria-label="Grades served: ${esc(gradeText(p))}">${cells}${p.gradeNote ? `<span class="strip-note">${esc(p.gradeNote)}</span>` : ''}</div>`;
};
const phoneLink = p => p.phone ? `<a href="${telHref(p.phone)}">${esc(p.phone)}</a>` : '';
const contactHtml = p => [phoneLink(p), p.email ? `<a href="mailto:${esc(p.email)}">${esc(p.email)}</a>` : ''].filter(Boolean).join('<br>');
const registerText = p => {
  const r = p.register;
  let t = esc(r.note || '');
  if (r.how === 'online') t = ['Online.', t].filter(Boolean).join(' ');
  if (r.how === 'phone') t = [`By phone or in person${p.phone ? ': ' + phoneLink(p) : ''}.`, t].filter(Boolean).join(' ');
  if (r.how === 'school') t = [t, p.phone ? `School office: ${phoneLink(p)}.` : ''].filter(Boolean).join(' ');
  return t;
};
// ----- sign-up dates for someone signed in ("datesNeedAccount"; docs/pages.md "Sign-up dates need an account") -----
// The day sign-ups open is for everyone: it's what parents search for. The other kinds of date (the day a lower price
// ends, aid applications due, the last day to enroll) show only signed in. They stay in the page, so search engines
// still read them (each page says so in its structured data, the way a paywall does), but carry .when-in. In their
// place, .when-out, a line says what is posted ("When the price goes up is posted.") with "Log in to see it" and
// "Create a free account". Each comes back to where it was: "back" is the sign-in's next (d:p:<program>,
// d:c:<camp>, d:s:<school> or dates).
const dateLocked = d => DATES_GATE && dateKind(d) !== 'open';
const gatedCls = d => dateLocked(d) ? ' when-in dates-gated' : '';
const LOCK_ICON = `<svg class="lock-i" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M17 9h-1V7a4 4 0 0 0-8 0v2H7a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2zm-7-2a2 2 0 1 1 4 0v2h-4V7zm2 11a2 2 0 1 1 0-4 2 2 0 0 1 0 4z"/></svg>`;
const lockLinks = (depth, back, place, one) => `<span class="date-lock-go"><a href="${link('account/', depth)}?next=${esc(back)}" data-plan-cta="${place}">${one ? T(`Log in to see it`) : T(`Log in to see them`)}</a> <a href="${link('register/', depth)}?next=${esc(back)}" data-plan-cta="${place}">${T(`Create a free account`)}</a></span>`;
// The lock for one spot's dates: '' when none of them is locked. tag: span or div.
const LOCKED_ONE = { early: `When the price goes up is posted.`, aid: `When aid applications are due is posted.`, last: `The last day to enroll is posted.` };
const datesLock = (dates, depth, back, place, tag = 'span') => {
  const locked = dates.filter(dateLocked);
  if (!locked.length) return '';
  const n = locked.length, early = locked.some(d => dateKind(d) === 'early');
  const say = n === 1 ? T(LOCKED_ONE[dateKind(locked[0])]) : early ? T(`{n} deadlines are posted, including when the price goes up.`, { n }) : T(`{n} deadlines are posted.`, { n });
  return `<${tag} class="cal date-lock when-out">${LOCK_ICON}<span class="date-lock-t"><b>${say}</b> ${lockLinks(depth, back, place, n === 1)}</span></${tag}>`;
};
// The structured data that tells search engines some of the page is for signed-in visitors (Google's markup for
// content behind a sign-in), added to a page's graph when it holds gated dates.
const gatedLd = () => ({ '@type': 'WebPage', isAccessibleForFree: false, hasPart: { '@type': 'WebPageElement', isAccessibleForFree: false, cssSelector: '.dates-gated' } });
const withGatedLd = (ld, html) => {
  if (!DATES_GATE || !/\bdates-gated\b/.test(html || '')) return ld;
  if (!ld) return { '@context': 'https://schema.org', '@graph': [gatedLd()] };
  const { '@context': ctx, '@graph': graph, ...rest } = ld;
  return { '@context': ctx || 'https://schema.org', '@graph': [...(graph || [rest]), gatedLd()] };
};
const datesHtml = (p, depth) => upcomingDates(p).map(d => `<span class="cal${gatedCls(d)}" data-date="${d.date}">${kindTag(d)}<b>${shortDate(d.date)}:</b> ${esc(d.label)}. ${PREVIEW ? '' : `<a href="${link('cal/' + p.id + '-' + d.date + '.ics', depth)}" data-track="calendar">Add to calendar</a> `}<a href="${esc(gcalUrl(p, d))}" target="_blank" rel="noopener" data-track="calendar">${PREVIEW ? 'Add to Google Calendar' : 'Google Calendar'}</a></span>`).join('');
// A program's "Next term" row: what it says about its next term, then its sign-up dates, the locked ones with the lock
// after them (and the words too, when there is a locked date). folded: the program page folds long words (fold()). anchor: the program page's, where a sign-in from
// the lock lands (#signup-dates).
const nextTermHtml = (p, depth, { folded = false, anchor = false } = {}) => {
  const lock = datesLock(upcomingDates(p), depth, `d:p:${p.id}`, 'dates-listing');
  const words = folded ? fold(esc(p.register.nextTerm || '')) : esc(p.register.nextTerm || '');
  const dates = (anchor && lock ? '<span class="anchor" id="signup-dates"></span>' : '') + datesHtml(p, depth) + lock;
  // the words sit beside a locked date, and often say it, so they are locked with it
  return (lock && words ? `<div class="when-in dates-gated">${words}</div>` : words) + dates;
};
const average = revs => revs.reduce((a, x) => a + x.stars, 0) / revs.length;
const reviewItems = revs => revs.map(x => `<li><span class="stars" role="img" aria-label="${x.stars} out of 5 stars">${stars(x.stars)}</span><p>${esc(x.comment)}</p><span class="by">${x.kid ? `${esc(kidBy(x))} at ${esc(schoolShort(x.school))}` : `${esc(x.name)}, ${esc(schoolShort(x.school))} parent`}, ${monthYear(x.date)}</span></li>`).join('');
// The reviews on a program's page: parents' and kids' side by side when both exist, a switch between them.
const reviewsBlock = (revs, kids, id) => {
  if (!kids.length) return `<ul class="revlist">${reviewItems(revs)}</ul>`;
  if (!revs.length) return `<ul class="revlist revlist-kids">${reviewItems(kids)}</ul>`;
  return `<div class="rv-tabs" role="tablist" aria-label="Whose reviews"><button type="button" class="tab" role="tab" aria-selected="true" aria-controls="rv-parents-${esc(id)}" id="rv-tab-p-${esc(id)}">Parents (${revs.length})</button><button type="button" class="tab" role="tab" aria-selected="false" aria-controls="rv-kids-${esc(id)}" id="rv-tab-k-${esc(id)}">Kids (${kids.length})</button></div>
    <ul class="revlist" id="rv-parents-${esc(id)}" role="tabpanel" aria-labelledby="rv-tab-p-${esc(id)}">${reviewItems(revs)}</ul>
    <ul class="revlist revlist-kids" id="rv-kids-${esc(id)}" role="tabpanel" aria-labelledby="rv-tab-k-${esc(id)}" hidden>${reviewItems(kids)}</ul>`;
};
// A source named by both the listing and one of its school entries is linked once.
const sourceLinks = (list, p = null, school = null) => { const own = p ? ownHosts(p) : null; const seen = new Set(); return list.filter(s => !seen.has(s.url) && seen.add(s.url)).map(s => `<a href="${esc(own?.has(bareHost(s.url)) ? outUrl(s.url, { type: 'source', school, program: p }) : s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a>`).join(''); };
const programPath = p => `programs/${p.id}/`;
// "School clubs and teams" means nothing away from its school's page, so on its own it carries the school's name.
const fullName = p => {
  const at = schools.filter(s => p.schools[s.id]);
  return at.length === 1 && p.schools[at[0].id].relation === 'onsite' && !p.name.includes(at[0].shortName) ? `${p.name} at ${at[0].shortName}` : p.name;
};

// ---------- neighborhoods ----------
// A school's neighborhood comes from its "neighborhood" text ("Queen Village / Bella Vista" counts as both).
// A program's comes from its "neighborhoods" list; one that runs inside a school takes that school's.
const hoodSlug = n => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Each day off has its own page (dayOffPage, further down); its address is made here because the emails link to it too.
const dayLabel = d => d.name.replace(/\brecess\b/i, 'break');   // the calendar says "recess"; parents say "break"
const daySlug = d => `${hoodSlug(dayLabel(d))}-${d.date}`;   // "election-day-2026-11-03", "winter-break-2026-12-23"
const dayPath = d => `${offPath}${daySlug(d)}/`;
const schoolHoods = s => String(s.neighborhood || '').split('/').map(x => x.trim()).filter(Boolean);
const programHoods = p => p.neighborhoods?.length ? p.neighborhoods
  : [...new Set(schools.filter(s => p.schools[s.id]?.relation === 'onsite').flatMap(schoolHoods))];
const hoods = (() => {
  const m = new Map();
  const at = n => { const k = hoodSlug(n); if (!m.has(k)) m.set(k, { id: k, name: n, schools: [], programs: [] }); return m.get(k); };
  for (const s of schools) for (const n of schoolHoods(s)) at(n).schools.push(s);
  for (const p of programs) if (Object.keys(p.schools || {}).length || p.notPosted) for (const n of programHoods(p)) at(n).programs.push(p);
  return [...m.values()].sort((a, b) => (b.schools.length + b.programs.length) - (a.schools.length + a.programs.length) || a.name.localeCompare(b.name));
})();
const hoodPath = h => `neighborhoods/${h.id}/`;
const hoodLinks = (names, depth) => names.map(n => `<a href="${link('neighborhoods/' + hoodSlug(n) + '/', depth)}">${esc(n)}</a>`).join(', ');
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Rows used on the home page, the A to Z list and the neighborhood pages.
const schoolRow = (s, depth) => {
  const t = Object.fromEntries(Object.keys(REL).map(k => [k, programs.filter(p => p.schools[s.id]?.relation === k).length]));
  return `<a class="school" href="${link(s.id + '/', depth)}" data-name="${esc((s.name + ' ' + s.shortName + ' ' + s.neighborhood).toLowerCase())}">
  <h3>${esc(s.name)}</h3>
  <span class="hood">${esc(s.neighborhood)}, grades ${esc(gradeSpan(s))}</span>
  <span class="tally">${t.onsite ? `<span class="pill onsite">${t.onsite} at school</span>` : ''}${t.pickup ? `<span class="pill pickup">${t.pickup} pick up</span>` : ''}${t.nearby ? `<span class="pill nearby">${t.nearby} nearby</span>` : ''}</span>
  <span class="bell">${s.dismissal ? `<b>${esc(clock(s))}</b><span>${T(`dismissal`)}</span>` : `<b>Ask</b><span>${T(`dismissal not posted`)}</span>`}</span>
</a>`;
};
// What the filters read on every listed program, whether it is drawn as a card or a row.
const haystack = (p, extra = []) => [p.name, p.what, ...(p.offers || []), ...(p.keywords || []), ...p.types.map(t => TYPE[t].label), ...extra].join(' ').toLowerCase().replace(/martial arts/g, 'martial-arts');   // so a search for "art" doesn't pull in martial arts
// Free, paid, both, or (when a provider doesn't publish a price) neither.
// A price can differ by school (free for one school through a partnership, paid for the rest): a school's own
// "price" and "cost" win on that school's page. On the citywide lists a program counts under every price it has anywhere.
// ---------- where things are ----------
// data/geo.json holds a latitude and longitude for each street address in the data (scripts/geocode.mjs fills it in).
// From it: how far a program is from a school, in a straight line, and the points a page hands to the map.
const GEO = fs.existsSync(path.join(ROOT, 'data/geo.json')) ? readJson('data/geo.json').places || {} : {};
// The middle of each ZIP code in and around Philadelphia (Census), for "closest first" from a ZIP typed on the summer list.
const ZIPS = fs.existsSync(path.join(ROOT, 'data/zips.json')) ? readJson('data/zips.json').zips || {} : {};
const coordsOf = text => streetAddresses(text).map(a => GEO[addressKey(a)]).filter(Boolean);
{
  // Say which addresses the map and the distances can't use yet, so whoever changed one knows to run the lookup.
  const texts = [...programs.flatMap(p => [p.address, ...Object.values(p.schools || {}).map(l => l.address)]), ...summerCamps.map(c => c.address), ...schools.map(s => s.address)];
  const lost = [...new Set(texts.flatMap(t => streetAddresses(t)).filter(a => !GEO[addressKey(a)]))];
  if (lost.length) console.log(`Note: ${lost.length} address(es) have no place in data/geo.json, so they are left off the map and out of the distances: ${lost.join('; ')}. Run "node scripts/geocode.mjs".`);
}
const milesApart = (a, b) => { const rad = x => x * Math.PI / 180, h = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2; return 2 * 3958.8 * Math.asin(Math.sqrt(h)); };
const SCHOOL_LL = Object.fromEntries(schools.map(s => [s.id, coordsOf(s.address)[0]]).filter(x => x[1]));
// A listing's places: its own address, plus any address it uses for one school. For one school's page, that school's place first.
const placesOf = (p, school = null) => {
  const own = coordsOf(p.address), mine = school ? coordsOf(p.schools?.[school.id]?.address) : Object.values(p.schools || {}).flatMap(l => coordsOf(l.address));
  const all = school && mine.length ? mine : [...own, ...mine];
  return all.filter((x, i) => all.findIndex(y => y[0] === x[0] && y[1] === x[1]) === i);
};
// Neighborhoods someone can type instead of a ZIP code, on the home page's search and at the top of each list that
// puts the closest first: [slug, name, lat, lng, other names]. Every neighborhood on OpenDataPhilly's map
// (data/philly-map.json, the same shapes as Kids' Playground's map; its middle, turned back into a latitude and
// longitude), then the names the listings use that the map doesn't have (Center City, South Philadelphia), each the
// middle of the map's neighborhoods it covers, or of its own listings. The other names are what people say.
const NEAR_HOODS = (() => {
  const file = path.join(ROOT, 'data/philly-map.json');
  if (!fs.existsSync(file)) return [];
  const map = readJson('data/philly-map.json'), pj = map.proj || {};
  const ll = c => [+(pj.lat1 - (c[1] - pj.pad) / pj.k).toFixed(4), +((c[0] - pj.pad) / (pj.cos * pj.k) + pj.lon0).toFixed(4)];
  const out = new Map();
  for (const h of map.hoods || []) if (h.c) out.set(h.name, [hoodSlug(h.name), h.name, ...ll(h.c), '']);
  const mean = pts => pts.length ? [+(pts.reduce((s, p) => s + p[0], 0) / pts.length).toFixed(4), +(pts.reduce((s, p) => s + p[1], 0) / pts.length).toFixed(4)] : null;
  const middleOf = names => mean(names.map(n => out.get(n)).filter(Boolean).map(r => [r[2], r[3]]));
  // a name that covers several of the map's neighborhoods
  const AREAS = {
    'Center City': ['Rittenhouse', 'Logan Square', 'Center City East', 'Washington Square West'],
    'South Philadelphia': ['Passyunk Square', 'East Passyunk', 'Point Breeze', 'Newbold', 'Girard Estates', 'Whitman', 'Pennsport', 'Dickinson Narrows', 'Lower Moyamensing', 'West Passyunk'],
    'West Philadelphia': ['Spruce Hill', 'Cedar Park', 'Walnut Hill', 'Garden Court', 'Mill Creek', 'Haddington', 'Cobbs Creek', 'Kingsessing'],
    'Southwest Philadelphia': ['Kingsessing', 'Paschall', 'Elmwood', 'Eastwick'],
    'North Philadelphia': ['North Central', 'Hartranft', 'Fairhill', 'Strawberry Mansion', 'Tioga', 'Nicetown', 'Glenwood', 'Stanton', 'Yorktown', 'Sharswood'],
    'Northeast Philadelphia': ['Mayfair', 'Rhawnhurst', 'Bustleton', 'Fox Chase', 'Holmesburg', 'Oxford Circle', 'Tacony', 'Lawndale', 'Somerton'],
    'Germantown': ['Germantown – Morton', 'Germantown – Penn Knox', 'Germantown – Westside', 'West Central Germantown', 'Southwest Germantown', 'East Germantown'],
    'Mount Airy': ['East Mount Airy', 'West Mount Airy'],
    'Kensington': ['East Kensington', 'West Kensington', 'Upper Kensington'],
    'South Kensington': ['Old Kensington'],
    'West Fairmount Park': ['West Park'],
  };
  for (const [n, parts] of Object.entries(AREAS)) { const m = middleOf(parts); if (m && !out.has(n)) out.set(n, [hoodSlug(n), n, ...m, '']); }
  // what people call them
  const SAY = {
    'South Philadelphia': 'south philly', 'West Philadelphia': 'west philly', 'North Philadelphia': 'north philly',
    'Southwest Philadelphia': 'southwest philly', 'Northeast Philadelphia': 'northeast philly the northeast',
    'Fishtown – Lower Kensington': 'fishtown', 'Mount Airy': 'mt airy', 'East Mount Airy': 'mt airy', 'West Mount Airy': 'mt airy',
    'Northern Liberties': 'nolibs', 'Graduate Hospital': 'g-ho gho southwest center city', 'Powelton': 'powelton village',
    'Center City East': 'center city', 'Rittenhouse': 'center city rittenhouse square', 'Washington Square West': 'gayborhood midtown village',
    'East Passyunk': 'passyunk', 'Passyunk Square': 'passyunk',
    'Navy Yard': 'the navy yard', 'University City': 'u city penn drexel',
  };
  for (const [n, say] of Object.entries(SAY)) if (out.has(n)) out.get(n)[4] = say;
  // any other name a listing uses: the middle of that neighborhood's own listings and schools
  const stray = new Map();
  for (const s of schools) for (const n of schoolHoods(s)) if (!out.has(n)) stray.set(n, [...(stray.get(n) || []), ...coordsOf(s.address)]);
  for (const p of programs) for (const n of p.neighborhoods || []) if (!out.has(n)) stray.set(n, [...(stray.get(n) || []), ...placesOf(p)]);
  for (const c of summerCamps) for (const n of c.neighborhoods || []) if (!out.has(n)) stray.set(n, [...(stray.get(n) || []), ...coordsOf(c.address)]);
  const said = new Set([...out.values()].flatMap(r => r[4] ? [r[4]] : []).join(' ').split(' '));   // "Fishtown" is already Fishtown – Lower Kensington's other name
  for (const [n, pts] of stray) { const m = mean(pts); if (m && !said.has(n.toLowerCase())) out.set(n, [hoodSlug(n), n, ...m, '']); }
  return [...out.values()].sort((a, b) => a[1].localeCompare(b[1]));
})();
const milesFrom = (school, p) => { const from = SCHOOL_LL[school.id], to = placesOf(p, school); return from && to.length ? Math.min(...to.map(x => milesApart(from, x))) : null; };
const milesText = m => m < 0.1 ? 'under a tenth of a mile' : (Math.round(m * 10) / 10 === 1 ? '1 mile' : `${(Math.round(m * 10) / 10).toFixed(1)} miles`);
const kindsOf = price => price === 'both' ? ['free', 'paid'] : price ? [price] : [];
// "Help with cost" means the listing itself says there is need-based help: financial aid, a scholarship, tuition
// assistance, a sliding scale, pay-what-you-can or a state subsidy. A sibling or early-bird discount doesn't count,
// and neither does a sentence saying there is none. It is read from the cost, aid and note lines we wrote.
const HELP_WORDS = /financial aid|tuition assistance|scholarship|sliding[- ]scale|pay[- ]what[- ]you[- ]can|\bCCIS\b|\bELRC\b|Child Care Works|subsid(?:y|ies)\b/i;
const saysHelp = t => { const m = HELP_WORDS.exec(String(t || '')); return !!m && !/\b(no|not|without|doesn’t|don’t|isn’t)\b[^.]{0,30}$/i.test(String(t).slice(0, m.index)); };
const offersHelp = (p, school) => [p.cost, p.aid, ...(school ? [p.schools?.[school.id]?.cost] : Object.values(p.schools || {}).map(l => l.cost))].some(saysHelp);
const costKinds = (p, school) => {
  const k = school ? kindsOf(p.schools[school.id].price || p.price) : [...new Set([...kindsOf(p.price), ...Object.values(p.schools || {}).flatMap(l => kindsOf(l.price))])];
  return k.includes('free') || offersHelp(p, school) ? [...k, 'help'] : k;   // "help": free, or says it has help with cost
};
const freeOnlyFor = p => kindsOf(p.price).includes('free') ? [] : schools.filter(s => kindsOf(p.schools[s.id]?.price).includes('free')).map(s => s.shortName);
// A school's own clubs belong on that school's page. On the citywide lists (A to Z, the type pages) there would be
// one near-identical "School clubs" entry per school, so they are left off those.
const schoolRun = p => p.types.includes('clubs');
// A day-camp-only listing: it runs camps when school is closed but nothing on a weekday afternoon, so it is linked to
// no school. It gets its own page and a place on the day-camp page, and stays off every after-school list.
// A listing that went up on the minimum (notPosted) and isn't near a covered school yet is still an after-school listing:
// it shows on its neighborhood page, the A to Z list, the type pages and the map, and joins a school page later.
const campOnly = p => !Object.keys(p.schools).length && !p.notPosted;
// A school's clubs, by the kind of program each one is. Used to mention them next to the citywide lists.
const clubGrades = c => c.gradeNote || (c._grades == null ? '' : c._grades.length === 1 ? (c._grades[0] === 'K' ? 'Kindergarten' : c._grades[0] === 'PK' ? 'Pre-K' : 'Grade ' + c._grades[0]) : c._grades.length === GRADES.length - 1 && c._grades[0] === 'K' ? 'All grades' : `Grades ${c._grades[0]}–${c._grades[c._grades.length - 1]}`);
const clubsOfType = (p, typeId) => (p.clubs || []).filter(c => c.roster !== false && (c.tags || []).includes(typeId));
// "Tuesdays and Thursdays", "Tuesdays, Wednesdays and Thursdays", or "Monday to Thursday" for a run of four or five.
const clubDays = c => { const d = c.days, i = d.map(x => WEEK.indexOf(x)); const run = d.length >= 4 && i.every((v, k) => k === 0 || v === i[k - 1] + 1); const n = d.map(x => DAY_NAME[x] + 's'); return run ? `${DAY_NAME[d[0]]} to ${DAY_NAME[d[d.length - 1]]}` : n.length < 3 ? n.join(' and ') : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1]; };
const clubBrief = c => { const bits = [clubGrades(c).replace(/^G/, 'g').replace(/^A/, 'a').replace(/^K/, 'k'), c.days ? clubDays(c) : ''].filter(Boolean); return c.name + (bits.length ? ` (${bits.join(', ')})` : ''); };
const clubsByType = p => Object.fromEntries(TYPES.map(t => [t.id, { label: t.label, clubs: clubsOfType(p, t.id).map(c => c.name) }]).filter(([, v]) => v.clubs.length));
const citywide = programs.filter(p => !schoolRun(p) && !campOnly(p));
const itemAttrs = (p, extra = [], school = null) => `data-item data-kinds="${p._kind || 'after'}" data-grades="${p._grades === null ? '*' : p._grades.join(' ')}" data-ages="${p._ages === undefined ? (gradesToAges(p._grades) || ['*']).join(' ') : p._ages === null ? '*' : p._ages.join(' ')}" data-types="${p.types.join(' ')}" data-hoods="${programHoods(p).map(hoodSlug).join(' ')}" data-cost="${costKinds(p, school).join(' ')}" data-days="${p.days ? p.days.join(' ') : '*'}" data-schools="${schools.filter(x => p.schools[x.id]).map(x => x.id).join(' ')}"${(p._ll || placesOf(p, school)).length ? ` data-ll="${(p._ll || placesOf(p, school)).map(x => x.join(',')).join(';')}"` : ''} data-search="${esc(haystack(p, extra))}"`;
const typeTags = (p, school = null) => p.types.map(t => `<span class="tag" style="--tc:${TYPE[t].color}">${esc(TYPE[t].label)}</span>`).join('')
  + (!costKinds(p, school).includes('free') ? '' : `<span class="tag free">${school ? (costKinds(p, school).includes('paid') ? 'Free option' : 'Free') : freeOnlyFor(p).length ? `Free for ${esc(listNames(freeOnlyFor(p)))}` : p.price === 'both' ? 'Free option' : 'Free'}</span>`);
// A row's facts, as small labeled cards beside the name and the line, so the name is what the eye lands on.
const mini = (label, value, cls = '') => value ? `<span class="mini${cls ? ' ' + cls : ''}"><span class="mini-l">${label}</span><span class="mini-v">${value}</span></span>` : '';
// "Runs at Nebinger and Coppin" / "Picks up from Coppin and McCall": one line a kind, a colored dot each, plain words
const servedLines = p => {
  const names = k => servedBy(p).filter(s => p.schools[s.id].relation === k).map(s => s.shortName);
  return [['onsite', 'Runs at '], ['pickup', 'Picks up from '], ['nearby', 'Near ']].filter(([k]) => names(k).length).map(([k, lead]) => `<span class="served ${k}">${esc(lead + listNames(names(k)))}</span>`).join('');
};
const programRow = (p, depth) => {
  const served = schools.filter(s => p.schools[s.id]), hoods = programHoods(p);
  return `<a class="prow row-after" href="${link(programPath(p), depth)}" ${itemAttrs(p, [...served.map(s => s.shortName), ...hoods])}>
  <span class="prow-main"><h3>${esc(p.name)}</h3><span class="what">${esc(p.what)}</span></span>
  <span class="prow-side">${mini('Type', typeTags(p))}${mini('Schools', servedLines(p))}${mini('Area', esc(listNames(hoods)))}</span>
</a>`;
};

// ---------- one row for every list ----------
// The four lists (after-school, weekend classes, day camps, summer camps) show each listing the same way: its name, one
// line about it, its kind of program, and the few facts a parent sorts by. The whole row is the link to the listing's
// own page, which is where everything else lives; there is nothing else to press. `kind` says which facts: after-school
// rows carry the schools and grades, weekend rows the days, day-camp rows the days off posted (by break), summer rows
// the ages, the weeks and which summer the dates are from. `x` is the program (or camp), `shaped` what the filter bar
// should see when that differs (weekend grades, a camp's areas).
const WK_DAY = { sat: 'Saturdays', sun: 'Sundays' };
function offBreaks(p) {   // "Election Day · Winter break (3 of 5 days) · +2 more": the days off a program has posted, by break
  const got = offDays.map(d => { const left = d.dates.filter(x => x >= TODAY), on = left.filter(x => p.daysOff.dates.includes(x)); return on.length ? (on.length === left.length ? dayLabel(d) : `${dayLabel(d)} (${on.length} of ${left.length} days)`) : ''; }).filter(Boolean);
  return got;
}
// What the filter bar sees for a listing shown as one kind: the grades, days and neighborhoods that kind goes by.
// A weekend row filters by its Saturday or Sunday; day-camp and summer rows sit under no weekday.
const campAgeList = c => c.ageMin || c.ageMax ? agesBetween(c.ageMin || 3, c.ageMax || AGE_TOP) : gradesToAges(c._grades === undefined ? null : c._grades);
const shapeFor = (kind, x) => kind === 'weekend' ? { ...x, _kind: kind, ...(x.weekend._grades !== undefined ? { _grades: x.weekend._grades } : {}), _ages: gradesToAges(x.weekend._grades !== undefined ? x.weekend._grades : x._grades), days: x.weekend.days }
  : kind === 'off' ? { ...x, _kind: kind, _ages: x.daysOff && (x.daysOff.ageMin || x.daysOff.ageMax) ? agesBetween(x.daysOff.ageMin || 3, x.daysOff.ageMax || AGE_TOP) : gradesToAges(x._grades), days: ['none'] }
  : kind === 'summer' ? { ...x, _kind: kind, _ages: campAgeList(x), days: ['none'] }
  : { ...x, _kind: kind };
function listRow(kind, x, depth, shaped = null) {
  const tags = x.types.map(t => `<span class="tag" style="--tc:${TYPE[t].color}">${esc(TYPE[t].label)}</span>`).join('');
  const hoods = kind === 'summer' ? (x.town ? [x.town] : x.neighborhoods || []) : programHoods(x);
  const area = mini('Area', esc(listNames(hoods)));
  let href, line, side, extra = [];
  if (kind === 'after') {
    href = link(programPath(x), depth); line = x.what;
    side = `${mini('Type', tags)}${mini('Schools', servedLines(x))}${area}`;
    extra = [...servedBy(x).map(s => s.shortName), ...hoods];
  } else if (kind === 'weekend') {
    const w = x.weekend, weekday = Object.keys(x.schools || {}).length && x.scope !== 'weekend';
    href = link(programPath(x), depth) + '#weekend'; line = weekday && w.summary ? w.summary : x.what;
    side = `${mini('Type', tags)}${mini('Days', w.days.map(d => `<span class="wkday">${WK_DAY[d]}</span>`).join(' '))}${area}`;
    extra = [...hoods, ...w.days.map(d => WEEKEND_DAY[d])];
  } else if (kind === 'off') {
    const breaks = offBreaks(x), shown = breaks.slice(0, 3), more = breaks.length - shown.length;
    href = link(programPath(x), depth) + '#days-off'; line = x.daysOff.summary || x.what;
    side = `${mini('Type', tags)}${area}${mini('Days off', `<span class="dates">${breaks.length ? esc(shown.join(' · ')) + (more ? ` <b>+${more} more</b>` : '') : T(`No dates posted yet`)}</span>`)}`;
    extra = [...hoods, ...breaks];
  } else {
    const on = (summerPlan.camps.find(c => c.c.id === x.id) || { on: [] }).on.length;
    href = campLink(x, depth); line = x.what;
    const when = `${seasonPill(x)}${campWeeksShort(x) ? ` <span class="dates">${esc(campWeeksShort(x))}${on ? ` <b>${on} ${on === 1 ? 'week' : 'weeks'}</b>` : ''}</span>` : ''}${spaceSlot('c:' + x.id, depth)}`;
    const who = campAges(x) ? esc(campAges(x)) : '';
    side = `${mini('Type', tags)}${mini('Dates', when)}${mini('Ages', who)}${area}`;
    extra = [x.ages || '', x.address || '', ...hoods];
  }
  return `<a class="prow row-${kind}" id="${esc(x.id)}" href="${href}" ${itemAttrs({ ...(shaped || shapeFor(kind, x)), _kind: kind }, extra)}>
  <span class="prow-main"><h3>${esc(kind === 'summer' ? x.name : fullName(x))}</h3><span class="what">${esc(line)}</span></span>
  <span class="prow-side">${side}</span>
</a>`;
}
// The way into the planner that goes with a list, under its heading: everyone sees it.
const heroGo = (depth, href, label, more = '') => `
    <p class="hero-go"><a class="btn primary big" href="${href}">${label}</a>${more}</p>`;
// At the foot of a list: where to put what was found. One line and a button or two, so the hero stays bare.
const planLine = (text, gos) => `<section class="section plan-line">
  <p>${text}</p>
  <p class="actions">${gos.map(([href, label], i) => `<a class="btn${i ? '' : ' primary'}" href="${href}">${label}</a>`).join('')}</p>
</section>`;

// One filter bar for every page that lists programs: search, program type, free or paid, neighborhood, and (on a school
// page) how the program gets your child. The grade row sits in a strip that stays on screen while you scroll.
// Filters also read from the page address (?type=music&grade=3), which is how the home page links into them.
// "Nearest first" and the map. On a school's page the school is the place everything is measured from, so there is only
// the map; on a citywide list a parent picks their saved school or where they are. The map is not loaded, and nothing
// is asked of OpenStreetMap, until someone opens it. The preview copy has no map: it can't load one.
const nearRow = (depth, here) => !Object.keys(GEO).length ? '' : `<div class="frow nearbar" data-near${PREVIEW ? '' : ` data-leaflet="${link('assets/leaflet/', depth)}"`} data-schools="${esc(JSON.stringify(SCHOOL_LL))}"${here && SCHOOL_LL[here.id] ? ` data-here="${SCHOOL_LL[here.id].join(',')}" data-here-name="${esc(here.shortName)}"` : ''}><span class="flabel">${here ? 'Map' : 'Nearest'}</span><div class="rail" role="group" aria-label="${here ? 'Map' : 'Nearest first, and the map'}">${here ? '' : `<button type="button" class="tbtn" id="near-school" aria-pressed="false" hidden></button><button type="button" class="tbtn" id="near-me" aria-pressed="false">From where I am</button><button type="button" class="tbtn" id="near-off" hidden>Back to A to Z</button>`}${PREVIEW ? '' : `<button type="button" class="tbtn" id="map-toggle" aria-expanded="false">Show the map</button>`}</div></div>`;
const nearMap = depth => !Object.keys(GEO).length ? '' : `<p class="hint near-status" id="near-status" aria-live="polite"></p>
  <div class="mapwrap" id="near-map" hidden><div class="mapbox" id="near-mapbox" role="region" aria-label="Map of the places in this list"></div><p class="hint">${T(`Places are put on the map from their street address. The map’s pictures come from OpenStreetMap.`)} <a href="${link('privacy/', depth)}#map">${T(`What that means for your privacy.`)}</a></p></div>`;
// The one question at the top of a long list that makes it yours: which school (after school, where pickup decides
// everything) or where you live (day camps, a day off, weekend classes, summer camps: any child can go, so the closest
// come first and nothing is hidden). site.js shows it only where it can work (never without JavaScript), asks until
// it's answered, then shrinks to one line saying what the list shows, with Change. The answer is kept on the device: a
// school is the same "my school" the school pages save (and goes to the profile for someone who keeps it there); one
// ZIP code serves every list and never leaves the browser. A "hood" question (pick a neighborhood, which narrows the
// list) is still here for a list that wants one.
const sortedSchools = () => [...schools].sort((a, b) => a.shortName.localeCompare(b.shortName));
const focusOn = (lead, wide) => `<p class="focus-on" hidden><span class="focus-lead">${lead} <b class="focus-name"></b></span> <span class="focus-acts"><button type="button" class="clear focus-change">${T(`Change`)}</button>${wide ? `<button type="button" class="clear focus-wide">${wide}</button>` : ''}</span></p>`;
const schoolSelect = id => `<div class="focus-row"><label class="vh" for="${id}">Your child’s school</label><select class="focus-pick" id="${id}"><option value="">Choose a school…</option>${sortedSchools().map(s => `<option value="${esc(s.id)}">${esc(s.shortName)}</option>`).join('')}</select></div>`;
function focusCard(mode, depth, noun = 'camps') {
  const head = (h, p) => `<p class="focus-h">${h}</p><p class="focus-p">${p}</p>`;
  if (mode === 'school') return `<div class="focus" data-focus="school" hidden>
    <div class="focus-ask">${head(T(`Start with your child’s school`), T(`Pick it, and this list shows what works for that school: programs in the building, programs that pick up from it, and places a short walk away.`))}
      ${schoolSelect('focus-pick')}
      <p class="focus-more"><a href="${link('schools/request/', depth)}">${T(`School not on the list? Ask for it.`)}</a></p>
    </div>
    ${focusOn(T(`Showing what works for`), T(`Every school`))}
  </div>`;
  if (mode === 'hood') return `<div class="focus" data-focus="hood" hidden>
    <div class="focus-ask">${head(T(`Start with your neighborhood`), T(`Pick it, and this list shows what’s there. Any child can go, whatever school they’re at.`))}
      <div class="focus-row"><label class="vh" for="focus-pick">Your neighborhood</label><select class="focus-pick" id="focus-pick"><option value="">Choose a neighborhood…</option></select></div>
    </div>
    ${focusOn(T(`Showing what’s in`), T(`Everywhere`))}
  </div>`;
  if (mode === 'near') return `<div class="focus" data-focus="near"${placeData()} hidden>
    <div class="focus-ask">${head(T(`Start from home`), noun === 'events' ? T(`Type your ZIP code or neighborhood to see how far away each one is. The days stay in order, and each day’s events go closest first. What you type stays on this device.`) : T(`Type your ZIP code or neighborhood, and the {things} closest to you come first. The rest stay on the list, further down. What you type stays on this device.`, { things: noun }))}
      <form class="focus-row" novalidate><label class="vh" for="focus-zip">ZIP code or neighborhood</label>${placeInput('focus-zip', 'focus-zip')}<button type="submit" class="btn primary">${T(`Closest first`)}</button></form>
      <p class="focus-alt"><button type="button" class="clear focus-me">${T(`Use where I am`)}</button><button type="button" class="clear focus-school" hidden></button></p>
      <p class="hint focus-say" aria-live="polite"></p>
    </div>
    ${noun === 'events' ? focusOn(T(`Closest first each day, from`), T(`Take that off`)) : focusOn(T(`Closest first, from`), T(`Back to A to Z`))}
  </div>`;
  return '';
}
// rows: filter rows of a page's own, put after the Kind row (the sign-up calendar's kind of date)
function filterBar({ list, depth, school = null, show = {}, near = false, focus = '', focusNoun, searchLabel, placeholder = 'Its name, or try drums, art, chess…', rows = '' }) {
  const on = { q: true, type: true, grade: true, age: false, hood: true, cost: true, ...show };
  const btn = (f, v, label, n, cls = 'tbtn', extra = '') => `<button type="button" class="${cls}" id="${f}-${v}" data-f="${f}" data-v="${v}" data-label="${esc(label)}" aria-pressed="${v === 'ALL'}"${extra}>${esc(label)}${n === null ? '' : ` (${n})`}</button>`;
  const KIND_LABEL = { after: 'After school', weekend: 'Weekends', off: 'Day camps', summer: 'Summer' };
  const kindsHere = Object.keys(KIND_LABEL).map(k => [k, list.filter(p => (p._kind || 'after') === k).length]).filter(([, n]) => n);
  const kindRow = kindsHere.length > 1 ? `<div class="frow" id="by-kind"><span class="flabel">Kind</span><div class="rail" role="group" aria-label="Kind of program">${btn('kind', 'ALL', 'All kinds', null)}${kindsHere.map(([k, n]) => btn('kind', k, KIND_LABEL[k], n, 'tbtn kind-' + k)).join('')}</div></div>` : '';
  const types = TYPES.map(t => [t, list.filter(p => p.types.includes(t.id)).length]).filter(([, n]) => n);
  const typeRow = on.type && types.length > 1 ? `<div class="frow"><span class="flabel">Type</span><div class="rail" role="group" aria-label="Program type">${btn('type', 'ALL', 'All types', null)}${types.map(([t, n]) => btn('type', t.id, t.label, n, 'tbtn', ` style="--tc:${t.color}"`)).join('')}</div></div>` : '';
  const relRow = school ? `<div class="frow"><span class="flabel">Pickup</span><div class="rail" role="group" aria-label="How your child gets there">${btn('rel', 'ALL', 'Any', null)}${Object.entries(REL).map(([k, v]) => [k, v.pill.replace('{s}', school.shortName), list.filter(p => p.schools[school.id].relation === k).length]).filter(([, , n]) => n).map(([k, label, n]) => btn('rel', k, label, n)).join('')}</div></div>` : '';
  const hoodList = [...new Set(list.flatMap(programHoods))].sort();
  const hoodRow = on.hood && hoodList.length > 1 ? `<div class="frow"><span class="flabel">Area</span><div class="rail" role="group" aria-label="Neighborhood">${btn('hood', 'ALL', 'Anywhere', null)}${hoodList.map(n => btn('hood', hoodSlug(n), n, list.filter(p => programHoods(p).includes(n)).length)).join('')}</div></div>` : '';
  const costN = k => list.filter(p => costKinds(p, school).includes(k)).length, unpriced = list.filter(p => !costKinds(p, school).filter(k => k !== 'help').length).length;
  const costRow = on.cost && costN('free') && costN('paid') ? `<div class="frow"><span class="flabel">Cost</span><div class="rail" role="group" aria-label="Cost">${btn('cost', 'ALL', 'Any', null)}${btn('cost', 'free', 'Free', costN('free'))}${costN('help') > costN('free') ? btn('cost', 'help', 'Free or offers aid', costN('help')) : ''}${btn('cost', 'paid', 'Paid', costN('paid'))}${unpriced ? `<span class="hint rail-note">${unpriced} ${unpriced === 1 ? 'doesn’t' : 'don’t'} publish a price, so ${unpriced === 1 ? 'it shows' : 'they show'} only under Any.</span>` : ''}</div></div>` : '';
  // The day row appears once at least two programs in the list run on some weekdays only; until then it would filter nothing.
  const dayN = d => list.filter(p => p.days ? p.days.includes(d) : !/^s/.test(d)).length;   // no days published: a weekday program
  const weekendDays = ['sat', 'sun'].filter(d => list.some(p => p.days && p.days.includes(d)));
  const dayRow = on.day === true || (on.day !== false && list.filter(pickyDays).length > 1) ? `<div class="frow" id="by-day"><span class="flabel">Day</span><div class="rail" role="group" aria-label="Day of the week">${btn('day', 'ALL', 'Any day', null)}${[...WEEK, ...weekendDays].map(d => btn('day', d, DAY_NAME[d].slice(0, 3), dayN(d))).join('')}${list.some(p => !p.days) ? `<span class="hint rail-note">Programs that don’t publish their days show under every day.</span>` : ''}</div></div>` : '';
  const byGrade = on.age ? list.filter(p => (p._kind || 'after') === 'after') : list;   // on a mixed page the grade rail counts the after-school rows
  const gradeBtns = on.grade ? [['ALL', 'All']].concat(GRADES.map(g => [g, g])).map(([g, label]) => {
    const n = byGrade.filter(p => (!school || p.schools[school.id].relation !== 'nearby') && (g === 'ALL' || p._grades === null || p._grades.includes(g))).length;
    return `<button type="button" class="gbtn" id="grade-${g}" data-f="grade" data-v="${g}" aria-pressed="${g === 'ALL'}" aria-label="${g === 'ALL' ? 'All grades' : g === 'PK' ? 'Pre-K' : g === 'K' ? 'Kindergarten' : 'Grade ' + g}, ${n} ${school ? 'on-site or pickup programs' : 'programs'}"><span class="g">${label}</span><span class="n">${n}</span></button>`;
  }).join('') : '';
  // The age rail counts the rows that go by age: weekend classes, day camps and summer camps. Grades are for after school.
  const byAge = on.grade ? list.filter(p => p._kind && p._kind !== 'after') : list;   // with no grade row, every row goes by age (site.js does the same)
  const ageBtns = on.age ? [['ALL', 'All']].concat(AGES.map(a => [a, a === String(AGE_TOP) ? `${AGE_TOP}+` : a])).map(([a, label]) => {
    const n = (byAge.length ? byAge : list).filter(p => a === 'ALL' || p._ages === null || p._ages === undefined || p._ages.includes(a)).length;
    return `<button type="button" class="gbtn" id="age-${a}" data-f="age" data-v="${a}" aria-pressed="${a === 'ALL'}" aria-label="${a === 'ALL' ? 'All ages' : a === String(AGE_TOP) ? `Age ${AGE_TOP} and up` : 'Age ' + a}, ${n} listings"><span class="g">${label}</span><span class="n">${n}</span></button>`;
  }).join('') : '';
  const both = on.grade && on.age;
  return `<div class="fbar needs-js-block" data-filters${school ? ` data-school="${esc(school.id)}"` : ''}>
    ${focus && !school ? focusCard(focus, depth, focusNoun) : ''}
    <div class="fbar-top">
    ${on.q ? `<div class="finder">
      <label for="prog-search">${T(searchLabel || `Looking for a particular program?`)}</label>
      <input id="prog-search" type="search" placeholder="${esc(placeholder)}" autocomplete="off">
      <p class="hint search-more" id="search-more" aria-live="polite" hidden></p>
    </div>` : ''}
    <div class="ftog">
      <button type="button" class="ftog-btn" id="filters-toggle" aria-expanded="false"><svg class="ftog-ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 6h9M18 6h3M3 12h3M12 12h9M3 18h11M20 18h1" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="15" cy="6" r="2.6" fill="currentColor"/><circle cx="9" cy="12" r="2.6" fill="currentColor"/><circle cx="17" cy="18" r="2.6" fill="currentColor"/></svg><span>Filters</span><span class="quick-n" id="filters-n" hidden></span><svg class="chev" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      <p class="ftog-hint" id="filters-hint"></p>
      <div class="ftog-chips" id="filters-chips" role="group" aria-label="Filters in use" hidden></div>
    </div>
    </div>
    ${kindRow}${rows}${typeRow}${relRow}${hoodRow}${costRow}${dayRow}${near ? nearRow(depth, school) : ''}
  </div>
  ${near ? nearMap(depth) : ''}
  <section class="picker" aria-label="${both ? 'Filter by grade or age' : on.age ? 'Filter by age' : 'Filter by grade'}">
    ${on.grade ? `${both ? `<p class="pick-h">${T(`Grade, for after school`)}</p>` : ''}<div class="rail" role="group" aria-label="Grade">${gradeBtns}</div>` : ''}
    ${on.age ? `${both ? `<p class="pick-h">${T(`Age, for weekend classes and camps`)}</p>` : ''}<div class="rail" role="group" aria-label="Age">${ageBtns}</div>` : ''}
    <div class="status"><span id="count" aria-live="polite"></span><button type="button" class="clear" id="clear" hidden>Clear filters</button></div>
  </section>
  <div class="quickbar" id="quickbar" hidden>
    <div class="in">
      <div class="quick-row">
        <button type="button" class="btn" id="quick-filters">Filters<span class="quick-n" id="quick-n" hidden></span></button>
        ${on.q ? `<input id="quick-search" type="search" aria-label="${esc(T(searchLabel || `Looking for a particular program?`))}" placeholder="Search this list" autocomplete="off">` : ''}
      </div>
      <p class="quick-status"><span id="quick-count"></span> <button type="button" class="clear" id="quick-clear" hidden>Clear</button></p>
    </div>
  </div>`;
}
const bulb = (depth, cls) => `<img class="${cls}" src="${link('bulb.png', depth)}${stamp('src/static/bulb.png')}" alt="" width="329" height="400">`;
const noMatch = depth => `<p class="ask" id="no-match" data-nomatch data-edit-reveal="Shown when the filters find nothing:" hidden>${bulb(depth, 'ask-bulb')}<span>${T(`Nothing matches that. Know a program that should be listed?`)} <a href="${link('suggest/', depth)}">${T(`Tell us about it.`)}</a></span></p>`;

// ---------- program card ----------
function card(p, school) {
  const l = p.schools[school.id];
  const rel = REL[l.relation];
  const g = p._grades;
  const mi = l.relation === 'onsite' ? null : milesFrom(school, p);
  const where = [l.address || p.address, l.distance || (mi !== null ? `about ${milesText(mi)} from ${school.shortName}, in a straight line` : '')].filter(Boolean).join(', ');
  const r = p.register;
  const regUrl = r.how === 'online' ? outUrl(l.registerUrl || r.url, { type: 'register', school, program: p }) : null;
  const revs = reviewsFor(p.id);
  const avg = revs.length ? average(revs) : 0;
  const reviewUrl = `${link('review/', 1)}?program=${p.id}&school=${school.id}`;
  const more = `<a href="${link(programPath(p), 1)}">Full details</a>`;
  const revHtml = revs.length
    ? `<details><summary><span class="stars" aria-hidden="true">${stars(Math.floor(avg + 0.25))}</span> <b>${avg.toFixed(1)} out of 5</b> from ${revs.length} ${revs.length === 1 ? 'review' : 'reviews'}</summary>
      <ul>${reviewItems(revs)}</ul></details>
    <a href="${reviewUrl}" data-track="review">Write a review</a>${more}`
    : `<span>No reviews yet.</span> <a href="${reviewUrl}" data-track="review">Write the first one</a>${more}`;
  const rows = [['Where', esc(where)], ['Hours', notPosted(p, 'hours') ? T(NOT_POSTED_LINE) : esc(p.hours)], ['Days', notPosted(p, 'days') ? T(NOT_POSTED_LINE) : esc(daysLine(p))], ['Pick up by', esc(p.pickupBy || '')], ['Cost', notPosted(p, 'cost') && !l.cost ? T(NOT_POSTED_LINE) : esc(l.cost || p.cost)], ['Days off', p.daysOff ? `Runs a camp or full day when school is closed. <a href="${link(dayCampsPath, 1)}#${esc(p.id)}">Dates and details</a>` : ''], ['Register', registerText(p)], ['Next term', nextTermHtml(p, 1)], ['Contact', r.how === 'school' ? '' : contactHtml(p)]]
    .filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  const flag = [p.note, l.note].filter(Boolean).join(' ');
  const fix = correctionHref(`Correction: ${p.name} (${school.shortName})`);
  return `<article class="prog" id="${esc(p.id)}" data-rel="${l.relation}"${p.offerDays ? ` data-offer-days="${esc(JSON.stringify(p.offerDays))}"` : ''} ${itemAttrs(p, [rel.pill.replace('{s}', school.shortName)], school)}>
  <div class="top"><span class="pill ${l.relation}">${esc(rel.pill.replace('{s}', school.shortName))}</span>${spaceSlot('p:' + p.id, 1)}<h3><a href="${link(programPath(p), 1)}">${esc(p.name)}</a></h3><p class="what">${esc(p.what)}</p><p class="tags">${typeTags(p, school)}</p>${p.offers?.length ? `<p class="offers"><b>${p.clubs ? 'Clubs' : 'Classes'}:</b> ${esc(p.offers.join(', '))}</p>` : ''}${p.clubs ? `<p class="club-match" data-club-match="${esc(JSON.stringify(clubsByType(p)))}" hidden></p>` : ''}</div>
  ${gradeStrip(p)}
  <dl>${rows}</dl>
  ${flag ? `<p class="flag">${esc(flag)}</p>` : ''}
  ${eventLine(p, 1)}
  <div class="actions">${regUrl ? `<a class="btn primary" data-track="register" href="${esc(regUrl)}" target="_blank" rel="noopener">${esc(r.label || 'Register')}</a>` : ''}<a class="btn" data-track="website" href="${esc(outUrl(p.website, { type: 'website', school, program: p }))}" target="_blank" rel="noopener">Website</a><button type="button" class="btn needs-js" data-board-toggle data-clarity-mask="true" aria-expanded="false">Add to roster</button>
    <div class="days" data-clarity-mask="true" hidden><span class="kid-row" hidden></span><span class="which" role="group" aria-label="Current or upcoming roster"><button type="button" class="wb" data-board="next" aria-pressed="true">Upcoming session</button><button type="button" class="wb" data-board="now" aria-pressed="false">Current session</button></span><span class="hint">Which days?</span>${BOARD_DAYS.map(([k, n]) => `<button type="button" class="day${p.days && !p.days.includes(k) ? ' off" title="Not listed for ' + DAY_NAME[k] + 's' : ''}" data-day="${k}" aria-pressed="false">${n}</button>`).join('')}${p.offers?.length ? `<span class="cls-row"><span class="hint">Which class? Optional.</span>${p.offers.map(o => `<button type="button" class="cl" data-class="${esc(o)}" aria-pressed="false">${esc(o)}</button>`).join('')}</span>` : ''}<a href="${link('board/', 1)}">See the roster</a></div></div>
  ${l.relation === 'nearby' ? askSlot(p, 1, school) : ''}
  <div class="rev">${revHtml}</div>
  <p class="src">${checkedLine(p)} Sources: ${sourceLinks([...p.sources, ...(l.sources || [])], p, school)}${fix ? `<a href="${esc(fix)}">Suggest a correction</a>` : ''}</p>
</article>`;
}

// ---------- a page per program ----------
const listNames = a => a.length < 3 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

// ---------- dates by email ----------
// Sign-ups go from the visitor's browser straight to Klaviyo, using the public key in site.config.json.
// Once a day scripts/send-alerts.mjs reads data/alerts.json (written below) and tells Klaviyo who is due an email.
// The private key lives only in the repository's secrets. Nothing in this file or on the site ever holds it.
// A staging copy has no Klaviyo key at all (site.config.staging.json) and keeps the dates by email and the follow boxes,
// so they can be tried there: with no key, the pages tell Klaviyo nothing and the sign-up form sends nothing.
const ALERTS = (cfg.alerts?.klaviyoKey || STAGING) && cfg.alerts?.listId ? cfg.alerts : null;
const alertsPath = 'alerts/';
const SEND_DAY = ALERTS?.sendDay ?? 0;   // 0 is Sunday
const SEND_DAY_NAME = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][SEND_DAY];
const LEAD = { register: 1, dayoff: 10, ...(ALERTS?.lead || {}) };   // least notice, in days, before each kind of date
const longDay = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
// A date is announced on the last send day that still leaves `lead` days of notice, so there is one email a week at most.
const sendOn = (iso, lead) => { let d = isoAdd(iso, -lead); while (weekday(d) !== SEND_DAY) d = isoAdd(d, -1); return d; };
// ----- this week at a school -----
// One school week (Monday to Friday, named by its Monday): the days school is closed, the school's own dates, the
// things that happen every week, and sign-up dates at the programs that serve the school. "special" says whether
// anything in it is out of the ordinary: a week with only the every-week things is not worth an email.
const weekMonday = iso => isoAdd(iso, -((weekday(iso) + 6) % 7));
// A sign-up date's line in the week names its kind once the sign-up calendar is on ("Price goes up, Camp X: …").
const WEEK_KIND = { open: 'Sign-ups', early: 'Price goes up', aid: 'Aid due', last: 'Last day' };
const DAY_NAMES =['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
// A school's planned early dismissal (step P8: "kind": "early", with its "time") reads the same way wherever it shows.
const earlyWhat = e => {
  const t = e.title.trim();
  if (e.kind !== 'early') return t;
  if (/early dismissal/i.test(t)) return e.time && !t.includes(e.time) ? `${t} (${e.time})` : t;
  return `Early dismissal${e.time ? ' at ' + e.time : ''}: ${t}`;
};
const schoolWeek = (s, monday) => {
  const sd = schoolDatesFile.schools?.[s.id] || {}, days = [0, 1, 2, 3, 4].map(n => isoAdd(monday, n)), week = [0, 1, 2, 3, 4, 5, 6].map(n => isoAdd(monday, n));
  const closed = new Map(schoolOff(s).flatMap(d => d.dates.map(x => [x, d.name]))), lastDay = schoolLastDay(s);
  const lines = [];
  for (const d of days) {
    if (closed.has(d)) { lines.push({ d, kind: 'off', what: `No school: ${closed.get(d)}` }); continue; }
    if (lastDay && d > lastDay) continue;
    if (d === lastDay) lines.push({ d, kind: 'last', what: 'Last day of school' });
    for (const e of sd.dates || []) if (e.date === d) lines.push({ d, kind: 'date', what: earlyWhat(e), note: e.note || '', by: e.by, ...(e.kind === 'early' ? { early: e.time || '' } : {}) });
    for (const e of sd.weekly || []) if (e.day === WEEKDAY_IDS[weekday(d) - 1] && (!e.from || e.from <= d) && (!e.until || e.until >= d)) lines.push({ d, kind: 'weekly', what: earlyWhat(e), note: e.note || '', by: e.by, ...(e.kind === 'early' ? { early: e.time || '' } : {}) });
  }
  for (const p of forSchool(s)) for (const r of p.register.dates || []) if (week.includes(r.date)) lines.push({ d: r.date, kind: 'signup', what: `${SIGNUP_DATES ? WEEK_KIND[dateKind(r)] : 'Sign-ups'}, ${p.name}: ${r.label.trim().replace(/\.$/, '')}`, href: programPath(p), rd: r });
  for (const e of weekendEvents(s, week)) lines.push({ d: e.date, kind: 'event', what: `${e.title}, ${eventHost(e.host).name}, ${evTime(e)}`, href: eventPath(e), ev: e });
  const order = { off: 0, last: 1, date: 2, weekly: 3, signup: 4, event: 5 };
  lines.sort((a, b) => a.d.localeCompare(b.d) || order[a.kind] - order[b.kind]);
  return { monday, lines, special: lines.some(l => l.kind !== 'weekly') };
};
// Up to three events on a week's Saturday and Sunday within "nearMiles" of the school, in date order (step B3). A week
// with only those has something in it, so it is worth the Sunday email.
const weekendEvents = (s, week) => { const at = SCHOOL_LL[s.id]; return !EVENTS_FOLLOW || !at ? [] : upcomingEvents.filter(e => week.slice(5).includes(e.date) && e.place.ll && milesApart(at, e.place.ll) <= EVENT_RULES.nearMiles).slice(0, 3); };
const weekLabel = monday => `Week of ${new Date(monday + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' })}`;
// The weeks a school's page shows: this one (the coming one, from Saturday) and the next.
const thisMonday = () => weekMonday(isoAdd(TODAY, weekday(TODAY) === 6 ? 2 : weekday(TODAY) === 0 ? 1 : 0));

// ----- when did each date reach the site? -----
// A sign-up date is news, so the email about it goes out the morning after the date first appeared here. "Here" is
// read from the repository's own history: the day of the first commit on the main line whose copy of the data file
// holds that entry. Nobody has to write the day down, and a pull request merged a week after it was opened counts
// from the merge. An entry can still carry "posted": "YYYY-MM-DD" to say otherwise. Where the history can't be read
// (a shallow copy, as on the publishing job) the older timing is used: the send day before the date.
const phillyDay = when => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(when));
const firstSeen = (() => {
  if (process.env.PAS_NO_HISTORY) return null;
  try {
    const git = a => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 256e6 });
    if (git(['rev-parse', '--is-shallow-repository']).trim() !== 'false') return null;
    const seen = {};
    const files = [
      ['data/programs.json', d => (Array.isArray(d) ? d : []).flatMap(x => [...(x?.register?.dates || []).map(e => `p:${x.id}:${e?.date}`), ...(x?.updates || []).map(e => `pu:${x.id}:${e?.date}`)])],
      ['data/camps.json', d => (d?.camps || []).flatMap(x => [...(x?.dates || []).map(e => `c:${x.id}:${e?.date}`), ...(x?.updates || []).map(e => `cu:${x.id}:${e?.date}`)])],
      ['data/events.json', d => (d?.events || []).map(e => `e:${e?.id}`)],   // the day an event went live (step B3)
    ];
    for (const [file, keys] of files) {
      const log = git(['log', '--first-parent', '-n', '500', '--format=%H %cI', '--', file]).trim().split('\n').filter(Boolean).reverse();   // oldest first
      for (const line of log) {
        const [sha, when] = line.split(' ');
        let data; try { data = JSON.parse(git(['show', `${sha}:${file}`])); } catch { continue; }
        for (const k of keys(data)) if (!seen[k]) seen[k] = phillyDay(when);
      }
    }
    return seen;
  } catch { return null; }
})();
// The day an entry was posted here: what it says, else what the history says, else (history readable, entry not in
// it yet: a change that hasn't been committed) today. Undefined when there is no way to know.
const postedOn = (key, d) => d.posted || (firstSeen ? firstSeen[`${key}:${d.date}`] || TODAY : undefined);
const dayAfter = iso => isoAdd(iso, 1);
// Each sign-up date makes up to three entries: the news (the morning after it was posted), a reminder the day
// before ("-eve") and one on the morning itself ("-day"). A reminder is left out when the news would already
// land on that day. Days off are not news, so they stay in the weekly round-up.
// With the sign-up calendar on, each entry also carries its kind ("dateKind") and "say", the words for it that the
// email's subject and the notification lead with: "Tomorrow: last day for the early price at Camp X". The email job and
// the notifications add "Tomorrow:", "Today:" or the day in front. "when", the line above each date in the email, ends
// with the kind's label. All of it is edited at /edit/emails/; when it goes out doesn't change.
const DATES_EMAIL = 'Sign-up dates by kind (in the date emails sent through Klaviyo, and the notifications)';
const DATE_SAY = { open: 'sign-ups open at {name}', early: 'last day for the early price at {name}', aid: 'aid applications due at {name}', last: 'last day to enroll at {name}' };
if (SIGNUP_DATES) for (const k of DATE_KINDS) { emailCopy(DATES_EMAIL, DATE_SAY[k]); emailCopy(DATES_EMAIL, DATE_KIND_LABEL[k]); }   // listed for editing even before a date of that kind exists
const signupItems = (base, key, d, label) => {
  const posted = postedOn(key, d);
  const told = posted ? dayAfter(posted) : sendOn(d.date, LEAD.register);
  const eve = isoAdd(d.date, -1);
  const text = label + '.';
  const k = dateKind(d), kinded = SIGNUP_DATES ? { dateKind: k, say: emailCopy(DATES_EMAIL, DATE_SAY[k], { name: base.title }) } : {};
  const when = w => SIGNUP_DATES ? `${w} · ${emailCopy(DATES_EMAIL, DATE_KIND_LABEL[k])}` : w;
  return [
    { ...base, ...kinded, id: `${base.id}-${d.date}`, kind: 'register', date: d.date, sendOn: told, when: when(longDay(d.date)), text },
    ...(eve > told ? [{ ...base, ...kinded, id: `${base.id}-${d.date}-eve`, kind: 'soon', date: d.date, sendOn: eve, expires: eve, when: when('Tomorrow, ' + longDay(d.date)), text }] : []),
    ...(d.date > told ? [{ ...base, ...kinded, id: `${base.id}-${d.date}-day`, kind: 'today', date: d.date, sendOn: d.date, when: when('Today, ' + longDay(d.date)), text }] : []),
  ];
};
// A note ("updates") goes out the morning after it reached the site, and is dropped two days after that.
const noteDays = (key, u) => { const told = dayAfter(postedOn(key, u) || u.date); return { sendOn: told, expires: isoAdd(told, CATCH_UP_DAYS) }; };
const CATCH_UP_DAYS = 2;
const mailUrl = (rel, hash = '') => `${cfg.siteUrl}/${rel}?utm_source=klaviyo&utm_medium=email&utm_campaign=dates${hash}`;
// A camp's page in an email: its program's page, under Summer, when it is tied to one.
const mailLink = c => { const p = c.program && programs.find(x => x.id === c.program); return p ? mailUrl(programPath(p), '#summer') : mailUrl(campPath(c)); };
// The email to people who asked for a school, once it has a page (scripts/send-alerts.mjs composes it from the feed):
// its heading, intro and the line that says why it came, plus the item's title, text and button below. Worded here so
// they can be edited at /edit/emails/; the feed carries the current wording.
const ADDED_EMAIL = 'Your school is here (to people who asked for a school, sent through Klaviyo)';
const addedEmail = {
  heading: emailCopy(ADDED_EMAIL, 'Your school is here'),
  intro: emailCopy(ADDED_EMAIL, 'The school you were waiting for has its own page now.'),
  reason: emailCopy(ADDED_EMAIL, 'you asked to be told when this school was added'),
};
const ADDED_ITEM = { title: '{school} now has a page', text: 'You asked to be told. {programs} listed for {school} so far: the ones at the school, the ones that pick up from it and the ones close by.', button: 'See the page' };
for (const t of Object.values(ADDED_ITEM)) emailCopy(ADDED_EMAIL, t);   // listed for editing even before any school has been added
// Which part of a program an entry is about, so a follow narrowed to some parts gets only those: sign-up dates and
// notes belong to the main part (after school, or the first part a camp-only listing has), a camp day to the days off.
const leadPart = p => !campOnly(p) ? 'after' : p.weekend ? 'weekend' : p.daysOff ? 'off' : 'summer';   // (the camp list isn't read yet here, so this mirrors partsOf without it)
const alertItems = [
  ...programs.flatMap(p => upcomingDates(p).flatMap(d => signupItems({
    id: `reg-${p.id}`, schools: schools.filter(s => p.schools[s.id]).map(s => s.id), programs: [p.id], part: leadPart(p),
    title: p.name, url: mailUrl(programPath(p)), button: 'See the listing',
  }, `p:${p.id}`, d, d.label.trim().replace(/\.$/, '')))),
  // A program's own camp days go only to the people following that program. Anyone who also gets the day-off
  // entry for the same day (it lists every camp) is not told twice: "within" names the entry that covers it.
  ...offDays.filter(d => d.date >= TODAY).flatMap(d => campsOn(d).map(p => {
    const days = p.daysOff.dates.filter(x => d.dates.includes(x));
    return {
      id: `camp-${p.id}-${d.date}`, kind: 'camp', part: 'off', date: d.date, sendOn: sendOn(d.date, LEAD.dayoff), schools: [], programs: [p.id], within: `off-${d.date}`,
      when: days.length === 1 ? longDay(days[0]) : `${longDay(days[0])} to ${longDay(days[days.length - 1])}`, title: `${p.name}: camp on a day off`,
      text: `School is closed (${d.name}). ${p.name} has posted a camp${days.length < d.dates.length ? ` for ${listNames(days.map(shortDate))}` : ''}.`,
      url: mailUrl(programPath(p)), button: 'See the listing',
    };
  })),
  // Notes from a program's "updates" list go out the morning after they are added, to its followers.
  ...programs.flatMap(p => (p.updates || []).map(u => ({
    id: `news-${p.id}-${u.date}`, kind: 'update', part: leadPart(p), date: u.date, ...noteDays(`pu:${p.id}`, u), schools: [], programs: [p.id],
    when: 'Update', title: p.name, text: u.text.trim(), url: mailUrl(programPath(p)), button: 'See the listing',
  }))).filter(a => a.expires >= TODAY),
  ...offDays.filter(d => d.date >= TODAY).map(d => {
    const camps = campsOn(d);
    return {
      id: `off-${d.date}`, kind: 'dayoff', date: d.date, sendOn: sendOn(d.date, LEAD.dayoff), schools: ['*'], programs: [],
      ...(ownCalendars.length ? { notSchools: ownCalendars.map(s => s.id) } : {}),   // not for someone who follows only those
      when: d.end ? `${longDay(d.date)} to ${longDay(d.end)}` : longDay(d.date), title: `No school: ${d.name}`,
      text: camps.length ? `${camps.length === 1 ? 'One listed program has' : camps.length + ' listed programs have'} posted a camp: ${listNames(camps.map(p => p.name))}.` : 'No listed program has posted a camp for it yet.',
      url: mailUrl(dayPath(d)), button: camps.length ? 'See who’s open' : 'See the day',   // the day's own page, which anyone can read; the planner needs an account
    };
  }),
  // A school with its own calendar: its days off go to the people who follow it.
  ...ownCalendars.flatMap(s => schoolOff(s).filter(d => d.date >= TODAY).map(d => {
    const camps = campsOn(d);
    return {
      id: `off-${s.id}-${d.date}`, kind: 'dayoff', date: d.date, sendOn: sendOn(d.date, LEAD.dayoff), schools: [s.id], programs: [],
      when: d.end ? `${longDay(d.date)} to ${longDay(d.end)}` : longDay(d.date), title: `No school at ${s.shortName}: ${d.name}`,
      text: `From ${s.shortName}’s own calendar. ` + (camps.length ? `${camps.length === 1 ? 'One listed program has' : camps.length + ' listed programs have'} posted a camp: ${listNames(camps.map(p => p.name))}.` : 'No listed program has posted a camp for it yet.'),
      url: mailUrl(`${s.id}/`, '#this-week'), button: `See ${s.shortName}’s week`,
    };
  })),
].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
// Entries that need the camp list and the city's school list, which are read further down this file.
//   a camp's own sign-up dates and notes  -> the people who asked about that camp
//   a school that has just been given a page -> the people who asked to be told when it was added
const lateAlertItems = () => [
  // "This week at your school": one entry a school a week, sent the Sunday before to the accounts that asked for it,
  // and only when the week has something out of the ordinary. Someone who turns it on by Tuesday still gets that week's.
  ...schools.flatMap(s => [-7, 0, 7, 14].map(n => schoolWeek(s, isoAdd(thisMonday(), n))).filter(w => w.special && isoAdd(w.monday, 2) >= TODAY).map(w => {
    const own = w.lines.filter(l => l.kind !== 'event'), evs = w.lines.filter(l => l.kind === 'event');
    const byDay = [...new Set(own.map(l => l.d))].map(d => ({ when: DAY_NAMES[weekday(d)], what: own.filter(l => l.d === d).map(l => l.what + (l.note ? ` (${l.note})` : '')).join('; ') }));
    // Its weekend events (step B3), a line each with the event's id, so one cancelled since is left out as the email goes,
    // then where every event is. "only": the week has nothing else out of the ordinary.
    if (evs.length) byDay.push(...evs.map(l => ({ when: DAY_NAMES[weekday(l.d)], what: l.what, ev: l.ev.id, at: evWhen(l.ev) })), { when: emailCopy(EVENT_EMAIL, EVENT_WORDS.weekWhen), what: emailCopy(EVENT_EMAIL, EVENT_WORDS.weekWhat, { address: `${cfg.siteUrl.replace(/^https?:\/\//, '')}/${bulletinPath}` }), ev: '*' });
    return {
      id: `week-${s.id}-${w.monday}`, kind: 'week', date: isoAdd(w.monday, 4), sendOn: isoAdd(w.monday, -1), expires: isoAdd(w.monday, 2), schools: [], programs: [], weeks: [s.id],
      when: weekLabel(w.monday), title: `This week at ${s.shortName}`, text: byDay.map(x => `${x.when}: ${x.what}.`).join(' '), lines: byDay,
      ...(evs.length && !own.some(l => l.kind !== 'weekly') ? { only: true } : {}),
      first: w.lines.filter(l => l.kind !== 'weekly').slice(0, 2).map(l => `${DAY_NAMES[weekday(l.d)]}: ${l.what.replace(/^No school: /, 'no school, ')}`).join('; '),
      url: mailUrl(`${s.id}/`, '#this-week'), button: `See ${s.shortName}’s week`,
    };
  })),
  ...summerCamps.flatMap(c => (c.dates || []).filter(d => d.date >= TODAY).flatMap(d => signupItems({
    id: `campreg-${c.id}`, schools: [], programs: [], camps: [c.id], title: c.name, url: mailLink(c), button: 'See the camp',
  }, `c:${c.id}`, d, d.label.trim().replace(/\.$/, '')))),
  ...summerCamps.flatMap(c => (c.updates || []).map(u => ({
    id: `campnews-${c.id}-${u.date}`, kind: 'update', date: u.date, ...noteDays(`cu:${c.id}`, u), schools: [], programs: [], camps: [c.id],
    when: 'Update', title: c.name, text: u.text.trim(), url: mailLink(c), button: 'See the camp',
  }))).filter(a => a.expires >= TODAY),
  ...schools.filter(s => s.added).map(s => {
    const n = forSchool(s).length, v = { school: s.shortName, programs: n === 1 ? 'One program is' : n + ' programs are' };
    return {
      id: `added-${s.id}`, kind: 'added', date: s.added, sendOn: s.added, expires: isoAdd(s.added, 2), schools: [], programs: [],
      waiting: finderData.schools.filter(r => r[5] === s.id).map(r => r[0]),
      when: 'New', title: emailCopy(ADDED_EMAIL, ADDED_ITEM.title, v), text: emailCopy(ADDED_EMAIL, ADDED_ITEM.text, v),
      url: mailUrl(`${s.id}/`), button: emailCopy(ADDED_EMAIL, ADDED_ITEM.button, v),
    };
  }).filter(a => a.expires >= TODAY),
  ...(EVENTS_FOLLOW ? upcomingEvents.flatMap(eventAlerts) : []),
];

const alertsFeed = () => ({
  about: `Dated reminders for ${cfg.siteName}. Each one is emailed on its sendOn day to the people who follow that school, program or camp. Sign-up dates go the morning after they are posted, again the day before and on the morning itself; days off go in the weekly round-up.`,
  generated: TODAY, site: cfg.siteUrl, metric: ALERTS?.metric || 'School dates', sendDay: SEND_DAY_NAME,
  schools: schools.map(s => ({ id: s.id, name: s.shortName })),
  programs: programs.map(p => ({ id: p.id, name: fullName(p), parts: partsOf(p) })),
  camps: summerCamps.map(c => ({ id: c.id, name: c.name })),
  added: addedEmail,
  ...(EVENTS_FOLLOW ? { events: eventsMail() } : {}),
  alerts: [...alertItems, ...lateAlertItems()].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)),
});
// The sign-up box. With a school or a program it asks for a first name and an email; without either it also asks which school.
// A program box follows that one program: its dates, its day-off camps and its updates, and nothing else.
const alertsBox = (depth, { school = null, program = null, camp = null, place, title, lede }) => !ALERTS ? '' : `<section class="panel alerts" id="by-email">
  <h2>${title}</h2>
  <p>${lede}</p>
  <form class="alerts-form" data-alerts data-place="${place}" data-key="${esc(ALERTS.klaviyoKey)}" data-list="${esc(ALERTS.listId)}"${ALERTS.doubleOptIn ? ' data-confirm="1"' : ''}${PREVIEW || STAGING ? ' data-preview="1"' : ''} data-clarity-mask="true" novalidate>
    <div class="alerts-row">
      ${camp ? `<input type="hidden" name="camp" value="${esc(camp.id)}" data-name="${esc(camp.name)}">` : program ? `<input type="hidden" name="program" value="${esc(program.id)}" data-name="${esc(fullName(program))}">` : school ? `<input type="hidden" name="school" value="${esc(school.id)}" data-name="${esc(school.shortName)}">` : `<div class="field">
        <label for="al-school-${place}">${T(`Your school`)}</label>
        <select id="al-school-${place}" name="school">
          ${[...schools].sort((a, b) => a.shortName.localeCompare(b.shortName)).map(s => `<option value="${esc(s.id)}" data-name="${esc(s.shortName)}">${esc(s.shortName)}</option>`).join('')}
          <option value="all" data-name="">${T(`A school that isn’t listed yet`)}</option>
        </select>
      </div>`}
      <div class="field">
        <label for="al-name-${place}">${T(`Your first name`)}</label>
        <input id="al-name-${place}" name="first_name" type="text" maxlength="60" autocomplete="given-name" required>
      </div>
      <div class="field">
        <label for="al-email-${place}">${T(`Your email`)}</label>
        <input id="al-email-${place}" name="email" type="email" maxlength="150" autocomplete="email" inputmode="email" required>
      </div>
      <div class="hp" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden">
        <label for="al-company-${place}">Leave this blank</label>
        <input id="al-company-${place}" name="company" type="text" tabindex="-1" autocomplete="off">
      </div>
      <button class="btn primary big" type="submit">${program || camp ? T(`Tell me`) : T(`Send me the dates`)}</button>
    </div>
    <p class="hint">${camp ? T(`Only about this camp, on a {day} morning. We read each camp’s site again about once a month, so the email can come a few weeks after the camp’s own announcement. If a camp fills fast, watch its site too. Every email has an unsubscribe link.`, { day: SEND_DAY_NAME }) : program ? T(`Only when this program posts something new, on a {day} morning. Every email has an unsubscribe link.`, { day: SEND_DAY_NAME }) : T(`One email on {day} morning, and only in a week with a date coming up. Every email has an unsubscribe link.`, { day: SEND_DAY_NAME })} <a href="${link('privacy/', depth)}#email">${T(`How we handle your email.`)}</a></p>
    <p class="alerts-status" data-alerts-status aria-live="polite"></p>
  </form>
  <noscript><p class="hint">${T(`Signing up needs JavaScript.`)}</p></noscript>
</section>`;
// Follow and Save. Following a program, a camp or a school means its dates come by email; saving a listing keeps it
// in the account as a favorite, with no emails. Both need an account, so the box signs someone in on the spot
// (src/site.js draws the buttons' state; src/groups.js, fetched only when needed, draws the sign-in).
const BELL = '<svg viewBox="0 0 24 24" focusable="false"><path d="M12 22a2.500 2.500 0 0 0 2.400-2h-4.800a2.500 2.500 0 0 0 2.400 2zm7-6v-5a7 7 0 0 0-5.500-6.800v-.700a1.500 1.500 0 0 0-3 0v.700A7 7 0 0 0 5 11v5l-2 2v1h18v-1z"/></svg>';
const FOLLOW_KIND_LABEL = { after: 'After-school sign-ups', weekend: 'Weekend classes', off: 'Day camps', summer: 'Summer camp' };
const followBox = (depth, { key = '', name = '', place, title, lede, hint = '', fav = false, pick = false, h = 'h2', cls = '', id = 'by-email', kinds = [], camp = '', events = '' }) => !(ALERTS && GROUPS) ? '' : `<div class="follow${cls ? ' ' + cls : ''}" id="${id}" data-follow="${esc(key)}" data-name="${esc(name)}" data-place="${place}"${kinds.length > 1 ? ` data-follow-kinds="${esc(kinds.map(k => k + ':' + FOLLOW_KIND_LABEL[k]).join('|'))}"` : ''}${camp ? ` data-camp="${esc(camp)}"` : ''} ${groupsAttrs(depth)} data-accounts="${link('assets/groups.js', depth)}${GROUPS_V}"${PREVIEW ? ' data-preview="1"' : ''} data-clarity-mask="true">
  <div class="follow-top">
    <span class="follow-ic" aria-hidden="true">${BELL}</span>
    <div class="follow-say"><${h}>${title}</${h}><p>${lede}</p></div>
  </div>
  ${pick ? `<div class="field follow-pick">
    <label for="follow-school-${place}">${T(`Your school`)}</label>
    <select id="follow-school-${place}" data-follow-pick>
      ${[...schools].sort((a, b) => a.shortName.localeCompare(b.shortName)).map(s => `<option value="${esc(s.id)}" data-name="${esc(s.shortName)}">${esc(s.shortName)}</option>`).join('')}
      <option value="all" data-name="${esc(T(`every school on the site`))}">${T(`A school that isn’t listed yet`)}</option>
    </select>
  </div>` : ''}
  <div class="follow-acts needs-js-block">
    <button class="btn primary" type="button" data-follow-btn>${T(`Follow`)}</button>
    ${fav ? `<button class="btn" type="button" data-fav-btn aria-pressed="false">${T(`Save to favorites`)}</button>` : ''}
  </div>
  ${fav ? `<p class="follow-which"><b>${T(`Follow`)}</b> ${T(`means emails when it posts a date.`)} <b>${T(`Save to favorites`)}</b> ${T(`means no emails: it’s kept on your profile so you can find it again.`)}</p>` : ''}
${events ? `  <div class="follow-events needs-js-block" data-follow-events="${esc(events)}" data-ev-type="${esc((eventHost(events.split(' ')[0].slice(2))?.types || [])[0] || '')}">
    <label class="follow-check"><input type="checkbox" data-follow-ev><span><b>${T(`Events`)}</b> ${T(`An email the morning after it posts an event, and another {n} days before. On its own: you don’t have to follow the rest.`, { n: EVENT_RULES.remindDays })}</span></label>
    ${evAutoTick()}
  </div>
` : ''}  <div class="follow-signin" data-follow-signin hidden></div>
  <p class="follow-status" data-follow-status aria-live="polite"></p>
  <div class="follow-more" data-follow-more hidden></div>
  <p class="hint">${hint} ${fav ? T(`Both use a free account.`) : T(`Following uses a free account.`)}</p>
  <noscript><p class="hint">${T(`Following needs JavaScript.`)}</p></noscript>
</div>`;
// Wherever a sign-up form for dates used to sit: the follow box when accounts are on, the plain form when they aren't.
const datesBox = (depth, o) => ALERTS && GROUPS ? followBox(depth, o) : alertsBox(depth, o.old);
// Where "Stop emails about ..." in an email lands. The link carries the account's stop code and one thing it follows,
// after the #, so neither reaches a server log. The page asks before it does anything, then stops that one follow.
function stopPage() {
  const D = 2;
  const hero = `    <h1>${T(`Stop emails about one thing`)}</h1>
    <p class="lede">${T(`You only hear about what you follow. Stop one and the rest carry on.`)}</p>`;
  const body = `<div ${groupsAttrs(D)} data-stop-page style="display:contents">
  <noscript><p class="ask">${T(`This page needs JavaScript turned on. You can also sign in and stop following from your profile.`)}</p></noscript>
  <section class="panel stop-box needs-js-block" id="stop-box" aria-live="polite"><p class="hint">${T(`One moment…`)}</p></section>
  <p class="hint">${T(`To see or change everything you follow,`)} <a href="${link('account/', D)}#following">${T(`sign in to your account`)}</a>. ${T(`The Unsubscribe link at the foot of any email stops every email from us, including news about the site.`)}</p>
</div>`;
  return layout({ title: 'Stop emails about one thing', description: `Stop ${cfg.siteName} emails about one program, camp or school.`, pathName: alertsPath + 'stop/', depth: D, current: null, hero, body, noindex: true, quiet: true });
}

function alertsPage() {
  const hero = `    <h1>${T(`The dates, before they sneak up on you`)}</h1>
    <p class="lede">${T(`Sign-up openings, deadlines and days off for your school, by email. Sign-up dates come the morning after they’re posted here, and days off in a {day} round-up.`, { day: SEND_DAY_NAME })}</p>`;
  const soon = alertItems.filter(a => a.date >= TODAY).slice(0, 6);
  const body = `<div class="suggest">
  ${datesBox(1, { pick: true, place: 'page', title: T(`Which school?`), lede: T(`Pick your school and follow it. If you’re new, signing in takes a minute: an email address and a 6-digit code.`), hint: T(`Sign-up dates reach you the morning after they’re posted here, then again the day before and at about 8 that morning. Days off come in a {day} round-up.`, { day: SEND_DAY_NAME }), old: { place: 'page', title: T(`Where should they go?`), lede: T(`Pick your school, then leave your first name and an email address. That’s the whole form.`) } })}
  <aside class="next">
    <h2>${T(`What you’ll get`)}</h2>
    <ul class="rules ticks">
      <li>${T(`A heads-up when sign-ups open or a deadline is close at a program that serves your school.`)}</li>
      <li>${T(`Each district day off at least {n} days ahead, with the listed programs running a camp that day.`, { n: LEAD.dayoff })}</li>
      <li>${T(`Sign-up news can come on any morning, so you don’t find out after the spots are gone. If your school isn’t listed yet, you get the days off and every listed program’s dates.`)}</li>
      <li>${T(`Waiting on one program? Each program’s page has a “Tell me when sign-ups open” box, for emails about that program alone.`)}</li>
      ${summerCamps.length ? `<li>${T(`Waiting on a summer camp? Each camp’s page has a box to be emailed when it posts next summer or names a sign-up day.`)}</li>` : ''}
      <li>${GROUPS ? T(`It runs on a free account, so you can see and change what you follow. No questions about your children.`) : T(`No account, and no questions about your children.`)}</li>
    </ul>
    ${soon.length ? `<h2>${T(`Dates coming up`)}</h2>
    <ul class="rules soon">
      ${soon.map(a => `<li><b>${shortDate(a.date)}</b><span>${esc(a.kind === 'register' ? `${a.title}: ${a.text}` : a.title.replace(/^No school: /, 'No school, ') + '.')}</span></li>`).join('\n      ')}
    </ul>` : ''}
  </aside>
</div>`;
  return layout({ title: 'Dates by email', description: `Get after-school sign-up dates, deadlines and days off for your Philadelphia school by email from ${cfg.siteName}.`, pathName: alertsPath, depth: 1, current: null, hero, body, showStreet: 'parked' });
}
const servedBy = p => schools.filter(s => p.schools[s.id]);
// "Picks up from Nebinger and Meredith; near Coppin"
const servedSummary = p => {
  const names = k => servedBy(p).filter(s => p.schools[s.id].relation === k).map(s => s.shortName);
  const parts = [['onsite', 'runs at '], ['pickup', 'picks up from '], ['nearby', 'near ']].filter(([k]) => names(k).length).map(([k, lead]) => lead + listNames(names(k)));
  const t = parts.join('; ');
  return t.charAt(0).toUpperCase() + t.slice(1);
};
// The same summary as colored labels, for the top of a program's page and its row in a citywide list: pickup in
// yellow, on-site in green, nearby in blue. One label for each kind, naming every school, so a program that picks up
// from five schools shows one label, not five.
const servedPills = p => {
  const names = k => servedBy(p).filter(s => p.schools[s.id].relation === k).map(s => s.shortName);
  return [['onsite', 'Runs at '], ['pickup', 'Picks up from '], ['nearby', 'Near ']].filter(([k]) => names(k).length).map(([k, lead]) => `<span class="pill ${k} multi">${esc(lead + listNames(names(k)))}</span>`).join(' ');
};
const programAddress = p => {
  if (p.address) return p.address;
  const served = servedBy(p);
  return served.length === 1 && p.schools[served[0].id].relation === 'onsite' ? `${served[0].name}, ${served[0].address.split(',')[0]}` : '';
};

// The site name carries "after school" into the title when it fits. When it doesn't, the title says it itself,
// unless the program's own name already does or the result would run long.
// A program that holds a summer camp says so, with next summer's year once the camp has posted it: parents search
// "<name> summer camp" and "summer camps 2027", and a title of "hours, cost and pickup" matched neither.
const programTitle = p => {
  const camp = campOf(p), yr = camp && camp.season >= summerYear ? ` ${summerYear}` : '';
  if (campOnly(p) && camp) {
    const parts = long => [`summer camp${yr}`, ...(p.daysOff ? [long ? 'day camps on days off' : 'day camps'] : []), ...(p.weekend ? ['weekend classes'] : [])];
    const n = fullName(p);
    const noYear = t => t.replace(` ${summerYear}`, '');
    const wk = p.weekend ? [`${n}: summer camp${yr} and weekend classes`, `${n}: summer camp and weekend classes`] : [];
    return firstFit(`${n}: ${listNames(parts(true))}`, `${n}: ${listNames(parts(false))}`, noYear(`${n}: ${listNames(parts(false))}`), ...wk, `${n}: summer camp${yr}`, `${n}: summer camp`);
  }
  if (campOnly(p)) return p.daysOff && p.weekend ? `${fullName(p)}: day camps and weekend classes` : p.weekend ? `${fullName(p)}: weekend classes for kids` : `${fullName(p)}: day camps when school is closed`;
  const n = fullName(p), plain = `${n}: hours, cost and pickup`, said = `${n} after school: hours, cost, pickup`;
  if (camp) {
    const both = /after[- ]?school|aftercare/i.test(n) ? `${n} and summer camp` : `${n}: after school and summer camp`;
    if (both.length <= TITLE_MAX) return firstFit(both + yr, both);
  }
  if (`${plain} | ${cfg.siteName}`.length <= TITLE_MAX) return plain;
  return said.length <= TITLE_MAX && !/after[- ]?school|aftercare/i.test(n) ? said : plain;
};

// A long row on a program's page shows its first two lines; a tap opens the rest. It is a <details>, so it works
// without JavaScript, and the whole text sits in the summary, so nothing is cut out of the page for search or a screen reader.
const fold = (html, tail = '') => {
  if (!html) return tail;
  if (html.replace(/<[^>]+>/g, '').length <= 105) return html + tail;
  return `<details class="fold"><summary><span class="fold-text">${html}</span><span class="fold-more" aria-hidden="true"><span class="m">${T(`More`)}</span><span class="l">${T(`Less`)}</span></span></summary></details>${tail}`;
};
// ---------- a program's page: one section for each part of the year it covers ----------
// After school, weekends, day camps and summer each get a section of the same shape: the details, then a filled
// button that puts it on the parent's plan for that part of the year and plain ones that go to the provider's own
// sign-up and website. A strip under the menu bar jumps between the sections. A summer camp tied to a program
// (camps.json "program") is that program's Summer section, and the camp's old address leads here.
const campOf = p => summerCamps.find(c => c.program === p.id) || null;
const KIND_SECTION = { after: ['after-school', 'After school'], weekend: ['weekend', 'Weekends'], off: ['days-off', 'Day camps'], summer: ['summer', 'Summer'] };
const partsOf = p => [...(campOnly(p) ? [] : ['after']), ...(p.weekend ? ['weekend'] : []), ...(p.daysOff ? ['off'] : []), ...(campOf(p) ? ['summer'] : [])];
// The hero's line of what it runs: a pill for each section, in the order of the year.
const runsStrip = kinds => `<p class="runs"><span class="runs-h">${T(`Runs`)}</span> ${kinds.map(k => `<a class="pill kind kind-${k}" href="#${KIND_SECTION[k][0]}">${esc(KIND_SECTION[k][1])}</a>`).join(' ')}</p>`;
const kindSection = (k, inner) => `<section class="section kind-section kind-${k}" id="${KIND_SECTION[k][0]}" data-jump-to="${KIND_SECTION[k][1]}">
    <h2 class="kind-h"><span class="kind-dot" aria-hidden="true"></span>${esc(KIND_SECTION[k][1])}</h2>
    ${inner}
  </section>`;
// A program's day camps: every break still to come that it has posted a camp for, each date a link that opens
// that day in the days-off planner.
const offDatesHtml = (p, depth) => {
  const items = offDays.map(d => {
    const left = d.dates.filter(x => x >= TODAY), on = left.filter(x => p.daysOff.dates.includes(x));
    if (!on.length) return '';
    return `<li><b>${esc(dayLabel(d))}</b>${on.length < left.length ? ` <span class="hint">${on.length} of ${left.length} days</span>` : ''}<span class="brk-dates">${on.map(x => `<a href="${link(offPath, depth)}#d-${x}">${esc(dayDate(x))}</a>`).join('')}</span></li>`;
  }).filter(Boolean);
  if (!items.length) return '';
  const shown = items.slice(0, 4), rest = items.slice(4);
  return `<ul class="off-breaks">${shown.join('')}</ul>${rest.length ? `<details class="off-more"><summary>${rest.length === 1 ? T(`1 more break`) : T(`{n} more breaks`, { n: rest.length })}</summary><ul class="off-breaks">${rest.join('')}</ul></details>` : ''}`;
};
// A listing's spotlight: one block under the hero with the general facts as callouts, an icon each, so they read
// as one thing rather than a scatter of chips. `spotItem()` leaves out an empty fact; a live one (spots, the Claimed
// mark) is drawn hidden and shows once the page learns it.
const SPOT_ICON = {
  type: 'M3 11V4a1 1 0 0 1 1-1h7l10 10-8 8L3 11zm4-4a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z',
  where: 'M12 2a7 7 0 0 1 7 7c0 5-7 13-7 13S5 14 5 9a7 7 0 0 1 7-7zm0 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  schools: 'M3 20V9l9-5 9 5v11h-6v-5H9v5H3zm4-7h2V9H7v4zm8 0h2V9h-2v4z',
  grades: 'M12 3 1 8l11 5 9-4.1V17h2V8L12 3zm-7 9.5V17c0 1.7 3.1 3 7 3s7-1.3 7-3v-4.5l-7 3.2-7-3.2z',
  pickup: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm-1 3h2v5.6l3.5 2-1 1.7L11 13.5V7z',
  reviews: 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8L12 2.5z',
  spots: 'M4 6h16a1 1 0 0 1 1 1v3a2 2 0 0 0 0 4v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a2 2 0 0 0 0-4V7a1 1 0 0 1 1-1zm6 2v8h2V8h-2z',
  listing: 'M12 2l2.4 2.1 3.2-.3.9 3.1 2.8 1.6-1.3 2.9 1.3 2.9-2.8 1.6-.9 3.1-3.2-.3L12 22l-2.4-2.1-3.2.3-.9-3.1-2.8-1.6 1.3-2.9-1.3-2.9 2.8-1.6.9-3.1 3.2.3L12 2zm-1.2 13.2 6-6-1.4-1.4-4.6 4.6-2.2-2.2-1.4 1.4 3.6 3.6z',
  checked: 'M7 2h2v2h6V2h2v2h3a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3V2zm-2 7v10h14V9H5zm5.8 8.2-3.3-3.3 1.4-1.4 1.9 1.9 4.3-4.3 1.4 1.4-5.7 5.7z',
};
SPOT_ICON.snow = 'M11 2h2v3.6l2.5-1.5 1 1.7L13 8v3.3l2.9-1.7V5.9l1.7-1V8l3.1-1.8 1 1.7L18.6 9.7l2.6 1.5-1 1.7-3.6-2.1-2.9 1.7 2.9 1.7 3.6-2.1 1 1.7-2.6 1.5 3.1 1.8-1 1.7-3.1-1.8v3.1l-1.7-1v-3.7L13 12.7V16l3.5 2.1-1 1.7L13 18.4V22h-2v-3.6l-2.5 1.5-1-1.7L11 16v-3.3l-2.9 1.7v3.7l-1.7 1v-3.1l-3.1 1.8-1-1.7 3.1-1.8-2.6-1.5 1-1.7 3.6 2.1 2.9-1.7-2.9-1.7-3.6 2.1-1-1.7 2.6-1.5L2.3 7.9l1-1.7L6.4 8V4.9l1.7 1v3.7L11 11.3V8L7.5 5.9l1-1.7L11 5.6V2z';
const spotItem = (icon, label, value, cls = '') => value ? `<div class="spot-item${cls ? ' ' + cls : ''}"><span class="spot-ic" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="${SPOT_ICON[icon]}"/></svg></span><dt>${label}</dt><dd>${value}</dd></div>` : '';
// foot: a band across the bottom of the box, under the school labels (the program page's "Ask for pickup")
const spotlight = (title, items, foot = '') => `<section class="section" id="snapshot" data-jump-to="Spotlight">
    <div class="spot">
      <div class="spot-head"><h2>${title}</h2><p>${T(`The basics, at a glance.`)}</p></div>
      <dl class="spot-grid">
        ${items.filter(Boolean).join('\n        ')}
      </dl>${foot ? `
      <div class="spot-foot">${foot}</div>` : ''}
    </div>
  </section>`;
function programPage(p) {
  const D = 2;
  const served = servedBy(p);
  const r = p.register;
  const revs = reviewsFor(p.id), kidRevs = kidReviewsFor(p.id);
  const avg = revs.length ? average(revs) : 0;
  const address = programAddress(p);
  const regUrl = r.how === 'online' ? outUrl(r.url, { type: 'register', program: p }) : null;
  const siteBtn = `<a class="btn" data-track="website" href="${esc(outUrl(p.website, { type: 'website', program: p }))}" target="_blank" rel="noopener">${T(`Website`)}</a>`;
  const reviewUrl = `${link('review/', D)}?program=${p.id}${served.length === 1 ? '&school=' + served[0].id : ''}`;
  const clubsDetailed = !!p.clubs && p.clubs.some(c => c.days || c.time || c.what);   // a bare list of names stays a line of text
  const kinds = partsOf(p);
  const camp = campOnly(p), tied = campOf(p);
  const rows = [[p.clubs ? 'Clubs' : 'Classes', clubsDetailed ? '' : fold(esc((p.offers || []).join(', ')))], ['Hours', notPosted(p, 'hours') ? T(NOT_POSTED_LINE) : fold(esc(p.hours))], ['Days', notPosted(p, 'days') ? T(NOT_POSTED_LINE) : esc(daysLine(p))], ['Cost', notPosted(p, 'cost') ? T(NOT_POSTED_LINE) : fold(esc(p.cost))], ['Register', fold(registerText(p))], ['Next term', nextTermHtml(p, D, { folded: true, anchor: true })], ['Contact', r.how === 'school' ? '' : contactHtml(p)]]
    .filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  const schoolRows = served.map(s => {
    const l = p.schools[s.id];
    const how = l.relation === 'onsite' ? 'Runs at the school' : l.relation === 'pickup' ? 'Picks up at dismissal' : 'No pickup found';
    const when = l.relation === 'pickup' ? (s.dismissal ? esc(s.dismissal) : `<span class="hint">${T(`time not posted`)}</span>`) : l.relation === 'onsite' ? `<span class="hint">${T(`no travel`)}</span>` : `<span class="hint">${T(`you get there`)}</span>`;
    const notes = [l.address ? `${s.shortName} children go to ${l.address}.` : '', l.distance ? l.distance.charAt(0).toUpperCase() + l.distance.slice(1) + '.' : '', l.cost ? `Cost: ${l.cost}` : ''].filter(Boolean).map(esc).join(' ');
    const links = [
      l.registerUrl && r.how === 'online' ? `<a href="${esc(outUrl(l.registerUrl, { type: 'register', school: s, program: p }))}" target="_blank" rel="noopener" data-track="register">${esc(r.label || 'Register')}</a>` : '',
      `<a class="needs-js" href="${link('board/', D)}?add=${esc(p.id)}&amp;school=${esc(s.id)}">Add it to your week</a>`,
      `<a href="${link(s.id + '/', D)}">All ${forSchool(s).length} options for ${esc(s.shortName)}</a>`,
      l.sources?.length ? `<span>Source: ${sourceLinks(l.sources, p, s)}</span>` : '',
    ].filter(Boolean).join('');
    return `<li class="serve-row">
      <span class="serve-school"><a href="${link(s.id + '/', D)}">${esc(s.shortName)}</a></span>
      <span class="serve-how"><span class="served ${l.relation}">${how}</span></span>
      <span class="serve-when">${when}</span>
      ${notes || l.note ? `<span class="serve-note">${notes}${l.note ? ` <span class="flag-inline">${esc(l.note)}</span>` : ''}</span>` : ''}
      <span class="serve-links">${links}</span>
    </li>`;
  }).join('\n');
  const fix = correctionHref(`Correction: ${p.name}`);
  const clubsHtml = clubsDetailed ? `<section class="section">
    <h2>${T(`This year’s clubs`)}</h2>
    <p class="hint">${T(`From the school’s own list. Days, grades and openings change, so check with the club’s teacher before you count on one.`)}</p>
    <div class="clubs">
${p.clubs.map(c => `      <article class="club">
        <h3>${esc(c.name)}</h3>
        <p class="club-when">${[c.days ? `<b>${esc(clubDays(c))}</b>` : '', esc(c.time || ''), esc(clubGrades(c))].filter(Boolean).join(' <span aria-hidden="true">·</span> ')}</p>
        ${c.what ? `<p>${esc(c.what)}</p>` : ''}
        <dl>${[['Runs', c.when], ['Sign-up', c.status]].filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
        ${c.note ? `<p class="flag">${esc(c.note)}</p>` : ''}
      </article>`).join('\n')}
    </div>
  </section>` : '';
  const hoodHas = n => hoods.some(h => h.id === hoodSlug(n));
  // After school: the weekday details, "Add to your week", then register and website
  const afterSection = camp ? '' : kindSection('after', `${photoSlot('p:' + p.id)}
    <article class="prog solo">
      ${gradeStrip(p)}
      <dl>${rows}</dl>
      ${p.note ? `<p class="flag">${esc(p.note)}</p>` : ''}
      <div class="actions"><a class="btn primary needs-js" href="${link('board/', D)}?add=${esc(p.id)}">${T(`Add to your week`)}</a>${regUrl ? `<a class="btn" data-track="register" href="${esc(regUrl)}" target="_blank" rel="noopener">${esc(r.label || 'Register')}</a>` : ''}${siteBtn}</div>
    </article>
    <p class="hint">${T(`Prices, hours and pickup routes change during the year. Confirm with the provider before you enroll.`)}</p>`);
  // Weekends: what runs, on which day, the term and the cost; a button for each day it runs
  const w = p.weekend;
  const weekendSection = !w ? '' : kindSection('weekend', `<article class="prog solo">
      ${gradeStrip(w._grades !== undefined ? { ...p, _grades: w._grades, gradeNote: '' } : p)}
      <dl>${[['What runs', fold(esc(w.summary || ''))], ['Days', esc(w.days.map(d => WK_DAY[d] + (w.times && w.times[d] ? `, ${w.times[d]}` : '')).join('; '))], ['Term', fold(esc(w.term || ''))], ['Cost', fold(esc(w.cost || ''))], ['Where', esc(address)], ['Contact', r.how === 'school' ? '' : contactHtml(p)]].filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
      ${w.note ? `<p class="flag">${esc(w.note)}</p>` : ''}
      <div class="actions">${w.days.map(d => `<a class="btn primary needs-js" href="${link('board/', D)}?wk=${esc(p.id)}&amp;day=${d}">${T(`Add {day} to your week`, { day: WEEKEND_DAY[d] })}</a>`).join('')}<a class="btn" data-track="weekend" href="${esc(outUrl(w.url || p.website, { type: 'website', program: p }))}" target="_blank" rel="noopener">${T(`Class details and sign-up`)}</a>${w.url && w.url !== p.website ? siteBtn : ''}</div>
    </article>
    <p class="hint">${T(`Weekend terms start and fill on their own dates, so check with the provider before you count on a class.`)}</p>`);
  // Day camps: the days it has posted, break by break; each date opens that day in the days-off planner
  const o = p.daysOff;
  const offList = o ? offDatesHtml(p, D) : '';
  const firstOff = o ? o.dates.filter(x => x >= TODAY).sort()[0] : '';
  const offSection = !o ? '' : kindSection('off', `<article class="prog solo">
      <dl><dt>${T(`Camps`)}</dt><dd>${fold(esc(o.summary || ''))}</dd>${offList ? `<dt>${T(`Days posted`)}</dt><dd>${offList}</dd>` : `<dt>${T(`Days posted`)}</dt><dd>${T(`None yet for the days still to come. This page changes when it posts them.`)}</dd>`}<dt>${T(`Where`)}</dt><dd>${esc(address)}</dd></dl>
      <div class="actions"><a class="btn primary needs-js" href="${link(offPath, D)}${firstOff ? '#d-' + firstOff : ''}">${firstOff ? T(`Save it to your days off`) : T(`Plan the days off`)}</a><a class="btn" data-track="daysoff" href="${esc(outUrl(o.url || p.website, { type: 'website', program: p }))}" target="_blank" rel="noopener">${T(`Camp details and sign-up`)}</a></div>
    </article>
    <p class="hint">${T(`Day-camp dates come from the program’s own site and change as it posts them. Confirm before you count on a day.`)}</p>`);
  const summerSection = !tied ? '' : kindSection('summer', summerBlock(tied, D, true));
  const hero = `    <p class="where">${camp ? (p.daysOff ? `<a href="${link(dayCampsPath, D)}">${T(`Day-camp programs`)}</a>` : `<a href="${link(weekendPath, D)}">${T(`Weekend classes`)}</a>`) : `<a href="${link('programs/', D)}">${T(`After-school programs`)}</a>`}</p>
    <h1>${esc(fullName(p))}</h1>
    <p class="lede">${esc(p.what)}</p>
    ${runsStrip(kinds)}`;
  // The snapshot: the general facts, one labeled line each, so they can be read at a glance
  const typeLine = p.types.map(t => typeCount(TYPE[t]) && !schoolRun(p) ? `<a href="${link('types/' + t + '/', D)}">${esc(TYPE[t].label)}</a>` : esc(TYPE[t].label)).join(', ');
  const hoodLine = programHoods(p).length ? (programHoods(p).every(hoodHas) ? hoodLinks(programHoods(p), D) : esc(programHoods(p).join(', '))) : '';
  const snapshot = spotlight(T(`Program spotlight`), [
    spotItem('type', 'Type', typeLine),
    spotItem('where', 'Where', [esc(address), hoodLine ? `<span class="hint">${hoodLine}</span>` : ''].filter(Boolean).join(' ')),
    camp ? '' : spotItem('schools', 'Schools', servedLines(p)),
    spotItem('grades', 'Grades', esc(gradeText(p))),
    spotItem('pickup', 'Pick up by', esc(p.pickupBy || '')),
    spotItem('reviews', 'Reviews', revs.length ? `<b>${avg.toFixed(1)} out of 5</b> from ${revs.length} ${revs.length === 1 ? 'review' : 'reviews'}` : ''),
    spotItem('spots', 'Spots', spaceSlot('p:' + p.id, D), 'spot-live'),
    camp ? '' : spotItem('snow', 'When schools close', closureSlot(p, D), p.closurePolicy || p.earlyPolicy ? '' : 'spot-live'),
    spotItem('listing', 'Listing', claimedMark('p:' + p.id, D), 'spot-live'),
    spotItem('checked', 'Checked', longDate(checkedOn(p))),
  ], camp ? '' : askSlot(p, D));
  const body = `<div data-program-page="${esc(p.id)}" style="display:contents">
  ${pageNav(jumpNav())}
  ${snapshot}
  <section class="section follow-first" id="follow">
    ${ALERTS && GROUPS ? followBox(D, { key: 'p:' + p.id, name: fullName(p), place: 'program', fav: true, cls: 'wide', kinds, camp: tied ? 'c:' + tied.id : '', events: evFollowKeys('p:' + p.id, ...(tied ? ['c:' + tied.id] : [])), title: T(`Follow it, or save it for later`), lede: T(`One email when {program} posts a sign-up date, a deadline or a day-off camp.`, { program: fullName(p) }), hint: T(`An email the morning after it posts a date here, then reminders the day before and at about 8 on the morning sign-ups open.`) }) : alertsBox(D, { program: p, place: 'program', title: T(`Tell me when sign-ups open`), lede: T(`One email when {program} posts a sign-up date, a deadline or a day-off camp. Just this program. For every program at your school, sign up on your school’s page.`, { program: fullName(p) }) })}
  </section>
  ${eventsSection(['p:' + p.id, ...(tied ? ['c:' + tied.id] : [])], D)}
  ${afterSection}
  ${clubsHtml}
  ${weekendSection}
  ${offSection}
  ${summerSection}
  <section class="section">
    ${listingTools('p:' + p.id, fullName(p), D, 'program', p.notPosted)}
  </section>
  ${premiumSlot('p:' + p.id, fullName(p), D)}
  ${camp ? `<section class="section" id="schools" data-jump-to="Schools">
    <h2>${p.daysOff && p.weekend ? T(`Listed for its day camps and weekend classes`) : p.weekend ? T(`Listed for its weekend classes`) : T(`Listed for its day camps`)}</h2>
    <p>${p.scope === 'weekend' ? T(`We’ve only read up on its weekend classes so far, so it isn’t on any school’s page.`) : p.scope === 'dayoff' ? T(`We’ve only read up on its camps on days off so far, so it isn’t on any school’s page.`) : T(`We couldn’t find a weekday after-school program here, so it isn’t on any school’s page.`)} ${p.daysOff ? T(`It runs camps on days school is closed, and children from any school can go.`) + ' ' : ''}${p.weekend ? T(`It runs classes on weekends.`) : ''}</p>
    <p>${T(`Does it run something after school that we missed?`)} <a href="${link('suggest/', D)}">${T(`Tell us.`)}</a></p>
  </section>` : `<section class="section" id="schools" data-jump-to="Schools">
    <h2>${T(`Which schools it works for`)}</h2>
    <ul class="serve-list">
${schoolRows}
    </ul>
    <p>${T(`Does it serve a school that isn’t shown here?`)} <a href="${link('suggest/', D)}">${T(`Tell us.`)}</a></p>
  </section>`}
  <section class="section" id="reviews" data-jump-to="Reviews" data-rv-program="${esc(p.id)}">
    <h2>${kidRevs.length ? T(`What parents and kids say`) : T(`What parents say`)}</h2>
    ${revs.length ? `<p><span class="stars" aria-hidden="true">${stars(Math.floor(avg + 0.25))}</span> <b>${avg.toFixed(1)} out of 5</b> from ${revs.length} ${revs.length === 1 ? 'parent' : 'parents'}${kidRevs.length ? `, and ${kidRevs.length} ${kidRevs.length === 1 ? 'review' : 'reviews'} in a kid’s own words` : ''}</p>` : kidRevs.length ? `<p>${kidRevs.length} ${kidRevs.length === 1 ? 'review' : 'reviews'} in a kid’s own words, none from a parent yet.</p>` : ''}
    ${revs.length || kidRevs.length ? reviewsBlock(revs, kidRevs, p.id) : `<p>${T(`No reviews yet. If your child has been, a few sentences help the next family choose.`)}</p>`}
    <p class="rv-yours" hidden></p>
    <p class="actions"><a class="btn" href="${reviewUrl}" data-track="review">${revs.length ? T(`Write a review`) : T(`Write the first review`)}</a></p>
    <p class="hint">${T(`Reviews are first-hand notes from parents and caregivers. Each one is read before it’s posted.`)}</p>
  </section>
  <p class="src">${checkedLine(p)} Sources: ${sourceLinks(p.sources, p)}${tied ? ` Summer: ${sourceLinks(tied.sources, tied)}` : ''}${p.told ? ` ${T(`Some of this came from the program itself, on {date}.`, { date: longDate([...p.told].sort((a, b) => a.on.localeCompare(b.on)).pop().on) })}` : ''}${fix ? `<a href="${esc(fix)}">Suggest a correction</a>` : ''}</p>
</div>`;
  const url = `${cfg.siteUrl}/${programPath(p)}`;
  const thing = {
    '@type': address ? 'LocalBusiness' : 'Organization',
    '@id': url + '#program',
    name: fullName(p), description: p.what, url: p.website,
    ...(address ? { address: `${address}, Philadelphia, PA` } : {}),
    ...(p.phone ? { telephone: '+1-' + p.phone } : {}),
    areaServed: served.map(s => ({ '@type': 'School', name: s.name, address: s.address })),
    ...(revs.length ? {
      aggregateRating: { '@type': 'AggregateRating', ratingValue: Number(avg.toFixed(1)), reviewCount: revs.length, bestRating: 5, worstRating: 1 },
      review: revs.map(x => ({ '@type': 'Review', author: { '@type': 'Person', name: x.name }, datePublished: x.date, reviewBody: x.comment, reviewRating: { '@type': 'Rating', ratingValue: x.stars, bestRating: 5, worstRating: 1 } })),
    } : {}),
  };
  const crumbs = { '@type': 'BreadcrumbList', itemListElement: [[cfg.siteName, cfg.siteUrl + '/'], camp ? (p.daysOff ? ['Day-camp programs', `${cfg.siteUrl}/${dayCampsPath}`] : ['Weekend classes', `${cfg.siteUrl}/${weekendPath}`]) : ['Programs', cfg.siteUrl + '/programs/'], [fullName(p), url]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) };
  const KIND_WORD = { after: 'after school', weekend: 'weekend classes', off: 'day camps when school is closed', summer: 'summer camp' };
  return layout({
    title: programTitle(p),
    description: camp ? `${fullName(p)}: ${String(p.what || '').replace(/\.$/, '')}. ${(t => t.charAt(0).toUpperCase() + t.slice(1))(kinds.map(k => KIND_WORD[k]).join(', '))}: dates, hours, grades and how to register.` : `${fullName(p)}: ${String(p.what || '').replace(/\.$/, '')}. ${servedSummary(p)}. ${kinds.length > 1 ? 'Also ' + kinds.slice(1).map(k => KIND_WORD[k]).join(', ') + '. ' : ''}Grades, hours, cost, registration and parent reviews.`,
    pathName: programPath(p), depth: D, current: null, hero, body, ...(p.hidden ? { noindex: true } : {}),
    jsonLd: { '@context': 'https://schema.org', '@graph': [thing, crumbs] },
  });
}

// The after-school list: one section per kind of program (each listing under the first of its types), A to Z
// inside each, with a strip under the menu bar that jumps between the sections. The filters narrow the lot.
function programsPage() {
  const list = [...citywide].sort((a, b) => a.name.localeCompare(b.name));
  const { sections } = typeSections('after', list, 1, null, p => askRowSlot(p));
  const hero = `    <h1>${T(`After-school programs`)}</h1>
    <p class="lede">${T(`All {n} after-school programs on this site, across every school, sorted by what they are. Narrow them by type, grade or neighborhood, then open one for its hours, cost and how to register.`, { n: list.length })}</p>`;
  const body = `${filterBar({ list, depth: 1, show: { day: true }, near: true, focus: 'school', searchLabel: `Find a program`, placeholder: 'A name, or try drums, art, chess…' })}
${noMatch(1)}${PICKUP_ASKS ? `
<div hidden data-ask-host ${groupsAttrs(1)} data-accounts="${link('assets/groups.js', 1)}${GROUPS_V}"></div>` : ''}
${sections}
${planLine(T(`Found one? Put it on the week and see how the afternoons line up.`), [[link('board/', 1), T(`Build your week`)]])}
<section class="section">
  <p>${T(`A program is listed under the first of its types; its other types are on its row. Clubs a school runs for its own students aren’t in this list. They’re on that school’s page.`)}</p>
  <p>${T(`To see only what works with your child’s school,`)} <a href="${link('schools/', 1)}">${T(`start from your school.`)}</a> ${T(`Or see what’s close to home:`)} <a href="${link('neighborhoods/', 1)}">${T(`browse by neighborhood.`)}</a></p>
</section>`;
  return layout({
    title: 'All after-school programs in Philadelphia, by type',
    description: `All ${citywide.length} after-school programs listed on ${cfg.siteName}, sorted by what they are: aftercare, music, art, sports and more, with hours, cost, pickup and reviews.`,
    pathName: 'programs/', depth: 1, current: null, hero, body, showStreet: 'out',
    jsonLd: { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: list.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: fullName(p), url: `${cfg.siteUrl}/${programPath(p)}` })) },
  });
}

// ---------- program types: an index, and a page per type ----------
// A type page has every listing of that kind of thing, whatever part of the year it fills: after-school programs,
// weekend classes, day camps and summer camps, each in its own section, with a Kind filter over the lot.
const KINDS = ['after', 'weekend', 'off', 'summer'];
const KIND_NAME = { after: 'After school', weekend: 'Weekend classes', off: 'Day camps', summer: 'Summer camps' };
const KIND_LIST = () => ({ after: 'programs/', weekend: weekendPath, off: dayCampsPath, summer: campsPath });   // each kind's own list (the paths are set further down)
// Everything listed under a kind, sorted by name: the lists each kind's own page shows.
const ofKind = k => k === 'after' ? [...citywide].sort((a, b) => a.name.localeCompare(b.name)) : k === 'weekend' ? weekendPrograms : k === 'off' ? campPrograms : [...summerCamps].sort((a, b) => a.name.localeCompare(b.name));
const typeCount = t => new Set(KINDS.flatMap(k => ofKind(k).filter(p => p.types.includes(t.id)).map(p => p.id))).size;   // distinct listings, over every kind
const liveTypes = () => TYPES.filter(t => typeCount(t));
const typeChips = (depth, skip) => liveTypes().filter(t => t.id !== skip).map(t => `<a class="tchip" style="--tc:${t.color}" href="${link('types/' + t.id + '/', depth)}">${typeIcon(t)}<span>${esc(t.label)}</span></a>`).join('');
// The sections of a mixed list: one per kind that has anything, each with a heading, a count and its rows. The rows
// are the same ones the kind's own list uses, so a listing that fills two parts of the year is in two sections.
const kindSections = (byKind, depth, { h = 'h2', lead = {} } = {}) => KINDS.filter(k => byKind[k]?.length).map(k => `<section class="section kind-list kind-${k}" id="list-${k}" data-group data-jump-to="${KIND_NAME[k]}">
  <${h} class="kind-h"><span class="kind-dot" aria-hidden="true"></span>${esc(KIND_NAME[k])} <span class="n-wrap">(<span class="n">${byKind[k].length}</span>)</span></${h}>
  ${lead[k] ? `<p>${lead[k]}</p>` : ''}
  <div class="schools">
${byKind[k].map(x => listRow(k, x, depth)).join('\n')}
  </div>
</section>`).join('\n');
const shapedAll = byKind => KINDS.flatMap(k => (byKind[k] || []).map(x => shapeFor(k, x)));
// A list in sections by kind of program: each listing under the first of its types, A to Z inside, in the order
// of the TYPES list. The hero gets a pill per section ("Here: Aftercare (10) · Music (2) …") and the page a strip
// that jumps between them. `shape` is what the filter bar reads for a row, when it isn't the listing itself.
// tail: more to put after a row, outside its link (the All programs page's "Ask for pickup" slot)
const typeSections = (kind, list, depth, shape = null, tail = null) => {
  const byType = TYPES.map(t => [t, list.filter(x => x.types[0] === t.id)]).filter(([, l]) => l.length);
  return {
    pills: `<p class="runs"><span class="runs-h">${T(`Here`)}</span> ${byType.map(([t, l]) => `<a class="pill kind" style="--kc:${t.color}" href="#type-list-${t.id}">${esc(t.label)} (${l.length})</a>`).join(' ')}</p>`,
    sections: byType.map(([t, l]) => `<section class="section kind-list" id="type-list-${t.id}" data-group data-jump-to="${esc(t.label)}" style="--kc:${t.color}">
  <h2 class="kind-h"><span class="kind-dot" aria-hidden="true"></span>${esc(t.label)} <span class="n-wrap">(<span class="n">${l.length}</span>)</span></h2>
  <div class="schools">
${l.map(x => listRow(kind, x, depth, shape ? shape(x) : null) + (tail ? tail(x) : '')).join('\n')}
  </div>
</section>`).join('\n'),
  };
};
// The strip that stays under the menu bar on a long page: a page's view switch, its jump links, or both.
const pageNav = (...parts) => `<div class="pagenav">${parts.filter(Boolean).join('\n')}</div>`;
function typesPage() {
  const hero = `    <h1>${T(`Programs by what they do`)}</h1>
    <p class="lede">${T(`Pick the kind of thing you’re after. Each list has the after-school programs, weekend classes, day camps and summer camps in that group, and can be narrowed by kind, grade and neighborhood.`)}</p>`;
  const body = `<section class="section">
  <div class="chips-row big">${typeChips(1)}</div>
  <p>${T(`A program can sit in more than one group: a rec center is also aftercare, and a school’s clubs may include music and chess.`)}</p>
</section>`;
  return layout({ title: 'Programs, classes and camps by type', description: `Browse Philadelphia after-school programs, weekend classes, day camps and summer camps by type: ${listNames(liveTypes().map(t => t.label.toLowerCase()))}.`, pathName: 'types/', depth: 1, current: null, hero, body, showStreet: 'parked',
    jsonLd: { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: liveTypes().map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.label, url: `${cfg.siteUrl}/types/${t.id}/` })) } });
}
function typePage(t) {
  const D = 2;
  const byKind = Object.fromEntries(KINDS.map(k => [k, ofKind(k).filter(p => p.types.includes(t.id))]));
  const list = byKind.after;
  const n = typeCount(t), kindsHere = KINDS.filter(k => byKind[k].length);
  // One line per school that runs clubs of this kind for its own students.
  const schoolClubs = [...schools].sort((a, b) => a.shortName.localeCompare(b.shortName)).flatMap(s => forSchool(s).filter(p => p.clubs && p.schools[s.id].relation === 'onsite').map(p => ({ s, p, clubs: clubsOfType(p, t.id) })).filter(x => x.clubs.length));
  const hero = `    <p class="where"><a href="${link('types/', D)}">${T(`All types`)}</a></p>
    <h1>${esc(t.label)}</h1>
    <p class="lede">${T(`Everything on this site in this group, whatever part of the year it fills. Pick a kind, a grade or a neighborhood to narrow it down.`)}</p>`;
  const body = `${filterBar({ list: shapedAll(byKind), depth: D, show: { type: false, age: true } }).replace('data-filters', 'data-filters data-noun="listing" data-nouns="listings"')}
${noMatch(D)}
${kindSections(byKind, D)}
${schoolClubs.length ? `<section class="section school-clubs" data-school-clubs>
  <h2>${T(`{type} clubs at the school itself`, { type: t.label })}</h2>
  <p class="hint">${T(`Run by a school for its own students, so they aren’t in the lists above.`)}</p>
  <ul class="sc-list">
${schoolClubs.map(({ s, p, clubs }) => `    <li data-school="${esc(s.id)}"><b><a href="${link(s.id + '/', D)}">${esc(s.shortName)}</a>:</b> ${esc(clubs.map(clubBrief).join(', '))}. <a href="${link(programPath(p), D)}">${T(`All {school} clubs`, { school: s.shortName })}</a></li>`).join('\n')}
  </ul>
  <p class="sc-more needs-js-block" hidden><button type="button" class="clear">See clubs at other schools</button></p>
  <p class="hint">${T(`Don’t see your school?`)} <a href="${link('schools/', D)}">${T(`Find your school.`)}</a></p>
</section>` : `<section class="section">
  <p>${T(`Clubs a school runs for its own students aren’t in this list. They’re on that school’s page.`)} <a href="${link('schools/', D)}">${T(`Find your school.`)}</a></p>
</section>`}
<section class="section">
  <h2>${T(`Other kinds of program`)}</h2>
  <div class="chips-row">${typeChips(D, t.id)}</div>
</section>`;
  const url = `${cfg.siteUrl}/types/${t.id}/`;
  const said = kindsHere.map(k => ({ after: plural(byKind.after.length, 'after-school program', 'after-school programs'), weekend: plural(byKind.weekend.length, 'weekend class', 'weekend classes'), off: plural(byKind.off.length, 'day-camp program', 'day-camp programs'), summer: plural(byKind.summer.length, 'summer camp', 'summer camps') })[k]);
  return layout({
    title: firstFit(`${t.label} for kids in Philadelphia: after school, weekends, camps`, `${t.label} for kids in Philadelphia: after school, camps`, `${t.label} for kids in Philadelphia`),
    description: `${t.label} in Philadelphia: ${listNames(said)}. Who picks up from which school, grades, hours, cost and dates.`,
    pathName: `types/${t.id}/`, depth: D, current: null, hero, body,
    jsonLd: { '@context': 'https://schema.org', '@graph': [
      { '@type': 'ItemList', name: `${t.label} programs, classes and camps`, itemListElement: [...list.map(p => [fullName(p), programPath(p)]), ...byKind.weekend.filter(p => !list.includes(p)).map(p => [fullName(p), programPath(p)]), ...byKind.off.filter(p => !list.includes(p) && !byKind.weekend.includes(p)).map(p => [fullName(p), programPath(p)]), ...byKind.summer.filter(c => !c.program).map(c => [c.name, campPath(c)])].map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, url: `${cfg.siteUrl}/${path}` })) },
      { '@type': 'BreadcrumbList', itemListElement: [[cfg.siteName, cfg.siteUrl + '/'], ['Program types', cfg.siteUrl + '/types/'], [t.label, url]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) },
    ] },
  });
}

// ---------- by day of the week: the after-school programs and the weekend classes, Monday to Sunday ----------
const byDayPath = 'by-day/';
function byDayPage() {
  const D = 1;
  const byKind = { after: ofKind('after'), weekend: ofKind('weekend') };
  const onDay = d => d === 'sat' || d === 'sun' ? byKind.weekend.filter(p => p.weekend.days.includes(d)).length : byKind.after.filter(p => !p.days || p.days.includes(d)).length;
  const hero = `    <h1>${T(`What runs on which day`)}</h1>
    <p class="lede">${T(`Weekday after-school programs and Saturday and Sunday classes, together. Pick a day to see what runs then, and a grade to see what your child can join.`)}</p>
    <div class="facts">
      ${[...WEEK, 'sat', 'sun'].map(d => `<span><a href="?day=${d}">${DAY_NAME[d].slice(0, 3)}</a> <b>${onDay(d)}</b></span>`).join('\n      ')}
    </div>`;
  const body = `${pageNav(jumpNav())}
${filterBar({ list: shapedAll(byKind), depth: D, show: { day: true, age: true } }).replace('data-filters', 'data-filters data-noun="listing" data-nouns="listings"')}
${noMatch(D)}
${kindSections(byKind, D, { lead: { after: T(`A program that doesn’t publish its days shows under every weekday.`), weekend: T(`Weekend classes go by where they are. Any child can sign up, whichever school they go to.`) } })}
<section class="section">
  <p>${T(`Day camps run on dates, not weekdays, and summer camps by the week:`)} <a href="${link(dayCampsPath, D)}">${T(`day-camp programs`)}</a> · <a href="${link(campsPath, D)}">${T(`summer camps`)}</a>.</p>
</section>`;
  return layout({
    title: 'Programs by day of the week, Monday to Sunday',
    description: `After-school programs and weekend classes for kids in Philadelphia by day of the week: what runs on each weekday, Saturday and Sunday, with grades, cost and how to register.`,
    pathName: byDayPath, depth: D, current: null, hero, body,
    jsonLd: { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: [...byKind.after, ...byKind.weekend.filter(p => !byKind.after.includes(p))].map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: fullName(p), url: `${cfg.siteUrl}/${programPath(p)}` })) },
  });
}

// ---------- pages ----------
const forSchool = s => programs.filter(p => p.schools[s.id]);
// When a school's page was last checked: its own review, or the newest day one of its programs' links was confirmed
// (a monthly check confirms them all), whichever is later.
const schoolChecked = s => [s.lastReviewed, s.added, ...forSchool(s).map(p => p.schools[s.id].checked)].filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x || '')).sort().pop();
const tally = s => Object.fromEntries(Object.keys(REL).map(k => [k, forSchool(s).filter(p => p.schools[s.id].relation === k).length]));
const clock = s => s.dismissal ? s.dismissal.replace(/\s*[ap]m$/i, '') : '';   // a school that doesn't post its dismissal time has none here
const gradeSpan = s => { const g = expandGrades(s.grades); const nm = x => x === 'PK' ? 'Pre-K' : x === 'K' ? 'K' : x; return `${nm(g[0])} to ${nm(g[g.length - 1])}`; };

// ---------- the school finder: every district and charter school in the city ----------
// Schools with a page here are marked as covered. The rest lead to a page where a family can ask for theirs.
const streetKey = a => String(a).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const milesBetween = (a, b) => {
  const rad = x => x * Math.PI / 180, dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.sqrt(h));
};
const finderData = (() => {
  const byStreet = new Map(schools.map(s => [streetKey(s.address.split(',')[0]), s]));
  const placed = schools.map(s => ({ s, at: cityList.schools.find(x => streetKey(x.address) === streetKey(s.address.split(',')[0])) })).filter(x => x.at);
  const rows = cityList.schools.map(x => {
    const mine = byStreet.get(streetKey(x.address));
    const near = mine || !placed.length ? null : placed.map(c => [c.s.id, milesBetween(x, c.at)]).sort((a, b) => a[1] - b[1])[0];
    // [id, name, address, grades, kind, covered school id, programs listed, nearest covered school id, miles to it]
    return [x.id, mine ? mine.name : x.name, `${x.address}, ${x.zip}`, mine ? mine.grades : x.grades, x.kind, mine ? mine.id : '', mine ? forSchool(mine).length : 0, near ? near[0] : '', near ? Math.round(near[1] * 10) / 10 : 0];
  });
  for (const s of schools) if (!rows.some(r => r[5] === s.id)) rows.push([s.id, s.name, s.address.split(',').slice(0, 1).join(''), s.grades, '', s.id, forSchool(s).length, '', 0]);   // a covered school the city list doesn't have
  // programs are [id, name, type, which schools]: the home page search finds these too
  const progRows = [...programs].sort((a, b) => fullName(a).localeCompare(fullName(b))).map(p => [p.id, fullName(p), TYPE[p.types[0]].label, servedSummary(p)]);
  return { schools: rows, covered: Object.fromEntries(schools.map(s => [s.id, s.shortName])), programs: progRows };
})();
const finderBox = (depth, label, withPrograms = false, { hint = true, mine = true } = {}) => `<div class="find" data-finder${withPrograms ? ' data-programs' : ''}${mine ? '' : ' data-no-mine'}${PREVIEW ? '' : ' data-school-pages'} data-root="${link('', depth) === './' ? '' : link('', depth).replace(/index\.html$/, '')}" data-index="${PREVIEW ? 'index.html' : ''}"${PREVIEW ? '' : ` data-src="${link('data/school-finder.json', depth)}"`}>
      <label for="find-school">${T(label || `Find your school`)}</label>
      <input id="find-school" type="search" role="combobox" aria-expanded="false" aria-controls="finder-list" aria-autocomplete="list" placeholder="${withPrograms ? 'Start typing a school or program name' : 'Start typing a school name'}" autocomplete="off">
      <ul id="finder-list" class="finder-list" role="listbox" aria-label="${withPrograms ? 'Schools and programs' : 'Schools'}" hidden></ul>
      ${hint ? `<p class="hint">${T(`Every district and charter school in the city is in here. If yours isn’t covered yet, you can ask for it.`)} <noscript><a href="${link('schools/', depth)}">See the schools covered so far.</a></noscript></p>` : `<noscript><p class="hint"><a href="${link('schools/', depth)}">See the schools covered so far.</a></p></noscript>`}
      ${PREVIEW ? `<script type="application/json" id="finder-data">${JSON.stringify(finderData).replace(/</g, '\\u003c')}</script>` : ''}
    </div>`;

function schoolsPage() {
  const rows = [...schools].sort((a, b) => a.shortName.localeCompare(b.shortName)).map(s => schoolRow(s, 1)).join('\n');
  const hero = `    <h1>${T(`Find your school`)}</h1>
    <p class="lede">${T(`Pick your child’s school to see every program that runs in the building, picks up at dismissal or is close enough to walk to.`)}</p>
    ${finderBox(1)}`;
  const body = `<section class="section" id="covered">
  <h2>${T(`Covered so far`)}</h2>
  <div class="schools">
${rows}
  </div>
  <p>${T(`Schools are added one at a time, because every pickup list has to be checked. The ones parents ask for most go first.`)}</p>
</section>${SCHOOL_PAGES && uncovered.length ? `
<section class="section" id="not-yet">
  <h2>${T(`Not covered yet`)}</h2>
  <p>${T(`Each of these has a page showing what’s close to it, where you can ask for it and be told when it’s added.`)}</p>
  <ul class="plain cols">${uncovered.map(x => `<li><a href="${link(uncoveredPath(x), 1)}">${esc(x.name)}</a></li>`).join('')}</ul>
</section>` : ''}`;
  return layout({ title: 'Schools', description: `Find after-school programs by school in Philadelphia. ${listNames(schools.map(s => s.shortName))} are covered so far; ask for yours.`, pathName: 'schools/', depth: 1, current: 'schools/', hero, body, showStreet: 'parked',
    jsonLd: { '@context': 'https://schema.org', '@type': 'ItemList', name: 'Schools', itemListElement: [...schools].sort((a, b) => a.shortName.localeCompare(b.shortName)).map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.name, url: `${cfg.siteUrl}/${x.id}/` })) } });
}

// ---------- a page for each school that isn't covered yet ----------
// Every district and charter school gets an address of its own (/schools/<id>/): what we list close to it, measured in a
// straight line, and the way to ask for it and to be told when it is added. Nothing on it claims a program picks up
// from the school, because nobody has checked. A page with fewer than three things nearby is kept out of search
// engines, so they aren't handed a row of near-empty pages. The preview copy keeps the single shared page instead.
const SCHOOL_PAGES = !PREVIEW;
// A covered school's row in the city list: its "not covered yet" page is no longer made, so that address is sent on.
const movedSchools = finderData.schools.filter(r => r[5] && r[0] !== r[5]).map(r => [r[0], r[5]]);
const uncovered = cityList.schools.filter(x => { const r = finderData.schools.find(y => y[0] === x.id); return r && !r[5]; }).sort((a, b) => a.name.localeCompare(b.name));
const uncoveredPath = x => `schools/${x.id}/`;
const nearTo = (at, list, placesFn, max) => list.map(p => [p, placesFn(p).length ? Math.min(...placesFn(p).map(b => milesApart(at, b))) : Infinity]).filter(x => x[1] <= max).sort((a, b) => a[1] - b[1]);
const milesPill = m => `<span class="pill mi-pill">${m < 0.1 ? 'Under 0.1 mi' : (Math.round(m * 10) / 10).toFixed(1) + ' mi'}</span>`;
const nearbyFor = x => {
  const at = [x.lat, x.lng];
  return {
    after: nearTo(at, programs.filter(p => (Object.keys(p.schools || {}).length || p.notPosted) && !schoolRun(p)), p => placesOf(p), 1),
    weekend: nearTo(at, weekendPrograms, p => placesOf(p), 2).slice(0, 8),
    camps: nearTo(at, summerCamps, c => coordsOf(c.address), 2).slice(0, 8),
  };
};
// "Ask for this school", for a school with no page yet. Asking uses a free account (one ask per family, and the
// school's page is announced to them by email), so the panel carries the accounts attributes and the sign-in is drawn
// in place by src/groups.js when someone signed out presses the button. x is the school, or null on the shared page,
// where the script fills the name in.
function askPanel(D, x) {
  const name = x ? esc(x.name) : '';
  return `<div class="panel" id="req-panel" ${groupsAttrs(D)} data-accounts="${link('assets/groups.js', D)}${GROUPS_V}"${PREVIEW ? ' data-preview="1"' : ''} data-clarity-mask="true"${x ? '' : ' hidden'}>
    <h2 id="req-heading">${x ? T(`Want {school} added?`, { school: x.name }) : T(`Want this school added?`)}</h2>
    <p>${T(`Each school takes real checking, so the ones families ask for most go first. Asking uses a free account: each family counts once, and you get one email when the school has its page.`)}</p>
    <div class="actions needs-js-block"><button type="button" class="btn primary big" id="req-btn">${x ? `Ask for ${name}` : 'Ask for this school'}</button></div>
    <div class="follow-signin" id="req-signin" hidden></div>
    <p class="hint" id="req-status" aria-live="polite"></p>
    <p class="hint">${T(`No password: we email you a 6-digit code. Making an account adds you to our email list, for occasional news about the site; every email has an unsubscribe link.`)} <a href="${link('privacy/', D)}#email">${T(`How we handle your email.`)}</a></p>
    <noscript><p class="hint">${T(`Asking needs JavaScript.`)}</p></noscript>
    <p>${T(`Know which programs pick up from this school?`)} <a href="${link('suggest/', D)}?kind=school${x ? `&amp;newschool=${encodeURIComponent(x.name)}` : ''}">${T(`Tell us, and it gets covered faster.`)}</a></p>
  </div>`;
}
function uncoveredSchoolPage(x) {
  const D = 2, row = finderData.schools.find(y => y[0] === x.id), near = nearbyFor(x);
  const total = near.after.length + near.weekend.length + near.camps.length;
  const closest = row[7] && finderData.covered[row[7]] ? { id: row[7], name: finderData.covered[row[7]], miles: row[8] } : null;
  const kind = x.kind ? `${x.kind} school` : 'School';
  const hero = `    <p class="where"><a href="${link('schools/', D)}">${T(`All schools`)}</a></p>
    <h1>${T(`After school near {school}`, { school: x.name })}</h1>
    <p class="lede">${esc(`${x.address}, Philadelphia, PA ${x.zip}`)}${x.grades ? ` · grades ${esc(x.grades)}` : ''} · ${esc(kind)}. ${T(`We haven’t checked which programs pick up from this school yet. Here is what’s close, and how to ask for it to be covered.`)}</p>
    <div class="facts">
      <span><b>${near.after.length}</b> after-school ${near.after.length === 1 ? 'program' : 'programs'} within a mile</span>
      ${near.weekend.length + near.camps.length ? `<span><b>${near.weekend.length + near.camps.length}</b> weekend classes and camps within two</span>` : ''}
      ${closest ? `<span>Closest covered school: <a href="${link(closest.id + '/', D)}">${esc(closest.name)}</a>, ${closest.miles} ${closest.miles === 1 ? 'mile' : 'miles'}</span>` : ''}
    </div>`;
  const body = `<div data-request-page data-slug="${esc(x.id)}" data-root="${link('', D).replace(/index\.html$/, '')}" data-index="" data-src="${link('data/school-finder.json', D)}" style="display:contents">
  <section class="section">
  ${askPanel(D, x)}
  </section>
  <section class="section">
    <h2>${T(`After-school programs within a mile`)}</h2>
    ${near.after.length ? `<p>${T(`These are close to {school}, in a straight line. We don’t know yet whether any of them pick up from it, so ask the program.`, { school: x.name })}</p>
    <div class="schools">
${near.after.map(([p, m]) => `<a class="prow" href="${link(programPath(p), D)}"><h3>${esc(p.name)}</h3><span class="what">${esc(p.what)}</span><span class="tally">${typeTags(p)}</span><span class="tally">${milesPill(m)}<span class="hint">${esc(servedSummary(p))} · grades ${esc(gradeText(p))}</span></span></a>`).join('\n')}
    </div>` : `<p class="ask">${T(`Nothing we list is within a mile of {school} yet.`, { school: x.name })} <a href="${link('suggest/', D)}">${T(`Tell us about a program near it.`)}</a></p>`}
  </section>
  ${near.weekend.length ? `<section class="section">
    <h2>${T(`Weekend classes within two miles`)}</h2>
    <p>${T(`Saturday and Sunday classes take children from any school.`)}</p>
    <div class="schools">
${near.weekend.map(([p, m]) => `<a class="prow" href="${link(weekendPath, D)}#${esc(p.id)}"><h3>${esc(p.name)}</h3><span class="what">${esc(p.weekend.summary)}</span><span class="tally">${milesPill(m)}${p.weekend.days.map(d => `<span class="pill nearby">${WEEKEND_DAY[d]}</span>`).join('')}${programHoods(p).map(n => `<span class="pill hood">${esc(n)}</span>`).join('')}</span></a>`).join('\n')}
    </div>
    <p><a class="btn" href="${link(weekendPath, D)}">${T(`All weekend classes`)}</a></p>
  </section>` : ''}
  ${near.camps.length ? `<section class="section">
    <h2>${T(`Summer camps within two miles`)}</h2>
    <div class="schools">
${near.camps.map(([c, m]) => `<a class="prow" href="${campLink(c, D)}"><h3>${esc(c.name)}</h3><span class="what">${esc(c.what)}</span><span class="tally">${milesPill(m)}<span class="hint">${[campAges(c), campPrice(c)].filter(Boolean).map(esc).join(' · ')}</span></span></a>`).join('\n')}
    </div>
    <p><a class="btn" href="${link(campsPath, D)}">${T(`All summer camps`)}</a></p>
  </section>` : ''}
  <section class="section">
    <h2>${T(`In the meantime`)}</h2>
    <p>${closest && closest.miles <= 2 ? T(`The closest school with a page is {name}, about {miles} away. Programs that serve it may reach {school} too, but ask each one.`, { name: closest.name, miles: closest.miles === 1 ? '1 mile' : closest.miles + ' miles', school: x.name }) : T(`No school with a page is close by yet. You can still browse by neighborhood or look through every program.`)}</p>
    <div class="actions">${closest && closest.miles <= 2 ? `<a class="btn" href="${link(closest.id + '/', D)}">See ${esc(closest.name)}</a>` : ''}<a class="btn" href="${link('neighborhoods/', D)}">${T(`Browse by neighborhood`)}</a><a class="btn" href="${link('all-programs/', D)}">${T(`All programs`)}</a></div>
  </section>
  <section class="section" id="req-search">
    <h2>${T(`Look up another school`)}</h2>
    ${finderBox(D, `School name`)}
  </section>
</div>`;
  const url = `${cfg.siteUrl}/${uncoveredPath(x)}`;
  return layout({
    title: `After-school programs near ${x.name}`,
    description: `What’s near ${x.name} in Philadelphia: ${plural(near.after.length, 'after-school program', 'after-school programs')} within a mile, plus weekend classes and summer camps close by. Ask for the school to be covered.`,
    pathName: uncoveredPath(x), depth: D, current: null, hero, body, noindex: total < 3,
    jsonLd: { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [[cfg.siteName, cfg.siteUrl + '/'], ['Schools', cfg.siteUrl + '/schools/'], [x.name, url]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) },
  });
}
const uncoveredIndexed = () => uncovered.filter(x => { const n = nearbyFor(x); return n.after.length + n.weekend.length + n.camps.length >= 3; });

// The page for a school that isn't covered yet. One page serves them all: the script fills in the school from ?s=.
function schoolRequestPage() {
  const D = 2;
  const hero = `    <p class="where"><a href="${link('schools/', D)}">${T(`All schools`)}</a></p>
    <h1 id="req-title">${T(`This school isn’t covered yet`)}</h1>
    <p class="lede" id="req-meta">${T(`Search for your school to see whether it has a page.`)}</p>`;
  const body = `<div class="prose" data-request-page data-root="${link('', D).replace(/index\.html$/, '')}" data-index="${PREVIEW ? 'index.html' : ''}"${PREVIEW ? '' : ` data-src="${link('data/school-finder.json', D)}"`}>
  ${askPanel(D, null)}
  <div class="panel" id="req-near" hidden>
    <h2>${T(`In the meantime`)}</h2>
    <p id="req-near-text"></p>
    <div class="actions"><a class="btn" id="req-near-link" href="${link('schools/', D)}">See that school</a><a class="btn" href="${link('neighborhoods/', D)}">${T(`Browse by neighborhood`)}</a><a class="btn" href="${link('all-programs/', D)}">${T(`All programs`)}</a></div>
  </div>
  <p id="req-tell-wrap" hidden>${T(`Know which programs pick up from this school?`)} <a id="req-tell" href="${link('suggest/', D)}">${T(`Tell us, and it gets covered faster.`)}</a></p>
  <div id="req-search">
    <h2>${T(`Look up a school`)}</h2>
    ${finderBox(D, `School name`)}
  </div>
  <noscript><p class="ask">${T(`This page needs JavaScript. You can also ask for a school with the suggestion form.`)}</p></noscript>
</div>`;
  return layout({ title: 'Ask for a school', description: 'Ask for your school to be added.', pathName: 'schools/request/', depth: D, current: null, hero, body, noindex: true });
}

// The old "ask for this school" address. Asking now goes through the accounts service (school_ask), so each family
// counts once; a page cached from before gets a plain answer here.
function schoolRequestPhp() {
  return `<?php
// Generated by build.mjs; edit it there. Asking for a school moved to groups/api.php?action=school_ask.
header('Cache-Control: no-store');
http_response_code(410);
header('Content-Type: application/json; charset=utf-8');
echo json_encode(array('ok' => false, 'message' => 'Asking for a school now uses a free account. Reload the school’s page and press the button again.'));
`;
}

// "This week at {school}" on the school's page: this week and next, the things that happen every week, a pointer to
// the Sunday email (turned on in the account), and a way to send in a date that's missing.
function schoolWeekSection(s) {
  const sd = schoolDatesFile.schools?.[s.id] || {};
  const weeks = [schoolWeek(s, thisMonday()), schoolWeek(s, isoAdd(thisMonday(), 7))];
  const tag = l => l.by === 'parent' ? ` <span class="wk-by">${T(`from a parent`)}</span>` : l.by === 'school' ? ` <span class="wk-by">${T(`school calendar`)}</span>` : '';
  // a day's locked sign-up lines ("datesNeedAccount"): the lock after them, signed out (they keep .when-in)
  const weekLock = su => su.length ? datesLock(su.map(l => l.rd), 1, `d:s:${s.id}`, 'dates-week') : '';
  const show = (w, title) => {
    const days = [...new Set(w.lines.map(l => l.d))];
    return `<div class="wk-card">
      <h3>${title} <span class="hint">${esc(weekLabel(w.monday).replace(/^Week of /, ''))}</span></h3>
      ${days.length ? `<dl>${days.map(d => `<dt>${esc(dayDate(d))}</dt><dd>${w.lines.filter(l => l.d === d).map(l => `<span class="wk-${l.kind}${l.kind === 'signup' ? gatedCls(l.rd) : ''}${l.early !== undefined ? ' wk-early' : ''}"${l.ev ? ' ' + evData(l.ev, 1) : ''}>${l.href ? `<a href="${link(l.href, 1)}">${esc(l.what)}</a>` : esc(l.what)}${l.note ? ` <span class="hint">${esc(l.note)}</span>` : ''}${l.ev ? ' ' + evGone(l.ev) : ''}${tag(l)}</span>`).join('')}${weekLock(w.lines.filter(l => l.d === d && l.kind === 'signup'))}</dd>`).join('')}</dl>` : `<p class="hint">${T(`Nothing out of the ordinary that we know of.`)}</p>`}
    </div>`;
  };
  return `<section class="section this-week" id="this-week">
    <h2>${T(`This week at {school}`, { school: s.shortName })}</h2>
    <p>${T(`Days off and sign-ups at the programs that serve it, a week at a time. A school’s own dates show here only when a parent sends one in, so go by what the school sends home.`)}${s.calendar ? ' ' + T(`{school} keeps its own calendar, so the days off here are from it, not the District’s.`, { school: s.shortName }) : ''}</p>
    <div class="wk-cards">
      ${show(weeks[0], weekday(TODAY) === 6 || weekday(TODAY) === 0 ? T(`This coming week`) : T(`This week`))}
      ${show(weeks[1], T(`The week after`))}
    </div>
${weeks.some(w => w.lines.some(l => l.kind === 'event')) ? `    <p class="wk-events">${T(`Weekend events here are within {miles} of the school, posted by the programs that run them.`, { miles: nearMilesWords() })} <a href="${link(bulletinPath, 1)}">${T(`See every event coming up`)}</a></p>
` : ''}    ${GROUPS && ALERTS ? `<p class="wk-mail"><b>${T(`Want this on Sunday mornings?`)}</b> ${T(`It’s an email you turn on in your account, and it only comes in weeks with something out of the ordinary.`)} <a href="${link('account/', 1)}#emails">${T(`Turn it on`)}</a></p>` : ''}
    ${cfg.contactEmail ? `<details class="wk-add">
      <summary>${T(`Know a date that’s missing?`)}</summary>
      <form class="wk-form" method="post" action="${link('suggest/send.php', 1)}" data-clarity-mask="true">
        <input type="hidden" name="kind" value="A date at a school">
        <input type="hidden" name="school" value="${esc(s.shortName)}">
        <div class="field"><label for="wk-what-${esc(s.id)}">${T(`What is it?`)}</label><input id="wk-what-${esc(s.id)}" name="program" type="text" maxlength="80" required placeholder="Picture day" autocomplete="off"></div>
        <div class="field"><label for="wk-when-${esc(s.id)}">${T(`When?`)}</label><input id="wk-when-${esc(s.id)}" name="when" type="text" maxlength="120" required placeholder="Oct 14, or every Wednesday" autocomplete="off"></div>
        <div class="field wide"><label for="wk-details-${esc(s.id)}">${T(`Anything else? (optional)`)}</label><input id="wk-details-${esc(s.id)}" name="details" type="text" maxlength="300" placeholder="Which grades, what to bring" autocomplete="off"></div>
        <div class="field"><label for="wk-name-${esc(s.id)}">${T(`Your name`)}</label><input id="wk-name-${esc(s.id)}" name="name" type="text" maxlength="100" autocomplete="name" required></div>
        <div class="field"><label for="wk-email-${esc(s.id)}">${T(`Your email`)}</label><input id="wk-email-${esc(s.id)}" name="email" type="email" maxlength="150" autocomplete="email" required><span class="hint">${T(`Only used to ask you a question about it. Please leave out children’s names.`)}</span></div>
        <div class="hp" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden"><label>Leave this blank <input name="company" type="text" tabindex="-1" autocomplete="off"></label></div>
        <div class="wide"><button class="btn" type="submit">${T(`Send it`)}</button> <span class="hint">${T(`We read each one before it goes on the page.`)}</span></div>
      </form>
    </details>` : ''}
  </section>`;
}

function schoolPage(s) {
  const list = forSchool(s);
  const t = tally(s);
  const groups = Object.entries(REL).filter(([k]) => t[k]).map(([k, v]) => `<section class="group" data-group>
  <h2>${T(v.title, { s: s.shortName })} (<span class="n">${t[k]}</span>)</h2>
  <p>${T(v.blurb)}</p>
  <div class="list">
${list.filter(p => p.schools[s.id].relation === k).map(p => card(p, s)).join('\n')}
  </div>
</section>`).join('\n');
  const hero = `${closureStrip(s)}    <p class="where">After-school programs and aftercare for ${esc(s.name)}, ${esc(s.address.split(',')[0])}</p>
    <h1>${s.dismissal ? T(`It’s {time} at {school}. What now?`, { time: clock(s), school: s.shortName }) : T(`School’s out at {school}. What now?`, { school: s.shortName })}</h1>
    <p class="lede">${T(`Every after-school program we could find that runs at the school, picks children up from it, or sits within a short walk. Pick a grade to see what your child can join.`)}</p>
    <div class="mine needs-js-block" data-mine>
      <span class="mine-ic" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M6 2h12a1 1 0 0 1 1 1v19l-7-4-7 4V3a1 1 0 0 1 1-1z"/></svg></span>
      <div class="mine-say">
        <p class="mine-h" data-mine-h data-on="${esc(T(`{school} is your school`, { school: s.shortName }).replace(/<[^>]+>/g, ''))}">${T(`Make this your school`)}</p>
        <p class="hint">${T(`One tap. The home page, every list and your week then start here.`)}</p>
      </div>
      <button type="button" class="savebtn" data-my-school="${esc(s.id)}" data-name="${esc(s.shortName)}" aria-pressed="false">Save as my school</button>
      <p class="hint mine-note" data-my-school-note aria-live="polite"></p>
    </div>
    <div class="facts">
      ${!s.dismissal || s.dismissalNote ? `<span>Dismissal <b>${esc(s.dismissal || 'not posted by the school')}</b>${s.dismissalNote ? ` (${esc(s.dismissalNote)})` : ''}</span>` : ''}
      <span>School office <b><a href="${telHref(s.phone)}">${esc(s.phone)}</a></b></span>
      ${s.calendar ? `<span>Calendar <b><a href="${esc(s.calendar.source.url)}" rel="noopener">${esc(s.calendar.source.label)}</a></b></span>` : ''}
      ${schoolHoods(s).length ? `<span>Neighborhood <b>${hoodLinks(schoolHoods(s), 1)}</b></span>` : ''}
      <span>Checked <b>${longDate(schoolChecked(s))}</b></span>
    </div>`;
  const wk0 = schoolWeek(s, thisMonday());
  const body = `<div data-school-page="${esc(s.id)}" style="display:contents">
  ${nextOff(1, list, schoolOff(s))}
  <p class="nextoff wk-jump"><a href="#this-week">${T(`This week at {school}`, { school: s.shortName })}</a>${wk0.lines.length ? ` <span class="hint">${esc(wk0.lines.length === 1 ? '1 thing on' : wk0.lines.length + ' things on')}</span>` : ''}</p>
  ${filterBar({ list, depth: 1, school: s, show: { hood: false }, near: true })}
  <div class="legend">
    <span><i class="cell on">3</i> grade served</span>
    <span><i class="cell">7</i> not served</span>
    <span><i class="cell unk">?</i> grades not published, so the program shows under every grade</span>
    <span>${T(`The number under each grade counts programs at the school or with pickup.`)}</span>
  </div>
  ${noMatch(1)}
  <div class="groups">
${groups}
  </div>
  <p class="ask roll-ask needs-js-block"><span>${T(`Can’t decide? Let a theme pick for you.`)}</span> <a class="btn" href="${link('board/', 1)}?roll=${esc(s.id)}">${T(`Roll a themed week for {school}`, { school: s.shortName })}</a></p>
  <p class="ask">${T(`Know a program that serves {school} and isn’t here?`, { school: s.shortName })} <a href="${link('suggest/', 1)}">${T(`Add it to the list.`)}</a></p>
  ${schoolWeekSection(s)}
  ${datesBox(1, { key: 's:' + s.id, name: s.shortName, place: 'school', cls: 'wide', title: T(`Get {school} dates by email`, { school: s.shortName }), lede: T(`Sign-up openings and deadlines for these programs, and a heads-up before each day off.`), hint: T(`Sign-up dates reach you the morning after they’re posted here, then again the day before and at about 8 that morning. Days off come in a {day} round-up.`, { day: SEND_DAY_NAME }), old: { school: s, place: 'school', title: T(`Get {school} dates by email`, { school: s.shortName }), lede: T(`Sign-up openings and deadlines for these programs, and a heads-up before each day off.`) } })}
  ${s.checkedNoPickup?.length ? `<section class="notes">
    <h2>${T(`Checked, and not listing {school} pickup`, { school: s.shortName })}</h2>
    <ul>${s.checkedNoPickup.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
  </section>` : ''}
  ${s.alsoListed?.items?.length ? `<section class="notes">
    <h2>${esc(s.alsoListed.title)}</h2>
    <p>${esc(s.alsoListed.intro)}</p>
    <ul>${s.alsoListed.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
  </section>` : ''}
  <section class="notes">
    <h2>${T(`Before you enroll`)}</h2>
    <ul>
      <li>${T(`Pickup lists change every year, and most providers need a minimum number of children from a school. Ask each one to confirm {school} pickup for the days you need.`, { school: s.shortName })}</li>
      <li>${T(`Ask what happens on early-dismissal days and district days off.`)}</li>
      <li>${T(`City rec centers post each year’s after-school listing late, so call before counting on a price or a spot. Their listings live in the`)} <a href="https://www.phila.gov/parks-rec-finder/#/locations" target="_blank" rel="noopener">${T(`Parks & Rec finder`)}</a>.</li>
      <li>${T(`Free, city-funded programs are in the city’s`)} <a href="https://www.phila.gov/ost/program-locator/#/" target="_blank" rel="noopener">${T(`After School and Summer Program Locator`)}</a>.</li>
      ${(s.notes || []).map(x => `<li>${esc(x)}</li>`).join('\n      ')}
    </ul>
  </section>
</div>`;
  return layout({
    title: `${s.shortName} after-school programs and aftercare`,
    shareImage: { page: true, alt: `${cfg.siteName}: after-school programs for ${s.name}` },
    description: `Aftercare and after-school programs for ${s.name}, Philadelphia: ${list.length} options at the school, with pickup, or nearby. Hours, cost and how to register.`,
    jsonLd: { '@context': 'https://schema.org', '@graph': [
      { '@type': 'ItemList', name: `After-school programs for ${s.name}`, itemListElement: list.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: fullName(p), url: `${cfg.siteUrl}/${programPath(p)}` })) },
      { '@type': 'BreadcrumbList', itemListElement: [[cfg.siteName, cfg.siteUrl + '/'], [s.name, `${cfg.siteUrl}/${s.id}/`]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) },
    ] },
    pathName: s.id + '/', depth: 1, current: null, hero, body,
  });
}

// The home page's search: four tabs above one box, one for each part of a family's year. After-School is the school
// or program finder; the other three ask where you live (a ZIP code or a neighborhood) and open that list with the
// closest first (Days Off also asks which day off, or all of them), or find a camp or class of their kind by its name
// and open its page (heroNames, below). Without scripts the tabs are links to the four
// lists and only the finder shows. The tab last used on this device is the one that opens (pas-hero-tab), set by the
// little script under the tabs before the page is drawn, so it doesn't flicker. site.js (heroSearch) does the rest.
const HERO_ICONS = {
  after: 'M7 2v2H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2zM5 9.5h14V19H5zm2 2.5v2h2v-2zm4 0v2h2v-2zm4 0v2h2v-2z',
  off: 'M12 3 1.5 20h21zm0 7 2.6 8H9.4z',
  summer: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM11 1h2v4h-2zm0 18h2v4h-2zM1 11h4v2H1zm18 0h4v2h-4zM4.2 5.6l1.4-1.4 2.8 2.8L7 8.4zm11.4 11.4 1.4-1.4 2.8 2.8-1.4 1.4zM4.2 18.4 7 15.6l1.4 1.4-2.8 2.8zM15.6 7l2.8-2.8 1.4 1.4L17 8.4z',
  weekend: 'M12 2 9.5 8.5 2.5 9.3l5.2 4.8L6.2 21 12 17.4l5.8 3.6-1.5-6.9 5.2-4.8-7-.8z',
};
// A box for where someone lives: a ZIP code, or a neighborhood picked from what they type (NEAR_HOODS). The home
// page's search and the question at the top of each closest-first list both use it; site.js (placePicker) wires it.
const placeData = () => ` data-zips="${esc(JSON.stringify(ZIPS))}" data-hoods="${esc(JSON.stringify(NEAR_HOODS))}"`;
const placeInput = (id, cls = '', { placeholder = `ZIP code or neighborhood`, listLabel = 'Neighborhoods' } = {}) => `<span class="place-in"><input class="place-q${cls ? ' ' + cls : ''}" id="${id}" type="text" role="combobox" aria-expanded="false" aria-controls="${id}-list" aria-autocomplete="list" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="go" placeholder="${esc(copyNow(placeholder))}"><ul class="place-list" id="${id}-list" role="listbox" aria-label="${esc(listLabel)}" hidden></ul></span>`;
// The names the Days Off, Summer Camps and Weekends tabs find, beside a ZIP code or a neighborhood: each tab's own kind
// of listing, as [key, name, what it is, where it leads]. The key is "p:<program>" or "c:<camp>"; where it leads is
// from the site's root, with the part of the page after the #. They go in data/school-finder.json as "kinds" (added
// just before the pages are written, once everything here is defined), which the home page already fetches for the
// After-School tab's school-or-program finder.
function heroNames() {
  const area = hoods => hoods.length > 2 ? `${hoods.slice(0, 2).join(', ')} and more` : hoods.join(' and ');
  const what = (...bits) => bits.filter(Boolean).join(' · ');
  const byName = (a, b) => a[1].localeCompare(b[1]);
  const off = programs.filter(p => p.daysOff).map(p => ['p:' + p.id, fullName(p), what(TYPE[p.types[0]].label, area(programHoods(p))), programPath(p) + '#days-off']);
  const summer = summerCamps.map(c => {
    const p = c.program && programs.find(x => x.id === c.program);
    return ['c:' + c.id, c.name, what(campAges(c), campPrice(c), c.town || area(c.neighborhoods || [])), p ? programPath(p) + '#summer' : campPath(c)];
  });
  const weekend = programs.filter(p => p.weekend).map(p => ['p:' + p.id, fullName(p), what(TYPE[p.types[0]].label, listNames(p.weekend.days.map(d => WK_DAY[d])), area(programHoods(p))), programPath(p) + '#weekend']);
  return { off: off.sort(byName), summer: summer.sort(byName), weekend: weekend.sort(byName) };
}
// "Nov 26 to 27 · Thanksgiving break", "Tue, Nov 3 · Election Day": a day off as the Days Off tab's list names it, the
// date first so a narrow screen cuts the end of the name rather than the date
const offOption = d => `${d.end && d.end !== d.date ? (d.end.slice(0, 7) === d.date.slice(0, 7) ? `${shortDate(d.date)} to ${+d.end.slice(8, 10)}` : `${shortDate(d.date)} to ${shortDate(d.end)}`) : dayDate(d.date)} · ${dayLabel(d)}`;
function heroSearch() {
  const tabs = [
    { id: 'after', href: link('programs/', 0), name: T(`After-School`) },
    daysOff && offDays.length ? { id: 'off', href: link(dayCampsPath, 0), name: T(`Days Off`), label: T(`Find camps near you, or by name`), ph: `ZIP code, neighborhood or camp name`, noun: 'day-off camp', go: T(`Find camps`), all: T(`Or browse every day-off camp`) } : null,
    summerCamps.length ? { id: 'summer', href: link(campsPath, 0), name: T(`Summer Camps`), label: T(`Find summer camps near you, or by name`), ph: `ZIP code, neighborhood or camp name`, noun: 'summer camp', go: T(`Find camps`), all: T(`Or browse every summer camp`) } : null,
    weekendPrograms.length ? { id: 'weekend', href: link(weekendPath, 0), name: T(`Weekends`), label: T(`Find weekend classes near you, or by name`), ph: `ZIP code, neighborhood or class name`, noun: 'weekend class', go: T(`Find classes`), all: T(`Or browse every weekend class`) } : null,
  ].filter(Boolean);
  const tab = (x, i) => `<a class="hs-tab" id="hs-t-${x.id}" href="${x.href}" data-tab="${x.id}" aria-controls="hs-p-${x.id}"${i ? '' : ' aria-current="true"'}><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="${HERO_ICONS[x.id]}"/></svg><span>${x.name}</span></a>`;
  const daySelect = () => `<div class="hs-field hs-day"><label for="hs-day">${T(`Which day off?`)}</label><select id="hs-day" class="hs-day-pick"><option value="${esc(link(dayCampsPath, 0))}" data-all>${esc(copyNow(`All days off (plan the whole year)`))}</option>${offDays.map((d, i) => `<option value="${esc(link(dayPath(d), 0))}" data-until="${d.until}"${i ? '' : ' selected'}>${esc(offOption(d))}</option>`).join('')}</select></div>`;
  const panel = x => x.id === 'after'
    ? `<div class="hs-panel" id="hs-p-after" data-panel="after" role="tabpanel" aria-labelledby="hs-t-after">
      ${finderBox(0, `Find your school or a program`, true, { hint: false, mine: false })}
    </div>`
    : `<form class="hs-panel hs-place" id="hs-p-${x.id}" data-panel="${x.id}" data-noun="${esc(x.noun)}" role="tabpanel" aria-labelledby="hs-t-${x.id}" action="${x.href}" novalidate hidden>
      <div class="hs-fields">${x.id === 'off' ? daySelect() : ''}<div class="hs-field hs-where"><label for="hs-q-${x.id}">${x.label}</label>${placeInput('hs-q-' + x.id, '', { placeholder: x.ph, listLabel: 'Neighborhoods and names' })}</div><button type="submit" class="btn primary hs-go">${x.go}</button></div>
      <p class="hint hs-say" aria-live="polite"></p>
      <p class="hs-all"><a href="${x.href}">${x.all}</a></p>
    </form>`;
  return `<div class="hsearch" id="hs" data-hero-search${tabs.length > 1 ? placeData() : ''}>
      <div class="hs-tabs" aria-label="${esc(copyNow(`What are you looking for?`))}">${tabs.map(tab).join('')}</div>
      ${tabs.map(panel).join('\n      ')}
    </div>
    <script>(function(){try{var t=localStorage.getItem('pas-hero-tab'),h=document.getElementById('hs'),p=t&&h.querySelector('[data-panel="'+t+'"]'),a=function(s){return [].slice.call(h.querySelectorAll(s))};if(!p)return;a('[data-panel]').forEach(function(x){x.hidden=x!==p});a('.hs-tab').forEach(function(x){if(x.getAttribute('data-tab')===t)x.setAttribute('aria-current','true');else x.removeAttribute('aria-current')})}catch(e){}})()</script>`;
}

function homePage() {
  const LEDE = `Find the after-school programs that work with your child’s school: what runs in the building, who picks up at dismissal, and what’s close enough to walk to.`;
  const hero = `    <h1>${T(`School’s out. Now what?`)}</h1>
    <p class="lede">${T(LEDE)}</p>
    ${heroSearch()}`;
  const ICON = {
    school: 'M12 2 2 8v2h20V8zM4.5 11.5v6h3v-6zm6 0v6h3v-6zm6 0v6h3v-6zM2 19v3h20v-3z',
    week: 'M7 2v2H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2zM5 9.5h14V19H5zm2 2.5v2h2v-2zm4 0v2h2v-2zm4 0v2h2v-2z',
    person: 'M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zm0 2c-4.4 0-8 2.2-8 5v2h16v-2c0-2.8-3.6-5-8-5z',
    claim: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-1.4 14.2-4-4 1.6-1.6 2.4 2.4 5.2-5.2 1.6 1.6z',
    plus: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm5 11h-4v4h-2v-4H7v-2h4V7h2v4h4z',
    tent: 'M12 3 1.5 20h21zm0 7 2.6 8H9.4z',
    tick: 'M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm1 2v14h14V5zm5.6 10.6-3.3-3.3 1.4-1.4 1.9 1.9 4.7-4.7 1.4 1.4z',
    clock: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 5v5.4l3.7 2.2-1 1.7L11 13.5V7z',
  };
  // Who each box is for: a grown-up with a child, and someone holding a clipboard.
  const WHO = {
    parent: '<circle cx="18" cy="13" r="7"/><path d="M5 42v-8a13 13 0 0 1 26 0v8z"/><g class="cut"><circle cx="35" cy="25" r="5.5"/><path d="M25.5 42v-3.500a9.500 9.500 0 0 1 19 0V42z"/></g>',
    manager: '<circle cx="17" cy="13" r="7"/><path d="M4 42v-8a13 13 0 0 1 26 0v8z"/><g class="cut"><rect x="26" y="20" width="18" height="22" rx="3"/><rect x="31.500" y="17" width="7" height="5.500" rx="1.500"/></g><path class="mark" d="m30.500 31.500 3.200 3.200 6-7"/>',
  };
  const who = k => `<span class="start-who" aria-hidden="true"><svg viewBox="0 0 48 48" focusable="false">${WHO[k]}</svg></span>`;
  const go = (href, label, hint, icon) => `<a class="start-go" href="${href}"><span class="start-ic" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="${ICON[icon]}"/></svg></span><span><b>${label}</b>${hint ? `<small>${hint}</small>` : ''}</span></a>`;
  // Parents' list: with "datesNeedAccount" on, Sign-up dates is only for someone signed in.
  const body = `${nextOffBar(0)}
<section class="section" id="start">
  <div class="starts">
    <div class="start">
      <div class="start-head">${who('parent')}<div><p class="kicker">${T(`Start here`)}</p> <h2>${T(`Parents`)}</h2></div></div>
      <div class="start-list">
        ${go(link(schedulesPath, 0), T(`Build a schedule`), T(`The school week, days off and the summer`), 'week')}
        ${SIGNUP_DATES ? (DATES_GATE ? '<span class="when-in" style="display:contents">' : '') + go(link(datesPath, 0), T(`Sign-up dates`), T(`When camps and classes open registration, and when prices go up`), 'clock') + (DATES_GATE ? '</span>' : '') : ''}
        ${GROUPS ? `<span class="when-out" style="display:contents">${go(link('register/', 0), T(`Create a free account`), T(`Keep every plan, and get the whole year in one calendar`), 'person')}</span>` : ''}
        ${GROUPS && daysOff ? `<span class="when-in" style="display:contents">${go(link('to-do/', 0), T(`To-do list`), T(`The camps you’ve planned and haven’t signed up for yet`), 'tick')}</span>` : ''}
      </div>
    </div>
    <div class="start managers">
      <div class="start-head">${who('manager')}<div><p class="kicker">${T(`Start here`)}</p> <h2>${T(`Program managers`)}</h2></div></div>
      <p>${T(`Run an after-school program, a weekend class or a camp? Make sure parents see it right.`)}</p>
      <div class="start-list">
        ${GROUPS ? go(link('managers/', 0), T(`Claim your listing`), T(`Keep its dates, costs and hours current yourself`), 'claim') : ''}
        ${go(link('suggest/', 0), T(`Add a program or camp`), T(`Not listed yet? Send its name and website`), 'plus')}
      </div>
    </div>
  </div>
</section>
<section class="section" id="browse">
  <h2>${T(`What’s your kid into?`)}</h2>
  <p>${T(`Music, art, sports, plain old aftercare.`)}</p>
  <div class="chips-row">${typeChips(0)}</div>
</section>
${ALERTS ? `<section class="section when-out" id="remind">
  <div class="remind">
    <div class="remind-say"><h2>${T(`Get reminders`)}</h2><p>${T(`A heads-up before days off and when sign-ups open.`)}</p></div>
    <a class="btn primary" href="${link(alertsPath, 0)}">${T(`Turn them on`)}</a>
  </div>
</section>` : ''}
<section class="section" id="story">
  <div class="story">
    <h2>${T(`Built by two Philly parents, kept up by the community`)}</h2>
    <p>${T(`We made this because we needed it: planning after school was chaos, and the answers were scattered across a dozen websites. It’s independent and community-driven, and every correction, missing program and new school someone sends makes it better for the next family.`)}</p>
    <div class="story-go"><a class="btn primary" href="${link('about/', 0)}">${T(`Read the story`)}</a><a class="btn" href="${link('suggest/', 0)}">${T(`Help us make it better`)}</a></div>
  </div>
</section>
`;
  return layout({
    title: cfg.siteName, pathName: '', depth: 0, current: null, hero, body, fragment: PREVIEW, showStreet: 'go', roomy: true,
    shareText: copyNow(LEDE),   // what a texted or posted link says under the picture: the lede, as it reads today
    description: 'Philadelphia after-school programs and aftercare, school by school, plus summer camps, day camps on days off and weekend classes: hours, cost and pickup.',
    jsonLd: { '@context': 'https://schema.org', '@graph': [
      // The name Google shows above the result: the same name as the title, og:site_name and the Organization, plus the
      // run-together spelling people type (the domain and the Instagram handle) as the alternate.
      { '@type': 'WebSite', '@id': cfg.siteUrl + '/#website', name: cfg.siteName, alternateName: cfg.siteName.replace(/\s+/g, ''), url: cfg.siteUrl + '/', description: cfg.tagline, publisher: { '@id': cfg.siteUrl + '/#org' } },
      { '@type': 'Organization', '@id': cfg.siteUrl + '/#org', name: cfg.siteName, url: cfg.siteUrl + '/', logo: cfg.siteUrl + '/icon-512.png', ...(isUrl(cfg.instagram) ? { sameAs: [cfg.instagram] } : {}), ...(cfg.contactEmail ? { email: cfg.contactEmail } : {}), ...(cfg.builtBy ? { founder: { '@type': 'Person', name: cfg.builtBy.name, url: cfg.builtBy.url } } : {}) },
      { '@type': 'ItemList', name: 'Schools', itemListElement: [...schools].sort((a, b) => a.shortName.localeCompare(b.shortName)).map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.name, url: `${cfg.siteUrl}/${x.id}/` })) },
    ] },
  });
}

function neighborhoodsPage() {
  const cards = hoods.map(h => `<a class="prow" href="${link(hoodPath(h), 1)}">
  <h3>${esc(h.name)}</h3>
  <span class="what">${[h.schools.length ? plural(h.schools.length, 'school', 'schools') : '', plural(h.programs.length, 'program', 'programs')].filter(Boolean).join(', ')}</span>
  ${h.schools.length ? `<span class="tally">${h.schools.map(s => `<span class="pill nearby">${esc(s.shortName)}</span>`).join('')}</span>` : ''}
</a>`).join('\n');
  const hero = `    <h1>${T(`By neighborhood`)}</h1>
    <p class="lede">${T(`Start from where you live. Each neighborhood lists the schools there, the after-school programs, weekend classes, day camps and summer camps based there, and the programs that come to pick up.`)}</p>`;
  const body = `<section class="section">
  <div class="hoods">
${cards}
  </div>
  <p>${T(`A program is listed where its building is. Many pick up from schools in other neighborhoods, so your school’s page is still the fullest list.`)} <a href="${link('schools/', 1)}">${T(`Find your school.`)}</a></p>
  <p>${T(`Don’t see your neighborhood?`)} <a href="${link('suggest/', 1)}">${T(`Tell us which school or program to add.`)}</a></p>
</section>
${weekendPrograms.length ? `<section class="section" id="weekends">
  <h2>${T(`Weekend classes, by part of the city`)}</h2>
  <p>${T(`Saturday and Sunday classes aren’t tied to a school, so they’re listed by where they are.`)}</p>
  <p class="chips-row">${weekendByArea().map(([a, l]) => `<a class="btn" href="${link(weekendPath, 1)}?hood=${hoodSlug(a)}">${esc(a)} (${l.length})</a>`).join('')}<a class="btn quiet" href="${link(weekendPath, 1)}">${T(`All weekend classes`)}</a></p>
</section>` : ''}`;
  return layout({
    title: 'Programs, classes and camps by neighborhood',
    description: `After-school programs, weekend classes, camps and schools in ${listNames(hoods.map(h => h.name))}, Philadelphia: what’s based in each neighborhood and who picks up.`,
    pathName: 'neighborhoods/', depth: 1, current: null, hero, body, showStreet: 'parked',
    jsonLd: { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: hoods.map((h, i) => ({ '@type': 'ListItem', position: i + 1, name: h.name, url: `${cfg.siteUrl}/${hoodPath(h)}` })) },
  });
}

function neighborhoodPage(h) {
  const D = 2;
  const here = new Set(h.programs.map(p => p.id));
  const based = [...h.programs].filter(p => !campOnly(p)).sort((a, b) => a.name.localeCompare(b.name));
  // Programs with a building somewhere else that collect children from a school in this neighborhood.
  const comes = citywide.filter(p => !here.has(p.id) && h.schools.some(s => p.schools[s.id]?.relation === 'pickup')).sort((a, b) => a.name.localeCompare(b.name));
  const others = hoods.filter(x => x.id !== h.id);
  // Weekend classes, day camps and summer camps go by where they are, not by school: the ones in this neighborhood,
  // then (for weekend classes) the rest of this part of the city.
  const wkHere = weekendPrograms.filter(p => programHoods(p).includes(h.name));
  const wkArea = (CAMP_AREAS.find(a => a[1].includes(h.name)) || [null])[0];
  const wkNear = wkArea ? weekendPrograms.filter(p => !wkHere.includes(p) && weekendAreas(p).includes(wkArea)) : [];
  const offHere = campPrograms.filter(p => programHoods(p).includes(h.name));
  const sumHere = [...summerCamps].filter(c => (c.neighborhoods || []).includes(h.name)).sort((a, b) => a.name.localeCompare(b.name));
  const byKind = { after: [...based, ...comes], weekend: [...wkHere, ...wkNear], off: offHere, summer: sumHere };
  const kindsHere = KINDS.filter(k => byKind[k].length);
  const total = based.length + comes.length + wkHere.length + wkNear.length + offHere.length + sumHere.length;
  const hero = `    <p class="where"><a href="${link('neighborhoods/', D)}">${T(`All neighborhoods`)}</a></p>
    <h1>${T(`{name}: after school, weekends and camps`, { name: h.name })}</h1>
    <p class="lede">${T(`The schools in {name}, and everything listed here or coming to pick up: after-school programs, weekend classes, day camps and summer camps.`, { name: h.name })}</p>
    <div class="facts">
      ${h.schools.length ? `<span><b>${h.schools.length}</b> ${h.schools.length === 1 ? 'school' : 'schools'}</span>` : ''}
      <span><b>${based.length}</b> ${based.length === 1 ? 'program' : 'programs'} based here</span>
      ${comes.length ? `<span><b>${comes.length}</b> more that pick up</span>` : ''}
    </div>`;
  const body = `${pageNav(jumpNav())}
<section class="section" id="schools-here" data-jump-to="Schools">
  <h2>${T(`Schools in {name}`, { name: h.name })}</h2>
  ${h.schools.length ? `<div class="schools">
${h.schools.map(s => schoolRow(s, D)).join('\n')}
  </div>` : `<p class="ask">${T(`No school in {name} is on the site yet.`, { name: h.name })} <a href="${link('schools/request/', D)}">${T(`Ask for yours.`)}</a></p>`}
</section>
${hoodEvents(h, D)}${total > 3 ? filterBar({ list: shapedAll(byKind), depth: D, show: { hood: false, q: false, age: true } }).replace('data-filters', 'data-filters data-noun="listing" data-nouns="listings"') : ''}
${noMatch(D)}
${kindSections({ after: based, weekend: wkHere, off: offHere, summer: sumHere }, D, { lead: {
    after: T(`Based in {name}. Each one shows the schools it serves; open it for hours, cost and how to register.`, { name: h.name }),
    weekend: T(`Saturday and Sunday classes go by where they are. Any child can sign up, whichever school they go to.`),
    off: T(`Camps on the days district schools are closed, based in {name}. Children from any school can go.`, { name: h.name }),
    summer: T(`Summer day camps with a site in {name}.`, { name: h.name }),
  } })}
${comes.length ? `<section class="section kind-list kind-after" id="list-comes" data-group data-jump-to="Pick up here">
  <h2 class="kind-h"><span class="kind-dot" aria-hidden="true"></span>${T(`Based elsewhere, but they pick up here`)} <span class="n-wrap">(<span class="n">${comes.length}</span>)</span></h2>
  <p>${T(`These programs are in another neighborhood and collect children from a school in {name}.`, { name: h.name })}</p>
  <div class="schools">
${comes.map(p => listRow('after', p, D)).join('\n')}
  </div>
</section>` : ''}
${wkNear.length ? `<section class="section kind-list kind-weekend" id="list-wknear" data-group data-jump-to="Weekends close by">
  <h2 class="kind-h"><span class="kind-dot" aria-hidden="true"></span>${T(`Weekend classes close by, in {area}`, { area: wkArea })} <span class="n-wrap">(<span class="n">${wkNear.length}</span>)</span></h2>
  <div class="schools">
${wkNear.map(p => listRow('weekend', p, D)).join('\n')}
  </div>
  <p><a class="btn" href="${link(weekendPath, D)}?hood=${hoodSlug(wkArea)}">${T(`All weekend classes in {area}`, { area: wkArea })}</a></p>
</section>` : ''}
<section class="section">
  <h2>${T(`Other neighborhoods`)}</h2>
  <p class="chips-row">${others.map(x => `<a class="btn" href="${link(hoodPath(x), D)}">${esc(x.name)}</a>`).join('')}</p>
</section>`;
  const url = `${cfg.siteUrl}/${hoodPath(h)}`;
  return layout({
    title: firstFit(`${h.name}, Philadelphia: after-school programs, weekend classes and camps`, `${h.name}, Philadelphia: after-school programs and camps`, `${h.name}: after-school programs and camps`),
    description: `${plural(based.length, 'after-school program', 'after-school programs')} based in ${h.name}, Philadelphia${comes.length ? `, plus ${comes.length} more that pick up from ${listNames(h.schools.map(s => s.shortName))}` : ''}${wkHere.length ? `, ${plural(wkHere.length, 'weekend class', 'weekend classes')}` : ''}${sumHere.length ? `, ${plural(sumHere.length, 'summer camp', 'summer camps')}` : ''}. Hours, cost, pickup and reviews.`,
    pathName: hoodPath(h), depth: D, current: null, hero, body,
    jsonLd: { '@context': 'https://schema.org', '@graph': [
      { '@type': 'ItemList', name: `Programs in ${h.name}`, itemListElement: [...[...based, ...comes].map(p => [fullName(p), programPath(p)]), ...wkHere.filter(p => !based.includes(p) && !comes.includes(p)).map(p => [fullName(p), programPath(p)]), ...sumHere.filter(c => !c.program).map(c => [c.name, campPath(c)])].map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, url: `${cfg.siteUrl}/${path}` })) },
      { '@type': 'BreadcrumbList', itemListElement: [[cfg.siteName, cfg.siteUrl + '/'], ['Neighborhoods', cfg.siteUrl + '/neighborhoods/'], [h.name, url]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) },
    ] },
  });
}

// ---------- terms of use ----------
// A draft until "termsLive": true is set in site.config.json. Until then it is built into the preview copy only, with a
// banner saying so, and nothing on the live site links to it.
const TERMS = cfg.termsLive === true || PREVIEW;
function termsPage() {
  const mail = cfg.contactEmail ? `<a href="mailto:${esc(cfg.contactEmail)}">${esc(cfg.contactEmail)}</a>` : '';
  const who = cfg.termsOperator ? esc(cfg.termsOperator) : esc(cfg.siteName);
  const hero = `    <h1>${T(`Terms of use`)}</h1>
    <p class="lede">${T(`The rules for using this site, in plain English. Using the site means you agree to them.`)}</p>`;
  const body = `<div class="prose">
  ${cfg.termsLive === true ? '' : `<p class="flag"><b>Draft for review.</b> This page is only in the preview. It is not on the live site, and it has not been checked by a lawyer.</p>`}
  <h2>${T(`What this site is`)}</h2>
  <ul>
    <li>${T(`{site} is a free directory. It gathers what after-school programs, weekend classes and camps in Philadelphia say about themselves on their own websites, and arranges it by school and neighborhood.`, { site: cfg.siteName })}</li>${cfg.termsOperator ? `
    <li>${T(`{site} is run by {who}, a Pennsylvania limited liability company. “We” and “us” in these terms mean {who}.`, { site: cfg.siteName, who })}</li>` : ''}
    <li>${T(`We don’t run any of the programs listed, and we aren’t a child care provider, a school, a booking service or an agent for any program.`)}</li>
    <li>${T(`A listing is not a recommendation. We don’t inspect programs, check licences or insurance, run background checks on staff, or verify that a program is safe or right for your child.`)}</li>
    <li>${T(`Hours, prices, dates, pickup routes and openings change, and what’s here can be out of date or wrong. Confirm everything with the program before you enroll, pay or rely on a pickup.`)}</li>
    <li>${T(`Choosing a program, and arranging how your child gets there and home, is your decision and your responsibility.`)}</li>
  </ul>
  <h2>${T(`Who can use it`)}</h2>
  <ul>
    <li>${T(`The site is for adults: parents, guardians, caregivers and the people who run programs. Accounts are for people 18 and over. Children should not make an account or send us anything.`)}</li>
    <li>${T(`If you make an account, use your own email address and your real name, and keep access to that email to yourself. You are responsible for what’s done from your account.`)}</li>
  </ul>
  <h2>${T(`Children’s information`)}</h2>
  <ul>
    <li>${T(`Looking things up works without telling us anything about a child. A plan you make while signed in is kept in your profile, and you can share a week: you decide what first name to use, and you can use a nickname or an initial.`)}</li>
    <li>${T(`Only add a child you are the parent or guardian of, or have that person’s permission to add.`)}</li>${KIDS ? `
    <li>${T(`Kids’ Playground is for your child to use with you, on a device you are signed in on. Only a parent or guardian may open it for a child. By doing so you agree to what the privacy page says we keep for it, and you are responsible for your child’s use of it.`)}</li>` : ''}
    <li>${T(`What we store, and how to delete it, is on the privacy page.`)} <a href="${link('privacy/', 1)}">${T(`Read the privacy page.`)}</a></li>
  </ul>
  ${GROUPS ? `<h2>${T(`Sharing a week, and groups`)}</h2>
  <ul>
    <li>${T(`When you share a week or start a group, you choose who sees it. We send the invitation to the email address you give and check that the person signs in with that address. We don’t know who they are beyond that, and we don’t screen anyone.`)}</li>
    <li>${T(`Only invite people you know and would tell where your child is anyway. Anyone you invite can print or screenshot what they see.`)}</li>
    <li>${T(`What happens between you and other people you meet or connect with through the site is between you and them. That includes carpools, shared pickups, playdates, babysitting and money. We are not a party to those arrangements and are not responsible for them.`)}</li>
    <li>${T(`You can stop sharing, leave a group or delete your account at any time.`)}</li>
  </ul>` : ''}
  <h2>${T(`Reviews, suggestions and corrections`)}</h2>
  <ul>
    <li>${T(`A review should be your own first-hand experience, honest, and about the program rather than a named person. Don’t include children’s names or anyone’s private details.`)}</li>
    <li>${T(`We read reviews before they are posted, and we may shorten one, decline it or take it down. A review is the opinion of the person who wrote it, not ours.`)}</li>
    <li>${T(`By sending a review, suggestion or correction you let us publish it on the site and use it to improve the listings. You keep the rights to what you wrote.`)}</li>
  </ul>
  ${GROUPS ? `<h2>${T(`If you run a program`)}</h2>
  <ul>
    <li>${T(`Listings are free. We build them from your public website, and you can ask us to correct or remove one at any time.`)}</li>
    <li>${T(`Claim a listing only if you work for that program and are allowed to speak for it. What you send us about it must be accurate and yours to share.`)}</li>
    <li>${T(`Changes you propose are read before they go on the site. We may edit them to fit the page, decline them, or remove a claim.`)}</li>
    <li>${T(`A listing doesn’t make us your partner, agent or advertiser, and we don’t promise it will bring enrollments.`)}</li>
  </ul>` : ''}
  ${PM_LISTED ? `<h2 id="premium">${T(`Premium listings`)}</h2>
  <ul>
    <li>${T(`Premium is an optional paid addition to a listing you have claimed. What it includes and what it costs are on the premium page, and the price you pay is the one shown there on the day you sign up.`)} <a href="${link('premium/', 1)}">${T(`See the premium page.`)}</a></li>
    <li>${T(`You pay by card on Stripe’s page. Premium renews by itself, each month or each year depending on the plan you picked, and your card is charged the same price each time until you cancel.`)}</li>
    <li>${T(`A founding price stays yours for as long as your premium runs without a break. If it ends and you sign up again later, you pay the price shown then.`)}</li>
    <li>${T(`You can cancel at any time by emailing us from the address on your account. Premium then stays on until the end of the month or year you have paid for, and it doesn’t renew. If a renewal is charged after you wrote to cancel, we refund it.`)}</li>
    <li>${T(`Apart from that, we don’t refund a month or a year that has already started. If something went wrong with a payment, write to us and we’ll put it right.`)}</li>
    <li>${T(`When premium ends, what it added comes off the listing: the photos, logo, your section, the offer line, the social links, the question button and the pin. Your free listing and your claim stay as they were.`)}</li>
    <li>${T(`Everything you add is read before it shows, and we may decline or remove any of it. Add only what is accurate and yours to use. For a photo with children in it, you need permission from their families.`)}</li>
    <li>${T(`Premium doesn’t change where a listing appears, and we don’t promise it will bring enrollments, questions or visits.`)}</li>
    <li>${T(`If we change the price of a plan you are on, we will email you at least 30 days before the renewal it would apply to, so you can cancel first. If we end your premium because we stop offering it, we refund the part you paid for and didn’t get. If we end it because these terms were broken, we don’t.`)}</li>
  </ul>` : ''}
  ${cfg.supportUrl ? `<h2 id="support">${T(`Chipping in`)}</h2>
  <ul>
    <li>${T(`A contribution on the “Help the site keep going” page is voluntary. It buys nothing on the site, and it is not a charitable donation, so it isn’t tax-deductible.`)}</li>
    <li>${T(`A monthly contribution is charged each month until you stop it. To change or stop it, email us and we will end it before the next charge.`)}</li>
    <li>${T(`Contributions aren’t refunded as a rule. If you gave by mistake, or gave more than you meant to, write to us and we’ll sort it out.`)}</li>
  </ul>` : ''}
  <h2>${T(`What’s not allowed`)}</h2>
  <ul>
    <li>${T(`Don’t use the site to harass anyone, to pretend to be someone else, or to collect information about children or families.`)}</li>
    <li>${T(`Don’t copy the listings in bulk to republish or sell them, and don’t try to break, overload or get around the site’s protections.`)}</li>
    <li>${T(`We can suspend an account or remove content that breaks these rules.`)}</li>
  </ul>
  <h2>${T(`Links and other services`)}</h2>
  <ul>
    <li>${T(`The site links to programs’ own websites and sign-up pages. Those are theirs: their terms, prices and privacy practices apply there, and anything you buy or sign is between you and them.`)}</li>
    <li>${T(`Program names and logos belong to their owners. The rest of the site, including how the listings are written and arranged, is ours. You’re welcome to link to any page and to share the cards and calendars you make.`)}</li>
  </ul>
  <h2>${T(`No guarantees, and limits on our responsibility`)}</h2>
  <ul>
    <li>${T(`The site is provided as it is, free of charge, without any promise that it is complete, accurate, available or free of errors.`)}</li>
    <li>${T(`As far as the law allows, {who} is not liable for loss or harm that comes from using the site, from relying on a listing, from a program you chose, or from your dealings with other people who use the site.`, { who })}</li>
    <li>${T(`If you have paid us for something, the most {who} can owe you for any claim about it is what you paid us in the 12 months before the claim arose.`, { who })}</li>
    <li>${T(`If someone brings a claim against us because of something you posted, sent us or did through the site that broke these terms, you agree to cover what that claim costs us.`)}</li>
    <li>${T(`Nothing here limits any right you have that the law doesn’t allow to be limited.`)}</li>
  </ul>
  <h2>${T(`Changes, and how to reach us`)}</h2>
  <ul>
    <li>${T(`We may change the site or these terms. When the terms change in a way that matters, the date below changes with them. If you keep using the site after that, the new terms apply.`)}</li>
    <li>${T(`These terms are governed by the laws of Pennsylvania. Any dispute about them or about the site is to be brought in the state or federal courts in Philadelphia.`)}</li>
    <li>${T(`Questions about any of this:`)} ${mail}</li>
  </ul>
  <p class="hint">${T(`Last updated {date}.`, { date: longDate(cfg.termsUpdated || TODAY) })}</p>
</div>`;
  return layout({ title: 'Terms of use', description: `The rules for using ${cfg.siteName}: what the site is and isn’t, accounts, sharing, reviews, listings and premium.`, pathName: 'terms/', depth: 1, current: null, hero, body, showStreet: 'parked', noindex: cfg.termsLive !== true });
}

function privacyPage() {
  const mail = cfg.contactEmail ? `<a href="mailto:${esc(cfg.contactEmail)}">${esc(cfg.contactEmail)}</a>` : '';
  const hero = `    <h1>${T(`Privacy, in plain English`)}</h1>
    <p class="lede">${cfg.termsOperator ? T(`This site is run by {who}, a small family company in Philadelphia. It collects as little as it can. Here is what it does collect, where it goes, and how to have it removed.`, { who: cfg.termsOperator }) : T(`This site is run by one parent. It collects as little as it can. Here is what it does collect, where it goes, and how to have it removed.`)}</p>`;
  const body = `<div class="prose">
  ${jumpNav()}
  <h2 id="short" data-jump-to="In short">${T(`The short version`)}</h2>
  <ul>
    <li>${GATE ? T(`There are no ads, and nothing you send is sold. Looking things up needs no account. The planners (the week, the days off, the summer and the calendar) need a free one, and an account is also for following a program’s dates, keeping favorites, keeping your school or a plan in a profile, and sharing a week with someone.`) : GROUPS ? T(`There are no ads, and nothing you send is sold. An account is optional: it is for following a program’s dates, keeping favorites, keeping your school or a plan in a profile, and sharing a week with someone.`) : T(`There are no accounts and no ads, and nothing you send is sold.`)}</li>
    <li>${GATE ? T(`Your rosters, including any child’s name you type, are saved in your own browser. While you are signed in, a week that has a first name and a program on it is also kept in your profile, so it is there on your other devices. You can take it out of your profile, and it then stays in your browser only. Nobody else sees a week unless you share it.`) : GROUPS ? T(`Your rosters, including any child’s name you type, are saved in your own browser. They are not sent to us unless you sign in and choose to keep one in your profile or share one.`) : T(`Your rosters, including any child’s name you type, are saved in your own browser. They are not sent to us.`)}</li>
    <li>${GROUPS ? T(`If you send a suggestion, it arrives as an email to the person who runs the site. A review is kept with your account and checked before it is published.`) : T(`If you send a suggestion or a review, it arrives as an email to the person who runs the site.`)}</li>
    ${ALERTS ? `<li>${GROUPS ? T(`If you follow a program, a camp or a school, the list of what you follow is kept in your account, and your email address and that list are kept by Klaviyo, the service that sends the emails.`) : T(`If you ask for dates by email, your first name, your email address and the school or program you picked are kept by Klaviyo, the service that sends the emails.`)}</li>
    <li>${GROUPS ? T(`If you ask for a school that isn’t covered yet, that uses your account: which school you asked for is kept with it, so each family counts once. Klaviyo keeps your email address, your name if you’ve given it, and which school you’re waiting for, so you can be told when it has its page.`) : T(`If you ask to be emailed when a school is added, the same three things are kept by Klaviyo: your first name, your email address and which school you’re waiting for. It also adds you to our email list for occasional news about the site.`)}</li>` : ''}
    <li>${T(`We use Google Analytics and Microsoft Clarity to see how the site is used, so we can fix what’s confusing.`)}</li>
  </ul>
  <h2 id="rosters" data-jump-to="Rosters">${T(`Rosters and children’s names`)}</h2>
  <ul>
    <li>${T(`A roster lives in the browser you made it in. Clearing your browser’s site data deletes it.`)}</li>
    <li>${(GATE ? T(`A summer schedule and a days-off plan are kept the same way: your picks, and any first name you type, are saved in your browser and, while you are signed in, in your profile. You can take either out of your profile, and it then stays in your browser only. A photo you add to a calendar picture is used once, in your browser, and is never saved or uploaded.`) : GROUPS ? T(`A summer schedule is kept the same way: the camps you picked for each week, and any first name you type, stay in your browser and are not sent to us unless you sign in and choose to keep the summer in your profile. A photo you add to a calendar picture is used once, in your browser, and is never saved or uploaded.`) : T(`A summer schedule is kept the same way: the camps you picked for each week, and any first name you type, stay in your browser and are not sent to us. A photo you add to a calendar picture is used once, in your browser, and is never saved or uploaded.`))}</li>
    <li>${T(`If you save a school as yours, that choice is kept in your own browser too. Our visit counts record that a school was saved, not who saved it.`)}</li>
    <li>${T(`A neighborhood or ZIP code you pick at the top of a list is kept in your own browser, so the list starts there next time. The ZIP code is only used in your browser to put the closest places first. It is never sent to us or to analytics.`)}</li>
    <li>${T(`A child’s name is optional, and a nickname or an initial works. A week with no name on it stays on your device. A name you do add is kept in your profile with the plan it is on, and goes with a week you share.`)}</li>${GROUPS ? `
    <li>${T(`Dates you add yourself to “My kids’ calendar”, like picture day or a form that’s due, are kept in your browser and nowhere else. They are not sent to us and are not part of your profile, so they don’t appear on your other devices.`)}</li>` : ''}
    <li>${T(`A week can no longer be shared as a link. A link showed the week to anyone who had it and could not be taken back, so links made before October 2026 have stopped opening.`)}</li>
    <li>${T(`If one of those older links is opened, the site still removes the name from the page address before any analytics loads. The roster page is set to be hidden in session recordings.`)}</li>
    <li>${T(`Making a card happens on your own device. What you do with the picture is up to you.`)}</li>
    <li>${T(`If you add a photo to a week card, the card is made in your own browser. The photo is not uploaded, not saved, and gone when you close the page.`)}</li>
  </ul>
  ${GROUPS ? `<h2 id="groups" data-jump-to="Accounts">${T(`Accounts, profiles and sharing`)}</h2>
  <p>${GATE ? T(`An account is free. The lists and listings are open to everyone; the planners need you to sign in. The plans you make while signed in (a child’s week, the days off, the summer) are kept in your profile, so they are on every device you sign in on, and you can take any of them out. An account also lets you keep your school in your profile, share a week with one person, and join a share group of a few families who know each other. Your profile, a shared week and a group are the only parts of the site that keep anything about a child on our server.`) : T(`An account is optional. It lets you keep your school and a child’s week in a profile, share a week with one person, and join a share group of a few families who know each other. These are the only parts of the site that keep anything about a child on our server, and only when you choose to use them.`)}</p>
  <ul>
    <li>${T(`An account is an email address and your first and last name. The email signs you in and tells you when someone opens a week you shared or joins a group you made. Other members never see it.`)}</li>
    <li>${T(`You can name one co-parent, by email. Once they accept, your two accounts share every plan: the weeks, the days off, the summer, the kids list and the calendar, and either of you can change them from any device. Nothing else is shared: not your follows, emails, groups or listings. Either of you can end it at any time; the plans stay with the account that sent the invitation.`)}</li>
    <li>${T(`When an account is made, the person who runs this site gets an email with the account’s name and email address, and, for a program manager, the listing they claimed. Nothing about a child is in that email.`)}</li>
    <li>${T(`You can change the email address on your account, from your account page. We send a code to the new address to check that it’s yours. Once you type it in, you sign in with the new address, what you follow moves to it on the email list, a short note goes to the old address, and your other devices are signed out. The old address is no longer on your account, but it stays on our email list until it is unsubscribed: use the Unsubscribe link in any email, or ask us and we’ll remove it.`)}</li>${GROUPS.google ? `
    <li>${T(`You can sign in with Google instead of an emailed code. Google’s button is loaded on the pages where you sign in, so Google can see that someone opened that page. If you use it, Google tells us your name and email address. We ask for nothing else and never see your Google password.`)}</li>
    <li>${T(`If you ask a program to pick up from your school, the ask is kept with your account: which program, which school, the weekdays you ticked and the day you asked. Nothing about your child is in it. A co-parent you share plans with shares the ask. The program, if someone there has claimed its listing, sees how many families asked about each school, never who. When it answers, or adds your school, we email you once. You can stop an ask from your profile at any time, and deleting your account deletes it.`)}</li>` : ''}
    <li>${T(`If you keep your school in your profile, we store which school. If you keep your children’s grades or ages, we store the grades and ages and nothing about which child is which. An age you give a child on the summer planner is kept with your profile’s ages the same way. For a week in your profile, we store the child’s first name, the programs on their current and upcoming weeks, and the school each program was picked under, so the week can be put back on another device. Notes you type are not stored.`)}</li>
    <li>${T(`For a summer schedule in your profile, we store each child’s first name as you typed it, the camps picked for each week, and which of those you ticked as signed up, so the summer is there on your other devices. The calendar’s title and photos are not stored. A summer in your profile can’t be shared with anyone except a co-parent you’ve linked (below), and it is deleted when you take it out of your profile or delete your account. The summer schedule section is hidden in session recordings, and analytics is told only that a summer was kept, never what is in it.`)}</li>
    <li>${T(`For a days-off plan in your profile, we store each child’s first name as you typed it, the place picked for each day school is closed, and which of those days you ticked as signed up. The calendar’s title and photos are not stored. The plan can’t be shared with anyone except a co-parent you’ve linked (below), and it is deleted when you take it out of your profile or delete your account. The planner is hidden in session recordings, and analytics is never told what is in a plan.`)}</li>
    <li>${EVENTS_FOLLOW ? T(`“My kids’ calendar” is drawn in your browser, for you alone, from the plans on your device and the ones in your profile. Opening it sends nothing about your plans, and stores nothing new except events that something you follow puts on it by itself. It has no link of its own, so nobody else can open it. A picture or calendar file you save is a copy on your device that we never receive. So it can tell you when a date changes, the page remembers what your last file held, on your device only. Google Analytics and Microsoft Clarity are not loaded on it.`) : T(`“My kids’ calendar” is drawn in your browser, for you alone, from the plans on your device and the ones in your profile. Opening it stores nothing new and sends nothing about your plans. It has no link of its own, so nobody else can open it. A picture or calendar file you save is a copy on your device that we never receive. So it can tell you when a date changes, the page remembers what your last file held, on your device only. Google Analytics and Microsoft Clarity are not loaded on it.`)}</li>${EVENTS_FOLLOW ? `
    <li>${T(`Events you put on My kids’ calendar are kept with your account like your other plans: which event, when you added it, and whether you added it or something you follow did. No child’s name is with it. A co-parent you’ve linked has the same ones. If the program cancels one, or changes its day, time or place, we email you about it. We count how many calendars an event went on, as a number and never who. It is deleted a couple of months after the event, or when you delete your account.`)}</li>` : ''}
    <li>${T(`Kids’ Playground is a page for each child, drawn from what you confirm they have been to. We store, encrypted like the plans, the child’s first name as you typed it, the listings you confirmed with the kind, the year and how many times, the suggestions you waved away, the favorites the child ranked, the lightbulb, color and dress-up items the child picked, and which pins and level the page has already celebrated. Nothing else: no notes, no photos, nothing typed by a child. Pins, levels and the map are worked out in your browser, and the map is drawn there too, from this site, with no outside map service. The page loads no analytics or recordings, sends nothing to the email list, and has no link to share; the picture you can save shows the pins and the level, with no name and no map.`)}</li>
    <li>${T(`Sharing a week with one person sends an invitation to the address you give. It only opens for someone signed in with that address, they can look and print but not change anything, and you can take it back at any time.`)}</li>
    <li>${T(`Making an account also adds your name and email to our email list, kept by Klaviyo, for occasional news about the site. Every email has an unsubscribe link, and unsubscribing does not affect your account.`)}</li>
    <li>${T(`The email list also notes whether an account belongs to a parent or to someone who manages a program, so each gets only the news meant for them. For a manager it notes the name of the listing they hold.`)}</li>
    <li>${T(`A new account is asked for a first and last name, and may add a school and a neighborhood. The school and neighborhood set where lists start, and they are noted on the email list so news can be about where you are. Both are optional, and you can change or clear them on your account page.`)}</li>
    <li>${T(`A link can say where it was shared (a flyer, a class chat, a program’s own page, a social post and so on) and which school it was for. If one of those brings you here, your browser remembers the first one. When you make an account, the account keeps that word and that school, so we can count which ways of telling families work, and your browser forgets them. Nothing else about how you got here is kept, and it is deleted with your account.`)}</li>
    <li>${T(`Your account also keeps the last day you kept or changed a plan, so we can count how many families are using the planners. It is a date, never what was in the plan.`)}</li>
    <li>${T(`Once you have signed in, this device remembers one word, “parent” or “manager”. On the pages that load analytics, that word is passed along so we can count the two groups separately. Your name, your email address and anything in your profile are not.`)}</li>
    <li>${T(`There are no passwords. We email you a link and a 6-digit code; each works once and for 10 minutes. A cookie then keeps that device signed in until it goes 14 days without a visit, and for 90 days at most; you can sign out everywhere from your account page.`)}</li>
    <li>${T(`When you add a week to a group, we store the child’s first name as you type it and the programs on their current and upcoming weeks. We do not store a last name, school, address, pickup time, note, teacher’s name, photo, price or day-off plan.`)}</li>
    <li>${T(`Nobody can find a group or ask to join one. The person who made it invites email addresses, and only someone signed in with an invited address, who also has the code from the invitation, gets in. A group isn’t listed anywhere, and its link shows nothing to anyone else.`)}</li>
    <li>${T(`If someone invites you, they give us your email address so we can send the invitation and recognise you if you join. We keep it with that group, use it for nothing else, and delete it when you are removed or the group ends. The invitation shows the name and email of the person who invited you.`)}</li>
${GROUP_WHO ? `    <li>${T(`Everyone in a group sees how many adults can see it and the first and last name of each one, and gets an email when someone new joins. Only the group’s creator sees email addresses, and which adult added which child.`)}</li>
    <li>${T(`It wasn’t always so: only a group’s creator used to see those names. If you joined a group then, your name shows to the others once you say it can. Until you do, they see that someone hasn’t answered, and not who. We email you about it once. If you haven’t answered 30 days after that email, the group closes to you until you do, and nothing of yours is deleted. We keep the day you agreed for as long as you’re in the group.`)}</li>
    <li>${T(`Someone who joins to view only, such as a caregiver, can see and print the group and cannot change it. The others see their name, marked “viewing only”.`)}</li>
` : `    <li>${T(`A group’s creator sees the name and email address of each adult in it; other members don’t.`)}</li>
    <li>${T(`Someone who joins to view only, such as a caregiver, can see and print the group and cannot change it.`)}</li>
`}    <li>${T(`Anyone in a group can print it or take a screenshot, so keep groups to people you know and would tell where your child is anyway.`)}</li>
    <li>${T(`Accounts, profiles and groups are kept in a file on our web host, outside the public site. Google Analytics, Microsoft Clarity and Klaviyo’s script are not loaded on your account page, your profile page, on invitations or on group pages. Two pages around them do load them. The page where you create an account counts visits: its form is hidden in session recordings, and analytics is told only that a sign-up started, whether it used email or Google, that it finished, and, for a new account, the one word for where the link that brought you was shared, never the address or a name. The Build your week page is hidden in session recordings too, and analytics is told only that something was kept or shared, never what or with whom.`)}</li>
    <li>${T(`What that file holds about a child is encrypted: a first name, the programs on a week, a summer or days-off plan, and the name of a shared week. The key is a separate file on the host, so a copy of the database on its own shows none of it. Your plans also travel between your browser and the site over an encrypted connection.`)}</li>
${POSTMARK ? `    <li>${T(`The emails the site itself sends, such as sign-in codes, invitations and notices about a listing, are delivered by Postmark, an email delivery service. It is given the address and the message so it can deliver them, and it keeps a record of each one for a limited time so delivery problems can be traced. We have its tracking of opens and clicks turned off for these emails.`)} <a href="https://postmarkapp.com/privacy-policy" target="_blank" rel="noopener">${T(`Postmark’s privacy policy`)}</a>.</li>
` : ''}    <li>${T(`We keep a daily count of how many accounts, shared weeks and groups were made, to see whether this is used. The counts hold no names, addresses or weeks.`)}</li>
    <li>${T(`You can take a week out of your profile or out of a group, stop sharing, leave a group, or delete your account from the site at any time, and it is removed straight away. A group’s creator can remove anyone. Every shared week and group is deleted two weeks after the last day of school.`)}</li>
    <li>${T(`A safety copy of the accounts database is made each day and kept for 14 days, in case something breaks, and our web host keeps its own backups. So what you delete is gone from the site straight away, and leaves those copies as they are replaced, usually within a month.`)}</li>
    <li>${GATE ? T(`Accounts are for parents, caregivers, teachers and the people who run programs. Children should not make one. The planners are for the adult who signs in, and a child’s name on a plan is optional.`) : T(`Accounts are for parents, caregivers, teachers and the people who run programs. Children should not make one, and the site never asks a child for an email address: building a week and making a card work without an account.`)}</li>
  </ul>
  <h2 id="managers" data-jump-to="Program managers">${T(`If you manage a program and claim its listing`)}</h2>
  <ul>
    <li>${T(`Claiming uses the same account. We check one thing: that the email address you signed in with is at the listing’s own website address. We keep which listing you claimed, when, and whether the claim stands.`)}</li>
    <li>${T(`The public sees a “Claimed” mark on the listing and nothing about you. Your name and email address are seen only by the person who runs this site.`)}</li>
    <li>${T(`If you hold a listing, we email you about it: its numbers once a month, a note when a review of it is published, and a note when more families start following it. You can turn these off on the managers page or from a link in any of them.`)}</li>
    <li>${T(`What a program’s managers are told about families is numbers only: how many times a listing was opened, and how many families started following it. Never who.`)}</li>
    <li>${T(`Changes you propose are kept with your claim and emailed to the site’s inbox. They are checked and published by a person, and you are told by email when that happens.`)}</li>
${GROUPS.photos || GROUPS.premium !== 'off' ? `    <li>${T(`A photo you send for your listing is shrunk in your browser before it leaves your device, kept on our web host, and shown on the listing only after a person approves it. You can replace or remove it at any time. Send only a photo you have the right to use, with permission from the families of any children in it.`)}</li>` : ''}${GROUPS.premium !== 'off' ? `
    <li>${T(`A premium listing can also carry a logo, a section in your own words and an offer or event line. Each is kept on our web host with your claim, read by a person before it shows, and marked on the listing as coming from the program. You can change or remove any of them at any time.`)}</li>
    <li>${T(`If you sign a listing up for premium, we keep which plan you picked and the day you picked it, with your claim. It goes when the claim or the account does.`)}</li>${PM_PAY ? `
    <li>${T(`A premium listing is paid for on Stripe’s own page. Your card details go to Stripe and never reach us. Stripe tells us who paid, how much and for which listing, so we can switch it on. When Stripe sends you back here, the page tells our visitor statistics that a sale was made and for which plan, not who made it.`)}</li>` : ''}
    <li>${T(`A question a parent sends from your listing comes to the email address on your account, and to anyone else who holds the listing, with the parent’s address to reply to. We pass it along and don’t keep a copy.`)}</li>` : ''}
    <li>${T(`If you say whether there’s space, the listing shows “Spots open”, “Waitlist” or “Full” and the day you said it. It goes up at once, without anyone checking it, and comes down after 30 days unless you set it again.`)}</li>
    <li>${T(`You can give up a claim at any time, and deleting your account removes your claims and the changes you proposed.`)}</li>
    <li>${T(`The page where you claim a listing loads Google Analytics and Microsoft Clarity to count visits. The part where you sign in and manage claims is hidden in session recordings.`)}</li>
  </ul>` : ''}
  <h2 id="forms" data-jump-to="Forms and reviews">${T(`Suggestions, corrections and reviews`)}</h2>
  <ul>
    <li>${GROUPS ? T(`What you type into the suggestion form is emailed to the site’s inbox, and a backup copy is kept on our web host in case the email goes missing. A review is kept in our accounts database instead (below).`) : T(`What you type into a form is emailed to the site’s inbox, and a backup copy is kept on our web host in case the email goes missing.`)}</li>
    <li>${T(`Your email address is used only to reply to you or to confirm something. It is never published.`)}</li>
    <li>${T(`A review that is approved appears on the site with your first name, your child’s school and the month. Nothing else about you is shown.`)}</li>
    <li>${T(`A review in your child’s words is sent by you, not by your child. If it is approved it shows their grade, and their first name only if you chose to show it. You can ask us to take it down at any time.`)}</li>
    <li>${T(`When a program has been on your week for a few weeks, the site may ask whether you’d review it. That is worked out in your browser, from the rosters on your device. Your device remembers the day it first saw each program on a roster, when it last asked, and which programs you reviewed or said not to ask about. None of that is sent to us, and “Don’t ask about this one” ends it for that program.`)}</li>${GROUPS ? `
    <li>${T(`A review needs a free account. We email you a 6-digit code to confirm your address, which makes the account, and the review is kept with it: one review per program. It is checked against the house rules, by the site and by our research run, before it is published, and read by a person when something in it needs a look. If you are signed in, the form fills in your first name and sends the review from your account.`)}</li>` : ''}
    <li>${T(`Asking for a school to be covered sends only the school’s name.`)}</li>
    <li>${T(`A date you send in for a school’s page (picture day, a half day) is read by a person before it is published. What is published is the date and what it is, marked “from a parent”: never your name or email.`)}</li>
    <li>${T(`Please don’t include children’s names or other people’s personal details in what you send.`)}</li>${GROUPS && GROUPS.premium !== 'off' ? `
    <li>${T(`Some listings have an “Ask a question” button. What you type there, with your first name and email address, is emailed to the people who run that program so they can answer you. We pass it along and don’t keep a copy. We do count that a question was asked.`)}</li>` : ''}
  </ul>
  <h2 id="map" data-jump-to="The map">${T(`Distances and the map`)}</h2>
  <ul>
    <li>${T(`“From where I am” asks your browser for your location. It is used on your device to work out distances, it is not sent to us, and it is not kept.`)}</li>
    <li>${T(`The map stays off until you tap “Show the map”. Its pictures then come from OpenStreetMap’s servers, which see your internet address and which part of the city you looked at, as any website you visit does.`)} <a href="https://osmfoundation.org/wiki/Privacy_Policy" target="_blank" rel="noopener">${T(`OpenStreetMap’s privacy policy`)}</a>.</li>
    <li>${T(`Distances are measured in a straight line from street addresses, so a walk is usually a little longer.`)}</li>
  </ul>
  ${ALERTS ? `<h2 id="email" data-jump-to="Emails and texts">${T(`Dates by email`)}</h2>
  <ul>
    ${GROUPS ? `<li>${T(`Following a program, a camp or a school uses a free account. Your account keeps the list of what you follow. Your browser sends two things to Klaviyo, the email service we use: your email address (with your first name, if your account has one) and what you follow. They are stored there.`)}</li>
    <li>${T(`You hear only about what you follow. Stop following from the listing’s page or from your account page and those emails stop; deleting your account stops them all.`)}</li>
    <li>${T(`A sign-up date is emailed the morning after it is posted on this site, with reminders the day before and on the morning itself. Days off come in a weekly round-up. We can only pass on a date once the program has posted it and it has reached this site.`)}</li>
    <li>${T(`Every date email has a link for each listing in it, “Stop emails about …”. It stops that one listing without signing in, including its dates that would have reached you through a school you follow, and you can undo it on the spot or from your account page.`)}</li>
    <li>${T(`That link works because it carries a random code that belongs to your account. The code is kept with your account and on your email-list profile, and it can do one thing: stop emails. It can’t open your account or show anything in it, and the page it opens never says whose it is.`)}</li>
    <li>${T(`So that a stop always holds, we keep a list of what has been stopped in a scrambled form that can’t be read back into a person or a listing without that code. The entry for a deleted account stays on that list, so its emails stay stopped.`)}</li>
    <li>${T(`“This week at your school” is an email you turn on in your account, for the school kept there. It is off until you tick it. It works like following: which school it is for is kept in your account and on your email-list profile, and you can turn it off there or from the link in any of those emails.`)}</li>${EVENTS_FOLLOW ? `
    <li>${T(`You can follow events as well: one program’s, or a kind of event near a neighborhood you pick. That is kept in your account and on your email-list profile like anything else you follow, as the program or as the kind and the neighborhood, and it stops the same way.`)}</li>
    <li>${T(`“Subscribe on my phone” gives your calendar app an address with the program, or the kind and the neighborhood, that you picked. Nothing about you is in it, it needs no account, and we keep no list of who uses it.`)}</li>` : ''}
    <li>${T(`A favorite is different. It is kept in your account and nowhere else: it isn’t sent to Klaviyo, and it sends no email.`)}</li>
    <li>${T(`Notifications on your phone or computer are optional, and off until you turn them on from your account page. When you do, your browser gives us an address at its own notification service (Google’s for Chrome and Android, Apple’s for Safari and iPhones, Mozilla’s for Firefox) and two keys. We keep those with your account and use them only to send you the dates for what you follow. Each notification is sealed so that the notification service carrying it can’t read it. Turning notifications off on a device removes that device, and deleting your account removes them all.`)}</li>
    <li>${T(`If you choose notifications instead of the date emails, those emails stop while one of your devices can still get notifications, and start again by themselves if none can.`)}</li>
    <li>${T(`A phone number is optional. If you add one and tick the box agreeing to texts, we keep the number, the day you agreed and the wording you agreed to, in your account. It is for texts about what you follow and nothing else. Texts have not started yet; until they do, the number is not passed to any texting service. You can remove it on your account page at any time, and a text will always say how to stop them. Message and data rates may apply.`)}</li>
    <li>${T(`Asking to be told when a school is added still takes only a first name and an email address, with no account.`)}</li>` : `<li>${T(`The sign-up form sends three things: your first name, your email address and the school or program you chose. They go from your browser to Klaviyo, the email service we use, and are stored there.`)}</li>
    ${summerCamps.length ? `<li>${T(`On a summer camp’s page the same form sends the camp you asked about, and you hear about that camp alone.`)}</li>` : ''}`}
    <li>${T(`It never asks for a child’s name, grade or anything else about your family, and your roster is not sent with it.`)}</li>
    <li>${T(`Like most email services, Klaviyo records whether an email was opened and which links were clicked, and it may estimate a general location from your internet connection.`)}</li>
    <li>${T(`Your name and address are used for these date emails and nothing else. They are not shared with the programs listed here, and they are not sold.`)}${GROUPS ? ' ' + T(`The same goes for a phone number.`) : ''}</li>
    <li>${T(`Every email has an unsubscribe link, and using it stops the emails. To have your name and address deleted altogether, email us.`)}</li>
    <li>${T(`Klaviyo handles that data under its own terms:`)} <a href="https://www.klaviyo.com/legal/privacy-notice" target="_blank" rel="noopener">${T(`Klaviyo’s privacy notice`)}</a>.</li>
  </ul>
  ` : ''}${GROUPS ? `<h2 id="counts" data-jump-to="Counts">${T(`Counts for each listing`)}</h2>
  <ul>
    <li>${T(`We keep a count, for each listing and each day, of how many times its page was opened, how many times its sign-up and website links were followed, how many times it was put on a plan, and how many people asked for its emails.`)}</li>${GROUPS.premium !== 'off' ? `
    <li>${T(`If your browser has a school saved when you open a listing’s page, we also add one to a monthly count for that school, so the people who run the listing can see which schools’ families are looking. What is kept is which school is saved and a number: nothing about who you are.`)}</li>` : ''}
    <li>${T(`It is a number and nothing else. No cookie is set, and nothing says who you are, which child a plan was for, or what else you looked at.`)}</li>
    <li>${T(`To stop a count being run up, the server keeps a scrambled form of the internet address behind each count for up to two days. It can’t be turned back into the address and isn’t tied to what was counted.`)}</li>
    <li>${T(`The people who run a listing they have claimed can see that listing’s numbers. Nobody else can, apart from us.`)}</li>
  </ul>
  ` : ''}<h2 id="analytics" data-jump-to="Analytics">${T(`Analytics and recordings`)}</h2>
  <ul>
    <li>${T(`Google Analytics records which pages are visited and which buttons, filters and searches are used, along with general details such as device type and approximate location. That includes the words typed into the program search box.`)}</li>
    <li>${T(`Microsoft Clarity records how pages are used, including heatmaps and replays of scrolling and clicking, to help us improve the site. We have set it to hide form fields and the roster page.`)}</li>
    <li>${T(`Klaviyo, the email service, also has a small script on the public pages. It sets a cookie so that a visit that started from one of its emails can be tied to that address, and it records which pages that visit saw. It is not loaded on the pages listed above either.`)}</li>
    <li>${T(`These services use cookies and similar technologies, and Google, Microsoft and Klaviyo handle that data under their own privacy terms:`)} <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener">${T(`how Google uses information from sites that use its services`)}</a>, <a href="https://www.microsoft.com/privacy/privacystatement" target="_blank" rel="noopener">${T(`the Microsoft Privacy Statement`)}</a>, <a href="https://www.klaviyo.com/legal/privacy-notice" target="_blank" rel="noopener">${T(`Klaviyo’s privacy notice`)}</a>.</li>
    <li>${T(`You can block all of them with your browser’s privacy settings or a content blocker, and the site will still work.`)}</li>
    <li>${T(`Like every website, our host keeps standard server logs, which include IP addresses.`)}</li>
  </ul>
  <h2 id="elsewhere" data-jump-to="Other sites">${T(`Links to other sites`)}</h2>
  <p>${T(`Program websites, registration pages, calendars and Stripe’s checkout pages are run by other organizations and have their own privacy practices.`)}</p>
  <p>${T(`Links to a program’s own site carry a short tag saying the visit came from {site}, and from which school’s page. The tag says nothing about you.`, { site: cfg.siteName })}</p>
  <h2 id="children" data-jump-to="Children">${T(`Children`)}</h2>
  <ul>
    <li>${T(`This site is written for adults: parents, guardians, caregivers and the people who run programs. Accounts are for people 18 and over. A child can’t make an account, and the site never asks a child for a name, an email address, a phone number, a photo or a location.`)}</li>
    <li>${T(`What we hold about a child comes from that child’s parent or guardian, in the adult’s own account: a first name or nickname, a grade or an age, the plans the adult makes, and what the adult confirms the child has been to. All of it is optional, and it is listed in “Accounts, profiles and sharing” above.`)}</li>${KIDS ? `
    <li>${T(`Kids’ Playground is the one part of the site a child may use, and only on a device where a parent or guardian is signed in and has opened it for them. There a child can tap to pick a lightbulb, colors and dress-up items and to choose favorites among the classes they have been to. Those picks are saved in the parent’s account. A child can’t type anything, send anything, or see or contact anyone else there, and the page carries no ads, no analytics and no recordings.`)}</li>
    <li>${T(`By adding a child to your account and opening Kids’ Playground for them, you are telling us you are that child’s parent or guardian and that you agree to us keeping what is described here.`)}</li>
    <li>${T(`A pin from a premium program reaches a child only after you confirm they went there. The program is never told anything about a child or a family.`)}</li>` : ''}
    <li>${T(`We don’t sell children’s information, use it for advertising, or give it to the programs listed here or to anyone else. It is kept encrypted on our web host, which stores it for us and does nothing else with it.`)}</li>
    <li>${T(`You can see everything we hold about your child in your profile${KIDS ? ' and the Playground Portal' : ''}. You can change it or delete it there at any time: take a child or a plan off your account${KIDS ? ', start a child’s Playground over with its classes taken off, which deletes what was kept for it,' : ''} or delete the account, which deletes all of it. You can also email us and we will show you what we hold, delete it, and keep nothing further about that child.`)}</li>
    <li>${T(`We keep a child’s information for as long as it is in your account and no longer. What you delete is gone from the site straight away, and from the safety copies as they are replaced, usually within a month.`)}</li>
    <li>${T(`If we learn that a child has made an account or sent us something themselves, we delete it. If you think that has happened, email us.`)}</li>
  </ul>
  <h2 id="remove" data-jump-to="Removing things">${T(`Seeing or removing what you sent`)}</h2>
  <p>${T(`To have a review taken down, your email address removed from the date emails, or a suggestion and your contact details deleted, email`)} ${mail}${T(`. Say what you sent and roughly when, and it will be removed.`)}</p>${GROUPS ? `
  <p>${T(`You can delete your account, and everything kept with it, from your account page. To ask what we hold about you or your child, or for anything else about your information, write to the same address.`)}</p>` : ''}${cfg.termsOperator ? `
  <p>${T(`{site} is run by {who}, a Pennsylvania limited liability company.`, { site: cfg.siteName, who: cfg.termsOperator })}</p>` : ''}
  <p class="hint">${T(`Last updated {date}. If this page changes in a way that matters, the date changes with it.`, { date: longDate([cfg.privacyUpdated || TODAY, EVENTS_FOLLOW ? PRIVACY_EVENTS : '', GROUP_WHO ? PRIVACY_WHO : ''].sort().pop()) })}</p>
</div>`;
  return layout({ title: 'Privacy', description: `What ${cfg.siteName} collects, where it goes and how to have it removed, in plain English.`, pathName: 'privacy/', depth: 1, current: null, hero, body, showStreet: 'parked' });
}

function supportPage() {
  const who = cfg.builtBy ? cfg.builtBy.name.split(' ')[0] : '';
  const give = cfg.supportUrl
    ? `<p class="actions"><a class="btn primary big" data-track="support" href="${esc(cfg.supportUrl)}" target="_blank" rel="noopener">${esc(cfg.supportLabel || 'Chip in')}</a>${cfg.supportMonthlyUrl ? `<a class="btn big" data-track="support" data-support="monthly" href="${esc(cfg.supportMonthlyUrl)}" target="_blank" rel="noopener">${esc(cfg.supportMonthlyLabel || 'Chip in monthly')}</a>` : ''}</p>
  <p class="hint">${T(`Any amount. It opens a Stripe checkout page, which takes cards, Apple Pay and Google Pay, and sends you a receipt.`)}</p>`
    : STAGING   // a staging copy with no sandbox link for chipping in (site.config.staging.json; docs/staging.md)
      ? `<div class="panel staging-nopay"><h3>Payments can’t be tried on staging</h3><p>Chipping in needs a Payment Link from Stripe’s sandbox in site.config.staging.json, and there isn’t one yet. On the live site this is where the buttons are.</p></div>`
      : `<div class="panel"><h3>${T(`The link for chipping in is being set up`)}</h3><p>${T(`Check back soon.`)}</p></div>`;
  const hero = `    <h1>${T(`Help the site keep going`)}</h1>
    <p class="lede">${T(`{site} is free for families, and it will stay that way. It isn’t free to run. If it saved you an evening of open tabs, you can chip in toward what it costs to keep it going and growing.`, { site: cfg.siteName })}</p>`;
  const body = `<div class="prose">
  <div class="panel support-thanks" id="support-thanks" data-edit-reveal="Shown when someone comes back from paying:" hidden>
    <h3>${T(`Thank you`)}</h3>
    <p data-thanks="1">${T(`Your contribution went through, and a receipt is on its way to the email you gave. It goes straight to keeping the site running. Thank you for helping it keep going.`)}</p>
    <p data-thanks="2" hidden>${T(`Your monthly contribution is set up, and a receipt is on its way to the email you gave; one comes each month it goes through. It goes straight to keeping the site running. To change or stop it, email {email} any time. Thank you for helping it keep going.`, { email: cfg.contactEmail || '' })}</p>
  </div>
  ${give}
  <ul>
    <li>${T(`It goes toward what the site costs to run: web hosting, the service that sends sign-in codes and date reminders, and the hours spent checking listings and adding schools.`)}</li>
    ${cfg.supportUrl ? `<li>${T(`It goes through Stripe to {operator}, the small company the Silverbauers set up to run the site and pay its bills.`, { operator: cfg.termsOperator || 'the site' })}</li>` : ''}
    <li>${T(`It’s a contribution to a small family-run project, not a charitable donation, so it isn’t tax-deductible.`)}</li>
    <li>${T(`It buys nothing on the site. Listings are free for every provider, and nobody pays to be listed or to be listed higher.`)}</li>
    <li>${T(`Can’t chip in? A correction or a missing program helps just as much.`)} <a href="${link('suggest/', 1)}">${T(`Send one here.`)}</a></li>
  </ul>
</div>`;
  return layout({ title: 'Help the site keep going', description: `${cfg.siteName} is free for families but not free to run. Here is how to chip in, and where the money goes.`, pathName: 'support/', depth: 1, current: 'support/', hero, body, showStreet: 'parked' });
}

function aboutPage() {
  // The story of the site, told like a blog: a row a section, words on one side and a drawing on the other, sides
  // alternating. Six rows: why it exists, what it is for, how programs are sorted, where listings come from, how to
  // help, and reviews. (The sentence keys are the page's original wording; what shows is whatever the editors made of them.)
  const mail = cfg.contactEmail ? `Email <a href="mailto:${esc(cfg.contactEmail)}">${esc(cfg.contactEmail)}</a>` : 'A contact address is being set up. Check back soon';
  const hero = `    <h1>${T(`One place to see what’s possible after the last bell`)}</h1>
    <p class="lede">${T(`Finding after-school care means checking a dozen websites to learn who picks up from your school, for which grades, until when. {site} puts that on one page per school.`, { site: cfg.siteName })}</p>`;
  // an evening of open tabs
  const artTabs = artBox(`<rect x="60" y="40" width="280" height="170" rx="12" class="art-frame"/><rect x="72" y="52" width="256" height="146" rx="6" fill="#F3F8FE"/>
  ${Array.from({ length: 10 }, (_, i) => `<rect x="${76 + i * 25}" y="56" width="22" height="13" rx="3" fill="${i === 3 ? '#FFFFFF' : i % 2 ? '#C9DAEE' : '#D5E2F2'}"/>${i === 3 ? `<rect x="${76 + i * 25}" y="56" width="22" height="3" rx="1.5" fill="#F3C613"/>` : ''}`).join('')}
  <rect x="76" y="74" width="248" height="120" rx="4" fill="#FFFFFF"/><rect x="90" y="88" width="120" height="11" rx="5.5" fill="#0B2140"/>
  ${[108, 126, 144, 162].map((y, i) => `<rect x="90" y="${y}" width="${[200, 170, 190, 120][i]}" height="8" rx="4" class="art-line"/>`).join('')}
  <path d="M30 214h340a8 8 0 0 1-8 14H38a8 8 0 0 1-8-14z" fill="#0B2140"/>
  <rect x="350" y="166" width="30" height="36" rx="5" fill="#F3C613" stroke="#0B2140" stroke-width="3"/><path d="M380 176h6a8 8 0 0 1 0 16h-6" fill="none" stroke="#0B2140" stroke-width="3"/>`);
  // a listing, and the kids it is for
  const artFor = artBox(`<rect x="40" y="24" width="320" height="150" rx="16" class="art-frame"/>
  <rect x="62" y="46" width="170" height="14" rx="7" fill="#0B2140"/><rect x="62" y="72" width="240" height="9" rx="4.5" class="art-line"/>
  ${artChip(62, 96, 40, 'Art')}${artChip(110, 96, 90, 'Grades K to 5')}${artChip(208, 96, 128, 'Picks up · Nebinger', true)}
  <rect x="62" y="136" width="120" height="9" rx="4.5" class="art-line"/><rect x="190" y="136" width="90" height="9" rx="4.5" class="art-line"/>
  <rect x="20" y="236" width="360" height="8" rx="4" fill="#0B2140"/>
  ${ART_KIDS.map((k, i) => artKid(150 + i * 50, 237, k, 2.6)).join('')}`);
  // at the school, picked up, or nearby
  const artSorted = artBox(`<path d="M30 118l60-38 60 38z" fill="#0F4D90"/><rect x="40" y="116" width="100" height="84" rx="6" class="art-frame"/><rect x="80" y="166" width="20" height="34" rx="3" fill="#0B2140"/>
  <rect x="88" y="62" width="3" height="22" fill="#0B2140"/><path d="M91 62h20l-5 6 5 6H91z" fill="#F3C613"/>
  ${artChip(44, 126, 92, 'At the school', '#D6F3D2', '#1F5A22')}
  <path d="M140 184c40 0 50-110 100-110" fill="none" stroke="#0F4D90" stroke-width="3" stroke-dasharray="2 8" stroke-linecap="round"/>
  <rect x="240" y="40" width="130" height="68" rx="10" class="art-frame"/>${artChip(262, 61, 86, 'Picks up', true)}
  <rect x="250" y="150" width="120" height="62" rx="10" class="art-frame"/>${artChip(276, 168, 68, 'Nearby', '#DAEDFE', '#0F4D90')}
  <rect x="20" y="226" width="360" height="8" rx="4" fill="#0B2140"/>`);
  // dated, and sourced
  const artSourced = artBox(`<rect x="40" y="36" width="320" height="188" rx="16" class="art-frame"/>
  <rect x="62" y="58" width="160" height="14" rx="7" fill="#0B2140"/><rect x="62" y="84" width="230" height="9" rx="4.5" class="art-line"/><rect x="62" y="102" width="180" height="9" rx="4.5" class="art-line"/>
  <text x="62" y="146" font-size="11" font-weight="800" fill="#0B2140" ${ART_F}>Source</text><text x="112" y="146" font-size="12" fill="#0F4D90" text-decoration="underline" ${ART_F}>the program’s own website</text><path d="M296 136l8 8m0-8v8h-8" fill="none" stroke="#0F4D90" stroke-width="2"/>
  ${artChip(62, 170, 118, 'Checked Oct 6', true)}
  <rect x="254" y="150" width="80" height="60" rx="8" fill="#FFFFFF" stroke="#C9DAEE" stroke-width="1.5"/><rect x="254" y="150" width="80" height="16" rx="8" fill="#0F4D90"/><rect x="254" y="158" width="80" height="8" fill="#0F4D90"/>
  ${[0, 1, 2].map(r => [0, 1, 2, 3].map(c => `<rect x="${262 + c * 17}" y="${174 + r * 11}" width="12" height="8" rx="2" fill="${r === 1 && c === 2 ? '#F3C613' : '#E3EEFA'}"/>`).join('')).join('')}`);
  // the suggestion box
  const artSuggest = artBox(`<rect x="110" y="110" width="180" height="116" rx="12" class="art-frame"/><rect x="146" y="124" width="108" height="8" rx="4" fill="#0B2140"/>
  ${artChip(140, 172, 120, 'Suggestion Box', true)}
  <g transform="translate(200 86) rotate(-18)"><rect x="-44" y="-26" width="88" height="54" rx="6" fill="#FFFFFF" stroke="#0B2140" stroke-width="3"/><path d="M-44 -20l44 28 44-28" fill="none" stroke="#0B2140" stroke-width="3" stroke-linejoin="round"/></g>
  <rect x="20" y="236" width="360" height="8" rx="4" fill="#0B2140"/>`);
  // a note from a parent, read before it is posted
  const artReview = artBox(`<path d="M44 40h312a14 14 0 0 1 14 14v124a14 14 0 0 1-14 14H120l-40 36v-36H44a14 14 0 0 1-14-14V54a14 14 0 0 1 14-14z" class="art-frame"/>
  <rect x="58" y="64" width="240" height="9" rx="4.5" class="art-line"/><rect x="58" y="84" width="280" height="9" rx="4.5" class="art-line"/><rect x="58" y="104" width="200" height="9" rx="4.5" class="art-line"/>
  ${artChip(58, 136, 128, 'Dana · Nebinger')}${artChip(194, 136, 100, 'Read first', '#D6F3D2', '#1F5A22')}
  <circle cx="330" cy="149" r="14" fill="#F3C613"/><path d="M323.5 149.5l4.5 4.5 9-9" fill="none" stroke="#2A2100" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`);
  // the two who made it: their photo, as it is
  const artMakers = `<img class="about-photo" src="${link('about-us.jpg', 1)}${stamp('src/static/about-us.jpg')}" alt="Josh and Rachael Silverbauer" width="1000" height="750" loading="lazy">`;
  const row = (id, art, head, inner) => `<section class="acct-row about-row" id="${id}" aria-labelledby="${id}-h"><div class="acct-row-art">${art}</div><div class="acct-row-text"><h2 id="${id}-h">${head}</h2>${inner}</div></section>`;
  const body = `<div class="about-rows">
  ${row('how', artMakers, T(`How listings are checked`), cfg.builtBy ? `<p>${T(cfg.builtBy.bio)}</p>` : `<p>${T(`Each listing comes from the provider’s own public pages, the school’s site, or city program data. The sources are linked on every card.`)}</p>`)}
  ${row('what', artFor, T(`What this site can’t promise`), `<ul>
    <li>${T(`A listing is not an endorsement, and nobody pays to appear here.`)}</li>
    <li>${T(`Prices, hours, openings and pickup routes change during the year. Confirm with the provider before you enroll.`)}</li>
    <li>${T(`{site} is independent. It is not affiliated with the School District of Philadelphia or any provider.`, { site: cfg.siteName })}</li>
  </ul>`)}
  ${row('sorted', artSorted, T(`How programs are sorted`), `<div class="kinds">
    <div><span class="pill onsite">${T(`At the school`)}</span><p>${T(`Runs in the school building or on its grounds. No travel.`)}</p></div>
    <div><span class="pill pickup">${T(`Picks up`)}</span><p>${T(`Staff collect children at dismissal and walk or drive them to the program.`)}</p></div>
    <div><span class="pill nearby">${T(`Nearby`)}</span><p>${T(`Close to the school, with no pickup we could find. A fit for older children or a second stop.`)}</p></div>
  </div>`)}
  ${row('sources', artSourced, T(`Every listing is dated and sourced`), `<p>${T(`Every listing links to where the information came from and shows the day it was last checked. Nobody pays to be listed. If it saved you an evening of open tabs,`)} <a href="${link('support/', 1)}">${T(`help the site keep going.`)}</a></p>`)}
  ${row('corrections', artSuggest, T(`Corrections, new programs and new schools`), `<p>${T(`Parents and providers know these programs best. If something is wrong or missing, or you want your school added,`)} <a href="${link('suggest/', 1)}">${T(`use the form`)}</a>. ${mail}.</p>
  <p>${T(`It helps to include the program, the school, what changed, and a link to where it’s published.`)}</p>`)}
  ${row('reviews', artReview, T(`Reviews`), `<ul>
    <li>${T(`Reviews are first-hand notes from parents and caregivers. Each one is read before it’s posted and shows the reviewer’s first name and school.`)}</li>
    <li>${T(`We don’t post reviews that name children or individual staff, or reviews a program writes about itself.`)}</li>
    <li>${T(`Nobody pays to have a review posted or removed. A provider who thinks a review is wrong can use the form above or the contact address.`)}</li>
  </ul>`)}
</div>`;
  return layout({ title: 'About', description: `How ${cfg.siteName} gathers and checks after-school listings, and how to send a correction.`, pathName: 'about/', depth: 1, current: 'about/', hero, body, showStreet: 'parked' });
}

function suggestPage() {
  const opts = [...schools].sort((a, b) => a.shortName.localeCompare(b.shortName)).map(s => `<option>${esc(s.shortName)}</option>`).join('');
  const hero = `    <h1>${T(`Know one we missed?`)}</h1>
    <p class="lede">${T(`Plenty of good programs are off the radar: a church basement, a dance studio that walks kids over, a summer camp nobody has listed. Tell us and we’ll check it and add it. You can also send an update to a listing or ask for your school.`)}</p>`;
  const chips = (name, legend, values, attrs = '') => `<fieldset class="field chips"${attrs}>
      <legend>${T(legend)}</legend>
      <div class="chip-row">${values.map((v, i) => `<label class="chip"><input type="radio" name="${name}" value="${esc(v)}"${i === 0 ? ' checked' : ''}><span>${esc(v)}</span></label>`).join('')}</div>
    </fieldset>`;
  const body = `<div class="suggest">
  <form class="form panel" method="post" action="send.php" id="suggest-form" data-clarity-mask="true">
    ${chips('kind', 'What are you sending?', ['A program that’s missing', 'A camp that’s missing', 'An update to a listing', 'A school to add'])}
    <input type="hidden" name="listing" id="f-listing" value="">
    <div class="field" data-show="school" hidden>
      <label for="f-newschool">${T(`School name`)}</label>
      <input id="f-newschool" name="newschool" type="text" maxlength="120" autocomplete="off" disabled>
      <span class="hint">${T(`The neighborhood helps too, if you know it.`)}</span>
    </div>
    <div class="pair">
      <div class="field" data-show="program correction">
        <label for="f-school">${T(`Which school?`)}</label>
        <select id="f-school" name="school">
          ${opts}
          <option>Another school</option>
          <option>No particular school</option>
        </select>
        <span class="hint">${T(`For another school, name it in the details.`)}</span>
      </div>
      <div class="field" data-show="program camp correction">
        <label for="f-program" data-text-program="Program name" data-text-camp="Camp name" data-text-correction="Program or camp name">Program name</label>
        <input id="f-program" name="program" type="text" maxlength="150" autocomplete="off">
      </div>
    </div>
    ${chips('camptype', 'What kind of camp?', ['Summer camp', 'Camp on days school is closed', 'Both'], ' data-show="camp"')}
    <div class="field" data-show="program camp correction">
      <label for="f-website" data-text-program="Its website" data-text-camp="Its website" data-text-correction="Link that shows the right information, if you have one">Its website</label>
      <input id="f-website" name="website" type="text" maxlength="300" inputmode="url" autocomplete="off" placeholder="https://">
      <span class="hint" data-text-program="Needed. We check every listing against the program’s own website, so we can’t add one without it." data-text-camp="Needed. We check every listing against the camp’s own website, so we can’t add one without it." data-text-correction="Optional, but an update with a link gets made faster.">Needed. We check every listing against the program’s own website, so we can’t add one without it.</span>
    </div>
    ${chips('pickup', 'Does it pick up from the school?', ['Not sure', 'Yes, staff pick up', 'It runs at the school', 'No pickup'], ' data-show="program"')}
    <div class="field">
      <label for="f-details" data-text-program="Details" data-text-camp="Details" data-text-correction="What should change?" data-text-school="Anything else? (optional)">Details</label>
      <span class="hint" data-text-program="Grades, days and hours, cost, who to contact. Whatever you know." data-text-camp="Ages, weeks, hours, cost. Whatever you know." data-text-correction="What the listing says now, and what it should say." data-text-school="Programs you already know serve this school, or why it should be next.">Grades, days and hours, cost, who to contact. Whatever you know.</span>
      <textarea id="f-details" name="details" maxlength="4000" required></textarea>
    </div>
    <div class="about-you">
      <h2>${T(`About you`)}</h2>
      <p class="hint">${T(`We need your name and email. Your email is only used to ask a follow-up question about what you sent.`)} <a href="${link('privacy/', 1)}">${T(`How we handle it.`)}</a></p>
      <div class="field">
        <label for="f-role">${T(`How do you know it?`)}</label>
        <select id="f-role" name="role">
          <option>I’m a parent or caregiver</option>
          <option>I run or work at the program</option>
          <option>I work at the school</option>
          <option>Other</option>
        </select>
      </div>
      <div class="pair">
        <div class="field">
          <label for="f-name">${T(`Your name`)}</label>
          <input id="f-name" name="name" type="text" maxlength="100" autocomplete="name" required>
        </div>
        <div class="field">
          <label for="f-email">${T(`Your email`)}</label>
          <input id="f-email" name="email" type="email" maxlength="150" autocomplete="email" required>
        </div>
      </div>
    </div>
    <div class="hp" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden">
      <label for="f-company">Leave this blank</label>
      <input id="f-company" name="company" type="text" tabindex="-1" autocomplete="off">
    </div>
    <div><button class="btn primary big" type="submit">${T(`Send it`)}</button></div>
  </form>
  <aside class="next">
    <h2>${T(`What happens next`)}</h2>
    <ol>
      <li>${T(`Your note lands in a real inbox. A person reads it.`)}</li>
      <li>${T(`We check it against the program’s own information.`)}</li>
      <li>${T(`If it holds up, it goes on the site with its source and the date.`)}</li>
    </ol>
    <p class="hint">${T(`Nothing is published automatically, and nobody pays to be listed.`)}</p>${GROUPS ? `
    <h2>${T(`Run the program yourself?`)}</h2>
    <p>${T(`Claim your listing with your work email and send changes as its manager.`)} <a href="${link('managers/', 1)}">${T(`How claiming works`)}</a></p>` : ''}
  </aside>
</div>`;
  return layout({ title: 'Suggest a program or camp', description: `Tell ${cfg.siteName} about an after-school program or camp that’s missing, an update to a listing, or a school to add.`, pathName: 'suggest/', depth: 1, current: 'suggest/', hero, body, showStreet: 'parked' });
}

function ideasPage() {
  const hero = `    <h1>${T(`What should this site do next?`)}</h1>
    <p class="lede">${T(`A missing filter, something confusing, a thing you wish it did. One person builds this, and reads every one.`)}</p>`;
  const body = `<div class="suggest">
  <form class="form panel" method="post" action="${link('suggest/send.php', 1)}" id="idea-form" data-clarity-mask="true">
    <input type="hidden" name="kind" value="A feature idea">
    <div class="field">
      <label for="i-details">${T(`Your idea`)}</label>
      <span class="hint">${T(`What were you trying to do, and what would have made it easier?`)}</span>
      <textarea id="i-details" name="details" maxlength="4000" required></textarea>
    </div>
    <div class="pair">
      <div class="field">
        <label for="i-name">${T(`Your name`)}</label>
        <input id="i-name" name="name" type="text" maxlength="100" autocomplete="name" required>
      </div>
      <div class="field">
        <label for="i-email">${T(`Your email`)}</label>
        <input id="i-email" name="email" type="email" maxlength="150" autocomplete="email" required>
        <span class="hint">${T(`Only used to ask a follow-up question.`)} <a href="${link('privacy/', 1)}">${T(`How we handle it.`)}</a></span>
      </div>
    </div>
    <div class="hp" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden">
      <label for="i-company">Leave this blank</label>
      <input id="i-company" name="company" type="text" tabindex="-1" autocomplete="off">
    </div>
    <div><button class="btn primary big" type="submit">${T(`Send the idea`)}</button></div>
  </form>
  <aside class="next">
    <h2>${T(`Other things you can send`)}</h2>
    <ul class="rules">
      <li><a href="${link('suggest/', 1)}">${T(`A program that’s missing, or a correction`)}</a></li>
      <li><a href="${link('schools/request/', 1)}">${T(`A school you want covered`)}</a></li>
      <li><a href="${link('review/', 1)}">${T(`A review of a program your child went to`)}</a></li>
    </ul>
  </aside>
</div>`;
  return layout({ title: 'Request a feature', description: `Tell ${cfg.siteName} what the site should do next.`, pathName: 'ideas/', depth: 1, current: null, hero, body, showStreet: 'parked' });
}
function ideasThanksPage() {
  const hero = `    <h1>${T(`Got it. Thank you.`)}</h1>
    <p class="lede">${T(`Ideas get read, and the ones that help the most families get built first.`)} <a href="${link('', 2)}">${T(`Back to the start.`)}</a></p>`;
  return layout({ title: 'Thanks for the idea', description: 'Your idea was sent.', pathName: 'ideas/thanks/', depth: 2, current: null, hero, body: '', showStreet: 'parked', noindex: true });
}

function thanksPage() {
  const hero = `    <h1>${T(`Got it. Thank you.`)}</h1>
    <p class="lede">${T(`We’ll check it against the program’s own information and add it if it holds up.`)} <a href="${link('', 2)}">${T(`Back to the schools.`)}</a></p>`;
  return layout({ title: 'Thank you', description: 'Your suggestion was sent.', pathName: 'suggest/thanks/', depth: 2, current: null, hero, body: '', showStreet: 'parked', noindex: true });
}

// The form handler. Runs on the web host (PHP), emails the suggestion to the contact address,
// and keeps a copy in a log file outside the public folder in case the email does not arrive.
function sendPhp() {
  return `<?php
// Receives the "Suggest a program" form. Generated by build.mjs; edit it there.
${mailerPhp()}
$TO = ${JSON.stringify(cfg.contactEmail)};
$SITE = ${JSON.stringify(cfg.siteName)};

function fail($msg, $code) {
  http_response_code($code);
  header('Content-Type: text/html; charset=utf-8');
  echo '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Not sent</title><link rel="stylesheet" href="../assets/site.css${CSS_V}"></head><body><main class="wrap"><h1>That did not send</h1><p>' . htmlspecialchars($msg, ENT_QUOTES, 'UTF-8') . '</p><p><a href="./">Go back to the form</a></p></main></body></html>';
  exit;
}
function field($key, $max) {
  $v = (isset($_POST[$key]) && is_string($_POST[$key])) ? trim($_POST[$key]) : '';
  $v = str_replace(chr(0), '', $v);
  return function_exists('mb_substr') ? mb_substr($v, 0, $max, 'UTF-8') : substr($v, 0, $max);
}
function one_line($v) {
  return trim(preg_replace('/[\\r\\n\\t]+/', ' ', $v));
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
  header('Location: ./', true, 303);
  exit;
}
// A hidden field people never see. If it is filled in, a bot did it: act as if it worked.
if (field('company', 200) !== '') {
  header('Location: thanks/', true, 303);
  exit;
}

$kind = one_line(field('kind', 60));
$school = one_line(field('school', 80));
$newschool = one_line(field('newschool', 120));
$program = one_line(field('program', 150));
$website = one_line(field('website', 300));
$camptype = one_line(field('camptype', 60));
$listing = preg_match('/^[pc]:[a-z0-9-]{1,80}$/', field('listing', 90)) ? field('listing', 90) : '';
$pickup = one_line(field('pickup', 60));
$when = one_line(field('when', 120));
$role = one_line(field('role', 60));
$name = one_line(field('name', 100));
$email = one_line(field('email', 150));
$details = field('details', 4000);

if ($details === '' && $program === '' && $newschool === '') {
  fail('Please add a school name, a program name or some details so we know what to look for.', 400);
}
if (substr_count(strtolower($details), 'http') > 5) {
  fail('That has too many links for us to accept. Please trim it and try again.', 400);
}
// A new program or camp needs its own website: every listing is checked against it.
$isNew = strpos($kind, 'A program') === 0 || strpos($kind, 'A camp') === 0;
if ($isNew && !preg_match('~^(https?://)?[a-z0-9][a-z0-9.-]*\\.[a-z]{2,}([/?#]\\S*)?$~i', $website)) {
  fail('Please add the website of the program or camp. We check every listing against its own website, so we can’t add one without it.', 400);
}
if ($isNew && $program === '') {
  fail('Please add the name of the program or camp.', 400);
}
// Everything sent in needs a name and an email, so it can be followed up and isn't sent by a stranger to the site.
if ($name === '') {
  fail('Please add your name.', 400);
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
  fail('Please add your email, so we can ask a question about what you sent if we need to.', 400);
}

$body = "Type: $kind\\n"
  . "School: $school\\n"
  . "New school: $newschool\\n"
  . ($when !== '' ? "What: $program\\nWhen: $when\\n" : "Program: $program\\n")
  . ($listing !== '' ? "Listing: $listing\\n" : '')
  . ($camptype !== '' ? "Camp type: $camptype\\n" : '')
  . "Website: $website\\n"
  . "Picks up: $pickup\\n"
  . "Sent by: $role\\n"
  . "Name: $name\\n"
  . "Email: $email\\n\\n"
  . "Details:\\n$details\\n";

$what = $newschool !== '' ? $newschool : $program;
$subject = one_line("[$SITE] $kind" . ($what !== '' ? ": $what" : '') . ($school !== '' ? " ($school)" : ''));
// The mailbox script files this by its kind (docs/emails.md, "The mailbox script"): what the private queue reads from
// the log leaves the inbox; a date for a school and a feature idea, which only this email carries, stay in it.
$mailKind = $kind === 'A school to add' ? 'school-ask' : ($kind === 'A date at a school' ? 'school-date' : ($kind === 'A feature idea' ? 'idea' : 'suggestion'));
$headers = array(
  'From: ' . $SITE . ' <' . $TO . '>',
  'MIME-Version: 1.0',
  'Content-Type: text/plain; charset=UTF-8',
  'X-PAS-Kind: ' . $mailKind,
);
if ($email !== '') {
  $headers[] = 'Reply-To: ' . $email;
}

$sent = pas_postmark($SITE, $TO, $TO, $subject, $body, '', isset($email) ? (string) $email : '', $mailKind) === 1 || @mail($TO, '=?UTF-8?B?' . base64_encode($subject) . '?=', $body, implode("\\r\\n", $headers));
$log = dirname($_SERVER['DOCUMENT_ROOT']) . '/phillyafterschool-suggestions.log';
$saved = @file_put_contents($log, date('c') . ($sent ? ' (emailed)' : ' (EMAIL FAILED)') . "\\n" . $body . "----\\n", FILE_APPEND | LOCK_EX);

if (!$sent && $saved === false) {
  fail('Something went wrong on our side. Please email ' . $TO . ' instead.', 500);
}
header('Location: ' . ($kind === 'A feature idea' ? '../ideas/thanks/' : 'thanks/'), true, 303);
exit;
`;
}

// ---------- contact: a page with a form, for anything that isn't a suggestion ----------
function contactPage() {
  const hero = `    <h1>${T(`Get in touch`)}</h1>
    <p class="lede">${T(`A question, a problem with the site, something for the press, or just hello. This goes to the parent who runs the site.`)}</p>`;
  const body = `<div class="suggest">
  <form class="form panel" method="post" action="send.php" id="contact-form" data-clarity-mask="true">
    <div class="pair">
      <div class="field">
        <label for="c-name">${T(`Your name`)}</label>
        <input id="c-name" name="name" type="text" maxlength="100" autocomplete="name" required>
      </div>
      <div class="field">
        <label for="c-email">${T(`Your email`)}</label>
        <input id="c-email" name="email" type="email" maxlength="150" autocomplete="email" required>
        <span class="hint">${T(`So we can write back. It’s used for nothing else.`)}</span>
      </div>
    </div>
    <div class="field">
      <label for="c-topic">${T(`What’s it about?`)}</label>
      <select id="c-topic" name="topic">
        <option>A question</option>
        <option>Something isn’t working</option>
        <option>I run a program or camp</option>
        <option>My account</option>
        <option>Press or partnerships</option>
        <option>Something else</option>
      </select>
    </div>
    <div class="field">
      <label for="c-message">${T(`Your message`)}</label>
      <textarea id="c-message" name="message" maxlength="4000" required></textarea>
    </div>
    <div class="hp" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden">
      <label for="c-company">Leave this blank</label>
      <input id="c-company" name="company" type="text" tabindex="-1" autocomplete="off">
    </div>
    <div><button class="btn primary big" type="submit">${T(`Send it`)}</button></div>
  </form>
  <aside class="next">
    <h2>${T(`Other ways`)}</h2>
    <ul class="other-ways">
      ${cfg.contactEmail ? `<li>${T(`Email`)} <a href="mailto:${esc(cfg.contactEmail)}">${esc(cfg.contactEmail)}</a></li>` : ''}
      <li>${T(`A program or camp that’s missing, or a listing that’s wrong:`)} <a href="${link('suggest/', 1)}">${T(`use the suggestion form`)}</a>${T(`, so it reaches the right pile.`)}</li>
      <li>${T(`An idea for the site:`)} <a href="${link('ideas/', 1)}">${T(`request a feature`)}</a>.</li>
      ${GROUPS ? `<li>${T(`You run a program:`)} <a href="${link('managers/', 1)}">${T(`claim your listing`)}</a>.</li>` : ''}
    </ul>
    <p class="hint">${T(`One parent reads these, usually within a few days.`)} <a href="${link('privacy/', 1)}#forms">${T(`How we handle what you send.`)}</a></p>
  </aside>
</div>`;
  return layout({ title: 'Contact', description: `Get in touch with ${cfg.siteName}: a question, a problem with the site, or anything else.`, pathName: 'contact/', depth: 1, current: null, hero, body, showStreet: 'parked' });
}
function contactThanksPage() {
  const hero = `    <h1>${T(`Sent. Thank you.`)}</h1>
    <p class="lede">${T(`Your message is in the inbox. You’ll hear back by email, usually within a few days.`)} <a href="${link('', 2)}">${T(`Back to the schools.`)}</a></p>`;
  return layout({ title: 'Message sent', description: 'Your message was sent.', pathName: 'contact/thanks/', depth: 2, current: null, hero, body: '', showStreet: 'parked', noindex: true });
}
function contactPhp() {
  return `<?php
// Receives the contact form. Generated by build.mjs; edit it there.
${mailerPhp()}
$TO = ${JSON.stringify(cfg.contactEmail)};
$SITE = ${JSON.stringify(cfg.siteName)};

function fail($msg, $code) {
  http_response_code($code);
  header('Content-Type: text/html; charset=utf-8');
  echo '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Not sent</title><link rel="stylesheet" href="../assets/site.css${CSS_V}"></head><body><main class="wrap"><h1>That did not send</h1><p>' . htmlspecialchars($msg, ENT_QUOTES, 'UTF-8') . '</p><p><a href="./">Go back and try again</a></p></main></body></html>';
  exit;
}
function field($key, $max) {
  $v = (isset($_POST[$key]) && is_string($_POST[$key])) ? trim($_POST[$key]) : '';
  $v = str_replace(chr(0), '', $v);
  return function_exists('mb_substr') ? mb_substr($v, 0, $max, 'UTF-8') : substr($v, 0, $max);
}
function one_line($v) {
  return trim(preg_replace('/[\\r\\n\\t]+/', ' ', $v));
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
  header('Location: ./', true, 303);
  exit;
}
// A hidden field people never see. If it is filled in, a bot did it: act as if it worked.
if (field('company', 200) !== '') {
  header('Location: thanks/', true, 303);
  exit;
}
$name = one_line(field('name', 100));
$email = one_line(field('email', 150));
$topic = one_line(field('topic', 60));
$message = field('message', 4000);
if ($message === '') fail('Please write a message.', 400);
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('Please add your email address, so we can write back.', 400);
if (substr_count(strtolower($message), 'http') > 4) fail('That has too many links for us to accept. Please trim it and try again.', 400);
// At most 5 messages from one address in an hour.
$file = dirname($_SERVER['DOCUMENT_ROOT']) . '/phillyafterschool-contact-times.json';
$who = substr(hash('sha256', isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : ''), 0, 16);
$times = @json_decode((string) @file_get_contents($file), true);
if (!is_array($times)) $times = array();
$recent = array();
foreach ($times as $k => $list) { if (!is_array($list)) continue; $keep = array(); foreach ($list as $t) { if (is_int($t) && $t > time() - 3600) $keep[] = $t; } if ($keep) $recent[$k] = $keep; }
if (isset($recent[$who]) && count($recent[$who]) >= 5) fail('That’s a lot of messages in an hour. Please try again later, or email ' . $TO . '.', 429);
$recent[$who][] = time();
@file_put_contents($file, json_encode($recent), LOCK_EX);

$body = "Topic: $topic\\n" . "Name: $name\\n" . "Email: $email\\n\\n" . "Message:\\n$message\\n";
$subject = one_line("[$SITE] Contact: $topic" . ($name !== '' ? " ($name)" : ''));
// "contact": the mailbox script hands it to the site like mail a person wrote, answering the Reply-To address.
$headers = array('From: ' . $SITE . ' <' . $TO . '>', 'Reply-To: ' . $email, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', 'X-PAS-Kind: contact');
$sent = pas_postmark($SITE, $TO, $TO, $subject, $body, '', isset($email) ? (string) $email : '', 'contact') === 1 || @mail($TO, '=?UTF-8?B?' . base64_encode($subject) . '?=', $body, implode("\\r\\n", $headers));
$log = dirname($_SERVER['DOCUMENT_ROOT']) . '/phillyafterschool-suggestions.log';
$saved = @file_put_contents($log, date('c') . ($sent ? ' (emailed)' : ' (EMAIL FAILED)') . "\\n" . $body . "----\\n", FILE_APPEND | LOCK_EX);
if (!$sent && $saved === false) fail('Something went wrong on our side. Please email ' . $TO . ' instead.', 500);
header('Location: thanks/', true, 303);
exit;
`;
}

// ---------- days off: when district schools are closed, and who runs something ----------
// ---------- a page for each day, or break, that school is closed ----------
// One page per entry on the district's calendar that is still to come: who has posted a camp for it, who runs camps
// on days off but hasn't posted this one, and the way to the planner. People look these up by name and date
// ("Election Day camp"), so each gets its own address. A day nobody has posted a camp for is kept out of the index;
// once a day has passed its address is sent to the days-off page (.htaccess).
const fullDay = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
const monthDay = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
function dayOffPage(d) {
  const D = 2;
  const one = d.dates.length === 1;
  const open = campsOn(d), rest = campPrograms.filter(p => !open.includes(p));
  const label = dayLabel(d), year = d.date.slice(0, 4);
  const when = d.end ? `${monthDay(d.date)} to ${monthDay(d.end)}` : fullDay(d.date);
  const i = offDays.indexOf(d), prev = offDays[i - 1], next = offDays[i + 1];
  const short = x => x.end ? `${shortDate(x.date)} – ${shortDate(x.end)}` : dayDate(x.date);
  const shaped = open.map(p => shapeFor('off', p));
  const cards = open.map((p, i) => {
    const mine = p.daysOff.dates.filter(x => d.dates.includes(x));
    const served = servedBy(p), o = p.daysOff;
    const ages = o.ageMin && o.ageMax ? `${o.ageMin}–${o.ageMax}` : o.ageMin ? `${o.ageMin} and up` : o.ageMax ? `up to ${o.ageMax}` : '';
    return `<article class="prog offprog" id="${esc(p.id)}" ${itemAttrs(shaped[i], [...programHoods(p), ...served.map(s => s.shortName)])}>
  <div class="top"><h3><a href="${link(programPath(p), D)}">${esc(fullName(p))}</a></h3><p class="tags">${p.types.map(t => `<span class="tag" style="--tc:${TYPE[t].color}">${esc(TYPE[t].label)}</span>`).join('')}</p></div>
  <dl>${o.hours ? `<dt>Hours</dt><dd>${esc(o.hours)}</dd>` : ''}
  ${o.cost ? `<dt>Cost</dt><dd>${esc(o.cost)}</dd>` : ''}
  ${ages ? `<dt>Ages</dt><dd>${esc(ages)}</dd>` : ''}
  <dt>What it runs</dt><dd>${esc(p.daysOff.summary)}</dd>
  ${one ? '' : `<dt>Days it has posted</dt><dd>${esc(mine.map(shortDate).join(', '))}${mine.length < d.dates.length ? `, ${mine.length} of the ${d.dates.length} weekdays` : ', every weekday of the break'}.</dd>`}
  ${programAddress(p) ? `<dt>Where</dt><dd>${esc(programAddress(p))}</dd>` : ''}
  ${served.length ? `<dt>On school days</dt><dd>${esc(servedSummary(p))}.</dd>` : ''}</dl>
  <div class="actions"><a class="btn primary needs-js" href="${link(offPath, D)}?add=${esc(p.id)}#d-${mine.sort()[0] || d.dates[0]}">${one ? T(`Save to your plan for {day}`, { day: shortDate(d.date) }) : T(`Save to your plan for the break`)}</a><a class="btn" data-track="camp" href="${esc(outUrl(p.daysOff.url, { type: 'camp', program: p }))}" target="_blank" rel="noopener">${T(`Sign up on the camp’s site`)}</a><a class="btn quiet" href="${link(programPath(p), D)}">${T(`Full listing`)}</a></div>
  <p class="src">Checked ${longDate(p.lastVerified)}. Sources: ${sourceLinks(p.daysOff.sources, p)}</p>
</article>`;
  }).join('\n');
  const hero = `    <p class="where"><a href="${link(dayCampsPath, D)}">${T(`Days off from school`)}</a></p>
    <h1>${one ? T(`{name}: camps for the day off`, { name: label }) : T(`{name}: camps for the break`, { name: label })}</h1>
    <p class="lede">${one ? T(`Philadelphia’s district schools are closed on {when}.`, { when }) : T(`Philadelphia’s district schools are closed from {when}.`, { when })} ${open.length ? (open.length === 1 ? T(`One program listed here has posted a camp for it.`) : T(`{n} programs listed here have posted a camp for it.`, { n: open.length })) : T(`No program listed here has posted a camp for it yet.`)}</p>
    ${one ? '' : `<div class="facts"><span><b>${d.dates.length}</b> weekdays off</span></div>`}`;
  const body = `<div style="display:contents">
${d.note ? `<p class="flag">${esc(d.note)}</p>` : ''}
<section class="section" id="open">
  <h2>${open.length ? (one ? T(`Open that day`) : T(`Open during the break`)) : T(`Nothing posted yet`)}</h2>
  ${open.length ? `<p>${T(`A program is listed here only when its own website names this date. Spots fill, so check with the program before you count on one.`)}</p>
${open.length > 2 ? filterBar({ list: shaped, depth: D, show: { grade: false, age: true, day: false, cost: false }, near: true, focus: 'near', focusNoun: 'camps', searchLabel: `Looking for a particular camp?`, placeholder: 'A name or a neighborhood, or try art, sports…' }).replace('data-filters', 'data-filters data-noschool data-noun="camp" data-nouns="camps"') + noMatch(D) : ''}
${cards}` : `<p>${T(`None of the programs here that run camps on days off had this date on its website when we checked. Some post their dates a few weeks ahead, so ask the ones below.`)}</p>`}
  <div class="actions"><a class="btn primary needs-js" href="${link(offPath, D)}#d-${d.dates[0]}">${one ? T(`Plan this day for each child`) : T(`Plan the break for each child`)}</a><a class="btn" href="${link(dayCampsPath, D)}#days">${T(`All days off this year`)}</a></div>
</section>
${rest.length ? `<section class="section" id="ask">
  <h2>${T(`Run camps on days off, with this one not posted`)}</h2>
  <p>${T(`These programs run camps on some days school is closed. Their sites didn’t list this date when we checked, so ask.`)}</p>
  <ul class="plain day-rest">
${rest.map(p => `    <li><a href="${link(programPath(p), D)}">${esc(fullName(p))}</a>${programHoods(p).length ? ` <span class="hint">${esc(programHoods(p).join(', '))}</span>` : ''}</li>`).join('\n')}
  </ul>
</section>` : ''}
<section class="notes">
  <h2>${T(`Before you book`)}</h2>
  <ul>
    <li>${T(`These are the School District of Philadelphia’s dates. Charter and private schools set their own calendars, so check yours.`)}</li>
    <li>${T(`Hours, prices and ages are on each program’s own page. Confirm with the program before you count on a spot.`)}</li>${ALERTS ? `
    <li>${T(`Want a heads-up before each day off?`)} <a href="${link(alertsPath, D)}">${T(`Get them by email.`)}</a></li>` : ''}
  </ul>
  <p class="day-nav">${prev ? `<a href="${link(dayPath(prev), D)}">← ${esc(short(prev))}: ${esc(dayLabel(prev))}</a>` : ''}${prev && next ? ' ' : ''}${next ? `<a href="${link(dayPath(next), D)}">${esc(short(next))}: ${esc(dayLabel(next))} →</a>` : ''}</p>
  <p class="src">Calendar: <a href="${esc(daysOff.source.url)}" target="_blank" rel="noopener">${esc(daysOff.source.label)}</a>, ${esc(daysOff.schoolYear)}, checked ${longDate(daysOff.checked)}.</p>
</section>
</div>`;
  const generic = /professional development|conferences/i.test(d.name);
  const title = d.end ? `${label} camps in Philadelphia, ${shortDate(d.date)} to ${shortDate(d.end)}` : generic ? `No school ${monthDay(d.date)}, ${year}: day camps in Philadelphia` : `${label} ${year}: day camps in Philadelphia (${shortDate(d.date)})`;
  const description = open.length
    ? `${open.length} day ${open.length === 1 ? 'camp' : 'camps'} listed for ${label}, ${when}, ${year}, when Philadelphia district schools are closed: what each runs, where it is and how to sign up.`
    : `Philadelphia district schools are closed for ${label}, ${when}, ${year}. No listed program has posted a camp for it yet; see which ones run camps on days off.`;
  const url = `${cfg.siteUrl}/${dayPath(d)}`;
  return layout({
    title, description, pathName: dayPath(d), depth: D, current: dayCampsPath, hero, body, showStreet: 'dayoff', noindex: !open.length,
    shareImage: { page: true, alt: `${cfg.siteName}: ${label}, ${when}. Camps for the day off school` },
    jsonLd: { '@context': 'https://schema.org', '@graph': [
      { '@type': 'ItemList', name: `${label}: day camps`, itemListElement: open.map((p, n) => ({ '@type': 'ListItem', position: n + 1, name: fullName(p), url: `${cfg.siteUrl}/${programPath(p)}` })) },
      { '@type': 'BreadcrumbList', itemListElement: [[cfg.siteName, cfg.siteUrl + '/'], ['Days off from school', `${cfg.siteUrl}/${dayCampsPath}`], [label, url]].map(([name, item], n) => ({ '@type': 'ListItem', position: n + 1, name, item })) },
    ] },
  });
}

// The days off: every weekday still to come that school is closed, who has posted a camp for each, the chart of
// both, and a card for each program that runs something. Two pages share them: the day-camps page (where = 'page'),
// which is the public, searchable one, and the planner, which keeps the chart as its "Who's open" view (where = 'plan').
function daysOffBits(D, where) {
  const noDates = campPrograms.filter(p => !p.daysOff.dates.some(x => x >= TODAY));
  const dated = campPrograms.filter(p => p.daysOff.dates.some(x => x >= TODAY));
  // every weekday still to come that school is closed, each with the break it belongs to and who has posted a camp for it
  const days = offDays.flatMap((d, bi) => d.dates.filter(x => x >= TODAY).map(x => ({ d: x, label: dayDate(x), name: d.name, b: bi, note: d.note || '', camps: campPrograms.filter(p => p.daysOff.dates.includes(x)).map(p => p.id) })));
  const head = days.map((x, i) => { const dt = utcDay(x.d); return `<th scope="col" data-w="${i}" title="${esc(x.name)}"><span>${MONTH_NAMES[dt.getUTCMonth()].slice(0, 3)}</span><b>${dt.getUTCDate()}</b><span class="vh">, ${esc(x.name)}</span></th>`; }).join('');
  const chartRows = dated.map(p => `<tr data-camp="${esc(p.id)}">
  <th scope="row"><a href="${where === 'page' ? '' : link(dayCampsPath, D)}#${esc(p.id)}">${esc(p.name)}</a><small>${esc([programHoods(p).join(', '), `${p.daysOff.dates.filter(x => x >= TODAY).length} posted`].filter(Boolean).join(' · '))}</small></th>
  ${days.map((x, i) => x.camps.includes(p.id) ? `<td class="on exact" data-w="${i}"><span class="vh">Open</span></td>` : `<td data-w="${i}"></td>`).join('')}
</tr>`).join('\n');
  const cards = campPrograms.map(p => listRow('off', p, D)).join('\n');   // one row each, like every other list
  const chartSection = `<section class="section sum-chart-section${where === 'page' ? '' : ' when-in'}" id="chart" data-jump-to="Who’s open">
  <h2>${T(`Who’s open each day off`)}</h2>
  <div class="off-chart-block" id="off-chart-block">
  <p>${T(`Each column is a day district schools are closed. A filled box means the program’s own site lists a camp that day. The chart scrolls sideways.`)} ${where === 'page' ? '' : `<span class="needs-js${GATE ? ' when-in' : ''}">${T(`Tap a box to put that day in your plan.`)}</span>`}</p>
  <p class="sum-key"><span><i class="k exact"></i>${T(`Camp posted`)}</span>${where === 'page' ? '' : `<span class="needs-js${GATE ? ' when-in' : ''}"><i class="k picked"></i>${T(`In your plan`)}</span>`}</p>
  <p class="hint" id="off-chart-note" aria-live="polite"></p>
  ${dated.length ? `<div class="sum-chart-wrap" role="region" aria-label="Who’s open each day off" tabindex="0">
    <table class="sum-chart off-chart">
      <thead><tr><th scope="col">Program</th>${head}</tr></thead>
      <tbody>
${chartRows}
      </tbody>
    </table>
  </div>` : `<p class="hint">${T(`No listed program has posted a camp date yet.`)}</p>`}
  </div>
</section>
`;
  return { noDates, dated, days, chartSection, cards };
}
const offFacts = () => `<div class="facts">
      <span>School year <b>${esc(daysOff.schoolYear)}</b></span>
      <span><b>${offDays.reduce((n, d) => n + d.dates.filter(y => y >= TODAY).length, 0)}</b> days off to come</span>
    </div>`;
// /day-camps/: who's open each day off, the days themselves, and who runs camps. The page people find from search.
// The "Get a heads-up before each day off" box: the follow box for the days-off round-up (or the plain sign-up form
// before accounts). Not on the day-camps page any more; kept for wherever it goes next.
const headsUpBox = D => datesBox(D, { pick: true, place: 'days_off', cls: 'wide', title: T(`Get a heads-up before each day off`), lede: T(`An email at least {n} days ahead, with the listed programs running a camp that day.`, { n: LEAD.dayoff }), hint: T(`Sign-up dates reach you the morning after they’re posted here, then again the day before and at about 8 that morning. Days off come in a {day} round-up.`, { day: SEND_DAY_NAME }), old: { place: 'days_off', title: T(`Get a heads-up before each day off`), lede: T(`An email at least {n} days ahead, with the listed programs running a camp that day.`, { n: LEAD.dayoff }) } });
// /day-camps/: the programs that run something on days off, first, with the filters; the district's days as a second
// view of the same page. The "Who's open each day off" chart (daysOffBits().chartSection) and the heads-up box
// (headsUpBox) are built elsewhere for the planner and for wherever they go next.
function dayCampsPage() {
  const D = 1;
  const { noDates } = daysOffBits(D, 'page');
  const dc = typeSections('off', campPrograms, D);
  const hero = `    <h1>${T(`School’s closed. What now?`)}</h1>
    <p class="lede">${T(`Who runs a camp or a full day when district schools are closed, by neighborhood, and every day off this year.`)}</p>`;
  const body = `<div style="display:contents">
${pageNav(`<div class="tabs view-switch page-views" id="off-page-views" role="group" aria-label="Programs or days" data-views="who">
  <button type="button" class="tab vs" data-view="who" aria-pressed="true">${T(`Programs`)}</button><button type="button" class="tab vs" data-view="days" aria-pressed="false">${T(`The days`)}</button>
</div>`)}
<section class="section" id="who" data-pane="who">
  <h2>${T(`Who runs something when school is closed`)}</h2>
  <p>${T(`{n} listed programs say they run camps or full days on days off. Children from any school can go, so start from where you live. {m} of them had no dates on their site when we checked, so ask which days they cover.`, { n: campPrograms.length, m: noDates.length })}</p>
  ${lowCost().offFree.length && lowCost().count >= 3 ? `<p><a href="${link(freeCampsPath + '#days-off', D)}">${T(`Free day camps on days off`)}</a>: ${T(`the programs whose days-off camps cost nothing, with the free summer camps.`)}</p>` : ''}
  ${filterBar({ list: campPrograms.map(p => shapeFor('off', p)), depth: D, show: { grade: false, age: true, day: false }, near: true, focus: 'near', focusNoun: 'programs', searchLabel: `Looking for a particular program?`, placeholder: 'A name or a neighborhood, or try art, chess…' }).replace('data-filters', 'data-filters data-noschool')}
  ${noMatch(D)}
  ${dc.sections}
  ${planLine(T(`Pick a camp, or a day at home, for every day off this year.`), [[link(offPath, D), T(`Plan the days off`)]])}
</section>
<section class="section" id="days" data-pane="days">
  <h2>${T(`Days off still to come`)}</h2>
  <p>${T(`These are the School District of Philadelphia’s dates. A program is counted only when its own site lists that date.`)}</p>
  <ul class="plain off-dates">
${offDays.map(d => { const n = campsOn(d).length; return `    <li data-until="${d.until}"><a href="${link(dayPath(d), D)}"><b>${d.end ? `${shortDate(d.date)} – ${shortDate(d.end)}` : dayDate(d.date)}</b> <span>${esc(d.name)}</span></a> <span class="pill ${n ? 'onsite' : 'nearby'}">${n ? `${n} ${n === 1 ? 'camp' : 'camps'} posted` : 'None posted yet'}</span>${d.note ? ` <span class="hint">${esc(d.note)}</span>` : ''}</li>`; }).join('\n')}
  </ul>
  <p class="src">Calendar: <a href="${esc(daysOff.source.url)}" target="_blank" rel="noopener">${esc(daysOff.source.label)}</a></p>
</section>
<section class="section" id="plan-it">
  <h2>${T(`Plan each day off`)}</h2>
  <p>${T(`Choose where each child will be on each day school is closed, as a list or on a calendar, and tick each camp off as you sign up.`)}</p>
  <p><a class="btn primary" href="${link(offPath, D)}">${T(`Plan the days off`)}</a></p>
</section>
</div>`;
  return layout({
    title: `Day camps for days off school in Philadelphia`,
    description: `The after-school programs that run a camp or full-day care when School District of Philadelphia schools are closed in ${daysOff.schoolYear}, by neighborhood and age, and every day off this year.`,
    pathName: dayCampsPath, depth: D, current: dayCampsPath, hero, body, showStreet: 'dayoff',
    shareImage: { file: 'share-days-off.png', alt: `${cfg.siteName} day-off programs: a park on a morning with no school, a kite going up and a school bus parked` },
    jsonLd: { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [[cfg.siteName, cfg.siteUrl + '/'], ['Day-camp programs', `${cfg.siteUrl}/${dayCampsPath}`]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) },
  });
}
// /days-off/: the planner. Signed out, a tour of it; signed in, the plan, with the chart as one of its views.
function daysOffPage() {
  const D = 1;
  const { days, chartSection } = daysOffBits(D, 'plan');
  const hero = `    <h1>${T(`Plan the days off`)}</h1>
    <p class="lede">${T(`Choose where each child will be on every day school is closed, see who’s open on each, and tick off each camp as you sign up.`)}</p>${heroCta(D, 'daysoff')}
    ${offFacts()}`;
  // the ages a camp takes on days off: what its page posts for them, else its grades as ages; none when it posts neither
  const offAges = p => { const o = p.daysOff; if (o.ageMin || o.ageMax) return [o.ageMin || 3, o.ageMax || AGE_TOP]; const l = gradesToAges(p._grades); return l && l.length ? [+l[0], +l[l.length - 1]] : null; };
  const planData = {
    year: +String(daysOff.schoolYear).slice(0, 4), schoolYear: daysOff.schoolYear,
    programs: Object.fromEntries(campPrograms.map(p => [p.id, { name: p.name, url: p.daysOff.url, go: outUrl(p.daysOff.url, { type: 'camp', program: p }), href: link(programPath(p), D), color: TYPE[p.types[0]].color, hood: programHoods(p).join(', '), a: offAges(p), h: p.daysOff.hours || '', c: p.daysOff.cost || '', n: p.daysOff.dates.filter(x => x >= TODAY).length }])),
    todo: YEAR_PAGE ? link('to-do/', D) : '', site: cfg.siteUrl, qr: cardQr?.dayoff && cardQr.dayoff.text.toLowerCase().startsWith(cfg.siteUrl.toLowerCase() + '/') ? cardQr.dayoff.rows : null,
    days: days.map(({ note, ...x }) => x),
    page: `${cfg.siteUrl}/${offPath}`,
  };
  const body = `<div style="display:contents">
${jumpNav()}
<section class="section sum offsum needs-js-block${GATE ? ' gated' : ''}" id="plan" data-jump-to="Your plan" data-off-plan data-clarity-mask="true">
  <h2${gateIn}>${T(`Your days off`)}</h2>
  ${planShow('off', D)}
  <div${gateIn} style="display:contents">
  <p>${GATE ? T(`Choose where each child will be on each day school is closed. Your picks are saved on this device and in your profile, so they’re there on your other devices.`) : T(`Choose where each child will be on each day school is closed. Your picks are saved on this device and nowhere else.`)}</p>
  <div class="sum-kids"><div class="kids" id="off-kids" role="group" aria-label="Which child"></div><button type="button" class="clear" id="off-kid-add">Add a sibling</button><button type="button" class="clear" id="off-kid-drop" hidden>Remove this child</button></div>
  <details class="kids-edit" id="off-kid-edit">
    <summary>${T(`Name and age`)}</summary>
    <div class="sum-top off-top">
      <div class="field sum-name"><label for="off-name">${T(`First name (optional)`)}</label>
        <input id="off-name" type="text" maxlength="40" autocomplete="off"><span class="hint">${GATE ? T(`Only you see this. A nickname or an initial works.`) : T(`Stays on this device.`)}</span></div>
      <div class="field sum-age"><label for="off-age">${T(`Age (optional)`)}</label>
        <select id="off-age"><option value="">Any age</option>${Array.from({ length: 15 }, (_, i) => `<option value="${i + 3}">${i + 3}</option>`).join('')}</select><span class="hint">${T(`Shows the camps that take that age. Stays on this device.`)}</span></div>
    </div>
  </details>
  <div class="year-view-head off-view-head">
    <h3 id="off-view-h">${T(`Day by day`)}</h3>
    <span class="vs-pick" aria-hidden="true">${T(`Pick your visual mode!`)}<svg viewBox="0 0 48 24" focusable="false"><path d="M2 4c10 0 18 4 26 12l6 6M34 14v8h-8" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
    <div class="tabs view-switch board-views" id="off-views" role="group" aria-label="How to show the days">
      <button type="button" class="tab vs" data-view="list" aria-pressed="true">${T(`List`)}</button><button type="button" class="tab vs" data-view="cal" aria-pressed="false">${T(`Calendar`)}</button><button type="button" class="tab vs" data-view="chart" aria-pressed="false">${T(`Grid`)}</button><button type="button" class="tab vs" data-view="card" aria-pressed="false"><span class="vs-long">${T(`Share/Save`)}</span><span class="vs-short" aria-hidden="true">${T(`Share`)}</span></button>
    </div>
  </div>
  <div class="sum-tally main-tally"><div class="sum-strip" id="off-strip" aria-hidden="true"></div><p id="off-count" aria-live="polite"></p><p class="hint" id="off-open"></p><p class="off-todo-line" id="off-todo-line" aria-live="polite"></p></div>
  <div class="year-cal off-month" id="off-month" hidden></div>
  <div class="off-chart-slot" id="off-chart-slot" hidden></div>
  <ol class="sum-weeks off-days" id="off-days"></ol>
  <p class="hint share-empty" id="off-share-empty" hidden>${T(`Pick a camp or a day at home first. Then this is where you share the plan, add it to your calendar, make a picture of it and keep it in your profile.`)}</p>
  <div class="actions sum-tools" id="off-tools" hidden><button type="button" class="btn primary" id="off-share-text" hidden>Share the plan</button><button type="button" class="btn" id="off-cal">Add to calendar</button><button type="button" class="btn" id="off-copy">Copy the plan as text</button><button type="button" class="btn" id="off-print-list">Print the list</button><button type="button" class="clear" id="off-clear">Clear the plan</button></div>
  <p class="hint" id="off-status" aria-live="polite"></p>
  ${GROUPS ? `<div class="sum-profile" id="off-profile" ${groupsAttrs(D)} hidden></div>` : ''}
  <div class="card-maker sumcard" id="off-card" hidden>
    <h3>${T(`Make it a calendar`)}</h3>
    <p>${T(`One picture of every day off, or a calendar for each month, to print for the fridge or send to a sitter. Every child with a day planned is on it.`)}</p>
    <div class="card-grid">
      <div class="card-fields">
        <div class="sum-pages" id="off-pages" role="group" aria-label="Which calendar"></div>
        <div class="field">
          <label for="off-title">${T(`Title`)}</label>
          <input id="off-title" type="text" maxlength="40" placeholder="Our days off" autocomplete="off">
        </div>
        <div class="field">
          <label for="off-photo">${T(`A photo (optional)`)}</label>
          <input id="off-photo" type="file" accept="image/*">
          <span class="hint">${T(`The photo never leaves this device. The calendar is made here in your browser, nothing is uploaded, and the photo isn’t saved.`)}</span>
          <button type="button" class="clear" id="off-photo-clear" hidden>Remove the photo</button>
        </div>
        <div class="actions">
          <button type="button" class="btn primary" id="off-share" hidden>Share the calendar</button>
          <button type="button" class="btn" id="off-copy-pic" hidden>Copy picture</button>
          <button type="button" class="btn" id="off-save">Save as image</button>
          <button type="button" class="btn" id="off-save-all">Save all of them</button>
          <button type="button" class="btn" id="off-print">Print</button>
        </div>
        <p class="hint" id="off-card-status" aria-live="polite"></p>
      </div>
      <div class="card-preview"><canvas id="off-canvas" width="1080" height="1350" role="img" aria-label="Preview of the days-off calendar"></canvas></div>
    </div>
  </div>
  </div>
  <script type="application/json" id="off-data">${JSON.stringify(planData).replace(/</g, '\\u003c')}</script>
</section>
${chartSection}
<section class="section" id="more">
  <p><a class="btn" href="${link(dayCampsPath, D)}">${T(`Every day off this year, and who runs camps`)}</a></p>
  <p class="hint">${T(`Dates come from each program’s own website. Check with the program before you count on a spot.`)}</p>
</section>
</div>`;
  return layout({
    title: `Plan the days off school`,
    description: `A free planner for the days School District of Philadelphia schools are closed in ${daysOff.schoolYear}: where each child will be, who’s open, and what’s left to sign up for.`,
    pathName: offPath, depth: D, current: offPath, hero, body, next: GATE ? 'daysoff' : '', showStreet: 'dayoff', scripts: GROUPS ? groupsScript(D) : '',
    shareImage: { file: 'share-days-off.png', alt: `${cfg.siteName} day-off programs: a park on a morning with no school, a kite going up and a school bus parked` },
  });
}

// ---------- share groups (accounts, class codes) ----------
// "groups" in site.config.json turns them on. While "pilot" is true nothing links to them: the pages exist at
// /account/ and /groups/, and the block on the roster page only shows in a browser that has visited one of them.
// Premium listings: "off" (nothing anywhere), "preview" (only the people who hold a premium listing see its premium
// side, so it can be set up before it is public) or "on". PAS_PREMIUM overrides the setting for a test build.
const premiumMode = v => v === true || v === 'on' ? 'on' : v === 'preview' ? 'preview' : 'off';
const GROUPS = cfg.groups && cfg.contactEmail ? { premium: premiumMode(process.env.PAS_PREMIUM || cfg.groups.premium), photos: cfg.groups.photos === true || process.env.PAS_PHOTOS === '1', pilot: cfg.groups.pilot !== false, klaviyoList: cfg.groups.klaviyoList || '', google: /^[0-9a-z-]+\.apps\.googleusercontent\.com$/.test(cfg.groups.googleClientId || '') ? cfg.groups.googleClientId : '' } : null;
// Asks (Phase 14, Part 1; docs/requests.md): "requests" under "groups" lists the kinds of ask that are on. Part 1 knows
// one, "pickup": a parent asks a program to pick up from their school. Leave it out and nothing about asks is built,
// and the server answers "off". "requestRules" holds the numbers that shape them (each a whole number, 1 or more).
// "firstFollow": true adds one screen after "Finish your account" asking whether the new account wants its school's
// dates by email. Both are off until Josh sets them.
const REQUEST_KINDS = ['pickup'];
const REQUESTS = (() => {
  const want = GROUPS && !PREVIEW && Array.isArray(cfg.groups.requests) ? cfg.groups.requests : [];
  const odd = want.filter(k => !REQUEST_KINDS.includes(k));
  if (odd.length) console.log(`Note: site.config.json, groups.requests: ${odd.map(k => `"${k}"`).join(', ')} isn't a kind of ask this build knows (it knows ${REQUEST_KINDS.map(k => `"${k}"`).join(', ')}), so it is left off.`);
  return REQUEST_KINDS.filter(k => want.includes(k));
})();
const PICKUP_ASKS = REQUESTS.includes('pickup');
const REQUEST_RULES = (() => {
  const d = { open: 12, tell: 3, others: 3, spaceDays: 14 }, r = (cfg.groups && cfg.groups.requestRules) || {};
  for (const [k, v] of Object.entries(r)) if (k !== 'about' && (!(k in d) || !Number.isInteger(v) || v < 1)) { console.error(`\nsite.config.json: groups.requestRules.${k} must be one of ${Object.keys(d).join(', ')}, as a whole number of 1 or more\n`); process.exit(1); }
  return Object.fromEntries(Object.keys(d).map(k => [k, Number.isInteger(r[k]) ? r[k] : d[k]]));
})();
const FIRST_FOLLOW = !!GROUPS && !PREVIEW && cfg.groups.firstFollow === true;
// School closings (step P8; docs/closures.md): the two switches (see SWITCHES), and where and when the watch reads.
// "closures" in site.config.json holds the District's feed (source), its protocol page (page), the windows the watch
// reads in (months, and times in Philadelphia), and how many minutes apart its two reads must be (confirmMinutes).
// A school goes by the District's calendar, and so by its closings, unless it keeps its own calendar or is a charter.
const CL_SWITCH = Array.isArray(cfg.groups?.closures) ? cfg.groups.closures : [];
const CLOSURES = (() => {
  const c = cfg.closures || {};
  const families = !!GROUPS && CL_SWITCH.includes('families');
  const times = t => Array.isArray(t) && t.length === 2 && t.every(x => /^([01]\d|2[0-3]):[0-5]\d$/.test(x)) && t[0] < t[1];
  const windows = (Array.isArray(c.windows) ? c.windows : []).filter(w => w && Array.isArray(w.months) && w.months.every(m => Number.isInteger(m) && m >= 1 && m <= 12) && Array.isArray(w.times) && w.times.every(times));
  return { watch: !!GROUPS && (families || CL_SWITCH.includes('watch')), families, source: /^https:\/\/[^\s]+$/.test(c.source || '') ? c.source.replace(/\/$/, '') : '', page: /^https:\/\/[^\s]+$/.test(c.page || '') ? c.page : '',
    windows, confirm: Number.isInteger(c.confirmMinutes) && c.confirmMinutes >= 1 && c.confirmMinutes <= 60 ? c.confirmMinutes : 5 };
})();
const clDistrict = s => !s.calendar && !/\bcharter\b/i.test(s.name);
// What the API and the closings page know of each school: id, short name, the names a list on the District's page may
// use for it, and 1 when it goes by the District's calendar. The District's weekdays off (nothing is announced then).
const clSchools = () => schools.map(s => [s.id, s.shortName, [...new Set([s.name, s.shortName, ...(s.aliases || [])])], clDistrict(s) ? 1 : 0]);
const clOff = () => (daysOff?.days || []).flatMap(d => { const out = []; for (let x = d.date; x <= (d.end || d.date); x = isoAdd(x, 1)) out.push(x); return out; });
const closuresConf = () => ({ ...CLOSURES, schools: clSchools(), off: clOff() });
const closuresPhp = () => { const src = fs.readFileSync(path.join(ROOT, 'src/server/closures.php'), 'utf8'); return STAGING ? stagingSwap(src, ['cl_fetch'], 'src/server/closures.php') + '\n' + stagingPart('closures') : src; };   // a staging copy never reads the District's site
// A program's standing answers (closurePolicy, earlyPolicy in data/programs.json, from its own site, or set by its
// manager on /managers/), in the words the pages use. The API's cl_policy_words() and cl_early_words() say the same.
const CL_POLICY = { closed: 'Closed when schools close', allday: 'Open all day when schools close', normal: 'Open normal after-school hours when schools close', varies: 'Decides each time schools close' };
const CL_EARLY = { early: 'Picks up at the early time on early-dismissal days', usual: 'Opens at the usual time on early-dismissal days', ask: 'Ask it about early-dismissal days' };
// What a premium listing costs, and where it is paid for. The prices are whole dollars: "month" and "year" are what
// is charged now, "laterMonth" and "laterYear" the regular price a founding price gives way to (leave them out and
// nothing is said about a later price). "premiumPay" holds two Stripe Payment Links, made in Stripe by the owner: a
// link is a public address, not a key. Until both are there, signing up charges nothing and only tells the owner.
const PM_PRICE = (() => {
  const p = cfg.groups && cfg.groups.premiumPrice;
  if (!GROUPS || GROUPS.premium === 'off' || !p) return null;
  const whole = n => Number.isInteger(n) && n > 0 && n < 10000;
  if (!whole(p.month) || !whole(p.year) || (p.laterMonth !== undefined && !whole(p.laterMonth)) || (p.laterYear !== undefined && !whole(p.laterYear))) { console.error('\n' + 'site.config.json: groups.premiumPrice needs "month" and "year" in whole dollars ("laterMonth" and "laterYear" are optional)' + '\n'); process.exit(1); }
  return { month: p.month, year: p.year, laterMonth: p.laterMonth || 0, laterYear: p.laterYear || 0 };
})();
// The premium sign-up page is listed (linked from the managers page, in the sitemap, open to search engines) once
// premium is on for everyone. While premium is only being tried out ("preview"), it is reached by its address alone.
const PM_LISTED = !!PM_PRICE && GROUPS.premium === 'on' && !PREVIEW;
const PM_PAY = (() => {
  const env = (process.env.PAS_PM_PAY || '').split(',');   // a test build: "monthly link,yearly link"
  const p = process.env.PAS_PM_PAY === 'off' ? {} : env.length === 2 ? { month: env[0], year: env[1] } : (cfg.groups && cfg.groups.premiumPay) || {};   // "off": a test build with no links
  const ok = u => /^https:\/\/(buy|book)\.stripe\.com\/[A-Za-z0-9_\/-]{6,120}$/.test(u || '');
  if ((p.month || p.year) && !(ok(p.month) && ok(p.year))) { console.error('\n' + 'site.config.json: groups.premiumPay needs two Stripe Payment Links, "month" and "year", each starting https://buy.stripe.com/' + '\n'); process.exit(1); }
  if (ok(p.month) && ok(p.year) && GROUPS && GROUPS.premium === 'preview') console.warn('\nNote: premium is set to "preview" and has payment links: a program would be paying for extras that only it can see. Switch premium to "on" before sharing the sign-up page.');
  return ok(p.month) && ok(p.year) ? { month: p.month, year: p.year } : null;
})();
// Payments through Stripe (step P7; docs/program-managers.md, "Paying, and what Stripe tells the site"). Under "groups":
// "premiumBilling" is Stripe's no-code customer portal link (https://billing.stripe.com/p/login/…), shown as "Manage
// billing" to a manager whose premium is paid through Stripe. "stripeLinkIds" names which Payment Links count:
// { "premium": ["plink_…", "plink_…"] } (the monthly and yearly links), each id from the link's own page in Stripe's
// dashboard. A payment through any other link of the account (the Support page's, say) never turns anything on, even
// when it carries a listing's key. The Sponsored page is the "sponsored" switch; its tiles come with premium paid
// through Stripe. Links and their ids are public: no Stripe key is ever in this repository.
const STRIPE_CONF = (() => {
  const g = cfg.groups || {};
  const billing = g.premiumBilling || '';
  const ids = g.stripeLinkIds || {}, idList = k => [].concat(ids[k] === undefined ? [] : ids[k]);
  const bad = [];
  if (billing && !/^https:\/\/billing\.stripe\.com\/p\/login\/[A-Za-z0-9_]{4,80}$/.test(billing)) bad.push('groups.premiumBilling must be Stripe’s customer portal link, starting https://billing.stripe.com/p/login/');
  if (typeof ids !== 'object' || Array.isArray(ids) || Object.keys(ids).some(k => k !== 'premium')) bad.push('groups.stripeLinkIds takes "premium", a list of Payment Link ids');
  else if (idList('premium').some(x => typeof x !== 'string' || !/^plink_[A-Za-z0-9]{8,80}$/.test(x))) bad.push('groups.stripeLinkIds.premium must be Payment Link ids, each starting plink_');
  for (const k of ['sponsorPay', 'sponsorSlots']) if (g[k] !== undefined) bad.push(`groups.${k} is gone: a tile on the Sponsored page comes with premium now`);
  if (bad.length) { console.error('\nsite.config.json: ' + bad.join('; ') + '\n'); process.exit(1); }
  const links = { premium: idList('premium') };
  if (PM_PAY && !links.premium.length) console.log('Note: groups.premiumPay is set but groups.stripeLinkIds.premium is empty, so every premium payment waits on the Needs-you page instead of turning premium on. Add the two Payment Links’ ids (plink_…).');
  return { billing, links, sponsored: !!GROUPS && !PREVIEW && g.sponsored === true };
})();
const SPONSORED = STRIPE_CONF.sponsored;
// Every planner (the week, the days off, the summer, the calendar) needs a free account. Signed out, a short ask stands
// where the planner would be; the pages themselves stay public. "plannersNeedAccount": false under "groups" in
// site.config.json opens them again. The preview has no accounts to sign in to, so nothing is closed there.
const GATE = !!GROUPS && !PREVIEW && cfg.groups.plannersNeedAccount !== false;
const gateIn = GATE ? ' class="when-in"' : '';
// Sign-up dates need an account ("datesNeedAccount", a switch on /edit/switches/; docs/pages.md "Sign-up dates need an
// account"). Off in the preview, which has no accounts to sign in to.
const DATES_GATE = !!GROUPS && !PREVIEW && cfg.groups.datesNeedAccount === true;
// ---------- what each planner looks like, for someone who hasn't signed in ----------
// A made-up family's plan, drawn here and marked "Example", shown beside the ask on each planner's own page. The
// programs and camps in it are invented on purpose: a real listing shown here would be singled out over the others.
// The dates are real (the next days off, the summer's weeks), so the example reads like this year.
const EX = { chess: '#B4237A', sport: '#1F7A3A', art: '#C2410C', care: '#0F4D90', music: '#6B3FA0', nature: '#4D6B1F', stem: '#0E7C86', home: '#4D607A' };
function planExample(kind, o = {}) {
  const tag = o.plain ? '' : `<span class="ex-tag">${T(`Example`)}</span>`;
  const kids = `<span class="ex-kids" aria-hidden="true"><i class="on">Sam</i><i>Rae</i></span>`;
  const chip = (text, color, small) => `<span class="ex-chip" style="--tc:${color}">${esc(text)}${small ? `<small>${esc(small)}</small>` : ''}</span>`;
  const todo = `<span class="ex-chip todo">${T(`Not planned yet`)}</span>`;
  if (kind === 'week') {
    const days = [['Mon', [['Chess club', EX.chess, '3:15 to 4:30']]], ['Tue', [['Soccer', EX.sport, 'Picks up at dismissal']]], ['Wed', [['Art studio', EX.art, '3:30 to 5:00']]],
      ['Thu', [['Chess club', EX.chess, '3:15 to 4:30'], ['Piano lesson', EX.music, '5:15']]], ['Fri', [['Aftercare at school', EX.care, 'Until 6:00']]]];
    return `<figure class="ex ex-week" aria-label="An example of a week made with the week builder">
      <figcaption>${tag}<b>${T(`Sam’s week`)}</b>${kids}</figcaption>
      <ol class="ex-days">${days.map(([d, picks]) => `<li><b>${d}</b>${picks.map(([n, c, t]) => chip(n, c, t)).join('')}</li>`).join('')}</ol>
      <p class="ex-foot">${T(`Each child gets their own week. It adds up what the week costs, and makes one picture to text to a sitter.`)}</p>
    </figure>`;
  }
  if (kind === 'off') {
    const next = offDays.filter(d => (d.end || d.date) >= TODAY).slice(0, 4);
    const picks = [chip('Day camp at the art studio', EX.art, 'Camp posted for this day'), chip('At home or with family', EX.home), chip('Soccer day camp', EX.sport, 'Camp posted for this day'), todo];
    return `<figure class="ex ex-rows" aria-label="An example of a days-off plan">
      <figcaption>${tag}<b>${T(`Sam’s days off`)}</b>${kids}</figcaption>
      <ol class="ex-list">${next.map((d, i) => `<li><span class="ex-when"><b>${d.end ? `${shortDate(d.date)} – ${shortDate(d.end)}` : dayDate(d.date)}</b><small>${esc(dayLabel(d))}</small></span>${picks[i]}</li>`).join('')}</ol>
      <p class="ex-foot">${T(`Every day school is closed this year is on the list, as a list or on a calendar, with who has posted a camp for each.`)}</p>
    </figure>`;
  }
  if (kind === 'sum') {
    const P = summerPlan, weeks = P.weeks.slice(1, 6);
    const picks = [chip('Art camp', EX.art, 'About $320'), chip('Nature camp', EX.nature, 'About $290'), todo, chip('Soccer camp', EX.sport, 'About $275') + chip('Coding camp', EX.stem, 'Mornings'), chip('Theater camp', EX.music, 'About $340')];
    return `<figure class="ex ex-rows" aria-label="An example of a summer plan">
      <figcaption>${tag}<b>${T(`Sam’s summer`)}</b>${kids}</figcaption>
      <ol class="ex-list">${weeks.map((w, i) => `<li><span class="ex-when"><b>${esc(P.label(w))}</b></span>${picks[i]}</li>`).join('')}</ol>
      <p class="ex-foot">${T(`Every week from the last day of school to Labor Day, with the camps that run in each and what the summer adds up to.`)}</p>
    </figure>`;
  }
  // the year: one month of squares, drawn with the calendar's own styles
  const ahead = offDays.flatMap(d => d.dates).filter(x => x >= TODAY), count = {};
  ahead.forEach(x => { count[x.slice(0, 7)] = (count[x.slice(0, 7)] || 0) + 1; });
  const mk = Object.keys(count).sort().slice(0, 3).sort((a, b) => count[b] - count[a] || a.localeCompare(b))[0] || TODAY.slice(0, 7);
  const y = +mk.slice(0, 4), mo = +mk.slice(5) - 1, lead = new Date(Date.UTC(y, mo, 1, 12)).getUTCDay(), n = new Date(Date.UTC(y, mo + 1, 0, 12)).getUTCDate();
  const off = new Set(offDays.flatMap(d => d.dates).filter(x => x.slice(0, 7) === mk));
  const iso = d => `${mk}-${String(d).padStart(2, '0')}`, dow = d => new Date(Date.UTC(y, mo, d, 12)).getUTCDay();
  const school = Array.from({ length: n }, (_, i) => i + 1).filter(d => dow(d) > 0 && dow(d) < 6 && !off.has(iso(d)));
  const picture = school[Math.min(3, school.length - 1)], signup = school[Math.min(11, school.length - 1)];
  let nOff = 0;
  const marks = d => off.has(iso(d)) ? [['m-off', 'No school'], nOff++ % 3 === 2 ? ['m-kid m-todo', 'Not planned'] : ['m-kid', nOff % 2 ? 'Sam: Camp' : 'Sam: Home']]
    : [...(dow(d) === 3 && school.includes(d) ? [['m-own', 'Pretzel day']] : []), ...(d === picture ? [['m-own', 'Picture day']] : []), ...(d === signup ? [['m-reg', 'Sign-ups open']] : [])];
  let cells = Array.from({ length: lead }, () => '<td class="cal-pad"></td>');
  for (let d = 1; d <= n; d++) { const m = marks(d); cells.push(`<td${off.has(iso(d)) ? ' class="cal-off"' : ''}><div class="ex-day"><span class="cal-n">${d}</span>${m.length ? `<span class="cal-marks">${m.map(([c, t]) => `<span class="cal-m ${c}">${esc(t)}</span>`).join('')}</span>` : ''}</div></td>`); }
  while (cells.length % 7) cells.push('<td class="cal-pad"></td>');
  const rows = []; for (let i = 0; i < cells.length; i += 7) rows.push(`<tr>${cells.slice(i, i + 7).join('')}</tr>`);
  return `<figure class="ex ex-cal" aria-label="An example of a month on My kids’ calendar">
      <figcaption>${tag}<b>${MONTH_NAMES[mo]} ${y}</b>${kids}</figcaption>
      <table class="cal-grid"><thead><tr>${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => `<th scope="col">${d}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>
      <p class="ex-foot">${o.foot || T(`Days off, camp weeks, sign-up dates and your own dates on one calendar, month by month.`)}</p>
    </figure>`;
}
// ---------- the planners, for someone who hasn't signed in: a tour of what each one does ----------
// Where a planner would be, a signed-out visitor gets a page about it, the way a product page shows a product: one
// made-up example for each way of looking at the plan (a tab apiece), what it does, three steps, and one thing to
// press, "Create a free account". There is no "Log in" button here: it is at the top of every page, and on these
// pages it comes back to the planner (the layout's `next`). Everything shown is invented and marked "Example".
const SHOW_ICON = {
  kids: '<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9.5" r="2.5"/><path d="M2.5 20c.5-4 2.6-6 5.5-6s5 2 5.5 6M15.2 20c.2-2.8 1.3-4.3 2.8-4.3 1.7 0 2.9 1.5 3.3 4.3"/>',
  tick: '<rect x="3" y="3" width="18" height="18" rx="4.5"/><path d="M7.5 12.5l3 3 6-6.5"/>',
  devices: '<rect x="2.5" y="5" width="13" height="9.5" rx="1.5"/><path d="M1 18h14"/><rect x="16.5" y="8" width="6" height="11.5" rx="1.5"/>',
  picture: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="M4 18l5.5-5 3.5 3 3-2.5 4 4"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/>',
  coins: '<circle cx="12" cy="12" r="9"/><path d="M14.8 9.2c-.5-.9-1.5-1.4-2.8-1.4-1.7 0-2.9.8-2.9 2.1 0 3 5.9 1.3 5.9 4.3 0 1.3-1.3 2.1-3 2.1-1.4 0-2.5-.6-3-1.5M12 6v1.8M12 16.3V18"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  share: '<path d="M12 15V4M8 7.5l4-4 4 4M5 12v6.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V12"/>',
  chart: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 10h18M3 15h18M9 4v16M15 4v16"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0"/>',
  list: '<path d="M8.5 6.5H21M8.5 12H21M8.5 17.5H21"/><circle cx="4" cy="6.5" r="1.2"/><circle cx="4" cy="12" r="1.2"/><circle cx="4" cy="17.5" r="1.2"/>',
  dice: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="8.5" cy="8.5" r="1.1"/><circle cx="15.5" cy="8.5" r="1.1"/><circle cx="12" cy="12" r="1.1"/><circle cx="8.5" cy="15.5" r="1.1"/><circle cx="15.5" cy="15.5" r="1.1"/>',
  plus: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v9M7.5 12h9"/>',
  out: '<path d="M10 5H6.5A1.5 1.5 0 0 0 5 6.5v11A1.5 1.5 0 0 0 6.5 19h11a1.5 1.5 0 0 0 1.5-1.5V14M14 4h6v6M20 4l-8.5 8.5"/>',
};
const showIcon = k => `<span class="pshow-ic" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false">${SHOW_ICON[k]}</svg></span>`;
// The small picture beside each feature row of the tour: a simple drawing, not a screenshot, so a row reads at a
// glance. Drawn in the site's own colors; the accent is the row's --pc.
const MINI = {
  kids: `<rect x="14" y="14" width="56" height="22" rx="11" fill="var(--pc)"/><text x="42" y="30" text-anchor="middle" font-size="13" font-weight="700" fill="#fff">Sam</text><rect x="78" y="14" width="56" height="22" rx="11" fill="#E4EBF4"/><text x="106" y="30" text-anchor="middle" font-size="13" font-weight="700" fill="#0B2140">Rae</text>
    ${[0, 1, 2, 3, 4].map(i => `<rect x="${14 + i * 36}" y="50" width="30" height="56" rx="7" fill="#E4EBF4"/><rect x="${14 + i * 36}" y="${[62, 50, 70, 50, 58][i]}" width="30" height="${[44, 56, 36, 56, 48][i]}" rx="7" fill="${['var(--pc)', '#F3C613', 'var(--pc)', '#2C8444', '#F3C613'][i]}" opacity=".9"/>`).join('')}`,
  card: `<rect x="60" y="6" width="80" height="112" rx="12" fill="#0B2140"/><rect x="66" y="14" width="68" height="96" rx="8" fill="#fff"/><rect x="74" y="22" width="40" height="8" rx="4" fill="#0B2140"/>
    ${[0, 1, 2, 3, 4].map(i => `<rect x="74" y="${38 + i * 14}" width="12" height="8" rx="2" fill="#9AB0CC"/><rect x="90" y="${38 + i * 14}" width="${[36, 28, 36, 22, 30][i]}" height="8" rx="4" fill="${['var(--pc)', '#F3C613', 'var(--pc)', '#2C8444', '#F3C613'][i]}"/>`).join('')}
    <path d="M24 60 h22 m-8 -8 l8 8 -8 8" fill="none" stroke="var(--pc)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
  devices: `<rect x="10" y="22" width="112" height="70" rx="8" fill="#0B2140"/><rect x="16" y="28" width="100" height="58" rx="4" fill="#fff"/><rect x="0" y="92" width="132" height="8" rx="4" fill="#0B2140"/>
    ${[0, 1, 2, 3, 4].map(i => `<rect x="${24 + i * 17}" y="${[48, 40, 54, 40, 46][i]}" width="13" height="${[30, 38, 24, 38, 32][i]}" rx="4" fill="${['var(--pc)', '#F3C613', 'var(--pc)', '#2C8444', '#F3C613'][i]}"/>`).join('')}
    <rect x="146" y="10" width="46" height="100" rx="10" fill="#0B2140"/><rect x="151" y="18" width="36" height="84" rx="6" fill="#fff"/>
    ${[0, 1, 2, 3, 4].map(i => `<rect x="${156 + i * 5.4}" y="${[60, 52, 66, 52, 58][i]}" width="4" height="${[34, 42, 28, 42, 36][i]}" rx="2" fill="${['var(--pc)', '#F3C613', 'var(--pc)', '#2C8444', '#F3C613'][i]}"/>`).join('')}`,
  tick: `${[0, 1, 2].map(i => `<rect x="14" y="${12 + i * 36}" width="172" height="28" rx="8" fill="${i < 2 ? '#D6F3D2' : '#E4EBF4'}"/><rect x="22" y="${18 + i * 36}" width="16" height="16" rx="4" fill="${i < 2 ? '#2C8444' : '#fff'}" stroke="${i < 2 ? '#2C8444' : '#9AB0CC'}" stroke-width="2"/>${i < 2 ? `<path d="M25 ${26 + i * 36} l4 4 7 -8" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>` : ''}<rect x="48" y="${22 + i * 36}" width="${[70, 54, 80][i]}" height="8" rx="4" fill="${i < 2 ? '#1F5A22' : '#0B2140'}"/><rect x="${[126, 110, 136][i]}" y="${22 + i * 36}" width="40" height="8" rx="4" fill="${i < 2 ? '#8CC68A' : 'var(--pc)'}"/>`).join('')}`,
  cal: `<rect x="20" y="10" width="160" height="104" rx="10" fill="#fff" stroke="#9AB0CC" stroke-width="2"/><rect x="20" y="10" width="160" height="20" rx="10" fill="#0B2140"/><rect x="20" y="22" width="160" height="8" fill="#0B2140"/>
    ${[...Array(28)].map((_, i) => { const c = i % 7, r = Math.floor(i / 7); const on = [3, 4, 10, 17, 18, 19].includes(i); return `<rect x="${28 + c * 21}" y="${36 + r * 19}" width="17" height="15" rx="3" fill="${on ? 'var(--pc)' : '#E4EBF4'}"/>`; }).join('')}`,
  chart: `${[0, 1, 2].map(r => `<rect x="14" y="${18 + r * 32}" width="40" height="10" rx="5" fill="#0B2140"/>${[...Array(7)].map((_, c) => `<rect x="${62 + c * 18}" y="${14 + r * 32}" width="14" height="18" rx="3" fill="${[[1, 1, 1, 0, 1, 1, 1], [0, 1, 1, 0, 1, 0, 0], [1, 0, 1, 0, 1, 1, 1]][r][c] ? 'var(--pc)' : '#E4EBF4'}"/>`).join('')}`).join('')}<rect x="113" y="6" width="20" height="104" rx="5" fill="none" stroke="#F3C613" stroke-width="3"/>`,
  bell: `<rect x="14" y="30" width="172" height="60" rx="12" fill="#fff" stroke="#9AB0CC" stroke-width="2"/><rect x="26" y="42" width="40" height="36" rx="8" fill="var(--pc)"/><text x="46" y="57" text-anchor="middle" font-size="10" font-weight="700" fill="#fff">NOV</text><text x="46" y="72" text-anchor="middle" font-size="15" font-weight="800" fill="#fff">3</text><rect x="78" y="46" width="76" height="9" rx="4" fill="#0B2140"/><rect x="78" y="62" width="52" height="8" rx="4" fill="#9AB0CC"/><circle cx="168" cy="48" r="12" fill="#F3C613"/><path d="M164 52 h8 m-4 -10 a3 3 0 0 1 3 3 v4 h-6 v-4 a3 3 0 0 1 3 -3z" fill="none" stroke="#5C4700" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  cost: `<rect x="40" y="8" width="120" height="108" rx="8" fill="#fff" stroke="#9AB0CC" stroke-width="2"/>${[0, 1, 2].map(i => `<rect x="52" y="${22 + i * 18}" width="${[48, 36, 56][i]}" height="8" rx="4" fill="#9AB0CC"/><rect x="118" y="${22 + i * 18}" width="30" height="8" rx="4" fill="#0B2140"/>`).join('')}<rect x="52" y="78" width="96" height="2" fill="#9AB0CC"/><rect x="52" y="88" width="44" height="12" rx="4" fill="#0B2140"/><rect x="108" y="86" width="40" height="16" rx="6" fill="var(--pc)"/>`,
  lock: `<rect x="62" y="52" width="76" height="58" rx="12" fill="var(--pc)"/><path d="M78 52 v-14 a22 22 0 0 1 44 0 v14" fill="none" stroke="#0B2140" stroke-width="8" stroke-linecap="round"/><circle cx="100" cy="78" r="8" fill="#fff"/><rect x="97" y="80" width="6" height="14" rx="3" fill="#fff"/>`,
  out: `<rect x="14" y="28" width="120" height="64" rx="12" fill="#fff" stroke="#9AB0CC" stroke-width="2"/><rect x="26" y="42" width="60" height="9" rx="4" fill="#0B2140"/><rect x="26" y="60" width="44" height="8" rx="4" fill="#9AB0CC"/><rect x="100" y="52" width="24" height="24" rx="12" fill="var(--pc)"/><path d="M110 60 l6 4 -6 4" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M140 60 h30 m-10 -10 l10 10 -10 10" fill="none" stroke="var(--pc)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`,
};
const miniArt = k => `<span class="pshow-mini" aria-hidden="true"><svg viewBox="0 0 200 120" focusable="false">${MINI[k] || MINI.kids}</svg></span>`;
// The one thing to press, under a planner page's heading, for someone signed out.
const heroCta = (depth, next) => GATE ? `
    <p class="hero-cta when-out"><a class="btn primary big" href="${link('register/', depth)}?next=${next}" data-plan-cta="hero">${T(`Create a free account`)}</a><span>${T(`Free, with no password to remember: we email you a code, or you use Google.`)}</span></p>` : '';
// More made-up examples, for the views the short ones above don't cover.
function showExample(kind, o = {}) {
  const tag = o.plain ? '' : `<span class="ex-tag">${T(`Example`)}</span>`;
  const kids = `<span class="ex-kids" aria-hidden="true"><i class="on">Sam</i><i>Rae</i></span>`;
  const chip = (text, color, small, cls) => `<span class="ex-chip${cls ? ' ' + cls : ''}" style="--tc:${color}">${esc(text)}${small ? `<small>${esc(small)}</small>` : ''}</span>`;
  const ahead = offDays.flatMap(d => d.dates.map(x => ({ d: x, name: dayLabel(d) }))).filter(x => x.d >= TODAY);
  const month = ({ mk, marks, off, label, foot }) => {
    const y = +mk.slice(0, 4), mo = +mk.slice(5) - 1, lead = new Date(Date.UTC(y, mo, 1, 12)).getUTCDay(), n = new Date(Date.UTC(y, mo + 1, 0, 12)).getUTCDate();
    const iso = d => `${mk}-${String(d).padStart(2, '0')}`;
    let cells = Array.from({ length: lead }, () => '<td class="cal-pad"></td>');
    for (let d = 1; d <= n; d++) { const m = marks(iso(d), new Date(Date.UTC(y, mo, d, 12)).getUTCDay()); cells.push(`<td${off(iso(d)) ? ' class="cal-off"' : ''}><div class="ex-day"><span class="cal-n">${d}</span>${m.length ? `<span class="cal-marks">${m.map(([c, t, ink]) => `<span class="cal-m ${c}"${ink ? ` style="--mk:${ink}"` : ''}>${esc(t)}</span>`).join('')}</span>` : ''}</div></td>`); }
    while (cells.length % 7) cells.push('<td class="cal-pad"></td>');
    const rows = []; for (let i = 0; i < cells.length; i += 7) rows.push(`<tr>${cells.slice(i, i + 7).join('')}</tr>`);
    return `<figure class="ex ex-cal" aria-label="${esc(label)}">
      <figcaption>${tag}<b>${MONTH_NAMES[mo]} ${y}</b>${kids}</figcaption>
      <table class="cal-grid"><thead><tr>${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => `<th scope="col">${d}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>
      <p class="ex-foot">${foot}</p>
    </figure>`;
  };
  const chart = ({ label, title, first, cols, rows, picked, foot }) => `<figure class="ex ex-chart" aria-label="${esc(label)}">
      <figcaption>${tag}<b>${title}</b>${kids}</figcaption>
      <div class="ex-chart-in"><table><thead><tr><th scope="col">${first}</th>${cols.map(([a, b]) => `<th scope="col"><span>${esc(a)}</span><b>${esc(b)}</b></th>`).join('')}</tr></thead>
      <tbody>${rows.map(([name, sub, on], r) => `<tr><th scope="row">${esc(name)}<small>${esc(sub)}</small></th>${cols.map((_, c) => { const p = picked.some(([a, b]) => a === r && b === c); return on.includes(c) ? `<td class="on${p ? ' picked' : ''}"><i></i></td>` : '<td></td>'; }).join('')}</tr>`).join('')}</tbody></table></div>
      <p class="ex-foot">${foot}</p>
    </figure>`;
  const monDay = iso => { const d = utcDay(iso); return [MONTH_NAMES[d.getUTCMonth()].slice(0, 3), String(d.getUTCDate())]; };
  if (kind === 'off-list') {
    const next = offDays.filter(d => (d.end || d.date) >= TODAY).slice(0, 4);
    const picks = [chip('Day camp at the art studio', '#2C8444', '✓ Signed up', 'ok'), chip('At home or with family', EX.home), chip('Soccer day camp', '#B88A00', 'Still to sign up', 'need'), `<span class="ex-chip todo">${T(`Not planned yet`)}</span>`];
    return `<figure class="ex ex-rows" aria-label="An example of a days-off plan, as a list">
      <figcaption>${tag}<b>${T(`Sam’s days off`)}</b>${kids}</figcaption>
      <ol class="ex-list">${next.map((d, i) => `<li><span class="ex-when"><b>${d.end ? `${shortDate(d.date)} – ${shortDate(d.end)}` : dayDate(d.date)}</b><small>${esc(dayLabel(d))}</small></span>${picks[i]}</li>`).join('')}</ol>
      <p class="ex-foot">${T(`Every day school is closed this year is on the list, with who has posted a camp for each.`)}</p>
    </figure>`;
  }
  if (kind === 'off-cal') {
    const count = {}; ahead.forEach(x => { count[x.d.slice(0, 7)] = (count[x.d.slice(0, 7)] || 0) + 1; });
    const mk = Object.keys(count).sort().slice(0, 3).sort((a, b) => count[b] - count[a] || a.localeCompare(b))[0] || TODAY.slice(0, 7);
    const off = new Set(offDays.flatMap(d => d.dates).filter(x => x.slice(0, 7) === mk)), order = [...off].sort();
    const state = [['m-kid m-ok', '✓ Art camp', '#2C8444'], ['m-kid m-need', 'Soccer camp', '#B88A00'], ['m-kid', 'At home', '#1763B8'], ['m-kid m-todo', 'Not planned', '#1763B8']];
    return month({ mk, off: x => off.has(x), label: 'An example of a days-off plan, on a calendar', foot: T(`Green is signed up, yellow is still to sign up for, and a dashed day has no plan yet.`),
      marks: x => off.has(x) ? [['m-off', 'No school'], state[order.indexOf(x) % 4]] : [] });
  }
  if (kind === 'off-chart') {
    const cols = ahead.slice(0, 6).map(x => monDay(x.d));
    return chart({ label: 'An example of the chart of who is open on each day off', title: T(`Who’s open each day off`), first: 'Program', cols, picked: [[0, 0], [1, 2]],
      rows: [['Art studio day camp', 'Ages 5–12', [0, 1, 2, 4]], ['Soccer day camp', 'Ages 6–13', [0, 2, 3, 5]], ['Chess and games camp', 'Ages 6–12', [1, 3, 4]], ['Rec center day camp', 'Free', [0, 1, 2, 3, 4, 5]]].map(r => [r[0], r[1], r[2].filter(c => c < cols.length)]),
      foot: T(`A filled box means the program has posted a camp for that day. A dark one is in the plan.`) });
  }
  if (kind === 'sum-cal') {
    const P = summerPlan, mk = `${summerYear}-07`, names = { 1: ['Art camp', EX.art], 2: ['Nature camp', EX.nature], 4: ['Soccer camp', EX.sport], 5: ['Theater camp', EX.music], 6: ['Art camp', EX.art] }, weekOf = {};   // the same summer as the list and the chart
    P.weeks.forEach((w, i) => { for (let n = 0; n < 5; n++) { const d = utcDay(w); d.setUTCDate(d.getUTCDate() + n); weekOf[d.toISOString().slice(0, 10)] = i; } });
    return month({ mk, off: () => false, label: 'An example of a summer plan, on a calendar', foot: T(`Each camp sits on the days it runs, so an open week is easy to spot.`),
      marks: x => { if (weekOf[x] === undefined) return []; const c = names[weekOf[x]]; return c ? [['m-kid', c[0], c[1]]] : [['m-kid m-todo', 'Not planned', '#1763B8']]; } });
  }
  if (kind === 'sum-chart') {
    const P = summerPlan, cols = P.weeks.slice(0, 8).map(monDay);
    return chart({ label: 'An example of the chart of when each camp runs', title: T(`When each camp runs`), first: 'Camp', cols, picked: [[0, 1], [1, 2], [2, 4], [3, 4], [4, 5], [0, 6]],
      rows: [['Art camp', 'Ages 5–12 · $320 a week', [1, 2, 3, 4, 5, 6]], ['Nature camp', 'Ages 6–11 · $290 a week', [0, 1, 2, 3]], ['Soccer camp', 'Ages 6–13 · $275 a week', [2, 3, 4, 5, 6, 7]], ['Coding camp', 'Ages 8–14 · mornings', [3, 4, 5]], ['Theater camp', 'Ages 7–13 · $340 a week', [4, 5, 6, 7]]].map(r => [r[0], r[1], r[2].filter(c => c < cols.length)]),
      foot: T(`Each column is a week, named by its Monday. A dark box is in the plan.`) });
  }
  if (kind === 'week-cost') {
    const rows = [['Chess club', 'Monday and Thursday · $18 a class', 648], ['Soccer', 'Tuesday · $15 a week', 270], ['Art studio', 'Wednesday · $28 a class', 504], ['Piano lesson', 'Thursday · $40 a lesson', 720], ['Aftercare at school', 'Friday · $35 a day', 630]];
    return `<figure class="ex ex-cost" aria-label="An example of what a week adds up to">
      <figcaption>${tag}<b>${T(`What Sam’s week comes to`)}</b>${kids}</figcaption>
      <ul class="ex-cost-list">${rows.map(([n, s, v]) => `<li><span>${esc(n)}<small>${esc(s)}</small></span><b>$${v}</b></li>`).join('')}<li class="total"><span>${T(`Half a school year`)}<small>${T(`18 weeks of school`)}</small></span><b>About $${rows.reduce((t, r) => t + r[2], 0).toLocaleString('en-US')}</b></li></ul>
      <p class="ex-foot">${T(`An estimate from each program’s published prices. It leaves out fees, discounts and financial aid.`)}</p>
    </figure>`;
  }
  if (kind === 'week-share') {
    const days = [['Mon', 'Chess club', EX.chess], ['Tue', 'Soccer', EX.sport], ['Wed', 'Art studio', EX.art], ['Thu', 'Chess club + Piano', EX.music], ['Fri', 'Aftercare at school', EX.care]];
    return `<figure class="ex ex-share" aria-label="An example of a week made into a picture to send">
      <figcaption>${tag}<b>${T(`One picture to send`)}</b></figcaption>
      <div class="ex-share-in">
        <div class="ex-card" aria-hidden="true"><span class="ex-card-brand"><i></i>Philly After School</span><b>Sam’s week</b>${days.map(([d, n, c]) => `<span class="ex-card-row" style="--tc:${c}"><i>${d}</i>${esc(n)}</span>`).join('')}</div>
        <ul class="ex-ways"><li>${T(`Text it to a sitter or the group chat`)}</li><li>${T(`Print it for the fridge or a teacher`)}</li><li>${T(`Or share the week itself with one person, who signs in and always sees the latest`)}</li></ul>
      </div>
    </figure>`;
  }
  if (kind === 'year-list') {
    const add = n => { const d = utcDay(TODAY); d.setUTCDate(d.getUTCDate() + n); while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };
    const rows = [...ahead.slice(0, 2).map((x, i) => [x.d, 'No school · ' + x.name, i ? chip('Sam: Soccer day camp', '#B88A00', 'Still to sign up', 'need') : chip('Sam: Day camp at the art studio', '#2C8444', '✓ Signed up', 'ok')]),
      [add(6), 'A date you added', chip('Picture day', '#0F4D90')], [add(13), 'Sign-ups', chip('Chess club: winter sign-ups open', '#CC3000')]].sort((a, b) => a[0].localeCompare(b[0]));
    return `<figure class="ex ex-rows" aria-label="An example of My kids’ calendar, as a list">
      <figcaption>${tag}<b>${T(`Coming up`)}</b>${kids}</figcaption>
      <ol class="ex-list">${rows.map(([d, s, c]) => `<li><span class="ex-when"><b>${dayDate(d)}</b><small>${esc(s)}</small></span>${c}</li>`).join('')}</ol>
      <p class="ex-foot">${o.foot || T(`The whole year in date order, from this week to Labor Day.`)}</p>
    </figure>`;
  }
  // the to-do list
  const d = ahead.slice(0, 3).map(x => dayDate(x.d));
  return `<figure class="ex ex-todo" aria-label="An example of the to-do list of camps to sign up for">
      <figcaption>${tag}<b>${T(`Camps to sign up for`)}</b>${kids}</figcaption>
      <ul class="ex-todo-list">
        <li><span class="ex-todo-name"><b>Day camp at the art studio</b><small>for Sam · 2 days</small></span><span class="ex-box">${esc(d[0] || 'Tue, Nov 3')}</span><span class="ex-box">${esc(d[1] || 'Wed, Nov 11')}</span><span class="ex-go">${T(`Go to its sign-up page`)}</span></li>
        <li><span class="ex-todo-name"><b>Soccer day camp</b><small>for Rae · 1 day</small></span><span class="ex-box on">${esc(d[2] || 'Mon, Nov 16')}</span><span class="ex-done">${T(`Signed up`)}</span></li>
      </ul>
      <p class="ex-foot">${T(`Putting a camp on your plan doesn’t sign your child up. Each camp waits here until you tick it.`)}</p>
    </figure>`;
}
function planShow(kind, depth) {
  if (!GATE) return '';
  const offLeft = offDays.reduce((n, d) => n + d.dates.filter(x => x >= TODAY).length, 0);
  const device = ['devices', T(`On your phone and your computer`), T(`Signed in, your plan is in your profile, so it’s there on every device.`)];
  const S = {
    week: { next: 'board', eye: T(`The week builder`), h: T(`See the whole week before it starts`),
      views: [['week', T(`The week`), planExample('week'), T(`Put a program on each afternoon, with its hours and when to pick up. Each child gets a week of their own.`)],
        ['cost', T(`Budget planning`), showExample('week-cost'), T(`The week adds itself up from each program’s published prices, so you see the half-year before you sign up for anything.`)],
        ['share', T(`Share it`), showExample('week-share'), T(`Turn the week into one picture for the group chat or the fridge, or share it with one person who signs in to see it.`)]],
      feats: [['kids', T(`A week for each child`), T(`Each child has their own week, and one for the term that’s coming.`)],
        ['card', T(`A card to text or print`), T(`One picture with each day’s programs and pickup times, made on your phone.`)], device],
      steps: [T(`Pick your school, then add a program to each afternoon.`), T(`Send it to whoever does pickup, or stick it on the fridge.`)] },
    off: { next: 'daysoff', eye: offLeft ? T(`{n} days off still to come this year`, { n: offLeft }) : T(`The day-camp planner`), h: T(`Every day school is closed, covered`),
      views: [['list', 'List', showExample('off-list'), T(`Every day off in order. Choose a camp or a day at home for each child, and tick a day once you’ve signed up.`)],
        ['cal', 'Calendar', showExample('off-cal'), T(`The same plan on a month of squares, so a break with no plan yet stands out before it sneaks up on you.`)],
        ['chart', 'Grid', showExample('off-chart'), T(`One chart of which programs have posted a camp for each day off. Tap a box and that day is in your plan.`)]],
      feats: [['tick', T(`Signed up? Tick it off`), T(`Each camp day waits on a to-do list, with a link to the camp’s sign-up page, until you tick it.`)],
        ['cal', T(`A calendar for the fridge`), T(`One picture of every day off, to print or send to a sitter.`)], device],
      steps: [T(`Choose where each child will be on each day off.`), T(`Tick off each camp as you sign up, and print the calendar.`)] },
    sum: { next: 'summer', eye: T(`{n} weeks of summer`, { n: summerCamps.length ? summerPlan.weeks.length : 0 }), h: T(`The whole summer on one page`),
      views: [['list', 'List', planExample('sum'), T(`Every week from the last day of school to Labor Day. Add a camp to each one, and the plan adds up what the summer costs.`)],
        ['cal', 'Calendar', summerCamps.length ? showExample('sum-cal') : '', T(`Month by month, with each camp on the days it runs and the open weeks easy to spot.`)],
        ['chart', 'Grid', summerCamps.length ? showExample('sum-chart') : '', T(`Which camps run which weeks, on one chart. Tap a box and that week is in your summer.`)]],
      feats: [['chart', T(`See the gaps`), T(`A week with nothing on it stands out, in June rather than the Friday before.`)],
        ['kids', T(`A summer for each child`), T(`Set an age and the camps narrow to the ones that take it.`)],
        ['cost', T(`What the summer adds up to`), T(`A running total from the weekly prices the camps post.`)]],
      steps: [T(`Add a camp to each week, for one child or for each of them.`), T(`Print the summer, or put the weeks in your phone’s calendar.`)] },
    year: { next: 'calendar', plain: true, h: T(`Sample calendar`),
      views: [['cal', 'Calendar', planExample('year', { plain: true, foot: T(`This is a sample. Yours will be populated with your kids, your schedule, and the plans you make.`) }), ''],
        ['list', 'List', showExample('year-list', { plain: true, foot: T(`This is a sample. Yours will be populated with your kids, your schedule, and the plans you make.`) }), '']],
      feats: [['bell', T(`Line up your sign-ups`), T(`Openings and deadlines for the programs and camps on your plans, on the days they happen.`)],
        ['cal', T(`Your own dates too`), T(`Picture day, a form that’s due: add them and they sit beside everything else.`)],
        ['lock', T(`Yours, and only yours`), T(`It lives in your account, with no public link. Share a week, or everything with a co-parent, only when you choose to.`)]],
      steps: [T(`Build a week, plan the days off, plan the summer: any or all.`), T(`Open one calendar and see the whole year.`)] },
    todo: { next: 'todo', eye: 'To do', h: T(`What’s left to sign up for, in one list`),
      views: [['todo', 'To do', showExample('todo'), T(`Plan the days school is closed and the weeks of summer, and each camp you pick lands here with a link to that camp’s own sign-up page. Tick it off once you’ve signed up.`)]],
      feats: [['tick', T(`Tick it off`), T(`A camp leaves the list when you tick it, and turns green on your plan.`)],
        ['out', T(`Straight to the sign-up page`), T(`Each camp has a link to the page where it takes sign-ups.`)], device],
      steps: [T(`Plan the days off and the summer: pick a camp for each day or week you need one.`), T(`Sign up at each camp, and tick it off here.`)] },
  }[kind];
  const go = where => `<a class="btn big ${where === 'end' ? 'pshow-go' : 'primary'}" href="${link('register/', depth)}?next=${S.next}" data-plan-cta="${where}">${T(`Create a free account`)}</a>`;
  const views = S.views.filter(v => v[2]);
  return `<div class="pshow when-out${S.plain ? ' pshow-plain' : ''}" data-acct-ask data-pshow="${kind}">
    <div class="pshow-tour">
      <div class="pshow-head">
        <div>${S.eye ? `<p class="pshow-eye">${S.eye}</p>` : ''}<h2>${S.h}</h2></div>
        ${views.length > 1 ? `<div class="pshow-switch"><span class="pshow-switch-label">${T(`See it as`)}</span><div class="tabs view-switch pshow-tabs" role="group" aria-label="Ways to look at it">${views.map(([id, label], i) => `<button type="button" class="tab vs" data-pv="${id}" aria-pressed="${i ? 'false' : 'true'}">${label}</button>`).join('')}</div></div>` : ''}
      </div>
      ${views.map(([id, label, fig, say], i) => { const nx = views[(i + 1) % views.length]; return `<div class="pshow-panel${S.plain ? ' plain' : ''}" data-pv="${id}">
        ${S.plain ? '' : `<div class="pshow-say"><b>${label}</b><p>${say}</p>${views.length > 1 ? `<p class="pshow-nextp"><button type="button" class="btn pshow-next" data-pv-next="${nx[0]}">${i + 1 < views.length ? 'Next: ' : 'Back to '}${nx[1]} <span aria-hidden="true">→</span></button></p>` : ''}</div>`}
        ${fig}
      </div>`; }).join('\n      ')}
    </div>
    <ul class="pshow-rows">
      ${S.feats.map(([ic, h, p], i) => `<li class="pshow-row${i % 2 ? ' flip' : ''}" style="--pc:${['#1763B8', '#6B3FA0', '#2C8444'][i % 3]}">${miniArt(ic)}<div><b>${h}</b><span>${p}</span></div></li>`).join('\n      ')}
    </ul>
    <ol class="pshow-steps">
      <li><b>${T(`Create a free account`)}</b></li>
      <li><b>${T(`Make your plan`)}</b></li>
      <li><b>${T(`Take it with you`)}</b></li>
    </ol>
    <div class="pshow-end">
      <div><b>${T(`It’s free for parents.`)}</b><span>${T(`No password: we email you a code, or you use Google.`)} ${T(`Started a plan on this phone or computer before? Log in at the top of the page.`)}</span></div>
      ${go('end')}
    </div>
  </div>`;
}
const groupsAttrs = depth => `data-groups data-root="${link('', depth) === './' ? '' : link('', depth).replace(/index\.html$/, '')}" data-index="${PREVIEW ? 'index.html' : ''}" data-api="${PREVIEW ? '' : link('groups/api.php', depth)}"${GROUPS.klaviyoList && ALERTS?.klaviyoKey ? ` data-kl-key="${esc(ALERTS.klaviyoKey)}" data-kl-list="${esc(GROUPS.klaviyoList)}"` : ''}${ALERTS ? ` data-dates-key="${esc(ALERTS.klaviyoKey)}" data-dates-list="${esc(ALERTS.listId)}"` : ''}${GROUPS.google && !PREVIEW ? ` data-google="${esc(GROUPS.google)}"` : ''} data-pilot="${GROUPS.pilot ? 1 : 0}"${YEAR_PAGE && !PREVIEW ? ' data-year="1"' : ''}${REQUESTS.length ? ` data-requests="${REQUESTS.join(',')}"` : ''}${FIRST_FOLLOW ? ' data-first-follow="1"' : ''}${GROUP_WHO ? ' data-group-who="1"' : ''}${EVENTS_FOLLOW ? ` data-events-follow="1"${SIGNUP_DATES ? ' data-dates-page="1"' : ''}` : ''}${KIDS && depth === 1 ? ` data-kids="${link('assets/kids-corner.js', depth)}${KIDS_V}" data-kids-data="${link('assets/kids-corner.json', depth)}${kidsDataV()}"` : ''}`;
// ---------- directors: which listings can be claimed, and how ----------
// Someone who runs a program claims its listing by signing in with an email address at the listing's own website
// address. That is proof enough for a program with its own site ("match"). Where the address is shared by many
// unrelated people (the city, the school district, a university, a booking or site-builder service) the claim waits
// for the site's owner ("manual"). A school's clubs listing is always manual.
const CLAIM_SHARED = ['philasd.org', 'coursestorm.com', 'jumbula.com', 'hisawyer.com', 'bigcartel.com', 'jackrabbitclass.com', 'squarespace.com', 'wixsite.com', 'wix.com', 'weebly.com', 'godaddysites.com', 'google.com', 'facebook.com', 'instagram.com', 'eventbrite.com', 'linktr.ee', 'mindbodyonline.com', 'recdesk.com', 'freelibrary.org', 'philaymca.org', 'schoolofrock.com', 'github.io', 'business.site', 'square.site', 'carrd.co', 'webflow.io', 'myshopify.com', 'weeblysite.com', 'wordpress.com', 'blogspot.com', 'mailchimpsites.com', 'strikingly.com', 'notion.site', 'sawyer.com', 'campbrainregistration.com', 'ultracamp.com', 'activenetwork.com', 'active.com', 'codeninjas.com', 'brooklynrobotfoundry.com'];
const baseDomain = u => { const parts = bareHost(u).replace(/:\d+$/, '').toLowerCase().split('.').filter(Boolean); return parts.length >= 2 ? parts.slice(-2).join('.') : parts.join('.'); };
// "pa.us" or "co.uk" is not one organisation's address: a website under one of those is checked by a person too.
const claimMode = (domain, always) => !domain || always || /\.(gov|edu)$/.test(domain) || /^(co|com|org|net|gov|edu|ac|k12|pa|nj|ny|de|md)\.[a-z]{2}$/.test(domain) || CLAIM_SHARED.includes(domain) ? 'manual' : 'match';
// Test listings (data/test-listings.json): pages for the site's owner to try the manager's side on, without touching
// a real program. Each is a program record with two extras: "claimDomain", the email domain that may claim it (the
// claim then stands at once, like any other whose address matches), and "premium": true to make it premium without
// a payment. A school under "schools" makes the test page read like a real program's; the school's page ignores it. They are kept out of the programs list altogether, so no list, count, search, filter, sitemap, alert or
// data file ever sees them: each has only its own page at /programs/<id>/ (marked noindex, linked from nowhere) and
// its place among the listings that can be claimed. On the managers page a name search doesn't find them; signing
// in with an address at the claim domain offers them, as it does for any listing at your own address.
const testListings = (fs.existsSync(path.join(ROOT, 'data/test-listings.json')) && GROUPS && !PREVIEW ? readJson('data/test-listings.json') : []).map(p => {
  const at = `data/test-listings.json, "${p.id || p.name}"`;
  const stop = m => { console.error(`\n${at}: ${m}\n`); process.exit(1); };
  if (!/^[a-z0-9-]+$/.test(p.id || '') || programs.some(x => x.id === p.id)) stop('id must be lowercase letters, numbers and dashes, and not the id of a real program');
  if (!/^[a-z0-9-]+\.[a-z]{2,}$/.test(p.claimDomain || '')) stop('claimDomain must be an email domain, such as example.org');
  for (const f of ['name', 'what', 'hours', 'cost', 'lastVerified', 'register']) if (!p[f]) stop(`missing ${f}`);
  for (const [sid, l] of Object.entries(p.schools || {})) if (!schools.some(s => s.id === sid) || !['onsite', 'pickup', 'nearby'].includes(l?.relation)) stop(`schools: "${sid}" must be a school on the site, with a relation of onsite, pickup or nearby`);
  return { ...p, hidden: true, schools: p.schools || {}, _grades: expandGrades(p.grades), _cls: {} };   // a school here only shapes the test page: the school's own page never lists it
});
// ---------- events from listings: the pages (step B1; docs/events.md) ----------
// On while the "events" switch is. An event belongs to one claimed listing (its host). Each gets a page of its own at
// /bulletin/<slug>/, a row on the bulletin at /bulletin/, an "Events" section on its listing's page, a line on its
// program's card, and a calendar file. Its page is built until its day has passed; then the address goes to the listing
// for good (.htaccess). One that is paused has no page, and its address goes to the listing for now.
const EVENTS = !!GROUPS && cfg.groups.events === true;
// Bringing events in from a page or a sheet (step B2): "eventsImport" on /edit/switches/, only with events on. The
// sheet's template is "eventsSheet" under "groups" in site.config.json, a Google Sheets link; without it, and without
// the Sheets API key on the host (phillyafterschool-sheets.key), only a page can be given.
const EVENTS_IMPORT = EVENTS && cfg.groups.eventsImport === true;
const EVENTS_SHEET = (() => {
  const v = cfg.groups && cfg.groups.eventsSheet;
  if (v === undefined || v === '') return '';
  if (typeof v !== 'string' || !/^https:\/\/docs\.google\.com\/spreadsheets\/d\/[A-Za-z0-9_-]{20,80}(\/[A-Za-z0-9_#=?&\/.-]*)?$/.test(v)) { console.error('\nsite.config.json: groups.eventsSheet must be a Google Sheets link, https://docs.google.com/spreadsheets/d/…\n'); process.exit(1); }
  return v;
})();
// The managers' page opening on the listing (step M3): "listingPage" on /edit/switches/. The menu's account button
// carries it (data-lp), so site.js draws a manager's button and groups.js the managers page and the account tabs from
// it; the API has it as "listingPage" for "What now?".
const LISTING_PAGE = !!GROUPS && cfg.groups.listingPage === true;
// The managers' page in a frame of its own (step M5): "listingFrame" on /edit/switches/, only with the listing's page on.
// The mark is on the page's own box (data-frame, in directorsPage()), and groups.js draws the frame for whoever has a
// listing. For a returning manager the few lines in the page's head read what the device already knows (the notes the
// menu's button goes by, and "pas-lf", 0 while no claim of theirs stands yet) before anything is drawn, so the public
// menu never flashes by. If the frame isn't up once the page has loaded (a script that didn't arrive), the public page
// shows. Not while the owner edits the site's wording ("pas-edit"): that needs the page's own words.
const LISTING_FRAME = LISTING_PAGE && cfg.groups.listingFrame === true;
const listingFrameHead = depth => `
<link rel="stylesheet" href="${link('assets/frame.css', depth)}${stamp('src/frame.css')}">
<script>(function(h){try{var s=localStorage;if(s.getItem('pas-in')==='1'&&s.getItem('pas-role')==='manager'&&+s.getItem('pas-claims')>0&&s.getItem('pas-lf')!=='0'&&s.getItem('pas-edit')!=='1')h.className+=' mf'}catch(e){}addEventListener('load',function(){if(!document.querySelector('.lf-top'))h.classList.remove('mf')})})(document.documentElement)</script>`;
// Who is in a share group (step C10): "groupWho" on /edit/switches/. The mark is on the page's own box (data-group-who, in
// groupsAttrs()), and groups.js goes by it for its words; the API has it as "groupWho".
const GROUP_WHO = !!GROUPS && cfg.groups.groupWho === true;
const PRIVACY_WHO = '2026-12-24';   // the day the privacy page's lines about it were written: they, and this date, show only while it is on, like PRIVACY_EVENTS
// "Get premium" in the frame's bar, and what premium includes as an item (step M6): "premiumCta" on /edit/switches/, only
// with the frame on. A mark on the page's own box too (data-pm-cta), which groups.js goes by.
const PREMIUM_CTA = LISTING_FRAME && cfg.groups.premiumCta === true;
// Following events, adding them, and the account's two tabs (step B3): "eventsFollow" on /edit/switches/, only with
// events on and the date emails set up.
const EVENTS_FOLLOW = EVENTS && !!ALERTS && cfg.groups.eventsFollow === true;
const PRIVACY_EVENTS = '2026-12-23';   // the day the privacy page's lines about it were written: they, and this date, show only while it is on ("privacyUpdated" in site.config.json is the page's date without them)
const EVENT_RULES = (() => {
  const d = { free: 1, max: 10, graceDays: 14, remindDays: 3, nearMiles: 1, daysAhead: 120, bulletinMin: 10 }, r = (cfg.groups && cfg.groups.eventsRules) || {};
  for (const [k, v] of Object.entries(r)) if (k !== 'about' && (!(k in d) || !Number.isInteger(v) || v < 1)) { console.error(`\nsite.config.json: groups.eventsRules.${k} must be one of ${Object.keys(d).join(', ')}, as a whole number of 1 or more\n`); process.exit(1); }
  return Object.fromEntries(Object.keys(d).map(k => [k, Number.isInteger(r[k]) ? r[k] : d[k]]));
})();
const bulletinPath = 'bulletin/';
const eventPath = e => `${bulletinPath}${e.slug}/`;
// Who hosts an event: the listing's name, its page, its website, its own street addresses with their places, its types
// and its neighborhoods. A program, a camp (its program's page when it is tied to one), or a hidden test listing.
function eventHost(key) {
  const id = String(key).slice(2), p = key[0] === 'p' ? programs.find(x => x.id === id) || testListings.find(x => x.id === id) : null, c = key[0] === 'c' ? summerCamps.find(x => x.id === id) : null;
  const x = p || c; if (!x) return null;
  return { key, name: p ? fullName(p) : c.name, camp: !!c, rec: x, to: depth => p ? link(programPath(p), depth) : campLink(c, depth), path: p ? programPath(p) : c.program ? programPath(programs.find(y => y.id === c.program)) : campPath(c),
    website: x.website, types: x.types || [], hoods: p ? programHoods(p) : c.neighborhoods || [],
    at: streetAddresses(x.address || '').map(a => { const ll = GEO[addressKey(a)]; return ll ? [a, ...ll] : [a]; }) };
}
// On a staging copy, three made-up events at the hidden test listings, so the pages can be looked at there before any
// program has posted one. Nowhere else.
const stagingEvents = () => {
  if (!STAGING || !EVENTS || !testListings.length) return [];
  const at = (n, list = [0, 1, 2, 3, 4, 5, 6]) => { let d = isoAdd(TODAY, n); while (!list.includes(weekday(d))) d = isoAdd(d, 1); return d; };
  const one = testListings[0], two = testListings[1] || one, base = { topics: ['music'], end: '', ages: 'All ages', cost: 'free', price: '', signup: 'none', link: '', note: '', from: 'form', status: 'live', posted: TODAY, rev: 1 };
  return [
    { ...base, id: 'b0000000001', slug: 'staging-example-open-house-0001', host: 'p:' + one.id, title: 'Example: an open house', kind: 'open-house', topics: ['art'], date: at(5, [6]), start: '10:00', end: '12:00', place: { address: '1901 S 9th St', ll: GEO['1901 s 9th st'] || [39.92545, -75.15956] }, note: 'Made up, for trying out the pages. Look around the studio and meet the teachers.' },
    { ...base, id: 'b0000000002', slug: 'staging-example-parents-night-out-0002', host: 'p:' + one.id, title: 'Example: a parents’ night out', kind: 'night-out', topics: ['games'], date: at(9, [5]), start: '17:00', end: '21:00', place: { name: 'The gym at the test listing' }, ages: 'Ages 4 and up', cost: 'paid', price: '$50 a child', signup: 'required', note: 'Made up. Drop the kids off and have an evening.' },
    { ...base, id: 'b0000000003', slug: 'staging-example-singalong-0003', host: 'p:' + two.id, title: 'Example: a singalong on Zoom', kind: 'family', date: at(12, [0]), start: '16:00', place: { online: true }, ages: 'Ages 2 to 8', status: 'cancelled', rev: 2, note: 'Made up, and cancelled, to show how that looks.' },
  ];
};
const eventOrder = (a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start) || a.title.localeCompare(b.title);
// What has a page now: today's and later ones, live or cancelled, whose listing is still here.
const shownEvents = !EVENTS ? [] : [...allEvents, ...stagingEvents()].filter(e => e.status !== 'paused' && e.date >= TODAY && eventHost(e.host)).sort(eventOrder);
const upcomingEvents = shownEvents.filter(e => e.status === 'live');
const eventsOf = (...keys) => shownEvents.filter(e => keys.includes(e.host));
const BULLETIN_LISTED = upcomingEvents.length >= EVENT_RULES.bulletinMin;   // until then it is built and unlisted

// "4 pm", "9:30 am", "noon"; "4 to 5:30 pm"; the day, short and long. The site's own words for an event's time are the
// same in src/server/events.php (ev_time), which says them when a manager changes one.
const evClock = (hm, ap = true) => { if (!hm) return ''; if (hm === '12:00') return 'noon'; const h = +hm.slice(0, 2), m = hm.slice(3); return `${h % 12 === 0 ? 12 : h % 12}${m === '00' ? '' : ':' + m}${ap ? (h >= 12 ? ' pm' : ' am') : ''}`; };
const evTime = e => !e.end ? evClock(e.start) : `${evClock(e.start, (+e.start.slice(0, 2) >= 12) !== (+e.end.slice(0, 2) >= 12) || e.end === '12:00')} to ${evClock(e.end)}`;
const evDay = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const evWhen = e => `${evDay(e.date)}, ${evTime(e)}`;
const evWhere = e => e.place.online ? 'Online' : e.place.onSignup ? 'The address is sent when you sign up' : [e.place.name, e.place.address].filter(Boolean).join(', ');
const evPrice = e => e.cost === 'free' ? 'Free' : e.price || 'There is a charge';
// The facts a manager can change with no new words, as one short sum (ev_facts_sum in src/server/events.php writes the
// same lines): the API compares it with what the manager has set since the pages were built.
const evFactsSum = e => createHash('sha256').update([e.date, e.start, e.end, e.place.name || '', e.place.address || '', e.place.online ? '1' : '', e.place.onSignup ? '1' : '', e.cost, e.price, e.status].join('\n')).digest('hex').slice(0, 16);
// The ages an event's own words name ("Ages 4 to 8", "6 and up", "Grades K to 5"), for the age filter; null when they
// name none ("All ages"), which every age matches.
const evAges = t => {
  const s = String(t).toLowerCase(), g = /grades?\s+(pre-?k|k|\d)\s*(?:to|-|–|through)\s*(\d|8)/.exec(s);
  if (g) { const at = x => /pre/.test(x) ? 4 : x === 'k' ? 5 : +x + 5; return agesBetween(at(g[1]), at(g[2]) + 1); }
  let m = /(\d+)\s*(?:to|-|–|through)\s*(\d+)/.exec(s); if (m) return agesBetween(+m[1], +m[2]);
  m = /(\d+)\s*(?:and up|and older|\+|or older)/.exec(s); if (m) return agesBetween(+m[1], AGE_TOP);
  m = /(?:up to|under)\s*(?:age\s*)?(\d+)/.exec(s); return m ? agesBetween(3, +m[1]) : null;
};
// When it starts and ends as moments: Philadelphia's clock on that day, so a calendar anywhere shows the right time. A
// program that gave no end gets an hour in the calendar entry, and the entry says so.
const evOffset = (iso, hm) => { const at = new Date(`${iso}T${hm}:00Z`), p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', timeZoneName: 'longOffset' }).formatToParts(at).map(x => [x.type, x.value])); return (p.timeZoneName || 'GMT-05:00').replace('GMT', '') || '-05:00'; };
const evIso = (iso, hm) => `${iso}T${hm}:00${evOffset(iso, hm)}`;
const evUtc = (iso, hm, plus = 0) => new Date(Date.parse(evIso(iso, hm)) + plus * 6e4).toISOString().replace(/[-:]|\.\d+/g, '');
const evEndUtc = e => e.end ? evUtc(e.date, e.end) : evUtc(e.date, e.start, 60);
const evDetails = e => [`${EVENT_KIND[e.kind]} from ${eventHost(e.host).name}. ${e.ages}. ${evPrice(e)}${e.signup === 'required' ? '. Sign-up needed' : ''}.`, e.note, e.end ? '' : 'The program gave no end time.', `${cfg.siteUrl}/${eventPath(e)}`].filter(Boolean).join('\n\n');
const eventGcal = e => 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(e.title) + '&dates=' + evUtc(e.date, e.start) + '/' + evEndUtc(e) + '&details=' + encodeURIComponent(evDetails(e)) + (evWhere(e) && !e.place.onSignup ? '&location=' + encodeURIComponent(evWhere(e)) : '');
const eventIcsPath = e => `cal/event-${e.id}.ics`;
function eventIcs(e) {
  return icsLines([
    'UID:' + e.id + '@' + (cfg.calendarIdHost || cfg.siteUrl.replace(/^https?:\/\//, '')),   // the event's own id, so a newer copy updates the old one
    'SEQUENCE:' + e.rev, 'DTSTAMP:' + ymd(TODAY) + 'T120000Z',
    'DTSTART:' + evUtc(e.date, e.start), 'DTEND:' + evEndUtc(e),
    'SUMMARY:' + icsText((e.status === 'cancelled' ? 'Cancelled: ' : '') + e.title), 'DESCRIPTION:' + icsText(evDetails(e)),
    ...(evWhere(e) ? ['LOCATION:' + icsText(evWhere(e))] : []), 'URL:' + `${cfg.siteUrl}/${eventPath(e)}`, 'STATUS:' + (e.status === 'cancelled' ? 'CANCELLED' : 'CONFIRMED'),
    ...(e.status === 'cancelled' ? [] : ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsText(e.title), 'TRIGGER:-P1D', 'END:VALARM']),
  ]);
}
// What an event's row carries for the script: its id (a change its manager made since is marked from the public "claimed"
// request), and the API to ask.
const evData = (e, depth) => `data-event="${esc(e.id)}" data-edate="${e.date}"${GROUPS && !PREVIEW ? ` data-api="${link('groups/api.php', depth)}"` : ''}`;
const evGone = e => `<span class="pill ev-gone"${e.status === 'cancelled' ? '' : ' hidden'} data-ev-gone>${T(`Cancelled`)}</span>`;
// One event as a row: the whole row is the link to its page.
function eventRow(e, depth, { host = true, filters = false } = {}) {
  const h = eventHost(e.host);
  const tags = e.topics.map(t => `<span class="tag" style="--tc:${TYPE[t].color}">${esc(TYPE[t].label)}</span>`).join('');
  const shaped = eventShape(e);
  return `<a class="prow row-event${e.status === 'cancelled' ? ' ev-off' : ''}" id="${esc(e.id)}" href="${link(eventPath(e), depth)}" ${evData(e, depth)}${filters ? ` ${itemAttrs(shaped, [h.name, EVENT_KIND[e.kind], ...h.hoods])} data-ekind="${e.kind}"` : ''}>
  <span class="prow-main"><h3>${esc(e.title)} ${evGone(e)}</h3><span class="what">${[host ? `${T(`From {program}`, { program: h.name })}. ` : '', esc(e.note)].join('')}</span></span>
  <span class="prow-side">${mini('When', `<span data-ev-when>${esc(`${dayDate(e.date)}, ${evTime(e)}`)}</span>`)}${mini('What', `<span class="tag ev-kind">${esc(EVENT_KIND[e.kind])}</span>${tags}`)}${mini('Where', `<span data-ev-where>${esc(evWhere(e))}</span>`)}${mini('Ages', esc(e.ages))}${mini('Cost', `<span data-ev-price>${esc(evPrice(e))}</span>`)}</span>
</a>`;
}
// What the filter bar sees for an event: its topics, the ages its words name, free or not, and its place on the map.
const eventShape = e => ({ _kind: 'event', _grades: null, _ages: evAges(e.ages), _ll: e.place.ll ? [e.place.ll] : [], types: e.topics, neighborhoods: [], schools: {}, price: e.cost, cost: e.price, name: e.title, what: e.note, days: ['none'] });

// The "Events" section on a listing's page, and the next event as one line on a program's card.
const eventsSection = (keys, depth) => { const list = eventsOf(...keys); return !list.length ? '' : `<section class="section" id="events" data-jump-to="Events">
    <h2>${T(`Events`)}</h2>
    <p>${T(`One-off things it has coming up, open to families who aren’t enrolled. The program posts these itself.`)}</p>
    <div class="schools ev-rows">
${list.map(e => eventRow(e, depth, { host: false })).join('\n')}
    </div>
    <p><a href="${link(bulletinPath, depth)}">${T(`Events from every program`)}</a></p>${evPhone('l=' + keys.join(','), depth)}
  </section>`; };
const eventLine = (p, depth) => { const e = upcomingEvents.find(x => x.host === 'p:' + p.id); return !e ? '' : `<p class="ev-line" ${evData(e, depth)}><b>${T(`Event`)}</b> <a href="${link(eventPath(e), depth)}">${esc(e.title)}</a>, <span data-ev-when>${esc(`${dayDate(e.date)}, ${evTime(e)}`)}</span> ${evGone(e)}</p>`; };
// On a neighborhood's page: the next events within nearMiles of its middle, and the bulletin with the closest to it first.
function hoodEvents(h, depth) {
  const mid = NEAR_HOODS.find(x => x[0] === h.id || x[1] === h.name);
  const near = !mid ? [] : upcomingEvents.filter(e => e.place.ll && milesApart([mid[2], mid[3]], e.place.ll) <= EVENT_RULES.nearMiles);
  return !near.length ? '' : `<section class="section" id="events" data-jump-to="Events">
  <h2>${T(`Events in and near {name}`, { name: h.name })}</h2>
  <div class="schools ev-rows">
${near.slice(0, 3).map(e => eventRow(e, depth)).join('\n')}
  </div>
  <p><a class="btn" href="${link(bulletinPath, depth)}?near=${esc(mid[0])}">${T(`Every event, with how far it is from {name}`, { name: h.name })}</a></p>
</section>
`;
}

// ----- following events, adding them, and a phone's own calendar (step B3; docs/events.md) -----
// A follow is "e:p:<program>" or "e:c:<camp>" (that listing's events), or "e:<type>@<neighborhood>" (a kind of event, or
// "all", near one of NEAR_HOODS). What an event is matched on: its host, its topics, and every neighborhood whose middle
// is within "nearMiles" of its place. One at the listing, or with no place on the map, also takes the listing's own
// neighborhoods; an online one takes none, so only the program's followers hear about it.
const hoodRow = name => NEAR_HOODS.find(x => x[1] === name) || NEAR_HOODS.find(x => x[4] && ` ${x[4]} `.includes(` ${String(name).toLowerCase()} `));
const eventHoods = e => {
  if (e.place.online) return [];
  const h = eventHost(e.host), out = new Set(!e.place.ll ? [] : NEAR_HOODS.filter(x => milesApart([x[2], x[3]], e.place.ll) <= EVENT_RULES.nearMiles).map(x => x[0]));
  if (!e.place.ll || (e.place.address && h.at.some(a => addressKey(a[0]) === addressKey(e.place.address)))) for (const n of h.hoods) { const r = hoodRow(n); if (r) out.add(r[0]); }
  return [...out].sort();
};
// The email about events (part of the morning's one date email, sent through Klaviyo) and the notifications: its words,
// edited at /edit/emails/. The feed carries them as they are now. {day}, {where} and {price} are filled in as each goes
// out, because a program can move an event after the site was last built.
const EVENT_EMAIL = 'Events you follow (in the date emails sent through Klaviyo, and the notifications)';
const EVENT_WORDS = {
  sayNew: 'New: {title}, {day}', saySoon: 'Coming up: {title}, {day}', text: '{kind} from {program}. {where}. {ages}. {price}.', button: 'See the event',
  maybe: 'Its details may have changed, so check with the program before you go.',
  headNew: 'Just posted', headSoon: 'Coming up', headBoth: 'Events for you',
  introNew: 'New from the programs and neighborhoods whose events you follow. The program runs the event, so check with it before you go.',
  introSoon: 'A reminder, {days} days ahead. The program runs the event, so check with it before you go.',
  introBoth: 'From the programs and neighborhoods whose events you follow. The program runs the event, so check with it before you go.',
  introWelcome: 'Here are the events already coming up. After this you’ll hear from us the morning after a new one is posted, and again {days} days before it.',
  whyProgram: 'you follow events from {program}', whyNear: 'you follow {kind} near {hood}', whyAll: 'you follow every event near {hood}',
  stopProgram: 'events from {program}', stopNear: '{kind} events near {hood}', stopAll: 'every event near {hood}',
  weekWhen: 'More events', weekWhat: 'Every event coming up is at {address}',
};
if (EVENTS_FOLLOW) for (const t of Object.values(EVENT_WORDS)) emailCopy(EVENT_EMAIL, t);   // listed for editing even before any event is up
const nearMilesWords = () => EVENT_RULES.nearMiles === 1 ? 'a mile' : `${EVENT_RULES.nearMiles} miles`;
const topicWord = t => t.id === 'stem' ? t.label : t.label.toLowerCase();
const eventsMail = () => ({
  remindDays: EVENT_RULES.remindDays, topics: Object.fromEntries(TYPES.map(t => [t.id, topicWord(t)])), hoods: Object.fromEntries(NEAR_HOODS.map(h => [h[0], h[1]])),
  words: Object.fromEntries(Object.entries(EVENT_WORDS).filter(([k]) => !/^(say|text|button|week)/.test(k)).map(([k, t]) => [k, emailCopy(EVENT_EMAIL, t, { days: EVENT_RULES.remindDays })])),
});
// Two entries an event: the news, the morning after it went live, and a reminder "remindDays" before it, left out when
// that isn't after the news. The reminder's id has its date, so an event that moves is reminded about again. "events" is
// what a follow is matched on; its "say" and "text" are filled in here and again by whoever sends them (withChanges() in
// scripts/send-alerts.mjs, push_events() in groups-api.php) when the program has changed something since.
const eventAlerts = e => {
  const h = eventHost(e.host), told = dayAfter((firstSeen && firstSeen[`e:${e.id}`]) || e.posted), soon = isoAdd(e.date, -EVENT_RULES.remindDays);
  const clean = x => String(x).replace(/[{}]/g, ''), v = { title: clean(e.title), program: clean(h.name), kind: EVENT_KIND[e.kind], ages: clean(e.ages).replace(/\.$/, '') };
  const fill = t => t.replace(/\{day\}/g, () => dayDate(e.date).replace(',', '')).replace(/\{where\}/g, () => evWhere(e)).replace(/\{price\}/g, () => evPrice(e));
  const one = (kind, id, sendOn, words) => { const say = emailCopy(EVENT_EMAIL, words, v), text = emailCopy(EVENT_EMAIL, EVENT_WORDS.text, v); return {
    id, kind, date: e.date, sendOn, schools: [], programs: [], events: { id: e.id, host: e.host, by: h.name, topics: e.topics, hoods: eventHoods(e), told, say, text },
    when: evWhen(e), title: e.title, say: fill(say), text: fill(text), url: mailUrl(eventPath(e)), button: emailCopy(EVENT_EMAIL, EVENT_WORDS.button),
  }; };
  return [one('event', `ev-${e.id}`, told, EVENT_WORDS.sayNew), ...(soon > told ? [one('event-soon', `ev-${e.id}-soon-${e.date}`, soon, EVENT_WORDS.saySoon)] : [])];
};
// The follows an "Events" tick stands for: the listing's own, and its summer camp's when that is a listing too, while
// either has an event coming up.
const evFollowKeys = (...keys) => EVENTS_FOLLOW && upcomingEvents.some(e => keys.includes(e.host)) ? keys.map(k => 'e:' + k).join(' ') : '';
const evAutoTick = (hidden = true) => `<label class="follow-check follow-auto"${hidden ? ' hidden' : ''} data-follow-auto-row><input type="checkbox" data-follow-auto><span>${T(`Put them on my calendar automatically: each one coming up goes on My kids’ calendar, and you can take any of them off.`)}</span></label>`;
// "Subscribe on my phone": the address of bulletin/feed.php, which any calendar app can subscribe to. No account, and
// nothing about anyone is in the address.
const feedAddress = q => `${cfg.siteUrl.replace(/^https?:\/\//, '')}/${bulletinPath}feed.php${q ? '?' + q : ''}`;
const evPhone = (q, depth) => !EVENTS_FOLLOW || PREVIEW ? '' : `
    <details class="ev-phone" data-ev-phone="${esc(feedAddress(''))}">
      <summary>${T(`Subscribe on my phone`)}</summary>
      <p>${T(`New events show up in your phone’s own calendar by themselves, and one that moves or is cancelled changes there too. No account needed.`)}</p>
      <p class="actions"><a class="btn primary" data-ev-webcal href="webcal://${esc(feedAddress(q))}">${T(`iPhone, iPad or Mac`)}</a><a class="btn" data-ev-gcal href="https://calendar.google.com/calendar/r?cid=${encodeURIComponent('webcal://' + feedAddress(q))}" target="_blank" rel="noopener">${T(`Google Calendar`)}</a></p>
      <p><label>${T(`Any other calendar app: subscribe to this address`)}<input type="text" readonly data-ev-address value="https://${esc(feedAddress(q))}"></label></p>
      <p class="hint">${T(`A calendar app checks for changes on its own schedule, and Google’s can take 12 hours or more, so look at the event’s page here before you go.`)}</p>
    </details>`;
// "Get events like these" on the bulletin: a kind of event, or every kind, near a neighborhood.
const likeTheseBox = depth => !EVENTS_FOLLOW ? '' : `<section class="section" id="like-these" data-jump-to="Get events like these">
  <div class="follow wide" data-ev-like ${groupsAttrs(depth)} data-accounts="${link('assets/groups.js', depth)}${GROUPS_V}"${PREVIEW ? ' data-preview="1"' : ''} data-clarity-mask="true">
    <div class="follow-top">
      <span class="follow-ic" aria-hidden="true">${BELL}</span>
      <div class="follow-say"><h2>${T(`Get events like these`)}</h2><p>${T(`Pick a kind and a neighborhood. You get an email the morning after one is posted within {miles} of it, and another {n} days before.`, { miles: nearMilesWords(), n: EVENT_RULES.remindDays })}</p></div>
    </div>
    <div class="ev-like-pick">
      <div class="field"><label for="ev-like-type">${T(`Kind`)}</label><select id="ev-like-type" data-ev-like-type><option value="all">${T(`Every kind`)}</option>${TYPES.map(t => `<option value="${t.id}">${esc(t.label)}</option>`).join('')}</select></div>
      <div class="field"><label for="ev-like-hood">${T(`Near`)}</label><select id="ev-like-hood" data-ev-like-hood><option value="">${T(`Pick a neighborhood`)}</option>${NEAR_HOODS.map(h => `<option value="${esc(h[0])}" data-ll="${h[2]},${h[3]}">${esc(h[1])}</option>`).join('')}</select></div>
    </div>
    ${evAutoTick(false)}
    <div class="follow-acts needs-js-block"><button class="btn primary" type="button" data-ev-like-btn>${T(`Email me these`)}</button></div>
    <div class="follow-signin" data-follow-signin hidden></div>
    <p class="follow-status" data-follow-status aria-live="polite"></p>
    <p class="hint">${T(`It uses a free account, where you can stop it any time. Want one program’s events only? Tick “Events” on its listing.`)} <a href="${link('privacy/', depth)}#email">${T(`How we handle your email.`)}</a></p>
    <noscript><p class="hint">${T(`Following needs JavaScript.`)}</p></noscript>${evPhone('', depth)}
  </div>
</section>`;
// The calendar address itself: a short PHP page that puts the events' own calendar files (cal/event-<id>.ics, the same
// ones "Save it to my phone" gives) into one calendar, for a listing, for a kind near a neighborhood, or for everything.
// It keeps no record and reads nothing but the files the build wrote.
function eventsFeedPhp() {
  const php = v => JSON.stringify(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const index = Object.fromEntries(shownEvents.map(e => [e.id, { h: e.host, o: e.topics, g: eventHoods(e) }]));
  const hosts = Object.fromEntries([...new Set(shownEvents.map(e => e.host))].map(k => [k, eventHost(k).name]));
  return String.raw`<?php
// The events as a calendar an app can subscribe to (step B3; docs/events.md, "Subscribe on my phone"). Generated by
// build.mjs. ?l=p:<program> or c:<camp> (or both, with a comma), ?t=<type or all>&near=<neighborhood>, or neither for
// every event. The address says nothing about who asked, and nothing is kept.
declare(strict_types=1);
$EVENTS = json_decode('${php(index)}', true);
$HOSTS = json_decode('${php(hosts)}', true);
$HOODS = json_decode('${php(Object.fromEntries(NEAR_HOODS.map(h => [h[0], h[1]])))}', true);
$TYPES = json_decode('${php(Object.fromEntries(TYPES.map(t => [t.id, t.label])))}', true);
$SITE = '${php(cfg.siteName).slice(1, -1)}';
header('X-Robots-Tag: noindex');
$bad = function (): void { http_response_code(400); header('Content-Type: text/plain; charset=utf-8'); echo "That isn't one of this site's calendar addresses.\n"; exit; };
$one = function (string $k) use ($bad): string { if (!isset($_GET[$k])) return ''; if (!is_string($_GET[$k])) $bad(); return $_GET[$k]; };
$l = $one('l'); $near = $one('near'); $t = $one('t');
if (($l !== '' && !preg_match('~^[pc]:[a-z0-9-]{1,80}(,[pc]:[a-z0-9-]{1,80})?$~D', $l)) || ($near !== '' && !isset($HOODS[$near])) || ($t !== '' && $t !== 'all' && !isset($TYPES[$t])) || ($l !== '' && ($near !== '' || $t !== ''))) $bad();
$keys = $l === '' ? array() : explode(',', $l);
$out = array();
foreach ($EVENTS as $id => $e) {
  if ($keys ? !in_array($e['h'], $keys, true) : (($near !== '' && !in_array($near, $e['g'], true)) || ($t !== '' && $t !== 'all' && !in_array($t, $e['o'], true)))) continue;
  $file = dirname(__DIR__) . '/cal/event-' . $id . '.ics';
  $ics = is_file($file) ? (string) file_get_contents($file) : '';
  if (preg_match('~BEGIN:VEVENT\r\n.*?END:VEVENT\r\n~s', $ics, $m)) $out[] = $m[0];   // word for word, so a copy saved from the event's page and this one are the same entry
}
$named = array(); foreach ($keys as $k) if (isset($HOSTS[$k])) $named[$HOSTS[$k]] = 1;
$name = $keys ? ($named ? 'Events from ' . implode(' and ', array_keys($named)) : $SITE . ' events') : ($near === '' && ($t === '' || $t === 'all') ? $SITE . ' events' : ($t === '' || $t === 'all' ? 'Events' : $TYPES[$t] . ' events') . ($near === '' ? '' : ' near ' . $HOODS[$near]));
$text = str_replace(array('\\', ';', ',', "\n"), array('\\\\', '\\;', '\\,', ' '), $name);
header('Content-Type: text/calendar; charset=utf-8');
header('Content-Disposition: inline; filename="events.ics"');
header('Cache-Control: public, max-age=3600');
echo "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//" . $SITE . "//EN\r\nCALSCALE:GREGORIAN\r\nMETHOD:PUBLISH\r\nX-WR-CALNAME:" . $text . "\r\nX-WR-TIMEZONE:America/New_York\r\nREFRESH-INTERVAL;VALUE=DURATION:PT12H\r\nX-PUBLISHED-TTL:PT12H\r\n" . implode('', $out) . "END:VCALENDAR\r\n";
`;
}

// One event's page.
function eventPage(e) {
  const D = 2, h = eventHost(e.host), off = e.status === 'cancelled', url = `${cfg.siteUrl}/${eventPath(e)}`;
  const goTo = e.link || h.website, out = outUrl(goTo, { type: 'event', program: { id: h.rec.id, noUtm: h.rec.noUtm } });
  const atHost = e.place.address && h.at.some(a => addressKey(a[0]) === addressKey(e.place.address));
  const where = e.place.online ? T(`Online. The program’s own page has how to join.`) : e.place.onSignup ? T(`The address is sent when you sign up.`) : `<span data-ev-where>${esc(evWhere(e))}</span>${atHost ? ` <span class="hint">${T(`At {program}`, { program: h.name })}</span>` : ''}`;
  const hero = `    <p class="where"><a href="${link(bulletinPath, D)}">${T(`Events from kids’ programs`)}</a></p>
    <h1>${esc(e.title)}</h1>
    <p class="lede">${esc(EVENT_KIND[e.kind])}, ${T(`from {program}`, { program: h.name })}</p>
    <div class="facts"><span data-ev-when>${esc(evWhen(e))}</span></div>`;
  const snapshot = spotlight(T(`The event`), [
    spotItem('checked', 'When', `<span data-ev-when>${esc(evWhen(e))}</span>`),
    spotItem('where', 'Where', where),
    spotItem('grades', 'Who it’s for', esc(e.ages)),
    spotItem('spots', 'Cost', `<span data-ev-price>${esc(evPrice(e))}</span>`),
    spotItem('listing', 'Sign-up', e.signup === 'required' ? T(`Needed. Sign up on the program’s own page.`) : T(`Not needed. Just come.`)),
    spotItem('type', 'About', e.topics.map(t => esc(TYPE[t].label)).join(', ')),
  ]);
  const others = eventsOf(e.host).filter(x => x.id !== e.id && x.status === 'live');
  const body = `<div data-event-page="${esc(e.id)}" ${evData(e, D)} style="display:contents">
  <p class="flag ev-flag"${off ? '' : ' hidden'} data-ev-gone><b>${T(`Cancelled.`)}</b> ${T(`The program has cancelled this event. Its listing has what else it runs.`)}</p>
  <p class="flag ev-flag" data-ev-changed hidden><b>${T(`Changed.`)}</b> ${T(`The program changed the details below in the last few hours. If you saved it to a calendar, check it against this page.`)}</p>
  <p class="flag ev-flag" data-ev-over hidden><b>${T(`This event is over.`)}</b> ${T(`The program’s listing has what else it runs.`)}</p>
  <p class="flag ev-flag" data-ev-maybe hidden><b>${T(`Its details may have changed.`)}</b> ${T(`The program’s own page says something different now. Check with the program before you go.`)}</p>
  ${snapshot}
  <section class="section">
    ${e.note ? `<p class="ev-note">${esc(e.note)}</p>` : ''}
    <div class="actions">${off ? '' : `${EVENTS_FOLLOW && !PREVIEW ? `<button type="button" class="btn primary when-in" data-ev-add="${esc(e.id)}" aria-pressed="false" data-clarity-mask="true">${T(`Add to my calendar`)}</button>` : ''}<span class="ev-cal" data-ev-live>${PREVIEW ? '' : EVENTS_FOLLOW ? `<a class="btn primary when-out" href="${link(eventIcsPath(e), D)}" data-event-file="file">${T(`Add to my calendar`)}</a><a class="btn when-in" href="${link(eventIcsPath(e), D)}" data-event-file="file">${T(`Save it to my phone`)}</a>` : `<a class="btn primary" href="${link(eventIcsPath(e), D)}" data-event-file="file">${T(`Add to my calendar`)}</a>`}<a class="btn" href="${esc(eventGcal(e))}" target="_blank" rel="noopener" data-event-file="google">${T(`Google Calendar`)}</a></span>`}<a class="btn" href="${h.to(D)}">${T(`See {program}’s listing`, { program: h.name })}</a><a class="btn" href="${esc(out)}" target="_blank" rel="noopener" data-event-signup${EVENTS_FOLLOW ? ' data-track="event"' : ''}>${e.signup === 'required' && !off ? T(`Sign up on the program’s page`) : T(`The program’s own page`)}</a></div>
${EVENTS_FOLLOW && !PREVIEW && !off ? `    <p class="follow-status when-in" data-ev-said aria-live="polite" data-calendar="${link(yearPath, D)}" data-clarity-mask="true"></p>
    <p class="hint when-out" data-ev-live>${T(`With a free account it goes on My kids’ calendar, and we tell you if it moves or is cancelled.`)} <button type="button" class="clear needs-js" data-ev-login>${T(`Log in and add it`)}</button></p>
    <div class="follow-signin" data-ev-signin ${groupsAttrs(D)} data-accounts="${link('assets/groups.js', D)}${GROUPS_V}" data-clarity-mask="true" hidden></div>
` : ''}    <p class="hint">${T(`Posted by the program on {day}. The program runs this event, not this site, so check with it before you go.`, { day: longDate(e.posted) })}</p>
    ${e.place.ll && !PREVIEW ? `<div class="ev-map" data-ev-map="${e.place.ll.join(',')}" data-name="${esc(e.place.name || e.title)}" data-leaflet="${link('assets/leaflet/', D)}"><button type="button" class="btn needs-js" aria-expanded="false">${T(`Show the map`)}</button><div class="mapbox" role="region" aria-label="Map of where it is" hidden></div><p class="hint" hidden>${T(`The map’s pictures come from OpenStreetMap.`)} <a href="${link('privacy/', D)}#map">${T(`What that means for your privacy.`)}</a></p></div>` : ''}
  </section>
  ${others.length ? `<section class="section" id="more">
    <h2>${T(`More events from {program}`, { program: h.name })}</h2>
    <div class="schools ev-rows">
${others.map(x => eventRow(x, D, { host: false })).join('\n')}
    </div>
  </section>` : ''}
  <section class="section"><p><a class="btn" href="${link(bulletinPath, D)}">${T(`Every event coming up`)}</a></p></section>
</div>`;
  const street = e.place.address ? { '@type': 'PostalAddress', streetAddress: streetAddresses(e.place.address)[0] ? streetAddresses(e.place.address)[0].split(',')[0] : e.place.address, ...(townOf(streetAddresses(e.place.address)[0] || '') ? { addressLocality: townOf(streetAddresses(e.place.address)[0]).split(',')[0], addressRegion: townOf(streetAddresses(e.place.address)[0]).split(', ')[1] } : { addressLocality: 'Philadelphia', addressRegion: 'PA' }), addressCountry: 'US' } : { '@type': 'PostalAddress', addressLocality: 'Philadelphia', addressRegion: 'PA', addressCountry: 'US' };
  return layout({
    title: firstFit(`${e.title}, ${shortDate(e.date)}: ${h.name}`, `${e.title}, ${shortDate(e.date)}`, e.title),
    description: `${EVENT_KIND[e.kind]} from ${h.name}, ${evWhen(e)}${evWhere(e) ? `, ${evWhere(e).charAt(0).toLowerCase() === 't' && e.place.onSignup ? 'address sent on sign-up' : evWhere(e)}` : ''}. ${e.ages}. ${evPrice(e)}.${e.note ? ' ' + e.note : ''}`,
    pathName: eventPath(e), depth: D, current: null, hero, body, showStreet: 'parked',
    shareImage: { page: true, alt: `${cfg.siteName}: ${e.title}, ${evWhen(e)}` },
    jsonLd: { '@context': 'https://schema.org', '@graph': [
      { '@type': 'Event', '@id': url + '#event', name: e.title, url, startDate: evIso(e.date, e.start), ...(e.end ? { endDate: evIso(e.date, e.end) } : {}),
        eventStatus: 'https://schema.org/' + (off ? 'EventCancelled' : 'EventScheduled'), eventAttendanceMode: 'https://schema.org/' + (e.place.online ? 'OnlineEventAttendanceMode' : 'OfflineEventAttendanceMode'),
        location: e.place.online ? { '@type': 'VirtualLocation', url: goTo } : { '@type': 'Place', name: e.place.name || (atHost ? h.name : e.place.address || 'Address sent on sign-up'), address: street, ...(e.place.ll ? { geo: { '@type': 'GeoCoordinates', latitude: e.place.ll[0], longitude: e.place.ll[1] } } : {}) },
        organizer: { '@type': 'Organization', name: h.name, url: h.website }, description: e.note || `${EVENT_KIND[e.kind]} from ${h.name}. ${e.ages}.`, typicalAgeRange: e.ages, image: [`${cfg.siteUrl}/${sharePagePath(eventPath(e))}`], isAccessibleForFree: e.cost === 'free',
        ...(e.cost === 'free' ? { offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD', url: goTo } } : /\$\s?(\d+(?:\.\d\d)?)/.test(e.price) ? { offers: { '@type': 'Offer', price: +/\$\s?(\d+(?:\.\d\d)?)/.exec(e.price)[1], priceCurrency: 'USD', url: goTo } } : {}) },
      { '@type': 'BreadcrumbList', itemListElement: [[cfg.siteName, cfg.siteUrl + '/'], ['Events', `${cfg.siteUrl}/${bulletinPath}`], [e.title, url]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) },
    ] },
  });
}

// The bulletin: every event coming up, a month at a time and as a list, in date order. With a place given, the events of
// one day go closest first; nothing else moves one, and nothing paid ever does.
function bulletinPage() {
  const D = 1, list = shownEvents, shaped = list.map(eventShape), days = [...new Set(list.map(e => e.date))];
  const n = k => list.filter(e => e.kind === k).length;
  const ebtn = (f, v, label, count) => `<button type="button" class="tbtn" id="${f}-${v}" data-f="${f}" data-v="${v}" data-label="${esc(label)}" aria-pressed="${v === 'ALL'}">${esc(label)}${count === null ? '' : ` (${count})`}</button>`;
  const kinds = EVENT_KINDS.filter(([k]) => n(k));
  const rows = (kinds.length > 1 ? `<div class="frow" id="by-ekind"><span class="flabel">Event</span><div class="rail" role="group" aria-label="Kind of event">${ebtn('ekind', 'ALL', 'Any event', null)}${kinds.map(([k, label]) => ebtn('ekind', k, label, n(k))).join('')}</div></div>` : '')
    + `<div class="frow" id="by-when"><span class="flabel">When</span><div class="rail" role="group" aria-label="When">${ebtn('when', 'ALL', 'Any day', null)}${ebtn('when', 'weekend', 'This weekend', null)}</div></div>`;
  const hero = `    <h1>${T(`Events from kids’ programs`)}</h1>
    <p class="lede">${T(`Open houses, trial classes, shows, parents’ nights out and family events in Philadelphia, posted by the programs that run them.`)}</p>`;
  const who = `<section class="section"><p class="flag ev-who">${T(`Programs post their own events here. Any program or camp that has claimed its listing can post one at a time, and a premium listing, which is paid, can have up to {max}. It isn’t every event in the city, and being here isn’t an endorsement.`, { max: EVENT_RULES.max })} <a href="${link('managers/', D)}">${T(`Run a program? Post yours.`)}</a></p></section>
`;
  const body = !list.length ? `${who}<section class="section"><p class="ask">${T(`Nothing is coming up yet. Events show up here as soon as a program posts one.`)}</p></section>${likeTheseBox(D)}`
    : `${who}<section class="section ev-cal-box needs-js-block" id="ev-month" data-ev-month></section>
${filterBar({ list: shaped, depth: D, show: { type: true, grade: false, age: true, hood: false, cost: true, day: false }, near: true, focus: 'near', focusNoun: 'events', rows, searchLabel: `Looking for a particular event?`, placeholder: 'A name or a program, or try music, show…' }).replace('data-filters', 'data-filters data-noschool data-keep-order data-noun="event" data-nouns="events"')}
<p class="ask" id="no-match" data-nomatch data-edit-reveal="Shown when the filters find nothing:" hidden>${bulb(D, 'ask-bulb')}<span>${T(`No event coming up matches that. Try fewer filters, or look again in a few days.`)}</span></p>
${days.map(d => `<section class="section ev-day" id="day-${d}" data-group data-ev-day="${d}">
  <h2>${esc(evDay(d).replace(/, \d{4}$/, ''))} <span class="n-wrap">(<span class="n">${list.filter(e => e.date === d).length}</span>)</span></h2>
  <div class="schools ev-rows">
${list.filter(e => e.date === d).map(e => eventRow(e, D, { filters: true })).join('\n')}
  </div>
</section>`).join('\n')}
${likeTheseBox(D)}`;
  return layout({
    title: 'Kids’ events in Philadelphia from local programs',
    description: `Open houses, trial classes, shows, parents’ nights out and family events from Philadelphia’s after-school programs, classes and camps, by date, with how far each one is from you.`,
    pathName: bulletinPath, depth: D, current: null, hero, body, showStreet: 'weekend', noindex: !BULLETIN_LISTED,
    jsonLd: { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: upcomingEvents.map((e, i) => ({ '@type': 'ListItem', position: i + 1, name: e.title, url: `${cfg.siteUrl}/${eventPath(e)}` })) },
  });
}
// What the API knows of the events on the pages (by id: its host, address, title, day, the facts' sum, and what a later
// step matches a follow on), and of each listing that can post one: its own street addresses and its types.
// With following on (step B3), also what a follow is matched on ("g", the neighborhoods it is near), and the words and
// the moments the account and My kids' calendar show.
const builtEvents = () => Object.fromEntries(shownEvents.map(e => [e.id, { h: e.host, s: e.slug, t: e.title, k: e.kind, o: e.topics, d: e.date, b: e.start, e: e.end, f: evFactsSum(e), r: e.rev, ...(e.status === 'live' ? {} : { x: e.status }), ...(e.place.ll ? { ll: e.place.ll } : {}), ...(EVENTS_FOLLOW ? { g: eventHoods(e), w: evWhere(e), c: evPrice(e) } : {}) }]));
const EVENTS_CONF = () => !EVENTS ? { eventsOn: false } : { eventsOn: true, eventsRules: EVENT_RULES, events: builtEvents(), eventTypes: TYPES.map(t => [t.id, t.label]), eventsImport: EVENTS_IMPORT, eventsSheet: EVENTS_SHEET, ...(EVENTS_FOLLOW ? { eventsFollow: true, eventHoods: Object.fromEntries(NEAR_HOODS.map(h => [h[0], h[1]])) } : {}) };

// What a program told us itself ("told" on the listing) is its word, not its site's, and it goes stale: after TOLD_DAYS
// the morning job asks the listing's managers, once, whether it still holds. A later told entry covering the same
// fields counts as the answer. "asks" on a listing are questions a check raised (the site says one thing, the program
// said another); each goes to the managers once too. A listing nobody has claimed gets neither email: the monthly
// check's report carries those for the site's owner.
const TOLD_DAYS = 120;
const daysSince = iso => Math.floor((new Date(TODAY + 'T12:00:00Z') - new Date(iso + 'T12:00:00Z')) / 86400000);
const staleTold = p => (p.told || []).filter(t => daysSince(t.on) >= TOLD_DAYS && !(p.told || []).some(u => u.on > t.on && t.fields.every(f => u.fields.includes(f))));
const asksFor = p => [
  ...(p.asks || []).map(a => ({ id: a.id, q: a.question })),
  ...staleTold(p).map(t => ({ id: 'told-' + t.on, q: `On ${longDate(t.on)} you told us: “${t.says}” Is that still right? If anything has changed, reply to this email or propose a change from your listing’s tools, and the listing will be updated.` })),
];
// What a program's tile on the Sponsored page shows (step P7), from its own listing: its name, grades, where it runs or
// picks up from, its first neighborhood, and its page on this site.
const programTile = p => {
  const at = rel => schools.filter(x => p.schools[x.id]?.relation === rel).map(x => x.shortName);
  const on = at('onsite'), up = at('pickup');
  const w = on.length === 1 && !up.length ? `At ${on[0]}` : up.length === 1 && !on.length ? `Picks up from ${up[0]}` : on.length + up.length > 1 ? `${on.length + up.length} schools` : '';
  return { n: fullName(p), a: p._grades ? `Grades ${gradeText(p)}` : '', w, h: programHoods(p)[0] || '', u: programPath(p) };
};
const claimListings = () => { const l = claimListingsBare(); if (EVENTS) for (const k of Object.keys(l)) { const h = eventHost(k); if (h) l[k].ev = { at: h.at, ty: h.types }; } if (LISTING_PAGE) lookFacts(l); return l; };   // ev: what the Events tab starts from, its own addresses and its types (step B1)
// What "How families see you" on the managers page shows besides what the API already has (step M4, while
// "listingPage" is on): what the listing is, in its own first sentence (k), and a program's days as its page says them
// (dl, '' when not posted). Its grades or ages, a camp's weeks, the hours and the price come from t, f and x.
const lookWhat = w => { const s = String(w || '').replace(/\s+/g, ' ').trim(), one = /^(.{20,}?[.!?])(\s|$)/.exec(s), t = one && one[1].length <= 140 ? one[1] : s; return t.length <= 140 ? t : t.slice(0, 139).replace(/\s+\S*$/, '') + '…'; };
function lookFacts(l) {
  for (const p of [...testListings, ...programs]) { const e = l['p:' + p.id]; if (!e) continue; e.k = lookWhat(p.what); e.dl = notPosted(p, 'days') ? '' : daysLine(p); }
  for (const c of summerCamps) { const e = l['c:' + c.id]; if (e) e.k = lookWhat(c.what); }
}
const claimListingsBare = () => Object.fromEntries([
  ...testListings.map(p => ['p:' + p.id, { n: p.name, d: p.claimDomain, m: 'match', h: 1, f: listingFields(p), x: moreFields(p), ...(p.price === 'free' ? { fr: 1 } : {}), ...(p.notPosted ? { np: p.notPosted } : {}) }]),
  ...programs.map(p => ['p:' + p.id, { n: fullName(p), d: baseDomain(p.website), m: claimMode(baseDomain(p.website), !!p.clubs), ...(p.price === 'free' ? { fr: 1 } : {}), ...(reviewsFor(p.id).length ? { r: reviewsFor(p.id).length } : {}), ...(upcomingDates(p).length ? { u: 1 } : {}), ...(asksFor(p).length ? { a: asksFor(p) } : {}), ...(/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(p.email || '') ? { e: p.email } : {}), ...(p.notPosted ? { np: p.notPosted } : {}), f: listingFields(p), x: moreFields(p), t: programTile(p) }]),   // r:published reviews, u: a sign-up date still to come (for the emails to its managers), e: the address its website publishes (for a claim by code)
  // fr: free for families (premium at no charge, step P7); t: what the listing's tile on the Sponsored page shows
  ...summerCamps.map(c => ['c:' + c.id, { n: c.name + ' (summer camp)', d: baseDomain(c.website), m: claimMode(baseDomain(c.website)), ...(c.price === 'free' ? { fr: 1 } : {}),
    t: { n: c.name, a: campAges(c), w: campWeeksShort(c), h: (c.neighborhoods || [])[0] || '', u: campLink(c, 0) }, x: campMoreFields(c) }]),
]);
// What a manager can set from step M2's fields, as the listing has it now (listing_more in src/server/groups-api.php):
// whether it runs a weekday program (wd), its weekend classes (wk, null without), how families sign up and the link,
// when next term's sign-ups open, its sign-up dates as the data has them, and its day-off camp dates (off, null when it
// runs no camps on days off). The API compares a change with these, and a listing changed since gives no pull request.
function moreFields(p) {
  const w = p.weekend, r = p.register || {};
  return { wd: campOnly(p) ? 0 : 1, wk: w ? Object.fromEntries(['days', 'times', 'summary', 'term', 'cost'].filter(k => w[k] !== undefined).map(k => [k, w[k]])) : null,
    how: r.how || '', url: r.url || '', next: r.nextTerm || '', dates: moreDates(r.dates), off: p.daysOff ? (p.daysOff.dates || []) : null };
}
// The same for a summer camp: its weeks line (with runs and skips where it has them), hours, early and late care, price,
// sign-up dates and the summer they describe.
const campMoreFields = c => ({ ...Object.fromEntries(['weeks', 'runs', 'skips', 'hours', 'extended', 'cost', 'weekly', 'season'].filter(k => c[k] !== undefined).map(k => [k, c[k]])), dates: moreDates(c.dates) });
const moreDates = list => (list || []).map(d => ({ date: d.date, label: d.label, ...(d.kind ? { kind: d.kind } : {}) }));
// What a manager can set from the fields in its listing tools, as the listing has it now (src/server/groups-api.php,
// "listing_fields"): days, hours, pick up by, cost, grades, and which schools it picks up from or runs at.
function listingFields(p) {
  return { days: p.days || null, hours: notPosted(p, 'hours') ? '' : p.hours, pickupBy: p.pickupBy || '', cost: notPosted(p, 'cost') ? '' : p.cost, grades: p.grades || null,
    schools: Object.fromEntries(Object.entries(p.schools || {}).map(([sid, l]) => [sid, l.relation])) };
}
// Under a listing: suggest an update (anyone), and claim it (whoever runs it).
// The box at the end of a listing for the people who run it: claim it (free, with a work email), or suggest an
// update. Once the site says the listing is claimed (site.js asks), the box says so instead and keeps the update link.
// A listing that went up on the minimum (notPosted) says what isn't posted yet, and that claiming it is how to add it.
const NOT_POSTED_WORDS = { days: 'days', hours: 'hours', cost: 'prices', grades: 'grades', pickup: 'pickup schools' };
const notPostedWords = list => { const w = (list || []).map(f => NOT_POSTED_WORDS[f]).filter(Boolean); return w.length < 2 ? w.join('') : w.slice(0, -1).join(', ') + ' and ' + w[w.length - 1]; };
const listingTools = (key, name, depth, noun, missing) => GROUPS ? `<div class="listing-tools claim-cta" data-claim-cta="${esc(key)}">
      <div class="claim-cta-say">
        <b class="claim-cta-h when-free">${noun === 'camp' ? T(`Run this camp?`) : T(`Run this program?`)}</b><b class="claim-cta-h when-claimed">${T(`Claimed by the people who run it`)}</b>${missing && missing.length ? `
        <p class="when-free claim-np">${T(`Its {what} aren’t posted yet. Claim it to add them yourself.`, { what: notPostedWords(missing) })}</p>` : ''}
        <p class="when-free">${T(`Claim this listing, free, with your work email: keep its dates, costs and hours right yourself, say whether there’s space, and get its numbers each month.`)}</p>
        <p class="when-claimed">${T(`Updates come from them. Spotted something off?`)} ${T(`Also run it?`)} <a href="${link('managers/', depth)}?l=${encodeURIComponent(key)}">${T(`Claim it with your work email too.`)}</a></p>
      </div>
      <p class="actions"><a class="btn primary claim-btn when-free" href="${link('managers/', depth)}?l=${encodeURIComponent(key)}">${T(`Claim this listing`)}</a><a class="btn suggest-btn" href="${link('suggest/', depth)}?kind=correction&amp;fix=${encodeURIComponent(key)}&amp;program=${encodeURIComponent(name)}">${T(`Suggest an update`)}</a></p>
    </div>` : `<p class="listing-tools"><a class="btn suggest-btn" href="${link('suggest/', depth)}?kind=correction&amp;fix=${encodeURIComponent(key)}&amp;program=${encodeURIComponent(name)}">${T(`Suggest an update`)}</a></p>`;
const photoSlot = key => GROUPS && !PREVIEW ? `${GROUPS.premium !== 'off' ? '<p class="pm-offer" data-pm-offer hidden></p>\n    ' : ''}<figure class="listing-photo" data-photo="${esc(key)}" hidden></figure>` : '';
// Where a premium listing's own page puts what the program added: its own words, more photos, a button for questions.
// Empty until site.js asks the accounts service; nothing at all while premium is off.
const premiumSlot = (key, name, depth) => GROUPS && !PREVIEW && GROUPS.premium !== 'off' ? `<div id="premium" class="pm" data-premium="${GROUPS.premium}" data-pm-key="${esc(key)}" data-pm-name="${esc(name)}" data-api="${link('groups/api.php', depth)}" hidden></div>` : '';
// "Spots open", "Waitlist" or "Full", as the listing's own manager last said it. Empty until the page asks the server.
// A program's standing answers about school closings (step P8), while families' side of closings is on: what its own
// site says (closurePolicy, earlyPolicy), which what its manager set on /managers/ replaces in the browser (the public
// "claimed" request carries it). Empty when neither is known, until a manager says.
const closureWords = (c, e) => [CL_POLICY[c], CL_EARLY[e]].filter(Boolean).join('. ');
const closureSlot = (p, depth) => !CLOSURES.families || PREVIEW ? '' : `<span class="closure-mark" data-closure="p:${esc(p.id)}" data-api="${link('groups/api.php', depth)}" data-words="${esc(JSON.stringify({ c: CL_POLICY, e: CL_EARLY }))}"${p.closurePolicy || p.earlyPolicy ? '' : ' hidden'}>${p.closurePolicy || p.earlyPolicy ? `${esc(closureWords(p.closurePolicy, p.earlyPolicy))} <span class="hint">${T(`(from its website)`)}</span>` : ''}</span>`;
// The strip at the top of a school's page while a closing, late opening or early dismissal is announced for it (step
// P8): filled in the browser from the public "closures" request, so it shows the moment the watch finds one.
const closureStrip = s => !CLOSURES.families || PREVIEW ? '' : `<p class="closure-strip" data-closure-strip="${esc(s.id)}" data-name="${esc(s.shortName)}" data-district="${clDistrict(s) ? 1 : 0}" data-api="${link('groups/api.php', 1)}" data-page="${link(closuresPath, 1)}" role="status" hidden></p>
`;
const spaceSlot = (key, depth) => GROUPS && !PREVIEW ? `<span class="space-mark" data-space="${esc(key)}" data-api="${link('groups/api.php', depth)}" hidden></span>` : '';
// "Ask for pickup from {School}" (Phase 14, Part 1; docs/requests.md). An empty slot that site.js fills in for the
// school saved on this device, or, on a school's own page, for that school. It carries the schools the program already
// picks up from or runs at, so those are never offered. The program page's slot also carries what the accounts script
// needs to sign someone in where they are. Nothing at all while asks are off.
const askSlot = (p, depth, school = null) => {
  if (!PICKUP_ASKS || campOnly(p)) return '';
  const serves = Object.entries(p.schools || {}).filter(([, l]) => l.relation === 'pickup' || l.relation === 'onsite').map(([sid]) => sid);
  return `<div class="ask-pickup"${school ? '' : ' id="ask-pickup"'} data-ask="p:${esc(p.id)}" data-ask-name="${esc(fullName(p))}" data-ask-type="${esc(p.types[0])}" data-ask-serves="${esc(serves.join(','))}"${school ? ` data-ask-school="${esc(school.id)}" data-ask-school-name="${esc(school.shortName)}"` : ` ${groupsAttrs(depth)} data-accounts="${link('assets/groups.js', depth)}${GROUPS_V}" data-schools-src="${link('data/school-finder.json', depth)}"`} data-clarity-mask="true" hidden></div>`;
};
// The same ask under a row of the All programs page, for a program listed as near the school saved on the device (the
// school the page's "Showing what works for" line names). It sits after the row's link, never inside it, and the page
// carries one hidden element with what the accounts script needs. Nothing for a program that is near no school.
const askRowSlot = p => {
  if (!PICKUP_ASKS || campOnly(p)) return '';
  const near = Object.entries(p.schools || {}).filter(([, l]) => l.relation === 'nearby').map(([sid]) => sid);
  if (!near.length) return '';
  return `
<div class="ask-pickup ask-row" data-ask="p:${esc(p.id)}" data-ask-name="${esc(fullName(p))}" data-ask-type="${esc(p.types[0])}" data-ask-near="${esc(near.join(','))}" data-clarity-mask="true" hidden></div>`;
};
const claimedMark = (key, depth) => GROUPS && !PREVIEW ? `<span class="claimed-mark" data-claimed="${esc(key)}" data-api="${link('groups/api.php', depth)}" hidden><b>${T(`Claimed`)}</b> ${T(`by the people who run it`)}</span>` : '';
// A strip of links to the parts of a long page. site.js fills it from every element with data-jump-to and an id.
const jumpNav = () => `<nav class="jump" data-jump aria-label="On this page" hidden></nav>`;
// The neighborhoods an account can say it lives in: every one the site names anywhere, plus "somewhere else".
const accountHoods = () => [...new Set([...hoods.map(h => h.name), ...CAMP_AREAS.flatMap(a => a[1])])].sort((a, b) => a.localeCompare(b)).map(n => ({ id: hoodSlug(n), name: n })).concat([{ id: 'other', name: 'Somewhere else' }]);
// What's new, for the account page: data/news.json, newest first. Each entry is { date, title, text, href?, link? }.
const NEWS = (fs.existsSync(path.join(ROOT, 'data/news.json')) ? readJson('data/news.json') : []).filter(n => /^\d{4}-\d{2}-\d{2}$/.test(n.date || '') && n.title && n.text).sort((a, b) => b.date.localeCompare(a.date));
// What's new only stays new if someone adds to it when something ships: the build says so once it goes two weeks quiet.
if (NEWS.length && !PINNED_DAY) { const quiet = Math.round((Date.parse(TODAY) - Date.parse(NEWS[0].date)) / 864e5); if (quiet > 14) console.log(`Note: What's new (data/news.json) has had nothing new for ${quiet} days. If something parents would want to know about has shipped since ${NEWS[0].date}, add an entry.`); }
const groupsScript = depth => `<script src="${link('assets/groups.js', depth)}${GROUPS_V}"></script>`;
// ---------- small drawings for the account and managers pages, in the site's colors ----------
const ART_F = 'font-family="Figtree, Arial, sans-serif"';
const ART_DAYS = [['M', '#1F7A3A', 62], ['T', '#B4237A', 48], ['W', '#0E7C86', 70], ['T', '#6B3FA0', 40], ['F', '#C2410C', 56]];
// a week card, like the one in the account drawing
const artWeek = (x, y, label, days = ART_DAYS, w = 120) => `<g transform="translate(${x} ${y})"><rect width="${w}" height="152" rx="11" fill="#FFFFFF" stroke="#C9DAEE" stroke-width="1.5"/><path d="M0 11a11 11 0 0 1 11-11h${w - 22}a11 11 0 0 1 11 11v17H0z" fill="#0F4D90"/><text x="11" y="19" font-size="11" font-weight="800" fill="#FFFFFF" ${ART_F}>${label}</text>${days.map(([d, c, len], i) => `<circle cx="17" cy="${44 + i * 21}" r="7.5" fill="#E3EEFA"/><text x="17" y="${47.4 + i * 21}" text-anchor="middle" font-size="8.5" font-weight="800" fill="#0B2140" ${ART_F}>${d}</text><rect x="31" y="${38 + i * 21}" width="${Math.min(len, w - 42)}" height="12" rx="6" fill="${c}"/>`).join('')}</g>`;
// a pill with a word in it: yellow, or a color of its own
const artChip = (x, y, w, text, fill = false, ink = null) => `<rect x="${x}" y="${y}" width="${w}" height="26" rx="13" fill="${fill === true ? '#F3C613' : fill || '#E3EEFA'}"/><text x="${x + w / 2}" y="${y + 17.5}" text-anchor="middle" font-size="11" font-weight="800" fill="${ink || (fill === true ? '#2A2100' : '#0B2140')}" ${ART_F}>${text}</text>`;
const artBox = (inner, w = 400, h = 260) => `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false">${inner}</svg>`;
// a kid with a backpack, as on the after-school page's street
const artKid = (x, y, [skin, shirt, pack], k = 2.2) => `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-9" y="-13" width="5" height="8" rx="2" fill="${pack}"/><rect x="-5.5" y="-14" width="11" height="12" rx="3.5" fill="${shirt}"/><circle cx="0" cy="-18.5" r="4.6" fill="${skin}"/><rect x="-4.5" y="-3" width="3.4" height="4" rx="1" fill="#0B2140"/><rect x="1.1" y="-3" width="3.4" height="4" rx="1" fill="#0B2140"/></g>`;
const ART_KIDS = [['#F2C9A5', '#6B3FA0', '#F3C613'], ['#8D5524', '#2C8444', '#CC3000'], ['#E0AC69', '#CC3000', '#1763B8']];
// the sign-up page's own picture: the whole school year on one ribbon, school weeks, days off and camp weeks, and the kids it is for
const artYearRibbon = () => {
  const OFF = { 2: [22, 8], 3: [18, 14], 4: [2, 8], 5: [12, 8], 7: [6, 12], 8: [26, 6] };   // where a yellow day off sits in a month, and how wide
  const months = 'SONDJFMAMJJA'.split('').map((m, i) => { const x = 34 + i * 38; const school = i < 10; return `<rect x="${x}" y="40" width="34" height="44" rx="5" fill="${school ? '#1F7A3A' : '#1763B8'}"/>${i === 9 ? `<rect x="${x + 22}" y="40" width="12" height="44" rx="5" fill="#1763B8"/><rect x="${x + 22}" y="40" width="6" height="44" fill="#1763B8"/>` : ''}${OFF[i] ? `<rect x="${x + OFF[i][0]}" y="40" width="${OFF[i][1]}" height="44" fill="#F3C613"/>` : ''}<text x="${x + 17}" y="100" text-anchor="middle" font-size="10" font-weight="800" fill="#0B2140" ${ART_F}>${m}</text>`; }).join('');
  return artBox(`<rect x="20" y="28" width="480" height="84" rx="14" class="art-frame"/>${months}
  ${artChip(34, 124, 66, 'School', '#1F7A3A', '#FFFFFF')}${artChip(108, 124, 72, 'Days off', true)}${artChip(188, 124, 56, 'Camp', '#1763B8', '#FFFFFF')}
  <rect x="20" y="202" width="480" height="8" rx="4" fill="#0B2140"/>
  ${ART_KIDS.map((k, i) => artKid(286 + i * 56, 203, k, 2.8)).join('')}
  <circle cx="472" cy="168" r="20" fill="#F3C613"/><path d="M462.5 168.5l6.5 6.5 12-13" fill="none" stroke="#2A2100" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>`, 520, 230);
};
// a pencil, for the drawings about keeping a listing right
const artPencil = (x, y, deg = 40) => `<g transform="translate(${x} ${y}) rotate(${deg})"><rect x="-10" y="-52" width="20" height="74" rx="4" fill="#F3C613" stroke="#0B2140" stroke-width="3"/><rect x="-10" y="-52" width="20" height="16" rx="4" fill="#0F4D90" stroke="#0B2140" stroke-width="3"/><path d="M-10 22l10 24 10-24z" fill="#F2C9A5" stroke="#0B2140" stroke-width="3" stroke-linejoin="round"/></g>`;
// the managers page's own picture: a listing kept right by the people who run it
const artListingKept = () => artBox(`<rect x="30" y="26" width="400" height="184" rx="18" class="art-frame"/>
  <rect x="54" y="50" width="190" height="16" rx="8" fill="#0B2140"/><rect x="54" y="78" width="260" height="9" rx="4.5" class="art-line"/>
  ${artChip(54, 102, 40, 'Art')}${artChip(102, 102, 90, 'Grades K to 5')}${artChip(200, 102, 150, 'Spots open · Nov 1', '#DDF3E4', '#0F5132')}
  <text x="54" y="152" font-size="11" font-weight="800" fill="#0B2140" ${ART_F}>Dates</text><text x="106" y="152" font-size="12" fill="#1F3A60" ${ART_F}>Sign-ups open</text>${artChip(206, 135, 70, 'Nov 12', true)}
  <text x="54" y="184" font-size="11" font-weight="800" fill="#0B2140" ${ART_F}>Hours</text><rect x="106" y="175" width="150" height="9" rx="4.5" class="art-line"/>
  <rect x="300" y="166" width="100" height="26" rx="13" fill="#DDF3E4"/><circle cx="315" cy="179" r="8" fill="#1F7A3A"/><path d="M311 179.5l2.8 2.8 5.4-5.6" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><text x="328" y="183.5" font-size="11" font-weight="800" fill="#0F5132" ${ART_F}>Claimed</text>
  ${artPencil(468, 150)}`, 520, 230);
// what claiming gets you, one drawing each, in the order of CLAIM_GETS
const ART_CLAIM = {
  dates: () => artBox(`<rect x="40" y="34" width="320" height="192" rx="16" class="art-frame"/>
  <rect x="62" y="56" width="150" height="14" rx="7" fill="#0B2140"/><rect x="62" y="82" width="210" height="9" rx="4.5" class="art-line"/>
  <text x="62" y="124" font-size="11" font-weight="800" fill="#0B2140" ${ART_F}>Dates</text><text x="112" y="124" font-size="12" fill="#1F3A60" ${ART_F}>Sign-ups open</text>${artChip(212, 107, 70, 'Nov 12', true)}
  <text x="62" y="156" font-size="11" font-weight="800" fill="#0B2140" ${ART_F}>Hours</text><rect x="112" y="147" width="140" height="9" rx="4.5" class="art-line"/>
  <text x="62" y="188" font-size="11" font-weight="800" fill="#0B2140" ${ART_F}>Cost</text><rect x="112" y="179" width="90" height="9" rx="4.5" class="art-line"/>
  ${artPencil(318, 170)}`),
  space: () => artBox(`<rect x="60" y="40" width="280" height="180" rx="16" class="art-frame"/>
  <text x="84" y="72" font-size="12" font-weight="800" fill="#0B2140" ${ART_F}>Is there room?</text>
  <rect x="82" y="86" width="120" height="30" rx="15" fill="#DDF3E4" stroke="#1F7A3A" stroke-width="2.5"/><text x="142" y="105.5" text-anchor="middle" font-size="12" font-weight="800" fill="#0F5132" ${ART_F}>Spots open</text>
  <rect x="82" y="128" width="120" height="30" rx="15" fill="#FBEFC2"/><text x="142" y="147.5" text-anchor="middle" font-size="12" font-weight="800" fill="#5C4800" ${ART_F}>Waitlist</text>
  <rect x="82" y="170" width="120" height="30" rx="15" fill="#E7ECF2"/><text x="142" y="189.5" text-anchor="middle" font-size="12" font-weight="800" fill="#4B5563" ${ART_F}>Full</text>
  <circle cx="262" cy="101" r="18" fill="#F3C613"/><path d="M253.5 101.5l6 6 11-12" fill="none" stroke="#2A2100" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
  <text x="222" y="152" font-size="10" fill="#1F3A60" ${ART_F}>as of Nov 1</text>`),
  numbers: () => artBox(`<rect x="40" y="30" width="320" height="200" rx="16" class="art-frame"/>
  <text x="62" y="58" font-size="10" font-weight="800" fill="#1F3A60" letter-spacing=".08em" ${ART_F}>ONLY YOU SEE THIS</text>
  ${[[62, '412', 'times opened'], [164, '57', 'to sign up'], [258, '23', 'on a plan']].map(([x, n, l]) => `<text x="${x}" y="100" font-size="28" font-weight="800" fill="#0B2140" ${ART_F}>${n}</text><text x="${x}" y="118" font-size="10" fill="#1F3A60" ${ART_F}>${l}</text>`).join('')}
  ${[3, 5, 4, 7, 6, 2, 1, 6, 8, 9, 7, 10, 4, 3, 8, 11, 9, 12, 10, 5, 4, 9, 13, 12, 14, 11, 6, 5, 12, 15].map((v, i) => `<rect x="${62 + i * 9.4}" y="${206 - Math.round(v / 15 * 60)}" width="7" height="${Math.round(v / 15 * 60)}" rx="2" fill="#0F4D90"/>`).join('')}`),
  photo: () => artBox(`<rect x="50" y="36" width="300" height="188" rx="16" class="art-frame"/>
  <rect x="64" y="50" width="272" height="160" rx="8" fill="#F6E7C8"/><rect x="64" y="160" width="272" height="50" fill="#D9B98A"/>
  <circle cx="290" cy="90" r="18" fill="#F3C613"/><path d="M64 170c40-40 70-50 110-20s60 10 90-20 50-10 72 0v80H64z" fill="#2C8444"/>
  ${artChip(78, 62, 46, 'Photo')}`),
  claimed: () => artBox(`<rect x="40" y="50" width="320" height="160" rx="16" class="art-frame"/>
  <rect x="62" y="72" width="170" height="14" rx="7" fill="#0B2140"/><rect x="62" y="98" width="230" height="9" rx="4.5" class="art-line"/>
  ${artChip(62, 122, 40, 'Art')}${artChip(110, 122, 90, 'Grades K to 5')}
  <rect x="62" y="162" width="236" height="30" rx="15" fill="#DDF3E4"/><circle cx="80" cy="177" r="9" fill="#1F7A3A"/><path d="M75.5 177.5l3 3 6-6" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><text x="96" y="181.5" font-size="12" font-weight="800" fill="#0F5132" ${ART_F}>Claimed by the people who run it</text>`),
};
// Kids' Playground in a drawing: a lightbulb with a face (Eddie's kind, not a real child's), a pin with a star, a "?" cloud
const artStar = (R, r) => Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r : R; return `${(d * Math.cos(a)).toFixed(1)},${(d * Math.sin(a)).toFixed(1)}`; }).join(' ');
const artBulb = (cx, cy, glass, s = 1, hat = '') => `<g transform="translate(${cx} ${cy}) scale(${s})"><ellipse cx="0" cy="-6" rx="54" ry="50" fill="${glass}" opacity=".22"/><path d="M0 -44C-26 -44 -40 -24 -40 -6C-40 10 -28 18 -22 30H22C28 18 40 10 40 -6C40 -24 26 -44 0 -44Z" fill="${glass}" stroke="#0B2140" stroke-width="3" stroke-linejoin="round"/><rect x="-18" y="30" width="36" height="8" rx="3" fill="#FFFFFF" stroke="#0B2140" stroke-width="2.5"/><rect x="-15" y="38" width="30" height="8" rx="3" fill="#FFFFFF" stroke="#0B2140" stroke-width="2.5"/><circle cx="-13" cy="-8" r="9" fill="#FFFFFF" stroke="#0B2140" stroke-width="2.5"/><circle cx="13" cy="-8" r="9" fill="#FFFFFF" stroke="#0B2140" stroke-width="2.5"/><circle cx="-11" cy="-7" r="4.5" fill="#0B2140"/><circle cx="15" cy="-7" r="4.5" fill="#0B2140"/><path d="M-11 10Q0 20 11 10" fill="none" stroke="#0B2140" stroke-width="3" stroke-linecap="round"/>${hat === 'crown' ? '<path d="M-18 -40L-20 -60L-9 -50L0 -64L9 -50L20 -60L18 -40Z" fill="#F3C613" stroke="#0B2140" stroke-width="2.5" stroke-linejoin="round"/><circle cx="0" cy="-49" r="3" fill="#CC3000"/>' : hat === 'shades' ? '<rect x="-25" y="-15" width="22" height="13" rx="4" fill="#0B2140"/><rect x="3" y="-15" width="22" height="13" rx="4" fill="#0B2140"/><path d="M-3 -10H3" stroke="#0B2140" stroke-width="3"/>' : ''}</g>`;
const artPin = (cx, cy, r, ring, face) => `<g transform="translate(${cx} ${cy})"><circle r="${r}" fill="${ring}" stroke="#0B2140" stroke-width="3"/><circle r="${(r * 0.72).toFixed(1)}" fill="${face}" stroke="#0B2140" stroke-width="2"/><polygon points="${artStar(r * 0.42, r * 0.18)}" fill="#FFFFFF"/></g>`;
const artCloudQ = (cx, cy) => `<g transform="translate(${cx} ${cy})"><path d="M-24 14C-34 14 -34 0 -22 -1C-22 -14 -6 -18 0 -10C5 -22 22 -20 22 -7C32 -7 33 14 22 14Z" fill="#FFFFFF" stroke="#0B2140" stroke-width="2.5"/><text x="0" y="10" text-anchor="middle" font-size="22" font-weight="800" fill="#1763B8" ${ART_F}>?</text></g>`;
// a row of the "what you get" list: a drawing beside a heading and a sentence, numbered when a picture below matches
const artRow = (art, head, text, n = 0) => `<div class="acct-row"><div class="acct-row-art">${art}</div><div class="acct-row-text">${n ? `<i class="demo-n" aria-hidden="true">${n}</i>` : ''}<h3>${head}</h3><p>${text}</p></div></div>`;

// The pictures that say what an account gives you: on /register/, /account/ signed out, and the Account Features pages.
function accountArt() {
  const art = `<svg viewBox="0 0 520 300" aria-hidden="true" focusable="false">
  <defs><g id="acct-week"><rect width="120" height="152" rx="11" fill="#FFFFFF" stroke="#C9DAEE" stroke-width="1.5"/><path d="M0 11a11 11 0 0 1 11-11h98a11 11 0 0 1 11 11v17H0z" fill="#0F4D90"/><text x="11" y="19" font-size="11" font-weight="800" fill="#FFFFFF" font-family="Figtree, Arial, sans-serif">Sam’s week</text><circle cx="17" cy="44" r="7.5" fill="#E3EEFA"/><text x="17" y="47.4" text-anchor="middle" font-size="8.5" font-weight="800" fill="#0B2140" font-family="Figtree, Arial, sans-serif">M</text><rect x="31" y="38" width="62" height="12" rx="6" fill="#1F7A3A"/><circle cx="17" cy="65" r="7.5" fill="#E3EEFA"/><text x="17" y="68.4" text-anchor="middle" font-size="8.5" font-weight="800" fill="#0B2140" font-family="Figtree, Arial, sans-serif">T</text><rect x="31" y="59" width="48" height="12" rx="6" fill="#B4237A"/><circle cx="17" cy="86" r="7.5" fill="#E3EEFA"/><text x="17" y="89.4" text-anchor="middle" font-size="8.5" font-weight="800" fill="#0B2140" font-family="Figtree, Arial, sans-serif">W</text><rect x="31" y="80" width="70" height="12" rx="6" fill="#0E7C86"/><circle cx="17" cy="107" r="7.5" fill="#E3EEFA"/><text x="17" y="110.4" text-anchor="middle" font-size="8.5" font-weight="800" fill="#0B2140" font-family="Figtree, Arial, sans-serif">T</text><rect x="31" y="101" width="40" height="12" rx="6" fill="#6B3FA0"/><circle cx="17" cy="128" r="7.5" fill="#E3EEFA"/><text x="17" y="131.4" text-anchor="middle" font-size="8.5" font-weight="800" fill="#0B2140" font-family="Figtree, Arial, sans-serif">F</text><rect x="31" y="122" width="56" height="12" rx="6" fill="#C2410C"/></g></defs>
  <rect x="238" y="20" width="250" height="186" rx="13" class="art-frame"/>
  <path d="M212 214h302a7 7 0 0 1-7 12H219a7 7 0 0 1-7-12z" fill="#0B2140"/>
  <use href="#acct-week" x="262" y="38"/>
  <rect x="398" y="42" width="72" height="9" rx="4.5" class="art-line"/><rect x="398" y="60" width="54" height="9" rx="4.5" class="art-line"/><rect x="398" y="78" width="66" height="9" rx="4.5" class="art-line"/>
  <rect x="394" y="110" width="82" height="26" rx="13" fill="#F3C613"/><text x="435" y="127.5" text-anchor="middle" font-size="11" font-weight="800" fill="#2A2100" font-family="Figtree, Arial, sans-serif">Nebinger</text>
  <rect x="394" y="144" width="82" height="26" rx="13" class="art-chip"/><text x="435" y="161.5" text-anchor="middle" font-size="11" font-weight="800" class="art-ink" font-family="Figtree, Arial, sans-serif">Grades K, 3</text>
  <rect x="30" y="62" width="150" height="226" rx="22" class="art-frame"/><rect x="88" y="71" width="34" height="5" rx="2.5" fill="#0B2140"/>
  <use href="#acct-week" x="45" y="92"/>
  <path d="M128 58C140 22 212 16 240 54" fill="none" stroke="#0F4D90" stroke-width="2.5" stroke-dasharray="2 7" stroke-linecap="round"/>
  <circle cx="184" cy="29" r="17" fill="#F3C613"/><path d="M176 29.5l5.5 5.5 10-11" fill="none" stroke="#2A2100" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
  // a month on the fridge door, held by a magnet, and the same month on a phone
  const artFridge = artBox(`
  <rect x="38" y="18" width="150" height="226" rx="16" class="art-frame"/><path d="M38 100h150" stroke="#0B2140" stroke-width="3"/>
  <rect x="166" y="40" width="7" height="34" rx="3.5" fill="#0B2140"/><rect x="166" y="124" width="7" height="60" rx="3.5" fill="#0B2140"/>
  <rect x="62" y="118" width="98" height="104" rx="6" fill="#FFFFFF" stroke="#C9DAEE" stroke-width="1.5"/>
  <text x="70" y="134" font-size="9" font-weight="800" fill="#0B2140" ${ART_F}>November</text>
  ${[0, 1, 2, 3, 4].map(r => [0, 1, 2, 3, 4, 5, 6].map(c => `<rect x="${70 + c * 12}" y="${141 + r * 14}" width="10" height="10" rx="2" fill="${(r === 1 && c === 3) || (r === 3 && c === 4) ? '#F3C613' : (r === 2 && c === 1) ? '#0F4D90' : '#E3EEFA'}"/>`).join('')).join('')}
  <circle cx="111" cy="118" r="9" fill="#F3C613" stroke="#0B2140" stroke-width="2"/>
  <rect x="236" y="36" width="126" height="208" rx="20" class="art-frame"/><rect x="284" y="46" width="30" height="5" rx="2.5" fill="#0B2140"/>
  <text x="252" y="76" font-size="11" font-weight="800" fill="#0B2140" ${ART_F}>November</text>
  ${[0, 1, 2, 3, 4].map(r => [0, 1, 2, 3, 4, 5, 6].map(c => `<rect x="${252 + c * 14}" y="${86 + r * 16}" width="12" height="12" rx="2.5" fill="${(r === 1 && c === 3) || (r === 3 && c === 4) ? '#F3C613' : (r === 2 && c === 1) ? '#0F4D90' : '#E3EEFA'}"/>`).join('')).join('')}
  <rect x="252" y="176" width="98" height="9" rx="4.5" class="art-line"/><rect x="252" y="194" width="72" height="9" rx="4.5" class="art-line"/><rect x="252" y="212" width="86" height="9" rx="4.5" class="art-line"/>`);
  // an email with the sign-up date, and the school it is for
  const artRemind = artBox(`
  <rect x="70" y="70" width="260" height="160" rx="16" class="art-frame"/>
  <path d="M70 86l130 92 130-92" fill="none" stroke="#0B2140" stroke-width="3" stroke-linejoin="round"/>
  <rect x="104" y="20" width="192" height="96" rx="12" fill="#FFFFFF" stroke="#C9DAEE" stroke-width="1.5"/>
  <text x="120" y="46" font-size="12" font-weight="800" fill="#0B2140" ${ART_F}>Sign-ups open Monday</text>
  <rect x="120" y="58" width="120" height="8" rx="4" class="art-line"/><rect x="120" y="74" width="92" height="8" rx="4" class="art-line"/>
  ${artChip(248, 62, 36, 'Nov 3', true)}
  ${artChip(96, 196, 92, 'Nebinger', true)}${artChip(196, 196, 110, 'Chess Club')}
  <circle cx="330" cy="70" r="20" fill="#F3C613"/><path d="M330 58a8 8 0 0 0-8 8v6l-3 4h22l-3-4v-6a8 8 0 0 0-8-8zm-4 20a4 4 0 0 0 8 0z" fill="#2A2100"/>`);
  // one week, on two phones: yours and the person you share it with
  const artShare = artBox(`
  <rect x="34" y="40" width="130" height="206" rx="20" class="art-frame"/><rect x="84" y="50" width="30" height="5" rx="2.5" fill="#0B2140"/>
  ${artWeek(44, 66, 'Sam’s week', ART_DAYS, 110)}
  <rect x="236" y="40" width="130" height="206" rx="20" class="art-frame"/><rect x="286" y="50" width="30" height="5" rx="2.5" fill="#0B2140"/>
  ${artWeek(246, 66, 'Sam’s week', ART_DAYS, 110)}
  <path d="M170 136h56" stroke="#0F4D90" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 7"/><path d="M216 128l12 8-12 8" fill="none" stroke="#0F4D90" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  ${artChip(250, 10, 100, 'Grandma', true)}${artChip(50, 10, 68, 'You')}`);
  // three families' weeks side by side
  const artGroup = artBox(`
  <rect x="24" y="34" width="352" height="200" rx="16" class="art-frame"/>
  ${artWeek(46, 60, 'Sam', [['M', '#1F7A3A', 50], ['T', '#B4237A', 36], ['W', '#0E7C86', 56], ['T', '#6B3FA0', 30], ['F', '#C2410C', 44]], 98)}
  ${artWeek(151, 60, 'Rae', [['M', '#1F7A3A', 50], ['T', '#0E7C86', 44], ['W', '#0E7C86', 56], ['T', '#C2410C', 38], ['F', '#6B3FA0', 30]], 98)}
  ${artWeek(256, 60, 'Zoe', [['M', '#B4237A', 40], ['T', '#B4237A', 36], ['W', '#1F7A3A', 52], ['T', '#6B3FA0', 30], ['F', '#C2410C', 44]], 98)}
  ${artChip(148, 220, 104, 'Invite only', true)}`);
  // the Parent Portal: one screen with where each part has got to
  const artPortal = artBox(`
  <rect x="26" y="20" width="348" height="222" rx="16" class="art-frame"/>
  <text x="48" y="52" font-size="15" font-weight="800" fill="#0B2140" ${ART_F}>Parent Portal</text>
  ${[['Week', '#1F7A3A', 0.8], ['Days off', '#0E7C86', 0.5], ['Summer', '#C2410C', 0.3], ['To do', '#6B3FA0', 0.65]].map(([t, c, f], i) => { const x = 48 + (i % 2) * 158, y = 66 + Math.floor(i / 2) * 82; return `<rect x="${x}" y="${y}" width="146" height="70" rx="12" fill="#FFFFFF" stroke="#C9DAEE" stroke-width="1.5"/><circle cx="${x + 22}" cy="${y + 24}" r="12" fill="${c}"/><text x="${x + 42}" y="${y + 29}" font-size="12" font-weight="800" fill="#0B2140" ${ART_F}>${t}</text><rect x="${x + 14}" y="${y + 48}" width="118" height="8" rx="4" fill="#E3EEFA"/><rect x="${x + 14}" y="${y + 48}" width="${Math.round(118 * f)}" height="8" rx="4" fill="${c}"/>`; }).join('')}`);
  // two grown-ups, one set of plans
  const artCoparent = artBox(`
  ${artWeek(140, 54, 'Sam’s week', ART_DAYS, 120)}
  <circle cx="62" cy="104" r="16" fill="#F3C613"/><path d="M34 152a28 28 0 0 1 56 0z" fill="#F3C613"/>
  <circle cx="338" cy="104" r="16" fill="#0F4D90"/><path d="M310 152a28 28 0 0 1 56 0z" fill="#0F4D90"/>
  <path d="M94 128C112 128 118 124 134 118" fill="none" stroke="#0F4D90" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 7"/>
  <path d="M306 128C288 128 282 124 266 118" fill="none" stroke="#0F4D90" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 7"/>
  ${artChip(31, 166, 62, 'You', true)}${artChip(296, 166, 84, 'Co-parent')}`);
  // Kids' Playground: their own bulb, pins from bronze up, a map with a secret spot
  const artKids = artBox(`
  <rect x="20" y="16" width="360" height="228" rx="24" fill="#0F4D90"/>
  ${artPin(74, 74, 30, '#F3C613', '#1763B8')}${artPin(74, 152, 24, '#D6DEEA', '#3FA34D')}${artPin(74, 214, 18, '#E8A365', '#CC3000')}
  ${artBulb(196, 136, '#F3C613', 1.15, 'crown')}
  <rect x="268" y="50" width="94" height="132" rx="12" fill="#FFF4DA" stroke="#0B2140" stroke-width="3"/>
  <path d="M290 50C300 90 280 120 300 182" fill="none" stroke="#4DABF7" stroke-width="7" stroke-linecap="round"/>
  <path d="M318 132L338 120L352 140L332 156Z" fill="#F3C613" stroke="#0B2140" stroke-width="2"/>
  ${artCloudQ(326, 86)}
  ${artChip(268, 200, 94, 'Level 4', true)}`);
  // picking a favorite: two bulbs, which was more fun?
  const artFav = artBox(`
  ${artChip(110, 18, 180, 'Which was more fun?', true)}
  ${artBulb(108, 148, '#69DB7C', 1)}${artBulb(292, 148, '#74C0FC', 1, 'shades')}
  <circle cx="200" cy="150" r="26" fill="#CC3000" stroke="#0B2140" stroke-width="3"/><text x="200" y="158" text-anchor="middle" font-size="20" font-weight="800" fill="#FFFFFF" ${ART_F}>VS</text>
  ${artChip(52, 214, 112, 'Art club')}${artChip(236, 214, 112, 'Soccer')}`);
  return { art, artFridge, artRemind, artShare, artGroup, artPortal, artCoparent, artKids, artFav };
}
function accountPage(register = false) {
  // Two addresses. /register/ makes the case for an account: the two kinds of account and the form sit in the first
  // screen, beside the heading, and what an account gives you follows below as a row of pictures. /account/ is where
  // you log in (the form moves up beside the heading while you are signed out) and, once signed in, your account;
  // both of its headings are in the page and the right one shows before it paints. Someone already signed in who
  // opens /register/ is sent on.
  const hero = register ? `    <h1>${T(`Create your free account`)}</h1>
    <p class="lede">${GROUPS && daysOff ? T(`Keep every plan you build, the school week, the days off and the summer, and see them together in one private calendar for the whole year. It takes about a minute, and there’s no password to remember.`) : T(`Save your school, your kids’ grades and your week, and share a week with a grandparent or a sitter. It takes about a minute, and there’s no password to remember.`)}</p>
    <ul class="acct-gets">
      ${GROUPS && daysOff ? `<li>${T(`Plan each kid’s school week, days off and summer`)}</li>
      <li>${T(`See it all in one private calendar for the year, on your phone or the fridge`)}</li>` : `<li>${T(`Save your school and your kids’ week`)}</li>`}
      ${ALERTS ? `<li>${T(`Get a heads-up before sign-ups open`)}</li>` : ''}
      <li>${T(`Plan with your co-parent, and share a week with a sitter`)}</li>
      ${KIDS ? `<li>${T(`Kids’ Playground: pins and a map of Philly for your kids`)}</li>` : ''}
    </ul>
    <p id="acct-login" class="acct-login">${T(`Already have an account?`)} <a href="${link('account/', 1)}">${T(`Log in`)}</a></p>
    <div class="acct-hero-art acct-hero-ex">${planExample('week')}</div>`
    : `    <h1><span class="when-out">${T(`Log in to your account`)}</span><span class="when-in">${T(`Parent Portal`)}</span></h1>
    <p class="lede when-out">${T(`Your school, your plans and your kids’ calendar for the year, on any device. There’s no password to remember.`)} ${T(`New here?`)} <a href="${link('register/', 1)}">${T(`Create a free account`)}</a></p>
    <p class="lede when-in">${T(`Everything for planning your kids’ year in one place: their week, the days off, the summer, your calendar and to-do list, Kids’ Playground, and your account.`)}</p>
    <div class="acct-hero-art acct-hero-ex">${planExample('week')}</div>`;
  const page = `<div class="g-page" id="account"${register ? ' data-mode="register" data-clarity-mask="true"' : ''}></div>`;
  // the heading on the left, the form on the right: on /register/ the form starts there; on /account/ it moves up while signed out
  const heroGrid = `    <div class="acct-hero-text">
${hero}
    </div>
    <div class="acct-hero-form" data-clarity-mask="true">${register ? page : ''}</div>${register ? `
    <div id="acct-notice" class="acct-notice" hidden>
      <p class="acct-fine">${T(`Want to know how we use your and your kids’ data responsibly?`)} <button type="button" class="linkish" data-dialog="acct-data">${T(`Click here!`)}</button></p>
      <dialog id="acct-data" class="pas-dialog" aria-labelledby="acct-data-h"><div class="pas-dialog-in">
        <h2 id="acct-data-h">${T(`How we use your data`)}</h2>
        <p><b>${T(`How we use your info:`)}</b> ${T(`your email signs you in and gets occasional news about the site (unsubscribe in any email). Nothing is sold, and you can delete the account whenever you like.`)}</p>
        <p><b>${T(`How we use your kids’ info:`)}</b> ${T(`we don’t. It’s encrypted and yours alone, with no public link and no public page, and nobody sees it unless you share it with someone by name.`)}</p>
        <p><a href="${link('privacy/', 1)}#groups">${T(`Who can see what`)}</a></p>
        <button type="button" class="btn primary" data-dialog-close>${T(`Got it`)}</button>
      </div></dialog>
    </div>
    <p id="acct-google" class="hint" hidden>${T(`Google gives us your name and email, nothing else.`)}</p>` : ''}`;
  const { art, artFridge, artRemind, artShare, artGroup, artPortal, artCoparent, artKids, artFav } = accountArt();
  const plan = GROUPS && daysOff ? [
    artRow(`<div class="acct-art">${art}</div>`, T(`See the whole year in one calendar.`), T(`“My kids’ calendar” puts the school week, every day off, the camp weeks and each sign-up date in date order. Only you can open it.`)),
    artRow(artFridge, T(`Put it on your phone.`), T(`One calendar file for the year that you can bring up to date, and a picture of any month for the fridge.`)),
    artRow(artPortal, T(`Your Parent Portal.`), T(`See where you’re at: your kids’ week, days off, summer, calendar and a to-do list of camps to sign up for.`)),
    artRow(artCoparent, T(`Plan it with your co-parent.`), T(`You both see and change the same plans, each on your own phone.`)),
  ] : [artRow(`<div class="acct-art">${art}</div>`, T(`Keep your week.`), T(`Build it on your phone tonight, find it on your laptop tomorrow.`))];
  const kidsRows = KIDS ? [
    artRow(artKids, T(`Kids’ Playground, a page of their own.`), T(`Every class and camp earns them pins, secret spots on a map of Philly, and new stuff for their very own lightbulb.`)),
    artRow(artFav, T(`Their favorites come first.`), T(`They pick the class they had more fun at, and you see it first when you plan. Nothing they do there is counted or sent anywhere.`)),
  ] : [];
  const miss = [
    ALERTS ? artRow(artRemind, T(`Follow and save.`), T(`Follow a program, a camp or your school and its sign-up dates come by email. Save favorites to find them again.`)) : '',
    artRow(artShare, T(`Share a week with one person.`), T(`A grandparent or a sitter signs in to see it, and you can take it back.`)),
    GROUPS.pilot ? '' : artRow(artGroup, T(`Share with a small group.`), T(`A few families you invite by email see each other’s weeks. Nobody else can find the group or ask to join.`)),
  ].filter(Boolean);
  const body = `<div ${groupsAttrs(1)} data-clarity-mask="true" style="display:contents">
  <noscript><p class="ask">${T(`Accounts need JavaScript turned on.`)}</p></noscript>${register ? '' : `
  <div class="acct-main">${page}</div>`}
  <section class="acct-why when-out" aria-labelledby="acct-why-h">
    <h2 id="acct-why-h">${T(`What an account gives you`)}</h2>
    <div class="acct-group">
      <h2 class="acct-group-h">${T(`Plan the whole year`)}</h2>
      ${plan.join('\n      ')}
    </div>
    <div class="acct-group">
      <h2 class="acct-group-h">${T(`Never miss a thing`)}</h2>
      ${miss.join('\n      ')}
    </div>${kidsRows.length ? `
    <div class="acct-group">
      <h2 class="acct-group-h">${T(`Something for your kids`)}</h2>
      ${kidsRows.join('\n      ')}
    </div>` : ''}
  </section>
  <section class="acct-close when-out">
    <h2>${T(`Create a free account`)}</h2>
    <p>${T(`It’s free. The plans you make are kept in your profile, so they’re on your phone and your computer, and you can delete the account whenever you like.`)}</p>
    <p class="actions"><a class="btn primary big" href="${register ? '#account' : link('register/', 1)}">${register ? T(`Create Free Account`) : T(`Create a free account`)}</a></p>${cfg.termsLive === true ? `
    <p class="hint">${T(`Making an account means you agree to the`)} <a href="${link('terms/', 1)}">${T(`terms of use`)}</a>.</p>` : ''}
    <p class="hint">${T(`Run a program or camp?`)} <a href="${link('managers/', 1)}">${T(`Claim your listing`)}</a>${T(`. It’s the same account.`)}</p>
  </section>
  <script type="application/json" id="groups-data">${JSON.stringify({ grades: GRADES, ages: AGES, schools: [...schools].sort((a, b) => a.shortName.localeCompare(b.shortName)).map(s => ({ id: s.id, name: s.shortName, ...(CLOSURES.families && clDistrict(s) ? { d: 1 } : {}) })), ...(CLOSURES.families ? { closures: 1 } : {}), hoods: accountHoods(), news: NEWS.slice(0, 5), ...(register ? {} : { programs: Object.fromEntries(programs.map(p => [p.id, p.name])), camps: Object.fromEntries(summerCamps.map(c => [c.id, c.name])) }) }).replace(/</g, '\\u003c')}</script>
</div>`;
  return layout({ title: register ? 'Create a free account' : 'Your account', description: register ? `Create a free ${cfg.siteName} account to keep your week, days-off and summer plans, see the whole year in one private calendar, plan with your co-parent, and give your kids a Kids’ Playground of their own.` : `Sign in to ${cfg.siteName} to keep your school and week in a profile, or to share a week.`, pathName: register ? 'register/' : 'account/', depth: 1, current: null, hero: heroGrid, body, noindex: true, quiet: !register, theme: 'acct-head', scripts: groupsScript(1) });
}
// "My profile": a snapshot of the account on one card (nothing is changed here; that is the account page). The page is a shell; groups.js fills it
// (the same script as the account page, told which page it is on by data-view). Signed out, it shows the log-in form.
function profilePage() {
  const hero = `    <h1><span class="when-out">${T(`Log in to see your profile`)}</span><span class="when-in">${T(`My profile`)}</span></h1>
    <p class="lede when-out">${T(`Your school, what you follow, your favorites and your plans, on any device. There’s no password to remember.`)} ${T(`New here?`)} <a href="${link('register/', 1)}">${T(`Create a free account`)}</a></p>
    <p class="lede when-in">${T(`Everything in your account, on one card. To change any of it, go to your account.`)}</p>`;
  const body = `<div ${groupsAttrs(1)} data-clarity-mask="true" style="display:contents">
  <noscript><p class="ask">${T(`Your profile needs JavaScript turned on.`)}</p></noscript>
  <div class="g-page" id="account" data-view="profile"></div>
  <script type="application/json" id="groups-data">${JSON.stringify({ grades: GRADES, ages: AGES, schools: [...schools].sort((a, b) => a.shortName.localeCompare(b.shortName)).map(s => ({ id: s.id, name: s.shortName, ...(CLOSURES.families && clDistrict(s) ? { d: 1 } : {}) })), ...(CLOSURES.families ? { closures: 1 } : {}), hoods: accountHoods(), news: NEWS.slice(0, 5), programs: Object.fromEntries(programs.map(p => [p.id, p.name])) }).replace(/</g, '\\u003c')}</script>
</div>`;
  return layout({ title: 'My profile', description: `Your ${cfg.siteName} profile: you, your kids, your school, what you follow, your favorites and your plans, on one card.`, pathName: 'profile/', depth: 1, current: null, hero, body, noindex: true, quiet: true, scripts: groupsScript(1) });
}
// A page whose address changed: send the visitor on, keeping anything after the address (?l=, ?q=).
const movedPage = (to, depth) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>This page has moved</title>
<link rel="canonical" href="${cfg.siteUrl}/${to}">
<script>location.replace(${JSON.stringify(link(to, depth))} + location.search + location.hash);</script>
<meta http-equiv="refresh" content="0;url=${link(to, depth)}"></head>
<body><p><a href="${link(to, depth)}">This page has moved. Go to it.</a></p></body></html>
`;

// ---------- for the people who manage a program: find a listing and claim it ----------
// What claiming gets you, in the order the example listing beside it is numbered.
const CLAIM_GETS = () => CLAIM_GETS_ALL().filter(([, name, text]) => !(name === REMOVED && text === REMOVED));
const CLAIM_GETS_ALL = () => [
  ['dates', T(`Keep your dates current.`), T(`Post sign-up openings, deadlines, term dates and camp days as soon as you set them, instead of waiting for us to find them.`)],
  ['space', T(`Say whether there’s space.`), T(`Mark your listing “Spots open”, “Waitlist” or “Full”. It shows to parents straight away, with the date.`)],
  ['numbers', T(`See your numbers.`), T(`How many times your listing was opened this month, how many clicks went on to your sign-up page and website, and how many families put you on a plan.`)],
  ...(GROUPS.photos ? [['photo', T(`Add a photo.`), T(`One picture of your space or an activity at the top of your listing.`)]] : []),
  ['claimed', T(`Show parents it’s kept up.`), T(`A “Claimed” mark tells them the listing is looked after by the people who run it.`)],
];
// A picture of a claimed listing, built from the same parts a real one uses. The program is invented, and says so.
function claimDemo() {
  const at = Object.fromEntries(CLAIM_GETS().map(([k], i) => [k, `<i class="demo-n" aria-hidden="true">${i + 1}</i>`]));
  const bars = [3, 5, 4, 7, 6, 2, 1, 6, 8, 9, 7, 10, 4, 3, 8, 11, 9, 12, 10, 5, 4, 9, 13, 12, 14, 11, 6, 5, 12, 15];
  const spark = `<svg class="claim-spark" viewBox="0 0 300 44" preserveAspectRatio="none" focusable="false">${bars.map((v, i) => { const h = Math.max(3, Math.round(v / 15 * 40)); return `<rect x="${i * 10 + 1}" y="${44 - h}" width="8" height="${h}" rx="2"/>`; }).join('')}</svg>`;
  const photo = GROUPS.photos ? `<div class="demo-photo">${at.photo}<svg viewBox="0 0 400 120" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="400" height="120" fill="#F6E7C8"/><rect y="86" width="400" height="34" fill="#D9B98A"/><rect x="26" y="20" width="74" height="52" rx="4" fill="#FFFFFF" stroke="#B88A00" stroke-width="3"/><path d="M36 62l16-20 12 13 9-8 17 15z" fill="#2C8444"/><circle cx="84" cy="34" r="6" fill="#F3C613"/><rect x="120" y="14" width="56" height="66" rx="4" fill="#FFFFFF" stroke="#B4237A" stroke-width="3"/><circle cx="148" cy="42" r="15" fill="#B4237A"/><circle cx="148" cy="42" r="7" fill="#F3C613"/><rect x="214" y="60" width="150" height="10" rx="3" fill="#8A5A2B"/><rect x="226" y="70" width="8" height="34" fill="#8A5A2B"/><rect x="344" y="70" width="8" height="34" fill="#8A5A2B"/><rect x="236" y="36" width="22" height="24" rx="4" fill="#1763B8"/><rect x="266" y="42" width="18" height="18" rx="4" fill="#C2410C"/><rect x="292" y="32" width="20" height="28" rx="4" fill="#2C8444"/><path d="M322 60V30M318 30h8" stroke="#0B2140" stroke-width="3" stroke-linecap="round"/><path d="M332 60V26M328 26h8" stroke="#6B3FA0" stroke-width="3" stroke-linecap="round"/></svg></div>` : '';
  return `<figure class="claim-demo">
      <div class="demo-page" aria-hidden="true">
        <div class="demo-bar"><i></i><i></i><i></i><span>${esc(cfg.siteUrl.replace(/^https?:\/\//, ''))}/programs/your-program/</span></div>
        <div class="demo-hero">
          <p class="demo-name">${T(`Maple Street Arts Club`)}</p>
          <p class="demo-what">${T(`Painting, clay and printmaking after school, with pickup from two schools`)}</p>
          <p class="demo-chips"><span>${T(`Art`)}</span><span>${T(`Grades`)} <b>K ${T(`to`)} 5</b></span><span class="claimed-mark"><b>${T(`Claimed`)}</b> ${T(`by the people who run it`)}${at.claimed}</span><span class="space-mark open"><b>${T(`Spots open`)}</b> ${T(`as of Oct 6`)}${at.space}</span></p>
        </div>
        <div class="demo-body">
          ${photo}
          <div class="strip">${GRADES.map(g => `<i class="cell${['K', '1', '2', '3', '4', '5'].includes(String(g)) ? ' on' : ''}">${g}</i>`).join('')}</div>
          <dl>
            <dt>${T(`Hours`)}</dt><dd>${T(`Monday to Thursday, dismissal to 6 pm`)}</dd>
            <dt>${T(`Cost`)}</dt><dd>${T(`$95 a week, with a sibling discount`)}</dd>
            <dt>${T(`Dates`)}</dt><dd><b>${T(`Winter term sign-up opens November 12`)}</b>${at.dates}<br><span class="demo-link">${T(`Add to calendar`)}</span></dd>
          </dl>
          <p class="demo-actions"><span class="btn primary">${T(`Sign up`)}</span><span class="btn">${T(`Website`)}</span></p>
          <p class="demo-src">${T(`Checked October 6.`)}</p>
        </div>
      </div>
      <div class="demo-stats" aria-hidden="true">
        <p class="demo-only">${T(`Only you see this`)}${at.numbers}</p>
        <div class="claim-stats">
          <h4>${T(`Your listing, last 30 days`)}</h4>
          <div class="claim-nums">
            <div class="claim-num"><b>412</b><span>${T(`times your listing was opened`)}</span></div>
            <div class="claim-num"><b>57</b><span>${T(`clicks to sign up`)}</span></div>
            <div class="claim-num"><b>23</b><span>${T(`times it was put on a family’s plan`)}</span></div>
          </div>
          ${spark}
        </div>
      </div>
      <figcaption>${T(`An example of a claimed listing. The program and its numbers are made up.`)}</figcaption>
    </figure>`;
}
function directorsPage() {
  const L = claimListings();
  // The page where a program claims its listing. Like the sign-up page: the heading and the search sit in the first
  // screen, what claiming gets you follows as rows of drawings (numbered like the example listing under them), then
  // premium, how it works, good to know, and a closing band back to the search. Signed in with a listing, the
  // search moves down the page and the listing's own tools take its place (groups.js).
  const hero = `    <h1>${T(`Run a program or camp? Claim your listing.`)}</h1>
    <p class="lede">${T(`Find your program below and claim it with your work email. Then keep its dates, costs and hours up to date yourself. It’s free, and it takes a couple of minutes.`)}</p>`;
  const page = `<div class="g-page" id="claims" data-clarity-mask="true"${CLAIM_BY_CODE ? ' data-claim-code="1"' : ''}${CLOSURES.families ? ' data-closures="1"' : ''}${GROUPS.photos ? ' data-photos="1"' : ''}${GROUPS.premium !== 'off' ? ` data-qr="${link('assets/qr.js', 1)}${stamp('src/qr.js')}"` : ''}${PM_LISTED ? ` data-pm-from="${PM_PRICE.month}" data-pm-year="${PM_PRICE.year}"` : ''}${LISTING_FRAME ? ' data-frame="1"' : ''}${PREMIUM_CTA ? ' data-pm-cta="1"' : ''}></div>`;
  const heroGrid = `    <div class="acct-hero-text">
${hero}
    </div>
    <div class="acct-hero-form" data-clarity-mask="true">${page}<div class="acct-hero-art">${artListingKept()}</div></div>`;
  const gets = CLAIM_GETS();
  const rows = gets.map(([k, name, text], i) => artRow(ART_CLAIM[k](), name, text, i + 1));
  const keep = rows.filter((r, i) => ['dates', 'space', 'photo'].includes(gets[i][0])), see = rows.filter((r, i) => ['numbers', 'claimed'].includes(gets[i][0]));
  const body = `<div ${groupsAttrs(1)} style="display:contents">
  <noscript><p class="ask">${T(`Claiming a listing needs JavaScript turned on.`)}</p></noscript>
  <div class="acct-main"></div>
  <script type="application/json" id="claims-data">${JSON.stringify(Object.entries(L).map(([k, v]) => [k, v.n, v.d, v.m === 'match' ? 1 : 0, ...(v.h ? [1] : [])])).replace(/</g, '\\u003c')}</script>
  <section class="acct-why" id="why" aria-labelledby="why-h">
    <h2 id="why-h">${T(`What claiming gets you`)}</h2>
    <p class="acct-why-lede">${T(`Your listing is already on the site, and parents are already reading it. Claim it and it becomes yours to keep right.`)}</p>
    <div class="acct-group">
      <h2 class="acct-group-h">${T(`Keep it right`)}</h2>
      ${keep.join('\n      ')}
    </div>
    <div class="acct-group">
      <h2 class="acct-group-h">${T(`See it working`)}</h2>
      ${see.join('\n      ')}
    </div>
  </section>
  <section class="section" id="see">
    <h2>${T(`See it on a listing`)}</h2>
    <p>${T(`The numbers on the picture match the list above.`)}</p>
    ${claimDemo()}
  </section>${PM_LISTED ? `
  <section class="section pm-cta" id="premium-cta">
    <div class="pm-cta-box">
      <div class="pm-cta-say">
        <h2>${T(`Want more on your listing?`)}</h2>
        <p>${T(`A premium listing adds photos and your logo, a section in your own words, an offer or event line, your social links and up to three Instagram posts, a button parents use to send you a question, month-by-month numbers and a pin of your own in Kids’ Playground. The listing itself stays free; premium is the extras.`)}</p>
      </div>
      <p class="actions"><a class="btn primary" href="${link('premium/', 1)}" data-track="premium_cta_managers">${T(`See what premium adds`)}</a><span class="hint">${T(`From {price} a month. Claim your listing first; premium is added to it.`, { price: '$' + PM_PRICE.month })}</span></p>
    </div>
  </section>` : ''}
  <section class="section">
    <h2>${T(`How claiming works`)}</h2>
    <ol class="steps">
      <li><b>${T(`Find your listing.`)}</b> ${T(`Search by name above. Every program and summer camp on the site is there.`)}</li>
      <li><b>${T(`Sign in with your work email.`)}</b> ${T(`It has to be an address at your program’s own website: if the listing’s website is example.org, an address ending in @example.org. That is how we know you speak for it. If the addresses match, the claim stands straight away.`)}</li>
      <li><b>${T(`Send changes when something moves.`)}</b> ${T(`New dates, a new price, new hours. We read each one and update the listing, usually within a few days.`)}</li>
    </ol>
  </section>
  <section class="notes">
    <h2>${T(`Good to know`)}</h2>
    <ul>
      <li>${T(`A personal address (Gmail, Yahoo and so on) can’t claim a listing, even if it’s the one printed on your flyer. We have no way to tell it apart from anyone else’s.`)}</li>
      <li>${T(`“Continue with Google” works if your work email is a Google account at your program’s address. A personal Gmail account will sign you in, but it can’t claim anything.`)}</li>
      <li>${T(`Some listings sit on a website many people share: a city rec center, a school’s clubs, a program inside a university. Those claims wait for us to say yes, and we may write to ask a question first.`)}</li>
      <li>${T(`Parents see a “Claimed” mark on the listing. Your name and email address are never shown.`)}</li>
      <li>${T(`A claim doesn’t change what the listing says by itself. Changes you send are looked at by a person, then published.`)}</li>${GROUPS.photos ? `
      <li>${T(`Only send a photo you have the right to use, with permission from the families of any children in it.`)}</li>` : ''}
      <li>${T(`Listings are free and stay free. Nobody pays to be listed or to be ranked higher.`)}${PM_LISTED ? ` ${T(`Want more on yours?`)} <a href="${link('premium/', 1)}" data-track="premium_from_managers">${T(`A premium listing adds photos, your own words and offers.`)}</a>` : GROUPS.photos ? '' : ' ' + T(`Paid extras, such as a photo at the top of your listing, are planned for later.`)}</li>
      <li>${T(`Not on the site yet?`)} <a href="${link('suggest/', 1)}">${T(`Suggest your program`)}</a> ${T(`or`)} <a href="${link('suggest/', 1)}?kind=camp">${T(`your camp`)}</a>${T(`, with its website, and claim it once it’s up.`)}</li>
    </ul>
  </section>
  <section class="acct-close">
    <h2>${T(`Claim your listing`)}</h2>
    <p>${T(`It’s free, it takes a couple of minutes, and the listing stays yours to keep right.`)}</p>
    <p class="actions"><a class="btn primary big" href="#claims">${T(`Find your listing`)}</a></p>
    <p class="hint"><a href="${link('privacy/', 1)}#managers">${T(`What we keep about a claim is on the privacy page.`)}</a></p>
  </section>
</div>`;
  return layout({ title: 'For program managers: find and claim your listing', description: `Run an after-school program or camp in Philadelphia? Find your ${cfg.siteName} listing, claim it with your work email, and keep its dates, costs and hours up to date. Free.`, pathName: 'managers/', depth: 1, current: null, theme: 'acct-head', hero: heroGrid, body, scripts: groupsScript(1), headEnd: LISTING_FRAME ? listingFrameHead(1) : '' });
}

// The page where a program signs a claimed listing up for premium (/premium/). While premium is in "preview" it is
// not linked from anywhere and is kept out of search engines and the sitemap; once premium is on (PM_LISTED) the
// managers page points to it. The words and prices are here; the box that knows who is signed in and which
// listings they hold is drawn by groups.js.
function premiumPage() {
  const D = 1, P = PM_PRICE, money = n => '$' + n;
  const free = Math.round((12 * P.month - P.year) / P.month);   // months a year's plan saves
  // In the order the picture shows them: each has a numbered dot there and in the list beside it.
  const gets = [
    ['photos', T(`Photos and your logo`), T(`Up to six photos and a logo, at the top of your listing.`)],
    ['offer', T(`An offer or event line`), T(`An open house, a trial class, early-bird pricing. It shows near the top until the date you set.`)],
    ['words', T(`A section in your own words`), T(`Say what makes your program yours, the way you’d say it to a parent on a tour.`)],
    ['social', T(`Your social links and Instagram posts`), T(`Links to your Instagram, Facebook, TikTok or YouTube, and up to three Instagram posts you pick. The posts load only when a parent taps to see them.`)],
    ['ask', T(`A button for questions`), T(`Parents send a question from your listing and it lands in your inbox, with their address to reply to.`)],
    ['numbers', T(`Fuller numbers`), T(`Month by month: how often your listing was opened, how many families follow it or saved it, and which schools they come from. Numbers only, never who.`)],
    ['flyer', T(`A flyer to print`), T(`With a code that opens your listing, for the front desk or the school fair.`)],
    ['pin', T(`A pin in Kids’ Playground`), T(`Your own pin, in your color, for the children who go to your program. They get it only after going there: it’s never shown to a child as something to go and get.`)],
  ];
  const at = Object.fromEntries(gets.map(([k], i) => [k, `<i class="demo-n" aria-hidden="true">${i + 1}</i>`]));
  // A picture of a premium listing, built from the parts a real one uses. The program is invented, and says so.
  const art = (inner, bg) => `<svg viewBox="0 0 120 90" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="120" height="90" fill="${bg}"/>${inner}</svg>`;
  const room = `<svg viewBox="0 0 400 120" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="400" height="120" fill="#F6E7C8"/><rect y="86" width="400" height="34" fill="#D9B98A"/><rect x="26" y="20" width="74" height="52" rx="4" fill="#FFFFFF" stroke="#B88A00" stroke-width="3"/><path d="M36 62l16-20 12 13 9-8 17 15z" fill="#2C8444"/><circle cx="84" cy="34" r="6" fill="#F3C613"/><rect x="120" y="14" width="56" height="66" rx="4" fill="#FFFFFF" stroke="#B4237A" stroke-width="3"/><circle cx="148" cy="42" r="15" fill="#B4237A"/><circle cx="148" cy="42" r="7" fill="#F3C613"/><rect x="214" y="60" width="150" height="10" rx="3" fill="#8A5A2B"/><rect x="226" y="70" width="8" height="34" fill="#8A5A2B"/><rect x="344" y="70" width="8" height="34" fill="#8A5A2B"/><rect x="236" y="36" width="22" height="24" rx="4" fill="#1763B8"/><rect x="266" y="42" width="18" height="18" rx="4" fill="#C2410C"/><rect x="292" y="32" width="20" height="28" rx="4" fill="#2C8444"/><path d="M322 60V30M318 30h8" stroke="#0B2140" stroke-width="3" stroke-linecap="round"/><path d="M332 60V26M328 26h8" stroke="#6B3FA0" stroke-width="3" stroke-linecap="round"/></svg>`;
  const thumbs = [
    art('<rect x="30" y="14" width="60" height="62" rx="3" fill="#FFFFFF" stroke="#0F4D90" stroke-width="3"/><circle cx="50" cy="38" r="9" fill="#F3C613"/><path d="M36 68l14-16 10 9 9-12 15 19z" fill="#1763B8"/>', '#DAEDFE'),
    art('<rect y="62" width="120" height="28" fill="#D9B98A"/><path d="M22 62c-2-16 4-26 14-26s16 10 14 26z" fill="#C2410C"/><path d="M58 62c-3-22 3-36 12-36s15 14 12 36z" fill="#2C8444"/><path d="M90 62c-1-10 2-16 8-16s9 6 8 16z" fill="#6B3FA0"/><rect x="30" y="32" width="12" height="5" rx="2" fill="#8A2C06"/><rect x="64" y="22" width="12" height="5" rx="2" fill="#1F5A22"/>', '#FFF4C2'),
    art('<rect x="18" y="18" width="38" height="52" rx="3" fill="#FFFFFF"/><path d="M26 58l8-24 8 14 6-8 4 18z" fill="#B4237A"/><rect x="64" y="18" width="38" height="52" rx="3" fill="#FFFFFF"/><circle cx="83" cy="40" r="11" fill="#2C8444"/><rect x="72" y="56" width="22" height="5" rx="2" fill="#0B2140"/>', '#D6F3D2'),
  ];
  const months = [['May', 34], ['Jun', 52], ['Jul', 41], ['Aug', 88], ['Sep', 100], ['Oct', 71]];
  const qr = '<svg viewBox="0 0 54 70" focusable="false"><rect width="54" height="70" fill="#FFFFFF"/><rect x="6" y="6" width="42" height="6" rx="2" fill="#0B2140"/><rect x="6" y="15" width="30" height="3" rx="1.5" fill="#9DB2CC"/>' + [[0, 0], [1, 0], [3, 0], [5, 0], [0, 1], [2, 1], [4, 1], [5, 1], [1, 2], [2, 2], [5, 2], [0, 3], [3, 3], [4, 3], [0, 4], [1, 4], [3, 4], [5, 4], [2, 5], [4, 5], [5, 5]].map(([x, y]) => `<rect x="${12 + x * 5}" y="${24 + y * 5}" width="5" height="5" fill="#0B2140"/>`).join('') + '<rect x="14" y="60" width="26" height="4" rx="2" fill="#F3C613"/></svg>';
  const demo = `<figure class="claim-demo pm-demo">
      <div class="demo-page" aria-hidden="true">
        <div class="demo-bar"><i></i><i></i><i></i><span>${esc(cfg.siteUrl.replace(/^https?:\/\//, ''))}/programs/your-program/</span></div>
        <div class="demo-hero">
          <p class="demo-name">${T(`Maple Street Arts Club`)}</p>
          <p class="demo-what">${T(`Painting, clay and printmaking after school, with pickup from two schools`)}</p>
          <p class="demo-chips"><span>${T(`Art`)}</span><span>${T(`Grades`)} <b>K ${T(`to`)} 5</b></span><span class="claimed-mark"><b>${T(`Claimed`)}</b> ${T(`by the people who run it`)}</span></p>
        </div>
        <div class="demo-body">
          <div class="demo-photo">${at.photos}${room}</div>
          <p class="pm-offer-line"><b>${T(`From the program`)}</b> ${T(`Open house on November 12 at 6 pm. Come see the studio and meet the teachers.`)}${at.offer}</p>
          <div class="pmd-words">
            <p class="pmd-h">${T(`In their own words`)}${at.words}</p>
            <p class="pm-by"><span class="pmd-logo">${art('<circle cx="60" cy="45" r="30" fill="#B4237A"/><path d="M44 58l10-26 6 16 6-16 10 26" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>', '#FFFFFF')}</span><span>${T(`Written by Maple Street Arts Club, not by us.`)}</span></p>
            <p class="pmd-text">${T(`We keep groups small, so every kid gets their hands in the clay. Most afternoons end with something to carry home.`)}</p>
          </div>
          <p class="pmd-social"><span>Instagram</span><span>Facebook</span>${at.social}</p>
          <div class="pmd-thumbs">${thumbs.join('')}</div>
          <p class="demo-actions"><span class="btn primary">${T(`Sign up`)}</span><span class="btn">${T(`Ask a question`)}</span>${at.ask}</p>
        </div>
      </div>
      <div class="demo-stats" aria-hidden="true">
        <p class="demo-only">${T(`Only you see this`)}${at.numbers}</p>
        <div class="claim-stats">
          <h4>${T(`Your listing, month by month`)}</h4>
          <div class="pmd-months">${months.map(([m, h]) => `<span><i style="height:${Math.round(h * 0.54)}px"></i>${m}</span>`).join('')}</div>
          <ul class="pm-schools"><li>Elm Street School <span>38</span></li><li>Parkside Elementary <span>21</span></li><li>Riverview Charter <span>12</span></li></ul>
        </div>
        <p class="pmd-flyer">${qr}<span>${T(`A flyer with your listing’s code, ready to print`)}${at.flyer}</span></p>
      </div>
      <figcaption>${T(`An example of a premium listing. The program, its schools and its numbers are made up.`)}</figcaption>
    </figure>`;
  // The two plans, each with its own button to the sign-up box (which starts on that plan).
  const card = (plan, name, price, per, note, pick, small) => `<div class="pm-plan${pick ? ' best' : ''}${small ? ' small' : ''}" data-plan="${plan}">
      ${pick ? `<p class="pm-flag">${T(`Best value`)}</p>` : ''}
      <h3>${name}</h3>
      <p class="pm-price"><b>${money(price)}</b> <span>${per}</span></p>
      <p class="pm-plan-note">${note}</p>
      <p class="actions"><a class="btn${pick ? ' primary' : ''}" href="?plan=${plan}#signup" data-track="premium_to_signup">${plan === 'year' ? T(`Sign up yearly`) : T(`Sign up monthly`)}</a></p>
    </div>`;
  const plans = small => `<div class="pm-plans${small ? ' small' : ''}">
    ${card('year', T(`Yearly`), P.year, T(`a year`), free > 1 ? T(`{n} months free, compared with paying by the month.`, { n: ['', '', 'Two', 'Three', 'Four'][free] || String(free) }) : free === 1 ? T(`One month free, compared with paying by the month.`) : T(`One payment for the year.`), free > 0, small)}
    ${card('month', T(`Monthly`), P.month, T(`a month`), T(`Pay as you go.`), false, small)}
    </div>`;
  const ICON = {
    photos: 'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm1 2v10h14V7zm3 2a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm-2 7 3.5-4 2.5 3 2-2.5 3 3.5z',
    offer: 'M3 10v4a1 1 0 0 0 1 1h2l6 4V5L6 9H4a1 1 0 0 0-1 1zm12-1.5v7a3.5 3.5 0 0 0 0-7zm0-4v2a7.5 7.5 0 0 1 0 11v2a9.5 9.5 0 0 0 0-15z',
    words: 'M6 5h5v6H8v1a2 2 0 0 0 2 2v2a4 4 0 0 1-4-4zm8 0h5v6h-3v1a2 2 0 0 0 2 2v2a4 4 0 0 1-4-4z',
    social: 'M18 2a3 3 0 1 1 0 6a3 3 0 1 1 0-6zM6 9a3 3 0 1 1 0 6a3 3 0 1 1 0-6zm12 7a3 3 0 1 1 0 6a3 3 0 1 1 0-6zM7.4 10.7l9.5-5.6l.9 1.6l-9.5 5.6zm.9 2.6l9.5 5.6l-.9 1.6l-9.5-5.6z',   // (it had none, and the page drew d="undefined")
    ask: 'M4 4h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-7l-5 4v-4H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm1 2v8h5v2.5l3-2.5h6V6zm6.2 1.5c1.7 0 2.8 1 2.8 2.3 0 1-.6 1.5-1.2 1.9-.5.3-.6.5-.6.9h-2c0-1 .4-1.6 1.1-2 .5-.3.7-.5.7-.8 0-.3-.3-.6-.8-.6s-.9.3-1 .8l-1.9-.4c.3-1.3 1.4-2.1 2.9-2.1zM11.2 13h2v2h-2z',
    numbers: 'M4 19V9h3v10zm6.5 0V5h3v14zm6.5 0v-7h3v7zM3 20h18v1H3z',
    flyer: 'M4 3h10l6 6v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm1 2v16h13V10h-5V5zm2 8h3v3H7zm5 0h3v3h-3zm-5 4h3v2H7zm5 0h3v2h-3z',
    pin: 'M8 2h3l1 3 1-3h3l-2.4 6.4A6.5 6.5 0 1 1 10.4 8.4z',
  };
  const hero = `    <h1>${T(`Premium listings`)}</h1>
    <p class="lede">${T(`Your listing on {site} is free, and it stays free. Premium adds your photos, your words and your offers to it, and shows you what families do with it.`, { site: cfg.siteName })}</p>
    ${plans(false)}
    ${P.laterMonth && P.laterYear ? `<p class="pm-founding">${T(`These are the founding prices, monthly and yearly, for the first programs to sign up. Yours stays the same for as long as you stay signed up. Later, premium will cost {m} a month or {y} a year.`, { m: money(P.laterMonth), y: money(P.laterYear) })}</p>` : ''}
    <p class="hero-fine">${T(`Run a free program, a school club or a rec center?`)} <a href="${link('contact/', D)}">${T(`Write to us before you sign up.`)}</a></p>`;
  const body = `<div ${groupsAttrs(D)} style="display:contents">
${pageNav(jumpNav(), `<a class="btn primary pagenav-go" href="#signup">${T(`Sign up`)}</a>`)}
  <section class="section" id="what" data-jump-to="What you get">
    <h2>${T(`What premium adds`)}</h2>
    <div class="pm-gets">
${gets.map(([k, h, p], i) => `      <div class="pm-get"><span class="pm-get-ic" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path fill="currentColor" d="${ICON[k]}"/></svg></span><i class="demo-n" aria-hidden="true">${i + 1}</i><h3>${h}</h3><p>${p}</p></div>`).join('\n')}
    </div>${SPONSORED ? `
    <p class="pm-sponsored"><b>${T(`And a tile on the Sponsored page.`)}</b> ${T(`Paid premium comes with a tile, labeled Sponsored, on one page families visit to find what they don’t know yet: camps from January to April 30, after-school programs the rest of the year. The tiles come in a new order on every visit, and nothing paid changes any other list.`)} <a href="${link(sponsoredPath, D)}">${T(`See the Sponsored page`)}</a></p>` : ''}
  </section>
  <section class="section" id="see" data-jump-to="See it">
    <h2>${T(`See it on a listing`)}</h2>
    <p>${T(`The numbers on the picture match the list above.`)}</p>
    ${demo}
  </section>
  <section class="section" id="how" data-jump-to="How it works">
    <h2>${T(`How it works`)}</h2>
    <ol class="pm-steps">
      <li><i class="demo-n" aria-hidden="true">1</i><div><b>${T(`Claim your listing.`)}</b> ${T(`It’s free, with your work email, and it takes a couple of minutes.`)} <a href="${link('managers/', D)}">${T(`Claim it here.`)}</a></div></li>
      <li><i class="demo-n" aria-hidden="true">2</i><div><b>${T(`Sign in below with that email.`)}</b> ${T(`No password: we send a 6-digit code and you type it in.`)}</div></li>
      <li><i class="demo-n" aria-hidden="true">3</i><div><b>${T(`Pick yearly or monthly and pay by card.`)}</b> ${T(`Payment is on Stripe’s secure page. Your listing becomes premium once the payment is in, usually within a day, and we email you when it’s on.`)}</div></li>
    </ol>
  </section>
  <section class="section" id="not" data-jump-to="What it doesn’t do">
    <h2>${T(`What premium doesn’t do`)}</h2>
    <ul>
      <li>${T(`It doesn’t move you up. Listings are never ordered by who pays, and premium doesn’t change where yours appears.`)}</li>
      <li>${T(`It doesn’t replace your free listing. Claiming it, sending corrections and saying whether you have space all stay free, with or without premium.`)}</li>
      <li>${T(`It never costs families anything. Parents don’t pay for any part of this site.`)}</li>
      <li>${T(`Nothing you add goes up unread. A person looks at each photo, section and offer line before it shows on your listing.`)}</li>
      <li>${T(`It doesn’t lock you in. You can stop at any time: write to us and we’ll end it.`)}</li>
    </ul>
    <p><a href="${link('privacy/', D)}#managers">${T(`What we keep about a claim and a premium listing is on the privacy page.`)}</a></p>
  </section>
  <section class="section pm-close" id="signup">
    <h2>${T(`Sign up`)}</h2>
    ${plans(true)}
    <p class="hint" id="premium-terms">${T(`Premium renews each month or each year until you cancel. To cancel, email {email}: it stays on until the end of the time you’ve paid for, and that time isn’t refunded.`, { email: cfg.contactEmail || '' })}${cfg.termsLive === true ? ` <a href="${link('terms/', D)}#premium">${T(`The full terms for premium.`)}</a>` : ''}</p>
    <noscript><p class="ask">${T(`Signing up needs JavaScript turned on.`)}</p></noscript>
    <div class="g-page" id="premium-signup" data-clarity-mask="true" data-month="${P.month}" data-year="${P.year}"${PM_PAY ? ` data-pay-month="${esc(PM_PAY.month)}" data-pay-year="${esc(PM_PAY.year)}"` : STAGING ? ' data-nopay="staging"' : ''}></div>
  </section>
</div>`;
  return layout({ title: 'Premium listings for programs and camps', description: `Add photos, your own words, offers and fuller numbers to your ${cfg.siteName} listing.`, pathName: 'premium/', depth: D, current: null, hero, body, noindex: !PM_LISTED, scripts: groupsScript(D) });
}

// The owner's review page for claims and the changes directors propose, behind the same sign-in as the edit page.
// The emails the claims page sends, listed at /edit/emails/ with the site's others (emailCopy): each sentence goes into
// the page as a PHP string, with any edit applied. {first}, {name}, {site} and {contact} are filled in when it sends.
const CLAIM_EMAILS = {
  ok: 'Your claim is approved (sent from the claims page)',
  no: 'About your claim, when you decline it or take it away (sent from the claims page)',
  given: 'You now manage a listing (sent when you give one by hand on the claims page)',
  done: 'Your change is published (sent from the claims page)',
  notMade: 'About the change you sent (sent from the claims page)',
  premium: 'A premium listing (sent when you make one premium on the claims page)',
};
// The reasons a decline can give, in the order the claims page and the Needs-you page offer them ("other" is typed).
const CLAIM_REASONS = [
  ['addr', 'Their address isn’t at the program’s website', 'The email address you claimed with isn’t at the program’s own website, and we couldn’t confirm you work there another way.'],
  ['said-no', 'The program said no', 'We checked with the program, and they told us you don’t manage this listing.'],
  ['no-reach', 'We couldn’t reach the program', 'We couldn’t reach the program to confirm that you work with them.'],
  ['managed', 'The program already manages it', 'The program already manages this listing, and asked us not to add anyone else.'],
];
const claimWhyOptions = () => `<option value="">Why? It goes in the email</option>${CLAIM_REASONS.map(([k, label]) => `<option value="${k}">${esc(label)}</option>`).join('')}<option value="other">Other: type it</option>`;
function claimWords() {
  const pq = t => `'` + String(t).replace(/\\/g, '\\\\').replace(/'/g, `\\'`) + `'`;
  const w = (k, t) => pq(emailCopy(CLAIM_EMAILS[k], t));
  const hi = Object.keys(CLAIM_EMAILS).map(k => w(k, 'Hi {first},'))[0];   // the greeting, listed in each
  for (const k of Object.keys(CLAIM_EMAILS)) SENT_IDS.set(emailId(CLAIM_EMAILS[k]), CLAIM_EMAILS[k]);   // all six are the site's own (step A2)
  return {
    hi,
    id: Object.fromEntries(Object.keys(CLAIM_EMAILS).map(k => [k, emailId(CLAIM_EMAILS[k])])),
    ok: { subject: w('ok', 'Your claim on {name} is approved'), line: w('ok', 'Your claim on “{name}” at {site} is approved. The listing now shows as claimed, and you can send changes to it here:') },
    no: { subject: w('no', 'About your claim on {name}'),
      declined: w('no', 'Thanks so much for claiming “{name}” on {site}! Unfortunately, we weren’t able to confirm that you run it, so the claim has been declined for now.'),
      removed: w('no', 'Thanks so much for claiming “{name}” on {site}! Unfortunately, we weren’t able to confirm that you run it, so the claim has been removed for now.'),
      again: w('no', 'If we got this wrong, please reach out to {contact} or just reply to this email, tell us how you’re connected to the program, and we’ll take another look.') },
    reasons: Object.fromEntries(CLAIM_REASONS.map(([k, , t]) => [k, w('no', t)])),
    given: { subject: w('given', 'You now manage {name} on {site}'), line: w('given', 'We’ve given your account the listing “{name}” on {site}. It now shows as claimed. Sign in with this email address to send changes to it, say whether there’s space and see its numbers:') },
    done: { subject: w('done', 'Your change to {name} is published'), line: w('done', 'The change you sent for “{name}” is on the site now. Have a look, and send another if anything is off:') },
    notMade: { subject: w('notMade', 'About the change you sent for {name}'), line: w('notMade', 'Thanks so much for sending a change for “{name}”! Unfortunately, we weren’t able to make it this time.'),
      again: w('notMade', 'Please reach out to {contact} or just reply to this email if you’d like to talk it through. We’re happy to help.') },
    premium: { subject: w('premium', '{name} now has a premium listing'), line: w('premium', '“{name}” on {site} now has the premium tools: up to six photos and a logo, a section in your own words, an offer or event line, a button parents can use to send you a question, fuller numbers, and a flyer to print. You’ll find them under your listing here:') },
  };
}
// Three pages from one builder, sharing every handler (a form posts to the page it is on, and the Needs-you page's
// buttons post to /edit/claims/): "claims" (/edit/claims/: the claims waiting for a yes, every claimed listing ten at a
// time, giving a listing by hand, the declined), "premium" (/edit/premium/: every premium listing ten at a time, how it
// is paid for and its tile on the Sponsored page this season, with Take the tile off) and "updates" (/edit/updates/:
// what managers sent that waits for a look: proposed changes with Push it live, photos and logos, words, offer lines,
// pins and social links, and what of theirs is on the site). Each is its own item in the Admin menu.
// A listing is one row of a list that lays out as columns on a wide screen and as a card on a phone, so nothing in it
// ever scrolls sideways (cl-list in site.css).
const CLAIMS_PER_PAGE = 10;
function editClaimsPhp(part = 'claims') {
  const W = claimWords();
  const UPD = part === 'updates', PREM = part === 'premium';
  const PREM_ON = GROUPS.premium !== 'off';
  const hero = UPD ? `    <h1>Updates to approve</h1>
    <p class="lede">What program managers sent for their listings: changes to the listing, photos and logos, and the words, offer lines and pins on premium listings.</p>` : PREM ? `    <h1>Premium listings</h1>
    <p class="lede">Every listing with premium on: who runs it, how it’s paid for, and its tile on the Sponsored page this season.</p>` : `    <h1>Claims</h1>
    <p class="lede">The claims waiting for your yes, and every claimed listing with its premium. Premium listings and what managers send have their own pages in the Admin menu.</p>`;
  const e = v => `<?php echo htmlspecialchars(${v}, ENT_QUOTES, 'UTF-8'); ?>`;
  const nm = v => `<?php echo $nameLink(${v}); ?>`;   // a listing's name, linking to its page on Listings (step A3)
  const act = (does, label, cls = 'btn') => `<button class="${cls}" type="submit" name="do" value="${does}">${label}</button>`;
  const form = (idVar, buttons) => `<form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="${e('$csrf')}"><input type="hidden" name="id" value="<?php echo (int) ${idVar}; ?>"><input type="hidden" name="page" value="<?php echo (int) $pageN; ?>">${buttons}</form>`;
  // Declining or taking a claim away says why: a reason from the list, or the owner's own words.
  const declineForm = (idVar, does, label) => `<form method="post" action="./" class="actions decline-why"><input type="hidden" name="csrf" value="${e('$csrf')}"><input type="hidden" name="id" value="<?php echo (int) ${idVar}; ?>"><input type="hidden" name="page" value="<?php echo (int) $pageN; ?>"><select name="why" required aria-label="Why">${claimWhyOptions()}</select><input type="text" name="why_text" maxlength="300" placeholder="Your own words, if Other" aria-label="Your own words">${act(does, label)}</form>`;
  const body = `<div class="prose stats${UPD ? '' : ' claims-page'}">
<?php if ($said !== '') { ?><p class="flag">${e('$said')}</p><?php } ?>
<?php if (!$have) { ?>
  <div class="panel"><p>${UPD ? 'Nothing yet: managers send updates once they have claimed a listing.' : 'Nobody has claimed a listing yet.'}</p></div>
<?php } else { ?>
<?php if (!$decide) { ?>
  <p class="hint" id="claims-read-only">Your account sees ${UPD ? 'what managers sent and what is waiting' : 'which listings are claimed and what is waiting'}, with no buttons. Who sent each one, and deciding it, are for someone who can decide.</p>
<?php } ?>
${UPD ? `
  <h2 id="updates">Changes program managers have proposed (<?php echo count($edits); ?> waiting)</h2>
  <?php if (!$edits) { ?><p class="hint">None waiting.</p><?php } elseif ($decide) { ?><p class="hint"><?php echo $RB_ON ? 'The queue run reads each update into the listing’s fields, and the manager is emailed to check it. One they confirm from a claim at the program’s own domain goes on the listing at the next hourly merge with nothing from you. What waits for you says why: Apply it, change it first, or decline it.' : 'The queue run reads each update into the listing’s fields. Reading it back to the manager is switched off (Switches), so each reading waits for you: Apply it, change it first, or decline it.'; ?></p><?php } ?>
  <?php foreach ($edits as $x) { $eid = (int) $x['id']; echo cp_update_html($x, array('decide' => $decide, 'push' => $push, 'csrf' => $csrf, 'page' => $pageN, 'name' => $name($x['listing']), 'href' => $listingHref($x['listing']), 'day' => $day($x['created']), 'reading' => isset($readings[$eid]) ? $readings[$eid] : null, 'form' => isset($forms[$eid]) ? $forms[$eid] : ($push && !$ready ? 'nokey' : null), 'stuck' => isset($qitems['e' . $eid]) && $qitems['e' . $eid]['state'] === 'held', 'state' => rb_state_line($x, isset($readings[$eid]) ? $readings[$eid] : null, isset($qitems['e' . $eid]) ? $qitems['e' . $eid] : null, 'team', $RB))); } ?>
  <?php if ($handled) { ?><h2>Handled in the last 90 days (<?php echo count($handled); ?>)</h2>
  <?php foreach ($handled as $x) { $eid = (int) $x['id']; $rd = isset($readings[$eid]) ? $readings[$eid] : null; echo cp_handled_html($x, $name($x['listing']), $day($x['decided']), $decide, $rd ? rb_state_line($x, $rd, isset($qitems['e' . $eid]) ? $qitems['e' . $eid] : null, 'team', $RB) : '', $rd, $listingHref($x['listing'])); } ?><?php } ?>

${EVENTS ? `  <h2 id="events">Events waiting<?php echo $decide ? ' for you' : ''; ?> (<?php echo count($eventsNew); ?>)</h2>
  <?php if (!$eventsNew) { ?><p class="hint">None waiting. An event a manager posts is checked by the site, then read by the queue run. With the autopilot on, one that passes publishes by itself, and what either of them holds waits here and on Needs you.</p><?php } ?>
  <?php foreach ($eventsNew as $x) echo ev_waiting_html($x, array('name' => $name($x['listing']), 'href' => $listingHref($x['listing']), 'why' => ev_why($x, CONTENT_RULES, $AP_MODE), 'decide' => $decide, 'publish' => $push, 'ready' => $ready, 'csrf' => $csrf, 'action' => './', 'day' => $day($x['changed']), 'built' => isset($eventsBuilt[$x['id']]) ? $eventsBuilt[$x['id']] : null)); ?>

` : ''}  <h2>Photos waiting<?php echo $decide ? ' for you' : ''; ?> (<?php echo count($photosNew); ?>)</h2>
  <?php if (!$photosNew) { ?><p class="hint">None waiting. A photo shows on a listing only once it’s published: here, or by the autopilot when it’s on and a run has passed it.</p><?php } ?>
  <?php foreach ($photosNew as $x) { ?><div class="panel">
    <h3>${nm('$x["listing"]')}<?php if (isset($x["kind"]) && $x["kind"] === 'logo') { ?> <span class="hint">Logo</span><?php } ?></h3>
    <?php if ($decide) { ?><p class="hint">From ${e('$x["first"] . " " . $x["last"]')} &lt;${e('$x["email"]')}&gt;, ${e('$day($x["created"])')}. They ticked that they have the right to use it and permission from the families of any children shown.</p>
    <p><img class="review-photo" src="./?photo=<?php echo (int) $x["id"]; ?>" alt=""></p>
    <p>Described as: <b>${e('$x["alt"]')}</b></p>
    ${form('$x["id"]', act('photo_ok', 'Publish the photo', 'btn primary') + act('photo_no', 'Decline'))}<?php } else { ?><p class="hint"><?php echo isset($x["kind"]) && $x["kind"] === 'logo' ? 'A logo' : 'A photo'; ?>, sent ${e('$day($x["created"])')}. Waiting for a decision.</p><?php } ?>
  </div><?php } ?>
  <?php if ($photosLive) { ?><h2>Photos on the site (<?php echo count($photosLive); ?>)</h2>
  <?php if ($decide) { ?><div class="review-grid"><?php foreach ($photosLive as $x) { ?><div class="panel"><p><img class="review-photo" src="./?photo=<?php echo (int) $x["id"]; ?>" alt=""></p><p><b>${nm('$x["listing"]')}</b><br><span class="hint">${e('$x["alt"]')}</span></p>${form('$x["id"]', act('photo_no', 'Take it down'))}</div><?php } ?></div><?php } else { ?><ul><?php foreach ($photosLive as $x) { ?><li>${nm('$x["listing"]')}: <?php echo isset($x["kind"]) && $x["kind"] === 'logo' ? 'a logo' : 'a photo'; ?></li><?php } ?></ul><?php } ?><?php } ?>

${GROUPS.premium !== 'off' ? `  <h2>Words, offer lines, pins and social links waiting<?php echo $decide ? ' for you' : ''; ?> (<?php echo count($extrasNew); ?>)</h2>
  <?php if (!$extrasNew) { ?><p class="hint">None waiting. What a manager writes for a premium listing, its Kids’ Playground pin, its social links and its Instagram posts show only once they’re published: here, or by the autopilot when it’s on (a run passes the words, offers and pins; links and posts go on at once).</p><?php } ?>
  <?php foreach ($extrasNew as $x) { ?><div class="panel">
    <h3>${nm('$x["listing"]')} <span class="hint"><?php echo $kindName($x["kind"], true); ?></span></h3>
    <?php if ($decide) { ?><p class="hint">From ${e('$x["first"] . " " . $x["last"]')} &lt;${e('$x["email"]')}&gt;, ${e('$day($x["created"])')}<?php if ($x["kind"] === 'offer') { ?>. To show until ${e('$x["until"]')}<?php } ?></p>
    <pre class="edit-ask">${e('$pinText($x)')}</pre>
    <?php if ($x["kind"] === 'social' || $x["kind"] === 'posts') { ?><p class="hint">Open each to check it’s the program’s own<?php echo $x["kind"] === 'posts' ? ', public, and fine to show on the site' : ''; ?>: <?php foreach ($extraLinks($x) as $u) { ?><a href="${e('$u')}" rel="noopener noreferrer" target="_blank">${e('$u')}</a> <?php } ?></p><?php } ?>
    ${form('$x["id"]', act('extra_ok', 'Publish it', 'btn primary') + act('extra_no', 'Decline'))}<?php } else { ?><p class="hint">Sent ${e('$day($x["created"])')}. Waiting for a decision.</p><?php } ?>
  </div><?php } ?>
  <?php if ($extrasLive) { ?><h2>Words, offer lines, pins and social links on the site (<?php echo count($extrasLive); ?>)</h2>
  <?php foreach ($extrasLive as $x) { ?><div class="panel">
    <h3>${nm('$x["listing"]')} <span class="hint"><?php echo $x["kind"] === 'offer' ? 'Offer or event line, until ' . htmlspecialchars($x["until"], ENT_QUOTES, 'UTF-8') : $kindName($x["kind"], false); ?></span></h3>
    <?php if ($decide) { ?><pre class="edit-ask">${e('$pinText($x)')}</pre>
    ${form('$x["id"]', act('extra_no', 'Take it down'))}<?php } ?>
  </div><?php } ?><?php } ?>

` : ''}
` : PREM ? `
  <h2 id="premium">Premium listings (<?php echo count($prem); ?>)</h2>
  <?php if (!$prem) { ?><p class="hint">No listing has premium on yet. A listing turns premium when its manager pays through Stripe, or when you press Make it premium on Claims.</p><?php } else { ?>
  <p class="hint">${GROUPS.premium === 'preview' ? 'Premium is being tried out: its manager gets the premium tools, and what they add shows on the listing only to them (after you approve it). Nobody else sees it until premium is switched on for the site.' : 'Premium is on: a premium listing’s photos, own words, offer line, social links, Instagram posts and question button show to everyone, after you approve what the manager sends on Updates to approve.'}</p>
  <p class="hint"><?php echo $spKind === 'c' ? 'The Sponsored page shows camps now, January 1 to April 30.' : 'The Sponsored page shows after-school programs now, May 1 to December 31.'; ?> A listing paid through Stripe or made premium by hand has a tile there in its season, with how often it was seen and opened; a free program’s no-charge premium doesn’t. Taking a tile off keeps the listing premium and emails nobody, and Put it back undoes it.${SPONSORED ? '' : ' The Sponsored page is switched off right now, so no tile shows anywhere until it’s on again.'}</p>
  <p class="cl-sum" id="tiles"><b><?php echo count(array_filter($tiles, function ($x) { return !$x['off']; })); ?></b> on the Sponsored page now<?php $tOff = count(array_filter($tiles, function ($x) { return $x['off']; })); if ($tOff) { ?>, <b><?php echo $tOff; ?></b> taken off this season<?php } ?>.</p>
  <?php echo cl_pager($pageN, $pages, count($prem), $PER, 'premium', 'Premium listings', ', newest premium first.'); ?>
  <ol class="cl-list cl-premium<?php echo $decide ? ' cl-decide' : ''; ?>" aria-labelledby="premium">
    <li class="cl-head" aria-hidden="true"><span>Listing</span><?php if ($decide) { ?><span>Who runs it</span><?php } ?><span>Premium</span><span>Sponsored tile</span></li>
    <?php foreach ($premShown as $x) { $c = $x['claim']; $t = $x['tile']; ?><li class="cl-row">
      <div class="cl-cell cl-name"><span class="cl-k">Listing</span><b>${nm('$x["listing"]')}</b></div>
      <?php if ($decide) { ?><div class="cl-cell cl-who"><span class="cl-k">Who runs it</span><?php if ($c) { ?>${e('$c["first"] . " " . $c["last"]')}<span class="hint cl-mail">${e('$c["email"]')}</span><?php } else { ?><span class="hint">Nobody holds the claim now.</span><?php } ?></div><?php } ?>
      <div class="cl-cell cl-prem"><span class="cl-k">Premium</span><?php if ($x['always']) { ?><b>Always</b><span class="hint">a test listing</span><?php } else { ?><b>Since ${e('$day($x["since"])')}</b><?php if (isset($paid[$x["listing"]])) { ?><span class="hint">${e('$paid[$x["listing"]]')}</span><?php } ?><?php if ($decide) { ?><?php if ($c) { ?>${form('$c["id"]', act('premium_off', 'Turn premium off'))}<?php } else { ?><form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="${e('$csrf')}"><input type="hidden" name="listing" value="${e('$x["listing"]')}"><input type="hidden" name="page" value="<?php echo (int) $pageN; ?>">${act('premium_off', 'Turn premium off')}</form><?php } ?><?php } ?><?php } ?></div>
      <div class="cl-cell cl-tile"><span class="cl-k">Sponsored tile</span><?php if ($t) { ?><b><?php echo $t['off'] ? 'Taken off this season' : 'On the page'; ?></b><span class="hint">Seen ${e('(int) $t["views"]')}, opened ${e('(int) $t["clicks"]')} this season</span><?php if ($decide) { ?><form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="${e('$csrf')}"><input type="hidden" name="tile" value="${e('$x["listing"]')}"><input type="hidden" name="page" value="<?php echo (int) $pageN; ?>"><?php if ($t['off']) { ?>${act('tile_on', 'Put it back')}<?php } else { ?>${act('tile_off', 'Take the tile off')}<?php } ?></form><?php } ?><?php } else { ?><span class="hint">${e('$x["why"]')}</span><?php } ?></div>
    </li><?php } ?>
  </ol>
  <?php echo cl_pager($pageN, $pages, count($prem), $PER, 'premium', 'Premium listings', ', newest premium first.'); ?>
  <?php } ?>
` : `
  <h2>Waiting for <?php echo $decide ? 'your' : 'a'; ?> yes (<?php echo count($pending); ?>)</h2>
  <?php if (!$pending) { ?><p class="hint">Nothing waiting. A claim only lands here when the listing’s website is one many people share (the city, the school district, a university, a booking site).</p><?php } ?>
  <?php foreach ($pending as $c) { ?><div class="panel">
    <h3>${nm('$c["listing"]')}</h3>
    <?php if ($decide) { ?><p>${e('$c["first"] . " " . $c["last"]')} &lt;${e('$c["email"]')}&gt; asked on ${e('$day($c["created"])')}. Their address is at <b>${e('$c["domain"]')}</b>, the same as the listing’s website, but that address is shared.</p>
    ${form('$c["id"]', act('claim_ok', 'Approve the claim', 'btn primary'))}
    ${declineForm('$c["id"]', 'claim_no', 'Decline')}<?php } else { ?><p class="hint">A claim, sent ${e('$day($c["created"])')}. Waiting for a yes.</p><?php } ?>
  </div><?php } ?>

  <h2 id="claimed">Claimed listings (<?php echo count($claims); ?>)</h2>${testListings.length ? `
  <p class="hint" id="test-listings">Your test listings, hidden from the rest of the site: ${testListings.map(p => `<a href="../../programs/${esc(p.id)}/">${esc(p.name)}</a> (claimed with an address at ${esc(p.claimDomain)}${p.premium === true ? ', always premium' : ''})`).join(' and ')}.</p>` : ''}
  <?php if (!$claims) { ?><p class="hint">None yet.</p><?php } else { ?>${GROUPS.premium === 'preview' ? `
  <p class="hint">Premium is being tried out: when you make a listing premium, its manager gets the premium tools, and what they add shows on the listing only to them (after you approve it). Nobody else sees it until premium is switched on for the site.</p>` : ''}
  <?php echo cl_pager($pageN, $pages, count($claims), $PER, 'claimed', 'Claimed listings', ', newest claim first.'); ?>
  <ol class="cl-list cl-claims<?php echo $decide ? ' cl-decide' : ''; ?>${PREM_ON ? '' : ' cl-no-prem'}" aria-labelledby="claimed">
    <li class="cl-head" aria-hidden="true"><span>Listing</span><?php if ($decide) { ?><span>Who</span><?php } ?><span>Claimed</span>${PREM_ON ? '<span>Premium</span>' : ''}<?php if ($decide) { ?><span></span><?php } ?></li>
    <?php foreach ($claimsShown as $c) { $byHand = isset($c["domain"]) && $c["domain"] === 'by hand'; ?><li class="cl-row">
      <div class="cl-cell cl-name"><span class="cl-k">Listing</span><b>${nm('$c["listing"]')}</b></div>
      <?php if ($decide) { ?><div class="cl-cell cl-who"><span class="cl-k">Who</span>${e('$c["first"] . " " . $c["last"]')}<span class="hint cl-mail">${e('$c["email"]')}</span></div><?php } ?>
      <div class="cl-cell cl-since"><span class="cl-k">Claimed</span>${e('$day($c["created"])')}<?php if ($byHand) { ?><span class="hint">given by hand</span><?php } ?></div>${PREM_ON ? `
      <div class="cl-cell cl-prem"><span class="cl-k">Premium</span><?php if (in_array($c["listing"], $ALWAYS, true)) { ?><b>Premium</b><span class="hint">always: a test listing</span><?php } elseif (isset($premium[$c["listing"]])) { ?><b>Premium</b><span class="hint">since ${e('$day($premium[$c["listing"]])')}<?php if (isset($paid[$c["listing"]])) { ?> · ${e('$paid[$c["listing"]]')}<?php } ?></span><?php if ($decide) { ?>${EVENTS ? `<?php if (isset($via[$c["listing"]]) && $via[$c["listing"]] === 'free') { ?><span class="hint">Events: one at a time</span><?php } else { ?><span class="hint">Events: <?php echo !empty($premEvents[$c["listing"]]) ? 'up to ${EVENT_RULES.max}' : 'one at a time'; ?></span><?php if (!empty($premEvents[$c["listing"]])) { ?>${form('$c["id"]', act('events_off', 'Events: back to one'))}<?php } else { ?>${form('$c["id"]', act('events_on', `Events: up to ${EVENT_RULES.max}`))}<?php } ?><?php } ?>` : ''}${form('$c["id"]', act('premium_off', 'Turn off'))}<?php } ?><?php } else { ?><?php if (isset($asks[(int) $c["id"]])) { ?><b>Signed up: <?php echo $asks[(int) $c["id"]]["plan"] === 'year' ? 'yearly' : 'monthly'; ?></b><span class="hint">${e('$day($asks[(int) $c["id"]]["created"])')}</span><?php } elseif (!$decide) { ?>Not premium<?php } ?><?php if ($decide) { ?>${form('$c["id"]', act('premium_on', 'Make it premium'))}<?php } ?><?php } ?></div>` : ''}
      <?php if ($decide) { ?><details class="cl-away"><summary>Take the claim away</summary>${declineForm('$c["id"]', 'claim_remove', 'Take the claim away')}</details><?php } ?>
    </li><?php } ?>
  </ol>
  <?php echo cl_pager($pageN, $pages, count($claims), $PER, 'claimed', 'Claimed listings', ', newest claim first.'); ?>
  <?php } ?>
  <?php if ($decide) { ?><h2 id="grant">Give a listing to an account by hand</h2>
  <p class="hint">For someone you know runs a program whose email address isn’t at the program’s website (a Gmail address, say). They need a free account on the site first, with their name on it. The listing then shows as claimed, and they’re emailed.</p>
  <form method="post" action="./" class="g-form grant-form"><input type="hidden" name="csrf" value="${e('$csrf')}">
    <label for="grant-email">Their account’s email address</label><input id="grant-email" type="email" name="email" required autocomplete="off" maxlength="150">
    <label for="grant-listing">The listing</label><select id="grant-listing" name="listing" required><option value="">Choose a listing</option><?php foreach ($NAMES_AZ as $k => $n) { ?><option value="${e('$k')}">${e('$n')}</option><?php } ?></select>
    <div class="actions">${act('claim_grant', 'Give them the listing', 'btn primary')}</div>
  </form><?php } ?>
  <?php if ($declined) { ?><h2>Declined or taken away (<?php echo count($declined); ?>)</h2>
  <ul><?php foreach ($declined as $c) { ?><li>${nm('$c["listing"]')}<?php if ($decide) { ?>: ${e('$c["first"] . " " . $c["last"]')} &lt;${e('$c["email"]')}&gt; ${form('$c["id"]', act('claim_ok', 'Let it stand after all'))}<?php } ?></li><?php } ?></ul><?php } ?>
`}<?php } ?>
  <p><a class="btn" href="../">Back to editing</a> <a class="btn" href="../?out=1">Sign out</a></p>
</div>`;
  const page = adminLayout({ title: UPD ? 'Updates to approve' : PREM ? 'Premium listings' : 'Claims', description: UPD ? 'What program managers sent for their listings, waiting for a look.' : PREM ? 'Every premium listing, how it is paid for, and its Sponsored tile.' : 'Claims on listings, and every claimed listing.', pathName: UPD ? 'edit/updates/' : PREM ? 'edit/premium/' : 'edit/claims/', hero, body });
  const names = JSON.stringify(Object.fromEntries(Object.entries(claimListings()).map(([k, v]) => [k, v.n]))).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  return `<?php
// ${UPD ? 'Updates to approve: what program managers sent for their listings' : PREM ? 'Premium listings: every listing with premium on, and its Sponsored tile' : 'The owner’s review page for listing claims'}. Generated by build.mjs (editClaimsPhp); edit it there.
// /edit/claims/, /edit/premium/ and /edit/updates/ are the same code, each showing its own part.
${mailerPhp()}
${editAuthPhp()}
// Opens with Listings, to read: which listings are claimed, since when, premium or not, and what waits, with no buttons
// and nobody named. Deciding, and who sent each thing, need Decide (step A1).
edit_open(array('listings'));
$decide = edit_can('decide');
// Pushing a manager's update live is a commit to main: Publish (until step A5, only an owner has it).
$push = edit_can('publish');
$REPO = ${JSON.stringify(/^[\w.-]+\/[\w.-]+$/.test(cfg.repo || '') ? cfg.repo : '')};
${fs.readFileSync(path.join(ROOT, 'src/server/gh.php'), 'utf8')}
${readbackPhp()}
${UPD && EVENTS ? contentPhp() + '\n' + eventsPhp() : ''}
${fs.readFileSync(path.join(ROOT, 'src/server/claims-push.php'), 'utf8')}
$ready = gh_ready();
// Step M1: reading a manager's update back to them (the switch), how long a reading waits for their yes, when the queue
// run reads the queue, the sign-up services a sign-up link may be on, and whether the private queue is there to send
// "Your update is live" once a change applied here has published.
$RB_ON = ${READ_BACK.readBack ? 'true' : 'false'};
$RB = array('days' => ${READ_BACK.readBackDays}, 'runs' => ${JSON.stringify(READ_BACK.queueRunTimes).replace(/"/g, "'").replace(/^\[/, 'array(').replace(/\]$/, ')')}, 'now' => time(), 'wait' => 1200);
$RB_HOSTS = json_decode('${JSON.stringify(READ_BACK.signupHosts)}', true);
$RB_DOMAINS = json_decode('${JSON.stringify(Object.fromEntries(Object.entries(claimListings()).map(([k, v]) => [k, v.d || '']))).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}', true);
$OPS_ON = ${OPS_REPO ? 'true' : 'false'};
$SITE = ${JSON.stringify(cfg.siteName)};
$SITE_URL = ${JSON.stringify(cfg.siteUrl)};
$FROM = ${JSON.stringify(cfg.contactEmail)};
$NAMES = json_decode('${names}', true);
$name = function ($key) use ($NAMES) { return isset($NAMES[$key]) ? $NAMES[$key] : $key . ' (no longer on the site)'; };
// Its page on Listings (step A3), or '' for one no longer on the site; and its name, linking there.
$listingHref = function ($key) use ($NAMES) { return isset($NAMES[$key]) ? '../listings/?l=' . rawurlencode($key) : ''; };
$nameLink = function ($key) use ($name, $listingHref) { $n = htmlspecialchars($name($key), ENT_QUOTES, 'UTF-8'); $u = $listingHref($key); return $u === '' ? $n : '<a href="' . $u . '">' . $n . '</a>'; };
$NAMES_AZ = $NAMES; asort($NAMES_AZ, SORT_NATURAL | SORT_FLAG_CASE);
$day = function ($t) { $d = new DateTime('@' . (int) $t); $d->setTimezone(new DateTimeZone('America/New_York')); return $d->format('M j, Y'); };
$kindName = function ($k, $waiting) { return $k === 'sponsor' ? 'Sponsored tile line' : ($k === 'offer' ? 'Offer or event line' : ($k === 'pin' ? ($waiting ? 'Kids’ Playground pin (kids see it only after going there)' : 'Kids’ Playground pin') : ($k === 'social' ? 'Social links' : ($k === 'posts' ? 'Instagram posts (parents tap to load them)' : 'In their own words')))); };
$extraLinks = function ($x) { $v = json_decode($x['body'], true); return is_array($v) ? array_values(array_filter($v, function ($u) { return is_string($u) && preg_match('~^https://~', $u); })) : array(); };
$pinText = function ($x) { if ($x['kind'] === 'social') { $v = json_decode($x['body'], true); $n = array('ig' => 'Instagram', 'fb' => 'Facebook', 'tt' => 'TikTok', 'yt' => 'YouTube'); $out = array(); foreach (is_array($v) ? $v : array() as $k => $u) $out[] = (isset($n[$k]) ? $n[$k] : $k) . ': ' . $u; return implode("\n", $out); }
  if ($x['kind'] === 'posts') { $v = json_decode($x['body'], true); return is_array($v) ? implode("\n", $v) : $x['body']; }
  if ($x['kind'] !== 'pin') return $x['body']; $p = json_decode($x['body'], true); if (!is_array($p)) return $x['body']; $cols = array('red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'violet', 'pink', 'gray'); return 'Name: ' . $p['n'] . "\nColor: " . (isset($cols[(int) $p['c']]) ? $cols[(int) $p['c']] : '?') . "\nPicture: " . $p['i']; };
$csrf = hash_hmac('sha256', 'claims-form', edit_key());
$me = ($acct = edit_account()) ? (string) $acct['email'] : (string) edit_admin();   // who applied or declined an update (step M1)
$said = isset($_GET['said']) && is_string($_GET['said']) ? substr($_GET['said'], 0, 600) : '';
// The claimed listings (Claims) and the premium ones (Premium listings), a page at a time: ${CLAIMS_PER_PAGE} to a page, newest
// first. A button pressed on a page comes back to it.
$PER = ${CLAIMS_PER_PAGE};
$PART = '${part}';
$pageN = isset($_REQUEST['page']) && is_string($_REQUEST['page']) && ctype_digit($_REQUEST['page']) ? max(1, (int) $_REQUEST['page']) : 1;
$pages = 1; $claimsShown = array(); $prem = array(); $premShown = array(); $via = array();
// The pager above and below a list: Newer, the page numbers (the first, the last and two either side of this one), Older.
function cl_pager($at, $pages, $count, $per, $anchor, $label, $tail) {
  if ($pages < 2) return '';
  $h = '<nav class="pager" aria-label="' . $label . ', by page"><p class="hint">Listings ' . (($at - 1) * $per + 1) . ' to ' . min($at * $per, $count) . ' of ' . $count . $tail . '</p><p class="pager-links">';
  if ($at > 1) $h .= '<a class="btn" href="./?page=' . ($at - 1) . '#' . $anchor . '" rel="prev">Newer</a> ';
  $last = 0;
  for ($pp = 1; $pp <= $pages; $pp++) {
    if ($pp !== 1 && $pp !== $pages && abs($pp - $at) > 2) continue;
    if ($last && $pp > $last + 1) $h .= '<span class="pager-gap" aria-hidden="true">…</span> ';
    $h .= $pp === $at ? '<span class="pager-at" aria-current="page">' . $pp . '</span> ' : '<a href="./?page=' . $pp . '#' . $anchor . '">' . $pp . '</a> ';
    $last = $pp;
  }
  if ($at < $pages) $h .= '<a class="btn" href="./?page=' . ($at + 1) . '#' . $anchor . '" rel="next">Older</a>';
  return $h . '</p></nav>';
}
$file = dirname($_SERVER['DOCUMENT_ROOT']) . '/phillyafterschool-data/groups.sqlite';
$have = is_file($file);
$handled = array(); $forms = array(); $readings = array(); $qitems = array(); $eventsNew = array(); $AP_MODE = ''; $premEvents = array();
$pending = array(); $claims = array(); $declined = array(); $edits = array(); $photosNew = array(); $photosLive = array(); $extrasNew = array(); $extrasLive = array(); $premium = array(); $asks = array(); $paid = array(); $tiles = array();
$PREMIUM = ${JSON.stringify(GROUPS.premium)};
$ALWAYS = array(${testListings.filter(p => p.premium === true).map(p => JSON.stringify('p:' + p.id)).join(', ')});   // test listings that are premium without a payment
$HIDDEN = array(${testListings.map(p => JSON.stringify('p:' + p.id)).join(', ')});   // test listings, never on the Sponsored page
// The Sponsored page's season now (step P7): camps ("c") from January 1 to the end of April 30 in Philadelphia, after-school
// programs ("p") the rest of the year; its key ("c2027") is what the counts are kept under.
$spNow = new DateTime('now', new DateTimeZone('America/New_York')); $spKind = $spNow->format('m-d') <= '04-30' ? 'c' : 'p';
if (PHP_SAPI === 'cli-server' && (string) getenv('PAS_TEST_PUSH') !== '') { $spTest = trim((string) @file_get_contents(dirname((string) $_SERVER['DOCUMENT_ROOT']) . '/pas-test-season')); if ($spTest === 'c' || $spTest === 'p') $spKind = $spTest; }   // the local test server only
$spSeason = $spKind . $spNow->format('Y');
$photoFile = function ($id) { return dirname($_SERVER['DOCUMENT_ROOT']) . '/phillyafterschool-data/photos/' . (int) $id . '.jpg'; };
if ($have) {
  try {
    $db = new PDO('sqlite:' . $file);
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $db->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $db->exec('PRAGMA busy_timeout=3000');
    $db->exec('PRAGMA foreign_keys=ON');
    $db->query('SELECT 1 FROM claims LIMIT 1');
  } catch (Exception $e) { $have = false; }   // no database yet, or one from before claims existed
}
// A photo, shown to the owner only: this page is behind the sign-in, and a waiting photo has no public address. It is
// for someone who decides on photos (Decide); with Listings alone the page names a photo and doesn't show it.
if ($have && isset($_GET['photo'])) {
  if (!$decide) { http_response_code(403); exit; }
  $f = $photoFile($_GET['photo']);
  if (!ctype_digit((string) $_GET['photo']) || !is_file($f)) { http_response_code(404); exit; }
  header('Content-Type: image/jpeg'); header('X-Content-Type-Options: nosniff'); header('Content-Length: ' . filesize($f));
  readfile($f); exit;
}
// Tells a director what was decided. Plain text, from the site's own address. $id is which of the claims page's emails
// it is (step A2), counted for the day like the API's.
function tell($to, $subject, $text, $id) {
  global $SITE, $FROM;
  $pm = pas_postmark($SITE, $FROM, $to, $subject, $text . "\\n\\n" . $SITE, '', $FROM);
  if ($pm >= 0) { sent_count($id, $pm === 1); return; }
  $ok = @mail($to, '=?UTF-8?B?' . base64_encode($subject) . '?=', $text . "\\n\\n" . $SITE, implode("\\r\\n", array('From: ' . $SITE . ' <' . $FROM . '>', 'Reply-To: ' . $FROM, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8')));
  sent_count($id, $ok);
}
${sentCountPhp()}
// The emails' words, as edited at /edit/emails/: {words} filled in, and an emptied sentence left out.
$fill = function ($s, $v) { $m = array(); foreach ($v as $k => $x) $m['{' . $k . '}'] = (string) $x; return strtr($s, $m); };
$paras = function ($p) { return implode("\\n\\n", array_values(array_filter($p, function ($x) { return trim($x) !== ''; }))); };
$REASONS = array(${Object.entries(W.reasons).map(([k, v]) => `'${k}' => ${v}`).join(', ')});
if ($have && $_SERVER['REQUEST_METHOD'] === 'POST') {
  $ok = isset($_POST['csrf']) && is_string($_POST['csrf']) && hash_equals($csrf, $_POST['csrf']);
  $do = isset($_POST['do']) && is_string($_POST['do']) ? $_POST['do'] : '';
  $id = isset($_POST['id']) ? (int) $_POST['id'] : 0;
  $msg = 'That didn’t go through. Try again.';
  // Every button here decides something: Decide, checked here whatever the page showed.
  if ($ok && !$decide) { $ok = false; $msg = 'Your account can see this page but not decide on it. Someone who can decide does that.'; }
  // Give a listing to an account by hand: for someone the owner knows runs it, whose address isn't at its website.
  if ($ok && $do === 'claim_grant') {
    $email = strtolower(trim(isset($_POST['email']) && is_string($_POST['email']) ? substr($_POST['email'], 0, 150) : ''));
    $key = isset($_POST['listing']) && is_string($_POST['listing']) ? $_POST['listing'] : '';
    $st = $db->prepare('SELECT id, email, first, last FROM users WHERE email = ?'); $st->execute(array($email)); $u = $st->fetch();
    if (!isset($NAMES[$key])) $msg = 'Pick a listing from the list.';
    elseif (!$u) $msg = 'No account uses that address. Ask them to create a free account on the site first, then do this again.';
    elseif ($u['first'] === '' || $u['last'] === '') $msg = 'That account has no name on it yet. Ask them to finish signing up, then do this again.';
    else {
      $st = $db->prepare('SELECT id, status FROM claims WHERE user_id = ? AND listing = ?'); $st->execute(array($u['id'], $key)); $c = $st->fetch();
      if ($c && $c['status'] === 'ok') $msg = 'They already hold that listing.';
      else {
        if ($c) $db->prepare("UPDATE claims SET status = 'ok', domain = 'by hand', decided = ? WHERE id = ?")->execute(array(time(), $c['id']));
        else $db->prepare("INSERT INTO claims (user_id, listing, status, domain, created, decided) VALUES (?, ?, 'ok', 'by hand', ?, ?)")->execute(array($u['id'], $key, time(), time()));
        try { $db->prepare('UPDATE users SET told = 2 WHERE id = ?')->execute(array($u['id'])); } catch (Exception $e) { /* a database from before that column */ }
        $n = $name($key);
        $vv = array('name' => $n, 'site' => $SITE, 'first' => $u['first']);
        tell($u['email'], $fill(${W.given.subject}, $vv), $paras(array($fill(${W.hi}, $vv), $fill(${W.given.line}, $vv) . "\\n" . $SITE_URL . '/managers/')), '${W.id.given}');
        $msg = 'Done. ' . $u['first'] . ' ' . $u['last'] . ' now holds ' . $n . ', and they’ve been told.';
      }
    }
  }
  // A decline says why, in the words below (editable at /edit/emails/) or the owner's own.
  $whyKey = isset($_POST['why']) && is_string($_POST['why']) ? $_POST['why'] : '';
  $whyOwn = trim(preg_replace('/[\\x00-\\x1F\\x7F]+/u', ' ', isset($_POST['why_text']) && is_string($_POST['why_text']) ? mb_substr($_POST['why_text'], 0, 300) : '') ?? '');
  $why = $whyKey === 'other' ? $whyOwn : (isset($REASONS[$whyKey]) ? $REASONS[$whyKey] : '');
  if ($ok && in_array($do, array('claim_no', 'claim_remove'), true) && $why === '') { $ok = false; $msg = $whyKey === 'other' ? 'Type the reason in your own words, then decline again.' : 'Pick a reason first: it goes in the email to them.'; }
  if ($ok && in_array($do, array('claim_ok', 'claim_no', 'claim_remove'), true)) {
    $st = $db->prepare('SELECT c.id, c.listing, c.status, u.email, u.first FROM claims c JOIN users u ON u.id = c.user_id WHERE c.id = ?'); $st->execute(array($id)); $c = $st->fetch();
    if ($c) {
      $to = $do === 'claim_ok' ? 'ok' : 'declined';
      $db->prepare('UPDATE claims SET status = ?, decided = ? WHERE id = ?')->execute(array($to, time(), $id));
      $n = $name($c['listing']);
      $vv = array('name' => $n, 'site' => $SITE, 'first' => $c['first'], 'contact' => $FROM);
      if ($to === 'ok') tell($c['email'], $fill(${W.ok.subject}, $vv), $paras(array($fill(${W.hi}, $vv), $fill(${W.ok.line}, $vv) . "\\n" . $SITE_URL . '/managers/')), '${W.id.ok}');
      else tell($c['email'], $fill(${W.no.subject}, $vv), $paras(array($fill(${W.hi}, $vv), trim($fill($do === 'claim_remove' ? ${W.no.removed} : ${W.no.declined}, $vv) . ' ' . $why), $fill(${W.no.again}, $vv))), '${W.id.no}');
      $msg = $to === 'ok' ? 'Approved, and they’ve been told.' : 'Done, and they’ve been told.';
    }
  } elseif ($ok && in_array($do, array('edit_done', 'edit_no'), true)) {
    // "I changed it myself" (it is on the site already: the box says so, and the manager is told it is) and Decline,
    // with the reason in the email. Each settles the update, and its reading if the queue run made one (step M1).
    $st = $db->prepare('SELECT e.id, e.listing, e.status, u.email, u.first FROM edits e JOIN claims c ON c.id = e.claim_id JOIN users u ON u.id = c.user_id WHERE e.id = ?'); $st->execute(array($id)); $x = $st->fetch();
    $whyText = trim(preg_replace('/[\\x00-\\x1F\\x7F]+/u', ' ', isset($_POST['why_text']) && is_string($_POST['why_text']) ? mb_substr($_POST['why_text'], 0, 300) : '') ?? '');
    if (!$x) $msg = 'That update isn’t here any more.';
    elseif (!in_array($x['status'], array('new', 'pr'), true)) $msg = 'That update was already settled.';
    elseif ($do === 'edit_done' && empty($_POST['sure'])) $msg = 'Is it on the site now? “I changed it myself” emails the manager that it is, so tick the box first, once it is.';
    else {
      $db->prepare('UPDATE edits SET status = ?, decided = ? WHERE id = ?')->execute(array($do === 'edit_done' ? 'done' : 'declined', time(), $id));
      cp_reading_state($db, $id, $do === 'edit_done' ? 'live' : 'declined', $me);
      try { $db->prepare("UPDATE queue_items SET state = 'closed', outcome = ?, told = -2, decided = ? WHERE id = ? AND told <= 0")->execute(array($do === 'edit_done' ? 'published' : 'declined', time(), 'e' . $id)); } catch (Exception $e) { /* no queue yet */ }
      $n = $name($x['listing']);
      $vv = array('name' => $n, 'site' => $SITE, 'first' => $x['first'], 'contact' => $FROM);
      if ($do === 'edit_done') tell($x['email'], $fill(${W.done.subject}, $vv), $paras(array($fill(${W.hi}, $vv), $fill(${W.done.line}, $vv) . "\\n" . $SITE_URL . '/managers/')), '${W.id.done}');
      else tell($x['email'], $fill(${W.notMade.subject}, $vv), $paras(array($fill(${W.hi}, $vv), trim($fill(${W.notMade.line}, $vv) . ' ' . $whyText), $fill(${W.notMade.again}, $vv))), '${W.id.notMade}');
      $msg = $do === 'edit_done' ? 'Marked as on the site, and they’ve been told it is.' : 'Declined, and they’ve been told' . ($whyText !== '' ? ', with your reason' : '') . '.';
    }
  }
  // Apply a reading (step M1): the values the queue run read from the update, written to the listing on main as one
  // commit; Edit then apply: the same with the values from the form. Checked here whatever the page showed: Publish, an
  // update still waiting with a reading, the key, each value's shape.
  if ($ok && in_array($do, array('rb_apply', 'rb_edit_apply'), true)) {
    $st = $db->prepare('SELECT e.id, e.listing, e.status, e.body, u.email, u.first FROM edits e JOIN claims c ON c.id = e.claim_id JOIN users u ON u.id = c.user_id WHERE e.id = ?'); $st->execute(array($id)); $x = $st->fetch();
    $r = null; try { $rq = $db->prepare('SELECT * FROM edit_readings WHERE edit_id = ?'); $rq->execute(array($id)); $r = $rq->fetch() ?: null; } catch (Exception $e) { $r = null; }
    $recs = $r ? (json_decode((string) $r['records'], true) ?: array()) : array();
    if (!$push) $msg = 'Applying an update is a commit to the site, which needs Publish. Only an owner has it for now.';
    elseif (!$x || !$r) $msg = 'That update has no reading to apply.';
    elseif ($x['status'] !== 'new' || !in_array($r['state'], array('waiting', 'confirmed'), true)) $msg = 'That update was already settled.';
    elseif (!$recs) $msg = 'The run couldn’t put any of that update in a field, so there’s nothing to apply. Change the listing another way, then use “I changed it myself”.';
    elseif (!$ready) $msg = 'GitHub can’t be reached from here: the key file isn’t on the server.';
    elseif (!gh_allowed('claims-write', 20)) $msg = 'That’s a lot of changes in one hour. Wait a little and try again.';
    else {
      $was = array(); $set = array(); foreach ($recs as $rr) { $was[$rr['path']] = $rr['old']; $set[$rr['path']] = $rr['new']; }
      $bad = '';
      if ($do === 'rb_edit_apply') list($set, $bad) = cp_reading_post($x['listing'], $r, isset($_POST['f']) ? $_POST['f'] : array(), array('today' => cp_today(), 'domain' => isset($RB_DOMAINS[$x['listing']]) ? $RB_DOMAINS[$x['listing']] : '', 'hosts' => $RB_HOSTS));
      if ($bad !== '') $msg = $bad;
      else {
        $n = $name($x['listing']);
        // The told entry's words: the values in plain words, as the listing tools and a manager's yes write them (never
        // the update's free text, which can hold a name or a phone number).
        $says = implode(' ', array_map(function ($k) use ($set) { return rb_label($k) . ': ' . rtrim(rb_say($k, $set[$k]), '.') . '.'; }, array_keys($set)));
        list($rows, $commit, $bad) = cp_commit_reading($x['listing'], $n, $set, $was, mb_substr($says, 0, 1200));
        if ($bad !== '') $msg = $bad;
        else {
          $db->prepare("UPDATE edits SET status = 'done', decided = ?, pushed = ? WHERE id = ?")->execute(array(time(), json_encode(array('commit' => $commit, 'fields' => $rows), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $id));
          cp_reading_state($db, $id, 'applied', $me);
          $later = $OPS_ON && cp_tell_later($db, $id, $x['email'], $x['listing'], $n);
          if (!$later) { $vv = array('name' => $n, 'site' => $SITE, 'first' => $x['first'], 'contact' => $FROM); tell($x['email'], $fill(${W.done.subject}, $vv), $paras(array($fill(${W.hi}, $vv), $fill(${W.done.line}, $vv) . "\\n" . $SITE_URL . '/managers/'))); }
          $msg = 'Applied (commit ' . $commit . '): ' . implode(', ', array_map(function ($f) { return rb_label($f[0]); }, $rows)) . '. The site is publishing again: the listing changes in about ten minutes, once the build and its tests pass. ' . ($later ? 'The manager is emailed once it’s live.' : 'The manager has been told.');
        }
      }
    }
  }
  // Push a manager's update live: the fields in the form, written into data/programs.json on main as one commit, with
  // a told entry. Checked here whatever the page showed: Publish, an update still waiting, a program, the key.
  if ($ok && $do === 'edit_push') {
    $st = $db->prepare('SELECT e.id, e.listing, e.status, u.email, u.first FROM edits e JOIN claims c ON c.id = e.claim_id JOIN users u ON u.id = c.user_id WHERE e.id = ?'); $st->execute(array($id)); $x = $st->fetch();
    $was = isset($_POST['was']) && is_string($_POST['was']) ? json_decode($_POST['was'], true) : null;
    if (!$push) $msg = 'Pushing an update live is a commit to the site, which needs Publish. Only an owner has it for now.';
    elseif (!$x || $x['status'] !== 'new') $msg = 'That update was already settled.';
    elseif (substr($x['listing'], 0, 2) !== 'p:') $msg = 'Camps can’t be pushed from here yet. Change it another way, then use “Already on the site”.';
    elseif (!$ready) $msg = 'GitHub can’t be reached from here: the key file isn’t on the server.';
    elseif (!is_array($was) || !isset($was['hours'], $was['register.dates']) || !is_array($was['register.dates'])) $msg = 'That form had run out. Reload the page and try again.';
    elseif (!gh_allowed('claims-write', 20)) $msg = 'That’s a lot of pushes in one hour. Wait a little and try again.';
    else {
      list($now, $bad) = cp_from_post(isset($_POST['f']) ? $_POST['f'] : array(), !empty($was['weekend']));
      $main = $bad === '' ? cp_programs() : null;
      $p = $main ? cp_find($main[0], substr($x['listing'], 2)) : null;
      if ($bad !== '') $msg = $bad;
      elseif ($main === null) $msg = 'The listings couldn’t be read from GitHub. Try again in a minute.';
      elseif (!$p) $msg = 'This listing isn’t in data/programs.json on main (a hidden test listing, say), so it can’t be pushed from here.';
      else {
        list($recs, $bad) = cp_apply($p, $was, $now, cp_today());
        if ($bad !== '') $msg = $bad;
        else {
          $n = $name($x['listing']);
          list($put, $said, $url) = gh_put('data/programs.json', cp_json($main[0]), $main[1], 'Updates to approve: ' . $n . ', a program manager’s update, pushed live', 'main');
          if (!$put) $msg = $said;
          else {
            try { $db->exec("ALTER TABLE edits ADD COLUMN pushed TEXT NOT NULL DEFAULT ''"); } catch (Exception $e) { /* there already */ }
            $db->prepare("UPDATE edits SET status = 'done', decided = ?, pushed = ? WHERE id = ?")->execute(array(time(), json_encode(array('commit' => $said, 'fields' => $recs), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $id));
            cp_reading_state($db, $id, 'applied', $me);
            // "Your update is live" goes once the site has published it (the hourly job), never before (step M1).
            $later = $OPS_ON && cp_tell_later($db, $id, $x['email'], $x['listing'], $n);
            if (!$later) { $vv = array('name' => $n, 'site' => $SITE, 'first' => $x['first'], 'contact' => $FROM); tell($x['email'], $fill(${W.done.subject}, $vv), $paras(array($fill(${W.hi}, $vv), $fill(${W.done.line}, $vv) . "\\n" . $SITE_URL . '/managers/'))); }
            $msg = 'Pushed live (commit ' . $said . '): ' . implode(', ', array_map(function ($r) { return CP_LABELS[$r[0]]; }, $recs)) . '. The site is publishing again: the listing changes in about ten minutes, once the build and its tests pass. ' . ($later ? 'The manager is emailed once it’s live.' : 'The manager has been told.');
          }
        }
      }
    }
  }
${UPD && EVENTS ? `  // An event (step B1), from here or from Needs you: Publish is one commit to data/events.json on main, Decline names a
  // rule. Only the version the page showed, and only one still waiting. Publish needs its own permission.
  if ($ok && in_array($do, array('event_ok', 'event_no'), true)) {
    $x = cp_event($db, isset($_POST['event']) && is_string($_POST['event']) ? $_POST['event'] : '', isset($_POST['ver']) ? (int) $_POST['ver'] : 0);
    $rule = isset($_POST['why']) && is_string($_POST['why']) && isset(EVENT_DECLINE[$_POST['why']]) ? $_POST['why'] : '';
    if ($x === false) $msg = 'Its manager changed that event after this page was opened. Look at it again.';
    elseif (!$x) $msg = 'That event isn’t waiting any more.';
    elseif ($do === 'event_no') $msg = $rule === '' ? 'Pick a reason first: it goes in the email to them.' : cp_event_decline($db, $x, $rule);
    elseif (!$push) $msg = 'Publishing an event is a commit to the site, which needs Publish. Only an owner has it for now.';
    elseif (!$ready) $msg = 'GitHub can’t be reached from here: the key file isn’t on the server.';
    elseif (!gh_allowed('claims-write', 20)) $msg = 'That’s a lot of changes in one hour. Wait a little and try again.';
    else $msg = cp_event_publish($db, $x, $name($x['listing']));
  }
` : ''}  if ($ok && in_array($do, array('photo_ok', 'photo_no'), true)) {
    try {
      $st = $db->prepare('SELECT p.*, u.email, u.first FROM photos p JOIN claims c ON c.id = p.claim_id JOIN users u ON u.id = c.user_id WHERE p.id = ?'); $st->execute(array($id)); $x = $st->fetch();
      if ($x) {
        $n = $name($x['listing']);
        if ($do === 'photo_ok') {
          // one photo a listing, and one logo; a premium listing keeps the photos it already has, up to six
          $kind = isset($x['kind']) ? $x['kind'] : 'photo';
          $isPrem = false; try { $pq = $db->prepare('SELECT 1 FROM premium WHERE listing = ?'); $pq->execute(array($x['listing'])); $isPrem = $PREMIUM !== 'off' && ((bool) $pq->fetchColumn() || in_array($x['listing'], $ALWAYS, true)); } catch (Exception $e) { $isPrem = false; }
          if ($isPrem && $kind === 'photo') {
            $keep = $db->prepare("SELECT id FROM photos WHERE listing = ? AND kind = 'photo' AND status = 'ok' AND id != ? ORDER BY id DESC"); $keep->execute(array($x['listing'], $id));
            foreach (array_slice($keep->fetchAll(PDO::FETCH_COLUMN), 5) as $old) { $db->prepare("UPDATE photos SET status = 'declined', decided = ? WHERE id = ?")->execute(array(time(), (int) $old)); @unlink($photoFile((int) $old)); }
          } else {
            try { $db->prepare("UPDATE photos SET status = 'declined', decided = ? WHERE listing = ? AND kind = ? AND status = 'ok' AND id != ?")->execute(array(time(), $x['listing'], $kind, $id)); }
            catch (Exception $e) { $db->prepare("UPDATE photos SET status = 'declined', decided = ? WHERE listing = ? AND status = 'ok' AND id != ?")->execute(array(time(), $x['listing'], $id)); }
          }
          $db->prepare("UPDATE photos SET status = 'ok', decided = ? WHERE id = ?")->execute(array(time(), $id));
          // no email: the manager sees it on the listing and in their listing tools
          $msg = 'Published. No email goes to the manager: it shows in their listing tools.';
        } else {
          $was = $x['status'];
          $db->prepare("UPDATE photos SET status = 'declined', decided = ? WHERE id = ?")->execute(array(time(), $id));
          @unlink($photoFile($id));
          // no email: the photo just doesn't show on the listing
          $msg = $was === 'ok' ? 'Taken down.' : 'Declined.';
        }
      }
    } catch (Exception $e) { /* a database from before photos: nothing to do */ }
  }
  // A tile taken off the Sponsored page for this season, or put back (step P7). The listing stays premium; nobody is
  // emailed.
  if ($ok && in_array($do, array('tile_off', 'tile_on'), true)) {
    $tile = isset($_POST['tile']) && is_string($_POST['tile']) ? $_POST['tile'] : '';
    try {
      if ($do === 'tile_off') { $db->prepare("INSERT INTO sponsored (listing, season, status, paid, until, event) VALUES (?, ?, 'off', ?, 0, '') ON CONFLICT(listing, season) DO UPDATE SET status = 'off', paid = excluded.paid")->execute(array($tile, $spSeason, time())); $msg = 'The tile is off the Sponsored page for this season. The listing is still premium, and nobody was emailed.'; }
      else { $db->prepare('DELETE FROM sponsored WHERE listing = ? AND season = ?')->execute(array($tile, $spSeason)); $msg = 'The tile is back on the Sponsored page.'; }
    } catch (Exception $e) { $msg = 'That didn’t go through. Try again.'; }
  }
  // Premium: which listings are, and what their managers wrote.
  if ($ok && $PREMIUM !== 'off' && in_array($do, array('premium_on', 'premium_off'), true)) {
    try {
      $st = $db->prepare("SELECT c.listing, u.email, u.first FROM claims c JOIN users u ON u.id = c.user_id WHERE c.id = ? AND c.status = 'ok'"); $st->execute(array($id)); $c = $st->fetch();
      if ($c) {
        $n = $name($c['listing']);
        if ($do === 'premium_on') {
          $db->prepare('INSERT OR IGNORE INTO premium (listing, since) VALUES (?, ?)')->execute(array($c['listing'], time()));
          // A payment through Stripe that was held because nobody held the claim then (step P7) is attached now, so a
          // cancellation or a failed renewal in Stripe reaches this listing.
          $held = null; try { $hq = $db->prepare("SELECT * FROM stripe_events WHERE state = 'held' AND what = 'premium' AND why = 'no-claim' AND listing = ? ORDER BY created DESC LIMIT 1"); $hq->execute(array($c['listing'])); $held = $hq->fetch(); } catch (Exception $e) { $held = null; }
          if ($held) {
            $db->prepare("UPDATE premium SET via = 'stripe', customer = ?, sub = ?, ends = 0, unpaid = 0 WHERE listing = ?")->execute(array($held['customer'], $held['sub'], $c['listing']));
            try { $db->prepare('UPDATE premium SET events = 1 WHERE listing = ?')->execute(array($c['listing'])); } catch (Exception $e) { /* a database from before events (step B1) */ }
            $db->prepare("UPDATE stripe_events SET state = 'done', why = 'by-hand', decided = ? WHERE id = ?")->execute(array(time(), $held['id']));
          }
          $vv = array('name' => $n, 'site' => $SITE, 'first' => $c['first']);
          tell($c['email'], $fill(${W.premium.subject}, $vv), $paras(array($fill(${W.hi}, $vv), $fill(${W.premium.line}, $vv) . "\n" . $SITE_URL . '/managers/')), '${W.id.premium}');
          $msg = 'It’s premium now, and its manager has been told.' . ($held ? ' Its held payment through Stripe is attached to it.' : '');
        } else {
          $db->prepare('DELETE FROM premium WHERE listing = ?')->execute(array($c['listing']));
          $msg = 'Premium is off for that listing. What its manager added is kept, and hidden.';
        }
      } elseif ($do === 'premium_off' && isset($_POST['listing']) && is_string($_POST['listing'])) {
        // From Premium listings: a listing still premium after its claim was taken away has no claim to name. Nobody
        // holds it, so nobody is emailed.
        $st = $db->prepare('DELETE FROM premium WHERE listing = ?'); $st->execute(array($_POST['listing']));
        if ($st->rowCount()) $msg = 'Premium is off for that listing. Nobody held its claim, so nobody was told.';
      }
    } catch (Exception $e) { $msg = 'That didn’t go through: the database isn’t ready for premium yet. Open the site once and try again.'; }
  }
${EVENTS ? `  // "Events: up to 10" (step B1), beside Make it premium: a listing whose premium is paid for another way than through
  // Stripe (which sets it by itself) can have several events up at once. Never a free program's no-charge premium.
  if ($ok && $PREMIUM !== 'off' && in_array($do, array('events_on', 'events_off'), true)) {
    try {
      $st = $db->prepare("SELECT c.listing FROM claims c WHERE c.id = ? AND c.status = 'ok'"); $st->execute(array($id)); $c = $st->fetch();
      $up = $db->prepare("UPDATE premium SET events = ? WHERE listing = ? AND via != 'free'"); $up->execute(array($do === 'events_on' ? 1 : 0, $c ? $c['listing'] : ''));
      $msg = !$c || !$up->rowCount() ? 'Only a listing with paid premium can have several events up at once.' : ($do === 'events_on' ? $name($c['listing']) . ' can have up to ${EVENT_RULES.max} events up at once now. Nobody was emailed.' : $name($c['listing']) . ' is back to one event at a time. The ones it has up stay up.');
    } catch (Exception $e) { $msg = 'That didn’t go through: the database isn’t ready for events yet. Open the site once and try again.'; }
  }
` : ''}  if ($ok && $PREMIUM !== 'off' && in_array($do, array('extra_ok', 'extra_no'), true)) {
    try {
      $st = $db->prepare('SELECT e.id, e.listing, e.kind, e.status, u.email, u.first FROM extras e JOIN claims c ON c.id = e.claim_id JOIN users u ON u.id = c.user_id WHERE e.id = ?'); $st->execute(array($id)); $x = $st->fetch();
      if ($x) {
        $n = $name($x['listing']); $what = $x['kind'] === 'sponsor' ? 'sponsored tile’s line' : ($x['kind'] === 'offer' ? 'offer line' : ($x['kind'] === 'pin' ? 'Kids’ Playground pin' : ($x['kind'] === 'social' ? 'social links' : ($x['kind'] === 'posts' ? 'Instagram posts' : 'section in your own words')))); $are = $x['kind'] === 'social' || $x['kind'] === 'posts' ? 'are' : 'is';
        if ($do === 'extra_ok') {
          $db->prepare("DELETE FROM extras WHERE listing = ? AND kind = ? AND status = 'ok' AND id != ?")->execute(array($x['listing'], $x['kind'], $id));   // the newer one takes its place
          $db->prepare("UPDATE extras SET status = 'ok', decided = ? WHERE id = ?")->execute(array(time(), $id));
          // no email: the manager sees it on the listing and in their listing tools
          $msg = 'Published. No email goes to the manager: it shows in their listing tools.';
        } else {
          $was = $x['status'];
          $db->prepare("UPDATE extras SET status = 'declined', decided = ? WHERE id = ?")->execute(array(time(), $id));
          // no email: their listing tools say it wasn't published, and what it should be
          $msg = $was === 'ok' ? 'Taken down.' : 'Declined.';
        }
      }
    } catch (Exception $e) { /* a database from before premium: nothing to do */ }
  }
  // A button pressed on the Needs-you page (edit/needs/), or on a listing's own page (edit/listings/, step A3), goes back
  // there with the message.
  $back = isset($_POST['back']) && is_string($_POST['back']) ? $_POST['back'] : '';
  header('Location: ' . ($back === 'needs' ? '../needs/?' : (isset($NAMES[$back]) ? '../listings/?l=' . rawurlencode($back) . '&' : './?' . ($pageN > 1 ? 'page=' . $pageN . '&' : ''))) . 'said=' . rawurlencode($msg), true, 303);
  exit;
}
if ($have) {
  $all = $db->query('SELECT c.id, c.listing, c.status, c.domain, c.created, u.email, u.first, u.last FROM claims c JOIN users u ON u.id = c.user_id ORDER BY c.id DESC')->fetchAll();
  foreach ($all as $c) { if ($c['status'] === 'pending') $pending[] = $c; elseif ($c['status'] === 'ok') $claims[] = $c; else $declined[] = $c; }
  // Waiting: not settled yet, or on its way to the site (a manager's yes, or the listing tools' pull request), each with its
  // reading (step M1) and its queue item, for the line that says where it stands.
  $edits = $db->query("SELECT e.id, e.listing, e.body, e.link, e.created, e.status, e.decided, u.email, u.first, u.last FROM edits e JOIN claims c ON c.id = e.claim_id JOIN users u ON u.id = c.user_id WHERE e.status IN ('new', 'pr', 'sending') ORDER BY e.id")->fetchAll();
  try { foreach ($db->query('SELECT * FROM edit_readings') as $r) $readings[(int) $r['edit_id']] = $r; } catch (Exception $e) { /* a database from before step M1 */ }
  try { foreach ($db->query("SELECT id, state, outcome, reason FROM queue_items WHERE substr(id, 1, 1) = 'e'") as $r) $qitems[$r['id']] = $r; } catch (Exception $e) { /* no queue yet */ }
${UPD && EVENTS ? `  // The events managers sent that nobody has passed yet (step B1), oldest first, each with why it waits.
  $eventsNew = ev_waiting($db, true);
  // For someone without Decide: the title and kind the site has for each event on it, as on Listings (editListingsPhp).
  $eventsBuilt = json_decode('${JSON.stringify(Object.fromEntries(shownEvents.map(x => [x.id, { t: x.title, k: x.kind }]))).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}', true);
  try { $mq = $db->query("SELECT v FROM meta WHERE k = 'ap_mode'"); $AP_MODE = (string) $mq->fetchColumn(); } catch (Exception $e) { $AP_MODE = ''; }
` : ''}  // Updates settled in the last 90 days, newest first, so what a manager asked for stays on this page once it's done.
  try {
    $ecols = array(); foreach ($db->query('PRAGMA table_info(edits)')->fetchAll() as $col) $ecols[] = $col['name'];
    $handled = $db->query("SELECT e.id, e.listing, e.body, e.link, e.status, e.decided, " . (in_array('pushed', $ecols, true) ? 'e.pushed' : "'' AS pushed") . ", u.email, u.first, u.last FROM edits e JOIN claims c ON c.id = e.claim_id JOIN users u ON u.id = c.user_id WHERE e.status IN ('done', 'declined', 'fixed') AND e.decided > " . (time() - 90 * 86400) . (in_array('kind', $ecols, true) ? " AND e.kind = ''" : '') . " ORDER BY e.decided DESC LIMIT 40")->fetchAll();
  } catch (Exception $e) { $handled = array(); }
  // The form under each waiting update, for someone who can push it: the program's fields as main has them. Camps have
  // no "told" entries yet, so they aren't pushed from here (step M2).
  if ($push && $ready) foreach ($edits as $x) {
    if ($x['status'] !== 'new' || isset($readings[(int) $x['id']])) continue;   // on its way, or applied from its reading
    if (substr($x['listing'], 0, 2) !== 'p:') { $forms[(int) $x['id']] = 'camp'; continue; }
    $main = cp_programs();
    if ($main === null) { $forms[(int) $x['id']] = 'unread'; continue; }
    $p = cp_find($main[0], substr($x['listing'], 2));
    $forms[(int) $x['id']] = $p ? cp_view($p) : 'missing';
  }
  try {
    foreach ($db->query("SELECT p.*, u.email, u.first, u.last FROM photos p JOIN claims c ON c.id = p.claim_id JOIN users u ON u.id = c.user_id WHERE p.status != 'declined' AND c.status = 'ok' ORDER BY p.id") as $x) { if (!is_file($photoFile($x['id']))) continue; if ($x['status'] === 'new') $photosNew[] = $x; else $photosLive[] = $x; }
  } catch (Exception $e) { /* a database from before photos */ }
  // The Sponsored page's tiles now (step P7): listings whose premium is on, paid through Stripe or made by hand (not a free
  // program's no-charge premium), of the season's kind,
  // with a claim that stands, and their counts; the ones taken off for the season too, to put back.
  try {
    $tq = $db->prepare("SELECT p.listing, p.since, EXISTS (SELECT 1 FROM sponsored s WHERE s.listing = p.listing AND s.season = ? AND s.status = 'off') AS off FROM premium p WHERE p.via IN ('stripe', 'hand') AND (p.ends = 0 OR p.ends > ?) AND (p.unpaid = 0 OR p.unpaid > ?) AND substr(p.listing, 1, 1) = ? AND EXISTS (SELECT 1 FROM claims c WHERE c.listing = p.listing AND c.status = 'ok') ORDER BY p.since");
    $tq->execute(array($spSeason, time(), time() - 7 * 86400, $spKind));
    $hq = $db->prepare('SELECT k, COALESCE(SUM(n), 0) AS n FROM sponsored_hits WHERE listing = ? AND season = ? GROUP BY k');
    foreach ($tq->fetchAll() as $x) {
      if (in_array($x['listing'], $HIDDEN, true) || !isset($NAMES[$x['listing']])) continue;
      $hq->execute(array($x['listing'], $spSeason)); $n = array('view' => 0, 'click' => 0); foreach ($hq->fetchAll() as $h) $n[$h['k']] = (int) $h['n'];
      $x['views'] = $n['view']; $x['clicks'] = $n['click']; $x['off'] = (int) $x['off'] === 1;
      $tiles[] = $x;
    }
  } catch (Exception $e) { /* a database from before the Sponsored page */ }
  if ($PREMIUM !== 'off') try {
    foreach ($db->query('SELECT listing, since FROM premium ORDER BY since DESC, rowid DESC') as $x) $premium[$x['listing']] = (int) $x['since'];   // newest first; the same second, the later one first
    // How each is paid for (step P7), for the Premium column: through Stripe, at no charge for a free program, or by hand,
    // and whether it is cancelled or a renewal failed. A row past its end is left out, as the rest of the site does.
    try { foreach ($db->query('SELECT listing, via, ends, unpaid FROM premium') as $x) {
      if (((int) $x['ends'] > 0 && (int) $x['ends'] <= time()) || ((int) $x['unpaid'] > 0 && (int) $x['unpaid'] <= time() - 7 * 86400)) { unset($premium[$x['listing']]); continue; }
      $via[$x['listing']] = (string) $x['via'];
      $paid[$x['listing']] = ($x['via'] === 'stripe' ? 'paid through Stripe' : ($x['via'] === 'free' ? 'free program, no charge' : 'made premium by hand'))
        . ((int) $x['ends'] > 0 ? ', ends ' . $day((int) $x['ends']) : '') . ((int) $x['unpaid'] > 0 ? ', a payment failed ' . $day((int) $x['unpaid']) : '');
    } } catch (Exception $e) { /* a database from before payments through Stripe */ }
${EVENTS ? `    try { foreach ($db->query('SELECT listing, events FROM premium') as $x) $premEvents[$x['listing']] = (int) $x['events'] === 1; } catch (Exception $e) { /* a database from before events */ }
` : ''}    try { foreach ($db->query('SELECT claim_id, plan, created FROM premium_asks') as $x) $asks[(int) $x['claim_id']] = $x; } catch (Exception $e) { /* a database from before sign-ups */ }
    $today = (new DateTime('now', new DateTimeZone('America/New_York')))->format('Y-m-d');
    foreach ($db->query("SELECT e.id, e.listing, e.kind, e.body, e.until, e.status, e.created, u.email, u.first, u.last FROM extras e JOIN claims c ON c.id = e.claim_id JOIN users u ON u.id = c.user_id WHERE e.status != 'declined' AND c.status = 'ok' ORDER BY e.id") as $x) {
      if ($x['status'] === 'new') $extrasNew[] = $x; elseif ($x['kind'] !== 'offer' || $x['until'] >= $today) $extrasLive[] = $x;
    }
  } catch (Exception $e) { /* a database from before premium: it is made the next time anyone opens the site */ }
  // Premium listings: every listing whose premium is on now, newest first, with the claim that stands on it (the newest,
  // if one does), and its tile on the Sponsored page this season or why it has none. A test listing that is always
  // premium counts once it is claimed.
  if ($PREMIUM !== 'off') {
    $tileBy = array(); foreach ($tiles as $x) $tileBy[$x['listing']] = $x;
    $claimBy = array(); foreach ($claims as $c) if (!isset($claimBy[$c['listing']])) $claimBy[$c['listing']] = $c;
    $since = $premium; foreach ($ALWAYS as $k) if (isset($claimBy[$k]) && !isset($since[$k])) $since[$k] = (int) $claimBy[$k]['created'];
    arsort($since);
    foreach ($since as $k => $t) {
      $always = in_array($k, $ALWAYS, true);
      $why = '';
      if (!isset($tileBy[$k])) {
        if ($always || in_array($k, $HIDDEN, true)) $why = 'None: a test listing.';
        elseif (isset($via[$k]) && $via[$k] === 'free') $why = 'None: a free program’s no-charge premium.';
        elseif (substr($k, 0, 1) !== $spKind) $why = substr($k, 0, 1) === 'c' ? 'Not this season: camps have tiles January 1 to April 30.' : 'Not this season: after-school programs have tiles May 1 to December 31.';
        elseif (!isset($claimBy[$k])) $why = 'None while nobody holds the claim.';
        else $why = 'None.';
      }
      $prem[] = array('listing' => $k, 'since' => (int) $t, 'always' => $always, 'claim' => isset($claimBy[$k]) ? $claimBy[$k] : null, 'tile' => isset($tileBy[$k]) ? $tileBy[$k] : null, 'why' => $why);
    }
  }
}
// The page shown: the claimed listings, or the premium ones.
$pages = max(1, (int) ceil(($PART === 'premium' ? count($prem) : count($claims)) / $PER)); if ($pageN > $pages) $pageN = $pages;
$claimsShown = array_slice($claims, ($pageN - 1) * $PER, $PER);
$premShown = array_slice($prem, ($pageN - 1) * $PER, $PER);
?>
${page}`;
}

// What the group and join pages need to know about programs: names and colors to show, classes to recognise.
const groupsInfo = () => ({
  site: cfg.siteName,
  types: Object.fromEntries(TYPES.map(t => [t.id, { color: t.color }])),
  programs: Object.fromEntries(programs.map(p => [p.id, { name: p.name, type: p.types[0], offers: p.offers || [], ...(p.weekend ? { wk: 1 } : {}) }])),
});
function joinPage() {
  const hero = `    <h1>${T(`Open your invitation`)}</h1>
    <p class="lede">${T(`Someone shared a week with you or invited you to a group. Sign in with the email address the invitation was sent to: it only opens for that address.`)}</p>`;
  const body = `<div ${groupsAttrs(1)} data-clarity-mask="true" style="display:contents">
  <noscript><p class="ask">${T(`Joining a group needs JavaScript turned on.`)}</p></noscript>
  <div class="g-page" id="join"></div>
  <section class="notes">
    <h2>${T(`What gets shared`)}</h2>
    <ul>
      <li>${T(`A child’s first name and the programs on their week. No last names, addresses, notes or photos.`)}</li>
      <li>${T(`Only the people invited by email address can see it. Its link shows nothing to anyone else.`)}</li>${GROUP_WHO ? `
      <li>${T(`In a group, everyone sees the name of each adult in it, so you always know who can see your child’s week.`)}</li>` : ''}
      <li>${T(`If you add your own child’s week to a group, you can take it back out, leave the group or delete your account at any time.`)}</li>
    </ul>
    <p><a href="${link('privacy/', 1)}#groups">${T(`The full details are on the privacy page.`)}</a></p>
  </section>
  <script type="application/json" id="groups-data">${JSON.stringify(groupsInfo()).replace(/</g, '\\u003c')}</script>
</div>`;
  return layout({ title: 'Open your invitation', description: `Open an invitation on ${cfg.siteName} with the email address it was sent to.`, pathName: 'join/', depth: 1, current: null, hero, body, noindex: true, quiet: true, scripts: groupsScript(1) });
}
function groupPage() {
  const info = groupsInfo();
  const hero = `    <h1 id="group-title">${T(`Your group`)}</h1>
    <p class="lede" id="group-lede">${T(`Only the people invited to this group can see it.`)}</p>`;
  const body = `<div ${groupsAttrs(1)} data-clarity-mask="true" style="display:contents">
  <noscript><p class="ask">${T(`Groups need JavaScript turned on.`)}</p></noscript>
  <div class="g-page" id="group"></div>
  <script type="application/json" id="groups-data">${JSON.stringify(info).replace(/</g, '\\u003c')}</script>
</div>`;
  return layout({ title: 'A share group', description: `A private share group on ${cfg.siteName}.`, pathName: 'groups/', depth: 1, current: null, hero, body, noindex: true, quiet: true, scripts: groupsScript(1) });
}
// The server side: one file, copied from src/server with the few settings it needs.
function groupsApiPhp() {
  const end = daysOff?.lastDay ? new Date(new Date(daysOff.lastDay + 'T12:00:00Z').getTime() + 14 * 86400000).toISOString().slice(0, 10) : '';
  const conf = JSON.stringify({ closures: closuresConf(), siteName: cfg.siteName, siteUrl: cfg.siteUrl, repo: /^[\w.-]+\/[\w.-]+$/.test(cfg.repo || '') ? cfg.repo : '', backupRepo: /^[\w.-]+\/[\w.-]+$/.test(cfg.backupRepo || '') ? cfg.backupRepo : '', opsRepo: OPS_REPO, ownerNotes: OWNER_NOTES, autopilot: AP_CONF, queueReplies: cfg.queueReplies !== false, from: cfg.contactEmail, admins: GATED ? ADMINS : [], yearEnd: end, googleClientId: GROUPS.google, grades: GRADES, ages: AGES, listings: claimListings(), camps: summerCamps.map(c => c.id), photos: GROUPS.photos, premium: GROUPS.premium, premiumPage: PM_LISTED, premiumAlways: testListings.filter(p => p.premium === true).map(p => 'p:' + p.id), hoods: Object.fromEntries(accountHoods().map(h => [h.id, h.name])), acts: KIDS_ACTS.map(a => a.id), citySchools: Object.fromEntries(finderData.schools.filter(r => !r[5]).map(r => [r[0], `${r[1]} (${r[2]})`])), managerFields: cfg.groups?.managerFields === 'review' ? 'review' : 'publish', moderation: MODERATION, claimByCode: CLAIM_BY_CODE, reviewNewAccount: REVIEW_NEW_ACCOUNT, peopleMail: PEOPLE_MAIL, outreach: OUTREACH, requests: REQUESTS, requestRules: REQUEST_RULES, team: TEAM_CONF, stripe: STRIPE_CONF, listingPage: LISTING_PAGE, groupWho: GROUP_WHO, ...READ_BACK, ...MORE_FIELDS, ...EVENTS_CONF() });
  let src = phpCopy(fs.readFileSync(path.join(ROOT, 'src/server/groups-api.php'), 'utf8'));
  checkSendIds(src, 'src/server/groups-api.php');   // every email it sends is counted under its own name (step A2)
  // A staging copy (step S1): the database starts with four made-up accounts, and a notification, a commit, Google and a
  // manager's sign-up link never leave the site (src/server/staging.php, its "api" part, added at the end of the file), nor
  // does an event's address (the Census lookup, step B1).
  if (STAGING) src = stagingSwap(src, ['db', 'offsite_gh', 'push_send', 'owner_push', 'http_get', 'lf_link_opens', 'event_geocode', 'event_link_page', 'ev_sheet_fetch', 'ev_sheets_key'], 'src/server/groups-api.php') + '\n' + stagingPart('api');
  if (!src.includes(`'/*CONFIG*/'`)) throw new Error('src/server/groups-api.php has lost its /*CONFIG*/ marker');
  if (!src.includes('/*MAILER*/')) throw new Error('src/server/groups-api.php has lost its /*MAILER*/ marker');
  if (!src.includes('/*QUEUE*/')) throw new Error('src/server/groups-api.php has lost its /*QUEUE*/ marker');
  if (!src.includes('/*AUTOPILOT*/')) throw new Error('src/server/groups-api.php has lost its /*AUTOPILOT*/ marker');
  if (!src.includes('/*MAIL*/')) throw new Error('src/server/groups-api.php has lost its /*MAIL*/ marker');
  if (!src.includes('/*CONTENT*/')) throw new Error('src/server/groups-api.php has lost its /*CONTENT*/ marker');
  if (!src.includes('/*READBACK*/')) throw new Error('src/server/groups-api.php has lost its /*READBACK*/ marker');
  if (!src.includes('/*EVENTS*/')) throw new Error('src/server/groups-api.php has lost its /*EVENTS*/ marker');
  if (!src.includes('/*CLOSURES*/')) throw new Error('src/server/groups-api.php has lost its /*CLOSURES*/ marker');
  return src.replace('/*EVENTS*/', () => eventsPhp()).replace('/*CLOSURES*/', () => closuresPhp()).replace('/*READBACK*/', () => readbackPhp()).replace('/*MAILER*/', () => mailerPhp()).replace('/*QUEUE*/', () => queuePhp()).replace('/*AUTOPILOT*/', () => autopilotPhp()).replace('/*MAIL*/', () => mailPhp()).replace('/*CONTENT*/', () => contentPhp()).replace(`'/*CONFIG*/'`, () => `'` + conf.replace(/\\/g, '\\\\').replace(/'/g, `\\'`) + `'`);
}
// The private queue's shared code (src/server/queue.php), pasted into the API and the queue page at their /*QUEUE*/
// marker. The ops repository is where the queue lives (opsRepo in site.config.json); with none, the queue is off.
const queuePhp = () => fs.readFileSync(path.join(ROOT, 'src/server/queue.php'), 'utf8');
// The mailbox's shared code (src/server/mail.php, scaling plan Phase 5): pasted into the API and the Needs-you page at
// their /*MAIL*/ marker.
const mailPhp = () => fs.readFileSync(path.join(ROOT, 'src/server/mail.php'), 'utf8');
// A manager's written update read into its listing's fields (src/server/readback.php, step M1): what a reading may
// set and how it is written, the sum the gate checks, and the plain words. Pasted into the API, Updates to approve and
// the Needs-you page at their /*READBACK*/ marker.
const readbackPhp = () => fs.readFileSync(path.join(ROOT, 'src/server/readback.php'), 'utf8');
// Its settings: the switch ("readBack", on /edit/switches/), how many days a reading waits for the manager's yes before
// it goes to the owner ("readBackDays" under "groups" in site.config.json, 3 unless set), the queue run's times in
// Philadelphia ("queueRunTimes", for "next at 2:35 pm"), and the sign-up services a sign-up link may be on (the gate's
// own list, signupHosts in scripts/gate.config.json).
const READ_BACK = {
  readBack: cfg.groups?.readBack === true,
  readBackDays: Number.isInteger(cfg.groups?.readBackDays) && cfg.groups.readBackDays >= 1 && cfg.groups.readBackDays <= 30 ? cfg.groups.readBackDays : 3,
  queueRunTimes: Array.isArray(cfg.groups?.queueRunTimes) && cfg.groups.queueRunTimes.every(t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)) ? cfg.groups.queueRunTimes : ['14:35'],
  signupHosts: (readJson('scripts/gate.config.json').signupHosts || []).filter(h => typeof h === 'string').map(h => h.toLowerCase()),
};
// Step M2's settings: the switch ("moreFields", on /edit/switches/), and the District's weekdays off this school year
// (data/days-off.json, each break as its days), which a manager picks a listing's day-off camp dates from.
const MORE_FIELDS = {
  moreFields: cfg.groups?.moreFields === true,
  districtOff: (daysOff?.days || []).flatMap(d => { const out = []; for (let x = d.date; x <= (d.end || d.date); x = isoAdd(x, 1)) if (weekday(x) >= 1 && weekday(x) <= 5) out.push([x, d.name]); return out; }),
};
// Reviews and what program managers add, without the owner in the loop (src/server/content.php, scaling plan Phase 6):
// pasted into the API, the Needs-you page and the queue page at their /*CONTENT*/ marker, after the mailbox's code.
const contentPhp = () => fs.readFileSync(path.join(ROOT, 'src/server/content.php'), 'utf8');
// Events from listings (src/server/events.php, step B1): the table, an entry's shape and its sum, the data file and the
// plain words. Pasted into the API, Updates to approve, the Needs-you page and the queue page at their /*EVENTS*/ marker.
const eventsPhp = () => fs.readFileSync(path.join(ROOT, 'src/server/events.php'), 'utf8');
// The text rules a review and a manager's words are held by: the gate's own (scripts/gate.config.json, "moderation",
// with its "reviewWords" as the accusation list), so the site and the gate never disagree about what a rule means.
const MODERATION = (() => { const m = { ...(readJson('scripts/gate.config.json').moderation || {}) }; delete m.about; m.accusation = readJson('scripts/gate.config.json').reviewWords; return m; })();
// Claims by code (call 2): off until "groups": { "claimByCode": true }. A review from an account under a day old with
// nothing saved: "hold" for the owner (the default, as the hold table says) or "wait" a day and go on.
const CLAIM_BY_CODE = !!(cfg.groups && cfg.groups.claimByCode === true);
const REVIEW_NEW_ACCOUNT = cfg.groups && cfg.groups.reviewNewAccount === 'wait' ? 'wait' : 'hold';
const OPS_REPO = /^[\w.-]+\/[\w.-]+$/.test(cfg.opsRepo || '') ? cfg.opsRepo : '';
// Which notes to the site's own address go one at a time ("each", the default) and which go once a day ("digest"); and
// whether the morning summary goes out ("summary": "on"), which then carries the sign-up digest's counts too; and
// whether a copy of each answer the site emails a sender comes here too ("answerCopies", on unless it says "off").
const OWNER_NOTES = { parentSignup: cfg.ownerNotes && cfg.ownerNotes.parentSignup === 'digest' ? 'digest' : 'each', summary: cfg.ownerNotes && cfg.ownerNotes.summary === 'on' ? 'on' : 'off', answerCopies: cfg.ownerNotes && cfg.ownerNotes.answerCopies === 'off' ? 'off' : 'on' };
// Who answers mail people write to contact@ ("inbox": the owner, in Gmail; "site": the queue run), and whether the
// mailbox script sends outreach: "mail" in site.config.json.
const PEOPLE_MAIL = cfg.mail && cfg.mail.people === 'site' ? 'site' : 'inbox';
const OUTREACH = cfg.mail && cfg.mail.outreach === 'on' ? 'on' : 'off';
// Emails switched off there stay off /edit/emails/; their sentences keep any edit, for when they're switched back on.
const emailHidden = name => (PEOPLE_MAIL === 'inbox' && /^Mailbox/.test(name)) || (OUTREACH === 'off' && /^Outreach:/.test(name)) || (OWNER_NOTES.answerCopies === 'off' && /^A copy of an answer/.test(name));
// The wording of the emails the server sends is written in src/server/groups-api.php as __T("…"), with {words} filled
// in at send time by its t() helper. The build turns each into a PHP string with any edit from data/copy.json applied
// (an emptied sentence becomes ''), and registers it like a page sentence, so it can be edited at /edit/emails/.
// A /*EMAIL Name*/ comment before each email names it; the sentences that follow belong to it, in order.
const EMAILS = [];   // [{ name, id, sentences: [original, …] }] in source order
// The same for an edit page that sends emails itself (People, src/server/edit-people.php, step A1): its own /*EMAIL …*/
// marks and __T("…") sentences, listed on /edit/emails/ after the server's.
const PAGE_EMAILS = [];
function phpCopy(src, { list = EMAILS, file = 'src/server/groups-api.php' } = {}) {
  const marksOf = text => [...text.matchAll(/\/\*EMAIL ([^*]+?)\*\//g)].map(m => ({ at: m.index, name: m[1].trim() }));
  let marks = marksOf(src);
  if (list === EMAILS) EMAILS.length = 0;
  else for (const m of marks) { const i = list.findIndex(x => x.name === m.name); if (i >= 0) list.splice(i, 1); }   // built again: listed once
  const emailAt = pos => { let e = null; for (const m of marks) if (m.at < pos) e = m; return e; };
  const byName = new Map();
  const quote = t => `'` + String(t).replace(/\\/g, '\\\\').replace(/'/g, `\\'`) + `'`;
  let n = 0;
  // __EMAIL_ID__ is the id of the email whose /*EMAIL …*/ mark comes before it in the file, the same rule that puts a
  // __T("…") sentence under its email. A sender passes it to send_mail() (or to a helper that does), so each email is
  // counted under its own name.
  const withIds = src.replace(/__EMAIL_ID__/g, (m, at) => {
    const mark = emailAt(at);
    if (!mark) throw new Error(file + ': an __EMAIL_ID__ comes before any /*EMAIL …*/ mark, so it names no email');
    SENT_IDS.set(emailId(mark.name), mark.name);
    return quote(emailId(mark.name));
  });
  marks = marksOf(withIds);   // the ids moved what follows them
  const out = withIds.replace(/__T\("((?:[^"\\]|\\.)*)"\)/g, (m, lit, at) => {
    n++;
    const original = JSON.parse('"' + lit + '"');
    const id = copyId(original);
    copyRegistry.set(id, original);
    const mark = emailAt(at);
    if (mark && !emailHidden(mark.name)) { if (!byName.has(mark.name)) { byName.set(mark.name, []); list.push({ name: mark.name, id: emailId(mark.name), sentences: byName.get(mark.name) }); } byName.get(mark.name).push(original); }
    return quote(isRemoved(id) ? '' : (typeof copyEdits[id]?.now === 'string' ? copyEdits[id].now : original));
  });
  const left = (out.match(/__T\(/g) || []).length;
  if (left) throw new Error(file + ': ' + left + ' __T( call(s) could not be read (a sentence must be one double-quoted string with no raw double quotes inside)');
  return out;
}
// The arguments of each call to a PHP function in a file's source, as text: strings, comments and brackets are stepped
// over, so a comma inside one doesn't split an argument. Used to check that every send_mail() names its email.
function phpCallArgs(src, fn) {
  const out = [];
  const re = new RegExp(`(?<![\\w$>:])${fn}\\s*\\(`, 'g');
  for (const m of src.matchAll(re)) {
    if (/function\s+$/.test(src.slice(Math.max(0, m.index - 12), m.index))) continue;   // its definition
    if (/\/\/|^\s*\*/.test(src.slice(src.lastIndexOf('\n', m.index) + 1, m.index))) continue;   // named in a comment
    const line = src.slice(0, m.index).split('\n').length;
    const args = []; let depth = 0, cur = '', i = m.index + m[0].length;
    for (; i < src.length; i++) {
      const c = src[i];
      if (c === "'" || c === '"') { let j = i + 1; while (j < src.length && src[j] !== c) j += src[j] === '\\' ? 2 : 1; cur += src.slice(i, j + 1); i = j; continue; }
      if (c === '/' && src[i + 1] === '*') { const j = src.indexOf('*/', i + 2); i = j < 0 ? src.length : j + 1; continue; }
      if (c === '(' || c === '[' || c === '{') depth++;
      if (c === ')' || c === ']' || c === '}') { if (depth === 0) break; depth--; }
      if (c === ',' && depth === 0) { args.push(cur.trim()); cur = ''; continue; }
      cur += c;
    }
    if (cur.trim() !== '') args.push(cur.trim());
    out.push({ line, args });
  }
  return out;
}
// Every send_mail() in the API passes its email's id, its seventh argument: __EMAIL_ID__ (the email whose mark is
// before it), a helper's own $eid, or 'notice' (a note to the site's own address, which has no page on /edit/emails/).
function checkSendIds(src, file) {
  const bad = phpCallArgs(src, 'send_mail').filter(c => c.args.length < 7 || c.args[6] === "''" || c.args[6] === '""');
  if (bad.length) throw new Error(`${file}: send_mail() on line${bad.length > 1 ? 's' : ''} ${bad.map(c => c.line).join(', ')} doesn’t say which email it sends. Pass its id as the seventh argument: __EMAIL_ID__ after the email’s /*EMAIL …*/ mark (step A2, docs/emails.md, “Emails out”).`);
}

function boardPage() {
  const order = [...programs].sort((a, b) => a.name.localeCompare(b.name)).map(p => p.id);   // each program's card number
  const data = {
    total: programs.filter(p => !campOnly(p)).length,
    site: cfg.siteUrl, qr: cardQr && cardQr.text.toLowerCase().startsWith(cfg.siteUrl.toLowerCase() + '/') ? cardQr.rows : null,
    suggest: link('suggest/', 1),
    rels: Object.fromEntries(Object.entries(REL).map(([k, v]) => [k, v.pill])),
    types: Object.fromEntries(TYPES.map(t => [t.id, { label: t.label, color: t.color, icon: t.icon }])),
    schools: Object.fromEntries(schools.map(s => [s.id, { name: s.shortName, path: link(s.id + '/', 1) }])),
    themes: Object.fromEntries(THEMES.map(t => [t.id, { types: t.types, mix: !!t.mix, words: t.words || [] }])),
    // Programs with weekend classes, for the optional Saturday and Sunday. Some of them are not after-school listings at all.
    weekendPath: link(weekendPath, 1),
    weekend: Object.fromEntries(programs.filter(p => p.weekend).map(p => [p.id, { name: p.name, hood: programHoods(p)[0] || '', type: p.types[0], days: p.weekend.days, times: p.weekend.times || null, path: link(programPath(p), 1) }])),
    programs: Object.fromEntries(programs.filter(p => !campOnly(p)).map(p => [p.id, {
      name: p.name, hours: notPosted(p, 'hours') ? NOT_POSTED_LINE : p.hours, pickupBy: p.pickupBy || '', offers: p.offers || [], type: p.types[0], no: order.indexOf(p.id) + 1, np: p.notPosted || null,
      days: p.days || null, offerDays: p.offerDays || null, rate: p.rate || null, types: p.types, grades: p._grades, kw: (p.keywords || []).map(k => k.toLowerCase()), cls: p._cls || null,
      path: link(programPath(p), 1), q: [p.name, ...(p.offers || []), ...(p.keywords || []), ...p.types.map(t => TYPE[t].label), ...programHoods(p), ...schools.filter(s => p.schools[s.id]).map(s => s.shortName)].join(' ').toLowerCase(),
      hoods: programHoods(p), free: p.price === 'free',
      schools: Object.fromEntries(Object.entries(p.schools).map(([sid, l]) => [sid, { rel: l.relation, where: l.address || p.address || '', free: (l.price || p.price) === 'free' }])),
    }])),
    hoods: [...new Set(programs.filter(p => !campOnly(p)).flatMap(programHoods))].sort(),
    // the days off ahead, with which programs posted a camp, so the "next day off" line can name the child's own
    offAhead: offDays.slice(0, 12).map(d => ({ u: d.until, dates: d.dates, camps: campsOn(d).map(p => p.id) })),
  };
  const schoolLinks = [...schools].sort((a, b) => a.shortName.localeCompare(b.shortName)).map(s => `<a class="btn" href="${link(s.id + '/', 1)}">${esc(s.shortName)}</a>`).join('');
  const hero = `    <h1>${T(`Build your week`)}</h1>
    <p class="lede">${T(`Monday might be martial arts and Thursday the rec center. Plan the term that’s coming, keep a second roster for what your child is doing now, and send either to your partner, a sitter, or the group chat. More than one child? Each gets their own.`)}</p>${heroCta(1, 'board')}`;
  const body = `${GATE ? `<section class="section when-out" id="board-ask">
  ${planShow('week', 1)}
</section>
` : ''}<div data-board-page data-clarity-mask="true" style="display:contents">
  <noscript><p class="ask">${T(`The roster needs JavaScript turned on.`)}</p></noscript>
  <div class="panel" id="board-retired" data-edit-reveal="Shown when someone opens an old link to a week:" hidden>
    <h2>${T(`That link doesn’t open a week any more`)}</h2>
    <p>${T(`Weeks used to be shared as a link that anyone could open. They aren’t now. Ask the person who sent it to share the week with your email address instead: you’ll get an invitation, and it will open once you sign in.`)}</p>
    <div class="actions"><button type="button" class="btn" id="board-retired-ok">OK</button></div>
  </div>
  <div${gateIn} style="display:contents">
  <section class="section">
    <div class="kid-bar" id="kid-bar">
      <div class="sum-kids"><div class="kids" id="kid-tabs" role="group" aria-label="Which child" hidden></div><button type="button" class="clear" id="kid-add">Add another child</button></div>
      <details class="kids-edit" id="kid-edit">
        <summary>${T(`Child’s name`)}</summary>
        <div class="field">
          <label for="board-name">${T(`Child’s name`)}</label>
          <input id="board-name" type="text" maxlength="40" placeholder="Sam" autocomplete="off">
          <span class="hint">${GATE ? T(`Only you see this, unless you share the week. A nickname or an initial works.`) : T(`Optional. It shows on the roster you share.`)}</span>
        </div>
        <div class="actions"><button type="button" class="clear" id="kid-remove" hidden>Remove this child</button></div>
      </details>
    </div>
    <div class="tabs" id="board-tabs" role="group" aria-label="Current or upcoming roster">
      <button type="button" class="tab" data-board="next" aria-pressed="true">Upcoming session</button>
      <button type="button" class="tab" data-board="now" aria-pressed="false">Current session</button>
    </div>
    <div class="year-view-head board-view-head">
      <h2 id="board-title">Your upcoming week</h2>
      <div class="tabs view-switch board-views needs-js-block" id="board-views" role="group" aria-label="How to see this week" data-views="week">
        <button type="button" class="tab vs" data-view="week" aria-pressed="true"><span class="vs-long">${T(`The week`)}</span><span class="vs-short" aria-hidden="true">${T(`Week`)}</span></button><button type="button" class="tab vs" data-view="cost" aria-pressed="false"><span class="vs-long">${T(`Budget planning`)}</span><span class="vs-short" aria-hidden="true">${T(`Budget`)}</span></button><button type="button" class="tab vs" data-view="card" aria-pressed="false"><span class="vs-long">${T(`Make it a card`)}</span><span class="vs-short" aria-hidden="true">${T(`Card`)}</span></button>${GROUPS ? `<button type="button" class="tab vs" data-view="keep" aria-pressed="false"><span class="vs-long">${T(`Keep & share`)}</span><span class="vs-short" aria-hidden="true">${T(`Share`)}</span></button>` : ''}
      </div>
    </div>
    <div data-pane="week" style="display:contents">
    <div class="adder needs-js-block" id="board-adder">
      <div class="tabs fill-tabs" id="fill-tabs" role="group" aria-label="How to fill the week">
        <button type="button" class="tab" data-fill="add" aria-pressed="true">${T(`Add a program`)}</button>
        <button type="button" class="tab" data-fill="roll" aria-pressed="false"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" fill-rule="evenodd" d="${DICE}"/></svg>${T(`Roll a week`)}</button>
      </div>
      <div data-fill-pane="add" style="display:contents">
      <div class="focus focus-board" id="board-focus" hidden>
        <div class="focus-ask"><p class="focus-h">${T(`Start with your child’s school`)}</p><p class="focus-p">${T(`Programs that work for it come first when you search or browse.`)}</p>
          ${schoolSelect('board-focus-pick')}</div>
        ${focusOn(T(`Starting from`), '')}
      </div>
      <div class="adder-find adder-big">
        <label for="add-search" class="vh">${T(`Add a program`)}</label>
        <span class="hint">${T(`Search by name, or by what it is: music, chess, soccer, a neighborhood, your school.`)}</span>
        <div class="adder-box">
          <svg class="adder-ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M10.5 3.5a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM15.8 15.8 21 21"/></svg>
          <input id="add-search" type="search" role="combobox" aria-expanded="false" aria-controls="add-list" aria-autocomplete="list" placeholder="A name, or “music”, “chess”, “Bella Vista”…" autocomplete="off">
          <button type="button" class="btn adder-browse" id="explore-toggle" aria-expanded="false" aria-controls="explore">${T(`Browse`)}</button>
        </div>
        <ul id="add-list" class="finder-list" role="listbox" aria-label="Programs" hidden></ul>
        <div class="fav-row" id="add-favs" hidden></div>
      </div>
      <div class="explore" id="explore" hidden>
        <div class="explore-head"><b>${T(`Not sure what to search for? Browse by what it is.`)}</b><button type="button" class="clear" id="explore-close">Close</button></div>
        <div class="explore-types" id="explore-types" role="group" aria-label="Type">
          <button type="button" class="xt" data-type="" aria-pressed="true">${T(`Everything`)}</button>
          ${TYPES.filter(t => programs.some(p => !campOnly(p) && p.types.includes(t.id))).map(t => `<button type="button" class="xt" data-type="${t.id}" aria-pressed="false" style="--tc:${t.color}"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" fill-rule="evenodd" d="${t.icon}"/></svg>${esc(t.label)}</button>`).join('')}
        </div>
        <div class="explore-row">
          <div class="field"><label for="explore-school">${T(`At or picking up from`)}</label>
            <select id="explore-school"><option value="">Any school</option>${[...schools].sort((a, b) => a.shortName.localeCompare(b.shortName)).map(s => `<option value="${esc(s.id)}">${esc(s.shortName)}</option>`).join('')}</select></div>
          <div class="field"><label for="explore-hood">${T(`Neighborhood`)}</label>
            <select id="explore-hood"><option value="">Anywhere</option></select></div>
          <label class="explore-free"><input type="checkbox" id="explore-free"> ${T(`Free only`)}</label>
        </div>
        <p class="hint" id="explore-count" aria-live="polite"></p>
        <ul class="explore-list" id="explore-list"></ul>
        <div class="actions"><button type="button" class="clear" id="explore-more" hidden>Show more</button></div>
      </div>
      <div class="panel add-panel" id="add-panel" hidden></div>
      <p class="hint" id="add-status" aria-live="polite"></p>
      </div>
      <div class="roller" id="roller" data-fill-pane="roll" hidden>
        <p class="hint">${T(`Pick a school and a theme, and we’ll fill Monday to Friday.`)}</p>
        <div class="roller-body">
          <div class="pair">
            <div class="field">
              <label for="roll-school">${T(`School`)}</label>
              <select id="roll-school"><option value="">Choose a school</option>${[...schools].sort((a, b) => a.shortName.localeCompare(b.shortName)).map(s => `<option value="${esc(s.id)}">${esc(s.shortName)}</option>`).join('')}</select>
            </div>
            <div class="field">
              <label for="roll-grade">${T(`Grade`)}</label>
              <select id="roll-grade"><option value="">Any grade</option>${GRADES.map(g => `<option value="${g}">${g === 'PK' ? 'Pre-K' : g === 'K' ? 'Kindergarten' : 'Grade ' + g}</option>`).join('')}</select>
              <span class="hint">${T(`Optional. It skips programs that don’t take that grade.`)}</span>
            </div>
          </div>
          <div class="roller-themes" id="roll-themes" role="group" aria-label="Theme">
            ${THEMES.map(t => `<button type="button" class="theme" data-theme="${t.id}" style="--tc:${t.color || TYPE[t.types[0]].color}" disabled><svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" fill-rule="evenodd" d="${t.icon || TYPE[t.types[0]].icon}"/></svg><span><b>${T(t.name)}</b><span>${T(t.blurb)}</span><span class="theme-n" data-n></span></span></button>`).join('\n            ')}
          </div>
          <p class="roller-status" id="roll-status" aria-live="polite"></p>
          <div class="actions" id="roll-after" hidden><button type="button" class="btn" id="roll-again">Roll again</button><button type="button" class="clear" id="roll-undo">Put back what I had</button></div>
          <p class="hint">${T(`A themed week is a starting point, picked at random from what’s listed for that school. Check days, ages and open spots with each program before you plan around it.`)}</p>
        </div>
      </div>
    </div>
    <div class="panel" id="board-empty" hidden>
      <p id="board-empty-text">Search for a program above and pick its days. Or open a school’s page and choose “Add to roster” on any program.</p>
      <div class="actions">${schoolLinks}</div>
    </div>
    <p class="hint" id="board-hint" hidden>${T(`Drag a card by its colored top to move it to another day, or use the day buttons on the card.`)}</p>
    <div class="week" id="week"></div>
    <div class="wkend" id="wkend" hidden></div>
    <div class="share-cta" id="share-cta" hidden>
      <canvas id="share-thumb" width="216" height="270" aria-hidden="true"></canvas>
      <div class="share-cta-text">
        <b>${T(`Looks right? Make it a picture.`)}</b>
        <span>${T(`One card of the week to text to your partner, stick on the fridge or hand to a teacher.`)}</span>
      </div>
      <button type="button" class="btn primary big" id="share-cta-btn">${T(`Share this schedule`)}</button>
    </div>
    <button type="button" class="clear" id="board-promote" hidden>The new term has started: make this the current roster</button>
    <p class="hint" id="board-status" aria-live="polite"></p>
    <div class="board-tools" id="board-tools" hidden><button type="button" class="clear" id="board-clear">Clear this roster</button></div>
    </div>
  <div data-pane="cost" style="display:contents">
  <section class="section costbox" id="board-cost" hidden>
    <h2>${T(`What this roster costs`)}</h2>
    <p class="cost-total" id="cost-total"></p>
    <p id="cost-month"></p>
    <ul class="cost-lines" id="cost-lines"></ul>
    <p class="cost-family" id="cost-family" hidden></p>
    <p class="hint">${T(`An estimate from each program’s published prices, for half a school year: 18 weeks of school, or five monthly bills. It leaves out registration fees, deposits, materials, sibling discounts, subsidies and financial aid. If you know what you’ll pay, add it to any line; it stays on this device. Confirm the price with each program before you budget on it.`)}</p>
  </section>
  </div>
  <div data-pane="card" style="display:contents">
  <section class="section card-maker" id="card-maker" hidden>
    <h2 tabindex="-1">${T(`Make it a card`)}</h2>
    <p>${T(`One picture of the week to text, print, or hand to your child’s teacher, so they know where your child goes each day and who they are.`)}</p>
    <div class="card-grid">
      <div class="card-fields">
        <div class="field">
          <label for="card-teacher">${T(`Who it’s for (optional)`)}</label>
          <input id="card-teacher" type="text" maxlength="40" placeholder="Ms. Rivera, Room 12" autocomplete="off">
        </div>
        <div class="field">
          <label for="card-note">${T(`A note (optional)`)}</label>
          <input id="card-note" type="text" maxlength="110" placeholder="Grandma picks up on Fridays." autocomplete="off">
        </div>
        <div class="field">
          <label for="card-photo">${T(`Your child’s photo (optional)`)}</label>
          <input id="card-photo" type="file" accept="image/*">
          <span class="hint">${T(`The photo never leaves this device. The card is made here in your browser, nothing is uploaded, and the photo isn’t saved.`)}</span>
          <button type="button" class="clear" id="card-photo-clear" hidden>Remove the photo</button>
        </div>
        <div class="actions">
          <button type="button" class="btn primary" id="card-share" hidden>Share the card</button>
          <button type="button" class="btn" id="card-copy-pic" hidden>Copy picture</button>
          <button type="button" class="btn" id="card-save">Save as image</button>
          <button type="button" class="btn" id="card-print">Print</button>
        </div>
        <p class="hint" id="card-status" aria-live="polite"></p>
        <p class="hint">${T(`To email it to a teacher, share or save the card, then attach it to a message from your own email.`)}</p>
        ${GROUPS ? `<div class="card-next" id="card-next" data-edit-reveal="Shown once someone has shared, saved, copied or printed a card:" hidden>
          <b>${T(`Want to keep this week too?`)}</b>
          <span>${T(`Save it to a free account so it’s on your phone and your computer, or share it with someone who signs in to see it.`)}</span>
          <a class="btn primary" href="#keep" data-go-view="keep">${T(`Save or share this week`)}</a>
        </div>` : ''}
      </div>
      <div class="card-preview"><canvas id="card-canvas" width="1080" height="1350" role="img" aria-label="Preview of the week card"></canvas></div>
    </div>
  </section>
  </div>
  ${GROUPS ? `<div data-pane="keep" style="display:contents">
  <section class="section group-share" id="group-share" ${groupsAttrs(1)} hidden></section>
  </div>` : ''}
  <section class="section rv-nudge" id="rv-nudge" data-rv-place="week" data-review="${link('review/', 1)}" aria-live="polite" hidden></section>
  </section>
  ${rvNames()}
  ${nextOff(1).replace(T(`Days off this year, and who’s open`), T(`Plan the days off too`))}
  ${ALERTS ? `<p class="hint alerts-line">${T(`Want next term’s sign-up dates before they open?`)} <a href="${link(alertsPath, 1)}">${T(`Get the dates by email.`)}</a></p>` : ''}
  </div>
  <script type="application/json" id="pas-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
</div>`;
  return layout({ title: 'Build your week', description: `Put together a Monday to Friday after-school roster for each child from ${cfg.siteName} listings and turn it into a card to share.`, pathName: 'board/', depth: 1, current: 'board/', hero, body, next: GATE ? 'board' : '',
    // An old shared-roster link carries a child's first name after the #. Those links are retired, but one may still be
    // opened. This runs before any analytics loads: it notes that one arrived and takes it out of the address.
    scripts: GROUPS ? groupsScript(1) : '',
    first: `<script>(function(){var h=location.hash;if(!/(^#|&)(mon|tue|wed|thu|fri)=/.test(h))return;window.__pasShared=h;try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}})();</script>\n` });
}

// The names of the programs that can be reviewed, for the pages that ask "has your family been to ...?".
const rvNames = () => `<script type="application/json" id="rv-names">${JSON.stringify(Object.fromEntries(programs.map(p => [p.id, p.name]))).replace(/</g, '\\u003c')}</script>`;
function reviewPage() {
  const progOpts = [...programs].sort((a, b) => a.name.localeCompare(b.name)).map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
  const schoolOpts = [...schools].sort((a, b) => a.shortName.localeCompare(b.shortName)).map(s => `<option value="${esc(s.id)}">${esc(s.shortName)}</option>`).join('');
  const hero = `    <h1>${T(`How did it go?`)}</h1>
    <p class="lede">${T(`A first-hand note from one family helps the next one choose. Every review is checked before it’s posted.`)}</p>`;
  const body = `<div class="suggest">
  <form class="form panel" method="post" action="send.php" id="review-form" data-clarity-mask="true"${GROUPS && !PREVIEW ? ` data-api="${link('groups/api.php', 1)}" data-thanks="${link('review/thanks/', 1)}"` : ''}>
    <div class="pair">
      <div class="field">
        <label for="r-program">${T(`Which program?`)}</label>
        <select id="r-program" name="program" required>${progOpts}</select>
      </div>
      <div class="field">
        <label for="r-school">${T(`Your child’s school`)}</label>
        <select id="r-school" name="school" required>${schoolOpts}</select>
      </div>
    </div>
    <fieldset class="field chips">
      <legend>${T(`Your rating`)}</legend>
      <div class="chip-row">${[5, 4, 3, 2, 1].map((n, i) => `<label class="chip"><input type="radio" name="stars" value="${n}"${i === 0 ? ' required' : ''}><span>${n} ${n === 1 ? 'star' : 'stars'}</span></label>`).join('')}</div>
    </fieldset>
    <div class="field">
      <label for="r-comment">${T(`Your review`)}</label>
      <span class="hint">${T(`What was pickup like? Homework help? Would you sign up again?`)}</span>
      <textarea id="r-comment" name="comment" minlength="20" maxlength="1200" required></textarea>
    </div>
    <div class="pair">
      <div class="field">
        <label for="r-name">${T(`Your first name`)}</label>
        <input id="r-name" name="name" type="text" maxlength="40" autocomplete="given-name" required>
        <span class="hint">${T(`Shown with your review.`)}</span>
      </div>
      <div class="field">
        <label for="r-email">${T(`Your email`)}</label>
        <input id="r-email" name="email" type="email" maxlength="150" autocomplete="email" required>
        <span class="hint" id="rv-email-hint">${GROUPS ? T(`Never shown. We email you a 6-digit code to confirm it’s yours, which also makes your free account.`) : T(`Never shown. Only used if we need to confirm something.`)} <a href="${link('privacy/', 1)}">${T(`How we handle it.`)}</a></span>
      </div>
    </div>
    <fieldset class="field rv-kid" id="rv-kid" hidden>
      <legend>${T(`In your child’s words`)}</legend>
      <span class="hint">${T(`Your child said it, you’re typing it. It’s shown as a kid’s review, with your child’s first name and grade, or just the grade.`)}</span>
      <input type="hidden" name="kid" id="r-kid" value="">
      <div class="pair">
        <div class="field">
          <label for="r-kidname">${T(`Child’s first name`)}</label>
          <input id="r-kidname" name="kidname" type="text" maxlength="20" autocomplete="off">
        </div>
        <div class="field">
          <label for="r-kidgrade">${T(`Grade`)}</label>
          <select id="r-kidgrade" name="kidgrade"><option value="">${T(`Choose`)}</option>${GRADES.map(g => `<option value="${g}">${esc(gradeWord(g))}</option>`).join('')}</select>
        </div>
      </div>
      <label class="check"><input type="checkbox" name="kidshow" value="yes" checked><span>${T(`Show the first name with the review (otherwise it says “a 2nd grader”).`)}</span></label>
    </fieldset>
    <p class="hint rv-kid-switch"><button type="button" class="linklike" id="rv-kid-on">${T(`Writing down what your kid said instead?`)}</button><button type="button" class="linklike" id="rv-kid-off" hidden>${T(`Back to a parent’s review`)}</button></p>
    <label class="check"><input type="checkbox" name="firsthand" value="yes" required><span class="rv-first-parent">${T(`This is my own experience as a parent or caregiver.`)}</span><span class="rv-first-kid" hidden>${T(`These are my own child’s words, and I’m their parent or caregiver.`)}</span></label>
    <div class="hp" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden">
      <label for="r-company">Leave this blank</label>
      <input id="r-company" name="company" type="text" tabindex="-1" autocomplete="off">
    </div>
    ${GROUPS ? `<div class="field rv-code" id="rv-code" hidden>
      <label for="r-code">${T(`The 6-digit code we just emailed you`)}</label>
      <span class="hint" id="rv-code-to"></span>
      <input id="r-code" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="7" pattern="[0-9 ]{6,7}">
    </div>
    <p class="g-status" id="rv-status" aria-live="polite"></p>` : ''}
    <div><button class="btn primary big" type="submit" id="rv-send">${T(`Send review`)}</button></div>
  </form>
  <aside class="next">
    <h2>${T(`House rules`)}</h2>
    <ul class="rules">
      <li>${T(`First-hand only. Write about what your own family experienced.`)}</li>
      <li>${T(`Be specific and fair. Details help more than adjectives.`)}</li>
      <li>${T(`No names of other children or of individual staff.`)}</li>
      <li>${T(`Programs can’t review themselves.`)}</li>${GROUPS ? `
      <li>${T(`One review per program from each account.`)}</li>` : ''}
    </ul>
    <p class="hint">${T(`Reviews show your first name and school, and appear after they’ve been checked. A review that names someone, makes an accusation, or has contact details or links in it is read by a person first. Nobody pays to have a review posted or removed.`)}${REVIEW_POLICY_LIVE ? ` <a href="${link('review-policy/', 1)}">${T(`How reviews work.`)}</a>` : ''}</p>
  </aside>
</div>`;
  return layout({ title: 'Write a review', description: `Share a first-hand review of an after-school program listed on ${cfg.siteName}.`, pathName: 'review/', depth: 1, current: null, hero, body, showStreet: 'parked' });
}

// How reviews work: what is allowed, how a program answers, how a review comes down (scaling plan, Phase 6). Written
// for a lawyer's read first: until "reviewPolicyLive": true in site.config.json it carries a draft line, is kept out of
// search engines and the sitemap, and nothing links to it. Then the review form links to it and it is listed.
const REVIEW_POLICY_LIVE = cfg.reviewPolicyLive === true;
function reviewPolicyPage() {
  const mail = cfg.contactEmail ? `<a href="mailto:${esc(cfg.contactEmail)}">${esc(cfg.contactEmail)}</a>` : T(`us`);
  const hero = `    <h1>${T(`How reviews work`)}</h1>
    <p class="lede">${T(`Reviews on {site} are written by parents and caregivers about their own family’s experience. Here is what is allowed, how they’re checked, and how one comes down.`, { site: cfg.siteName })}</p>`;
  const body = `<div class="prose">
  ${REVIEW_POLICY_LIVE ? '' : `<p class="flag"><b>Draft for review.</b> Nothing on the site links to this page yet, and it hasn’t been checked by a lawyer.</p>`}
  <h2>${T(`Who can write one`)}</h2>
  <ul>
    <li>${T(`A parent or caregiver, about a program their own child went to. A review can also be in a child’s own words, typed by their parent.`)}</li>
    <li>${T(`Each review comes from an account whose email address has been confirmed with a code. One review per program from each account.`)}</li>
    <li>${T(`The people who run a program, and people at another program, can’t review it.`)}</li>
  </ul>
  <h2>${T(`What’s allowed`)}</h2>
  <ul>
    <li>${T(`What your family experienced: pickup, the activities, homework help, how your child got on, whether you’d sign up again.`)}</li>
    <li>${T(`Fair criticism. A low rating is welcome when it’s first-hand.`)}</li>
  </ul>
  <h2>${T(`What isn’t`)}</h2>
  <ul>
    <li>${T(`Names of other children or of individual staff.`)}</li>
    <li>${T(`Contact details or links.`)}</li>
    <li>${T(`Strong language.`)}</li>
    <li>${T(`Accusations of a crime, abuse, unsafe conditions, discrimination or a licensing problem. A review isn’t the place for these: tell the program and the proper authorities, and write to us at {mail}.`, { mail })}</li>
    <li>${T(`Anything written for someone else, paid for, or offered in exchange for something.`)}</li>
  </ul>
  <h2>${T(`How reviews are checked`)}</h2>
  <ul>
    <li>${T(`Every review is checked against these rules before it goes up. One that may break a rule, or comes from an account that may not be first-hand, is read by a person first.`)}</li>
    <li>${T(`Ratings and words are published as written, or not at all. We don’t edit reviews.`)}</li>
    <li>${T(`Nobody pays to have a review posted, hidden or removed, and a program’s premium listing has no say over its reviews.`)}</li>
  </ul>
  <h2>${T(`How a program answers`)}</h2>
  <ul>
    <li>${T(`A program that has claimed its listing is told when a new review of it is published.`)}</li>
    <li>${T(`A program can’t remove or change a review. If it thinks one breaks these rules, or isn’t about its program, it can write to us at {mail}, and we’ll look at the review against these rules.`, { mail })}</li>
  </ul>
  <h2>${T(`How a review comes down`)}</h2>
  <ul>
    <li>${T(`You can ask for your own review to be changed or taken down at any time: reply to the email we sent when it went up, or write to {mail}.`, { mail })}</li>
    <li>${T(`We take down a review that breaks these rules, including after it has been published.`)}</li>
    <li>${T(`Deleting your account doesn’t take your review down by itself. Ask us and we will.`)}</li>
  </ul>
</div>`;
  return layout({ title: 'How reviews work', description: `What a review on ${cfg.siteName} can say, how reviews are checked, and how one comes down.`, pathName: 'review-policy/', depth: 1, current: null, hero, body, noindex: !REVIEW_POLICY_LIVE });
}

function reviewThanksPage() {
  const hero = `    <h1>${T(`Thank you. It’s in.`)}</h1>
    <p class="lede">${GROUPS ? T(`Your review will appear once it’s been checked, usually within a day. We’ll email you when it’s up.`) : T(`Your review will appear once it’s been read.`)} <a href="${link('', 2)}">${T(`Back to the schools.`)}</a></p>`;
  const body = `<section class="section rv-more" id="rv-more" data-review="${link('review/', 2)}" hidden></section>
${rvNames()}`;
  return layout({ title: 'Thanks for your review', description: 'Your review was sent.', pathName: 'review/thanks/', depth: 2, current: null, hero, body, showStreet: 'parked', noindex: true });
}

// Review form handler. With accounts on (scaling plan, Phase 6), a review is sent from the page itself, which confirms
// the address with an emailed code and stores the review (groups/api.php, review_add): this file only answers a
// browser without JavaScript, and emails nothing. Without accounts, it emails the review with a ready-to-paste entry for
// data/reviews.json, as before.
function reviewNoScriptPhp() {
  return `<?php
// Answers the "Write a review" form when it arrives without JavaScript. Generated by build.mjs; edit it there.
// Reviews are sent from the page, which confirms the reviewer's email address with a code and stores the review.
http_response_code(400);
header('Content-Type: text/html; charset=utf-8');
echo '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Not sent</title><link rel="stylesheet" href="../assets/site.css${CSS_V}"></head><body><main class="wrap"><h1>That did not send</h1><p>Reviews are sent from the page with JavaScript on, so we can confirm your email address with a code. Please turn JavaScript on, or try another browser, and send it again.</p><p><a href="./">Back to the form</a></p></main></body></html>';
exit;
`;
}
function reviewPhp() {
  if (GROUPS) return reviewNoScriptPhp();
  const phpList = arr => 'array(' + arr.map(x => JSON.stringify(x)).join(', ') + ')';
  return `<?php
// Receives the "Write a review" form. Generated by build.mjs; edit it there.
${mailerPhp()}
$TO = ${JSON.stringify(cfg.contactEmail)};
$SITE = ${JSON.stringify(cfg.siteName)};
$PROGRAMS = ${phpList(programs.map(p => p.id))};
$SCHOOLS = ${phpList(schools.map(s => s.id))};
$GRADES = ${phpList(GRADES)};

function fail($msg, $code) {
  http_response_code($code);
  header('Content-Type: text/html; charset=utf-8');
  echo '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Not sent</title><link rel="stylesheet" href="../assets/site.css${CSS_V}"></head><body><main class="wrap"><h1>That did not send</h1><p>' . htmlspecialchars($msg, ENT_QUOTES, 'UTF-8') . '</p><p><a href="javascript:history.back()">Go back to the form</a></p></main></body></html>';
  exit;
}
function field($key, $max) {
  $v = (isset($_POST[$key]) && is_string($_POST[$key])) ? trim($_POST[$key]) : '';
  $v = str_replace(chr(0), '', $v);
  return function_exists('mb_substr') ? mb_substr($v, 0, $max, 'UTF-8') : substr($v, 0, $max);
}
function one_line($v) {
  return trim(preg_replace('/[\\r\\n\\t]+/', ' ', $v));
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
  header('Location: ./', true, 303);
  exit;
}
// A hidden field people never see. If it is filled in, a bot did it: act as if it worked.
if (field('company', 200) !== '') {
  header('Location: thanks/', true, 303);
  exit;
}

$program = one_line(field('program', 80));
$school = one_line(field('school', 40));
$stars = (int) field('stars', 2);
$name = one_line(field('name', 40));
$email = one_line(field('email', 150));
$comment = field('comment', 1200);

if (!in_array($program, $PROGRAMS, true) || !in_array($school, $SCHOOLS, true)) {
  fail('Please choose the program and school from the lists.', 400);
}
if ($stars < 1 || $stars > 5) {
  fail('Please choose a rating from 1 to 5 stars.', 400);
}
if (strlen($comment) < 20) {
  fail('Please write a sentence or two so other families know what to expect.', 400);
}
if ($name === '') {
  fail('Please add your first name. It is shown with your review.', 400);
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
  fail('Please add a working email address. It is never shown.', 400);
}
if (field('firsthand', 5) !== 'yes') {
  fail('Please confirm this is your own experience.', 400);
}
// In a child's words: the grade is needed, the first name only when the parent chose to show it.
$kid = null;
if (field('kid', 5) === 'yes') {
  $grade = one_line(field('kidgrade', 4));
  if (!in_array($grade, $GRADES, true)) {
    fail('Please choose your child’s grade.', 400);
  }
  $kid = array('grade' => $grade);
  $kidName = one_line(field('kidname', 20));
  if (field('kidshow', 5) === 'yes' && $kidName !== '' && preg_match('/^[\\p{L}\\p{M}][\\p{L}\\p{M} \\'’.-]{0,19}$/u', $kidName)) {
    $kid['name'] = $kidName;
  }
}
if (substr_count(strtolower($comment), 'http') > 1) {
  fail('Reviews cannot include links. Please remove them and try again.', 400);
}

$record = array(
  'programId' => $program,
  'school' => $school,
  'name' => $name,
  'stars' => $stars,
  'comment' => trim(preg_replace('/\\s+/', ' ', $comment)),
  'date' => date('Y-m-d'),
);
if ($kid !== null) {
  $record['kid'] = $kid;
}
$entry = json_encode($record, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

$body = ($kid !== null ? "New review IN A KID'S WORDS (" . (isset($kid['name']) ? $kid['name'] . ', ' : 'name not shown, ') . 'grade ' . $kid['grade'] . "), waiting for your approval.\\n\\n" : "New review, waiting for your approval.\\n\\n")
  . "Program: $program\\n"
  . "School: $school\\n"
  . "Stars: $stars\\n"
  . "From: $name <$email>\\n\\n"
  . "$comment\\n\\n"
  . "To publish it, add this entry to data/reviews.json (inside the square brackets, with a comma between entries):\\n\\n"
  . "$entry\\n";

$subject = one_line("[$SITE] Review: $program ($stars stars)");
$headers = array(
  'From: ' . $SITE . ' <' . $TO . '>',
  'Reply-To: ' . $email,
  'MIME-Version: 1.0',
  'Content-Type: text/plain; charset=UTF-8',
  'X-PAS-Kind: review',
);

$sent = pas_postmark($SITE, $TO, $TO, $subject, $body, '', isset($email) ? (string) $email : '', 'review') === 1 || @mail($TO, '=?UTF-8?B?' . base64_encode($subject) . '?=', $body, implode("\\r\\n", $headers));
$log = dirname($_SERVER['DOCUMENT_ROOT']) . '/phillyafterschool-reviews.log';
$saved = @file_put_contents($log, date('c') . ($sent ? ' (emailed)' : ' (EMAIL FAILED)') . "\\n" . $body . "----\\n", FILE_APPEND | LOCK_EX);

if (!$sent && $saved === false) {
  fail('Something went wrong on our side. Please email ' . $TO . ' instead.', 500);
}
header('Location: thanks/', true, 303);
exit;
`;
}

// ---------- sending mail ----------
// The site's own emails (sign-in codes, invitations, notices) go out through Postmark when "mail": { "postmark": true }
// is set in site.config.json AND the key is on the server; otherwise through the host's own mail, as before. The key is
// a file next to the public folder, phillyafterschool-postmark.key, put there by hand. It is never in this repository.
const POSTMARK = !PREVIEW && (process.env.PAS_POSTMARK ? process.env.PAS_POSTMARK === '1' : !!(cfg.mail && cfg.mail.postmark === true));
const MAILER_ON = String.raw`// ----- sending mail: Postmark when its key is on the server, else the host's own mail. Generated by build.mjs. -----
function pas_mail_key() {
  static $k = null;
  if ($k !== null) return $k;
  $raw = @file_get_contents(dirname((string) $_SERVER['DOCUMENT_ROOT']) . '/phillyafterschool-postmark.key');
  $raw = is_string($raw) ? trim($raw) : '';
  $k = preg_match('/^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$/', $raw) ? $raw : '';
  return $k;
}
function pas_mail_via() { return (pas_mail_key() !== '' && function_exists('curl_init')) ? 'postmark' : 'host'; }
// A count for the day and the service's last answer. Numbers and a code only: never an address or a subject.
function pas_mail_note($how, $result) {
  $file = dirname((string) $_SERVER['DOCUMENT_ROOT']) . '/phillyafterschool-mail.json';
  $d = json_decode((string) @file_get_contents($file), true);
  $day = gmdate('Y-m-d');
  $week = (is_array($d) && isset($d['week']) && is_array($d['week'])) ? $d['week'] : array();
  if (!is_array($d) || !isset($d['day']) || $d['day'] !== $day) $d = array('day' => $day, 'postmark' => 0, 'host' => 0, 'failed' => 0, 'last' => (is_array($d) && isset($d['last']) && is_string($d['last'])) ? $d['last'] : '');
  if ($result === 'ok') $d[$how] = (int) (isset($d[$how]) ? $d[$how] : 0) + 1; else $d['failed'] = (int) (isset($d['failed']) ? $d['failed'] : 0) + 1;
  if ($how === 'postmark') $d['last'] = $result;
  // Sent through Postmark, day by day for the last eight days (the morning summary's cost line).
  if ($how === 'postmark' && $result === 'ok') $week[$day] = (int) (isset($week[$day]) ? $week[$day] : 0) + 1;
  ksort($week); $d['week'] = array_slice($week, -8, 8, true);
  @file_put_contents($file, json_encode($d), LOCK_EX);
}
function pas_mail_state() {
  $d = json_decode((string) @file_get_contents(dirname((string) $_SERVER['DOCUMENT_ROOT']) . '/phillyafterschool-mail.json'), true);
  return array('via' => pas_mail_via(), 'last' => (is_array($d) && isset($d['last']) && is_string($d['last'])) ? $d['last'] : '');
}
// Emails sent through Postmark in the last seven days (UTC days, today included).
function pas_mail_week() {
  $d = json_decode((string) @file_get_contents(dirname((string) $_SERVER['DOCUMENT_ROOT']) . '/phillyafterschool-mail.json'), true);
  $n = 0; $from = gmdate('Y-m-d', time() - 6 * 86400);
  if (is_array($d) && isset($d['week']) && is_array($d['week'])) foreach ($d['week'] as $k => $v) if ((string) $k >= $from) $n += (int) $v;
  return $n;
}
// The header the mailbox script files the site's own notices by (scaling plan, Phase 5): on an email to the site's own
// address, what kind of notice it is. A word from a fixed set, or nothing.
function pas_mail_kind($kind) { return is_string($kind) && preg_match('/^[a-z][a-z-]{1,23}$/', $kind) ? $kind : ''; }
// Gives 1: sent. 0: the service won't send to this address (it bounced before, or the person marked our mail as spam),
// so don't try another way. -1: not sent here, use the host's mail.
function pas_postmark($fromName, $from, $to, $subject, $text, $html = '', $replyTo = '', $kind = '') {
  $key = pas_mail_key();
  if ($key === '' || !function_exists('curl_init')) return -1;
  $base = 'https://api.postmarkapp.com/email';
  if (PHP_SAPI === 'cli-server' && getenv('PAS_TEST_POSTMARK')) $base = (string) getenv('PAS_TEST_POSTMARK');   // the local test server only
  $msg = array(
    'From' => trim(preg_replace('/[<>",;\r\n]+/', '', (string) $fromName)) . ' <' . $from . '>', 'To' => (string) $to, 'Subject' => (string) $subject, 'TextBody' => (string) $text,
    'MessageStream' => 'outbound', 'TrackOpens' => false, 'TrackLinks' => 'None',   // we don't watch who opens or clicks
    'Headers' => array(array('Name' => 'Auto-Submitted', 'Value' => 'auto-generated'), array('Name' => 'X-Auto-Response-Suppress', 'Value' => 'All')),
  );
  if (pas_mail_kind($kind) !== '') $msg['Headers'][] = array('Name' => 'X-PAS-Kind', 'Value' => pas_mail_kind($kind));
  if ((string) $html !== '') $msg['HtmlBody'] = (string) $html;
  if ((string) $replyTo !== '' && filter_var($replyTo, FILTER_VALIDATE_EMAIL) && !preg_match('/[\r\n]/', (string) $replyTo)) $msg['ReplyTo'] = (string) $replyTo;
  $json = json_encode($msg, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
  if (!is_string($json)) return -1;
  $ch = curl_init($base);
  curl_setopt_array($ch, array(CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_TIMEOUT => 8,
    CURLOPT_HTTPHEADER => array('Accept: application/json', 'Content-Type: application/json', 'X-Postmark-Server-Token: ' . $key), CURLOPT_POSTFIELDS => $json));
  $raw = curl_exec($ch);
  $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);
  $r = is_string($raw) ? json_decode($raw, true) : null;
  $err = (is_array($r) && isset($r['ErrorCode'])) ? (int) $r['ErrorCode'] : -1;
  if ($code === 200 && $err === 0) { pas_mail_note('postmark', 'ok'); return 1; }
  pas_mail_note('postmark', $err > 0 ? 'e' . $err : 'http' . $code);
  return $err === 406 ? 0 : -1;
}
`;
const MAILER_OFF = `// ----- sending mail: the host's own mail (Postmark is not switched on in site.config.json). Generated by build.mjs. -----
function pas_mail_via() { return 'host'; }
function pas_mail_note($how, $result) { }
function pas_mail_state() { return array('via' => 'host', 'last' => ''); }
function pas_mail_week() { return -1; }
function pas_mail_kind($kind) { return is_string($kind) && preg_match('/^[a-z][a-z-]{1,23}$/', $kind) ? $kind : ''; }
function pas_postmark($fromName, $from, $to, $subject, $text, $html = '', $replyTo = '', $kind = '') { return -1; }
`;
const mailerPhp = () => (STAGING ? stagingPart('mailer') : POSTMARK ? MAILER_ON : MAILER_OFF);   // a staging copy's mailer puts every email in its outbox
// Some of the API's own functions, as they are in src/server/groups-api.php, for an admin page that needs the same
// answer the API gives (step A2): the emails' layout (paras(), email_html()) for "Send it to me", and push_due(),
// push_note(), push_ahead() and push_feed() for "Tomorrow morning". Each is a top-level function from its "function"
// line to the first line that is only "}", or that one line when the whole function is on it. The build stops if one
// isn't there exactly once, or holds an __T("…") sentence (whose words the API's own build fills in).
function apiFunctionsPhp(names) {
  const src = fs.readFileSync(path.join(ROOT, 'src/server/groups-api.php'), 'utf8');
  return names.map(name => {
    const starts = [...src.matchAll(new RegExp(`^function ${name}\\(`, 'gm'))];
    if (starts.length !== 1) throw new Error(`src/server/groups-api.php: function ${name}() is there ${starts.length} times; an admin page pastes it in (apiFunctionsPhp() in build.mjs)`);
    const line = src.slice(starts[0].index, src.indexOf('\n', starts[0].index));
    const alone = /^function \w+\(.*\}\s*(\/\/.*)?$/.test(line);   // all of it on one line (now(), today_ny())
    const end = alone ? starts[0].index + line.length - 2 : src.indexOf('\n}\n', starts[0].index);
    const fn = src.slice(starts[0].index, end + 2);
    if (end < 0 || fn.includes('__T(') || fn.includes('__EMAIL_ID__')) throw new Error(`src/server/groups-api.php: function ${name}() can’t be pasted into an admin page as it is (apiFunctionsPhp() in build.mjs)`);
    return fn;
  }).join('\n');
}
// The same for the API's own numbers and lists (step A3): each a top-level const written on one line.
function apiConstsPhp(names) {
  const src = fs.readFileSync(path.join(ROOT, 'src/server/groups-api.php'), 'utf8');
  return names.map(name => {
    const found = src.match(new RegExp(`^const ${name} = [^\\n]*?;`, 'gm')) || [];
    if (found.length !== 1) throw new Error(`src/server/groups-api.php: const ${name} is there ${found.length} times; an admin page pastes it in (apiConstsPhp() in build.mjs)`);
    return found[0];
  }).join('\n');
}
// The edit pages that send emails of their own (the claims page and People) count each one as the API's send_mail()
// does (step A2, "Emails out"): one more "sent:<id>" for the day in the accounts database's tally, or "failed:<id>"
// when the mail service or the host refused it. A number, never an address. Counting never gets in the way.
const sentCountPhp = () => String.raw`function sent_count($id, $ok) {
  $db = edit_db();
  if ($db === null || !is_string($id) || !preg_match('/^[a-z0-9-]{1,48}$/', $id)) return;
  try {
    $st = $db->prepare('INSERT INTO tally (k, day, n) VALUES (?, ?, 1) ON CONFLICT(k, day) DO UPDATE SET n = n + 1');
    $st->execute(array(($ok ? 'sent:' : 'failed:') . $id, (new DateTime('now', new DateTimeZone('America/New_York')))->format('Y-m-d')));
  } catch (Exception $e) { /* no tally table yet */ }
}`;

// ---------- a staging copy's server code (step S1 of the master plan; src/server/staging.php, docs/staging.md) ----------
// src/server/staging.php is in parts, each headed "// ===== name =====": the prelude, pasted at the top of every PHP file
// of a staging build (the host check and the outbox); the mailer; the stand-ins for gh() on the edit pages, cl_fetch()
// in the closings code and the API's own functions; and the outbox page. A build without STAGING=1 reads none of it.
const STAGING_PARTS = (() => {
  if (!STAGING) return {};
  const out = {};
  for (const part of fs.readFileSync(path.join(ROOT, 'src/server/staging.php'), 'utf8').split(/^\/\/ ===== /m).slice(1)) {
    const name = part.slice(0, part.indexOf(' ====='));
    out[name] = part.slice(part.indexOf('\n') + 1);
  }
  for (const n of ['prelude', 'mailer', 'gh', 'closures', 'api', 'outbox']) if (!out[n]) throw new Error(`src/server/staging.php has lost its "${n}" part`);
  const host = new URL(cfg.siteUrl).hostname.toLowerCase(), owner = ADMINS[0] || '';
  if (!/^[a-z0-9.-]+$/.test(host)) throw new Error(`site.config.staging.json: siteUrl must be the staging copy's own address (it gave ${cfg.siteUrl})`);
  if (!/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(owner)) throw new Error('site.config.staging.json: "admins" must name a made-up owner, such as owner@example.com');
  out.prelude = out.prelude.replace("'/*HOST*/'", `'${host}'`).replace("'/*OWNER*/'", `'${owner}'`);
  return out;
})();
const stagingPart = name => STAGING_PARTS[name];
// In a staging build, each of these functions is renamed NAME_real and staging's own takes its place, so the live
// build's code is never touched. The build stops if one isn't there exactly once: a renamed function can't slip past.
function stagingSwap(src, names, file) {
  for (const n of names) {
    const re = new RegExp(String.raw`\bfunction ${n}\(`, 'g');
    const found = (src.match(re) || []).length;
    if (found !== 1) throw new Error(`${file}: a staging build swaps ${n}() for the outbox's, and found it ${found} times`);
    src = src.replace(re, `function ${n}_real(`);
  }
  return src;
}
// The bar across the top of every page of a staging copy. No apostrophe and no backslash: it is also put inside PHP's
// own quoted strings (a form's "That did not send" page).
const STAGING_BAR = '<div class="staging-bar" role="note" style="background:#F3C613;color:#0B2140;font-weight:700;font-size:15px;line-height:1.35;text-align:center;padding:8px 14px;border-bottom:3px solid #0B2140">Staging: not the real site. Emails, notifications and changes go to <a href="/outbox/" style="color:inherit;text-decoration:underline">the outbox</a>.</div>';
if (/['\\]/.test(STAGING_BAR)) throw new Error('STAGING_BAR must have no apostrophe and no backslash: it goes inside PHP strings too');
// A staging copy's pages may load nothing from another site, and the browser holds them to it: everything from the
// site's own address, inline scripts and styles (the pages have them), and pictures drawn in the page. A map shows no
// streets there, and Instagram, Klaviyo and Google can't be reached even if a page asked.
const STAGING_CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; media-src 'self'; frame-src 'self'; worker-src 'self'; manifest-src 'self'; form-action 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'self'";
// What a staging build does to each page and PHP file as it is written: the prelude at the top of every PHP file (after
// "declare(strict_types=1);" where a file starts with one), and in every document "Staging:" before its title, noindex
// where it doesn't say so already, and the bar after its <body>. A redirect stub with no <body> shows nothing, so it has
// no bar.
function stagingFile(rel, s) {
  if (rel.endsWith('.php')) {
    if (!s.startsWith('<?php')) throw new Error(`${rel}: a staging build puts its guard at the top of every PHP file, and this one doesn't start with <?php`);
    const d = s.indexOf('declare(strict_types=1);');
    const at = d >= 0 && /^(\s|\/\/[^\n]*)*$/.test(s.slice(5, d)) ? d + 'declare(strict_types=1);'.length : 5;
    s = s.slice(0, at) + '\n' + stagingPart('prelude') + '\n' + s.slice(at);
  }
  return s.replace(/<head>([\s\S]*?)<\/head>/g, (m, inner) => `<head>${inner.replace('<title>', '<title>Staging: ')}${/name="robots"/.test(inner) ? '' : '<meta name="robots" content="noindex">\n'}</head>`)
    .split('<body>').join('<body>\n' + STAGING_BAR);
}

// ---------- edit mode: the page that turns it on, and the handler that receives the edits ----------
// /edit/ and the owner's pages open only for a site admin's account (an address in "admins") or an editor's account
// (one an admin let in). There is no shared password. The build refuses a real build without accounts and admins, so
// every published copy is gated. The preview has no sign-in: it cannot send anything.
const GATED = !PREVIEW && !!GROUPS && ADMINS.length > 0;
// People and permissions (step A1 of the master plan; docs/setup.md, "Site admins"). Owners are the addresses in
// "admins" and can do everything; they change only by a pull request, so a signed-in browser never makes one. Everyone
// else on the team is a row in the editors table with a list of these words, picked on /edit/people/ from a preset and
// ticks. Only the words in OFFERED can be given or count for anything: publish, mail, switches and accounts wait for
// step A5 (a second step at sign-in), and until then only an owner has them. publish-code (step W1) is an owner's alone.
const TEAM_PERMS = [
  { id: 'wording', name: 'Wording', about: 'Edit and publish the site’s wording and the emails’ wording, and leave and close notes on sentences.' },
  { id: 'emails', name: 'Emails', about: 'Open The site’s emails and Emails out.' },
  { id: 'numbers', name: 'Numbers', about: 'Open Site numbers and By school.' },
  { id: 'listings', name: 'Listings', about: 'See every listing’s state: claimed or not, since when, premium or not, and what families asked for. No manager’s name or address, and no buttons.' },
  { id: 'decide', name: 'Decide', about: 'Decide claims, photos, words, offers and queue items, decline a held review, give a listing to an account by hand and make one premium. Sees managers’ names and addresses. Includes Listings.' },
  { id: 'publish', name: 'Publish', about: 'Approve or decline a run’s pull request, Undo, and publish a review.' },
  { id: 'mail', name: 'Mail', about: 'See and answer Mail for you.' },
  { id: 'switches', name: 'Switches', about: 'Turn a switch, and change the autopilot’s mode.' },
  { id: 'accounts', name: 'Accounts', about: 'Look up one account by its address and help it.' },
  // Step W1: approving or declining a code pull request the gate held, and Undo on a code merge. Owners only: it is
  // never in TEAM_OFFERED, and who else may have it is Josh's call (the master plan, area W).
  { id: 'publish-code', name: 'Publish code', about: 'Approve or decline a code pull request on Needs you, and undo a code merge. Owners only.', owners: true },
];
const TEAM_OFFERED = ['wording', 'emails', 'numbers', 'listings', 'decide'];
// The presets, in the order People offers them. "editor" is what an editor could do before step A1, so a row from
// before permissions keeps it and nobody loses anything. The Admin preset comes with step A5.
const TEAM_PRESETS = {
  marketing: { name: 'Marketing', for: 'Social media and marketing', can: ['wording', 'numbers', 'listings'] },
  creative: { name: 'Creative', for: 'Creative direction, editing and copy', can: ['wording', 'emails'] },
  editor: { name: 'Editor', for: 'What an editor could do before people had permissions', can: ['wording', 'emails', 'numbers', 'decide'] },
};
const TEAM_LIMIT = 25;
// Every page under /edit/, in the order the Admin menu and the admin home list them, with the permissions that open it
// (any one of them). An empty list: anyone on the team. null: owners only. The server checks these on every request;
// the menu only draws the doors (src/site.js has the same list of names).
const TEAM_PAGES = [
  ['edit/home/', 'Admin home', []],
  ['edit/needs/', 'Needs you', ['decide', 'publish', 'mail']],
  ['edit/stats/', 'Site numbers', ['numbers']],
  ['edit/stats/schools/', 'By school', ['numbers']],   // step P9a: counts for each school, and where new accounts came from
  ['edit/switches/', 'Switches', []],
  ['edit/listings/', 'Listings', ['listings']],   // step A3: names, addresses, what a manager wrote and every button need decide
  ['edit/claims/', 'Claims', ['listings']],
  ...(GROUPS && GROUPS.premium !== 'off' ? [['edit/premium/', 'Premium listings', ['listings']]] : []),
  ['edit/updates/', 'Updates to approve', ['listings']],
  ['edit/requests/', 'Families asking', ['listings']],
  ['edit/queue/', 'The queue', ['decide']],
  ['edit/autopilot/', 'What the autopilot merged', ['decide', 'publish']],
  ['edit/closures/', 'School closings', ['decide', 'publish']],   // step P8: taking an alert back and the dry run need publish
  ['edit/', 'Edit the site’s wording', ['wording']],
  ['edit/emails/', 'The site’s emails', ['emails']],
  ['edit/sent/', 'Emails out', ['emails']],   // step A2: what went out, by which sender
  ['edit/people/', 'People', null],
];
const TEAM_CONF = { offered: TEAM_OFFERED, presets: Object.fromEntries(Object.entries(TEAM_PRESETS).map(([k, v]) => [k, { name: v.name, can: v.can }])), pages: TEAM_PAGES, limit: TEAM_LIMIT };
// Where each admin page's door is drawn (step A10 of the master plan; docs/setup.md, "Site admins"): the side menu's
// groups, in order, and the admin home's headings, which read the same table. It is a table of its own because
// TEAM_PAGES says who gets in, and where a door is drawn is a different question: moving a page to another group
// changes nobody's access. The first group has no heading. A page this build leaves out (Premium listings, with premium
// off) is skipped. A step that adds an admin page gives it a row in TEAM_PAGES and a place here.
const TEAM_GROUPS = [
  ['', ['edit/home/']],
  ['To do', ['edit/needs/', 'edit/claims/', 'edit/updates/', 'edit/queue/']],
  ['Listings', ['edit/listings/', 'edit/premium/', 'edit/requests/']],
  ['Words and emails', ['edit/', 'edit/emails/', 'edit/sent/']],
  ['Numbers', ['edit/stats/', 'edit/stats/schools/']],
  ['Running the site', ['edit/autopilot/', 'edit/closures/', 'edit/switches/']],
  ['People', ['edit/people/']],
];
// Every admin page has exactly one place: the build stops on one in no group, or in two.
for (const [to, name] of TEAM_PAGES) {
  const n = TEAM_GROUPS.filter(([, list]) => list.includes(to)).length;
  if (n !== 1) throw new Error(`The admin page ${to} (${name}) is in ${n ? n + ' groups' : 'no group'} in TEAM_GROUPS (build.mjs). Give it one place in the side menu.`);
}
// The groups as this build has them: each group's heading and its pages (address, name), leaving out pages the build
// doesn't make and groups left empty by that.
const teamGroups = () => TEAM_GROUPS.map(([name, list]) => [name, list.map(to => TEAM_PAGES.find(p => p[0] === to)).filter(Boolean).map(p => [p[0], p[1]])]).filter(([, ps]) => ps.length);
// Shared by the edit page, the numbers page and the handler. edit_key() signs the forms on the owner's pages (claims,
// queue). The key is made on the server the first time it is needed and kept outside the public folder. (It must
// never be worked out from this repository alone: the repository is public, and a key anyone can compute is a form
// anyone can forge.)
function editAuthPhp() {
  return `$EDIT_ADMINS = json_decode('${JSON.stringify(GROUPS ? ADMINS : [])}', true);
$EDIT_TEAM = json_decode('${JSON.stringify(TEAM_CONF).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}', true);
header('Cache-Control: no-store, private');
header('X-Robots-Tag: noindex');
function edit_key() {
  static $k = null;
  if ($k !== null) return $k;
  $file = dirname($_SERVER['DOCUMENT_ROOT']) . '/phillyafterschool-edit.key';
  $raw = @file_get_contents($file);
  if ($raw === false || strlen(trim($raw)) !== 64) {
    $raw = bin2hex(random_bytes(32));
    if (@file_put_contents($file, $raw, LOCK_EX) === false) { http_response_code(503); exit('Signing in is not available right now.'); }
    @chmod($file, 0600);
    $raw = (string) @file_get_contents($file);   // if two requests raced, both read back the same key
  }
  $k = hash_hmac('sha256', 'edit-pages', trim($raw));
  return $k;
}
// The accounts database (the same file the groups API keeps), or null when there isn't one yet. With $create, the
// two tables these pages add are made: the editors an admin lets in by their account, and the notes left on sentences.
function edit_db($create = false) {
  static $db = null, $made = false;
  if ($db === null) {
    $file = dirname($_SERVER['DOCUMENT_ROOT']) . '/phillyafterschool-data/groups.sqlite';
    if (!is_file($file)) return null;
    try {
      $db = new PDO('sqlite:' . $file);
      $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
      $db->exec('PRAGMA busy_timeout=3000');
    } catch (Exception $e) { $db = null; return null; }
  }
  if ($create && !$made) {
    $made = true;
    try {
      $db->exec("CREATE TABLE IF NOT EXISTS editors (email TEXT PRIMARY KEY, name TEXT NOT NULL, added INTEGER NOT NULL, added_by TEXT NOT NULL DEFAULT '', can TEXT NOT NULL DEFAULT '', preset TEXT NOT NULL DEFAULT '')");
      // Step A1: what each person can do. A row from before then gets the Editor preset, which is what it could do.
      $cols = array(); foreach ($db->query('PRAGMA table_info(editors)') as $c) $cols[] = $c['name'];
      if (!in_array('can', $cols, true)) $db->exec("ALTER TABLE editors ADD COLUMN can TEXT NOT NULL DEFAULT ''");
      if (!in_array('preset', $cols, true)) $db->exec("ALTER TABLE editors ADD COLUMN preset TEXT NOT NULL DEFAULT ''");
      $st = $db->prepare("UPDATE editors SET preset = 'editor', can = ? WHERE preset = '' AND can = ''");
      $st->execute(array(implode(',', $GLOBALS['EDIT_TEAM']['presets']['editor']['can'])));
      $db->exec("CREATE TABLE IF NOT EXISTS copy_notes (id INTEGER PRIMARY KEY AUTOINCREMENT, copy_id TEXT NOT NULL, page TEXT NOT NULL DEFAULT '', sentence TEXT NOT NULL DEFAULT '', note TEXT NOT NULL, by_name TEXT NOT NULL DEFAULT '', by_email TEXT NOT NULL DEFAULT '', for_email TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL, sent INTEGER NOT NULL DEFAULT 0, done INTEGER NOT NULL DEFAULT 0, done_by TEXT NOT NULL DEFAULT '', done_how TEXT NOT NULL DEFAULT '')");
    } catch (Exception $e) { /* read-only database: notes stay off */ }
  }
  return $db;
}
// The account the visitor is signed in to on the site (a code by email, or Google), as the accounts database has it:
// its address and first name, or null.
function edit_account() {
  static $acct = false;
  if ($acct !== false) return $acct;
  $acct = null;
  $sid = (isset($_COOKIE['pas_s']) && is_string($_COOKIE['pas_s'])) ? $_COOKIE['pas_s'] : '';
  if (!preg_match('/^[A-Za-z0-9_-]{40,50}$/', $sid)) return $acct;
  $db = edit_db();
  if ($db === null) return $acct;
  try {
    $st = $db->prepare('SELECT u.email, u.first, u.name FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.sid_hash = ? AND s.expires > ?');
    $st->execute(array(hash('sha256', $sid), time()));
    $row = $st->fetch(PDO::FETCH_ASSOC);
    if (!$row) return $acct;
    $email = strtolower(trim((string) $row['email']));
    if ($email === '') return $acct;
    $first = trim((string) $row['first']);
    if ($first === '') $first = trim(strtok((string) $row['name'], ' '));
    $acct = array('email' => $email, 'name' => $first);
  } catch (Exception $e) { $acct = null; }
  return $acct;
}
// An account on the site whose address is on the admins list (site.config.json) opens these pages too. It gives the
// address, or '' when the visitor isn't signed in to such an account.
function edit_admin() {
  global $EDIT_ADMINS;
  if (!is_array($EDIT_ADMINS) || !$EDIT_ADMINS) return '';
  $a = edit_account();
  return $a !== null && in_array($a['email'], $EDIT_ADMINS, true) ? $a['email'] : '';
}
// What a row of the editors table lets that person do (step A1): the permission words it lists, keeping only the ones
// that can be given yet. A row from before permissions (no preset, nothing listed) has the Editor preset.
function edit_row_can($row) {
  global $EDIT_TEAM;
  $preset = isset($row['preset']) ? (string) $row['preset'] : '';
  $can = isset($row['can']) ? (string) $row['can'] : '';
  if ($preset === '' && $can === '') return $EDIT_TEAM['presets']['editor']['can'];
  return array_values(array_intersect($EDIT_TEAM['offered'], array_filter(explode(',', $can))));
}
// An account an owner has put on the team (the editors table, kept from /edit/people/): its name, address, preset and
// what it can do, or null. Read once a request, so a person who is removed loses every page on their next one.
function edit_editor() {
  static $who = false;
  if ($who !== false) return $who;
  $who = null;
  $a = edit_account();
  if ($a === null) return $who;
  $db = edit_db();
  if ($db === null) return $who;
  try {
    $st = $db->prepare('SELECT * FROM editors WHERE email = ?');
    $st->execute(array($a['email']));
    $row = $st->fetch(PDO::FETCH_ASSOC);
    if ($row) $who = array('name' => (string) $row['name'], 'email' => (string) $row['email'], 'preset' => isset($row['preset']) && $row['preset'] !== '' ? (string) $row['preset'] : 'editor', 'can' => edit_row_can($row));
  } catch (Exception $e) { $who = null; }   // no editors table yet
  return $who;
}
// Signed in to the site as an owner or someone on the team. Nothing else opens these pages.
function edit_signed_in() {
  return edit_admin() !== '' || edit_editor() !== null;
}
// An owner: an address on "admins" in site.config.json. Owners can do everything, and only a pull request makes one.
function edit_owner() { return edit_admin() !== ''; }
// Whether the signed-in person may do this (one of the permission words in build.mjs's TEAM_PERMS): yes for an owner,
// otherwise what their row lists. Decide counts as Listings too. Every page and every button asks this on the server,
// whatever the menu showed.
function edit_can($what) {
  if (edit_owner()) return true;
  $ed = edit_editor();
  if ($ed === null) return false;
  if (in_array($what, $ed['can'], true)) return true;
  return $what === 'listings' && in_array('decide', $ed['can'], true);
}
// Any one of these (an empty list: anyone on the team; null: owners only).
function edit_can_any($what) {
  if ($what === null) return edit_owner();
  if (!$what) return edit_signed_in();
  foreach ($what as $w) if (edit_can($w)) return true;
  return false;
}
// The pages under /edit/ this person can open, as array(address under the site, name), in the menu's order.
function edit_pages() {
  global $EDIT_TEAM;
  $out = array();
  foreach ($EDIT_TEAM['pages'] as $p) if (edit_can_any($p[2])) $out[] = array($p[0], $p[1]);
  return $out;
}
// The top of every page: a stranger goes to the sign-in, and someone on the team without the permission goes to the
// admin home (whose address, from this page, is $home).
function edit_open($what, $home = '../home/') {
  if (!edit_signed_in()) { header('Location: ../', true, 303); exit; }
  if (!edit_can_any($what)) { header('Location: ' . $home, true, 303); exit; }
}
`;
}

// ---------- the admin's own frame (step A10 of the master plan; docs/setup.md, "Site admins") ----------
// Every page under /edit/ but the sign-in page is built with adminLayout(): a bar across the top, the side menu in
// groups (TEAM_GROUPS) and the page beside it, with no public menu and no footer, the way WordPress keeps its admin
// apart from the site. The side menu is written by the server on each request from edit_pages(), so it lists only the
// pages this person can open and is right the moment the page loads. These helpers sit at the top of each admin page's
// layout. PHP binds a file's top-level functions before it runs it, so the admin home's own code, which comes first,
// calls admin_counts() too. Nothing here decides who gets in: edit_open() and edit_can() do, on every page and button.
function adminFramePhp() {
  const php = v => JSON.stringify(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const on = SWITCHES.filter(switchOn).length;
  return `// The side menu's groups (TEAM_GROUPS in build.mjs): each heading, and its pages as array(address, name).
function admin_groups() {
  return json_decode('${php(teamGroups())}', true);
}
// What the side menu shows beside a page's name, and the admin home on that page's card: one count for each page that
// has one, worked out once a request, only for the pages this person opens. 'n' is the number beside the name ('' for
// none), 'say' the card's line, 'wait' whether it is something waiting. Only counts this server keeps: one that needs
// GitHub (what waits on Needs you) is the admin home's alone, so the frame never waits on another service. Counts,
// never who.
function admin_counts() {
  static $out = null;
  if ($out !== null) return $out;
  $out = array();
  $open = array(); foreach (edit_pages() as $p) $open[$p[0]] = true;
  $db = edit_db();
  $num = function ($sql) use ($db) { if ($db === null) return 0; try { return (int) $db->query($sql)->fetchColumn(); } catch (Exception $e) { return 0; } };
  $put = function ($to, $n, $say, $wait) use (&$out) { $out[$to] = array('n' => $n, 'say' => $say, 'wait' => $wait); };
  if (isset($open['edit/stats/'])) { $n = $num('SELECT COUNT(*) FROM users'); $put('edit/stats/', number_format($n), number_format($n) . ' ' . ($n === 1 ? 'account' : 'accounts') . '.', false); }
  // the switches as this build turned them, the same as the switches page and the admin home's list
  if (isset($open['edit/switches/'])) $put('edit/switches/', '${on} of ${SWITCHES.length}', '${on} of ${SWITCHES.length} on.', false);
  // how many listings are claimed, of all of them (step A3), the hidden test ones left out of both
  if (isset($open['edit/listings/'])) { $n = $num("SELECT COUNT(DISTINCT listing) FROM claims WHERE status = 'ok'${testListings.length ? ` AND listing NOT IN (${testListings.map(p => `'p:${p.id}'`).join(', ')})` : ''}"); $put('edit/listings/', (string) $n, $n . ' of ${programs.length + summerCamps.length} claimed.', false); }
  // listings with premium on now (a row past its end, or unpaid for a week, no longer counts)
  if (isset($open['edit/premium/'])) { $n = $num('SELECT COUNT(*) FROM premium WHERE (ends = 0 OR ends > ' . time() . ') AND (unpaid = 0 OR unpaid > ' . (time() - 7 * 86400) . ')'); $put('edit/premium/', (string) $n, $n . ' ' . ($n === 1 ? 'listing has' : 'listings have') . ' premium on.', false); }
  // what managers sent that waits on Updates to approve: proposed changes, photos and logos, and words, lines and pins
  if (isset($open['edit/updates/'])) { $n = $num("SELECT (SELECT COUNT(*) FROM edits WHERE status = 'new') + (SELECT COUNT(*) FROM photos p JOIN claims c ON c.id = p.claim_id WHERE p.status = 'new' AND c.status = 'ok') + (SELECT COUNT(*) FROM extras e JOIN claims c ON c.id = e.claim_id WHERE e.status = 'new' AND c.status = 'ok')")${EVENTS ? ` + $num("SELECT COUNT(*) FROM events e JOIN claims c ON c.id = e.claim_id WHERE e.state IN ('sent', 'held') AND c.status = 'ok'")` : ''}; $put('edit/updates/', $n ? (string) $n : '', $n ? $n . ' waiting.' : 'Nothing waiting.', true); }
  // asks for pickup at listings nobody has claimed
  if (isset($open['edit/requests/'])) {
    if (!${PICKUP_ASKS ? 'true' : 'false'}) $put('edit/requests/', '', 'Asks are switched off.', true);
    else { $n = $num("SELECT COUNT(*) FROM requests r WHERE r.state = 'open' AND NOT EXISTS (SELECT 1 FROM claims c WHERE c.listing = r.listing AND c.status = 'ok')"); $put('edit/requests/', $n ? (string) $n : '', $n ? $n . ' open ' . ($n === 1 ? 'ask' : 'asks') . ' at listings nobody has claimed.' : 'No ask waiting at an unclaimed listing.', true); }
  }
  // People opens only for owners
  if (isset($open['edit/people/'])) { $n = $num('SELECT COUNT(*) FROM editors'); $put('edit/people/', (string) $n, $n . ' on the team, besides the owners.', false); }
  return $out;
}
// The side menu: each group's heading and the pages this person opens in it, the open page marked, and a count beside
// a page wherever the admin home has one on its card. A group with none of their pages is left out. $here is the open
// page's address; $up is how this page reaches /edit/ ('' from /edit/ itself, '../' from a page under it).
function admin_side($here, $up) {
  $h = function ($v) { return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8'); };
  $open = array(); foreach (edit_pages() as $p) $open[$p[0]] = $p[1];
  $counts = admin_counts();
  $out = '';
  foreach (admin_groups() as $g) {
    $items = '';
    foreach ($g[1] as $p) {
      if (!isset($open[$p[0]])) continue;
      $href = $up . substr($p[0], 5);
      $c = isset($counts[$p[0]]) && $counts[$p[0]]['n'] !== '' ? $counts[$p[0]] : null;
      $items .= '<li><a href="' . $h($href === '' ? './' : $href) . '"' . ($p[0] === $here ? ' aria-current="page"' : '') . '><span class="adm-name">' . $h($open[$p[0]]) . '</span>'
        . ($c ? '<span class="adm-n' . ($c['wait'] ? ' adm-wait' : '') . '" aria-hidden="true">' . $h($c['n']) . '</span><span class="vh">: ' . $h($c['say']) . '</span>' : '') . '</a></li>';
    }
    if ($items === '') continue;
    $out .= '<div class="adm-group">' . ($g[0] !== '' ? '<p class="adm-gh" aria-hidden="true">' . $h($g[0]) . '</p><ul aria-label="' . $h($g[0]) . '">' : '<ul>') . $items . '</ul></div>';
  }
  return $out;
}`;
}
// One admin page in the frame. pathName is its address (edit/ or edit/<page>/), hero its own heading and lede, body the
// page as it was. A build without the sign-in (the preview) has no server, so its menu lists the two pages that build
// makes, written in.
function adminLayout({ title, description, pathName, hero, body, scripts = '' }) {
  const depth = pathName.split('/').filter(Boolean).length;
  const up = '../'.repeat(depth - 1);   // from this page to /edit/ (a page can sit under another: edit/stats/schools/)
  const at = to => (up + to.slice(5)) || './';
  const editCfg = { js: link('assets/edit.js', depth) + EDIT_V, send: PREVIEW ? '' : link('edit/send.php', depth), home: link('edit/', depth), contact: cfg.contactEmail || '' };
  const staticSide = () => teamGroups().map(([name, ps]) => [name, ps.filter(([to]) => to === 'edit/' || to === 'edit/emails/')]).filter(([, ps]) => ps.length)
    .map(([name, ps]) => `<div class="adm-group">${name ? `<p class="adm-gh" aria-hidden="true">${esc(name)}</p><ul aria-label="${esc(name)}">` : '<ul>'}${ps.map(([to, n]) => `<li><a href="${esc(PREVIEW ? link(to, depth) : at(to))}"${to === pathName ? ' aria-current="page"' : ''}><span class="adm-name">${esc(n)}</span></a></li>`).join('')}</ul></div>`).join('');
  const side = GATED ? `<?php echo admin_side('${pathName}', '${up}'); ?>` : staticSide();
  // the pages this account opens, kept in this browser (pas-team) so the public site's one "Admin" link shows for someone
  // on the team; written on every admin page, so a change on People reaches it the moment any admin page is opened
  const teamNote = GATED ? `<?php if (edit_signed_in()) { $pasTeam = array(); foreach (edit_pages() as $pasP) $pasTeam[] = $pasP[0]; if ($pasTeam) echo '<script>try{localStorage.removeItem("pas-admin");localStorage.setItem("pas-team",' . json_encode(implode(',', $pasTeam)) . ')}catch(e){}</script>'; } ?>\n` : '';
  const acct = GATED ? `<a href="${link('profile/', depth)}">My Profile</a><a href="${up}?out=1">Sign out</a>` : '';
  return `${GATED ? `<?php\n${adminFramePhp()}\n?>\n` : ''}<!doctype html>
<html lang="en" class="adm">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(withSiteName(title, cfg.siteName))}</title>
<meta name="description" content="${esc(fitDescription(description))}">
<meta name="robots" content="noindex">
<link rel="icon" href="${link('favicon.svg', depth)}${stamp('src/static/favicon.svg')}" type="image/svg+xml">
<link rel="icon" href="${link('favicon.png', depth)}${stamp('src/static/favicon.png')}" type="image/png" sizes="48x48">
<meta name="color-scheme" content="only light">
<meta name="theme-color" content="#0A3566">
<link rel="preload" href="${link('assets/fonts/atkinson-hyperlegible-latin-400-normal.woff2', depth)}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${link('assets/site.css', depth)}${CSS_V}">
<link rel="stylesheet" href="${link('assets/frame.css', depth)}${stamp('src/frame.css')}">
<link rel="stylesheet" href="${link('assets/admin.css', depth)}${stamp('src/admin.css')}">
</head>
<body>
<script>document.documentElement.className+=' js';document.documentElement.setAttribute('data-quiet','');try{if(localStorage.getItem('pas-in')==='1')document.documentElement.className+=' signed'}catch(e){}</script>
<a class="adm-skip" href="#adm-page">Skip to the page</a>
<header class="adm-top">
  <a class="adm-brand" href="${at('edit/home/')}"><img src="${link('favicon.svg', depth)}${stamp('src/static/favicon.svg')}" alt="${esc(cfg.siteName)}" width="34" height="34"><span>Admin</span></a>
  <details class="adm-menu"><summary>Menu</summary><nav aria-label="Admin pages">${side}</nav></details>
  <nav class="adm-acct" aria-label="The site and your account"><a href="${link('', depth)}">View the site</a>${acct}</nav>
</header>
<div class="adm-frame">
  <nav class="adm-side" aria-label="Admin pages">${side}</nav>
  <main class="adm-main" id="adm-page" tabindex="-1">
    <div class="adm-head">
${hero}
    </div>
${teamNote}${body}
  </main>
</div>
<script src="${link('assets/site.js', depth)}${JS_V}" data-edit="${esc(JSON.stringify(editCfg))}"${GROUPS && !PREVIEW ? ` data-api="${link('groups/api.php', depth)}"` : ''}></script>
${scripts}</body>
</html>
`;
}

function editSignInPage() {
  const hero = `    <h1>Sign in to edit</h1>
    <p class="lede">This page is for the people who look after the site’s wording.</p>`;
  const body = `<div class="signin">
  <div class="panel" id="edit-admin-way">
    <p>Sign in to your account on this site with a site admin’s address or an editor’s address, then come back to this page.</p>
    <p><a class="btn primary big" href="../account/">Sign in to your account</a></p>
    <p class="hint">Signed in already and still seeing this? That account isn’t an admin or an editor. A site admin can add you as an editor from this page.</p>
  </div>
</div>`;
  return layout({ title: 'Sign in', description: 'Sign in to edit the words on this site.', pathName: 'edit/', depth: 1, current: null, hero, body, noindex: true });
}

// The gated edit page: a pointer to the account sign-in for anyone who isn't an admin or an editor, then the edit page.
function editIndexPhp() {
  return `<?php
// The edit page, behind a sign-in. Generated by build.mjs; edit it there.
${editAuthPhp()}
if (isset($_GET['out'])) {
  // The old shared-password cookie, if a browser still holds one: it opens nothing now, so clear it away.
  $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https');
  setcookie('pas_edit', '', array('expires' => time() - 3600, 'path' => '/edit/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Lax'));
  header('Location: ' . (edit_account() !== null ? '../account/#sign-out' : './'), true, 303);   // accounts sign out where every account does
  exit;
}
if (!edit_signed_in()) {
?>
${editSignInPage()}<?php
  exit;
}
if (!edit_can('wording')) { header('Location: home/', true, 303); exit; }   // on the team, without the wording: the admin home
?>
${editPage()}`;
}

// The owner's numbers page, behind the same sign-in as the edit page. Counts only: it never prints a name, an email
// address, a group's name or anything from a child's week.
function editStatsPhp() {
  const hero = `    <h1>Site numbers</h1>
    <p class="lede">Accounts, profiles, shared weeks and groups. Counts only: no names, addresses or weeks are shown here.</p>`;
  const body = `<div class="prose stats">
<?php if (!$have) { ?>
  <div class="panel"><p>Nobody has made an account yet, so there is nothing to count.</p></div>
<?php } else { ?>
  <h2>Right now</h2>
  <div class="stat-grid">
    <?php foreach ($tiles as $tile) { ?><div class="stat"><b><?php echo number_format($tile[0]); ?></b><span><?php echo htmlspecialchars($tile[1], ENT_QUOTES, 'UTF-8'); ?></span><?php if ($tile[2] !== '') { ?><small><?php echo htmlspecialchars($tile[2], ENT_QUOTES, 'UTF-8'); ?></small><?php } ?></div><?php } ?>
  </div>
  <h2>Schools kept in profiles</h2>
  <?php if (!$bySchool) { ?><p class="hint">None yet.</p><?php } else { ?>
  <table class="stat-table"><tbody><?php foreach ($bySchool as $row) { ?><tr><th scope="row"><?php echo htmlspecialchars($row[0], ENT_QUOTES, 'UTF-8'); ?></th><td><?php echo number_format($row[1]); ?></td></tr><?php } ?></tbody></table>
  <?php } ?>
  <h2>What happened, and when</h2>
  <div class="stat-scroll"><table class="stat-table">
    <thead><tr><th scope="col"></th><th scope="col">Today</th><th scope="col">Yesterday</th><th scope="col">Last 7 days</th><th scope="col">Last 30 days</th><th scope="col">Ever</th></tr></thead>
    <tbody>
    <?php foreach ($cols as $key => $label) { ?><tr><th scope="row"><?php echo htmlspecialchars($label, ENT_QUOTES, 'UTF-8'); ?></th><?php foreach (array(1, -1, 7, 30, 0) as $span) { $v = $sum($key, $span); ?><td><?php echo $v ? number_format($v) : '<span class="nil">0</span>'; ?></td><?php } ?></tr><?php } ?>
    </tbody>
  </table></div>
  <h2>Listings, last 30 days</h2>
  <?php if (!$topListings) { ?><p class="hint">Nothing counted yet. A listing appears here once its page has been opened.</p><?php } else { ?>
  <div class="stat-scroll"><table class="stat-table">
    <thead><tr><th scope="col">Listing</th><th scope="col">Opened</th><th scope="col">Clicks to sign up</th><th scope="col">Clicks to its website</th><th scope="col">Put on a plan</th><th scope="col">Asked for emails</th></tr></thead>
    <tbody>
    <?php foreach ($topListings as $row) { ?><tr><th scope="row"><?php echo htmlspecialchars($row[0], ENT_QUOTES, 'UTF-8'); ?><?php if ($row[6]) { ?> <span class="hint">(claimed)</span><?php } ?></th><?php for ($i = 1; $i <= 5; $i++) { ?><td><?php echo $row[$i] ? number_format($row[$i]) : '<span class="nil">0</span>'; ?></td><?php } ?></tr><?php } ?>
    </tbody>
  </table></div>
  <p class="hint">The 40 most-opened listings. Numbers only: nothing about who. A manager sees the same numbers for a listing they have claimed, and their own signed-in visits aren’t counted. Counting began <?php echo htmlspecialchars($hitsSince, ENT_QUOTES, 'UTF-8'); ?>.</p>
  <?php } ?>
  <p class="hint">“Ever” counts everything since accounts began, including accounts and groups that were later deleted. Sign-ins by method and profile saves have been counted since October 6, 2026. Days are Philadelphia days, and “last 7 days” includes today.</p>
<?php } ?>
  <p><a class="btn" href="schools/">Numbers by school</a> ${PICKUP_ASKS ? '<a class="btn" href="../requests/">Families asking</a> ' : ''}<a class="btn" href="../">Back to editing</a> <a class="btn" href="../?out=1">Sign out</a></p>
</div>`;
  const page = adminLayout({ title: 'Site numbers', description: 'Counts of accounts, shared weeks and groups.', pathName: 'edit/stats/', hero, body });
  const names = JSON.stringify(Object.fromEntries(schools.map(s => [s.id, s.shortName]))).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  return `<?php
// The owner's numbers page. Generated by build.mjs; edit it there.
${editAuthPhp()}
edit_open(array('numbers'));
$SCHOOLS = json_decode('${names}', true);
$LISTINGS = json_decode('${JSON.stringify(Object.fromEntries(Object.entries(claimListings()).map(([k, v]) => [k, v.n]))).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}', true);
$topListings = array(); $hitsSince = '';
$file = dirname($_SERVER['DOCUMENT_ROOT']) . '/phillyafterschool-data/groups.sqlite';
$have = is_file($file);
$tiles = array(); $bySchool = array(); $days = array(); $ever = array();
$cols = array('account' => 'New accounts', 'account_parent' => 'New accounts: parents', 'account_manager' => 'New accounts: program managers', 'mgr_month' => 'Monthly emails to managers', 'mgr_review' => 'New-review emails to managers', 'mgr_follow' => 'New-follower emails to managers', 'mgr_ask' => 'Questions emailed to managers about their listing', 'request' => 'Asks for pickup made', 'request_stop' => 'Asks stopped by the family', 'request_answer' => 'Answers to asks from managers', 'request_told' => 'Families told what became of an ask', 'mgr_request' => 'Emails to managers: three families asked', 'mgr_stop' => 'Managers who turned those emails off', 'signin_email' => 'Sign-ins by email', 'signin_google' => 'Sign-ins with Google', 'week_saved' => 'Weeks kept', 'summer_saved' => 'Summers kept', 'daysoff_saved' => 'Days-off plans kept', 'school_saved' => 'Schools kept', 'grades_saved' => 'Grades kept', 'ages_saved' => 'Ages kept', 'kids_saved' => 'Kids kept', 'hood_saved' => 'Neighborhoods kept', 'phone_saved' => 'Phone numbers added for texts', 'follow' => 'Follows started', 'stop_one' => 'Listings stopped from an email', 'stop_all' => 'Everything stopped from an email', 'fav' => 'Favorites saved', 'share' => 'Weeks shared with one person', 'group' => 'Groups started', 'invite' => 'Invitations', 'join' => 'Invitations accepted', 'account_deleted' => 'Accounts deleted', 'email_changed' => 'Email addresses changed', 'claim' => 'Listings claimed', 'space_set' => 'Times a manager said whether there’s space', 'claim_pending' => 'Claims sent for approval', 'claim_mismatch' => 'Claims refused: address didn’t match', 'premium_ask' => 'Premium sign-ups', 'edit_proposed' => 'Changes proposed by program managers', 'photo_sent' => 'Photos sent by program managers', 'push_on' => 'Devices that turned notifications on', 'push_sent' => 'Notifications delivered', 'extra_sent' => 'Words and offer lines sent by program managers', 'ask' => 'Questions sent to programs');
if ($have) {
  try {
    $db = new PDO('sqlite:' . $file);
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $db->exec('PRAGMA busy_timeout=3000');
  } catch (Exception $e) { $have = false; }
}
if ($have) {
  // A question the database can't answer yet (a table added in a later version) counts as zero.
  $n = function ($sql, $args = array()) use ($db) { try { $st = $db->prepare($sql); $st->execute($args); return (int) $st->fetchColumn(); } catch (Exception $e) { return 0; } };
  $t = time();
  $byGrade = array();
  try { foreach ($db->query("SELECT grades FROM users WHERE grades != ''") as $r) foreach (explode(',', $r['grades']) as $g) $byGrade[$g] = (isset($byGrade[$g]) ? $byGrade[$g] : 0) + 1; } catch (Exception $e) { /* before grades existed */ }
  $gradeLine = '';
  foreach (array(${GRADES.map(g => `'${g}'`).join(', ')}) as $g) { if (isset($byGrade[$g])) $gradeLine .= ($gradeLine === '' ? '' : ', ') . $g . ': ' . $byGrade[$g]; }
  $accounts = $n('SELECT COUNT(*) FROM users');
  $tiles[] = array($accounts, 'accounts', $n('SELECT COUNT(*) FROM users WHERE created > ?', array($t - 7 * 86400)) . ' new in 7 days, ' . $n('SELECT COUNT(*) FROM users WHERE created > ?', array($t - 30 * 86400)) . ' in 30');
  // Parents and program managers. A manager holds a claim (approved or waiting) or made the account on the managers' page.
  $isMgr = "(%s EXISTS (SELECT 1 FROM claims c WHERE c.user_id = u.id AND c.status != 'declined'))";
  $mgr = function ($since) use ($db, $isMgr) {
    foreach (array("u.origin = 'managers' OR", '') as $door) {   // the second try is for a database from before accounts noted their door
      try { $st = $db->prepare('SELECT COUNT(*) FROM users u WHERE u.created > ? AND ' . sprintf($isMgr, $door)); $st->execute(array($since)); return (int) $st->fetchColumn(); } catch (Exception $e) { /* try the next */ }
    }
    return 0;
  };
  $managers = $mgr(0);
  $tiles[] = array($accounts - $managers, 'parents with an account', ($n('SELECT COUNT(*) FROM users WHERE created > ?', array($t - 30 * 86400)) - $mgr($t - 30 * 86400)) . ' new in 30 days');
  $tiles[] = array($managers, 'program managers with an account', $mgr($t - 30 * 86400) . ' new in 30 days. ' . $n("SELECT COUNT(DISTINCT user_id) FROM claims WHERE status = 'ok'") . ' hold a claimed listing, ' . $n("SELECT COUNT(DISTINCT listing) FROM claims WHERE status = 'ok'") . ' listings claimed');
  $tiles[] = array($n('SELECT COUNT(DISTINCT user_id) FROM sessions WHERE seen > ?', array($t - 30 * 86400)), 'people signed in during the last 30 days', '');
  $tiles[] = array($n("SELECT COUNT(*) FROM users WHERE via = 'google'"), 'accounts made with Google', ($accounts - $n("SELECT COUNT(*) FROM users WHERE via = 'google'")) . ' made with an emailed code');
  $tiles[] = array($n('SELECT COUNT(*) FROM users WHERE listed = 1'), 'accounts added to the email list', $n("SELECT COUNT(*) FROM users WHERE first = ''") . ' accounts haven’t added a name yet');
  $tiles[] = array($n("SELECT COUNT(*) FROM users WHERE school != ''"), 'profiles with a school kept', '');
  $tiles[] = array($n("SELECT COUNT(*) FROM users WHERE grades != ''"), 'profiles with grades kept', $gradeLine);
  $tiles[] = array($n("SELECT COUNT(*) FROM users WHERE hood != ''"), 'profiles with a neighborhood kept', '');
  $tiles[] = array($n("SELECT COUNT(*) FROM users WHERE phone != '' AND phone_ok > 0"), 'people who agreed to texts', 'texts aren’t being sent yet');
  $tiles[] = array($n('SELECT COUNT(*) FROM follows WHERE live = 1'), 'follows', 'by ' . $n('SELECT COUNT(DISTINCT user_id) FROM follows WHERE live = 1') . ' people: ' . $n("SELECT COUNT(*) FROM follows WHERE live = 1 AND k LIKE 'p:%'") . ' programs, ' . $n("SELECT COUNT(*) FROM follows WHERE live = 1 AND k LIKE 'c:%'") . ' camps, ' . $n("SELECT COUNT(*) FROM follows WHERE live = 1 AND k LIKE 's:%'") . ' schools' . ', ' . $n("SELECT COUNT(*) FROM follows WHERE live = 1 AND k LIKE 'w:%'") . ' Sunday emails');
  $tiles[] = array($n('SELECT COUNT(*) FROM favs'), 'favorites saved', 'by ' . $n('SELECT COUNT(DISTINCT user_id) FROM favs') . ' people');
  // Phase 14: the share of accounts that follow something (the first of the two numbers that say whether people come back)
  $following = $n('SELECT COUNT(DISTINCT f.user_id) FROM follows f JOIN users u ON u.id = f.user_id WHERE f.live = 1');
  $tiles[] = array($accounts ? (int) round(100 * $following / $accounts) : 0, 'percent of accounts follow something', $following . ' of ' . $accounts . ' accounts, the Sunday email included');${PICKUP_ASKS ? `
  // Asks (Phase 14, Part 1): counts only, never who
  $tiles[] = array($n("SELECT COUNT(*) FROM requests WHERE state = 'open'"), 'asks for pickup waiting', 'from ' . $n("SELECT COUNT(DISTINCT home) FROM requests WHERE state = 'open'") . ' households, at ' . $n("SELECT COUNT(DISTINCT listing) FROM requests WHERE state = 'open'") . ' listings; ' . $n("SELECT COUNT(DISTINCT r.listing) FROM requests r WHERE r.state = 'open' AND NOT EXISTS (SELECT 1 FROM claims c WHERE c.listing = r.listing AND c.status = 'ok')") . ' of those nobody has claimed (see Families asking)');
  $tiles[] = array($n("SELECT COUNT(*) FROM requests WHERE state = 'answered'"), 'asks answered', $n("SELECT COUNT(*) FROM requests WHERE state = 'stopped'") . ' stopped by the family');` : ''}
  $tiles[] = array($n('SELECT COUNT(*) FROM weeks'), 'weeks kept in profiles', 'by ' . $n('SELECT COUNT(DISTINCT user_id) FROM weeks') . ' people');
  $tiles[] = array($n('SELECT COUNT(*) FROM grp WHERE solo = 1 AND expires > ?', array($t)), 'weeks shared with one person or more', $n('SELECT COUNT(*) FROM members m JOIN grp g ON g.id = m.group_id WHERE g.solo = 1 AND m.role != ?', array('owner')) . ' people have opened one');
  $tiles[] = array($n('SELECT COUNT(*) FROM grp WHERE solo = 0 AND expires > ?', array($t)), 'groups', $n("SELECT COUNT(*) FROM (SELECT g.id FROM grp g JOIN members m ON m.group_id = g.id WHERE g.solo = 0 AND m.status = 'approved' GROUP BY g.id HAVING COUNT(*) >= 2)") . ' have two or more adults; the biggest has ' . $n("SELECT COALESCE(MAX(c), 0) FROM (SELECT COUNT(*) AS c FROM members m JOIN grp g ON g.id = m.group_id WHERE g.solo = 0 AND m.status = 'approved' GROUP BY m.group_id)"));
  $tiles[] = array($n("SELECT COUNT(DISTINCT m.user_id) FROM members m JOIN grp g ON g.id = m.group_id WHERE g.solo = 0 AND m.status = 'approved'"), 'adults in groups', $n('SELECT COUNT(*) FROM kids k JOIN members m ON m.id = k.member_id JOIN grp g ON g.id = m.group_id WHERE g.solo = 0') . ' children’s weeks in them');
  // Step C10: a group holds 20 adults, counting the invitations nobody has used. Shown with the switch off too, because it is what to look at before turning it on.
  $over = $n('SELECT COUNT(*) FROM grp g WHERE g.solo = 0 AND g.expires > ? AND (SELECT COUNT(*) FROM members m WHERE m.group_id = g.id) + (SELECT COUNT(*) FROM invites i WHERE i.group_id = g.id AND NOT EXISTS (SELECT 1 FROM members m JOIN users u ON u.id = m.user_id WHERE m.group_id = i.group_id AND u.email = i.email)) > 20', array($t));
  $tiles[] = array($over, 'groups over 20 adults', 'counting people invited who haven’t joined. ${GROUP_WHO ? 'They keep everyone they have and can’t add more' : 'With “Who’s in a group” on, they keep everyone they have and can’t add more'}');${GROUP_WHO ? `
  $tally = function ($k) use ($n) { return $n('SELECT COALESCE(SUM(n), 0) FROM tally WHERE k = ?', array($k)); };
  $tiles[] = array($n("SELECT COUNT(DISTINCT m.user_id) FROM members m JOIN grp g ON g.id = m.group_id WHERE g.solo = 0 AND g.expires > ? AND m.status = 'approved' AND m.role != 'owner' AND m.named = 0", array($t)), 'adults in groups who haven’t said whether their name can show', $tally('who_named') . ' answers of “Show my name” so far, ' . $tally('who_left') . ' left a group when asked, ' . $tally('who_shut') . ' hadn’t answered 30 days after the notice');` : ''}
  $invites = $n('SELECT COUNT(*) FROM invites');
  $joined = $n('SELECT COUNT(*) FROM invites i WHERE EXISTS (SELECT 1 FROM members m JOIN users u ON u.id = m.user_id WHERE m.group_id = i.group_id AND u.email = i.email)');
  $tiles[] = array($invites, 'invitations outstanding or accepted', $joined . ' accepted, ' . ($invites - $joined) . ' not yet');
  try {
    foreach ($db->query("SELECT school, COUNT(*) AS c FROM users WHERE school != '' GROUP BY school ORDER BY c DESC, school") as $r) $bySchool[] = array(isset($SCHOOLS[$r['school']]) ? $SCHOOLS[$r['school']] : $r['school'], (int) $r['c']);
  } catch (Exception $e) { /* before profiles existed */ }
  $tz = new DateTimeZone('America/New_York');
  try {
    $from = (new DateTime('-29 days', $tz))->format('Y-m-d');
    $per = array();
    $st = $db->prepare('SELECT listing, k, SUM(n) AS n FROM hits WHERE day >= ? GROUP BY listing, k'); $st->execute(array($from));
    foreach ($st as $r) { if (!isset($per[$r['listing']])) $per[$r['listing']] = array('view' => 0, 'signup' => 0, 'site' => 0, 'plan' => 0, 'email' => 0); if (isset($per[$r['listing']][$r['k']])) $per[$r['listing']][$r['k']] = (int) $r['n']; }
    uasort($per, function ($a, $b) { return $b['view'] <=> $a['view'] ?: array_sum($b) <=> array_sum($a); });
    $claimed = array(); foreach ($db->query("SELECT DISTINCT listing FROM claims WHERE status = 'ok'") as $r) $claimed[$r['listing']] = true;
    foreach (array_slice($per, 0, 40, true) as $key => $v) $topListings[] = array(isset($LISTINGS[$key]) ? $LISTINGS[$key] : $key, $v['view'], $v['signup'], $v['site'], $v['plan'], $v['email'], isset($claimed[$key]));
    $first = (string) $db->query('SELECT MIN(day) FROM hits')->fetchColumn();
    $hitsSince = $first === '' ? '' : (new DateTime($first, $tz))->format('F j, Y');
  } catch (Exception $e) { /* before counting began */ }
  for ($i = 0; $i < 30; $i++) { $d = new DateTime('now', $tz); $d->modify('-' . $i . ' day'); $days[$d->format('Y-m-d')] = array(); }
  try {
    foreach ($db->query('SELECT k, day, n FROM tally') as $r) {
      if (!isset($cols[$r['k']])) continue;
      $ever[$r['k']] = (isset($ever[$r['k']]) ? $ever[$r['k']] : 0) + (int) $r['n'];
      if (isset($days[$r['day']])) $days[$r['day']][$r['k']] = (int) $r['n'];
    }
  } catch (Exception $e) { /* before counting began */ }
}
// One number for the table: today (1), yesterday (-1), the last N days including today, or ever (0).
$sum = function ($key, $span) use (&$days, &$ever) {
  if ($span === 0) return isset($ever[$key]) ? $ever[$key] : 0;
  $rows = array_values($days);
  if ($span === -1) return isset($rows[1][$key]) ? $rows[1][$key] : 0;
  $t = 0;
  for ($i = 0; $i < $span && $i < count($rows); $i++) $t += isset($rows[$i][$key]) ? $rows[$i][$key] : 0;
  return $t;
};
?>
${page}`;
}

// Families' asks, for the owner (Phase 14, Part 1; docs/requests.md): every listing with open asks, by school, claimed
// or not, newest first, with the program's public contact address from the data and a line to copy into the outreach
// sheet. Behind the same sign-in as the numbers page. It sends nothing, and never shows who asked: counts and days only.
function editRequestsPhp() {
  const hero = `    <h1>Families asking</h1>
    <p class="lede">Every listing families have asked for pickup from their school, by school, newest first. Counts only: nobody who asked is named here, and nothing on this page sends anything.</p>`;
  const body = `<div class="prose stats">
<?php if (!$on) { ?>
  <div class="panel"><p>Asks are switched off: <code>"requests"</code> under <code>"groups"</code> in site.config.json doesn’t list <code>pickup</code>.</p></div>
<?php } elseif (!$rows) { ?>
  <div class="panel"><p>No family is waiting on an answer right now.</p></div>
<?php } else { ?>
  <p class="hint"><?php echo number_format($families); ?> open <?php echo $families === 1 ? 'ask' : 'asks'; ?> at <?php echo number_format(count($rows)); ?> <?php echo count($rows) === 1 ? 'listing' : 'listings'; ?>, <?php echo number_format($unclaimed); ?> of them nobody has claimed. A claimed listing’s managers see its asks on their own page and answer there.</p>
  <?php foreach ($rows as $key => $r) { ?>
  <section class="panel req-row">
    <h2><?php echo htmlspecialchars($r['name'], ENT_QUOTES, 'UTF-8'); ?> <span class="hint"><?php echo $r['claimed'] ? '(claimed)' : '(not claimed)'; ?></span></h2>
    <p class="hint"><?php if ($r['email'] !== '') { ?>Its website lists <a href="mailto:<?php echo htmlspecialchars($r['email'], ENT_QUOTES, 'UTF-8'); ?>"><?php echo htmlspecialchars($r['email'], ENT_QUOTES, 'UTF-8'); ?></a>. <?php } else { ?>Its website lists no email address. <?php } ?><a href="<?php echo htmlspecialchars($r['url'], ENT_QUOTES, 'UTF-8'); ?>">The listing</a></p>
    <ul class="req-schools">
    <?php foreach ($r['schools'] as $sc) { ?><li><b><?php echo htmlspecialchars($sc['name'], ENT_QUOTES, 'UTF-8'); ?></b>: <?php echo number_format($sc['n']); ?> <?php echo $sc['n'] === 1 ? 'family' : 'families'; ?>, newest <?php echo htmlspecialchars($sc['newest'], ENT_QUOTES, 'UTF-8'); ?><?php if (!$r['claimed']) { ?> <button type="button" class="btn" data-copy="<?php echo htmlspecialchars($sc['line'], ENT_QUOTES, 'UTF-8'); ?>">Copy for the outreach sheet</button><?php } ?></li><?php } ?>
    </ul>
  </section>
  <?php } ?>
  <p class="hint" data-copy-said aria-live="polite"></p>
<?php } ?>
  <p><a class="btn" href="../stats/">Site numbers</a> <a class="btn" href="../">Back to editing</a></p>
</div>
<script>
document.addEventListener('click', function (e) {
  var b = e.target.closest ? e.target.closest('[data-copy]') : null; if (!b) return;
  var said = document.querySelector('[data-copy-said]'), text = b.getAttribute('data-copy');
  var done = function (m) { if (said) said.textContent = m; };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done('Copied: ' + text); }, function () { done('Couldn’t copy here. The line is: ' + text); });
  else done('Couldn’t copy here. The line is: ' + text);
});
</script>`;
  const page = adminLayout({ title: 'Families asking', description: 'Asks from families, by listing and school.', pathName: 'edit/requests/', hero, body });
  const php = v => JSON.stringify(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const names = Object.fromEntries(schools.map(s => [s.id, s.shortName]));
  const lst = Object.fromEntries([...testListings, ...programs].map(p => [`p:${p.id}`, [fullName(p), /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(p.email || '') ? p.email : '', `${cfg.siteUrl}/${programPath(p)}`]]));
  return `<?php
// The owner's page of families' asks. Generated by build.mjs; edit it there.
${editAuthPhp()}
edit_open(array('listings'));
$SCHOOLS = json_decode('${php(names)}', true);
$LISTINGS = json_decode('${php(lst)}', true);
$on = ${PICKUP_ASKS ? 'true' : 'false'};
$rows = array(); $families = 0; $unclaimed = 0;
$file = dirname($_SERVER['DOCUMENT_ROOT']) . '/phillyafterschool-data/groups.sqlite';
if ($on && is_file($file)) {
  try {
    $db = new PDO('sqlite:' . $file);
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $db->exec('PRAGMA busy_timeout=3000');
    $claimed = array(); foreach ($db->query("SELECT DISTINCT listing FROM claims WHERE status = 'ok'") as $c) $claimed[$c['listing']] = true;
    foreach ($db->query("SELECT listing, school, COUNT(*) AS n, MAX(made) AS newest FROM requests WHERE state = 'open' AND kind = 'pickup' GROUP BY listing, school") as $q) {
      $key = (string) $q['listing'];
      if (!isset($LISTINGS[$key])) continue;   // a listing no longer on the site
      if (!isset($rows[$key])) $rows[$key] = array('name' => $LISTINGS[$key][0], 'email' => $LISTINGS[$key][1], 'url' => $LISTINGS[$key][2], 'claimed' => isset($claimed[$key]), 'newest' => '', 'schools' => array());
      $n = (int) $q['n']; $sn = isset($SCHOOLS[$q['school']]) ? $SCHOOLS[$q['school']] : (string) $q['school'];
      $d = DateTime::createFromFormat('!Y-m-d', (string) $q['newest']);
      $rows[$key]['schools'][] = array('name' => $sn, 'n' => $n, 'newest' => $d ? $d->format('M j') : (string) $q['newest'], 'line' => $n . ($n === 1 ? ' family at ' . $sn . ' has asked' : ' families at ' . $sn . ' have asked') . ' whether you pick up there');
      if ((string) $q['newest'] > $rows[$key]['newest']) $rows[$key]['newest'] = (string) $q['newest'];
      $families += $n;
    }
  } catch (Exception $e) { $rows = array(); /* a database from before asks existed */ }
}
foreach ($rows as $key => $r) { usort($rows[$key]['schools'], function ($a, $b) { return $b['n'] <=> $a['n'] ?: strcmp($a['name'], $b['name']); }); if (!$r['claimed']) $unclaimed++; }
uasort($rows, function ($a, $b) { return strcmp($b['newest'], $a['newest']) ?: strcmp($a['name'], $b['name']); });
?>
${page}`;
}

// The site's own emails, each rendered once with sample values so their sentences can be edited like a page's.
// Sentences come from __T("…") in src/server/groups-api.php (see phpCopy); {words} show the sample here and are
// filled in for real when an email is sent.
const EMAIL_SAMPLE = { groups: '“Tuesday crew” and “Room 12”', yours: '“Saturday swim”', date: 'January 23', max: '20', event: 'Holiday Singalong', eventday: 'Sat, Dec 12', newtime: 'Saturday, December 19, 2026, 4 to 5 pm', newplace: 'The Maple Street Library', oldtime: 'Saturday, December 12, 2026, 4 to 5 pm', oldplace: 'The Maple Street Gym', made: 'Dec 22', m: '2', families: '3 families', site: cfg.siteName, subject: 'About what you sent to ' + cfg.siteName + ': Maple Street Arts Club', outcome: 'Not added (not-a-program)', code: '123 456', minutes: '20', name: 'Sam Rivera', from: 'Sam Rivera (sam@example.com)', first: 'Sam', email: 'you@example.com', contact: cfg.contactEmail || 'contact@example.com', times: '120 times', before: '96', address: 'you@example.com', newAddress: 'new@example.com', group: 'Tuesday crew', listing: 'Maple Street Arts Club', program: 'Maple Street Arts Club', count: '3', n: '3', question: 'Is the Thursday clinic still 3:30 to 5:30?', days: '7', numbers: 'Opened 120 times, 14 clicks to your sign-up page, on 9 plans.', todo: 'Mark whether there’s space.', more: '1', school: 'Nebinger', programs: '3 programs are', what: 'Maple Street Arts Club', pr: '41', title: 'Weekly queue, 30 Nov', undo: '44', list: '2 run pull requests, 1 claim', mode: 'shadow', parents: '4', managers: '1', week: '19', run: 'Five schools a day', when: 'Mon Nov 30, 6:12 am', day: 'Monday, November 30', why: 'github 502', prs: '9', files: '12', tokens: '1,840,000', emails: '212',
  // the mailbox's replies and the outreach sender's emails (scaling plan, Phase 5)
  // People (step A1): an owner adding someone to the team
  by: 'Dana', preset: 'Marketing', pages: 'Admin home, Site numbers, Switches, Claims, Updates to approve, Families asking, Edit the site’s wording', home: (cfg.siteUrl || '') + '/edit/home/', people: (cfg.siteUrl || '') + '/edit/people/',
  org: 'Maple Street Arts Club', link: (cfg.siteUrl || '') + '/programs/maple-street-arts-club/', domain: 'maplestreetarts.org', signature: cfg.siteName, postal: 'PO Box 100, Philadelphia, PA 19103', managers: (cfg.siteUrl || '') + '/managers/', held: '1', sent: '28', cap: '30', replied: '3', optout: '1', bounced: '0' };
// Every email on the page has its section anchored by its id (#email-<id>, which Emails out links to), and, on the
// live pages (GATED), "Send it to me" (step A2): that email's sentences, in order and as published, in the site's own
// email layout, to the signed-in person's own address, with the made-up names and numbers shown here and "Test" at the
// front of its subject. Lines that only go out in some situations all appear. Ten an hour a person, and not counted.
const editEmails = () => [...EMAILS, ...PAGE_EMAILS, ...SITE_EMAILS];
// An email's sentences as "Send it to me" sends them: as published, the sample filled in, a removed one left out.
const emailTestLines = e => e.sentences.map(t => (isRemoved(copyId(t)) ? '' : copyNow(t).replace(/\{(\w+)\}/g, (m, k) => (k in EMAIL_SAMPLE ? String(EMAIL_SAMPLE[k]) : m)))).filter(x => x.trim() !== '');
function editEmailsPage() {
  const hero = `    <h1>The site’s emails</h1>
    <p class="lede">Every email the site sends itself, with made-up names and numbers in place of the real ones. Turn on editing at <a href="../">the edit page</a>, then click a sentence here and type; words in curly braces are filled in when an email goes out.${GATED ? ' “Send it to me” emails one to your own address, as an inbox shows it.' : ''}</p>`;
  const send = e => (GATED ? `
    <form method="post" class="email-test" action="./#email-${e.id}"><input type="hidden" name="t" value="<?php echo $csrf; ?>"><input type="hidden" name="send" value="${e.id}"><button type="submit" class="btn">Send it to me</button><?php if ($saidFor === '${e.id}') { ?> <span class="hint" role="status"><?php echo htmlspecialchars($said, ENT_QUOTES, 'UTF-8'); ?></span><?php } ?></form>` : '');
  const body = `<div class="prose" data-emails-page>
  ${editEmails().length ? editEmails().map(e => `<section class="panel email-sample" id="email-${e.id}"><h2>${esc(e.name)}</h2>
${e.sentences.map(t => `    <p>${T(t, EMAIL_SAMPLE)}</p>`).join('\n')}${send(e)}
  </section>`).join('\n  ') : '<p>No emails are wired up for editing yet.</p>'}
  <p class="hint">Klaviyo’s other emails (the dates digest, the welcome series) are edited in Klaviyo, not here.${GATED && GROUPS ? ' How many of each went out is on <a href="../sent/">Emails out</a>.' : ''}</p>
</div>`;
  return adminLayout({ title: 'The site’s emails', description: 'Edit the wording of the emails the site sends.', pathName: 'edit/emails/', hero, body });
}
function editEmailsPhp() {
  const php = v => JSON.stringify(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const tests = Object.fromEntries(editEmails().map(e => [e.id, { name: e.name, lines: emailTestLines(e) }]));
  return `<?php
// The emails page, behind the edit sign-in. Generated by build.mjs; edit it there.
${editAuthPhp()}
edit_open(array('emails'));
$SITE = ${JSON.stringify(cfg.siteName)};
$FROM = ${JSON.stringify(cfg.contactEmail || '')};
$CFG = array('siteName' => $SITE);   // what email_html() reads
// Each email as "Send it to me" sends it (step A2): its name and its lines, as published, with the page's made-up words.
$TESTS = json_decode('${php(tests)}', true);
${mailerPhp()}
${apiFunctionsPhp(['paras', 'email_html'])}
// Ten tests an hour for each person, counted in a file next to the public folder by a fingerprint of their address.
function email_test_allowed($who) {
  $file = dirname((string) $_SERVER['DOCUMENT_ROOT']) . '/phillyafterschool-email-tests.json';
  $d = json_decode((string) @file_get_contents($file), true);
  $hour = gmdate('Y-m-d-H'); $k = substr(hash('sha256', 'email-tests|' . $who), 0, 16);
  if (!is_array($d) || !isset($d['hour']) || $d['hour'] !== $hour || !isset($d['n']) || !is_array($d['n'])) $d = array('hour' => $hour, 'n' => array());
  if ((isset($d['n'][$k]) ? (int) $d['n'][$k] : 0) >= 10) return false;
  $d['n'][$k] = (isset($d['n'][$k]) ? (int) $d['n'][$k] : 0) + 1;
  @file_put_contents($file, json_encode($d), LOCK_EX);
  return true;
}
// One email to the signed-in person alone, by the site's own mailer (Postmark, then the host's mail), in the layout
// every email from the site has. Not counted on Emails out.
function email_test_send($to, $name, array $lines) {
  global $SITE, $FROM;
  $subject = 'Test: ' . $name;
  $foot = 'A test from The site’s emails, sent to you alone. Every line this email can carry is here, with made-up names and numbers; a real one carries only the lines that fit.';
  $text = $name . "\\n\\n" . implode("\\n\\n", $lines) . "\\n\\n" . $foot;
  $html = email_html($name, paras($lines), '', '', $foot);
  $pm = pas_postmark($SITE, $FROM, $to, $subject, $text, $html, '');
  if ($pm >= 0) return $pm === 1;
  $b = 'pas' . bin2hex(random_bytes(8));
  $body = "--$b\\r\\nContent-Type: text/plain; charset=UTF-8\\r\\nContent-Transfer-Encoding: base64\\r\\n\\r\\n" . chunk_split(base64_encode($text)) . "--$b\\r\\nContent-Type: text/html; charset=UTF-8\\r\\nContent-Transfer-Encoding: base64\\r\\n\\r\\n" . chunk_split(base64_encode($html)) . "--$b--\\r\\n";
  return (bool) @mail($to, '=?UTF-8?B?' . base64_encode($subject) . '?=', $body, implode("\\r\\n", array('From: ' . $SITE . ' <' . $FROM . '>', 'MIME-Version: 1.0', 'Content-Type: multipart/alternative; boundary="' . $b . '"', 'Auto-Submitted: auto-generated')));
}
$csrf = hash_hmac('sha256', 'emails-test-form', edit_key());
$said = ''; $saidFor = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  $id = isset($_POST['send']) && is_string($_POST['send']) ? $_POST['send'] : '';
  $me = edit_account();
  if (!isset($TESTS[$id])) $go = 'gone';
  elseif (!hash_equals($csrf, isset($_POST['t']) && is_string($_POST['t']) ? $_POST['t'] : '')) $go = 'stale';
  elseif (!edit_can('emails') || $me === null || $FROM === '') $go = 'no';
  elseif (!email_test_allowed($me['email'])) $go = 'busy';
  else $go = email_test_send($me['email'], $TESTS[$id]['name'], $TESTS[$id]['lines']) ? 'sent' : 'failed';
  header('Location: ./?said=' . $go . (isset($TESTS[$id]) ? '&e=' . rawurlencode($id) . '#email-' . rawurlencode($id) : ''), true, 303);
  exit;
}
$SAID = array('sent' => 'Sent to your own address. It can take a minute to arrive.', 'busy' => 'That’s ten tests in an hour, the most this page sends. Try again later.', 'failed' => 'The mail service didn’t take it. Try again in a minute.', 'stale' => 'That page had been open a long time. Try again.', 'no' => 'Your account can’t send a test from here.');
if (isset($_GET['said'], $_GET['e']) && is_string($_GET['said']) && is_string($_GET['e']) && isset($SAID[$_GET['said']], $TESTS[$_GET['e']])) { $said = $SAID[$_GET['said']]; $saidFor = $_GET['e']; }
?>
${editEmailsPage()}`;
}

// Emails out (/edit/sent/, step A2): how many of each email went out each day, by which sender, and what tomorrow
// morning's email will say for a school or a listing. Its config: the emails the site's own mailer sends, in the order
// The site's emails lists them, each with whether it is on that page (one switched off there, such as the answer
// copies, is listed only if it went out); whether the site's own outreach sender is on; and the schools and listings
// to pick from. The API's own push_due(), push_note(), push_ahead() and push_feed() go in at /*DUE*/, so "Tomorrow
// morning" gives the answer the morning's emails and notifications give.
function editSentPhp() {
  const php = v => JSON.stringify(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const shown = editEmails().filter(e => SENT_IDS.has(e.id)).map(e => [e.id, e.name, true]);
  const out = [...shown, ...[...SENT_IDS].filter(([id]) => !shown.some(x => x[0] === id)).map(([id, name]) => [id, name, false])];
  const byName = (a, b) => a[1].localeCompare(b[1]);
  const listed = claimListings();
  const pick = [
    ['Schools', schools.map(x => ['s:' + x.id, x.shortName]).sort(byName)],
    ['Programs and classes', Object.entries(listed).filter(([k]) => k.startsWith('p:')).map(([k, v]) => [k, v.n]).sort(byName)],
    ['Summer camps', Object.entries(listed).filter(([k]) => k.startsWith('c:')).map(([k, v]) => [k, v.n.replace(/ \(summer camp\)$/, '')]).sort(byName)],
  ].filter(([, list]) => list.length);
  const extra = `$EMAILS_OUT = json_decode('${php(out)}', true);
$OUTREACH_ON = ${OUTREACH === 'on' ? 'true' : 'false'};
$PICK = json_decode('${php(pick)}', true);`;
  return editAutopilotPage('src/server/edit-sent.php', { title: 'Emails out', description: 'What the site sent, by which sender, and what tomorrow morning’s email will say.', pathName: 'edit/sent/', extra, need: ['/*DUE*/'] })
    .replace('/*DUE*/', () => apiFunctionsPhp(['push_feed', 'event_fits', 'push_due', 'push_note', 'push_ahead']));
}

function editPage() {
  const pages = [['', 'Home'], ['schools/', 'Schools'], ['schools/request/', 'A school that isn’t covered yet'], ...schools.map(s => [s.id + '/', `${s.shortName} page`]), ['types/', 'Program types'], [`types/${liveTypes()[0].id}/`, `A type page (${liveTypes()[0].label})`], ['by-day/', 'By day of the week'], ['all-programs/', 'All programs, by kind'], ['programs/', 'After-school programs, A to Z'], ['neighborhoods/', 'Neighborhoods'], [hoodPath(hoods[0]), `A neighborhood page (${hoods[0].name})`], [programPath(programs[0]), `A program page (${programs[0].name})`],
    ['board/', 'Build your week'], ['suggest/', 'Suggest a program'], ['suggest/thanks/', 'Thank-you page after a suggestion'], ['ideas/', 'Request a feature'], ['ideas/thanks/', 'Thank-you page after an idea'], ['review/', 'Write a review'], ['review/thanks/', 'Thank-you page after a review'],
    ['about/', 'About'], ['privacy/', 'Privacy'], ['support/', 'Help the site keep going'], ...(PM_PRICE && !PREVIEW ? [['premium/', PM_LISTED ? 'Premium listings' : 'Premium listings (not linked from the site yet)']] : []), ...(PREVIEW ? [] : [['404.html', 'Page not found']])];
  const hero = `    <h1>Edit the words on this site</h1>
    <p class="lede">Turn on editing, then click a sentence on any page and type. Nothing changes for visitors until you publish.</p>`;
  const body = `<div class="prose" data-edit-page>
  <div class="panel">
    <h2 id="edit-state">Editing is off</h2>
    <p id="edit-state-text">Turn it on and a bar appears at the bottom of every page.</p>
    <div class="actions"><button type="button" class="btn primary big needs-js" id="edit-start">Start editing</button><button type="button" class="btn needs-js" id="edit-stop" hidden>Stop editing</button></div>
    <noscript><p>Editing needs JavaScript turned on.</p></noscript>
  </div>${GATED ? `\n  <?php if (edit_admin() !== '') { ?><p class="hint" id="edit-admin">You’re here through your account, <?php echo htmlspecialchars(edit_admin(), ENT_QUOTES, 'UTF-8'); ?>, which is a site admin. <a href="../account/#sign-out">Sign out of your account</a> to close these pages. Anyone who can read that address’s inbox can sign in as you, so keep 2-step verification on for it.</p><?php } elseif (edit_editor() !== null) { ?><p class="hint" id="edit-editor">You’re here through your account, <?php echo htmlspecialchars(edit_editor()['email'], ENT_QUOTES, 'UTF-8'); ?>, which is on the team as <?php echo htmlspecialchars(edit_editor()['name'], ENT_QUOTES, 'UTF-8'); ?>. <a href="../account/#sign-out">Sign out of your account</a> to close these pages.</p><?php } else { ?><p class="hint">You’re signed in on this device for 30 days. <a href="?out=1">Sign out</a></p><?php } ?>` : ''}
  <h2>How it works</h2>
  <ol>
    <li>Click any text with a dotted outline and type. Text you’ve changed turns yellow. To take a sentence off the page, click it and choose “Remove this sentence” in the bar.</li>
    <li>Move between pages with the menu or the list below. Your edits are kept in this browser as you go, so stay on the same phone or computer until you’ve published them.</li>
    <li>Choose “Review and publish” in the bar at the bottom. You’ll see each change next to the original, can untick any to leave it out, and can undo any of them.</li>
    <li>“Show what’s changed” in the bar outlines in red every sentence that has been reworded from the site’s original wording, so you can edit around someone else’s changes. Click one and the bar says who reworded it, when, and what it said; “Put the original wording back” makes that a change of yours.</li>
    <li>“Leave a note” in the bar pins a note to the sentence you clicked, for one of the editors or for anyone. Sentences with a note are outlined in blue; click one to read it. A note is done when a change to that sentence is published, or with the Done button. “Send” emails an editor every note for them that hasn’t gone out yet.</li>
    <li>Publishing puts the ticked changes on the site within a few minutes. Every publish is kept as a version below, so a change can be taken back.</li>
  </ol>
  <section id="notes"${GATED ? '' : ' hidden'}>
    <h2>Notes on the wording</h2>
    <p id="notes-msg" class="needs-js">Reading the notes…</p>
    <ol id="notes-list" class="notes-list"></ol>
    <div id="notes-send" class="actions"></div>
    <details id="notes-done" hidden><summary>Done in the last 30 days</summary><ol class="notes-list"></ol></details>${GATED ? `
    <?php if (edit_owner()) { ?><div id="people-link">
      <h3>Who can edit</h3>
      <p>Everyone on the team, and what each person can do, is on <a href="people/">People</a>. Notes can be left for anyone there who can edit the wording.</p>
    </div><?php } ?>` : ''}
  </section>
  <section id="pub"${GATED ? '' : ' hidden'}>
    <h2>Published versions</h2>
    <p id="pub-msg" class="needs-js">Reading the published versions…</p>
    <ol id="pub-list" class="pub-list"></ol>
    <div id="pub-removed" hidden><h3>Sentences taken off the page</h3><ul></ul></div>
  </section>
  <h2>Pages</h2>
  <ul>
    ${pages.map(([to, label]) => `<li><a href="${link(to, 1)}">${esc(label)}</a></li>`).join('\n    ')}
  </ul>
  <h2>Emails</h2>
  <p><a href="${link('edit/emails/', 1)}">The site’s own emails</a>: sign-in codes, invitations, the notes to program managers. Each is shown once with made-up names, and its sentences edit like a page’s.</p>${GATED ? `
  <h2>Listings</h2>
  <p><a href="${link('edit/queue/', 1)}">The weekly run’s queue</a>: suggestions, updates and proposed changes that need a program’s website read, sent as a batch to the scheduled research run, which answers with a pull request.</p>` : ''}
  <h2>What can’t be edited here</h2>
  <ul>
    <li>Program details: names, descriptions, hours and costs come from the listings data. Send fixes for those through <a href="${link('suggest/', 1)}">the suggestion form</a>.</li>
    <li>Menu labels, text that changes as you click (filter counts, the roster), the grey example text inside boxes, and the choices inside drop-downs.</li>
    <li>Words in curly braces, like {school}, are filled in for each page. Leave them in the sentence.</li>
  </ul>
</div>`;
  return adminLayout({ title: 'Edit the copy', description: 'Edit the words on this site.', pathName: 'edit/', hero, body });
}

// Receives edits as JSON: emails them, or publishes data/copy.json to the repository (src/server/edit-send.php has the
// handler; the build fills in the mailer, the config and the sign-in check).
function editPhp() {
  const original = Object.fromEntries(copyRegistry);
  const overrides = Object.fromEntries(Object.entries(copyEdits).filter(([id]) => copyRegistry.has(id)));
  const nowdoc = o => "json_decode(<<<'PAS_JSON'\n" + JSON.stringify(o) + "\nPAS_JSON\n, true)";
  const src = fs.readFileSync(path.join(ROOT, 'src/server/edit-send.php'), 'utf8');
  for (const m of ['/*MAILER*/', '/*CONFIG*/', '/*AUTH*/', '/*GH*/']) if (!src.includes(m)) throw new Error('src/server/edit-send.php has lost its ' + m + ' marker');
  const config = `$TO = ${JSON.stringify(cfg.contactEmail)};
$SITE = ${JSON.stringify(cfg.siteName)};
$SITE_URL = ${JSON.stringify(cfg.siteUrl)};
$REPO = ${JSON.stringify(cfg.repo || '')};
$ORIGINAL = ${nowdoc(original)};
$OVERRIDES = ${nowdoc(overrides)};`;
  return src.replace('/*MAILER*/', () => mailerPhp()).replace('/*CONFIG*/', () => config).replace('/*AUTH*/', () => (GATED ? editAuthPhp() : '')).replace('/*GH*/', () => ghPhp());
}
const ghPhp = () => { const src = fs.readFileSync(path.join(ROOT, 'src/server/gh.php'), 'utf8'); return STAGING ? stagingSwap(src, ['gh'], 'src/server/gh.php') + '\n' + stagingPart('gh') : src; };   // a staging copy's writes to GitHub go to its outbox

// ---------- the research runs' queue: the owner's view of the private queue the site writes every hour ----------
function editQueuePhp() {
  const src = fs.readFileSync(path.join(ROOT, 'src/server/edit-queue.php'), 'utf8');
  for (const m of ['/*MAILER*/', '/*CONFIG*/', '/*AUTH*/', '/*GH*/', '/*QUEUE*/', '/*MAIL*/', '/*CONTENT*/', '/*EVENTS*/']) if (!src.includes(m)) throw new Error('src/server/edit-queue.php has lost its ' + m + ' marker');
  const php = v => JSON.stringify(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const names = php(Object.fromEntries(Object.entries(claimListings()).map(([k, v]) => [k, v.n])));
  const city = php(Object.fromEntries(finderData.schools.filter(r => !r[5]).map(r => [r[0], `${r[1]} (${r[2]})`])));
  const config = `$TO = ${JSON.stringify(cfg.contactEmail)};
$SITE = ${JSON.stringify(cfg.siteName)};
$SITE_URL = ${JSON.stringify(cfg.siteUrl)};
$REPO = ${JSON.stringify(cfg.repo || '')};
$OPS = ${JSON.stringify(OPS_REPO)};
$REVIEW_FRESH = ${JSON.stringify(REVIEW_NEW_ACCOUNT)};
$PEOPLE_MAIL = ${JSON.stringify(PEOPLE_MAIL)};
$EVENTS_ON = ${EVENTS ? 'true' : 'false'};
$EVENTS_IMPORT = ${EVENTS_IMPORT ? 'true' : 'false'};
$GROUP_WHO = ${GROUP_WHO ? 'true' : 'false'};
$NAMES = json_decode('${names}', true);
$CITY = json_decode('${city}', true);`;
  const logic = src.replace('/*MAILER*/', () => mailerPhp()).replace('/*CONFIG*/', () => config).replace('/*AUTH*/', () => editAuthPhp()).replace('/*GH*/', () => ghPhp()).replace('/*QUEUE*/', () => queuePhp()).replace('/*MAIL*/', () => mailPhp()).replace('/*CONTENT*/', () => contentPhp()).replace('/*EVENTS*/', () => eventsPhp());
  const e = v => `<?php echo htmlspecialchars(${v}, ENT_QUOTES, 'UTF-8'); ?>`;
  const pr = x => `<?php if ((int) ${x}["row"]["pr"] > 0 && $REPO !== '') { ?> · <a href="https://github.com/${e('$REPO')}/pull/<?php echo (int) ${x}["row"]["pr"]; ?>" rel="noopener" target="_blank">pull request #<?php echo (int) ${x}["row"]["pr"]; ?></a><?php } ?>`;
  // One item: what it is, where it came from, and (for an open one) the button that takes it off.
  const item = (x, where) => `<div class="panel q-item">
    <h3><?php echo htmlspecialchars(${x}["program"] !== '' ? ${x}["program"] : $KIND[${x}["kind"]], ENT_QUOTES, 'UTF-8'); ?><?php if (${x}["program"] !== '' || ${x}["listing"] !== '') { ?> <span class="hint"><?php if (${x}["program"] !== '') { ?>${e(`$KIND[${x}["kind"]]`)}<?php } ?><?php if (${x}["listing"] !== '') { ?> · ${e(`${x}["listing"]`)}<?php } ?></span><?php } ?></h3>
    <p class="hint">${e(`ny(${x}["when"])`)}<?php if (${x}["school"] !== '') { ?> · school: ${e(`${x}["school"]`)}<?php } ?><?php if (${x}["pickup"] !== '') { ?> · picks up: ${e(`${x}["pickup"]`)}<?php } ?><?php if (${x}["campType"] !== '') { ?> · ${e(`${x}["campType"]`)}<?php } ?><?php if (${x}["sentBy"] !== '') { ?> · sent by: ${e(`${x}["sentBy"]`)}<?php } ?> · <code>${e(`${x}["id"]`)}</code></p>
    ${where === 'open' ? '' : `<p><b>${e(`state_line(${x})`)}</b><?php if ((int) ${x}["row"]["decided"] > 0) { ?> · ${e(`ny(${x}["row"]["decided"])`)}<?php } ?>${pr(x)}<?php $tl = told_line(${x}["row"]); if ($tl !== '') { ?> · ${e('$tl')}<?php } ?></p>`}
    <?php if (${x}["website"] !== '') { ?><p>Website: <a href="${e(`${x}["website"]`)}" rel="noopener nofollow" target="_blank">${e(`${x}["website"]`)}</a></p><?php } ?>
    <?php if (${x}["details"] !== '') { ?><pre class="edit-ask">${e(`${x}["details"]`)}</pre><?php } ?>
    ${where === 'open' || where === 'held' ? `<form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="${e('$csrf')}"><button class="btn" type="submit" name="do" value="drop:${e(`${x}["id"]`)}">Not for the run</button></form>` : ''}
  </div>`;
  const hero = `    <h1>The research runs’ queue</h1>
    <p class="lede">What came in through the site and needs a program’s website read: suggestions, updates, changes managers proposed, your own notes. The site writes it to the private ops repository by itself every hour, the runs check each item against the provider’s own site, and each sender is emailed once when their item is settled.</p>`;
  const body = `<div class="prose stats" data-queue-page>
<?php if ($said !== '') { ?><p class="flag">${e('$said')}</p><?php } ?>
  <?php if ($OPS === '') { ?><p class="flag">The private queue is off: <code>opsRepo</code> isn’t set in <code>site.config.json</code>.</p><?php } ?>
  <p class="hint"><?php if ($last['written'] !== '') { ?>Last written to the private queue ${e("ny($last['written'])")} at ${e("(new DateTime('@' . (int) $last['written']))->setTimezone(new DateTimeZone('America/New_York'))->format('g:i a')")}: <?php echo (int) $last['n']; ?> item<?php echo (int) $last['n'] === 1 ? '' : 's'; ?>, commit <code>${e("$last['commit']")}</code>.<?php } else { ?>Not written to the private queue yet.<?php } ?><?php if ($last['why'] !== '') { ?> <b>The last try failed (${e("$last['why']")}).</b><?php if ($last['why'] === 'no access') { ?> The GitHub key file’s token needs access to ${e('$OPS')} (Contents: read and write).<?php } ?><?php } ?></p>

  <h2>In the queue (<?php echo count($byState['open']); ?>)</h2>
  <?php if (!$byState['open']) { ?><p class="hint">Nothing waiting. Suggestions from the forms, updates sent from a listing’s page, changes the people who run a listing propose, and your notes all land here.</p><?php } else { ?>
  <p class="hint">Each item as the runs see it: email addresses and phone numbers already taken out, and the sender replaced by a token only this site can match to them. “Not for the run” takes an item off for good, and its sender isn’t emailed.</p>
  <?php foreach ($byState['open'] as $x) { ?>${item('$x', 'open')}<?php } ?>
  <?php } ?>
  <form method="post" action="./" class="panel"><input type="hidden" name="csrf" value="${e('$csrf')}">
    <p><b>Rush:</b> write the queue to the private repository now, instead of within the hour, and email me a reminder to press Run now on the weekly run in the Claude app.</p>
    <div class="actions"><button class="btn primary" type="submit" name="do" value="rush">Rush</button></div>
  </form>

  <h2>Add a note for the run</h2>
  <p class="hint">Anything you want checked that didn’t come through a form: “Is Shot Tower’s fall term still $45?”, “Look for the new Mighty Writers pickup list.” A note is an item like the others.</p>
  <form method="post" action="./" class="q-note"><input type="hidden" name="csrf" value="${e('$csrf')}">
    <label for="q-note">The note</label><textarea id="q-note" name="text" rows="3" maxlength="2000" required></textarea>
    <div class="actions"><button class="btn" type="submit" name="do" value="note">Add it to the queue</button></div>
  </form>

  <?php if ($byState['waiting']) { ?><h2>Worked, waiting for a merge (<?php echo count($byState['waiting']); ?>)</h2>
  <p class="hint">A run worked these and put them in a pull request. Each sender hears “it’s on the site” about 20 minutes after it is merged. A pull request closed without a merge moves its items to “Held for you”.</p>
  <?php foreach ($byState['waiting'] as $x) { ?>${item('$x', 'waiting')}<?php } ?><?php } ?>

  <?php if ($byState['held']) { ?><h2>Held for you (<?php echo count($byState['held']); ?>)</h2>
  <p class="hint">A run held these for your decision, with no pull request to wait on, or their pull request was closed. Nothing is sent to their senders until a run settles them.</p>
  <?php foreach ($byState['held'] as $x) { ?>${item('$x', 'held')}<?php } ?><?php } ?>

  <h2>Schools people asked for</h2>
  <?php if (!$schools) { ?><p class="hint">None yet.</p><?php } else { ?>
  <p class="hint">From the “ask for your school” button (one per account) and the suggestion form. The counts go to the runs with the queue, and <code>scripts/next-schools.mjs --asks</code> puts these schools after your own list. The addresses are the families who asked from an account, so you can write to them when their school goes up; they stay on this page.</p>
  <ul><?php foreach ($schools as $s) { ?><li>${e('$s["school"]')}: <?php echo (int) $s["n"]; ?><?php if ($s["last"] !== '') { ?> (last ${e('ny($s["last"])')})<?php } ?><?php if (isset($s["id"], $askers[$s["id"]])) { ?> — <?php $i = 0; foreach ($askers[$s["id"]] as $w) { if ($i++) echo ', '; ?><a href="mailto:${e('$w')}">${e('$w')}</a><?php } } ?></li><?php } ?></ul>
  <?php } ?>

  <?php if ($closed) { ?><details><summary>Settled recently (<?php echo count($closed); ?>)</summary>
  <?php foreach ($closed as $x) { ?>${item('$x', 'closed')}<?php } ?>
  </details><?php } ?>
  <p><a class="btn" href="../">Back to editing</a> <a class="btn" href="../claims/">Claims</a> <a class="btn" href="../updates/">Updates to approve</a></p>
</div>`;
  const page = adminLayout({ title: 'The research runs’ queue', description: 'What is waiting for the research runs.', pathName: 'edit/queue/', hero, body });
  return logic + '\n' + page;
}

// ---------- the autopilot as the owner sees it (scaling plan, Phase 3): the Needs-you page and the log ----------
// Each page is one file in src/server: its PHP, then /*HERO*/ and the page's headline, then /*BODY*/ and the page. The
// shared code (src/server/autopilot.php) goes in at /*AUTOPILOT*/, and the same code is pasted into the accounts API
// for the morning summary. The branches, authors and allowlist are the gate's own (scripts/gate.config.json).
const GATE_CFG = readJson('scripts/gate.config.json');
const AP_CONF = { branches: GATE_CFG.branches, authors: GATE_CFG.authors, allow: GATE_CFG.allow, evidenceDir: GATE_CFG.evidenceDir };
const autopilotPhp = () => fs.readFileSync(path.join(ROOT, 'src/server/autopilot.php'), 'utf8');
// extra: more of the page's own config (the switches pages: the switches as this build sees them). emails: the page
// sends emails of its own, written as __T("…") under /*EMAIL …*/ marks like the API's, editable on /edit/emails/.
function editAutopilotPage(file, { title, description, pathName, extra = '', need = ['/*AUTOPILOT*/'], emails = false }) {
  let src = fs.readFileSync(path.join(ROOT, file), 'utf8');
  if (emails) src = phpCopy(src, { list: PAGE_EMAILS, file });
  for (const m of ['/*CONFIG*/', '/*AUTH*/', '/*GH*/', ...need, '\n/*HERO*/\n', '\n/*BODY*/\n']) if (!src.includes(m)) throw new Error(file + ' has lost its ' + m.trim() + ' marker');
  const [logic, rest] = src.split('\n/*HERO*/\n');
  const [hero, body] = rest.split('\n/*BODY*/\n');
  const php = v => JSON.stringify(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  // What a listing key is called on these pages: programs and camps, schools, and a school's dates.
  const labels = { ...Object.fromEntries(Object.entries(claimListings()).map(([k, v]) => [k, v.n])), ...Object.fromEntries(schools.flatMap(s => [['s:' + s.id, s.shortName], ['d:' + s.id, s.shortName + ' dates']])) };
  const config = `$TO = ${JSON.stringify(cfg.contactEmail)};
$SITE = ${JSON.stringify(cfg.siteName)};
$SITE_URL = ${JSON.stringify(cfg.siteUrl)};
$REPO = ${JSON.stringify(/^[\w.-]+\/[\w.-]+$/.test(cfg.repo || '') ? cfg.repo : '')};
$AP = json_decode('${php(AP_CONF)}', true);
$EVENTS_ON = ${EVENTS ? 'true' : 'false'};
$EVENTS_IMPORT = ${EVENTS_IMPORT ? 'true' : 'false'};
$GROUP_WHO = ${GROUP_WHO ? 'true' : 'false'};
$LABELS = json_decode('${php(labels)}', true);
$SCHOOLS = json_decode('${php(Object.fromEntries(schools.map(s => [s.id, s.shortName])))}', true);${extra ? '\n' + extra : ''}`;
  const page = adminLayout({ title, description, pathName, hero, body: body.split('<!--CLAIM-WHY-->').join(claimWhyOptions()) });
  return logic.replace('/*EVENTS*/', () => eventsPhp()).replace('/*CLOSURES*/', () => closuresPhp()).replace('/*READBACK*/', () => readbackPhp()).replace('/*MAILER*/', () => mailerPhp()).replace('/*CONFIG*/', () => config).replace('/*AUTH*/', () => editAuthPhp()).replace('/*GH*/', () => ghPhp()).replace('/*AUTOPILOT*/', () => autopilotPhp()).replace('/*MAIL*/', () => mailPhp()).replace('/*CONTENT*/', () => contentPhp()) + '\n' + page;
}
const editNeedsPhp = () => editAutopilotPage('src/server/edit-needs.php', { title: 'Needs you', description: 'Everything waiting for the owner’s say.', pathName: 'edit/needs/', need: ['/*AUTOPILOT*/', '/*READBACK*/', '/*EVENTS*/'],
  extra: `$RB = array('days' => ${READ_BACK.readBackDays}, 'runs' => array(${READ_BACK.queueRunTimes.map(t => `'${t}'`).join(', ')}), 'now' => time(), 'wait' => 1200);
${whoNoticeWords()}` });
// The notice to people in share groups (step C10) as Needs you shows it: its sentences as published, with the emails
// page's made-up names, and its id there. The page is written after the API, which is where the sentences are read.
const WHO_NOTICE = 'Everyone in a group can see who’s in it (one notice to the people already in groups)';
const whoNoticeWords = () => {
  const e = EMAILS.find(x => x.name === WHO_NOTICE);
  if (!e) throw new Error(`src/server/groups-api.php: there is no /*EMAIL ${WHO_NOTICE}*/ for the Needs-you page to show`);
  return `$WHO_EMAIL = '${e.id}';
$WHO_WORDS = json_decode('${JSON.stringify(emailTestLines(e)).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}', true);`;
};
// School closings (step P8): what the watch read and found, Take it back, and the dry run. The watch's own code
// (src/server/closures.php) goes in at /*CLOSURES*/, so the dry run reads the District exactly as the watch does.
const editClosuresPhp = () => {
  const php = v => JSON.stringify(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  return editAutopilotPage('src/server/edit-closures.php', { title: 'School closings', description: 'What the closings watch read, what it found, and taking an alert back.', pathName: 'edit/closures/', need: ['/*CLOSURES*/'],
    extra: `$CL = json_decode('${php(closuresConf())}', true);` });
};
const editAutopilotPhp = () => editAutopilotPage('src/server/edit-autopilot.php', { title: 'What the autopilot merged', description: 'Every merge the autopilot made, with Undo.', pathName: 'edit/autopilot/' });
// The switches (data/switches.json) as this build turned them, for the switches page and the admin home. "live" is
// what the published site does; the switches page compares it with main to say a change is on its way.
const switchesConfig = () => {
  const php = v => JSON.stringify(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const about = typeof SWITCH_FILE.about === 'string' && SWITCH_FILE.about ? SWITCH_FILE.about : 'Feature switches, turned on and off from /edit/switches/. See docs/setup.md, "Switches".';
  return `$SWITCHES = json_decode('${php(SWITCHES.map(s => ({ ...s, live: switchOn(s) })))}', true);
$ASKS_ON = ${PICKUP_ASKS ? 'true' : 'false'};
const SW_FILE = 'data/switches.json';
const SW_ABOUT = '${about.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}';`;
};
const editSwitchesPhp = () => editAutopilotPage('src/server/edit-switches.php', { title: 'Switches', description: 'Turn the site’s features on and off.', pathName: 'edit/switches/', extra: switchesConfig(), need: [] });
const editHomePhp = () => editAutopilotPage('src/server/edit-home.php', { title: 'Admin home', description: 'Every page the owner keeps the site with, and what’s waiting.', pathName: 'edit/home/', extra: switchesConfig() + `\n$STAGING_URL = ${JSON.stringify(STAGING_URL)};\n${homeSearchConfig()}`, need: ['/*AUTOPILOT*/', '/*LISTINGS*/'] }).replace('/*LISTINGS*/', () => listingsPhp());
// The search on the admin home (step A3): every listing by its key, name and neighborhoods, and every school by its id
// and both its names, as this build has them.
const homeSearchConfig = () => {
  const php = v => JSON.stringify(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  return `$FIND = json_decode('${php(Object.entries(teamListings()).map(([k, x]) => [k, x.n, x.h.map(h => hoodNameOf(h)).join(', ')]))}', true);
$FIND_SCHOOLS = json_decode('${php(schools.map(s => [s.id, s.shortName, s.name]))}', true);`;
};
// Every listing as the team's pages need it (step A3; src/server/edit-listings.php), by its key: its name (n), the parts
// of the year it fills (k: after, weekend, off, summer), its neighborhoods (h, as slugs), each school whose page it is
// on and how (sc), whether an address at its website is proof enough for a claim (m), the day its facts were last
// checked (v), its page (u), where its record is on GitHub (g), how many reviews it has on the site (r), what it hasn't
// posted (np), and whether it is one of the hidden test listings (t). Public facts only: who runs it is the database's.
const teamHoods = new Map();
const hoodNameOf = h => teamHoods.get(h) || h;
let teamListingsMade = null;
function teamListings() {
  if (teamListingsMade) return teamListingsMade;
  const claims = claimListings();
  const lineOf = file => {   // the line each record's id is on, for the link to GitHub
    const at = {}; if (!fs.existsSync(path.join(ROOT, file))) return () => '';
    fs.readFileSync(path.join(ROOT, file), 'utf8').split('\n').forEach((l, i) => { const m = /^\s*"id": "([^"]+)",?\s*$/.exec(l); if (m && !at[m[1]]) at[m[1]] = i + 1; });
    return id => (/^[\w.-]+\/[\w.-]+$/.test(cfg.repo || '') && at[id] ? `https://github.com/${cfg.repo}/blob/main/${file}#L${at[id]}` : '');
  };
  const hoodsOf = names => names.map(n => { const h = hoodSlug(n); teamHoods.set(h, n); return h; });
  const [inPrograms, inCamps, inTests] = ['data/programs.json', 'data/camps.json', 'data/test-listings.json'].map(lineOf);
  const one = (key, x) => [key, { n: claims[key].n, m: claims[key].m, v: x.lastVerified || x.checked || '', r: 0, ...(x.notPosted ? { np: x.notPosted.map(f => NOT_POSTED_WORDS[f] || f) } : {}), ...x.team }];
  const program = (p, g, extra = {}) => one('p:' + p.id, { ...p, team: { k: [...(campOnly(p) ? [] : ['after']), ...(p.weekend ? ['weekend'] : []), ...(p.daysOff ? ['off'] : [])], h: hoodsOf(programHoods(p)),
    sc: Object.fromEntries(Object.entries(p.schools || {}).map(([sid, l]) => [sid, l.relation])), u: `programs/${p.id}/`, g, r: allReviewsFor(p.id).length, ...extra } });
  teamListingsMade = Object.fromEntries([
    ...programs.map(p => program(p, inPrograms(p.id))),
    ...summerCamps.map(c => one('c:' + c.id, { ...c, team: { k: ['summer'], h: hoodsOf(c.neighborhoods || []), sc: {}, u: campPath(c), g: inCamps(c.id) } })),
    ...testListings.map(p => program(p, inTests(p.id), { t: 1 })),
  ]);
  return teamListingsMade;
}
const listingsPhp = () => fs.readFileSync(path.join(ROOT, 'src/server/listings.php'), 'utf8');
// Listings (step A3): every listing and where it stands, and one page for each. The shared code (src/server/listings.php)
// goes in at /*LISTINGS*/, and at /*API*/ the API's own functions for a listing's numbers, space, asks and events, so
// the team and a listing's manager are given one answer; $CFG holds the settings those functions read.
const editListingsPhp = () => {
  const php = v => JSON.stringify(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const list = teamListings(), byName = (a, b) => a[1].localeCompare(b[1]);
  const used = new Set(Object.values(list).flatMap(x => x.h));
  const extra = `$LIST = json_decode('${php(list)}', true);
$KINDS = json_decode('${php(KIND_NAME)}', true);
$HOODS = json_decode('${php(Object.fromEntries([...teamHoods].filter(([h]) => used.has(h)).sort(byName)))}', true);
$SCHOOLS_AZ = json_decode('${php(Object.fromEntries(schools.map(s => [s.id, s.shortName]).sort(byName)))}', true);
$TESTS = json_decode('${php(Object.fromEntries(testListings.map(p => ['p:' + p.id, p.name])))}', true);
$PREMIUM_ON = ${GROUPS.premium !== 'off' ? 'true' : 'false'};
$CFG = json_decode('${php({ premium: GROUPS.premium, premiumAlways: testListings.filter(p => p.premium === true).map(p => 'p:' + p.id), requests: REQUESTS, eventsOn: EVENTS, eventsRules: EVENT_RULES, events: EVENTS ? Object.fromEntries(shownEvents.map(e => [e.id, { s: e.slug, t: e.title, k: e.kind }])) : {} })}', true);
$RB = array('days' => ${READ_BACK.readBackDays}, 'runs' => array(${READ_BACK.queueRunTimes.map(t => `'${t}'`).join(', ')}), 'now' => time(), 'wait' => 1200);`;
  return editAutopilotPage('src/server/edit-listings.php', { title: 'Listings', description: 'Every program and camp, who has claimed theirs, and one page for each.', pathName: 'edit/listings/', extra, need: ['/*CONTENT*/', '/*EVENTS*/', '/*READBACK*/', '/*LISTINGS*/', '/*API*/'] })
    .replace('/*LISTINGS*/', () => listingsPhp())
    .replace('/*API*/', () => apiConstsPhp(['HIT_KINDS', 'SPACE_DAYS', 'UNPAID_DAYS', 'REQUEST_KINDS']) + '\n' + apiFunctionsPhp(['now', 'today_ny', 'q', 'row', 'val', 'listings', 'school_names', 'stats_of', 'premium_mode', 'is_premium', 'stats_more', 'space_of',
      'request_on', 'request_serves', 'request_answer_of', 'requests_for_listing', 'events_on', 'events_rules', 'events_limit', 'events_used', 'event_built', 'event_state_words']));
};
// Numbers by school (step P9a): every school with a page, as this build has it (n: its name, a: the day its page went
// live, r: the reviews on the site for the programs on its page, l: those programs' ids, every one running there, picking
// up there or near it). The counts are the API's own functions, pasted in at /*API*/.
const editSchoolsPhp = () => {
  const php = v => JSON.stringify(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const rows = Object.fromEntries(schools.map(s => { const ps = forSchool(s); return [s.id, { n: s.shortName, a: s.added || '', r: ps.reduce((n, p) => n + allReviewsFor(p.id).length, 0), l: ps.map(p => p.id) }]; }));
  return editAutopilotPage('src/server/edit-schools.php', { title: 'Numbers by school', description: 'How each school is growing, and where new accounts come from.', pathName: 'edit/stats/schools/', extra: `$SCHOOL_ROWS = json_decode('${php(rows)}', true);`, need: ['/*API*/'] })
    .replace('/*API*/', () => apiFunctionsPhp(['q', 'val', 'today_ny', 'days_from', 'families_active', 'school_numbers']));
};
// People (step A1): everyone on the team and what each can do, for owners. The permissions in plain words, and the
// presets, from TEAM_PERMS and TEAM_PRESETS at the top of the edit pages' section.
const editPeoplePhp = () => {
  const php = v => JSON.stringify(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const extra = `$PERMS = json_decode('${php(TEAM_PERMS)}', true);
$PRESETS = json_decode('${php(TEAM_PRESETS)}', true);
${sentCountPhp()}`;
  return editAutopilotPage('src/server/edit-people.php', { title: 'People', description: 'Who is on the team, and what each person can do.', pathName: 'edit/people/', extra, need: ['/*MAILER*/'], emails: true });
};

// ---------- summer camps: one page, built from data/camps.json ----------
// Each camp carries the summer its details describe ("season"). Until a camp posts next summer, last summer's weeks,
// hours and price stay up as a guide and the card says which summer they are.
const campsPath = 'summer-camps/';
const weekendPath = 'weekends/';
// The area filter groups a citywide list into a handful of parts of the city. A neighborhood missing here falls under
// "Elsewhere in the city"; a camp with no neighborhood (it runs all over) shows under every area.
const CAMP_AREAS = [
  ['Center City and nearby', ['Center City', 'Rittenhouse', 'Washington Square West', 'Logan Square', 'Old City', 'Penn’s Landing', 'Fitler Square', 'Callowhill', 'Fairmount', 'Society Hill']],
  ['South Philly', ['Queen Village', 'Bella Vista', 'Passyunk Square', 'East Passyunk', 'Pennsport', 'Dickinson Narrows', 'Hawthorne', 'Graduate Hospital', 'Whitman', 'Lower Moyamensing', 'Point Breeze', 'Newbold', 'Girard Estate', 'Packer Park', 'Grays Ferry', 'South Philadelphia']],
  ['Kensington, Fishtown and North', ['South Kensington', 'Kensington', 'Fishtown', 'Northern Liberties', 'Fairhill', 'Port Richmond', 'North Philadelphia', 'Olney']],
  ['Northwest', ['Mount Airy', 'Germantown', 'Chestnut Hill', 'Roxborough', 'Manayunk', 'East Falls']],
  // Southwest Philadelphia (Elmwood, beside Cobbs Creek) shows with West Philly rather than as an area of one.
  ['West Philly', ['Cobbs Creek', 'West Fairmount Park', 'University City', 'West Philadelphia', 'Elmwood']],
  ['Northeast', ['Fox Chase']],
];
{
  const known = new Set(CAMP_AREAS.flatMap(a => a[1]));
  const odd = [...new Set([...summerCamps, ...programs.filter(p => p.weekend)].flatMap(x => x.neighborhoods || []).filter(n => !known.has(n)))];
  if (odd.length) console.log(`Note: ${odd.join(', ')} ${odd.length === 1 ? 'is' : 'are'} not in a part of the city (CAMP_AREAS in build.mjs), so camps and weekend classes there show under "Elsewhere in the city".`);
}
// A camp outside the city sits in an area of its own: the Pennsylvania suburbs or New Jersey.
const OUTSIDE_AREA = t => /, NJ$/.test(t) ? 'New Jersey' : 'Pennsylvania suburbs';
const campAreas = c => { if (c.town) return [OUTSIDE_AREA(c.town)]; const n = c.neighborhoods || []; if (!n.length) return CAMP_AREAS.map(a => a[0]); const out = new Set(n.map(x => (CAMP_AREAS.find(a => a[1].includes(x)) || ['Elsewhere in the city'])[0])); return [...out]; };
// Who stands behind a camp, in the words a parent sees ("vouch"; only the gate's checks put one there).
// A camp past the usual reach that asked to be listed ("travel"): how far it is, and why it's here anyway.
const travelLine = c => {
  if (c.travel !== true) return '';
  const pts = coordsOf(c.address || ''), miles = pts.length ? Math.round(Math.min(...pts.map(reachMiles))) : 0;
  return miles ? T(`About {miles} miles from City Hall, a little past the {reach} miles the site usually covers. The camp asked to be listed, so it’s here for families happy to make the drive.`, { miles, reach: CAMP_REACH.miles })
    : T(`A little past the {reach} miles the site usually covers. The camp asked to be listed, so it’s here for families happy to make the drive.`, { reach: CAMP_REACH.miles });
};
const vouchLine = c => c.vouch && VOUCH[c.vouch.kind] ? T(VOUCH[c.vouch.kind], { guide: esc((guideOf(c.vouch.url || '') || {}).name || '') }) : '';   // T() marks it up
const seasonPill = c => c.season ? `<span class="pill season ${campsFile && c.season > campsFile.season ? 'next' : 'nearby'}">${c.season > campsFile.season ? 'Summer ' + c.season : c.season + ' details'}</span>` : `<span class="pill season none">No dates yet</span>`;
// ---------- summer schedule: which weeks each camp runs, worked out from the dates it lists ----------
// A camp's weeks come from the first date range in its "weeks" line ("June 8 to August 28, 2026 … none June 29 to
// July 3"). A camp whose weeks can't be written as one range carries a "runs" list instead ([[first day, last day], …],
// with "skips" for the Mondays of weeks off). A line with no range in it gives no weeks, and the schedule says so.
// The schedule is for the coming summer. A camp that has posted that summer shows its real weeks; one still showing
// last summer is moved 52 weeks on, onto the same week of the calendar, and marked as last summer's dates.
const summerPath = 'summer-schedule/';
const weeksPath = 'summer-camps/weeks/';   // the chart of which camp runs which week, on its own page
const freeCampsPath = 'summer-camps/free-and-low-cost/';   // free and low-cost camps on a page of their own
// What counts as low-cost on that page: free, a posted weekly price at or under LOW_WEEKLY, or help with the cost for
// families who need it (a sibling or early-bird discount isn't that). Day camps on days off count only when their own
// cost line says free.
const LOW_WEEKLY = 250;
const HELP_WITH_COST = /scholarship|tuition assistance|financial (?:aid|assistance)|fee waiver|sliding|need-based|reduced[- ](?:price|fee|rate)|subsid/i;
const lowCost = () => {
  const free = summerCamps.filter(c => campPrice(c) === 'Free');
  const cheap = summerCamps.filter(c => c.weekly > 0 && c.weekly <= LOW_WEEKLY).sort((a, b) => a.weekly - b.weekly);
  const helped = summerCamps.filter(c => !free.includes(c) && !cheap.includes(c) && HELP_WITH_COST.test(c.aid || '')).sort((a, b) => a.name.localeCompare(b.name));
  const offFree = campPrograms.filter(p => /\bfree\b/i.test(String(p.daysOff.cost || '')));
  return { free, cheap, helped, offFree, count: free.length + cheap.length + helped.length + offFree.length };
};
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const utcDay = iso => new Date(iso + 'T12:00:00Z');
const plusDays = (iso, n) => new Date(utcDay(iso).getTime() + n * 864e5).toISOString().slice(0, 10);
const mondayOf = iso => plusDays(iso, -((utcDay(iso).getUTCDay() + 6) % 7));
function campWeeks(c) {
  const year = c.season;
  if (!year) return [];
  const md = (m, d) => `${year}-${String(MONTH_NAMES.indexOf(m) + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  let runs = [], skips = [];
  if (Array.isArray(c.runs)) {
    if (c.runs.some(r => !String(r[0]).startsWith(year + '-') || !String(r[1]).startsWith(year + '-'))) { console.warn(`Note: ${c.name} has "runs" dates outside its ${year} season, so the summer schedule ignores them.`); return []; }
    runs = c.runs; skips = (c.skips || []).map(mondayOf);
  } else {
    const M = MONTH_NAMES.join('|');
    const range = () => new RegExp(`(${M}) (\\d{1,2}) to (?:(${M}) )?(\\d{1,2})(?:, (\\d{4}))?`);
    // What a line says about time off is read apart from the dates the camp runs.
    const off = [];
    const main = String(c.weeks || '').replace(/\b(?:none|no (?:regular )?camp|closed)\b([^.]*)/gi, (all, rest) => { off.push(rest); return ' '; });
    const r = range().exec(main);
    if (r && (!r[5] || +r[5] === year)) runs.push([md(r[1], r[2]), md(r[3] || r[1], r[4])]);
    for (const part of off) {
      if (/weeks? of/i.test(part)) for (const x of part.matchAll(new RegExp(`(${M}) (\\d{1,2})`, 'g'))) skips.push(mondayOf(md(x[1], x[2])));
      else { const o = range().exec(part); if (o) { const a = md(o[1], o[2]), b = md(o[3] || o[1], o[4]); for (let w = mondayOf(a); w <= b; w = plusDays(w, 7)) if ([0, 1, 2, 3, 4].filter(i => plusDays(w, i) >= a && plusDays(w, i) <= b).length >= 3) skips.push(w); } }   // a single day off doesn't cancel the week
    }
  }
  const out = new Set();
  for (const [a, b] of runs) for (let w = mondayOf(a); w <= b; w = plusDays(w, 7)) if ([0, 1, 2, 3, 4].some(i => plusDays(w, i) >= a && plusDays(w, i) <= b)) out.add(w);
  for (const s of skips) out.delete(s);
  return [...out].sort();
}
const summerYear = +TODAY.slice(0, 4) + (TODAY.slice(5) > '08-31' ? 1 : 0);
const summerPlan = (() => {
  let labor = `${summerYear}-09-01`; while (utcDay(labor).getUTCDay() !== 1) labor = plusDays(labor, 1);   // Labor Day
  const lastDay = daysOff?.lastDay?.startsWith(summerYear + '-') ? daysOff.lastDay : null;
  let w = mondayOf(lastDay || `${summerYear}-06-08`);
  if (lastDay && utcDay(lastDay).getUTCDay() >= 4) w = plusDays(w, 7);   // school runs through Thursday or Friday, so camp starts the week after
  const weeks = [];
  for (; w < labor; w = plusDays(w, 7)) weeks.push(w);
  const label = m => { const a = utcDay(m), b = utcDay(plusDays(m, 4)); const mo = d => MONTH_NAMES[d.getUTCMonth()]; return a.getUTCMonth() === b.getUTCMonth() ? `${mo(a)} ${a.getUTCDate()}–${b.getUTCDate()}` : `${mo(a)} ${a.getUTCDate()} – ${mo(b)} ${b.getUTCDate()}`; };
  const camps = [...summerCamps].sort((a, b) => a.name.localeCompare(b.name)).map(c => {
    const gap = summerYear - (c.season || 0);
    const on = gap === 0 || gap === 1 ? campWeeks(c).map(m => weeks.indexOf(plusDays(m, 364 * gap))).filter(i => i > -1) : [];
    return { c, on, exact: gap === 0 };
  });
  return { weeks, label, lastDay, camps, dated: camps.filter(x => x.on.length), undated: camps.filter(x => !x.on.length) };
})();
// ---------- my kids' calendar: the whole year from every plan, for a signed-in parent ----------
// The page is a shell. What is on it comes from the plans in the browser and, once someone signs in, the ones kept in
// their profile: the after-school week, the days off, the summer, and the sign-up dates of whatever was picked. It has
// no address of its own for any family: nothing about a child is ever in the page that is served, or in a link.
const yearPath = 'calendar/';
const YEAR_PAGE = !!(GROUPS && daysOff);
// ---------- Kids' Playground: a page of each child's own, inside a parent's account ----------
// For the child: shiny pins that level up (bronze, silver, gold, emerald, diamond) for the kinds of program they have been to, the
// seasons and the neighborhoods; a level that climbs; a cartoon map of Philadelphia whose clouds clear over the
// neighborhoods they have been to, with secret spots that unlock with classes nearby; a Repeater Reward for going back;
// a bulb of their own that dresses up as they level up; and showdowns (eleven Philly contests, from the Art Museum
// steps and a cheesesteak to a Boathouse Row regatta, a pothole dodge and a mural) where the child picks which of two programs they had more fun at, which ranks their favorites. Everything on it comes from what a parent has confirmed (the "passport"
// endpoint in groups-api.php, Kids' Playground's first name, kept encrypted with the rest of a household's plans). The page
// is quiet (no analytics, no recordings, nothing to Klaviyo), out of search, and in kid mode no link leaves the site.
// The lightbulbs, pins, map and sounds are all made in src/kids-corner.js; the map's shapes are data/philly-map.json
// (scripts/philly-map.py makes it, and says where they come from).
const KIDS = !!GROUPS && !PREVIEW;
const kidsPath = 'kids-playground/';
const KIDS_V = KIDS ? stamp('src/kids-corner.js') : '';
const PHILLY = KIDS && fs.existsSync(path.join(ROOT, 'data/philly-map.json')) ? readJson('data/philly-map.json') : null;
const PHILLY_V = PHILLY ? stamp('data/philly-map.json') : '';
// Which neighborhood on the map a place is in: by its point when it has one, else by the neighborhood's name.
// The names the site uses that the map splits or calls something else go to the part most listings are in.
const MAP_ALIAS = {
  'center-city': 'center-city-east', 'fishtown': 'fishtown-lower-kensington', 'mount-airy': 'west-mount-airy', 'germantown': 'germantown-westside',
  'kensington': 'west-kensington', 'south-kensington': 'ludlow', 'north-philadelphia': 'north-central', 'penn-s-landing': 'old-city',
  'west-fairmount-park': 'west-park', 'west-philadelphia': 'walnut-hill', 'south-philadelphia': 'passyunk-square',
};
const mapHood = (() => {
  if (!PHILLY) return () => null;
  const { lon0, lat1, cos, k, pad } = PHILLY.proj;
  const xy = ll => [(ll[1] - lon0) * cos * k + pad, (lat1 - ll[0]) * k + pad];
  const shapes = PHILLY.hoods.map(h => ({ id: h.id, a: h.a, rings: h.d.split('Z').filter(Boolean).map(r => r.replace(/^M/, '').split('L').map(pt => pt.split(',').map(Number))) }));
  const inside = (pt, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) c = !c; } return c; };
  const ids = new Set(PHILLY.hoods.map(h => h.id));
  for (const [from, to] of Object.entries(MAP_ALIAS)) if (!ids.has(to)) console.log(`Note: the Kids' Playground map has no neighborhood "${to}" for "${from}" (MAP_ALIAS in build.mjs).`);
  const missed = new Set();
  const fn = (ll, name) => {
    if (ll) { const pt = xy(ll); const hits = shapes.filter(h => h.rings.some(r => inside(pt, r))).sort((x, y) => x.a - y.a); if (hits.length) return hits[0].id; }
    if (!name) return null;
    const sl = hoodSlug(name), id = ids.has(sl) ? sl : MAP_ALIAS[sl] && ids.has(MAP_ALIAS[sl]) ? MAP_ALIAS[sl] : null;
    if (!id) missed.add(name);
    return id;
  };
  fn.missed = missed;
  fn.byName = name => { if (!name) return null; const sl = hoodSlug(name); return ids.has(sl) ? sl : MAP_ALIAS[sl] && ids.has(MAP_ALIAS[sl]) ? MAP_ALIAS[sl] : null; };
  return fn;
})();
// The map's secret spots. The city is in areas, each with a few famous things that start as a "?" and unlock as a
// child goes to more classes nearby: the first with one, the next with two, the last with three. Each area is the
// neighborhoods Philadelphians would call it, by name (AREA_HOODS): South Philly is below South Street, Center City is
// Vine to South between the rivers (less Old City, Society Hill and the Parkway's Logan Square), and so on. A class
// counts for its neighborhood's area, so the rule is one a parent can check; a neighborhood in no area (West Philly,
// North Philly, the River Wards for now) counts for none. The map's own landmarks (data/philly-map.json) are most of the
// famous things; MAP_EXTRA places the rest by latitude and longitude. kids-corner.js draws each one and says something
// about it.
const MAP_AREAS = [
  { id: 'parkway', name: 'the Art Museum and the Parkway', mark: 'the Art Museum', at: [39.9680, -75.1850], items: ['art-museum', 'boathouses', 'zoo'] },
  { id: 'center', name: 'Center City', mark: 'City Hall', at: [39.9530, -75.1680], items: ['city-hall', 'love', 'franklin'] },
  { id: 'oldcity', name: 'Old City and Society Hill', mark: 'the Liberty Bell', at: [39.9510, -75.1440], items: ['liberty-bell', 'elfreth', 'bridge'] },
  { id: 'south', name: 'South Philly', mark: 'the cheesesteak shops', at: [39.9250, -75.1650], items: ['cheesesteak', 'italian-market', 'stadiums'] },
  { id: 'northwest', name: 'Northwest Philly', mark: 'the Wissahickon', at: [40.0400, -75.2150], items: ['wissahickon', 'covered-bridge'] },
  { id: 'southwest', name: 'Southwest Philly', mark: 'the wildlife refuge', at: [39.8950, -75.2300], items: ['heinz', 'airport'] },
  { id: 'northeast', name: 'Northeast Philly', mark: 'Pennypack Park', at: [40.0500, -75.0500], items: ['pennypack'] },
];
const MAP_EXTRA = {
  elfreth: ['Elfreth’s Alley', 39.9527, -75.1425], 'italian-market': ['The Italian Market', 39.9380, -75.1580], 'covered-bridge': ['The covered bridge', 40.0647, -75.2177],
  heinz: ['The wildlife refuge', 39.8920, -75.2570], pennypack: ['Pennypack Park', 40.0640, -75.0500],
};
const AREA_HOODS = {
  parkway: ['fairmount', 'spring-garden', 'logan-square', 'east-park'],
  center: ['center-city-east', 'chinatown', 'rittenhouse', 'fitler-square', 'washington-square-west'],
  oldcity: ['old-city', 'society-hill'],
  south: ['queen-village', 'bella-vista', 'hawthorne', 'graduate-hospital', 'pennsport', 'dickinson-narrows', 'passyunk-square',
    'east-passyunk', 'point-breeze', 'newbold', 'west-passyunk', 'girard-estates', 'lower-moyamensing', 'whitman', 'greenwich',
    'packer-park', 'stadium-district', 'navy-yard', 'grays-ferry', 'riverfront'],
  northwest: ['chestnut-hill', 'west-mount-airy', 'east-mount-airy', 'cedarbrook', 'blue-bell-hill', 'germantown-morton',
    'germantown-penn-knox', 'germantown-westside', 'west-central-germantown', 'southwest-germantown', 'east-germantown', 'wister',
    'roxborough', 'upper-roxborough', 'roxborough-park', 'manayunk', 'wissahickon', 'wissahickon-hills', 'wissahickon-park',
    'andorra', 'dearnley-park', 'germany-hill', 'east-falls'],
  southwest: ['kingsessing', 'elmwood', 'eastwick', 'paschall', 'southwest-schuylkill', 'bartram-village', 'penrose', 'clearview',
    'airport', 'industrial'],
  northeast: ['mayfair', 'holmesburg', 'tacony', 'wissinoming', 'oxford-circle', 'rhawnhurst', 'fox-chase', 'bustleton', 'somerton',
    'torresdale', 'west-torresdale', 'pennypack', 'pennypack-park', 'pennypack-woods', 'burholme', 'crestmont-farms', 'academy-gardens',
    'aston-woodbridge', 'lexington-park', 'millbrook', 'modena', 'morrell-park', 'normandy-village', 'byberry', 'winchester-park',
    'parkwood-manor', 'mechanicsville', 'franklin-mills', 'northeast-phila-airport', 'frankford', 'crescentville', 'lawndale',
    'summerdale', 'northwood'],
};
const HOOD_AREA = (() => {
  const out = {}, ids = new Set(PHILLY ? PHILLY.hoods.map(h => h.id) : []);
  for (const [area, hoods] of Object.entries(AREA_HOODS)) for (const id of hoods) {
    if (PHILLY && !ids.has(id)) console.log(`Note: AREA_HOODS in build.mjs names "${id}" (${area}), which isn't a neighborhood on the Kids' Playground map.`);
    if (out[id]) console.log(`Note: AREA_HOODS in build.mjs puts "${id}" in both ${out[id]} and ${area}.`);
    out[id] = area;
  }
  return out;
})();
// A site's area goes by the neighborhood the program itself names (what parents see on its page: Everland's "Queen
// Village" is South Philly, though its address is a few doors north of South Street), when that's one on the map; else
// by the neighborhood its address falls in.
const mapArea = (ll, hood, name) => { const named = mapHood.byName ? mapHood.byName(name) : null; return (named ? HOOD_AREA[named] : hood && HOOD_AREA[hood]) || ''; };
const mapAreas = () => {
  if (!PHILLY) return [];
  const { lon0, lat1, cos, k, pad } = PHILLY.proj, r1 = n => Math.round(n * 10) / 10;
  const hoodsOf = id => Object.keys(HOOD_AREA).filter(h => HOOD_AREA[h] === id);
  return MAP_AREAS.map(a => ({ id: a.id, name: a.name, mark: a.mark, hoods: hoodsOf(a.id), items: a.items.map(id => {
    const lm = PHILLY.landmarks.find(l => l.id === id);
    if (lm) return { id, n: lm.name, x: lm.x, y: lm.y };
    const e = MAP_EXTRA[id];
    if (!e) throw new Error(`Kids' Playground map: no place for "${id}" (MAP_EXTRA in build.mjs)`);
    return { id, n: e[0], x: r1((e[2] - lon0) * cos * k + pad), y: r1((lat1 - e[1]) * k + pad) };
  }) }));
};
// Surprises: every neighborhood with a class or camp in it hides one (two where there are two or more listings), a
// little Philly thing that turns up on the map once a child has been to a class there (the second with a second
// class there). Which ones a neighborhood gets is fixed by its name, so it never changes between builds.
// kids-corner.js draws each kind (SURPRISE) and names it.
const SURPRISE_KINDS = ['pretzel', 'waterice', 'hoagie', 'trolley', 'stoop', 'mural', 'hoop', 'kite', 'duck', 'cat', 'bike', 'tree', 'flowers', 'boombox', 'hydrant', 'pigeon'];
const surpriseHoods = (listings, schoolsOut) => {
  if (!PHILLY) return {};
  const byHood = {};
  const add = (m, key) => { if (m) (byHood[m] = byHood[m] || new Set()).add(key); };
  for (const [k, l] of Object.entries(listings)) for (const st of l.sites) add(st.m, k);
  for (const [id, sc] of Object.entries(schoolsOut)) add(sc.m, 's:' + id);
  const hash = t => { let h = 2166136261; for (const ch of t) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
  const out = {};
  for (const h of PHILLY.hoods) {
    if (!byHood[h.id]) continue;
    const K = SURPRISE_KINDS.length, a = hash(h.id) % K, b = (a + 1 + hash(h.id + '+') % (K - 1)) % K;
    out[h.id] = { n: h.name, c: h.c, s: byHood[h.id].size >= 2 ? [SURPRISE_KINDS[a], SURPRISE_KINDS[b]] : [SURPRISE_KINDS[a]] };
  }
  return out;
};
// The pins. Each has five levels (bronze, silver, gold, emerald, diamond) at the counts in "tiers". "group" is its
// shape and its section on the Pins tab: a kind of program (a circle), a season (a shield), exploring (a star), a combo
// of kinds (a rounded square), being a super fan (a hexagon) and the secret Philly pins (a keystone), which show as a
// "?" with a hint until they're found. "how" says what kids-corner.js counts for the new ones (stats()); "get" is how to
// earn the first level, in the child's words, and "one"/"many" name what is counted ("2 more secret spots for GOLD!").
const KIDS_PIN = {   // the pin's name, and what one of it is called on the page ("1 more music class for silver")
  aftercare: ['After-School Ace', 'after-school program', 'after-school programs'], music: ['Music Maker', 'music class', 'music classes'],
  theater: ['Stage Star', 'theater class', 'theater classes'], art: ['Art Wizard', 'art class', 'art classes'],
  movement: ['Move Master', 'sports class', 'sports classes'], stem: ['Science Whiz', 'science class', 'science classes'],
  academics: ['Brainiac', 'reading class', 'reading classes'], games: ['Game Master', 'games club', 'games clubs'],
  nature: ['Nature Ninja', 'nature class', 'nature classes'], daycamp: ['Happy Camper', 'day camp', 'day camps'],
  clubs: ['Club Champ', 'school club', 'school clubs'], 'rec-center': ['Rec Rockstar', 'rec center program', 'rec center programs'],
};
const KIDS_ICON = {
  backpack: 'M9 2h6a2 2 0 0 1 2 2v2h1a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3h1V4a2 2 0 0 1 2-2zm0 4h6V4H9zm-1 7v5h8v-5z',
  calendar: 'M7 2h2v2h6V2h2v2h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2zm-2 8v10h14V10zm2 2h4v4H7z',
  snow: 'M11 1h2v22h-2zM1 11h22v2H1zm3.2-5.4 1.4-1.4 15.6 15.6-1.4 1.4zm15.6-1.4 1.4 1.4L5.6 21.2l-1.4-1.4z',
  sun: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm-1-6h2v4h-2zm0 18h2v4h-2zM1 11h4v2H1zm18 0h4v2h-4zM4.2 5.6l1.4-1.4 2.9 2.9-1.4 1.4zm11.3 11.3 1.4-1.4 2.9 2.9-1.4 1.4zM4.2 18.4l2.9-2.9 1.4 1.4-2.9 2.9zM15.5 7.1l2.9-2.9 1.4 1.4-2.9 2.9z',
  compass: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.5 5.5-2.8 6.2-6.2 2.8 2.8-6.2zM12 10.8a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z',
  repeat: 'M17 1l4 4-4 4V6H7a2 2 0 0 0-2 2v3H3V8a4 4 0 0 1 4-4h10zM7 23l-4-4 4-4v3h10a2 2 0 0 0 2-2v-3h2v3a4 4 0 0 1-4 4H7z',
};
// The newer pins' icons: each a list of shapes, filled even-odd, so a hole (a window, a crack, a fold) is a cut-out.
const kidsStar = (cx, cy, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = Math.PI * i / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; d += (i ? 'L' : 'M') + (cx + rr * Math.cos(a)).toFixed(2) + ' ' + (cy + rr * Math.sin(a)).toFixed(2); } return d + 'Z'; };
const kidsDot = (cx, cy, r) => `M${cx} ${cy - r}A${r} ${r} 0 1 0 ${cx} ${cy + r}A${r} ${r} 0 1 0 ${cx} ${cy - r}Z`;
const KIDS_ICON2 = {
  map: ['M2 6L8 3L16 6L22 3V18L16 21L8 18L2 21Z M7.3 4.8H8.7V17.2H7.3Z M15.3 7.8H16.7V19.2H15.3Z'],
  glass: [kidsDot(10, 10, 8) + ' ' + kidsDot(10, 10, 5), 'M15.4 16.8L16.8 15.4L22.6 21.2L21.2 22.6Z'],
  gift: ['M3 9H21V13H3Z M11 9H13V13H11Z', 'M4.5 14H19.5V22H4.5Z M11 14H13V22H11Z', 'M12 9C9 3 4 4 6 7.5C7 9 10 9 12 9ZM12 9C15 3 20 4 18 7.5C17 9 14 9 12 9Z'],
  palette: ['M12 2C6 2 2 6.5 2 12S6.5 22 12 22C13.7 22 14.5 21 14.5 19.8C14.5 18.3 13.3 17.8 13.3 16.5C13.3 15.3 14.3 14.5 15.6 14.5H19C21 14.5 22 12.9 22 11C22 6 17.5 2 12 2Z ' + [[7, 9], [11, 6], [16, 7], [6.5, 14]].map(([x, y]) => kidsDot(x, y, 1.7)).join(' ')],
  year: ['M4 5H20V21H4Z M6 10H18V19H6Z', 'M7 2.5H9V7H7Z M15 2.5H17V7H15Z', kidsStar(12, 14.6, 4.2)],
  stars3: [kidsStar(6, 7, 5), kidsStar(18, 7, 5), kidsStar(12, 16.5, 6)],
  flaskbrush: ['M3.5 3H9.5V5H8.5V9L12.5 17C13.1 18.5 12.3 20 10.7 20H2.3C0.7 20 -0.1 18.5 0.5 17L4.5 9V5H3.5Z', 'M21.6 2.4L23.1 3.9L16.6 12.9L15.1 11.4Z', 'M14.3 12.2L15.8 13.7C15.8 16.4 13.6 18.7 11.9 18.5C12.7 17.3 12.5 14 14.3 12.2Z'],
  bookball: ['M1 4C3.5 3.2 6 3.2 8.5 4.8V15C6 13.5 3.5 13.5 1 14.3Z', 'M9.5 4.8C12 3.2 14.5 3.2 17 4V14.3C14.5 13.5 12 13.5 9.5 15Z', kidsDot(17.5, 17.5, 5)],
  uturn: ['M14 3H8A6 6 0 0 0 8 15H16V19L22 13L16 7V11H8A2 2 0 0 1 8 7H14Z'],
  two: [kidsDot(8, 6, 3.5), 'M1.5 21C1.5 15.5 4.4 11.5 8 11.5S14.5 15.5 14.5 21Z', kidsDot(16, 6, 3.5), 'M9.5 21C9.5 15.5 12.4 11.5 16 11.5S22.5 15.5 22.5 21Z'],
  trophy: ['M7 3H17V9A5 5 0 0 1 7 9Z', 'M3 4H7V6H5C5 8 6 9.5 7.3 10L6.8 11.8C4.4 11 3 8.6 3 6Z', 'M21 4H17V6H19C19 8 18 9.5 16.7 10L17.2 11.8C19.6 11 21 8.6 21 6Z', 'M11 13.5H13V17H11Z', 'M7 18H17V21H7Z'],
  house: ['M12 2L22 11H19V21H14V15H10V21H5V11H2Z'],
  bus: ['M5 3H19A2 2 0 0 1 21 5V17A1 1 0 0 1 20 18H4A1 1 0 0 1 3 17V5A2 2 0 0 1 5 3Z M5 6H19V11H5Z', kidsDot(7, 19.7, 2.2), kidsDot(17, 19.7, 2.2)],
  bell: ['M12 2C13 2 13.5 2.6 13.5 3.3V4.2C16.7 5 18.5 7.8 18.5 11V15L21 18.5V20H3V18.5L5.5 15V11C5.5 7.8 7.3 5 10.5 4.2V3.3C10.5 2.6 11 2 12 2Z M12.6 8L11.3 11.2L13 13.4L11.9 16.4H12.9L14.1 13.4L12.4 11.2L13.6 8Z', 'M10.2 20.8A1.8 1.8 0 0 0 13.8 20.8Z'],
  hat: ['M7 12C7 7 8.5 4 12 4S17 7 17 12Z', 'M1 13.5C1 12.4 4 11.5 12 11.5S23 12.4 23 13.5S19.5 16 12 16S1 14.6 1 13.5Z'],
  hoagie: ['M2 12C2 8.5 5 7 12 7S22 8.5 22 12C22 15.5 19 17 12 17S2 15.5 2 12Z M4 11.3H20V12.7H4Z', 'M5 17.5C7 19 9 19 11 17.5C13 19 15 19 17 17.5L17.5 18.5C15.5 20.3 13 20.3 11 19C9 20.3 6.5 20.3 4.5 18.5Z'],
  oars: ['M2 14H22L19 19H5Z', 'M4 4.5L5.5 3L15 12.5L13.5 14Z', 'M20 4.5L18.5 3L9 12.5L10.5 14Z'],
  pine: ['M12 2L18 9H15L20 15H16L21 20H13V23H11V20H3L8 15H4L9 9H6Z'],
  bird: ['M2 12C5 9 8 9 12 12C16 9 19 9 22 12C19 11.5 16 12.5 12 16C8 12.5 5 11.5 2 12Z', kidsDot(12, 8.5, 2.2)],
  feet: ['M8 3C9.7 3 10.5 5 10.5 7.5S9.5 12 8 12S5.5 10 5.5 7.5S6.3 3 8 3Z', 'M6 13.5H10V16A2 2 0 0 1 6 16Z', 'M16 8C17.7 8 18.5 10 18.5 12.5S17.5 17 16 17S13.5 15 13.5 12.5S14.3 8 16 8Z', 'M14 18.5H18V21A2 2 0 0 1 14 21Z'],
  cross: ['M10.5 2H13.5V22H10.5Z', 'M2 12L6 8V10.5H18V8L22 12L18 16V13.5H6V16Z'],
  kite: ['M12 1L18 9L12 17L6 9Z M13 4L10 9.5H12L11 14L14.5 8H12.4Z', 'M11.4 16.5H12.6V23H11.4Z', 'M9 19L11.4 19.6V20.8L9 21.4Z', 'M15 21L12.6 21.6V22.8L15 23.4Z'],
  jay: ['M9 3H19V6H16V15C16 19 13.5 21.5 9.5 21.5C6.5 21.5 4 19.5 4 16H7.5C7.5 17.5 8.3 18.3 9.5 18.3C11.3 18.3 12.5 17 12.5 15V6H9Z', kidsStar(20.5, 17.5, 3.2), kidsStar(4.5, 6, 2.6)],
  // Eddie with his boxing gloves up: the bulb (eyes and smile cut out), its base, and on each side a glove (the thumb a cut)
  // and its cuff
  gloves: [
    'M12 2C15.6 2 18 4.8 18 8.4C18 10.9 16.8 12.3 15.5 13.6C14.9 14.2 14.6 14.8 14.6 15.4H9.4C9.4 14.8 9.1 14.2 8.5 13.6C7.2 12.3 6 10.9 6 8.4C6 4.8 8.4 2 12 2Z M9.9 6.6499999999999995A0.95 0.95 0 1 0 9.9 8.549999999999999A0.95 0.95 0 1 0 9.9 6.6499999999999995Z M14.1 6.6499999999999995A0.95 0.95 0 1 0 14.1 8.549999999999999A0.95 0.95 0 1 0 14.1 6.6499999999999995Z M9.3 10.1Q12 13.3 14.7 10.1Q12 11.7 9.3 10.1Z',
    'M9.3 16.1H14.7V17.6H9.3Z M9.8 18.4H14.2V19.6Q12 21.5 9.8 19.6Z',
    'M0.3 7.3C0.3 4.9 1.8 3.4 3.4 3.4C5 3.4 5.7 4.7 5.7 6.6C5.7 8.4 5.3 9.4 4.8 10.2V12.4H1.2V10.4C0.6 9.6 0.3 8.6 0.3 7.3Z M5.2 7.3Q3.3 7.8 3.2 10.4H3.9Q4.1 8.5 5.3 8.1Z',
    'M0.6 13.1H5.3V15.4H0.6Z',
    'M23.7 7.3C23.7 4.9 22.2 3.4 20.6 3.4C19 3.4 18.3 4.7 18.3 6.6C18.3 8.4 18.7 9.4 19.2 10.2V12.4H22.8V10.4C23.4 9.6 23.7 8.6 23.7 7.3Z M18.8 7.3Q20.7 7.8 20.8 10.4H20.1Q19.9 8.5 18.7 8.1Z',
    'M23.4 13.1H18.7V15.4H23.4Z'],
  // Bingo: a card with its winning diagonal daubed; a new pin; a pin going up; a new level; a keystone (a secret pin)
  bingo: ['M1 1H23V23H1Z M3 3H21V21H3Z', 'M3 8.6H21V10H3Z M3 14H21V15.4H3Z', 'M8.6 3H10V21H8.6Z M14 3H15.4V21H14Z', kidsDot(5.8, 5.8, 2.1), kidsDot(12, 12, 2.1), kidsDot(18.2, 18.2, 2.1)],
  newpin: [kidsDot(12, 12, 10.5) + ' ' + kidsDot(12, 12, 8), kidsStar(12, 12.6, 6)],
  pinup: [kidsStar(12, 15.2, 7.6), 'M12 0.5L17 5.5H14V8.5H10V5.5H7Z'],
  bolt: ['M13.5 1L3.5 13.5H11L9.5 23L20.5 9.5H13Z'],
  star: [kidsStar(12, 12.8, 11)],
  keystone: ['M2 2H22L20 7H23L18 22H6L1 7H4Z M10.2 9.6C10.2 8.4 11 7.6 12.2 7.6C13.5 7.6 14.3 8.4 14.3 9.5C14.3 11.2 12.7 11.3 12.7 13.2H11.4C11.4 10.8 13 10.8 13 9.6C13 9.1 12.7 8.8 12.2 8.8C11.6 8.8 11.4 9.2 11.4 9.6Z M12.05 14.3A0.85 0.85 0 1 0 12.05 16A0.85 0.85 0 1 0 12.05 14.3Z'],
};
const KIDS_PINS = [
  ...TYPES.map(t => ({ id: 'type:' + t.id, group: 'type', label: (KIDS_PIN[t.id] || [t.label])[0], one: (KIDS_PIN[t.id] || [, t.label.toLowerCase()])[1], many: (KIDS_PIN[t.id] || [, , t.label.toLowerCase()])[2], color: t.color, icon: t.icon, tiers: [1, 3, 5, 8, 12] })),
  { id: 'season:after', group: 'season', label: 'Afternoon Adventurer', one: 'after-school class', many: 'after-school classes', color: '#1763B8', icon: KIDS_ICON.backpack, tiers: [1, 3, 5, 8, 12] },
  { id: 'season:weekend', group: 'season', label: 'Weekend Warrior', one: 'weekend class', many: 'weekend classes', color: '#6B3FA0', icon: KIDS_ICON.calendar, tiers: [1, 3, 5, 8, 12] },
  { id: 'season:off', group: 'season', label: 'Day-Off Daredevil', one: 'day-off camp', many: 'day-off camps', color: '#0E7C86', icon: KIDS_ICON.snow, tiers: [1, 3, 5, 8, 12] },
  { id: 'season:summer', group: 'season', label: 'Summer Superstar', one: 'week of summer camp', many: 'weeks of summer camp', color: '#C2410C', icon: KIDS_ICON.sun, tiers: [1, 3, 5, 8, 12] },
  { id: 'explore', group: 'explore', label: 'Neighborhood Hopper', one: 'neighborhood', many: 'neighborhoods', color: '#1F7A3A', icon: KIDS_ICON.compass, tiers: [2, 4, 6, 9, 12], get: 'Go to classes in different neighborhoods to get this pin!' },
  // going back: each day a week a program meets, each term or year, each week of the same camp, after the first
  { id: 'repeat', group: 'repeat', label: 'Repeater Reward', one: 'repeat', many: 'repeats', color: '#CC3000', icon: KIDS_ICON.repeat, tiers: [1, 5, 10, 15, 25], get: 'Go back to a class you’ve been to before to get this pin!' },
  // the newer ones, counted in stats() by "how"
  ...[
    ['pin:year-rounder', 'season', 'Year-Rounder', 'year', '#2B8A3E', [2, 3, 4, 6, 8], 'season', 'seasons', 'Do after school, a weekend class, a day-off camp or summer camp. Each kind in each school year counts!'],
    ['pin:city-sampler', 'explore', 'City Sampler', 'map', '#0B7285', [2, 3, 4, 5, 7], 'part of the city', 'parts of the city', 'Go to classes in two different parts of Philly!'],
    ['pin:secret-spotter', 'explore', 'Secret Spotter', 'glass', '#5F3DC4', [1, 3, 6, 10, 15], 'secret spot', 'secret spots', 'Find a secret spot on your map!'],
    ['pin:surprise-sleuth', 'explore', 'Surprise Sleuth', 'gift', '#C2255C', [1, 3, 6, 10, 15], 'surprise', 'surprises', 'Find a surprise in a neighborhood on your map!'],
    ['pin:mix-master', 'combo', 'Mix Master', 'palette', '#E8590C', [2, 4, 6, 8, 10], 'kind of class', 'kinds of classes', 'Try two different kinds of classes!'],
    ['pin:triple-threat', 'combo', 'Triple Threat', 'stars3', '#AE3EC9', [1, 2, 3, 4, 5], 'round of music, theater and dance', 'rounds of music, theater and dance', 'Do a music class, a theater class AND a dance or sports class!'],
    ['pin:lab-easel', 'combo', 'Lab & Easel', 'flaskbrush', '#1971C2', [1, 2, 3, 4, 5], 'science + art pair', 'science + art pairs', 'Do a science class AND an art class!'],
    ['pin:brains-bounce', 'combo', 'Brains & Bounce', 'bookball', '#F08C00', [1, 2, 3, 4, 5], 'reading + sports pair', 'reading + sports pairs', 'Do a reading class AND a sports class!'],
    ['pin:comeback-kid', 'repeat', 'Comeback Kid', 'uturn', '#D9480F', [1, 2, 3, 5, 8], 'comeback', 'comebacks', 'Go back to a class you loved in a new school year!'],
    ['pin:tag-team', 'repeat', 'Tag Team', 'two', '#087F5B', [1, 2, 3, 5, 8], 'class with a brother or sister', 'classes with a brother or sister', 'Go to a class with your brother or sister!'],
    ['pin:showdown-judge', 'repeat', 'Showdown Judge', 'trophy', '#B8860B', [2, 4, 6, 9, 12], 'class ranked', 'classes ranked', 'Pick your favorites in a showdown!'],
    ['pin:home-base', 'repeat', 'Home Base', 'house', '#364FC7', [1, 2, 3, 5, 8], 'class at your school', 'classes at your school', 'Go to a class right in your own school!'],
    ['pin:pickup-pro', 'repeat', 'Pickup Pro', 'bus', '#E67700', [1, 2, 3, 5, 8], 'class that picked you up', 'classes that picked you up', 'Go to a class that picks you up from school!'],
  ].map(([id, group, label, icon, color, tiers, one, many, get]) => ({ id, group, label, one, many, color, icon: KIDS_ICON2[icon], eo: 1, tiers, how: id.slice(4), get })),
  // The secret Philly pins: a "?" and a riddle until found; then the plain rule ("rule") says how to level up. Most are a
  // mix of a kind of class and a part of the Kids' Playground map ("mix:type:area", or "mix:type:area:area" for Bulboa
  // Knockout's rounds: the count is the fewest of them, so one music class in Old City is a pair by itself); a class
  // counts for its neighborhood's area (AREA_HOODS).
  ...[
    ['liberty-bell', 'Liberty Bell Ringer', 'bell', '#8C4A1E', 'mix:music:oldcity', [1, 2, 3, 5, 8], 'music + Old City pair', 'music + Old City pairs', 'Somewhere old, a famous bell has a crack in it… and it wants some music!', 'Do a music class AND a class in Old City or Society Hill. Each pair counts!', ['Music', 'In Old City or Society Hill']],
    ['franklin-kite', 'Ben Franklin’s Kite', 'kite', '#F59F00', 'mix:stem:oldcity', [1, 2, 3, 5, 8], 'science + Old City pair', 'science + Old City pairs', 'Ben Franklin flew a kite in a storm. Do what he loved, near where he lived…', 'Do a science class AND a class in Old City or Society Hill. Each pair counts!', ['Science', 'In Old City or Society Hill']],
    ['billy-penn', 'Billy Penn’s Hat', 'hat', '#495057', 'mix:theater:center', [1, 2, 3, 5, 8], 'theater + Center City pair', 'theater + Center City pairs', 'Look up! Someone in a big hat on City Hall watches the shows below…', 'Do a theater class AND a class in Center City. Each pair counts!', ['Theater', 'In Center City']],
    ['cheesesteak', 'Cheesesteak Champ', 'hoagie', '#C92A2A', 'mix:games:south', [1, 2, 3, 5, 8], 'games + South Philly pair', 'games + South Philly pairs', 'Wit or witout? A champ in South Philly plays to win…', 'Do a games class AND a class in South Philly. Each pair counts!', ['Games', 'In South Philly']],
    ['boathouse', 'Boathouse Rower', 'oars', '#1864AB', 'mix:movement:parkway', [1, 2, 3, 5, 8], 'sports + Art Museum pair', 'sports + Art Museum pairs', 'Down by the river, where the boathouses light up at night… grab an oar!', 'Do a sports class AND a class near the Art Museum: in Fairmount, Spring Garden or along the Parkway. Each pair counts!', ['Sports', 'Near the Art Museum']],
    ['wissahickon', 'Wissahickon Wanderer', 'pine', '#2B8A3E', 'mix:nature:northwest', [1, 2, 3, 5, 8], 'nature + Northwest pair', 'nature + Northwest pairs', 'Deep in the woods of Northwest Philly, something wild is waiting…', 'Do a nature class AND a class in Northwest Philly. Each pair counts!', ['Nature', 'In Northwest Philly']],
    ['heron', 'Heron Spotter', 'bird', '#0C8599', 'mix:nature:southwest', [1, 2, 3, 5, 8], 'nature + Southwest pair', 'nature + Southwest pairs', 'Tall birds wade in the marsh in Southwest Philly… go outside and look!', 'Do a nature class AND a class in Southwest Philly. Each pair counts!', ['Nature', 'In Southwest Philly']],
    ['pennypack', 'Pennypack Pathfinder', 'feet', '#5C940D', 'mix:movement:northeast', [1, 2, 3, 5, 8], 'sports + Northeast pair', 'sports + Northeast pairs', 'A trail through the trees, way up in Northeast Philly… run it!', 'Do a sports class AND a class in Northeast Philly. Each pair counts!', ['Sports', 'In Northeast Philly']],
    ['bulboa-knockout', 'Bulboa Knockout', 'gloves', '#D9480F', 'mix:movement:south:parkway', [1, 2, 3, 5, 8], 'round', 'rounds', 'A champ trains in South Philly, then runs all the way up the Art Museum steps… gloves on!', 'A round is a sports class, a class in South Philly AND a class near the Art Museum (in Fairmount, Spring Garden or along the Parkway). Each round counts!', ['Sports', 'In South Philly', 'Near the Art Museum']],
    ['broad-street', 'Broad Street Crosser', 'cross', '#E03131', 'broad', [1, 2, 3, 5, 8], 'class on each side of Broad Street', 'classes on each side of Broad Street', 'One long street cuts Philly down the middle. Try both sides!', 'Go to a class on each side of Broad Street, the long street down the middle of Philly. Each east-and-west pair counts!'],
    ['jawn', 'Jawn Collector', 'jay', '#7048E8', 'jawn', [3, 6, 10, 15, 20], 'different program', 'different programs', 'Collect a whole lotta jawns: lots of different programs!', 'Go to lots of different programs. Each new one counts!'],
  ].map(([id, label, icon, color, how, tiers, one, many, hint, rule, parts]) => ({ id: 'philly:' + id, group: 'philly', label, one, many, color, icon: KIDS_ICON2[icon], eo: 1, tiers, how, hint, rule, ...(parts ? { parts } : {}), secret: 1 })),
];
// Bingo: a card for each school year ("y") and one for each summer ("s"), the squares in reading order (Eddie's free
// square goes in the middle, after the twelfth). What makes each one is worked out in kids-corner.js (bingo()): the
// classes a parent confirmed for that school year or that summer, and six things done on the page itself that season
// (a showdown, a new look for the bulb, a new pin, a pin going up a level, a new level, a secret pin found). The easy
// diagonal (the first class, after school or a second camp, the free square, a new pin, a new look) comes early; the
// whole card takes a busy year. Each square: [id, label on the card, what Eddie says, icon].
const kidsIcon = n => KIDS_ICON2[n] || KIDS_ICON[n] || (TYPES.find(t => t.id === n) || {}).icon;
const BINGO_ANY = {   // the squares both cards share
  spot: ['Secret spot', 'Find a secret spot on your map!', 'glass'], surprise: ['Surprise!', 'Find a surprise on your map!', 'gift'],
  newhood: ['New place', 'Go to a class in a neighborhood you’ve never been to!', 'compass'], hoods2: ['2 places', 'Go to classes in 2 different neighborhoods!', 'map'],
  broad: ['Cross Broad St.', 'Go to classes on both sides of Broad Street, the long street down the middle of Philly!', 'cross'],
  showdown: ['Showdown', 'Play a showdown and pick your favorite!', 'trophy'], look: ['New look', 'Give your bulb a new look: a new color, a new shape, or something to wear!', 'hat'],
  newpin: ['New pin', 'Get a brand-new pin!', 'newpin'], pinup: ['Pin goes up', 'Make a pin go up a level, like bronze to silver!', 'pinup'],
  levelup: ['Level up', 'Go up a level!', 'bolt'], secretpin: ['Secret pin', 'Find a secret Philly pin!', 'keystone'],
};
const bingoCard = (order, own) => order.map(id => { const [label, say, icon] = own[id] || BINGO_ANY[id]; return { id, label, say, icon: [].concat(kidsIcon(icon)), ...(KIDS_ICON2[icon] ? { eo: 1 } : {}) }; });
const KIDS_BINGO = {
  y: bingoCard(['first', 'arts', 'weekend', 'spot', 'levelup', 'surprise', 'after', 'brainy', 'dayoffs2', 'hoods2', 'dayoff', 'newhood', 'showdown', 'school', 'progs3', 'move', 'secretpin', 'newpin', 'broad', 'pinup', 'play', 'kinds2', 'days3', 'look'], {
    first: ['First class', 'Go to your first class this school year!', 'star'], after: ['After school', 'Go to an after-school program!', 'backpack'],
    dayoff: ['Day-off camp', 'Go to a camp on a day off from school!', 'snow'], dayoffs2: ['2 days off', 'Go to camp on 2 days off from school!', 'year'],
    weekend: ['Weekend class', 'Go to a class on a Saturday or a Sunday!', 'calendar'], days3: ['3 days a week', 'Go to the same program 3 days a week!', 'repeat'],
    kinds2: ['2 kinds', 'Try 2 different kinds of classes!', 'palette'], progs3: ['3 programs', 'Go to 3 different programs this year!', 'stars3'],
    move: ['Sports or dance', 'Go to a sports or dance class!', 'movement'], arts: ['Art or music', 'Go to an art, music or theater class!', 'art'],
    brainy: ['Brainy class', 'Go to a science, nature or reading class!', 'stem'], play: ['Games or club', 'Go to a games club, a school club or a rec center!', 'games'],
    school: ['At your school', 'Go to a class right in your school, or one that picks you up there!', 'house'],
  }),
  s: bingoCard(['first', 'arts', 'camps3', 'spot', 'levelup', 'surprise', 'camps2', 'brainy', 'same2', 'areas2', 'weeks3', 'newhood', 'showdown', 'kinds2', 'play', 'move', 'secretpin', 'newpin', 'broad', 'pinup', 'weeks6', 'hoods2', 'kinds3', 'look'], {
    first: ['First camp', 'Go to your first week of summer camp!', 'sun'], camps2: ['2 camps', 'Go to 2 different summer camps!', 'daycamp'],
    camps3: ['3 camps', 'Go to 3 different summer camps!', 'stars3'], weeks3: ['3 weeks', 'Go to 3 weeks of summer camp!', 'sun'],
    weeks6: ['6 weeks', 'Go to 6 weeks of summer camp. That’s most of the summer!', 'sun'], same2: ['Same camp twice', 'Go back to the same camp for a second week!', 'repeat'],
    kinds2: ['2 kinds', 'Try 2 different kinds of camp!', 'palette'], kinds3: ['3 kinds', 'Try 3 different kinds of camp!', 'flaskbrush'],
    areas2: ['2 parts of Philly', 'Go to camps in 2 different parts of Philly!', 'feet'],
    move: ['Sports or dance', 'Go to a sports or dance camp!', 'movement'], arts: ['Art or music', 'Go to an art, music or theater camp!', 'art'],
    brainy: ['Brainy camp', 'Go to a science, nature or reading camp!', 'stem'], play: ['Games or rec', 'Go to a games camp, a club or a rec center camp!', 'games'],
  }),
};
// "Plan my week": the kinds of class a parent can set against each other for a day, for the child to pick on Kids'
// Playground. Each is drawn its own way there (a bulb dressed for it, in src/kids-corner.js, by id). n: what the child
// sees; full: what the parent sees; c: the bulb's glass; move and shot: its special move in a showdown. re: words in a
// listing's name, "what" and keywords (or a school club's name) that make it that kind; tags: the club tags that do too;
// types: the listing kinds that do. Ids are kept (they're saved in a child's plan); the server takes only these.
const KIDS_ACTS = [
  { id: 'soccer', n: 'Soccer', c: '#51CF66', move: 'GOOOAL!', shot: 'soccer', re: /\bsoccer|f[uú]tbol/i, tags: ['soccer'] },
  { id: 'basketball', n: 'Basketball', c: '#FF922B', move: 'SWISH!', shot: 'ball', re: /basketball|\bhoops\b/i, tags: ['basketball'] },
  { id: 'baseball', n: 'Baseball', full: 'Baseball & softball', c: '#FF8787', move: 'HOME RUN!', shot: 'baseball', re: /baseball|softball|\bt-?ball\b/i, tags: ['baseball', 'softball'] },
  { id: 'tennis', n: 'Tennis', full: 'Tennis & racket sports', c: '#C0EB75', move: 'ACE!', shot: 'tennis', re: /tennis|squash|pickleball/i, tags: ['pickleball'] },
  { id: 'swimming', n: 'Swimming', c: '#74C0FC', move: 'SPLASH!', shot: 'drop', re: /\bswim|aquatic/i, tags: [] },
  { id: 'karate', n: 'Karate', full: 'Karate & martial arts', c: '#F1F3F5', move: 'HI-YAH!', shot: 'board', re: /karate|martial art|taekwondo|tae kwon do|kung fu|jiu.?jitsu|judo|kickbox|capoeira|fencing|wrestl/i, tags: [] },
  { id: 'gymnastics', n: 'Gymnastics', full: 'Gymnastics & tumbling', c: '#F783AC', move: 'FLIP!', shot: 'swirl', re: /gymnast|tumbl|\bninja warrior|parkour|acrobat|circus|trapeze|cheerlead/i, tags: ['cheerleading'] },
  { id: 'dance', n: 'Dance', c: '#E599F7', move: 'SPIN!', shot: 'star', re: /danc|ballet|hip.?hop|step team|majorette/i, tags: ['dance'] },
  { id: 'yoga', n: 'Yoga', full: 'Yoga & mindfulness', c: '#B197FC', move: 'OMMM…', shot: 'leaf', re: /\byoga|mindful/i, tags: ['wellness'] },
  { id: 'climbing', n: 'Climbing', full: 'Rock climbing', c: '#FFA94D', move: 'TO THE TOP!', shot: 'star', re: /climb|boulder/i, tags: [] },
  { id: 'biking', n: 'Biking', c: '#63E6BE', move: 'WHEELIE!', shot: 'dust', re: /\bbik(e|ing)\b|bicycl|cycling/i, tags: [] },
  { id: 'running', n: 'Running', full: 'Running & track', c: '#FFD43B', move: 'ZOOM!', shot: 'dust', re: /\brunning\b|track and field|girls on the run|cross.country/i, tags: ['running'] },
  { id: 'drums', n: 'Drums', c: '#FFA8A8', move: 'DRUM ROLL!', shot: 'note', re: /drum|percussion/i, tags: [] },
  { id: 'piano', n: 'Piano', c: '#DEE2E6', move: 'PLINK PLONK!', shot: 'note', re: /piano|keyboard/i, tags: [] },
  { id: 'guitar', n: 'Guitar', full: 'Guitar & rock band', c: '#FF6B6B', move: 'ROCK ON!', shot: 'note', re: /guitar|ukulele|rock band|rock school/i, tags: ['band'] },
  { id: 'violin', n: 'Violin', full: 'Violin & orchestra', c: '#E8B567', move: 'BRAVO!', shot: 'note', re: /violin|viola|cello|string|orchestra/i, tags: ['orchestra'] },
  { id: 'singing', n: 'Singing', c: '#FCC2D7', move: 'LA LA LAAA!', shot: 'note', re: /\bsing(ing|ers?)?\b|choir|chorus|vocal|glee/i, tags: ['singing', 'choir'] },
  { id: 'theater', n: 'Theater', full: 'Theater & acting', c: '#FA5252', move: 'TA-DA!', shot: 'star', re: /theat|drama|acting|improv|musical/i, tags: ['theater', 'drama', 'improv', 'stage crew'], types: ['theater'] },
  { id: 'art', n: 'Art', full: 'Painting & drawing', c: '#FFC078', move: 'SPLAT!', shot: 'splat', re: /\bpaint|drawing|pottery|ceramic|comic|art studio|art class|visual art|\bcrafts?\b/i, tags: ['art', 'painting', 'crafts'], types: ['art'] },
  { id: 'sewing', n: 'Sewing', full: 'Sewing & fashion', c: '#FFDEEB', move: 'STITCH!', shot: 'button', re: /\bsew|fashion|knit|crochet|fiber art|textile|embroider/i, tags: [] },
  { id: 'cooking', n: 'Cooking', full: 'Cooking & baking', c: '#FFE8CC', move: 'YUM!', shot: 'cookie', re: /\bcook|chef|\bbak(e|ing)\b|culinary|kitchen/i, tags: ['cooking'] },
  { id: 'coding', n: 'Coding', full: 'Coding & robots', c: '#66D9E8', move: 'BEEP BOOP!', shot: 'code', re: /\bcod(e|ing)\b|robot|computer|programming|minecraft|game design/i, tags: ['coding', 'robotics'] },
  { id: 'science', n: 'Science', c: '#8CE99A', move: 'FIZZ!', shot: 'bolt', re: /scien|\blab\b|chemist|experiment/i, tags: ['science', 'Science Olympiad'], types: ['stem'] },
  { id: 'building', n: 'Building', full: 'LEGO & building', c: '#FFE066', move: 'CLICK!', shot: 'brick', re: /lego|\bmakers?\b|woodwork|engineering|k'?nex/i, tags: [] },
  { id: 'chess', n: 'Chess', full: 'Chess & games', c: '#CED4DA', move: 'CHECKMATE!', shot: 'die', re: /chess|board game/i, tags: ['chess', 'games'], types: ['games'] },
  { id: 'nature', n: 'Nature', full: 'Nature & gardening', c: '#69DB7C', move: 'SPROUT!', shot: 'leaf', re: /nature|garden|outdoor|farm|environment|\bhik(e|ing)\b|wildlife/i, tags: ['nature', 'gardening', 'outdoors', 'environment'], types: ['nature'] },
  { id: 'reading', n: 'Reading', full: 'Reading & writing', c: '#FFD8A8', move: 'THE END!', shot: 'letter', re: /\breading\b|book club|literacy|creative writing|poetry|homework help|tutor/i, tags: ['reading', 'book club', 'writing', 'homework help', 'newspaper'], types: ['academics'] },
];
// Which listings are each kind: a school's clubs one by one (the ones that are, with their days when the school gives
// them), any other listing as a whole. [key] or [key, [[club, days?], ...]].
const actHits = a => {
  const hits = [];
  for (const p of programs) {
    if (p.clubs && p.clubs.length) {
      const cl = p.clubs.filter(c => a.re.test(c.name) || (c.tags || []).some(t => a.tags.includes(t))).map(c => c.days ? [c.name, c.days] : [c.name]);
      if (cl.length) hits.push(['p:' + p.id, cl]);
    } else if (a.re.test([p.name, p.what, ...(p.keywords || [])].join(' | ')) || (p.types || []).some(t => (a.types || []).includes(t))) hits.push(['p:' + p.id]);
  }
  return hits;
};
// What Kids' Playground works from: the listings (name, kinds, sites on the map), the schools, the pins, and where things
// are. One copy, for pages one folder down: inline on Kids' Playground, and as assets/kids-corner.json for the Kids'
// Playground tab on the account page, which loads it only when that tab is opened.
let KIDS_DATA = null;
function kidsData() {
  if (KIDS_DATA) return KIDS_DATA;
  const D = 1;
  const listings = {};
  // A listing's sites: its neighborhoods, each with a point when the addresses line up with them one to one, and the
  // neighborhood on the map ("m"). A listing with several sites lands on the map once a parent says which site.
  const sites = (hoods, lls) => hoods.map((h, i) => { const ll = hoods.length === 1 ? (lls[0] || null) : hoods.length === lls.length ? lls[i] : null, m = mapHood(ll, h), a = mapArea(ll, m, h); return a ? { h, ll, m, a } : { h, ll, m }; });
  for (const p of programs) {
    const r = Object.fromEntries(Object.entries(p.schools || {}).filter(([, x]) => x && (x.relation === 'onsite' || x.relation === 'pickup')).map(([id, x]) => [id, x.relation === 'onsite' ? 'o' : 'p']));
    const nb = Object.entries(p.schools || {}).filter(([, x]) => x && x.relation === 'nearby').map(([id]) => id);
    listings['p:' + p.id] = { n: p.name, t: p.types || [], sites: sites(programHoods(p), placesOf(p)), ...(Object.keys(r).length ? { r } : {}),   // r: the schools it runs in ("o") or picks up from ("p")
      ...(nb.length ? { nb } : {}), ...(p.days ? { d: p.days } : {}), ...(p.weekend ? { w: p.weekend.days } : {}), ...(p.grades ? { g: p.grades } : {}) };   // nb: near these schools; d: weekdays it runs; w: weekend days; g: grades, as "K-5"
  }
  for (const c of summerCamps) listings['c:' + c.id] = { n: c.name, t: c.types || [], sites: sites(c.neighborhoods || [], coordsOf(c.address)) };
  if (mapHood.missed && mapHood.missed.size) console.log(`Note: ${mapHood.missed.size} neighborhood name(s) aren't on the Kids' Playground map, so places there without an address don't show on it: ${[...mapHood.missed].join(', ')}. Add them to MAP_ALIAS in build.mjs.`);
  const schoolsOut = Object.fromEntries(schools.map(s => [s.id, { n: s.shortName, h: schoolHoods(s), ll: SCHOOL_LL[s.id] || null, m: mapHood(SCHOOL_LL[s.id] || null, schoolHoods(s)[0]) }]));
  KIDS_DATA = {
    site: cfg.siteName, url: cfg.siteUrl.replace(/^https?:\/\//, ''), year: +String(daysOff.schoolYear).slice(0, 4),
    map: PHILLY ? link('assets/philly-map.json', D) + PHILLY_V : '', areas: mapAreas(),
    eddie: link('bulb.png', D) + stamp('src/static/bulb.png'),   // Eddie Bulboa, the bulb in the logo, who shows kids around
    listings, schools: schoolsOut, surprises: surpriseHoods(listings, schoolsOut),
    types: Object.fromEntries(TYPES.map(t => [t.id, { label: t.label, color: t.color, icon: t.icon }])), pins: KIDS_PINS,
    // the bingo cards, the last day of school (the summer card starts the day after) and the Bingo Champ pin's picture
    bingo: KIDS_BINGO, lastDay: daysOff ? daysOff.lastDay : '', bingoIcon: KIDS_ICON2.bingo,
    // the pictures a premium program can pick for its own pin (the server's PIN_ICONS)
    picons: { ...Object.fromEntries(TYPES.map(t => [t.id, t.icon])), star: kidsStar(12, 12.5, 10.5), heart: 'M12 21C5 15.5 2 12 2 8.2C2 5.3 4.3 3 7.1 3C9 3 10.8 4 12 5.6C13.2 4 15 3 16.9 3C19.7 3 22 5.3 22 8.2C22 12 19 15.5 12 21Z', bolt: 'M13 2L4 14H11L10 22L20 9H13Z' },
    kinds: { after: 'After school', weekend: 'Weekend class', off: 'Day-off camp', summer: 'Summer camp' },
    // "Plan my week": the kinds of class, and the listings that are each
    acts: KIDS_ACTS.map(a => ({ id: a.id, n: a.n, full: a.full || a.n, c: a.c, move: a.move, shot: a.shot, hits: actHits(a) })), grades: GRADES,
    links: { kids: link('profile/', D) + '#add-kid', account: link('account/', D), review: link('review/', D), corner: link(kidsPath, D), root: link('', D), school: link('profile/', D) + '#school', weekend: link(weekendPath, D) },
  };
  return KIDS_DATA;
}
const kidsDataV = () => '?v=' + createHash('sha1').update(JSON.stringify(kidsData())).digest('hex').slice(0, 8);
// "For kids": what a child gets once a grown-up makes an account, said to the child, on Kids' Playground for someone
// signed out and on its Account Features page. The site is for parents and doesn't push it: the way in is the Account
// Features menu (the Kids' Playground button is for signed-in parents). The pictures are drawn here (no real child's page
// is shown anywhere).
function kidsShowcase(D, onKidsPage = false) {
  if (!KIDS) return '';
  const tile = (art, head, text) => `<li class="kids-tile"><svg viewBox="0 0 160 120" aria-hidden="true" focusable="false">${art}</svg><h3>${head}</h3><p>${text}</p></li>`;
  const museum = `<g transform="translate(96 88)"><path d="M-16 -4L0 -14L16 -4Z" fill="#F1E3C4" stroke="#0B2140" stroke-width="2" stroke-linejoin="round"/>${[-11, -4, 3, 10].map(x => `<rect x="${x - 1}" y="-4" width="3.5" height="11" fill="#FFFFFF" stroke="#0B2140" stroke-width="1.2"/>`).join('')}<rect x="-18" y="7" width="36" height="4" fill="#E9DDC2" stroke="#0B2140" stroke-width="1.2"/></g>`;
  const tiles = [
    tile(`${artPin(40, 66, 26, '#E8A365', '#CC3000')}${artPin(120, 66, 26, '#F3C613', '#1763B8')}${artPin(80, 56, 32, '#D6DEEA', '#3FA34D')}`, T(`Earn pins`), T(`Every class gets you a pin. Keep going and it turns bronze, silver, gold, emerald, then diamond. Some pins are secret!`)),
    tile(artBulb(80, 70, '#F3C613', 0.9, 'crown'), T(`Be a lightbulb`), T(`Pick your bulb, then dress it up as you level up: shades, a cape, a crown, even a jetpack.`)),
    tile(`<rect x="22" y="8" width="116" height="104" rx="14" fill="#FFF4DA" stroke="#0B2140" stroke-width="3"/><path d="M46 8C56 48 36 76 56 112" fill="none" stroke="#4DABF7" stroke-width="7" stroke-linecap="round"/>${artCloudQ(102, 40)}${museum}`, T(`Explore Philly`), T(`Your classes clear the clouds on a map of Philly, with surprises and secret spots to find.`)),
    tile(`${artBulb(38, 68, '#69DB7C', 0.62)}${artBulb(122, 68, '#74C0FC', 0.62, 'shades')}<circle cx="80" cy="70" r="17" fill="#CC3000" stroke="#0B2140" stroke-width="3"/><text x="80" y="76" text-anchor="middle" font-size="14" font-weight="800" fill="#FFFFFF" ${ART_F}>VS</text>`, T(`Pick your favorite`), T(`Which class was more fun? You decide, and your grown-up sees it first.`)),
  ];
  return `<section class="section kids-band" id="for-kids" aria-labelledby="for-kids-h">
  <div class="kids-head">
    <img class="kids-eddie" src="${link('bulb.png', D)}${stamp('src/static/bulb.png')}" alt="" width="327" height="400" loading="lazy">
    <div>
      <p class="kicker">${T(`For kids`)}</p>
      <h2 id="for-kids-h">${T(`A playground just for you!`)}</h2>
      <p class="kids-say">${T(`Ask a grown-up to make a free account, and every class and camp you go to earns you cool stuff on a page of your own. Eddie Bulboa, the bulb in our logo, shows you around.`)}</p>
    </div>
  </div>
  <ul class="kids-tiles">
    ${tiles.join('\n    ')}
  </ul>
  <div class="kids-go"><span class="when-out"><a class="btn primary big" href="${link('register/', D)}?next=kids">${T(`Grown-ups: make a free account`)}</a></span>${onKidsPage ? '' : `<span class="when-in"><a class="btn primary big" href="${link(kidsPath, D)}">${T(`Open Kids’ Playground`)}</a></span>`}</div>
  <p class="kids-fine">${T(`For grown-ups: it’s free, you say which classes count, and nothing your child does there is counted or sent anywhere.`)}</p>
</section>`;
}

// How Kids' Playground works, for the grown-up: on Kids' Playground signed out, and on its Account Features page.
const kidsHow = (D, onKidsPage = false) => `  <section class="section">
    <h2>${T(`How it works`)}</h2>
    <ul>
      <li>${T(`A page for each child on your account, by first name. No child signs in and nothing is typed by a child: it’s the parent’s account, handed over for a look. Each child picks a lightbulb to be.`)}</li>
      <li>${T(`What counts is what you confirm. The page suggests from your kept week, your summer and your days off (“Did Sam go to chess club this year?”), and you say yes or no. You can add anything the plans missed.`)}</li>
      <li>${T(`From that come pins for each kind of program, each season and the neighborhoods, which go from bronze to silver, gold, emerald and diamond and get grander each time; pins for exploring the city, for combos of kinds of classes and for going back to a class they love (each day a week, each term, each week of the same camp); eleven secret Philly pins that stay a mystery until they’re found; a level that goes up and unlocks things for their bulb to wear; a bingo card for each school year and each summer, where five in a row wins something for the bulb and the whole card a diamond pin and a certificate to print; a map of Philadelphia whose clouds clear where they have been, with a surprise or two in each neighborhood and secret spots that turn up as they go to more classes nearby; and showdowns where they pick which class they had more fun at, two at a time, and the ones they pick come first when you plan the next term.`)}</li>
      <li>${T(`Nothing on this page is counted, recorded or sent anywhere. It has no link of its own to share: a picture of the pins, with no name and no map, is the only thing that leaves it.`)}</li>
    </ul>
    <div class="actions when-out"><a class="btn primary big" href="${link('register/', D)}?next=kids">${T(`Create a free account`)}</a><a class="btn big" href="${link('account/', D)}?next=kids">${T(`Log in`)}</a></div>${onKidsPage ? '' : `
    <div class="actions when-in"><a class="btn primary big" href="${link(kidsPath, D)}">${T(`Open Kids’ Playground`)}</a></div>`}
  </section>`;
function kidsPage() {
  const D = 1;
  const data = kidsData();
  const hero = `    <h1><span class="when-out">${T(`Kids’ Playground`)}</span><span class="when-in">${T(`Kids’ Playground`)}</span></h1>
    <p class="lede when-out">${T(`Every class and camp your child goes to earns them something on a page of their own: shiny pins that grow grander as they level up, a cartoon map of Philly with surprises and secret spots to find, a bulb of their own to dress up, and showdowns where they pick the class they had more fun at. Eddie Bulboa, the bulb in our logo, shows them around.`)}</p>
    <p class="lede when-in">${T(`Hand over the phone. Kids’ Playground is for the kid; the grown-ups’ corner is behind a press-and-hold.`)}</p>`;
  const body = `<div class="kc" id="kc" data-api="${link('groups/api.php', D)}">
  <div class="kc-out" id="kc-out">
  ${kidsShowcase(D, true)}
${kidsHow(D, true)}
  </section>
  </div>
  <p class="hint when-in" id="kc-wait">${T(`Opening Kids’ Playground…`)}</p>
  <div id="kc-app" class="needs-js-block" hidden></div>
  <script type="application/json" id="kc-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
</div>`;
  return layout({ title: 'Kids’ Playground', description: `A page for each child: pins for every class and camp they have been to on ${cfg.siteName}, a map of Philadelphia that fills in, a bulb to dress up, and lightbulb showdowns to pick favorites.`, pathName: kidsPath, depth: D, current: null, hero, body, next: 'kids', noindex: true, quiet: true, scripts: `<script src="${link('assets/kids-corner.js', D)}${KIDS_V}"></script>` });
}

// ---------- Account Features: what a free account does, a page each (a menu of its own for someone signed out) ----------
// Calendar & Sharing, Parent Portal and Kids' Playground, and a page that leads to all three. They say what an account
// gives you before you make one; the pictures are the register page's, drawn here (no real family's plans are shown).
const featPath = 'features/';
const FEATS = () => [
  ...(daysOff ? [['calendar', 'Calendar & Sharing']] : []), ['parent-portal', 'Parent Portal'], ...(KIDS ? [['kids-playground', 'Kids’ Playground']] : []),
];
function featArt() {
  const r = accountArt(), a = { art: r.art, fridge: r.artFridge, remind: r.artRemind, share: r.artShare, group: r.artGroup, portal: r.artPortal, coparent: r.artCoparent, kids: r.artKids };
  // your school and your kids, kept in the profile
  a.profile = artBox(`
  <rect x="40" y="20" width="320" height="222" rx="16" class="art-frame"/>
  <text x="62" y="54" font-size="14" font-weight="800" fill="#0B2140" ${ART_F}>Your school</text>
  ${artChip(62, 64, 108, 'Nebinger', true)}
  <text x="62" y="122" font-size="14" font-weight="800" fill="#0B2140" ${ART_F}>Your kids</text>
  ${[['Sam', 'Grade 3', '#1F7A3A'], ['Rae', 'Kindergarten', '#B4237A']].map(([n, g, c], i) => `<rect x="62" y="${134 + i * 48}" width="276" height="38" rx="10" fill="#FFFFFF" stroke="#C9DAEE" stroke-width="1.5"/><circle cx="84" cy="${153 + i * 48}" r="11" fill="${c}"/><text x="84" y="${157.5 + i * 48}" text-anchor="middle" font-size="11" font-weight="800" fill="#FFFFFF" ${ART_F}>${n[0]}</text><text x="104" y="${157.5 + i * 48}" font-size="13" font-weight="800" fill="#0B2140" ${ART_F}>${n}</text>${artChip(214, 140 + i * 48, 112, g)}`).join('')}`);
  // the to-do list: camp days planned, ticked off as you sign up
  a.todo = artBox(`
  <rect x="60" y="18" width="280" height="226" rx="16" class="art-frame"/>
  <text x="82" y="52" font-size="15" font-weight="800" fill="#0B2140" ${ART_F}>To do</text>
  ${[['Nov 3', 'Day camp', true], ['Nov 27', 'Day camp', true], ['Dec 22', 'Winter camp', false], ['Jan 19', 'Day camp', false]].map(([d, t, done], i) => `<rect x="82" y="${68 + i * 42}" width="22" height="22" rx="6" fill="${done ? '#1F7A3A' : '#FFFFFF'}" stroke="${done ? '#1F7A3A' : '#0B2140'}" stroke-width="2"/>${done ? `<path d="M87 ${79 + i * 42}l4.5 4.5 8-9" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` : ''}${artChip(116, 66 + i * 42, 66, d, !done)}<rect x="194" y="${75 + i * 42}" width="${done ? 80 : 110}" height="9" rx="4.5" class="art-line"/>`).join('')}`);
  // the days off and the summer: a camp on each day school is closed, a camp each week
  a.off = artBox(`
  <rect x="26" y="26" width="200" height="200" rx="14" class="art-frame"/>
  <text x="44" y="56" font-size="13" font-weight="800" fill="#0B2140" ${ART_F}>Days off</text>
  ${[0, 1, 2, 3, 4].map(r => [0, 1, 2, 3, 4].map(c => { const on = [[0, 2], [1, 4], [3, 1], [4, 3]].some(([a2, b2]) => a2 === r && b2 === c); return `<rect x="${44 + c * 33}" y="${68 + r * 29}" width="28" height="24" rx="5" fill="${on ? '#F3C613' : '#E3EEFA'}"/>${on ? `<rect x="${48 + c * 33}" y="${82 + r * 29}" width="20" height="5" rx="2.5" fill="#0E7C86"/>` : ''}`; }).join('')).join('')}
  <rect x="246" y="56" width="128" height="170" rx="14" class="art-frame"/>
  <text x="262" y="84" font-size="13" font-weight="800" fill="#0B2140" ${ART_F}>Summer</text>
  ${[['#2C8444', 90], ['#C2410C', 70], ['#6B3FA0', 96], ['#0E7C86', 60]].map(([c, w], i) => `<rect x="262" y="${98 + i * 28}" width="${w}" height="16" rx="8" fill="${c}"/>`).join('')}
  <g transform="translate(350 40)"><circle r="16" fill="#F3C613" stroke="#0B2140" stroke-width="2.5"/>${[0, 45, 90, 135, 180, 225, 270, 315].map(d => `<path d="M0 -21V-27" transform="rotate(${d})" stroke="#0B2140" stroke-width="2.5" stroke-linecap="round"/>`).join('')}</g>`);
  // a lock: the kids' info is the family's alone
  a.lock = artBox(`
  <rect x="96" y="40" width="208" height="196" rx="16" class="art-frame"/>
  <path d="M164 118V96a36 36 0 0 1 72 0v22" fill="none" stroke="#0B2140" stroke-width="12" stroke-linecap="round"/>
  <rect x="140" y="116" width="120" height="96" rx="14" fill="#F3C613" stroke="#0B2140" stroke-width="3"/>
  <circle cx="200" cy="154" r="11" fill="#0B2140"/><rect x="195" y="158" width="10" height="26" rx="5" fill="#0B2140"/>
  ${artChip(24, 104, 62, 'Sam', '#FFFFFF')}${artChip(314, 150, 62, 'Rae', '#FFFFFF')}`);
  return a;
}
function featPage(id) {
  const D = id ? 2 : 1, A = featArt(), all = FEATS();
  const reg = `<a class="btn primary big" href="${link('register/', D)}${id === 'kids-playground' ? '?next=kids' : id === 'calendar' ? '?next=calendar' : ''}">${T(`Create a free account`)}</a>`;
  // the other features, as cards at the foot of each page (all three on the page that leads to them)
  const card = ([f, label]) => {
    const [art, text] = { calendar: [A.fridge, T(`Build your kids’ week, days off and summer, see them together in one calendar, and share them with the people who help.`)],
      'parent-portal': [A.portal, T(`Your school, your kids’ grades, the programs you follow, and a to-do list of sign-ups, all in one place.`)],
      'kids-playground': [A.kids, T(`A page of their own, where every class and camp earns pins, a map of Philly to explore and a bulb to dress up.`)] }[f];
    return `<li><a class="feat-card" href="${link(featPath + f + '/', D)}"><span class="feat-card-art">${art}</span><b>${T(label)}</b><span>${text}</span></a></li>`;
  };
  const cards = list => `<ul class="feat-cards">${list.map(card).join('')}</ul>`;
  const more = `<section class="feat-more" aria-labelledby="feat-more-h"><h2 id="feat-more-h">${T(`More account features`)}</h2>${cards(all.filter(([f]) => f !== id))}</section>`;
  const close = (inLink, inText) => `<section class="acct-close">
    <h2 class="when-out">${T(`Free for every family`)}</h2>
    <p class="when-out">${T(`It takes about a minute, and there’s no password to remember.`)}</p>
    <p class="actions when-out">${reg}</p>
    <p class="actions when-in"><a class="btn primary big" href="${link(inLink, D)}">${inText}</a></p>
  </section>`;
  const group = (head, rows) => `<div class="acct-group">
      <h2 class="acct-group-h">${head}</h2>
      ${rows.filter(Boolean).join('\n      ')}
    </div>`;
  let title, h1, lede, desc, body, quiet = false;
  if (!id) {
    title = 'Account features'; h1 = T(`What a free account does`);
    lede = T(`A free account keeps what you plan in one place, on your phone and your computer. Here’s what you get.`);
    desc = `What a free ${cfg.siteName} account does: one calendar for your kids’ year, sharing with a co-parent or a sitter, a Parent Portal for your school, kids and to-do list, and a Kids’ Playground.`;
    body = `${cards(all)}\n  ${close('account/', T(`Open your Parent Portal`))}`;
  } else if (id === 'calendar') {
    title = 'Calendar & sharing'; h1 = T(`Calendar & sharing`);
    lede = T(`Build your kids’ plans for the year, see them together in one calendar, and share them with the people who help.`);
    desc = `Build your kids’ week, days off and summer on ${cfg.siteName}, see them together in one private calendar, and share them with a co-parent, a grandparent or a sitter.`;
    body = `<section class="acct-why">
    ${group(T(`Build it`), [
      artRow(`<div class="acct-art">${A.art}</div>`, T(`Build your kids’ week.`), T(`Pick an after-school program for each day and each child. It’s kept in your account, so it’s on your phone and your computer.`)),
      artRow(A.off, T(`Plan the days off and the summer.`), T(`A camp for every day school is closed, and camps week by week for the summer, for each child.`)),
    ])}
    ${group(T(`See it all`), [
      artRow(`<div class="acct-art">${artYearRibbon()}</div>`, T(`See the whole year in one calendar.`), T(`“My kids’ calendar” puts the school week, every day off, the camp weeks and each sign-up date in date order. Only you can open it.`)),
      artRow(A.fridge, T(`Put it on your phone.`), T(`One calendar file for the year that you can bring up to date, and a picture of any month for the fridge.`)),
    ])}
    ${group(T(`Share it`), [
      artRow(A.coparent, T(`Plan it with your co-parent.`), T(`You both see and change the same plans, each on your own phone.`)),
      artRow(A.share, T(`Share a week with one person.`), T(`A grandparent or a sitter signs in to see it, and you can take it back.`)),
      GROUPS.pilot ? '' : artRow(A.group, T(`Share with a small group.`), T(`A few families you invite by email see each other’s weeks. Nobody else can find the group or ask to join.`)),
    ])}
  </section>
  ${close(yearPath, T(`Open my kids’ calendar`))}
  ${more}`;
  } else if (id === 'parent-portal') {
    title = 'Parent Portal'; h1 = T(`Parent Portal`);
    lede = T(`Everything for planning your kids’ year in one place: your school, your kids, the programs you follow and what’s left to do.`);
    desc = `The ${cfg.siteName} Parent Portal: save your school and your kids’ grades, follow programs and camps for their sign-up dates, keep favorites, and keep a to-do list of sign-ups.`;
    body = `<section class="acct-why">
    ${group(T(`Your family’s home base`), [
      artRow(A.portal, T(`Your Parent Portal.`), T(`See where you’re at: your kids’ week, days off, summer, calendar and a to-do list of camps to sign up for.`)),
      artRow(A.profile, T(`Your school and your kids.`), T(`Save your school, and each child’s first name, grade and age. The lists and planners start from these, so you see what fits.`)),
      daysOff ? artRow(A.todo, T(`A to-do list of sign-ups.`), T(`The camps you’ve planned and haven’t signed up for yet. Tick each one off as you sign up.`)) : '',
    ])}
    ${group(T(`Never miss a thing`), [
      ALERTS ? artRow(A.remind, T(`Follow and save.`), T(`Follow a program, a camp or your school and its sign-up dates come by email. Save favorites to find them again.`)) : '',
      artRow(A.lock, T(`Your kids’ info stays yours.`), `${T(`It’s encrypted and yours alone, with no public link and no public page, and nobody sees it unless you share it with someone by name.`)} <a href="${link('privacy/', D)}#groups">${T(`Who can see what`)}</a>`),
    ])}
  </section>
  ${close('account/', T(`Open your Parent Portal`))}
  ${more}`;
  } else {
    title = 'Kids’ Playground'; h1 = T(`Kids’ Playground`); quiet = true;   // it says nothing on Kids' Playground is counted, so this page isn't either
    lede = T(`Every class and camp your child goes to earns them something on a page of their own: shiny pins that grow grander as they level up, a cartoon map of Philly with surprises and secret spots to find, a bulb of their own to dress up, and showdowns where they pick the class they had more fun at. Eddie Bulboa, the bulb in our logo, shows them around.`);
    desc = `Kids’ Playground on ${cfg.siteName}: a page for each child where every class and camp earns pins, a map of Philadelphia fills in, and they pick their favorites.`;
    body = `${kidsShowcase(D)}
  ${kidsHow(D)}
  ${more}`;
  }
  const hero = `    <p class="kicker">${id ? `<a href="${link(featPath, D)}">${T(`Account features`)}</a>` : T(`Account features`)}</p>
    <h1>${h1}</h1>
    <p class="lede">${lede}</p>`;
  return layout({ title, description: desc, pathName: featPath + (id ? id + '/' : ''), depth: D, current: null, hero, body: `<div class="feat">\n  ${body}\n</div>`, quiet });
}

// ---------- the planners in one place: the week, the days off, the summer, and the calendar they add up to ----------
const schedulesPath = 'schedules/';
function schedulesPage() {
  const D = 1;
  const daysLeft = offDays.reduce((n, d) => n + d.dates.length, 0);
  const weeks = summerCamps.length ? summerPlan.weeks.length : 0;
  const ICON = {
    week: 'M7 2v2H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2zM5 9.5h14V19H5zm2 2.5v2h2v-2zm4 0v2h2v-2zm4 0v2h2v-2z',
    tent: 'M12 3 1.5 20h21zm0 7 2.6 8H9.4z',
    sun: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM11 1h2v4h-2zm0 18h2v4h-2zM1 11h4v2H1zm18 0h4v2h-4zM4.2 5.6l1.4-1.4 2.8 2.8L7 8.4zm11.4 11.4 1.4-1.4 2.8 2.8-1.4 1.4zM4.2 18.4 7 15.6l1.4 1.4-2.8 2.8zM15.6 7l2.8-2.8 1.4 1.4L17 8.4z',
    year: 'M7 2v2H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2zM5 9.5h14V19H5zm2.6 4.9 2.9 2.9 5.9-5.9-1.4-1.4-4.5 4.5-1.5-1.5z',
  };
  // A small picture of what each planner makes. Drawn, not photographed: no real child's plan is shown anywhere.
  const pill = (x, y, w, c) => `<rect x="${x}" y="${y}" width="${w}" height="11" rx="5.5" fill="${c}"/>`;
  const ART = {
    week: ['M', 'T', 'W', 'T', 'F'].map((d, i) => `<g transform="translate(${14 + i * 51} 14)"><rect width="45" height="82" rx="9" class="pa-card"/><text x="22.5" y="19" text-anchor="middle" class="pa-day">${d}</text>${pill(6, 30, 33, ['#1F7A3A', '#B4237A', '#0E7C86', '#6B3FA0', '#C2410C'][i])}<rect x="6" y="48" width="${[26, 33, 20, 30, 24][i]}" height="6" rx="3" class="pa-line"/><rect x="6" y="60" width="${[33, 18, 28, 22, 31][i]}" height="6" rx="3" class="pa-line"/></g>`).join(''),
    off: `<rect x="14" y="10" width="252" height="90" rx="10" class="pa-card"/>${[0, 1, 2, 3].map(r => [0, 1, 2, 3, 4, 5, 6].map(c => { const on = [[0, 1], [1, 3], [1, 4], [3, 0]].some(([a, b]) => a === r && b === c); return `<rect x="${26 + c * 33}" y="${20 + r * 19}" width="28" height="14" rx="4" ${on ? 'fill="#F3C613"' : 'class="pa-cell"'}/>${on ? `<rect x="${30 + c * 33}" y="${25 + r * 19}" width="20" height="4" rx="2" fill="${['#0E7C86', '#B4237A', '#B4237A', '#1F7A3A'][[[0, 1], [1, 3], [1, 4], [3, 0]].findIndex(([a, b]) => a === r && b === c)]}"/>` : ''}`; }).join('')).join('')}`,
    sum: `<rect x="14" y="10" width="252" height="90" rx="10" class="pa-card"/>${Array.from({ length: 10 }, (_, i) => `<rect x="${24 + i * 23.5}" y="20" width="19" height="6" rx="3" class="pa-line"/>`).join('')}${pill(24, 36, 66, '#2C8444')}${pill(94.5, 36, 42.5, '#C2410C')}${pill(141.5, 36, 19, '#6B3FA0')}<rect x="165" y="36" width="19" height="11" rx="5.5" class="pa-gap"/>${pill(188.5, 36, 66, '#0E7C86')}${pill(24, 58, 42.5, '#B4237A')}${pill(71, 58, 89.5, '#2C8444')}${pill(165, 58, 42.5, '#1763B8')}<rect x="212" y="58" width="19" height="11" rx="5.5" class="pa-gap"/>${pill(235.5, 58, 19, '#C2410C')}<rect x="24" y="80" width="90" height="6" rx="3" class="pa-line"/>`,
    year: [['NOV', '3', '#F3C613', 150], ['JAN', '12', '#1763B8', 120], ['JUN', '22', '#2C8444', 164]].map(([m, d, c, w], i) => `<g transform="translate(14 ${10 + i * 31})"><rect width="252" height="26" rx="8" class="pa-card"/><rect x="5" y="4" width="34" height="18" rx="5" fill="${c}"/><text x="22" y="17" text-anchor="middle" class="pa-date"${c === '#F3C613' ? ' fill="#2A2100"' : ' fill="#FFFFFF"'}>${d}</text><text x="49" y="11.5" class="pa-mon">${m}</text><rect x="49" y="15" width="${w}" height="6" rx="3" class="pa-line"/></g>`).join(''),
  };
  const art = k => `<div class="plan-art" aria-hidden="true"><svg viewBox="0 0 280 110" focusable="false">${ART[k]}</svg></div>`;
  const icon = k => `<span class="plan-ic" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="${ICON[k]}"/></svg></span>`;
  const card = ({ k, artKey, color, kicker, name, text, points, cta, id }) => `<article class="plan-card" id="${id}" style="--tc:${color}">
      ${art(artKey)}
      <div class="plan-head">${icon(k)}<div><p class="kicker">${kicker}</p><h2>${name}</h2></div></div>
      <p>${text}</p>
      <p class="plan-go">${cta}</p>
    </article>`;
  const btn = (href, label, what) => `<a class="btn primary" href="${href}">${label}</a>`;
  const cards = [
    card({ k: 'week', artKey: 'week', id: 'week', color: '#1763B8', kicker: T(`Monday to Friday`), name: T(`Build your week`),
      text: T(`Put a program on each afternoon and see the whole week in one place. More than one child? Each gets their own.`),
      points: [T(`Add programs day by day, or roll a themed week to start from`), T(`See what the week comes to, from each program’s published prices`), T(`Turn it into one picture to text, print, or hand to a teacher`)],
      cta: btn(link('board/', D), T(`Build your week`), 'week') }),
    daysOff ? card({ k: 'tent', artKey: 'off', id: 'days-off', color: '#B88A00', kicker: daysLeft ? T(`{n} days off still to come`, { n: daysLeft }) : T(`Days school is closed`), name: T(`Build your day-camp plan`),
      text: T(`Every day district schools are closed this year, and the {n} programs that run a camp on them.`, { n: campPrograms.length }),
      points: [T(`See who’s open on each day off, break by break`), T(`Pick a camp, or a day at home, for each child`), T(`Save it as a calendar picture, or put the days in your phone’s calendar`)],
      cta: btn(link(offPath, D), T(`Plan the days off`), 'daysoff') }) : '',
    summerCamps.length ? card({ k: 'sun', artKey: 'sum', id: 'summer', color: '#2C8444', kicker: T(`{n} weeks of summer`, { n: weeks }), name: T(`Build your summer`),
      text: T(`The weeks between the last day of school and Labor Day, and which of {n} camps run in each one.`, { n: summerCamps.length }),
      points: [T(`See on one chart which camps run each week`), T(`Line up a camp for every week, child by child, and see what it adds up to`), T(`Make it a calendar picture, or put the weeks in your phone’s calendar`)],
      cta: btn(link(summerPath, D), T(`Plan your summer`), 'summer') }) : '',
    YEAR_PAGE ? card({ k: 'year', artKey: 'year', id: 'year', color: '#6B3FA0', kicker: T(`With a free account`), name: 'My kids’ calendar',   // the page's name, as the menu has it: its heading there has words of its own
     
      text: T(`The three plans above, added up: the school week, every day off, the camp weeks and the sign-up dates, in date order for the whole year.`),
      points: [T(`One calendar file for your phone, which you can bring up to date later`), T(`Room for your own dates: picture day, pretzel day, a form that’s due`), T(`A picture of any month to send or print`), T(`Private: it has no link, and only you can open it`)],
      cta: `<span class="when-out">${btn(link('register/', D) + '?next=calendar', T(`Create a free account`), 'year_register')}</span><span class="when-in">${btn(link(yearPath, D), T(`Open my kids’ calendar`), 'year')}</span>` }) : '',
  ].filter(Boolean);
  const hero = `    <h1>${T(`Build a schedule`)}</h1>
    <p class="lede">${GATE ? T(`Three planners, one for each part of a family’s year: the school week, the days school is closed, and the summer. All three are free: you sign in with a free account to use them.`) : T(`Three planners, one for each part of a family’s year: the school week, the days school is closed, and the summer. All three are free and work without an account.`)}</p>`;
  const body = `<section class="section" id="planners">
  <div class="plans">
    ${cards.join('\n    ')}
  </div>
</section>
<section class="notes">
  <h2>${T(`How the planners work`)}</h2>
  <ul>
    <li>${T(`Nothing to put on a plan yet?`)} <a href="${link('schools/', D)}">${T(`Find your school`)}</a> ${T(`to see what works with it, or`)} <a href="${link('programs/', D)}">${T(`look through every program`)}</a>.</li>
    ${GATE ? '' : `<li>${T(`A plan stays on the phone or computer you made it on. Nothing about your child is sent to us.`)}</li>`}${GROUPS ? `
    <li>${GATE ? T(`The planners need a free account. Signed in, each plan is kept in your profile, so it’s on every device you sign in on.`) : T(`With a free account you can keep each plan in your profile, so it’s on every device you sign in on.`)} <a class="when-out" href="${link('register/', D)}">${T(`Create a free account`)}</a></li>` : ''}
    <li>${T(`Days, hours and prices come from each program’s own website. Check with the program before you count on a spot.`)}</li>
  </ul>
</section>`;
  return layout({ title: 'Build a schedule: the week, days off and summer', description: `Free planners for Philadelphia families: build the after-school week, plan the days school is closed, and line up summer camps week by week.`, pathName: schedulesPath, depth: D, current: schedulesPath, hero, body });
}

// "To do": what a signed-in parent still has to sign up for. A shell with the days off and the listings' names in it
// and nothing about anyone; site.js fills it from the days-off plan and the summer in the profile, or the ones on this
// device. Like the calendar it is kept out of search and loads no analytics or recordings.
function todoPage() {
  const D = 1, P = summerCamps.length ? summerPlan : null;
  const data = {
    year: +String(daysOff.schoolYear).slice(0, 4), offPage: link(offPath, D), sumPage: link(summerPath, D), calPage: link(yearPath, D),
    offDays: offDays.flatMap(d => d.dates.filter(x => x >= TODAY).map(x => ({ d: x, name: d.name }))),
    programs: Object.fromEntries(programs.filter(p => p.daysOff).map(p => [p.id, { n: p.name, href: link(programPath(p), D), go: outUrl(p.daysOff.url, { type: 'camp', program: p }), off: p.daysOff.dates.filter(x => x >= TODAY) }])),
    summer: P ? {
      year: summerYear, weeks: P.weeks.map(w => ({ d: w, label: P.label(w) })),
      camps: Object.fromEntries(P.camps.map(({ c, on, exact }) => [c.id, { n: c.name, w: on, x: exact ? 1 : 0, y: c.season || 0, href: campLink(c, D), go: outUrl(c.registerUrl || c.website, { type: 'camp' }) }])),
    } : null,
  };
  const hero = `    <h1><span class="when-out">${T(`A to-do list for camp sign-ups`)}</span><span class="when-in">${T(`To do`)}</span></h1>
    <p class="lede when-out">${T(`The camps you’ve planned and haven’t signed up for yet, in one list. It’s part of a free account.`)}</p>${heroCta(D, 'todo')}
    <p class="lede when-in">${T(`What’s left to sign up for. Putting a camp on your plan doesn’t sign your child up, so every camp day you’ve planned waits here until you tick it off.`)}</p>`;
  const body = `<div ${groupsAttrs(D)} data-clarity-mask="true" style="display:contents">
  <noscript><p class="ask">${T(`The to-do list needs JavaScript turned on.`)}</p></noscript>
  <section class="section when-out" id="todo-out">
    ${GATE ? planShow('todo', D) : `<h2>${T(`A list of what’s left to sign up for`)}</h2>
    <p>${T(`Plan the days school is closed and the weeks of summer, and each camp you pick lands on a to-do list with a link to that camp’s own sign-up page. Tick it off once you’ve signed up.`)}</p>
    <div class="actions"><a class="btn primary big" href="${link('register/', D)}?next=todo">${T(`Create a free account`)}</a></div>`}
  </section>
  <p class="hint when-in" id="todo-wait">${T(`Getting your list…`)}</p>
  <section class="section sum todo-sec needs-js-block" id="todo-page" hidden>
    <h2>${T(`Camps to sign up for`)}</h2>
    <p class="hint" id="todo-none" hidden>${T(`Nothing to sign up for yet. Put a camp on a day off or on a week of summer, and it lands here until you tick it off.`)}</p>
    <div class="todo-part" id="todo-off" hidden>
      <h3>${T(`Days off`)}</h3>
      <p class="hint" id="todo-src"></p>
      <div id="todo-list"></div>
    </div>${P ? `
    <div class="todo-part" id="todo-sum" hidden>
      <h3>${T(`Summer`)}</h3>
      <p class="hint" id="todo-sum-src"></p>
      <div id="todo-sum-list"></div>
    </div>` : ''}
    <p class="hint" id="todo-status" aria-live="polite"></p>
    <div class="actions todo-more"><a class="btn" href="${link(offPath, D)}#plan">${T(`Plan the days off`)}</a>${P ? `<a class="btn" href="${link(summerPath, D)}#plan">${T(`Plan the summer`)}</a>` : ''}<a class="btn" href="${link(yearPath, D)}">My kids’ calendar</a></div>
  </section>
  <section class="notes when-in">
    <h2>${T(`How this list works`)}</h2>
    <ul>
      <li>${T(`It’s made from your days-off plan: every day you’ve put a camp on, for every child. A day at home needs no sign-up, so it isn’t here.`)}</li>${P ? `
      <li>${T(`Your summer is here too: every camp you’ve put on a week, for every child.`)}</li>` : ''}
      <li>${T(`A tick is your own note. We can’t see whether you registered, and the camp isn’t told anything.`)}</li>
      <li>${T(`Ticks are kept with the plan, on this device and in your profile, so they follow you to another phone or computer.`)}</li>
      <li>${T(`Change the camp on a day or a week and its tick is cleared, because it’s a new sign-up.`)}</li>
    </ul>
  </section>
  <script type="application/json" id="todo-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
</div>`;
  return layout({ title: 'To do: camps to sign up for', description: `Your ${cfg.siteName} to-do list: the camps you’ve planned and haven’t signed up for yet.`, pathName: 'to-do/', depth: D, current: null, hero, body, next: 'todo', noindex: true, quiet: true, scripts: groupsScript(D) });
}

function calendarPage() {
  const D = 1, P = summerCamps.length ? summerPlan : null;
  const shortHours = c => String(c.hours || '').split(/\. /)[0].replace(/\.$/, '');
  const data = {
    year: +String(daysOff.schoolYear).slice(0, 4), schoolYear: daysOff.schoolYear, lastDay: daysOff.lastDay || '', site: cfg.siteUrl,
    board: link('board/', D), offPage: link(offPath, D), sumPage: link(summerPath, D),
    offDays: offDays.flatMap((d, bi) => d.dates.filter(x => x >= TODAY).map(x => ({ d: x, name: d.name, b: bi }))),
    // every listing a week or a day off can name: its name, its page, the sign-up dates it has posted, and the days off it posted a camp for
    programs: Object.fromEntries(programs.map(p => [p.id, { n: p.name, href: link(programPath(p), D), dates: upcomingDates(p).map(d => ({ date: d.date, label: d.label, ...(SIGNUP_DATES && dateKind(d) !== 'open' ? { k: dateKind(d) } : {}) })), ...(p.daysOff ? { off: p.daysOff.dates.filter(x => x >= TODAY), url: p.daysOff.url, go: outUrl(p.daysOff.url, { type: 'camp', program: p }) } : {}) }])),
    summer: P ? {
      year: summerYear, weeks: P.weeks.map(w => ({ d: w, label: P.label(w) })),
      camps: Object.fromEntries(P.camps.map(({ c, on, exact }) => [c.id, { n: c.name, w: on, x: exact ? 1 : 0, y: c.season || 0, h: shortHours(c), href: campLink(c, D), dates: (c.dates || []).filter(d => d.date >= TODAY).map(d => ({ date: d.date, label: d.label, ...(SIGNUP_DATES && dateKind(d) !== 'open' ? { k: dateKind(d) } : {}) })) }])),
    } : null,
  };
  const hero = `    <h1>${T(`My kids’ calendar`)}</h1>
    <p class="lede when-out">${T(`Gone are the days of tracking aftercare, days off, and summer camps in a bajillion different spreadsheets. Here’s a sample of what you’ll see with a free account: the whole year, all in one place.`)}</p>
    <p class="lede when-in">${T(`Everything you’ve planned for the school year and the summer, in one place: the after-school week, every day off, camp weeks and sign-up dates. Only you can see it.`)}</p>${GATE ? `
    <p class="hero-cta when-out"><a class="btn primary big" href="${link('register/', D)}?next=calendar" data-plan-cta="hero">${T(`Get started`)}</a><a class="btn big" href="${link('account/', D)}?next=calendar">${T(`Log in`)}</a><span>${T(`Free, with no password to remember: we email you a code, or you use Google.`)}</span></p>` : ''}`;
  const body = `<div ${groupsAttrs(D)} data-year-page data-clarity-mask="true" style="display:contents">
  <noscript><p class="ask">${T(`The calendar needs JavaScript turned on.`)}</p></noscript>
  <section class="section year-out" id="year-out">
    ${GATE ? planShow('year', D) : `<h2>${T(`The whole year, lined up`)}</h2>
    <p>${T(`Sign in and what you’ve planned comes together on one page, on any device.`)}</p>
    ${planExample('year')}
    <div class="actions"><a class="btn primary big" href="${link('register/', D)}?next=calendar">${T(`Create a free account`)}</a></div>`}
    <p class="hint">${GATE ? T(`The same account opens the planners:`) : T(`Planning doesn’t need an account:`)} <a href="${link('board/', D)}">${T(`build a week`)}</a>, <a href="${link(offPath, D)}#plan">${T(`plan the days off`)}</a>${P ? `, <a href="${link(summerPath, D)}">${T(`plan the summer`)}</a>` : ''}.</p>
  </section>
  <p class="hint when-in" id="year-wait">${T(`Getting your calendar…`)}</p>
  <section class="section sum year needs-js-block" id="year" hidden>
    <h2 id="year-h">${T(`The year`)}</h2>
    <div class="flag year-changed" id="year-changed" hidden></div>
    <div class="year-view-head off-view-head">
      <h3 id="year-view-h">${T(`Your plan`)}</h3>
      <div class="tabs view-switch board-views" id="year-views" role="group" aria-label="How to show the plan">
        <button type="button" class="tab vs" data-view="cal" aria-pressed="true">${T(`Calendar`)}</button><button type="button" class="tab vs" data-view="list" aria-pressed="false">${T(`List`)}</button><button type="button" class="tab vs" data-view="own" aria-pressed="false">${T(`Add dates`)}</button><button type="button" class="tab vs" data-view="share" aria-pressed="false">${T(`Share/Save`)}</button>
      </div>
    </div>
    <div data-year-pane="view">
      <div id="year-empty" hidden></div>
      <div id="year-full">
        <div id="year-week"></div>
        <div class="year-cal" id="year-cal"></div>
        <div id="year-agenda" hidden></div>
      </div>
    </div>
    <div data-year-pane="own" hidden>
      <p class="step-say">${T(`Your calendar fills in from your planners, and from any dates you add here yourself.`)}</p>
      <ul class="year-src" id="year-src"></ul>
${EVENTS_FOLLOW ? `    <div class="year-own year-evf" id="year-evf">
    <h3>${T(`Events you follow`)}</h3>
    <p>${T(`Tick one and each event it brings goes on this calendar by itself. You can take any of them off, and one you take off stays off.`)}</p>
    <ul class="g-list"></ul>
    <p class="hint" id="year-evf-none">${T(`You don’t follow any events yet. Tick “Events” on a program’s listing, or pick a kind and a neighborhood`)} <a href="${link(bulletinPath, D)}#like-these">${T(`on the events page`)}</a>.</p>
    </div>
` : ''}    <div class="year-own" id="year-own">
    <h3>${T(`Add your own dates`)}</h3>
    <p>${T(`Picture day, pretzel day, a form that’s due, a half day: anything you need to remember, for one child or for everyone. They show up on the calendar, in the pictures and in the file for your phone. Something that happens every week needs only the day of the week.`)}</p>
    <form class="own-form" id="own-form">
      <div class="field own-what"><label for="own-what">${T(`What`)}</label><input id="own-what" type="text" maxlength="60" list="own-ideas" placeholder="Picture day" autocomplete="off"></div>
      <datalist id="own-ideas">${['Picture day', 'Pretzel day', 'Early dismissal', 'Form due', 'Field trip', 'Library day', 'Gym day', 'Show and tell', 'Bring a snack', 'Dress-down day', 'Concert', 'Parent conference'].map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      <div class="field"><label for="own-rep">${T(`How often`)}</label><select id="own-rep"><option value="">One day</option><option value="w">Every week</option></select></div>
      <div class="field" id="own-when-field"><label for="own-when">${T(`When`)}</label><input id="own-when" type="date"></div>
      <div class="field" id="own-dow-field" hidden><label for="own-dow">${T(`Which day`)}</label><select id="own-dow">${[['mon', 'Mondays'], ['tue', 'Tuesdays'], ['wed', 'Wednesdays'], ['thu', 'Thursdays'], ['fri', 'Fridays'], ['sat', 'Saturdays'], ['sun', 'Sundays']].map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></div>
      <div class="field own-who-field"><span class="g-label" id="own-who-label">${T(`Who it’s for`)}</span><div class="own-who" id="own-who" role="group" aria-labelledby="own-who-label"></div></div>
      <div class="actions"><button type="submit" class="btn primary">Add it</button></div>
    </form>
    <details class="own-many">
      <summary>${T(`Add several at once`)}</summary>
      <p class="hint">${T(`Type or paste one on each line, starting with the date or the weekday. They go to whoever is picked under “Who it’s for”.`)}</p>
      <label class="vh" for="own-lines">${T(`Dates, one on each line`)}</label>
      <textarea id="own-lines" rows="5" placeholder="10/14 Picture day&#10;Oct 20 Photo forms due&#10;Wednesdays Pretzel day"></textarea>
      <div class="actions"><button type="button" class="btn" id="own-lines-add">Add these</button></div>
    </details>
    <p class="hint" id="own-status" aria-live="polite"></p>
    <ul class="g-list own-list" id="own-list" hidden></ul>
    <p class="hint">${T(`A weekly one repeats until the last day of school and skips the days school is closed. Your own dates are kept on this device only: they aren’t sent to us, so add them on the phone or computer you’ll look at.`)}</p>
  </div>
    </div>
    <div data-year-pane="share" hidden>
      <div id="year-full-share">
      <div class="year-step" id="year-share" hidden>
      <div class="card-maker sumcard" id="year-card" hidden>
          <h3>${T(`Make it a picture`)}</h3>
          <p>${T(`A calendar for each month, to print for the fridge or send to family. It’s made here in your browser.`)}</p>
          <div class="card-grid">
            <div class="card-fields">
              <div class="sum-pages" id="year-pages" role="group" aria-label="Which calendar"></div>
              <div class="field">
                <label for="year-title">${T(`Title`)}</label>
                <input id="year-title" type="text" maxlength="40" placeholder="Our year" autocomplete="off">
              </div>
              <label class="g-check" id="year-pic-own-row" hidden><input type="checkbox" id="year-pic-own" checked> <span>${T(`Show the dates I added, on every month they fall in`)}</span></label>
              <div class="field">
                <label for="year-photo">${T(`A photo (optional)`)}</label>
                <input id="year-photo" type="file" accept="image/*">
                <span class="hint">${T(`The photo never leaves this device. The calendar is made here in your browser, nothing is uploaded, and the photo isn’t saved.`)}</span>
                <button type="button" class="clear" id="year-photo-clear" hidden>Remove the photo</button>
              </div>
              <div class="actions">
                <button type="button" class="btn primary" id="year-pic-share" hidden>Share the calendar</button>
                <button type="button" class="btn" id="year-pic-copy" hidden>Copy picture</button>
                <button type="button" class="btn" id="year-pic-save">Save as image</button>
                <button type="button" class="btn" id="year-pic-all">Save all of them</button>
                <button type="button" class="btn" id="year-pic-print">Print</button>
              </div>
              <p class="hint" id="year-card-status" aria-live="polite"></p>
            </div>
            <div class="card-preview"><canvas id="year-canvas" width="1080" height="1350" role="img" aria-label="Preview of the calendar"></canvas></div>
          </div>
        </div>
      </div>
      <div class="year-step" id="year-pencil">
      <div class="year-file" id="year-file">
          <h3>${T(`Add it to your calendar`)}</h3>
          <p>${T(`One file with everything ticked below, for the calendar on your phone or computer. Open it and your calendar app adds the entries. It’s a copy: if a date changes later, this page will say so, and you download it again.`)}</p>
          <fieldset class="year-opts" id="year-opts">
            <legend class="vh">${T(`What goes in the file`)}</legend>
            <label><input type="checkbox" id="year-o-off" checked> ${T(`Days off, with each child’s plan`)}</label>
            <label><input type="checkbox" id="year-o-sum" checked> ${T(`Summer camp weeks`)}</label>
            <label><input type="checkbox" id="year-o-guide"> ${T(`Camps still showing last summer’s weeks, as a guide`)}</label>
            <label><input type="checkbox" id="year-o-signup" checked> ${T(`Sign-up dates`)}</label>
            <label><input type="checkbox" id="year-o-week"> ${T(`The after-school week, repeating every school week`)}</label>
            <label><input type="checkbox" id="year-o-own" checked> ${T(`Dates you added yourself`)}</label>
${EVENTS_FOLLOW ? `            <label><input type="checkbox" id="year-o-ev" checked> ${T(`Events you put on it`)}</label>
` : ''}          </fieldset>
          <div class="actions"><button type="button" class="btn primary" id="year-dl">Download the calendar file</button><button type="button" class="btn" id="year-print">Print this page</button></div>
          <p class="hint" id="year-status" aria-live="polite"></p>
        </div>
      </div>
      </div>
    </div>
  </section>
  <script type="application/json" id="year-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
</div>`;
  return layout({
    title: 'My kids’ calendar', description: `A private calendar of everything you’ve planned on ${cfg.siteName}: the after-school week, days off, summer camps and sign-up dates.`,
    pathName: yearPath, depth: D, current: null, hero, body, next: 'calendar', noindex: true, quiet: true, scripts: groupsScript(D),
  });
}
function summerSchedulePage() {
  const D = 1, P = summerPlan, year = summerYear, base = campsFile.season;
  const guide = P.dated.filter(x => !x.exact).length;
  const price = c => c.weekly === 0 ? 'Free' : c.weekly ? `$${c.weekly} a week` : '';
  const shortHours = c => String(c.hours || '').split(/\. /)[0].replace(/\.$/, '');
  const ageLine = c => c.ageMin || c.ageMax ? `Ages ${c.ageMin ? String(c.ageMin).replace('.5', '½') : ''}${c.ageMin && c.ageMax ? '–' : ''}${c.ageMax || (c.ageMin ? ' and up' : '')}`.replace('Ages –', 'Up to age ') : '';
  const schoolNote = i => P.lastDay && mondayOf(P.lastDay) === P.weeks[i] ? `School’s last day is ${new Date(P.lastDay + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' })}.` : '';
  const head = P.weeks.map((w, i) => { const d = utcDay(w); return `<th scope="col" data-w="${i}"><span>${MONTH_NAMES[d.getUTCMonth()].slice(0, 3)}</span><b>${d.getUTCDate()}</b></th>`; }).join('');
  const chartRows = P.dated.map(({ c, on, exact }) => `<tr data-camp="${esc(c.id)}" data-ages="${c.ageMin || 0} ${c.ageMax || 99}">
  <th scope="row"><a href="${campLink(c, D)}">${esc(c.name)}</a><small>${[ageLine(c), price(c), exact ? `${year} dates` : `${c.season} dates`].filter(Boolean).map(esc).join(' · ')}</small></th>
  ${P.weeks.map((w, i) => on.includes(i) ? `<td class="on${exact ? ' exact' : ''}" data-w="${i}"><span class="vh">${exact ? 'Runs' : 'Ran in ' + c.season}</span></td>` : `<td data-w="${i}"></td>`).join('')}
</tr>`).join('\n');
  const data = {
    year, base, page: `${cfg.siteUrl}/${summerPath}`, todo: YEAR_PAGE ? link('to-do/', D) : '', campsPage: link(campsPath, D), campUrl: link(`${campsPath}CAMP-ID/`, D),
    weeks: P.weeks.map((w, i) => ({ d: w, label: P.label(w), note: schoolNote(i) })),
    camps: Object.fromEntries(P.camps.map(({ c, on, exact }) => [c.id, { n: c.name, w: on, y: c.season || 0, x: exact ? 1 : 0, p: typeof c.weekly === 'number' ? c.weekly : null, h: shortHours(c), a: [c.ageMin || 0, c.ageMax || 99], hood: c.town || (c.neighborhoods || []).join(', '), ...(c.program ? { u: campLink(c, D) } : {}) }])),   // u: a camp tied to a program is read about on the program's page
  };
  const hero = `    <h1>${T(`Plan your summer, week by week`)}</h1>
    <p class="lede">${T(`{n} weeks between the last day of school and Labor Day. See which camps run each week, and line up your own summer.`, { n: P.weeks.length })}</p>${heroCta(D, 'summer')}
    <div class="facts">
      <span>Summer <b>${year}</b></span>
    </div>`;
  const body = `<div style="display:contents">
${guide ? `<section class="section when-in">
  <p class="flag camp-guide"><b>${T(`Most of these dates are from summer {year}, shown as a guide.`, { year: base })}</b> ${T(`A camp that hasn’t posted {next} yet is shown on the weeks it ran last summer, moved to the same week of the calendar. Camps usually post between December and March, and each one switches to its real dates when it does.`, { next: year })}</p>
</section>` : ''}
${jumpNav()}
<section class="section sum needs-js-block${GATE ? ' gated' : ''}" id="plan" data-jump-to="Your summer" data-summer data-suggest="${link('suggest/', D)}?kind=camp" data-clarity-mask="true">
  <h2${gateIn}>${T(`Your summer`)}</h2>
  ${planShow('sum', D)}
  <div${gateIn} style="display:contents">
  <p>${GATE ? T(`Add a camp to each week, for one child or for each of them. Your picks are saved on this device and in your profile, so they’re there on your other devices.`) : T(`Add a camp to each week, for one child or for each of them. Your picks are saved on this device and nowhere else.`)}</p>
  <div class="sum-kids"><div class="kids" id="sum-kids" role="group" aria-label="Which child"></div><button type="button" class="clear" id="sum-kid-add">Add a sibling</button><button type="button" class="clear" id="sum-kid-drop" hidden>Remove this child</button></div>
  <details class="kids-edit" id="sum-kid-edit">
    <summary>${T(`Name and age`)}</summary>
    <div class="sum-top">
      <div class="field sum-name"><label for="sum-name">${T(`First name (optional)`)}</label>
        <input id="sum-name" type="text" maxlength="40" autocomplete="off"><span class="hint">${GATE ? T(`Only you see this. A nickname or an initial works.`) : T(`Stays on this device.`)}</span></div>
      <div class="field sum-age"><label for="sum-age">${T(`Age this summer (optional)`)}</label>
        <select id="sum-age"><option value="">Any age</option>${Array.from({ length: 15 }, (_, i) => `<option value="${i + 3}">${i + 3}</option>`).join('')}</select></div>
    </div>
  </details>
  <div class="year-view-head off-view-head">
    <h3 id="sum-view-h">${T(`Week by week`)}</h3>
    <span class="vs-pick" aria-hidden="true">${T(`Pick your visual mode!`)}<svg viewBox="0 0 48 24" focusable="false"><path d="M2 4c10 0 18 4 26 12l6 6M34 14v8h-8" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
    <div class="tabs view-switch board-views" id="sum-views" role="group" aria-label="How to show the weeks">
      <button type="button" class="tab vs" data-view="list" aria-pressed="true">${T(`List`)}</button><button type="button" class="tab vs" data-view="cal" aria-pressed="false">${T(`Calendar`)}</button><button type="button" class="tab vs" data-view="chart" aria-pressed="false">${T(`Grid`)}</button><button type="button" class="tab vs" data-view="card" aria-pressed="false"><span class="vs-long">${T(`Share/Save`)}</span><span class="vs-short" aria-hidden="true">${T(`Share`)}</span></button>
    </div>
  </div>
  <div class="sum-tally main-tally"><div class="sum-strip" id="sum-strip" aria-hidden="true"></div><p id="sum-count" aria-live="polite"></p><p class="hint" id="sum-cost"></p><p class="off-todo-line" id="sum-todo-line" aria-live="polite"></p></div>
  <div class="year-cal off-month" id="sum-month" hidden></div>
  <div class="off-chart-slot" id="sum-chart-slot" hidden></div>
  <ol class="sum-weeks" id="sum-weeks"></ol>
  <p class="hint share-empty" id="sum-share-empty" hidden>${T(`Add a camp to a week first. Then this is where you share the summer, add it to your calendar, make a picture of it and keep it in your profile.`)}</p>
  <div class="actions sum-tools" id="sum-tools" hidden><button type="button" class="btn primary" id="sum-share" hidden>Share the plan</button><button type="button" class="btn" id="sum-cal">Add to calendar</button><button type="button" class="btn" id="sum-copy">Copy the plan as text</button><button type="button" class="btn" id="sum-print">Print the list</button><button type="button" class="clear" id="sum-clear">Clear the plan</button></div>
  <p class="hint" id="sum-status" aria-live="polite"></p>
  ${GROUPS ? `<div class="sum-profile" id="sum-profile" ${groupsAttrs(D)} hidden></div>` : ''}
  <div class="card-maker sumcard" id="sum-card" hidden>
    <h3>${T(`Make it a calendar`)}</h3>
    <p>${T(`One picture of the whole summer, or a calendar for each month, to print for the fridge or send to family. Every child with a camp picked is on it.`)}</p>
    <div class="card-grid">
      <div class="card-fields">
        <div class="sum-pages" id="sum-pages" role="group" aria-label="Which calendar"></div>
        <div class="field">
          <label for="sum-title">${T(`Title`)}</label>
          <input id="sum-title" type="text" maxlength="40" placeholder="Our summer" autocomplete="off">
        </div>
        <div class="field">
          <label for="sum-photo">${T(`A photo (optional)`)}</label>
          <input id="sum-photo" type="file" accept="image/*">
          <span class="hint">${T(`The photo never leaves this device. The calendar is made here in your browser, nothing is uploaded, and the photo isn’t saved.`)}</span>
          <button type="button" class="clear" id="sum-photo-clear" hidden>Remove the photo</button>
        </div>
        <div class="actions">
          <button type="button" class="btn primary" id="sum-pic-share" hidden>Share the calendar</button>
          <button type="button" class="btn" id="sum-pic-copy" hidden>Copy picture</button>
          <button type="button" class="btn" id="sum-pic-save">Save as image</button>
          <button type="button" class="btn" id="sum-pic-all">Save all of them</button>
          <button type="button" class="btn" id="sum-pic-print">Print</button>
        </div>
        <p class="hint" id="sum-card-status" aria-live="polite"></p>
      </div>
      <div class="card-preview"><canvas id="sum-canvas" width="1080" height="1350" role="img" aria-label="Preview of the summer calendar"></canvas></div>
    </div>
  </div>
  </div>
  <script type="application/json" id="summer-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
</section>
<section class="section sum-chart-section when-in" id="chart" data-jump-to="When camps run">
  <h2>${T(`When each camp runs`)}</h2>
  <div class="off-chart-block" id="sum-chart-block">
  <p>${T(`Each column is a week, named by its Monday. A filled box means the camp listed that week. The chart scrolls sideways and down.`)} <span class="needs-js${GATE ? ' when-in' : ''}">${T(`Tap a box to add that week to your summer.`)}</span></p>
  <p class="sum-key"><span><i class="k exact"></i>${T(`{year} dates`, { year })}</span><span><i class="k"></i>${T(`{year} dates, as a guide`, { year: base })}</span><span class="needs-js${GATE ? ' when-in' : ''}"><i class="k picked"></i>${T(`In your summer`)}</span></p>
  <p class="hint" id="sum-chart-note" aria-live="polite"></p>
  <div class="sum-chart-wrap" role="region" aria-label="When each camp runs" tabindex="0">
    <table class="sum-chart">
      <thead><tr><th scope="col">Camp</th>${head}</tr></thead>
      <tbody>
${chartRows}
      </tbody>
    </table>
  </div>
  ${P.undated.length ? `<h3 class="sub">${T(`No dates listed yet`)}</h3>
  <p>${T(`These camps haven’t put dates we can chart on their sites. You can still add one to any week in the list, then check with the camp.`)}</p>
  <ul class="plain cols">${P.undated.map(({ c }) => `<li><a href="${campLink(c, D)}">${esc(c.name)}</a></li>`).join('')}</ul>` : ''}
  </div>
</section>
<section class="section" id="more">
  <p><a class="btn" href="${link(campsPath, D)}">${T(`Every camp, with ages, hours and prices`)}</a></p>
  <p class="hint">${T(`Dates, prices and openings change, and many camps fill early. Confirm with the camp before you plan around a week.`)}</p>
</section>
</div>`;
  return layout({
    title: `Plan summer ${year}, week by week`,
    description: `A free planner for summer ${year} in Philadelphia: a camp for each of the ${P.weeks.length} weeks between the last day of school and Labor Day, for each child, with what it adds up to.`,
    pathName: summerPath, depth: D, current: null, hero, body, next: GATE ? 'summer' : '', showStreet: 'summer', scripts: GROUPS ? groupsScript(D) : '',
  });
}
// /summer-camps/weeks/: which camp runs which week, as a chart, for everyone. The planner keeps the same chart as
// its "Who's open" view for someone signed in.
function summerWeeksPage() {
  const D = 2, P = summerPlan, year = summerYear, base = campsFile.season;
  const guide = P.dated.filter(x => !x.exact).length;
  const price = c => c.weekly === 0 ? 'Free' : c.weekly ? `$${c.weekly} a week` : '';
  const ageLine = c => c.ageMin || c.ageMax ? `Ages ${c.ageMin ? String(c.ageMin).replace('.5', '½') : ''}${c.ageMin && c.ageMax ? '–' : ''}${c.ageMax || (c.ageMin ? ' and up' : '')}`.replace('Ages –', 'Up to age ') : '';
  const head = P.weeks.map((w, i) => { const d = utcDay(w); return `<th scope="col" data-w="${i}"><span>${MONTH_NAMES[d.getUTCMonth()].slice(0, 3)}</span><b>${d.getUTCDate()}</b></th>`; }).join('');
  const chartRows = P.dated.map(({ c, on, exact }) => `<tr data-camp="${esc(c.id)}" data-ages="${c.ageMin || 0} ${c.ageMax || 99}">
  <th scope="row"><a href="${campLink(c, D)}">${esc(c.name)}</a><small>${[ageLine(c), price(c), exact ? `${year} dates` : `${c.season} dates`].filter(Boolean).map(esc).join(' · ')}</small></th>
  ${P.weeks.map((w, i) => on.includes(i) ? `<td class="on${exact ? ' exact' : ''}" data-w="${i}"><span class="vh">${exact ? 'Runs' : 'Ran in ' + c.season}</span></td>` : `<td data-w="${i}"></td>`).join('')}
</tr>`).join('\n');
  const hero = `    <p class="where"><a href="${link(campsPath, D)}"><span aria-hidden="true">←</span> ${T(`All summer camps`)}</a></p>
    <h1>${T(`Which camps run each week of summer {year}`, { year })}</h1>
    <p class="lede">${T(`{n} weeks between the last day of school and Labor Day, and which of {m} camps has listed each one.`, { n: P.weeks.length, m: P.dated.length })}</p>
    <div class="facts">
      <span>Summer <b>${year}</b></span>
      <span><b>${P.weeks.length}</b> weeks</span>
      <span><b>${P.dated.length}</b> camps with dates</span>
    </div>`;
  const body = `<div style="display:contents">
${guide ? `<section class="section">
  <p class="flag camp-guide"><b>${T(`Most of these dates are from summer {year}, shown as a guide.`, { year: base })}</b> ${T(`A camp that hasn’t posted {next} yet is shown on the weeks it ran last summer, moved to the same week of the calendar. Camps usually post between December and March, and each one switches to its real dates when it does.`, { next: year })}</p>
</section>` : ''}
<section class="section sum-chart-section" id="chart">
  <h2>${T(`When each camp runs`)}</h2>
  <p>${T(`Each column is a week, named by its Monday. A filled box means the camp listed that week. The chart scrolls sideways and down.`)}</p>
  <p class="sum-key"><span><i class="k exact"></i>${T(`{year} dates`, { year })}</span><span><i class="k"></i>${T(`{year} dates, as a guide`, { year: base })}</span></p>
  <div class="sum-chart-wrap" role="region" aria-label="When each camp runs" tabindex="0">
    <table class="sum-chart">
      <thead><tr><th scope="col">Camp</th>${head}</tr></thead>
      <tbody>
${chartRows}
      </tbody>
    </table>
  </div>
  ${P.undated.length ? `<h3 class="sub">${T(`No dates listed yet`)}</h3>
  <p>${T(`These camps haven’t put dates we can chart on their sites. Ask each one which weeks it runs.`)}</p>
  <ul class="plain cols">${P.undated.map(({ c }) => `<li><a href="${campLink(c, D)}">${esc(c.name)}</a></li>`).join('')}</ul>` : ''}
</section>
<section class="section" id="plan-it">
  <h2>${T(`Line up your own summer`)}</h2>
  <p>${T(`Add a camp to each week, for one child or for each of them, and see what the summer adds up to.`)}</p>
  <p><a class="btn primary" href="${link(summerPath, D)}">${T(`Plan your summer`)}</a> <a class="btn" href="${link(campsPath, D)}">${T(`Every camp, with ages, hours and prices`)}</a></p>
  <p class="hint">${T(`Dates, prices and openings change, and many camps fill early. Confirm with the camp before you plan around a week.`)}</p>
</section>
</div>`;
  return layout({
    title: `Summer ${year} camp schedule for Philadelphia, week by week`,
    description: `See which of ${P.dated.length} Philadelphia day camps run each of the ${P.weeks.length} weeks of summer ${year}, between the last day of school and Labor Day, on one chart.`,
    pathName: weeksPath, depth: D, current: campsPath, hero, body, showStreet: 'summer',
    jsonLd: { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [[cfg.siteName, cfg.siteUrl + '/'], ['Summer camps', `${cfg.siteUrl}/${campsPath}`], [`Summer ${year}, week by week`, `${cfg.siteUrl}/${weeksPath}`]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) },
  });
}
// ---------- a page per summer camp ----------
// The list shows a short card for each camp; everything the camp posts is on its own page, which search engines can find.
const campPath = c => `${campsPath}${c.id}/`;
// Where a camp is read about: its own page, or its program's page when it is tied to one.
const campLink = (c, depth) => { const p = c.program && programs.find(x => x.id === c.program); return p ? `${link(programPath(p), depth)}#summer` : link(campPath(c), depth); };
// A camp shaped like a program, for the calendar files and links a sign-up date gets.
const campAsListing = c => ({ id: 'camp-' + c.id, name: c.name, website: c.website, register: { url: c.registerUrl || c.website } });
const campAges = c => c.ageMin || c.ageMax ? (c.ageMin && c.ageMax ? `Ages ${String(c.ageMin).replace('.5', '½')}–${c.ageMax}` : c.ageMin ? `Ages ${String(c.ageMin).replace('.5', '½')} and up` : `Up to age ${c.ageMax}`) : '';
const campPrice = c => c.weekly === 0 || (c.weekly === undefined && c.price === 'free') ? 'Free' : c.weekly ? `$${c.weekly} a week` : '';
const campHoursShort = c => String(c.hours || '').split(/[.;] /)[0].replace(/\.$/, '');
const campWeeksShort = c => { const m = /(January|February|March|April|May|June|July|August|September) \d{1,2} to (?:(?:January|February|March|April|May|June|July|August|September) )?\d{1,2}(?:, \d{4})?/.exec(String(c.weeks || '')); return m ? m[0] : ''; };
// A camp's summer section: the weeks it runs, the details, "Add to your summer", then the camp's own sign-up and
// website, and the follow box. The same block sits on a camp's own page and, for a camp tied to a program, on the
// program's page as its Summer section.
function summerBlock(c, D, inProgram = false) {
  const year = summerYear;
  const where = [c.address, c.town ? T(`outside Philadelphia`) : (c.neighborhoods || []).join(', ')].filter(Boolean);
  const rows = [['Ages', fold(esc(c.ages || ''))], ['Weeks', fold(esc(c.weeks || ''))], ['Hours', fold(esc(c.hours || ''))], ['Before and after', fold(esc(c.extended || ''))], ['Cost', fold(esc(c.cost || ''))], ['Help with cost', fold(esc(c.aid || ''))], ['Where', esc(where.length === 2 ? `${where[0]} (${where[1]})` : where[0] || '')], ['Bus from Philadelphia', fold(esc(c.bus || ''))], ['Getting there', travelLine(c)], ['Signing up', fold(esc(c.signup || ''))], ['Phone', c.phone ? `<a href="tel:+1-${esc(c.phone)}">${esc(c.phone)}</a>` : '']]
    .filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`);
  const campDates = (c.dates || []).filter(d => d.date >= TODAY);
  const campCal = campAsListing(c);
  // With "datesNeedAccount" on, the locked kinds of date show only signed in, with the lock after them (datesLock()). On a
  // program's page the lock brings the person back to the program.
  const host = inProgram && programs.find(p => p.id === c.program);
  const lock = datesLock(campDates, D, host ? `d:p:${host.id}` : `d:c:${c.id}`, 'dates-listing');
  const anchor = lock && !(host && upcomingDates(host).some(dateLocked)) ? '<span class="anchor" id="signup-dates"></span>' : '';
  // its "Signing up" words sit beside the locked date, and often say it, so they are locked with it
  if (lock && c.signup) { const i = rows.findIndex(x => x.startsWith('<dt>Signing up</dt>')); if (i > -1) rows[i] = rows[i].replace('<dt>', '<dt class="when-in dates-gated">').replace('<dd>', '<dd class="when-in dates-gated">'); }
  if (campDates.length) rows.splice(-1, 0, `<dt>Dates</dt><dd class="dates">${anchor}${campDates.map(d => `<span class="cal${gatedCls(d)}" data-date="${d.date}">${kindTag(d)}<b>${shortDate(d.date)}:</b> ${esc(d.label.replace(/\.$/, ''))}. ${PREVIEW ? '' : `<a href="${link('cal/' + campCal.id + '-' + d.date + '.ics', D)}" data-track="calendar">Add to calendar</a> `}<a href="${esc(gcalUrl(campCal, d))}" target="_blank" rel="noopener" data-track="calendar">${PREVIEW ? 'Add to Google Calendar' : 'Google Calendar'}</a></span>`).join('')}${lock}</dd>`);
  const plan = summerPlan.camps.find(x => x.c.id === c.id) || { on: [], exact: false };
  const old = c.season && c.season < year;
  // on a program's page the camp's own facts, which its own page keeps in the hero
  const facts = !inProgram ? '' : `<div class="facts kind-facts">
      ${c.name !== (programs.find(p => p.id === c.program) || {}).name ? `<span>${T(`Listed as`)} <b>${esc(c.name)}</b></span>` : ''}
      ${campAges(c) ? `<span><b>${esc(campAges(c))}</b></span>` : ''}
      ${campPrice(c) ? `<span><b>${esc(campPrice(c))}</b></span>` : ''}
      <span>${c.season ? (c.season >= year ? `Summer <b>${c.season}</b> details` : `<b>${c.season}</b> details, as a guide`) : 'No dates yet'}</span>
      <span>Checked <b>${longDate(c.checked)}</b></span>
      ${claimedMark('c:' + c.id, D)}
      ${spaceSlot('c:' + c.id, D)}
    </div>`;
  return `${facts}${old ? `<p class="flag camp-guide"><b>${T(`These are its summer {year} details, shown as a guide.`, { year: c.season })}</b> ${T(`It hasn’t posted summer {next} yet. This page changes when it does.`, { next: year })}${ALERTS ? ` <a href="#follow">${T(`Get an email when it does.`)}</a>` : ''}</p>` : ''}
    ${inProgram ? '' : photoSlot('c:' + c.id)}
    <article class="prog solo camp">
      <div class="strip camp-weeks">${plan.on.length ? `<p class="camp-weeks-h">${plan.exact ? T(`Weeks it runs in {year}`, { year }) : T(`Weeks it ran in {year}`, { year: c.season })}</p>
        <ol class="weekstrip">${summerPlan.weeks.map((w, i) => { const d = utcDay(w); return `<li class="${plan.on.includes(i) ? 'on' + (plan.exact ? ' exact' : '') : ''}"><span>${MONTH_NAMES[d.getUTCMonth()].slice(0, 3)}</span><b>${d.getUTCDate()}</b><i class="vh">${plan.on.includes(i) ? 'runs' : 'no camp'}</i></li>`; }).join('')}</ol>
        <p class="hint">${plan.exact ? T(`Each box is a week, named by its Monday.`) : T(`Each box is a week, named by its Monday in {year}: last summer’s weeks, moved to the same week of the calendar.`, { year })}</p>` : `<p class="hint">${T(`It hasn’t listed dates we can chart.`)}</p>`}</div>
      <dl>${rows.join('')}</dl>
      ${c.note ? `<p class="flag">${esc(c.note)}</p>` : ''}
      <div class="actions"><a class="btn primary needs-js" href="${link(summerPath, D)}?add=${esc(c.id)}">${T(`Add to your summer`)}</a><a class="btn" data-track="camp" href="${esc(outUrl(c.registerUrl || c.website, { type: 'camp' }))}" target="_blank" rel="noopener">${c.registerUrl ? T(`Find or book a spot`) : T(`The camp’s website`)}</a>${c.registerUrl ? `<a class="btn" data-track="website" href="${esc(outUrl(c.website, { type: 'camp' }))}" target="_blank" rel="noopener">${T(`The camp’s website`)}</a>` : ''}</div>
    </article>
    <p class="hint">${T(`Dates, prices and openings change, and many camps fill early. Confirm with the camp before you plan around a week.`)}${SIGNUP_DATES ? ` <a href="${link(datesPath, D)}">${T(`Every camp’s sign-up dates, in one list.`)}</a>` : ''}</p>`;
}
// A camp with no school-year listing: a page of its own, the same shape as a program's, with just a Summer section.
function campPage(c) {
  const D = 2, year = summerYear;
  const areas = campAreas(c).length === CAMP_AREAS.length ? [] : campAreas(c);
  // the camps closest to this one, for someone still looking
  const here = coordsOf(c.address);
  const near = here.length ? summerCamps.filter(x => x.id !== c.id && coordsOf(x.address).length).map(x => [x, Math.min(...here.flatMap(a => coordsOf(x.address).map(b => milesApart(a, b))))]).sort((a, b) => a[1] - b[1]).slice(0, 4) : [];
  const hero = `    <p class="where"><a href="${link(campsPath, D)}">${T(`Summer camps`)}</a></p>
    <h1>${esc(c.name)}</h1>
    <p class="lede">${esc(c.what)}</p>
    ${runsStrip(['summer'])}`;
  const snapshot = spotlight(T(`Camp spotlight`), [
    spotItem('type', 'Type', c.types.map(t => esc(TYPE[t].label)).join(', ')),
    spotItem('where', 'Where', [c.address ? esc(c.address) : '', c.town ? `<span class="hint">${T(`Outside Philadelphia`)}${c.bus ? ' · ' + T(`bus from the city`) : c.travel === true ? ' · ' + T(`a drive from the city`) : ''}</span>` : areas.length ? `<span class="hint">${esc(listNames(areas))}</span>` : ''].filter(Boolean).join(' ')),
    spotItem('grades', 'Ages', campAges(c) ? esc(campAges(c)) : ''),
    spotItem('spots', 'Price', campPrice(c) ? esc(campPrice(c)) : ''),
    spotItem('checked', 'Dates', c.season ? (c.season >= year ? `Summer <b>${c.season}</b> details` : `<b>${c.season}</b> details, as a guide`) : T(`No dates yet`)),
    spotItem('spots', 'Spots', spaceSlot('c:' + c.id, D), 'spot-live'),
    spotItem('listing', 'Listing', claimedMark('c:' + c.id, D), 'spot-live'),
    spotItem('checked', 'Checked', longDate(c.checked)),
    spotItem('listing', 'Backed by', vouchLine(c)),
  ]);
  const body = `<div data-camp-page="${esc(c.id)}" style="display:contents">
  ${pageNav(jumpNav())}
  ${snapshot}
  <section class="section follow-first" id="follow">
    ${ALERTS && GROUPS ? followBox(D, { key: 'c:' + c.id, name: c.name, place: 'camp', fav: true, cls: 'wide', events: evFollowKeys('c:' + c.id), title: T(`Follow it, or save it for later`), lede: c.season && c.season < year ? T(`One email when {camp} posts its {year} dates and prices, and one before sign-ups open if it names a day.`, { camp: c.name, year }) : T(`One email before sign-ups open at {camp}, if it names a day, and one when its dates or prices change.`, { camp: c.name }), hint: T(`An email the morning after it posts a date, and nothing else.`) }) : ''}
  </section>
  ${eventsSection(['c:' + c.id], D)}
  ${kindSection('summer', summerBlock(c, D))}
  <section class="section">
    ${ALERTS && GROUPS ? '' : c.season && c.season < year
    ? alertsBox(D, { camp: c, place: 'camp', title: T(`Tell me when it posts summer {year}`, { year }), lede: T(`One email when {camp} posts its {year} dates and prices, and one before sign-ups open if it names a day. Just this camp.`, { camp: c.name, year }) })
    : alertsBox(D, { camp: c, place: 'camp', title: T(`Tell me when something changes`), lede: T(`One email before sign-ups open at {camp}, if it names a day, and one when its dates or prices change. Just this camp.`, { camp: c.name }) })}
    ${listingTools('c:' + c.id, c.name, D, 'camp')}
  </section>
  ${premiumSlot('c:' + c.id, c.name, D)}
  ${near.length ? `<section class="section" id="near" data-jump-to="Close by">
    <h2>${T(`Camps close to this one`)}</h2>
    <div class="schools">
${near.map(([x, m]) => `<a class="prow" href="${campLink(x, D)}"><h3>${esc(x.name)}</h3><span class="what">${esc(x.what)}</span><span class="tally"><span class="pill mi-pill">${m < 0.1 ? 'Next door' : (Math.round(m * 10) / 10).toFixed(1) + ' mi'}</span><span class="hint">${[campAges(x), campPrice(x)].filter(Boolean).map(esc).join(' · ')}</span></span></a>`).join('\n')}
    </div>
    <p><a class="btn" href="${link(campsPath, D)}">${T(`All summer camps`)}</a> <a class="btn" href="${link(summerPath, D)}">${T(`Plan your summer, week by week`)}</a></p>
  </section>` : `<section class="section"><p><a class="btn" href="${link(campsPath, D)}">${T(`All summer camps`)}</a> <a class="btn" href="${link(summerPath, D)}">${T(`Plan your summer, week by week`)}</a></p></section>`}
  <p class="src">Checked ${longDate(c.checked)}. Sources: ${sourceLinks(c.sources, c)}</p>
  <p class="hint">${T(`We list camps from their own websites, and a new camp goes up only when someone outside it stands behind it: the City, a school, the American Camp Association, a nonprofit record, or a local newsroom that wrote about it. We don’t inspect camps, so ask any camp about its staff background checks before you sign up.`)}</p>
</div>`;
  const url = `${cfg.siteUrl}/${campPath(c)}`;
  const desc = [campAges(c), campWeeksShort(c), campHoursShort(c), campPrice(c)].filter(Boolean).join(', ');
  return layout({
    title: (where => c.season >= year ? firstFit(`${c.name}: summer camp ${year} ${where}`, `${c.name}: summer camp ${year}`, `${c.name}: summer camp ${where}`) : `${c.name}: summer camp ${where}`)(c.town ? 'near Philadelphia' : 'in Philadelphia'),
    // Everything, when it fits; when it doesn't, the ages and the weekly price stay up front, in brackets after the name,
    // and the summary follows (ended at a sentence or clause by layout()).
    description: (full => full.length <= DESC_MAX ? full : `${c.name}${(f => f ? ` (${f})` : '')([campAges(c), campPrice(c)].filter(Boolean).map(x => x.charAt(0).toLowerCase() + x.slice(1)).join(', '))}: ${c.what.replace(/\.$/, '')}.`)(`${c.name}: ${c.what.replace(/\.$/, '')}. ${desc ? desc + '. ' : ''}Weeks, hours, cost and how to sign up.`),
    pathName: campPath(c), depth: D, current: null, hero, body, showStreet: 'summer',
    jsonLd: { '@context': 'https://schema.org', '@graph': [
      { '@type': c.address && coordsOf(c.address).length ? 'LocalBusiness' : 'Organization', '@id': url + '#camp', name: c.name, description: c.what, url: c.website, ...(coordsOf(c.address).length ? { address: c.town ? `${streetAddresses(c.address)[0]}` : `${streetAddresses(c.address)[0]}, Philadelphia, PA`, geo: { '@type': 'GeoCoordinates', latitude: coordsOf(c.address)[0][0], longitude: coordsOf(c.address)[0][1] } } : {}), ...(c.phone ? { telephone: '+1-' + c.phone } : {}) },
      { '@type': 'BreadcrumbList', itemListElement: [[cfg.siteName, cfg.siteUrl + '/'], ['Summer camps', `${cfg.siteUrl}/${campsPath}`], [c.name, url]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) },
    ] },
  });
}
// A camp tied to a program lives on the program's page. Its old address keeps a page that sends people on (the
// .htaccess 301 does it first, where it runs), so links in old emails and bookmarks still land.
function campMovedPage(c) {
  const prog = programs.find(p => p.id === c.program);
  const to = `${link(programPath(prog), 2)}#summer`;   // relative, so the page works wherever the site is served from
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(c.name)} | ${esc(cfg.siteName)}</title>
<meta name="robots" content="noindex">
<link rel="canonical" href="${esc(`${cfg.siteUrl}/${programPath(prog)}#summer`)}">
<meta http-equiv="refresh" content="0; url=${esc(to)}">
<p>${esc(c.name)} is now on <a href="${esc(to)}">${esc(fullName(prog))}’s page</a>, under Summer.</p>
`;
}
function summerCampsPage() {
  const D = 1;
  const base = campsFile.season, next = base + 1;
  const list = [...summerCamps].sort((a, b) => a.name.localeCompare(b.name));
  const shapeCamp = c => ({ ...shapeFor('summer', c), neighborhoods: campAreas(c) });   // what the filter bar sees: parts of the city
  const shaped = list.map(shapeCamp);
  const ahead = list.filter(c => c.season > base).length;
  const posted = list.filter(c => c.season >= summerYear).length;   // for the description: how many have posted the summer people are planning
  // On the list each camp is one row: what it is and the handful of facts people sort by. Its own page has the rest.
  const sc = typeSections('summer', list, D, shapeCamp);
  const todo = campsFile.todo || [];
  const hero = `    <h1>${T(`Summer camps in Philadelphia`)}</h1>
    <p class="lede">${T(`Day camps inside the city, with the ages, weeks, hours and prices each camp posts on its own site.`)}</p>`;
  const body = `<section class="section">
  <p class="flag camp-guide"><b>${T(`Most of what’s here is from summer {year}, shown as a guide.`, { year: base })}</b> ${T(`Camps usually post next summer between December and March. Each listing changes to {year} when its camp posts dates and prices, and says so on its card.`, { year: next })}${ALERTS ? ' ' + T(`Waiting on one camp? Its page has a box to be emailed when it posts.`) : ''}</p>
  ${lowCost().count >= 3 ? `<p><a href="${link(freeCampsPath, D)}">${T(`Free and low-cost camps`)}</a>: ${T(`the free ones, the lowest weekly prices, and the camps that help families with the cost.`)}</p>` : ''}
  ${SIGNUP_DATES ? `<p><a href="${link(datesPath, D)}">${T(`Sign-up dates`)}</a>: ${T(`when each camp opens registration, and when its early-bird price ends, in date order.`)}</p>` : ''}
</section>
${filterBar({ list: shaped, depth: D, show: { grade: false, age: true }, near: true, focus: 'near', focusNoun: 'camps', searchLabel: `Looking for a particular camp?`, placeholder: 'Its name, or try art, tennis, Mount Airy…' }).replace('data-filters', 'data-filters data-noun="camp" data-nouns="camps"')}
<p class="hint">${T(`Grades here are worked out from each camp’s ages, so check the ages on the camp’s page. Each camp has its own page with everything it posts.`)}</p>
${noMatch(D)}
${sc.sections}
${planLine(T(`Line up a camp for every week of the summer, or see which camps run in each week first.`), [[link(summerPath, D), T(`Plan your summer`)]])}
${todo.length ? `<section class="section">
  <h2>${T(`Camps we haven’t been able to read yet`)}</h2>
  <p>${T(`These run day camps in or near the city too. Their details go up once we’ve read them on the camp’s own site.`)}</p>
  <ul class="plain cols">${todo.map(t => `<li>${esc(t.name)}</li>`).join('')}</ul>
</section>` : ''}
<section class="section">
  <h2 id="suggest-camp">${T(`Suggest a camp`)}</h2>
  <p>${T(`Know a day camp in or near the city that isn’t here? Send its name and its website, and we’ll read it and add it.`)}</p>
  <p><a class="btn primary" href="${link('suggest/', D)}?kind=camp">${T(`Suggest a camp`)}</a>${GROUPS ? ` <a class="btn" href="${link('managers/', D)}">${T(`I run a camp`)}</a>` : ''}</p>
  <p class="hint">${T(`Listings come from each camp’s public pages and are not endorsements. Dates, prices and openings change, so confirm with the camp before you plan around it.`)}</p>
</section>`;
  return layout({
    title: `Philadelphia summer camps ${summerYear}: ages, weeks, hours, prices`,
    description: `${list.length} summer day camps in and around Philadelphia${posted && posted < list.length ? `, ${posted} with ${summerYear} dates posted so far` : ''}: ages, weeks, hours, cost, before and after care, and sign-up dates.`,
    pathName: campsPath, depth: D, current: null, hero, body, showStreet: 'summer',
    shareImage: { page: true, alt: `${cfg.siteName}: summer day camps in Philadelphia` },
    jsonLd: { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: list.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, url: `${cfg.siteUrl}/${campPath(c)}` })) },
  });
}

// The Sponsored page (step P7; docs/program-managers.md, "The Sponsored page"). One labeled page where every listing
// with premium (paid through Stripe or made premium by hand, not a free program's no-charge premium) has a tile, so
// families who don't know it can find it, with no list or search reordered: camps from January 1 to April 30, while families choose summers, and after-school programs the rest of
// the year. The page is built empty: site.js asks the accounts service (GET sponsored) for the season and its tiles,
// each drawn from the listing's own facts plus the line its manager wrote once it is approved, shows the season's
// heading, and puts the tiles in a new order every visit. Every tile says "Sponsored" and opens the listing on this
// site. Kept out of search engines and the sitemap; linked from the header bar and the footer while it is on.
const sponsoredPath = 'sponsored/';
function sponsoredPage() {
  const D = 1;
  const hero = `    <h1 id="sp-title">${T(`Sponsored listings`)}</h1>
    <p class="lede" id="sp-lede"></p>`;
  const body = `<section class="section sp-page">
  <template id="sp-season-camps"><b>${T(`Sponsored summer camps`)}</b><span>${T(`Summer day camps with a premium listing, shown to families while they choose summers, January to April 30.`)}</span></template>
  <template id="sp-season-programs"><b>${T(`Sponsored after-school programs`)}</b><span>${T(`After-school programs with a premium listing, shown to families May to December.`)}</span></template>
  <div class="sp-tiles" id="sp-tiles" data-sponsored data-api="${link('groups/api.php', D)}" data-root="${link('', D)}" aria-live="polite"><p class="hint">${T(`Loading…`)}</p></div>
  <noscript><p>${T(`This page needs JavaScript to show its tiles. Every listing is on the site’s own lists.`)}</p></noscript>
  <p class="hint">${T(`Looking for everything?`)} <a href="${link(campsPath, D)}">${T(`Every summer camp`)}</a> ${T(`and`)} <a href="${link('', D)}">${T(`every school’s after-school programs`)}</a> ${T(`are on the site’s own lists, where nothing is paid for.`)}</p>
  <p class="sp-what"><button type="button" class="linkish" data-dialog="sp-what">${T(`What’s a sponsored post?`)}</button></p>
  <dialog id="sp-what" class="pas-dialog" aria-labelledby="sp-what-h"><div class="pas-dialog-in">
    <h2 id="sp-what-h">${T(`What’s a sponsored post?`)}</h2>
    <p>${T(`A sponsored post comes with a premium account. They are randomized for now and show up in different orders each time. No other list on the website is determined by premium features currently.`)}</p>
    <button type="button" class="btn primary" data-dialog-close>${T(`Got it`)}</button>
  </div></dialog>
</section>
<section class="section sp-run" id="run-a-program">
  <h2>${T(`Run a camp or a program?`)}</h2>
  <p>${T(`A tile here comes with a premium listing: camps show from January to April, after-school programs the rest of the year. Claim your listing, then turn on premium from its tools.`)}</p>
  <p><a class="btn" href="${link('managers/', D)}">${T(`For program managers`)}</a></p>
</section>`;
  return layout({ title: `Sponsored camps and after-school programs in Philadelphia`, description: `Camps and after-school programs with a premium listing, each labeled Sponsored and shown in a new order on every visit.`, pathName: sponsoredPath, depth: D, current: null, hero, body, noindex: true });
}

// Free and low-cost camps: the free summer camps, the lowest weekly prices, the camps that offer families help with the
// cost (each row's line is what the camp says about it), and the programs whose day camps on days off are free (each
// row starts with its own cost line, since some are free only for students at the school). Built from the same data as
// the camps list; with fewer than three it is marked noindex and left out of the sitemap.
function freeCampsPage() {
  const D = 2, { free, cheap, helped, offFree, count } = lowCost();
  const shapeCamp = c => ({ ...shapeFor('summer', c), neighborhoods: campAreas(c) });
  const helpLine = c => String(c.aid).split(/(?<=\.)\s+/).filter(x => HELP_WITH_COST.test(x)).join(' ') || c.aid;
  const block = (id, h, lede, rows) => !rows.length ? '' : `<section class="section" id="${id}">
  <h2>${h} (${rows.length})</h2>
  <p>${lede}</p>
  <div class="schools">
${rows.join('\n')}
  </div>
</section>`;
  const hero = `    <h1>${T(`Free and low-cost camps in Philadelphia`)}</h1>
    <p class="lede">${T(`Summer day camps that are free, cost {low} a week or less, or help families with the cost, and the programs whose day camps on school days off are free.`, { low: '$' + LOW_WEEKLY })}</p>`;
  const body = `<section class="section">
  <p class="flag camp-guide">${T(`Prices and help are what each camp posts on its own site. A camp that hasn’t posted summer {year} yet shows its {last} details as a guide.`, { year: summerYear, last: summerYear - 1 })}</p>
</section>
${block('free', T(`Free summer camps`), T(`No fee to attend.`), free.map(c => listRow('summer', c, D, shapeCamp(c))))}
${block('under', T(`{low} a week or less`, { low: '$' + LOW_WEEKLY }), T(`The lowest weekly prices the camps post.`), cheap.map(c => listRow('summer', c, D, shapeCamp(c))))}
${block('help', T(`Scholarships, financial aid and fee waivers`), T(`These cost more, but each camp says on its own site that families can get help with the cost. The line under each name is what it says.`), helped.map(c => listRow('summer', { ...c, what: helpLine(c) }, D, shapeCamp(c))))}
${block('days-off', T(`Free day camps on school days off`), T(`Programs whose day camps on the days schools are closed cost nothing. Each line starts with what the program says about the cost.`), offFree.map(p => listRow('off', { ...p, daysOff: { ...p.daysOff, summary: `${String(p.daysOff.cost).replace(/\.$/, '')}. ${p.daysOff.summary || p.what}` } }, D)))}
${planLine(T(`See every camp, or line up a camp for each week of the summer.`), [[link(campsPath, D), T(`All summer camps`)], [link(summerPath, D), T(`Plan your summer`)]])}
<section class="section">
  <p class="hint">${T(`Listings come from each camp’s public pages and are not endorsements. Dates, prices and help with cost change, so confirm with the camp before you plan around it.`)}</p>
</section>`;
  const all = [...free, ...cheap, ...helped].map(c => [c.name, c.program ? `${programPath(programs.find(p => p.id === c.program))}#summer` : campPath(c)]).concat(offFree.map(p => [fullName(p), programPath(p) + '#days-off']));
  return layout({
    title: 'Free and low-cost summer camps in Philadelphia',
    description: `${count} free and low-cost camps in Philadelphia: free summer camps, camps at $${LOW_WEEKLY} a week or less, camps with scholarships, financial aid or fee waivers, and free day camps on school days off.`,
    pathName: freeCampsPath, depth: D, current: null, hero, body, showStreet: 'summer', noindex: count < 3,
    jsonLd: { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: all.map(([name, u], i) => ({ '@type': 'ListItem', position: i + 1, name, url: `${cfg.siteUrl}/${u}` })) },
  });
}

// ---------- school closings (step P8 of the master plan; docs/closures.md) ----------
// /closures/: what the District announced (its words, its link, when), then which programs that serve a school are
// open, by their answer to the roll call, and the ones that haven't said with what they usually do. Everything that
// changes comes from the public "closures" request in the browser; the page itself carries the programs and schools.
// Out of season it lists what each program usually does when schools close. /closures/answer/ is where a manager's
// one-tap links land (quiet: the link carries a signature).
const closuresPath = 'closures/';
function closuresPage() {
  const D = 1;
  const data = {
    schools: [...schools].sort((a, b) => a.shortName.localeCompare(b.shortName)).map(s => [s.id, s.shortName, clDistrict(s) ? 1 : 0]),
    programs: programs.filter(p => !campOnly(p)).map(p => ['p:' + p.id, p.name, link(programPath(p), D), Object.keys(p.schools || {}), p.closurePolicy || '', p.earlyPolicy || '']),
    words: { c: CL_POLICY, e: CL_EARLY },
  };
  const hero = `    <h1>${T(`School closings, late openings and early dismissals`)}</h1>
    <p class="lede">${T(`When the School District of Philadelphia closes schools, opens late or dismisses early, this page shows its announcement and which after-school programs say they’re open.`)}</p>`;
  const body = `<div class="prose cl-page" data-closures-page data-api="${link('groups/api.php', D)}">
  <div class="field cl-pick"><label for="cl-school">${T(`Your school`)}</label><select id="cl-school"><option value="">${T(`Pick a school`)}</option>${data.schools.map(s => `<option value="${esc(s[0])}">${esc(s[1])}</option>`).join('')}</select></div>
  <div data-cl-now aria-live="polite"><p class="hint">${T(`Checking for an announcement…`)}</p></div>
  <section class="section">
    <h2>${T(`How this works`)}</h2>
    <p>${T(`We read the District’s own website through the day in the school year. An announcement shows here only once it’s been on the District’s site on two looks a few minutes apart, word for word, and we link to it. We never go by the weather, the news or another district.`)}</p>
    <p>${T(`Programs tell us themselves whether they’re open, the moment the District announces. Until a program answers, you see what it usually does, if it has told us or its website says.`)}</p>
    <p>${T(`Charter schools keep their own calendars and announce their own closings: check with the school.`)}</p>
    ${GROUPS ? `<p>${T(`Want an email or a notification when your school closes, opens late or dismisses early?`)} <a href="${link('account/', D)}#emails">${T(`Turn it on in your account`)}</a>.</p>` : ''}
    ${CLOSURES.page ? `<p><a href="${esc(CLOSURES.page)}" rel="noopener">${T(`The District’s weather and emergency protocol`)}</a> ${T(`says how it decides and announces.`)}</p>` : ''}
  </section>
  <script type="application/json" id="closures-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
</div>`;
  return layout({ title: 'School closings, late openings and early dismissals in Philadelphia', description: 'When Philadelphia schools close, open late or dismiss early: the District’s announcement, and which after-school programs say they’re open.', pathName: closuresPath, depth: D, hero, body });
}
function closuresAnswerPage() {
  const D = 2;
  const hero = `    <h1>${T(`Are you open?`)}</h1>
    <p class="lede">${T(`Your answer shows on your listing and on our closings page as soon as you send it.`)}</p>`;
  const body = `<div class="prose cl-answer" data-closure-answer data-api="${link('groups/api.php', D)}" data-page="${link(closuresPath, D)}"><p class="hint">${T(`Loading…`)}</p></div>`;
  return layout({ title: 'Are you open?', description: 'A program’s answer to a school closing.', pathName: closuresPath + 'answer/', depth: D, hero, body, noindex: true, quiet: true });
}

// ---------- the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") ----------
// Every date ahead on one page: each program's register.dates and each camp's dates, a month at a time in date order.
// A row has the date, its kind as a small label, the label itself, the listing's name and link, "Add to calendar" and
// Follow. The filters run on site.js's one engine: the kind of program, the kind of date (dkind), age and part of the
// city. Nothing paid changes the order: it is the calendar's. Built only with "signupDates" on; past dates drop off
// with the nightly rebuild.
const DATE_KIND_FILTER = { open: 'Sign-ups open', early: 'Early price ends', aid: 'Aid due', last: 'Last day to enroll' };
const signupDateRows = () => [
  ...programs.flatMap(p => upcomingDates(p).map(d => { const kind = leadPart(p); return { d, kind, name: fullName(p), key: 'p:' + p.id, cal: p, shaped: { ...shapeFor(kind, p), neighborhoods: campAreas({ neighborhoods: programHoods(p) }) }, href: D => link(programPath(p), D), url: `${cfg.siteUrl}/${programPath(p)}` }; })),
  ...summerCamps.flatMap(c => (c.dates || []).filter(d => d.date >= TODAY).map(d => { const prog = c.program && programs.find(x => x.id === c.program); return { d, kind: 'summer', name: c.name, key: 'c:' + c.id, cal: campAsListing(c), shaped: { ...shapeFor('summer', c), neighborhoods: campAreas(c) }, href: D => campLink(c, D), url: prog ? `${cfg.siteUrl}/${programPath(prog)}#summer` : `${cfg.siteUrl}/${campPath(c)}` }; })),
].sort((a, b) => a.d.date.localeCompare(b.d.date) || a.name.localeCompare(b.name));
// A Follow button on its own, for a row: the follow box's engine in site.js, without its words. The first one on a
// page carries the accounts' settings (site.js reads them from the first follow box).
const followMini = (depth, key, name, place, first) => !(ALERTS && GROUPS) ? '' : `<div class="follow follow-mini" data-follow="${esc(key)}" data-name="${esc(name)}" data-place="${place}"${first ? ' ' + groupsAttrs(depth) : ''} data-accounts="${link('assets/groups.js', depth)}${GROUPS_V}"${PREVIEW ? ' data-preview="1"' : ''} data-clarity-mask="true">
      <div class="follow-acts"><button class="btn primary" type="button" data-follow-btn aria-label="${esc(copyNow(`Follow`) + ' ' + name)}">${T(`Follow`)}</button></div>
      <div class="follow-signin" data-follow-signin hidden></div>
      <p class="follow-status" data-follow-status aria-live="polite"></p>
      <div class="follow-more" data-follow-more hidden></div>
    </div>`;
function datesPage() {
  const D = 1, rows = signupDateRows();
  const weekdayShort = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
  const row = (r, i) => {
    const k = dateKind(r.d), calId = r.cal.id, g = gatedCls(r.d);
    return `<div class="drow dk-${k}" id="d-${esc(r.key.replace(':', '-'))}-${r.d.date}" ${itemAttrs({ ...r.shaped, _kind: r.kind }, [r.d.label, DATE_KIND_FILTER[k], ...(r.shaped.neighborhoods || [])])} data-dkind="${k}" data-key="${esc(r.key)}">
    <p class="drow-when${g}"><span>${weekdayShort(r.d.date)}</span><b>${shortDate(r.d.date)}</b></p>${g ? `<p class="drow-when drow-locked when-out">${LOCK_ICON}<span>${T(`Free with an account`)}</span></p>` : ''}
    <div class="drow-main">
      <p class="drow-top">${kindTag(r.d)}<a class="drow-name" href="${r.href(D)}">${esc(r.name)}</a> <span class="drow-kind">${esc(KIND_NAME[r.kind])}</span><span class="drow-mi" data-mi hidden></span></p>
      <p class="drow-label${g}">${esc(r.d.label.trim().replace(/\.$/, ''))}.</p>
      <p class="drow-acts${g}">${PREVIEW ? '' : `<a href="${link('cal/' + calId + '-' + r.d.date + '.ics', D)}" data-track="calendar">${T(`Add to calendar`)}</a>`}<a href="${esc(gcalUrl(r.cal, r.d))}" target="_blank" rel="noopener" data-track="calendar">${T(`Google Calendar`)}</a></p>${g ? `<p class="drow-acts drow-lockline when-out">${lockLinks(D, 'dates', 'dates-page', true)}</p>` : ''}
    </div>
    ${followMini(D, r.key, r.name, 'dates', i === 0)}
  </div>`;
  };
  const months = [...new Set(rows.map(r => r.d.date.slice(0, 7)))];
  const monthName = ym => `${MONTH_NAMES[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`;
  const sections = months.map(ym => { const these = rows.filter(r => r.d.date.startsWith(ym)); return `<section class="section dmonth" id="m-${ym}" data-group data-jump-to="${esc(monthName(ym).replace(/ \d{4}$/, ''))}">
  <h2>${monthName(ym)} <span class="n-wrap">(<span class="n">${these.length}</span>)</span></h2>
  <div class="drows">
  ${these.map(r => row(r, rows.indexOf(r))).join('\n  ')}
  </div>
</section>`; }).join('\n');
  const counts = Object.fromEntries(DATE_KINDS.map(k => [k, rows.filter(r => dateKind(r.d) === k).length]));
  const dbtn = (v, label, n) => `<button type="button" class="tbtn dk-btn${v === 'ALL' ? '' : ' dk-' + v}" id="dkind-${v}" data-f="dkind" data-v="${v}" data-label="${esc(label)}" aria-pressed="${v === 'ALL'}">${esc(label)}${n === null ? '' : ` (${n})`}</button>`;
  const kindsHere = DATE_KINDS.filter(k => counts[k]);
  // What fits each school, for a parent who has saved one (site.js): its after-school programs, and the camps and
  // classes in its part of the city ("a": the areas as the filter names them, "n": in words).
  const fit = Object.fromEntries(schools.filter(s => schoolHoods(s).length).map(s => { const areas = campAreas({ neighborhoods: schoolHoods(s) }); return [s.id, { a: areas.map(hoodSlug), n: listNames(areas) }]; }));
  const dkindRow = kindsHere.length > 1 ? `<div class="frow" id="by-dkind"><span class="flabel">Date</span><div class="rail" role="group" aria-label="Kind of date">${dbtn('ALL', 'Any date', null)}${kindsHere.map(k => dbtn(k, DATE_KIND_FILTER[k], counts[k])).join('')}</div></div>` : '';
  const hero = `    <h1>${T(`Sign-up dates`)}</h1>
    <p class="lede">${T(`When sign-ups open, when an early price ends, when aid applications are due and the last day to enroll, for every camp and program that has posted a date. Each one comes from the program’s own site.`)}</p>`;
  // With "datesNeedAccount" on (docs/pages.md "Sign-up dates need an account"), a line above the list says which dates
  // are for an account, signed out, when any of them is on the page.
  const lockedHere = rows.filter(r => dateLocked(r.d)).length;
  const band = !lockedHere ? '' : `<div class="cal date-lock date-band when-out">${LOCK_ICON}<span class="date-lock-t"><b>${T(`When sign-ups open is for everyone. When an early price ends, when aid is due and the last day to enroll are free with an account.`)}</b> ${lockLinks(D, 'dates', 'dates-page', false)}</span></div>`;
  const body = `<section class="section">
  <p class="flag camp-guide">${T(`Camps usually open sign-ups between December and March, and the popular ones fill fast. Dates move, so check with the program before you plan around one.`)}</p>
  <p class="dkind-key">${DATE_KINDS.filter(k => counts[k]).map(k => `<span class="dkind dk-${k}">${T(DATE_KIND_LABEL[k])}</span> ${T({ open: `sign-ups open`, early: `the last day for a lower price`, aid: `aid or scholarship applications due`, last: `the last day to enroll` }[k])}`).join('<span class="dot" aria-hidden="true"> · </span>')}</p>${band}
</section>
${rows.length ? `${filterBar({ list: rows.map(r => ({ ...r.shaped, _kind: r.kind })), depth: D, show: { type: true, grade: false, age: true, hood: true, cost: false, day: false }, rows: dkindRow, searchLabel: `Looking for a particular camp or program?`, placeholder: 'A name, or try dance, swim, Northwest…' }).replace('data-filters', `data-filters data-fit="${esc(JSON.stringify(fit))}" data-fit-ll="${esc(JSON.stringify(SCHOOL_LL))}" data-remember="kind type hood plan" data-noun="date" data-nouns="dates"`)}
<p class="fit-line" data-fit-line hidden></p>
${noMatch(D)}
${sections}` : `<section class="section"><p class="ask">${T(`No program or camp on the site has posted a date ahead yet. They show up here as soon as one does.`)}</p></section>`}
<section class="section">
  ${datesBox(D, { pick: true, place: 'dates', cls: 'wide', title: T(`Get these by email`), lede: T(`Follow your school, and the sign-up dates at the programs that serve it reach you by email. For a summer camp, tap Follow on its date.`), hint: T(`Each date reaches you the morning after it’s posted here, then again the day before and at about 8 that morning. Days off come in a {day} round-up.`, { day: SEND_DAY_NAME }), old: { place: 'dates', title: T(`Get these by email`), lede: T(`Pick your school, then leave your first name and an email address. The sign-up dates at the programs that serve it come by email.`) } })}
</section>
${planLine(T(`Found a camp you like? See its weeks, or line one up for every week of the summer.`), [[link(campsPath, D), T(`All summer camps`)], [link(summerPath, D), T(`Plan your summer`)]])}
<section class="section">
  <p class="hint">${T(`Dates come from each program’s and camp’s own website, read again about once a month, or from the program itself. A camp that hasn’t posted a date yet isn’t here: its page has a box to be told when it does.`)}</p>
</section>`;
  const listed = [...new Map(rows.map(r => [r.key, r])).values()];
  return layout({
    title: `When summer camp registration opens in Philadelphia (${summerYear})`,
    description: `When Philadelphia summer camps, after-school programs and classes open registration, when early-bird prices end, aid deadlines and last days to enroll.`,
    pathName: datesPath, depth: D, current: null, hero, body, showStreet: 'summer', noindex: !rows.length,
    jsonLd: { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: listed.map((r, i) => ({ '@type': 'ListItem', position: i + 1, name: r.name, url: r.url })) },
  });
}

// ---------- weekend classes: any listing with a "weekend" block ----------
const weekendPrograms =programs.filter(p => p.weekend).sort((a, b) => a.name.localeCompare(b.name));
const WEEKEND_DAY = { sat: 'Saturday', sun: 'Sunday' };
// A weekend class has no school and no pickup, so where it is decides who it suits: the page groups and filters by
// part of the city (the same areas the summer camps use) and each card names its neighborhood.
const weekendAreas = p => campAreas({ neighborhoods: programHoods(p) });
const weekendByArea = () => [...CAMP_AREAS.map(a => a[0]), 'Elsewhere in the city'].map(a => [a, weekendPrograms.filter(p => weekendAreas(p)[0] === a)]).filter(([, l]) => l.length);
const weekendRow = (p, depth) => `<a class="prow" href="${link(weekendPath, depth)}#${esc(p.id)}">
  <h3>${esc(p.name)}</h3>
  <span class="what">${esc(p.weekend.summary)}</span>
  <span class="tally">${p.weekend.days.map(d => `<span class="pill nearby">${WEEKEND_DAY[d]}</span>`).join('')}${programHoods(p).map(n => `<span class="pill hood">${esc(n)}</span>`).join('')}<span class="hint">Grades ${esc(gradeText(p.weekend._grades !== undefined ? { ...p, _grades: p.weekend._grades } : p))}</span></span>
</a>`;
function weekendPage() {
  const D = 1;
  const shape = p => ({ ...shapeFor('weekend', p), neighborhoods: weekendAreas(p) });   // what the filter bar sees: parts of the city, not neighborhoods
  const wk = typeSections('weekend', weekendPrograms, D, shape);
  const hero = `    <h1>${T(`Saturday and Sunday classes`)}</h1>
    <p class="lede">${T(`Weekend classes for kids across the city: what runs, on which day, and where. Open one for its term, times and cost.`)}</p>`;
  const body = `${filterBar({ list: weekendPrograms.map(shape), depth: D, show: { grade: false, age: true, cost: false, day: false }, near: true, focus: 'near', focusNoun: 'classes', searchLabel: `Looking for a particular class?`, placeholder: 'A name or a neighborhood, or try piano, acting…' }).replace('data-filters', 'data-filters data-noschool')}
<p class="hint">${T(`A weekend class has no school pickup, so this list goes by where the class is. Any child can sign up, whichever school they go to.`)}</p>
${noMatch(D)}
${wk.sections}
${planLine(T(`A weekend class goes on the week too, next to the weekday afternoons.`), [[link('board/', D), T(`Build your week`)]])}
<section class="section">
  <p>${T(`This covers the programs already on this site, plus weekend-only places from a first sweep of the city. It isn’t every class in Philadelphia, and some listed programs run weekend classes that their sites don’t spell out by day, so ask.`)} ${T(`Know a weekend class that should be here?`)} <a href="${link('suggest/', D)}">${T(`Tell us.`)}</a></p>
  <p class="hint">${T(`Weekend terms start and fill on their own dates, so check with the provider before you count on a class.`)}</p>
</section>`;
  return layout({
    title: 'Weekend classes for kids in Philadelphia, by neighborhood',
    shareImage: { page: true, alt: `${cfg.siteName}: Saturday and Sunday classes for kids in Philadelphia` },
    description: `Saturday and Sunday classes for kids at ${weekendPrograms.length} places in Philadelphia: music, theater, art, dance, skating, soccer and science, with the day, the neighborhood, and each one’s term, times and cost.`,
    pathName: weekendPath, depth: D, current: null, hero, body, showStreet: 'weekend',
    jsonLd: { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: weekendPrograms.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: fullName(p), url: `${cfg.siteUrl}/${programPath(p)}` })) },
  });
}

// ---------- all programs: one page that sorts everything listed by the kind of program it is ----------
// A way in, not a ranking: four blocks in the order of a family's calendar (weekday afternoons, weekends, days off,
// summer), each with a count worked out at build time and a link to its own list. No listing is named or shown ahead
// of another here.
const allPath = 'all-programs/';
function allProgramsPage() {
  const D = 1;
  const ICON = {
    bell: 'M12 2a2 2 0 0 0-2 2v.4A6 6 0 0 0 6 10v5l-2 2v1h16v-1l-2-2v-5a6 6 0 0 0-4-5.6V4a2 2 0 0 0-2-2zm-2.2 18a2.300 2.300 0 0 0 4.400 0z',
    star: 'm12 2 3.100 6.300 6.900 1-5 4.900 1.200 6.800-6.200-3.200L5.800 21 7 14.200 2 9.300l6.900-1z',
    tent: 'M12 3 1.5 20h21zm0 7 2.6 8H9.4z',
    sun: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM11 1h2v4h-2zm0 18h2v4h-2zM1 11h4v2H1zm18 0h4v2h-4zM4.2 5.6l1.4-1.4 2.8 2.800L7 8.400zm11.400 11.400 1.400-1.400 2.800 2.800-1.400 1.400zM4.200 18.400 7 15.600l1.400 1.400-2.800 2.800zM15.600 7l2.800-2.800 1.400 1.400L17 8.400z',
  };
  const icon = k => `<span class="plan-ic" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="${ICON[k]}"/></svg></span>`;
  const card = ({ k, id, color, kicker, name, text, go }) => `<article class="plan-card kind-card" id="${id}" data-kind="${id}" style="--tc:${color}">
      <div class="plan-head">${icon(k)}<div><p class="kicker">${kicker}</p><h2>${name}</h2></div></div>
      <p>${text}</p>
      <p class="plan-go kind-go">${go.filter(Boolean).map(([href, label], i) => `<a class="btn${i ? '' : ' primary'}" href="${href}">${label}</a>`).join('')}</p>
    </article>`;
  const daysLeft = offDays.reduce((n, d) => n + d.dates.filter(x => x >= TODAY).length, 0);
  const nextDay = offDays.flatMap(d => d.dates.filter(x => x >= TODAY).map(x => ({ x, name: d.name }))).sort((a, b) => a.x.localeCompare(b.x))[0];
  const weeks = summerCamps.length ? summerPlan.weeks.length : 0;
  const kinds = [
    { k: 'bell', id: 'after-school', color: '#1763B8', kicker: T(`Monday to Friday`), name: T(`After-school programs`), ld: 'programs/',
      text: T(`Weekday afternoons once the bell rings: aftercare, music, art, sports, chess and more.`),
      go: [[link('programs/', D), T(`See all {n}, A to Z`, { n: citywide.length })]] },
    weekendPrograms.length ? { k: 'star', id: 'weekends', color: '#6B3FA0', kicker: T(`Saturdays and Sundays`), name: T(`Weekend classes`), ld: weekendPath,
      text: T(`Saturday and Sunday classes: music, dance, art, skating, science. There’s no school pickup, so any child can sign up.`),
      go: [[link(weekendPath, D), T(`See weekend classes`)]] } : null,
    daysOff ? { k: 'tent', id: 'day-camps', color: '#B88A00', kicker: daysLeft ? T(`{n} days off still to come`, { n: daysLeft }) : T(`Days school is closed`), name: T(`Day-camp programs`), ld: dayCampsPath,
      text: `${T(`Camps on the days district schools are closed: holidays, staff days, winter and spring break.`)}${nextDay ? ' ' + T(`Next one: {name}, {date}.`, { name: esc(nextDay.name), date: longDate(nextDay.x) }) : ''}`,
      go: [[link(dayCampsPath, D), T(`See day-camp programs`)]] } : null,
    summerCamps.length ? { k: 'sun', id: 'summer-camps', color: '#2C8444', kicker: T(`{n} weeks of summer`, { n: weeks }), name: T(`Summer camps`), ld: campsPath,
      text: T(`Day camps inside the city for the {n} weeks between the last day of school and Labor Day.`, { n: weeks }),
      go: [[link(campsPath, D), T(`See summer camps`)]] } : null,
  ].filter(Boolean);
  const hero = `    <h1>${T(`All programs`)}</h1>
    <p class="lede">${T(`Everything listed on this site, sorted by the kind of program it is. Pick the part of the year you’re filling, then narrow it down from there.`)}</p>`;
  const body = `<section class="section" id="kinds">
  <div class="plans">
    ${kinds.map(card).join('\n    ')}
  </div>
</section>
<section class="section" id="types">
  <h2>${T(`After-school programs, by what they do`)}</h2>
  <div class="chips-row big">${typeChips(D)}</div>
</section>
<section class="section" id="ways">
  <h2>${T(`Or narrow it another way`)}</h2>
  <div class="ways">
    <div class="way">
      <h3>${T(`By school`)}</h3>
      <p>${T(`What’s at your child’s school, what picks up from it and what’s nearby. Clubs a school runs for its own students are on that school’s page.`)}</p>
      <div class="chips-row">${schools.slice(0, 6).map(s => `<a class="btn" href="${link(s.id + '/', D)}">${esc(s.shortName)}</a>`).join('')}<a class="btn quiet" href="${link('schools/', D)}">${T(`Find your school`)}</a></div>
    </div>
    <div class="way">
      <h3>${T(`By neighborhood`)}</h3>
      <p>${T(`What’s based near home, and who comes to pick up.`)}</p>
      <div class="chips-row">${hoods.slice(0, 6).map(h => `<a class="btn" href="${link(hoodPath(h), D)}">${esc(h.name)}</a>`).join('')}<a class="btn quiet" href="${link('neighborhoods/', D)}">${T(`All neighborhoods`)}</a></div>
    </div>
    <div class="way">
      <h3>${T(`By grade`)}</h3>
      <p>${T(`Everything that takes your child’s grade.`)}</p>
      <div class="grade-links">${GRADES.map(g => `<a class="gbtn" href="${link('programs/', D)}?grade=${g}" aria-label="${g === 'PK' ? 'Pre-K' : g === 'K' ? 'Kindergarten' : 'Grade ' + g}"><span class="g">${g}</span></a>`).join('')}</div>
    </div>
  </div>
</section>
<section class="notes">
  <h2>${T(`About these lists`)}</h2>
  <ul>
    <li>${T(`Every list is free to look through, and none of them needs an account.`)}</li>
    <li>${T(`Days, hours and prices come from each program’s own website. Check with the program before you count on a spot.`)}</li>
    <li>${T(`Know one that’s missing?`)} <a href="${link('suggest/', D)}">${T(`Suggest a program`)}</a> ${T(`or`)} <a href="${link('suggest/', D)}?kind=camp">${T(`suggest a camp`)}</a>.</li>
  </ul>
</section>`;
  return layout({
    title: 'All programs: after school, weekends, day camps, summer',
    description: `Every kind of kids’ program on ${cfg.siteName}: ${citywide.length} after-school programs${weekendPrograms.length ? `, weekend classes at ${weekendPrograms.length} places` : ''}${daysOff ? `, ${campPrograms.length} with day camps` : ''}${summerCamps.length ? ` and ${summerCamps.length} summer camps` : ''}.`,
    pathName: allPath, depth: D, current: null, hero, body, showStreet: 'parked',
    jsonLd: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'All programs', url: `${cfg.siteUrl}/${allPath}`, mainEntity: { '@type': 'ItemList', itemListElement: kinds.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.name, url: `${cfg.siteUrl}/${x.ld}` })) } },
  });
}

function notFoundPage() {
  const hero = `    ${bulb(-1, 'hero-bulb')}
    <h1>${T(`This jawn isn’t here`)}</h1>
    <p class="lede">${T(`The link may be old, or the page moved.`)} <a href="/">${T(`Start from the list of schools.`)}</a></p>`;
  return layout({ title: 'Page not found', description: 'Page not found.', pathName: '404.html', depth: -1, current: null, hero, body: '', showStreet: 'parked', noindex: true });
}

// the home page's Days Off, Summer Camps and Weekends tabs find names too (heroNames, beside heroSearch)
finderData.kinds = heroNames();

// ---------- write ----------
fs.rmSync(OUT, { recursive: true, force: true });
const write = (rel, content) => { const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); if (STAGING && /\.(html|php)$/.test(rel) && typeof content === 'string') content = stagingFile(rel, content); fs.writeFileSync(f, /\.(html|php)$/.test(rel) && typeof content === 'string' ? dropEmpty(content) : content); };
write('index.html', homePage());
for (const s of schools) write(`${s.id}/index.html`, schoolPage(s));
write('schools/index.html', schoolsPage());
write('schools/request/index.html', schoolRequestPage());
if (SCHOOL_PAGES) for (const x of uncovered) write(uncoveredPath(x) + 'index.html', uncoveredSchoolPage(x));
write('types/index.html', typesPage());
write(byDayPath + 'index.html', byDayPage());
for (const t of liveTypes()) write(`types/${t.id}/index.html`, typePage(t));
write('programs/index.html', programsPage());
for (const p of programs) write(`${programPath(p)}index.html`, programPage(p));
for (const p of testListings) write(`${programPath(p)}index.html`, programPage(p));   // hidden: its own page and nothing else
write('neighborhoods/index.html', neighborhoodsPage());
for (const h of hoods) write(`${hoodPath(h)}index.html`, neighborhoodPage(h));
write('support/index.html', supportPage());
write('privacy/index.html', privacyPage());
if (TERMS) write('terms/index.html', termsPage());
write('about/index.html', aboutPage());
write('suggest/index.html', suggestPage());
write('suggest/thanks/index.html', thanksPage());
write('ideas/index.html', ideasPage());
write('ideas/thanks/index.html', ideasThanksPage());
write('contact/index.html', contactPage());
write('contact/thanks/index.html', contactThanksPage());
write('board/index.html', boardPage());
write(schedulesPath + 'index.html', schedulesPage());
write(allPath + 'index.html', allProgramsPage());
if (daysOff) { write(offPath + 'index.html', daysOffPage()); write(dayCampsPath + 'index.html', dayCampsPage()); }
if (daysOff) for (const d of offDays) write(dayPath(d) + 'index.html', dayOffPage(d));
if (summerCamps.length) write(campsPath + 'index.html', summerCampsPage());
if (summerCamps.length) write(freeCampsPath + 'index.html', freeCampsPage());
if (SIGNUP_DATES) write(datesPath + 'index.html', datesPage());
if (EVENTS_FOLLOW && !PREVIEW) write(bulletinPath + 'feed.php', eventsFeedPhp());
if (EVENTS) { write(bulletinPath + 'index.html', bulletinPage()); for (const e of shownEvents) write(eventPath(e) + 'index.html', eventPage(e)); }
if (CLOSURES.families && !PREVIEW) { write(closuresPath + 'index.html', closuresPage()); write(closuresPath + 'answer/index.html', closuresAnswerPage()); }
for (const c of summerCamps) write(campPath(c) + 'index.html', c.program ? campMovedPage(c) : campPage(c));
if (summerCamps.length) { write(summerPath + 'index.html', summerSchedulePage()); write(weeksPath + 'index.html', summerWeeksPage()); }
if (YEAR_PAGE) write(yearPath + 'index.html', calendarPage());
if (YEAR_PAGE) write('to-do/index.html', todoPage());
if (KIDS) { write(kidsPath + 'index.html', kidsPage()); write('assets/kids-corner.js', fs.readFileSync(path.join(ROOT, 'src/kids-corner.js'))); write('assets/kids-corner.json', JSON.stringify(kidsData())); if (PHILLY) write('assets/philly-map.json', JSON.stringify(PHILLY)); }
if (weekendPrograms.length) write(weekendPath + 'index.html', weekendPage());
if (ALERTS) write(alertsPath + 'index.html', alertsPage());
if (ALERTS && GROUPS) write(alertsPath + 'stop/index.html', stopPage());
write('review/index.html', reviewPage());
write('review/thanks/index.html', reviewThanksPage());
write('review-policy/index.html', reviewPolicyPage());
if (GATED) write('edit/index.php', editIndexPhp()); else write('edit/index.html', editPage());
if (GATED && GROUPS) write('edit/stats/index.php', editStatsPhp());
if (GATED && GROUPS) write('edit/stats/schools/index.php', editSchoolsPhp());
if (GATED && GROUPS) write('edit/requests/index.php', editRequestsPhp());
if (GATED && GROUPS) { write('edit/claims/index.php', editClaimsPhp('claims')); write('edit/updates/index.php', editClaimsPhp('updates')); if (GROUPS.premium !== 'off') write('edit/premium/index.php', editClaimsPhp('premium')); }
if (GATED && GROUPS) write('edit/listings/index.php', editListingsPhp());
if (GATED) write('edit/queue/index.php', editQueuePhp());
if (GATED && GROUPS) write('edit/autopilot/index.php', editAutopilotPhp());
if (GATED && GROUPS) write('edit/closures/index.php', editClosuresPhp());
if (GATED && GROUPS) write('edit/switches/index.php', editSwitchesPhp());
if (GATED && GROUPS) write('edit/home/index.php', editHomePhp());
if (GATED && GROUPS) write('edit/people/index.php', editPeoplePhp());
const notFound = notFoundPage();   // always rendered, so its copy is known to the editor
write('assets/site.css', fs.readFileSync(path.join(ROOT, 'src/site.css')));
write('assets/frame.css', fs.readFileSync(path.join(ROOT, 'src/frame.css')));   // the frame: the admin pages (adminLayout()) and, with "listingFrame" on, the managers' page
write('assets/admin.css', fs.readFileSync(path.join(ROOT, 'src/admin.css')));   // the admin pages' own styles
// The typefaces, served from this site (the @font-face rules are at the top of site.css), with their licenses.
for (const f of fs.readdirSync(path.join(ROOT, 'src/fonts'))) write('assets/fonts/' + f, fs.readFileSync(path.join(ROOT, 'src/fonts', f)));
write('assets/site.js', fs.readFileSync(path.join(ROOT, 'src/site.js')));
write('assets/edit.js', fs.readFileSync(path.join(ROOT, 'src/edit.js')));
// Notifications without an app: a service worker at the top of the site (it shows a notification and opens a page,
// nothing else), and the short description a phone needs before the site can sit on its Home Screen, which is what
// an iPhone asks for before it will deliver them.
if (GROUPS && !PREVIEW) {
  write('sw.js', fs.readFileSync(path.join(ROOT, 'src/sw.js')));
  write('manifest.json', JSON.stringify({ name: cfg.siteName, short_name: cfg.siteName.length > 12 ? cfg.siteName.replace(/^Philly /, '') : cfg.siteName, description: 'After-school programs in Philadelphia, sorted by the school your child goes to.',
    id: '/?utm_source=homescreen&utm_medium=app', start_url: '/?utm_source=homescreen&utm_medium=app', scope: '/', display: 'standalone', background_color: '#96C9FF', theme_color: '#96C9FF',
    icons: [{ src: '/icon-192.png' + stamp('src/static/icon-192.png'), sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png' + stamp('src/static/icon-512.png'), sizes: '512x512', type: 'image/png' }] }, null, 2) + '\n');
}
if (GROUPS && GROUPS.premium !== 'off') write('assets/qr.js', fs.readFileSync(path.join(ROOT, 'src/qr.js')));   // draws the code on a premium listing's flyer; loaded only when one is asked for
if (GROUPS) {
  write('assets/groups.js', fs.readFileSync(path.join(ROOT, 'src/groups.js')));
  write('account/index.html', accountPage());
  write('register/index.html', accountPage(true));
  write('profile/index.html', profilePage());
  write(featPath + 'index.html', featPage(''));
  for (const [f] of FEATS()) write(featPath + f + '/index.html', featPage(f));
  write('groups/index.html', groupPage());
  write('join/index.html', joinPage());
  write('managers/index.html', directorsPage());
  if (PM_PRICE && !PREVIEW) write('premium/index.html', premiumPage());
  write('directors/index.html', movedPage('managers/', 1));   // the page's first address
  if (!PREVIEW) write('groups/api.php', groupsApiPhp());
  if (GATED) write('edit/needs/index.php', editNeedsPhp());   // after the API: it shows the words of one of its emails (step C10)
  // Stripe's webhook (step P7): it hands the event to the accounts service, which checks Stripe's signature itself.
  if (!PREVIEW) write('stripe/hook.php', `<?php
// Stripe calls this when a payment comes in, a subscription ends or a renewal fails (step P7; docs/program-managers.md,
// "Paying, and what Stripe tells the site"). Generated by build.mjs. It only marks the request as Stripe's webhook and
// hands it to the accounts service, which checks Stripe's signature with phillyafterschool-stripe.key before anything.
define('PAS_STRIPE_HOOK', 1);
$_GET = array('action' => 'stripe_hook');
require dirname(__DIR__) . '/groups/api.php';
`);
  if (STAGING) write('outbox/index.php', '<?php\n' + stagingPart('outbox'));   // every email, notification and commit, on a staging copy only
  // A staging copy asks for its password at every address but Stripe's webhook, which checks Stripe's signature itself
  // and can't give a password (docs/staging.md): the folder's own rule lets it through.
  if (STAGING) write('stripe/.htaccess', `# Stripe's webhook, on a staging copy: Stripe can't give the staging password, and the webhook checks Stripe's\n# signature itself. Written by build.mjs (STAGING=1); docs/staging.md.\nRequire all granted\n`);
  if (SPONSORED) write(sponsoredPath + 'index.html', sponsoredPage());
  else phpCopy(fs.readFileSync(path.join(ROOT, 'src/server/groups-api.php'), 'utf8'));   // the preview still lists the emails
  if (GATED) write('edit/emails/index.php', editEmailsPhp()); else write('edit/emails/index.html', editEmailsPage());
  if (GATED && !PREVIEW) write('edit/sent/index.php', editSentPhp());   // step A2: after every email is known
}
for (const f of fs.readdirSync(path.join(ROOT, 'src/static'))) write(f, fs.readFileSync(path.join(ROOT, 'src/static', f)));
// pictures the welcome emails (email/welcome/, sent from the email list) load from the site
if (fs.existsSync(path.join(ROOT, 'email/img'))) for (const f of fs.readdirSync(path.join(ROOT, 'email/img'))) if (/\.(png|jpg)$/.test(f)) write('email/img/' + f, fs.readFileSync(path.join(ROOT, 'email/img', f)));
if (!PREVIEW) for (const f of fs.readdirSync(path.join(ROOT, 'src/vendor/leaflet'))) write('assets/leaflet/' + f, fs.readFileSync(path.join(ROOT, 'src/vendor/leaflet', f)));   // the map library, served from this site so no other one is asked for it   // icons and the share image, served from the top level
if (!PREVIEW) {
  write('404.html', notFound);
  if (cfg.contactEmail) write('suggest/send.php', sendPhp());
  if (cfg.contactEmail) write('contact/send.php', contactPhp());
  if (cfg.contactEmail) write('review/send.php', reviewPhp());
  if (cfg.contactEmail) write('schools/request/send.php', schoolRequestPhp());
  write('data/school-finder.json', JSON.stringify(finderData));
  if (cfg.contactEmail) write('edit/send.php', editPhp());   // after every page, so it knows every sentence
  for (const p of programs) for (const d of upcomingDates(p)) write(`cal/${p.id}-${d.date}.ics`, icsFile(p, d));
  for (const c of summerCamps) for (const d of (c.dates || []).filter(x => x.date >= TODAY)) write(`cal/camp-${c.id}-${d.date}.ics`, icsFile(campAsListing(c), d));
  if (EVENTS) { for (const e of shownEvents) write(eventIcsPath(e), eventIcs(e)); write('data/events.json', JSON.stringify({ events: shownEvents }, null, 2)); }
  write('data/reviews.json', JSON.stringify(reviews, null, 2));
  // Public copy of the data, so the monthly check (or anyone) can read exactly what the site shows.
  write('data/programs.json', JSON.stringify(programs.map(({ _grades, _cls, ...p }) => { if (p.weekend) { const { _grades: wg, ...w } = p.weekend; p = { ...p, weekend: w }; } return p.clubs ? { ...p, clubs: p.clubs.map(({ _grades: g, ...c }) => c) } : p; }), null, 2));
  write('data/schools.json', JSON.stringify(schools, null, 2));
  if (campsFile) write('data/camps.json', JSON.stringify({ ...campsFile, camps: summerCamps.map(({ _grades, schools: _s, ...c }) => c) }, null, 2));
  const check = checkList();
  write('data/check.json', JSON.stringify(check, null, 2));   // the monthly check's worklist
  const loose = check.links.filter(r => r.basis === 'none'), off = check.links.filter(r => r.notOnProviderList && r.basis !== 'none');
  if (loose.length) console.log(`Note: ${loose.length} pickup link(s) rest on no stored list and no source of their own: ${loose.map(r => `${r.program} → ${r.school}`).join(', ')}.`);
  if (off.length) console.log(`Note: ${off.length} pickup link(s) are not on the provider's own list as last read: ${off.map(r => `${r.program} → ${r.school}`).join(', ')}.`);
  const stale = check.told.filter(t => t.stale);
  if (stale.length) console.log(`Note: ${stale.length} thing(s) a program told us are more than ${TOLD_DAYS} days old: ${stale.map(t => `${t.program || 'camp ' + t.camp} (${t.fields.join(', ')}, ${t.on})`).join('; ')}. The morning job asks the listing's managers to confirm; a listing nobody has claimed needs the owner to ask.`);
  write('data/alerts.json', JSON.stringify(alertsFeed(), null, 2));   // read by scripts/send-alerts.mjs once a day
  // The sitemap. Each page's date is the newest date in the data it is built from (a listing's last check, a school's
  // review, the calendar's check), not the day of the build: a date that moves every night teaches a search engine
  // to ignore it. Pages whose words live in this file, with no date of their own, carry none.
  const newest = (...xs) => xs.flat(Infinity).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x || '')).sort().pop() || '';
  const progDate = p => newest(p.lastVerified, p.looked, Object.values(p.schools).map(l => l.checked), p.weekend?.checked, reviewsFor(p.id).map(r => r.date));
  const listDate = list => newest(list.map(progDate));
  const schoolDate = s => newest(s.lastReviewed, s.added, listDate(forSchool(s)));
  const campsDate = newest(summerCamps.map(c => c.checked));
  const offDate = d => newest(daysOff?.checked, listDate(d ? campsOn(d) : campPrograms));
  const everything = newest(listDate(programs), schools.map(schoolDate), campsDate, daysOff?.checked, NEWS.map(n => n.date));
  const nearDate = x => { const n = nearbyFor(x); return newest(listDate([...n.after, ...n.weekend].map(y => y[0])), n.camps.map(y => y[0].checked)); };
  const urls = [['', everything], ['schools/', newest(schools.map(schoolDate))], ...schools.map(s => [s.id + '/', schoolDate(s)]),
    ['types/', listDate(programs)], ...liveTypes().map(t => [`types/${t.id}/`, listDate(programs.filter(p => p.types.includes(t.id)))]), [byDayPath, listDate(programs)],
    ['all-programs/', everything], ['programs/', listDate(citywide)], ...programs.map(p => [programPath(p), progDate(p)]),
    ['neighborhoods/', listDate(programs)], ...hoods.map(h => [hoodPath(h), newest(listDate(h.programs), h.schools.map(schoolDate))]),
    ...(daysOff ? [[dayCampsPath, offDate()], [offPath, offDate()], ...offDays.filter(d => campsOn(d).length).map(d => [dayPath(d), offDate(d)])] : []),
    ...(SIGNUP_DATES && signupDateRows().length ? [[datesPath, newest(signupDateRows().map(r => r.kind === 'summer' ? (summerCamps.find(c => 'c:' + c.id === r.key) || {}).checked : progDate(programs.find(p => 'p:' + p.id === r.key))))]] : []),
    ...(BULLETIN_LISTED ? [[bulletinPath, newest(shownEvents.map(e => e.posted))]] : []), ...shownEvents.map(e => [eventPath(e), e.rev === 1 ? e.posted : '']),   // an event that changed since has no day of its own to give
    ...(summerCamps.length && lowCost().count >= 3 ? [[freeCampsPath, (lc => newest([...lc.free, ...lc.cheap, ...lc.helped].map(c => c.checked), lc.offFree.map(progDate)))(lowCost())]] : []),
    ...(summerCamps.length ? [[campsPath, campsDate], [weeksPath, campsDate], [summerPath, campsDate], ...summerCamps.filter(c => !c.program).map(c => [campPath(c), c.checked])] : []),
    ...(SCHOOL_PAGES ? uncoveredIndexed().map(x => [uncoveredPath(x), nearDate(x)]) : []),
    ...(weekendPrograms.length ? [[weekendPath, listDate(weekendPrograms)]] : []),
    ['privacy/', newest(cfg.privacyUpdated)],
    ...(CLOSURES.families ? [[closuresPath, newest(programs.map(p => p.lastVerified))]] : []),
    ...[...(ALERTS ? [alertsPath] : []), schedulesPath, 'board/', 'suggest/', ...(GROUPS ? ['managers/'] : []), ...(PM_LISTED ? ['premium/'] : []), 'ideas/', 'review/', ...(REVIEW_POLICY_LIVE ? ['review-policy/'] : []), 'about/', ...(GROUPS ? [featPath, ...FEATS().map(([f]) => featPath + f + '/')] : []), 'contact/', ...(cfg.termsLive === true ? ['terms/'] : []), 'support/'].map(u => [u, ''])];
  if (!STAGING) write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, d]) => `  <url><loc>${cfg.siteUrl}/${u}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`);
  // IndexNow: the key file a search engine reads to check that a "these pages changed" note really came from this site.
  if (!STAGING && /^[a-f0-9]{32}$/.test(cfg.indexNowKey || '')) write(`${cfg.indexNowKey}.txt`, cfg.indexNowKey);
  if (!STAGING) write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${cfg.siteUrl}/sitemap.xml\n`);
  else write('robots.txt', 'User-agent: *\nDisallow: /\n');   // a staging copy: no search engine, and no sitemap
  const bare = cfg.siteUrl.replace(/^https?:\/\//, '');
  // Other addresses that should land on this one (see "Changing the site's address" in docs/setup.md).
  const formerHosts = (cfg.formerHosts || []).filter(h => /^[a-z0-9.-]+\.[a-z]{2,}$/.test(h) && h !== bare && h !== 'www.' + bare);
  const goneDays = (daysOff?.days || []).filter(d => (d.end || d.date) < TODAY).map(daySlug);
  // An event whose day has passed leads to its listing for good; a paused one, for now (step B1).
  const goneEvents = !EVENTS ? [] : allEvents.filter(e => !shownEvents.includes(e) && eventHost(e.host)).map(e => [e.slug, eventHost(e.host).path, e.date < TODAY ? 301 : 302]);
  // Security headers for every response (pages, files and the PHP endpoints): HTTPS only from now on (a year, this
  // host alone: the email service's link domain is a subdomain, so no includeSubDomains, and no preload list), no
  // framing by another site, no guessing at file types, the address of the page sent to other sites as the bare domain
  // only, and the browser features the site never uses switched off (location stays on: "Nearest" asks for it).
  // The fonts never change once named, so they are kept a year. Pages are always checked with the server before a
  // saved copy is used (no-cache, answered with a quick "not modified" when nothing changed): without it a browser
  // may show a page it saved before the last publish, with that day's menu and scripts, for an hour or more.
  const headers = `<IfModule mod_headers.c>
Header always set Strict-Transport-Security "max-age=31536000"
Header always set X-Frame-Options "SAMEORIGIN"
Header always set X-Content-Type-Options "nosniff"
Header always set Referrer-Policy "strict-origin-when-cross-origin"
Header always set Permissions-Policy "camera=(), microphone=(), payment=(), usb=(), serial=(), bluetooth=(), geolocation=(self)"
${STAGING ? `Header always set X-Robots-Tag "noindex, nofollow"\nHeader always set Content-Security-Policy "${STAGING_CSP}"\n` : ''}<FilesMatch "\\.woff2$">
Header set Cache-Control "public, max-age=31536000, immutable"
</FilesMatch>
<FilesMatch "\\.(html|ics)$">
Header set Cache-Control "no-cache"
</FilesMatch>
</IfModule>
AddType font/woff2 .woff2
`;
  // A staging copy (docs/staging.md): a name and password at every address but Stripe's webhook (stripe/.htaccess), and
  // a request for any other host name turned away, so it never answers in the live site's place.
  const stagingAuth = !STAGING ? '' : STAGING_PASSWORD_FILE
    ? `# A staging copy: a name and password at every address but Stripe's webhook (its folder's own .htaccess).\nAuthType Basic\nAuthName "Philly After School staging"\nAuthUserFile "${STAGING_PASSWORD_FILE}"\nRequire valid-user\n\n`
    : `# A staging copy built without STAGING_PASSWORD_FILE: nobody gets in (docs/staging.md).\nRequire all denied\n\n`;
  const hostRule = STAGING
    ? `# A staging copy answers only at its own address.\n<IfModule mod_rewrite.c>\nRewriteEngine On\nRewriteCond %{HTTP_HOST} !^${bare.replace(/\./g, '\\.')}$ [NC]\nRewriteRule ^ - [F,L]\n`
    : `# One address for the site: www goes to the bare domain.\n<IfModule mod_rewrite.c>\nRewriteEngine On\nRewriteCond %{HTTP_HOST} ^www\\.${bare.replace(/\./g, '\\.')}$ [NC]\nRewriteRule ^ https://${bare}%{REQUEST_URI} [R=301,L]\n`;
  write('.htaccess', `${stagingAuth}ErrorDocument 404 /404.html\nAddType text/calendar .ics\nDirectoryIndex index.html index.php\n\n${headers}\n${hostRule}${KIDS ? `# Kids' Playground was called the Passport at first.\nRewriteRule ^passport/?$ /${kidsPath} [R=301,L]\nRewriteRule ^kids-corner/?$ /${kidsPath} [R=301,L]\nRewriteRule ^features/kids-corner/?$ /features/kids-playground/ [R=301,L]\n` : ''}${formerHosts.length ? `# The site's other addresses all lead here, page for page (the certificate check on each is left alone).\nRewriteCond %{HTTP_HOST} ^(www\\.)?(${formerHosts.map(h => h.replace(/\./g, '\\.')).join('|')})$ [NC]\nRewriteCond %{REQUEST_URI} !^/\\.well-known/\nRewriteRule ^ https://${bare}%{REQUEST_URI} [R=301,L]\n` : ''}${cardQr ? `# The short addresses in the QR codes on the week card and the day-camp card.\nRewriteRule ^w/?$ ${cardQr.goesTo} [NC,R=302,L]\n${cardQr.dayoff ? `RewriteRule ^d/?$ ${cardQr.dayoff.goesTo} [NC,R=302,L]\n` : ''}` : ''}${movedSchools.length ? `# A school that has been added: its old "not covered yet" address goes to its page.\n${movedSchools.map(([from, to]) => `RewriteRule ^schools/${from}/?$ /${to}/ [R=301,L]\n`).join('')}` : ''}${goneDays.length ? `# A day off that has passed: its own page leads to the list of days still to come.\n${goneDays.map(x => `RewriteRule ^${offPath}${x}/?$ /${offPath} [R=301,L]\n`).join('')}` : ''}${goneEvents.length ? `# An event that is over, or paused: its page leads to its program's listing.\n${goneEvents.map(([x, to, code]) => `RewriteRule ^${bulletinPath}${x}/?$ /${to} [R=${code},L]\n`).join('')}` : ''}${summerCamps.some(c => c.program) ? `# A summer camp tied to a program is on the program's page, under Summer (a query string, such as an email's tags, stays ahead of the #).\n${summerCamps.filter(c => c.program).map(c => { const to = '/' + programPath(programs.find(p => p.id === c.program)); return `RewriteCond %{QUERY_STRING} ^(.+)$\nRewriteRule ^${campsPath}${c.id}/?$ ${to}?%1#summer [NE,QSD,R=301,L]\nRewriteRule ^${campsPath}${c.id}/?$ ${to}#summer [NE,R=301,L]\n`; }).join('')}` : ''}</IfModule>\n`);
}
// Edits in data/copy.json are matched to sentences by a fingerprint of the original wording.
// If the original was reworded or removed in this file, the edit no longer applies: say so, but still build.
const stale = Object.entries(copyEdits).filter(([id]) => !copyRegistry.has(id));
if (stale.length) console.warn(`\nNote: ${stale.length} edit(s) in data/copy.json no longer match any sentence on the site, so they were skipped:\n` + stale.map(([id, e]) => `- ${id}: was "${e.was || '?'}" / now "${e.now}"`).join('\n') + '\n');
const noHood = programs.filter(p => !programHoods(p).length);
if (noHood.length) console.warn(`\nNote: no neighborhood for ${noHood.map(p => p.id).join(', ')}. Add "neighborhoods" in data/programs.json so they show on a neighborhood page.\n`);
console.log(`Built ${schools.length} school page(s), ${hoods.length} neighborhood page(s), ${programs.length} program page(s) and ${copyRegistry.size} editable sentences into ${path.relative(ROOT, OUT)}/`);
