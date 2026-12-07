# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (7461 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–82 | (top of the file) | `readJson` 13, `ageStep` 30, `gradesToAges` 32, `agesBetween` 33, `notPosted` 47, `typeIcon` 81 |
| 83–141 | site copy | `copyId` 89, `isRemoved` 93, `T` 94, `copyNow` 107, `emailCopy` 112, `dropEmpty` 125, `stamp` 133, `sharePagePath` 137, `sharePageStamp` 139 |
| 142–163 | helpers | `esc` 143, `link` 144, `expandGrades` 150, `longDate` 157, `checkedOn` 160, `checkedLine` 161, `telHref` 162 |
| 164–176 | validation | `isUrl` 176 |
| 177–541 | links out to programs | `outUrl` 185, `bareHost` 193, `ownHosts` 195, `howToRead` 281, `flat` 283, `namesSchool` 284, `checkList` 287, `isIso` 379, `okDays` 380, `reachMiles` 459, `CAMP_GUIDES` 464, `guideOf` 465 |
| 542–871 | page shell | `correctionHref` 557, `dayScene` 562, `weekendScene` 593, `summerScene` 626, `street` 652, `getAppDialog` 691, `layout` 715 |
| 872–877 | calendar files for registration dates | — |
| 878–950 | ↳ days of the week, and days off | `daysText` 879, `daysLine` 880, `pickyDays` 881, `isoAdd` 882, `weekday` 883, `dayDate` 884, `closedDays` 886, `schoolOff` 894, `schoolLastDay` 895, `campsOn` 898, `nextOff` 907, `ordinal` 914, `ordDate` 915, `offSpan` 916, `lowerSeason` 917, `offAsk` 918, `nextOffBar` 919, `ymd` 922, `nextDay` 923, `shortDate` 924, `upcomingDates` 925, `calTitle` 926, `calDetails` 927, `gcalUrl` 928, `icsFile` 932 |
| 951–962 | reviews | `stars` 952, `allReviewsFor` 953, `reviewsFor` 954, `kidReviewsFor` 955, `gradeWord` 956, `kidBy` 958, `monthYear` 959, `schoolShort` 960 |
| 963–999 | pieces shared by the program card and the program page | `gradeText` 964, `gradeStrip` 965, `phoneLink` 970, `contactHtml` 971, `registerText` 972, `datesHtml` 980, `average` 981, `reviewItems` 982, `reviewsBlock` 984, `sourceLinks` 992, `programPath` 993, `fullName` 995 |
| 1000–1036 | neighborhoods | `hoodSlug` 1003, `dayLabel` 1005, `daySlug` 1006, `dayPath` 1007, `schoolHoods` 1008, `programHoods` 1009, `hoods` 1011, `hoodPath` 1018, `hoodLinks` 1019, `plural` 1020, `schoolRow` 1023, `haystack` 1033 |
| 1037–1154 | where things are | `coordsOf` 1043, `milesApart` 1050, `placesOf` 1053, `NEAR_HOODS` 1063, `milesFrom` 1107, `milesText` 1108, `kindsOf` 1109, `saysHelp` 1114, `offersHelp` 1115, `costKinds` 1116, `freeOnlyFor` 1120, `schoolRun` 1123, `campOnly` 1128, `clubGrades` 1130, `clubsOfType` 1131, `clubDays` 1133, `clubBrief` 1134, `clubsByType` 1135, `itemAttrs` 1137, `typeTags` 1138, `mini` 1141, `servedLines` 1143, `programRow` 1147 |
| 1155–1322 | one row for every list | `offBreaks` 1163, `campAgeList` 1169, `shapeFor` 1170, `listRow` 1174, `heroGo` 1207, `planLine` 1210, `nearRow` 1221, `nearMap` 1222, `sortedSchools` 1231, `focusOn` 1232, `schoolSelect` 1233, `focusCard` 1234, `filterBar` 1259, `bulb` 1320, `noMatch` 1321 |
| 1323–1356 | program card | `card` 1324 |
| 1357–1359 | a page per program | `listNames` 1358 |
| 1360–1371 | dates by email | `longDay` 1369, `sendOn` 1371 |
| 1372–1397 | ↳ this week at a school | `weekMonday` 1376, `schoolWeek` 1378, `weekLabel` 1394, `thisMonday` 1396 |
| 1398–1700 | ↳ when did each date reach the site? | `phillyDay` 1404, `firstSeen` 1405, `postedOn` 1428, `dayAfter` 1429, `signupItems` 1433, `noteDays` 1445, `mailUrl` 1447, `mailLink` 1449, `leadPart` 1463, `lateAlertItems` 1509, `alertsFeed` 1539, `alertsBox` 1550, `followBox` 1586, `datesBox` 1610, `stopPage` 1613, `alertsPage` 1625, `servedBy` 1649, `servedSummary` 1651, `servedPills` 1660, `programAddress` 1664, `firstFit` 1674, `programTitle` 1675, `fold` 1696 |
| 1701–1926 | a program's page | `campOf` 1706, `partsOf` 1708, `runsStrip` 1710, `kindSection` 1711, `offDatesHtml` 1717, `spotItem` 1741, `spotlight` 1742, `programPage` 1750, `programsPage` 1906 |
| 1927–2015 | program types | `KIND_LIST` 1932, `ofKind` 1934, `typeCount` 1935, `liveTypes` 1936, `typeChips` 1937, `kindSections` 1940, `shapedAll` 1947, `typeSections` 1951, `pageNav` 1964, `typesPage` 1965, `typePage` 1975 |
| 2016–2041 | by day of the week | `byDayPage` 2018 |
| 2042–2050 | pages | `forSchool` 2043, `schoolChecked` 2046, `tally` 2047, `clock` 2048, `gradeSpan` 2049 |
| 2051–2101 | the school finder | `streetKey` 2053, `milesBetween` 2054, `finderData` 2059, `finderBox` 2073, `schoolsPage` 2081 |
| 2102–2564 | a page for each school that isn't covered yet | `uncoveredPath` 2111, `nearTo` 2112, `milesPill` 2113, `nearbyFor` 2114, `askPanel` 2126, `uncoveredSchoolPage` 2139, `uncoveredIndexed` 2196, `schoolRequestPage` 2199, `schoolRequestPhp` 2223, `schoolWeekSection` 2235, `schoolPage` 2271, `placeData` 2364, `placeInput` 2365, `offOption` 2368, `heroSearch` 2369, `homePage` 2394, `neighborhoodsPage` 2467, `neighborhoodPage` 2495 |
| 2565–3170 | terms of use | `termsPage` 2569, `privacyPage` 2665, `supportPage` 2823, `aboutPage` 2849, `suggestPage` 2922, `ideasPage` 3010, `ideasThanksPage` 3049, `thanksPage` 3055, `sendPhp` 3063, `fail` 3070, `field` 3076, `one_line` 3081 |
| 3171–3288 | contact | `contactPage` 3172, `contactThanksPage` 3222, `contactPhp` 3227, `fail` 3234, `field` 3240, `one_line` 3245 |
| 3289 | days off | — |
| 3290–3547 | a page for each day, or break, that school is closed | `fullDay` 3295, `monthDay` 3296, `dayOffPage` 3297, `daysOffBits` 3373, `offFacts` 3403, `headsUpBox` 3410, `dayCampsPage` 3414, `daysOffPage` 3456 |
| 3548–3581 | share groups (accounts, class codes) | `premiumMode` 3553, `PM_PRICE` 3559, `PM_PAY` 3569 |
| 3582–3640 | what each planner looks like, for someone who hasn't signed in | `planExample` 3587 |
| 3641–3855 | the planners, for someone who hasn't signed in | `showIcon` 3662, `miniArt` 3684, `heroCta` 3686, `showExample` 3689, `planShow` 3788, `groupsAttrs` 3855 |
| 3856–3934 | directors | `baseDomain` 3862, `claimMode` 3864, `daysSince` 3887, `staleTold` 3888, `asksFor` 3889, `claimListings` 3893, `listingFields` 3900, `notPostedWords` 3909, `listingTools` 3910, `photoSlot` 3919, `premiumSlot` 3922, `spaceSlot` 3924, `claimedMark` 3925, `jumpNav` 3927, `accountHoods` 3929, `groupsScript` 3934 |
| 3935–4189 | small drawings for the account and managers pages, in the site's colors | `artWeek` 3939, `artChip` 3941, `artBox` 3942, `artKid` 3944, `artYearRibbon` 3947, `artPencil` 3957, `artListingKept` 3959, `artStar` 3995, `artBulb` 3996, `artPin` 3997, `artCloudQ` 3998, `artRow` 4000, `accountArt` 4003, `accountPage` 4085, `profilePage` 4170, `movedPage` 4182 |
| 4190–5358 | for the people who manage a program | `CLAIM_GETS` 4192, `CLAIM_GETS_ALL` 4193, `claimDemo` 4201, `directorsPage` 4241, `premiumPage` 4322, `claimWhyOptions` 4466, `claimWords` 4467, `editClaimsPhp` 4486, `tell` 4613, `groupsInfo` 4767, `joinPage` 4772, `groupPage` 4791, `groupsApiPhp` 4803, `queuePhp` 4817, `mailPhp` 4820, `contentPhp` 4823, `MODERATION` 4826, `emailHidden` 4841, `phpCopy` 4847, `boardPage` 4868, `rvNames` 5081, `reviewPage` 5082, `reviewPolicyPage` 5169, `reviewThanksPage` 5215, `reviewNoScriptPhp` 5227, `reviewPhp` 5237, `fail` 5249, `field` 5255, `one_line` 5260 |
| 5359–5441 | sending mail | `pas_mail_key` 5365, `pas_mail_via` 5373, `pas_mail_note` 5375, `pas_mail_state` 5388, `pas_mail_week` 5393, `pas_mail_kind` 5401, `pas_postmark` 5404, `pas_mail_via` 5433, `pas_mail_note` 5434, `pas_mail_state` 5435, `pas_mail_week` 5436, `pas_mail_kind` 5437, `pas_postmark` 5438, `mailerPhp` 5440 |
| 5442–5815 | edit mode | `editAuthPhp` 5451, `edit_key` 5455, `edit_db` 5471, `edit_account` 5493, `edit_admin` 5516, `edit_editor` 5524, `edit_signed_in` 5541, `editSignInPage` 5547, `editIndexPhp` 5561, `editStatsPhp` 5583, `editEmailsPage` 5719, `editEmailsPhp` 5730, `editPage` 5739, `editPhp` 5800, `ghPhp` 5814 |
| 5816–5890 | the research runs' queue | `editQueuePhp` 5817 |
| 5891–5918 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 5897, `editAutopilotPage` 5898, `editNeedsPhp` 5916, `editAutopilotPhp` 5917 |
| 5919–5944 | summer camps | `OUTSIDE_AREA` 5940, `campAreas` 5941, `vouchLine` 5943, `seasonPill` 5944 |
| 5945–6011 | summer schedule | `lowCost` 5959, `utcDay` 5967, `plusDays` 5968, `mondayOf` 5969, `campWeeks` 5970, `summerPlan` 5997 |
| 6012–6017 | my kids' calendar | — |
| 6018–6434 | Kids' Playground | `mapHood` 6040, `HOOD_AREA` 6100, `mapArea` 6112, `mapAreas` 6113, `surpriseHoods` 6130, `kidsStar` 6167, `kidsDot` 6168, `kidsIcon` 6259, `bingoCard` 6268, `actHits` 6325, `kidsData` 6339, `kidsDataV` 6372, `kidsShowcase` 6377, `kidsHow` 6405, `kidsPage` 6416 |
| 6435–6553 | Account Features | `FEATS` 6439, `featArt` 6442, `featPage` 6474 |
| 6554–6966 | the planners in one place | `schedulesPage` 6556, `todoPage` 6624, `calendarPage` 6663, `summerSchedulePage` 6795, `summerWeeksPage` 6915 |
| 6967–7165 | a page per summer camp | `campPath` 6969, `campLink` 6971, `campAsListing` 6973, `campAges` 6974, `campPrice` 6975, `campHoursShort` 6976, `campWeeksShort` 6977, `summerBlock` 6981, `campPage` 7014, `campMovedPage` 7073, `summerCampsPage` 7087, `freeCampsPage` 7133 |
| 7166–7201 | weekend classes | `weekendAreas` 7171, `weekendByArea` 7172, `weekendRow` 7173, `weekendPage` 7178 |
| 7202–7291 | all programs | `allProgramsPage` 7207, `notFoundPage` 7285 |
| 7292–7461 | write | `write` 7294 |

## src/server/groups-api.php (4880 lines)

The accounts API. `build.mjs` writes it into the site as `groups/api.php`, with its settings filled in. Functions
first, then the 92 routes, which live in one `switch` on the method and action.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–82 | (top of the file) | `out` 77, `fail` 78, `b64` 79, `h` 80, `now` 81 |
| 83–292 | where things are kept | `data_dir` 84, `secret` 89, `db` 103, `seal_existing` 245, `q` 261, `row` 262, `val` 263, `bump` 265, `tidy` 270 |
| 293–335 | a copy of the database, once a day | `today_ny` 299, `backup_dir` 300, `last_backup` 301, `backup` 306 |
| 336–464 | a copy off the host, once a day | `offsite_repo` 348, `offsite_token` 349, `offsite_gh` 354, `offsite_key` 367, `offsite_seal` 368, `offsite_open` 373, `offsite_counts` 381, `offsite_state` 391, `offsite_photos_left` 397, `offsite_fail` 405, `offsite_run` 406 |
| 465–471 | slowing down guessing and floods | `who` 466, `too_many` 467, `note` 470 |
| 472–511 | the request | `str` 492, `first_name` 498, `person_name` 503, `group_name` 507 |
| 512–541 | who is signed in | `set_session_cookie` 513, `session_ends` 517, `current_user` 520, `need_user` 536 |
| 542–599 | email | `send_mail` 546, `t` 574, `paras` 581, `email_html` 586 |
| 600–620 | group codes | `new_code` 601, `tidy_code` 607, `code_mac` 608, `code_seal` 609, `code_open` 614 |
| 621–646 | what is kept about a child is encrypted in the file | `seal_key` 629, `seal` 630, `unseal` 637, `by_name` 645 |
| 647–675 | a child's week | `programs` 648, `schools` 661, `school_names` 662, `hoods` 671 |
| 676–699 | a phone number for texts | `phone_clean` 680, `phone_show` 685, `phone_set` 689 |
| 700–953 | following and favorites | `mark_name` 704, `stop_code` 715, `stop_hash` 720, `stop_mark` 721, `muted` 727, `follow_kinds` 730, `only_mark` 737, `follow_on` 741, `follow_off` 755, `follow_off_all` 761, `fav_on` 765, `marks_out` 773, `clean_week` 788, `week_from_full` 808, `week_kid` 822, `week_count` 827, `week_follow` 829, `week_shares` 837, `clean_week_full` 848, `week_out` 873, `grade_list` 876, `kids_list` 878, `clean_summer` 888, `summer_out` 908, `clean_daysoff` 920, `daysoff_out` 943 |
| 954–1236 | the passport | `school_year` 976, `passport_key` 981, `passport_clean` 982, `passport_kid` 1040, `passport_row` 1046, `passport_data` 1052, `passport_suggest` 1058, `passport_out` 1112, `program_pins` 1124, `passport_favs` 1138, `profile_out` 1144, `kid_out` 1150, `membership` 1154, `invited` 1160, `not_invited` 1163, `invite_out` 1166, `send_invite` 1173, `invite_one` 1206, `need_owner` 1218, `my_groups` 1223, `ready` 1235 |
| 1237–1330 | co-parents | `home_id` 1246, `household` 1247, `in_list` 1253, `home_user` 1254, `named` 1259, `coparent_out` 1261, `send_coparent_invite` 1280, `me_out` 1298, `has_family` 1312, `is_admin` 1320, `role_of` 1327 |
| 1331–1364 | directors | `listings` 1335, `base_domain` 1340, `email_domain` 1345, `stats_of` 1350 |
| 1365–1551 | notifications on a phone or computer (web push) | `meta_get` 1370, `meta_set` 1371, `b64u_dec` 1372, `ec_point` 1376, `vapid` 1380, `push_endpoint_ok` 1400, `push_state` 1410, `push_send` 1416, `push_to_user` 1458, `push_feed` 1469, `push_due` 1477, `push_note` 1510, `push_run` 1524 |
| 1552–1693 | premium listings | `premium_mode` 1556, `is_premium` 1561, `holds` 1567, `premium_shows` 1571, `photos_public` 1576, `photos_of` 1581, `social_url` 1590, `post_url` 1605, `extra_live` 1610, `extras_out` 1617, `stats_more` 1630, `premium_out` 1648, `claim_out` 1662, `space_of` 1685, `photo_live` 1690, `photo_file` 1693 |
| 1694–1822 | a manager's own fields | `manager_fields_mode` 1706, `claim_by_domain` 1708, `lf_time` 1713, `lf_day_names` 1718, `told_sum` 1726, `lf_apply` 1742, `repo_json` 1776, `lf_publish` 1782, `my_claims` 1818 |
| 1823–1856 | asking for a school that isn't covered yet | `school_ask_on` 1827, `tell_owner` 1852 |
| 1857–2029 | emails to the people who run a listing | `listing_url` 1864, `listing_plain` 1865, `mgr_holders` 1867, `mgr_send` 1877, `mgr_prompt` 1890, `mgr_plural` 1903, `mgr_numbers` 1905, `mgr_run` 1918 |
| 2030–2091 | a new account | `owner_note_mode` 2037, `signup_note` 2044, `signup_named` 2056, `signup_catchup` 2063, `signup_digest` 2072 |
| 2092–2409 | the private queue (scaling plan, Phase 2) | `ops_repo` 2118, `queue_ctx` 2119, `queue_run` 2128, `queue_outcomes` 2144, `queue_apply` 2177, `review_after_outcome` 2219, `queue_settle_proposal` 2225, `queue_merges` 2232, `queue_tell` 2258, `queue_reply` 2277, `answer_copies_on` 2290, `answer_copy` 2291, `queue_missing_words` 2310, `queue_reply_parts` 2319 |
| 2410–2678 | the mailbox (scaling plan, Phase 5) | `people_mail` 2424, `outreach_mode` 2431, `mail_key` 2439, `mail_shared_key` 2441, `mail_auth` 2450, `mail_id_str` 2458, `mail_text_in` 2460, `mail_first_name` 2466, `mail_store` 2469, `mail_draft` 2523, `mail_after_outcome` 2540, `mail_answer` 2551, `mail_answer_text` 2560, `mail_beat` 2604, `mail_state` 2620, `outreach_copy` 2634 |
| 2679–2790 | reviews and what managers add (scaling plan, Phase 6) | `mod_cfg` 2685, `mod_private` 2686, `review_fresh_mode` 2689, `listing_names` 2694, `content_mode` 2697, `claim_code_on` 2704, `mask_email` 2710, `content_decisions` 2715, `content_apply` 2745, `content_publish` 2770 |
| 2791–3129 | the morning summary, and the pushes that can't wait (scaling plan, Phase 3) | `ap_ctx` 2799, `ap_github_ready` 2806, `summary_on` 2807, `owner_push` 2814, `publish_watch` 2827, `sum_plural` 2850, `sum_when` 2851, `owner_summary` 2853, `sign_in` 3014, `http_get` 3043, `google_email` 3056, `edit_key_state` 3081, `edit_key_out` 3116, `year_end` 3121 |
| 3130–4880 | the routes: one `case` per request (listed under Routes) | — |

### Routes

| Group | Routes (line) |
|---|---|
| one more for a listing | `POST hit` 3135 |
| is everything working? | `GET health` 3152 |
| signing in | `POST login_start` 3162, `POST login_finish` 3191, `POST login_google` 3215, `POST email_start` 3226, `POST email_finish` 3253, `GET me` 3288, `GET school_ask` 3296, `POST school_ask` 3302, `POST logout` 3310, `POST logout_all` 3317, `POST set_name` 3325, `POST basics` 3336, `POST phone_save` 3357, `POST hood_save` 3365 |
| following and favorites | `GET marks` 3375, `POST follow` 3382 |
| stopping from an email, with no sign-in | `GET stopped` 3396, `POST stop` 3408, `POST unmute` 3439, `POST follow_synced` 3448, `POST follow_clear` 3461, `POST fav` 3467, `POST listed` 3480 |
| co-parents | `POST coparent_invite` 3489, `POST coparent_resend` 3503, `POST coparent_cancel` 3512, `POST coparent_accept` 3518, `POST coparent_end` 3564, `POST delete_account` 3577 |
| directors | `GET claimed` 3590, `GET photo` 3607, `GET extras` 3631 |
| notifications | `GET push_key` 3640, `POST push_on` 3647, `POST push_off` 3665, `POST push_mode` 3675, `POST push_test` 3684, `POST push_run` 3696 |
| reviews (scaling plan, Phase 6) | `POST review_add` 3741, `GET review_check` 3787, `GET told_check` 3803, `GET photo_look` 3818 |
| claims by code (Phase 6, call 2; off until "claimByCode" | `POST claim_code_start` 3839, `POST claim_code_finish` 3885 |
| the mailbox script (scaling plan, Phase 5) | `POST mail_in` 3925, `POST mail_out` 3935, `POST mail_sent` 3955, `POST outreach_copy` 3972, `POST ask` 3980, `POST extra_save` 4017, `POST extra_drop` 4099, `POST photo_add` 4108, `POST photo_drop` 4155, `GET claims` 4169, `POST mgr_mail` 4175, `POST claim_add` 4185, `POST claim_drop` 4237, `POST premium_ask` 4247, `POST space_set` 4272, `POST edit_add` 4288 |
| a manager sets its own days, hours, cost, grades and pickup schools (see "a… | `POST listing_fields` 4309 |
| a profile | `GET profile` 4380 |
| the passport | `GET passport` 4386, `POST passport_save` 4390, `POST passport_reset` 4417, `POST school_save` 4436, `POST grades_save` 4446, `POST ages_save` 4459, `POST kids_save` 4473, `POST week_save` 4500, `POST week_delete` 4519, `POST summer_save` 4534, `POST summer_delete` 4544, `POST daysoff_save` 4551, `POST daysoff_delete` 4561, `POST share_one` 4569 |
| groups | `POST group_create` 4614, `POST group_peek` 4632, `POST group_join` 4645, `POST invite_add` 4691, `POST invite_remove` 4714, `POST kid_save` 4725, `POST sync` 4755, `POST kid_delete` 4783, `GET group` 4791, `POST member_decide` 4817, `POST group_leave` 4840, `POST group_code` 4851, `POST group_rename` 4860, `POST group_delete` 4870 |
