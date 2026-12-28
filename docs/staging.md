# Staging: a private copy of the site

Steps S1 and S2 of the master plan. A staging copy is the site as `main` has it, built a second time for a private
address with made-up people: every switch on, nothing loaded from another site, and an outbox in place of every email,
notification and commit. It is where a step is tried before its switch is turned on for families. After each publish
the same commit is built again as a staging copy and put up at `staging.phillyafterschool.org` (S2, "Putting staging
up" below), so a step is on staging about fifteen minutes after it is live: switched on there, still off for families.

## Staging at a glance

- **Built by** `STAGING=1 node build.mjs`, into `staging/` (never `dist/`, so it can't be published to the live site
  by mistake). `PREVIEW=1` and `STAGING=1` together stop the build.
- **Its settings** are `site.config.staging.json`, laid over `site.config.json`: an object there is merged into the same
  object here, and anything else (a word, a list) replaces it. Nothing in it is a secret.
- **Every switch is on**, whatever `data/switches.json` says, and a switch that is a list gets every kind a row of
  `SWITCHES` names. A step merges with its switch off, shows on staging with it on, and is turned on at
  `/edit/switches/` when Josh is ready.
- **Nothing leaves it.** Every email, notification and commit goes to its outbox, at `/outbox/`. Nothing is sent to
  Postmark, a phone, GitHub (it only reads), Google, Klaviyo, the District's site or a manager's sign-up link, whatever
  key files sit next to its public folder.
- **It answers only at its own address**, and refuses every other host name, so it can never run against the live
  site's database.
- **A build without `STAGING=1` has none of it**: no outbox, no bar, no host check, no seed. The live build's files are
  the same byte for byte as before step S1.

## What the staging settings change

`site.config.staging.json`, as built in step S1:

| Setting | On staging | Why |
|---|---|---|
| `siteUrl` | `https://staging.phillyafterschool.org` | Its own address: links, canonical tags and emails point there, and the server answers only there |
| `formerHosts` | none | No other address leads to it |
| `admins` | `owner@example.com` | A made-up owner. The test accounts are below |
| `gtmId`, `alerts.klaviyoKey`, `groups.googleClientId`, `groups.klaviyoList` | empty | No Tag Manager, analytics, Klaviyo or Google sign-in |
| `opsRepo`, `backupRepo` | empty | No private queue and no copy off the host: staging never sees what a parent or a manager wrote |
| `mail` | Postmark off | The staging mailer puts every email in the outbox anyway |
| `indexNowKey` | empty | Search engines are never told about it |
| `supportUrl`, `supportMonthlyUrl` | empty | The Support page says payments can't be tried on staging (see "Paying on staging") |
| `groups.premiumPay`, `groups.premiumBilling`, `groups.stripeLinkIds` | empty | Stripe's sandbox Payment Links, their ids and the sandbox billing link go here once Josh sets the sandbox up. Until then the premium sign-up says payments can't be tried on staging |

Everything else is the live site's.

## The pages

What a staging build does to every page as it writes it (`stagingFile()` in `build.mjs`, from `write()`):

- **The bar.** After each page's `<body>`, a yellow bar: "Staging: not the real site. Emails, notifications and changes
  go to the outbox", linking to `/outbox/`. The admin pages have it above their frame, and so does a form's "That did
  not send" page. The pages that only send a visitor on (a summer camp that moved onto its
  program's page) have no `<body>`, and no bar.
- **"Staging:" before each page's title**, so a staging tab never looks like the live site's.
- **Out of search engines.** Every page is `noindex` (added where a page doesn't say so already), `.htaccess` sends
  `X-Robots-Tag: noindex, nofollow` with every answer, `robots.txt` disallows everything, and there is no sitemap and no
  IndexNow key file.
- **Nothing from another site.** No Tag Manager, analytics, Clarity, Klaviyo or Google sign-in is in any page. The
  dates-by-email form and the follow boxes stay, so they can be tried: with no Klaviyo key the pages tell Klaviyo
  nothing, and the dates-by-email form says it sent nothing ("This is the preview"). On top of that, `.htaccess` sends
  a `Content-Security-Policy` that lets a page load only from its own address, so the browser refuses anything else a
  page might ask for. The map shows its pins with no streets there, and a premium listing's Instagram posts don't load.
  Links out to programs' own sites are ordinary links, as everywhere.

## On the server

The server code that is only in a staging copy is `src/server/staging.php`, in parts the build pastes in:

| Part | Where it goes | What it does |
|---|---|---|
| `prelude` | The top of every PHP file of a staging build (after `declare(strict_types=1);` in the API) | Turns away any request that isn't for staging's own host name (403, "It answers only at …"), and keeps the outbox |
| `mailer` | Every `/*MAILER*/` marker, in place of the Postmark and host mailers | `pas_postmark()` puts the email in the outbox and answers "sent", so no page ever falls back to the host's own mail |
| `gh` | After `src/server/gh.php` on the edit pages | `gh()`: a read goes to GitHub, anything that would write goes to the outbox |
| `closures` | After `src/server/closures.php` | `cl_fetch()` never reads the District's site: the watch and the dry run find nothing |
| `api` | The end of `groups/api.php` | `db()` adds the four test accounts the first time; `offsite_gh()` as `gh()`; `push_send()` and `owner_push()` put notifications in the outbox; `http_get()` never asks Google; `lf_link_opens()` never opens a manager's sign-up link and answers "can't tell", which sends the save to a person, as the live site does when it can't read a page; `event_geocode()` never asks the Census where an event's address is, so one typed there has no map; `space_put()` tells the families an answer about space is for at once (step C3) |
| `outbox` | `outbox/index.php` | The outbox page |

**How the swap works.** In a staging build each function it replaces is renamed `NAME_real` and staging's own takes its
place (`stagingSwap()` in `build.mjs`), so the live build's code is never touched. The build stops if one of them isn't
there exactly once, so a function renamed later can't slip past the outbox.

**GitHub on staging.** Staging's GitHub key can only read this repository (S2 sets it up). Reads go to GitHub as on the
live site: the switches page reads `data/switches.json` on main, Needs you lists the real pull requests. Anything that
would write (a file, a branch, a pull request, a merge, closing one, GitHub's revert) is put in the outbox instead and
answered the way GitHub answers, so the page carries on as it would on the live site. A branch the copy "started" reads
back as main, so a manager's edit goes all the way through: the branch, the listing's change, its evidence and the pull
request are four lines in the outbox, and the pull request's number is one no real one has (990001 and up). Approve,
Undo and the switches page's buttons do the same. Nothing a staging page does ever reaches `main`: a commit from staging
would land on the live site.

## The outbox

`/outbox/`, on a staging copy only. Every email in full (to, from, reply-to, subject, the words, and "See it as the email
looks" for its HTML), every notification (to whom, its title and words, and the page it opens), and every commit a page
would have made (the file, the branch, the message, and what would change: "- " a line as it is, "+ " as it would be,
three unchanged lines around each change). Newest first, 50 to a page, and Emails, Notifications or Commits alone. Kept
14 days, in a database of its own next to the accounts database (`phillyafterschool-data/outbox.sqlite`), so a write
there never waits on one in the accounts database.

It needs no sign-in, because a test account's sign-in code is read there, and the subdomain's password is the gate.

**Start over**, at the bottom of the outbox, empties the staging database and the outbox (the accounts database's file,
the outbox's, the photos and the daily copies; the server's own secret stays), and the four test accounts are made again
on the next request to the site. The page asks first, and the server takes it only from the page itself (the browser's
`Origin` must be staging's own address).

## The test accounts

The first time the empty staging database is opened, it gets four made-up accounts at `example.com`, which never receives
mail (`staging_seed()`, once: a `staging_seeded` mark in `meta`):

| Address | Who |
|---|---|
| `parent@example.com` | A parent with a school saved (Nebinger) and a child's week planned at a program there, who came by a class chat's link for it (step P9a). Waiting to hear when the manager's second program has a spot, and whether the camp has any (step C3). Follows every event near the test listings, added to the calendar by themselves (step B3), with the first one on it. Follows Nebinger's dates and gets its Sunday email, and two programs there count as new the day the copy was made (step P9d), so Upcoming notifications has "New at Nebinger" on the next first Sunday of a month, when that is within 30 days |
| `manager@example.com` | A manager holding three listings, the first premium: the first two programs whose claim stands by the program's own website (so their own edits go through by themselves, to the outbox), and the first summer camp, given by hand (its edits wait for an owner). The premium one can have 10 events up at once, the others one (step B1). It says it has spots; the second said it has a waitlist 26 days ago, so its answer is about to run out; the camp hasn't said (step C3). Made the share group "Made-up Tuesday crew" (step C10): the parent is in it with Sam's week and hasn't said whether their name can show, the team member only views it and hasn't either, the owner has, and one invitation is unused |
| `team@example.com` | Someone on the team with the Marketing preset |
| `owner@example.com` | An owner: the address on staging's `admins` |

**The notice to people in share groups** (step C10) is on Needs you for the owner. Pressing Send there only marks it: the
ten-minute job sends it, and nothing runs that job on staging. "Send it to me" on The site's emails puts the same words
in the outbox.

**The messages about space** (step C3) don't wait for that job: when the manager says "Spots open", what the parent is told
is in the outbox at once, whatever the hour. The outbox also starts with one "Is there still space?" email to the manager,
whose three links work, once and for a week. "Start over" makes all of it again; a staging copy from before this step
needs that once.

**Who did what** (step A4) starts with four lines, as if the owner had added the team member, given out the camp's listing
and made one premium, and the team member had published some wording. Sign in as `owner@example.com` to open it: what you
decide on Claims, Updates to approve, Needs you or People there adds a line at once.

**Signing in** is by the emailed code, read from the outbox: type the address on the site, then open `/outbox/`. Google
sign-in is off on staging.

## The password

A staging build's `.htaccess` asks for a name and password at every address. The password file sits next to staging's
own public folder, never inside it, and the build is told where with the `STAGING_PASSWORD_FILE` variable (an Actions
variable, step S2): a full path such as `/home/…/domains/staging.phillyafterschool.org/.htpasswd`. Neither the password
nor the path is in the repository's source. The built `.htaccess` on the `staging-live` branch does name the path, which
says where the file is and not what is in it, and the file can't be reached from the web; staging is private from
families, not secret.

- **Stripe's webhook** is the one exception: `stripe/.htaccess` lets `stripe/hook.php` through, because Stripe can't give
  a password and the webhook checks Stripe's signature itself.
- **Without `STAGING_PASSWORD_FILE`** the build says so in a `Note:` and its `.htaccess` turns everyone away
  (`Require all denied`), so a copy built without it is shut, not open. A value that isn't a full path stops the build.
- **Another host name** is turned away by `.htaccess` too (`RewriteRule ^ - [F]`), besides the PHP files' own check.

## Putting staging up

Step S2. Staging is a website of its own on the host, which deploys the `staging-live` branch the way the live site
deploys `live`. Nothing flows back from it: it can't email, charge or commit, and nothing on it reaches `main`.

- **After each publish.** The last step of `.github/workflows/publish.yml` starts `.github/workflows/staging.yml` with
  the commit it just published. So it follows every publish: a merge, the hourly merge's, and the nightly rebuild. It
  is started only when the publish went through: a publish that fails leaves both sites as they were.
- **The job** (`staging.yml`): it checks the commit is on `main` (one of its last 50), runs the staging tests
  (`node tests/run.mjs staging`: the staging build, its server and outbox, this job's own script, and the admin home's
  line; the whole run already passed on that commit in the publish), then `node scripts/staging-copy.mjs`, which builds
  the copy with `STAGING=1` and the `STAGING_PASSWORD_FILE` Actions variable, checks it, and puts it into a clone of
  `staging-live` in place of everything there. The job commits "Staging copy of <commit>" and pushes, only to
  `staging-live`. It tells no search engine anything, and it doesn't draw the pages' link-preview pictures.
- **The checks before anything goes up** (`checkStaging()` in `scripts/staging-copy.mjs`): `.htaccess` asks for the
  password (or turns everyone away) and turns away every other host name; no folder but `stripe/` lets anyone in;
  every page is `noindex` and carries the bar; every PHP file starts with the host check; the outbox is there;
  `robots.txt` shuts search engines out; there is no sitemap and no IndexNow key file; nothing on a page loads from
  another site; and the home page says it is at staging's address. `node scripts/staging-copy.mjs --check` runs them on
  `staging/` by itself.
- **One at a time.** A newer publish's copy cancels an older one still being built (`concurrency` in `staging.yml`).
- **A failure** (the tests, the build or a check) stops the job before the push: staging keeps the copy it had, and the
  live site never depended on it. GitHub's Actions tab shows the run in red; so does the admin home, and the morning
  summary says so.
- **A few minutes** after the publish, most of it the tests. Hostinger then deploys the branch.
- **By hand:** Actions > Staging copy > Run workflow, with the box left empty, builds `main` as it is now. That is how
  to try it the first time, and after changing the Actions variable.

**On the admin home** (`/edit/home/`, for everyone on the team): a line on staging's last build, from GitHub's record of
`staging.yml` (`ap_staging()` in `src/server/autopilot.php`, read at most every five minutes and kept in `meta` as
`staging_last`). Green, "Staging: built {when}, from commit {commit}"; red, "the last build failed", with "See why on
GitHub"; "A newer copy is being built now" while one is; and "Open staging", to staging's address from
`site.config.staging.json`. A run a newer one cancelled doesn't count. The ten-minute job (`staging_watch()`, in
`push_run`) keeps the same, and the morning summary says "Staging's last build failed" when it did, and nothing when it
went up. Nothing is pushed to a phone: a staging build that fails changes nothing for families.

**Setting it up**, once (Josh):

1. **The website.** In hPanel, add `staging.phillyafterschool.org` as a website of its own, not as a folder inside the
   live site's `public_html`, so its key files and database sit next to its own public folder. If the hosting plan has
   no room for another website, staging stops here. Then, in that website's Git section, deploy this repository's
   `staging-live` branch into its `public_html`, with automatic deployment on, as the live site does with `live`. (Hostinger
   deploys only into an empty folder: delete the default page a new website starts with first.)
2. **The password file**, next to staging's public folder, never inside it. The simplest way: in hPanel, Advanced >
   Password Protect Directories, protect staging's `public_html` with a name and password. hPanel makes the file
   **inside** `public_html` (`public_html/.htpasswd`), so move it up one folder in the File Manager (turn on hidden
   files to see it), into `staging.phillyafterschool.org/` beside `public_html`. Left inside, it goes the first time
   `public_html` is emptied for the Git deploy, and staging then refuses every name and password (Dec 15, 2026). Its
   path is then `/home/<account>/domains/staging.phillyafterschool.org/.htpasswd`, with the account folder (`u…`) from
   the `AuthUserFile` line hPanel wrote into `public_html/.htaccess`. hPanel's lines in that `.htaccess` go with the
   next deploy, which brings the build's own; if a deploy fails on them, delete that `.htaccess` and redeploy.
3. **The Actions variable.** On GitHub: Settings > Secrets and variables > Actions > Variables > New repository
   variable, named `STAGING_PASSWORD_FILE`, with that full path. It is a variable, not a secret: it says where the file
   is, not what is in it, and the built `.htaccess` on `staging-live` names it anyway. Until it is set, staging turns
   everyone away, and each run says so.
4. **A GitHub key that can only read.** A fine-grained token on github.com with this repository only, and Contents:
   Read and Actions: Read (nothing else), saved in staging's `phillyafterschool-github.key`, next to its public folder.
   With it, staging's Needs-you and switches pages show the real pull requests and switches, and its admin home its
   own last build. Without it they say GitHub can't be reached; nothing else changes.
5. **Run the job once by hand** (above), wait for Hostinger to deploy, then open staging on a phone with the password,
   and sign in as each test account with the code from `/outbox/`.

## Paying on staging

Stripe's sandbox only, and only once Josh sets it up. Until then:

- **The premium sign-up** offers no pay button. Signing a listing up still works (what it would email goes to the
  outbox), and the page says payments can't be tried on staging because the sandbox links aren't set up
  (`data-nopay="staging"` on `#premium-signup`, read by `src/groups.js`).
- **The Support page** says the same in place of its buttons.

To try payments there: in Stripe's sandbox (test mode), make two Payment Links like the live ones (monthly and yearly
premium), turn on the customer portal for the billing link, and add a webhook pointing at
`https://staging.phillyafterschool.org/stripe/hook.php`; save its signing secret as staging's
`phillyafterschool-stripe.key`. Then a pull request puts the two links, their ids and the billing link in
`site.config.staging.json` (`groups.premiumPay`, `groups.stripeLinkIds.premium`, `groups.premiumBilling`), and, for the
Support page, sandbox links in `supportUrl` and `supportMonthlyUrl` if wanted. Links and ids are public, as on the live
site; no Stripe key goes in the repository. A link from the sandbox has `test_` in it, so the premium page says
"Payments are being tested" and its button says "(test)". The gate holds that pull request for Josh (a payment link).

## What staging doesn't show

- A change before it is live: staging is built after the publish.
- The morning and Sunday emails: `alerts.yml` runs against the live site and Klaviyo sends them.
- The runs: the queue run, the camp run and the others read the ops repository, which staging doesn't have. Something
  sent to the queue on staging stays there. An event a manager posts (step B1) says "Being checked"; the owner publishes
  it from Updates to approve, which puts the commit in the outbox.
- An event posted on staging, on a page: a page is made from `data/events.json` when the site is built. Three made-up
  events at the hidden test listings are on staging's bulletin instead (one of them cancelled).
- Real payments: Stripe's sandbox only, once Josh sets it up.
- The District's closings watch and the mailbox script: nothing pings staging, and it never reads the District's site.
- The map's streets, and a premium listing's Instagram posts.
- Real load, and anything that depends on real families' data.

## The tests

`tests/cases/66-build-staging.mjs` and `67-api-staging.mjs`, with `tests/lib/staging.mjs` building a copy with
`STAGING=1` and serving it at its own address with a stand-in of its own (see `tests/README.md`). Step S2 added
`68-build-staging-job.mjs` (the job's script from a fixture, its checks, the two workflows read as text, and the pay
buttons without sandbox links) and `69-edit-staging-line.mjs` (the admin home's line green and red from the stand-in
GitHub's runs of `staging.yml`, and the morning summary). The workflow itself is tried by hand, once (above). `node
tests/run.mjs staging` runs all four, with 66 and 67; it is what the staging job runs.
