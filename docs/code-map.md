# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (8303 lines)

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
| 1071–1129 | ↳ sign-up dates for someone signed in ("datesNeedAccount"; docs/pages.md… | `dateLocked` 1078, `gatedCls` 1079, `lockLinks` 1081, `datesLock` 1084, `gatedLd` 1093, `withGatedLd` 1094, `datesHtml` 1100, `nextTermHtml` 1104, `average` 1111, `reviewItems` 1112, `reviewsBlock` 1114, `sourceLinks` 1122, `programPath` 1123, `fullName` 1125 |
| 1130–1166 | neighborhoods | `hoodSlug` 1133, `dayLabel` 1135, `daySlug` 1136, `dayPath` 1137, `schoolHoods` 1138, `programHoods` 1139, `hoods` 1141, `hoodPath` 1148, `hoodLinks` 1149, `plural` 1150, `schoolRow` 1153, `haystack` 1163 |
| 1167–1284 | where things are | `coordsOf` 1173, `milesApart` 1180, `placesOf` 1183, `NEAR_HOODS` 1193, `milesFrom` 1237, `milesText` 1238, `kindsOf` 1239, `saysHelp` 1244, `offersHelp` 1245, `costKinds` 1246, `freeOnlyFor` 1250, `schoolRun` 1253, `campOnly` 1258, `clubGrades` 1260, `clubsOfType` 1261, `clubDays` 1263, `clubBrief` 1264, `clubsByType` 1265, `itemAttrs` 1267, `typeTags` 1268, `mini` 1271, `servedLines` 1273, `programRow` 1277 |
| 1285–1453 | one row for every list | `offBreaks` 1293, `campAgeList` 1299, `shapeFor` 1300, `listRow` 1304, `heroGo` 1337, `planLine` 1340, `nearRow` 1351, `nearMap` 1352, `sortedSchools` 1361, `focusOn` 1362, `schoolSelect` 1363, `focusCard` 1364, `filterBar` 1390, `bulb` 1451, `noMatch` 1452 |
| 1454–1488 | program card | `card` 1455 |
| 1489–1491 | a page per program | `listNames` 1490 |
| 1492–1503 | dates by email | `longDay` 1501, `sendOn` 1503 |
| 1504–1531 | ↳ this week at a school | `weekMonday` 1508, `schoolWeek` 1512, `weekLabel` 1528, `thisMonday` 1530 |
| 1532–1842 | ↳ when did each date reach the site? | `phillyDay` 1538, `firstSeen` 1539, `postedOn` 1562, `dayAfter` 1563, `signupItems` 1574, `noteDays` 1588, `mailUrl` 1590, `mailLink` 1592, `leadPart` 1606, `lateAlertItems` 1652, `alertsFeed` 1682, `alertsBox` 1693, `followBox` 1729, `datesBox` 1753, `stopPage` 1756, `alertsPage` 1768, `servedBy` 1792, `servedSummary` 1794, `servedPills` 1803, `programAddress` 1807, `programTitle` 1817, `fold` 1838 |
| 1843–2071 | a program's page | `campOf` 1848, `partsOf` 1850, `runsStrip` 1852, `kindSection` 1853, `offDatesHtml` 1859, `spotItem` 1883, `spotlight` 1885, `programPage` 1894, `programsPage` 2050 |
| 2072–2161 | program types | `KIND_LIST` 2077, `ofKind` 2079, `typeCount` 2080, `liveTypes` 2081, `typeChips` 2082, `kindSections` 2085, `shapedAll` 2092, `typeSections` 2097, `pageNav` 2110, `typesPage` 2111, `typePage` 2121 |
| 2162–2187 | by day of the week | `byDayPage` 2164 |
| 2188–2196 | pages | `forSchool` 2189, `schoolChecked` 2192, `tally` 2193, `clock` 2194, `gradeSpan` 2195 |
| 2197–2247 | the school finder | `streetKey` 2199, `milesBetween` 2200, `finderData` 2205, `finderBox` 2219, `schoolsPage` 2227 |
| 2248–2717 | a page for each school that isn't covered yet | `uncoveredPath` 2257, `nearTo` 2258, `milesPill` 2259, `nearbyFor` 2260, `askPanel` 2272, `uncoveredSchoolPage` 2285, `uncoveredIndexed` 2342, `schoolRequestPage` 2345, `schoolRequestPhp` 2369, `schoolWeekSection` 2381, `schoolPage` 2419, `placeData` 2512, `placeInput` 2513, `offOption` 2516, `heroSearch` 2517, `homePage` 2542, `neighborhoodsPage` 2620, `neighborhoodPage` 2648 |
| 2718–3324 | terms of use | `termsPage` 2722, `privacyPage` 2818, `supportPage` 2977, `aboutPage` 3003, `suggestPage` 3076, `ideasPage` 3164, `ideasThanksPage` 3203, `thanksPage` 3209, `sendPhp` 3217, `fail` 3224, `field` 3230, `one_line` 3235 |
| 3325–3442 | contact | `contactPage` 3326, `contactThanksPage` 3376, `contactPhp` 3381, `fail` 3388, `field` 3394, `one_line` 3399 |
| 3443 | days off | — |
| 3444–3701 | a page for each day, or break, that school is closed | `fullDay` 3449, `monthDay` 3450, `dayOffPage` 3451, `daysOffBits` 3527, `offFacts` 3557, `headsUpBox` 3564, `dayCampsPage` 3568, `daysOffPage` 3610 |
| 3702–3779 | share groups (accounts, class codes) | `premiumMode` 3707, `REQUESTS` 3715, `REQUEST_RULES` 3722, `PM_PRICE` 3732, `PM_PAY` 3742, `STRIPE_CONF` 3757 |
| 3780–3838 | what each planner looks like, for someone who hasn't signed in | `planExample` 3785 |
| 3839–4053 | the planners, for someone who hasn't signed in | `showIcon` 3860, `miniArt` 3882, `heroCta` 3884, `showExample` 3887, `planShow` 3986, `groupsAttrs` 4053 |
| 4054–4161 | directors | `baseDomain` 4060, `claimMode` 4062, `daysSince` 4085, `staleTold` 4086, `asksFor` 4087, `programTile` 4093, `claimListings` 4099, `listingFields` 4108, `notPostedWords` 4117, `listingTools` 4118, `photoSlot` 4127, `premiumSlot` 4130, `spaceSlot` 4132, `askSlot` 4137, `askRowSlot` 4145, `claimedMark` 4152, `jumpNav` 4154, `accountHoods` 4156, `groupsScript` 4161 |
| 4162–4416 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4166, `artChip` 4168, `artBox` 4169, `artKid` 4171, `artYearRibbon` 4174, `artPencil` 4184, `artListingKept` 4186, `artStar` 4222, `artBulb` 4223, `artPin` 4224, `artCloudQ` 4225, `artRow` 4227, `accountArt` 4230, `accountPage` 4312, `profilePage` 4397, `movedPage` 4409 |
| 4417–5866 | for the people who manage a program | `CLAIM_GETS` 4419, `CLAIM_GETS_ALL` 4420, `claimDemo` 4428, `directorsPage` 4468, `premiumPage` 4549, `claimWhyOptions` 4694, `claimWords` 4695, `editClaimsPhp` 4723, `cl_pager` 4885, `tell` 4932, `groupsInfo` 5256, `joinPage` 5261, `groupPage` 5280, `groupsApiPhp` 5292, `queuePhp` 5307, `mailPhp` 5310, `readbackPhp` 5314, `contentPhp` 5327, `MODERATION` 5330, `emailHidden` 5345, `phpCopy` 5354, `boardPage` 5376, `rvNames` 5589, `reviewPage` 5590, `reviewPolicyPage` 5677, `reviewThanksPage` 5723, `reviewNoScriptPhp` 5735, `reviewPhp` 5745, `fail` 5757, `field` 5763, `one_line` 5768 |
| 5867–5949 | sending mail | `pas_mail_key` 5873, `pas_mail_via` 5881, `pas_mail_note` 5883, `pas_mail_state` 5896, `pas_mail_week` 5901, `pas_mail_kind` 5909, `pas_postmark` 5912, `pas_mail_via` 5941, `pas_mail_note` 5942, `pas_mail_state` 5943, `pas_mail_week` 5944, `pas_mail_kind` 5945, `pas_postmark` 5946, `mailerPhp` 5948 |
| 5950–6495 | edit mode | `editAuthPhp` 6003, `edit_key` 6008, `edit_db` 6024, `edit_account` 6052, `edit_admin` 6075, `edit_row_can` 6083, `edit_editor` 6092, `edit_signed_in` 6109, `edit_owner` 6113, `edit_can` 6117, `edit_can_any` 6125, `edit_pages` 6132, `edit_open` 6140, `editSignInPage` 6147, `editIndexPhp` 6161, `editStatsPhp` 6184, `editRequestsPhp` 6323, `editEmailsPage` 6400, `editEmailsPhp` 6411, `editPage` 6420, `editPhp` 6480, `ghPhp` 6494 |
| 6496–6570 | the research runs' queue | `editQueuePhp` 6497 |
| 6571–6622 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 6577, `editAutopilotPage` 6580, `editNeedsPhp` 6599, `editAutopilotPhp` 6601, `switchesConfig` 6604, `editSwitchesPhp` 6612, `editHomePhp` 6613, `editPeoplePhp` 6616 |
| 6623–6648 | summer camps | `OUTSIDE_AREA` 6644, `campAreas` 6645, `vouchLine` 6647, `seasonPill` 6648 |
| 6649–6715 | summer schedule | `lowCost` 6663, `utcDay` 6671, `plusDays` 6672, `mondayOf` 6673, `campWeeks` 6674, `summerPlan` 6701 |
| 6716–6721 | my kids' calendar | — |
| 6722–7138 | Kids' Playground | `mapHood` 6744, `HOOD_AREA` 6804, `mapArea` 6816, `mapAreas` 6817, `surpriseHoods` 6834, `kidsStar` 6871, `kidsDot` 6872, `kidsIcon` 6963, `bingoCard` 6972, `actHits` 7029, `kidsData` 7043, `kidsDataV` 7076, `kidsShowcase` 7081, `kidsHow` 7109, `kidsPage` 7120 |
| 7139–7257 | Account Features | `FEATS` 7143, `featArt` 7146, `featPage` 7178 |
| 7258–7670 | the planners in one place | `schedulesPage` 7260, `todoPage` 7328, `calendarPage` 7367, `summerSchedulePage` 7499, `summerWeeksPage` 7619 |
| 7671–7912 | a page per summer camp | `campPath` 7673, `campLink` 7675, `campAsListing` 7677, `campAges` 7678, `campPrice` 7679, `campHoursShort` 7680, `campWeeksShort` 7681, `summerBlock` 7685, `campPage` 7725, `campMovedPage` 7786, `summerCampsPage` 7800, `sponsoredPage` 7851, `freeCampsPage` 7880 |
| 7913–7991 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 7920, `followMini` 7926, `datesPage` 7932 |
| 7992–8027 | weekend classes | `weekendAreas` 7997, `weekendByArea` 7998, `weekendRow` 7999, `weekendPage` 8004 |
| 8028–8117 | all programs | `allProgramsPage` 8033, `notFoundPage` 8111 |
| 8118–8303 | write | `write` 8120 |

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
