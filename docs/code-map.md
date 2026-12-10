# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (7859 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–14 | (top of the file) | `readJson` 13 |
| 15–117 | switches | `switchOn` 49, `ageStep` 65, `gradesToAges` 67, `agesBetween` 68, `notPosted` 82, `typeIcon` 116 |
| 118–176 | site copy | `copyId` 124, `isRemoved` 128, `T` 129, `copyNow` 142, `emailCopy` 147, `dropEmpty` 160, `stamp` 168, `sharePagePath` 172, `sharePageStamp` 174 |
| 177–198 | helpers | `esc` 178, `link` 179, `expandGrades` 185, `longDate` 192, `checkedOn` 195, `checkedLine` 196, `telHref` 197 |
| 199–211 | validation | `isUrl` 211 |
| 212–586 | links out to programs | `outUrl` 220, `bareHost` 228, `ownHosts` 230, `howToRead` 316, `flat` 318, `namesSchool` 319, `checkList` 322, `isIso` 414, `okDays` 415, `kindError` 464, `reachMiles` 503, `CAMP_GUIDES` 508, `guideOf` 509 |
| 587–917 | page shell | `correctionHref` 602, `dayScene` 607, `weekendScene` 638, `summerScene` 671, `street` 697, `getAppDialog` 736, `layout` 760 |
| 918–923 | calendar files for registration dates | — |
| 924–1001 | ↳ days of the week, and days off | `daysText` 925, `daysLine` 926, `pickyDays` 927, `isoAdd` 928, `weekday` 929, `dayDate` 930, `closedDays` 932, `schoolOff` 940, `schoolLastDay` 941, `campsOn` 944, `nextOff` 953, `ordinal` 960, `ordDate` 961, `offSpan` 962, `lowerSeason` 963, `offAsk` 964, `nextOffBar` 965, `ymd` 968, `nextDay` 969, `shortDate` 970, `upcomingDates` 971, `dateKind` 974, `kindTag` 976, `calTitle` 977, `calDetails` 978, `gcalUrl` 979, `icsFile` 983 |
| 1002–1013 | reviews | `stars` 1003, `allReviewsFor` 1004, `reviewsFor` 1005, `kidReviewsFor` 1006, `gradeWord` 1007, `kidBy` 1009, `monthYear` 1010, `schoolShort` 1011 |
| 1014–1050 | pieces shared by the program card and the program page | `gradeText` 1015, `gradeStrip` 1016, `phoneLink` 1021, `contactHtml` 1022, `registerText` 1023, `datesHtml` 1031, `average` 1032, `reviewItems` 1033, `reviewsBlock` 1035, `sourceLinks` 1043, `programPath` 1044, `fullName` 1046 |
| 1051–1087 | neighborhoods | `hoodSlug` 1054, `dayLabel` 1056, `daySlug` 1057, `dayPath` 1058, `schoolHoods` 1059, `programHoods` 1060, `hoods` 1062, `hoodPath` 1069, `hoodLinks` 1070, `plural` 1071, `schoolRow` 1074, `haystack` 1084 |
| 1088–1205 | where things are | `coordsOf` 1094, `milesApart` 1101, `placesOf` 1104, `NEAR_HOODS` 1114, `milesFrom` 1158, `milesText` 1159, `kindsOf` 1160, `saysHelp` 1165, `offersHelp` 1166, `costKinds` 1167, `freeOnlyFor` 1171, `schoolRun` 1174, `campOnly` 1179, `clubGrades` 1181, `clubsOfType` 1182, `clubDays` 1184, `clubBrief` 1185, `clubsByType` 1186, `itemAttrs` 1188, `typeTags` 1189, `mini` 1192, `servedLines` 1194, `programRow` 1198 |
| 1206–1374 | one row for every list | `offBreaks` 1214, `campAgeList` 1220, `shapeFor` 1221, `listRow` 1225, `heroGo` 1258, `planLine` 1261, `nearRow` 1272, `nearMap` 1273, `sortedSchools` 1282, `focusOn` 1283, `schoolSelect` 1284, `focusCard` 1285, `filterBar` 1311, `bulb` 1372, `noMatch` 1373 |
| 1375–1409 | program card | `card` 1376 |
| 1410–1412 | a page per program | `listNames` 1411 |
| 1413–1424 | dates by email | `longDay` 1422, `sendOn` 1424 |
| 1425–1452 | ↳ this week at a school | `weekMonday` 1429, `schoolWeek` 1433, `weekLabel` 1449, `thisMonday` 1451 |
| 1453–1764 | ↳ when did each date reach the site? | `phillyDay` 1459, `firstSeen` 1460, `postedOn` 1483, `dayAfter` 1484, `signupItems` 1495, `noteDays` 1509, `mailUrl` 1511, `mailLink` 1513, `leadPart` 1527, `lateAlertItems` 1573, `alertsFeed` 1603, `alertsBox` 1614, `followBox` 1650, `datesBox` 1674, `stopPage` 1677, `alertsPage` 1689, `servedBy` 1713, `servedSummary` 1715, `servedPills` 1724, `programAddress` 1728, `firstFit` 1738, `programTitle` 1739, `fold` 1760 |
| 1765–1993 | a program's page | `campOf` 1770, `partsOf` 1772, `runsStrip` 1774, `kindSection` 1775, `offDatesHtml` 1781, `spotItem` 1805, `spotlight` 1807, `programPage` 1816, `programsPage` 1972 |
| 1994–2083 | program types | `KIND_LIST` 1999, `ofKind` 2001, `typeCount` 2002, `liveTypes` 2003, `typeChips` 2004, `kindSections` 2007, `shapedAll` 2014, `typeSections` 2019, `pageNav` 2032, `typesPage` 2033, `typePage` 2043 |
| 2084–2109 | by day of the week | `byDayPage` 2086 |
| 2110–2118 | pages | `forSchool` 2111, `schoolChecked` 2114, `tally` 2115, `clock` 2116, `gradeSpan` 2117 |
| 2119–2169 | the school finder | `streetKey` 2121, `milesBetween` 2122, `finderData` 2127, `finderBox` 2141, `schoolsPage` 2149 |
| 2170–2634 | a page for each school that isn't covered yet | `uncoveredPath` 2179, `nearTo` 2180, `milesPill` 2181, `nearbyFor` 2182, `askPanel` 2194, `uncoveredSchoolPage` 2207, `uncoveredIndexed` 2264, `schoolRequestPage` 2267, `schoolRequestPhp` 2291, `schoolWeekSection` 2303, `schoolPage` 2339, `placeData` 2432, `placeInput` 2433, `offOption` 2436, `heroSearch` 2437, `homePage` 2462, `neighborhoodsPage` 2537, `neighborhoodPage` 2565 |
| 2635–3241 | terms of use | `termsPage` 2639, `privacyPage` 2735, `supportPage` 2894, `aboutPage` 2920, `suggestPage` 2993, `ideasPage` 3081, `ideasThanksPage` 3120, `thanksPage` 3126, `sendPhp` 3134, `fail` 3141, `field` 3147, `one_line` 3152 |
| 3242–3359 | contact | `contactPage` 3243, `contactThanksPage` 3293, `contactPhp` 3298, `fail` 3305, `field` 3311, `one_line` 3316 |
| 3360 | days off | — |
| 3361–3618 | a page for each day, or break, that school is closed | `fullDay` 3366, `monthDay` 3367, `dayOffPage` 3368, `daysOffBits` 3444, `offFacts` 3474, `headsUpBox` 3481, `dayCampsPage` 3485, `daysOffPage` 3527 |
| 3619–3671 | share groups (accounts, class codes) | `premiumMode` 3624, `REQUESTS` 3632, `REQUEST_RULES` 3639, `PM_PRICE` 3649, `PM_PAY` 3659 |
| 3672–3730 | what each planner looks like, for someone who hasn't signed in | `planExample` 3677 |
| 3731–3945 | the planners, for someone who hasn't signed in | `showIcon` 3752, `miniArt` 3774, `heroCta` 3776, `showExample` 3779, `planShow` 3878, `groupsAttrs` 3945 |
| 3946–4043 | directors | `baseDomain` 3952, `claimMode` 3954, `daysSince` 3977, `staleTold` 3978, `asksFor` 3979, `claimListings` 3983, `listingFields` 3990, `notPostedWords` 3999, `listingTools` 4000, `photoSlot` 4009, `premiumSlot` 4012, `spaceSlot` 4014, `askSlot` 4019, `askRowSlot` 4027, `claimedMark` 4034, `jumpNav` 4036, `accountHoods` 4038, `groupsScript` 4043 |
| 4044–4298 | small drawings for the account and managers pages, in the site's colors | `artWeek` 4048, `artChip` 4050, `artBox` 4051, `artKid` 4053, `artYearRibbon` 4056, `artPencil` 4066, `artListingKept` 4068, `artStar` 4104, `artBulb` 4105, `artPin` 4106, `artCloudQ` 4107, `artRow` 4109, `accountArt` 4112, `accountPage` 4194, `profilePage` 4279, `movedPage` 4291 |
| 4299–5481 | for the people who manage a program | `CLAIM_GETS` 4301, `CLAIM_GETS_ALL` 4302, `claimDemo` 4310, `directorsPage` 4350, `premiumPage` 4431, `claimWhyOptions` 4575, `claimWords` 4576, `editClaimsPhp` 4595, `tell` 4730, `groupsInfo` 4886, `joinPage` 4891, `groupPage` 4910, `groupsApiPhp` 4922, `queuePhp` 4936, `mailPhp` 4939, `contentPhp` 4942, `MODERATION` 4945, `emailHidden` 4960, `phpCopy` 4969, `boardPage` 4991, `rvNames` 5204, `reviewPage` 5205, `reviewPolicyPage` 5292, `reviewThanksPage` 5338, `reviewNoScriptPhp` 5350, `reviewPhp` 5360, `fail` 5372, `field` 5378, `one_line` 5383 |
| 5482–5564 | sending mail | `pas_mail_key` 5488, `pas_mail_via` 5496, `pas_mail_note` 5498, `pas_mail_state` 5511, `pas_mail_week` 5516, `pas_mail_kind` 5524, `pas_postmark` 5527, `pas_mail_via` 5556, `pas_mail_note` 5557, `pas_mail_state` 5558, `pas_mail_week` 5559, `pas_mail_kind` 5560, `pas_postmark` 5561, `mailerPhp` 5563 |
| 5565–6108 | edit mode | `editAuthPhp` 5616, `edit_key` 5621, `edit_db` 5637, `edit_account` 5665, `edit_admin` 5688, `edit_row_can` 5696, `edit_editor` 5705, `edit_signed_in` 5722, `edit_owner` 5726, `edit_can` 5730, `edit_can_any` 5738, `edit_pages` 5745, `edit_open` 5753, `editSignInPage` 5760, `editIndexPhp` 5774, `editStatsPhp` 5797, `editRequestsPhp` 5936, `editEmailsPage` 6013, `editEmailsPhp` 6024, `editPage` 6033, `editPhp` 6093, `ghPhp` 6107 |
| 6109–6183 | the research runs' queue | `editQueuePhp` 6110 |
| 6184–6234 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 6190, `editAutopilotPage` 6193, `editNeedsPhp` 6212, `editAutopilotPhp` 6213, `switchesConfig` 6216, `editSwitchesPhp` 6224, `editHomePhp` 6225, `editPeoplePhp` 6228 |
| 6235–6260 | summer camps | `OUTSIDE_AREA` 6256, `campAreas` 6257, `vouchLine` 6259, `seasonPill` 6260 |
| 6261–6327 | summer schedule | `lowCost` 6275, `utcDay` 6283, `plusDays` 6284, `mondayOf` 6285, `campWeeks` 6286, `summerPlan` 6313 |
| 6328–6333 | my kids' calendar | — |
| 6334–6750 | Kids' Playground | `mapHood` 6356, `HOOD_AREA` 6416, `mapArea` 6428, `mapAreas` 6429, `surpriseHoods` 6446, `kidsStar` 6483, `kidsDot` 6484, `kidsIcon` 6575, `bingoCard` 6584, `actHits` 6641, `kidsData` 6655, `kidsDataV` 6688, `kidsShowcase` 6693, `kidsHow` 6721, `kidsPage` 6732 |
| 6751–6869 | Account Features | `FEATS` 6755, `featArt` 6758, `featPage` 6790 |
| 6870–7282 | the planners in one place | `schedulesPage` 6872, `todoPage` 6940, `calendarPage` 6979, `summerSchedulePage` 7111, `summerWeeksPage` 7231 |
| 7283–7482 | a page per summer camp | `campPath` 7285, `campLink` 7287, `campAsListing` 7289, `campAges` 7290, `campPrice` 7291, `campHoursShort` 7292, `campWeeksShort` 7293, `summerBlock` 7297, `campPage` 7330, `campMovedPage` 7389, `summerCampsPage` 7403, `freeCampsPage` 7450 |
| 7483–7557 | the sign-up calendar (Phase 14, Part 2; docs/pages.md "The sign-up calendar") | `signupDateRows` 7490, `followMini` 7496, `datesPage` 7502 |
| 7558–7593 | weekend classes | `weekendAreas` 7563, `weekendByArea` 7564, `weekendRow` 7565, `weekendPage` 7570 |
| 7594–7683 | all programs | `allProgramsPage` 7599, `notFoundPage` 7677 |
| 7684–7859 | write | `write` 7686 |

## src/server/groups-api.php (5216 lines)

The accounts API. `build.mjs` writes it into the site as `groups/api.php`, with its settings filled in. Functions
first, then the 96 routes, which live in one `switch` on the method and action.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–85 | (top of the file) | `out` 80, `fail` 81, `b64` 82, `h` 83, `now` 84 |
| 86–301 | where things are kept | `data_dir` 87, `secret` 92, `db` 106, `seal_existing` 254, `q` 270, `row` 271, `val` 272, `bump` 274, `tidy` 279 |
| 302–344 | a copy of the database, once a day | `today_ny` 308, `backup_dir` 309, `last_backup` 310, `backup` 315 |
| 345–473 | a copy off the host, once a day | `offsite_repo` 357, `offsite_token` 358, `offsite_gh` 363, `offsite_key` 376, `offsite_seal` 377, `offsite_open` 382, `offsite_counts` 390, `offsite_state` 400, `offsite_photos_left` 406, `offsite_fail` 414, `offsite_run` 415 |
| 474–480 | slowing down guessing and floods | `who` 475, `too_many` 476, `note` 479 |
| 481–520 | the request | `str` 501, `first_name` 507, `person_name` 512, `group_name` 516 |
| 521–550 | who is signed in | `set_session_cookie` 522, `session_ends` 526, `current_user` 529, `need_user` 545 |
| 551–608 | email | `send_mail` 555, `t` 583, `paras` 590, `email_html` 595 |
| 609–629 | group codes | `new_code` 610, `tidy_code` 616, `code_mac` 617, `code_seal` 618, `code_open` 623 |
| 630–655 | what is kept about a child is encrypted in the file | `seal_key` 638, `seal` 639, `unseal` 646, `by_name` 654 |
| 656–684 | a child's week | `programs` 657, `schools` 670, `school_names` 671, `hoods` 680 |
| 685–708 | a phone number for texts | `phone_clean` 689, `phone_show` 694, `phone_set` 698 |
| 709–962 | following and favorites | `mark_name` 713, `stop_code` 724, `stop_hash` 729, `stop_mark` 730, `muted` 736, `follow_kinds` 739, `only_mark` 746, `follow_on` 750, `follow_off` 764, `follow_off_all` 770, `fav_on` 774, `marks_out` 782, `clean_week` 797, `week_from_full` 817, `week_kid` 831, `week_count` 836, `week_follow` 838, `week_shares` 846, `clean_week_full` 857, `week_out` 882, `grade_list` 885, `kids_list` 887, `clean_summer` 897, `summer_out` 917, `clean_daysoff` 929, `daysoff_out` 952 |
| 963–1245 | the passport | `school_year` 985, `passport_key` 990, `passport_clean` 991, `passport_kid` 1049, `passport_row` 1055, `passport_data` 1061, `passport_suggest` 1067, `passport_out` 1121, `program_pins` 1133, `passport_favs` 1147, `profile_out` 1153, `kid_out` 1159, `membership` 1163, `invited` 1169, `not_invited` 1172, `invite_out` 1175, `send_invite` 1182, `invite_one` 1215, `need_owner` 1227, `my_groups` 1232, `ready` 1244 |
| 1246–1366 | co-parents | `home_id` 1255, `household` 1256, `in_list` 1262, `home_user` 1263, `named` 1268, `coparent_out` 1270, `send_coparent_invite` 1289, `me_out` 1307, `has_family` 1322, `is_admin` 1330, `team_pages` 1339, `role_of` 1363 |
| 1367–1400 | directors | `listings` 1371, `base_domain` 1376, `email_domain` 1381, `stats_of` 1386 |
| 1401–1590 | notifications on a phone or computer (web push) | `meta_get` 1406, `meta_set` 1407, `b64u_dec` 1408, `ec_point` 1412, `vapid` 1416, `push_endpoint_ok` 1436, `push_state` 1446, `push_send` 1452, `push_to_user` 1494, `push_feed` 1505, `push_due` 1513, `push_note` 1546, `push_run` 1563 |
| 1591–1734 | premium listings | `premium_mode` 1595, `is_premium` 1600, `holds` 1606, `premium_shows` 1610, `photos_public` 1615, `photos_of` 1620, `social_url` 1629, `post_url` 1644, `extra_live` 1649, `extras_out` 1656, `stats_more` 1669, `premium_out` 1687, `claim_out` 1701, `space_of` 1726, `photo_live` 1731, `photo_file` 1734 |
| 1735–1863 | a manager's own fields | `manager_fields_mode` 1747, `claim_by_domain` 1749, `lf_time` 1754, `lf_day_names` 1759, `told_sum` 1767, `lf_apply` 1783, `repo_json` 1817, `lf_publish` 1823, `my_claims` 1859 |
| 1864–1898 | asking for a school that isn't covered yet | `school_ask_on` 1868, `tell_owner` 1893 |
| 1899–2085 | asks | `request_on` 1915, `request_rule` 1923, `request_serves` 1931, `request_home` 1937, `request_days` 1942, `request_answer_of` 1947, `request_view` 1953, `request_make` 1967, `requests_out` 1992, `requests_for_listing` 2001, `requests_tell` 2025, `requests_run` 2061 |
| 2086–2290 | emails to the people who run a listing | `listing_url` 2093, `listing_plain` 2094, `mgr_holders` 2096, `mgr_send` 2106, `mgr_prompt` 2119, `mgr_plural` 2140, `mgr_numbers` 2142, `mgr_run` 2156 |
| 2291–2352 | a new account | `owner_note_mode` 2298, `signup_note` 2305, `signup_named` 2317, `signup_catchup` 2324, `signup_digest` 2333 |
| 2353–2670 | the private queue (scaling plan, Phase 2) | `ops_repo` 2379, `queue_ctx` 2380, `queue_run` 2389, `queue_outcomes` 2405, `queue_apply` 2438, `review_after_outcome` 2480, `queue_settle_proposal` 2486, `queue_merges` 2493, `queue_tell` 2519, `queue_reply` 2538, `answer_copies_on` 2551, `answer_copy` 2552, `queue_missing_words` 2571, `queue_reply_parts` 2580 |
| 2671–2939 | the mailbox (scaling plan, Phase 5) | `people_mail` 2685, `outreach_mode` 2692, `mail_key` 2700, `mail_shared_key` 2702, `mail_auth` 2711, `mail_id_str` 2719, `mail_text_in` 2721, `mail_first_name` 2727, `mail_store` 2730, `mail_draft` 2784, `mail_after_outcome` 2801, `mail_answer` 2812, `mail_answer_text` 2821, `mail_beat` 2865, `mail_state` 2881, `outreach_copy` 2895 |
| 2940–3051 | reviews and what managers add (scaling plan, Phase 6) | `mod_cfg` 2946, `mod_private` 2947, `review_fresh_mode` 2950, `listing_names` 2955, `content_mode` 2958, `claim_code_on` 2965, `mask_email` 2971, `content_decisions` 2976, `content_apply` 3006, `content_publish` 3031 |
| 3052–3400 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 3060, `ap_github_ready` 3067, `summary_on` 3068, `owner_push` 3075, `publish_watch` 3088, `sum_plural` 3111, `sum_when` 3112, `owner_summary` 3114, `sign_in` 3281, `http_get` 3314, `google_email` 3327, `edit_key_state` 3352, `edit_key_out` 3387, `year_end` 3392 |
| 3401–5216 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 3406 |
| is everything working? | `GET health` 3423 |
| signing in | `POST login_start` 3433, `POST login_finish` 3462, `POST login_google` 3486, `POST email_start` 3497, `POST email_finish` 3524, `GET me` 3559, `GET school_ask` 3567, `POST school_ask` 3573, `POST logout` 3581, `POST logout_all` 3588, `POST set_name` 3596, `POST basics` 3607, `POST phone_save` 3628, `POST hood_save` 3636 |
| following and favorites | `GET marks` 3646, `POST follow` 3653 |
| asks (Phase 14, Part 1) | `POST request_add` 3667, `POST request_stop` 3673, `POST request_answer` 3682 |
| stopping from an email, with no sign-in | `GET stopped` 3701, `POST stop` 3713, `POST unmute` 3744, `POST follow_synced` 3753, `POST follow_clear` 3766, `POST fav` 3772, `POST listed` 3785 |
| co-parents | `POST coparent_invite` 3794, `POST coparent_resend` 3808, `POST coparent_cancel` 3817, `POST coparent_accept` 3823, `POST coparent_end` 3869, `POST delete_account` 3882 |
| directors | `GET claimed` 3895, `GET photo` 3912, `GET extras` 3936 |
| notifications | `GET push_key` 3945, `POST push_on` 3952, `POST push_off` 3970, `POST push_mode` 3980, `POST push_test` 3989, `POST push_run` 4001 |
| reviews (scaling plan, Phase 6) | `POST review_add` 4048, `GET review_check` 4094, `GET told_check` 4110, `GET photo_look` 4125 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 4146, `POST claim_code_finish` 4192 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 4232, `POST mail_out` 4242, `POST mail_sent` 4262, `POST outreach_copy` 4279, `POST ask` 4287, `POST extra_save` 4324, `POST extra_drop` 4406, `POST photo_add` 4415, `POST photo_drop` 4462, `GET claims` 4476, `POST mgr_mail` 4482, `POST claim_add` 4492, `POST claim_drop` 4544, `POST premium_ask` 4554, `POST space_set` 4579, `POST edit_add` 4595 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 4616 |
| a profile | `GET profile` 4687, `GET plan_keys` 4695 |
| the passport | `GET passport` 4722, `POST passport_save` 4726, `POST passport_reset` 4753, `POST school_save` 4772, `POST grades_save` 4782, `POST ages_save` 4795, `POST kids_save` 4809, `POST week_save` 4836, `POST week_delete` 4855, `POST summer_save` 4870, `POST summer_delete` 4880, `POST daysoff_save` 4887, `POST daysoff_delete` 4897, `POST share_one` 4905 |
| groups | `POST group_create` 4950, `POST group_peek` 4968, `POST group_join` 4981, `POST invite_add` 5027, `POST invite_remove` 5050, `POST kid_save` 5061, `POST sync` 5091, `POST kid_delete` 5119, `GET group` 5127, `POST member_decide` 5153, `POST group_leave` 5176, `POST group_code` 5187, `POST group_rename` 5196, `POST group_delete` 5206 |
