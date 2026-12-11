# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (7987 lines)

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
| 4341–5571 | for the people who manage a program | `CLAIM_GETS` 4343, `CLAIM_GETS_ALL` 4344, `claimDemo` 4352, `directorsPage` 4392, `premiumPage` 4473, `claimWhyOptions` 4618, `claimWords` 4619, `editClaimsPhp` 4638, `tell` 4784, `groupsInfo` 4976, `joinPage` 4981, `groupPage` 5000, `groupsApiPhp` 5012, `queuePhp` 5026, `mailPhp` 5029, `contentPhp` 5032, `MODERATION` 5035, `emailHidden` 5050, `phpCopy` 5059, `boardPage` 5081, `rvNames` 5294, `reviewPage` 5295, `reviewPolicyPage` 5382, `reviewThanksPage` 5428, `reviewNoScriptPhp` 5440, `reviewPhp` 5450, `fail` 5462, `field` 5468, `one_line` 5473 |
| 5572–5654 | sending mail | `pas_mail_key` 5578, `pas_mail_via` 5586, `pas_mail_note` 5588, `pas_mail_state` 5601, `pas_mail_week` 5606, `pas_mail_kind` 5614, `pas_postmark` 5617, `pas_mail_via` 5646, `pas_mail_note` 5647, `pas_mail_state` 5648, `pas_mail_week` 5649, `pas_mail_kind` 5650, `pas_postmark` 5651, `mailerPhp` 5653 |
| 5655–6198 | edit mode | `editAuthPhp` 5706, `edit_key` 5711, `edit_db` 5727, `edit_account` 5755, `edit_admin` 5778, `edit_row_can` 5786, `edit_editor` 5795, `edit_signed_in` 5812, `edit_owner` 5816, `edit_can` 5820, `edit_can_any` 5828, `edit_pages` 5835, `edit_open` 5843, `editSignInPage` 5850, `editIndexPhp` 5864, `editStatsPhp` 5887, `editRequestsPhp` 6026, `editEmailsPage` 6103, `editEmailsPhp` 6114, `editPage` 6123, `editPhp` 6183, `ghPhp` 6197 |
| 6199–6273 | the research runs' queue | `editQueuePhp` 6200 |
| 6274–6324 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 6280, `editAutopilotPage` 6283, `editNeedsPhp` 6302, `editAutopilotPhp` 6303, `switchesConfig` 6306, `editSwitchesPhp` 6314, `editHomePhp` 6315, `editPeoplePhp` 6318 |
| 6325–6350 | summer camps | `OUTSIDE_AREA` 6346, `campAreas` 6347, `vouchLine` 6349, `seasonPill` 6350 |
| 6351–6417 | summer schedule | `lowCost` 6365, `utcDay` 6373, `plusDays` 6374, `mondayOf` 6375, `campWeeks` 6376, `summerPlan` 6403 |
| 6418–6423 | my kids' calendar | — |
| 6424–6840 | Kids' Playground | `mapHood` 6446, `HOOD_AREA` 6506, `mapArea` 6518, `mapAreas` 6519, `surpriseHoods` 6536, `kidsStar` 6573, `kidsDot` 6574, `kidsIcon` 6665, `bingoCard` 6674, `actHits` 6731, `kidsData` 6745, `kidsDataV` 6778, `kidsShowcase` 6783, `kidsHow` 6811, `kidsPage` 6822 |
| 6841–6959 | Account Features | `FEATS` 6845, `featArt` 6848, `featPage` 6880 |
| 6960–7372 | the planners in one place | `schedulesPage` 6962, `todoPage` 7030, `calendarPage` 7069, `summerSchedulePage` 7201, `summerWeeksPage` 7321 |
| 7373–7600 | a page per summer camp | `campPath` 7375, `campLink` 7377, `campAsListing` 7379, `campAges` 7380, `campPrice` 7381, `campHoursShort` 7382, `campWeeksShort` 7383, `summerBlock` 7387, `campPage` 7420, `campMovedPage` 7479, `summerCampsPage` 7493, `sponsoredPage` 7544, `freeCampsPage` 7568 |
| 7601–7675 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 7608, `followMini` 7614, `datesPage` 7620 |
| 7676–7711 | weekend classes | `weekendAreas` 7681, `weekendByArea` 7682, `weekendRow` 7683, `weekendPage` 7688 |
| 7712–7801 | all programs | `allProgramsPage` 7717, `notFoundPage` 7795 |
| 7802–7987 | write | `write` 7804 |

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
