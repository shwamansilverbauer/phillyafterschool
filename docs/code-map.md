# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (9996 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–36 | (top of the file) | `readJson` 20, `STAGING_URL` 36 |
| 37–225 | switches | `switchOn` 155, `ageStep` 173, `gradesToAges` 175, `agesBetween` 176, `notPosted` 190, `typeIcon` 224 |
| 226–297 | site copy | `copyId` 232, `emailId` 238, `isRemoved` 249, `T` 250, `copyNow` 263, `emailCopy` 268, `dropEmpty` 281, `stamp` 289, `sharePagePath` 293, `sharePageStamp` 295 |
| 298–319 | helpers | `esc` 299, `link` 300, `expandGrades` 306, `longDate` 313, `checkedOn` 316, `checkedLine` 317, `telHref` 318 |
| 320–344 | validation | `isUrl` 344 |
| 345–743 | links out to programs | `outUrl` 353, `bareHost` 361, `ownHosts` 363, `howToRead` 449, `flat` 451, `namesSchool` 452, `checkList` 455, `isIso` 549, `okDays` 550, `kindError` 603, `reachMiles` 644, `CAMP_GUIDES` 649, `guideOf` 650 |
| 744–793 | events from listings | — |
| 794–1132 | page shell | `correctionHref` 809, `dayScene` 814, `weekendScene` 845, `summerScene` 878, `street` 904, `getAppDialog` 943, `layout` 967 |
| 1133–1138 | calendar files for registration dates | — |
| 1139–1218 | ↳ days of the week, and days off | `daysText` 1140, `daysLine` 1141, `pickyDays` 1142, `isoAdd` 1143, `weekday` 1144, `dayDate` 1145, `closedDays` 1147, `schoolOff` 1155, `schoolLastDay` 1156, `campsOn` 1159, `nextOff` 1168, `ordinal` 1175, `ordDate` 1176, `offSpan` 1177, `lowerSeason` 1178, `offAsk` 1179, `nextOffBar` 1180, `ymd` 1183, `nextDay` 1184, `shortDate` 1185, `upcomingDates` 1186, `dateKind` 1188, `kindTag` 1190, `calTitle` 1191, `calDetails` 1192, `gcalUrl` 1193, `icsText` 1198, `icsLines` 1199, `icsFile` 1200 |
| 1219–1230 | reviews | `stars` 1220, `allReviewsFor` 1221, `reviewsFor` 1222, `kidReviewsFor` 1223, `gradeWord` 1224, `kidBy` 1226, `monthYear` 1227, `schoolShort` 1228 |
| 1231–1247 | pieces shared by the program card and the program page | `gradeText` 1232, `gradeStrip` 1233, `phoneLink` 1238, `contactHtml` 1239, `registerText` 1240 |
| 1248–1320 | ↳ sign-up dates for someone signed in ("datesNeedAccount"; docs/pages.md… | `dateLocked` 1255, `gatedCls` 1256, `lockLinks` 1258, `datesLock` 1261, `gatedLd` 1270, `withGatedLd` 1271, `datesHtml` 1277, `nextTermHtml` 1281, `average` 1288, `reviewItems` 1289, `reviewsBlock` 1291, `sourceLinks` 1299, `programPath` 1300, `placeLd` 1303, `fullName` 1311 |
| 1321–1357 | neighborhoods | `hoodSlug` 1324, `dayLabel` 1326, `daySlug` 1327, `dayPath` 1328, `schoolHoods` 1329, `programHoods` 1330, `hoods` 1332, `hoodPath` 1339, `hoodLinks` 1340, `plural` 1341, `schoolRow` 1344, `haystack` 1354 |
| 1358–1475 | where things are | `coordsOf` 1364, `milesApart` 1371, `placesOf` 1374, `NEAR_HOODS` 1384, `milesFrom` 1428, `milesText` 1429, `kindsOf` 1430, `saysHelp` 1435, `offersHelp` 1436, `costKinds` 1437, `freeOnlyFor` 1441, `schoolRun` 1444, `campOnly` 1449, `clubGrades` 1451, `clubsOfType` 1452, `clubDays` 1454, `clubBrief` 1455, `clubsByType` 1456, `itemAttrs` 1458, `typeTags` 1459, `mini` 1462, `servedLines` 1464, `programRow` 1468 |
| 1476–1646 | one row for every list | `offBreaks` 1484, `campAgeList` 1490, `shapeFor` 1491, `listRow` 1495, `heroGo` 1528, `planLine` 1531, `nearRow` 1542, `nearMap` 1543, `sortedSchools` 1552, `focusOn` 1553, `schoolSelect` 1554, `focusCard` 1555, `filterBar` 1581, `bulb` 1644, `noMatch` 1645 |
| 1647–1682 | program card | `card` 1648 |
| 1683–1685 | a page per program | `listNames` 1684 |
| 1686–1699 | dates by email | `longDay` 1697, `sendOn` 1699 |
| 1700–1738 | ↳ this week at a school | `weekMonday` 1704, `earlyWhat` 1709, `schoolWeek` 1715, `weekendEvents` 1734, `weekLabel` 1735, `thisMonday` 1737 |
| 1739–2123 | ↳ when did each date reach the site? | `phillyDay` 1745, `firstSeen` 1746, `postedOn` 1770, `dayAfter` 1771, `signupItems` 1782, `noteDays` 1796, `mailUrl` 1798, `mailLink` 1800, `spaceMail` 1818, `feedEntry` 1821, `leadPart` 1828, `weekSpace` 1876, `lateAlertItems` 1877, `alertsFeed` 1913, `alertsBox` 1927, `followBox` 1963, `datesBox` 1991, `stopPage` 1994, `alertsPage` 2006, `servedBy` 2030, `servedSummary` 2032, `servedPills` 2041, `programAddress` 2045, `saysPhilly` 2057, `titleName` 2059, `picksUp` 2060, `programTitle` 2061, `campTitle` 2081, `servedShort` 2093, `programDescription` 2101, `fold` 2119 |
| 2124–2354 | a program's page | `campOf` 2129, `partsOf` 2131, `runsStrip` 2133, `kindSection` 2134, `offDatesHtml` 2140, `spotItem` 2165, `spotlight` 2167, `programPage` 2176, `programsPage` 2333 |
| 2355–2456 | program types | `KIND_LIST` 2360, `ofKind` 2362, `typeCount` 2363, `liveTypes` 2364, `typeChips` 2365, `typeChipsOf` 2366, `basedIn` 2370, `hoodTypes` 2371, `typeHoods` 2372, `kindSections` 2375, `shapedAll` 2382, `typeSections` 2387, `pageNav` 2400, `typesPage` 2401, `typePage` 2411 |
| 2457–2482 | by day of the week | `byDayPage` 2459 |
| 2483–2491 | pages | `forSchool` 2484, `schoolChecked` 2487, `tally` 2488, `clock` 2489, `gradeSpan` 2490 |
| 2492–2542 | the school finder | `streetKey` 2494, `milesBetween` 2495, `finderData` 2500, `finderBox` 2514, `schoolsPage` 2522 |
| 2543–2726 | a page for each school that isn't covered yet | `uncoveredPath` 2552, `nearTo` 2553, `milesPill` 2554, `nearbyFor` 2555, `askPanel` 2567, `schoolsBy` 2584, `finderNear` 2585, `uncoveredSchoolPage` 2588, `uncoveredIndexed` 2649, `schoolRequestPage` 2652, `schoolRequestPhp` 2676, `schoolWeekSection` 2688 |
| 2727–2890 | ↳ search on the school pages (step P9e; docs/search-and-analytics.md, "Search… | `fillIn` 2733, `longDayYear` 2734, `upFirst` 2735, `schoolQuestions` 2736, `questionsHtml` 2775, `questionsLd` 2781, `schoolTitle` 2784, `keepLooking` 2793, `schoolPage` 2804 |
| 2891–3220 | the share kit (step P9b; docs/pages.md, "The share kit") | `kitPath` 2898, `kitLink` 2899, `kitButton` 2900, `kitScript` 2907, `kitWhat` 2909, `sharePage` 2911, `kitListing` 2961, `KIT_AT` 2962, `placeData` 2978, `placeInput` 2979, `heroNames` 2985, `offOption` 2999, `heroSearch` 3000, `homePage` 3025, `neighborhoodsPage` 3103, `hoodDescription` 3132, `hoodTitle` 3141, `neighborhoodPage` 3146 |
| 3221–3841 | terms of use | `termsPage` 3225, `privacyPage` 3321, `supportPage` 3492, `aboutPage` 3520, `suggestPage` 3593, `ideasPage` 3681, `ideasThanksPage` 3720, `thanksPage` 3726, `sendPhp` 3734, `fail` 3741, `field` 3747, `one_line` 3752 |
| 3842–3959 | contact | `contactPage` 3843, `contactThanksPage` 3893, `contactPhp` 3898, `fail` 3905, `field` 3911, `one_line` 3916 |
| 3960 | days off | — |
| 3961–4223 | a page for each day, or break, that school is closed | `fullDay` 3966, `monthDay` 3967, `dayOffPage` 3968, `daysOffBits` 4046, `closingsLine` 4077, `offFacts` 4079, `headsUpBox` 4086, `dayCampsPage` 4090, `daysOffPage` 4132 |
| 4224–4326 | share groups (accounts, class codes) | `premiumMode` 4229, `REQUESTS` 4236, `REQUEST_RULES` 4245, `CLOSURES` 4256, `clDistrict` 4264, `clSchools` 4267, `clOff` 4268, `closuresConf` 4269, `closuresPhp` 4270, `PM_PRICE` 4279, `PM_PAY` 4289, `STRIPE_CONF` 4304 |
| 4327–4385 | what each planner looks like, for someone who hasn't signed in | `planExample` 4332 |
| 4386–4600 | the planners, for someone who hasn't signed in | `showIcon` 4407, `miniArt` 4429, `heroCta` 4431, `showExample` 4434, `planShow` 4533, `groupsAttrs` 4600 |
| 4601–4625 | directors | `baseDomain` 4607, `claimMode` 4609 |
| 4626–4785 | events from listings | `EVENTS_SHEET` 4636, `listingFrameHead` 4653, `EVENT_RULES` 4671, `eventPath` 4677, `eventHost` 4680, `stagingEvents` 4689, `eventOrder` 4699, `eventsOf` 4703, `evClock` 4708, `evTime` 4709, `evDay` 4710, `evWhen` 4711, `evWhere` 4712, `evPrice` 4713, `evFactsSum` 4716, `evAges` 4719, `evOffset` 4728, `evIso` 4729, `evUtc` 4730, `evEndUtc` 4731, `evDetails` 4732, `eventGcal` 4733, `eventIcsPath` 4734, `eventIcs` 4735, `evData` 4747, `evGone` 4748, `eventRow` 4750, `eventShape` 4760, `eventsSection` 4763, `eventLine` 4771, `hoodEvents` 4773 |
| 4786–4834 | ↳ following events, adding them, and a phone's own calendar (step B3;… | `hoodRow` 4791, `eventHoods` 4792, `nearMilesWords` 4815, `topicWord` 4816, `eventsMail` 4817, `eventAlerts` 4825 |
| 4835–5146 | ↳ what's new at a school, once a month (step P9d; docs/emails.md, "New at your… | `newAtMail` 4853, `reviewIds` 4856, `evFollowKeys` 4859, `evAutoTick` 4860, `feedAddress` 4863, `evPhone` 4864, `likeTheseBox` 4873, `eventsFeedPhp` 4894, `eventPage` 4932, `bulletinPage` 4992, `builtEvents` 5025, `EVENTS_CONF` 5026, `daysSince` 5034, `staleTold` 5035, `asksFor` 5036, `programTile` 5042, `claimListings` 5048, `lookWhat` 5052, `lookFacts` 5053, `claimListingsBare` 5057, `moreFields` 5068, `campMoreFields` 5075, `moreDates` 5076, `listingFields` 5079, `notPostedWords` 5088, `listingTools` 5089, `photoSlot` 5098, `premiumSlot` 5101, `closureWords` 5106, `closureSlot` 5107, `closureStrip` 5110, `spaceSlot` 5112, `askSlot` 5117, `askRowSlot` 5125, `spotSlot` 5136, `claimedMark` 5137, `jumpNav` 5139, `accountHoods` 5141, `groupsScript` 5146 |
| 5147–5401 | small drawings for the account and managers pages, in the site's colors | `artWeek` 5151, `artChip` 5153, `artBox` 5154, `artKid` 5156, `artYearRibbon` 5159, `artPencil` 5169, `artListingKept` 5171, `artStar` 5207, `artBulb` 5208, `artPin` 5209, `artCloudQ` 5210, `artRow` 5212, `accountArt` 5215, `accountPage` 5297, `profilePage` 5382, `movedPage` 5394 |
| 5402–6978 | for the people who manage a program | `CLAIM_GETS` 5404, `CLAIM_GETS_ALL` 5405, `claimDemo` 5413, `directorsPage` 5453, `premiumPage` 5534, `claimWhyOptions` 5680, `claimWords` 5681, `editClaimsPhp` 5713, `cl_pager` 5886, `tell` 5934, `groupsInfo` 6309, `joinPage` 6314, `groupPage` 6334, `groupsApiPhp` 6346, `queuePhp` 6368, `mailPhp` 6371, `readbackPhp` 6375, `actionsPhp` 6379, `contentPhp` 6395, `eventsPhp` 6398, `MODERATION` 6401, `emailHidden` 6416, `phpCopy` 6425, `phpCallArgs` 6459, `checkSendIds` 6483, `boardPage` 6488, `rvNames` 6701, `reviewPage` 6702, `reviewPolicyPage` 6789, `reviewThanksPage` 6835, `reviewNoScriptPhp` 6847, `reviewPhp` 6857, `fail` 6869, `field` 6875, `one_line` 6880 |
| 6979–7099 | sending mail | `pas_mail_key` 6985, `pas_mail_via` 6993, `pas_mail_note` 6995, `pas_mail_state` 7008, `pas_mail_week` 7013, `pas_mail_kind` 7021, `pas_postmark` 7024, `pas_mail_via` 7053, `pas_mail_note` 7054, `pas_mail_state` 7055, `pas_mail_week` 7056, `pas_mail_kind` 7057, `pas_postmark` 7058, `mailerPhp` 7060, `apiFunctionsPhp` 7066, `apiConstsPhp` 7080, `sentCountPhp` 7091 |
| 7100–7152 | a staging copy's server code (step S1 of the master plan;… | `STAGING_PARTS` 7104, `stagingPart` 7118, `stagingSwap` 7121, `stagingFile` 7142 |
| 7153–7379 | edit mode | `teamGroups` 7231, `editAuthPhp` 7236, `edit_key` 7241, `edit_db` 7257, `edit_account` 7285, `edit_admin` 7308, `edit_row_can` 7316, `edit_editor` 7325, `edit_signed_in` 7342, `edit_owner` 7346, `edit_can` 7350, `edit_can_any` 7358, `edit_pages` 7365, `edit_open` 7373 |
| 7380–7954 | the admin's own frame (step A10 of the master plan; docs/setup.md, "Site… | `adminFramePhp` 7387, `admin_groups` 7391, `admin_counts` 7399, `admin_side` 7428, `adminLayout` 7451, `editSignInPage` 7503, `editIndexPhp` 7517, `editStatsPhp` 7540, `editRequestsPhp` 7686, `editEmails` 7780, `emailTestLines` 7782, `editEmailsPage` 7783, `editEmailsPhp` 7796, `email_test_allowed` 7811, `email_test_send` 7823, `editSentPhp` 7860, `db` 7875, `editPage` 7880, `editPhp` 7939, `ghPhp` 7953 |
| 7955–8035 | the research runs' queue | `editQueuePhp` 7956 |
| 8036–8175 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 8042, `editAutopilotPage` 8045, `editNeedsPhp` 8067, `whoNoticeWords` 8073, `editClosuresPhp` 8081, `editAutopilotPhp` 8086, `editActionsPhp` 8088, `switchesConfig` 8091, `editSwitchesPhp` 8099, `editHomePhp` 8100, `homeSearchConfig` 8103, `hoodNameOf` 8114, `teamListings` 8116, `listingsPhp` 8136, `editListingsPhp` 8140, `editSchoolsPhp` 8160, `editPeoplePhp` 8168 |
| 8176–8209 | summer camps | `OUTSIDE_AREA` 8198, `campAreas` 8199, `travelLine` 8202, `vouchLine` 8208, `seasonPill` 8209 |
| 8210–8276 | summer schedule | `lowCost` 8224, `utcDay` 8232, `plusDays` 8233, `mondayOf` 8234, `campWeeks` 8235, `summerPlan` 8262 |
| 8277–8282 | my kids' calendar | — |
| 8283–8699 | Kids' Playground | `mapHood` 8305, `HOOD_AREA` 8365, `mapArea` 8377, `mapAreas` 8378, `surpriseHoods` 8395, `kidsStar` 8432, `kidsDot` 8433, `kidsIcon` 8524, `bingoCard` 8533, `actHits` 8590, `kidsData` 8604, `kidsDataV` 8637, `kidsShowcase` 8642, `kidsHow` 8670, `kidsPage` 8681 |
| 8700–8818 | Account Features | `FEATS` 8704, `featArt` 8707, `featPage` 8739 |
| 8819–9252 | the planners in one place | `schedulesPage` 8821, `todoPage` 8889, `calendarPage` 8942, `summerSchedulePage` 9081, `summerWeeksPage` 9201 |
| 9253–9519 | a page per summer camp | `campPath` 9255, `campLink` 9257, `campAsListing` 9259, `campAges` 9260, `campPrice` 9261, `campHoursShort` 9262, `campWeeksShort` 9263, `summerBlock` 9267, `campSpan` 9311, `campEventLd` 9318, `campPage` 9330, `campMovedPage` 9393, `summerCampsPage` 9407, `sponsoredPage` 9458, `freeCampsPage` 9487 |
| 9520–9569 | school closings (step P8 of the master plan; docs/closures.md) | `closuresPage` 9527, `closuresAnswerPage` 9551, `spaceAnswerPage` 9562 |
| 9570–9647 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 9576, `followMini` 9582, `datesPage` 9588 |
| 9648–9683 | weekend classes | `weekendAreas` 9653, `weekendByArea` 9654, `weekendRow` 9655, `weekendPage` 9660 |
| 9684–9776 | all programs | `allProgramsPage` 9689, `notFoundPage` 9767 |
| 9777–9996 | write | `write` 9779 |

## src/server/groups-api.php (9013 lines)

The accounts API. `build.mjs` writes it into the site as `groups/api.php`, with its settings filled in. Functions
first, then the 129 routes, which live in one `switch` on the method and action.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–95 | (top of the file) | `out` 90, `fail` 91, `b64` 92, `h` 93, `now` 94 |
| 96–393 | where things are kept | `data_dir` 97, `secret` 102, `db` 116, `seal_existing` 341, `q` 357, `row` 358, `val` 359, `bump` 361, `tidy` 366 |
| 394–436 | a copy of the database, once a day | `today_ny` 400, `backup_dir` 401, `last_backup` 402, `backup` 407 |
| 437–565 | a copy off the host, once a day | `offsite_repo` 449, `offsite_token` 450, `offsite_gh` 455, `offsite_key` 468, `offsite_seal` 469, `offsite_open` 474, `offsite_counts` 482, `offsite_state` 492, `offsite_photos_left` 498, `offsite_fail` 506, `offsite_run` 507 |
| 566–572 | slowing down guessing and floods | `who` 567, `too_many` 568, `note` 571 |
| 573–591 | ↳ searches that found nothing (step P9e; docs/search-and-analytics.md,… | `search_on` 579, `search_words` 581 |
| 592–636 | the request | `str` 617, `first_name` 623, `person_name` 628, `group_name` 632 |
| 637–666 | who is signed in | `set_session_cookie` 638, `session_ends` 642, `current_user` 645, `need_user` 661 |
| 667–730 | email | `send_mail` 675, `t` 705, `paras` 712, `email_html` 717 |
| 731–751 | group codes | `new_code` 732, `tidy_code` 738, `code_mac` 739, `code_seal` 740, `code_open` 745 |
| 752–777 | what is kept about a child is encrypted in the file | `seal_key` 760, `seal` 761, `unseal` 768, `by_name` 776 |
| 778–806 | a child's week | `programs` 779, `schools` 792, `school_names` 793, `hoods` 802 |
| 807–830 | a phone number for texts | `phone_clean` 811, `phone_show` 816, `phone_set` 820 |
| 831–1107 | following and favorites | `mark_name` 835, `stop_code` 850, `stop_hash` 855, `stop_mark` 856, `muted` 862, `follow_kinds` 865, `only_mark` 872, `follow_on` 876, `follow_off` 890, `follow_off_all` 896, `fav_on` 900, `marks_out` 908, `clean_week` 932, `week_from_full` 952, `week_kid` 966, `week_count` 971, `week_follow` 973, `week_shares` 981, `clean_week_full` 992, `week_out` 1017, `grade_list` 1020, `kids_list` 1022, `clean_summer` 1033, `summer_out` 1061, `clean_daysoff` 1074, `daysoff_out` 1097 |
| 1108–1399 | the passport | `school_year` 1130, `passport_key` 1135, `passport_clean` 1136, `passport_kid` 1194, `passport_row` 1200, `passport_data` 1206, `passport_suggest` 1212, `passport_out` 1266, `program_pins` 1278, `passport_favs` 1292, `profile_out` 1298, `closures_mine` 1305, `kid_out` 1306, `membership` 1310, `invited` 1316, `not_invited` 1319, `invite_out` 1322, `send_invite` 1329, `invite_one` 1363, `need_owner` 1383, `my_groups` 1388 |
| 1400–1580 | who is in a group (step C10; docs/accounts.md, "Who’s in a group") | `group_who_on` 1407, `who_now` 1408, `who_ny` 1409, `who_shuts` 1412, `who_state` 1416, `group_size` 1422, `who_closed` 1427, `who_full` 1428, `who_can` 1430, `who_mine` 1437, `who_out` 1445, `who_joined` 1461, `who_due` 1473, `who_tell` 1493, `who_notice` 1519, `who_notice_send` 1531, `who_run` 1564, `ready` 1579 |
| 1581–1618 | numbers by school, and where a sign-up came from (step P9a;… | `signup_source` 1587, `planned_today` 1594, `days_from` 1598, `families_active` 1601, `school_numbers` 1608 |
| 1619–1739 | co-parents | `home_id` 1628, `household` 1629, `in_list` 1635, `home_user` 1636, `named` 1641, `coparent_out` 1643, `send_coparent_invite` 1662, `me_out` 1680, `has_family` 1695, `is_admin` 1703, `team_pages` 1712, `role_of` 1736 |
| 1740–1773 | directors | `listings` 1744, `base_domain` 1749, `email_domain` 1754, `stats_of` 1759 |
| 1774–2010 | notifications on a phone or computer (web push) | `meta_get` 1779, `meta_set` 1780, `b64u_dec` 1781, `ec_point` 1785, `vapid` 1789, `push_endpoint_ok` 1809, `push_state` 1819, `push_send` 1825, `push_to_user` 1867, `push_feed` 1878, `event_fits` 1887, `push_events` 1903, `push_due` 1942, `push_note` 1976, `push_ahead` 1999 |
| 2011–2165 | ↳ what's new at a school, once a month (step P9d; docs/emails.md, "New at your… | `newat_on` 2020, `seen_note` 2024, `newat_day` 2042, `newat_issues` 2049, `newat_facts` 2060, `newat_entries` 2082, `newat_for` 2114, `alerts_tally` 2127, `push_run` 2135 |
| 2166–2369 | premium listings | `premium_mode` 2170, `is_premium` 2175, `events_on` 2185, `events_rules` 2186, `events_limit` 2187, `events_used` 2195, `holds` 2200, `premium_shows` 2204, `photos_public` 2209, `photos_of` 2214, `social_url` 2223, `post_url` 2238, `extra_live` 2243, `extras_out` 2250, `stats_more` 2263, `premium_out` 2281, `claim_out` 2301, `space_of` 2361, `photo_live` 2366, `photo_file` 2369 |
| 2370–2486 | a manager's own fields | `manager_fields_mode` 2385, `claim_by_domain` 2387, `lf_time` 2392, `lf_day_names` 2397, `told_sum` 2406, `lf_apply` 2413, `repo_json` 2420, `lf_publish` 2427, `my_claims` 2482 |
| 2487–2778 | more of the listing in the manager's own tools (step M2) | `lf_mins` 2501, `lf_clock` 2503, `lf_span` 2511, `lf_md` 2519, `lf_join` 2520, `lf_monday` 2521, `lf_session` 2524, `lf_weeks_line` 2531, `more_district_days` 2536, `lf_link_opens` 2548, `more_old` 2568, `more_part` 2581, `more_send` 2749 |
| 2779–2971 | a manager's written update, read back to them (step M1) | `readback_on` 2788, `readback_days` 2789, `readback_runs` 2790, `readback_ctx` 2792, `readback_state` 2797, `readback_says` 2810, `readback_files` 2815, `readback_take` 2841, `readback_tell_owner` 2869, `readback_token` 2881, `readback_check` 2883, `readback_mail` 2890, `readback_sweep` 2923, `readback_confirm` 2937, `readback_fix` 2959, `readback_out` 2967 |
| 2972–3008 | asking for a school that isn't covered yet | `school_ask_on` 2976, `tell_owner` 3003 |
| 3009–3212 | asks | `request_on` 3029, `request_rule` 3039, `request_serves` 3047, `request_home` 3053, `request_days` 3058, `request_answer_of` 3063, `request_view` 3069, `request_make` 3085, `requests_out` 3118, `requests_for_listing` 3128, `requests_tell` 3152, `requests_run` 3188 |
| 3213–3377 | spots and space (step C3; docs/requests.md, "Asks about space") | `spots_on` 3222, `day_short` 3223, `spots_waiting` 3226, `space_put` 3237, `spots_run` 3244, `spot_tell` 3270, `space_token` 3304, `space_link` 3305, `space_again` 3316, `push_space` 3350 |
| 3378–3663 | school closings and surprise early dismissals (step P8; docs/closures.md) | `closures_cfg` 3388, `closures_now` 3396, `closures_watch_on` 3397, `closures_families_on` 3398, `closures_school_ok` 3400, `closures_event_out` 3404, `closures_live` 3409, `closures_policy_of` 3411, `closures_programs` 3416, `closures_token` 3426, `closures_check` 3427, `closures_how` 3438, `closures_publish` 3445, `closures_watch` 3472, `closures_send` 3532, `closures_words` 3591, `closures_mail_parent` 3597, `closures_mail_roll` 3613, `closures_mail_fix` 3639, `closures_out` 3650 |
| 3664–3926 | emails to the people who run a listing | `listing_url` 3671, `listing_plain` 3672, `mgr_holders` 3674, `mgr_send` 3685, `mgr_next` 3708, `mgr_asks` 3721, `listing_page_on` 3726, `listing_look` 3731, `mgr_prompt` 3741, `mgr_plural` 3771, `mgr_numbers` 3773, `mgr_run` 3789 |
| 3927–3988 | a new account | `owner_note_mode` 3934, `signup_note` 3941, `signup_named` 3953, `signup_catchup` 3960, `signup_digest` 3969 |
| 3989–4360 | the private queue (scaling plan, Phase 2) | `ops_repo` 4017, `queue_ctx` 4018, `queue_run` 4029, `queue_outcomes` 4049, `queue_apply` 4082, `review_after_outcome` 4127, `queue_settle_proposal` 4133, `queue_merges` 4142, `queue_tell` 4174, `queue_reply` 4194, `answer_copies_on` 4207, `answer_copy` 4208, `queue_missing_words` 4227, `queue_reply_parts` 4236 |
| 4361–4634 | the mailbox (scaling plan, Phase 5) | `people_mail` 4375, `outreach_mode` 4382, `mail_key` 4390, `mail_shared_key` 4392, `mail_auth` 4401, `mail_id_str` 4409, `mail_text_in` 4411, `mail_first_name` 4417, `mail_store` 4420, `mail_draft` 4474, `mail_after_outcome` 4491, `mail_answer` 4502, `mail_answer_text` 4511, `mail_beat` 4555, `mail_state` 4576, `outreach_copy` 4590 |
| 4635–4751 | reviews and what managers add (scaling plan, Phase 6) | `mod_cfg` 4641, `mod_private` 4642, `review_fresh_mode` 4645, `listing_names` 4650, `content_mode` 4653, `claim_code_on` 4660, `mask_email` 4666, `content_decisions` 4671, `content_apply` 4701, `content_publish` 4731 |
| 4752–4984 | events from listings (step B1 of the master plan; docs/events.md) | `event_rule_words` 4760, `event_hold_words` 4779, `event_built` 4785, `event_state_words` 4787, `event_live_by` 4807, `events_out` 4823, `event_geocode` 4856, `event_from_form` 4878, `event_slug` 4960, `event_pass` 4966, `event_apply` 4974 |
| 4985–5128 | ↳ the pull requests | `event_pull_state` 4987, `event_pull_merged` 4996, `event_pull_closed` 5000, `event_pull_drop` 5004, `events_publish` 5013, `event_queue_item` 5075, `event_clean` 5083, `events_changed` 5094, `events_run` 5111 |
| 5129–5360 | following events, adding them, and what is ahead (step B3; docs/events.md,… | `events_follow_on` 5134, `events_today` 5135, `event_mark_name` 5143, `events_now` 5154, `event_told_facts` 5170, `event_when` 5171, `event_put` 5174, `muted_keys` 5189, `events_autofill` 5198, `events_autofill_all` 5209, `events_marks` 5219, `events_mine` 5226, `events_followed` 5246, `events_feed` 5252, `push_why` 5260, `events_ahead` 5275, `event_tell` 5306, `events_tell` 5336 |
| 5361–5784 | bringing events in from a page or a sheet (step B2; docs/events.md,… | `events_import_on` 5371, `ev_sheets_key` 5386, `events_sheet_template` 5391, `events_sheet_on` 5392, `events_import_for` 5394, `ev_match_key` 5396, `ev_asked_sum` 5399, `event_link_page` 5403, `ev_page_has_date` 5425, `ev_sheet_fetch` 5434, `ev_sheet_id` 5448, `ev_found_entry` 5453, `ev_found_merge` 5514, `ev_found_mail` 5565, `ev_page_take` 5586, `events_files` 5619, `ev_sheet_read` 5646, `ev_sheet_date` 5697, `ev_sheet_time` 5705, `ev_sheet_kind` 5713, `ev_sheet_why` 5720, `events_sheets_run` 5728, `ev_source_out` 5738, `ev_found_out` 5748, `ev_ask_out` 5756, `event_cancel_row` 5769 |
| 5785–6039 | payments through Stripe, and the Sponsored page (step P7) | `stripe_secret` 5799, `stripe_verify` 5806, `stripe_link_kind` 5822, `stripe_listing` 5829, `stripe_period_end` 5831, `stripe_invoice_sub` 5837, `premium_by_stripe` 5843, `premium_sweep` 5852, `claim_holders` 5862, `premium_billing` 5863, `stripe_tell` 5870, `stripe_apply` 5904, `stripe_hook` 5955, `sponsor_on` 5979, `day_text` 5981, `sponsor_season` 5984, `sponsor_test_kind` 5993, `sponsor_own_season` 6000, `sponsor_paid` 6008, `sponsor_taken_off` 6011, `sponsor_keys` 6014, `sponsor_out` 6028 |
| 6040–6542 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 6048, `ap_github_ready` 6055, `summary_on` 6056, `owner_push` 6063, `publish_watch` 6076, `staging_watch` 6102, `code_watch` 6109, `code_review_run` 6130, `code_review_files` 6138, `code_review_queue` 6163, `sum_plural` 6188, `sum_when` 6189, `owner_summary` 6191, `sign_in` 6380, `http_get` 6417, `google_email` 6430, `edit_key_state` 6455, `edit_key_out` 6490, `year_end` 6495 |
| 6543–9013 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 6548 |
| one more for an event (step B1) | `POST event_hit` 6566 |
| a search on a list that found nothing (step P9e) | `POST search_miss` 6579 |
| is everything working? | `GET health` 6592 |
| signing in | `POST login_start` 6602, `POST login_finish` 6631, `POST login_google` 6655, `POST email_start` 6666, `POST email_finish` 6693, `GET me` 6728, `GET school_ask` 6736, `POST school_ask` 6742, `POST logout` 6750, `POST logout_all` 6757, `POST set_name` 6765, `POST basics` 6776, `POST phone_save` 6797, `POST hood_save` 6805 |
| following and favorites | `GET marks` 6815, `POST follow` 6822 |
| an event on My kids' calendar (step B3) | `POST event_add` 6849, `POST event_remove` 6860 |
| asks (Phase 14, Part 1) | `POST request_add` 6870, `POST request_stop` 6876, `POST request_answer` 6886 |
| stopping from an email, with no sign-in | `GET stopped` 6905, `POST stop` 6917, `POST unmute` 6953, `POST follow_synced` 6962, `POST follow_clear` 6975, `POST fav` 6981, `POST listed` 6994 |
| co-parents | `POST coparent_invite` 7003, `POST coparent_resend` 7017, `POST coparent_cancel` 7026, `POST coparent_accept` 7032, `POST coparent_end` 7080, `POST delete_account` 7093 |
| payments through Stripe (step P7) | `POST stripe_hook` 7108, `GET sponsored` 7116, `POST sponsored_hit` 7130, `POST premium_free` 7149 |
| directors | `GET claimed` 7166, `GET new_at` 7190, `GET photo` 7199, `GET extras` 7223 |
| notifications | `GET push_key` 7232, `POST push_on` 7239, `POST push_off` 7257, `POST push_mode` 7267, `POST push_test` 7276, `POST push_run` 7288 |
| reviews (scaling plan, Phase 6) | `POST review_add` 7350, `GET review_check` 7396, `GET told_check` 7414, `GET event_check` 7435, `GET code_check` 7451 |
| a manager's update, read back to them (step M1) | `GET readback_view` 7465, `POST readback_answer` 7473, `GET photo_look` 7507 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 7528, `POST claim_code_finish` 7574 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 7614, `POST mail_out` 7624, `POST mail_sent` 7644, `POST outreach_copy` 7661, `POST ask` 7669 |
| events (step B1; docs/events.md) | `POST event_save` 7708, `POST event_cancel` 7757, `POST event_source` 7771, `POST event_source_check` 7820, `POST event_approve` 7843, `POST event_skip` 7891, `POST event_answer` 7905, `POST extra_save` 7932, `POST extra_drop` 8021, `POST photo_add` 8030, `POST photo_drop` 8077, `GET claims` 8091, `POST spots_hide` 8100, `POST mgr_mail` 8108, `POST claim_add` 8118, `POST claim_drop` 8170, `POST premium_ask` 8180, `POST space_set` 8205, `GET space_answer` 8220, `POST space_answer` 8227 |
| school closings (step P8; docs/closures.md) | `GET closures` 8243, `POST closures_watch` 8250, `POST closure_policy` 8259, `GET closure_answer` 8276, `POST closure_answer` 8287, `POST closure_optin` 8304, `POST closure_test` 8317, `POST edit_add` 8327 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 8350 |
| more of the listing in the manager's own tools (step M2; see "more of the… | `POST listing_more` 8423 |
| a profile | `GET profile` 8438, `GET plan_keys` 8446 |
| the passport | `GET passport` 8473, `POST passport_save` 8477, `POST passport_reset` 8504, `POST school_save` 8523, `POST grades_save` 8533, `POST ages_save` 8546, `POST kids_save` 8560, `POST week_save` 8587, `POST week_delete` 8607, `POST summer_save` 8622, `POST summer_delete` 8633, `POST daysoff_save` 8640, `POST daysoff_delete` 8651, `POST share_one` 8659 |
| groups | `POST group_create` 8704, `POST group_peek` 8722, `POST group_join` 8737, `POST invite_add` 8790, `POST invite_remove` 8813, `POST kid_save` 8824, `POST sync` 8855, `POST kid_delete` 8886, `GET group` 8895, `GET group_who` 8926, `POST group_named` 8939, `POST member_decide` 8948, `POST group_leave` 8972, `POST group_code` 8984, `POST group_rename` 8993, `POST group_delete` 9003 |
