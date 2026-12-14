# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (8444 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–15 | (top of the file) | `readJson` 14 |
| 16–130 | switches | `switchOn` 62, `ageStep` 78, `gradesToAges` 80, `agesBetween` 81, `notPosted` 95, `typeIcon` 129 |
| 131–189 | site copy | `copyId` 137, `isRemoved` 141, `T` 142, `copyNow` 155, `emailCopy` 160, `dropEmpty` 173, `stamp` 181, `sharePagePath` 185, `sharePageStamp` 187 |
| 190–211 | helpers | `esc` 191, `link` 192, `expandGrades` 198, `longDate` 205, `checkedOn` 208, `checkedLine` 209, `telHref` 210 |
| 212–224 | validation | `isUrl` 224 |
| 225–615 | links out to programs | `outUrl` 233, `bareHost` 241, `ownHosts` 243, `howToRead` 329, `flat` 331, `namesSchool` 332, `checkList` 335, `isIso` 429, `okDays` 430, `kindError` 479, `reachMiles` 518, `CAMP_GUIDES` 523, `guideOf` 524 |
| 616–953 | page shell | `correctionHref` 631, `dayScene` 636, `weekendScene` 667, `summerScene` 700, `street` 726, `getAppDialog` 765, `layout` 789 |
| 954–959 | calendar files for registration dates | — |
| 960–1037 | ↳ days of the week, and days off | `daysText` 961, `daysLine` 962, `pickyDays` 963, `isoAdd` 964, `weekday` 965, `dayDate` 966, `closedDays` 968, `schoolOff` 976, `schoolLastDay` 977, `campsOn` 980, `nextOff` 989, `ordinal` 996, `ordDate` 997, `offSpan` 998, `lowerSeason` 999, `offAsk` 1000, `nextOffBar` 1001, `ymd` 1004, `nextDay` 1005, `shortDate` 1006, `upcomingDates` 1007, `dateKind` 1010, `kindTag` 1012, `calTitle` 1013, `calDetails` 1014, `gcalUrl` 1015, `icsFile` 1019 |
| 1038–1049 | reviews | `stars` 1039, `allReviewsFor` 1040, `reviewsFor` 1041, `kidReviewsFor` 1042, `gradeWord` 1043, `kidBy` 1045, `monthYear` 1046, `schoolShort` 1047 |
| 1050–1066 | pieces shared by the program card and the program page | `gradeText` 1051, `gradeStrip` 1052, `phoneLink` 1057, `contactHtml` 1058, `registerText` 1059 |
| 1067–1125 | ↳ sign-up dates for someone signed in ("datesNeedAccount"; docs/pages.md… | `dateLocked` 1074, `gatedCls` 1075, `lockLinks` 1077, `datesLock` 1080, `gatedLd` 1089, `withGatedLd` 1090, `datesHtml` 1096, `nextTermHtml` 1100, `average` 1107, `reviewItems` 1108, `reviewsBlock` 1110, `sourceLinks` 1118, `programPath` 1119, `fullName` 1121 |
| 1126–1162 | neighborhoods | `hoodSlug` 1129, `dayLabel` 1131, `daySlug` 1132, `dayPath` 1133, `schoolHoods` 1134, `programHoods` 1135, `hoods` 1137, `hoodPath` 1144, `hoodLinks` 1145, `plural` 1146, `schoolRow` 1149, `haystack` 1159 |
| 1163–1280 | where things are | `coordsOf` 1169, `milesApart` 1176, `placesOf` 1179, `NEAR_HOODS` 1189, `milesFrom` 1233, `milesText` 1234, `kindsOf` 1235, `saysHelp` 1240, `offersHelp` 1241, `costKinds` 1242, `freeOnlyFor` 1246, `schoolRun` 1249, `campOnly` 1254, `clubGrades` 1256, `clubsOfType` 1257, `clubDays` 1259, `clubBrief` 1260, `clubsByType` 1261, `itemAttrs` 1263, `typeTags` 1264, `mini` 1267, `servedLines` 1269, `programRow` 1273 |
| 1281–1449 | one row for every list | `offBreaks` 1289, `campAgeList` 1295, `shapeFor` 1296, `listRow` 1300, `heroGo` 1333, `planLine` 1336, `nearRow` 1347, `nearMap` 1348, `sortedSchools` 1357, `focusOn` 1358, `schoolSelect` 1359, `focusCard` 1360, `filterBar` 1386, `bulb` 1447, `noMatch` 1448 |
| 1450–1484 | program card | `card` 1451 |
| 1485–1487 | a page per program | `listNames` 1486 |
| 1488–1499 | dates by email | `longDay` 1497, `sendOn` 1499 |
| 1500–1527 | ↳ this week at a school | `weekMonday` 1504, `schoolWeek` 1508, `weekLabel` 1524, `thisMonday` 1526 |
| 1528–1838 | ↳ when did each date reach the site? | `phillyDay` 1534, `firstSeen` 1535, `postedOn` 1558, `dayAfter` 1559, `signupItems` 1570, `noteDays` 1584, `mailUrl` 1586, `mailLink` 1588, `leadPart` 1602, `lateAlertItems` 1648, `alertsFeed` 1678, `alertsBox` 1689, `followBox` 1725, `datesBox` 1749, `stopPage` 1752, `alertsPage` 1764, `servedBy` 1788, `servedSummary` 1790, `servedPills` 1799, `programAddress` 1803, `programTitle` 1813, `fold` 1834 |
| 1839–2067 | a program's page | `campOf` 1844, `partsOf` 1846, `runsStrip` 1848, `kindSection` 1849, `offDatesHtml` 1855, `spotItem` 1879, `spotlight` 1881, `programPage` 1890, `programsPage` 2046 |
| 2068–2157 | program types | `KIND_LIST` 2073, `ofKind` 2075, `typeCount` 2076, `liveTypes` 2077, `typeChips` 2078, `kindSections` 2081, `shapedAll` 2088, `typeSections` 2093, `pageNav` 2106, `typesPage` 2107, `typePage` 2117 |
| 2158–2183 | by day of the week | `byDayPage` 2160 |
| 2184–2192 | pages | `forSchool` 2185, `schoolChecked` 2188, `tally` 2189, `clock` 2190, `gradeSpan` 2191 |
| 2193–2243 | the school finder | `streetKey` 2195, `milesBetween` 2196, `finderData` 2201, `finderBox` 2215, `schoolsPage` 2223 |
| 2244–2713 | a page for each school that isn't covered yet | `uncoveredPath` 2253, `nearTo` 2254, `milesPill` 2255, `nearbyFor` 2256, `askPanel` 2268, `uncoveredSchoolPage` 2281, `uncoveredIndexed` 2338, `schoolRequestPage` 2341, `schoolRequestPhp` 2365, `schoolWeekSection` 2377, `schoolPage` 2415, `placeData` 2508, `placeInput` 2509, `offOption` 2512, `heroSearch` 2513, `homePage` 2538, `neighborhoodsPage` 2616, `neighborhoodPage` 2644 |
| 2714–3320 | terms of use | `termsPage` 2718, `privacyPage` 2814, `supportPage` 2973, `aboutPage` 2999, `suggestPage` 3072, `ideasPage` 3160, `ideasThanksPage` 3199, `thanksPage` 3205, `sendPhp` 3213, `fail` 3220, `field` 3226, `one_line` 3231 |
| 3321–3438 | contact | `contactPage` 3322, `contactThanksPage` 3372, `contactPhp` 3377, `fail` 3384, `field` 3390, `one_line` 3395 |
| 3439 | days off | — |
| 3440–3697 | a page for each day, or break, that school is closed | `fullDay` 3445, `monthDay` 3446, `dayOffPage` 3447, `daysOffBits` 3523, `offFacts` 3553, `headsUpBox` 3560, `dayCampsPage` 3564, `daysOffPage` 3606 |
| 3698–3775 | share groups (accounts, class codes) | `premiumMode` 3703, `REQUESTS` 3711, `REQUEST_RULES` 3718, `PM_PRICE` 3728, `PM_PAY` 3738, `STRIPE_CONF` 3753 |
| 3776–3834 | what each planner looks like, for someone who hasn't signed in | `planExample` 3781 |
| 3835–4049 | the planners, for someone who hasn't signed in | `showIcon` 3856, `miniArt` 3878, `heroCta` 3880, `showExample` 3883, `planShow` 3982, `groupsAttrs` 4049 |
| 4050–4157 | directors | `baseDomain` 4056, `claimMode` 4058, `daysSince` 4081, `staleTold` 4082, `asksFor` 4083, `programTile` 4089, `claimListings` 4095, `listingFields` 4104, `notPostedWords` 4113, `listingTools` 4114, `photoSlot` 4123, `premiumSlot` 4126, `spaceSlot` 4128, `askSlot` 4133, `askRowSlot` 4141, `claimedMark` 4148, `jumpNav` 4150, `accountHoods` 4152, `groupsScript` 4157 |
| 4158–4412 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4162, `artChip` 4164, `artBox` 4165, `artKid` 4167, `artYearRibbon` 4170, `artPencil` 4180, `artListingKept` 4182, `artStar` 4218, `artBulb` 4219, `artPin` 4220, `artCloudQ` 4221, `artRow` 4223, `accountArt` 4226, `accountPage` 4308, `profilePage` 4393, `movedPage` 4405 |
| 4413–5862 | for the people who manage a program | `CLAIM_GETS` 4415, `CLAIM_GETS_ALL` 4416, `claimDemo` 4424, `directorsPage` 4464, `premiumPage` 4545, `claimWhyOptions` 4690, `claimWords` 4691, `editClaimsPhp` 4719, `cl_pager` 4881, `tell` 4928, `groupsInfo` 5252, `joinPage` 5257, `groupPage` 5276, `groupsApiPhp` 5288, `queuePhp` 5303, `mailPhp` 5306, `readbackPhp` 5310, `contentPhp` 5323, `MODERATION` 5326, `emailHidden` 5341, `phpCopy` 5350, `boardPage` 5372, `rvNames` 5585, `reviewPage` 5586, `reviewPolicyPage` 5673, `reviewThanksPage` 5719, `reviewNoScriptPhp` 5731, `reviewPhp` 5741, `fail` 5753, `field` 5759, `one_line` 5764 |
| 5863–5945 | sending mail | `pas_mail_key` 5869, `pas_mail_via` 5877, `pas_mail_note` 5879, `pas_mail_state` 5892, `pas_mail_week` 5897, `pas_mail_kind` 5905, `pas_postmark` 5908, `pas_mail_via` 5937, `pas_mail_note` 5938, `pas_mail_state` 5939, `pas_mail_week` 5940, `pas_mail_kind` 5941, `pas_postmark` 5942, `mailerPhp` 5944 |
| 5946–6167 | edit mode | `teamGroups` 6019, `editAuthPhp` 6024, `edit_key` 6029, `edit_db` 6045, `edit_account` 6073, `edit_admin` 6096, `edit_row_can` 6104, `edit_editor` 6113, `edit_signed_in` 6130, `edit_owner` 6134, `edit_can` 6138, `edit_can_any` 6146, `edit_pages` 6153, `edit_open` 6161 |
| 6168–6635 | the admin's own frame (step A10 of the master plan; docs/setup.md, "Site… | `adminFramePhp` 6175, `admin_groups` 6179, `admin_counts` 6187, `admin_side` 6214, `adminLayout` 6237, `editSignInPage` 6288, `editIndexPhp` 6302, `editStatsPhp` 6325, `editRequestsPhp` 6464, `editEmailsPage` 6541, `editEmailsPhp` 6552, `editPage` 6561, `editPhp` 6620, `ghPhp` 6634 |
| 6636–6710 | the research runs' queue | `editQueuePhp` 6637 |
| 6711–6762 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 6717, `editAutopilotPage` 6720, `editNeedsPhp` 6739, `editAutopilotPhp` 6741, `switchesConfig` 6744, `editSwitchesPhp` 6752, `editHomePhp` 6753, `editPeoplePhp` 6756 |
| 6763–6788 | summer camps | `OUTSIDE_AREA` 6784, `campAreas` 6785, `vouchLine` 6787, `seasonPill` 6788 |
| 6789–6855 | summer schedule | `lowCost` 6803, `utcDay` 6811, `plusDays` 6812, `mondayOf` 6813, `campWeeks` 6814, `summerPlan` 6841 |
| 6856–6861 | my kids' calendar | — |
| 6862–7278 | Kids' Playground | `mapHood` 6884, `HOOD_AREA` 6944, `mapArea` 6956, `mapAreas` 6957, `surpriseHoods` 6974, `kidsStar` 7011, `kidsDot` 7012, `kidsIcon` 7103, `bingoCard` 7112, `actHits` 7169, `kidsData` 7183, `kidsDataV` 7216, `kidsShowcase` 7221, `kidsHow` 7249, `kidsPage` 7260 |
| 7279–7397 | Account Features | `FEATS` 7283, `featArt` 7286, `featPage` 7318 |
| 7398–7810 | the planners in one place | `schedulesPage` 7400, `todoPage` 7468, `calendarPage` 7507, `summerSchedulePage` 7639, `summerWeeksPage` 7759 |
| 7811–8052 | a page per summer camp | `campPath` 7813, `campLink` 7815, `campAsListing` 7817, `campAges` 7818, `campPrice` 7819, `campHoursShort` 7820, `campWeeksShort` 7821, `summerBlock` 7825, `campPage` 7865, `campMovedPage` 7926, `summerCampsPage` 7940, `sponsoredPage` 7991, `freeCampsPage` 8020 |
| 8053–8131 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 8060, `followMini` 8066, `datesPage` 8072 |
| 8132–8167 | weekend classes | `weekendAreas` 8137, `weekendByArea` 8138, `weekendRow` 8139, `weekendPage` 8144 |
| 8168–8257 | all programs | `allProgramsPage` 8173, `notFoundPage` 8251 |
| 8258–8444 | write | `write` 8260 |

## src/server/groups-api.php (5942 lines)

The accounts API. `build.mjs` writes it into the site as `groups/api.php`, with its settings filled in. Functions
first, then the 103 routes, which live in one `switch` on the method and action.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–88 | (top of the file) | `out` 83, `fail` 84, `b64` 85, `h` 86, `now` 87 |
| 89–329 | where things are kept | `data_dir` 90, `secret` 95, `db` 109, `seal_existing` 282, `q` 298, `row` 299, `val` 300, `bump` 302, `tidy` 307 |
| 330–372 | a copy of the database, once a day | `today_ny` 336, `backup_dir` 337, `last_backup` 338, `backup` 343 |
| 373–501 | a copy off the host, once a day | `offsite_repo` 385, `offsite_token` 386, `offsite_gh` 391, `offsite_key` 404, `offsite_seal` 405, `offsite_open` 410, `offsite_counts` 418, `offsite_state` 428, `offsite_photos_left` 434, `offsite_fail` 442, `offsite_run` 443 |
| 502–508 | slowing down guessing and floods | `who` 503, `too_many` 504, `note` 507 |
| 509–553 | the request | `str` 534, `first_name` 540, `person_name` 545, `group_name` 549 |
| 554–583 | who is signed in | `set_session_cookie` 555, `session_ends` 559, `current_user` 562, `need_user` 578 |
| 584–641 | email | `send_mail` 588, `t` 616, `paras` 623, `email_html` 628 |
| 642–662 | group codes | `new_code` 643, `tidy_code` 649, `code_mac` 650, `code_seal` 651, `code_open` 656 |
| 663–688 | what is kept about a child is encrypted in the file | `seal_key` 671, `seal` 672, `unseal` 679, `by_name` 687 |
| 689–717 | a child's week | `programs` 690, `schools` 703, `school_names` 704, `hoods` 713 |
| 718–741 | a phone number for texts | `phone_clean` 722, `phone_show` 727, `phone_set` 731 |
| 742–995 | following and favorites | `mark_name` 746, `stop_code` 757, `stop_hash` 762, `stop_mark` 763, `muted` 769, `follow_kinds` 772, `only_mark` 779, `follow_on` 783, `follow_off` 797, `follow_off_all` 803, `fav_on` 807, `marks_out` 815, `clean_week` 830, `week_from_full` 850, `week_kid` 864, `week_count` 869, `week_follow` 871, `week_shares` 879, `clean_week_full` 890, `week_out` 915, `grade_list` 918, `kids_list` 920, `clean_summer` 930, `summer_out` 950, `clean_daysoff` 962, `daysoff_out` 985 |
| 996–1278 | the passport | `school_year` 1018, `passport_key` 1023, `passport_clean` 1024, `passport_kid` 1082, `passport_row` 1088, `passport_data` 1094, `passport_suggest` 1100, `passport_out` 1154, `program_pins` 1166, `passport_favs` 1180, `profile_out` 1186, `kid_out` 1192, `membership` 1196, `invited` 1202, `not_invited` 1205, `invite_out` 1208, `send_invite` 1215, `invite_one` 1248, `need_owner` 1260, `my_groups` 1265, `ready` 1277 |
| 1279–1399 | co-parents | `home_id` 1288, `household` 1289, `in_list` 1295, `home_user` 1296, `named` 1301, `coparent_out` 1303, `send_coparent_invite` 1322, `me_out` 1340, `has_family` 1355, `is_admin` 1363, `team_pages` 1372, `role_of` 1396 |
| 1400–1433 | directors | `listings` 1404, `base_domain` 1409, `email_domain` 1414, `stats_of` 1419 |
| 1434–1623 | notifications on a phone or computer (web push) | `meta_get` 1439, `meta_set` 1440, `b64u_dec` 1441, `ec_point` 1445, `vapid` 1449, `push_endpoint_ok` 1469, `push_state` 1479, `push_send` 1485, `push_to_user` 1527, `push_feed` 1538, `push_due` 1546, `push_note` 1579, `push_run` 1596 |
| 1624–1786 | premium listings | `premium_mode` 1628, `is_premium` 1633, `holds` 1640, `premium_shows` 1644, `photos_public` 1649, `photos_of` 1654, `social_url` 1663, `post_url` 1678, `extra_live` 1683, `extras_out` 1690, `stats_more` 1703, `premium_out` 1721, `claim_out` 1741, `space_of` 1778, `photo_live` 1783, `photo_file` 1786 |
| 1787–1903 | a manager's own fields | `manager_fields_mode` 1802, `claim_by_domain` 1804, `lf_time` 1809, `lf_day_names` 1814, `told_sum` 1823, `lf_apply` 1830, `repo_json` 1837, `lf_publish` 1844, `my_claims` 1899 |
| 1904–2096 | a manager's written update, read back to them (step M1) | `readback_on` 1913, `readback_days` 1914, `readback_runs` 1915, `readback_ctx` 1917, `readback_state` 1922, `readback_says` 1935, `readback_files` 1940, `readback_take` 1966, `readback_tell_owner` 1994, `readback_token` 2006, `readback_check` 2008, `readback_mail` 2015, `readback_sweep` 2048, `readback_confirm` 2062, `readback_fix` 2084, `readback_out` 2092 |
| 2097–2133 | asking for a school that isn't covered yet | `school_ask_on` 2101, `tell_owner` 2128 |
| 2134–2320 | asks | `request_on` 2150, `request_rule` 2158, `request_serves` 2166, `request_home` 2172, `request_days` 2177, `request_answer_of` 2182, `request_view` 2188, `request_make` 2202, `requests_out` 2227, `requests_for_listing` 2236, `requests_tell` 2260, `requests_run` 2296 |
| 2321–2525 | emails to the people who run a listing | `listing_url` 2328, `listing_plain` 2329, `mgr_holders` 2331, `mgr_send` 2341, `mgr_prompt` 2354, `mgr_plural` 2375, `mgr_numbers` 2377, `mgr_run` 2391 |
| 2526–2587 | a new account | `owner_note_mode` 2533, `signup_note` 2540, `signup_named` 2552, `signup_catchup` 2559, `signup_digest` 2568 |
| 2588–2915 | the private queue (scaling plan, Phase 2) | `ops_repo` 2616, `queue_ctx` 2617, `queue_run` 2626, `queue_outcomes` 2644, `queue_apply` 2677, `review_after_outcome` 2719, `queue_settle_proposal` 2725, `queue_merges` 2734, `queue_tell` 2762, `queue_reply` 2782, `answer_copies_on` 2795, `answer_copy` 2796, `queue_missing_words` 2815, `queue_reply_parts` 2824 |
| 2916–3184 | the mailbox (scaling plan, Phase 5) | `people_mail` 2930, `outreach_mode` 2937, `mail_key` 2945, `mail_shared_key` 2947, `mail_auth` 2956, `mail_id_str` 2964, `mail_text_in` 2966, `mail_first_name` 2972, `mail_store` 2975, `mail_draft` 3029, `mail_after_outcome` 3046, `mail_answer` 3057, `mail_answer_text` 3066, `mail_beat` 3110, `mail_state` 3126, `outreach_copy` 3140 |
| 3185–3296 | reviews and what managers add (scaling plan, Phase 6) | `mod_cfg` 3191, `mod_private` 3192, `review_fresh_mode` 3195, `listing_names` 3200, `content_mode` 3203, `claim_code_on` 3210, `mask_email` 3216, `content_decisions` 3221, `content_apply` 3251, `content_publish` 3276 |
| 3297–3548 | payments through Stripe, and the Sponsored page (step P7) | `stripe_secret` 3311, `stripe_verify` 3318, `stripe_link_kind` 3334, `stripe_listing` 3341, `stripe_period_end` 3343, `stripe_invoice_sub` 3349, `premium_by_stripe` 3355, `premium_sweep` 3364, `claim_holders` 3374, `premium_billing` 3375, `stripe_tell` 3382, `stripe_apply` 3414, `stripe_hook` 3464, `sponsor_on` 3488, `day_text` 3490, `sponsor_season` 3493, `sponsor_test_kind` 3502, `sponsor_own_season` 3509, `sponsor_paid` 3517, `sponsor_taken_off` 3520, `sponsor_keys` 3523, `sponsor_out` 3537 |
| 3549–3993 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 3557, `ap_github_ready` 3564, `summary_on` 3565, `owner_push` 3572, `publish_watch` 3585, `code_watch` 3610, `code_review_run` 3631, `code_review_files` 3639, `code_review_queue` 3664, `sum_plural` 3689, `sum_when` 3690, `owner_summary` 3692, `sign_in` 3874, `http_get` 3907, `google_email` 3920, `edit_key_state` 3945, `edit_key_out` 3980, `year_end` 3985 |
| 3994–5942 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 3999 |
| is everything working? | `GET health` 4016 |
| signing in | `POST login_start` 4026, `POST login_finish` 4055, `POST login_google` 4079, `POST email_start` 4090, `POST email_finish` 4117, `GET me` 4152, `GET school_ask` 4160, `POST school_ask` 4166, `POST logout` 4174, `POST logout_all` 4181, `POST set_name` 4189, `POST basics` 4200, `POST phone_save` 4221, `POST hood_save` 4229 |
| following and favorites | `GET marks` 4239, `POST follow` 4246 |
| asks (Phase 14, Part 1) | `POST request_add` 4260, `POST request_stop` 4266, `POST request_answer` 4275 |
| stopping from an email, with no sign-in | `GET stopped` 4294, `POST stop` 4306, `POST unmute` 4337, `POST follow_synced` 4346, `POST follow_clear` 4359, `POST fav` 4365, `POST listed` 4378 |
| co-parents | `POST coparent_invite` 4387, `POST coparent_resend` 4401, `POST coparent_cancel` 4410, `POST coparent_accept` 4416, `POST coparent_end` 4462, `POST delete_account` 4475 |
| payments through Stripe (step P7) | `POST stripe_hook` 4488, `GET sponsored` 4496, `POST sponsored_hit` 4510, `POST premium_free` 4529 |
| directors | `GET claimed` 4546, `GET photo` 4563, `GET extras` 4587 |
| notifications | `GET push_key` 4596, `POST push_on` 4603, `POST push_off` 4621, `POST push_mode` 4631, `POST push_test` 4640, `POST push_run` 4652 |
| reviews (scaling plan, Phase 6) | `POST review_add` 4703, `GET review_check` 4749, `GET told_check` 4767, `GET code_check` 4788 |
| a manager's update, read back to them (step M1) | `GET readback_view` 4802, `POST readback_answer` 4810, `GET photo_look` 4841 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 4862, `POST claim_code_finish` 4908 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 4948, `POST mail_out` 4958, `POST mail_sent` 4978, `POST outreach_copy` 4995, `POST ask` 5003, `POST extra_save` 5040, `POST extra_drop` 5129, `POST photo_add` 5138, `POST photo_drop` 5185, `GET claims` 5199, `POST mgr_mail` 5205, `POST claim_add` 5215, `POST claim_drop` 5267, `POST premium_ask` 5277, `POST space_set` 5302, `POST edit_add` 5318 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 5341 |
| a profile | `GET profile` 5413, `GET plan_keys` 5421 |
| the passport | `GET passport` 5448, `POST passport_save` 5452, `POST passport_reset` 5479, `POST school_save` 5498, `POST grades_save` 5508, `POST ages_save` 5521, `POST kids_save` 5535, `POST week_save` 5562, `POST week_delete` 5581, `POST summer_save` 5596, `POST summer_delete` 5606, `POST daysoff_save` 5613, `POST daysoff_delete` 5623, `POST share_one` 5631 |
| groups | `POST group_create` 5676, `POST group_peek` 5694, `POST group_join` 5707, `POST invite_add` 5753, `POST invite_remove` 5776, `POST kid_save` 5787, `POST sync` 5817, `POST kid_delete` 5845, `GET group` 5853, `POST member_decide` 5879, `POST group_leave` 5902, `POST group_code` 5913, `POST group_rename` 5922, `POST group_delete` 5932 |
