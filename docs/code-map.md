# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (9237 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–36 | (top of the file) | `readJson` 20, `STAGING_URL` 36 |
| 37–180 | switches | `switchOn` 110, `ageStep` 128, `gradesToAges` 130, `agesBetween` 131, `notPosted` 145, `typeIcon` 179 |
| 181–252 | site copy | `copyId` 187, `emailId` 193, `isRemoved` 204, `T` 205, `copyNow` 218, `emailCopy` 223, `dropEmpty` 236, `stamp` 244, `sharePagePath` 248, `sharePageStamp` 250 |
| 253–274 | helpers | `esc` 254, `link` 255, `expandGrades` 261, `longDate` 268, `checkedOn` 271, `checkedLine` 272, `telHref` 273 |
| 275–299 | validation | `isUrl` 299 |
| 300–694 | links out to programs | `outUrl` 308, `bareHost` 316, `ownHosts` 318, `howToRead` 404, `flat` 406, `namesSchool` 407, `checkList` 410, `isIso` 504, `okDays` 505, `kindError` 554, `reachMiles` 595, `CAMP_GUIDES` 600, `guideOf` 601 |
| 695–744 | events from listings | — |
| 745–1083 | page shell | `correctionHref` 760, `dayScene` 765, `weekendScene` 796, `summerScene` 829, `street` 855, `getAppDialog` 894, `layout` 918 |
| 1084–1089 | calendar files for registration dates | — |
| 1090–1170 | ↳ days of the week, and days off | `daysText` 1091, `daysLine` 1092, `pickyDays` 1093, `isoAdd` 1094, `weekday` 1095, `dayDate` 1096, `closedDays` 1098, `schoolOff` 1106, `schoolLastDay` 1107, `campsOn` 1110, `nextOff` 1119, `ordinal` 1126, `ordDate` 1127, `offSpan` 1128, `lowerSeason` 1129, `offAsk` 1130, `nextOffBar` 1131, `ymd` 1134, `nextDay` 1135, `shortDate` 1136, `upcomingDates` 1137, `dateKind` 1140, `kindTag` 1142, `calTitle` 1143, `calDetails` 1144, `gcalUrl` 1145, `icsText` 1150, `icsLines` 1151, `icsFile` 1152 |
| 1171–1182 | reviews | `stars` 1172, `allReviewsFor` 1173, `reviewsFor` 1174, `kidReviewsFor` 1175, `gradeWord` 1176, `kidBy` 1178, `monthYear` 1179, `schoolShort` 1180 |
| 1183–1199 | pieces shared by the program card and the program page | `gradeText` 1184, `gradeStrip` 1185, `phoneLink` 1190, `contactHtml` 1191, `registerText` 1192 |
| 1200–1258 | ↳ sign-up dates for someone signed in ("datesNeedAccount"; docs/pages.md… | `dateLocked` 1207, `gatedCls` 1208, `lockLinks` 1210, `datesLock` 1213, `gatedLd` 1222, `withGatedLd` 1223, `datesHtml` 1229, `nextTermHtml` 1233, `average` 1240, `reviewItems` 1241, `reviewsBlock` 1243, `sourceLinks` 1251, `programPath` 1252, `fullName` 1254 |
| 1259–1295 | neighborhoods | `hoodSlug` 1262, `dayLabel` 1264, `daySlug` 1265, `dayPath` 1266, `schoolHoods` 1267, `programHoods` 1268, `hoods` 1270, `hoodPath` 1277, `hoodLinks` 1278, `plural` 1279, `schoolRow` 1282, `haystack` 1292 |
| 1296–1413 | where things are | `coordsOf` 1302, `milesApart` 1309, `placesOf` 1312, `NEAR_HOODS` 1322, `milesFrom` 1366, `milesText` 1367, `kindsOf` 1368, `saysHelp` 1373, `offersHelp` 1374, `costKinds` 1375, `freeOnlyFor` 1379, `schoolRun` 1382, `campOnly` 1387, `clubGrades` 1389, `clubsOfType` 1390, `clubDays` 1392, `clubBrief` 1393, `clubsByType` 1394, `itemAttrs` 1396, `typeTags` 1397, `mini` 1400, `servedLines` 1402, `programRow` 1406 |
| 1414–1582 | one row for every list | `offBreaks` 1422, `campAgeList` 1428, `shapeFor` 1429, `listRow` 1433, `heroGo` 1466, `planLine` 1469, `nearRow` 1480, `nearMap` 1481, `sortedSchools` 1490, `focusOn` 1491, `schoolSelect` 1492, `focusCard` 1493, `filterBar` 1519, `bulb` 1580, `noMatch` 1581 |
| 1583–1618 | program card | `card` 1584 |
| 1619–1621 | a page per program | `listNames` 1620 |
| 1622–1635 | dates by email | `longDay` 1633, `sendOn` 1635 |
| 1636–1670 | ↳ this week at a school | `weekMonday` 1640, `earlyWhat` 1645, `schoolWeek` 1651, `weekLabel` 1667, `thisMonday` 1669 |
| 1671–1981 | ↳ when did each date reach the site? | `phillyDay` 1677, `firstSeen` 1678, `postedOn` 1701, `dayAfter` 1702, `signupItems` 1713, `noteDays` 1727, `mailUrl` 1729, `mailLink` 1731, `leadPart` 1745, `lateAlertItems` 1791, `alertsFeed` 1821, `alertsBox` 1832, `followBox` 1868, `datesBox` 1892, `stopPage` 1895, `alertsPage` 1907, `servedBy` 1931, `servedSummary` 1933, `servedPills` 1942, `programAddress` 1946, `programTitle` 1956, `fold` 1977 |
| 1982–2213 | a program's page | `campOf` 1987, `partsOf` 1989, `runsStrip` 1991, `kindSection` 1992, `offDatesHtml` 1998, `spotItem` 2023, `spotlight` 2025, `programPage` 2034, `programsPage` 2192 |
| 2214–2303 | program types | `KIND_LIST` 2219, `ofKind` 2221, `typeCount` 2222, `liveTypes` 2223, `typeChips` 2224, `kindSections` 2227, `shapedAll` 2234, `typeSections` 2239, `pageNav` 2252, `typesPage` 2253, `typePage` 2263 |
| 2304–2329 | by day of the week | `byDayPage` 2306 |
| 2330–2338 | pages | `forSchool` 2331, `schoolChecked` 2334, `tally` 2335, `clock` 2336, `gradeSpan` 2337 |
| 2339–2389 | the school finder | `streetKey` 2341, `milesBetween` 2342, `finderData` 2347, `finderBox` 2361, `schoolsPage` 2369 |
| 2390–2877 | a page for each school that isn't covered yet | `uncoveredPath` 2399, `nearTo` 2400, `milesPill` 2401, `nearbyFor` 2402, `askPanel` 2414, `uncoveredSchoolPage` 2427, `uncoveredIndexed` 2484, `schoolRequestPage` 2487, `schoolRequestPhp` 2511, `schoolWeekSection` 2523, `schoolPage` 2561, `placeData` 2655, `placeInput` 2656, `heroNames` 2662, `offOption` 2676, `heroSearch` 2677, `homePage` 2702, `neighborhoodsPage` 2780, `neighborhoodPage` 2808 |
| 2878–3486 | terms of use | `termsPage` 2882, `privacyPage` 2978, `supportPage` 3137, `aboutPage` 3165, `suggestPage` 3238, `ideasPage` 3326, `ideasThanksPage` 3365, `thanksPage` 3371, `sendPhp` 3379, `fail` 3386, `field` 3392, `one_line` 3397 |
| 3487–3604 | contact | `contactPage` 3488, `contactThanksPage` 3538, `contactPhp` 3543, `fail` 3550, `field` 3556, `one_line` 3561 |
| 3605 | days off | — |
| 3606–3863 | a page for each day, or break, that school is closed | `fullDay` 3611, `monthDay` 3612, `dayOffPage` 3613, `daysOffBits` 3689, `offFacts` 3719, `headsUpBox` 3726, `dayCampsPage` 3730, `daysOffPage` 3772 |
| 3864–3965 | share groups (accounts, class codes) | `premiumMode` 3869, `REQUESTS` 3877, `REQUEST_RULES` 3884, `CLOSURES` 3895, `clDistrict` 3903, `clSchools` 3906, `clOff` 3907, `closuresConf` 3908, `closuresPhp` 3909, `PM_PRICE` 3918, `PM_PAY` 3928, `STRIPE_CONF` 3943 |
| 3966–4024 | what each planner looks like, for someone who hasn't signed in | `planExample` 3971 |
| 4025–4239 | the planners, for someone who hasn't signed in | `showIcon` 4046, `miniArt` 4068, `heroCta` 4070, `showExample` 4073, `planShow` 4172, `groupsAttrs` 4239 |
| 4240–4264 | directors | `baseDomain` 4246, `claimMode` 4248 |
| 4265–4593 | events from listings | `EVENT_RULES` 4275, `eventPath` 4281, `eventHost` 4284, `stagingEvents` 4293, `eventOrder` 4303, `eventsOf` 4307, `evClock` 4312, `evTime` 4313, `evDay` 4314, `evWhen` 4315, `evWhere` 4316, `evPrice` 4317, `evFactsSum` 4320, `evAges` 4323, `evOffset` 4332, `evIso` 4333, `evUtc` 4334, `evEndUtc` 4335, `evDetails` 4336, `eventGcal` 4337, `eventIcsPath` 4338, `eventIcs` 4339, `evData` 4351, `evGone` 4352, `eventRow` 4354, `eventShape` 4364, `eventsSection` 4367, `eventLine` 4375, `hoodEvents` 4377, `eventPage` 4391, `bulletinPage` 4447, `builtEvents` 4477, `EVENTS_CONF` 4478, `daysSince` 4486, `staleTold` 4487, `asksFor` 4488, `programTile` 4494, `claimListings` 4500, `lookWhat` 4504, `lookFacts` 4505, `claimListingsBare` 4509, `moreFields` 4520, `campMoreFields` 4527, `moreDates` 4528, `listingFields` 4531, `notPostedWords` 4540, `listingTools` 4541, `photoSlot` 4550, `premiumSlot` 4553, `closureWords` 4558, `closureSlot` 4559, `closureStrip` 4562, `spaceSlot` 4564, `askSlot` 4569, `askRowSlot` 4577, `claimedMark` 4584, `jumpNav` 4586, `accountHoods` 4588, `groupsScript` 4593 |
| 4594–4848 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4598, `artChip` 4600, `artBox` 4601, `artKid` 4603, `artYearRibbon` 4606, `artPencil` 4616, `artListingKept` 4618, `artStar` 4654, `artBulb` 4655, `artPin` 4656, `artCloudQ` 4657, `artRow` 4659, `accountArt` 4662, `accountPage` 4744, `profilePage` 4829, `movedPage` 4841 |
| 4849–6394 | for the people who manage a program | `CLAIM_GETS` 4851, `CLAIM_GETS_ALL` 4852, `claimDemo` 4860, `directorsPage` 4900, `premiumPage` 4981, `claimWhyOptions` 5127, `claimWords` 5128, `editClaimsPhp` 5158, `cl_pager` 5325, `tell` 5373, `groupsInfo` 5727, `joinPage` 5732, `groupPage` 5751, `groupsApiPhp` 5763, `queuePhp` 5785, `mailPhp` 5788, `readbackPhp` 5792, `contentPhp` 5811, `eventsPhp` 5814, `MODERATION` 5817, `emailHidden` 5832, `phpCopy` 5841, `phpCallArgs` 5875, `checkSendIds` 5899, `boardPage` 5904, `rvNames` 6117, `reviewPage` 6118, `reviewPolicyPage` 6205, `reviewThanksPage` 6251, `reviewNoScriptPhp` 6263, `reviewPhp` 6273, `fail` 6285, `field` 6291, `one_line` 6296 |
| 6395–6504 | sending mail | `pas_mail_key` 6401, `pas_mail_via` 6409, `pas_mail_note` 6411, `pas_mail_state` 6424, `pas_mail_week` 6429, `pas_mail_kind` 6437, `pas_postmark` 6440, `pas_mail_via` 6469, `pas_mail_note` 6470, `pas_mail_state` 6471, `pas_mail_week` 6472, `pas_mail_kind` 6473, `pas_postmark` 6474, `mailerPhp` 6476, `apiFunctionsPhp` 6482, `sentCountPhp` 6496 |
| 6505–6557 | a staging copy's server code (step S1 of the master plan;… | `STAGING_PARTS` 6509, `stagingPart` 6523, `stagingSwap` 6526, `stagingFile` 6547 |
| 6558–6781 | edit mode | `teamGroups` 6633, `editAuthPhp` 6638, `edit_key` 6643, `edit_db` 6659, `edit_account` 6687, `edit_admin` 6710, `edit_row_can` 6718, `edit_editor` 6727, `edit_signed_in` 6744, `edit_owner` 6748, `edit_can` 6752, `edit_can_any` 6760, `edit_pages` 6767, `edit_open` 6775 |
| 6782–7331 | the admin's own frame (step A10 of the master plan; docs/setup.md, "Site… | `adminFramePhp` 6789, `admin_groups` 6793, `admin_counts` 6801, `admin_side` 6828, `adminLayout` 6851, `editSignInPage` 6902, `editIndexPhp` 6916, `editStatsPhp` 6939, `editRequestsPhp` 7078, `editEmails` 7159, `emailTestLines` 7161, `editEmailsPage` 7162, `editEmailsPhp` 7175, `email_test_allowed` 7190, `email_test_send` 7202, `editSentPhp` 7239, `editPage` 7257, `editPhp` 7316, `ghPhp` 7330 |
| 7332–7407 | the research runs' queue | `editQueuePhp` 7333 |
| 7408–7468 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 7414, `editAutopilotPage` 7417, `editNeedsPhp` 7437, `editClosuresPhp` 7441, `editAutopilotPhp` 7446, `switchesConfig` 7449, `editSwitchesPhp` 7457, `editHomePhp` 7458, `editPeoplePhp` 7461 |
| 7469–7502 | summer camps | `OUTSIDE_AREA` 7491, `campAreas` 7492, `travelLine` 7495, `vouchLine` 7501, `seasonPill` 7502 |
| 7503–7569 | summer schedule | `lowCost` 7517, `utcDay` 7525, `plusDays` 7526, `mondayOf` 7527, `campWeeks` 7528, `summerPlan` 7555 |
| 7570–7575 | my kids' calendar | — |
| 7576–7992 | Kids' Playground | `mapHood` 7598, `HOOD_AREA` 7658, `mapArea` 7670, `mapAreas` 7671, `surpriseHoods` 7688, `kidsStar` 7725, `kidsDot` 7726, `kidsIcon` 7817, `bingoCard` 7826, `actHits` 7883, `kidsData` 7897, `kidsDataV` 7930, `kidsShowcase` 7935, `kidsHow` 7963, `kidsPage` 7974 |
| 7993–8111 | Account Features | `FEATS` 7997, `featArt` 8000, `featPage` 8032 |
| 8112–8538 | the planners in one place | `schedulesPage` 8114, `todoPage` 8182, `calendarPage` 8235, `summerSchedulePage` 8367, `summerWeeksPage` 8487 |
| 8539–8781 | a page per summer camp | `campPath` 8541, `campLink` 8543, `campAsListing` 8545, `campAges` 8546, `campPrice` 8547, `campHoursShort` 8548, `campWeeksShort` 8549, `summerBlock` 8553, `campPage` 8593, `campMovedPage` 8655, `summerCampsPage` 8669, `sponsoredPage` 8720, `freeCampsPage` 8749 |
| 8782–8820 | school closings (step P8 of the master plan; docs/closures.md) | `closuresPage` 8789, `closuresAnswerPage` 8813 |
| 8821–8899 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 8828, `followMini` 8834, `datesPage` 8840 |
| 8900–8935 | weekend classes | `weekendAreas` 8905, `weekendByArea` 8906, `weekendRow` 8907, `weekendPage` 8912 |
| 8936–9028 | all programs | `allProgramsPage` 8941, `notFoundPage` 9019 |
| 9029–9237 | write | `write` 9031 |

## src/server/groups-api.php (7345 lines)

The accounts API. `build.mjs` writes it into the site as `groups/api.php`, with its settings filled in. Functions
first, then the 116 routes, which live in one `switch` on the method and action.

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
| 3316–3681 | the private queue (scaling plan, Phase 2) | `ops_repo` 3344, `queue_ctx` 3345, `queue_run` 3354, `queue_outcomes` 3373, `queue_apply` 3406, `review_after_outcome` 3448, `queue_settle_proposal` 3454, `queue_merges` 3463, `queue_tell` 3495, `queue_reply` 3515, `answer_copies_on` 3528, `answer_copy` 3529, `queue_missing_words` 3548, `queue_reply_parts` 3557 |
| 3682–3955 | the mailbox (scaling plan, Phase 5) | `people_mail` 3696, `outreach_mode` 3703, `mail_key` 3711, `mail_shared_key` 3713, `mail_auth` 3722, `mail_id_str` 3730, `mail_text_in` 3732, `mail_first_name` 3738, `mail_store` 3741, `mail_draft` 3795, `mail_after_outcome` 3812, `mail_answer` 3823, `mail_answer_text` 3832, `mail_beat` 3876, `mail_state` 3897, `outreach_copy` 3911 |
| 3956–4072 | reviews and what managers add (scaling plan, Phase 6) | `mod_cfg` 3962, `mod_private` 3963, `review_fresh_mode` 3966, `listing_names` 3971, `content_mode` 3974, `claim_code_on` 3981, `mask_email` 3987, `content_decisions` 3992, `content_apply` 4022, `content_publish` 4052 |
| 4073–4293 | events from listings (step B1 of the master plan; docs/events.md) | `event_rule_words` 4081, `event_hold_words` 4100, `event_built` 4106, `event_state_words` 4108, `event_live_by` 4128, `events_out` 4144, `event_geocode` 4165, `event_from_form` 4187, `event_slug` 4269, `event_pass` 4275, `event_apply` 4283 |
| 4294–4433 | ↳ the pull requests | `event_pull_state` 4296, `event_pull_merged` 4305, `event_pull_closed` 4309, `event_pull_drop` 4313, `events_publish` 4322, `event_queue_item` 4384, `event_clean` 4392, `events_changed` 4403, `events_run` 4417 |
| 4434–4688 | payments through Stripe, and the Sponsored page (step P7) | `stripe_secret` 4448, `stripe_verify` 4455, `stripe_link_kind` 4471, `stripe_listing` 4478, `stripe_period_end` 4480, `stripe_invoice_sub` 4486, `premium_by_stripe` 4492, `premium_sweep` 4501, `claim_holders` 4511, `premium_billing` 4512, `stripe_tell` 4519, `stripe_apply` 4553, `stripe_hook` 4604, `sponsor_on` 4628, `day_text` 4630, `sponsor_season` 4633, `sponsor_test_kind` 4642, `sponsor_own_season` 4649, `sponsor_paid` 4657, `sponsor_taken_off` 4660, `sponsor_keys` 4663, `sponsor_out` 4677 |
| 4689–5161 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 4697, `ap_github_ready` 4704, `summary_on` 4705, `owner_push` 4712, `publish_watch` 4725, `staging_watch` 4751, `code_watch` 4758, `code_review_run` 4779, `code_review_files` 4787, `code_review_queue` 4812, `sum_plural` 4837, `sum_when` 4838, `owner_summary` 4840, `sign_in` 5024, `http_get` 5057, `google_email` 5070, `edit_key_state` 5095, `edit_key_out` 5130, `year_end` 5135 |
| 5162–7345 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 5167 |
| one more for an event (step B1) | `POST event_hit` 5185 |
| is everything working? | `GET health` 5197 |
| signing in | `POST login_start` 5207, `POST login_finish` 5236, `POST login_google` 5260, `POST email_start` 5271, `POST email_finish` 5298, `GET me` 5333, `GET school_ask` 5341, `POST school_ask` 5347, `POST logout` 5355, `POST logout_all` 5362, `POST set_name` 5370, `POST basics` 5381, `POST phone_save` 5402, `POST hood_save` 5410 |
| following and favorites | `GET marks` 5420, `POST follow` 5427 |
| asks (Phase 14, Part 1) | `POST request_add` 5441, `POST request_stop` 5447, `POST request_answer` 5456 |
| stopping from an email, with no sign-in | `GET stopped` 5475, `POST stop` 5487, `POST unmute` 5518, `POST follow_synced` 5527, `POST follow_clear` 5540, `POST fav` 5546, `POST listed` 5559 |
| co-parents | `POST coparent_invite` 5568, `POST coparent_resend` 5582, `POST coparent_cancel` 5591, `POST coparent_accept` 5597, `POST coparent_end` 5643, `POST delete_account` 5656 |
| payments through Stripe (step P7) | `POST stripe_hook` 5671, `GET sponsored` 5679, `POST sponsored_hit` 5693, `POST premium_free` 5712 |
| directors | `GET claimed` 5729, `GET photo` 5751, `GET extras` 5775 |
| notifications | `GET push_key` 5784, `POST push_on` 5791, `POST push_off` 5809, `POST push_mode` 5819, `POST push_test` 5828, `POST push_run` 5840 |
| reviews (scaling plan, Phase 6) | `POST review_add` 5897, `GET review_check` 5943, `GET told_check` 5961, `GET event_check` 5982, `GET code_check` 5998 |
| a manager's update, read back to them (step M1) | `GET readback_view` 6012, `POST readback_answer` 6020, `GET photo_look` 6054 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 6075, `POST claim_code_finish` 6121 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 6161, `POST mail_out` 6171, `POST mail_sent` 6191, `POST outreach_copy` 6208, `POST ask` 6216 |
| events (step B1; docs/events.md) | `POST event_save` 6255, `POST event_cancel` 6304, `POST extra_save` 6329, `POST extra_drop` 6418, `POST photo_add` 6427, `POST photo_drop` 6474, `GET claims` 6488, `POST spots_hide` 6497, `POST mgr_mail` 6505, `POST claim_add` 6515, `POST claim_drop` 6567, `POST premium_ask` 6577, `POST space_set` 6602 |
| school closings (step P8; docs/closures.md) | `GET closures` 6620, `POST closures_watch` 6627, `POST closure_policy` 6636, `GET closure_answer` 6653, `POST closure_answer` 6664, `POST closure_optin` 6681, `POST closure_test` 6694, `POST edit_add` 6704 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 6727 |
| more of the listing in the manager's own tools (step M2; see "more of the… | `POST listing_more` 6800 |
| a profile | `GET profile` 6816, `GET plan_keys` 6824 |
| the passport | `GET passport` 6851, `POST passport_save` 6855, `POST passport_reset` 6882, `POST school_save` 6901, `POST grades_save` 6911, `POST ages_save` 6924, `POST kids_save` 6938, `POST week_save` 6965, `POST week_delete` 6984, `POST summer_save` 6999, `POST summer_delete` 7009, `POST daysoff_save` 7016, `POST daysoff_delete` 7026, `POST share_one` 7034 |
| groups | `POST group_create` 7079, `POST group_peek` 7097, `POST group_join` 7110, `POST invite_add` 7156, `POST invite_remove` 7179, `POST kid_save` 7190, `POST sync` 7220, `POST kid_delete` 7248, `GET group` 7256, `POST member_decide` 7282, `POST group_leave` 7305, `POST group_code` 7316, `POST group_rename` 7325, `POST group_delete` 7335 |
