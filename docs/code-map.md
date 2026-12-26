# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (9739 lines)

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
| 5174–6750 | for the people who manage a program | `CLAIM_GETS` 5176, `CLAIM_GETS_ALL` 5177, `claimDemo` 5185, `directorsPage` 5225, `premiumPage` 5306, `claimWhyOptions` 5452, `claimWords` 5453, `editClaimsPhp` 5485, `cl_pager` 5658, `tell` 5706, `groupsInfo` 6081, `joinPage` 6086, `groupPage` 6106, `groupsApiPhp` 6118, `queuePhp` 6140, `mailPhp` 6143, `readbackPhp` 6147, `actionsPhp` 6151, `contentPhp` 6167, `eventsPhp` 6170, `MODERATION` 6173, `emailHidden` 6188, `phpCopy` 6197, `phpCallArgs` 6231, `checkSendIds` 6255, `boardPage` 6260, `rvNames` 6473, `reviewPage` 6474, `reviewPolicyPage` 6561, `reviewThanksPage` 6607, `reviewNoScriptPhp` 6619, `reviewPhp` 6629, `fail` 6641, `field` 6647, `one_line` 6652 |
| 6751–6871 | sending mail | `pas_mail_key` 6757, `pas_mail_via` 6765, `pas_mail_note` 6767, `pas_mail_state` 6780, `pas_mail_week` 6785, `pas_mail_kind` 6793, `pas_postmark` 6796, `pas_mail_via` 6825, `pas_mail_note` 6826, `pas_mail_state` 6827, `pas_mail_week` 6828, `pas_mail_kind` 6829, `pas_postmark` 6830, `mailerPhp` 6832, `apiFunctionsPhp` 6838, `apiConstsPhp` 6852, `sentCountPhp` 6863 |
| 6872–6924 | a staging copy's server code (step S1 of the master plan;… | `STAGING_PARTS` 6876, `stagingPart` 6890, `stagingSwap` 6893, `stagingFile` 6914 |
| 6925–7151 | edit mode | `teamGroups` 7003, `editAuthPhp` 7008, `edit_key` 7013, `edit_db` 7029, `edit_account` 7057, `edit_admin` 7080, `edit_row_can` 7088, `edit_editor` 7097, `edit_signed_in` 7114, `edit_owner` 7118, `edit_can` 7122, `edit_can_any` 7130, `edit_pages` 7137, `edit_open` 7145 |
| 7152–7724 | the admin's own frame (step A10 of the master plan; docs/setup.md, "Site… | `adminFramePhp` 7159, `admin_groups` 7163, `admin_counts` 7171, `admin_side` 7200, `adminLayout` 7223, `editSignInPage` 7275, `editIndexPhp` 7289, `editStatsPhp` 7312, `editRequestsPhp` 7458, `editEmails` 7552, `emailTestLines` 7554, `editEmailsPage` 7555, `editEmailsPhp` 7568, `email_test_allowed` 7583, `email_test_send` 7595, `editSentPhp` 7632, `editPage` 7650, `editPhp` 7709, `ghPhp` 7723 |
| 7725–7802 | the research runs' queue | `editQueuePhp` 7726 |
| 7803–7942 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 7809, `editAutopilotPage` 7812, `editNeedsPhp` 7834, `whoNoticeWords` 7840, `editClosuresPhp` 7848, `editAutopilotPhp` 7853, `editActionsPhp` 7855, `switchesConfig` 7858, `editSwitchesPhp` 7866, `editHomePhp` 7867, `homeSearchConfig` 7870, `hoodNameOf` 7881, `teamListings` 7883, `listingsPhp` 7903, `editListingsPhp` 7907, `editSchoolsPhp` 7927, `editPeoplePhp` 7935 |
| 7943–7976 | summer camps | `OUTSIDE_AREA` 7965, `campAreas` 7966, `travelLine` 7969, `vouchLine` 7975, `seasonPill` 7976 |
| 7977–8043 | summer schedule | `lowCost` 7991, `utcDay` 7999, `plusDays` 8000, `mondayOf` 8001, `campWeeks` 8002, `summerPlan` 8029 |
| 8044–8049 | my kids' calendar | — |
| 8050–8466 | Kids' Playground | `mapHood` 8072, `HOOD_AREA` 8132, `mapArea` 8144, `mapAreas` 8145, `surpriseHoods` 8162, `kidsStar` 8199, `kidsDot` 8200, `kidsIcon` 8291, `bingoCard` 8300, `actHits` 8357, `kidsData` 8371, `kidsDataV` 8404, `kidsShowcase` 8409, `kidsHow` 8437, `kidsPage` 8448 |
| 8467–8585 | Account Features | `FEATS` 8471, `featArt` 8474, `featPage` 8506 |
| 8586–9019 | the planners in one place | `schedulesPage` 8588, `todoPage` 8656, `calendarPage` 8709, `summerSchedulePage` 8848, `summerWeeksPage` 8968 |
| 9020–9262 | a page per summer camp | `campPath` 9022, `campLink` 9024, `campAsListing` 9026, `campAges` 9027, `campPrice` 9028, `campHoursShort` 9029, `campWeeksShort` 9030, `summerBlock` 9034, `campPage` 9074, `campMovedPage` 9136, `summerCampsPage` 9150, `sponsoredPage` 9201, `freeCampsPage` 9230 |
| 9263–9312 | school closings (step P8 of the master plan; docs/closures.md) | `closuresPage` 9270, `closuresAnswerPage` 9294, `spaceAnswerPage` 9305 |
| 9313–9390 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 9319, `followMini` 9325, `datesPage` 9331 |
| 9391–9426 | weekend classes | `weekendAreas` 9396, `weekendByArea` 9397, `weekendRow` 9398, `weekendPage` 9403 |
| 9427–9519 | all programs | `allProgramsPage` 9432, `notFoundPage` 9510 |
| 9520–9739 | write | `write` 9522 |

## src/server/groups-api.php (8817 lines)

The accounts API. `build.mjs` writes it into the site as `groups/api.php`, with its settings filled in. Functions
first, then the 127 routes, which live in one `switch` on the method and action.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–95 | (top of the file) | `out` 90, `fail` 91, `b64` 92, `h` 93, `now` 94 |
| 96–385 | where things are kept | `data_dir` 97, `secret` 102, `db` 116, `seal_existing` 334, `q` 350, `row` 351, `val` 352, `bump` 354, `tidy` 359 |
| 386–428 | a copy of the database, once a day | `today_ny` 392, `backup_dir` 393, `last_backup` 394, `backup` 399 |
| 429–557 | a copy off the host, once a day | `offsite_repo` 441, `offsite_token` 442, `offsite_gh` 447, `offsite_key` 460, `offsite_seal` 461, `offsite_open` 466, `offsite_counts` 474, `offsite_state` 484, `offsite_photos_left` 490, `offsite_fail` 498, `offsite_run` 499 |
| 558–564 | slowing down guessing and floods | `who` 559, `too_many` 560, `note` 563 |
| 565–609 | the request | `str` 590, `first_name` 596, `person_name` 601, `group_name` 605 |
| 610–639 | who is signed in | `set_session_cookie` 611, `session_ends` 615, `current_user` 618, `need_user` 634 |
| 640–703 | email | `send_mail` 648, `t` 678, `paras` 685, `email_html` 690 |
| 704–724 | group codes | `new_code` 705, `tidy_code` 711, `code_mac` 712, `code_seal` 713, `code_open` 718 |
| 725–750 | what is kept about a child is encrypted in the file | `seal_key` 733, `seal` 734, `unseal` 741, `by_name` 749 |
| 751–779 | a child's week | `programs` 752, `schools` 765, `school_names` 766, `hoods` 775 |
| 780–803 | a phone number for texts | `phone_clean` 784, `phone_show` 789, `phone_set` 793 |
| 804–1074 | following and favorites | `mark_name` 808, `stop_code` 820, `stop_hash` 825, `stop_mark` 826, `muted` 832, `follow_kinds` 835, `only_mark` 842, `follow_on` 846, `follow_off` 860, `follow_off_all` 866, `fav_on` 870, `marks_out` 878, `clean_week` 899, `week_from_full` 919, `week_kid` 933, `week_count` 938, `week_follow` 940, `week_shares` 948, `clean_week_full` 959, `week_out` 984, `grade_list` 987, `kids_list` 989, `clean_summer` 1000, `summer_out` 1028, `clean_daysoff` 1041, `daysoff_out` 1064 |
| 1075–1366 | the passport | `school_year` 1097, `passport_key` 1102, `passport_clean` 1103, `passport_kid` 1161, `passport_row` 1167, `passport_data` 1173, `passport_suggest` 1179, `passport_out` 1233, `program_pins` 1245, `passport_favs` 1259, `profile_out` 1265, `closures_mine` 1272, `kid_out` 1273, `membership` 1277, `invited` 1283, `not_invited` 1286, `invite_out` 1289, `send_invite` 1296, `invite_one` 1330, `need_owner` 1350, `my_groups` 1355 |
| 1367–1547 | who is in a group (step C10; docs/accounts.md, "Who’s in a group") | `group_who_on` 1374, `who_now` 1375, `who_ny` 1376, `who_shuts` 1379, `who_state` 1383, `group_size` 1389, `who_closed` 1394, `who_full` 1395, `who_can` 1397, `who_mine` 1404, `who_out` 1412, `who_joined` 1428, `who_due` 1440, `who_tell` 1460, `who_notice` 1486, `who_notice_send` 1498, `who_run` 1531, `ready` 1546 |
| 1548–1585 | numbers by school, and where a sign-up came from (step P9a;… | `signup_source` 1554, `planned_today` 1561, `days_from` 1565, `families_active` 1568, `school_numbers` 1575 |
| 1586–1706 | co-parents | `home_id` 1595, `household` 1596, `in_list` 1602, `home_user` 1603, `named` 1608, `coparent_out` 1610, `send_coparent_invite` 1629, `me_out` 1647, `has_family` 1662, `is_admin` 1670, `team_pages` 1679, `role_of` 1703 |
| 1707–1740 | directors | `listings` 1711, `base_domain` 1716, `email_domain` 1721, `stats_of` 1726 |
| 1741–2013 | notifications on a phone or computer (web push) | `meta_get` 1746, `meta_set` 1747, `b64u_dec` 1748, `ec_point` 1752, `vapid` 1756, `push_endpoint_ok` 1776, `push_state` 1786, `push_send` 1792, `push_to_user` 1834, `push_feed` 1845, `event_fits` 1854, `push_events` 1870, `push_due` 1909, `push_note` 1942, `push_ahead` 1962, `alerts_tally` 1977, `push_run` 1985 |
| 2014–2217 | premium listings | `premium_mode` 2018, `is_premium` 2023, `events_on` 2033, `events_rules` 2034, `events_limit` 2035, `events_used` 2043, `holds` 2048, `premium_shows` 2052, `photos_public` 2057, `photos_of` 2062, `social_url` 2071, `post_url` 2086, `extra_live` 2091, `extras_out` 2098, `stats_more` 2111, `premium_out` 2129, `claim_out` 2149, `space_of` 2209, `photo_live` 2214, `photo_file` 2217 |
| 2218–2334 | a manager's own fields | `manager_fields_mode` 2233, `claim_by_domain` 2235, `lf_time` 2240, `lf_day_names` 2245, `told_sum` 2254, `lf_apply` 2261, `repo_json` 2268, `lf_publish` 2275, `my_claims` 2330 |
| 2335–2626 | more of the listing in the manager's own tools (step M2) | `lf_mins` 2349, `lf_clock` 2351, `lf_span` 2359, `lf_md` 2367, `lf_join` 2368, `lf_monday` 2369, `lf_session` 2372, `lf_weeks_line` 2379, `more_district_days` 2384, `lf_link_opens` 2396, `more_old` 2416, `more_part` 2429, `more_send` 2597 |
| 2627–2819 | a manager's written update, read back to them (step M1) | `readback_on` 2636, `readback_days` 2637, `readback_runs` 2638, `readback_ctx` 2640, `readback_state` 2645, `readback_says` 2658, `readback_files` 2663, `readback_take` 2689, `readback_tell_owner` 2717, `readback_token` 2729, `readback_check` 2731, `readback_mail` 2738, `readback_sweep` 2771, `readback_confirm` 2785, `readback_fix` 2807, `readback_out` 2815 |
| 2820–2856 | asking for a school that isn't covered yet | `school_ask_on` 2824, `tell_owner` 2851 |
| 2857–3060 | asks | `request_on` 2877, `request_rule` 2887, `request_serves` 2895, `request_home` 2901, `request_days` 2906, `request_answer_of` 2911, `request_view` 2917, `request_make` 2933, `requests_out` 2966, `requests_for_listing` 2976, `requests_tell` 3000, `requests_run` 3036 |
| 3061–3225 | spots and space (step C3; docs/requests.md, "Asks about space") | `spots_on` 3070, `day_short` 3071, `spots_waiting` 3074, `space_put` 3085, `spots_run` 3092, `spot_tell` 3118, `space_token` 3152, `space_link` 3153, `space_again` 3164, `push_space` 3198 |
| 3226–3511 | school closings and surprise early dismissals (step P8; docs/closures.md) | `closures_cfg` 3236, `closures_now` 3244, `closures_watch_on` 3245, `closures_families_on` 3246, `closures_school_ok` 3248, `closures_event_out` 3252, `closures_live` 3257, `closures_policy_of` 3259, `closures_programs` 3264, `closures_token` 3274, `closures_check` 3275, `closures_how` 3286, `closures_publish` 3293, `closures_watch` 3320, `closures_send` 3380, `closures_words` 3439, `closures_mail_parent` 3445, `closures_mail_roll` 3461, `closures_mail_fix` 3487, `closures_out` 3498 |
| 3512–3774 | emails to the people who run a listing | `listing_url` 3519, `listing_plain` 3520, `mgr_holders` 3522, `mgr_send` 3533, `mgr_next` 3556, `mgr_asks` 3569, `listing_page_on` 3574, `listing_look` 3579, `mgr_prompt` 3589, `mgr_plural` 3619, `mgr_numbers` 3621, `mgr_run` 3637 |
| 3775–3836 | a new account | `owner_note_mode` 3782, `signup_note` 3789, `signup_named` 3801, `signup_catchup` 3808, `signup_digest` 3817 |
| 3837–4204 | the private queue (scaling plan, Phase 2) | `ops_repo` 3865, `queue_ctx` 3866, `queue_run` 3876, `queue_outcomes` 3896, `queue_apply` 3929, `review_after_outcome` 3971, `queue_settle_proposal` 3977, `queue_merges` 3986, `queue_tell` 4018, `queue_reply` 4038, `answer_copies_on` 4051, `answer_copy` 4052, `queue_missing_words` 4071, `queue_reply_parts` 4080 |
| 4205–4478 | the mailbox (scaling plan, Phase 5) | `people_mail` 4219, `outreach_mode` 4226, `mail_key` 4234, `mail_shared_key` 4236, `mail_auth` 4245, `mail_id_str` 4253, `mail_text_in` 4255, `mail_first_name` 4261, `mail_store` 4264, `mail_draft` 4318, `mail_after_outcome` 4335, `mail_answer` 4346, `mail_answer_text` 4355, `mail_beat` 4399, `mail_state` 4420, `outreach_copy` 4434 |
| 4479–4595 | reviews and what managers add (scaling plan, Phase 6) | `mod_cfg` 4485, `mod_private` 4486, `review_fresh_mode` 4489, `listing_names` 4494, `content_mode` 4497, `claim_code_on` 4504, `mask_email` 4510, `content_decisions` 4515, `content_apply` 4545, `content_publish` 4575 |
| 4596–4828 | events from listings (step B1 of the master plan; docs/events.md) | `event_rule_words` 4604, `event_hold_words` 4623, `event_built` 4629, `event_state_words` 4631, `event_live_by` 4651, `events_out` 4667, `event_geocode` 4700, `event_from_form` 4722, `event_slug` 4804, `event_pass` 4810, `event_apply` 4818 |
| 4829–4972 | ↳ the pull requests | `event_pull_state` 4831, `event_pull_merged` 4840, `event_pull_closed` 4844, `event_pull_drop` 4848, `events_publish` 4857, `event_queue_item` 4919, `event_clean` 4927, `events_changed` 4938, `events_run` 4955 |
| 4973–5201 | following events, adding them, and what is ahead (step B3; docs/events.md,… | `events_follow_on` 4978, `events_today` 4979, `event_mark_name` 4987, `events_now` 4998, `event_told_facts` 5014, `event_when` 5015, `event_put` 5018, `muted_keys` 5033, `events_autofill` 5041, `events_autofill_all` 5052, `events_marks` 5062, `events_mine` 5069, `events_followed` 5089, `events_feed` 5095, `push_why` 5103, `events_ahead` 5117, `event_tell` 5147, `events_tell` 5177 |
| 5202–5625 | bringing events in from a page or a sheet (step B2; docs/events.md,… | `events_import_on` 5212, `ev_sheets_key` 5227, `events_sheet_template` 5232, `events_sheet_on` 5233, `events_import_for` 5235, `ev_match_key` 5237, `ev_asked_sum` 5240, `event_link_page` 5244, `ev_page_has_date` 5266, `ev_sheet_fetch` 5275, `ev_sheet_id` 5289, `ev_found_entry` 5294, `ev_found_merge` 5355, `ev_found_mail` 5406, `ev_page_take` 5427, `events_files` 5460, `ev_sheet_read` 5487, `ev_sheet_date` 5538, `ev_sheet_time` 5546, `ev_sheet_kind` 5554, `ev_sheet_why` 5561, `events_sheets_run` 5569, `ev_source_out` 5579, `ev_found_out` 5589, `ev_ask_out` 5597, `event_cancel_row` 5610 |
| 5626–5880 | payments through Stripe, and the Sponsored page (step P7) | `stripe_secret` 5640, `stripe_verify` 5647, `stripe_link_kind` 5663, `stripe_listing` 5670, `stripe_period_end` 5672, `stripe_invoice_sub` 5678, `premium_by_stripe` 5684, `premium_sweep` 5693, `claim_holders` 5703, `premium_billing` 5704, `stripe_tell` 5711, `stripe_apply` 5745, `stripe_hook` 5796, `sponsor_on` 5820, `day_text` 5822, `sponsor_season` 5825, `sponsor_test_kind` 5834, `sponsor_own_season` 5841, `sponsor_paid` 5849, `sponsor_taken_off` 5852, `sponsor_keys` 5855, `sponsor_out` 5869 |
| 5881–6377 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 5889, `ap_github_ready` 5896, `summary_on` 5897, `owner_push` 5904, `publish_watch` 5917, `staging_watch` 5943, `code_watch` 5950, `code_review_run` 5971, `code_review_files` 5979, `code_review_queue` 6004, `sum_plural` 6029, `sum_when` 6030, `owner_summary` 6032, `sign_in` 6221, `http_get` 6258, `google_email` 6271, `edit_key_state` 6296, `edit_key_out` 6331, `year_end` 6336 |
| 6378–8817 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 6383 |
| one more for an event (step B1) | `POST event_hit` 6401 |
| is everything working? | `GET health` 6413 |
| signing in | `POST login_start` 6423, `POST login_finish` 6452, `POST login_google` 6476, `POST email_start` 6487, `POST email_finish` 6514, `GET me` 6549, `GET school_ask` 6557, `POST school_ask` 6563, `POST logout` 6571, `POST logout_all` 6578, `POST set_name` 6586, `POST basics` 6597, `POST phone_save` 6618, `POST hood_save` 6626 |
| following and favorites | `GET marks` 6636, `POST follow` 6643 |
| an event on My kids' calendar (step B3) | `POST event_add` 6666, `POST event_remove` 6677 |
| asks (Phase 14, Part 1) | `POST request_add` 6687, `POST request_stop` 6693, `POST request_answer` 6703 |
| stopping from an email, with no sign-in | `GET stopped` 6722, `POST stop` 6734, `POST unmute` 6769, `POST follow_synced` 6778, `POST follow_clear` 6791, `POST fav` 6797, `POST listed` 6810 |
| co-parents | `POST coparent_invite` 6819, `POST coparent_resend` 6833, `POST coparent_cancel` 6842, `POST coparent_accept` 6848, `POST coparent_end` 6896, `POST delete_account` 6909 |
| payments through Stripe (step P7) | `POST stripe_hook` 6924, `GET sponsored` 6932, `POST sponsored_hit` 6946, `POST premium_free` 6965 |
| directors | `GET claimed` 6982, `GET photo` 7004, `GET extras` 7028 |
| notifications | `GET push_key` 7037, `POST push_on` 7044, `POST push_off` 7062, `POST push_mode` 7072, `POST push_test` 7081, `POST push_run` 7093 |
| reviews (scaling plan, Phase 6) | `POST review_add` 7154, `GET review_check` 7200, `GET told_check` 7218, `GET event_check` 7239, `GET code_check` 7255 |
| a manager's update, read back to them (step M1) | `GET readback_view` 7269, `POST readback_answer` 7277, `GET photo_look` 7311 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 7332, `POST claim_code_finish` 7378 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 7418, `POST mail_out` 7428, `POST mail_sent` 7448, `POST outreach_copy` 7465, `POST ask` 7473 |
| events (step B1; docs/events.md) | `POST event_save` 7512, `POST event_cancel` 7561, `POST event_source` 7575, `POST event_source_check` 7624, `POST event_approve` 7647, `POST event_skip` 7695, `POST event_answer` 7709, `POST extra_save` 7736, `POST extra_drop` 7825, `POST photo_add` 7834, `POST photo_drop` 7881, `GET claims` 7895, `POST spots_hide` 7904, `POST mgr_mail` 7912, `POST claim_add` 7922, `POST claim_drop` 7974, `POST premium_ask` 7984, `POST space_set` 8009, `GET space_answer` 8024, `POST space_answer` 8031 |
| school closings (step P8; docs/closures.md) | `GET closures` 8047, `POST closures_watch` 8054, `POST closure_policy` 8063, `GET closure_answer` 8080, `POST closure_answer` 8091, `POST closure_optin` 8108, `POST closure_test` 8121, `POST edit_add` 8131 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 8154 |
| more of the listing in the manager's own tools (step M2; see "more of the… | `POST listing_more` 8227 |
| a profile | `GET profile` 8242, `GET plan_keys` 8250 |
| the passport | `GET passport` 8277, `POST passport_save` 8281, `POST passport_reset` 8308, `POST school_save` 8327, `POST grades_save` 8337, `POST ages_save` 8350, `POST kids_save` 8364, `POST week_save` 8391, `POST week_delete` 8411, `POST summer_save` 8426, `POST summer_delete` 8437, `POST daysoff_save` 8444, `POST daysoff_delete` 8455, `POST share_one` 8463 |
| groups | `POST group_create` 8508, `POST group_peek` 8526, `POST group_join` 8541, `POST invite_add` 8594, `POST invite_remove` 8617, `POST kid_save` 8628, `POST sync` 8659, `POST kid_delete` 8690, `GET group` 8699, `GET group_who` 8730, `POST group_named` 8743, `POST member_decide` 8752, `POST group_leave` 8776, `POST group_code` 8788, `POST group_rename` 8797, `POST group_delete` 8807 |
