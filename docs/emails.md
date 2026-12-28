# Editing the wording, and emails to parents

## Editing the site's wording

Headlines, intros, section text, form labels and footer text can be edited on the site itself, and published from
there.

1. Sign in to your account on the site with an owner's address or that of someone on the team with `wording` (see
   "Site admins"), open `/edit/`, and choose "Start editing". The page isn't linked from anywhere and is hidden from search engines. An account's sign-in lasts until
   the device goes 14 days without a visit (90 days at most), and edits can only be published or sent while signed in.
2. Click any outlined text on any page and type. To take a sentence off the page, click it and choose "Remove this
   sentence" in the bar; it shows struck through until it is published. Edits are kept in that browser only.
3. "Review and publish" lists each change beside the original, with a tick per change. "Publish" writes the ticked
   changes to `data/copy.json` in the repository on GitHub as one commit named for the count and the person, and the
   publish Action builds and deploys as for any push, so the site changes within a few minutes. The build stops on a
   bad file, so nothing broken reaches the site. A record of each publish is also emailed to `contactEmail`.
   "Send by email instead" is the older path: the email lists the changes and ends with a complete `data/copy.json`
   to paste in and commit.
4. `/edit/` lists the published versions (the commits that touched `data/copy.json`), newest first, each with
   "Restore this version". A restore is a new commit with that version's file, so nothing is ever lost, and the
   sentences currently taken off the page are listed there with "Put it back".
5. "Show what's changed" in the bar outlines in red every sentence reworded from the site's original wording (the
   page carries the original as `data-was`; `?action=changes` on `edit/send.php` says who reworded it and when, which
   a publish records in `data/copy.json` as `by` and `on`). Clicking one shows what it said; "Put the original wording
   back" makes that a change of the current editor's, and publishing it drops the entry. The toggle is remembered
   per browser, so one person can edit with it on and another without.
6. Notes for each other. "Leave a note" in the bar pins a note to the clicked sentence, for one of the editors or
   for anyone; sentences with an open note are outlined in blue, clicking one shows the note, and "Done with this
   note" closes it. Publishing a change to a sentence closes its notes too (`done_how = published`). "Email N notes to
   <name>" (in the bar and on `/edit/`) sends that editor every note for them not emailed yet, in one email with a
   link per note (`<page>#note=<id>`): opening such a link while signed in to the site as that editor turns editing
   on and lands on the sentence. Notes live in the accounts database (`copy_notes`), never in the repository, and
   are only readable behind the edit sign-in; at most 10 note emails an hour.
7. Who can edit. An owner (an account on `admins`) puts people on the team on People (`/edit/people/`, the `editors`
   table; at most 25; see "Site admins"), with a preset and ticks. Editing and publishing the wording, and the notes,
   need `wording`: `edit/send.php` refuses an account without it (403), and `/edit/` sends it to the admin home. Only
   people with `wording` are named as "for" in notes and get the note emails. Taking someone off the team closes the
   pages to that account on its next request. Owners alone change who is on the team (the `/edit/` box that did this is
   now a link to People; `editor_add` and `editor_drop` still work for owners, with the Editor preset) and delete notes;
   anyone with `wording` marks notes done.

Publishing needs one thing on the host: a file named `phillyafterschool-github.key` next to the public folder (the
same place as `phillyafterschool-postmark.key`) holding a fine-grained GitHub token for this one repository with
*Contents: read and write* (and the metadata read that comes with it) and nothing else. **Never put the token in this
repository, in an issue or in a chat.** The file's name is in `.gitignore`. Without it, the edit page says publishing
isn't set up and the email path still works. The handler is `src/server/edit-send.php` (built into `edit/send.php`);
it merges the changes over the file as GitHub holds it at that moment, not over the build's copy, so two publishes in
a row before a deploy don't lose each other, and it allows thirty publishes an hour.

Each entry in `data/copy.json` is keyed by a fingerprint of the original sentence and holds `was` (the original) and
`now`. An empty `now` takes the sentence off the page, and a list item, paragraph or heading left with nothing else
in it goes too, links whose words were all removed included (a benefit on the register or managers page, say; the
example listing's callout numbers follow).
Words in curly braces, like `{school}`, are filled in per page. If a sentence is later reworded in
`build.mjs`, its entry stops matching; the build prints a note and carries on.

### The emails

The emails the site sends itself (sign-in link and code, the invitations to a group, "someone joined", the monthly
numbers and the other notes to the people who run a listing, a parent's question passed on, and the answers to
whoever sent a suggestion or a proposed change once a research run has settled it: "Your suggestion is now on the
site", "It's already listed", "We couldn't verify your suggestion yet" and "We weren't able to add this suggestion
automatically", see "The private queue" in `docs/listings.md`; and since Phase 6, "Thanks for your review" once a
review is on the site, and the code to claim a listing, sent to the address its website publishes; and since Phase 14,
"Your ask was answered" to a family that asked a program for pickup, and "Families asking about pickup" to the people
who run a listing, see `docs/requests.md`; and since step B1, "Your event is live" and "We couldn't post this one yet",
which since step M3 send the manager "under Events in your listing's tools", right whether their tools are on tabs or
on the listing's page; and since step C10, with `groupWho` on, "Someone joined a group you're in", to a group's other
members, and "Everyone in a group can see who's in it", the one notice to the people already in groups, which an owner
sends from Needs you, see "Who's in a group" in `docs/accounts.md`; and since step P9b, with `shareKit` on, the line for a program's families
in the two emails that say a claim stands, see "A line for a program's families" in `docs/program-managers.md`) are
edited the same way. None of the answers carries small print at the bottom. Nothing is emailed when a manager's words, offer, pin,
photo or logo goes up or is turned down: their listing tools show "On your listing", or that the last one wasn't
published and what it should be.

So are the words the mailbox script sends from the site's address (see "The mailbox script" below): the fixed replies
to mail ("Thanks, it's updated", how to claim a listing, delete an account, stop the emails or ask for a school, and
the last lines of every reply), the starting draft for a held email, and the three outreach sequences (the claim
invite, "your school's page is live", the camp sponsor invite) with the foot every outreach email carries. While
people's mail stays in the inbox (`"mail": { "people": "inbox" }`, the live setting) the replies and the draft are left
off the page, and while outreach is off (`"mail": { "outreach": "off" }`, the live setting) so are the outreach emails;
so is "A copy of an answer" while `"answerCopies"` is `"off"`. Their sentences keep any edit, for when they are
switched back on (`emailHidden()` in `build.mjs`).
`/edit/emails/` is linked from the edit page and needs the same sign-in; it shows every email once, with made-up
names and numbers in place of the real ones, and each sentence edits like any other. Words in curly braces, such as
`{site}`, `{code}`, `{listing}` or `{first}`, are filled in when an email goes out, so they stay in the sentence. A
removed sentence is left out of the email, and a gap it would leave in the plain-text version is closed.

In `src/server/groups-api.php` each such sentence is written as `__T("…")` (one double-quoted string, no raw double
quotes inside; typographic ones are fine) and passed through `t()`, which fills the braces; a `/*EMAIL Name*/` comment
before an email names it on the page, and the same name used twice joins the sentences under one heading. The build
(`phpCopy()` in `build.mjs`) replaces each `__T("…")` with the published wording, or `''` for a removed sentence, and
stops if any is left unread. The unit words in the monthly numbers ("3 clicks", "2 more families") are not editable;
the sentences around them are. The emails to the site's own address are not on the page.

**Each email has an id** (step A2), which the build makes from its mark's name (`emailId()` in `build.mjs`: the words
before any "(…)" as a slug, and four letters of a fingerprint of the whole name, as `sign-in-link-and-code-0dbb`). The
page anchors each email by it (`#email-<id>`), and the site counts each send under it (see "Emails out" below).
`send_mail()` takes it as its seventh argument, and a sender writes it as `__EMAIL_ID__`, which the build replaces with
the id of the email whose `/*EMAIL …*/` mark comes before it in the file, the same rule that puts a sentence under its
email. A helper that sends several emails takes the id from its caller (`mgr_send()`'s `$eid`, `queue_reply_parts()`'s
seventh part, `stripe_tell()`'s `$eid`), and a note to the site's own address (`tell_owner()`) passes `'notice'`.
**The build stops** on a `send_mail()` that passes none, naming its line, so a new email can't go uncounted. People's
two emails and the claims page's six are counted the same way, by `sent_count()` (from `build.mjs`). Renaming an email
in the source starts its counts afresh under the new id. Don't write the placeholder or a mark inside a comment: the
build would read it as one.

**"Send it to me"** (step A2) sits under every email on the page, for anyone who opens it (`emails`): it sends that
email's sentences, in order and as published, with the made-up names and numbers the page shows, in the site's own
layout (the API's `email_html()`, pasted into the page by `apiFunctionsPhp()`), to the signed-in person's own address,
by the site's own mailer, with "Test: " and the email's name as its subject. Lines that only go out in some situations
all appear. Ten an hour a person (`phillyafterschool-email-tests.json` next to the public folder counts them by a
fingerprint of the address), and not counted on Emails out. On a staging copy it lands in the outbox.

The claims page (`/edit/claims/`) sends six plain emails of its own, listed after the server's under names ending "(sent
from the claims page)": the claim approved; the claim declined or taken away, with the reason the owner picks
(their address isn't at the program's website, the program said no, the program couldn't be reached, the program
already manages it, or the owner's own words, all of it required before a decline goes through); the listing given
by hand; a proposed change published (marked "I changed it myself", or, when the private queue isn't there to send
"Your update is live" after the publish, pushed live or applied from the page) or not made (with the owner's reason, if
typed); and a listing made premium. Their sentences go through
`emailCopy()` (`claimWords()` in `build.mjs`); the Needs-you page's Decline offers the same reasons.

People (`/edit/people/`, step A1) sends two plain emails by the site's own mailer, written in
`src/server/edit-people.php` the way the API's are (`/*EMAIL …*/` marks and `__T("…")`, read by `phpCopy()` into
`PAGE_EMAILS` and listed after the server's): "You're on the team", to someone an owner adds (that they were added, by
whom, and which pages they can open, with a link to the admin home), and "Someone added to the team, changed or
removed", to each owner after every add, change and removal.

Stripe's webhook (step P7; "Paying, and what Stripe tells the site" in `docs/program-managers.md`) sends two
emails to a listing's managers, written in `groups-api.php` like the rest: "Premium is on" (a payment came in, with
links to their tools and to Stripe's billing page), "A premium payment didn't go through" (once, with the day premium
stops unless the card is updated). While the Sponsored page is on, the first says the listing also comes with a tile
there (camps from January to April, after-school programs the rest of the year). A line for a tile on the Sponsored
page waiting for its look tells the owner, as the other things managers add do.

A manager's written update (step M1; "A written update, read back to the manager" in `docs/program-managers.md`)
sends one email, written in `groups-api.php` like the rest: "Read back: check how we read your update", to the
manager who sent it once the queue run has read it into the listing's fields, with each field before and after,
whether a person or the hourly merge puts it on, a line about sign-up dates when it has some, and the two buttons
"That's right" and "Not quite" (each works once, for 7 days). It goes only while the switch `readBack` is on. Once
the change has published, the manager gets "Your update is live", the same answer an edit from the listing tools
gets, never before: after Apply or Push it live on Updates to approve too. Each one waiting for the owner tells the
owner once ("A manager's update waits for you"), with the reason.

One email the site words but doesn't send itself is there too: "Your school is here", the one to people who asked
for a school once it has a page. Its heading, intro and reason line, and the item's title, text and button, go
through `emailCopy()` in `build.mjs` (the sentences are listed under `SITE_EMAILS`, after the server's). The item's
wording is filled in per school and lands in `data/alerts.json` as the alert; the heading, intro and reason travel
in the feed as `added`, and `scripts/send-alerts.mjs` uses them as they are (its own words stand in for a feed that
predates this).

Not editable this way: program and school details (they come from the data files), menu labels, and text
the scripts write as you click (filter counts, the roster).

## Notifications without an app

**Put it on your home screen.** The site is already an app a phone can keep (`manifest.json`, `display:
standalone`, opened at `/?utm_source=homescreen&utm_medium=app`, so analytics can count home-screen visits). Right
after something worth coming back to (following a school, program or camp; saving a favorite or a school; putting
something on a week, a day off or the summer: `homeWorth()` in `site.js`, which reads the same events analytics
gets), a phone that isn't already running the home-screen copy gets a card along the bottom (`homeNudge()`, `.homecard`).
Android: "Add it" opens the browser's own install prompt when it has offered one (`beforeinstallprompt`), otherwise
the two menu steps. iPhone and iPad: the three Share steps, and that the home-screen copy keeps its own sign-in, since
it's also the only way notifications reach an iPhone. Never on a computer or a quiet page (`data-quiet` on `<html>`).
It waits two and a half seconds, shows once a visit and at most three times, two weeks apart, and never again after
"No thanks", "Got it" or an install (`pas-home` on the device). The close button only puts it off.

**"Get the app", always there.** A button in the menu on a phone or tablet (`.nav-app`; not in the menu bar on a
computer), in the footer, and as a card in the Parent Portal's overview (`app` in `OV`, `groups.js`). Where the browser
has offered its own install prompt (`beforeinstallprompt`: Chrome, Edge and Samsung Internet, on Android and on
computers) it opens that; where a browser has the newer `navigator.install()` it uses that; otherwise it opens the
`#getapp` window (`getAppDialog()` in `build.mjs`) at the steps for the device: an iPhone or iPad (Apple doesn't let a
site start the install), an Android browser that didn't offer a prompt, Safari on a Mac (File → Add to Dock), or a
computer whose browser didn't offer one (usually because it's already installed). The buttons stay hidden until
`site.js` adds `html.app-ok`: not when the site is running as the installed app, not in Firefox on a computer (it
can't install a site), and not in a preview build (no manifest). The manifest's `id` is the address it has always
opened at, so copies already installed stay the same app. Analytics hears `pas_home_screen` with `after: button`
(`add` for a prompt, `steps` for the window).

A parent can get the same dates as the emails as a notification on a phone or computer (web push). Nothing is
installed from an app store, there is no account with anyone to set up, and no secret to keep: the server makes its
own key.

- **Turning it on.** Account page, "Emails and notifications", "Turn on notifications on this device" (`#push`, in
  `groups.js`). The browser asks for permission, the page registers the service worker (`src/sw.js`, served as
  `/sw.js`), asks the browser for an address at its notification service using the site's public key
  (`GET push_key`), and gives the address and its two keys to the server (`push_on`, table `push_subs`). "Send me a
  test" sends one (`push_test`). One account can have `PUSH_SUBS` devices.
- **iPhones.** Safari only delivers notifications to a site that has been added to the Home Screen, which is what
  `manifest.json` is for (`display: standalone`). On an iPhone in Safari the page shows the four steps
  instead of the button. The Home Screen copy keeps its own sign-in, so the parent logs in there once.
- **What is sent.** `push_run()` in the server reads the same feed the emails are worked out from
  (`data/alerts.json`, written by the build) and, for each account with a device, works out what is due today from
  what it follows (`push_due()`, the same rules as `dueFor()` in `scripts/send-alerts.mjs`: schools, programs, camps,
  the Sunday week, what's new at a school once a month, and nothing about a listing stopped from an email). One notification a morning: the first date
  named, the rest counted. Each date is told to each account once (`push_sent`). There is no catching up on a
  missed morning and no "welcome" notification. The same morning run also tells a family that asked a program for
  pickup what became of the ask (Phase 14, `requests_run()`): one email and one notification, once, see
  `docs/requests.md`.
- **When.** Only between `PUSH_WINDOW` (7:50 to 11:50, Philadelphia). The job that sends the emails asks the site
  to do it (`POST push_run`) at each hourly run. Outside the morning the same workflow still calls `push_run` every
  hour (a single `curl` step, "The site's hourly jobs"), for the work below that isn't tied to the morning: the
  owner's notes about new accounts and the copy off the host. Anyone can ask, because asking only makes the server do
  what it would do anyway; it answers with counts and states, never who. A dry run of the job asks for counts only.
- **How a message is protected.** Each one is sealed for the device with the keys its browser gave (RFC 8291,
  `aes128gcm`), so the notification service carrying it can't read it, and signed with the server's key (VAPID,
  ES256) so the service knows who is sending. The key is made on first use and kept in the `meta` table, so the
  daily copy of the database has it. `push_send()` does this with PHP's own openssl functions.
- **Where it will send.** Only to Google's, Apple's, Mozilla's and Microsoft's notification services
  (`push_endpoint_ok()`): the server never posts to an address just because a browser supplied it.
- **Devices that go away.** A service that answers 404 or 410 means the device is gone, and it is forgotten. A
  service that is down leaves the date untold, so the next run tries again.
- **Instead of the emails.** A tick box under the device controls. The email job has to know, without the site
  ever telling it who: the public list at `GET stopped` gains one more scrambled entry per such account
  (`sha256(stop code | nomail)`), only while the account still has a device, and `emailOff()` in the job leaves
  those addresses out. When the last device goes, the entry goes and the emails start again by themselves.
- **The service worker** shows a notification and opens a page when one is tapped, and nothing else: it keeps no
  copy of the site and doesn't touch page requests. A notification can only open an address on this site.
- **Testing.** `PAS_TEST_PUSH` (set only on the test machine; `tests/lib/harness.mjs` sets it) lets a stand-in
  notification service's address through and lets a test choose the day. The stand-in receives what the site
  posts; a test of the push payloads themselves (opening one with a device's keys, and comparing every morning in
  the feed with what the email job would send) is still to be written, see `tests/README.md`.
- **Not checked from here:** a real phone. Whether the host's PHP can make the key is answered by opening
  `groups/api.php?action=push_key`.

## Dates by email

Parents can ask for their school's dates by email: on each school page, the home page, the day-camp page and `/alerts/`.
The pieces:

- **The sign-up form** posts from the visitor's browser straight to Klaviyo with the public key in `site.config.json`
  (`alerts.klaviyoKey`) and adds the address to the list in `alerts.listId`. It sends a first name, the email address, the school's id
  (`school`, or `all` for a school that isn't listed), the school's name and the page it was on. Nothing else. A sign-up with
  an address already on the list updates its school. Set `alerts.doubleOptIn` to `true` if the Klaviyo list is switched
  to double opt-in, so the form tells people to check their inbox. Each sign-up fires `pas_alert_signup` (school, place).
- **Following one program.** Every program page has its own box, "Tell me when sign-ups open". It adds the address to the same list but sends no
  school. Instead a second request adds the program's id to a `programs` list on the person's Klaviyo profile
  (appended, so following a second program keeps the first, and a school chosen earlier stays). Followers get that
  program's sign-up dates, its day-off camps and its `updates`, and nothing else. `pas_alert_signup` carries the
  `program_id`.
- **Following one summer camp.** Every camp's page has the same box ("Tell me when it posts summer 2027" while the camp
  still shows last summer, "Tell me when something changes" after). It sends no school; the camp's id is appended to a
  `camps` list on the person's Klaviyo profile, and `signup_place` is `camp`. Followers get that camp's `dates` and
  `updates` and nothing else: in `data/camps.json` a camp can carry
  `"dates": [{ "date": "2027-01-15", "label": "Summer 2027 registration opens at 10am" }]` (shown on its page with
  "Add to calendar", and emailed as a program's sign-up date is: see "When each email goes" below) and
  `"updates": [{ "date": "2026-12-08", "text": "Summer 2027 is posted: nine weeks from June 21, $395 a week." }]`
  (emailed the morning after its date, exactly like a program's updates). The monthly check writes both when a camp posts its new summer, so the email trails the camp's own
  announcement by up to a few weeks, and the box says so. `pas_alert_signup` carries the `camp_id`.
- **Waiting for a school.** The form on a not-yet-covered school's page appends that school's id from the city list to
  `waiting_schools` on the profile. When the school is added, give its record in `data/schools.json` an
  `"added": "YYYY-MM-DD"` with the day it goes live. Everyone waiting for it gets one email that morning (or either of
  the next two), and nothing else: someone who only asked about a school, a program or a camp is never sent every
  school's dates. An `added` more than two days old sends nothing, so set it on the day you publish.
- **The feed.** The build writes `data/alerts.json`: every upcoming `register.dates` entry and every district day off, each
  with `sendOn`, the day it is announced. So adding a date to a program's `register.dates` is all it takes to get it
  emailed.
- **When each email goes.** A sign-up date is news, and spots go fast, so it does not wait for the weekend. Each
  date makes up to three entries in the feed: the news (kind `register`), sent the morning after the date was
  posted here; a reminder the day before (kind `soon`, id ending `-eve`, "Tomorrow: ..."); and one on the morning
  itself (kind `today`, id ending `-day`, "Today: ..."). A reminder is left out when the news would land on that
  same day, one email never carries two entries for the same date, and a "tomorrow" reminder that missed its
  morning is not sent late. Someone who starts following in between gets the date in their welcome email and
  then the reminders.
- **Worded by kind** (Phase 14, Part 2, with the sign-up calendar switched on at `/edit/switches/`). A date's `kind` (`open`, `early`, `aid`,
  `last`; see `register.dates` in `docs/listings.md`) changes the words, never the timing. Each of its entries in
  the feed carries `dateKind` and `say`, the words for it: "sign-ups open at {name}", "last day for the early price
  at {name}", "aid applications due at {name}", "last day to enroll at {name}". The email's subject leads with them
  (`eventFor()` in `scripts/send-alerts.mjs`: "Tomorrow: last day for the early price at Camp X", "Today: …", or
  the day for the news), and so does the notification (`push_note()`). The line above each date in the email
  (`when`) ends with the kind's label ("Tomorrow, Thursday, December 31 · Price goes up"), so the welcome email and
  an email with several dates say what each one is. The words are on `/edit/emails/` under "Sign-up dates by kind";
  the Klaviyo template doesn't change. Off, none of this is in the feed and the emails read as before.
- **Events** (step B3, with `"eventsFollow"` on): `event`, the morning after an event went live, and `event-soon`,
  `remindDays` before it, for whoever follows that listing's events or a kind of event near a neighborhood
  (`eventFits()`; the `events` property on the Klaviyo profile). They go in the same one email. An email with only
  events in it has its own heading, intro and reason ("you follow music near Bella Vista"), and a stop link for the
  follow and for that program's events. The words are in the feed (`events.words`), from "Events you follow" on
  `/edit/emails/`; the Klaviyo template doesn't change. Before it sends, the job asks the site what programs changed
  since the build (`siteSays()`, `withChanges()`); if the site can't say, the emails go with what the build knew.
  See "Following events and adding them" in `docs/events.md`.
- **What a program says about space** (step C3, while either ask about space is on). An entry that names a listing ends
  with what its manager said, if that is 14 days old or less: "Spots open, said Dec 3." The job reads the answers from the
  site as it sends (`siteSays()`, `withSpace()`), and the notifications do the same (`push_space()`); if the site can't say,
  the emails go without it. The words are under "What a program says about space" on `/edit/emails/`, and the Klaviyo
  template doesn't change. See "Asks about space" in `docs/requests.md`.
- **New at your school** (step P9d, with `"newAtSchool"` on): on the first Sunday of a month, what is new at each school a
  person hears about, after everything else in that morning's one email. The job asks the site for it as it sends
  (`GET new_at`, `withNew()`); the Klaviyo template doesn't change. See "New at your school" below.
- **"Posted" is read from the repository's history.** The build looks at every commit on the main line that
  touched `data/programs.json`, `data/camps.json` or `data/events.json` and notes the day each date (and each note in `updates`)
  first appeared (`firstSeen` in `build.mjs`), in Philadelphia time. So a date from the monthly check is announced
  the morning after its pull request is merged, however long the pull request sat, and nobody writes the day
  down. An entry can still say `"posted": "YYYY-MM-DD"` to override it. Changing a date's day makes it a new date,
  announced again; changing only its label does not. This needs the whole history, so `alerts.yml` checks out
  with `fetch-depth: 0`. A shallow copy (the publishing job) can't tell, and falls back to the older timing, the
  last send day (`alerts.sendDay`, 0 for Sunday) at least `alerts.lead.register` days ahead; that affects
  the `sendOn` in the published `data/alerts.json`, which the emails don't read but the notifications do (`push_run`), so
  the news of a sign-up date can reach a phone on a different morning from the email. Its reminders are the same. `PAS_NO_HISTORY=1` forces the
  fallback.
- **Days off** are not news, so they stay in the weekly round-up: the last send day that still leaves
  `alerts.lead.dayoff` days (10).
- **How fast.** The email can only be as fast as the data: a date reaches followers the morning after it is
  merged, so a date a program posts between monthly checks waits for the next check, or for the program's manager
  to send it in.
- **Other entries.** The feed also has an entry for each program's own day-off camp (sent
  only to that program's followers, and skipped for anyone whose school email already lists the camp) and for each
  item in a program's optional `updates` list: `"updates": [{ "date": "2026-11-04", "text": "Fridays are full for the winter session." }]`.
  An update goes out the morning after it reaches the main line (read from the history, as above), to the
  program's followers only, and is dropped two days after that. Its `date` is a label: it doesn't decide when
  the note is sent.
- **The daily job.** `.github/workflows/alerts.yml` is started every hour, because GitHub runs scheduled jobs late,
  sometimes by hours. Only a run that lands between 7:50 and 11:50 in the morning, Philadelphia time, does anything
  (the first is due at 7:55, so emails go out at about 8, later when GitHub is running behind):
  it builds the site and runs `scripts/send-alerts.mjs`. A run started by hand sends at any hour.
  It reads the list from Klaviyo and records one "School dates" event for each person who is due an email. Then it asks
  the site for the morning's notifications (`push_run`), whatever happened with Klaviyo, and hands it the day's totals
  for Emails out: how many people got an email that belongs to today (today's own, or a welcome on its day, never a
  missed morning made up, which Klaviyo already sent), and how many dates those emails carried between them
  (`dayTotals()`). Numbers only. Someone who
  just joined gets one "welcome" email the next morning with every date already announced; after that they get each
  later one on its own day. A missed morning is made up on either of the next two, and Klaviyo ignores a repeat of an event it already
  has, so nobody gets the same email twice. The job never prints an email address, because its log is public.
- **The flow.** In Klaviyo, the flow "School dates email" is triggered by that event and sends the template in `email/`.
  It only fires for events that carry the right `token`, and only for people on the list.
  The flow keeps its own copy of the template, so changing the email takes two steps: update the standalone
  template "School dates" in Klaviyo from `email/` (with the postal address put back in place of
  `[[POSTAL_ADDRESS]]`), then set the flow's email to use that template again, which makes it take a fresh copy.
  Editing the standalone template alone changes nothing that is sent.

The job needs two repository secrets (Settings > Secrets and variables > Actions) and does nothing without them:
`KLAVIYO_API_KEY`, a private Klaviyo key with Events: full, Profiles: read and Lists: read; and `ALERTS_TOKEN`, the word
the flow's trigger checks. The token matters because Klaviyo's public key can also record events: without it, anyone
could trigger the email with their own wording. To change the token, change it in both places.

To see what would go out, run the workflow by hand (Actions > Send date emails > Run workflow) with "Only count what
would be sent" ticked, and optionally a date to pretend it is. Locally, with `KLAVIYO_API_KEY` set in your shell: `node build.mjs && node scripts/send-alerts.mjs --dry-run --today 2026-11-01`.

## This week at your school

The things a family has to remember that aren't on the district calendar: picture day, pretzel day, a half day.

- **The data** is `data/school-dates.json`, keyed by school id: `weekly` entries
  (`{ "day": "wed", "title": "Pretzel day", "by": "parent" }`, optional `note`, `from`, `until`) repeat every school
  week on that weekday; `dates` entries (`{ "date": "2026-10-14", "title": "Picture day", "note": "K to 2", "by":
  "parent" }`) are single days. `by` is `"parent"` (sent in and approved) or `"school"` (from the school's own
  site, with the `url`). Nothing goes in that hasn't been approved, and the monthly check doesn't touch the file.
  A school's planned early dismissal (step P8) adds `"kind": "early"` and the dismissal `"time"` (`"12:30 pm"`), from
  the school's own calendar; it reads "Early dismissal at 12:30 pm: …" on the school page and in this email. A sudden
  closing or early dismissal isn't here: see `docs/closures.md`.
  The file is keyed by a place's id rather than tied to the district list, so a daycare or preschool can be added
  later as another kind of place.
- **On the school's page**, `schoolWeekSection()` shows "This week at {school}" (`#this-week`): this week and the
  next, day by day, from `schoolWeek()`: district days off (or the school's own, from its `calendar`), the last day of school, the school's dates, the weekly
  things (skipped on a day off) and sign-up dates at the programs that serve the school. From Saturday it shows the
  coming week. The nightly rebuild keeps it current. A sign-up date reads "Sign-ups, {program}: {label}"; the
  other kinds name themselves: "Price goes up", "Aid due", "Last day".
  With `"eventsFollow"` on (step B3), up to three events from the bulletin on that Saturday and Sunday within
  `nearMiles` of the school are in it (`weekendEvents()`), in date order, with a link to the bulletin. In the email each
  is a line of its own, then where every event is; one cancelled or moved since the build is left out as it goes, and a
  week with only events counts as having something in it.
- **Kept small on purpose.** Only what runs itself is promised: district days off and sign-up dates. A school's
  own dates appear when a parent sends one in and it is approved; nobody keeps a school's calendar by hand. Reading
  schools' Google calendars automatically was looked at and dropped: Google marks those feeds off-limits to
  automated readers.
- **Sending one in.** "Know a date that's missing?" under the section posts to `suggest/send.php` as "A date at a
  school" with what and when. It arrives in the site's inbox like any suggestion. To publish it, add it to
  `data/school-dates.json`.
- **The Sunday email** is opt-in, from the account page only: a tick box under the school kept in the profile.
  It is a follow with the key `w:<school>` ("This week at Nebinger"), so everything a follow has applies: it is
  listed under "Places you follow", told to Klaviyo as the `weeks` property, stopped from a link in the email,
  and honored through the stopped list. Changing the school in the profile moves it; clearing the school turns it
  off. The feed has one `week` entry per school per week, sent the Sunday before (`sendOn`) and only when the
  week has something other than the every-week things (`special`). Someone who turns it on by Tuesday still gets
  that week's. The entry carries `lines` (day by day), which the email template lists, and `text` as a fallback.

## New at your school

Once a month, what is new at a school, for the people who get emails about it (step P9d; the switch `"newAtSchool"` on
`/edit/switches/`, off when built). It is part of the date emails, not an email of its own.

- **When.** The first Sunday of the month (the first `alerts.sendDay` of it), the morning "This week at your school" goes
  too. Everything due a person one morning is one email, so the two are never two emails in a week, and one
  notification for an account that takes those. A school with nothing new sends nothing. Each thing is told once: a month's
  news is what became new from the first Sunday before, that day included, up to this one, that day not. A morning the job
  missed is made up on either of the next two, like any date.
- **What counts as new**, in this order: **a listing** new to the site (running at the school first, then picking up from
  it, then near it); **a claim**, the first one on a listing that stands, unless the listing is new that month as well;
  **a parent's review**, as a number. Each by name, whoever pays for what. Not news: a program that came with the school's
  own page (whoever asked for the school was told that day), a listing that was here and has added the school, a camp (camps aren't tied
  to schools), a hidden test listing, and a kid's review, because nothing about a child goes in an email. A review's words
  and who wrote it are never in it, and neither is who claimed a listing.
- **Who.** An account that follows the school's dates (`s:<school>`) or gets its Sunday email (`w:<school>`). A school that
  is only saved isn't enough: the privacy page says "you hear only about what you follow", and an account that follows
  nothing never hears from the site. Following every school (`s:all`) doesn't bring it, and an address on the list with
  no account isn't sent it, because it would have no way to stop this alone. Nor is someone who joined the day before
  (their welcome email leaves it out). A listing the person stopped from an email is left out for them.
- **How long.** Eight lines a school at most (`max` in `newAtMail()`), then "And more: 3 more on Nebinger's page".
- **Stopping it.** By itself, with the key `n:<school>`: the first link at the foot of the email ("Stop emails about “New at
  Nebinger”"), a tick for each school under "New at your school" on the account page's Account tab, or "Stop these" in
  Upcoming notifications. Nobody follows `n:<school>`: there is no row in `follows` and nothing for Klaviyo to be told,
  only the scrambled `mute|n:<school>` entry in the stopped list, which the job and the notifications both read
  (`withoutStopped()`, `muted_keys()`). It stays stopped if the school is followed again. `GET marks` gives the schools
  it is stopped for as `newOff`.
- **Where it is worked out: on the site, once.** `newat_entries()` in `groups-api.php` writes a feed entry (kind `new`) for
  each school with something new. The notifications, Upcoming notifications and "Tomorrow morning" on Emails out call it;
  the email job asks for the same entries (`GET new_at`, public, nothing about any account) and adds them to its feed
  (`withNew()`). It can't be in the feed the build writes: who has claimed what is only in the accounts database, and the
  publishing job's shallow copy can't tell when a listing was added. What one person is told of an entry is
  `newat_for()` in the API and `newFor()` in `scripts/send-alerts.mjs`: one rule, written twice, and test 107 compares them.
- **The day a thing was first here** is kept in `site_seen`: `p:<program>`, `s:<school>` and `r:<review id>`, noted by
  `seen_note()` with the site's hourly work, whether the switch is on or not. What was on the site the first time it ran has no
  day, so nothing old is ever new, and the first month to be sent goes by what has turned up since then. Nothing in the
  table is about an account.
- **If the site can't answer** (three tries), the morning's other emails go without it, and the log says so. Whoever had
  something else due that morning then misses that month's news; for the rest, the next hourly run tries again.
- **Words.** Under "New at your school, once a month" on `/edit/emails/` (`NEW_WORDS` in `build.mjs`), carried by the feed as
  `newAt`. Beside other dates the email keeps its own heading and intro, and its subject ends with "and what's new at your
  school"; by itself it has a heading, an intro and a reason of its own. The Klaviyo template and flow don't change: the
  entry carries `lines`, as the Sunday email's does.
- **Turning it off** stops it everywhere from the next publish. What people stopped is kept.

## An email to you for each new account

Each new account sends one email to the site's contact address (`tell_owner()` and `signup_note()` in
`src/server/groups-api.php`), except a parent's in digest mode:

- **The sign-up digest** (`"ownerNotes": { "parentSignup": "digest" }` in `site.config.json`, which is set): a
  parent's new account sends nothing at once. With the morning summary on (below, and it is), the summary carries the
  counts and the digest sends nothing. With it off, on the first hourly run after 7 in the morning
  (`signup_digest()`, from `push_run`), one email, "New parent accounts yesterday: N", says how many parent accounts
  were made the day before and in the last seven days. Counts only, no addresses; none on a day with no new parent
  account. `/edit/stats/` keeps the numbers day by day. Take the setting out (or set `"each"`) for an email per
  account again. Program managers' sign-ups keep their own email either way, since each one is a lead.
- **New Parent Account Signup** (without the digest): the email address and name. It goes when the account first
  has a name: at once with Google, after the name step with an emailed code.
- **New Program Manager Signup**: the email address, name and the listing's name. It goes with the account's first
  claim, in place of the plain "Listing claimed" email, and says whether the claim stands or waits for your yes
  (then the subject ends "(claim needs your yes)"). A parent who later claims a listing gets this one as well.
- An account that stops before the name step, or a manager who never claims, is picked up by the hourly job
  (`signup_catchup()`, run from `push_run` on every call, which the hourly workflow now makes every hour) once it is an hour old: the
  email then says "Name: not added yet" or "Listing: none claimed yet". (It used to wait for a run inside the
  morning window, and GitHub's hourly schedule often skips several hours, so a few days of these could arrive at
  once.) The job's log says how many went, never who.

`users.told` records which email went (0 none, 1 parent, 2 manager), so each is sent once. Accounts that existed
before this was added were marked as told. The emails hold nothing about a child, and the privacy page says they
are sent.

## An email to you for each answer

Each time the site's mailer emails a sender their answer (`queue_reply()` in `src/server/groups-api.php`: "Your
suggestion is now on the site", "It's already listed", "We couldn't verify your suggestion yet", "We weren't able to add this suggestion automatically", "Your update is live"
(to a program manager whose own fields went on the listing; see "Program managers' own fields" in
`docs/program-managers.md`), and the reviewer's
thank-you), a copy can go to the site's contact address (`answer_copy()`; off on the live site since November 2026,
see below): "[Philly After School] Answer sent: <the
answer's subject>", saying who it went to and the outcome (with the run's reason, such as `not-a-program`, and for
`not-on-site` what the program's site was missing, such as `not-on-site: hours, school`), then the
answer word for word, with a link to `/edit/queue/`. It carries `X-PAS-Kind: answer`, so the mailbox script labels it
`PAS/Site/Answers` and, while it keeps mail in the inbox (the default, see "The mailbox script"), leaves it there.
Its framing lines are editable at `/edit/emails/` as "A copy of an answer".

Answers to emails need no copy: the mailbox script sends those from the contact@ account itself, in the email's own
thread, and brings the thread back to the inbox. `"ownerNotes": { "answerCopies": "off" }` in `site.config.json`
stops the copies (it is `"off"`: the morning summary counts the answers instead); a copy that fails isn't tried again,
since the answer itself went. Each copy is one more email through Postmark, a few a day.

## The morning summary

One email to the site's contact address and one notification on the site admins' own devices, each morning, from
the first `push_run` at or after 7:30 (`owner_summary()` in `src/server/groups-api.php`). The mailbox script (below)
calls `push_run` every ten minutes, so that is about 7:30-7:40; without it, the hourly workflow's 7:55 run. `"ownerNotes": { "summary": "on" }`
in `site.config.json` turns it on (it is); `"off"` stops it, and the sign-up digest above comes back. It is editable at
`/edit/emails/` as "The morning summary". What it says, counts and links only, never a parent's address:

- **The number to watch** (step P9a): how many families planned or followed something in the last 30 days, with a link to
  By school ("Numbers by school" in `docs/search-and-analytics.md`).
- **Published yesterday:** each run pull request merged (code is on its own line, below), by the autopilot or by hand, with what it changed by kind
  (from its evidence file), the answers emailed to senders, managers' photos and words published, and anything undone;
  and (step P7) listings that went premium through Stripe, free programs that turned premium on, and cancellations,
  failed payments and premiums that ended.
- **Waiting for you:** how many things the Needs-you page holds, by kind (held mail, payments that match no listing, the notice to people in share groups and
  code pull requests waiting for you included), with its link, and the autopilot's mode. One line for code (step W1),
  when there is any: how many code pull requests merged yesterday, by title, and how many wait for you, with how long
  the oldest has waited, linking to Needs you's "Code waiting for you" ("Code: 1 merged yesterday (#123 Step M2: …);
  1 waiting for you, the oldest for 2 days."). A code pull request waits for you when the gate held it, or, while "Code
  merges by itself" is off, as soon as it is open. While asks are on (Phase 14), a line when families' asks for pickup wait at listings nobody has
  claimed, linking to `/edit/requests/` ("Asks at listings nobody has claimed" in `docs/requests.md`).
- **Mail:** emails from people that came in yesterday (while mail stays in the inbox: how many, left there for you to
  answer), and when the site handles them how many were held, replies that went from the site's
  address, replies that couldn't be sent this week, and the outreach sender's day (sent against the cap) and week
  (sent, replies, opt-outs, bounces), or that it is paused.
- **New accounts:** parents and program managers yesterday, parents in the last seven days, and the listings claimed.
- **Schools asked for:** the top five, as the private queue counts them.
- **Health:** each run's last pull request, the last answer to the queue, any run that couldn't finish since
  yesterday morning and the step it stopped at (from its outcome file's `"failed"`), the mailbox script's last check-in (and,
  when it says so, that it can't send from the site's address or what went wrong in its last run), the hourly site
  check (an open "Site check:" issue means failing), the last publish, staging's last build when it failed (step S2;
  nothing when it went up), and the copy of the database off the host.
- **Cost this week:** run pull requests (not code), answers to the queue, the model tokens the runs reported in their outcome
  files, the emails sent through Postmark (the mailer counts them day by day in `phillyafterschool-mail.json`), and
  the emails the mailbox sent (replies and outreach, inside the Google account's own sending limits).
  Klaviyo's profile count isn't readable from the site, which holds no Klaviyo key, so the summary says to look there.

The notification says how many things wait and opens `/edit/needs/`. Notifications go to every device on which an
account at an address in `admins` turned them on (the account page, "Emails and notifications", "Turn on
notifications on this device"), signed in as that address.

**A failed publish is pushed at once.** `push_run` also looks at the last finished `publish.yml` run on main (at most
every nine minutes, `publish_watch()`); a failed one sends one notification, "The site didn't publish", which opens
the Needs-you page, where the link to the run is. Each failure is told once. An email from a person with legal words,
a safety complaint or a sponsor or partner inquiry is pushed the same way the moment it comes in (`owner_push()`, from
`mail_store()`), and a closure alert (Phase 8) will be too.

**A held code pull request is pushed once** (step W1). `push_run` also looks for code pull requests the gate held
(`code_watch()`, from the copy the pages keep, refreshed at most every five minutes): each one sends one notification,
"Code waits for you", with its number and title, which opens it on the Needs-you page. Each is told once, even if it is
held again after a new push. No new email: the morning summary's line covers the rest.

## Emails out

`/edit/sent/` (step A2; `src/server/edit-sent.php`, built by `editSentPhp()` in `build.mjs`) says what went out in the
last 60 days, and by which sender, for anyone with `emails` (an owner, Creative, Editor). Numbers only: never who, and
never an email's words. The site keeps no copy of any email it sent (staging's outbox, which does, is staging's alone).
Four blocks, then "Tomorrow morning":

- **The site's own emails.** Each send by the site's own mailer counts one for the day in the accounts database's
  `tally`: `sent:<id>`, or `failed:<id>` when the mail service or the host refused it (`send_mail()`, `sent_count()`;
  see "The emails" above for the id). A row for each email under the name it has on The site's emails, linking to it
  there, with how many went in 60 days and in the last 7, how many were refused and the last day; it opens to its days.
  Notes to the site's own address are one row of their own (`notice`, not linked: they aren't on The site's emails),
  and an id no email has any more is shown as "an email under a name it no longer has". The emails not sent in 60 days
  are listed under the rows. "Every day, all of them together" is the day-by-day total. The notes the forms and the
  edit pages send to the site's own address (suggestions, the contact form, a wording publish) aren't counted.
- **The morning and Sunday emails,** which Klaviyo sends: the totals the morning job hands over in its `push_run` call
  (`emails: { people, dates }`), kept as `alerts_people` and `alerts_dates` for the day, the latest answer standing,
  since each run of the morning counts the whole day again. Only inside the morning's window (`PUSH_WINDOW`), and never
  on a dry run. Anyone can call `push_run`, so a stranger who knew how could change a day's two numbers; nothing reads
  them but this page.
- **Outreach.** While the site's own outreach sender is on (`"mail": { "outreach": "on" }`), the mailbox script's
  counts (`mail_info` in `meta`): sent, bounced, opted out and replied by day, today's count against the cap, and
  whether it is paused. While it is off (the live setting), one line: outreach is sent from the mail-merge sheet, whose
  "Sent on" and "Replied" columns are its record.
- **Phone notifications:** `push_sent` from `tally`, by morning.
- **Tomorrow morning.** Pick a school or a listing: the dates a family that follows it is due tomorrow morning, each
  worded as its notification is (`push_note()`), the one notification they make together, and, for a school, what its
  Sunday email carries when tomorrow is a Sunday. It runs the API's own `push_feed()`, `push_due()`, `push_note()` and
  `push_ahead()`, pasted into the page by the build (`apiFunctionsPhp()`), so it is the answer the morning's emails and
  notifications give. `push_ahead()` (in the API) runs `push_due()` over the coming days; step B3's "Upcoming
  notifications" uses it too. Public dates only: nothing about any account. The tests choose the day with `?day=`,
  which only the test server honours.

The dates emails and the welcome series are templates in Klaviyo (their sources are in `email/`), and their opens and
clicks are in Klaviyo, which has its own sign-in. The page says so.

## The mailbox script

A Google Apps Script inside the contact@ Google account (`mail/Code.gs`, pasted into script.google.com, the way
`analytics/ga4_admin.gs` is) files the site's own notices out of the inbox and hands mail a person wrote to the site.
Nothing outside Google and the site reads the mailbox. Its site side is "the mailbox" in `src/server/groups-api.php`,
with the shared code in `src/server/mail.php`.

**Every ten minutes** (a time trigger on `run()`), each step running even if an earlier one failed:

1. **Sorting the inbox** (the newest 60 threads in it).
   - *Site notices.* The site's mailer adds a header, `X-PAS-Kind`, to every email it sends to its own address:
     `signup`, `suggestion`, `review`, `claim`, `needs-yes`, `manager-content`, `school-ask`, `summary`, and `copy`
     (a publish from `/edit/`); `school-date`, `idea`, `rush` and `copy-email` for the few the forms and the edit
     pages send; `answer` for the copy of an answer the site emailed (see "An email to you for each answer");
     `contact` for the contact form. The script labels each `PAS/Site/<kind>` and archives it, except `review`,
     `school-date`, `rush` and `copy-email`, which stay in the inbox with their label because each asks the owner to do
     something no page shows yet, and, while mail is kept in the inbox (below), `suggestion`, `idea`, `answer` and
     `summary`, which show what people sent and what went back. (Since Phase 6 the review form emails nobody while
     accounts are on: held reviews are on the Needs-you page.) Older mail, from before
     the header, is matched by its subject. A notice is trusted only when Google's own Authentication-Results header
     says it passed DKIM or SPF for the site's domain; one that claims to be the site's and isn't is labeled
     `PAS/Suspicious` and left in the inbox. The contact form's email is a person's message: it is posted like any
     other, answered at its Reply-To address.
   - *Service mail.* GitHub, Stripe, Postmark, Klaviyo, UptimeRobot, Hostinger and Google (each only when signed by
     its own domain) get a `PAS/Service/<name>` label and are archived. Four kinds stay in the inbox with a star: the
     site check's issue ("Site check:"), a failed payment or a dispute from Stripe, a refusal from Postmark (a bounce,
     a spam complaint, a paused server), and a downtime alert from UptimeRobot.
   - *Bulk mail.* Anything with a `List-Unsubscribe` header is labeled `PAS/Newsletters` and archived. Bounces go to
     `PAS/Bounces` and automatic replies (out of office) to `PAS/Auto-replies`, archived; a bounce of an outreach
     email stops that row's sequence.
   - *Mail a person wrote.* Everything left is posted to the site, one signed request per email
     (`groups/api.php?action=mail_in`). With `"mail": { "people": "inbox" }` in `site.config.json` (the live setting,
     and what the site does when the key is missing) the site keeps none of it and nothing answers it: it answers
     "held", so the script labels it `PAS/People/Needs Josh` and leaves it in the inbox for the owner to answer from
     Gmail, and the morning summary counts it (`mail_kept`). An email still waiting from before the switch is held
     for the owner too, never answered. With `"people": "site"` it is labeled `PAS/People/Queued`, or
     `PAS/People/Needs Josh` when the site holds it, and the runs answer the rest as below. Mail older than the day `setup` first ran is never posted: it stays where it is, so nobody gets an
     answer to a months-old email. A message the site refuses for good is labeled `PAS/Suspicious` and left for a
     person.
   - *Kept in the inbox* (the default; the script property `KEEP_IN_INBOX` set to `no` turns it off). Nothing is ever
     deleted or kept from the owner: every email still arrives in the contact@ mailbox. While this is on, mail a person
     wrote (emails and the contact form) stays in the inbox under its `PAS/People/…` label, Queued or Needs Josh,
     along with the suggestion form's notices, feature ideas, the copies of the answers and the morning summary, so
     the owner sees what came in and what went back without signing in. When the site's answer to an email goes, the
     thread comes back to the inbox (even one the owner archived), with the answer at the bottom; spam leaves. Because
     filed threads now stay in the inbox, each run also looks for inbox threads with none of our labels yet
     (`has:nouserlabels`, 30 at most) beyond the newest 60, so an email the site couldn't take while it was down is
     still posted later. With `KEEP_IN_INBOX` set to `no`, the script files as it first did: queued mail, those
     notices and answered threads are archived under their labels (held mail still comes to the inbox).
2. **Outreach** (below), when it is switched on.
3. **Replies out.** The script asks the site for replies waiting to go (`action=mail_out`), sends each from
   contact@phillyafterschool.org as a reply in its own thread (a contact-form message gets a new email to its
   Reply-To address), changes the thread labels the site asks for (`PAS/People/Answered`, `PAS/People/Done`,
   `PAS/Spam`, or back to Needs Josh), moves the thread where `labelPlace()` says (held mail and, while mail is kept in
   the inbox, an answered thread to the inbox; spam out; the rest left where they are, or archived with
   `KEEP_IN_INBOX` set to `no`), and says what went (`action=mail_sent`). A reply handed out and never confirmed
   is handed out again after 20 minutes, three times at most, and the script remembers the last 400 it sent, so a
   lost confirmation never sends one twice. While the site's address isn't one the account can send from, the site
   hands out nothing.
4. **The site's hourly jobs.** It calls `push_run`, so the private queue, the morning summary, the copy off the host
   and the rest no longer wait on GitHub's scheduler, which often runs late.

**The heartbeat.** `mail_out` is also the script's check-in: its version, whether it can send from the site's address,
which steps went wrong in its last run (a short phrase each, addresses taken out), and the outreach counts. The
script reports its last 14 days; the site lays them over what it kept before and keeps 60, for Emails out. The health
answer shows `mailbox` (`on` once the key file is on the host, `last`, `ageMinutes`, `alias`, `problems`), the hourly
site check fails after two silent hours (or when replies can't leave from the site's address), and the morning summary
says when it last checked in.

**What is posted for a person's email,** and nothing else: the Gmail message and thread ids, the sender's name and
address (and the Reply-To), the subject, the date, the plain text (the first 8,000 characters, with quoted history
trimmed), attachment names, and the SPF, DKIM and DMARC results from the topmost `Authentication-Results` header,
the one Google adds (a sender can add look-alikes lower down, never above it).

**On the site** (`mail_store()`):

- Each request is signed: `X-PAS-Sign: t=<unix time>,n=<one-time value>,s=<HMAC-SHA256 over "<t>.<n>.<action>.<body>">`
  with the secret in `phillyafterschool-mailin.key` next to the public folder and in the script's properties. The
  site refuses anything unsigned, signed with another secret, more than five minutes old or new, or repeated (each
  one-time value is kept for a quarter hour), and shuts an address out for the hour after 30 refusals. Without the
  key file the mailbox answers "off".
- The message is stored sealed (AES-256-GCM, a key of its own derived from `secret.key`, the way a child's details are
  sealed), with a scrubbed copy sealed beside it: email addresses, phone numbers and the words of the sender's own name
  taken out. In clear, only what the host worked out: the sender's domain, whether DKIM passed for it, which listing's
  website shares that domain (a domain many organizations share, like a city's, is only flagged), whether the address
  belongs to an account and its role, whether the thread answers an outreach email, and the sender's token (as in the
  private queue). A settled message's text is dropped after 180 days; the row stays for the counts.
- The hold list (`mail_hold_reason()` in `src/server/mail.php`): text that addresses an AI or asks to skip a rule
  (marked suspicious), legal words, a safety complaint, a request for someone's data, a refund or payment dispute, a
  school district or City address, the press, and a sponsor, partner or advertising inquiry. A held email goes to the
  Needs-you page with a starting draft (editable at `/edit/emails/`); legal, safety and sponsor ones also go to the
  owner's phone at once. Everything else goes to the private queue as an `m…` item (see "The private queue" in
  `docs/listings.md`), where a run answers it.
- Replies are fixed templates filled in by the host, or the owner's own words from the Needs-you page. No sentence a
  run writes is ever sent.

**The outreach sender** (`sendOutreach()`, the same script). Off on the live site: with `"mail": { "outreach": "off" }`
in `site.config.json` (and when the key is missing) `outreach_copy` hands the script no wording, so it sends nothing
even with `OUTREACH_ON` set, and says "switched off on the site". `"outreach": "on"` brings it back as below. It reads the tabs named in `OUTREACH_TABS` of the sheet in
`OUTREACH_SHEET_ID`, starting with "Programs" in the claim-outreach sheet (`Programs=claim`), and sends each row its
next email from contact@ as plain text. The wording comes from the site (`action=outreach_copy`, editable at
`/edit/emails/`): the claim invite (day 0, and day 10; a row whose "Can they claim with this email?" starts with "Not"
gets the version that says to reply), "your school's page is live" (day 0 and day 7) and the camp sponsor invite (three
emails a week apart). The quarterly email with a listing's numbers waits for the numbers export (Phase 9).

- Only weekdays from 9 to 4, New York time, four a run. Caps: 30 a day to start, raised by 10 a week while bounces stay
  under 3% and opt-outs under 2% (with at least 20 sent that week), never above 150; 8% bounced or 5% opted out pauses
  it (`OUTREACH_PAUSED`), which the morning summary says until the owner clears it.
- Every email carries the opt-out line ("reply “stop”") and the postal address (`POSTAL_ADDRESS`, never a home); with
  no postal address nothing is sent. A short "stop" (or "unsubscribe", "remove us"…) in reply notes "Opted out" in
  "Reply / notes" and is never posted to the site; a bounce notes "Bounced"; any other reply is posted (marked as an
  answer to outreach) and notes "Replied". Any of the three stops the row's sequence.
- A row is written to only when its organization published the address ("Email found on" holds the page), its
  listing isn't claimed (the sheet's "Already claimed", or the site's own list of claimed listings), and nobody emailed
  it by hand ("Emailed on" filled with no step from the script). The script fills in "Emailed on", and keeps its own
  two columns, "Outreach step" ("1 of 2 · 2026-12-07") and "Outreach thread", which it adds at the end of the heading
  row the first time.

**Script properties** (Project Settings > Script properties): `MAIL_SECRET` (made by `makeSecret`), `STARTED` (set by
`setup`), and for outreach `OUTREACH_ON` (`yes`), `OUTREACH_SHEET_ID`, `OUTREACH_TABS`, `POSTAL_ADDRESS`,
`OUTREACH_SIGNATURE` (the name it signs with; the site's name if empty). `OUTREACH_CAP`, `OUTREACH_PAUSED` and the
counts are the script's own. `KEEP_IN_INBOX`: `no` files people's mail, suggestions, ideas, answer copies and the
summary out of the inbox; anything else, or nothing, keeps them in it. `SITE_URL` points it at another copy of the
site (the tests do).

**Setting it up,** signed in as the contact@ account:

1. Open script.google.com, New project, name it "Philly After School mailbox", paste `mail/Code.gs` over `Code.gs`, and
   save.
2. Run `makeSecret`. Copy the line it logs into a file named `phillyafterschool-mailin.key` next to the public folder
   on the host (beside `phillyafterschool-postmark.key`). **Never put it in this repository, in an issue or in a
   chat.** The file's name is covered by `.gitignore`.
3. Run `setup` and approve the permissions. It makes the labels and the 10-minute trigger, checks that the site takes
   the secret, and says whether replies can leave from contact@phillyafterschool.org. If not: Gmail > Settings >
   Accounts > "Send mail as", add the address, confirm it, and run `setup` again.
4. Optional, once: run `fileOldMail` (as often as it takes) to file the older notices, service mail and newsletters
   already in the inbox. It never touches mail a person wrote.
5. For outreach: share the sheet with the contact@ account (edit), set the outreach properties, and set `OUTREACH_ON`
   to `yes` once the wording has had its pass.

**Turning it off.** `KEEP_IN_INBOX` set to `no` stops keeping mail in the inbox (the labels stay). `stopOutreach`
(or `OUTREACH_ON` anything but `yes`) stops outreach. Deleting the trigger (Triggers
in the script's left bar) stops the script; the inbox is then as it was. Deleting `phillyafterschool-mailin.key` from
the host makes the site refuse the script (the hourly check stops looking at it, and the site's jobs go back to GitHub's
schedule).

**Limits.** A Workspace account gets 100,000 URL fetches and 1,500 email recipients a day from Apps Script, far above
this use; a run takes seconds, inside the six hours of trigger time a day.
