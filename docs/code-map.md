# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (9028 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–36 | (top of the file) | `readJson` 20, `STAGING_URL` 36 |
| 37–174 | switches | `switchOn` 104, `ageStep` 122, `gradesToAges` 124, `agesBetween` 125, `notPosted` 139, `typeIcon` 173 |
| 175–233 | site copy | `copyId` 181, `isRemoved` 185, `T` 186, `copyNow` 199, `emailCopy` 204, `dropEmpty` 217, `stamp` 225, `sharePagePath` 229, `sharePageStamp` 231 |
| 234–255 | helpers | `esc` 235, `link` 236, `expandGrades` 242, `longDate` 249, `checkedOn` 252, `checkedLine` 253, `telHref` 254 |
| 256–280 | validation | `isUrl` 280 |
| 281–666 | links out to programs | `outUrl` 289, `bareHost` 297, `ownHosts` 299, `howToRead` 385, `flat` 387, `namesSchool` 388, `checkList` 391, `isIso` 485, `okDays` 486, `kindError` 535, `reachMiles` 574, `CAMP_GUIDES` 579, `guideOf` 580 |
| 667–716 | events from listings | — |
| 717–1055 | page shell | `correctionHref` 732, `dayScene` 737, `weekendScene` 768, `summerScene` 801, `street` 827, `getAppDialog` 866, `layout` 890 |
| 1056–1061 | calendar files for registration dates | — |
| 1062–1142 | ↳ days of the week, and days off | `daysText` 1063, `daysLine` 1064, `pickyDays` 1065, `isoAdd` 1066, `weekday` 1067, `dayDate` 1068, `closedDays` 1070, `schoolOff` 1078, `schoolLastDay` 1079, `campsOn` 1082, `nextOff` 1091, `ordinal` 1098, `ordDate` 1099, `offSpan` 1100, `lowerSeason` 1101, `offAsk` 1102, `nextOffBar` 1103, `ymd` 1106, `nextDay` 1107, `shortDate` 1108, `upcomingDates` 1109, `dateKind` 1112, `kindTag` 1114, `calTitle` 1115, `calDetails` 1116, `gcalUrl` 1117, `icsText` 1122, `icsLines` 1123, `icsFile` 1124 |
| 1143–1154 | reviews | `stars` 1144, `allReviewsFor` 1145, `reviewsFor` 1146, `kidReviewsFor` 1147, `gradeWord` 1148, `kidBy` 1150, `monthYear` 1151, `schoolShort` 1152 |
| 1155–1171 | pieces shared by the program card and the program page | `gradeText` 1156, `gradeStrip` 1157, `phoneLink` 1162, `contactHtml` 1163, `registerText` 1164 |
| 1172–1230 | ↳ sign-up dates for someone signed in ("datesNeedAccount"; docs/pages.md… | `dateLocked` 1179, `gatedCls` 1180, `lockLinks` 1182, `datesLock` 1185, `gatedLd` 1194, `withGatedLd` 1195, `datesHtml` 1201, `nextTermHtml` 1205, `average` 1212, `reviewItems` 1213, `reviewsBlock` 1215, `sourceLinks` 1223, `programPath` 1224, `fullName` 1226 |
| 1231–1267 | neighborhoods | `hoodSlug` 1234, `dayLabel` 1236, `daySlug` 1237, `dayPath` 1238, `schoolHoods` 1239, `programHoods` 1240, `hoods` 1242, `hoodPath` 1249, `hoodLinks` 1250, `plural` 1251, `schoolRow` 1254, `haystack` 1264 |
| 1268–1385 | where things are | `coordsOf` 1274, `milesApart` 1281, `placesOf` 1284, `NEAR_HOODS` 1294, `milesFrom` 1338, `milesText` 1339, `kindsOf` 1340, `saysHelp` 1345, `offersHelp` 1346, `costKinds` 1347, `freeOnlyFor` 1351, `schoolRun` 1354, `campOnly` 1359, `clubGrades` 1361, `clubsOfType` 1362, `clubDays` 1364, `clubBrief` 1365, `clubsByType` 1366, `itemAttrs` 1368, `typeTags` 1369, `mini` 1372, `servedLines` 1374, `programRow` 1378 |
| 1386–1554 | one row for every list | `offBreaks` 1394, `campAgeList` 1400, `shapeFor` 1401, `listRow` 1405, `heroGo` 1438, `planLine` 1441, `nearRow` 1452, `nearMap` 1453, `sortedSchools` 1462, `focusOn` 1463, `schoolSelect` 1464, `focusCard` 1465, `filterBar` 1491, `bulb` 1552, `noMatch` 1553 |
| 1555–1590 | program card | `card` 1556 |
| 1591–1593 | a page per program | `listNames` 1592 |
| 1594–1607 | dates by email | `longDay` 1605, `sendOn` 1607 |
| 1608–1642 | ↳ this week at a school | `weekMonday` 1612, `earlyWhat` 1617, `schoolWeek` 1623, `weekLabel` 1639, `thisMonday` 1641 |
| 1643–1953 | ↳ when did each date reach the site? | `phillyDay` 1649, `firstSeen` 1650, `postedOn` 1673, `dayAfter` 1674, `signupItems` 1685, `noteDays` 1699, `mailUrl` 1701, `mailLink` 1703, `leadPart` 1717, `lateAlertItems` 1763, `alertsFeed` 1793, `alertsBox` 1804, `followBox` 1840, `datesBox` 1864, `stopPage` 1867, `alertsPage` 1879, `servedBy` 1903, `servedSummary` 1905, `servedPills` 1914, `programAddress` 1918, `programTitle` 1928, `fold` 1949 |
| 1954–2185 | a program's page | `campOf` 1959, `partsOf` 1961, `runsStrip` 1963, `kindSection` 1964, `offDatesHtml` 1970, `spotItem` 1995, `spotlight` 1997, `programPage` 2006, `programsPage` 2164 |
| 2186–2275 | program types | `KIND_LIST` 2191, `ofKind` 2193, `typeCount` 2194, `liveTypes` 2195, `typeChips` 2196, `kindSections` 2199, `shapedAll` 2206, `typeSections` 2211, `pageNav` 2224, `typesPage` 2225, `typePage` 2235 |
| 2276–2301 | by day of the week | `byDayPage` 2278 |
| 2302–2310 | pages | `forSchool` 2303, `schoolChecked` 2306, `tally` 2307, `clock` 2308, `gradeSpan` 2309 |
| 2311–2361 | the school finder | `streetKey` 2313, `milesBetween` 2314, `finderData` 2319, `finderBox` 2333, `schoolsPage` 2341 |
| 2362–2849 | a page for each school that isn't covered yet | `uncoveredPath` 2371, `nearTo` 2372, `milesPill` 2373, `nearbyFor` 2374, `askPanel` 2386, `uncoveredSchoolPage` 2399, `uncoveredIndexed` 2456, `schoolRequestPage` 2459, `schoolRequestPhp` 2483, `schoolWeekSection` 2495, `schoolPage` 2533, `placeData` 2627, `placeInput` 2628, `heroNames` 2634, `offOption` 2648, `heroSearch` 2649, `homePage` 2674, `neighborhoodsPage` 2752, `neighborhoodPage` 2780 |
| 2850–3458 | terms of use | `termsPage` 2854, `privacyPage` 2950, `supportPage` 3109, `aboutPage` 3137, `suggestPage` 3210, `ideasPage` 3298, `ideasThanksPage` 3337, `thanksPage` 3343, `sendPhp` 3351, `fail` 3358, `field` 3364, `one_line` 3369 |
| 3459–3576 | contact | `contactPage` 3460, `contactThanksPage` 3510, `contactPhp` 3515, `fail` 3522, `field` 3528, `one_line` 3533 |
| 3577 | days off | — |
| 3578–3835 | a page for each day, or break, that school is closed | `fullDay` 3583, `monthDay` 3584, `dayOffPage` 3585, `daysOffBits` 3661, `offFacts` 3691, `headsUpBox` 3698, `dayCampsPage` 3702, `daysOffPage` 3744 |
| 3836–3937 | share groups (accounts, class codes) | `premiumMode` 3841, `REQUESTS` 3849, `REQUEST_RULES` 3856, `CLOSURES` 3867, `clDistrict` 3875, `clSchools` 3878, `clOff` 3879, `closuresConf` 3880, `closuresPhp` 3881, `PM_PRICE` 3890, `PM_PAY` 3900, `STRIPE_CONF` 3915 |
| 3938–3996 | what each planner looks like, for someone who hasn't signed in | `planExample` 3943 |
| 3997–4211 | the planners, for someone who hasn't signed in | `showIcon` 4018, `miniArt` 4040, `heroCta` 4042, `showExample` 4045, `planShow` 4144, `groupsAttrs` 4211 |
| 4212–4236 | directors | `baseDomain` 4218, `claimMode` 4220 |
| 4237–4553 | events from listings | `EVENT_RULES` 4243, `eventPath` 4249, `eventHost` 4252, `stagingEvents` 4261, `eventOrder` 4271, `eventsOf` 4275, `evClock` 4280, `evTime` 4281, `evDay` 4282, `evWhen` 4283, `evWhere` 4284, `evPrice` 4285, `evFactsSum` 4288, `evAges` 4291, `evOffset` 4300, `evIso` 4301, `evUtc` 4302, `evEndUtc` 4303, `evDetails` 4304, `eventGcal` 4305, `eventIcsPath` 4306, `eventIcs` 4307, `evData` 4319, `evGone` 4320, `eventRow` 4322, `eventShape` 4332, `eventsSection` 4335, `eventLine` 4343, `hoodEvents` 4345, `eventPage` 4359, `bulletinPage` 4415, `builtEvents` 4445, `EVENTS_CONF` 4446, `daysSince` 4454, `staleTold` 4455, `asksFor` 4456, `programTile` 4462, `claimListings` 4468, `claimListingsBare` 4469, `moreFields` 4480, `campMoreFields` 4487, `moreDates` 4488, `listingFields` 4491, `notPostedWords` 4500, `listingTools` 4501, `photoSlot` 4510, `premiumSlot` 4513, `closureWords` 4518, `closureSlot` 4519, `closureStrip` 4522, `spaceSlot` 4524, `askSlot` 4529, `askRowSlot` 4537, `claimedMark` 4544, `jumpNav` 4546, `accountHoods` 4548, `groupsScript` 4553 |
| 4554–4808 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4558, `artChip` 4560, `artBox` 4561, `artKid` 4563, `artYearRibbon` 4566, `artPencil` 4576, `artListingKept` 4578, `artStar` 4614, `artBulb` 4615, `artPin` 4616, `artCloudQ` 4617, `artRow` 4619, `accountArt` 4622, `accountPage` 4704, `profilePage` 4789, `movedPage` 4801 |
| 4809–6305 | for the people who manage a program | `CLAIM_GETS` 4811, `CLAIM_GETS_ALL` 4812, `claimDemo` 4820, `directorsPage` 4860, `premiumPage` 4941, `claimWhyOptions` 5086, `claimWords` 5087, `editClaimsPhp` 5115, `cl_pager` 5282, `tell` 5329, `groupsInfo` 5680, `joinPage` 5685, `groupPage` 5704, `groupsApiPhp` 5716, `queuePhp` 5737, `mailPhp` 5740, `readbackPhp` 5744, `contentPhp` 5763, `eventsPhp` 5766, `MODERATION` 5769, `emailHidden` 5784, `phpCopy` 5793, `boardPage` 5815, `rvNames` 6028, `reviewPage` 6029, `reviewPolicyPage` 6116, `reviewThanksPage` 6162, `reviewNoScriptPhp` 6174, `reviewPhp` 6184, `fail` 6196, `field` 6202, `one_line` 6207 |
| 6306–6388 | sending mail | `pas_mail_key` 6312, `pas_mail_via` 6320, `pas_mail_note` 6322, `pas_mail_state` 6335, `pas_mail_week` 6340, `pas_mail_kind` 6348, `pas_postmark` 6351, `pas_mail_via` 6380, `pas_mail_note` 6381, `pas_mail_state` 6382, `pas_mail_week` 6383, `pas_mail_kind` 6384, `pas_postmark` 6385, `mailerPhp` 6387 |
| 6389–6441 | a staging copy's server code (step S1 of the master plan;… | `STAGING_PARTS` 6393, `stagingPart` 6407, `stagingSwap` 6410, `stagingFile` 6431 |
| 6442–6664 | edit mode | `teamGroups` 6516, `editAuthPhp` 6521, `edit_key` 6526, `edit_db` 6542, `edit_account` 6570, `edit_admin` 6593, `edit_row_can` 6601, `edit_editor` 6610, `edit_signed_in` 6627, `edit_owner` 6631, `edit_can` 6635, `edit_can_any` 6643, `edit_pages` 6650, `edit_open` 6658 |
| 6665–7132 | the admin's own frame (step A10 of the master plan; docs/setup.md, "Site… | `adminFramePhp` 6672, `admin_groups` 6676, `admin_counts` 6684, `admin_side` 6711, `adminLayout` 6734, `editSignInPage` 6785, `editIndexPhp` 6799, `editStatsPhp` 6822, `editRequestsPhp` 6961, `editEmailsPage` 7038, `editEmailsPhp` 7049, `editPage` 7058, `editPhp` 7117, `ghPhp` 7131 |
| 7133–7208 | the research runs' queue | `editQueuePhp` 7134 |
| 7209–7268 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 7215, `editAutopilotPage` 7218, `editNeedsPhp` 7238, `editClosuresPhp` 7242, `editAutopilotPhp` 7247, `switchesConfig` 7250, `editSwitchesPhp` 7258, `editHomePhp` 7259, `editPeoplePhp` 7262 |
| 7269–7294 | summer camps | `OUTSIDE_AREA` 7290, `campAreas` 7291, `vouchLine` 7293, `seasonPill` 7294 |
| 7295–7361 | summer schedule | `lowCost` 7309, `utcDay` 7317, `plusDays` 7318, `mondayOf` 7319, `campWeeks` 7320, `summerPlan` 7347 |
| 7362–7367 | my kids' calendar | — |
| 7368–7784 | Kids' Playground | `mapHood` 7390, `HOOD_AREA` 7450, `mapArea` 7462, `mapAreas` 7463, `surpriseHoods` 7480, `kidsStar` 7517, `kidsDot` 7518, `kidsIcon` 7609, `bingoCard` 7618, `actHits` 7675, `kidsData` 7689, `kidsDataV` 7722, `kidsShowcase` 7727, `kidsHow` 7755, `kidsPage` 7766 |
| 7785–7903 | Account Features | `FEATS` 7789, `featArt` 7792, `featPage` 7824 |
| 7904–8330 | the planners in one place | `schedulesPage` 7906, `todoPage` 7974, `calendarPage` 8027, `summerSchedulePage` 8159, `summerWeeksPage` 8279 |
| 8331–8573 | a page per summer camp | `campPath` 8333, `campLink` 8335, `campAsListing` 8337, `campAges` 8338, `campPrice` 8339, `campHoursShort` 8340, `campWeeksShort` 8341, `summerBlock` 8345, `campPage` 8385, `campMovedPage` 8447, `summerCampsPage` 8461, `sponsoredPage` 8512, `freeCampsPage` 8541 |
| 8574–8612 | school closings (step P8 of the master plan; docs/closures.md) | `closuresPage` 8581, `closuresAnswerPage` 8605 |
| 8613–8691 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 8620, `followMini` 8626, `datesPage` 8632 |
| 8692–8727 | weekend classes | `weekendAreas` 8697, `weekendByArea` 8698, `weekendRow` 8699, `weekendPage` 8704 |
| 8728–8820 | all programs | `allProgramsPage` 8733, `notFoundPage` 8811 |
| 8821–9028 | write | `write` 8823 |

## src/server/groups-api.php (7228 lines)

The accounts API. `build.mjs` writes it into the site as `groups/api.php`, with its settings filled in. Functions
first, then the 115 routes, which live in one `switch` on the method and action.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–89 | (top of the file) | `out` 84, `fail` 85, `b64` 86, `h` 87, `now` 88 |
| 90–349 | where things are kept | `data_dir` 91, `secret` 96, `db` 110, `seal_existing` 301, `q` 317, `row` 318, `val` 319, `bump` 321, `tidy` 326 |
| 350–392 | a copy of the database, once a day | `today_ny` 356, `backup_dir` 357, `last_backup` 358, `backup` 363 |
| 393–521 | a copy off the host, once a day | `offsite_repo` 405, `offsite_token` 406, `offsite_gh` 411, `offsite_key` 424, `offsite_seal` 425, `offsite_open` 430, `offsite_counts` 438, `offsite_state` 448, `offsite_photos_left` 454, `offsite_fail` 462, `offsite_run` 463 |
| 522–528 | slowing down guessing and floods | `who` 523, `too_many` 524, `note` 527 |
| 529–573 | the request | `str` 554, `first_name` 560, `person_name` 565, `group_name` 569 |
| 574–603 | who is signed in | `set_session_cookie` 575, `session_ends` 579, `current_user` 582, `need_user` 598 |
| 604–661 | email | `send_mail` 608, `t` 636, `paras` 643, `email_html` 648 |
| 662–682 | group codes | `new_code` 663, `tidy_code` 669, `code_mac` 670, `code_seal` 671, `code_open` 676 |
| 683–708 | what is kept about a child is encrypted in the file | `seal_key` 691, `seal` 692, `unseal` 699, `by_name` 707 |
| 709–737 | a child's week | `programs` 710, `schools` 723, `school_names` 724, `hoods` 733 |
| 738–761 | a phone number for texts | `phone_clean` 742, `phone_show` 747, `phone_set` 751 |
| 762–1025 | following and favorites | `mark_name` 766, `stop_code` 777, `stop_hash` 782, `stop_mark` 783, `muted` 789, `follow_kinds` 792, `only_mark` 799, `follow_on` 803, `follow_off` 817, `follow_off_all` 823, `fav_on` 827, `marks_out` 835, `clean_week` 850, `week_from_full` 870, `week_kid` 884, `week_count` 889, `week_follow` 891, `week_shares` 899, `clean_week_full` 910, `week_out` 935, `grade_list` 938, `kids_list` 940, `clean_summer` 951, `summer_out` 979, `clean_daysoff` 992, `daysoff_out` 1015 |
| 1026–1310 | the passport | `school_year` 1048, `passport_key` 1053, `passport_clean` 1054, `passport_kid` 1112, `passport_row` 1118, `passport_data` 1124, `passport_suggest` 1130, `passport_out` 1184, `program_pins` 1196, `passport_favs` 1210, `profile_out` 1216, `closures_mine` 1223, `kid_out` 1224, `membership` 1228, `invited` 1234, `not_invited` 1237, `invite_out` 1240, `send_invite` 1247, `invite_one` 1280, `need_owner` 1292, `my_groups` 1297, `ready` 1309 |
| 1311–1431 | co-parents | `home_id` 1320, `household` 1321, `in_list` 1327, `home_user` 1328, `named` 1333, `coparent_out` 1335, `send_coparent_invite` 1354, `me_out` 1372, `has_family` 1387, `is_admin` 1395, `team_pages` 1404, `role_of` 1428 |
| 1432–1465 | directors | `listings` 1436, `base_domain` 1441, `email_domain` 1446, `stats_of` 1451 |
| 1466–1655 | notifications on a phone or computer (web push) | `meta_get` 1471, `meta_set` 1472, `b64u_dec` 1473, `ec_point` 1477, `vapid` 1481, `push_endpoint_ok` 1501, `push_state` 1511, `push_send` 1517, `push_to_user` 1559, `push_feed` 1570, `push_due` 1578, `push_note` 1611, `push_run` 1628 |
| 1656–1851 | premium listings | `premium_mode` 1660, `is_premium` 1665, `events_on` 1675, `events_rules` 1676, `events_limit` 1677, `events_used` 1685, `holds` 1690, `premium_shows` 1694, `photos_public` 1699, `photos_of` 1704, `social_url` 1713, `post_url` 1728, `extra_live` 1733, `extras_out` 1740, `stats_more` 1753, `premium_out` 1771, `claim_out` 1791, `space_of` 1843, `photo_live` 1848, `photo_file` 1851 |
| 1852–1968 | a manager's own fields | `manager_fields_mode` 1867, `claim_by_domain` 1869, `lf_time` 1874, `lf_day_names` 1879, `told_sum` 1888, `lf_apply` 1895, `repo_json` 1902, `lf_publish` 1909, `my_claims` 1964 |
| 1969–2261 | more of the listing in the manager's own tools (step M2) | `more_fields_on` 1980, `lf_mins` 1984, `lf_clock` 1986, `lf_span` 1994, `lf_md` 2002, `lf_join` 2003, `lf_monday` 2004, `lf_session` 2007, `lf_weeks_line` 2014, `more_district_days` 2019, `lf_link_opens` 2031, `more_old` 2051, `more_part` 2064, `more_send` 2232 |
| 2262–2454 | a manager's written update, read back to them (step M1) | `readback_on` 2271, `readback_days` 2272, `readback_runs` 2273, `readback_ctx` 2275, `readback_state` 2280, `readback_says` 2293, `readback_files` 2298, `readback_take` 2324, `readback_tell_owner` 2352, `readback_token` 2364, `readback_check` 2366, `readback_mail` 2373, `readback_sweep` 2406, `readback_confirm` 2420, `readback_fix` 2442, `readback_out` 2450 |
| 2455–2491 | asking for a school that isn't covered yet | `school_ask_on` 2459, `tell_owner` 2486 |
| 2492–2678 | asks | `request_on` 2508, `request_rule` 2516, `request_serves` 2524, `request_home` 2530, `request_days` 2535, `request_answer_of` 2540, `request_view` 2546, `request_make` 2560, `requests_out` 2585, `requests_for_listing` 2594, `requests_tell` 2618, `requests_run` 2654 |
| 2679–2964 | school closings and surprise early dismissals (step P8; docs/closures.md) | `closures_cfg` 2689, `closures_now` 2697, `closures_watch_on` 2698, `closures_families_on` 2699, `closures_school_ok` 2701, `closures_event_out` 2705, `closures_live` 2710, `closures_policy_of` 2712, `closures_programs` 2717, `closures_token` 2727, `closures_check` 2728, `closures_how` 2739, `closures_publish` 2746, `closures_watch` 2773, `closures_send` 2833, `closures_words` 2892, `closures_mail_parent` 2898, `closures_mail_roll` 2914, `closures_mail_fix` 2940, `closures_out` 2951 |
| 2965–3169 | emails to the people who run a listing | `listing_url` 2972, `listing_plain` 2973, `mgr_holders` 2975, `mgr_send` 2985, `mgr_prompt` 2998, `mgr_plural` 3019, `mgr_numbers` 3021, `mgr_run` 3035 |
| 3170–3231 | a new account | `owner_note_mode` 3177, `signup_note` 3184, `signup_named` 3196, `signup_catchup` 3203, `signup_digest` 3212 |
| 3232–3589 | the private queue (scaling plan, Phase 2) | `ops_repo` 3260, `queue_ctx` 3261, `queue_run` 3270, `queue_outcomes` 3289, `queue_apply` 3322, `review_after_outcome` 3364, `queue_settle_proposal` 3370, `queue_merges` 3379, `queue_tell` 3411, `queue_reply` 3431, `answer_copies_on` 3444, `answer_copy` 3445, `queue_missing_words` 3464, `queue_reply_parts` 3473 |
| 3590–3858 | the mailbox (scaling plan, Phase 5) | `people_mail` 3604, `outreach_mode` 3611, `mail_key` 3619, `mail_shared_key` 3621, `mail_auth` 3630, `mail_id_str` 3638, `mail_text_in` 3640, `mail_first_name` 3646, `mail_store` 3649, `mail_draft` 3703, `mail_after_outcome` 3720, `mail_answer` 3731, `mail_answer_text` 3740, `mail_beat` 3784, `mail_state` 3800, `outreach_copy` 3814 |
| 3859–3975 | reviews and what managers add (scaling plan, Phase 6) | `mod_cfg` 3865, `mod_private` 3866, `review_fresh_mode` 3869, `listing_names` 3874, `content_mode` 3877, `claim_code_on` 3884, `mask_email` 3890, `content_decisions` 3895, `content_apply` 3925, `content_publish` 3955 |
| 3976–4196 | events from listings (step B1 of the master plan; docs/events.md) | `event_rule_words` 3984, `event_hold_words` 4003, `event_built` 4009, `event_state_words` 4011, `event_live_by` 4031, `events_out` 4047, `event_geocode` 4068, `event_from_form` 4090, `event_slug` 4172, `event_pass` 4178, `event_apply` 4186 |
| 4197–4336 | ↳ the pull requests | `event_pull_state` 4199, `event_pull_merged` 4208, `event_pull_closed` 4212, `event_pull_drop` 4216, `events_publish` 4225, `event_queue_item` 4287, `event_clean` 4295, `events_changed` 4306, `events_run` 4320 |
| 4337–4589 | payments through Stripe, and the Sponsored page (step P7) | `stripe_secret` 4351, `stripe_verify` 4358, `stripe_link_kind` 4374, `stripe_listing` 4381, `stripe_period_end` 4383, `stripe_invoice_sub` 4389, `premium_by_stripe` 4395, `premium_sweep` 4404, `claim_holders` 4414, `premium_billing` 4415, `stripe_tell` 4422, `stripe_apply` 4454, `stripe_hook` 4505, `sponsor_on` 4529, `day_text` 4531, `sponsor_season` 4534, `sponsor_test_kind` 4543, `sponsor_own_season` 4550, `sponsor_paid` 4558, `sponsor_taken_off` 4561, `sponsor_keys` 4564, `sponsor_out` 4578 |
| 4590–5059 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 4598, `ap_github_ready` 4605, `summary_on` 4606, `owner_push` 4613, `publish_watch` 4626, `staging_watch` 4652, `code_watch` 4659, `code_review_run` 4680, `code_review_files` 4688, `code_review_queue` 4713, `sum_plural` 4738, `sum_when` 4739, `owner_summary` 4741, `sign_in` 4925, `http_get` 4958, `google_email` 4971, `edit_key_state` 4996, `edit_key_out` 5031, `year_end` 5036 |
| 5060–7228 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 5065 |
| one more for an event (step B1) | `POST event_hit` 5083 |
| is everything working? | `GET health` 5095 |
| signing in | `POST login_start` 5105, `POST login_finish` 5134, `POST login_google` 5158, `POST email_start` 5169, `POST email_finish` 5196, `GET me` 5231, `GET school_ask` 5239, `POST school_ask` 5245, `POST logout` 5253, `POST logout_all` 5260, `POST set_name` 5268, `POST basics` 5279, `POST phone_save` 5300, `POST hood_save` 5308 |
| following and favorites | `GET marks` 5318, `POST follow` 5325 |
| asks (Phase 14, Part 1) | `POST request_add` 5339, `POST request_stop` 5345, `POST request_answer` 5354 |
| stopping from an email, with no sign-in | `GET stopped` 5373, `POST stop` 5385, `POST unmute` 5416, `POST follow_synced` 5425, `POST follow_clear` 5438, `POST fav` 5444, `POST listed` 5457 |
| co-parents | `POST coparent_invite` 5466, `POST coparent_resend` 5480, `POST coparent_cancel` 5489, `POST coparent_accept` 5495, `POST coparent_end` 5541, `POST delete_account` 5554 |
| payments through Stripe (step P7) | `POST stripe_hook` 5569, `GET sponsored` 5577, `POST sponsored_hit` 5591, `POST premium_free` 5610 |
| directors | `GET claimed` 5627, `GET photo` 5649, `GET extras` 5673 |
| notifications | `GET push_key` 5682, `POST push_on` 5689, `POST push_off` 5707, `POST push_mode` 5717, `POST push_test` 5726, `POST push_run` 5738 |
| reviews (scaling plan, Phase 6) | `POST review_add` 5791, `GET review_check` 5837, `GET told_check` 5855, `GET event_check` 5876, `GET code_check` 5892 |
| a manager's update, read back to them (step M1) | `GET readback_view` 5906, `POST readback_answer` 5914, `GET photo_look` 5948 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 5969, `POST claim_code_finish` 6015 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 6055, `POST mail_out` 6065, `POST mail_sent` 6085, `POST outreach_copy` 6102, `POST ask` 6110 |
| events (step B1; docs/events.md) | `POST event_save` 6149, `POST event_cancel` 6198, `POST extra_save` 6223, `POST extra_drop` 6312, `POST photo_add` 6321, `POST photo_drop` 6368, `GET claims` 6382, `POST mgr_mail` 6388, `POST claim_add` 6398, `POST claim_drop` 6450, `POST premium_ask` 6460, `POST space_set` 6485 |
| school closings (step P8; docs/closures.md) | `GET closures` 6503, `POST closures_watch` 6510, `POST closure_policy` 6519, `GET closure_answer` 6536, `POST closure_answer` 6547, `POST closure_optin` 6564, `POST closure_test` 6577, `POST edit_add` 6587 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 6610 |
| more of the listing in the manager's own tools (step M2; see "more of the… | `POST listing_more` 6683 |
| a profile | `GET profile` 6699, `GET plan_keys` 6707 |
| the passport | `GET passport` 6734, `POST passport_save` 6738, `POST passport_reset` 6765, `POST school_save` 6784, `POST grades_save` 6794, `POST ages_save` 6807, `POST kids_save` 6821, `POST week_save` 6848, `POST week_delete` 6867, `POST summer_save` 6882, `POST summer_delete` 6892, `POST daysoff_save` 6899, `POST daysoff_delete` 6909, `POST share_one` 6917 |
| groups | `POST group_create` 6962, `POST group_peek` 6980, `POST group_join` 6993, `POST invite_add` 7039, `POST invite_remove` 7062, `POST kid_save` 7073, `POST sync` 7103, `POST kid_delete` 7131, `GET group` 7139, `POST member_decide` 7165, `POST group_leave` 7188, `POST group_code` 7199, `POST group_rename` 7208, `POST group_delete` 7218 |
