# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (7742 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–14 | (top of the file) | `readJson` 13 |
| 15–117 | switches | `switchOn` 49, `ageStep` 65, `gradesToAges` 67, `agesBetween` 68, `notPosted` 82, `typeIcon` 116 |
| 118–176 | site copy | `copyId` 124, `isRemoved` 128, `T` 129, `copyNow` 142, `emailCopy` 147, `dropEmpty` 160, `stamp` 168, `sharePagePath` 172, `sharePageStamp` 174 |
| 177–198 | helpers | `esc` 178, `link` 179, `expandGrades` 185, `longDate` 192, `checkedOn` 195, `checkedLine` 196, `telHref` 197 |
| 199–211 | validation | `isUrl` 211 |
| 212–586 | links out to programs | `outUrl` 220, `bareHost` 228, `ownHosts` 230, `howToRead` 316, `flat` 318, `namesSchool` 319, `checkList` 322, `isIso` 414, `okDays` 415, `kindError` 464, `reachMiles` 503, `CAMP_GUIDES` 508, `guideOf` 509 |
| 587–917 | page shell | `correctionHref` 602, `dayScene` 607, `weekendScene` 638, `summerScene` 671, `street` 697, `getAppDialog` 736, `layout` 760 |
| 918–923 | calendar files for registration dates | — |
| 924–1001 | ↳ days of the week, and days off | `daysText` 925, `daysLine` 926, `pickyDays` 927, `isoAdd` 928, `weekday` 929, `dayDate` 930, `closedDays` 932, `schoolOff` 940, `schoolLastDay` 941, `campsOn` 944, `nextOff` 953, `ordinal` 960, `ordDate` 961, `offSpan` 962, `lowerSeason` 963, `offAsk` 964, `nextOffBar` 965, `ymd` 968, `nextDay` 969, `shortDate` 970, `upcomingDates` 971, `dateKind` 974, `kindTag` 976, `calTitle` 977, `calDetails` 978, `gcalUrl` 979, `icsFile` 983 |
| 1002–1013 | reviews | `stars` 1003, `allReviewsFor` 1004, `reviewsFor` 1005, `kidReviewsFor` 1006, `gradeWord` 1007, `kidBy` 1009, `monthYear` 1010, `schoolShort` 1011 |
| 1014–1050 | pieces shared by the program card and the program page | `gradeText` 1015, `gradeStrip` 1016, `phoneLink` 1021, `contactHtml` 1022, `registerText` 1023, `datesHtml` 1031, `average` 1032, `reviewItems` 1033, `reviewsBlock` 1035, `sourceLinks` 1043, `programPath` 1044, `fullName` 1046 |
| 1051–1087 | neighborhoods | `hoodSlug` 1054, `dayLabel` 1056, `daySlug` 1057, `dayPath` 1058, `schoolHoods` 1059, `programHoods` 1060, `hoods` 1062, `hoodPath` 1069, `hoodLinks` 1070, `plural` 1071, `schoolRow` 1074, `haystack` 1084 |
| 1088–1205 | where things are | `coordsOf` 1094, `milesApart` 1101, `placesOf` 1104, `NEAR_HOODS` 1114, `milesFrom` 1158, `milesText` 1159, `kindsOf` 1160, `saysHelp` 1165, `offersHelp` 1166, `costKinds` 1167, `freeOnlyFor` 1171, `schoolRun` 1174, `campOnly` 1179, `clubGrades` 1181, `clubsOfType` 1182, `clubDays` 1184, `clubBrief` 1185, `clubsByType` 1186, `itemAttrs` 1188, `typeTags` 1189, `mini` 1192, `servedLines` 1194, `programRow` 1198 |
| 1206–1374 | one row for every list | `offBreaks` 1214, `campAgeList` 1220, `shapeFor` 1221, `listRow` 1225, `heroGo` 1258, `planLine` 1261, `nearRow` 1272, `nearMap` 1273, `sortedSchools` 1282, `focusOn` 1283, `schoolSelect` 1284, `focusCard` 1285, `filterBar` 1311, `bulb` 1372, `noMatch` 1373 |
| 1375–1409 | program card | `card` 1376 |
| 1410–1412 | a page per program | `listNames` 1411 |
| 1413–1424 | dates by email | `longDay` 1422, `sendOn` 1424 |
| 1425–1452 | ↳ this week at a school | `weekMonday` 1429, `schoolWeek` 1433, `weekLabel` 1449, `thisMonday` 1451 |
| 1453–1764 | ↳ when did each date reach the site? | `phillyDay` 1459, `firstSeen` 1460, `postedOn` 1483, `dayAfter` 1484, `signupItems` 1495, `noteDays` 1509, `mailUrl` 1511, `mailLink` 1513, `leadPart` 1527, `lateAlertItems` 1573, `alertsFeed` 1603, `alertsBox` 1614, `followBox` 1650, `datesBox` 1674, `stopPage` 1677, `alertsPage` 1689, `servedBy` 1713, `servedSummary` 1715, `servedPills` 1724, `programAddress` 1728, `firstFit` 1738, `programTitle` 1739, `fold` 1760 |
| 1765–1993 | a program's page | `campOf` 1770, `partsOf` 1772, `runsStrip` 1774, `kindSection` 1775, `offDatesHtml` 1781, `spotItem` 1805, `spotlight` 1807, `programPage` 1816, `programsPage` 1972 |
| 1994–2083 | program types | `KIND_LIST` 1999, `ofKind` 2001, `typeCount` 2002, `liveTypes` 2003, `typeChips` 2004, `kindSections` 2007, `shapedAll` 2014, `typeSections` 2019, `pageNav` 2032, `typesPage` 2033, `typePage` 2043 |
| 2084–2109 | by day of the week | `byDayPage` 2086 |
| 2110–2118 | pages | `forSchool` 2111, `schoolChecked` 2114, `tally` 2115, `clock` 2116, `gradeSpan` 2117 |
| 2119–2169 | the school finder | `streetKey` 2121, `milesBetween` 2122, `finderData` 2127, `finderBox` 2141, `schoolsPage` 2149 |
| 2170–2634 | a page for each school that isn't covered yet | `uncoveredPath` 2179, `nearTo` 2180, `milesPill` 2181, `nearbyFor` 2182, `askPanel` 2194, `uncoveredSchoolPage` 2207, `uncoveredIndexed` 2264, `schoolRequestPage` 2267, `schoolRequestPhp` 2291, `schoolWeekSection` 2303, `schoolPage` 2339, `placeData` 2432, `placeInput` 2433, `offOption` 2436, `heroSearch` 2437, `homePage` 2462, `neighborhoodsPage` 2537, `neighborhoodPage` 2565 |
| 2635–3241 | terms of use | `termsPage` 2639, `privacyPage` 2735, `supportPage` 2894, `aboutPage` 2920, `suggestPage` 2993, `ideasPage` 3081, `ideasThanksPage` 3120, `thanksPage` 3126, `sendPhp` 3134, `fail` 3141, `field` 3147, `one_line` 3152 |
| 3242–3359 | contact | `contactPage` 3243, `contactThanksPage` 3293, `contactPhp` 3298, `fail` 3305, `field` 3311, `one_line` 3316 |
| 3360 | days off | — |
| 3361–3618 | a page for each day, or break, that school is closed | `fullDay` 3366, `monthDay` 3367, `dayOffPage` 3368, `daysOffBits` 3444, `offFacts` 3474, `headsUpBox` 3481, `dayCampsPage` 3485, `daysOffPage` 3527 |
| 3619–3671 | share groups (accounts, class codes) | `premiumMode` 3624, `REQUESTS` 3632, `REQUEST_RULES` 3639, `PM_PRICE` 3649, `PM_PAY` 3659 |
| 3672–3730 | what each planner looks like, for someone who hasn't signed in | `planExample` 3677 |
| 3731–3945 | the planners, for someone who hasn't signed in | `showIcon` 3752, `miniArt` 3774, `heroCta` 3776, `showExample` 3779, `planShow` 3878, `groupsAttrs` 3945 |
| 3946–4043 | directors | `baseDomain` 3952, `claimMode` 3954, `daysSince` 3977, `staleTold` 3978, `asksFor` 3979, `claimListings` 3983, `listingFields` 3990, `notPostedWords` 3999, `listingTools` 4000, `photoSlot` 4009, `premiumSlot` 4012, `spaceSlot` 4014, `askSlot` 4019, `askRowSlot` 4027, `claimedMark` 4034, `jumpNav` 4036, `accountHoods` 4038, `groupsScript` 4043 |
| 4044–4298 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4048, `artChip` 4050, `artBox` 4051, `artKid` 4053, `artYearRibbon` 4056, `artPencil` 4066, `artListingKept` 4068, `artStar` 4104, `artBulb` 4105, `artPin` 4106, `artCloudQ` 4107, `artRow` 4109, `accountArt` 4112, `accountPage` 4194, `profilePage` 4279, `movedPage` 4291 |
| 4299–5467 | for the people who manage a program | `CLAIM_GETS` 4301, `CLAIM_GETS_ALL` 4302, `claimDemo` 4310, `directorsPage` 4350, `premiumPage` 4431, `claimWhyOptions` 4575, `claimWords` 4576, `editClaimsPhp` 4595, `tell` 4722, `groupsInfo` 4876, `joinPage` 4881, `groupPage` 4900, `groupsApiPhp` 4912, `queuePhp` 4926, `mailPhp` 4929, `contentPhp` 4932, `MODERATION` 4935, `emailHidden` 4950, `phpCopy` 4956, `boardPage` 4977, `rvNames` 5190, `reviewPage` 5191, `reviewPolicyPage` 5278, `reviewThanksPage` 5324, `reviewNoScriptPhp` 5336, `reviewPhp` 5346, `fail` 5358, `field` 5364, `one_line` 5369 |
| 5468–5550 | sending mail | `pas_mail_key` 5474, `pas_mail_via` 5482, `pas_mail_note` 5484, `pas_mail_state` 5497, `pas_mail_week` 5502, `pas_mail_kind` 5510, `pas_postmark` 5513, `pas_mail_via` 5542, `pas_mail_note` 5543, `pas_mail_state` 5544, `pas_mail_week` 5545, `pas_mail_kind` 5546, `pas_postmark` 5547, `mailerPhp` 5549 |
| 5551–6002 | edit mode | `editAuthPhp` 5560, `edit_key` 5564, `edit_db` 5580, `edit_account` 5602, `edit_admin` 5625, `edit_editor` 5633, `edit_signed_in` 5650, `editSignInPage` 5656, `editIndexPhp` 5670, `editStatsPhp` 5692, `editRequestsPhp` 5831, `editEmailsPage` 5906, `editEmailsPhp` 5917, `editPage` 5926, `editPhp` 5987, `ghPhp` 6001 |
| 6003–6077 | the research runs' queue | `editQueuePhp` 6004 |
| 6078–6118 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 6084, `editAutopilotPage` 6086, `editNeedsPhp` 6104, `editAutopilotPhp` 6105, `switchesConfig` 6108, `editSwitchesPhp` 6116, `editHomePhp` 6117 |
| 6119–6144 | summer camps | `OUTSIDE_AREA` 6140, `campAreas` 6141, `vouchLine` 6143, `seasonPill` 6144 |
| 6145–6211 | summer schedule | `lowCost` 6159, `utcDay` 6167, `plusDays` 6168, `mondayOf` 6169, `campWeeks` 6170, `summerPlan` 6197 |
| 6212–6217 | my kids' calendar | — |
| 6218–6634 | Kids' Playground | `mapHood` 6240, `HOOD_AREA` 6300, `mapArea` 6312, `mapAreas` 6313, `surpriseHoods` 6330, `kidsStar` 6367, `kidsDot` 6368, `kidsIcon` 6459, `bingoCard` 6468, `actHits` 6525, `kidsData` 6539, `kidsDataV` 6572, `kidsShowcase` 6577, `kidsHow` 6605, `kidsPage` 6616 |
| 6635–6753 | Account Features | `FEATS` 6639, `featArt` 6642, `featPage` 6674 |
| 6754–7166 | the planners in one place | `schedulesPage` 6756, `todoPage` 6824, `calendarPage` 6863, `summerSchedulePage` 6995, `summerWeeksPage` 7115 |
| 7167–7366 | a page per summer camp | `campPath` 7169, `campLink` 7171, `campAsListing` 7173, `campAges` 7174, `campPrice` 7175, `campHoursShort` 7176, `campWeeksShort` 7177, `summerBlock` 7181, `campPage` 7214, `campMovedPage` 7273, `summerCampsPage` 7287, `freeCampsPage` 7334 |
| 7367–7441 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 7374, `followMini` 7380, `datesPage` 7386 |
| 7442–7477 | weekend classes | `weekendAreas` 7447, `weekendByArea` 7448, `weekendRow` 7449, `weekendPage` 7454 |
| 7478–7567 | all programs | `allProgramsPage` 7483, `notFoundPage` 7561 |
| 7568–7742 | write | `write` 7570 |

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
