# Asks: a family asks a program for something

Three kinds, each with a switch of its own on `/edit/switches/`: pickup from the family's school ("Asks for pickup", right
below), and two about space (step C3, "Asks about space", at the end): to hear when a spot opens, and whether there's any.

## Asks for pickup

Phase 14, Part 1 of the plan in the project's `claude/sticky-plan.md`. A parent asks a program to pick up from their
school in one tap. The program's managers see how many families asked, school by school, and never who. When the program
adds the school, or answers, the family is told once. Asks at a listing nobody has claimed wait for Josh on
`/edit/requests/`, so they can go into the outreach sheet.

- **Turning it on.** "Asks for pickup" on `/edit/switches/` (see "Switches" in `docs/setup.md`), which keeps
  `"requests": ["pickup"]` in `data/switches.json`. Off (`pickup` not in the list, or no `"requests"` anywhere), and
  nothing about asks is built: no button, no row on the profile, no "Families asking" for managers, and every route below
  answers `off`. `"requestRules"` holds the numbers, each a whole number of 1 or more (the build stops on anything
  else): `open` (12), the most asks one household can have waiting; `tell` (3), the count at one school that sends a
  listing's managers one email; `others` (3), how many other households must have asked before an asker sees "You and 3
  other families have asked"; `spaceDays` (14), how old a program's answer about space can be and still
  end a date email's entry ("What a program says about space", below). A kind the build doesn't know yet (`"tax"`, say) is left
  off with a `Note:`. `"requestRules"` stays under `"groups"` in `site.config.json`. The tests run with asks on
  (`tests/lib/harness.mjs`); `34-build-requests.mjs` builds a copy with them off. Asks for pickup have been on in the live settings
  since December 6, 2026.
- **What it costs.** No new service. The emails to families go through Postmark, a few a day at most at today's size.
  Nothing new goes through Klaviyo.

### The button

- **Where.** On a program's page, in a band across the bottom of the spotlight, under the school labels (`askSlot()` in
  `build.mjs`, passed to `spotlight()` as its foot, with `id="ask-pickup"`). On a school's page, on the card of each program
  listed as nearby that school (`card()`), for that school. On the All programs page (`/programs/`), under the row of
  each program listed as near the school saved on the device (`askRowSlot()`, after the row's link and never inside it,
  with `data-ask-near`; the page carries one hidden `data-ask-host` element with what the accounts script needs). It
  follows the school picked in the page's "Showing what works for" (`keepSchool()` tells the page, `pas-school`), and
  hides with its row when a filter hides that. Never on a camp-only listing, and never for a school the program already
  picks up from or runs at: the slot carries those (`data-ask-serves`).
- **Which school.** The one saved on the device (`pas-my-school`). On a school's page it is that page's school, and the
  card's button hides for a family whose saved school is a different one. With no school saved, the program page's button
  reads "Ask for pickup from my school" and opens a list of the schools with a page (from `data/school-finder.json`);
  the school picked becomes the device's school too (`keepSchool()`).
- **One tap.** "Ask for pickup from Nebinger", and nothing to choose: a program that picks up from a school picks up
  every day, so the weekday buttons the first version had were taken out the same evening. Then "Asked on Dec 22 for
  pickup from Nebinger.", "You and 3 other families have asked." once `others` is
  reached, the program's answer when it has one, and "Stop". An ask the program answered "not this year" can be made
  again ("Ask again for pickup from Nebinger").
- **Signed out.** The tap opens the sign-in form in place, as Follow does, with `next` set to
  `r:pickup:<listing>:<school>`. `sign_in()` makes the ask when the
  sign-in finishes, on whichever device that is; a refusal (already asked, the limit) never stops the sign-in. The
  emailed link lands back on the program's page at `#ask-pickup` (`goNext()` in `groups.js`). A new account is then pointed to
  "Finish your account" for its name.
- **The code.** `src/site.js`, "asking a program for pickup". It paints from the same `marks` request the Follow box
  makes (`MK.once()`), which carries the household's asks while asks are on.

### What is kept

Table `requests` in the accounts database: `id, home, user_id, listing, kind, school, days, state, made, told`. One row
for each household (`home`, from `home_id()`, so two co-parents share one ask), listing, kind and school.

- `kind` is `pickup` (Part 1), `spot` or `space` (step C3, "Asks about space" below, for a program or a camp, with no
  school and no days); Part 5 adds `tax`. For pickup, `listing` is `p:<id>`: a pickup ask needs a
  program, a school from the site's own list, and a school the listing isn't `pickup` or `onsite` for (the build hands
  the server each listing's school links as `f.schools`, through `claimListings()`). `days` is `''`: the page no longer
  sends weekdays. The server still keeps weekdays from the list if a request sends them (`mon,wed`), and the few asks
  made with days on December 6, 2026 still show them to the family.
- `state` is `open`, `answered` (the listing now shows the school, or the program said "not this year", and the household
  was told; about space, the listing said, and the household was told) or `stopped` (the family took it back). `made` and `told` are New York days.
- A second ask for the same thing while one is open is refused (`already`). A stopped or answered one is asked again by
  updating its row. A household can have at most `open` asks waiting (`limit`), and an account can make 20 asks a day (`slow`).
- Choices only: nothing typed and nothing about a child. Deleting the home account deletes its asks; the account that
  asked is only noted (`user_id`, emptied if that account goes).
- Table `request_answers` holds a listing's fixed answer for one school: `listing, kind, school, answer, user_id, day`,
  with `answer` `looking` or `no`.

### For the manager

- `claim_out()` adds `requests` to each standing claim on a program: for each kind and school with open asks or an
  answer, how many households (`n`), the school's name, and the answer. Schools the listing already serves are left out.
- `/managers/`, the listing's Overview tab (with `listingPage` on, step M3: a part of its own, "Families asking", shown
  while anyone has asked, and the asks first under "What now?"), "Families asking": "Pickup from Nebinger: 4 families.", and three answers. "We pick up there now" switches to the Update tab (or "Days, hours and price") and
  picks the school in the listing's own pickup schools field, which publishes through the manager's own edit as it does
  today ("Program managers' own fields" in `docs/program-managers.md`). "We're looking into it" and "Not this year" save
  a fixed answer (`POST request_answer`); tapping the same one again takes it back. Only an account whose claim stands
  can answer.
- `request` is one of `HIT_KINDS`, counted by the server when an ask is made (never by a page, and not when it comes from
  one of the listing's own managers), so the 30-day numbers and the monthly email carry it, and a premium listing's
  months too. The tile reads "families asked about pickup".

### Telling the manager

All in `mgr_run()`, the morning job's emails to the people who run a listing ("Emails to program managers about their
listing" in `docs/program-managers.md`):

- The month's numbers gain "4 families asked about pickup" (`mgr_numbers()`).
- The one thing to do (`mgr_prompt()`) becomes "4 families asked about pickup from Nebinger" whenever any ask is open,
  ahead of the others.
- One email the first time a school reaches `tell` open asks for a listing, to everyone holding it that morning
  ("Families asking about pickup" on `/edit/emails/`). Remembered by listing, kind and school in `meta` `mgr_req`, so
  it goes once however many more ask. It says how many, never who.

### Telling the family

`requests_run()`, called from the morning job after the managers' emails (`POST push_run`, inside its morning window):

- An open pickup ask whose listing now shows the school as `pickup` or `onsite` (the published build) becomes
  `answered`, and the family is told "{Program} now picks up from {School}".
- A "not this year" answer closes the open asks made on or before its day: "{Program} says it can't add pickup from
  {School} this year." An ask made after it saw the answer on the page already, so it isn't emailed.
- "We're looking into it" is told once to each open ask made on or before it, and the ask stays open, so the family hears
  again if the school is added.
- Each is one email from `send_mail()` (Postmark), never Klaviyo, to the adult who asked, and one notification to their
  devices (`push_to_user()`). It names the program and the school, never a child, and links to the listing and to
  "What you've asked for". The wording is "Your ask was answered" on `/edit/emails/`. At most 300 a run; the rest go the
  next morning.

### Asks at listings nobody has claimed

`/edit/requests/` (`editRequestsPhp()` in `build.mjs`), beside `/edit/stats/` and behind the same sign-in (it opens with
the `listings` permission, or `decide`, which includes it; see "Site admins" in `docs/setup.md`): every listing
with open asks, claimed or not, newest first, by school, with the program's public contact address from the data and,
for an unclaimed one, a "Copy for the outreach sheet" button that copies one line ("3 families at Nebinger have asked
whether you pick up there"). Nobody who asked is named. It sends nothing. The morning summary's "Waiting for you" gains a
line when asks wait at unclaimed listings, linking there. When Phase 9 builds its export for the outreach sheet, the
asks become a column of it.

### The new account's dates screen

After "Finish your account" keeps a school, one more screen (`firstFollow()` in `groups.js`):
"Want Nebinger's dates by email? Sign-up dates and days off, about two emails a month." (and, with `"newAtSchool"` on, "once a
month what's new there": "New at your school" in `docs/emails.md`) with "Yes, email me" (a follow of
`s:<school>`) and "Not now", and under them an unticked box for the Sunday email (`w:<school>`). Nothing is ticked, and
it is asked once: the step before it only shows to an account with no name yet. An account made with Google already has
its name, so it skips "Finish your account" and this screen with it. It had a switch until step W3b, and is a part of
signing up now.

### Counting

- Tally keys: `request` (asks made), `request_stop`, `request_answer` (managers' answers), `request_told` (families told),
  `mgr_request` (three-ask emails). Rows on `/edit/stats/`.
- Tiles on `/edit/stats/`: asks waiting (households, listings, and how many of those listings nobody has claimed), asks
  answered (and stopped), and the share of accounts that follow something, the first of the two numbers that say whether
  families come back.
- Analytics: `pas_request` (request_kind, step: `asked`, `stopped` or `signin`, program_type), never the school or the
  listing ("Analytics" in `docs/search-and-analytics.md`). The managers page's `pas_claim` gains the steps `ask_looking`,
  `ask_no`, `ask_answer_cleared` and `ask_pickup_now`.

### The routes

| Route | Who | What |
|---|---|---|
| `POST request_add` | signed in | `kind`, `listing`, `school` (and `days`, which the page no longer sends): makes the ask; answers with it and the household's asks |
| `POST request_stop` | signed in | `kind`, `listing`, `school`: stops the household's ask (or clears an answered one) |
| `POST request_answer` | a listing's manager | `listing`, `kind`, `school`, `answer` (`looking`, `no`, or `''` to take it back) |
| `GET marks`, `GET profile` | signed in | carry `requests`, the household's open and answered asks |
| `GET claims` | a manager | each claim carries `requests`, the counts by school |

The privacy page says what an ask keeps: the account, the program, the school and the days, and nothing about a child.

## Asks about space

Step C3 of the master plan (tab 4 of `claude/sticky-plan.md`). A listing's managers can say "Spots open", "Waitlist" or
"Full" ("Is there space" in `docs/program-managers.md`). A family can ask to hear about it, a program's or a camp's:

- **"Tell me when a spot opens"** (`spot`) on one that says Waitlist or Full. The family is told once, when its manager
  says Spots open.
- **"Ask about space"** (`space`) on one that hasn't said, or whose answer ran out, claimed or not. The family is told
  once, whichever of the three its manager says.

Two switches, "Tell me when a spot opens" (`"requests"` holding `spot`) and "Ask about space" (`space`). Both off, the
public pages are as they were and every route answers as if it weren't there. What the two share is there with either
on (`SPOTS` in `build.mjs`, `spots_on()` in the API): the managers' count, the email before an answer runs out, "Has
space", and the program's word in the date emails. Free for every program. The site never guesses at space: everything
here goes by the one answer a manager gave, and there is one answer for a listing, not one for each class.

### The button

`spotSlot()` in `build.mjs`: under the pickup ask at the foot of a program page's spotlight and of a camp page's
(`#ask-spot`), and in a tied camp's facts on its program's page. A school page's card has "Tell me when a spot opens"
alone, so a page where few programs have said isn't a page of the same button. Each slot is empty and hidden until the
public `claimed` answer says what the listing says now (`pasSpots()` in `src/site.js`), and stays hidden at one that
says it has spots. One tap asks; then "Asked on Dec 25 to hear when a spot opens.", how many others have asked once
`others` is reached, and "Stop". At a listing nobody has claimed the button says an answer can take a while. Signed out,
the sign-in opens in place, with `next` `r:spot:<listing>` or `r:space:<listing>`; if the listing has said since, the
sign-in still finishes and the page says what it says.

### What is kept, and the limits

A row of `requests` with `school` and `days` empty. The `open` limit (12) and the 20 a day are shared with asks for pickup.
Not refused for a listing the family's own account holds. `told` stays when an ask is made again: it is what keeps a
household to one message a day about a listing. An ask about space isn't counted in the listing's `request` number,
which is pickup's.

### Telling the family

`spots_run()`, every ten minutes with the queue (`push_run`), between 7 am and 10 pm:

- It looks at what each listing says now, never at the change: an answer ten minutes old or more (`SPOT_TELL_WAIT`, so a
  wrong tap can be put right first) settles the asks it answers. `spot` is settled by Spots open, `space` by any of the
  three. Settled, the ask is `answered` and isn't told again while open stays open.
- **One message for each household.** An email from the site's own mailer to the adult who asked, or one notification
  to an account that chose notifications in place of emails (the email after all if no device takes it). Never both.
- **Once a day at most** for one listing and one household, whichever way it asked: a listing that fills and opens twice
  in a day tells again the next morning, if the answer still stands then.
- It gives the program's own word, the day it was said, and "check with it before you count on one". The two emails, "A
  spot opened" and "An answer about space", are on `/edit/emails/`. If a message can't be sent, the ask goes back to
  open and the next run tries again. At most 60 households a run.

### For the manager

- `claim_out()` adds `spots` to a standing claim, a camp's too: `spot`, `space` and `n`, how many households (one that asked
  both ways counts once in `n`). Never who.
- "Families asking" on the managers page starts with "About space: 3 families." and a button to the space question. The
  count in the side menu, and the part's line on a phone, add it to the asks for pickup.
- "What now?" has it second (`mgr_next()`, `spots`, after `asks`) until the listing says Spots open, and so do the monthly
  email's one thing and its numbers ("3 families waiting to hear about a spot"). After a manager answers, the page says
  how many families are about to be told.
- **"Is there still space?"** Five days before an answer comes down (`SPACE_AGAIN`), the morning job emails everyone who
  holds the listing, once for that answer: what they said and when, the day it comes down, how many families are waiting,
  and three links, Spots open, Waitlist and Full (`space_again()`). Several listings running out go in one email. It
  follows the "emails about your listing" choice.
- **The links** go to `/managers/space/`, a quiet page out of search engines, which asks once more with the tapped answer
  first: mail scanners open links, so opening one changes nothing. No sign-in. Each is signed for one listing, the answer
  it is about and the account it was sent to (`space_token()`), so it can't change another listing, stops working once an
  answer is given (by a link or on the page) or the claim goes, and lasts seven days (`SPACE_LINK_DAYS`).

### "Has space"

On a school's page, a "Space" row joins the filters once a program on it says Spots open, with "Has space (3)". It goes
by the program's answer in the last 30 days and nothing else, and `?space=open` in the address picks it. Nothing changes
the order of the list.

### What a program says about space, in the emails that already go

While either switch is on, an entry in the date emails that names a listing ends with what it said, if that is `spaceDays` (14)
old or less: "Spots open, said Dec 3." An entry about several listings (a day off's camps, a Sunday email's day with more
than one thing in it) names each: "Philly Art Center: Spots open, said Dec 3." A listing that hasn't said, or said it
longer ago, adds nothing. Not on an event's entry. The build puts the listings on each entry (`space` in
`data/alerts.json`) and the words in the feed (`space.words`, from "What a program says about space" on
`/edit/emails/`); the answer is read as the email goes, by `withSpace()` in `scripts/send-alerts.mjs` for Klaviyo's emails
and `push_space()` in the API for the notifications and "Tomorrow morning" on Emails out. The two follow one rule. Klaviyo's
template doesn't change.

### For the team

- `/edit/requests/`: asks about space at a program or a camp, under the listing's asks for pickup, with the line to copy for
  an unclaimed one ("3 families have asked whether you have space").
- `/edit/listings/`: the "asking" count, the CSV and a listing's own page include them, camps too. The admin home's and
  the morning summary's counts of asks at unclaimed listings take in every kind that is on.
- `/edit/stats/`: a tile (families waiting to hear about space, by kind, at how many listings) and the tally rows
  `spot_ask`, `space_ask`, `spot_told`, `spot_got` ("Got a spot"), `spot_stop`, `space_again` (reminder emails) and
  `space_link` (answers given from one).
- Analytics: `pas_request` with `request_kind` `spot` or `space`, and `pas_filter` with `filter_type` `space`. The managers
  page's `pas_claim` gains `now_spots` and `ask_space`.

### The routes

| Route | Who | What |
|---|---|---|
| `POST request_add` | signed in | `kind` `spot` or `space`, and `listing`. `said` when the listing has already answered it |
| `POST request_stop` | signed in | the same, and `got: true` from "Got a spot" on the profile |
| `GET space_answer` | anyone with a link | `t`, `l`: the listing, what it says now, how many wait, the three answers. Changes nothing |
| `POST space_answer` | anyone with a link | `t`, `listing`, `answer`: sets it, as `space_set` does |

The tests: `101-build-spots.mjs` (each switch by itself, and both off), `102-api-spots.mjs` and `103-web-spots.mjs`.
