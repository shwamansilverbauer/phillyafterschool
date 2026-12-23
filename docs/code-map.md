# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (9350 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–36 | (top of the file) | `readJson` 20, `STAGING_URL` 36 |
| 37–191 | switches | `switchOn` 121, `ageStep` 139, `gradesToAges` 141, `agesBetween` 142, `notPosted` 156, `typeIcon` 190 |
| 192–263 | site copy | `copyId` 198, `emailId` 204, `isRemoved` 215, `T` 216, `copyNow` 229, `emailCopy` 234, `dropEmpty` 247, `stamp` 255, `sharePagePath` 259, `sharePageStamp` 261 |
| 264–285 | helpers | `esc` 265, `link` 266, `expandGrades` 272, `longDate` 279, `checkedOn` 282, `checkedLine` 283, `telHref` 284 |
| 286–310 | validation | `isUrl` 310 |
| 311–705 | links out to programs | `outUrl` 319, `bareHost` 327, `ownHosts` 329, `howToRead` 415, `flat` 417, `namesSchool` 418, `checkList` 421, `isIso` 515, `okDays` 516, `kindError` 565, `reachMiles` 606, `CAMP_GUIDES` 611, `guideOf` 612 |
| 706–755 | events from listings | — |
| 756–1094 | page shell | `correctionHref` 771, `dayScene` 776, `weekendScene` 807, `summerScene` 840, `street` 866, `getAppDialog` 905, `layout` 929 |
| 1095–1100 | calendar files for registration dates | — |
| 1101–1181 | ↳ days of the week, and days off | `daysText` 1102, `daysLine` 1103, `pickyDays` 1104, `isoAdd` 1105, `weekday` 1106, `dayDate` 1107, `closedDays` 1109, `schoolOff` 1117, `schoolLastDay` 1118, `campsOn` 1121, `nextOff` 1130, `ordinal` 1137, `ordDate` 1138, `offSpan` 1139, `lowerSeason` 1140, `offAsk` 1141, `nextOffBar` 1142, `ymd` 1145, `nextDay` 1146, `shortDate` 1147, `upcomingDates` 1148, `dateKind` 1151, `kindTag` 1153, `calTitle` 1154, `calDetails` 1155, `gcalUrl` 1156, `icsText` 1161, `icsLines` 1162, `icsFile` 1163 |
| 1182–1193 | reviews | `stars` 1183, `allReviewsFor` 1184, `reviewsFor` 1185, `kidReviewsFor` 1186, `gradeWord` 1187, `kidBy` 1189, `monthYear` 1190, `schoolShort` 1191 |
| 1194–1210 | pieces shared by the program card and the program page | `gradeText` 1195, `gradeStrip` 1196, `phoneLink` 1201, `contactHtml` 1202, `registerText` 1203 |
| 1211–1269 | ↳ sign-up dates for someone signed in ("datesNeedAccount"; docs/pages.md… | `dateLocked` 1218, `gatedCls` 1219, `lockLinks` 1221, `datesLock` 1224, `gatedLd` 1233, `withGatedLd` 1234, `datesHtml` 1240, `nextTermHtml` 1244, `average` 1251, `reviewItems` 1252, `reviewsBlock` 1254, `sourceLinks` 1262, `programPath` 1263, `fullName` 1265 |
| 1270–1306 | neighborhoods | `hoodSlug` 1273, `dayLabel` 1275, `daySlug` 1276, `dayPath` 1277, `schoolHoods` 1278, `programHoods` 1279, `hoods` 1281, `hoodPath` 1288, `hoodLinks` 1289, `plural` 1290, `schoolRow` 1293, `haystack` 1303 |
| 1307–1424 | where things are | `coordsOf` 1313, `milesApart` 1320, `placesOf` 1323, `NEAR_HOODS` 1333, `milesFrom` 1377, `milesText` 1378, `kindsOf` 1379, `saysHelp` 1384, `offersHelp` 1385, `costKinds` 1386, `freeOnlyFor` 1390, `schoolRun` 1393, `campOnly` 1398, `clubGrades` 1400, `clubsOfType` 1401, `clubDays` 1403, `clubBrief` 1404, `clubsByType` 1405, `itemAttrs` 1407, `typeTags` 1408, `mini` 1411, `servedLines` 1413, `programRow` 1417 |
| 1425–1593 | one row for every list | `offBreaks` 1433, `campAgeList` 1439, `shapeFor` 1440, `listRow` 1444, `heroGo` 1477, `planLine` 1480, `nearRow` 1491, `nearMap` 1492, `sortedSchools` 1501, `focusOn` 1502, `schoolSelect` 1503, `focusCard` 1504, `filterBar` 1530, `bulb` 1591, `noMatch` 1592 |
| 1594–1629 | program card | `card` 1595 |
| 1630–1632 | a page per program | `listNames` 1631 |
| 1633–1646 | dates by email | `longDay` 1644, `sendOn` 1646 |
| 1647–1681 | ↳ this week at a school | `weekMonday` 1651, `earlyWhat` 1656, `schoolWeek` 1662, `weekLabel` 1678, `thisMonday` 1680 |
| 1682–1992 | ↳ when did each date reach the site? | `phillyDay` 1688, `firstSeen` 1689, `postedOn` 1712, `dayAfter` 1713, `signupItems` 1724, `noteDays` 1738, `mailUrl` 1740, `mailLink` 1742, `leadPart` 1756, `lateAlertItems` 1802, `alertsFeed` 1832, `alertsBox` 1843, `followBox` 1879, `datesBox` 1903, `stopPage` 1906, `alertsPage` 1918, `servedBy` 1942, `servedSummary` 1944, `servedPills` 1953, `programAddress` 1957, `programTitle` 1967, `fold` 1988 |
| 1993–2224 | a program's page | `campOf` 1998, `partsOf` 2000, `runsStrip` 2002, `kindSection` 2003, `offDatesHtml` 2009, `spotItem` 2034, `spotlight` 2036, `programPage` 2045, `programsPage` 2203 |
| 2225–2314 | program types | `KIND_LIST` 2230, `ofKind` 2232, `typeCount` 2233, `liveTypes` 2234, `typeChips` 2235, `kindSections` 2238, `shapedAll` 2245, `typeSections` 2250, `pageNav` 2263, `typesPage` 2264, `typePage` 2274 |
| 2315–2340 | by day of the week | `byDayPage` 2317 |
| 2341–2349 | pages | `forSchool` 2342, `schoolChecked` 2345, `tally` 2346, `clock` 2347, `gradeSpan` 2348 |
| 2350–2400 | the school finder | `streetKey` 2352, `milesBetween` 2353, `finderData` 2358, `finderBox` 2372, `schoolsPage` 2380 |
| 2401–2888 | a page for each school that isn't covered yet | `uncoveredPath` 2410, `nearTo` 2411, `milesPill` 2412, `nearbyFor` 2413, `askPanel` 2425, `uncoveredSchoolPage` 2438, `uncoveredIndexed` 2495, `schoolRequestPage` 2498, `schoolRequestPhp` 2522, `schoolWeekSection` 2534, `schoolPage` 2572, `placeData` 2666, `placeInput` 2667, `heroNames` 2673, `offOption` 2687, `heroSearch` 2688, `homePage` 2713, `neighborhoodsPage` 2791, `neighborhoodPage` 2819 |
| 2889–3497 | terms of use | `termsPage` 2893, `privacyPage` 2989, `supportPage` 3148, `aboutPage` 3176, `suggestPage` 3249, `ideasPage` 3337, `ideasThanksPage` 3376, `thanksPage` 3382, `sendPhp` 3390, `fail` 3397, `field` 3403, `one_line` 3408 |
| 3498–3615 | contact | `contactPage` 3499, `contactThanksPage` 3549, `contactPhp` 3554, `fail` 3561, `field` 3567, `one_line` 3572 |
| 3616 | days off | — |
| 3617–3874 | a page for each day, or break, that school is closed | `fullDay` 3622, `monthDay` 3623, `dayOffPage` 3624, `daysOffBits` 3700, `offFacts` 3730, `headsUpBox` 3737, `dayCampsPage` 3741, `daysOffPage` 3783 |
| 3875–3976 | share groups (accounts, class codes) | `premiumMode` 3880, `REQUESTS` 3888, `REQUEST_RULES` 3895, `CLOSURES` 3906, `clDistrict` 3914, `clSchools` 3917, `clOff` 3918, `closuresConf` 3919, `closuresPhp` 3920, `PM_PRICE` 3929, `PM_PAY` 3939, `STRIPE_CONF` 3954 |
| 3977–4035 | what each planner looks like, for someone who hasn't signed in | `planExample` 3982 |
| 4036–4250 | the planners, for someone who hasn't signed in | `showIcon` 4057, `miniArt` 4079, `heroCta` 4081, `showExample` 4084, `planShow` 4183, `groupsAttrs` 4250 |
| 4251–4275 | directors | `baseDomain` 4257, `claimMode` 4259 |
| 4276–4625 | events from listings | `EVENTS_SHEET` 4286, `listingFrameHead` 4303, `EVENT_RULES` 4306, `eventPath` 4312, `eventHost` 4315, `stagingEvents` 4324, `eventOrder` 4334, `eventsOf` 4338, `evClock` 4343, `evTime` 4344, `evDay` 4345, `evWhen` 4346, `evWhere` 4347, `evPrice` 4348, `evFactsSum` 4351, `evAges` 4354, `evOffset` 4363, `evIso` 4364, `evUtc` 4365, `evEndUtc` 4366, `evDetails` 4367, `eventGcal` 4368, `eventIcsPath` 4369, `eventIcs` 4370, `evData` 4382, `evGone` 4383, `eventRow` 4385, `eventShape` 4395, `eventsSection` 4398, `eventLine` 4406, `hoodEvents` 4408, `eventPage` 4422, `bulletinPage` 4479, `builtEvents` 4509, `EVENTS_CONF` 4510, `daysSince` 4518, `staleTold` 4519, `asksFor` 4520, `programTile` 4526, `claimListings` 4532, `lookWhat` 4536, `lookFacts` 4537, `claimListingsBare` 4541, `moreFields` 4552, `campMoreFields` 4559, `moreDates` 4560, `listingFields` 4563, `notPostedWords` 4572, `listingTools` 4573, `photoSlot` 4582, `premiumSlot` 4585, `closureWords` 4590, `closureSlot` 4591, `closureStrip` 4594, `spaceSlot` 4596, `askSlot` 4601, `askRowSlot` 4609, `claimedMark` 4616, `jumpNav` 4618, `accountHoods` 4620, `groupsScript` 4625 |
| 4626–4880 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4630, `artChip` 4632, `artBox` 4633, `artKid` 4635, `artYearRibbon` 4638, `artPencil` 4648, `artListingKept` 4650, `artStar` 4686, `artBulb` 4687, `artPin` 4688, `artCloudQ` 4689, `artRow` 4691, `accountArt` 4694, `accountPage` 4776, `profilePage` 4861, `movedPage` 4873 |
| 4881–6432 | for the people who manage a program | `CLAIM_GETS` 4883, `CLAIM_GETS_ALL` 4884, `claimDemo` 4892, `directorsPage` 4932, `premiumPage` 5013, `claimWhyOptions` 5159, `claimWords` 5160, `editClaimsPhp` 5190, `cl_pager` 5361, `tell` 5409, `groupsInfo` 5765, `joinPage` 5770, `groupPage` 5789, `groupsApiPhp` 5801, `queuePhp` 5823, `mailPhp` 5826, `readbackPhp` 5830, `contentPhp` 5849, `eventsPhp` 5852, `MODERATION` 5855, `emailHidden` 5870, `phpCopy` 5879, `phpCallArgs` 5913, `checkSendIds` 5937, `boardPage` 5942, `rvNames` 6155, `reviewPage` 6156, `reviewPolicyPage` 6243, `reviewThanksPage` 6289, `reviewNoScriptPhp` 6301, `reviewPhp` 6311, `fail` 6323, `field` 6329, `one_line` 6334 |
| 6433–6553 | sending mail | `pas_mail_key` 6439, `pas_mail_via` 6447, `pas_mail_note` 6449, `pas_mail_state` 6462, `pas_mail_week` 6467, `pas_mail_kind` 6475, `pas_postmark` 6478, `pas_mail_via` 6507, `pas_mail_note` 6508, `pas_mail_state` 6509, `pas_mail_week` 6510, `pas_mail_kind` 6511, `pas_postmark` 6512, `mailerPhp` 6514, `apiFunctionsPhp` 6520, `apiConstsPhp` 6534, `sentCountPhp` 6545 |
| 6554–6606 | a staging copy's server code (step S1 of the master plan;… | `STAGING_PARTS` 6558, `stagingPart` 6572, `stagingSwap` 6575, `stagingFile` 6596 |
| 6607–6831 | edit mode | `teamGroups` 6683, `editAuthPhp` 6688, `edit_key` 6693, `edit_db` 6709, `edit_account` 6737, `edit_admin` 6760, `edit_row_can` 6768, `edit_editor` 6777, `edit_signed_in` 6794, `edit_owner` 6798, `edit_can` 6802, `edit_can_any` 6810, `edit_pages` 6817, `edit_open` 6825 |
| 6832–7384 | the admin's own frame (step A10 of the master plan; docs/setup.md, "Site… | `adminFramePhp` 6839, `admin_groups` 6843, `admin_counts` 6851, `admin_side` 6880, `adminLayout` 6903, `editSignInPage` 6955, `editIndexPhp` 6969, `editStatsPhp` 6992, `editRequestsPhp` 7131, `editEmails` 7212, `emailTestLines` 7214, `editEmailsPage` 7215, `editEmailsPhp` 7228, `email_test_allowed` 7243, `email_test_send` 7255, `editSentPhp` 7292, `editPage` 7310, `editPhp` 7369, `ghPhp` 7383 |
| 7385–7461 | the research runs' queue | `editQueuePhp` 7386 |
| 7462–7579 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 7468, `editAutopilotPage` 7471, `editNeedsPhp` 7492, `editClosuresPhp` 7496, `editAutopilotPhp` 7501, `switchesConfig` 7504, `editSwitchesPhp` 7512, `editHomePhp` 7513, `homeSearchConfig` 7516, `hoodNameOf` 7527, `teamListings` 7529, `listingsPhp` 7549, `editListingsPhp` 7553, `editPeoplePhp` 7572 |
| 7580–7613 | summer camps | `OUTSIDE_AREA` 7602, `campAreas` 7603, `travelLine` 7606, `vouchLine` 7612, `seasonPill` 7613 |
| 7614–7680 | summer schedule | `lowCost` 7628, `utcDay` 7636, `plusDays` 7637, `mondayOf` 7638, `campWeeks` 7639, `summerPlan` 7666 |
| 7681–7686 | my kids' calendar | — |
| 7687–8103 | Kids' Playground | `mapHood` 7709, `HOOD_AREA` 7769, `mapArea` 7781, `mapAreas` 7782, `surpriseHoods` 7799, `kidsStar` 7836, `kidsDot` 7837, `kidsIcon` 7928, `bingoCard` 7937, `actHits` 7994, `kidsData` 8008, `kidsDataV` 8041, `kidsShowcase` 8046, `kidsHow` 8074, `kidsPage` 8085 |
| 8104–8222 | Account Features | `FEATS` 8108, `featArt` 8111, `featPage` 8143 |
| 8223–8649 | the planners in one place | `schedulesPage` 8225, `todoPage` 8293, `calendarPage` 8346, `summerSchedulePage` 8478, `summerWeeksPage` 8598 |
| 8650–8892 | a page per summer camp | `campPath` 8652, `campLink` 8654, `campAsListing` 8656, `campAges` 8657, `campPrice` 8658, `campHoursShort` 8659, `campWeeksShort` 8660, `summerBlock` 8664, `campPage` 8704, `campMovedPage` 8766, `summerCampsPage` 8780, `sponsoredPage` 8831, `freeCampsPage` 8860 |
| 8893–8931 | school closings (step P8 of the master plan; docs/closures.md) | `closuresPage` 8900, `closuresAnswerPage` 8924 |
| 8932–9010 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 8939, `followMini` 8945, `datesPage` 8951 |
| 9011–9046 | weekend classes | `weekendAreas` 9016, `weekendByArea` 9017, `weekendRow` 9018, `weekendPage` 9023 |
| 9047–9139 | all programs | `allProgramsPage` 9052, `notFoundPage` 9130 |
| 9140–9350 | write | `write` 9142 |

## src/server/groups-api.php (7943 lines)

The accounts API. `build.mjs` writes it into the site as `groups/api.php`, with its settings filled in. Functions
first, then the 121 routes, which live in one `switch` on the method and action.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–89 | (top of the file) | `out` 84, `fail` 85, `b64` 86, `h` 87, `now` 88 |
| 90–352 | where things are kept | `data_dir` 91, `secret` 96, `db` 110, `seal_existing` 304, `q` 320, `row` 321, `val` 322, `bump` 324, `tidy` 329 |
| 353–395 | a copy of the database, once a day | `today_ny` 359, `backup_dir` 360, `last_backup` 361, `backup` 366 |
| 396–524 | a copy off the host, once a day | `offsite_repo` 408, `offsite_token` 409, `offsite_gh` 414, `offsite_key` 427, `offsite_seal` 428, `offsite_open` 433, `offsite_counts` 441, `offsite_state` 451, `offsite_photos_left` 457, `offsite_fail` 465, `offsite_run` 466 |
| 525–531 | slowing down guessing and floods | `who` 526, `too_many` 527, `note` 530 |
| 532–576 | the request | `str` 557, `first_name` 563, `person_name` 568, `group_name` 572 |
| 577–606 | who is signed in | `set_session_cookie` 578, `session_ends` 582, `current_user` 585, `need_user` 601 |
| 607–670 | email | `send_mail` 615, `t` 645, `paras` 652, `email_html` 657 |
| 671–691 | group codes | `new_code` 672, `tidy_code` 678, `code_mac` 679, `code_seal` 680, `code_open` 685 |
| 692–717 | what is kept about a child is encrypted in the file | `seal_key` 700, `seal` 701, `unseal` 708, `by_name` 716 |
| 718–746 | a child's week | `programs` 719, `schools` 732, `school_names` 733, `hoods` 742 |
| 747–770 | a phone number for texts | `phone_clean` 751, `phone_show` 756, `phone_set` 760 |
| 771–1034 | following and favorites | `mark_name` 775, `stop_code` 786, `stop_hash` 791, `stop_mark` 792, `muted` 798, `follow_kinds` 801, `only_mark` 808, `follow_on` 812, `follow_off` 826, `follow_off_all` 832, `fav_on` 836, `marks_out` 844, `clean_week` 859, `week_from_full` 879, `week_kid` 893, `week_count` 898, `week_follow` 900, `week_shares` 908, `clean_week_full` 919, `week_out` 944, `grade_list` 947, `kids_list` 949, `clean_summer` 960, `summer_out` 988, `clean_daysoff` 1001, `daysoff_out` 1024 |
| 1035–1319 | the passport | `school_year` 1057, `passport_key` 1062, `passport_clean` 1063, `passport_kid` 1121, `passport_row` 1127, `passport_data` 1133, `passport_suggest` 1139, `passport_out` 1193, `program_pins` 1205, `passport_favs` 1219, `profile_out` 1225, `closures_mine` 1232, `kid_out` 1233, `membership` 1237, `invited` 1243, `not_invited` 1246, `invite_out` 1249, `send_invite` 1256, `invite_one` 1289, `need_owner` 1301, `my_groups` 1306, `ready` 1318 |
| 1320–1440 | co-parents | `home_id` 1329, `household` 1330, `in_list` 1336, `home_user` 1337, `named` 1342, `coparent_out` 1344, `send_coparent_invite` 1363, `me_out` 1381, `has_family` 1396, `is_admin` 1404, `team_pages` 1413, `role_of` 1437 |
| 1441–1474 | directors | `listings` 1445, `base_domain` 1450, `email_domain` 1455, `stats_of` 1460 |
| 1475–1689 | notifications on a phone or computer (web push) | `meta_get` 1480, `meta_set` 1481, `b64u_dec` 1482, `ec_point` 1486, `vapid` 1490, `push_endpoint_ok` 1510, `push_state` 1520, `push_send` 1526, `push_to_user` 1568, `push_feed` 1579, `push_due` 1587, `push_note` 1620, `push_ahead` 1639, `alerts_tally` 1654, `push_run` 1662 |
| 1690–1891 | premium listings | `premium_mode` 1694, `is_premium` 1699, `events_on` 1709, `events_rules` 1710, `events_limit` 1711, `events_used` 1719, `holds` 1724, `premium_shows` 1728, `photos_public` 1733, `photos_of` 1738, `social_url` 1747, `post_url` 1762, `extra_live` 1767, `extras_out` 1774, `stats_more` 1787, `premium_out` 1805, `claim_out` 1825, `space_of` 1883, `photo_live` 1888, `photo_file` 1891 |
| 1892–2008 | a manager's own fields | `manager_fields_mode` 1907, `claim_by_domain` 1909, `lf_time` 1914, `lf_day_names` 1919, `told_sum` 1928, `lf_apply` 1935, `repo_json` 1942, `lf_publish` 1949, `my_claims` 2004 |
| 2009–2301 | more of the listing in the manager's own tools (step M2) | `more_fields_on` 2020, `lf_mins` 2024, `lf_clock` 2026, `lf_span` 2034, `lf_md` 2042, `lf_join` 2043, `lf_monday` 2044, `lf_session` 2047, `lf_weeks_line` 2054, `more_district_days` 2059, `lf_link_opens` 2071, `more_old` 2091, `more_part` 2104, `more_send` 2272 |
| 2302–2494 | a manager's written update, read back to them (step M1) | `readback_on` 2311, `readback_days` 2312, `readback_runs` 2313, `readback_ctx` 2315, `readback_state` 2320, `readback_says` 2333, `readback_files` 2338, `readback_take` 2364, `readback_tell_owner` 2392, `readback_token` 2404, `readback_check` 2406, `readback_mail` 2413, `readback_sweep` 2446, `readback_confirm` 2460, `readback_fix` 2482, `readback_out` 2490 |
| 2495–2531 | asking for a school that isn't covered yet | `school_ask_on` 2499, `tell_owner` 2526 |
| 2532–2718 | asks | `request_on` 2548, `request_rule` 2556, `request_serves` 2564, `request_home` 2570, `request_days` 2575, `request_answer_of` 2580, `request_view` 2586, `request_make` 2600, `requests_out` 2625, `requests_for_listing` 2634, `requests_tell` 2658, `requests_run` 2694 |
| 2719–3004 | school closings and surprise early dismissals (step P8; docs/closures.md) | `closures_cfg` 2729, `closures_now` 2737, `closures_watch_on` 2738, `closures_families_on` 2739, `closures_school_ok` 2741, `closures_event_out` 2745, `closures_live` 2750, `closures_policy_of` 2752, `closures_programs` 2757, `closures_token` 2767, `closures_check` 2768, `closures_how` 2779, `closures_publish` 2786, `closures_watch` 2813, `closures_send` 2873, `closures_words` 2932, `closures_mail_parent` 2938, `closures_mail_roll` 2954, `closures_mail_fix` 2980, `closures_out` 2991 |
| 3005–3253 | emails to the people who run a listing | `listing_url` 3012, `listing_plain` 3013, `mgr_holders` 3015, `mgr_send` 3026, `mgr_next` 3048, `mgr_asks` 3059, `listing_page_on` 3064, `listing_look` 3069, `mgr_prompt` 3079, `mgr_plural` 3103, `mgr_numbers` 3105, `mgr_run` 3119 |
| 3254–3315 | a new account | `owner_note_mode` 3261, `signup_note` 3268, `signup_named` 3280, `signup_catchup` 3287, `signup_digest` 3296 |
| 3316–3683 | the private queue (scaling plan, Phase 2) | `ops_repo` 3344, `queue_ctx` 3345, `queue_run` 3355, `queue_outcomes` 3375, `queue_apply` 3408, `review_after_outcome` 3450, `queue_settle_proposal` 3456, `queue_merges` 3465, `queue_tell` 3497, `queue_reply` 3517, `answer_copies_on` 3530, `answer_copy` 3531, `queue_missing_words` 3550, `queue_reply_parts` 3559 |
| 3684–3957 | the mailbox (scaling plan, Phase 5) | `people_mail` 3698, `outreach_mode` 3705, `mail_key` 3713, `mail_shared_key` 3715, `mail_auth` 3724, `mail_id_str` 3732, `mail_text_in` 3734, `mail_first_name` 3740, `mail_store` 3743, `mail_draft` 3797, `mail_after_outcome` 3814, `mail_answer` 3825, `mail_answer_text` 3834, `mail_beat` 3878, `mail_state` 3899, `outreach_copy` 3913 |
| 3958–4074 | reviews and what managers add (scaling plan, Phase 6) | `mod_cfg` 3964, `mod_private` 3965, `review_fresh_mode` 3968, `listing_names` 3973, `content_mode` 3976, `claim_code_on` 3983, `mask_email` 3989, `content_decisions` 3994, `content_apply` 4024, `content_publish` 4054 |
| 4075–4307 | events from listings (step B1 of the master plan; docs/events.md) | `event_rule_words` 4083, `event_hold_words` 4102, `event_built` 4108, `event_state_words` 4110, `event_live_by` 4130, `events_out` 4146, `event_geocode` 4179, `event_from_form` 4201, `event_slug` 4283, `event_pass` 4289, `event_apply` 4297 |
| 4308–4451 | ↳ the pull requests | `event_pull_state` 4310, `event_pull_merged` 4319, `event_pull_closed` 4323, `event_pull_drop` 4327, `events_publish` 4336, `event_queue_item` 4398, `event_clean` 4406, `events_changed` 4417, `events_run` 4434 |
| 4452–4875 | bringing events in from a page or a sheet (step B2; docs/events.md,… | `events_import_on` 4462, `ev_sheets_key` 4477, `events_sheet_template` 4482, `events_sheet_on` 4483, `events_import_for` 4485, `ev_match_key` 4487, `ev_asked_sum` 4490, `event_link_page` 4494, `ev_page_has_date` 4516, `ev_sheet_fetch` 4525, `ev_sheet_id` 4539, `ev_found_entry` 4544, `ev_found_merge` 4605, `ev_found_mail` 4656, `ev_page_take` 4677, `events_files` 4710, `ev_sheet_read` 4737, `ev_sheet_date` 4788, `ev_sheet_time` 4796, `ev_sheet_kind` 4804, `ev_sheet_why` 4811, `events_sheets_run` 4819, `ev_source_out` 4829, `ev_found_out` 4839, `ev_ask_out` 4847, `event_cancel_row` 4860 |
| 4876–5130 | payments through Stripe, and the Sponsored page (step P7) | `stripe_secret` 4890, `stripe_verify` 4897, `stripe_link_kind` 4913, `stripe_listing` 4920, `stripe_period_end` 4922, `stripe_invoice_sub` 4928, `premium_by_stripe` 4934, `premium_sweep` 4943, `claim_holders` 4953, `premium_billing` 4954, `stripe_tell` 4961, `stripe_apply` 4995, `stripe_hook` 5046, `sponsor_on` 5070, `day_text` 5072, `sponsor_season` 5075, `sponsor_test_kind` 5084, `sponsor_own_season` 5091, `sponsor_paid` 5099, `sponsor_taken_off` 5102, `sponsor_keys` 5105, `sponsor_out` 5119 |
| 5131–5609 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 5139, `ap_github_ready` 5146, `summary_on` 5147, `owner_push` 5154, `publish_watch` 5167, `staging_watch` 5193, `code_watch` 5200, `code_review_run` 5221, `code_review_files` 5229, `code_review_queue` 5254, `sum_plural` 5279, `sum_when` 5280, `owner_summary` 5282, `sign_in` 5466, `http_get` 5499, `google_email` 5512, `edit_key_state` 5537, `edit_key_out` 5572, `year_end` 5577 |
| 5610–7943 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 5615 |
| one more for an event (step B1) | `POST event_hit` 5633 |
| is everything working? | `GET health` 5645 |
| signing in | `POST login_start` 5655, `POST login_finish` 5684, `POST login_google` 5708, `POST email_start` 5719, `POST email_finish` 5746, `GET me` 5781, `GET school_ask` 5789, `POST school_ask` 5795, `POST logout` 5803, `POST logout_all` 5810, `POST set_name` 5818, `POST basics` 5829, `POST phone_save` 5850, `POST hood_save` 5858 |
| following and favorites | `GET marks` 5868, `POST follow` 5875 |
| asks (Phase 14, Part 1) | `POST request_add` 5889, `POST request_stop` 5895, `POST request_answer` 5904 |
| stopping from an email, with no sign-in | `GET stopped` 5923, `POST stop` 5935, `POST unmute` 5966, `POST follow_synced` 5975, `POST follow_clear` 5988, `POST fav` 5994, `POST listed` 6007 |
| co-parents | `POST coparent_invite` 6016, `POST coparent_resend` 6030, `POST coparent_cancel` 6039, `POST coparent_accept` 6045, `POST coparent_end` 6091, `POST delete_account` 6104 |
| payments through Stripe (step P7) | `POST stripe_hook` 6119, `GET sponsored` 6127, `POST sponsored_hit` 6141, `POST premium_free` 6160 |
| directors | `GET claimed` 6177, `GET photo` 6199, `GET extras` 6223 |
| notifications | `GET push_key` 6232, `POST push_on` 6239, `POST push_off` 6257, `POST push_mode` 6267, `POST push_test` 6276, `POST push_run` 6288 |
| reviews (scaling plan, Phase 6) | `POST review_add` 6345, `GET review_check` 6391, `GET told_check` 6409, `GET event_check` 6430, `GET code_check` 6446 |
| a manager's update, read back to them (step M1) | `GET readback_view` 6460, `POST readback_answer` 6468, `GET photo_look` 6502 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 6523, `POST claim_code_finish` 6569 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 6609, `POST mail_out` 6619, `POST mail_sent` 6639, `POST outreach_copy` 6656, `POST ask` 6664 |
| events (step B1; docs/events.md) | `POST event_save` 6703, `POST event_cancel` 6752, `POST event_source` 6766, `POST event_source_check` 6815, `POST event_approve` 6838, `POST event_skip` 6886, `POST event_answer` 6900, `POST extra_save` 6927, `POST extra_drop` 7016, `POST photo_add` 7025, `POST photo_drop` 7072, `GET claims` 7086, `POST spots_hide` 7095, `POST mgr_mail` 7103, `POST claim_add` 7113, `POST claim_drop` 7165, `POST premium_ask` 7175, `POST space_set` 7200 |
| school closings (step P8; docs/closures.md) | `GET closures` 7218, `POST closures_watch` 7225, `POST closure_policy` 7234, `GET closure_answer` 7251, `POST closure_answer` 7262, `POST closure_optin` 7279, `POST closure_test` 7292, `POST edit_add` 7302 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 7325 |
| more of the listing in the manager's own tools (step M2; see "more of the… | `POST listing_more` 7398 |
| a profile | `GET profile` 7414, `GET plan_keys` 7422 |
| the passport | `GET passport` 7449, `POST passport_save` 7453, `POST passport_reset` 7480, `POST school_save` 7499, `POST grades_save` 7509, `POST ages_save` 7522, `POST kids_save` 7536, `POST week_save` 7563, `POST week_delete` 7582, `POST summer_save` 7597, `POST summer_delete` 7607, `POST daysoff_save` 7614, `POST daysoff_delete` 7624, `POST share_one` 7632 |
| groups | `POST group_create` 7677, `POST group_peek` 7695, `POST group_join` 7708, `POST invite_add` 7754, `POST invite_remove` 7777, `POST kid_save` 7788, `POST sync` 7818, `POST kid_delete` 7846, `GET group` 7854, `POST member_decide` 7880, `POST group_leave` 7903, `POST group_code` 7914, `POST group_rename` 7923, `POST group_delete` 7933 |
