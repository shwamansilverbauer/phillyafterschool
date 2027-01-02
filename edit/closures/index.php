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



// School closings (step P8 of the master plan; docs/closures.md): what the closings watch last read on the District's
// site, each closing it found with who was told and how programs answered, and Take it back, which takes an alert
// down at once and sends everyone it reached a correction. The dry run reads the District's site now, the way the
// watch does, and changes nothing; "Send a test to my phone" sends one sample notification to your own devices.
// Generated into edit/closures/index.php by build.mjs, which fills in the marked lines (the config with the watch's
// settings, the sign-in check, the GitHub helpers, the watch's own code) and lays out the page from the parts after
// /*HERO*/ and /*BODY*/; edit this file, not the copy in dist/. It opens with Decide or Publish; taking an alert back
// and the dry run need Publish (step A1: until step A5, only an owner has it).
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
$CL = json_decode('{"watch":true,"families":true,"source":"https://www.philasd.org/wp-json/wp/v2/posts","page":"https://www.philasd.org/inclement-weather-policy/","windows":[{"months":[1,2,3,4,5,6,8,9,10,11,12],"times":[["04:30","22:30"]]}],"confirm":5,"schools":[["nebinger","Nebinger",["George W. Nebinger School","Nebinger"],1],["meredith","Meredith",["William M. Meredith School","Meredith"],1],["coppin","Coppin",["Fanny Jackson Coppin School","Coppin","Jackson"],1],["vare-washington","Vare-Washington",["Vare-Washington Elementary School","Vare-Washington","Vare Washington"],1],["stanton","Stanton",["Edwin M. Stanton School","Stanton","E.M. Stanton","Edwin Stanton","Stanton Elementary"],1],["mccall","McCall",["General George A. McCall School","McCall"],1],["kirkbride","Kirkbride",["Eliza B. Kirkbride School","Kirkbride"],1],["southwark","Southwark",["Southwark School","Southwark"],1],["columbus-charter","Columbus Charter",["Christopher Columbus Charter School","Columbus Charter","Christopher Columbus Charter","Christopher Columbus","CCCS"],0],["marian-anderson","Marian Anderson",["Marian Anderson Neighborhood Academy","Marian Anderson","Anderson","MANA","Marian Anderson School"],1],["lingelbach","Lingelbach",["Anna L. Lingelbach School","Lingelbach","Anna L. Lingelbach","Lingelbach Elementary"],1],["houston","Houston",["Henry H. Houston School","Houston","Henry H. Houston","Henry Houston","Houston Elementary"],1],["childs","Childs",["George W. Childs School","Childs","G.W. Childs","GW Childs Elementary","George W. Childs Elementary","Childs Elementary"],1],["bache-martin","Bache-Martin",["Bache-Martin School","Bache-Martin","Bache Martin","Bache-Martin Elementary","Alexander Dallas Bache School","Bache-Martin K-8"],1],["independence-charter","Independence Charter",["Independence Charter School","Independence Charter","ICS","Independence Charter School (ICS)"],0],["greenfield","Greenfield",["Albert M. Greenfield School","Greenfield","Albert M. Greenfield","Albert Greenfield","Greenfield Elementary","Greenfield School"],1],["jenks","J.S. Jenks",["Jenks Academy for the Arts and Sciences","J.S. Jenks","JS Jenks","John Story Jenks","Jenks Academy","Jenks Academy for Arts and Sciences","Jenks Academy for the Arts & Sciences"],1],["byers","Russell Byers",["Russell Byers Charter School","Russell Byers","Russell Byers Charter","Russell Byers Elementary School","Russell Byers Elementary","RBCS","Byers School"],0],["cook-wissahickon","Cook-Wissahickon",["Cook-Wissahickon School","Cook-Wissahickon","Cooke-Wissahickon","Cook Wissahickon","Cook-Wissahickon Elementary"],1],["morris","Robert Morris",["Robert Morris School","Robert Morris","Robert Morris Elementary","Robert Morris Elementary School","Morris Elementary"],1],["henry","C.W. Henry",["Charles W. Henry School","C.W. Henry","CW Henry","C. W. Henry","Charles W. Henry","Henry School"],1],["mastery-thomas","Mastery Thomas",["Mastery Charter School: Thomas Elementary","Mastery Thomas","Thomas Elementary","Mastery Thomas Elementary","Mastery Charter Thomas Elementary","Mastery School Thomas Campus","Mastery Charter School Thomas Elementary"],0],["emlen","Emlen",["Eleanor C. Emlen School","Emlen","Emlen Elementary","Emlen Elementary School","Eleanor Emlen","Eleanor C. Emlen","Emlen School"],1],["wright","Wright",["Richard R. Wright School","Wright","Richard R. Wright","Richard Wright","R.R. Wright","RR Wright","R. Wright","Wright Elementary","Richard R. Wright Elementary","Richard R Wright Elementary","Wright RR Elementary Community School"],1],["jb-kelly","J.B. Kelly",["John B. Kelly School","J.B. Kelly","John B. Kelly","John B Kelly","JB Kelly","Kelly School","John B. Kelly Elementary"],1],["edmonds","Edmonds",["Franklin S. Edmonds School","Edmonds","Franklin S. Edmonds","Franklin Edmonds","F.S. Edmonds","FS Edmonds","Edmonds Elementary","Edmonds Elementary School","Edmonds Community School","Franklin S. Edmonds Elementary School"],1],["willard","Willard",["Frances E. Willard School","Willard","Frances E. Willard","Frances Willard","Francis Willard","Willard Elementary","Frances E. Willard Elementary School","Willard, Frances E School"],1],["lea","Lea",["Henry C. Lea School","Lea","Henry C. Lea","Henry Lea","Lea School","Lea Elementary","Henry C. Lea Elementary and Middle School","Lea, Henry C"],1],["rhoads","Rhoads",["James Rhoads School","Rhoads","James Rhoads","Rhoads Elementary","James Rhoads Elementary","James Rhoads Elementary School","Rhoads School"],1],["juniata-park","Juniata Park",["Juniata Park Academy","Juniata Park","JPA","Juniata Park Academy School"],1],["greenberg","Greenberg",["Joseph Greenberg School","Greenberg","Joseph Greenberg","Joseph J. Greenberg","Greenberg Elementary","Joseph Greenberg Elementary School","Joseph J. Greenberg Elementary School","Greenberg, Joseph School"],1],["fell","Fell",["D. Newlin Fell School","Fell","D. Newlin Fell","Newlin Fell","D.N. Fell","Fell Elementary","D. Newlin Fell Elementary School","Fell, D. Newlin Elementary School","Fell, D. Newlin School"],1],["locke","Locke",["Alain Locke School","Locke","Alain Locke","Locke Elementary","Alain Locke Elementary School","Locke Elementary Community School","Locke, Alain School"],1],["richmond","Richmond",["Richmond School","Richmond","Richmond Elementary","Richmond Elementary School"],1],["stephen-girard","Stephen Girard",["Stephen Girard School","Stephen Girard","Girard Elementary","Stephen Girard Elementary","Stephen Girard Elementary School","Girard, Stephen School"],1],["mifflin","Mifflin",["Thomas Mifflin School","Mifflin","Thomas Mifflin","Mifflin Elementary","Thomas Mifflin Elementary School","Mifflin, Thomas School"],1],["dunbar","Dunbar",["Paul L. Dunbar School","Dunbar","Paul L. Dunbar","Paul Dunbar","Paul Laurence Dunbar","Dunbar Elementary","Paul Dunbar School","Paul L. Dunbar Elementary School","Dunbar, Paul L. School"],1],["cayuga","Cayuga",["Cayuga School","Cayuga","Cayuga Elementary","Cayuga Elementary School","Cayuga, School","Cayuga Community School"],1],["bayard-taylor","Bayard Taylor",["Bayard Taylor School","Bayard Taylor","Bayard Taylor Elementary","Bayard Taylor Elementary School","Taylor, Bayard School"],1],["moffet","Moffet",["John Moffet School","Moffet","John Moffet","Moffet Elementary","John Moffet Elementary","John Moffet Elementary School","Moffet School","Moffet, John School"],1],["anne-frank","Anne Frank",["Anne Frank School","Anne Frank","Anne Frank Elementary","Anne Frank Elementary School","Frank, Anne School"],1],["kelley","Kelley",["William D. Kelley School","Kelley","William D. Kelley","William D. Kelly","Kelley School","Kelly School","W.D. Kelley"],1],["penn-alexander","Penn Alexander",["Penn Alexander School","Penn Alexander","Sadie Alexander School","Sadie Tanner Mossell Alexander","PAS","Alexander School"],1],["gideon","Gideon",["Edward Gideon School","Gideon","Edward Gideon","Gideon School","Gideon Elementary"],1],["blaine","Blaine",["James G. Blaine School","Blaine","James G. Blaine","James Blaine","Blaine School","Blaine Academics Plus","James G. Blaine Academics Plus"],1],["hopkinson","Hopkinson",["Francis Hopkinson School","Hopkinson","Francis Hopkinson","Hopkinson Elementary","Hopkinson School"],1],["steel","Steel",["Edward T. Steel School","Steel","Edward Steel","Edward Steel School","Edward Steel Elementary School","Edward T. Steel","Edward T. Steel Elementary School","Steel Elementary"],1],["ad-prima","Ad Prima",["Ad Prima Charter School, Mt. Airy Campus","Ad Prima","Ad Prima Charter School","Ad Prima Charter","Ad Prima Mt. Airy","Ad Prima Mount Airy Campus","Ad Prima Charter School Mt. Airy Campus"],0],["conwell","Conwell",["Russell H. Conwell School","Conwell","Russell Conwell","Russell H. Conwell","Russell Conwell Middle School","Conwell Middle Magnet School","Russell H. Conwell Middle Magnet School","Conwell Middle School"],1],["mya","MYA",["Middle Years Alternative School","MYA","Middle Years Alternative","Middle Years Academy","Middle Years Alternative School for the Humanities","Middle Years Academy for Innovation and Career Exploration","Middle Years Academy School"],1],["martha-washington","Martha Washington",["Martha Washington School","Martha Washington","Martha Washington Academics Plus School","Martha Washington Elementary","Martha Washington Elem","Martha Washington Academics Plus"],1],["adaire","Adaire",["Alexander Adaire School","Adaire","Alexander Adaire","Adaire Elementary","Alexander Adaire Elementary","Alexander Adaire Elementary School"],1],["community-academy","Community Academy",["Community Academy of Philadelphia Charter School","Community Academy","Community Academy of Philadelphia","Community Academy Charter School","Community Academy of Philadelphia Charter","Community Academy Charter"],0],["mastery-prep","Mastery Prep",["Mastery Prep Elementary","Mastery Prep","Mastery Prep Elementary Charter School","Mastery Charter Prep Elementary","Prep Elementary","Mastery Prep Elementary School"],0],["gamp","GAMP",["Girard Academic Music Program","GAMP","Girard Academic Music Program (GAMP)","Girard Academic Music"],1],["esperanza-elementary","Esperanza Elementary",["Esperanza Academy Charter School: Elementary","Esperanza Elementary","Esperanza Academy Charter Elementary School","Esperanza Elementary Charter School","Esperanza Academy Elementary","Esperanza Academy Charter School (W Hunting Park Ave)"],0],["hackett","Hackett",["Horatio B. Hackett School","Hackett","Horatio B. Hackett","Horatio Hackett","Hackett Elementary","Hackett School","Horatio B. Hackett Elementary","Horatio B. Hackett Elementary School"],1],["mastery-cleveland","Mastery Cleveland",["Mastery Charter School: Grover Cleveland Elementary","Mastery Cleveland","Grover Cleveland Elementary","Grover Cleveland","Cleveland Elementary","Mastery Grover Cleveland Elementary","Mastery Charter School at Cleveland","Mastery Charter Cleveland Elementary"],0],["mcdaniel","McDaniel",["Delaplaine McDaniel School","McDaniel","Delaplaine McDaniel","McDaniel School","McDaniel Elementary","Delaplaine McDaniel Elementary","McDaniel, Delaplaine School"],1],["blankenburg","Blankenburg",["Rudolph Blankenburg School","Blankenburg","Rudolph Blankenburg","Blankenburg School","Blankenburg Elementary","Rudolph Blankenburg Elementary School","Blankenburg, Rudolph Elementary School"],1],["gla-southwest","GLA Southwest",["Global Leadership Academy Southwest Charter School","GLA Southwest","GLASW","Global Leadership Academy Southwest","Global Leadership Academy at Huey","Global Leadership Academy Charter School Southwest","GLA at Huey","Global Leadership Academy Southwest at Huey"],0],["hamilton","Hamilton",["Andrew Hamilton School","Hamilton","Andrew Hamilton","Hamilton School","Andrew Hamilton Elementary","Andrew Hamilton Elementary School","Hamilton, Andrew"],1],["mastery-harrity","Mastery Harrity",["Mastery Charter School: Harrity Elementary","Mastery Harrity","Harrity Elementary","Harrity","Mastery Harrity Elementary","Mastery Charter School at Harrity","Mastery Charter Harrity","William F. Harrity"],0],["ethel-allen","Ethel Allen",["Dr. Ethel Allen School","Ethel Allen","Dr. Ethel Allen","Dr Ethel Allen","Ethel Allen School","Dr. Ethel Allen Elementary","Allen, Dr. Ethel"],1],["mastery-wister","Mastery Wister",["Mastery Charter School: John Wister Elementary","Mastery Wister","John Wister Elementary","John Wister","Wister Elementary","Mastery John Wister Elementary","Mastery Charter School at Wister","Mastery Charter Wister"],0],["heston","Heston",["Edward Heston School","Heston","Edward Heston","Heston School","Heston Elementary","Edward Heston Elementary School","Heston, Edward"],1],["mcmichael","McMichael",["Morton McMichael School","McMichael","Morton McMichael","Morton McMichael Elementary","Morton McMichael Elementary School","McMichael School","McMichael, Morton"],1],["northwood","Northwood",["Northwood Academy Charter School","Northwood","Northwood Academy","Northwood Academy Charter","Northwood Charter","NACS","Northwood Acad Ch Sch"],0],["comegys","Comegys",["Benjamin B. Comegys School","Comegys","Benjamin B. Comegys","B.B. Comegys","Comegys School","Comegys Elementary","Comegys, B.B.","Benjamin Comegys"],1],["mastery-clymer","Mastery Clymer",["Mastery Charter School: Clymer Elementary","Mastery Clymer","Clymer Elementary","Clymer","Mastery Clymer Elementary","Mastery Charter School at Clymer","Mastery Charter Clymer","George Clymer"],0],["olney","Olney Elementary",["Olney Elementary School","Olney Elementary","Olney School","Olney ES"],1],["catharine","Catharine",["Joseph W. Catharine School","Catharine","Joseph W. Catharine","Joseph Catharine","Catharine Elementary","Catharine School","Catherine Elementary School"],1],["mcclure","McClure",["Alexander K. McClure School","McClure","Alexander K. McClure","Alexander McClure","A.K. McClure","McClure Elementary","McClure School","McClure Elementary Community School"],1],["belmont-academy","Belmont Academy",["Belmont Academy Charter School","Belmont Academy","Belmont Academy Charter","BACS"],0],["belmont-charter","Belmont Charter",["Belmont Charter School","Belmont Charter","Belmont Charter Elementary School","Belmont Charter Middle School","Belmont Charter School Middle School","Belmont Charter MS","BCS"],0],["bluford","Bluford",["Guion S. Bluford Elementary School","Bluford","Guion S. Bluford","Guion Bluford","Bluford Elementary","Bluford School"],1],["bryant","Bryant",["William C. Bryant School","Bryant","William C. Bryant","W. C. Bryant","W.C. Bryant","Bryant Elementary","Bryant School","William Cullen Bryant"],1],["add-b-anderson","Add B. Anderson",["Add B. Anderson School","Add B. Anderson","Add B Anderson","Add Anderson","Anderson Community School","Add B. Anderson Community School","Add B. Anderson Elementary"],1],["rhodes","Rhodes",["E. Washington Rhodes School","Rhodes","E.W. Rhodes","E. W. Rhodes","EW Rhodes","E. Washington Rhodes","Rhodes Elementary","Rhodes School"],1],["duckrey","Duckrey",["Tanner G. Duckrey School","Duckrey","Tanner Duckrey","Tanner G. Duckrey","Dr. Tanner G. Duckrey","Duckrey School","Duckrey Elementary"],1],["potter-thomas","Potter-Thomas",["Potter-Thomas School","Potter-Thomas","Potter Thomas","Potter-Thomas Elementary","Potter Thomas School","Potter-Thomas Community School"],1],["mastery-mann","Mastery Mann",["Mastery Charter School: Mann Elementary","Mastery Mann","Mann Elementary","Mastery Mann Elementary","Mastery Charter School at Mann","Mastery Charter Mann"],0],["mastery-smedley","Mastery Smedley",["Mastery Charter School: Smedley Elementary","Mastery Smedley","Smedley Elementary","Mastery Smedley Elementary","Mastery Charter School at Smedley","Mastery Charter Smedley","Smedley"],0],["dobson","Dobson",["James Dobson School","Dobson","James Dobson","Dobson Elementary","Dobson School","J. Dobson"],1],["shawmont","Shawmont",["Shawmont School","Shawmont","Shawmont Elementary"],1],["fitzpatrick","Fitzpatrick",["A. L. Fitzpatrick School","Fitzpatrick","A.L. Fitzpatrick","AL Fitzpatrick","A. L. FitzPatrick","FitzPatrick","Fitzpatrick Elementary","A.L. Fitzpatrick Elementary"],1],["dick","William Dick",["William Dick School","William Dick","Dick School","William Dick Elementary","Dick Elementary"],1],["as-jenks","A.S. Jenks",["Abram S. Jenks School","A.S. Jenks","Abram S. Jenks","Abram Jenks","A. S. Jenks","AS Jenks","A.S. Jenks Elementary","Jenks"],1],["bregy","Bregy",["F. Amedee Bregy School","Bregy","F. Amedee Bregy","Amedee Bregy","Bregy Elementary","Bregy Elementary School","Bregy School"],1],["peirce","Peirce",["Thomas M. Peirce School","Peirce","Thomas M. Peirce","T.M. Peirce","T.M Peirce","TM Peirce","Peirce Elementary","Peirce School"],1],["welsh","Welsh",["John Welsh School","Welsh","John Welsh","Welsh Elementary","Welsh School","John Welsh Elementary","Welsh, John"],1],["oec","OEC",["Overbrook Educational Center","OEC","Overbrook Educational","Overbrook Ed Center"],1],["pennell","Pennell",["Joseph Pennell Elementary School","Pennell","Joseph Pennell","Pennell Elementary","Pennell School","Joseph Pennell School","The Joseph Pennell School"],1],["prince-hall","Prince Hall",["Prince Hall School","Prince Hall","Prince Hall Elementary","Hall, Prince"],1],["lamberton","Lamberton",["Robert E. Lamberton School","Lamberton","Robert E. Lamberton","Lamberton School","Lamberton Elementary","Robert Lamberton"],1],["ellwood","Ellwood",["Ellwood School","Ellwood","Ellwood Elementary","Ellwood Elementary School"],1],["hartranft","Hartranft",["John F. Hartranft School","Hartranft","John F. Hartranft","John Hartranft","Hartranft Elementary","Hartranft School"],1],["barry","Barry",["John Barry School","Barry","Commodore John Barry","John Barry","Barry Elementary","Barry Elementary School","John Barry Elementary"],1],["sheppard","Sheppard",["Isaac A. Sheppard School","Sheppard","Isaac A. Sheppard","Isaac Sheppard","Isaac Sheppard School","Sheppard Elementary","Sheppard School"],1],["ludlow","Ludlow",["James R. Ludlow School","Ludlow","James R. Ludlow","James Ludlow","Ludlow Elementary","Ludlow School"],1],["green-woods","Green Woods",["Green Woods Charter School","Green Woods","Green Woods Charter","Green Woods Charter Schools","GWCS"],0],["morton","Morton",["Thomas G. Morton School","Morton","Thomas G. Morton","Thomas Morton","Morton Elementary","Morton School"],1],["new-foundations","New Foundations",["New Foundations Charter School","New Foundations","New Foundations Charter","NFCS"],0],["ben-franklin","Ben Franklin",["Benjamin Franklin School","Ben Franklin","Benjamin Franklin","Ben Franklin Elementary","Ben Franklin Elementary School","Benjamin Franklin Elementary","Benjamin Franklin Elementary School","Franklin, Benjamin"],1],["carnell","Carnell",["Laura H. Carnell School","Carnell","Laura H. Carnell","Laura Carnell","Carnell Elementary","Carnell Elementary School","Laura H. Carnell Elementary","Carnell, Laura H."],1],["sullivan","Sullivan",["James J. Sullivan School","Sullivan","James J. Sullivan","James Sullivan","Sullivan Elementary","Sullivan Elementary School","James J. Sullivan Elementary","Sullivan, James J."],1],["farrell","Farrell",["Louis H. Farrell School","Farrell","Louis H. Farrell","Louis Farrell","Farrell Elementary","Farrell Elementary School","Louis H. Farrell Elementary","Louis H. Farrell Elementary School","Farrell, Louis H.","Farrell, Louis"],1],["forrest","Forrest",["Edwin Forrest School","Forrest","Edwin Forrest","Forrest Elementary","Forrest Elementary School","Edwin Forrest Elementary","Edwin Forrest Elementary School","Forrest, Edwin"],1],["webster","Webster",["John H. Webster School","Webster","John H. Webster","John Webster","Webster Elementary","Webster Elementary Community School","Webster School"],1],["key","Key",["Francis Scott Key School","Key","Francis S. Key","Francis Scott Key","Francis Scott Key Elementary School","F.S. Key","Key Elementary","Key School"],1],["hostos","Hostos",["Eugenio Maria de Hostos Charter School","Hostos","Eugenio Maria de Hostos","Hostos Charter","Hostos Charter School","de Hostos","Eugenio María de Hostos Charter School"],0],["gompers","Gompers",["Samuel Gompers School","Gompers","Samuel Gompers","Samuel Gompers Elementary School","Gompers, Samuel Elementary School","Gompers School"],1],["tacony","Tacony Academy",["Tacony Academy Charter School","Tacony Academy","Tacony Academy Charter","Tacony Elementary","Tacony Academy Elementary","TACS"],0],["mayfair","Mayfair",["Mayfair School","Mayfair","Mayfair Elementary","Mayfair Elementary School"],1],["solis-cohen","Solis-Cohen",["Solomon Solis-Cohen School","Solis-Cohen","Solis Cohen","Solomon Solis-Cohen","Solomon Solis Cohen","Solis-Cohen Elementary","Solis-Cohen Club Elementary School","Solis-Cohen, Solomon"],1],["penrose","Penrose",["Penrose School","Penrose","Penrose Elementary","Penrose Elementary School"],1],["jh-brown","J.H. Brown",["Joseph H. Brown School","J.H. Brown","Joseph H. Brown","JH Brown","J. H. Brown","Joseph Brown","Joseph H. Brown Elementary","Brown, Joseph H."],1],["cooke","Cooke",["Jay Cooke Elementary School","Cooke","Jay Cooke","Jay Cooke School","Jay Cooke Elementary","Cooke, J. School Elementary","Cooke Elementary"],1],["tilden","Tilden",["William T. Tilden Middle School","Tilden","William T. Tilden","Tilden Middle School","Tilden William T. Middle School","William T. Tilden School","Tilden School"],1],["ad-prima-overbrook","Ad Prima Overbrook",["Ad Prima Charter School, Overbrook Campus","Ad Prima Overbrook","Ad Prima Overbrook Campus","Ad Prima Charter School (N 63rd St)"],0],["wissahickon-charter-awbury","Wissahickon Charter (Awbury)",["Wissahickon Charter School, Awbury campus","Wissahickon Charter (Awbury)","Wissahickon Charter School Awbury","Wissahickon Charter Awbury","WCS Awbury","Wissahickon Charter School (E Washington Ln)"],0],["powel","Powel",["Samuel Powel School","Powel","Samuel Powel","Powel Elementary","Powel School","Samuel Powel Elementary","Powell Elementary"],1],["wissahickon-charter-fernhill","Wissahickon Charter (Fernhill)",["Wissahickon Charter School, Fernhill campus","Wissahickon Charter (Fernhill)","Wissahickon Charter School Fernhill","Wissahickon Charter Fernhill","WCS Fernhill","Wissahickon Charter School (Wissahickon Ave)","Fernhill"],0],["pollock","Pollock",["Robert B. Pollock School","Pollock","Robert B. Pollock","Robert Pollock","Pollock Elementary","Pollock Elementary School","Robert B. Pollock Elementary","Robert B. Pollock Elementary School","Pollack Elementary","Pollock, Robert B."],1]],"off":["2026-10-09","2026-10-12","2026-11-03","2026-11-11","2026-11-16","2026-11-25","2026-11-26","2026-11-27","2026-12-23","2026-12-24","2026-12-25","2026-12-26","2026-12-27","2026-12-28","2026-12-29","2026-12-30","2026-12-31","2027-01-01","2027-01-15","2027-01-18","2027-01-29","2027-02-12","2027-02-15","2027-03-10","2027-03-22","2027-03-23","2027-03-24","2027-03-25","2027-03-26","2027-03-29","2027-04-16","2027-05-17","2027-05-18","2027-05-31"]}', true);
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


// ----- School closings and surprise early dismissals (step P8 of the master plan; docs/closures.md) -----
// The District announces a closing, a late opening or an early dismissal as a news post on its own website, by 9 pm
// the night before or 4:45 am the same day (its Inclement Weather and Emergency Protocol), and often in the afternoon.
// The watch reads the newest posts through the District's own WordPress feed (wp-json/wp/v2/posts, by last change,
// since the District reuses and retitles old posts), and only a post's title decides what it says. A post becomes an
// event only when the same reading (kind, day, schools, words) is there on two reads at least confirmMinutes apart.
// Pasted by build.mjs into the API (at its CLOSURES marker) and the School closings page (/edit/closures/), so both
// read the District the same way. Plain PHP 8, no globals and no database here: the caller passes what it knows.
//
// $conf, from build.mjs ("closures" in the API's settings): source (the feed's address), page (the District's own
// protocol page), windows (when the watch reads), confirm (minutes between the two reads), schools (each school page:
// id, short name, the names a list may use for it, and 1 when it goes by the District's calendar), off (the District's
// weekdays off, when nothing is announced), watch and families (the two switches).

// The kinds of event, and the family each belongs to: a closed building and an online-only day are the same to a
// parent who needs care, so a post that changes one to the other is the same event reworded.
const CL_KINDS = array('closed', 'remote', 'delay', 'early');
function cl_family(string $kind): string { return $kind === 'closed' || $kind === 'remote' ? 'off' : $kind; }
// Whether programs are asked "Are you open?": not for a late opening, which leaves the afternoon as it was.
function cl_rolls(string $kind): bool { return $kind === 'closed' || $kind === 'remote' || $kind === 'early'; }
// A program's standing answers, in plain words (closurePolicy and earlyPolicy in data/programs.json, or what its
// manager set on /managers/).
function cl_policy_words(): array {
  return array('closed' => 'Closed when schools close', 'allday' => 'Open all day when schools close', 'normal' => 'Open normal after-school hours when schools close', 'varies' => 'Decides each time schools close');
}
function cl_early_words(): array {
  return array('early' => 'Picks up at the early time on early-dismissal days', 'usual' => 'Opens at the usual time on early-dismissal days', 'ask' => 'Ask it about early-dismissal days');
}
// The roll call's three answers, by the kind of event.
function cl_answers(string $kind): array {
  return $kind === 'early' ? array('early' => 'Picking up at the early time', 'usual' => 'Open at the usual time', 'closed' => 'Closed')
    : array('allday' => 'Open all day', 'normal' => 'Open normal hours', 'closed' => 'Closed');
}

// ----- reading a post -----
// Text from a bit of HTML: tags out, entities decoded, spaces closed up.
function cl_text(string $html): string {
  $t = preg_replace('~<(script|style)\b[^>]*>.*?</\1>~is', ' ', $html);
  $t = preg_replace('~<br\s*/?>|</(p|li|h[1-6]|div)>~i', "\n", (string) $t);
  $t = html_entity_decode(strip_tags((string) $t), ENT_QUOTES | ENT_HTML5, 'UTF-8');
  $t = str_replace(array("\u{2018}", "\u{2019}", "\u{201C}", "\u{201D}", "\u{2013}", "\u{2014}", "\u{00A0}"), array("'", "'", '"', '"', '-', '-', ' '), $t);
  return trim(preg_replace('/[ \t]+/', ' ', preg_replace('/\s*\n\s*/', "\n", $t)));
}
// What a title announces, or '' for anything else. The patterns are narrow on purpose: a false alarm reaches every
// parent who asked, so a post the watch isn't sure of is left for a person (docs/closures.md, "What the watch reads").
function cl_kind(string $title): string {
  $t = strtolower($title);
  if (preg_match('/\bearly dismissal|\bdismiss(ed|ing|es)?\s+(\w+\s+){0,3}early\b|\b(two|three|2|3)[- ]hours? early\b/', $t)) return 'early';
  if (preg_match('/\b(two|three|2|3)[- ]hours?\s+(late\s+)?(delay|delayed)|\bdelayed\s+(opening|start)|\bopen(ing|s)?\s+(two|three|2|3)\s+hours\s+late\b/', $t)) return 'delay';
  if (preg_match('/\b(operate|operating|learning|classes|instruction)\b.{0,20}\b(virtual(ly)?|remote(ly)?|online)\b|\b(virtual|remote)\s+(learning|instruction|day)\b|\b100\s*(%|percent)\s+virtual\b|\bshift(s|ing)?\s+to\s+(virtual|remote)\b/', $t)) return 'remote';
  if (preg_match('/\b(schools?|buildings?|district|offices?|sdp)\b.{0,40}\bclos(ed|e|es|ing|ure|ures)\b|\bclos(ed|ing|ure|ures)\b.{0,40}\b(schools?|buildings?)\b/', $t)) return 'closed';
  return '';
}
// A title that also says schools are back to normal, opening as usual, or that a change is called off: never an
// event on its own. (Offices staying open doesn't count: "Schools Closed; Offices Open" is a closing.)
function cl_negated(string $title): bool {
  return (bool) preg_match('/\b(normal|regular)\s+(schedule|operations?|hours|dismissal)\b|\breturn(s|ing)?\s+to\b|\bresum(e|es|ing)\b|\bre-?open(s|ing)?\b|\bschools?\s+(will\s+)?(be\s+|remain\s+|stay\s+)?open\b|\bopen(s)?\s+(as\s+usual|on\s+time)\b|\bno\s+(closures?|delays?|early\s+dismissals?)\b|\b(cancel(l?ed|s)?|call(ed)?\s+off|lift(ed)?)\s+(the\s+)?(early\s+dismissal|delay|closures?)/i', $title);
}
function cl_iso_add(string $iso, int $n): string { return gmdate('Y-m-d', strtotime($iso . ' 12:00:00 UTC') + $n * 86400); }
function cl_weekday(string $iso): int { return (int) gmdate('w', strtotime($iso . ' 12:00:00 UTC')); }
function cl_day_ny(int $ts): string { return (new DateTime('@' . $ts))->setTimezone(new DateTimeZone('America/New_York'))->format('Y-m-d'); }
// The day a bit of text names, worked out from the day the post was last changed in Philadelphia ($ref): a month and a
// day ("Tuesday, February 24", "September 3"), or "today" or "tomorrow". array(day, '') or array('', why).
function cl_date_in(string $text, string $ref): array {
  $t = strtolower($text);
  $months = array('jan' => 1, 'feb' => 2, 'mar' => 3, 'apr' => 4, 'may' => 5, 'jun' => 6, 'jul' => 7, 'aug' => 8, 'sep' => 9, 'oct' => 10, 'nov' => 11, 'dec' => 12);
  $days = array('sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday');
  if (preg_match('/(?:\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday),?\s+)?\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec)\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s+(20\d\d))?/', $t, $m)) {
    $mon = $months[substr($m[2], 0, 3)]; $d = (int) $m[3];
    $best = '';
    foreach (isset($m[4]) && $m[4] !== '' ? array((int) $m[4]) : array((int) substr($ref, 0, 4) - 1, (int) substr($ref, 0, 4), (int) substr($ref, 0, 4) + 1) as $y) {
      if (!checkdate($mon, $d, $y)) continue;
      $iso = sprintf('%04d-%02d-%02d', $y, $mon, $d);
      if ($iso >= cl_iso_add($ref, -3) && $iso <= cl_iso_add($ref, 10)) $best = $iso;
    }
    if ($best === '') return array('', 'it names ' . trim($m[0]) . ', which isn’t a day near when it was posted');
    if ($m[1] !== '' && $days[cl_weekday($best)] !== $m[1]) return array('', 'it says ' . trim($m[0]) . ', but that date is a ' . ucfirst($days[cl_weekday($best)]));
    return array($best, '');
  }
  if (preg_match('/\btomorrow\b/', $t)) return array(cl_iso_add($ref, 1), '');
  if (preg_match('/\btoday\b|\bthis (morning|afternoon)\b/', $t)) return array($ref, '');
  return array('', '');
}
// A weekday on its own ("Schools Closed Wednesday"): the first such day from the day the post last changed.
function cl_weekday_in(string $text, string $ref): string {
  if (!preg_match('/\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i', $text, $m)) return '';
  $want = array_search(strtolower($m[1]), array('sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'), true);
  for ($i = 0; $i < 7; $i++) if (cl_weekday(cl_iso_add($ref, $i)) === $want) return cl_iso_add($ref, $i);
  return '';
}
// The day a post is about: its title first (a date, then today or tomorrow, then a weekday), else the start of its
// page. A weekday in the title that the page's first date doesn't agree with is left for a person.
function cl_date_of(string $title, string $body, string $ref): array {
  list($d, $why) = cl_date_in($title, $ref);
  if ($d !== '' || $why !== '') return array($d, $why);
  list($b, $bwhy) = cl_date_in(mb_substr($body, 0, 700, 'UTF-8'), $ref);
  $w = cl_weekday_in($title, $ref);
  if ($w !== '') return $b !== '' && $b !== $w ? array('', 'its title and its page name different days') : array($w, '');
  return $b !== '' || $bwhy !== '' ? array($b, $bwhy) : array('', 'it doesn’t say which day');
}

// ----- which schools -----
// A school's name as a set of words, for comparing a list on the District's page with the site's own names: lower
// case, no punctuation, no grades in brackets, and without the words every school name has. "Nebinger, George W." and
// "George W. Nebinger School" are the same; "Girard Academic Music Program" is not "Stephen Girard School".
function cl_norm(string $s): string {
  $s = strtolower(html_entity_decode($s, ENT_QUOTES | ENT_HTML5, 'UTF-8'));
  $s = preg_replace('/\([^)]*\)/', ' ', $s);
  $s = str_replace(array('&', "\u{2019}", "'", '.'), array(' and ', '', '', ' '), (string) $s);
  $s = preg_replace('/[^a-z0-9]+/', ' ', (string) $s);
  $skip = array('school' => 1, 'schools' => 1, 'elementary' => 1, 'middle' => 1, 'the' => 1, 'es' => 1, 'ms' => 1, 'k' => 1, 'pk' => 1, 'k8' => 1, 'pk8' => 1, 'of' => 1);
  $w = array();
  foreach (preg_split('/\s+/', trim((string) $s)) as $x) if ($x !== '' && !isset($skip[$x]) && !preg_match('/^\d+$/', $x)) $w[] = $x;
  sort($w);
  return implode(' ', array_unique($w));
}
// The site's schools by each name a list may use for them: normalized name => school ids (more than one is ambiguous).
function cl_name_index(array $schools): array {
  $by = array();
  foreach ($schools as $s) {
    if (!is_array($s) || !isset($s[0], $s[2]) || !is_array($s[2])) continue;
    foreach ($s[2] as $n) { $k = cl_norm((string) $n); if ($k === '') continue; if (!isset($by[$k])) $by[$k] = array(); if (!in_array($s[0], $by[$k], true)) $by[$k][] = (string) $s[0]; }
  }
  return $by;
}
// Which schools a post is about: array('all' => true) for every school that goes by the District's calendar;
// array('ids' => [...], 'named' => n) for the ones a list on the page names that are on the site; or a 'why' when the
// post can't be placed. A school's own name in the title ("… School to Dismiss Early") counts as a list of one.
function cl_scope(string $title, string $html, array $schools): array {
  $by = cl_name_index($schools);
  $items = array(); $schoolish = 0;
  if (preg_match_all('~<li\b[^>]*>(.*?)</li>~is', $html, $m)) foreach ($m[1] as $li) {
    $x = cl_text($li);
    if (mb_strlen($x, 'UTF-8') < 3 || mb_strlen($x, 'UTF-8') > 90) continue;
    $items[] = $x;
  }
  $ids = array();
  foreach ($items as $x) {
    $k = cl_norm($x);
    $hit = isset($by[$k]) ? $by[$k] : array();
    if (count($hit) === 1) { if (!in_array($hit[0], $ids, true)) $ids[] = $hit[0]; $schoolish++; }
    elseif (preg_match('/\b(school|academy|elementary|middle|high|charter|ecc|center)\b/i', $x)) $schoolish++;
  }
  $allRe = '/\ball\s+(?:of\s+the\s+)?(?:(?:school\s+district\s+of\s+philadelphia|sdp|district|philadelphia|public)\s+)*(?:schools|school\s+buildings|buildings)\b(?!\s+(?:listed|below|without|that|which|on\s+the|named|in\s+the|on\s+this))|\bdistrict-?wide\b|\ball\s+schools\s+and\s+offices\b/i';
  $allTitle = (bool) preg_match($allRe, $title);
  $allBody = (bool) preg_match($allRe, mb_substr(cl_text($html), 0, 2500, 'UTF-8'));
  if ($ids && $allTitle) return array('why' => 'its title says every school, and its page lists some schools');
  if ($ids) return array('ids' => $ids, 'named' => max($schoolish, count($ids)));
  if ($allTitle || $allBody) return array('all' => true);
  if ($schoolish > 0) return array('ids' => array(), 'named' => $schoolish);
  // One school named in the title, with "School" after its name, or its full name.
  $one = array();
  foreach ($schools as $s) {
    if (!is_array($s) || empty($s[3]) || !isset($s[2]) || !is_array($s[2])) continue;
    foreach ($s[2] as $n) {
      $n = trim((string) $n); if ($n === '') continue;
      $re = '/\b' . preg_quote($n, '/') . (preg_match('/\bschool\b/i', $n) ? '' : '\s+(?:elementary\s+|middle\s+)?school') . '\b/i';
      if (preg_match($re, $title)) { $one[(string) $s[0]] = true; break; }
    }
  }
  if (count($one) === 1) return array('ids' => array_keys($one), 'named' => 1);
  return array('why' => count($one) > 1 ? 'its title could be about more than one school' : 'it doesn’t say which schools');
}

// ----- reading the District's site -----
// One GET from the host: array(status, body). Under the tests' server, an address is stood in by a file under links/
// in the stand-in GitHub (as for a sign-up link), so no test reaches the District's site.
function cl_fetch_real(string $url): array {
  if (!function_exists('curl_init')) return array(0, '');
  $p = parse_url($url);
  if (!is_array($p) || (isset($p['scheme']) ? $p['scheme'] : '') !== 'https' || !isset($p['host'])) return array(0, '');
  $test = PHP_SAPI === 'cli-server' && getenv('PAS_TEST_GITHUB');   // the local test server only
  $get = $test ? rtrim((string) getenv('PAS_TEST_GITHUB'), '/') . '/repos/links/links/contents/links/' . strtolower((string) $p['host']) . (isset($p['path']) ? (string) $p['path'] : '/') : $url;
  $c = curl_init($get);
  curl_setopt_array($c, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 3, CURLOPT_TIMEOUT => 12, CURLOPT_CONNECTTIMEOUT => 6,
    CURLOPT_USERAGENT => 'Mozilla/5.0 (compatible; PhillyAfterSchool closings watch; +https://phillyafterschool.org/closures/)', CURLOPT_HTTPHEADER => array('Accept: application/json')));
  $body = curl_exec($c);
  $code = (int) curl_getinfo($c, CURLINFO_RESPONSE_CODE);
  curl_close($c);
  if (!is_string($body)) return array($code ?: 0, '');
  if ($test && $code === 200) { $j = json_decode($body, true); $body = is_array($j) && isset($j['content']) ? (string) base64_decode((string) $j['content']) : ''; }
  return array($code, $body);
}
// Whether the watch reads now: within one of the windows (months, and times in Philadelphia).
function cl_in_window(array $windows, int $now): bool {
  $ny = (new DateTime('@' . $now))->setTimezone(new DateTimeZone('America/New_York'));
  $mon = (int) $ny->format('n'); $hm = $ny->format('H:i');
  foreach ($windows as $w) {
    if (!is_array($w) || !isset($w['months'], $w['times']) || !in_array($mon, $w['months'], true)) continue;
    foreach ($w['times'] as $t) if (is_array($t) && count($t) === 2 && $hm >= $t[0] && $hm < $t[1]) return true;
  }
  return false;
}
// One read of the District's newest posts. Returns state ('ok'; 'down' when the site didn't answer; 'blind' when it
// answered with something not in the shape the watch reads), why, and the posts by what became of them: hits (a
// reading that can become an event), unplaced (looks like a closing, but the day or the schools can't be told, or the
// title is mixed), other (past, too far ahead, a day off, or about no school on the site), and titles (every post
// read, by id, for spotting a post that changed under a live event).
function cl_read(array $conf, int $now): array {
  $out = array('state' => 'ok', 'why' => '', 'looked' => 0, 'hits' => array(), 'unplaced' => array(), 'other' => array(), 'titles' => array());
  $src = isset($conf['source']) ? (string) $conf['source'] : '';
  $host = (string) parse_url($src, PHP_URL_HOST);
  if ($src === '' || $host === '') return array('state' => 'blind', 'why' => 'no address to read') + $out;
  list($code, $body) = cl_fetch($src . '?orderby=modified&order=desc&per_page=10&_fields=id,modified_gmt,link,title');
  if ($code !== 200) return array('state' => 'down', 'why' => $code ? 'the District’s site answered ' . $code : 'the District’s site didn’t answer') + $out;
  $list = json_decode($body, true);
  if (!is_array($list) || !$list || array_keys($list) !== range(0, count($list) - 1)) return array('state' => 'blind', 'why' => 'it didn’t send a list of posts') + $out;
  foreach ($list as $p) if (!is_array($p) || !isset($p['id'], $p['modified_gmt'], $p['link'], $p['title']) || !is_array($p['title']) || !isset($p['title']['rendered']) || !is_string($p['title']['rendered']) || strtotime((string) $p['modified_gmt'] . ' UTC') === false)
    return array('state' => 'blind', 'why' => 'a post came without its title, link or date') + $out;
  $today = cl_day_ny($now);
  $off = isset($conf['off']) && is_array($conf['off']) ? $conf['off'] : array();
  $schools = isset($conf['schools']) && is_array($conf['schools']) ? $conf['schools'] : array();
  foreach ($list as $p) {
    $id = (int) $p['id'];
    $title = cl_text((string) $p['title']['rendered']);
    $out['titles'][$id] = $title;
    $mod = (int) strtotime((string) $p['modified_gmt'] . ' UTC');
    if ($mod < $now - 36 * 3600) continue;   // older news; the newest changes come first
    $kind = cl_kind($title);
    if ($kind === '') continue;
    $out['looked']++;
    $link = (string) $p['link'];
    $base = array('post' => $id, 'mod' => $mod, 'title' => mb_substr($title, 0, 200, 'UTF-8'), 'link' => $link, 'kind' => $kind);
    if (!preg_match('~^https://(www\.)?' . preg_quote(preg_replace('/^www\./', '', $host), '~') . '/~', $link)) { $out['unplaced'][] = $base + array('why' => 'its link isn’t on the District’s own site'); continue; }
    if (cl_negated($title)) { $out['unplaced'][] = $base + array('why' => 'its title also says something is back to normal, or is about activities rather than school'); continue; }
    list($c2, $b2) = cl_fetch($src . '/' . $id . '?_fields=id,modified_gmt,link,title,content');
    $pj = $c2 === 200 ? json_decode($b2, true) : null;
    if (!is_array($pj) || !isset($pj['content']['rendered']) || !is_string($pj['content']['rendered'])) { $out['unplaced'][] = $base + array('why' => 'its page couldn’t be read this time'); continue; }
    $html = $pj['content']['rendered'];
    list($day, $why) = cl_date_of($title, cl_text($html), cl_day_ny($mod));
    if ($day === '') { $out['unplaced'][] = $base + array('why' => $why); continue; }
    $base['day'] = $day;
    if ($day < $today) { $out['other'][] = $base + array('why' => 'past'); continue; }
    if ($day > cl_iso_add($today, 6)) { $out['other'][] = $base + array('why' => 'more than six days ahead'); continue; }
    if (cl_weekday($day) === 0 || cl_weekday($day) === 6 || in_array($day, $off, true)) { $out['other'][] = $base + array('why' => 'not a school day'); continue; }
    $scope = cl_scope($title, $html, $schools);
    if (isset($scope['why'])) { $out['unplaced'][] = $base + array('why' => $scope['why']); continue; }
    if (empty($scope['all']) && !$scope['ids']) { $out['other'][] = $base + array('why' => 'it names ' . (int) $scope['named'] . ' schools, none of them on the site'); continue; }
    $hit = $base + array('schools' => !empty($scope['all']) ? array('*') : $scope['ids'], 'named' => !empty($scope['all']) ? 0 : (int) $scope['named']);
    $sorted = $hit['schools']; sort($sorted);
    $hit['k'] = substr(sha1($kind . '|' . $day . '|' . implode(',', $sorted) . '|' . $hit['title']), 0, 32);
    $out['hits'][] = $hit;
  }
  return $out;
}

// ----- words for the pages and the messages -----
function cl_kind_words(string $kind): string {
  $w = array('closed' => 'Schools closed', 'remote' => 'School buildings closed, classes online', 'delay' => 'Schools open late', 'early' => 'Early dismissal');
  return isset($w[$kind]) ? $w[$kind] : 'A change to the school day';
}
function cl_day_words(string $day, string $today): string {
  if ($day === $today) return 'today';
  if ($day === cl_iso_add($today, 1)) return 'tomorrow';
  return 'on ' . gmdate('D, M j', strtotime($day . ' 12:00:00 UTC'));
}
function cl_time_words(int $ts): string { return (new DateTime('@' . $ts))->setTimezone(new DateTimeZone('America/New_York'))->format('g:i a \o\n D, M j'); }
// The schools an event covers, for a page: "every school that goes by the District's calendar" or their short names.
function cl_school_words(array $ids, array $schools): string {
  if (in_array('*', $ids, true)) return 'every school that goes by the District’s calendar';
  $names = array();
  foreach ($schools as $s) if (is_array($s) && in_array((string) $s[0], $ids, true)) $names[] = (string) $s[1];
  if (count($names) <= 1) return implode('', $names);
  return implode(', ', array_slice($names, 0, -1)) . ' and ' . $names[count($names) - 1];
}
// Whether an event covers a school: every school that goes by the District's calendar for "*", or one it names.
function cl_covers(array $ids, string $school, array $schools): bool {
  if (in_array($school, $ids, true)) return true;
  if (!in_array('*', $ids, true)) return false;
  foreach ($schools as $s) if (is_array($s) && (string) $s[0] === $school) return !empty($s[3]);
  return false;
}

// On a staging copy (step S1) the District's site is never read: the watch and the dry run find nothing.
function cl_fetch(string $url): array { return array(0, ''); }


edit_open(array('decide', 'publish'));
$db = edit_db();
$can = edit_can('publish');
$csrf = hash_hmac('sha256', 'closures-form', edit_key());
$said = isset($_GET['said']) && is_string($_GET['said']) ? substr($_GET['said'], 0, 400) : '';
$focus = isset($_GET['e']) && ctype_digit((string) $_GET['e']) ? (int) $_GET['e'] : 0;
// now, or under the tests' server the moment a test names, as the API's closings clock does
$clock = PHP_SAPI === 'cli-server' && (string) getenv('PAS_TEST_PUSH') !== '' && isset($_GET['test_clock']) && ctype_digit((string) $_GET['test_clock']) ? (int) $_GET['test_clock'] : time();
function ce($v) { return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8'); }
function cwhen($t) { $d = new DateTime('@' . (int) $t); $d->setTimezone(new DateTimeZone('America/New_York')); return $d->format('D M j, g:i a'); }
// One query against the accounts database, or no rows while its tables don't exist yet (nothing has been watched).
function cq($sql, $args = array()) {
  global $db;
  if ($db === null) return array();
  try { $st = $db->prepare($sql); $st->execute($args); return $st->fetchAll(PDO::FETCH_ASSOC); } catch (Exception $e) { return array(); }
}
function cmeta($k) { $r = cq('SELECT v FROM meta WHERE k = ?', array($k)); return $r ? (string) $r[0]['v'] : ''; }

$dry = null;
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  $ok = isset($_POST['csrf']) && is_string($_POST['csrf']) && hash_equals($csrf, $_POST['csrf']);
  $do = isset($_POST['do']) && is_string($_POST['do']) ? $_POST['do'] : '';
  $id = isset($_POST['e']) ? (int) $_POST['e'] : 0;
  $msg = 'That didn’t go through. Try again.'; $tail = '';
  if ($ok && !$can) $msg = 'Your account can’t do that. It needs Publish, which only an owner has for now.';
  elseif ($ok && $do === 'dry') {
    $dry = cl_read($CL, $clock);   // read now, change nothing: the page shows what it found below
  } elseif ($ok && $do === 'recall' && $id > 0 && $db !== null) {
    $who = edit_account();
    try {
      $st = $db->prepare("UPDATE closure_events SET state = 'recalled', recalled = ?, recalled_by = ? WHERE id = ? AND state = 'live'");
      $st->execute(array($clock, $who ? $who['email'] : '', $id));
      $msg = $st->rowCount() === 1 ? 'Taken back. It’s off the closings page and the school pages now, and a correction is going to everyone it reached.' : 'That one was already taken back, or is over.';
      if ($st->rowCount() === 1) { $tail = '&sent=1'; edit_did('closure_back', (string) $id); }   // on Who did what (step A4)
    } catch (Exception $e) { $msg = 'The database couldn’t be written just now. Try again.'; }
  }
  if ($dry === null) { header('Location: ./?said=' . rawurlencode($msg) . $tail . ($id ? '&e=' . $id . '#e' . $id : ''), true, 303); exit; }
}
$today = cl_day_ny($clock);
$last = json_decode(cmeta('closures_last'), true);
$blind = cmeta('closures_blind');
$events = cq('SELECT * FROM closure_events ORDER BY id DESC LIMIT 30');
$counts = array(); foreach (cq("SELECT event_id, role, COUNT(*) AS n, SUM(fixed) AS f FROM closure_sent WHERE how NOT IN ('', 'none') GROUP BY event_id, role") as $r) $counts[(int) $r['event_id']][$r['role']] = array((int) $r['n'], (int) $r['f']);
$answered = array(); foreach (cq('SELECT event_id, COUNT(*) AS n FROM closure_answers GROUP BY event_id') as $r) $answered[(int) $r['event_id']] = (int) $r['n'];
$asked = cq('SELECT COUNT(DISTINCT user_id) AS n FROM closure_optins');
$state = !empty($CL['families']) ? 'families' : (!empty($CL['watch']) ? 'watch' : 'off');
$findWords = function ($xs) { $out = array(); foreach ((array) $xs as $x) if (is_array($x)) $out[] = $x; return $out; };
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
<title>Staging: School closings | Philly After School</title>
<meta name="description" content="What the closings watch read, what it found, and taking an alert back.">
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
  <details class="adm-menu"><summary>Menu</summary><nav aria-label="Admin pages"><?php echo admin_side('edit/closures/', '../'); ?></nav></details>
  <nav class="adm-acct" aria-label="The site and your account"><a href="../../">View the site</a><a href="../../profile/">My Profile</a><a href="../?out=1">Sign out</a></nav>
</header>
<div class="adm-frame">
  <nav class="adm-side" aria-label="Admin pages"><?php echo admin_side('edit/closures/', '../'); ?></nav>
  <main class="adm-main" id="adm-page" tabindex="-1">
    <div class="adm-head">
    <h1>School closings</h1>
    <p class="lede">What the closings watch read on the District’s site, each closing it found, who was told, and how programs answered. Taking one back takes it down at once and sends a correction to everyone it reached.</p>
    </div>
<?php if (edit_signed_in()) { $pasTeam = array(); foreach (edit_pages() as $pasP) $pasTeam[] = $pasP[0]; if ($pasTeam) echo '<script>try{localStorage.removeItem("pas-admin");localStorage.setItem("pas-team",' . json_encode(implode(',', $pasTeam)) . ')}catch(e){}</script>'; } ?>
<div class="prose stats closings" data-closures-admin>
<?php if ($said !== '') { ?><div class="panel cl-said" role="status"><p><?php echo ce($said); ?></p></div><?php } ?>
  <section class="panel">
    <h2>The watch</h2>
    <p><?php if ($state === 'off') { ?>Off. Nothing reads the District’s site. Turn on <b>The closings watch, for you only</b> on <a href="../switches/">Switches</a> to start, and <b>School closings for families and programs</b> once you trust it.<?php } elseif ($state === 'watch') { ?>On, for you only: you’re notified of each closing it finds, and no family or program is told.<?php } else { ?>On for families and programs: each closing it finds is public at once, the families who asked are told, and programs get the roll call. <?php echo $asked ? (int) $asked[0]['n'] : 0; ?> accounts have asked about a school.<?php } ?></p>
    <p class="hint">It reads <a href="<?php echo ce($CL['source']); ?>?orderby=modified&amp;order=desc&amp;per_page=10&amp;_fields=id,modified_gmt,link,title" rel="noopener">the District’s newest posts</a> every ten minutes, from 4:30 am to 10:30 pm in the school year, and takes a closing only when two reads at least <?php echo (int) $CL['confirm']; ?> minutes apart say the same thing. <a href="<?php echo ce($CL['page']); ?>" rel="noopener">The District’s protocol</a>.</p>
<?php if ($blind !== '') { ?>    <p class="cl-bad"><b>It can’t read the District’s site</b> since <?php echo ce(cwhen((int) $blind)); ?>: the site answers, but not in the shape the watch reads. No alert goes out until it can. A session can fix the reader (src/server/closures.php).</p>
<?php } ?>
<?php if (is_array($last)) { ?>    <p>Last read <?php echo ce(cwhen((int) $last['at'])); ?>: <?php echo $last['state'] === 'ok' ? ((int) $last['looked'] ? (int) $last['looked'] . ' post' . ((int) $last['looked'] === 1 ? '' : 's') . ' that looked like a closing.' : 'nothing that looks like a closing.') : ce($last['state'] === 'down' ? 'the District’s site didn’t answer (' . $last['why'] . ').' : 'it couldn’t read it (' . $last['why'] . ').'); ?></p>
<?php foreach (array('hits' => 'Waiting for its second read, or already out', 'unplaced' => 'Looked like a closing, but it couldn’t place it (nothing went out)', 'other' => 'Set aside') as $k => $h) { $xs = $findWords(isset($last[$k]) ? $last[$k] : array()); if (!$xs) continue; ?>
    <h3><?php echo ce($h); ?></h3>
    <ul><?php foreach ($xs as $x) { ?><li><a href="<?php echo ce($x['link']); ?>" rel="noopener">“<?php echo ce($x['title']); ?>”</a><?php echo $x['day'] !== '' ? ' (' . ce($x['day']) . ')' : ''; ?><?php echo $x['why'] !== '' ? ': ' . ce($x['why']) : ''; ?></li><?php } ?></ul>
<?php } } else { ?>    <p>It hasn’t read the District’s site yet.</p>
<?php } ?>
<?php if ($can) { ?>    <form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo ce($csrf); ?>"><input type="hidden" name="do" value="dry"><button class="btn" type="submit">Read the District’s site now (a dry run)</button> <button class="btn" type="button" data-cl-test>Send a test to my phone</button> <span class="hint" data-cl-said aria-live="polite"></span></form>
<?php } ?>
  </section>
<?php if ($dry !== null) { ?>
  <section class="panel cl-dry" id="dry">
    <h2>The dry run</h2>
    <p>Read <?php echo ce(cwhen($clock)); ?>. <?php echo $dry['state'] === 'ok' ? 'The District’s site answered in the shape the watch reads.' : ($dry['state'] === 'down' ? 'The District’s site didn’t answer: ' . ce($dry['why']) . '.' : 'It answered, but not in the shape the watch reads: ' . ce($dry['why']) . '. The watch would notify you once, and send nothing.'); ?> Nothing was saved and nobody was told.</p>
<?php if ($dry['state'] === 'ok') { ?>
    <p>The newest posts: <?php echo count($dry['titles']); ?>. Of them, <?php echo (int) $dry['looked']; ?> looked like a closing.</p>
    <ul><?php foreach (array_slice($dry['titles'], 0, 10, true) as $t) { ?><li>“<?php echo ce($t); ?>”</li><?php } ?></ul>
<?php foreach (array('hits' => 'Would go out after a second read', 'unplaced' => 'Would be left for you, with a notification', 'other' => 'Would be set aside') as $k => $h) { if (!$dry[$k]) continue; ?>
    <h3><?php echo ce($h); ?></h3>
    <ul><?php foreach ($dry[$k] as $x) { ?><li>“<?php echo ce($x['title']); ?>”: <?php echo ce(cl_kind_words($x['kind'])); ?><?php echo isset($x['day']) ? ', ' . ce($x['day']) : ''; ?><?php echo isset($x['schools']) ? ', ' . ce(cl_school_words($x['schools'], $CL['schools'])) : ''; ?><?php echo isset($x['why']) ? ' (' . ce($x['why']) . ')' : ''; ?></li><?php } ?></ul>
<?php } } ?>
  </section>
<?php } ?>
  <section class="panel">
    <h2>Closings found</h2>
<?php if (!$events) { ?>    <p>None yet.</p>
<?php } ?>
<?php foreach ($events as $e) { $sc = json_decode((string) $e['schools'], true) ?: array(); $c = isset($counts[(int) $e['id']]) ? $counts[(int) $e['id']] : array(); $live = $e['state'] === 'live' && $e['day'] >= $today; ?>
    <article class="cl-event<?php echo (int) $e['id'] === $focus ? ' is-focus' : ''; ?>" id="e<?php echo (int) $e['id']; ?>">
      <h3><?php echo ce(cl_kind_words((string) $e['kind'])); ?>, <?php echo ce(gmdate('D M j', strtotime($e['day'] . ' 12:00:00 UTC'))); ?>: <?php echo ce($sc === array('*') ? 'District-wide' : cl_school_words($sc, $CL['schools'])); ?></h3>
      <p>“<?php echo ce($e['sentence']); ?>” <a href="<?php echo ce($e['link']); ?>" rel="noopener">The District’s post</a>. First seen <?php echo ce(cwhen((int) $e['seen'])); ?>, out <?php echo ce(cwhen((int) $e['made'])); ?>.<?php echo (int) $e['named'] > count($sc) && $sc !== array('*') ? ' The post names ' . (int) $e['named'] . ' schools; these are the ones on the site.' : ''; ?></p>
      <p class="hint"><?php if (!(int) $e['families']) { ?>Found while families’ side was off: nobody was told.<?php } else { ?>Told: <?php echo isset($c['parent']) ? $c['parent'][0] : 0; ?> families, <?php echo isset($c['manager']) ? $c['manager'][0] : 0; ?> program managers. Programs that answered: <?php echo isset($answered[(int) $e['id']]) ? $answered[(int) $e['id']] : 0; ?>.<?php } ?></p>
<?php if ($e['state'] === 'recalled') { ?>      <p class="cl-bad">Taken back <?php echo ce(cwhen((int) $e['recalled'])); ?>. Corrections sent: <?php echo (isset($c['parent']) ? $c['parent'][1] : 0) + (isset($c['manager']) ? $c['manager'][1] : 0); ?>.</p>
<?php } elseif ($live && $can) { ?>      <form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo ce($csrf); ?>"><input type="hidden" name="do" value="recall"><input type="hidden" name="e" value="<?php echo (int) $e['id']; ?>"><button class="btn" type="submit">Take it back</button> <span class="hint">It comes off the closings page and every school page at once, and everyone it reached gets a correction.</span></form>
<?php } elseif ($live) { ?>      <p class="hint">Taking it back needs Publish.</p>
<?php } ?>
    </article>
<?php } ?>
  </section>
</div>
<script>
(function () {
  var api = '../../groups/api.php';
  var post = function (action, body) { return fetch(api + '?action=' + action, { method: 'POST', credentials: 'same-origin', headers: { 'X-PAS': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }).then(function (r) { return r.json(); }).catch(function () { return { ok: false, message: 'That didn’t go through.' }; }); };
  var said = document.querySelector('[data-cl-said]');
  var test = document.querySelector('[data-cl-test]');
  if (test) test.addEventListener('click', function () { test.disabled = true; post('closure_test').then(function (r) { test.disabled = false; if (said) said.textContent = r.ok ? 'Sent to ' + r.sent + (r.sent === 1 ? ' device.' : ' devices.') : (r.message || 'That didn’t go through.'); }); });
  // just taken back: start the corrections now rather than at the next ten-minute call
  if (/[?&]sent=1\b/.test(location.search)) post('closures_watch', { send: 1 });
})();
</script>

  </main>
</div>
<script src="../../assets/site.js?v=284dc7e0" data-edit="{&quot;js&quot;:&quot;../../assets/edit.js?v=1646bb83&quot;,&quot;send&quot;:&quot;../../edit/send.php&quot;,&quot;home&quot;:&quot;../../edit/&quot;,&quot;contact&quot;:&quot;contact@phillyafterschool.org&quot;}" data-api="../../groups/api.php"></script>
</body>
</html>
