# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (9649 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–36 | (top of the file) | `readJson` 20, `STAGING_URL` 36 |
| 37–204 | switches | `switchOn` 134, `ageStep` 152, `gradesToAges` 154, `agesBetween` 155, `notPosted` 169, `typeIcon` 203 |
| 205–276 | site copy | `copyId` 211, `emailId` 217, `isRemoved` 228, `T` 229, `copyNow` 242, `emailCopy` 247, `dropEmpty` 260, `stamp` 268, `sharePagePath` 272, `sharePageStamp` 274 |
| 277–298 | helpers | `esc` 278, `link` 279, `expandGrades` 285, `longDate` 292, `checkedOn` 295, `checkedLine` 296, `telHref` 297 |
| 299–323 | validation | `isUrl` 323 |
| 324–718 | links out to programs | `outUrl` 332, `bareHost` 340, `ownHosts` 342, `howToRead` 428, `flat` 430, `namesSchool` 431, `checkList` 434, `isIso` 528, `okDays` 529, `kindError` 578, `reachMiles` 619, `CAMP_GUIDES` 624, `guideOf` 625 |
| 719–768 | events from listings | — |
| 769–1107 | page shell | `correctionHref` 784, `dayScene` 789, `weekendScene` 820, `summerScene` 853, `street` 879, `getAppDialog` 918, `layout` 942 |
| 1108–1113 | calendar files for registration dates | — |
| 1114–1193 | ↳ days of the week, and days off | `daysText` 1115, `daysLine` 1116, `pickyDays` 1117, `isoAdd` 1118, `weekday` 1119, `dayDate` 1120, `closedDays` 1122, `schoolOff` 1130, `schoolLastDay` 1131, `campsOn` 1134, `nextOff` 1143, `ordinal` 1150, `ordDate` 1151, `offSpan` 1152, `lowerSeason` 1153, `offAsk` 1154, `nextOffBar` 1155, `ymd` 1158, `nextDay` 1159, `shortDate` 1160, `upcomingDates` 1161, `dateKind` 1163, `kindTag` 1165, `calTitle` 1166, `calDetails` 1167, `gcalUrl` 1168, `icsText` 1173, `icsLines` 1174, `icsFile` 1175 |
| 1194–1205 | reviews | `stars` 1195, `allReviewsFor` 1196, `reviewsFor` 1197, `kidReviewsFor` 1198, `gradeWord` 1199, `kidBy` 1201, `monthYear` 1202, `schoolShort` 1203 |
| 1206–1222 | pieces shared by the program card and the program page | `gradeText` 1207, `gradeStrip` 1208, `phoneLink` 1213, `contactHtml` 1214, `registerText` 1215 |
| 1223–1281 | ↳ sign-up dates for someone signed in ("datesNeedAccount"; docs/pages.md… | `dateLocked` 1230, `gatedCls` 1231, `lockLinks` 1233, `datesLock` 1236, `gatedLd` 1245, `withGatedLd` 1246, `datesHtml` 1252, `nextTermHtml` 1256, `average` 1263, `reviewItems` 1264, `reviewsBlock` 1266, `sourceLinks` 1274, `programPath` 1275, `fullName` 1277 |
| 1282–1318 | neighborhoods | `hoodSlug` 1285, `dayLabel` 1287, `daySlug` 1288, `dayPath` 1289, `schoolHoods` 1290, `programHoods` 1291, `hoods` 1293, `hoodPath` 1300, `hoodLinks` 1301, `plural` 1302, `schoolRow` 1305, `haystack` 1315 |
| 1319–1436 | where things are | `coordsOf` 1325, `milesApart` 1332, `placesOf` 1335, `NEAR_HOODS` 1345, `milesFrom` 1389, `milesText` 1390, `kindsOf` 1391, `saysHelp` 1396, `offersHelp` 1397, `costKinds` 1398, `freeOnlyFor` 1402, `schoolRun` 1405, `campOnly` 1410, `clubGrades` 1412, `clubsOfType` 1413, `clubDays` 1415, `clubBrief` 1416, `clubsByType` 1417, `itemAttrs` 1419, `typeTags` 1420, `mini` 1423, `servedLines` 1425, `programRow` 1429 |
| 1437–1605 | one row for every list | `offBreaks` 1445, `campAgeList` 1451, `shapeFor` 1452, `listRow` 1456, `heroGo` 1489, `planLine` 1492, `nearRow` 1503, `nearMap` 1504, `sortedSchools` 1513, `focusOn` 1514, `schoolSelect` 1515, `focusCard` 1516, `filterBar` 1542, `bulb` 1603, `noMatch` 1604 |
| 1606–1641 | program card | `card` 1607 |
| 1642–1644 | a page per program | `listNames` 1643 |
| 1645–1658 | dates by email | `longDay` 1656, `sendOn` 1658 |
| 1659–1697 | ↳ this week at a school | `weekMonday` 1663, `earlyWhat` 1668, `schoolWeek` 1674, `weekendEvents` 1693, `weekLabel` 1694, `thisMonday` 1696 |
| 1698–2020 | ↳ when did each date reach the site? | `phillyDay` 1704, `firstSeen` 1705, `postedOn` 1729, `dayAfter` 1730, `signupItems` 1741, `noteDays` 1755, `mailUrl` 1757, `mailLink` 1759, `leadPart` 1773, `lateAlertItems` 1819, `alertsFeed` 1855, `alertsBox` 1867, `followBox` 1903, `datesBox` 1931, `stopPage` 1934, `alertsPage` 1946, `servedBy` 1970, `servedSummary` 1972, `servedPills` 1981, `programAddress` 1985, `programTitle` 1995, `fold` 2016 |
| 2021–2252 | a program's page | `campOf` 2026, `partsOf` 2028, `runsStrip` 2030, `kindSection` 2031, `offDatesHtml` 2037, `spotItem` 2062, `spotlight` 2064, `programPage` 2073, `programsPage` 2231 |
| 2253–2342 | program types | `KIND_LIST` 2258, `ofKind` 2260, `typeCount` 2261, `liveTypes` 2262, `typeChips` 2263, `kindSections` 2266, `shapedAll` 2273, `typeSections` 2278, `pageNav` 2291, `typesPage` 2292, `typePage` 2302 |
| 2343–2368 | by day of the week | `byDayPage` 2345 |
| 2369–2377 | pages | `forSchool` 2370, `schoolChecked` 2373, `tally` 2374, `clock` 2375, `gradeSpan` 2376 |
| 2378–2428 | the school finder | `streetKey` 2380, `milesBetween` 2381, `finderData` 2386, `finderBox` 2400, `schoolsPage` 2408 |
| 2429–2686 | a page for each school that isn't covered yet | `uncoveredPath` 2438, `nearTo` 2439, `milesPill` 2440, `nearbyFor` 2441, `askPanel` 2453, `uncoveredSchoolPage` 2467, `uncoveredIndexed` 2524, `schoolRequestPage` 2527, `schoolRequestPhp` 2551, `schoolWeekSection` 2563, `schoolPage` 2602 |
| 2687–2996 | the share kit (step P9b; docs/pages.md, "The share kit") | `kitPath` 2694, `kitLink` 2695, `kitButton` 2696, `kitScript` 2703, `kitWhat` 2705, `sharePage` 2707, `kitListing` 2757, `KIT_AT` 2758, `placeData` 2774, `placeInput` 2775, `heroNames` 2781, `offOption` 2795, `heroSearch` 2796, `homePage` 2821, `neighborhoodsPage` 2899, `neighborhoodPage` 2927 |
| 2997–3613 | terms of use | `termsPage` 3001, `privacyPage` 3097, `supportPage` 3264, `aboutPage` 3292, `suggestPage` 3365, `ideasPage` 3453, `ideasThanksPage` 3492, `thanksPage` 3498, `sendPhp` 3506, `fail` 3513, `field` 3519, `one_line` 3524 |
| 3614–3731 | contact | `contactPage` 3615, `contactThanksPage` 3665, `contactPhp` 3670, `fail` 3677, `field` 3683, `one_line` 3688 |
| 3732 | days off | — |
| 3733–3990 | a page for each day, or break, that school is closed | `fullDay` 3738, `monthDay` 3739, `dayOffPage` 3740, `daysOffBits` 3816, `offFacts` 3846, `headsUpBox` 3853, `dayCampsPage` 3857, `daysOffPage` 3899 |
| 3991–4089 | share groups (accounts, class codes) | `premiumMode` 3996, `REQUESTS` 4002, `REQUEST_RULES` 4009, `CLOSURES` 4019, `clDistrict` 4027, `clSchools` 4030, `clOff` 4031, `closuresConf` 4032, `closuresPhp` 4033, `PM_PRICE` 4042, `PM_PAY` 4052, `STRIPE_CONF` 4067 |
| 4090–4148 | what each planner looks like, for someone who hasn't signed in | `planExample` 4095 |
| 4149–4363 | the planners, for someone who hasn't signed in | `showIcon` 4170, `miniArt` 4192, `heroCta` 4194, `showExample` 4197, `planShow` 4296, `groupsAttrs` 4363 |
| 4364–4388 | directors | `baseDomain` 4370, `claimMode` 4372 |
| 4389–4544 | events from listings | `EVENTS_SHEET` 4399, `listingFrameHead` 4416, `EVENT_RULES` 4430, `eventPath` 4436, `eventHost` 4439, `stagingEvents` 4448, `eventOrder` 4458, `eventsOf` 4462, `evClock` 4467, `evTime` 4468, `evDay` 4469, `evWhen` 4470, `evWhere` 4471, `evPrice` 4472, `evFactsSum` 4475, `evAges` 4478, `evOffset` 4487, `evIso` 4488, `evUtc` 4489, `evEndUtc` 4490, `evDetails` 4491, `eventGcal` 4492, `eventIcsPath` 4493, `eventIcs` 4494, `evData` 4506, `evGone` 4507, `eventRow` 4509, `eventShape` 4519, `eventsSection` 4522, `eventLine` 4530, `hoodEvents` 4532 |
| 4545–4878 | ↳ following events, adding them, and a phone's own calendar (step B3;… | `hoodRow` 4550, `eventHoods` 4551, `nearMilesWords` 4574, `topicWord` 4575, `eventsMail` 4576, `eventAlerts` 4584, `evFollowKeys` 4596, `evAutoTick` 4597, `feedAddress` 4600, `evPhone` 4601, `likeTheseBox` 4610, `eventsFeedPhp` 4631, `eventPage` 4669, `bulletinPage` 4729, `builtEvents` 4762, `EVENTS_CONF` 4763, `daysSince` 4771, `staleTold` 4772, `asksFor` 4773, `programTile` 4779, `claimListings` 4785, `lookWhat` 4789, `lookFacts` 4790, `claimListingsBare` 4794, `moreFields` 4805, `campMoreFields` 4812, `moreDates` 4813, `listingFields` 4816, `notPostedWords` 4825, `listingTools` 4826, `photoSlot` 4835, `premiumSlot` 4838, `closureWords` 4843, `closureSlot` 4844, `closureStrip` 4847, `spaceSlot` 4849, `askSlot` 4854, `askRowSlot` 4862, `claimedMark` 4869, `jumpNav` 4871, `accountHoods` 4873, `groupsScript` 4878 |
| 4879–5133 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4883, `artChip` 4885, `artBox` 4886, `artKid` 4888, `artYearRibbon` 4891, `artPencil` 4901, `artListingKept` 4903, `artStar` 4939, `artBulb` 4940, `artPin` 4941, `artCloudQ` 4942, `artRow` 4944, `accountArt` 4947, `accountPage` 5029, `profilePage` 5114, `movedPage` 5126 |
| 5134–6691 | for the people who manage a program | `CLAIM_GETS` 5136, `CLAIM_GETS_ALL` 5137, `claimDemo` 5145, `directorsPage` 5185, `premiumPage` 5266, `claimWhyOptions` 5412, `claimWords` 5413, `editClaimsPhp` 5445, `cl_pager` 5617, `tell` 5665, `groupsInfo` 6026, `joinPage` 6031, `groupPage` 6051, `groupsApiPhp` 6063, `queuePhp` 6085, `mailPhp` 6088, `readbackPhp` 6092, `contentPhp` 6108, `eventsPhp` 6111, `MODERATION` 6114, `emailHidden` 6129, `phpCopy` 6138, `phpCallArgs` 6172, `checkSendIds` 6196, `boardPage` 6201, `rvNames` 6414, `reviewPage` 6415, `reviewPolicyPage` 6502, `reviewThanksPage` 6548, `reviewNoScriptPhp` 6560, `reviewPhp` 6570, `fail` 6582, `field` 6588, `one_line` 6593 |
| 6692–6812 | sending mail | `pas_mail_key` 6698, `pas_mail_via` 6706, `pas_mail_note` 6708, `pas_mail_state` 6721, `pas_mail_week` 6726, `pas_mail_kind` 6734, `pas_postmark` 6737, `pas_mail_via` 6766, `pas_mail_note` 6767, `pas_mail_state` 6768, `pas_mail_week` 6769, `pas_mail_kind` 6770, `pas_postmark` 6771, `mailerPhp` 6773, `apiFunctionsPhp` 6779, `apiConstsPhp` 6793, `sentCountPhp` 6804 |
| 6813–6865 | a staging copy's server code (step S1 of the master plan;… | `STAGING_PARTS` 6817, `stagingPart` 6831, `stagingSwap` 6834, `stagingFile` 6855 |
| 6866–7091 | edit mode | `teamGroups` 6943, `editAuthPhp` 6948, `edit_key` 6953, `edit_db` 6969, `edit_account` 6997, `edit_admin` 7020, `edit_row_can` 7028, `edit_editor` 7037, `edit_signed_in` 7054, `edit_owner` 7058, `edit_can` 7062, `edit_can_any` 7070, `edit_pages` 7077, `edit_open` 7085 |
| 7092–7649 | the admin's own frame (step A10 of the master plan; docs/setup.md, "Site… | `adminFramePhp` 7099, `admin_groups` 7103, `admin_counts` 7111, `admin_side` 7140, `adminLayout` 7163, `editSignInPage` 7215, `editIndexPhp` 7229, `editStatsPhp` 7252, `editRequestsPhp` 7396, `editEmails` 7477, `emailTestLines` 7479, `editEmailsPage` 7480, `editEmailsPhp` 7493, `email_test_allowed` 7508, `email_test_send` 7520, `editSentPhp` 7557, `editPage` 7575, `editPhp` 7634, `ghPhp` 7648 |
| 7650–7727 | the research runs' queue | `editQueuePhp` 7651 |
| 7728–7865 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 7734, `editAutopilotPage` 7737, `editNeedsPhp` 7759, `whoNoticeWords` 7765, `editClosuresPhp` 7773, `editAutopilotPhp` 7778, `switchesConfig` 7781, `editSwitchesPhp` 7789, `editHomePhp` 7790, `homeSearchConfig` 7793, `hoodNameOf` 7804, `teamListings` 7806, `listingsPhp` 7826, `editListingsPhp` 7830, `editSchoolsPhp` 7850, `editPeoplePhp` 7858 |
| 7866–7899 | summer camps | `OUTSIDE_AREA` 7888, `campAreas` 7889, `travelLine` 7892, `vouchLine` 7898, `seasonPill` 7899 |
| 7900–7966 | summer schedule | `lowCost` 7914, `utcDay` 7922, `plusDays` 7923, `mondayOf` 7924, `campWeeks` 7925, `summerPlan` 7952 |
| 7967–7972 | my kids' calendar | — |
| 7973–8389 | Kids' Playground | `mapHood` 7995, `HOOD_AREA` 8055, `mapArea` 8067, `mapAreas` 8068, `surpriseHoods` 8085, `kidsStar` 8122, `kidsDot` 8123, `kidsIcon` 8214, `bingoCard` 8223, `actHits` 8280, `kidsData` 8294, `kidsDataV` 8327, `kidsShowcase` 8332, `kidsHow` 8360, `kidsPage` 8371 |
| 8390–8508 | Account Features | `FEATS` 8394, `featArt` 8397, `featPage` 8429 |
| 8509–8942 | the planners in one place | `schedulesPage` 8511, `todoPage` 8579, `calendarPage` 8632, `summerSchedulePage` 8771, `summerWeeksPage` 8891 |
| 8943–9185 | a page per summer camp | `campPath` 8945, `campLink` 8947, `campAsListing` 8949, `campAges` 8950, `campPrice` 8951, `campHoursShort` 8952, `campWeeksShort` 8953, `summerBlock` 8957, `campPage` 8997, `campMovedPage` 9059, `summerCampsPage` 9073, `sponsoredPage` 9124, `freeCampsPage` 9153 |
| 9186–9224 | school closings (step P8 of the master plan; docs/closures.md) | `closuresPage` 9193, `closuresAnswerPage` 9217 |
| 9225–9302 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 9231, `followMini` 9237, `datesPage` 9243 |
| 9303–9338 | weekend classes | `weekendAreas` 9308, `weekendByArea` 9309, `weekendRow` 9310, `weekendPage` 9315 |
| 9339–9431 | all programs | `allProgramsPage` 9344, `notFoundPage` 9422 |
| 9432–9649 | write | `write` 9434 |

## src/server/groups-api.php (8583 lines)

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
| 1541–1578 | numbers by school, and where a sign-up came from (step P9a;… | `signup_source` 1547, `planned_today` 1554, `days_from` 1558, `families_active` 1561, `school_numbers` 1568 |
| 1579–1699 | co-parents | `home_id` 1588, `household` 1589, `in_list` 1595, `home_user` 1596, `named` 1601, `coparent_out` 1603, `send_coparent_invite` 1622, `me_out` 1640, `has_family` 1655, `is_admin` 1663, `team_pages` 1672, `role_of` 1696 |
| 1700–1733 | directors | `listings` 1704, `base_domain` 1709, `email_domain` 1714, `stats_of` 1719 |
| 1734–2005 | notifications on a phone or computer (web push) | `meta_get` 1739, `meta_set` 1740, `b64u_dec` 1741, `ec_point` 1745, `vapid` 1749, `push_endpoint_ok` 1769, `push_state` 1779, `push_send` 1785, `push_to_user` 1827, `push_feed` 1838, `event_fits` 1847, `push_events` 1863, `push_due` 1902, `push_note` 1935, `push_ahead` 1955, `alerts_tally` 1970, `push_run` 1978 |
| 2006–2207 | premium listings | `premium_mode` 2010, `is_premium` 2015, `events_on` 2025, `events_rules` 2026, `events_limit` 2027, `events_used` 2035, `holds` 2040, `premium_shows` 2044, `photos_public` 2049, `photos_of` 2054, `social_url` 2063, `post_url` 2078, `extra_live` 2083, `extras_out` 2090, `stats_more` 2103, `premium_out` 2121, `claim_out` 2141, `space_of` 2199, `photo_live` 2204, `photo_file` 2207 |
| 2208–2324 | a manager's own fields | `manager_fields_mode` 2223, `claim_by_domain` 2225, `lf_time` 2230, `lf_day_names` 2235, `told_sum` 2244, `lf_apply` 2251, `repo_json` 2258, `lf_publish` 2265, `my_claims` 2320 |
| 2325–2616 | more of the listing in the manager's own tools (step M2) | `lf_mins` 2339, `lf_clock` 2341, `lf_span` 2349, `lf_md` 2357, `lf_join` 2358, `lf_monday` 2359, `lf_session` 2362, `lf_weeks_line` 2369, `more_district_days` 2374, `lf_link_opens` 2386, `more_old` 2406, `more_part` 2419, `more_send` 2587 |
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
| 5675–6166 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 5683, `ap_github_ready` 5690, `summary_on` 5691, `owner_push` 5698, `publish_watch` 5711, `staging_watch` 5737, `code_watch` 5744, `code_review_run` 5765, `code_review_files` 5773, `code_review_queue` 5798, `sum_plural` 5823, `sum_when` 5824, `owner_summary` 5826, `sign_in` 6015, `http_get` 6050, `google_email` 6063, `edit_key_state` 6088, `edit_key_out` 6123, `year_end` 6128 |
| 6167–8583 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 6172 |
| one more for an event (step B1) | `POST event_hit` 6190 |
| is everything working? | `GET health` 6202 |
| signing in | `POST login_start` 6212, `POST login_finish` 6241, `POST login_google` 6265, `POST email_start` 6276, `POST email_finish` 6303, `GET me` 6338, `GET school_ask` 6346, `POST school_ask` 6352, `POST logout` 6360, `POST logout_all` 6367, `POST set_name` 6375, `POST basics` 6386, `POST phone_save` 6407, `POST hood_save` 6415 |
| following and favorites | `GET marks` 6425, `POST follow` 6432 |
| an event on My kids' calendar (step B3) | `POST event_add` 6455, `POST event_remove` 6466 |
| asks (Phase 14, Part 1) | `POST request_add` 6475, `POST request_stop` 6481, `POST request_answer` 6490 |
| stopping from an email, with no sign-in | `GET stopped` 6509, `POST stop` 6521, `POST unmute` 6556, `POST follow_synced` 6565, `POST follow_clear` 6578, `POST fav` 6584, `POST listed` 6597 |
| co-parents | `POST coparent_invite` 6606, `POST coparent_resend` 6620, `POST coparent_cancel` 6629, `POST coparent_accept` 6635, `POST coparent_end` 6683, `POST delete_account` 6696 |
| payments through Stripe (step P7) | `POST stripe_hook` 6711, `GET sponsored` 6719, `POST sponsored_hit` 6733, `POST premium_free` 6752 |
| directors | `GET claimed` 6769, `GET photo` 6791, `GET extras` 6815 |
| notifications | `GET push_key` 6824, `POST push_on` 6831, `POST push_off` 6849, `POST push_mode` 6859, `POST push_test` 6868, `POST push_run` 6880 |
| reviews (scaling plan, Phase 6) | `POST review_add` 6940, `GET review_check` 6986, `GET told_check` 7004, `GET event_check` 7025, `GET code_check` 7041 |
| a manager's update, read back to them (step M1) | `GET readback_view` 7055, `POST readback_answer` 7063, `GET photo_look` 7097 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 7118, `POST claim_code_finish` 7164 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 7204, `POST mail_out` 7214, `POST mail_sent` 7234, `POST outreach_copy` 7251, `POST ask` 7259 |
| events (step B1; docs/events.md) | `POST event_save` 7298, `POST event_cancel` 7347, `POST event_source` 7361, `POST event_source_check` 7410, `POST event_approve` 7433, `POST event_skip` 7481, `POST event_answer` 7495, `POST extra_save` 7522, `POST extra_drop` 7611, `POST photo_add` 7620, `POST photo_drop` 7667, `GET claims` 7681, `POST spots_hide` 7690, `POST mgr_mail` 7698, `POST claim_add` 7708, `POST claim_drop` 7760, `POST premium_ask` 7770, `POST space_set` 7795 |
| school closings (step P8; docs/closures.md) | `GET closures` 7813, `POST closures_watch` 7820, `POST closure_policy` 7829, `GET closure_answer` 7846, `POST closure_answer` 7857, `POST closure_optin` 7874, `POST closure_test` 7887, `POST edit_add` 7897 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 7920 |
| more of the listing in the manager's own tools (step M2; see "more of the… | `POST listing_more` 7993 |
| a profile | `GET profile` 8008, `GET plan_keys` 8016 |
| the passport | `GET passport` 8043, `POST passport_save` 8047, `POST passport_reset` 8074, `POST school_save` 8093, `POST grades_save` 8103, `POST ages_save` 8116, `POST kids_save` 8130, `POST week_save` 8157, `POST week_delete` 8177, `POST summer_save` 8192, `POST summer_delete` 8203, `POST daysoff_save` 8210, `POST daysoff_delete` 8221, `POST share_one` 8229 |
| groups | `POST group_create` 8274, `POST group_peek` 8292, `POST group_join` 8307, `POST invite_add` 8360, `POST invite_remove` 8383, `POST kid_save` 8394, `POST sync` 8425, `POST kid_delete` 8456, `GET group` 8465, `GET group_who` 8496, `POST group_named` 8509, `POST member_decide` 8518, `POST group_leave` 8542, `POST group_code` 8554, `POST group_rename` 8563, `POST group_delete` 8573 |
