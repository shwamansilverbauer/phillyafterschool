# Code map

Written by `scripts/code-map.mjs`. The publishing job rewrites it on `main` after every merge, so it matches `main`.
Don't edit it or commit it from a branch: that copy would conflict. For a branch's own line numbers, run
`node scripts/code-map.mjs --out /tmp/code-map.md`.

Use it to open only the lines you need: find the function here, then read from its line.

## build.mjs (7402 lines)

Run as `node build.mjs`. Reads `data/` and `src/`, writes the finished site to `dist/`.

| Lines | Section | Functions (line) |
|---|---|---|
| 1–82 | (top of the file) | `readJson` 13, `ageStep` 30, `gradesToAges` 32, `agesBetween` 33, `notPosted` 47, `typeIcon` 81 |
| 83–141 | site copy | `copyId` 89, `isRemoved` 93, `T` 94, `copyNow` 107, `emailCopy` 112, `dropEmpty` 125, `stamp` 133, `sharePagePath` 137, `sharePageStamp` 139 |
| 142–163 | helpers | `esc` 143, `link` 144, `expandGrades` 150, `longDate` 157, `checkedOn` 160, `checkedLine` 161, `telHref` 162 |
| 164–176 | validation | `isUrl` 176 |
| 177–488 | links out to programs | `outUrl` 185, `bareHost` 193, `ownHosts` 195, `howToRead` 281, `flat` 283, `namesSchool` 284, `checkList` 287, `isIso` 379, `okDays` 380 |
| 489–818 | page shell | `correctionHref` 504, `dayScene` 509, `weekendScene` 540, `summerScene` 573, `street` 599, `getAppDialog` 638, `layout` 662 |
| 819–824 | calendar files for registration dates | — |
| 825–897 | ↳ days of the week, and days off | `daysText` 826, `daysLine` 827, `pickyDays` 828, `isoAdd` 829, `weekday` 830, `dayDate` 831, `closedDays` 833, `schoolOff` 841, `schoolLastDay` 842, `campsOn` 845, `nextOff` 854, `ordinal` 861, `ordDate` 862, `offSpan` 863, `lowerSeason` 864, `offAsk` 865, `nextOffBar` 866, `ymd` 869, `nextDay` 870, `shortDate` 871, `upcomingDates` 872, `calTitle` 873, `calDetails` 874, `gcalUrl` 875, `icsFile` 879 |
| 898–909 | reviews | `stars` 899, `allReviewsFor` 900, `reviewsFor` 901, `kidReviewsFor` 902, `gradeWord` 903, `kidBy` 905, `monthYear` 906, `schoolShort` 907 |
| 910–946 | pieces shared by the program card and the program page | `gradeText` 911, `gradeStrip` 912, `phoneLink` 917, `contactHtml` 918, `registerText` 919, `datesHtml` 927, `average` 928, `reviewItems` 929, `reviewsBlock` 931, `sourceLinks` 939, `programPath` 940, `fullName` 942 |
| 947–983 | neighborhoods | `hoodSlug` 950, `dayLabel` 952, `daySlug` 953, `dayPath` 954, `schoolHoods` 955, `programHoods` 956, `hoods` 958, `hoodPath` 965, `hoodLinks` 966, `plural` 967, `schoolRow` 970, `haystack` 980 |
| 984–1101 | where things are | `coordsOf` 990, `milesApart` 997, `placesOf` 1000, `NEAR_HOODS` 1010, `milesFrom` 1054, `milesText` 1055, `kindsOf` 1056, `saysHelp` 1061, `offersHelp` 1062, `costKinds` 1063, `freeOnlyFor` 1067, `schoolRun` 1070, `campOnly` 1075, `clubGrades` 1077, `clubsOfType` 1078, `clubDays` 1080, `clubBrief` 1081, `clubsByType` 1082, `itemAttrs` 1084, `typeTags` 1085, `mini` 1088, `servedLines` 1090, `programRow` 1094 |
| 1102–1269 | one row for every list | `offBreaks` 1110, `campAgeList` 1116, `shapeFor` 1117, `listRow` 1121, `heroGo` 1154, `planLine` 1157, `nearRow` 1168, `nearMap` 1169, `sortedSchools` 1178, `focusOn` 1179, `schoolSelect` 1180, `focusCard` 1181, `filterBar` 1206, `bulb` 1267, `noMatch` 1268 |
| 1270–1303 | program card | `card` 1271 |
| 1304–1306 | a page per program | `listNames` 1305 |
| 1307–1318 | dates by email | `longDay` 1316, `sendOn` 1318 |
| 1319–1344 | ↳ this week at a school | `weekMonday` 1323, `schoolWeek` 1325, `weekLabel` 1341, `thisMonday` 1343 |
| 1345–1647 | ↳ when did each date reach the site? | `phillyDay` 1351, `firstSeen` 1352, `postedOn` 1375, `dayAfter` 1376, `signupItems` 1380, `noteDays` 1392, `mailUrl` 1394, `mailLink` 1396, `leadPart` 1410, `lateAlertItems` 1456, `alertsFeed` 1486, `alertsBox` 1497, `followBox` 1533, `datesBox` 1557, `stopPage` 1560, `alertsPage` 1572, `servedBy` 1596, `servedSummary` 1598, `servedPills` 1607, `programAddress` 1611, `firstFit` 1621, `programTitle` 1622, `fold` 1643 |
| 1648–1873 | a program's page | `campOf` 1653, `partsOf` 1655, `runsStrip` 1657, `kindSection` 1658, `offDatesHtml` 1664, `spotItem` 1688, `spotlight` 1689, `programPage` 1697, `programsPage` 1853 |
| 1874–1962 | program types | `KIND_LIST` 1879, `ofKind` 1881, `typeCount` 1882, `liveTypes` 1883, `typeChips` 1884, `kindSections` 1887, `shapedAll` 1894, `typeSections` 1898, `pageNav` 1911, `typesPage` 1912, `typePage` 1922 |
| 1963–1988 | by day of the week | `byDayPage` 1965 |
| 1989–1997 | pages | `forSchool` 1990, `schoolChecked` 1993, `tally` 1994, `clock` 1995, `gradeSpan` 1996 |
| 1998–2048 | the school finder | `streetKey` 2000, `milesBetween` 2001, `finderData` 2006, `finderBox` 2020, `schoolsPage` 2028 |
| 2049–2511 | a page for each school that isn't covered yet | `uncoveredPath` 2058, `nearTo` 2059, `milesPill` 2060, `nearbyFor` 2061, `askPanel` 2073, `uncoveredSchoolPage` 2086, `uncoveredIndexed` 2143, `schoolRequestPage` 2146, `schoolRequestPhp` 2170, `schoolWeekSection` 2182, `schoolPage` 2218, `placeData` 2311, `placeInput` 2312, `offOption` 2315, `heroSearch` 2316, `homePage` 2341, `neighborhoodsPage` 2414, `neighborhoodPage` 2442 |
| 2512–3117 | terms of use | `termsPage` 2516, `privacyPage` 2612, `supportPage` 2770, `aboutPage` 2796, `suggestPage` 2869, `ideasPage` 2957, `ideasThanksPage` 2996, `thanksPage` 3002, `sendPhp` 3010, `fail` 3017, `field` 3023, `one_line` 3028 |
| 3118–3235 | contact | `contactPage` 3119, `contactThanksPage` 3169, `contactPhp` 3174, `fail` 3181, `field` 3187, `one_line` 3192 |
| 3236 | days off | — |
| 3237–3494 | a page for each day, or break, that school is closed | `fullDay` 3242, `monthDay` 3243, `dayOffPage` 3244, `daysOffBits` 3320, `offFacts` 3350, `headsUpBox` 3357, `dayCampsPage` 3361, `daysOffPage` 3403 |
| 3495–3528 | share groups (accounts, class codes) | `premiumMode` 3500, `PM_PRICE` 3506, `PM_PAY` 3516 |
| 3529–3587 | what each planner looks like, for someone who hasn't signed in | `planExample` 3534 |
| 3588–3802 | the planners, for someone who hasn't signed in | `showIcon` 3609, `miniArt` 3631, `heroCta` 3633, `showExample` 3636, `planShow` 3735, `groupsAttrs` 3802 |
| 3803–3881 | directors | `baseDomain` 3809, `claimMode` 3811, `daysSince` 3834, `staleTold` 3835, `asksFor` 3836, `claimListings` 3840, `listingFields` 3847, `notPostedWords` 3856, `listingTools` 3857, `photoSlot` 3866, `premiumSlot` 3869, `spaceSlot` 3871, `claimedMark` 3872, `jumpNav` 3874, `accountHoods` 3876, `groupsScript` 3881 |
| 3882–4136 | small drawings for the account and managers pages, in the site's colors | `artWeek` 3886, `artChip` 3888, `artBox` 3889, `artKid` 3891, `artYearRibbon` 3894, `artPencil` 3904, `artListingKept` 3906, `artStar` 3942, `artBulb` 3943, `artPin` 3944, `artCloudQ` 3945, `artRow` 3947, `accountArt` 3950, `accountPage` 4032, `profilePage` 4117, `movedPage` 4129 |
| 4137–5305 | for the people who manage a program | `CLAIM_GETS` 4139, `CLAIM_GETS_ALL` 4140, `claimDemo` 4148, `directorsPage` 4188, `premiumPage` 4269, `claimWhyOptions` 4413, `claimWords` 4414, `editClaimsPhp` 4433, `tell` 4560, `groupsInfo` 4714, `joinPage` 4719, `groupPage` 4738, `groupsApiPhp` 4750, `queuePhp` 4764, `mailPhp` 4767, `contentPhp` 4770, `MODERATION` 4773, `emailHidden` 4788, `phpCopy` 4794, `boardPage` 4815, `rvNames` 5028, `reviewPage` 5029, `reviewPolicyPage` 5116, `reviewThanksPage` 5162, `reviewNoScriptPhp` 5174, `reviewPhp` 5184, `fail` 5196, `field` 5202, `one_line` 5207 |
| 5306–5388 | sending mail | `pas_mail_key` 5312, `pas_mail_via` 5320, `pas_mail_note` 5322, `pas_mail_state` 5335, `pas_mail_week` 5340, `pas_mail_kind` 5348, `pas_postmark` 5351, `pas_mail_via` 5380, `pas_mail_note` 5381, `pas_mail_state` 5382, `pas_mail_week` 5383, `pas_mail_kind` 5384, `pas_postmark` 5385, `mailerPhp` 5387 |
| 5389–5762 | edit mode | `editAuthPhp` 5398, `edit_key` 5402, `edit_db` 5418, `edit_account` 5440, `edit_admin` 5463, `edit_editor` 5471, `edit_signed_in` 5488, `editSignInPage` 5494, `editIndexPhp` 5508, `editStatsPhp` 5530, `editEmailsPage` 5666, `editEmailsPhp` 5677, `editPage` 5686, `editPhp` 5747, `ghPhp` 5761 |
| 5763–5837 | the research runs' queue | `editQueuePhp` 5764 |
| 5838–5865 | the autopilot as the owner sees it (scaling plan, Phase 3) | `autopilotPhp` 5844, `editAutopilotPage` 5845, `editNeedsPhp` 5863, `editAutopilotPhp` 5864 |
| 5866–5887 | summer camps | `campAreas` 5886, `seasonPill` 5887 |
| 5888–5954 | summer schedule | `lowCost` 5902, `utcDay` 5910, `plusDays` 5911, `mondayOf` 5912, `campWeeks` 5913, `summerPlan` 5940 |
| 5955–5960 | my kids' calendar | — |
| 5961–6377 | Kids' Playground | `mapHood` 5983, `HOOD_AREA` 6043, `mapArea` 6055, `mapAreas` 6056, `surpriseHoods` 6073, `kidsStar` 6110, `kidsDot` 6111, `kidsIcon` 6202, `bingoCard` 6211, `actHits` 6268, `kidsData` 6282, `kidsDataV` 6315, `kidsShowcase` 6320, `kidsHow` 6348, `kidsPage` 6359 |
| 6378–6496 | Account Features | `FEATS` 6382, `featArt` 6385, `featPage` 6417 |
| 6497–6909 | the planners in one place | `schedulesPage` 6499, `todoPage` 6567, `calendarPage` 6606, `summerSchedulePage` 6738, `summerWeeksPage` 6858 |
| 6910–7106 | a page per summer camp | `campPath` 6912, `campLink` 6914, `campAsListing` 6916, `campAges` 6917, `campPrice` 6918, `campHoursShort` 6919, `campWeeksShort` 6920, `summerBlock` 6924, `campPage` 6957, `campMovedPage` 7014, `summerCampsPage` 7028, `freeCampsPage` 7074 |
| 7107–7142 | weekend classes | `weekendAreas` 7112, `weekendByArea` 7113, `weekendRow` 7114, `weekendPage` 7119 |
| 7143–7232 | all programs | `allProgramsPage` 7148, `notFoundPage` 7226 |
| 7233–7402 | write | `write` 7235 |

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
