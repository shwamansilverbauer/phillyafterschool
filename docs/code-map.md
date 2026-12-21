# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (9228 lines)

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
| 4265–4585 | events from listings | `EVENT_RULES` 4275, `eventPath` 4281, `eventHost` 4284, `stagingEvents` 4293, `eventOrder` 4303, `eventsOf` 4307, `evClock` 4312, `evTime` 4313, `evDay` 4314, `evWhen` 4315, `evWhere` 4316, `evPrice` 4317, `evFactsSum` 4320, `evAges` 4323, `evOffset` 4332, `evIso` 4333, `evUtc` 4334, `evEndUtc` 4335, `evDetails` 4336, `eventGcal` 4337, `eventIcsPath` 4338, `eventIcs` 4339, `evData` 4351, `evGone` 4352, `eventRow` 4354, `eventShape` 4364, `eventsSection` 4367, `eventLine` 4375, `hoodEvents` 4377, `eventPage` 4391, `bulletinPage` 4447, `builtEvents` 4477, `EVENTS_CONF` 4478, `daysSince` 4486, `staleTold` 4487, `asksFor` 4488, `programTile` 4494, `claimListings` 4500, `claimListingsBare` 4501, `moreFields` 4512, `campMoreFields` 4519, `moreDates` 4520, `listingFields` 4523, `notPostedWords` 4532, `listingTools` 4533, `photoSlot` 4542, `premiumSlot` 4545, `closureWords` 4550, `closureSlot` 4551, `closureStrip` 4554, `spaceSlot` 4556, `askSlot` 4561, `askRowSlot` 4569, `claimedMark` 4576, `jumpNav` 4578, `accountHoods` 4580, `groupsScript` 4585 |
| 4586–4840 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4590, `artChip` 4592, `artBox` 4593, `artKid` 4595, `artYearRibbon` 4598, `artPencil` 4608, `artListingKept` 4610, `artStar` 4646, `artBulb` 4647, `artPin` 4648, `artCloudQ` 4649, `artRow` 4651, `accountArt` 4654, `accountPage` 4736, `profilePage` 4821, `movedPage` 4833 |
| 4841–6385 | for the people who manage a program | `CLAIM_GETS` 4843, `CLAIM_GETS_ALL` 4844, `claimDemo` 4852, `directorsPage` 4892, `premiumPage` 4973, `claimWhyOptions` 5118, `claimWords` 5119, `editClaimsPhp` 5149, `cl_pager` 5316, `tell` 5364, `groupsInfo` 5718, `joinPage` 5723, `groupPage` 5742, `groupsApiPhp` 5754, `queuePhp` 5776, `mailPhp` 5779, `readbackPhp` 5783, `contentPhp` 5802, `eventsPhp` 5805, `MODERATION` 5808, `emailHidden` 5823, `phpCopy` 5832, `phpCallArgs` 5866, `checkSendIds` 5890, `boardPage` 5895, `rvNames` 6108, `reviewPage` 6109, `reviewPolicyPage` 6196, `reviewThanksPage` 6242, `reviewNoScriptPhp` 6254, `reviewPhp` 6264, `fail` 6276, `field` 6282, `one_line` 6287 |
| 6386–6495 | sending mail | `pas_mail_key` 6392, `pas_mail_via` 6400, `pas_mail_note` 6402, `pas_mail_state` 6415, `pas_mail_week` 6420, `pas_mail_kind` 6428, `pas_postmark` 6431, `pas_mail_via` 6460, `pas_mail_note` 6461, `pas_mail_state` 6462, `pas_mail_week` 6463, `pas_mail_kind` 6464, `pas_postmark` 6465, `mailerPhp` 6467, `apiFunctionsPhp` 6473, `sentCountPhp` 6487 |
| 6496–6548 | a staging copy's server code (step S1 of the master plan;… | `STAGING_PARTS` 6500, `stagingPart` 6514, `stagingSwap` 6517, `stagingFile` 6538 |
| 6549–6772 | edit mode | `teamGroups` 6624, `editAuthPhp` 6629, `edit_key` 6634, `edit_db` 6650, `edit_account` 6678, `edit_admin` 6701, `edit_row_can` 6709, `edit_editor` 6718, `edit_signed_in` 6735, `edit_owner` 6739, `edit_can` 6743, `edit_can_any` 6751, `edit_pages` 6758, `edit_open` 6766 |
| 6773–7322 | the admin's own frame (step A10 of the master plan; docs/setup.md, "Site… | `adminFramePhp` 6780, `admin_groups` 6784, `admin_counts` 6792, `admin_side` 6819, `adminLayout` 6842, `editSignInPage` 6893, `editIndexPhp` 6907, `editStatsPhp` 6930, `editRequestsPhp` 7069, `editEmails` 7150, `emailTestLines` 7152, `editEmailsPage` 7153, `editEmailsPhp` 7166, `email_test_allowed` 7181, `email_test_send` 7193, `editSentPhp` 7230, `editPage` 7248, `editPhp` 7307, `ghPhp` 7321 |
| 7323–7398 | the research runs' queue | `editQueuePhp` 7324 |
| 7399–7459 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 7405, `editAutopilotPage` 7408, `editNeedsPhp` 7428, `editClosuresPhp` 7432, `editAutopilotPhp` 7437, `switchesConfig` 7440, `editSwitchesPhp` 7448, `editHomePhp` 7449, `editPeoplePhp` 7452 |
| 7460–7493 | summer camps | `OUTSIDE_AREA` 7482, `campAreas` 7483, `travelLine` 7486, `vouchLine` 7492, `seasonPill` 7493 |
| 7494–7560 | summer schedule | `lowCost` 7508, `utcDay` 7516, `plusDays` 7517, `mondayOf` 7518, `campWeeks` 7519, `summerPlan` 7546 |
| 7561–7566 | my kids' calendar | — |
| 7567–7983 | Kids' Playground | `mapHood` 7589, `HOOD_AREA` 7649, `mapArea` 7661, `mapAreas` 7662, `surpriseHoods` 7679, `kidsStar` 7716, `kidsDot` 7717, `kidsIcon` 7808, `bingoCard` 7817, `actHits` 7874, `kidsData` 7888, `kidsDataV` 7921, `kidsShowcase` 7926, `kidsHow` 7954, `kidsPage` 7965 |
| 7984–8102 | Account Features | `FEATS` 7988, `featArt` 7991, `featPage` 8023 |
| 8103–8529 | the planners in one place | `schedulesPage` 8105, `todoPage` 8173, `calendarPage` 8226, `summerSchedulePage` 8358, `summerWeeksPage` 8478 |
| 8530–8772 | a page per summer camp | `campPath` 8532, `campLink` 8534, `campAsListing` 8536, `campAges` 8537, `campPrice` 8538, `campHoursShort` 8539, `campWeeksShort` 8540, `summerBlock` 8544, `campPage` 8584, `campMovedPage` 8646, `summerCampsPage` 8660, `sponsoredPage` 8711, `freeCampsPage` 8740 |
| 8773–8811 | school closings (step P8 of the master plan; docs/closures.md) | `closuresPage` 8780, `closuresAnswerPage` 8804 |
| 8812–8890 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 8819, `followMini` 8825, `datesPage` 8831 |
| 8891–8926 | weekend classes | `weekendAreas` 8896, `weekendByArea` 8897, `weekendRow` 8898, `weekendPage` 8903 |
| 8927–9019 | all programs | `allProgramsPage` 8932, `notFoundPage` 9010 |
| 9020–9228 | write | `write` 9022 |

## src/server/groups-api.php (7317 lines)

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
| 604–667 | email | `send_mail` 612, `t` 642, `paras` 649, `email_html` 654 |
| 668–688 | group codes | `new_code` 669, `tidy_code` 675, `code_mac` 676, `code_seal` 677, `code_open` 682 |
| 689–714 | what is kept about a child is encrypted in the file | `seal_key` 697, `seal` 698, `unseal` 705, `by_name` 713 |
| 715–743 | a child's week | `programs` 716, `schools` 729, `school_names` 730, `hoods` 739 |
| 744–767 | a phone number for texts | `phone_clean` 748, `phone_show` 753, `phone_set` 757 |
| 768–1031 | following and favorites | `mark_name` 772, `stop_code` 783, `stop_hash` 788, `stop_mark` 789, `muted` 795, `follow_kinds` 798, `only_mark` 805, `follow_on` 809, `follow_off` 823, `follow_off_all` 829, `fav_on` 833, `marks_out` 841, `clean_week` 856, `week_from_full` 876, `week_kid` 890, `week_count` 895, `week_follow` 897, `week_shares` 905, `clean_week_full` 916, `week_out` 941, `grade_list` 944, `kids_list` 946, `clean_summer` 957, `summer_out` 985, `clean_daysoff` 998, `daysoff_out` 1021 |
| 1032–1316 | the passport | `school_year` 1054, `passport_key` 1059, `passport_clean` 1060, `passport_kid` 1118, `passport_row` 1124, `passport_data` 1130, `passport_suggest` 1136, `passport_out` 1190, `program_pins` 1202, `passport_favs` 1216, `profile_out` 1222, `closures_mine` 1229, `kid_out` 1230, `membership` 1234, `invited` 1240, `not_invited` 1243, `invite_out` 1246, `send_invite` 1253, `invite_one` 1286, `need_owner` 1298, `my_groups` 1303, `ready` 1315 |
| 1317–1437 | co-parents | `home_id` 1326, `household` 1327, `in_list` 1333, `home_user` 1334, `named` 1339, `coparent_out` 1341, `send_coparent_invite` 1360, `me_out` 1378, `has_family` 1393, `is_admin` 1401, `team_pages` 1410, `role_of` 1434 |
| 1438–1471 | directors | `listings` 1442, `base_domain` 1447, `email_domain` 1452, `stats_of` 1457 |
| 1472–1686 | notifications on a phone or computer (web push) | `meta_get` 1477, `meta_set` 1478, `b64u_dec` 1479, `ec_point` 1483, `vapid` 1487, `push_endpoint_ok` 1507, `push_state` 1517, `push_send` 1523, `push_to_user` 1565, `push_feed` 1576, `push_due` 1584, `push_note` 1617, `push_ahead` 1636, `alerts_tally` 1651, `push_run` 1659 |
| 1687–1886 | premium listings | `premium_mode` 1691, `is_premium` 1696, `events_on` 1706, `events_rules` 1707, `events_limit` 1708, `events_used` 1716, `holds` 1721, `premium_shows` 1725, `photos_public` 1730, `photos_of` 1735, `social_url` 1744, `post_url` 1759, `extra_live` 1764, `extras_out` 1771, `stats_more` 1784, `premium_out` 1802, `claim_out` 1822, `space_of` 1878, `photo_live` 1883, `photo_file` 1886 |
| 1887–2003 | a manager's own fields | `manager_fields_mode` 1902, `claim_by_domain` 1904, `lf_time` 1909, `lf_day_names` 1914, `told_sum` 1923, `lf_apply` 1930, `repo_json` 1937, `lf_publish` 1944, `my_claims` 1999 |
| 2004–2296 | more of the listing in the manager's own tools (step M2) | `more_fields_on` 2015, `lf_mins` 2019, `lf_clock` 2021, `lf_span` 2029, `lf_md` 2037, `lf_join` 2038, `lf_monday` 2039, `lf_session` 2042, `lf_weeks_line` 2049, `more_district_days` 2054, `lf_link_opens` 2066, `more_old` 2086, `more_part` 2099, `more_send` 2267 |
| 2297–2489 | a manager's written update, read back to them (step M1) | `readback_on` 2306, `readback_days` 2307, `readback_runs` 2308, `readback_ctx` 2310, `readback_state` 2315, `readback_says` 2328, `readback_files` 2333, `readback_take` 2359, `readback_tell_owner` 2387, `readback_token` 2399, `readback_check` 2401, `readback_mail` 2408, `readback_sweep` 2441, `readback_confirm` 2455, `readback_fix` 2477, `readback_out` 2485 |
| 2490–2526 | asking for a school that isn't covered yet | `school_ask_on` 2494, `tell_owner` 2521 |
| 2527–2713 | asks | `request_on` 2543, `request_rule` 2551, `request_serves` 2559, `request_home` 2565, `request_days` 2570, `request_answer_of` 2575, `request_view` 2581, `request_make` 2595, `requests_out` 2620, `requests_for_listing` 2629, `requests_tell` 2653, `requests_run` 2689 |
| 2714–2999 | school closings and surprise early dismissals (step P8; docs/closures.md) | `closures_cfg` 2724, `closures_now` 2732, `closures_watch_on` 2733, `closures_families_on` 2734, `closures_school_ok` 2736, `closures_event_out` 2740, `closures_live` 2745, `closures_policy_of` 2747, `closures_programs` 2752, `closures_token` 2762, `closures_check` 2763, `closures_how` 2774, `closures_publish` 2781, `closures_watch` 2808, `closures_send` 2868, `closures_words` 2927, `closures_mail_parent` 2933, `closures_mail_roll` 2949, `closures_mail_fix` 2975, `closures_out` 2986 |
| 3000–3236 | emails to the people who run a listing | `listing_url` 3007, `listing_plain` 3008, `mgr_holders` 3010, `mgr_send` 3021, `mgr_next` 3043, `mgr_asks` 3054, `listing_page_on` 3059, `mgr_prompt` 3062, `mgr_plural` 3086, `mgr_numbers` 3088, `mgr_run` 3102 |
| 3237–3298 | a new account | `owner_note_mode` 3244, `signup_note` 3251, `signup_named` 3263, `signup_catchup` 3270, `signup_digest` 3279 |
| 3299–3664 | the private queue (scaling plan, Phase 2) | `ops_repo` 3327, `queue_ctx` 3328, `queue_run` 3337, `queue_outcomes` 3356, `queue_apply` 3389, `review_after_outcome` 3431, `queue_settle_proposal` 3437, `queue_merges` 3446, `queue_tell` 3478, `queue_reply` 3498, `answer_copies_on` 3511, `answer_copy` 3512, `queue_missing_words` 3531, `queue_reply_parts` 3540 |
| 3665–3938 | the mailbox (scaling plan, Phase 5) | `people_mail` 3679, `outreach_mode` 3686, `mail_key` 3694, `mail_shared_key` 3696, `mail_auth` 3705, `mail_id_str` 3713, `mail_text_in` 3715, `mail_first_name` 3721, `mail_store` 3724, `mail_draft` 3778, `mail_after_outcome` 3795, `mail_answer` 3806, `mail_answer_text` 3815, `mail_beat` 3859, `mail_state` 3880, `outreach_copy` 3894 |
| 3939–4055 | reviews and what managers add (scaling plan, Phase 6) | `mod_cfg` 3945, `mod_private` 3946, `review_fresh_mode` 3949, `listing_names` 3954, `content_mode` 3957, `claim_code_on` 3964, `mask_email` 3970, `content_decisions` 3975, `content_apply` 4005, `content_publish` 4035 |
| 4056–4276 | events from listings (step B1 of the master plan; docs/events.md) | `event_rule_words` 4064, `event_hold_words` 4083, `event_built` 4089, `event_state_words` 4091, `event_live_by` 4111, `events_out` 4127, `event_geocode` 4148, `event_from_form` 4170, `event_slug` 4252, `event_pass` 4258, `event_apply` 4266 |
| 4277–4416 | ↳ the pull requests | `event_pull_state` 4279, `event_pull_merged` 4288, `event_pull_closed` 4292, `event_pull_drop` 4296, `events_publish` 4305, `event_queue_item` 4367, `event_clean` 4375, `events_changed` 4386, `events_run` 4400 |
| 4417–4671 | payments through Stripe, and the Sponsored page (step P7) | `stripe_secret` 4431, `stripe_verify` 4438, `stripe_link_kind` 4454, `stripe_listing` 4461, `stripe_period_end` 4463, `stripe_invoice_sub` 4469, `premium_by_stripe` 4475, `premium_sweep` 4484, `claim_holders` 4494, `premium_billing` 4495, `stripe_tell` 4502, `stripe_apply` 4536, `stripe_hook` 4587, `sponsor_on` 4611, `day_text` 4613, `sponsor_season` 4616, `sponsor_test_kind` 4625, `sponsor_own_season` 4632, `sponsor_paid` 4640, `sponsor_taken_off` 4643, `sponsor_keys` 4646, `sponsor_out` 4660 |
| 4672–5144 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 4680, `ap_github_ready` 4687, `summary_on` 4688, `owner_push` 4695, `publish_watch` 4708, `staging_watch` 4734, `code_watch` 4741, `code_review_run` 4762, `code_review_files` 4770, `code_review_queue` 4795, `sum_plural` 4820, `sum_when` 4821, `owner_summary` 4823, `sign_in` 5007, `http_get` 5040, `google_email` 5053, `edit_key_state` 5078, `edit_key_out` 5113, `year_end` 5118 |
| 5145–7317 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 5150 |
| one more for an event (step B1) | `POST event_hit` 5168 |
| is everything working? | `GET health` 5180 |
| signing in | `POST login_start` 5190, `POST login_finish` 5219, `POST login_google` 5243, `POST email_start` 5254, `POST email_finish` 5281, `GET me` 5316, `GET school_ask` 5324, `POST school_ask` 5330, `POST logout` 5338, `POST logout_all` 5345, `POST set_name` 5353, `POST basics` 5364, `POST phone_save` 5385, `POST hood_save` 5393 |
| following and favorites | `GET marks` 5403, `POST follow` 5410 |
| asks (Phase 14, Part 1) | `POST request_add` 5424, `POST request_stop` 5430, `POST request_answer` 5439 |
| stopping from an email, with no sign-in | `GET stopped` 5458, `POST stop` 5470, `POST unmute` 5501, `POST follow_synced` 5510, `POST follow_clear` 5523, `POST fav` 5529, `POST listed` 5542 |
| co-parents | `POST coparent_invite` 5551, `POST coparent_resend` 5565, `POST coparent_cancel` 5574, `POST coparent_accept` 5580, `POST coparent_end` 5626, `POST delete_account` 5639 |
| payments through Stripe (step P7) | `POST stripe_hook` 5654, `GET sponsored` 5662, `POST sponsored_hit` 5676, `POST premium_free` 5695 |
| directors | `GET claimed` 5712, `GET photo` 5734, `GET extras` 5758 |
| notifications | `GET push_key` 5767, `POST push_on` 5774, `POST push_off` 5792, `POST push_mode` 5802, `POST push_test` 5811, `POST push_run` 5823 |
| reviews (scaling plan, Phase 6) | `POST review_add` 5880, `GET review_check` 5926, `GET told_check` 5944, `GET event_check` 5965, `GET code_check` 5981 |
| a manager's update, read back to them (step M1) | `GET readback_view` 5995, `POST readback_answer` 6003, `GET photo_look` 6037 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 6058, `POST claim_code_finish` 6104 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 6144, `POST mail_out` 6154, `POST mail_sent` 6174, `POST outreach_copy` 6191, `POST ask` 6199 |
| events (step B1; docs/events.md) | `POST event_save` 6238, `POST event_cancel` 6287, `POST extra_save` 6312, `POST extra_drop` 6401, `POST photo_add` 6410, `POST photo_drop` 6457, `GET claims` 6471, `POST mgr_mail` 6477, `POST claim_add` 6487, `POST claim_drop` 6539, `POST premium_ask` 6549, `POST space_set` 6574 |
| school closings (step P8; docs/closures.md) | `GET closures` 6592, `POST closures_watch` 6599, `POST closure_policy` 6608, `GET closure_answer` 6625, `POST closure_answer` 6636, `POST closure_optin` 6653, `POST closure_test` 6666, `POST edit_add` 6676 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 6699 |
| more of the listing in the manager's own tools (step M2; see "more of the… | `POST listing_more` 6772 |
| a profile | `GET profile` 6788, `GET plan_keys` 6796 |
| the passport | `GET passport` 6823, `POST passport_save` 6827, `POST passport_reset` 6854, `POST school_save` 6873, `POST grades_save` 6883, `POST ages_save` 6896, `POST kids_save` 6910, `POST week_save` 6937, `POST week_delete` 6956, `POST summer_save` 6971, `POST summer_delete` 6981, `POST daysoff_save` 6988, `POST daysoff_delete` 6998, `POST share_one` 7006 |
| groups | `POST group_create` 7051, `POST group_peek` 7069, `POST group_join` 7082, `POST invite_add` 7128, `POST invite_remove` 7151, `POST kid_save` 7162, `POST sync` 7192, `POST kid_delete` 7220, `GET group` 7228, `POST member_decide` 7254, `POST group_leave` 7277, `POST group_code` 7288, `POST group_rename` 7297, `POST group_delete` 7307 |
