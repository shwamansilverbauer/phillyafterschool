# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (9255 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–36 | (top of the file) | `readJson` 20, `STAGING_URL` 36 |
| 37–185 | switches | `switchOn` 115, `ageStep` 133, `gradesToAges` 135, `agesBetween` 136, `notPosted` 150, `typeIcon` 184 |
| 186–257 | site copy | `copyId` 192, `emailId` 198, `isRemoved` 209, `T` 210, `copyNow` 223, `emailCopy` 228, `dropEmpty` 241, `stamp` 249, `sharePagePath` 253, `sharePageStamp` 255 |
| 258–279 | helpers | `esc` 259, `link` 260, `expandGrades` 266, `longDate` 273, `checkedOn` 276, `checkedLine` 277, `telHref` 278 |
| 280–304 | validation | `isUrl` 304 |
| 305–699 | links out to programs | `outUrl` 313, `bareHost` 321, `ownHosts` 323, `howToRead` 409, `flat` 411, `namesSchool` 412, `checkList` 415, `isIso` 509, `okDays` 510, `kindError` 559, `reachMiles` 600, `CAMP_GUIDES` 605, `guideOf` 606 |
| 700–749 | events from listings | — |
| 750–1088 | page shell | `correctionHref` 765, `dayScene` 770, `weekendScene` 801, `summerScene` 834, `street` 860, `getAppDialog` 899, `layout` 923 |
| 1089–1094 | calendar files for registration dates | — |
| 1095–1175 | ↳ days of the week, and days off | `daysText` 1096, `daysLine` 1097, `pickyDays` 1098, `isoAdd` 1099, `weekday` 1100, `dayDate` 1101, `closedDays` 1103, `schoolOff` 1111, `schoolLastDay` 1112, `campsOn` 1115, `nextOff` 1124, `ordinal` 1131, `ordDate` 1132, `offSpan` 1133, `lowerSeason` 1134, `offAsk` 1135, `nextOffBar` 1136, `ymd` 1139, `nextDay` 1140, `shortDate` 1141, `upcomingDates` 1142, `dateKind` 1145, `kindTag` 1147, `calTitle` 1148, `calDetails` 1149, `gcalUrl` 1150, `icsText` 1155, `icsLines` 1156, `icsFile` 1157 |
| 1176–1187 | reviews | `stars` 1177, `allReviewsFor` 1178, `reviewsFor` 1179, `kidReviewsFor` 1180, `gradeWord` 1181, `kidBy` 1183, `monthYear` 1184, `schoolShort` 1185 |
| 1188–1204 | pieces shared by the program card and the program page | `gradeText` 1189, `gradeStrip` 1190, `phoneLink` 1195, `contactHtml` 1196, `registerText` 1197 |
| 1205–1263 | ↳ sign-up dates for someone signed in ("datesNeedAccount"; docs/pages.md… | `dateLocked` 1212, `gatedCls` 1213, `lockLinks` 1215, `datesLock` 1218, `gatedLd` 1227, `withGatedLd` 1228, `datesHtml` 1234, `nextTermHtml` 1238, `average` 1245, `reviewItems` 1246, `reviewsBlock` 1248, `sourceLinks` 1256, `programPath` 1257, `fullName` 1259 |
| 1264–1300 | neighborhoods | `hoodSlug` 1267, `dayLabel` 1269, `daySlug` 1270, `dayPath` 1271, `schoolHoods` 1272, `programHoods` 1273, `hoods` 1275, `hoodPath` 1282, `hoodLinks` 1283, `plural` 1284, `schoolRow` 1287, `haystack` 1297 |
| 1301–1418 | where things are | `coordsOf` 1307, `milesApart` 1314, `placesOf` 1317, `NEAR_HOODS` 1327, `milesFrom` 1371, `milesText` 1372, `kindsOf` 1373, `saysHelp` 1378, `offersHelp` 1379, `costKinds` 1380, `freeOnlyFor` 1384, `schoolRun` 1387, `campOnly` 1392, `clubGrades` 1394, `clubsOfType` 1395, `clubDays` 1397, `clubBrief` 1398, `clubsByType` 1399, `itemAttrs` 1401, `typeTags` 1402, `mini` 1405, `servedLines` 1407, `programRow` 1411 |
| 1419–1587 | one row for every list | `offBreaks` 1427, `campAgeList` 1433, `shapeFor` 1434, `listRow` 1438, `heroGo` 1471, `planLine` 1474, `nearRow` 1485, `nearMap` 1486, `sortedSchools` 1495, `focusOn` 1496, `schoolSelect` 1497, `focusCard` 1498, `filterBar` 1524, `bulb` 1585, `noMatch` 1586 |
| 1588–1623 | program card | `card` 1589 |
| 1624–1626 | a page per program | `listNames` 1625 |
| 1627–1640 | dates by email | `longDay` 1638, `sendOn` 1640 |
| 1641–1675 | ↳ this week at a school | `weekMonday` 1645, `earlyWhat` 1650, `schoolWeek` 1656, `weekLabel` 1672, `thisMonday` 1674 |
| 1676–1986 | ↳ when did each date reach the site? | `phillyDay` 1682, `firstSeen` 1683, `postedOn` 1706, `dayAfter` 1707, `signupItems` 1718, `noteDays` 1732, `mailUrl` 1734, `mailLink` 1736, `leadPart` 1750, `lateAlertItems` 1796, `alertsFeed` 1826, `alertsBox` 1837, `followBox` 1873, `datesBox` 1897, `stopPage` 1900, `alertsPage` 1912, `servedBy` 1936, `servedSummary` 1938, `servedPills` 1947, `programAddress` 1951, `programTitle` 1961, `fold` 1982 |
| 1987–2218 | a program's page | `campOf` 1992, `partsOf` 1994, `runsStrip` 1996, `kindSection` 1997, `offDatesHtml` 2003, `spotItem` 2028, `spotlight` 2030, `programPage` 2039, `programsPage` 2197 |
| 2219–2308 | program types | `KIND_LIST` 2224, `ofKind` 2226, `typeCount` 2227, `liveTypes` 2228, `typeChips` 2229, `kindSections` 2232, `shapedAll` 2239, `typeSections` 2244, `pageNav` 2257, `typesPage` 2258, `typePage` 2268 |
| 2309–2334 | by day of the week | `byDayPage` 2311 |
| 2335–2343 | pages | `forSchool` 2336, `schoolChecked` 2339, `tally` 2340, `clock` 2341, `gradeSpan` 2342 |
| 2344–2394 | the school finder | `streetKey` 2346, `milesBetween` 2347, `finderData` 2352, `finderBox` 2366, `schoolsPage` 2374 |
| 2395–2882 | a page for each school that isn't covered yet | `uncoveredPath` 2404, `nearTo` 2405, `milesPill` 2406, `nearbyFor` 2407, `askPanel` 2419, `uncoveredSchoolPage` 2432, `uncoveredIndexed` 2489, `schoolRequestPage` 2492, `schoolRequestPhp` 2516, `schoolWeekSection` 2528, `schoolPage` 2566, `placeData` 2660, `placeInput` 2661, `heroNames` 2667, `offOption` 2681, `heroSearch` 2682, `homePage` 2707, `neighborhoodsPage` 2785, `neighborhoodPage` 2813 |
| 2883–3491 | terms of use | `termsPage` 2887, `privacyPage` 2983, `supportPage` 3142, `aboutPage` 3170, `suggestPage` 3243, `ideasPage` 3331, `ideasThanksPage` 3370, `thanksPage` 3376, `sendPhp` 3384, `fail` 3391, `field` 3397, `one_line` 3402 |
| 3492–3609 | contact | `contactPage` 3493, `contactThanksPage` 3543, `contactPhp` 3548, `fail` 3555, `field` 3561, `one_line` 3566 |
| 3610 | days off | — |
| 3611–3868 | a page for each day, or break, that school is closed | `fullDay` 3616, `monthDay` 3617, `dayOffPage` 3618, `daysOffBits` 3694, `offFacts` 3724, `headsUpBox` 3731, `dayCampsPage` 3735, `daysOffPage` 3777 |
| 3869–3970 | share groups (accounts, class codes) | `premiumMode` 3874, `REQUESTS` 3882, `REQUEST_RULES` 3889, `CLOSURES` 3900, `clDistrict` 3908, `clSchools` 3911, `clOff` 3912, `closuresConf` 3913, `closuresPhp` 3914, `PM_PRICE` 3923, `PM_PAY` 3933, `STRIPE_CONF` 3948 |
| 3971–4029 | what each planner looks like, for someone who hasn't signed in | `planExample` 3976 |
| 4030–4244 | the planners, for someone who hasn't signed in | `showIcon` 4051, `miniArt` 4073, `heroCta` 4075, `showExample` 4078, `planShow` 4177, `groupsAttrs` 4244 |
| 4245–4269 | directors | `baseDomain` 4251, `claimMode` 4253 |
| 4270–4609 | events from listings | `EVENTS_SHEET` 4280, `EVENT_RULES` 4290, `eventPath` 4296, `eventHost` 4299, `stagingEvents` 4308, `eventOrder` 4318, `eventsOf` 4322, `evClock` 4327, `evTime` 4328, `evDay` 4329, `evWhen` 4330, `evWhere` 4331, `evPrice` 4332, `evFactsSum` 4335, `evAges` 4338, `evOffset` 4347, `evIso` 4348, `evUtc` 4349, `evEndUtc` 4350, `evDetails` 4351, `eventGcal` 4352, `eventIcsPath` 4353, `eventIcs` 4354, `evData` 4366, `evGone` 4367, `eventRow` 4369, `eventShape` 4379, `eventsSection` 4382, `eventLine` 4390, `hoodEvents` 4392, `eventPage` 4406, `bulletinPage` 4463, `builtEvents` 4493, `EVENTS_CONF` 4494, `daysSince` 4502, `staleTold` 4503, `asksFor` 4504, `programTile` 4510, `claimListings` 4516, `lookWhat` 4520, `lookFacts` 4521, `claimListingsBare` 4525, `moreFields` 4536, `campMoreFields` 4543, `moreDates` 4544, `listingFields` 4547, `notPostedWords` 4556, `listingTools` 4557, `photoSlot` 4566, `premiumSlot` 4569, `closureWords` 4574, `closureSlot` 4575, `closureStrip` 4578, `spaceSlot` 4580, `askSlot` 4585, `askRowSlot` 4593, `claimedMark` 4600, `jumpNav` 4602, `accountHoods` 4604, `groupsScript` 4609 |
| 4610–4864 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4614, `artChip` 4616, `artBox` 4617, `artKid` 4619, `artYearRibbon` 4622, `artPencil` 4632, `artListingKept` 4634, `artStar` 4670, `artBulb` 4671, `artPin` 4672, `artCloudQ` 4673, `artRow` 4675, `accountArt` 4678, `accountPage` 4760, `profilePage` 4845, `movedPage` 4857 |
| 4865–6410 | for the people who manage a program | `CLAIM_GETS` 4867, `CLAIM_GETS_ALL` 4868, `claimDemo` 4876, `directorsPage` 4916, `premiumPage` 4997, `claimWhyOptions` 5143, `claimWords` 5144, `editClaimsPhp` 5174, `cl_pager` 5341, `tell` 5389, `groupsInfo` 5743, `joinPage` 5748, `groupPage` 5767, `groupsApiPhp` 5779, `queuePhp` 5801, `mailPhp` 5804, `readbackPhp` 5808, `contentPhp` 5827, `eventsPhp` 5830, `MODERATION` 5833, `emailHidden` 5848, `phpCopy` 5857, `phpCallArgs` 5891, `checkSendIds` 5915, `boardPage` 5920, `rvNames` 6133, `reviewPage` 6134, `reviewPolicyPage` 6221, `reviewThanksPage` 6267, `reviewNoScriptPhp` 6279, `reviewPhp` 6289, `fail` 6301, `field` 6307, `one_line` 6312 |
| 6411–6520 | sending mail | `pas_mail_key` 6417, `pas_mail_via` 6425, `pas_mail_note` 6427, `pas_mail_state` 6440, `pas_mail_week` 6445, `pas_mail_kind` 6453, `pas_postmark` 6456, `pas_mail_via` 6485, `pas_mail_note` 6486, `pas_mail_state` 6487, `pas_mail_week` 6488, `pas_mail_kind` 6489, `pas_postmark` 6490, `mailerPhp` 6492, `apiFunctionsPhp` 6498, `sentCountPhp` 6512 |
| 6521–6573 | a staging copy's server code (step S1 of the master plan;… | `STAGING_PARTS` 6525, `stagingPart` 6539, `stagingSwap` 6542, `stagingFile` 6563 |
| 6574–6797 | edit mode | `teamGroups` 6649, `editAuthPhp` 6654, `edit_key` 6659, `edit_db` 6675, `edit_account` 6703, `edit_admin` 6726, `edit_row_can` 6734, `edit_editor` 6743, `edit_signed_in` 6760, `edit_owner` 6764, `edit_can` 6768, `edit_can_any` 6776, `edit_pages` 6783, `edit_open` 6791 |
| 6798–7347 | the admin's own frame (step A10 of the master plan; docs/setup.md, "Site… | `adminFramePhp` 6805, `admin_groups` 6809, `admin_counts` 6817, `admin_side` 6844, `adminLayout` 6867, `editSignInPage` 6918, `editIndexPhp` 6932, `editStatsPhp` 6955, `editRequestsPhp` 7094, `editEmails` 7175, `emailTestLines` 7177, `editEmailsPage` 7178, `editEmailsPhp` 7191, `email_test_allowed` 7206, `email_test_send` 7218, `editSentPhp` 7255, `editPage` 7273, `editPhp` 7332, `ghPhp` 7346 |
| 7348–7424 | the research runs' queue | `editQueuePhp` 7349 |
| 7425–7486 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 7431, `editAutopilotPage` 7434, `editNeedsPhp` 7455, `editClosuresPhp` 7459, `editAutopilotPhp` 7464, `switchesConfig` 7467, `editSwitchesPhp` 7475, `editHomePhp` 7476, `editPeoplePhp` 7479 |
| 7487–7520 | summer camps | `OUTSIDE_AREA` 7509, `campAreas` 7510, `travelLine` 7513, `vouchLine` 7519, `seasonPill` 7520 |
| 7521–7587 | summer schedule | `lowCost` 7535, `utcDay` 7543, `plusDays` 7544, `mondayOf` 7545, `campWeeks` 7546, `summerPlan` 7573 |
| 7588–7593 | my kids' calendar | — |
| 7594–8010 | Kids' Playground | `mapHood` 7616, `HOOD_AREA` 7676, `mapArea` 7688, `mapAreas` 7689, `surpriseHoods` 7706, `kidsStar` 7743, `kidsDot` 7744, `kidsIcon` 7835, `bingoCard` 7844, `actHits` 7901, `kidsData` 7915, `kidsDataV` 7948, `kidsShowcase` 7953, `kidsHow` 7981, `kidsPage` 7992 |
| 8011–8129 | Account Features | `FEATS` 8015, `featArt` 8018, `featPage` 8050 |
| 8130–8556 | the planners in one place | `schedulesPage` 8132, `todoPage` 8200, `calendarPage` 8253, `summerSchedulePage` 8385, `summerWeeksPage` 8505 |
| 8557–8799 | a page per summer camp | `campPath` 8559, `campLink` 8561, `campAsListing` 8563, `campAges` 8564, `campPrice` 8565, `campHoursShort` 8566, `campWeeksShort` 8567, `summerBlock` 8571, `campPage` 8611, `campMovedPage` 8673, `summerCampsPage` 8687, `sponsoredPage` 8738, `freeCampsPage` 8767 |
| 8800–8838 | school closings (step P8 of the master plan; docs/closures.md) | `closuresPage` 8807, `closuresAnswerPage` 8831 |
| 8839–8917 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 8846, `followMini` 8852, `datesPage` 8858 |
| 8918–8953 | weekend classes | `weekendAreas` 8923, `weekendByArea` 8924, `weekendRow` 8925, `weekendPage` 8930 |
| 8954–9046 | all programs | `allProgramsPage` 8959, `notFoundPage` 9037 |
| 9047–9255 | write | `write` 9049 |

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
