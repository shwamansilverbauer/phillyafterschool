<?php
// The switches page (/edit/switches/): each feature switch, on or off, in plain words, with what turning it on and off
// does and what it costs. Turning one is one commit to data/switches.json on main, through the key /edit/ publishes
// with; the site then builds, tests and publishes as after any merge, so the change is live in about ten minutes.
// Anyone on the team sees the page; turning a switch needs Switches (step A1: until step A5, only an owner has it).
// Each change is in the repository's history and listed here, and turning a switch back is the undo.
// Generated into edit/switches/index.php by build.mjs, which fills in the marked lines (the config with the switches as
// the published site has them, the sign-in check, the GitHub helpers) and lays out the page from the parts after
// /*HERO*/ and /*BODY*/; edit this file, not the copy in dist/.
$TO = "contact@phillyafterschool.org";
$SITE = "Philly After School";
$SITE_URL = "https://phillyafterschool.org";
$REPO = "shwamansilverbauer/phillyafterschool";
$AP = json_decode('{"branches":["queue-","new-schools-","camps-","weekly-","monthly-check-","manager-edit-"],"authors":["shwamansilverbauer"],"allow":["data/programs.json","data/schools.json","data/camps.json","data/geo.json","data/reading.json","data/news.json","data/school-dates.json","data/reviews.json"],"evidenceDir":"evidence/"}', true);
$LABELS = json_decode('{"p:test-listing-premium":"Test Listing (Premium)","p:test-listing-free":"Test Listing (Free)","p:imagine-that-philly":"Imagine That Philly","p:nebinger-clubs":"School clubs and teams at Nebinger","p:girls-on-the-run":"Girls on the Run","p:soccer-shots-bache-martin":"Soccer Shots at Bache-Martin","p:fairmount-mountain-bike-team":"Fairmount Mountain Bike Team at Bache-Martin","p:beat-the-streets-wrestling":"Beat the Streets wrestling (middle school)","p:philadelphia-city-rowing":"Philadelphia City Rowing (middle school)","p:nebinger-arts-partners":"Arts partners and Science Olympiad at Nebinger","p:meredith-clubs":"Meredith after-school clubs","p:coppin-clubs":"School clubs and ensembles at Coppin","p:zhang-sah":"Zhang Sah","p:zhang-sah-mt-airy":"Zhang Sah (Mt. Airy)","p:jordan-family-learning-center":"Jordan Family Learning Center","p:shot-tower-rec":"Shot Tower Recreation Center","p:chew-playground":"Chew Playground","p:wharton-square-playground":"Wharton Square Playground","p:disilvestro-playground":"DiSilvestro Playground","p:francisville-rec":"Francisville Playground & Rec Center","p:clemente-playground":"Clemente Playground","p:rumph-rec":"Rumph Recreation Center","p:mount-airy-playground":"Mount Airy Playground","p:marian-anderson-rec":"Marian Anderson Recreation Center","p:capitolo-playground":"Capitolo Playground","p:markward-playground":"Markward Playground","p:philly-inmovement":"Philly InMovement: MOVE After School","p:settlement-kaleidoscope-plus":"Settlement Music School: Kaleidoscope Plus","p:philly-art-center-qv":"Philly Art Center, Queen Village","p:old-pine":"The NeighborHub","p:parent-infant-center":"Parent Infant Center After School Center","p:butchers-sew-shop":"Butcher’s Sew Shop Junior","p:mister-johns-music":"Mister John’s Music","p:music-theatre-philly":"Music Theatre Philly","p:arden-drama-school":"Arden Drama School","p:walnut-street-theatre-school":"Walnut Street Theatre School","p:coco-academy":"CoCo Academy","p:queen-and-rook":"Queen & Rook Game Cafe","p:everland-homework-club":"Homework Club at Everland","p:beehive-at-bok":"Beehive at Bok","p:dandelion-after-school":"Dandelion After School","p:code-ninjas-south-philly":"Code Ninjas (South Philly)","p:brilliant-minds":"Brilliant Minds","p:early-childhood-environment":"Early Childhood Environment","p:principal-academy":"Principal Academy","p:little-shepherds":"Little Shepherds Christian Learning Center","p:movemakers":"MoveMakers Philly","p:kids-on-12th":"Kids on 12th","p:columbus-square-rec":"Columbus Square Recreation Center","p:hawthorne-cultural-center":"Hawthorne Cultural Center","p:starr-garden-rec":"Starr Garden Recreation Center","p:palumbo-rec":"Palumbo Recreation Center","p:mighty-writers-el-futuro":"Mighty Writers El Futuro","p:free-library-leap":"Free Library LEAP","p:fleisher-art-memorial":"Fleisher Art Memorial","p:makom-community":"Makom Community","p:vare-washington-edey":"Extended Day, Extended Year at Vare-Washington","p:childs-edey":"Extended Day, Extended Year at Childs","p:vare-washington-clubs":"School clubs and teams at Vare-Washington","p:sunrise-mccall":"Sunrise of Philadelphia at McCall","p:sunrise-stanton":"Sunrise of Philadelphia at Stanton","p:mccall-clubs":"McCall clubs and teams","p:sawubona-creativity-project":"Sawubona Creativity Project","p:playarts-day-camps":"PlayArts day camps","p:philly-rock-gym-day-camps":"Philadelphia Rock Gym","p:skate-the-foundry":"Skate The Foundry","p:pafa-saturday-art":"PAFA Saturday Studio Art","p:moore-young-artists-workshop":"Moore Young Artists Workshop","p:philadelphia-museum-of-art-kids":"Philadelphia Museum of Art: Art Kids Classes","p:made-institute-sunday-sewing":"MADE Institute: Sunday Sewing","p:rock-school-for-dance":"The Rock School for Dance Education","p:koresh-school-of-dance":"Koresh School of Dance","p:school-of-philadelphia-ballet":"School of Philadelphia Ballet","p:zazz-dance":"ZAZZ","p:ics-21st-century":"21st Century Community Learning Center at ICS at Independence Charter","p:beacon-center":"Beacon Center for Children: After-School Program","p:evolve-dance":"Evolve Dance","p:martial-posture":"Martial Posture After School","p:yous-fitfulness":"Yous “Fitfulness” After-School","p:temple-music-prep-cmsp":"Temple Music Prep: Community Music Scholars","p:wissahickon-skating-club":"Wissahickon Skating Club","p:penn-ice-rink":"Penn Ice Rink","p:starfinder-saturday-soccer":"Starfinder: Saturday soccer","p:franklin-institute-pacts":"The Franklin Institute: PACTS","p:macguffin-theatre":"MacGuffin Theatre & Film Company","p:philadelphia-dance-academy":"The Philadelphia Dance Academy","p:sunrise-kirkbride":"Sunrise of Philadelphia at Kirkbride","p:sunrise-key":"Sunrise of Philadelphia at Key","p:kirkbride-clubs":"Kirkbride clubs and teams","p:sunrise-southwark":"Sunrise of Philadelphia at Southwark","p:southwark-clubs":"Southwark clubs and teams","p:stanton-clubs":"School clubs and teams at Stanton","p:marian-anderson-clubs":"School clubs and teams at Marian Anderson","p:childs-clubs":"School clubs and teams at Childs","p:bache-martin-clubs":"School clubs and teams at Bache-Martin","p:greenfield-clubs":"School clubs and teams at Greenfield","p:east-passyunk-rec":"East Passyunk Community Center","p:philadelphia-martial-arts-academy":"Philadelphia Martial Arts Academy","p:fitness-alive-south-philly":"Fitness Alive: swim lessons in South Philly","p:christian-street-ymca":"Christian Street YMCA","p:hudson-table-philadelphia":"Hudson Table","p:rizzo-rink":"Rizzo Rink","p:flips-4-kidz":"Flips 4 Kidz","p:equilibrium-dance-academy":"Equilibrium Dance Academy","p:blue-chip-flag-south-philadelphia":"Blue Chip Flag football, South Philadelphia","p:kumon-south-philadelphia":"Kumon Math & Reading Center of South Philadelphia","p:pennsport-school-of-dance":"Pennsport School of Dance","p:philly-pack":"Philly PACK","p:magic-gardens-family-jams":"Philadelphia’s Magic Gardens: Family Jams","p:phield-house":"Phield House","p:philadelphia-school-of-circus-arts":"Philadelphia School of Circus Arts","p:schuylkill-center":"The Schuylkill Center for Environmental Education","p:flipout-productions":"FlipOut Productions","p:elite-sports-factory":"Elite Sports Factory","p:movement-callowhill":"Movement Callowhill","p:the-philadelphia-school":"Camp TPS at The Philadelphia School","p:nlarts":"NLArts","p:philadelphia-youth-basketball":"Philadelphia Youth Basketball","p:awbury-arboretum":"Awbury Arboretum","p:skilladelphia":"Skilladelphia","p:philly-art-center-mt-airy":"Philly Art Center, Mt. Airy","p:philly-art-center-fairmount":"Philly Art Center (Fairmount)","p:uykq-after-care":"Urban Youth King & Queens (UYKQ) After-School","p:byers-after-school":"Russell Byers Charter School: After School Program","p:cpa-robert-morris":"Caring People Alliance at Robert Morris","p:morris-clubs":"School clubs at Robert Morris","p:water-tower-rec":"Water Tower Recreation Center","p:mastermindz-thomas":"Mastermindz Aftercare at Mastery Thomas","p:safehaven-thomas":"SafeHaven Aftercare at Mastery Thomas","p:bgc-emlen":"Boys & Girls Club at Emlen","p:emlen-clubs":"School clubs at Emlen","p:legacy-champions-on-the-rise":"LEGACY Champions on the Rise at Wright","p:sbnp-wright":"Shoot Basketballs NOT People: After School at Wright","p:zhang-sah-school-based":"Zhang Sah School-Based Programs","p:iac-edmonds":"Indochinese American Council (IAC) Afterschool at Edmonds","p:ymwic-edmonds":"Young Men and Women In Charge (YMWIC) at Edmonds","p:mander-playground":"Mander Playground","p:gathers-rec":"Gathers Recreation Center","p:happy-hollow-playground":"Happy Hollow Playground","p:ela-willard":"Early Life Academy at Willard","p:wes-willard":"WES Health: WLCAS at Willard","p:uacs-lea":"UACS After-School Program at Lea","p:safe-haven-rhoads":"Safe Haven IV at Rhoads","p:rebel-tumblers-rhoads":"Rebel Arts Movement: Rebel Tumblers at Rhoads","p:ymca-juniata-park":"YMCA OST School Program at Juniata Park","p:asas-juniata-park":"After-School All-Stars at Juniata Park","p:bgc-greenberg":"Boys & Girls Club at Greenberg","p:philly-kidz-greenberg":"Philly KiDZ Initiative at Greenberg","p:pennypack-environmental-center":"Pennypack Environmental Center: Afterschool Adventures","p:gpca-fell":"GPCA Out of School Time at Fell","p:ace-locke":"Community Council ACE Program at Locke","p:ela-richmond":"Early Life Academy at Richmond","p:ela-webster":"Early Life Academy at Webster","p:webster-clubs":"After-school clubs at Webster","p:bgc-stephen-girard":"Boys & Girls Club at Stephen Girard","p:bgc-mifflin":"Boys & Girls Club at Mifflin","p:cpa-south-bgc":"Caring People Alliance: South Philadelphia Boys & Girls Club","p:lee-cultural-center":"Lee Cultural Center","p:cohocksink-rec":"Cohocksink Recreation Center","p:ymca-dunbar":"YMCA Out of School Time at Dunbar","p:catholic-charities-cayuga":"Catholic Charities OST at Cayuga","p:catholic-charities-mayfair":"Catholic Charities OST at Mayfair","p:bgc-bayard-taylor":"Boys & Girls Club at Bayard Taylor","p:xiente-moffet":"Xiente After Care at Moffet","p:al-bustan-moffet":"Al-Bustan Drumming at Moffet","p:philly-kidz-anne-frank":"Philly KiDZ Initiative at Anne Frank","p:dendy-rec":"Dendy Recreation Center","p:hunting-park-rec":"Hunting Park Recreation Area","p:towey-playground":"Towey Playground","p:ymca-kelley":"YMCA Out of School Time at Kelley","p:ymca-gideon":"YMCA Out of School Time at Gideon","p:ymca-blaine":"YMCA Out of School Time at Blaine","p:ymca-hopkinson":"YMCA Out of School Time at Hopkinson","p:kelley-clubs":"School clubs and teams at Kelley","p:gideon-clubs":"School clubs and teams at Gideon","p:blaine-clubs":"School clubs and teams at Blaine","p:hopkinson-clubs":"School clubs and teams at Hopkinson","p:penn-alexander-clubs":"School clubs and teams at Penn Alexander","p:gpca-steel":"GPCA After School at Steel","p:steel-clubs":"School clubs and teams at Steel","p:ad-prima-clubs":"School clubs and teams at Ad Prima","p:pyn-conwell":"PYN AIM Afterschool at Conwell","p:lets-dance-conwell":"Philadelphia Ballet: Let’s Dance at Conwell","p:conwell-clubs":"School clubs and teams at Conwell","p:ecs-mya":"Episcopal Community Services: After School at MYA","p:auni-cooking-club":"AUNI after-school cooking club (Netter Center) at MYA","p:mya-clubs":"School clubs and teams at MYA","p:ace-martha-washington":"Community Council ACE Program at Martha Washington","p:ace-rhoads":"Community Council ACE Program at Rhoads","p:dance-exchange-olney":"Dance Exchange at Olney at Olney Elementary","p:martha-washington-clubs":"School clubs and teams at Martha Washington","p:playarts-afterschool":"PlayArts AfterSchool","p:fishtown-rec":"Fishtown Recreation Center","p:shissler-rec":"Shissler Recreation Center","p:stem-prep":"STEM Prep: After-School STEM","p:adaire-clubs":"School clubs and teams at Adaire","p:community-academy-clubs":"School clubs and teams at Community Academy","p:change-4-a-dollar-mastery-prep":"Change 4 A Dollar at Mastery Prep","p:mastery-prep-clubs":"School clubs and teams at Mastery Prep","p:gamp-clubs":"School clubs and teams at GAMP","p:aspira-acap-esperanza":"ASPIRA Children’s Achievement Program at Esperanza at Esperanza Elementary","p:aspira-hostos":"Hostos After School Program (ASPIRA)","p:hostos-clubs":"After-school sports clubs at Hostos","p:esperanza-elementary-clubs":"School clubs and teams at Esperanza Elementary","p:baywaycares-mastery-cleveland":"Baywaycares at Mastery Cleveland","p:mastery-cleveland-clubs":"School clubs and teams at Mastery Cleveland","p:asas-mcdaniel":"After-School All-Stars at McDaniel","p:brooklyn-robot-foundry-mcdaniel":"Brooklyn Robot Foundry at McDaniel","p:brooklyn-robot-foundry-fundays":"Brooklyn Robot Foundry: Foundry Fundays (East Falls)","p:sunrise-blankenburg":"Sunrise of Philadelphia at Blankenburg","p:blankenburg-clubs":"School clubs and programs at Blankenburg","p:gla-southwest-clubs":"School sports at GLA Southwest","p:hackett-clubs":"School clubs and activities at Hackett","p:uacs-hamilton":"UACS After-School Program at Hamilton","p:hamilton-clubs":"School sports and teams at Hamilton","p:christy-rec":"Christy Recreation Center","p:baywaycares-mastery-harrity":"Baywaycares at Mastery Harrity","p:mastery-harrity-clubs":"School clubs and teams at Mastery Harrity","p:right-at-school-ethel-allen":"Right At School at Dr. Ethel Allen","p:ethel-allen-clubs":"School clubs and teams at Ethel Allen","p:joshuas-academy-mastery-wister":"Joshua’s Academy at Mastery Wister","p:mastery-wister-clubs":"School clubs and teams at Mastery Wister","p:girls-inc-heston":"Girls Inc. H.Y.P.E. at Heston","p:heston-clubs":"School clubs and teams at Heston","p:sunrise-mcmichael":"Sunrise of Philadelphia at McMichael","p:mcmichael-clubs":"School clubs and programs at McMichael","p:squashsmarts":"SquashSmarts","p:miles-mack-playground":"Miles Mack Playground","p:cora-northwood":"YouthCOR at Northwood","p:northwood-clubs":"School clubs and sports at Northwood","p:uacs-comegys":"UACS After-School Program at Comegys","p:comegys-clubs":"School sports at Comegys","p:baywaycares-mastery-clymer":"Baywaycares at Mastery Clymer","p:mastery-clymer-clubs":"School clubs and teams at Mastery Clymer","p:harlem-lacrosse-olney":"Harlem Lacrosse at Olney Elementary","p:cora-olney":"CORA Services before and after care at Olney at Olney Elementary","p:ziehler-playground":"Ziehler Playground","p:sunrise-bluford":"Sunrise of Philadelphia at Bluford","p:legacy-mcclure":"LEGACY Champions on the Rise at McClure","p:belmont-academy-ost":"Belmont Academy after school (OST)","p:greener-partners-belmont-academy":"Greener Partners at Belmont Academy","p:belmont-charter-ost":"Belmont Charter after school (OST)","p:catharine-clubs":"School clubs and partners at Catharine","p:mcclure-clubs":"School clubs and partners at McClure","p:bluford-clubs":"School clubs, teams and partners at Bluford","p:mccreesh-playground":"McCreesh Playground","p:sunrise-bryant":"Sunrise of Philadelphia at Bryant","p:bryant-clubs":"School clubs and partners at Bryant","p:ecs-add-b-anderson":"Episcopal Community Services: After School at Add B. Anderson","p:add-b-anderson-clubs":"School clubs and partners at Add B. Anderson","p:ymca-rhodes":"YMCA Out of School Time at Rhodes","p:rhodes-clubs":"School clubs and teams at Rhodes","p:shuler-playground":"Shuler Playground","p:ymca-duckrey":"YMCA Out of School Time at Duckrey","p:duckrey-clubs":"School teams and after-school programs at Duckrey","p:winchester-playground":"Winchester Playground","p:ymca-potter-thomas":"YMCA Out of School Time at Potter-Thomas","p:potter-thomas-clubs":"School clubs and partners at Potter-Thomas","p:mastermindz-mastery-mann":"Mastermindz Aftercare at Mastery Mann","p:mastery-mann-clubs":"School clubs and teams at Mastery Mann","p:mastermindz-mastery-smedley":"Mastermindz Aftercare at Mastery Smedley","p:mastery-smedley-clubs":"School clubs and teams at Mastery Smedley","p:tacony-clubs":"School clubs and teams at Tacony Academy","p:north-light-kidzone":"North Light KidZone","p:dobson-clubs":"School clubs and teams at Dobson","p:roxy-after-school":"Roxy After-School Program","p:shawmont-clubs":"School clubs and partners at Shawmont","p:ymca-base-fitzpatrick":"YMCA Before & After School Enrichment at Fitzpatrick","p:pyn-fitzpatrick":"PYN AIM Afterschool at Fitzpatrick","p:fitzpatrick-clubs":"School clubs at Fitzpatrick","p:launch-philly-dick":"Launch Philly Creative Kids at William Dick","p:dick-partners":"School partners at William Dick","p:as-jenks-clubs":"School clubs at A.S. Jenks","p:cyba-basketball":"CYBA Free After School Sports Program at William Dick","p:sunrise-bregy":"Sunrise of Philadelphia at Bregy","p:bregy-clubs":"School clubs and partners at Bregy","p:launch-philly-peirce":"Launch Philly at Peirce","p:peirce-clubs":"School clubs and partners at Peirce","p:methodist-services-welsh":"Methodist Services after school at Welsh","p:welsh-partners":"School partners at Welsh","p:fell-partners":"School partners at Fell","p:pyb-mifflin":"Philadelphia Youth Basketball at Mifflin","p:bayard-taylor-partners":"School partners at Bayard Taylor","p:legacy-oec":"LEGACY Champions on the Rise at OEC","p:oec-clubs":"School clubs, teams and partners at OEC","p:legacy-pennell":"LEGACY Champions on the Rise at Pennell","p:pennell-clubs":"School clubs and partners at Pennell","p:right-at-school-prince-hall":"Right At School at Prince Hall","p:prince-hall-clubs":"School clubs and partners at Prince Hall","p:mural-arts-lamberton":"Mural Arts after school at Lamberton","p:lamberton-clubs":"School clubs and partners at Lamberton","p:yalc-ellwood":"Young Achievers Learning Center at Ellwood","p:ellwood-clubs":"School clubs at Ellwood","p:ymca-hartranft":"YMCA Out of School Time at Hartranft","p:hartranft-clubs":"School clubs and teams at Hartranft","p:sunrise-barry":"Sunrise of Philadelphia at Barry","p:barry-clubs":"School clubs and partners at Barry","p:ymca-sheppard":"YMCA Out of School Time at Sheppard","p:sheppard-clubs":"School programs at Sheppard","p:bgc-ludlow":"Boys & Girls Club at Ludlow","p:ludlow-clubs":"School clubs, teams and partners at Ludlow","p:girard-partners":"School partners at Stephen Girard","p:hackett-partners":"After-school programs the school names at Hackett","p:baywaycares-northwood":"Baywaycares at Northwood","p:green-woods-clubs":"After-school clubs and teams at Green Woods","p:sunrise-morton":"Sunrise of Philadelphia at Morton","p:morton-clubs":"School clubs and teams at Morton","p:new-foundations-paw-pals":"Paw Pals Aftercare at New Foundations","p:new-foundations-clubs":"School teams at New Foundations","p:bgc-ben-franklin":"Boys & Girls Club at Ben Franklin","p:bgc-sullivan":"Boys & Girls Club at Sullivan","p:bgc-forrest":"Boys & Girls Club at Forrest","p:methodist-services-farrell":"Methodist Services after school at Farrell","p:methodist-services-gompers":"Methodist Services after school at Gompers","p:al-bustan-farrell":"Al-Bustan Arab Arts at Farrell","p:occcda-carnell":"OCCCDA After School at Carnell","p:yalc-carnell":"Young Achievers Learning Center at Carnell","p:tarken-rec":"Tarken Recreation Center","p:carmella-playground":"Carmella Playground","p:gambrel-playground":"Gambrel Playground","p:russo-park":"Russo Park","p:ben-franklin-clubs":"School clubs and partners at Ben Franklin","p:sullivan-clubs":"School clubs and partners at Sullivan","p:farrell-clubs":"School clubs and partners at Farrell","p:forrest-clubs":"School clubs and partners at Forrest","p:carnell-clubs":"School partners at Carnell","p:bgc-solis-cohen":"Boys & Girls Club at Solis-Cohen","p:cora-jh-brown":"YouthCOR before and after care at J.H. Brown","p:jh-brown-clubs":"School clubs and teams at J.H. Brown","p:penrose-clubs":"School clubs, music and teams at Penrose","p:iac-cooke":"Indochinese American Council (IAC) Afterschool at Cooke","p:pyn-cooke":"PYN AIM Afterschool at Cooke","p:pal-tilden":"PAL Center at Tilden","p:tilden-clubs":"School clubs and teams at Tilden","p:ad-prima-overbrook-clubs":"School clubs and teams at Ad Prima Overbrook","p:beyond-basic-learning-academy":"Beyond Basic Learning Academy","p:wcs-after-school":"Wissahickon Charter After School Program at Wissahickon Charter (Awbury)","p:wcs-sports-clubs":"School sports and extracurricular activities at Wissahickon Charter (Awbury)","c:philly-art-center":"Philly Art Center (summer camp)","c:fleisher-art-memorial-camp":"Fleisher Art Memorial (summer camp)","c:mister-johns-music-camp":"Mister John’s Music (summer camp)","c:music-theatre-philly-camp":"Music Theatre Philly (summer camp)","c:movemakers-camp":"MoveMakers Philly (summer camp)","c:queen-and-rook-camp":"Queen & Rook Game Cafe (summer camp)","c:parks-and-rec-camps":"Philadelphia Parks & Recreation day camps (summer camp)","c:theatre-horizon-woodmere":"Theatre Horizon drama camp at Woodmere (summer camp)","c:butchers-sew-shop-camp":"Butcher’s Sew Shop Junior (summer camp)","c:clay-studio-camp":"The Clay Studio (summer camp)","c:pafa-camp":"PAFA summer art camp (summer camp)","c:moore-young-artists":"Moore College of Art & Design youth courses (summer camp)","c:school-of-rock-philadelphia":"School of Rock Philadelphia (summer camp)","c:arden-summer-camp":"Arden Drama School (summer camp)","c:camp-walnut":"Camp Walnut at Walnut Street Theatre (summer camp)","c:macguffin-camps":"MacGuffin Theatre & Film Company (summer camp)","c:flipout-camp":"FlipOut Productions (summer camp)","c:philadelphia-ballet-camps":"School of Philadelphia Ballet dance camps (summer camp)","c:wissahickon-figure-skating":"Wissahickon Skating Club figure skating camp (summer camp)","c:philadelphia-dance-academy":"The Philadelphia Dance Academy (summer camp)","c:legacy-tennis-camp":"Legacy Youth Tennis community camp (summer camp)","c:ceo-camp-phield-house":"C.E.O. Camp at Phield House (summer camp)","c:awbury-adventures":"Awbury Adventures at Awbury Arboretum (summer camp)","c:camp-schuylkill":"Camp Schuylkill at the Schuylkill Center (summer camp)","c:morris-arboretum-camp":"Nature Explorers at Morris Arboretum & Gardens (summer camp)","c:circus-arts-camp":"Philadelphia School of Circus Arts (summer camp)","c:work-to-ride-camp":"Work to Ride at Chamounix Equestrian Center (summer camp)","c:seaport-summer-camp":"Seaport Summer Camp at Independence Seaport Museum (summer camp)","c:taller-puertorriqueno-camp":"Taller Puertorriqueño (summer camp)","c:camp-tps":"Camp TPS at The Philadelphia School (summer camp)","c:ymca-day-camps":"Greater Philadelphia YMCA day camps (summer camp)","c:summer-achievers-edey":"Summer Achievers at Extended Day, Extended Year schools (summer camp)","c:allens-lane-art-camp":"Allens Lane Art Center summer art camp (summer camp)","c:nlarts-summer-camp":"NLArts summer art camp (summer camp)","c:yes-and-camp":"Yes! And… Collaborative Arts camps (summer camp)","c:zazz-summer-camp":"ZAZZ Dance & Drama (summer camp)","c:sawubona-summer-camp":"Sawubona Creativity Project (summer camp)","c:zoomdance-camp":"ZoomDance camp (summer camp)","c:dandelion-summer-camp":"The Dandelion Project summer camp (summer camp)","c:rutabaga-naturearts":"Rutabaga NatureArts summer camp (summer camp)","c:skate-the-foundry-camp":"Skate The Foundry skateboard camp (summer camp)","c:lavner-tech-camp-upenn":"Camp Tech Revolution at UPenn (Lavner) (summer camp)","c:philly-rock-gym-camps":"Philadelphia Rock Gym summer camps (summer camp)","c:coco-academy-summer-camp":"CoCo Academy (summer camp)","c:philly-pack-summer-camp":"Philly PACK (summer camp)","c:esf-camps":"ESF Camps (summer camp)","c:skateboard-academy-rizzo-rink":"The Skateboard Academy summer camp at Rizzo Rink (summer camp)","c:hawk-hill-day-camp":"Hawk Hill Day Camp at Saint Joseph’s University (Future Stars) (summer camp)","c:kids-on-12th-summer-camp":"Kids on 12th summer camp (summer camp)","c:stem-prep-summer-camp":"STEM Prep summer camp (summer camp)","c:camp-nerd-street":"Camp Nerd Street video game and esports camp (summer camp)","c:makom-community-camp":"Makom Community (summer camp)","c:natural-creativity-camp":"Creativity Camp at Natural Creativity (summer camp)","c:neighborhub-summer-in-the-city":"The NeighborHub: Summer in the City (summer camp)","c:miquon-day-camp":"Miquon Day Camp (summer camp)","c:waldorf-school-summer-camps":"Summer camps at the Waldorf School of Philadelphia (summer camp)","c:greene-street-friends-summerfriends":"SummerFriends Camp at Greene Street Friends School (summer camp)","c:college-settlement-day-camp":"Day Camp at the Summer Camps at College Settlement (summer camp)","c:ensemble-arts-summer-arts-sessions":"Ensemble Arts Philly Middle School Summer Arts Sessions (summer camp)","c:play-on-philly-summer":"Play On Philly Summer Program (summer camp)","c:la-salle-steam-summer-camp":"La Salle University STEAM Summer Enrichment Camp (summer camp)","c:drexel-young-dragons":"Young Dragons summer STEAM camps at Drexel University (summer camp)","c:riverbend-gladwyne-camp":"Riverbend summer camp at the Gladwyne Preserve (summer camp)","s:nebinger":"Nebinger","d:nebinger":"Nebinger dates","s:meredith":"Meredith","d:meredith":"Meredith dates","s:coppin":"Coppin","d:coppin":"Coppin dates","s:vare-washington":"Vare-Washington","d:vare-washington":"Vare-Washington dates","s:stanton":"Stanton","d:stanton":"Stanton dates","s:mccall":"McCall","d:mccall":"McCall dates","s:kirkbride":"Kirkbride","d:kirkbride":"Kirkbride dates","s:southwark":"Southwark","d:southwark":"Southwark dates","s:columbus-charter":"Columbus Charter","d:columbus-charter":"Columbus Charter dates","s:marian-anderson":"Marian Anderson","d:marian-anderson":"Marian Anderson dates","s:lingelbach":"Lingelbach","d:lingelbach":"Lingelbach dates","s:houston":"Houston","d:houston":"Houston dates","s:childs":"Childs","d:childs":"Childs dates","s:bache-martin":"Bache-Martin","d:bache-martin":"Bache-Martin dates","s:independence-charter":"Independence Charter","d:independence-charter":"Independence Charter dates","s:greenfield":"Greenfield","d:greenfield":"Greenfield dates","s:jenks":"J.S. Jenks","d:jenks":"J.S. Jenks dates","s:byers":"Russell Byers","d:byers":"Russell Byers dates","s:cook-wissahickon":"Cook-Wissahickon","d:cook-wissahickon":"Cook-Wissahickon dates","s:morris":"Robert Morris","d:morris":"Robert Morris dates","s:henry":"C.W. Henry","d:henry":"C.W. Henry dates","s:mastery-thomas":"Mastery Thomas","d:mastery-thomas":"Mastery Thomas dates","s:emlen":"Emlen","d:emlen":"Emlen dates","s:wright":"Wright","d:wright":"Wright dates","s:jb-kelly":"J.B. Kelly","d:jb-kelly":"J.B. Kelly dates","s:edmonds":"Edmonds","d:edmonds":"Edmonds dates","s:willard":"Willard","d:willard":"Willard dates","s:lea":"Lea","d:lea":"Lea dates","s:rhoads":"Rhoads","d:rhoads":"Rhoads dates","s:juniata-park":"Juniata Park","d:juniata-park":"Juniata Park dates","s:greenberg":"Greenberg","d:greenberg":"Greenberg dates","s:fell":"Fell","d:fell":"Fell dates","s:locke":"Locke","d:locke":"Locke dates","s:richmond":"Richmond","d:richmond":"Richmond dates","s:stephen-girard":"Stephen Girard","d:stephen-girard":"Stephen Girard dates","s:mifflin":"Mifflin","d:mifflin":"Mifflin dates","s:dunbar":"Dunbar","d:dunbar":"Dunbar dates","s:cayuga":"Cayuga","d:cayuga":"Cayuga dates","s:bayard-taylor":"Bayard Taylor","d:bayard-taylor":"Bayard Taylor dates","s:moffet":"Moffet","d:moffet":"Moffet dates","s:anne-frank":"Anne Frank","d:anne-frank":"Anne Frank dates","s:kelley":"Kelley","d:kelley":"Kelley dates","s:penn-alexander":"Penn Alexander","d:penn-alexander":"Penn Alexander dates","s:gideon":"Gideon","d:gideon":"Gideon dates","s:blaine":"Blaine","d:blaine":"Blaine dates","s:hopkinson":"Hopkinson","d:hopkinson":"Hopkinson dates","s:steel":"Steel","d:steel":"Steel dates","s:ad-prima":"Ad Prima","d:ad-prima":"Ad Prima dates","s:conwell":"Conwell","d:conwell":"Conwell dates","s:mya":"MYA","d:mya":"MYA dates","s:martha-washington":"Martha Washington","d:martha-washington":"Martha Washington dates","s:adaire":"Adaire","d:adaire":"Adaire dates","s:community-academy":"Community Academy","d:community-academy":"Community Academy dates","s:mastery-prep":"Mastery Prep","d:mastery-prep":"Mastery Prep dates","s:gamp":"GAMP","d:gamp":"GAMP dates","s:esperanza-elementary":"Esperanza Elementary","d:esperanza-elementary":"Esperanza Elementary dates","s:hackett":"Hackett","d:hackett":"Hackett dates","s:mastery-cleveland":"Mastery Cleveland","d:mastery-cleveland":"Mastery Cleveland dates","s:mcdaniel":"McDaniel","d:mcdaniel":"McDaniel dates","s:blankenburg":"Blankenburg","d:blankenburg":"Blankenburg dates","s:gla-southwest":"GLA Southwest","d:gla-southwest":"GLA Southwest dates","s:hamilton":"Hamilton","d:hamilton":"Hamilton dates","s:mastery-harrity":"Mastery Harrity","d:mastery-harrity":"Mastery Harrity dates","s:ethel-allen":"Ethel Allen","d:ethel-allen":"Ethel Allen dates","s:mastery-wister":"Mastery Wister","d:mastery-wister":"Mastery Wister dates","s:heston":"Heston","d:heston":"Heston dates","s:mcmichael":"McMichael","d:mcmichael":"McMichael dates","s:northwood":"Northwood","d:northwood":"Northwood dates","s:comegys":"Comegys","d:comegys":"Comegys dates","s:mastery-clymer":"Mastery Clymer","d:mastery-clymer":"Mastery Clymer dates","s:olney":"Olney Elementary","d:olney":"Olney Elementary dates","s:catharine":"Catharine","d:catharine":"Catharine dates","s:mcclure":"McClure","d:mcclure":"McClure dates","s:belmont-academy":"Belmont Academy","d:belmont-academy":"Belmont Academy dates","s:belmont-charter":"Belmont Charter","d:belmont-charter":"Belmont Charter dates","s:bluford":"Bluford","d:bluford":"Bluford dates","s:bryant":"Bryant","d:bryant":"Bryant dates","s:add-b-anderson":"Add B. Anderson","d:add-b-anderson":"Add B. Anderson dates","s:rhodes":"Rhodes","d:rhodes":"Rhodes dates","s:duckrey":"Duckrey","d:duckrey":"Duckrey dates","s:potter-thomas":"Potter-Thomas","d:potter-thomas":"Potter-Thomas dates","s:mastery-mann":"Mastery Mann","d:mastery-mann":"Mastery Mann dates","s:mastery-smedley":"Mastery Smedley","d:mastery-smedley":"Mastery Smedley dates","s:dobson":"Dobson","d:dobson":"Dobson dates","s:shawmont":"Shawmont","d:shawmont":"Shawmont dates","s:fitzpatrick":"Fitzpatrick","d:fitzpatrick":"Fitzpatrick dates","s:dick":"William Dick","d:dick":"William Dick dates","s:as-jenks":"A.S. Jenks","d:as-jenks":"A.S. Jenks dates","s:bregy":"Bregy","d:bregy":"Bregy dates","s:peirce":"Peirce","d:peirce":"Peirce dates","s:welsh":"Welsh","d:welsh":"Welsh dates","s:oec":"OEC","d:oec":"OEC dates","s:pennell":"Pennell","d:pennell":"Pennell dates","s:prince-hall":"Prince Hall","d:prince-hall":"Prince Hall dates","s:lamberton":"Lamberton","d:lamberton":"Lamberton dates","s:ellwood":"Ellwood","d:ellwood":"Ellwood dates","s:hartranft":"Hartranft","d:hartranft":"Hartranft dates","s:barry":"Barry","d:barry":"Barry dates","s:sheppard":"Sheppard","d:sheppard":"Sheppard dates","s:ludlow":"Ludlow","d:ludlow":"Ludlow dates","s:green-woods":"Green Woods","d:green-woods":"Green Woods dates","s:morton":"Morton","d:morton":"Morton dates","s:new-foundations":"New Foundations","d:new-foundations":"New Foundations dates","s:ben-franklin":"Ben Franklin","d:ben-franklin":"Ben Franklin dates","s:carnell":"Carnell","d:carnell":"Carnell dates","s:sullivan":"Sullivan","d:sullivan":"Sullivan dates","s:farrell":"Farrell","d:farrell":"Farrell dates","s:forrest":"Forrest","d:forrest":"Forrest dates","s:webster":"Webster","d:webster":"Webster dates","s:key":"Key","d:key":"Key dates","s:hostos":"Hostos","d:hostos":"Hostos dates","s:gompers":"Gompers","d:gompers":"Gompers dates","s:tacony":"Tacony Academy","d:tacony":"Tacony Academy dates","s:mayfair":"Mayfair","d:mayfair":"Mayfair dates","s:solis-cohen":"Solis-Cohen","d:solis-cohen":"Solis-Cohen dates","s:penrose":"Penrose","d:penrose":"Penrose dates","s:jh-brown":"J.H. Brown","d:jh-brown":"J.H. Brown dates","s:cooke":"Cooke","d:cooke":"Cooke dates","s:tilden":"Tilden","d:tilden":"Tilden dates","s:ad-prima-overbrook":"Ad Prima Overbrook","d:ad-prima-overbrook":"Ad Prima Overbrook dates","s:wissahickon-charter-awbury":"Wissahickon Charter (Awbury)","d:wissahickon-charter-awbury":"Wissahickon Charter (Awbury) dates"}', true);
$SCHOOLS = json_decode('{"nebinger":"Nebinger","meredith":"Meredith","coppin":"Coppin","vare-washington":"Vare-Washington","stanton":"Stanton","mccall":"McCall","kirkbride":"Kirkbride","southwark":"Southwark","columbus-charter":"Columbus Charter","marian-anderson":"Marian Anderson","lingelbach":"Lingelbach","houston":"Houston","childs":"Childs","bache-martin":"Bache-Martin","independence-charter":"Independence Charter","greenfield":"Greenfield","jenks":"J.S. Jenks","byers":"Russell Byers","cook-wissahickon":"Cook-Wissahickon","morris":"Robert Morris","henry":"C.W. Henry","mastery-thomas":"Mastery Thomas","emlen":"Emlen","wright":"Wright","jb-kelly":"J.B. Kelly","edmonds":"Edmonds","willard":"Willard","lea":"Lea","rhoads":"Rhoads","juniata-park":"Juniata Park","greenberg":"Greenberg","fell":"Fell","locke":"Locke","richmond":"Richmond","stephen-girard":"Stephen Girard","mifflin":"Mifflin","dunbar":"Dunbar","cayuga":"Cayuga","bayard-taylor":"Bayard Taylor","moffet":"Moffet","anne-frank":"Anne Frank","kelley":"Kelley","penn-alexander":"Penn Alexander","gideon":"Gideon","blaine":"Blaine","hopkinson":"Hopkinson","steel":"Steel","ad-prima":"Ad Prima","conwell":"Conwell","mya":"MYA","martha-washington":"Martha Washington","adaire":"Adaire","community-academy":"Community Academy","mastery-prep":"Mastery Prep","gamp":"GAMP","esperanza-elementary":"Esperanza Elementary","hackett":"Hackett","mastery-cleveland":"Mastery Cleveland","mcdaniel":"McDaniel","blankenburg":"Blankenburg","gla-southwest":"GLA Southwest","hamilton":"Hamilton","mastery-harrity":"Mastery Harrity","ethel-allen":"Ethel Allen","mastery-wister":"Mastery Wister","heston":"Heston","mcmichael":"McMichael","northwood":"Northwood","comegys":"Comegys","mastery-clymer":"Mastery Clymer","olney":"Olney Elementary","catharine":"Catharine","mcclure":"McClure","belmont-academy":"Belmont Academy","belmont-charter":"Belmont Charter","bluford":"Bluford","bryant":"Bryant","add-b-anderson":"Add B. Anderson","rhodes":"Rhodes","duckrey":"Duckrey","potter-thomas":"Potter-Thomas","mastery-mann":"Mastery Mann","mastery-smedley":"Mastery Smedley","dobson":"Dobson","shawmont":"Shawmont","fitzpatrick":"Fitzpatrick","dick":"William Dick","as-jenks":"A.S. Jenks","bregy":"Bregy","peirce":"Peirce","welsh":"Welsh","oec":"OEC","pennell":"Pennell","prince-hall":"Prince Hall","lamberton":"Lamberton","ellwood":"Ellwood","hartranft":"Hartranft","barry":"Barry","sheppard":"Sheppard","ludlow":"Ludlow","green-woods":"Green Woods","morton":"Morton","new-foundations":"New Foundations","ben-franklin":"Ben Franklin","carnell":"Carnell","sullivan":"Sullivan","farrell":"Farrell","forrest":"Forrest","webster":"Webster","key":"Key","hostos":"Hostos","gompers":"Gompers","tacony":"Tacony Academy","mayfair":"Mayfair","solis-cohen":"Solis-Cohen","penrose":"Penrose","jh-brown":"J.H. Brown","cooke":"Cooke","tilden":"Tilden","ad-prima-overbrook":"Ad Prima Overbrook","wissahickon-charter-awbury":"Wissahickon Charter (Awbury)"}', true);
$SWITCHES = json_decode('[{"id":"pickup","key":"requests","item":"pickup","name":"Asks for pickup","part":"Phase 14, Part 1","on":"Families can ask a program to pick up from their school in one tap. A program’s managers see how many families asked, never who, and the family is told when the program adds the school. You see asks at unclaimed listings on Families asking.","off":"No “Ask for pickup” button anywhere, no “Families asking” for managers, and nothing about asks is emailed. Asks already made are kept, and come back if you turn it on again.","cost":"Nothing new: a few emails a day through Postmark at most.","live":true},{"id":"firstFollow","key":"firstFollow","name":"The new account’s dates screen","part":"Phase 14, Part 1","on":"After “Finish your account”, one screen asks a new account whether it wants its school’s dates by email, with nothing ticked, and offers the Sunday email.","off":"New accounts skip that screen. Nothing else changes.","cost":"Nothing.","live":true},{"id":"sponsored","key":"sponsored","name":"The Sponsored page","part":"Step P7","on":"The /sponsored/ page, linked from the menu bar and the footer: a labeled tile for each premium listing (paid through Stripe or made premium by hand; not a free program’s no-charge premium), in a new order on every visit. Camps from January 1 to April 30, after-school programs the rest of the year. Each premium listing’s tools get a Sponsored tile tab: its line, its tile, and how often it was seen and opened. Nothing paid shows anywhere else.","off":"No page, no menu or footer link, and no tab. Premium is the same either way.","cost":"Nothing.","live":true},{"id":"readBack","key":"readBack","name":"Reading a manager’s update back to them","part":"Step M1","on":"When the queue run has read a manager’s written update into the listing’s fields, the manager is emailed to check it, with “That’s right” and “Not quite” (and the same two buttons at the top of their listing tools). “That’s right” from a claim at the program’s own domain puts it on the listing at the next hourly merge with nothing from you. An update nobody confirms in a few days, from any other claim, or with anything flagged comes to you on Updates to approve, with Apply.","off":"No email to the manager and no buttons in their tools. The run still reads each update into fields, and every reading waits for you on Updates to approve, with Apply.","cost":"Nothing new: one email through Postmark for each update a manager sends.","live":true},{"id":"signupDates","key":"signupDates","name":"The sign-up calendar","part":"Phase 14, Part 2","on":"The /sign-up-dates/ page with every date ahead (starting from a parent’s school, with “On my plans”), the kind beside each date on listings, and the date emails worded by kind (“Tomorrow: last day for the early price at …”).","off":"No page and no link to it, no label beside a date, and the emails read as they did before. The kinds stay in the data.","cost":"Nothing.","live":true},{"id":"datesNeedAccount","key":"datesNeedAccount","name":"Sign-up dates need an account","part":"Dec 2026","on":"When sign-ups open stays open to everyone (it’s what parents search for). When an early price ends, when aid is due and the last day to enroll show only to someone signed in: on /sign-up-dates/, on every program and camp page, on a school’s list and in its “This week”. Signed out, each spot says what is posted (“When the price goes up is posted.”) with “Log in to see it” and “Create a free account”, which bring the person back to the same page. The Sign-up dates box on the home page shows only signed in. The pages stay in Google.","off":"Everyone sees every date, as before, and the home page shows Sign-up dates to everyone. Date emails and update emails need an account (a follow) either way.","cost":"Nothing.","live":true}]', true);
$ASKS_ON = true;
const SW_FILE = 'data/switches.json';
const SW_ABOUT = 'Feature switches, turned on and off from /edit/switches/ (each change there is one commit to this file, and the site publishes again). The build reads them over "groups" in site.config.json. See docs/setup.md, "Switches".';
$EDIT_ADMINS = json_decode('["contact@phillyafterschool.org","contact@schoolsoutwhatnow.com"]', true);
$EDIT_TEAM = json_decode('{"offered":["wording","emails","numbers","listings","decide"],"presets":{"marketing":{"name":"Marketing","can":["wording","numbers","listings"]},"creative":{"name":"Creative","can":["wording","emails"]},"editor":{"name":"Editor","can":["wording","emails","numbers","decide"]}},"pages":[["edit/home/","Admin home",[]],["edit/needs/","Needs you",["decide","publish","mail"]],["edit/stats/","Site numbers",["numbers"]],["edit/switches/","Switches",[]],["edit/claims/","Claims",["listings"]],["edit/premium/","Premium listings",["listings"]],["edit/updates/","Updates to approve",["listings"]],["edit/requests/","Families asking",["listings"]],["edit/queue/","The queue",["decide"]],["edit/autopilot/","What the autopilot merged",["decide","publish"]],["edit/","Edit the site’s wording",["wording"]],["edit/emails/","The site’s emails",["emails"]],["edit/people/","People",null]],"limit":25}', true);
header('Cache-Control: no-store, private');
header('X-Robots-Tag: noindex');
function edit_key() {
  static $k = null;
  if ($k !== null) return $k;
  $file = dirname($_SERVER['DOCUMENT_ROOT']) . '/phillyafterschool-edit.key';
  $raw = @file_get_contents($file);
  if ($raw === false || strlen(trim($raw)) !== 64) {
    $raw = bin2hex(random_bytes(32));
    if (@file_put_contents($file, $raw, LOCK_EX) === false) { http_response_code(503); exit('Signing in is not available right now.'); }
    @chmod($file, 0600);
    $raw = (string) @file_get_contents($file);   // if two requests raced, both read back the same key
  }
  $k = hash_hmac('sha256', 'edit-pages', trim($raw));
  return $k;
}
// The accounts database (the same file the groups API keeps), or null when there isn't one yet. With $create, the
// two tables these pages add are made: the editors an admin lets in by their account, and the notes left on sentences.
function edit_db($create = false) {
  static $db = null, $made = false;
  if ($db === null) {
    $file = dirname($_SERVER['DOCUMENT_ROOT']) . '/phillyafterschool-data/groups.sqlite';
    if (!is_file($file)) return null;
    try {
      $db = new PDO('sqlite:' . $file);
      $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
      $db->exec('PRAGMA busy_timeout=3000');
    } catch (Exception $e) { $db = null; return null; }
  }
  if ($create && !$made) {
    $made = true;
    try {
      $db->exec("CREATE TABLE IF NOT EXISTS editors (email TEXT PRIMARY KEY, name TEXT NOT NULL, added INTEGER NOT NULL, added_by TEXT NOT NULL DEFAULT '', can TEXT NOT NULL DEFAULT '', preset TEXT NOT NULL DEFAULT '')");
      // Step A1: what each person can do. A row from before then gets the Editor preset, which is what it could do.
      $cols = array(); foreach ($db->query('PRAGMA table_info(editors)') as $c) $cols[] = $c['name'];
      if (!in_array('can', $cols, true)) $db->exec("ALTER TABLE editors ADD COLUMN can TEXT NOT NULL DEFAULT ''");
      if (!in_array('preset', $cols, true)) $db->exec("ALTER TABLE editors ADD COLUMN preset TEXT NOT NULL DEFAULT ''");
      $st = $db->prepare("UPDATE editors SET preset = 'editor', can = ? WHERE preset = '' AND can = ''");
      $st->execute(array(implode(',', $GLOBALS['EDIT_TEAM']['presets']['editor']['can'])));
      $db->exec("CREATE TABLE IF NOT EXISTS copy_notes (id INTEGER PRIMARY KEY AUTOINCREMENT, copy_id TEXT NOT NULL, page TEXT NOT NULL DEFAULT '', sentence TEXT NOT NULL DEFAULT '', note TEXT NOT NULL, by_name TEXT NOT NULL DEFAULT '', by_email TEXT NOT NULL DEFAULT '', for_email TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL, sent INTEGER NOT NULL DEFAULT 0, done INTEGER NOT NULL DEFAULT 0, done_by TEXT NOT NULL DEFAULT '', done_how TEXT NOT NULL DEFAULT '')");
    } catch (Exception $e) { /* read-only database: notes stay off */ }
  }
  return $db;
}
// The account the visitor is signed in to on the site (a code by email, or Google), as the accounts database has it:
// its address and first name, or null.
function edit_account() {
  static $acct = false;
  if ($acct !== false) return $acct;
  $acct = null;
  $sid = (isset($_COOKIE['pas_s']) && is_string($_COOKIE['pas_s'])) ? $_COOKIE['pas_s'] : '';
  if (!preg_match('/^[A-Za-z0-9_-]{40,50}$/', $sid)) return $acct;
  $db = edit_db();
  if ($db === null) return $acct;
  try {
    $st = $db->prepare('SELECT u.email, u.first, u.name FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.sid_hash = ? AND s.expires > ?');
    $st->execute(array(hash('sha256', $sid), time()));
    $row = $st->fetch(PDO::FETCH_ASSOC);
    if (!$row) return $acct;
    $email = strtolower(trim((string) $row['email']));
    if ($email === '') return $acct;
    $first = trim((string) $row['first']);
    if ($first === '') $first = trim(strtok((string) $row['name'], ' '));
    $acct = array('email' => $email, 'name' => $first);
  } catch (Exception $e) { $acct = null; }
  return $acct;
}
// An account on the site whose address is on the admins list (site.config.json) opens these pages too. It gives the
// address, or '' when the visitor isn't signed in to such an account.
function edit_admin() {
  global $EDIT_ADMINS;
  if (!is_array($EDIT_ADMINS) || !$EDIT_ADMINS) return '';
  $a = edit_account();
  return $a !== null && in_array($a['email'], $EDIT_ADMINS, true) ? $a['email'] : '';
}
// What a row of the editors table lets that person do (step A1): the permission words it lists, keeping only the ones
// that can be given yet. A row from before permissions (no preset, nothing listed) has the Editor preset.
function edit_row_can($row) {
  global $EDIT_TEAM;
  $preset = isset($row['preset']) ? (string) $row['preset'] : '';
  $can = isset($row['can']) ? (string) $row['can'] : '';
  if ($preset === '' && $can === '') return $EDIT_TEAM['presets']['editor']['can'];
  return array_values(array_intersect($EDIT_TEAM['offered'], array_filter(explode(',', $can))));
}
// An account an owner has put on the team (the editors table, kept from /edit/people/): its name, address, preset and
// what it can do, or null. Read once a request, so a person who is removed loses every page on their next one.
function edit_editor() {
  static $who = false;
  if ($who !== false) return $who;
  $who = null;
  $a = edit_account();
  if ($a === null) return $who;
  $db = edit_db();
  if ($db === null) return $who;
  try {
    $st = $db->prepare('SELECT * FROM editors WHERE email = ?');
    $st->execute(array($a['email']));
    $row = $st->fetch(PDO::FETCH_ASSOC);
    if ($row) $who = array('name' => (string) $row['name'], 'email' => (string) $row['email'], 'preset' => isset($row['preset']) && $row['preset'] !== '' ? (string) $row['preset'] : 'editor', 'can' => edit_row_can($row));
  } catch (Exception $e) { $who = null; }   // no editors table yet
  return $who;
}
// Signed in to the site as an owner or someone on the team. Nothing else opens these pages.
function edit_signed_in() {
  return edit_admin() !== '' || edit_editor() !== null;
}
// An owner: an address on "admins" in site.config.json. Owners can do everything, and only a pull request makes one.
function edit_owner() { return edit_admin() !== ''; }
// Whether the signed-in person may do this (one of the permission words in build.mjs's TEAM_PERMS): yes for an owner,
// otherwise what their row lists. Decide counts as Listings too. Every page and every button asks this on the server,
// whatever the menu showed.
function edit_can($what) {
  if (edit_owner()) return true;
  $ed = edit_editor();
  if ($ed === null) return false;
  if (in_array($what, $ed['can'], true)) return true;
  return $what === 'listings' && in_array('decide', $ed['can'], true);
}
// Any one of these (an empty list: anyone on the team; null: owners only).
function edit_can_any($what) {
  if ($what === null) return edit_owner();
  if (!$what) return edit_signed_in();
  foreach ($what as $w) if (edit_can($w)) return true;
  return false;
}
// The pages under /edit/ this person can open, as array(address under the site, name), in the menu's order.
function edit_pages() {
  global $EDIT_TEAM;
  $out = array();
  foreach ($EDIT_TEAM['pages'] as $p) if (edit_can_any($p[2])) $out[] = array($p[0], $p[1]);
  return $out;
}
// The top of every page: a stranger goes to the sign-in, and someone on the team without the permission goes to the
// admin home (whose address, from this page, is $home).
function edit_open($what, $home = '../home/') {
  if (!edit_signed_in()) { header('Location: ../', true, 303); exit; }
  if (!edit_can_any($what)) { header('Location: ' . $home, true, 303); exit; }
}

// ----- GitHub, through the key file next to the public folder -----
// Shared by edit/send.php (publishing copy) and edit/queue/ (sending work to the weekly run). build.mjs pastes this in
// at each file's /*GH*/ marker; $REPO ("owner/name") comes from the config pasted in before it.
function gh_token() {
  static $t = null;
  if ($t !== null) return $t;
  $raw = @file_get_contents(dirname((string) $_SERVER['DOCUMENT_ROOT']) . '/phillyafterschool-github.key');
  $raw = is_string($raw) ? trim($raw) : '';
  $t = preg_match('/^(github_pat_[A-Za-z0-9_]{20,}|ghp_[A-Za-z0-9]{20,})$/', $raw) ? $raw : '';
  return $t;
}
function gh_base() {
  if (PHP_SAPI === 'cli-server' && getenv('PAS_TEST_GITHUB')) return rtrim((string) getenv('PAS_TEST_GITHUB'), '/');   // the local test server only
  return 'https://api.github.com';
}
function gh_ready() { global $REPO; return $REPO !== '' && gh_token() !== '' && function_exists('curl_init'); }
// One call to the API. Gives array(status code, decoded answer or null).
function gh($method, $path, $body = null) {
  $ch = curl_init(gh_base() . $path);
  $headers = array('Accept: application/vnd.github+json', 'Authorization: Bearer ' . gh_token(), 'X-GitHub-Api-Version: 2022-11-28', 'User-Agent: phillyafterschool-edit');
  $opts = array(CURLOPT_CUSTOMREQUEST => $method, CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 6, CURLOPT_TIMEOUT => 20);
  if ($body !== null) { $headers[] = 'Content-Type: application/json'; $opts[CURLOPT_POSTFIELDS] = json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); }
  $opts[CURLOPT_HTTPHEADER] = $headers;
  curl_setopt_array($ch, $opts);
  $raw = curl_exec($ch);
  $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);
  return array($code, is_string($raw) ? json_decode($raw, true) : null);
}
// A file as the repository holds it on a branch: array(text, sha); array('', '') when it isn't there; null on an error.
function gh_file($path, $ref) {
  global $REPO;
  list($code, $r) = gh('GET', '/repos/' . $REPO . '/contents/' . $path . '?ref=' . rawurlencode($ref));
  if ($code === 404) return array('', '');
  if ($code !== 200 || !is_array($r) || !isset($r['content'])) return null;
  $sha = isset($r['sha']) ? (string) $r['sha'] : '';
  // Over 1 MB (data/programs.json is close) the contents API leaves "content" empty with "encoding": "none"; the file
  // is then read by its sha from the git data API, which takes files up to 100 MB.
  if (isset($r['encoding']) && $r['encoding'] === 'none' && $sha !== '') {
    list($code, $r) = gh('GET', '/repos/' . $REPO . '/git/blobs/' . $sha);
    if ($code !== 200 || !is_array($r) || !isset($r['content'])) return null;
  }
  return array((string) base64_decode(str_replace("\n", '', (string) $r['content'])), $sha);
}
// Writes a file on a branch as one commit. Gives array(true, short sha, commit url) or array(false, what went wrong, '').
function gh_put($path, $text, $sha, $message, $branch) {
  global $REPO;
  $body = array('message' => $message, 'content' => base64_encode($text), 'branch' => $branch);
  if ($sha !== '') $body['sha'] = $sha;
  list($code, $r) = gh('PUT', '/repos/' . $REPO . '/contents/' . $path, $body);
  if (($code === 200 || $code === 201) && is_array($r) && isset($r['commit']['sha'])) return array(true, substr((string) $r['commit']['sha'], 0, 7), isset($r['commit']['html_url']) ? (string) $r['commit']['html_url'] : '');
  if ($code === 409) return array(false, 'Someone else wrote to the repository at the same moment. Try once more.', '');
  if ($code === 401 || $code === 403) return array(false, 'The publishing key was refused by GitHub. Check the key file on the server.', '');
  return array(false, 'GitHub did not take the change (HTTP ' . $code . ').', '');
}
// Makes sure a branch exists, starting it from another when it doesn't. Gives '' when it is there, or what went wrong.
function gh_branch($branch, $from) {
  global $REPO;
  list($code, $r) = gh('GET', '/repos/' . $REPO . '/git/ref/heads/' . rawurlencode($branch));
  if ($code === 200) return '';
  if ($code !== 404) return 'GitHub could not be read (HTTP ' . $code . ').';
  list($code, $r) = gh('GET', '/repos/' . $REPO . '/git/ref/heads/' . rawurlencode($from));
  if ($code !== 200 || !is_array($r) || !isset($r['object']['sha'])) return 'The ' . $from . ' branch could not be read (HTTP ' . $code . ').';
  list($code, $r) = gh('POST', '/repos/' . $REPO . '/git/refs', array('ref' => 'refs/heads/' . $branch, 'sha' => (string) $r['object']['sha']));
  if ($code === 201 || $code === 422) return '';   // 422: made by someone else a moment ago
  if ($code === 401 || $code === 403) return 'The publishing key was refused by GitHub. Check the key file on the server.';
  return 'GitHub would not start the ' . $branch . ' branch (HTTP ' . $code . ').';
}
// A simple per-hour cap on writes from a page, so a loop in a browser can't fill the repository's history.
function gh_allowed($what, $max) {
  $file = dirname((string) $_SERVER['DOCUMENT_ROOT']) . '/phillyafterschool-' . $what . '.json';
  $d = json_decode((string) @file_get_contents($file), true);
  $hour = gmdate('Y-m-d-H');
  if (!is_array($d) || !isset($d['hour']) || $d['hour'] !== $hour) $d = array('hour' => $hour, 'n' => 0);
  if ($d['n'] >= $max) return false;
  $d['n']++;
  @file_put_contents($file, json_encode($d), LOCK_EX);
  return true;
}

edit_open(array());
$admin = edit_can('switches');   // turning one
$ready = gh_ready();
$csrf = hash_hmac('sha256', 'switches-form', edit_key());
function se($v) { return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8'); }
// data/switches.json as main has it: array(settings, sha), or null when GitHub can't be read.
function sw_read() {
  $f = gh_file(SW_FILE, 'main');
  if ($f === null) return null;
  $d = $f[0] !== '' ? json_decode($f[0], true) : array();
  return array(is_array($d) ? $d : array(), $f[1]);
}
// One switch in those settings: true or false, or null when the file doesn't name it (the site.config.json fallback).
function sw_value(array $d, array $s) {
  if (!array_key_exists($s['key'], $d)) return null;
  $v = $d[$s['key']];
  return !empty($s['item']) ? (is_array($v) && in_array($s['item'], $v, true)) : $v === true;
}
// The file written back the way it is laid out: "about" first, then one setting a line.
function sw_text(array $d) {
  $f = JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE;
  $lines = array();
  if (isset($d['about'])) $lines[] = '  "about": ' . json_encode($d['about'], $f);
  foreach ($d as $k => $v) if ($k !== 'about') $lines[] = '  ' . json_encode((string) $k, $f) . ': ' . json_encode($v, $f);
  return "{\n" . implode(",\n", $lines) . "\n}\n";
}
function sw_find($id) { global $SWITCHES; foreach ($SWITCHES as $s) if ($s['id'] === $id) return $s; return null; }

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  $sw = sw_find(isset($_POST['id']) ? (string) $_POST['id'] : '');
  $to = isset($_POST['to']) ? (string) $_POST['to'] : '';
  if (!hash_equals($csrf, isset($_POST['t']) ? (string) $_POST['t'] : '')) $msg = 'That form had run out. Try again.';
  elseif (!$admin) $msg = 'Your account can see the switches but not turn them. That needs Switches, which only an owner has for now.';
  elseif (!$sw || !in_array($to, array('on', 'off'), true)) $msg = 'That isn’t a switch on this page.';
  elseif (!$ready) $msg = 'GitHub can’t be reached from here: the key file is missing on the server.';
  elseif (!gh_allowed('switches-write', 20)) $msg = 'That’s a lot of changes in one hour. Wait a little and try again.';
  else {
    $cur = sw_read();
    if ($cur === null) $msg = 'The switches couldn’t be read from GitHub. Try again in a minute.';
    else {
      list($d, $sha) = $cur;
      $want = $to === 'on';
      $was = sw_value($d, $sw);
      if ($was === null) $was = (bool) $sw['live'];
      if ($was === $want) $msg = $sw['name'] . ' was already ' . $to . '.';
      else {
        if (!isset($d['about'])) $d = array('about' => SW_ABOUT) + $d;
        if (!empty($sw['item'])) {
          $list = isset($d[$sw['key']]) && is_array($d[$sw['key']]) ? $d[$sw['key']] : array();
          $list = array_values(array_filter($list, function ($x) use ($sw) { return $x !== $sw['item']; }));
          if ($want) $list[] = $sw['item'];
          $d[$sw['key']] = $list;
        } else $d[$sw['key']] = $want;
        list($ok, $said, $url) = gh_put(SW_FILE, sw_text($d), $sha, 'Switches: ' . $sw['name'] . ' ' . $to . ', from /edit/switches/', 'main');
        $msg = $ok ? $sw['name'] . ' is turning ' . $to . ' (commit ' . $said . '). The site is publishing again: it changes in about ten minutes, once the build and its tests pass.' : $said;
      }
    }
  }
  header('Location: ./?said=' . rawurlencode($msg), true, 303);
  exit;
}
$said = isset($_GET['said']) && is_string($_GET['said']) ? substr($_GET['said'], 0, 400) : '';
$ask = isset($_GET['ask']) && is_string($_GET['ask']) ? sw_find($_GET['ask']) : null;
$main = $ready ? sw_read() : null;
$history = array();
if ($ready) {
  list($c, $r) = gh('GET', '/repos/' . $REPO . '/commits?path=' . rawurlencode(SW_FILE) . '&sha=main&per_page=8');
  if ($c === 200 && is_array($r)) foreach ($r as $x) if (is_array($x) && isset($x['commit']['message'])) {
    $t = strtotime(isset($x['commit']['committer']['date']) ? (string) $x['commit']['committer']['date'] : '');
    $d = new DateTime('@' . ($t ? $t : time())); $d->setTimezone(new DateTimeZone('America/New_York'));
    $history[] = array('what' => strtok((string) $x['commit']['message'], "\n"), 'when' => $d->format('M j, g:i a'), 'url' => isset($x['html_url']) ? (string) $x['html_url'] : '');
  }
}
// Each switch: what the published site does now ("live"), what main says it should do, and whether it's on its way.
$rows = array();
foreach ($SWITCHES as $s) {
  $next = $main !== null ? sw_value($main[0], $s) : null;
  $rows[] = $s + array('next' => $next === null ? (bool) $s['live'] : $next, 'moving' => $next !== null && $next !== (bool) $s['live']);
}
?>
<!doctype html>
<html lang="en" data-gate="1">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Switches | Philly After School</title>
<meta name="description" content="Turn the site’s features on and off.">
<link rel="canonical" href="https://phillyafterschool.org/edit/switches/">
<meta name="robots" content="noindex">
<meta property="og:title" content="Switches | Philly After School">
<meta property="og:description" content="Turn the site’s features on and off.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://phillyafterschool.org/edit/switches/">
<meta property="og:site_name" content="Philly After School">
<meta property="og:image" content="https://phillyafterschool.org/share.png?v=1a5458e0">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Philly After School: a row of Philadelphia rowhouses, a school and a yellow school bus">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="../../favicon.svg?v=88f8afa0" type="image/svg+xml">
<link rel="icon" href="../../favicon.png?v=58f67f81" type="image/png" sizes="48x48">
<link rel="apple-touch-icon" href="../../apple-touch-icon.png?v=5456ed0b">
<link rel="manifest" href="../../manifest.json">
<meta name="color-scheme" content="only light">
<meta name="theme-color" content="#0A3566">
<link rel="preload" href="../../assets/fonts/atkinson-hyperlegible-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="../../assets/fonts/luckiest-guy-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../../assets/site.css?v=86684344">
</head>
<body>
<script>document.documentElement.className+=' js';document.documentElement.setAttribute('data-quiet','');try{if(localStorage.getItem('pas-in')==='1'){document.documentElement.className+=' signed';if(localStorage.getItem('pas-role')==='parent')document.documentElement.className+=' parent'}}catch(e){}</script>
<div class="band topstrip when-out"><div class="topbar"><div class="in">
    <span class="top-claim"><span class="top-wide">Run a program or camp?</span><span class="top-narrow">Run a program?</span> <a href="../../managers/">Claim your listing</a></span>
    <span class="top-login"><span class="top-wide">Already have an account?</span> <a href="../../account/">Log in</a></span>
  </div></div></div>
<header class="band sitebar">
  <div class="in bar">
    <a class="brand" href="../../"><img class="logo" src="../../logo.png?v=05a08149" alt="Philly After School" width="773" height="240"></a>
    <button type="button" class="menu-btn" aria-expanded="false" aria-controls="site-nav"><span class="menu-bars" aria-hidden="true"></span>Menu</button>
    <nav class="nav" id="site-nav" aria-label="Site"><details class="menu" data-top="../../all-programs/"><summary>Programs</summary><ul><li class="menu-all"><a href="../../all-programs/">All Programs</a></li><li><a href="../../programs/">After School</a></li><li><a href="../../weekends/">Weekend Activities</a></li><li><a href="../../day-camps/">Day Camps</a></li><li><a href="../../summer-camps/">Summer Camps</a></li><li><a href="../../sign-up-dates/">Sign-up Dates</a></li></ul></details><details class="menu" data-top="../../schedules/"><summary>Schedule Builder</summary><ul><li class="menu-all"><a href="../../schedules/">Build a Schedule</a></li><li><a href="../../board/">After School</a></li><li><a href="../../days-off/">Days Off</a></li><li><a href="../../summer-schedule/">Summer</a></li><li><a href="../../calendar/">My Calendar</a></li></ul></details><details class="menu when-out nav-feat" data-top="../../features/"><summary>Account Features</summary><ul><li class="menu-all"><a href="../../features/">All Account Features</a></li><li><a href="../../features/calendar/">Calendar & Sharing</a></li><li><a href="../../features/parent-portal/">Parent Portal</a></li><li><a href="../../features/kids-playground/">Kids’ Playground</a></li></ul></details><a class="nav-app" href="#getapp" data-getapp>Get the app</a><a class="nav-more" href="../../suggest/">Suggestion Box</a><a class="nav-more" href="../../about/">About</a><a class="when-in nav-acct" href="../../profile/">My Profile</a><a class="nav-cta when-out" href="../../register/">Create a free account</a><a class="nav-cta when-in" href="../../account/" data-news="2026-12-13" data-pm="1">Parent Portal<span class="news-dot" hidden><span class="vh"> (something new)</span></span></a><a class="when-in nav-kc" href="../../kids-playground/"><svg class="nav-kc-bulb" viewBox="0 0 24 30" width="20" height="25" aria-hidden="true" focusable="false"><path d="M8.5 20C8.5 17 3 15 3 10C3 5 7 1.5 12 1.5S21 5 21 10C21 15 15.5 17 15.5 20Z" fill="#F3C613" stroke="#0B2140" stroke-width="1.6"/><rect x="8.3" y="20" width="7.4" height="3" rx="1.5" fill="#E6F2FF" stroke="#0B2140" stroke-width="1.3"/><rect x="8.8" y="23" width="6.4" height="3" rx="1.5" fill="#96C9FF" stroke="#0B2140" stroke-width="1.3"/><circle cx="9.3" cy="9.5" r="1.4" fill="#0B2140"/><circle cx="14.7" cy="9.5" r="1.4" fill="#0B2140"/><path d="M9.3 12.6Q12 15.4 14.7 12.6" fill="none" stroke="#0B2140" stroke-width="1.4" stroke-linecap="round"/></svg><span class="vh">Kids’ </span>Playground</a></nav>
  </div>
</header>
<div class="band pagehead">
  <div class="in hero">
    <h1>Switches</h1>
    <p class="lede">Each feature you can turn on or off, what it does, and what turning it off does. A change publishes the site again, and is live in about ten minutes.</p>
  </div>
  
</div>
<main class="wrap">
<?php if (function_exists('edit_pages') && edit_signed_in()) { $pasTeam = array(); foreach (edit_pages() as $pasP) $pasTeam[] = $pasP[0]; if ($pasTeam) echo '<script>try{localStorage.removeItem("pas-admin");localStorage.setItem("pas-team",' . json_encode(implode(',', $pasTeam)) . ')}catch(e){}</script>'; } ?>
<div class="prose stats switches">
<?php if ($said !== '') { ?><div class="panel sw-said" role="status"><p><?php echo se($said); ?></p></div><?php } ?>
<?php if (!$ready) { ?><div class="panel"><p>GitHub can’t be reached from here (the key file isn’t on the server), so switches can’t be turned from this page. What’s shown is what the published site does.</p></div><?php } ?>
<?php if ($ask && $admin) { $to = $ask['live'] ? 'off' : 'on'; foreach ($rows as $r) if ($r['id'] === $ask['id']) $to = $r['next'] ? 'off' : 'on'; ?>
  <section class="panel sw-ask" id="ask">
    <h2>Turn <?php echo se($to); ?> “<?php echo se($ask['name']); ?>”?</h2>
    <p><b><?php echo $to === 'on' ? 'On:' : 'Off:'; ?></b> <?php echo se($to === 'on' ? $ask['on'] : $ask['off']); ?></p>
    <p class="hint">This makes one commit to <code><?php echo se(SW_FILE); ?></code> on main, and the site publishes again: about ten minutes, once the build and its tests pass. To undo it, turn it back here.</p>
    <form method="post" action="./" class="actions">
      <input type="hidden" name="t" value="<?php echo se($csrf); ?>">
      <input type="hidden" name="id" value="<?php echo se($ask['id']); ?>">
      <input type="hidden" name="to" value="<?php echo se($to); ?>">
      <button type="submit" class="btn primary">Yes, turn it <?php echo se($to); ?></button>
      <a class="btn" href="./">Cancel</a>
    </form>
  </section>
<?php } ?>
<?php if (!$admin) { ?><p class="hint">Your account can see the switches but not turn them. That needs Switches, which only an owner has for now.</p><?php } ?>
<?php // Each switch shows its name and whether it's on; the rest (what on and off do, the cost, the button) opens under it. ?>
<?php foreach ($rows as $r) { ?>
  <details class="panel sw-row<?php echo $r['next'] ? ' is-on' : ''; ?>" id="sw-<?php echo se($r['id']); ?>" data-switch="<?php echo se($r['id']); ?>" data-live="<?php echo $r['live'] ? 'on' : 'off'; ?>">
    <summary class="sw-top">
      <h2><?php echo se($r['name']); ?></h2>
      <span class="sw-state <?php echo $r['moving'] ? 'moving' : ($r['next'] ? 'on' : 'off'); ?>"><?php echo $r['moving'] ? ($r['next'] ? 'Turning on' : 'Turning off') : ($r['next'] ? 'On' : 'Off'); ?></span>
    </summary>
    <div class="sw-more">
    <p class="hint"><?php echo se($r['part']); ?></p>
    <?php if ($r['moving']) { ?><p class="sw-moving">The site is publishing this change. It’s live once the build and its tests pass, usually within ten minutes. If it still says this after half an hour, the publish stopped: GitHub’s Actions page (Build and publish) says why, and the site stays as it was.</p><?php } ?>
    <p><b>On:</b> <?php echo se($r['on']); ?></p>
    <p><b>Off:</b> <?php echo se($r['off']); ?></p>
    <p class="hint">Cost: <?php echo se($r['cost']); ?></p>
    <?php if ($admin && $ready && !$r['moving']) { ?><p><a class="btn<?php echo $r['next'] ? '' : ' primary'; ?>" href="./?ask=<?php echo rawurlencode($r['id']); ?>#ask"><?php echo $r['next'] ? 'Turn off' : 'Turn on'; ?></a></p><?php } ?>
    </div>
  </details>
<?php } ?>
<?php if ($history) { ?>
  <details class="panel sw-row sw-recent">
    <summary class="sw-top"><h2>Recent changes</h2></summary>
    <div class="sw-more">
    <ul class="sw-history">
    <?php foreach ($history as $h) { ?><li><b><?php echo se($h['when']); ?></b> <?php echo $h['url'] !== '' ? '<a href="' . se($h['url']) . '">' . se($h['what']) . '</a>' : se($h['what']); ?></li><?php } ?>
    </ul>
    </div>
  </details>
<?php } ?>
  <p class="hint">Prices, payment links, premium, the mail settings and who is an admin stay in <code>site.config.json</code>, changed by a pull request, so a signed-in browser can’t change them.</p>
  <p><a class="btn" href="../home/">Admin home</a></p>
</div>

</main>
<footer class="foot"><div class="in">
  <nav class="foot-cols" aria-label="Footer">
    <div class="foot-brand">
      <a class="brand" href="../../"><img class="logo" src="../../logo-text.png?v=1a5884ce" alt="Philly After School" width="479" height="184"></a>
      <p><span data-copy="2ded0fc514" data-was="After-school programs in Philadelphia, sorted by the school your child goes to.">After-school programs, day camps, &amp; summer camps in Philadelphia.</span></p>
      <p class="foot-support"><span></span> <a class="btn foot-cta" href="../../support/">Help the site keep going</a></p>
      <p class="foot-app"><button type="button" class="btn foot-app-btn" data-getapp><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M7 1h10a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2zm0 3v14h10V4zm5 15.2a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z"/></svg><span data-copy="f353421634">Get the app</span></button></p>
      <p class="foot-social"><a href="https://www.instagram.com/phillyafterschool/" target="_blank" rel="noopener me"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r="1.1" fill="currentColor" stroke="none"/></svg><span data-copy="15099f0ac6">@phillyafterschool on Instagram</span></a></p>
    </div>
    <div>
      <h2><a href="../../all-programs/"><span data-copy="ab14d0a7db">Programs</span></a></h2>
      <ul>
        <li><a href="../../programs/"><span data-copy="28369b872d">After School</span></a></li>
        <li><a href="../../weekends/"><span data-copy="132b22fd26">Weekend Activities</span></a></li>
        <li><a href="../../day-camps/"><span data-copy="1800517f7a">Day Camps</span></a></li>
        <li><a href="../../summer-camps/"><span data-copy="3b97ddc88a">Summer Camps</span></a></li>
        
        <li><a href="../../sign-up-dates/"><span data-copy="46da0406dd">Sign-up Dates</span></a></li>
        <li><a href="../../schools/"><span data-copy="808e60f599">By School</span></a></li>
        <li><a href="../../neighborhoods/"><span data-copy="61da7e6243">By Neighborhood</span></a></li>
        <li><a href="../../types/"><span data-copy="329298c36a">By Type</span></a></li>
        <li><a href="../../by-day/"><span data-copy="1f0a4b0561">By Day of Week</span></a></li>
      </ul>
    </div>
    <div>
      <h2><a href="../../schedules/"><span data-copy="fcfb82d732">Schedule Builder</span></a></h2>
      <ul>
        <li><a href="../../board/"><span data-copy="28369b872d">After School</span></a></li>
        <li><a href="../../days-off/"><span data-copy="da0e59aaf7">Days Off</span></a></li>
        <li><a href="../../summer-schedule/"><span data-copy="7c92fc5cf6">Summer</span></a></li>
        <li><a href="../../calendar/"><span data-copy="4b29c410c7">My Calendar</span></a></li>
        <li><a href="../../alerts/"><span data-copy="8d786c59dd">Reminders by Email</span></a></li>
        <li><a href="../../profile/"><span data-copy="9ba8d391c5">My Profile</span></a></li>
      </ul>
    </div>
    <div>
      <h2><a href="../../features/"><span data-copy="74117762be">Account Features</span></a></h2>
      <ul>
        <li><a href="../../features/calendar/"><span data-copy="9d4f049b4e">Calendar &amp; Sharing</span></a></li>
        <li><a href="../../features/parent-portal/"><span data-copy="7ff0f3183b">Parent Portal</span></a></li>
        <li><a href="../../features/kids-playground/"><span data-copy="9c2eae05db">Kids’ Playground</span></a></li>
        <li class="when-out"><a href="../../register/"><span data-copy="65e5b31cc6">Create a free account</span></a></li>
      </ul>
    </div>
    <div>
      <h2><a href="../../about/"><span data-copy="6b21fb791a">About</span></a></h2>
      <ul>
        <li><a href="../../about/"><span data-copy="7a5ee4290b">The Story</span></a></li>
        <li><a href="../../suggest/"><span data-copy="0d514ed933">Suggestion Box</span></a></li>
        <li><a href="../../review/"><span data-copy="b0a4e87cbc">Write a Review</span></a></li>
        <li><a href="../../managers/"><span data-copy="91fdb321c8">For Program Managers</span></a></li>
        <li><a href="../../contact/"><span data-copy="b37456c453">Contact</span></a></li>
        <li><a href="../../privacy/"><span data-copy="cf01481f62">Privacy</span></a></li>
        <li><a href="../../terms/"><span data-copy="97738411d6">Terms of Use</span></a></li>
      </ul>
    </div>
  </nav>
  <div class="foot-fine">
    <img class="foot-bulb" src="../../bulb-line.png?v=45ab668e" alt="" width="130" height="160">
    <div class="foot-fine-text">
    <p><span data-copy="b7e5078568">Listings come from each provider’s public pages and are not endorsements. Prices, hours and pickup routes change, so confirm with the provider before you enroll.</span></p>
    <p><span data-copy="ab9dba162b" data-tpl="{site} is an independent community project. It is not affiliated with the School District of Philadelphia or any provider listed." data-vars="{&quot;site&quot;:&quot;Philly After School&quot;}">Philly After School is an independent community project. It is not affiliated with the School District of Philadelphia or any provider listed.</span></p>
    <p>Created, managed, and meticulously vibe coded by <a href="https://joshsilverbauer.com" target="_blank" rel="noopener">Josh Silverbauer</a>.</p>
    <p>Written, edited, and humanized by Rachael Silverbauer.</p>
    <p>Logo and design zhuzhing by Sierra Kiarsis.</p>
    </div>
  </div>
</div></footer>
<dialog id="getapp" class="pas-dialog getapp" aria-labelledby="getapp-h"><div class="pas-dialog-in">
  <img class="getapp-ic" src="/icon-192.png?v=0b7e72d4" alt="" width="64" height="64">
  <h2 id="getapp-h"><span data-copy="ff24541c24">Get the Philly After School app</span></h2>
  <div data-plat="ios" hidden>
    <p><span data-copy="b0cc91dfdb">On an iPhone or iPad, Apple has you add it yourself. It takes three taps:</span></p>
    <ol class="getapp-steps"><li><span data-copy="661ec2f0ad">Tap Share (the square with an arrow).</span></li><li><span data-copy="b393ab9e07">Choose “Add to Home Screen”, then “Add”.</span></li><li><span data-copy="396eceecc4">Open it from your Home Screen. With an account, log in there once.</span></li></ol>
    <p class="hint"><span data-copy="dedf275c2a">Reading this inside Instagram or Facebook? Open the page in Safari first.</span> <span data-copy="f09f53c80b">On an iPhone, the Home Screen copy is also how notifications for the dates you follow reach you.</span></p>
  </div>
  <div data-plat="android" hidden>
    <ol class="getapp-steps"><li><span data-copy="ae765413ff">Open your browser’s menu (the three dots).</span></li><li><span data-copy="0c0fa4d624">Choose “Add to Home screen” or “Install app”.</span></li></ol>
    <p class="hint"><span data-copy="0df419b4be">Reading this inside Instagram or Facebook? Open the page in Chrome first.</span></p>
  </div>
  <div data-plat="mac" hidden>
    <ol class="getapp-steps"><li><span data-copy="bafb7b454a">In the menu bar at the top of the screen, choose File.</span></li><li><span data-copy="21e3bb81af">Choose “Add to Dock”, then “Add”.</span></li></ol>
    <p class="hint"><span data-copy="ea35f5e061">It opens in its own window, from the Dock. Safari on an older Mac doesn’t have this; Chrome or Edge can install it there.</span></p>
  </div>
  <div data-plat="desktop" hidden>
    <p><span data-copy="2343d9d4e0">Your browser didn’t offer to install it just now. Most often that means it’s already installed, so look for it with your apps. If not:</span></p>
    <ol class="getapp-steps"><li><span data-copy="5eed08edbd">Click the install icon at the right end of the address bar.</span></li><li><span data-copy="9fb24f48b5">Or open the browser’s menu and choose “Install Philly After School” (Chrome keeps it under “Cast, save and share”, Edge under “Apps”).</span></li></ol>
  </div>
  <p class="hint"><span data-copy="632056cf5c">It’s this same site, kept like an app: free, nothing from an app store, and it opens right to your plans.</span></p>
  <button type="button" class="btn primary" data-dialog-close><span data-copy="5b8027fa0e">Got it</span></button>
</div></dialog>
<script src="../../assets/site.js?v=e5ee8942" data-edit="{&quot;js&quot;:&quot;../../assets/edit.js?v=1646bb83&quot;,&quot;send&quot;:&quot;../../edit/send.php&quot;,&quot;home&quot;:&quot;../../edit/&quot;,&quot;contact&quot;:&quot;contact@phillyafterschool.org&quot;}" data-api="../../groups/api.php"></script>

</body>
</html>
