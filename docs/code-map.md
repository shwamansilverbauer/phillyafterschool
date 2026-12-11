# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (8053 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–14 | (top of the file) | `readJson` 13 |
| 15–121 | switches | `switchOn` 53, `ageStep` 69, `gradesToAges` 71, `agesBetween` 72, `notPosted` 86, `typeIcon` 120 |
| 122–180 | site copy | `copyId` 128, `isRemoved` 132, `T` 133, `copyNow` 146, `emailCopy` 151, `dropEmpty` 164, `stamp` 172, `sharePagePath` 176, `sharePageStamp` 178 |
| 181–202 | helpers | `esc` 182, `link` 183, `expandGrades` 189, `longDate` 196, `checkedOn` 199, `checkedLine` 200, `telHref` 201 |
| 203–215 | validation | `isUrl` 215 |
| 216–590 | links out to programs | `outUrl` 224, `bareHost` 232, `ownHosts` 234, `howToRead` 320, `flat` 322, `namesSchool` 323, `checkList` 326, `isIso` 418, `okDays` 419, `kindError` 468, `reachMiles` 507, `CAMP_GUIDES` 512, `guideOf` 513 |
| 591–927 | page shell | `correctionHref` 606, `dayScene` 611, `weekendScene` 642, `summerScene` 675, `street` 701, `getAppDialog` 740, `layout` 764 |
| 928–933 | calendar files for registration dates | — |
| 934–1011 | ↳ days of the week, and days off | `daysText` 935, `daysLine` 936, `pickyDays` 937, `isoAdd` 938, `weekday` 939, `dayDate` 940, `closedDays` 942, `schoolOff` 950, `schoolLastDay` 951, `campsOn` 954, `nextOff` 963, `ordinal` 970, `ordDate` 971, `offSpan` 972, `lowerSeason` 973, `offAsk` 974, `nextOffBar` 975, `ymd` 978, `nextDay` 979, `shortDate` 980, `upcomingDates` 981, `dateKind` 984, `kindTag` 986, `calTitle` 987, `calDetails` 988, `gcalUrl` 989, `icsFile` 993 |
| 1012–1023 | reviews | `stars` 1013, `allReviewsFor` 1014, `reviewsFor` 1015, `kidReviewsFor` 1016, `gradeWord` 1017, `kidBy` 1019, `monthYear` 1020, `schoolShort` 1021 |
| 1024–1060 | pieces shared by the program card and the program page | `gradeText` 1025, `gradeStrip` 1026, `phoneLink` 1031, `contactHtml` 1032, `registerText` 1033, `datesHtml` 1041, `average` 1042, `reviewItems` 1043, `reviewsBlock` 1045, `sourceLinks` 1053, `programPath` 1054, `fullName` 1056 |
| 1061–1097 | neighborhoods | `hoodSlug` 1064, `dayLabel` 1066, `daySlug` 1067, `dayPath` 1068, `schoolHoods` 1069, `programHoods` 1070, `hoods` 1072, `hoodPath` 1079, `hoodLinks` 1080, `plural` 1081, `schoolRow` 1084, `haystack` 1094 |
| 1098–1215 | where things are | `coordsOf` 1104, `milesApart` 1111, `placesOf` 1114, `NEAR_HOODS` 1124, `milesFrom` 1168, `milesText` 1169, `kindsOf` 1170, `saysHelp` 1175, `offersHelp` 1176, `costKinds` 1177, `freeOnlyFor` 1181, `schoolRun` 1184, `campOnly` 1189, `clubGrades` 1191, `clubsOfType` 1192, `clubDays` 1194, `clubBrief` 1195, `clubsByType` 1196, `itemAttrs` 1198, `typeTags` 1199, `mini` 1202, `servedLines` 1204, `programRow` 1208 |
| 1216–1384 | one row for every list | `offBreaks` 1224, `campAgeList` 1230, `shapeFor` 1231, `listRow` 1235, `heroGo` 1268, `planLine` 1271, `nearRow` 1282, `nearMap` 1283, `sortedSchools` 1292, `focusOn` 1293, `schoolSelect` 1294, `focusCard` 1295, `filterBar` 1321, `bulb` 1382, `noMatch` 1383 |
| 1385–1419 | program card | `card` 1386 |
| 1420–1422 | a page per program | `listNames` 1421 |
| 1423–1434 | dates by email | `longDay` 1432, `sendOn` 1434 |
| 1435–1462 | ↳ this week at a school | `weekMonday` 1439, `schoolWeek` 1443, `weekLabel` 1459, `thisMonday` 1461 |
| 1463–1774 | ↳ when did each date reach the site? | `phillyDay` 1469, `firstSeen` 1470, `postedOn` 1493, `dayAfter` 1494, `signupItems` 1505, `noteDays` 1519, `mailUrl` 1521, `mailLink` 1523, `leadPart` 1537, `lateAlertItems` 1583, `alertsFeed` 1613, `alertsBox` 1624, `followBox` 1660, `datesBox` 1684, `stopPage` 1687, `alertsPage` 1699, `servedBy` 1723, `servedSummary` 1725, `servedPills` 1734, `programAddress` 1738, `firstFit` 1748, `programTitle` 1749, `fold` 1770 |
| 1775–2003 | a program's page | `campOf` 1780, `partsOf` 1782, `runsStrip` 1784, `kindSection` 1785, `offDatesHtml` 1791, `spotItem` 1815, `spotlight` 1817, `programPage` 1826, `programsPage` 1982 |
| 2004–2093 | program types | `KIND_LIST` 2009, `ofKind` 2011, `typeCount` 2012, `liveTypes` 2013, `typeChips` 2014, `kindSections` 2017, `shapedAll` 2024, `typeSections` 2029, `pageNav` 2042, `typesPage` 2043, `typePage` 2053 |
| 2094–2119 | by day of the week | `byDayPage` 2096 |
| 2120–2128 | pages | `forSchool` 2121, `schoolChecked` 2124, `tally` 2125, `clock` 2126, `gradeSpan` 2127 |
| 2129–2179 | the school finder | `streetKey` 2131, `milesBetween` 2132, `finderData` 2137, `finderBox` 2151, `schoolsPage` 2159 |
| 2180–2644 | a page for each school that isn't covered yet | `uncoveredPath` 2189, `nearTo` 2190, `milesPill` 2191, `nearbyFor` 2192, `askPanel` 2204, `uncoveredSchoolPage` 2217, `uncoveredIndexed` 2274, `schoolRequestPage` 2277, `schoolRequestPhp` 2301, `schoolWeekSection` 2313, `schoolPage` 2349, `placeData` 2442, `placeInput` 2443, `offOption` 2446, `heroSearch` 2447, `homePage` 2472, `neighborhoodsPage` 2547, `neighborhoodPage` 2575 |
| 2645–3251 | terms of use | `termsPage` 2649, `privacyPage` 2745, `supportPage` 2904, `aboutPage` 2930, `suggestPage` 3003, `ideasPage` 3091, `ideasThanksPage` 3130, `thanksPage` 3136, `sendPhp` 3144, `fail` 3151, `field` 3157, `one_line` 3162 |
| 3252–3369 | contact | `contactPage` 3253, `contactThanksPage` 3303, `contactPhp` 3308, `fail` 3315, `field` 3321, `one_line` 3326 |
| 3370 | days off | — |
| 3371–3628 | a page for each day, or break, that school is closed | `fullDay` 3376, `monthDay` 3377, `dayOffPage` 3378, `daysOffBits` 3454, `offFacts` 3484, `headsUpBox` 3491, `dayCampsPage` 3495, `daysOffPage` 3537 |
| 3629–3703 | share groups (accounts, class codes) | `premiumMode` 3634, `REQUESTS` 3642, `REQUEST_RULES` 3649, `PM_PRICE` 3659, `PM_PAY` 3669, `STRIPE_CONF` 3684 |
| 3704–3762 | what each planner looks like, for someone who hasn't signed in | `planExample` 3709 |
| 3763–3977 | the planners, for someone who hasn't signed in | `showIcon` 3784, `miniArt` 3806, `heroCta` 3808, `showExample` 3811, `planShow` 3910, `groupsAttrs` 3977 |
| 3978–4085 | directors | `baseDomain` 3984, `claimMode` 3986, `daysSince` 4009, `staleTold` 4010, `asksFor` 4011, `programTile` 4017, `claimListings` 4023, `listingFields` 4032, `notPostedWords` 4041, `listingTools` 4042, `photoSlot` 4051, `premiumSlot` 4054, `spaceSlot` 4056, `askSlot` 4061, `askRowSlot` 4069, `claimedMark` 4076, `jumpNav` 4078, `accountHoods` 4080, `groupsScript` 4085 |
| 4086–4340 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4090, `artChip` 4092, `artBox` 4093, `artKid` 4095, `artYearRibbon` 4098, `artPencil` 4108, `artListingKept` 4110, `artStar` 4146, `artBulb` 4147, `artPin` 4148, `artCloudQ` 4149, `artRow` 4151, `accountArt` 4154, `accountPage` 4236, `profilePage` 4321, `movedPage` 4333 |
| 4341–5632 | for the people who manage a program | `CLAIM_GETS` 4343, `CLAIM_GETS_ALL` 4344, `claimDemo` 4352, `directorsPage` 4392, `premiumPage` 4473, `claimWhyOptions` 4618, `claimWords` 4619, `editClaimsPhp` 4638, `tell` 4795, `groupsInfo` 5037, `joinPage` 5042, `groupPage` 5061, `groupsApiPhp` 5073, `queuePhp` 5087, `mailPhp` 5090, `contentPhp` 5093, `MODERATION` 5096, `emailHidden` 5111, `phpCopy` 5120, `boardPage` 5142, `rvNames` 5355, `reviewPage` 5356, `reviewPolicyPage` 5443, `reviewThanksPage` 5489, `reviewNoScriptPhp` 5501, `reviewPhp` 5511, `fail` 5523, `field` 5529, `one_line` 5534 |
| 5633–5715 | sending mail | `pas_mail_key` 5639, `pas_mail_via` 5647, `pas_mail_note` 5649, `pas_mail_state` 5662, `pas_mail_week` 5667, `pas_mail_kind` 5675, `pas_postmark` 5678, `pas_mail_via` 5707, `pas_mail_note` 5708, `pas_mail_state` 5709, `pas_mail_week` 5710, `pas_mail_kind` 5711, `pas_postmark` 5712, `mailerPhp` 5714 |
| 5716–6259 | edit mode | `editAuthPhp` 5767, `edit_key` 5772, `edit_db` 5788, `edit_account` 5816, `edit_admin` 5839, `edit_row_can` 5847, `edit_editor` 5856, `edit_signed_in` 5873, `edit_owner` 5877, `edit_can` 5881, `edit_can_any` 5889, `edit_pages` 5896, `edit_open` 5904, `editSignInPage` 5911, `editIndexPhp` 5925, `editStatsPhp` 5948, `editRequestsPhp` 6087, `editEmailsPage` 6164, `editEmailsPhp` 6175, `editPage` 6184, `editPhp` 6244, `ghPhp` 6258 |
| 6260–6334 | the research runs' queue | `editQueuePhp` 6261 |
| 6335–6385 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 6341, `editAutopilotPage` 6344, `editNeedsPhp` 6363, `editAutopilotPhp` 6364, `switchesConfig` 6367, `editSwitchesPhp` 6375, `editHomePhp` 6376, `editPeoplePhp` 6379 |
| 6386–6411 | summer camps | `OUTSIDE_AREA` 6407, `campAreas` 6408, `vouchLine` 6410, `seasonPill` 6411 |
| 6412–6478 | summer schedule | `lowCost` 6426, `utcDay` 6434, `plusDays` 6435, `mondayOf` 6436, `campWeeks` 6437, `summerPlan` 6464 |
| 6479–6484 | my kids' calendar | — |
| 6485–6901 | Kids' Playground | `mapHood` 6507, `HOOD_AREA` 6567, `mapArea` 6579, `mapAreas` 6580, `surpriseHoods` 6597, `kidsStar` 6634, `kidsDot` 6635, `kidsIcon` 6726, `bingoCard` 6735, `actHits` 6792, `kidsData` 6806, `kidsDataV` 6839, `kidsShowcase` 6844, `kidsHow` 6872, `kidsPage` 6883 |
| 6902–7020 | Account Features | `FEATS` 6906, `featArt` 6909, `featPage` 6941 |
| 7021–7433 | the planners in one place | `schedulesPage` 7023, `todoPage` 7091, `calendarPage` 7130, `summerSchedulePage` 7262, `summerWeeksPage` 7382 |
| 7434–7666 | a page per summer camp | `campPath` 7436, `campLink` 7438, `campAsListing` 7440, `campAges` 7441, `campPrice` 7442, `campHoursShort` 7443, `campWeeksShort` 7444, `summerBlock` 7448, `campPage` 7481, `campMovedPage` 7540, `summerCampsPage` 7554, `sponsoredPage` 7605, `freeCampsPage` 7634 |
| 7667–7741 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 7674, `followMini` 7680, `datesPage` 7686 |
| 7742–7777 | weekend classes | `weekendAreas` 7747, `weekendByArea` 7748, `weekendRow` 7749, `weekendPage` 7754 |
| 7778–7867 | all programs | `allProgramsPage` 7783, `notFoundPage` 7861 |
| 7868–8053 | write | `write` 7870 |

## src/server/groups-api.php (5581 lines)

The accounts API. `build.mjs` writes it into the site as `groups/api.php`, with its settings filled in. Functions
first, then the 100 routes, which live in one `switch` on the method and action.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–88 | (top of the file) | `out` 83, `fail` 84, `b64` 85, `h` 86, `now` 87 |
| 89–322 | where things are kept | `data_dir` 90, `secret` 95, `db` 109, `seal_existing` 275, `q` 291, `row` 292, `val` 293, `bump` 295, `tidy` 300 |
| 323–365 | a copy of the database, once a day | `today_ny` 329, `backup_dir` 330, `last_backup` 331, `backup` 336 |
| 366–494 | a copy off the host, once a day | `offsite_repo` 378, `offsite_token` 379, `offsite_gh` 384, `offsite_key` 397, `offsite_seal` 398, `offsite_open` 403, `offsite_counts` 411, `offsite_state` 421, `offsite_photos_left` 427, `offsite_fail` 435, `offsite_run` 436 |
| 495–501 | slowing down guessing and floods | `who` 496, `too_many` 497, `note` 500 |
| 502–546 | the request | `str` 527, `first_name` 533, `person_name` 538, `group_name` 542 |
| 547–576 | who is signed in | `set_session_cookie` 548, `session_ends` 552, `current_user` 555, `need_user` 571 |
| 577–634 | email | `send_mail` 581, `t` 609, `paras` 616, `email_html` 621 |
| 635–655 | group codes | `new_code` 636, `tidy_code` 642, `code_mac` 643, `code_seal` 644, `code_open` 649 |
| 656–681 | what is kept about a child is encrypted in the file | `seal_key` 664, `seal` 665, `unseal` 672, `by_name` 680 |
| 682–710 | a child's week | `programs` 683, `schools` 696, `school_names` 697, `hoods` 706 |
| 711–734 | a phone number for texts | `phone_clean` 715, `phone_show` 720, `phone_set` 724 |
| 735–988 | following and favorites | `mark_name` 739, `stop_code` 750, `stop_hash` 755, `stop_mark` 756, `muted` 762, `follow_kinds` 765, `only_mark` 772, `follow_on` 776, `follow_off` 790, `follow_off_all` 796, `fav_on` 800, `marks_out` 808, `clean_week` 823, `week_from_full` 843, `week_kid` 857, `week_count` 862, `week_follow` 864, `week_shares` 872, `clean_week_full` 883, `week_out` 908, `grade_list` 911, `kids_list` 913, `clean_summer` 923, `summer_out` 943, `clean_daysoff` 955, `daysoff_out` 978 |
| 989–1271 | the passport | `school_year` 1011, `passport_key` 1016, `passport_clean` 1017, `passport_kid` 1075, `passport_row` 1081, `passport_data` 1087, `passport_suggest` 1093, `passport_out` 1147, `program_pins` 1159, `passport_favs` 1173, `profile_out` 1179, `kid_out` 1185, `membership` 1189, `invited` 1195, `not_invited` 1198, `invite_out` 1201, `send_invite` 1208, `invite_one` 1241, `need_owner` 1253, `my_groups` 1258, `ready` 1270 |
| 1272–1392 | co-parents | `home_id` 1281, `household` 1282, `in_list` 1288, `home_user` 1289, `named` 1294, `coparent_out` 1296, `send_coparent_invite` 1315, `me_out` 1333, `has_family` 1348, `is_admin` 1356, `team_pages` 1365, `role_of` 1389 |
| 1393–1426 | directors | `listings` 1397, `base_domain` 1402, `email_domain` 1407, `stats_of` 1412 |
| 1427–1616 | notifications on a phone or computer (web push) | `meta_get` 1432, `meta_set` 1433, `b64u_dec` 1434, `ec_point` 1438, `vapid` 1442, `push_endpoint_ok` 1462, `push_state` 1472, `push_send` 1478, `push_to_user` 1520, `push_feed` 1531, `push_due` 1539, `push_note` 1572, `push_run` 1589 |
| 1617–1771 | premium listings | `premium_mode` 1621, `is_premium` 1626, `holds` 1633, `premium_shows` 1637, `photos_public` 1642, `photos_of` 1647, `social_url` 1656, `post_url` 1671, `extra_live` 1676, `extras_out` 1683, `stats_more` 1696, `premium_out` 1714, `claim_out` 1734, `space_of` 1763, `photo_live` 1768, `photo_file` 1771 |
| 1772–1907 | a manager's own fields | `manager_fields_mode` 1784, `claim_by_domain` 1786, `lf_time` 1791, `lf_day_names` 1796, `told_sum` 1804, `lf_apply` 1820, `repo_json` 1854, `lf_publish` 1860, `my_claims` 1903 |
| 1908–1942 | asking for a school that isn't covered yet | `school_ask_on` 1912, `tell_owner` 1937 |
| 1943–2129 | asks | `request_on` 1959, `request_rule` 1967, `request_serves` 1975, `request_home` 1981, `request_days` 1986, `request_answer_of` 1991, `request_view` 1997, `request_make` 2011, `requests_out` 2036, `requests_for_listing` 2045, `requests_tell` 2069, `requests_run` 2105 |
| 2130–2334 | emails to the people who run a listing | `listing_url` 2137, `listing_plain` 2138, `mgr_holders` 2140, `mgr_send` 2150, `mgr_prompt` 2163, `mgr_plural` 2184, `mgr_numbers` 2186, `mgr_run` 2200 |
| 2335–2396 | a new account | `owner_note_mode` 2342, `signup_note` 2349, `signup_named` 2361, `signup_catchup` 2368, `signup_digest` 2377 |
| 2397–2714 | the private queue (scaling plan, Phase 2) | `ops_repo` 2423, `queue_ctx` 2424, `queue_run` 2433, `queue_outcomes` 2449, `queue_apply` 2482, `review_after_outcome` 2524, `queue_settle_proposal` 2530, `queue_merges` 2537, `queue_tell` 2563, `queue_reply` 2582, `answer_copies_on` 2595, `answer_copy` 2596, `queue_missing_words` 2615, `queue_reply_parts` 2624 |
| 2715–2983 | the mailbox (scaling plan, Phase 5) | `people_mail` 2729, `outreach_mode` 2736, `mail_key` 2744, `mail_shared_key` 2746, `mail_auth` 2755, `mail_id_str` 2763, `mail_text_in` 2765, `mail_first_name` 2771, `mail_store` 2774, `mail_draft` 2828, `mail_after_outcome` 2845, `mail_answer` 2856, `mail_answer_text` 2865, `mail_beat` 2909, `mail_state` 2925, `outreach_copy` 2939 |
| 2984–3095 | reviews and what managers add (scaling plan, Phase 6) | `mod_cfg` 2990, `mod_private` 2991, `review_fresh_mode` 2994, `listing_names` 2999, `content_mode` 3002, `claim_code_on` 3009, `mask_email` 3015, `content_decisions` 3020, `content_apply` 3050, `content_publish` 3075 |
| 3096–3345 | payments through Stripe, and the Sponsored page (step P7) | `stripe_secret` 3110, `stripe_verify` 3117, `stripe_link_kind` 3133, `stripe_listing` 3140, `stripe_period_end` 3142, `stripe_invoice_sub` 3148, `premium_by_stripe` 3154, `premium_sweep` 3163, `claim_holders` 3173, `premium_billing` 3174, `stripe_tell` 3181, `stripe_apply` 3213, `stripe_hook` 3263, `sponsor_on` 3286, `day_text` 3288, `sponsor_season` 3291, `sponsor_test_kind` 3300, `sponsor_own_season` 3307, `sponsor_paid` 3314, `sponsor_taken_off` 3317, `sponsor_keys` 3320, `sponsor_out` 3334 |
| 3346–3699 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 3354, `ap_github_ready` 3361, `summary_on` 3362, `owner_push` 3369, `publish_watch` 3382, `sum_plural` 3405, `sum_when` 3406, `owner_summary` 3408, `sign_in` 3580, `http_get` 3613, `google_email` 3626, `edit_key_state` 3651, `edit_key_out` 3686, `year_end` 3691 |
| 3700–5581 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 3705 |
| is everything working? | `GET health` 3722 |
| signing in | `POST login_start` 3732, `POST login_finish` 3761, `POST login_google` 3785, `POST email_start` 3796, `POST email_finish` 3823, `GET me` 3858, `GET school_ask` 3866, `POST school_ask` 3872, `POST logout` 3880, `POST logout_all` 3887, `POST set_name` 3895, `POST basics` 3906, `POST phone_save` 3927, `POST hood_save` 3935 |
| following and favorites | `GET marks` 3945, `POST follow` 3952 |
| asks (Phase 14, Part 1) | `POST request_add` 3966, `POST request_stop` 3972, `POST request_answer` 3981 |
| stopping from an email, with no sign-in | `GET stopped` 4000, `POST stop` 4012, `POST unmute` 4043, `POST follow_synced` 4052, `POST follow_clear` 4065, `POST fav` 4071, `POST listed` 4084 |
| co-parents | `POST coparent_invite` 4093, `POST coparent_resend` 4107, `POST coparent_cancel` 4116, `POST coparent_accept` 4122, `POST coparent_end` 4168, `POST delete_account` 4181 |
| payments through Stripe (step P7) | `POST stripe_hook` 4194, `GET sponsored` 4202, `POST sponsored_hit` 4216, `POST premium_free` 4235 |
| directors | `GET claimed` 4252, `GET photo` 4269, `GET extras` 4293 |
| notifications | `GET push_key` 4302, `POST push_on` 4309, `POST push_off` 4327, `POST push_mode` 4337, `POST push_test` 4346, `POST push_run` 4358 |
| reviews (scaling plan, Phase 6) | `POST review_add` 4406, `GET review_check` 4452, `GET told_check` 4468, `GET photo_look` 4483 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 4504, `POST claim_code_finish` 4550 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 4590, `POST mail_out` 4600, `POST mail_sent` 4620, `POST outreach_copy` 4637, `POST ask` 4645, `POST extra_save` 4682, `POST extra_drop` 4771, `POST photo_add` 4780, `POST photo_drop` 4827, `GET claims` 4841, `POST mgr_mail` 4847, `POST claim_add` 4857, `POST claim_drop` 4909, `POST premium_ask` 4919, `POST space_set` 4944, `POST edit_add` 4960 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 4981 |
| a profile | `GET profile` 5052, `GET plan_keys` 5060 |
| the passport | `GET passport` 5087, `POST passport_save` 5091, `POST passport_reset` 5118, `POST school_save` 5137, `POST grades_save` 5147, `POST ages_save` 5160, `POST kids_save` 5174, `POST week_save` 5201, `POST week_delete` 5220, `POST summer_save` 5235, `POST summer_delete` 5245, `POST daysoff_save` 5252, `POST daysoff_delete` 5262, `POST share_one` 5270 |
| groups | `POST group_create` 5315, `POST group_peek` 5333, `POST group_join` 5346, `POST invite_add` 5392, `POST invite_remove` 5415, `POST kid_save` 5426, `POST sync` 5456, `POST kid_delete` 5484, `GET group` 5492, `POST member_decide` 5518, `POST group_leave` 5541, `POST group_code` 5552, `POST group_rename` 5561, `POST group_delete` 5571 |
