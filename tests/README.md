# Tests

Everything here runs on the machine it is started on, against a copy of the site built for one fixed day. Nothing
reaches phillyafterschool.org, the mail service, Google, Klaviyo, GitHub or anyone's inbox.

```
node tests/run.mjs               everything (about half a minute)
node tests/run.mjs api-plans     only test files whose name contains the word (any number of words)
node tests/run.mjs --list        the tests, without running them
node tests/run.mjs --keep        leave the local server up afterwards, with its address
```

They also run on every pull request into `main` (`.github/workflows/test.yml`) and in the publishing job before
anything goes live; a failed browser test's screenshots are kept on the run for a week.

Needs `node` 20 or later, `php` 8 with pdo_sqlite, openssl and curl (the same as the host), and, for the browser
tests, Playwright with Chromium: `npm i -g playwright && npx playwright install chromium`, or point `PLAYWRIGHT_DIR`
at a folder that has it. Without Playwright the browser tests are reported as skipped and the rest still run.

## What happens when they run

`tests/run.mjs` loads every file in `tests/cases/` (in name order), then:

1. copies `build.mjs`, `site.config.json`, `data/`, `src/`, `email/` and `scripts/` into `tests/.scratch/repo/`
   (ignored by git) and builds there with `PAS_TODAY` set to the fixed day, so the repository's own `dist/` is left
   alone and the pages don't change as the calendar moves. The edit page's sign-in is swapped for a username and a
   password made up for the run; the real password is never anywhere but a hash in the config.
   The copy's config turns on what the live site has switched off, so it is tested too: the site handling people's
   mail (`"mail": { "people": "site" }`), outreach and the answer copies. It also makes sure asks for pickup and the
   new account's dates screen are on and turns the sign-up calendar on, in the copy's `data/switches.json` (the switches
   `/edit/switches/` turns: `"requests": ["pickup"]`, `"firstFollow": true`, `"signupDates": true`). The other sides are tested on their own
   (`31-build-emails.mjs`, `34-build-requests.mjs`, `37-build-signup-dates.mjs`, and `test_people` / `test_outreach`
   in `25-api-mail.mjs`).
2. starts one small HTTP server that stands in for the outside world: Postmark (what the site would email lands in
   `ctx.mail`), Google's token check (a test registers a credential and the claims it should carry), a browser's push
   service, and GitHub (the private backup and ops repositories, and this repository's pull requests, files, merges,
   the GraphQL revert, workflow runs and issues: `github.repo`). The site is pointed at it with the `PAS_TEST_*` variables the server honours only under PHP's
   built-in server.
3. starts `php -S` on the built copy, with a fresh accounts database under `tests/.scratch/phillyafterschool-data/`
   and a stand-in Postmark key (the key's shape is checked; the value never leaves the machine), with no proxy.
4. runs the tests one after another, each with 90 seconds at most, and prints a line per test, a summary, the stack
   of each failure, and a full-page screenshot of whatever a failed browser test was looking at
   (`tests/.scratch/shots/`). The exit code is 1 if anything failed.

The fixed day is `TODAY` in `tests/lib/harness.mjs`: a Monday in the school year the data describes, 3pm Philadelphia
time. When `data/days-off.json` moves to a new school year, move it (one place) to a Monday in that year.

## What is covered

| file | what |
| --- | --- |
| `01-build.mjs` | the build finishes clean with no orphaned wording edits; every school, program, camp and neighborhood page exists and the sitemap lists the public ones; the wording rules (no "checked by hand", no Venmo, the support line, the maker's link only in the footer, no premium price on a parent's page); no email address in the pages but the site's own and the providers'; no secret in anything tracked or built; and the private words, below |
| `07-mail-script.mjs` | the mailbox script's own rules (`mail/Code.gs`), run under Node with `tests/lib/gas.mjs` standing in for Google: thirty made-up emails (`tests/lib/mail-fixtures.mjs`) filed as the rules say, headers and Google's Authentication-Results (a look-alike ignored), trimming quoted history, opt-outs, the signature the site checks, which outreach row gets which email, and the cap |
| `06-gate.mjs` | the autopilot gate: fixture pull requests (a clean update, a quote not on the page, a number missing from the quote, a file off the allowlist, a removed listing, a new listing on a week-old domain, a new camp nothing outside it stands behind and each kind of vouch checked (a stand-in for the nonprofit records; an ACA page that doesn't show it accredited, a newsroom's paid section or sponsored page, and a paid directory held), a camp asking to be paid by Zelle, map places within reach of City Hall, a date with no year, a sign-up date's kind outside the four or a field a date can't hold, a note off its template, and more) against a stand-in for the providers' sites and the domain registry; reviews (the site's own entry and still clean, one changed on the way, one the site's checks hold without saying why, a link or a name, a removed or edited one, no record); then the workflow's own commands on a git copy of the site against a stand-in GitHub: shadow mode comments and merges nothing, on labels a clean, tested pull request `autopilot-ready` (and merges nothing itself), the replay and the shadow report |
| `08-autopilot-merge.mjs` | the hourly merge (`scripts/merger.mjs`) on a small git repository against a stand-in GitHub: two ready pull requests laid on main together and merged at the commits the gate checked, with one publish; one that clashes waits; one that moved, or has only a look-alike comment, loses its label; one off the allowlist is held; a failed batch merges nothing and is held with the reason in the gate's comment; main moving stops the merge; a pull request judged in shadow mode goes back to the gate; shadow mode does nothing |
| `09-queue-run.mjs` | the queue run's tools: `scripts/queue-work.mjs` (unanswered items oldest first, the run's limit, a failed answer back in the queue, "Nothing to do."), and the gate's `--split` (held listings out to a second pull request's files, each file's layout kept, the evidence split, the clean tree passing and the held one held, a held review in neither); reviews and managers' items in the worklist and decisions/ answering them; the queue run's prompt agreeing with the host's outcomes, replies, reasons and decision rules |
| `10-api-auth.mjs` | the request guards; sign-in by emailed code (works once, newest wins, three per address per quarter hour) and by link; sign out here and everywhere; the name; deleting the account; Google sign-in and its refusals |
| `11-api-plans.mjs` | a child's week, the children, the summer and the days off: only listed programs and camps are kept, never free text; the limits; and proof that no name or pick is readable on disk while the parent's address is |
| `12-api-sharing.mjs` | sharing a kept week with one person (and the copy following edits), groups end to end, sync from a device |
| `13-api-coparent.mjs` | the invitation, what accepting merges, both accounts reading and changing everything, ending it, deleting an account |
| `14-api-follow.mjs` | follows and favorites, the stop links in emails (and the public stopped list carrying only hashes), asking for a school |
| `15-api-claims.mjs` | claiming a listing with a work email, a parent's question passed to its holders, a proposed change, the manager's emails switch |
| `17-api-passport.mjs` | the Passport: suggestions from the plans, confirming and ranking, sealed on disk, co-parents sharing it |
| `18-api-health.mjs` | the health answer's report on the key `/edit/` publishes with: working, days left, refused, replaced, never shown; the note for each new account; the copy off the host and its restore drill |
| `19-api-queue.mjs` | the private queue: suggestions, a proposed change and a school ask written to a stand-in ops repository with no address in it, only when changed; outcome files answering each sender once in the site's words (a run's own words ignored), "it's on the site" only after the merge; `/edit/queue/` as a view, "Not for the run", a note, Rush (reminding the owner of the queue run); the sign-up digest (with the morning summary off) |
| `24-api-needs.mjs` | the Needs-you page, the autopilot log and the morning summary against a stand-in GitHub: a held run pull request shows with the gate's reason (a look-alike comment ignored), Approve merges the commit shown and refuses one that touches the switch, Decline closes; the switch is one commit keeping its `about` line, and on needs the shadow test or a tick; the log's changes and quotes, the warning that an email may have gone, Undo through GitHub's revert, a clash refused; the spot-check; a claim decided from the page; the summary's email and push, once a day, the digest giving way; a run that couldn't finish named in the summary with its step, in the site's words; a failed publish pushed once; the sign-in and no key file |
| `25-api-mail.mjs` | the mailbox's site side and the script against it: only signed requests (unsigned, wrong, stale and repeated refused), mail sealed on disk and scrubbed in the queue with the host's facts, the hold list and its pushes, held mail on the Needs-you page with a draft and Send, replies handed out and confirmed, the runs' fixed answers sent in their thread (never by the site's mailer), `X-PAS-Kind` on the site's notices, the script filing a stand-in inbox, replying and checking in, the summary's mail lines, and the outreach sender |
| `26-api-reviews.mjs` | Phase 6: a review sent by a signed-in account, one per program, the child's details sealed, nothing emailed, and the no-JavaScript answer; the site's holds (a link, an accusation, a name, strong words, the program's own address, a brand-new account, held or waiting a day), none reaching the queue; a clean review's exact entry in the queue, the gate's question answered, the thank-you once after the merge, and declined, held and closed ones emailing nobody; Publish and Decline on the Needs-you page (one commit to `data/reviews.json`); managers' words, offers and pins rated in decisions/, published only with the autopilot on and the site's checks agreeing; a photo's consent tick and its signed link; claims by code, a clash and a request to check |
| `27-web-review.mjs` | the review form in a browser: the emailed code makes the account and sends the review, a wrong code refused, the thanks page, nothing sent to another site |
| `28-web-claim-code.mjs` | claims by code on the managers page in a browser: the code offered for an address that doesn't match, sent to the listing's published address, typed in, the listing claimed |
| `29-api-manager-fields.mjs` | a program manager's own fields (days, hours, price, grades, pickup schools): from a claim at the program's own domain, a `manager-edit-` branch with the change, a told entry and the evidence, a pull request with no one's name in it, `told_check` answering yes only for that edit's values, and "Your update is live" after the merge; a price the rules catch, or no key on the host, sends it to the private queue instead |
| `30-build-thin-listings.mjs` | a thin listing (`notPosted`) built from a copy of the data: "Not posted yet" on its card and page, its claim box, its neighborhood page with no school, the planner's label; the build refusing an unknown word and a school-less listing that isn't thin |
| `31-build-emails.mjs` | the live email settings built from a copy of the repository: people's mail kept in the inbox, outreach and answer copies off, `/edit/emails/` listing only what goes out (the claims page's six emails included), an edit there reaching the claims page, and the reasons a decline can give |
| `32-build-camp-seo.mjs` | what search engines are told about camps, built from a copy of the repository: the home page's title, "summer camp" (and 2027 once posted) in the titles of programs that hold a camp, camp pages and the camps list; the free and low-cost camps page (what counts, a sibling discount not, the days-off cost line, the sitemap and links), noindex with fewer than three, and its address kept from camps |
| `33-build-camps-nearby.mjs` | camps just outside the city, built from a copy of the repository: addresses keep their town (and Philadelphia ones key as before); an outside camp's town, "Outside Philadelphia", "Backed by", the disclaimer, its own area in the filter and its town in the summer planner; the build refusing one past 15 miles with no bus, a town its address doesn't carry, a town-less outside address, neighborhoods on one, and a vouch in the wrong shape; the camp run's makers and sweeps checked and never shown |
| `34-build-requests.mjs` | asks for pickup in the built pages (Phase 14, Part 1): the slot in a band under a program's spotlight, on a school page's card for a program listed as nearby and after the All programs page's row for one, never on a card for a school it serves, the account pages' switches, the privacy page's line; then a copy built with both switches taken out: no slot anywhere, the server told no kinds are on, a kind the build doesn't know left off with a note, a bad rule refused |
| `35-api-requests.mjs` | asks for pickup: one per household, listing and school (a second refused, a co-parent sharing it), only programs and schools on the site and never a school it already serves, weekdays from the list if a request sends them (the page no longer does), stopped and asked again, the limit, "you and 3 other families" only from three, gone with the account; the managers' count by school, the asks in their numbers, the fixed answers; the email to the managers when a school reaches three asks, once, and the month's one thing to do; the family told once when the listing shows the school and once for each fixed answer; the ask made by a sign-in's `next`; `/edit/requests/` and its copied line naming no one, and the numbers page's tiles |
| `37-build-signup-dates.mjs` | the sign-up calendar (Phase 14, Part 2), built from a copy with a fixture program given one date of each kind in one week (and one past) and a camp an aid deadline: `/sign-up-dates/` in date order, a month at a time, each row's kind, the filters (kind of program, kind of date, type, age, area, no grade row), what fits each school and where the schools are, Follow and the calendar links, nothing past; the kind beside each date on the program's and the camp's page; the links from the menu, footer, home page, summer camps list and sitemap; My kids' calendar handed the kinds; the feed's words for each kind, the email's subject (`eventFor()`) and the phone notification (`push_note()`) for each, the Sunday week naming the kind, and the same entries sent on the same days (`dueFor()`) as with it off; off: no page, no label, no link, the emails as before; a kind the build doesn't know refused; the script that set the kinds, and every date in the data having one |
| `38-web-signup-dates.mjs` | the sign-up calendar in a browser: the kind-of-date filter narrowing the rows and the count, the address keeping it and opening it filtered, `pas_filter` with `date_kind`, "Any date", and Follow on a row following that listing; with a school saved, only what fits it (its after-school programs, camps and classes in its part of the city), the line saying so, "Show everything" and back, distances from the school with the date order kept, and the type and area kept for the next visit; signed in with plans, "On my plans" and "My summer" narrowing it to the family's own listings, the line saying so, analytics hearing the plan and never the listing, the choice kept, and "Show everything" |
| `40-edit-switches.mjs` | the switches page against the stand-in GitHub: each Phase 14 switch with what on and off do, the step before turning one, one commit to `data/switches.json` on main (not skipping the publish) with only that line changed, "Turning off" until the site catches up, the recent changes, a list switch moving only its own entry; already that way, an unknown switch, a bad word and a stale token writing nothing; an editor (no Switches permission) seeing it with no buttons and refused anyway, a stranger sent to sign in, no key on the server; the admin home linking every owner page with what waits, the accounts and the switches, each owner page linking back, and the Admin menu listing every page |
| `41-edit-people.mjs` | People and permissions (step A1): `/edit/people/` for owners only (a stranger to the sign-in, someone on the team to the admin home, refused even with a real form token); an owner adding Marketing and Creative from the page, the email to each person (by whom, which pages) and to each owner; twice, an owner's address, no preset, no name, a stale form refused; twenty changes an hour; 25 people at most; each preset's pages opening and the rest sending it to the admin home, the admin home's cards, Claims and changes read-only for Listings (no names, addresses, photos or forms, and a grant refused on the server), switches, Needs you, the queue and Undo refused; the team list the server tells each account (and none for a parent); ticks to Numbers only closing `/edit/` and the wording handler, a permission not offered yet, no ticks, and no change refused; a preset back, notes only for people with Wording; taking someone off closing every page on the next request, the owners told; a row from before permissions keeping everything an editor could do, Needs you showing it only its blocks with the switch, Approve, mail and Undo refused; an owner opening everything, with the Editors box now a link to People |
| `42-web-team-menu.mjs` | the Admin menu in a browser: Marketing gets only its pages, a change on People reaches the menu the next time the account is read, an owner gets all thirteen with People and Premium listings, a browser with a stale list brought up to date by opening any admin page, a parent none |
| `43-api-stripe.mjs` | payments through Stripe and the Sponsored page (step P7), with events in Stripe's own shape signed with a made-up secret: no key file answering 503; unsigned, another secret, five minutes old, a body changed after signing and a malformed event refused with 400 and nothing turned on; the API refusing the event straight; a signed subscription making a signed-up listing premium (Stripe's ids, the plan, the sign-up cleared), the manager emailed, the same event again "seen" and emailing nobody, an event type it doesn't act on ignored; only the site's own premium Payment Links counting (a dollar-a-month Support subscription carrying a listing's key held, a donation ignored, a premium link as a one-time payment held); Manage billing on the manager's tools and "paid through Stripe" on the claims page; a cancellation keeping premium to the end of the paid period and the hourly job taking the row away; a failed payment emailing once, cleared by a payment, and premium ending after seven unpaid days; payments with no listing, a listing that isn't there and nobody holding the claim held on the Needs-you page with Stripe's link and counted on the admin home, attached by Make it premium, Set aside, Marketing without the page and Creative refused; a free program turning premium on with one button and a priced one refused; the Sponsored page (labeled, both seasons' headings, noindex, out of the sitemap, in the footer, on the premium page, nothing paid on the camps list), a tile coming with premium paid through Stripe and the premium email saying so, a tile for premium made by hand that goes when premium is turned off, none for a plain claim or a free program's no-charge premium, a program waiting for its season and showing in after-school season while camps don't, the line checked before it shows and refused without premium, views and clicks counted only for tiles on the page (not a manager's own), the tiles on Premium listings with Take the tile off and Put it back, Listings seeing the list without the buttons, the tile going with premium after a cancellation; with the switch off, no page, footer link or premium-page line, and the webhook still there |
| `44-web-sponsored.mjs` | the Sponsored page on a phone in camp season: the season's heading, labeled tiles opening the camp's own listing, a view counted once per tab and a click per click by the site alone; a premium program's Sponsored tile tab saying when its tile shows, the tile as families see it with the line as it's typed and sent for a look, no Pay button, and in after-school season the tile on the page and the page's heading; the Sponsored link in the header bar on every open page (marked on the page itself), in the phone menu, the bar still on one line at 1100 and 1280 wide signed out and as an owner, and neither it nor the footer link on the account and Kids' Playground pages |
| `45-edit-claims-push.mjs` | pushing a manager's update live from `/edit/updates/`: the form under a waiting update drawn from `main`'s programs file (weekend block, times, sign-up dates), "Push it live" making one commit to `data/programs.json` on `main` in the repository's own layout with only that listing changed, an unchanged date keeping its own entry, a `told` entry naming the fields with nobody's name in it, the update settled with each field before and after and the manager told, and the same update refused a second time; an empty price, a past date, a day that isn't one, a link without https, no weekend day, a time for an unticked day, nothing changed, a stale form and a listing changed on `main` meanwhile writing nothing; an editor without Publish seeing no form and refused by the server, no form without the key, and "Already on the site" settling it; a programs file over 1 MB read by its sha, here and for a manager's own fields (the stand-in GitHub answers as GitHub does past 1 MB, `github.repo.big`) |
| `46-edit-claims-pages.mjs` | Claims, Premium listings and Updates to approve as three pages: Claims with the claims, every claimed listing 10 to a page as rows (no table to scroll sideways; Take the claim away folded under a button), the count, Newer and Older, a page past the end or nonsense, a button pressed on page 2 coming back to page 2, and no updates; Premium listings with only the premium ones, newest first, 10 to a page, how each is paid for and its tile, Take the tile off and Put it back coming back to their page, Turn premium off, premium that outlived its claim turned off by its listing, Listings seeing it with no names or buttons and refused; Updates to approve with a manager's proposed change and no claims, its buttons coming back to it; neither linking to the others, each page telling the Admin menu every page it opens; the owner's email about a proposed change opening Updates to approve; a card for each on the admin home |
| `39-api-plan-keys.mjs` | `GET plan_keys`: the listings on the household's own plans by plan (this week and next, the weekend days, the days off, the summer, not a week at home), with no child's name, day or note in the answer; a co-parent gets the same, another household its own, someone signed out nothing |
| `36-web-requests.mjs` | asks in a browser: the button for the saved school on a program's page, one tap with no days, the page after asking, Stop, no button for a school it serves, the analytics event without the school or listing; signed out, the school picker and the sign-in form in place; a school page's nearby card; the All programs page's rows near the saved school, following the school picked there; the profile's "What you've asked for"; the managers' "Families asking", an answer and "We pick up there now"; the new account's dates screen with nothing ticked |
| `16-edit-gate.mjs` | `/edit/` asks for a sign-in, refuses a wrong password, and the cookie opens the editor and the queue |
| `20-web-pages.mjs` | pages load without errors; the finder; the privacy page says what the notice promises; the sign-up notice sits under the email form; signing in through the page; quiet pages (account, profile, Passport, calendar, to-do) ask no other site for anything, fonts included, and the email list hears nothing about a child |
| `21-web-planners.mjs` | each planner, signed in: a first name and a pick keep the plan in the profile, and it comes back on another device; the summer planner's "Don't see your camp?" and "Is it a camp? Suggest it", the name reaching the form without going in the address |
| `23-web-passport.mjs` | the Passport in a browser: the picker, kid mode, the press-and-hold, confirming, stamps, the bracket, favorites in the planners |
| `22-web-account.mjs` | the account tabs; sharing a kept week from the Plans tab; the co-parent box from invitation to "stop sharing everything" |

Not covered yet, in rough order of value: the push payloads (opening what the site posts to the stand-in with a
device's keys, and comparing every morning in the feed with what the email job would send); the daily email job
itself (`scripts/send-alerts.mjs`) against the stand-in; the managers' pages in a browser; the week card and the
pictures; the service worker.

## Private words

`01-build.mjs` can check that a list of words appears nowhere in the repository or the built site: the family's own
names, a home address, tokens. The list itself is private, so it is not in the repository: put it in
`phillyafterschool-private.json` beside `build.mjs` (already ignored by `.gitignore`) as

```
{ "never": ["a word", "another"] }
```

Without the file the test is skipped. When it fails it names the file and the word's number in the list, never the
word.

## Writing a test

A test file is an ES module that imports `test` from `../lib/harness.mjs` and registers tests:

```js
import { test, ok, eq, deepEq, includes, excludes, matches, person, someone } from '../lib/harness.mjs';
import { pickupPair } from '../lib/data.mjs';

test('what it checks, in one line a non-developer could read', async (ctx) => {
  const pat = person(ctx, 'Pat', 'Lee');          // a named, signed-in account (made in the database, no email spent)
  const r = await pat.okay('POST', 'week_save', { week: { name: 'Sam', now: {}, next: {} } });   // must succeed
  await pat.fails('POST', 'week_save', { week: { name: '' } }, 'kid');                           // must fail with this error code
  const prof = await pat.okay('GET', 'profile');
  eq(prof.weeks.length, 1);
});
```

`ctx` carries: `site` (`base`, `read(rel)`, `exists(rel)`, `dbBytes()`, `seed(email, first, last)`, `sql(select)`, `oldEditor(email, name)` (a row of the editors table as it was before step A1), `dropEditors(prefix)` and `premiumUnpaid(listing, days)` (a premium listing whose payment failed that many days ago), `sponsoredClear()` (no tile taken off) and `sponsorSeason('c' | 'p' | null)` (the Sponsored page's season on the test server; null for the real date),
`buildOutput`, `edit`), `api()` (a fresh client; `.as(email, first, last)` signs it in from the database, `.signIn(email)`
goes through the real emailed code), `mail` (`waitFor(to, /subject/)`, `to(addr)`, `messages`), `google.allow(credential, claims)`,
`push.posts`, `github.calls`, and `browser()` (Playwright; `const t = await b.context(site, { sid })` gives a page on
the fixed day, signed in when given a session cookie, with every outside request recorded in `t.outside` and refused,
and page errors in `t.errors`). `tests/lib/data.mjs` picks fixtures out of the data (a program with a school, a program
with classes, two camps, the upcoming days off) so tests keep working as listings come and go. `tests/lib/gas.mjs`
runs `mail/Code.gs` under Node against a stand-in Gmail, script properties and a spreadsheet; its `UrlFetchApp` reaches
only the local test site (through curl, since Apps Script's fetch is synchronous).

Rules of the house: a test never touches the live site or a real service; it uses invented names (Sam, Rae, Zoe, Pat
Lee, Dana Reyes, Jo Admin) and `@example.test` addresses; it never puts a real person's name, a real child's name or
a secret in the repository; and a sign-in email is spent only by the tests that test sign-in emails (the server allows
an address three per quarter hour and one machine ten, and `person()`/`as()` cost none).

## When a test fails

- Read the message: most say what was expected and what was found, with the request that failed.
- `tests/.scratch/php.log` has the server's own errors; `tests/.scratch/shots/` the browser's last view.
- `node tests/run.mjs <word> --keep` leaves the server up to poke at with curl or a browser (`pkill -x php` stops it).
- A test that fails because the data changed (a program lost its school, a camp was dropped) usually needs
  `tests/lib/data.mjs` to pick differently, not the site to change.
