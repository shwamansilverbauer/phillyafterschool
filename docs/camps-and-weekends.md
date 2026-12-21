# Summer camps and weekend classes

## Summer camps

Summer camps are their own list, in `data/camps.json`. `/summer-camps/` lists them as rows (name, a line, the
weeks, ages, grades, neighborhood), and a camp with no `program` has its own page at `/summer-camps/ID/`
(`campPage()`; a camp tied to a program is that program's Summer section, see "Program pages") with
everything it posts, the weeks it runs, the camps closest to it, and the tools to suggest an update or claim it. Nothing in the file is tied
to a school or to the after-school pages.

**Free and low-cost camps** (`/summer-camps/free-and-low-cost/`, `freeCampsPage()`) is built from the same file: the
free camps; camps with a posted `weekly` of $250 or less (`LOW_WEEKLY`), cheapest first; camps whose `aid` offers help
with the cost to families who need it (scholarships, financial aid, fee waivers, a sliding scale, a subsidy:
`HELP_WITH_COST`; a sibling or early-bird discount alone doesn't count), each row's line being the camp's own words
about it; and the programs whose `daysOff.cost` says free, each row starting with that cost line (some are free only
for students at the school). The camps list and the days-off camps page link to it. With fewer than three to show it is
marked noindex, left out of the sitemap and not linked. `weeks` and `free-and-low-cost` can't be a camp's `id`.

The file has:

- `season`: the summer most listings describe (`2026`). A camp whose own `season` is later shows a yellow
  "Summer 2027" pill; the rest say "2026 details".
- `camps`: one entry per camp. `id`, `name`, `what`, `types` (the same list as programs, plus `nature` and
  `daycamp`), `ages` (as the camp states them), `ageMin` and `ageMax` (years; the grade picker is worked out from
  them: pre-K is 3 and 4, kindergarten 5, 1st grade 6), `season`, `weeks`, `hours`, `extended` (before and after
  care), `cost`, `weekly` (the lowest regular full-day week, a number), `price` (`free` or `paid`), `aid` (when it or
  `cost` names financial aid, a scholarship, tuition assistance, a sliding scale, pay-what-you-can or a subsidy,
  the listing counts under the "Free or offers aid" filter; discounts don't count),
  `address`, `neighborhoods` (grouped into parts of the city by `CAMP_AREAS` in `build.mjs`; leave it empty for a
  camp that runs all over), `phone`, `website`, `registerUrl`, `signup` (what the camp says about when sign-ups
  open), `dates` (specific sign-up dates, each `{ "date", "label", "kind" }`: shown with "Add to calendar", emailed to
  the camp's followers and listed on `/sign-up-dates/`; `kind` is `open`, `early`, `aid` or `last`, as a program's
  `register.dates` in `docs/listings.md`), `updates` (short dated notes emailed to its followers; see "Dates by email"), `note` (the
  yellow caution), `program` (the id of the same provider's school-year listing), `sources`, `checked`.
  A camp's `id` is its address (`/summer-camps/ID/`) and what followers and saved summers point at: never change one.
- `check`, on every camp: the quickest way to read it again. `url` (the one page to open), `how` (`fetch`,
  `browser` or `person`), `look` (where on the page the weeks and price sit) and `notes` (what tripped us up).
- `town`, `bus`, `vouch`: see "Camps outside the city" and "Who stands behind a camp" below.
- `todo`: camps known to run in the city or within reach that haven't been read yet, with why. `dropped`: camps
  looked at and left out, with why.
- `makers` and `sweeps`: the camp run's own lists, see "Finding camps" below. Neither is shown on the site.

**Camps outside the city** (December 2026). A day camp just outside Philadelphia is listed when it is within 15 miles
of City Hall, in Pennsylvania or New Jersey (`CAMP_REACH` in `build.mjs`; Miquon Day Camp is 9.7 miles out, Cherry
Hill 7, Moorestown 11). Farther out it is listed only with `bus`: what the camp's own site says about its bus stops
in Philadelphia, shown as "Bus from Philadelphia". Such a camp has:
- `town`: "Conshohocken, PA" or "Cherry Hill, NJ".
- `address` written with its town and ZIP code ("2025 Harts Ln, Conshohocken, PA 19428"). The town stays part of the
  address's key in `data/geo.json` (`scripts/addresses.mjs`), so a Moorestown Main Street is never placed on
  Manayunk's; `scripts/geocode.mjs` looks it up in that town. A Philadelphia address keys as it always did.
- no `neighborhoods`. Its area in the filter is "Pennsylvania suburbs" or "New Jersey" (`OUTSIDE_AREA`), its page
  says "Outside Philadelphia" and its title "near Philadelphia", and the summer planner shows its town.

The build refuses an outside camp without `town`, a `town` its address doesn't carry, neighborhoods on one, and one
more than 15 miles out with no `bus`. The lists still sort by distance from a parent's ZIP code, so a South Philly
family sees a camp in Conshohocken among the rest, by how far it is. The gate's map check takes a new place up to 16
miles from City Hall.

**A camp that asked to be listed** (`travel`, December 17, 2026). When a camp (not an after-school program) reaches out
to be listed itself, is close enough and looks reputable, Josh is happy to add it as an option for families willing
to drive, even a little past 15 miles. Such a camp carries `"travel": true` and may be up to 25 miles from City Hall
(`CAMP_REACH.travel`). Its page says "a drive from the city" beside "Outside Philadelphia", and has a "Getting there"
row: about how many miles it is from City Hall, a little past what the site usually covers, and that the camp asked
to be listed (`travelLine()`; the wording is editable on `/edit/`). Everything else about it is as for any camp
outside the city: its `town`, a `vouch`, and only what its own site says. The build refuses `travel` on a camp
inside the city, any value but `true`, and a camp more than 25 miles out. The runs never add `travel` themselves: a
camp that asks goes to Josh, and the gate holds a place past 16 miles for him anyway. The first is Medical Explorers'
three-day camp in Bensalem, 15.9 miles out.

**Who stands behind a camp** (`vouch`, December 2026). Camps aren't overseen the way schools are, so a new camp goes
up only when someone outside it stands behind it, and the gate checks that itself (see "What the gate checks" in
`docs/listings.md`). `vouch` is one of:
- `{ "kind": "city", "url" }`: the City's own page names it (Parks & Recreation, the Free Library).
- `{ "kind": "school", "url" }`: a school's own site names it or links to it.
- `{ "kind": "provider", "url" }`: a page on the site of a program already listed names it. A camp on that
  program's own website needs no vouch.
- `{ "kind": "aca", "url" }`: its page on the American Camp Association's Find a Camp, showing "Accredited". Any
  camp may list itself there for free, so a listing without that word doesn't count.
- `{ "kind": "nonprofit", "ein": "231234567" }`: run by a registered nonprofit in Pennsylvania or New Jersey,
  checked against ProPublica's copy of the IRS filings; the camp's own site must name that organization.
- `{ "kind": "guide", "url" }`: a camp roundup written by one of a few newsrooms that don't take money for coverage
  (`camps.guides` in `scripts/gate.config.json`: The Philadelphia Inquirer, Billy Penn, WHYY, Philadelphia
  Magazine). Never their paid pages: each guide's `skip` paths (Philadelphia Magazine's `/sponsor-content/`, the
  Inquirer's `/sponsored/`) and any page that says it is sponsored or paid (`camps.paid`). Philadelphia Family is
  left off: its camp guide mixes a paid member directory and paid camp stories with no label, so the gate can't
  tell the two apart. The years a camp's own page has been up don't count (an earlier version of this rule took the
  Internet Archive's copy as enough; Josh ruled that out the same day).

A camp in New Jersey must also hold the state's youth camp license: New Jersey's Department of Health licenses and
inspects summer youth camps and lists them (njgov.healthinspections.us). That list sits behind a bot check the gate
can't read, so the camp run looks a New Jersey camp up there in a browser and leaves out one it can't find. Pennsylvania
has no such list for day camps.

The camp's page shows it as "Backed by" (`VOUCH` in `build.mjs`, editable on `/edit/`) with a line under the camp:
we list camps from their own websites, a new one only when someone outside it stands behind it, and we don't inspect
camps, so ask about staff background checks. A vouch never supplies a published fact. Camps listed before December
2026 have none yet; the camp run adds one when it re-reads them. A new camp whose site asks to be paid by Venmo, Zelle
or Cash App, or gives only a free email address and no street address, is held for Josh whatever stands behind it.

**Finding camps.** Most good camps aren't tied to a school, so the camp run finds them in a set order: the trusted
lists (the City's Parks & Recreation camps, the Free Library, the District's summer programs, the American Camp
Association's Find a Camp for the counties around the city, its accredited camps only), then `makers`, then
`sweeps`. Parents add to it too:
"Suggest a camp" on the camps page, and in the summer planner "Don't see your camp?" and, under a week with a camp
written in, "Is it a camp? Suggest it" (the name goes to the suggestion form on the device, never in the address).
- `makers`: places that run camps, `{ "name", "kind", "website", "town", "camp", "checked", "note" }`. `kind` is one
  of `MAKER_KINDS` (school: independent and Quaker schools; nature: nature centers, arboretums, museums and zoos;
  college; community: Ys, JCCs, Boys & Girls Clubs, township rec departments; arts; sports; city). `camp` is the
  camp's id once it is listed, `checked` the day the run last looked (null before). The run checks those never
  checked first, then any not checked in a year.
- `sweeps`: `{ "kind", "area", "done" }`, a kind of place in one area ("nature", "Delaware County, PA"). One or two a
  night, each a search that adds places to `makers`, never a camp by itself; `done` is the day it ran (null before),
  and a sweep comes round again a year later. The file starts with every kind across Philadelphia and the six
  counties around it.

Only what a camp's own site says goes in. To update a camp: open `check.url` the way `check.how` says, change the
fields, set `season` to the summer the page now describes, set `checked` to today, and fix `check` if the page moved.
The build writes the whole worklist into `data/check.json` under `camps`, oldest summer first.

**What a camp told us** (`told`, since step M1). A camp's manager can send a written update from its listing tools;
the queue run reads it into the camp's fields, and once the manager confirms it (or Josh applies it) the camp carries
a `told` entry in the same shape as a program's: `{ "on", "by": "program manager", "how", "fields", "says" }`. The
fields it covers are the camp's own word: the camp run and the monthly check never change them from the site, and a
disagreement goes to Josh. The build checks each entry as it checks a program's, and lists them in `data/check.json`
under "told" with `"camp"`. The fields a confirmed update may set on a camp are `weeks`, `runs`, `skips`, `hours`,
`extended`, `cost`, `weekly`, `signup`, `dates`, `registerUrl` and `season` (see "A written update, read back to the
manager" in `docs/program-managers.md`). The build also checks `runs` (pairs of days) and `skips` (days) are in shape.

**A camp's own tools** (step M2, with the switch `moreFields` on). A claimed camp's Update tab on `/managers/` (with
`listingPage` on, step M3, its "Days, hours and price" part) has its
weeks (the first and last day, and a box for each week between to tick the ones off), hours, early and late care,
the price of a week and the price line, and its sign-up dates. The site writes them in this file's shapes: `weeks` as
one range the schedule reads ("June 14 to August 20, 2027, no camp the week of July 5"), with `runs` and `skips` when
there are weeks off or the camp already had `runs`; `season` from the year of the weeks; `hours` as "9 am to 3 pm". They
publish as a confirmed update does, with a `told` entry, so the camp run leaves them alone (see "More of the listing in
its own fields" in `docs/program-managers.md`).

**The summer schedule** (`/summer-schedule/`, the planner) and **the weeks chart** (`/summer-camps/weeks/`, "When
each camp runs", for everyone; `summerWeeksPage()`) are built from the same file. They lay out the coming summer as weeks,
Monday to Friday, from the week of the district's last day (`lastDay` in `data/days-off.json`) to the week before
Labor Day, and works out which of those weeks each camp runs:

- The weeks come from the first date range in the camp's `weeks` line, so write it as "June 8 to August 28, 2026".
  Weeks off are read from the same line when it says "none June 29 to July 3", "no camp June 29 to July 3" or
  "none the week of June 29". A single day off ("no camp July 3") doesn't cancel the week.
- A camp whose weeks aren't one range (four separate weeks, say) carries `runs`: a list of
  `["first day", "last day"]` pairs, with optional `skips` (any day in a week it doesn't run). `runs` replaces what
  the `weeks` line would give. If its dates aren't in the camp's `season` year the build says so and ignores them,
  so update `runs` whenever `season` changes.
- A camp whose `season` is the coming summer shows its real weeks (green). A camp still on last summer is moved 52
  weeks on, to the same week of the calendar, and marked as last summer's dates (blue). Anything older, or a line
  with no date range, has no weeks and sits under "No dates listed yet"; a parent can still add it to a week.
- The page has a chart of every camp by week, which works without JavaScript, and "Your summer", where a parent adds
  camps to weeks from each week's list or by tapping the chart. Each camp card on `/summer-camps/` has "Add to your
  summer" (`summer-schedule/?add=ID`).
- **Children.** A summer belongs to a child, and the children are the same ones as in the week builder and the
  day-camp plan (`pas-rosters` in the browser). Each child carries `sum`: `{ y: 2027, w: { "2027-06-07": [camp ids] },
  age: "7" }`. "Add a sibling" adds a child; a first name is optional and typed on the page. A child with an
  after-school roster can only be removed on the week builder, where share groups are told. A summer stays in the
  browser unless its owner keeps it in their profile (next point). It is never part of a share group.
- **Kept in a profile, by itself.** Signed in, the summer keeps itself in the parent's profile with nothing to press
  (`#sum-profile`, drawn by `groups.js`, which the page loads; see "Plans keep themselves" below). The server holds
  one summer per account (table `summers`): the year, and for each child a first name and camp ids by week. Ages, the
  calendar's title and photos never leave the device. While it is kept (`sumProf` in `pas-rosters`), changes are sent
  a moment after they're made (`summer_save`); a newer copy in the profile replaces the one on the device at the next
  visit. `summer_delete` ("Take it out of my profile") takes it out; deleting the account deletes it. No action
  shares a summer or reads someone else's.
  Signing in from the box goes to `/account/?next=summer` (or `/register/`) and comes back.
- **Add to calendar** saves `summer-2027.ics`, made in the browser: one Monday-to-Friday entry per camp week, titled
  with the child's name and the camp. The day-camp plan has the same button (`days-off.ics`, one entry per planned
  day). `saveCalendar()` in `site.js` writes both.
- **Share/Save** is the planner's fourth view (`data-view="card"`; it is never the view the page opens on, and
  before anything is planned it only says what it is for, `#sum-share-empty`). It holds the tools row (share the
  plan, add to calendar, copy, print, clear), the profile box, and **Make it a calendar**: the plan drawn as a
  picture, like the week card: the whole summer on one card (a row a week, a column a child), or a card for each
  month (Monday to Friday, a bar for each child's camp). The tools row shows on this view only; the weeks are out of
  the way (`.card-view` on the planner). The days-off planner has the same
  view. The title defaults to
  the children's names ("Sam and Rae's summer") and can be typed over (`sumTitle`, kept in the browser). A photo can
  go in the corner; it is drawn in the browser and never saved or uploaded. The pictures can be saved one at a time
  or all at once, shared, copied or printed.
- **Sharing a picture** (this card, the week card and the day-camp card) goes through `pictureSharer()` in `site.js`.
  Safari only opens a share sheet from inside the tap, so each card keeps its picture ready after every redraw and
  hands it over at once. If the sheet can't open (some in-app browsers), the card says so and points to "Save as
  image".
- The one analytics event is `pas_summer` with an `action` (add, remove, age, sibling_add, copy_sibling, copy, share,
  calendar, card_save, card_share, card_copy, card_print, print, clear, profile_keep, profile_put, profile_stop, suggest_camp), the camp id, the week number and how many
  children there are. A tick (signed_up, signed_up_undo) sends neither the camp nor the week. Names, titles and photos are never in it, and the whole section is masked in recordings.
- The schedule switches to the next summer on September 1.

## Weekend classes

A listing in `data/programs.json` with a `weekend` block shows on `/weekends/` and gets a "Weekends" row on its own
page: `{ "summary": "...", "days": ["sat"], "term": "Fall 2026: ...", "cost": "...", "note": "...", "url": "https://…",
"sources": [...], "check": { "url", "how", "look", "notes" }, "checked": "YYYY-MM-DD" }`. A place that only runs on
weekends (or only weekends and day camps) leaves `schools` as `{}`, like a day-camp-only listing.

Weekend classes go by where they are, not by school. `/weekends/` is one A to Z list of rows (name, a line, the
days, the neighborhood; `listRow('weekend', …)`), filtered by age, type and part of the city (the `CAMP_AREAS` list
the summer camps use, worked out from each listing's `neighborhoods`), and a parent's saved school never narrows
it. Each neighborhood page has a "Weekend classes" section: the places in that neighborhood, then a section of the
rest of that part of the city. A neighborhood that isn't in `CAMP_AREAS` falls under "Elsewhere in the city", so
add new ones there: the build prints a note naming it, and the gate holds a camp run's whole pull request for that
note until the neighborhood is added (by its own small code pull request). Southwest Philadelphia's neighborhoods go
under West Philly (Elmwood, beside Cobbs Creek), and upper North Philadelphia's under Kensington, Fishtown and North
(Olney, beside Fairhill), rather than as areas of their own.

Optional `"times": { "sat": "9:30 am to 12:30 pm", "sun": "..." }` gives the short time shown in the week builder
and on the card when a parent has typed nothing of their own.

**Set by the program's manager** (step M2, with the switch `moreFields` on). A claimed listing's Update tab (with
`listingPage` on, its "Days, hours and price" part) on
`/managers/` has its weekend classes: the days, each class's start and end (with its ages when a day has more than
one: "10 am to noon (ages 6 to 10), 2 to 4 pm (ages 11 and up)"), what the classes are, the sessions (a name, the
first and last day, the days off inside it, written as the `term` sentence: "Spring 2027: March 21 to June 6, with no
class March 28 or May 9."), and the price for a session. A listing with weekend classes and no weekday program no longer
sees the weekday boxes there. A listing without a `weekend` block can add one; that always waits for Josh, and Apply
gives the block its `url` and `sources` (the listing's own website). Each change carries a `told` entry, so a check
leaves those fields alone (see "More of the listing in its own fields" in `docs/program-managers.md`).

A place found in a sweep for weekend classes, where nothing else about it has been read, carries
`"scope": "weekend"`. Its page then says only its weekend classes have been read, instead of saying it has no
weekday program. Take the field off once its weekday classes have been checked against the schools. The same
goes for a place found for its day-off camps alone: `"scope": "dayoff"` makes the page say only its camps on
days off have been read.

**Weekends in Build your week.** The board has an "Add Saturday and Sunday" button under the weekdays. Weekend picks
are kept beside the weekdays, not in them (`board.wk = { sat: [], sun: [] }`, each entry a program id, or
`id~what the parent typed`), so pickup, the cost estimate and the week roller never see them. A weekend pick has no
school and no pickup label. The Weekends section of a program's page has an "Add Saturday to your week" button
(`board/?wk=ID&day=sat`; one per day it runs). The card is one image for the whole week: with weekend picks it grows by one row,
Saturday and Sunday side by side under Friday; without them it is the same card as before. In a profile or a
shared week the weekend travels as two more days, `sat` and `sun`, holding program ids only: the server drops
what a parent typed, and any program that has no class on that day. Weeks saved before this open unchanged.
