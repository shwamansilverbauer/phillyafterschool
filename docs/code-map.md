# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (9540 lines)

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
| 2917–3530 | terms of use | `termsPage` 2921, `privacyPage` 3017, `supportPage` 3181, `aboutPage` 3209, `suggestPage` 3282, `ideasPage` 3370, `ideasThanksPage` 3409, `thanksPage` 3415, `sendPhp` 3423, `fail` 3430, `field` 3436, `one_line` 3441 |
| 3531–3648 | contact | `contactPage` 3532, `contactThanksPage` 3582, `contactPhp` 3587, `fail` 3594, `field` 3600, `one_line` 3605 |
| 3649 | days off | — |
| 3650–3907 | a page for each day, or break, that school is closed | `fullDay` 3655, `monthDay` 3656, `dayOffPage` 3657, `daysOffBits` 3733, `offFacts` 3763, `headsUpBox` 3770, `dayCampsPage` 3774, `daysOffPage` 3816 |
| 3908–4009 | share groups (accounts, class codes) | `premiumMode` 3913, `REQUESTS` 3921, `REQUEST_RULES` 3928, `CLOSURES` 3939, `clDistrict` 3947, `clSchools` 3950, `clOff` 3951, `closuresConf` 3952, `closuresPhp` 3953, `PM_PRICE` 3962, `PM_PAY` 3972, `STRIPE_CONF` 3987 |
| 4010–4068 | what each planner looks like, for someone who hasn't signed in | `planExample` 4015 |
| 4069–4283 | the planners, for someone who hasn't signed in | `showIcon` 4090, `miniArt` 4112, `heroCta` 4114, `showExample` 4117, `planShow` 4216, `groupsAttrs` 4283 |
| 4284–4308 | directors | `baseDomain` 4290, `claimMode` 4292 |
| 4309–4460 | events from listings | `EVENTS_SHEET` 4319, `listingFrameHead` 4336, `EVENT_RULES` 4346, `eventPath` 4352, `eventHost` 4355, `stagingEvents` 4364, `eventOrder` 4374, `eventsOf` 4378, `evClock` 4383, `evTime` 4384, `evDay` 4385, `evWhen` 4386, `evWhere` 4387, `evPrice` 4388, `evFactsSum` 4391, `evAges` 4394, `evOffset` 4403, `evIso` 4404, `evUtc` 4405, `evEndUtc` 4406, `evDetails` 4407, `eventGcal` 4408, `eventIcsPath` 4409, `eventIcs` 4410, `evData` 4422, `evGone` 4423, `eventRow` 4425, `eventShape` 4435, `eventsSection` 4438, `eventLine` 4446, `hoodEvents` 4448 |
| 4461–4794 | ↳ following events, adding them, and a phone's own calendar (step B3;… | `hoodRow` 4466, `eventHoods` 4467, `nearMilesWords` 4490, `topicWord` 4491, `eventsMail` 4492, `eventAlerts` 4500, `evFollowKeys` 4512, `evAutoTick` 4513, `feedAddress` 4516, `evPhone` 4517, `likeTheseBox` 4526, `eventsFeedPhp` 4547, `eventPage` 4585, `bulletinPage` 4645, `builtEvents` 4678, `EVENTS_CONF` 4679, `daysSince` 4687, `staleTold` 4688, `asksFor` 4689, `programTile` 4695, `claimListings` 4701, `lookWhat` 4705, `lookFacts` 4706, `claimListingsBare` 4710, `moreFields` 4721, `campMoreFields` 4728, `moreDates` 4729, `listingFields` 4732, `notPostedWords` 4741, `listingTools` 4742, `photoSlot` 4751, `premiumSlot` 4754, `closureWords` 4759, `closureSlot` 4760, `closureStrip` 4763, `spaceSlot` 4765, `askSlot` 4770, `askRowSlot` 4778, `claimedMark` 4785, `jumpNav` 4787, `accountHoods` 4789, `groupsScript` 4794 |
| 4795–5049 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4799, `artChip` 4801, `artBox` 4802, `artKid` 4804, `artYearRibbon` 4807, `artPencil` 4817, `artListingKept` 4819, `artStar` 4855, `artBulb` 4856, `artPin` 4857, `artCloudQ` 4858, `artRow` 4860, `accountArt` 4863, `accountPage` 4945, `profilePage` 5030, `movedPage` 5042 |
| 5050–6603 | for the people who manage a program | `CLAIM_GETS` 5052, `CLAIM_GETS_ALL` 5053, `claimDemo` 5061, `directorsPage` 5101, `premiumPage` 5182, `claimWhyOptions` 5328, `claimWords` 5329, `editClaimsPhp` 5359, `cl_pager` 5530, `tell` 5578, `groupsInfo` 5936, `joinPage` 5941, `groupPage` 5960, `groupsApiPhp` 5972, `queuePhp` 5994, `mailPhp` 5997, `readbackPhp` 6001, `contentPhp` 6020, `eventsPhp` 6023, `MODERATION` 6026, `emailHidden` 6041, `phpCopy` 6050, `phpCallArgs` 6084, `checkSendIds` 6108, `boardPage` 6113, `rvNames` 6326, `reviewPage` 6327, `reviewPolicyPage` 6414, `reviewThanksPage` 6460, `reviewNoScriptPhp` 6472, `reviewPhp` 6482, `fail` 6494, `field` 6500, `one_line` 6505 |
| 6604–6724 | sending mail | `pas_mail_key` 6610, `pas_mail_via` 6618, `pas_mail_note` 6620, `pas_mail_state` 6633, `pas_mail_week` 6638, `pas_mail_kind` 6646, `pas_postmark` 6649, `pas_mail_via` 6678, `pas_mail_note` 6679, `pas_mail_state` 6680, `pas_mail_week` 6681, `pas_mail_kind` 6682, `pas_postmark` 6683, `mailerPhp` 6685, `apiFunctionsPhp` 6691, `apiConstsPhp` 6705, `sentCountPhp` 6716 |
| 6725–6777 | a staging copy's server code (step S1 of the master plan;… | `STAGING_PARTS` 6729, `stagingPart` 6743, `stagingSwap` 6746, `stagingFile` 6767 |
| 6778–7003 | edit mode | `teamGroups` 6855, `editAuthPhp` 6860, `edit_key` 6865, `edit_db` 6881, `edit_account` 6909, `edit_admin` 6932, `edit_row_can` 6940, `edit_editor` 6949, `edit_signed_in` 6966, `edit_owner` 6970, `edit_can` 6974, `edit_can_any` 6982, `edit_pages` 6989, `edit_open` 6997 |
| 7004–7556 | the admin's own frame (step A10 of the master plan; docs/setup.md, "Site… | `adminFramePhp` 7011, `admin_groups` 7015, `admin_counts` 7023, `admin_side` 7052, `adminLayout` 7075, `editSignInPage` 7127, `editIndexPhp` 7141, `editStatsPhp` 7164, `editRequestsPhp` 7303, `editEmails` 7384, `emailTestLines` 7386, `editEmailsPage` 7387, `editEmailsPhp` 7400, `email_test_allowed` 7415, `email_test_send` 7427, `editSentPhp` 7464, `editPage` 7482, `editPhp` 7541, `ghPhp` 7555 |
| 7557–7633 | the research runs' queue | `editQueuePhp` 7558 |
| 7634–7760 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 7640, `editAutopilotPage` 7643, `editNeedsPhp` 7664, `editClosuresPhp` 7668, `editAutopilotPhp` 7673, `switchesConfig` 7676, `editSwitchesPhp` 7684, `editHomePhp` 7685, `homeSearchConfig` 7688, `hoodNameOf` 7699, `teamListings` 7701, `listingsPhp` 7721, `editListingsPhp` 7725, `editSchoolsPhp` 7745, `editPeoplePhp` 7753 |
| 7761–7794 | summer camps | `OUTSIDE_AREA` 7783, `campAreas` 7784, `travelLine` 7787, `vouchLine` 7793, `seasonPill` 7794 |
| 7795–7861 | summer schedule | `lowCost` 7809, `utcDay` 7817, `plusDays` 7818, `mondayOf` 7819, `campWeeks` 7820, `summerPlan` 7847 |
| 7862–7867 | my kids' calendar | — |
| 7868–8284 | Kids' Playground | `mapHood` 7890, `HOOD_AREA` 7950, `mapArea` 7962, `mapAreas` 7963, `surpriseHoods` 7980, `kidsStar` 8017, `kidsDot` 8018, `kidsIcon` 8109, `bingoCard` 8118, `actHits` 8175, `kidsData` 8189, `kidsDataV` 8222, `kidsShowcase` 8227, `kidsHow` 8255, `kidsPage` 8266 |
| 8285–8403 | Account Features | `FEATS` 8289, `featArt` 8292, `featPage` 8324 |
| 8404–8837 | the planners in one place | `schedulesPage` 8406, `todoPage` 8474, `calendarPage` 8527, `summerSchedulePage` 8666, `summerWeeksPage` 8786 |
| 8838–9080 | a page per summer camp | `campPath` 8840, `campLink` 8842, `campAsListing` 8844, `campAges` 8845, `campPrice` 8846, `campHoursShort` 8847, `campWeeksShort` 8848, `summerBlock` 8852, `campPage` 8892, `campMovedPage` 8954, `summerCampsPage` 8968, `sponsoredPage` 9019, `freeCampsPage` 9048 |
| 9081–9119 | school closings (step P8 of the master plan; docs/closures.md) | `closuresPage` 9088, `closuresAnswerPage` 9112 |
| 9120–9198 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 9127, `followMini` 9133, `datesPage` 9139 |
| 9199–9234 | weekend classes | `weekendAreas` 9204, `weekendByArea` 9205, `weekendRow` 9206, `weekendPage` 9211 |
| 9235–9327 | all programs | `allProgramsPage` 9240, `notFoundPage` 9318 |
| 9328–9540 | write | `write` 9330 |

## src/server/groups-api.php (8347 lines)

The accounts API. `build.mjs` writes it into the site as `groups/api.php`, with its settings filled in. Functions
first, then the 123 routes, which live in one `switch` on the method and action.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–89 | (top of the file) | `out` 84, `fail` 85, `b64` 86, `h` 87, `now` 88 |
| 90–371 | where things are kept | `data_dir` 91, `secret` 96, `db` 110, `seal_existing` 322, `q` 338, `row` 339, `val` 340, `bump` 342, `tidy` 347 |
| 372–414 | a copy of the database, once a day | `today_ny` 378, `backup_dir` 379, `last_backup` 380, `backup` 385 |
| 415–543 | a copy off the host, once a day | `offsite_repo` 427, `offsite_token` 428, `offsite_gh` 433, `offsite_key` 446, `offsite_seal` 447, `offsite_open` 452, `offsite_counts` 460, `offsite_state` 470, `offsite_photos_left` 476, `offsite_fail` 484, `offsite_run` 485 |
| 544–550 | slowing down guessing and floods | `who` 545, `too_many` 546, `note` 549 |
| 551–595 | the request | `str` 576, `first_name` 582, `person_name` 587, `group_name` 591 |
| 596–625 | who is signed in | `set_session_cookie` 597, `session_ends` 601, `current_user` 604, `need_user` 620 |
| 626–689 | email | `send_mail` 634, `t` 664, `paras` 671, `email_html` 676 |
| 690–710 | group codes | `new_code` 691, `tidy_code` 697, `code_mac` 698, `code_seal` 699, `code_open` 704 |
| 711–736 | what is kept about a child is encrypted in the file | `seal_key` 719, `seal` 720, `unseal` 727, `by_name` 735 |
| 737–765 | a child's week | `programs` 738, `schools` 751, `school_names` 752, `hoods` 761 |
| 766–789 | a phone number for texts | `phone_clean` 770, `phone_show` 775, `phone_set` 779 |
| 790–1060 | following and favorites | `mark_name` 794, `stop_code` 806, `stop_hash` 811, `stop_mark` 812, `muted` 818, `follow_kinds` 821, `only_mark` 828, `follow_on` 832, `follow_off` 846, `follow_off_all` 852, `fav_on` 856, `marks_out` 864, `clean_week` 885, `week_from_full` 905, `week_kid` 919, `week_count` 924, `week_follow` 926, `week_shares` 934, `clean_week_full` 945, `week_out` 970, `grade_list` 973, `kids_list` 975, `clean_summer` 986, `summer_out` 1014, `clean_daysoff` 1027, `daysoff_out` 1050 |
| 1061–1345 | the passport | `school_year` 1083, `passport_key` 1088, `passport_clean` 1089, `passport_kid` 1147, `passport_row` 1153, `passport_data` 1159, `passport_suggest` 1165, `passport_out` 1219, `program_pins` 1231, `passport_favs` 1245, `profile_out` 1251, `closures_mine` 1258, `kid_out` 1259, `membership` 1263, `invited` 1269, `not_invited` 1272, `invite_out` 1275, `send_invite` 1282, `invite_one` 1315, `need_owner` 1327, `my_groups` 1332, `ready` 1344 |
| 1346–1382 | numbers by school, and where a sign-up came from (step P9a;… | `signup_source` 1352, `planned_today` 1358, `days_from` 1362, `families_active` 1365, `school_numbers` 1372 |
| 1383–1503 | co-parents | `home_id` 1392, `household` 1393, `in_list` 1399, `home_user` 1400, `named` 1405, `coparent_out` 1407, `send_coparent_invite` 1426, `me_out` 1444, `has_family` 1459, `is_admin` 1467, `team_pages` 1476, `role_of` 1500 |
| 1504–1537 | directors | `listings` 1508, `base_domain` 1513, `email_domain` 1518, `stats_of` 1523 |
| 1538–1809 | notifications on a phone or computer (web push) | `meta_get` 1543, `meta_set` 1544, `b64u_dec` 1545, `ec_point` 1549, `vapid` 1553, `push_endpoint_ok` 1573, `push_state` 1583, `push_send` 1589, `push_to_user` 1631, `push_feed` 1642, `event_fits` 1651, `push_events` 1667, `push_due` 1706, `push_note` 1739, `push_ahead` 1759, `alerts_tally` 1774, `push_run` 1782 |
| 1810–2011 | premium listings | `premium_mode` 1814, `is_premium` 1819, `events_on` 1829, `events_rules` 1830, `events_limit` 1831, `events_used` 1839, `holds` 1844, `premium_shows` 1848, `photos_public` 1853, `photos_of` 1858, `social_url` 1867, `post_url` 1882, `extra_live` 1887, `extras_out` 1894, `stats_more` 1907, `premium_out` 1925, `claim_out` 1945, `space_of` 2003, `photo_live` 2008, `photo_file` 2011 |
| 2012–2128 | a manager's own fields | `manager_fields_mode` 2027, `claim_by_domain` 2029, `lf_time` 2034, `lf_day_names` 2039, `told_sum` 2048, `lf_apply` 2055, `repo_json` 2062, `lf_publish` 2069, `my_claims` 2124 |
| 2129–2421 | more of the listing in the manager's own tools (step M2) | `more_fields_on` 2140, `lf_mins` 2144, `lf_clock` 2146, `lf_span` 2154, `lf_md` 2162, `lf_join` 2163, `lf_monday` 2164, `lf_session` 2167, `lf_weeks_line` 2174, `more_district_days` 2179, `lf_link_opens` 2191, `more_old` 2211, `more_part` 2224, `more_send` 2392 |
| 2422–2614 | a manager's written update, read back to them (step M1) | `readback_on` 2431, `readback_days` 2432, `readback_runs` 2433, `readback_ctx` 2435, `readback_state` 2440, `readback_says` 2453, `readback_files` 2458, `readback_take` 2484, `readback_tell_owner` 2512, `readback_token` 2524, `readback_check` 2526, `readback_mail` 2533, `readback_sweep` 2566, `readback_confirm` 2580, `readback_fix` 2602, `readback_out` 2610 |
| 2615–2651 | asking for a school that isn't covered yet | `school_ask_on` 2619, `tell_owner` 2646 |
| 2652–2838 | asks | `request_on` 2668, `request_rule` 2676, `request_serves` 2684, `request_home` 2690, `request_days` 2695, `request_answer_of` 2700, `request_view` 2706, `request_make` 2720, `requests_out` 2745, `requests_for_listing` 2754, `requests_tell` 2778, `requests_run` 2814 |
| 2839–3124 | school closings and surprise early dismissals (step P8; docs/closures.md) | `closures_cfg` 2849, `closures_now` 2857, `closures_watch_on` 2858, `closures_families_on` 2859, `closures_school_ok` 2861, `closures_event_out` 2865, `closures_live` 2870, `closures_policy_of` 2872, `closures_programs` 2877, `closures_token` 2887, `closures_check` 2888, `closures_how` 2899, `closures_publish` 2906, `closures_watch` 2933, `closures_send` 2993, `closures_words` 3052, `closures_mail_parent` 3058, `closures_mail_roll` 3074, `closures_mail_fix` 3100, `closures_out` 3111 |
| 3125–3373 | emails to the people who run a listing | `listing_url` 3132, `listing_plain` 3133, `mgr_holders` 3135, `mgr_send` 3146, `mgr_next` 3168, `mgr_asks` 3179, `listing_page_on` 3184, `listing_look` 3189, `mgr_prompt` 3199, `mgr_plural` 3223, `mgr_numbers` 3225, `mgr_run` 3239 |
| 3374–3435 | a new account | `owner_note_mode` 3381, `signup_note` 3388, `signup_named` 3400, `signup_catchup` 3407, `signup_digest` 3416 |
| 3436–3803 | the private queue (scaling plan, Phase 2) | `ops_repo` 3464, `queue_ctx` 3465, `queue_run` 3475, `queue_outcomes` 3495, `queue_apply` 3528, `review_after_outcome` 3570, `queue_settle_proposal` 3576, `queue_merges` 3585, `queue_tell` 3617, `queue_reply` 3637, `answer_copies_on` 3650, `answer_copy` 3651, `queue_missing_words` 3670, `queue_reply_parts` 3679 |
| 3804–4077 | the mailbox (scaling plan, Phase 5) | `people_mail` 3818, `outreach_mode` 3825, `mail_key` 3833, `mail_shared_key` 3835, `mail_auth` 3844, `mail_id_str` 3852, `mail_text_in` 3854, `mail_first_name` 3860, `mail_store` 3863, `mail_draft` 3917, `mail_after_outcome` 3934, `mail_answer` 3945, `mail_answer_text` 3954, `mail_beat` 3998, `mail_state` 4019, `outreach_copy` 4033 |
| 4078–4194 | reviews and what managers add (scaling plan, Phase 6) | `mod_cfg` 4084, `mod_private` 4085, `review_fresh_mode` 4088, `listing_names` 4093, `content_mode` 4096, `claim_code_on` 4103, `mask_email` 4109, `content_decisions` 4114, `content_apply` 4144, `content_publish` 4174 |
| 4195–4427 | events from listings (step B1 of the master plan; docs/events.md) | `event_rule_words` 4203, `event_hold_words` 4222, `event_built` 4228, `event_state_words` 4230, `event_live_by` 4250, `events_out` 4266, `event_geocode` 4299, `event_from_form` 4321, `event_slug` 4403, `event_pass` 4409, `event_apply` 4417 |
| 4428–4571 | ↳ the pull requests | `event_pull_state` 4430, `event_pull_merged` 4439, `event_pull_closed` 4443, `event_pull_drop` 4447, `events_publish` 4456, `event_queue_item` 4518, `event_clean` 4526, `events_changed` 4537, `events_run` 4554 |
| 4572–4800 | following events, adding them, and what is ahead (step B3; docs/events.md,… | `events_follow_on` 4577, `events_today` 4578, `event_mark_name` 4586, `events_now` 4597, `event_told_facts` 4613, `event_when` 4614, `event_put` 4617, `muted_keys` 4632, `events_autofill` 4640, `events_autofill_all` 4651, `events_marks` 4661, `events_mine` 4668, `events_followed` 4688, `events_feed` 4694, `push_why` 4702, `events_ahead` 4716, `event_tell` 4746, `events_tell` 4776 |
| 4801–5224 | bringing events in from a page or a sheet (step B2; docs/events.md,… | `events_import_on` 4811, `ev_sheets_key` 4826, `events_sheet_template` 4831, `events_sheet_on` 4832, `events_import_for` 4834, `ev_match_key` 4836, `ev_asked_sum` 4839, `event_link_page` 4843, `ev_page_has_date` 4865, `ev_sheet_fetch` 4874, `ev_sheet_id` 4888, `ev_found_entry` 4893, `ev_found_merge` 4954, `ev_found_mail` 5005, `ev_page_take` 5026, `events_files` 5059, `ev_sheet_read` 5086, `ev_sheet_date` 5137, `ev_sheet_time` 5145, `ev_sheet_kind` 5153, `ev_sheet_why` 5160, `events_sheets_run` 5168, `ev_source_out` 5178, `ev_found_out` 5188, `ev_ask_out` 5196, `event_cancel_row` 5209 |
| 5225–5479 | payments through Stripe, and the Sponsored page (step P7) | `stripe_secret` 5239, `stripe_verify` 5246, `stripe_link_kind` 5262, `stripe_listing` 5269, `stripe_period_end` 5271, `stripe_invoice_sub` 5277, `premium_by_stripe` 5283, `premium_sweep` 5292, `claim_holders` 5302, `premium_billing` 5303, `stripe_tell` 5310, `stripe_apply` 5344, `stripe_hook` 5395, `sponsor_on` 5419, `day_text` 5421, `sponsor_season` 5424, `sponsor_test_kind` 5433, `sponsor_own_season` 5440, `sponsor_paid` 5448, `sponsor_taken_off` 5451, `sponsor_keys` 5454, `sponsor_out` 5468 |
| 5480–5970 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 5488, `ap_github_ready` 5495, `summary_on` 5496, `owner_push` 5503, `publish_watch` 5516, `staging_watch` 5542, `code_watch` 5549, `code_review_run` 5570, `code_review_files` 5578, `code_review_queue` 5603, `sum_plural` 5628, `sum_when` 5629, `owner_summary` 5631, `sign_in` 5820, `http_get` 5855, `google_email` 5868, `edit_key_state` 5893, `edit_key_out` 5928, `year_end` 5933 |
| 5971–8347 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 5976 |
| one more for an event (step B1) | `POST event_hit` 5994 |
| is everything working? | `GET health` 6006 |
| signing in | `POST login_start` 6016, `POST login_finish` 6045, `POST login_google` 6069, `POST email_start` 6080, `POST email_finish` 6107, `GET me` 6142, `GET school_ask` 6150, `POST school_ask` 6156, `POST logout` 6164, `POST logout_all` 6171, `POST set_name` 6179, `POST basics` 6190, `POST phone_save` 6211, `POST hood_save` 6219 |
| following and favorites | `GET marks` 6229, `POST follow` 6236 |
| an event on My kids' calendar (step B3) | `POST event_add` 6259, `POST event_remove` 6270 |
| asks (Phase 14, Part 1) | `POST request_add` 6279, `POST request_stop` 6285, `POST request_answer` 6294 |
| stopping from an email, with no sign-in | `GET stopped` 6313, `POST stop` 6325, `POST unmute` 6360, `POST follow_synced` 6369, `POST follow_clear` 6382, `POST fav` 6388, `POST listed` 6401 |
| co-parents | `POST coparent_invite` 6410, `POST coparent_resend` 6424, `POST coparent_cancel` 6433, `POST coparent_accept` 6439, `POST coparent_end` 6487, `POST delete_account` 6500 |
| payments through Stripe (step P7) | `POST stripe_hook` 6515, `GET sponsored` 6523, `POST sponsored_hit` 6537, `POST premium_free` 6556 |
| directors | `GET claimed` 6573, `GET photo` 6595, `GET extras` 6619 |
| notifications | `GET push_key` 6628, `POST push_on` 6635, `POST push_off` 6653, `POST push_mode` 6663, `POST push_test` 6672, `POST push_run` 6684 |
| reviews (scaling plan, Phase 6) | `POST review_add` 6743, `GET review_check` 6789, `GET told_check` 6807, `GET event_check` 6828, `GET code_check` 6844 |
| a manager's update, read back to them (step M1) | `GET readback_view` 6858, `POST readback_answer` 6866, `GET photo_look` 6900 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 6921, `POST claim_code_finish` 6967 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 7007, `POST mail_out` 7017, `POST mail_sent` 7037, `POST outreach_copy` 7054, `POST ask` 7062 |
| events (step B1; docs/events.md) | `POST event_save` 7101, `POST event_cancel` 7150, `POST event_source` 7164, `POST event_source_check` 7213, `POST event_approve` 7236, `POST event_skip` 7284, `POST event_answer` 7298, `POST extra_save` 7325, `POST extra_drop` 7414, `POST photo_add` 7423, `POST photo_drop` 7470, `GET claims` 7484, `POST spots_hide` 7493, `POST mgr_mail` 7501, `POST claim_add` 7511, `POST claim_drop` 7563, `POST premium_ask` 7573, `POST space_set` 7598 |
| school closings (step P8; docs/closures.md) | `GET closures` 7616, `POST closures_watch` 7623, `POST closure_policy` 7632, `GET closure_answer` 7649, `POST closure_answer` 7660, `POST closure_optin` 7677, `POST closure_test` 7690, `POST edit_add` 7700 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 7723 |
| more of the listing in the manager's own tools (step M2; see "more of the… | `POST listing_more` 7796 |
| a profile | `GET profile` 7812, `GET plan_keys` 7820 |
| the passport | `GET passport` 7847, `POST passport_save` 7851, `POST passport_reset` 7878, `POST school_save` 7897, `POST grades_save` 7907, `POST ages_save` 7920, `POST kids_save` 7934, `POST week_save` 7961, `POST week_delete` 7981, `POST summer_save` 7996, `POST summer_delete` 8007, `POST daysoff_save` 8014, `POST daysoff_delete` 8025, `POST share_one` 8033 |
| groups | `POST group_create` 8078, `POST group_peek` 8096, `POST group_join` 8109, `POST invite_add` 8155, `POST invite_remove` 8178, `POST kid_save` 8189, `POST sync` 8219, `POST kid_delete` 8250, `GET group` 8258, `POST member_decide` 8284, `POST group_leave` 8307, `POST group_code` 8318, `POST group_rename` 8327, `POST group_delete` 8337 |
