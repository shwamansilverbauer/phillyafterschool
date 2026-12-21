# Events from listings, and the bulletin

A program or a camp that has claimed its listing can post an event: an open house, a trial class, a show, a parents'
night out (step B1 of the master plan). One event at a time is free for every claimed listing; a listing that pays for
premium can have up to 10. The whole feature is behind the `events` switch (`/edit/switches/`). While it is off, none of
it exists: no page, no tab, no route, no menu link and no word, whatever `data/events.json` holds.

Bringing events in from a web page or a sheet is step B2, following them is B3, and what premium's pages say about them is
B4. None of that is built.

## What counts as an event

A one-off or occasional thing with a date and a start time, open to families who aren't enrolled, for kids or for
families. Its **kind** is one of seven: open house, free trial class, show or performance, workshop or one-day class,
parents' night out, family event, info session.

Not an event: a term of classes, a weekly class, a camp week, a day-off camp, a sign-up date or a deadline. Those belong
in the listing's own fields, which are free with no limit, and the form says so with a link to them. Something for
adults only isn't one either.

Nothing paid changes an order: the bulletin is by date, and only distance moves an event within its day.

## How one reaches the site

1. **The form,** on the Events tab of a listing's tools on `/managers/` (`eventTools()` in `src/groups.js`; with
   `listingPage` on, step M3, the part called "Your events", and "Post your first event" under "What now?" while nothing
   is coming up). "At our
   place" offers the listing's own street addresses.
2. **The site checks it at once** (`event_save`, `event_from_form()` in `src/server/groups-api.php`) and says which field
   is wrong and why. The limits: a name of 70 characters, a note of 280, a price line of 60; a day from a day to 120 days
   ahead; one or two topics. A link has to open for anyone, on the listing's own website or a sign-up service in
   `signupHosts` (`scripts/gate.config.json`). A street address is looked up with the U.S. Census Bureau's free lookup,
   the one `scripts/geocode.mjs` uses; one it can't place goes up with no map. A link, an email address, a phone number,
   strong language or words to an AI are refused on the spot, anywhere, and anything the text rules catch is refused in
   the price and the place. What else the rules catch in its words (a "best" claim, a license, a name, another program)
   waits for a person, and so does the first event from a claim by code under a day old.
3. **A run reads it.** It goes into the private queue as `b…-<version>` with the exact entry the data would carry and
   nothing about who sent it. The queue run answers `ok` or `hold` in its decisions file (see "The private queue" in
   `docs/listings.md`).
4. **It publishes.** With the autopilot `on`, a run's `ok` puts the event in a pull request the site opens itself,
   `manager-event-<listing>-<batch>`, and the hourly merge takes it once the gate has checked it (`event_check`). In
   `shadow` or `off`, or held, it waits on Needs you and on Updates to approve: Publish (needs `publish`) is one commit to
   `data/events.json` on `main`, and Decline (needs `decide`) picks the reason its manager is emailed.
5. **After.** Its manager gets "Your event is live" once, when it is on the site, or "We couldn't post this one yet"
   with the reason when the owner declined it. Both are on `/edit/emails/`, and both send the manager "under Events in
   your listing's tools", which is right on the tabs and on the listing's page (step M3 reworded the sentence that said
   "the Events tab"). A run's hold sends nothing: the tab says it is held, and the owner decides.

**A change to only the date, time, place or price has no new words,** and neither has a cancel. Both show on the event's
page, its listing and the bulletin at once (the public `claimed` request's `events`) and go to the data in a pull request
with no reading, whatever the autopilot's mode; in `shadow`, Josh merges that one by hand like any other. New words are read again, and the earlier ones stay up meanwhile. An event that was
never published is simply taken back when it's cancelled, and one whose words change before it went up is withdrawn until
they are read.

**Counting toward the limit** (`events_limit()`, `events_used()`): events still to come that are live or on their way.
Ten needs `premium.events = 1` on the listing's premium row. A payment through Stripe sets it; "Events: up to 10" beside a
premium listing on `/edit/claims/` sets it by hand (needs `decide`); a free program's no-charge premium never has it. When
premium ends, what is up stays up and no more can be posted (what B4 changes). A listing at its one free event sees "When it passes,
or you cancel it, you can post the next one." With `listingPage` off that line goes on to say what premium adds, with a
link to the premium page; on, step M4's spot under Your events says it instead ("Post up to 10 at once. Your next free
one opens up …", the day after the event's own date), so it isn't said twice.

## The data

`data/events.json` is one list, in id order:

    { "id": "b3f09a61c2d", "slug": "holiday-singalong-mister-johns-music-1c2d",
      "host": "p:mister-johns-music", "title": "Holiday Singalong", "kind": "family", "topics": ["music"],
      "date": "2026-12-12", "start": "16:00", "end": "",
      "place": { "name": "DiBruno Bros. Piazza" },
      "ages": "All ages", "cost": "free", "price": "", "signup": "none",
      "link": "https://misterjohnsmusic.com/events-phl/", "note": "…",
      "from": "form", "status": "live", "posted": "2026-12-01", "rev": 1 }

- `id` is the site's own (`b` and ten letters and numbers). `id`, `slug`, `host`, `from` and `posted` never change.
- `place` has a `name`, a street `address`, or both, with `ll` when the address was placed; or `{ "online": true }`; or
  `{ "onSignup": true }` when the address is sent to families who sign up.
- `end` may be empty. The calendar entry then runs an hour and says no end was given.
- `status` is `live`, `cancelled` or `paused`. `rev` goes up by one with each change, for calendar apps. `posted` is the
  day it first went into the file.

**Nobody edits this file by hand, and no run touches it.** Only the site's own `manager-event-` pull requests and the
owner's Publish do. No entry is ever taken out: past and cancelled ones stay. The build checks every entry and stops
with a plain-English list when one isn't right.

On the host, the accounts database has `events` (each event as its manager last set it, the words that last passed, what
its open pull request carries, and what is on `main`), `event_hits` (a number per event, kind and day), and the `events`
column on `premium`. The shared code is `src/server/events.php`, pasted into the API, Updates to approve, Needs you and
the queue page. An account that is deleted takes its unpublished events with it; a published one stays, tied to nobody.

The kinds, the fields, the longest lengths and the topics are written in three places (`build.mjs`,
`src/server/events.php`, `scripts/gate.config.json`); `tests/cases/70-build-events.mjs` checks they agree.

## The pages

- **An event's page,** `/bulletin/<slug>/` (`eventPage()` in `build.mjs`): when, where (a map that loads only when it's
  tapped), who it's for, the cost, the sign-up, the note, "Posted by the program" with the day, "Add to my calendar" and
  Google Calendar, the program's listing, and the program's own page. It carries structured data for an event and a
  link-preview picture of its own. The morning after, its address goes to the listing for good (a 301 in `.htaccess`); a
  `paused` one goes there for now (a 302).
- **The bulletin,** `/bulletin/` (`bulletinPage()`): a line saying who can post, a month at a time, and a list by day
  with filters (kind, this weekend, topic, age, cost) and how far each event is from a ZIP code, a neighborhood or the
  saved school. `?near=<neighborhood>` opens it measured from one, without changing what the device has saved. It is
  `noindex` and linked from no menu or sitemap until `bulletinMin` events are coming up; then "Events" is under Programs in
  the menu and in the footer.
- **On the listing:** an "Events" section on the program's or camp's page, and the next event as one line on the
  program's card. A neighborhood's page has the next three within a mile of its middle.
- **Calendar files:** `cal/event-<id>.ics`, with the event's id as the UID and `rev` as the sequence, so a newer copy
  updates the old one; a cancelled event's file is marked cancelled.

**Counted:** an event's page opened (once a tab), saved to a calendar, and its sign-up link followed (`event_hit`,
`event_hits`). Numbers only, with the same leave-outs as a listing's. Managers see them from step B4.

Nothing about events is on Kids' Playground.

## Settings

`"eventsRules"` under `"groups"` in `site.config.json`: `free` (1), `max` (10), `daysAhead` (120), `nearMiles` (1) and
`bulletinMin` (10). `graceDays` and `remindDays` are there for steps B4 and B3 and do nothing yet.

On a staging copy, three made-up events belong to the two hidden test listings, so the pages can be looked at there
(`stagingEvents()`). The hidden test listings' managers can use the form on the live site too: their events are checked,
kept, and never published.

## Turning it off

Turn `events` off at `/edit/switches/`. The pages, the tab and the routes go at the next publish; the data file and the
database keep what they have, so turning it on again brings it back.
