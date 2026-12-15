# Staging: a private copy of the site

Step S1 of the master plan. A staging copy is the site as `main` has it, built a second time for a private address
with made-up people: every switch on, nothing loaded from another site, and an outbox in place of every email,
notification and commit. It is where a step is tried before its switch is turned on for families. Putting it up at
`staging.phillyafterschool.org` after each publish is step S2, which isn't built yet: until then, a staging copy is
something a session or the tests build and run on their own machine.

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
| `supportUrl`, `supportMonthlyUrl` | empty | The Support page says contributions are being set up |
| `groups.premiumPay`, `groups.premiumBilling`, `groups.stripeLinkIds` | empty | Stripe's sandbox Payment Links, their ids and the sandbox billing link go here once Josh sets the sandbox up. Until then nothing can be paid for on staging |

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
| `api` | The end of `groups/api.php` | `db()` adds the four test accounts the first time; `offsite_gh()` as `gh()`; `push_send()` and `owner_push()` put notifications in the outbox; `http_get()` never asks Google; `lf_link_opens()` never opens a manager's sign-up link and answers "can't tell", which sends the save to a person, as the live site does when it can't read a page |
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
| `parent@example.com` | A parent with a school saved (Nebinger) and a child's week planned at a program there |
| `manager@example.com` | A manager holding three listings, the first premium: the first two programs whose claim stands by the program's own website (so their own edits go through by themselves, to the outbox), and the first summer camp, given by hand (its edits wait for an owner) |
| `team@example.com` | Someone on the team with the Marketing preset |
| `owner@example.com` | An owner: the address on staging's `admins` |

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

## What staging doesn't show

- A change before it is live: staging is built after the publish (S2).
- The morning and Sunday emails: `alerts.yml` runs against the live site and Klaviyo sends them.
- The runs: the queue run, the camp run and the others read the ops repository, which staging doesn't have. Something
  sent to the queue on staging stays there.
- Real payments: Stripe's sandbox only, once Josh sets it up.
- The District's closings watch and the mailbox script: nothing pings staging, and it never reads the District's site.
- The map's streets, and a premium listing's Instagram posts.
- Real load, and anything that depends on real families' data.

## The tests

`tests/cases/66-build-staging.mjs` and `67-api-staging.mjs`, with `tests/lib/staging.mjs` building a copy with
`STAGING=1` and serving it at its own address with a stand-in of its own (see `tests/README.md`).
