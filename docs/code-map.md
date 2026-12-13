# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (8318 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–15 | (top of the file) | `readJson` 14 |
| 16–130 | switches | `switchOn` 62, `ageStep` 78, `gradesToAges` 80, `agesBetween` 81, `notPosted` 95, `typeIcon` 129 |
| 131–189 | site copy | `copyId` 137, `isRemoved` 141, `T` 142, `copyNow` 155, `emailCopy` 160, `dropEmpty` 173, `stamp` 181, `sharePagePath` 185, `sharePageStamp` 187 |
| 190–211 | helpers | `esc` 191, `link` 192, `expandGrades` 198, `longDate` 205, `checkedOn` 208, `checkedLine` 209, `telHref` 210 |
| 212–224 | validation | `isUrl` 224 |
| 225–615 | links out to programs | `outUrl` 233, `bareHost` 241, `ownHosts` 243, `howToRead` 329, `flat` 331, `namesSchool` 332, `checkList` 335, `isIso` 429, `okDays` 430, `kindError` 479, `reachMiles` 518, `CAMP_GUIDES` 523, `guideOf` 524 |
| 616–957 | page shell | `correctionHref` 631, `dayScene` 636, `weekendScene` 667, `summerScene` 700, `street` 726, `getAppDialog` 765, `layout` 789 |
| 958–963 | calendar files for registration dates | — |
| 964–1041 | ↳ days of the week, and days off | `daysText` 965, `daysLine` 966, `pickyDays` 967, `isoAdd` 968, `weekday` 969, `dayDate` 970, `closedDays` 972, `schoolOff` 980, `schoolLastDay` 981, `campsOn` 984, `nextOff` 993, `ordinal` 1000, `ordDate` 1001, `offSpan` 1002, `lowerSeason` 1003, `offAsk` 1004, `nextOffBar` 1005, `ymd` 1008, `nextDay` 1009, `shortDate` 1010, `upcomingDates` 1011, `dateKind` 1014, `kindTag` 1016, `calTitle` 1017, `calDetails` 1018, `gcalUrl` 1019, `icsFile` 1023 |
| 1042–1053 | reviews | `stars` 1043, `allReviewsFor` 1044, `reviewsFor` 1045, `kidReviewsFor` 1046, `gradeWord` 1047, `kidBy` 1049, `monthYear` 1050, `schoolShort` 1051 |
| 1054–1070 | pieces shared by the program card and the program page | `gradeText` 1055, `gradeStrip` 1056, `phoneLink` 1061, `contactHtml` 1062, `registerText` 1063 |
| 1071–1127 | ↳ sign-up dates for someone signed in only ("datesNeedAccount"; docs/pages.md… | `gatedCls` 1077, `lockLinks` 1079, `datesLock` 1082, `gatedLd` 1092, `withGatedLd` 1093, `datesHtml` 1099, `nextTermHtml` 1103, `average` 1109, `reviewItems` 1110, `reviewsBlock` 1112, `sourceLinks` 1120, `programPath` 1121, `fullName` 1123 |
| 1128–1164 | neighborhoods | `hoodSlug` 1131, `dayLabel` 1133, `daySlug` 1134, `dayPath` 1135, `schoolHoods` 1136, `programHoods` 1137, `hoods` 1139, `hoodPath` 1146, `hoodLinks` 1147, `plural` 1148, `schoolRow` 1151, `haystack` 1161 |
| 1165–1282 | where things are | `coordsOf` 1171, `milesApart` 1178, `placesOf` 1181, `NEAR_HOODS` 1191, `milesFrom` 1235, `milesText` 1236, `kindsOf` 1237, `saysHelp` 1242, `offersHelp` 1243, `costKinds` 1244, `freeOnlyFor` 1248, `schoolRun` 1251, `campOnly` 1256, `clubGrades` 1258, `clubsOfType` 1259, `clubDays` 1261, `clubBrief` 1262, `clubsByType` 1263, `itemAttrs` 1265, `typeTags` 1266, `mini` 1269, `servedLines` 1271, `programRow` 1275 |
| 1283–1451 | one row for every list | `offBreaks` 1291, `campAgeList` 1297, `shapeFor` 1298, `listRow` 1302, `heroGo` 1335, `planLine` 1338, `nearRow` 1349, `nearMap` 1350, `sortedSchools` 1359, `focusOn` 1360, `schoolSelect` 1361, `focusCard` 1362, `filterBar` 1388, `bulb` 1449, `noMatch` 1450 |
| 1452–1486 | program card | `card` 1453 |
| 1487–1489 | a page per program | `listNames` 1488 |
| 1490–1501 | dates by email | `longDay` 1499, `sendOn` 1501 |
| 1502–1529 | ↳ this week at a school | `weekMonday` 1506, `schoolWeek` 1510, `weekLabel` 1526, `thisMonday` 1528 |
| 1530–1840 | ↳ when did each date reach the site? | `phillyDay` 1536, `firstSeen` 1537, `postedOn` 1560, `dayAfter` 1561, `signupItems` 1572, `noteDays` 1586, `mailUrl` 1588, `mailLink` 1590, `leadPart` 1604, `lateAlertItems` 1650, `alertsFeed` 1680, `alertsBox` 1691, `followBox` 1727, `datesBox` 1751, `stopPage` 1754, `alertsPage` 1766, `servedBy` 1790, `servedSummary` 1792, `servedPills` 1801, `programAddress` 1805, `programTitle` 1815, `fold` 1836 |
| 1841–2069 | a program's page | `campOf` 1846, `partsOf` 1848, `runsStrip` 1850, `kindSection` 1851, `offDatesHtml` 1857, `spotItem` 1881, `spotlight` 1883, `programPage` 1892, `programsPage` 2048 |
| 2070–2159 | program types | `KIND_LIST` 2075, `ofKind` 2077, `typeCount` 2078, `liveTypes` 2079, `typeChips` 2080, `kindSections` 2083, `shapedAll` 2090, `typeSections` 2095, `pageNav` 2108, `typesPage` 2109, `typePage` 2119 |
| 2160–2185 | by day of the week | `byDayPage` 2162 |
| 2186–2194 | pages | `forSchool` 2187, `schoolChecked` 2190, `tally` 2191, `clock` 2192, `gradeSpan` 2193 |
| 2195–2245 | the school finder | `streetKey` 2197, `milesBetween` 2198, `finderData` 2203, `finderBox` 2217, `schoolsPage` 2225 |
| 2246–2714 | a page for each school that isn't covered yet | `uncoveredPath` 2255, `nearTo` 2256, `milesPill` 2257, `nearbyFor` 2258, `askPanel` 2270, `uncoveredSchoolPage` 2283, `uncoveredIndexed` 2340, `schoolRequestPage` 2343, `schoolRequestPhp` 2367, `schoolWeekSection` 2379, `schoolPage` 2417, `placeData` 2510, `placeInput` 2511, `offOption` 2514, `heroSearch` 2515, `homePage` 2540, `neighborhoodsPage` 2617, `neighborhoodPage` 2645 |
| 2715–3321 | terms of use | `termsPage` 2719, `privacyPage` 2815, `supportPage` 2974, `aboutPage` 3000, `suggestPage` 3073, `ideasPage` 3161, `ideasThanksPage` 3200, `thanksPage` 3206, `sendPhp` 3214, `fail` 3221, `field` 3227, `one_line` 3232 |
| 3322–3439 | contact | `contactPage` 3323, `contactThanksPage` 3373, `contactPhp` 3378, `fail` 3385, `field` 3391, `one_line` 3396 |
| 3440 | days off | — |
| 3441–3698 | a page for each day, or break, that school is closed | `fullDay` 3446, `monthDay` 3447, `dayOffPage` 3448, `daysOffBits` 3524, `offFacts` 3554, `headsUpBox` 3561, `dayCampsPage` 3565, `daysOffPage` 3607 |
| 3699–3776 | share groups (accounts, class codes) | `premiumMode` 3704, `REQUESTS` 3712, `REQUEST_RULES` 3719, `PM_PRICE` 3729, `PM_PAY` 3739, `STRIPE_CONF` 3754 |
| 3777–3835 | what each planner looks like, for someone who hasn't signed in | `planExample` 3782 |
| 3836–4050 | the planners, for someone who hasn't signed in | `showIcon` 3857, `miniArt` 3879, `heroCta` 3881, `showExample` 3884, `planShow` 3983, `groupsAttrs` 4050 |
| 4051–4158 | directors | `baseDomain` 4057, `claimMode` 4059, `daysSince` 4082, `staleTold` 4083, `asksFor` 4084, `programTile` 4090, `claimListings` 4096, `listingFields` 4105, `notPostedWords` 4114, `listingTools` 4115, `photoSlot` 4124, `premiumSlot` 4127, `spaceSlot` 4129, `askSlot` 4134, `askRowSlot` 4142, `claimedMark` 4149, `jumpNav` 4151, `accountHoods` 4153, `groupsScript` 4158 |
| 4159–4413 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4163, `artChip` 4165, `artBox` 4166, `artKid` 4168, `artYearRibbon` 4171, `artPencil` 4181, `artListingKept` 4183, `artStar` 4219, `artBulb` 4220, `artPin` 4221, `artCloudQ` 4222, `artRow` 4224, `accountArt` 4227, `accountPage` 4309, `profilePage` 4394, `movedPage` 4406 |
| 4414–5863 | for the people who manage a program | `CLAIM_GETS` 4416, `CLAIM_GETS_ALL` 4417, `claimDemo` 4425, `directorsPage` 4465, `premiumPage` 4546, `claimWhyOptions` 4691, `claimWords` 4692, `editClaimsPhp` 4720, `cl_pager` 4882, `tell` 4929, `groupsInfo` 5253, `joinPage` 5258, `groupPage` 5277, `groupsApiPhp` 5289, `queuePhp` 5304, `mailPhp` 5307, `readbackPhp` 5311, `contentPhp` 5324, `MODERATION` 5327, `emailHidden` 5342, `phpCopy` 5351, `boardPage` 5373, `rvNames` 5586, `reviewPage` 5587, `reviewPolicyPage` 5674, `reviewThanksPage` 5720, `reviewNoScriptPhp` 5732, `reviewPhp` 5742, `fail` 5754, `field` 5760, `one_line` 5765 |
| 5864–5946 | sending mail | `pas_mail_key` 5870, `pas_mail_via` 5878, `pas_mail_note` 5880, `pas_mail_state` 5893, `pas_mail_week` 5898, `pas_mail_kind` 5906, `pas_postmark` 5909, `pas_mail_via` 5938, `pas_mail_note` 5939, `pas_mail_state` 5940, `pas_mail_week` 5941, `pas_mail_kind` 5942, `pas_postmark` 5943, `mailerPhp` 5945 |
| 5947–6492 | edit mode | `editAuthPhp` 6000, `edit_key` 6005, `edit_db` 6021, `edit_account` 6049, `edit_admin` 6072, `edit_row_can` 6080, `edit_editor` 6089, `edit_signed_in` 6106, `edit_owner` 6110, `edit_can` 6114, `edit_can_any` 6122, `edit_pages` 6129, `edit_open` 6137, `editSignInPage` 6144, `editIndexPhp` 6158, `editStatsPhp` 6181, `editRequestsPhp` 6320, `editEmailsPage` 6397, `editEmailsPhp` 6408, `editPage` 6417, `editPhp` 6477, `ghPhp` 6491 |
| 6493–6567 | the research runs' queue | `editQueuePhp` 6494 |
| 6568–6619 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 6574, `editAutopilotPage` 6577, `editNeedsPhp` 6596, `editAutopilotPhp` 6598, `switchesConfig` 6601, `editSwitchesPhp` 6609, `editHomePhp` 6610, `editPeoplePhp` 6613 |
| 6620–6645 | summer camps | `OUTSIDE_AREA` 6641, `campAreas` 6642, `vouchLine` 6644, `seasonPill` 6645 |
| 6646–6712 | summer schedule | `lowCost` 6660, `utcDay` 6668, `plusDays` 6669, `mondayOf` 6670, `campWeeks` 6671, `summerPlan` 6698 |
| 6713–6718 | my kids' calendar | — |
| 6719–7135 | Kids' Playground | `mapHood` 6741, `HOOD_AREA` 6801, `mapArea` 6813, `mapAreas` 6814, `surpriseHoods` 6831, `kidsStar` 6868, `kidsDot` 6869, `kidsIcon` 6960, `bingoCard` 6969, `actHits` 7026, `kidsData` 7040, `kidsDataV` 7073, `kidsShowcase` 7078, `kidsHow` 7106, `kidsPage` 7117 |
| 7136–7254 | Account Features | `FEATS` 7140, `featArt` 7143, `featPage` 7175 |
| 7255–7667 | the planners in one place | `schedulesPage` 7257, `todoPage` 7325, `calendarPage` 7364, `summerSchedulePage` 7496, `summerWeeksPage` 7616 |
| 7668–7908 | a page per summer camp | `campPath` 7670, `campLink` 7672, `campAsListing` 7674, `campAges` 7675, `campPrice` 7676, `campHoursShort` 7677, `campWeeksShort` 7678, `summerBlock` 7682, `campPage` 7721, `campMovedPage` 7782, `summerCampsPage` 7796, `sponsoredPage` 7847, `freeCampsPage` 7876 |
| 7909–8006 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 7916, `followMini` 7922, `datesPage` 7928 |
| 8007–8042 | weekend classes | `weekendAreas` 8012, `weekendByArea` 8013, `weekendRow` 8014, `weekendPage` 8019 |
| 8043–8132 | all programs | `allProgramsPage` 8048, `notFoundPage` 8126 |
| 8133–8318 | write | `write` 8135 |

## src/server/groups-api.php (5836 lines)

The accounts API. `build.mjs` writes it into the site as `groups/api.php`, with its settings filled in. Functions
first, then the 102 routes, which live in one `switch` on the method and action.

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
| 3549–3902 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 3557, `ap_github_ready` 3564, `summary_on` 3565, `owner_push` 3572, `publish_watch` 3585, `sum_plural` 3608, `sum_when` 3609, `owner_summary` 3611, `sign_in` 3783, `http_get` 3816, `google_email` 3829, `edit_key_state` 3854, `edit_key_out` 3889, `year_end` 3894 |
| 3903–5836 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 3908 |
| is everything working? | `GET health` 3925 |
| signing in | `POST login_start` 3935, `POST login_finish` 3964, `POST login_google` 3988, `POST email_start` 3999, `POST email_finish` 4026, `GET me` 4061, `GET school_ask` 4069, `POST school_ask` 4075, `POST logout` 4083, `POST logout_all` 4090, `POST set_name` 4098, `POST basics` 4109, `POST phone_save` 4130, `POST hood_save` 4138 |
| following and favorites | `GET marks` 4148, `POST follow` 4155 |
| asks (Phase 14, Part 1) | `POST request_add` 4169, `POST request_stop` 4175, `POST request_answer` 4184 |
| stopping from an email, with no sign-in | `GET stopped` 4203, `POST stop` 4215, `POST unmute` 4246, `POST follow_synced` 4255, `POST follow_clear` 4268, `POST fav` 4274, `POST listed` 4287 |
| co-parents | `POST coparent_invite` 4296, `POST coparent_resend` 4310, `POST coparent_cancel` 4319, `POST coparent_accept` 4325, `POST coparent_end` 4371, `POST delete_account` 4384 |
| payments through Stripe (step P7) | `POST stripe_hook` 4397, `GET sponsored` 4405, `POST sponsored_hit` 4419, `POST premium_free` 4438 |
| directors | `GET claimed` 4455, `GET photo` 4472, `GET extras` 4496 |
| notifications | `GET push_key` 4505, `POST push_on` 4512, `POST push_off` 4530, `POST push_mode` 4540, `POST push_test` 4549, `POST push_run` 4561 |
| reviews (scaling plan, Phase 6) | `POST review_add` 4610, `GET review_check` 4656, `GET told_check` 4674 |
| a manager's update, read back to them (step M1) | `GET readback_view` 4696, `POST readback_answer` 4704, `GET photo_look` 4735 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 4756, `POST claim_code_finish` 4802 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 4842, `POST mail_out` 4852, `POST mail_sent` 4872, `POST outreach_copy` 4889, `POST ask` 4897, `POST extra_save` 4934, `POST extra_drop` 5023, `POST photo_add` 5032, `POST photo_drop` 5079, `GET claims` 5093, `POST mgr_mail` 5099, `POST claim_add` 5109, `POST claim_drop` 5161, `POST premium_ask` 5171, `POST space_set` 5196, `POST edit_add` 5212 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 5235 |
| a profile | `GET profile` 5307, `GET plan_keys` 5315 |
| the passport | `GET passport` 5342, `POST passport_save` 5346, `POST passport_reset` 5373, `POST school_save` 5392, `POST grades_save` 5402, `POST ages_save` 5415, `POST kids_save` 5429, `POST week_save` 5456, `POST week_delete` 5475, `POST summer_save` 5490, `POST summer_delete` 5500, `POST daysoff_save` 5507, `POST daysoff_delete` 5517, `POST share_one` 5525 |
| groups | `POST group_create` 5570, `POST group_peek` 5588, `POST group_join` 5601, `POST invite_add` 5647, `POST invite_remove` 5670, `POST kid_save` 5681, `POST sync` 5711, `POST kid_delete` 5739, `GET group` 5747, `POST member_decide` 5773, `POST group_leave` 5796, `POST group_code` 5807, `POST group_rename` 5816, `POST group_delete` 5826 |
