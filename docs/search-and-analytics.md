# Search engines and analytics

## Parents and program managers, told apart

Every account is one or the other. A **manager** holds a claim (approved or waiting) or made the account on
`/managers/` (`users.origin`); everyone else is a **parent**. `role_of()` in `src/server/groups-api.php` decides,
and `me` returns it as `role`. Four places use it:

- **The numbers page** (`/edit/stats/`): tiles for parents and for program managers with an account, and rows
  for new accounts of each kind per day (`account_parent`, `account_manager`). This is the exact count.
- **Tag Manager, GA4.** Before Tag Manager loads, every page that loads it pushes `pas_role` (`visitor`,
  `parent` or `manager`) and `pas_signed_in` (`yes` or `no`) to the data layer (`roleHead` in `build.mjs`). The
  word comes from `localStorage` (`pas-role`), written by `noteRole()` in `src/groups.js` after a sign-in on this
  device. The import file sends them with every page view and event as `visitor_role` and `signed_in`; register
  both in GA4 (Admin > Custom definitions) as event-scoped dimensions. `pas_signup` carries `role` (which page:
  `parent` for `/register/`, `manager` for `/managers/`) and `account` (`new` or `returning`).
- **Clarity.** The same script sets two custom tags, `role` and `signed_in`, so recordings and heatmaps filter by
  them (Filters > Custom tags). Nothing to set up.
- **Klaviyo.** An account goes onto the accounts list with `has_account: true` and `role`, and its profile also
  carries `home_school` and `neighborhood` when the account has them. A manager's profile
  also gets `claimed_listings` (the names of the listings they hold), updated from `/managers/`. Segment on
  `role equals manager` or `role equals parent`. People who only asked for dates by email have no `role`: they
  are on the dates list with `school`, `programs` or `camps`.

It is a word for counting: no name, address or listing goes to analytics with it. The privacy page says so.

## Where a sign-up came from

Step P9a of the master plan. A link can say where it was shared, and the first one that brings someone here is kept with
the account they make, once, as a word and a school. It answers one question: which ways of telling families work.

- **What a link says.** `utm_source` is one of nine words, and `utm_campaign` the id of the school the link was for, when
  it was for one: `/nebinger/?utm_source=group&utm_campaign=nebinger`.

  | `utm_source` | A link shared |
  |---|---|
  | `captain` | by a school's captain (step P9c) |
  | `school` | on a school's own page or in its newsletter (the share kit's newsletter message) |
  | `provider` | by a program, to its families (the line under Spread the word and in the claim emails) |
  | `flyer` | as a flyer's QR code (the premium flyer's, in `flyer()`, and the share kit's, `utm_medium=qr`) |
  | `social` | in a social post |
  | `group` | in a class chat or a parent group ("Send to other parents at your school", and the share kit's chat and Facebook messages) |
  | `press` | in a news story |
  | `email` | in an email. The date emails say `klaviyo` (`mailUrl()` in `build.mjs`), which counts as `email` |
  | `paid` | in an ad |

  Anything else is no source of ours and leaves nothing behind: the home screen's own tag, a shared week card's or summer
  card's, an ad network's. The outreach emails' links carry no tag (Josh, Dec 9, 2026), so those sign-ups are direct.
- **In the browser** (`SOURCES` near the top of `src/site.js`): the first tagged link a visitor arrives by is kept in
  `localStorage` as `pas-src`, `group:nebinger` or just `flyer`, on whichever page it opened. A later one doesn't replace
  it, a plain visit before it doesn't count as one, and someone signed in leaves nothing. It goes from the browser once
  anyone signs in there.
- **At sign-up.** Both sign-in forms (`signInBox()` in `src/groups.js`, and the review form's in `src/site.js`) send it as
  `source` with `login_start` or `login_google`. `signup_source()` in `src/server/groups-api.php` checks it against
  `SIGNUP_SOURCES`, the same nine words (a test compares the two lists), and drops a school with no page here. It waits
  on the sign-in email's row (`logins.source`), so an account finished from the email's link on another device has it
  too. `sign_in()` writes it when it makes the account, beside `users.origin`: `users.source`, one of the nine or
  `direct`, and `users.source_school`. Nothing changes it afterwards, and it is deleted with the account. An account from
  before this was built has `''` and is in none of the counts.
- **In GA4.** `pas_signup`'s last step (`signed_in`, for a new account) carries `signup_source`, the word the account
  keeps and never the school: the server's answer gives it. The two splits don't agree, and By school is the one to go
  by. GA4 only hears about a sign-up finished on the sign-up page or the managers' page, by the code or with Google
  (`signupStep()` in `src/groups.js`), so it counts fewer: not one finished from the email's link, in the review form or
  in the sign-in box of any other page. One new dimension, a row to add on the Dimensions tab of the GA4 Admin sheet, and
  the Tag Manager file to import again.

## Numbers by school

`/edit/stats/schools/` ("By school" in the admin's side menu; step P9a; `src/server/edit-schools.php`, built by
`editSchoolsPhp()`). It opens with `numbers`, only reads, and shows counts, never who. Four parts:

- **The number to watch:** families who planned or followed something in the last 30 days (`families_active()` in the
  API; the morning summary leads with the same one). A family is a household, so two co-parents are one. Following is
  any follow begun in those days, by an account that isn't a program manager's. Planning is a week, a summer or a days-off
  plan kept or changed, or an event put on My kids' calendar, in those days.
- **How planning is counted.** Families' kept plans are never read to count them (rule 6 in the master plan's "Rules for
  every step"). When a plan is saved, `planned_today()` writes that day in `users.planned`, over the one before it: a
  date, nothing about the plan. Looking at a plan isn't planning, and all three planners save when they are only opened,
  so the page says itself whether the family changed anything: `changed`, worked out in `src/groups.js`.
  - **Build your week** sends its kept weeks along on `sync`, which counts only when `changed` is true. A week changed
    with no connection is found at the next visit, by comparing it with the profile's copy. Only picks the site still
    lists are compared (`listed()`), because the server drops a program at a school it has left, or a weekend class on a
    day it no longer meets, and the page keeps it.
  - **Days off and summer** (`keepPlan()`) send `changed` with `daysoff_save` and `summer_save`, which count unless it is
    exactly `false`. As the page opens it compares its plan with the profile's copy (`samePicks()`), by the picks and
    ticks it can still show: a day gone by, a camp no longer listed, a child added with nothing planned or a child's name
    is no change. When those are the same, everything the page sends says `false` until the family changes something on
    it: the save as it opens, a second one because the first was slow, and the one as the page is left. If the profile can't
    be read there is nothing to compare, so nothing is sent until the family changes something, and the next visit looks
    again.
  - **A save that doesn't say** counts: a tick on the To do page or My kids' calendar, and an older copy of the script.
    So do a first save and a change made with no connection or signed out, once it reaches the profile.

  Counting starts the day this went live (`numbers_since` in `meta`, which the page shows), and a plan kept before then
  counts once it is changed.
- **The ladder** each school climbs, five steps in order: its page is live; ten accounts have saved it as their school;
  it has a captain; a program that serves it has claimed its listing; its programs have three reviews between them. A
  school stands on the last step it reached with none missed below (`school_ladder()`, with what each step asks for in
  `LADDER`). Captains come with step P9c: until then `captains` is `null`, the step is passed over, and the page says so.
- **Where new accounts came from:** each word above, over 7 days, 30 days and since the first one was kept, with the
  schools whose links they were. Parents and program managers both.
- **Every school with a page,** the furthest up the ladder first, then the most saved, then A to Z: its step and what's
  next; the day its page went live (`added` in `data/schools.json`; the first five went up before that was kept); the
  accounts that have it as their school; the families among them who planned in the last 30 days; the accounts that
  follow its dates or get its Sunday email (`s:` and `w:` follows); the claimed listings among the programs on its page
  (running there, picking up there or near it); and those programs' reviews on the site. Saved, planned and follows come
  from `school_numbers()` in the API, so anything that counts a school later gives the same answer.

## Search on school pages

Step P9e of the master plan, behind the `"schoolSearch"` switch. Parents search for a school by name ("nebinger after
school", "who picks up from coppin"), so each school's page answers those questions. With the switch off, every page is
as it was before.

- **Quick answers** (`schoolQuestions()` in `build.mjs`, `#questions` on the page, above This week, with a link to it by
  the "This week" line near the top). Up to four questions, each from data the page already holds: what time the school
  lets out (`dismissal`, `dismissalNote`), who picks up and which programs run at the school (the links' `relation`), and
  the next day off (the school's own `calendar`, or the District's for a District school; in the middle of a break, the
  break and the day after it). Each sentence is one template for every school, edited on `/edit/`. A question the data
  can't answer isn't asked: no dismissal question for a school that posts nothing about it, and no day off for a charter
  or a private school whose own calendar isn't in `data/schools.json`, since the District's may not be its.
- **The same answers as `FAQPage` markup** (`questionsLd()`), made from the same sentences, so what a search engine reads
  is what the page says. Google stopped showing questions and answers under its results on May 7, 2026, so this won't
  put a drop-down in Google. The questions on the page itself, and their plain answers, are the part that counts.
- **Titles that say what parents type** (`schoolTitle()`), and only what the page has:

  | The school has | Its title |
  |---|---|
  | programs in the building, and pickup | After-school programs at Nebinger, and who picks up |
  | programs in the building only | After-school programs and aftercare at Potter-Thomas |
  | pickup only | Who picks up from Columbus Charter: after-school programs |
  | neither | After-school programs near … |

- **Links between a school, its neighborhood and its kinds of program.** "Keep looking near Nebinger" (`#keep-looking`,
  the last thing on a school's page) has its neighborhood's page and a chip for each kind of program it has; a
  neighborhood's page has "What runs in …, by kind" (`#kinds-here`); a kind's page has "… by neighborhood"
  (`#type-hoods`), the ones with the most first. Every link is a page's own address, with no filter in it, so each page
  has one address in search.
- **`Event` markup for a summer camp** (`campEventLd()`), on its own page, or its program's page when the camp is tied to
  one. The event is the camp: its first and last day, its street address (or addresses) and its price a week, with
  `offers.validFrom`, the day sign-ups open. A camp gets it only when its next summer's dates are exact, it has a street
  address and a sign-up opening is still ahead (`kind` `open`; the last one, when it opens to members first). Google's
  rules want a real event at a place, and say a sale or a deadline isn't one, so a sign-up day is never the event. An
  early price, an aid deadline or the last day to enroll never goes in: they need an account
  ("Sign-up dates need an account" in `docs/pages.md`). After-school programs have no single first and last day, so they
  get none.

## Searches that found nothing

Also step P9e, and also only while `"schoolSearch"` is on. When words typed into a list's search box match nothing, on
that list or past its filters, they may be a program the site is missing, so they become a lead for the queue run.

- **Which lists.** The ones marked `data-leads` by `filterBar()`: a school's page and `/programs/` (`after`), weekend
  classes (`weekend`), day camps (`off`), summer camps (`summer`), and the kinds' and By day pages (`all`). Not the
  sign-up calendar, the bulletin or one day off's page: nothing matching there doesn't mean the site is missing it.
- **What is sent.** Three seconds after the typing stops (or on leaving the box), `src/site.js` posts the words, the kind
  of list and the school whose page it was to `?action=search_miss`. The same words go once from a device: it remembers a
  number made from them (`pas-miss` in `localStorage`, the last 60), not the words. A browser a script drives and a
  device signed in to `/edit/` send nothing, as with the other counts.
- **What is kept** (`search_misses` in the accounts database): the words, the school, the kind of list, the day and a
  count, for 90 days (`QUEUE_SEARCH_DAYS`). Nothing about who typed them. `search_words()` in `groups-api.php` keeps
  only 3 to 40 characters and five words at most, and drops an address, a long number, "my son …" and the like, and
  whatever the review rules catch (a link, contact details, a person named by a title, strong language, text to an AI).
  At most 20 an hour are kept from one internet address.
- **What the queue gets** (`queue_searches()` in `queue.php`): words typed at least twice (`QUEUE_SEARCH_MIN`), so a
  child's name typed once never leaves the host, with how many times, on which schools' pages and on which kinds of list.
  A plain name can't be told from a program's by a rule, so the run's instructions cover it: it never looks one up and
  writes it nowhere. The words are typed by parents, so they stay in the private repository: a run never puts them in a
  pull request, a commit or the evidence.
- **What the run does** (kind `search` in `docs/runs/queue-run.md`): up to five a run, the most typed first, only in the
  room the other items leave. It looks for the program's own site and works it like a suggestion, or answers that it is
  already listed or there is nothing to add. Words it has settled come back only if they are still being typed next
  school year (the item's id has the year in it). Nobody is emailed, and nothing goes to Needs you.
- **Seeing them:** `/edit/queue/`, as "A search that found nothing", with "Not for the run" to take one off.

## Being found by search engines

All built by `build.mjs` unless it says otherwise.

- **Titles and descriptions that fit a results page** (`scripts/snippets.mjs`, used by `layout()`). Google shows
  about 60 characters of a title and 155 of a description and cuts the rest with "…". So the site's name goes after a
  title (" | Philly After School") only when both fit in 60 (`withSiteName()`; `firstFit()` picks the first wording of
  several that fits, as neighborhood, type and camp titles do), and a description that runs long is ended by
  `fitDescription()`: at the last whole sentence that fits, or else at the last colon, semicolon or spaced dash, or a
  comma (not one inside brackets or quotes, nor one that closes a hanging "and …" or "with …"), closed with a full
  stop. Only when nothing clean says enough (under 70 characters) is it cut at a word with "…"; that is a handful of
  pages with one very long first sentence. Before this the build cut every long description at a word and printed the
  "…" itself, which 612 of the 721 indexed pages showed, the home page included ("hours, cost, pickup and…"). A camp
  whose full description is too long puts its ages and weekly price in brackets after its name instead ("School of
  Rock Philadelphia (ages 7–18, $569 a week): …"). The home page's `WebSite` markup carries `alternateName`
  ("PhillyAfterSchool") beside its `name`, which Google uses with the title and `og:site_name` to pick the name it shows
  above the result in place of the bare domain.

- **Titles that say what parents type.** The home page's title is the site's name and `tagline` in `site.config.json`
  ("Philly After School: Philadelphia aftercare and camps", 53 characters: Google cut the old one, "…programs and
  camps", after 59). A program's page (`programTitle()`) starts with the program's own name, then Philadelphia, then
  what the page answers, in the first wording that fits in 60: "Zhang Sah, Philadelphia: after-school hours, cost,
  pickup", "LEGACY Champions on the Rise at OEC, Philadelphia". People look a program up by name, and a name alone can
  be another city's too. A name that already says Philadelphia or Philly isn't given it twice; pickup is said only of
  a program that picks up; words in brackets at the end of a long name give way (`titleName()`); a name that fills the
  line goes alone. A program that holds a summer camp says "summer camp" ("ZAZZ, Philadelphia: after school and summer
  camp"), with next summer's year (`summerYear`) once its camp's `season` reaches it. A camp's own page does the same
  (`campTitle()`), and a camp whose name already says "summer camp" takes the year itself rather than saying it twice
  ("Tyler Arboretum summer camp 2027, near Philadelphia"). The camps list's title always names next summer, with its
  description saying how many camps have posted it so far. A neighborhood's title (`hoodTitle()`) promises weekend
  classes or camps only where its page has them. A school with no page yet shortens the words before its name, never
  the name ("After school near …"). Before Dec 31, 2026, 292 of the 345 program titles didn't say where they were, 104
  ran past 60 characters, and most said "pickup" whether or not the program picks up. The free and low-cost camps page
  (`/summer-camps/free-and-low-cost/`, see "Summer camps") is there for searches like "free day camp philadelphia",
  and the sign-up calendar (`/sign-up-dates/`, see "The sign-up calendar") for "when does summer camp registration
  open philadelphia": its title is "When summer camp registration opens in Philadelphia (2027)", and its sitemap date
  is the newest check behind its dates.

- **Descriptions that say who a program picks up from** (`programDescription()`): what it is, then "Picks up from
  Nebinger, Meredith and 7 more schools.", then its other parts of the year, its grades and its last pickup, as far as
  155 characters go. When what it is runs long, that is the part that is cut, not the schools. "Parent reviews" is
  promised only once there is one. A neighborhood's (`hoodDescription()`) counts what is there and names a few.

- **The whole text in one place.** A row on a list opens a long day-camp or weekend summary (`firstSentences()` in
  `scripts/snippets.mjs`: whole sentences up to 140 characters, never a cut one) and the listing's own page has all of
  it. The same paragraph used to sit on up to five pages, and a search for CoCo Academy showed the STEM list instead of
  CoCo's page. The search box on a list still finds what it found: it reads the listing, not the row.
  **A row never reads surer than the full text.** After the opening it keeps any later sentence that says the program
  may not be running as listed (on hold, sign-ups closed, a day cancelled if too few sign up), has no room (full, sold
  out, a waitlist), or that what the site has is old or unconfirmed (no dates posted yet, a page that says two things,
  an entry from 2023, "so ask", "call to confirm"). The words are `UNSURE` in `scripts/snippets.mjs`, and they lean to
  keeping. A price, what to bring, extra care, a day it is known to be closed and the last day to register are left to
  the listing's page. A warning worded in a way `UNSURE` doesn't know is still dropped, so write one in the words above,
  or put it in the first sentence. Test 112 goes through every listing. Between #215 and this fix, both on Dec 31, 2026,
  21 of the 55 texts that were cut lost one, Skate the Foundry's camps on hold among them.

- **No page that only the sitemap knows.** The week-by-week camp chart (`/summer-camps/weeks/`) is linked from the camps
  list, the closings page (`/closures/`) from the day-camps and days-off pages (`closingsLine()`), and a school with no
  page yet from the schools closest to it ("Other schools close by", `schoolsBy()`: up to six within two miles, leaving
  out the ones kept out of search). Before, each of those schools had one link to it in the whole site.

- **Addresses in fields** (`placeLd()`): a program's structured data gives its street, town and state each in its own
  field, and both places of a program that has two.

- **Events** (step B1, while the switch is on): each event's page carries an `Event` in its structured data (name, start
  and end with Philadelphia's offset that day, place or online, organizer, price, and `EventCancelled` when it is), is in
  the sitemap with its real date, and has a link-preview picture. Once its day has passed its address goes to the
  listing's for good. `/bulletin/` is `noindex` and in no menu or sitemap until ten are coming up (`docs/events.md`).

- **A page for each day off still ahead** (`dayOffPage()`), at `/days-off/<name>-<date>/`, such as
  `/days-off/election-day-2026-11-03/`. Its heading names the day once and the lede gives the date, with the
  calendar's check date in the fine print at the end. It lists the camps whose own sites name that day (each card:
  hours, cost and ages as rows when the camp posts them, then the summary; "Save to your plan for Nov 3" first,
  then "Sign up on the camp's site", then "Full listing"), with the same search box and age, type and area filters
  as the list pages once more than two camps are posted (`filterBar()` + `itemAttrs()` on each card), then the
  programs that run days-off camps but haven't posted this one, and links to the day before and after. The title is what a
  parent would type ("Election Day 2026: day camps in Philadelphia", "MLK Day 2027", "Spring break camps"). A day with no camp posted yet is built but
  marked `noindex` and left out of the sitemap, so search engines aren't handed an empty page; it joins the
  sitemap by itself the first night a camp is posted for it. The days list on `/days-off/` and the next-day-off
  strip link to these pages. Once a day has passed its page is no longer built, and `.htaccess` sends its old
  address to `/days-off/` for good.
- **Dates in the sitemap that mean something.** Each address's `lastmod` is the newest real date behind that page:
  when a listing was last checked, a link last confirmed, a review published, a school added, a camp checked. A
  list page takes the newest date among what it lists. Pages that are only words (about, terms and the like)
  carry no date, and the privacy page carries `privacyUpdated` from `site.config.json`. Nothing is stamped "today"
  just because the site was rebuilt, since search engines stop trusting dates that always say today.
- **IndexNow** (`scripts/indexnow.mjs`, run as the last step of the publish job). Before publishing, the job saves
  the sitemap the live site is serving; after, the script compares it with the new one and sends Bing (and the
  search engines that share IndexNow) only the addresses that are new or whose date moved. `indexNowKey` in
  `site.config.json` is not a secret: the build writes it to a file of the same name at the site's root, which is
  how the search engine checks the note came from this site. If the key is taken out, nothing is sent. The step
  can't fail a publish. To see what would be sent without sending: `node scripts/indexnow.mjs old.xml
  dist/sitemap.xml --dry`. Google doesn't take IndexNow; it reads the sitemap.
- **A badge for every claimed listing** (the managers page, in `groups.js`). Any manager with a confirmed claim
  gets a small picture (`src/static/badge.svg`) and a line of HTML to paste into their own website, or a plain
  text link if their site can't take a picture. It links straight to their listing with nothing added to the
  address, so each one is a clean link to this site from a local program's own site. It is free and has nothing
  to do with premium.

## Analytics
`analytics/gtm-import-ga4-clarity.json` imports into the GTM container (Admin > Import Container, "Merge", overwrite
conflicting). It adds a Google tag, one GA4 event tag per event below, and Clarity. The GA4 and Clarity IDs live in the
"GA4 Measurement ID" and "Clarity Project ID" variables. Every event's parameters are `DLV - <name>` data layer
variables, so a new parameter means a new variable and a row on that event's tag. Clarity gets every `pas_` event by
name through one trigger (`CE - any pas_ event`), so a new event needs nothing on the Clarity side.

The GA4 property's own setup lives in a Google Sheet, "Philly After School GA4 Admin", with `analytics/ga4_admin.gs`
bound to it as an Apps Script (Extensions > Apps Script, plus the Google Analytics Admin API service, v1alpha). Its
tabs are the custom dimensions (one per parameter below), custom metrics, key events, "create event" rules
(`account_created`, `manager_account_created`, `listing_claimed`, `register_click`), property and stream settings
(retention, Google signals, enhanced measurement, data redaction), annotations and audiences. "Check GA4" reports
what differs; "Apply" makes GA4 match the sheet. It only ever adds dimensions, metrics, annotations and audiences;
key events and rules marked N are removed. A new parameter is a row on the Dimensions tab and an Apply. GA4 registers a
parameter name as a dimension or a metric, never both, so the Metrics tab's rows stay off while their parameters are
dimensions; a metric needs its own parameter name from Tag Manager.

Klaviyo's own site script (`static.klaviyo.com/onsite/js/<public key>/klaviyo.js`, keyed by `alerts.klaviyoKey`) loads on
exactly the pages Tag Manager does and never on the quiet ones, so a visit from a Klaviyo email is tied to its profile
and "Active on Site" works; the privacy page says so. It sends no events of its own.

Set `gtmId` to load Google Tag Manager on every page. Every page view and event carries `visitor_role` and `signed_in`
(see "Parents and program managers, told apart"). The site pushes these events to the data layer:

- **Finding things.** `pas_filter` (filter_type, filter_value, school): filter_type is `kind`, `date_kind` (the
  sign-up calendar's kind of date: `open`, `early`, `aid` or `last`), `plan` (its "On my plans": `any`, `after`,
  `weekend`, `off` or `summer`, never which listings), `event_kind` and `when` (the bulletin's: the kind of event, and
  `weekend`), `program_type`, `grade`, `age`, `relation`,
  `neighborhood`, `cost`, `day`, `space` (a school page's "Has space": `open`) or `school`. A Follow tapped on the sign-up calendar is `pas_alert_signup` with
  `place: dates`. `pas_filter_open` (school, from). `pas_search`
  (search_term, results, school) fires when someone pauses typing in a school page's search box; searches with zero
  results show what parents want that isn't listed (while `"schoolSearch"` is on, the queue run gets them too: "Searches
  that found nothing"). `pas_near` (from: school, me, zip, hood or off) and `pas_map_open`.
  `pas_hero_tab` (hero_tab: after, off, summer or weekend) when someone picks a tab of the home page search by hand, and
  `pas_hero_search` (hero_tab; place: zip, neighborhood or none; day_off: next, later or all, on the Days Off tab) when
  that search sends them to a list. Never which ZIP code or neighborhood. `pas_school_pick` (school,
  covered) when someone picks a school in the finder, `pas_school_request` (school) when they ask for one that isn't
  covered, `pas_school_save` (school) when they save a school as theirs, `pas_school_notify` (school).
  `pas_program_pick` (program_id, method): method is `home_search`, `roster_search`, `program_page`, or `plan_my_week` (from Kids' Playground's "Plan my week" classes, with the day picked). A name picked on the home page search's Days Off, Summer Camps or Weekends tab adds hero_tab (off, summer or weekend) and camp_id: a summer camp's own id, with program_id empty (even for a camp on its program's page). The tag manager's `pas_program_pick` tag doesn't send hero_tab or camp_id to GA4 until they're added to it.
- **Moving around a page.** `pas_page_view` (view) fires when someone switches a page's view by hand: the roster's
  `week`, `cost`, `card` and `keep`, or the day-camps page's `who` and `days`. It doesn't fire for the view a page opens
  on. (The planners' List, Month, Who's open and Make it a calendar switches report through `pas_summer` and
  `pas_dayoff` instead, as `action: view_list`, `view_cal`, `view_chart` or `view_card`.) `pas_menu_group` (group, open)
  is a section of the phone menu opened or closed. `pas_offbar` (action, day) is the next-day-off bar closed.
  `pas_home_screen` (action: shown, add, steps, dismiss, later or installed; platform: ios, android, mac or desktop; after: the event that
  brought the card) is the "Put it on your home screen" card.
- **Leaving the site.** `pas_outbound` (link_type, program_id, school): link_type is `register`, `website`, `calendar`,
  `review`, `camp` or, with `eventsFollow` on, `event` (an event's own link, with no id); school is empty on a program's own page. `pas_support_click` (plan: once or month, which of the
  Support page's two buttons), and `pas_support_thanks` (plan) once per checkout when someone comes back from paying a contribution on Stripe
  (`/support/?thanks=1&session_id={CHECKOUT_SESSION_ID}` on the Payment Link; `pas_test` marks a test-mode checkout
  and the tag skips it). The amount never reaches the page or analytics.
- **Planning.** `pas_board_add` (program_id, school, day, method, board, children) and `pas_board_share` (method,
  board): methods include `image_save`, `image_share` and `print`; `cta_click` is the "Share this schedule" button
  under the week, which leads to the card, a click rather than a share. `pas_theme_week` (theme, school, method).
  `pas_dayoff_pick` (program_id, day, method), `pas_dayoff` (action, days_planned, children), `pas_summer` (action,
  weeks_covered, children), `pas_todo` (action, and days or weeks: how many camp days or camp weeks were ticked as signed up on the To do page),
  `pas_group_share` (method), `pas_cheer` (what: a milestone celebrated once).
- **Passing a school's page on** (step P9b, with `shareKit` on). `pas_share` (method: `sheet`, the phone's share sheet;
  `copy`, copied where there is none; `copy_chat`, `copy_facebook` and `copy_newsletter`; `flyer`, `flyer_sheet` and
  `picture`, saved; place: `school`, `kit`, `saved` or `planned`, where the button was). Never which school. It reaches
  Clarity like every `pas_` event. No GA4 tag was made for it: what a share brings in is counted by the link's own tag,
  in GA4's traffic source and on By school.
- **Accounts and asking.** `pas_signup` (step, method, role, account, and signup_source on a new account's last step: see "Where a sign-up came from"), `pas_plan_tour` (planner, view: a signed-out
  visitor flipping through a planner's tour), `pas_plan_cta` (place, next; with sign-up dates needing an account the
  place is also `dates-listing`, `dates-week` or `dates-page`, from a lock, or the sign-up calendar's line or a locked row, and next is
  `d` or `dates`), `pas_account_ask` (place), `pas_favorite`
  (action, listing, place), `pas_alert_signup` (school, program_id, camp_id, place): the address is never sent to
  analytics. `pas_ask` (program_id, listing_kind): a question sent through a listing, never the question or who asked.
  `pas_request` (request_kind, step, program_type; Phase 14): a family asking a program for something.
  request_kind is `pickup`, `spot` ("Tell me when a spot opens") or `space` ("Ask about space"; both step C3); step is `asked`, `stopped` or `signin` (the sign-in form opened from the button);
  program_type is the program's first type. Never the school, the listing or who. Two new GA4 dimensions,
  `request_kind` and `program_type`, are rows on the Dimensions tab.
- **Events** (step B3, with `eventsFollow` on). `pas_event_follow` (follow_kind: `program` or `near`; program_type: the
  program's first type, or the kind of event followed, `all` for every kind), never the neighborhood or the listing.
  `pas_event_add` (method: `calendar`, My kids' calendar; `phone`, a calendar address opened; `auto`, a follow told to do
  it by itself), never which event. For managers, `pas_events` (step: `posted`, `page`, `sheet`, `approved` or
  `cancelled`), beside the finer `pas_claim` steps. One new GA4 dimension, `follow_kind`, is a row to add on the
  Dimensions tab; `program_type`, `method` and `step` are there already.
- **Reviews.** `pas_review_nudge` (nudge_action, program_id, nudge_place) and `pas_review_submit` (program_id, school,
  stars). `pas_suggest_submit` (suggest_kind, school).
- **Managers only.** `pas_claim` (step; with `shareKit` on, `kit_line`, the line for families copied; since Phase 14 also `ask_looking`, `ask_no`, `ask_answer_cleared` and
  `ask_pickup_now`, the answers under "Families asking", and since step B1 `event_start`, `event_sent`, `event_change`,
  `event_changed` and `event_cancel`, never the event's words; with `listingPage` on, step M3, opening a part of the
  listing's page sends the step its tab sent, `tab_over` for Families asking, Who's looking and the space row,
  `tab_events`, `tab_photos`, `tab_update` for Days, hours and price, `tab_word` for Spread the word and `tab_premium`,
  and a "What now?" button `now_asks`, `now_event`, `now_date` or `now_review`; with `listingFrame` on too, step M5, each
  item of the side menu sends its part's step when it's opened, on a computer as on a phone, so those counts rise on a
  computer, where the parts used to be open without a tap; and with `listingPage` on, step M4, premium inside
  the page: `spot_events`, `spot_photos`, `spot_numbers` and `spot_share` ("See how it looks" in a spot),
  `preview_premium` ("With premium" on "How families see you"), `premium_open` ("Turn on premium", "Finish signing up"
  or a free program's "Turn premium on, at no charge") and `premium_hide`; with `premiumCta` on too, step M6,
  `premium_cta` ("Get premium" or "Finish signing up" in the frame's bar; the second goes to the sign-up box, so it sends
  `premium_open` after it) and `tab_premium` when "What you get with premium" opens, the step the old Premium tab sent (a
  premium listing's "Your premium" sends it too, which the old tab never did); and with `eventsImport` on, step B2,
  bringing events in: `import_page_set`, `import_sheet_set`, `import_check_page`, `import_check_sheet`,
  `import_stop_page`, `import_stop_sheet`, `import_edit`, `import_approve`, `import_approve_all`, `import_skip`,
  `import_unskip` and `import_answer_update`, `_keep`, `_on` or `_cancel`, never a page's address or an event's words:
  the step field Tag Manager already sends, so nothing new to set up), `pas_premium` (step, plan), and the sale as GA4 ecommerce: `begin_checkout`
  and `purchase` with an `ecommerce` object; a Stripe test-mode checkout is marked `pas_test: true` and the tags skip it.
- `pas_role` (pas_role, pas_signed_in) is a state push, not a GA4 event: it updates the two variables above the first
  time a device learns which kind of account signed in.

Nothing pushed names a child, a parent, a camp someone's child is going to, or a listing where the rules say not to
(see "Privacy"). Listing counts are numbers only.
