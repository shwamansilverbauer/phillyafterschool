# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (8709 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–33 | (top of the file) | `readJson` 20 |
| 34–165 | switches | `switchOn` 97, `ageStep` 113, `gradesToAges` 115, `agesBetween` 116, `notPosted` 130, `typeIcon` 164 |
| 166–224 | site copy | `copyId` 172, `isRemoved` 176, `T` 177, `copyNow` 190, `emailCopy` 195, `dropEmpty` 208, `stamp` 216, `sharePagePath` 220, `sharePageStamp` 222 |
| 225–246 | helpers | `esc` 226, `link` 227, `expandGrades` 233, `longDate` 240, `checkedOn` 243, `checkedLine` 244, `telHref` 245 |
| 247–271 | validation | `isUrl` 271 |
| 272–662 | links out to programs | `outUrl` 280, `bareHost` 288, `ownHosts` 290, `howToRead` 376, `flat` 378, `namesSchool` 379, `checkList` 382, `isIso` 476, `okDays` 477, `kindError` 526, `reachMiles` 565, `CAMP_GUIDES` 570, `guideOf` 571 |
| 663–1000 | page shell | `correctionHref` 678, `dayScene` 683, `weekendScene` 714, `summerScene` 747, `street` 773, `getAppDialog` 812, `layout` 836 |
| 1001–1006 | calendar files for registration dates | — |
| 1007–1084 | ↳ days of the week, and days off | `daysText` 1008, `daysLine` 1009, `pickyDays` 1010, `isoAdd` 1011, `weekday` 1012, `dayDate` 1013, `closedDays` 1015, `schoolOff` 1023, `schoolLastDay` 1024, `campsOn` 1027, `nextOff` 1036, `ordinal` 1043, `ordDate` 1044, `offSpan` 1045, `lowerSeason` 1046, `offAsk` 1047, `nextOffBar` 1048, `ymd` 1051, `nextDay` 1052, `shortDate` 1053, `upcomingDates` 1054, `dateKind` 1057, `kindTag` 1059, `calTitle` 1060, `calDetails` 1061, `gcalUrl` 1062, `icsFile` 1066 |
| 1085–1096 | reviews | `stars` 1086, `allReviewsFor` 1087, `reviewsFor` 1088, `kidReviewsFor` 1089, `gradeWord` 1090, `kidBy` 1092, `monthYear` 1093, `schoolShort` 1094 |
| 1097–1113 | pieces shared by the program card and the program page | `gradeText` 1098, `gradeStrip` 1099, `phoneLink` 1104, `contactHtml` 1105, `registerText` 1106 |
| 1114–1172 | ↳ sign-up dates for someone signed in ("datesNeedAccount"; docs/pages.md… | `dateLocked` 1121, `gatedCls` 1122, `lockLinks` 1124, `datesLock` 1127, `gatedLd` 1136, `withGatedLd` 1137, `datesHtml` 1143, `nextTermHtml` 1147, `average` 1154, `reviewItems` 1155, `reviewsBlock` 1157, `sourceLinks` 1165, `programPath` 1166, `fullName` 1168 |
| 1173–1209 | neighborhoods | `hoodSlug` 1176, `dayLabel` 1178, `daySlug` 1179, `dayPath` 1180, `schoolHoods` 1181, `programHoods` 1182, `hoods` 1184, `hoodPath` 1191, `hoodLinks` 1192, `plural` 1193, `schoolRow` 1196, `haystack` 1206 |
| 1210–1327 | where things are | `coordsOf` 1216, `milesApart` 1223, `placesOf` 1226, `NEAR_HOODS` 1236, `milesFrom` 1280, `milesText` 1281, `kindsOf` 1282, `saysHelp` 1287, `offersHelp` 1288, `costKinds` 1289, `freeOnlyFor` 1293, `schoolRun` 1296, `campOnly` 1301, `clubGrades` 1303, `clubsOfType` 1304, `clubDays` 1306, `clubBrief` 1307, `clubsByType` 1308, `itemAttrs` 1310, `typeTags` 1311, `mini` 1314, `servedLines` 1316, `programRow` 1320 |
| 1328–1496 | one row for every list | `offBreaks` 1336, `campAgeList` 1342, `shapeFor` 1343, `listRow` 1347, `heroGo` 1380, `planLine` 1383, `nearRow` 1394, `nearMap` 1395, `sortedSchools` 1404, `focusOn` 1405, `schoolSelect` 1406, `focusCard` 1407, `filterBar` 1433, `bulb` 1494, `noMatch` 1495 |
| 1497–1531 | program card | `card` 1498 |
| 1532–1534 | a page per program | `listNames` 1533 |
| 1535–1548 | dates by email | `longDay` 1546, `sendOn` 1548 |
| 1549–1583 | ↳ this week at a school | `weekMonday` 1553, `earlyWhat` 1558, `schoolWeek` 1564, `weekLabel` 1580, `thisMonday` 1582 |
| 1584–1894 | ↳ when did each date reach the site? | `phillyDay` 1590, `firstSeen` 1591, `postedOn` 1614, `dayAfter` 1615, `signupItems` 1626, `noteDays` 1640, `mailUrl` 1642, `mailLink` 1644, `leadPart` 1658, `lateAlertItems` 1704, `alertsFeed` 1734, `alertsBox` 1745, `followBox` 1781, `datesBox` 1805, `stopPage` 1808, `alertsPage` 1820, `servedBy` 1844, `servedSummary` 1846, `servedPills` 1855, `programAddress` 1859, `programTitle` 1869, `fold` 1890 |
| 1895–2125 | a program's page | `campOf` 1900, `partsOf` 1902, `runsStrip` 1904, `kindSection` 1905, `offDatesHtml` 1911, `spotItem` 1936, `spotlight` 1938, `programPage` 1947, `programsPage` 2104 |
| 2126–2215 | program types | `KIND_LIST` 2131, `ofKind` 2133, `typeCount` 2134, `liveTypes` 2135, `typeChips` 2136, `kindSections` 2139, `shapedAll` 2146, `typeSections` 2151, `pageNav` 2164, `typesPage` 2165, `typePage` 2175 |
| 2216–2241 | by day of the week | `byDayPage` 2218 |
| 2242–2250 | pages | `forSchool` 2243, `schoolChecked` 2246, `tally` 2247, `clock` 2248, `gradeSpan` 2249 |
| 2251–2301 | the school finder | `streetKey` 2253, `milesBetween` 2254, `finderData` 2259, `finderBox` 2273, `schoolsPage` 2281 |
| 2302–2789 | a page for each school that isn't covered yet | `uncoveredPath` 2311, `nearTo` 2312, `milesPill` 2313, `nearbyFor` 2314, `askPanel` 2326, `uncoveredSchoolPage` 2339, `uncoveredIndexed` 2396, `schoolRequestPage` 2399, `schoolRequestPhp` 2423, `schoolWeekSection` 2435, `schoolPage` 2473, `placeData` 2567, `placeInput` 2568, `heroNames` 2574, `offOption` 2588, `heroSearch` 2589, `homePage` 2614, `neighborhoodsPage` 2692, `neighborhoodPage` 2720 |
| 2790–3396 | terms of use | `termsPage` 2794, `privacyPage` 2890, `supportPage` 3049, `aboutPage` 3075, `suggestPage` 3148, `ideasPage` 3236, `ideasThanksPage` 3275, `thanksPage` 3281, `sendPhp` 3289, `fail` 3296, `field` 3302, `one_line` 3307 |
| 3397–3514 | contact | `contactPage` 3398, `contactThanksPage` 3448, `contactPhp` 3453, `fail` 3460, `field` 3466, `one_line` 3471 |
| 3515 | days off | — |
| 3516–3773 | a page for each day, or break, that school is closed | `fullDay` 3521, `monthDay` 3522, `dayOffPage` 3523, `daysOffBits` 3599, `offFacts` 3629, `headsUpBox` 3636, `dayCampsPage` 3640, `daysOffPage` 3682 |
| 3774–3875 | share groups (accounts, class codes) | `premiumMode` 3779, `REQUESTS` 3787, `REQUEST_RULES` 3794, `CLOSURES` 3805, `clDistrict` 3813, `clSchools` 3816, `clOff` 3817, `closuresConf` 3818, `closuresPhp` 3819, `PM_PRICE` 3828, `PM_PAY` 3838, `STRIPE_CONF` 3853 |
| 3876–3934 | what each planner looks like, for someone who hasn't signed in | `planExample` 3881 |
| 3935–4149 | the planners, for someone who hasn't signed in | `showIcon` 3956, `miniArt` 3978, `heroCta` 3980, `showExample` 3983, `planShow` 4082, `groupsAttrs` 4149 |
| 4150–4279 | directors | `baseDomain` 4156, `claimMode` 4158, `daysSince` 4181, `staleTold` 4182, `asksFor` 4183, `programTile` 4189, `claimListings` 4195, `moreFields` 4206, `campMoreFields` 4213, `moreDates` 4214, `listingFields` 4217, `notPostedWords` 4226, `listingTools` 4227, `photoSlot` 4236, `premiumSlot` 4239, `closureWords` 4244, `closureSlot` 4245, `closureStrip` 4248, `spaceSlot` 4250, `askSlot` 4255, `askRowSlot` 4263, `claimedMark` 4270, `jumpNav` 4272, `accountHoods` 4274, `groupsScript` 4279 |
| 4280–4534 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4284, `artChip` 4286, `artBox` 4287, `artKid` 4289, `artYearRibbon` 4292, `artPencil` 4302, `artListingKept` 4304, `artStar` 4340, `artBulb` 4341, `artPin` 4342, `artCloudQ` 4343, `artRow` 4345, `accountArt` 4348, `accountPage` 4430, `profilePage` 4515, `movedPage` 4527 |
| 4535–5994 | for the people who manage a program | `CLAIM_GETS` 4537, `CLAIM_GETS_ALL` 4538, `claimDemo` 4546, `directorsPage` 4586, `premiumPage` 4667, `claimWhyOptions` 4812, `claimWords` 4813, `editClaimsPhp` 4841, `cl_pager` 5003, `tell` 5050, `groupsInfo` 5374, `joinPage` 5379, `groupPage` 5398, `groupsApiPhp` 5410, `queuePhp` 5429, `mailPhp` 5432, `readbackPhp` 5436, `contentPhp` 5455, `MODERATION` 5458, `emailHidden` 5473, `phpCopy` 5482, `boardPage` 5504, `rvNames` 5717, `reviewPage` 5718, `reviewPolicyPage` 5805, `reviewThanksPage` 5851, `reviewNoScriptPhp` 5863, `reviewPhp` 5873, `fail` 5885, `field` 5891, `one_line` 5896 |
| 5995–6077 | sending mail | `pas_mail_key` 6001, `pas_mail_via` 6009, `pas_mail_note` 6011, `pas_mail_state` 6024, `pas_mail_week` 6029, `pas_mail_kind` 6037, `pas_postmark` 6040, `pas_mail_via` 6069, `pas_mail_note` 6070, `pas_mail_state` 6071, `pas_mail_week` 6072, `pas_mail_kind` 6073, `pas_postmark` 6074, `mailerPhp` 6076 |
| 6078–6130 | a staging copy's server code (step S1 of the master plan;… | `STAGING_PARTS` 6082, `stagingPart` 6096, `stagingSwap` 6099, `stagingFile` 6120 |
| 6131–6353 | edit mode | `teamGroups` 6205, `editAuthPhp` 6210, `edit_key` 6215, `edit_db` 6231, `edit_account` 6259, `edit_admin` 6282, `edit_row_can` 6290, `edit_editor` 6299, `edit_signed_in` 6316, `edit_owner` 6320, `edit_can` 6324, `edit_can_any` 6332, `edit_pages` 6339, `edit_open` 6347 |
| 6354–6821 | the admin's own frame (step A10 of the master plan; docs/setup.md, "Site… | `adminFramePhp` 6361, `admin_groups` 6365, `admin_counts` 6373, `admin_side` 6400, `adminLayout` 6423, `editSignInPage` 6474, `editIndexPhp` 6488, `editStatsPhp` 6511, `editRequestsPhp` 6650, `editEmailsPage` 6727, `editEmailsPhp` 6738, `editPage` 6747, `editPhp` 6806, `ghPhp` 6820 |
| 6822–6896 | the research runs' queue | `editQueuePhp` 6823 |
| 6897–6955 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 6903, `editAutopilotPage` 6906, `editNeedsPhp` 6925, `editClosuresPhp` 6929, `editAutopilotPhp` 6934, `switchesConfig` 6937, `editSwitchesPhp` 6945, `editHomePhp` 6946, `editPeoplePhp` 6949 |
| 6956–6981 | summer camps | `OUTSIDE_AREA` 6977, `campAreas` 6978, `vouchLine` 6980, `seasonPill` 6981 |
| 6982–7048 | summer schedule | `lowCost` 6996, `utcDay` 7004, `plusDays` 7005, `mondayOf` 7006, `campWeeks` 7007, `summerPlan` 7034 |
| 7049–7054 | my kids' calendar | — |
| 7055–7471 | Kids' Playground | `mapHood` 7077, `HOOD_AREA` 7137, `mapArea` 7149, `mapAreas` 7150, `surpriseHoods` 7167, `kidsStar` 7204, `kidsDot` 7205, `kidsIcon` 7296, `bingoCard` 7305, `actHits` 7362, `kidsData` 7376, `kidsDataV` 7409, `kidsShowcase` 7414, `kidsHow` 7442, `kidsPage` 7453 |
| 7472–7590 | Account Features | `FEATS` 7476, `featArt` 7479, `featPage` 7511 |
| 7591–8017 | the planners in one place | `schedulesPage` 7593, `todoPage` 7661, `calendarPage` 7714, `summerSchedulePage` 7846, `summerWeeksPage` 7966 |
| 8018–8259 | a page per summer camp | `campPath` 8020, `campLink` 8022, `campAsListing` 8024, `campAges` 8025, `campPrice` 8026, `campHoursShort` 8027, `campWeeksShort` 8028, `summerBlock` 8032, `campPage` 8072, `campMovedPage` 8133, `summerCampsPage` 8147, `sponsoredPage` 8198, `freeCampsPage` 8227 |
| 8260–8298 | school closings (step P8 of the master plan; docs/closures.md) | `closuresPage` 8267, `closuresAnswerPage` 8291 |
| 8299–8377 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 8306, `followMini` 8312, `datesPage` 8318 |
| 8378–8413 | weekend classes | `weekendAreas` 8383, `weekendByArea` 8384, `weekendRow` 8385, `weekendPage` 8390 |
| 8414–8506 | all programs | `allProgramsPage` 8419, `notFoundPage` 8497 |
| 8507–8709 | write | `write` 8509 |

## src/server/groups-api.php (6681 lines)

The accounts API. `build.mjs` writes it into the site as `groups/api.php`, with its settings filled in. Functions
first, then the 111 routes, which live in one `switch` on the method and action.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–88 | (top of the file) | `out` 83, `fail` 84, `b64` 85, `h` 86, `now` 87 |
| 89–342 | where things are kept | `data_dir` 90, `secret` 95, `db` 109, `seal_existing` 295, `q` 311, `row` 312, `val` 313, `bump` 315, `tidy` 320 |
| 343–385 | a copy of the database, once a day | `today_ny` 349, `backup_dir` 350, `last_backup` 351, `backup` 356 |
| 386–514 | a copy off the host, once a day | `offsite_repo` 398, `offsite_token` 399, `offsite_gh` 404, `offsite_key` 417, `offsite_seal` 418, `offsite_open` 423, `offsite_counts` 431, `offsite_state` 441, `offsite_photos_left` 447, `offsite_fail` 455, `offsite_run` 456 |
| 515–521 | slowing down guessing and floods | `who` 516, `too_many` 517, `note` 520 |
| 522–566 | the request | `str` 547, `first_name` 553, `person_name` 558, `group_name` 562 |
| 567–596 | who is signed in | `set_session_cookie` 568, `session_ends` 572, `current_user` 575, `need_user` 591 |
| 597–654 | email | `send_mail` 601, `t` 629, `paras` 636, `email_html` 641 |
| 655–675 | group codes | `new_code` 656, `tidy_code` 662, `code_mac` 663, `code_seal` 664, `code_open` 669 |
| 676–701 | what is kept about a child is encrypted in the file | `seal_key` 684, `seal` 685, `unseal` 692, `by_name` 700 |
| 702–730 | a child's week | `programs` 703, `schools` 716, `school_names` 717, `hoods` 726 |
| 731–754 | a phone number for texts | `phone_clean` 735, `phone_show` 740, `phone_set` 744 |
| 755–1018 | following and favorites | `mark_name` 759, `stop_code` 770, `stop_hash` 775, `stop_mark` 776, `muted` 782, `follow_kinds` 785, `only_mark` 792, `follow_on` 796, `follow_off` 810, `follow_off_all` 816, `fav_on` 820, `marks_out` 828, `clean_week` 843, `week_from_full` 863, `week_kid` 877, `week_count` 882, `week_follow` 884, `week_shares` 892, `clean_week_full` 903, `week_out` 928, `grade_list` 931, `kids_list` 933, `clean_summer` 944, `summer_out` 972, `clean_daysoff` 985, `daysoff_out` 1008 |
| 1019–1303 | the passport | `school_year` 1041, `passport_key` 1046, `passport_clean` 1047, `passport_kid` 1105, `passport_row` 1111, `passport_data` 1117, `passport_suggest` 1123, `passport_out` 1177, `program_pins` 1189, `passport_favs` 1203, `profile_out` 1209, `closures_mine` 1216, `kid_out` 1217, `membership` 1221, `invited` 1227, `not_invited` 1230, `invite_out` 1233, `send_invite` 1240, `invite_one` 1273, `need_owner` 1285, `my_groups` 1290, `ready` 1302 |
| 1304–1424 | co-parents | `home_id` 1313, `household` 1314, `in_list` 1320, `home_user` 1321, `named` 1326, `coparent_out` 1328, `send_coparent_invite` 1347, `me_out` 1365, `has_family` 1380, `is_admin` 1388, `team_pages` 1397, `role_of` 1421 |
| 1425–1458 | directors | `listings` 1429, `base_domain` 1434, `email_domain` 1439, `stats_of` 1444 |
| 1459–1648 | notifications on a phone or computer (web push) | `meta_get` 1464, `meta_set` 1465, `b64u_dec` 1466, `ec_point` 1470, `vapid` 1474, `push_endpoint_ok` 1494, `push_state` 1504, `push_send` 1510, `push_to_user` 1552, `push_feed` 1563, `push_due` 1571, `push_note` 1604, `push_run` 1621 |
| 1649–1824 | premium listings | `premium_mode` 1653, `is_premium` 1658, `holds` 1665, `premium_shows` 1669, `photos_public` 1674, `photos_of` 1679, `social_url` 1688, `post_url` 1703, `extra_live` 1708, `extras_out` 1715, `stats_more` 1728, `premium_out` 1746, `claim_out` 1766, `space_of` 1816, `photo_live` 1821, `photo_file` 1824 |
| 1825–1941 | a manager's own fields | `manager_fields_mode` 1840, `claim_by_domain` 1842, `lf_time` 1847, `lf_day_names` 1852, `told_sum` 1861, `lf_apply` 1868, `repo_json` 1875, `lf_publish` 1882, `my_claims` 1937 |
| 1942–2234 | more of the listing in the manager's own tools (step M2) | `more_fields_on` 1953, `lf_mins` 1957, `lf_clock` 1959, `lf_span` 1967, `lf_md` 1975, `lf_join` 1976, `lf_monday` 1977, `lf_session` 1980, `lf_weeks_line` 1987, `more_district_days` 1992, `lf_link_opens` 2004, `more_old` 2024, `more_part` 2037, `more_send` 2205 |
| 2235–2427 | a manager's written update, read back to them (step M1) | `readback_on` 2244, `readback_days` 2245, `readback_runs` 2246, `readback_ctx` 2248, `readback_state` 2253, `readback_says` 2266, `readback_files` 2271, `readback_take` 2297, `readback_tell_owner` 2325, `readback_token` 2337, `readback_check` 2339, `readback_mail` 2346, `readback_sweep` 2379, `readback_confirm` 2393, `readback_fix` 2415, `readback_out` 2423 |
| 2428–2464 | asking for a school that isn't covered yet | `school_ask_on` 2432, `tell_owner` 2459 |
| 2465–2651 | asks | `request_on` 2481, `request_rule` 2489, `request_serves` 2497, `request_home` 2503, `request_days` 2508, `request_answer_of` 2513, `request_view` 2519, `request_make` 2533, `requests_out` 2558, `requests_for_listing` 2567, `requests_tell` 2591, `requests_run` 2627 |
| 2652–2937 | school closings and surprise early dismissals (step P8; docs/closures.md) | `closures_cfg` 2662, `closures_now` 2670, `closures_watch_on` 2671, `closures_families_on` 2672, `closures_school_ok` 2674, `closures_event_out` 2678, `closures_live` 2683, `closures_policy_of` 2685, `closures_programs` 2690, `closures_token` 2700, `closures_check` 2701, `closures_how` 2712, `closures_publish` 2719, `closures_watch` 2746, `closures_send` 2806, `closures_words` 2865, `closures_mail_parent` 2871, `closures_mail_roll` 2887, `closures_mail_fix` 2913, `closures_out` 2924 |
| 2938–3142 | emails to the people who run a listing | `listing_url` 2945, `listing_plain` 2946, `mgr_holders` 2948, `mgr_send` 2958, `mgr_prompt` 2971, `mgr_plural` 2992, `mgr_numbers` 2994, `mgr_run` 3008 |
| 3143–3204 | a new account | `owner_note_mode` 3150, `signup_note` 3157, `signup_named` 3169, `signup_catchup` 3176, `signup_digest` 3185 |
| 3205–3532 | the private queue (scaling plan, Phase 2) | `ops_repo` 3233, `queue_ctx` 3234, `queue_run` 3243, `queue_outcomes` 3261, `queue_apply` 3294, `review_after_outcome` 3336, `queue_settle_proposal` 3342, `queue_merges` 3351, `queue_tell` 3379, `queue_reply` 3399, `answer_copies_on` 3412, `answer_copy` 3413, `queue_missing_words` 3432, `queue_reply_parts` 3441 |
| 3533–3801 | the mailbox (scaling plan, Phase 5) | `people_mail` 3547, `outreach_mode` 3554, `mail_key` 3562, `mail_shared_key` 3564, `mail_auth` 3573, `mail_id_str` 3581, `mail_text_in` 3583, `mail_first_name` 3589, `mail_store` 3592, `mail_draft` 3646, `mail_after_outcome` 3663, `mail_answer` 3674, `mail_answer_text` 3683, `mail_beat` 3727, `mail_state` 3743, `outreach_copy` 3757 |
| 3802–3913 | reviews and what managers add (scaling plan, Phase 6) | `mod_cfg` 3808, `mod_private` 3809, `review_fresh_mode` 3812, `listing_names` 3817, `content_mode` 3820, `claim_code_on` 3827, `mask_email` 3833, `content_decisions` 3838, `content_apply` 3868, `content_publish` 3893 |
| 3914–4165 | payments through Stripe, and the Sponsored page (step P7) | `stripe_secret` 3928, `stripe_verify` 3935, `stripe_link_kind` 3951, `stripe_listing` 3958, `stripe_period_end` 3960, `stripe_invoice_sub` 3966, `premium_by_stripe` 3972, `premium_sweep` 3981, `claim_holders` 3991, `premium_billing` 3992, `stripe_tell` 3999, `stripe_apply` 4031, `stripe_hook` 4081, `sponsor_on` 4105, `day_text` 4107, `sponsor_season` 4110, `sponsor_test_kind` 4119, `sponsor_own_season` 4126, `sponsor_paid` 4134, `sponsor_taken_off` 4137, `sponsor_keys` 4140, `sponsor_out` 4154 |
| 4166–4622 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 4174, `ap_github_ready` 4181, `summary_on` 4182, `owner_push` 4189, `publish_watch` 4202, `code_watch` 4227, `code_review_run` 4248, `code_review_files` 4256, `code_review_queue` 4281, `sum_plural` 4306, `sum_when` 4307, `owner_summary` 4309, `sign_in` 4491, `http_get` 4524, `google_email` 4537, `edit_key_state` 4562, `edit_key_out` 4597, `year_end` 4602 |
| 4623–6681 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 4628 |
| is everything working? | `GET health` 4645 |
| signing in | `POST login_start` 4655, `POST login_finish` 4684, `POST login_google` 4708, `POST email_start` 4719, `POST email_finish` 4746, `GET me` 4781, `GET school_ask` 4789, `POST school_ask` 4795, `POST logout` 4803, `POST logout_all` 4810, `POST set_name` 4818, `POST basics` 4829, `POST phone_save` 4850, `POST hood_save` 4858 |
| following and favorites | `GET marks` 4868, `POST follow` 4875 |
| asks (Phase 14, Part 1) | `POST request_add` 4889, `POST request_stop` 4895, `POST request_answer` 4904 |
| stopping from an email, with no sign-in | `GET stopped` 4923, `POST stop` 4935, `POST unmute` 4966, `POST follow_synced` 4975, `POST follow_clear` 4988, `POST fav` 4994, `POST listed` 5007 |
| co-parents | `POST coparent_invite` 5016, `POST coparent_resend` 5030, `POST coparent_cancel` 5039, `POST coparent_accept` 5045, `POST coparent_end` 5091, `POST delete_account` 5104 |
| payments through Stripe (step P7) | `POST stripe_hook` 5117, `GET sponsored` 5125, `POST sponsored_hit` 5139, `POST premium_free` 5158 |
| directors | `GET claimed` 5175, `GET photo` 5195, `GET extras` 5219 |
| notifications | `GET push_key` 5228, `POST push_on` 5235, `POST push_off` 5253, `POST push_mode` 5263, `POST push_test` 5272, `POST push_run` 5284 |
| reviews (scaling plan, Phase 6) | `POST review_add` 5336, `GET review_check` 5382, `GET told_check` 5400, `GET code_check` 5421 |
| a manager's update, read back to them (step M1) | `GET readback_view` 5435, `POST readback_answer` 5443, `GET photo_look` 5477 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 5498, `POST claim_code_finish` 5544 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 5584, `POST mail_out` 5594, `POST mail_sent` 5614, `POST outreach_copy` 5631, `POST ask` 5639, `POST extra_save` 5676, `POST extra_drop` 5765, `POST photo_add` 5774, `POST photo_drop` 5821, `GET claims` 5835, `POST mgr_mail` 5841, `POST claim_add` 5851, `POST claim_drop` 5903, `POST premium_ask` 5913, `POST space_set` 5938 |
| school closings (step P8; docs/closures.md) | `GET closures` 5956, `POST closures_watch` 5963, `POST closure_policy` 5972, `GET closure_answer` 5989, `POST closure_answer` 6000, `POST closure_optin` 6017, `POST closure_test` 6030, `POST edit_add` 6040 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 6063 |
| more of the listing in the manager's own tools (step M2; see "more of the… | `POST listing_more` 6136 |
| a profile | `GET profile` 6152, `GET plan_keys` 6160 |
| the passport | `GET passport` 6187, `POST passport_save` 6191, `POST passport_reset` 6218, `POST school_save` 6237, `POST grades_save` 6247, `POST ages_save` 6260, `POST kids_save` 6274, `POST week_save` 6301, `POST week_delete` 6320, `POST summer_save` 6335, `POST summer_delete` 6345, `POST daysoff_save` 6352, `POST daysoff_delete` 6362, `POST share_one` 6370 |
| groups | `POST group_create` 6415, `POST group_peek` 6433, `POST group_join` 6446, `POST invite_add` 6492, `POST invite_remove` 6515, `POST kid_save` 6526, `POST sync` 6556, `POST kid_delete` 6584, `GET group` 6592, `POST member_decide` 6618, `POST group_leave` 6641, `POST group_code` 6652, `POST group_rename` 6661, `POST group_delete` 6671 |
