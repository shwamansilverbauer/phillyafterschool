# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (8695 lines)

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
| 7591–8003 | the planners in one place | `schedulesPage` 7593, `todoPage` 7661, `calendarPage` 7700, `summerSchedulePage` 7832, `summerWeeksPage` 7952 |
| 8004–8245 | a page per summer camp | `campPath` 8006, `campLink` 8008, `campAsListing` 8010, `campAges` 8011, `campPrice` 8012, `campHoursShort` 8013, `campWeeksShort` 8014, `summerBlock` 8018, `campPage` 8058, `campMovedPage` 8119, `summerCampsPage` 8133, `sponsoredPage` 8184, `freeCampsPage` 8213 |
| 8246–8284 | school closings (step P8 of the master plan; docs/closures.md) | `closuresPage` 8253, `closuresAnswerPage` 8277 |
| 8285–8363 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 8292, `followMini` 8298, `datesPage` 8304 |
| 8364–8399 | weekend classes | `weekendAreas` 8369, `weekendByArea` 8370, `weekendRow` 8371, `weekendPage` 8376 |
| 8400–8492 | all programs | `allProgramsPage` 8405, `notFoundPage` 8483 |
| 8493–8695 | write | `write` 8495 |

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
