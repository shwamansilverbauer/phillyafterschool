# Program managers, premium listings and reviews

## The managers page, opening on the listing (step M3)

With the switch `listingPage` on (`/edit/switches/`, `data/switches.json`; off when built, and M4 uses the same one), a
manager's way in and their page are about their listing, whether or not they pay. Off, everything below is as it was:
the tabs on each listing's box, the Premium tab, the strip of account tabs and the menu's "Go premium". Nothing anyone
could do is gone, and nobody gains or loses anything: the same tools move to new places, with the same rules. With a
second switch, `listingFrame`, the same parts sit in a frame with a side menu, one open at a time: "The managers page in a
frame of its own (step M5)", below.

- **The menu's button** (`navRole()` in `site.js`, from the mark `data-lp` the build puts on the menu's account button).
  A manager with a listing gets a yellow "Your listing" ("Your listings" for more than one, from `me.claims`, kept on
  the device as `pas-claims`), and one with no claim yet "Claim your listing", all three to `/managers/`. "Go premium"
  leaves the menu. A manager who is also a parent gets it beside Parent Portal, which becomes a plain button so the bar
  has one yellow one, and keeps Kids' Playground. On a phone the button sits in the bar beside Menu (`.nav-lp-bar`) and
  isn't repeated in the opened menu; Parent Portal stays the first thing there. On a narrow phone Menu shows its three
  lines alone, its name kept for screen readers, so the bar stays on one line. A parent's menu doesn't change.
- **The account's tabs** (`acctStrip()` in `groups.js`). On `/managers/` the strip goes for someone with a listing; "Signed
  in as" and Sign out are in the page's foot. Elsewhere the tab to the listing says "Your listing" ("Your listings"),
  first for a manager with no kids or plans and still last for a parent.
- **One listing at a time.** The page's heading is the listing's name, with "Claimed by you" (or where the claim
  stands) and "See your public page". Someone with several listings sees their names as buttons under it; the last one
  opened is kept on the device (`pas-lp-open`), and a name with something waiting has a dot, with words a screen reader
  says. An update waiting for the manager's yes (step M1) stays above everything.
- **"What now?"** Up to three things that need the manager, then "Is there space right now?" as the last row, always
  there, with its three answers and "Don't show" (it says when the last answer ran out). The server makes the list,
  `mgr_next()` in the API, in the master plan's one order: families asking about pickup; families waiting to hear about
  space, until the listing says Spots open (step C3, while a switch for those asks is on); (C4's line, once built); an event to post, while events are on and nothing is coming up; then the lines the monthly email has had (no
  answer about space, no sign-up date to come, no review yet, and "Something new this term?", which always matches and
  the page leaves out). `claim_out()` sends it as `next`, with `spaceOut` (when the space answer ran out), while the
  switch is on. The monthly email's one thing (`mgr_prompt()`) is the first thing in the same list it has words for, so
  its text hasn't changed: "Post your first event" is on the page and not in the email until step B4. Each thing is a
  sentence, a hint and one button that opens the exact field with the cursor in it. Nothing waiting: "You're all set.
  Nothing needs you right now." Nothing in it sells premium.
- **Parts in place of tabs**, in this order, each shown only when it has something in it: Families asking (a program,
  while anyone has asked: the counts by school and the answers, from the Overview tab); Your events (while events are
  on: `eventTools()`); Photos and words (a premium listing's photos, logo, words, offer, social links, Instagram posts
  and Kids' Playground pin; the single photo while `photos` is set); Days, hours and price (`fieldsForm()`, step M2's
  forms, "When schools close", "Send an update" and "What you've sent"); Who's looking (the 30 days and the daily bars,
  and a premium listing's months and schools); Spread the word (with the share kit on, the line for families first; then
  the review link and message, the badge, the flyer, the Sponsored tile); and the foot (how premium is billed with "Manage billing",
  "Email me about my listing", "Claim another listing", "How claiming works", "Give up this claim", "Signed in as" and
  Sign out). A camp has no Families asking and no "When schools close", as before. `lpFinish()` in `groups.js` puts the
  parts together; `claimItem()` fills the same boxes for both layouts.
- **On a computer** the parts are open cards in one column, and "Send an update" opens inside its card from its button.
  **On a phone** (under 760 pixels) each part after "What now?" is a row with its name and where it stands ("Your
  events: none yet", "Who's looking: opened 212 times in 30 days") that opens in place.
- **Links to a part.** `/managers/?l=<listing>#dates` opens that listing and that part; `#events`, `#asking`, `#space`,
  `#photos`, `#numbers`, `#share`, `#premium`, `#now` and `#foot` work the same, and a change of `#…` on the open page
  too. Everything that used to click a tab to get somewhere ("We pick up there now", "Not quite" on a reading, the event
  form's link to the listing's own fields) calls one helper, `goPart()`, which works in both layouts, and their words
  stop saying "tab" while the switch is on.
- **Counted** as before (`docs/search-and-analytics.md`): opening a part sends the `pas_claim` step its tab sent
  (`tab_update` for Days, hours and price, and so on), and a "What now?" button `now_<id>`. Nothing about which listing.
- **Tests** read a part through `openPart()` in `tests/lib/managers.mjs`, which works in every layout; `lpOff()` there
  turns the page off for one browser.

### Premium inside the page (step M4)

With the same switch on, premium is shown inside the listing's page in place of a Premium part or tab, and only to a
manager whose listing isn't premium, while premium is open to everyone (the page's `data-pm-from`) or the program is
free for families. Nothing about what premium includes, its price or how it is paid for changes, and nothing here is in
"What now?". The code is in `groups.js`, after `lpBand()`: `lpSpots()`, `lpLook()`, `lpCard()` and `lpBack()`.

- **The spots.** In each part premium would extend, last in the part, one quiet dashed box with a "With premium" tag,
  one sentence and "See how it looks": Your events ("Post up to 10 at once.", and while the free one is up "Your next
  free one opens up January 10", the day after its own date, when it stops counting); Photos and words (four labeled
  blanks: up to 6 photos, your logo, your own words, an offer line); Who's looking ("See which schools those families
  come from, and how each month compares."); Spread the word ("A flyer to print, and a tile on the Sponsored page from
  May to December", January to April for a camp, while the Sponsored page is on). No price, no yellow, nothing that
  moves. The line a listing at its one free event sees under Your events no longer says what premium adds there, since
  the spot does. A free program's spots leave out the ten events and the Sponsored tile, which its no-charge premium
  doesn't come with. Photos and words and Spread the word show for their spot alone when nothing else is in them;
  Who's looking's spot needs its numbers there. The spots are written from the master plan's table "Free, claimed,
  premium": a step that adds to premium adds to its spot, and one line to the list `premiumTease()` and step M6's item
  both draw (`PM_GETS`, below).
- **"How families see you."** The listing as a family sees it, beside the parts on a computer (`.lp-side`, which stays
  in view as the page scrolls) and right after "What now?" on a phone (an item of the side menu in step M5's frame),
  with "Only you see this." Two choices, Now and
  With premium, starting on Now. Now: the name, what it is (the listing's own first sentence), its grades or a camp's
  ages, its next event, and its days (a camp's weeks), hours and price, each "Not posted yet" when it isn't. With
  premium: the same, with labeled blanks for photos, the logo, an offer line, its own words and the question button. It
  never shows words, photos, offers or reviews the manager or the site didn't supply. The facts come with each claim as
  `look` (`listing_look()` in the API, from what the build gives the API: `k`, the listing's own first sentence, and
  `dl`, a program's days as its page says them, both only while the switch is on). A spot's "See how it looks", and a
  link to `#premium`, turn it to With premium and put the cursor on that choice; `#look` opens it as it is. (With step
  M6's switch on, `#premium` opens "What you get with premium" instead.)
- **The price and the button** (`lpBuy()`), under the preview and only on With premium, the one place on the page with a
  price until step M6's item, which has it too:
  "This, plus up to 10 events and month-by-month numbers, is $19 a month or $190 a year." (the numbers from
  `premiumPrice`: the page's `data-pm-from` and `data-pm-year`), "Turn on premium", and "Your place in every list stays
  the same either way." The button opens the sign-up box that exists (`/premium/?l=<listing>#signup`), with that
  listing first; signed up and not paid yet, it says "Finish signing up". No payment code changed. A free program sees
  "Your program is free for families, so premium is free for you too" and "Turn premium on, at no charge"
  (`premium_free`, as before), with no price.
- **A premium listing** has no spots, no choice and no price: its tools are in the parts, and the preview is its real
  listing (its photos, logo, offer line and words as they show, and the question button).
- **"Hide the premium extras on this page"**, under the preview, takes away the spots, With premium and the price, and
  leaves the listing as families see it. It is one column on the account (`users.spots_off`; `POST spots_hide` with
  `off` true or false; sent back as `spotsOff` with `GET claims` while the switch is on), so it holds on every device,
  and it goes with the account. "See what premium adds", one plain line at the foot, brings them back.
- **What goes**, while the switch is on: the Premium part. `/premium/` stays as it is, for people who haven't claimed,
  for the details and for signing up, and so do the panel on the managers page for someone who hasn't claimed and the
  monthly email's last line. With the switch off, the Premium tab and `premiumTease()` are as they were.
- **Counted** (`docs/search-and-analytics.md`): `pas_claim` steps `spot_<part>` ("See how it looks" in a spot:
  `spot_events`, `spot_photos`, `spot_numbers`, `spot_share`), `preview_premium` (With premium), `premium_open` ("Turn on
  premium", "Finish signing up", or a free program's button) and `premium_hide`. They use the step field Tag Manager
  already sends.
- **Tests:** 80 (the site's side) and 81 (a browser).

### The managers page in a frame of its own (step M5)

With the switch `listingFrame` on as well (`/edit/switches/`; off when built, and it does nothing while `listingPage` is
off), `/managers/` becomes a place of its own for someone with a listing, the way `/edit/` is for the team: a bar across
the top, a menu down the side in groups, and one part of the listing open beside it. The parts, what is in them, the
spots, the preview, the price, every permission and every email are steps M3's and M4's, unchanged. Off, the page is the
one column described above.

- **The same address.** The frame is drawn by `groups.js` on `/managers/` (`lfFrame()`, `lfFinish()` and the rest, after
  `lpBand()`), from the mark `data-frame` the build puts on the page's box (`LISTING_FRAME` in `build.mjs`). So every
  link already sent in an email opens the same thing, and the page keeps counting its steps, which a new signed-in page,
  a quiet one, couldn't.
- **Who gets it.** Someone signed in with a claim that stands. Signed out, with no claim, or with claims that only wait
  or were declined, `/managers/` is the public page (or the claim's own page), as before. While the owner edits the
  site's wording (`pas-edit`) there is no frame either, since that needs the page's own words.
- **No flash of the public menu.** A few lines in the page's head (`listingFrameHead()`) read what the device already
  knows (`pas-in`, `pas-role`, `pas-claims`, and `pas-lf`, which is `0` while none of the account's claims stands)
  before anything is drawn, and put `mf` on the page, which hides the public menu, the band and the footer. Until the
  site has answered, the bar shows with "Opening your listing…". If the script never arrives, the public page shows. A
  first visit on a new device starts public and changes once the site has answered.
- **Nothing of the public site in it.** The strip above the menu, the menu, the band and the footer are taken out of the
  page, not only hidden, so a keyboard and a screen reader never land in them. Signing out, or giving up the last claim,
  puts each back where it was.
- **The top bar.** The site's mark and "Your listing" ("Your listings" for several), which opens "What now?"; "See your
  public page"; "View the site"; Parent Portal, for a manager who is also a parent; and Sign out. On a narrow phone Sign
  out sits beside Menu, so the bar keeps to two lines.
- **The side menu** (`LF_GROUPS`), with the open item marked (`aria-current="page"`). An item with nothing in it for the
  listing, and a group with no items, isn't shown. A step that adds a part gives it a group there.

  | Group | Items | What it is |
  |---|---|---|
  | (no heading, first) | What now? | "What now?", with the space question as its last row |
  | Your listing | How families see you | The preview, with Now and With premium, the price and the button (step M4) |
  | | Days, hours and price; Photos and words; Your events | The parts of those names |
  | Families | Families asking; Who's looking | The parts of those names |
  | Spread the word | Spread the word | The part of that name, with the Sponsored tile |
  | Your account | Billing and your claim | The foot: billing, the emails about the listing, claiming another, how claiming works, giving the claim up |

  Beside a name is a yellow count where families are waiting (Families asking), or where the part stands in a few words,
  from the lines a phone's rows had (`LP_SAY`). There is no line for premium: it shows as a spot beside what it extends,
  and under the preview. (Step M6, below, adds one, last, under a heading of its own.)
- **Several listings.** Their names are at the top of the side menu, one open at a time, with the dot on a name that has
  something waiting. Picking one opens its "What now?". The last one opened is kept as before (`pas-lp-open`).
- **One part open at a time,** "What now?" first. The others stay in the page, hidden, so something half typed is still
  there after a look at another part. An item opened goes into the address (`#dates`), so a reload and the browser's Back
  come back to it, and the cursor goes to its heading. An update waiting for the manager's yes stays above whichever is
  open.
- **"How families see you" is an item,** not a column beside the parts. A spot's "See how it looks" opens it, turned to
  With premium. "Hide the premium extras on this page" takes the spots and that choice away, and the item stays, showing
  the listing as it is; "See what premium adds" is under Billing and your claim.
- **On a phone** (under 900 pixels, as in the admin) the side menu is behind "Menu" in the bar. "What now?" has the list
  of parts under it, each with where it stands. A part opens as the page, with "Back to What now?" above it.
- **Links.** Everything under "Links to a part" above opens the same thing, as an item, and in the frame `#dates` works
  without `?l=` too. `goPart()` knows the frame, so every "What now?" button, "Not quite" and "We pick up there now"
  still land in their fields.
- **The look** is the admin's frame: one set of rules, `src/frame.css`, that both load, so the two don't drift (see "The
  admin's own frame" in `docs/setup.md`). Only the last part of that file is this page's.
- **Counted.** Opening an item sends the step its part sends on a phone (`docs/search-and-analytics.md`), once each time
  it is opened. "What now?", "How families see you" and "Billing and your claim" send none, as before. On a computer the
  parts used to be open without a tap, so their steps rise there once the frame is on.
- **Tests:** 84 (the build) and 85 (a browser, with step M6 off). `openPart()` in `tests/lib/managers.mjs` opens a part
  in all three layouts; `frameOff()` and `column()` there turn the frame off for one browser, and `lpOff()` both.

### "Get premium", and what premium includes (step M6)

With the switch `premiumCta` on as well (`/edit/switches/`; off when built, and it does nothing while `listingFrame` is
off), the frame has one button for premium and one place that lists everything premium includes. What premium includes,
its price, how it is paid for, the spots, the preview and every email stay as they are. Off, the frame is as step M5
built it. The build puts the mark `data-pm-cta` on the page's box (`PREMIUM_CTA` in `build.mjs`), and `groups.js` goes by
it (`LC`).

- **The button,** "Get premium", in the top bar, yellow: the frame's one yellow button (`lfBar()`). It follows the listing
  that is open, and is there from every part, on a phone too. It shows on the spots' own conditions: a claim that stands
  on a listing that isn't premium, while premium is open to everyone or the program is free for families, and while the
  account hasn't hidden the extras. A listing signed up and not paid yet has "Finish signing up" there, to the sign-up
  box (`/premium/?l=<listing>#signup`). A premium listing has no button. On a phone 480 pixels wide or less the bar shows
  the site's mark without "Your listing" beside it while the button is there, its name kept for screen readers, so the bar
  keeps to two lines.
- **What it opens** is an item in the frame, "What you get with premium" (`pmAll()`), last in the side menu under a
  heading of its own, "Premium". Its address is `#premium`, with `?l=` and without; "See how it looks" in a spot still
  opens the preview. In order: one sentence (premium is the extras, and the listing stays free); the list; the price
  ("$19 a month or $190 a year.", from `premiumPrice`), "Turn on premium" or "Finish signing up", and "Your place in every
  list stays the same either way."; and "See how it looks on your listing", which opens the preview turned to With premium.
- **The list** is `PM_GETS` in `groups.js`, written from the master plan's table "Free, claimed, premium": each line is a
  few words, the part it lives in, and which listings have it. The whole line is the link to its part. The old Premium
  tab (`premiumTease()`) draws the same list, so **a step that adds something to premium adds one line there**. Two
  lines are the item's alone (`tab: false`), so the old tab lists the eight things it always has: a tile on the Sponsored
  page (January to April for a camp, May to December for a program, while that page is on) and up to 10 events at once
  (while events are on; "and bringing them in from a page or a sheet" while `eventsImport` is). Step B4 puts events on the
  old tab, `/premium/` and `CLAIM_GETS`.
- **A program free for families** has the same item with no price: "Your program is free for families, so premium is free
  for you too" and "Turn premium on, at no charge" (`premium_free`). Its list leaves out the tile and the ten events.
- **A premium listing** has the item as "Your premium": the same list as what it has, with no price and no button. Each
  line opens the part at the tool itself, with the cursor on its heading (`data-pm-tool`). A listing without the tile or
  the ten events (a free program's no-charge premium, or one made premium by hand without "Events: up to 10") doesn't
  have those lines.
- **Hide.** "Hide the premium extras on this page", still the one link, under the preview, takes the button and the item
  away with the spots, and "See what premium adds" brings them back. "Your premium" isn't an extra, so it stays. While
  they are hidden a link to `#premium` opens "What now?".
- **Never in "What now?",** which still sells nothing. On a phone the item is the last row of the list of parts under it.
- **Counted** (`docs/search-and-analytics.md`): `premium_cta` when the button is pressed, `tab_premium` when the item
  opens (the step the old Premium tab sent; "Your premium" sends it too), and `premium_open` on "Turn on premium",
  "Finish signing up" (the bar's as well) and a free program's button.
- **Tests:** 88 (the build) and 89 (a browser). `plainFrame()` in `tests/lib/managers.mjs` opens a browser with it off.

## Your listing this month

A manager who has claimed a listing sees its numbers on `/managers/`: how many times it was opened, clicks to sign up,
clicks to its website, times it was put on a family's plan, and people who asked for its emails, for the last 30 days
(and the 30 before, once counting has run that long), with page views day by day.

- **What is kept.** One row per listing, kind and day in the `hits` table: `view`, `signup`, `site`, `plan`, `email`,
  and two the server counts itself, `ask` (a question sent through a premium listing) and `request` (a family asking for
  pickup, Phase 14) (`HIT_KINDS`). A number, and nothing about who. Rows older than 400 days are deleted.
- **How it is counted.** `hit()` in `site.js` posts the listing and the kind to `groups/api.php?action=hit`: a view when a
  program's or camp's own page is opened (once per tab, via `sessionStorage`), `signup` and `site` when a register,
  camp or website link is followed from its page or its card, `plan` when it is added to a week, a day off or a summer
  week, and `email` when someone signs up for its emails. Nothing else goes with it.
- **What is left out.** A browser driven by a script, the owner while editing, and a listing's own manager while signed
  in. More than `HITS_AN_HOUR` counts from one internet address in an hour are dropped; for that the server keeps a
  keyed hash of the address in the `throttle` table for up to two days, as it already does for sign-in attempts.
- **Who sees it.** `claim_out()` adds `stats` to each claim the signed-in account holds. `/edit/stats/` lists the 40
  most-opened listings for the owner. There is no public view.
- **Families asking** (Phase 14, while asks are on; `docs/requests.md`). The Overview tab (with `listingPage` on, a part
  of its own, "Families asking") also shows how many families
  asked whether the program picks up from their school, school by school ("Pickup from Nebinger: 4 families."), never
  who, with three answers: "We pick up there now" (the listing's own pickup schools field, on the Update tab), "We're
  looking into it" and "Not this year". The families are told what it answers. Counts are free for every claimed
  listing; a premium listing also sees them month by month. A tile counts "families asked
  about pickup" in the 30 days.
- The preview copy counts nothing.

## Program managers' own fields

Since November 25, 2026 a manager sets a listing's days, hours, price, grades and the schools it picks up from in its
listing tools on `/managers/` ("Days, hours and price", above the free-text "Send an update"). Days are Monday to Friday
boxes, hours a start (or "Starts at school dismissal") and an end time (written as "Dismissal to 6:00 pm" or "3:00 pm to
6:00 pm", the end also as `pickupBy`), the price one line (no links, emails or phone numbers), grades the youngest and
oldest, and pickup schools picked from the site's schools (adding only: a school leaves a listing through Josh). Only
what changed is sent (`listing_fields` in `src/server/groups-api.php`, at most 6 a day).

- **From a claim made with an address at the program's own website** (`claim_by_domain`: not by code, not one Josh
  approved by hand), the site writes the change into `data/programs.json` on a branch of its own,
  `manager-edit-<listing>-<edit>`, through the GitHub key: the fields, a `told` entry ("by" "program manager", "how"
  "from its listing tools", the fields it covers, what they set in their words), and it takes what it covers out of
  `notPosted`. A pickup school gets a link with the note "The program itself says it picks up here." It writes
  `evidence/<branch>.json` (one item of kind `told` with the edit's id) and opens a pull request. The autopilot gate
  confirms the edit with the site (`told_check`, see "What the gate checks" in `docs/listings.md`) and then needs no
  quote; with the switch `on` it publishes at the next hourly merge, in `shadow` Josh merges it. The edit is also a
  queue item waiting on that pull request (`e<id>`, run `listing-tools`), so the manager gets "Your update is live" once
  it's merged and published, and Josh gets an email when it's sent. Nothing a manager typed is in the pull request
  except the values they set, and no one's name or address.
- **From any other claim**, a price the text rules catch (other than a link or contact details, which are refused), or
  with `"managerFields": "review"` under `"groups"` in `site.config.json`: the edit goes to the private queue as a
  proposal, like a free-text update, and the queue run reads it into fields (below). The same happens if the pull
  request can't be made (no key on the host, GitHub refusing).
- The program's own word wins after that: the monthly check never changes a field a `told` entry covers, and asks the
  managers once after 120 days whether it still holds.

### A written update, read back to the manager (step M1)

"Send an update" is free text: four boxes (dates, cost, days and hours, anything else) and a link, kept in the `edits`
table. It goes to the private queue as a proposal (`e<id>`). The queue run reads the provider's site first, as for any
update: a change the site states goes into its own pull request with a quote. For the rest it writes a **reading**:
each field the update covers, in the field's own shape, with the value the listing has and the value the update gives
(`readings/<run>.json` in the ops repository; the shapes are under READINGS in [`runs/queue-run.md`](runs/queue-run.md)
and `RB_FIELDS` in `src/server/readback.php`). It never adds to what the manager said. What no field holds (a question,
a complaint, a new website) is left out, and the run answers the item "held" with the reason `unplaced`.

- **What a reading may set.** On a program: `days`, `hours`, `pickupBy`, `cost`, `grades`, the `weekend` block's
  `days`, `times`, `summary`, `term` and `cost`, `register.dates` (each with its `kind`), `register.url`,
  `register.nextTerm` and `daysOff.dates`. On a camp (`data/camps.json`): `weeks`, `runs`, `skips`, `hours`,
  `extended`, `cost`, `weekly`, `signup`, `dates`, `registerUrl` and `season`. Never a website, phone, email, address,
  name or id: a record for one is kept aside and shown to Josh, and never written by Apply.
- **The site's checks.** `push_run` reads each readings file once into the `edit_readings` table, and checks every
  value the way the listing tools' values are checked (`rb_clean`): its shape, the text rules (`content_text_holds`; a
  value they catch is left out), a sign-up link on the listing's own website or a host in `signupHosts`
  (`scripts/gate.config.json`), and no sign-up date already gone. Nothing a manager wrote reaches the repository but
  the values: the `told` entry's `says` is the confirmed values in the site's words ("Weekend term: Spring 2027: …"),
  never the update's free text, which can hold a name or a phone number.
- **The manager confirms.** With the switch `readBack` on (`/edit/switches/`), the manager who sent it gets one email
  (`readback_mail`, "Read back: check how we read your update" on `/edit/emails/`): each field before and after, and
  "That's right" and "Not quite". Both open `/managers/?rb=<token>&a=…`, which shows the reading and asks once more,
  so a mail scanner opening a link changes nothing. The token is signed with the host's key over the reading's sum,
  works once and for 7 days. The same reading, with the same two buttons, sits at the top of the listing's tools for
  any of its managers. A reading that adds sign-up dates says that followers are emailed about them.
  - **"That's right" from a claim at the program's own domain:** the site writes it through the listing tools' path
    (`lf_publish`, data/programs.json or data/camps.json, a `manager-edit-` branch, a `told` entry with "how" "from its
    update, confirmed"). The gate confirms it with `told_check`, which answers yes only for the values the manager
    confirmed and a claim at the program's own domain, and the hourly merge publishes it. The manager gets "Your update
    is live" once it is.
  - **"That's right" from any other claim** (by code, or given by hand): it waits for Josh.
  - **"Not quite":** the reading is closed (`fixed`), nothing changes, and the update form opens with the manager's own
    lines in it to fix and send again. What the run read goes back into the listing's own fields (step M2, below) too (`values` in the answer), each part with its own Save; a value no box can hold as it is (a weekend
    term, a camp's hours) shows under its field as "What we read from your update".
  - **No answer in `readBackDays`** (3, under `"groups"` in `site.config.json`): it waits for Josh.
- **What waits for Josh**, on Updates to approve and as a block on Needs you: a reading not confirmed in time, one
  confirmed from a claim not at the program's own domain, one with a part the run couldn't place, one the site's checks
  caught, one that would change a website, phone or email, and, with `readBack` off, every reading. Each shows why,
  the manager's lines and the reading as a table. **Apply** (Publish) writes the reading to the listing on main as one
  commit, with a `told` entry ("from its update, applied on Updates to approve"), checking first that each field still
  holds what the run read; **Edit then apply** (Publish) changes a value first, each checked the same way; **Decline**
  (Decide) emails the manager, with a reason if one is typed; **I changed it myself** (Decide) asks first whether it's
  on the site, because it emails the manager that it is. After Apply (or Push it live), the manager hears "Your update
  is live" from the hourly job once the site has had time to publish, never before.
- **Where each stands**, in the same words on Updates to approve and in the manager's "What you've sent"
  (`rb_state_line`): waiting for the queue run (next at 2:35 pm, `queueRunTimes`), read and waiting for the manager,
  confirmed and publishing, live, or waiting for Josh and why.
- **Camps** carry `told` entries since this step, in the same shape as programs': the build checks them, `check.json`
  lists them under "told" (with "camp"), and the camp run and the monthly check leave a camp's `told` fields alone.
- **Switched off** (`readBack` false): no email and no buttons; the run still writes readings, and each waits for Josh
  with Apply.

**Made Institute's update of Dec 10** would be read as one change: the weekend `term` gains "Spring 2027: March 21 to
June 6, with no class Easter Sunday (March 28) or Mother's Day (May 9)." Its winter dates, its $600 and its Sunday
hours already match the listing, so the reading leaves them. The manager taps "That's right", and it publishes at the
next hourly merge.

### More of the listing in its own fields (step M2)

The Update tab on `/managers/` has a small form for each part below, each with its own Save, so one save is one change
(`listing_more` in `src/server/groups-api.php`, at most 8 a day an account). It had a switch until step W3b. Each shows what the listing says now, or "Not posted yet". The site writes every value in the data's own
shape and words; the manager never types a sentence the data keeps except a class summary, a price line, the care
line and a date's few words.

- **Weekend classes** (a program): the days (Saturday, Sunday), each class's start and end with its ages when a day has
  more than one (`weekend.times`: `{ "sun": "10 am to noon (ages 6 to 10), 2 to 4 pm (ages 11 and up)" }`), what the
  classes are (`weekend.summary`), the sessions, each a name, a first and last day and the days off inside it (written
  as `weekend.term`: "Spring 2027: March 21 to June 6, with no class March 28 or May 9.", the sessions one after
  another; a session over is refused), and the price for a session (`weekend.cost`). A day taken off takes its times
  with it. A listing without weekend classes has the same form folded under "Run classes on Saturdays or Sundays? Add
  them"; adding them always waits for a person (`adds`), and Apply makes the block with what the build needs of one,
  `url` and `sources` set to the listing's own website.
- **No weekday boxes for weekend-only listings.** A listing with weekend classes and no weekday program (`schools`
  empty and not a thin listing: `campOnly()` in `build.mjs`) doesn't see the days, the hours with "Pick up by" or the
  pickup schools in "Days, hours and price", which becomes "Price and grades". So a Sunday class is never written as a
  weekday one again, as Made Institute's was on Dec 10.
- **Sign-up dates** (`register.dates`, or a camp's `dates`): each a day, one of the four kinds and a few words (the
  kind's own words when left empty: "The lower price ends"). Only today's and later ones are in the form; the ones gone
  by stay as the listing has them. A day gone by, or more than two years away, is refused. The form says followers are
  emailed the morning after a date goes on, the day before it and the morning of it, and that taking off a date they
  may already have been told about is checked by a person first (the gate holds it).
- **The sign-up link** (`register.url`), for a listing families sign up for online (another way: send an update). It
  must be https, on the listing's own website or a host in `signupHosts` (`scripts/gate.config.json`), and open for
  anyone: the site asks for it once (`lf_link_opens()`, eight seconds, five redirects). No page there (404, 410) or a
  sign-in page (401, or a page at `/login`, `/sign-in` and the like) is refused; an answer the site can't read (a
  site that refuses scripts, an error) goes to a person (`link`).
- **When next term's sign-ups open** (`register.nextTerm`), from a term's name and a day: "Sign-ups for Fall 2027 open
  March 1, 2027." It is a sentence on the listing, not a date anyone is emailed about; the form says to add it under
  Sign-up dates too for that.
- **Camps on days off** (`daysOff.dates`, a listing that already runs them): a box for each of the District's weekdays
  off still ahead this school year (`districtOff`, from `data/days-off.json`, in the API's settings). Any other day the
  listing has stays as it is. A listing with no camps on days off adds them by an update.
- **A claimed camp's own tools** (`c:`), which say they are what families planning summer see: the first and last day
  and the weeks off (a box for each week between), written as `weeks` led by one range ("June 14 to August 20, 2027, no
  camp the week of July 5"), with `runs` (`[[first, last]]`) and `skips` (the Mondays of the weeks off) when there are
  weeks off or the camp already had `runs`, which would otherwise outrank the line; `season`, the year of those weeks;
  the hours from two times ("9 am to 3 pm"); early drop-off and late pick-up (`extended`); the price of a full week
  (`weekly`) and the price line (`cost`); and its sign-up dates.
- **The checks,** as for the listing tools and a reading: each value's shape (`rb_value()`), and the site's text rules
  on every word (`content_text_holds`): a link, an email address or a phone number is refused; anything else they
  catch sends the change to a person (`words`).
- **Where it goes: step M1's path.** From a claim made with an address at the program's own website, the save opens a
  `manager-edit-` pull request through `lf_publish()` with a told entry ("from its listing tools"); the gate confirms
  it with `told_check` (whose sum covers every value) and needs no quote; the gate's usual holds still apply (a price
  moving more than 40%, a closing time moving more than an hour, a date a year out or one parents may already have been
  emailed about). The listing as the page showed it travels with the edit (`was`): if a run or another update changed
  it since the page was built, nothing is written and it goes to a person (`changed`). From any other claim (by code,
  or given by hand), or with `adds`, `words`, `link`, `changed` or no key, it waits for the owner as a reading the
  manager has already confirmed (`edit_readings`, state `confirmed`, run `listing-tools`, the why in `RB_WHY`): on
  Updates to approve and Needs you with Apply, Edit then apply and Decline, as any reading. Its queue item is held from
  the start, so the queue run never reads it again. The owner's note says "What the manager set in the listing's
  tools". The manager sees "Confirmed: a person checks it next", and "Your update is live" once it is.
- **No word leaves `notPosted`** through these: its words (days, hours, cost, grades, pickup) are the listing tools'.

## Is there space

A place with more than one listing (an after-school program and a camp, say) signs in once on `/managers/`, is shown
every listing at its website address, and can claim them all with one button. Each claimed listing then has its own
update form and space question on that one page.

A manager whose claim stands can mark a listing "Spots open", "Waitlist" or "Full" on `/managers/` (or "Don't show").
It is one of three fixed words, so it goes on the listing at once, without review, with the day it was set
(`space_set`; table `space`). It stops showing after 30 days (`SPACE_DAYS`) unless set again, and when nobody holds
the claim. The public `claimed` request carries it, and pages fill their `[data-space]` slots from that: the program
page, its card on school pages, weekend cards and camp cards. This is free and stays free.

With "Tell me when a spot opens" or "Ask about space" on (step C3), families can ask to hear: the manager sees how many
are waiting, and setting the answer tells them, once. Five days before an answer comes down, whoever holds the listing gets
"Is there still space?", with a link for each of the three words that works without signing in (`/managers/space/`). A
school's page can be filtered to "Has space", and the date emails end with what the program said. All of it is in "Asks
about space" in `docs/requests.md`.

**When schools close** (step P8, while families' side of school closings is on). Beside it, a claimed program says
what it usually does when the District closes schools (Closed, Open all day, Open normal hours, Decided each time) and
on an early dismissal (We pick up at the early time, We open at the usual time, Ask us), on the listing at once
(`closure_policy`). When the District announces one, its managers get "Are you open?" with three one-tap answers that
show straight away on the closings page. Free for every claimed listing. See "The roll call" in `docs/closures.md`.

## Reviews

Reviews are checked before they appear, and a clean one publishes without the owner (scaling plan, Phase 6). Cards
show the average and the reviews for each program. The shared code is `src/server/content.php`.

- **Writing one.** The form at `/review/` sends the review from the page (`site.js`). Someone not signed in types
  their email address and gets the 6-digit sign-in code the site already uses, which makes their free account; they
  type it in and the review is stored (`POST review_add` in `src/server/groups-api.php`, table `reviews`). Someone
  signed in sends it from their account. One review per account per program: sending again before it is decided
  replaces it, and after that it is refused. A review written before the code arrives is kept on the device for a day
  (`pas-rv-draft`), so opening the email's link instead (even in another tab, which lands back on `/review/`) brings
  it back. For a review in a child's words, the grade and first name are sealed in the database like a child's other
  details. Nothing is emailed to the owner. Without JavaScript the form says it needs it: `review/send.php` emails
  nothing while accounts are on (without accounts it still emails a ready-made entry, as before).
- **Checked as it comes in** (`review_holds()`). A review waits for the owner when it has a link or contact details,
  may make an accusation (safety, harm, discrimination, a crime, licensing), may name a person (a title before a name,
  "Ms. Rivera" or "Coach Dan", or a family word before one, "my son Theo"), uses strong language, addresses an AI, or
  uses a word on the private list; or when the reviewer's account is at the program's own email domain or another
  program's, has reviewed that program already, or is under a day old with no saved school or plan. The patterns are
  the gate's own ("moderation" and "reviewWords" in `scripts/gate.config.json`), so the site and the gate agree. The
  private list lives next to the public folder, as `phillyafterschool-moderation.json`: `{ "review": ["…"], "content":
  ["…"] }`. The name check catches titles and family words before a name; a bare first name is the run's to notice.
  - `"reviewNewAccount"` under `"groups"` in `site.config.json`: `"hold"` (the default, as the hold table says) sends a
    brand-new account's review to the owner. `"wait"` keeps it out of the queue until the account is a day old (or
    saves a school or a plan), then it goes on like any other. Most reviewers make their account while writing, so
    `"hold"` sends most first reviews to the owner.
- **Held** reviews never leave the host. They wait on the Needs-you page with the reason, with **Publish** (one
  commit to `data/reviews.json` on main with the key file, so the site rebuilds) and **Decline** (no email).
- **Clean** reviews go to the private queue (see "The private queue" in `docs/listings.md`) with the exact entry
  `data/reviews.json` will carry. The queue run reads each against the same rules and copies a clean one into its
  pull request word for word; the gate checks it again and asks the site whether it is the entry the reviewer sent
  and still passes (see "What the gate checks"). With the autopilot on, it publishes at the next hourly merge; in
  shadow mode the owner merges it like any run's pull request.
- **Once it's on the site** the reviewer gets one email, "Thanks for your review", with the link to it (editable on
  `/edit/emails/`), and the listing's managers get "A review was published", as before. A declined or held review
  emails nobody.
- **An entry** in `data/reviews.json`: `"id"` (the site's own, `v` and ten letters and numbers), `"programId"`,
  `"school"`, `"name"` (the reviewer's first name), `"stars"`, `"comment"`, `"date"`, and for a child's words `"kid"`
  (below). Entries from before Phase 6 have no id. To remove a published review, delete its entry; the gate holds any
  run's change to one.
- **How reviews work** (`/review-policy/`, `reviewPolicyPage()` in `build.mjs`): what is allowed, how a program
  answers, how a review comes down. Drafted for a lawyer's read: until `"reviewPolicyLive": true` in
  `site.config.json` it says it's a draft, carries `noindex`, is left out of the sitemap, and nothing links to it;
  then the review form's house rules link to it and it is listed.

A review can be **in a child's words**: the parent types what the child said (from Kids' Playground's grown-ups' corner,
where each confirmed program has a "Review in Sam's words" link, or by switching on the form). The entry then carries
`"kid": { "grade": "2", "name": "Sam" }`, with `name` only when the parent ticked "show the first name"; without it the
review is signed "A 2nd grader at Nebinger". Kids' reviews are shown beside parents' on the program's page behind a
Parents | Kids switch (`reviewsBlock()`), never make the rating (the average and the count are parents' reviews only),
and are left out of the page's structured data. The build checks the grade and the name's shape.

### Asking for reviews

The site asks the people most likely to have something to say: parents with a program on their week. All of it is
worked out in the browser (`RV` in `site.js`, also `window.pasReview`), from the rosters on the device, and nothing
about it is sent anywhere.

- **What the device remembers** (`pas-rv` in the browser): the day it first saw each program on a roster (`s`), the
  programs reviewed from this device (`d`), the ones never to ask about (`n`), and the day it last asked (`t`).
- **When it asks.** A program is asked about once it has been on a current week for 14 days, or on an upcoming week
  for 45 (it may not have started). One program at a time, and after any answer ("Write a review" sent, "Not yet",
  "Don't ask about this one") nothing is asked for 30 days. The numbers are `WAIT` at the top of `RV`.
- **Where.** On Build your week (`#rv-nudge`, under the roster) and on My profile, under the card. The
  profile also counts programs on weeks kept in the account. Adding `?rv=now` to either address shows the question
  straight away, to look at it.
- **Quieter places.** My profile's card has a "Reviews" row with a link for each program on their weeks. A program's
  own page says "This one is on your week" above its review button, or, once a review has been sent from that
  device, that it was sent. The thank-you page after a review lists the other programs on the week.
- **Less typing.** The form starts on the school saved on the device, and for someone signed in it fills in their
  first name and email address (one request to the accounts service, `me`).
- **Program managers** get "Ask your families for a review" under a claimed program on `/managers/`: the link to
  the form with their program chosen, and a short message to paste. The wording asks them to send it to every
  family. Camps are left out, because the form reviews programs only.
- **Counting.** `pas_review_nudge` goes to the data layer with `nudge_action` (shown, open, later, never),
  `program_id` and `nudge_place` (week or profile). The profile loads no analytics, so only Build your week is
  counted.

### A line for a program's families

Step P9b, with the switch `shareKit` on. Programs already hold the parents' addresses, so every listing, free or premium,
gets a sentence ready to paste into its own email or newsletter: "Our sign-up dates and reminders are on our Philly
After School page:" and the listing's link, tagged `utm_source=provider` with no school, since a program serves several.

- **On `/managers/`**, first under Spread the word: "A line for your families", with "Copy the line". A listing with no
  sign-up date ahead says so first, because the line promises dates. Copying is counted as the `pas_claim` step
  `kit_line`.
- **In the email that says a claim stands**, both of them (`claimWords()` in `build.mjs`, "Approved" and "Given by hand"),
  edited on `/edit/emails/`. A claim that stands by itself, from the program's own address or its code, sends no such
  email, so those managers meet the line on the page.
- **A camp shown on its program's page** gets that page's address and `#summer` (`KIT_AT()`): its old address forwards
  there and would lose the tag.

## Premium listings

Built, and kept out of sight until there is a way to pay for one. A premium listing adds, on top of everything a
claimed listing already has: up to six photos and a logo, a section in the program's own words, an offer or event
line, a button parents use to send the program a question, fuller numbers, and a flyer. While events are on (step B1),
a listing that pays for it can also have up to 10 events up at once, where any claimed listing has one
(`docs/events.md`). It never changes where a listing appears in a list, and it has no say over reviews.

- **Events: up to 10** is `events = 1` on the listing's `premium` row. A payment through Stripe sets it; for a listing made
  premium by hand, the owner presses "Events: up to 10" beside it on `/edit/claims/` (needs `decide`). A free program's
  no-charge premium doesn't have it: it posts one at a time like everyone. The sign-up page doesn't mention it yet (step B4).

- **The switch.** `"groups": { "premium": ... }` in `site.config.json`: leave it out (or `false`) and nothing premium
  exists anywhere; `"preview"` and the tools work, but what a program adds shows on its listing only to the people
  who hold that listing, signed in; `true` (or `"on"`) and everyone sees it. `PAS_PREMIUM=preview|on` overrides it
  for a test build. The site runs on `"on"`.
- **The sign-up page** (`premiumPage()` in `build.mjs`, at `/premium/`) is where a manager signs a claimed listing
  up. It is built whenever premium isn't off and `"groups": { "premiumPrice": ... }` is set. While premium is
  `"preview"` it is **unlisted**: nothing links to it, it carries `noindex`, and it is left out of the sitemap. Once
  premium is `"on"` (`PM_LISTED` in `build.mjs`) it is in the sitemap, open to search engines, and pointed to from
  four places, all of them for people who run a program and none on a page a parent uses:
  - **In each claimed listing's box on the managers page** (`premiumTease()` in `groups.js`; with `listingPage` on,
    inside the listing's page instead: the spots and "How families see you", in "Premium inside the page (step M4)"
    above), on a tab of its own
    called "Premium", after the listing's own tabs: one dashed box that leads with the listing's own number of
    visits when there are at least 20, lists eight things premium adds (from `PM_GETS`, the list step M6's item in the
    managers' frame draws too), and gives the price. The tab is always
    there and never in the way, so there is nothing to dismiss. A listing that has signed up sees where to finish;
    a premium listing has no such tab and sees its tools on the other tabs instead. Nothing pops up, and with the
    switch off nothing is repeated elsewhere on the page.
  - **A panel on the managers page** (`#premium-cta`, after "What claiming gets you"): what premium adds in one
    sentence, "See what premium adds" and the price, for people who haven't claimed yet.
  - **The menu's button, for a manager** (with `listingPage` off; on, it is "Your listing", above). Signed in as a program manager (the device keeps `pas-role`, and now
    `pas-premium` from `me.premium`: whether every listing the account holds is premium), `site.js` turns the
    menu's "Parent Portal" button into a yellow "Go premium" that opens `/premium/`, or "Your listings" (the managers
    page) once every listing they hold is premium, or while the premium page isn't listed. Parents see no change. A
    manager who is also a parent (`pas-parent`: kids named or plans kept) keeps Parent Portal and Kids' Playground, gets
    "Your listings"/"Go premium" as a plain link before My Profile, and on a wide screen About and the Suggestion Box
    leave the bar (`html.nav-both`; they stay in the phone menu and the footer). If a menu still wouldn't fit on one
    line, `fitNav()` closes it up a step or two (`nav-tight`, `nav-tighter`) rather than squeeze the logo.
  - **One sentence on the managers page**, in the list under "How claiming works", for people who haven't claimed.
  - **One line at the end of the monthly numbers email**, only for an account with no premium listing.
  - **The page itself** is laid out like a product page: the two prices sit in the hero, each with its own
    "Sign up yearly" / "Sign up monthly" button (`?plan=year#signup`, `?plan=month#signup`, which the picker at the
    foot starts on), then a sticky strip of links to each part with a "Sign up" button at its right (`pageNav()` with
    a `.pagenav-go`), then "What premium adds" as seven numbered cards (`.pm-gets`; the seventh, the Kids' Playground
    pin, isn't on the example listing), the example listing whose dots match
    the cards, "How it works" in three steps (`.pm-steps`), what it doesn't do, and a closing part (`#signup`) with
    the prices again beside the sign-in box. No testimonials, nothing invented.
  - **Prices** are `"premiumPrice": { "month": 19, "year": 190, "laterMonth": 29, "laterYear": 290 }`, whole dollars.
    The two "later" numbers are the regular price the founding price gives way to; leave them out and the founding
    paragraph goes. The page promises that a founding price is kept while the program stays signed up.
  - **Signing up charges nothing on the site.** The box (drawn by `groups.js`, `#premium-signup`) asks a signed-in
    manager to pick monthly or yearly for each listing whose claim stands. `premium_ask` keeps the plan with the
    claim (table `premium_asks`, one row a claim, gone with the claim or the account) and emails the owner
    ("A premium sign-up needs your yes: ..."). `/edit/claims/` shows "Signed up: yearly" beside the listing, next to
    "Make it premium". Picking the same plan again does nothing; picking the other changes it and tells the owner.
  - **Paying** is by two Stripe Payment Links the owner makes in Stripe, one monthly and one yearly, set as
    `"premiumPay": { "month": "https://buy.stripe.com/...", "year": "https://buy.stripe.com/..." }`. A link is a
    public address, not a key: no Stripe key is ever in this repo. With both set, a signed-up listing shows "Pay on
    Stripe", and the link carries `client_reference_id` (the listing's key with `:` turned into `_`, such as
    `p_coco-academy`; never a name or an email address) so the payment can be matched to the listing. Since step P7
    Stripe tells the site when the payment comes in, and the listing is premium at once with no click by the owner
    (see "Paying, and what Stripe tells the site" below). Without the links the page says nothing is charged yet. The
    build warns if links are set while premium is still "preview".
  - **Sandbox links.** Links made in Stripe's sandbox start `https://buy.stripe.com/test_`. While those are the
    ones in the settings, the page says so: the button reads "Pay on Stripe (test)", a line says no real payment is
    taken, and the thank-you after a `cs_test_` checkout says no money moved. Swapping in the live links removes all
    of that. `PAS_PM_PAY=off` makes a test build with no links; `PAS_PM_PAY="monthly,yearly"` one with other links.
  - **Coming back from Stripe, and counting the sale.** Each Payment Link is set (in Stripe, under "After the
    payment") to send the payer to `https://phillyafterschool.org/premium/?paid=year&session_id={CHECKOUT_SESSION_ID}`
    (`paid=month` on the monthly link; Stripe fills in the id). The page thanks them, pushes a Google Analytics
    `purchase` event to the data layer (`transaction_id` is Stripe's checkout id, `value` and `items` are the plan
    and its price, `pas_test` is true for a sandbox checkout) plus `pas_premium` with step `paid`, and then takes
    `paid` and `session_id` off the address. A checkout id is counted once a browser (`pas-paid-seen`), and an
    address with no well-formed Stripe id reports nothing, so typing `?paid=year` by hand can't invent a sale.
    Pressing "Pay on Stripe" pushes `begin_checkout`. None of these carry the listing or the person. The address
    proves nothing about payment, so it never turns premium on. Nothing can be measured on Stripe's own checkout
    page; in Google Analytics, list `stripe.com` under unwanted referrals so the visit isn't credited to Stripe.
- **Test listings** (`data/test-listings.json`) are two hidden pages for the site's owner to see the manager's side
  on: `/programs/test-listing-premium/` and `/programs/test-listing-free/`. Each is an ordinary program record plus
  `claimDomain` (the email domain that may claim it; the claim stands at once) and, on the first, `"premium": true`,
  which makes it premium with no payment and no switch (`premiumAlways` in the server's settings; the review page
  shows "always: a test listing"). They are never added to the programs list, so no list, count, search, filter,
  sitemap, alert or data file has them; their pages carry `noindex` and nothing links to them. On the managers page
  a search by name doesn't find them, but signing in with an address at the claim domain offers the listing, the
  way it does for any listing at your own address. A school under `schools` only shapes how the test page reads.
  What is added to the premium one still goes through the review page before it shows.
- **Which listings are premium** is a row in the `premium` table, with how it got there (`via`): `stripe` (a payment
  came in, with Stripe's customer and subscription ids), `free` (a free program turned it on itself) or `hand` (the
  owner pressed "Make it premium" on `/edit/claims/`, which still works for anything). A row can carry an end
  (`ends`: a cancelled subscription, premium to the end of what was paid for) and a failed payment (`unpaid`: premium
  stops `UNPAID_DAYS`, seven, after it unless a payment comes in). `is_premium()` reads all three. Turning it off by
  hand hides what was added and keeps it; so does a subscription ending. `/edit/claims/` says beside each premium
  listing how it is paid for, and when it ends or since when a payment has failed.
- **A free program turns premium on itself, at no charge.** By the rule under "What stays free", a listing whose
  data says `"price": "free"` (`fr` in the server's listings) gets a "Turn premium on, at no charge" button on its
  Premium tab instead of the price (`POST premium_free`), or under "How families see you" on With premium while
  `listingPage` is on. It is on at once; nobody is emailed, and the morning summary
  counts it. A listing that shows a price is refused.
- **Checked before it shows** (scaling plan, Phase 6; `src/server/content.php`). The words, the offer line and the
  pin go to the private queue for a research run to rate against the hold rules (a link or contact detail, a
  licensing or accreditation claim, a guarantee or a "best" claim, another program named, a child named); so do
  photos and logos, each with a link signed for the run to look at it for a day (a photo publishes with no child's
  face up close and no readable name, a logo when it is plainly a logo). The run writes its word to
  `decisions/<run>.json` in the ops repository (see "The private queue"). With the autopilot on, the site publishes
  what the run passed, after its own text checks and, for a photo, only when the manager ticked that everyone shown
  agreed. Nobody is emailed about it: the manager's listing tools say "On your listing", or, for words, an offer, a
  pin or links that weren't published, that the last one wasn't and what it should be.
  Anything held waits on `/edit/updates/` and the Needs-you page with the reason. Social links and Instagram posts,
  which are only addresses on those sites (`social_url()`, `post_url()`), go on the listing at once while the
  autopilot is on. With it in shadow or off, everything waits for the owner as before, with the run's word beside
  it, and once it is switched on what a run passed publishes a few an hour. Publish and Decline on `/edit/updates/`
  work as before, and email nobody either.
- **Photos.** Sending a photo needs two ticks: the right to use it, and "Everyone shown, or their parent, has agreed to
  this photo being public" (`consent` in the `photos` table, Phase 6; a logo needs only the first). A photo from
  before that tick waits for the owner. The `photos` table gained a `kind` (`photo` or `logo`). A premium listing keeps up to
  `PREMIUM_PHOTOS` approved photos: the newest sits at the top of the listing, the rest make the gallery. The older
  single-photo extra (`"groups": { "photos": true }`) still works on its own. `GET photo` serves one photo by `id`;
  a waiting photo only to the people who hold the listing.
- **A pin in Kids' Playground** is a row in `extras` too (`kind` `pin`, its `body` `{"n": a name of up to
  `PIN_NAME_MAX` characters, no web addresses, "c": one of ten colors, "i": a picture from `PIN_ICONS`}`). The
  manager names it, picks a color and a picture on the "Words & offer" tab, with a preview drawn by `kids-corner.js`
  (`window.pasKids.programPin()`, loaded on that page only when the box is there), and it waits on the review page
  like the words ("Kids' Playground pin"). The guardrails: a child gets it only after going to the program, it's
  never shown as something to go and get, it has no link, logo or offer, and every program counts toward all the
  other pins the same way.
- **Social links and Instagram posts** are rows in `extras` too. `social`: the program's own accounts on
  `SOCIAL_SITES` (Instagram, Facebook, TikTok, YouTube), typed as an address or a handle and kept as plain addresses
  (`social_url()`; anything on another site is refused), as `{"ig": …, "fb": …}`. `posts`: up to `POSTS_MAX` (3)
  public Instagram posts or reels the manager picks, from the link Instagram copies, kept as
  `https://www.instagram.com/p/…/` or `/reel/…/` (`post_url()`). Automatic "latest posts" would need every program to
  connect its account to a Meta app of ours that has passed Meta's app review, so the manager picks them instead. The
  review page shows each link to open and check, and the manager is asked to pick posts where no child can be named
  or recognized up close. On the listing: "Follow <program>" with a pill per account, and "From <program> on Instagram" as plain
  links plus a "Show the posts here" button; only that tap adds Instagram's own embeds and loads
  `https://www.instagram.com/embed.js`, with a line saying Instagram may set its own cookies (`pas_instagram` is
  counted when it's tapped).
- **Words and offers** are rows in `extras` (`kind` `words` or `offer`, `status` new, ok or declined). Words are
  plain text, 40 to `WORDS_MAX` characters. An offer is one line of up to `OFFER_MAX` characters with a last day,
  no more than `OFFER_DAYS` ahead, after which it stops showing by itself.
- **Questions.** `POST ask` emails the question to everyone who holds the listing, with the parent's address as the
  reply-to. Nothing is stored except a count (`ask` in `hits`, and in the daily tally). A hidden box catches
  scripts, and there are limits per internet address, per email address and per listing a day.
- **Fuller numbers** (`stats_more()`): each month for up to a year, how many accounts follow and have saved the
  listing, and which schools its visitors had saved (`hits_school`: listing, school, month, a number). The school
  goes along with a page view only when the browser has one saved, and is only kept while premium isn't off.
- **The flyer.** It is drawn in the manager's browser (`flyer()` in `groups.js`): one
  letter-size picture with a QR code to the listing. The code comes from `src/qr.js`, a small encoder written for
  this (byte mode, level M, versions 1 to 10), loaded only when a flyer is asked for. `scripts/qr-check.py` checks it
  against the Python `qrcode` library, grid for grid, and by reading the codes back; run it after any change. The
  flyer's link carries `utm_source=flyer`. (The website badge used to be here; it now comes with every claimed
  listing, see "Being found by search engines".)
- **On the listing** (`premiumSlot()` in `build.mjs`, drawn by `site.js`): the offer line near the top, "In their
  own words" with the logo and a line saying the program wrote it, "Follow <program>", "From <program> on
  Instagram", "Photos", and "Ask a question". The page asks the
  accounts service (`GET extras`) only when it needs to: in `"preview"`, only for a signed-in visitor; when on, only
  if the public list of claimed listings names it. School pages show the offer line on the program's card. Add
  `?premium=demo` to any program's or camp's address to see a made-up sample.
- **Still to do:** a lawyer's read of the terms for paid listings, including what they say about cancelling through
  Stripe's billing page (the terms aren't changed by the code).

## Paying, and what Stripe tells the site

Step P7. Stripe calls `https://phillyafterschool.org/stripe/hook.php` (a webhook) when something happens to a
payment. The file is three lines that hand the event to `stripe_hook()` in the accounts API. The site never calls
Stripe and keeps no Stripe API key: each event is signed with the endpoint's signing secret (`whsec_…`), which lives
only in `phillyafterschool-stripe.key` next to the public folder. Without that file the webhook answers 503, so Stripe
keeps trying until it's there. An unsigned event, one signed with another secret, one more than five minutes old, or a
body changed after signing is refused with 400 and changes nothing. Each event is handled once, by its id (the
`stripe_events` table), so Stripe's retries do nothing twice.

**Only the site's own Payment Links count.** A checkout carries the id of the Payment Link it came through
(`payment_link`). `"groups": { "stripeLinkIds": { "premium": ["plink_…", "plink_…"] } }` in `site.config.json` names
the monthly and yearly premium links (each id is on the link's own page in Stripe's dashboard; they are public, like
the links). A payment through any other link of the account,
such as the Support page's, never turns anything on: with no listing's key it is ignored, and with one it waits for
the owner, since someone could otherwise pay a dollar a month through the Support link with a listing's key added. The
build prints a `Note:` while a link is set and its id isn't, because until then every payment through it waits for
the owner.

What each event does:

- **`checkout.session.completed`** (and `checkout.session.async_payment_succeeded`, for a bank payment that landed
  later). A subscription makes the listing named by `client_reference_id` premium (`via` `stripe`, `events` 1, with Stripe's
  customer and subscription ids, and the plan the manager signed up for), clears its sign-up, and emails its managers
  ("… is a premium listing now", editable on `/edit/emails/`) with a link to their tools and to Stripe's billing page.
  While the Sponsored page is on, the email also says the listing comes with a tile there (see "The Sponsored
  page"). A one-time payment through a premium link is held.
- **`customer.subscription.deleted`**: premium ends at the end of what was paid for, then hides what was added and
  keeps it, as turning it off by hand does. The hourly job takes the row away once that day has passed.
- **`invoice.payment_failed`**: the managers are emailed once ("A premium payment didn't go through"), with the day
  premium stops, seven days on, unless a payment comes in. Stripe's own retries don't email again.
- **`invoice.paid`**: clears a failed payment.
- Any other event is answered and left alone.

**When the site can't match a payment** (another Payment Link with a listing's key, a premium link set up as a
one-time payment, no `client_reference_id`, a listing that isn't on the site, or a listing nobody holds a claim on),
it is held: nothing turns on, and it waits on the Needs-you page under "Payments that match no listing" for someone
with Decide (see "The Needs-you page, the log, Undo and the switch" in `docs/listings.md`). From there: "Open in
Stripe" (the event in Stripe's dashboard, its test side for a sandbox payment) or "Set aside". A subscription for a
listing nobody had claimed yet is attached when the owner gives
the listing to its manager and presses "Make it premium" on `/edit/claims/`: the held payment's ids go on the
listing, so Stripe's later events reach it. A cancellation or a failed payment that matches nothing is noted and
left alone.

**Manage billing.** A premium listing paid through Stripe shows, on its Overview tab, "Manage billing": Stripe's
customer portal, set as `"groups": { "premiumBilling": "https://billing.stripe.com/p/login/…" }`. There the manager
changes the card, sees receipts or cancels; they sign in with the email address they paid with, by a code Stripe
sends. The same box says when a cancelled premium ends and since when a payment has failed.

**The owner's summary** counts, under "Published yesterday", the listings that went premium through Stripe, the free
programs that turned it on, and the cancellations, failed payments and premiums that ended; "Waiting for you" counts the payments that match no listing.

**What it costs.** No new service: Stripe's own fees on each payment, nothing a month.

**To turn it off:** delete the webhook endpoint in Stripe (or the key file on the host). Payments still go through on
Stripe; the owner then makes listings premium by hand as before.

## The Sponsored page

Step P7. One labeled page, `/sponsored/`, where families find listings they don't know yet, without any list, search
or filter being reordered: nothing paid shows anywhere else on the site. It follows the "Sponsored" rule from the
original idea: the site says its listings are not endorsements, so a paid place is advertising, not an endorsement.

- **It comes with premium.** Every premium listing paid through Stripe or made premium by hand by the owner
  (`premium.via` is `stripe` or `hand`, and it is on: not past a cancellation's end, nor seven days past a failed
  payment) has a tile, with no separate price, link or cap. Premium at no charge for a free program (`free`) gets
  none. The tile goes when premium does, including when the owner turns premium off by hand. (Until Dec 11 only
  premium paid through Stripe had a tile; the owner asked for premium made by hand to count too.)
- **Two seasons.** From January 1 to the end of April 30 (Philadelphia time) the page shows camps, while families
  choose summers; the rest of the year, after-school programs. `sponsor_season()` in the accounts API says which; the
  page's heading and line come from two `<template>`s on it (both editable on `/edit/`), and `site.js` shows the
  season's. Out of season a listing's tile waits, and its managers' tab says when it shows.
- **The switch.** `sponsored` on `/edit/switches/` (`data/switches.json`, off). Off: no page, no menu or footer link, no tab
  for managers, nothing about it on `/premium/` or in the premium email, and the API shows no tiles. On: the page is
  built, the header bar and the footer's Programs column get "Sponsored" (not on the quiet pages: the account, the
  profile, Kids' Playground, the edit pages), `/premium/` says paid premium comes with a tile, and each premium listing's
  managers get a "Sponsored tile" tab.
- **The page** (`sponsoredPage()` in `build.mjs`) has the season's heading ("Sponsored after-school programs" or
  "Sponsored summer camps") and every tile labeled "Sponsored". At the bottom, "What’s a sponsored post?" opens a
  small window (`#sp-what`, editable on `/edit/`): a sponsored post comes with a premium account, the tiles come in a
  new order each time, and no other list on the site is decided by premium. It carries `noindex` and isn't in the
  sitemap. `site.js` asks the accounts service for the season and its tiles (`GET sponsored`), shuffles them on every
  visit so nobody buys a position, and draws each as a tile labeled "Sponsored" from the listing's own facts (a camp:
  name, ages, weeks, first neighborhood; a program: name, grades, the school it runs at or picks up from, first
  neighborhood: `t` in the server's listings), its approved line, and "See the camp's listing" or "See the program's
  listing", which opens its page on this site.
- **The line.** One line under the name, 8 to `OFFER_MAX` characters, with no last day (`extras` kind `sponsor`), for
  a premium listing while the page is on. It is checked like an offer line before it shows: the queue run rates it, the
  host runs its own text checks, and with the autopilot on what passes publishes by itself; anything held waits on
  `/edit/updates/` and the Needs-you page ("Sponsored tile line"). Until then the tile shows without it.
- **Counts.** A tile seen (once per tab) and a tile opened are counted on the site's own server (`sponsored_hits`:
  the listing, the season, the kind, the day, a number; nothing about who, and not a manager's own visits). The
  manager's tab shows both for the season, or the last one out of season. A script driving a browser isn't counted.
- **Taking a tile off.** Premium listings (`/edit/premium/`, in the admin's side menu) lists every listing with premium on,
  newest first, 10 to a page: who holds its claim, since when and how it is paid for, and its tile this season: on the
  page or taken off, with how often it was seen and opened, or why it has none (a test listing, a free program's
  no-charge premium, not its season, nobody holding the claim). "Take the tile off" (Decide; Listings sees the list
  without it) takes it off for the season and keeps the listing premium, for a listing that shouldn't be promoted;
  "Put it back" undoes it. Nobody is emailed (`sponsored` keeps these, with status `off`). "Turn premium off" is there
  too; for a listing whose claim was taken away while it stayed premium, it goes by the listing and emails nobody.
- **Free listings** never have to pay for anything: the tile is part of paid premium, and their listing is the same
  either way.

## What stays free

Decisions that later features have to respect:

- Parents never pay for anything on the site. The one thing that could reopen this is the cost of sending reminder
  emails growing out of hand. (Real versions of the Kids' Playground pins, made to order, are planned as something a
  parent can choose to buy for a pin their child has earned; nothing on the site depends on them, and they are never
  offered on the child's own screens.)
- A free program's listing stays free, including claiming it and keeping it up to date.
- Every claimed listing can have one event up at a time, free, whatever it pays (step B1, `docs/events.md`). Sign-up
  dates, terms, camp weeks and day-off camps are listing facts, not events: free, with no limit.
- The plan is that more parents using the site is what makes it worth a program manager's while. Paid placement
  is on one page only, the Sponsored page, where every tile is labeled; nothing paid changes the order of any list.

## The way in for program managers

The strip above the menu (signed-out visitors) carries "Run a program or camp? Claim your listing" on the left and
"Log in" on the right. The sign-up page opens with two cards, "Parent or caregiver" (this page) and
"Program manager", which goes to `/managers/`: that page is where a manager's account is made, by claiming a
listing, and where a program that isn't listed yet is sent in. (The log-in page has no cards: it is the one form,
and the closing band says a manager's account is the same account.) The footer's About column links to the managers
page, and every listing ends with the claim box (`listingTools()`). Signed in, with `listingPage` on, a manager's own
button in the menu goes there from any page: "Your listing", or "Claim your listing" before they hold one (above).

## Emails to program managers about their listing

An account that holds a standing claim is emailed about its listing (`mgr_run()` in `src/server/groups-api.php`).
All of them are sent by the morning job (`push_run`), never because of something a visitor did:

- **The month's numbers**, the first morning of each month: how many times the listing was opened in the last 30
  days (and the 30 before, once counting has run that long), clicks to sign up and to the website, times it was put
  on a plan, people who asked for its emails, questions sent, families who asked about pickup, families waiting to hear about a spot
  (step C3). Then one thing to do
  (`mgr_prompt()`: the first thing in `mgr_next()`, the list "What now?" shows, that the email has words for), the first
  that applies: answer the families asking about pickup ("4 families asked about pickup
  from Nebinger", while asks are on and any is open), say whether there's space because families are waiting to hear (step
  C3), say whether there's space (never said, or the answer ran out),
  send in a sign-up date (none still to come), ask families for a review (none published), or propose an update. A
  claim less than `MGR_FRESH_DAYS` old is skipped.
- **A review was published.** The build hands the server each program's count of published reviews (`r` in the
  listings it passes, beside `u`, "has a sign-up date still to come"). When a count goes up, the listing's managers
  are told, with a link to the reviews.
- **New followers**, at most once a week: how many more families started following the listing in the last seven
  days. A number, never who, and the listing's own managers aren't counted. It is skipped on the morning the
  month's numbers go.
- **A question about the listing.** The build hands the server each listing's open questions (`a`): a listing's
  `asks` (a check found the site and the listing disagreeing on something the program told us) and any `told` entry
  older than 120 days with nothing newer covering it. Each goes once, by its id, to everyone holding the listing that
  morning (`mgr_asked` in `meta` remembers), with the question in a yellow box and "Reply to this email, or open your
  listing's tools and propose a change". Nothing on the listing changes until the answer is in and checked; the
  managers page is where a change is proposed.
- **Is there still space?** (step C3, while either ask about space is on). Five days before an answer about space comes down,
  once for that answer, with three one-tap links: "Asks about space" in `docs/requests.md`.
- **Families asking about pickup** (Phase 14, while asks are on). One email the first time a school reaches the `tell`
  count of open asks for the listing (3 unless `"requestRules"` says otherwise): "3 families asked about pickup from
  Nebinger", with the three answers and a link to the managers page. Once for each listing and school (`mgr_req` in
  `meta` remembers), however many more ask; after that the month's numbers carry it. A count, never who. See
  `docs/requests.md`.

The first time the job runs after this was added it only records where things stand (`mgr_month`, `mgr_week` and
`mgr_rv` in the `meta` table), so nobody gets a backlog. Each email ends with "Stop the emails about your listing",
which opens `/alerts/stop/` with the account's stop code and `k=m:listing`: the page asks first, then turns off
`users.mgr_mail`. The same switch is a tick box under "Your listings" on `/managers/`. Emails about a claim, and
about things a manager sent in (changes, photos), are not affected by it. `/edit/stats/` counts each kind sent.

## Giving a listing by hand

A claim normally needs an email address at the listing's own website, or, with claims by code on, the code sent to
the address the listing's website publishes (see "Program managers: claiming a listing" in `docs/accounts.md`). For someone the owner knows runs a program
whose address isn't there (a studio that uses Gmail), `/edit/claims/` has "Give a listing to an account by hand":
the account's email address and a listing. The account has to exist already and have a name on it. The claim is
stored like any other, with `domain` set to `by hand` (the list of claimed listings says so), the person is
emailed, and from then on everything a manager can do works for it, including being made premium. Nothing on the
public site can do this: the form is behind the edit sign-in and its own token.

**Who opens `/edit/claims/`, `/edit/premium/` and `/edit/updates/`** (step A1; "Site admins" in `docs/setup.md`). Each opens with `listings`, to read: which
listings are claimed, since when, and whether by hand, premium or not, and what waits (a claim, a change, a photo or
logo, words or an offer), each with its day and state. That view has no buttons, no "Who" column, no manager's name or
address, no photos (`?photo=` answers 403) and no grant form. Every button, who sent each thing, the photos and the
grant form need `decide`, and the page checks it again on every post, so a form copied from someone else's page is
refused.

The same form is on each listing's own page (below), where the listing is already picked.

## Listings, for the team

Step A3 of the master plan. `/edit/listings/` is every program and camp in one table, and one page for each. It opens
with `listings` and only reads: nothing on it changes anything by itself, and there is no switch, as with every admin
page. The page is `src/server/edit-listings.php`; what it knows about a listing comes from `src/server/listings.php`,
which other pages can share, and from the build (`teamListings()` in `build.mjs`: public facts only).

**The table,** A to Z whatever anyone pays, 25 to a page. For each listing:

- **Claimed:** since when (the day the claim stood, and with several managers the earliest), and how: with an email
  address at its own website, with a code sent to the address there, given by hand, or a person said yes. "A claim is
  waiting" is one that waits for a yes, by the rule Needs you goes by.
- **Premium:** since when and how it is paid for, in the words Claims uses. A row past its end, or a week past a failed
  payment, doesn't count, as everywhere.
- **Manager last active:** the last day someone who holds the listing now said whether there's space, answered families
  asking, posted or changed an event, sent a change (from the listing tools or written), or sent an offer line.
  `mgr_last_did()` is that definition, written once: step C4's count of active managers uses it too. Signing in, a photo
  and their own words aren't on the list, and nothing the site or a run did is.
- **What it has:** the space answer while it is up, approved photos, logo, own words, an offer until its last day, social
  links, posts and pin, and how many things wait for a look.
- **Families asking:** how many households wait on it about pickup, and about space (step C3; a camp's too). Never who.

**The filters** (name, claimed, premium, kind, neighborhood, the school whose page it is on) work together and stay in
the address, so a filtered table can be bookmarked. "Kind" is the part of the year: after school, weekend classes, day
camps, summer camps. **Download these** is the table as filtered, every page of it, as a CSV file a spreadsheet opens
(`&download=1`), with a few more columns: the schools it runs at and picks up from, the days as `2026-12-23`, and its
page. A cell that starts like a formula gets an apostrophe in front, since a manager types their own name. The hidden
test listings are in neither, and are linked under the count.

**One listing,** `/edit/listings/?l=<key>` (`p:` or `c:` and its id): its page on the site, "Open on GitHub" (the line its
record starts on in the data file, as of the last publish), the day its facts were last checked and what isn't posted; its
claim; premium, with a sign-up nobody has paid for; the space answer, or when the last one ran out; asks by school, with
the answer given; its numbers for 30 days, and month by month with the schools its visitors saved while it is premium;
its words, offer and photos, approved or waiting; its events and where each stands, how many it can have, and where they
are brought in from; what its managers sent, in the words Updates to approve uses; and reviews on the site, being checked
or held. The numbers, space, asks and events are worked out by the API's own functions, pasted into the page by the
build (`apiFunctionsPhp()` and `apiConstsPhp()`), so the team and the listing's manager are given one answer.

**With `decide`** the same pages also show each manager's name and address (in the download too), what a manager wrote,
the photos, a payment held for it, and the buttons Claims has: Take the claim away with its reason, Give it to an account
by hand, Make it premium, Turn premium off, and "Events: up to 10". Each posts to `/edit/claims/`, which checks and does
it as always, and comes back to the listing's page with what it said (`back`). Without `decide`, names, addresses and
words aren't read from the database at all.

**What the team did** (step A4), at the foot of a listing's page, for someone with `decide` or `publish`: the last ten lines
about it on Who did what, with the day, who and what: a claim approved or taken away, an update applied, a photo
published, premium turned on. It says what the team did, never what a manager or a family wrote. For someone with
`publish` a link opens them all there. A download with managers' names and addresses in it is a line on Who did what too;
one without isn't. See "Who did what" in `docs/setup.md`.

**An event's title** is a manager's words too. Without `decide`, an event that isn't on the site (waiting, held, declined,
taken back, on its way, or over, when its page has come down) shows only its kind, its day and where it stands; one that
is on the site shows the title and kind families see there, from the build, even while new words for it wait. A title
declined for naming a child or a person (`child-named`) shows to nobody, an owner included: that event is its kind, day
and state. While one like that still waits, someone with `decide` reads it, because they decide on it. Updates to approve
shows someone without `decide` a waiting event the same way.

**Things are still decided where they were:** Claims, Updates to approve and Premium listings. Every listing name on those
three opens its page here, and its page links to each of them.
