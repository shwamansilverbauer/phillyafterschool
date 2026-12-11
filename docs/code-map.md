# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (7982 lines)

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
| 3624–3698 | share groups (accounts, class codes) | `premiumMode` 3629, `REQUESTS` 3637, `REQUEST_RULES` 3644, `PM_PRICE` 3654, `PM_PAY` 3664, `STRIPE_CONF` 3679 |
| 3699–3757 | what each planner looks like, for someone who hasn't signed in | `planExample` 3704 |
| 3758–3972 | the planners, for someone who hasn't signed in | `showIcon` 3779, `miniArt` 3801, `heroCta` 3803, `showExample` 3806, `planShow` 3905, `groupsAttrs` 3972 |
| 3973–4080 | directors | `baseDomain` 3979, `claimMode` 3981, `daysSince` 4004, `staleTold` 4005, `asksFor` 4006, `programTile` 4012, `claimListings` 4018, `listingFields` 4027, `notPostedWords` 4036, `listingTools` 4037, `photoSlot` 4046, `premiumSlot` 4049, `spaceSlot` 4051, `askSlot` 4056, `askRowSlot` 4064, `claimedMark` 4071, `jumpNav` 4073, `accountHoods` 4075, `groupsScript` 4080 |
| 4081–4335 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4085, `artChip` 4087, `artBox` 4088, `artKid` 4090, `artYearRibbon` 4093, `artPencil` 4103, `artListingKept` 4105, `artStar` 4141, `artBulb` 4142, `artPin` 4143, `artCloudQ` 4144, `artRow` 4146, `accountArt` 4149, `accountPage` 4231, `profilePage` 4316, `movedPage` 4328 |
| 4336–5566 | for the people who manage a program | `CLAIM_GETS` 4338, `CLAIM_GETS_ALL` 4339, `claimDemo` 4347, `directorsPage` 4387, `premiumPage` 4468, `claimWhyOptions` 4613, `claimWords` 4614, `editClaimsPhp` 4633, `tell` 4779, `groupsInfo` 4971, `joinPage` 4976, `groupPage` 4995, `groupsApiPhp` 5007, `queuePhp` 5021, `mailPhp` 5024, `contentPhp` 5027, `MODERATION` 5030, `emailHidden` 5045, `phpCopy` 5054, `boardPage` 5076, `rvNames` 5289, `reviewPage` 5290, `reviewPolicyPage` 5377, `reviewThanksPage` 5423, `reviewNoScriptPhp` 5435, `reviewPhp` 5445, `fail` 5457, `field` 5463, `one_line` 5468 |
| 5567–5649 | sending mail | `pas_mail_key` 5573, `pas_mail_via` 5581, `pas_mail_note` 5583, `pas_mail_state` 5596, `pas_mail_week` 5601, `pas_mail_kind` 5609, `pas_postmark` 5612, `pas_mail_via` 5641, `pas_mail_note` 5642, `pas_mail_state` 5643, `pas_mail_week` 5644, `pas_mail_kind` 5645, `pas_postmark` 5646, `mailerPhp` 5648 |
| 5650–6193 | edit mode | `editAuthPhp` 5701, `edit_key` 5706, `edit_db` 5722, `edit_account` 5750, `edit_admin` 5773, `edit_row_can` 5781, `edit_editor` 5790, `edit_signed_in` 5807, `edit_owner` 5811, `edit_can` 5815, `edit_can_any` 5823, `edit_pages` 5830, `edit_open` 5838, `editSignInPage` 5845, `editIndexPhp` 5859, `editStatsPhp` 5882, `editRequestsPhp` 6021, `editEmailsPage` 6098, `editEmailsPhp` 6109, `editPage` 6118, `editPhp` 6178, `ghPhp` 6192 |
| 6194–6268 | the research runs' queue | `editQueuePhp` 6195 |
| 6269–6319 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 6275, `editAutopilotPage` 6278, `editNeedsPhp` 6297, `editAutopilotPhp` 6298, `switchesConfig` 6301, `editSwitchesPhp` 6309, `editHomePhp` 6310, `editPeoplePhp` 6313 |
| 6320–6345 | summer camps | `OUTSIDE_AREA` 6341, `campAreas` 6342, `vouchLine` 6344, `seasonPill` 6345 |
| 6346–6412 | summer schedule | `lowCost` 6360, `utcDay` 6368, `plusDays` 6369, `mondayOf` 6370, `campWeeks` 6371, `summerPlan` 6398 |
| 6413–6418 | my kids' calendar | — |
| 6419–6835 | Kids' Playground | `mapHood` 6441, `HOOD_AREA` 6501, `mapArea` 6513, `mapAreas` 6514, `surpriseHoods` 6531, `kidsStar` 6568, `kidsDot` 6569, `kidsIcon` 6660, `bingoCard` 6669, `actHits` 6726, `kidsData` 6740, `kidsDataV` 6773, `kidsShowcase` 6778, `kidsHow` 6806, `kidsPage` 6817 |
| 6836–6954 | Account Features | `FEATS` 6840, `featArt` 6843, `featPage` 6875 |
| 6955–7367 | the planners in one place | `schedulesPage` 6957, `todoPage` 7025, `calendarPage` 7064, `summerSchedulePage` 7196, `summerWeeksPage` 7316 |
| 7368–7595 | a page per summer camp | `campPath` 7370, `campLink` 7372, `campAsListing` 7374, `campAges` 7375, `campPrice` 7376, `campHoursShort` 7377, `campWeeksShort` 7378, `summerBlock` 7382, `campPage` 7415, `campMovedPage` 7474, `summerCampsPage` 7488, `sponsoredPage` 7539, `freeCampsPage` 7563 |
| 7596–7670 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 7603, `followMini` 7609, `datesPage` 7615 |
| 7671–7706 | weekend classes | `weekendAreas` 7676, `weekendByArea` 7677, `weekendRow` 7678, `weekendPage` 7683 |
| 7707–7796 | all programs | `allProgramsPage` 7712, `notFoundPage` 7790 |
| 7797–7982 | write | `write` 7799 |

## src/server/groups-api.php (5572 lines)

The accounts API. `build.mjs` writes it into the site as `groups/api.php`, with its settings filled in. Functions
first, then the 100 routes, which live in one `switch` on the method and action.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–88 | (top of the file) | `out` 83, `fail` 84, `b64` 85, `h` 86, `now` 87 |
| 89–320 | where things are kept | `data_dir` 90, `secret` 95, `db` 109, `seal_existing` 273, `q` 289, `row` 290, `val` 291, `bump` 293, `tidy` 298 |
| 321–363 | a copy of the database, once a day | `today_ny` 327, `backup_dir` 328, `last_backup` 329, `backup` 334 |
| 364–492 | a copy off the host, once a day | `offsite_repo` 376, `offsite_token` 377, `offsite_gh` 382, `offsite_key` 395, `offsite_seal` 396, `offsite_open` 401, `offsite_counts` 409, `offsite_state` 419, `offsite_photos_left` 425, `offsite_fail` 433, `offsite_run` 434 |
| 493–499 | slowing down guessing and floods | `who` 494, `too_many` 495, `note` 498 |
| 500–544 | the request | `str` 525, `first_name` 531, `person_name` 536, `group_name` 540 |
| 545–574 | who is signed in | `set_session_cookie` 546, `session_ends` 550, `current_user` 553, `need_user` 569 |
| 575–632 | email | `send_mail` 579, `t` 607, `paras` 614, `email_html` 619 |
| 633–653 | group codes | `new_code` 634, `tidy_code` 640, `code_mac` 641, `code_seal` 642, `code_open` 647 |
| 654–679 | what is kept about a child is encrypted in the file | `seal_key` 662, `seal` 663, `unseal` 670, `by_name` 678 |
| 680–708 | a child's week | `programs` 681, `schools` 694, `school_names` 695, `hoods` 704 |
| 709–732 | a phone number for texts | `phone_clean` 713, `phone_show` 718, `phone_set` 722 |
| 733–986 | following and favorites | `mark_name` 737, `stop_code` 748, `stop_hash` 753, `stop_mark` 754, `muted` 760, `follow_kinds` 763, `only_mark` 770, `follow_on` 774, `follow_off` 788, `follow_off_all` 794, `fav_on` 798, `marks_out` 806, `clean_week` 821, `week_from_full` 841, `week_kid` 855, `week_count` 860, `week_follow` 862, `week_shares` 870, `clean_week_full` 881, `week_out` 906, `grade_list` 909, `kids_list` 911, `clean_summer` 921, `summer_out` 941, `clean_daysoff` 953, `daysoff_out` 976 |
| 987–1269 | the passport | `school_year` 1009, `passport_key` 1014, `passport_clean` 1015, `passport_kid` 1073, `passport_row` 1079, `passport_data` 1085, `passport_suggest` 1091, `passport_out` 1145, `program_pins` 1157, `passport_favs` 1171, `profile_out` 1177, `kid_out` 1183, `membership` 1187, `invited` 1193, `not_invited` 1196, `invite_out` 1199, `send_invite` 1206, `invite_one` 1239, `need_owner` 1251, `my_groups` 1256, `ready` 1268 |
| 1270–1390 | co-parents | `home_id` 1279, `household` 1280, `in_list` 1286, `home_user` 1287, `named` 1292, `coparent_out` 1294, `send_coparent_invite` 1313, `me_out` 1331, `has_family` 1346, `is_admin` 1354, `team_pages` 1363, `role_of` 1387 |
| 1391–1424 | directors | `listings` 1395, `base_domain` 1400, `email_domain` 1405, `stats_of` 1410 |
| 1425–1614 | notifications on a phone or computer (web push) | `meta_get` 1430, `meta_set` 1431, `b64u_dec` 1432, `ec_point` 1436, `vapid` 1440, `push_endpoint_ok` 1460, `push_state` 1470, `push_send` 1476, `push_to_user` 1518, `push_feed` 1529, `push_due` 1537, `push_note` 1570, `push_run` 1587 |
| 1615–1769 | premium listings | `premium_mode` 1619, `is_premium` 1624, `holds` 1631, `premium_shows` 1635, `photos_public` 1640, `photos_of` 1645, `social_url` 1654, `post_url` 1669, `extra_live` 1674, `extras_out` 1681, `stats_more` 1694, `premium_out` 1712, `claim_out` 1732, `space_of` 1761, `photo_live` 1766, `photo_file` 1769 |
| 1770–1898 | a manager's own fields | `manager_fields_mode` 1782, `claim_by_domain` 1784, `lf_time` 1789, `lf_day_names` 1794, `told_sum` 1802, `lf_apply` 1818, `repo_json` 1852, `lf_publish` 1858, `my_claims` 1894 |
| 1899–1933 | asking for a school that isn't covered yet | `school_ask_on` 1903, `tell_owner` 1928 |
| 1934–2120 | asks | `request_on` 1950, `request_rule` 1958, `request_serves` 1966, `request_home` 1972, `request_days` 1977, `request_answer_of` 1982, `request_view` 1988, `request_make` 2002, `requests_out` 2027, `requests_for_listing` 2036, `requests_tell` 2060, `requests_run` 2096 |
| 2121–2325 | emails to the people who run a listing | `listing_url` 2128, `listing_plain` 2129, `mgr_holders` 2131, `mgr_send` 2141, `mgr_prompt` 2154, `mgr_plural` 2175, `mgr_numbers` 2177, `mgr_run` 2191 |
| 2326–2387 | a new account | `owner_note_mode` 2333, `signup_note` 2340, `signup_named` 2352, `signup_catchup` 2359, `signup_digest` 2368 |
| 2388–2705 | the private queue (scaling plan, Phase 2) | `ops_repo` 2414, `queue_ctx` 2415, `queue_run` 2424, `queue_outcomes` 2440, `queue_apply` 2473, `review_after_outcome` 2515, `queue_settle_proposal` 2521, `queue_merges` 2528, `queue_tell` 2554, `queue_reply` 2573, `answer_copies_on` 2586, `answer_copy` 2587, `queue_missing_words` 2606, `queue_reply_parts` 2615 |
| 2706–2974 | the mailbox (scaling plan, Phase 5) | `people_mail` 2720, `outreach_mode` 2727, `mail_key` 2735, `mail_shared_key` 2737, `mail_auth` 2746, `mail_id_str` 2754, `mail_text_in` 2756, `mail_first_name` 2762, `mail_store` 2765, `mail_draft` 2819, `mail_after_outcome` 2836, `mail_answer` 2847, `mail_answer_text` 2856, `mail_beat` 2900, `mail_state` 2916, `outreach_copy` 2930 |
| 2975–3086 | reviews and what managers add (scaling plan, Phase 6) | `mod_cfg` 2981, `mod_private` 2982, `review_fresh_mode` 2985, `listing_names` 2990, `content_mode` 2993, `claim_code_on` 3000, `mask_email` 3006, `content_decisions` 3011, `content_apply` 3041, `content_publish` 3066 |
| 3087–3336 | payments through Stripe, and the Sponsored page (step P7) | `stripe_secret` 3101, `stripe_verify` 3108, `stripe_link_kind` 3124, `stripe_listing` 3131, `stripe_period_end` 3133, `stripe_invoice_sub` 3139, `premium_by_stripe` 3145, `premium_sweep` 3154, `claim_holders` 3164, `premium_billing` 3165, `stripe_tell` 3172, `stripe_apply` 3204, `stripe_hook` 3254, `sponsor_on` 3277, `day_text` 3279, `sponsor_season` 3282, `sponsor_test_kind` 3291, `sponsor_own_season` 3298, `sponsor_paid` 3305, `sponsor_taken_off` 3308, `sponsor_keys` 3311, `sponsor_out` 3325 |
| 3337–3690 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 3345, `ap_github_ready` 3352, `summary_on` 3353, `owner_push` 3360, `publish_watch` 3373, `sum_plural` 3396, `sum_when` 3397, `owner_summary` 3399, `sign_in` 3571, `http_get` 3604, `google_email` 3617, `edit_key_state` 3642, `edit_key_out` 3677, `year_end` 3682 |
| 3691–5572 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 3696 |
| is everything working? | `GET health` 3713 |
| signing in | `POST login_start` 3723, `POST login_finish` 3752, `POST login_google` 3776, `POST email_start` 3787, `POST email_finish` 3814, `GET me` 3849, `GET school_ask` 3857, `POST school_ask` 3863, `POST logout` 3871, `POST logout_all` 3878, `POST set_name` 3886, `POST basics` 3897, `POST phone_save` 3918, `POST hood_save` 3926 |
| following and favorites | `GET marks` 3936, `POST follow` 3943 |
| asks (Phase 14, Part 1) | `POST request_add` 3957, `POST request_stop` 3963, `POST request_answer` 3972 |
| stopping from an email, with no sign-in | `GET stopped` 3991, `POST stop` 4003, `POST unmute` 4034, `POST follow_synced` 4043, `POST follow_clear` 4056, `POST fav` 4062, `POST listed` 4075 |
| co-parents | `POST coparent_invite` 4084, `POST coparent_resend` 4098, `POST coparent_cancel` 4107, `POST coparent_accept` 4113, `POST coparent_end` 4159, `POST delete_account` 4172 |
| payments through Stripe (step P7) | `POST stripe_hook` 4185, `GET sponsored` 4193, `POST sponsored_hit` 4207, `POST premium_free` 4226 |
| directors | `GET claimed` 4243, `GET photo` 4260, `GET extras` 4284 |
| notifications | `GET push_key` 4293, `POST push_on` 4300, `POST push_off` 4318, `POST push_mode` 4328, `POST push_test` 4337, `POST push_run` 4349 |
| reviews (scaling plan, Phase 6) | `POST review_add` 4397, `GET review_check` 4443, `GET told_check` 4459, `GET photo_look` 4474 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 4495, `POST claim_code_finish` 4541 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 4581, `POST mail_out` 4591, `POST mail_sent` 4611, `POST outreach_copy` 4628, `POST ask` 4636, `POST extra_save` 4673, `POST extra_drop` 4762, `POST photo_add` 4771, `POST photo_drop` 4818, `GET claims` 4832, `POST mgr_mail` 4838, `POST claim_add` 4848, `POST claim_drop` 4900, `POST premium_ask` 4910, `POST space_set` 4935, `POST edit_add` 4951 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 4972 |
| a profile | `GET profile` 5043, `GET plan_keys` 5051 |
| the passport | `GET passport` 5078, `POST passport_save` 5082, `POST passport_reset` 5109, `POST school_save` 5128, `POST grades_save` 5138, `POST ages_save` 5151, `POST kids_save` 5165, `POST week_save` 5192, `POST week_delete` 5211, `POST summer_save` 5226, `POST summer_delete` 5236, `POST daysoff_save` 5243, `POST daysoff_delete` 5253, `POST share_one` 5261 |
| groups | `POST group_create` 5306, `POST group_peek` 5324, `POST group_join` 5337, `POST invite_add` 5383, `POST invite_remove` 5406, `POST kid_save` 5417, `POST sync` 5447, `POST kid_delete` 5475, `GET group` 5483, `POST member_decide` 5509, `POST group_leave` 5532, `POST group_code` 5543, `POST group_rename` 5552, `POST group_delete` 5562 |
