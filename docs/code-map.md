# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (8467 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–15 | (top of the file) | `readJson` 14 |
| 16–134 | switches | `switchOn` 66, `ageStep` 82, `gradesToAges` 84, `agesBetween` 85, `notPosted` 99, `typeIcon` 133 |
| 135–193 | site copy | `copyId` 141, `isRemoved` 145, `T` 146, `copyNow` 159, `emailCopy` 164, `dropEmpty` 177, `stamp` 185, `sharePagePath` 189, `sharePageStamp` 191 |
| 194–215 | helpers | `esc` 195, `link` 196, `expandGrades` 202, `longDate` 209, `checkedOn` 212, `checkedLine` 213, `telHref` 214 |
| 216–228 | validation | `isUrl` 228 |
| 229–619 | links out to programs | `outUrl` 237, `bareHost` 245, `ownHosts` 247, `howToRead` 333, `flat` 335, `namesSchool` 336, `checkList` 339, `isIso` 433, `okDays` 434, `kindError` 483, `reachMiles` 522, `CAMP_GUIDES` 527, `guideOf` 528 |
| 620–957 | page shell | `correctionHref` 635, `dayScene` 640, `weekendScene` 671, `summerScene` 704, `street` 730, `getAppDialog` 769, `layout` 793 |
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
| 4054–4174 | directors | `baseDomain` 4060, `claimMode` 4062, `daysSince` 4085, `staleTold` 4086, `asksFor` 4087, `programTile` 4093, `claimListings` 4099, `moreFields` 4110, `campMoreFields` 4117, `moreDates` 4118, `listingFields` 4121, `notPostedWords` 4130, `listingTools` 4131, `photoSlot` 4140, `premiumSlot` 4143, `spaceSlot` 4145, `askSlot` 4150, `askRowSlot` 4158, `claimedMark` 4165, `jumpNav` 4167, `accountHoods` 4169, `groupsScript` 4174 |
| 4175–4429 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4179, `artChip` 4181, `artBox` 4182, `artKid` 4184, `artYearRibbon` 4187, `artPencil` 4197, `artListingKept` 4199, `artStar` 4235, `artBulb` 4236, `artPin` 4237, `artCloudQ` 4238, `artRow` 4240, `accountArt` 4243, `accountPage` 4325, `profilePage` 4410, `movedPage` 4422 |
| 4430–5885 | for the people who manage a program | `CLAIM_GETS` 4432, `CLAIM_GETS_ALL` 4433, `claimDemo` 4441, `directorsPage` 4481, `premiumPage` 4562, `claimWhyOptions` 4707, `claimWords` 4708, `editClaimsPhp` 4736, `cl_pager` 4898, `tell` 4945, `groupsInfo` 5269, `joinPage` 5274, `groupPage` 5293, `groupsApiPhp` 5305, `queuePhp` 5320, `mailPhp` 5323, `readbackPhp` 5327, `contentPhp` 5346, `MODERATION` 5349, `emailHidden` 5364, `phpCopy` 5373, `boardPage` 5395, `rvNames` 5608, `reviewPage` 5609, `reviewPolicyPage` 5696, `reviewThanksPage` 5742, `reviewNoScriptPhp` 5754, `reviewPhp` 5764, `fail` 5776, `field` 5782, `one_line` 5787 |
| 5886–5968 | sending mail | `pas_mail_key` 5892, `pas_mail_via` 5900, `pas_mail_note` 5902, `pas_mail_state` 5915, `pas_mail_week` 5920, `pas_mail_kind` 5928, `pas_postmark` 5931, `pas_mail_via` 5960, `pas_mail_note` 5961, `pas_mail_state` 5962, `pas_mail_week` 5963, `pas_mail_kind` 5964, `pas_postmark` 5965, `mailerPhp` 5967 |
| 5969–6190 | edit mode | `teamGroups` 6042, `editAuthPhp` 6047, `edit_key` 6052, `edit_db` 6068, `edit_account` 6096, `edit_admin` 6119, `edit_row_can` 6127, `edit_editor` 6136, `edit_signed_in` 6153, `edit_owner` 6157, `edit_can` 6161, `edit_can_any` 6169, `edit_pages` 6176, `edit_open` 6184 |
| 6191–6658 | the admin's own frame (step A10 of the master plan; docs/setup.md, "Site… | `adminFramePhp` 6198, `admin_groups` 6202, `admin_counts` 6210, `admin_side` 6237, `adminLayout` 6260, `editSignInPage` 6311, `editIndexPhp` 6325, `editStatsPhp` 6348, `editRequestsPhp` 6487, `editEmailsPage` 6564, `editEmailsPhp` 6575, `editPage` 6584, `editPhp` 6643, `ghPhp` 6657 |
| 6659–6733 | the research runs' queue | `editQueuePhp` 6660 |
| 6734–6785 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 6740, `editAutopilotPage` 6743, `editNeedsPhp` 6762, `editAutopilotPhp` 6764, `switchesConfig` 6767, `editSwitchesPhp` 6775, `editHomePhp` 6776, `editPeoplePhp` 6779 |
| 6786–6811 | summer camps | `OUTSIDE_AREA` 6807, `campAreas` 6808, `vouchLine` 6810, `seasonPill` 6811 |
| 6812–6878 | summer schedule | `lowCost` 6826, `utcDay` 6834, `plusDays` 6835, `mondayOf` 6836, `campWeeks` 6837, `summerPlan` 6864 |
| 6879–6884 | my kids' calendar | — |
| 6885–7301 | Kids' Playground | `mapHood` 6907, `HOOD_AREA` 6967, `mapArea` 6979, `mapAreas` 6980, `surpriseHoods` 6997, `kidsStar` 7034, `kidsDot` 7035, `kidsIcon` 7126, `bingoCard` 7135, `actHits` 7192, `kidsData` 7206, `kidsDataV` 7239, `kidsShowcase` 7244, `kidsHow` 7272, `kidsPage` 7283 |
| 7302–7420 | Account Features | `FEATS` 7306, `featArt` 7309, `featPage` 7341 |
| 7421–7833 | the planners in one place | `schedulesPage` 7423, `todoPage` 7491, `calendarPage` 7530, `summerSchedulePage` 7662, `summerWeeksPage` 7782 |
| 7834–8075 | a page per summer camp | `campPath` 7836, `campLink` 7838, `campAsListing` 7840, `campAges` 7841, `campPrice` 7842, `campHoursShort` 7843, `campWeeksShort` 7844, `summerBlock` 7848, `campPage` 7888, `campMovedPage` 7949, `summerCampsPage` 7963, `sponsoredPage` 8014, `freeCampsPage` 8043 |
| 8076–8154 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 8083, `followMini` 8089, `datesPage` 8095 |
| 8155–8190 | weekend classes | `weekendAreas` 8160, `weekendByArea` 8161, `weekendRow` 8162, `weekendPage` 8167 |
| 8191–8280 | all programs | `allProgramsPage` 8196, `notFoundPage` 8274 |
| 8281–8467 | write | `write` 8283 |

## src/server/groups-api.php (6273 lines)

The accounts API. `build.mjs` writes it into the site as `groups/api.php`, with its settings filled in. Functions
first, then the 104 routes, which live in one `switch` on the method and action.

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
| 1624–1797 | premium listings | `premium_mode` 1628, `is_premium` 1633, `holds` 1640, `premium_shows` 1644, `photos_public` 1649, `photos_of` 1654, `social_url` 1663, `post_url` 1678, `extra_live` 1683, `extras_out` 1690, `stats_more` 1703, `premium_out` 1721, `claim_out` 1741, `space_of` 1789, `photo_live` 1794, `photo_file` 1797 |
| 1798–1914 | a manager's own fields | `manager_fields_mode` 1813, `claim_by_domain` 1815, `lf_time` 1820, `lf_day_names` 1825, `told_sum` 1834, `lf_apply` 1841, `repo_json` 1848, `lf_publish` 1855, `my_claims` 1910 |
| 1915–2207 | more of the listing in the manager's own tools (step M2) | `more_fields_on` 1926, `lf_mins` 1930, `lf_clock` 1932, `lf_span` 1940, `lf_md` 1948, `lf_join` 1949, `lf_monday` 1950, `lf_session` 1953, `lf_weeks_line` 1960, `more_district_days` 1965, `lf_link_opens` 1977, `more_old` 1997, `more_part` 2010, `more_send` 2178 |
| 2208–2400 | a manager's written update, read back to them (step M1) | `readback_on` 2217, `readback_days` 2218, `readback_runs` 2219, `readback_ctx` 2221, `readback_state` 2226, `readback_says` 2239, `readback_files` 2244, `readback_take` 2270, `readback_tell_owner` 2298, `readback_token` 2310, `readback_check` 2312, `readback_mail` 2319, `readback_sweep` 2352, `readback_confirm` 2366, `readback_fix` 2388, `readback_out` 2396 |
| 2401–2437 | asking for a school that isn't covered yet | `school_ask_on` 2405, `tell_owner` 2432 |
| 2438–2624 | asks | `request_on` 2454, `request_rule` 2462, `request_serves` 2470, `request_home` 2476, `request_days` 2481, `request_answer_of` 2486, `request_view` 2492, `request_make` 2506, `requests_out` 2531, `requests_for_listing` 2540, `requests_tell` 2564, `requests_run` 2600 |
| 2625–2829 | emails to the people who run a listing | `listing_url` 2632, `listing_plain` 2633, `mgr_holders` 2635, `mgr_send` 2645, `mgr_prompt` 2658, `mgr_plural` 2679, `mgr_numbers` 2681, `mgr_run` 2695 |
| 2830–2891 | a new account | `owner_note_mode` 2837, `signup_note` 2844, `signup_named` 2856, `signup_catchup` 2863, `signup_digest` 2872 |
| 2892–3219 | the private queue (scaling plan, Phase 2) | `ops_repo` 2920, `queue_ctx` 2921, `queue_run` 2930, `queue_outcomes` 2948, `queue_apply` 2981, `review_after_outcome` 3023, `queue_settle_proposal` 3029, `queue_merges` 3038, `queue_tell` 3066, `queue_reply` 3086, `answer_copies_on` 3099, `answer_copy` 3100, `queue_missing_words` 3119, `queue_reply_parts` 3128 |
| 3220–3488 | the mailbox (scaling plan, Phase 5) | `people_mail` 3234, `outreach_mode` 3241, `mail_key` 3249, `mail_shared_key` 3251, `mail_auth` 3260, `mail_id_str` 3268, `mail_text_in` 3270, `mail_first_name` 3276, `mail_store` 3279, `mail_draft` 3333, `mail_after_outcome` 3350, `mail_answer` 3361, `mail_answer_text` 3370, `mail_beat` 3414, `mail_state` 3430, `outreach_copy` 3444 |
| 3489–3600 | reviews and what managers add (scaling plan, Phase 6) | `mod_cfg` 3495, `mod_private` 3496, `review_fresh_mode` 3499, `listing_names` 3504, `content_mode` 3507, `claim_code_on` 3514, `mask_email` 3520, `content_decisions` 3525, `content_apply` 3555, `content_publish` 3580 |
| 3601–3852 | payments through Stripe, and the Sponsored page (step P7) | `stripe_secret` 3615, `stripe_verify` 3622, `stripe_link_kind` 3638, `stripe_listing` 3645, `stripe_period_end` 3647, `stripe_invoice_sub` 3653, `premium_by_stripe` 3659, `premium_sweep` 3668, `claim_holders` 3678, `premium_billing` 3679, `stripe_tell` 3686, `stripe_apply` 3718, `stripe_hook` 3768, `sponsor_on` 3792, `day_text` 3794, `sponsor_season` 3797, `sponsor_test_kind` 3806, `sponsor_own_season` 3813, `sponsor_paid` 3821, `sponsor_taken_off` 3824, `sponsor_keys` 3827, `sponsor_out` 3841 |
| 3853–4304 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 3861, `ap_github_ready` 3868, `summary_on` 3869, `owner_push` 3876, `publish_watch` 3889, `code_watch` 3914, `code_review_run` 3935, `code_review_files` 3943, `code_review_queue` 3968, `sum_plural` 3993, `sum_when` 3994, `owner_summary` 3996, `sign_in` 4178, `http_get` 4211, `google_email` 4224, `edit_key_state` 4249, `edit_key_out` 4284, `year_end` 4289 |
| 4305–6273 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 4310 |
| is everything working? | `GET health` 4327 |
| signing in | `POST login_start` 4337, `POST login_finish` 4366, `POST login_google` 4390, `POST email_start` 4401, `POST email_finish` 4428, `GET me` 4463, `GET school_ask` 4471, `POST school_ask` 4477, `POST logout` 4485, `POST logout_all` 4492, `POST set_name` 4500, `POST basics` 4511, `POST phone_save` 4532, `POST hood_save` 4540 |
| following and favorites | `GET marks` 4550, `POST follow` 4557 |
| asks (Phase 14, Part 1) | `POST request_add` 4571, `POST request_stop` 4577, `POST request_answer` 4586 |
| stopping from an email, with no sign-in | `GET stopped` 4605, `POST stop` 4617, `POST unmute` 4648, `POST follow_synced` 4657, `POST follow_clear` 4670, `POST fav` 4676, `POST listed` 4689 |
| co-parents | `POST coparent_invite` 4698, `POST coparent_resend` 4712, `POST coparent_cancel` 4721, `POST coparent_accept` 4727, `POST coparent_end` 4773, `POST delete_account` 4786 |
| payments through Stripe (step P7) | `POST stripe_hook` 4799, `GET sponsored` 4807, `POST sponsored_hit` 4821, `POST premium_free` 4840 |
| directors | `GET claimed` 4857, `GET photo` 4874, `GET extras` 4898 |
| notifications | `GET push_key` 4907, `POST push_on` 4914, `POST push_off` 4932, `POST push_mode` 4942, `POST push_test` 4951, `POST push_run` 4963 |
| reviews (scaling plan, Phase 6) | `POST review_add` 5014, `GET review_check` 5060, `GET told_check` 5078, `GET code_check` 5099 |
| a manager's update, read back to them (step M1) | `GET readback_view` 5113, `POST readback_answer` 5121, `GET photo_look` 5155 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 5176, `POST claim_code_finish` 5222 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 5262, `POST mail_out` 5272, `POST mail_sent` 5292, `POST outreach_copy` 5309, `POST ask` 5317, `POST extra_save` 5354, `POST extra_drop` 5443, `POST photo_add` 5452, `POST photo_drop` 5499, `GET claims` 5513, `POST mgr_mail` 5519, `POST claim_add` 5529, `POST claim_drop` 5581, `POST premium_ask` 5591, `POST space_set` 5616, `POST edit_add` 5632 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 5655 |
| more of the listing in the manager's own tools (step M2; see "more of the… | `POST listing_more` 5728 |
| a profile | `GET profile` 5744, `GET plan_keys` 5752 |
| the passport | `GET passport` 5779, `POST passport_save` 5783, `POST passport_reset` 5810, `POST school_save` 5829, `POST grades_save` 5839, `POST ages_save` 5852, `POST kids_save` 5866, `POST week_save` 5893, `POST week_delete` 5912, `POST summer_save` 5927, `POST summer_delete` 5937, `POST daysoff_save` 5944, `POST daysoff_delete` 5954, `POST share_one` 5962 |
| groups | `POST group_create` 6007, `POST group_peek` 6025, `POST group_join` 6038, `POST invite_add` 6084, `POST invite_remove` 6107, `POST kid_save` 6118, `POST sync` 6148, `POST kid_delete` 6176, `GET group` 6184, `POST member_decide` 6210, `POST group_leave` 6233, `POST group_code` 6244, `POST group_rename` 6253, `POST group_delete` 6263 |
