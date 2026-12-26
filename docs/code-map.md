# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (9716 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–36 | (top of the file) | `readJson` 20, `STAGING_URL` 36 |
| 37–215 | switches | `switchOn` 145, `ageStep` 163, `gradesToAges` 165, `agesBetween` 166, `notPosted` 180, `typeIcon` 214 |
| 216–287 | site copy | `copyId` 222, `emailId` 228, `isRemoved` 239, `T` 240, `copyNow` 253, `emailCopy` 258, `dropEmpty` 271, `stamp` 279, `sharePagePath` 283, `sharePageStamp` 285 |
| 288–309 | helpers | `esc` 289, `link` 290, `expandGrades` 296, `longDate` 303, `checkedOn` 306, `checkedLine` 307, `telHref` 308 |
| 310–334 | validation | `isUrl` 334 |
| 335–729 | links out to programs | `outUrl` 343, `bareHost` 351, `ownHosts` 353, `howToRead` 439, `flat` 441, `namesSchool` 442, `checkList` 445, `isIso` 539, `okDays` 540, `kindError` 589, `reachMiles` 630, `CAMP_GUIDES` 635, `guideOf` 636 |
| 730–779 | events from listings | — |
| 780–1118 | page shell | `correctionHref` 795, `dayScene` 800, `weekendScene` 831, `summerScene` 864, `street` 890, `getAppDialog` 929, `layout` 953 |
| 1119–1124 | calendar files for registration dates | — |
| 1125–1204 | ↳ days of the week, and days off | `daysText` 1126, `daysLine` 1127, `pickyDays` 1128, `isoAdd` 1129, `weekday` 1130, `dayDate` 1131, `closedDays` 1133, `schoolOff` 1141, `schoolLastDay` 1142, `campsOn` 1145, `nextOff` 1154, `ordinal` 1161, `ordDate` 1162, `offSpan` 1163, `lowerSeason` 1164, `offAsk` 1165, `nextOffBar` 1166, `ymd` 1169, `nextDay` 1170, `shortDate` 1171, `upcomingDates` 1172, `dateKind` 1174, `kindTag` 1176, `calTitle` 1177, `calDetails` 1178, `gcalUrl` 1179, `icsText` 1184, `icsLines` 1185, `icsFile` 1186 |
| 1205–1216 | reviews | `stars` 1206, `allReviewsFor` 1207, `reviewsFor` 1208, `kidReviewsFor` 1209, `gradeWord` 1210, `kidBy` 1212, `monthYear` 1213, `schoolShort` 1214 |
| 1217–1233 | pieces shared by the program card and the program page | `gradeText` 1218, `gradeStrip` 1219, `phoneLink` 1224, `contactHtml` 1225, `registerText` 1226 |
| 1234–1292 | ↳ sign-up dates for someone signed in ("datesNeedAccount"; docs/pages.md… | `dateLocked` 1241, `gatedCls` 1242, `lockLinks` 1244, `datesLock` 1247, `gatedLd` 1256, `withGatedLd` 1257, `datesHtml` 1263, `nextTermHtml` 1267, `average` 1274, `reviewItems` 1275, `reviewsBlock` 1277, `sourceLinks` 1285, `programPath` 1286, `fullName` 1288 |
| 1293–1329 | neighborhoods | `hoodSlug` 1296, `dayLabel` 1298, `daySlug` 1299, `dayPath` 1300, `schoolHoods` 1301, `programHoods` 1302, `hoods` 1304, `hoodPath` 1311, `hoodLinks` 1312, `plural` 1313, `schoolRow` 1316, `haystack` 1326 |
| 1330–1447 | where things are | `coordsOf` 1336, `milesApart` 1343, `placesOf` 1346, `NEAR_HOODS` 1356, `milesFrom` 1400, `milesText` 1401, `kindsOf` 1402, `saysHelp` 1407, `offersHelp` 1408, `costKinds` 1409, `freeOnlyFor` 1413, `schoolRun` 1416, `campOnly` 1421, `clubGrades` 1423, `clubsOfType` 1424, `clubDays` 1426, `clubBrief` 1427, `clubsByType` 1428, `itemAttrs` 1430, `typeTags` 1431, `mini` 1434, `servedLines` 1436, `programRow` 1440 |
| 1448–1616 | one row for every list | `offBreaks` 1456, `campAgeList` 1462, `shapeFor` 1463, `listRow` 1467, `heroGo` 1500, `planLine` 1503, `nearRow` 1514, `nearMap` 1515, `sortedSchools` 1524, `focusOn` 1525, `schoolSelect` 1526, `focusCard` 1527, `filterBar` 1553, `bulb` 1614, `noMatch` 1615 |
| 1617–1652 | program card | `card` 1618 |
| 1653–1655 | a page per program | `listNames` 1654 |
| 1656–1669 | dates by email | `longDay` 1667, `sendOn` 1669 |
| 1670–1708 | ↳ this week at a school | `weekMonday` 1674, `earlyWhat` 1679, `schoolWeek` 1685, `weekendEvents` 1704, `weekLabel` 1705, `thisMonday` 1707 |
| 1709–2049 | ↳ when did each date reach the site? | `phillyDay` 1715, `firstSeen` 1716, `postedOn` 1740, `dayAfter` 1741, `signupItems` 1752, `noteDays` 1766, `mailUrl` 1768, `mailLink` 1770, `spaceMail` 1788, `feedEntry` 1791, `leadPart` 1798, `weekSpace` 1846, `lateAlertItems` 1847, `alertsFeed` 1883, `alertsBox` 1896, `followBox` 1932, `datesBox` 1960, `stopPage` 1963, `alertsPage` 1975, `servedBy` 1999, `servedSummary` 2001, `servedPills` 2010, `programAddress` 2014, `programTitle` 2024, `fold` 2045 |
| 2050–2281 | a program's page | `campOf` 2055, `partsOf` 2057, `runsStrip` 2059, `kindSection` 2060, `offDatesHtml` 2066, `spotItem` 2091, `spotlight` 2093, `programPage` 2102, `programsPage` 2260 |
| 2282–2371 | program types | `KIND_LIST` 2287, `ofKind` 2289, `typeCount` 2290, `liveTypes` 2291, `typeChips` 2292, `kindSections` 2295, `shapedAll` 2302, `typeSections` 2307, `pageNav` 2320, `typesPage` 2321, `typePage` 2331 |
| 2372–2397 | by day of the week | `byDayPage` 2374 |
| 2398–2406 | pages | `forSchool` 2399, `schoolChecked` 2402, `tally` 2403, `clock` 2404, `gradeSpan` 2405 |
| 2407–2457 | the school finder | `streetKey` 2409, `milesBetween` 2410, `finderData` 2415, `finderBox` 2429, `schoolsPage` 2437 |
| 2458–2715 | a page for each school that isn't covered yet | `uncoveredPath` 2467, `nearTo` 2468, `milesPill` 2469, `nearbyFor` 2470, `askPanel` 2482, `uncoveredSchoolPage` 2496, `uncoveredIndexed` 2553, `schoolRequestPage` 2556, `schoolRequestPhp` 2580, `schoolWeekSection` 2592, `schoolPage` 2631 |
| 2716–3025 | the share kit (step P9b; docs/pages.md, "The share kit") | `kitPath` 2723, `kitLink` 2724, `kitButton` 2725, `kitScript` 2732, `kitWhat` 2734, `sharePage` 2736, `kitListing` 2786, `KIT_AT` 2787, `placeData` 2803, `placeInput` 2804, `heroNames` 2810, `offOption` 2824, `heroSearch` 2825, `homePage` 2850, `neighborhoodsPage` 2928, `neighborhoodPage` 2956 |
| 3026–3644 | terms of use | `termsPage` 3030, `privacyPage` 3126, `supportPage` 3295, `aboutPage` 3323, `suggestPage` 3396, `ideasPage` 3484, `ideasThanksPage` 3523, `thanksPage` 3529, `sendPhp` 3537, `fail` 3544, `field` 3550, `one_line` 3555 |
| 3645–3762 | contact | `contactPage` 3646, `contactThanksPage` 3696, `contactPhp` 3701, `fail` 3708, `field` 3714, `one_line` 3719 |
| 3763 | days off | — |
| 3764–4021 | a page for each day, or break, that school is closed | `fullDay` 3769, `monthDay` 3770, `dayOffPage` 3771, `daysOffBits` 3847, `offFacts` 3877, `headsUpBox` 3884, `dayCampsPage` 3888, `daysOffPage` 3930 |
| 4022–4124 | share groups (accounts, class codes) | `premiumMode` 4027, `REQUESTS` 4034, `REQUEST_RULES` 4043, `CLOSURES` 4054, `clDistrict` 4062, `clSchools` 4065, `clOff` 4066, `closuresConf` 4067, `closuresPhp` 4068, `PM_PRICE` 4077, `PM_PAY` 4087, `STRIPE_CONF` 4102 |
| 4125–4183 | what each planner looks like, for someone who hasn't signed in | `planExample` 4130 |
| 4184–4398 | the planners, for someone who hasn't signed in | `showIcon` 4205, `miniArt` 4227, `heroCta` 4229, `showExample` 4232, `planShow` 4331, `groupsAttrs` 4398 |
| 4399–4423 | directors | `baseDomain` 4405, `claimMode` 4407 |
| 4424–4579 | events from listings | `EVENTS_SHEET` 4434, `listingFrameHead` 4451, `EVENT_RULES` 4465, `eventPath` 4471, `eventHost` 4474, `stagingEvents` 4483, `eventOrder` 4493, `eventsOf` 4497, `evClock` 4502, `evTime` 4503, `evDay` 4504, `evWhen` 4505, `evWhere` 4506, `evPrice` 4507, `evFactsSum` 4510, `evAges` 4513, `evOffset` 4522, `evIso` 4523, `evUtc` 4524, `evEndUtc` 4525, `evDetails` 4526, `eventGcal` 4527, `eventIcsPath` 4528, `eventIcs` 4529, `evData` 4541, `evGone` 4542, `eventRow` 4544, `eventShape` 4554, `eventsSection` 4557, `eventLine` 4565, `hoodEvents` 4567 |
| 4580–4918 | ↳ following events, adding them, and a phone's own calendar (step B3;… | `hoodRow` 4585, `eventHoods` 4586, `nearMilesWords` 4609, `topicWord` 4610, `eventsMail` 4611, `eventAlerts` 4619, `evFollowKeys` 4631, `evAutoTick` 4632, `feedAddress` 4635, `evPhone` 4636, `likeTheseBox` 4645, `eventsFeedPhp` 4666, `eventPage` 4704, `bulletinPage` 4764, `builtEvents` 4797, `EVENTS_CONF` 4798, `daysSince` 4806, `staleTold` 4807, `asksFor` 4808, `programTile` 4814, `claimListings` 4820, `lookWhat` 4824, `lookFacts` 4825, `claimListingsBare` 4829, `moreFields` 4840, `campMoreFields` 4847, `moreDates` 4848, `listingFields` 4851, `notPostedWords` 4860, `listingTools` 4861, `photoSlot` 4870, `premiumSlot` 4873, `closureWords` 4878, `closureSlot` 4879, `closureStrip` 4882, `spaceSlot` 4884, `askSlot` 4889, `askRowSlot` 4897, `spotSlot` 4908, `claimedMark` 4909, `jumpNav` 4911, `accountHoods` 4913, `groupsScript` 4918 |
| 4919–5173 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4923, `artChip` 4925, `artBox` 4926, `artKid` 4928, `artYearRibbon` 4931, `artPencil` 4941, `artListingKept` 4943, `artStar` 4979, `artBulb` 4980, `artPin` 4981, `artCloudQ` 4982, `artRow` 4984, `accountArt` 4987, `accountPage` 5069, `profilePage` 5154, `movedPage` 5166 |
| 5174–6731 | for the people who manage a program | `CLAIM_GETS` 5176, `CLAIM_GETS_ALL` 5177, `claimDemo` 5185, `directorsPage` 5225, `premiumPage` 5306, `claimWhyOptions` 5452, `claimWords` 5453, `editClaimsPhp` 5485, `cl_pager` 5657, `tell` 5705, `groupsInfo` 6066, `joinPage` 6071, `groupPage` 6091, `groupsApiPhp` 6103, `queuePhp` 6125, `mailPhp` 6128, `readbackPhp` 6132, `contentPhp` 6148, `eventsPhp` 6151, `MODERATION` 6154, `emailHidden` 6169, `phpCopy` 6178, `phpCallArgs` 6212, `checkSendIds` 6236, `boardPage` 6241, `rvNames` 6454, `reviewPage` 6455, `reviewPolicyPage` 6542, `reviewThanksPage` 6588, `reviewNoScriptPhp` 6600, `reviewPhp` 6610, `fail` 6622, `field` 6628, `one_line` 6633 |
| 6732–6852 | sending mail | `pas_mail_key` 6738, `pas_mail_via` 6746, `pas_mail_note` 6748, `pas_mail_state` 6761, `pas_mail_week` 6766, `pas_mail_kind` 6774, `pas_postmark` 6777, `pas_mail_via` 6806, `pas_mail_note` 6807, `pas_mail_state` 6808, `pas_mail_week` 6809, `pas_mail_kind` 6810, `pas_postmark` 6811, `mailerPhp` 6813, `apiFunctionsPhp` 6819, `apiConstsPhp` 6833, `sentCountPhp` 6844 |
| 6853–6905 | a staging copy's server code (step S1 of the master plan;… | `STAGING_PARTS` 6857, `stagingPart` 6871, `stagingSwap` 6874, `stagingFile` 6895 |
| 6906–7131 | edit mode | `teamGroups` 6983, `editAuthPhp` 6988, `edit_key` 6993, `edit_db` 7009, `edit_account` 7037, `edit_admin` 7060, `edit_row_can` 7068, `edit_editor` 7077, `edit_signed_in` 7094, `edit_owner` 7098, `edit_can` 7102, `edit_can_any` 7110, `edit_pages` 7117, `edit_open` 7125 |
| 7132–7704 | the admin's own frame (step A10 of the master plan; docs/setup.md, "Site… | `adminFramePhp` 7139, `admin_groups` 7143, `admin_counts` 7151, `admin_side` 7180, `adminLayout` 7203, `editSignInPage` 7255, `editIndexPhp` 7269, `editStatsPhp` 7292, `editRequestsPhp` 7438, `editEmails` 7532, `emailTestLines` 7534, `editEmailsPage` 7535, `editEmailsPhp` 7548, `email_test_allowed` 7563, `email_test_send` 7575, `editSentPhp` 7612, `editPage` 7630, `editPhp` 7689, `ghPhp` 7703 |
| 7705–7782 | the research runs' queue | `editQueuePhp` 7706 |
| 7783–7920 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 7789, `editAutopilotPage` 7792, `editNeedsPhp` 7814, `whoNoticeWords` 7820, `editClosuresPhp` 7828, `editAutopilotPhp` 7833, `switchesConfig` 7836, `editSwitchesPhp` 7844, `editHomePhp` 7845, `homeSearchConfig` 7848, `hoodNameOf` 7859, `teamListings` 7861, `listingsPhp` 7881, `editListingsPhp` 7885, `editSchoolsPhp` 7905, `editPeoplePhp` 7913 |
| 7921–7954 | summer camps | `OUTSIDE_AREA` 7943, `campAreas` 7944, `travelLine` 7947, `vouchLine` 7953, `seasonPill` 7954 |
| 7955–8021 | summer schedule | `lowCost` 7969, `utcDay` 7977, `plusDays` 7978, `mondayOf` 7979, `campWeeks` 7980, `summerPlan` 8007 |
| 8022–8027 | my kids' calendar | — |
| 8028–8444 | Kids' Playground | `mapHood` 8050, `HOOD_AREA` 8110, `mapArea` 8122, `mapAreas` 8123, `surpriseHoods` 8140, `kidsStar` 8177, `kidsDot` 8178, `kidsIcon` 8269, `bingoCard` 8278, `actHits` 8335, `kidsData` 8349, `kidsDataV` 8382, `kidsShowcase` 8387, `kidsHow` 8415, `kidsPage` 8426 |
| 8445–8563 | Account Features | `FEATS` 8449, `featArt` 8452, `featPage` 8484 |
| 8564–8997 | the planners in one place | `schedulesPage` 8566, `todoPage` 8634, `calendarPage` 8687, `summerSchedulePage` 8826, `summerWeeksPage` 8946 |
| 8998–9240 | a page per summer camp | `campPath` 9000, `campLink` 9002, `campAsListing` 9004, `campAges` 9005, `campPrice` 9006, `campHoursShort` 9007, `campWeeksShort` 9008, `summerBlock` 9012, `campPage` 9052, `campMovedPage` 9114, `summerCampsPage` 9128, `sponsoredPage` 9179, `freeCampsPage` 9208 |
| 9241–9290 | school closings (step P8 of the master plan; docs/closures.md) | `closuresPage` 9248, `closuresAnswerPage` 9272, `spaceAnswerPage` 9283 |
| 9291–9368 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 9297, `followMini` 9303, `datesPage` 9309 |
| 9369–9404 | weekend classes | `weekendAreas` 9374, `weekendByArea` 9375, `weekendRow` 9376, `weekendPage` 9381 |
| 9405–9497 | all programs | `allProgramsPage` 9410, `notFoundPage` 9488 |
| 9498–9716 | write | `write` 9500 |

## src/server/groups-api.php (8815 lines)

The accounts API. `build.mjs` writes it into the site as `groups/api.php`, with its settings filled in. Functions
first, then the 127 routes, which live in one `switch` on the method and action.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–95 | (top of the file) | `out` 90, `fail` 91, `b64` 92, `h` 93, `now` 94 |
| 96–383 | where things are kept | `data_dir` 97, `secret` 102, `db` 116, `seal_existing` 334, `q` 350, `row` 351, `val` 352, `bump` 354, `tidy` 359 |
| 384–426 | a copy of the database, once a day | `today_ny` 390, `backup_dir` 391, `last_backup` 392, `backup` 397 |
| 427–555 | a copy off the host, once a day | `offsite_repo` 439, `offsite_token` 440, `offsite_gh` 445, `offsite_key` 458, `offsite_seal` 459, `offsite_open` 464, `offsite_counts` 472, `offsite_state` 482, `offsite_photos_left` 488, `offsite_fail` 496, `offsite_run` 497 |
| 556–562 | slowing down guessing and floods | `who` 557, `too_many` 558, `note` 561 |
| 563–607 | the request | `str` 588, `first_name` 594, `person_name` 599, `group_name` 603 |
| 608–637 | who is signed in | `set_session_cookie` 609, `session_ends` 613, `current_user` 616, `need_user` 632 |
| 638–701 | email | `send_mail` 646, `t` 676, `paras` 683, `email_html` 688 |
| 702–722 | group codes | `new_code` 703, `tidy_code` 709, `code_mac` 710, `code_seal` 711, `code_open` 716 |
| 723–748 | what is kept about a child is encrypted in the file | `seal_key` 731, `seal` 732, `unseal` 739, `by_name` 747 |
| 749–777 | a child's week | `programs` 750, `schools` 763, `school_names` 764, `hoods` 773 |
| 778–801 | a phone number for texts | `phone_clean` 782, `phone_show` 787, `phone_set` 791 |
| 802–1072 | following and favorites | `mark_name` 806, `stop_code` 818, `stop_hash` 823, `stop_mark` 824, `muted` 830, `follow_kinds` 833, `only_mark` 840, `follow_on` 844, `follow_off` 858, `follow_off_all` 864, `fav_on` 868, `marks_out` 876, `clean_week` 897, `week_from_full` 917, `week_kid` 931, `week_count` 936, `week_follow` 938, `week_shares` 946, `clean_week_full` 957, `week_out` 982, `grade_list` 985, `kids_list` 987, `clean_summer` 998, `summer_out` 1026, `clean_daysoff` 1039, `daysoff_out` 1062 |
| 1073–1364 | the passport | `school_year` 1095, `passport_key` 1100, `passport_clean` 1101, `passport_kid` 1159, `passport_row` 1165, `passport_data` 1171, `passport_suggest` 1177, `passport_out` 1231, `program_pins` 1243, `passport_favs` 1257, `profile_out` 1263, `closures_mine` 1270, `kid_out` 1271, `membership` 1275, `invited` 1281, `not_invited` 1284, `invite_out` 1287, `send_invite` 1294, `invite_one` 1328, `need_owner` 1348, `my_groups` 1353 |
| 1365–1545 | who is in a group (step C10; docs/accounts.md, "Who’s in a group") | `group_who_on` 1372, `who_now` 1373, `who_ny` 1374, `who_shuts` 1377, `who_state` 1381, `group_size` 1387, `who_closed` 1392, `who_full` 1393, `who_can` 1395, `who_mine` 1402, `who_out` 1410, `who_joined` 1426, `who_due` 1438, `who_tell` 1458, `who_notice` 1484, `who_notice_send` 1496, `who_run` 1529, `ready` 1544 |
| 1546–1583 | numbers by school, and where a sign-up came from (step P9a;… | `signup_source` 1552, `planned_today` 1559, `days_from` 1563, `families_active` 1566, `school_numbers` 1573 |
| 1584–1704 | co-parents | `home_id` 1593, `household` 1594, `in_list` 1600, `home_user` 1601, `named` 1606, `coparent_out` 1608, `send_coparent_invite` 1627, `me_out` 1645, `has_family` 1660, `is_admin` 1668, `team_pages` 1677, `role_of` 1701 |
| 1705–1738 | directors | `listings` 1709, `base_domain` 1714, `email_domain` 1719, `stats_of` 1724 |
| 1739–2011 | notifications on a phone or computer (web push) | `meta_get` 1744, `meta_set` 1745, `b64u_dec` 1746, `ec_point` 1750, `vapid` 1754, `push_endpoint_ok` 1774, `push_state` 1784, `push_send` 1790, `push_to_user` 1832, `push_feed` 1843, `event_fits` 1852, `push_events` 1868, `push_due` 1907, `push_note` 1940, `push_ahead` 1960, `alerts_tally` 1975, `push_run` 1983 |
| 2012–2215 | premium listings | `premium_mode` 2016, `is_premium` 2021, `events_on` 2031, `events_rules` 2032, `events_limit` 2033, `events_used` 2041, `holds` 2046, `premium_shows` 2050, `photos_public` 2055, `photos_of` 2060, `social_url` 2069, `post_url` 2084, `extra_live` 2089, `extras_out` 2096, `stats_more` 2109, `premium_out` 2127, `claim_out` 2147, `space_of` 2207, `photo_live` 2212, `photo_file` 2215 |
| 2216–2332 | a manager's own fields | `manager_fields_mode` 2231, `claim_by_domain` 2233, `lf_time` 2238, `lf_day_names` 2243, `told_sum` 2252, `lf_apply` 2259, `repo_json` 2266, `lf_publish` 2273, `my_claims` 2328 |
| 2333–2624 | more of the listing in the manager's own tools (step M2) | `lf_mins` 2347, `lf_clock` 2349, `lf_span` 2357, `lf_md` 2365, `lf_join` 2366, `lf_monday` 2367, `lf_session` 2370, `lf_weeks_line` 2377, `more_district_days` 2382, `lf_link_opens` 2394, `more_old` 2414, `more_part` 2427, `more_send` 2595 |
| 2625–2817 | a manager's written update, read back to them (step M1) | `readback_on` 2634, `readback_days` 2635, `readback_runs` 2636, `readback_ctx` 2638, `readback_state` 2643, `readback_says` 2656, `readback_files` 2661, `readback_take` 2687, `readback_tell_owner` 2715, `readback_token` 2727, `readback_check` 2729, `readback_mail` 2736, `readback_sweep` 2769, `readback_confirm` 2783, `readback_fix` 2805, `readback_out` 2813 |
| 2818–2854 | asking for a school that isn't covered yet | `school_ask_on` 2822, `tell_owner` 2849 |
| 2855–3058 | asks | `request_on` 2875, `request_rule` 2885, `request_serves` 2893, `request_home` 2899, `request_days` 2904, `request_answer_of` 2909, `request_view` 2915, `request_make` 2931, `requests_out` 2964, `requests_for_listing` 2974, `requests_tell` 2998, `requests_run` 3034 |
| 3059–3223 | spots and space (step C3; docs/requests.md, "Asks about space") | `spots_on` 3068, `day_short` 3069, `spots_waiting` 3072, `space_put` 3083, `spots_run` 3090, `spot_tell` 3116, `space_token` 3150, `space_link` 3151, `space_again` 3162, `push_space` 3196 |
| 3224–3509 | school closings and surprise early dismissals (step P8; docs/closures.md) | `closures_cfg` 3234, `closures_now` 3242, `closures_watch_on` 3243, `closures_families_on` 3244, `closures_school_ok` 3246, `closures_event_out` 3250, `closures_live` 3255, `closures_policy_of` 3257, `closures_programs` 3262, `closures_token` 3272, `closures_check` 3273, `closures_how` 3284, `closures_publish` 3291, `closures_watch` 3318, `closures_send` 3378, `closures_words` 3437, `closures_mail_parent` 3443, `closures_mail_roll` 3459, `closures_mail_fix` 3485, `closures_out` 3496 |
| 3510–3772 | emails to the people who run a listing | `listing_url` 3517, `listing_plain` 3518, `mgr_holders` 3520, `mgr_send` 3531, `mgr_next` 3554, `mgr_asks` 3567, `listing_page_on` 3572, `listing_look` 3577, `mgr_prompt` 3587, `mgr_plural` 3617, `mgr_numbers` 3619, `mgr_run` 3635 |
| 3773–3834 | a new account | `owner_note_mode` 3780, `signup_note` 3787, `signup_named` 3799, `signup_catchup` 3806, `signup_digest` 3815 |
| 3835–4202 | the private queue (scaling plan, Phase 2) | `ops_repo` 3863, `queue_ctx` 3864, `queue_run` 3874, `queue_outcomes` 3894, `queue_apply` 3927, `review_after_outcome` 3969, `queue_settle_proposal` 3975, `queue_merges` 3984, `queue_tell` 4016, `queue_reply` 4036, `answer_copies_on` 4049, `answer_copy` 4050, `queue_missing_words` 4069, `queue_reply_parts` 4078 |
| 4203–4476 | the mailbox (scaling plan, Phase 5) | `people_mail` 4217, `outreach_mode` 4224, `mail_key` 4232, `mail_shared_key` 4234, `mail_auth` 4243, `mail_id_str` 4251, `mail_text_in` 4253, `mail_first_name` 4259, `mail_store` 4262, `mail_draft` 4316, `mail_after_outcome` 4333, `mail_answer` 4344, `mail_answer_text` 4353, `mail_beat` 4397, `mail_state` 4418, `outreach_copy` 4432 |
| 4477–4593 | reviews and what managers add (scaling plan, Phase 6) | `mod_cfg` 4483, `mod_private` 4484, `review_fresh_mode` 4487, `listing_names` 4492, `content_mode` 4495, `claim_code_on` 4502, `mask_email` 4508, `content_decisions` 4513, `content_apply` 4543, `content_publish` 4573 |
| 4594–4826 | events from listings (step B1 of the master plan; docs/events.md) | `event_rule_words` 4602, `event_hold_words` 4621, `event_built` 4627, `event_state_words` 4629, `event_live_by` 4649, `events_out` 4665, `event_geocode` 4698, `event_from_form` 4720, `event_slug` 4802, `event_pass` 4808, `event_apply` 4816 |
| 4827–4970 | ↳ the pull requests | `event_pull_state` 4829, `event_pull_merged` 4838, `event_pull_closed` 4842, `event_pull_drop` 4846, `events_publish` 4855, `event_queue_item` 4917, `event_clean` 4925, `events_changed` 4936, `events_run` 4953 |
| 4971–5199 | following events, adding them, and what is ahead (step B3; docs/events.md,… | `events_follow_on` 4976, `events_today` 4977, `event_mark_name` 4985, `events_now` 4996, `event_told_facts` 5012, `event_when` 5013, `event_put` 5016, `muted_keys` 5031, `events_autofill` 5039, `events_autofill_all` 5050, `events_marks` 5060, `events_mine` 5067, `events_followed` 5087, `events_feed` 5093, `push_why` 5101, `events_ahead` 5115, `event_tell` 5145, `events_tell` 5175 |
| 5200–5623 | bringing events in from a page or a sheet (step B2; docs/events.md,… | `events_import_on` 5210, `ev_sheets_key` 5225, `events_sheet_template` 5230, `events_sheet_on` 5231, `events_import_for` 5233, `ev_match_key` 5235, `ev_asked_sum` 5238, `event_link_page` 5242, `ev_page_has_date` 5264, `ev_sheet_fetch` 5273, `ev_sheet_id` 5287, `ev_found_entry` 5292, `ev_found_merge` 5353, `ev_found_mail` 5404, `ev_page_take` 5425, `events_files` 5458, `ev_sheet_read` 5485, `ev_sheet_date` 5536, `ev_sheet_time` 5544, `ev_sheet_kind` 5552, `ev_sheet_why` 5559, `events_sheets_run` 5567, `ev_source_out` 5577, `ev_found_out` 5587, `ev_ask_out` 5595, `event_cancel_row` 5608 |
| 5624–5878 | payments through Stripe, and the Sponsored page (step P7) | `stripe_secret` 5638, `stripe_verify` 5645, `stripe_link_kind` 5661, `stripe_listing` 5668, `stripe_period_end` 5670, `stripe_invoice_sub` 5676, `premium_by_stripe` 5682, `premium_sweep` 5691, `claim_holders` 5701, `premium_billing` 5702, `stripe_tell` 5709, `stripe_apply` 5743, `stripe_hook` 5794, `sponsor_on` 5818, `day_text` 5820, `sponsor_season` 5823, `sponsor_test_kind` 5832, `sponsor_own_season` 5839, `sponsor_paid` 5847, `sponsor_taken_off` 5850, `sponsor_keys` 5853, `sponsor_out` 5867 |
| 5879–6375 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 5887, `ap_github_ready` 5894, `summary_on` 5895, `owner_push` 5902, `publish_watch` 5915, `staging_watch` 5941, `code_watch` 5948, `code_review_run` 5969, `code_review_files` 5977, `code_review_queue` 6002, `sum_plural` 6027, `sum_when` 6028, `owner_summary` 6030, `sign_in` 6219, `http_get` 6256, `google_email` 6269, `edit_key_state` 6294, `edit_key_out` 6329, `year_end` 6334 |
| 6376–8815 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 6381 |
| one more for an event (step B1) | `POST event_hit` 6399 |
| is everything working? | `GET health` 6411 |
| signing in | `POST login_start` 6421, `POST login_finish` 6450, `POST login_google` 6474, `POST email_start` 6485, `POST email_finish` 6512, `GET me` 6547, `GET school_ask` 6555, `POST school_ask` 6561, `POST logout` 6569, `POST logout_all` 6576, `POST set_name` 6584, `POST basics` 6595, `POST phone_save` 6616, `POST hood_save` 6624 |
| following and favorites | `GET marks` 6634, `POST follow` 6641 |
| an event on My kids' calendar (step B3) | `POST event_add` 6664, `POST event_remove` 6675 |
| asks (Phase 14, Part 1) | `POST request_add` 6685, `POST request_stop` 6691, `POST request_answer` 6701 |
| stopping from an email, with no sign-in | `GET stopped` 6720, `POST stop` 6732, `POST unmute` 6767, `POST follow_synced` 6776, `POST follow_clear` 6789, `POST fav` 6795, `POST listed` 6808 |
| co-parents | `POST coparent_invite` 6817, `POST coparent_resend` 6831, `POST coparent_cancel` 6840, `POST coparent_accept` 6846, `POST coparent_end` 6894, `POST delete_account` 6907 |
| payments through Stripe (step P7) | `POST stripe_hook` 6922, `GET sponsored` 6930, `POST sponsored_hit` 6944, `POST premium_free` 6963 |
| directors | `GET claimed` 6980, `GET photo` 7002, `GET extras` 7026 |
| notifications | `GET push_key` 7035, `POST push_on` 7042, `POST push_off` 7060, `POST push_mode` 7070, `POST push_test` 7079, `POST push_run` 7091 |
| reviews (scaling plan, Phase 6) | `POST review_add` 7152, `GET review_check` 7198, `GET told_check` 7216, `GET event_check` 7237, `GET code_check` 7253 |
| a manager's update, read back to them (step M1) | `GET readback_view` 7267, `POST readback_answer` 7275, `GET photo_look` 7309 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 7330, `POST claim_code_finish` 7376 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 7416, `POST mail_out` 7426, `POST mail_sent` 7446, `POST outreach_copy` 7463, `POST ask` 7471 |
| events (step B1; docs/events.md) | `POST event_save` 7510, `POST event_cancel` 7559, `POST event_source` 7573, `POST event_source_check` 7622, `POST event_approve` 7645, `POST event_skip` 7693, `POST event_answer` 7707, `POST extra_save` 7734, `POST extra_drop` 7823, `POST photo_add` 7832, `POST photo_drop` 7879, `GET claims` 7893, `POST spots_hide` 7902, `POST mgr_mail` 7910, `POST claim_add` 7920, `POST claim_drop` 7972, `POST premium_ask` 7982, `POST space_set` 8007, `GET space_answer` 8022, `POST space_answer` 8029 |
| school closings (step P8; docs/closures.md) | `GET closures` 8045, `POST closures_watch` 8052, `POST closure_policy` 8061, `GET closure_answer` 8078, `POST closure_answer` 8089, `POST closure_optin` 8106, `POST closure_test` 8119, `POST edit_add` 8129 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 8152 |
| more of the listing in the manager's own tools (step M2; see "more of the… | `POST listing_more` 8225 |
| a profile | `GET profile` 8240, `GET plan_keys` 8248 |
| the passport | `GET passport` 8275, `POST passport_save` 8279, `POST passport_reset` 8306, `POST school_save` 8325, `POST grades_save` 8335, `POST ages_save` 8348, `POST kids_save` 8362, `POST week_save` 8389, `POST week_delete` 8409, `POST summer_save` 8424, `POST summer_delete` 8435, `POST daysoff_save` 8442, `POST daysoff_delete` 8453, `POST share_one` 8461 |
| groups | `POST group_create` 8506, `POST group_peek` 8524, `POST group_join` 8539, `POST invite_add` 8592, `POST invite_remove` 8615, `POST kid_save` 8626, `POST sync` 8657, `POST kid_delete` 8688, `GET group` 8697, `GET group_who` 8728, `POST group_named` 8741, `POST member_decide` 8750, `POST group_leave` 8774, `POST group_code` 8786, `POST group_rename` 8795, `POST group_delete` 8805 |
