# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (9217 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–36 | (top of the file) | `readJson` 20, `STAGING_URL` 36 |
| 37–174 | switches | `switchOn` 104, `ageStep` 122, `gradesToAges` 124, `agesBetween` 125, `notPosted` 139, `typeIcon` 173 |
| 175–246 | site copy | `copyId` 181, `emailId` 187, `isRemoved` 198, `T` 199, `copyNow` 212, `emailCopy` 217, `dropEmpty` 230, `stamp` 238, `sharePagePath` 242, `sharePageStamp` 244 |
| 247–268 | helpers | `esc` 248, `link` 249, `expandGrades` 255, `longDate` 262, `checkedOn` 265, `checkedLine` 266, `telHref` 267 |
| 269–293 | validation | `isUrl` 293 |
| 294–688 | links out to programs | `outUrl` 302, `bareHost` 310, `ownHosts` 312, `howToRead` 398, `flat` 400, `namesSchool` 401, `checkList` 404, `isIso` 498, `okDays` 499, `kindError` 548, `reachMiles` 589, `CAMP_GUIDES` 594, `guideOf` 595 |
| 689–738 | events from listings | — |
| 739–1077 | page shell | `correctionHref` 754, `dayScene` 759, `weekendScene` 790, `summerScene` 823, `street` 849, `getAppDialog` 888, `layout` 912 |
| 1078–1083 | calendar files for registration dates | — |
| 1084–1164 | ↳ days of the week, and days off | `daysText` 1085, `daysLine` 1086, `pickyDays` 1087, `isoAdd` 1088, `weekday` 1089, `dayDate` 1090, `closedDays` 1092, `schoolOff` 1100, `schoolLastDay` 1101, `campsOn` 1104, `nextOff` 1113, `ordinal` 1120, `ordDate` 1121, `offSpan` 1122, `lowerSeason` 1123, `offAsk` 1124, `nextOffBar` 1125, `ymd` 1128, `nextDay` 1129, `shortDate` 1130, `upcomingDates` 1131, `dateKind` 1134, `kindTag` 1136, `calTitle` 1137, `calDetails` 1138, `gcalUrl` 1139, `icsText` 1144, `icsLines` 1145, `icsFile` 1146 |
| 1165–1176 | reviews | `stars` 1166, `allReviewsFor` 1167, `reviewsFor` 1168, `kidReviewsFor` 1169, `gradeWord` 1170, `kidBy` 1172, `monthYear` 1173, `schoolShort` 1174 |
| 1177–1193 | pieces shared by the program card and the program page | `gradeText` 1178, `gradeStrip` 1179, `phoneLink` 1184, `contactHtml` 1185, `registerText` 1186 |
| 1194–1252 | ↳ sign-up dates for someone signed in ("datesNeedAccount"; docs/pages.md… | `dateLocked` 1201, `gatedCls` 1202, `lockLinks` 1204, `datesLock` 1207, `gatedLd` 1216, `withGatedLd` 1217, `datesHtml` 1223, `nextTermHtml` 1227, `average` 1234, `reviewItems` 1235, `reviewsBlock` 1237, `sourceLinks` 1245, `programPath` 1246, `fullName` 1248 |
| 1253–1289 | neighborhoods | `hoodSlug` 1256, `dayLabel` 1258, `daySlug` 1259, `dayPath` 1260, `schoolHoods` 1261, `programHoods` 1262, `hoods` 1264, `hoodPath` 1271, `hoodLinks` 1272, `plural` 1273, `schoolRow` 1276, `haystack` 1286 |
| 1290–1407 | where things are | `coordsOf` 1296, `milesApart` 1303, `placesOf` 1306, `NEAR_HOODS` 1316, `milesFrom` 1360, `milesText` 1361, `kindsOf` 1362, `saysHelp` 1367, `offersHelp` 1368, `costKinds` 1369, `freeOnlyFor` 1373, `schoolRun` 1376, `campOnly` 1381, `clubGrades` 1383, `clubsOfType` 1384, `clubDays` 1386, `clubBrief` 1387, `clubsByType` 1388, `itemAttrs` 1390, `typeTags` 1391, `mini` 1394, `servedLines` 1396, `programRow` 1400 |
| 1408–1576 | one row for every list | `offBreaks` 1416, `campAgeList` 1422, `shapeFor` 1423, `listRow` 1427, `heroGo` 1460, `planLine` 1463, `nearRow` 1474, `nearMap` 1475, `sortedSchools` 1484, `focusOn` 1485, `schoolSelect` 1486, `focusCard` 1487, `filterBar` 1513, `bulb` 1574, `noMatch` 1575 |
| 1577–1612 | program card | `card` 1578 |
| 1613–1615 | a page per program | `listNames` 1614 |
| 1616–1629 | dates by email | `longDay` 1627, `sendOn` 1629 |
| 1630–1664 | ↳ this week at a school | `weekMonday` 1634, `earlyWhat` 1639, `schoolWeek` 1645, `weekLabel` 1661, `thisMonday` 1663 |
| 1665–1975 | ↳ when did each date reach the site? | `phillyDay` 1671, `firstSeen` 1672, `postedOn` 1695, `dayAfter` 1696, `signupItems` 1707, `noteDays` 1721, `mailUrl` 1723, `mailLink` 1725, `leadPart` 1739, `lateAlertItems` 1785, `alertsFeed` 1815, `alertsBox` 1826, `followBox` 1862, `datesBox` 1886, `stopPage` 1889, `alertsPage` 1901, `servedBy` 1925, `servedSummary` 1927, `servedPills` 1936, `programAddress` 1940, `programTitle` 1950, `fold` 1971 |
| 1976–2207 | a program's page | `campOf` 1981, `partsOf` 1983, `runsStrip` 1985, `kindSection` 1986, `offDatesHtml` 1992, `spotItem` 2017, `spotlight` 2019, `programPage` 2028, `programsPage` 2186 |
| 2208–2297 | program types | `KIND_LIST` 2213, `ofKind` 2215, `typeCount` 2216, `liveTypes` 2217, `typeChips` 2218, `kindSections` 2221, `shapedAll` 2228, `typeSections` 2233, `pageNav` 2246, `typesPage` 2247, `typePage` 2257 |
| 2298–2323 | by day of the week | `byDayPage` 2300 |
| 2324–2332 | pages | `forSchool` 2325, `schoolChecked` 2328, `tally` 2329, `clock` 2330, `gradeSpan` 2331 |
| 2333–2383 | the school finder | `streetKey` 2335, `milesBetween` 2336, `finderData` 2341, `finderBox` 2355, `schoolsPage` 2363 |
| 2384–2871 | a page for each school that isn't covered yet | `uncoveredPath` 2393, `nearTo` 2394, `milesPill` 2395, `nearbyFor` 2396, `askPanel` 2408, `uncoveredSchoolPage` 2421, `uncoveredIndexed` 2478, `schoolRequestPage` 2481, `schoolRequestPhp` 2505, `schoolWeekSection` 2517, `schoolPage` 2555, `placeData` 2649, `placeInput` 2650, `heroNames` 2656, `offOption` 2670, `heroSearch` 2671, `homePage` 2696, `neighborhoodsPage` 2774, `neighborhoodPage` 2802 |
| 2872–3480 | terms of use | `termsPage` 2876, `privacyPage` 2972, `supportPage` 3131, `aboutPage` 3159, `suggestPage` 3232, `ideasPage` 3320, `ideasThanksPage` 3359, `thanksPage` 3365, `sendPhp` 3373, `fail` 3380, `field` 3386, `one_line` 3391 |
| 3481–3598 | contact | `contactPage` 3482, `contactThanksPage` 3532, `contactPhp` 3537, `fail` 3544, `field` 3550, `one_line` 3555 |
| 3599 | days off | — |
| 3600–3857 | a page for each day, or break, that school is closed | `fullDay` 3605, `monthDay` 3606, `dayOffPage` 3607, `daysOffBits` 3683, `offFacts` 3713, `headsUpBox` 3720, `dayCampsPage` 3724, `daysOffPage` 3766 |
| 3858–3959 | share groups (accounts, class codes) | `premiumMode` 3863, `REQUESTS` 3871, `REQUEST_RULES` 3878, `CLOSURES` 3889, `clDistrict` 3897, `clSchools` 3900, `clOff` 3901, `closuresConf` 3902, `closuresPhp` 3903, `PM_PRICE` 3912, `PM_PAY` 3922, `STRIPE_CONF` 3937 |
| 3960–4018 | what each planner looks like, for someone who hasn't signed in | `planExample` 3965 |
| 4019–4233 | the planners, for someone who hasn't signed in | `showIcon` 4040, `miniArt` 4062, `heroCta` 4064, `showExample` 4067, `planShow` 4166, `groupsAttrs` 4233 |
| 4234–4258 | directors | `baseDomain` 4240, `claimMode` 4242 |
| 4259–4575 | events from listings | `EVENT_RULES` 4265, `eventPath` 4271, `eventHost` 4274, `stagingEvents` 4283, `eventOrder` 4293, `eventsOf` 4297, `evClock` 4302, `evTime` 4303, `evDay` 4304, `evWhen` 4305, `evWhere` 4306, `evPrice` 4307, `evFactsSum` 4310, `evAges` 4313, `evOffset` 4322, `evIso` 4323, `evUtc` 4324, `evEndUtc` 4325, `evDetails` 4326, `eventGcal` 4327, `eventIcsPath` 4328, `eventIcs` 4329, `evData` 4341, `evGone` 4342, `eventRow` 4344, `eventShape` 4354, `eventsSection` 4357, `eventLine` 4365, `hoodEvents` 4367, `eventPage` 4381, `bulletinPage` 4437, `builtEvents` 4467, `EVENTS_CONF` 4468, `daysSince` 4476, `staleTold` 4477, `asksFor` 4478, `programTile` 4484, `claimListings` 4490, `claimListingsBare` 4491, `moreFields` 4502, `campMoreFields` 4509, `moreDates` 4510, `listingFields` 4513, `notPostedWords` 4522, `listingTools` 4523, `photoSlot` 4532, `premiumSlot` 4535, `closureWords` 4540, `closureSlot` 4541, `closureStrip` 4544, `spaceSlot` 4546, `askSlot` 4551, `askRowSlot` 4559, `claimedMark` 4566, `jumpNav` 4568, `accountHoods` 4570, `groupsScript` 4575 |
| 4576–4830 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4580, `artChip` 4582, `artBox` 4583, `artKid` 4585, `artYearRibbon` 4588, `artPencil` 4598, `artListingKept` 4600, `artStar` 4636, `artBulb` 4637, `artPin` 4638, `artCloudQ` 4639, `artRow` 4641, `accountArt` 4644, `accountPage` 4726, `profilePage` 4811, `movedPage` 4823 |
| 4831–6375 | for the people who manage a program | `CLAIM_GETS` 4833, `CLAIM_GETS_ALL` 4834, `claimDemo` 4842, `directorsPage` 4882, `premiumPage` 4963, `claimWhyOptions` 5108, `claimWords` 5109, `editClaimsPhp` 5139, `cl_pager` 5306, `tell` 5354, `groupsInfo` 5708, `joinPage` 5713, `groupPage` 5732, `groupsApiPhp` 5744, `queuePhp` 5766, `mailPhp` 5769, `readbackPhp` 5773, `contentPhp` 5792, `eventsPhp` 5795, `MODERATION` 5798, `emailHidden` 5813, `phpCopy` 5822, `phpCallArgs` 5856, `checkSendIds` 5880, `boardPage` 5885, `rvNames` 6098, `reviewPage` 6099, `reviewPolicyPage` 6186, `reviewThanksPage` 6232, `reviewNoScriptPhp` 6244, `reviewPhp` 6254, `fail` 6266, `field` 6272, `one_line` 6277 |
| 6376–6485 | sending mail | `pas_mail_key` 6382, `pas_mail_via` 6390, `pas_mail_note` 6392, `pas_mail_state` 6405, `pas_mail_week` 6410, `pas_mail_kind` 6418, `pas_postmark` 6421, `pas_mail_via` 6450, `pas_mail_note` 6451, `pas_mail_state` 6452, `pas_mail_week` 6453, `pas_mail_kind` 6454, `pas_postmark` 6455, `mailerPhp` 6457, `apiFunctionsPhp` 6463, `sentCountPhp` 6477 |
| 6486–6538 | a staging copy's server code (step S1 of the master plan;… | `STAGING_PARTS` 6490, `stagingPart` 6504, `stagingSwap` 6507, `stagingFile` 6528 |
| 6539–6762 | edit mode | `teamGroups` 6614, `editAuthPhp` 6619, `edit_key` 6624, `edit_db` 6640, `edit_account` 6668, `edit_admin` 6691, `edit_row_can` 6699, `edit_editor` 6708, `edit_signed_in` 6725, `edit_owner` 6729, `edit_can` 6733, `edit_can_any` 6741, `edit_pages` 6748, `edit_open` 6756 |
| 6763–7312 | the admin's own frame (step A10 of the master plan; docs/setup.md, "Site… | `adminFramePhp` 6770, `admin_groups` 6774, `admin_counts` 6782, `admin_side` 6809, `adminLayout` 6832, `editSignInPage` 6883, `editIndexPhp` 6897, `editStatsPhp` 6920, `editRequestsPhp` 7059, `editEmails` 7140, `emailTestLines` 7142, `editEmailsPage` 7143, `editEmailsPhp` 7156, `email_test_allowed` 7171, `email_test_send` 7183, `editSentPhp` 7220, `editPage` 7238, `editPhp` 7297, `ghPhp` 7311 |
| 7313–7388 | the research runs' queue | `editQueuePhp` 7314 |
| 7389–7449 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 7395, `editAutopilotPage` 7398, `editNeedsPhp` 7418, `editClosuresPhp` 7422, `editAutopilotPhp` 7427, `switchesConfig` 7430, `editSwitchesPhp` 7438, `editHomePhp` 7439, `editPeoplePhp` 7442 |
| 7450–7482 | summer camps | `OUTSIDE_AREA` 7471, `campAreas` 7472, `travelLine` 7475, `vouchLine` 7481, `seasonPill` 7482 |
| 7483–7549 | summer schedule | `lowCost` 7497, `utcDay` 7505, `plusDays` 7506, `mondayOf` 7507, `campWeeks` 7508, `summerPlan` 7535 |
| 7550–7555 | my kids' calendar | — |
| 7556–7972 | Kids' Playground | `mapHood` 7578, `HOOD_AREA` 7638, `mapArea` 7650, `mapAreas` 7651, `surpriseHoods` 7668, `kidsStar` 7705, `kidsDot` 7706, `kidsIcon` 7797, `bingoCard` 7806, `actHits` 7863, `kidsData` 7877, `kidsDataV` 7910, `kidsShowcase` 7915, `kidsHow` 7943, `kidsPage` 7954 |
| 7973–8091 | Account Features | `FEATS` 7977, `featArt` 7980, `featPage` 8012 |
| 8092–8518 | the planners in one place | `schedulesPage` 8094, `todoPage` 8162, `calendarPage` 8215, `summerSchedulePage` 8347, `summerWeeksPage` 8467 |
| 8519–8761 | a page per summer camp | `campPath` 8521, `campLink` 8523, `campAsListing` 8525, `campAges` 8526, `campPrice` 8527, `campHoursShort` 8528, `campWeeksShort` 8529, `summerBlock` 8533, `campPage` 8573, `campMovedPage` 8635, `summerCampsPage` 8649, `sponsoredPage` 8700, `freeCampsPage` 8729 |
| 8762–8800 | school closings (step P8 of the master plan; docs/closures.md) | `closuresPage` 8769, `closuresAnswerPage` 8793 |
| 8801–8879 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 8808, `followMini` 8814, `datesPage` 8820 |
| 8880–8915 | weekend classes | `weekendAreas` 8885, `weekendByArea` 8886, `weekendRow` 8887, `weekendPage` 8892 |
| 8916–9008 | all programs | `allProgramsPage` 8921, `notFoundPage` 8999 |
| 9009–9217 | write | `write` 9011 |

## src/server/groups-api.php (7279 lines)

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
| 1687–1882 | premium listings | `premium_mode` 1691, `is_premium` 1696, `events_on` 1706, `events_rules` 1707, `events_limit` 1708, `events_used` 1716, `holds` 1721, `premium_shows` 1725, `photos_public` 1730, `photos_of` 1735, `social_url` 1744, `post_url` 1759, `extra_live` 1764, `extras_out` 1771, `stats_more` 1784, `premium_out` 1802, `claim_out` 1822, `space_of` 1874, `photo_live` 1879, `photo_file` 1882 |
| 1883–1999 | a manager's own fields | `manager_fields_mode` 1898, `claim_by_domain` 1900, `lf_time` 1905, `lf_day_names` 1910, `told_sum` 1919, `lf_apply` 1926, `repo_json` 1933, `lf_publish` 1940, `my_claims` 1995 |
| 2000–2292 | more of the listing in the manager's own tools (step M2) | `more_fields_on` 2011, `lf_mins` 2015, `lf_clock` 2017, `lf_span` 2025, `lf_md` 2033, `lf_join` 2034, `lf_monday` 2035, `lf_session` 2038, `lf_weeks_line` 2045, `more_district_days` 2050, `lf_link_opens` 2062, `more_old` 2082, `more_part` 2095, `more_send` 2263 |
| 2293–2485 | a manager's written update, read back to them (step M1) | `readback_on` 2302, `readback_days` 2303, `readback_runs` 2304, `readback_ctx` 2306, `readback_state` 2311, `readback_says` 2324, `readback_files` 2329, `readback_take` 2355, `readback_tell_owner` 2383, `readback_token` 2395, `readback_check` 2397, `readback_mail` 2404, `readback_sweep` 2437, `readback_confirm` 2451, `readback_fix` 2473, `readback_out` 2481 |
| 2486–2522 | asking for a school that isn't covered yet | `school_ask_on` 2490, `tell_owner` 2517 |
| 2523–2709 | asks | `request_on` 2539, `request_rule` 2547, `request_serves` 2555, `request_home` 2561, `request_days` 2566, `request_answer_of` 2571, `request_view` 2577, `request_make` 2591, `requests_out` 2616, `requests_for_listing` 2625, `requests_tell` 2649, `requests_run` 2685 |
| 2710–2995 | school closings and surprise early dismissals (step P8; docs/closures.md) | `closures_cfg` 2720, `closures_now` 2728, `closures_watch_on` 2729, `closures_families_on` 2730, `closures_school_ok` 2732, `closures_event_out` 2736, `closures_live` 2741, `closures_policy_of` 2743, `closures_programs` 2748, `closures_token` 2758, `closures_check` 2759, `closures_how` 2770, `closures_publish` 2777, `closures_watch` 2804, `closures_send` 2864, `closures_words` 2923, `closures_mail_parent` 2929, `closures_mail_roll` 2945, `closures_mail_fix` 2971, `closures_out` 2982 |
| 2996–3201 | emails to the people who run a listing | `listing_url` 3003, `listing_plain` 3004, `mgr_holders` 3006, `mgr_send` 3017, `mgr_prompt` 3030, `mgr_plural` 3051, `mgr_numbers` 3053, `mgr_run` 3067 |
| 3202–3263 | a new account | `owner_note_mode` 3209, `signup_note` 3216, `signup_named` 3228, `signup_catchup` 3235, `signup_digest` 3244 |
| 3264–3629 | the private queue (scaling plan, Phase 2) | `ops_repo` 3292, `queue_ctx` 3293, `queue_run` 3302, `queue_outcomes` 3321, `queue_apply` 3354, `review_after_outcome` 3396, `queue_settle_proposal` 3402, `queue_merges` 3411, `queue_tell` 3443, `queue_reply` 3463, `answer_copies_on` 3476, `answer_copy` 3477, `queue_missing_words` 3496, `queue_reply_parts` 3505 |
| 3630–3903 | the mailbox (scaling plan, Phase 5) | `people_mail` 3644, `outreach_mode` 3651, `mail_key` 3659, `mail_shared_key` 3661, `mail_auth` 3670, `mail_id_str` 3678, `mail_text_in` 3680, `mail_first_name` 3686, `mail_store` 3689, `mail_draft` 3743, `mail_after_outcome` 3760, `mail_answer` 3771, `mail_answer_text` 3780, `mail_beat` 3824, `mail_state` 3845, `outreach_copy` 3859 |
| 3904–4020 | reviews and what managers add (scaling plan, Phase 6) | `mod_cfg` 3910, `mod_private` 3911, `review_fresh_mode` 3914, `listing_names` 3919, `content_mode` 3922, `claim_code_on` 3929, `mask_email` 3935, `content_decisions` 3940, `content_apply` 3970, `content_publish` 4000 |
| 4021–4241 | events from listings (step B1 of the master plan; docs/events.md) | `event_rule_words` 4029, `event_hold_words` 4048, `event_built` 4054, `event_state_words` 4056, `event_live_by` 4076, `events_out` 4092, `event_geocode` 4113, `event_from_form` 4135, `event_slug` 4217, `event_pass` 4223, `event_apply` 4231 |
| 4242–4381 | ↳ the pull requests | `event_pull_state` 4244, `event_pull_merged` 4253, `event_pull_closed` 4257, `event_pull_drop` 4261, `events_publish` 4270, `event_queue_item` 4332, `event_clean` 4340, `events_changed` 4351, `events_run` 4365 |
| 4382–4636 | payments through Stripe, and the Sponsored page (step P7) | `stripe_secret` 4396, `stripe_verify` 4403, `stripe_link_kind` 4419, `stripe_listing` 4426, `stripe_period_end` 4428, `stripe_invoice_sub` 4434, `premium_by_stripe` 4440, `premium_sweep` 4449, `claim_holders` 4459, `premium_billing` 4460, `stripe_tell` 4467, `stripe_apply` 4501, `stripe_hook` 4552, `sponsor_on` 4576, `day_text` 4578, `sponsor_season` 4581, `sponsor_test_kind` 4590, `sponsor_own_season` 4597, `sponsor_paid` 4605, `sponsor_taken_off` 4608, `sponsor_keys` 4611, `sponsor_out` 4625 |
| 4637–5106 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 4645, `ap_github_ready` 4652, `summary_on` 4653, `owner_push` 4660, `publish_watch` 4673, `staging_watch` 4699, `code_watch` 4706, `code_review_run` 4727, `code_review_files` 4735, `code_review_queue` 4760, `sum_plural` 4785, `sum_when` 4786, `owner_summary` 4788, `sign_in` 4972, `http_get` 5005, `google_email` 5018, `edit_key_state` 5043, `edit_key_out` 5078, `year_end` 5083 |
| 5107–7279 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 5112 |
| one more for an event (step B1) | `POST event_hit` 5130 |
| is everything working? | `GET health` 5142 |
| signing in | `POST login_start` 5152, `POST login_finish` 5181, `POST login_google` 5205, `POST email_start` 5216, `POST email_finish` 5243, `GET me` 5278, `GET school_ask` 5286, `POST school_ask` 5292, `POST logout` 5300, `POST logout_all` 5307, `POST set_name` 5315, `POST basics` 5326, `POST phone_save` 5347, `POST hood_save` 5355 |
| following and favorites | `GET marks` 5365, `POST follow` 5372 |
| asks (Phase 14, Part 1) | `POST request_add` 5386, `POST request_stop` 5392, `POST request_answer` 5401 |
| stopping from an email, with no sign-in | `GET stopped` 5420, `POST stop` 5432, `POST unmute` 5463, `POST follow_synced` 5472, `POST follow_clear` 5485, `POST fav` 5491, `POST listed` 5504 |
| co-parents | `POST coparent_invite` 5513, `POST coparent_resend` 5527, `POST coparent_cancel` 5536, `POST coparent_accept` 5542, `POST coparent_end` 5588, `POST delete_account` 5601 |
| payments through Stripe (step P7) | `POST stripe_hook` 5616, `GET sponsored` 5624, `POST sponsored_hit` 5638, `POST premium_free` 5657 |
| directors | `GET claimed` 5674, `GET photo` 5696, `GET extras` 5720 |
| notifications | `GET push_key` 5729, `POST push_on` 5736, `POST push_off` 5754, `POST push_mode` 5764, `POST push_test` 5773, `POST push_run` 5785 |
| reviews (scaling plan, Phase 6) | `POST review_add` 5842, `GET review_check` 5888, `GET told_check` 5906, `GET event_check` 5927, `GET code_check` 5943 |
| a manager's update, read back to them (step M1) | `GET readback_view` 5957, `POST readback_answer` 5965, `GET photo_look` 5999 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 6020, `POST claim_code_finish` 6066 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 6106, `POST mail_out` 6116, `POST mail_sent` 6136, `POST outreach_copy` 6153, `POST ask` 6161 |
| events (step B1; docs/events.md) | `POST event_save` 6200, `POST event_cancel` 6249, `POST extra_save` 6274, `POST extra_drop` 6363, `POST photo_add` 6372, `POST photo_drop` 6419, `GET claims` 6433, `POST mgr_mail` 6439, `POST claim_add` 6449, `POST claim_drop` 6501, `POST premium_ask` 6511, `POST space_set` 6536 |
| school closings (step P8; docs/closures.md) | `GET closures` 6554, `POST closures_watch` 6561, `POST closure_policy` 6570, `GET closure_answer` 6587, `POST closure_answer` 6598, `POST closure_optin` 6615, `POST closure_test` 6628, `POST edit_add` 6638 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 6661 |
| more of the listing in the manager's own tools (step M2; see "more of the… | `POST listing_more` 6734 |
| a profile | `GET profile` 6750, `GET plan_keys` 6758 |
| the passport | `GET passport` 6785, `POST passport_save` 6789, `POST passport_reset` 6816, `POST school_save` 6835, `POST grades_save` 6845, `POST ages_save` 6858, `POST kids_save` 6872, `POST week_save` 6899, `POST week_delete` 6918, `POST summer_save` 6933, `POST summer_delete` 6943, `POST daysoff_save` 6950, `POST daysoff_delete` 6960, `POST share_one` 6968 |
| groups | `POST group_create` 7013, `POST group_peek` 7031, `POST group_join` 7044, `POST invite_add` 7090, `POST invite_remove` 7113, `POST kid_save` 7124, `POST sync` 7154, `POST kid_delete` 7182, `GET group` 7190, `POST member_decide` 7216, `POST group_leave` 7239, `POST group_code` 7250, `POST group_rename` 7259, `POST group_delete` 7269 |
