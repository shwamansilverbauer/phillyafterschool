# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (8155 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–15 | (top of the file) | `readJson` 14 |
| 16–122 | switches | `switchOn` 54, `ageStep` 70, `gradesToAges` 72, `agesBetween` 73, `notPosted` 87, `typeIcon` 121 |
| 123–181 | site copy | `copyId` 129, `isRemoved` 133, `T` 134, `copyNow` 147, `emailCopy` 152, `dropEmpty` 165, `stamp` 173, `sharePagePath` 177, `sharePageStamp` 179 |
| 182–203 | helpers | `esc` 183, `link` 184, `expandGrades` 190, `longDate` 197, `checkedOn` 200, `checkedLine` 201, `telHref` 202 |
| 204–216 | validation | `isUrl` 216 |
| 217–591 | links out to programs | `outUrl` 225, `bareHost` 233, `ownHosts` 235, `howToRead` 321, `flat` 323, `namesSchool` 324, `checkList` 327, `isIso` 419, `okDays` 420, `kindError` 469, `reachMiles` 508, `CAMP_GUIDES` 513, `guideOf` 514 |
| 592–932 | page shell | `correctionHref` 607, `dayScene` 612, `weekendScene` 643, `summerScene` 676, `street` 702, `getAppDialog` 741, `layout` 765 |
| 933–938 | calendar files for registration dates | — |
| 939–1016 | ↳ days of the week, and days off | `daysText` 940, `daysLine` 941, `pickyDays` 942, `isoAdd` 943, `weekday` 944, `dayDate` 945, `closedDays` 947, `schoolOff` 955, `schoolLastDay` 956, `campsOn` 959, `nextOff` 968, `ordinal` 975, `ordDate` 976, `offSpan` 977, `lowerSeason` 978, `offAsk` 979, `nextOffBar` 980, `ymd` 983, `nextDay` 984, `shortDate` 985, `upcomingDates` 986, `dateKind` 989, `kindTag` 991, `calTitle` 992, `calDetails` 993, `gcalUrl` 994, `icsFile` 998 |
| 1017–1028 | reviews | `stars` 1018, `allReviewsFor` 1019, `reviewsFor` 1020, `kidReviewsFor` 1021, `gradeWord` 1022, `kidBy` 1024, `monthYear` 1025, `schoolShort` 1026 |
| 1029–1065 | pieces shared by the program card and the program page | `gradeText` 1030, `gradeStrip` 1031, `phoneLink` 1036, `contactHtml` 1037, `registerText` 1038, `datesHtml` 1046, `average` 1047, `reviewItems` 1048, `reviewsBlock` 1050, `sourceLinks` 1058, `programPath` 1059, `fullName` 1061 |
| 1066–1102 | neighborhoods | `hoodSlug` 1069, `dayLabel` 1071, `daySlug` 1072, `dayPath` 1073, `schoolHoods` 1074, `programHoods` 1075, `hoods` 1077, `hoodPath` 1084, `hoodLinks` 1085, `plural` 1086, `schoolRow` 1089, `haystack` 1099 |
| 1103–1220 | where things are | `coordsOf` 1109, `milesApart` 1116, `placesOf` 1119, `NEAR_HOODS` 1129, `milesFrom` 1173, `milesText` 1174, `kindsOf` 1175, `saysHelp` 1180, `offersHelp` 1181, `costKinds` 1182, `freeOnlyFor` 1186, `schoolRun` 1189, `campOnly` 1194, `clubGrades` 1196, `clubsOfType` 1197, `clubDays` 1199, `clubBrief` 1200, `clubsByType` 1201, `itemAttrs` 1203, `typeTags` 1204, `mini` 1207, `servedLines` 1209, `programRow` 1213 |
| 1221–1389 | one row for every list | `offBreaks` 1229, `campAgeList` 1235, `shapeFor` 1236, `listRow` 1240, `heroGo` 1273, `planLine` 1276, `nearRow` 1287, `nearMap` 1288, `sortedSchools` 1297, `focusOn` 1298, `schoolSelect` 1299, `focusCard` 1300, `filterBar` 1326, `bulb` 1387, `noMatch` 1388 |
| 1390–1424 | program card | `card` 1391 |
| 1425–1427 | a page per program | `listNames` 1426 |
| 1428–1439 | dates by email | `longDay` 1437, `sendOn` 1439 |
| 1440–1467 | ↳ this week at a school | `weekMonday` 1444, `schoolWeek` 1448, `weekLabel` 1464, `thisMonday` 1466 |
| 1468–1778 | ↳ when did each date reach the site? | `phillyDay` 1474, `firstSeen` 1475, `postedOn` 1498, `dayAfter` 1499, `signupItems` 1510, `noteDays` 1524, `mailUrl` 1526, `mailLink` 1528, `leadPart` 1542, `lateAlertItems` 1588, `alertsFeed` 1618, `alertsBox` 1629, `followBox` 1665, `datesBox` 1689, `stopPage` 1692, `alertsPage` 1704, `servedBy` 1728, `servedSummary` 1730, `servedPills` 1739, `programAddress` 1743, `programTitle` 1753, `fold` 1774 |
| 1779–2007 | a program's page | `campOf` 1784, `partsOf` 1786, `runsStrip` 1788, `kindSection` 1789, `offDatesHtml` 1795, `spotItem` 1819, `spotlight` 1821, `programPage` 1830, `programsPage` 1986 |
| 2008–2097 | program types | `KIND_LIST` 2013, `ofKind` 2015, `typeCount` 2016, `liveTypes` 2017, `typeChips` 2018, `kindSections` 2021, `shapedAll` 2028, `typeSections` 2033, `pageNav` 2046, `typesPage` 2047, `typePage` 2057 |
| 2098–2123 | by day of the week | `byDayPage` 2100 |
| 2124–2132 | pages | `forSchool` 2125, `schoolChecked` 2128, `tally` 2129, `clock` 2130, `gradeSpan` 2131 |
| 2133–2183 | the school finder | `streetKey` 2135, `milesBetween` 2136, `finderData` 2141, `finderBox` 2155, `schoolsPage` 2163 |
| 2184–2650 | a page for each school that isn't covered yet | `uncoveredPath` 2193, `nearTo` 2194, `milesPill` 2195, `nearbyFor` 2196, `askPanel` 2208, `uncoveredSchoolPage` 2221, `uncoveredIndexed` 2278, `schoolRequestPage` 2281, `schoolRequestPhp` 2305, `schoolWeekSection` 2317, `schoolPage` 2353, `placeData` 2446, `placeInput` 2447, `offOption` 2450, `heroSearch` 2451, `homePage` 2476, `neighborhoodsPage` 2553, `neighborhoodPage` 2581 |
| 2651–3257 | terms of use | `termsPage` 2655, `privacyPage` 2751, `supportPage` 2910, `aboutPage` 2936, `suggestPage` 3009, `ideasPage` 3097, `ideasThanksPage` 3136, `thanksPage` 3142, `sendPhp` 3150, `fail` 3157, `field` 3163, `one_line` 3168 |
| 3258–3375 | contact | `contactPage` 3259, `contactThanksPage` 3309, `contactPhp` 3314, `fail` 3321, `field` 3327, `one_line` 3332 |
| 3376 | days off | — |
| 3377–3634 | a page for each day, or break, that school is closed | `fullDay` 3382, `monthDay` 3383, `dayOffPage` 3384, `daysOffBits` 3460, `offFacts` 3490, `headsUpBox` 3497, `dayCampsPage` 3501, `daysOffPage` 3543 |
| 3635–3709 | share groups (accounts, class codes) | `premiumMode` 3640, `REQUESTS` 3648, `REQUEST_RULES` 3655, `PM_PRICE` 3665, `PM_PAY` 3675, `STRIPE_CONF` 3690 |
| 3710–3768 | what each planner looks like, for someone who hasn't signed in | `planExample` 3715 |
| 3769–3983 | the planners, for someone who hasn't signed in | `showIcon` 3790, `miniArt` 3812, `heroCta` 3814, `showExample` 3817, `planShow` 3916, `groupsAttrs` 3983 |
| 3984–4091 | directors | `baseDomain` 3990, `claimMode` 3992, `daysSince` 4015, `staleTold` 4016, `asksFor` 4017, `programTile` 4023, `claimListings` 4029, `listingFields` 4038, `notPostedWords` 4047, `listingTools` 4048, `photoSlot` 4057, `premiumSlot` 4060, `spaceSlot` 4062, `askSlot` 4067, `askRowSlot` 4075, `claimedMark` 4082, `jumpNav` 4084, `accountHoods` 4086, `groupsScript` 4091 |
| 4092–4346 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4096, `artChip` 4098, `artBox` 4099, `artKid` 4101, `artYearRibbon` 4104, `artPencil` 4114, `artListingKept` 4116, `artStar` 4152, `artBulb` 4153, `artPin` 4154, `artCloudQ` 4155, `artRow` 4157, `accountArt` 4160, `accountPage` 4242, `profilePage` 4327, `movedPage` 4339 |
| 4347–5730 | for the people who manage a program | `CLAIM_GETS` 4349, `CLAIM_GETS_ALL` 4350, `claimDemo` 4358, `directorsPage` 4398, `premiumPage` 4479, `claimWhyOptions` 4624, `claimWords` 4625, `editClaimsPhp` 4653, `cl_pager` 4814, `tell` 4861, `groupsInfo` 5135, `joinPage` 5140, `groupPage` 5159, `groupsApiPhp` 5171, `queuePhp` 5185, `mailPhp` 5188, `contentPhp` 5191, `MODERATION` 5194, `emailHidden` 5209, `phpCopy` 5218, `boardPage` 5240, `rvNames` 5453, `reviewPage` 5454, `reviewPolicyPage` 5541, `reviewThanksPage` 5587, `reviewNoScriptPhp` 5599, `reviewPhp` 5609, `fail` 5621, `field` 5627, `one_line` 5632 |
| 5731–5813 | sending mail | `pas_mail_key` 5737, `pas_mail_via` 5745, `pas_mail_note` 5747, `pas_mail_state` 5760, `pas_mail_week` 5765, `pas_mail_kind` 5773, `pas_postmark` 5776, `pas_mail_via` 5805, `pas_mail_note` 5806, `pas_mail_state` 5807, `pas_mail_week` 5808, `pas_mail_kind` 5809, `pas_postmark` 5810, `mailerPhp` 5812 |
| 5814–6359 | edit mode | `editAuthPhp` 5867, `edit_key` 5872, `edit_db` 5888, `edit_account` 5916, `edit_admin` 5939, `edit_row_can` 5947, `edit_editor` 5956, `edit_signed_in` 5973, `edit_owner` 5977, `edit_can` 5981, `edit_can_any` 5989, `edit_pages` 5996, `edit_open` 6004, `editSignInPage` 6011, `editIndexPhp` 6025, `editStatsPhp` 6048, `editRequestsPhp` 6187, `editEmailsPage` 6264, `editEmailsPhp` 6275, `editPage` 6284, `editPhp` 6344, `ghPhp` 6358 |
| 6360–6434 | the research runs' queue | `editQueuePhp` 6361 |
| 6435–6485 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 6441, `editAutopilotPage` 6444, `editNeedsPhp` 6463, `editAutopilotPhp` 6464, `switchesConfig` 6467, `editSwitchesPhp` 6475, `editHomePhp` 6476, `editPeoplePhp` 6479 |
| 6486–6511 | summer camps | `OUTSIDE_AREA` 6507, `campAreas` 6508, `vouchLine` 6510, `seasonPill` 6511 |
| 6512–6578 | summer schedule | `lowCost` 6526, `utcDay` 6534, `plusDays` 6535, `mondayOf` 6536, `campWeeks` 6537, `summerPlan` 6564 |
| 6579–6584 | my kids' calendar | — |
| 6585–7001 | Kids' Playground | `mapHood` 6607, `HOOD_AREA` 6667, `mapArea` 6679, `mapAreas` 6680, `surpriseHoods` 6697, `kidsStar` 6734, `kidsDot` 6735, `kidsIcon` 6826, `bingoCard` 6835, `actHits` 6892, `kidsData` 6906, `kidsDataV` 6939, `kidsShowcase` 6944, `kidsHow` 6972, `kidsPage` 6983 |
| 7002–7120 | Account Features | `FEATS` 7006, `featArt` 7009, `featPage` 7041 |
| 7121–7533 | the planners in one place | `schedulesPage` 7123, `todoPage` 7191, `calendarPage` 7230, `summerSchedulePage` 7362, `summerWeeksPage` 7482 |
| 7534–7768 | a page per summer camp | `campPath` 7536, `campLink` 7538, `campAsListing` 7540, `campAges` 7541, `campPrice` 7542, `campHoursShort` 7543, `campWeeksShort` 7544, `summerBlock` 7548, `campPage` 7581, `campMovedPage` 7642, `summerCampsPage` 7656, `sponsoredPage` 7707, `freeCampsPage` 7736 |
| 7769–7843 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 7776, `followMini` 7782, `datesPage` 7788 |
| 7844–7879 | weekend classes | `weekendAreas` 7849, `weekendByArea` 7850, `weekendRow` 7851, `weekendPage` 7856 |
| 7880–7969 | all programs | `allProgramsPage` 7885, `notFoundPage` 7963 |
| 7970–8155 | write | `write` 7972 |

## src/server/groups-api.php (5585 lines)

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
| 1908–1944 | asking for a school that isn't covered yet | `school_ask_on` 1912, `tell_owner` 1939 |
| 1945–2131 | asks | `request_on` 1961, `request_rule` 1969, `request_serves` 1977, `request_home` 1983, `request_days` 1988, `request_answer_of` 1993, `request_view` 1999, `request_make` 2013, `requests_out` 2038, `requests_for_listing` 2047, `requests_tell` 2071, `requests_run` 2107 |
| 2132–2336 | emails to the people who run a listing | `listing_url` 2139, `listing_plain` 2140, `mgr_holders` 2142, `mgr_send` 2152, `mgr_prompt` 2165, `mgr_plural` 2186, `mgr_numbers` 2188, `mgr_run` 2202 |
| 2337–2398 | a new account | `owner_note_mode` 2344, `signup_note` 2351, `signup_named` 2363, `signup_catchup` 2370, `signup_digest` 2379 |
| 2399–2716 | the private queue (scaling plan, Phase 2) | `ops_repo` 2425, `queue_ctx` 2426, `queue_run` 2435, `queue_outcomes` 2451, `queue_apply` 2484, `review_after_outcome` 2526, `queue_settle_proposal` 2532, `queue_merges` 2539, `queue_tell` 2565, `queue_reply` 2584, `answer_copies_on` 2597, `answer_copy` 2598, `queue_missing_words` 2617, `queue_reply_parts` 2626 |
| 2717–2985 | the mailbox (scaling plan, Phase 5) | `people_mail` 2731, `outreach_mode` 2738, `mail_key` 2746, `mail_shared_key` 2748, `mail_auth` 2757, `mail_id_str` 2765, `mail_text_in` 2767, `mail_first_name` 2773, `mail_store` 2776, `mail_draft` 2830, `mail_after_outcome` 2847, `mail_answer` 2858, `mail_answer_text` 2867, `mail_beat` 2911, `mail_state` 2927, `outreach_copy` 2941 |
| 2986–3097 | reviews and what managers add (scaling plan, Phase 6) | `mod_cfg` 2992, `mod_private` 2993, `review_fresh_mode` 2996, `listing_names` 3001, `content_mode` 3004, `claim_code_on` 3011, `mask_email` 3017, `content_decisions` 3022, `content_apply` 3052, `content_publish` 3077 |
| 3098–3349 | payments through Stripe, and the Sponsored page (step P7) | `stripe_secret` 3112, `stripe_verify` 3119, `stripe_link_kind` 3135, `stripe_listing` 3142, `stripe_period_end` 3144, `stripe_invoice_sub` 3150, `premium_by_stripe` 3156, `premium_sweep` 3165, `claim_holders` 3175, `premium_billing` 3176, `stripe_tell` 3183, `stripe_apply` 3215, `stripe_hook` 3265, `sponsor_on` 3289, `day_text` 3291, `sponsor_season` 3294, `sponsor_test_kind` 3303, `sponsor_own_season` 3310, `sponsor_paid` 3318, `sponsor_taken_off` 3321, `sponsor_keys` 3324, `sponsor_out` 3338 |
| 3350–3703 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 3358, `ap_github_ready` 3365, `summary_on` 3366, `owner_push` 3373, `publish_watch` 3386, `sum_plural` 3409, `sum_when` 3410, `owner_summary` 3412, `sign_in` 3584, `http_get` 3617, `google_email` 3630, `edit_key_state` 3655, `edit_key_out` 3690, `year_end` 3695 |
| 3704–5585 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 3709 |
| is everything working? | `GET health` 3726 |
| signing in | `POST login_start` 3736, `POST login_finish` 3765, `POST login_google` 3789, `POST email_start` 3800, `POST email_finish` 3827, `GET me` 3862, `GET school_ask` 3870, `POST school_ask` 3876, `POST logout` 3884, `POST logout_all` 3891, `POST set_name` 3899, `POST basics` 3910, `POST phone_save` 3931, `POST hood_save` 3939 |
| following and favorites | `GET marks` 3949, `POST follow` 3956 |
| asks (Phase 14, Part 1) | `POST request_add` 3970, `POST request_stop` 3976, `POST request_answer` 3985 |
| stopping from an email, with no sign-in | `GET stopped` 4004, `POST stop` 4016, `POST unmute` 4047, `POST follow_synced` 4056, `POST follow_clear` 4069, `POST fav` 4075, `POST listed` 4088 |
| co-parents | `POST coparent_invite` 4097, `POST coparent_resend` 4111, `POST coparent_cancel` 4120, `POST coparent_accept` 4126, `POST coparent_end` 4172, `POST delete_account` 4185 |
| payments through Stripe (step P7) | `POST stripe_hook` 4198, `GET sponsored` 4206, `POST sponsored_hit` 4220, `POST premium_free` 4239 |
| directors | `GET claimed` 4256, `GET photo` 4273, `GET extras` 4297 |
| notifications | `GET push_key` 4306, `POST push_on` 4313, `POST push_off` 4331, `POST push_mode` 4341, `POST push_test` 4350, `POST push_run` 4362 |
| reviews (scaling plan, Phase 6) | `POST review_add` 4410, `GET review_check` 4456, `GET told_check` 4472, `GET photo_look` 4487 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 4508, `POST claim_code_finish` 4554 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 4594, `POST mail_out` 4604, `POST mail_sent` 4624, `POST outreach_copy` 4641, `POST ask` 4649, `POST extra_save` 4686, `POST extra_drop` 4775, `POST photo_add` 4784, `POST photo_drop` 4831, `GET claims` 4845, `POST mgr_mail` 4851, `POST claim_add` 4861, `POST claim_drop` 4913, `POST premium_ask` 4923, `POST space_set` 4948, `POST edit_add` 4964 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 4985 |
| a profile | `GET profile` 5056, `GET plan_keys` 5064 |
| the passport | `GET passport` 5091, `POST passport_save` 5095, `POST passport_reset` 5122, `POST school_save` 5141, `POST grades_save` 5151, `POST ages_save` 5164, `POST kids_save` 5178, `POST week_save` 5205, `POST week_delete` 5224, `POST summer_save` 5239, `POST summer_delete` 5249, `POST daysoff_save` 5256, `POST daysoff_delete` 5266, `POST share_one` 5274 |
| groups | `POST group_create` 5319, `POST group_peek` 5337, `POST group_join` 5350, `POST invite_add` 5396, `POST invite_remove` 5419, `POST kid_save` 5430, `POST sync` 5460, `POST kid_delete` 5488, `GET group` 5496, `POST member_decide` 5522, `POST group_leave` 5545, `POST group_code` 5556, `POST group_rename` 5565, `POST group_delete` 5575 |
