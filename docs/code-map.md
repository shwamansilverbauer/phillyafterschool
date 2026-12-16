# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (8714 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–36 | (top of the file) | `readJson` 20, `STAGING_URL` 36 |
| 37–168 | switches | `switchOn` 100, `ageStep` 116, `gradesToAges` 118, `agesBetween` 119, `notPosted` 133, `typeIcon` 167 |
| 169–227 | site copy | `copyId` 175, `isRemoved` 179, `T` 180, `copyNow` 193, `emailCopy` 198, `dropEmpty` 211, `stamp` 219, `sharePagePath` 223, `sharePageStamp` 225 |
| 228–249 | helpers | `esc` 229, `link` 230, `expandGrades` 236, `longDate` 243, `checkedOn` 246, `checkedLine` 247, `telHref` 248 |
| 250–274 | validation | `isUrl` 274 |
| 275–665 | links out to programs | `outUrl` 283, `bareHost` 291, `ownHosts` 293, `howToRead` 379, `flat` 381, `namesSchool` 382, `checkList` 385, `isIso` 479, `okDays` 480, `kindError` 529, `reachMiles` 568, `CAMP_GUIDES` 573, `guideOf` 574 |
| 666–1003 | page shell | `correctionHref` 681, `dayScene` 686, `weekendScene` 717, `summerScene` 750, `street` 776, `getAppDialog` 815, `layout` 839 |
| 1004–1009 | calendar files for registration dates | — |
| 1010–1087 | ↳ days of the week, and days off | `daysText` 1011, `daysLine` 1012, `pickyDays` 1013, `isoAdd` 1014, `weekday` 1015, `dayDate` 1016, `closedDays` 1018, `schoolOff` 1026, `schoolLastDay` 1027, `campsOn` 1030, `nextOff` 1039, `ordinal` 1046, `ordDate` 1047, `offSpan` 1048, `lowerSeason` 1049, `offAsk` 1050, `nextOffBar` 1051, `ymd` 1054, `nextDay` 1055, `shortDate` 1056, `upcomingDates` 1057, `dateKind` 1060, `kindTag` 1062, `calTitle` 1063, `calDetails` 1064, `gcalUrl` 1065, `icsFile` 1069 |
| 1088–1099 | reviews | `stars` 1089, `allReviewsFor` 1090, `reviewsFor` 1091, `kidReviewsFor` 1092, `gradeWord` 1093, `kidBy` 1095, `monthYear` 1096, `schoolShort` 1097 |
| 1100–1116 | pieces shared by the program card and the program page | `gradeText` 1101, `gradeStrip` 1102, `phoneLink` 1107, `contactHtml` 1108, `registerText` 1109 |
| 1117–1175 | ↳ sign-up dates for someone signed in ("datesNeedAccount"; docs/pages.md… | `dateLocked` 1124, `gatedCls` 1125, `lockLinks` 1127, `datesLock` 1130, `gatedLd` 1139, `withGatedLd` 1140, `datesHtml` 1146, `nextTermHtml` 1150, `average` 1157, `reviewItems` 1158, `reviewsBlock` 1160, `sourceLinks` 1168, `programPath` 1169, `fullName` 1171 |
| 1176–1212 | neighborhoods | `hoodSlug` 1179, `dayLabel` 1181, `daySlug` 1182, `dayPath` 1183, `schoolHoods` 1184, `programHoods` 1185, `hoods` 1187, `hoodPath` 1194, `hoodLinks` 1195, `plural` 1196, `schoolRow` 1199, `haystack` 1209 |
| 1213–1330 | where things are | `coordsOf` 1219, `milesApart` 1226, `placesOf` 1229, `NEAR_HOODS` 1239, `milesFrom` 1283, `milesText` 1284, `kindsOf` 1285, `saysHelp` 1290, `offersHelp` 1291, `costKinds` 1292, `freeOnlyFor` 1296, `schoolRun` 1299, `campOnly` 1304, `clubGrades` 1306, `clubsOfType` 1307, `clubDays` 1309, `clubBrief` 1310, `clubsByType` 1311, `itemAttrs` 1313, `typeTags` 1314, `mini` 1317, `servedLines` 1319, `programRow` 1323 |
| 1331–1499 | one row for every list | `offBreaks` 1339, `campAgeList` 1345, `shapeFor` 1346, `listRow` 1350, `heroGo` 1383, `planLine` 1386, `nearRow` 1397, `nearMap` 1398, `sortedSchools` 1407, `focusOn` 1408, `schoolSelect` 1409, `focusCard` 1410, `filterBar` 1436, `bulb` 1497, `noMatch` 1498 |
| 1500–1534 | program card | `card` 1501 |
| 1535–1537 | a page per program | `listNames` 1536 |
| 1538–1551 | dates by email | `longDay` 1549, `sendOn` 1551 |
| 1552–1586 | ↳ this week at a school | `weekMonday` 1556, `earlyWhat` 1561, `schoolWeek` 1567, `weekLabel` 1583, `thisMonday` 1585 |
| 1587–1897 | ↳ when did each date reach the site? | `phillyDay` 1593, `firstSeen` 1594, `postedOn` 1617, `dayAfter` 1618, `signupItems` 1629, `noteDays` 1643, `mailUrl` 1645, `mailLink` 1647, `leadPart` 1661, `lateAlertItems` 1707, `alertsFeed` 1737, `alertsBox` 1748, `followBox` 1784, `datesBox` 1808, `stopPage` 1811, `alertsPage` 1823, `servedBy` 1847, `servedSummary` 1849, `servedPills` 1858, `programAddress` 1862, `programTitle` 1872, `fold` 1893 |
| 1898–2128 | a program's page | `campOf` 1903, `partsOf` 1905, `runsStrip` 1907, `kindSection` 1908, `offDatesHtml` 1914, `spotItem` 1939, `spotlight` 1941, `programPage` 1950, `programsPage` 2107 |
| 2129–2218 | program types | `KIND_LIST` 2134, `ofKind` 2136, `typeCount` 2137, `liveTypes` 2138, `typeChips` 2139, `kindSections` 2142, `shapedAll` 2149, `typeSections` 2154, `pageNav` 2167, `typesPage` 2168, `typePage` 2178 |
| 2219–2244 | by day of the week | `byDayPage` 2221 |
| 2245–2253 | pages | `forSchool` 2246, `schoolChecked` 2249, `tally` 2250, `clock` 2251, `gradeSpan` 2252 |
| 2254–2304 | the school finder | `streetKey` 2256, `milesBetween` 2257, `finderData` 2262, `finderBox` 2276, `schoolsPage` 2284 |
| 2305–2792 | a page for each school that isn't covered yet | `uncoveredPath` 2314, `nearTo` 2315, `milesPill` 2316, `nearbyFor` 2317, `askPanel` 2329, `uncoveredSchoolPage` 2342, `uncoveredIndexed` 2399, `schoolRequestPage` 2402, `schoolRequestPhp` 2426, `schoolWeekSection` 2438, `schoolPage` 2476, `placeData` 2570, `placeInput` 2571, `heroNames` 2577, `offOption` 2591, `heroSearch` 2592, `homePage` 2617, `neighborhoodsPage` 2695, `neighborhoodPage` 2723 |
| 2793–3401 | terms of use | `termsPage` 2797, `privacyPage` 2893, `supportPage` 3052, `aboutPage` 3080, `suggestPage` 3153, `ideasPage` 3241, `ideasThanksPage` 3280, `thanksPage` 3286, `sendPhp` 3294, `fail` 3301, `field` 3307, `one_line` 3312 |
| 3402–3519 | contact | `contactPage` 3403, `contactThanksPage` 3453, `contactPhp` 3458, `fail` 3465, `field` 3471, `one_line` 3476 |
| 3520 | days off | — |
| 3521–3778 | a page for each day, or break, that school is closed | `fullDay` 3526, `monthDay` 3527, `dayOffPage` 3528, `daysOffBits` 3604, `offFacts` 3634, `headsUpBox` 3641, `dayCampsPage` 3645, `daysOffPage` 3687 |
| 3779–3880 | share groups (accounts, class codes) | `premiumMode` 3784, `REQUESTS` 3792, `REQUEST_RULES` 3799, `CLOSURES` 3810, `clDistrict` 3818, `clSchools` 3821, `clOff` 3822, `closuresConf` 3823, `closuresPhp` 3824, `PM_PRICE` 3833, `PM_PAY` 3843, `STRIPE_CONF` 3858 |
| 3881–3939 | what each planner looks like, for someone who hasn't signed in | `planExample` 3886 |
| 3940–4154 | the planners, for someone who hasn't signed in | `showIcon` 3961, `miniArt` 3983, `heroCta` 3985, `showExample` 3988, `planShow` 4087, `groupsAttrs` 4154 |
| 4155–4284 | directors | `baseDomain` 4161, `claimMode` 4163, `daysSince` 4186, `staleTold` 4187, `asksFor` 4188, `programTile` 4194, `claimListings` 4200, `moreFields` 4211, `campMoreFields` 4218, `moreDates` 4219, `listingFields` 4222, `notPostedWords` 4231, `listingTools` 4232, `photoSlot` 4241, `premiumSlot` 4244, `closureWords` 4249, `closureSlot` 4250, `closureStrip` 4253, `spaceSlot` 4255, `askSlot` 4260, `askRowSlot` 4268, `claimedMark` 4275, `jumpNav` 4277, `accountHoods` 4279, `groupsScript` 4284 |
| 4285–4539 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4289, `artChip` 4291, `artBox` 4292, `artKid` 4294, `artYearRibbon` 4297, `artPencil` 4307, `artListingKept` 4309, `artStar` 4345, `artBulb` 4346, `artPin` 4347, `artCloudQ` 4348, `artRow` 4350, `accountArt` 4353, `accountPage` 4435, `profilePage` 4520, `movedPage` 4532 |
| 4540–5999 | for the people who manage a program | `CLAIM_GETS` 4542, `CLAIM_GETS_ALL` 4543, `claimDemo` 4551, `directorsPage` 4591, `premiumPage` 4672, `claimWhyOptions` 4817, `claimWords` 4818, `editClaimsPhp` 4846, `cl_pager` 5008, `tell` 5055, `groupsInfo` 5379, `joinPage` 5384, `groupPage` 5403, `groupsApiPhp` 5415, `queuePhp` 5434, `mailPhp` 5437, `readbackPhp` 5441, `contentPhp` 5460, `MODERATION` 5463, `emailHidden` 5478, `phpCopy` 5487, `boardPage` 5509, `rvNames` 5722, `reviewPage` 5723, `reviewPolicyPage` 5810, `reviewThanksPage` 5856, `reviewNoScriptPhp` 5868, `reviewPhp` 5878, `fail` 5890, `field` 5896, `one_line` 5901 |
| 6000–6082 | sending mail | `pas_mail_key` 6006, `pas_mail_via` 6014, `pas_mail_note` 6016, `pas_mail_state` 6029, `pas_mail_week` 6034, `pas_mail_kind` 6042, `pas_postmark` 6045, `pas_mail_via` 6074, `pas_mail_note` 6075, `pas_mail_state` 6076, `pas_mail_week` 6077, `pas_mail_kind` 6078, `pas_postmark` 6079, `mailerPhp` 6081 |
| 6083–6135 | a staging copy's server code (step S1 of the master plan;… | `STAGING_PARTS` 6087, `stagingPart` 6101, `stagingSwap` 6104, `stagingFile` 6125 |
| 6136–6358 | edit mode | `teamGroups` 6210, `editAuthPhp` 6215, `edit_key` 6220, `edit_db` 6236, `edit_account` 6264, `edit_admin` 6287, `edit_row_can` 6295, `edit_editor` 6304, `edit_signed_in` 6321, `edit_owner` 6325, `edit_can` 6329, `edit_can_any` 6337, `edit_pages` 6344, `edit_open` 6352 |
| 6359–6826 | the admin's own frame (step A10 of the master plan; docs/setup.md, "Site… | `adminFramePhp` 6366, `admin_groups` 6370, `admin_counts` 6378, `admin_side` 6405, `adminLayout` 6428, `editSignInPage` 6479, `editIndexPhp` 6493, `editStatsPhp` 6516, `editRequestsPhp` 6655, `editEmailsPage` 6732, `editEmailsPhp` 6743, `editPage` 6752, `editPhp` 6811, `ghPhp` 6825 |
| 6827–6901 | the research runs' queue | `editQueuePhp` 6828 |
| 6902–6960 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 6908, `editAutopilotPage` 6911, `editNeedsPhp` 6930, `editClosuresPhp` 6934, `editAutopilotPhp` 6939, `switchesConfig` 6942, `editSwitchesPhp` 6950, `editHomePhp` 6951, `editPeoplePhp` 6954 |
| 6961–6986 | summer camps | `OUTSIDE_AREA` 6982, `campAreas` 6983, `vouchLine` 6985, `seasonPill` 6986 |
| 6987–7053 | summer schedule | `lowCost` 7001, `utcDay` 7009, `plusDays` 7010, `mondayOf` 7011, `campWeeks` 7012, `summerPlan` 7039 |
| 7054–7059 | my kids' calendar | — |
| 7060–7476 | Kids' Playground | `mapHood` 7082, `HOOD_AREA` 7142, `mapArea` 7154, `mapAreas` 7155, `surpriseHoods` 7172, `kidsStar` 7209, `kidsDot` 7210, `kidsIcon` 7301, `bingoCard` 7310, `actHits` 7367, `kidsData` 7381, `kidsDataV` 7414, `kidsShowcase` 7419, `kidsHow` 7447, `kidsPage` 7458 |
| 7477–7595 | Account Features | `FEATS` 7481, `featArt` 7484, `featPage` 7516 |
| 7596–8022 | the planners in one place | `schedulesPage` 7598, `todoPage` 7666, `calendarPage` 7719, `summerSchedulePage` 7851, `summerWeeksPage` 7971 |
| 8023–8264 | a page per summer camp | `campPath` 8025, `campLink` 8027, `campAsListing` 8029, `campAges` 8030, `campPrice` 8031, `campHoursShort` 8032, `campWeeksShort` 8033, `summerBlock` 8037, `campPage` 8077, `campMovedPage` 8138, `summerCampsPage` 8152, `sponsoredPage` 8203, `freeCampsPage` 8232 |
| 8265–8303 | school closings (step P8 of the master plan; docs/closures.md) | `closuresPage` 8272, `closuresAnswerPage` 8296 |
| 8304–8382 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 8311, `followMini` 8317, `datesPage` 8323 |
| 8383–8418 | weekend classes | `weekendAreas` 8388, `weekendByArea` 8389, `weekendRow` 8390, `weekendPage` 8395 |
| 8419–8511 | all programs | `allProgramsPage` 8424, `notFoundPage` 8502 |
| 8512–8714 | write | `write` 8514 |

## src/server/groups-api.php (6692 lines)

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
| 4166–4632 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 4174, `ap_github_ready` 4181, `summary_on` 4182, `owner_push` 4189, `publish_watch` 4202, `staging_watch` 4228, `code_watch` 4235, `code_review_run` 4256, `code_review_files` 4264, `code_review_queue` 4289, `sum_plural` 4314, `sum_when` 4315, `owner_summary` 4317, `sign_in` 4501, `http_get` 4534, `google_email` 4547, `edit_key_state` 4572, `edit_key_out` 4607, `year_end` 4612 |
| 4633–6692 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 4638 |
| is everything working? | `GET health` 4655 |
| signing in | `POST login_start` 4665, `POST login_finish` 4694, `POST login_google` 4718, `POST email_start` 4729, `POST email_finish` 4756, `GET me` 4791, `GET school_ask` 4799, `POST school_ask` 4805, `POST logout` 4813, `POST logout_all` 4820, `POST set_name` 4828, `POST basics` 4839, `POST phone_save` 4860, `POST hood_save` 4868 |
| following and favorites | `GET marks` 4878, `POST follow` 4885 |
| asks (Phase 14, Part 1) | `POST request_add` 4899, `POST request_stop` 4905, `POST request_answer` 4914 |
| stopping from an email, with no sign-in | `GET stopped` 4933, `POST stop` 4945, `POST unmute` 4976, `POST follow_synced` 4985, `POST follow_clear` 4998, `POST fav` 5004, `POST listed` 5017 |
| co-parents | `POST coparent_invite` 5026, `POST coparent_resend` 5040, `POST coparent_cancel` 5049, `POST coparent_accept` 5055, `POST coparent_end` 5101, `POST delete_account` 5114 |
| payments through Stripe (step P7) | `POST stripe_hook` 5127, `GET sponsored` 5135, `POST sponsored_hit` 5149, `POST premium_free` 5168 |
| directors | `GET claimed` 5185, `GET photo` 5205, `GET extras` 5229 |
| notifications | `GET push_key` 5238, `POST push_on` 5245, `POST push_off` 5263, `POST push_mode` 5273, `POST push_test` 5282, `POST push_run` 5294 |
| reviews (scaling plan, Phase 6) | `POST review_add` 5347, `GET review_check` 5393, `GET told_check` 5411, `GET code_check` 5432 |
| a manager's update, read back to them (step M1) | `GET readback_view` 5446, `POST readback_answer` 5454, `GET photo_look` 5488 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 5509, `POST claim_code_finish` 5555 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 5595, `POST mail_out` 5605, `POST mail_sent` 5625, `POST outreach_copy` 5642, `POST ask` 5650, `POST extra_save` 5687, `POST extra_drop` 5776, `POST photo_add` 5785, `POST photo_drop` 5832, `GET claims` 5846, `POST mgr_mail` 5852, `POST claim_add` 5862, `POST claim_drop` 5914, `POST premium_ask` 5924, `POST space_set` 5949 |
| school closings (step P8; docs/closures.md) | `GET closures` 5967, `POST closures_watch` 5974, `POST closure_policy` 5983, `GET closure_answer` 6000, `POST closure_answer` 6011, `POST closure_optin` 6028, `POST closure_test` 6041, `POST edit_add` 6051 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 6074 |
| more of the listing in the manager's own tools (step M2; see "more of the… | `POST listing_more` 6147 |
| a profile | `GET profile` 6163, `GET plan_keys` 6171 |
| the passport | `GET passport` 6198, `POST passport_save` 6202, `POST passport_reset` 6229, `POST school_save` 6248, `POST grades_save` 6258, `POST ages_save` 6271, `POST kids_save` 6285, `POST week_save` 6312, `POST week_delete` 6331, `POST summer_save` 6346, `POST summer_delete` 6356, `POST daysoff_save` 6363, `POST daysoff_delete` 6373, `POST share_one` 6381 |
| groups | `POST group_create` 6426, `POST group_peek` 6444, `POST group_join` 6457, `POST invite_add` 6503, `POST invite_remove` 6526, `POST kid_save` 6537, `POST sync` 6567, `POST kid_delete` 6595, `GET group` 6603, `POST member_decide` 6629, `POST group_leave` 6652, `POST group_code` 6663, `POST group_rename` 6672, `POST group_delete` 6682 |
