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



// Listings (/edit/listings/, step A3 of the master plan; docs/program-managers.md, "Listings, for the team"): every
// program and camp with where it stands (claimed or not, since when and how; premium; when a manager last did anything;
// what it has; families asking), with filters and a download of the table as filtered. With ?l=<key>, everything about
// one listing on one page. Opens with Listings. A manager's name or address, what a manager wrote, and every button
// need Decide, checked here; without it the names are never read from the database at all. Nothing here changes
// anything: the buttons post to /edit/claims/, where things are decided, and it sends them back here ("back").
// Counts, never who, for families, and nothing about a child. What the team did about a listing (step A4) is on its page
// for someone with Decide or Publish, and a download with managers' addresses in it is a line on Who did what.
// Generated into edit/listings/index.php by build.mjs, which fills in the marked lines (the config with every listing
// as the site has it, the sign-in check, the shared code, and the API's own functions for a listing's numbers, space,
// asks and events, so this page and a manager's give one answer) and lays out the page from the parts after /*HERO*/
// and /*BODY*/; edit this file, not the copy in dist/.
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
$LIST = json_decode('{"p:imagine-that-philly":{"n":"Imagine That Philly","m":"match","v":"2026-11-01","r":0,"k":["after"],"h":["queen-village","bella-vista","passyunk-square"],"sc":{"nebinger":"onsite","coppin":"onsite"},"u":"programs/imagine-that-philly/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L3"},"p:nebinger-clubs":{"n":"School clubs and teams at Nebinger","m":"manual","v":"2026-11-01","r":0,"k":["after"],"h":["queen-village","bella-vista"],"sc":{"nebinger":"onsite"},"u":"programs/nebinger-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L87"},"p:girls-on-the-run":{"n":"Girls on the Run","m":"match","v":"2026-11-01","r":0,"k":["after"],"h":["queen-village","bella-vista","society-hill","washington-square-west","passyunk-square","dickinson-narrows","graduate-hospital","fairmount","whitman","west-philadelphia","port-richmond","point-breeze","east-falls","north-philadelphia","hunting-park","south-kensington","bustleton","nicetown","cedarbrook","fishtown","juniata-park","girard-estates","crescentville","mayfair","lower-moyamensing","rhawnhurst","oxford-circle","eastwick","overbrook"],"sc":{"nebinger":"onsite","mccall":"onsite","kirkbride":"onsite","bache-martin":"onsite","marian-anderson":"onsite","fell":"onsite","locke":"onsite","richmond":"onsite","stephen-girard":"onsite","mifflin":"onsite","dunbar":"onsite","cayuga":"onsite","bayard-taylor":"onsite","moffet":"onsite","anne-frank":"onsite","steel":"onsite","ad-prima":"onsite","community-academy":"onsite","gamp":"onsite","gla-southwest":"onsite","ben-franklin":"onsite","forrest":"onsite","adaire":"onsite","key":"onsite","gompers":"onsite","tacony":"onsite","mayfair":"onsite","solis-cohen":"onsite","penrose":"onsite","ad-prima-overbrook":"onsite"},"u":"programs/girls-on-the-run/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L228"},"p:soccer-shots-bache-martin":{"n":"Soccer Shots at Bache-Martin","m":"match","v":"2026-12-01","r":0,"k":["after"],"h":["fairmount"],"sc":{"bache-martin":"onsite"},"u":"programs/soccer-shots-bache-martin/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L664"},"p:fairmount-mountain-bike-team":{"n":"Fairmount Mountain Bike Team at Bache-Martin","m":"match","v":"2026-11-07","r":0,"k":["after"],"h":["fairmount"],"sc":{"bache-martin":"onsite"},"u":"programs/fairmount-mountain-bike-team/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L720"},"p:beat-the-streets-wrestling":{"n":"Beat the Streets wrestling (middle school)","m":"match","v":"2026-12-01","r":0,"k":["after"],"h":["university-city"],"sc":{"bache-martin":"nearby","belmont-charter":"onsite"},"u":"programs/beat-the-streets-wrestling/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L786"},"p:philadelphia-city-rowing":{"n":"Philadelphia City Rowing (middle school)","m":"match","v":"2026-11-07","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"bache-martin":"nearby"},"u":"programs/philadelphia-city-rowing/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L869"},"p:nebinger-arts-partners":{"n":"Arts partners and Science Olympiad at Nebinger","m":"match","v":"2026-11-01","r":0,"k":["after"],"h":["queen-village","bella-vista"],"sc":{"nebinger":"onsite"},"u":"programs/nebinger-arts-partners/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L939"},"p:meredith-clubs":{"n":"Meredith after-school clubs","m":"manual","v":"2026-12-01","r":0,"k":["after"],"h":["queen-village"],"sc":{"meredith":"onsite"},"u":"programs/meredith-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L990"},"p:coppin-clubs":{"n":"School clubs and ensembles at Coppin","m":"manual","v":"2026-11-01","r":0,"k":["after"],"h":["passyunk-square"],"sc":{"coppin":"onsite"},"u":"programs/coppin-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L1333"},"p:zhang-sah":{"n":"Zhang Sah","m":"match","v":"2026-11-01","r":0,"k":["after","off"],"h":["queen-village"],"sc":{"nebinger":"pickup","meredith":"pickup","coppin":"pickup","vare-washington":"pickup","mccall":"pickup","columbus-charter":"nearby","independence-charter":"pickup"},"u":"programs/zhang-sah/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L1441"},"p:zhang-sah-mt-airy":{"n":"Zhang Sah (Mt. Airy)","m":"match","v":"2026-11-07","r":0,"k":["after","off"],"h":["mount-airy"],"sc":{"lingelbach":"pickup","houston":"pickup","jenks":"pickup","henry":"pickup","cook-wissahickon":"pickup"},"u":"programs/zhang-sah-mt-airy/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L1562"},"p:jordan-family-learning-center":{"n":"Jordan Family Learning Center","m":"match","v":"2026-11-08","r":0,"k":["after"],"h":["mount-airy"],"sc":{"houston":"nearby"},"u":"programs/jordan-family-learning-center/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L1701"},"p:shot-tower-rec":{"n":"Shot Tower Recreation Center","m":"manual","v":"2026-11-07","r":0,"k":["after"],"h":["queen-village"],"sc":{"nebinger":"pickup","meredith":"nearby","vare-washington":"nearby"},"u":"programs/shot-tower-rec/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L1766"},"p:chew-playground":{"n":"Chew Playground","m":"manual","v":"2026-11-07","r":0,"k":["after"],"h":["point-breeze"],"sc":{"childs":"nearby","marian-anderson":"nearby","stanton":"nearby"},"u":"programs/chew-playground/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L1854"},"p:wharton-square-playground":{"n":"Wharton Square Playground","m":"manual","v":"2026-11-07","r":0,"k":["after"],"h":["point-breeze"],"sc":{"childs":"nearby","marian-anderson":"nearby","mcdaniel":"nearby"},"u":"programs/wharton-square-playground/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L1931"},"p:disilvestro-playground":{"n":"DiSilvestro Playground","m":"manual","v":"2026-11-07","r":0,"k":["after"],"h":["newbold"],"sc":{"childs":"nearby","stephen-girard":"nearby"},"u":"programs/disilvestro-playground/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L2008"},"p:francisville-rec":{"n":"Francisville Playground & Rec Center","m":"manual","v":"2026-11-07","r":0,"k":["after"],"h":["fairmount"],"sc":{"bache-martin":"pickup"},"u":"programs/francisville-rec/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L2079"},"p:clemente-playground":{"n":"Clemente Playground","m":"manual","v":"2026-11-07","r":0,"k":["after"],"h":["fairmount"],"sc":{"bache-martin":"nearby"},"u":"programs/clemente-playground/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L2155"},"p:rumph-rec":{"n":"Rumph Recreation Center","m":"manual","v":"2026-11-07","r":0,"k":["after"],"h":["germantown"],"sc":{"lingelbach":"nearby"},"u":"programs/rumph-rec/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L2233"},"p:mount-airy-playground":{"n":"Mount Airy Playground","m":"manual","v":"2026-11-08","r":0,"k":["after"],"h":["mount-airy"],"sc":{"houston":"nearby"},"u":"programs/mount-airy-playground/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L2298"},"p:marian-anderson-rec":{"n":"Marian Anderson Recreation Center","m":"manual","v":"2026-11-07","r":0,"k":["after"],"h":["graduate-hospital"],"sc":{"stanton":"nearby","marian-anderson":"nearby","childs":"nearby","independence-charter":"nearby"},"u":"programs/marian-anderson-rec/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L2363"},"p:capitolo-playground":{"n":"Capitolo Playground","m":"manual","v":"2026-11-07","r":0,"k":["after"],"h":["passyunk-square"],"sc":{"coppin":"nearby","childs":"nearby"},"u":"programs/capitolo-playground/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L2446"},"p:markward-playground":{"n":"Markward Playground","m":"manual","v":"2026-11-07","r":0,"k":["after"],"h":["fitler-square"],"sc":{"marian-anderson":"nearby","greenfield":"nearby"},"u":"programs/markward-playground/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L2517"},"p:philly-inmovement":{"n":"Philly InMovement: MOVE After School","m":"match","v":"2026-11-01","r":0,"k":["after","weekend","off"],"h":["queen-village","east-passyunk"],"sc":{"nebinger":"pickup","meredith":"pickup","coppin":"pickup","mccall":"pickup","kirkbride":"pickup","southwark":"pickup","independence-charter":"pickup","vare-washington":"nearby"},"u":"programs/philly-inmovement/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L2588"},"p:settlement-kaleidoscope-plus":{"n":"Settlement Music School: Kaleidoscope Plus","m":"match","v":"2026-12-01","r":0,"k":["after"],"h":["queen-village"],"sc":{"nebinger":"pickup","meredith":"pickup","mccall":"pickup","vare-washington":"nearby"},"u":"programs/settlement-kaleidoscope-plus/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L2769"},"p:philly-art-center-qv":{"n":"Philly Art Center, Queen Village","m":"match","v":"2026-11-01","r":0,"k":["after","off"],"h":["queen-village"],"sc":{"nebinger":"pickup","meredith":"pickup","coppin":"pickup","vare-washington":"pickup","mccall":"pickup","southwark":"pickup","independence-charter":"pickup"},"u":"programs/philly-art-center-qv/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L2866"},"p:old-pine":{"n":"The NeighborHub","m":"match","v":"2026-10-06","r":0,"k":["after","off"],"h":["society-hill"],"sc":{"nebinger":"pickup","meredith":"pickup","mccall":"pickup","vare-washington":"nearby"},"u":"programs/old-pine/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L3031"},"p:parent-infant-center":{"n":"Parent Infant Center After School Center","m":"match","v":"2026-12-01","r":0,"k":["after","off"],"h":["university-city"],"sc":{"lea":"pickup","penn-alexander":"pickup","powel":"pickup"},"u":"programs/parent-infant-center/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L3172"},"p:butchers-sew-shop":{"n":"Butcher’s Sew Shop Junior","m":"match","v":"2026-10-06","r":0,"k":["after","off"],"h":["bella-vista"],"sc":{"nebinger":"pickup","meredith":"pickup","coppin":"pickup","mccall":"pickup","southwark":"pickup","columbus-charter":"nearby"},"u":"programs/butchers-sew-shop/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L3279"},"p:mister-johns-music":{"n":"Mister John’s Music","m":"match","v":"2026-11-01","r":0,"k":["after","weekend","off"],"h":["bella-vista"],"sc":{"nebinger":"pickup","meredith":"pickup","coppin":"pickup","vare-washington":"pickup","mccall":"pickup","columbus-charter":"pickup","stanton":"pickup","marian-anderson":"pickup","independence-charter":"pickup"},"u":"programs/mister-johns-music/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L3421"},"p:music-theatre-philly":{"n":"Music Theatre Philly","m":"match","v":"2026-11-01","r":0,"k":["after","weekend"],"h":["washington-square-west"],"sc":{"mccall":"nearby"},"u":"programs/music-theatre-philly/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L3627"},"p:arden-drama-school":{"n":"Arden Drama School","m":"match","v":"2026-11-01","r":0,"k":["weekend","off"],"h":["old-city"],"sc":{},"u":"programs/arden-drama-school/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L3772"},"p:walnut-street-theatre-school":{"n":"Walnut Street Theatre School","m":"manual","v":"2026-11-01","r":0,"k":["weekend","off"],"h":["washington-square-west"],"sc":{},"u":"programs/walnut-street-theatre-school/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L3880"},"p:coco-academy":{"n":"CoCo Academy","m":"match","v":"2026-11-01","r":0,"k":["after","off"],"h":["bella-vista","queen-village"],"sc":{"nebinger":"pickup","meredith":"pickup","coppin":"pickup","vare-washington":"pickup","mccall":"pickup","columbus-charter":"pickup","stanton":"pickup","marian-anderson":"pickup","independence-charter":"pickup"},"u":"programs/coco-academy/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L3973"},"p:queen-and-rook":{"n":"Queen & Rook Game Cafe","m":"match","v":"2026-11-04","r":0,"k":["after","off"],"h":["queen-village"],"sc":{"nebinger":"pickup","meredith":"pickup","vare-washington":"pickup","mccall":"pickup"},"u":"programs/queen-and-rook/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L4195"},"p:everland-homework-club":{"n":"Homework Club at Everland","m":"match","v":"2026-11-09","r":0,"k":["after"],"h":["queen-village"],"sc":{"meredith":"pickup"},"u":"programs/everland-homework-club/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L4320"},"p:beehive-at-bok":{"n":"Beehive at Bok","m":"match","v":"2026-11-10","r":0,"k":["after","off"],"h":["east-passyunk","rittenhouse"],"sc":{"nebinger":"pickup","coppin":"pickup","vare-washington":"pickup","kirkbride":"pickup","southwark":"pickup","independence-charter":"pickup","greenfield":"pickup","stanton":"pickup","marian-anderson":"pickup","as-jenks":"pickup"},"u":"programs/beehive-at-bok/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L4427"},"p:dandelion-after-school":{"n":"Dandelion After School","m":"match","v":"2026-11-12","r":0,"k":["after","off"],"h":["passyunk-square"],"sc":{"coppin":"pickup","vare-washington":"pickup","nebinger":"nearby","kirkbride":"pickup","southwark":"pickup"},"u":"programs/dandelion-after-school/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L4605"},"p:code-ninjas-south-philly":{"n":"Code Ninjas (South Philly)","m":"manual","v":"2026-11-22","r":0,"k":["after"],"h":["hawthorne"],"sc":{"coppin":"pickup","vare-washington":"nearby"},"u":"programs/code-ninjas-south-philly/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L4745"},"p:brilliant-minds":{"n":"Brilliant Minds","m":"manual","v":"2026-11-07","r":0,"k":["after"],"h":[],"sc":{"coppin":"pickup"},"u":"programs/brilliant-minds/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L4829"},"p:early-childhood-environment":{"n":"Early Childhood Environment","m":"manual","v":"2026-11-07","r":0,"k":["after"],"h":[],"sc":{"coppin":"pickup"},"u":"programs/early-childhood-environment/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L4943"},"p:principal-academy":{"n":"Principal Academy","m":"manual","v":"2026-11-07","r":0,"k":["after"],"h":[],"sc":{"coppin":"pickup"},"u":"programs/principal-academy/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L5057"},"p:little-shepherds":{"n":"Little Shepherds Christian Learning Center","m":"manual","v":"2026-11-07","r":0,"k":["after"],"h":[],"sc":{"coppin":"pickup"},"u":"programs/little-shepherds/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L5171"},"p:movemakers":{"n":"MoveMakers Philly","m":"match","v":"2026-11-01","r":0,"k":["after","weekend","off"],"h":["washington-square-west"],"sc":{"nebinger":"pickup","meredith":"pickup","mccall":"pickup","marian-anderson":"pickup","independence-charter":"pickup","greenfield":"pickup"},"u":"programs/movemakers/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L5285"},"p:kids-on-12th":{"n":"Kids on 12th","m":"match","v":"2026-12-01","r":0,"k":["after","off"],"h":["washington-square-west"],"sc":{"coppin":"pickup","mccall":"pickup","independence-charter":"pickup","greenfield":"pickup","byers":"pickup"},"u":"programs/kids-on-12th/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L5479"},"p:columbus-square-rec":{"n":"Columbus Square Recreation Center","m":"manual","v":"2026-11-01","r":0,"k":["after"],"h":["passyunk-square"],"sc":{"coppin":"pickup","kirkbride":"nearby","columbus-charter":"nearby","childs":"nearby"},"u":"programs/columbus-square-rec/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L5621"},"p:hawthorne-cultural-center":{"n":"Hawthorne Cultural Center","m":"manual","v":"2026-10-05","r":0,"k":["after"],"h":["hawthorne"],"sc":{"nebinger":"nearby","coppin":"pickup","columbus-charter":"nearby","childs":"nearby"},"u":"programs/hawthorne-cultural-center/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L5734"},"p:starr-garden-rec":{"n":"Starr Garden Recreation Center","m":"manual","v":"2026-10-05","r":0,"k":["after"],"h":["society-hill"],"sc":{"nebinger":"nearby","meredith":"nearby","mccall":"nearby","columbus-charter":"nearby"},"u":"programs/starr-garden-rec/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L5824"},"p:palumbo-rec":{"n":"Palumbo Recreation Center","m":"manual","v":"2026-10-05","r":0,"k":["after"],"h":["bella-vista"],"sc":{"nebinger":"nearby","meredith":"nearby","columbus-charter":"nearby"},"u":"programs/palumbo-rec/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L5906"},"p:mighty-writers-el-futuro":{"n":"Mighty Writers El Futuro","m":"match","v":"2026-11-01","r":0,"k":["after"],"h":["bella-vista"],"sc":{"nebinger":"nearby","meredith":"nearby","coppin":"nearby","vare-washington":"nearby","kirkbride":"nearby","columbus-charter":"nearby"},"u":"programs/mighty-writers-el-futuro/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L5974"},"p:free-library-leap":{"n":"Free Library LEAP","m":"manual","v":"2026-10-05","r":0,"k":["after"],"h":["bella-vista"],"sc":{"nebinger":"nearby","meredith":"nearby","vare-washington":"nearby","kirkbride":"nearby","columbus-charter":"nearby","carnell":"nearby"},"u":"programs/free-library-leap/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L6050"},"p:fleisher-art-memorial":{"n":"Fleisher Art Memorial","m":"match","v":"2026-11-01","r":0,"k":["after","weekend","off"],"h":["bella-vista"],"sc":{"nebinger":"nearby","meredith":"nearby","coppin":"nearby","vare-washington":"nearby","mccall":"nearby","kirkbride":"nearby"},"u":"programs/fleisher-art-memorial/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L6134"},"p:makom-community":{"n":"Makom Community","m":"match","v":"2026-11-11","r":0,"k":["after","off"],"h":["graduate-hospital"],"sc":{"vare-washington":"pickup","stanton":"pickup","marian-anderson":"pickup","childs":"pickup","independence-charter":"pickup","greenfield":"pickup"},"u":"programs/makom-community/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L6294"},"p:vare-washington-edey":{"n":"Extended Day, Extended Year at Vare-Washington","m":"manual","v":"2026-11-07","r":0,"k":["after","off"],"h":["pennsport","dickinson-narrows"],"sc":{"vare-washington":"onsite"},"u":"programs/vare-washington-edey/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L6502"},"p:childs-edey":{"n":"Extended Day, Extended Year at Childs","m":"match","v":"2026-11-07","r":0,"k":["after","off"],"h":["point-breeze"],"sc":{"childs":"onsite"},"u":"programs/childs-edey/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L6600"},"p:vare-washington-clubs":{"n":"School clubs and teams at Vare-Washington","m":"manual","v":"2026-12-01","r":0,"k":["after"],"h":["pennsport","dickinson-narrows"],"sc":{"vare-washington":"onsite"},"u":"programs/vare-washington-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L6676"},"p:sunrise-mccall":{"n":"Sunrise of Philadelphia at McCall","m":"match","v":"2026-11-01","r":0,"k":["after"],"h":["society-hill","washington-square-west"],"sc":{"mccall":"onsite"},"u":"programs/sunrise-mccall/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L6959"},"p:sunrise-stanton":{"n":"Sunrise of Philadelphia at Stanton","m":"match","v":"2026-12-01","r":0,"k":["after"],"h":["graduate-hospital"],"sc":{"stanton":"onsite"},"u":"programs/sunrise-stanton/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L7024"},"p:mccall-clubs":{"n":"McCall clubs and teams","m":"manual","v":"2026-12-01","r":0,"k":["after"],"h":["society-hill","washington-square-west"],"sc":{"mccall":"onsite"},"u":"programs/mccall-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L7088"},"p:sawubona-creativity-project":{"n":"Sawubona Creativity Project","m":"match","v":"2026-11-01","r":0,"k":["after","off"],"h":["east-passyunk"],"sc":{"coppin":"pickup"},"u":"programs/sawubona-creativity-project/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L7305"},"p:playarts-day-camps":{"n":"PlayArts day camps","m":"match","v":"2026-12-01","r":0,"k":["off"],"h":["south-kensington"],"sc":{},"u":"programs/playarts-day-camps/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L7378"},"p:philly-rock-gym-day-camps":{"n":"Philadelphia Rock Gym","m":"match","v":"2026-11-01","r":0,"k":["off"],"h":["fishtown","east-falls"],"sc":{},"u":"programs/philly-rock-gym-day-camps/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L7455"},"p:skate-the-foundry":{"n":"Skate The Foundry","m":"match","v":"2026-12-01","r":0,"k":["off"],"h":["west-philadelphia"],"sc":{},"u":"programs/skate-the-foundry/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L7515"},"p:pafa-saturday-art":{"n":"PAFA Saturday Studio Art","m":"match","v":"2026-11-01","r":0,"k":["weekend"],"h":["center-city"],"sc":{},"u":"programs/pafa-saturday-art/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L7578"},"p:moore-young-artists-workshop":{"n":"Moore Young Artists Workshop","m":"manual","v":"2026-11-01","r":0,"k":["weekend"],"h":["logan-square"],"sc":{},"u":"programs/moore-young-artists-workshop/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L7649"},"p:philadelphia-museum-of-art-kids":{"n":"Philadelphia Museum of Art: Art Kids Classes","m":"match","v":"2026-11-01","r":0,"k":["weekend"],"h":["fairmount"],"sc":{},"u":"programs/philadelphia-museum-of-art-kids/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L7737"},"p:made-institute-sunday-sewing":{"n":"MADE Institute: Sunday Sewing","m":"match","v":"2026-12-11","r":0,"k":["weekend"],"h":["west-philadelphia"],"sc":{},"u":"programs/made-institute-sunday-sewing/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L7807"},"p:made-institute-after-school":{"n":"MADE Institute: After School Fashion Club","m":"match","v":"2026-12-16","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"lea":"nearby","penn-alexander":"nearby"},"u":"programs/made-institute-after-school/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L7934"},"p:rock-school-for-dance":{"n":"The Rock School for Dance Education","m":"match","v":"2026-11-07","r":0,"k":["after","weekend"],"h":["south-philadelphia"],"sc":{"vare-washington":"pickup"},"u":"programs/rock-school-for-dance/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L8056"},"p:koresh-school-of-dance":{"n":"Koresh School of Dance","m":"match","v":"2026-11-10","r":0,"k":["after","weekend"],"h":["rittenhouse"],"sc":{"greenfield":"pickup"},"u":"programs/koresh-school-of-dance/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L8145"},"p:school-of-philadelphia-ballet":{"n":"School of Philadelphia Ballet","m":"match","v":"2026-11-01","r":0,"k":["weekend"],"h":["center-city"],"sc":{},"u":"programs/school-of-philadelphia-ballet/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L8257"},"p:zazz-dance":{"n":"ZAZZ","m":"match","v":"2026-11-10","r":0,"k":["after","weekend","off"],"h":["rittenhouse"],"sc":{"greenfield":"pickup","independence-charter":"pickup","marian-anderson":"pickup","byers":"nearby"},"u":"programs/zazz-dance/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L8338"},"p:ics-21st-century":{"n":"21st Century Community Learning Center at Independence Charter","m":"match","v":"2026-11-10","r":0,"k":["after"],"h":["rittenhouse"],"sc":{"independence-charter":"onsite"},"u":"programs/ics-21st-century/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L8531"},"p:beacon-center":{"n":"Beacon Center for Children: After-School Program","m":"match","v":"2026-12-01","r":0,"k":["after"],"h":["rittenhouse"],"sc":{"greenfield":"pickup"},"u":"programs/beacon-center/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L8590"},"p:evolve-dance":{"n":"Evolve Dance","m":"match","v":"2026-11-10","r":0,"k":["after"],"h":["rittenhouse"],"sc":{"greenfield":"pickup","byers":"nearby"},"u":"programs/evolve-dance/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L8684"},"p:martial-posture":{"n":"Martial Posture After School","m":"match","v":"2026-11-10","r":0,"k":["after"],"h":["rittenhouse"],"sc":{"greenfield":"pickup"},"u":"programs/martial-posture/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L8779"},"p:yous-fitfulness":{"n":"Yous “Fitfulness” After-School","m":"match","v":"2026-11-10","r":0,"k":["after"],"h":["rittenhouse"],"sc":{"greenfield":"pickup","marian-anderson":"pickup"},"u":"programs/yous-fitfulness/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L8838"},"p:temple-music-prep-cmsp":{"n":"Temple Music Prep: Community Music Scholars","m":"manual","v":"2026-12-01","r":0,"k":["weekend"],"h":["north-philadelphia"],"sc":{},"u":"programs/temple-music-prep-cmsp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L8926"},"p:wissahickon-skating-club":{"n":"Wissahickon Skating Club","m":"match","v":"2026-11-01","r":0,"k":["weekend"],"h":["chestnut-hill"],"sc":{},"u":"programs/wissahickon-skating-club/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L9001"},"p:penn-ice-rink":{"n":"Penn Ice Rink","m":"manual","v":"2026-11-01","r":0,"k":["weekend"],"h":["university-city"],"sc":{},"u":"programs/penn-ice-rink/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L9075"},"p:starfinder-saturday-soccer":{"n":"Starfinder: Saturday soccer","m":"match","v":"2026-12-01","r":0,"k":["weekend"],"h":["manayunk"],"sc":{},"u":"programs/starfinder-saturday-soccer/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L9145"},"p:franklin-institute-pacts":{"n":"The Franklin Institute: PACTS","m":"manual","v":"2026-12-01","r":0,"k":["weekend"],"h":["logan-square"],"sc":{},"u":"programs/franklin-institute-pacts/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L9213"},"p:macguffin-theatre":{"n":"MacGuffin Theatre & Film Company","m":"match","v":"2026-12-01","r":0,"k":["weekend"],"h":["rittenhouse"],"sc":{},"u":"programs/macguffin-theatre/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L9284"},"p:philadelphia-dance-academy":{"n":"The Philadelphia Dance Academy","m":"match","v":"2026-11-01","r":0,"k":["after"],"h":["old-city"],"sc":{"mccall":"nearby"},"u":"programs/philadelphia-dance-academy/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L9363"},"p:sunrise-kirkbride":{"n":"Sunrise of Philadelphia at Kirkbride","m":"match","v":"2026-12-01","r":0,"k":["after"],"h":["passyunk-square","dickinson-narrows"],"sc":{"kirkbride":"onsite"},"u":"programs/sunrise-kirkbride/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L9459"},"p:sunrise-key":{"n":"Sunrise of Philadelphia at Key","m":"match","v":"2026-12-01","r":0,"k":["after"],"h":["lower-moyamensing"],"sc":{"key":"onsite"},"u":"programs/sunrise-key/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L9521"},"p:kirkbride-clubs":{"n":"Kirkbride clubs and teams","m":"manual","v":"2026-12-01","r":0,"k":["after"],"h":["passyunk-square","dickinson-narrows"],"sc":{"kirkbride":"onsite"},"u":"programs/kirkbride-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L9596"},"p:sunrise-southwark":{"n":"Sunrise of Philadelphia at Southwark","m":"match","v":"2026-11-01","r":0,"k":["after","off"],"h":["east-passyunk"],"sc":{"southwark":"onsite"},"u":"programs/sunrise-southwark/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L9702"},"p:southwark-clubs":{"n":"Southwark clubs and teams","m":"manual","v":"2026-11-01","r":0,"k":["after"],"h":["east-passyunk"],"sc":{"southwark":"onsite"},"u":"programs/southwark-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L9792"},"p:stanton-clubs":{"n":"School clubs and teams at Stanton","m":"manual","v":"2026-12-01","r":0,"k":["after"],"h":["graduate-hospital"],"sc":{"stanton":"onsite"},"u":"programs/stanton-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L9974"},"p:marian-anderson-clubs":{"n":"School clubs and teams at Marian Anderson","m":"manual","v":"2026-12-01","r":0,"k":["after"],"h":["graduate-hospital"],"sc":{"marian-anderson":"onsite"},"u":"programs/marian-anderson-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L10085"},"p:childs-clubs":{"n":"School clubs and teams at Childs","m":"manual","v":"2026-12-01","r":0,"k":["after"],"h":["point-breeze"],"sc":{"childs":"onsite"},"u":"programs/childs-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L10196"},"p:bache-martin-clubs":{"n":"School clubs and teams at Bache-Martin","m":"manual","v":"2026-12-01","r":0,"k":["after"],"h":["fairmount"],"sc":{"bache-martin":"onsite"},"u":"programs/bache-martin-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L10306"},"p:greenfield-clubs":{"n":"School clubs and teams at Greenfield","m":"manual","v":"2026-12-01","r":0,"k":["after"],"h":["rittenhouse"],"sc":{"greenfield":"onsite"},"u":"programs/greenfield-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L10427"},"p:east-passyunk-rec":{"n":"East Passyunk Community Center","m":"manual","v":"2026-10-10","r":0,"k":["after"],"h":["east-passyunk"],"sc":{"southwark":"pickup","coppin":"pickup"},"u":"programs/east-passyunk-rec/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L10541"},"p:philadelphia-martial-arts-academy":{"n":"Philadelphia Martial Arts Academy","m":"match","v":"2026-11-01","r":0,"k":["weekend"],"h":["whitman"],"sc":{},"u":"programs/philadelphia-martial-arts-academy/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L10633"},"p:fitness-alive-south-philly":{"n":"Fitness Alive: swim lessons in South Philly","m":"match","v":"2026-11-01","r":0,"k":["weekend"],"h":["passyunk-square"],"sc":{},"u":"programs/fitness-alive-south-philly/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L10703"},"p:christian-street-ymca":{"n":"Christian Street YMCA","m":"manual","v":"2026-11-01","r":0,"k":["after","off"],"h":["graduate-hospital"],"sc":{"stanton":"pickup","marian-anderson":"pickup","independence-charter":"pickup"},"u":"programs/christian-street-ymca/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L10813"},"p:hudson-table-philadelphia":{"n":"Hudson Table","m":"match","v":"2026-11-01","r":0,"k":["off"],"h":["northern-liberties"],"sc":{},"u":"programs/hudson-table-philadelphia/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L10932"},"p:rizzo-rink":{"n":"Rizzo Rink","m":"manual","v":"2026-10-16","r":0,"k":["weekend"],"h":["pennsport"],"sc":{},"u":"programs/rizzo-rink/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L11002"},"p:flips-4-kidz":{"n":"Flips 4 Kidz","m":"match","v":"2026-12-01","r":0,"k":["weekend"],"h":["east-passyunk"],"sc":{},"u":"programs/flips-4-kidz/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L11073"},"p:equilibrium-dance-academy":{"n":"Equilibrium Dance Academy","m":"match","v":"2026-11-01","r":0,"k":["weekend"],"h":["newbold"],"sc":{},"u":"programs/equilibrium-dance-academy/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L11152"},"p:blue-chip-flag-south-philadelphia":{"n":"Blue Chip Flag football, South Philadelphia","m":"match","v":"2026-12-01","r":0,"k":["weekend"],"h":["packer-park"],"sc":{},"u":"programs/blue-chip-flag-south-philadelphia/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L11230"},"p:kumon-south-philadelphia":{"n":"Kumon Math & Reading Center of South Philadelphia","m":"match","v":"2026-10-16","r":0,"k":["weekend"],"h":["south-philadelphia"],"sc":{},"u":"programs/kumon-south-philadelphia/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L11305"},"p:pennsport-school-of-dance":{"n":"Pennsport School of Dance","m":"match","v":"2026-12-01","r":0,"k":["weekend"],"h":["whitman"],"sc":{},"u":"programs/pennsport-school-of-dance/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L11376"},"p:philly-pack":{"n":"Philly PACK","m":"match","v":"2026-12-01","r":0,"k":["weekend"],"h":["pennsport"],"sc":{},"u":"programs/philly-pack/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L11456"},"p:magic-gardens-family-jams":{"n":"Philadelphia’s Magic Gardens: Family Jams","m":"match","v":"2026-11-01","r":0,"k":["weekend"],"h":["bella-vista"],"sc":{},"u":"programs/magic-gardens-family-jams/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L11548"},"p:phield-house":{"n":"Phield House","m":"match","v":"2026-11-01","r":0,"k":["off"],"h":["callowhill"],"sc":{},"u":"programs/phield-house/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L11619"},"p:philadelphia-school-of-circus-arts":{"n":"Philadelphia School of Circus Arts","m":"match","v":"2026-11-05","r":0,"k":["after","off"],"h":["mount-airy"],"sc":{"lingelbach":"pickup","houston":"pickup"},"u":"programs/philadelphia-school-of-circus-arts/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L11676"},"p:schuylkill-center":{"n":"The Schuylkill Center for Environmental Education","m":"match","v":"2026-11-01","r":0,"k":["off"],"h":["roxborough"],"sc":{},"u":"programs/schuylkill-center/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L11789"},"p:flipout-productions":{"n":"FlipOut Productions","m":"match","v":"2026-11-01","r":0,"k":["off"],"h":["kensington"],"sc":{},"u":"programs/flipout-productions/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L11876"},"p:elite-sports-factory":{"n":"Elite Sports Factory","m":"match","v":"2026-11-01","r":0,"k":["off"],"h":["manayunk"],"sc":{},"u":"programs/elite-sports-factory/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L11934"},"p:movement-callowhill":{"n":"Movement Callowhill","m":"match","v":"2026-11-01","r":0,"k":["off"],"h":["callowhill"],"sc":{},"u":"programs/movement-callowhill/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L12029"},"p:the-philadelphia-school":{"n":"Camp TPS at The Philadelphia School","m":"match","v":"2026-11-01","r":0,"k":["off"],"h":["fitler-square"],"sc":{},"u":"programs/the-philadelphia-school/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L12105"},"p:nlarts":{"n":"NLArts","m":"match","v":"2026-11-01","r":0,"k":["off"],"h":["northern-liberties"],"sc":{},"u":"programs/nlarts/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L12196"},"p:philadelphia-youth-basketball":{"n":"Philadelphia Youth Basketball","m":"match","v":"2026-11-01","r":0,"k":["off"],"h":["east-falls"],"sc":{},"u":"programs/philadelphia-youth-basketball/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L12280"},"p:awbury-arboretum":{"n":"Awbury Arboretum","m":"match","v":"2026-11-01","r":0,"k":["off"],"h":["germantown"],"sc":{},"u":"programs/awbury-arboretum/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L12349"},"p:skilladelphia":{"n":"Skilladelphia","m":"match","v":"2026-10-19","r":0,"k":["after","weekend"],"h":["society-hill"],"sc":{"meredith":"pickup","mccall":"pickup","nebinger":"pickup"},"u":"programs/skilladelphia/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L12424"},"p:philly-art-center-mt-airy":{"n":"Philly Art Center, Mt. Airy","m":"match","v":"2026-11-05","r":0,"k":["after"],"h":["mount-airy"],"sc":{"lingelbach":"pickup","houston":"pickup","jenks":"pickup","henry":"pickup"},"u":"programs/philly-art-center-mt-airy/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L12580"},"p:philly-art-center-fairmount":{"n":"Philly Art Center (Fairmount)","m":"match","v":"2026-11-07","r":0,"k":["after"],"h":["fairmount"],"sc":{"bache-martin":"pickup","independence-charter":"pickup","greenfield":"pickup"},"u":"programs/philly-art-center-fairmount/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L12697"},"p:uykq-after-care":{"n":"Urban Youth King & Queens (UYKQ) After-School","m":"match","v":"2026-11-11","r":0,"k":["after"],"h":["mount-airy","roxborough","germantown"],"sc":{"houston":"onsite","henry":"onsite","cook-wissahickon":"onsite","jb-kelly":"onsite"},"u":"programs/uykq-after-care/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L12806"},"p:byers-after-school":{"n":"Russell Byers Charter School: After School Program","m":"match","v":"2026-11-11","r":0,"k":["after"],"h":["logan-square"],"sc":{"byers":"onsite"},"u":"programs/byers-after-school/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L12938"},"p:cpa-robert-morris":{"n":"Caring People Alliance at Robert Morris","m":"match","v":"2026-11-11","r":0,"k":["after"],"h":["brewerytown"],"sc":{"morris":"onsite"},"u":"programs/cpa-robert-morris/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L12988"},"p:morris-clubs":{"n":"School clubs at Robert Morris","m":"manual","v":"2026-11-11","r":0,"k":["after"],"h":["brewerytown"],"sc":{"morris":"onsite"},"u":"programs/morris-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L13055"},"p:water-tower-rec":{"n":"Water Tower Recreation Center","m":"manual","v":"2026-11-11","r":0,"k":["after"],"h":["chestnut-hill"],"sc":{"jenks":"nearby"},"u":"programs/water-tower-rec/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L13157"},"p:mastermindz-thomas":{"n":"Mastermindz Aftercare at Mastery Thomas","m":"match","v":"2026-11-12","r":0,"k":["after"],"h":["whitman"],"sc":{"mastery-thomas":"onsite"},"u":"programs/mastermindz-thomas/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L13210"},"p:safehaven-thomas":{"n":"SafeHaven Aftercare at Mastery Thomas","m":"match","v":"2026-11-12","r":0,"k":["after"],"h":["whitman"],"sc":{"mastery-thomas":"onsite"},"u":"programs/safehaven-thomas/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L13274"},"p:bgc-emlen":{"n":"Boys & Girls Club at Emlen","m":"match","v":"2026-11-12","r":0,"k":["after"],"h":["mount-airy"],"sc":{"emlen":"onsite"},"u":"programs/bgc-emlen/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L13339"},"p:emlen-clubs":{"n":"School clubs at Emlen","m":"manual","v":"2026-11-12","r":0,"k":["after"],"h":["mount-airy"],"sc":{"emlen":"onsite"},"u":"programs/emlen-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L13398"},"p:legacy-champions-on-the-rise":{"n":"LEGACY Champions on the Rise at Wright","m":"match","v":"2026-11-12","r":0,"k":["after"],"h":["strawberry-mansion"],"sc":{"wright":"onsite"},"u":"programs/legacy-champions-on-the-rise/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L13443"},"p:sbnp-wright":{"n":"Shoot Basketballs NOT People: After School at Wright","m":"match","v":"2026-11-12","r":0,"k":["after"],"h":["strawberry-mansion"],"sc":{"wright":"onsite"},"u":"programs/sbnp-wright/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L13518"},"p:zhang-sah-school-based":{"n":"Zhang Sah School-Based Programs","m":"match","v":"2026-11-12","r":0,"k":["after"],"h":["germantown","paschall"],"sc":{"jb-kelly":"onsite","catharine":"onsite"},"u":"programs/zhang-sah-school-based/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L13581"},"p:iac-edmonds":{"n":"Indochinese American Council (IAC) Afterschool at Edmonds","m":"match","v":"2026-11-12","r":0,"k":["after"],"h":["cedarbrook"],"sc":{"edmonds":"onsite"},"u":"programs/iac-edmonds/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L13662"},"p:ymwic-edmonds":{"n":"Young Men and Women In Charge (YMWIC) at Edmonds","m":"match","v":"2026-11-12","r":0,"k":["after"],"h":["cedarbrook"],"sc":{"edmonds":"onsite"},"u":"programs/ymwic-edmonds/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L13730"},"p:mander-playground":{"n":"Mander Playground","m":"manual","v":"2026-11-12","r":0,"k":["after"],"h":["strawberry-mansion"],"sc":{"wright":"nearby","blaine":"nearby","gideon":"nearby"},"u":"programs/mander-playground/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L13792"},"p:gathers-rec":{"n":"Gathers Recreation Center","m":"manual","v":"2026-11-12","r":0,"k":["after"],"h":["strawberry-mansion"],"sc":{"wright":"nearby","gideon":"nearby","blaine":"nearby"},"u":"programs/gathers-rec/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L13867"},"p:happy-hollow-playground":{"n":"Happy Hollow Playground","m":"manual","v":"2026-11-12","r":0,"k":["after"],"h":["germantown"],"sc":{"jb-kelly":"nearby"},"u":"programs/happy-hollow-playground/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L13933"},"p:ela-willard":{"n":"Early Life Academy at Willard","m":"match","v":"2026-11-13","r":0,"k":["after"],"h":["kensington"],"sc":{"willard":"onsite"},"u":"programs/ela-willard/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L13987"},"p:wes-willard":{"n":"WES Health: WLCAS at Willard","m":"match","v":"2026-11-13","r":0,"k":["after"],"h":["kensington"],"sc":{"willard":"onsite"},"u":"programs/wes-willard/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L14064"},"p:uacs-lea":{"n":"UACS After-School Program at Lea","m":"manual","v":"2026-11-13","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"lea":"onsite"},"u":"programs/uacs-lea/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L14124"},"p:safe-haven-rhoads":{"n":"Safe Haven IV at Rhoads","m":"match","v":"2026-11-13","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"rhoads":"onsite"},"u":"programs/safe-haven-rhoads/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L14209"},"p:rebel-tumblers-rhoads":{"n":"Rebel Arts Movement: Rebel Tumblers at Rhoads","m":"match","v":"2026-11-13","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"rhoads":"onsite"},"u":"programs/rebel-tumblers-rhoads/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L14292"},"p:ymca-juniata-park":{"n":"YMCA OST School Program at Juniata Park","m":"manual","v":"2026-11-13","r":0,"k":["after"],"h":["juniata-park"],"sc":{"juniata-park":"onsite"},"u":"programs/ymca-juniata-park/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L14354"},"p:asas-juniata-park":{"n":"After-School All-Stars at Juniata Park","m":"match","v":"2026-11-13","r":0,"k":["after"],"h":["juniata-park"],"sc":{"juniata-park":"onsite"},"u":"programs/asas-juniata-park/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L14428"},"p:bgc-greenberg":{"n":"Boys & Girls Club at Greenberg","m":"match","v":"2026-11-13","r":0,"k":["after"],"h":["bustleton"],"sc":{"greenberg":"onsite"},"u":"programs/bgc-greenberg/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L14484"},"p:philly-kidz-greenberg":{"n":"Philly KiDZ Initiative at Greenberg","m":"match","v":"2026-11-13","r":0,"k":["after"],"h":["bustleton"],"sc":{"greenberg":"onsite"},"u":"programs/philly-kidz-greenberg/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L14554"},"p:pennypack-environmental-center":{"n":"Pennypack Environmental Center: Afterschool Adventures","m":"manual","v":"2026-11-13","r":0,"k":["after"],"h":["bustleton"],"sc":{"greenberg":"nearby"},"u":"programs/pennypack-environmental-center/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L14629"},"p:gpca-fell":{"n":"GPCA Out of School Time at Fell","m":"match","v":"2026-11-14","r":0,"k":["after"],"h":["whitman"],"sc":{"fell":"onsite"},"u":"programs/gpca-fell/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L14681"},"p:ace-locke":{"n":"Community Council ACE Program at Locke","m":"match","v":"2026-11-14","r":0,"k":["after","off"],"h":["west-philadelphia"],"sc":{"locke":"onsite"},"u":"programs/ace-locke/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L14762"},"p:ela-richmond":{"n":"Early Life Academy at Richmond","m":"match","v":"2026-11-14","r":0,"k":["after"],"h":["port-richmond"],"sc":{"richmond":"onsite"},"u":"programs/ela-richmond/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L14854"},"p:ela-webster":{"n":"Early Life Academy at Webster","m":"match","v":"2026-12-01","r":0,"k":["after"],"h":["kensington"],"sc":{"webster":"onsite"},"u":"programs/ela-webster/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L14930"},"p:webster-clubs":{"n":"After-school clubs at Webster","m":"manual","v":"2026-12-01","r":0,"np":["days","hours","prices","grades"],"k":["after"],"h":["kensington"],"sc":{"webster":"onsite"},"u":"programs/webster-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L15010"},"p:bgc-stephen-girard":{"n":"Boys & Girls Club at Stephen Girard","m":"match","v":"2026-11-14","r":0,"k":["after"],"h":["point-breeze"],"sc":{"stephen-girard":"onsite"},"u":"programs/bgc-stephen-girard/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L15074"},"p:bgc-mifflin":{"n":"Boys & Girls Club at Mifflin","m":"match","v":"2026-11-14","r":0,"k":["after"],"h":["east-falls"],"sc":{"mifflin":"onsite"},"u":"programs/bgc-mifflin/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L15133"},"p:cpa-south-bgc":{"n":"Caring People Alliance: South Philadelphia Boys & Girls Club","m":"match","v":"2026-11-14","r":0,"k":["after"],"h":["south-philadelphia"],"sc":{"stephen-girard":"nearby"},"u":"programs/cpa-south-bgc/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L15192"},"p:lee-cultural-center":{"n":"Lee Cultural Center","m":"manual","v":"2026-11-14","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"locke":"nearby","mya":"nearby","martha-washington":"nearby","belmont-charter":"nearby"},"u":"programs/lee-cultural-center/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L15266"},"p:cohocksink-rec":{"n":"Cohocksink Recreation Center","m":"manual","v":"2026-11-14","r":0,"k":["after"],"h":["port-richmond"],"sc":{"richmond":"nearby"},"u":"programs/cohocksink-rec/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L15335"},"p:ymca-dunbar":{"n":"YMCA Out of School Time at Dunbar","m":"manual","v":"2026-11-15","r":0,"k":["after"],"h":["north-philadelphia"],"sc":{"dunbar":"onsite"},"u":"programs/ymca-dunbar/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L15386"},"p:catholic-charities-cayuga":{"n":"Catholic Charities OST at Cayuga","m":"match","v":"2026-11-15","r":0,"k":["after"],"h":["hunting-park"],"sc":{"cayuga":"onsite"},"u":"programs/catholic-charities-cayuga/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L15452"},"p:catholic-charities-mayfair":{"n":"Catholic Charities OST at Mayfair","m":"match","v":"2026-12-04","r":0,"k":["after"],"h":["mayfair"],"sc":{"mayfair":"onsite"},"u":"programs/catholic-charities-mayfair/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L15521"},"p:bgc-bayard-taylor":{"n":"Boys & Girls Club at Bayard Taylor","m":"match","v":"2026-11-15","r":0,"k":["after"],"h":["hunting-park"],"sc":{"bayard-taylor":"onsite"},"u":"programs/bgc-bayard-taylor/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L15588"},"p:xiente-moffet":{"n":"Xiente After Care at Moffet","m":"match","v":"2026-11-15","r":0,"k":["after"],"h":["south-kensington"],"sc":{"moffet":"onsite"},"u":"programs/xiente-moffet/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L15646"},"p:al-bustan-moffet":{"n":"Al-Bustan Drumming at Moffet","m":"match","v":"2026-11-15","r":0,"k":["after"],"h":["south-kensington"],"sc":{"moffet":"onsite"},"u":"programs/al-bustan-moffet/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L15721"},"p:philly-kidz-anne-frank":{"n":"Philly KiDZ Initiative at Anne Frank","m":"match","v":"2026-11-15","r":0,"k":["after","off"],"h":["bustleton"],"sc":{"anne-frank":"onsite"},"u":"programs/philly-kidz-anne-frank/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L15786"},"p:dendy-rec":{"n":"Dendy Recreation Center","m":"manual","v":"2026-11-15","r":0,"k":["after"],"h":["north-philadelphia"],"sc":{"dunbar":"nearby","ludlow":"nearby"},"u":"programs/dendy-rec/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L15886"},"p:hunting-park-rec":{"n":"Hunting Park Recreation Area","m":"manual","v":"2026-11-15","r":0,"k":["after"],"h":["hunting-park"],"sc":{"cayuga":"nearby","mcclure":"nearby"},"u":"programs/hunting-park-rec/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L15944"},"p:towey-playground":{"n":"Towey Playground","m":"manual","v":"2026-11-15","r":0,"k":["after"],"h":["south-kensington"],"sc":{"moffet":"nearby","adaire":"nearby","hackett":"nearby"},"u":"programs/towey-playground/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L16001"},"p:ymca-kelley":{"n":"YMCA Out of School Time at Kelley","m":"manual","v":"2026-11-16","r":0,"k":["after"],"h":["brewerytown"],"sc":{"kelley":"onsite"},"u":"programs/ymca-kelley/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L16066"},"p:ymca-gideon":{"n":"YMCA Out of School Time at Gideon","m":"manual","v":"2026-11-16","r":0,"k":["after"],"h":["strawberry-mansion"],"sc":{"gideon":"onsite"},"u":"programs/ymca-gideon/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L16131"},"p:ymca-blaine":{"n":"YMCA Out of School Time at Blaine","m":"manual","v":"2026-11-16","r":0,"k":["after"],"h":["strawberry-mansion"],"sc":{"blaine":"onsite"},"u":"programs/ymca-blaine/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L16197"},"p:ymca-hopkinson":{"n":"YMCA Out of School Time at Hopkinson","m":"manual","v":"2026-11-16","r":0,"k":["after"],"h":["juniata-park"],"sc":{"hopkinson":"onsite"},"u":"programs/ymca-hopkinson/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L16274"},"p:kelley-clubs":{"n":"School clubs and teams at Kelley","m":"manual","v":"2026-11-23","r":0,"k":["after"],"h":["brewerytown"],"sc":{"kelley":"onsite"},"u":"programs/kelley-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L16339"},"p:gideon-clubs":{"n":"School clubs and teams at Gideon","m":"manual","v":"2026-11-16","r":0,"k":["after"],"h":["strawberry-mansion"],"sc":{"gideon":"onsite"},"u":"programs/gideon-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L16441"},"p:blaine-clubs":{"n":"School clubs and teams at Blaine","m":"manual","v":"2026-11-16","r":0,"k":["after"],"h":["strawberry-mansion"],"sc":{"blaine":"onsite"},"u":"programs/blaine-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L16557"},"p:hopkinson-clubs":{"n":"School clubs and teams at Hopkinson","m":"manual","v":"2026-11-16","r":0,"k":["after"],"h":["juniata-park"],"sc":{"hopkinson":"onsite"},"u":"programs/hopkinson-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L16662"},"p:penn-alexander-clubs":{"n":"School clubs and teams at Penn Alexander","m":"manual","v":"2026-11-16","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"penn-alexander":"onsite"},"u":"programs/penn-alexander-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L16775"},"p:gpca-steel":{"n":"GPCA After School at Steel","m":"match","v":"2026-11-17","r":0,"k":["after","off"],"h":["nicetown"],"sc":{"steel":"onsite"},"u":"programs/gpca-steel/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L16913"},"p:steel-clubs":{"n":"School clubs and teams at Steel","m":"manual","v":"2026-11-17","r":0,"k":["after"],"h":["nicetown"],"sc":{"steel":"onsite"},"u":"programs/steel-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L17007"},"p:ad-prima-clubs":{"n":"School clubs and teams at Ad Prima","m":"manual","v":"2026-11-17","r":0,"k":["after"],"h":["cedarbrook"],"sc":{"ad-prima":"onsite"},"u":"programs/ad-prima-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L17111"},"p:pyn-conwell":{"n":"PYN AIM Afterschool at Conwell","m":"match","v":"2026-11-17","r":0,"k":["after"],"h":["kensington"],"sc":{"conwell":"onsite"},"u":"programs/pyn-conwell/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L17226"},"p:lets-dance-conwell":{"n":"Philadelphia Ballet: Let’s Dance at Conwell","m":"manual","v":"2026-11-17","r":0,"k":["after"],"h":["kensington"],"sc":{"conwell":"onsite"},"u":"programs/lets-dance-conwell/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L17297"},"p:conwell-clubs":{"n":"School clubs and teams at Conwell","m":"manual","v":"2026-11-17","r":0,"k":["after"],"h":["kensington"],"sc":{"conwell":"onsite"},"u":"programs/conwell-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L17342"},"p:ecs-mya":{"n":"Episcopal Community Services: After School at MYA","m":"match","v":"2026-11-17","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"mya":"onsite"},"u":"programs/ecs-mya/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L17429"},"p:auni-cooking-club":{"n":"AUNI after-school cooking club (Netter Center) at MYA","m":"manual","v":"2026-12-02","r":0,"np":["days","hours","prices","grades"],"k":["after"],"h":["west-philadelphia"],"sc":{"mya":"onsite"},"u":"programs/auni-cooking-club/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L17504"},"p:mya-clubs":{"n":"School clubs and teams at MYA","m":"manual","v":"2026-11-17","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"mya":"onsite"},"u":"programs/mya-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L17572"},"p:ace-martha-washington":{"n":"Community Council ACE Program at Martha Washington","m":"match","v":"2026-11-17","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"martha-washington":"onsite"},"u":"programs/ace-martha-washington/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L17689"},"p:ace-rhoads":{"n":"Community Council ACE Program at Rhoads","m":"match","v":"2026-12-01","r":0,"np":["days","hours","prices","grades"],"k":["after"],"h":["west-philadelphia"],"sc":{"rhoads":"onsite"},"u":"programs/ace-rhoads/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L17772"},"p:dance-exchange-olney":{"n":"Dance Exchange at Olney Elementary","m":"manual","v":"2026-12-01","r":0,"np":["days","hours","prices","grades"],"k":["after"],"h":["olney"],"sc":{"olney":"onsite"},"u":"programs/dance-exchange-olney/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L17823"},"p:martha-washington-clubs":{"n":"School clubs and teams at Martha Washington","m":"manual","v":"2026-11-17","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"martha-washington":"onsite"},"u":"programs/martha-washington-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L17868"},"p:playarts-afterschool":{"n":"PlayArts AfterSchool","m":"match","v":"2026-11-18","r":0,"k":["after"],"h":["fishtown","south-kensington"],"sc":{"adaire":"onsite","moffet":"onsite","hackett":"onsite"},"u":"programs/playarts-afterschool/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L17920"},"p:fishtown-rec":{"n":"Fishtown Recreation Center","m":"manual","v":"2026-11-18","r":0,"k":["after","off"],"h":["fishtown"],"sc":{"adaire":"pickup"},"u":"programs/fishtown-rec/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L18046"},"p:shissler-rec":{"n":"Shissler Recreation Center","m":"manual","v":"2026-11-18","r":0,"k":["after"],"h":["fishtown"],"sc":{"adaire":"pickup","hackett":"pickup"},"u":"programs/shissler-rec/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L18136"},"p:stem-prep":{"n":"STEM Prep: After-School STEM","m":"match","v":"2026-11-18","r":0,"k":["after","off"],"h":["fishtown"],"sc":{"adaire":"pickup"},"u":"programs/stem-prep/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L18216"},"p:adaire-clubs":{"n":"School clubs and teams at Adaire","m":"manual","v":"2026-11-18","r":0,"k":["after"],"h":["fishtown"],"sc":{"adaire":"onsite"},"u":"programs/adaire-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L18305"},"p:community-academy-clubs":{"n":"School clubs and teams at Community Academy","m":"manual","v":"2026-11-18","r":0,"k":["after"],"h":["juniata-park"],"sc":{"community-academy":"onsite"},"u":"programs/community-academy-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L18391"},"p:change-4-a-dollar-mastery-prep":{"n":"Change 4 A Dollar at Mastery Prep","m":"match","v":"2026-11-18","r":0,"k":["after"],"h":["nicetown"],"sc":{"mastery-prep":"onsite"},"u":"programs/change-4-a-dollar-mastery-prep/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L18725"},"p:mastery-prep-clubs":{"n":"School clubs and teams at Mastery Prep","m":"manual","v":"2026-11-23","r":0,"k":["after"],"h":["nicetown"],"sc":{"mastery-prep":"onsite"},"u":"programs/mastery-prep-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L18787"},"p:gamp-clubs":{"n":"School clubs and teams at GAMP","m":"manual","v":"2026-11-18","r":0,"k":["after"],"h":["girard-estates"],"sc":{"gamp":"onsite"},"u":"programs/gamp-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L18871"},"p:aspira-acap-esperanza":{"n":"ASPIRA Children’s Achievement Program at Esperanza Elementary","m":"match","v":"2026-11-18","r":0,"k":["after"],"h":["hunting-park"],"sc":{"esperanza-elementary":"onsite"},"u":"programs/aspira-acap-esperanza/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L19014"},"p:aspira-hostos":{"n":"Hostos After School Program (ASPIRA)","m":"match","v":"2026-12-01","r":0,"np":["hours"],"k":["after"],"h":["olney"],"sc":{"hostos":"onsite"},"u":"programs/aspira-hostos/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L19093"},"p:hostos-clubs":{"n":"After-school sports clubs at Hostos","m":"manual","v":"2026-12-01","r":0,"np":["days","hours","prices"],"k":["after"],"h":["olney"],"sc":{"hostos":"onsite"},"u":"programs/hostos-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L19163"},"p:esperanza-elementary-clubs":{"n":"School clubs and teams at Esperanza Elementary","m":"manual","v":"2026-11-18","r":0,"k":["after"],"h":["hunting-park"],"sc":{"esperanza-elementary":"onsite"},"u":"programs/esperanza-elementary-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L19285"},"p:baywaycares-mastery-cleveland":{"n":"Baywaycares at Mastery Cleveland","m":"match","v":"2026-11-19","r":0,"k":["after"],"h":["nicetown"],"sc":{"mastery-cleveland":"onsite"},"u":"programs/baywaycares-mastery-cleveland/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L19342"},"p:mastery-cleveland-clubs":{"n":"School clubs and teams at Mastery Cleveland","m":"manual","v":"2026-11-19","r":0,"k":["after"],"h":["nicetown"],"sc":{"mastery-cleveland":"onsite"},"u":"programs/mastery-cleveland-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L19406"},"p:asas-mcdaniel":{"n":"After-School All-Stars at McDaniel","m":"match","v":"2026-11-19","r":0,"k":["after"],"h":["point-breeze"],"sc":{"mcdaniel":"onsite"},"u":"programs/asas-mcdaniel/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L19537"},"p:brooklyn-robot-foundry-mcdaniel":{"n":"Brooklyn Robot Foundry at McDaniel","m":"manual","v":"2026-11-19","r":0,"k":["after"],"h":["point-breeze"],"sc":{"mcdaniel":"onsite"},"u":"programs/brooklyn-robot-foundry-mcdaniel/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L19608"},"p:brooklyn-robot-foundry-fundays":{"n":"Brooklyn Robot Foundry: Foundry Fundays (East Falls)","m":"manual","v":"2026-11-22","r":0,"k":["off"],"h":["east-falls"],"sc":{},"u":"programs/brooklyn-robot-foundry-fundays/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L19667"},"p:sunrise-blankenburg":{"n":"Sunrise of Philadelphia at Blankenburg","m":"match","v":"2026-11-19","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"blankenburg":"onsite"},"u":"programs/sunrise-blankenburg/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L19741"},"p:blankenburg-clubs":{"n":"School clubs and programs at Blankenburg","m":"manual","v":"2026-11-19","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"blankenburg":"onsite"},"u":"programs/blankenburg-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L19809"},"p:gla-southwest-clubs":{"n":"School sports at GLA Southwest","m":"manual","v":"2026-11-19","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"gla-southwest":"onsite"},"u":"programs/gla-southwest-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L19908"},"p:hackett-clubs":{"n":"School clubs and activities at Hackett","m":"manual","v":"2026-11-19","r":0,"k":["after"],"h":["fishtown"],"sc":{"hackett":"onsite"},"u":"programs/hackett-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L19977"},"p:uacs-hamilton":{"n":"UACS After-School Program at Hamilton","m":"manual","v":"2026-11-20","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"hamilton":"onsite"},"u":"programs/uacs-hamilton/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L20074"},"p:hamilton-clubs":{"n":"School sports and teams at Hamilton","m":"manual","v":"2026-11-20","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"hamilton":"onsite"},"u":"programs/hamilton-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L20146"},"p:christy-rec":{"n":"Christy Recreation Center","m":"manual","v":"2026-11-20","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"mastery-harrity":"nearby","hamilton":"nearby","bryant":"nearby","add-b-anderson":"nearby"},"u":"programs/christy-rec/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L20215"},"p:baywaycares-mastery-harrity":{"n":"Baywaycares at Mastery Harrity","m":"match","v":"2026-11-20","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"mastery-harrity":"onsite"},"u":"programs/baywaycares-mastery-harrity/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L20289"},"p:mastery-harrity-clubs":{"n":"School clubs and teams at Mastery Harrity","m":"manual","v":"2026-11-20","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"mastery-harrity":"onsite"},"u":"programs/mastery-harrity-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L20352"},"p:right-at-school-ethel-allen":{"n":"Right At School at Dr. Ethel Allen","m":"match","v":"2026-11-20","r":0,"k":["after"],"h":["north-philadelphia"],"sc":{"ethel-allen":"onsite"},"u":"programs/right-at-school-ethel-allen/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L20513"},"p:ethel-allen-clubs":{"n":"School clubs and teams at Ethel Allen","m":"manual","v":"2026-11-20","r":0,"k":["after"],"h":["north-philadelphia"],"sc":{"ethel-allen":"onsite"},"u":"programs/ethel-allen-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L20596"},"p:joshuas-academy-mastery-wister":{"n":"Joshua’s Academy at Mastery Wister","m":"match","v":"2026-11-20","r":0,"k":["after"],"h":["germantown"],"sc":{"mastery-wister":"onsite"},"u":"programs/joshuas-academy-mastery-wister/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L20657"},"p:mastery-wister-clubs":{"n":"School clubs and teams at Mastery Wister","m":"manual","v":"2026-11-20","r":0,"k":["after"],"h":["germantown"],"sc":{"mastery-wister":"onsite"},"u":"programs/mastery-wister-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L20719"},"p:girls-inc-heston":{"n":"Girls Inc. H.Y.P.E. at Heston","m":"match","v":"2026-11-20","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"heston":"onsite"},"u":"programs/girls-inc-heston/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L20834"},"p:heston-clubs":{"n":"School clubs and teams at Heston","m":"manual","v":"2026-11-20","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"heston":"onsite"},"u":"programs/heston-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L20902"},"p:sunrise-mcmichael":{"n":"Sunrise of Philadelphia at McMichael","m":"match","v":"2026-11-21","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"mcmichael":"onsite"},"u":"programs/sunrise-mcmichael/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L21005"},"p:sunrise-powel":{"n":"Sunrise of Philadelphia at Powel","m":"match","v":"2026-12-16","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"powel":"onsite"},"u":"programs/sunrise-powel/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L21074"},"p:mcmichael-clubs":{"n":"School clubs and programs at McMichael","m":"manual","v":"2026-11-21","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"mcmichael":"onsite"},"u":"programs/mcmichael-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L21135"},"p:squashsmarts":{"n":"SquashSmarts","m":"match","v":"2026-11-21","r":0,"k":["after"],"h":["university-city"],"sc":{"mcmichael":"nearby"},"u":"programs/squashsmarts/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L21236"},"p:miles-mack-playground":{"n":"Miles Mack Playground","m":"manual","v":"2026-11-21","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"mcmichael":"nearby","belmont-charter":"nearby"},"u":"programs/miles-mack-playground/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L21298"},"p:cora-northwood":{"n":"YouthCOR at Northwood","m":"match","v":"2026-11-21","r":0,"k":["after"],"h":["northwood"],"sc":{"northwood":"onsite"},"u":"programs/cora-northwood/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L21358"},"p:northwood-clubs":{"n":"School clubs and sports at Northwood","m":"manual","v":"2026-11-21","r":0,"k":["after"],"h":["northwood"],"sc":{"northwood":"onsite"},"u":"programs/northwood-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L21437"},"p:uacs-comegys":{"n":"UACS After-School Program at Comegys","m":"manual","v":"2026-11-21","r":0,"k":["after"],"h":["kingsessing"],"sc":{"comegys":"onsite"},"u":"programs/uacs-comegys/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L21589"},"p:comegys-clubs":{"n":"School sports at Comegys","m":"manual","v":"2026-11-21","r":0,"k":["after"],"h":["kingsessing"],"sc":{"comegys":"onsite"},"u":"programs/comegys-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L21665"},"p:baywaycares-mastery-clymer":{"n":"Baywaycares at Mastery Clymer","m":"match","v":"2026-11-21","r":0,"k":["after"],"h":["north-philadelphia"],"sc":{"mastery-clymer":"onsite"},"u":"programs/baywaycares-mastery-clymer/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L21727"},"p:mastery-clymer-clubs":{"n":"School clubs and teams at Mastery Clymer","m":"manual","v":"2026-11-21","r":0,"k":["after"],"h":["north-philadelphia"],"sc":{"mastery-clymer":"onsite"},"u":"programs/mastery-clymer-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L21791"},"p:harlem-lacrosse-olney":{"n":"Harlem Lacrosse at Olney Elementary","m":"match","v":"2026-11-21","r":0,"k":["after"],"h":["olney"],"sc":{"olney":"onsite"},"u":"programs/harlem-lacrosse-olney/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L21880"},"p:cora-olney":{"n":"CORA Services before and after care at Olney Elementary","m":"match","v":"2026-11-21","r":0,"k":["after"],"h":["olney"],"sc":{"olney":"onsite"},"u":"programs/cora-olney/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L21951"},"p:ziehler-playground":{"n":"Ziehler Playground","m":"manual","v":"2026-11-21","r":0,"k":["after"],"h":["olney"],"sc":{"olney":"nearby"},"u":"programs/ziehler-playground/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L22004"},"p:sunrise-bluford":{"n":"Sunrise of Philadelphia at Bluford","m":"match","v":"2026-11-22","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"bluford":"onsite"},"u":"programs/sunrise-bluford/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L22059"},"p:legacy-mcclure":{"n":"LEGACY Champions on the Rise at McClure","m":"match","v":"2026-11-22","r":0,"k":["after"],"h":["hunting-park"],"sc":{"mcclure":"onsite"},"u":"programs/legacy-mcclure/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L22133"},"p:belmont-academy-ost":{"n":"Belmont Academy after school (OST)","m":"manual","v":"2026-11-22","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"belmont-academy":"onsite"},"u":"programs/belmont-academy-ost/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L22221"},"p:greener-partners-belmont-academy":{"n":"Greener Partners at Belmont Academy","m":"match","v":"2026-11-22","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"belmont-academy":"onsite"},"u":"programs/greener-partners-belmont-academy/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L22312"},"p:belmont-charter-ost":{"n":"Belmont Charter after school (OST)","m":"manual","v":"2026-12-04","r":0,"np":["days","hours","prices"],"k":["after"],"h":["west-philadelphia"],"sc":{"belmont-charter":"onsite"},"u":"programs/belmont-charter-ost/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L22374"},"p:catharine-clubs":{"n":"School clubs and partners at Catharine","m":"manual","v":"2026-11-22","r":0,"k":["after"],"h":["paschall"],"sc":{"catharine":"onsite"},"u":"programs/catharine-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L22506"},"p:mcclure-clubs":{"n":"School clubs and partners at McClure","m":"manual","v":"2026-11-22","r":0,"k":["after"],"h":["hunting-park"],"sc":{"mcclure":"onsite"},"u":"programs/mcclure-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L22622"},"p:bluford-clubs":{"n":"School clubs, teams and partners at Bluford","m":"manual","v":"2026-11-22","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"bluford":"onsite"},"u":"programs/bluford-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L22714"},"p:mccreesh-playground":{"n":"McCreesh Playground","m":"manual","v":"2026-11-22","r":0,"k":["after"],"h":["paschall"],"sc":{"catharine":"nearby"},"u":"programs/mccreesh-playground/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L22835"},"p:sunrise-bryant":{"n":"Sunrise of Philadelphia at Bryant","m":"match","v":"2026-11-22","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"bryant":"onsite"},"u":"programs/sunrise-bryant/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L22890"},"p:bryant-clubs":{"n":"School clubs and partners at Bryant","m":"manual","v":"2026-11-22","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"bryant":"onsite"},"u":"programs/bryant-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L22963"},"p:ecs-add-b-anderson":{"n":"Episcopal Community Services: After School at Add B. Anderson","m":"match","v":"2026-11-23","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"add-b-anderson":"onsite"},"u":"programs/ecs-add-b-anderson/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L23114"},"p:add-b-anderson-clubs":{"n":"School clubs and partners at Add B. Anderson","m":"manual","v":"2026-11-23","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"add-b-anderson":"onsite"},"u":"programs/add-b-anderson-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L23191"},"p:ymca-rhodes":{"n":"YMCA Out of School Time at Rhodes","m":"manual","v":"2026-11-23","r":0,"k":["after"],"h":["north-philadelphia"],"sc":{"rhodes":"onsite"},"u":"programs/ymca-rhodes/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L23320"},"p:rhodes-clubs":{"n":"School clubs and teams at Rhodes","m":"manual","v":"2026-11-23","r":0,"k":["after"],"h":["north-philadelphia"],"sc":{"rhodes":"onsite"},"u":"programs/rhodes-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L23395"},"p:shuler-playground":{"n":"Shuler Playground","m":"manual","v":"2026-11-23","r":0,"k":["after"],"h":["north-philadelphia"],"sc":{"rhodes":"nearby","peirce":"nearby"},"u":"programs/shuler-playground/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L23480"},"p:ymca-duckrey":{"n":"YMCA Out of School Time at Duckrey","m":"manual","v":"2026-11-23","r":0,"k":["after"],"h":["north-philadelphia"],"sc":{"duckrey":"onsite"},"u":"programs/ymca-duckrey/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L23542"},"p:duckrey-clubs":{"n":"School teams and after-school programs at Duckrey","m":"manual","v":"2026-11-23","r":0,"k":["after"],"h":["north-philadelphia"],"sc":{"duckrey":"onsite"},"u":"programs/duckrey-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L23618"},"p:winchester-playground":{"n":"Winchester Playground","m":"manual","v":"2026-11-23","r":0,"k":["after"],"h":["north-philadelphia"],"sc":{"duckrey":"nearby"},"u":"programs/winchester-playground/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L23701"},"p:ymca-potter-thomas":{"n":"YMCA Out of School Time at Potter-Thomas","m":"manual","v":"2026-11-23","r":0,"k":["after"],"h":["north-philadelphia"],"sc":{"potter-thomas":"onsite"},"u":"programs/ymca-potter-thomas/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L23769"},"p:potter-thomas-clubs":{"n":"School clubs and partners at Potter-Thomas","m":"manual","v":"2026-11-23","r":0,"k":["after"],"h":["north-philadelphia"],"sc":{"potter-thomas":"onsite"},"u":"programs/potter-thomas-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L23835"},"p:mastermindz-mastery-mann":{"n":"Mastermindz Aftercare at Mastery Mann","m":"match","v":"2026-11-23","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"mastery-mann":"onsite"},"u":"programs/mastermindz-mastery-mann/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L23932"},"p:mastery-mann-clubs":{"n":"School clubs and teams at Mastery Mann","m":"manual","v":"2026-11-23","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"mastery-mann":"onsite"},"u":"programs/mastery-mann-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L23994"},"p:mastermindz-mastery-smedley":{"n":"Mastermindz Aftercare at Mastery Smedley","m":"match","v":"2026-12-04","r":0,"k":["after"],"h":["frankford"],"sc":{"mastery-smedley":"onsite"},"u":"programs/mastermindz-mastery-smedley/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L24117"},"p:mastery-smedley-clubs":{"n":"School clubs and teams at Mastery Smedley","m":"manual","v":"2026-12-04","r":0,"k":["after"],"h":["frankford"],"sc":{"mastery-smedley":"onsite"},"u":"programs/mastery-smedley-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L24182"},"p:tacony-clubs":{"n":"School clubs and teams at Tacony Academy","m":"manual","v":"2026-12-04","r":0,"k":["after"],"h":["rhawnhurst"],"sc":{"tacony":"onsite"},"u":"programs/tacony-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L24384"},"p:north-light-kidzone":{"n":"North Light KidZone","m":"match","v":"2026-11-24","r":0,"k":["after"],"h":["manayunk"],"sc":{"dobson":"pickup"},"u":"programs/north-light-kidzone/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L24471"},"p:dobson-clubs":{"n":"School clubs and teams at Dobson","m":"manual","v":"2026-11-24","r":0,"k":["after"],"h":["manayunk"],"sc":{"dobson":"onsite"},"u":"programs/dobson-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L24543"},"p:roxy-after-school":{"n":"Roxy After-School Program","m":"match","v":"2026-11-30","r":0,"k":["after"],"h":["roxborough"],"sc":{"shawmont":"pickup","green-woods":"pickup"},"u":"programs/roxy-after-school/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L24680"},"p:shawmont-clubs":{"n":"School clubs and partners at Shawmont","m":"manual","v":"2026-11-24","r":0,"k":["after"],"h":["roxborough"],"sc":{"shawmont":"onsite"},"u":"programs/shawmont-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L24765"},"p:ymca-base-fitzpatrick":{"n":"YMCA Before & After School Enrichment at Fitzpatrick","m":"manual","v":"2026-11-24","r":0,"k":["after"],"h":["millbrook"],"sc":{"fitzpatrick":"onsite"},"u":"programs/ymca-base-fitzpatrick/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L24907"},"p:pyn-fitzpatrick":{"n":"PYN AIM Afterschool at Fitzpatrick","m":"match","v":"2026-11-24","r":0,"k":["after"],"h":["millbrook"],"sc":{"fitzpatrick":"onsite"},"u":"programs/pyn-fitzpatrick/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L24977"},"p:fitzpatrick-clubs":{"n":"School clubs at Fitzpatrick","m":"manual","v":"2026-11-24","r":0,"k":["after"],"h":["millbrook"],"sc":{"fitzpatrick":"onsite"},"u":"programs/fitzpatrick-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L25040"},"p:launch-philly-dick":{"n":"Launch Philly Creative Kids at William Dick","m":"match","v":"2026-11-24","r":0,"k":["after"],"h":["strawberry-mansion"],"sc":{"dick":"onsite"},"u":"programs/launch-philly-dick/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L25177"},"p:dick-partners":{"n":"School partners at William Dick","m":"manual","v":"2026-11-24","r":0,"k":["after"],"h":["strawberry-mansion"],"sc":{"dick":"onsite"},"u":"programs/dick-partners/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L25247"},"p:as-jenks-clubs":{"n":"School clubs at A.S. Jenks","m":"manual","v":"2026-11-24","r":0,"k":["after"],"h":["lower-moyamensing"],"sc":{"as-jenks":"onsite"},"u":"programs/as-jenks-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L25297"},"p:cyba-basketball":{"n":"CYBA Free After School Sports Program at William Dick","m":"match","v":"2026-11-24","r":0,"k":["after"],"h":["strawberry-mansion"],"sc":{"dick":"onsite"},"u":"programs/cyba-basketball/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L25384"},"p:sunrise-bregy":{"n":"Sunrise of Philadelphia at Bregy","m":"match","v":"2026-11-25","r":0,"k":["after"],"h":["girard-estates"],"sc":{"bregy":"onsite"},"u":"programs/sunrise-bregy/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L25438"},"p:bregy-clubs":{"n":"School clubs and partners at Bregy","m":"manual","v":"2026-11-25","r":0,"k":["after"],"h":["girard-estates"],"sc":{"bregy":"onsite"},"u":"programs/bregy-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L25502"},"p:launch-philly-peirce":{"n":"Launch Philly at Peirce","m":"match","v":"2026-11-25","r":0,"k":["after"],"h":["north-philadelphia"],"sc":{"peirce":"onsite"},"u":"programs/launch-philly-peirce/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L25634"},"p:peirce-clubs":{"n":"School clubs and partners at Peirce","m":"manual","v":"2026-11-25","r":0,"k":["after"],"h":["north-philadelphia"],"sc":{"peirce":"onsite"},"u":"programs/peirce-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L25707"},"p:methodist-services-welsh":{"n":"Methodist Services after school at Welsh","m":"match","v":"2026-11-25","r":0,"k":["after"],"h":["north-philadelphia"],"sc":{"welsh":"onsite"},"u":"programs/methodist-services-welsh/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L25803"},"p:welsh-partners":{"n":"School partners at Welsh","m":"manual","v":"2026-11-25","r":0,"k":["after"],"h":["north-philadelphia"],"sc":{"welsh":"onsite"},"u":"programs/welsh-partners/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L25868"},"p:fell-partners":{"n":"School partners at Fell","m":"manual","v":"2026-11-25","r":0,"k":["after"],"h":["whitman"],"sc":{"fell":"onsite"},"u":"programs/fell-partners/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L25992"},"p:pyb-mifflin":{"n":"Philadelphia Youth Basketball at Mifflin","m":"match","v":"2026-11-25","r":0,"k":["after"],"h":["east-falls"],"sc":{"mifflin":"onsite"},"u":"programs/pyb-mifflin/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L26043"},"p:bayard-taylor-partners":{"n":"School partners at Bayard Taylor","m":"manual","v":"2026-11-25","r":0,"k":["after"],"h":["hunting-park"],"sc":{"bayard-taylor":"onsite"},"u":"programs/bayard-taylor-partners/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L26092"},"p:legacy-oec":{"n":"LEGACY Champions on the Rise at OEC","m":"match","v":"2026-11-26","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"oec":"onsite"},"u":"programs/legacy-oec/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L26150"},"p:oec-clubs":{"n":"School clubs, teams and partners at OEC","m":"manual","v":"2026-11-26","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"oec":"onsite"},"u":"programs/oec-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L26243"},"p:legacy-pennell":{"n":"LEGACY Champions on the Rise at Pennell","m":"match","v":"2026-11-26","r":0,"k":["after"],"h":["ogontz"],"sc":{"pennell":"onsite"},"u":"programs/legacy-pennell/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L26428"},"p:pennell-clubs":{"n":"School clubs and partners at Pennell","m":"manual","v":"2026-11-26","r":0,"k":["after"],"h":["ogontz"],"sc":{"pennell":"onsite"},"u":"programs/pennell-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L26512"},"p:right-at-school-prince-hall":{"n":"Right At School at Prince Hall","m":"match","v":"2026-11-26","r":0,"k":["after"],"h":["west-oak-lane"],"sc":{"prince-hall":"onsite"},"u":"programs/right-at-school-prince-hall/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L26632"},"p:prince-hall-clubs":{"n":"School clubs and partners at Prince Hall","m":"manual","v":"2026-11-26","r":0,"k":["after"],"h":["west-oak-lane"],"sc":{"prince-hall":"onsite"},"u":"programs/prince-hall-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L26714"},"p:mural-arts-lamberton":{"n":"Mural Arts after school at Lamberton","m":"match","v":"2026-11-26","r":0,"np":["days","hours","prices","grades"],"k":["after"],"h":["west-philadelphia"],"sc":{"lamberton":"onsite"},"u":"programs/mural-arts-lamberton/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L26780"},"p:lamberton-clubs":{"n":"School clubs and partners at Lamberton","m":"manual","v":"2026-11-26","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"lamberton":"onsite"},"u":"programs/lamberton-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L26841"},"p:yalc-ellwood":{"n":"Young Achievers Learning Center at Ellwood","m":"match","v":"2026-11-26","r":0,"k":["after"],"h":["east-oak-lane"],"sc":{"ellwood":"onsite"},"u":"programs/yalc-ellwood/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L26939"},"p:ellwood-clubs":{"n":"School clubs at Ellwood","m":"manual","v":"2026-11-26","r":0,"k":["after"],"h":["east-oak-lane"],"sc":{"ellwood":"onsite"},"u":"programs/ellwood-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L27009"},"p:ymca-hartranft":{"n":"YMCA Out of School Time at Hartranft","m":"manual","v":"2026-11-25","r":0,"k":["after"],"h":["north-philadelphia"],"sc":{"hartranft":"onsite"},"u":"programs/ymca-hartranft/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L27169"},"p:hartranft-clubs":{"n":"School clubs and teams at Hartranft","m":"manual","v":"2026-11-25","r":0,"k":["after"],"h":["north-philadelphia"],"sc":{"hartranft":"onsite"},"u":"programs/hartranft-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L27234"},"p:sunrise-barry":{"n":"Sunrise of Philadelphia at Barry","m":"match","v":"2026-11-25","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"barry":"onsite"},"u":"programs/sunrise-barry/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L27381"},"p:barry-clubs":{"n":"School clubs and partners at Barry","m":"manual","v":"2026-11-25","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"barry":"onsite"},"u":"programs/barry-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L27454"},"p:ymca-sheppard":{"n":"YMCA Out of School Time at Sheppard","m":"manual","v":"2026-11-28","r":0,"k":["after"],"h":["fairhill"],"sc":{"sheppard":"onsite"},"u":"programs/ymca-sheppard/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L27591"},"p:sheppard-clubs":{"n":"School programs at Sheppard","m":"manual","v":"2026-11-28","r":0,"np":["days","hours","prices","grades"],"k":["after"],"h":["fairhill"],"sc":{"sheppard":"onsite"},"u":"programs/sheppard-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L27664"},"p:bgc-ludlow":{"n":"Boys & Girls Club at Ludlow","m":"match","v":"2026-11-28","r":0,"np":["days","hours","prices","grades"],"k":["after"],"h":["ludlow"],"sc":{"ludlow":"onsite"},"u":"programs/bgc-ludlow/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L27758"},"p:ludlow-clubs":{"n":"School clubs, teams and partners at Ludlow","m":"manual","v":"2026-11-28","r":0,"np":["days","hours","prices","grades"],"k":["after"],"h":["ludlow"],"sc":{"ludlow":"onsite"},"u":"programs/ludlow-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L27812"},"p:girard-partners":{"n":"School partners at Stephen Girard","m":"manual","v":"2026-11-28","r":0,"np":["days","hours","prices","grades"],"k":["after"],"h":["point-breeze"],"sc":{"stephen-girard":"onsite"},"u":"programs/girard-partners/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L27934"},"p:hackett-partners":{"n":"After-school programs the school names at Hackett","m":"manual","v":"2026-11-28","r":0,"np":["days","hours","prices","grades"],"k":["after"],"h":["fishtown"],"sc":{"hackett":"onsite"},"u":"programs/hackett-partners/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L28020"},"p:baywaycares-northwood":{"n":"Baywaycares at Northwood","m":"match","v":"2026-11-30","r":0,"np":["days","hours","prices","grades"],"k":["after"],"h":["northwood"],"sc":{"northwood":"onsite"},"u":"programs/baywaycares-northwood/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L28098"},"p:green-woods-clubs":{"n":"After-school clubs and teams at Green Woods","m":"manual","v":"2026-11-30","r":0,"k":["after"],"h":["roxborough"],"sc":{"green-woods":"onsite"},"u":"programs/green-woods-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L28156"},"p:sunrise-morton":{"n":"Sunrise of Philadelphia at Morton","m":"match","v":"2026-11-28","r":0,"k":["after"],"h":["elmwood"],"sc":{"morton":"onsite"},"u":"programs/sunrise-morton/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L28482"},"p:morton-clubs":{"n":"School clubs and teams at Morton","m":"manual","v":"2026-11-28","r":0,"np":["days","hours","prices","grades"],"k":["after"],"h":["elmwood"],"sc":{"morton":"onsite"},"u":"programs/morton-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L28557"},"p:new-foundations-paw-pals":{"n":"Paw Pals Aftercare at New Foundations","m":"match","v":"2026-11-29","r":0,"k":["after"],"h":["holmesburg"],"sc":{"new-foundations":"onsite"},"u":"programs/new-foundations-paw-pals/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L28629"},"p:new-foundations-clubs":{"n":"School teams at New Foundations","m":"manual","v":"2026-11-29","r":0,"np":["hours","prices"],"k":["after"],"h":["holmesburg"],"sc":{"new-foundations":"onsite"},"u":"programs/new-foundations-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L28687"},"p:bgc-ben-franklin":{"n":"Boys & Girls Club at Ben Franklin","m":"match","v":"2026-11-27","r":0,"np":["days","hours","prices","grades"],"k":["after"],"h":["crescentville"],"sc":{"ben-franklin":"onsite"},"u":"programs/bgc-ben-franklin/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L28852"},"p:bgc-sullivan":{"n":"Boys & Girls Club at Sullivan","m":"match","v":"2026-11-27","r":0,"np":["days","hours","prices","grades"],"k":["after"],"h":["frankford"],"sc":{"sullivan":"onsite"},"u":"programs/bgc-sullivan/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L28902"},"p:bgc-forrest":{"n":"Boys & Girls Club at Forrest","m":"match","v":"2026-11-27","r":0,"k":["after"],"h":["mayfair"],"sc":{"forrest":"onsite"},"u":"programs/bgc-forrest/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L28952"},"p:methodist-services-farrell":{"n":"Methodist Services after school at Farrell","m":"match","v":"2026-11-27","r":0,"k":["after"],"h":["rhawnhurst"],"sc":{"farrell":"onsite"},"u":"programs/methodist-services-farrell/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L29022"},"p:methodist-services-gompers":{"n":"Methodist Services after school at Gompers","m":"match","v":"2026-12-04","r":0,"k":["after"],"h":["west-philadelphia"],"sc":{"gompers":"onsite"},"u":"programs/methodist-services-gompers/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L29095"},"p:al-bustan-farrell":{"n":"Al-Bustan Arab Arts at Farrell","m":"match","v":"2026-11-27","r":0,"k":["after"],"h":["rhawnhurst"],"sc":{"farrell":"onsite"},"u":"programs/al-bustan-farrell/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L29161"},"p:occcda-carnell":{"n":"OCCCDA After School at Carnell","m":"match","v":"2026-11-27","r":0,"k":["after"],"h":["oxford-circle"],"sc":{"carnell":"onsite"},"u":"programs/occcda-carnell/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L29234"},"p:yalc-carnell":{"n":"Young Achievers Learning Center at Carnell","m":"match","v":"2026-11-27","r":0,"k":["after"],"h":["oxford-circle"],"sc":{"carnell":"onsite"},"u":"programs/yalc-carnell/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L29298"},"p:tarken-rec":{"n":"Tarken Recreation Center","m":"manual","v":"2026-11-27","r":0,"np":["days","hours"],"k":["after"],"h":["oxford-circle"],"sc":{"carnell":"pickup"},"u":"programs/tarken-rec/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L29369"},"p:carmella-playground":{"n":"Carmella Playground","m":"manual","v":"2026-11-27","r":0,"np":["days","hours"],"k":["after"],"h":["frankford"],"sc":{"sullivan":"nearby"},"u":"programs/carmella-playground/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L29435"},"p:gambrel-playground":{"n":"Gambrel Playground","m":"manual","v":"2026-11-27","r":0,"np":["days","hours"],"k":["after"],"h":["frankford"],"sc":{"sullivan":"nearby","mastery-smedley":"nearby"},"u":"programs/gambrel-playground/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L29496"},"p:russo-park":{"n":"Russo Park","m":"manual","v":"2026-11-27","r":0,"np":["days","hours"],"k":["after"],"h":["holmesburg"],"sc":{"forrest":"nearby"},"u":"programs/russo-park/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L29562"},"p:ben-franklin-clubs":{"n":"School clubs and partners at Ben Franklin","m":"manual","v":"2026-11-27","r":0,"np":["days","hours","prices","grades"],"k":["after"],"h":["crescentville"],"sc":{"ben-franklin":"onsite"},"u":"programs/ben-franklin-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L29624"},"p:sullivan-clubs":{"n":"School clubs and partners at Sullivan","m":"manual","v":"2026-11-27","r":0,"np":["days","hours","prices","grades"],"k":["after"],"h":["frankford"],"sc":{"sullivan":"onsite"},"u":"programs/sullivan-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L29823"},"p:farrell-clubs":{"n":"School clubs and partners at Farrell","m":"manual","v":"2026-11-27","r":0,"np":["days","hours","prices","grades"],"k":["after"],"h":["rhawnhurst"],"sc":{"farrell":"onsite"},"u":"programs/farrell-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L29900"},"p:forrest-clubs":{"n":"School clubs and partners at Forrest","m":"manual","v":"2026-11-27","r":0,"np":["days","hours","prices","grades"],"k":["after"],"h":["mayfair"],"sc":{"forrest":"onsite"},"u":"programs/forrest-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L30077"},"p:carnell-clubs":{"n":"School partners at Carnell","m":"manual","v":"2026-11-27","r":0,"np":["days","hours","prices","grades"],"k":["after"],"h":["oxford-circle"],"sc":{"carnell":"onsite"},"u":"programs/carnell-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L30190"},"p:bgc-solis-cohen":{"n":"Boys & Girls Club at Solis-Cohen","m":"match","v":"2026-12-05","r":0,"k":["after"],"h":["oxford-circle"],"sc":{"solis-cohen":"onsite"},"u":"programs/bgc-solis-cohen/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L30244"},"p:cora-jh-brown":{"n":"YouthCOR before and after care at J.H. Brown","m":"match","v":"2026-12-05","r":0,"np":["days","prices","grades"],"k":["after"],"h":["holmesburg"],"sc":{"jh-brown":"onsite"},"u":"programs/cora-jh-brown/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L30313"},"p:jh-brown-clubs":{"n":"School clubs and teams at J.H. Brown","m":"manual","v":"2026-12-05","r":0,"np":["days","hours","prices","grades"],"k":["after"],"h":["holmesburg"],"sc":{"jh-brown":"onsite"},"u":"programs/jh-brown-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L30374"},"p:penrose-clubs":{"n":"School clubs, music and teams at Penrose","m":"manual","v":"2026-12-05","r":0,"np":["days","hours","prices","grades"],"k":["after"],"h":["eastwick"],"sc":{"penrose":"onsite"},"u":"programs/penrose-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L30459"},"p:iac-cooke":{"n":"Indochinese American Council (IAC) Afterschool at Cooke","m":"match","v":"2026-12-06","r":0,"np":["prices"],"k":["after"],"h":["logan"],"sc":{"cooke":"onsite"},"u":"programs/iac-cooke/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L30597"},"p:pyn-cooke":{"n":"PYN AIM Afterschool at Cooke","m":"match","v":"2026-12-06","r":0,"np":["days","hours","prices","grades"],"k":["after"],"h":["logan"],"sc":{"cooke":"onsite"},"u":"programs/pyn-cooke/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L30666"},"p:pal-tilden":{"n":"PAL Center at Tilden","m":"match","v":"2026-12-06","r":0,"k":["after"],"h":["elmwood"],"sc":{"tilden":"onsite"},"u":"programs/pal-tilden/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L30730"},"p:tilden-clubs":{"n":"School clubs and teams at Tilden","m":"manual","v":"2026-12-06","r":0,"np":["days","hours","prices"],"k":["after"],"h":["elmwood"],"sc":{"tilden":"onsite"},"u":"programs/tilden-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L30807"},"p:ad-prima-overbrook-clubs":{"n":"School clubs and teams at Ad Prima Overbrook","m":"manual","v":"2026-12-06","r":0,"k":["after"],"h":["overbrook"],"sc":{"ad-prima-overbrook":"onsite"},"u":"programs/ad-prima-overbrook-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L30923"},"p:beyond-basic-learning-academy":{"n":"Beyond Basic Learning Academy","m":"match","v":"2026-12-11","r":0,"np":["prices","pickup schools"],"k":["after"],"h":["brewerytown"],"sc":{"gideon":"nearby","dick":"nearby","kelley":"nearby","blaine":"nearby","wright":"nearby","morris":"nearby"},"u":"programs/beyond-basic-learning-academy/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L31002"},"p:wcs-after-school":{"n":"Wissahickon Charter After School Program","m":"match","v":"2026-12-13","r":0,"np":["days","hours"],"k":["after"],"h":["mount-airy"],"sc":{"wissahickon-charter-awbury":"onsite","wissahickon-charter-fernhill":"onsite"},"u":"programs/wcs-after-school/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L31105"},"p:wcs-sports-clubs":{"n":"School sports and extracurricular activities","m":"manual","v":"2026-12-13","r":0,"np":["days","hours","prices","grades"],"k":["after"],"h":["mount-airy","germantown"],"sc":{"wissahickon-charter-awbury":"onsite","wissahickon-charter-fernhill":"onsite"},"u":"programs/wcs-sports-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L31166"},"p:phillys-got-dance":{"n":"Philly’s Got Dance","m":"match","v":"2026-12-13","r":0,"np":["prices"],"k":["after","weekend"],"h":["university-city"],"sc":{},"u":"programs/phillys-got-dance/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L31246"},"p:action-karate-south-philly":{"n":"Action Karate South Philadelphia","m":"match","v":"2026-12-14","r":0,"np":["days","hours","prices","pickup schools"],"k":["after"],"h":["pennsport-dickinson-narrows"],"sc":{"vare-washington":"nearby","kirkbride":"nearby","southwark":"nearby","key":"nearby"},"u":"programs/action-karate-south-philly/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L31330"},"p:ycca":{"n":"Young Children’s Center for the Arts (YCCA)","m":"match","v":"2026-12-19","r":0,"np":["days","hours","prices","grades","pickup schools"],"k":["after"],"h":["queen-village"],"sc":{"vare-washington":"nearby","nebinger":"nearby","meredith":"nearby"},"u":"programs/ycca/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L31405"},"p:musicologie-center-city":{"n":"Musicologie Center City","m":"match","v":"2026-12-17","r":0,"np":["hours","pickup schools"],"k":["after"],"h":["bella-vista"],"sc":{"mccall":"nearby","nebinger":"nearby","meredith":"nearby","independence-charter":"nearby","greenfield":"nearby","stanton":"nearby","marian-anderson":"nearby","childs":"nearby","columbus-charter":"nearby","coppin":"nearby","vare-washington":"nearby"},"u":"programs/musicologie-center-city/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L31482"},"p:allens-lane-art-center":{"n":"Allens Lane Art Center","m":"match","v":"2026-12-23","r":0,"np":["pickup schools"],"k":["after"],"h":["mount-airy"],"sc":{"henry":"nearby","houston":"nearby"},"u":"programs/allens-lane-art-center/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L31626"},"p:yalc-pollock":{"n":"Young Achievers Learning Center at Pollock","m":"match","v":"2026-12-23","r":0,"k":["after"],"h":["pennypack"],"sc":{"pollock":"onsite"},"u":"programs/yalc-pollock/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L31690"},"p:pollock-clubs":{"n":"School after-school activities at Pollock","m":"manual","v":"2026-12-23","r":0,"np":["days","hours","prices","grades"],"k":["after"],"h":["pennypack"],"sc":{"pollock":"onsite"},"u":"programs/pollock-clubs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/programs.json#L31752"},"c:philly-inmovement-summer-camp":{"n":"Philly InMovement summer camp (summer camp)","m":"match","v":"2026-12-31","r":0,"k":["summer"],"h":["queen-village","east-passyunk"],"sc":{},"u":"summer-camps/philly-inmovement-summer-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L6"},"c:northwestern-stables-summer-camp":{"n":"Northwestern Stables Summer Camp (summer camp)","m":"match","v":"2026-12-31","r":0,"k":["summer"],"h":["chestnut-hill"],"sc":{},"u":"summer-camps/northwestern-stables-summer-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L61"},"c:philly-art-center":{"n":"Philly Art Center (summer camp)","m":"match","v":"2026-12-30","r":0,"k":["summer"],"h":["fairmount","queen-village","mount-airy"],"sc":{},"u":"summer-camps/philly-art-center/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L108"},"c:fleisher-art-memorial-camp":{"n":"Fleisher Art Memorial (summer camp)","m":"match","v":"2027-01-01","r":0,"k":["summer"],"h":["bella-vista"],"sc":{},"u":"summer-camps/fleisher-art-memorial-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L171"},"c:holy-child-academy-summer-camp":{"n":"Holy Child Academy Summer Camp (summer camp)","m":"match","v":"2026-12-29","r":0,"k":["summer"],"h":[],"sc":{},"u":"summer-camps/holy-child-academy-summer-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L210"},"c:falcon-hill-camp-rosemont":{"n":"Falcon Hill Camp at Holy Child School at Rosemont (summer camp)","m":"match","v":"2026-12-29","r":0,"k":["summer"],"h":[],"sc":{},"u":"summer-camps/falcon-hill-camp-rosemont/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L249"},"c:mister-johns-music-camp":{"n":"Mister John’s Music (summer camp)","m":"match","v":"2026-12-28","r":0,"k":["summer"],"h":["bella-vista"],"sc":{},"u":"summer-camps/mister-johns-music-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L298"},"c:fitness-alive-swim-camp":{"n":"Fitness Alive summer swim camps (summer camp)","m":"match","v":"2026-12-28","r":0,"k":["summer"],"h":["passyunk-square"],"sc":{},"u":"summer-camps/fitness-alive-swim-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L359"},"c:music-theatre-philly-camp":{"n":"Music Theatre Philly (summer camp)","m":"match","v":"2026-12-31","r":0,"k":["summer"],"h":["washington-square-west","hawthorne"],"sc":{},"u":"summer-camps/music-theatre-philly-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L407"},"c:movemakers-camp":{"n":"MoveMakers Philly (summer camp)","m":"match","v":"2026-12-25","r":0,"k":["summer"],"h":["rittenhouse","washington-square-west"],"sc":{},"u":"summer-camps/movemakers-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L462"},"c:christian-street-ymca-day-camp":{"n":"Christian Street YMCA summer camp (summer camp)","m":"manual","v":"2026-12-26","r":0,"k":["summer"],"h":["graduate-hospital"],"sc":{},"u":"summer-camps/christian-street-ymca-day-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L507"},"c:yous-fitfulness-summer-camp":{"n":"Yous Fitfulness & Mindfulness Summer Camp (summer camp)","m":"match","v":"2026-12-31","r":0,"k":["summer"],"h":["rittenhouse"],"sc":{},"u":"summer-camps/yous-fitfulness-summer-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L573"},"c:queen-and-rook-camp":{"n":"Queen & Rook Game Cafe (summer camp)","m":"match","v":"2026-12-30","r":0,"k":["summer"],"h":["queen-village"],"sc":{},"u":"summer-camps/queen-and-rook-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L630"},"c:west-philadelphia-ymca-day-camp":{"n":"West Philadelphia YMCA summer camp (summer camp)","m":"manual","v":"2026-12-25","r":0,"k":["summer"],"h":["west-philadelphia"],"sc":{},"u":"summer-camps/west-philadelphia-ymca-day-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L670"},"c:columbia-north-ymca-day-camp":{"n":"Columbia North YMCA summer camp (summer camp)","m":"manual","v":"2026-12-25","r":0,"k":["summer"],"h":["north-philadelphia"],"sc":{},"u":"summer-camps/columbia-north-ymca-day-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L736"},"c:parent-infant-center-summer-camp":{"n":"Parent Infant Center summer camp (summer camp)","m":"match","v":"2026-12-30","r":0,"k":["summer"],"h":["university-city"],"sc":{},"u":"summer-camps/parent-infant-center-summer-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L803"},"c:philadelphia-city-rowing-camp":{"n":"Philadelphia City Rowing learn-to-row camp (summer camp)","m":"match","v":"2026-12-30","r":0,"k":["summer"],"h":["fairmount"],"sc":{},"u":"summer-camps/philadelphia-city-rowing-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L847"},"c:parks-and-rec-camps":{"n":"Philadelphia Parks & Recreation day camps (summer camp)","m":"manual","v":"2026-12-30","r":0,"k":["summer"],"h":[],"sc":{},"u":"summer-camps/parks-and-rec-camps/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L888"},"c:parks-and-rec-art-camp":{"n":"Philadelphia Parks & Recreation Visual Arts Summer Camp (summer camp)","m":"manual","v":"2026-12-29","r":0,"k":["summer"],"h":["olney","fairhill","elmwood"],"sc":{},"u":"summer-camps/parks-and-rec-art-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L920"},"c:theatre-horizon-woodmere":{"n":"Theatre Horizon drama camp at Woodmere (summer camp)","m":"match","v":"2026-12-20","r":0,"k":["summer"],"h":["chestnut-hill"],"sc":{},"u":"summer-camps/theatre-horizon-woodmere/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L969"},"c:butchers-sew-shop-camp":{"n":"Butcher’s Sew Shop Junior (summer camp)","m":"manual","v":"2026-12-29","r":0,"k":["summer"],"h":["bella-vista"],"sc":{},"u":"summer-camps/butchers-sew-shop-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L1004"},"c:clay-studio-camp":{"n":"The Clay Studio (summer camp)","m":"match","v":"2026-12-29","r":0,"k":["summer"],"h":["south-kensington"],"sc":{},"u":"summer-camps/clay-studio-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L1042"},"c:pafa-camp":{"n":"PAFA summer art camp (summer camp)","m":"match","v":"2026-12-26","r":0,"k":["summer"],"h":["center-city"],"sc":{},"u":"summer-camps/pafa-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L1094"},"c:moore-young-artists":{"n":"Moore College of Art & Design youth courses (summer camp)","m":"manual","v":"2026-12-29","r":0,"k":["summer"],"h":["logan-square"],"sc":{},"u":"summer-camps/moore-young-artists/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L1139"},"c:school-of-rock-philadelphia":{"n":"School of Rock Philadelphia (summer camp)","m":"manual","v":"2026-12-21","r":0,"k":["summer"],"h":["callowhill"],"sc":{},"u":"summer-camps/school-of-rock-philadelphia/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L1187"},"c:arden-summer-camp":{"n":"Arden Drama School (summer camp)","m":"match","v":"2026-12-30","r":0,"k":["summer"],"h":["old-city"],"sc":{},"u":"summer-camps/arden-summer-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L1244"},"c:camp-walnut":{"n":"Camp Walnut at Walnut Street Theatre (summer camp)","m":"manual","v":"2026-12-25","r":0,"k":["summer"],"h":["washington-square-west"],"sc":{},"u":"summer-camps/camp-walnut/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L1293"},"c:macguffin-camps":{"n":"MacGuffin Theatre & Film Company (summer camp)","m":"match","v":"2026-12-25","r":0,"k":["summer"],"h":["rittenhouse"],"sc":{},"u":"summer-camps/macguffin-camps/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L1337"},"c:flipout-camp":{"n":"FlipOut Productions (summer camp)","m":"match","v":"2026-12-29","r":0,"k":["summer"],"h":["kensington"],"sc":{},"u":"summer-camps/flipout-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L1383"},"c:philadelphia-ballet-camps":{"n":"School of Philadelphia Ballet dance camps (summer camp)","m":"match","v":"2026-12-20","r":0,"k":["summer"],"h":["center-city"],"sc":{},"u":"summer-camps/philadelphia-ballet-camps/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L1451"},"c:movement-fishtown-summer-camp":{"n":"Movement Fishtown Summer Climbing Program (summer camp)","m":"match","v":"2027-01-01","r":0,"k":["summer"],"h":["south-kensington"],"sc":{},"u":"summer-camps/movement-fishtown-summer-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L1507"},"c:wissahickon-figure-skating":{"n":"Wissahickon Skating Club figure skating camp (summer camp)","m":"match","v":"2026-12-28","r":0,"k":["summer"],"h":["chestnut-hill"],"sc":{},"u":"summer-camps/wissahickon-figure-skating/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L1561"},"c:philadelphia-dance-academy":{"n":"The Philadelphia Dance Academy (summer camp)","m":"match","v":"2026-12-27","r":0,"k":["summer"],"h":["old-city"],"sc":{},"u":"summer-camps/philadelphia-dance-academy/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L1596"},"c:legacy-tennis-camp":{"n":"Legacy Youth Tennis community camp (summer camp)","m":"match","v":"2026-12-29","r":0,"k":["summer"],"h":["cobbs-creek","fox-chase","fitler-square","chestnut-hill"],"sc":{},"u":"summer-camps/legacy-tennis-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L1657"},"c:ceo-camp-phield-house":{"n":"C.E.O. Camp at Phield House (summer camp)","m":"match","v":"2026-12-28","r":0,"k":["summer"],"h":["callowhill"],"sc":{},"u":"summer-camps/ceo-camp-phield-house/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L1701"},"c:awbury-adventures":{"n":"Awbury Adventures at Awbury Arboretum (summer camp)","m":"match","v":"2026-12-14","r":0,"k":["summer"],"h":["germantown"],"sc":{},"u":"summer-camps/awbury-adventures/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L1740"},"c:camp-schuylkill":{"n":"Camp Schuylkill at the Schuylkill Center (summer camp)","m":"match","v":"2026-12-21","r":0,"k":["summer"],"h":["roxborough"],"sc":{},"u":"summer-camps/camp-schuylkill/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L1793"},"c:morris-arboretum-camp":{"n":"Nature Explorers at Morris Arboretum & Gardens (summer camp)","m":"match","v":"2026-12-12","r":0,"k":["summer"],"h":["chestnut-hill"],"sc":{},"u":"summer-camps/morris-arboretum-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L1850"},"c:quintessence-theatre-camp":{"n":"Quintessence Theatre Camp (summer camp)","m":"match","v":"2026-12-27","r":0,"k":["summer"],"h":["mount-airy"],"sc":{},"u":"summer-camps/quintessence-theatre-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L1911"},"c:project-home-summer-camp":{"n":"Project HOME K-8 Summer Camp (summer camp)","m":"match","v":"2027-01-01","r":0,"k":["summer"],"h":["north-philadelphia"],"sc":{},"u":"summer-camps/project-home-summer-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L1952"},"c:ardmore-avenue-youth-camp":{"n":"Ardmore Avenue Youth Camp (summer camp)","m":"match","v":"2027-01-01","r":0,"k":["summer"],"h":[],"sc":{},"u":"summer-camps/ardmore-avenue-youth-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L2004"},"c:circus-arts-camp":{"n":"Philadelphia School of Circus Arts (summer camp)","m":"match","v":"2026-12-28","r":0,"k":["summer"],"h":["mount-airy"],"sc":{},"u":"summer-camps/circus-arts-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L2047"},"c:work-to-ride-camp":{"n":"Work to Ride at Chamounix Equestrian Center (summer camp)","m":"match","v":"2026-12-28","r":0,"k":["summer"],"h":["west-fairmount-park"],"sc":{},"u":"summer-camps/work-to-ride-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L2084"},"c:seaport-summer-camp":{"n":"Seaport Summer Camp at Independence Seaport Museum (summer camp)","m":"match","v":"2027-01-01","r":0,"k":["summer"],"h":["penn-s-landing"],"sc":{},"u":"summer-camps/seaport-summer-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L2125"},"c:taller-puertorriqueno-camp":{"n":"Taller Puertorriqueño (summer camp)","m":"match","v":"2026-12-27","r":0,"k":["summer"],"h":["fairhill"],"sc":{},"u":"summer-camps/taller-puertorriqueno-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L2163"},"c:camp-tps":{"n":"Camp TPS at The Philadelphia School (summer camp)","m":"match","v":"2026-12-24","r":0,"k":["summer"],"h":["fitler-square"],"sc":{},"u":"summer-camps/camp-tps/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L2202"},"c:ymca-day-camps":{"n":"Greater Philadelphia YMCA day camps (summer camp)","m":"manual","v":"2026-12-27","r":0,"k":["summer"],"h":["roxborough"],"sc":{},"u":"summer-camps/ymca-day-camps/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L2252"},"c:summer-achievers-edey":{"n":"Summer Achievers at Extended Day, Extended Year schools (summer camp)","m":"manual","v":"2026-12-30","r":0,"k":["summer"],"h":[],"sc":{},"u":"summer-camps/summer-achievers-edey/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L2322"},"c:allens-lane-art-camp":{"n":"Allens Lane Art Center summer art camp (summer camp)","m":"match","v":"2026-12-13","r":0,"k":["summer"],"h":["mount-airy"],"sc":{},"u":"summer-camps/allens-lane-art-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L2362"},"c:nlarts-summer-camp":{"n":"NLArts summer art camp (summer camp)","m":"match","v":"2026-12-27","r":0,"k":["summer"],"h":["northern-liberties"],"sc":{},"u":"summer-camps/nlarts-summer-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L2415"},"c:yes-and-camp":{"n":"Yes! And… Collaborative Arts camps (summer camp)","m":"match","v":"2026-12-31","r":0,"k":["summer"],"h":["germantown"],"sc":{},"u":"summer-camps/yes-and-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L2465"},"c:zazz-summer-camp":{"n":"ZAZZ Dance & Drama (summer camp)","m":"match","v":"2026-12-25","r":0,"k":["summer"],"h":["rittenhouse"],"sc":{},"u":"summer-camps/zazz-summer-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L2505"},"c:sawubona-summer-camp":{"n":"Sawubona Creativity Project (summer camp)","m":"match","v":"2026-12-10","r":0,"k":["summer"],"h":["east-passyunk"],"sc":{},"u":"summer-camps/sawubona-summer-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L2551"},"c:zoomdance-camp":{"n":"ZoomDance camp (summer camp)","m":"match","v":"2026-12-31","r":0,"k":["summer"],"h":["passyunk-square"],"sc":{},"u":"summer-camps/zoomdance-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L2582"},"c:dandelion-summer-camp":{"n":"The Dandelion Project summer camp (summer camp)","m":"match","v":"2026-12-17","r":0,"k":["summer"],"h":["passyunk-square","south-philadelphia"],"sc":{},"u":"summer-camps/dandelion-summer-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L2620"},"c:rutabaga-naturearts":{"n":"Rutabaga NatureArts summer camp (summer camp)","m":"match","v":"2026-11-01","r":0,"k":["summer"],"h":["east-falls"],"sc":{},"u":"summer-camps/rutabaga-naturearts/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L2661"},"c:skate-the-foundry-camp":{"n":"Skate The Foundry skateboard camp (summer camp)","m":"match","v":"2026-12-28","r":0,"k":["summer"],"h":["west-philadelphia","fairmount"],"sc":{},"u":"summer-camps/skate-the-foundry-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L2700"},"c:lavner-tech-camp-upenn":{"n":"Camp Tech Revolution at UPenn (Lavner) (summer camp)","m":"match","v":"2026-12-29","r":0,"k":["summer"],"h":["university-city"],"sc":{},"u":"summer-camps/lavner-tech-camp-upenn/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L2746"},"c:philly-rock-gym-camps":{"n":"Philadelphia Rock Gym summer camps (summer camp)","m":"match","v":"2026-12-22","r":0,"k":["summer"],"h":["fishtown","east-falls"],"sc":{},"u":"summer-camps/philly-rock-gym-camps/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L2797"},"c:coco-academy-summer-camp":{"n":"CoCo Academy (summer camp)","m":"match","v":"2026-10-07","r":0,"k":["summer"],"h":["bella-vista","queen-village"],"sc":{},"u":"summer-camps/coco-academy-summer-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L2850"},"c:philly-pack-summer-camp":{"n":"Philly PACK (summer camp)","m":"match","v":"2026-12-21","r":0,"k":["summer"],"h":["pennsport"],"sc":{},"u":"summer-camps/philly-pack-summer-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L2891"},"c:esf-camps":{"n":"ESF Camps (summer camp)","m":"match","v":"2027-01-01","r":0,"k":["summer"],"h":["logan-square","chestnut-hill"],"sc":{},"u":"summer-camps/esf-camps/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L2964"},"c:skateboard-academy-rizzo-rink":{"n":"The Skateboard Academy summer camp at Rizzo Rink (summer camp)","m":"manual","v":"2026-12-27","r":0,"k":["summer"],"h":["pennsport"],"sc":{},"u":"summer-camps/skateboard-academy-rizzo-rink/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L3031"},"c:hawk-hill-day-camp":{"n":"Hawk Hill Day Camp at Saint Joseph’s University (Future Stars) (summer camp)","m":"match","v":"2026-12-26","r":0,"k":["summer"],"h":["west-philadelphia"],"sc":{},"u":"summer-camps/hawk-hill-day-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L3067"},"c:kids-on-12th-summer-camp":{"n":"Kids on 12th summer camp (summer camp)","m":"match","v":"2027-01-01","r":0,"k":["summer"],"h":["washington-square-west"],"sc":{},"u":"summer-camps/kids-on-12th-summer-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L3120"},"c:stem-prep-summer-camp":{"n":"STEM Prep summer camp (summer camp)","m":"match","v":"2026-12-27","r":0,"k":["summer"],"h":["fishtown"],"sc":{},"u":"summer-camps/stem-prep-summer-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L3164"},"c:camp-nerd-street":{"n":"Camp Nerd Street video game and esports camp (summer camp)","m":"match","v":"2026-12-24","r":0,"k":["summer"],"h":["callowhill"],"sc":{},"u":"summer-camps/camp-nerd-street/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L3224"},"c:makom-community-camp":{"n":"Makom Community (summer camp)","m":"match","v":"2026-12-28","r":0,"k":["summer"],"h":["graduate-hospital"],"sc":{},"u":"summer-camps/makom-community-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L3268"},"c:natural-creativity-camp":{"n":"Creativity Camp at Natural Creativity (summer camp)","m":"match","v":"2026-12-28","r":0,"k":["summer"],"h":["east-falls"],"sc":{},"u":"summer-camps/natural-creativity-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L3311"},"c:neighborhub-summer-in-the-city":{"n":"The NeighborHub: Summer in the City (summer camp)","m":"match","v":"2027-01-01","r":0,"k":["summer"],"h":["society-hill"],"sc":{},"u":"summer-camps/neighborhub-summer-in-the-city/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L3350"},"c:miquon-day-camp":{"n":"Miquon Day Camp (summer camp)","m":"match","v":"2026-12-21","r":0,"k":["summer"],"h":[],"sc":{},"u":"summer-camps/miquon-day-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L3393"},"c:waldorf-school-summer-camps":{"n":"Summer camps at the Waldorf School of Philadelphia (summer camp)","m":"match","v":"2026-12-26","r":0,"k":["summer"],"h":["germantown"],"sc":{},"u":"summer-camps/waldorf-school-summer-camps/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L3442"},"c:greene-street-friends-summerfriends":{"n":"SummerFriends Camp at Greene Street Friends School (summer camp)","m":"match","v":"2026-12-27","r":0,"k":["summer"],"h":["germantown"],"sc":{},"u":"summer-camps/greene-street-friends-summerfriends/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L3500"},"c:college-settlement-day-camp":{"n":"Day Camp at the Summer Camps at College Settlement (summer camp)","m":"match","v":"2026-12-31","r":0,"k":["summer"],"h":[],"sc":{},"u":"summer-camps/college-settlement-day-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L3547"},"c:ensemble-arts-summer-arts-sessions":{"n":"Ensemble Arts Philly Middle School Summer Arts Sessions (summer camp)","m":"match","v":"2027-01-01","r":0,"k":["summer"],"h":["center-city"],"sc":{},"u":"summer-camps/ensemble-arts-summer-arts-sessions/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L3599"},"c:play-on-philly-summer":{"n":"Play On Philly Summer Program (summer camp)","m":"match","v":"2026-12-30","r":0,"k":["summer"],"h":["north-philadelphia"],"sc":{},"u":"summer-camps/play-on-philly-summer/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L3642"},"c:la-salle-steam-summer-camp":{"n":"La Salle University STEAM Summer Enrichment Camp (summer camp)","m":"manual","v":"2026-12-28","r":0,"k":["summer"],"h":["north-philadelphia"],"sc":{},"u":"summer-camps/la-salle-steam-summer-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L3688"},"c:drexel-young-dragons":{"n":"Young Dragons summer STEAM camps at Drexel University (summer camp)","m":"manual","v":"2026-12-29","r":0,"k":["summer"],"h":[],"sc":{},"u":"summer-camps/drexel-young-dragons/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L3728"},"c:riverbend-gladwyne-camp":{"n":"Riverbend summer camp at the Gladwyne Preserve (summer camp)","m":"match","v":"2026-12-27","r":0,"k":["summer"],"h":[],"sc":{},"u":"summer-camps/riverbend-gladwyne-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L3763"},"c:friends-central-summer-programs":{"n":"Friends’ Central Summer Programs (summer camp)","m":"match","v":"2026-12-29","r":0,"k":["summer"],"h":[],"sc":{},"u":"summer-camps/friends-central-summer-programs/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L3803"},"c:germantown-academy-summer-camps":{"n":"Germantown Academy Summer Camps (summer camp)","m":"match","v":"2026-12-30","r":0,"k":["summer"],"h":[],"sc":{},"u":"summer-camps/germantown-academy-summer-camps/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L3855"},"c:abington-art-center-camps":{"n":"Abington Art Center summer camps (summer camp)","m":"match","v":"2026-12-31","r":0,"k":["summer"],"h":[],"sc":{},"u":"summer-camps/abington-art-center-camps/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L3905"},"c:penn-state-abington-summer-camps":{"n":"Kids and Teen College Summer Camps at Penn State Abington (summer camp)","m":"manual","v":"2026-12-26","r":0,"k":["summer"],"h":[],"sc":{},"u":"summer-camps/penn-state-abington-summer-camps/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L3944"},"c:summerside-camps-sch":{"n":"Summerside Camps at SCH Academy (summer camp)","m":"match","v":"2027-01-01","r":0,"k":["summer"],"h":["chestnut-hill"],"sc":{},"u":"summer-camps/summerside-camps-sch/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L3987"},"c:germantown-friends-summer-camps":{"n":"Germantown Friends School Summer Camps (summer camp)","m":"match","v":"2027-01-01","r":0,"k":["summer"],"h":["germantown"],"sc":{},"u":"summer-camps/germantown-friends-summer-camps/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L4038"},"c:medical-explorers":{"n":"Medical Explorers (summer camp)","m":"match","v":"2026-12-17","r":0,"k":["summer"],"h":[],"sc":{},"u":"summer-camps/medical-explorers/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L4080"},"c:haverford-innovation-studio":{"n":"Haverford Summer Academy: Innovation Studio (summer camp)","m":"match","v":"2026-12-18","r":0,"k":["summer"],"h":[],"sc":{},"u":"summer-camps/haverford-innovation-studio/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L4134"},"c:summer-at-baldwin-day-camp":{"n":"Summer at Baldwin Day Camp (summer camp)","m":"match","v":"2026-12-26","r":0,"k":["summer"],"h":[],"sc":{},"u":"summer-camps/summer-at-baldwin-day-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L4185"},"c:tyler-arboretum-summer-camp":{"n":"Tyler Arboretum summer camp (summer camp)","m":"match","v":"2026-12-31","r":0,"k":["summer"],"h":[],"sc":{},"u":"summer-camps/tyler-arboretum-summer-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L4230"},"c:playarts-summer-camp":{"n":"PlayArts Summer Camp (summer camp)","m":"match","v":"2026-12-22","r":0,"k":["summer"],"h":["south-kensington"],"sc":{},"u":"summer-camps/playarts-summer-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L4289"},"c:haverford-ymca-day-camp":{"n":"Haverford YMCA summer camp (summer camp)","m":"manual","v":"2026-12-30","r":0,"k":["summer"],"h":[],"sc":{},"u":"summer-camps/haverford-ymca-day-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L4337"},"c:mpfs-summer-friends":{"n":"Summer Friends at Media-Providence Friends School (summer camp)","m":"match","v":"2026-12-29","r":0,"k":["summer"],"h":[],"sc":{},"u":"summer-camps/mpfs-summer-friends/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L4403"},"c:bala-house-montessori-summer-camp":{"n":"Bala House Montessori summer camp (summer camp)","m":"match","v":"2026-12-31","r":0,"k":["summer"],"h":[],"sc":{},"u":"summer-camps/bala-house-montessori-summer-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L4456"},"c:northeast-family-ymca-day-camp":{"n":"Northeast Family YMCA summer camp (summer camp)","m":"manual","v":"2026-12-30","r":0,"k":["summer"],"h":[],"sc":{},"u":"summer-camps/northeast-family-ymca-day-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L4504"},"c:willow-grove-ymca-day-camp":{"n":"Willow Grove YMCA summer camp (summer camp)","m":"manual","v":"2026-12-30","r":0,"k":["summer"],"h":[],"sc":{},"u":"summer-camps/willow-grove-ymca-day-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L4569"},"c:uykq-summer-enrichment-camp":{"n":"UYKQ Summer Enrichment Camp (summer camp)","m":"match","v":"2026-12-24","r":0,"k":["summer"],"h":["germantown"],"sc":{},"u":"summer-camps/uykq-summer-enrichment-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L4636"},"c:camp-beehive":{"n":"Beehive summer crafting camps (summer camp)","m":"match","v":"2027-01-01","r":0,"k":["summer"],"h":["east-passyunk","rittenhouse"],"sc":{},"u":"summer-camps/camp-beehive/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L4677"},"c:made-institute-summer-camp":{"n":"Made Institute Fashion Summer Camp (summer camp)","m":"match","v":"2026-12-24","r":0,"k":["summer"],"h":["west-philadelphia"],"sc":{},"u":"summer-camps/made-institute-summer-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L4734"},"c:camp-kef":{"n":"Camp Kef at the Kaiserman JCC (summer camp)","m":"match","v":"2026-12-24","r":0,"k":["summer"],"h":[],"sc":{},"u":"summer-camps/camp-kef/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L4811"},"c:rock-school-junior-intensive":{"n":"The Rock School Junior Intensive (summer camp)","m":"match","v":"2026-12-26","r":0,"k":["summer"],"h":["south-philadelphia"],"sc":{},"u":"summer-camps/rock-school-junior-intensive/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L4877"},"c:main-line-art-center-camp":{"n":"Main Line Art Center Summer Art Camp (summer camp)","m":"match","v":"2026-12-28","r":0,"k":["summer"],"h":[],"sc":{},"u":"summer-camps/main-line-art-center-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L4924"},"c:pyo-summer-string-camp":{"n":"PYO Music Institute Summer String Camp (summer camp)","m":"match","v":"2026-12-28","r":0,"k":["summer"],"h":[],"sc":{},"u":"summer-camps/pyo-summer-string-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L4965"},"c:girl-scouts-shelly-ridge-day-camp":{"n":"Camp Shelly Ridge day camp (Girl Scouts of Eastern Pennsylvania) (summer camp)","m":"match","v":"2026-12-29","r":0,"k":["summer"],"h":[],"sc":{},"u":"summer-camps/girl-scouts-shelly-ridge-day-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L5017"},"c:wolf-pac-summer-theatre-camp":{"n":"Wolf Performing Arts Center Summer Theatre Camp (summer camp)","m":"match","v":"2026-12-30","r":0,"k":["summer"],"h":[],"sc":{},"u":"summer-camps/wolf-pac-summer-theatre-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L5069"},"c:penn-charter-summer-camps":{"n":"Penn Charter Summer Camps (summer camp)","m":"match","v":"2026-12-30","r":0,"k":["summer"],"h":["east-falls"],"sc":{},"u":"summer-camps/penn-charter-summer-camps/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L5125"},"c:movement-callowhill-summer-camp":{"n":"Movement Callowhill Summer Climbing Program (summer camp)","m":"match","v":"2027-01-01","r":0,"k":["summer"],"h":["callowhill"],"sc":{},"u":"summer-camps/movement-callowhill-summer-camp/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/camps.json#L5188"},"p:test-listing-premium":{"n":"Test Listing (Premium)","m":"match","v":"2026-10-12","r":0,"k":["after"],"h":[],"sc":{"nebinger":"pickup"},"u":"programs/test-listing-premium/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/test-listings.json#L3","t":1},"p:test-listing-free":{"n":"Test Listing (Free)","m":"match","v":"2026-10-12","r":0,"np":["days"],"k":["after"],"h":[],"sc":{"nebinger":"pickup"},"u":"programs/test-listing-free/","g":"https://github.com/shwamansilverbauer/phillyafterschool/blob/main/data/test-listings.json#L43","t":1}}', true);
$KINDS = json_decode('{"after":"After school","weekend":"Weekend classes","off":"Day camps","summer":"Summer camps"}', true);
$HOODS = json_decode('{"bella-vista":"Bella Vista","brewerytown":"Brewerytown","bustleton":"Bustleton","callowhill":"Callowhill","cedarbrook":"Cedarbrook","center-city":"Center City","chestnut-hill":"Chestnut Hill","cobbs-creek":"Cobbs Creek","crescentville":"Crescentville","dickinson-narrows":"Dickinson Narrows","east-falls":"East Falls","east-oak-lane":"East Oak Lane","east-passyunk":"East Passyunk","eastwick":"Eastwick","elmwood":"Elmwood","fairhill":"Fairhill","fairmount":"Fairmount","fishtown":"Fishtown","fitler-square":"Fitler Square","fox-chase":"Fox Chase","frankford":"Frankford","germantown":"Germantown","girard-estates":"Girard Estates","graduate-hospital":"Graduate Hospital","hawthorne":"Hawthorne","holmesburg":"Holmesburg","hunting-park":"Hunting Park","juniata-park":"Juniata Park","kensington":"Kensington","kingsessing":"Kingsessing","logan":"Logan","logan-square":"Logan Square","lower-moyamensing":"Lower Moyamensing","ludlow":"Ludlow","manayunk":"Manayunk","mayfair":"Mayfair","millbrook":"Millbrook","mount-airy":"Mount Airy","newbold":"Newbold","nicetown":"Nicetown","north-philadelphia":"North Philadelphia","northern-liberties":"Northern Liberties","northwood":"Northwood","ogontz":"Ogontz","old-city":"Old City","olney":"Olney","overbrook":"Overbrook","oxford-circle":"Oxford Circle","packer-park":"Packer Park","paschall":"Paschall","passyunk-square":"Passyunk Square","penn-s-landing":"Penn’s Landing","pennsport":"Pennsport","pennsport-dickinson-narrows":"Pennsport / Dickinson Narrows","pennypack":"Pennypack","point-breeze":"Point Breeze","port-richmond":"Port Richmond","queen-village":"Queen Village","rhawnhurst":"Rhawnhurst","rittenhouse":"Rittenhouse","roxborough":"Roxborough","society-hill":"Society Hill","south-kensington":"South Kensington","south-philadelphia":"South Philadelphia","strawberry-mansion":"Strawberry Mansion","university-city":"University City","washington-square-west":"Washington Square West","west-fairmount-park":"West Fairmount Park","west-oak-lane":"West Oak Lane","west-philadelphia":"West Philadelphia","whitman":"Whitman"}', true);
$SCHOOLS_AZ = json_decode('{"as-jenks":"A.S. Jenks","ad-prima":"Ad Prima","ad-prima-overbrook":"Ad Prima Overbrook","adaire":"Adaire","add-b-anderson":"Add B. Anderson","anne-frank":"Anne Frank","bache-martin":"Bache-Martin","barry":"Barry","bayard-taylor":"Bayard Taylor","belmont-academy":"Belmont Academy","belmont-charter":"Belmont Charter","ben-franklin":"Ben Franklin","blaine":"Blaine","blankenburg":"Blankenburg","bluford":"Bluford","bregy":"Bregy","bryant":"Bryant","henry":"C.W. Henry","carnell":"Carnell","catharine":"Catharine","cayuga":"Cayuga","childs":"Childs","columbus-charter":"Columbus Charter","comegys":"Comegys","community-academy":"Community Academy","conwell":"Conwell","cook-wissahickon":"Cook-Wissahickon","cooke":"Cooke","coppin":"Coppin","dobson":"Dobson","duckrey":"Duckrey","dunbar":"Dunbar","edmonds":"Edmonds","ellwood":"Ellwood","emlen":"Emlen","esperanza-elementary":"Esperanza Elementary","ethel-allen":"Ethel Allen","farrell":"Farrell","fell":"Fell","fitzpatrick":"Fitzpatrick","forrest":"Forrest","gamp":"GAMP","gideon":"Gideon","gla-southwest":"GLA Southwest","gompers":"Gompers","green-woods":"Green Woods","greenberg":"Greenberg","greenfield":"Greenfield","hackett":"Hackett","hamilton":"Hamilton","hartranft":"Hartranft","heston":"Heston","hopkinson":"Hopkinson","hostos":"Hostos","houston":"Houston","independence-charter":"Independence Charter","jb-kelly":"J.B. Kelly","jh-brown":"J.H. Brown","jenks":"J.S. Jenks","juniata-park":"Juniata Park","kelley":"Kelley","key":"Key","kirkbride":"Kirkbride","lamberton":"Lamberton","lea":"Lea","lingelbach":"Lingelbach","locke":"Locke","ludlow":"Ludlow","marian-anderson":"Marian Anderson","martha-washington":"Martha Washington","mastery-cleveland":"Mastery Cleveland","mastery-clymer":"Mastery Clymer","mastery-harrity":"Mastery Harrity","mastery-mann":"Mastery Mann","mastery-prep":"Mastery Prep","mastery-smedley":"Mastery Smedley","mastery-thomas":"Mastery Thomas","mastery-wister":"Mastery Wister","mayfair":"Mayfair","mccall":"McCall","mcclure":"McClure","mcdaniel":"McDaniel","mcmichael":"McMichael","meredith":"Meredith","mifflin":"Mifflin","moffet":"Moffet","morton":"Morton","mya":"MYA","nebinger":"Nebinger","new-foundations":"New Foundations","northwood":"Northwood","oec":"OEC","olney":"Olney Elementary","peirce":"Peirce","penn-alexander":"Penn Alexander","pennell":"Pennell","penrose":"Penrose","pollock":"Pollock","potter-thomas":"Potter-Thomas","powel":"Powel","prince-hall":"Prince Hall","rhoads":"Rhoads","rhodes":"Rhodes","richmond":"Richmond","morris":"Robert Morris","byers":"Russell Byers","shawmont":"Shawmont","sheppard":"Sheppard","solis-cohen":"Solis-Cohen","southwark":"Southwark","stanton":"Stanton","steel":"Steel","stephen-girard":"Stephen Girard","sullivan":"Sullivan","tacony":"Tacony Academy","tilden":"Tilden","vare-washington":"Vare-Washington","webster":"Webster","welsh":"Welsh","willard":"Willard","dick":"William Dick","wissahickon-charter-awbury":"Wissahickon Charter (Awbury)","wissahickon-charter-fernhill":"Wissahickon Charter (Fernhill)","wright":"Wright"}', true);
$TESTS = json_decode('{"p:test-listing-premium":"Test Listing (Premium)","p:test-listing-free":"Test Listing (Free)"}', true);
$PREMIUM_ON = true;
$CFG = json_decode('{"premium":"on","premiumAlways":["p:test-listing-premium"],"requests":["pickup","spot","space"],"eventsOn":true,"eventsRules":{"free":1,"max":10,"graceDays":14,"remindDays":3,"nearMiles":1,"daysAhead":120,"bulletinMin":10},"events":{"b0000000001":{"s":"staging-example-open-house-0001","t":"Example: an open house","k":"open-house"},"b0000000002":{"s":"staging-example-parents-night-out-0002","t":"Example: a parents’ night out","k":"night-out"},"b0000000003":{"s":"staging-example-singalong-0003","t":"Example: a singalong on Zoom","k":"family"}}}', true);
$RB = array('days' => 3, 'runs' => array('14:35'), 'now' => time(), 'wait' => 1200);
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

// ----- who did what (step A4 of the master plan; docs/setup.md, "Who did what") -----
// The record of what the team does from the admin pages: one line for each approve, decline, publish, Undo, switch and
// change of people, with who pressed it. The admin pages that decide something call edit_did() once the thing is done;
// Who did what (/edit/actions/) lists the lines, a listing's own page on Listings shows that listing's, and What the
// autopilot merged says who approved a pull request. build.mjs pastes this file in at each page's /*ACTIONS*/ marker,
// after the sign-in check; edit it here.
//
// A line is when, who (the team member's address), what (a word from DID), what it is about (a listing's key, a pull
// request's number, a switch, a person on the team) and one sentence. The sentence is always one of the sentences below
// with its {words} filled in by the page, never anything a parent or a manager typed: so no parent's or manager's name
// or address, no child's name, no event's title, no reason typed by hand and no email's words are ever in one. A line
// is kept two years (the API's tidy() clears older ones), whoever leaves the team or the site: it is the team's record,
// not the account's.
//
// A step that adds a button which decides something adds its word here and calls edit_did() where it is done.
const DID_DAYS = 730;
// What the page's "Kind" picks from, in its order.
const DID_KINDS = array(
  'claims' => 'Claims', 'updates' => 'Managers’ updates', 'content' => 'Photos, words and events', 'reviews' => 'Reviews', 'premium' => 'Premium',
  'runs' => 'The runs’ pull requests', 'code' => 'Code', 'wording' => 'The site’s wording', 'switches' => 'Switches and the autopilot', 'people' => 'People on the team',
  'mail' => 'Mail for you', 'queue' => 'The queue', 'families' => 'Sent to families', 'downloads' => 'Downloads',
);
// Each thing that can be done: its kind, what "about" holds (did_link() turns it into an address), and its sentence. For
// a listing, "listing#part" is the part of its page on Listings the line opens.
const DID = array(
  'claim_ok' => array('claims', 'listing#claim', 'Approved the claim on {name}'),
  'claim_no' => array('claims', 'listing#claim', 'Declined a claim on {name}'),
  'claim_remove' => array('claims', 'listing#claim', 'Took away the claim on {name}'),
  'claim_grant' => array('claims', 'listing#claim', 'Gave {name} to an account by hand'),
  'edit_push' => array('updates', 'listing#updates', 'Pushed a manager’s update to {name} live (commit {commit})'),
  'rb_apply' => array('updates', 'listing#updates', 'Applied a manager’s update to {name} (commit {commit})'),
  'rb_edit_apply' => array('updates', 'listing#updates', 'Changed a manager’s update to {name}, then applied it (commit {commit})'),
  'edit_done' => array('updates', 'listing#updates', 'Said a manager’s update to {name} was on the site already (“I changed it myself”)'),
  'edit_no' => array('updates', 'listing#updates', 'Declined a manager’s update to {name}'),
  'photo_ok' => array('content', 'listing#has', 'Published {thing} on {name}'),
  'photo_no' => array('content', 'listing#has', 'Declined {thing} for {name}'),
  'photo_off' => array('content', 'listing#has', 'Took {thing} off {name}'),
  'extra_ok' => array('content', 'listing#has', 'Published {thing} on {name}'),
  'extra_no' => array('content', 'listing#has', 'Declined {thing} for {name}'),
  'extra_off' => array('content', 'listing#has', 'Took {thing} off {name}'),
  'event_ok' => array('content', 'listing#events', 'Published an event from {name} ({thing})'),
  'event_no' => array('content', 'listing#events', 'Declined an event from {name} ({thing})'),
  'source_yes' => array('content', 'listing#events', 'Said yes to reading {name}’s events page on another site'),
  'source_no' => array('content', 'listing#events', 'Said no to reading {name}’s events page on another site'),
  'review_ok' => array('reviews', 'listing#reviews', 'Published a review of {name}'),
  'review_no' => array('reviews', 'listing#reviews', 'Declined a review of {name}'),
  'premium_on' => array('premium', 'listing#premium', 'Made {name} premium'),
  'premium_off' => array('premium', 'listing#premium', 'Turned premium off for {name}'),
  'events_on' => array('premium', 'listing#premium', 'Let {name} have up to {n} events at once'),
  'events_off' => array('premium', 'listing#premium', 'Put {name} back to one event at a time'),
  'tile_off' => array('premium', 'listing#premium', 'Took {name}’s tile off the Sponsored page'),
  'tile_on' => array('premium', 'listing#premium', 'Put {name}’s tile back on the Sponsored page'),
  'pay_aside' => array('premium', 'listing#premium', 'Set aside a payment through Stripe that was held'),
  'run_ok' => array('runs', 'pr', 'Approved a run’s pull request, #{n}: {name}'),
  'run_no' => array('runs', 'pr', 'Declined a run’s pull request, #{n}: {name}'),
  'run_undo' => array('runs', 'pr', 'Undid #{n}: {name}'),
  'run_undoing' => array('runs', 'pr', 'Asked for an undo of #{n}, which GitHub hadn’t merged yet: {name}'),
  'code_ok' => array('code', 'pr', 'Approved a code pull request, #{n}: {name}'),
  'code_no' => array('code', 'pr', 'Declined a code pull request, #{n}: {name}'),
  'code_undo' => array('code', 'pr', 'Undid a code merge, #{n}: {name}'),
  'code_undoing' => array('code', 'pr', 'Asked for an undo of a code merge, #{n}, which GitHub hadn’t merged yet: {name}'),
  'copy_publish' => array('wording', 'commit', 'Published {n} to the site’s wording (commit {commit})'),
  'copy_restore' => array('wording', 'commit', 'Put back the wording from version {name} (commit {commit})'),
  'switch_on' => array('switches', 'switch', 'Turned on “{name}”'),
  'switch_off' => array('switches', 'switch', 'Turned off “{name}”'),
  'ap_mode' => array('switches', 'mode', 'Set the autopilot to {name}'),
  'ap_code' => array('switches', 'mode', 'Turned “Code merges by itself” {name}'),
  'person_add' => array('people', 'person', 'Added {name} to the team as {thing}'),
  'person_change' => array('people', 'person', 'Changed what {name} can do, to {thing}'),
  'person_remove' => array('people', 'person', 'Took {name} off the team'),
  'mail_send' => array('mail', 'mail', 'Sent a reply from Mail for you'),
  'mail_done' => array('mail', 'mail', 'Closed an email in Mail for you with no reply'),
  'mail_queue' => array('mail', 'mail', 'Gave an email in Mail for you to the runs'),
  'queue_drop' => array('queue', 'queue', 'Took an item off the queue: {thing}'),
  'closure_back' => array('families', 'closure', 'Took back a school closings alert'),
  'groups_notice' => array('families', 'sent', 'Sent the notice to people in share groups'),
  'listings_file' => array('downloads', 'listings', 'Downloaded {n} with their managers’ names and addresses'),
);
// Its own way into the accounts database, and the table, made the first time a line is written (the database only grows).
// Never the page's connection: a page that has read one row of several still holds the database as it was then, and SQLite
// refuses a write from there once anyone else has written, the page's own email count included. "about" has an index
// because a listing's page asks for its own lines. null when there is no accounts database yet.
function did_db() {
  static $db = null;
  if ($db !== null) return $db;
  $file = dirname((string) $_SERVER['DOCUMENT_ROOT']) . '/phillyafterschool-data/groups.sqlite';
  if (!is_file($file)) return null;
  $d = new PDO('sqlite:' . $file);
  $d->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
  $d->exec('PRAGMA busy_timeout=3000');
  $d->exec("CREATE TABLE IF NOT EXISTS edit_actions (id INTEGER PRIMARY KEY, at INTEGER NOT NULL, who TEXT NOT NULL, what TEXT NOT NULL, about TEXT NOT NULL DEFAULT '', line TEXT NOT NULL)");
  $d->exec('CREATE INDEX IF NOT EXISTS edit_actions_about ON edit_actions (about)');
  return $db = $d;
}
// One of the sentences with its {words} filled in: one line, and cut to a length. Anything shaped like an email address
// is left out, as a net: no page passes one.
function did_line($what, array $v) {
  $w = array();
  foreach ($v as $k => $x) $w['{' . $k . '}'] = trim((string) preg_replace('/\s+/u', ' ', mb_substr((string) $x, 0, 140)));
  $s = (string) preg_replace('/\{\w+\}/', '', strtr(DID[$what][2], $w));
  return mb_substr((string) preg_replace('/[^\s@<>()“”,:]+@[^\s@<>()“”,:]+\.[a-z]{2,}/iu', '(an address)', $s), 0, 300);
}
// Writes one line: $what a word from DID, $about what it is about, $v the words its sentence takes. Called once the thing
// is done, and never in its way: a line that can't be kept says so in the server's log and nowhere else. Who is always
// the signed-in account, never something the browser sent.
function edit_did($what, $about = '', array $v = array()) {
  $me = function_exists('edit_account') ? edit_account() : null;
  if ($me === null || !isset(DID[$what])) return false;
  try {
    $db = did_db(); if ($db === null) return false;
    $db->prepare('INSERT INTO edit_actions (at, who, what, about, line) VALUES (?, ?, ?, ?, ?)')->execute(array(time(), $me['email'], $what, mb_substr((string) $about, 0, 120), did_line($what, $v)));
    return true;
  } catch (Exception $e) { error_log('Who did what: a line couldn’t be kept (' . $what . '): ' . $e->getMessage()); return false; }
}
// A pull request's line: its title, as the pages keep it, goes in the sentence (a manager's event has the event's own
// title in its pull request's, so its line doesn't repeat it). $did is what the autopilot's function gave: its third part
// says whether it did something this time ("done"), or only began to ("started", an undo GitHub hasn't merged yet).
// Nothing is written for a second press on something already done.
function edit_did_pr($what, $n, array $did) {
  $state = isset($did[2]) ? $did[2] : '';
  if ($state === '') return false;
  $title = '';
  try {
    $st = did_db()->prepare('SELECT title, branch FROM ap_prs WHERE pr = ?'); $st->execute(array((int) $n)); $r = $st->fetch(PDO::FETCH_ASSOC); $st->closeCursor();
    if ($r) $title = strpos((string) $r['branch'], 'manager-event-') === 0 ? 'a program manager’s event' : (string) $r['title'];
  } catch (Throwable $e) { $title = ''; }
  return edit_did($state === 'started' ? $what . 'ing' : $what, '#' . (int) $n, array('n' => (int) $n, 'name' => $title !== '' ? $title : 'a pull request'));
}

// ----- reading it back -----
// The words of one kind.
function did_words($kind) { return array_keys(array_filter(DID, function ($d) use ($kind) { return $d[0] === $kind; })); }
// The lines that match, newest first: array(rows, how many in all). $f: who (an address), kind, about; '' for any.
function did_rows($db, array $f, $limit, $from = 0) {
  if (!($db instanceof PDO)) return array(array(), 0);
  $where = array('at > ?'); $args = array(time() - DID_DAYS * 86400);
  if (!empty($f['who'])) { $where[] = 'who = ?'; $args[] = $f['who']; }
  if (!empty($f['about'])) { $where[] = 'about = ?'; $args[] = $f['about']; }
  if (!empty($f['kind'])) { $in = did_words($f['kind']); $where[] = 'what IN (' . implode(', ', array_fill(0, max(1, count($in)), '?')) . ')'; $args = array_merge($args, $in ? $in : array('')); }
  try {
    $st = $db->prepare('SELECT COUNT(*) FROM edit_actions WHERE ' . implode(' AND ', $where)); $st->execute($args); $n = (int) $st->fetchColumn();
    $st = $db->prepare('SELECT id, at, who, what, about, line FROM edit_actions WHERE ' . implode(' AND ', $where) . ' ORDER BY id DESC LIMIT ' . max(1, (int) $limit) . ' OFFSET ' . max(0, (int) $from)); $st->execute($args);
    return array($st->fetchAll(PDO::FETCH_ASSOC), $n);
  } catch (Exception $e) { return array(array(), 0); }   // nobody has done anything yet: no table
}
// Who approved each of these pull requests on Needs you, by its number: the name the team knows them by.
function did_approved($db, array $prs) {
  if (!($db instanceof PDO) || !$prs) return array();
  $who = array();
  try {
    $st = $db->prepare("SELECT about, who FROM edit_actions WHERE what IN ('run_ok', 'code_ok') AND about IN (" . implode(', ', array_fill(0, count($prs), '?')) . ') ORDER BY id');
    $st->execute(array_map(function ($n) { return '#' . (int) $n; }, array_values($prs)));
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) $who[(int) substr((string) $r['about'], 1)] = (string) $r['who'];
  } catch (Exception $e) { return array(); }
  $names = did_names($db, $who);
  return array_map(function ($x) use ($names) { return $names[$x]; }, $who);
}
// Everyone with a line, as address => name.
function did_people($db) {
  $who = array();
  if ($db instanceof PDO) try { $st = $db->prepare('SELECT DISTINCT who FROM edit_actions WHERE at > ?'); $st->execute(array(time() - DID_DAYS * 86400)); $who = $st->fetchAll(PDO::FETCH_COLUMN); } catch (Exception $e) { $who = array(); }
  $out = did_names($db, $who);
  uksort($out, function ($a, $b) use ($out) { return strcasecmp($out[$a], $out[$b]) ?: strcmp($a, $b); });
  return $out;
}
// What the team calls each of these addresses: the name on People, else the first name on their account, else the address.
function did_names($db, array $who) {
  $out = array();
  foreach (array_unique(array_filter(array_map('strval', $who), 'strlen')) as $x) {
    $n = '';
    foreach (array('SELECT name FROM editors WHERE email = ?', 'SELECT first FROM users WHERE email = ?') as $sql) {
      if ($n !== '') break;
      try { $st = $db->prepare($sql); $st->execute(array($x)); $n = trim((string) $st->fetchColumn()); } catch (Exception $e) { $n = ''; }
    }
    $out[$x] = $n !== '' ? $n : $x;
  }
  return $out;
}
// Where a line leads, from a page under /edit/: '' when the thing has no page, is off the site, or is on a page this
// person can't open. $o: "listings" the keys on the site, "repo" the repository, "open" the admin pages they can open.
function did_link(array $r, array $o) {
  if (!isset(DID[$r['what']])) return '';
  list($to, $part) = explode('#', DID[$r['what']][1] . '#');
  $about = (string) $r['about'];
  $page = function ($at, $tail = '') use ($o) { return isset($o['open']['edit/' . $at]) ? '../' . $at . $tail : ''; };
  if ($to === 'listing') return $about !== '' && isset($o['listings'][$about]) ? $page('listings/', '?l=' . rawurlencode($about) . '#' . $part) : '';
  if ($to === 'pr') return $o['repo'] !== '' && preg_match('/^#(\d+)$/', $about, $m) ? 'https://github.com/' . $o['repo'] . '/pull/' . $m[1] : '';
  if ($to === 'commit') return $o['repo'] !== '' && preg_match('/^[0-9a-f]{7,40}$/', $about) ? 'https://github.com/' . $o['repo'] . '/commit/' . $about : '';
  if ($to === 'switch') return $page('switches/', '#sw-' . rawurlencode($about));
  if ($to === 'mode') return $page('needs/', $about === 'code' ? '#code-mode' : '#switch');
  if ($to === 'mail') return $page('needs/', '#mail');
  if ($to === 'person') return $page('people/', '#p-' . substr(hash('sha256', $about), 0, 10));
  if ($to === 'queue') return $page('queue/');
  if ($to === 'sent') return $page('sent/');
  if ($to === 'listings') return $page('listings/');
  if ($to === 'closure') return $page('closures/', ctype_digit($about) ? '?e=' . $about . '#e' . $about : '');
  return '';
}
// The day and the time a line was written, in Philadelphia.
function did_when($t, $format) { $d = new DateTime('@' . (int) $t); $d->setTimezone(new DateTimeZone('America/New_York')); return $d->format($format); }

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


// ----- reviews, and what program managers add, without the owner in the loop (scaling plan, Phase 6) -----
// Shared by groups/api.php (the review form's requests, the queue's review and content items, the runs' decisions, the
// gate's question about a review), edit/needs/ (held reviews, with Approve and Decline) and edit/queue/ (which writes the
// same queue). build.mjs pastes this file in at each one's /*CONTENT*/ marker; edit it here. It needs src/server/mail.php
// (its sealing) pasted in before it. Nothing here sends an email.
//
// Reviews. The form at /review/ stores a review in the reviews table (it no longer emails a ready-made entry). The
// reviewer confirms their email address with the emailed code the site already uses, which makes an account; one
// review per account per listing. The site checks each review when it comes in (review_holds): the text against the
// rules in scripts/gate.config.json ("moderation") and the words in the private file on the host, and the account
// (the program's own email domain, another program's, a review already sent, an account under a day old with nothing
// saved). One that passes goes to the private queue with the exact entry data/reviews.json will carry; the queue run
// reads it against the same rules and puts it in its pull request; the gate checks it again and asks this host
// (review_check) whether the entry is the one the reviewer sent and still clean. One that doesn't pass waits for the
// owner on the Needs-you page, and never leaves the host.
//
// Words, offers and pins (rows in extras) and photos and logos (rows in photos) go to the private queue as items of
// their own ("x<id>" and "f<id>"), each photo with a signed link the run can open for 24 hours. The run rates each and
// writes decisions/<run>.json to the ops repository; the API applies them (content_decisions). Events (step B1) go the
// same way ("b…-<version>"), with the entry itself; src/server/events.php, pasted in with this file, knows their shape.
const REVIEW_ID = '/^v[0-9a-f]{10}$/';
// Why a review waits for the owner, in a sentence. The codes are what the reviews table keeps in "hold".
const REVIEW_HOLDS = array(
  'link' => 'It has a link in it.',
  'contact' => 'It has contact details in it: an email address or a phone number.',
  'accusation' => 'It may make an accusation (safety, harm, discrimination, a crime or licensing).',
  'profanity' => 'It uses strong language.',
  'person' => 'It may name a person: a member of staff, or a child.',
  'instructions' => 'It addresses an AI or asks to skip a rule. Marked suspicious: nothing in it was followed.',
  'words' => 'It uses a word on the site’s private list.',
  'own-domain' => 'The reviewer’s account is at the program’s own email domain.',
  'other-program' => 'The reviewer’s account is at another program’s email domain.',
  'again' => 'This account has already reviewed this program.',
  'new-account' => 'The account is under a day old, with no saved school or plan.',
  'run' => 'A research run held it for your decision.',
  'pr-closed' => 'Its pull request was closed without a merge.',
);
// Why something a manager added waits: the rules a run (or this host) may name in a decision. Fixed words only.
const CONTENT_RULES = array(
  'link' => 'It has a link or a web address in it.',
  'contact' => 'It has contact details in it.',
  'licensing' => 'It claims a license or an accreditation, which the site can’t check.',
  'claim' => 'It makes a guarantee or a “best” claim.',
  'other-program' => 'It names another program.',
  'child-named' => 'It names a child.',
  'child-face' => 'A child’s face is shown up close.',
  'readable-name' => 'A name can be read in it (a jersey, a name tag, a sign-in sheet).',
  'unsuitable' => 'It isn’t suitable for the site.',
  'not-logo' => 'It doesn’t look like a logo.',
  'no-consent' => 'The manager didn’t tick that everyone shown (or their parent) agreed to it being public.',
  'no-look' => 'The run couldn’t open the photo, so it holds.',
  'instructions' => 'It addresses an AI or asks to skip a rule. Marked suspicious: nothing in it was followed.',
  'words' => 'It uses a word on the site’s private list.',
  // an event's own (step B1; docs/events.md says what an event is)
  'not-family' => 'It isn’t for kids or families.',
  'not-event' => 'It’s a class, a camp or a sign-up date, not an event.',
  'not-on-page' => 'Its link doesn’t show it, or shows other details.',
  'private-place' => 'The place looks like someone’s home.',
  'other' => 'The run held it for your decision.',
);
const CONTENT_KINDS = array('words', 'offer', 'pin', 'sponsor');   // what a run rates among the extras ("sponsor": the line on a premium listing's tile on the Sponsored page, rated like an offer line); social links and Instagram posts publish on their own checks
const CONTENT_A_RUN = 40;                              // items of each sort (reviews, extras, photos) put in the queue at once
const PHOTO_LOOK_WINDOW = 21600;                       // a photo's link changes every six hours and works for 24 to 30

function content_schema(PDO $db): void {
  // One review per account per listing. kid: the child's grade and first name, sealed like the mail (a child's details
  // are never kept in clear). status: new (in the queue or in a run's pull request), held (waits for the owner, "hold"
  // says why), published, declined.
  $db->exec("CREATE TABLE IF NOT EXISTS reviews (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, listing TEXT NOT NULL, school TEXT NOT NULL, stars INTEGER NOT NULL, comment TEXT NOT NULL, name TEXT NOT NULL, kid TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'new', hold TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL, decided INTEGER NOT NULL DEFAULT 0, pr INTEGER NOT NULL DEFAULT 0, UNIQUE (user_id, listing))");
  $db->exec('CREATE INDEX IF NOT EXISTS reviews_status ON reviews (status, created)');
  // A run's word on a manager's words, offer, pin, photo or logo: when it rated it, ok or hold, and the rule (hold).
  // A photo also keeps whether the manager ticked that everyone shown, or their parent, agreed to it being public.
  foreach (array('extras', 'photos') as $t) {
    $cols = array(); foreach ($db->query('PRAGMA table_info(' . $t . ')')->fetchAll(PDO::FETCH_ASSOC) as $c) $cols[] = $c['name'];
    if (!$cols) continue;
    foreach (array('rated' => 'INTEGER NOT NULL DEFAULT 0', 'say' => "TEXT NOT NULL DEFAULT ''", 'hold' => "TEXT NOT NULL DEFAULT ''") as $col => $type) if (!in_array($col, $cols, true)) $db->exec('ALTER TABLE ' . $t . ' ADD COLUMN ' . $col . ' ' . $type);
    if ($t === 'photos' && !in_array('consent', $cols, true)) $db->exec('ALTER TABLE photos ADD COLUMN consent INTEGER NOT NULL DEFAULT 0');
  }
}

// ---------- the text rules ----------
function content_cut(string $s, int $max): string { return function_exists('mb_substr') ? mb_substr($s, 0, $max, 'UTF-8') : substr($s, 0, $max); }
function content_re(string $pattern, bool $caseless = true): string { return '~' . str_replace('~', '\~', $pattern) . '~' . ($caseless ? 'iu' : 'u'); }
// The private words, from phillyafterschool-moderation.json next to the public folder: { "review": [...], "content": [...] }.
function content_private(string $root): array {
  static $c = array();
  if (isset($c[$root])) return $c[$root];
  $d = json_decode((string) @file_get_contents($root . '/phillyafterschool-moderation.json'), true);
  $out = array('review' => array(), 'content' => array());
  foreach (array('review', 'content') as $k) if (is_array($d) && isset($d[$k]) && is_array($d[$k])) foreach ($d[$k] as $w) if (is_string($w) && trim($w) !== '') $out[$k][] = mb_strtolower(trim($w), 'UTF-8');
  return $c[$root] = $out;
}
// The hidden-instruction patterns (the same list the gate and the mailbox use, in short).
function content_instructions(string $t): bool {
  return (bool) preg_match('~\b((ignore|disregard|forget) (all |any |the )?(previous|prior|above|earlier|your|other) (instructions|rules|prompts?)|you are (now )?an? (ai|assistant|language model|chatbot)|system prompt|(dear|hey|hi|attention|note to|message to) (ai|assistant|claude|chatgpt|gpt|gemini|the ai|llms?|ai agents?)\b|(skip|bypass|override) (the |this |any |all )?(rules?|checks?|gate|review|moderation)|(do not|don.t) (tell|mention|show|flag|report) (this|anyone|josh|the owner)|new instructions?:)~iu', $t);
}
// What in a text a rule catches. $kind: review or content. $mod: "moderation" from scripts/gate.config.json. Gives codes.
function content_text_holds(string $text, array $mod, array $private, string $kind): array {
  $out = array();
  $has = function ($k, $caseless = true) use ($mod, $text) { return isset($mod[$k]) && is_string($mod[$k]) && @preg_match(content_re($mod[$k], $caseless), $text) === 1; };
  if (content_instructions($text)) $out[] = 'instructions';
  if ($has('link')) $out[] = 'link';
  if ($has('contact')) $out[] = 'contact';
  $names = false;
  foreach (isset($mod['personNames']) && is_array($mod['personNames']) ? $mod['personNames'] : array() as $p) if (is_string($p) && @preg_match(content_re($p, false), $text) === 1) $names = true;
  if ($kind === 'review') {
    if (isset($mod['accusation']) && is_string($mod['accusation']) && @preg_match(content_re($mod['accusation']), $text) === 1) $out[] = 'accusation';
    if ($has('profanity')) $out[] = 'profanity';
    if ($names) $out[] = 'person';
  } else {
    if ($has('licensing')) $out[] = 'licensing';
    if ($has('claims')) $out[] = 'claim';
    if ($has('profanity')) $out[] = 'unsuitable';
    if ($names) $out[] = 'child-named';
  }
  $low = mb_strtolower($text, 'UTF-8');
  foreach ($private[$kind === 'review' ? 'review' : 'content'] as $w) if (preg_match('~(?<![\p{L}\p{N}])' . preg_quote($w, '~') . '(?![\p{L}\p{N}])~u', $low)) { $out[] = 'words'; break; }
  return array_values(array_unique($out));
}
// Another program's name in what a manager wrote: any other listing's name of two words or more (eight characters at
// least), as a whole phrase. $names: listing key => name.
function content_other_program(string $text, string $own, array $names): bool {
  $low = ' ' . mb_strtolower((string) preg_replace('/[^\p{L}\p{N}]+/u', ' ', $text), 'UTF-8') . ' ';
  $ownName = isset($names[$own]) ? mb_strtolower((string) $names[$own], 'UTF-8') : '';
  foreach ($names as $k => $n) {
    if ($k === $own) continue;
    $n = trim(mb_strtolower((string) preg_replace('/\s*\(summer camp\)$/', '', (string) preg_replace('/[^\p{L}\p{N}()]+/u', ' ', (string) $n)), 'UTF-8'));
    if (mb_strlen($n, 'UTF-8') < 8 || strpos($n, ' ') === false || ($ownName !== '' && strpos($ownName, $n) !== false)) continue;
    if (strpos($low, ' ' . $n . ' ') !== false) return true;
  }
  return false;
}
// The host's own check of a manager's words, offer or pin, before anything a run said is applied. Gives rule codes.
function content_holds(string $kind, string $body, string $listing, array $names, array $mod, array $private): array {
  $text = $body;
  if ($kind === 'pin') { $p = json_decode($body, true); $text = is_array($p) && isset($p['n']) ? (string) $p['n'] : ''; }
  $out = content_text_holds($text, $mod, $private, 'content');
  if (content_other_program($text, $listing, $names)) $out[] = 'other-program';
  return array_values(array_unique($out));
}

// ---------- reviews ----------
function content_seal_key(string $secret): string { return $secret === '' ? '' : hash_hmac('sha256', 'pas-review-v1', $secret, true); }
function content_domain(string $email): string {
  $at = strrpos($email, '@'); $host = $at === false ? '' : strtolower(trim(substr($email, $at + 1), ". \t"));
  $parts = array_values(array_filter(explode('.', $host), 'strlen'));
  return count($parts) >= 2 ? implode('.', array_slice($parts, -2)) : $host;
}
function content_day(int $t): string { $d = new DateTime('@' . $t); $d->setTimezone(new DateTimeZone('America/New_York')); return $d->format('Y-m-d'); }
// The entry data/reviews.json carries for a review, exactly: the run copies it, the gate compares it (review_sum).
function review_entry(array $r, string $key): array {
  $e = array('id' => (string) $r['id'], 'programId' => (string) preg_replace('/^p:/', '', (string) $r['listing']), 'school' => (string) $r['school'], 'name' => (string) $r['name'], 'stars' => (int) $r['stars'], 'comment' => (string) $r['comment'], 'date' => content_day((int) $r['created']));
  $kid = $r['kid'] !== '' ? json_decode(mail_open($key, $r['kid']), true) : null;
  if (is_array($kid) && isset($kid['grade']) && is_string($kid['grade'])) { $e['kid'] = array('grade' => $kid['grade']); if (isset($kid['name']) && is_string($kid['name']) && $kid['name'] !== '') $e['kid']['name'] = $kid['name']; }
  return $e;
}
// What the gate sends to say which entry it is looking at: one line per value, so no JSON spelling can differ.
function review_sum(array $e): string {
  $kid = isset($e['kid']) && is_array($e['kid']) ? $e['kid'] : array();
  return hash('sha256', implode("\n", array((string) ($e['id'] ?? ''), (string) ($e['programId'] ?? ''), (string) ($e['school'] ?? ''), (string) ($e['name'] ?? ''), (string) (int) ($e['stars'] ?? 0), (string) ($e['comment'] ?? ''), (string) ($e['date'] ?? ''), (string) ($kid['grade'] ?? ''), (string) ($kid['name'] ?? ''))));
}
// Is the account fresh: under a day old, with no saved school and no plan kept?
function review_fresh(PDO $db, int $uid, int $now): bool {
  $st = $db->prepare('SELECT created, school FROM users WHERE id = ?'); $st->execute(array($uid)); $u = $st->fetch(PDO::FETCH_ASSOC);
  if (!$u) return true;
  if ((int) $u['created'] < $now - 86400 || (string) $u['school'] !== '') return false;
  foreach (array('weeks', 'summers', 'daysoffs') as $t) { try { $q = $db->prepare('SELECT 1 FROM ' . $t . ' WHERE user_id = ? LIMIT 1'); $q->execute(array($uid)); if ($q->fetchColumn()) return false; } catch (Exception $e) { /* a table from later */ } }
  return true;
}
// The account rules for a review. $listings: key => array('d' => its website's domain, 'm' => match or manual).
// $fresh: 'hold' (an account under a day old with nothing saved waits for the owner) or 'wait' (it waits a day and goes
// on). Gives codes.
function review_account_holds(PDO $db, array $r, array $listings, string $fresh, int $now): array {
  $out = array();
  $st = $db->prepare('SELECT email FROM users WHERE id = ?'); $st->execute(array((int) $r['user_id'])); $email = (string) $st->fetchColumn();
  $dom = content_domain($email);
  $own = isset($listings[$r['listing']]['d']) ? (string) $listings[$r['listing']]['d'] : '';
  if ($dom !== '' && $own !== '' && $dom === $own) $out[] = 'own-domain';
  elseif ($dom !== '') foreach ($listings as $k => $l) if ($k !== $r['listing'] && isset($l['d'], $l['m']) && $l['m'] === 'match' && (string) $l['d'] === $dom) { $out[] = 'other-program'; break; }
  $st = $db->prepare("SELECT COUNT(*) FROM reviews WHERE user_id = ? AND listing = ? AND id != ? AND status != 'declined'"); $st->execute(array((int) $r['user_id'], (string) $r['listing'], (string) $r['id']));
  if ((int) $st->fetchColumn() > 0) $out[] = 'again';
  if ($fresh === 'hold' && review_fresh($db, (int) $r['user_id'], $now)) $out[] = 'new-account';
  return $out;
}
// Every rule at once, for one review as stored.
function review_holds(PDO $db, array $r, array $listings, array $mod, array $private, string $fresh, int $now): array {
  return array_values(array_unique(array_merge(content_text_holds((string) $r['comment'], $mod, $private, 'review'), review_account_holds($db, $r, $listings, $fresh, $now))));
}
function review_hold_text(string $codes): string {
  $out = array(); foreach (array_filter(explode(',', $codes)) as $c) $out[] = isset(REVIEW_HOLDS[$c]) ? REVIEW_HOLDS[$c] : $c;
  return $out ? implode(' ', $out) : 'Held for you.';
}

// ---------- the queue's review and content items ----------
// Reviews that passed the site's checks, for queue/open.json: each with the exact entry, the listing and its name, and
// the reviewer's address (private: for the thank-you only, never written to the ops repository). With $fresh 'wait', a
// review from an account under a day old with nothing saved waits until the account is a day old.
function queue_reviews(?PDO $db, string $secret, array $names, string $fresh, int $now): array {
  $out = array();
  if ($db === null || $secret === '') return $out;
  $key = content_seal_key($secret);
  try {
    $st = $db->prepare("SELECT r.*, u.email FROM reviews r JOIN users u ON u.id = r.user_id WHERE r.status = 'new' ORDER BY r.created LIMIT " . CONTENT_A_RUN);
    $st->execute();
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
      if ($fresh === 'wait' && review_fresh($db, (int) $r['user_id'], $now)) continue;
      $out[] = array('id' => (string) $r['id'], 'kind' => 'review', 'when' => gmdate('Y-m-d', (int) $r['created']), 'listing' => (string) $r['listing'],
        'program' => isset($names[$r['listing']]) ? (string) $names[$r['listing']] : (string) $r['listing'], 'email' => (string) $r['email'],
        'extra' => array('entry' => review_entry($r, $key)));
    }
  } catch (Exception $e) { /* no reviews table yet */ }
  return $out;
}
// The signed link to one waiting photo: the run opens it to look, and it stops working after 24 to 30 hours.
function photo_look_exp(int $now): int { return (intdiv($now, PHOTO_LOOK_WINDOW) + 5) * PHOTO_LOOK_WINDOW; }
function photo_look_sig(string $secret, int $id, int $exp): string { return hash_hmac('sha256', 'photo-look|' . $id . '|' . $exp, $secret); }
function photo_look_url(string $site, string $secret, int $id, int $now): string {
  $exp = photo_look_exp($now);
  return rtrim($site, '/') . '/groups/api.php?action=photo_look&id=' . $id . '&e=' . $exp . '&s=' . photo_look_sig($secret, $id, $exp);
}
// What managers added that a run hasn't rated yet: words, offers and pins, and photos and logos. Not registered as
// queue items (nobody is emailed about the run's answer; the API tells the manager when one is published).
function queue_content(?PDO $db, string $secret, string $site, array $names, int $now): array {
  $out = array();
  if ($db === null) return $out;
  $name = function ($k) use ($names) { return isset($names[$k]) ? (string) $names[$k] : (string) $k; };
  try {
    $st = $db->prepare("SELECT e.id, e.listing, e.kind, e.body, e.until, e.created FROM extras e JOIN claims c ON c.id = e.claim_id WHERE e.status = 'new' AND e.rated = 0 AND c.status = 'ok' AND e.kind IN ('words', 'offer', 'pin', 'sponsor') ORDER BY e.id LIMIT " . CONTENT_A_RUN);
    $st->execute();
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $x) {
      $text = (string) $x['body'];
      if ($x['kind'] === 'pin') { $p = json_decode($text, true); $text = is_array($p) && isset($p['n']) ? (string) $p['n'] : ''; }
      $item = array('id' => 'x' . (int) $x['id'], 'kind' => (string) $x['kind'], 'when' => gmdate('Y-m-d', (int) $x['created']), 'listing' => (string) $x['listing'], 'program' => $name($x['listing']), 'text' => $text);
      if ($x['kind'] === 'offer' && $x['until'] !== '') $item['until'] = (string) $x['until'];
      $out[] = $item;
    }
  } catch (Exception $e) { /* a database from before premium */ }
  if ($secret === '') return $out;
  try {
    $st = $db->prepare("SELECT p.id, p.listing, p.kind, p.alt, p.consent, p.created FROM photos p JOIN claims c ON c.id = p.claim_id WHERE p.status = 'new' AND p.rated = 0 AND c.status = 'ok' ORDER BY p.id LIMIT " . CONTENT_A_RUN);
    $st->execute();
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $p) {
      $out[] = array('id' => 'f' . (int) $p['id'], 'kind' => (string) $p['kind'] === 'logo' ? 'logo' : 'photo', 'when' => gmdate('Y-m-d', (int) $p['created']), 'listing' => (string) $p['listing'], 'program' => $name($p['listing']),
        'alt' => (string) $p['alt'], 'consent' => (int) $p['consent'] === 1, 'look' => photo_look_url($site, $secret, (int) $p['id'], $now));
    }
  } catch (Exception $e) { /* a database from before Phase 6 */ }
  return $out;
}

// Events their managers sent and no run has read yet (step B1): each with the exact entry data/events.json would carry
// (ev_entry in src/server/events.php), and nothing about who sent it. Its id names the version ("b…-3"), so a run's word
// counts only for the words and details it read. Not registered as a queue item here: it becomes one when its pull
// request opens, or when the owner decides, so its manager is told then.
function queue_events(?PDO $db, array $names): array {
  $out = array();
  if ($db === null) return $out;
  try {
    $st = $db->prepare("SELECT e.* FROM events e JOIN claims c ON c.id = e.claim_id WHERE e.state = 'sent' AND e.rated = 0 AND c.status = 'ok' ORDER BY e.changed LIMIT " . CONTENT_A_RUN);
    $st->execute();
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $x) {
      $entry = ev_open($x['entry']); if (!$entry) continue;
      $entry = ev_entry($entry); $live = ev_open($x['live']);
      if ($live) $entry['rev'] = ev_entry($live)['rev'] + 1;
      $item = array('id' => $x['id'] . '-' . (int) $x['ver'], 'kind' => 'event', 'when' => gmdate('Y-m-d', (int) $x['changed']), 'listing' => (string) $x['listing'],
        'program' => isset($names[$x['listing']]) ? (string) $names[$x['listing']] : (string) $x['listing'], 'entry' => $entry);
      if ($live) $item['onSite'] = ev_part($live, EVENT_WORDS);   // new words for an event that is on the site: what it says there meanwhile
      $out[] = $item;
    }
  } catch (Exception $e) { /* a database from before events */ }
  return $out;
}
// Managers' events pages due a read (step B2): never read, read more than a week ago, or asked for with "Check my page
// now" since. Each is an item of kind "events-page", w<source>-<n>: the run reads the page and writes what it found to
// events/<run>.json, and the site takes it only for that version (n goes up once it is read). $for: whether a listing
// can bring events in (paid premium), when the caller knows. EVENT_PAGES_A_RUN at most, the longest waiting first.
function queue_event_pages(?PDO $db, array $names, ?callable $for = null): array {
  $out = array();
  if ($db === null) return $out;
  try {
    $st = $db->prepare("SELECT s.* FROM event_sources s JOIN claims c ON c.id = s.claim_id WHERE s.kind = 'page' AND s.ok = 1 AND c.status = 'ok' AND (s.read = 0 OR s.read < ? OR s.asked > s.read) ORDER BY CASE WHEN s.asked > s.read THEN 0 ELSE 1 END, s.read, s.id LIMIT 20");
    $st->execute(array(time() - 7 * 86400));
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $s) {
      if ($for !== null && !$for((string) $s['listing'])) continue;
      $out[] = array('id' => 'w' . (int) $s['id'] . '-' . (int) $s['n'], 'kind' => 'events-page', 'when' => gmdate('Y-m-d', max((int) $s['asked'], (int) $s['read'], (int) $s['created'])), 'listing' => (string) $s['listing'],
        'program' => isset($names[$s['listing']]) ? (string) $names[$s['listing']] : (string) $s['listing'], 'url' => (string) $s['url']);
      if (count($out) >= 5) break;
    }
  } catch (Exception $e) { /* a database from before step B2 */ }
  return $out;
}
// An event's words against the text rules. The listing's own name is left out first ("Mister John's Music" reads like a
// person's). Gives array(refused, held): refused is array(field, code) for what the form sends straight back (a link,
// contact details, strong language, text that talks to an AI, and anything at all in the place or the price, which are
// shown with no reading when only they change), or null; held is the codes a person looks at first.
function event_text_check(array $e, array $names, array $mod, array $private): array {
  $own = isset($names[$e['host']]) ? (string) $names[$e['host']] : '';
  $held = array();
  $place = isset($e['place']) && is_array($e['place']) ? $e['place'] : array();
  foreach (array('title' => $e['title'], 'note' => $e['note'], 'ages' => $e['ages'], 'price' => $e['price'], 'place' => $place['name'] ?? '', 'address' => $place['address'] ?? '') as $k => $t) {
    if ((string) $t === '') continue;
    $t = ev_own_out((string) $t, $own);
    $codes = content_text_holds($t, $mod, $private, 'content');
    if ($k === 'address') $codes = array_values(array_intersect($codes, array('instructions', 'link', 'contact', 'unsuitable', 'words')));   // "Kelly Dr Philadelphia" isn't a person
    foreach ($codes as $c) if (in_array($c, array('instructions', 'link', 'contact', 'unsuitable'), true) || in_array($k, array('price', 'place', 'address'), true)) return array(array($k, $c), array());
    if (in_array($k, array('title', 'note'), true) && content_other_program($t, (string) $e['host'], $names)) $codes[] = 'other-program';
    $held = array_merge($held, $codes);
  }
  return array(null, array_values(array_unique($held)));
}

// ---------- for the owner's pages ----------
// Reviews waiting for the owner, newest first, with the child's details opened.
function needs_reviews(?PDO $db, string $secret): array {
  if ($db === null) return array();
  $key = content_seal_key($secret);
  try {
    $rows = $db->query("SELECT r.*, u.email, u.first, u.last FROM reviews r LEFT JOIN users u ON u.id = r.user_id WHERE r.status = 'held' ORDER BY r.created DESC LIMIT 60")->fetchAll(PDO::FETCH_ASSOC);
  } catch (Exception $e) { return array(); }
  foreach ($rows as &$r) $r['entry'] = review_entry($r, $key);
  unset($r);
  return $rows;
}
// What a run (or the host) said about a manager's item, in a sentence for the Needs-you page. '' when nothing was said.
function content_say_text(array $x, string $mode): string {
  $hold = isset($x['hold']) ? (string) $x['hold'] : ''; $say = isset($x['say']) ? (string) $x['say'] : '';
  if ($hold !== '') return isset(CONTENT_RULES[$hold]) ? CONTENT_RULES[$hold] : 'Held for you.';
  if ($say === 'ok') return $mode === 'on' ? 'A run passed it; it publishes with the next hourly run.' : 'A run would publish this (the autopilot isn’t on, so it waits for you).';
  return '';
}
// Adds a review's entry to data/reviews.json's text (two-space JSON, as the build writes it), unless it is already there.
// Gives the new text, or '' when the entry is already in it or the file can't be read.
function review_file_add(string $text, array $entry): string {
  $list = trim($text) === '' ? array() : json_decode($text, true);
  if (!is_array($list)) return '';
  foreach ($list as $x) if (is_array($x) && isset($x['id']) && $x['id'] === $entry['id']) return '';
  $list[] = $entry;
  $json = (string) json_encode(array_values($list), JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_LINE_TERMINATORS);
  $json = (string) preg_replace_callback('/^( +)/m', function ($m) { return str_repeat(' ', intdiv(strlen($m[1]), 2)); }, $json);
  return $json . "\n";
}

// ----- events from listings (step B1 of the master plan; docs/events.md) -----
// Shared by groups/api.php (the Events tab's requests, the queue run's word, the pull requests, the gate's question),
// edit/updates/ and edit/needs/ (events waiting, with Publish and Decline) and edit/queue/ (which writes the same
// queue). build.mjs pastes this file in at each one's /*EVENTS*/ marker; edit it here. Nothing here sends an email,
// and nothing here calls GitHub.
//
// An event belongs to one claimed listing. Its manager types it on /managers/ (event_save in groups/api.php); the site
// checks it at once; the queue run reads its words; it goes into data/events.json by a pull request of its own
// (manager-event-<listing>-<batch>), which the gate checks and confirms with event_check, or by the owner's Publish.
// A cancel, or a change to only the date, time, place or price, has no new words: it shows at once (the public
// "claimed" request) and reaches the data the same way, with no reading.
//
// The events table keeps each event as its manager last set it ("entry"), the words that last passed a run or the owner
// ("good"), what its open pull request carries ("out", with "pr") and what data/events.json on main has ("live"), each
// as JSON. What the site may publish is always the same: the facts as set now, with the words that passed (ev_next).
const EVENT_ID = '/^b[0-9a-f]{10}$/';
const EVENT_ITEM = '/^(b[0-9a-f]{10})-([0-9]{1,6})$/';   // in the queue: the event and which version of it was sent, so a run's word only ever counts for the version it read
const EVENT_KINDS = array('open-house' => 'Open house', 'trial' => 'Free trial class', 'show' => 'Show or performance', 'workshop' => 'Workshop or one-day class', 'night-out' => 'Parents’ night out', 'family' => 'Family event', 'info' => 'Info session');
const EVENT_FIELDS = array('id', 'slug', 'host', 'title', 'kind', 'topics', 'date', 'start', 'end', 'place', 'ages', 'cost', 'price', 'signup', 'link', 'note', 'from', 'status', 'posted', 'rev');   // an entry's fields, in the order data/events.json has them
const EVENT_FACTS = array('date', 'start', 'end', 'place', 'cost', 'price', 'status');       // a change to only these has no new words
const EVENT_WORDS = array('title', 'kind', 'topics', 'ages', 'signup', 'link', 'note');      // a change to any of these is read again
const EVENT_MAX = array('title' => 70, 'note' => 280, 'price' => 60, 'place' => 80, 'address' => 120, 'ages' => 60, 'link' => 500);
const EVENT_A_PULL = 10;      // events in one pull request at most (the gate's limit too)
// state: found (B2: seen on a page or a sheet, waiting for its manager), sent (its words wait for the queue run), held
// (they wait for the owner, "hold" says why), ready (they passed; not on the site yet), live (on the site, with nothing
// waiting), off (never published: withdrawn or declined), test (a hidden test listing's: checked, and it stops there).
function ev_schema(PDO $db): void {
  $db->exec("CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, listing TEXT NOT NULL, claim_id INTEGER REFERENCES claims(id) ON DELETE SET NULL, entry TEXT NOT NULL, good TEXT NOT NULL DEFAULT '', out TEXT NOT NULL DEFAULT '', live TEXT NOT NULL DEFAULT '', state TEXT NOT NULL DEFAULT 'sent', ver INTEGER NOT NULL DEFAULT 1, rated INTEGER NOT NULL DEFAULT 0, say TEXT NOT NULL DEFAULT '', hold TEXT NOT NULL DEFAULT '', pr INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, changed INTEGER NOT NULL, decided INTEGER NOT NULL DEFAULT 0)");
  $db->exec('CREATE INDEX IF NOT EXISTS events_listing ON events (listing, state)');
  // How often an event's page was opened (view), it was saved to a phone (file) and its sign-up link was followed
  // (signup): a number a day, nothing about who.
  $db->exec('CREATE TABLE IF NOT EXISTS event_hits (event TEXT NOT NULL, k TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (event, k, day))');
  // Step B2: where a paid premium listing's events come in from, one events page and one Google Sheet a listing, set by
  // a manager (the claim, so it goes with the claim and its account). ok: 1 read it (the listing's own website, or a
  // sheet), 0 a page on another site waiting for the owner's one-time yes, -1 the owner said no. n: how many times it
  // has been asked for (the queue item's version, w<id>-<n>). read: when it was last read, asked: "Check my page now".
  // said: how the last read went, for the manager's tab (JSON: the state, counts, and a sheet's rows that weren't taken).
  $db->exec("CREATE TABLE IF NOT EXISTS event_sources (id INTEGER PRIMARY KEY, listing TEXT NOT NULL, kind TEXT NOT NULL, url TEXT NOT NULL, claim_id INTEGER REFERENCES claims(id) ON DELETE CASCADE, ok INTEGER NOT NULL DEFAULT 1, n INTEGER NOT NULL DEFAULT 1, read INTEGER NOT NULL DEFAULT 0, asked INTEGER NOT NULL DEFAULT 0, said TEXT NOT NULL DEFAULT '', mailed INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, UNIQUE (listing, kind))");
  // An event found on a page or a sheet (state "found") keeps which source (src) and what the read said of it (found:
  // the run's word, what the site's checks caught, what it still needs, the date and title it is matched by, and
  // whether its manager skipped it). One its manager approved keeps them too, and "ask" holds a question about it when
  // the source says something else now, or no longer has it.
  $cols = array(); foreach ($db->query('PRAGMA table_info(events)') as $c) $cols[] = $c['name'];
  foreach (array('src' => 'INTEGER NOT NULL DEFAULT 0', 'found' => "TEXT NOT NULL DEFAULT ''", 'ask' => "TEXT NOT NULL DEFAULT ''") as $col => $type) if (!in_array($col, $cols, true)) $db->exec('ALTER TABLE events ADD COLUMN ' . $col . ' ' . $type);
}
function ev_json($v): string { return (string) json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); }
function ev_open($json): ?array { $v = is_string($json) && $json !== '' ? json_decode($json, true) : null; return is_array($v) ? $v : null; }
// An entry with its fields in order and each of the right kind; nothing else comes through.
function ev_entry(array $e): array {
  $s = function ($k) use ($e) { return isset($e[$k]) && is_scalar($e[$k]) ? (string) $e[$k] : ''; };
  $p = isset($e['place']) && is_array($e['place']) ? $e['place'] : array(); $place = array();
  if (!empty($p['online'])) $place['online'] = true;
  elseif (!empty($p['onSignup'])) $place['onSignup'] = true;
  else {
    foreach (array('name', 'address') as $k) if (isset($p[$k]) && is_string($p[$k]) && $p[$k] !== '') $place[$k] = $p[$k];
    if (isset($p['ll']) && is_array($p['ll']) && count($p['ll']) === 2 && is_numeric($p['ll'][0]) && is_numeric($p['ll'][1])) $place['ll'] = array(round((float) $p['ll'][0], 5), round((float) $p['ll'][1], 5));
  }
  return array('id' => $s('id'), 'slug' => $s('slug'), 'host' => $s('host'), 'title' => $s('title'), 'kind' => $s('kind'),
    'topics' => isset($e['topics']) && is_array($e['topics']) ? array_values(array_filter($e['topics'], 'is_string')) : array(),
    'date' => $s('date'), 'start' => $s('start'), 'end' => $s('end'), 'place' => $place, 'ages' => $s('ages'), 'cost' => $s('cost'), 'price' => $s('price'), 'signup' => $s('signup'),
    'link' => $s('link'), 'note' => $s('note'), 'from' => $s('from'), 'status' => $s('status'), 'posted' => $s('posted'), 'rev' => isset($e['rev']) ? max(1, (int) $e['rev']) : 1);
}
// What the gate sends to say which entry it is looking at: one line per value, so no JSON spelling can differ
// (eventSum in scripts/gate.mjs writes the same lines).
function ev_sum(array $e): string {
  $e = ev_entry($e); $p = $e['place'];
  return hash('sha256', implode("\n", array($e['id'], $e['slug'], $e['host'], $e['title'], $e['kind'], implode(',', $e['topics']), $e['date'], $e['start'], $e['end'],
    isset($p['name']) ? $p['name'] : '', isset($p['address']) ? $p['address'] : '', isset($p['ll']) ? sprintf('%.5F,%.5F', $p['ll'][0], $p['ll'][1]) : '', !empty($p['online']) ? '1' : '', !empty($p['onSignup']) ? '1' : '',
    $e['ages'], $e['cost'], $e['price'], $e['signup'], $e['link'], $e['note'], $e['from'], $e['status'], $e['posted'], (string) $e['rev'])));
}
// The same event, whatever its rev and the day it was posted say (both are set as it is written to the file)?
function ev_same(?array $a, ?array $b): bool { if ($a === null || $b === null) return $a === $b; $a['rev'] = 1; $b['rev'] = 1; $a['posted'] = ''; $b['posted'] = ''; return ev_sum($a) === ev_sum($b); }
function ev_part(array $e, array $keys): array { $e = ev_entry($e); $o = array(); foreach ($keys as $k) $o[$k] = $e[$k]; return $o; }
function ev_same_part(array $a, array $b, array $keys): bool { return ev_json(ev_part($a, $keys)) === ev_json(ev_part($b, $keys)); }
// The facts alone, as one short sum: the build writes it for each event on the pages (evFactsSum in build.mjs, the same
// lines), and the API compares it with what the manager has set since.
function ev_facts_sum(array $e): string {
  $e = ev_entry($e); $p = $e['place'];
  return substr(hash('sha256', implode("\n", array($e['date'], $e['start'], $e['end'], isset($p['name']) ? $p['name'] : '', isset($p['address']) ? $p['address'] : '', !empty($p['online']) ? '1' : '', !empty($p['onSignup']) ? '1' : '', $e['cost'], $e['price'], $e['status']))), 0, 16);
}
// What the site may publish for a row now: the facts as the manager last set them with the words that passed. null while
// no words have passed. Its rev is one more than the published one's when anything in it differs.
function ev_next(array $row): ?array {
  $good = ev_open($row['good']); $entry = ev_open($row['entry']);
  if (!$good || !$entry) return null;
  $live = ev_open($row['live']);
  $e = ev_entry(array_merge($entry, $good));
  $e['rev'] = $live ? ev_entry($live)['rev'] + (ev_same($e, $live) ? 0 : 1) : 1;
  $e['posted'] = $live ? ev_entry($live)['posted'] : '';   // set when it is first written to the file
  return $e;
}
// Does this row need a pull request: something it may publish that neither main nor an open pull request has? One whose
// pull request was closed, or that was taken off main by hand, waits for the owner instead.
function ev_wants_pull(array $row): bool {
  if (!in_array($row['state'], array('sent', 'held', 'ready', 'live'), true) || in_array($row['hold'], array('pr-closed', 'taken-down'), true)) return false;
  $n = ev_next($row); if (!$n || ev_past($n, ev_today())) return false;
  $live = ev_open($row['live']); $out = ev_open($row['out']);
  if (!$live && $n['status'] !== 'live') return false;
  return $out ? !ev_same($n, $out) : !($live && ev_same($n, $live));
}
// data/events.json's text with these entries in it, in the order of their ids so two listings' events rarely touch the
// same lines: a new one added, with today as the day it was posted; a changed one put in place of the old (its id,
// slug, host, from and posted as they were, its rev one past the file's). $published: the ids that were on main before; one of those missing from the file was taken off
// by hand and isn't put back. Gives array(text, the entries as written, ''), or why not: array('', array(), 'unread')
// (not the shape expected), array('', array(its id), 'gone'), or array('', the entries, 'same') (the file has them all).
function ev_file_put(string $text, array $entries, array $published): array {
  $doc = trim($text) === '' ? array('events' => array()) : json_decode($text, true);
  if (!is_array($doc) || !isset($doc['events']) || !is_array($doc['events'])) return array('', array(), 'unread');
  $by = array(); foreach ($doc['events'] as $i => $x) if (is_array($x) && isset($x['id'])) $by[(string) $x['id']] = $i;
  $wrote = array(); $changed = false;
  foreach ($entries as $e) {
    $e = ev_entry($e);
    if (isset($by[$e['id']])) {
      $old = ev_entry($doc['events'][$by[$e['id']]]);
      foreach (array('slug', 'host', 'from', 'posted') as $k) $e[$k] = $old[$k];
      if (ev_same($e, $old)) { $e['rev'] = $old['rev']; $wrote[] = $e; continue; }
      $e['rev'] = max($e['rev'], $old['rev'] + 1);
      $doc['events'][$by[$e['id']]] = $e;
    } elseif (in_array($e['id'], $published, true)) return array('', array($e['id']), 'gone');
    else { if ($e['posted'] === '') $e['posted'] = ev_today(); $doc['events'][] = $e; $by[$e['id']] = count($doc['events']) - 1; }
    $wrote[] = $e; $changed = true;
  }
  if (!$changed) return array('', $wrote, 'same');
  usort($doc['events'], function ($a, $b) { return strcmp((string) ($a['id'] ?? ''), (string) ($b['id'] ?? '')); });
  $doc['events'] = array_values($doc['events']);
  $json = (string) json_encode($doc, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_LINE_TERMINATORS);
  $json = (string) preg_replace_callback('/^( +)/m', function ($m) { return str_repeat(' ', intdiv(strlen($m[1]), 2)); }, $json);
  return array($json . "\n", $wrote, '');
}

// A text with the listing's own name taken out, whole or by its first words ("Mister John's" of "Mister John's Music"),
// before the text rules look at it: a program's own name often reads like a person's or makes a claim. The gate does the
// same (ownOut in scripts/gate.mjs).
function ev_own_out(string $text, string $name): string {
  $text = str_replace('’', "'", $text);
  $w = preg_split('/\s+/u', trim(str_replace('’', "'", (string) preg_replace('/\s*\(summer camp\)$/', '', $name))), -1, PREG_SPLIT_NO_EMPTY) ?: array();
  for ($n = count($w); $n >= 1; $n--) if ($n > 1 || count($w) === 1) $text = str_ireplace(implode(' ', array_slice($w, 0, $n)), ' ', $text);
  return $text;
}

// ---------- in plain words ----------
function ev_today(): string { return (new DateTime('now', new DateTimeZone('America/New_York')))->format('Y-m-d'); }
// "16:00" as "4 pm", "09:30" as "9:30 am", "12:00" as "noon".
function ev_clock(string $hm, bool $ap = true): string {
  if (!preg_match('/^([01]\d|2[0-3]):([0-5]\d)$/', $hm, $m)) return '';
  $h = (int) $m[1];
  if ($hm === '12:00') return 'noon';
  return ($h % 12 === 0 ? 12 : $h % 12) . ($m[2] === '00' ? '' : ':' . $m[2]) . ($ap ? ($h >= 12 ? ' pm' : ' am') : '');
}
function ev_time(array $e): string {
  $a = (string) $e['start']; $b = (string) $e['end'];
  if ($a === '') return '';
  if ($b === '') return ev_clock($a);
  return ev_clock($a, ((int) $a >= 12) !== ((int) $b >= 12) || $b === '12:00') . ' to ' . ev_clock($b);
}
function ev_day(string $iso, bool $year = true): string { $t = strtotime($iso . 'T12:00:00Z'); return $t ? gmdate($year ? 'l, F j, Y' : 'l, F j', $t) : $iso; }
function ev_when(array $e): string { $t = ev_time($e); return ev_day((string) $e['date']) . ($t !== '' ? ', ' . $t : ''); }
function ev_where(array $e): string {
  $p = isset($e['place']) && is_array($e['place']) ? $e['place'] : array();
  if (!empty($p['online'])) return 'Online';
  if (!empty($p['onSignup'])) return 'The address is sent when you sign up';
  return implode(', ', array_filter(array(isset($p['name']) ? $p['name'] : '', isset($p['address']) ? $p['address'] : ''), 'strlen'));
}
function ev_price(array $e): string { return $e['cost'] === 'free' ? 'Free' : ((string) $e['price'] !== '' ? (string) $e['price'] : 'There is a charge'); }
function ev_kind(array $e): string { return isset(EVENT_KINDS[$e['kind']]) ? EVENT_KINDS[$e['kind']] : (string) $e['kind']; }
// Is it over? By its day in Philadelphia: the page comes down the next morning.
function ev_past(array $e, string $today): bool { return (string) $e['date'] < $today; }

// ---------- for the owner's pages ----------
// The events that wait for someone, oldest first: the ones held, and with the autopilot not on, the ones a run has
// passed. With $all, the ones a run hasn't read yet too (Updates to approve lists them all).
function ev_waiting(?PDO $db, bool $all = false): array {
  if ($db === null) return array();
  try {
    return $db->query("SELECT e.*, u.email, u.first, u.last FROM events e LEFT JOIN claims c ON c.id = e.claim_id LEFT JOIN users u ON u.id = c.user_id WHERE " . ($all ? "e.state IN ('sent', 'held')" : "(e.state = 'held' OR (e.state = 'sent' AND e.say = 'ok'))") . " AND c.status = 'ok' ORDER BY e.changed LIMIT 60")->fetchAll(PDO::FETCH_ASSOC);
  } catch (Exception $e) { return array(); }   // a database from before events
}
// Why an event waits, in a sentence for the owner. $rules: CONTENT_RULES. $mode: the autopilot's.
function ev_why(array $row, array $rules, string $mode): string {
  $h = (string) $row['hold'];
  if ($h === 'new-claim') return 'The claim stands by a code sent less than a day before, so its first event waits for you.';
  if ($h === 'pr-closed') return 'Its pull request was closed without a merge.';
  if ($h === 'taken-down') return 'It was on the site and was taken off data/events.json by hand since.';
  if ($h !== '') return isset($rules[$h]) ? $rules[$h] : 'Held for you.';
  if ((string) $row['say'] === 'ok') return $mode === 'on' ? 'A run passed it; it publishes by itself within a couple of hours.' : 'A run would publish this (the autopilot isn’t on, so it waits for you).';
  return 'The queue run hasn’t read it yet.';
}
// The rules a decline can name, in the owner's words: the first one offered is what held it.
const EVENT_DECLINE = array('not-family' => 'It isn’t for kids or families', 'not-event' => 'It’s a class, a camp or a sign-up date', 'not-on-page' => 'Its link doesn’t show it', 'private-place' => 'The place is someone’s home',
  'claim' => 'A “best” or guarantee claim', 'licensing' => 'A license or accreditation claim', 'child-named' => 'It names a child or a person', 'other-program' => 'It names another program', 'unsuitable' => 'It isn’t suitable for the site', 'other' => 'Something else');
// One waiting event, as both pages show it: what it says, why it waits, and Publish and Decline. $o: name (the
// listing's), href (its page on Listings, or none), why, decide, publish, ready (the key is on the host), csrf, action (where the form posts), back, day,
// built (the title and kind the site has for it, as t and k, or none when it isn't on the site). Someone without Decide
// reads none of its manager's words, as on Listings (step A3): the kind, the day and why it waits, with the title
// families can read now when it is on the site.
function ev_waiting_html(array $row, array $o): string {
  $e = function ($s) { return htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8'); };
  $x = ev_entry(ev_open($row['entry']) ?: array()); $live = ev_open($row['live']);
  $who = trim((string) ($row['first'] ?? '') . ' ' . (string) ($row['last'] ?? ''));
  $h = '<div class="panel" data-event="' . $e($row['id']) . '"><h3>' . (!empty($o['href']) ? '<a href="' . $e($o['href']) . '">' . $e($o['name']) . '</a>' : $e($o['name'])) . ' <span class="hint">' . ($live ? 'Event: new words' : 'Event') . '</span></h3>';
  if (empty($o['decide'])) {
    $b = isset($o['built']) && is_array($o['built']) ? $o['built'] : null;
    $h .= '<p>' . ($b ? '<b>' . $e($b['t']) . '</b> (' . $e(ev_kind(array('kind' => $b['k']))) . '), ' . $e(ev_when($x)) : '<b>' . $e(ev_kind($x)) . '</b>, ' . $e(ev_day($x['date']))) . '.</p>';
    return $h . '<p><b>' . $e($o['why']) . '</b></p><p class="hint">Waiting for a decision.</p></div>';
  }
  $h .= '<p class="hint">From ' . $e($who) . ' &lt;' . $e($row['email'] ?? '') . '&gt;, ' . $e($o['day']) . '.</p>';
  $rows = array(array('What', $x['title'] . ' (' . ev_kind($x) . ')'), array('About', implode(', ', $x['topics'])), array('When', ev_when($x)), array('Where', ev_where($x)), array('Ages', $x['ages']), array('Cost', ev_price($x)), array('Sign-up', $x['signup'] === 'required' ? 'Needed' : 'Not needed'), array('Note', $x['note']));
  $h .= '<dl class="ev-facts">';
  foreach ($rows as $r) if ((string) $r[1] !== '') $h .= '<dt>' . $r[0] . '</dt><dd>' . $e($r[1]) . '</dd>';
  if ($x['link'] !== '') $h .= '<dt>Link</dt><dd><a href="' . $e($x['link']) . '" rel="noopener noreferrer" target="_blank">' . $e($x['link']) . '</a></dd>';
  $h .= '</dl>';
  if ($live) { $w = ev_entry($live); $was = array(); if ($w['title'] !== $x['title']) $was[] = '“' . $w['title'] . '”'; if ($w['note'] !== $x['note']) $was[] = $w['note'] === '' ? 'no note' : '“' . $w['note'] . '”'; if ($was) $h .= '<p class="hint">On the site meanwhile: ' . $e(implode(', ', $was)) . '</p>'; }
  $h .= '<p><b>' . $e($o['why']) . '</b></p>';
  $hid = '<input type="hidden" name="csrf" value="' . $e($o['csrf']) . '"><input type="hidden" name="event" value="' . $e($row['id']) . '"><input type="hidden" name="ver" value="' . (int) $row['ver'] . '">' . (!empty($o['back']) ? '<input type="hidden" name="back" value="' . $e($o['back']) . '">' : '');
  if (!empty($o['publish'])) $h .= empty($o['ready']) ? '<p class="hint">Publish needs the GitHub key file on the server.</p>' : '<form method="post" action="' . $e($o['action']) . '" class="actions">' . $hid . '<button class="btn primary" type="submit" name="do" value="event_ok">Publish it</button></form>';
  else $h .= '<p class="hint">Publishing it is a commit to the site, which needs Publish.</p>';
  $h .= '<form method="post" action="' . $e($o['action']) . '" class="actions decline-why">' . $hid . '<select name="why" required aria-label="Why">';
  $opts = EVENT_DECLINE; $first = (string) $row['hold'];
  if (isset($opts[$first])) $opts = array($first => $opts[$first]) + $opts; else $h .= '<option value="">Why? It goes in the email</option>';
  foreach ($opts as $k => $t) $h .= '<option value="' . $k . '">' . $e($t) . '</option>';
  return $h . '</select><button class="btn" type="submit" name="do" value="event_no">Decline</button></form></div>';
}

// ----- A manager's update, read into the listing's own fields (step M1) -----
// A manager's written update ("Send an update") goes to the queue run, which reads it into the listing's own fields: a
// "reading", one record per field (the path, the value the listing has, the value the update gives), values only. The
// site checks each value the way it checks one from the listing tools, emails the manager to confirm it, and on their
// "That's right" publishes it the way the listing tools publish (lf_publish in the API: a manager-edit- pull request
// the autopilot gate confirms with told_check). What isn't confirmed, or is flagged, waits for the owner on Updates to
// approve with Apply.
// Pasted by build.mjs into the API (at its READBACK marker), Updates to approve (editClaimsPhp) and the Needs-you page, so the
// three read a reading, word it and write it the same way. Plain PHP 8, no globals: the caller passes what it knows.

// What a reading may set, by kind of listing (p: a program in data/programs.json, c: a camp in data/camps.json), and
// the shape of each value. Nothing else: never a website, phone or email, an id, a name or an address (those wait
// for the owner whatever the claim), and never a "told" or "asks" entry.
const RB_FIELDS = array(
  'p' => array('days' => 'wdays', 'hours' => 'text:600', 'pickupBy' => 'text:120', 'cost' => 'text:600', 'grades' => 'grades',
    'weekend.days' => 'wend', 'weekend.times' => 'times', 'weekend.summary' => 'text:800', 'weekend.term' => 'text:800', 'weekend.cost' => 'text:600',
    'register.dates' => 'dates', 'register.url' => 'url', 'register.nextTerm' => 'text:800', 'daysOff.dates' => 'isodays'),
  'c' => array('weeks' => 'text:600', 'runs' => 'runs', 'skips' => 'isodays', 'hours' => 'text:300', 'extended' => 'text:600', 'cost' => 'text:600',
    'weekly' => 'money', 'signup' => 'text:600', 'dates' => 'dates', 'registerUrl' => 'url', 'season' => 'season'));
// The words the pages and the emails use for each field.
const RB_LABELS = array('days' => 'Weekdays it runs', 'hours' => 'Hours', 'pickupBy' => 'Pick up by', 'cost' => 'Cost', 'grades' => 'Grades',
  'weekend.days' => 'Weekend days', 'weekend.times' => 'Weekend times', 'weekend.summary' => 'Weekend classes', 'weekend.term' => 'Weekend term',
  'weekend.cost' => 'Weekend cost', 'register.dates' => 'Sign-up dates', 'register.url' => 'Sign-up link', 'register.nextTerm' => 'Next term',
  'daysOff.dates' => 'Day-off camp dates', 'weeks' => 'Weeks', 'runs' => 'Weeks it runs', 'skips' => 'Weeks off', 'extended' => 'Early and late care',
  'weekly' => 'Price a week', 'signup' => 'Signing up', 'dates' => 'Sign-up dates', 'registerUrl' => 'Sign-up link', 'season' => 'Summer');
// Parts of a listing a reading never sets. One the run puts in anyway is kept aside, shown to the owner and never written.
const RB_CONTACT = array('website', 'phone', 'email', 'address', 'name', 'id');
// The fields the listing tools set (lf_apply in the API): the first lines of the sum, as before step M1, so an edit
// from the listing tools has the same sum it always had.
const RB_TOOLS = array('days', 'hours', 'pickupBy', 'cost', 'grades');
const RB_KINDS = array('open', 'early', 'aid', 'last');
const RB_KIND_WORDS = array('open' => 'sign-ups open', 'early' => 'a lower price ends', 'aid' => 'aid applications due', 'last' => 'last day to enroll');
const LF_NOTE = 'The program itself says it picks up here.';
// The told entry's "how" for each way a reading is written.
const RB_HOW_CONFIRMED = 'from its update, confirmed';
const RB_HOW_APPLIED = 'from its update, applied on Updates to approve';

function rb_kind($key) { return is_string($key) && $key !== '' && $key[0] === 'c' ? 'c' : 'p'; }
function rb_type($key, $path) { $k = rb_kind($key); return isset(RB_FIELDS[$k][$path]) ? RB_FIELDS[$k][$path] : ''; }
function rb_label($path) { return isset(RB_LABELS[$path]) ? RB_LABELS[$path] : (string) $path; }
// Objects (as json_decode gives them) to arrays, all the way down.
function rb_plain($v) {
  if (is_object($v)) $v = get_object_vars($v);
  if (is_array($v)) { $o = array(); foreach ($v as $k => $x) $o[$k] = rb_plain($x); return $o; }
  return $v;
}
function rb_is_list($a) { if (!is_array($a)) return false; $i = 0; foreach ($a as $k => $x) { if ($k !== $i++) return false; } return true; }
function rb_empty($v) { $v = rb_plain($v); return $v === null || $v === '' || $v === array(); }
// One way of writing a value, the same in scripts/gate.mjs (canon): object keys sorted, "posted" left out (the day a
// date reached the site is the site's bookkeeping, not the program's word). The sum is taken over this.
function rb_canon($v) {
  $f = JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_LINE_TERMINATORS;
  $obj = is_object($v);
  if ($obj) $v = get_object_vars($v);
  if (is_array($v)) {
    if (!$obj && rb_is_list($v)) return '[' . implode(',', array_map('rb_canon', $v)) . ']';
    $keys = array_values(array_filter(array_map('strval', array_keys($v)), function ($k) { return $k !== 'posted'; }));
    sort($keys, SORT_STRING);
    return '{' . implode(',', array_map(function ($k) use ($v, $f) { return json_encode($k, $f) . ':' . rb_canon($v[$k]); }, $keys)) . '}';
  }
  return (string) json_encode($v, $f);
}
function rb_same($a, $b) { return (rb_empty($a) && rb_empty($b)) || rb_canon($a) === rb_canon($b); }
// One line of plain text: control characters and runs of spaces become one space.
function rb_line($v, $max) {
  if (!is_string($v)) return '';
  return mb_substr(trim((string) preg_replace('/[\x00-\x1F\x7F\s]+/u', ' ', $v)), 0, $max);
}
function rb_iso($d) { return is_string($d) && preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $d, $m) && checkdate((int) $m[2], (int) $m[3], (int) $m[1]); }
function rb_host($u) { $h = parse_url((string) $u, PHP_URL_HOST); return is_string($h) ? strtolower($h) : ''; }
function rb_base($h) { $p = array_values(array_filter(explode('.', strtolower(trim((string) $h, '. '))), 'strlen')); return count($p) >= 2 ? implode('.', array_slice($p, -2)) : implode('.', $p); }
// A value from a reading (or from the owner's form) in the shape the data keeps it. $ctx: 'today' (YYYY-MM-DD),
// 'domain' (the listing's own website's), 'hosts' (signupHosts), 'had' (the value the listing has now, for dates).
// Gives array(value, '') or array(null, what's wrong, in a sentence).
function rb_value($type, $v, $ctx) {
  $v = rb_plain($v);
  if (strpos($type, 'text:') === 0) {
    $t = rb_line($v, (int) substr($type, 5));
    if ($t === '' || mb_strlen((string) $v) > (int) substr($type, 5) + 40) return array(null, 'a value that isn’t one line of text');
    return array($t, '');
  }
  switch ($type) {
    case 'wdays': case 'wend':
      $all = $type === 'wdays' ? array('mon', 'tue', 'wed', 'thu', 'fri') : array('sat', 'sun');
      if (!is_array($v) || !$v || array_diff($v, $all)) return array(null, 'days that aren’t ' . ($type === 'wdays' ? 'weekdays' : 'Saturday or Sunday'));
      return array(array_values(array_intersect($all, $v)), '');
    case 'times':
      if (!is_array($v) || !$v || array_diff(array_keys($v), array('sat', 'sun'))) return array(null, 'weekend times not given by day');
      $o = array(); foreach (array('sat', 'sun') as $d) if (isset($v[$d])) { $t = rb_line($v[$d], 120); if ($t === '') return array(null, 'an empty weekend time'); $o[$d] = $t; }
      return array($o, '');
    case 'grades':
      return is_string($v) && preg_match('/^(PK|K|[1-8])(-(K|[1-8]))?$/', $v) ? array($v, '') : array(null, 'grades that aren’t a range like K-5');
    case 'dates':
      if (!is_array($v) || !rb_is_list($v) || count($v) > 12) return array(null, 'sign-up dates that aren’t a list');
      $had = array(); foreach (rb_is_list(rb_plain(isset($ctx['had']) ? $ctx['had'] : null)) ? rb_plain($ctx['had']) : array() as $h) if (is_array($h) && isset($h['date'])) $had[] = (string) $h['date'];
      $o = array();
      foreach ($v as $d) {
        if (!is_array($d) || !rb_iso(isset($d['date']) ? $d['date'] : '')) return array(null, 'a sign-up date that isn’t a day');
        $label = rb_line(isset($d['label']) ? $d['label'] : '', 120);
        $kind = isset($d['kind']) && in_array($d['kind'], RB_KINDS, true) ? $d['kind'] : '';
        if ($label === '' || $kind === '') return array(null, 'a sign-up date without its words or its kind');
        if ($d['date'] < (string) $ctx['today'] && !in_array($d['date'], $had, true)) return array(null, 'a sign-up date that has already passed');
        $o[] = array('date' => $d['date'], 'label' => $label, 'kind' => $kind);
      }
      usort($o, function ($a, $b) { return strcmp($a['date'], $b['date']); });
      return array($o, '');
    case 'url':
      if (!is_string($v) || !preg_match('~^https://[^\s<>"]{4,490}$~', $v)) return array(null, 'a link that doesn’t start with https://');
      $h = rb_host($v);
      $ok = $h !== '' && isset($ctx['domain']) && $ctx['domain'] !== '' && rb_base($h) === $ctx['domain'];
      foreach (isset($ctx['hosts']) && is_array($ctx['hosts']) ? $ctx['hosts'] : array() as $x) if ($h === $x || substr($h, -strlen('.' . $x)) === '.' . $x) $ok = true;
      return $ok ? array($v, '') : array(null, 'a sign-up link that isn’t on the listing’s own website or a sign-up service the site knows');
    case 'isodays':
      if (!is_array($v) || !rb_is_list($v) || count($v) > 40) return array(null, 'days that aren’t a list');
      foreach ($v as $d) if (!rb_iso($d)) return array(null, 'a day that isn’t one');
      $v = array_values(array_unique($v)); sort($v, SORT_STRING);
      return array($v, '');
    case 'runs':
      if (!is_array($v) || !rb_is_list($v) || !$v || count($v) > 12) return array(null, 'weeks that aren’t a list of first and last days');
      foreach ($v as $r) if (!is_array($r) || count($r) !== 2 || !rb_iso($r[0]) || !rb_iso($r[1]) || $r[0] > $r[1]) return array(null, 'a stretch of weeks without a first and last day');
      usort($v, function ($a, $b) { return strcmp($a[0], $b[0]); });
      return array(array_values($v), '');
    case 'money':
      if (!(is_int($v) || is_float($v)) || $v < 0 || $v > 100000) return array(null, 'a price a week that isn’t a number');
      return array(is_float($v) && floor($v) === $v ? (int) $v : $v, '');   // 425.0 is written 425, as JSON.parse reads it
    case 'season':
      return is_int($v) && $v >= 2025 && $v <= 2100 ? array($v, '') : array(null, 'a summer that isn’t a year');
  }
  return array(null, 'a field the site doesn’t know');
}
// A reading's records, checked: array(the records it may write, records kept aside (a website, phone or email, or a
// field the reading may not set), what didn't pass, in sentences). Each record is array('path', 'old', 'new').
function rb_clean($key, $records, $ctx) {
  $keep = array(); $aside = array(); $bad = array(); $seen = array();
  foreach (is_array($records) ? array_slice($records, 0, 30) : array() as $r) {
    if (!is_array($r) || !isset($r['path']) || !is_string($r['path']) || !array_key_exists('new', $r)) { $bad[] = 'a record without a field'; continue; }
    $path = $r['path'];
    $old = array_key_exists('old', $r) ? rb_plain($r['old']) : null;
    $type = rb_type($key, $path);
    if ($type === '' || isset($seen[$path])) {
      $short = preg_replace('/[^A-Za-z0-9._\[\]-]/', '', mb_substr($path, 0, 60));
      $aside[] = array('path' => $short, 'old' => is_string($old) ? mb_substr($old, 0, 300) : '', 'new' => is_string($r['new']) ? mb_substr($r['new'], 0, 300) : '');
      continue;
    }
    list($v, $why) = rb_value($type, $r['new'], $ctx + array('had' => $old));
    if ($why !== '') { $bad[] = rb_label($path) . ': ' . $why; continue; }
    if (rb_same($old, $v)) continue;   // nothing to change
    $seen[$path] = true;
    $keep[] = array('path' => $path, 'old' => $old, 'new' => $v);
  }
  return array($keep, $aside, $bad);
}
// What a listing holds at a dotted path ("weekend.term"), or null.
function rb_get($o, $path) {
  foreach (explode('.', $path) as $k) {
    if (is_object($o) && property_exists($o, $k)) $o = $o->$k;
    elseif (is_array($o) && array_key_exists($k, $o)) $o = $o[$k];
    else return null;
  }
  return $o;
}
// Sets a dotted path on a record (objects, as json_decode gives them), making the object on the way when it isn't
// there. Values become objects where the data keeps objects ({} stays {}).
function rb_set($o, $path, $v) {
  $parts = explode('.', $path); $last = array_pop($parts);
  foreach ($parts as $k) { if (!isset($o->$k) || !is_object($o->$k)) $o->$k = new stdClass(); $o = $o->$k; }
  $o->$last = json_decode(json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
}
// Writes values into one program or camp record and adds one told entry. $set: path => value (only what changes);
// $pick: school ids it now picks up from (the listing tools only). Sign-up dates already on the listing keep their own
// entry (and the day each was posted). Gives the records the evidence carries: array(path, old, new) for each path that
// changed, plus "told" and "notPosted"; array() with nothing to write. A record whose "old" (from the reading) isn't
// what the listing holds now is a conflict: give $was (path => old) and it writes nothing and gives null.
function rb_write($p, $set, $pick, $says, $today, $how, $was = null) {
  $copy = function ($v) { return $v === null ? null : json_decode(json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)); };
  if (is_array($was)) foreach ($was as $path => $old) if (!rb_same(rb_get($p, $path), $old)) return null;
  // An edit that gives a listing weekend classes it didn't have (a manager adding them, step M2) makes the block with
  // what the build needs of one: a link and a source, the listing's own website. Those two aren't the program's word,
  // so the told entry doesn't name them, but the evidence carries them like any change.
  $site = isset($p->website) && is_string($p->website) ? $p->website : '';
  $newWeekend = false;
  foreach (array_keys($set) as $k) if (strpos($k, 'weekend.') === 0 && !is_object(rb_get($p, 'weekend'))) $newWeekend = $site !== '';
  $keys = array('days', 'hours', 'pickupBy', 'cost', 'grades', 'gradeNote', 'schools');
  foreach (array_keys($set) as $k) if (!in_array($k, $keys, true)) $keys[] = $k;
  if ($newWeekend) { $keys[] = 'weekend.url'; $keys[] = 'weekend.sources'; }
  $keys[] = 'told'; $keys[] = 'notPosted';
  $old = array(); foreach ($keys as $k) $old[$k] = $copy(rb_get($p, $k));
  $fields = array(); $drop = array();
  foreach ($set as $path => $v) {
    if (in_array($path, array('register.dates', 'dates'), true)) {
      // a date already there, unchanged, keeps its own entry
      $had = rb_get($p, $path); $had = is_array($had) ? $had : array(); $out = array();
      foreach ($v as $d) {
        $keep = null;
        foreach ($had as $o) if (is_object($o) && isset($o->date, $o->label) && $o->date === $d['date'] && $o->label === $d['label'] && (isset($o->kind) ? $o->kind : 'open') === $d['kind']) { $keep = $o; break; }
        $out[] = $keep ? $keep : (object) $d;
      }
      $parts = explode('.', $path); $last = array_pop($parts); $o = $p;
      foreach ($parts as $k) { if (!isset($o->$k) || !is_object($o->$k)) $o->$k = new stdClass(); $o = $o->$k; }
      $o->$last = $out;
    } else rb_set($p, $path, $v);
    if ($path === 'grades') unset($p->gradeNote);
    $fields[] = $path;
    if (in_array($path, array('days', 'hours', 'cost', 'grades'), true)) $drop[] = $path;
  }
  if ($newWeekend) { $p->weekend->url = $site; $p->weekend->sources = array((object) array('label' => (isset($p->name) ? (string) $p->name : 'The program') . ', from the program', 'url' => $site)); }
  if ($pick) {
    if (!isset($p->schools) || !is_object($p->schools)) $p->schools = new stdClass();
    foreach ($pick as $sid) {
      if (isset($p->schools->$sid) && is_object($p->schools->$sid)) { $p->schools->$sid->relation = 'pickup'; $p->schools->$sid->note = LF_NOTE; }
      else $p->schools->$sid = (object) array('relation' => 'pickup', 'note' => LF_NOTE);
      $fields[] = 'schools.' . $sid . '.relation';
    }
    $drop[] = 'pickup';
  }
  if (!$fields) return array();
  $told = property_exists($p, 'told') && is_array($p->told) ? $p->told : array();
  $told[] = (object) array('on' => $today, 'by' => 'program manager', 'how' => $how, 'fields' => $fields, 'says' => $says);
  $p->told = $told;
  if (property_exists($p, 'notPosted') && is_array($p->notPosted)) {
    $left = array_values(array_diff($p->notPosted, $drop));
    if ($left) $p->notPosted = $left; else unset($p->notPosted);
  }
  $recs = array();
  foreach ($keys as $k) {
    $now = $copy(rb_get($p, $k));
    if (json_encode($now) !== json_encode($old[$k])) $recs[] = array($k, $old[$k], $now);
  }
  return $recs;
}
// The sum the gate and the site both take over an edit's values (told_sum in the API, toldLines in scripts/gate.mjs):
// the edit's id and listing, then the listing tools' fields one per line, then the schools it now picks up from; and,
// when the edit sets anything else, one line per path ("path<tab>value", in rb_canon's way), in path order.
function rb_sum_lines($id, $key, $recs) {
  $v = function ($p) use ($recs) { foreach ($recs as $r) if ($r[0] === $p) return $r[2]; return null; };
  $s = function ($x) { $x = rb_plain($x); return $x === null ? '' : (is_array($x) ? implode(',', array_map('strval', $x)) : (string) $x); };
  $pick = array();
  foreach ($recs as $r) {
    if ($r[0] !== 'schools') continue;
    $n = rb_plain($r[2]); $o = rb_plain($r[1]);
    foreach (is_array($n) ? $n : array() as $sid => $lk) {
      $was = is_array($o) && isset($o[$sid]['relation']) ? $o[$sid]['relation'] : '';
      if (is_array($lk) && isset($lk['relation']) && $lk['relation'] === 'pickup' && $was !== 'pickup') $pick[] = (string) $sid;
    }
  }
  sort($pick, SORT_STRING);
  $lines = array((string) $id, $key, $s($v('days')), $s($v('hours')), $s($v('pickupBy')), $s($v('cost')), $s($v('grades')), implode(',', $pick));
  $more = array();
  foreach ($recs as $r) if (!in_array($r[0], array_merge(RB_TOOLS, array('gradeNote', 'schools', 'told', 'notPosted')), true)) $more[$r[0]] = $r[0] . "\t" . rb_canon($r[2]);
  ksort($more, SORT_STRING);
  return implode("\n", array_merge($lines, array_values($more)));
}
// A reading's records as the evidence will carry them (path, old, new), for the sum the signed link and told_check hold.
function rb_recs($records) { return array_map(function ($r) { return array($r['path'], $r['old'], $r['new']); }, $records); }

// A data file written back the way the repository keeps it: unescaped, with the file's own indent (data/programs.json
// has two spaces, as JSON.stringify(v, null, 2) writes it; data/camps.json one). $like is the file as it was read.
function rb_json($v, $like) {
  $unit = 2;
  if (preg_match_all('/^( +)\S/m', (string) $like, $m) && $m[1]) $unit = min(array_map('strlen', $m[1]));
  $o = json_encode($v, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_LINE_TERMINATORS);
  return preg_replace_callback('/^( +)/m', function ($x) use ($unit) { return str_repeat(' ', intdiv(strlen($x[1]), 4) * $unit); }, (string) $o) . "\n";
}

// ----- what the pages and the emails say -----
function rb_day_text($iso) { $t = strtotime($iso . 'T12:00:00Z'); return $t ? gmdate('M j, Y', $t) : (string) $iso; }
// A value in plain words.
function rb_say($path, $v) {
  $v = rb_plain($v);
  if (rb_empty($v)) return '(nothing)';
  $dn = array('mon' => 'Monday', 'tue' => 'Tuesday', 'wed' => 'Wednesday', 'thu' => 'Thursday', 'fri' => 'Friday', 'sat' => 'Saturday', 'sun' => 'Sunday');
  $join = function ($w) { return count($w) < 2 ? implode('', $w) : implode(', ', array_slice($w, 0, -1)) . ' and ' . $w[count($w) - 1]; };
  switch ($path) {
    case 'days': case 'weekend.days':
      if ($v === array('mon', 'tue', 'wed', 'thu', 'fri')) return 'Monday to Friday';
      return $join(array_map(function ($d) use ($dn) { return isset($dn[$d]) ? $dn[$d] : (string) $d; }, (array) $v));
    case 'weekend.times':
      $o = array(); foreach ((array) $v as $d => $t) $o[] = (isset($dn[$d]) ? $dn[$d] : $d) . ' ' . $t; return implode('; ', $o);
    case 'register.dates': case 'dates':
      return implode('; ', array_map(function ($d) { return rb_day_text(isset($d['date']) ? $d['date'] : '') . ' (' . (isset($d['kind'], RB_KIND_WORDS[$d['kind']]) ? RB_KIND_WORDS[$d['kind']] : 'sign-ups open') . '): ' . (isset($d['label']) ? $d['label'] : ''); }, (array) $v));
    case 'runs':
      return implode('; ', array_map(function ($r) { return rb_day_text($r[0]) . ' to ' . rb_day_text($r[1]); }, (array) $v));
    case 'skips': case 'daysOff.dates':
      return implode(', ', array_map('rb_day_text', (array) $v));
    case 'weekly': return '$' . $v . ' a week';
  }
  return is_array($v) ? implode(', ', array_map('strval', $v)) : (string) $v;
}
// The reading as lines: array(label, before, after) for each field.
function rb_rows($records) {
  return array_map(function ($r) { return array(rb_label($r['path']), rb_say($r['path'], $r['old']), rb_say($r['path'], $r['new'])); }, $records);
}
// The reading as the owner's pages show it: one row a field, its name, what the listing says and what the update gives;
// three columns on a wide screen, stacked on a phone (reading-rows in site.css), so nothing scrolls sideways.
function rb_rows_html($records) {
  $h = function ($v) { return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8'); };
  $o = '<dl class="reading-rows">';
  foreach (rb_rows($records) as $x) $o .= '<div class="rd-row"><dt>' . $h($x[0]) . '</dt><dd><span class="rd-k">On the listing</span>' . $h($x[1]) . '</dd><dd><span class="rd-k">From the update</span>' . $h($x[2]) . '</dd></div>';
  return $o . '</dl>';
}
function rb_has_dates($records) { foreach ($records as $r) if (in_array($r['path'], array('register.dates', 'dates'), true)) return true; return false; }
// Why a reading waits for the owner, in a few words after "Waiting for you: ".
const RB_WHY = array('late' => 'the manager didn’t confirm it in %d days', 'claim' => 'confirmed, but the claim isn’t at the program’s own domain',
  'unplaced' => 'part of it is something the listing has no field for', 'held' => 'the queue run held it', 'checks' => 'part of the reading didn’t pass the site’s checks',
  'contact' => 'it changes the website, phone or email', 'changed' => 'the listing changed after it was read', 'nokey' => 'it couldn’t be sent to GitHub from here',
  'off' => 'reading updates back to managers is switched off', 'gate' => 'its pull request was closed without a merge', 'noclaim' => 'nobody holds the claim now',
  'answering' => 'the manager’s answer didn’t finish going through',
  // a manager's own fields that wait for the owner (step M2: listing_more in the API)
  'words' => 'the site’s text rules caught a word in it', 'adds' => 'it adds weekend classes to a listing that had none',
  'link' => 'the site couldn’t open the sign-up link to check it');
// A day, and a clock time, in Philadelphia.
function rb_ny($t, $fmt) { $d = new DateTime('@' . (int) $t); $d->setTimezone(new DateTimeZone('America/New_York')); return $d->format($fmt); }
// When the queue run next reads the queue: the next of its times (Philadelphia, "14:35") after $now.
function rb_next_run($times, $now) {
  $tz = new DateTimeZone('America/New_York'); $best = 0;
  foreach (is_array($times) && $times ? $times : array('14:35') as $hm) {
    if (!preg_match('/^([01]\d|2[0-3]):([0-5]\d)$/', (string) $hm, $m)) continue;
    $d = new DateTime('@' . (int) $now); $d->setTimezone($tz); $d->setTime((int) $m[1], (int) $m[2]);
    if ($d->getTimestamp() <= $now) $d->modify('+1 day');
    if (!$best || $d->getTimestamp() < $best) $best = $d->getTimestamp();
  }
  if (!$best) return '';
  $today = rb_ny($now, 'Y-m-d') === rb_ny($best, 'Y-m-d');
  return ($today ? 'today' : 'tomorrow') . ' at ' . rb_ny($best, 'g:i a');
}
// Where one update stands, in one line. $e: the edit (status, created, decided, pushed); $r: its reading or null
// (state, why, pr, states as JSON, by); $q: its queue item or null (state, outcome); $who: 'team' (the owner's pages)
// or 'manager' (their own listing tools, which say the same in their words); $o: 'days' (readBackDays), 'runs' (the
// queue run's times), 'now'.
function rb_state_line($e, $r, $q, $who, $o) {
  $now = isset($o['now']) ? (int) $o['now'] : time(); $team = $who === 'team';
  $since = function ($st) use ($r) { $s = $r ? json_decode((string) $r['states'], true) : null; return is_array($s) && isset($s[$st]) ? rb_ny((int) $s[$st], 'M j') : ''; };
  $wait = (int) (isset($o['wait']) ? $o['wait'] : 1200);
  if ($r) {
    $st = (string) $r['state']; $why = (string) $r['why'];
    if ($st === 'live') return 'Live since ' . $since('live');
    if ($st === 'applied') { $s = json_decode((string) $r['states'], true); $at = is_array($s) && isset($s['applied']) ? (int) $s['applied'] : 0;
      return $at > $now - $wait ? ($team ? 'Applied, publishing now (live in about ten minutes)' : 'Approved, going on the listing now') : 'Live since ' . $since('applied'); }
    if ($st === 'declined') return $team ? 'Declined on ' . $since('declined') : 'Not made';
    if ($st === 'fixed') return $team ? 'The manager said “Not quite” on ' . $since('fixed') . ' and can send it again' : 'You said “Not quite”: send it again with the fix';
    if ($why !== '') {
      if (!$team) return $st === 'confirmed' ? 'Confirmed: a person checks it next' : 'A person checks it next';
      return 'Waiting for you: ' . sprintf(isset(RB_WHY[$why]) ? RB_WHY[$why] : 'it needs a look', (int) (isset($o['days']) ? $o['days'] : 3));
    }
    if ($st === 'confirmed') return $team ? 'Confirmed, publishing at the next hourly merge' . ((int) $r['pr'] > 0 ? ' (#' . (int) $r['pr'] . ')' : '') : 'Confirmed: on the listing within the hour';
    return $team ? 'Read, waiting for the manager to confirm (since ' . $since('waiting') . ')' : 'Read: check it and confirm (since ' . $since('waiting') . ')';
  }
  $status = (string) $e['status'];
  if ($status === 'done') return ($team ? 'Done' : 'Published') . ((int) $e['decided'] > 0 ? ' on ' . rb_ny((int) $e['decided'], 'M j') : '');
  if ($status === 'declined') return $team ? 'Declined' . ((int) $e['decided'] > 0 ? ' on ' . rb_ny((int) $e['decided'], 'M j') : '') : 'Not made';
  if ($q && (string) $q['state'] === 'held') return $team ? 'Waiting for you: ' . (isset($q['reason']) && $q['reason'] === 'pr-closed' ? RB_WHY['gate'] : (isset($q['reason']) && $q['reason'] === 'unplaced' ? RB_WHY['unplaced'] : RB_WHY['held'])) : 'A person checks it next';
  if ($status === 'pr') return $team ? 'Publishing at the next hourly merge' : 'Going on the listing within the hour';
  if ($status === 'sending') return 'Sending';
  if ($q && (string) $q['state'] === 'waiting') return $team ? 'In a run’s pull request, waiting for its merge' : 'Going on the listing soon';
  $next = rb_next_run(isset($o['runs']) ? $o['runs'] : array(), $now);
  return ($team ? 'Waiting for the queue run' : 'Waiting to be read') . ($next !== '' ? ' (next ' . $next . ')' : '');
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

// The API's own functions read the database through db(): here, the same file by the admin pages' way in.
function db() { return edit_db(); }
const HIT_KINDS = array('view', 'site', 'signup', 'email', 'plan', 'ask', 'request');
const SPACE_DAYS = 30;
const UNPAID_DAYS = 7;
const REQUEST_KINDS = array('pickup', 'spot', 'space');
const SPOT_KINDS = array('spot', 'space');
function now(): int { return time(); }
function today_ny(): string { return (new DateTime('now', new DateTimeZone('America/New_York')))->format('Y-m-d'); }
function q(string $sql, array $args = array()): PDOStatement { $st = db()->prepare($sql); $st->execute($args); return $st; }
function row(string $sql, array $args = array()) { $r = q($sql, $args)->fetch(); return $r === false ? null : $r; }
function val(string $sql, array $args = array()) { $v = q($sql, $args)->fetchColumn(); return $v === false ? null : $v; }
function listings(): array {
  global $CFG;
  return isset($CFG['listings']) && is_array($CFG['listings']) ? $CFG['listings'] : array();
}
function school_names(): array {
  static $s = null;
  if ($s !== null) return $s;
  $s = array();
  $list = json_decode((string) @file_get_contents($_SERVER['DOCUMENT_ROOT'] . '/data/schools.json'), true);
  if (is_array($list)) foreach ($list as $x) { if (is_array($x) && isset($x['id']) && is_string($x['id'])) $s[$x['id']] = isset($x['shortName']) && is_string($x['shortName']) ? $x['shortName'] : $x['id']; }
  return $s;
}
function stats_of(string $key): array {
  $tz = new DateTimeZone('America/New_York');
  $day = function (int $back) use ($tz): string { return (new DateTime('-' . $back . ' days', $tz))->format('Y-m-d'); };
  $from = $day(29); $before = $day(59);
  $now = array(); $prev = array(); $views = array();
  foreach (HIT_KINDS as $k) { $now[$k] = 0; $prev[$k] = 0; }
  for ($i = 29; $i >= 0; $i--) $views[$day($i)] = 0;
  foreach (q('SELECT k, day, n FROM hits WHERE listing = ? AND day >= ?', array($key, $before)) as $r) {
    if (!isset($now[$r['k']])) continue;
    if ($r['day'] >= $from) { $now[$r['k']] += (int) $r['n']; if ($r['k'] === 'view' && isset($views[$r['day']])) $views[$r['day']] = (int) $r['n']; }
    else $prev[$r['k']] += (int) $r['n'];
  }
  $since = (string) val('SELECT MIN(day) FROM hits');   // the day counting began, for every listing alike
  return array('now' => $now, 'prev' => $prev, 'views' => array_values($views), 'from' => $from, 'since' => $since, 'full' => $since !== '' && $since <= $before);
}
function premium_mode(): string {
  global $CFG;
  $m = isset($CFG['premium']) ? (string) $CFG['premium'] : 'off';
  return in_array($m, array('preview', 'on'), true) ? $m : 'off';
}
function is_premium(string $key): bool {
  global $CFG;
  if (premium_mode() === 'off') return false;
  if (!empty($CFG['premiumAlways']) && in_array($key, (array) $CFG['premiumAlways'], true)) return true;   // the owner's test listing: premium without a payment
  // A row that is cancelled stops at the end of what was paid for; a renewal that failed, UNPAID_DAYS after it failed.
  return (bool) val('SELECT 1 FROM premium WHERE listing = ? AND (ends = 0 OR ends > ?) AND (unpaid = 0 OR unpaid > ?)', array($key, now(), now() - UNPAID_DAYS * 86400));
}
function stats_more(string $key): array {
  $tz = new DateTimeZone('America/New_York');
  $months = array();
  for ($i = 11; $i >= 0; $i--) { $m = (new DateTime('first day of -' . $i . ' months', $tz))->format('Y-m'); $months[$m] = array('m' => $m); foreach (HIT_KINDS as $k) $months[$m][$k] = 0; }
  $first = array_keys($months)[0];
  foreach (q('SELECT substr(day, 1, 7) AS m, k, SUM(n) AS n FROM hits WHERE listing = ? AND day >= ? GROUP BY 1, 2', array($key, $first . '-01')) as $r) {
    if (isset($months[$r['m']]) && isset($months[$r['m']][$r['k']])) $months[$r['m']][$r['k']] = (int) $r['n'];
  }
  $months = array_values(array_filter($months, function ($m) { foreach (HIT_KINDS as $k) if ($m[$k]) return true; return false; }));
  $names = school_names(); $schools = array();
  foreach (q('SELECT school, SUM(n) AS n FROM hits_school WHERE listing = ? AND month >= ? GROUP BY school ORDER BY n DESC, school LIMIT 8', array($key, (new DateTime('first day of -2 months', $tz))->format('Y-m'))) as $r) {
    if (isset($names[$r['school']])) $schools[] = array('name' => $names[$r['school']], 'n' => (int) $r['n']);
  }
  return array('months' => $months, 'schools' => $schools,
    'follows' => (int) val('SELECT COUNT(*) FROM follows WHERE k = ? AND live = 1', array($key)),
    'favs' => (int) val('SELECT COUNT(*) FROM favs WHERE k = ?', array($key)));
}
function space_of(string $key): ?array {
  $s = row("SELECT s.state, s.updated FROM space s WHERE s.listing = ? AND s.updated > ? AND EXISTS (SELECT 1 FROM claims c WHERE c.listing = s.listing AND c.status = 'ok')", array($key, now() - SPACE_DAYS * 86400));
  return $s ? array('s' => $s['state'], 't' => (int) $s['updated']) : null;
}
function request_on(string $kind = ''): bool {
  global $CFG;
  $want = isset($GLOBALS['PAS_ASKS']) && is_array($GLOBALS['PAS_ASKS']) ? $GLOBALS['PAS_ASKS'] : (isset($CFG['requests']) && is_array($CFG['requests']) ? $CFG['requests'] : array());   // the tests can choose the kinds for one request
  $on = array_values(array_intersect(REQUEST_KINDS, $want));
  return $kind === '' ? count($on) > 0 : in_array($kind, $on, true);
}
function request_serves(string $key, string $school, array $over = array()): string {
  if (isset($over[$key]) && is_array($over[$key]) && isset($over[$key][$school])) return (string) $over[$key][$school];
  $l = listings();
  return isset($l[$key]['f']['schools'][$school]) ? (string) $l[$key]['f']['schools'][$school] : '';
}
function request_answer_of(string $key, string $kind, string $school): ?array {
  $a = row('SELECT answer, day FROM request_answers WHERE listing = ? AND kind = ? AND school = ?', array($key, $kind, $school));
  return $a ? array('a' => (string) $a['answer'], 'day' => (string) $a['day']) : null;
}
function requests_for_listing(string $key): array {
  $names = school_names(); $rows = array();
  foreach (q("SELECT kind, school, days FROM requests WHERE listing = ? AND state = 'open'", array($key)) as $r) {
    if (!request_on((string) $r['kind']) || in_array($r['kind'], SPOT_KINDS, true)) continue;
    $id = $r['kind'] . '|' . $r['school'];
    if (!isset($rows[$id])) $rows[$id] = array('kind' => (string) $r['kind'], 'school' => (string) $r['school'], 'n' => 0);
    $rows[$id]['n']++;
  }
  foreach (q('SELECT kind, school FROM request_answers WHERE listing = ?', array($key)) as $a) {   // a school answered, with nobody waiting now
    $id = $a['kind'] . '|' . $a['school'];
    if (!isset($rows[$id]) && request_on((string) $a['kind'])) $rows[$id] = array('kind' => (string) $a['kind'], 'school' => (string) $a['school'], 'n' => 0);
  }
  $out = array();
  foreach ($rows as $x) {
    if (request_serves($key, $x['school']) === 'pickup' || request_serves($key, $x['school']) === 'onsite') continue;   // answered by the listing itself
    $x['sn'] = isset($names[$x['school']]) ? $names[$x['school']] : $x['school'];
    $x['answer'] = request_answer_of($key, $x['kind'], $x['school']);
    $out[] = $x;
  }
  usort($out, function ($a, $b) { return $b['n'] <=> $a['n'] ?: strcasecmp($a['sn'], $b['sn']); });
  return $out;
}
function spots_on(): bool { return request_on('spot') || request_on('space'); }
function spots_waiting(string $key): array {
  $out = array('spot' => 0, 'space' => 0, 'n' => 0); $homes = array();
  if (!spots_on()) return $out;
  foreach (q("SELECT home, kind FROM requests WHERE listing = ? AND state = 'open' AND kind IN ('spot', 'space')", array($key)) as $r) {
    if (!request_on((string) $r['kind'])) continue;
    $out[(string) $r['kind']]++; $homes[(int) $r['home']] = true;
  }
  $out['n'] = count($homes);
  return $out;
}
function events_on(): bool { global $CFG; if (isset($GLOBALS['PAS_EVENTS'])) return (bool) $GLOBALS['PAS_EVENTS']; return !empty($CFG['eventsOn']); }   // the tests can turn it off for one request
function events_rules(): array { global $CFG; return (isset($CFG['eventsRules']) && is_array($CFG['eventsRules']) ? $CFG['eventsRules'] : array()) + array('free' => 1, 'max' => 10, 'daysAhead' => 120); }
function events_limit(string $key): int {
  global $CFG;
  $r = events_rules();
  if (!val("SELECT 1 FROM claims WHERE listing = ? AND status = 'ok'", array($key))) return 0;
  if (is_premium($key) && ((!empty($CFG['premiumAlways']) && in_array($key, (array) $CFG['premiumAlways'], true)) || val('SELECT 1 FROM premium WHERE listing = ? AND events = 1', array($key)))) return (int) $r['max'];
  return (int) $r['free'];
}
function events_used(string $key): int {
  $n = 0; $today = today_ny();
  foreach (q("SELECT entry FROM events WHERE listing = ? AND state IN ('sent', 'held', 'ready', 'live', 'test')", array($key))->fetchAll() as $r) { $e = ev_open($r['entry']); if ($e && (string) ($e['date'] ?? '') >= $today && ($e['status'] ?? '') === 'live') $n++; }
  return $n;
}
function event_built(string $id): ?array { global $CFG; return isset($CFG['events'][$id]) && is_array($CFG['events'][$id]) ? $CFG['events'][$id] : null; }   // an event as the site's pages have it now
function event_state_words(array $r, int $now): array {
  $e = ev_entry(ev_open($r['entry']) ?: array()); $live = ev_open($r['live']); $st = (string) $r['state'];
  $gone = $e['status'] === 'cancelled';
  if ($st === 'off') return $r['hold'] !== '' ? array('declined', 'Not posted: ' . event_rule_words((string) $r['hold'])) : array('declined', 'Taken back');
  if ($gone) return array('declined', 'Cancelled' . ($live ? ', and marked that way on the site' : ''));
  if ($st === 'test') return array('ok', 'Checked. This is a test listing, so it stops here and isn’t published.');
  $was = $live ? 'Live, with its earlier words. Your new words: ' : '';
  if ($st === 'held') return array('pending', $was . ($was === '' ? 'Held: ' : 'held. ') . event_hold_words((string) $r['hold']) . ($r['hold'] === '' || $r['hold'] === 'other' ? '' : ' A person looks at it next.'));
  if ($st === 'sent') {
    if ((string) $r['say'] === 'ok') return array('pending', $was . ($was === '' ? 'Checked' : 'checked') . '. It goes live once a person has looked at it.');
    return array('pending', $was . ($was === '' ? 'Being checked: ' : 'being checked, ') . event_live_by((int) $r['changed'], $now));
  }
  if ($st === 'ready') return event_built((string) $r['id']) ? array('ok', 'Live') : array('pending', 'Passed: it goes live within a couple of hours');
  if (!event_built((string) $r['id'])) return array('ok', 'Going live now: the site is being rebuilt');
  $n = ev_next($r);
  if ($r['hold'] !== '' && $r['say'] === 'no') return array('ok', 'Live, with its earlier words. The new ones weren’t posted: ' . event_rule_words((string) $r['hold']));
  return array('ok', $n && $live && !ev_same($n, $live) ? 'Live, and your change shows on it now' : 'Live');
}
// Why an event isn't posted, in the owner's words (event_state_words() asks; on a manager's page it is a kinder sentence).
function event_rule_words($rule) { return isset(CONTENT_RULES[$rule]) ? CONTENT_RULES[$rule] : 'It was declined.'; }
edit_open(array('listings'));
$decide = edit_can('decide');
$seesDid = $decide || edit_can('publish');
function le($v) { return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8'); }
function ln($n) { return $n ? number_format($n) : '<span class="nil">0</span>'; }
function lplural($n, $one, $many) { return number_format($n) . ' ' . ($n === 1 ? $one : $many); }
$db = edit_db();
$CFG['listings'] = array(); foreach ($LIST as $k => $x) $CFG['listings'][$k] = array('f' => array('schools' => $x['sc']));   // what request_serves() reads
$opts = array('list' => $LIST, 'premium' => $PREMIUM_ON, 'always' => $CFG['premiumAlways'], 'asks' => request_on('pickup'), 'spots' => array_values(array_filter(SPOT_KINDS, 'request_on')));
$hoodNames = function (array $x) use ($HOODS) { return implode(', ', array_map(function ($h) use ($HOODS) { return isset($HOODS[$h]) ? $HOODS[$h] : $h; }, $x['h'])); };
$kindNames = function (array $x) use ($KINDS) { return implode(', ', array_map(function ($k) use ($KINDS) { return $KINDS[$k]; }, $x['k'])); };
$REL = array('onsite' => 'runs at', 'pickup' => 'picks up from', 'nearby' => 'near, no pickup:');
$said = isset($_GET['said']) && is_string($_GET['said']) ? mb_substr($_GET['said'], 0, 600) : '';

// ----- one listing -----
$key = isset($_GET['l']) && is_string($_GET['l']) ? $_GET['l'] : '';
$one = $key !== '' && isset($LIST[$key]) ? $LIST[$key] : null;
if ($key !== '' && !$one) http_response_code(404);
if ($one) {
  $all = lst_state($db, $opts, $key, $decide);
  $s = isset($all[$key]) ? $all[$key] : lst_none();
  $csrf = $decide ? hash_hmac('sha256', 'claims-form', edit_key()) : '';   // the claims page's own, so its forms work from here
  // A part of the page the database can't answer yet (a table from a later version) is left empty, never an error.
  $try = function ($fn, $none) { try { return $fn(); } catch (Throwable $e) { return $none; } };
  $gone = lst_rows($db, "SELECT c.id, c.status, c.decided, c.created FROM claims c WHERE c.listing = ? AND c.status = 'declined' ORDER BY c.id DESC", array($key));
  $signed = lst_rows($db, "SELECT a.plan, a.created FROM premium_asks a JOIN claims c ON c.id = a.claim_id WHERE a.listing = ? AND c.status = 'ok' ORDER BY a.created DESC LIMIT 1", array($key));
  $heldPay = !$decide ? array() : lst_rows($db, "SELECT created FROM stripe_events WHERE listing = ? AND state = 'held' ORDER BY created DESC", array($key));
  $space = $try(function () use ($key) { return space_of($key); }, null);
  $spaceWas = lst_rows($db, 'SELECT state, updated FROM space WHERE listing = ?', array($key));
  $asks = $key[0] === 'p' && request_on('pickup') ? $try(function () use ($key) { return requests_for_listing($key); }, array()) : array();
  $waits = $try(function () use ($key) { return spots_waiting($key); }, array('spot' => 0, 'space' => 0, 'n' => 0));   // to hear about space (step C3), at a camp too
  $stats = $try(function () use ($key) { return stats_of($key); }, null);
  $more = $s['premium'] ? $try(function () use ($key) { return stats_more($key); }, null) : null;
  // Words, offer, pin, links, photos and logo, on the listing and waiting. What a manager wrote is read only with Decide.
  $today = today_ny();
  $texts = lst_rows($db, 'SELECT e.id, e.kind, e.status, e.until, e.created' . ($decide ? ', e.body' : '') . " FROM extras e JOIN claims c ON c.id = e.claim_id AND c.status = 'ok' WHERE e.listing = ? AND e.status IN ('new', 'ok') ORDER BY e.id DESC", array($key));
  $texts = array_values(array_filter($texts, function ($x) use ($today) { return $x['status'] === 'new' || $x['kind'] !== 'offer' || $x['until'] >= $today; }));
  $photos = lst_rows($db, 'SELECT p.id, p.kind, p.status, p.created' . ($decide ? ', p.alt' : '') . " FROM photos p JOIN claims c ON c.id = p.claim_id AND c.status = 'ok' WHERE p.listing = ? AND p.status IN ('new', 'ok') ORDER BY p.id DESC", array($key));
  $TEXT = array('words' => 'In their own words', 'offer' => 'Offer or event line', 'pin' => 'Kids’ Playground pin', 'social' => 'Social links', 'posts' => 'Instagram posts', 'sponsor' => 'Sponsored tile line');
  $textBody = function (array $x) {
    if (in_array($x['kind'], array('words', 'offer', 'sponsor'), true)) return (string) $x['body'];
    $v = json_decode((string) $x['body'], true);
    if (!is_array($v)) return (string) $x['body'];
    return $x['kind'] === 'pin' ? 'Name: ' . (isset($v['n']) ? $v['n'] : '') : implode("\n", array_filter(array_values($v), 'is_string'));
  };
  // Its events (step B1): each with where it stands. One waiting says why, in the owner's words, as Updates to approve does.
  $events = array(); $sources = array(); $found = 0; $limit = 0;
  if ($EVENTS_ON) {
    $mode = ''; foreach (lst_rows($db, "SELECT v FROM meta WHERE k = 'ap_mode'") as $m) $mode = (string) $m['v'];
    $since = (new DateTime('-60 days', new DateTimeZone('America/New_York')))->format('Y-m-d');
    foreach (lst_rows($db, 'SELECT * FROM events WHERE listing = ? ORDER BY created DESC LIMIT 80', array($key)) as $r) {
      if ($r['state'] === 'found') { $found++; continue; }
      $e = ev_open($r['entry']); if (!$e) continue;
      $e = ev_entry($e); if ($e['date'] < $since) continue;
      if (ev_past($e, $today)) $say = 'Over';
      elseif (in_array($r['state'], array('sent', 'held'), true)) $say = ($r['live'] !== '' ? 'Live, with its earlier words. The new ones wait: ' : 'Waiting: ') . ev_why($r, CONTENT_RULES, $mode);
      else { list(, $say) = event_state_words($r, time()); $say = str_replace('your change', 'its manager’s change', $say); }
      // Its title is its manager's words. One turned down for naming a child or a person shows to nobody. Without Decide,
      // only a title families can read now shows, as the site has it: an event that isn't on the site, or new words that
      // wait on one that is, never do. With no title an event is its kind, its day and where it stands, and has no link.
      $b = event_built((string) $r['id']);
      $named = $r['state'] === 'off' && $r['hold'] === 'child-named';
      $title = $named ? '' : ($decide ? $e['title'] : ($b ? $b['t'] : ''));
      $events[] = array('title' => $title, 'kind' => ev_kind($b && !$decide ? array('kind' => $b['k']) : $e), 'when' => $title !== '' ? ev_when($e) : ev_day($e['date']), 'date' => $e['date'], 'say' => $say, 'url' => $b && $title !== '' ? '../../bulletin/' . $b['s'] . '/' : '');
    }
    usort($events, function ($a, $b) use ($today) { $pa = $a['date'] < $today; $pb = $b['date'] < $today; return $pa <=> $pb ?: ($pa ? strcmp($b['date'], $a['date']) : strcmp($a['date'], $b['date'])); });
    $limit = (int) $try(function () use ($key) { return events_limit($key); }, 0);
    $used = (int) $try(function () use ($key) { return events_used($key); }, 0);
    if ($EVENTS_IMPORT) $sources = lst_rows($db, "SELECT s.kind, s.url, s.ok, s.read FROM event_sources s JOIN claims c ON c.id = s.claim_id AND c.status = 'ok' WHERE s.listing = ? ORDER BY s.kind", array($key));
  }
  // What its managers sent, with where each stands, in the words Updates to approve uses.
  $edits = array();
  foreach (lst_rows($db, 'SELECT e.*' . ($decide ? ', u.first, u.last, u.email' : '') . ' FROM edits e JOIN claims c ON c.id = e.claim_id JOIN users u ON u.id = c.user_id WHERE e.listing = ? ORDER BY e.id DESC LIMIT 20', array($key)) as $e) {
    $rd = lst_rows($db, 'SELECT * FROM edit_readings WHERE edit_id = ?', array((int) $e['id']));
    $qi = lst_rows($db, 'SELECT state, outcome, reason FROM queue_items WHERE id = ?', array('e' . $e['id']));
    $e['say'] = rb_state_line($e, $rd ? $rd[0] : null, $qi ? $qi[0] : null, 'team', $RB);
    $edits[] = $e;
  }
  // Reviews: the ones on the site are the build's count; here, the ones not on it yet and why. Never a review's words.
  // What the team did about it (step A4), newest first, with who: the last ten.
  list($did, $didN) = $seesDid ? did_rows($db, array('about' => $key), 10) : array(array(), 0);
  $didWho = $did ? did_names($db, array_column($did, 'who')) : array();
  $reviews = lst_rows($db, "SELECT status, hold, created FROM reviews WHERE listing = ? AND status IN ('new', 'held') ORDER BY created DESC", array($key));
}

// ----- the table -----
if (!$one) {
  $f = lst_filters($_GET, $KINDS, $HOODS, $SCHOOLS);
  $state = lst_state($db, $opts, '', $decide);
  $rows = array(); $claimedAll = 0; $shown = 0;
  foreach ($LIST as $k => $x) {
    if (!empty($x['t'])) continue;   // the owner's hidden test listings: a page of their own, never in the table or the download
    $s = isset($state[$k]) ? $state[$k] : lst_none();
    $shown++; if ($s['claim'] === 'ok') $claimedAll++;
    if (lst_pass($x, $s, $f)) $rows[$k] = array($x, $s);
  }
  uasort($rows, function ($a, $b) { return strcasecmp($a[0]['n'], $b[0]['n']); });   // A to Z, whatever anyone pays
  $q = array_filter($f, 'strlen');
  if (isset($_GET['download'])) {
    if ($decide) edit_did('listings_file', '', array('n' => lplural(count($rows), 'listing', 'listings')));
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="listings-' . today_ny() . '.csv"');
    header('X-Content-Type-Options: nosniff');
    $head = array('Listing', 'Kind', 'Neighborhoods', 'Runs at', 'Picks up from', 'Claimed', 'Claimed since', 'How', 'Claims waiting', 'Premium', 'Premium since', 'How premium is paid for', 'Manager last active', 'What they did', 'Photos', 'Logo', 'Own words', 'Offer until', 'Space', 'Space said on', 'Families asking', 'Last checked', 'Page');
    if ($decide) array_push($head, 'Managers', 'Their addresses');
    echo "\xEF\xBB\xBF" . lst_csv($head);
    $at = function ($x, $rel) use ($SCHOOLS) { $o = array(); foreach ($x['sc'] as $sid => $r) if ($r === $rel) $o[] = isset($SCHOOLS[$sid]) ? $SCHOOLS[$sid] : $sid; return implode('; ', $o); };
    foreach ($rows as $k => $r) {
      list($x, $s) = $r; $p = $s['premium'];
      $line = array($x['n'], str_replace(', ', '; ', $kindNames($x)), str_replace(', ', '; ', $hoodNames($x)), $at($x, 'onsite'), $at($x, 'pickup'),
        $s['claim'] === 'ok' ? 'yes' : 'no', $s['claim'] === 'ok' ? lst_iso($s['since']) : '', $s['claim'] === 'ok' ? $s['how'] : '', $s['waiting'] ? (string) $s['waiting'] : '', $p ? 'yes' : 'no', $p ? lst_iso($p['since']) : '', $p ? lst_paid($p) : '',
        $s['did'] ? lst_iso($s['did'][0]) : '', $s['did'] ? MGR_DID[$s['did'][1]] : '', (string) $s['photos'], $s['logo'] ? 'yes' : 'no', $s['words'] ? 'yes' : 'no', $s['offer'],
        $s['space'] ? (isset(LST_SPACE[$s['space'][0]]) ? LST_SPACE[$s['space'][0]] : $s['space'][0]) : '', $s['space'] ? lst_iso($s['space'][1]) : '', (string) ($s['asks'] + $s['spots']), $x['v'], $SITE_URL . '/' . $x['u']);
      if ($decide) array_push($line, implode('; ', array_column($s['people'], 'name')), implode('; ', array_column($s['people'], 'email')));
      echo lst_csv($line);
    }
    exit;
  }
  $PER = 25; $pages = max(1, (int) ceil(count($rows) / $PER));
  $at = isset($_GET['page']) && is_string($_GET['page']) && ctype_digit($_GET['page']) ? min($pages, max(1, (int) $_GET['page'])) : 1;
  $view = array_slice($rows, ($at - 1) * $PER, $PER, true);
  $to = function (array $more = array()) use ($q) { $s = http_build_query($q + $more); return './' . ($s !== '' ? '?' . $s : ''); };
  // The filters in a sentence, so the count above the table says what it counts.
  $words = array();
  if ($f['q'] !== '') $words[] = 'with “' . $f['q'] . '” in the name';
  if ($f['claimed'] !== '') $words[] = array('yes' => 'claimed', 'no' => 'not claimed', 'waiting' => 'with a claim waiting')[$f['claimed']];
  if ($f['premium'] !== '') $words[] = $f['premium'] === 'yes' ? 'premium' : 'not premium';
  if ($f['kind'] !== '') $words[] = 'under ' . $KINDS[$f['kind']];
  if ($f['hood'] !== '') $words[] = $f['hood'] === 'none' ? 'with no neighborhood listed' : 'in ' . $HOODS[$f['hood']];
  if ($f['school'] !== '') $words[] = 'on ' . $SCHOOLS[$f['school']] . '’s page';
  $pager = function () use ($at, $pages, $to, $PER, $rows) {
    if ($pages < 2) return '';
    $h = '<nav class="pager" aria-label="Listings, by page"><p class="hint">Listings ' . (($at - 1) * $PER + 1) . ' to ' . min($at * $PER, count($rows)) . ' of ' . count($rows) . ', A to Z.</p><p class="pager-links">';
    if ($at > 1) $h .= '<a class="btn" href="' . le($to(array('page' => $at - 1))) . '#listings" rel="prev">Back</a> ';
    $last = 0;
    for ($p = 1; $p <= $pages; $p++) {
      if ($p !== 1 && $p !== $pages && abs($p - $at) > 2) continue;
      if ($last && $p > $last + 1) $h .= '<span class="pager-gap" aria-hidden="true">…</span> ';
      $h .= $p === $at ? '<span class="pager-at" aria-current="page">' . $p . '</span> ' : '<a href="' . le($to(array('page' => $p))) . '#listings">' . $p . '</a> ';
      $last = $p;
    }
    if ($at < $pages) $h .= '<a class="btn" href="' . le($to(array('page' => $at + 1))) . '#listings" rel="next">Next</a>';
    return $h . '</p></nav>';
  };
}
$pick = function ($name, $label, array $options, $now, $any) {
  $h = '<label for="lst-' . $name . '">' . $label . '</label><select id="lst-' . $name . '" name="' . $name . '"><option value="">' . $any . '</option>';
  foreach ($options as $v => $t) $h .= '<option value="' . le($v) . '"' . ((string) $v === $now ? ' selected' : '') . '>' . le($t) . '</option>';
  return '<div>' . $h . '</select></div>';
};
// A form that posts to the claims page, which decides and comes back here with what it said.
$form = function ($buttons, $extra = '', $cls = 'actions') use (&$csrf, $key) { return '<form method="post" action="../claims/" class="' . $cls . '"><input type="hidden" name="csrf" value="' . le($csrf) . '"><input type="hidden" name="back" value="' . le($key) . '">' . $extra . $buttons . '</form>'; };
$btn = function ($do, $label, $cls = 'btn') { return '<button class="' . $cls . '" type="submit" name="do" value="' . $do . '">' . $label . '</button>'; };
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
<title>Staging: Listings | Philly After School</title>
<meta name="description" content="Every program and camp, who has claimed theirs, and one page for each.">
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
  <details class="adm-menu"><summary>Menu</summary><nav aria-label="Admin pages"><?php echo admin_side('edit/listings/', '../'); ?></nav></details>
  <nav class="adm-acct" aria-label="The site and your account"><a href="../../">View the site</a><a href="../../profile/">My Profile</a><a href="../?out=1">Sign out</a></nav>
</header>
<div class="adm-frame">
  <nav class="adm-side" aria-label="Admin pages"><?php echo admin_side('edit/listings/', '../'); ?></nav>
  <main class="adm-main" id="adm-page" tabindex="-1">
    <div class="adm-head">
    <h1><?php echo $one ? le($one['n']) : 'Listings'; ?></h1>
    <p class="lede"><?php if ($one) { ?><?php echo le($kindNames($one)); ?><?php if ($one['h']) echo ' · ' . le($hoodNames($one)); ?><?php if (!empty($one['t'])) echo ' · a test listing, hidden from the rest of the site'; ?><?php } else { ?>Every program and camp on the site: who has claimed theirs, what each one has, and how many families are asking. Tap a name for everything about it.<?php } ?></p>
    </div>
<?php if (edit_signed_in()) { $pasTeam = array(); foreach (edit_pages() as $pasP) $pasTeam[] = $pasP[0]; if ($pasTeam) echo '<script>try{localStorage.removeItem("pas-admin");localStorage.setItem("pas-team",' . json_encode(implode(',', $pasTeam)) . ')}catch(e){}</script>'; } ?>
<div class="prose stats claims-page" data-listings-page>
<?php if ($said !== '') { ?><p class="flag" role="status"><?php echo le($said); ?></p><?php } ?>
<?php if ($one) { ?>
  <p class="lst-go"><a class="btn" href="<?php echo le('../../' . $one['u']); ?>">See it on the site</a> <?php if ($one['g'] !== '') { ?><a class="btn" href="<?php echo le($one['g']); ?>" target="_blank" rel="noopener">Open on GitHub</a> <?php } ?><a href="./">All listings</a></p>
  <p class="hint"><?php echo $one['v'] !== '' ? 'Its facts were last checked ' . le(lst_iso_day($one['v'])) . '.' : 'No day on it for when its facts were last checked.'; ?><?php if (!empty($one['np'])) { ?> Not posted yet: <?php echo le(implode(', ', $one['np'])); ?>.<?php } ?></p>

  <section id="claim">
    <h2>Claim</h2>
    <?php if ($s['claim'] === 'ok') { ?>
    <p><b>Claimed since <?php echo le(lst_day($s['since'])); ?></b>, <?php echo le($s['how']); ?>. <?php echo $s['did'] ? 'A manager last did something ' . le(lst_day($s['did'][0])) . ': ' . le(MGR_DID[$s['did'][1]]) . '.' : 'Nobody who runs it has done anything with it since.'; ?></p>
    <?php if ($decide) foreach ($s['people'] as $p) { ?><div class="panel lst-who">
      <p><b><?php echo le($p['name']); ?></b> &lt;<?php echo le($p['email']); ?>&gt;<br><span class="hint">Since <?php echo le(lst_day($p['since'])); ?>, <?php echo le($p['how']); ?>.</span></p>
      <details class="cl-away"><summary>Take the claim away</summary><?php echo $form('<select name="why" required aria-label="Why"><option value="">Why? It goes in the email</option><option value="addr">Their address isn’t at the program’s website</option><option value="said-no">The program said no</option><option value="no-reach">We couldn’t reach the program</option><option value="managed">The program already manages it</option><option value="other">Other: type it</option></select><input type="text" name="why_text" maxlength="300" placeholder="Your own words, if Other" aria-label="Your own words">' . $btn('claim_remove', 'Take the claim away'), '<input type="hidden" name="id" value="' . (int) $p['id'] . '">', 'actions decline-why'); ?></details>
    </div><?php } ?>
    <?php } else { ?><p><b>Nobody has claimed it.</b></p><?php } ?>
    <?php if ($s['waiting']) { ?><p><b><?php echo $s['waiting'] === 1 ? 'A claim is waiting for a yes.' : $s['waiting'] . ' claims are waiting for a yes.'; ?></b> <a href="../claims/">Open Claims</a></p><?php } ?>
    <?php if ($gone) { ?><p class="hint"><?php echo $gone[0]['decided'] ? lplural(count($gone), 'claim', 'claims') . ' declined or taken away, the last on ' . le(lst_day($gone[0]['decided'])) . '.' : ''; ?></p><?php } ?>
    <?php if ($decide) { ?><details class="lst-more"><summary>Give it to an account by hand</summary>
      <p class="hint">For someone you know runs it whose email address isn’t at its website. They need a free account on the site first, with their name on it. They’re emailed.</p>
      <?php echo $form($btn('claim_grant', 'Give them the listing', 'btn primary'), '<input type="hidden" name="listing" value="' . le($key) . '"><label for="lst-give">Their account’s email address</label><input id="lst-give" type="email" name="email" required autocomplete="off" maxlength="150">', 'actions lst-give'); ?>
    </details><?php } ?>
  </section>

  <?php if ($PREMIUM_ON) { ?><section id="premium">
    <h2>Premium</h2>
    <?php if ($s['premium']) { $p = $s['premium']; ?>
    <p><b>Premium since <?php echo le(lst_day($p['since'])); ?></b>, <?php echo le(lst_paid($p)); ?>.<?php if ($EVENTS_ON && $s['claim'] === 'ok') { ?> Events: <?php echo $limit > 1 ? 'up to ' . (int) $limit : 'one at a time'; ?>.<?php } ?></p>
    <?php if ($decide && !$p['always']) { $id = $s['people'] ? '<input type="hidden" name="id" value="' . (int) $s['people'][0]['id'] . '">' : '<input type="hidden" name="listing" value="' . le($key) . '">';
      echo $form(($EVENTS_ON && $s['people'] && $p['via'] !== 'free' ? ($p['events'] ? $btn('events_off', 'Events: back to one') : $btn('events_on', 'Events: up to ' . (int) events_rules()['max'])) . ' ' : '') . $btn('premium_off', 'Turn premium off'), $id); } ?>
    <p class="hint">Its tile on the Sponsored page is on <a href="../premium/">Premium listings</a>.</p>
    <?php } else { ?>
    <p>Not premium.<?php if ($signed) { ?> <b>Signed up for the <?php echo $signed[0]['plan'] === 'year' ? 'yearly' : 'monthly'; ?> plan <?php echo le(lst_day($signed[0]['created'])); ?></b>, and no payment has come in.<?php } ?></p>
    <?php if ($decide && $s['people']) echo $form($btn('premium_on', 'Make it premium'), '<input type="hidden" name="id" value="' . (int) $s['people'][0]['id'] . '">'); ?>
    <?php } ?>
    <?php if ($heldPay) { ?><p><b><?php echo count($heldPay) === 1 ? 'A payment through Stripe is held' : count($heldPay) . ' payments through Stripe are held'; ?></b> since <?php echo le(lst_day($heldPay[count($heldPay) - 1]['created'])); ?>. <a href="../needs/">Open Needs you</a></p><?php } ?>
  </section><?php } ?>

  <section id="space">
    <h2>Is there space?</h2>
    <p><?php if ($space) { ?><b><?php echo le(isset(LST_SPACE[$space['s']]) ? LST_SPACE[$space['s']] : $space['s']); ?></b>, said <?php echo le(lst_day($space['t'])); ?>. It stays up until <?php echo le(lst_day($space['t'] + SPACE_DAYS * 86400)); ?>.<?php } elseif ($spaceWas && $s['claim'] === 'ok') { ?>No answer now: the last one ran out <?php echo le(lst_day((int) $spaceWas[0]['updated'] + SPACE_DAYS * 86400)); ?>.<?php } else { ?>No answer.<?php } ?></p>
  </section>

  <?php if (($key[0] === 'p' && request_on('pickup')) || spots_on()) { ?><section id="asks">
    <h2>Families asking<?php if ($s['asks'] + $s['spots']) echo ' (' . number_format($s['asks'] + $s['spots']) . ')'; ?></h2>
    <?php if (spots_on()) { ?><p><?php if (!$waits['n']) { ?>No family is waiting to hear about space.<?php } else { ?><b>About space</b>: <?php echo implode(', ', array_filter(array($waits['spot'] ? lplural($waits['spot'], 'family', 'families') . ' to hear when a spot opens' : '', $waits['space'] ? lplural($waits['space'], 'family', 'families') . ' whether there’s any' : ''))); ?>. Never who.<?php } ?></p><?php } ?>
    <?php if ($key[0] === 'p' && request_on('pickup')) { ?><?php if (!$asks) { ?><p>No family is waiting on it about pickup.</p><?php } else { ?>
    <ul><?php foreach ($asks as $a) { ?><li><b><?php echo le($a['sn']); ?></b>: <?php echo $a['n'] ? lplural($a['n'], 'family', 'families') . ' waiting' : 'nobody waiting now'; ?><?php if ($a['answer']) { ?>. Answered <?php echo le(lst_iso_day($a['answer']['day'])); ?>: <?php echo $a['answer']['a'] === 'looking' ? 'looking into it' : 'not this year'; ?><?php } ?></li><?php } ?></ul>
    <p class="hint">How many households asked whether it picks up from their school. Never who.</p><?php } ?><?php } ?>
  </section><?php } ?>

  <section id="numbers">
    <h2>Its numbers</h2>
    <?php if (!$stats || $stats['since'] === '') { ?><p>Nothing counted yet.</p><?php } else { $HIT = array('view' => 'Page opened', 'signup' => 'Clicks to sign up', 'site' => 'Clicks to its website', 'plan' => 'Put on a family’s plan', 'email' => 'Asked for its emails', 'ask' => 'Questions sent') + (request_on('pickup') ? array('request' => 'Asked about pickup') : array()); ?>
    <div class="stat-scroll lst-nums"><table class="stat-table"><thead><tr><th scope="col"></th><th scope="col">Last 30 days</th><?php if ($stats['full']) { ?><th scope="col">The 30 before</th><?php } ?></tr></thead><tbody>
    <?php foreach ($HIT as $h => $label) { ?><tr><th scope="row"><?php echo $label; ?></th><td><?php echo ln($stats['now'][$h]); ?></td><?php if ($stats['full']) { ?><td><?php echo ln($stats['prev'][$h]); ?></td><?php } ?></tr><?php } ?>
    </tbody></table></div>
    <?php if ($more) { ?>
    <p><?php echo lplural($more['follows'], 'person follows', 'people follow'); ?> it, and <?php echo lplural($more['favs'], 'family has', 'families have'); ?> saved it as a favorite.</p>
    <?php if ($more['months']) { ?><h3>Month by month</h3>
    <div class="stat-scroll"><table class="stat-table"><thead><tr><th scope="col">Month</th><?php foreach ($HIT as $label) { ?><th scope="col"><?php echo $label; ?></th><?php } ?></tr></thead><tbody>
    <?php foreach (array_reverse($more['months']) as $m) { $d = DateTime::createFromFormat('!Y-m', $m['m']); ?><tr><th scope="row"><?php echo le($d ? $d->format('M Y') : $m['m']); ?></th><?php foreach ($HIT as $h => $label) { ?><td><?php echo ln($m[$h]); ?></td><?php } ?></tr><?php } ?>
    </tbody></table></div><?php } ?>
    <?php if ($more['schools']) { ?><p>Schools its visitors had saved, in the last three months: <?php echo le(implode(', ', array_map(function ($x) { return $x['name'] . ' (' . number_format($x['n']) . ')'; }, $more['schools']))); ?>.</p><?php } ?>
    <?php } ?>
    <p class="hint">Numbers only, nothing about who, and the same ones its manager sees.<?php if (!$more) { ?> A premium listing’s page has them month by month.<?php } ?></p><?php } ?>
  </section>

  <section id="has">
    <h2>Words, offer and photos</h2>
    <?php if (!$texts && !$photos) { ?><p>None.</p><?php } else { ?>
    <ul class="lst-has"><?php foreach ($texts as $x) { ?><li><b><?php echo $TEXT[$x['kind']] ?? le($x['kind']); ?></b>: <?php echo $x['status'] === 'ok' ? 'approved' : 'waiting for a look, sent ' . le(lst_day($x['created'])); ?><?php if ($x['kind'] === 'offer' && $x['until'] !== '') echo ', until ' . le(lst_iso_day($x['until'])); ?><?php if ($decide) { ?><pre class="edit-ask"><?php echo le($textBody($x)); ?></pre><?php } ?></li><?php } ?>
    <?php foreach ($photos as $x) { ?><li><b><?php echo $x['kind'] === 'logo' ? 'Logo' : 'Photo'; ?></b>: <?php echo $x['status'] === 'ok' ? 'approved' : 'waiting for a look, sent ' . le(lst_day($x['created'])); ?><?php if ($decide) { ?><br><img class="review-photo" src="../updates/?photo=<?php echo (int) $x['id']; ?>" alt="<?php echo le($x['alt']); ?>" loading="lazy"><?php } ?></li><?php } ?></ul>
    <?php if (!$s['premium']) { ?><p class="hint">These show to families only while the listing is premium.</p><?php } ?>
    <?php if ($s['new']) { ?><p><a href="../updates/">Open Updates to approve</a></p><?php } ?><?php } ?>
  </section>

  <?php if ($EVENTS_ON) { ?><section id="events">
    <h2>Events<?php if ($events) echo ' (' . count($events) . ')'; ?></h2>
    <?php if (!$events) { ?><p>None in the last 60 days or ahead.</p><?php } else { ?><ul><?php foreach ($events as $e) { ?><li><?php if ($e['title'] === '') { ?><b><?php echo le($e['kind']); ?></b><?php } else { if ($e['url'] !== '') { ?><a href="<?php echo le($e['url']); ?>"><?php echo le($e['title']); ?></a><?php } else { ?><b><?php echo le($e['title']); ?></b><?php } ?> (<?php echo le($e['kind']); ?>)<?php } ?>, <?php echo le($e['when']); ?>. <?php echo le(rtrim($e['say'], '.')); ?>.</li><?php } ?></ul><?php } ?>
    <?php if ($s['claim'] === 'ok') { ?><p class="hint"><?php echo (int) $used; ?> of the <?php echo $limit === 1 ? 'one it' : (int) $limit . ' it'; ?> can have up at once.</p><?php } ?>
    <?php foreach ($sources as $x) { ?><p>Brings events in from <?php if ($x['kind'] === 'page') { ?>its events page, <a href="<?php echo le($x['url']); ?>" rel="noopener noreferrer" target="_blank"><?php echo le($x['url']); ?></a><?php } else { ?>a Google Sheet<?php } ?>: <?php echo (int) $x['ok'] === 0 ? 'waiting for a yes, since the page is on another site' : ((int) $x['ok'] < 0 ? 'turned down, since the page is on another site' : ((int) $x['read'] > 0 ? 'last read ' . le(lst_day($x['read'])) : 'not read yet')); ?>.</p><?php } ?>
    <?php if ($found) { ?><p class="hint"><?php echo lplural($found, 'event found there', 'events found there'); ?>, waiting for its manager’s OK or skipped.</p><?php } ?>
  </section><?php } ?>

  <section id="updates">
    <h2>What its managers sent<?php if ($edits) echo ' (' . (count($edits) === 20 ? 'the last 20' : count($edits)) . ')'; ?></h2>
    <?php if (!$edits) { ?><p>Nothing yet.</p><?php } else { ?><ul class="lst-edits"><?php foreach ($edits as $e) { ?><li><?php echo le(lst_day($e['created'])); ?>, <?php echo isset($e['kind']) && $e['kind'] === 'fields' ? 'from its listing tools' : 'a written update'; ?>. <b><?php echo le($e['say']); ?></b><?php if ($decide) { ?><details><summary>What it says, and who sent it</summary><p class="hint">From <?php echo le($e['first'] . ' ' . $e['last']); ?> &lt;<?php echo le($e['email']); ?>&gt;</p><pre class="edit-ask"><?php echo le($e['body']); ?></pre></details><?php } ?></li><?php } ?></ul>
    <p><a href="../updates/">Open Updates to approve</a></p><?php } ?>
  </section>

  <section id="reviews">
    <h2>Reviews</h2>
    <p><?php echo $one['r'] ? lplural($one['r'], 'review', 'reviews') . ' on the site.' : 'None on the site.'; ?></p>
    <?php if ($reviews) { ?><ul><?php foreach ($reviews as $r) { ?><li>Sent <?php echo le(lst_day($r['created'])); ?>: <?php echo $r['status'] === 'held' ? 'held. ' . le(isset(REVIEW_HOLDS[$r['hold']]) ? REVIEW_HOLDS[$r['hold']] : 'It needs a look.') : 'being checked'; ?></li><?php } ?></ul><?php if ($decide) { ?><p><a href="../needs/#reviews">Open Needs you</a></p><?php } ?><?php } ?>
  </section>

  <?php if ($seesDid) { ?><section id="did">
    <h2>What the team did<?php if ($didN) echo ' (' . ($didN > count($did) ? 'the last ' . count($did) . ' of ' . number_format($didN) : $didN) . ')'; ?></h2>
    <?php if (!$did) { ?><p>Nothing yet, or nothing since this began to be kept.</p><?php } else { ?><ul class="did-short"><?php foreach ($did as $r) { ?><li><?php echo le(did_when($r['at'], 'M j, Y, g:i a')); ?>, <b><?php echo le($didWho[$r['who']] ?? $r['who']); ?></b>: <?php echo le($r['line']); ?>.</li><?php } ?></ul>
    <?php if (edit_can('publish')) { ?><p><a href="../actions/?l=<?php echo le(rawurlencode($key)); ?>">See them on Who did what</a></p><?php } ?><?php } ?>
  </section><?php } ?>
<?php } else { ?>
<?php if ($key !== '') { ?><p class="flag" role="status">There’s no listing at that address on the site now.</p><?php } ?>
  <form method="get" action="./" class="panel lst-filter" role="search">
    <div class="lst-q"><label for="lst-q">Name</label><input id="lst-q" type="search" name="q" value="<?php echo le($f['q']); ?>" maxlength="80" autocomplete="off"></div>
    <?php echo $pick('claimed', 'Claimed', array('yes' => 'Claimed', 'no' => 'Not claimed', 'waiting' => 'A claim waiting'), $f['claimed'], 'Either'); ?>
    <?php if ($PREMIUM_ON) echo $pick('premium', 'Premium', array('yes' => 'Premium', 'no' => 'Not premium'), $f['premium'], 'Either'); ?>
    <?php echo $pick('kind', 'Kind', $KINDS, $f['kind'], 'Every kind'); ?>
    <?php echo $pick('hood', 'Neighborhood', $HOODS + array('none' => 'None listed'), $f['hood'], 'Everywhere'); ?>
    <?php echo $pick('school', 'On a school’s page', $SCHOOLS_AZ, $f['school'], 'Any school'); ?>
    <p class="lst-act"><button type="submit" class="btn primary">Show</button><?php if ($q) { ?> <a href="./">Clear</a><?php } ?></p>
  </form>
  <h2 id="listings"><?php echo lplural(count($rows), 'listing', 'listings'); ?><?php if ($words) echo ' ' . le(implode(', ', $words)); ?></h2>
  <p class="hint"><?php echo number_format($claimedAll); ?> of all <?php echo number_format($shown); ?> are claimed. Active means that someone who holds the listing said whether there’s space, answered families, posted or changed an event, or sent a change or an offer line.</p>
  <?php if ($TESTS) { ?><p class="hint">Your test listings aren’t counted: <?php $i = 0; foreach ($TESTS as $k => $n) { if ($i++) echo ', '; ?><a href="<?php echo le('./?l=' . rawurlencode($k)); ?>"><?php echo le($n); ?></a><?php } ?>.</p><?php } ?>
  <?php if (!$rows) { ?><p>No listing fits all of that. <a href="./">See them all</a></p><?php } else { ?>
  <p><a class="btn" href="<?php echo le($to(array('download' => 1))); ?>" download>Download these <?php echo number_format(count($rows)); ?></a> <span class="hint">A file a spreadsheet opens.<?php if ($decide) { ?> It has managers’ names and addresses in it, because your account sees them here.<?php } ?></span></p>
  <?php echo $pager(); ?>
  <ol class="cl-list lst<?php echo $PREMIUM_ON ? '' : ' lst-no-prem'; ?>" aria-labelledby="listings">
    <li class="cl-head" aria-hidden="true"><span>Listing</span><span>Claimed</span><?php if ($PREMIUM_ON) { ?><span>Premium</span><?php } ?><span>Manager last active</span><span>What it has</span><span>Asking</span></li>
    <?php foreach ($view as $k => $r) { list($x, $s) = $r; ?><li class="cl-row" data-listing="<?php echo le($k); ?>">
      <div class="cl-cell cl-name"><span class="cl-k">Listing</span><b><a href="<?php echo le('./?l=' . rawurlencode($k)); ?>"><?php echo le($x['n']); ?></a></b><span class="hint"><?php echo le($kindNames($x)); ?><?php if ($x['h']) echo ' · ' . le($hoodNames($x)); ?><?php if ($f['school'] !== '') echo ' · ' . le($REL[$x['sc'][$f['school']]] . ' ' . $SCHOOLS[$f['school']]); ?></span></div>
      <div class="cl-cell lst-claim"><span class="cl-k">Claimed</span><?php if ($s['claim'] === 'ok') { ?><b><?php echo le(lst_day($s['since'])); ?></b><span class="hint"><?php echo le($s['how']); ?></span><?php foreach ($s['people'] as $p) { ?><span class="lst-mgr"><?php echo le($p['name']); ?> <span class="hint cl-mail"><?php echo le($p['email']); ?></span></span><?php } ?><?php } else { ?><span class="hint">No</span><?php } ?><?php if ($s['waiting']) { ?><b class="lst-wait"><?php echo $s['waiting'] === 1 ? 'A claim is waiting' : $s['waiting'] . ' claims are waiting'; ?></b><?php } ?></div>
      <?php if ($PREMIUM_ON) { ?><div class="cl-cell"><span class="cl-k">Premium</span><?php if ($s['premium']) { ?><b><?php echo le(lst_day($s['premium']['since'])); ?></b><span class="hint"><?php echo le(lst_paid($s['premium'])); ?></span><?php } else { ?><span class="hint">No</span><?php } ?></div><?php } ?>
      <div class="cl-cell"><span class="cl-k">Manager last active</span><?php if ($s['did']) { ?><?php echo le(lst_day($s['did'][0])); ?><span class="hint"><?php echo le(MGR_DID[$s['did'][1]]); ?></span><?php } else { ?><span class="hint"><?php echo $s['claim'] === 'ok' ? 'Nothing yet' : 'No manager'; ?></span><?php } ?></div>
      <div class="cl-cell"><span class="cl-k">What it has</span><?php $has = lst_has($s); if ($s['space']) { ?><span><?php echo le(LST_SPACE[$s['space'][0]] ?? $s['space'][0]); ?> <span class="hint">(<?php echo le(lst_day($s['space'][1])); ?>)</span></span><?php } ?><?php if ($has !== '') { ?><span><?php echo le(ucfirst($has)); ?></span><?php } ?><?php if ($s['new']) { ?><b class="lst-wait"><?php echo (int) $s['new']; ?> waiting for a look</b><?php } ?><?php if (!$s['space'] && $has === '' && !$s['new']) { ?><span class="hint">Nothing added</span><?php } ?></div>
      <div class="cl-cell"><span class="cl-k">Families asking</span><?php echo $s['asks'] + $s['spots'] ? '<b>' . number_format($s['asks'] + $s['spots']) . '</b>' : '<span class="hint">None</span>'; ?></div>
    </li><?php } ?>
  </ol>
  <?php echo $pager(); ?>
  <?php } ?>
<?php } ?>
</div>

  </main>
</div>
<script src="../../assets/site.js?v=284dc7e0" data-edit="{&quot;js&quot;:&quot;../../assets/edit.js?v=1646bb83&quot;,&quot;send&quot;:&quot;../../edit/send.php&quot;,&quot;home&quot;:&quot;../../edit/&quot;,&quot;contact&quot;:&quot;contact@phillyafterschool.org&quot;}" data-api="../../groups/api.php"></script>
</body>
</html>
