# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (9359 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–36 | (top of the file) | `readJson` 20, `STAGING_URL` 36 |
| 37–197 | switches | `switchOn` 127, `ageStep` 145, `gradesToAges` 147, `agesBetween` 148, `notPosted` 162, `typeIcon` 196 |
| 198–269 | site copy | `copyId` 204, `emailId` 210, `isRemoved` 221, `T` 222, `copyNow` 235, `emailCopy` 240, `dropEmpty` 253, `stamp` 261, `sharePagePath` 265, `sharePageStamp` 267 |
| 270–291 | helpers | `esc` 271, `link` 272, `expandGrades` 278, `longDate` 285, `checkedOn` 288, `checkedLine` 289, `telHref` 290 |
| 292–316 | validation | `isUrl` 316 |
| 317–711 | links out to programs | `outUrl` 325, `bareHost` 333, `ownHosts` 335, `howToRead` 421, `flat` 423, `namesSchool` 424, `checkList` 427, `isIso` 521, `okDays` 522, `kindError` 571, `reachMiles` 612, `CAMP_GUIDES` 617, `guideOf` 618 |
| 712–761 | events from listings | — |
| 762–1100 | page shell | `correctionHref` 777, `dayScene` 782, `weekendScene` 813, `summerScene` 846, `street` 872, `getAppDialog` 911, `layout` 935 |
| 1101–1106 | calendar files for registration dates | — |
| 1107–1187 | ↳ days of the week, and days off | `daysText` 1108, `daysLine` 1109, `pickyDays` 1110, `isoAdd` 1111, `weekday` 1112, `dayDate` 1113, `closedDays` 1115, `schoolOff` 1123, `schoolLastDay` 1124, `campsOn` 1127, `nextOff` 1136, `ordinal` 1143, `ordDate` 1144, `offSpan` 1145, `lowerSeason` 1146, `offAsk` 1147, `nextOffBar` 1148, `ymd` 1151, `nextDay` 1152, `shortDate` 1153, `upcomingDates` 1154, `dateKind` 1157, `kindTag` 1159, `calTitle` 1160, `calDetails` 1161, `gcalUrl` 1162, `icsText` 1167, `icsLines` 1168, `icsFile` 1169 |
| 1188–1199 | reviews | `stars` 1189, `allReviewsFor` 1190, `reviewsFor` 1191, `kidReviewsFor` 1192, `gradeWord` 1193, `kidBy` 1195, `monthYear` 1196, `schoolShort` 1197 |
| 1200–1216 | pieces shared by the program card and the program page | `gradeText` 1201, `gradeStrip` 1202, `phoneLink` 1207, `contactHtml` 1208, `registerText` 1209 |
| 1217–1275 | ↳ sign-up dates for someone signed in ("datesNeedAccount"; docs/pages.md… | `dateLocked` 1224, `gatedCls` 1225, `lockLinks` 1227, `datesLock` 1230, `gatedLd` 1239, `withGatedLd` 1240, `datesHtml` 1246, `nextTermHtml` 1250, `average` 1257, `reviewItems` 1258, `reviewsBlock` 1260, `sourceLinks` 1268, `programPath` 1269, `fullName` 1271 |
| 1276–1312 | neighborhoods | `hoodSlug` 1279, `dayLabel` 1281, `daySlug` 1282, `dayPath` 1283, `schoolHoods` 1284, `programHoods` 1285, `hoods` 1287, `hoodPath` 1294, `hoodLinks` 1295, `plural` 1296, `schoolRow` 1299, `haystack` 1309 |
| 1313–1430 | where things are | `coordsOf` 1319, `milesApart` 1326, `placesOf` 1329, `NEAR_HOODS` 1339, `milesFrom` 1383, `milesText` 1384, `kindsOf` 1385, `saysHelp` 1390, `offersHelp` 1391, `costKinds` 1392, `freeOnlyFor` 1396, `schoolRun` 1399, `campOnly` 1404, `clubGrades` 1406, `clubsOfType` 1407, `clubDays` 1409, `clubBrief` 1410, `clubsByType` 1411, `itemAttrs` 1413, `typeTags` 1414, `mini` 1417, `servedLines` 1419, `programRow` 1423 |
| 1431–1599 | one row for every list | `offBreaks` 1439, `campAgeList` 1445, `shapeFor` 1446, `listRow` 1450, `heroGo` 1483, `planLine` 1486, `nearRow` 1497, `nearMap` 1498, `sortedSchools` 1507, `focusOn` 1508, `schoolSelect` 1509, `focusCard` 1510, `filterBar` 1536, `bulb` 1597, `noMatch` 1598 |
| 1600–1635 | program card | `card` 1601 |
| 1636–1638 | a page per program | `listNames` 1637 |
| 1639–1652 | dates by email | `longDay` 1650, `sendOn` 1652 |
| 1653–1687 | ↳ this week at a school | `weekMonday` 1657, `earlyWhat` 1662, `schoolWeek` 1668, `weekLabel` 1684, `thisMonday` 1686 |
| 1688–1998 | ↳ when did each date reach the site? | `phillyDay` 1694, `firstSeen` 1695, `postedOn` 1718, `dayAfter` 1719, `signupItems` 1730, `noteDays` 1744, `mailUrl` 1746, `mailLink` 1748, `leadPart` 1762, `lateAlertItems` 1808, `alertsFeed` 1838, `alertsBox` 1849, `followBox` 1885, `datesBox` 1909, `stopPage` 1912, `alertsPage` 1924, `servedBy` 1948, `servedSummary` 1950, `servedPills` 1959, `programAddress` 1963, `programTitle` 1973, `fold` 1994 |
| 1999–2230 | a program's page | `campOf` 2004, `partsOf` 2006, `runsStrip` 2008, `kindSection` 2009, `offDatesHtml` 2015, `spotItem` 2040, `spotlight` 2042, `programPage` 2051, `programsPage` 2209 |
| 2231–2320 | program types | `KIND_LIST` 2236, `ofKind` 2238, `typeCount` 2239, `liveTypes` 2240, `typeChips` 2241, `kindSections` 2244, `shapedAll` 2251, `typeSections` 2256, `pageNav` 2269, `typesPage` 2270, `typePage` 2280 |
| 2321–2346 | by day of the week | `byDayPage` 2323 |
| 2347–2355 | pages | `forSchool` 2348, `schoolChecked` 2351, `tally` 2352, `clock` 2353, `gradeSpan` 2354 |
| 2356–2406 | the school finder | `streetKey` 2358, `milesBetween` 2359, `finderData` 2364, `finderBox` 2378, `schoolsPage` 2386 |
| 2407–2894 | a page for each school that isn't covered yet | `uncoveredPath` 2416, `nearTo` 2417, `milesPill` 2418, `nearbyFor` 2419, `askPanel` 2431, `uncoveredSchoolPage` 2444, `uncoveredIndexed` 2501, `schoolRequestPage` 2504, `schoolRequestPhp` 2528, `schoolWeekSection` 2540, `schoolPage` 2578, `placeData` 2672, `placeInput` 2673, `heroNames` 2679, `offOption` 2693, `heroSearch` 2694, `homePage` 2719, `neighborhoodsPage` 2797, `neighborhoodPage` 2825 |
| 2895–3503 | terms of use | `termsPage` 2899, `privacyPage` 2995, `supportPage` 3154, `aboutPage` 3182, `suggestPage` 3255, `ideasPage` 3343, `ideasThanksPage` 3382, `thanksPage` 3388, `sendPhp` 3396, `fail` 3403, `field` 3409, `one_line` 3414 |
| 3504–3621 | contact | `contactPage` 3505, `contactThanksPage` 3555, `contactPhp` 3560, `fail` 3567, `field` 3573, `one_line` 3578 |
| 3622 | days off | — |
| 3623–3880 | a page for each day, or break, that school is closed | `fullDay` 3628, `monthDay` 3629, `dayOffPage` 3630, `daysOffBits` 3706, `offFacts` 3736, `headsUpBox` 3743, `dayCampsPage` 3747, `daysOffPage` 3789 |
| 3881–3982 | share groups (accounts, class codes) | `premiumMode` 3886, `REQUESTS` 3894, `REQUEST_RULES` 3901, `CLOSURES` 3912, `clDistrict` 3920, `clSchools` 3923, `clOff` 3924, `closuresConf` 3925, `closuresPhp` 3926, `PM_PRICE` 3935, `PM_PAY` 3945, `STRIPE_CONF` 3960 |
| 3983–4041 | what each planner looks like, for someone who hasn't signed in | `planExample` 3988 |
| 4042–4256 | the planners, for someone who hasn't signed in | `showIcon` 4063, `miniArt` 4085, `heroCta` 4087, `showExample` 4090, `planShow` 4189, `groupsAttrs` 4256 |
| 4257–4281 | directors | `baseDomain` 4263, `claimMode` 4265 |
| 4282–4634 | events from listings | `EVENTS_SHEET` 4292, `listingFrameHead` 4309, `EVENT_RULES` 4315, `eventPath` 4321, `eventHost` 4324, `stagingEvents` 4333, `eventOrder` 4343, `eventsOf` 4347, `evClock` 4352, `evTime` 4353, `evDay` 4354, `evWhen` 4355, `evWhere` 4356, `evPrice` 4357, `evFactsSum` 4360, `evAges` 4363, `evOffset` 4372, `evIso` 4373, `evUtc` 4374, `evEndUtc` 4375, `evDetails` 4376, `eventGcal` 4377, `eventIcsPath` 4378, `eventIcs` 4379, `evData` 4391, `evGone` 4392, `eventRow` 4394, `eventShape` 4404, `eventsSection` 4407, `eventLine` 4415, `hoodEvents` 4417, `eventPage` 4431, `bulletinPage` 4488, `builtEvents` 4518, `EVENTS_CONF` 4519, `daysSince` 4527, `staleTold` 4528, `asksFor` 4529, `programTile` 4535, `claimListings` 4541, `lookWhat` 4545, `lookFacts` 4546, `claimListingsBare` 4550, `moreFields` 4561, `campMoreFields` 4568, `moreDates` 4569, `listingFields` 4572, `notPostedWords` 4581, `listingTools` 4582, `photoSlot` 4591, `premiumSlot` 4594, `closureWords` 4599, `closureSlot` 4600, `closureStrip` 4603, `spaceSlot` 4605, `askSlot` 4610, `askRowSlot` 4618, `claimedMark` 4625, `jumpNav` 4627, `accountHoods` 4629, `groupsScript` 4634 |
| 4635–4889 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4639, `artChip` 4641, `artBox` 4642, `artKid` 4644, `artYearRibbon` 4647, `artPencil` 4657, `artListingKept` 4659, `artStar` 4695, `artBulb` 4696, `artPin` 4697, `artCloudQ` 4698, `artRow` 4700, `accountArt` 4703, `accountPage` 4785, `profilePage` 4870, `movedPage` 4882 |
| 4890–6441 | for the people who manage a program | `CLAIM_GETS` 4892, `CLAIM_GETS_ALL` 4893, `claimDemo` 4901, `directorsPage` 4941, `premiumPage` 5022, `claimWhyOptions` 5168, `claimWords` 5169, `editClaimsPhp` 5199, `cl_pager` 5370, `tell` 5418, `groupsInfo` 5774, `joinPage` 5779, `groupPage` 5798, `groupsApiPhp` 5810, `queuePhp` 5832, `mailPhp` 5835, `readbackPhp` 5839, `contentPhp` 5858, `eventsPhp` 5861, `MODERATION` 5864, `emailHidden` 5879, `phpCopy` 5888, `phpCallArgs` 5922, `checkSendIds` 5946, `boardPage` 5951, `rvNames` 6164, `reviewPage` 6165, `reviewPolicyPage` 6252, `reviewThanksPage` 6298, `reviewNoScriptPhp` 6310, `reviewPhp` 6320, `fail` 6332, `field` 6338, `one_line` 6343 |
| 6442–6562 | sending mail | `pas_mail_key` 6448, `pas_mail_via` 6456, `pas_mail_note` 6458, `pas_mail_state` 6471, `pas_mail_week` 6476, `pas_mail_kind` 6484, `pas_postmark` 6487, `pas_mail_via` 6516, `pas_mail_note` 6517, `pas_mail_state` 6518, `pas_mail_week` 6519, `pas_mail_kind` 6520, `pas_postmark` 6521, `mailerPhp` 6523, `apiFunctionsPhp` 6529, `apiConstsPhp` 6543, `sentCountPhp` 6554 |
| 6563–6615 | a staging copy's server code (step S1 of the master plan;… | `STAGING_PARTS` 6567, `stagingPart` 6581, `stagingSwap` 6584, `stagingFile` 6605 |
| 6616–6840 | edit mode | `teamGroups` 6692, `editAuthPhp` 6697, `edit_key` 6702, `edit_db` 6718, `edit_account` 6746, `edit_admin` 6769, `edit_row_can` 6777, `edit_editor` 6786, `edit_signed_in` 6803, `edit_owner` 6807, `edit_can` 6811, `edit_can_any` 6819, `edit_pages` 6826, `edit_open` 6834 |
| 6841–7393 | the admin's own frame (step A10 of the master plan; docs/setup.md, "Site… | `adminFramePhp` 6848, `admin_groups` 6852, `admin_counts` 6860, `admin_side` 6889, `adminLayout` 6912, `editSignInPage` 6964, `editIndexPhp` 6978, `editStatsPhp` 7001, `editRequestsPhp` 7140, `editEmails` 7221, `emailTestLines` 7223, `editEmailsPage` 7224, `editEmailsPhp` 7237, `email_test_allowed` 7252, `email_test_send` 7264, `editSentPhp` 7301, `editPage` 7319, `editPhp` 7378, `ghPhp` 7392 |
| 7394–7470 | the research runs' queue | `editQueuePhp` 7395 |
| 7471–7588 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 7477, `editAutopilotPage` 7480, `editNeedsPhp` 7501, `editClosuresPhp` 7505, `editAutopilotPhp` 7510, `switchesConfig` 7513, `editSwitchesPhp` 7521, `editHomePhp` 7522, `homeSearchConfig` 7525, `hoodNameOf` 7536, `teamListings` 7538, `listingsPhp` 7558, `editListingsPhp` 7562, `editPeoplePhp` 7581 |
| 7589–7622 | summer camps | `OUTSIDE_AREA` 7611, `campAreas` 7612, `travelLine` 7615, `vouchLine` 7621, `seasonPill` 7622 |
| 7623–7689 | summer schedule | `lowCost` 7637, `utcDay` 7645, `plusDays` 7646, `mondayOf` 7647, `campWeeks` 7648, `summerPlan` 7675 |
| 7690–7695 | my kids' calendar | — |
| 7696–8112 | Kids' Playground | `mapHood` 7718, `HOOD_AREA` 7778, `mapArea` 7790, `mapAreas` 7791, `surpriseHoods` 7808, `kidsStar` 7845, `kidsDot` 7846, `kidsIcon` 7937, `bingoCard` 7946, `actHits` 8003, `kidsData` 8017, `kidsDataV` 8050, `kidsShowcase` 8055, `kidsHow` 8083, `kidsPage` 8094 |
| 8113–8231 | Account Features | `FEATS` 8117, `featArt` 8120, `featPage` 8152 |
| 8232–8658 | the planners in one place | `schedulesPage` 8234, `todoPage` 8302, `calendarPage` 8355, `summerSchedulePage` 8487, `summerWeeksPage` 8607 |
| 8659–8901 | a page per summer camp | `campPath` 8661, `campLink` 8663, `campAsListing` 8665, `campAges` 8666, `campPrice` 8667, `campHoursShort` 8668, `campWeeksShort` 8669, `summerBlock` 8673, `campPage` 8713, `campMovedPage` 8775, `summerCampsPage` 8789, `sponsoredPage` 8840, `freeCampsPage` 8869 |
| 8902–8940 | school closings (step P8 of the master plan; docs/closures.md) | `closuresPage` 8909, `closuresAnswerPage` 8933 |
| 8941–9019 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 8948, `followMini` 8954, `datesPage` 8960 |
| 9020–9055 | weekend classes | `weekendAreas` 9025, `weekendByArea` 9026, `weekendRow` 9027, `weekendPage` 9032 |
| 9056–9148 | all programs | `allProgramsPage` 9061, `notFoundPage` 9139 |
| 9149–9359 | write | `write` 9151 |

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
