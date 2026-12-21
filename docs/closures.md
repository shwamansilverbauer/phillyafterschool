# School closings, late openings and early dismissals

## Closings at a glance

Step P8 of the master plan. The District removed every planned half day from the 2026-27 calendar, so the days that
catch parents out are the unplanned ones: snow and storm closings (since 2025 usually "operate virtually" days, which
leave the buildings shut), two-hour delays, heat dismissals at the schools without cooling, and a single building's
problem. When the School District of Philadelphia announces one on its own website, the site:

1. **notifies the owners** at once, with a way to take it back (`/edit/closures/`);
2. **shows it** on `/closures/` (the District's words, its link and the time, then which programs that serve a school
   are open) and in a strip at the top of each affected school's page;
3. **asks every claimed program** that serves an affected school "Are you open?", by email and notification, with three
   one-tap answers that show the moment they're given (the roll call);
4. **tells each family that asked** about an affected school, once, by email or by notification as the account takes
   its dates.

Two switches on `/edit/switches/`, one setting (`"closures"` in `data/switches.json`, a list), both off when built:

- **"The closings watch, for you only"** (`watch`): the watch reads the District's site and notifies the owners. Nothing
  is public and nobody else is told. This is the way to see it work through a snowfall before families rely on it.
- **"School closings for families and programs"** (`families`): everything above. It runs the watch too. A closing
  found while this was off is never sent later.

Code: `src/server/closures.php` (how the District's site is read, shared by the API and the owner's page), the
"school closings" section of `src/server/groups-api.php` (the watch's clock, events, sending, the emails and the routes),
`src/server/edit-closures.php` (`/edit/closures/`), and in `build.mjs` `CLOSURES`, `closuresPage()`,
`closuresAnswerPage()`, `closureStrip()` and `closureSlot()`. The tests are 62 to 65.

## What the watch reads

The most stable thing on the District's site is its own news feed, `https://www.philasd.org/wp-json/wp/v2/posts`
(WordPress's own format, the same whatever the site's look), and the District announces closings as news posts
("All Schools and Offices to Operate Virtually on Tuesday, February 24", "September 3 Early Dismissal Due to Extreme
Heat"). It reuses and retitles old posts (that heat notice was a May post edited in September), so the watch asks for
the ten most recently changed posts and looks at those changed in the last 36 hours. The settings are `"closures"` in
`site.config.json`: `source` (the feed), `page` (the District's "Inclement Weather and Emergency Protocol" page, linked
from `/closures/`), `windows` (the months, and the times in Philadelphia, it reads in) and `confirmMinutes`.

**Its window.** 4:30 am to 10:30 pm in every month but July. The District's protocol says a decision is announced by
8 pm the night before or 4:45 am the same day, but in 2026 it posted closings at 4:15 pm and 6:45 pm, and a single
building's problem can come mid-morning. One small request to the District every ten minutes in that window.

**Its ping.** The site's ten-minute job, `push_run`, which the mailbox script (`mail/Code.gs`) calls every ten minutes
and GitHub's `alerts.yml` every hour, calls the watch; so does `POST closures_watch`, which anyone may ask (it does
only what the watch would do anyway). It reads at most every four minutes, whoever asks.

**A post is read** (`cl_read()` in `src/server/closures.php`) by its title only, and narrowly, because a false alarm
reaches every parent who asked:

- **The kind**, from the title: `early` (an early dismissal), `delay` (a late opening), `remote` (classes online,
  buildings shut) or `closed`. Anything else is news, and ignored.
- **A title that also says schools reopen, stay open, are back to normal, or that a change is called off** is never an
  event on its own: it is left for the owner.
- **The day**: a date in the title ("Tuesday, February 24", checked against its weekday), then "today" or "tomorrow"
  (from the day the post last changed, in Philadelphia), then a weekday alone, then the first date at the start of the
  post. A weekday in the title that the post's first date disagrees with is left for the owner. A day gone by, more than
  six days ahead, on a weekend or a District day off (`data/days-off.json`) is set aside.
- **The schools**: a list in the post (the heat notices name each school) is matched to the site's schools by name,
  word for word after the common words ("School", "Elementary") are set aside, so "Nebinger, George W." is Nebinger and
  "Girard Academic Music Program" is GAMP, not Stephen Girard. With no list, "all schools" (in the title or near the top)
  means every school that goes by the District's calendar; and a title naming one school ("Masterman School to Dismiss
  Early") means that school. A post that names schools none of which is on the site is set aside. A post whose title
  says every school while its page lists some, or that names no school in any of those ways, is left for the owner.
- **Two reads.** A reading becomes an event only when the same kind, day, schools and words are there on a second read
  at least `confirmMinutes` (5) after the first, so with the ten-minute ping, about ten minutes after the District posts.
  A closing is never inferred from the weather, the news or another district.

**Which schools go by the District's calendar**: every school page with no `calendar` of its own whose name doesn't
say charter (`clDistrict()` in `build.mjs`). A charter keeps its own calendar and announces its own closings: during a
District-wide closing, its page and the closings page say to check with the school, and families can't ask to be told
about it. Reading a charter's own alerts isn't built.

**When it can't read.** The District's site answering with something that isn't a list of posts in that shape ("blind")
notifies the owners once for the whole stretch, and again when it can read again; no alert goes out meanwhile, and a
session fixes the reader. The site not answering at all ("down") notifies them once it has lasted three hours. A post
that looks like a closing but can't be placed notifies them once for each version of it ("A District post the
closings watch couldn't place"). A live event whose post the District changes to say something else notifies them once
("The District changed a post the site alerted families about"), so they can take it back.

## An event

Each event is a row of `closure_events`: the day, the kind, the schools (`["*"]` for every school that goes by the
District's calendar, or school ids), how many schools the post named, the District's own words (the post's title) and
link, when it was first seen and when it went out, and whether it was taken back. A post the District rewords for the
same day, the same schools and the same kind of change (a closing becoming an online day counts as the same) keeps
its first alert and takes the newest words; a different kind of change the same day (a late opening, then a closing)
is a new event and new alerts. An event shows until the end of its day.

**The owners are notified** of each one at once (`owner_push()`): what, when, where, how many families and programs
are being told, and a tap to `/edit/closures/`.

## The roll call

For a closing, an online day or an early dismissal (not a late opening, which leaves the afternoon as it was), every
manager of a claimed program that serves an affected school (onsite, pickup or nearby, as the listing names its
schools) and who hasn't stopped the emails about their listing gets one email, and a notification on their devices:
"Schools closed tomorrow. Is {program} open?". For each such program they hold it has three signed links, which open
`/closures/answer/` (a quiet page, out of search engines); the page asks once more, because mail scanners open links,
and takes one answer:

| The event | The three answers |
|---|---|
| A closing, or an online day | Open all day, Open normal hours, Closed |
| An early dismissal | Picking up at the early time, Open at the usual time, Closed |

The first answer for a program stands (a second is refused, "To change it, write to us"), and shows at once with its
time. The links run out the day after the event, and stop working once it is taken back. Answers are
`closure_answers`, by listing and never by account.

**A program's usual answers.** On `/managers/`, beside "Is there space?" (with `listingPage` on, step M3: in the "Days,
hours and price" part, after the listing's own fields; the space question is the last row of "What now?"), a claimed
program says what it usually does
"When schools close" (Closed, Open all day, Open normal hours, Decided each time) and "On an early dismissal" (We pick up
at the early time, We open at the usual time, Ask us). Fixed choices, so they show on the listing at once
(`closure_policy`; `POST closure_policy`). A program's own website can state them too: `closurePolicy` and
`earlyPolicy` in `data/programs.json` (see "Edit a listing" in `docs/listings.md`), written by a run with a quote like
any fact. The manager's answer wins over the website's. A program page shows them in its spotlight ("When schools
close"); until a program answers a day's roll call, the closings page shows its usual answer, labeled as usual.

## Families

**Asking.** "Tell me when {school} closes, opens late or dismisses early", with nothing ticked: on the new account's
dates screen (C1's), for the school just kept, and on the account page under the emails, for each school the account
keeps or follows that goes by the District's calendar (`POST closure_optin`, `closure_optins`). Ticking it clears a
"stop every email" the account had, as following does. Each account asks for itself: co-parents tick their own.

**Being told.** One message for each event, to each account that asked about a school it covers: by notification only,
for an account that takes its dates that way and has a device; otherwise by email, and by notification too when it has
a device; by notification only for an account that stopped every email. The email quotes the District, says when it
posted, links to the District's own post and to `/closures/?s=<school>`, and tells them to check the District before
counting on anything. `closure_sent` records each person before they are told, so two pings at once never tell anyone
twice; a message that reached nobody is tried again with the next ping. A family that asks while an event is live is
told about it.

**The closings page,** `/closures/`, public and in the sitemap: a school picker (the visitor's saved school first, or
`?s=`), the announcements for that school with the District's words, link and time, then the programs that serve it
under their answers, and "Haven't said yet" with each one's usual answer. With nothing announced, it lists what the
school's programs usually do. For a late opening it says afternoons usually stay as they are. Everything that changes
comes from `GET closures` (public, cached a minute: the events today and ahead, the answers, the managers' usual
answers; nothing about who).

**The strip** at the top of each school page (`closureStrip()`), filled from the same request: the kind and the day,
the District's words, its link and time, and "See which programs are open". For a charter during a District-wide
closing, that it keeps its own calendar and to check with the school.

## Taking it back

`/edit/closures/` (School closings, under Running the site; opens with Decide or Publish) shows the watch's state and
last read (what looked like a closing, what it couldn't place and why, what it set aside), and each closing found with
how many families and program managers were told and how many programs answered. **Take it back** (Publish) takes a
live closing off the closings page and every school page at once and sends each person it reached one correction by
email and notification ("Correction: ignore our alert about tomorrow"); the page starts the corrections at once, and
the next ping finishes any left.

**The dry run** (Publish): "Read the District's site now" reads the feed the way the watch does and shows what it would
do, saving nothing and telling nobody. "Send a test to my phone" sends one sample notification to your own devices only
(`POST closure_test`, any signed-in account, to itself). Before relying on it for the winter: run both from your phone,
then turn on the watch alone.

## The emails

Each is editable on `/edit/emails/`, under "School closings: …": what each kind of change is called, the alert to a
family, the roll call to a program's managers (sent with the managers' usual footer, which stops the emails about
their listing), and the correction. All go by the site's own mailer (Postmark), never the email list.

## Planned early dismissals

A school's own planned early dismissals (charters still have them) are entries in `data/school-dates.json` with
`"kind": "early"` and the dismissal `"time"` (`"12:30 pm"`), from the school's own calendar. They show as "Early
dismissal at 12:30 pm: Report card conferences" on the school page's "This week" and in the Sunday email, either switch
on or off. They aren't alerts.

## The tests

`62-api-closures.mjs` (the watch on saved copies of the District's posts: a normal day, a closing for every school, a
heat list naming some schools, a late opening, a post that can't be placed, a changed layout; two reads; the owner told
once; families told once by their chosen way; the roll call's links once each; off; the watch alone), `63-build-closures.mjs`
(the pages and the data checks, on and off), `64-edit-closures.mjs` (the owner's page: Take it back with its
corrections, the dry run, who may), `65-web-closures.mjs` (a browser: the strip, the answer page, the closings page,
the managers' usual answers, a parent's tick). The District's feed is stood in by files under `links/` in the stand-in
GitHub, and the closings' clock is set by `test_clock` (or the `X-PAS-Test-Clock` header), honoured only under the
tests' server, so they hold on any day, a winter break included.
