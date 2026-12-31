# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (9861 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–36 | (top of the file) | `readJson` 20, `STAGING_URL` 36 |
| 37–220 | switches | `switchOn` 150, `ageStep` 168, `gradesToAges` 170, `agesBetween` 171, `notPosted` 185, `typeIcon` 219 |
| 221–292 | site copy | `copyId` 227, `emailId` 233, `isRemoved` 244, `T` 245, `copyNow` 258, `emailCopy` 263, `dropEmpty` 276, `stamp` 284, `sharePagePath` 288, `sharePageStamp` 290 |
| 293–314 | helpers | `esc` 294, `link` 295, `expandGrades` 301, `longDate` 308, `checkedOn` 311, `checkedLine` 312, `telHref` 313 |
| 315–339 | validation | `isUrl` 339 |
| 340–734 | links out to programs | `outUrl` 348, `bareHost` 356, `ownHosts` 358, `howToRead` 444, `flat` 446, `namesSchool` 447, `checkList` 450, `isIso` 544, `okDays` 545, `kindError` 594, `reachMiles` 635, `CAMP_GUIDES` 640, `guideOf` 641 |
| 735–784 | events from listings | — |
| 785–1123 | page shell | `correctionHref` 800, `dayScene` 805, `weekendScene` 836, `summerScene` 869, `street` 895, `getAppDialog` 934, `layout` 958 |
| 1124–1129 | calendar files for registration dates | — |
| 1130–1209 | ↳ days of the week, and days off | `daysText` 1131, `daysLine` 1132, `pickyDays` 1133, `isoAdd` 1134, `weekday` 1135, `dayDate` 1136, `closedDays` 1138, `schoolOff` 1146, `schoolLastDay` 1147, `campsOn` 1150, `nextOff` 1159, `ordinal` 1166, `ordDate` 1167, `offSpan` 1168, `lowerSeason` 1169, `offAsk` 1170, `nextOffBar` 1171, `ymd` 1174, `nextDay` 1175, `shortDate` 1176, `upcomingDates` 1177, `dateKind` 1179, `kindTag` 1181, `calTitle` 1182, `calDetails` 1183, `gcalUrl` 1184, `icsText` 1189, `icsLines` 1190, `icsFile` 1191 |
| 1210–1221 | reviews | `stars` 1211, `allReviewsFor` 1212, `reviewsFor` 1213, `kidReviewsFor` 1214, `gradeWord` 1215, `kidBy` 1217, `monthYear` 1218, `schoolShort` 1219 |
| 1222–1238 | pieces shared by the program card and the program page | `gradeText` 1223, `gradeStrip` 1224, `phoneLink` 1229, `contactHtml` 1230, `registerText` 1231 |
| 1239–1311 | ↳ sign-up dates for someone signed in ("datesNeedAccount"; docs/pages.md… | `dateLocked` 1246, `gatedCls` 1247, `lockLinks` 1249, `datesLock` 1252, `gatedLd` 1261, `withGatedLd` 1262, `datesHtml` 1268, `nextTermHtml` 1272, `average` 1279, `reviewItems` 1280, `reviewsBlock` 1282, `sourceLinks` 1290, `programPath` 1291, `placeLd` 1294, `fullName` 1302 |
| 1312–1348 | neighborhoods | `hoodSlug` 1315, `dayLabel` 1317, `daySlug` 1318, `dayPath` 1319, `schoolHoods` 1320, `programHoods` 1321, `hoods` 1323, `hoodPath` 1330, `hoodLinks` 1331, `plural` 1332, `schoolRow` 1335, `haystack` 1345 |
| 1349–1466 | where things are | `coordsOf` 1355, `milesApart` 1362, `placesOf` 1365, `NEAR_HOODS` 1375, `milesFrom` 1419, `milesText` 1420, `kindsOf` 1421, `saysHelp` 1426, `offersHelp` 1427, `costKinds` 1428, `freeOnlyFor` 1432, `schoolRun` 1435, `campOnly` 1440, `clubGrades` 1442, `clubsOfType` 1443, `clubDays` 1445, `clubBrief` 1446, `clubsByType` 1447, `itemAttrs` 1449, `typeTags` 1450, `mini` 1453, `servedLines` 1455, `programRow` 1459 |
| 1467–1635 | one row for every list | `offBreaks` 1475, `campAgeList` 1481, `shapeFor` 1482, `listRow` 1486, `heroGo` 1519, `planLine` 1522, `nearRow` 1533, `nearMap` 1534, `sortedSchools` 1543, `focusOn` 1544, `schoolSelect` 1545, `focusCard` 1546, `filterBar` 1572, `bulb` 1633, `noMatch` 1634 |
| 1636–1671 | program card | `card` 1637 |
| 1672–1674 | a page per program | `listNames` 1673 |
| 1675–1688 | dates by email | `longDay` 1686, `sendOn` 1688 |
| 1689–1727 | ↳ this week at a school | `weekMonday` 1693, `earlyWhat` 1698, `schoolWeek` 1704, `weekendEvents` 1723, `weekLabel` 1724, `thisMonday` 1726 |
| 1728–2112 | ↳ when did each date reach the site? | `phillyDay` 1734, `firstSeen` 1735, `postedOn` 1759, `dayAfter` 1760, `signupItems` 1771, `noteDays` 1785, `mailUrl` 1787, `mailLink` 1789, `spaceMail` 1807, `feedEntry` 1810, `leadPart` 1817, `weekSpace` 1865, `lateAlertItems` 1866, `alertsFeed` 1902, `alertsBox` 1916, `followBox` 1952, `datesBox` 1980, `stopPage` 1983, `alertsPage` 1995, `servedBy` 2019, `servedSummary` 2021, `servedPills` 2030, `programAddress` 2034, `saysPhilly` 2046, `titleName` 2048, `picksUp` 2049, `programTitle` 2050, `campTitle` 2070, `servedShort` 2082, `programDescription` 2090, `fold` 2108 |
| 2113–2343 | a program's page | `campOf` 2118, `partsOf` 2120, `runsStrip` 2122, `kindSection` 2123, `offDatesHtml` 2129, `spotItem` 2154, `spotlight` 2156, `programPage` 2165, `programsPage` 2322 |
| 2344–2433 | program types | `KIND_LIST` 2349, `ofKind` 2351, `typeCount` 2352, `liveTypes` 2353, `typeChips` 2354, `kindSections` 2357, `shapedAll` 2364, `typeSections` 2369, `pageNav` 2382, `typesPage` 2383, `typePage` 2393 |
| 2434–2459 | by day of the week | `byDayPage` 2436 |
| 2460–2468 | pages | `forSchool` 2461, `schoolChecked` 2464, `tally` 2465, `clock` 2466, `gradeSpan` 2467 |
| 2469–2519 | the school finder | `streetKey` 2471, `milesBetween` 2472, `finderData` 2477, `finderBox` 2491, `schoolsPage` 2499 |
| 2520–2788 | a page for each school that isn't covered yet | `uncoveredPath` 2529, `nearTo` 2530, `milesPill` 2531, `nearbyFor` 2532, `askPanel` 2544, `schoolsBy` 2561, `finderNear` 2562, `uncoveredSchoolPage` 2565, `uncoveredIndexed` 2626, `schoolRequestPage` 2629, `schoolRequestPhp` 2653, `schoolWeekSection` 2665, `schoolPage` 2704 |
| 2789–3113 | the share kit (step P9b; docs/pages.md, "The share kit") | `kitPath` 2796, `kitLink` 2797, `kitButton` 2798, `kitScript` 2805, `kitWhat` 2807, `sharePage` 2809, `kitListing` 2859, `KIT_AT` 2860, `placeData` 2876, `placeInput` 2877, `heroNames` 2883, `offOption` 2897, `heroSearch` 2898, `homePage` 2923, `neighborhoodsPage` 3001, `hoodDescription` 3030, `hoodTitle` 3039, `neighborhoodPage` 3044 |
| 3114–3733 | terms of use | `termsPage` 3118, `privacyPage` 3214, `supportPage` 3384, `aboutPage` 3412, `suggestPage` 3485, `ideasPage` 3573, `ideasThanksPage` 3612, `thanksPage` 3618, `sendPhp` 3626, `fail` 3633, `field` 3639, `one_line` 3644 |
| 3734–3851 | contact | `contactPage` 3735, `contactThanksPage` 3785, `contactPhp` 3790, `fail` 3797, `field` 3803, `one_line` 3808 |
| 3852 | days off | — |
| 3853–4115 | a page for each day, or break, that school is closed | `fullDay` 3858, `monthDay` 3859, `dayOffPage` 3860, `daysOffBits` 3938, `closingsLine` 3969, `offFacts` 3971, `headsUpBox` 3978, `dayCampsPage` 3982, `daysOffPage` 4024 |
| 4116–4218 | share groups (accounts, class codes) | `premiumMode` 4121, `REQUESTS` 4128, `REQUEST_RULES` 4137, `CLOSURES` 4148, `clDistrict` 4156, `clSchools` 4159, `clOff` 4160, `closuresConf` 4161, `closuresPhp` 4162, `PM_PRICE` 4171, `PM_PAY` 4181, `STRIPE_CONF` 4196 |
| 4219–4277 | what each planner looks like, for someone who hasn't signed in | `planExample` 4224 |
| 4278–4492 | the planners, for someone who hasn't signed in | `showIcon` 4299, `miniArt` 4321, `heroCta` 4323, `showExample` 4326, `planShow` 4425, `groupsAttrs` 4492 |
| 4493–4517 | directors | `baseDomain` 4499, `claimMode` 4501 |
| 4518–4677 | events from listings | `EVENTS_SHEET` 4528, `listingFrameHead` 4545, `EVENT_RULES` 4563, `eventPath` 4569, `eventHost` 4572, `stagingEvents` 4581, `eventOrder` 4591, `eventsOf` 4595, `evClock` 4600, `evTime` 4601, `evDay` 4602, `evWhen` 4603, `evWhere` 4604, `evPrice` 4605, `evFactsSum` 4608, `evAges` 4611, `evOffset` 4620, `evIso` 4621, `evUtc` 4622, `evEndUtc` 4623, `evDetails` 4624, `eventGcal` 4625, `eventIcsPath` 4626, `eventIcs` 4627, `evData` 4639, `evGone` 4640, `eventRow` 4642, `eventShape` 4652, `eventsSection` 4655, `eventLine` 4663, `hoodEvents` 4665 |
| 4678–4726 | ↳ following events, adding them, and a phone's own calendar (step B3;… | `hoodRow` 4683, `eventHoods` 4684, `nearMilesWords` 4707, `topicWord` 4708, `eventsMail` 4709, `eventAlerts` 4717 |
| 4727–5038 | ↳ what's new at a school, once a month (step P9d; docs/emails.md, "New at your… | `newAtMail` 4745, `reviewIds` 4748, `evFollowKeys` 4751, `evAutoTick` 4752, `feedAddress` 4755, `evPhone` 4756, `likeTheseBox` 4765, `eventsFeedPhp` 4786, `eventPage` 4824, `bulletinPage` 4884, `builtEvents` 4917, `EVENTS_CONF` 4918, `daysSince` 4926, `staleTold` 4927, `asksFor` 4928, `programTile` 4934, `claimListings` 4940, `lookWhat` 4944, `lookFacts` 4945, `claimListingsBare` 4949, `moreFields` 4960, `campMoreFields` 4967, `moreDates` 4968, `listingFields` 4971, `notPostedWords` 4980, `listingTools` 4981, `photoSlot` 4990, `premiumSlot` 4993, `closureWords` 4998, `closureSlot` 4999, `closureStrip` 5002, `spaceSlot` 5004, `askSlot` 5009, `askRowSlot` 5017, `spotSlot` 5028, `claimedMark` 5029, `jumpNav` 5031, `accountHoods` 5033, `groupsScript` 5038 |
| 5039–5293 | small drawings for the account and managers pages, in the site's colors | `artWeek` 5043, `artChip` 5045, `artBox` 5046, `artKid` 5048, `artYearRibbon` 5051, `artPencil` 5061, `artListingKept` 5063, `artStar` 5099, `artBulb` 5100, `artPin` 5101, `artCloudQ` 5102, `artRow` 5104, `accountArt` 5107, `accountPage` 5189, `profilePage` 5274, `movedPage` 5286 |
| 5294–6870 | for the people who manage a program | `CLAIM_GETS` 5296, `CLAIM_GETS_ALL` 5297, `claimDemo` 5305, `directorsPage` 5345, `premiumPage` 5426, `claimWhyOptions` 5572, `claimWords` 5573, `editClaimsPhp` 5605, `cl_pager` 5778, `tell` 5826, `groupsInfo` 6201, `joinPage` 6206, `groupPage` 6226, `groupsApiPhp` 6238, `queuePhp` 6260, `mailPhp` 6263, `readbackPhp` 6267, `actionsPhp` 6271, `contentPhp` 6287, `eventsPhp` 6290, `MODERATION` 6293, `emailHidden` 6308, `phpCopy` 6317, `phpCallArgs` 6351, `checkSendIds` 6375, `boardPage` 6380, `rvNames` 6593, `reviewPage` 6594, `reviewPolicyPage` 6681, `reviewThanksPage` 6727, `reviewNoScriptPhp` 6739, `reviewPhp` 6749, `fail` 6761, `field` 6767, `one_line` 6772 |
| 6871–6991 | sending mail | `pas_mail_key` 6877, `pas_mail_via` 6885, `pas_mail_note` 6887, `pas_mail_state` 6900, `pas_mail_week` 6905, `pas_mail_kind` 6913, `pas_postmark` 6916, `pas_mail_via` 6945, `pas_mail_note` 6946, `pas_mail_state` 6947, `pas_mail_week` 6948, `pas_mail_kind` 6949, `pas_postmark` 6950, `mailerPhp` 6952, `apiFunctionsPhp` 6958, `apiConstsPhp` 6972, `sentCountPhp` 6983 |
| 6992–7044 | a staging copy's server code (step S1 of the master plan;… | `STAGING_PARTS` 6996, `stagingPart` 7010, `stagingSwap` 7013, `stagingFile` 7034 |
| 7045–7271 | edit mode | `teamGroups` 7123, `editAuthPhp` 7128, `edit_key` 7133, `edit_db` 7149, `edit_account` 7177, `edit_admin` 7200, `edit_row_can` 7208, `edit_editor` 7217, `edit_signed_in` 7234, `edit_owner` 7238, `edit_can` 7242, `edit_can_any` 7250, `edit_pages` 7257, `edit_open` 7265 |
| 7272–7846 | the admin's own frame (step A10 of the master plan; docs/setup.md, "Site… | `adminFramePhp` 7279, `admin_groups` 7283, `admin_counts` 7291, `admin_side` 7320, `adminLayout` 7343, `editSignInPage` 7395, `editIndexPhp` 7409, `editStatsPhp` 7432, `editRequestsPhp` 7578, `editEmails` 7672, `emailTestLines` 7674, `editEmailsPage` 7675, `editEmailsPhp` 7688, `email_test_allowed` 7703, `email_test_send` 7715, `editSentPhp` 7752, `db` 7767, `editPage` 7772, `editPhp` 7831, `ghPhp` 7845 |
| 7847–7924 | the research runs' queue | `editQueuePhp` 7848 |
| 7925–8064 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 7931, `editAutopilotPage` 7934, `editNeedsPhp` 7956, `whoNoticeWords` 7962, `editClosuresPhp` 7970, `editAutopilotPhp` 7975, `editActionsPhp` 7977, `switchesConfig` 7980, `editSwitchesPhp` 7988, `editHomePhp` 7989, `homeSearchConfig` 7992, `hoodNameOf` 8003, `teamListings` 8005, `listingsPhp` 8025, `editListingsPhp` 8029, `editSchoolsPhp` 8049, `editPeoplePhp` 8057 |
| 8065–8098 | summer camps | `OUTSIDE_AREA` 8087, `campAreas` 8088, `travelLine` 8091, `vouchLine` 8097, `seasonPill` 8098 |
| 8099–8165 | summer schedule | `lowCost` 8113, `utcDay` 8121, `plusDays` 8122, `mondayOf` 8123, `campWeeks` 8124, `summerPlan` 8151 |
| 8166–8171 | my kids' calendar | — |
| 8172–8588 | Kids' Playground | `mapHood` 8194, `HOOD_AREA` 8254, `mapArea` 8266, `mapAreas` 8267, `surpriseHoods` 8284, `kidsStar` 8321, `kidsDot` 8322, `kidsIcon` 8413, `bingoCard` 8422, `actHits` 8479, `kidsData` 8493, `kidsDataV` 8526, `kidsShowcase` 8531, `kidsHow` 8559, `kidsPage` 8570 |
| 8589–8707 | Account Features | `FEATS` 8593, `featArt` 8596, `featPage` 8628 |
| 8708–9141 | the planners in one place | `schedulesPage` 8710, `todoPage` 8778, `calendarPage` 8831, `summerSchedulePage` 8970, `summerWeeksPage` 9090 |
| 9142–9384 | a page per summer camp | `campPath` 9144, `campLink` 9146, `campAsListing` 9148, `campAges` 9149, `campPrice` 9150, `campHoursShort` 9151, `campWeeksShort` 9152, `summerBlock` 9156, `campPage` 9196, `campMovedPage` 9258, `summerCampsPage` 9272, `sponsoredPage` 9323, `freeCampsPage` 9352 |
| 9385–9434 | school closings (step P8 of the master plan; docs/closures.md) | `closuresPage` 9392, `closuresAnswerPage` 9416, `spaceAnswerPage` 9427 |
| 9435–9512 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 9441, `followMini` 9447, `datesPage` 9453 |
| 9513–9548 | weekend classes | `weekendAreas` 9518, `weekendByArea` 9519, `weekendRow` 9520, `weekendPage` 9525 |
| 9549–9641 | all programs | `allProgramsPage` 9554, `notFoundPage` 9632 |
| 9642–9861 | write | `write` 9644 |

## src/server/groups-api.php (8969 lines)

The accounts API. `build.mjs` writes it into the site as `groups/api.php`, with its settings filled in. Functions
first, then the 128 routes, which live in one `switch` on the method and action.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–95 | (top of the file) | `out` 90, `fail` 91, `b64` 92, `h` 93, `now` 94 |
| 96–389 | where things are kept | `data_dir` 97, `secret` 102, `db` 116, `seal_existing` 338, `q` 354, `row` 355, `val` 356, `bump` 358, `tidy` 363 |
| 390–432 | a copy of the database, once a day | `today_ny` 396, `backup_dir` 397, `last_backup` 398, `backup` 403 |
| 433–561 | a copy off the host, once a day | `offsite_repo` 445, `offsite_token` 446, `offsite_gh` 451, `offsite_key` 464, `offsite_seal` 465, `offsite_open` 470, `offsite_counts` 478, `offsite_state` 488, `offsite_photos_left` 494, `offsite_fail` 502, `offsite_run` 503 |
| 562–568 | slowing down guessing and floods | `who` 563, `too_many` 564, `note` 567 |
| 569–613 | the request | `str` 594, `first_name` 600, `person_name` 605, `group_name` 609 |
| 614–643 | who is signed in | `set_session_cookie` 615, `session_ends` 619, `current_user` 622, `need_user` 638 |
| 644–707 | email | `send_mail` 652, `t` 682, `paras` 689, `email_html` 694 |
| 708–728 | group codes | `new_code` 709, `tidy_code` 715, `code_mac` 716, `code_seal` 717, `code_open` 722 |
| 729–754 | what is kept about a child is encrypted in the file | `seal_key` 737, `seal` 738, `unseal` 745, `by_name` 753 |
| 755–783 | a child's week | `programs` 756, `schools` 769, `school_names` 770, `hoods` 779 |
| 784–807 | a phone number for texts | `phone_clean` 788, `phone_show` 793, `phone_set` 797 |
| 808–1084 | following and favorites | `mark_name` 812, `stop_code` 827, `stop_hash` 832, `stop_mark` 833, `muted` 839, `follow_kinds` 842, `only_mark` 849, `follow_on` 853, `follow_off` 867, `follow_off_all` 873, `fav_on` 877, `marks_out` 885, `clean_week` 909, `week_from_full` 929, `week_kid` 943, `week_count` 948, `week_follow` 950, `week_shares` 958, `clean_week_full` 969, `week_out` 994, `grade_list` 997, `kids_list` 999, `clean_summer` 1010, `summer_out` 1038, `clean_daysoff` 1051, `daysoff_out` 1074 |
| 1085–1376 | the passport | `school_year` 1107, `passport_key` 1112, `passport_clean` 1113, `passport_kid` 1171, `passport_row` 1177, `passport_data` 1183, `passport_suggest` 1189, `passport_out` 1243, `program_pins` 1255, `passport_favs` 1269, `profile_out` 1275, `closures_mine` 1282, `kid_out` 1283, `membership` 1287, `invited` 1293, `not_invited` 1296, `invite_out` 1299, `send_invite` 1306, `invite_one` 1340, `need_owner` 1360, `my_groups` 1365 |
| 1377–1557 | who is in a group (step C10; docs/accounts.md, "Who’s in a group") | `group_who_on` 1384, `who_now` 1385, `who_ny` 1386, `who_shuts` 1389, `who_state` 1393, `group_size` 1399, `who_closed` 1404, `who_full` 1405, `who_can` 1407, `who_mine` 1414, `who_out` 1422, `who_joined` 1438, `who_due` 1450, `who_tell` 1470, `who_notice` 1496, `who_notice_send` 1508, `who_run` 1541, `ready` 1556 |
| 1558–1595 | numbers by school, and where a sign-up came from (step P9a;… | `signup_source` 1564, `planned_today` 1571, `days_from` 1575, `families_active` 1578, `school_numbers` 1585 |
| 1596–1716 | co-parents | `home_id` 1605, `household` 1606, `in_list` 1612, `home_user` 1613, `named` 1618, `coparent_out` 1620, `send_coparent_invite` 1639, `me_out` 1657, `has_family` 1672, `is_admin` 1680, `team_pages` 1689, `role_of` 1713 |
| 1717–1750 | directors | `listings` 1721, `base_domain` 1726, `email_domain` 1731, `stats_of` 1736 |
| 1751–1987 | notifications on a phone or computer (web push) | `meta_get` 1756, `meta_set` 1757, `b64u_dec` 1758, `ec_point` 1762, `vapid` 1766, `push_endpoint_ok` 1786, `push_state` 1796, `push_send` 1802, `push_to_user` 1844, `push_feed` 1855, `event_fits` 1864, `push_events` 1880, `push_due` 1919, `push_note` 1953, `push_ahead` 1976 |
| 1988–2142 | ↳ what's new at a school, once a month (step P9d; docs/emails.md, "New at your… | `newat_on` 1997, `seen_note` 2001, `newat_day` 2019, `newat_issues` 2026, `newat_facts` 2037, `newat_entries` 2059, `newat_for` 2091, `alerts_tally` 2104, `push_run` 2112 |
| 2143–2346 | premium listings | `premium_mode` 2147, `is_premium` 2152, `events_on` 2162, `events_rules` 2163, `events_limit` 2164, `events_used` 2172, `holds` 2177, `premium_shows` 2181, `photos_public` 2186, `photos_of` 2191, `social_url` 2200, `post_url` 2215, `extra_live` 2220, `extras_out` 2227, `stats_more` 2240, `premium_out` 2258, `claim_out` 2278, `space_of` 2338, `photo_live` 2343, `photo_file` 2346 |
| 2347–2463 | a manager's own fields | `manager_fields_mode` 2362, `claim_by_domain` 2364, `lf_time` 2369, `lf_day_names` 2374, `told_sum` 2383, `lf_apply` 2390, `repo_json` 2397, `lf_publish` 2404, `my_claims` 2459 |
| 2464–2755 | more of the listing in the manager's own tools (step M2) | `lf_mins` 2478, `lf_clock` 2480, `lf_span` 2488, `lf_md` 2496, `lf_join` 2497, `lf_monday` 2498, `lf_session` 2501, `lf_weeks_line` 2508, `more_district_days` 2513, `lf_link_opens` 2525, `more_old` 2545, `more_part` 2558, `more_send` 2726 |
| 2756–2948 | a manager's written update, read back to them (step M1) | `readback_on` 2765, `readback_days` 2766, `readback_runs` 2767, `readback_ctx` 2769, `readback_state` 2774, `readback_says` 2787, `readback_files` 2792, `readback_take` 2818, `readback_tell_owner` 2846, `readback_token` 2858, `readback_check` 2860, `readback_mail` 2867, `readback_sweep` 2900, `readback_confirm` 2914, `readback_fix` 2936, `readback_out` 2944 |
| 2949–2985 | asking for a school that isn't covered yet | `school_ask_on` 2953, `tell_owner` 2980 |
| 2986–3189 | asks | `request_on` 3006, `request_rule` 3016, `request_serves` 3024, `request_home` 3030, `request_days` 3035, `request_answer_of` 3040, `request_view` 3046, `request_make` 3062, `requests_out` 3095, `requests_for_listing` 3105, `requests_tell` 3129, `requests_run` 3165 |
| 3190–3354 | spots and space (step C3; docs/requests.md, "Asks about space") | `spots_on` 3199, `day_short` 3200, `spots_waiting` 3203, `space_put` 3214, `spots_run` 3221, `spot_tell` 3247, `space_token` 3281, `space_link` 3282, `space_again` 3293, `push_space` 3327 |
| 3355–3640 | school closings and surprise early dismissals (step P8; docs/closures.md) | `closures_cfg` 3365, `closures_now` 3373, `closures_watch_on` 3374, `closures_families_on` 3375, `closures_school_ok` 3377, `closures_event_out` 3381, `closures_live` 3386, `closures_policy_of` 3388, `closures_programs` 3393, `closures_token` 3403, `closures_check` 3404, `closures_how` 3415, `closures_publish` 3422, `closures_watch` 3449, `closures_send` 3509, `closures_words` 3568, `closures_mail_parent` 3574, `closures_mail_roll` 3590, `closures_mail_fix` 3616, `closures_out` 3627 |
| 3641–3903 | emails to the people who run a listing | `listing_url` 3648, `listing_plain` 3649, `mgr_holders` 3651, `mgr_send` 3662, `mgr_next` 3685, `mgr_asks` 3698, `listing_page_on` 3703, `listing_look` 3708, `mgr_prompt` 3718, `mgr_plural` 3748, `mgr_numbers` 3750, `mgr_run` 3766 |
| 3904–3965 | a new account | `owner_note_mode` 3911, `signup_note` 3918, `signup_named` 3930, `signup_catchup` 3937, `signup_digest` 3946 |
| 3966–4333 | the private queue (scaling plan, Phase 2) | `ops_repo` 3994, `queue_ctx` 3995, `queue_run` 4005, `queue_outcomes` 4025, `queue_apply` 4058, `review_after_outcome` 4100, `queue_settle_proposal` 4106, `queue_merges` 4115, `queue_tell` 4147, `queue_reply` 4167, `answer_copies_on` 4180, `answer_copy` 4181, `queue_missing_words` 4200, `queue_reply_parts` 4209 |
| 4334–4607 | the mailbox (scaling plan, Phase 5) | `people_mail` 4348, `outreach_mode` 4355, `mail_key` 4363, `mail_shared_key` 4365, `mail_auth` 4374, `mail_id_str` 4382, `mail_text_in` 4384, `mail_first_name` 4390, `mail_store` 4393, `mail_draft` 4447, `mail_after_outcome` 4464, `mail_answer` 4475, `mail_answer_text` 4484, `mail_beat` 4528, `mail_state` 4549, `outreach_copy` 4563 |
| 4608–4724 | reviews and what managers add (scaling plan, Phase 6) | `mod_cfg` 4614, `mod_private` 4615, `review_fresh_mode` 4618, `listing_names` 4623, `content_mode` 4626, `claim_code_on` 4633, `mask_email` 4639, `content_decisions` 4644, `content_apply` 4674, `content_publish` 4704 |
| 4725–4957 | events from listings (step B1 of the master plan; docs/events.md) | `event_rule_words` 4733, `event_hold_words` 4752, `event_built` 4758, `event_state_words` 4760, `event_live_by` 4780, `events_out` 4796, `event_geocode` 4829, `event_from_form` 4851, `event_slug` 4933, `event_pass` 4939, `event_apply` 4947 |
| 4958–5101 | ↳ the pull requests | `event_pull_state` 4960, `event_pull_merged` 4969, `event_pull_closed` 4973, `event_pull_drop` 4977, `events_publish` 4986, `event_queue_item` 5048, `event_clean` 5056, `events_changed` 5067, `events_run` 5084 |
| 5102–5333 | following events, adding them, and what is ahead (step B3; docs/events.md,… | `events_follow_on` 5107, `events_today` 5108, `event_mark_name` 5116, `events_now` 5127, `event_told_facts` 5143, `event_when` 5144, `event_put` 5147, `muted_keys` 5162, `events_autofill` 5171, `events_autofill_all` 5182, `events_marks` 5192, `events_mine` 5199, `events_followed` 5219, `events_feed` 5225, `push_why` 5233, `events_ahead` 5248, `event_tell` 5279, `events_tell` 5309 |
| 5334–5757 | bringing events in from a page or a sheet (step B2; docs/events.md,… | `events_import_on` 5344, `ev_sheets_key` 5359, `events_sheet_template` 5364, `events_sheet_on` 5365, `events_import_for` 5367, `ev_match_key` 5369, `ev_asked_sum` 5372, `event_link_page` 5376, `ev_page_has_date` 5398, `ev_sheet_fetch` 5407, `ev_sheet_id` 5421, `ev_found_entry` 5426, `ev_found_merge` 5487, `ev_found_mail` 5538, `ev_page_take` 5559, `events_files` 5592, `ev_sheet_read` 5619, `ev_sheet_date` 5670, `ev_sheet_time` 5678, `ev_sheet_kind` 5686, `ev_sheet_why` 5693, `events_sheets_run` 5701, `ev_source_out` 5711, `ev_found_out` 5721, `ev_ask_out` 5729, `event_cancel_row` 5742 |
| 5758–6012 | payments through Stripe, and the Sponsored page (step P7) | `stripe_secret` 5772, `stripe_verify` 5779, `stripe_link_kind` 5795, `stripe_listing` 5802, `stripe_period_end` 5804, `stripe_invoice_sub` 5810, `premium_by_stripe` 5816, `premium_sweep` 5825, `claim_holders` 5835, `premium_billing` 5836, `stripe_tell` 5843, `stripe_apply` 5877, `stripe_hook` 5928, `sponsor_on` 5952, `day_text` 5954, `sponsor_season` 5957, `sponsor_test_kind` 5966, `sponsor_own_season` 5973, `sponsor_paid` 5981, `sponsor_taken_off` 5984, `sponsor_keys` 5987, `sponsor_out` 6001 |
| 6013–6512 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 6021, `ap_github_ready` 6028, `summary_on` 6029, `owner_push` 6036, `publish_watch` 6049, `staging_watch` 6075, `code_watch` 6082, `code_review_run` 6103, `code_review_files` 6111, `code_review_queue` 6136, `sum_plural` 6161, `sum_when` 6162, `owner_summary` 6164, `sign_in` 6353, `http_get` 6390, `google_email` 6403, `edit_key_state` 6428, `edit_key_out` 6463, `year_end` 6468 |
| 6513–8969 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 6518 |
| one more for an event (step B1) | `POST event_hit` 6536 |
| is everything working? | `GET health` 6548 |
| signing in | `POST login_start` 6558, `POST login_finish` 6587, `POST login_google` 6611, `POST email_start` 6622, `POST email_finish` 6649, `GET me` 6684, `GET school_ask` 6692, `POST school_ask` 6698, `POST logout` 6706, `POST logout_all` 6713, `POST set_name` 6721, `POST basics` 6732, `POST phone_save` 6753, `POST hood_save` 6761 |
| following and favorites | `GET marks` 6771, `POST follow` 6778 |
| an event on My kids' calendar (step B3) | `POST event_add` 6805, `POST event_remove` 6816 |
| asks (Phase 14, Part 1) | `POST request_add` 6826, `POST request_stop` 6832, `POST request_answer` 6842 |
| stopping from an email, with no sign-in | `GET stopped` 6861, `POST stop` 6873, `POST unmute` 6909, `POST follow_synced` 6918, `POST follow_clear` 6931, `POST fav` 6937, `POST listed` 6950 |
| co-parents | `POST coparent_invite` 6959, `POST coparent_resend` 6973, `POST coparent_cancel` 6982, `POST coparent_accept` 6988, `POST coparent_end` 7036, `POST delete_account` 7049 |
| payments through Stripe (step P7) | `POST stripe_hook` 7064, `GET sponsored` 7072, `POST sponsored_hit` 7086, `POST premium_free` 7105 |
| directors | `GET claimed` 7122, `GET new_at` 7146, `GET photo` 7155, `GET extras` 7179 |
| notifications | `GET push_key` 7188, `POST push_on` 7195, `POST push_off` 7213, `POST push_mode` 7223, `POST push_test` 7232, `POST push_run` 7244 |
| reviews (scaling plan, Phase 6) | `POST review_add` 7306, `GET review_check` 7352, `GET told_check` 7370, `GET event_check` 7391, `GET code_check` 7407 |
| a manager's update, read back to them (step M1) | `GET readback_view` 7421, `POST readback_answer` 7429, `GET photo_look` 7463 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 7484, `POST claim_code_finish` 7530 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 7570, `POST mail_out` 7580, `POST mail_sent` 7600, `POST outreach_copy` 7617, `POST ask` 7625 |
| events (step B1; docs/events.md) | `POST event_save` 7664, `POST event_cancel` 7713, `POST event_source` 7727, `POST event_source_check` 7776, `POST event_approve` 7799, `POST event_skip` 7847, `POST event_answer` 7861, `POST extra_save` 7888, `POST extra_drop` 7977, `POST photo_add` 7986, `POST photo_drop` 8033, `GET claims` 8047, `POST spots_hide` 8056, `POST mgr_mail` 8064, `POST claim_add` 8074, `POST claim_drop` 8126, `POST premium_ask` 8136, `POST space_set` 8161, `GET space_answer` 8176, `POST space_answer` 8183 |
| school closings (step P8; docs/closures.md) | `GET closures` 8199, `POST closures_watch` 8206, `POST closure_policy` 8215, `GET closure_answer` 8232, `POST closure_answer` 8243, `POST closure_optin` 8260, `POST closure_test` 8273, `POST edit_add` 8283 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 8306 |
| more of the listing in the manager's own tools (step M2; see "more of the… | `POST listing_more` 8379 |
| a profile | `GET profile` 8394, `GET plan_keys` 8402 |
| the passport | `GET passport` 8429, `POST passport_save` 8433, `POST passport_reset` 8460, `POST school_save` 8479, `POST grades_save` 8489, `POST ages_save` 8502, `POST kids_save` 8516, `POST week_save` 8543, `POST week_delete` 8563, `POST summer_save` 8578, `POST summer_delete` 8589, `POST daysoff_save` 8596, `POST daysoff_delete` 8607, `POST share_one` 8615 |
| groups | `POST group_create` 8660, `POST group_peek` 8678, `POST group_join` 8693, `POST invite_add` 8746, `POST invite_remove` 8769, `POST kid_save` 8780, `POST sync` 8811, `POST kid_delete` 8842, `GET group` 8851, `GET group_who` 8882, `POST group_named` 8895, `POST member_decide` 8904, `POST group_leave` 8928, `POST group_code` 8940, `POST group_rename` 8949, `POST group_delete` 8959 |
