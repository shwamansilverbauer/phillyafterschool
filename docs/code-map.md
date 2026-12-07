# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (7584 lines)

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
| 1702–1930 | a program's page | `campOf` 1707, `partsOf` 1709, `runsStrip` 1711, `kindSection` 1712, `offDatesHtml` 1718, `spotItem` 1742, `spotlight` 1744, `programPage` 1753, `programsPage` 1909 |
| 1931–2020 | program types | `KIND_LIST` 1936, `ofKind` 1938, `typeCount` 1939, `liveTypes` 1940, `typeChips` 1941, `kindSections` 1944, `shapedAll` 1951, `typeSections` 1956, `pageNav` 1969, `typesPage` 1970, `typePage` 1980 |
| 2021–2046 | by day of the week | `byDayPage` 2023 |
| 2047–2055 | pages | `forSchool` 2048, `schoolChecked` 2051, `tally` 2052, `clock` 2053, `gradeSpan` 2054 |
| 2056–2106 | the school finder | `streetKey` 2058, `milesBetween` 2059, `finderData` 2064, `finderBox` 2078, `schoolsPage` 2086 |
| 2107–2569 | a page for each school that isn't covered yet | `uncoveredPath` 2116, `nearTo` 2117, `milesPill` 2118, `nearbyFor` 2119, `askPanel` 2131, `uncoveredSchoolPage` 2144, `uncoveredIndexed` 2201, `schoolRequestPage` 2204, `schoolRequestPhp` 2228, `schoolWeekSection` 2240, `schoolPage` 2276, `placeData` 2369, `placeInput` 2370, `offOption` 2373, `heroSearch` 2374, `homePage` 2399, `neighborhoodsPage` 2472, `neighborhoodPage` 2500 |
| 2570–3176 | terms of use | `termsPage` 2574, `privacyPage` 2670, `supportPage` 2829, `aboutPage` 2855, `suggestPage` 2928, `ideasPage` 3016, `ideasThanksPage` 3055, `thanksPage` 3061, `sendPhp` 3069, `fail` 3076, `field` 3082, `one_line` 3087 |
| 3177–3294 | contact | `contactPage` 3178, `contactThanksPage` 3228, `contactPhp` 3233, `fail` 3240, `field` 3246, `one_line` 3251 |
| 3295 | days off | — |
| 3296–3553 | a page for each day, or break, that school is closed | `fullDay` 3301, `monthDay` 3302, `dayOffPage` 3303, `daysOffBits` 3379, `offFacts` 3409, `headsUpBox` 3416, `dayCampsPage` 3420, `daysOffPage` 3462 |
| 3554–3606 | share groups (accounts, class codes) | `premiumMode` 3559, `REQUESTS` 3567, `REQUEST_RULES` 3574, `PM_PRICE` 3584, `PM_PAY` 3594 |
| 3607–3665 | what each planner looks like, for someone who hasn't signed in | `planExample` 3612 |
| 3666–3880 | the planners, for someone who hasn't signed in | `showIcon` 3687, `miniArt` 3709, `heroCta` 3711, `showExample` 3714, `planShow` 3813, `groupsAttrs` 3880 |
| 3881–3978 | directors | `baseDomain` 3887, `claimMode` 3889, `daysSince` 3912, `staleTold` 3913, `asksFor` 3914, `claimListings` 3918, `listingFields` 3925, `notPostedWords` 3934, `listingTools` 3935, `photoSlot` 3944, `premiumSlot` 3947, `spaceSlot` 3949, `askSlot` 3954, `askRowSlot` 3962, `claimedMark` 3969, `jumpNav` 3971, `accountHoods` 3973, `groupsScript` 3978 |
| 3979–4233 | small drawings for the account and managers pages, in the site's colors | `artWeek` 3983, `artChip` 3985, `artBox` 3986, `artKid` 3988, `artYearRibbon` 3991, `artPencil` 4001, `artListingKept` 4003, `artStar` 4039, `artBulb` 4040, `artPin` 4041, `artCloudQ` 4042, `artRow` 4044, `accountArt` 4047, `accountPage` 4129, `profilePage` 4214, `movedPage` 4226 |
| 4234–5402 | for the people who manage a program | `CLAIM_GETS` 4236, `CLAIM_GETS_ALL` 4237, `claimDemo` 4245, `directorsPage` 4285, `premiumPage` 4366, `claimWhyOptions` 4510, `claimWords` 4511, `editClaimsPhp` 4530, `tell` 4657, `groupsInfo` 4811, `joinPage` 4816, `groupPage` 4835, `groupsApiPhp` 4847, `queuePhp` 4861, `mailPhp` 4864, `contentPhp` 4867, `MODERATION` 4870, `emailHidden` 4885, `phpCopy` 4891, `boardPage` 4912, `rvNames` 5125, `reviewPage` 5126, `reviewPolicyPage` 5213, `reviewThanksPage` 5259, `reviewNoScriptPhp` 5271, `reviewPhp` 5281, `fail` 5293, `field` 5299, `one_line` 5304 |
| 5403–5485 | sending mail | `pas_mail_key` 5409, `pas_mail_via` 5417, `pas_mail_note` 5419, `pas_mail_state` 5432, `pas_mail_week` 5437, `pas_mail_kind` 5445, `pas_postmark` 5448, `pas_mail_via` 5477, `pas_mail_note` 5478, `pas_mail_state` 5479, `pas_mail_week` 5480, `pas_mail_kind` 5481, `pas_postmark` 5482, `mailerPhp` 5484 |
| 5486–5937 | edit mode | `editAuthPhp` 5495, `edit_key` 5499, `edit_db` 5515, `edit_account` 5537, `edit_admin` 5560, `edit_editor` 5568, `edit_signed_in` 5585, `editSignInPage` 5591, `editIndexPhp` 5605, `editStatsPhp` 5627, `editRequestsPhp` 5766, `editEmailsPage` 5841, `editEmailsPhp` 5852, `editPage` 5861, `editPhp` 5922, `ghPhp` 5936 |
| 5938–6012 | the research runs' queue | `editQueuePhp` 5939 |
| 6013–6040 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 6019, `editAutopilotPage` 6020, `editNeedsPhp` 6038, `editAutopilotPhp` 6039 |
| 6041–6066 | summer camps | `OUTSIDE_AREA` 6062, `campAreas` 6063, `vouchLine` 6065, `seasonPill` 6066 |
| 6067–6133 | summer schedule | `lowCost` 6081, `utcDay` 6089, `plusDays` 6090, `mondayOf` 6091, `campWeeks` 6092, `summerPlan` 6119 |
| 6134–6139 | my kids' calendar | — |
| 6140–6556 | Kids' Playground | `mapHood` 6162, `HOOD_AREA` 6222, `mapArea` 6234, `mapAreas` 6235, `surpriseHoods` 6252, `kidsStar` 6289, `kidsDot` 6290, `kidsIcon` 6381, `bingoCard` 6390, `actHits` 6447, `kidsData` 6461, `kidsDataV` 6494, `kidsShowcase` 6499, `kidsHow` 6527, `kidsPage` 6538 |
| 6557–6675 | Account Features | `FEATS` 6561, `featArt` 6564, `featPage` 6596 |
| 6676–7088 | the planners in one place | `schedulesPage` 6678, `todoPage` 6746, `calendarPage` 6785, `summerSchedulePage` 6917, `summerWeeksPage` 7037 |
| 7089–7287 | a page per summer camp | `campPath` 7091, `campLink` 7093, `campAsListing` 7095, `campAges` 7096, `campPrice` 7097, `campHoursShort` 7098, `campWeeksShort` 7099, `summerBlock` 7103, `campPage` 7136, `campMovedPage` 7195, `summerCampsPage` 7209, `freeCampsPage` 7255 |
| 7288–7323 | weekend classes | `weekendAreas` 7293, `weekendByArea` 7294, `weekendRow` 7295, `weekendPage` 7300 |
| 7324–7413 | all programs | `allProgramsPage` 7329, `notFoundPage` 7407 |
| 7414–7584 | write | `write` 7416 |

## src/server/groups-api.php (5157 lines)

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
| 1869–2055 | asks | `request_on` 1885, `request_rule` 1893, `request_serves` 1901, `request_home` 1907, `request_days` 1912, `request_answer_of` 1917, `request_view` 1923, `request_make` 1937, `requests_out` 1962, `requests_for_listing` 1971, `requests_tell` 1995, `requests_run` 2031 |
| 2056–2260 | emails to the people who run a listing | `listing_url` 2063, `listing_plain` 2064, `mgr_holders` 2066, `mgr_send` 2076, `mgr_prompt` 2089, `mgr_plural` 2110, `mgr_numbers` 2112, `mgr_run` 2126 |
| 2261–2322 | a new account | `owner_note_mode` 2268, `signup_note` 2275, `signup_named` 2287, `signup_catchup` 2294, `signup_digest` 2303 |
| 2323–2640 | the private queue (scaling plan, Phase 2) | `ops_repo` 2349, `queue_ctx` 2350, `queue_run` 2359, `queue_outcomes` 2375, `queue_apply` 2408, `review_after_outcome` 2450, `queue_settle_proposal` 2456, `queue_merges` 2463, `queue_tell` 2489, `queue_reply` 2508, `answer_copies_on` 2521, `answer_copy` 2522, `queue_missing_words` 2541, `queue_reply_parts` 2550 |
| 2641–2909 | the mailbox (scaling plan, Phase 5) | `people_mail` 2655, `outreach_mode` 2662, `mail_key` 2670, `mail_shared_key` 2672, `mail_auth` 2681, `mail_id_str` 2689, `mail_text_in` 2691, `mail_first_name` 2697, `mail_store` 2700, `mail_draft` 2754, `mail_after_outcome` 2771, `mail_answer` 2782, `mail_answer_text` 2791, `mail_beat` 2835, `mail_state` 2851, `outreach_copy` 2865 |
| 2910–3021 | reviews and what managers add (scaling plan, Phase 6) | `mod_cfg` 2916, `mod_private` 2917, `review_fresh_mode` 2920, `listing_names` 2925, `content_mode` 2928, `claim_code_on` 2935, `mask_email` 2941, `content_decisions` 2946, `content_apply` 2976, `content_publish` 3001 |
| 3022–3370 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 3030, `ap_github_ready` 3037, `summary_on` 3038, `owner_push` 3045, `publish_watch` 3058, `sum_plural` 3081, `sum_when` 3082, `owner_summary` 3084, `sign_in` 3251, `http_get` 3284, `google_email` 3297, `edit_key_state` 3322, `edit_key_out` 3357, `year_end` 3362 |
| 3371–5157 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 3376 |
| is everything working? | `GET health` 3393 |
| signing in | `POST login_start` 3403, `POST login_finish` 3432, `POST login_google` 3456, `POST email_start` 3467, `POST email_finish` 3494, `GET me` 3529, `GET school_ask` 3537, `POST school_ask` 3543, `POST logout` 3551, `POST logout_all` 3558, `POST set_name` 3566, `POST basics` 3577, `POST phone_save` 3598, `POST hood_save` 3606 |
| following and favorites | `GET marks` 3616, `POST follow` 3623 |
| asks (Phase 14, Part 1) | `POST request_add` 3637, `POST request_stop` 3643, `POST request_answer` 3652 |
| stopping from an email, with no sign-in | `GET stopped` 3671, `POST stop` 3683, `POST unmute` 3714, `POST follow_synced` 3723, `POST follow_clear` 3736, `POST fav` 3742, `POST listed` 3755 |
| co-parents | `POST coparent_invite` 3764, `POST coparent_resend` 3778, `POST coparent_cancel` 3787, `POST coparent_accept` 3793, `POST coparent_end` 3839, `POST delete_account` 3852 |
| directors | `GET claimed` 3865, `GET photo` 3882, `GET extras` 3906 |
| notifications | `GET push_key` 3915, `POST push_on` 3922, `POST push_off` 3940, `POST push_mode` 3950, `POST push_test` 3959, `POST push_run` 3971 |
| reviews (scaling plan, Phase 6) | `POST review_add` 4018, `GET review_check` 4064, `GET told_check` 4080, `GET photo_look` 4095 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 4116, `POST claim_code_finish` 4162 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 4202, `POST mail_out` 4212, `POST mail_sent` 4232, `POST outreach_copy` 4249, `POST ask` 4257, `POST extra_save` 4294, `POST extra_drop` 4376, `POST photo_add` 4385, `POST photo_drop` 4432, `GET claims` 4446, `POST mgr_mail` 4452, `POST claim_add` 4462, `POST claim_drop` 4514, `POST premium_ask` 4524, `POST space_set` 4549, `POST edit_add` 4565 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 4586 |
| a profile | `GET profile` 4657 |
| the passport | `GET passport` 4663, `POST passport_save` 4667, `POST passport_reset` 4694, `POST school_save` 4713, `POST grades_save` 4723, `POST ages_save` 4736, `POST kids_save` 4750, `POST week_save` 4777, `POST week_delete` 4796, `POST summer_save` 4811, `POST summer_delete` 4821, `POST daysoff_save` 4828, `POST daysoff_delete` 4838, `POST share_one` 4846 |
| groups | `POST group_create` 4891, `POST group_peek` 4909, `POST group_join` 4922, `POST invite_add` 4968, `POST invite_remove` 4991, `POST kid_save` 5002, `POST sync` 5032, `POST kid_delete` 5060, `GET group` 5068, `POST member_decide` 5094, `POST group_leave` 5117, `POST group_code` 5128, `POST group_rename` 5137, `POST group_delete` 5147 |
