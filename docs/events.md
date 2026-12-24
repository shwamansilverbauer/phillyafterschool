# Events from listings, and the bulletin

A program or a camp that has claimed its listing can post an event: an open house, a trial class, a show, a parents'
night out (step B1 of the master plan). One event at a time is free for every claimed listing; a listing that pays for
premium can have up to 10. The whole feature is behind the `events` switch (`/edit/switches/`). While it is off, none of
it exists: no page, no tab, no route, no menu link and no word, whatever `data/events.json` holds.

Bringing events in from a web page or a sheet is step B2 ("Bringing events in", below, behind its own switch), and
following events and adding them to a calendar is step B3 ("Following events and adding them", behind its own too). What
premium's pages say about events is B4, which isn't built.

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
   `data/events.json` on `main`, and Decline (needs `decide`) picks the reason its manager is emailed. Without `decide`,
   Updates to approve shows one as its listing's page on Listings does (`ev_waiting_html()`): the listing, its kind, its
   day and why it waits, with the title the site has when it is on the site, and nothing else its manager wrote.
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

## Bringing events in

Step B2: a paid premium listing (one that can have the ten) can give the site its events page, a sheet, or both, and
what is found waits under Events for its manager's OK. Nothing found is ever posted by itself. It is behind the
`eventsImport` switch (`/edit/switches/`, off), which does nothing while `events` is off. Off, the part, the routes and
the queue's page items are gone, and what was found stays in the database.

**Where it is.** Under Events (the Events tab, or "Your events" with `listingPage` on), below the form: "Bring in your
events", with "From your events page" and, when a template sheet is set, "From a sheet" (`evSources()` in
`src/groups.js`). What was found is above the form, under "Waiting for your OK" (`evFound()`). A listing without paid
premium sees one sentence about it: in step M4's events spot ("Bring them in from your events page or a sheet."), or,
with `listingPage` off, after the line about premium under Events.

**An events page.**

1. The manager pastes its address (`event_source`). It has to open for anyone. On the listing's own website it is read at
   the next queue run. On another site (Eventbrite, say) it waits on Needs you, under "Events pages on another site",
   for a person's one-time Yes or No (needs `decide`); No tells the manager to type their events in.
2. **The queue run reads it,** never the site: the page is an item `w<source>-<n>` in `queue/open.json`, kind
   `events-page`, with the listing and the address and nothing about who asked (`queue_event_pages()` in
   `src/server/content.php`). Five a run at most. It comes up again a week after its last read, or the next run after
   "Check my page now" (once a day). The run's answer is a file in `events/` in the ops repository (see "The private
   queue" in `docs/listings.md` and the run's instructions, `docs/runs/queue-run.md`): each event as the page says it,
   with a quote from the page and its own `ok` or `hold`, and what it left out and why (for adults, over, no sure date,
   a class or a camp, the same as another).
3. **The site checks each one** (`ev_page_take()`, `ev_found_entry()`) with the same rules as the form: lengths, the 120
   days, the text rules. One that fails is left out with the reason, shown to the manager ("What we left out, and why").
   One with words to an AI is left out, whatever the run said. One missing who it's for, where it is or whether it's free
   is kept, but has to be filled in on the form first ("Add who it's for first: Edit it").
4. **The manager is emailed once a read** that finds something new or asks a question: "We found 3 events for …. Look
   them over." Counts only, never the events' words (`ev_found_mail()`, on `/edit/emails/`).

**A sheet.** A copy of the site's template (`"eventsSheet"` under `"groups"`, a sheet in the contact@ Google account),
shared "Anyone with the link: Viewer". The template has the header row and one example row. A manager writes over the
example, and one left in is never taken: its made-up link isn't on their site. The site reads it itself through the Google Sheets API, at once when it's pasted
in, again once a day by the hourly job, and when its manager asks ("Check my sheet now", up to ten a day)
(`ev_sheet_read()`). The first row names the columns, as the template does: Event name, Date, Start time, End time, Kind,
Place, Street address (or "Online"), Ages, Cost, Sign-up needed, Link, About. Up to 30 rows are read. A row is taken
only when every cell is filled in, the date, times and kind make sense, and the link is on the listing's own website or
a sign-up service in `signupHosts`, opens, and shows the event's date. Each row not taken says which cell and why ("Row
4 (Spring Recital), Link: that page didn't open."). A sheet that isn't shared says so, and so does a missing column.
Rows taken still wait for the manager's OK, and are read by a run like a typed event once approved.

**Waiting for your OK.** Each found event has a box, Edit and Skip. "Approve all" (or "Approve 2" when some are
unticked) sends the ticked ones down the same path as one typed on the form (`event_approve`), up to the listing's
limit; the rest wait. A page's event approved as found keeps the run's reading and goes straight on to publishing (or
waits for a person, when the run held it); one changed on the form first, and every sheet's row, is read by the next run.
A skipped one stays skipped on later reads, until "Bring it back".

**Later reads.** A page or a sheet read again matches its events to the ones already approved (by day and name).
- One that says something else now (a time, a place, the price) doesn't change the event. It asks its manager: "Your page
  says 5 to 6:30 pm now. Update the event?" with Update it (shown at once, as a change of only those things is) or Keep
  it as it is (not asked again unless it changes once more).
- One that is no longer there asks "Your page doesn't have this event any more. Is it still on?" with Yes or No, cancel
  it.
- A question nobody answers for three days puts "Its details may have changed. Check with the program before you go." on
  the event's page (the public `claimed` request's `m`).
- Found events not approved are refreshed or, gone from the source, dropped.

**Counted** (numbers only): `events_found_mail`, `event_answer_<answer>`, and the `pas_claim` steps `import_<kind>_set`,
`import_check_<kind>`, `import_stop_<kind>`, `import_edit`, `import_approve`, `import_approve_all`, `import_skip`,
`import_unskip` and `import_answer_<answer>` (see `docs/search-and-analytics.md`).

**On the host:** `event_sources` (one page and one sheet a listing: its address, whether a person said yes, when it was
last read and asked for, and what that read said) and three columns on `events` (`src`, `found`, `ask`): a found event is
a row in `events` in state `found`, never public. A source goes with its claim.

**The Sheets API key** is `phillyafterschool-sheets.key` next to the public folder: an API key from a Google Cloud
project, limited to the Sheets API. It reads only sheets shared by link, and costs nothing at this size. Without it, or
without `eventsSheet`, the sheet half doesn't show. On a staging copy nothing is fetched: a page reads as empty and a
sheet as two made-up rows (`src/server/staging.php`), and the hidden premium test listing has a page and two found
events to look at.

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

## Following events and adding them

Step B3, behind the switch `eventsFollow` (`/edit/switches/`), which does nothing while `events` is off. For someone
signed in, except the calendar address. The code is marked "step B3" in `build.mjs`, `src/server/groups-api.php`,
`src/site.js`, `src/groups.js` and `scripts/send-alerts.mjs`.

- **Following.** A follow is a row in `follows` like any other, with a key of its own: `e:p:<program>` or
  `e:c:<camp>` (that listing's events), or `e:<type>@<neighborhood>` (a type from `TYPES`, or `all`, near one of
  `NEAR_HOODS`). A listing with an event coming up has an "Events" tick in its follow box: a follow beside the listing's,
  unticked even for someone who follows the listing already. A program whose summer camp is a listing too follows both.
  Stopping the listing stops its events with it, wherever it is stopped: its own page, with or without the tick on it,
  the Follow button on `/sign-up-dates/`, the profile's Following row, or an email. The server does it (`POST follow` and
  `POST stop`), so the page needn't know the events were followed, and `sync` has both for the email list to be told.
  The bulletin has "Get events like these" (`#like-these`): a kind and a neighborhood, starting from the one saved on
  the device or the one closest to the saved school. `?near=` and `?type=` set both.
- **What a follow is matched on** (`eventHoods()` in the build): the event's host, its topics, and every neighborhood
  whose middle is within `nearMiles` of its place. An event at the listing's own address, or with no place on the map,
  also takes the listing's neighborhoods. An online one takes none, so only the program's own followers hear about it.
- **The emails and notifications.** Each live event makes two entries in the feed: `event`, the morning after it went live
  (`firstSeen` in the email job's build, `posted` elsewhere), and `event-soon`, `remindDays` before it, left out when
  that isn't after the first. They ride in the morning's one date email with everything else due. The words are on
  `/edit/emails/` under "Events you follow". A program can move or cancel an event after the site was built, so
  whoever sends asks first (`withChanges()` in the email job, from the public `claimed` answer; `push_events()` in the
  API): a cancelled event says nothing, a moved one carries its new day and its reminder moves too, and one with an
  unanswered question (step B2) says its details may have changed. The rules are written twice, in
  `scripts/send-alerts.mjs` (`eventFits()`) and in the API (`event_fits()`); `tests/cases/90-build-events-follow.mjs`
  runs both on the same feed and compares.
- **Adding one.** Signed in, "Add to my calendar" on an event's page puts it on My kids' calendar (`POST event_add`,
  `event_remove`), and the file is beside it as "Save it to my phone". Signed out it is the file, with "Log in and add
  it". It is kept in `event_adds` under the home account, so a co-parent has it. **"Put them on my calendar
  automatically"** is a tick on each event follow (`follows.auto`): what is coming up goes on when it's ticked, when the
  profile is read and each morning. One the family takes off stays off (`live` 0) unless the family puts it back. The
  privacy page says so while the switch is on: opening My kids' calendar stores nothing new except those. Whether an
  event is on a family's calendar is part of its plans, so the button and the line under it are hidden from session
  recordings (`data-clarity-mask`), like the follow boxes and the planners.
- **Told when it changes.** When an event on a calendar is cancelled, or its day, time or place changes, whoever added it
  gets one email from the site's own mailer (Postmark, not Klaviyo) and one notification, for each change
  (`events_tell()`, with the hourly job). The program gets ten minutes to finish first, and nothing goes out between 10 pm
  and 7 am unless the event is by tomorrow. A price change isn't told. Someone who only follows sees it on the page.
- **The account.** "Coming up" on the overview opens two tabs. **Upcoming events:** what is on the calendar and what the
  event follows bring, for 60 days, each with Add or Remove. **Upcoming notifications:** what the site will send and on
  which morning, for 30 days, from everything the account follows, each line saying which follow brings it, with "Stop
  these". Both come with the profile (`events_mine()`, `events_ahead()`), worked out as it's read by the same
  `push_ahead()` as Tomorrow morning on Emails out. Nothing new is stored. The mornings start tomorrow once today's have
  gone (7:50). An account with no device is shown what its emails will say: the news of a date already up has gone out,
  so only its reminders are listed.
- **On My kids' calendar** the events show in the month and the list, marked Cancelled or Changed, with "Take it off";
  "Events you put on it" is one of the calendar file's choices, each with the event's own id. The Add dates tab lists the
  event follows with their automatic ticks.
- **Subscribe on my phone.** `/bulletin/feed.php`, written by the build, is a calendar address any app can subscribe to:
  `?l=p:<program>` (with `,c:<camp>`), `?t=<type>&near=<neighborhood>`, or neither for everything. Its entries are taken
  word for word from the events' own `cal/event-<id>.ics` files. Nobody signs in, nothing about anyone is in the
  address, and nothing is kept. A calendar app checks on its own schedule, and Google's can take 12 hours or more, which
  the page says beside the button.
- **Weekend events near a school.** A school's "This week" and its Sunday email have up to three events on that Saturday
  and Sunday within `nearMiles` of the school, in date order, and where to see the rest. A week with only those
  counts as having something in it.
- **Counted:** `add` or `auto` in `event_hits`, once for a household, never for the listing's own managers, and never who.
  The site counts these itself; `event_hit` refuses them.

With the switch off, what families follow and have added is kept and nothing is sent or shown; it all works again when the
switch is turned back on.

## Settings

`"eventsRules"` under `"groups"` in `site.config.json`: `free` (1), `max` (10), `daysAhead` (120), `nearMiles` (1),
`bulletinMin` (10) and `remindDays` (3: how long before an event its followers are reminded). `graceDays` is there for
step B4 and does nothing yet.

On a staging copy, three made-up events belong to the two hidden test listings, so the pages can be looked at there
(`stagingEvents()`), and the test parent follows the events near them and has the first one on My kids' calendar. The hidden test listings' managers can use the form on the live site too: their events are checked,
kept, and never published.

## Turning it off

Turn `eventsFollow` off to stop following and adding, or `eventsImport` to stop bringing events in, and keep the rest. Turn `events` off at `/edit/switches/` for all of it. The pages, the tab and the routes go at the next publish; the data file and the
database keep what they have, so turning it on again brings it back.
