# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (9044 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–36 | (top of the file) | `readJson` 20, `STAGING_URL` 36 |
| 37–174 | switches | `switchOn` 104, `ageStep` 122, `gradesToAges` 124, `agesBetween` 125, `notPosted` 139, `typeIcon` 173 |
| 175–233 | site copy | `copyId` 181, `isRemoved` 185, `T` 186, `copyNow` 199, `emailCopy` 204, `dropEmpty` 217, `stamp` 225, `sharePagePath` 229, `sharePageStamp` 231 |
| 234–255 | helpers | `esc` 235, `link` 236, `expandGrades` 242, `longDate` 249, `checkedOn` 252, `checkedLine` 253, `telHref` 254 |
| 256–280 | validation | `isUrl` 280 |
| 281–675 | links out to programs | `outUrl` 289, `bareHost` 297, `ownHosts` 299, `howToRead` 385, `flat` 387, `namesSchool` 388, `checkList` 391, `isIso` 485, `okDays` 486, `kindError` 535, `reachMiles` 576, `CAMP_GUIDES` 581, `guideOf` 582 |
| 676–725 | events from listings | — |
| 726–1064 | page shell | `correctionHref` 741, `dayScene` 746, `weekendScene` 777, `summerScene` 810, `street` 836, `getAppDialog` 875, `layout` 899 |
| 1065–1070 | calendar files for registration dates | — |
| 1071–1151 | ↳ days of the week, and days off | `daysText` 1072, `daysLine` 1073, `pickyDays` 1074, `isoAdd` 1075, `weekday` 1076, `dayDate` 1077, `closedDays` 1079, `schoolOff` 1087, `schoolLastDay` 1088, `campsOn` 1091, `nextOff` 1100, `ordinal` 1107, `ordDate` 1108, `offSpan` 1109, `lowerSeason` 1110, `offAsk` 1111, `nextOffBar` 1112, `ymd` 1115, `nextDay` 1116, `shortDate` 1117, `upcomingDates` 1118, `dateKind` 1121, `kindTag` 1123, `calTitle` 1124, `calDetails` 1125, `gcalUrl` 1126, `icsText` 1131, `icsLines` 1132, `icsFile` 1133 |
| 1152–1163 | reviews | `stars` 1153, `allReviewsFor` 1154, `reviewsFor` 1155, `kidReviewsFor` 1156, `gradeWord` 1157, `kidBy` 1159, `monthYear` 1160, `schoolShort` 1161 |
| 1164–1180 | pieces shared by the program card and the program page | `gradeText` 1165, `gradeStrip` 1166, `phoneLink` 1171, `contactHtml` 1172, `registerText` 1173 |
| 1181–1239 | ↳ sign-up dates for someone signed in ("datesNeedAccount"; docs/pages.md… | `dateLocked` 1188, `gatedCls` 1189, `lockLinks` 1191, `datesLock` 1194, `gatedLd` 1203, `withGatedLd` 1204, `datesHtml` 1210, `nextTermHtml` 1214, `average` 1221, `reviewItems` 1222, `reviewsBlock` 1224, `sourceLinks` 1232, `programPath` 1233, `fullName` 1235 |
| 1240–1276 | neighborhoods | `hoodSlug` 1243, `dayLabel` 1245, `daySlug` 1246, `dayPath` 1247, `schoolHoods` 1248, `programHoods` 1249, `hoods` 1251, `hoodPath` 1258, `hoodLinks` 1259, `plural` 1260, `schoolRow` 1263, `haystack` 1273 |
| 1277–1394 | where things are | `coordsOf` 1283, `milesApart` 1290, `placesOf` 1293, `NEAR_HOODS` 1303, `milesFrom` 1347, `milesText` 1348, `kindsOf` 1349, `saysHelp` 1354, `offersHelp` 1355, `costKinds` 1356, `freeOnlyFor` 1360, `schoolRun` 1363, `campOnly` 1368, `clubGrades` 1370, `clubsOfType` 1371, `clubDays` 1373, `clubBrief` 1374, `clubsByType` 1375, `itemAttrs` 1377, `typeTags` 1378, `mini` 1381, `servedLines` 1383, `programRow` 1387 |
| 1395–1563 | one row for every list | `offBreaks` 1403, `campAgeList` 1409, `shapeFor` 1410, `listRow` 1414, `heroGo` 1447, `planLine` 1450, `nearRow` 1461, `nearMap` 1462, `sortedSchools` 1471, `focusOn` 1472, `schoolSelect` 1473, `focusCard` 1474, `filterBar` 1500, `bulb` 1561, `noMatch` 1562 |
| 1564–1599 | program card | `card` 1565 |
| 1600–1602 | a page per program | `listNames` 1601 |
| 1603–1616 | dates by email | `longDay` 1614, `sendOn` 1616 |
| 1617–1651 | ↳ this week at a school | `weekMonday` 1621, `earlyWhat` 1626, `schoolWeek` 1632, `weekLabel` 1648, `thisMonday` 1650 |
| 1652–1962 | ↳ when did each date reach the site? | `phillyDay` 1658, `firstSeen` 1659, `postedOn` 1682, `dayAfter` 1683, `signupItems` 1694, `noteDays` 1708, `mailUrl` 1710, `mailLink` 1712, `leadPart` 1726, `lateAlertItems` 1772, `alertsFeed` 1802, `alertsBox` 1813, `followBox` 1849, `datesBox` 1873, `stopPage` 1876, `alertsPage` 1888, `servedBy` 1912, `servedSummary` 1914, `servedPills` 1923, `programAddress` 1927, `programTitle` 1937, `fold` 1958 |
| 1963–2194 | a program's page | `campOf` 1968, `partsOf` 1970, `runsStrip` 1972, `kindSection` 1973, `offDatesHtml` 1979, `spotItem` 2004, `spotlight` 2006, `programPage` 2015, `programsPage` 2173 |
| 2195–2284 | program types | `KIND_LIST` 2200, `ofKind` 2202, `typeCount` 2203, `liveTypes` 2204, `typeChips` 2205, `kindSections` 2208, `shapedAll` 2215, `typeSections` 2220, `pageNav` 2233, `typesPage` 2234, `typePage` 2244 |
| 2285–2310 | by day of the week | `byDayPage` 2287 |
| 2311–2319 | pages | `forSchool` 2312, `schoolChecked` 2315, `tally` 2316, `clock` 2317, `gradeSpan` 2318 |
| 2320–2370 | the school finder | `streetKey` 2322, `milesBetween` 2323, `finderData` 2328, `finderBox` 2342, `schoolsPage` 2350 |
| 2371–2858 | a page for each school that isn't covered yet | `uncoveredPath` 2380, `nearTo` 2381, `milesPill` 2382, `nearbyFor` 2383, `askPanel` 2395, `uncoveredSchoolPage` 2408, `uncoveredIndexed` 2465, `schoolRequestPage` 2468, `schoolRequestPhp` 2492, `schoolWeekSection` 2504, `schoolPage` 2542, `placeData` 2636, `placeInput` 2637, `heroNames` 2643, `offOption` 2657, `heroSearch` 2658, `homePage` 2683, `neighborhoodsPage` 2761, `neighborhoodPage` 2789 |
| 2859–3467 | terms of use | `termsPage` 2863, `privacyPage` 2959, `supportPage` 3118, `aboutPage` 3146, `suggestPage` 3219, `ideasPage` 3307, `ideasThanksPage` 3346, `thanksPage` 3352, `sendPhp` 3360, `fail` 3367, `field` 3373, `one_line` 3378 |
| 3468–3585 | contact | `contactPage` 3469, `contactThanksPage` 3519, `contactPhp` 3524, `fail` 3531, `field` 3537, `one_line` 3542 |
| 3586 | days off | — |
| 3587–3844 | a page for each day, or break, that school is closed | `fullDay` 3592, `monthDay` 3593, `dayOffPage` 3594, `daysOffBits` 3670, `offFacts` 3700, `headsUpBox` 3707, `dayCampsPage` 3711, `daysOffPage` 3753 |
| 3845–3946 | share groups (accounts, class codes) | `premiumMode` 3850, `REQUESTS` 3858, `REQUEST_RULES` 3865, `CLOSURES` 3876, `clDistrict` 3884, `clSchools` 3887, `clOff` 3888, `closuresConf` 3889, `closuresPhp` 3890, `PM_PRICE` 3899, `PM_PAY` 3909, `STRIPE_CONF` 3924 |
| 3947–4005 | what each planner looks like, for someone who hasn't signed in | `planExample` 3952 |
| 4006–4220 | the planners, for someone who hasn't signed in | `showIcon` 4027, `miniArt` 4049, `heroCta` 4051, `showExample` 4054, `planShow` 4153, `groupsAttrs` 4220 |
| 4221–4245 | directors | `baseDomain` 4227, `claimMode` 4229 |
| 4246–4562 | events from listings | `EVENT_RULES` 4252, `eventPath` 4258, `eventHost` 4261, `stagingEvents` 4270, `eventOrder` 4280, `eventsOf` 4284, `evClock` 4289, `evTime` 4290, `evDay` 4291, `evWhen` 4292, `evWhere` 4293, `evPrice` 4294, `evFactsSum` 4297, `evAges` 4300, `evOffset` 4309, `evIso` 4310, `evUtc` 4311, `evEndUtc` 4312, `evDetails` 4313, `eventGcal` 4314, `eventIcsPath` 4315, `eventIcs` 4316, `evData` 4328, `evGone` 4329, `eventRow` 4331, `eventShape` 4341, `eventsSection` 4344, `eventLine` 4352, `hoodEvents` 4354, `eventPage` 4368, `bulletinPage` 4424, `builtEvents` 4454, `EVENTS_CONF` 4455, `daysSince` 4463, `staleTold` 4464, `asksFor` 4465, `programTile` 4471, `claimListings` 4477, `claimListingsBare` 4478, `moreFields` 4489, `campMoreFields` 4496, `moreDates` 4497, `listingFields` 4500, `notPostedWords` 4509, `listingTools` 4510, `photoSlot` 4519, `premiumSlot` 4522, `closureWords` 4527, `closureSlot` 4528, `closureStrip` 4531, `spaceSlot` 4533, `askSlot` 4538, `askRowSlot` 4546, `claimedMark` 4553, `jumpNav` 4555, `accountHoods` 4557, `groupsScript` 4562 |
| 4563–4817 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4567, `artChip` 4569, `artBox` 4570, `artKid` 4572, `artYearRibbon` 4575, `artPencil` 4585, `artListingKept` 4587, `artStar` 4623, `artBulb` 4624, `artPin` 4625, `artCloudQ` 4626, `artRow` 4628, `accountArt` 4631, `accountPage` 4713, `profilePage` 4798, `movedPage` 4810 |
| 4818–6314 | for the people who manage a program | `CLAIM_GETS` 4820, `CLAIM_GETS_ALL` 4821, `claimDemo` 4829, `directorsPage` 4869, `premiumPage` 4950, `claimWhyOptions` 5095, `claimWords` 5096, `editClaimsPhp` 5124, `cl_pager` 5291, `tell` 5338, `groupsInfo` 5689, `joinPage` 5694, `groupPage` 5713, `groupsApiPhp` 5725, `queuePhp` 5746, `mailPhp` 5749, `readbackPhp` 5753, `contentPhp` 5772, `eventsPhp` 5775, `MODERATION` 5778, `emailHidden` 5793, `phpCopy` 5802, `boardPage` 5824, `rvNames` 6037, `reviewPage` 6038, `reviewPolicyPage` 6125, `reviewThanksPage` 6171, `reviewNoScriptPhp` 6183, `reviewPhp` 6193, `fail` 6205, `field` 6211, `one_line` 6216 |
| 6315–6397 | sending mail | `pas_mail_key` 6321, `pas_mail_via` 6329, `pas_mail_note` 6331, `pas_mail_state` 6344, `pas_mail_week` 6349, `pas_mail_kind` 6357, `pas_postmark` 6360, `pas_mail_via` 6389, `pas_mail_note` 6390, `pas_mail_state` 6391, `pas_mail_week` 6392, `pas_mail_kind` 6393, `pas_postmark` 6394, `mailerPhp` 6396 |
| 6398–6450 | a staging copy's server code (step S1 of the master plan;… | `STAGING_PARTS` 6402, `stagingPart` 6416, `stagingSwap` 6419, `stagingFile` 6440 |
| 6451–6673 | edit mode | `teamGroups` 6525, `editAuthPhp` 6530, `edit_key` 6535, `edit_db` 6551, `edit_account` 6579, `edit_admin` 6602, `edit_row_can` 6610, `edit_editor` 6619, `edit_signed_in` 6636, `edit_owner` 6640, `edit_can` 6644, `edit_can_any` 6652, `edit_pages` 6659, `edit_open` 6667 |
| 6674–7141 | the admin's own frame (step A10 of the master plan; docs/setup.md, "Site… | `adminFramePhp` 6681, `admin_groups` 6685, `admin_counts` 6693, `admin_side` 6720, `adminLayout` 6743, `editSignInPage` 6794, `editIndexPhp` 6808, `editStatsPhp` 6831, `editRequestsPhp` 6970, `editEmailsPage` 7047, `editEmailsPhp` 7058, `editPage` 7067, `editPhp` 7126, `ghPhp` 7140 |
| 7142–7217 | the research runs' queue | `editQueuePhp` 7143 |
| 7218–7277 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 7224, `editAutopilotPage` 7227, `editNeedsPhp` 7247, `editClosuresPhp` 7251, `editAutopilotPhp` 7256, `switchesConfig` 7259, `editSwitchesPhp` 7267, `editHomePhp` 7268, `editPeoplePhp` 7271 |
| 7278–7310 | summer camps | `OUTSIDE_AREA` 7299, `campAreas` 7300, `travelLine` 7303, `vouchLine` 7309, `seasonPill` 7310 |
| 7311–7377 | summer schedule | `lowCost` 7325, `utcDay` 7333, `plusDays` 7334, `mondayOf` 7335, `campWeeks` 7336, `summerPlan` 7363 |
| 7378–7383 | my kids' calendar | — |
| 7384–7800 | Kids' Playground | `mapHood` 7406, `HOOD_AREA` 7466, `mapArea` 7478, `mapAreas` 7479, `surpriseHoods` 7496, `kidsStar` 7533, `kidsDot` 7534, `kidsIcon` 7625, `bingoCard` 7634, `actHits` 7691, `kidsData` 7705, `kidsDataV` 7738, `kidsShowcase` 7743, `kidsHow` 7771, `kidsPage` 7782 |
| 7801–7919 | Account Features | `FEATS` 7805, `featArt` 7808, `featPage` 7840 |
| 7920–8346 | the planners in one place | `schedulesPage` 7922, `todoPage` 7990, `calendarPage` 8043, `summerSchedulePage` 8175, `summerWeeksPage` 8295 |
| 8347–8589 | a page per summer camp | `campPath` 8349, `campLink` 8351, `campAsListing` 8353, `campAges` 8354, `campPrice` 8355, `campHoursShort` 8356, `campWeeksShort` 8357, `summerBlock` 8361, `campPage` 8401, `campMovedPage` 8463, `summerCampsPage` 8477, `sponsoredPage` 8528, `freeCampsPage` 8557 |
| 8590–8628 | school closings (step P8 of the master plan; docs/closures.md) | `closuresPage` 8597, `closuresAnswerPage` 8621 |
| 8629–8707 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 8636, `followMini` 8642, `datesPage` 8648 |
| 8708–8743 | weekend classes | `weekendAreas` 8713, `weekendByArea` 8714, `weekendRow` 8715, `weekendPage` 8720 |
| 8744–8836 | all programs | `allProgramsPage` 8749, `notFoundPage` 8827 |
| 8837–9044 | write | `write` 8839 |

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
