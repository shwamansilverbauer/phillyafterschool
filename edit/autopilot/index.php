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



// What the autopilot merged (scaling plan, Phase 3): every run pull request that went live, newest first, by the
// autopilot or by hand, with what it changed (from its evidence file: the listing, the value before and after, the
// provider's page and the quote) and Undo. Undo takes back the whole pull request: GitHub makes the revert, the site's
// key merges it, and the site republishes. Where an email about the change may already have gone out, the entry says
// so, because an email can't be recalled. Generated into edit/autopilot/index.php by build.mjs, which fills in the
// marked lines (the config, the sign-in check, the GitHub helpers, the autopilot code) and lays out the page from the
// parts after /*HERO*/ and /*BODY*/; edit this file, not the copy in dist/. It opens with Decide or Publish, and Undo
// needs Publish (step A1: until step A5, only an owner has Publish).
//
// Code merges (step W1) are listed too, by title, with whether the hourly merge or a person merged each. Undo on one
// needs publish-code, which only an owner has; GitHub makes the revert the same way, and the site republishes.
//
// One that a person approved on Needs you says who (step A4: from Who did what's lines), and Undo writes a line there.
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

edit_open(array('decide', 'publish'));
$db = edit_db();
$admin = edit_can('publish');   // Undo on a run's merge
$canCode = edit_can('publish-code');   // Undo on a code merge (step W1): owners only
$ctx = array('db' => $db, 'gh' => 'gh', 'repo' => $REPO, 'branches' => $AP['branches'], 'authors' => $AP['authors'], 'allow' => $AP['allow'], 'evidenceDir' => $AP['evidenceDir'], 'site' => $SITE_URL);
$ready = $db !== null && gh_ready();
$csrf = hash_hmac('sha256', 'autopilot-form', edit_key());
$said = isset($_GET['said']) && is_string($_GET['said']) ? substr($_GET['said'], 0, 400) : '';
$confirm = isset($_GET['confirm']) ? (int) $_GET['confirm'] : 0;
function ae($v) { return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8'); }
function awhen($t) { $d = new DateTime('@' . (int) $t); $d->setTimezone(new DateTimeZone('America/New_York')); return $d->format('M j, g:i a'); }
function alabel($key) { global $LABELS; return isset($LABELS[$key]) ? $LABELS[$key] : (string) $key; }

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  $ok = isset($_POST['csrf']) && is_string($_POST['csrf']) && hash_equals($csrf, $_POST['csrf']);
  $do = isset($_POST['do']) && is_string($_POST['do']) ? $_POST['do'] : '';
  $pr = isset($_POST['pr']) ? (int) $_POST['pr'] : 0;
  $msg = 'That didn’t go through. Try again.'; $jump = '';
  $isCode = false;
  if ($pr > 0 && $db !== null && ap_db($db)) { try { $st = $db->prepare('SELECT kind FROM ap_prs WHERE pr = ?'); $st->execute(array($pr)); $isCode = $st->fetchColumn() === 'code'; } catch (Exception $e) { $isCode = false; } }
  if ($ok && $do === 'undo' && $isCode && !$canCode) $msg = 'Your account can’t undo a code merge. That needs Publish code, which only an owner has.';
  elseif ($ok && $do === 'undo' && !$isCode && !$admin) $msg = 'Your account can’t undo a merge. Undo needs Publish, which only an owner has for now.';
  elseif ($ok && !$ready) $msg = 'GitHub can’t be reached from here: the key file is missing on the server.';
  elseif ($ok && $do === 'undo' && $pr > 0) {
    if (!gh_allowed('needs-write', 30)) $msg = 'That’s a lot of changes in one hour. Wait a little and try again.';
    else { list($done, $msg) = $did = ap_undo($ctx, $pr); edit_did_pr($isCode ? 'code_undo' : 'run_undo', $pr, $did); $jump = '#pr-' . $pr; }
  } elseif ($ok && $do === 'sync') {
    if (!gh_allowed('needs-sync', 20)) $msg = 'That’s a lot of looks in one hour. Wait a little.';
    else { $s = ap_sync($ctx, true); $msg = $s['state'] === 'synced' ? 'Looked at GitHub just now.' : 'GitHub couldn’t be read (' . (isset($s['why']) ? $s['why'] : $s['state']) . ').'; }
  }
  header('Location: ./?said=' . rawurlencode($msg) . $jump, true, 303);
  exit;
}

if ($ready) { ap_sync($ctx); ap_undo_check($ctx); }
$merges = $db !== null ? ap_merges($db, 40) : array();
$approved = did_approved($db, array_map(function ($m) { return (int) $m['pr']; }, $merges));   // pull request => who approved it on Needs you
$synced = $db !== null ? (int) ap_meta($db, 'ap_synced') : 0;
$why = $db !== null ? ap_meta($db, 'ap_why') : '';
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
<title>Staging: What the autopilot merged | Philly After School</title>
<meta name="description" content="Every merge the autopilot made, with Undo.">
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
  <details class="adm-menu"><summary>Menu</summary><nav aria-label="Admin pages"><?php echo admin_side('edit/autopilot/', '../'); ?></nav></details>
  <nav class="adm-acct" aria-label="The site and your account"><a href="../../">View the site</a><a href="../../profile/">My Profile</a><a href="../?out=1">Sign out</a></nav>
</header>
<div class="adm-frame">
  <nav class="adm-side" aria-label="Admin pages"><?php echo admin_side('edit/autopilot/', '../'); ?></nav>
  <main class="adm-main" id="adm-page" tabindex="-1">
    <div class="adm-head">
    <h1>What the autopilot merged</h1>
    <p class="lede">Every pull request that went live, newest first: the runs’, with what each changed and the quote from the provider’s own page, and code, by its title. Undo takes back the whole pull request, and the site republishes in a few minutes.</p>
    </div>
<?php if (edit_signed_in()) { $pasTeam = array(); foreach (edit_pages() as $pasP) $pasTeam[] = $pasP[0]; if ($pasTeam) echo '<script>try{localStorage.removeItem("pas-admin");localStorage.setItem("pas-team",' . json_encode(implode(',', $pasTeam)) . ')}catch(e){}</script>'; } ?>
<div class="prose stats needs" data-autopilot-page>
<?php if ($said !== '') { ?><p class="flag"><?php echo ae($said); ?></p><?php } ?>
  <form method="post" action="./" class="actions needs-sync"><input type="hidden" name="csrf" value="<?php echo ae($csrf); ?>">
    <span class="hint"><?php if (!$ready) { ?>GitHub can’t be read from here: the key file is missing on the server.<?php } elseif ($synced > 0) { ?>Looked at GitHub <?php echo ae(awhen($synced)); ?>.<?php if ($why !== '') { ?> <b>The last look failed (<?php echo ae($why); ?>).</b><?php } ?><?php } else { ?>Not looked at GitHub yet.<?php } ?></span>
    <?php if ($ready) { ?><button class="btn" type="submit" name="do" value="sync">Look again</button><?php } ?>
  </form>
  <p class="hint">An email that already went out can’t be recalled. Each entry says when one may have: an answer to whoever sent the item in, or the morning date, note and new-school emails.</p>
  <?php if (!$merges) { ?><p class="hint">No pull request has been merged since this page began keeping track.</p><?php } ?>
  <?php foreach ($merges as $m) { $mails = ap_emailed($db, $m); $bot = $m['merged_by'] === AP_BOT; $code = isset($m['kind']) && $m['kind'] === 'code'; $canUndo = $code ? $canCode : $admin; ?><div class="panel needs-item" id="pr-<?php echo (int) $m['pr']; ?>">
    <h3><?php if ($code) { ?><span class="ap-kind">Code</span> <?php } ?><?php echo ae($m['title']); ?></h3>
    <p class="hint">#<?php echo (int) $m['pr']; ?> · <code><?php echo ae($m['branch']); ?></code> · merged <?php echo ae(awhen($m['merged'])); ?> <?php echo $code ? ($bot ? 'by the hourly merge' : 'by a person') : ($bot ? 'by the autopilot' : 'by hand'); ?><?php if (!$bot && isset($approved[(int) $m['pr']])) { ?>, approved on Needs you by <b><?php echo ae($approved[(int) $m['pr']]); ?></b><?php } ?> · <a href="https://github.com/<?php echo ae($REPO); ?>/pull/<?php echo (int) $m['pr']; ?>" rel="noopener" target="_blank">on GitHub</a></p>
    <?php if ((int) $m['undone'] > 0) { ?><p class="flag"><b>Undone</b> <?php echo ae(awhen($m['undone'])); ?>, by <a href="https://github.com/<?php echo ae($REPO); ?>/pull/<?php echo (int) $m['undo_pr']; ?>" rel="noopener" target="_blank">#<?php echo (int) $m['undo_pr']; ?></a>.</p><?php } elseif ((int) $m['undo_pr'] > 0) { ?><p class="flag">An undo is waiting to merge: <a href="https://github.com/<?php echo ae($REPO); ?>/pull/<?php echo (int) $m['undo_pr']; ?>" rel="noopener" target="_blank">#<?php echo (int) $m['undo_pr']; ?></a>.</p><?php } ?>
    <?php if ((int) $m['evidence'] === 1 && $m['list']) { ?>
    <ul class="ap-changes"><?php foreach (array_slice($m['list'], 0, 12) as $c) { ?><li><b><?php echo ae(alabel($c['listing'])); ?></b> · <code><?php echo ae($c['path'] === '' ? '(the whole listing)' : $c['path']); ?></code>: <?php echo ae($c['old'] === '' ? '(nothing)' : $c['old']); ?> → <b><?php echo ae($c['new'] === '' ? '(nothing)' : $c['new']); ?></b><?php if ($c['quote'] !== '') { ?><blockquote><?php echo ae($c['quote']); ?></blockquote><?php } ?><?php if ($c['source'] !== '') { ?><span class="hint">From <a href="<?php echo ae($c['source']); ?>" rel="noopener nofollow" target="_blank"><?php echo ae($c['source']); ?></a></span><?php } ?></li><?php } ?></ul>
    <?php if (count($m['list']) > 12) { ?><details><summary>And <?php echo count($m['list']) - 12; ?> more</summary><ul class="ap-changes"><?php foreach (array_slice($m['list'], 12) as $c) { ?><li><b><?php echo ae(alabel($c['listing'])); ?></b> · <code><?php echo ae($c['path']); ?></code>: <?php echo ae($c['old'] === '' ? '(nothing)' : $c['old']); ?> → <b><?php echo ae($c['new'] === '' ? '(nothing)' : $c['new']); ?></b></li><?php } ?></ul></details><?php } ?>
    <?php } elseif ($code) { ?><p class="hint">A code change: what it touched, and anything the gate held, is in the gate’s comment on GitHub.</p>
    <?php } elseif ((int) $m['evidence'] === -1) { ?><p class="hint">No evidence file: it came before evidence files began<?php echo (int) $m['changes'] > 0 ? ', or it had nothing a quote could vouch for. The gate counted ' . (int) $m['changes'] . ' change' . ((int) $m['changes'] === 1 ? '' : 's') . '.' : '.'; ?> Open it on GitHub to see each one.</p>
    <?php } else { ?><p class="hint">What it changed hasn’t been read from GitHub yet. It will be on the next look.</p><?php } ?>
    <?php foreach ($mails as $line) { ?><p class="hint">✉ <?php echo ae($line); ?></p><?php } ?>
    <?php if ($canUndo && $ready && (int) $m['undone'] === 0) { ?>
      <?php if ($confirm === (int) $m['pr']) { ?><form method="post" action="./" class="panel needs-confirm"><input type="hidden" name="csrf" value="<?php echo ae($csrf); ?>"><input type="hidden" name="pr" value="<?php echo (int) $m['pr']; ?>">
        <p><b>Undo #<?php echo (int) $m['pr']; ?>?</b> Everything it changed<?php echo (int) $m['evidence'] === 1 && $m['list'] ? ' (' . count($m['list']) . ' change' . (count($m['list']) === 1 ? '' : 's') . ')' : ''; ?> goes back to how it was before, and the site republishes in a few minutes.<?php if ($mails) { ?> Emails already sent stay sent.<?php } ?></p>
        <div class="actions"><button class="btn primary" type="submit" name="do" value="undo">Yes, undo it</button><a class="btn" href="./#pr-<?php echo (int) $m['pr']; ?>">Keep it</a></div>
      </form><?php } else { ?><p class="actions"><a class="btn" href="./?confirm=<?php echo (int) $m['pr']; ?>#pr-<?php echo (int) $m['pr']; ?>">Undo…</a></p><?php } ?>
    <?php } ?>
  </div><?php } ?>
  <p><a class="btn" href="../needs/">Needs you</a> <a class="btn" href="../">Back to editing</a></p>
</div>

  </main>
</div>
<script src="../../assets/site.js?v=284dc7e0" data-edit="{&quot;js&quot;:&quot;../../assets/edit.js?v=1646bb83&quot;,&quot;send&quot;:&quot;../../edit/send.php&quot;,&quot;home&quot;:&quot;../../edit/&quot;,&quot;contact&quot;:&quot;contact@phillyafterschool.org&quot;}" data-api="../../groups/api.php"></script>
</body>
</html>
