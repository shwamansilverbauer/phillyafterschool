<?php
// ----- a staging copy (step S1 of the master plan; docs/staging.md) -----
// build.mjs pastes this at the top of every PHP file of a staging build (STAGING=1), and into no other build. It turns
// away any request that isn't for staging's own host name, so this copy can never run against the live site's
// database, and it keeps the outbox: every email, notification and commit the site would have sent, kept here instead,
// in a database of its own next to the accounts database. Nothing in a staging copy is sent anywhere, whatever key
// files sit next to its public folder.
if (!defined('PAS_STAGING')) {
  define('PAS_STAGING', 'staging.phillyafterschool.org');              // the one host name this copy answers at (siteUrl in site.config.staging.json)
  define('PAS_STAGING_OWNER', 'owner@example.com');       // the first address on its made-up "admins"
  define('PAS_STAGING_KEEP_DAYS', 14);
  (function () {
    $host = strtolower((string) preg_replace('/:\d+$/', '', isset($_SERVER['HTTP_HOST']) ? (string) $_SERVER['HTTP_HOST'] : ''));
    if ($host !== PAS_STAGING) {
      http_response_code(403);
      header('Content-Type: text/plain; charset=utf-8'); header('Cache-Control: no-store'); header('X-Robots-Tag: noindex, nofollow');
      echo 'This is the staging copy of the site. It answers only at ' . PAS_STAGING . ".\n";
      exit;
    }
  })();
  // The four made-up accounts the staging database starts with (the API's staging_seed() makes them): who each is, for
  // the outbox page. Addresses at example.com, which never receives mail.
  function pas_staging_people() {
    return array(
      array('email' => 'parent@example.com', 'first' => 'Pat', 'last' => 'Lee', 'role' => 'parent', 'about' => 'A parent, with a school saved and a child’s week planned.'),
      array('email' => 'manager@example.com', 'first' => 'Morgan', 'last' => 'Diaz', 'role' => 'manager', 'about' => 'Runs three listings, one of them premium: two claimed with an address at the program’s own website, and a summer camp given by hand.'),
      array('email' => 'team@example.com', 'first' => 'Rae', 'last' => 'Kim', 'role' => 'team', 'about' => 'On the team with the Marketing preset.'),
      array('email' => PAS_STAGING_OWNER, 'first' => 'Jo', 'last' => 'Admin', 'role' => 'owner', 'about' => 'An owner: the address on this copy’s “admins”.'),
    );
  }
  function pas_staging_dir() {
    $dir = dirname((string) $_SERVER['DOCUMENT_ROOT']) . '/phillyafterschool-data';
    if (!is_dir($dir)) @mkdir($dir, 0700, true);
    return $dir;
  }
  // The outbox's own database (outbox.sqlite), apart from the accounts database so a write here never waits on one there.
  function pas_outbox_db() {
    static $db = null;
    if ($db !== null) return $db;
    $db = new PDO('sqlite:' . pas_staging_dir() . '/outbox.sqlite');
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $db->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $db->exec('PRAGMA busy_timeout=4000');
    $db->exec("CREATE TABLE IF NOT EXISTS outbox (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, kind TEXT NOT NULL, who TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '', text TEXT NOT NULL DEFAULT '', html TEXT NOT NULL DEFAULT '', meta TEXT NOT NULL DEFAULT '{}')");
    $db->exec('CREATE INDEX IF NOT EXISTS outbox_at ON outbox (at)');
    // the branches this copy pretended to start on GitHub, so a page reading one back reads main
    $db->exec('CREATE TABLE IF NOT EXISTS outbox_branches (name TEXT PRIMARY KEY, sha TEXT NOT NULL, at INTEGER NOT NULL)');
    return $db;
  }
  // One thing the site would have sent: kind "email", "push" or "commit", to whom or where, its subject or title, its
  // words, an email's HTML, and the rest (meta). Gives its number, or 0 when the outbox couldn't be written: nothing is
  // sent either way.
  function pas_outbox_add($kind, $who, $title, $text, $html = '', $meta = array()) {
    try {
      $db = pas_outbox_db();
      $db->prepare('DELETE FROM outbox WHERE at < ?')->execute(array(time() - PAS_STAGING_KEEP_DAYS * 86400));
      $db->prepare('INSERT INTO outbox (at, kind, who, title, text, html, meta) VALUES (?, ?, ?, ?, ?, ?, ?)')
        ->execute(array(time(), (string) $kind, (string) $who, (string) $title, (string) $text, (string) $html, (string) json_encode(is_array($meta) ? $meta : array(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE)));
      return (int) $db->lastInsertId();
    } catch (Exception $e) { return 0; }
  }
  function pas_staging_branch($name) {
    try { $st = pas_outbox_db()->prepare('SELECT sha FROM outbox_branches WHERE name = ?'); $st->execute(array((string) $name)); $v = $st->fetchColumn(); return $v === false ? null : (string) $v; }
    catch (Exception $e) { return null; }
  }
  // What a commit would have changed, line by line: "- " a line as it is, "+ " as it would be, with three unchanged lines
  // around each change and longer stretches between changes left out. Past 500 lines between the first and the last
  // change, the stretch is shown whole, as it is and as it would be.
  function pas_staging_diff($old, $new) {
    $new = (string) $new;
    if ($old === null) return "What the file holds now couldn’t be read from GitHub, so this is the whole new file.\n\n" . (strlen($new) > 60000 ? substr($new, 0, 60000) . "\n…" : $new);
    $old = (string) $old;
    if ($old === $new) return 'Nothing in the file would change.';
    $a = explode("\n", $old); $b = explode("\n", $new); $na = count($a); $nb = count($b);
    $i = 0; while ($i < $na && $i < $nb && $a[$i] === $b[$i]) $i++;
    $j = 0; while ($j < $na - $i && $j < $nb - $i && $a[$na - 1 - $j] === $b[$nb - 1 - $j]) $j++;
    $ma = array_slice($a, $i, $na - $i - $j); $mb = array_slice($b, $i, $nb - $i - $j);
    $ops = array();
    for ($k = max(0, $i - 3); $k < $i; $k++) $ops[] = array(' ', $a[$k]);
    if (count($ma) <= 500 && count($mb) <= 500) {
      // the longest run of lines both share, then what each side has besides
      $n = count($ma); $m = count($mb); $L = array_fill(0, $n + 1, array_fill(0, $m + 1, 0));
      for ($x = $n - 1; $x >= 0; $x--) for ($y = $m - 1; $y >= 0; $y--) $L[$x][$y] = $ma[$x] === $mb[$y] ? $L[$x + 1][$y + 1] + 1 : max($L[$x + 1][$y], $L[$x][$y + 1]);
      $x = 0; $y = 0;
      while ($x < $n && $y < $m) { if ($ma[$x] === $mb[$y]) { $ops[] = array(' ', $ma[$x]); $x++; $y++; } elseif ($L[$x + 1][$y] >= $L[$x][$y + 1]) $ops[] = array('-', $ma[$x++]); else $ops[] = array('+', $mb[$y++]); }
      while ($x < $n) $ops[] = array('-', $ma[$x++]);
      while ($y < $m) $ops[] = array('+', $mb[$y++]);
    } else {
      foreach (array_slice($ma, 0, 400) as $x) $ops[] = array('-', $x);
      if (count($ma) > 400) $ops[] = array('-', '… ' . (count($ma) - 400) . ' more lines');
      foreach (array_slice($mb, 0, 400) as $x) $ops[] = array('+', $x);
      if (count($mb) > 400) $ops[] = array('+', '… ' . (count($mb) - 400) . ' more lines');
    }
    for ($k = $na - $j; $k < min($na, $na - $j + 3); $k++) $ops[] = array(' ', $a[$k]);
    $out = array('From line ' . ($i + 1) . ':'); $run = array();
    $flush = function ($last) use (&$out, &$run) { if (count($run) > 7 && !$last) { $out = array_merge($out, array_slice($run, 0, 3), array('  …'), array_slice($run, -3)); } else $out = array_merge($out, $run); $run = array(); };
    foreach ($ops as $o) { if ($o[0] === ' ') { $run[] = '  ' . $o[1]; continue; } $flush(false); $out[] = $o[0] . ' ' . $o[1]; }
    $flush(true);
    return implode("\n", $out);
  }
  // A call to GitHub from a staging copy, for gh() on the edit pages and offsite_gh() in the API ($real is the function
  // that makes the call). A read goes to GitHub as on the live site: staging's key can only read. Anything that would
  // write is put in the outbox instead and answered the way GitHub answers, so the page carries on as it would on the
  // live site; a branch it "started" reads as main.
  function pas_staging_github($method, $path, $body, $real) {
    $method = strtoupper((string) $method); $path = (string) $path;
    if ($method === 'GET') {
      if (preg_match('~/git/ref/heads/(.+)$~', $path, $m) && ($sha = pas_staging_branch(rawurldecode($m[1]))) !== null) return array(200, array('ref' => 'refs/heads/' . rawurldecode($m[1]), 'object' => array('sha' => $sha)));
      $path = (string) preg_replace_callback('~([?&])ref=([^&]+)~', function ($m) { return pas_staging_branch(rawurldecode($m[2])) !== null ? $m[1] . 'ref=main' : $m[0]; }, $path);
      return call_user_func($real, 'GET', $path, $body);
    }
    $b = is_array($body) ? $body : array();
    $sha = sha1(uniqid('pas-staging', true));
    $repo = preg_match('~^/repos/([^/]+/[^/]+)/~', $path, $m) ? $m[1] : '';
    $meta = array('method' => $method, 'path' => $path, 'repo' => $repo);
    $s = function ($k) use ($b) { return isset($b[$k]) && is_scalar($b[$k]) ? (string) $b[$k] : ''; };
    if ($method === 'PUT' && preg_match('~^/repos/[^/]+/[^/]+/contents/(.+)$~', $path, $m)) {
      $file = rawurldecode($m[1]); $branch = $s('branch') !== '' ? $s('branch') : 'main';
      $new = (string) base64_decode($s('content'));
      $old = null;   // what the file holds now, read from GitHub, to show what would change
      list($c, $f) = pas_staging_github('GET', '/repos/' . $repo . '/contents/' . str_replace('%2F', '/', rawurlencode($file)) . '?ref=' . rawurlencode($branch), null, $real);
      if ($c === 200 && is_array($f) && isset($f['content'])) {
        $enc = (string) $f['content'];
        if (isset($f['encoding']) && $f['encoding'] === 'none' && isset($f['sha'])) { list($c, $bl) = call_user_func($real, 'GET', '/repos/' . $repo . '/git/blobs/' . $f['sha'], null); $enc = $c === 200 && is_array($bl) && isset($bl['content']) ? (string) $bl['content'] : ''; }
        if ($enc !== '' || (isset($f['size']) && (int) $f['size'] === 0)) $old = (string) base64_decode(str_replace("\n", '', $enc));
      }
      pas_outbox_add('commit', $file . ' on ' . $branch, $s('message'), pas_staging_diff($old, $new), '', $meta + array('file' => $file, 'branch' => $branch, 'bytes' => strlen($new)));
      return array(201, array('content' => array('path' => $file, 'sha' => $sha), 'commit' => array('sha' => $sha, 'html_url' => '')));
    }
    if ($method === 'POST' && preg_match('~^/repos/[^/]+/[^/]+/git/refs$~', $path)) {
      $name = (string) preg_replace('~^refs/heads/~', '', $s('ref'));
      try { pas_outbox_db()->prepare('INSERT OR REPLACE INTO outbox_branches (name, sha, at) VALUES (?, ?, ?)')->execute(array($name, $s('sha') !== '' ? $s('sha') : $sha, time())); } catch (Exception $e) { /* the outbox still says it */ }
      pas_outbox_add('commit', $name, 'Start the branch ' . $name, 'From main, as it is now.', '', $meta + array('branch' => $name));
      return array(201, array('ref' => 'refs/heads/' . $name, 'object' => array('sha' => $s('sha') !== '' ? $s('sha') : $sha)));
    }
    if ($method === 'POST' && preg_match('~^/repos/[^/]+/[^/]+/pulls$~', $path)) {
      $id = pas_outbox_add('commit', $s('head') . ' into ' . ($s('base') !== '' ? $s('base') : 'main'), 'Open a pull request: ' . $s('title'), $s('body'), '', $meta + array('branch' => $s('head')));
      $n = 990000 + max(1, $id);   // a number no real pull request has
      return array(201, array('number' => $n, 'html_url' => '', 'node_id' => 'STAGING_' . $n, 'head' => array('ref' => $s('head'), 'sha' => $sha)));
    }
    if ($method === 'PUT' && preg_match('~/pulls/(\d+)/merge$~', $path, $m)) {
      pas_outbox_add('commit', 'pull request #' . $m[1], 'Merge pull request #' . $m[1] . ($s('commit_title') !== '' ? ': ' . $s('commit_title') : ''), trim($s('commit_message') . "\n\nHow: " . ($s('merge_method') !== '' ? $s('merge_method') : 'merge') . ($s('sha') !== '' ? ', at commit ' . $s('sha') : '')), '', $meta);
      return array(200, array('merged' => true, 'sha' => $sha, 'message' => 'Pull Request successfully merged'));
    }
    if ($method === 'PATCH' && preg_match('~/pulls/(\d+)$~', $path, $m)) {
      pas_outbox_add('commit', 'pull request #' . $m[1], ($s('state') === 'closed' ? 'Close' : 'Change') . ' pull request #' . $m[1], (string) json_encode($b, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), '', $meta);
      return array(200, array('number' => (int) $m[1], 'state' => $s('state') !== '' ? $s('state') : 'open'));
    }
    if ($method === 'POST' && $path === '/graphql') {
      $v = isset($b['variables']) && is_array($b['variables']) ? $b['variables'] : array();
      $id = pas_outbox_add('commit', 'GitHub', 'Undo a merged pull request: ' . (isset($v['title']) ? (string) $v['title'] : ''), isset($v['body']) ? (string) $v['body'] : '', '', $meta);
      $n = 990000 + max(1, $id);
      return array(200, array('data' => array('revertPullRequest' => array('revertPullRequest' => array('number' => $n, 'headRefOid' => $sha, 'url' => '')))));
    }
    $show = $b; unset($show['content']);
    pas_outbox_add('commit', $path, $method . ' ' . $path, (string) json_encode($show, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), '', $meta);
    return array(200, array('ok' => true));
  }
}



// Numbers by school (/edit/stats/schools/, step P9a of the master plan; docs/search-and-analytics.md, "Numbers by
// school"): the headline number, where new accounts came from, the ladder each school climbs, and a row for every school
// with a page. Opens with Numbers, checked here. It only reads, and it shows counts, never who: no name, address, plan or
// child is read for it.
// Generated into edit/stats/schools/index.php by build.mjs, which fills in the marked lines (the config with every school
// as the site has it, the sign-in check, and the API's own functions for the counts, so this page, the morning summary
// and whatever counts a school later give one answer) and lays out the page from the parts after /*HERO*/ and /*BODY*/;
// edit this file, not the copy in dist/.
$TO = "contact@phillyafterschool.org";
$SITE = "Philly After School";
$SITE_URL = "https://staging.phillyafterschool.org";
$REPO = "shwamansilverbauer/phillyafterschool";
$AP = json_decode('{"branches":["queue-","new-schools-","camps-","weekly-","monthly-check-","manager-edit-","manager-event-"],"authors":["shwamansilverbauer"],"allow":["data/programs.json","data/schools.json","data/camps.json","data/geo.json","data/reading.json","data/news.json","data/school-dates.json","data/reviews.json","data/events.json"],"evidenceDir":"evidence/"}', true);
$EVENTS_ON = true;
$EVENTS_IMPORT = true;
$GROUP_WHO = true;
$LABELS = json_decode('{"p:test-listing-premium":"Test Listing (Premium)","p:test-listing-free":"Test Listing (Free)","p:imagine-that-philly":"Imagine That Philly","p:nebinger-clubs":"School clubs and teams at Nebinger","p:girls-on-the-run":"Girls on the Run","p:soccer-shots-bache-martin":"Soccer Shots at Bache-Martin","p:fairmount-mountain-bike-team":"Fairmount Mountain Bike Team at Bache-Martin","p:beat-the-streets-wrestling":"Beat the Streets wrestling (middle school)","p:philadelphia-city-rowing":"Philadelphia City Rowing (middle school)","p:nebinger-arts-partners":"Arts partners and Science Olympiad at Nebinger","p:meredith-clubs":"Meredith after-school clubs","p:coppin-clubs":"School clubs and ensembles at Coppin","p:zhang-sah":"Zhang Sah","p:zhang-sah-mt-airy":"Zhang Sah (Mt. Airy)","p:jordan-family-learning-center":"Jordan Family Learning Center","p:shot-tower-rec":"Shot Tower Recreation Center","p:chew-playground":"Chew Playground","p:wharton-square-playground":"Wharton Square Playground","p:disilvestro-playground":"DiSilvestro Playground","p:francisville-rec":"Francisville Playground & Rec Center","p:clemente-playground":"Clemente Playground","p:rumph-rec":"Rumph Recreation Center","p:mount-airy-playground":"Mount Airy Playground","p:marian-anderson-rec":"Marian Anderson Recreation Center","p:capitolo-playground":"Capitolo Playground","p:markward-playground":"Markward Playground","p:philly-inmovement":"Philly InMovement: MOVE After School","p:settlement-kaleidoscope-plus":"Settlement Music School: Kaleidoscope Plus","p:philly-art-center-qv":"Philly Art Center, Queen Village","p:old-pine":"The NeighborHub","p:parent-infant-center":"Parent Infant Center After School Center","p:butchers-sew-shop":"Butcher’s Sew Shop Junior","p:mister-johns-music":"Mister John’s Music","p:music-theatre-philly":"Music Theatre Philly","p:arden-drama-school":"Arden Drama School","p:walnut-street-theatre-school":"Walnut Street Theatre School","p:coco-academy":"CoCo Academy","p:queen-and-rook":"Queen & Rook Game Cafe","p:everland-homework-club":"Homework Club at Everland","p:beehive-at-bok":"Beehive at Bok","p:dandelion-after-school":"Dandelion After School","p:code-ninjas-south-philly":"Code Ninjas (South Philly)","p:brilliant-minds":"Brilliant Minds","p:early-childhood-environment":"Early Childhood Environment","p:principal-academy":"Principal Academy","p:little-shepherds":"Little Shepherds Christian Learning Center","p:movemakers":"MoveMakers Philly","p:kids-on-12th":"Kids on 12th","p:columbus-square-rec":"Columbus Square Recreation Center","p:hawthorne-cultural-center":"Hawthorne Cultural Center","p:starr-garden-rec":"Starr Garden Recreation Center","p:palumbo-rec":"Palumbo Recreation Center","p:mighty-writers-el-futuro":"Mighty Writers El Futuro","p:free-library-leap":"Free Library LEAP","p:fleisher-art-memorial":"Fleisher Art Memorial","p:makom-community":"Makom Community","p:vare-washington-edey":"Extended Day, Extended Year at Vare-Washington","p:childs-edey":"Extended Day, Extended Year at Childs","p:vare-washington-clubs":"School clubs and teams at Vare-Washington","p:sunrise-mccall":"Sunrise of Philadelphia at McCall","p:sunrise-stanton":"Sunrise of Philadelphia at Stanton","p:mccall-clubs":"McCall clubs and teams","p:sawubona-creativity-project":"Sawubona Creativity Project","p:playarts-day-camps":"PlayArts day camps","p:philly-rock-gym-day-camps":"Philadelphia Rock Gym","p:skate-the-foundry":"Skate The Foundry","p:pafa-saturday-art":"PAFA Saturday Studio Art","p:moore-young-artists-workshop":"Moore Young Artists Workshop","p:philadelphia-museum-of-art-kids":"Philadelphia Museum of Art: Art Kids Classes","p:made-institute-sunday-sewing":"MADE Institute: Sunday Sewing","p:made-institute-after-school":"MADE Institute: After School Fashion Club","p:rock-school-for-dance":"The Rock School for Dance Education","p:koresh-school-of-dance":"Koresh School of Dance","p:school-of-philadelphia-ballet":"School of Philadelphia Ballet","p:zazz-dance":"ZAZZ","p:ics-21st-century":"21st Century Community Learning Center at Independence Charter","p:beacon-center":"Beacon Center for Children: After-School Program","p:evolve-dance":"Evolve Dance","p:martial-posture":"Martial Posture After School","p:yous-fitfulness":"Yous “Fitfulness” After-School","p:temple-music-prep-cmsp":"Temple Music Prep: Community Music Scholars","p:wissahickon-skating-club":"Wissahickon Skating Club","p:penn-ice-rink":"Penn Ice Rink","p:starfinder-saturday-soccer":"Starfinder: Saturday soccer","p:franklin-institute-pacts":"The Franklin Institute: PACTS","p:macguffin-theatre":"MacGuffin Theatre & Film Company","p:philadelphia-dance-academy":"The Philadelphia Dance Academy","p:sunrise-kirkbride":"Sunrise of Philadelphia at Kirkbride","p:sunrise-key":"Sunrise of Philadelphia at Key","p:kirkbride-clubs":"Kirkbride clubs and teams","p:sunrise-southwark":"Sunrise of Philadelphia at Southwark","p:southwark-clubs":"Southwark clubs and teams","p:stanton-clubs":"School clubs and teams at Stanton","p:marian-anderson-clubs":"School clubs and teams at Marian Anderson","p:childs-clubs":"School clubs and teams at Childs","p:bache-martin-clubs":"School clubs and teams at Bache-Martin","p:greenfield-clubs":"School clubs and teams at Greenfield","p:east-passyunk-rec":"East Passyunk Community Center","p:philadelphia-martial-arts-academy":"Philadelphia Martial Arts Academy","p:fitness-alive-south-philly":"Fitness Alive: swim lessons in South Philly","p:christian-street-ymca":"Christian Street YMCA","p:hudson-table-philadelphia":"Hudson Table","p:rizzo-rink":"Rizzo Rink","p:flips-4-kidz":"Flips 4 Kidz","p:equilibrium-dance-academy":"Equilibrium Dance Academy","p:blue-chip-flag-south-philadelphia":"Blue Chip Flag football, South Philadelphia","p:kumon-south-philadelphia":"Kumon Math & Reading Center of South Philadelphia","p:pennsport-school-of-dance":"Pennsport School of Dance","p:philly-pack":"Philly PACK","p:magic-gardens-family-jams":"Philadelphia’s Magic Gardens: Family Jams","p:phield-house":"Phield House","p:philadelphia-school-of-circus-arts":"Philadelphia School of Circus Arts","p:schuylkill-center":"The Schuylkill Center for Environmental Education","p:flipout-productions":"FlipOut Productions","p:elite-sports-factory":"Elite Sports Factory","p:movement-callowhill":"Movement Callowhill","p:the-philadelphia-school":"Camp TPS at The Philadelphia School","p:nlarts":"NLArts","p:philadelphia-youth-basketball":"Philadelphia Youth Basketball","p:awbury-arboretum":"Awbury Arboretum","p:skilladelphia":"Skilladelphia","p:philly-art-center-mt-airy":"Philly Art Center, Mt. Airy","p:philly-art-center-fairmount":"Philly Art Center (Fairmount)","p:uykq-after-care":"Urban Youth King & Queens (UYKQ) After-School","p:byers-after-school":"Russell Byers Charter School: After School Program","p:cpa-robert-morris":"Caring People Alliance at Robert Morris","p:morris-clubs":"School clubs at Robert Morris","p:water-tower-rec":"Water Tower Recreation Center","p:mastermindz-thomas":"Mastermindz Aftercare at Mastery Thomas","p:safehaven-thomas":"SafeHaven Aftercare at Mastery Thomas","p:bgc-emlen":"Boys & Girls Club at Emlen","p:emlen-clubs":"School clubs at Emlen","p:legacy-champions-on-the-rise":"LEGACY Champions on the Rise at Wright","p:sbnp-wright":"Shoot Basketballs NOT People: After School at Wright","p:zhang-sah-school-based":"Zhang Sah School-Based Programs","p:iac-edmonds":"Indochinese American Council (IAC) Afterschool at Edmonds","p:ymwic-edmonds":"Young Men and Women In Charge (YMWIC) at Edmonds","p:mander-playground":"Mander Playground","p:gathers-rec":"Gathers Recreation Center","p:happy-hollow-playground":"Happy Hollow Playground","p:ela-willard":"Early Life Academy at Willard","p:wes-willard":"WES Health: WLCAS at Willard","p:uacs-lea":"UACS After-School Program at Lea","p:safe-haven-rhoads":"Safe Haven IV at Rhoads","p:rebel-tumblers-rhoads":"Rebel Arts Movement: Rebel Tumblers at Rhoads","p:ymca-juniata-park":"YMCA OST School Program at Juniata Park","p:asas-juniata-park":"After-School All-Stars at Juniata Park","p:bgc-greenberg":"Boys & Girls Club at Greenberg","p:philly-kidz-greenberg":"Philly KiDZ Initiative at Greenberg","p:pennypack-environmental-center":"Pennypack Environmental Center: Afterschool Adventures","p:gpca-fell":"GPCA Out of School Time at Fell","p:ace-locke":"Community Council ACE Program at Locke","p:ela-richmond":"Early Life Academy at Richmond","p:ela-webster":"Early Life Academy at Webster","p:webster-clubs":"After-school clubs at Webster","p:bgc-stephen-girard":"Boys & Girls Club at Stephen Girard","p:bgc-mifflin":"Boys & Girls Club at Mifflin","p:cpa-south-bgc":"Caring People Alliance: South Philadelphia Boys & Girls Club","p:lee-cultural-center":"Lee Cultural Center","p:cohocksink-rec":"Cohocksink Recreation Center","p:ymca-dunbar":"YMCA Out of School Time at Dunbar","p:catholic-charities-cayuga":"Catholic Charities OST at Cayuga","p:catholic-charities-mayfair":"Catholic Charities OST at Mayfair","p:bgc-bayard-taylor":"Boys & Girls Club at Bayard Taylor","p:xiente-moffet":"Xiente After Care at Moffet","p:al-bustan-moffet":"Al-Bustan Drumming at Moffet","p:philly-kidz-anne-frank":"Philly KiDZ Initiative at Anne Frank","p:dendy-rec":"Dendy Recreation Center","p:hunting-park-rec":"Hunting Park Recreation Area","p:towey-playground":"Towey Playground","p:ymca-kelley":"YMCA Out of School Time at Kelley","p:ymca-gideon":"YMCA Out of School Time at Gideon","p:ymca-blaine":"YMCA Out of School Time at Blaine","p:ymca-hopkinson":"YMCA Out of School Time at Hopkinson","p:kelley-clubs":"School clubs and teams at Kelley","p:gideon-clubs":"School clubs and teams at Gideon","p:blaine-clubs":"School clubs and teams at Blaine","p:hopkinson-clubs":"School clubs and teams at Hopkinson","p:penn-alexander-clubs":"School clubs and teams at Penn Alexander","p:gpca-steel":"GPCA After School at Steel","p:steel-clubs":"School clubs and teams at Steel","p:ad-prima-clubs":"School clubs and teams at Ad Prima","p:pyn-conwell":"PYN AIM Afterschool at Conwell","p:lets-dance-conwell":"Philadelphia Ballet: Let’s Dance at Conwell","p:conwell-clubs":"School clubs and teams at Conwell","p:ecs-mya":"Episcopal Community Services: After School at MYA","p:auni-cooking-club":"AUNI after-school cooking club (Netter Center) at MYA","p:mya-clubs":"School clubs and teams at MYA","p:ace-martha-washington":"Community Council ACE Program at Martha Washington","p:ace-rhoads":"Community Council ACE Program at Rhoads","p:dance-exchange-olney":"Dance Exchange at Olney Elementary","p:martha-washington-clubs":"School clubs and teams at Martha Washington","p:playarts-afterschool":"PlayArts AfterSchool","p:fishtown-rec":"Fishtown Recreation Center","p:shissler-rec":"Shissler Recreation Center","p:stem-prep":"STEM Prep: After-School STEM","p:adaire-clubs":"School clubs and teams at Adaire","p:community-academy-clubs":"School clubs and teams at Community Academy","p:change-4-a-dollar-mastery-prep":"Change 4 A Dollar at Mastery Prep","p:mastery-prep-clubs":"School clubs and teams at Mastery Prep","p:gamp-clubs":"School clubs and teams at GAMP","p:aspira-acap-esperanza":"ASPIRA Children’s Achievement Program at Esperanza Elementary","p:aspira-hostos":"Hostos After School Program (ASPIRA)","p:hostos-clubs":"After-school sports clubs at Hostos","p:esperanza-elementary-clubs":"School clubs and teams at Esperanza Elementary","p:baywaycares-mastery-cleveland":"Baywaycares at Mastery Cleveland","p:mastery-cleveland-clubs":"School clubs and teams at Mastery Cleveland","p:asas-mcdaniel":"After-School All-Stars at McDaniel","p:brooklyn-robot-foundry-mcdaniel":"Brooklyn Robot Foundry at McDaniel","p:brooklyn-robot-foundry-fundays":"Brooklyn Robot Foundry: Foundry Fundays (East Falls)","p:sunrise-blankenburg":"Sunrise of Philadelphia at Blankenburg","p:blankenburg-clubs":"School clubs and programs at Blankenburg","p:gla-southwest-clubs":"School sports at GLA Southwest","p:hackett-clubs":"School clubs and activities at Hackett","p:uacs-hamilton":"UACS After-School Program at Hamilton","p:hamilton-clubs":"School sports and teams at Hamilton","p:christy-rec":"Christy Recreation Center","p:baywaycares-mastery-harrity":"Baywaycares at Mastery Harrity","p:mastery-harrity-clubs":"School clubs and teams at Mastery Harrity","p:right-at-school-ethel-allen":"Right At School at Dr. Ethel Allen","p:ethel-allen-clubs":"School clubs and teams at Ethel Allen","p:joshuas-academy-mastery-wister":"Joshua’s Academy at Mastery Wister","p:mastery-wister-clubs":"School clubs and teams at Mastery Wister","p:girls-inc-heston":"Girls Inc. H.Y.P.E. at Heston","p:heston-clubs":"School clubs and teams at Heston","p:sunrise-mcmichael":"Sunrise of Philadelphia at McMichael","p:sunrise-powel":"Sunrise of Philadelphia at Powel","p:mcmichael-clubs":"School clubs and programs at McMichael","p:squashsmarts":"SquashSmarts","p:miles-mack-playground":"Miles Mack Playground","p:cora-northwood":"YouthCOR at Northwood","p:northwood-clubs":"School clubs and sports at Northwood","p:uacs-comegys":"UACS After-School Program at Comegys","p:comegys-clubs":"School sports at Comegys","p:baywaycares-mastery-clymer":"Baywaycares at Mastery Clymer","p:mastery-clymer-clubs":"School clubs and teams at Mastery Clymer","p:harlem-lacrosse-olney":"Harlem Lacrosse at Olney Elementary","p:cora-olney":"CORA Services before and after care at Olney Elementary","p:ziehler-playground":"Ziehler Playground","p:sunrise-bluford":"Sunrise of Philadelphia at Bluford","p:legacy-mcclure":"LEGACY Champions on the Rise at McClure","p:belmont-academy-ost":"Belmont Academy after school (OST)","p:greener-partners-belmont-academy":"Greener Partners at Belmont Academy","p:belmont-charter-ost":"Belmont Charter after school (OST)","p:catharine-clubs":"School clubs and partners at Catharine","p:mcclure-clubs":"School clubs and partners at McClure","p:bluford-clubs":"School clubs, teams and partners at Bluford","p:mccreesh-playground":"McCreesh Playground","p:sunrise-bryant":"Sunrise of Philadelphia at Bryant","p:bryant-clubs":"School clubs and partners at Bryant","p:ecs-add-b-anderson":"Episcopal Community Services: After School at Add B. Anderson","p:add-b-anderson-clubs":"School clubs and partners at Add B. Anderson","p:ymca-rhodes":"YMCA Out of School Time at Rhodes","p:rhodes-clubs":"School clubs and teams at Rhodes","p:shuler-playground":"Shuler Playground","p:ymca-duckrey":"YMCA Out of School Time at Duckrey","p:duckrey-clubs":"School teams and after-school programs at Duckrey","p:winchester-playground":"Winchester Playground","p:ymca-potter-thomas":"YMCA Out of School Time at Potter-Thomas","p:potter-thomas-clubs":"School clubs and partners at Potter-Thomas","p:mastermindz-mastery-mann":"Mastermindz Aftercare at Mastery Mann","p:mastery-mann-clubs":"School clubs and teams at Mastery Mann","p:mastermindz-mastery-smedley":"Mastermindz Aftercare at Mastery Smedley","p:mastery-smedley-clubs":"School clubs and teams at Mastery Smedley","p:tacony-clubs":"School clubs and teams at Tacony Academy","p:north-light-kidzone":"North Light KidZone","p:dobson-clubs":"School clubs and teams at Dobson","p:roxy-after-school":"Roxy After-School Program","p:shawmont-clubs":"School clubs and partners at Shawmont","p:ymca-base-fitzpatrick":"YMCA Before & After School Enrichment at Fitzpatrick","p:pyn-fitzpatrick":"PYN AIM Afterschool at Fitzpatrick","p:fitzpatrick-clubs":"School clubs at Fitzpatrick","p:launch-philly-dick":"Launch Philly Creative Kids at William Dick","p:dick-partners":"School partners at William Dick","p:as-jenks-clubs":"School clubs at A.S. Jenks","p:cyba-basketball":"CYBA Free After School Sports Program at William Dick","p:sunrise-bregy":"Sunrise of Philadelphia at Bregy","p:bregy-clubs":"School clubs and partners at Bregy","p:launch-philly-peirce":"Launch Philly at Peirce","p:peirce-clubs":"School clubs and partners at Peirce","p:methodist-services-welsh":"Methodist Services after school at Welsh","p:welsh-partners":"School partners at Welsh","p:fell-partners":"School partners at Fell","p:pyb-mifflin":"Philadelphia Youth Basketball at Mifflin","p:bayard-taylor-partners":"School partners at Bayard Taylor","p:legacy-oec":"LEGACY Champions on the Rise at OEC","p:oec-clubs":"School clubs, teams and partners at OEC","p:legacy-pennell":"LEGACY Champions on the Rise at Pennell","p:pennell-clubs":"School clubs and partners at Pennell","p:right-at-school-prince-hall":"Right At School at Prince Hall","p:prince-hall-clubs":"School clubs and partners at Prince Hall","p:mural-arts-lamberton":"Mural Arts after school at Lamberton","p:lamberton-clubs":"School clubs and partners at Lamberton","p:yalc-ellwood":"Young Achievers Learning Center at Ellwood","p:ellwood-clubs":"School clubs at Ellwood","p:ymca-hartranft":"YMCA Out of School Time at Hartranft","p:hartranft-clubs":"School clubs and teams at Hartranft","p:sunrise-barry":"Sunrise of Philadelphia at Barry","p:barry-clubs":"School clubs and partners at Barry","p:ymca-sheppard":"YMCA Out of School Time at Sheppard","p:sheppard-clubs":"School programs at Sheppard","p:bgc-ludlow":"Boys & Girls Club at Ludlow","p:ludlow-clubs":"School clubs, teams and partners at Ludlow","p:girard-partners":"School partners at Stephen Girard","p:hackett-partners":"After-school programs the school names at Hackett","p:baywaycares-northwood":"Baywaycares at Northwood","p:green-woods-clubs":"After-school clubs and teams at Green Woods","p:sunrise-morton":"Sunrise of Philadelphia at Morton","p:morton-clubs":"School clubs and teams at Morton","p:new-foundations-paw-pals":"Paw Pals Aftercare at New Foundations","p:new-foundations-clubs":"School teams at New Foundations","p:bgc-ben-franklin":"Boys & Girls Club at Ben Franklin","p:bgc-sullivan":"Boys & Girls Club at Sullivan","p:bgc-forrest":"Boys & Girls Club at Forrest","p:methodist-services-farrell":"Methodist Services after school at Farrell","p:methodist-services-gompers":"Methodist Services after school at Gompers","p:al-bustan-farrell":"Al-Bustan Arab Arts at Farrell","p:occcda-carnell":"OCCCDA After School at Carnell","p:yalc-carnell":"Young Achievers Learning Center at Carnell","p:tarken-rec":"Tarken Recreation Center","p:carmella-playground":"Carmella Playground","p:gambrel-playground":"Gambrel Playground","p:russo-park":"Russo Park","p:ben-franklin-clubs":"School clubs and partners at Ben Franklin","p:sullivan-clubs":"School clubs and partners at Sullivan","p:farrell-clubs":"School clubs and partners at Farrell","p:forrest-clubs":"School clubs and partners at Forrest","p:carnell-clubs":"School partners at Carnell","p:bgc-solis-cohen":"Boys & Girls Club at Solis-Cohen","p:cora-jh-brown":"YouthCOR before and after care at J.H. Brown","p:jh-brown-clubs":"School clubs and teams at J.H. Brown","p:penrose-clubs":"School clubs, music and teams at Penrose","p:iac-cooke":"Indochinese American Council (IAC) Afterschool at Cooke","p:pyn-cooke":"PYN AIM Afterschool at Cooke","p:pal-tilden":"PAL Center at Tilden","p:tilden-clubs":"School clubs and teams at Tilden","p:ad-prima-overbrook-clubs":"School clubs and teams at Ad Prima Overbrook","p:beyond-basic-learning-academy":"Beyond Basic Learning Academy","p:wcs-after-school":"Wissahickon Charter After School Program","p:wcs-sports-clubs":"School sports and extracurricular activities","p:phillys-got-dance":"Philly’s Got Dance","p:action-karate-south-philly":"Action Karate South Philadelphia","p:ycca":"Young Children’s Center for the Arts (YCCA)","p:musicologie-center-city":"Musicologie Center City","p:allens-lane-art-center":"Allens Lane Art Center","p:yalc-pollock":"Young Achievers Learning Center at Pollock","p:pollock-clubs":"School after-school activities at Pollock","c:philly-inmovement-summer-camp":"Philly InMovement summer camp (summer camp)","c:northwestern-stables-summer-camp":"Northwestern Stables Summer Camp (summer camp)","c:philly-art-center":"Philly Art Center (summer camp)","c:fleisher-art-memorial-camp":"Fleisher Art Memorial (summer camp)","c:holy-child-academy-summer-camp":"Holy Child Academy Summer Camp (summer camp)","c:falcon-hill-camp-rosemont":"Falcon Hill Camp at Holy Child School at Rosemont (summer camp)","c:mister-johns-music-camp":"Mister John’s Music (summer camp)","c:fitness-alive-swim-camp":"Fitness Alive summer swim camps (summer camp)","c:music-theatre-philly-camp":"Music Theatre Philly (summer camp)","c:movemakers-camp":"MoveMakers Philly (summer camp)","c:christian-street-ymca-day-camp":"Christian Street YMCA summer camp (summer camp)","c:yous-fitfulness-summer-camp":"Yous Fitfulness & Mindfulness Summer Camp (summer camp)","c:queen-and-rook-camp":"Queen & Rook Game Cafe (summer camp)","c:west-philadelphia-ymca-day-camp":"West Philadelphia YMCA summer camp (summer camp)","c:columbia-north-ymca-day-camp":"Columbia North YMCA summer camp (summer camp)","c:parent-infant-center-summer-camp":"Parent Infant Center summer camp (summer camp)","c:philadelphia-city-rowing-camp":"Philadelphia City Rowing learn-to-row camp (summer camp)","c:parks-and-rec-camps":"Philadelphia Parks & Recreation day camps (summer camp)","c:parks-and-rec-art-camp":"Philadelphia Parks & Recreation Visual Arts Summer Camp (summer camp)","c:theatre-horizon-woodmere":"Theatre Horizon drama camp at Woodmere (summer camp)","c:butchers-sew-shop-camp":"Butcher’s Sew Shop Junior (summer camp)","c:clay-studio-camp":"The Clay Studio (summer camp)","c:pafa-camp":"PAFA summer art camp (summer camp)","c:moore-young-artists":"Moore College of Art & Design youth courses (summer camp)","c:school-of-rock-philadelphia":"School of Rock Philadelphia (summer camp)","c:arden-summer-camp":"Arden Drama School (summer camp)","c:camp-walnut":"Camp Walnut at Walnut Street Theatre (summer camp)","c:macguffin-camps":"MacGuffin Theatre & Film Company (summer camp)","c:flipout-camp":"FlipOut Productions (summer camp)","c:philadelphia-ballet-camps":"School of Philadelphia Ballet dance camps (summer camp)","c:movement-fishtown-summer-camp":"Movement Fishtown Summer Climbing Program (summer camp)","c:wissahickon-figure-skating":"Wissahickon Skating Club figure skating camp (summer camp)","c:philadelphia-dance-academy":"The Philadelphia Dance Academy (summer camp)","c:legacy-tennis-camp":"Legacy Youth Tennis community camp (summer camp)","c:ceo-camp-phield-house":"C.E.O. Camp at Phield House (summer camp)","c:awbury-adventures":"Awbury Adventures at Awbury Arboretum (summer camp)","c:camp-schuylkill":"Camp Schuylkill at the Schuylkill Center (summer camp)","c:morris-arboretum-camp":"Nature Explorers at Morris Arboretum & Gardens (summer camp)","c:quintessence-theatre-camp":"Quintessence Theatre Camp (summer camp)","c:project-home-summer-camp":"Project HOME K-8 Summer Camp (summer camp)","c:ardmore-avenue-youth-camp":"Ardmore Avenue Youth Camp (summer camp)","c:circus-arts-camp":"Philadelphia School of Circus Arts (summer camp)","c:work-to-ride-camp":"Work to Ride at Chamounix Equestrian Center (summer camp)","c:seaport-summer-camp":"Seaport Summer Camp at Independence Seaport Museum (summer camp)","c:taller-puertorriqueno-camp":"Taller Puertorriqueño (summer camp)","c:camp-tps":"Camp TPS at The Philadelphia School (summer camp)","c:ymca-day-camps":"Greater Philadelphia YMCA day camps (summer camp)","c:summer-achievers-edey":"Summer Achievers at Extended Day, Extended Year schools (summer camp)","c:allens-lane-art-camp":"Allens Lane Art Center summer art camp (summer camp)","c:nlarts-summer-camp":"NLArts summer art camp (summer camp)","c:yes-and-camp":"Yes! And… Collaborative Arts camps (summer camp)","c:zazz-summer-camp":"ZAZZ Dance & Drama (summer camp)","c:sawubona-summer-camp":"Sawubona Creativity Project (summer camp)","c:zoomdance-camp":"ZoomDance camp (summer camp)","c:dandelion-summer-camp":"The Dandelion Project summer camp (summer camp)","c:rutabaga-naturearts":"Rutabaga NatureArts summer camp (summer camp)","c:skate-the-foundry-camp":"Skate The Foundry skateboard camp (summer camp)","c:lavner-tech-camp-upenn":"Camp Tech Revolution at UPenn (Lavner) (summer camp)","c:philly-rock-gym-camps":"Philadelphia Rock Gym summer camps (summer camp)","c:coco-academy-summer-camp":"CoCo Academy (summer camp)","c:philly-pack-summer-camp":"Philly PACK (summer camp)","c:esf-camps":"ESF Camps (summer camp)","c:skateboard-academy-rizzo-rink":"The Skateboard Academy summer camp at Rizzo Rink (summer camp)","c:hawk-hill-day-camp":"Hawk Hill Day Camp at Saint Joseph’s University (Future Stars) (summer camp)","c:kids-on-12th-summer-camp":"Kids on 12th summer camp (summer camp)","c:stem-prep-summer-camp":"STEM Prep summer camp (summer camp)","c:camp-nerd-street":"Camp Nerd Street video game and esports camp (summer camp)","c:makom-community-camp":"Makom Community (summer camp)","c:natural-creativity-camp":"Creativity Camp at Natural Creativity (summer camp)","c:neighborhub-summer-in-the-city":"The NeighborHub: Summer in the City (summer camp)","c:miquon-day-camp":"Miquon Day Camp (summer camp)","c:waldorf-school-summer-camps":"Summer camps at the Waldorf School of Philadelphia (summer camp)","c:greene-street-friends-summerfriends":"SummerFriends Camp at Greene Street Friends School (summer camp)","c:college-settlement-day-camp":"Day Camp at the Summer Camps at College Settlement (summer camp)","c:ensemble-arts-summer-arts-sessions":"Ensemble Arts Philly Middle School Summer Arts Sessions (summer camp)","c:play-on-philly-summer":"Play On Philly Summer Program (summer camp)","c:la-salle-steam-summer-camp":"La Salle University STEAM Summer Enrichment Camp (summer camp)","c:drexel-young-dragons":"Young Dragons summer STEAM camps at Drexel University (summer camp)","c:riverbend-gladwyne-camp":"Riverbend summer camp at the Gladwyne Preserve (summer camp)","c:friends-central-summer-programs":"Friends’ Central Summer Programs (summer camp)","c:germantown-academy-summer-camps":"Germantown Academy Summer Camps (summer camp)","c:abington-art-center-camps":"Abington Art Center summer camps (summer camp)","c:penn-state-abington-summer-camps":"Kids and Teen College Summer Camps at Penn State Abington (summer camp)","c:summerside-camps-sch":"Summerside Camps at SCH Academy (summer camp)","c:germantown-friends-summer-camps":"Germantown Friends School Summer Camps (summer camp)","c:medical-explorers":"Medical Explorers (summer camp)","c:haverford-innovation-studio":"Haverford Summer Academy: Innovation Studio (summer camp)","c:summer-at-baldwin-day-camp":"Summer at Baldwin Day Camp (summer camp)","c:tyler-arboretum-summer-camp":"Tyler Arboretum summer camp (summer camp)","c:playarts-summer-camp":"PlayArts Summer Camp (summer camp)","c:haverford-ymca-day-camp":"Haverford YMCA summer camp (summer camp)","c:mpfs-summer-friends":"Summer Friends at Media-Providence Friends School (summer camp)","c:bala-house-montessori-summer-camp":"Bala House Montessori summer camp (summer camp)","c:northeast-family-ymca-day-camp":"Northeast Family YMCA summer camp (summer camp)","c:willow-grove-ymca-day-camp":"Willow Grove YMCA summer camp (summer camp)","c:uykq-summer-enrichment-camp":"UYKQ Summer Enrichment Camp (summer camp)","c:camp-beehive":"Beehive summer crafting camps (summer camp)","c:made-institute-summer-camp":"Made Institute Fashion Summer Camp (summer camp)","c:camp-kef":"Camp Kef at the Kaiserman JCC (summer camp)","c:rock-school-junior-intensive":"The Rock School Junior Intensive (summer camp)","c:main-line-art-center-camp":"Main Line Art Center Summer Art Camp (summer camp)","c:pyo-summer-string-camp":"PYO Music Institute Summer String Camp (summer camp)","c:girl-scouts-shelly-ridge-day-camp":"Camp Shelly Ridge day camp (Girl Scouts of Eastern Pennsylvania) (summer camp)","c:wolf-pac-summer-theatre-camp":"Wolf Performing Arts Center Summer Theatre Camp (summer camp)","c:penn-charter-summer-camps":"Penn Charter Summer Camps (summer camp)","c:movement-callowhill-summer-camp":"Movement Callowhill Summer Climbing Program (summer camp)","s:nebinger":"Nebinger","d:nebinger":"Nebinger dates","s:meredith":"Meredith","d:meredith":"Meredith dates","s:coppin":"Coppin","d:coppin":"Coppin dates","s:vare-washington":"Vare-Washington","d:vare-washington":"Vare-Washington dates","s:stanton":"Stanton","d:stanton":"Stanton dates","s:mccall":"McCall","d:mccall":"McCall dates","s:kirkbride":"Kirkbride","d:kirkbride":"Kirkbride dates","s:southwark":"Southwark","d:southwark":"Southwark dates","s:columbus-charter":"Columbus Charter","d:columbus-charter":"Columbus Charter dates","s:marian-anderson":"Marian Anderson","d:marian-anderson":"Marian Anderson dates","s:lingelbach":"Lingelbach","d:lingelbach":"Lingelbach dates","s:houston":"Houston","d:houston":"Houston dates","s:childs":"Childs","d:childs":"Childs dates","s:bache-martin":"Bache-Martin","d:bache-martin":"Bache-Martin dates","s:independence-charter":"Independence Charter","d:independence-charter":"Independence Charter dates","s:greenfield":"Greenfield","d:greenfield":"Greenfield dates","s:jenks":"J.S. Jenks","d:jenks":"J.S. Jenks dates","s:byers":"Russell Byers","d:byers":"Russell Byers dates","s:cook-wissahickon":"Cook-Wissahickon","d:cook-wissahickon":"Cook-Wissahickon dates","s:morris":"Robert Morris","d:morris":"Robert Morris dates","s:henry":"C.W. Henry","d:henry":"C.W. Henry dates","s:mastery-thomas":"Mastery Thomas","d:mastery-thomas":"Mastery Thomas dates","s:emlen":"Emlen","d:emlen":"Emlen dates","s:wright":"Wright","d:wright":"Wright dates","s:jb-kelly":"J.B. Kelly","d:jb-kelly":"J.B. Kelly dates","s:edmonds":"Edmonds","d:edmonds":"Edmonds dates","s:willard":"Willard","d:willard":"Willard dates","s:lea":"Lea","d:lea":"Lea dates","s:rhoads":"Rhoads","d:rhoads":"Rhoads dates","s:juniata-park":"Juniata Park","d:juniata-park":"Juniata Park dates","s:greenberg":"Greenberg","d:greenberg":"Greenberg dates","s:fell":"Fell","d:fell":"Fell dates","s:locke":"Locke","d:locke":"Locke dates","s:richmond":"Richmond","d:richmond":"Richmond dates","s:stephen-girard":"Stephen Girard","d:stephen-girard":"Stephen Girard dates","s:mifflin":"Mifflin","d:mifflin":"Mifflin dates","s:dunbar":"Dunbar","d:dunbar":"Dunbar dates","s:cayuga":"Cayuga","d:cayuga":"Cayuga dates","s:bayard-taylor":"Bayard Taylor","d:bayard-taylor":"Bayard Taylor dates","s:moffet":"Moffet","d:moffet":"Moffet dates","s:anne-frank":"Anne Frank","d:anne-frank":"Anne Frank dates","s:kelley":"Kelley","d:kelley":"Kelley dates","s:penn-alexander":"Penn Alexander","d:penn-alexander":"Penn Alexander dates","s:gideon":"Gideon","d:gideon":"Gideon dates","s:blaine":"Blaine","d:blaine":"Blaine dates","s:hopkinson":"Hopkinson","d:hopkinson":"Hopkinson dates","s:steel":"Steel","d:steel":"Steel dates","s:ad-prima":"Ad Prima","d:ad-prima":"Ad Prima dates","s:conwell":"Conwell","d:conwell":"Conwell dates","s:mya":"MYA","d:mya":"MYA dates","s:martha-washington":"Martha Washington","d:martha-washington":"Martha Washington dates","s:adaire":"Adaire","d:adaire":"Adaire dates","s:community-academy":"Community Academy","d:community-academy":"Community Academy dates","s:mastery-prep":"Mastery Prep","d:mastery-prep":"Mastery Prep dates","s:gamp":"GAMP","d:gamp":"GAMP dates","s:esperanza-elementary":"Esperanza Elementary","d:esperanza-elementary":"Esperanza Elementary dates","s:hackett":"Hackett","d:hackett":"Hackett dates","s:mastery-cleveland":"Mastery Cleveland","d:mastery-cleveland":"Mastery Cleveland dates","s:mcdaniel":"McDaniel","d:mcdaniel":"McDaniel dates","s:blankenburg":"Blankenburg","d:blankenburg":"Blankenburg dates","s:gla-southwest":"GLA Southwest","d:gla-southwest":"GLA Southwest dates","s:hamilton":"Hamilton","d:hamilton":"Hamilton dates","s:mastery-harrity":"Mastery Harrity","d:mastery-harrity":"Mastery Harrity dates","s:ethel-allen":"Ethel Allen","d:ethel-allen":"Ethel Allen dates","s:mastery-wister":"Mastery Wister","d:mastery-wister":"Mastery Wister dates","s:heston":"Heston","d:heston":"Heston dates","s:mcmichael":"McMichael","d:mcmichael":"McMichael dates","s:northwood":"Northwood","d:northwood":"Northwood dates","s:comegys":"Comegys","d:comegys":"Comegys dates","s:mastery-clymer":"Mastery Clymer","d:mastery-clymer":"Mastery Clymer dates","s:olney":"Olney Elementary","d:olney":"Olney Elementary dates","s:catharine":"Catharine","d:catharine":"Catharine dates","s:mcclure":"McClure","d:mcclure":"McClure dates","s:belmont-academy":"Belmont Academy","d:belmont-academy":"Belmont Academy dates","s:belmont-charter":"Belmont Charter","d:belmont-charter":"Belmont Charter dates","s:bluford":"Bluford","d:bluford":"Bluford dates","s:bryant":"Bryant","d:bryant":"Bryant dates","s:add-b-anderson":"Add B. Anderson","d:add-b-anderson":"Add B. Anderson dates","s:rhodes":"Rhodes","d:rhodes":"Rhodes dates","s:duckrey":"Duckrey","d:duckrey":"Duckrey dates","s:potter-thomas":"Potter-Thomas","d:potter-thomas":"Potter-Thomas dates","s:mastery-mann":"Mastery Mann","d:mastery-mann":"Mastery Mann dates","s:mastery-smedley":"Mastery Smedley","d:mastery-smedley":"Mastery Smedley dates","s:dobson":"Dobson","d:dobson":"Dobson dates","s:shawmont":"Shawmont","d:shawmont":"Shawmont dates","s:fitzpatrick":"Fitzpatrick","d:fitzpatrick":"Fitzpatrick dates","s:dick":"William Dick","d:dick":"William Dick dates","s:as-jenks":"A.S. Jenks","d:as-jenks":"A.S. Jenks dates","s:bregy":"Bregy","d:bregy":"Bregy dates","s:peirce":"Peirce","d:peirce":"Peirce dates","s:welsh":"Welsh","d:welsh":"Welsh dates","s:oec":"OEC","d:oec":"OEC dates","s:pennell":"Pennell","d:pennell":"Pennell dates","s:prince-hall":"Prince Hall","d:prince-hall":"Prince Hall dates","s:lamberton":"Lamberton","d:lamberton":"Lamberton dates","s:ellwood":"Ellwood","d:ellwood":"Ellwood dates","s:hartranft":"Hartranft","d:hartranft":"Hartranft dates","s:barry":"Barry","d:barry":"Barry dates","s:sheppard":"Sheppard","d:sheppard":"Sheppard dates","s:ludlow":"Ludlow","d:ludlow":"Ludlow dates","s:green-woods":"Green Woods","d:green-woods":"Green Woods dates","s:morton":"Morton","d:morton":"Morton dates","s:new-foundations":"New Foundations","d:new-foundations":"New Foundations dates","s:ben-franklin":"Ben Franklin","d:ben-franklin":"Ben Franklin dates","s:carnell":"Carnell","d:carnell":"Carnell dates","s:sullivan":"Sullivan","d:sullivan":"Sullivan dates","s:farrell":"Farrell","d:farrell":"Farrell dates","s:forrest":"Forrest","d:forrest":"Forrest dates","s:webster":"Webster","d:webster":"Webster dates","s:key":"Key","d:key":"Key dates","s:hostos":"Hostos","d:hostos":"Hostos dates","s:gompers":"Gompers","d:gompers":"Gompers dates","s:tacony":"Tacony Academy","d:tacony":"Tacony Academy dates","s:mayfair":"Mayfair","d:mayfair":"Mayfair dates","s:solis-cohen":"Solis-Cohen","d:solis-cohen":"Solis-Cohen dates","s:penrose":"Penrose","d:penrose":"Penrose dates","s:jh-brown":"J.H. Brown","d:jh-brown":"J.H. Brown dates","s:cooke":"Cooke","d:cooke":"Cooke dates","s:tilden":"Tilden","d:tilden":"Tilden dates","s:ad-prima-overbrook":"Ad Prima Overbrook","d:ad-prima-overbrook":"Ad Prima Overbrook dates","s:wissahickon-charter-awbury":"Wissahickon Charter (Awbury)","d:wissahickon-charter-awbury":"Wissahickon Charter (Awbury) dates","s:powel":"Powel","d:powel":"Powel dates","s:wissahickon-charter-fernhill":"Wissahickon Charter (Fernhill)","d:wissahickon-charter-fernhill":"Wissahickon Charter (Fernhill) dates","s:pollock":"Pollock","d:pollock":"Pollock dates"}', true);
$SCHOOLS = json_decode('{"nebinger":"Nebinger","meredith":"Meredith","coppin":"Coppin","vare-washington":"Vare-Washington","stanton":"Stanton","mccall":"McCall","kirkbride":"Kirkbride","southwark":"Southwark","columbus-charter":"Columbus Charter","marian-anderson":"Marian Anderson","lingelbach":"Lingelbach","houston":"Houston","childs":"Childs","bache-martin":"Bache-Martin","independence-charter":"Independence Charter","greenfield":"Greenfield","jenks":"J.S. Jenks","byers":"Russell Byers","cook-wissahickon":"Cook-Wissahickon","morris":"Robert Morris","henry":"C.W. Henry","mastery-thomas":"Mastery Thomas","emlen":"Emlen","wright":"Wright","jb-kelly":"J.B. Kelly","edmonds":"Edmonds","willard":"Willard","lea":"Lea","rhoads":"Rhoads","juniata-park":"Juniata Park","greenberg":"Greenberg","fell":"Fell","locke":"Locke","richmond":"Richmond","stephen-girard":"Stephen Girard","mifflin":"Mifflin","dunbar":"Dunbar","cayuga":"Cayuga","bayard-taylor":"Bayard Taylor","moffet":"Moffet","anne-frank":"Anne Frank","kelley":"Kelley","penn-alexander":"Penn Alexander","gideon":"Gideon","blaine":"Blaine","hopkinson":"Hopkinson","steel":"Steel","ad-prima":"Ad Prima","conwell":"Conwell","mya":"MYA","martha-washington":"Martha Washington","adaire":"Adaire","community-academy":"Community Academy","mastery-prep":"Mastery Prep","gamp":"GAMP","esperanza-elementary":"Esperanza Elementary","hackett":"Hackett","mastery-cleveland":"Mastery Cleveland","mcdaniel":"McDaniel","blankenburg":"Blankenburg","gla-southwest":"GLA Southwest","hamilton":"Hamilton","mastery-harrity":"Mastery Harrity","ethel-allen":"Ethel Allen","mastery-wister":"Mastery Wister","heston":"Heston","mcmichael":"McMichael","northwood":"Northwood","comegys":"Comegys","mastery-clymer":"Mastery Clymer","olney":"Olney Elementary","catharine":"Catharine","mcclure":"McClure","belmont-academy":"Belmont Academy","belmont-charter":"Belmont Charter","bluford":"Bluford","bryant":"Bryant","add-b-anderson":"Add B. Anderson","rhodes":"Rhodes","duckrey":"Duckrey","potter-thomas":"Potter-Thomas","mastery-mann":"Mastery Mann","mastery-smedley":"Mastery Smedley","dobson":"Dobson","shawmont":"Shawmont","fitzpatrick":"Fitzpatrick","dick":"William Dick","as-jenks":"A.S. Jenks","bregy":"Bregy","peirce":"Peirce","welsh":"Welsh","oec":"OEC","pennell":"Pennell","prince-hall":"Prince Hall","lamberton":"Lamberton","ellwood":"Ellwood","hartranft":"Hartranft","barry":"Barry","sheppard":"Sheppard","ludlow":"Ludlow","green-woods":"Green Woods","morton":"Morton","new-foundations":"New Foundations","ben-franklin":"Ben Franklin","carnell":"Carnell","sullivan":"Sullivan","farrell":"Farrell","forrest":"Forrest","webster":"Webster","key":"Key","hostos":"Hostos","gompers":"Gompers","tacony":"Tacony Academy","mayfair":"Mayfair","solis-cohen":"Solis-Cohen","penrose":"Penrose","jh-brown":"J.H. Brown","cooke":"Cooke","tilden":"Tilden","ad-prima-overbrook":"Ad Prima Overbrook","wissahickon-charter-awbury":"Wissahickon Charter (Awbury)","powel":"Powel","wissahickon-charter-fernhill":"Wissahickon Charter (Fernhill)","pollock":"Pollock"}', true);
$SCHOOL_ROWS = json_decode('{"nebinger":{"n":"Nebinger","a":"","r":0,"l":["imagine-that-philly","nebinger-clubs","girls-on-the-run","nebinger-arts-partners","zhang-sah","shot-tower-rec","philly-inmovement","settlement-kaleidoscope-plus","philly-art-center-qv","old-pine","butchers-sew-shop","mister-johns-music","coco-academy","queen-and-rook","beehive-at-bok","dandelion-after-school","movemakers","hawthorne-cultural-center","starr-garden-rec","palumbo-rec","mighty-writers-el-futuro","free-library-leap","fleisher-art-memorial","skilladelphia","ycca","musicologie-center-city"]},"meredith":{"n":"Meredith","a":"","r":0,"l":["meredith-clubs","zhang-sah","shot-tower-rec","philly-inmovement","settlement-kaleidoscope-plus","philly-art-center-qv","old-pine","butchers-sew-shop","mister-johns-music","coco-academy","queen-and-rook","everland-homework-club","movemakers","starr-garden-rec","palumbo-rec","mighty-writers-el-futuro","free-library-leap","fleisher-art-memorial","skilladelphia","ycca","musicologie-center-city"]},"coppin":{"n":"Coppin","a":"","r":0,"l":["imagine-that-philly","coppin-clubs","zhang-sah","capitolo-playground","philly-inmovement","philly-art-center-qv","butchers-sew-shop","mister-johns-music","coco-academy","beehive-at-bok","dandelion-after-school","code-ninjas-south-philly","brilliant-minds","early-childhood-environment","principal-academy","little-shepherds","kids-on-12th","columbus-square-rec","hawthorne-cultural-center","mighty-writers-el-futuro","fleisher-art-memorial","sawubona-creativity-project","east-passyunk-rec","musicologie-center-city"]},"vare-washington":{"n":"Vare-Washington","a":"","r":0,"l":["zhang-sah","shot-tower-rec","philly-inmovement","settlement-kaleidoscope-plus","philly-art-center-qv","old-pine","mister-johns-music","coco-academy","queen-and-rook","beehive-at-bok","dandelion-after-school","code-ninjas-south-philly","mighty-writers-el-futuro","free-library-leap","fleisher-art-memorial","makom-community","vare-washington-edey","vare-washington-clubs","rock-school-for-dance","action-karate-south-philly","ycca","musicologie-center-city"]},"stanton":{"n":"Stanton","a":"2026-10-25","r":0,"l":["chew-playground","marian-anderson-rec","mister-johns-music","coco-academy","beehive-at-bok","makom-community","sunrise-stanton","stanton-clubs","christian-street-ymca","musicologie-center-city"]},"mccall":{"n":"McCall","a":"","r":0,"l":["girls-on-the-run","zhang-sah","philly-inmovement","settlement-kaleidoscope-plus","philly-art-center-qv","old-pine","butchers-sew-shop","mister-johns-music","music-theatre-philly","coco-academy","queen-and-rook","movemakers","kids-on-12th","starr-garden-rec","fleisher-art-memorial","sunrise-mccall","mccall-clubs","philadelphia-dance-academy","skilladelphia","musicologie-center-city"]},"kirkbride":{"n":"Kirkbride","a":"2026-10-10","r":0,"l":["girls-on-the-run","philly-inmovement","beehive-at-bok","dandelion-after-school","columbus-square-rec","mighty-writers-el-futuro","free-library-leap","fleisher-art-memorial","sunrise-kirkbride","kirkbride-clubs","action-karate-south-philly"]},"southwark":{"n":"Southwark","a":"2026-10-10","r":0,"l":["philly-inmovement","philly-art-center-qv","butchers-sew-shop","beehive-at-bok","dandelion-after-school","sunrise-southwark","southwark-clubs","east-passyunk-rec","action-karate-south-philly"]},"columbus-charter":{"n":"Columbus Charter","a":"2026-10-10","r":0,"l":["zhang-sah","butchers-sew-shop","mister-johns-music","coco-academy","columbus-square-rec","hawthorne-cultural-center","starr-garden-rec","palumbo-rec","mighty-writers-el-futuro","free-library-leap","musicologie-center-city"]},"marian-anderson":{"n":"Marian Anderson","a":"2026-11-05","r":0,"l":["girls-on-the-run","chew-playground","wharton-square-playground","marian-anderson-rec","markward-playground","mister-johns-music","coco-academy","beehive-at-bok","movemakers","makom-community","zazz-dance","yous-fitfulness","marian-anderson-clubs","christian-street-ymca","musicologie-center-city"]},"lingelbach":{"n":"Lingelbach","a":"2026-11-05","r":0,"l":["zhang-sah-mt-airy","rumph-rec","philadelphia-school-of-circus-arts","philly-art-center-mt-airy"]},"houston":{"n":"Houston","a":"2026-11-08","r":0,"l":["zhang-sah-mt-airy","jordan-family-learning-center","mount-airy-playground","philadelphia-school-of-circus-arts","philly-art-center-mt-airy","uykq-after-care","allens-lane-art-center"]},"childs":{"n":"Childs","a":"2026-11-07","r":0,"l":["chew-playground","wharton-square-playground","disilvestro-playground","marian-anderson-rec","capitolo-playground","columbus-square-rec","hawthorne-cultural-center","makom-community","childs-edey","childs-clubs","musicologie-center-city"]},"bache-martin":{"n":"Bache-Martin","a":"2026-11-07","r":0,"l":["girls-on-the-run","soccer-shots-bache-martin","fairmount-mountain-bike-team","beat-the-streets-wrestling","philadelphia-city-rowing","francisville-rec","clemente-playground","bache-martin-clubs","philly-art-center-fairmount"]},"independence-charter":{"n":"Independence Charter","a":"2026-11-10","r":0,"l":["zhang-sah","marian-anderson-rec","philly-inmovement","philly-art-center-qv","mister-johns-music","coco-academy","beehive-at-bok","movemakers","kids-on-12th","makom-community","zazz-dance","ics-21st-century","christian-street-ymca","philly-art-center-fairmount","musicologie-center-city"]},"greenfield":{"n":"Greenfield","a":"2026-11-10","r":0,"l":["markward-playground","beehive-at-bok","movemakers","kids-on-12th","makom-community","koresh-school-of-dance","zazz-dance","beacon-center","evolve-dance","martial-posture","yous-fitfulness","greenfield-clubs","philly-art-center-fairmount","musicologie-center-city"]},"jenks":{"n":"J.S. Jenks","a":"2026-11-15","r":0,"l":["zhang-sah-mt-airy","philly-art-center-mt-airy","water-tower-rec"]},"byers":{"n":"Russell Byers","a":"2026-11-15","r":0,"l":["kids-on-12th","zazz-dance","evolve-dance","byers-after-school"]},"cook-wissahickon":{"n":"Cook-Wissahickon","a":"2026-11-15","r":0,"l":["zhang-sah-mt-airy","uykq-after-care"]},"morris":{"n":"Robert Morris","a":"2026-11-15","r":0,"l":["cpa-robert-morris","morris-clubs","beyond-basic-learning-academy"]},"henry":{"n":"C.W. Henry","a":"2026-11-15","r":0,"l":["zhang-sah-mt-airy","philly-art-center-mt-airy","uykq-after-care","allens-lane-art-center"]},"mastery-thomas":{"n":"Mastery Thomas","a":"2026-11-15","r":0,"l":["mastermindz-thomas","safehaven-thomas"]},"emlen":{"n":"Emlen","a":"2026-11-15","r":0,"l":["bgc-emlen","emlen-clubs"]},"wright":{"n":"Wright","a":"2026-11-15","r":0,"l":["legacy-champions-on-the-rise","sbnp-wright","mander-playground","gathers-rec","beyond-basic-learning-academy"]},"jb-kelly":{"n":"J.B. Kelly","a":"2026-11-15","r":0,"l":["uykq-after-care","zhang-sah-school-based","happy-hollow-playground"]},"edmonds":{"n":"Edmonds","a":"2026-11-15","r":0,"l":["iac-edmonds","ymwic-edmonds"]},"willard":{"n":"Willard","a":"2026-11-15","r":0,"l":["ela-willard","wes-willard"]},"lea":{"n":"Lea","a":"2026-11-15","r":0,"l":["parent-infant-center","made-institute-after-school","uacs-lea"]},"rhoads":{"n":"Rhoads","a":"2026-11-15","r":0,"l":["safe-haven-rhoads","rebel-tumblers-rhoads","ace-rhoads"]},"juniata-park":{"n":"Juniata Park","a":"2026-11-15","r":0,"l":["ymca-juniata-park","asas-juniata-park"]},"greenberg":{"n":"Greenberg","a":"2026-11-15","r":0,"l":["bgc-greenberg","philly-kidz-greenberg","pennypack-environmental-center"]},"fell":{"n":"Fell","a":"2026-11-15","r":0,"l":["girls-on-the-run","gpca-fell","fell-partners"]},"locke":{"n":"Locke","a":"2026-11-15","r":0,"l":["girls-on-the-run","ace-locke","lee-cultural-center"]},"richmond":{"n":"Richmond","a":"2026-11-15","r":0,"l":["girls-on-the-run","ela-richmond","cohocksink-rec"]},"stephen-girard":{"n":"Stephen Girard","a":"2026-11-15","r":0,"l":["girls-on-the-run","disilvestro-playground","bgc-stephen-girard","cpa-south-bgc","girard-partners"]},"mifflin":{"n":"Mifflin","a":"2026-11-15","r":0,"l":["girls-on-the-run","bgc-mifflin","pyb-mifflin"]},"dunbar":{"n":"Dunbar","a":"2026-11-15","r":0,"l":["girls-on-the-run","ymca-dunbar","dendy-rec"]},"cayuga":{"n":"Cayuga","a":"2026-11-15","r":0,"l":["girls-on-the-run","catholic-charities-cayuga","hunting-park-rec"]},"bayard-taylor":{"n":"Bayard Taylor","a":"2026-11-15","r":0,"l":["girls-on-the-run","bgc-bayard-taylor","bayard-taylor-partners"]},"moffet":{"n":"Moffet","a":"2026-11-15","r":0,"l":["girls-on-the-run","xiente-moffet","al-bustan-moffet","towey-playground","playarts-afterschool"]},"anne-frank":{"n":"Anne Frank","a":"2026-11-15","r":0,"l":["girls-on-the-run","philly-kidz-anne-frank"]},"kelley":{"n":"Kelley","a":"2026-11-21","r":0,"l":["ymca-kelley","kelley-clubs","beyond-basic-learning-academy"]},"penn-alexander":{"n":"Penn Alexander","a":"2026-11-21","r":0,"l":["parent-infant-center","made-institute-after-school","penn-alexander-clubs"]},"gideon":{"n":"Gideon","a":"2026-11-21","r":0,"l":["mander-playground","gathers-rec","ymca-gideon","gideon-clubs","beyond-basic-learning-academy"]},"blaine":{"n":"Blaine","a":"2026-11-21","r":0,"l":["mander-playground","gathers-rec","ymca-blaine","blaine-clubs","beyond-basic-learning-academy"]},"hopkinson":{"n":"Hopkinson","a":"2026-11-21","r":0,"l":["ymca-hopkinson","hopkinson-clubs"]},"steel":{"n":"Steel","a":"2026-11-21","r":0,"l":["girls-on-the-run","gpca-steel","steel-clubs"]},"ad-prima":{"n":"Ad Prima","a":"2026-11-21","r":0,"l":["girls-on-the-run","ad-prima-clubs"]},"conwell":{"n":"Conwell","a":"2026-11-21","r":0,"l":["pyn-conwell","lets-dance-conwell","conwell-clubs"]},"mya":{"n":"MYA","a":"2026-11-21","r":0,"l":["lee-cultural-center","ecs-mya","auni-cooking-club","mya-clubs"]},"martha-washington":{"n":"Martha Washington","a":"2026-11-21","r":0,"l":["lee-cultural-center","ace-martha-washington","martha-washington-clubs"]},"adaire":{"n":"Adaire","a":"2026-11-21","r":0,"l":["girls-on-the-run","towey-playground","playarts-afterschool","fishtown-rec","shissler-rec","stem-prep","adaire-clubs"]},"community-academy":{"n":"Community Academy","a":"2026-11-21","r":0,"l":["girls-on-the-run","community-academy-clubs"]},"mastery-prep":{"n":"Mastery Prep","a":"2026-11-21","r":0,"l":["change-4-a-dollar-mastery-prep","mastery-prep-clubs"]},"gamp":{"n":"GAMP","a":"2026-11-21","r":0,"l":["girls-on-the-run","gamp-clubs"]},"esperanza-elementary":{"n":"Esperanza Elementary","a":"2026-11-21","r":0,"l":["aspira-acap-esperanza","esperanza-elementary-clubs"]},"hackett":{"n":"Hackett","a":"2026-11-21","r":0,"l":["towey-playground","playarts-afterschool","shissler-rec","hackett-clubs","hackett-partners"]},"mastery-cleveland":{"n":"Mastery Cleveland","a":"2026-11-21","r":0,"l":["baywaycares-mastery-cleveland","mastery-cleveland-clubs"]},"mcdaniel":{"n":"McDaniel","a":"2026-11-21","r":0,"l":["wharton-square-playground","asas-mcdaniel","brooklyn-robot-foundry-mcdaniel"]},"blankenburg":{"n":"Blankenburg","a":"2026-11-21","r":0,"l":["sunrise-blankenburg","blankenburg-clubs"]},"gla-southwest":{"n":"GLA Southwest","a":"2026-11-21","r":0,"l":["girls-on-the-run","gla-southwest-clubs"]},"hamilton":{"n":"Hamilton","a":"2026-11-21","r":0,"l":["uacs-hamilton","hamilton-clubs","christy-rec"]},"mastery-harrity":{"n":"Mastery Harrity","a":"2026-11-21","r":0,"l":["christy-rec","baywaycares-mastery-harrity","mastery-harrity-clubs"]},"ethel-allen":{"n":"Ethel Allen","a":"2026-11-21","r":0,"l":["right-at-school-ethel-allen","ethel-allen-clubs"]},"mastery-wister":{"n":"Mastery Wister","a":"2026-11-21","r":0,"l":["joshuas-academy-mastery-wister","mastery-wister-clubs"]},"heston":{"n":"Heston","a":"2026-11-21","r":0,"l":["girls-inc-heston","heston-clubs"]},"mcmichael":{"n":"McMichael","a":"2026-11-21","r":0,"l":["sunrise-mcmichael","mcmichael-clubs","squashsmarts","miles-mack-playground"]},"northwood":{"n":"Northwood","a":"2026-11-21","r":0,"l":["cora-northwood","northwood-clubs","baywaycares-northwood"]},"comegys":{"n":"Comegys","a":"2026-11-21","r":0,"l":["uacs-comegys","comegys-clubs"]},"mastery-clymer":{"n":"Mastery Clymer","a":"2026-11-21","r":0,"l":["baywaycares-mastery-clymer","mastery-clymer-clubs"]},"olney":{"n":"Olney Elementary","a":"2026-11-21","r":0,"l":["dance-exchange-olney","harlem-lacrosse-olney","cora-olney","ziehler-playground"]},"catharine":{"n":"Catharine","a":"2026-11-22","r":0,"l":["zhang-sah-school-based","catharine-clubs","mccreesh-playground"]},"mcclure":{"n":"McClure","a":"2026-11-22","r":0,"l":["hunting-park-rec","legacy-mcclure","mcclure-clubs"]},"belmont-academy":{"n":"Belmont Academy","a":"2026-11-22","r":0,"l":["belmont-academy-ost","greener-partners-belmont-academy"]},"belmont-charter":{"n":"Belmont Charter","a":"2026-12-04","r":0,"l":["beat-the-streets-wrestling","lee-cultural-center","miles-mack-playground","belmont-charter-ost"]},"bluford":{"n":"Bluford","a":"2026-11-22","r":0,"l":["sunrise-bluford","bluford-clubs"]},"bryant":{"n":"Bryant","a":"2026-11-22","r":0,"l":["christy-rec","sunrise-bryant","bryant-clubs"]},"add-b-anderson":{"n":"Add B. Anderson","a":"2026-11-23","r":0,"l":["christy-rec","ecs-add-b-anderson","add-b-anderson-clubs"]},"rhodes":{"n":"Rhodes","a":"2026-11-23","r":0,"l":["ymca-rhodes","rhodes-clubs","shuler-playground"]},"duckrey":{"n":"Duckrey","a":"2026-11-23","r":0,"l":["ymca-duckrey","duckrey-clubs","winchester-playground"]},"potter-thomas":{"n":"Potter-Thomas","a":"2026-11-23","r":0,"l":["ymca-potter-thomas","potter-thomas-clubs"]},"mastery-mann":{"n":"Mastery Mann","a":"2026-11-23","r":0,"l":["mastermindz-mastery-mann","mastery-mann-clubs"]},"mastery-smedley":{"n":"Mastery Smedley","a":"2026-12-04","r":0,"l":["mastermindz-mastery-smedley","mastery-smedley-clubs","gambrel-playground"]},"dobson":{"n":"Dobson","a":"2026-11-24","r":0,"l":["north-light-kidzone","dobson-clubs"]},"shawmont":{"n":"Shawmont","a":"2026-11-24","r":0,"l":["roxy-after-school","shawmont-clubs"]},"fitzpatrick":{"n":"Fitzpatrick","a":"2026-11-24","r":0,"l":["ymca-base-fitzpatrick","pyn-fitzpatrick","fitzpatrick-clubs"]},"dick":{"n":"William Dick","a":"2026-11-24","r":0,"l":["launch-philly-dick","dick-partners","cyba-basketball","beyond-basic-learning-academy"]},"as-jenks":{"n":"A.S. Jenks","a":"2026-11-24","r":0,"l":["beehive-at-bok","as-jenks-clubs"]},"bregy":{"n":"Bregy","a":"2026-11-25","r":0,"l":["sunrise-bregy","bregy-clubs"]},"peirce":{"n":"Peirce","a":"2026-11-25","r":0,"l":["shuler-playground","launch-philly-peirce","peirce-clubs"]},"welsh":{"n":"Welsh","a":"2026-11-25","r":0,"l":["methodist-services-welsh","welsh-partners"]},"oec":{"n":"OEC","a":"2026-11-26","r":0,"l":["legacy-oec","oec-clubs"]},"pennell":{"n":"Pennell","a":"2026-11-26","r":0,"l":["legacy-pennell","pennell-clubs"]},"prince-hall":{"n":"Prince Hall","a":"2026-11-26","r":0,"l":["right-at-school-prince-hall","prince-hall-clubs"]},"lamberton":{"n":"Lamberton","a":"2026-11-26","r":0,"l":["mural-arts-lamberton","lamberton-clubs"]},"ellwood":{"n":"Ellwood","a":"2026-11-26","r":0,"l":["yalc-ellwood","ellwood-clubs"]},"hartranft":{"n":"Hartranft","a":"2026-11-25","r":0,"l":["ymca-hartranft","hartranft-clubs"]},"barry":{"n":"Barry","a":"2026-11-25","r":0,"l":["sunrise-barry","barry-clubs"]},"sheppard":{"n":"Sheppard","a":"2026-12-01","r":0,"l":["ymca-sheppard","sheppard-clubs"]},"ludlow":{"n":"Ludlow","a":"2026-12-01","r":0,"l":["dendy-rec","bgc-ludlow","ludlow-clubs"]},"green-woods":{"n":"Green Woods","a":"2026-11-30","r":0,"l":["roxy-after-school","green-woods-clubs"]},"morton":{"n":"Morton","a":"2026-11-28","r":0,"l":["sunrise-morton","morton-clubs"]},"new-foundations":{"n":"New Foundations","a":"2026-11-29","r":0,"l":["new-foundations-paw-pals","new-foundations-clubs"]},"ben-franklin":{"n":"Ben Franklin","a":"2026-11-27","r":0,"l":["girls-on-the-run","bgc-ben-franklin","ben-franklin-clubs"]},"carnell":{"n":"Carnell","a":"2026-11-27","r":0,"l":["free-library-leap","occcda-carnell","yalc-carnell","tarken-rec","carnell-clubs"]},"sullivan":{"n":"Sullivan","a":"2026-11-27","r":0,"l":["bgc-sullivan","carmella-playground","gambrel-playground","sullivan-clubs"]},"farrell":{"n":"Farrell","a":"2026-11-27","r":0,"l":["methodist-services-farrell","al-bustan-farrell","farrell-clubs"]},"forrest":{"n":"Forrest","a":"2026-11-27","r":0,"l":["girls-on-the-run","bgc-forrest","russo-park","forrest-clubs"]},"webster":{"n":"Webster","a":"2026-12-01","r":0,"l":["ela-webster","webster-clubs"]},"key":{"n":"Key","a":"2026-12-01","r":0,"l":["girls-on-the-run","sunrise-key","action-karate-south-philly"]},"hostos":{"n":"Hostos","a":"2026-12-01","r":0,"l":["aspira-hostos","hostos-clubs"]},"gompers":{"n":"Gompers","a":"2026-12-04","r":0,"l":["girls-on-the-run","methodist-services-gompers"]},"tacony":{"n":"Tacony Academy","a":"2026-12-04","r":0,"l":["girls-on-the-run","tacony-clubs"]},"mayfair":{"n":"Mayfair","a":"2026-12-04","r":0,"l":["girls-on-the-run","catholic-charities-mayfair"]},"solis-cohen":{"n":"Solis-Cohen","a":"2026-12-05","r":0,"l":["girls-on-the-run","bgc-solis-cohen"]},"penrose":{"n":"Penrose","a":"2026-12-05","r":0,"l":["girls-on-the-run","penrose-clubs"]},"jh-brown":{"n":"J.H. Brown","a":"2026-12-05","r":0,"l":["cora-jh-brown","jh-brown-clubs"]},"cooke":{"n":"Cooke","a":"2026-12-06","r":0,"l":["iac-cooke","pyn-cooke"]},"tilden":{"n":"Tilden","a":"2026-12-06","r":0,"l":["pal-tilden","tilden-clubs"]},"ad-prima-overbrook":{"n":"Ad Prima Overbrook","a":"2026-12-06","r":0,"l":["girls-on-the-run","ad-prima-overbrook-clubs"]},"wissahickon-charter-awbury":{"n":"Wissahickon Charter (Awbury)","a":"2026-12-13","r":0,"l":["wcs-after-school","wcs-sports-clubs"]},"powel":{"n":"Powel","a":"2026-12-16","r":0,"l":["parent-infant-center","sunrise-powel"]},"wissahickon-charter-fernhill":{"n":"Wissahickon Charter (Fernhill)","a":"2026-12-16","r":0,"l":["wcs-after-school","wcs-sports-clubs"]},"pollock":{"n":"Pollock","a":"2026-12-23","r":0,"l":["yalc-pollock","pollock-clubs"]}}', true);
$EDIT_ADMINS = json_decode('["owner@example.com"]', true);
$EDIT_TEAM = json_decode('{"offered":["wording","emails","numbers","listings","decide"],"presets":{"marketing":{"name":"Marketing","can":["wording","numbers","listings"]},"creative":{"name":"Creative","can":["wording","emails"]},"editor":{"name":"Editor","can":["wording","emails","numbers","decide"]}},"pages":[["edit/home/","Admin home",[]],["edit/needs/","Needs you",["decide","publish","mail"]],["edit/stats/","Site numbers",["numbers"]],["edit/stats/schools/","By school",["numbers"]],["edit/switches/","Switches",[]],["edit/listings/","Listings",["listings"]],["edit/claims/","Claims",["listings"]],["edit/premium/","Premium listings",["listings"]],["edit/updates/","Updates to approve",["listings"]],["edit/requests/","Families asking",["listings"]],["edit/queue/","The queue",["decide"]],["edit/autopilot/","What the autopilot merged",["decide","publish"]],["edit/closures/","School closings",["decide","publish"]],["edit/actions/","Who did what",["publish"]],["edit/","Edit the site’s wording",["wording"]],["edit/emails/","The site’s emails",["emails"]],["edit/sent/","Emails out",["emails"]],["edit/people/","People",null]],"limit":25}', true);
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
function gh_real($method, $path, $body = null) {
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

// On a staging copy (step S1), a call to GitHub that would write anything goes to the outbox (pas_staging_github()).
function gh($method, $path, $body = null) { return pas_staging_github($method, $path, $body, 'gh_real'); }


// The API's own functions read the database through db(): here, the same file by the admin pages' way in.
function db() { return edit_db(); }
function q(string $sql, array $args = array()): PDOStatement { $st = db()->prepare($sql); $st->execute($args); return $st; }
function val(string $sql, array $args = array()) { $v = q($sql, $args)->fetchColumn(); return $v === false ? null : $v; }
function today_ny(): string { return (new DateTime('now', new DateTimeZone('America/New_York')))->format('Y-m-d'); }
function days_from(int $n): DateTime { return (new DateTime('now', new DateTimeZone('America/New_York')))->modify('-' . ($n - 1) . ' days')->setTime(0, 0); }
function families_active(): int {
  $from = days_from(30);
  return (int) val("SELECT COUNT(DISTINCT COALESCE(NULLIF(u.home, 0), u.id)) FROM users u WHERE u.planned >= ? OR (u.origin != 'managers' AND NOT EXISTS (SELECT 1 FROM claims c WHERE c.user_id = u.id AND c.status != 'declined') AND EXISTS (SELECT 1 FROM follows f WHERE f.user_id = u.id AND f.created >= ?))", array($from->format('Y-m-d'), $from->getTimestamp()));
}
function school_numbers(): array {
  $out = array();
  $put = function (string $k, string $sql, array $args = array()) use (&$out) {
    foreach (q($sql, $args) as $r) { $s = (string) $r['s']; if (!isset($out[$s])) $out[$s] = array('saved' => 0, 'planned' => 0, 'follows' => 0); $out[$s][$k] = (int) $r['n']; }
  };
  $put('saved', "SELECT school AS s, COUNT(*) AS n FROM users WHERE school != '' GROUP BY school");
  $put('planned', "SELECT a.school AS s, COUNT(DISTINCT COALESCE(NULLIF(a.home, 0), a.id)) AS n FROM users a WHERE a.school != '' AND COALESCE(NULLIF(a.home, 0), a.id) IN (SELECT COALESCE(NULLIF(b.home, 0), b.id) FROM users b WHERE b.planned >= ?) GROUP BY a.school", array(days_from(30)->format('Y-m-d')));
  $put('follows', "SELECT substr(k, 3) AS s, COUNT(DISTINCT user_id) AS n FROM follows WHERE live = 1 AND (k LIKE 's:%' OR k LIKE 'w:%') GROUP BY substr(k, 3)");
  return $out;
}
edit_open(array('numbers'), '../../home/');
function sc($v) { return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8'); }
function sn($n) { return $n ? number_format($n) : '<span class="nil">0</span>'; }

// ---------- the ladder ----------
// A school climbs one step at a time, and stands on the last one it reached with none missed below it. What each step
// asks for: accounts that have saved the school, captains, claimed listings that serve it, and reviews between its
// programs. 'captains' is null while the site has none to count (they come with step P9c): that step is passed over,
// so it holds nobody back and nobody is said to have reached it.
const LADDER = array(2 => array('saved', 10), 3 => array('captains', 1), 4 => array('claimed', 1), 5 => array('reviews', 3));
// array(the step a school stands on, the next step it has to climb or 0, how many more that takes)
function school_ladder(array $r) {
  $at = 1;
  foreach (LADDER as $step => $need) {
    $have = $r[$need[0]];
    if ($have === null) continue;
    if ($have < $need[1]) return array($at, $step, $need[1] - $have);
    $at = $step;
  }
  return array($at, 0, 0);
}
function ladder_next($step, $n) {
  if ($step === 2) return $n . ' more ' . ($n === 1 ? 'account' : 'accounts');
  if ($step === 3) return 'a captain';
  if ($step === 4) return 'a claimed listing';
  if ($step === 5) return $n . ' more ' . ($n === 1 ? 'review' : 'reviews');
  return 'Top of the ladder';
}

// ---------- the counts ----------
// A question the database can't answer yet (no database, or one from before these columns) counts as zero.
$try = function ($fn, $none) { if (edit_db() === null) return $none; try { return $fn(); } catch (Throwable $e) { return $none; } };
$active = $try(function () { return families_active(); }, 0);
$by = $try(function () { return school_numbers(); }, array());
$claimed = $try(function () { $o = array(); foreach (q("SELECT DISTINCT listing FROM claims WHERE status = 'ok'") as $c) $o[(string) $c['listing']] = true; return $o; }, array());
$since = $try(function () { return (string) val("SELECT v FROM meta WHERE k = 'numbers_since'"); }, '');   // the day the site began to keep these
$firstDay = min(array_filter(array_column($SCHOOL_ROWS, 'a')) ?: array(''));   // the first schools went up before the day began to be kept
$rows = array(); $steps = array(1 => 0, 2 => 0, 4 => 0, 5 => 0);
foreach ($SCHOOL_ROWS as $id => $x) {
  $c = isset($by[$id]) ? $by[$id] : array('saved' => 0, 'planned' => 0, 'follows' => 0);
  $n = 0; foreach ($x['l'] as $pid) if (isset($claimed['p:' . $pid])) $n++;
  $r = array('id' => $id, 'name' => $x['n'], 'added' => $x['a'], 'serve' => count($x['l']), 'claimed' => $n, 'reviews' => $x['r'], 'captains' => null) + $c;
  $r['at'] = school_ladder($r); $steps[$r['at'][0]]++;
  $rows[] = $r;
}
// The schools furthest up first, then by how many have saved them, then A to Z.
usort($rows, function ($a, $b) { return $b['at'][0] <=> $a['at'][0] ?: $b['saved'] <=> $a['saved'] ?: strcasecmp($a['name'], $b['name']); });

// ---------- where new accounts came from ----------
$SOURCES = array('captain' => 'A captain’s link', 'school' => 'A school’s own page or newsletter', 'provider' => 'A program’s link', 'flyer' => 'A flyer', 'social' => 'A social post', 'group' => 'A class chat or parent group', 'press' => 'A news story', 'email' => 'One of our emails', 'paid' => 'An ad', 'direct' => 'Direct, or a link with no tag');
$t7 = days_from(7)->getTimestamp(); $t30 = days_from(30)->getTimestamp();
$came = array(); $sum = array(0, 0, 0);
foreach ($try(function () use ($t7, $t30) { return q("SELECT source, SUM(created >= ?) AS w, SUM(created >= ?) AS m, COUNT(*) AS n FROM users WHERE source != '' GROUP BY source", array($t7, $t30))->fetchAll(PDO::FETCH_ASSOC); }, array()) as $r) {
  $came[(string) $r['source']] = array((int) $r['w'], (int) $r['m'], (int) $r['n']);
  foreach ($came[(string) $r['source']] as $i => $v) $sum[$i] += $v;
}
$bySchoolLink = array();
foreach ($try(function () use ($t30) { return q("SELECT source_school AS s, COUNT(*) AS n FROM users WHERE source_school != '' AND created >= ? GROUP BY source_school ORDER BY n DESC, s", array($t30))->fetchAll(PDO::FETCH_ASSOC); }, array()) as $r) if (isset($SCHOOLS[$r['s']])) $bySchoolLink[] = $SCHOOLS[$r['s']] . ' (' . number_format((int) $r['n']) . ')';
$day = function ($iso) { $d = DateTime::createFromFormat('!Y-m-d', (string) $iso, new DateTimeZone('UTC')); return $d ? $d->format('M j, Y') : ''; };
?>
<?php
// The side menu's groups (TEAM_GROUPS in build.mjs): each heading, and its pages as array(address, name).
function admin_groups() {
  return json_decode('[["",[["edit/home/","Admin home"]]],["To do",[["edit/needs/","Needs you"],["edit/claims/","Claims"],["edit/updates/","Updates to approve"],["edit/queue/","The queue"]]],["Listings",[["edit/listings/","Listings"],["edit/premium/","Premium listings"],["edit/requests/","Families asking"]]],["Words and emails",[["edit/","Edit the site’s wording"],["edit/emails/","The site’s emails"],["edit/sent/","Emails out"]]],["Numbers",[["edit/stats/","Site numbers"],["edit/stats/schools/","By school"]]],["Running the site",[["edit/autopilot/","What the autopilot merged"],["edit/closures/","School closings"],["edit/switches/","Switches"],["edit/actions/","Who did what"]]],["People",[["edit/people/","People"]]]]', true);
}
// What the side menu shows beside a page's name, and the admin home on that page's card: one count for each page that
// has one, worked out once a request, only for the pages this person opens. 'n' is the number beside the name ('' for
// none), 'say' the card's line, 'wait' whether it is something waiting. Only counts this server keeps: one that needs
// GitHub (what waits on Needs you) is the admin home's alone, so the frame never waits on another service. Counts,
// never who.
function admin_counts() {
  static $out = null;
  if ($out !== null) return $out;
  $out = array();
  $open = array(); foreach (edit_pages() as $p) $open[$p[0]] = true;
  $db = edit_db();
  $num = function ($sql) use ($db) { if ($db === null) return 0; try { return (int) $db->query($sql)->fetchColumn(); } catch (Exception $e) { return 0; } };
  $put = function ($to, $n, $say, $wait) use (&$out) { $out[$to] = array('n' => $n, 'say' => $say, 'wait' => $wait); };
  if (isset($open['edit/stats/'])) { $n = $num('SELECT COUNT(*) FROM users'); $put('edit/stats/', number_format($n), number_format($n) . ' ' . ($n === 1 ? 'account' : 'accounts') . '.', false); }
  // the switches as this build turned them, the same as the switches page and the admin home's list
  if (isset($open['edit/switches/'])) $put('edit/switches/', '18 of 18', '18 of 18 on.', false);
  // how many listings are claimed, of all of them (step A3), the hidden test ones left out of both
  if (isset($open['edit/listings/'])) { $n = $num("SELECT COUNT(DISTINCT listing) FROM claims WHERE status = 'ok' AND listing NOT IN ('p:test-listing-premium', 'p:test-listing-free')"); $put('edit/listings/', (string) $n, $n . ' of 451 claimed.', false); }
  // listings with premium on now (a row past its end, or unpaid for a week, no longer counts)
  if (isset($open['edit/premium/'])) { $n = $num('SELECT COUNT(*) FROM premium WHERE (ends = 0 OR ends > ' . time() . ') AND (unpaid = 0 OR unpaid > ' . (time() - 7 * 86400) . ')'); $put('edit/premium/', (string) $n, $n . ' ' . ($n === 1 ? 'listing has' : 'listings have') . ' premium on.', false); }
  // what managers sent that waits on Updates to approve: proposed changes, photos and logos, and words, lines and pins
  if (isset($open['edit/updates/'])) { $n = $num("SELECT (SELECT COUNT(*) FROM edits WHERE status = 'new') + (SELECT COUNT(*) FROM photos p JOIN claims c ON c.id = p.claim_id WHERE p.status = 'new' AND c.status = 'ok') + (SELECT COUNT(*) FROM extras e JOIN claims c ON c.id = e.claim_id WHERE e.status = 'new' AND c.status = 'ok')") + $num("SELECT COUNT(*) FROM events e JOIN claims c ON c.id = e.claim_id WHERE e.state IN ('sent', 'held') AND c.status = 'ok'"); $put('edit/updates/', $n ? (string) $n : '', $n ? $n . ' waiting.' : 'Nothing waiting.', true); }
  // families' asks at listings nobody has claimed, of the kinds that are on
  if (isset($open['edit/requests/'])) {
    if (!true) $put('edit/requests/', '', 'Asks are switched off.', true);
    else { $n = $num("SELECT COUNT(*) FROM requests r WHERE r.state = 'open' AND r.kind IN ('pickup', 'spot', 'space') AND NOT EXISTS (SELECT 1 FROM claims c WHERE c.listing = r.listing AND c.status = 'ok')"); $put('edit/requests/', $n ? (string) $n : '', $n ? $n . ' open ' . ($n === 1 ? 'ask' : 'asks') . ' at listings nobody has claimed.' : 'No ask waiting at an unclaimed listing.', true); }
  }
  // People opens only for owners
  if (isset($open['edit/people/'])) { $n = $num('SELECT COUNT(*) FROM editors'); $put('edit/people/', (string) $n, $n . ' on the team, besides the owners.', false); }
  return $out;
}
// The side menu: each group's heading and the pages this person opens in it, the open page marked, and a count beside
// a page wherever the admin home has one on its card. A group with none of their pages is left out. $here is the open
// page's address; $up is how this page reaches /edit/ ('' from /edit/ itself, '../' from a page under it).
function admin_side($here, $up) {
  $h = function ($v) { return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8'); };
  $open = array(); foreach (edit_pages() as $p) $open[$p[0]] = $p[1];
  $counts = admin_counts();
  $out = '';
  foreach (admin_groups() as $g) {
    $items = '';
    foreach ($g[1] as $p) {
      if (!isset($open[$p[0]])) continue;
      $href = $up . substr($p[0], 5);
      $c = isset($counts[$p[0]]) && $counts[$p[0]]['n'] !== '' ? $counts[$p[0]] : null;
      $items .= '<li><a href="' . $h($href === '' ? './' : $href) . '"' . ($p[0] === $here ? ' aria-current="page"' : '') . '><span class="adm-name">' . $h($open[$p[0]]) . '</span>'
        . ($c ? '<span class="adm-n' . ($c['wait'] ? ' adm-wait' : '') . '" aria-hidden="true">' . $h($c['n']) . '</span><span class="vh">: ' . $h($c['say']) . '</span>' : '') . '</a></li>';
    }
    if ($items === '') continue;
    $out .= '<div class="adm-group">' . ($g[0] !== '' ? '<p class="adm-gh" aria-hidden="true">' . $h($g[0]) . '</p><ul aria-label="' . $h($g[0]) . '">' : '<ul>') . $items . '</ul></div>';
  }
  return $out;
}
?>
<!doctype html>
<html lang="en" class="adm">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Staging: Numbers by school | Philly After School</title>
<meta name="description" content="How each school is growing, and where new accounts come from.">
<meta name="robots" content="noindex">
<link rel="icon" href="../../../favicon.svg?v=88f8afa0" type="image/svg+xml">
<link rel="icon" href="../../../favicon.png?v=58f67f81" type="image/png" sizes="48x48">
<meta name="color-scheme" content="only light">
<meta name="theme-color" content="#0A3566">
<link rel="preload" href="../../../assets/fonts/atkinson-hyperlegible-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../../../assets/site.css?v=d53780b3">
<link rel="stylesheet" href="../../../assets/frame.css?v=00085c66">
<link rel="stylesheet" href="../../../assets/admin.css?v=c1c27486">
</head>
<body>
<div class="staging-bar" role="note" style="background:#F3C613;color:#0B2140;font-weight:700;font-size:15px;line-height:1.35;text-align:center;padding:8px 14px;border-bottom:3px solid #0B2140">Staging: not the real site. Emails, notifications and changes go to <a href="/outbox/" style="color:inherit;text-decoration:underline">the outbox</a>.</div>
<script>document.documentElement.className+=' js';document.documentElement.setAttribute('data-quiet','');try{if(localStorage.getItem('pas-in')==='1')document.documentElement.className+=' signed'}catch(e){}</script>
<a class="adm-skip" href="#adm-page">Skip to the page</a>
<header class="adm-top">
  <a class="adm-brand" href="../../home/"><img src="../../../favicon.svg?v=88f8afa0" alt="Philly After School" width="34" height="34"><span>Admin</span></a>
  <details class="adm-menu"><summary>Menu</summary><nav aria-label="Admin pages"><?php echo admin_side('edit/stats/schools/', '../../'); ?></nav></details>
  <nav class="adm-acct" aria-label="The site and your account"><a href="../../../">View the site</a><a href="../../../profile/">My Profile</a><a href="../../?out=1">Sign out</a></nav>
</header>
<div class="adm-frame">
  <nav class="adm-side" aria-label="Admin pages"><?php echo admin_side('edit/stats/schools/', '../../'); ?></nav>
  <main class="adm-main" id="adm-page" tabindex="-1">
    <div class="adm-head">
    <h1>Numbers by school</h1>
    <p class="lede">How each school is growing, and where new accounts come from. Counts only: nobody is named here, and nothing about a child is.</p>
    </div>
<?php if (edit_signed_in()) { $pasTeam = array(); foreach (edit_pages() as $pasP) $pasTeam[] = $pasP[0]; if ($pasTeam) echo '<script>try{localStorage.removeItem("pas-admin");localStorage.setItem("pas-team",' . json_encode(implode(',', $pasTeam)) . ')}catch(e){}</script>'; } ?>
<div class="prose stats school-stats">
  <div class="stat-grid"><div class="stat" id="active"><b><?php echo number_format($active); ?></b><span><?php echo $active === 1 ? 'family' : 'families'; ?> planned or followed something in the last 30 days</span><small>The one number to watch. It is in the morning summary too.<?php echo $since !== '' ? ' Plans have been counted since ' . sc($day($since)) . '.' : ''; ?></small></div></div>

  <h2 id="ladder">The ladder</h2>
  <p>A school climbs these in order. It stands on the last one it has reached with none missed below it.</p>
  <ol class="ladder">
    <li><b>Its page is live.</b> <span class="ladder-n"><?php echo number_format($steps[1]); ?> <?php echo $steps[1] === 1 ? 'school stands' : 'schools stand'; ?> here</span></li>
    <li><b>Ten accounts have saved it as their school.</b> <span class="ladder-n"><?php echo number_format($steps[2]); ?> here</span></li>
    <li><b>It has a captain.</b> <span class="ladder-n">Not counted yet: captains aren’t on the site, so this step is passed over</span></li>
    <li><b>A program that serves it has claimed its listing.</b> <span class="ladder-n"><?php echo number_format($steps[4]); ?> here</span></li>
    <li><b>Its programs have three reviews between them.</b> <span class="ladder-n"><?php echo number_format($steps[5]); ?> here</span></li>
  </ol>

  <h2 id="came">Where new accounts came from</h2>
  <?php if (!$came) { ?><p class="hint">Nothing counted yet. The first account made from now on starts it.</p><?php } else { ?>
  <div class="stat-scroll came"><table class="stat-table">
    <thead><tr><th scope="col">The first link that brought them</th><th scope="col">Last 7 days</th><th scope="col">Last 30 days</th><th scope="col"><?php echo $since !== '' ? 'Since ' . sc($day($since)) : 'In all'; ?></th></tr></thead>
    <tbody><?php foreach ($SOURCES as $k => $label) { $v = isset($came[$k]) ? $came[$k] : array(0, 0, 0); ?><tr data-source="<?php echo $k; ?>"><th scope="row"><?php echo sc($label); ?></th><?php foreach ($v as $x) { ?><td><?php echo sn($x); ?></td><?php } ?></tr><?php } ?></tbody>
    <tfoot><tr><th scope="row">All new accounts</th><?php foreach ($sum as $x) { ?><td><?php echo number_format($x); ?></td><?php } ?></tr></tfoot>
  </table></div>
  <?php if ($bySchoolLink) { ?><p id="came-schools">From a link for one school, in the last 30 days: <?php echo sc(implode(', ', $bySchoolLink)); ?>.</p><?php } ?>
  <p class="hint">Parents and program managers both. An account made before <?php echo $since !== '' ? sc($day($since)) : 'this was counted'; ?> isn’t in it. The outreach emails’ links carry no tag, so those count as direct.</p>
  <?php } ?>

  <h2 id="schools">Every school</h2>
  <div class="stat-scroll"><table class="stat-table school-table">
    <thead><tr><th scope="col">School</th><th scope="col">Step</th><th scope="col" class="sn-next">What’s next</th><th scope="col">Page live since</th><th scope="col">Saved it</th><th scope="col">Planned, 30 days</th><th scope="col">Follow it</th><th scope="col">Listings claimed</th><th scope="col">Reviews</th></tr></thead>
    <tbody>
    <?php foreach ($rows as $r) { ?><tr data-school="<?php echo sc($r['id']); ?>"><th scope="row"><a href="<?php echo sc('../../../' . $r['id'] . '/'); ?>"><?php echo sc($r['name']); ?></a></th><td><?php echo $r['at'][0]; ?></td><td class="sn-next"><?php echo sc(ladder_next($r['at'][1], $r['at'][2])); ?></td><td><?php echo $r['added'] !== '' ? sc($day($r['added'])) : '<span class="hint">Before ' . sc($day($firstDay)) . '</span>'; ?></td><td><?php echo sn($r['saved']); ?></td><td><?php echo sn($r['planned']); ?></td><td><?php echo sn($r['follows']); ?></td><td><?php echo sn($r['claimed']); ?> <span class="hint">of <?php echo number_format($r['serve']); ?></span></td><td><?php echo sn($r['reviews']); ?></td></tr>
    <?php } ?></tbody>
  </table></div>
  <p class="hint">Saved it: accounts with it kept as their school. Planned: families with it saved who kept or changed a week, a summer or a days-off plan. Follow it: accounts that get its dates or its Sunday email. Listings claimed: of the programs on its page (running there, picking up there or near it), how many someone has claimed. Reviews: on the site, for those programs. The furthest up come first, then the most saved.</p>
  <p><a class="btn" href="../">Site numbers</a></p>
</div>

  </main>
</div>
<script src="../../../assets/site.js?v=284dc7e0" data-edit="{&quot;js&quot;:&quot;../../../assets/edit.js?v=1646bb83&quot;,&quot;send&quot;:&quot;../../../edit/send.php&quot;,&quot;home&quot;:&quot;../../../edit/&quot;,&quot;contact&quot;:&quot;contact@phillyafterschool.org&quot;}" data-api="../../../groups/api.php"></script>
</body>
</html>
