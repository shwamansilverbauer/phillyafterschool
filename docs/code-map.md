# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (8242 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–15 | (top of the file) | `readJson` 14 |
| 16–126 | switches | `switchOn` 58, `ageStep` 74, `gradesToAges` 76, `agesBetween` 77, `notPosted` 91, `typeIcon` 125 |
| 127–185 | site copy | `copyId` 133, `isRemoved` 137, `T` 138, `copyNow` 151, `emailCopy` 156, `dropEmpty` 169, `stamp` 177, `sharePagePath` 181, `sharePageStamp` 183 |
| 186–207 | helpers | `esc` 187, `link` 188, `expandGrades` 194, `longDate` 201, `checkedOn` 204, `checkedLine` 205, `telHref` 206 |
| 208–220 | validation | `isUrl` 220 |
| 221–611 | links out to programs | `outUrl` 229, `bareHost` 237, `ownHosts` 239, `howToRead` 325, `flat` 327, `namesSchool` 328, `checkList` 331, `isIso` 425, `okDays` 426, `kindError` 475, `reachMiles` 514, `CAMP_GUIDES` 519, `guideOf` 520 |
| 612–952 | page shell | `correctionHref` 627, `dayScene` 632, `weekendScene` 663, `summerScene` 696, `street` 722, `getAppDialog` 761, `layout` 785 |
| 953–958 | calendar files for registration dates | — |
| 959–1036 | ↳ days of the week, and days off | `daysText` 960, `daysLine` 961, `pickyDays` 962, `isoAdd` 963, `weekday` 964, `dayDate` 965, `closedDays` 967, `schoolOff` 975, `schoolLastDay` 976, `campsOn` 979, `nextOff` 988, `ordinal` 995, `ordDate` 996, `offSpan` 997, `lowerSeason` 998, `offAsk` 999, `nextOffBar` 1000, `ymd` 1003, `nextDay` 1004, `shortDate` 1005, `upcomingDates` 1006, `dateKind` 1009, `kindTag` 1011, `calTitle` 1012, `calDetails` 1013, `gcalUrl` 1014, `icsFile` 1018 |
| 1037–1048 | reviews | `stars` 1038, `allReviewsFor` 1039, `reviewsFor` 1040, `kidReviewsFor` 1041, `gradeWord` 1042, `kidBy` 1044, `monthYear` 1045, `schoolShort` 1046 |
| 1049–1085 | pieces shared by the program card and the program page | `gradeText` 1050, `gradeStrip` 1051, `phoneLink` 1056, `contactHtml` 1057, `registerText` 1058, `datesHtml` 1066, `average` 1067, `reviewItems` 1068, `reviewsBlock` 1070, `sourceLinks` 1078, `programPath` 1079, `fullName` 1081 |
| 1086–1122 | neighborhoods | `hoodSlug` 1089, `dayLabel` 1091, `daySlug` 1092, `dayPath` 1093, `schoolHoods` 1094, `programHoods` 1095, `hoods` 1097, `hoodPath` 1104, `hoodLinks` 1105, `plural` 1106, `schoolRow` 1109, `haystack` 1119 |
| 1123–1240 | where things are | `coordsOf` 1129, `milesApart` 1136, `placesOf` 1139, `NEAR_HOODS` 1149, `milesFrom` 1193, `milesText` 1194, `kindsOf` 1195, `saysHelp` 1200, `offersHelp` 1201, `costKinds` 1202, `freeOnlyFor` 1206, `schoolRun` 1209, `campOnly` 1214, `clubGrades` 1216, `clubsOfType` 1217, `clubDays` 1219, `clubBrief` 1220, `clubsByType` 1221, `itemAttrs` 1223, `typeTags` 1224, `mini` 1227, `servedLines` 1229, `programRow` 1233 |
| 1241–1409 | one row for every list | `offBreaks` 1249, `campAgeList` 1255, `shapeFor` 1256, `listRow` 1260, `heroGo` 1293, `planLine` 1296, `nearRow` 1307, `nearMap` 1308, `sortedSchools` 1317, `focusOn` 1318, `schoolSelect` 1319, `focusCard` 1320, `filterBar` 1346, `bulb` 1407, `noMatch` 1408 |
| 1410–1444 | program card | `card` 1411 |
| 1445–1447 | a page per program | `listNames` 1446 |
| 1448–1459 | dates by email | `longDay` 1457, `sendOn` 1459 |
| 1460–1487 | ↳ this week at a school | `weekMonday` 1464, `schoolWeek` 1468, `weekLabel` 1484, `thisMonday` 1486 |
| 1488–1798 | ↳ when did each date reach the site? | `phillyDay` 1494, `firstSeen` 1495, `postedOn` 1518, `dayAfter` 1519, `signupItems` 1530, `noteDays` 1544, `mailUrl` 1546, `mailLink` 1548, `leadPart` 1562, `lateAlertItems` 1608, `alertsFeed` 1638, `alertsBox` 1649, `followBox` 1685, `datesBox` 1709, `stopPage` 1712, `alertsPage` 1724, `servedBy` 1748, `servedSummary` 1750, `servedPills` 1759, `programAddress` 1763, `programTitle` 1773, `fold` 1794 |
| 1799–2027 | a program's page | `campOf` 1804, `partsOf` 1806, `runsStrip` 1808, `kindSection` 1809, `offDatesHtml` 1815, `spotItem` 1839, `spotlight` 1841, `programPage` 1850, `programsPage` 2006 |
| 2028–2117 | program types | `KIND_LIST` 2033, `ofKind` 2035, `typeCount` 2036, `liveTypes` 2037, `typeChips` 2038, `kindSections` 2041, `shapedAll` 2048, `typeSections` 2053, `pageNav` 2066, `typesPage` 2067, `typePage` 2077 |
| 2118–2143 | by day of the week | `byDayPage` 2120 |
| 2144–2152 | pages | `forSchool` 2145, `schoolChecked` 2148, `tally` 2149, `clock` 2150, `gradeSpan` 2151 |
| 2153–2203 | the school finder | `streetKey` 2155, `milesBetween` 2156, `finderData` 2161, `finderBox` 2175, `schoolsPage` 2183 |
| 2204–2670 | a page for each school that isn't covered yet | `uncoveredPath` 2213, `nearTo` 2214, `milesPill` 2215, `nearbyFor` 2216, `askPanel` 2228, `uncoveredSchoolPage` 2241, `uncoveredIndexed` 2298, `schoolRequestPage` 2301, `schoolRequestPhp` 2325, `schoolWeekSection` 2337, `schoolPage` 2373, `placeData` 2466, `placeInput` 2467, `offOption` 2470, `heroSearch` 2471, `homePage` 2496, `neighborhoodsPage` 2573, `neighborhoodPage` 2601 |
| 2671–3277 | terms of use | `termsPage` 2675, `privacyPage` 2771, `supportPage` 2930, `aboutPage` 2956, `suggestPage` 3029, `ideasPage` 3117, `ideasThanksPage` 3156, `thanksPage` 3162, `sendPhp` 3170, `fail` 3177, `field` 3183, `one_line` 3188 |
| 3278–3395 | contact | `contactPage` 3279, `contactThanksPage` 3329, `contactPhp` 3334, `fail` 3341, `field` 3347, `one_line` 3352 |
| 3396 | days off | — |
| 3397–3654 | a page for each day, or break, that school is closed | `fullDay` 3402, `monthDay` 3403, `dayOffPage` 3404, `daysOffBits` 3480, `offFacts` 3510, `headsUpBox` 3517, `dayCampsPage` 3521, `daysOffPage` 3563 |
| 3655–3729 | share groups (accounts, class codes) | `premiumMode` 3660, `REQUESTS` 3668, `REQUEST_RULES` 3675, `PM_PRICE` 3685, `PM_PAY` 3695, `STRIPE_CONF` 3710 |
| 3730–3788 | what each planner looks like, for someone who hasn't signed in | `planExample` 3735 |
| 3789–4003 | the planners, for someone who hasn't signed in | `showIcon` 3810, `miniArt` 3832, `heroCta` 3834, `showExample` 3837, `planShow` 3936, `groupsAttrs` 4003 |
| 4004–4111 | directors | `baseDomain` 4010, `claimMode` 4012, `daysSince` 4035, `staleTold` 4036, `asksFor` 4037, `programTile` 4043, `claimListings` 4049, `listingFields` 4058, `notPostedWords` 4067, `listingTools` 4068, `photoSlot` 4077, `premiumSlot` 4080, `spaceSlot` 4082, `askSlot` 4087, `askRowSlot` 4095, `claimedMark` 4102, `jumpNav` 4104, `accountHoods` 4106, `groupsScript` 4111 |
| 4112–4366 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4116, `artChip` 4118, `artBox` 4119, `artKid` 4121, `artYearRibbon` 4124, `artPencil` 4134, `artListingKept` 4136, `artStar` 4172, `artBulb` 4173, `artPin` 4174, `artCloudQ` 4175, `artRow` 4177, `accountArt` 4180, `accountPage` 4262, `profilePage` 4347, `movedPage` 4359 |
| 4367–5816 | for the people who manage a program | `CLAIM_GETS` 4369, `CLAIM_GETS_ALL` 4370, `claimDemo` 4378, `directorsPage` 4418, `premiumPage` 4499, `claimWhyOptions` 4644, `claimWords` 4645, `editClaimsPhp` 4673, `cl_pager` 4835, `tell` 4882, `groupsInfo` 5206, `joinPage` 5211, `groupPage` 5230, `groupsApiPhp` 5242, `queuePhp` 5257, `mailPhp` 5260, `readbackPhp` 5264, `contentPhp` 5277, `MODERATION` 5280, `emailHidden` 5295, `phpCopy` 5304, `boardPage` 5326, `rvNames` 5539, `reviewPage` 5540, `reviewPolicyPage` 5627, `reviewThanksPage` 5673, `reviewNoScriptPhp` 5685, `reviewPhp` 5695, `fail` 5707, `field` 5713, `one_line` 5718 |
| 5817–5899 | sending mail | `pas_mail_key` 5823, `pas_mail_via` 5831, `pas_mail_note` 5833, `pas_mail_state` 5846, `pas_mail_week` 5851, `pas_mail_kind` 5859, `pas_postmark` 5862, `pas_mail_via` 5891, `pas_mail_note` 5892, `pas_mail_state` 5893, `pas_mail_week` 5894, `pas_mail_kind` 5895, `pas_postmark` 5896, `mailerPhp` 5898 |
| 5900–6445 | edit mode | `editAuthPhp` 5953, `edit_key` 5958, `edit_db` 5974, `edit_account` 6002, `edit_admin` 6025, `edit_row_can` 6033, `edit_editor` 6042, `edit_signed_in` 6059, `edit_owner` 6063, `edit_can` 6067, `edit_can_any` 6075, `edit_pages` 6082, `edit_open` 6090, `editSignInPage` 6097, `editIndexPhp` 6111, `editStatsPhp` 6134, `editRequestsPhp` 6273, `editEmailsPage` 6350, `editEmailsPhp` 6361, `editPage` 6370, `editPhp` 6430, `ghPhp` 6444 |
| 6446–6520 | the research runs' queue | `editQueuePhp` 6447 |
| 6521–6572 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 6527, `editAutopilotPage` 6530, `editNeedsPhp` 6549, `editAutopilotPhp` 6551, `switchesConfig` 6554, `editSwitchesPhp` 6562, `editHomePhp` 6563, `editPeoplePhp` 6566 |
| 6573–6598 | summer camps | `OUTSIDE_AREA` 6594, `campAreas` 6595, `vouchLine` 6597, `seasonPill` 6598 |
| 6599–6665 | summer schedule | `lowCost` 6613, `utcDay` 6621, `plusDays` 6622, `mondayOf` 6623, `campWeeks` 6624, `summerPlan` 6651 |
| 6666–6671 | my kids' calendar | — |
| 6672–7088 | Kids' Playground | `mapHood` 6694, `HOOD_AREA` 6754, `mapArea` 6766, `mapAreas` 6767, `surpriseHoods` 6784, `kidsStar` 6821, `kidsDot` 6822, `kidsIcon` 6913, `bingoCard` 6922, `actHits` 6979, `kidsData` 6993, `kidsDataV` 7026, `kidsShowcase` 7031, `kidsHow` 7059, `kidsPage` 7070 |
| 7089–7207 | Account Features | `FEATS` 7093, `featArt` 7096, `featPage` 7128 |
| 7208–7620 | the planners in one place | `schedulesPage` 7210, `todoPage` 7278, `calendarPage` 7317, `summerSchedulePage` 7449, `summerWeeksPage` 7569 |
| 7621–7855 | a page per summer camp | `campPath` 7623, `campLink` 7625, `campAsListing` 7627, `campAges` 7628, `campPrice` 7629, `campHoursShort` 7630, `campWeeksShort` 7631, `summerBlock` 7635, `campPage` 7668, `campMovedPage` 7729, `summerCampsPage` 7743, `sponsoredPage` 7794, `freeCampsPage` 7823 |
| 7856–7930 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 7863, `followMini` 7869, `datesPage` 7875 |
| 7931–7966 | weekend classes | `weekendAreas` 7936, `weekendByArea` 7937, `weekendRow` 7938, `weekendPage` 7943 |
| 7967–8056 | all programs | `allProgramsPage` 7972, `notFoundPage` 8050 |
| 8057–8242 | write | `write` 8059 |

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
