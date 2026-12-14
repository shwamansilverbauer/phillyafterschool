# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (8603 lines)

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
| 2279–2766 | a page for each school that isn't covered yet | `uncoveredPath` 2288, `nearTo` 2289, `milesPill` 2290, `nearbyFor` 2291, `askPanel` 2303, `uncoveredSchoolPage` 2316, `uncoveredIndexed` 2373, `schoolRequestPage` 2376, `schoolRequestPhp` 2400, `schoolWeekSection` 2412, `schoolPage` 2450, `placeData` 2544, `placeInput` 2545, `heroNames` 2551, `offOption` 2565, `heroSearch` 2566, `homePage` 2591, `neighborhoodsPage` 2669, `neighborhoodPage` 2697 |
| 2767–3373 | terms of use | `termsPage` 2771, `privacyPage` 2867, `supportPage` 3026, `aboutPage` 3052, `suggestPage` 3125, `ideasPage` 3213, `ideasThanksPage` 3252, `thanksPage` 3258, `sendPhp` 3266, `fail` 3273, `field` 3279, `one_line` 3284 |
| 3374–3491 | contact | `contactPage` 3375, `contactThanksPage` 3425, `contactPhp` 3430, `fail` 3437, `field` 3443, `one_line` 3448 |
| 3492 | days off | — |
| 3493–3750 | a page for each day, or break, that school is closed | `fullDay` 3498, `monthDay` 3499, `dayOffPage` 3500, `daysOffBits` 3576, `offFacts` 3606, `headsUpBox` 3613, `dayCampsPage` 3617, `daysOffPage` 3659 |
| 3751–3852 | share groups (accounts, class codes) | `premiumMode` 3756, `REQUESTS` 3764, `REQUEST_RULES` 3771, `CLOSURES` 3782, `clDistrict` 3790, `clSchools` 3793, `clOff` 3794, `closuresConf` 3795, `closuresPhp` 3796, `PM_PRICE` 3805, `PM_PAY` 3815, `STRIPE_CONF` 3830 |
| 3853–3911 | what each planner looks like, for someone who hasn't signed in | `planExample` 3858 |
| 3912–4126 | the planners, for someone who hasn't signed in | `showIcon` 3933, `miniArt` 3955, `heroCta` 3957, `showExample` 3960, `planShow` 4059, `groupsAttrs` 4126 |
| 4127–4256 | directors | `baseDomain` 4133, `claimMode` 4135, `daysSince` 4158, `staleTold` 4159, `asksFor` 4160, `programTile` 4166, `claimListings` 4172, `moreFields` 4183, `campMoreFields` 4190, `moreDates` 4191, `listingFields` 4194, `notPostedWords` 4203, `listingTools` 4204, `photoSlot` 4213, `premiumSlot` 4216, `closureWords` 4221, `closureSlot` 4222, `closureStrip` 4225, `spaceSlot` 4227, `askSlot` 4232, `askRowSlot` 4240, `claimedMark` 4247, `jumpNav` 4249, `accountHoods` 4251, `groupsScript` 4256 |
| 4257–4511 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4261, `artChip` 4263, `artBox` 4264, `artKid` 4266, `artYearRibbon` 4269, `artPencil` 4279, `artListingKept` 4281, `artStar` 4317, `artBulb` 4318, `artPin` 4319, `artCloudQ` 4320, `artRow` 4322, `accountArt` 4325, `accountPage` 4407, `profilePage` 4492, `movedPage` 4504 |
| 4512–5968 | for the people who manage a program | `CLAIM_GETS` 4514, `CLAIM_GETS_ALL` 4515, `claimDemo` 4523, `directorsPage` 4563, `premiumPage` 4644, `claimWhyOptions` 4789, `claimWords` 4790, `editClaimsPhp` 4818, `cl_pager` 4980, `tell` 5027, `groupsInfo` 5351, `joinPage` 5356, `groupPage` 5375, `groupsApiPhp` 5387, `queuePhp` 5403, `mailPhp` 5406, `readbackPhp` 5410, `contentPhp` 5429, `MODERATION` 5432, `emailHidden` 5447, `phpCopy` 5456, `boardPage` 5478, `rvNames` 5691, `reviewPage` 5692, `reviewPolicyPage` 5779, `reviewThanksPage` 5825, `reviewNoScriptPhp` 5837, `reviewPhp` 5847, `fail` 5859, `field` 5865, `one_line` 5870 |
| 5969–6051 | sending mail | `pas_mail_key` 5975, `pas_mail_via` 5983, `pas_mail_note` 5985, `pas_mail_state` 5998, `pas_mail_week` 6003, `pas_mail_kind` 6011, `pas_postmark` 6014, `pas_mail_via` 6043, `pas_mail_note` 6044, `pas_mail_state` 6045, `pas_mail_week` 6046, `pas_mail_kind` 6047, `pas_postmark` 6048, `mailerPhp` 6050 |
| 6052–6274 | edit mode | `teamGroups` 6126, `editAuthPhp` 6131, `edit_key` 6136, `edit_db` 6152, `edit_account` 6180, `edit_admin` 6203, `edit_row_can` 6211, `edit_editor` 6220, `edit_signed_in` 6237, `edit_owner` 6241, `edit_can` 6245, `edit_can_any` 6253, `edit_pages` 6260, `edit_open` 6268 |
| 6275–6742 | the admin's own frame (step A10 of the master plan; docs/setup.md, "Site… | `adminFramePhp` 6282, `admin_groups` 6286, `admin_counts` 6294, `admin_side` 6321, `adminLayout` 6344, `editSignInPage` 6395, `editIndexPhp` 6409, `editStatsPhp` 6432, `editRequestsPhp` 6571, `editEmailsPage` 6648, `editEmailsPhp` 6659, `editPage` 6668, `editPhp` 6727, `ghPhp` 6741 |
| 6743–6817 | the research runs' queue | `editQueuePhp` 6744 |
| 6818–6876 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 6824, `editAutopilotPage` 6827, `editNeedsPhp` 6846, `editClosuresPhp` 6850, `editAutopilotPhp` 6855, `switchesConfig` 6858, `editSwitchesPhp` 6866, `editHomePhp` 6867, `editPeoplePhp` 6870 |
| 6877–6902 | summer camps | `OUTSIDE_AREA` 6898, `campAreas` 6899, `vouchLine` 6901, `seasonPill` 6902 |
| 6903–6969 | summer schedule | `lowCost` 6917, `utcDay` 6925, `plusDays` 6926, `mondayOf` 6927, `campWeeks` 6928, `summerPlan` 6955 |
| 6970–6975 | my kids' calendar | — |
| 6976–7392 | Kids' Playground | `mapHood` 6998, `HOOD_AREA` 7058, `mapArea` 7070, `mapAreas` 7071, `surpriseHoods` 7088, `kidsStar` 7125, `kidsDot` 7126, `kidsIcon` 7217, `bingoCard` 7226, `actHits` 7283, `kidsData` 7297, `kidsDataV` 7330, `kidsShowcase` 7335, `kidsHow` 7363, `kidsPage` 7374 |
| 7393–7511 | Account Features | `FEATS` 7397, `featArt` 7400, `featPage` 7432 |
| 7512–7924 | the planners in one place | `schedulesPage` 7514, `todoPage` 7582, `calendarPage` 7621, `summerSchedulePage` 7753, `summerWeeksPage` 7873 |
| 7925–8166 | a page per summer camp | `campPath` 7927, `campLink` 7929, `campAsListing` 7931, `campAges` 7932, `campPrice` 7933, `campHoursShort` 7934, `campWeeksShort` 7935, `summerBlock` 7939, `campPage` 7979, `campMovedPage` 8040, `summerCampsPage` 8054, `sponsoredPage` 8105, `freeCampsPage` 8134 |
| 8167–8205 | school closings (step P8 of the master plan; docs/closures.md) | `closuresPage` 8174, `closuresAnswerPage` 8198 |
| 8206–8284 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 8213, `followMini` 8219, `datesPage` 8225 |
| 8285–8320 | weekend classes | `weekendAreas` 8290, `weekendByArea` 8291, `weekendRow` 8292, `weekendPage` 8297 |
| 8321–8413 | all programs | `allProgramsPage` 8326, `notFoundPage` 8404 |
| 8414–8603 | write | `write` 8416 |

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
