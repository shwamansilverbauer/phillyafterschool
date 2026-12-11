# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (7966 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–14 | (top of the file) | `readJson` 13 |
| 15–121 | switches | `switchOn` 53, `ageStep` 69, `gradesToAges` 71, `agesBetween` 72, `notPosted` 86, `typeIcon` 120 |
| 122–180 | site copy | `copyId` 128, `isRemoved` 132, `T` 133, `copyNow` 146, `emailCopy` 151, `dropEmpty` 164, `stamp` 172, `sharePagePath` 176, `sharePageStamp` 178 |
| 181–202 | helpers | `esc` 182, `link` 183, `expandGrades` 189, `longDate` 196, `checkedOn` 199, `checkedLine` 200, `telHref` 201 |
| 203–215 | validation | `isUrl` 215 |
| 216–590 | links out to programs | `outUrl` 224, `bareHost` 232, `ownHosts` 234, `howToRead` 320, `flat` 322, `namesSchool` 323, `checkList` 326, `isIso` 418, `okDays` 419, `kindError` 468, `reachMiles` 507, `CAMP_GUIDES` 512, `guideOf` 513 |
| 591–922 | page shell | `correctionHref` 606, `dayScene` 611, `weekendScene` 642, `summerScene` 675, `street` 701, `getAppDialog` 740, `layout` 764 |
| 923–928 | calendar files for registration dates | — |
| 929–1006 | ↳ days of the week, and days off | `daysText` 930, `daysLine` 931, `pickyDays` 932, `isoAdd` 933, `weekday` 934, `dayDate` 935, `closedDays` 937, `schoolOff` 945, `schoolLastDay` 946, `campsOn` 949, `nextOff` 958, `ordinal` 965, `ordDate` 966, `offSpan` 967, `lowerSeason` 968, `offAsk` 969, `nextOffBar` 970, `ymd` 973, `nextDay` 974, `shortDate` 975, `upcomingDates` 976, `dateKind` 979, `kindTag` 981, `calTitle` 982, `calDetails` 983, `gcalUrl` 984, `icsFile` 988 |
| 1007–1018 | reviews | `stars` 1008, `allReviewsFor` 1009, `reviewsFor` 1010, `kidReviewsFor` 1011, `gradeWord` 1012, `kidBy` 1014, `monthYear` 1015, `schoolShort` 1016 |
| 1019–1055 | pieces shared by the program card and the program page | `gradeText` 1020, `gradeStrip` 1021, `phoneLink` 1026, `contactHtml` 1027, `registerText` 1028, `datesHtml` 1036, `average` 1037, `reviewItems` 1038, `reviewsBlock` 1040, `sourceLinks` 1048, `programPath` 1049, `fullName` 1051 |
| 1056–1092 | neighborhoods | `hoodSlug` 1059, `dayLabel` 1061, `daySlug` 1062, `dayPath` 1063, `schoolHoods` 1064, `programHoods` 1065, `hoods` 1067, `hoodPath` 1074, `hoodLinks` 1075, `plural` 1076, `schoolRow` 1079, `haystack` 1089 |
| 1093–1210 | where things are | `coordsOf` 1099, `milesApart` 1106, `placesOf` 1109, `NEAR_HOODS` 1119, `milesFrom` 1163, `milesText` 1164, `kindsOf` 1165, `saysHelp` 1170, `offersHelp` 1171, `costKinds` 1172, `freeOnlyFor` 1176, `schoolRun` 1179, `campOnly` 1184, `clubGrades` 1186, `clubsOfType` 1187, `clubDays` 1189, `clubBrief` 1190, `clubsByType` 1191, `itemAttrs` 1193, `typeTags` 1194, `mini` 1197, `servedLines` 1199, `programRow` 1203 |
| 1211–1379 | one row for every list | `offBreaks` 1219, `campAgeList` 1225, `shapeFor` 1226, `listRow` 1230, `heroGo` 1263, `planLine` 1266, `nearRow` 1277, `nearMap` 1278, `sortedSchools` 1287, `focusOn` 1288, `schoolSelect` 1289, `focusCard` 1290, `filterBar` 1316, `bulb` 1377, `noMatch` 1378 |
| 1380–1414 | program card | `card` 1381 |
| 1415–1417 | a page per program | `listNames` 1416 |
| 1418–1429 | dates by email | `longDay` 1427, `sendOn` 1429 |
| 1430–1457 | ↳ this week at a school | `weekMonday` 1434, `schoolWeek` 1438, `weekLabel` 1454, `thisMonday` 1456 |
| 1458–1769 | ↳ when did each date reach the site? | `phillyDay` 1464, `firstSeen` 1465, `postedOn` 1488, `dayAfter` 1489, `signupItems` 1500, `noteDays` 1514, `mailUrl` 1516, `mailLink` 1518, `leadPart` 1532, `lateAlertItems` 1578, `alertsFeed` 1608, `alertsBox` 1619, `followBox` 1655, `datesBox` 1679, `stopPage` 1682, `alertsPage` 1694, `servedBy` 1718, `servedSummary` 1720, `servedPills` 1729, `programAddress` 1733, `firstFit` 1743, `programTitle` 1744, `fold` 1765 |
| 1770–1998 | a program's page | `campOf` 1775, `partsOf` 1777, `runsStrip` 1779, `kindSection` 1780, `offDatesHtml` 1786, `spotItem` 1810, `spotlight` 1812, `programPage` 1821, `programsPage` 1977 |
| 1999–2088 | program types | `KIND_LIST` 2004, `ofKind` 2006, `typeCount` 2007, `liveTypes` 2008, `typeChips` 2009, `kindSections` 2012, `shapedAll` 2019, `typeSections` 2024, `pageNav` 2037, `typesPage` 2038, `typePage` 2048 |
| 2089–2114 | by day of the week | `byDayPage` 2091 |
| 2115–2123 | pages | `forSchool` 2116, `schoolChecked` 2119, `tally` 2120, `clock` 2121, `gradeSpan` 2122 |
| 2124–2174 | the school finder | `streetKey` 2126, `milesBetween` 2127, `finderData` 2132, `finderBox` 2146, `schoolsPage` 2154 |
| 2175–2639 | a page for each school that isn't covered yet | `uncoveredPath` 2184, `nearTo` 2185, `milesPill` 2186, `nearbyFor` 2187, `askPanel` 2199, `uncoveredSchoolPage` 2212, `uncoveredIndexed` 2269, `schoolRequestPage` 2272, `schoolRequestPhp` 2296, `schoolWeekSection` 2308, `schoolPage` 2344, `placeData` 2437, `placeInput` 2438, `offOption` 2441, `heroSearch` 2442, `homePage` 2467, `neighborhoodsPage` 2542, `neighborhoodPage` 2570 |
| 2640–3246 | terms of use | `termsPage` 2644, `privacyPage` 2740, `supportPage` 2899, `aboutPage` 2925, `suggestPage` 2998, `ideasPage` 3086, `ideasThanksPage` 3125, `thanksPage` 3131, `sendPhp` 3139, `fail` 3146, `field` 3152, `one_line` 3157 |
| 3247–3364 | contact | `contactPage` 3248, `contactThanksPage` 3298, `contactPhp` 3303, `fail` 3310, `field` 3316, `one_line` 3321 |
| 3365 | days off | — |
| 3366–3623 | a page for each day, or break, that school is closed | `fullDay` 3371, `monthDay` 3372, `dayOffPage` 3373, `daysOffBits` 3449, `offFacts` 3479, `headsUpBox` 3486, `dayCampsPage` 3490, `daysOffPage` 3532 |
| 3624–3701 | share groups (accounts, class codes) | `premiumMode` 3629, `REQUESTS` 3637, `REQUEST_RULES` 3644, `PM_PRICE` 3654, `PM_PAY` 3664, `STRIPE_CONF` 3680 |
| 3702–3760 | what each planner looks like, for someone who hasn't signed in | `planExample` 3707 |
| 3761–3975 | the planners, for someone who hasn't signed in | `showIcon` 3782, `miniArt` 3804, `heroCta` 3806, `showExample` 3809, `planShow` 3908, `groupsAttrs` 3975 |
| 3976–4075 | directors | `baseDomain` 3982, `claimMode` 3984, `daysSince` 4007, `staleTold` 4008, `asksFor` 4009, `claimListings` 4013, `listingFields` 4022, `notPostedWords` 4031, `listingTools` 4032, `photoSlot` 4041, `premiumSlot` 4044, `spaceSlot` 4046, `askSlot` 4051, `askRowSlot` 4059, `claimedMark` 4066, `jumpNav` 4068, `accountHoods` 4070, `groupsScript` 4075 |
| 4076–4330 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4080, `artChip` 4082, `artBox` 4083, `artKid` 4085, `artYearRibbon` 4088, `artPencil` 4098, `artListingKept` 4100, `artStar` 4136, `artBulb` 4137, `artPin` 4138, `artCloudQ` 4139, `artRow` 4141, `accountArt` 4144, `accountPage` 4226, `profilePage` 4311, `movedPage` 4323 |
| 4331–5553 | for the people who manage a program | `CLAIM_GETS` 4333, `CLAIM_GETS_ALL` 4334, `claimDemo` 4342, `directorsPage` 4382, `premiumPage` 4463, `claimWhyOptions` 4607, `claimWords` 4608, `editClaimsPhp` 4627, `tell` 4767, `groupsInfo` 4958, `joinPage` 4963, `groupPage` 4982, `groupsApiPhp` 4994, `queuePhp` 5008, `mailPhp` 5011, `contentPhp` 5014, `MODERATION` 5017, `emailHidden` 5032, `phpCopy` 5041, `boardPage` 5063, `rvNames` 5276, `reviewPage` 5277, `reviewPolicyPage` 5364, `reviewThanksPage` 5410, `reviewNoScriptPhp` 5422, `reviewPhp` 5432, `fail` 5444, `field` 5450, `one_line` 5455 |
| 5554–5636 | sending mail | `pas_mail_key` 5560, `pas_mail_via` 5568, `pas_mail_note` 5570, `pas_mail_state` 5583, `pas_mail_week` 5588, `pas_mail_kind` 5596, `pas_postmark` 5599, `pas_mail_via` 5628, `pas_mail_note` 5629, `pas_mail_state` 5630, `pas_mail_week` 5631, `pas_mail_kind` 5632, `pas_postmark` 5633, `mailerPhp` 5635 |
| 5637–6180 | edit mode | `editAuthPhp` 5688, `edit_key` 5693, `edit_db` 5709, `edit_account` 5737, `edit_admin` 5760, `edit_row_can` 5768, `edit_editor` 5777, `edit_signed_in` 5794, `edit_owner` 5798, `edit_can` 5802, `edit_can_any` 5810, `edit_pages` 5817, `edit_open` 5825, `editSignInPage` 5832, `editIndexPhp` 5846, `editStatsPhp` 5869, `editRequestsPhp` 6008, `editEmailsPage` 6085, `editEmailsPhp` 6096, `editPage` 6105, `editPhp` 6165, `ghPhp` 6179 |
| 6181–6255 | the research runs' queue | `editQueuePhp` 6182 |
| 6256–6306 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 6262, `editAutopilotPage` 6265, `editNeedsPhp` 6284, `editAutopilotPhp` 6285, `switchesConfig` 6288, `editSwitchesPhp` 6296, `editHomePhp` 6297, `editPeoplePhp` 6300 |
| 6307–6332 | summer camps | `OUTSIDE_AREA` 6328, `campAreas` 6329, `vouchLine` 6331, `seasonPill` 6332 |
| 6333–6399 | summer schedule | `lowCost` 6347, `utcDay` 6355, `plusDays` 6356, `mondayOf` 6357, `campWeeks` 6358, `summerPlan` 6385 |
| 6400–6405 | my kids' calendar | — |
| 6406–6822 | Kids' Playground | `mapHood` 6428, `HOOD_AREA` 6488, `mapArea` 6500, `mapAreas` 6501, `surpriseHoods` 6518, `kidsStar` 6555, `kidsDot` 6556, `kidsIcon` 6647, `bingoCard` 6656, `actHits` 6713, `kidsData` 6727, `kidsDataV` 6760, `kidsShowcase` 6765, `kidsHow` 6793, `kidsPage` 6804 |
| 6823–6941 | Account Features | `FEATS` 6827, `featArt` 6830, `featPage` 6862 |
| 6942–7354 | the planners in one place | `schedulesPage` 6944, `todoPage` 7012, `calendarPage` 7051, `summerSchedulePage` 7183, `summerWeeksPage` 7303 |
| 7355–7579 | a page per summer camp | `campPath` 7357, `campLink` 7359, `campAsListing` 7361, `campAges` 7362, `campPrice` 7363, `campHoursShort` 7364, `campWeeksShort` 7365, `summerBlock` 7369, `campPage` 7402, `campMovedPage` 7461, `summerCampsPage` 7475, `sponsoredPage` 7525, `freeCampsPage` 7547 |
| 7580–7654 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 7587, `followMini` 7593, `datesPage` 7599 |
| 7655–7690 | weekend classes | `weekendAreas` 7660, `weekendByArea` 7661, `weekendRow` 7662, `weekendPage` 7667 |
| 7691–7780 | all programs | `allProgramsPage` 7696, `notFoundPage` 7774 |
| 7781–7966 | write | `write` 7783 |

## src/server/groups-api.php (5553 lines)

The accounts API. `build.mjs` writes it into the site as `groups/api.php`, with its settings filled in. Functions
first, then the 100 routes, which live in one `switch` on the method and action.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–88 | (top of the file) | `out` 83, `fail` 84, `b64` 85, `h` 86, `now` 87 |
| 89–319 | where things are kept | `data_dir` 90, `secret` 95, `db` 109, `seal_existing` 272, `q` 288, `row` 289, `val` 290, `bump` 292, `tidy` 297 |
| 320–362 | a copy of the database, once a day | `today_ny` 326, `backup_dir` 327, `last_backup` 328, `backup` 333 |
| 363–491 | a copy off the host, once a day | `offsite_repo` 375, `offsite_token` 376, `offsite_gh` 381, `offsite_key` 394, `offsite_seal` 395, `offsite_open` 400, `offsite_counts` 408, `offsite_state` 418, `offsite_photos_left` 424, `offsite_fail` 432, `offsite_run` 433 |
| 492–498 | slowing down guessing and floods | `who` 493, `too_many` 494, `note` 497 |
| 499–543 | the request | `str` 524, `first_name` 530, `person_name` 535, `group_name` 539 |
| 544–573 | who is signed in | `set_session_cookie` 545, `session_ends` 549, `current_user` 552, `need_user` 568 |
| 574–631 | email | `send_mail` 578, `t` 606, `paras` 613, `email_html` 618 |
| 632–652 | group codes | `new_code` 633, `tidy_code` 639, `code_mac` 640, `code_seal` 641, `code_open` 646 |
| 653–678 | what is kept about a child is encrypted in the file | `seal_key` 661, `seal` 662, `unseal` 669, `by_name` 677 |
| 679–707 | a child's week | `programs` 680, `schools` 693, `school_names` 694, `hoods` 703 |
| 708–731 | a phone number for texts | `phone_clean` 712, `phone_show` 717, `phone_set` 721 |
| 732–985 | following and favorites | `mark_name` 736, `stop_code` 747, `stop_hash` 752, `stop_mark` 753, `muted` 759, `follow_kinds` 762, `only_mark` 769, `follow_on` 773, `follow_off` 787, `follow_off_all` 793, `fav_on` 797, `marks_out` 805, `clean_week` 820, `week_from_full` 840, `week_kid` 854, `week_count` 859, `week_follow` 861, `week_shares` 869, `clean_week_full` 880, `week_out` 905, `grade_list` 908, `kids_list` 910, `clean_summer` 920, `summer_out` 940, `clean_daysoff` 952, `daysoff_out` 975 |
| 986–1268 | the passport | `school_year` 1008, `passport_key` 1013, `passport_clean` 1014, `passport_kid` 1072, `passport_row` 1078, `passport_data` 1084, `passport_suggest` 1090, `passport_out` 1144, `program_pins` 1156, `passport_favs` 1170, `profile_out` 1176, `kid_out` 1182, `membership` 1186, `invited` 1192, `not_invited` 1195, `invite_out` 1198, `send_invite` 1205, `invite_one` 1238, `need_owner` 1250, `my_groups` 1255, `ready` 1267 |
| 1269–1389 | co-parents | `home_id` 1278, `household` 1279, `in_list` 1285, `home_user` 1286, `named` 1291, `coparent_out` 1293, `send_coparent_invite` 1312, `me_out` 1330, `has_family` 1345, `is_admin` 1353, `team_pages` 1362, `role_of` 1386 |
| 1390–1423 | directors | `listings` 1394, `base_domain` 1399, `email_domain` 1404, `stats_of` 1409 |
| 1424–1613 | notifications on a phone or computer (web push) | `meta_get` 1429, `meta_set` 1430, `b64u_dec` 1431, `ec_point` 1435, `vapid` 1439, `push_endpoint_ok` 1459, `push_state` 1469, `push_send` 1475, `push_to_user` 1517, `push_feed` 1528, `push_due` 1536, `push_note` 1569, `push_run` 1586 |
| 1614–1768 | premium listings | `premium_mode` 1618, `is_premium` 1623, `holds` 1630, `premium_shows` 1634, `photos_public` 1639, `photos_of` 1644, `social_url` 1653, `post_url` 1668, `extra_live` 1673, `extras_out` 1680, `stats_more` 1693, `premium_out` 1711, `claim_out` 1731, `space_of` 1760, `photo_live` 1765, `photo_file` 1768 |
| 1769–1897 | a manager's own fields | `manager_fields_mode` 1781, `claim_by_domain` 1783, `lf_time` 1788, `lf_day_names` 1793, `told_sum` 1801, `lf_apply` 1817, `repo_json` 1851, `lf_publish` 1857, `my_claims` 1893 |
| 1898–1932 | asking for a school that isn't covered yet | `school_ask_on` 1902, `tell_owner` 1927 |
| 1933–2119 | asks | `request_on` 1949, `request_rule` 1957, `request_serves` 1965, `request_home` 1971, `request_days` 1976, `request_answer_of` 1981, `request_view` 1987, `request_make` 2001, `requests_out` 2026, `requests_for_listing` 2035, `requests_tell` 2059, `requests_run` 2095 |
| 2120–2324 | emails to the people who run a listing | `listing_url` 2127, `listing_plain` 2128, `mgr_holders` 2130, `mgr_send` 2140, `mgr_prompt` 2153, `mgr_plural` 2174, `mgr_numbers` 2176, `mgr_run` 2190 |
| 2325–2386 | a new account | `owner_note_mode` 2332, `signup_note` 2339, `signup_named` 2351, `signup_catchup` 2358, `signup_digest` 2367 |
| 2387–2704 | the private queue (scaling plan, Phase 2) | `ops_repo` 2413, `queue_ctx` 2414, `queue_run` 2423, `queue_outcomes` 2439, `queue_apply` 2472, `review_after_outcome` 2514, `queue_settle_proposal` 2520, `queue_merges` 2527, `queue_tell` 2553, `queue_reply` 2572, `answer_copies_on` 2585, `answer_copy` 2586, `queue_missing_words` 2605, `queue_reply_parts` 2614 |
| 2705–2973 | the mailbox (scaling plan, Phase 5) | `people_mail` 2719, `outreach_mode` 2726, `mail_key` 2734, `mail_shared_key` 2736, `mail_auth` 2745, `mail_id_str` 2753, `mail_text_in` 2755, `mail_first_name` 2761, `mail_store` 2764, `mail_draft` 2818, `mail_after_outcome` 2835, `mail_answer` 2846, `mail_answer_text` 2855, `mail_beat` 2899, `mail_state` 2915, `outreach_copy` 2929 |
| 2974–3085 | reviews and what managers add (scaling plan, Phase 6) | `mod_cfg` 2980, `mod_private` 2981, `review_fresh_mode` 2984, `listing_names` 2989, `content_mode` 2992, `claim_code_on` 2999, `mask_email` 3005, `content_decisions` 3010, `content_apply` 3040, `content_publish` 3065 |
| 3086–3316 | payments through Stripe, and the sponsored camps page (step P7) | `stripe_secret` 3099, `stripe_verify` 3106, `stripe_link_kind` 3122, `stripe_listing` 3130, `stripe_period_end` 3132, `stripe_invoice_sub` 3138, `premium_by_stripe` 3144, `premium_sweep` 3153, `claim_holders` 3164, `premium_billing` 3165, `stripe_tell` 3172, `stripe_apply` 3206, `stripe_hook` 3265, `sponsor_on` 3286, `sponsor_slots` 3287, `sponsor_pay` 3288, `sponsor_season` 3291, `sponsor_until_text` 3297, `sponsor_taken` 3298, `sponsor_turn_on` 3299, `sponsor_out` 3305 |
| 3317–3671 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 3325, `ap_github_ready` 3332, `summary_on` 3333, `owner_push` 3340, `publish_watch` 3353, `sum_plural` 3376, `sum_when` 3377, `owner_summary` 3379, `sign_in` 3552, `http_get` 3585, `google_email` 3598, `edit_key_state` 3623, `edit_key_out` 3658, `year_end` 3663 |
| 3672–5553 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 3677 |
| is everything working? | `GET health` 3694 |
| signing in | `POST login_start` 3704, `POST login_finish` 3733, `POST login_google` 3757, `POST email_start` 3768, `POST email_finish` 3795, `GET me` 3830, `GET school_ask` 3838, `POST school_ask` 3844, `POST logout` 3852, `POST logout_all` 3859, `POST set_name` 3867, `POST basics` 3878, `POST phone_save` 3899, `POST hood_save` 3907 |
| following and favorites | `GET marks` 3917, `POST follow` 3924 |
| asks (Phase 14, Part 1) | `POST request_add` 3938, `POST request_stop` 3944, `POST request_answer` 3953 |
| stopping from an email, with no sign-in | `GET stopped` 3972, `POST stop` 3984, `POST unmute` 4015, `POST follow_synced` 4024, `POST follow_clear` 4037, `POST fav` 4043, `POST listed` 4056 |
| co-parents | `POST coparent_invite` 4065, `POST coparent_resend` 4079, `POST coparent_cancel` 4088, `POST coparent_accept` 4094, `POST coparent_end` 4140, `POST delete_account` 4153 |
| payments through Stripe (step P7) | `POST stripe_hook` 4166, `GET sponsored` 4173, `POST sponsored_hit` 4189, `POST premium_free` 4207 |
| directors | `GET claimed` 4224, `GET photo` 4241, `GET extras` 4265 |
| notifications | `GET push_key` 4274, `POST push_on` 4281, `POST push_off` 4299, `POST push_mode` 4309, `POST push_test` 4318, `POST push_run` 4330 |
| reviews (scaling plan, Phase 6) | `POST review_add` 4378, `GET review_check` 4424, `GET told_check` 4440, `GET photo_look` 4455 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 4476, `POST claim_code_finish` 4522 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 4562, `POST mail_out` 4572, `POST mail_sent` 4592, `POST outreach_copy` 4609, `POST ask` 4617, `POST extra_save` 4654, `POST extra_drop` 4743, `POST photo_add` 4752, `POST photo_drop` 4799, `GET claims` 4813, `POST mgr_mail` 4819, `POST claim_add` 4829, `POST claim_drop` 4881, `POST premium_ask` 4891, `POST space_set` 4916, `POST edit_add` 4932 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 4953 |
| a profile | `GET profile` 5024, `GET plan_keys` 5032 |
| the passport | `GET passport` 5059, `POST passport_save` 5063, `POST passport_reset` 5090, `POST school_save` 5109, `POST grades_save` 5119, `POST ages_save` 5132, `POST kids_save` 5146, `POST week_save` 5173, `POST week_delete` 5192, `POST summer_save` 5207, `POST summer_delete` 5217, `POST daysoff_save` 5224, `POST daysoff_delete` 5234, `POST share_one` 5242 |
| groups | `POST group_create` 5287, `POST group_peek` 5305, `POST group_join` 5318, `POST invite_add` 5364, `POST invite_remove` 5387, `POST kid_save` 5398, `POST sync` 5428, `POST kid_delete` 5456, `GET group` 5464, `POST member_decide` 5490, `POST group_leave` 5513, `POST group_code` 5524, `POST group_rename` 5533, `POST group_delete` 5543 |
