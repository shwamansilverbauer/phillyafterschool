# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (9667 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–36 | (top of the file) | `readJson` 20, `STAGING_URL` 36 |
| 37–212 | switches | `switchOn` 142, `ageStep` 160, `gradesToAges` 162, `agesBetween` 163, `notPosted` 177, `typeIcon` 211 |
| 213–284 | site copy | `copyId` 219, `emailId` 225, `isRemoved` 236, `T` 237, `copyNow` 250, `emailCopy` 255, `dropEmpty` 268, `stamp` 276, `sharePagePath` 280, `sharePageStamp` 282 |
| 285–306 | helpers | `esc` 286, `link` 287, `expandGrades` 293, `longDate` 300, `checkedOn` 303, `checkedLine` 304, `telHref` 305 |
| 307–331 | validation | `isUrl` 331 |
| 332–728 | links out to programs | `outUrl` 340, `bareHost` 348, `ownHosts` 350, `howToRead` 436, `flat` 438, `namesSchool` 439, `checkList` 442, `isIso` 536, `okDays` 537, `kindError` 588, `reachMiles` 629, `CAMP_GUIDES` 634, `guideOf` 635 |
| 729–778 | events from listings | — |
| 779–1117 | page shell | `correctionHref` 794, `dayScene` 799, `weekendScene` 830, `summerScene` 863, `street` 889, `getAppDialog` 928, `layout` 952 |
| 1118–1123 | calendar files for registration dates | — |
| 1124–1204 | ↳ days of the week, and days off | `daysText` 1125, `daysLine` 1126, `pickyDays` 1127, `isoAdd` 1128, `weekday` 1129, `dayDate` 1130, `closedDays` 1132, `schoolOff` 1140, `schoolLastDay` 1141, `campsOn` 1144, `nextOff` 1153, `ordinal` 1160, `ordDate` 1161, `offSpan` 1162, `lowerSeason` 1163, `offAsk` 1164, `nextOffBar` 1165, `ymd` 1168, `nextDay` 1169, `shortDate` 1170, `upcomingDates` 1171, `dateKind` 1174, `kindTag` 1176, `calTitle` 1177, `calDetails` 1178, `gcalUrl` 1179, `icsText` 1184, `icsLines` 1185, `icsFile` 1186 |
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
| 1709–2031 | ↳ when did each date reach the site? | `phillyDay` 1715, `firstSeen` 1716, `postedOn` 1740, `dayAfter` 1741, `signupItems` 1752, `noteDays` 1766, `mailUrl` 1768, `mailLink` 1770, `leadPart` 1784, `lateAlertItems` 1830, `alertsFeed` 1866, `alertsBox` 1878, `followBox` 1914, `datesBox` 1942, `stopPage` 1945, `alertsPage` 1957, `servedBy` 1981, `servedSummary` 1983, `servedPills` 1992, `programAddress` 1996, `programTitle` 2006, `fold` 2027 |
| 2032–2263 | a program's page | `campOf` 2037, `partsOf` 2039, `runsStrip` 2041, `kindSection` 2042, `offDatesHtml` 2048, `spotItem` 2073, `spotlight` 2075, `programPage` 2084, `programsPage` 2242 |
| 2264–2353 | program types | `KIND_LIST` 2269, `ofKind` 2271, `typeCount` 2272, `liveTypes` 2273, `typeChips` 2274, `kindSections` 2277, `shapedAll` 2284, `typeSections` 2289, `pageNav` 2302, `typesPage` 2303, `typePage` 2313 |
| 2354–2379 | by day of the week | `byDayPage` 2356 |
| 2380–2388 | pages | `forSchool` 2381, `schoolChecked` 2384, `tally` 2385, `clock` 2386, `gradeSpan` 2387 |
| 2389–2439 | the school finder | `streetKey` 2391, `milesBetween` 2392, `finderData` 2397, `finderBox` 2411, `schoolsPage` 2419 |
| 2440–2697 | a page for each school that isn't covered yet | `uncoveredPath` 2449, `nearTo` 2450, `milesPill` 2451, `nearbyFor` 2452, `askPanel` 2464, `uncoveredSchoolPage` 2478, `uncoveredIndexed` 2535, `schoolRequestPage` 2538, `schoolRequestPhp` 2562, `schoolWeekSection` 2574, `schoolPage` 2613 |
| 2698–3007 | the share kit (step P9b; docs/pages.md, "The share kit") | `kitPath` 2705, `kitLink` 2706, `kitButton` 2707, `kitScript` 2714, `kitWhat` 2716, `sharePage` 2718, `kitListing` 2768, `KIT_AT` 2769, `placeData` 2785, `placeInput` 2786, `heroNames` 2792, `offOption` 2806, `heroSearch` 2807, `homePage` 2832, `neighborhoodsPage` 2910, `neighborhoodPage` 2938 |
| 3008–3624 | terms of use | `termsPage` 3012, `privacyPage` 3108, `supportPage` 3275, `aboutPage` 3303, `suggestPage` 3376, `ideasPage` 3464, `ideasThanksPage` 3503, `thanksPage` 3509, `sendPhp` 3517, `fail` 3524, `field` 3530, `one_line` 3535 |
| 3625–3742 | contact | `contactPage` 3626, `contactThanksPage` 3676, `contactPhp` 3681, `fail` 3688, `field` 3694, `one_line` 3699 |
| 3743 | days off | — |
| 3744–4001 | a page for each day, or break, that school is closed | `fullDay` 3749, `monthDay` 3750, `dayOffPage` 3751, `daysOffBits` 3827, `offFacts` 3857, `headsUpBox` 3864, `dayCampsPage` 3868, `daysOffPage` 3910 |
| 4002–4103 | share groups (accounts, class codes) | `premiumMode` 4007, `REQUESTS` 4015, `REQUEST_RULES` 4022, `CLOSURES` 4033, `clDistrict` 4041, `clSchools` 4044, `clOff` 4045, `closuresConf` 4046, `closuresPhp` 4047, `PM_PRICE` 4056, `PM_PAY` 4066, `STRIPE_CONF` 4081 |
| 4104–4162 | what each planner looks like, for someone who hasn't signed in | `planExample` 4109 |
| 4163–4377 | the planners, for someone who hasn't signed in | `showIcon` 4184, `miniArt` 4206, `heroCta` 4208, `showExample` 4211, `planShow` 4310, `groupsAttrs` 4377 |
| 4378–4402 | directors | `baseDomain` 4384, `claimMode` 4386 |
| 4403–4558 | events from listings | `EVENTS_SHEET` 4413, `listingFrameHead` 4430, `EVENT_RULES` 4444, `eventPath` 4450, `eventHost` 4453, `stagingEvents` 4462, `eventOrder` 4472, `eventsOf` 4476, `evClock` 4481, `evTime` 4482, `evDay` 4483, `evWhen` 4484, `evWhere` 4485, `evPrice` 4486, `evFactsSum` 4489, `evAges` 4492, `evOffset` 4501, `evIso` 4502, `evUtc` 4503, `evEndUtc` 4504, `evDetails` 4505, `eventGcal` 4506, `eventIcsPath` 4507, `eventIcs` 4508, `evData` 4520, `evGone` 4521, `eventRow` 4523, `eventShape` 4533, `eventsSection` 4536, `eventLine` 4544, `hoodEvents` 4546 |
| 4559–4892 | ↳ following events, adding them, and a phone's own calendar (step B3;… | `hoodRow` 4564, `eventHoods` 4565, `nearMilesWords` 4588, `topicWord` 4589, `eventsMail` 4590, `eventAlerts` 4598, `evFollowKeys` 4610, `evAutoTick` 4611, `feedAddress` 4614, `evPhone` 4615, `likeTheseBox` 4624, `eventsFeedPhp` 4645, `eventPage` 4683, `bulletinPage` 4743, `builtEvents` 4776, `EVENTS_CONF` 4777, `daysSince` 4785, `staleTold` 4786, `asksFor` 4787, `programTile` 4793, `claimListings` 4799, `lookWhat` 4803, `lookFacts` 4804, `claimListingsBare` 4808, `moreFields` 4819, `campMoreFields` 4826, `moreDates` 4827, `listingFields` 4830, `notPostedWords` 4839, `listingTools` 4840, `photoSlot` 4849, `premiumSlot` 4852, `closureWords` 4857, `closureSlot` 4858, `closureStrip` 4861, `spaceSlot` 4863, `askSlot` 4868, `askRowSlot` 4876, `claimedMark` 4883, `jumpNav` 4885, `accountHoods` 4887, `groupsScript` 4892 |
| 4893–5147 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4897, `artChip` 4899, `artBox` 4900, `artKid` 4902, `artYearRibbon` 4905, `artPencil` 4915, `artListingKept` 4917, `artStar` 4953, `artBulb` 4954, `artPin` 4955, `artCloudQ` 4956, `artRow` 4958, `accountArt` 4961, `accountPage` 5043, `profilePage` 5128, `movedPage` 5140 |
| 5148–6708 | for the people who manage a program | `CLAIM_GETS` 5150, `CLAIM_GETS_ALL` 5151, `claimDemo` 5159, `directorsPage` 5199, `premiumPage` 5280, `claimWhyOptions` 5426, `claimWords` 5427, `editClaimsPhp` 5459, `cl_pager` 5631, `tell` 5679, `groupsInfo` 6040, `joinPage` 6045, `groupPage` 6065, `groupsApiPhp` 6077, `queuePhp` 6099, `mailPhp` 6102, `readbackPhp` 6106, `contentPhp` 6125, `eventsPhp` 6128, `MODERATION` 6131, `emailHidden` 6146, `phpCopy` 6155, `phpCallArgs` 6189, `checkSendIds` 6213, `boardPage` 6218, `rvNames` 6431, `reviewPage` 6432, `reviewPolicyPage` 6519, `reviewThanksPage` 6565, `reviewNoScriptPhp` 6577, `reviewPhp` 6587, `fail` 6599, `field` 6605, `one_line` 6610 |
| 6709–6829 | sending mail | `pas_mail_key` 6715, `pas_mail_via` 6723, `pas_mail_note` 6725, `pas_mail_state` 6738, `pas_mail_week` 6743, `pas_mail_kind` 6751, `pas_postmark` 6754, `pas_mail_via` 6783, `pas_mail_note` 6784, `pas_mail_state` 6785, `pas_mail_week` 6786, `pas_mail_kind` 6787, `pas_postmark` 6788, `mailerPhp` 6790, `apiFunctionsPhp` 6796, `apiConstsPhp` 6810, `sentCountPhp` 6821 |
| 6830–6882 | a staging copy's server code (step S1 of the master plan;… | `STAGING_PARTS` 6834, `stagingPart` 6848, `stagingSwap` 6851, `stagingFile` 6872 |
| 6883–7108 | edit mode | `teamGroups` 6960, `editAuthPhp` 6965, `edit_key` 6970, `edit_db` 6986, `edit_account` 7014, `edit_admin` 7037, `edit_row_can` 7045, `edit_editor` 7054, `edit_signed_in` 7071, `edit_owner` 7075, `edit_can` 7079, `edit_can_any` 7087, `edit_pages` 7094, `edit_open` 7102 |
| 7109–7666 | the admin's own frame (step A10 of the master plan; docs/setup.md, "Site… | `adminFramePhp` 7116, `admin_groups` 7120, `admin_counts` 7128, `admin_side` 7157, `adminLayout` 7180, `editSignInPage` 7232, `editIndexPhp` 7246, `editStatsPhp` 7269, `editRequestsPhp` 7413, `editEmails` 7494, `emailTestLines` 7496, `editEmailsPage` 7497, `editEmailsPhp` 7510, `email_test_allowed` 7525, `email_test_send` 7537, `editSentPhp` 7574, `editPage` 7592, `editPhp` 7651, `ghPhp` 7665 |
| 7667–7744 | the research runs' queue | `editQueuePhp` 7668 |
| 7745–7882 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 7751, `editAutopilotPage` 7754, `editNeedsPhp` 7776, `whoNoticeWords` 7782, `editClosuresPhp` 7790, `editAutopilotPhp` 7795, `switchesConfig` 7798, `editSwitchesPhp` 7806, `editHomePhp` 7807, `homeSearchConfig` 7810, `hoodNameOf` 7821, `teamListings` 7823, `listingsPhp` 7843, `editListingsPhp` 7847, `editSchoolsPhp` 7867, `editPeoplePhp` 7875 |
| 7883–7916 | summer camps | `OUTSIDE_AREA` 7905, `campAreas` 7906, `travelLine` 7909, `vouchLine` 7915, `seasonPill` 7916 |
| 7917–7983 | summer schedule | `lowCost` 7931, `utcDay` 7939, `plusDays` 7940, `mondayOf` 7941, `campWeeks` 7942, `summerPlan` 7969 |
| 7984–7989 | my kids' calendar | — |
| 7990–8406 | Kids' Playground | `mapHood` 8012, `HOOD_AREA` 8072, `mapArea` 8084, `mapAreas` 8085, `surpriseHoods` 8102, `kidsStar` 8139, `kidsDot` 8140, `kidsIcon` 8231, `bingoCard` 8240, `actHits` 8297, `kidsData` 8311, `kidsDataV` 8344, `kidsShowcase` 8349, `kidsHow` 8377, `kidsPage` 8388 |
| 8407–8525 | Account Features | `FEATS` 8411, `featArt` 8414, `featPage` 8446 |
| 8526–8959 | the planners in one place | `schedulesPage` 8528, `todoPage` 8596, `calendarPage` 8649, `summerSchedulePage` 8788, `summerWeeksPage` 8908 |
| 8960–9202 | a page per summer camp | `campPath` 8962, `campLink` 8964, `campAsListing` 8966, `campAges` 8967, `campPrice` 8968, `campHoursShort` 8969, `campWeeksShort` 8970, `summerBlock` 8974, `campPage` 9014, `campMovedPage` 9076, `summerCampsPage` 9090, `sponsoredPage` 9141, `freeCampsPage` 9170 |
| 9203–9241 | school closings (step P8 of the master plan; docs/closures.md) | `closuresPage` 9210, `closuresAnswerPage` 9234 |
| 9242–9320 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 9249, `followMini` 9255, `datesPage` 9261 |
| 9321–9356 | weekend classes | `weekendAreas` 9326, `weekendByArea` 9327, `weekendRow` 9328, `weekendPage` 9333 |
| 9357–9449 | all programs | `allProgramsPage` 9362, `notFoundPage` 9440 |
| 9450–9667 | write | `write` 9452 |

## src/server/groups-api.php (8587 lines)

The accounts API. `build.mjs` writes it into the site as `groups/api.php`, with its settings filled in. Functions
first, then the 125 routes, which live in one `switch` on the method and action.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–93 | (top of the file) | `out` 88, `fail` 89, `b64` 90, `h` 91, `now` 92 |
| 94–378 | where things are kept | `data_dir` 95, `secret` 100, `db` 114, `seal_existing` 329, `q` 345, `row` 346, `val` 347, `bump` 349, `tidy` 354 |
| 379–421 | a copy of the database, once a day | `today_ny` 385, `backup_dir` 386, `last_backup` 387, `backup` 392 |
| 422–550 | a copy off the host, once a day | `offsite_repo` 434, `offsite_token` 435, `offsite_gh` 440, `offsite_key` 453, `offsite_seal` 454, `offsite_open` 459, `offsite_counts` 467, `offsite_state` 477, `offsite_photos_left` 483, `offsite_fail` 491, `offsite_run` 492 |
| 551–557 | slowing down guessing and floods | `who` 552, `too_many` 553, `note` 556 |
| 558–602 | the request | `str` 583, `first_name` 589, `person_name` 594, `group_name` 598 |
| 603–632 | who is signed in | `set_session_cookie` 604, `session_ends` 608, `current_user` 611, `need_user` 627 |
| 633–696 | email | `send_mail` 641, `t` 671, `paras` 678, `email_html` 683 |
| 697–717 | group codes | `new_code` 698, `tidy_code` 704, `code_mac` 705, `code_seal` 706, `code_open` 711 |
| 718–743 | what is kept about a child is encrypted in the file | `seal_key` 726, `seal` 727, `unseal` 734, `by_name` 742 |
| 744–772 | a child's week | `programs` 745, `schools` 758, `school_names` 759, `hoods` 768 |
| 773–796 | a phone number for texts | `phone_clean` 777, `phone_show` 782, `phone_set` 786 |
| 797–1067 | following and favorites | `mark_name` 801, `stop_code` 813, `stop_hash` 818, `stop_mark` 819, `muted` 825, `follow_kinds` 828, `only_mark` 835, `follow_on` 839, `follow_off` 853, `follow_off_all` 859, `fav_on` 863, `marks_out` 871, `clean_week` 892, `week_from_full` 912, `week_kid` 926, `week_count` 931, `week_follow` 933, `week_shares` 941, `clean_week_full` 952, `week_out` 977, `grade_list` 980, `kids_list` 982, `clean_summer` 993, `summer_out` 1021, `clean_daysoff` 1034, `daysoff_out` 1057 |
| 1068–1359 | the passport | `school_year` 1090, `passport_key` 1095, `passport_clean` 1096, `passport_kid` 1154, `passport_row` 1160, `passport_data` 1166, `passport_suggest` 1172, `passport_out` 1226, `program_pins` 1238, `passport_favs` 1252, `profile_out` 1258, `closures_mine` 1265, `kid_out` 1266, `membership` 1270, `invited` 1276, `not_invited` 1279, `invite_out` 1282, `send_invite` 1289, `invite_one` 1323, `need_owner` 1343, `my_groups` 1348 |
| 1360–1540 | who is in a group (step C10; docs/accounts.md, "Who’s in a group") | `group_who_on` 1367, `who_now` 1368, `who_ny` 1369, `who_shuts` 1372, `who_state` 1376, `group_size` 1382, `who_closed` 1387, `who_full` 1388, `who_can` 1390, `who_mine` 1397, `who_out` 1405, `who_joined` 1421, `who_due` 1433, `who_tell` 1453, `who_notice` 1479, `who_notice_send` 1491, `who_run` 1524, `ready` 1539 |
| 1541–1578 | numbers by school, and where a sign-up came from (step P9a;… | `signup_source` 1547, `planned_today` 1554, `days_from` 1558, `families_active` 1561, `school_numbers` 1568 |
| 1579–1699 | co-parents | `home_id` 1588, `household` 1589, `in_list` 1595, `home_user` 1596, `named` 1601, `coparent_out` 1603, `send_coparent_invite` 1622, `me_out` 1640, `has_family` 1655, `is_admin` 1663, `team_pages` 1672, `role_of` 1696 |
| 1700–1733 | directors | `listings` 1704, `base_domain` 1709, `email_domain` 1714, `stats_of` 1719 |
| 1734–2005 | notifications on a phone or computer (web push) | `meta_get` 1739, `meta_set` 1740, `b64u_dec` 1741, `ec_point` 1745, `vapid` 1749, `push_endpoint_ok` 1769, `push_state` 1779, `push_send` 1785, `push_to_user` 1827, `push_feed` 1838, `event_fits` 1847, `push_events` 1863, `push_due` 1902, `push_note` 1935, `push_ahead` 1955, `alerts_tally` 1970, `push_run` 1978 |
| 2006–2207 | premium listings | `premium_mode` 2010, `is_premium` 2015, `events_on` 2025, `events_rules` 2026, `events_limit` 2027, `events_used` 2035, `holds` 2040, `premium_shows` 2044, `photos_public` 2049, `photos_of` 2054, `social_url` 2063, `post_url` 2078, `extra_live` 2083, `extras_out` 2090, `stats_more` 2103, `premium_out` 2121, `claim_out` 2141, `space_of` 2199, `photo_live` 2204, `photo_file` 2207 |
| 2208–2324 | a manager's own fields | `manager_fields_mode` 2223, `claim_by_domain` 2225, `lf_time` 2230, `lf_day_names` 2235, `told_sum` 2244, `lf_apply` 2251, `repo_json` 2258, `lf_publish` 2265, `my_claims` 2320 |
| 2325–2617 | more of the listing in the manager's own tools (step M2) | `more_fields_on` 2336, `lf_mins` 2340, `lf_clock` 2342, `lf_span` 2350, `lf_md` 2358, `lf_join` 2359, `lf_monday` 2360, `lf_session` 2363, `lf_weeks_line` 2370, `more_district_days` 2375, `lf_link_opens` 2387, `more_old` 2407, `more_part` 2420, `more_send` 2588 |
| 2618–2810 | a manager's written update, read back to them (step M1) | `readback_on` 2627, `readback_days` 2628, `readback_runs` 2629, `readback_ctx` 2631, `readback_state` 2636, `readback_says` 2649, `readback_files` 2654, `readback_take` 2680, `readback_tell_owner` 2708, `readback_token` 2720, `readback_check` 2722, `readback_mail` 2729, `readback_sweep` 2762, `readback_confirm` 2776, `readback_fix` 2798, `readback_out` 2806 |
| 2811–2847 | asking for a school that isn't covered yet | `school_ask_on` 2815, `tell_owner` 2842 |
| 2848–3034 | asks | `request_on` 2864, `request_rule` 2872, `request_serves` 2880, `request_home` 2886, `request_days` 2891, `request_answer_of` 2896, `request_view` 2902, `request_make` 2916, `requests_out` 2941, `requests_for_listing` 2950, `requests_tell` 2974, `requests_run` 3010 |
| 3035–3320 | school closings and surprise early dismissals (step P8; docs/closures.md) | `closures_cfg` 3045, `closures_now` 3053, `closures_watch_on` 3054, `closures_families_on` 3055, `closures_school_ok` 3057, `closures_event_out` 3061, `closures_live` 3066, `closures_policy_of` 3068, `closures_programs` 3073, `closures_token` 3083, `closures_check` 3084, `closures_how` 3095, `closures_publish` 3102, `closures_watch` 3129, `closures_send` 3189, `closures_words` 3248, `closures_mail_parent` 3254, `closures_mail_roll` 3270, `closures_mail_fix` 3296, `closures_out` 3307 |
| 3321–3569 | emails to the people who run a listing | `listing_url` 3328, `listing_plain` 3329, `mgr_holders` 3331, `mgr_send` 3342, `mgr_next` 3364, `mgr_asks` 3375, `listing_page_on` 3380, `listing_look` 3385, `mgr_prompt` 3395, `mgr_plural` 3419, `mgr_numbers` 3421, `mgr_run` 3435 |
| 3570–3631 | a new account | `owner_note_mode` 3577, `signup_note` 3584, `signup_named` 3596, `signup_catchup` 3603, `signup_digest` 3612 |
| 3632–3999 | the private queue (scaling plan, Phase 2) | `ops_repo` 3660, `queue_ctx` 3661, `queue_run` 3671, `queue_outcomes` 3691, `queue_apply` 3724, `review_after_outcome` 3766, `queue_settle_proposal` 3772, `queue_merges` 3781, `queue_tell` 3813, `queue_reply` 3833, `answer_copies_on` 3846, `answer_copy` 3847, `queue_missing_words` 3866, `queue_reply_parts` 3875 |
| 4000–4273 | the mailbox (scaling plan, Phase 5) | `people_mail` 4014, `outreach_mode` 4021, `mail_key` 4029, `mail_shared_key` 4031, `mail_auth` 4040, `mail_id_str` 4048, `mail_text_in` 4050, `mail_first_name` 4056, `mail_store` 4059, `mail_draft` 4113, `mail_after_outcome` 4130, `mail_answer` 4141, `mail_answer_text` 4150, `mail_beat` 4194, `mail_state` 4215, `outreach_copy` 4229 |
| 4274–4390 | reviews and what managers add (scaling plan, Phase 6) | `mod_cfg` 4280, `mod_private` 4281, `review_fresh_mode` 4284, `listing_names` 4289, `content_mode` 4292, `claim_code_on` 4299, `mask_email` 4305, `content_decisions` 4310, `content_apply` 4340, `content_publish` 4370 |
| 4391–4623 | events from listings (step B1 of the master plan; docs/events.md) | `event_rule_words` 4399, `event_hold_words` 4418, `event_built` 4424, `event_state_words` 4426, `event_live_by` 4446, `events_out` 4462, `event_geocode` 4495, `event_from_form` 4517, `event_slug` 4599, `event_pass` 4605, `event_apply` 4613 |
| 4624–4767 | ↳ the pull requests | `event_pull_state` 4626, `event_pull_merged` 4635, `event_pull_closed` 4639, `event_pull_drop` 4643, `events_publish` 4652, `event_queue_item` 4714, `event_clean` 4722, `events_changed` 4733, `events_run` 4750 |
| 4768–4996 | following events, adding them, and what is ahead (step B3; docs/events.md,… | `events_follow_on` 4773, `events_today` 4774, `event_mark_name` 4782, `events_now` 4793, `event_told_facts` 4809, `event_when` 4810, `event_put` 4813, `muted_keys` 4828, `events_autofill` 4836, `events_autofill_all` 4847, `events_marks` 4857, `events_mine` 4864, `events_followed` 4884, `events_feed` 4890, `push_why` 4898, `events_ahead` 4912, `event_tell` 4942, `events_tell` 4972 |
| 4997–5420 | bringing events in from a page or a sheet (step B2; docs/events.md,… | `events_import_on` 5007, `ev_sheets_key` 5022, `events_sheet_template` 5027, `events_sheet_on` 5028, `events_import_for` 5030, `ev_match_key` 5032, `ev_asked_sum` 5035, `event_link_page` 5039, `ev_page_has_date` 5061, `ev_sheet_fetch` 5070, `ev_sheet_id` 5084, `ev_found_entry` 5089, `ev_found_merge` 5150, `ev_found_mail` 5201, `ev_page_take` 5222, `events_files` 5255, `ev_sheet_read` 5282, `ev_sheet_date` 5333, `ev_sheet_time` 5341, `ev_sheet_kind` 5349, `ev_sheet_why` 5356, `events_sheets_run` 5364, `ev_source_out` 5374, `ev_found_out` 5384, `ev_ask_out` 5392, `event_cancel_row` 5405 |
| 5421–5675 | payments through Stripe, and the Sponsored page (step P7) | `stripe_secret` 5435, `stripe_verify` 5442, `stripe_link_kind` 5458, `stripe_listing` 5465, `stripe_period_end` 5467, `stripe_invoice_sub` 5473, `premium_by_stripe` 5479, `premium_sweep` 5488, `claim_holders` 5498, `premium_billing` 5499, `stripe_tell` 5506, `stripe_apply` 5540, `stripe_hook` 5591, `sponsor_on` 5615, `day_text` 5617, `sponsor_season` 5620, `sponsor_test_kind` 5629, `sponsor_own_season` 5636, `sponsor_paid` 5644, `sponsor_taken_off` 5647, `sponsor_keys` 5650, `sponsor_out` 5664 |
| 5676–6169 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 5684, `ap_github_ready` 5691, `summary_on` 5692, `owner_push` 5699, `publish_watch` 5712, `staging_watch` 5738, `code_watch` 5745, `code_review_run` 5766, `code_review_files` 5774, `code_review_queue` 5799, `sum_plural` 5824, `sum_when` 5825, `owner_summary` 5827, `sign_in` 6016, `http_get` 6051, `google_email` 6064, `edit_key_state` 6089, `edit_key_out` 6124, `year_end` 6129 |
| 6170–8587 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 6175 |
| one more for an event (step B1) | `POST event_hit` 6193 |
| is everything working? | `GET health` 6205 |
| signing in | `POST login_start` 6215, `POST login_finish` 6244, `POST login_google` 6268, `POST email_start` 6279, `POST email_finish` 6306, `GET me` 6341, `GET school_ask` 6349, `POST school_ask` 6355, `POST logout` 6363, `POST logout_all` 6370, `POST set_name` 6378, `POST basics` 6389, `POST phone_save` 6410, `POST hood_save` 6418 |
| following and favorites | `GET marks` 6428, `POST follow` 6435 |
| an event on My kids' calendar (step B3) | `POST event_add` 6458, `POST event_remove` 6469 |
| asks (Phase 14, Part 1) | `POST request_add` 6478, `POST request_stop` 6484, `POST request_answer` 6493 |
| stopping from an email, with no sign-in | `GET stopped` 6512, `POST stop` 6524, `POST unmute` 6559, `POST follow_synced` 6568, `POST follow_clear` 6581, `POST fav` 6587, `POST listed` 6600 |
| co-parents | `POST coparent_invite` 6609, `POST coparent_resend` 6623, `POST coparent_cancel` 6632, `POST coparent_accept` 6638, `POST coparent_end` 6686, `POST delete_account` 6699 |
| payments through Stripe (step P7) | `POST stripe_hook` 6714, `GET sponsored` 6722, `POST sponsored_hit` 6736, `POST premium_free` 6755 |
| directors | `GET claimed` 6772, `GET photo` 6794, `GET extras` 6818 |
| notifications | `GET push_key` 6827, `POST push_on` 6834, `POST push_off` 6852, `POST push_mode` 6862, `POST push_test` 6871, `POST push_run` 6883 |
| reviews (scaling plan, Phase 6) | `POST review_add` 6943, `GET review_check` 6989, `GET told_check` 7007, `GET event_check` 7028, `GET code_check` 7044 |
| a manager's update, read back to them (step M1) | `GET readback_view` 7058, `POST readback_answer` 7066, `GET photo_look` 7100 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 7121, `POST claim_code_finish` 7167 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 7207, `POST mail_out` 7217, `POST mail_sent` 7237, `POST outreach_copy` 7254, `POST ask` 7262 |
| events (step B1; docs/events.md) | `POST event_save` 7301, `POST event_cancel` 7350, `POST event_source` 7364, `POST event_source_check` 7413, `POST event_approve` 7436, `POST event_skip` 7484, `POST event_answer` 7498, `POST extra_save` 7525, `POST extra_drop` 7614, `POST photo_add` 7623, `POST photo_drop` 7670, `GET claims` 7684, `POST spots_hide` 7693, `POST mgr_mail` 7701, `POST claim_add` 7711, `POST claim_drop` 7763, `POST premium_ask` 7773, `POST space_set` 7798 |
| school closings (step P8; docs/closures.md) | `GET closures` 7816, `POST closures_watch` 7823, `POST closure_policy` 7832, `GET closure_answer` 7849, `POST closure_answer` 7860, `POST closure_optin` 7877, `POST closure_test` 7890, `POST edit_add` 7900 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 7923 |
| more of the listing in the manager's own tools (step M2; see "more of the… | `POST listing_more` 7996 |
| a profile | `GET profile` 8012, `GET plan_keys` 8020 |
| the passport | `GET passport` 8047, `POST passport_save` 8051, `POST passport_reset` 8078, `POST school_save` 8097, `POST grades_save` 8107, `POST ages_save` 8120, `POST kids_save` 8134, `POST week_save` 8161, `POST week_delete` 8181, `POST summer_save` 8196, `POST summer_delete` 8207, `POST daysoff_save` 8214, `POST daysoff_delete` 8225, `POST share_one` 8233 |
| groups | `POST group_create` 8278, `POST group_peek` 8296, `POST group_join` 8311, `POST invite_add` 8364, `POST invite_remove` 8387, `POST kid_save` 8398, `POST sync` 8429, `POST kid_delete` 8460, `GET group` 8469, `GET group_who` 8500, `POST group_named` 8513, `POST member_decide` 8522, `POST group_leave` 8546, `POST group_code` 8558, `POST group_rename` 8567, `POST group_delete` 8577 |
