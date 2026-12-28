# Philly After School

A static site: a directory of schools, and one page per school listing after-school
programs with a grade filter. Everything is generated from two data files.

The how-to for the site lives in `docs/`, one file per topic. `CLAUDE.md` is the short version for
agents: the commands, the standing rules and which file to open for a task.

## Topics

| File | What it covers |
|---|---|
| [`docs/setup.md`](docs/setup.md) | **Setup, building and publishing.** What is in the repository, the settings file, the build, and how a change reaches the live site. |
| [`docs/tests.md`](docs/tests.md) | **Tests.** Running the tests, and building the site for a fixed day. |
| [`docs/staging.md`](docs/staging.md) | **Staging.** A private copy of the site with made-up people and every switch on: the staging build, the outbox in place of every email, notification and commit, the test accounts, the password, the job that puts it up after each publish, and paying there. |
| [`docs/operations.md`](docs/operations.md) | **Backups, monitoring and sending email.** The accounts database backups, the restore drill, monitoring, and how the site sends email. |
| [`docs/listings.md`](docs/listings.md) | **Schools and listings: adding, editing, keeping current.** Adding a school, editing a listing, the scheduled research runs, the monthly check, the autopilot gate, code pull requests, the hourly merge and the Needs-you page. |
| [`docs/runs/`](docs/runs/) | **The scheduled runs' prompts.** The queue run, five schools a day, the weekly run and the monthly check: each task's prompt, schedule, model and connectors, to paste into the Claude app. |
| [`docs/pages.md`](docs/pages.md) | **The public pages.** Program, school and neighborhood pages, the sign-up calendar, finding programs, the menu, the map and the small pages. |
| [`docs/camps-and-weekends.md`](docs/camps-and-weekends.md) | **Summer camps and weekend classes.** The summer camp pages and plan, and the weekend classes list. |
| [`docs/planners.md`](docs/planners.md) | **The planners.** Build your week, the days-off and summer plans, the calendar, rosters, and why planners need an account. |
| [`docs/accounts.md`](docs/accounts.md) | **Accounts, profiles and sharing.** Sign-in, accounts, co-parents, share groups, claiming a listing, follows and favorites, the profile and account pages. |
| [`docs/kids-playground.md`](docs/kids-playground.md) | **Kids' Playground.** The kids' section: lightbulbs, pins, the map, the showdown, bingo and Plan my week. |
| [`docs/closures.md`](docs/closures.md) | **School closings, late openings and early dismissals.** The watch on the District's site, the owner's notification and taking one back, the closings page and the school strip, the programs' roll call and usual answers, and families asking to be told. |
| [`docs/events.md`](docs/events.md) | **Events from listings, and the bulletin.** What counts as an event, how one reaches the site from a manager's form, the data file, an event's page, the bulletin, the limits and the switch, bringing events in from a page or a sheet (step B2), and how families follow events, add them to a calendar and hear when one changes (step B3). |
| [`docs/requests.md`](docs/requests.md) | **Asks.** A family asking a program for pickup from its school: the button, what is kept, what managers see and answer, who is told, and the owner's page of asks at unclaimed listings. |
| [`docs/program-managers.md`](docs/program-managers.md) | **Program managers, premium listings and reviews.** What managers can do, premium listings, the monthly numbers, space, granting a claim by hand, and reviews. |
| [`docs/emails.md`](docs/emails.md) | **Editing the wording, and emails to parents.** The /edit/ wording and email editor, date emails, push notifications, this week at your school, new at your school, the owner notes, the morning summary, Emails out (what went out, and "Send it to me"), and the mailbox script with the outreach sender. |
| [`docs/search-and-analytics.md`](docs/search-and-analytics.md) | **Search engines and analytics.** Being found by search engines, analytics, telling parents and managers apart in it, where sign-ups come from, and the numbers by school. |

## Every section, and where it is

The docs refer to each other by section name ("see \"Site admins\""). This list finds the file.

- [`docs/setup.md`](docs/setup.md)
  - [What's here](docs/setup.md#whats-here)
  - [Before launch](docs/setup.md#before-launch)
  - [Build](docs/setup.md#build)
  - [How changes reach the site](docs/setup.md#how-changes-reach-the-site)
  - [Rebuilt every night](docs/setup.md#rebuilt-every-night)
  - [Changing the site's address](docs/setup.md#changing-the-sites-address)
  - [Site admins](docs/setup.md#site-admins)
  - [Switches](docs/setup.md#switches)
- [`docs/tests.md`](docs/tests.md)
  - [Tests](docs/tests.md#tests)
  - [Building for another day (tests only)](docs/tests.md#building-for-another-day-tests-only)
- [`docs/staging.md`](docs/staging.md)
  - [Staging at a glance](docs/staging.md#staging-at-a-glance)
  - [What the staging settings change](docs/staging.md#what-the-staging-settings-change)
  - [The pages](docs/staging.md#the-pages)
  - [On the server](docs/staging.md#on-the-server)
  - [The outbox](docs/staging.md#the-outbox)
  - [The test accounts](docs/staging.md#the-test-accounts)
  - [The password](docs/staging.md#the-password)
  - [Putting staging up](docs/staging.md#putting-staging-up)
  - [Paying on staging](docs/staging.md#paying-on-staging)
  - [What staging doesn't show](docs/staging.md#what-staging-doesnt-show)
  - [The tests](docs/staging.md#the-tests)
- [`docs/operations.md`](docs/operations.md)
  - [Backups, and knowing when something breaks](docs/operations.md#backups-and-knowing-when-something-breaks)
  - [Sending email](docs/operations.md#sending-email)
  - [Payments through Stripe](docs/operations.md#payments-through-stripe)
- [`docs/listings.md`](docs/listings.md)
  - [Edit a listing](docs/listings.md#edit-a-listing)
  - [Add a school](docs/listings.md#add-a-school)
  - [A school's clubs, listed one by one](docs/listings.md#a-schools-clubs-listed-one-by-one)
  - [Keeping it current](docs/listings.md#keeping-it-current)
  - [The autopilot gate](docs/listings.md#the-autopilot-gate)
  - [Code pull requests](docs/listings.md#code-pull-requests)
  - [The Needs-you page, the log, Undo and the switch](docs/listings.md#the-needs-you-page-the-log-undo-and-the-switch)
- [`docs/pages.md`](docs/pages.md)
  - [Schools that aren't covered yet](docs/pages.md#schools-that-arent-covered-yet)
  - [Terms of use](docs/pages.md#terms-of-use)
  - [Where things are: distances and the map](docs/pages.md#where-things-are-distances-and-the-map)
  - [Program pages](docs/pages.md#program-pages)
  - [The bulletin](docs/pages.md#the-bulletin)
  - [The share kit](docs/pages.md#the-share-kit)
  - [The sign-up calendar](docs/pages.md#the-sign-up-calendar)
  - [Sign-up dates need an account](docs/pages.md#sign-up-dates-need-an-account)
  - [Finding programs: filters, types and the school finder](docs/pages.md#finding-programs-filters-types-and-the-school-finder)
  - [Neighborhood pages](docs/pages.md#neighborhood-pages)
  - [The menu](docs/pages.md#the-menu)
  - [The suggestion form](docs/pages.md#the-suggestion-form)
  - [The contact page](docs/pages.md#the-contact-page)
  - [Links out to programs](docs/pages.md#links-out-to-programs)
  - [Links down a long page](docs/pages.md#links-down-a-long-page)
  - [What's new](docs/pages.md#whats-new)
  - [All programs, by kind](docs/pages.md#all-programs-by-kind)
- [`docs/camps-and-weekends.md`](docs/camps-and-weekends.md)
  - [Summer camps](docs/camps-and-weekends.md#summer-camps)
  - [Weekend classes](docs/camps-and-weekends.md#weekend-classes)
- [`docs/planners.md`](docs/planners.md)
  - [My kids' calendar](docs/planners.md#my-kids-calendar)
  - [Signed up, or still to: ticks on the days-off and summer plans, and the to-do list](docs/planners.md#signed-up-or-still-to-ticks-on-the-days-off-and-summer-plans-and-the-to-do-list)
  - [Days of the week, days off, and a saved school](docs/planners.md#days-of-the-week-days-off-and-a-saved-school)
  - [Rosters](docs/planners.md#rosters)
  - [The planners need an account](docs/planners.md#the-planners-need-an-account)
  - [The plan as a calendar](docs/planners.md#the-plan-as-a-calendar)
  - [Eddie in his sunglasses](docs/planners.md#eddie-in-his-sunglasses)
  - [The planners in one place](docs/planners.md#the-planners-in-one-place)
- [`docs/accounts.md`](docs/accounts.md)
  - [Accounts, profiles and sharing](docs/accounts.md#accounts-profiles-and-sharing)
  - [Follow and favorites](docs/accounts.md#follow-and-favorites)
  - [Tabs on the profile, the account and the listings page](docs/accounts.md#tabs-on-the-profile-the-account-and-the-listings-page)
  - [My profile and the account page](docs/accounts.md#my-profile-and-the-account-page)
- [`docs/kids-playground.md`](docs/kids-playground.md)
  - [Kids' Playground](docs/kids-playground.md#kids-playground)
- [`docs/program-managers.md`](docs/program-managers.md)
  - [The managers page, opening on the listing (step M3)](docs/program-managers.md#the-managers-page-opening-on-the-listing-step-m3), with [premium inside the page (step M4)](docs/program-managers.md#premium-inside-the-page-step-m4) and [the page in a frame of its own (step M5)](docs/program-managers.md#the-managers-page-in-a-frame-of-its-own-step-m5), and ["Get premium" in it (step M6)](docs/program-managers.md#get-premium-and-what-premium-includes-step-m6)
  - [Your listing this month](docs/program-managers.md#your-listing-this-month)
  - [Program managers' own fields](docs/program-managers.md#program-managers-own-fields), with [a written update, read back to the manager](docs/program-managers.md#a-written-update-read-back-to-the-manager-step-m1) and [more of the listing in its own fields](docs/program-managers.md#more-of-the-listing-in-its-own-fields-step-m2)
  - [Is there space](docs/program-managers.md#is-there-space)
  - [Reviews](docs/program-managers.md#reviews), with [a line for a program's families (step P9b)](docs/program-managers.md#a-line-for-a-programs-families)
  - [Premium listings](docs/program-managers.md#premium-listings)
  - [Paying, and what Stripe tells the site](docs/program-managers.md#paying-and-what-stripe-tells-the-site)
  - [The Sponsored page](docs/program-managers.md#the-sponsored-page)
  - [What stays free](docs/program-managers.md#what-stays-free)
  - [The way in for program managers](docs/program-managers.md#the-way-in-for-program-managers)
  - [Emails to program managers about their listing](docs/program-managers.md#emails-to-program-managers-about-their-listing)
  - [Giving a listing by hand](docs/program-managers.md#giving-a-listing-by-hand)
  - [Listings, for the team (step A3)](docs/program-managers.md#listings-for-the-team)
- [`docs/closures.md`](docs/closures.md)
  - [Closings at a glance](docs/closures.md#closings-at-a-glance)
  - [What the watch reads](docs/closures.md#what-the-watch-reads)
  - [An event](docs/closures.md#an-event)
  - [The roll call](docs/closures.md#the-roll-call)
  - [Families](docs/closures.md#families)
  - [Taking it back](docs/closures.md#taking-it-back)
  - [The emails](docs/closures.md#the-emails)
  - [Planned early dismissals](docs/closures.md#planned-early-dismissals)
  - [The tests](docs/closures.md#the-tests)
- [`docs/events.md`](docs/events.md)
  - [What counts as an event](docs/events.md#what-counts-as-an-event)
  - [How one reaches the site](docs/events.md#how-one-reaches-the-site)
  - [Bringing events in](docs/events.md#bringing-events-in)
  - [The data](docs/events.md#the-data)
  - [The pages](docs/events.md#the-pages)
  - [Following events and adding them](docs/events.md#following-events-and-adding-them)
  - [Settings](docs/events.md#settings)
  - [Turning it off](docs/events.md#turning-it-off)
- [`docs/requests.md`](docs/requests.md)
  - [Asks for pickup](docs/requests.md#asks-for-pickup)
- [`docs/emails.md`](docs/emails.md)
  - [Editing the site's wording](docs/emails.md#editing-the-sites-wording)
  - [Notifications without an app](docs/emails.md#notifications-without-an-app)
  - [Dates by email](docs/emails.md#dates-by-email)
  - [This week at your school](docs/emails.md#this-week-at-your-school)
  - [New at your school](docs/emails.md#new-at-your-school)
  - [An email to you for each new account](docs/emails.md#an-email-to-you-for-each-new-account)
  - [An email to you for each answer](docs/emails.md#an-email-to-you-for-each-answer)
  - [The morning summary](docs/emails.md#the-morning-summary)
  - [Emails out](docs/emails.md#emails-out)
  - [The mailbox script](docs/emails.md#the-mailbox-script)
- [`docs/search-and-analytics.md`](docs/search-and-analytics.md)
  - [Parents and program managers, told apart](docs/search-and-analytics.md#parents-and-program-managers-told-apart)
  - [Where a sign-up came from](docs/search-and-analytics.md#where-a-sign-up-came-from)
  - [Numbers by school](docs/search-and-analytics.md#numbers-by-school)
  - [Being found by search engines](docs/search-and-analytics.md#being-found-by-search-engines)
  - [Analytics](docs/search-and-analytics.md#analytics)

A map of the main functions in `build.mjs` and `src/server/groups-api.php`, with line numbers, is in
[`docs/code-map.md`](docs/code-map.md). The publishing job rewrites it.
