# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (9527 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–36 | (top of the file) | `readJson` 20, `STAGING_URL` 36 |
| 37–202 | switches | `switchOn` 132, `ageStep` 150, `gradesToAges` 152, `agesBetween` 153, `notPosted` 167, `typeIcon` 201 |
| 203–274 | site copy | `copyId` 209, `emailId` 215, `isRemoved` 226, `T` 227, `copyNow` 240, `emailCopy` 245, `dropEmpty` 258, `stamp` 266, `sharePagePath` 270, `sharePageStamp` 272 |
| 275–296 | helpers | `esc` 276, `link` 277, `expandGrades` 283, `longDate` 290, `checkedOn` 293, `checkedLine` 294, `telHref` 295 |
| 297–321 | validation | `isUrl` 321 |
| 322–716 | links out to programs | `outUrl` 330, `bareHost` 338, `ownHosts` 340, `howToRead` 426, `flat` 428, `namesSchool` 429, `checkList` 432, `isIso` 526, `okDays` 527, `kindError` 576, `reachMiles` 617, `CAMP_GUIDES` 622, `guideOf` 623 |
| 717–766 | events from listings | — |
| 767–1105 | page shell | `correctionHref` 782, `dayScene` 787, `weekendScene` 818, `summerScene` 851, `street` 877, `getAppDialog` 916, `layout` 940 |
| 1106–1111 | calendar files for registration dates | — |
| 1112–1192 | ↳ days of the week, and days off | `daysText` 1113, `daysLine` 1114, `pickyDays` 1115, `isoAdd` 1116, `weekday` 1117, `dayDate` 1118, `closedDays` 1120, `schoolOff` 1128, `schoolLastDay` 1129, `campsOn` 1132, `nextOff` 1141, `ordinal` 1148, `ordDate` 1149, `offSpan` 1150, `lowerSeason` 1151, `offAsk` 1152, `nextOffBar` 1153, `ymd` 1156, `nextDay` 1157, `shortDate` 1158, `upcomingDates` 1159, `dateKind` 1162, `kindTag` 1164, `calTitle` 1165, `calDetails` 1166, `gcalUrl` 1167, `icsText` 1172, `icsLines` 1173, `icsFile` 1174 |
| 1193–1204 | reviews | `stars` 1194, `allReviewsFor` 1195, `reviewsFor` 1196, `kidReviewsFor` 1197, `gradeWord` 1198, `kidBy` 1200, `monthYear` 1201, `schoolShort` 1202 |
| 1205–1221 | pieces shared by the program card and the program page | `gradeText` 1206, `gradeStrip` 1207, `phoneLink` 1212, `contactHtml` 1213, `registerText` 1214 |
| 1222–1280 | ↳ sign-up dates for someone signed in ("datesNeedAccount"; docs/pages.md… | `dateLocked` 1229, `gatedCls` 1230, `lockLinks` 1232, `datesLock` 1235, `gatedLd` 1244, `withGatedLd` 1245, `datesHtml` 1251, `nextTermHtml` 1255, `average` 1262, `reviewItems` 1263, `reviewsBlock` 1265, `sourceLinks` 1273, `programPath` 1274, `fullName` 1276 |
| 1281–1317 | neighborhoods | `hoodSlug` 1284, `dayLabel` 1286, `daySlug` 1287, `dayPath` 1288, `schoolHoods` 1289, `programHoods` 1290, `hoods` 1292, `hoodPath` 1299, `hoodLinks` 1300, `plural` 1301, `schoolRow` 1304, `haystack` 1314 |
| 1318–1435 | where things are | `coordsOf` 1324, `milesApart` 1331, `placesOf` 1334, `NEAR_HOODS` 1344, `milesFrom` 1388, `milesText` 1389, `kindsOf` 1390, `saysHelp` 1395, `offersHelp` 1396, `costKinds` 1397, `freeOnlyFor` 1401, `schoolRun` 1404, `campOnly` 1409, `clubGrades` 1411, `clubsOfType` 1412, `clubDays` 1414, `clubBrief` 1415, `clubsByType` 1416, `itemAttrs` 1418, `typeTags` 1419, `mini` 1422, `servedLines` 1424, `programRow` 1428 |
| 1436–1604 | one row for every list | `offBreaks` 1444, `campAgeList` 1450, `shapeFor` 1451, `listRow` 1455, `heroGo` 1488, `planLine` 1491, `nearRow` 1502, `nearMap` 1503, `sortedSchools` 1512, `focusOn` 1513, `schoolSelect` 1514, `focusCard` 1515, `filterBar` 1541, `bulb` 1602, `noMatch` 1603 |
| 1605–1640 | program card | `card` 1606 |
| 1641–1643 | a page per program | `listNames` 1642 |
| 1644–1657 | dates by email | `longDay` 1655, `sendOn` 1657 |
| 1658–1696 | ↳ this week at a school | `weekMonday` 1662, `earlyWhat` 1667, `schoolWeek` 1673, `weekendEvents` 1692, `weekLabel` 1693, `thisMonday` 1695 |
| 1697–2019 | ↳ when did each date reach the site? | `phillyDay` 1703, `firstSeen` 1704, `postedOn` 1728, `dayAfter` 1729, `signupItems` 1740, `noteDays` 1754, `mailUrl` 1756, `mailLink` 1758, `leadPart` 1772, `lateAlertItems` 1818, `alertsFeed` 1854, `alertsBox` 1866, `followBox` 1902, `datesBox` 1930, `stopPage` 1933, `alertsPage` 1945, `servedBy` 1969, `servedSummary` 1971, `servedPills` 1980, `programAddress` 1984, `programTitle` 1994, `fold` 2015 |
| 2020–2251 | a program's page | `campOf` 2025, `partsOf` 2027, `runsStrip` 2029, `kindSection` 2030, `offDatesHtml` 2036, `spotItem` 2061, `spotlight` 2063, `programPage` 2072, `programsPage` 2230 |
| 2252–2341 | program types | `KIND_LIST` 2257, `ofKind` 2259, `typeCount` 2260, `liveTypes` 2261, `typeChips` 2262, `kindSections` 2265, `shapedAll` 2272, `typeSections` 2277, `pageNav` 2290, `typesPage` 2291, `typePage` 2301 |
| 2342–2367 | by day of the week | `byDayPage` 2344 |
| 2368–2376 | pages | `forSchool` 2369, `schoolChecked` 2372, `tally` 2373, `clock` 2374, `gradeSpan` 2375 |
| 2377–2427 | the school finder | `streetKey` 2379, `milesBetween` 2380, `finderData` 2385, `finderBox` 2399, `schoolsPage` 2407 |
| 2428–2916 | a page for each school that isn't covered yet | `uncoveredPath` 2437, `nearTo` 2438, `milesPill` 2439, `nearbyFor` 2440, `askPanel` 2452, `uncoveredSchoolPage` 2465, `uncoveredIndexed` 2522, `schoolRequestPage` 2525, `schoolRequestPhp` 2549, `schoolWeekSection` 2561, `schoolPage` 2600, `placeData` 2694, `placeInput` 2695, `heroNames` 2701, `offOption` 2715, `heroSearch` 2716, `homePage` 2741, `neighborhoodsPage` 2819, `neighborhoodPage` 2847 |
| 2917–3528 | terms of use | `termsPage` 2921, `privacyPage` 3017, `supportPage` 3179, `aboutPage` 3207, `suggestPage` 3280, `ideasPage` 3368, `ideasThanksPage` 3407, `thanksPage` 3413, `sendPhp` 3421, `fail` 3428, `field` 3434, `one_line` 3439 |
| 3529–3646 | contact | `contactPage` 3530, `contactThanksPage` 3580, `contactPhp` 3585, `fail` 3592, `field` 3598, `one_line` 3603 |
| 3647 | days off | — |
| 3648–3905 | a page for each day, or break, that school is closed | `fullDay` 3653, `monthDay` 3654, `dayOffPage` 3655, `daysOffBits` 3731, `offFacts` 3761, `headsUpBox` 3768, `dayCampsPage` 3772, `daysOffPage` 3814 |
| 3906–4007 | share groups (accounts, class codes) | `premiumMode` 3911, `REQUESTS` 3919, `REQUEST_RULES` 3926, `CLOSURES` 3937, `clDistrict` 3945, `clSchools` 3948, `clOff` 3949, `closuresConf` 3950, `closuresPhp` 3951, `PM_PRICE` 3960, `PM_PAY` 3970, `STRIPE_CONF` 3985 |
| 4008–4066 | what each planner looks like, for someone who hasn't signed in | `planExample` 4013 |
| 4067–4281 | the planners, for someone who hasn't signed in | `showIcon` 4088, `miniArt` 4110, `heroCta` 4112, `showExample` 4115, `planShow` 4214, `groupsAttrs` 4281 |
| 4282–4306 | directors | `baseDomain` 4288, `claimMode` 4290 |
| 4307–4458 | events from listings | `EVENTS_SHEET` 4317, `listingFrameHead` 4334, `EVENT_RULES` 4344, `eventPath` 4350, `eventHost` 4353, `stagingEvents` 4362, `eventOrder` 4372, `eventsOf` 4376, `evClock` 4381, `evTime` 4382, `evDay` 4383, `evWhen` 4384, `evWhere` 4385, `evPrice` 4386, `evFactsSum` 4389, `evAges` 4392, `evOffset` 4401, `evIso` 4402, `evUtc` 4403, `evEndUtc` 4404, `evDetails` 4405, `eventGcal` 4406, `eventIcsPath` 4407, `eventIcs` 4408, `evData` 4420, `evGone` 4421, `eventRow` 4423, `eventShape` 4433, `eventsSection` 4436, `eventLine` 4444, `hoodEvents` 4446 |
| 4459–4792 | ↳ following events, adding them, and a phone's own calendar (step B3;… | `hoodRow` 4464, `eventHoods` 4465, `nearMilesWords` 4488, `topicWord` 4489, `eventsMail` 4490, `eventAlerts` 4498, `evFollowKeys` 4510, `evAutoTick` 4511, `feedAddress` 4514, `evPhone` 4515, `likeTheseBox` 4524, `eventsFeedPhp` 4545, `eventPage` 4583, `bulletinPage` 4643, `builtEvents` 4676, `EVENTS_CONF` 4677, `daysSince` 4685, `staleTold` 4686, `asksFor` 4687, `programTile` 4693, `claimListings` 4699, `lookWhat` 4703, `lookFacts` 4704, `claimListingsBare` 4708, `moreFields` 4719, `campMoreFields` 4726, `moreDates` 4727, `listingFields` 4730, `notPostedWords` 4739, `listingTools` 4740, `photoSlot` 4749, `premiumSlot` 4752, `closureWords` 4757, `closureSlot` 4758, `closureStrip` 4761, `spaceSlot` 4763, `askSlot` 4768, `askRowSlot` 4776, `claimedMark` 4783, `jumpNav` 4785, `accountHoods` 4787, `groupsScript` 4792 |
| 4793–5047 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4797, `artChip` 4799, `artBox` 4800, `artKid` 4802, `artYearRibbon` 4805, `artPencil` 4815, `artListingKept` 4817, `artStar` 4853, `artBulb` 4854, `artPin` 4855, `artCloudQ` 4856, `artRow` 4858, `accountArt` 4861, `accountPage` 4943, `profilePage` 5028, `movedPage` 5040 |
| 5048–6601 | for the people who manage a program | `CLAIM_GETS` 5050, `CLAIM_GETS_ALL` 5051, `claimDemo` 5059, `directorsPage` 5099, `premiumPage` 5180, `claimWhyOptions` 5326, `claimWords` 5327, `editClaimsPhp` 5357, `cl_pager` 5528, `tell` 5576, `groupsInfo` 5934, `joinPage` 5939, `groupPage` 5958, `groupsApiPhp` 5970, `queuePhp` 5992, `mailPhp` 5995, `readbackPhp` 5999, `contentPhp` 6018, `eventsPhp` 6021, `MODERATION` 6024, `emailHidden` 6039, `phpCopy` 6048, `phpCallArgs` 6082, `checkSendIds` 6106, `boardPage` 6111, `rvNames` 6324, `reviewPage` 6325, `reviewPolicyPage` 6412, `reviewThanksPage` 6458, `reviewNoScriptPhp` 6470, `reviewPhp` 6480, `fail` 6492, `field` 6498, `one_line` 6503 |
| 6602–6722 | sending mail | `pas_mail_key` 6608, `pas_mail_via` 6616, `pas_mail_note` 6618, `pas_mail_state` 6631, `pas_mail_week` 6636, `pas_mail_kind` 6644, `pas_postmark` 6647, `pas_mail_via` 6676, `pas_mail_note` 6677, `pas_mail_state` 6678, `pas_mail_week` 6679, `pas_mail_kind` 6680, `pas_postmark` 6681, `mailerPhp` 6683, `apiFunctionsPhp` 6689, `apiConstsPhp` 6703, `sentCountPhp` 6714 |
| 6723–6775 | a staging copy's server code (step S1 of the master plan;… | `STAGING_PARTS` 6727, `stagingPart` 6741, `stagingSwap` 6744, `stagingFile` 6765 |
| 6776–7000 | edit mode | `teamGroups` 6852, `editAuthPhp` 6857, `edit_key` 6862, `edit_db` 6878, `edit_account` 6906, `edit_admin` 6929, `edit_row_can` 6937, `edit_editor` 6946, `edit_signed_in` 6963, `edit_owner` 6967, `edit_can` 6971, `edit_can_any` 6979, `edit_pages` 6986, `edit_open` 6994 |
| 7001–7553 | the admin's own frame (step A10 of the master plan; docs/setup.md, "Site… | `adminFramePhp` 7008, `admin_groups` 7012, `admin_counts` 7020, `admin_side` 7049, `adminLayout` 7072, `editSignInPage` 7124, `editIndexPhp` 7138, `editStatsPhp` 7161, `editRequestsPhp` 7300, `editEmails` 7381, `emailTestLines` 7383, `editEmailsPage` 7384, `editEmailsPhp` 7397, `email_test_allowed` 7412, `email_test_send` 7424, `editSentPhp` 7461, `editPage` 7479, `editPhp` 7538, `ghPhp` 7552 |
| 7554–7630 | the research runs' queue | `editQueuePhp` 7555 |
| 7631–7748 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 7637, `editAutopilotPage` 7640, `editNeedsPhp` 7661, `editClosuresPhp` 7665, `editAutopilotPhp` 7670, `switchesConfig` 7673, `editSwitchesPhp` 7681, `editHomePhp` 7682, `homeSearchConfig` 7685, `hoodNameOf` 7696, `teamListings` 7698, `listingsPhp` 7718, `editListingsPhp` 7722, `editPeoplePhp` 7741 |
| 7749–7782 | summer camps | `OUTSIDE_AREA` 7771, `campAreas` 7772, `travelLine` 7775, `vouchLine` 7781, `seasonPill` 7782 |
| 7783–7849 | summer schedule | `lowCost` 7797, `utcDay` 7805, `plusDays` 7806, `mondayOf` 7807, `campWeeks` 7808, `summerPlan` 7835 |
| 7850–7855 | my kids' calendar | — |
| 7856–8272 | Kids' Playground | `mapHood` 7878, `HOOD_AREA` 7938, `mapArea` 7950, `mapAreas` 7951, `surpriseHoods` 7968, `kidsStar` 8005, `kidsDot` 8006, `kidsIcon` 8097, `bingoCard` 8106, `actHits` 8163, `kidsData` 8177, `kidsDataV` 8210, `kidsShowcase` 8215, `kidsHow` 8243, `kidsPage` 8254 |
| 8273–8391 | Account Features | `FEATS` 8277, `featArt` 8280, `featPage` 8312 |
| 8392–8825 | the planners in one place | `schedulesPage` 8394, `todoPage` 8462, `calendarPage` 8515, `summerSchedulePage` 8654, `summerWeeksPage` 8774 |
| 8826–9068 | a page per summer camp | `campPath` 8828, `campLink` 8830, `campAsListing` 8832, `campAges` 8833, `campPrice` 8834, `campHoursShort` 8835, `campWeeksShort` 8836, `summerBlock` 8840, `campPage` 8880, `campMovedPage` 8942, `summerCampsPage` 8956, `sponsoredPage` 9007, `freeCampsPage` 9036 |
| 9069–9107 | school closings (step P8 of the master plan; docs/closures.md) | `closuresPage` 9076, `closuresAnswerPage` 9100 |
| 9108–9186 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 9115, `followMini` 9121, `datesPage` 9127 |
| 9187–9222 | weekend classes | `weekendAreas` 9192, `weekendByArea` 9193, `weekendRow` 9194, `weekendPage` 9199 |
| 9223–9315 | all programs | `allProgramsPage` 9228, `notFoundPage` 9306 |
| 9316–9527 | write | `write` 9318 |

## src/server/groups-api.php (8283 lines)

The accounts API. `build.mjs` writes it into the site as `groups/api.php`, with its settings filled in. Functions
first, then the 123 routes, which live in one `switch` on the method and action.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–89 | (top of the file) | `out` 84, `fail` 85, `b64` 86, `h` 87, `now` 88 |
| 90–361 | where things are kept | `data_dir` 91, `secret` 96, `db` 110, `seal_existing` 312, `q` 328, `row` 329, `val` 330, `bump` 332, `tidy` 337 |
| 362–404 | a copy of the database, once a day | `today_ny` 368, `backup_dir` 369, `last_backup` 370, `backup` 375 |
| 405–533 | a copy off the host, once a day | `offsite_repo` 417, `offsite_token` 418, `offsite_gh` 423, `offsite_key` 436, `offsite_seal` 437, `offsite_open` 442, `offsite_counts` 450, `offsite_state` 460, `offsite_photos_left` 466, `offsite_fail` 474, `offsite_run` 475 |
| 534–540 | slowing down guessing and floods | `who` 535, `too_many` 536, `note` 539 |
| 541–585 | the request | `str` 566, `first_name` 572, `person_name` 577, `group_name` 581 |
| 586–615 | who is signed in | `set_session_cookie` 587, `session_ends` 591, `current_user` 594, `need_user` 610 |
| 616–679 | email | `send_mail` 624, `t` 654, `paras` 661, `email_html` 666 |
| 680–700 | group codes | `new_code` 681, `tidy_code` 687, `code_mac` 688, `code_seal` 689, `code_open` 694 |
| 701–726 | what is kept about a child is encrypted in the file | `seal_key` 709, `seal` 710, `unseal` 717, `by_name` 725 |
| 727–755 | a child's week | `programs` 728, `schools` 741, `school_names` 742, `hoods` 751 |
| 756–779 | a phone number for texts | `phone_clean` 760, `phone_show` 765, `phone_set` 769 |
| 780–1050 | following and favorites | `mark_name` 784, `stop_code` 796, `stop_hash` 801, `stop_mark` 802, `muted` 808, `follow_kinds` 811, `only_mark` 818, `follow_on` 822, `follow_off` 836, `follow_off_all` 842, `fav_on` 846, `marks_out` 854, `clean_week` 875, `week_from_full` 895, `week_kid` 909, `week_count` 914, `week_follow` 916, `week_shares` 924, `clean_week_full` 935, `week_out` 960, `grade_list` 963, `kids_list` 965, `clean_summer` 976, `summer_out` 1004, `clean_daysoff` 1017, `daysoff_out` 1040 |
| 1051–1335 | the passport | `school_year` 1073, `passport_key` 1078, `passport_clean` 1079, `passport_kid` 1137, `passport_row` 1143, `passport_data` 1149, `passport_suggest` 1155, `passport_out` 1209, `program_pins` 1221, `passport_favs` 1235, `profile_out` 1241, `closures_mine` 1248, `kid_out` 1249, `membership` 1253, `invited` 1259, `not_invited` 1262, `invite_out` 1265, `send_invite` 1272, `invite_one` 1305, `need_owner` 1317, `my_groups` 1322, `ready` 1334 |
| 1336–1456 | co-parents | `home_id` 1345, `household` 1346, `in_list` 1352, `home_user` 1353, `named` 1358, `coparent_out` 1360, `send_coparent_invite` 1379, `me_out` 1397, `has_family` 1412, `is_admin` 1420, `team_pages` 1429, `role_of` 1453 |
| 1457–1490 | directors | `listings` 1461, `base_domain` 1466, `email_domain` 1471, `stats_of` 1476 |
| 1491–1762 | notifications on a phone or computer (web push) | `meta_get` 1496, `meta_set` 1497, `b64u_dec` 1498, `ec_point` 1502, `vapid` 1506, `push_endpoint_ok` 1526, `push_state` 1536, `push_send` 1542, `push_to_user` 1584, `push_feed` 1595, `event_fits` 1604, `push_events` 1620, `push_due` 1659, `push_note` 1692, `push_ahead` 1712, `alerts_tally` 1727, `push_run` 1735 |
| 1763–1964 | premium listings | `premium_mode` 1767, `is_premium` 1772, `events_on` 1782, `events_rules` 1783, `events_limit` 1784, `events_used` 1792, `holds` 1797, `premium_shows` 1801, `photos_public` 1806, `photos_of` 1811, `social_url` 1820, `post_url` 1835, `extra_live` 1840, `extras_out` 1847, `stats_more` 1860, `premium_out` 1878, `claim_out` 1898, `space_of` 1956, `photo_live` 1961, `photo_file` 1964 |
| 1965–2081 | a manager's own fields | `manager_fields_mode` 1980, `claim_by_domain` 1982, `lf_time` 1987, `lf_day_names` 1992, `told_sum` 2001, `lf_apply` 2008, `repo_json` 2015, `lf_publish` 2022, `my_claims` 2077 |
| 2082–2374 | more of the listing in the manager's own tools (step M2) | `more_fields_on` 2093, `lf_mins` 2097, `lf_clock` 2099, `lf_span` 2107, `lf_md` 2115, `lf_join` 2116, `lf_monday` 2117, `lf_session` 2120, `lf_weeks_line` 2127, `more_district_days` 2132, `lf_link_opens` 2144, `more_old` 2164, `more_part` 2177, `more_send` 2345 |
| 2375–2567 | a manager's written update, read back to them (step M1) | `readback_on` 2384, `readback_days` 2385, `readback_runs` 2386, `readback_ctx` 2388, `readback_state` 2393, `readback_says` 2406, `readback_files` 2411, `readback_take` 2437, `readback_tell_owner` 2465, `readback_token` 2477, `readback_check` 2479, `readback_mail` 2486, `readback_sweep` 2519, `readback_confirm` 2533, `readback_fix` 2555, `readback_out` 2563 |
| 2568–2604 | asking for a school that isn't covered yet | `school_ask_on` 2572, `tell_owner` 2599 |
| 2605–2791 | asks | `request_on` 2621, `request_rule` 2629, `request_serves` 2637, `request_home` 2643, `request_days` 2648, `request_answer_of` 2653, `request_view` 2659, `request_make` 2673, `requests_out` 2698, `requests_for_listing` 2707, `requests_tell` 2731, `requests_run` 2767 |
| 2792–3077 | school closings and surprise early dismissals (step P8; docs/closures.md) | `closures_cfg` 2802, `closures_now` 2810, `closures_watch_on` 2811, `closures_families_on` 2812, `closures_school_ok` 2814, `closures_event_out` 2818, `closures_live` 2823, `closures_policy_of` 2825, `closures_programs` 2830, `closures_token` 2840, `closures_check` 2841, `closures_how` 2852, `closures_publish` 2859, `closures_watch` 2886, `closures_send` 2946, `closures_words` 3005, `closures_mail_parent` 3011, `closures_mail_roll` 3027, `closures_mail_fix` 3053, `closures_out` 3064 |
| 3078–3326 | emails to the people who run a listing | `listing_url` 3085, `listing_plain` 3086, `mgr_holders` 3088, `mgr_send` 3099, `mgr_next` 3121, `mgr_asks` 3132, `listing_page_on` 3137, `listing_look` 3142, `mgr_prompt` 3152, `mgr_plural` 3176, `mgr_numbers` 3178, `mgr_run` 3192 |
| 3327–3388 | a new account | `owner_note_mode` 3334, `signup_note` 3341, `signup_named` 3353, `signup_catchup` 3360, `signup_digest` 3369 |
| 3389–3756 | the private queue (scaling plan, Phase 2) | `ops_repo` 3417, `queue_ctx` 3418, `queue_run` 3428, `queue_outcomes` 3448, `queue_apply` 3481, `review_after_outcome` 3523, `queue_settle_proposal` 3529, `queue_merges` 3538, `queue_tell` 3570, `queue_reply` 3590, `answer_copies_on` 3603, `answer_copy` 3604, `queue_missing_words` 3623, `queue_reply_parts` 3632 |
| 3757–4030 | the mailbox (scaling plan, Phase 5) | `people_mail` 3771, `outreach_mode` 3778, `mail_key` 3786, `mail_shared_key` 3788, `mail_auth` 3797, `mail_id_str` 3805, `mail_text_in` 3807, `mail_first_name` 3813, `mail_store` 3816, `mail_draft` 3870, `mail_after_outcome` 3887, `mail_answer` 3898, `mail_answer_text` 3907, `mail_beat` 3951, `mail_state` 3972, `outreach_copy` 3986 |
| 4031–4147 | reviews and what managers add (scaling plan, Phase 6) | `mod_cfg` 4037, `mod_private` 4038, `review_fresh_mode` 4041, `listing_names` 4046, `content_mode` 4049, `claim_code_on` 4056, `mask_email` 4062, `content_decisions` 4067, `content_apply` 4097, `content_publish` 4127 |
| 4148–4380 | events from listings (step B1 of the master plan; docs/events.md) | `event_rule_words` 4156, `event_hold_words` 4175, `event_built` 4181, `event_state_words` 4183, `event_live_by` 4203, `events_out` 4219, `event_geocode` 4252, `event_from_form` 4274, `event_slug` 4356, `event_pass` 4362, `event_apply` 4370 |
| 4381–4524 | ↳ the pull requests | `event_pull_state` 4383, `event_pull_merged` 4392, `event_pull_closed` 4396, `event_pull_drop` 4400, `events_publish` 4409, `event_queue_item` 4471, `event_clean` 4479, `events_changed` 4490, `events_run` 4507 |
| 4525–4753 | following events, adding them, and what is ahead (step B3; docs/events.md,… | `events_follow_on` 4530, `events_today` 4531, `event_mark_name` 4539, `events_now` 4550, `event_told_facts` 4566, `event_when` 4567, `event_put` 4570, `muted_keys` 4585, `events_autofill` 4593, `events_autofill_all` 4604, `events_marks` 4614, `events_mine` 4621, `events_followed` 4641, `events_feed` 4647, `push_why` 4655, `events_ahead` 4669, `event_tell` 4699, `events_tell` 4729 |
| 4754–5177 | bringing events in from a page or a sheet (step B2; docs/events.md,… | `events_import_on` 4764, `ev_sheets_key` 4779, `events_sheet_template` 4784, `events_sheet_on` 4785, `events_import_for` 4787, `ev_match_key` 4789, `ev_asked_sum` 4792, `event_link_page` 4796, `ev_page_has_date` 4818, `ev_sheet_fetch` 4827, `ev_sheet_id` 4841, `ev_found_entry` 4846, `ev_found_merge` 4907, `ev_found_mail` 4958, `ev_page_take` 4979, `events_files` 5012, `ev_sheet_read` 5039, `ev_sheet_date` 5090, `ev_sheet_time` 5098, `ev_sheet_kind` 5106, `ev_sheet_why` 5113, `events_sheets_run` 5121, `ev_source_out` 5131, `ev_found_out` 5141, `ev_ask_out` 5149, `event_cancel_row` 5162 |
| 5178–5432 | payments through Stripe, and the Sponsored page (step P7) | `stripe_secret` 5192, `stripe_verify` 5199, `stripe_link_kind` 5215, `stripe_listing` 5222, `stripe_period_end` 5224, `stripe_invoice_sub` 5230, `premium_by_stripe` 5236, `premium_sweep` 5245, `claim_holders` 5255, `premium_billing` 5256, `stripe_tell` 5263, `stripe_apply` 5297, `stripe_hook` 5348, `sponsor_on` 5372, `day_text` 5374, `sponsor_season` 5377, `sponsor_test_kind` 5386, `sponsor_own_season` 5393, `sponsor_paid` 5401, `sponsor_taken_off` 5404, `sponsor_keys` 5407, `sponsor_out` 5421 |
| 5433–5917 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 5441, `ap_github_ready` 5448, `summary_on` 5449, `owner_push` 5456, `publish_watch` 5469, `staging_watch` 5495, `code_watch` 5502, `code_review_run` 5523, `code_review_files` 5531, `code_review_queue` 5556, `sum_plural` 5581, `sum_when` 5582, `owner_summary` 5584, `sign_in` 5768, `http_get` 5802, `google_email` 5815, `edit_key_state` 5840, `edit_key_out` 5875, `year_end` 5880 |
| 5918–8283 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 5923 |
| one more for an event (step B1) | `POST event_hit` 5941 |
| is everything working? | `GET health` 5953 |
| signing in | `POST login_start` 5963, `POST login_finish` 5992, `POST login_google` 6016, `POST email_start` 6027, `POST email_finish` 6054, `GET me` 6089, `GET school_ask` 6097, `POST school_ask` 6103, `POST logout` 6111, `POST logout_all` 6118, `POST set_name` 6126, `POST basics` 6137, `POST phone_save` 6158, `POST hood_save` 6166 |
| following and favorites | `GET marks` 6176, `POST follow` 6183 |
| an event on My kids' calendar (step B3) | `POST event_add` 6202, `POST event_remove` 6212 |
| asks (Phase 14, Part 1) | `POST request_add` 6221, `POST request_stop` 6227, `POST request_answer` 6236 |
| stopping from an email, with no sign-in | `GET stopped` 6255, `POST stop` 6267, `POST unmute` 6302, `POST follow_synced` 6311, `POST follow_clear` 6324, `POST fav` 6330, `POST listed` 6343 |
| co-parents | `POST coparent_invite` 6352, `POST coparent_resend` 6366, `POST coparent_cancel` 6375, `POST coparent_accept` 6381, `POST coparent_end` 6429, `POST delete_account` 6442 |
| payments through Stripe (step P7) | `POST stripe_hook` 6457, `GET sponsored` 6465, `POST sponsored_hit` 6479, `POST premium_free` 6498 |
| directors | `GET claimed` 6515, `GET photo` 6537, `GET extras` 6561 |
| notifications | `GET push_key` 6570, `POST push_on` 6577, `POST push_off` 6595, `POST push_mode` 6605, `POST push_test` 6614, `POST push_run` 6626 |
| reviews (scaling plan, Phase 6) | `POST review_add` 6685, `GET review_check` 6731, `GET told_check` 6749, `GET event_check` 6770, `GET code_check` 6786 |
| a manager's update, read back to them (step M1) | `GET readback_view` 6800, `POST readback_answer` 6808, `GET photo_look` 6842 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 6863, `POST claim_code_finish` 6909 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 6949, `POST mail_out` 6959, `POST mail_sent` 6979, `POST outreach_copy` 6996, `POST ask` 7004 |
| events (step B1; docs/events.md) | `POST event_save` 7043, `POST event_cancel` 7092, `POST event_source` 7106, `POST event_source_check` 7155, `POST event_approve` 7178, `POST event_skip` 7226, `POST event_answer` 7240, `POST extra_save` 7267, `POST extra_drop` 7356, `POST photo_add` 7365, `POST photo_drop` 7412, `GET claims` 7426, `POST spots_hide` 7435, `POST mgr_mail` 7443, `POST claim_add` 7453, `POST claim_drop` 7505, `POST premium_ask` 7515, `POST space_set` 7540 |
| school closings (step P8; docs/closures.md) | `GET closures` 7558, `POST closures_watch` 7565, `POST closure_policy` 7574, `GET closure_answer` 7591, `POST closure_answer` 7602, `POST closure_optin` 7619, `POST closure_test` 7632, `POST edit_add` 7642 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 7665 |
| more of the listing in the manager's own tools (step M2; see "more of the… | `POST listing_more` 7738 |
| a profile | `GET profile` 7754, `GET plan_keys` 7762 |
| the passport | `GET passport` 7789, `POST passport_save` 7793, `POST passport_reset` 7820, `POST school_save` 7839, `POST grades_save` 7849, `POST ages_save` 7862, `POST kids_save` 7876, `POST week_save` 7903, `POST week_delete` 7922, `POST summer_save` 7937, `POST summer_delete` 7947, `POST daysoff_save` 7954, `POST daysoff_delete` 7964, `POST share_one` 7972 |
| groups | `POST group_create` 8017, `POST group_peek` 8035, `POST group_join` 8048, `POST invite_add` 8094, `POST invite_remove` 8117, `POST kid_save` 8128, `POST sync` 8158, `POST kid_delete` 8186, `GET group` 8194, `POST member_decide` 8220, `POST group_leave` 8243, `POST group_code` 8254, `POST group_rename` 8263, `POST group_delete` 8273 |
