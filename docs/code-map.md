# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (7572 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–82 | (top of the file) | `readJson` 13, `ageStep` 30, `gradesToAges` 32, `agesBetween` 33, `notPosted` 47, `typeIcon` 81 |
| 83–141 | site copy | `copyId` 89, `isRemoved` 93, `T` 94, `copyNow` 107, `emailCopy` 112, `dropEmpty` 125, `stamp` 133, `sharePagePath` 137, `sharePageStamp` 139 |
| 142–163 | helpers | `esc` 143, `link` 144, `expandGrades` 150, `longDate` 157, `checkedOn` 160, `checkedLine` 161, `telHref` 162 |
| 164–176 | validation | `isUrl` 176 |
| 177–541 | links out to programs | `outUrl` 185, `bareHost` 193, `ownHosts` 195, `howToRead` 281, `flat` 283, `namesSchool` 284, `checkList` 287, `isIso` 379, `okDays` 380, `reachMiles` 459, `CAMP_GUIDES` 464, `guideOf` 465 |
| 542–871 | page shell | `correctionHref` 557, `dayScene` 562, `weekendScene` 593, `summerScene` 626, `street` 652, `getAppDialog` 691, `layout` 715 |
| 872–877 | calendar files for registration dates | — |
| 878–950 | ↳ days of the week, and days off | `daysText` 879, `daysLine` 880, `pickyDays` 881, `isoAdd` 882, `weekday` 883, `dayDate` 884, `closedDays` 886, `schoolOff` 894, `schoolLastDay` 895, `campsOn` 898, `nextOff` 907, `ordinal` 914, `ordDate` 915, `offSpan` 916, `lowerSeason` 917, `offAsk` 918, `nextOffBar` 919, `ymd` 922, `nextDay` 923, `shortDate` 924, `upcomingDates` 925, `calTitle` 926, `calDetails` 927, `gcalUrl` 928, `icsFile` 932 |
| 951–962 | reviews | `stars` 952, `allReviewsFor` 953, `reviewsFor` 954, `kidReviewsFor` 955, `gradeWord` 956, `kidBy` 958, `monthYear` 959, `schoolShort` 960 |
| 963–999 | pieces shared by the program card and the program page | `gradeText` 964, `gradeStrip` 965, `phoneLink` 970, `contactHtml` 971, `registerText` 972, `datesHtml` 980, `average` 981, `reviewItems` 982, `reviewsBlock` 984, `sourceLinks` 992, `programPath` 993, `fullName` 995 |
| 1000–1036 | neighborhoods | `hoodSlug` 1003, `dayLabel` 1005, `daySlug` 1006, `dayPath` 1007, `schoolHoods` 1008, `programHoods` 1009, `hoods` 1011, `hoodPath` 1018, `hoodLinks` 1019, `plural` 1020, `schoolRow` 1023, `haystack` 1033 |
| 1037–1154 | where things are | `coordsOf` 1043, `milesApart` 1050, `placesOf` 1053, `NEAR_HOODS` 1063, `milesFrom` 1107, `milesText` 1108, `kindsOf` 1109, `saysHelp` 1114, `offersHelp` 1115, `costKinds` 1116, `freeOnlyFor` 1120, `schoolRun` 1123, `campOnly` 1128, `clubGrades` 1130, `clubsOfType` 1131, `clubDays` 1133, `clubBrief` 1134, `clubsByType` 1135, `itemAttrs` 1137, `typeTags` 1138, `mini` 1141, `servedLines` 1143, `programRow` 1147 |
| 1155–1322 | one row for every list | `offBreaks` 1163, `campAgeList` 1169, `shapeFor` 1170, `listRow` 1174, `heroGo` 1207, `planLine` 1210, `nearRow` 1221, `nearMap` 1222, `sortedSchools` 1231, `focusOn` 1232, `schoolSelect` 1233, `focusCard` 1234, `filterBar` 1259, `bulb` 1320, `noMatch` 1321 |
| 1323–1357 | program card | `card` 1324 |
| 1358–1360 | a page per program | `listNames` 1359 |
| 1361–1372 | dates by email | `longDay` 1370, `sendOn` 1372 |
| 1373–1398 | ↳ this week at a school | `weekMonday` 1377, `schoolWeek` 1379, `weekLabel` 1395, `thisMonday` 1397 |
| 1399–1701 | ↳ when did each date reach the site? | `phillyDay` 1405, `firstSeen` 1406, `postedOn` 1429, `dayAfter` 1430, `signupItems` 1434, `noteDays` 1446, `mailUrl` 1448, `mailLink` 1450, `leadPart` 1464, `lateAlertItems` 1510, `alertsFeed` 1540, `alertsBox` 1551, `followBox` 1587, `datesBox` 1611, `stopPage` 1614, `alertsPage` 1626, `servedBy` 1650, `servedSummary` 1652, `servedPills` 1661, `programAddress` 1665, `firstFit` 1675, `programTitle` 1676, `fold` 1697 |
| 1702–1929 | a program's page | `campOf` 1707, `partsOf` 1709, `runsStrip` 1711, `kindSection` 1712, `offDatesHtml` 1718, `spotItem` 1742, `spotlight` 1744, `programPage` 1753, `programsPage` 1909 |
| 1930–2018 | program types | `KIND_LIST` 1935, `ofKind` 1937, `typeCount` 1938, `liveTypes` 1939, `typeChips` 1940, `kindSections` 1943, `shapedAll` 1950, `typeSections` 1954, `pageNav` 1967, `typesPage` 1968, `typePage` 1978 |
| 2019–2044 | by day of the week | `byDayPage` 2021 |
| 2045–2053 | pages | `forSchool` 2046, `schoolChecked` 2049, `tally` 2050, `clock` 2051, `gradeSpan` 2052 |
| 2054–2104 | the school finder | `streetKey` 2056, `milesBetween` 2057, `finderData` 2062, `finderBox` 2076, `schoolsPage` 2084 |
| 2105–2567 | a page for each school that isn't covered yet | `uncoveredPath` 2114, `nearTo` 2115, `milesPill` 2116, `nearbyFor` 2117, `askPanel` 2129, `uncoveredSchoolPage` 2142, `uncoveredIndexed` 2199, `schoolRequestPage` 2202, `schoolRequestPhp` 2226, `schoolWeekSection` 2238, `schoolPage` 2274, `placeData` 2367, `placeInput` 2368, `offOption` 2371, `heroSearch` 2372, `homePage` 2397, `neighborhoodsPage` 2470, `neighborhoodPage` 2498 |
| 2568–3174 | terms of use | `termsPage` 2572, `privacyPage` 2668, `supportPage` 2827, `aboutPage` 2853, `suggestPage` 2926, `ideasPage` 3014, `ideasThanksPage` 3053, `thanksPage` 3059, `sendPhp` 3067, `fail` 3074, `field` 3080, `one_line` 3085 |
| 3175–3292 | contact | `contactPage` 3176, `contactThanksPage` 3226, `contactPhp` 3231, `fail` 3238, `field` 3244, `one_line` 3249 |
| 3293 | days off | — |
| 3294–3551 | a page for each day, or break, that school is closed | `fullDay` 3299, `monthDay` 3300, `dayOffPage` 3301, `daysOffBits` 3377, `offFacts` 3407, `headsUpBox` 3414, `dayCampsPage` 3418, `daysOffPage` 3460 |
| 3552–3604 | share groups (accounts, class codes) | `premiumMode` 3557, `REQUESTS` 3565, `REQUEST_RULES` 3572, `PM_PRICE` 3582, `PM_PAY` 3592 |
| 3605–3663 | what each planner looks like, for someone who hasn't signed in | `planExample` 3610 |
| 3664–3878 | the planners, for someone who hasn't signed in | `showIcon` 3685, `miniArt` 3707, `heroCta` 3709, `showExample` 3712, `planShow` 3811, `groupsAttrs` 3878 |
| 3879–3966 | directors | `baseDomain` 3885, `claimMode` 3887, `daysSince` 3910, `staleTold` 3911, `asksFor` 3912, `claimListings` 3916, `listingFields` 3923, `notPostedWords` 3932, `listingTools` 3933, `photoSlot` 3942, `premiumSlot` 3945, `spaceSlot` 3947, `askSlot` 3952, `claimedMark` 3957, `jumpNav` 3959, `accountHoods` 3961, `groupsScript` 3966 |
| 3967–4221 | small drawings for the account and managers pages, in the site's colors | `artWeek` 3971, `artChip` 3973, `artBox` 3974, `artKid` 3976, `artYearRibbon` 3979, `artPencil` 3989, `artListingKept` 3991, `artStar` 4027, `artBulb` 4028, `artPin` 4029, `artCloudQ` 4030, `artRow` 4032, `accountArt` 4035, `accountPage` 4117, `profilePage` 4202, `movedPage` 4214 |
| 4222–5390 | for the people who manage a program | `CLAIM_GETS` 4224, `CLAIM_GETS_ALL` 4225, `claimDemo` 4233, `directorsPage` 4273, `premiumPage` 4354, `claimWhyOptions` 4498, `claimWords` 4499, `editClaimsPhp` 4518, `tell` 4645, `groupsInfo` 4799, `joinPage` 4804, `groupPage` 4823, `groupsApiPhp` 4835, `queuePhp` 4849, `mailPhp` 4852, `contentPhp` 4855, `MODERATION` 4858, `emailHidden` 4873, `phpCopy` 4879, `boardPage` 4900, `rvNames` 5113, `reviewPage` 5114, `reviewPolicyPage` 5201, `reviewThanksPage` 5247, `reviewNoScriptPhp` 5259, `reviewPhp` 5269, `fail` 5281, `field` 5287, `one_line` 5292 |
| 5391–5473 | sending mail | `pas_mail_key` 5397, `pas_mail_via` 5405, `pas_mail_note` 5407, `pas_mail_state` 5420, `pas_mail_week` 5425, `pas_mail_kind` 5433, `pas_postmark` 5436, `pas_mail_via` 5465, `pas_mail_note` 5466, `pas_mail_state` 5467, `pas_mail_week` 5468, `pas_mail_kind` 5469, `pas_postmark` 5470, `mailerPhp` 5472 |
| 5474–5925 | edit mode | `editAuthPhp` 5483, `edit_key` 5487, `edit_db` 5503, `edit_account` 5525, `edit_admin` 5548, `edit_editor` 5556, `edit_signed_in` 5573, `editSignInPage` 5579, `editIndexPhp` 5593, `editStatsPhp` 5615, `editRequestsPhp` 5754, `editEmailsPage` 5829, `editEmailsPhp` 5840, `editPage` 5849, `editPhp` 5910, `ghPhp` 5924 |
| 5926–6000 | the research runs' queue | `editQueuePhp` 5927 |
| 6001–6028 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 6007, `editAutopilotPage` 6008, `editNeedsPhp` 6026, `editAutopilotPhp` 6027 |
| 6029–6054 | summer camps | `OUTSIDE_AREA` 6050, `campAreas` 6051, `vouchLine` 6053, `seasonPill` 6054 |
| 6055–6121 | summer schedule | `lowCost` 6069, `utcDay` 6077, `plusDays` 6078, `mondayOf` 6079, `campWeeks` 6080, `summerPlan` 6107 |
| 6122–6127 | my kids' calendar | — |
| 6128–6544 | Kids' Playground | `mapHood` 6150, `HOOD_AREA` 6210, `mapArea` 6222, `mapAreas` 6223, `surpriseHoods` 6240, `kidsStar` 6277, `kidsDot` 6278, `kidsIcon` 6369, `bingoCard` 6378, `actHits` 6435, `kidsData` 6449, `kidsDataV` 6482, `kidsShowcase` 6487, `kidsHow` 6515, `kidsPage` 6526 |
| 6545–6663 | Account Features | `FEATS` 6549, `featArt` 6552, `featPage` 6584 |
| 6664–7076 | the planners in one place | `schedulesPage` 6666, `todoPage` 6734, `calendarPage` 6773, `summerSchedulePage` 6905, `summerWeeksPage` 7025 |
| 7077–7275 | a page per summer camp | `campPath` 7079, `campLink` 7081, `campAsListing` 7083, `campAges` 7084, `campPrice` 7085, `campHoursShort` 7086, `campWeeksShort` 7087, `summerBlock` 7091, `campPage` 7124, `campMovedPage` 7183, `summerCampsPage` 7197, `freeCampsPage` 7243 |
| 7276–7311 | weekend classes | `weekendAreas` 7281, `weekendByArea` 7282, `weekendRow` 7283, `weekendPage` 7288 |
| 7312–7401 | all programs | `allProgramsPage` 7317, `notFoundPage` 7395 |
| 7402–7572 | write | `write` 7404 |

## src/server/groups-api.php (5158 lines)

The accounts API. `build.mjs` writes it into the site as `groups/api.php`, with its settings filled in. Functions
first, then the 95 routes, which live in one `switch` on the method and action.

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
| 1374–1560 | notifications on a phone or computer (web push) | `meta_get` 1379, `meta_set` 1380, `b64u_dec` 1381, `ec_point` 1385, `vapid` 1389, `push_endpoint_ok` 1409, `push_state` 1419, `push_send` 1425, `push_to_user` 1467, `push_feed` 1478, `push_due` 1486, `push_note` 1519, `push_run` 1533 |
| 1561–1704 | premium listings | `premium_mode` 1565, `is_premium` 1570, `holds` 1576, `premium_shows` 1580, `photos_public` 1585, `photos_of` 1590, `social_url` 1599, `post_url` 1614, `extra_live` 1619, `extras_out` 1626, `stats_more` 1639, `premium_out` 1657, `claim_out` 1671, `space_of` 1696, `photo_live` 1701, `photo_file` 1704 |
| 1705–1833 | a manager's own fields | `manager_fields_mode` 1717, `claim_by_domain` 1719, `lf_time` 1724, `lf_day_names` 1729, `told_sum` 1737, `lf_apply` 1753, `repo_json` 1787, `lf_publish` 1793, `my_claims` 1829 |
| 1834–1868 | asking for a school that isn't covered yet | `school_ask_on` 1838, `tell_owner` 1863 |
| 1869–2056 | asks | `request_on` 1885, `request_rule` 1893, `request_serves` 1901, `request_home` 1907, `request_days` 1912, `request_answer_of` 1917, `request_view` 1923, `request_make` 1937, `requests_out` 1962, `requests_for_listing` 1970, `requests_tell` 1996, `requests_run` 2032 |
| 2057–2261 | emails to the people who run a listing | `listing_url` 2064, `listing_plain` 2065, `mgr_holders` 2067, `mgr_send` 2077, `mgr_prompt` 2090, `mgr_plural` 2111, `mgr_numbers` 2113, `mgr_run` 2127 |
| 2262–2323 | a new account | `owner_note_mode` 2269, `signup_note` 2276, `signup_named` 2288, `signup_catchup` 2295, `signup_digest` 2304 |
| 2324–2641 | the private queue (scaling plan, Phase 2) | `ops_repo` 2350, `queue_ctx` 2351, `queue_run` 2360, `queue_outcomes` 2376, `queue_apply` 2409, `review_after_outcome` 2451, `queue_settle_proposal` 2457, `queue_merges` 2464, `queue_tell` 2490, `queue_reply` 2509, `answer_copies_on` 2522, `answer_copy` 2523, `queue_missing_words` 2542, `queue_reply_parts` 2551 |
| 2642–2910 | the mailbox (scaling plan, Phase 5) | `people_mail` 2656, `outreach_mode` 2663, `mail_key` 2671, `mail_shared_key` 2673, `mail_auth` 2682, `mail_id_str` 2690, `mail_text_in` 2692, `mail_first_name` 2698, `mail_store` 2701, `mail_draft` 2755, `mail_after_outcome` 2772, `mail_answer` 2783, `mail_answer_text` 2792, `mail_beat` 2836, `mail_state` 2852, `outreach_copy` 2866 |
| 2911–3022 | reviews and what managers add (scaling plan, Phase 6) | `mod_cfg` 2917, `mod_private` 2918, `review_fresh_mode` 2921, `listing_names` 2926, `content_mode` 2929, `claim_code_on` 2936, `mask_email` 2942, `content_decisions` 2947, `content_apply` 2977, `content_publish` 3002 |
| 3023–3371 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 3031, `ap_github_ready` 3038, `summary_on` 3039, `owner_push` 3046, `publish_watch` 3059, `sum_plural` 3082, `sum_when` 3083, `owner_summary` 3085, `sign_in` 3252, `http_get` 3285, `google_email` 3298, `edit_key_state` 3323, `edit_key_out` 3358, `year_end` 3363 |
| 3372–5158 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 3377 |
| is everything working? | `GET health` 3394 |
| signing in | `POST login_start` 3404, `POST login_finish` 3433, `POST login_google` 3457, `POST email_start` 3468, `POST email_finish` 3495, `GET me` 3530, `GET school_ask` 3538, `POST school_ask` 3544, `POST logout` 3552, `POST logout_all` 3559, `POST set_name` 3567, `POST basics` 3578, `POST phone_save` 3599, `POST hood_save` 3607 |
| following and favorites | `GET marks` 3617, `POST follow` 3624 |
| asks (Phase 14, Part 1) | `POST request_add` 3638, `POST request_stop` 3644, `POST request_answer` 3653 |
| stopping from an email, with no sign-in | `GET stopped` 3672, `POST stop` 3684, `POST unmute` 3715, `POST follow_synced` 3724, `POST follow_clear` 3737, `POST fav` 3743, `POST listed` 3756 |
| co-parents | `POST coparent_invite` 3765, `POST coparent_resend` 3779, `POST coparent_cancel` 3788, `POST coparent_accept` 3794, `POST coparent_end` 3840, `POST delete_account` 3853 |
| directors | `GET claimed` 3866, `GET photo` 3883, `GET extras` 3907 |
| notifications | `GET push_key` 3916, `POST push_on` 3923, `POST push_off` 3941, `POST push_mode` 3951, `POST push_test` 3960, `POST push_run` 3972 |
| reviews (scaling plan, Phase 6) | `POST review_add` 4019, `GET review_check` 4065, `GET told_check` 4081, `GET photo_look` 4096 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 4117, `POST claim_code_finish` 4163 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 4203, `POST mail_out` 4213, `POST mail_sent` 4233, `POST outreach_copy` 4250, `POST ask` 4258, `POST extra_save` 4295, `POST extra_drop` 4377, `POST photo_add` 4386, `POST photo_drop` 4433, `GET claims` 4447, `POST mgr_mail` 4453, `POST claim_add` 4463, `POST claim_drop` 4515, `POST premium_ask` 4525, `POST space_set` 4550, `POST edit_add` 4566 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 4587 |
| a profile | `GET profile` 4658 |
| the passport | `GET passport` 4664, `POST passport_save` 4668, `POST passport_reset` 4695, `POST school_save` 4714, `POST grades_save` 4724, `POST ages_save` 4737, `POST kids_save` 4751, `POST week_save` 4778, `POST week_delete` 4797, `POST summer_save` 4812, `POST summer_delete` 4822, `POST daysoff_save` 4829, `POST daysoff_delete` 4839, `POST share_one` 4847 |
| groups | `POST group_create` 4892, `POST group_peek` 4910, `POST group_join` 4923, `POST invite_add` 4969, `POST invite_remove` 4992, `POST kid_save` 5003, `POST sync` 5033, `POST kid_delete` 5061, `GET group` 5069, `POST member_decide` 5095, `POST group_leave` 5118, `POST group_code` 5129, `POST group_rename` 5138, `POST group_delete` 5148 |
