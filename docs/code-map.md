# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (9570 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–36 | (top of the file) | `readJson` 20, `STAGING_URL` 36 |
| 37–207 | switches | `switchOn` 137, `ageStep` 155, `gradesToAges` 157, `agesBetween` 158, `notPosted` 172, `typeIcon` 206 |
| 208–279 | site copy | `copyId` 214, `emailId` 220, `isRemoved` 231, `T` 232, `copyNow` 245, `emailCopy` 250, `dropEmpty` 263, `stamp` 271, `sharePagePath` 275, `sharePageStamp` 277 |
| 280–301 | helpers | `esc` 281, `link` 282, `expandGrades` 288, `longDate` 295, `checkedOn` 298, `checkedLine` 299, `telHref` 300 |
| 302–326 | validation | `isUrl` 326 |
| 327–721 | links out to programs | `outUrl` 335, `bareHost` 343, `ownHosts` 345, `howToRead` 431, `flat` 433, `namesSchool` 434, `checkList` 437, `isIso` 531, `okDays` 532, `kindError` 581, `reachMiles` 622, `CAMP_GUIDES` 627, `guideOf` 628 |
| 722–771 | events from listings | — |
| 772–1110 | page shell | `correctionHref` 787, `dayScene` 792, `weekendScene` 823, `summerScene` 856, `street` 882, `getAppDialog` 921, `layout` 945 |
| 1111–1116 | calendar files for registration dates | — |
| 1117–1197 | ↳ days of the week, and days off | `daysText` 1118, `daysLine` 1119, `pickyDays` 1120, `isoAdd` 1121, `weekday` 1122, `dayDate` 1123, `closedDays` 1125, `schoolOff` 1133, `schoolLastDay` 1134, `campsOn` 1137, `nextOff` 1146, `ordinal` 1153, `ordDate` 1154, `offSpan` 1155, `lowerSeason` 1156, `offAsk` 1157, `nextOffBar` 1158, `ymd` 1161, `nextDay` 1162, `shortDate` 1163, `upcomingDates` 1164, `dateKind` 1167, `kindTag` 1169, `calTitle` 1170, `calDetails` 1171, `gcalUrl` 1172, `icsText` 1177, `icsLines` 1178, `icsFile` 1179 |
| 1198–1209 | reviews | `stars` 1199, `allReviewsFor` 1200, `reviewsFor` 1201, `kidReviewsFor` 1202, `gradeWord` 1203, `kidBy` 1205, `monthYear` 1206, `schoolShort` 1207 |
| 1210–1226 | pieces shared by the program card and the program page | `gradeText` 1211, `gradeStrip` 1212, `phoneLink` 1217, `contactHtml` 1218, `registerText` 1219 |
| 1227–1285 | ↳ sign-up dates for someone signed in ("datesNeedAccount"; docs/pages.md… | `dateLocked` 1234, `gatedCls` 1235, `lockLinks` 1237, `datesLock` 1240, `gatedLd` 1249, `withGatedLd` 1250, `datesHtml` 1256, `nextTermHtml` 1260, `average` 1267, `reviewItems` 1268, `reviewsBlock` 1270, `sourceLinks` 1278, `programPath` 1279, `fullName` 1281 |
| 1286–1322 | neighborhoods | `hoodSlug` 1289, `dayLabel` 1291, `daySlug` 1292, `dayPath` 1293, `schoolHoods` 1294, `programHoods` 1295, `hoods` 1297, `hoodPath` 1304, `hoodLinks` 1305, `plural` 1306, `schoolRow` 1309, `haystack` 1319 |
| 1323–1440 | where things are | `coordsOf` 1329, `milesApart` 1336, `placesOf` 1339, `NEAR_HOODS` 1349, `milesFrom` 1393, `milesText` 1394, `kindsOf` 1395, `saysHelp` 1400, `offersHelp` 1401, `costKinds` 1402, `freeOnlyFor` 1406, `schoolRun` 1409, `campOnly` 1414, `clubGrades` 1416, `clubsOfType` 1417, `clubDays` 1419, `clubBrief` 1420, `clubsByType` 1421, `itemAttrs` 1423, `typeTags` 1424, `mini` 1427, `servedLines` 1429, `programRow` 1433 |
| 1441–1609 | one row for every list | `offBreaks` 1449, `campAgeList` 1455, `shapeFor` 1456, `listRow` 1460, `heroGo` 1493, `planLine` 1496, `nearRow` 1507, `nearMap` 1508, `sortedSchools` 1517, `focusOn` 1518, `schoolSelect` 1519, `focusCard` 1520, `filterBar` 1546, `bulb` 1607, `noMatch` 1608 |
| 1610–1645 | program card | `card` 1611 |
| 1646–1648 | a page per program | `listNames` 1647 |
| 1649–1662 | dates by email | `longDay` 1660, `sendOn` 1662 |
| 1663–1701 | ↳ this week at a school | `weekMonday` 1667, `earlyWhat` 1672, `schoolWeek` 1678, `weekendEvents` 1697, `weekLabel` 1698, `thisMonday` 1700 |
| 1702–2024 | ↳ when did each date reach the site? | `phillyDay` 1708, `firstSeen` 1709, `postedOn` 1733, `dayAfter` 1734, `signupItems` 1745, `noteDays` 1759, `mailUrl` 1761, `mailLink` 1763, `leadPart` 1777, `lateAlertItems` 1823, `alertsFeed` 1859, `alertsBox` 1871, `followBox` 1907, `datesBox` 1935, `stopPage` 1938, `alertsPage` 1950, `servedBy` 1974, `servedSummary` 1976, `servedPills` 1985, `programAddress` 1989, `programTitle` 1999, `fold` 2020 |
| 2025–2256 | a program's page | `campOf` 2030, `partsOf` 2032, `runsStrip` 2034, `kindSection` 2035, `offDatesHtml` 2041, `spotItem` 2066, `spotlight` 2068, `programPage` 2077, `programsPage` 2235 |
| 2257–2346 | program types | `KIND_LIST` 2262, `ofKind` 2264, `typeCount` 2265, `liveTypes` 2266, `typeChips` 2267, `kindSections` 2270, `shapedAll` 2277, `typeSections` 2282, `pageNav` 2295, `typesPage` 2296, `typePage` 2306 |
| 2347–2372 | by day of the week | `byDayPage` 2349 |
| 2373–2381 | pages | `forSchool` 2374, `schoolChecked` 2377, `tally` 2378, `clock` 2379, `gradeSpan` 2380 |
| 2382–2432 | the school finder | `streetKey` 2384, `milesBetween` 2385, `finderData` 2390, `finderBox` 2404, `schoolsPage` 2412 |
| 2433–2921 | a page for each school that isn't covered yet | `uncoveredPath` 2442, `nearTo` 2443, `milesPill` 2444, `nearbyFor` 2445, `askPanel` 2457, `uncoveredSchoolPage` 2470, `uncoveredIndexed` 2527, `schoolRequestPage` 2530, `schoolRequestPhp` 2554, `schoolWeekSection` 2566, `schoolPage` 2605, `placeData` 2699, `placeInput` 2700, `heroNames` 2706, `offOption` 2720, `heroSearch` 2721, `homePage` 2746, `neighborhoodsPage` 2824, `neighborhoodPage` 2852 |
| 2922–3538 | terms of use | `termsPage` 2926, `privacyPage` 3022, `supportPage` 3189, `aboutPage` 3217, `suggestPage` 3290, `ideasPage` 3378, `ideasThanksPage` 3417, `thanksPage` 3423, `sendPhp` 3431, `fail` 3438, `field` 3444, `one_line` 3449 |
| 3539–3656 | contact | `contactPage` 3540, `contactThanksPage` 3590, `contactPhp` 3595, `fail` 3602, `field` 3608, `one_line` 3613 |
| 3657 | days off | — |
| 3658–3915 | a page for each day, or break, that school is closed | `fullDay` 3663, `monthDay` 3664, `dayOffPage` 3665, `daysOffBits` 3741, `offFacts` 3771, `headsUpBox` 3778, `dayCampsPage` 3782, `daysOffPage` 3824 |
| 3916–4017 | share groups (accounts, class codes) | `premiumMode` 3921, `REQUESTS` 3929, `REQUEST_RULES` 3936, `CLOSURES` 3947, `clDistrict` 3955, `clSchools` 3958, `clOff` 3959, `closuresConf` 3960, `closuresPhp` 3961, `PM_PRICE` 3970, `PM_PAY` 3980, `STRIPE_CONF` 3995 |
| 4018–4076 | what each planner looks like, for someone who hasn't signed in | `planExample` 4023 |
| 4077–4291 | the planners, for someone who hasn't signed in | `showIcon` 4098, `miniArt` 4120, `heroCta` 4122, `showExample` 4125, `planShow` 4224, `groupsAttrs` 4291 |
| 4292–4316 | directors | `baseDomain` 4298, `claimMode` 4300 |
| 4317–4472 | events from listings | `EVENTS_SHEET` 4327, `listingFrameHead` 4344, `EVENT_RULES` 4358, `eventPath` 4364, `eventHost` 4367, `stagingEvents` 4376, `eventOrder` 4386, `eventsOf` 4390, `evClock` 4395, `evTime` 4396, `evDay` 4397, `evWhen` 4398, `evWhere` 4399, `evPrice` 4400, `evFactsSum` 4403, `evAges` 4406, `evOffset` 4415, `evIso` 4416, `evUtc` 4417, `evEndUtc` 4418, `evDetails` 4419, `eventGcal` 4420, `eventIcsPath` 4421, `eventIcs` 4422, `evData` 4434, `evGone` 4435, `eventRow` 4437, `eventShape` 4447, `eventsSection` 4450, `eventLine` 4458, `hoodEvents` 4460 |
| 4473–4806 | ↳ following events, adding them, and a phone's own calendar (step B3;… | `hoodRow` 4478, `eventHoods` 4479, `nearMilesWords` 4502, `topicWord` 4503, `eventsMail` 4504, `eventAlerts` 4512, `evFollowKeys` 4524, `evAutoTick` 4525, `feedAddress` 4528, `evPhone` 4529, `likeTheseBox` 4538, `eventsFeedPhp` 4559, `eventPage` 4597, `bulletinPage` 4657, `builtEvents` 4690, `EVENTS_CONF` 4691, `daysSince` 4699, `staleTold` 4700, `asksFor` 4701, `programTile` 4707, `claimListings` 4713, `lookWhat` 4717, `lookFacts` 4718, `claimListingsBare` 4722, `moreFields` 4733, `campMoreFields` 4740, `moreDates` 4741, `listingFields` 4744, `notPostedWords` 4753, `listingTools` 4754, `photoSlot` 4763, `premiumSlot` 4766, `closureWords` 4771, `closureSlot` 4772, `closureStrip` 4775, `spaceSlot` 4777, `askSlot` 4782, `askRowSlot` 4790, `claimedMark` 4797, `jumpNav` 4799, `accountHoods` 4801, `groupsScript` 4806 |
| 4807–5061 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4811, `artChip` 4813, `artBox` 4814, `artKid` 4816, `artYearRibbon` 4819, `artPencil` 4829, `artListingKept` 4831, `artStar` 4867, `artBulb` 4868, `artPin` 4869, `artCloudQ` 4870, `artRow` 4872, `accountArt` 4875, `accountPage` 4957, `profilePage` 5042, `movedPage` 5054 |
| 5062–6616 | for the people who manage a program | `CLAIM_GETS` 5064, `CLAIM_GETS_ALL` 5065, `claimDemo` 5073, `directorsPage` 5113, `premiumPage` 5194, `claimWhyOptions` 5340, `claimWords` 5341, `editClaimsPhp` 5371, `cl_pager` 5542, `tell` 5590, `groupsInfo` 5948, `joinPage` 5953, `groupPage` 5973, `groupsApiPhp` 5985, `queuePhp` 6007, `mailPhp` 6010, `readbackPhp` 6014, `contentPhp` 6033, `eventsPhp` 6036, `MODERATION` 6039, `emailHidden` 6054, `phpCopy` 6063, `phpCallArgs` 6097, `checkSendIds` 6121, `boardPage` 6126, `rvNames` 6339, `reviewPage` 6340, `reviewPolicyPage` 6427, `reviewThanksPage` 6473, `reviewNoScriptPhp` 6485, `reviewPhp` 6495, `fail` 6507, `field` 6513, `one_line` 6518 |
| 6617–6737 | sending mail | `pas_mail_key` 6623, `pas_mail_via` 6631, `pas_mail_note` 6633, `pas_mail_state` 6646, `pas_mail_week` 6651, `pas_mail_kind` 6659, `pas_postmark` 6662, `pas_mail_via` 6691, `pas_mail_note` 6692, `pas_mail_state` 6693, `pas_mail_week` 6694, `pas_mail_kind` 6695, `pas_postmark` 6696, `mailerPhp` 6698, `apiFunctionsPhp` 6704, `apiConstsPhp` 6718, `sentCountPhp` 6729 |
| 6738–6790 | a staging copy's server code (step S1 of the master plan;… | `STAGING_PARTS` 6742, `stagingPart` 6756, `stagingSwap` 6759, `stagingFile` 6780 |
| 6791–7016 | edit mode | `teamGroups` 6868, `editAuthPhp` 6873, `edit_key` 6878, `edit_db` 6894, `edit_account` 6922, `edit_admin` 6945, `edit_row_can` 6953, `edit_editor` 6962, `edit_signed_in` 6979, `edit_owner` 6983, `edit_can` 6987, `edit_can_any` 6995, `edit_pages` 7002, `edit_open` 7010 |
| 7017–7574 | the admin's own frame (step A10 of the master plan; docs/setup.md, "Site… | `adminFramePhp` 7024, `admin_groups` 7028, `admin_counts` 7036, `admin_side` 7065, `adminLayout` 7088, `editSignInPage` 7140, `editIndexPhp` 7154, `editStatsPhp` 7177, `editRequestsPhp` 7321, `editEmails` 7402, `emailTestLines` 7404, `editEmailsPage` 7405, `editEmailsPhp` 7418, `email_test_allowed` 7433, `email_test_send` 7445, `editSentPhp` 7482, `editPage` 7500, `editPhp` 7559, `ghPhp` 7573 |
| 7575–7652 | the research runs' queue | `editQueuePhp` 7576 |
| 7653–7790 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 7659, `editAutopilotPage` 7662, `editNeedsPhp` 7684, `whoNoticeWords` 7690, `editClosuresPhp` 7698, `editAutopilotPhp` 7703, `switchesConfig` 7706, `editSwitchesPhp` 7714, `editHomePhp` 7715, `homeSearchConfig` 7718, `hoodNameOf` 7729, `teamListings` 7731, `listingsPhp` 7751, `editListingsPhp` 7755, `editSchoolsPhp` 7775, `editPeoplePhp` 7783 |
| 7791–7824 | summer camps | `OUTSIDE_AREA` 7813, `campAreas` 7814, `travelLine` 7817, `vouchLine` 7823, `seasonPill` 7824 |
| 7825–7891 | summer schedule | `lowCost` 7839, `utcDay` 7847, `plusDays` 7848, `mondayOf` 7849, `campWeeks` 7850, `summerPlan` 7877 |
| 7892–7897 | my kids' calendar | — |
| 7898–8314 | Kids' Playground | `mapHood` 7920, `HOOD_AREA` 7980, `mapArea` 7992, `mapAreas` 7993, `surpriseHoods` 8010, `kidsStar` 8047, `kidsDot` 8048, `kidsIcon` 8139, `bingoCard` 8148, `actHits` 8205, `kidsData` 8219, `kidsDataV` 8252, `kidsShowcase` 8257, `kidsHow` 8285, `kidsPage` 8296 |
| 8315–8433 | Account Features | `FEATS` 8319, `featArt` 8322, `featPage` 8354 |
| 8434–8867 | the planners in one place | `schedulesPage` 8436, `todoPage` 8504, `calendarPage` 8557, `summerSchedulePage` 8696, `summerWeeksPage` 8816 |
| 8868–9110 | a page per summer camp | `campPath` 8870, `campLink` 8872, `campAsListing` 8874, `campAges` 8875, `campPrice` 8876, `campHoursShort` 8877, `campWeeksShort` 8878, `summerBlock` 8882, `campPage` 8922, `campMovedPage` 8984, `summerCampsPage` 8998, `sponsoredPage` 9049, `freeCampsPage` 9078 |
| 9111–9149 | school closings (step P8 of the master plan; docs/closures.md) | `closuresPage` 9118, `closuresAnswerPage` 9142 |
| 9150–9228 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 9157, `followMini` 9163, `datesPage` 9169 |
| 9229–9264 | weekend classes | `weekendAreas` 9234, `weekendByArea` 9235, `weekendRow` 9236, `weekendPage` 9241 |
| 9265–9357 | all programs | `allProgramsPage` 9270, `notFoundPage` 9348 |
| 9358–9570 | write | `write` 9360 |

## src/server/groups-api.php (8586 lines)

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
| 1541–1577 | numbers by school, and where a sign-up came from (step P9a;… | `signup_source` 1547, `planned_today` 1553, `days_from` 1557, `families_active` 1560, `school_numbers` 1567 |
| 1578–1698 | co-parents | `home_id` 1587, `household` 1588, `in_list` 1594, `home_user` 1595, `named` 1600, `coparent_out` 1602, `send_coparent_invite` 1621, `me_out` 1639, `has_family` 1654, `is_admin` 1662, `team_pages` 1671, `role_of` 1695 |
| 1699–1732 | directors | `listings` 1703, `base_domain` 1708, `email_domain` 1713, `stats_of` 1718 |
| 1733–2004 | notifications on a phone or computer (web push) | `meta_get` 1738, `meta_set` 1739, `b64u_dec` 1740, `ec_point` 1744, `vapid` 1748, `push_endpoint_ok` 1768, `push_state` 1778, `push_send` 1784, `push_to_user` 1826, `push_feed` 1837, `event_fits` 1846, `push_events` 1862, `push_due` 1901, `push_note` 1934, `push_ahead` 1954, `alerts_tally` 1969, `push_run` 1977 |
| 2005–2206 | premium listings | `premium_mode` 2009, `is_premium` 2014, `events_on` 2024, `events_rules` 2025, `events_limit` 2026, `events_used` 2034, `holds` 2039, `premium_shows` 2043, `photos_public` 2048, `photos_of` 2053, `social_url` 2062, `post_url` 2077, `extra_live` 2082, `extras_out` 2089, `stats_more` 2102, `premium_out` 2120, `claim_out` 2140, `space_of` 2198, `photo_live` 2203, `photo_file` 2206 |
| 2207–2323 | a manager's own fields | `manager_fields_mode` 2222, `claim_by_domain` 2224, `lf_time` 2229, `lf_day_names` 2234, `told_sum` 2243, `lf_apply` 2250, `repo_json` 2257, `lf_publish` 2264, `my_claims` 2319 |
| 2324–2616 | more of the listing in the manager's own tools (step M2) | `more_fields_on` 2335, `lf_mins` 2339, `lf_clock` 2341, `lf_span` 2349, `lf_md` 2357, `lf_join` 2358, `lf_monday` 2359, `lf_session` 2362, `lf_weeks_line` 2369, `more_district_days` 2374, `lf_link_opens` 2386, `more_old` 2406, `more_part` 2419, `more_send` 2587 |
| 2617–2809 | a manager's written update, read back to them (step M1) | `readback_on` 2626, `readback_days` 2627, `readback_runs` 2628, `readback_ctx` 2630, `readback_state` 2635, `readback_says` 2648, `readback_files` 2653, `readback_take` 2679, `readback_tell_owner` 2707, `readback_token` 2719, `readback_check` 2721, `readback_mail` 2728, `readback_sweep` 2761, `readback_confirm` 2775, `readback_fix` 2797, `readback_out` 2805 |
| 2810–2846 | asking for a school that isn't covered yet | `school_ask_on` 2814, `tell_owner` 2841 |
| 2847–3033 | asks | `request_on` 2863, `request_rule` 2871, `request_serves` 2879, `request_home` 2885, `request_days` 2890, `request_answer_of` 2895, `request_view` 2901, `request_make` 2915, `requests_out` 2940, `requests_for_listing` 2949, `requests_tell` 2973, `requests_run` 3009 |
| 3034–3319 | school closings and surprise early dismissals (step P8; docs/closures.md) | `closures_cfg` 3044, `closures_now` 3052, `closures_watch_on` 3053, `closures_families_on` 3054, `closures_school_ok` 3056, `closures_event_out` 3060, `closures_live` 3065, `closures_policy_of` 3067, `closures_programs` 3072, `closures_token` 3082, `closures_check` 3083, `closures_how` 3094, `closures_publish` 3101, `closures_watch` 3128, `closures_send` 3188, `closures_words` 3247, `closures_mail_parent` 3253, `closures_mail_roll` 3269, `closures_mail_fix` 3295, `closures_out` 3306 |
| 3320–3568 | emails to the people who run a listing | `listing_url` 3327, `listing_plain` 3328, `mgr_holders` 3330, `mgr_send` 3341, `mgr_next` 3363, `mgr_asks` 3374, `listing_page_on` 3379, `listing_look` 3384, `mgr_prompt` 3394, `mgr_plural` 3418, `mgr_numbers` 3420, `mgr_run` 3434 |
| 3569–3630 | a new account | `owner_note_mode` 3576, `signup_note` 3583, `signup_named` 3595, `signup_catchup` 3602, `signup_digest` 3611 |
| 3631–3998 | the private queue (scaling plan, Phase 2) | `ops_repo` 3659, `queue_ctx` 3660, `queue_run` 3670, `queue_outcomes` 3690, `queue_apply` 3723, `review_after_outcome` 3765, `queue_settle_proposal` 3771, `queue_merges` 3780, `queue_tell` 3812, `queue_reply` 3832, `answer_copies_on` 3845, `answer_copy` 3846, `queue_missing_words` 3865, `queue_reply_parts` 3874 |
| 3999–4272 | the mailbox (scaling plan, Phase 5) | `people_mail` 4013, `outreach_mode` 4020, `mail_key` 4028, `mail_shared_key` 4030, `mail_auth` 4039, `mail_id_str` 4047, `mail_text_in` 4049, `mail_first_name` 4055, `mail_store` 4058, `mail_draft` 4112, `mail_after_outcome` 4129, `mail_answer` 4140, `mail_answer_text` 4149, `mail_beat` 4193, `mail_state` 4214, `outreach_copy` 4228 |
| 4273–4389 | reviews and what managers add (scaling plan, Phase 6) | `mod_cfg` 4279, `mod_private` 4280, `review_fresh_mode` 4283, `listing_names` 4288, `content_mode` 4291, `claim_code_on` 4298, `mask_email` 4304, `content_decisions` 4309, `content_apply` 4339, `content_publish` 4369 |
| 4390–4622 | events from listings (step B1 of the master plan; docs/events.md) | `event_rule_words` 4398, `event_hold_words` 4417, `event_built` 4423, `event_state_words` 4425, `event_live_by` 4445, `events_out` 4461, `event_geocode` 4494, `event_from_form` 4516, `event_slug` 4598, `event_pass` 4604, `event_apply` 4612 |
| 4623–4766 | ↳ the pull requests | `event_pull_state` 4625, `event_pull_merged` 4634, `event_pull_closed` 4638, `event_pull_drop` 4642, `events_publish` 4651, `event_queue_item` 4713, `event_clean` 4721, `events_changed` 4732, `events_run` 4749 |
| 4767–4995 | following events, adding them, and what is ahead (step B3; docs/events.md,… | `events_follow_on` 4772, `events_today` 4773, `event_mark_name` 4781, `events_now` 4792, `event_told_facts` 4808, `event_when` 4809, `event_put` 4812, `muted_keys` 4827, `events_autofill` 4835, `events_autofill_all` 4846, `events_marks` 4856, `events_mine` 4863, `events_followed` 4883, `events_feed` 4889, `push_why` 4897, `events_ahead` 4911, `event_tell` 4941, `events_tell` 4971 |
| 4996–5419 | bringing events in from a page or a sheet (step B2; docs/events.md,… | `events_import_on` 5006, `ev_sheets_key` 5021, `events_sheet_template` 5026, `events_sheet_on` 5027, `events_import_for` 5029, `ev_match_key` 5031, `ev_asked_sum` 5034, `event_link_page` 5038, `ev_page_has_date` 5060, `ev_sheet_fetch` 5069, `ev_sheet_id` 5083, `ev_found_entry` 5088, `ev_found_merge` 5149, `ev_found_mail` 5200, `ev_page_take` 5221, `events_files` 5254, `ev_sheet_read` 5281, `ev_sheet_date` 5332, `ev_sheet_time` 5340, `ev_sheet_kind` 5348, `ev_sheet_why` 5355, `events_sheets_run` 5363, `ev_source_out` 5373, `ev_found_out` 5383, `ev_ask_out` 5391, `event_cancel_row` 5404 |
| 5420–5674 | payments through Stripe, and the Sponsored page (step P7) | `stripe_secret` 5434, `stripe_verify` 5441, `stripe_link_kind` 5457, `stripe_listing` 5464, `stripe_period_end` 5466, `stripe_invoice_sub` 5472, `premium_by_stripe` 5478, `premium_sweep` 5487, `claim_holders` 5497, `premium_billing` 5498, `stripe_tell` 5505, `stripe_apply` 5539, `stripe_hook` 5590, `sponsor_on` 5614, `day_text` 5616, `sponsor_season` 5619, `sponsor_test_kind` 5628, `sponsor_own_season` 5635, `sponsor_paid` 5643, `sponsor_taken_off` 5646, `sponsor_keys` 5649, `sponsor_out` 5663 |
| 5675–6168 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 5683, `ap_github_ready` 5690, `summary_on` 5691, `owner_push` 5698, `publish_watch` 5711, `staging_watch` 5737, `code_watch` 5744, `code_review_run` 5765, `code_review_files` 5773, `code_review_queue` 5798, `sum_plural` 5823, `sum_when` 5824, `owner_summary` 5826, `sign_in` 6015, `http_get` 6050, `google_email` 6063, `edit_key_state` 6088, `edit_key_out` 6123, `year_end` 6128 |
| 6169–8586 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 6174 |
| one more for an event (step B1) | `POST event_hit` 6192 |
| is everything working? | `GET health` 6204 |
| signing in | `POST login_start` 6214, `POST login_finish` 6243, `POST login_google` 6267, `POST email_start` 6278, `POST email_finish` 6305, `GET me` 6340, `GET school_ask` 6348, `POST school_ask` 6354, `POST logout` 6362, `POST logout_all` 6369, `POST set_name` 6377, `POST basics` 6388, `POST phone_save` 6409, `POST hood_save` 6417 |
| following and favorites | `GET marks` 6427, `POST follow` 6434 |
| an event on My kids' calendar (step B3) | `POST event_add` 6457, `POST event_remove` 6468 |
| asks (Phase 14, Part 1) | `POST request_add` 6477, `POST request_stop` 6483, `POST request_answer` 6492 |
| stopping from an email, with no sign-in | `GET stopped` 6511, `POST stop` 6523, `POST unmute` 6558, `POST follow_synced` 6567, `POST follow_clear` 6580, `POST fav` 6586, `POST listed` 6599 |
| co-parents | `POST coparent_invite` 6608, `POST coparent_resend` 6622, `POST coparent_cancel` 6631, `POST coparent_accept` 6637, `POST coparent_end` 6685, `POST delete_account` 6698 |
| payments through Stripe (step P7) | `POST stripe_hook` 6713, `GET sponsored` 6721, `POST sponsored_hit` 6735, `POST premium_free` 6754 |
| directors | `GET claimed` 6771, `GET photo` 6793, `GET extras` 6817 |
| notifications | `GET push_key` 6826, `POST push_on` 6833, `POST push_off` 6851, `POST push_mode` 6861, `POST push_test` 6870, `POST push_run` 6882 |
| reviews (scaling plan, Phase 6) | `POST review_add` 6942, `GET review_check` 6988, `GET told_check` 7006, `GET event_check` 7027, `GET code_check` 7043 |
| a manager's update, read back to them (step M1) | `GET readback_view` 7057, `POST readback_answer` 7065, `GET photo_look` 7099 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 7120, `POST claim_code_finish` 7166 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 7206, `POST mail_out` 7216, `POST mail_sent` 7236, `POST outreach_copy` 7253, `POST ask` 7261 |
| events (step B1; docs/events.md) | `POST event_save` 7300, `POST event_cancel` 7349, `POST event_source` 7363, `POST event_source_check` 7412, `POST event_approve` 7435, `POST event_skip` 7483, `POST event_answer` 7497, `POST extra_save` 7524, `POST extra_drop` 7613, `POST photo_add` 7622, `POST photo_drop` 7669, `GET claims` 7683, `POST spots_hide` 7692, `POST mgr_mail` 7700, `POST claim_add` 7710, `POST claim_drop` 7762, `POST premium_ask` 7772, `POST space_set` 7797 |
| school closings (step P8; docs/closures.md) | `GET closures` 7815, `POST closures_watch` 7822, `POST closure_policy` 7831, `GET closure_answer` 7848, `POST closure_answer` 7859, `POST closure_optin` 7876, `POST closure_test` 7889, `POST edit_add` 7899 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 7922 |
| more of the listing in the manager's own tools (step M2; see "more of the… | `POST listing_more` 7995 |
| a profile | `GET profile` 8011, `GET plan_keys` 8019 |
| the passport | `GET passport` 8046, `POST passport_save` 8050, `POST passport_reset` 8077, `POST school_save` 8096, `POST grades_save` 8106, `POST ages_save` 8119, `POST kids_save` 8133, `POST week_save` 8160, `POST week_delete` 8180, `POST summer_save` 8195, `POST summer_delete` 8206, `POST daysoff_save` 8213, `POST daysoff_delete` 8224, `POST share_one` 8232 |
| groups | `POST group_create` 8277, `POST group_peek` 8295, `POST group_join` 8310, `POST invite_add` 8363, `POST invite_remove` 8386, `POST kid_save` 8397, `POST sync` 8428, `POST kid_delete` 8459, `GET group` 8468, `GET group_who` 8499, `POST group_named` 8512, `POST member_decide` 8521, `POST group_leave` 8545, `POST group_code` 8557, `POST group_rename` 8566, `POST group_delete` 8576 |
