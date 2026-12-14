# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (8582 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–15 | (top of the file) | `readJson` 14 |
| 16–144 | switches | `switchOn` 76, `ageStep` 92, `gradesToAges` 94, `agesBetween` 95, `notPosted` 109, `typeIcon` 143 |
| 145–203 | site copy | `copyId` 151, `isRemoved` 155, `T` 156, `copyNow` 169, `emailCopy` 174, `dropEmpty` 187, `stamp` 195, `sharePagePath` 199, `sharePageStamp` 201 |
| 204–225 | helpers | `esc` 205, `link` 206, `expandGrades` 212, `longDate` 219, `checkedOn` 222, `checkedLine` 223, `telHref` 224 |
| 226–250 | validation | `isUrl` 250 |
| 251–641 | links out to programs | `outUrl` 259, `bareHost` 267, `ownHosts` 269, `howToRead` 355, `flat` 357, `namesSchool` 358, `checkList` 361, `isIso` 455, `okDays` 456, `kindError` 505, `reachMiles` 544, `CAMP_GUIDES` 549, `guideOf` 550 |
| 642–979 | page shell | `correctionHref` 657, `dayScene` 662, `weekendScene` 693, `summerScene` 726, `street` 752, `getAppDialog` 791, `layout` 815 |
| 980–985 | calendar files for registration dates | — |
| 986–1063 | ↳ days of the week, and days off | `daysText` 987, `daysLine` 988, `pickyDays` 989, `isoAdd` 990, `weekday` 991, `dayDate` 992, `closedDays` 994, `schoolOff` 1002, `schoolLastDay` 1003, `campsOn` 1006, `nextOff` 1015, `ordinal` 1022, `ordDate` 1023, `offSpan` 1024, `lowerSeason` 1025, `offAsk` 1026, `nextOffBar` 1027, `ymd` 1030, `nextDay` 1031, `shortDate` 1032, `upcomingDates` 1033, `dateKind` 1036, `kindTag` 1038, `calTitle` 1039, `calDetails` 1040, `gcalUrl` 1041, `icsFile` 1045 |
| 1064–1075 | reviews | `stars` 1065, `allReviewsFor` 1066, `reviewsFor` 1067, `kidReviewsFor` 1068, `gradeWord` 1069, `kidBy` 1071, `monthYear` 1072, `schoolShort` 1073 |
| 1076–1092 | pieces shared by the program card and the program page | `gradeText` 1077, `gradeStrip` 1078, `phoneLink` 1083, `contactHtml` 1084, `registerText` 1085 |
| 1093–1151 | ↳ sign-up dates for someone signed in ("datesNeedAccount"; docs/pages.md… | `dateLocked` 1100, `gatedCls` 1101, `lockLinks` 1103, `datesLock` 1106, `gatedLd` 1115, `withGatedLd` 1116, `datesHtml` 1122, `nextTermHtml` 1126, `average` 1133, `reviewItems` 1134, `reviewsBlock` 1136, `sourceLinks` 1144, `programPath` 1145, `fullName` 1147 |
| 1152–1188 | neighborhoods | `hoodSlug` 1155, `dayLabel` 1157, `daySlug` 1158, `dayPath` 1159, `schoolHoods` 1160, `programHoods` 1161, `hoods` 1163, `hoodPath` 1170, `hoodLinks` 1171, `plural` 1172, `schoolRow` 1175, `haystack` 1185 |
| 1189–1306 | where things are | `coordsOf` 1195, `milesApart` 1202, `placesOf` 1205, `NEAR_HOODS` 1215, `milesFrom` 1259, `milesText` 1260, `kindsOf` 1261, `saysHelp` 1266, `offersHelp` 1267, `costKinds` 1268, `freeOnlyFor` 1272, `schoolRun` 1275, `campOnly` 1280, `clubGrades` 1282, `clubsOfType` 1283, `clubDays` 1285, `clubBrief` 1286, `clubsByType` 1287, `itemAttrs` 1289, `typeTags` 1290, `mini` 1293, `servedLines` 1295, `programRow` 1299 |
| 1307–1475 | one row for every list | `offBreaks` 1315, `campAgeList` 1321, `shapeFor` 1322, `listRow` 1326, `heroGo` 1359, `planLine` 1362, `nearRow` 1373, `nearMap` 1374, `sortedSchools` 1383, `focusOn` 1384, `schoolSelect` 1385, `focusCard` 1386, `filterBar` 1412, `bulb` 1473, `noMatch` 1474 |
| 1476–1510 | program card | `card` 1477 |
| 1511–1513 | a page per program | `listNames` 1512 |
| 1514–1525 | dates by email | `longDay` 1523, `sendOn` 1525 |
| 1526–1560 | ↳ this week at a school | `weekMonday` 1530, `earlyWhat` 1535, `schoolWeek` 1541, `weekLabel` 1557, `thisMonday` 1559 |
| 1561–1871 | ↳ when did each date reach the site? | `phillyDay` 1567, `firstSeen` 1568, `postedOn` 1591, `dayAfter` 1592, `signupItems` 1603, `noteDays` 1617, `mailUrl` 1619, `mailLink` 1621, `leadPart` 1635, `lateAlertItems` 1681, `alertsFeed` 1711, `alertsBox` 1722, `followBox` 1758, `datesBox` 1782, `stopPage` 1785, `alertsPage` 1797, `servedBy` 1821, `servedSummary` 1823, `servedPills` 1832, `programAddress` 1836, `programTitle` 1846, `fold` 1867 |
| 1872–2102 | a program's page | `campOf` 1877, `partsOf` 1879, `runsStrip` 1881, `kindSection` 1882, `offDatesHtml` 1888, `spotItem` 1913, `spotlight` 1915, `programPage` 1924, `programsPage` 2081 |
| 2103–2192 | program types | `KIND_LIST` 2108, `ofKind` 2110, `typeCount` 2111, `liveTypes` 2112, `typeChips` 2113, `kindSections` 2116, `shapedAll` 2123, `typeSections` 2128, `pageNav` 2141, `typesPage` 2142, `typePage` 2152 |
| 2193–2218 | by day of the week | `byDayPage` 2195 |
| 2219–2227 | pages | `forSchool` 2220, `schoolChecked` 2223, `tally` 2224, `clock` 2225, `gradeSpan` 2226 |
| 2228–2278 | the school finder | `streetKey` 2230, `milesBetween` 2231, `finderData` 2236, `finderBox` 2250, `schoolsPage` 2258 |
| 2279–2748 | a page for each school that isn't covered yet | `uncoveredPath` 2288, `nearTo` 2289, `milesPill` 2290, `nearbyFor` 2291, `askPanel` 2303, `uncoveredSchoolPage` 2316, `uncoveredIndexed` 2373, `schoolRequestPage` 2376, `schoolRequestPhp` 2400, `schoolWeekSection` 2412, `schoolPage` 2450, `placeData` 2543, `placeInput` 2544, `offOption` 2547, `heroSearch` 2548, `homePage` 2573, `neighborhoodsPage` 2651, `neighborhoodPage` 2679 |
| 2749–3355 | terms of use | `termsPage` 2753, `privacyPage` 2849, `supportPage` 3008, `aboutPage` 3034, `suggestPage` 3107, `ideasPage` 3195, `ideasThanksPage` 3234, `thanksPage` 3240, `sendPhp` 3248, `fail` 3255, `field` 3261, `one_line` 3266 |
| 3356–3473 | contact | `contactPage` 3357, `contactThanksPage` 3407, `contactPhp` 3412, `fail` 3419, `field` 3425, `one_line` 3430 |
| 3474 | days off | — |
| 3475–3732 | a page for each day, or break, that school is closed | `fullDay` 3480, `monthDay` 3481, `dayOffPage` 3482, `daysOffBits` 3558, `offFacts` 3588, `headsUpBox` 3595, `dayCampsPage` 3599, `daysOffPage` 3641 |
| 3733–3834 | share groups (accounts, class codes) | `premiumMode` 3738, `REQUESTS` 3746, `REQUEST_RULES` 3753, `CLOSURES` 3764, `clDistrict` 3772, `clSchools` 3775, `clOff` 3776, `closuresConf` 3777, `closuresPhp` 3778, `PM_PRICE` 3787, `PM_PAY` 3797, `STRIPE_CONF` 3812 |
| 3835–3893 | what each planner looks like, for someone who hasn't signed in | `planExample` 3840 |
| 3894–4108 | the planners, for someone who hasn't signed in | `showIcon` 3915, `miniArt` 3937, `heroCta` 3939, `showExample` 3942, `planShow` 4041, `groupsAttrs` 4108 |
| 4109–4238 | directors | `baseDomain` 4115, `claimMode` 4117, `daysSince` 4140, `staleTold` 4141, `asksFor` 4142, `programTile` 4148, `claimListings` 4154, `moreFields` 4165, `campMoreFields` 4172, `moreDates` 4173, `listingFields` 4176, `notPostedWords` 4185, `listingTools` 4186, `photoSlot` 4195, `premiumSlot` 4198, `closureWords` 4203, `closureSlot` 4204, `closureStrip` 4207, `spaceSlot` 4209, `askSlot` 4214, `askRowSlot` 4222, `claimedMark` 4229, `jumpNav` 4231, `accountHoods` 4233, `groupsScript` 4238 |
| 4239–4493 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4243, `artChip` 4245, `artBox` 4246, `artKid` 4248, `artYearRibbon` 4251, `artPencil` 4261, `artListingKept` 4263, `artStar` 4299, `artBulb` 4300, `artPin` 4301, `artCloudQ` 4302, `artRow` 4304, `accountArt` 4307, `accountPage` 4389, `profilePage` 4474, `movedPage` 4486 |
| 4494–5950 | for the people who manage a program | `CLAIM_GETS` 4496, `CLAIM_GETS_ALL` 4497, `claimDemo` 4505, `directorsPage` 4545, `premiumPage` 4626, `claimWhyOptions` 4771, `claimWords` 4772, `editClaimsPhp` 4800, `cl_pager` 4962, `tell` 5009, `groupsInfo` 5333, `joinPage` 5338, `groupPage` 5357, `groupsApiPhp` 5369, `queuePhp` 5385, `mailPhp` 5388, `readbackPhp` 5392, `contentPhp` 5411, `MODERATION` 5414, `emailHidden` 5429, `phpCopy` 5438, `boardPage` 5460, `rvNames` 5673, `reviewPage` 5674, `reviewPolicyPage` 5761, `reviewThanksPage` 5807, `reviewNoScriptPhp` 5819, `reviewPhp` 5829, `fail` 5841, `field` 5847, `one_line` 5852 |
| 5951–6033 | sending mail | `pas_mail_key` 5957, `pas_mail_via` 5965, `pas_mail_note` 5967, `pas_mail_state` 5980, `pas_mail_week` 5985, `pas_mail_kind` 5993, `pas_postmark` 5996, `pas_mail_via` 6025, `pas_mail_note` 6026, `pas_mail_state` 6027, `pas_mail_week` 6028, `pas_mail_kind` 6029, `pas_postmark` 6030, `mailerPhp` 6032 |
| 6034–6256 | edit mode | `teamGroups` 6108, `editAuthPhp` 6113, `edit_key` 6118, `edit_db` 6134, `edit_account` 6162, `edit_admin` 6185, `edit_row_can` 6193, `edit_editor` 6202, `edit_signed_in` 6219, `edit_owner` 6223, `edit_can` 6227, `edit_can_any` 6235, `edit_pages` 6242, `edit_open` 6250 |
| 6257–6724 | the admin's own frame (step A10 of the master plan; docs/setup.md, "Site… | `adminFramePhp` 6264, `admin_groups` 6268, `admin_counts` 6276, `admin_side` 6303, `adminLayout` 6326, `editSignInPage` 6377, `editIndexPhp` 6391, `editStatsPhp` 6414, `editRequestsPhp` 6553, `editEmailsPage` 6630, `editEmailsPhp` 6641, `editPage` 6650, `editPhp` 6709, `ghPhp` 6723 |
| 6725–6799 | the research runs' queue | `editQueuePhp` 6726 |
| 6800–6858 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 6806, `editAutopilotPage` 6809, `editNeedsPhp` 6828, `editClosuresPhp` 6832, `editAutopilotPhp` 6837, `switchesConfig` 6840, `editSwitchesPhp` 6848, `editHomePhp` 6849, `editPeoplePhp` 6852 |
| 6859–6884 | summer camps | `OUTSIDE_AREA` 6880, `campAreas` 6881, `vouchLine` 6883, `seasonPill` 6884 |
| 6885–6951 | summer schedule | `lowCost` 6899, `utcDay` 6907, `plusDays` 6908, `mondayOf` 6909, `campWeeks` 6910, `summerPlan` 6937 |
| 6952–6957 | my kids' calendar | — |
| 6958–7374 | Kids' Playground | `mapHood` 6980, `HOOD_AREA` 7040, `mapArea` 7052, `mapAreas` 7053, `surpriseHoods` 7070, `kidsStar` 7107, `kidsDot` 7108, `kidsIcon` 7199, `bingoCard` 7208, `actHits` 7265, `kidsData` 7279, `kidsDataV` 7312, `kidsShowcase` 7317, `kidsHow` 7345, `kidsPage` 7356 |
| 7375–7493 | Account Features | `FEATS` 7379, `featArt` 7382, `featPage` 7414 |
| 7494–7906 | the planners in one place | `schedulesPage` 7496, `todoPage` 7564, `calendarPage` 7603, `summerSchedulePage` 7735, `summerWeeksPage` 7855 |
| 7907–8148 | a page per summer camp | `campPath` 7909, `campLink` 7911, `campAsListing` 7913, `campAges` 7914, `campPrice` 7915, `campHoursShort` 7916, `campWeeksShort` 7917, `summerBlock` 7921, `campPage` 7961, `campMovedPage` 8022, `summerCampsPage` 8036, `sponsoredPage` 8087, `freeCampsPage` 8116 |
| 8149–8187 | school closings (step P8 of the master plan; docs/closures.md) | `closuresPage` 8156, `closuresAnswerPage` 8180 |
| 8188–8266 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 8195, `followMini` 8201, `datesPage` 8207 |
| 8267–8302 | weekend classes | `weekendAreas` 8272, `weekendByArea` 8273, `weekendRow` 8274, `weekendPage` 8279 |
| 8303–8392 | all programs | `allProgramsPage` 8308, `notFoundPage` 8386 |
| 8393–8582 | write | `write` 8395 |

## src/server/groups-api.php (6671 lines)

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
| 755–1008 | following and favorites | `mark_name` 759, `stop_code` 770, `stop_hash` 775, `stop_mark` 776, `muted` 782, `follow_kinds` 785, `only_mark` 792, `follow_on` 796, `follow_off` 810, `follow_off_all` 816, `fav_on` 820, `marks_out` 828, `clean_week` 843, `week_from_full` 863, `week_kid` 877, `week_count` 882, `week_follow` 884, `week_shares` 892, `clean_week_full` 903, `week_out` 928, `grade_list` 931, `kids_list` 933, `clean_summer` 943, `summer_out` 963, `clean_daysoff` 975, `daysoff_out` 998 |
| 1009–1293 | the passport | `school_year` 1031, `passport_key` 1036, `passport_clean` 1037, `passport_kid` 1095, `passport_row` 1101, `passport_data` 1107, `passport_suggest` 1113, `passport_out` 1167, `program_pins` 1179, `passport_favs` 1193, `profile_out` 1199, `closures_mine` 1206, `kid_out` 1207, `membership` 1211, `invited` 1217, `not_invited` 1220, `invite_out` 1223, `send_invite` 1230, `invite_one` 1263, `need_owner` 1275, `my_groups` 1280, `ready` 1292 |
| 1294–1414 | co-parents | `home_id` 1303, `household` 1304, `in_list` 1310, `home_user` 1311, `named` 1316, `coparent_out` 1318, `send_coparent_invite` 1337, `me_out` 1355, `has_family` 1370, `is_admin` 1378, `team_pages` 1387, `role_of` 1411 |
| 1415–1448 | directors | `listings` 1419, `base_domain` 1424, `email_domain` 1429, `stats_of` 1434 |
| 1449–1638 | notifications on a phone or computer (web push) | `meta_get` 1454, `meta_set` 1455, `b64u_dec` 1456, `ec_point` 1460, `vapid` 1464, `push_endpoint_ok` 1484, `push_state` 1494, `push_send` 1500, `push_to_user` 1542, `push_feed` 1553, `push_due` 1561, `push_note` 1594, `push_run` 1611 |
| 1639–1814 | premium listings | `premium_mode` 1643, `is_premium` 1648, `holds` 1655, `premium_shows` 1659, `photos_public` 1664, `photos_of` 1669, `social_url` 1678, `post_url` 1693, `extra_live` 1698, `extras_out` 1705, `stats_more` 1718, `premium_out` 1736, `claim_out` 1756, `space_of` 1806, `photo_live` 1811, `photo_file` 1814 |
| 1815–1931 | a manager's own fields | `manager_fields_mode` 1830, `claim_by_domain` 1832, `lf_time` 1837, `lf_day_names` 1842, `told_sum` 1851, `lf_apply` 1858, `repo_json` 1865, `lf_publish` 1872, `my_claims` 1927 |
| 1932–2224 | more of the listing in the manager's own tools (step M2) | `more_fields_on` 1943, `lf_mins` 1947, `lf_clock` 1949, `lf_span` 1957, `lf_md` 1965, `lf_join` 1966, `lf_monday` 1967, `lf_session` 1970, `lf_weeks_line` 1977, `more_district_days` 1982, `lf_link_opens` 1994, `more_old` 2014, `more_part` 2027, `more_send` 2195 |
| 2225–2417 | a manager's written update, read back to them (step M1) | `readback_on` 2234, `readback_days` 2235, `readback_runs` 2236, `readback_ctx` 2238, `readback_state` 2243, `readback_says` 2256, `readback_files` 2261, `readback_take` 2287, `readback_tell_owner` 2315, `readback_token` 2327, `readback_check` 2329, `readback_mail` 2336, `readback_sweep` 2369, `readback_confirm` 2383, `readback_fix` 2405, `readback_out` 2413 |
| 2418–2454 | asking for a school that isn't covered yet | `school_ask_on` 2422, `tell_owner` 2449 |
| 2455–2641 | asks | `request_on` 2471, `request_rule` 2479, `request_serves` 2487, `request_home` 2493, `request_days` 2498, `request_answer_of` 2503, `request_view` 2509, `request_make` 2523, `requests_out` 2548, `requests_for_listing` 2557, `requests_tell` 2581, `requests_run` 2617 |
| 2642–2927 | school closings and surprise early dismissals (step P8; docs/closures.md) | `closures_cfg` 2652, `closures_now` 2660, `closures_watch_on` 2661, `closures_families_on` 2662, `closures_school_ok` 2664, `closures_event_out` 2668, `closures_live` 2673, `closures_policy_of` 2675, `closures_programs` 2680, `closures_token` 2690, `closures_check` 2691, `closures_how` 2702, `closures_publish` 2709, `closures_watch` 2736, `closures_send` 2796, `closures_words` 2855, `closures_mail_parent` 2861, `closures_mail_roll` 2877, `closures_mail_fix` 2903, `closures_out` 2914 |
| 2928–3132 | emails to the people who run a listing | `listing_url` 2935, `listing_plain` 2936, `mgr_holders` 2938, `mgr_send` 2948, `mgr_prompt` 2961, `mgr_plural` 2982, `mgr_numbers` 2984, `mgr_run` 2998 |
| 3133–3194 | a new account | `owner_note_mode` 3140, `signup_note` 3147, `signup_named` 3159, `signup_catchup` 3166, `signup_digest` 3175 |
| 3195–3522 | the private queue (scaling plan, Phase 2) | `ops_repo` 3223, `queue_ctx` 3224, `queue_run` 3233, `queue_outcomes` 3251, `queue_apply` 3284, `review_after_outcome` 3326, `queue_settle_proposal` 3332, `queue_merges` 3341, `queue_tell` 3369, `queue_reply` 3389, `answer_copies_on` 3402, `answer_copy` 3403, `queue_missing_words` 3422, `queue_reply_parts` 3431 |
| 3523–3791 | the mailbox (scaling plan, Phase 5) | `people_mail` 3537, `outreach_mode` 3544, `mail_key` 3552, `mail_shared_key` 3554, `mail_auth` 3563, `mail_id_str` 3571, `mail_text_in` 3573, `mail_first_name` 3579, `mail_store` 3582, `mail_draft` 3636, `mail_after_outcome` 3653, `mail_answer` 3664, `mail_answer_text` 3673, `mail_beat` 3717, `mail_state` 3733, `outreach_copy` 3747 |
| 3792–3903 | reviews and what managers add (scaling plan, Phase 6) | `mod_cfg` 3798, `mod_private` 3799, `review_fresh_mode` 3802, `listing_names` 3807, `content_mode` 3810, `claim_code_on` 3817, `mask_email` 3823, `content_decisions` 3828, `content_apply` 3858, `content_publish` 3883 |
| 3904–4155 | payments through Stripe, and the Sponsored page (step P7) | `stripe_secret` 3918, `stripe_verify` 3925, `stripe_link_kind` 3941, `stripe_listing` 3948, `stripe_period_end` 3950, `stripe_invoice_sub` 3956, `premium_by_stripe` 3962, `premium_sweep` 3971, `claim_holders` 3981, `premium_billing` 3982, `stripe_tell` 3989, `stripe_apply` 4021, `stripe_hook` 4071, `sponsor_on` 4095, `day_text` 4097, `sponsor_season` 4100, `sponsor_test_kind` 4109, `sponsor_own_season` 4116, `sponsor_paid` 4124, `sponsor_taken_off` 4127, `sponsor_keys` 4130, `sponsor_out` 4144 |
| 4156–4612 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 4164, `ap_github_ready` 4171, `summary_on` 4172, `owner_push` 4179, `publish_watch` 4192, `code_watch` 4217, `code_review_run` 4238, `code_review_files` 4246, `code_review_queue` 4271, `sum_plural` 4296, `sum_when` 4297, `owner_summary` 4299, `sign_in` 4481, `http_get` 4514, `google_email` 4527, `edit_key_state` 4552, `edit_key_out` 4587, `year_end` 4592 |
| 4613–6671 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 4618 |
| is everything working? | `GET health` 4635 |
| signing in | `POST login_start` 4645, `POST login_finish` 4674, `POST login_google` 4698, `POST email_start` 4709, `POST email_finish` 4736, `GET me` 4771, `GET school_ask` 4779, `POST school_ask` 4785, `POST logout` 4793, `POST logout_all` 4800, `POST set_name` 4808, `POST basics` 4819, `POST phone_save` 4840, `POST hood_save` 4848 |
| following and favorites | `GET marks` 4858, `POST follow` 4865 |
| asks (Phase 14, Part 1) | `POST request_add` 4879, `POST request_stop` 4885, `POST request_answer` 4894 |
| stopping from an email, with no sign-in | `GET stopped` 4913, `POST stop` 4925, `POST unmute` 4956, `POST follow_synced` 4965, `POST follow_clear` 4978, `POST fav` 4984, `POST listed` 4997 |
| co-parents | `POST coparent_invite` 5006, `POST coparent_resend` 5020, `POST coparent_cancel` 5029, `POST coparent_accept` 5035, `POST coparent_end` 5081, `POST delete_account` 5094 |
| payments through Stripe (step P7) | `POST stripe_hook` 5107, `GET sponsored` 5115, `POST sponsored_hit` 5129, `POST premium_free` 5148 |
| directors | `GET claimed` 5165, `GET photo` 5185, `GET extras` 5209 |
| notifications | `GET push_key` 5218, `POST push_on` 5225, `POST push_off` 5243, `POST push_mode` 5253, `POST push_test` 5262, `POST push_run` 5274 |
| reviews (scaling plan, Phase 6) | `POST review_add` 5326, `GET review_check` 5372, `GET told_check` 5390, `GET code_check` 5411 |
| a manager's update, read back to them (step M1) | `GET readback_view` 5425, `POST readback_answer` 5433, `GET photo_look` 5467 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 5488, `POST claim_code_finish` 5534 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 5574, `POST mail_out` 5584, `POST mail_sent` 5604, `POST outreach_copy` 5621, `POST ask` 5629, `POST extra_save` 5666, `POST extra_drop` 5755, `POST photo_add` 5764, `POST photo_drop` 5811, `GET claims` 5825, `POST mgr_mail` 5831, `POST claim_add` 5841, `POST claim_drop` 5893, `POST premium_ask` 5903, `POST space_set` 5928 |
| school closings (step P8; docs/closures.md) | `GET closures` 5946, `POST closures_watch` 5953, `POST closure_policy` 5962, `GET closure_answer` 5979, `POST closure_answer` 5990, `POST closure_optin` 6007, `POST closure_test` 6020, `POST edit_add` 6030 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 6053 |
| more of the listing in the manager's own tools (step M2; see "more of the… | `POST listing_more` 6126 |
| a profile | `GET profile` 6142, `GET plan_keys` 6150 |
| the passport | `GET passport` 6177, `POST passport_save` 6181, `POST passport_reset` 6208, `POST school_save` 6227, `POST grades_save` 6237, `POST ages_save` 6250, `POST kids_save` 6264, `POST week_save` 6291, `POST week_delete` 6310, `POST summer_save` 6325, `POST summer_delete` 6335, `POST daysoff_save` 6342, `POST daysoff_delete` 6352, `POST share_one` 6360 |
| groups | `POST group_create` 6405, `POST group_peek` 6423, `POST group_join` 6436, `POST invite_add` 6482, `POST invite_remove` 6505, `POST kid_save` 6516, `POST sync` 6546, `POST kid_delete` 6574, `GET group` 6582, `POST member_decide` 6608, `POST group_leave` 6631, `POST group_code` 6642, `POST group_rename` 6651, `POST group_delete` 6661 |
