# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (7692 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–82 | (top of the file) | `readJson` 13, `ageStep` 30, `gradesToAges` 32, `agesBetween` 33, `notPosted` 47, `typeIcon` 81 |
| 83–141 | site copy | `copyId` 89, `isRemoved` 93, `T` 94, `copyNow` 107, `emailCopy` 112, `dropEmpty` 125, `stamp` 133, `sharePagePath` 137, `sharePageStamp` 139 |
| 142–163 | helpers | `esc` 143, `link` 144, `expandGrades` 150, `longDate` 157, `checkedOn` 160, `checkedLine` 161, `telHref` 162 |
| 164–176 | validation | `isUrl` 176 |
| 177–551 | links out to programs | `outUrl` 185, `bareHost` 193, `ownHosts` 195, `howToRead` 281, `flat` 283, `namesSchool` 284, `checkList` 287, `isIso` 379, `okDays` 380, `kindError` 429, `reachMiles` 468, `CAMP_GUIDES` 473, `guideOf` 474 |
| 552–882 | page shell | `correctionHref` 567, `dayScene` 572, `weekendScene` 603, `summerScene` 636, `street` 662, `getAppDialog` 701, `layout` 725 |
| 883–888 | calendar files for registration dates | — |
| 889–966 | ↳ days of the week, and days off | `daysText` 890, `daysLine` 891, `pickyDays` 892, `isoAdd` 893, `weekday` 894, `dayDate` 895, `closedDays` 897, `schoolOff` 905, `schoolLastDay` 906, `campsOn` 909, `nextOff` 918, `ordinal` 925, `ordDate` 926, `offSpan` 927, `lowerSeason` 928, `offAsk` 929, `nextOffBar` 930, `ymd` 933, `nextDay` 934, `shortDate` 935, `upcomingDates` 936, `dateKind` 939, `kindTag` 941, `calTitle` 942, `calDetails` 943, `gcalUrl` 944, `icsFile` 948 |
| 967–978 | reviews | `stars` 968, `allReviewsFor` 969, `reviewsFor` 970, `kidReviewsFor` 971, `gradeWord` 972, `kidBy` 974, `monthYear` 975, `schoolShort` 976 |
| 979–1015 | pieces shared by the program card and the program page | `gradeText` 980, `gradeStrip` 981, `phoneLink` 986, `contactHtml` 987, `registerText` 988, `datesHtml` 996, `average` 997, `reviewItems` 998, `reviewsBlock` 1000, `sourceLinks` 1008, `programPath` 1009, `fullName` 1011 |
| 1016–1052 | neighborhoods | `hoodSlug` 1019, `dayLabel` 1021, `daySlug` 1022, `dayPath` 1023, `schoolHoods` 1024, `programHoods` 1025, `hoods` 1027, `hoodPath` 1034, `hoodLinks` 1035, `plural` 1036, `schoolRow` 1039, `haystack` 1049 |
| 1053–1170 | where things are | `coordsOf` 1059, `milesApart` 1066, `placesOf` 1069, `NEAR_HOODS` 1079, `milesFrom` 1123, `milesText` 1124, `kindsOf` 1125, `saysHelp` 1130, `offersHelp` 1131, `costKinds` 1132, `freeOnlyFor` 1136, `schoolRun` 1139, `campOnly` 1144, `clubGrades` 1146, `clubsOfType` 1147, `clubDays` 1149, `clubBrief` 1150, `clubsByType` 1151, `itemAttrs` 1153, `typeTags` 1154, `mini` 1157, `servedLines` 1159, `programRow` 1163 |
| 1171–1339 | one row for every list | `offBreaks` 1179, `campAgeList` 1185, `shapeFor` 1186, `listRow` 1190, `heroGo` 1223, `planLine` 1226, `nearRow` 1237, `nearMap` 1238, `sortedSchools` 1247, `focusOn` 1248, `schoolSelect` 1249, `focusCard` 1250, `filterBar` 1276, `bulb` 1337, `noMatch` 1338 |
| 1340–1374 | program card | `card` 1341 |
| 1375–1377 | a page per program | `listNames` 1376 |
| 1378–1389 | dates by email | `longDay` 1387, `sendOn` 1389 |
| 1390–1417 | ↳ this week at a school | `weekMonday` 1394, `schoolWeek` 1398, `weekLabel` 1414, `thisMonday` 1416 |
| 1418–1729 | ↳ when did each date reach the site? | `phillyDay` 1424, `firstSeen` 1425, `postedOn` 1448, `dayAfter` 1449, `signupItems` 1460, `noteDays` 1474, `mailUrl` 1476, `mailLink` 1478, `leadPart` 1492, `lateAlertItems` 1538, `alertsFeed` 1568, `alertsBox` 1579, `followBox` 1615, `datesBox` 1639, `stopPage` 1642, `alertsPage` 1654, `servedBy` 1678, `servedSummary` 1680, `servedPills` 1689, `programAddress` 1693, `firstFit` 1703, `programTitle` 1704, `fold` 1725 |
| 1730–1958 | a program's page | `campOf` 1735, `partsOf` 1737, `runsStrip` 1739, `kindSection` 1740, `offDatesHtml` 1746, `spotItem` 1770, `spotlight` 1772, `programPage` 1781, `programsPage` 1937 |
| 1959–2048 | program types | `KIND_LIST` 1964, `ofKind` 1966, `typeCount` 1967, `liveTypes` 1968, `typeChips` 1969, `kindSections` 1972, `shapedAll` 1979, `typeSections` 1984, `pageNav` 1997, `typesPage` 1998, `typePage` 2008 |
| 2049–2074 | by day of the week | `byDayPage` 2051 |
| 2075–2083 | pages | `forSchool` 2076, `schoolChecked` 2079, `tally` 2080, `clock` 2081, `gradeSpan` 2082 |
| 2084–2134 | the school finder | `streetKey` 2086, `milesBetween` 2087, `finderData` 2092, `finderBox` 2106, `schoolsPage` 2114 |
| 2135–2599 | a page for each school that isn't covered yet | `uncoveredPath` 2144, `nearTo` 2145, `milesPill` 2146, `nearbyFor` 2147, `askPanel` 2159, `uncoveredSchoolPage` 2172, `uncoveredIndexed` 2229, `schoolRequestPage` 2232, `schoolRequestPhp` 2256, `schoolWeekSection` 2268, `schoolPage` 2304, `placeData` 2397, `placeInput` 2398, `offOption` 2401, `heroSearch` 2402, `homePage` 2427, `neighborhoodsPage` 2502, `neighborhoodPage` 2530 |
| 2600–3206 | terms of use | `termsPage` 2604, `privacyPage` 2700, `supportPage` 2859, `aboutPage` 2885, `suggestPage` 2958, `ideasPage` 3046, `ideasThanksPage` 3085, `thanksPage` 3091, `sendPhp` 3099, `fail` 3106, `field` 3112, `one_line` 3117 |
| 3207–3324 | contact | `contactPage` 3208, `contactThanksPage` 3258, `contactPhp` 3263, `fail` 3270, `field` 3276, `one_line` 3281 |
| 3325 | days off | — |
| 3326–3583 | a page for each day, or break, that school is closed | `fullDay` 3331, `monthDay` 3332, `dayOffPage` 3333, `daysOffBits` 3409, `offFacts` 3439, `headsUpBox` 3446, `dayCampsPage` 3450, `daysOffPage` 3492 |
| 3584–3636 | share groups (accounts, class codes) | `premiumMode` 3589, `REQUESTS` 3597, `REQUEST_RULES` 3604, `PM_PRICE` 3614, `PM_PAY` 3624 |
| 3637–3695 | what each planner looks like, for someone who hasn't signed in | `planExample` 3642 |
| 3696–3910 | the planners, for someone who hasn't signed in | `showIcon` 3717, `miniArt` 3739, `heroCta` 3741, `showExample` 3744, `planShow` 3843, `groupsAttrs` 3910 |
| 3911–4008 | directors | `baseDomain` 3917, `claimMode` 3919, `daysSince` 3942, `staleTold` 3943, `asksFor` 3944, `claimListings` 3948, `listingFields` 3955, `notPostedWords` 3964, `listingTools` 3965, `photoSlot` 3974, `premiumSlot` 3977, `spaceSlot` 3979, `askSlot` 3984, `askRowSlot` 3992, `claimedMark` 3999, `jumpNav` 4001, `accountHoods` 4003, `groupsScript` 4008 |
| 4009–4263 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4013, `artChip` 4015, `artBox` 4016, `artKid` 4018, `artYearRibbon` 4021, `artPencil` 4031, `artListingKept` 4033, `artStar` 4069, `artBulb` 4070, `artPin` 4071, `artCloudQ` 4072, `artRow` 4074, `accountArt` 4077, `accountPage` 4159, `profilePage` 4244, `movedPage` 4256 |
| 4264–5432 | for the people who manage a program | `CLAIM_GETS` 4266, `CLAIM_GETS_ALL` 4267, `claimDemo` 4275, `directorsPage` 4315, `premiumPage` 4396, `claimWhyOptions` 4540, `claimWords` 4541, `editClaimsPhp` 4560, `tell` 4687, `groupsInfo` 4841, `joinPage` 4846, `groupPage` 4865, `groupsApiPhp` 4877, `queuePhp` 4891, `mailPhp` 4894, `contentPhp` 4897, `MODERATION` 4900, `emailHidden` 4915, `phpCopy` 4921, `boardPage` 4942, `rvNames` 5155, `reviewPage` 5156, `reviewPolicyPage` 5243, `reviewThanksPage` 5289, `reviewNoScriptPhp` 5301, `reviewPhp` 5311, `fail` 5323, `field` 5329, `one_line` 5334 |
| 5433–5515 | sending mail | `pas_mail_key` 5439, `pas_mail_via` 5447, `pas_mail_note` 5449, `pas_mail_state` 5462, `pas_mail_week` 5467, `pas_mail_kind` 5475, `pas_postmark` 5478, `pas_mail_via` 5507, `pas_mail_note` 5508, `pas_mail_state` 5509, `pas_mail_week` 5510, `pas_mail_kind` 5511, `pas_postmark` 5512, `mailerPhp` 5514 |
| 5516–5967 | edit mode | `editAuthPhp` 5525, `edit_key` 5529, `edit_db` 5545, `edit_account` 5567, `edit_admin` 5590, `edit_editor` 5598, `edit_signed_in` 5615, `editSignInPage` 5621, `editIndexPhp` 5635, `editStatsPhp` 5657, `editRequestsPhp` 5796, `editEmailsPage` 5871, `editEmailsPhp` 5882, `editPage` 5891, `editPhp` 5952, `ghPhp` 5966 |
| 5968–6042 | the research runs' queue | `editQueuePhp` 5969 |
| 6043–6070 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 6049, `editAutopilotPage` 6050, `editNeedsPhp` 6068, `editAutopilotPhp` 6069 |
| 6071–6096 | summer camps | `OUTSIDE_AREA` 6092, `campAreas` 6093, `vouchLine` 6095, `seasonPill` 6096 |
| 6097–6163 | summer schedule | `lowCost` 6111, `utcDay` 6119, `plusDays` 6120, `mondayOf` 6121, `campWeeks` 6122, `summerPlan` 6149 |
| 6164–6169 | my kids' calendar | — |
| 6170–6586 | Kids' Playground | `mapHood` 6192, `HOOD_AREA` 6252, `mapArea` 6264, `mapAreas` 6265, `surpriseHoods` 6282, `kidsStar` 6319, `kidsDot` 6320, `kidsIcon` 6411, `bingoCard` 6420, `actHits` 6477, `kidsData` 6491, `kidsDataV` 6524, `kidsShowcase` 6529, `kidsHow` 6557, `kidsPage` 6568 |
| 6587–6705 | Account Features | `FEATS` 6591, `featArt` 6594, `featPage` 6626 |
| 6706–7118 | the planners in one place | `schedulesPage` 6708, `todoPage` 6776, `calendarPage` 6815, `summerSchedulePage` 6947, `summerWeeksPage` 7067 |
| 7119–7318 | a page per summer camp | `campPath` 7121, `campLink` 7123, `campAsListing` 7125, `campAges` 7126, `campPrice` 7127, `campHoursShort` 7128, `campWeeksShort` 7129, `summerBlock` 7133, `campPage` 7166, `campMovedPage` 7225, `summerCampsPage` 7239, `freeCampsPage` 7286 |
| 7319–7393 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 7326, `followMini` 7332, `datesPage` 7338 |
| 7394–7429 | weekend classes | `weekendAreas` 7399, `weekendByArea` 7400, `weekendRow` 7401, `weekendPage` 7406 |
| 7430–7519 | all programs | `allProgramsPage` 7435, `notFoundPage` 7513 |
| 7520–7692 | write | `write` 7522 |

## src/server/groups-api.php (5189 lines)

The accounts API. `build.mjs` writes it into the site as `groups/api.php`, with its settings filled in. Functions
first, then the 96 routes, which live in one `switch` on the method and action.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–85 | (top of the file) | `out` 80, `fail` 81, `b64` 82, `h` 83, `now` 84 |
| 86–301 | where things are kept | `data_dir` 87, `secret` 92, `db` 106, `seal_existing` 254, `q` 270, `row` 271, `val` 272, `bump` 274, `tidy` 279 |
| 302–344 | a copy of the database, once a day | `today_ny` 308, `backup_dir` 309, `last_backup` 310, `backup` 315 |
| 345–473 | a copy off the host, once a day | `offsite_repo` 357, `offsite_token` 358, `offsite_gh` 363, `offsite_key` 376, `offsite_seal` 377, `offsite_open` 382, `offsite_counts` 390, `offsite_state` 400, `offsite_photos_left` 406, `offsite_fail` 414, `offsite_run` 415 |
| 474–480 | slowing down guessing and floods | `who` 475, `too_many` 476, `note` 479 |
| 481–520 | the request | `str` 501, `first_name` 507, `person_name` 512, `group_name` 516 |
| 521–550 | who is signed in | `set_session_cookie` 522, `session_ends` 526, `current_user` 529, `need_user` 545 |
| 551–608 | email | `send_mail` 555, `t` 583, `paras` 590, `email_html` 595 |
| 609–629 | group codes | `new_code` 610, `tidy_code` 616, `code_mac` 617, `code_seal` 618, `code_open` 623 |
| 630–655 | what is kept about a child is encrypted in the file | `seal_key` 638, `seal` 639, `unseal` 646, `by_name` 654 |
| 656–684 | a child's week | `programs` 657, `schools` 670, `school_names` 671, `hoods` 680 |
| 685–708 | a phone number for texts | `phone_clean` 689, `phone_show` 694, `phone_set` 698 |
| 709–962 | following and favorites | `mark_name` 713, `stop_code` 724, `stop_hash` 729, `stop_mark` 730, `muted` 736, `follow_kinds` 739, `only_mark` 746, `follow_on` 750, `follow_off` 764, `follow_off_all` 770, `fav_on` 774, `marks_out` 782, `clean_week` 797, `week_from_full` 817, `week_kid` 831, `week_count` 836, `week_follow` 838, `week_shares` 846, `clean_week_full` 857, `week_out` 882, `grade_list` 885, `kids_list` 887, `clean_summer` 897, `summer_out` 917, `clean_daysoff` 929, `daysoff_out` 952 |
| 963–1245 | the passport | `school_year` 985, `passport_key` 990, `passport_clean` 991, `passport_kid` 1049, `passport_row` 1055, `passport_data` 1061, `passport_suggest` 1067, `passport_out` 1121, `program_pins` 1133, `passport_favs` 1147, `profile_out` 1153, `kid_out` 1159, `membership` 1163, `invited` 1169, `not_invited` 1172, `invite_out` 1175, `send_invite` 1182, `invite_one` 1215, `need_owner` 1227, `my_groups` 1232, `ready` 1244 |
| 1246–1339 | co-parents | `home_id` 1255, `household` 1256, `in_list` 1262, `home_user` 1263, `named` 1268, `coparent_out` 1270, `send_coparent_invite` 1289, `me_out` 1307, `has_family` 1321, `is_admin` 1329, `role_of` 1336 |
| 1340–1373 | directors | `listings` 1344, `base_domain` 1349, `email_domain` 1354, `stats_of` 1359 |
| 1374–1563 | notifications on a phone or computer (web push) | `meta_get` 1379, `meta_set` 1380, `b64u_dec` 1381, `ec_point` 1385, `vapid` 1389, `push_endpoint_ok` 1409, `push_state` 1419, `push_send` 1425, `push_to_user` 1467, `push_feed` 1478, `push_due` 1486, `push_note` 1519, `push_run` 1536 |
| 1564–1707 | premium listings | `premium_mode` 1568, `is_premium` 1573, `holds` 1579, `premium_shows` 1583, `photos_public` 1588, `photos_of` 1593, `social_url` 1602, `post_url` 1617, `extra_live` 1622, `extras_out` 1629, `stats_more` 1642, `premium_out` 1660, `claim_out` 1674, `space_of` 1699, `photo_live` 1704, `photo_file` 1707 |
| 1708–1836 | a manager's own fields | `manager_fields_mode` 1720, `claim_by_domain` 1722, `lf_time` 1727, `lf_day_names` 1732, `told_sum` 1740, `lf_apply` 1756, `repo_json` 1790, `lf_publish` 1796, `my_claims` 1832 |
| 1837–1871 | asking for a school that isn't covered yet | `school_ask_on` 1841, `tell_owner` 1866 |
| 1872–2058 | asks | `request_on` 1888, `request_rule` 1896, `request_serves` 1904, `request_home` 1910, `request_days` 1915, `request_answer_of` 1920, `request_view` 1926, `request_make` 1940, `requests_out` 1965, `requests_for_listing` 1974, `requests_tell` 1998, `requests_run` 2034 |
| 2059–2263 | emails to the people who run a listing | `listing_url` 2066, `listing_plain` 2067, `mgr_holders` 2069, `mgr_send` 2079, `mgr_prompt` 2092, `mgr_plural` 2113, `mgr_numbers` 2115, `mgr_run` 2129 |
| 2264–2325 | a new account | `owner_note_mode` 2271, `signup_note` 2278, `signup_named` 2290, `signup_catchup` 2297, `signup_digest` 2306 |
| 2326–2643 | the private queue (scaling plan, Phase 2) | `ops_repo` 2352, `queue_ctx` 2353, `queue_run` 2362, `queue_outcomes` 2378, `queue_apply` 2411, `review_after_outcome` 2453, `queue_settle_proposal` 2459, `queue_merges` 2466, `queue_tell` 2492, `queue_reply` 2511, `answer_copies_on` 2524, `answer_copy` 2525, `queue_missing_words` 2544, `queue_reply_parts` 2553 |
| 2644–2912 | the mailbox (scaling plan, Phase 5) | `people_mail` 2658, `outreach_mode` 2665, `mail_key` 2673, `mail_shared_key` 2675, `mail_auth` 2684, `mail_id_str` 2692, `mail_text_in` 2694, `mail_first_name` 2700, `mail_store` 2703, `mail_draft` 2757, `mail_after_outcome` 2774, `mail_answer` 2785, `mail_answer_text` 2794, `mail_beat` 2838, `mail_state` 2854, `outreach_copy` 2868 |
| 2913–3024 | reviews and what managers add (scaling plan, Phase 6) | `mod_cfg` 2919, `mod_private` 2920, `review_fresh_mode` 2923, `listing_names` 2928, `content_mode` 2931, `claim_code_on` 2938, `mask_email` 2944, `content_decisions` 2949, `content_apply` 2979, `content_publish` 3004 |
| 3025–3373 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 3033, `ap_github_ready` 3040, `summary_on` 3041, `owner_push` 3048, `publish_watch` 3061, `sum_plural` 3084, `sum_when` 3085, `owner_summary` 3087, `sign_in` 3254, `http_get` 3287, `google_email` 3300, `edit_key_state` 3325, `edit_key_out` 3360, `year_end` 3365 |
| 3374–5189 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 3379 |
| is everything working? | `GET health` 3396 |
| signing in | `POST login_start` 3406, `POST login_finish` 3435, `POST login_google` 3459, `POST email_start` 3470, `POST email_finish` 3497, `GET me` 3532, `GET school_ask` 3540, `POST school_ask` 3546, `POST logout` 3554, `POST logout_all` 3561, `POST set_name` 3569, `POST basics` 3580, `POST phone_save` 3601, `POST hood_save` 3609 |
| following and favorites | `GET marks` 3619, `POST follow` 3626 |
| asks (Phase 14, Part 1) | `POST request_add` 3640, `POST request_stop` 3646, `POST request_answer` 3655 |
| stopping from an email, with no sign-in | `GET stopped` 3674, `POST stop` 3686, `POST unmute` 3717, `POST follow_synced` 3726, `POST follow_clear` 3739, `POST fav` 3745, `POST listed` 3758 |
| co-parents | `POST coparent_invite` 3767, `POST coparent_resend` 3781, `POST coparent_cancel` 3790, `POST coparent_accept` 3796, `POST coparent_end` 3842, `POST delete_account` 3855 |
| directors | `GET claimed` 3868, `GET photo` 3885, `GET extras` 3909 |
| notifications | `GET push_key` 3918, `POST push_on` 3925, `POST push_off` 3943, `POST push_mode` 3953, `POST push_test` 3962, `POST push_run` 3974 |
| reviews (scaling plan, Phase 6) | `POST review_add` 4021, `GET review_check` 4067, `GET told_check` 4083, `GET photo_look` 4098 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 4119, `POST claim_code_finish` 4165 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 4205, `POST mail_out` 4215, `POST mail_sent` 4235, `POST outreach_copy` 4252, `POST ask` 4260, `POST extra_save` 4297, `POST extra_drop` 4379, `POST photo_add` 4388, `POST photo_drop` 4435, `GET claims` 4449, `POST mgr_mail` 4455, `POST claim_add` 4465, `POST claim_drop` 4517, `POST premium_ask` 4527, `POST space_set` 4552, `POST edit_add` 4568 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 4589 |
| a profile | `GET profile` 4660, `GET plan_keys` 4668 |
| the passport | `GET passport` 4695, `POST passport_save` 4699, `POST passport_reset` 4726, `POST school_save` 4745, `POST grades_save` 4755, `POST ages_save` 4768, `POST kids_save` 4782, `POST week_save` 4809, `POST week_delete` 4828, `POST summer_save` 4843, `POST summer_delete` 4853, `POST daysoff_save` 4860, `POST daysoff_delete` 4870, `POST share_one` 4878 |
| groups | `POST group_create` 4923, `POST group_peek` 4941, `POST group_join` 4954, `POST invite_add` 5000, `POST invite_remove` 5023, `POST kid_save` 5034, `POST sync` 5064, `POST kid_delete` 5092, `GET group` 5100, `POST member_decide` 5126, `POST group_leave` 5149, `POST group_code` 5160, `POST group_rename` 5169, `POST group_delete` 5179 |
