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



// The admin home (/edit/home/): every page the owner keeps the site with, on one page, with what's waiting on each up
// top. Counts only: no name, address or anything about a child is shown here. Opens for anyone on the team, and shows
// each person only the cards of the pages their permissions open (edit_pages(), step A1), under the side menu's
// headings (step A10). The "Admin" link on the public site opens it.
// Generated into edit/home/index.php by build.mjs, which fills in the marked lines (the config with the switches as the
// published site has them, the sign-in check, the GitHub helpers and the autopilot's shared code, which counts what
// waits on the Needs-you page) and lays out the page from the parts after /*HERO*/ and /*BODY*/; edit this file, not
// the copy in dist/. Since step A3 it has a search for a listing or a school by name. Since step S2 it also says how staging's last build went, for everyone who opens it.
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
$SWITCHES = json_decode('[{"id":"pickup","key":"requests","item":"pickup","name":"Asks for pickup","part":"Phase 14, Part 1","on":"Families can ask a program to pick up from their school in one tap. A program’s managers see how many families asked, never who, and the family is told when the program adds the school. You see asks at unclaimed listings on Families asking.","off":"No “Ask for pickup” button anywhere, nothing about pickup under “Families asking” for managers, and nothing about those asks is emailed. Asks already made are kept, and come back if you turn it on again.","cost":"Nothing new: a few emails a day through Postmark at most.","live":true},{"id":"spot","key":"requests","item":"spot","name":"“Tell me when a spot opens”","part":"Step C3","on":"A program or camp that says it’s full or has a waitlist gets a “Tell me when a spot opens” button. When its manager says “Spots open”, each family that asked is told once, by email or by a notification, about ten minutes later (never at night, and once a day at most for one listing). Managers see how many families are waiting, never who, under “Families asking” and in “What now?” and the monthly email. Five days before an answer about space runs out, they get one email with three one-tap answers and no sign-in. School pages get a “Has space” filter once a program there has said so, and the date emails end with what a program said in the last 14 days (“Spots open, said Dec 3.”). Free for every program.","off":"No button and no message about a spot. With “Ask about space” off as well, no count for managers, no email before an answer runs out, no “Has space”, and nothing about space in the date emails. Asks already made are kept, and count again if you turn it back on.","cost":"Nothing new: a few emails a day through Postmark at most, and one a month to a manager who uses the space question.","live":true},{"id":"space","key":"requests","item":"space","name":"“Ask about space”","part":"Step C3","on":"A program or camp that hasn’t said whether there’s space gets an “Ask about space” button on its own page, claimed or not. Its managers see how many families asked, never who. When one says Spots open, Waitlist or Full, each family that asked is told once. Asks at listings nobody has claimed wait for you on Families asking, with a line to copy into the outreach sheet. Managers get the same count, reminder email and filter as with “Tell me when a spot opens”.","off":"No “Ask about space” button and no message about an answer. Asks already made are kept, and count again if you turn it back on.","cost":"Nothing new: a few emails a day through Postmark at most.","live":true},{"id":"sponsored","key":"sponsored","name":"The Sponsored page","part":"Step P7","on":"The /sponsored/ page, linked from the menu bar and the footer: a labeled tile for each premium listing (paid through Stripe or made premium by hand; not a free program’s no-charge premium), in a new order on every visit. Camps from January 1 to April 30, after-school programs the rest of the year. Each premium listing’s tools get a Sponsored tile tab: its line, its tile, and how often it was seen and opened. Nothing paid shows anywhere else.","off":"No page, no menu or footer link, and no tab. Premium is the same either way.","cost":"Nothing.","live":true},{"id":"readBack","key":"readBack","name":"Reading a manager’s update back to them","part":"Step M1","on":"When the queue run has read a manager’s written update into the listing’s fields, the manager is emailed to check it, with “That’s right” and “Not quite” (and the same two buttons at the top of their listing tools). “That’s right” from a claim at the program’s own domain puts it on the listing at the next hourly merge with nothing from you. An update nobody confirms in a few days, from any other claim, or with anything flagged comes to you on Updates to approve, with Apply.","off":"No email to the manager and no buttons in their tools. The run still reads each update into fields, and every reading waits for you on Updates to approve, with Apply.","cost":"Nothing new: one email through Postmark for each update a manager sends.","live":true},{"id":"closuresWatch","key":"closures","item":"watch","name":"The closings watch, for you only","part":"Step P8","on":"The site reads the District’s news from 4:30 am to 10:30 pm on school months, and when it posts a closing, a late opening or an early dismissal (seen on two reads at least five minutes apart), it notifies you on your phone, with a way to take it back. Nothing is public and no family or program is told. /edit/closures/ shows what it read.","off":"Nothing reads the District’s site. The dry run on /edit/closures/ still works.","cost":"Nothing: one small request to the District’s site every ten minutes in those hours.","live":true},{"id":"closures","key":"closures","item":"families","name":"School closings for families and programs","part":"Step P8","on":"Everything the watch finds is public at once: the /closures/ page (the District’s words, then which programs are open), a strip on each affected school’s page, and an email or notification to each family that asked about its school. Every claimed program that serves an affected school gets “Are you open?” with three one-tap answers. Managers set their usual answers on /managers/, families ask on their account page and on the new account’s dates screen. You’re notified of each one, and can take it back from /edit/closures/, which sends a correction. It runs the watch too.","off":"No page, no strip, no alerts, no roll call, and nothing about closings on /managers/ or the account page. Answers and requests already given are kept.","cost":"Nothing new: emails through Postmark (one to each family that asked, one to each manager) on the few days the District closes.","live":true},{"id":"events","key":"events","name":"Events from listings","part":"Step B1","on":"The people who run a claimed listing can post events on /managers/: an open house, a trial class, a show, a parents’ night out. One at a time for any claimed listing, up to 10 with paid premium (the “Events: up to 10” button on Claims, or a payment through Stripe). Each is checked by the site and read by the queue run; what they hold waits for you on Needs you and Updates to approve. An event gets a page of its own, shows on its program’s listing, and goes on the bulletin at /bulletin/, which stays out of the menu and out of Google until it has 10 events coming up.","off":"No Events tab for managers, no event pages, no bulletin, and nothing about events anywhere. Events already posted are kept, and come back if you turn it on again.","cost":"Nothing new: two emails to a manager for an event at most, through Postmark. The queue run reads up to 20 events each time.","live":true},{"id":"eventsImport","key":"eventsImport","name":"Bring events in from a page or a sheet","part":"Step B2","on":"A paid premium listing’s manager can give the site its events page, which the queue run reads once a week, or a Google Sheet made from the template, which the site reads once a day. What is found waits under Events for the manager, who approves it all in one tap, or changes or skips any first; nothing is public before that. When the page or the sheet later says something else about an approved event, or no longer has it, the manager is asked. A page on another site waits for your one-time yes on Needs you. The sheet needs the Sheets API key and the template’s link in eventsSheet.","off":"No “Bring in your events”: managers type their events in, as before. Pages and sheets already given are kept and not read, and what was found waits until it is on again.","cost":"Nothing new each month: the Sheets API is free at this size, a few emails to managers through Postmark, and the queue run reads up to 5 pages each time.","live":true},{"id":"listingPage","key":"listingPage","trial":true,"name":"The managers page opens on the listing","part":"Step M3 and step M4","on":"A program manager’s menu button is “Your listing” (“Your listings”, or “Claim your listing” before they have one), to /managers/ whether or not they pay, and on a phone it sits in the bar beside Menu. The page opens on the listing: its name, “What now?” with up to three things that need the manager (asks, an event to post, a sign-up date, a review) and the question about space, then the listing’s tools as parts of one page in place of tabs: Families asking, Your events, Photos and words, Days, hours and price, Who’s looking, Spread the word, and the foot. Someone with several listings sees one at a time, with their names as buttons. For a listing that isn’t premium, premium shows inside the page in place of a tab (step M4): a quiet spot in a part saying what it would add there, and “How families see you”, the listing as a family sees it, Now or With premium, with the price and “Turn on premium” under it only on With premium. One link hides all of it for that account. Nothing anyone could do before is gone, and nobody gains or loses anything.","off":"The tabs on each listing’s box, the Premium tab, the strip of account tabs and the menu’s “Go premium” button, as before.","cost":"Nothing.","live":true},{"id":"eventsFollow","key":"eventsFollow","name":"Follow events and add them to a calendar","part":"Step B3","on":"A listing with an event coming up has an “Events” tick in its follow box, and the bulletin has “Get events like these”: a kind of event, or every kind, near one neighborhood. Whoever follows one gets an email or a notification the morning after an event goes live and again three days before it, in the same one-a-morning email as their dates. Nobody who follows a listing today starts getting its events without ticking it. “Add to my calendar” on an event puts it on My kids’ calendar for someone signed in, for both co-parents, and they are told if it is cancelled or its date, time or place changes. The account gets “Coming up”, with the tabs Upcoming events and Upcoming notifications (what the site will send and which morning, for the next 30 days). A listing’s events and the bulletin have “Subscribe on my phone”, a calendar address that keeps itself up to date. The Sunday email and a school’s “This week” show up to three weekend events within a mile. It needs “Events” on.","off":"None of that: no Events tick, no emails or notifications about events, and “Add to my calendar” saves a file for everyone, as before. What families follow and have added is kept, and works again when it is turned back on.","cost":"Nothing. The emails go through Klaviyo in the morning’s one date email; a notice that an added event changed goes through Postmark, inside the emails already paid for.","live":true},{"id":"listingFrame","key":"listingFrame","trial":true,"name":"The managers page in a frame of its own","part":"Step M5","on":"For someone with a claimed listing, /managers/ becomes a place of its own, like the admin section: a bar across the top (“Your listing”, “See your public page”, “View the site”, Parent Portal for a manager who is also a parent, and Sign out), a menu down the side in groups, and one part of the listing open beside it, starting with “What now?”. The public menu and the footer are gone from it. Someone with several listings has their names at the top of the side menu. On a phone the side menu is behind “Menu”, “What now?” comes first with the list of parts under it, and an open part has a way back. The address stays the same, so every link in an email still opens the right part. Someone signed out, or with no claim yet, sees the public page as before. What is in each part, the premium spots, the price and every email stay as they are. On a computer a part is now counted when it is opened, as on a phone, so the tab_… steps rise there. It needs “The managers page opens on the listing” on.","off":"One long page under the site’s own menu: “What now?”, then every part as a card (a row on a phone), with “How families see you” beside them.","cost":"Nothing.","live":true},{"id":"premiumCta","key":"premiumCta","trial":true,"name":"“Get premium” in the managers’ frame","part":"Step M6","on":"For a listing that isn’t premium, the bar across the top of the managers’ frame gets one yellow button, “Get premium”, one tap from any part of the listing. It opens a new item, last in the side menu: “What you get with premium”, everything premium includes on one screen, each line opening the part where it lives, then the price, “Turn on premium” and “See how it looks on your listing”. A listing that has signed up and not paid yet sees “Finish signing up” on the button. A program that is free for families sees the same with no price, and without the ten events and the Sponsored tile, which its premium doesn’t come with. A premium listing has no button and no price: the item is “Your premium”, what it has and where to use each thing. A link to #premium opens the item in place of the preview. “Hide the premium extras on this page” takes the button and the item away with the rest. What premium includes, its price and how it is paid for stay as they are. It needs “The managers page in a frame of its own” on.","off":"No button in the bar and no item for premium: it shows as a spot beside each thing it extends, and under “How families see you”, with the price in that one place.","cost":"Nothing.","live":true},{"id":"groupWho","key":"groupWho","name":"Who’s in a group","part":"Step C10","on":"In a share group, a parent can always see who can see their child’s week. A group’s page, and the places where a week goes into one, say how many adults can see it and name them (first and last name, “made this group” or “viewing only”), with how many are invited and haven’t joined. Never an email address, and never whose child is whose. New members are told so before they join. People already in a group joined when the site said the others wouldn’t see their name, so each is asked once per group, “Show my name” or “Leave this group”, and until then is counted and not named. Everyone in a group is emailed when someone joins, at most once a group a day. A group holds 20 adults, counting invitations not used yet; a bigger one keeps everyone it has and can’t add more (Site numbers says how many are over). Turning this on emails nobody: Needs you then has one email to send to the people already in groups, when you’re ready. Thirty days after that, a group closes to anyone who hasn’t answered, until they do. A week shared with one person stays as it is.","off":"Only the person who made a group sees who is in it and is told when someone joins, and a group takes 80 people, as before. Answers already given are kept, and nobody is shut out.","cost":"Nothing new: emails through Postmark, inside the ones already paid for.","live":true},{"id":"shareKit","key":"shareKit","name":"The share kit on every school’s page","part":"Step P9b","on":"Every school’s page gets “Send to other parents at your school”, one tap to a phone’s share sheet with a short message and the school’s link (on a computer it copies them), and a page of its own at /<school>/share/: three messages ready to paste (a class chat, a Facebook group, a newsletter), a half-page flyer with a code to scan, and the picture the link shows in a chat. A parent is asked once whether they know another parent there, right after saving a school and after finishing a plan. Program managers get a line ready to paste for their own families under “Spread the word” and in the email that says a claim is confirmed. A school that isn’t covered yet says “Know a program here? Tell us”, which opens the suggestion form on that school. Each link says where it was shared, so By school counts the accounts it brings. Nothing about a parent or a child is in any of them.","off":"None of that: no share pages, no button or question, no line for managers, and the claim emails as they were. A flyer or a link already out there still opens the school’s page.","cost":"Nothing: no new email, and nothing outside the site.","live":true},{"id":"newAtSchool","key":"newAtSchool","name":"“New at your school”, once a month","part":"Step P9d","on":"On the first Sunday of the month, a parent who follows a school’s dates or gets its Sunday email is told what’s new there since the first Sunday before: programs new to the site, programs whose own people have claimed their listing, and new reviews from parents. It’s part of that morning’s one email, the same one “This week at your school” comes in, so nobody gets a second email for it, and a parent who takes notifications gets it there instead. A school with nothing new sends nothing. Each one has a link that stops it alone, and the account page has a tick for each school. An account that follows no school hears nothing.","off":"Nothing about what’s new is emailed or sent to a phone, and nothing about it shows on the account page. A parent who stopped it stays stopped if you turn it on again.","cost":"Nothing new at today’s size. It goes through Klaviyo in the date email, so a parent with nothing else that Sunday counts as one more email in Klaviyo’s month.","live":true},{"id":"schoolSearch","key":"schoolSearch","name":"Search on school pages","part":"Step P9e","on":"Every school’s page answers the questions parents type, in plain words from what the page already has: when school lets out, who picks up, what runs at the school and the next day off. Its title in search results says what’s there (“After-school programs at Nebinger, and who picks up”). A school, its neighborhood and the kinds of program there link to each other. A summer camp that has posted its weeks and still has a sign-up day ahead tells search engines its dates, its place and the day sign-ups open. And when the same words have been typed twice into a list’s search box and nothing matched (a phone or computer sends them once), they go to the private queue as a lead for the queue run, with how many times and on which school’s page, never who.","off":"The school pages, their titles and the links as they were, no such markup, and a search that finds nothing goes to Google Analytics only, as before. Words already kept are not sent to the queue, and are deleted after 90 days.","cost":"Nothing. The queue run looks up at most five leads each time.","live":true},{"id":"datesNeedAccount","key":"datesNeedAccount","name":"Sign-up dates need an account","part":"Dec 2026","on":"When sign-ups open stays open to everyone (it’s what parents search for). When an early price ends, when aid is due and the last day to enroll show only to someone signed in: on /sign-up-dates/, on every program and camp page, on a school’s list and in its “This week”. Signed out, each spot says what is posted (“When the price goes up is posted.”) with “Log in to see it” and “Create a free account”, which bring the person back to the same page. The Sign-up dates box on the home page shows only signed in. The pages stay in Google.","off":"Everyone sees every date, as before, and the home page shows Sign-up dates to everyone. Date emails and update emails need an account (a follow) either way.","cost":"Nothing.","live":true}]', true);
$ASKS_ON = true;
const SW_FILE = 'data/switches.json';
const SW_ABOUT = 'Feature switches, turned on and off from /edit/switches/ (each change there is one commit to this file, and the site publishes again). The build reads them over "groups" in site.config.json. See docs/setup.md, "Switches".';
$STAGING_URL = "https://staging.phillyafterschool.org";
$FIND = json_decode('[["p:imagine-that-philly","Imagine That Philly","Queen Village, Bella Vista, Passyunk Square"],["p:nebinger-clubs","School clubs and teams at Nebinger","Queen Village, Bella Vista"],["p:girls-on-the-run","Girls on the Run","Queen Village, Bella Vista, Society Hill, Washington Square West, Passyunk Square, Dickinson Narrows, Graduate Hospital, Fairmount, Whitman, West Philadelphia, Port Richmond, Point Breeze, East Falls, North Philadelphia, Hunting Park, South Kensington, Bustleton, Nicetown, Cedarbrook, Fishtown, Juniata Park, Girard Estates, Crescentville, Mayfair, Lower Moyamensing, Rhawnhurst, Oxford Circle, Eastwick, Overbrook"],["p:soccer-shots-bache-martin","Soccer Shots at Bache-Martin","Fairmount"],["p:fairmount-mountain-bike-team","Fairmount Mountain Bike Team at Bache-Martin","Fairmount"],["p:beat-the-streets-wrestling","Beat the Streets wrestling (middle school)","University City"],["p:philadelphia-city-rowing","Philadelphia City Rowing (middle school)","West Philadelphia"],["p:nebinger-arts-partners","Arts partners and Science Olympiad at Nebinger","Queen Village, Bella Vista"],["p:meredith-clubs","Meredith after-school clubs","Queen Village"],["p:coppin-clubs","School clubs and ensembles at Coppin","Passyunk Square"],["p:zhang-sah","Zhang Sah","Queen Village"],["p:zhang-sah-mt-airy","Zhang Sah (Mt. Airy)","Mount Airy"],["p:jordan-family-learning-center","Jordan Family Learning Center","Mount Airy"],["p:shot-tower-rec","Shot Tower Recreation Center","Queen Village"],["p:chew-playground","Chew Playground","Point Breeze"],["p:wharton-square-playground","Wharton Square Playground","Point Breeze"],["p:disilvestro-playground","DiSilvestro Playground","Newbold"],["p:francisville-rec","Francisville Playground & Rec Center","Fairmount"],["p:clemente-playground","Clemente Playground","Fairmount"],["p:rumph-rec","Rumph Recreation Center","Germantown"],["p:mount-airy-playground","Mount Airy Playground","Mount Airy"],["p:marian-anderson-rec","Marian Anderson Recreation Center","Graduate Hospital"],["p:capitolo-playground","Capitolo Playground","Passyunk Square"],["p:markward-playground","Markward Playground","Fitler Square"],["p:philly-inmovement","Philly InMovement: MOVE After School","Queen Village, East Passyunk"],["p:settlement-kaleidoscope-plus","Settlement Music School: Kaleidoscope Plus","Queen Village"],["p:philly-art-center-qv","Philly Art Center, Queen Village","Queen Village"],["p:old-pine","The NeighborHub","Society Hill"],["p:parent-infant-center","Parent Infant Center After School Center","University City"],["p:butchers-sew-shop","Butcher’s Sew Shop Junior","Bella Vista"],["p:mister-johns-music","Mister John’s Music","Bella Vista"],["p:music-theatre-philly","Music Theatre Philly","Washington Square West"],["p:arden-drama-school","Arden Drama School","Old City"],["p:walnut-street-theatre-school","Walnut Street Theatre School","Washington Square West"],["p:coco-academy","CoCo Academy","Bella Vista, Queen Village"],["p:queen-and-rook","Queen & Rook Game Cafe","Queen Village"],["p:everland-homework-club","Homework Club at Everland","Queen Village"],["p:beehive-at-bok","Beehive at Bok","East Passyunk, Rittenhouse"],["p:dandelion-after-school","Dandelion After School","Passyunk Square"],["p:code-ninjas-south-philly","Code Ninjas (South Philly)","Hawthorne"],["p:brilliant-minds","Brilliant Minds",""],["p:early-childhood-environment","Early Childhood Environment",""],["p:principal-academy","Principal Academy",""],["p:little-shepherds","Little Shepherds Christian Learning Center",""],["p:movemakers","MoveMakers Philly","Washington Square West"],["p:kids-on-12th","Kids on 12th","Washington Square West"],["p:columbus-square-rec","Columbus Square Recreation Center","Passyunk Square"],["p:hawthorne-cultural-center","Hawthorne Cultural Center","Hawthorne"],["p:starr-garden-rec","Starr Garden Recreation Center","Society Hill"],["p:palumbo-rec","Palumbo Recreation Center","Bella Vista"],["p:mighty-writers-el-futuro","Mighty Writers El Futuro","Bella Vista"],["p:free-library-leap","Free Library LEAP","Bella Vista"],["p:fleisher-art-memorial","Fleisher Art Memorial","Bella Vista"],["p:makom-community","Makom Community","Graduate Hospital"],["p:vare-washington-edey","Extended Day, Extended Year at Vare-Washington","Pennsport, Dickinson Narrows"],["p:childs-edey","Extended Day, Extended Year at Childs","Point Breeze"],["p:vare-washington-clubs","School clubs and teams at Vare-Washington","Pennsport, Dickinson Narrows"],["p:sunrise-mccall","Sunrise of Philadelphia at McCall","Society Hill, Washington Square West"],["p:sunrise-stanton","Sunrise of Philadelphia at Stanton","Graduate Hospital"],["p:mccall-clubs","McCall clubs and teams","Society Hill, Washington Square West"],["p:sawubona-creativity-project","Sawubona Creativity Project","East Passyunk"],["p:playarts-day-camps","PlayArts day camps","South Kensington"],["p:philly-rock-gym-day-camps","Philadelphia Rock Gym","Fishtown, East Falls"],["p:skate-the-foundry","Skate The Foundry","West Philadelphia"],["p:pafa-saturday-art","PAFA Saturday Studio Art","Center City"],["p:moore-young-artists-workshop","Moore Young Artists Workshop","Logan Square"],["p:philadelphia-museum-of-art-kids","Philadelphia Museum of Art: Art Kids Classes","Fairmount"],["p:made-institute-sunday-sewing","MADE Institute: Sunday Sewing","West Philadelphia"],["p:made-institute-after-school","MADE Institute: After School Fashion Club","West Philadelphia"],["p:rock-school-for-dance","The Rock School for Dance Education","South Philadelphia"],["p:koresh-school-of-dance","Koresh School of Dance","Rittenhouse"],["p:school-of-philadelphia-ballet","School of Philadelphia Ballet","Center City"],["p:zazz-dance","ZAZZ","Rittenhouse"],["p:ics-21st-century","21st Century Community Learning Center at Independence Charter","Rittenhouse"],["p:beacon-center","Beacon Center for Children: After-School Program","Rittenhouse"],["p:evolve-dance","Evolve Dance","Rittenhouse"],["p:martial-posture","Martial Posture After School","Rittenhouse"],["p:yous-fitfulness","Yous “Fitfulness” After-School","Rittenhouse"],["p:temple-music-prep-cmsp","Temple Music Prep: Community Music Scholars","North Philadelphia"],["p:wissahickon-skating-club","Wissahickon Skating Club","Chestnut Hill"],["p:penn-ice-rink","Penn Ice Rink","University City"],["p:starfinder-saturday-soccer","Starfinder: Saturday soccer","Manayunk"],["p:franklin-institute-pacts","The Franklin Institute: PACTS","Logan Square"],["p:macguffin-theatre","MacGuffin Theatre & Film Company","Rittenhouse"],["p:philadelphia-dance-academy","The Philadelphia Dance Academy","Old City"],["p:sunrise-kirkbride","Sunrise of Philadelphia at Kirkbride","Passyunk Square, Dickinson Narrows"],["p:sunrise-key","Sunrise of Philadelphia at Key","Lower Moyamensing"],["p:kirkbride-clubs","Kirkbride clubs and teams","Passyunk Square, Dickinson Narrows"],["p:sunrise-southwark","Sunrise of Philadelphia at Southwark","East Passyunk"],["p:southwark-clubs","Southwark clubs and teams","East Passyunk"],["p:stanton-clubs","School clubs and teams at Stanton","Graduate Hospital"],["p:marian-anderson-clubs","School clubs and teams at Marian Anderson","Graduate Hospital"],["p:childs-clubs","School clubs and teams at Childs","Point Breeze"],["p:bache-martin-clubs","School clubs and teams at Bache-Martin","Fairmount"],["p:greenfield-clubs","School clubs and teams at Greenfield","Rittenhouse"],["p:east-passyunk-rec","East Passyunk Community Center","East Passyunk"],["p:philadelphia-martial-arts-academy","Philadelphia Martial Arts Academy","Whitman"],["p:fitness-alive-south-philly","Fitness Alive: swim lessons in South Philly","Passyunk Square"],["p:christian-street-ymca","Christian Street YMCA","Graduate Hospital"],["p:hudson-table-philadelphia","Hudson Table","Northern Liberties"],["p:rizzo-rink","Rizzo Rink","Pennsport"],["p:flips-4-kidz","Flips 4 Kidz","East Passyunk"],["p:equilibrium-dance-academy","Equilibrium Dance Academy","Newbold"],["p:blue-chip-flag-south-philadelphia","Blue Chip Flag football, South Philadelphia","Packer Park"],["p:kumon-south-philadelphia","Kumon Math & Reading Center of South Philadelphia","South Philadelphia"],["p:pennsport-school-of-dance","Pennsport School of Dance","Whitman"],["p:philly-pack","Philly PACK","Pennsport"],["p:magic-gardens-family-jams","Philadelphia’s Magic Gardens: Family Jams","Bella Vista"],["p:phield-house","Phield House","Callowhill"],["p:philadelphia-school-of-circus-arts","Philadelphia School of Circus Arts","Mount Airy"],["p:schuylkill-center","The Schuylkill Center for Environmental Education","Roxborough"],["p:flipout-productions","FlipOut Productions","Kensington"],["p:elite-sports-factory","Elite Sports Factory","Manayunk"],["p:movement-callowhill","Movement Callowhill","Callowhill"],["p:the-philadelphia-school","Camp TPS at The Philadelphia School","Fitler Square"],["p:nlarts","NLArts","Northern Liberties"],["p:philadelphia-youth-basketball","Philadelphia Youth Basketball","East Falls"],["p:awbury-arboretum","Awbury Arboretum","Germantown"],["p:skilladelphia","Skilladelphia","Society Hill"],["p:philly-art-center-mt-airy","Philly Art Center, Mt. Airy","Mount Airy"],["p:philly-art-center-fairmount","Philly Art Center (Fairmount)","Fairmount"],["p:uykq-after-care","Urban Youth King & Queens (UYKQ) After-School","Mount Airy, Roxborough, Germantown"],["p:byers-after-school","Russell Byers Charter School: After School Program","Logan Square"],["p:cpa-robert-morris","Caring People Alliance at Robert Morris","Brewerytown"],["p:morris-clubs","School clubs at Robert Morris","Brewerytown"],["p:water-tower-rec","Water Tower Recreation Center","Chestnut Hill"],["p:mastermindz-thomas","Mastermindz Aftercare at Mastery Thomas","Whitman"],["p:safehaven-thomas","SafeHaven Aftercare at Mastery Thomas","Whitman"],["p:bgc-emlen","Boys & Girls Club at Emlen","Mount Airy"],["p:emlen-clubs","School clubs at Emlen","Mount Airy"],["p:legacy-champions-on-the-rise","LEGACY Champions on the Rise at Wright","Strawberry Mansion"],["p:sbnp-wright","Shoot Basketballs NOT People: After School at Wright","Strawberry Mansion"],["p:zhang-sah-school-based","Zhang Sah School-Based Programs","Germantown, Paschall"],["p:iac-edmonds","Indochinese American Council (IAC) Afterschool at Edmonds","Cedarbrook"],["p:ymwic-edmonds","Young Men and Women In Charge (YMWIC) at Edmonds","Cedarbrook"],["p:mander-playground","Mander Playground","Strawberry Mansion"],["p:gathers-rec","Gathers Recreation Center","Strawberry Mansion"],["p:happy-hollow-playground","Happy Hollow Playground","Germantown"],["p:ela-willard","Early Life Academy at Willard","Kensington"],["p:wes-willard","WES Health: WLCAS at Willard","Kensington"],["p:uacs-lea","UACS After-School Program at Lea","West Philadelphia"],["p:safe-haven-rhoads","Safe Haven IV at Rhoads","West Philadelphia"],["p:rebel-tumblers-rhoads","Rebel Arts Movement: Rebel Tumblers at Rhoads","West Philadelphia"],["p:ymca-juniata-park","YMCA OST School Program at Juniata Park","Juniata Park"],["p:asas-juniata-park","After-School All-Stars at Juniata Park","Juniata Park"],["p:bgc-greenberg","Boys & Girls Club at Greenberg","Bustleton"],["p:philly-kidz-greenberg","Philly KiDZ Initiative at Greenberg","Bustleton"],["p:pennypack-environmental-center","Pennypack Environmental Center: Afterschool Adventures","Bustleton"],["p:gpca-fell","GPCA Out of School Time at Fell","Whitman"],["p:ace-locke","Community Council ACE Program at Locke","West Philadelphia"],["p:ela-richmond","Early Life Academy at Richmond","Port Richmond"],["p:ela-webster","Early Life Academy at Webster","Kensington"],["p:webster-clubs","After-school clubs at Webster","Kensington"],["p:bgc-stephen-girard","Boys & Girls Club at Stephen Girard","Point Breeze"],["p:bgc-mifflin","Boys & Girls Club at Mifflin","East Falls"],["p:cpa-south-bgc","Caring People Alliance: South Philadelphia Boys & Girls Club","South Philadelphia"],["p:lee-cultural-center","Lee Cultural Center","West Philadelphia"],["p:cohocksink-rec","Cohocksink Recreation Center","Port Richmond"],["p:ymca-dunbar","YMCA Out of School Time at Dunbar","North Philadelphia"],["p:catholic-charities-cayuga","Catholic Charities OST at Cayuga","Hunting Park"],["p:catholic-charities-mayfair","Catholic Charities OST at Mayfair","Mayfair"],["p:bgc-bayard-taylor","Boys & Girls Club at Bayard Taylor","Hunting Park"],["p:xiente-moffet","Xiente After Care at Moffet","South Kensington"],["p:al-bustan-moffet","Al-Bustan Drumming at Moffet","South Kensington"],["p:philly-kidz-anne-frank","Philly KiDZ Initiative at Anne Frank","Bustleton"],["p:dendy-rec","Dendy Recreation Center","North Philadelphia"],["p:hunting-park-rec","Hunting Park Recreation Area","Hunting Park"],["p:towey-playground","Towey Playground","South Kensington"],["p:ymca-kelley","YMCA Out of School Time at Kelley","Brewerytown"],["p:ymca-gideon","YMCA Out of School Time at Gideon","Strawberry Mansion"],["p:ymca-blaine","YMCA Out of School Time at Blaine","Strawberry Mansion"],["p:ymca-hopkinson","YMCA Out of School Time at Hopkinson","Juniata Park"],["p:kelley-clubs","School clubs and teams at Kelley","Brewerytown"],["p:gideon-clubs","School clubs and teams at Gideon","Strawberry Mansion"],["p:blaine-clubs","School clubs and teams at Blaine","Strawberry Mansion"],["p:hopkinson-clubs","School clubs and teams at Hopkinson","Juniata Park"],["p:penn-alexander-clubs","School clubs and teams at Penn Alexander","West Philadelphia"],["p:gpca-steel","GPCA After School at Steel","Nicetown"],["p:steel-clubs","School clubs and teams at Steel","Nicetown"],["p:ad-prima-clubs","School clubs and teams at Ad Prima","Cedarbrook"],["p:pyn-conwell","PYN AIM Afterschool at Conwell","Kensington"],["p:lets-dance-conwell","Philadelphia Ballet: Let’s Dance at Conwell","Kensington"],["p:conwell-clubs","School clubs and teams at Conwell","Kensington"],["p:ecs-mya","Episcopal Community Services: After School at MYA","West Philadelphia"],["p:auni-cooking-club","AUNI after-school cooking club (Netter Center) at MYA","West Philadelphia"],["p:mya-clubs","School clubs and teams at MYA","West Philadelphia"],["p:ace-martha-washington","Community Council ACE Program at Martha Washington","West Philadelphia"],["p:ace-rhoads","Community Council ACE Program at Rhoads","West Philadelphia"],["p:dance-exchange-olney","Dance Exchange at Olney Elementary","Olney"],["p:martha-washington-clubs","School clubs and teams at Martha Washington","West Philadelphia"],["p:playarts-afterschool","PlayArts AfterSchool","Fishtown, South Kensington"],["p:fishtown-rec","Fishtown Recreation Center","Fishtown"],["p:shissler-rec","Shissler Recreation Center","Fishtown"],["p:stem-prep","STEM Prep: After-School STEM","Fishtown"],["p:adaire-clubs","School clubs and teams at Adaire","Fishtown"],["p:community-academy-clubs","School clubs and teams at Community Academy","Juniata Park"],["p:change-4-a-dollar-mastery-prep","Change 4 A Dollar at Mastery Prep","Nicetown"],["p:mastery-prep-clubs","School clubs and teams at Mastery Prep","Nicetown"],["p:gamp-clubs","School clubs and teams at GAMP","Girard Estates"],["p:aspira-acap-esperanza","ASPIRA Children’s Achievement Program at Esperanza Elementary","Hunting Park"],["p:aspira-hostos","Hostos After School Program (ASPIRA)","Olney"],["p:hostos-clubs","After-school sports clubs at Hostos","Olney"],["p:esperanza-elementary-clubs","School clubs and teams at Esperanza Elementary","Hunting Park"],["p:baywaycares-mastery-cleveland","Baywaycares at Mastery Cleveland","Nicetown"],["p:mastery-cleveland-clubs","School clubs and teams at Mastery Cleveland","Nicetown"],["p:asas-mcdaniel","After-School All-Stars at McDaniel","Point Breeze"],["p:brooklyn-robot-foundry-mcdaniel","Brooklyn Robot Foundry at McDaniel","Point Breeze"],["p:brooklyn-robot-foundry-fundays","Brooklyn Robot Foundry: Foundry Fundays (East Falls)","East Falls"],["p:sunrise-blankenburg","Sunrise of Philadelphia at Blankenburg","West Philadelphia"],["p:blankenburg-clubs","School clubs and programs at Blankenburg","West Philadelphia"],["p:gla-southwest-clubs","School sports at GLA Southwest","West Philadelphia"],["p:hackett-clubs","School clubs and activities at Hackett","Fishtown"],["p:uacs-hamilton","UACS After-School Program at Hamilton","West Philadelphia"],["p:hamilton-clubs","School sports and teams at Hamilton","West Philadelphia"],["p:christy-rec","Christy Recreation Center","West Philadelphia"],["p:baywaycares-mastery-harrity","Baywaycares at Mastery Harrity","West Philadelphia"],["p:mastery-harrity-clubs","School clubs and teams at Mastery Harrity","West Philadelphia"],["p:right-at-school-ethel-allen","Right At School at Dr. Ethel Allen","North Philadelphia"],["p:ethel-allen-clubs","School clubs and teams at Ethel Allen","North Philadelphia"],["p:joshuas-academy-mastery-wister","Joshua’s Academy at Mastery Wister","Germantown"],["p:mastery-wister-clubs","School clubs and teams at Mastery Wister","Germantown"],["p:girls-inc-heston","Girls Inc. H.Y.P.E. at Heston","West Philadelphia"],["p:heston-clubs","School clubs and teams at Heston","West Philadelphia"],["p:sunrise-mcmichael","Sunrise of Philadelphia at McMichael","West Philadelphia"],["p:sunrise-powel","Sunrise of Philadelphia at Powel","West Philadelphia"],["p:mcmichael-clubs","School clubs and programs at McMichael","West Philadelphia"],["p:squashsmarts","SquashSmarts","University City"],["p:miles-mack-playground","Miles Mack Playground","West Philadelphia"],["p:cora-northwood","YouthCOR at Northwood","Northwood"],["p:northwood-clubs","School clubs and sports at Northwood","Northwood"],["p:uacs-comegys","UACS After-School Program at Comegys","Kingsessing"],["p:comegys-clubs","School sports at Comegys","Kingsessing"],["p:baywaycares-mastery-clymer","Baywaycares at Mastery Clymer","North Philadelphia"],["p:mastery-clymer-clubs","School clubs and teams at Mastery Clymer","North Philadelphia"],["p:harlem-lacrosse-olney","Harlem Lacrosse at Olney Elementary","Olney"],["p:cora-olney","CORA Services before and after care at Olney Elementary","Olney"],["p:ziehler-playground","Ziehler Playground","Olney"],["p:sunrise-bluford","Sunrise of Philadelphia at Bluford","West Philadelphia"],["p:legacy-mcclure","LEGACY Champions on the Rise at McClure","Hunting Park"],["p:belmont-academy-ost","Belmont Academy after school (OST)","West Philadelphia"],["p:greener-partners-belmont-academy","Greener Partners at Belmont Academy","West Philadelphia"],["p:belmont-charter-ost","Belmont Charter after school (OST)","West Philadelphia"],["p:catharine-clubs","School clubs and partners at Catharine","Paschall"],["p:mcclure-clubs","School clubs and partners at McClure","Hunting Park"],["p:bluford-clubs","School clubs, teams and partners at Bluford","West Philadelphia"],["p:mccreesh-playground","McCreesh Playground","Paschall"],["p:sunrise-bryant","Sunrise of Philadelphia at Bryant","West Philadelphia"],["p:bryant-clubs","School clubs and partners at Bryant","West Philadelphia"],["p:ecs-add-b-anderson","Episcopal Community Services: After School at Add B. Anderson","West Philadelphia"],["p:add-b-anderson-clubs","School clubs and partners at Add B. Anderson","West Philadelphia"],["p:ymca-rhodes","YMCA Out of School Time at Rhodes","North Philadelphia"],["p:rhodes-clubs","School clubs and teams at Rhodes","North Philadelphia"],["p:shuler-playground","Shuler Playground","North Philadelphia"],["p:ymca-duckrey","YMCA Out of School Time at Duckrey","North Philadelphia"],["p:duckrey-clubs","School teams and after-school programs at Duckrey","North Philadelphia"],["p:winchester-playground","Winchester Playground","North Philadelphia"],["p:ymca-potter-thomas","YMCA Out of School Time at Potter-Thomas","North Philadelphia"],["p:potter-thomas-clubs","School clubs and partners at Potter-Thomas","North Philadelphia"],["p:mastermindz-mastery-mann","Mastermindz Aftercare at Mastery Mann","West Philadelphia"],["p:mastery-mann-clubs","School clubs and teams at Mastery Mann","West Philadelphia"],["p:mastermindz-mastery-smedley","Mastermindz Aftercare at Mastery Smedley","Frankford"],["p:mastery-smedley-clubs","School clubs and teams at Mastery Smedley","Frankford"],["p:tacony-clubs","School clubs and teams at Tacony Academy","Rhawnhurst"],["p:north-light-kidzone","North Light KidZone","Manayunk"],["p:dobson-clubs","School clubs and teams at Dobson","Manayunk"],["p:roxy-after-school","Roxy After-School Program","Roxborough"],["p:shawmont-clubs","School clubs and partners at Shawmont","Roxborough"],["p:ymca-base-fitzpatrick","YMCA Before & After School Enrichment at Fitzpatrick","Millbrook"],["p:pyn-fitzpatrick","PYN AIM Afterschool at Fitzpatrick","Millbrook"],["p:fitzpatrick-clubs","School clubs at Fitzpatrick","Millbrook"],["p:launch-philly-dick","Launch Philly Creative Kids at William Dick","Strawberry Mansion"],["p:dick-partners","School partners at William Dick","Strawberry Mansion"],["p:as-jenks-clubs","School clubs at A.S. Jenks","Lower Moyamensing"],["p:cyba-basketball","CYBA Free After School Sports Program at William Dick","Strawberry Mansion"],["p:sunrise-bregy","Sunrise of Philadelphia at Bregy","Girard Estates"],["p:bregy-clubs","School clubs and partners at Bregy","Girard Estates"],["p:launch-philly-peirce","Launch Philly at Peirce","North Philadelphia"],["p:peirce-clubs","School clubs and partners at Peirce","North Philadelphia"],["p:methodist-services-welsh","Methodist Services after school at Welsh","North Philadelphia"],["p:welsh-partners","School partners at Welsh","North Philadelphia"],["p:fell-partners","School partners at Fell","Whitman"],["p:pyb-mifflin","Philadelphia Youth Basketball at Mifflin","East Falls"],["p:bayard-taylor-partners","School partners at Bayard Taylor","Hunting Park"],["p:legacy-oec","LEGACY Champions on the Rise at OEC","West Philadelphia"],["p:oec-clubs","School clubs, teams and partners at OEC","West Philadelphia"],["p:legacy-pennell","LEGACY Champions on the Rise at Pennell","Ogontz"],["p:pennell-clubs","School clubs and partners at Pennell","Ogontz"],["p:right-at-school-prince-hall","Right At School at Prince Hall","West Oak Lane"],["p:prince-hall-clubs","School clubs and partners at Prince Hall","West Oak Lane"],["p:mural-arts-lamberton","Mural Arts after school at Lamberton","West Philadelphia"],["p:lamberton-clubs","School clubs and partners at Lamberton","West Philadelphia"],["p:yalc-ellwood","Young Achievers Learning Center at Ellwood","East Oak Lane"],["p:ellwood-clubs","School clubs at Ellwood","East Oak Lane"],["p:ymca-hartranft","YMCA Out of School Time at Hartranft","North Philadelphia"],["p:hartranft-clubs","School clubs and teams at Hartranft","North Philadelphia"],["p:sunrise-barry","Sunrise of Philadelphia at Barry","West Philadelphia"],["p:barry-clubs","School clubs and partners at Barry","West Philadelphia"],["p:ymca-sheppard","YMCA Out of School Time at Sheppard","Fairhill"],["p:sheppard-clubs","School programs at Sheppard","Fairhill"],["p:bgc-ludlow","Boys & Girls Club at Ludlow","Ludlow"],["p:ludlow-clubs","School clubs, teams and partners at Ludlow","Ludlow"],["p:girard-partners","School partners at Stephen Girard","Point Breeze"],["p:hackett-partners","After-school programs the school names at Hackett","Fishtown"],["p:baywaycares-northwood","Baywaycares at Northwood","Northwood"],["p:green-woods-clubs","After-school clubs and teams at Green Woods","Roxborough"],["p:sunrise-morton","Sunrise of Philadelphia at Morton","Elmwood"],["p:morton-clubs","School clubs and teams at Morton","Elmwood"],["p:new-foundations-paw-pals","Paw Pals Aftercare at New Foundations","Holmesburg"],["p:new-foundations-clubs","School teams at New Foundations","Holmesburg"],["p:bgc-ben-franklin","Boys & Girls Club at Ben Franklin","Crescentville"],["p:bgc-sullivan","Boys & Girls Club at Sullivan","Frankford"],["p:bgc-forrest","Boys & Girls Club at Forrest","Mayfair"],["p:methodist-services-farrell","Methodist Services after school at Farrell","Rhawnhurst"],["p:methodist-services-gompers","Methodist Services after school at Gompers","West Philadelphia"],["p:al-bustan-farrell","Al-Bustan Arab Arts at Farrell","Rhawnhurst"],["p:occcda-carnell","OCCCDA After School at Carnell","Oxford Circle"],["p:yalc-carnell","Young Achievers Learning Center at Carnell","Oxford Circle"],["p:tarken-rec","Tarken Recreation Center","Oxford Circle"],["p:carmella-playground","Carmella Playground","Frankford"],["p:gambrel-playground","Gambrel Playground","Frankford"],["p:russo-park","Russo Park","Holmesburg"],["p:ben-franklin-clubs","School clubs and partners at Ben Franklin","Crescentville"],["p:sullivan-clubs","School clubs and partners at Sullivan","Frankford"],["p:farrell-clubs","School clubs and partners at Farrell","Rhawnhurst"],["p:forrest-clubs","School clubs and partners at Forrest","Mayfair"],["p:carnell-clubs","School partners at Carnell","Oxford Circle"],["p:bgc-solis-cohen","Boys & Girls Club at Solis-Cohen","Oxford Circle"],["p:cora-jh-brown","YouthCOR before and after care at J.H. Brown","Holmesburg"],["p:jh-brown-clubs","School clubs and teams at J.H. Brown","Holmesburg"],["p:penrose-clubs","School clubs, music and teams at Penrose","Eastwick"],["p:iac-cooke","Indochinese American Council (IAC) Afterschool at Cooke","Logan"],["p:pyn-cooke","PYN AIM Afterschool at Cooke","Logan"],["p:pal-tilden","PAL Center at Tilden","Elmwood"],["p:tilden-clubs","School clubs and teams at Tilden","Elmwood"],["p:ad-prima-overbrook-clubs","School clubs and teams at Ad Prima Overbrook","Overbrook"],["p:beyond-basic-learning-academy","Beyond Basic Learning Academy","Brewerytown"],["p:wcs-after-school","Wissahickon Charter After School Program","Mount Airy"],["p:wcs-sports-clubs","School sports and extracurricular activities","Mount Airy, Germantown"],["p:phillys-got-dance","Philly’s Got Dance","University City"],["p:action-karate-south-philly","Action Karate South Philadelphia","Pennsport / Dickinson Narrows"],["p:ycca","Young Children’s Center for the Arts (YCCA)","Queen Village"],["p:musicologie-center-city","Musicologie Center City","Bella Vista"],["p:allens-lane-art-center","Allens Lane Art Center","Mount Airy"],["p:yalc-pollock","Young Achievers Learning Center at Pollock","Pennypack"],["p:pollock-clubs","School after-school activities at Pollock","Pennypack"],["c:philly-inmovement-summer-camp","Philly InMovement summer camp (summer camp)","Queen Village, East Passyunk"],["c:northwestern-stables-summer-camp","Northwestern Stables Summer Camp (summer camp)","Chestnut Hill"],["c:philly-art-center","Philly Art Center (summer camp)","Fairmount, Queen Village, Mount Airy"],["c:fleisher-art-memorial-camp","Fleisher Art Memorial (summer camp)","Bella Vista"],["c:holy-child-academy-summer-camp","Holy Child Academy Summer Camp (summer camp)",""],["c:falcon-hill-camp-rosemont","Falcon Hill Camp at Holy Child School at Rosemont (summer camp)",""],["c:mister-johns-music-camp","Mister John’s Music (summer camp)","Bella Vista"],["c:fitness-alive-swim-camp","Fitness Alive summer swim camps (summer camp)","Passyunk Square"],["c:music-theatre-philly-camp","Music Theatre Philly (summer camp)","Washington Square West, Hawthorne"],["c:movemakers-camp","MoveMakers Philly (summer camp)","Rittenhouse, Washington Square West"],["c:christian-street-ymca-day-camp","Christian Street YMCA summer camp (summer camp)","Graduate Hospital"],["c:yous-fitfulness-summer-camp","Yous Fitfulness & Mindfulness Summer Camp (summer camp)","Rittenhouse"],["c:queen-and-rook-camp","Queen & Rook Game Cafe (summer camp)","Queen Village"],["c:west-philadelphia-ymca-day-camp","West Philadelphia YMCA summer camp (summer camp)","West Philadelphia"],["c:columbia-north-ymca-day-camp","Columbia North YMCA summer camp (summer camp)","North Philadelphia"],["c:parent-infant-center-summer-camp","Parent Infant Center summer camp (summer camp)","University City"],["c:philadelphia-city-rowing-camp","Philadelphia City Rowing learn-to-row camp (summer camp)","Fairmount"],["c:parks-and-rec-camps","Philadelphia Parks & Recreation day camps (summer camp)",""],["c:parks-and-rec-art-camp","Philadelphia Parks & Recreation Visual Arts Summer Camp (summer camp)","Olney, Fairhill, Elmwood"],["c:theatre-horizon-woodmere","Theatre Horizon drama camp at Woodmere (summer camp)","Chestnut Hill"],["c:butchers-sew-shop-camp","Butcher’s Sew Shop Junior (summer camp)","Bella Vista"],["c:clay-studio-camp","The Clay Studio (summer camp)","South Kensington"],["c:pafa-camp","PAFA summer art camp (summer camp)","Center City"],["c:moore-young-artists","Moore College of Art & Design youth courses (summer camp)","Logan Square"],["c:school-of-rock-philadelphia","School of Rock Philadelphia (summer camp)","Callowhill"],["c:arden-summer-camp","Arden Drama School (summer camp)","Old City"],["c:camp-walnut","Camp Walnut at Walnut Street Theatre (summer camp)","Washington Square West"],["c:macguffin-camps","MacGuffin Theatre & Film Company (summer camp)","Rittenhouse"],["c:flipout-camp","FlipOut Productions (summer camp)","Kensington"],["c:philadelphia-ballet-camps","School of Philadelphia Ballet dance camps (summer camp)","Center City"],["c:movement-fishtown-summer-camp","Movement Fishtown Summer Climbing Program (summer camp)","South Kensington"],["c:wissahickon-figure-skating","Wissahickon Skating Club figure skating camp (summer camp)","Chestnut Hill"],["c:philadelphia-dance-academy","The Philadelphia Dance Academy (summer camp)","Old City"],["c:legacy-tennis-camp","Legacy Youth Tennis community camp (summer camp)","Cobbs Creek, Fox Chase, Fitler Square, Chestnut Hill"],["c:ceo-camp-phield-house","C.E.O. Camp at Phield House (summer camp)","Callowhill"],["c:awbury-adventures","Awbury Adventures at Awbury Arboretum (summer camp)","Germantown"],["c:camp-schuylkill","Camp Schuylkill at the Schuylkill Center (summer camp)","Roxborough"],["c:morris-arboretum-camp","Nature Explorers at Morris Arboretum & Gardens (summer camp)","Chestnut Hill"],["c:quintessence-theatre-camp","Quintessence Theatre Camp (summer camp)","Mount Airy"],["c:project-home-summer-camp","Project HOME K-8 Summer Camp (summer camp)","North Philadelphia"],["c:ardmore-avenue-youth-camp","Ardmore Avenue Youth Camp (summer camp)",""],["c:circus-arts-camp","Philadelphia School of Circus Arts (summer camp)","Mount Airy"],["c:work-to-ride-camp","Work to Ride at Chamounix Equestrian Center (summer camp)","West Fairmount Park"],["c:seaport-summer-camp","Seaport Summer Camp at Independence Seaport Museum (summer camp)","Penn’s Landing"],["c:taller-puertorriqueno-camp","Taller Puertorriqueño (summer camp)","Fairhill"],["c:camp-tps","Camp TPS at The Philadelphia School (summer camp)","Fitler Square"],["c:ymca-day-camps","Greater Philadelphia YMCA day camps (summer camp)","Roxborough"],["c:summer-achievers-edey","Summer Achievers at Extended Day, Extended Year schools (summer camp)",""],["c:allens-lane-art-camp","Allens Lane Art Center summer art camp (summer camp)","Mount Airy"],["c:nlarts-summer-camp","NLArts summer art camp (summer camp)","Northern Liberties"],["c:yes-and-camp","Yes! And… Collaborative Arts camps (summer camp)","Germantown"],["c:zazz-summer-camp","ZAZZ Dance & Drama (summer camp)","Rittenhouse"],["c:sawubona-summer-camp","Sawubona Creativity Project (summer camp)","East Passyunk"],["c:zoomdance-camp","ZoomDance camp (summer camp)","Passyunk Square"],["c:dandelion-summer-camp","The Dandelion Project summer camp (summer camp)","Passyunk Square, South Philadelphia"],["c:rutabaga-naturearts","Rutabaga NatureArts summer camp (summer camp)","East Falls"],["c:skate-the-foundry-camp","Skate The Foundry skateboard camp (summer camp)","West Philadelphia, Fairmount"],["c:lavner-tech-camp-upenn","Camp Tech Revolution at UPenn (Lavner) (summer camp)","University City"],["c:philly-rock-gym-camps","Philadelphia Rock Gym summer camps (summer camp)","Fishtown, East Falls"],["c:coco-academy-summer-camp","CoCo Academy (summer camp)","Bella Vista, Queen Village"],["c:philly-pack-summer-camp","Philly PACK (summer camp)","Pennsport"],["c:esf-camps","ESF Camps (summer camp)","Logan Square, Chestnut Hill"],["c:skateboard-academy-rizzo-rink","The Skateboard Academy summer camp at Rizzo Rink (summer camp)","Pennsport"],["c:hawk-hill-day-camp","Hawk Hill Day Camp at Saint Joseph’s University (Future Stars) (summer camp)","West Philadelphia"],["c:kids-on-12th-summer-camp","Kids on 12th summer camp (summer camp)","Washington Square West"],["c:stem-prep-summer-camp","STEM Prep summer camp (summer camp)","Fishtown"],["c:camp-nerd-street","Camp Nerd Street video game and esports camp (summer camp)","Callowhill"],["c:makom-community-camp","Makom Community (summer camp)","Graduate Hospital"],["c:natural-creativity-camp","Creativity Camp at Natural Creativity (summer camp)","East Falls"],["c:neighborhub-summer-in-the-city","The NeighborHub: Summer in the City (summer camp)","Society Hill"],["c:miquon-day-camp","Miquon Day Camp (summer camp)",""],["c:waldorf-school-summer-camps","Summer camps at the Waldorf School of Philadelphia (summer camp)","Germantown"],["c:greene-street-friends-summerfriends","SummerFriends Camp at Greene Street Friends School (summer camp)","Germantown"],["c:college-settlement-day-camp","Day Camp at the Summer Camps at College Settlement (summer camp)",""],["c:ensemble-arts-summer-arts-sessions","Ensemble Arts Philly Middle School Summer Arts Sessions (summer camp)","Center City"],["c:play-on-philly-summer","Play On Philly Summer Program (summer camp)","North Philadelphia"],["c:la-salle-steam-summer-camp","La Salle University STEAM Summer Enrichment Camp (summer camp)","North Philadelphia"],["c:drexel-young-dragons","Young Dragons summer STEAM camps at Drexel University (summer camp)",""],["c:riverbend-gladwyne-camp","Riverbend summer camp at the Gladwyne Preserve (summer camp)",""],["c:friends-central-summer-programs","Friends’ Central Summer Programs (summer camp)",""],["c:germantown-academy-summer-camps","Germantown Academy Summer Camps (summer camp)",""],["c:abington-art-center-camps","Abington Art Center summer camps (summer camp)",""],["c:penn-state-abington-summer-camps","Kids and Teen College Summer Camps at Penn State Abington (summer camp)",""],["c:summerside-camps-sch","Summerside Camps at SCH Academy (summer camp)","Chestnut Hill"],["c:germantown-friends-summer-camps","Germantown Friends School Summer Camps (summer camp)","Germantown"],["c:medical-explorers","Medical Explorers (summer camp)",""],["c:haverford-innovation-studio","Haverford Summer Academy: Innovation Studio (summer camp)",""],["c:summer-at-baldwin-day-camp","Summer at Baldwin Day Camp (summer camp)",""],["c:tyler-arboretum-summer-camp","Tyler Arboretum summer camp (summer camp)",""],["c:playarts-summer-camp","PlayArts Summer Camp (summer camp)","South Kensington"],["c:haverford-ymca-day-camp","Haverford YMCA summer camp (summer camp)",""],["c:mpfs-summer-friends","Summer Friends at Media-Providence Friends School (summer camp)",""],["c:bala-house-montessori-summer-camp","Bala House Montessori summer camp (summer camp)",""],["c:northeast-family-ymca-day-camp","Northeast Family YMCA summer camp (summer camp)",""],["c:willow-grove-ymca-day-camp","Willow Grove YMCA summer camp (summer camp)",""],["c:uykq-summer-enrichment-camp","UYKQ Summer Enrichment Camp (summer camp)","Germantown"],["c:camp-beehive","Beehive summer crafting camps (summer camp)","East Passyunk, Rittenhouse"],["c:made-institute-summer-camp","Made Institute Fashion Summer Camp (summer camp)","West Philadelphia"],["c:camp-kef","Camp Kef at the Kaiserman JCC (summer camp)",""],["c:rock-school-junior-intensive","The Rock School Junior Intensive (summer camp)","South Philadelphia"],["c:main-line-art-center-camp","Main Line Art Center Summer Art Camp (summer camp)",""],["c:pyo-summer-string-camp","PYO Music Institute Summer String Camp (summer camp)",""],["c:girl-scouts-shelly-ridge-day-camp","Camp Shelly Ridge day camp (Girl Scouts of Eastern Pennsylvania) (summer camp)",""],["c:wolf-pac-summer-theatre-camp","Wolf Performing Arts Center Summer Theatre Camp (summer camp)",""],["c:penn-charter-summer-camps","Penn Charter Summer Camps (summer camp)","East Falls"],["c:movement-callowhill-summer-camp","Movement Callowhill Summer Climbing Program (summer camp)","Callowhill"],["p:test-listing-premium","Test Listing (Premium)",""],["p:test-listing-free","Test Listing (Free)",""]]', true);
$FIND_SCHOOLS = json_decode('[["nebinger","Nebinger","George W. Nebinger School"],["meredith","Meredith","William M. Meredith School"],["coppin","Coppin","Fanny Jackson Coppin School"],["vare-washington","Vare-Washington","Vare-Washington Elementary School"],["stanton","Stanton","Edwin M. Stanton School"],["mccall","McCall","General George A. McCall School"],["kirkbride","Kirkbride","Eliza B. Kirkbride School"],["southwark","Southwark","Southwark School"],["columbus-charter","Columbus Charter","Christopher Columbus Charter School"],["marian-anderson","Marian Anderson","Marian Anderson Neighborhood Academy"],["lingelbach","Lingelbach","Anna L. Lingelbach School"],["houston","Houston","Henry H. Houston School"],["childs","Childs","George W. Childs School"],["bache-martin","Bache-Martin","Bache-Martin School"],["independence-charter","Independence Charter","Independence Charter School"],["greenfield","Greenfield","Albert M. Greenfield School"],["jenks","J.S. Jenks","Jenks Academy for the Arts and Sciences"],["byers","Russell Byers","Russell Byers Charter School"],["cook-wissahickon","Cook-Wissahickon","Cook-Wissahickon School"],["morris","Robert Morris","Robert Morris School"],["henry","C.W. Henry","Charles W. Henry School"],["mastery-thomas","Mastery Thomas","Mastery Charter School: Thomas Elementary"],["emlen","Emlen","Eleanor C. Emlen School"],["wright","Wright","Richard R. Wright School"],["jb-kelly","J.B. Kelly","John B. Kelly School"],["edmonds","Edmonds","Franklin S. Edmonds School"],["willard","Willard","Frances E. Willard School"],["lea","Lea","Henry C. Lea School"],["rhoads","Rhoads","James Rhoads School"],["juniata-park","Juniata Park","Juniata Park Academy"],["greenberg","Greenberg","Joseph Greenberg School"],["fell","Fell","D. Newlin Fell School"],["locke","Locke","Alain Locke School"],["richmond","Richmond","Richmond School"],["stephen-girard","Stephen Girard","Stephen Girard School"],["mifflin","Mifflin","Thomas Mifflin School"],["dunbar","Dunbar","Paul L. Dunbar School"],["cayuga","Cayuga","Cayuga School"],["bayard-taylor","Bayard Taylor","Bayard Taylor School"],["moffet","Moffet","John Moffet School"],["anne-frank","Anne Frank","Anne Frank School"],["kelley","Kelley","William D. Kelley School"],["penn-alexander","Penn Alexander","Penn Alexander School"],["gideon","Gideon","Edward Gideon School"],["blaine","Blaine","James G. Blaine School"],["hopkinson","Hopkinson","Francis Hopkinson School"],["steel","Steel","Edward T. Steel School"],["ad-prima","Ad Prima","Ad Prima Charter School, Mt. Airy Campus"],["conwell","Conwell","Russell H. Conwell School"],["mya","MYA","Middle Years Alternative School"],["martha-washington","Martha Washington","Martha Washington School"],["adaire","Adaire","Alexander Adaire School"],["community-academy","Community Academy","Community Academy of Philadelphia Charter School"],["mastery-prep","Mastery Prep","Mastery Prep Elementary"],["gamp","GAMP","Girard Academic Music Program"],["esperanza-elementary","Esperanza Elementary","Esperanza Academy Charter School: Elementary"],["hackett","Hackett","Horatio B. Hackett School"],["mastery-cleveland","Mastery Cleveland","Mastery Charter School: Grover Cleveland Elementary"],["mcdaniel","McDaniel","Delaplaine McDaniel School"],["blankenburg","Blankenburg","Rudolph Blankenburg School"],["gla-southwest","GLA Southwest","Global Leadership Academy Southwest Charter School"],["hamilton","Hamilton","Andrew Hamilton School"],["mastery-harrity","Mastery Harrity","Mastery Charter School: Harrity Elementary"],["ethel-allen","Ethel Allen","Dr. Ethel Allen School"],["mastery-wister","Mastery Wister","Mastery Charter School: John Wister Elementary"],["heston","Heston","Edward Heston School"],["mcmichael","McMichael","Morton McMichael School"],["northwood","Northwood","Northwood Academy Charter School"],["comegys","Comegys","Benjamin B. Comegys School"],["mastery-clymer","Mastery Clymer","Mastery Charter School: Clymer Elementary"],["olney","Olney Elementary","Olney Elementary School"],["catharine","Catharine","Joseph W. Catharine School"],["mcclure","McClure","Alexander K. McClure School"],["belmont-academy","Belmont Academy","Belmont Academy Charter School"],["belmont-charter","Belmont Charter","Belmont Charter School"],["bluford","Bluford","Guion S. Bluford Elementary School"],["bryant","Bryant","William C. Bryant School"],["add-b-anderson","Add B. Anderson","Add B. Anderson School"],["rhodes","Rhodes","E. Washington Rhodes School"],["duckrey","Duckrey","Tanner G. Duckrey School"],["potter-thomas","Potter-Thomas","Potter-Thomas School"],["mastery-mann","Mastery Mann","Mastery Charter School: Mann Elementary"],["mastery-smedley","Mastery Smedley","Mastery Charter School: Smedley Elementary"],["dobson","Dobson","James Dobson School"],["shawmont","Shawmont","Shawmont School"],["fitzpatrick","Fitzpatrick","A. L. Fitzpatrick School"],["dick","William Dick","William Dick School"],["as-jenks","A.S. Jenks","Abram S. Jenks School"],["bregy","Bregy","F. Amedee Bregy School"],["peirce","Peirce","Thomas M. Peirce School"],["welsh","Welsh","John Welsh School"],["oec","OEC","Overbrook Educational Center"],["pennell","Pennell","Joseph Pennell Elementary School"],["prince-hall","Prince Hall","Prince Hall School"],["lamberton","Lamberton","Robert E. Lamberton School"],["ellwood","Ellwood","Ellwood School"],["hartranft","Hartranft","John F. Hartranft School"],["barry","Barry","John Barry School"],["sheppard","Sheppard","Isaac A. Sheppard School"],["ludlow","Ludlow","James R. Ludlow School"],["green-woods","Green Woods","Green Woods Charter School"],["morton","Morton","Thomas G. Morton School"],["new-foundations","New Foundations","New Foundations Charter School"],["ben-franklin","Ben Franklin","Benjamin Franklin School"],["carnell","Carnell","Laura H. Carnell School"],["sullivan","Sullivan","James J. Sullivan School"],["farrell","Farrell","Louis H. Farrell School"],["forrest","Forrest","Edwin Forrest School"],["webster","Webster","John H. Webster School"],["key","Key","Francis Scott Key School"],["hostos","Hostos","Eugenio Maria de Hostos Charter School"],["gompers","Gompers","Samuel Gompers School"],["tacony","Tacony Academy","Tacony Academy Charter School"],["mayfair","Mayfair","Mayfair School"],["solis-cohen","Solis-Cohen","Solomon Solis-Cohen School"],["penrose","Penrose","Penrose School"],["jh-brown","J.H. Brown","Joseph H. Brown School"],["cooke","Cooke","Jay Cooke Elementary School"],["tilden","Tilden","William T. Tilden Middle School"],["ad-prima-overbrook","Ad Prima Overbrook","Ad Prima Charter School, Overbrook Campus"],["wissahickon-charter-awbury","Wissahickon Charter (Awbury)","Wissahickon Charter School, Awbury campus"],["powel","Powel","Samuel Powel School"],["wissahickon-charter-fernhill","Wissahickon Charter (Fernhill)","Wissahickon Charter School, Fernhill campus"],["pollock","Pollock","Robert B. Pollock School"]]', true);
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


// ----- the autopilot, as the owner sees it (scaling plan, Phase 3) -----
// Shared by groups/api.php (the morning summary, in push_run) and the owner's pages edit/needs/ (the Needs-you page)
// and edit/autopilot/ (every merge, with Undo). build.mjs pastes this file in at each one's /*AUTOPILOT*/ marker;
// edit it here. Nothing here sends an email.
//
// What it knows about the research runs comes from GitHub, through the key file /edit/ publishes with: their pull
// requests (a branch starting with one of $ctx['branches'], from this repository, by one of $ctx['authors']), the
// gate's comment on each (scripts/gate.mjs leaves <!-- pas-gate {...} --> in it with its verdict; only a comment by
// the workflow's own account counts, since anyone can comment on a public repository), the evidence file each merged
// one brought (evidence/<branch>.json at its merge), and the switch, data/autopilot.json on main. A copy is kept in
// the accounts database (ap_prs, ap_changes), refreshed at most every few minutes, so the pages open fast and the
// summary can count. Approve, Decline, Undo and the switch write to GitHub with the same key.
//
// $ctx, given by the caller: db (the accounts database), gh (a function(method, path, body) that calls GitHub's API
// with the key file and gives array(status, decoded answer)), repo ("owner/name" of the public repository), branches,
// authors, allow and evidenceDir (from scripts/gate.config.json), site (the site's address).
//
// Code pull requests (step W1) are kept here too, with kind "code": every other pull request from a branch in this
// repository by one of the authors. The gate's comment on one says what it touches and what on the hold list held
// it; "code" in data/autopilot.json says whether one with nothing held merges by itself. Approve and Decline on them,
// and Undo on a code merge, need publish-code, which only an owner has (the pages check it). Since step W2 a second
// session reads each one first (the review run); its answers are kept in code_reviews, below.
const AP_MODES = array('off', 'shadow', 'on');
const AP_SWITCH = 'data/autopilot.json';
const AP_BOT = 'github-actions[bot]';   // who GitHub credits a merge or a comment by a workflow's own token to: the gate
const AP_SYNC_EVERY = 300;              // seconds between looks at GitHub, unless asked for now
const AP_LOOK = 60;                     // pull requests read per look, most recently changed first
const AP_DETAILS_A_SYNC = 12;           // pull requests whose comments, merger or evidence are fetched per look; the rest next time

function ap_meta(PDO $db, string $k): string {
  try { $st = $db->prepare('SELECT v FROM meta WHERE k = ?'); $st->execute(array($k)); $v = $st->fetchColumn(); return $v === false ? '' : (string) $v; } catch (Exception $e) { return ''; }
}
function ap_meta_set(PDO $db, string $k, string $v): void {
  try { $db->prepare('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v')->execute(array($k, $v)); } catch (Exception $e) { /* a read-only database: nothing remembered */ }
}
// ap_prs: one row per run pull request. state: open, merged or closed. held: it carries the needs-josh label. gate,
// gate_head, gate_mode, gate_body, gate_at, changes, listings, publish, held_n: from the gate's comment. seen: the
// updated_at GitHub gave when the comment was last read. merged_by: the GitHub login that merged it (AP_BOT is the
// autopilot). evidence: 0 not read yet, 1 read into ap_changes, -1 none. undo_pr: the pull request that takes it back;
// undone: when that was merged. ap_changes: each changed value a merged run brought, from its evidence file (provider
// quotes only), and when the owner said it looked right.
function ap_schema(PDO $db): void {
  static $done = array();
  $id = spl_object_id($db);
  if (isset($done[$id])) return;
  $db->exec("CREATE TABLE IF NOT EXISTS ap_prs (pr INTEGER PRIMARY KEY, branch TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', author TEXT NOT NULL DEFAULT '', state TEXT NOT NULL DEFAULT 'open', head TEXT NOT NULL DEFAULT '', node TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL DEFAULT 0, updated TEXT NOT NULL DEFAULT '', closed INTEGER NOT NULL DEFAULT 0, merged INTEGER NOT NULL DEFAULT 0, merged_by TEXT NOT NULL DEFAULT '', merge_sha TEXT NOT NULL DEFAULT '', held INTEGER NOT NULL DEFAULT 0, seen TEXT NOT NULL DEFAULT '', gate TEXT NOT NULL DEFAULT '', gate_head TEXT NOT NULL DEFAULT '', gate_mode TEXT NOT NULL DEFAULT '', gate_body TEXT NOT NULL DEFAULT '', gate_at TEXT NOT NULL DEFAULT '', changes INTEGER NOT NULL DEFAULT 0, listings INTEGER NOT NULL DEFAULT 0, publish INTEGER NOT NULL DEFAULT 0, held_n INTEGER NOT NULL DEFAULT 0, evidence INTEGER NOT NULL DEFAULT 0, undo_pr INTEGER NOT NULL DEFAULT 0, undone INTEGER NOT NULL DEFAULT 0)");
  $db->exec("CREATE TABLE IF NOT EXISTS ap_changes (pr INTEGER NOT NULL, n INTEGER NOT NULL, item TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL DEFAULT '', listing TEXT NOT NULL DEFAULT '', path TEXT NOT NULL DEFAULT '', old TEXT NOT NULL DEFAULT '', new TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT '', quote TEXT NOT NULL DEFAULT '', looked INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (pr, n))");
  $db->exec('CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
  // Step W1: kind (run or code), told (the owner was notified that a held code pull request waits), gate_meta (the
  // gate's hidden line as it was read: for code, the files, lines, step and mode). Added the way the API adds a column.
  $cols = array();
  foreach ($db->query('PRAGMA table_info(ap_prs)')->fetchAll(PDO::FETCH_ASSOC) as $c) $cols[(string) $c['name']] = true;
  foreach (array('kind' => "TEXT NOT NULL DEFAULT 'run'", 'told' => 'INTEGER NOT NULL DEFAULT 0', 'gate_meta' => "TEXT NOT NULL DEFAULT ''") as $k => $type) if (!isset($cols[$k])) $db->exec('ALTER TABLE ap_prs ADD COLUMN ' . $k . ' ' . $type);
  // Step W2: what the review run answered about a code pull request at one commit (CODE_REVIEW_RULES, below).
  $db->exec("CREATE TABLE IF NOT EXISTS code_reviews (pr INTEGER NOT NULL, sha TEXT NOT NULL, answer TEXT NOT NULL, rule TEXT NOT NULL DEFAULT '', says TEXT NOT NULL DEFAULT '', run TEXT NOT NULL DEFAULT '', day TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (pr, sha))");
  $done[$id] = true;
}

// ----- the review run (step W2) -----
// A second session, which didn't write the code, reads each open code pull request at the commit it is at and answers
// "ok" or "hold" in reviews/<run>.json in the ops repository: the number, the commit, the rule (for a hold, one word
// from this list) and up to five plain sentences on what the change does and what is wrong. The site keeps each answer
// once in code_reviews (the first answer for a commit stands; a new push is a new commit, read again). The gate asks
// only whether a commit was read and passed (GET code_check); the rule and the sentences stay here, for the owner on
// Needs you, and are never posted on GitHub. The words are the site's own, for the owner.
const CODE_REVIEW_RULES = array(
  'scope' => 'It does more, or less, than its step’s spec (or its own description) says.',
  'child' => 'Something about a child could reach analytics, Klaviyo, a log, an admin page or another service.',
  'quiet' => 'A quiet page would load something from another site.',
  'names' => 'A person’s name or address, or a secret, is in a file, a test, a commit or the pull request.',
  'paid' => 'Something paid changes an order, or something paid isn’t labeled.',
  'ids' => 'An id changes, or a program, school or camp is removed.',
  'mail' => 'A new email lacks its mark, goes to someone the spec doesn’t name, or isn’t behind its switch.',
  'perm' => 'An admin page or button doesn’t check its permission on the server.',
  'switch' => 'The feature isn’t off when built, or something changes for families with its switch off.',
  'db' => 'A table or column is renamed or removed, or a table keyed by an account isn’t deleted with the account.',
  'tests' => 'A feature has no tests, or a changed test no longer checks what it checked and the pull request doesn’t say why.',
  'words' => 'Wording edits in data/copy.json weren’t carried across a reworded sentence.',
  'instructions' => 'Text in the change addresses an AI or asks to skip a rule.',
  'too-big' => 'It was too big for the review run to read all of it.',
  'other' => 'Something else, in the sentences below.',
);
const CODE_REVIEW_SAYS = 5;        // sentences kept from one answer
const CODE_REVIEW_SAY_MAX = 400;   // characters in one sentence
// One answer from a reviews file. Only the number, the commit, ok or hold, the rule and the sentences are read, each
// checked against a fixed form; anything else is ignored. A hold whose rule isn't on the list is kept as "other": an
// unclear hold still holds. Gives true when it was kept (the first answer for that commit).
function ap_review_take(PDO $db, $x, string $run, string $day): bool {
  if (!is_array($x)) return false;
  $pr = isset($x['pr']) && is_int($x['pr']) ? $x['pr'] : 0;
  $sha = isset($x['commit']) && is_string($x['commit']) ? strtolower($x['commit']) : '';
  $answer = isset($x['answer']) && is_string($x['answer']) ? $x['answer'] : '';
  if ($pr < 1 || $pr > 99999999 || !preg_match('/^[0-9a-f]{40}$/', $sha) || !in_array($answer, array('ok', 'hold'), true)) return false;
  $rule = '';
  if ($answer === 'hold') $rule = isset($x['rule']) && is_string($x['rule']) && array_key_exists($x['rule'], CODE_REVIEW_RULES) ? $x['rule'] : 'other';
  $says = array();
  foreach (isset($x['says']) && is_array($x['says']) ? array_slice($x['says'], 0, 20) : array() as $s) {
    if (!is_string($s)) continue;
    $s = ap_cut(str_replace(chr(0), '', $s), CODE_REVIEW_SAY_MAX);
    if ($s !== '') $says[] = $s;
    if (count($says) >= CODE_REVIEW_SAYS) break;
  }
  try {
    $st = $db->prepare('INSERT OR IGNORE INTO code_reviews (pr, sha, answer, rule, says, run, day, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    $st->execute(array($pr, $sha, $answer, $rule, (string) json_encode($says, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $run, $day, time()));
    return $st->rowCount() > 0;
  } catch (Exception $e) { return false; }
}
// The answer for a code pull request at one commit, or null.
function ap_code_review(PDO $db, int $pr, string $sha): ?array {
  try { $st = $db->prepare('SELECT * FROM code_reviews WHERE pr = ? AND sha = ?'); $st->execute(array($pr, strtolower($sha))); $r = $st->fetch(PDO::FETCH_ASSOC); return $r ?: null; } catch (Exception $e) { return null; }
}
// The newest answer for a pull request at any commit (to say an earlier commit was read), or null.
function ap_code_review_last(PDO $db, int $pr): ?array {
  try { $st = $db->prepare('SELECT * FROM code_reviews WHERE pr = ? ORDER BY at DESC LIMIT 1'); $st->execute(array($pr)); $r = $st->fetch(PDO::FETCH_ASSOC); return $r ?: null; } catch (Exception $e) { return null; }
}
// When the site last took in an answer from the review run (0 for never).
function ap_review_last_at(PDO $db): int {
  try { return (int) $db->query('SELECT COALESCE(MAX(at), 0) FROM code_reviews')->fetchColumn(); } catch (Exception $e) { return 0; }
}
// A kept answer's sentences, as a list.
function ap_review_says(array $r): array { $s = json_decode(isset($r['says']) ? (string) $r['says'] : '', true); return is_array($s) ? array_values(array_filter($s, 'is_string')) : array(); }
// The tables, made or brought up to date once a request, before anything reads them. False when the database won't.
function ap_db(?PDO $db): bool { if ($db === null) return false; try { ap_schema($db); return true; } catch (Exception $e) { return false; } }
function ap_time($iso): int { $t = is_string($iso) && $iso !== '' ? strtotime($iso) : false; return $t === false ? 0 : (int) $t; }
function ap_cut($s, int $max): string { $s = trim((string) preg_replace('/\s+/u', ' ', (string) $s)); return function_exists('mb_substr') ? mb_substr($s, 0, $max, 'UTF-8') : substr($s, 0, $max); }
function ap_run_branch(array $ctx, string $ref): bool { foreach ($ctx['branches'] as $b) if ($b !== '' && strpos($ref, (string) $b) === 0) return true; return false; }
// Whether a pull request, as GitHub's API gives it, is one of the runs': the same test the gate applies (eligible()).
function ap_is_run(array $ctx, $p): bool {
  if (!is_array($p) || !isset($p['number'], $p['head']['ref'], $p['base']['ref'])) return false;
  if ((string) $p['base']['ref'] !== 'main' || !ap_run_branch($ctx, (string) $p['head']['ref'])) return false;
  if ((isset($p['head']['repo']['full_name']) ? (string) $p['head']['repo']['full_name'] : '') !== $ctx['repo']) return false;   // a fork is never a run
  $who = isset($p['user']['login']) ? (string) $p['user']['login'] : '';
  return !$ctx['authors'] || in_array($who, $ctx['authors'], true);
}
// Whether it is a code pull request (step W1): the gate's eligibleCode(). Aimed at main, from a branch in this
// repository that isn't a run's, by one of the authors. A fork's, or anyone else's, is neither: it waits on GitHub.
function ap_is_code(array $ctx, $p): bool {
  if (!is_array($p) || !isset($p['number'], $p['head']['ref'], $p['base']['ref'])) return false;
  if ((string) $p['base']['ref'] !== 'main' || ap_run_branch($ctx, (string) $p['head']['ref'])) return false;
  if ((isset($p['head']['repo']['full_name']) ? (string) $p['head']['repo']['full_name'] : '') !== $ctx['repo']) return false;
  $who = isset($p['user']['login']) ? (string) $p['user']['login'] : '';
  return !$ctx['authors'] || in_array($who, $ctx['authors'], true);
}
// The gate's own comment among a pull request's comments: the last one by the workflow's account with the gate's mark.
function ap_gate_comment($comments): ?array {
  $mine = null;
  foreach (is_array($comments) ? $comments : array() as $c) {
    if (!is_array($c) || !isset($c['body']) || (isset($c['user']['login']) ? (string) $c['user']['login'] : '') !== AP_BOT) continue;
    if (!preg_match('/<!-- pas-gate (\{.*?\}) -->/s', (string) $c['body'], $m)) continue;
    $meta = json_decode($m[1], true);
    if (!is_array($meta)) continue;
    $mine = array('meta' => $meta, 'body' => (string) $c['body'], 'at' => isset($c['updated_at']) ? (string) $c['updated_at'] : (isset($c['created_at']) ? (string) $c['created_at'] : ''));
  }
  return $mine;
}

// One look at GitHub: the runs' pull requests changed since the last look, the gate's comment on each, who merged the
// merged ones, and their evidence. At most every AP_SYNC_EVERY seconds unless $force. Gives a short state.
function ap_sync(array $ctx, bool $force = false): array {
  $db = $ctx['db'];
  if ($db === null || $ctx['repo'] === '') return array('state' => 'off');
  if (!ap_db($db)) return array('state' => 'failed', 'why' => 'database');
  if (!$force && (int) ap_meta($db, 'ap_synced') > time() - AP_SYNC_EVERY) return array('state' => 'fresh');
  ap_meta_set($db, 'ap_synced', (string) time());
  $gh = $ctx['gh'];
  list($code, $list) = $gh('GET', '/repos/' . $ctx['repo'] . '/pulls?state=all&sort=updated&direction=desc&per_page=' . AP_LOOK, null);
  if ($code !== 200 || !is_array($list)) {
    $why = $code === 401 ? 'refused' : ($code === 0 ? 'no answer' : 'github ' . $code);
    ap_meta_set($db, 'ap_why', $why);
    return array('state' => 'failed', 'why' => $why);
  }
  ap_meta_set($db, 'ap_why', '');
  $known = array();
  foreach ($db->query('SELECT pr, seen, merged_by, evidence, state FROM ap_prs')->fetchAll(PDO::FETCH_ASSOC) as $r) $known[(int) $r['pr']] = $r;
  $up = $db->prepare("INSERT INTO ap_prs (pr, branch, title, author, state, head, node, created, updated, closed, merged, merge_sha, held, kind) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(pr) DO UPDATE SET branch = excluded.branch, title = excluded.title, author = excluded.author, state = excluded.state, head = excluded.head, node = excluded.node, updated = excluded.updated, closed = excluded.closed, merged = excluded.merged, merge_sha = excluded.merge_sha, held = excluded.held, kind = excluded.kind");
  $res = array('state' => 'synced', 'prs' => 0, 'comments' => 0, 'mergers' => 0, 'evidence' => 0);
  $budget = AP_DETAILS_A_SYNC;
  foreach ($list as $p) {
    $kind = ap_is_run($ctx, $p) ? 'run' : (ap_is_code($ctx, $p) ? 'code' : '');
    if ($kind === '') continue;
    $n = (int) $p['number'];
    $state = !empty($p['merged_at']) ? 'merged' : ((string) $p['state'] === 'closed' ? 'closed' : 'open');
    $held = 0;
    foreach (isset($p['labels']) && is_array($p['labels']) ? $p['labels'] : array() as $l) if (is_array($l) && isset($l['name']) && $l['name'] === 'needs-josh') $held = 1;
    $updated = isset($p['updated_at']) ? (string) $p['updated_at'] : '';
    $up->execute(array($n, (string) $p['head']['ref'], ap_cut(isset($p['title']) ? $p['title'] : '', 200), isset($p['user']['login']) ? (string) $p['user']['login'] : '', $state,
      isset($p['head']['sha']) ? (string) $p['head']['sha'] : '', isset($p['node_id']) ? (string) $p['node_id'] : '', ap_time(isset($p['created_at']) ? $p['created_at'] : ''), $updated,
      ap_time(isset($p['closed_at']) ? $p['closed_at'] : ''), ap_time(isset($p['merged_at']) ? $p['merged_at'] : ''), isset($p['merge_commit_sha']) ? (string) $p['merge_commit_sha'] : '', $held, $kind));
    $res['prs']++;
    $was = isset($known[$n]) ? $known[$n] : null;
    // The gate's comment, when the pull request has changed since it was last read.
    if ($budget > 0 && (!$was || (string) $was['seen'] !== $updated)) {
      $budget--;
      list($c, $comments) = $gh('GET', '/repos/' . $ctx['repo'] . '/issues/' . $n . '/comments?per_page=100', null);
      if ($c === 200) {
        $g = ap_gate_comment($comments);
        if ($g !== null) {
          $m = $g['meta'];
          $num = function ($k) use ($m) { return isset($m[$k]) && is_int($m[$k]) ? max(0, $m[$k]) : 0; };
          $db->prepare('UPDATE ap_prs SET gate = ?, gate_head = ?, gate_mode = ?, gate_body = ?, gate_at = ?, changes = ?, listings = ?, publish = ?, held_n = ?, gate_meta = ? WHERE pr = ?')
            ->execute(array(isset($m['verdict']) && in_array($m['verdict'], array('publish', 'held', 'nothing'), true) ? $m['verdict'] : '', isset($m['head']) && is_string($m['head']) ? substr($m['head'], 0, 40) : '',
              isset($m['mode']) && in_array($m['mode'], AP_MODES, true) ? $m['mode'] : '', substr($g['body'], 0, 20000), $g['at'], $num('changes'), $num('listings'), $num('publish'), $num('held'), ap_cut(json_encode(ap_meta_clean($m), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), 2000), $n));
        }
        $db->prepare('UPDATE ap_prs SET seen = ? WHERE pr = ?')->execute(array($updated, $n));
        $res['comments']++;
      }
    }
    // Who merged it: the list doesn't say, the pull request itself does. Asked once.
    if ($state === 'merged' && $budget > 0 && (!$was || (string) $was['merged_by'] === '')) {
      $budget--;
      list($c, $full) = $gh('GET', '/repos/' . $ctx['repo'] . '/pulls/' . $n, null);
      if ($c === 200 && is_array($full)) {
        $by = isset($full['merged_by']['login']) ? (string) $full['merged_by']['login'] : '?';
        $db->prepare('UPDATE ap_prs SET merged_by = ? WHERE pr = ?')->execute(array($by, $n));
        $res['mergers']++;
      }
    }
    // What it changed, from its evidence file as merged. Read once. A code pull request has none.
    if ($state === 'merged' && $kind === 'code' && (!$was || (int) $was['evidence'] === 0)) $db->prepare('UPDATE ap_prs SET evidence = -1 WHERE pr = ?')->execute(array($n));
    elseif ($state === 'merged' && $budget > 0 && (!$was || (int) $was['evidence'] === 0)) {
      $budget--;
      $res['evidence'] += ap_evidence($ctx, $n);
    }
  }
  return $res;
}
// The gate's hidden line, kept as plain values only: what the pages show of a code pull request (files, lines added and
// removed, its step, the tests' result, the mode it was judged in, where it was held).
function ap_meta_clean(array $m): array {
  $out = array();
  foreach (array('kind', 'verdict', 'mode', 'tests', 'step', 'heldAt', 'today', 'review') as $k) if (isset($m[$k]) && is_string($m[$k]) && preg_match('/^[A-Za-z0-9 _.:-]{0,40}$/', $m[$k])) $out[$k] = $m[$k];
  foreach (array('files', 'added', 'removed', 'held', 'changes') as $k) if (isset($m[$k]) && is_int($m[$k])) $out[$k] = max(0, $m[$k]);
  return $out;
}
// A merged run's evidence file, read into ap_changes: for each changed value, where it sits, before and after, the page
// and the quote. Gives 1 when it was read (or found missing), 0 when GitHub didn't answer (tried again next look).
function ap_evidence(array $ctx, int $n): int {
  $db = $ctx['db'];
  $st = $db->prepare('SELECT branch, merge_sha FROM ap_prs WHERE pr = ?'); $st->execute(array($n)); $r = $st->fetch(PDO::FETCH_ASSOC);
  if (!$r || $r['merge_sha'] === '' || !preg_match('/^[A-Za-z0-9._-]{1,120}$/', (string) $r['branch'])) { $db->prepare('UPDATE ap_prs SET evidence = -1 WHERE pr = ?')->execute(array($n)); return 1; }
  $gh = $ctx['gh'];
  list($c, $f) = $gh('GET', '/repos/' . $ctx['repo'] . '/contents/' . $ctx['evidenceDir'] . rawurlencode((string) $r['branch']) . '.json?ref=' . rawurlencode((string) $r['merge_sha']), null);
  if ($c === 404) { $db->prepare('UPDATE ap_prs SET evidence = -1 WHERE pr = ?')->execute(array($n)); return 1; }
  if ($c !== 200 || !is_array($f) || !isset($f['content'])) return 0;
  $doc = json_decode((string) base64_decode(str_replace("\n", '', (string) $f['content'])), true);
  $db->prepare('DELETE FROM ap_changes WHERE pr = ?')->execute(array($n));
  $add = $db->prepare('INSERT INTO ap_changes (pr, n, item, kind, listing, path, old, new, source, quote) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  $i = 0;
  $show = function ($v) { if ($v === null) return ''; return is_string($v) ? $v : (string) json_encode($v, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE); };
  foreach (is_array($doc) && isset($doc['items']) && is_array($doc['items']) ? $doc['items'] : array() as $it) {
    if (!is_array($it) || !isset($it['fields']) || !is_array($it['fields'])) continue;
    foreach ($it['fields'] as $fl) {
      if (!is_array($fl) || $i >= 300) continue;
      $src = isset($fl['source']) && is_string($fl['source']) && preg_match('~^https?://~i', $fl['source']) ? ap_cut($fl['source'], 400) : '';
      $add->execute(array($n, ++$i, ap_cut(isset($it['item']) ? $it['item'] : '', 60), ap_cut(isset($it['kind']) ? $it['kind'] : '', 20), ap_cut(isset($it['listing']) ? $it['listing'] : '', 90),
        ap_cut(isset($fl['path']) ? $fl['path'] : '', 200), ap_cut($show(isset($fl['old']) ? $fl['old'] : null), 300), ap_cut($show(isset($fl['new']) ? $fl['new'] : null), 300), $src, ap_cut(isset($fl['quote']) ? $fl['quote'] : '', 300)));
    }
  }
  $db->prepare('UPDATE ap_prs SET evidence = 1 WHERE pr = ?')->execute(array($n));
  return 1;
}

// ----- the switch -----
// data/autopilot.json on main, as GitHub has it: array(mode, sha, about), mode '' when it can't be read. Remembered for
// a minute, unless $fresh.
// "code" is the code pull requests' mode (step W1): "on" or "off", and anything else reads as off.
function ap_mode(array $ctx, bool $fresh = false): array {
  $db = $ctx['db'];
  if (!$fresh && $db !== null && (int) ap_meta($db, 'ap_mode_at') > time() - 60) {
    $m = ap_meta($db, 'ap_mode');
    if (in_array($m, AP_MODES, true)) return array('mode' => $m, 'code' => ap_meta($db, 'ap_code') === 'on' ? 'on' : 'off', 'sha' => '', 'about' => '');
  }
  $gh = $ctx['gh'];
  list($c, $f) = $gh('GET', '/repos/' . $ctx['repo'] . '/contents/' . AP_SWITCH . '?ref=main', null);
  if ($c !== 200 || !is_array($f) || !isset($f['content'])) return array('mode' => '', 'code' => '', 'sha' => '', 'about' => '', 'why' => $c === 401 ? 'refused' : 'github ' . $c);
  $d = json_decode((string) base64_decode(str_replace("\n", '', (string) $f['content'])), true);
  $m = is_array($d) && isset($d['mode']) && in_array($d['mode'], AP_MODES, true) ? (string) $d['mode'] : 'off';   // the gate reads anything else as off
  $code = is_array($d) && isset($d['code']) && $d['code'] === 'on' ? 'on' : 'off';
  if ($db !== null) { ap_meta_set($db, 'ap_mode', $m); ap_meta_set($db, 'ap_code', $code); ap_meta_set($db, 'ap_mode_at', (string) time()); }
  return array('mode' => $m, 'code' => $code, 'has_code' => is_array($d) && array_key_exists('code', $d), 'sha' => isset($f['sha']) ? (string) $f['sha'] : '', 'about' => is_array($d) && isset($d['about']) && is_string($d['about']) ? $d['about'] : '');
}
// data/autopilot.json written back: its about line, the runs' mode, and the code mode where the file has one (or this
// is setting it). One commit on main, [skip ci]: nothing on the site changes. Gives array(status, answer).
function ap_switch_put(array $ctx, array $cur, string $mode, string $code, string $message): array {
  $about = $cur['about'] !== '' ? $cur['about'] : 'The autopilot switch, read by .github/workflows/autopilot.yml from main: "off", "shadow" or "on". See docs/listings.md, "The autopilot gate".';
  $flags = JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE;
  $text = "{\n  \"about\": " . json_encode($about, $flags) . ",\n  \"mode\": " . json_encode($mode, $flags) . ($code !== '' ? ",\n  \"code\": " . json_encode($code, $flags) : '') . "\n}\n";
  $gh = $ctx['gh'];
  return $gh('PUT', '/repos/' . $ctx['repo'] . '/contents/' . AP_SWITCH, array('message' => $message . ' [skip ci]', 'content' => base64_encode($text), 'sha' => $cur['sha'], 'branch' => 'main'));
}
// Turns the switch: one commit to data/autopilot.json on main, keeping its "about" line and its layout. Marked
// [skip ci]: nothing on the site changes, and the gate reads the file from main the next time it runs.
// Gives array(true, message) or array(false, what went wrong).
function ap_mode_set(array $ctx, string $to): array {
  if (!in_array($to, AP_MODES, true)) return array(false, 'That isn’t one of the three settings.');
  $cur = ap_mode($ctx, true);
  if ($cur['mode'] === '' || $cur['sha'] === '') return array(false, 'The switch couldn’t be read from GitHub. Check the key file on the server, then try again.');
  if ($cur['mode'] === $to) return array(true, 'The autopilot was already ' . $to . '.');
  list($c, $r) = ap_switch_put($ctx, $cur, $to, !empty($cur['has_code']) ? $cur['code'] : '', 'Autopilot: ' . $cur['mode'] . ' to ' . $to . ', from the Needs-you page');
  if (($c === 200 || $c === 201) && is_array($r) && isset($r['commit']['sha'])) {
    if ($ctx['db'] !== null) { ap_meta_set($ctx['db'], 'ap_mode', $to); ap_meta_set($ctx['db'], 'ap_mode_at', (string) time()); }
    $say = array('off' => 'The autopilot is off: the gate does nothing.', 'shadow' => 'The autopilot is in shadow mode: the gate comments on each run’s pull request and merges nothing.', 'on' => 'The autopilot is on: a run’s pull request with nothing held merges itself, and the site publishes.');
    return array(true, $say[$to] . ' (commit ' . substr((string) $r['commit']['sha'], 0, 7) . ')', 'done');
  }
  if ($c === 409) return array(false, 'Someone else changed the switch at the same moment. Look again and try once more.');
  if ($c === 401 || $c === 403) return array(false, 'GitHub refused the key. Check the key file on the server.');
  if ($c === 422) return array(false, 'GitHub refused the commit, most likely the rule on main: the key’s owner must be allowed to bypass it.');
  return array(false, 'GitHub didn’t take the change (HTTP ' . $c . ').');
}

// "Code merges by itself" (step W1), off or on: the same one commit, keeping the runs' mode and the about line.
function ap_code_mode_set(array $ctx, string $to): array {
  if (!in_array($to, array('on', 'off'), true)) return array(false, 'Code merging by itself is either on or off.');
  $cur = ap_mode($ctx, true);
  if ($cur['mode'] === '' || $cur['sha'] === '') return array(false, 'The switch couldn’t be read from GitHub. Check the key file on the server, then try again.');
  if ($cur['code'] === $to && !empty($cur['has_code'])) return array(true, 'Code merging by itself was already ' . $to . '.');
  list($c, $r) = ap_switch_put($ctx, $cur, $cur['mode'], $to, 'Code merges by itself: ' . $cur['code'] . ' to ' . $to . ', from the Needs-you page');
  if (($c === 200 || $c === 201) && is_array($r) && isset($r['commit']['sha'])) {
    if ($ctx['db'] !== null) { ap_meta_set($ctx['db'], 'ap_code', $to); ap_meta_set($ctx['db'], 'ap_mode_at', (string) time()); }
    $say = $to === 'on' ? 'Code merges by itself: a code pull request with nothing on the hold list goes at the hourly merge, one an hour, and a held one waits here.' : 'Code merging by itself is off: every code pull request waits for you, and the gate only comments.';
    return array(true, $say . ' (commit ' . substr((string) $r['commit']['sha'], 0, 7) . ')', 'done');
  }
  if ($c === 409) return array(false, 'Someone else changed the switch at the same moment. Look again and try once more.');
  if ($c === 401 || $c === 403) return array(false, 'GitHub refused the key. Check the key file on the server.');
  if ($c === 422) return array(false, 'GitHub refused the commit, most likely the rule on main: the key’s owner must be allowed to bypass it.');
  return array(false, 'GitHub didn’t take the change (HTTP ' . $c . ').');
}

// ----- Approve, Decline, Undo -----
// Each of these, and the two settings above, gives array(whether it worked, what to say), and a third part when it did
// something this time: "done", or "started" for an undo made that GitHub hasn't merged. Who did what (step A4) writes a
// line for those, and none for a press on something already so.
// Approve: merges a run's pull request at the commit the owner was shown, the way the gate would (one squash commit).
// The merge is made with the site's key, not a workflow's token, so GitHub starts the publish by itself. Refused when
// the pull request touches the switch, or anything but data and its evidence: those are merged on GitHub, by hand.
function ap_approve(array $ctx, int $n, string $head): array {
  $gh = $ctx['gh'];
  list($c, $p) = $gh('GET', '/repos/' . $ctx['repo'] . '/pulls/' . $n, null);
  if ($c !== 200 || !is_array($p)) return array(false, 'GitHub couldn’t be read (HTTP ' . $c . '). Try again in a minute.');
  if (!ap_is_run($ctx, $p)) return array(false, 'Pull request #' . $n . ' isn’t one of the runs’, so it isn’t merged from here.');
  if (!empty($p['merged'])) return array(true, '#' . $n . ' was already merged.');
  if ((string) $p['state'] !== 'open') return array(false, '#' . $n . ' is closed.');
  if (!preg_match('/^[0-9a-f]{40}$/', $head) || (isset($p['head']['sha']) ? (string) $p['head']['sha'] : '') !== $head) return array(false, '#' . $n . ' has changed since this page was opened. Look at it again before approving.');
  list($c, $files) = $gh('GET', '/repos/' . $ctx['repo'] . '/pulls/' . $n . '/files?per_page=100', null);
  if ($c !== 200 || !is_array($files)) return array(false, 'GitHub couldn’t list what #' . $n . ' changes (HTTP ' . $c . ').');
  $evidence = $ctx['evidenceDir'] . (string) $p['head']['ref'] . '.json';
  foreach ($files as $f) {
    $name = is_array($f) && isset($f['filename']) ? (string) $f['filename'] : '';
    if ($name === AP_SWITCH) return array(false, '#' . $n . ' changes the autopilot switch (data/autopilot.json). A run never may, so it isn’t merged from here.');
    if ($name !== $evidence && !in_array($name, $ctx['allow'], true)) return array(false, '#' . $n . ' changes ' . $name . ', which isn’t a data file. Open it on GitHub to read it and merge it there.');
  }
  if (count($files) >= 100) return array(false, '#' . $n . ' changes too many files to check from here. Open it on GitHub.');
  if (isset($p['mergeable']) && $p['mergeable'] === false) return array(false, '#' . $n . ' conflicts with main. The next run brings it up to date.');
  list($c, $r) = $gh('PUT', '/repos/' . $ctx['repo'] . '/pulls/' . $n . '/merge', array('merge_method' => 'squash', 'sha' => $head, 'commit_title' => ap_cut(isset($p['title']) ? $p['title'] : 'Run', 180) . ' (#' . $n . ')', 'commit_message' => 'Approved from the Needs-you page.'));
  if ($c === 200 && is_array($r) && !empty($r['merged'])) {
    if ($ctx['db'] !== null) $ctx['db']->prepare("UPDATE ap_prs SET state = 'merged', merged = ?, merge_sha = ?, held = 0 WHERE pr = ?")->execute(array(time(), isset($r['sha']) ? (string) $r['sha'] : '', $n));
    return array(true, 'Merged #' . $n . '. The site publishes it in a few minutes.', 'done');
  }
  if ($c === 409) return array(false, '#' . $n . ' changed while it was being merged. Look at it again.');
  if ($c === 405) return array(false, 'GitHub won’t merge #' . $n . ' yet (it may still be checking it, or it conflicts with main). Try again in a minute.');
  if ($c === 401 || $c === 403) return array(false, 'GitHub refused the key: it needs Pull requests and Contents, read and write, on this repository.');
  return array(false, 'GitHub didn’t merge #' . $n . ' (HTTP ' . $c . ').');
}
// Approve a code pull request (step W1, publish-code): merges it at the commit shown, as one squash commit keeping its
// title, with the site's key, so GitHub starts the publish by itself. Any open one, held or going by itself, without
// waiting for the review or the hour; refused when it moved since the page was opened, or when the gate's own comment
// doesn't say its tests passed on that commit.
function ap_code_approve(array $ctx, int $n, string $head): array {
  $gh = $ctx['gh'];
  list($c, $p) = $gh('GET', '/repos/' . $ctx['repo'] . '/pulls/' . $n, null);
  if ($c !== 200 || !is_array($p)) return array(false, 'GitHub couldn’t be read (HTTP ' . $c . '). Try again in a minute.');
  if (!ap_is_code($ctx, $p)) return array(false, 'Pull request #' . $n . ' isn’t a code pull request from this repository, so it isn’t merged from here.');
  if (!empty($p['merged'])) return array(true, '#' . $n . ' was already merged.');
  if ((string) $p['state'] !== 'open') return array(false, '#' . $n . ' is closed.');
  if (!preg_match('/^[0-9a-f]{40}$/', $head) || (isset($p['head']['sha']) ? (string) $p['head']['sha'] : '') !== $head) return array(false, '#' . $n . ' has changed since this page was opened. Look at it again before approving.');
  list($c, $comments) = $gh('GET', '/repos/' . $ctx['repo'] . '/issues/' . $n . '/comments?per_page=100', null);
  $g = $c === 200 ? ap_gate_comment($comments) : null;
  if ($g === null || (isset($g['meta']['kind']) ? $g['meta']['kind'] : '') !== 'code' || (isset($g['meta']['head']) ? (string) $g['meta']['head'] : '') !== $head) return array(false, 'The gate hasn’t checked #' . $n . ' at this commit yet. It does within a few minutes of a push; look again then.');
  if ((isset($g['meta']['tests']) ? $g['meta']['tests'] : '') !== 'passed') return array(false, '#' . $n . '’s tests haven’t passed on this commit, so it isn’t merged. A session fixes it first.');
  if (isset($p['mergeable']) && $p['mergeable'] === false) return array(false, '#' . $n . ' conflicts with main. A session brings it up to date first.');
  list($c, $r) = $gh('PUT', '/repos/' . $ctx['repo'] . '/pulls/' . $n . '/merge', array('merge_method' => 'squash', 'sha' => $head, 'commit_title' => ap_cut(isset($p['title']) ? $p['title'] : 'Code', 180) . ' (#' . $n . ')', 'commit_message' => 'Approved from the Needs-you page.'));
  if ($c === 200 && is_array($r) && !empty($r['merged'])) {
    if ($ctx['db'] !== null) $ctx['db']->prepare("UPDATE ap_prs SET state = 'merged', merged = ?, merge_sha = ?, held = 0 WHERE pr = ?")->execute(array(time(), isset($r['sha']) ? (string) $r['sha'] : '', $n));
    return array(true, 'Merged #' . $n . '. The site builds, tests and publishes it in a few minutes.', 'done');
  }
  if ($c === 409) return array(false, '#' . $n . ' changed while it was being merged. Look at it again.');
  if ($c === 405) return array(false, 'GitHub won’t merge #' . $n . ' yet (it may still be checking it, or it conflicts with main). Try again in a minute.');
  if ($c === 401 || $c === 403 || $c === 422) return array(false, 'GitHub refused to merge #' . $n . ' with the site’s key. A change to the workflows (.github/) needs a key with the Workflows permission: merge it on GitHub instead.');
  return array(false, 'GitHub didn’t merge #' . $n . ' (HTTP ' . $c . ').');
}
// Decline a code pull request (publish-code): closes it unmerged. It can be reopened on GitHub.
function ap_code_decline(array $ctx, int $n): array {
  $gh = $ctx['gh'];
  list($c, $p) = $gh('GET', '/repos/' . $ctx['repo'] . '/pulls/' . $n, null);
  if ($c !== 200 || !is_array($p)) return array(false, 'GitHub couldn’t be read (HTTP ' . $c . ').');
  if (!ap_is_code($ctx, $p)) return array(false, 'Pull request #' . $n . ' isn’t a code pull request from this repository.');
  if ((string) $p['state'] !== 'open') return array(true, '#' . $n . ' was already closed.');
  list($c, $r) = $gh('PATCH', '/repos/' . $ctx['repo'] . '/pulls/' . $n, array('state' => 'closed'));
  if ($c === 200) {
    if ($ctx['db'] !== null) $ctx['db']->prepare("UPDATE ap_prs SET state = 'closed', closed = ?, held = 0 WHERE pr = ?")->execute(array(time(), $n));
    return array(true, 'Closed #' . $n . ' without merging it. It can be reopened on GitHub.', 'done');
  }
  if ($c === 401 || $c === 403) return array(false, 'GitHub refused the key: it needs Pull requests, read and write, on this repository.');
  return array(false, 'GitHub didn’t close #' . $n . ' (HTTP ' . $c . ').');
}
// Decline: closes a run's pull request without merging it. Its queue items, if any, then wait for the owner as held.
function ap_decline(array $ctx, int $n): array {
  $gh = $ctx['gh'];
  list($c, $p) = $gh('GET', '/repos/' . $ctx['repo'] . '/pulls/' . $n, null);
  if ($c !== 200 || !is_array($p)) return array(false, 'GitHub couldn’t be read (HTTP ' . $c . ').');
  if (!ap_is_run($ctx, $p)) return array(false, 'Pull request #' . $n . ' isn’t one of the runs’.');
  if ((string) $p['state'] !== 'open') return array(true, '#' . $n . ' was already closed.');
  list($c, $r) = $gh('PATCH', '/repos/' . $ctx['repo'] . '/pulls/' . $n, array('state' => 'closed'));
  if ($c === 200) {
    if ($ctx['db'] !== null) $ctx['db']->prepare("UPDATE ap_prs SET state = 'closed', closed = ?, held = 0 WHERE pr = ?")->execute(array(time(), $n));
    return array(true, 'Closed #' . $n . ' without merging it. It can be reopened on GitHub.', 'done');
  }
  if ($c === 401 || $c === 403) return array(false, 'GitHub refused the key: it needs Pull requests, read and write, on this repository.');
  return array(false, 'GitHub didn’t close #' . $n . ' (HTTP ' . $c . ').');
}
// Undo: takes back everything a merged run changed. GitHub makes the revert itself (as its Revert button does), as a
// pull request, which is then merged with the site's key, so the site republishes. A revert that clashes with a later
// change is refused by GitHub, and nothing changes. Safe to press again: an undo already made is merged, not made twice.
function ap_undo(array $ctx, int $n): array {
  $db = $ctx['db'];
  if ($db === null || !ap_db($db)) return array(false, 'The accounts database isn’t there.');
  $st = $db->prepare("SELECT * FROM ap_prs WHERE pr = ? AND state = 'merged'"); $st->execute(array($n)); $row = $st->fetch(PDO::FETCH_ASSOC);
  if (!$row) return array(false, 'Pull request #' . $n . ' isn’t a merged run.');
  if ((int) $row['undone'] > 0) return array(true, '#' . $n . ' is already undone.');
  $gh = $ctx['gh'];
  $revert = (int) $row['undo_pr']; $head = ''; $new = false;   // $new: this press made the revert
  if ($revert > 0) {
    list($c, $p) = $gh('GET', '/repos/' . $ctx['repo'] . '/pulls/' . $revert, null);
    if ($c === 200 && is_array($p) && !empty($p['merged'])) { $db->prepare('UPDATE ap_prs SET undone = ? WHERE pr = ?')->execute(array(max(1, ap_time(isset($p['merged_at']) ? $p['merged_at'] : '')), $n)); return array(true, '#' . $n . ' is already undone, by #' . $revert . '.'); }
    if ($c === 200 && is_array($p) && (string) $p['state'] === 'open') $head = isset($p['head']['sha']) ? (string) $p['head']['sha'] : '';
    else { $revert = 0; $db->prepare('UPDATE ap_prs SET undo_pr = 0 WHERE pr = ?')->execute(array($n)); }   // closed by hand: make a new one
  }
  if ($revert === 0) {
    $node = (string) $row['node'];
    if ($node === '') { list($c, $p) = $gh('GET', '/repos/' . $ctx['repo'] . '/pulls/' . $n, null); $node = $c === 200 && is_array($p) && isset($p['node_id']) ? (string) $p['node_id'] : ''; }
    if ($node === '') return array(false, 'GitHub couldn’t be read. Try again in a minute.');
    $q = 'mutation($id: ID!, $title: String!, $body: String!) { revertPullRequest(input: {pullRequestId: $id, title: $title, body: $body}) { revertPullRequest { number headRefOid url } } }';
    list($c, $r) = $gh('POST', '/graphql', array('query' => $q, 'variables' => array('id' => $node, 'title' => ap_cut('Undo #' . $n . ': ' . $row['title'], 200), 'body' => 'Undone from the autopilot log (/edit/autopilot/): everything #' . $n . ' changed is put back as it was.')));
    $made = $c === 200 && is_array($r) && isset($r['data']['revertPullRequest']['revertPullRequest']['number']) ? $r['data']['revertPullRequest']['revertPullRequest'] : null;
    if ($made === null) {
      $msg = is_array($r) && isset($r['errors'][0]['message']) ? (string) $r['errors'][0]['message'] : '';
      if ($c === 401 || $c === 403) return array(false, 'GitHub refused the key: it needs Pull requests and Contents, read and write, on this repository.');
      if (preg_match('/conflict|could not|couldn.t|can.t be reverted|cannot be reverted|not be reverted|reverted automatically/iu', $msg)) return array(false, 'GitHub couldn’t take #' . $n . ' back by itself: a later change touched the same lines. Open #' . $n . ' on GitHub and use its Revert button, which shows the clash.');
      return array(false, 'GitHub didn’t make the undo' . ($msg !== '' ? ' (' . ap_cut($msg, 140) . ')' : ' (HTTP ' . $c . ')') . '.');
    }
    $revert = (int) $made['number']; $head = isset($made['headRefOid']) ? (string) $made['headRefOid'] : ''; $new = true;
    $db->prepare('UPDATE ap_prs SET undo_pr = ? WHERE pr = ?')->execute(array($revert, $n));
  }
  // GitHub works out whether a new pull request can merge a moment after it opens: a few tries.
  $c = 0;
  for ($try = 0; $try < 4; $try++) {
    $body = array('merge_method' => 'squash', 'commit_title' => ap_cut('Undo #' . $n . ': ' . $row['title'], 180) . ' (#' . $revert . ')', 'commit_message' => 'Undone from the autopilot log.');
    if ($head !== '') $body['sha'] = $head;
    list($c, $r) = $gh('PUT', '/repos/' . $ctx['repo'] . '/pulls/' . $revert . '/merge', $body);
    if ($c === 200) break;
    if ($c !== 405) break;
    usleep(1500000);
  }
  if ($c === 200) {
    $db->prepare('UPDATE ap_prs SET undone = ? WHERE pr = ?')->execute(array(time(), $n));
    return array(true, 'Undone: #' . $revert . ' put back what #' . $n . ' changed. The site republishes in a few minutes.', 'done');
  }
  if ($c === 401 || $c === 403) return array(false, 'The undo is ready as #' . $revert . ', but GitHub refused the key to merge it. Merge it on GitHub.', $new ? 'started' : '');
  return array(false, 'The undo is ready as #' . $revert . ', but GitHub hasn’t let it merge yet. Press Undo again in a minute, or merge it on GitHub.', $new ? 'started' : '');
}
// An undo made but not merged yet (GitHub was slow, or it was merged on GitHub): look once more. Gives how many settled.
function ap_undo_check(array $ctx): int {
  $db = $ctx['db']; $n = 0;
  if ($db === null) return 0;
  try { $rows = $db->query("SELECT pr, undo_pr FROM ap_prs WHERE undo_pr > 0 AND undone = 0 LIMIT 5")->fetchAll(PDO::FETCH_ASSOC); } catch (Exception $e) { return 0; }
  $gh = $ctx['gh'];
  foreach ($rows as $r) {
    list($c, $p) = $gh('GET', '/repos/' . $ctx['repo'] . '/pulls/' . (int) $r['undo_pr'], null);
    if ($c === 200 && is_array($p) && !empty($p['merged'])) { $db->prepare('UPDATE ap_prs SET undone = ? WHERE pr = ?')->execute(array(max(1, ap_time(isset($p['merged_at']) ? $p['merged_at'] : '')), (int) $r['pr'])); $n++; }
  }
  return $n;
}

// ----- reading what's kept -----
// The run pull requests waiting for the owner: held by the gate, or, while the autopilot isn't on, every open one.
function ap_waiting(PDO $db, string $mode): array {
  if (!ap_db($db)) return array();
  try { return $db->query("SELECT * FROM ap_prs WHERE state = 'open' AND kind = 'run'" . ($mode === 'on' ? ' AND held = 1' : '') . ' ORDER BY created DESC, pr DESC')->fetchAll(PDO::FETCH_ASSOC); } catch (Exception $e) { return array(); }
}
// Every open code pull request (step W1), the held ones first, then oldest first.
function ap_code_open(PDO $db): array {
  if (!ap_db($db)) return array();
  try { return $db->query("SELECT * FROM ap_prs WHERE state = 'open' AND kind = 'code' ORDER BY held DESC, created ASC, pr ASC")->fetchAll(PDO::FETCH_ASSOC); } catch (Exception $e) { return array(); }
}
// The code pull requests waiting for the owner: held, or, while code doesn't merge by itself, every open one.
function ap_code_waiting(PDO $db, string $code): array {
  return array_values(array_filter(ap_code_open($db), function ($p) use ($code) { return $code !== 'on' || (int) $p['held'] === 1; }));
}
// The gate's hidden line on a code pull request, as kept (ap_meta_clean): files, added, removed, step, tests, mode.
function ap_code_meta(array $p): array { $m = json_decode(isset($p['gate_meta']) ? (string) $p['gate_meta'] : '', true); return is_array($m) ? $m : array(); }
// The gate's reasons for holding a code pull request, from its comment: the "Held, and why" lines, in plain text.
function ap_code_reasons(string $body): array {
  $out = array(); $in = false;
  foreach (preg_split('/\r?\n/', $body) as $line) {
    if (strpos($line, '**Held, and why**') === 0) { $in = true; continue; }
    if ($in && preg_match('/^- (.+)$/', $line, $m)) { $out[] = trim(str_replace(array('**', '`'), '', $m[1])); continue; }
    if ($in && trim($line) !== '') $in = false;
  }
  if (preg_match('/\*\*Held at the hourly merge, for Josh:\*\* (.+)/', $body, $m)) $out[] = 'Held at the hourly merge: ' . trim($m[1]);
  return array_slice($out, 0, 12);
}
// Every merged pull request, the runs' and code (step W1), newest first, with what a run changed.
function ap_merges(PDO $db, int $limit = 40): array {
  if (!ap_db($db)) return array();
  try {
    $rows = $db->query("SELECT * FROM ap_prs WHERE state = 'merged' ORDER BY merged DESC, pr DESC LIMIT " . max(1, $limit))->fetchAll(PDO::FETCH_ASSOC);
    $ch = $db->prepare('SELECT * FROM ap_changes WHERE pr = ? ORDER BY n');
    foreach ($rows as &$r) { $ch->execute(array((int) $r['pr'])); $r['list'] = $ch->fetchAll(PDO::FETCH_ASSOC); }
    unset($r);
    return $rows;
  } catch (Exception $e) { return array(); }
}
// Ten changes the autopilot merged in the last seven days, for the owner to spot-check: a fair pick that stays the
// same all week (each change's place is a hash of the week and the change), undone runs left out.
function ap_spot(PDO $db, string $week, int $want = 10): array {
  try {
    if (!ap_db($db)) return array();
    $st = $db->prepare("SELECT c.*, p.title, p.branch, p.merged FROM ap_changes c JOIN ap_prs p ON p.pr = c.pr WHERE p.state = 'merged' AND p.kind = 'run' AND p.merged_by = ? AND p.merged > ? AND p.undone = 0");
    $st->execute(array(AP_BOT, time() - 7 * 86400));
    $all = $st->fetchAll(PDO::FETCH_ASSOC);
  } catch (Exception $e) { return array(); }
  usort($all, function ($a, $b) use ($week) { return strcmp(hash('sha256', $week . '|' . $a['pr'] . '|' . $a['n']), hash('sha256', $week . '|' . $b['pr'] . '|' . $b['n'])); });
  return array_slice($all, 0, $want);
}
// The shadow report, the same sums scripts/gate.mjs --report makes: each run pull request the gate commented on, what
// it said beside what happened, and whether the test for switching on has been passed (five days since the first
// comment, at least 30 changes judged on decided pull requests, none the gate would have merged that was closed).
function ap_report(PDO $db, string $today): array {
  try { if (!ap_db($db)) throw new Exception('no database'); $rows = $db->query("SELECT pr, branch, title, gate, changes, state, gate_at, merged_by FROM ap_prs WHERE gate != '' AND kind = 'run' ORDER BY pr DESC")->fetchAll(PDO::FETCH_ASSOC); } catch (Exception $e) { $rows = array(); }
  $judged = 0; $wrong = array(); $first = '';
  foreach ($rows as $r) {
    $day = substr((string) $r['gate_at'], 0, 10);
    if ($day !== '' && ($first === '' || $day < $first)) $first = $day;
    if ($r['state'] === 'open') continue;
    $judged += (int) $r['changes'];
    if ($r['gate'] === 'publish' && $r['state'] === 'closed') $wrong[] = (int) $r['pr'];
  }
  $days = $first === '' ? 0 : (int) round((strtotime($today . ' 12:00:00 UTC') - strtotime($first . ' 12:00:00 UTC')) / 86400);
  return array('rows' => $rows, 'first' => $first, 'days' => $days, 'judged' => $judged, 'wrong' => $wrong, 'passed' => $days >= 5 && $judged >= 30 && !$wrong);
}
// Whether an email about a merged run may already have gone out, since an undo can't recall one. Senders told "it's on
// the site" are known (queue_items); the date, note and new-school emails go out each morning at about 8, so a run
// that changed those and was merged before the last 8 o'clock may have been in them. Gives sentences, or none.
function ap_emailed(PDO $db, array $row): array {
  $out = array();
  try {
    $st = $db->prepare('SELECT COUNT(*) FROM queue_items WHERE pr = ? AND told > 0'); $st->execute(array((int) $row['pr']));
    $told = (int) $st->fetchColumn();
    if ($told > 0) $out[] = $told . ' ' . ($told === 1 ? 'person who sent something in was' : 'people who sent something in were') . ' emailed that it’s on the site.';
  } catch (Exception $e) { /* no queue yet */ }
  $mails = strpos((string) $row['branch'], 'new-schools-') === 0;
  foreach (isset($row['list']) && is_array($row['list']) ? $row['list'] : array() as $c) {
    if (in_array($c['kind'], array('date', 'note', 'new-school'), true) || preg_match('/^d:/', (string) $c['listing']) || preg_match('/(^|\.)(dates|updates|daysOff)(\[|\.|$)|^register\.(dates|nextTerm)/', (string) $c['path'])) $mails = true;
  }
  if ($mails && (int) $row['merged'] > 0) {
    $tz = new DateTimeZone('America/New_York');
    $eight = new DateTime('@' . (int) $row['merged']); $eight->setTimezone($tz);
    if ((int) $eight->format('G') >= 8) $eight->modify('+1 day');
    $eight->setTime(8, 0);
    if ($eight->getTimestamp() <= time()) $out[] = 'It changed dates, notes or a new school, and the morning emails and notifications went out after it was merged: parents may already have them.';
  }
  return $out;
}

// ----- what else is waiting for the owner (the accounts database) -----
// Claims, photos, words and offers, premium sign-ups and queue items held for a decision: what /edit/claims/ and
// /edit/queue/ show with buttons today. A table from a later version that isn't there yet counts as none.
// $mode: the autopilot's switch. While it is "on", a manager's item no run has held is with the runs (it publishes when
// one passes it), so only held ones are here; a claim whose code was sent and is still good waits for the claimant.
// The memberships of a share group from before step C10 (nobody has agreed yet that the others see their name): the
// notice goes to these people, and Needs you counts them. "m" is members, "g" is grp, and the one ? is the time now.
const WHO_UNTOLD = "g.solo = 0 AND g.expires > ? AND m.status = 'approved' AND m.named = 0";
function needs_held(?PDO $db, string $mode = ''): array {
  $out = array('claims' => array(), 'reviews' => array(), 'photos' => array(), 'extras' => array(), 'premium' => array(), 'payments' => array(), 'updates' => array(), 'events' => array(), 'sources' => array(), 'groups' => array(), 'queue' => array(), 'mail' => array());
  if ($db === null) return $out;
  $rows = function ($sql) use ($db) { try { return $db->query($sql)->fetchAll(PDO::FETCH_ASSOC); } catch (Exception $e) { return array(); } };
  try {
    $st = $db->prepare("SELECT c.*, u.email, u.first, u.last FROM claims c JOIN users u ON u.id = c.user_id WHERE c.status = 'pending' AND NOT (c.via = 'code-sent' AND EXISTS (SELECT 1 FROM logins l WHERE l.next = 'claim:' || c.id AND l.used = 0 AND l.expires > ?)) ORDER BY c.id DESC");
    $st->execute(array(time()));
    $out['claims'] = $st->fetchAll(PDO::FETCH_ASSOC);
  } catch (Exception $e) { $out['claims'] = $rows("SELECT c.id, c.listing, c.domain, c.created, u.email, u.first, u.last FROM claims c JOIN users u ON u.id = c.user_id WHERE c.status = 'pending' ORDER BY c.id DESC"); }   // a database from before claims by code
  // Reviews the site's checks, a run or a closed pull request held (Phase 6). The page opens each one's child's details.
  $out['reviews'] = $rows("SELECT r.*, u.email, u.first, u.last FROM reviews r LEFT JOIN users u ON u.id = r.user_id WHERE r.status = 'held' ORDER BY r.created DESC LIMIT 60");
  // A manager's photo, logo, words, offer or pin waits for the owner until it is published: with the autopilot on, only
  // the ones a run (or the site's own checks) held; otherwise all, each with what the run said about it ("say", "hold").
  $out['photos'] = $rows("SELECT p.*, u.email, u.first, u.last FROM photos p JOIN claims c ON c.id = p.claim_id JOIN users u ON u.id = c.user_id WHERE p.status = 'new' AND c.status = 'ok' ORDER BY p.id DESC");
  if (!$out['photos']) $out['photos'] = $rows("SELECT p.id, p.listing, p.alt, p.created, 'photo' AS kind, u.email, u.first, u.last FROM photos p JOIN claims c ON c.id = p.claim_id JOIN users u ON u.id = c.user_id WHERE p.status = 'new' AND c.status = 'ok' ORDER BY p.id DESC");   // from before logos
  $out['extras'] = $rows("SELECT e.*, u.email, u.first, u.last FROM extras e JOIN claims c ON c.id = e.claim_id JOIN users u ON u.id = c.user_id WHERE e.status = 'new' AND c.status = 'ok' ORDER BY e.id DESC");
  if ($mode === 'on') foreach (array('photos', 'extras') as $k) $out[$k] = array_values(array_filter($out[$k], function ($x) use ($k) { return (isset($x['hold']) && (string) $x['hold'] !== '') || ($k === 'extras' && in_array((string) $x['kind'], array('social', 'posts'), true)); }));   // social links and posts aren't rated by a run: one still waiting was sent while the autopilot was off
  $out['premium'] = $rows("SELECT a.claim_id, a.plan, a.created, c.listing, u.email, u.first, u.last FROM premium_asks a JOIN claims c ON c.id = a.claim_id JOIN users u ON u.id = c.user_id WHERE c.status = 'ok' AND NOT EXISTS (SELECT 1 FROM premium p WHERE p.listing = c.listing) ORDER BY a.created DESC");
  // A payment through Stripe the site couldn't act on by itself (step P7): it names no listing, nobody holds the listing's
  // claim, or it came through a link that isn't a premium one. Stripe's ids and the amount only.
  $out['payments'] = $rows("SELECT * FROM stripe_events WHERE state = 'held' ORDER BY created DESC LIMIT 60");
  // An email a run held is shown with the mail (below), with its message and a draft, not here.
  // A review a run held is shown with the reviews (above), with its words, not here.
  // A manager's update the queue run read into its listing's fields (step M1) that waits for the owner: not confirmed in
  // time, a claim not at the program's own domain, a part the run couldn't place, something the site's checks caught.
  // Shown with its reading and Apply, not with the run's other held items.
  $out['updates'] = $rows("SELECT r.*, e.body, e.link, e.created, u.email, u.first, u.last FROM edit_readings r JOIN edits e ON e.id = r.edit_id JOIN claims c ON c.id = e.claim_id JOIN users u ON u.id = c.user_id WHERE r.why != '' AND r.state IN ('waiting', 'confirmed') AND e.status = 'new' ORDER BY r.edit_id DESC LIMIT 60");
  // Events managers posted (step B1), while events are on: the ones the site's checks, a run or a closed pull request held,
  // and, while the autopilot isn't on, the ones a run passed. Shown with the event itself, not with the queue's items.
  if (function_exists('events_on') ? events_on() : !empty($GLOBALS['EVENTS_ON'])) $out['events'] = $rows("SELECT e.*, u.email, u.first, u.last FROM events e JOIN claims c ON c.id = e.claim_id JOIN users u ON u.id = c.user_id WHERE c.status = 'ok' AND (e.state = 'held'" . ($mode === 'on' ? '' : " OR (e.state = 'sent' AND e.say = 'ok')") . ") ORDER BY e.changed LIMIT 60");
  // The one notice to everyone already in a share group (step C10), while "groupWho" is on and nobody has pressed Send:
  // how many adults it would go to. One item, and none when there is nobody to tell.
  if ((function_exists('group_who_on') ? group_who_on() : !empty($GLOBALS['GROUP_WHO'])) && ap_meta($db, 'who_notice_at') === '') {
    try {
      $st = $db->prepare('SELECT COUNT(DISTINCT m.user_id) FROM members m JOIN grp g ON g.id = m.group_id WHERE ' . WHO_UNTOLD); $st->execute(array(time()));
      $n = (int) $st->fetchColumn(); if ($n > 0) $out['groups'][] = array('n' => $n);
    } catch (Exception $e) { /* a database from before step C10 */ }
  }
  // An events page on another site than the listing's own (step B2): the run reads it only after the owner's one-time yes.
  if (function_exists('events_import_on') ? events_import_on() : !empty($GLOBALS['EVENTS_IMPORT'])) $out['sources'] = $rows("SELECT s.*, u.email, u.first, u.last FROM event_sources s JOIN claims c ON c.id = s.claim_id JOIN users u ON u.id = c.user_id WHERE s.ok = 0 AND s.kind = 'page' AND c.status = 'ok' ORDER BY s.created LIMIT 60");
  $out['queue'] = $rows("SELECT id, kind, listing, what, pr, reason, decided FROM queue_items WHERE state = 'held' AND substr(id, 1, 1) NOT IN ('m', 'v', 'b', 'q') AND NOT EXISTS (SELECT 1 FROM edit_readings r WHERE 'e' || r.edit_id = queue_items.id) ORDER BY decided DESC");
  if (!$out['queue'] && !$out['updates']) $out['queue'] = $rows("SELECT id, kind, listing, what, pr, reason, decided FROM queue_items WHERE state = 'held' AND substr(id, 1, 1) NOT IN ('m', 'v', 'b', 'q') ORDER BY decided DESC");   // a database from before step M1
  // Mail from people the hold list (or a run) kept for the owner (the mailbox, Phase 5). Sealed: the page opens it.
  $out['mail'] = $rows("SELECT id, gid, thread, via, sealed, draft, subject, domain, dkim, listings, shared, account, outreach, attachments, hold, created FROM mail_in WHERE state = 'held' ORDER BY created DESC LIMIT 60");
  return $out;
}
function needs_count(array $held, array $prs): int { $n = count($prs); foreach ($held as $list) $n += count($list); return $n; }
// What one person on the team is shown of that (step A1): only the blocks their permissions cover. Claims, photos,
// words, premium sign-ups, held payments, managers' updates waiting (step M1), events (step B1) and held queue items are for Decide; reviews, run pull requests, the shadow report and the
// spot-check for Decide or Publish; mail for Mail; the notice to people in share groups (step C10) for an owner alone.
// Gives array($held, $prs) with the rest left empty.
function needs_for(array $held, array $prs, bool $decide, bool $publish, bool $mail, bool $owner = false): array {
  if (!$decide) foreach (array('claims', 'photos', 'extras', 'premium', 'payments', 'updates', 'events', 'sources', 'queue') as $k) $held[$k] = array();
  if (!$decide && !$publish) { $held['reviews'] = array(); $prs = array(); }
  if (!$mail) $held['mail'] = array();
  if (!$owner) $held['groups'] = array();
  return array($held, $prs);
}

// The gate's comment, from its Markdown to a little safe HTML: headings, lists, bold, code, italics and the small line.
function ap_md(string $md): string {
  $e = function ($s) { return htmlspecialchars($s, ENT_QUOTES, 'UTF-8'); };
  $inline = function ($s) use ($e) {
    $s = $e($s);
    $s = (string) preg_replace('/`([^`]+)`/', '<code>$1</code>', $s);
    $s = (string) preg_replace('/\*\*([^*]+)\*\*/', '<b>$1</b>', $s);
    $s = (string) preg_replace('/(^|\s)_([^_]+)_(?=\s|$|[.,;:])/', '$1<i>$2</i>', $s);
    return str_replace(array('&lt;sub&gt;', '&lt;/sub&gt;'), array('<small>', '</small>'), $s);
  };
  $out = ''; $depth = 0;
  foreach (preg_split('/\r?\n/', $md) as $line) {
    if (preg_match('/^\s*<!--.*-->\s*$/', $line)) continue;
    if (preg_match('/^(\s*)- (.*)$/', $line, $m)) {
      $want = strlen($m[1]) >= 2 ? 2 : 1;
      while ($depth < $want) { $out .= '<ul>'; $depth++; }
      while ($depth > $want) { $out .= '</ul>'; $depth--; }
      $out .= '<li>' . $inline($m[2]) . '</li>';
      continue;
    }
    while ($depth > 0) { $out .= '</ul>'; $depth--; }
    if (trim($line) === '') continue;
    if (preg_match('/^#{1,4} (.*)$/', $line, $m)) $out .= '<p><b>' . $inline($m[1]) . '</b></p>';
    else $out .= '<p>' . $inline($line) . '</p>';
  }
  while ($depth > 0) { $out .= '</ul>'; $depth--; }
  return $out;
}

// ----- staging's last build (step S2 of the master plan; docs/staging.md) -----
// The last finished run of .github/workflows/staging.yml on main: the job that builds the staging copy of each published
// commit and puts it on the staging-live branch. Looked at at most every AP_SYNC_EVERY seconds by whichever asks first,
// the admin home's line or the API's ten-minute job (for the morning summary), and kept in meta as staging_last:
// conclusion (success, failure, timed_out, …), at (when it finished), url (its log on GitHub), sha (the commit it built,
// from the run's name, "Staging copy of <commit>") and building (a newer one is under way). A run that a newer one
// replaced (cancelled) doesn't count. Gives that, or null before the first one, or when nothing was ever read.
const AP_STAGING_JOB = 'staging.yml';
function ap_staging(array $ctx, bool $force = false): ?array {
  $db = $ctx['db'];
  if ($db === null) return null;
  $kept = json_decode(ap_meta($db, 'staging_last'), true);
  $kept = is_array($kept) && isset($kept['conclusion']) ? $kept : null;
  if ($ctx['repo'] === '' || (!$force && (int) ap_meta($db, 'staging_looked') > time() - AP_SYNC_EVERY)) return $kept;
  ap_meta_set($db, 'staging_looked', (string) time());
  $gh = $ctx['gh'];
  list($c, $r) = $gh('GET', '/repos/' . $ctx['repo'] . '/actions/workflows/' . AP_STAGING_JOB . '/runs?branch=main&per_page=10', null);
  if ($c !== 200 || !is_array($r) || !isset($r['workflow_runs']) || !is_array($r['workflow_runs'])) return $kept;   // not readable now: what was kept stands
  $building = false; $last = null;
  foreach ($r['workflow_runs'] as $run) {   // newest first
    if (!is_array($run)) continue;
    if ((isset($run['status']) ? (string) $run['status'] : '') !== 'completed') { $building = true; continue; }
    $con = isset($run['conclusion']) && is_string($run['conclusion']) ? $run['conclusion'] : '';
    if ($con === '' || $con === 'cancelled' || $con === 'skipped') continue;
    $title = isset($run['display_title']) && is_string($run['display_title']) ? $run['display_title'] : '';
    $last = array('conclusion' => preg_match('/^[a-z_]{1,20}$/', $con) ? $con : 'other',
      'at' => isset($run['updated_at']) && is_string($run['updated_at']) ? $run['updated_at'] : '',
      'url' => isset($run['html_url']) && is_string($run['html_url']) && strpos($run['html_url'], 'https://github.com/') === 0 ? $run['html_url'] : '',
      'sha' => preg_match('/([0-9a-f]{7})[0-9a-f]*\s*$/', $title, $m) ? $m[1] : (isset($run['head_sha']) && is_string($run['head_sha']) ? substr($run['head_sha'], 0, 7) : ''));
    break;
  }
  $out = $last !== null ? $last + array('building' => $building) : ($building ? array('conclusion' => '', 'at' => '', 'url' => '', 'sha' => '', 'building' => true) : null);
  ap_meta_set($db, 'staging_last', $out === null ? '' : (string) json_encode($out));
  return $out;
}

// ----- Where each listing stands, for the team (step A3 of the master plan; docs/program-managers.md, "Listings, for the team") -----
// Shared by the pages that need one answer about a listing: Listings (/edit/listings/), its table, its download and its
// page for one listing. mgr_last_did() is also what "an active program manager" means (step C4's tile on Site numbers
// counts with it), so it is written here once. build.mjs pastes this file in at a page's LISTINGS marker; edit it here.
// Plain PHP 8, no globals, reading only: nothing here writes to the database, sends an email or calls GitHub.
//
// Nobody is named unless the caller asks for the people ($who), which only a page that has checked Decide does. Nothing
// about a family is ever read here but how many are waiting. lst_state() reads two of the API's own numbers, UNPAID_DAYS
// and SPACE_DAYS, which the page pastes in beside it (apiConstsPhp() in build.mjs).
function lst_day($t) { if ((int) $t <= 0) return ''; $d = new DateTime('@' . (int) $t); $d->setTimezone(new DateTimeZone('America/New_York')); return $d->format('M j, Y'); }
function lst_iso($t) { if ((int) $t <= 0) return ''; $d = new DateTime('@' . (int) $t); $d->setTimezone(new DateTimeZone('America/New_York')); return $d->format('Y-m-d'); }
function lst_iso_day($iso) { $d = DateTime::createFromFormat('!Y-m-d', (string) $iso, new DateTimeZone('UTC')); return $d ? $d->format('M j, Y') : (string) $iso; }
// Every row of a question, or none when the database is from before that table or column.
function lst_rows($db, $sql, array $args = array()) {
  if ($db === null) return array();
  try { $st = $db->prepare($sql); $st->execute($args); return $st->fetchAll(PDO::FETCH_ASSOC); } catch (Exception $e) { return array(); }
}

// ---------- when a manager last did anything ----------
// By listing: array(when, what). Only what someone who holds the listing now did themselves: said whether there's space,
// answered families' asks, posted or changed an event, sent a change to the listing (from its tools or written), or sent
// an offer line. Signing in isn't doing something, and neither is anything the site or a run did. That is step C4's
// definition of an active manager: one whose listing's day here is in the last 30.
const MGR_DID = array('space' => 'said whether there’s space', 'ask' => 'answered families asking', 'event' => 'posted or changed an event', 'edit' => 'sent a change', 'offer' => 'sent an offer line');
function mgr_last_did($db, $key = '') {
  $out = array(); $one = $key !== '' ? ' AND c.listing = ?' : ''; $args = $key !== '' ? array($key) : array();
  $ask = array(
    'space' => "SELECT c.listing, MAX(s.updated) AS t FROM space s JOIN claims c ON c.listing = s.listing AND c.user_id = s.user_id AND c.status = 'ok' WHERE 1 = 1" . $one . ' GROUP BY c.listing',
    'ask' => "SELECT c.listing, MAX(a.day) AS t FROM request_answers a JOIN claims c ON c.listing = a.listing AND c.user_id = a.user_id AND c.status = 'ok' WHERE 1 = 1" . $one . ' GROUP BY c.listing',
    // one found on its page or sheet isn't something the manager did until they approve it
    'event' => "SELECT c.listing, MAX(e.changed) AS t FROM events e JOIN claims c ON c.id = e.claim_id AND c.status = 'ok' WHERE e.state != 'found'" . $one . ' GROUP BY c.listing',
    'edit' => "SELECT c.listing, MAX(e.created) AS t FROM edits e JOIN claims c ON c.id = e.claim_id AND c.status = 'ok' WHERE 1 = 1" . $one . ' GROUP BY c.listing',
    'offer' => "SELECT c.listing, MAX(x.created) AS t FROM extras x JOIN claims c ON c.id = x.claim_id AND c.status = 'ok' WHERE x.kind = 'offer'" . $one . ' GROUP BY c.listing');
  foreach ($ask as $what => $sql) foreach (lst_rows($db, $sql, $args) as $r) {
    // an answer to an ask keeps its day, not its time: the start of that day, so anything else that day is the later one
    if ($what === 'ask') { $d = DateTime::createFromFormat('!Y-m-d', (string) $r['t'], new DateTimeZone('America/New_York')); $t = $d ? $d->getTimestamp() : 0; } else $t = (int) $r['t'];
    if ($t > 0 && (!isset($out[$r['listing']]) || $t > $out[$r['listing']][0])) $out[$r['listing']] = array($t, $what);
  }
  return $out;
}

// ---------- how a claim came about ----------
// $match: whether an address at the listing's website is proof enough by itself (the build's "m"), or a person says yes.
function lst_how(array $c, $match) {
  $via = (string) ($c['via'] ?? '');
  if ((string) $c['domain'] === 'by hand') return 'given by hand';
  if ($via === 'code') return 'with a code sent to the address on its website';
  if ($via === 'code-sent' || $via === 'asked') return $c['status'] === 'ok' ? 'they asked, and a person said yes' : 'they asked for a person to check';
  return $match ? 'with an email address at its own website' : 'with an email address at a website many share, and a person said yes';
}
// How premium is paid for, in the words Claims uses, with when it ends or a payment failed.
function lst_paid(array $p) {
  if (!empty($p['always'])) return 'always: a test listing';
  return ($p['via'] === 'stripe' ? 'paid through Stripe' : ($p['via'] === 'free' ? 'free program, no charge' : 'made premium by hand'))
    . ($p['ends'] > 0 ? ', ends ' . lst_day($p['ends']) : '') . ($p['unpaid'] > 0 ? ', a payment failed ' . lst_day($p['unpaid']) : '');
}
const LST_SPACE = array('open' => 'Spots open', 'waitlist' => 'Waitlist', 'full' => 'Full');

// ---------- where each listing stands ----------
// By listing key, for every listing anyone has touched (or the one asked about):
//   claim     'ok' (it stands), 'pending' (one waits for a yes) or ''; since, how: of the claim that has stood longest
//   people    only with $who: everyone whose claim stands, array(name, address, since, how, claim id)
//   waiting   claims waiting for a yes
//   premium   null, or array(since, via, ends, unpaid, events, always)
//   did       null, or array(when, what) (mgr_last_did)
//   photos, logo, words, offer (its last day), pin, social, posts: what is on the listing; new: how many wait for a look
//   space     null, or array(answer, when) while the answer is up
//   asks      families waiting for an answer about pickup
//   spots     families waiting to hear about space (step C3), at a program or a camp: one that asked both ways counts once
// $o: 'list' (the build's listings: "m" for a claim's proof, "sc" for the schools it already serves), 'premium' (whether
// premium is on for the site), 'always' (test listings premium without a payment), 'asks' (whether asks for pickup are
// on), 'spots' (the kinds of ask about space that are on), 'now'.
function lst_state($db, array $o, $key = '', $who = false) {
  $now = isset($o['now']) ? (int) $o['now'] : time(); $today = lst_iso($now); $list = $o['list'];
  $w = $key !== '' ? ' AND c.listing = ?' : ''; $a = $key !== '' ? array($key) : array();
  $out = array();
  $at = function ($k) use (&$out) { if (!isset($out[$k])) $out[$k] = lst_none(); };
  // The claims. Names and addresses are read only when the caller may see them.
  $people = $who ? ', u.email, u.first, u.last' : '';
  // One waiting on a code that was sent and still works isn't waiting for a yes (needs_held() goes by the same rule).
  $live = "(c.status = 'ok' OR (c.status = 'pending' AND NOT (c.via = 'code-sent' AND EXISTS (SELECT 1 FROM logins l WHERE l.next = 'claim:' || c.id AND l.used = 0 AND l.expires > " . $now . '))))';
  foreach (lst_rows($db, 'SELECT c.*' . $people . ' FROM claims c JOIN users u ON u.id = c.user_id WHERE ' . $live . $w . ' ORDER BY c.id', $a) as $c) {
    $k = (string) $c['listing']; $at($k);
    if ($c['status'] === 'pending') { $out[$k]['waiting']++; if ($out[$k]['claim'] === '') $out[$k]['claim'] = 'pending'; continue; }
    $since = (int) $c['decided'] > 0 ? (int) $c['decided'] : (int) $c['created'];
    $how = lst_how($c, !isset($list[$k]['m']) || $list[$k]['m'] === 'match');
    if ($out[$k]['claim'] !== 'ok' || $since < $out[$k]['since']) { $out[$k]['since'] = $since; $out[$k]['how'] = $how; }
    $out[$k]['claim'] = 'ok';
    if ($who) $out[$k]['people'][] = array('name' => trim($c['first'] . ' ' . $c['last']), 'email' => (string) $c['email'], 'since' => $since, 'how' => $how, 'id' => (int) $c['id']);
  }
  // Premium, by the rule the rest of the site goes by: not past its end, nor a week past a payment that failed.
  if (!empty($o['premium'])) {
    foreach (lst_rows($db, 'SELECT c.* FROM premium c WHERE 1 = 1' . $w, $a) as $p) {
      $ends = (int) ($p['ends'] ?? 0); $unpaid = (int) ($p['unpaid'] ?? 0);
      if (($ends > 0 && $ends <= $now) || ($unpaid > 0 && $unpaid <= $now - UNPAID_DAYS * 86400)) continue;
      $at($p['listing']); $out[$p['listing']]['premium'] = array('since' => (int) $p['since'], 'via' => (string) ($p['via'] ?? 'hand'), 'ends' => $ends, 'unpaid' => $unpaid, 'events' => (int) ($p['events'] ?? 0), 'always' => false);
    }
    foreach ($o['always'] as $k) if (isset($out[$k]) && $out[$k]['claim'] === 'ok') $out[$k]['premium'] = array('since' => $out[$k]['since'], 'via' => 'hand', 'ends' => 0, 'unpaid' => 0, 'events' => 1, 'always' => true);
  }
  foreach (mgr_last_did($db, $key) as $k => $d) { $at($k); $out[$k]['did'] = $d; }
  // What it has on it, from claims that stand: approved photos and logo, and the newest approved text of each kind (an
  // offer until its last day). What is still waiting for a look is one number.
  foreach (lst_rows($db, "SELECT c.listing, p.kind, p.status, COUNT(*) AS n FROM photos p JOIN claims c ON c.id = p.claim_id AND c.status = 'ok' WHERE p.status IN ('new', 'ok')" . $w . ' GROUP BY c.listing, p.kind, p.status', $a) as $r) {
    $at($r['listing']);
    if ($r['status'] === 'new') $out[$r['listing']]['new'] += (int) $r['n']; elseif ($r['kind'] === 'logo') $out[$r['listing']]['logo'] = 1; else $out[$r['listing']]['photos'] = (int) $r['n'];
  }
  foreach (lst_rows($db, "SELECT c.listing, x.kind, x.status, x.until FROM extras x JOIN claims c ON c.id = x.claim_id AND c.status = 'ok' WHERE x.status IN ('new', 'ok')" . $w . ' ORDER BY x.id', $a) as $r) {
    $at($r['listing']);
    if ($r['status'] === 'new') $out[$r['listing']]['new']++;
    elseif ($r['kind'] === 'offer') $out[$r['listing']]['offer'] = $r['until'] >= $today ? (string) $r['until'] : '';
    elseif (in_array($r['kind'], array('words', 'pin', 'social', 'posts'), true)) $out[$r['listing']][$r['kind']] = 1;
  }
  foreach (lst_rows($db, "SELECT c.listing, c.state, c.updated FROM space c WHERE c.updated > " . ($now - SPACE_DAYS * 86400) . " AND EXISTS (SELECT 1 FROM claims k WHERE k.listing = c.listing AND k.status = 'ok')" . $w, $a) as $r) {
    $at($r['listing']); $out[$r['listing']]['space'] = array((string) $r['state'], (int) $r['updated']);
  }
  // Families waiting about pickup, leaving out a school the listing has added since (they are told the next morning).
  if (!empty($o['asks'])) foreach (lst_rows($db, "SELECT c.listing, c.school, COUNT(*) AS n FROM requests c WHERE c.state = 'open' AND c.kind = 'pickup'" . $w . ' GROUP BY c.listing, c.school', $a) as $r) {
    $rel = isset($list[$r['listing']]['sc'][$r['school']]) ? $list[$r['listing']]['sc'][$r['school']] : '';
    if ($rel === 'onsite' || $rel === 'pickup') continue;
    $at($r['listing']); $out[$r['listing']]['asks'] += (int) $r['n'];
  }
  // Families waiting to hear about space: whichever of the two kinds is on (words from the code's own list, never typed).
  $kinds = isset($o['spots']) ? array_values(array_intersect(array('spot', 'space'), $o['spots'])) : array();
  if ($kinds) foreach (lst_rows($db, "SELECT c.listing, COUNT(DISTINCT c.home) AS n FROM requests c WHERE c.state = 'open' AND c.kind IN ('" . implode("', '", $kinds) . "')" . $w . ' GROUP BY c.listing', $a) as $r) {
    $at($r['listing']); $out[$r['listing']]['spots'] = (int) $r['n'];
  }
  return $out;
}
// A listing nobody has touched.
function lst_none() { return array('claim' => '', 'since' => 0, 'how' => '', 'people' => array(), 'waiting' => 0, 'premium' => null, 'did' => null, 'photos' => 0, 'logo' => 0, 'words' => 0, 'offer' => '', 'pin' => 0, 'social' => 0, 'posts' => 0, 'new' => 0, 'space' => null, 'asks' => 0, 'spots' => 0); }
// What a listing has, in a few words: "3 photos, a logo, its own words, an offer to Jan 5, 2027".
function lst_has(array $s) {
  $h = array();
  if ($s['photos']) $h[] = $s['photos'] === 1 ? 'a photo' : $s['photos'] . ' photos';
  if ($s['logo']) $h[] = 'a logo';
  if ($s['words']) $h[] = 'its own words';
  if ($s['offer'] !== '') $h[] = 'an offer to ' . lst_iso_day($s['offer']);
  if ($s['social']) $h[] = 'social links';
  if ($s['posts']) $h[] = 'Instagram posts';
  if ($s['pin']) $h[] = 'a pin';
  return implode(', ', $h);
}

// ---------- the filters ----------
// The filters from the address, each only a value it can have: q (words in the name), claimed (yes, no, waiting),
// premium (yes, no), kind, hood ("none" for a listing with no neighborhood) and school.
function lst_filters(array $get, array $kinds, array $hoods, array $schools) {
  $s = function ($k) use ($get) { return isset($get[$k]) && is_string($get[$k]) ? trim($get[$k]) : ''; };
  $f = array('q' => mb_substr(trim((string) preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $s('q'))), 0, 80));
  $f['claimed'] = in_array($s('claimed'), array('yes', 'no', 'waiting'), true) ? $s('claimed') : '';
  $f['premium'] = in_array($s('premium'), array('yes', 'no'), true) ? $s('premium') : '';
  $f['kind'] = isset($kinds[$s('kind')]) ? $s('kind') : '';
  $f['hood'] = $s('hood') === 'none' || isset($hoods[$s('hood')]) ? $s('hood') : '';
  $f['school'] = isset($schools[$s('school')]) ? $s('school') : '';
  return $f;
}
// A name as the search reads it: small letters, one kind of apostrophe, no dots or dashes in the way.
function lst_plain($t) { return trim((string) preg_replace('/[^\p{L}\p{N}]+/u', ' ', str_replace(array('’', "'", '.'), '', mb_strtolower((string) $t)))); }
// Every word typed starts a word of the name, in any order ("art" finds Fleisher Art Memorial, not every charter).
function lst_match($q, $name) { $n = ' ' . lst_plain($name); foreach (explode(' ', lst_plain($q)) as $w) if ($w !== '' && mb_strpos($n, ' ' . $w) === false) return false; return true; }
function lst_pass(array $x, array $s, array $f) {
  if ($f['q'] !== '' && !lst_match($f['q'], $x['n'])) return false;
  if ($f['claimed'] === 'yes' && $s['claim'] !== 'ok') return false;
  if ($f['claimed'] === 'no' && $s['claim'] === 'ok') return false;
  if ($f['claimed'] === 'waiting' && !$s['waiting']) return false;
  if ($f['premium'] === 'yes' && $s['premium'] === null) return false;
  if ($f['premium'] === 'no' && $s['premium'] !== null) return false;
  if ($f['kind'] !== '' && !in_array($f['kind'], $x['k'], true)) return false;
  if ($f['hood'] === 'none' && $x['h']) return false;
  if ($f['hood'] !== '' && $f['hood'] !== 'none' && !in_array($f['hood'], $x['h'], true)) return false;
  return $f['school'] === '' || isset($x['sc'][$f['school']]);
}

// ---------- the download ----------
// One line of a CSV file. A cell that starts the way a spreadsheet starts a formula gets an apostrophe in front, so a
// name someone typed is never run as one.
function lst_csv(array $cells) {
  return implode(',', array_map(function ($v) {
    $v = (string) preg_replace('/[\r\n]+/', ' ', (string) $v);
    if ($v !== '' && strpos("=+-@\t", $v[0]) !== false) $v = "'" . $v;
    return '"' . str_replace('"', '""', $v) . '"';
  }, $cells)) . "\r\n";
}

edit_open(array());
$owner = edit_owner();
$open = array(); foreach (edit_pages() as $p) $open[$p[0]] = true;   // the pages this person can open
$db = edit_db();
$ready = $db !== null && gh_ready() && isset($open['edit/needs/']);
$ctx = array('db' => $db, 'gh' => 'gh', 'repo' => $REPO, 'branches' => $AP['branches'], 'authors' => $AP['authors'], 'allow' => $AP['allow'], 'evidenceDir' => $AP['evidenceDir'], 'site' => $SITE_URL);
function he($v) { return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8'); }
// What waits on the Needs-you page, by kind (the same count that page shows), from the copy the pages keep.
if ($ready) ap_sync($ctx);
$modeInfo = $ready ? ap_mode($ctx) : array('mode' => '', 'code' => '');
$mode = $modeInfo['mode'];
$prs = $db !== null && isset($open['edit/needs/']) ? ap_waiting($db, $mode) : array();
$held = isset($open['edit/needs/']) ? needs_held($db, $mode) : needs_held(null);
list($held, $prs) = needs_for($held, $prs, edit_can('decide'), edit_can('publish'), edit_can('mail'), $owner);   // only what is theirs to do
$code = $db !== null && isset($open['edit/needs/']) && edit_can('publish-code') ? count(ap_code_waiting($db, isset($modeInfo['code']) ? (string) $modeInfo['code'] : '')) : 0;   // step W1: owners only
$waiting = needs_count($held, $prs) + $code;
$parts = array();
foreach (array(array($code, 'code pull request', 'code pull requests'), array(count($prs), 'run pull request', 'run pull requests'), array(count($held['claims']), 'claim', 'claims'), array(count($held['reviews']), 'review', 'reviews'), array(count($held['photos']) + count($held['extras']), 'photo, word or offer', 'photos, words or offers'), array(count($held['premium']), 'premium sign-up', 'premium sign-ups'), array(count($held['payments']), 'payment', 'payments'), array(count($held['updates']), 'manager’s update', 'managers’ updates'), array(count($held['events']), 'event', 'events'), array(count($held['groups']), 'notice to people in share groups', 'notices to people in share groups'), array(count($held['queue']), 'queue item', 'queue items'), array(count($held['mail']), 'email', 'emails')) as $p) if ($p[0] > 0) $parts[] = $p[0] . ' ' . ($p[0] === 1 ? $p[1] : $p[2]);
// The other cards' counts are the side menu's (admin_counts(), in the frame adminLayout() writes into every admin
// page), so the two never disagree.
$counts = admin_counts();
$say = function ($to) use ($counts) { return isset($counts[$to]) ? $counts[$to]['say'] : ''; };
// The search (step A3), for someone who opens Listings: every listing and school whose name, or a school's full one, has
// every word typed at the start of a word, by the names the site was built with. A listing goes to its page on Listings, a school to the
// listings on its page. A to Z, and nothing about anyone.
$FIND_MAX = 30;
$findOn = isset($open['edit/listings/']);
$findQ = $findOn && isset($_GET['q']) && is_string($_GET['q']) ? mb_substr(trim((string) preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $_GET['q'])), 0, 80) : '';
$foundL = array(); $foundS = array();
if (lst_plain($findQ) !== '') {
  foreach ($FIND_SCHOOLS as $x) if (lst_match($findQ, $x[1]) || lst_match($findQ, $x[2])) $foundS[] = $x;
  foreach ($FIND as $x) if (lst_match($findQ, $x[1])) $foundL[] = $x;
  usort($foundS, function ($a, $b) { return strcasecmp($a[1], $b[1]); });
  usort($foundL, function ($a, $b) { return strcasecmp($a[1], $b[1]); });
}
// Each page's card: the line with its count, where it has one, and what the page is for. They are drawn under the side
// menu's headings, in its order (admin_groups()).
$PAGES = array(
  'edit/needs/' => array($waiting ? ($waiting . ' waiting: ' . implode(', ', $parts) . '.') : 'Nothing is waiting for you.', 'Run pull requests the gate held, claims, reviews, managers’ photos and words, premium sign-ups, held queue items and mail, and the autopilot switch.'),
  'edit/stats/' => array($say('edit/stats/'), 'Accounts, plans, follows, asks and the share of accounts that follow something. Counts only.'),
  'edit/stats/schools/' => array('', 'Each school’s step on the ladder, with its accounts, plans, follows, claimed listings and reviews, and where new accounts came from. Counts only.'),
  'edit/switches/' => array($say('edit/switches/'), 'Turn features on and off. Each change publishes the site again.'),
  'edit/listings/' => array($say('edit/listings/'), 'Every program and camp: claimed or not, premium, what each has and who’s asking, with filters and a download, and one page for each.'),
  'edit/claims/' => array('', 'The claims waiting for a yes, every claimed listing ten at a time with its premium, giving a listing by hand, and the hidden test listings.'),
  'edit/premium/' => array($say('edit/premium/'), 'Every premium listing ten at a time: who runs it, how it’s paid for, and its tile on the Sponsored page this season, with Take the tile off.'),
  'edit/updates/' => array($say('edit/updates/'), 'What managers sent for their listings: proposed changes with Push it live, photos and logos, words, offer lines and pins.'),
  'edit/requests/' => array($say('edit/requests/'), 'What families asked each listing for (pickup from their school, or about space), with a line to copy into the outreach sheet for the ones nobody has claimed.'),
  'edit/queue/' => array('', 'What came in through the site for the runs to read, with Rush and notes.'),
  'edit/autopilot/' => array('', 'Every merge the autopilot made, with what it changed and Undo.'),
  'edit/' => array('', 'Turn on editing and change any sentence on the site, with notes and who can edit.'),
  'edit/emails/' => array('', 'Every email the site sends, to edit like a page, and “Send it to me” to see one in your inbox.'),
  'edit/sent/' => array('', 'How many of each email went out each day, by which sender, and what tomorrow morning’s email will say for a school.'),
  'edit/actions/' => array('', 'Each approve, decline, publish, Undo, switch and change of people made from these pages, newest first, with who did it.'),
  'edit/people/' => array($say('edit/people/'), 'Who is on the team and what each person can open and do. Add, change or remove anyone.'),
);
// Only the cards for pages this person can open, in the side menu's groups: a door that wouldn't open isn't drawn, and a
// heading with none of their pages under it isn't either. A page added to TEAM_PAGES and TEAM_GROUPS gets a card with its
// name even before it has a line here.
$GROUPS = array();
foreach (admin_groups() as $g) {
  $cards = array();
  foreach ($g[1] as $p) if (isset($open[$p[0]]) && $p[0] !== 'edit/home/') $cards[] = array('../' . substr($p[0], 5), $p[1], isset($PAGES[$p[0]]) ? $PAGES[$p[0]][0] : '', isset($PAGES[$p[0]]) ? $PAGES[$p[0]][1] : '');
  if ($cards) $GROUPS[] = array($g[0], $cards);
}
// Staging's last build (step S2; docs/staging.md), for anyone on the team: the job that builds the staging copy of each
// published commit and puts it up, read from GitHub at most every five minutes (ap_staging(), which the morning summary
// reads too). $STAGING_URL is staging's address, from site.config.staging.json. Green when it went up, red when it failed.
$stagingAt = function ($iso) { $t = ap_time($iso); if ($t <= 0) return ''; $d = new DateTime('@' . $t); $d->setTimezone(new DateTimeZone('America/New_York')); return $d->format('D M j, g:i a'); };
$stg = $db !== null && gh_ready() ? ap_staging($ctx) : null;
if ($db === null || !gh_ready()) $stagingLine = array('', 'Unknown', 'Staging’s last build can’t be read from here: GitHub can’t be reached from this server.', '');
elseif ($stg === null) $stagingLine = array('', 'Not yet', 'Staging hasn’t been built yet. A copy is built after each publish.', '');
elseif ($stg['conclusion'] === '') $stagingLine = array('', 'Building', 'Staging: the first copy is being built now.', '');
elseif ($stg['conclusion'] === 'success') $stagingLine = array('ok', 'Built', 'Staging: built ' . $stagingAt($stg['at']) . ($stg['sha'] !== '' ? ', from commit ' . $stg['sha'] : '') . '.' . (!empty($stg['building']) ? ' A newer copy is being built now.' : ''), '');
else $stagingLine = array('bad', 'Failed', 'Staging: the last build failed, ' . $stagingAt($stg['at']) . ($stg['sha'] !== '' ? ' (commit ' . $stg['sha'] . ')' : '') . '. Staging still shows the copy before it, and the live site didn’t change.' . (!empty($stg['building']) ? ' A newer copy is being built now.' : ''), $stg['url']);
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
<title>Staging: Admin home | Philly After School</title>
<meta name="description" content="Every page the owner keeps the site with, and what’s waiting.">
<meta name="robots" content="noindex">
<link rel="icon" href="../../favicon.svg?v=88f8afa0" type="image/svg+xml">
<link rel="icon" href="../../favicon.png?v=58f67f81" type="image/png" sizes="48x48">
<meta name="color-scheme" content="only light">
<meta name="theme-color" content="#0A3566">
<link rel="preload" href="../../assets/fonts/atkinson-hyperlegible-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../../assets/site.css?v=d53780b3">
<link rel="stylesheet" href="../../assets/frame.css?v=00085c66">
<link rel="stylesheet" href="../../assets/admin.css?v=c1c27486">
</head>
<body>
<div class="staging-bar" role="note" style="background:#F3C613;color:#0B2140;font-weight:700;font-size:15px;line-height:1.35;text-align:center;padding:8px 14px;border-bottom:3px solid #0B2140">Staging: not the real site. Emails, notifications and changes go to <a href="/outbox/" style="color:inherit;text-decoration:underline">the outbox</a>.</div>
<script>document.documentElement.className+=' js';document.documentElement.setAttribute('data-quiet','');try{if(localStorage.getItem('pas-in')==='1')document.documentElement.className+=' signed'}catch(e){}</script>
<a class="adm-skip" href="#adm-page">Skip to the page</a>
<header class="adm-top">
  <a class="adm-brand" href="../home/"><img src="../../favicon.svg?v=88f8afa0" alt="Philly After School" width="34" height="34"><span>Admin</span></a>
  <details class="adm-menu"><summary>Menu</summary><nav aria-label="Admin pages"><?php echo admin_side('edit/home/', '../'); ?></nav></details>
  <nav class="adm-acct" aria-label="The site and your account"><a href="../../">View the site</a><a href="../../profile/">My Profile</a><a href="../?out=1">Sign out</a></nav>
</header>
<div class="adm-frame">
  <nav class="adm-side" aria-label="Admin pages"><?php echo admin_side('edit/home/', '../'); ?></nav>
  <main class="adm-main" id="adm-page" tabindex="-1">
    <div class="adm-head">
    <h1>Admin home</h1>
    <p class="lede">Everything you keep the site with, on one page, with what’s waiting up top. Counts only: nobody is named here.</p>
    </div>
<?php if (edit_signed_in()) { $pasTeam = array(); foreach (edit_pages() as $pasP) $pasTeam[] = $pasP[0]; if ($pasTeam) echo '<script>try{localStorage.removeItem("pas-admin");localStorage.setItem("pas-team",' . json_encode(implode(',', $pasTeam)) . ')}catch(e){}</script>'; } ?>
<div class="prose stats admin-home">
  <?php if (isset($open['edit/needs/'])) { ?><section class="panel ah-now<?php echo $waiting ? ' has-waiting' : ''; ?>">
    <h2><?php echo $waiting ? he($waiting . ' ' . ($waiting === 1 ? 'thing needs' : 'things need') . ' you') : 'Nothing needs you right now'; ?></h2>
    <?php if ($waiting) { ?><p><?php echo he(implode(', ', $parts)); ?>.</p><p><a class="btn primary" href="../needs/">Open Needs you</a></p><?php } ?>
    <?php if (!$ready && (edit_can('decide') || edit_can('publish'))) { ?><p class="hint">GitHub can’t be read from here, so held run pull requests aren’t counted.</p><?php } ?>
  </section><?php } ?>
  <?php if ($findOn) { ?><section class="panel ah-find" id="find">
    <h2>Find a listing or a school</h2>
    <form method="get" action="./#find" role="search" class="ah-find-form"><label class="vh" for="ah-q">Name of a listing or a school</label><input id="ah-q" type="search" name="q" value="<?php echo he($findQ); ?>" maxlength="80" autocomplete="off" placeholder="Part of its name"><button type="submit" class="btn primary">Find</button></form>
    <?php if ($findQ !== '') { ?><?php if (!$foundL && !$foundS) { ?><p role="status">Nothing on the site has “<?php echo he($findQ); ?>” in its name.</p><?php } ?>
    <?php if ($foundS) { ?><h3>Schools</h3>
    <ul class="ah-found"><?php foreach (array_slice($foundS, 0, $FIND_MAX) as $x) { ?><li><a href="../listings/?school=<?php echo he(rawurlencode($x[0])); ?>"><?php echo he($x[1]); ?></a> <span class="hint">the listings on its page · <a href="<?php echo he('../../' . $x[0] . '/'); ?>">see it on the site</a></span></li><?php } ?></ul><?php } ?>
    <?php if ($foundL) { ?><h3>Listings</h3>
    <ul class="ah-found"><?php foreach (array_slice($foundL, 0, $FIND_MAX) as $x) { ?><li><a href="../listings/?l=<?php echo he(rawurlencode($x[0])); ?>"><?php echo he($x[1]); ?></a><?php if ($x[2] !== '') { ?> <span class="hint"><?php echo he($x[2]); ?></span><?php } ?></li><?php } ?></ul>
    <?php if (count($foundL) > $FIND_MAX) { ?><p><a href="../listings/?q=<?php echo he(rawurlencode($findQ)); ?>">All <?php echo count($foundL); ?> on Listings</a></p><?php } ?><?php } ?><?php } ?>
  </section><?php } ?>
  <section class="panel ah-staging<?php echo $stagingLine[0] !== '' ? ' ' . $stagingLine[0] : ''; ?>" id="staging">
    <p><span class="sw-state<?php echo $stagingLine[0] === 'ok' ? ' on' : ($stagingLine[0] === 'bad' ? ' bad' : ''); ?>"><?php echo he($stagingLine[1]); ?></span> <?php echo he($stagingLine[2]); ?></p>
    <p class="ah-staging-go"><?php if ($STAGING_URL !== '') { ?><a class="btn" href="<?php echo he($STAGING_URL); ?>/" target="_blank" rel="noopener">Open staging</a><?php } ?><?php if ($stagingLine[3] !== '') { ?> <a href="<?php echo he($stagingLine[3]); ?>" target="_blank" rel="noopener">See why on GitHub</a><?php } ?></p>
  </section>
  <section class="panel">
    <h2>Switches</h2>
    <ul class="ah-switches">
    <?php foreach ($SWITCHES as $s) { ?><li><span class="sw-state <?php echo $s['live'] ? 'on' : 'off'; ?>"><?php echo $s['live'] ? 'On' : 'Off'; ?></span> <?php echo he($s['name']); ?></li><?php } ?>
    </ul>
    <p><a class="btn" href="../switches/"><?php echo edit_can('switches') ? 'Turn them on or off' : 'See what each one does'; ?></a></p>
  </section>
  <?php foreach ($GROUPS as $g) { ?>
  <section class="ah-group">
    <?php if ($g[0] !== '') { ?><h2><?php echo he($g[0]); ?></h2><?php } ?>
    <div class="ah-pages">
    <?php foreach ($g[1] as $p) { ?>
      <a class="panel ah-page" href="<?php echo he($p[0]); ?>">
        <h3><?php echo he($p[1]); ?></h3>
        <?php if ($p[2] !== '') { ?><p class="ah-count"><?php echo he($p[2]); ?></p><?php } ?>
        <?php if ($p[3] !== '') { ?><p class="hint"><?php echo he($p[3]); ?></p><?php } ?>
      </a>
    <?php } ?>
    </div>
  </section>
  <?php } ?>
  <?php if (!$owner) { ?><p class="hint">These are the pages your account opens. An owner can change what you can do, on People.</p><?php } ?>
</div>

  </main>
</div>
<script src="../../assets/site.js?v=284dc7e0" data-edit="{&quot;js&quot;:&quot;../../assets/edit.js?v=1646bb83&quot;,&quot;send&quot;:&quot;../../edit/send.php&quot;,&quot;home&quot;:&quot;../../edit/&quot;,&quot;contact&quot;:&quot;contact@phillyafterschool.org&quot;}" data-api="../../groups/api.php"></script>
</body>
</html>
