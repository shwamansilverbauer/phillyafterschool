# Setup, building and publishing

## What's here

| Path | What it is |
|---|---|
| `data/programs.json` | One record per program. Each program lists the schools it serves. |
| `data/schools.json` | One record per school. Adding a record adds a page. |
| `data/reviews.json` | Approved reviews. |
| `data/copy.json` | Edits to the site's wording, made in edit mode. Starts empty. |
| `site.config.json` | Site name, domain, contact email, support link, optional GTM ID. |
| `site.config.staging.json` | What a staging copy changes, laid over `site.config.json` (see `docs/staging.md`). |
| `build.mjs` | Builds the site into `dist/`. Needs Node 18+, no installs. |
| `src/` | The stylesheet, the script for search, filtering and boards, and the edit-mode script. |
| `src/static/` | The site icon, the touch icon, the logo and the image shown when a link is shared. Copied to the top level as they are. |
| `scripts/send-alerts.mjs` | The daily job behind the date emails. Run by `.github/workflows/alerts.yml`. |
| `email/` | The date email's template, as it was uploaded to Klaviyo. Kept here for reference; Klaviyo holds the live copy. |
| `analytics/` | A Google Tag Manager import with GA4 and Microsoft Clarity set up for the site's events. Not published with the site. |
| `mail/Code.gs` | The mailbox script, pasted into script.google.com inside the contact@ Google account (see "The mailbox script" in `docs/emails.md`). Not published with the site. |
| `dist/` | The finished site, created by the build. Not stored in `main`; the `live` branch holds it. |
| `staging/` | A staging copy, created by `STAGING=1 node build.mjs`. Not stored in `main`. |

## Before launch

Fill in `site.config.json`:

- `contactEmail`: where corrections go. Until it's set, the site says a contact address is coming.
- `supportUrl` and `supportMonthlyUrl`: the two Stripe Payment Links on the Support page (pay what you want once; a monthly amount), with `supportLabel` and `supportMonthlyLabel` as the button text. Only the public `buy.stripe.com` addresses go here, never a key. If `supportUrl` is empty, the Support page says contributions are being set up. Coming back from Stripe: each link's "after payment" redirect is `https://phillyafterschool.org/support/?thanks=1&session_id={CHECKOUT_SESSION_ID}` (the one-time link) or `?thanks=2&…` (the monthly link); the page shows the matching thank-you (`#support-thanks`), counts the checkout once (`pas_support_thanks` with `plan` once or month, the same `pas-paid-seen` list the premium page uses) and takes the query off the address.
- `siteUrl`: the domain you treat as the main one. Redirect the other domain to it at your host.
- `builtBy`: the name, link and short bio shown in the footer, on the home page and on About.
- `writtenBy`: optional. A name for the "Written, edited, and humanized by" line under the "Created, managed, and
  meticulously vibe coded by" line in the footer. It carries no link.
- `designBy`: optional. A name for the "Logo and design zhuzhing by" line under those two. No link.
- `instagram`: optional. The site's Instagram page (an https URL). It goes in the footer's brand column as
  "@phillyafterschool on Instagram" with a small camera glyph, opening in a new tab, and into the home page's
  Organization schema as `sameAs`.
- `gtmId`: optional, e.g. `GTM-XXXXXXX`.
- `admins`: the owners, a list of email addresses whose accounts open `/edit/` and every page under it (see "Site admins"; everyone else on the team is added on `/edit/people/`). The build needs at
  least one, with accounts on (`groups` and `contactEmail`): without them `/edit/` would have no sign-in.
- `editLogin` is retired (Nov 2026). It was a shared username and password for `/edit/`; the build now refuses it.
- `privacyUpdated`: the date shown at the bottom of `/privacy/`. Change it when that page changes in a way that matters.
- `repo`: optional, `owner/name` on GitHub. Used only to put a link to `data/copy.json` in copy-edit emails.

## Build

```
node build.mjs
```

The build stops with a plain-English list if the data has a problem (a missing field,
a bad link, a program tied to a school that doesn't exist), so mistakes don't reach the site.

To look at the site without a server: `PREVIEW=1 node build.mjs`, then open `preview/index.html`.

A staging copy, for a private address with made-up people: `STAGING=1 node build.mjs` writes `staging/`, with
`site.config.staging.json` laid over `site.config.json`, every switch on, nothing loaded from another site, and on the
server an outbox in place of every email, notification and commit. `STAGING_PASSWORD_FILE` names its password file on the
host; without it the copy turns everyone away. `docs/staging.md` says the rest. A build without `STAGING=1` has none of it.

## How changes reach the site

1. A change is merged into the `main` branch (edit a file on GitHub, or approve a proposed change).
2. GitHub builds the site automatically (`.github/workflows/publish.yml`), runs the tests (below) against a local copy, and puts the finished files on the `live` branch.
3. The web host is connected to the `live` branch and deploys it.
4. Then the same commit is built again as the staging copy, with every switch on, and put on the `staging-live` branch,
   which `staging.phillyafterschool.org` deploys (`.github/workflows/staging.yml`, started by the publish's last step;
   see "Putting staging up" in `docs/staging.md`). It stops nothing: if it fails, staging keeps the copy it had, the
   admin home shows it in red, and the live site is as step 3 left it.

If the data has a problem, or a test fails, step 2 stops and the live site stays as it was. The "Actions" tab on GitHub shows what went wrong.

A research run's pull request also gets a comment from the autopilot gate (`.github/workflows/autopilot.yml`; see
"The autopilot gate"). While `data/autopilot.json` says `shadow`, the gate only comments and Josh merges by hand; once it
says `on`, a run's pull request with nothing held merges itself and the gate starts step 2.

**Code** (step W1; "Code pull requests" in `docs/listings.md`). Every other pull request from a branch in this repository
by the owner's account gets the gate's comment too: its own code and tests built and tested on its test merge with
`main`, what it touches, and whether anything on the hold list holds it for Josh. While `"code"` in
`data/autopilot.json` is `off`, that comment is all, and Josh merges by hand (or with Approve on Needs you). Once it is
`on`, one with nothing held and its tests passed is merged by the hourly merge, one an hour, after its test merge with
that hour's `main` is built and tested once more; a held one waits for Josh on Needs you. A session never merges a pull
request, and never approves one. Every code merge can be undone from `/edit/autopilot/`, which is safe because the
database only grows.

To put the site on a different host, run `node build.mjs` and upload the contents of `dist/`.

## Rebuilt every night

`.github/workflows/publish.yml` also runs once a night. Nothing in the data changes, but the pages do: a day off that
has gone by comes off the day-camp page, and the summer schedule moves to the next summer on September 1. Pages hide
past days in the browser as well, so nothing stale shows in between. If the built site is unchanged, nothing is
published. Staging is rebuilt after it as well.

## Changing the site's address

The site lives at phillyafterschool.org and is staying there: a move to phillyafterschool.com was prepared in
October 2026 and then decided against, so the .com simply forwards to the .org. This section is here in case
the address ever does change. Almost everything takes its address
from `siteUrl` in `site.config.json`: links, the sitemap, `robots.txt`, canonical tags, emails the site sends,
share text, the tags on links out. Two settings sit beside it:

- `formerHosts`: other addresses that answer for the site. `.htaccess` sends each one (with or without www) to
  the same page on `siteUrl`, with a 301. That rule only runs for a domain attached to the same site folder in
  Hostinger (as a parked domain, with its own certificate). Today phillyafterschool.com is forwarded by a redirect
  set in Hostinger instead, which lands on the home page whatever the link was. The hourly check watches that it
  still arrives.
- `calendarIdHost`: the name inside every calendar entry's id (`CAL_ID_HOST` in `src/site.js` is the same
  value). It stays `phillyafterschool.org` for good, so a calendar file saved again after the move updates the
  entries a parent already has instead of doubling them.

A switch, once the new domain opens the site over https and is listed as an allowed origin on the Google
sign-in client:

1. In `site.config.json`, set `siteUrl` to the new address and `formerHosts` to the old one.
2. `python3 scripts/card-qr.py` to redraw the QR codes on the cards for the new address.
3. Change the address in `email/` and in the two live Klaviyo templates, and the three `custom_source` labels
   in `src/site.js` and `src/groups.js`.
4. Build, run the tests, push. Then check an old deep link lands on the same page at the new address.

What a move costs: people sign in again (the sign-in cookie belongs to the old address), and a plan kept only on
a device stays behind with the old address. Plans kept in a profile come back at the next sign-in. The accounts
database does not move: both addresses are served from the same folder.

## Site admins

Two kinds of people open `/edit/` and its pages, each by signing in to their own account on the site (the emailed code
or Google, like any account). There is no shared password.

- **Owners** are the addresses on `admins` in `site.config.json`. They can do everything. Only a pull request changes
  the list, so a signed-in browser can never make an owner. An owner's address is always one at a domain the business
  owns, never a personal one, because `site.config.json` is in a public repository.
- **Everyone else on the team** is a row in the `editors` table in the accounts database (`email`, `name`, `added`,
  `added_by`, `can`, `preset`), added by an owner on **People** (`/edit/people/`, `src/server/edit-people.php`; step A1
  of the master plan). No team member's name or address is ever in the repository. 25 people at most.

**What each person can do** is a list of permission words (`TEAM_PERMS` near `editAuthPhp()` in `build.mjs`):

| Permission | What it lets a person do |
|---|---|
| `wording` | Edit and publish the site's wording and the emails' wording; leave and close notes on sentences |
| `emails` | Open The site's emails (with "Send it to me") and Emails out |
| `numbers` | Open Site numbers and By school |
| `listings` | See every listing's state on Listings, Claims, Premium listings, Updates to approve and Families asking: claimed or not, since when, premium or not, what waits, and its numbers. No manager's name or address, and no buttons |
| `decide` | Decide claims, photos, words, offers and queue items; decline a held review; give a listing to an account by hand; make one premium. Sees managers' names and addresses. Includes `listings` |
| `publish`, `mail`, `switches`, `accounts` | Approving run pull requests, Undo and publishing a review; Mail for you; turning a switch, the autopilot's mode and "Code merges by itself"; looking up an account. **Not offered yet**: they come with a second step at sign-in (step A5). Until then only owners have them, and a row that lists one is ignored (`TEAM_OFFERED`) |
| `publish-code` | Approve and Decline on a code pull request ("Code waiting for you" on Needs you), and Undo on a code merge (step W1). **Owners only**: it is marked `owners: true` in `TEAM_PERMS`, is never in `TEAM_OFFERED`, and People shows it as for owners. Who else may have it is Josh's call |

An owner picks a **preset** when adding someone, then can tick or untick anything:

| Preset | Permissions | For |
|---|---|---|
| Marketing | `wording`, `numbers`, `listings` | Social media and marketing |
| Creative | `wording`, `emails` | Creative direction, editing and copy |
| Editor | `wording`, `emails`, `numbers`, `decide` | What an editor could do before permissions. Every row from before step A1 comes across as Editor (no preset and nothing listed reads as Editor, and People writes it in), so nobody lost anything |

**Which permission opens what.** `TEAM_PAGES` in `build.mjs` is the one table; the pages, the admin home, the API and
the side menu all read it. Where each page's door is drawn is `TEAM_GROUPS`, beside it (see "The admin's own frame"
below).

| Page | Opens with | Its buttons need |
|---|---|---|
| Admin home, `/edit/home/` | Anyone on the team | It shows only the cards the person can open, and Needs you's count only of what is theirs |
| Edit the site's wording, `/edit/` | `wording` | The same (`edit/send.php` refuses everything else). Deleting a note: owners |
| The site's emails, `/edit/emails/` | `emails` | Changing a sentence: `wording`. "Send it to me" (step A2): `emails` |
| Emails out, `/edit/sent/` (step A2) | `emails` | |
| Site numbers, `/edit/stats/` | `numbers` | |
| By school, `/edit/stats/schools/` (step P9a) | `numbers` | |
| Listings, `/edit/listings/` (step A3) | `listings`, to read and to download | Managers' names and addresses, on the page and in the download, what a manager wrote, the photos, and every button (they post to `/edit/claims/`): `decide`. What the team did about a listing, with who (step A4): `decide` or `publish` |
| Families asking, `/edit/requests/` | `listings` | |
| Claims, `/edit/claims/` | `listings`, to read | Every button ("Events: up to 10" among them), the "Who" column and the grant form: `decide` |
| Premium listings, `/edit/premium/` | `listings`, to read | Turn premium off, the tile buttons and the "Who runs it" column: `decide`. Not built while premium is `off` |
| Updates to approve, `/edit/updates/` | `listings`, to read | Every button, who sent each thing, what a manager wrote and the photos: `decide`; Push it live, and Publish on an event: `publish` |
| The queue, `/edit/queue/` | `decide` | |
| Needs you, `/edit/needs/` | `decide`, `publish` or `mail` | Claims, photos, words, events, premium and queue items, and declining a review: `decide`. Approve, Decline, Undo and publishing a review or an event: `publish`. Mail: `mail` (anyone else sees a count). The autopilot's mode and "Code merges by itself": `switches`. Code waiting for you, with Approve and Decline: `publish-code` (owners) |
| What the autopilot merged, `/edit/autopilot/` | `decide` or `publish` | Undo on a run's merge: `publish`. Undo on a code merge: `publish-code` (owners) |
| School closings, `/edit/closures/` (step P8) | `decide` or `publish` | Take it back and the dry run: `publish` |
| Switches, `/edit/switches/` | Anyone on the team, to read | Turning one: `switches` |
| Who did what, `/edit/actions/` (step A4) | `publish` (only owners have it until step A5) | It has none |
| People, `/edit/people/` | Owners | |

- **The server decides.** `edit_can()` in `editAuthPhp()` (`build.mjs`) answers yes for an owner, otherwise what the
  person's row lists (`decide` counts as `listings` too). Every page starts with `edit_open()`, which sends a stranger to
  the sign-in and someone on the team without the permission to the admin home; every button asks `edit_can()` again,
  whatever the page showed. The row is read on every request, so a person taken off the team loses every page on their
  next click.
- **The menus only draw the doors.** The side menu inside the admin is written by the server from `edit_pages()` (see
  "The admin's own frame" below). On the public site, `groups/api.php` (`team_pages()`) tells a signed-in account on the
  team, and nobody else, `team`: the addresses of the pages it can open (an owner gets every one, and `admin: true` as
  before). `groups.js` keeps the list in the browser (`pas-team`, cleared on signing out) and `site.js` draws one link,
  **Admin**, to the admin home, while that list isn't empty (`adminNav()`). The link is drawn in the browser and never
  written into a page, so no other visitor's page carries an admin page's address. A stale note shows a door that
  doesn't open.
- **People.** An owner adds a person by the address they sign in to the site with (they need no account yet), a name
  and a preset, then can tick or untick any permission, switch presets, or take them off. Owners are listed first, with
  no buttons and the line that they are changed in `site.config.json`. Each person shows their preset, the pages they
  open, who added them and when, and when they were last on the site. Adding someone emails them (that they were added,
  by whom, and which pages they can open), and every add, change and removal emails each owner, by the site's own mailer.
  Both emails are editable on `/edit/emails/` ("You're on the team", "Someone added to the team, changed or removed").
  Twenty changes an hour (`phillyafterschool-people-write.json` next to the public folder counts them). An owner's
  address can't be added or changed there. Each change is a line on Who did what (below), with who made it.
- **The admin home** (`/edit/home/`, `src/server/edit-home.php`) is every page the person can open on one page: what
  waits on Needs you that is theirs to do, by kind, each switch on or off, and a card for each of their pages with a line
  about it and its count where there is one, under the side menu's headings in its order. Counts only. The "Admin"
  link opens it, and the frame's top bar links back to it from every admin page. Since step S2 it also has a line on
  staging's last build, green or red, with "Open staging", for everyone on the team ("Putting staging up" in
  `docs/staging.md`). Since step A3 it has **Find a listing or a school**, for anyone who opens Listings: every listing
  and school with a word of its name starting with each word typed, in any order, from the names this build has
  (`homeSearchConfig()` in `build.mjs`, `lst_match()` in `src/server/listings.php`). A listing opens its page on
  Listings; a school, the listings on its page. The search is a plain form and stores nothing.
- `/edit/claims/` also links to the hidden test listings.
- **Every admin page brings the note up to date.** Each page in the frame writes the pages this account opens into
  `pas-team` (`teamNote` in `adminLayout()`, from `edit_pages()`), so the public site's "Admin" link follows a change on
  People the moment any admin page is opened, without a visit to the account pages. The sign-in page writes nothing.
- The old Editors box on `/edit/` is now a link to People. `editor_add` and `editor_drop` in `edit/send.php` still work
  for owners and give the Editor preset, so nothing that called them breaks.
- To add or remove an owner, change `admins` and publish. Removing an address closes the pages for it at once.
  Signing out of the account closes them on that device; "Sign out on every device" closes them everywhere.
- An admin account is only as safe as its inbox, since a sign-in code sent there is all it takes. Keep 2-step
  verification on for those mailboxes. A code allows five wrong tries, and tries are capped per visitor. That is why the
  four strong permissions wait for step A5's second step.
- Team accounts are ordinary accounts in every other way, so they are counted in the site numbers like any other. The
  account and profile pages say nothing about the team: those are the person's own.
- No switch turns this on or off: these pages are for the team, and a part that misbehaves is reverted.
- The preview has no sign-in and no way into these pages. Its two that are built anyway (the edit page and The site's
  emails) are in the frame, with a menu of just those two written in.

### The admin's own frame

Step A10 of the master plan. The public site is one place and the admin is another, as in WordPress: someone on the team
sees one link on the public site, **Admin**, and behind it every page under `/edit/` sits in the same frame. No page's
address changed, and no permission did.

- **The frame** is `adminLayout()` in `build.mjs`; every admin page is built with it except the sign-in page, which
  keeps the public layout. It has a top bar (the site's mark and "Admin", to the admin home; "View the site"; My Profile;
  Sign out, which goes through `/edit/?out=1` to the account's sign-out as before), the side menu down the left, and
  the page beside it with all the width that is left. Each page keeps its own heading and body; its own "Admin home"
  button went, since the top bar has one. No public menu, no footer, and nothing from another site (no Tag Manager,
  analytics or Klaviyo): every admin page is quiet and `noindex`, the edit page included.
- **The side menu** is written by the server on each request (`admin_side()`, from `edit_pages()`), so it lists only the
  pages that person can open, is right the moment the page loads, and needs no script. Each group has a heading, and a
  group with none of their pages is left out. The open page is marked (`aria-current="page"`).
- **The groups** are `TEAM_GROUPS`, beside `TEAM_PAGES` in `build.mjs`: each group's heading and its pages, in order. It
  is a table of its own because `TEAM_PAGES` says who gets in and `TEAM_GROUPS` only where the door is drawn, so moving
  a page to another group changes nobody's access. The side menu and the admin home both read it. **The build stops** if
  a page in `TEAM_PAGES` is in no group, or in two.

  | Group | Pages |
  |---|---|
  | (no heading, first) | Admin home |
  | To do | Needs you, Claims, Updates to approve, The queue |
  | Listings | Listings (step A3), Premium listings, Families asking |
  | Words and emails | Edit the site's wording, The site's emails, Emails out (step A2) |
  | Numbers | Site numbers, By school (step P9a) |
  | Running the site | What the autopilot merged, School closings, Switches, Who did what (step A4) |
  | People | People |

- **A new admin page** gets its row in `TEAM_PAGES` and a place in `TEAM_GROUPS`. That is all it takes to be in the
  side menu and on the admin home (with a card in `src/server/edit-home.php`).
- **Counts** beside a page's name, wherever the admin home shows a count on that page's card: Site numbers (accounts),
  Switches (how many are on), Listings (how many are claimed), Premium listings, Updates to approve, Families asking (asks at unclaimed listings) and
  People. One helper, `admin_counts()`, works them out for both, so the two never disagree; something waiting is yellow,
  a plain number grey. Needs you's count needs GitHub, so it is on the admin home only: the frame never waits on
  another service. Counts only.
- **On a phone** the side menu folds behind "Menu" in the top bar. It is a `<details>`, as the public menu's groups are,
  so it opens without scripts.
- **The look.** The site's own colours, type and mark, plainer and tighter than a public page. The frame's styles are in
  `src/frame.css` (built to `assets/frame.css`): the bar, the side menu, the counts, and "Menu" on a phone. The managers
  page loads the same file while `listingFrame` is on (step M5; "The managers page in a frame of its own" in
  `docs/program-managers.md`), so the two frames don't drift, and no other public page does. What only an admin page
  needs is in `src/admin.css`, after it. A skip link to the page, visible focus, and every control reachable by keyboard.
- **The wording editor** still edits on the public pages, where the words are, and its bar there is unchanged. Its own
  page, `/edit/`, is in the frame, and the bar's link back lands there.
- **How the helpers reach each page.** The PHP the frame needs (`admin_groups()`, `admin_counts()`, `admin_side()`,
  from `adminFramePhp()`) is written at the top of each admin page's layout. PHP binds a file's top-level functions
  before it runs it, so the admin home's own code, which comes first in its file, calls `admin_counts()` as well.

### Who did what

Step A4 of the master plan. `/edit/actions/` (`src/server/edit-actions.php`) is one line for each thing someone on the
team decided from the admin pages, newest first, a hundred to a page, under the day it was done: the time, who, and what,
with a link to what it is about. Two filters, by person and by kind, and a listing's own lines from its page on Listings
(`?l=<key>`). It opens with `publish` and only reads. There is no switch, as with every admin page.

- **The record** is the `edit_actions` table in the accounts database, made with the first line: `at`, `who` (the team
  member's address), `what` (a word from a fixed list), `about` (a listing's key, a pull request as `#123`, a commit, a
  switch's key, `autopilot` or `code`, a person's address on the team, an email's number here as `m12`, a queue item, a
  closing) and `line` (the sentence). The list is `DID` in `src/server/actions.php`, which also has the page's kinds and
  the code that reads the lines back. The build pastes that file into every page that decides something.
- **What writes a line**, once it is done and never for a press that was refused or changed nothing:
  - Claims: approve, decline, take away, give by hand.
  - A manager's update: Push it live, Apply, Edit then apply, "I changed it myself", Decline.
  - Photos, words, offers, pins and links: approve, decline, take off. An event: Publish, Decline. An events page on
    another site: yes, no. A review: Publish, Decline.
  - Premium on and off by hand, "Events: up to 10" on and off, a tile off the Sponsored page and back, a held payment set
    aside.
  - A run's pull request and a code one: Approve, Decline, Undo. An undo GitHub hasn't let merge yet is "Asked for an
    undo", and the press that finishes it is a line of its own.
  - The site's wording: a publish (how many sentences and the commit, not the words) and putting a version back.
  - A switch, the autopilot's mode, "Code merges by itself". People: added, changed, taken off.
  - Mail for you: a reply sent, closed with no reply, given to the runs. The queue: an item taken off.
  - Sent to families: a closings alert taken back, and the notice to people in share groups.
  - Listings: a download with managers' names and addresses in it.
- **Never in a line:** a parent's or a manager's name or address, anything about a child, an event's title, a reason typed
  by hand, or a word of an email. A sentence is always one of the site's own with a listing's, a switch's or a team
  member's name filled in (a pull request's title is already public; a manager's event has its title in it, so that line
  says "a program manager's event"). Anything shaped like an email address is taken out as well, as a net.
- **Who** is always the signed-in account, never something the browser sent. The name shown is the one on People, or the
  first name on the account, or the address.
- **Kept two years** (`DID_DAYS`; the API's `tidy()` clears older lines), whoever leaves the team. It began when step A4
  was published, and nothing from before was filled in.
- **Not on it:** what someone does on GitHub itself, what the runs and the hourly merge do by themselves (What the
  autopilot merged has those), and what a program manager does on their own listing.
- **It is never in the way.** `edit_did()` has its own connection to the database, waits three seconds at most, and a
  line that can't be kept is one line in the server's log ("Who did what: a line couldn't be kept"): the thing itself
  was done.
- **A new button that decides something** gets its word in `DID`, and calls `edit_did()` (or `edit_did_pr()` for a pull
  request) where it is done. `tests/cases/104-edit-actions.mjs` does every action on the list, and fails for a word on it
  that nothing there writes.

## Switches

The features Josh turns on and off without a pull request: `/edit/switches/` (`src/server/edit-switches.php`), linked
from the admin's side menu and the admin home.

- **Where they live.** `data/switches.json`, one setting a line under its `about` line. The build lays each one over
  `"groups"` in `site.config.json`, so the code reads them where it always has; a setting that isn't in the file falls
  back to `site.config.json`, and one set in both gets a `Note:` (the file wins). The build stops on one of the wrong
  shape (true or false; `"requests"` a list of words). One it doesn't know is ignored with a `Note:`, so a key left
  behind when a switch is taken out never stops a publish.
- **What gets a switch** (step W3). Two kinds of change, and nothing else:
  - **A feature there is a reason to turn off some day,** when the site still makes sense without it: it sends mail,
    reads another site, is paid for, or is a choice Josh may go back on. It stays a switch.
  - **A change to how something looks or is arranged** gets a trial switch: the same file, off when built, and
    `trial: true` on its row in `SWITCHES`. Josh tries it on staging and turns it on. Once it has been on for 14 days, a
    session takes the switch out with the old way of doing it. Three went that way in step W3b, and are simply how the
    site works now: the sign-up calendar, the new account's dates screen, and the extra fields in a manager's own tools.
- **On the page, two groups:** "Features", and "Trying out" (the trial switches). With no trial switch, "Trying out" says
  there is nothing right now.
- **Each switch** shows its name and On or Off as the published site has it; the rest (its part of the
  plan, what turning it on does, what turning it off does, its cost and the button) folds under the name, closed when
  the page loads (a `<details>` each, as "Recent changes" is). "Turn on" or "Turn off" first shows a step saying what will
  happen; "Yes" makes one commit to `data/switches.json` on main through the key `/edit/` publishes with ("Switches:
  The Sponsored page on, from /edit/switches/"). That starts the publish like any merge: the build and the tests run,
  and the site changes in about ten minutes. Until then the page says "Turning on" (main and the published site
  differ); if it still says so after half an hour, the publish stopped (GitHub's Actions page says why) and the site
  stayed as it was. "Recent changes" lists the file's last commits. The undo is turning it back.
- **Who.** Anyone on the team sees the page. Turning a switch needs `switches` (see "Site admins"), which only an
  owner has until step A5; anyone else sees the page without buttons, and the server refuses them anyway. Twenty changes an hour at most. Without the GitHub key file on the server the page shows what
  the site does and offers no buttons.
- **Features.** All built off. The numbers and links beside them are in `site.config.json` under `"groups"`, unless it
  says otherwise.
  - "Asks for pickup" (`"requests"` holding `pickup`): `docs/requests.md`.
  - "“Tell me when a spot opens”" (`"requests"` holding `spot`) and "“Ask about space”" (holding `space`): "Asks about space"
    in `docs/requests.md`. What the two share is there with either on.
  - "The Sponsored page" (`"sponsored"`): the section of that name in `docs/program-managers.md`.
  - "Reading a manager's update back to them" (`"readBack"`): "A written update, read back to the manager" in
    `docs/program-managers.md`. `"readBackDays"` is how many days a reading waits for the manager's yes before it goes to
    Josh (3), and `"queueRunTimes"` when the queue run reads the queue, Philadelphia time, for "next at 2:35 pm".
  - "The closings watch, for you only" (`watch`) and "School closings for families and programs" (`families`), one setting
    that is a list, `"closures"`: `docs/closures.md`. Where and when the watch reads is `"closures"` at the top of
    `site.config.json`, not a switch.
  - "Events from listings" (`"events"`): `docs/events.md`. Its numbers are `"eventsRules"`.
  - "Bring events in from a page or a sheet" (`"eventsImport"`, nothing while `"events"` is off): "Bringing events in" in
    `docs/events.md`. Its template sheet is `"eventsSheet"`, and the Sheets API key is the key file
    `phillyafterschool-sheets.key`.
  - "Follow events and add them to a calendar" (`"eventsFollow"`, nothing while `"events"` is off): "Following events and
    adding them" in `docs/events.md`.
  - "Who's in a group" (`"groupWho"`): that bullet in `docs/accounts.md`.
  - "The share kit on every school's page" (`"shareKit"`): "The share kit" in `docs/pages.md`.
  - "“New at your school”, once a month" (`"newAtSchool"`): "New at your school" in `docs/emails.md`.
  - "Search on school pages" (`"schoolSearch"`): the section of that name, and "Searches that found nothing", in
    `docs/search-and-analytics.md`.
  - "Sign-up dates need an account" (`"datesNeedAccount"`): the section of that name in `docs/pages.md`.
- **Trying out.** All in `docs/program-managers.md`, and all three go in step W3a.
  - "The managers page opens on the listing" (`"listingPage"`): the section of that name, and "Premium inside the page
    (step M4)".
  - "The managers page in a frame of its own" (`"listingFrame"`, nothing while `"listingPage"` is off): the section of
    that name.
  - "“Get premium” in the managers’ frame" (`"premiumCta"`, nothing while `"listingFrame"` is off): "“Get premium”, and
    what premium includes".
- **Not switches.** Prices, payment links, premium, the mail settings and the admins list stay in `site.config.json`,
  changed by a pull request, so a signed-in browser can't change who is an admin or what anyone pays. A run's pull request
  that touches `data/switches.json` is held (it isn't on the gate's allowlist).
- **A new switch:** its setting in `data/switches.json` (off), and a row in `SWITCHES` at the top of `build.mjs` with its
  words, and `trial: true` when it is a trial. The page and the admin home list it from there. A setting that is a list
  (`"requests"` holds `pickup`, `spot` and `space`, and takes `tax` in a later part) gets one row per entry, each with `item`.
- **Taking one out:** its key in `data/switches.json`, its row, the code that reads it with every branch for off, its key
  in `tests/lib/harness.mjs`, and the tests of the off side. The tests of the on side stay: they show that nothing changed.
  Compare the built site with `main`'s too.
