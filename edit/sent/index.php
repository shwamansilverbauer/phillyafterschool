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



// Emails out (/edit/sent/, step A2 of the master plan; docs/emails.md, "Emails out"): what went out in the last 60
// days, by which sender, and what tomorrow morning's email will say for a school or a listing. Four blocks: the site's
// own emails (each one by the name it has on The site's emails, sent and refused by day, from the "sent:<id>" and
// "failed:<id>" counts its mailer keeps), the morning and Sunday emails Klaviyo sends (the totals the morning job hands
// the site), outreach (the mailbox script's sender, while it is on), and phone notifications. Numbers only: never who,
// and never an email's words (the site keeps no copy of any email it sent). Opens with Emails, like The site's emails.
// Generated into edit/sent/index.php by build.mjs, which fills in the marked lines (the config with every email's id
// and name, the sign-in check, and the API's own push_due(), push_note(), push_ahead(), push_space() and push_feed() for "Tomorrow
// morning") and lays out the page from the parts after /*HERO*/ and /*BODY*/; edit this file, not the copy in dist/.
$TO = "contact@phillyafterschool.org";
$SITE = "Philly After School";
$SITE_URL = "https://staging.phillyafterschool.org";
$REPO = "shwamansilverbauer/phillyafterschool";
$AP = json_decode('{"branches":["queue-","new-schools-","camps-","weekly-","monthly-check-","manager-edit-","manager-event-"],"authors":["shwamansilverbauer"],"allow":["data/programs.json","data/schools.json","data/camps.json","data/geo.json","data/reading.json","data/news.json","data/school-dates.json","data/reviews.json","data/events.json"],"evidenceDir":"evidence/"}', true);
$EVENTS_ON = true;
$EVENTS_IMPORT = true;
$GROUP_WHO = true;
$LABELS = json_decode('{"p:test-listing-premium":"Test Listing (Premium)","p:test-listing-free":"Test Listing (Free)","p:imagine-that-philly":"Imagine That Philly","p:nebinger-clubs":"School clubs and teams at Nebinger","p:girls-on-the-run":"Girls on the Run","p:soccer-shots-bache-martin":"Soccer Shots at Bache-Martin","p:fairmount-mountain-bike-team":"Fairmount Mountain Bike Team at Bache-Martin","p:beat-the-streets-wrestling":"Beat the Streets wrestling (middle school)","p:philadelphia-city-rowing":"Philadelphia City Rowing (middle school)","p:nebinger-arts-partners":"Arts partners and Science Olympiad at Nebinger","p:meredith-clubs":"Meredith after-school clubs","p:coppin-clubs":"School clubs and ensembles at Coppin","p:zhang-sah":"Zhang Sah","p:zhang-sah-mt-airy":"Zhang Sah (Mt. Airy)","p:jordan-family-learning-center":"Jordan Family Learning Center","p:shot-tower-rec":"Shot Tower Recreation Center","p:chew-playground":"Chew Playground","p:wharton-square-playground":"Wharton Square Playground","p:disilvestro-playground":"DiSilvestro Playground","p:francisville-rec":"Francisville Playground & Rec Center","p:clemente-playground":"Clemente Playground","p:rumph-rec":"Rumph Recreation Center","p:mount-airy-playground":"Mount Airy Playground","p:marian-anderson-rec":"Marian Anderson Recreation Center","p:capitolo-playground":"Capitolo Playground","p:markward-playground":"Markward Playground","p:philly-inmovement":"Philly InMovement: MOVE After School","p:settlement-kaleidoscope-plus":"Settlement Music School: Kaleidoscope Plus","p:philly-art-center-qv":"Philly Art Center, Queen Village","p:old-pine":"The NeighborHub","p:parent-infant-center":"Parent Infant Center After School Center","p:butchers-sew-shop":"Butcher’s Sew Shop Junior","p:mister-johns-music":"Mister John’s Music","p:music-theatre-philly":"Music Theatre Philly","p:arden-drama-school":"Arden Drama School","p:walnut-street-theatre-school":"Walnut Street Theatre School","p:coco-academy":"CoCo Academy","p:queen-and-rook":"Queen & Rook Game Cafe","p:everland-homework-club":"Homework Club at Everland","p:beehive-at-bok":"Beehive at Bok","p:dandelion-after-school":"Dandelion After School","p:code-ninjas-south-philly":"Code Ninjas (South Philly)","p:brilliant-minds":"Brilliant Minds","p:early-childhood-environment":"Early Childhood Environment","p:principal-academy":"Principal Academy","p:little-shepherds":"Little Shepherds Christian Learning Center","p:movemakers":"MoveMakers Philly","p:kids-on-12th":"Kids on 12th","p:columbus-square-rec":"Columbus Square Recreation Center","p:hawthorne-cultural-center":"Hawthorne Cultural Center","p:starr-garden-rec":"Starr Garden Recreation Center","p:palumbo-rec":"Palumbo Recreation Center","p:mighty-writers-el-futuro":"Mighty Writers El Futuro","p:free-library-leap":"Free Library LEAP","p:fleisher-art-memorial":"Fleisher Art Memorial","p:makom-community":"Makom Community","p:vare-washington-edey":"Extended Day, Extended Year at Vare-Washington","p:childs-edey":"Extended Day, Extended Year at Childs","p:vare-washington-clubs":"School clubs and teams at Vare-Washington","p:sunrise-mccall":"Sunrise of Philadelphia at McCall","p:sunrise-stanton":"Sunrise of Philadelphia at Stanton","p:mccall-clubs":"McCall clubs and teams","p:sawubona-creativity-project":"Sawubona Creativity Project","p:playarts-day-camps":"PlayArts day camps","p:philly-rock-gym-day-camps":"Philadelphia Rock Gym","p:skate-the-foundry":"Skate The Foundry","p:pafa-saturday-art":"PAFA Saturday Studio Art","p:moore-young-artists-workshop":"Moore Young Artists Workshop","p:philadelphia-museum-of-art-kids":"Philadelphia Museum of Art: Art Kids Classes","p:made-institute-sunday-sewing":"MADE Institute: Sunday Sewing","p:made-institute-after-school":"MADE Institute: After School Fashion Club","p:rock-school-for-dance":"The Rock School for Dance Education","p:koresh-school-of-dance":"Koresh School of Dance","p:school-of-philadelphia-ballet":"School of Philadelphia Ballet","p:zazz-dance":"ZAZZ","p:ics-21st-century":"21st Century Community Learning Center at ICS at Independence Charter","p:beacon-center":"Beacon Center for Children: After-School Program","p:evolve-dance":"Evolve Dance","p:martial-posture":"Martial Posture After School","p:yous-fitfulness":"Yous “Fitfulness” After-School","p:temple-music-prep-cmsp":"Temple Music Prep: Community Music Scholars","p:wissahickon-skating-club":"Wissahickon Skating Club","p:penn-ice-rink":"Penn Ice Rink","p:starfinder-saturday-soccer":"Starfinder: Saturday soccer","p:franklin-institute-pacts":"The Franklin Institute: PACTS","p:macguffin-theatre":"MacGuffin Theatre & Film Company","p:philadelphia-dance-academy":"The Philadelphia Dance Academy","p:sunrise-kirkbride":"Sunrise of Philadelphia at Kirkbride","p:sunrise-key":"Sunrise of Philadelphia at Key","p:kirkbride-clubs":"Kirkbride clubs and teams","p:sunrise-southwark":"Sunrise of Philadelphia at Southwark","p:southwark-clubs":"Southwark clubs and teams","p:stanton-clubs":"School clubs and teams at Stanton","p:marian-anderson-clubs":"School clubs and teams at Marian Anderson","p:childs-clubs":"School clubs and teams at Childs","p:bache-martin-clubs":"School clubs and teams at Bache-Martin","p:greenfield-clubs":"School clubs and teams at Greenfield","p:east-passyunk-rec":"East Passyunk Community Center","p:philadelphia-martial-arts-academy":"Philadelphia Martial Arts Academy","p:fitness-alive-south-philly":"Fitness Alive: swim lessons in South Philly","p:christian-street-ymca":"Christian Street YMCA","p:hudson-table-philadelphia":"Hudson Table","p:rizzo-rink":"Rizzo Rink","p:flips-4-kidz":"Flips 4 Kidz","p:equilibrium-dance-academy":"Equilibrium Dance Academy","p:blue-chip-flag-south-philadelphia":"Blue Chip Flag football, South Philadelphia","p:kumon-south-philadelphia":"Kumon Math & Reading Center of South Philadelphia","p:pennsport-school-of-dance":"Pennsport School of Dance","p:philly-pack":"Philly PACK","p:magic-gardens-family-jams":"Philadelphia’s Magic Gardens: Family Jams","p:phield-house":"Phield House","p:philadelphia-school-of-circus-arts":"Philadelphia School of Circus Arts","p:schuylkill-center":"The Schuylkill Center for Environmental Education","p:flipout-productions":"FlipOut Productions","p:elite-sports-factory":"Elite Sports Factory","p:movement-callowhill":"Movement Callowhill","p:the-philadelphia-school":"Camp TPS at The Philadelphia School","p:nlarts":"NLArts","p:philadelphia-youth-basketball":"Philadelphia Youth Basketball","p:awbury-arboretum":"Awbury Arboretum","p:skilladelphia":"Skilladelphia","p:philly-art-center-mt-airy":"Philly Art Center, Mt. Airy","p:philly-art-center-fairmount":"Philly Art Center (Fairmount)","p:uykq-after-care":"Urban Youth King & Queens (UYKQ) After-School","p:byers-after-school":"Russell Byers Charter School: After School Program","p:cpa-robert-morris":"Caring People Alliance at Robert Morris","p:morris-clubs":"School clubs at Robert Morris","p:water-tower-rec":"Water Tower Recreation Center","p:mastermindz-thomas":"Mastermindz Aftercare at Mastery Thomas","p:safehaven-thomas":"SafeHaven Aftercare at Mastery Thomas","p:bgc-emlen":"Boys & Girls Club at Emlen","p:emlen-clubs":"School clubs at Emlen","p:legacy-champions-on-the-rise":"LEGACY Champions on the Rise at Wright","p:sbnp-wright":"Shoot Basketballs NOT People: After School at Wright","p:zhang-sah-school-based":"Zhang Sah School-Based Programs","p:iac-edmonds":"Indochinese American Council (IAC) Afterschool at Edmonds","p:ymwic-edmonds":"Young Men and Women In Charge (YMWIC) at Edmonds","p:mander-playground":"Mander Playground","p:gathers-rec":"Gathers Recreation Center","p:happy-hollow-playground":"Happy Hollow Playground","p:ela-willard":"Early Life Academy at Willard","p:wes-willard":"WES Health: WLCAS at Willard","p:uacs-lea":"UACS After-School Program at Lea","p:safe-haven-rhoads":"Safe Haven IV at Rhoads","p:rebel-tumblers-rhoads":"Rebel Arts Movement: Rebel Tumblers at Rhoads","p:ymca-juniata-park":"YMCA OST School Program at Juniata Park","p:asas-juniata-park":"After-School All-Stars at Juniata Park","p:bgc-greenberg":"Boys & Girls Club at Greenberg","p:philly-kidz-greenberg":"Philly KiDZ Initiative at Greenberg","p:pennypack-environmental-center":"Pennypack Environmental Center: Afterschool Adventures","p:gpca-fell":"GPCA Out of School Time at Fell","p:ace-locke":"Community Council ACE Program at Locke","p:ela-richmond":"Early Life Academy at Richmond","p:ela-webster":"Early Life Academy at Webster","p:webster-clubs":"After-school clubs at Webster","p:bgc-stephen-girard":"Boys & Girls Club at Stephen Girard","p:bgc-mifflin":"Boys & Girls Club at Mifflin","p:cpa-south-bgc":"Caring People Alliance: South Philadelphia Boys & Girls Club","p:lee-cultural-center":"Lee Cultural Center","p:cohocksink-rec":"Cohocksink Recreation Center","p:ymca-dunbar":"YMCA Out of School Time at Dunbar","p:catholic-charities-cayuga":"Catholic Charities OST at Cayuga","p:catholic-charities-mayfair":"Catholic Charities OST at Mayfair","p:bgc-bayard-taylor":"Boys & Girls Club at Bayard Taylor","p:xiente-moffet":"Xiente After Care at Moffet","p:al-bustan-moffet":"Al-Bustan Drumming at Moffet","p:philly-kidz-anne-frank":"Philly KiDZ Initiative at Anne Frank","p:dendy-rec":"Dendy Recreation Center","p:hunting-park-rec":"Hunting Park Recreation Area","p:towey-playground":"Towey Playground","p:ymca-kelley":"YMCA Out of School Time at Kelley","p:ymca-gideon":"YMCA Out of School Time at Gideon","p:ymca-blaine":"YMCA Out of School Time at Blaine","p:ymca-hopkinson":"YMCA Out of School Time at Hopkinson","p:kelley-clubs":"School clubs and teams at Kelley","p:gideon-clubs":"School clubs and teams at Gideon","p:blaine-clubs":"School clubs and teams at Blaine","p:hopkinson-clubs":"School clubs and teams at Hopkinson","p:penn-alexander-clubs":"School clubs and teams at Penn Alexander","p:gpca-steel":"GPCA After School at Steel","p:steel-clubs":"School clubs and teams at Steel","p:ad-prima-clubs":"School clubs and teams at Ad Prima","p:pyn-conwell":"PYN AIM Afterschool at Conwell","p:lets-dance-conwell":"Philadelphia Ballet: Let’s Dance at Conwell","p:conwell-clubs":"School clubs and teams at Conwell","p:ecs-mya":"Episcopal Community Services: After School at MYA","p:auni-cooking-club":"AUNI after-school cooking club (Netter Center) at MYA","p:mya-clubs":"School clubs and teams at MYA","p:ace-martha-washington":"Community Council ACE Program at Martha Washington","p:ace-rhoads":"Community Council ACE Program at Rhoads","p:dance-exchange-olney":"Dance Exchange at Olney at Olney Elementary","p:martha-washington-clubs":"School clubs and teams at Martha Washington","p:playarts-afterschool":"PlayArts AfterSchool","p:fishtown-rec":"Fishtown Recreation Center","p:shissler-rec":"Shissler Recreation Center","p:stem-prep":"STEM Prep: After-School STEM","p:adaire-clubs":"School clubs and teams at Adaire","p:community-academy-clubs":"School clubs and teams at Community Academy","p:change-4-a-dollar-mastery-prep":"Change 4 A Dollar at Mastery Prep","p:mastery-prep-clubs":"School clubs and teams at Mastery Prep","p:gamp-clubs":"School clubs and teams at GAMP","p:aspira-acap-esperanza":"ASPIRA Children’s Achievement Program at Esperanza at Esperanza Elementary","p:aspira-hostos":"Hostos After School Program (ASPIRA)","p:hostos-clubs":"After-school sports clubs at Hostos","p:esperanza-elementary-clubs":"School clubs and teams at Esperanza Elementary","p:baywaycares-mastery-cleveland":"Baywaycares at Mastery Cleveland","p:mastery-cleveland-clubs":"School clubs and teams at Mastery Cleveland","p:asas-mcdaniel":"After-School All-Stars at McDaniel","p:brooklyn-robot-foundry-mcdaniel":"Brooklyn Robot Foundry at McDaniel","p:brooklyn-robot-foundry-fundays":"Brooklyn Robot Foundry: Foundry Fundays (East Falls)","p:sunrise-blankenburg":"Sunrise of Philadelphia at Blankenburg","p:blankenburg-clubs":"School clubs and programs at Blankenburg","p:gla-southwest-clubs":"School sports at GLA Southwest","p:hackett-clubs":"School clubs and activities at Hackett","p:uacs-hamilton":"UACS After-School Program at Hamilton","p:hamilton-clubs":"School sports and teams at Hamilton","p:christy-rec":"Christy Recreation Center","p:baywaycares-mastery-harrity":"Baywaycares at Mastery Harrity","p:mastery-harrity-clubs":"School clubs and teams at Mastery Harrity","p:right-at-school-ethel-allen":"Right At School at Dr. Ethel Allen","p:ethel-allen-clubs":"School clubs and teams at Ethel Allen","p:joshuas-academy-mastery-wister":"Joshua’s Academy at Mastery Wister","p:mastery-wister-clubs":"School clubs and teams at Mastery Wister","p:girls-inc-heston":"Girls Inc. H.Y.P.E. at Heston","p:heston-clubs":"School clubs and teams at Heston","p:sunrise-mcmichael":"Sunrise of Philadelphia at McMichael","p:sunrise-powel":"Sunrise of Philadelphia at Powel","p:mcmichael-clubs":"School clubs and programs at McMichael","p:squashsmarts":"SquashSmarts","p:miles-mack-playground":"Miles Mack Playground","p:cora-northwood":"YouthCOR at Northwood","p:northwood-clubs":"School clubs and sports at Northwood","p:uacs-comegys":"UACS After-School Program at Comegys","p:comegys-clubs":"School sports at Comegys","p:baywaycares-mastery-clymer":"Baywaycares at Mastery Clymer","p:mastery-clymer-clubs":"School clubs and teams at Mastery Clymer","p:harlem-lacrosse-olney":"Harlem Lacrosse at Olney Elementary","p:cora-olney":"CORA Services before and after care at Olney at Olney Elementary","p:ziehler-playground":"Ziehler Playground","p:sunrise-bluford":"Sunrise of Philadelphia at Bluford","p:legacy-mcclure":"LEGACY Champions on the Rise at McClure","p:belmont-academy-ost":"Belmont Academy after school (OST)","p:greener-partners-belmont-academy":"Greener Partners at Belmont Academy","p:belmont-charter-ost":"Belmont Charter after school (OST)","p:catharine-clubs":"School clubs and partners at Catharine","p:mcclure-clubs":"School clubs and partners at McClure","p:bluford-clubs":"School clubs, teams and partners at Bluford","p:mccreesh-playground":"McCreesh Playground","p:sunrise-bryant":"Sunrise of Philadelphia at Bryant","p:bryant-clubs":"School clubs and partners at Bryant","p:ecs-add-b-anderson":"Episcopal Community Services: After School at Add B. Anderson","p:add-b-anderson-clubs":"School clubs and partners at Add B. Anderson","p:ymca-rhodes":"YMCA Out of School Time at Rhodes","p:rhodes-clubs":"School clubs and teams at Rhodes","p:shuler-playground":"Shuler Playground","p:ymca-duckrey":"YMCA Out of School Time at Duckrey","p:duckrey-clubs":"School teams and after-school programs at Duckrey","p:winchester-playground":"Winchester Playground","p:ymca-potter-thomas":"YMCA Out of School Time at Potter-Thomas","p:potter-thomas-clubs":"School clubs and partners at Potter-Thomas","p:mastermindz-mastery-mann":"Mastermindz Aftercare at Mastery Mann","p:mastery-mann-clubs":"School clubs and teams at Mastery Mann","p:mastermindz-mastery-smedley":"Mastermindz Aftercare at Mastery Smedley","p:mastery-smedley-clubs":"School clubs and teams at Mastery Smedley","p:tacony-clubs":"School clubs and teams at Tacony Academy","p:north-light-kidzone":"North Light KidZone","p:dobson-clubs":"School clubs and teams at Dobson","p:roxy-after-school":"Roxy After-School Program","p:shawmont-clubs":"School clubs and partners at Shawmont","p:ymca-base-fitzpatrick":"YMCA Before & After School Enrichment at Fitzpatrick","p:pyn-fitzpatrick":"PYN AIM Afterschool at Fitzpatrick","p:fitzpatrick-clubs":"School clubs at Fitzpatrick","p:launch-philly-dick":"Launch Philly Creative Kids at William Dick","p:dick-partners":"School partners at William Dick","p:as-jenks-clubs":"School clubs at A.S. Jenks","p:cyba-basketball":"CYBA Free After School Sports Program at William Dick","p:sunrise-bregy":"Sunrise of Philadelphia at Bregy","p:bregy-clubs":"School clubs and partners at Bregy","p:launch-philly-peirce":"Launch Philly at Peirce","p:peirce-clubs":"School clubs and partners at Peirce","p:methodist-services-welsh":"Methodist Services after school at Welsh","p:welsh-partners":"School partners at Welsh","p:fell-partners":"School partners at Fell","p:pyb-mifflin":"Philadelphia Youth Basketball at Mifflin","p:bayard-taylor-partners":"School partners at Bayard Taylor","p:legacy-oec":"LEGACY Champions on the Rise at OEC","p:oec-clubs":"School clubs, teams and partners at OEC","p:legacy-pennell":"LEGACY Champions on the Rise at Pennell","p:pennell-clubs":"School clubs and partners at Pennell","p:right-at-school-prince-hall":"Right At School at Prince Hall","p:prince-hall-clubs":"School clubs and partners at Prince Hall","p:mural-arts-lamberton":"Mural Arts after school at Lamberton","p:lamberton-clubs":"School clubs and partners at Lamberton","p:yalc-ellwood":"Young Achievers Learning Center at Ellwood","p:ellwood-clubs":"School clubs at Ellwood","p:ymca-hartranft":"YMCA Out of School Time at Hartranft","p:hartranft-clubs":"School clubs and teams at Hartranft","p:sunrise-barry":"Sunrise of Philadelphia at Barry","p:barry-clubs":"School clubs and partners at Barry","p:ymca-sheppard":"YMCA Out of School Time at Sheppard","p:sheppard-clubs":"School programs at Sheppard","p:bgc-ludlow":"Boys & Girls Club at Ludlow","p:ludlow-clubs":"School clubs, teams and partners at Ludlow","p:girard-partners":"School partners at Stephen Girard","p:hackett-partners":"After-school programs the school names at Hackett","p:baywaycares-northwood":"Baywaycares at Northwood","p:green-woods-clubs":"After-school clubs and teams at Green Woods","p:sunrise-morton":"Sunrise of Philadelphia at Morton","p:morton-clubs":"School clubs and teams at Morton","p:new-foundations-paw-pals":"Paw Pals Aftercare at New Foundations","p:new-foundations-clubs":"School teams at New Foundations","p:bgc-ben-franklin":"Boys & Girls Club at Ben Franklin","p:bgc-sullivan":"Boys & Girls Club at Sullivan","p:bgc-forrest":"Boys & Girls Club at Forrest","p:methodist-services-farrell":"Methodist Services after school at Farrell","p:methodist-services-gompers":"Methodist Services after school at Gompers","p:al-bustan-farrell":"Al-Bustan Arab Arts at Farrell","p:occcda-carnell":"OCCCDA After School at Carnell","p:yalc-carnell":"Young Achievers Learning Center at Carnell","p:tarken-rec":"Tarken Recreation Center","p:carmella-playground":"Carmella Playground","p:gambrel-playground":"Gambrel Playground","p:russo-park":"Russo Park","p:ben-franklin-clubs":"School clubs and partners at Ben Franklin","p:sullivan-clubs":"School clubs and partners at Sullivan","p:farrell-clubs":"School clubs and partners at Farrell","p:forrest-clubs":"School clubs and partners at Forrest","p:carnell-clubs":"School partners at Carnell","p:bgc-solis-cohen":"Boys & Girls Club at Solis-Cohen","p:cora-jh-brown":"YouthCOR before and after care at J.H. Brown","p:jh-brown-clubs":"School clubs and teams at J.H. Brown","p:penrose-clubs":"School clubs, music and teams at Penrose","p:iac-cooke":"Indochinese American Council (IAC) Afterschool at Cooke","p:pyn-cooke":"PYN AIM Afterschool at Cooke","p:pal-tilden":"PAL Center at Tilden","p:tilden-clubs":"School clubs and teams at Tilden","p:ad-prima-overbrook-clubs":"School clubs and teams at Ad Prima Overbrook","p:beyond-basic-learning-academy":"Beyond Basic Learning Academy","p:wcs-after-school":"Wissahickon Charter After School Program","p:wcs-sports-clubs":"School sports and extracurricular activities","p:phillys-got-dance":"Philly’s Got Dance","p:action-karate-south-philly":"Action Karate South Philadelphia","p:ycca":"Young Children’s Center for the Arts (YCCA)","p:musicologie-center-city":"Musicologie Center City","p:allens-lane-art-center":"Allens Lane Art Center","p:yalc-pollock":"Young Achievers Learning Center at Pollock","p:pollock-clubs":"School after-school activities at Pollock","c:philly-art-center":"Philly Art Center (summer camp)","c:fleisher-art-memorial-camp":"Fleisher Art Memorial (summer camp)","c:mister-johns-music-camp":"Mister John’s Music (summer camp)","c:music-theatre-philly-camp":"Music Theatre Philly (summer camp)","c:movemakers-camp":"MoveMakers Philly (summer camp)","c:christian-street-ymca-day-camp":"Christian Street YMCA summer camp (summer camp)","c:yous-fitfulness-summer-camp":"Yous Fitfulness & Mindfulness Summer Camp (summer camp)","c:queen-and-rook-camp":"Queen & Rook Game Cafe (summer camp)","c:west-philadelphia-ymca-day-camp":"West Philadelphia YMCA summer camp (summer camp)","c:columbia-north-ymca-day-camp":"Columbia North YMCA summer camp (summer camp)","c:parent-infant-center-summer-camp":"Parent Infant Center summer camp (summer camp)","c:philadelphia-city-rowing-camp":"Philadelphia City Rowing learn-to-row camp (summer camp)","c:parks-and-rec-camps":"Philadelphia Parks & Recreation day camps (summer camp)","c:parks-and-rec-art-camp":"Philadelphia Parks & Recreation Visual Arts Summer Camp (summer camp)","c:theatre-horizon-woodmere":"Theatre Horizon drama camp at Woodmere (summer camp)","c:butchers-sew-shop-camp":"Butcher’s Sew Shop Junior (summer camp)","c:clay-studio-camp":"The Clay Studio (summer camp)","c:pafa-camp":"PAFA summer art camp (summer camp)","c:moore-young-artists":"Moore College of Art & Design youth courses (summer camp)","c:school-of-rock-philadelphia":"School of Rock Philadelphia (summer camp)","c:arden-summer-camp":"Arden Drama School (summer camp)","c:camp-walnut":"Camp Walnut at Walnut Street Theatre (summer camp)","c:macguffin-camps":"MacGuffin Theatre & Film Company (summer camp)","c:flipout-camp":"FlipOut Productions (summer camp)","c:philadelphia-ballet-camps":"School of Philadelphia Ballet dance camps (summer camp)","c:wissahickon-figure-skating":"Wissahickon Skating Club figure skating camp (summer camp)","c:philadelphia-dance-academy":"The Philadelphia Dance Academy (summer camp)","c:legacy-tennis-camp":"Legacy Youth Tennis community camp (summer camp)","c:ceo-camp-phield-house":"C.E.O. Camp at Phield House (summer camp)","c:awbury-adventures":"Awbury Adventures at Awbury Arboretum (summer camp)","c:camp-schuylkill":"Camp Schuylkill at the Schuylkill Center (summer camp)","c:morris-arboretum-camp":"Nature Explorers at Morris Arboretum & Gardens (summer camp)","c:quintessence-theatre-camp":"Quintessence Theatre Camp (summer camp)","c:project-home-summer-camp":"Project HOME K-8 Summer Camp (summer camp)","c:ardmore-avenue-youth-camp":"Ardmore Avenue Youth Camp (summer camp)","c:circus-arts-camp":"Philadelphia School of Circus Arts (summer camp)","c:work-to-ride-camp":"Work to Ride at Chamounix Equestrian Center (summer camp)","c:seaport-summer-camp":"Seaport Summer Camp at Independence Seaport Museum (summer camp)","c:taller-puertorriqueno-camp":"Taller Puertorriqueño (summer camp)","c:camp-tps":"Camp TPS at The Philadelphia School (summer camp)","c:ymca-day-camps":"Greater Philadelphia YMCA day camps (summer camp)","c:summer-achievers-edey":"Summer Achievers at Extended Day, Extended Year schools (summer camp)","c:allens-lane-art-camp":"Allens Lane Art Center summer art camp (summer camp)","c:nlarts-summer-camp":"NLArts summer art camp (summer camp)","c:yes-and-camp":"Yes! And… Collaborative Arts camps (summer camp)","c:zazz-summer-camp":"ZAZZ Dance & Drama (summer camp)","c:sawubona-summer-camp":"Sawubona Creativity Project (summer camp)","c:zoomdance-camp":"ZoomDance camp (summer camp)","c:dandelion-summer-camp":"The Dandelion Project summer camp (summer camp)","c:rutabaga-naturearts":"Rutabaga NatureArts summer camp (summer camp)","c:skate-the-foundry-camp":"Skate The Foundry skateboard camp (summer camp)","c:lavner-tech-camp-upenn":"Camp Tech Revolution at UPenn (Lavner) (summer camp)","c:philly-rock-gym-camps":"Philadelphia Rock Gym summer camps (summer camp)","c:coco-academy-summer-camp":"CoCo Academy (summer camp)","c:philly-pack-summer-camp":"Philly PACK (summer camp)","c:esf-camps":"ESF Camps (summer camp)","c:skateboard-academy-rizzo-rink":"The Skateboard Academy summer camp at Rizzo Rink (summer camp)","c:hawk-hill-day-camp":"Hawk Hill Day Camp at Saint Joseph’s University (Future Stars) (summer camp)","c:kids-on-12th-summer-camp":"Kids on 12th summer camp (summer camp)","c:stem-prep-summer-camp":"STEM Prep summer camp (summer camp)","c:camp-nerd-street":"Camp Nerd Street video game and esports camp (summer camp)","c:makom-community-camp":"Makom Community (summer camp)","c:natural-creativity-camp":"Creativity Camp at Natural Creativity (summer camp)","c:neighborhub-summer-in-the-city":"The NeighborHub: Summer in the City (summer camp)","c:miquon-day-camp":"Miquon Day Camp (summer camp)","c:waldorf-school-summer-camps":"Summer camps at the Waldorf School of Philadelphia (summer camp)","c:greene-street-friends-summerfriends":"SummerFriends Camp at Greene Street Friends School (summer camp)","c:college-settlement-day-camp":"Day Camp at the Summer Camps at College Settlement (summer camp)","c:ensemble-arts-summer-arts-sessions":"Ensemble Arts Philly Middle School Summer Arts Sessions (summer camp)","c:play-on-philly-summer":"Play On Philly Summer Program (summer camp)","c:la-salle-steam-summer-camp":"La Salle University STEAM Summer Enrichment Camp (summer camp)","c:drexel-young-dragons":"Young Dragons summer STEAM camps at Drexel University (summer camp)","c:riverbend-gladwyne-camp":"Riverbend summer camp at the Gladwyne Preserve (summer camp)","c:friends-central-summer-programs":"Friends’ Central Summer Programs (summer camp)","c:germantown-academy-summer-camps":"Germantown Academy Summer Camps (summer camp)","c:abington-art-center-camps":"Abington Art Center summer camps (summer camp)","c:penn-state-abington-summer-camps":"Kids and Teen College Summer Camps at Penn State Abington (summer camp)","c:summerside-camps-sch":"Summerside Camps at SCH Academy (summer camp)","c:germantown-friends-summer-camps":"Germantown Friends School Summer Camps (summer camp)","c:medical-explorers":"Medical Explorers (summer camp)","c:haverford-innovation-studio":"Haverford Summer Academy: Innovation Studio (summer camp)","c:summer-at-baldwin-day-camp":"Summer at Baldwin Day Camp (summer camp)","c:tyler-arboretum-summer-camp":"Tyler Arboretum summer camp (summer camp)","c:playarts-summer-camp":"PlayArts Summer Camp (summer camp)","c:haverford-ymca-day-camp":"Haverford YMCA summer camp (summer camp)","c:mpfs-summer-friends":"Summer Friends at Media-Providence Friends School (summer camp)","c:bala-house-montessori-summer-camp":"Bala House Montessori summer camp (summer camp)","c:northeast-family-ymca-day-camp":"Northeast Family YMCA summer camp (summer camp)","c:willow-grove-ymca-day-camp":"Willow Grove YMCA summer camp (summer camp)","c:uykq-summer-enrichment-camp":"UYKQ Summer Enrichment Camp (summer camp)","c:camp-beehive":"Beehive summer crafting camps (summer camp)","c:made-institute-summer-camp":"Made Institute Fashion Summer Camp (summer camp)","c:camp-kef":"Camp Kef at the Kaiserman JCC (summer camp)","c:rock-school-junior-intensive":"The Rock School Junior Intensive (summer camp)","s:nebinger":"Nebinger","d:nebinger":"Nebinger dates","s:meredith":"Meredith","d:meredith":"Meredith dates","s:coppin":"Coppin","d:coppin":"Coppin dates","s:vare-washington":"Vare-Washington","d:vare-washington":"Vare-Washington dates","s:stanton":"Stanton","d:stanton":"Stanton dates","s:mccall":"McCall","d:mccall":"McCall dates","s:kirkbride":"Kirkbride","d:kirkbride":"Kirkbride dates","s:southwark":"Southwark","d:southwark":"Southwark dates","s:columbus-charter":"Columbus Charter","d:columbus-charter":"Columbus Charter dates","s:marian-anderson":"Marian Anderson","d:marian-anderson":"Marian Anderson dates","s:lingelbach":"Lingelbach","d:lingelbach":"Lingelbach dates","s:houston":"Houston","d:houston":"Houston dates","s:childs":"Childs","d:childs":"Childs dates","s:bache-martin":"Bache-Martin","d:bache-martin":"Bache-Martin dates","s:independence-charter":"Independence Charter","d:independence-charter":"Independence Charter dates","s:greenfield":"Greenfield","d:greenfield":"Greenfield dates","s:jenks":"J.S. Jenks","d:jenks":"J.S. Jenks dates","s:byers":"Russell Byers","d:byers":"Russell Byers dates","s:cook-wissahickon":"Cook-Wissahickon","d:cook-wissahickon":"Cook-Wissahickon dates","s:morris":"Robert Morris","d:morris":"Robert Morris dates","s:henry":"C.W. Henry","d:henry":"C.W. Henry dates","s:mastery-thomas":"Mastery Thomas","d:mastery-thomas":"Mastery Thomas dates","s:emlen":"Emlen","d:emlen":"Emlen dates","s:wright":"Wright","d:wright":"Wright dates","s:jb-kelly":"J.B. Kelly","d:jb-kelly":"J.B. Kelly dates","s:edmonds":"Edmonds","d:edmonds":"Edmonds dates","s:willard":"Willard","d:willard":"Willard dates","s:lea":"Lea","d:lea":"Lea dates","s:rhoads":"Rhoads","d:rhoads":"Rhoads dates","s:juniata-park":"Juniata Park","d:juniata-park":"Juniata Park dates","s:greenberg":"Greenberg","d:greenberg":"Greenberg dates","s:fell":"Fell","d:fell":"Fell dates","s:locke":"Locke","d:locke":"Locke dates","s:richmond":"Richmond","d:richmond":"Richmond dates","s:stephen-girard":"Stephen Girard","d:stephen-girard":"Stephen Girard dates","s:mifflin":"Mifflin","d:mifflin":"Mifflin dates","s:dunbar":"Dunbar","d:dunbar":"Dunbar dates","s:cayuga":"Cayuga","d:cayuga":"Cayuga dates","s:bayard-taylor":"Bayard Taylor","d:bayard-taylor":"Bayard Taylor dates","s:moffet":"Moffet","d:moffet":"Moffet dates","s:anne-frank":"Anne Frank","d:anne-frank":"Anne Frank dates","s:kelley":"Kelley","d:kelley":"Kelley dates","s:penn-alexander":"Penn Alexander","d:penn-alexander":"Penn Alexander dates","s:gideon":"Gideon","d:gideon":"Gideon dates","s:blaine":"Blaine","d:blaine":"Blaine dates","s:hopkinson":"Hopkinson","d:hopkinson":"Hopkinson dates","s:steel":"Steel","d:steel":"Steel dates","s:ad-prima":"Ad Prima","d:ad-prima":"Ad Prima dates","s:conwell":"Conwell","d:conwell":"Conwell dates","s:mya":"MYA","d:mya":"MYA dates","s:martha-washington":"Martha Washington","d:martha-washington":"Martha Washington dates","s:adaire":"Adaire","d:adaire":"Adaire dates","s:community-academy":"Community Academy","d:community-academy":"Community Academy dates","s:mastery-prep":"Mastery Prep","d:mastery-prep":"Mastery Prep dates","s:gamp":"GAMP","d:gamp":"GAMP dates","s:esperanza-elementary":"Esperanza Elementary","d:esperanza-elementary":"Esperanza Elementary dates","s:hackett":"Hackett","d:hackett":"Hackett dates","s:mastery-cleveland":"Mastery Cleveland","d:mastery-cleveland":"Mastery Cleveland dates","s:mcdaniel":"McDaniel","d:mcdaniel":"McDaniel dates","s:blankenburg":"Blankenburg","d:blankenburg":"Blankenburg dates","s:gla-southwest":"GLA Southwest","d:gla-southwest":"GLA Southwest dates","s:hamilton":"Hamilton","d:hamilton":"Hamilton dates","s:mastery-harrity":"Mastery Harrity","d:mastery-harrity":"Mastery Harrity dates","s:ethel-allen":"Ethel Allen","d:ethel-allen":"Ethel Allen dates","s:mastery-wister":"Mastery Wister","d:mastery-wister":"Mastery Wister dates","s:heston":"Heston","d:heston":"Heston dates","s:mcmichael":"McMichael","d:mcmichael":"McMichael dates","s:northwood":"Northwood","d:northwood":"Northwood dates","s:comegys":"Comegys","d:comegys":"Comegys dates","s:mastery-clymer":"Mastery Clymer","d:mastery-clymer":"Mastery Clymer dates","s:olney":"Olney Elementary","d:olney":"Olney Elementary dates","s:catharine":"Catharine","d:catharine":"Catharine dates","s:mcclure":"McClure","d:mcclure":"McClure dates","s:belmont-academy":"Belmont Academy","d:belmont-academy":"Belmont Academy dates","s:belmont-charter":"Belmont Charter","d:belmont-charter":"Belmont Charter dates","s:bluford":"Bluford","d:bluford":"Bluford dates","s:bryant":"Bryant","d:bryant":"Bryant dates","s:add-b-anderson":"Add B. Anderson","d:add-b-anderson":"Add B. Anderson dates","s:rhodes":"Rhodes","d:rhodes":"Rhodes dates","s:duckrey":"Duckrey","d:duckrey":"Duckrey dates","s:potter-thomas":"Potter-Thomas","d:potter-thomas":"Potter-Thomas dates","s:mastery-mann":"Mastery Mann","d:mastery-mann":"Mastery Mann dates","s:mastery-smedley":"Mastery Smedley","d:mastery-smedley":"Mastery Smedley dates","s:dobson":"Dobson","d:dobson":"Dobson dates","s:shawmont":"Shawmont","d:shawmont":"Shawmont dates","s:fitzpatrick":"Fitzpatrick","d:fitzpatrick":"Fitzpatrick dates","s:dick":"William Dick","d:dick":"William Dick dates","s:as-jenks":"A.S. Jenks","d:as-jenks":"A.S. Jenks dates","s:bregy":"Bregy","d:bregy":"Bregy dates","s:peirce":"Peirce","d:peirce":"Peirce dates","s:welsh":"Welsh","d:welsh":"Welsh dates","s:oec":"OEC","d:oec":"OEC dates","s:pennell":"Pennell","d:pennell":"Pennell dates","s:prince-hall":"Prince Hall","d:prince-hall":"Prince Hall dates","s:lamberton":"Lamberton","d:lamberton":"Lamberton dates","s:ellwood":"Ellwood","d:ellwood":"Ellwood dates","s:hartranft":"Hartranft","d:hartranft":"Hartranft dates","s:barry":"Barry","d:barry":"Barry dates","s:sheppard":"Sheppard","d:sheppard":"Sheppard dates","s:ludlow":"Ludlow","d:ludlow":"Ludlow dates","s:green-woods":"Green Woods","d:green-woods":"Green Woods dates","s:morton":"Morton","d:morton":"Morton dates","s:new-foundations":"New Foundations","d:new-foundations":"New Foundations dates","s:ben-franklin":"Ben Franklin","d:ben-franklin":"Ben Franklin dates","s:carnell":"Carnell","d:carnell":"Carnell dates","s:sullivan":"Sullivan","d:sullivan":"Sullivan dates","s:farrell":"Farrell","d:farrell":"Farrell dates","s:forrest":"Forrest","d:forrest":"Forrest dates","s:webster":"Webster","d:webster":"Webster dates","s:key":"Key","d:key":"Key dates","s:hostos":"Hostos","d:hostos":"Hostos dates","s:gompers":"Gompers","d:gompers":"Gompers dates","s:tacony":"Tacony Academy","d:tacony":"Tacony Academy dates","s:mayfair":"Mayfair","d:mayfair":"Mayfair dates","s:solis-cohen":"Solis-Cohen","d:solis-cohen":"Solis-Cohen dates","s:penrose":"Penrose","d:penrose":"Penrose dates","s:jh-brown":"J.H. Brown","d:jh-brown":"J.H. Brown dates","s:cooke":"Cooke","d:cooke":"Cooke dates","s:tilden":"Tilden","d:tilden":"Tilden dates","s:ad-prima-overbrook":"Ad Prima Overbrook","d:ad-prima-overbrook":"Ad Prima Overbrook dates","s:wissahickon-charter-awbury":"Wissahickon Charter (Awbury)","d:wissahickon-charter-awbury":"Wissahickon Charter (Awbury) dates","s:powel":"Powel","d:powel":"Powel dates","s:wissahickon-charter-fernhill":"Wissahickon Charter (Fernhill)","d:wissahickon-charter-fernhill":"Wissahickon Charter (Fernhill) dates","s:pollock":"Pollock","d:pollock":"Pollock dates"}', true);
$SCHOOLS = json_decode('{"nebinger":"Nebinger","meredith":"Meredith","coppin":"Coppin","vare-washington":"Vare-Washington","stanton":"Stanton","mccall":"McCall","kirkbride":"Kirkbride","southwark":"Southwark","columbus-charter":"Columbus Charter","marian-anderson":"Marian Anderson","lingelbach":"Lingelbach","houston":"Houston","childs":"Childs","bache-martin":"Bache-Martin","independence-charter":"Independence Charter","greenfield":"Greenfield","jenks":"J.S. Jenks","byers":"Russell Byers","cook-wissahickon":"Cook-Wissahickon","morris":"Robert Morris","henry":"C.W. Henry","mastery-thomas":"Mastery Thomas","emlen":"Emlen","wright":"Wright","jb-kelly":"J.B. Kelly","edmonds":"Edmonds","willard":"Willard","lea":"Lea","rhoads":"Rhoads","juniata-park":"Juniata Park","greenberg":"Greenberg","fell":"Fell","locke":"Locke","richmond":"Richmond","stephen-girard":"Stephen Girard","mifflin":"Mifflin","dunbar":"Dunbar","cayuga":"Cayuga","bayard-taylor":"Bayard Taylor","moffet":"Moffet","anne-frank":"Anne Frank","kelley":"Kelley","penn-alexander":"Penn Alexander","gideon":"Gideon","blaine":"Blaine","hopkinson":"Hopkinson","steel":"Steel","ad-prima":"Ad Prima","conwell":"Conwell","mya":"MYA","martha-washington":"Martha Washington","adaire":"Adaire","community-academy":"Community Academy","mastery-prep":"Mastery Prep","gamp":"GAMP","esperanza-elementary":"Esperanza Elementary","hackett":"Hackett","mastery-cleveland":"Mastery Cleveland","mcdaniel":"McDaniel","blankenburg":"Blankenburg","gla-southwest":"GLA Southwest","hamilton":"Hamilton","mastery-harrity":"Mastery Harrity","ethel-allen":"Ethel Allen","mastery-wister":"Mastery Wister","heston":"Heston","mcmichael":"McMichael","northwood":"Northwood","comegys":"Comegys","mastery-clymer":"Mastery Clymer","olney":"Olney Elementary","catharine":"Catharine","mcclure":"McClure","belmont-academy":"Belmont Academy","belmont-charter":"Belmont Charter","bluford":"Bluford","bryant":"Bryant","add-b-anderson":"Add B. Anderson","rhodes":"Rhodes","duckrey":"Duckrey","potter-thomas":"Potter-Thomas","mastery-mann":"Mastery Mann","mastery-smedley":"Mastery Smedley","dobson":"Dobson","shawmont":"Shawmont","fitzpatrick":"Fitzpatrick","dick":"William Dick","as-jenks":"A.S. Jenks","bregy":"Bregy","peirce":"Peirce","welsh":"Welsh","oec":"OEC","pennell":"Pennell","prince-hall":"Prince Hall","lamberton":"Lamberton","ellwood":"Ellwood","hartranft":"Hartranft","barry":"Barry","sheppard":"Sheppard","ludlow":"Ludlow","green-woods":"Green Woods","morton":"Morton","new-foundations":"New Foundations","ben-franklin":"Ben Franklin","carnell":"Carnell","sullivan":"Sullivan","farrell":"Farrell","forrest":"Forrest","webster":"Webster","key":"Key","hostos":"Hostos","gompers":"Gompers","tacony":"Tacony Academy","mayfair":"Mayfair","solis-cohen":"Solis-Cohen","penrose":"Penrose","jh-brown":"J.H. Brown","cooke":"Cooke","tilden":"Tilden","ad-prima-overbrook":"Ad Prima Overbrook","wissahickon-charter-awbury":"Wissahickon Charter (Awbury)","powel":"Powel","wissahickon-charter-fernhill":"Wissahickon Charter (Fernhill)","pollock":"Pollock"}', true);
$EMAILS_OUT = json_decode('[["a-week-shared-with-one-person-52cf","A week shared with one person",true],["an-invitation-to-a-group-1b27","An invitation to a group",true],["someone-joined-a-group-youre-in-ff76","Someone joined a group you’re in (to its other members)",true],["everyone-in-a-group-can-see-whos-4e13","Everyone in a group can see who’s in it (one notice to the people already in groups)",true],["an-invitation-to-share-fbf7","An invitation to share everything, from a co-parent",true],["read-back-check-how-we-read-your-dd6a","Read back: check how we read your update (to the program manager who sent a written update)",true],["your-ask-was-answered-bdec","Your ask was answered (to a family that asked a program for pickup)",true],["a-spot-opened-4fd3","A spot opened (to a family that asked to hear about space)",true],["an-answer-about-space-b151","An answer about space (to a family that asked whether there is any)",true],["is-there-still-space-635e","Is there still space (to the people who run a listing, before their answer runs out)",true],["school-closings-the-alert-to-a-74df","School closings: the alert to a family that asked for it",true],["school-closings-the-roll-call-to-373c","School closings: the roll call to the people who run a program",true],["school-closings-the-correction-1541","School closings: the correction when an alert is taken back",true],["your-listing-this-month-4bdc","Your listing this month (to the people who run a listing)",true],["a-new-review-of-your-listing-fb63","A new review of your listing (to the people who run a listing)",true],["new-followers-fc86","New followers (to the people who run a listing)",true],["a-question-only-you-can-settle-01af","A question only you can settle (to the people who run a listing)",true],["families-asking-about-pickup-5615","Families asking about pickup (to the people who run a listing)",true],["thanks-for-your-review-its-on-1df3","Thanks for your review: it’s on the site",true],["your-event-is-live-4fa6","Your event is live (to a program manager)",true],["we-couldnt-post-this-event-yet-5172","We couldn’t post this event yet (to a program manager)",true],["your-update-is-live-bdbd","Your update is live (to a program manager who set its listing’s days, hours or price itself)",true],["your-suggestion-is-now-on-the-17e1","Your suggestion is now on the site (to whoever sent a suggestion or a proposed change)",true],["its-already-listed-c126","It’s already listed (to whoever sent a suggestion or a proposed change)",true],["we-couldnt-verify-your-144a","We couldn’t verify your suggestion yet (to whoever sent a suggestion or a proposed change)",true],["we-werent-able-to-add-this-9e27","We weren’t able to add this suggestion automatically (to whoever sent a suggestion or a proposed change)",true],["an-event-you-added-was-cancelled-064e","An event you added was cancelled or changed (to a family with it on My kids’ calendar)",true],["events-found-on-a-page-or-a-0a13","Events found on a page or a sheet (to the program manager who gave the site its events page or sheet)",true],["premium-is-on-after-a-payment-a7b4","Premium is on, after a payment through Stripe (to the people who run the listing)",true],["a-premium-payment-didnt-go-ff21","A premium payment didn’t go through (to the people who run the listing)",true],["the-morning-summary-8bab","The morning summary (to the site\'s own address, about 7:30 each morning)",true],["sign-in-link-and-code-0dbb","Sign-in link and code",true],["code-to-change-the-accounts-706f","Code to change the account’s email address",true],["notice-to-the-old-address-when-6566","Notice to the old address when the email address changes",true],["code-to-claim-a-listing-sent-to-df68","Code to claim a listing, sent to the address the listing’s website publishes",true],["a-parents-question-9f9a","A parent’s question (to the people who run a listing)",true],["someone-joined-your-group-5173","Someone joined your group (to the group’s owner)",true],["youre-in-f9dc","You’re in (a group approved you)",true],["youre-on-the-team-6167","You’re on the team (to someone an owner adds on People)",true],["someone-added-to-the-team-d90a","Someone added to the team, changed or removed (to each owner, from People)",true],["your-claim-is-approved-264d","Your claim is approved (sent from the claims page)",true],["about-your-claim-when-you-1a3e","About your claim, when you decline it or take it away (sent from the claims page)",true],["you-now-manage-a-listing-7fa4","You now manage a listing (sent when you give one by hand on the claims page)",true],["your-change-is-published-70e4","Your change is published (sent from the claims page)",true],["about-the-change-you-sent-7073","About the change you sent (sent from the claims page)",true],["a-premium-listing-e2e3","A premium listing (sent when you make one premium on the claims page)",true],["a-copy-of-an-answer-e0b0","A copy of an answer (to the site\'s own address, each time the site emails someone an answer)",false]]', true);
$OUTREACH_ON = false;
$PICK = json_decode('[["Schools",[["s:as-jenks","A.S. Jenks"],["s:ad-prima","Ad Prima"],["s:ad-prima-overbrook","Ad Prima Overbrook"],["s:adaire","Adaire"],["s:add-b-anderson","Add B. Anderson"],["s:anne-frank","Anne Frank"],["s:bache-martin","Bache-Martin"],["s:barry","Barry"],["s:bayard-taylor","Bayard Taylor"],["s:belmont-academy","Belmont Academy"],["s:belmont-charter","Belmont Charter"],["s:ben-franklin","Ben Franklin"],["s:blaine","Blaine"],["s:blankenburg","Blankenburg"],["s:bluford","Bluford"],["s:bregy","Bregy"],["s:bryant","Bryant"],["s:henry","C.W. Henry"],["s:carnell","Carnell"],["s:catharine","Catharine"],["s:cayuga","Cayuga"],["s:childs","Childs"],["s:columbus-charter","Columbus Charter"],["s:comegys","Comegys"],["s:community-academy","Community Academy"],["s:conwell","Conwell"],["s:cook-wissahickon","Cook-Wissahickon"],["s:cooke","Cooke"],["s:coppin","Coppin"],["s:dobson","Dobson"],["s:duckrey","Duckrey"],["s:dunbar","Dunbar"],["s:edmonds","Edmonds"],["s:ellwood","Ellwood"],["s:emlen","Emlen"],["s:esperanza-elementary","Esperanza Elementary"],["s:ethel-allen","Ethel Allen"],["s:farrell","Farrell"],["s:fell","Fell"],["s:fitzpatrick","Fitzpatrick"],["s:forrest","Forrest"],["s:gamp","GAMP"],["s:gideon","Gideon"],["s:gla-southwest","GLA Southwest"],["s:gompers","Gompers"],["s:green-woods","Green Woods"],["s:greenberg","Greenberg"],["s:greenfield","Greenfield"],["s:hackett","Hackett"],["s:hamilton","Hamilton"],["s:hartranft","Hartranft"],["s:heston","Heston"],["s:hopkinson","Hopkinson"],["s:hostos","Hostos"],["s:houston","Houston"],["s:independence-charter","Independence Charter"],["s:jb-kelly","J.B. Kelly"],["s:jh-brown","J.H. Brown"],["s:jenks","J.S. Jenks"],["s:juniata-park","Juniata Park"],["s:kelley","Kelley"],["s:key","Key"],["s:kirkbride","Kirkbride"],["s:lamberton","Lamberton"],["s:lea","Lea"],["s:lingelbach","Lingelbach"],["s:locke","Locke"],["s:ludlow","Ludlow"],["s:marian-anderson","Marian Anderson"],["s:martha-washington","Martha Washington"],["s:mastery-cleveland","Mastery Cleveland"],["s:mastery-clymer","Mastery Clymer"],["s:mastery-harrity","Mastery Harrity"],["s:mastery-mann","Mastery Mann"],["s:mastery-prep","Mastery Prep"],["s:mastery-smedley","Mastery Smedley"],["s:mastery-thomas","Mastery Thomas"],["s:mastery-wister","Mastery Wister"],["s:mayfair","Mayfair"],["s:mccall","McCall"],["s:mcclure","McClure"],["s:mcdaniel","McDaniel"],["s:mcmichael","McMichael"],["s:meredith","Meredith"],["s:mifflin","Mifflin"],["s:moffet","Moffet"],["s:morton","Morton"],["s:mya","MYA"],["s:nebinger","Nebinger"],["s:new-foundations","New Foundations"],["s:northwood","Northwood"],["s:oec","OEC"],["s:olney","Olney Elementary"],["s:peirce","Peirce"],["s:penn-alexander","Penn Alexander"],["s:pennell","Pennell"],["s:penrose","Penrose"],["s:pollock","Pollock"],["s:potter-thomas","Potter-Thomas"],["s:powel","Powel"],["s:prince-hall","Prince Hall"],["s:rhoads","Rhoads"],["s:rhodes","Rhodes"],["s:richmond","Richmond"],["s:morris","Robert Morris"],["s:byers","Russell Byers"],["s:shawmont","Shawmont"],["s:sheppard","Sheppard"],["s:solis-cohen","Solis-Cohen"],["s:southwark","Southwark"],["s:stanton","Stanton"],["s:steel","Steel"],["s:stephen-girard","Stephen Girard"],["s:sullivan","Sullivan"],["s:tacony","Tacony Academy"],["s:tilden","Tilden"],["s:vare-washington","Vare-Washington"],["s:webster","Webster"],["s:welsh","Welsh"],["s:willard","Willard"],["s:dick","William Dick"],["s:wissahickon-charter-awbury","Wissahickon Charter (Awbury)"],["s:wissahickon-charter-fernhill","Wissahickon Charter (Fernhill)"],["s:wright","Wright"]]],["Programs and classes",[["p:ics-21st-century","21st Century Community Learning Center at ICS at Independence Charter"],["p:action-karate-south-philly","Action Karate South Philadelphia"],["p:asas-juniata-park","After-School All-Stars at Juniata Park"],["p:asas-mcdaniel","After-School All-Stars at McDaniel"],["p:green-woods-clubs","After-school clubs and teams at Green Woods"],["p:webster-clubs","After-school clubs at Webster"],["p:hackett-partners","After-school programs the school names at Hackett"],["p:hostos-clubs","After-school sports clubs at Hostos"],["p:al-bustan-farrell","Al-Bustan Arab Arts at Farrell"],["p:al-bustan-moffet","Al-Bustan Drumming at Moffet"],["p:allens-lane-art-center","Allens Lane Art Center"],["p:arden-drama-school","Arden Drama School"],["p:nebinger-arts-partners","Arts partners and Science Olympiad at Nebinger"],["p:aspira-acap-esperanza","ASPIRA Children’s Achievement Program at Esperanza at Esperanza Elementary"],["p:auni-cooking-club","AUNI after-school cooking club (Netter Center) at MYA"],["p:awbury-arboretum","Awbury Arboretum"],["p:baywaycares-mastery-cleveland","Baywaycares at Mastery Cleveland"],["p:baywaycares-mastery-clymer","Baywaycares at Mastery Clymer"],["p:baywaycares-mastery-harrity","Baywaycares at Mastery Harrity"],["p:baywaycares-northwood","Baywaycares at Northwood"],["p:beacon-center","Beacon Center for Children: After-School Program"],["p:beat-the-streets-wrestling","Beat the Streets wrestling (middle school)"],["p:beehive-at-bok","Beehive at Bok"],["p:belmont-academy-ost","Belmont Academy after school (OST)"],["p:belmont-charter-ost","Belmont Charter after school (OST)"],["p:beyond-basic-learning-academy","Beyond Basic Learning Academy"],["p:blue-chip-flag-south-philadelphia","Blue Chip Flag football, South Philadelphia"],["p:bgc-bayard-taylor","Boys & Girls Club at Bayard Taylor"],["p:bgc-ben-franklin","Boys & Girls Club at Ben Franklin"],["p:bgc-emlen","Boys & Girls Club at Emlen"],["p:bgc-forrest","Boys & Girls Club at Forrest"],["p:bgc-greenberg","Boys & Girls Club at Greenberg"],["p:bgc-ludlow","Boys & Girls Club at Ludlow"],["p:bgc-mifflin","Boys & Girls Club at Mifflin"],["p:bgc-solis-cohen","Boys & Girls Club at Solis-Cohen"],["p:bgc-stephen-girard","Boys & Girls Club at Stephen Girard"],["p:bgc-sullivan","Boys & Girls Club at Sullivan"],["p:brilliant-minds","Brilliant Minds"],["p:brooklyn-robot-foundry-mcdaniel","Brooklyn Robot Foundry at McDaniel"],["p:brooklyn-robot-foundry-fundays","Brooklyn Robot Foundry: Foundry Fundays (East Falls)"],["p:butchers-sew-shop","Butcher’s Sew Shop Junior"],["p:the-philadelphia-school","Camp TPS at The Philadelphia School"],["p:capitolo-playground","Capitolo Playground"],["p:cpa-robert-morris","Caring People Alliance at Robert Morris"],["p:cpa-south-bgc","Caring People Alliance: South Philadelphia Boys & Girls Club"],["p:carmella-playground","Carmella Playground"],["p:catholic-charities-cayuga","Catholic Charities OST at Cayuga"],["p:catholic-charities-mayfair","Catholic Charities OST at Mayfair"],["p:change-4-a-dollar-mastery-prep","Change 4 A Dollar at Mastery Prep"],["p:chew-playground","Chew Playground"],["p:christian-street-ymca","Christian Street YMCA"],["p:christy-rec","Christy Recreation Center"],["p:clemente-playground","Clemente Playground"],["p:coco-academy","CoCo Academy"],["p:code-ninjas-south-philly","Code Ninjas (South Philly)"],["p:cohocksink-rec","Cohocksink Recreation Center"],["p:columbus-square-rec","Columbus Square Recreation Center"],["p:ace-locke","Community Council ACE Program at Locke"],["p:ace-martha-washington","Community Council ACE Program at Martha Washington"],["p:ace-rhoads","Community Council ACE Program at Rhoads"],["p:cora-olney","CORA Services before and after care at Olney at Olney Elementary"],["p:cyba-basketball","CYBA Free After School Sports Program at William Dick"],["p:dance-exchange-olney","Dance Exchange at Olney at Olney Elementary"],["p:dandelion-after-school","Dandelion After School"],["p:dendy-rec","Dendy Recreation Center"],["p:disilvestro-playground","DiSilvestro Playground"],["p:early-childhood-environment","Early Childhood Environment"],["p:ela-richmond","Early Life Academy at Richmond"],["p:ela-webster","Early Life Academy at Webster"],["p:ela-willard","Early Life Academy at Willard"],["p:east-passyunk-rec","East Passyunk Community Center"],["p:elite-sports-factory","Elite Sports Factory"],["p:ecs-add-b-anderson","Episcopal Community Services: After School at Add B. Anderson"],["p:ecs-mya","Episcopal Community Services: After School at MYA"],["p:equilibrium-dance-academy","Equilibrium Dance Academy"],["p:evolve-dance","Evolve Dance"],["p:childs-edey","Extended Day, Extended Year at Childs"],["p:vare-washington-edey","Extended Day, Extended Year at Vare-Washington"],["p:fairmount-mountain-bike-team","Fairmount Mountain Bike Team at Bache-Martin"],["p:fishtown-rec","Fishtown Recreation Center"],["p:fitness-alive-south-philly","Fitness Alive: swim lessons in South Philly"],["p:fleisher-art-memorial","Fleisher Art Memorial"],["p:flipout-productions","FlipOut Productions"],["p:flips-4-kidz","Flips 4 Kidz"],["p:francisville-rec","Francisville Playground & Rec Center"],["p:free-library-leap","Free Library LEAP"],["p:gambrel-playground","Gambrel Playground"],["p:gathers-rec","Gathers Recreation Center"],["p:girls-inc-heston","Girls Inc. H.Y.P.E. at Heston"],["p:girls-on-the-run","Girls on the Run"],["p:gpca-steel","GPCA After School at Steel"],["p:gpca-fell","GPCA Out of School Time at Fell"],["p:greener-partners-belmont-academy","Greener Partners at Belmont Academy"],["p:happy-hollow-playground","Happy Hollow Playground"],["p:harlem-lacrosse-olney","Harlem Lacrosse at Olney Elementary"],["p:hawthorne-cultural-center","Hawthorne Cultural Center"],["p:everland-homework-club","Homework Club at Everland"],["p:aspira-hostos","Hostos After School Program (ASPIRA)"],["p:hudson-table-philadelphia","Hudson Table"],["p:hunting-park-rec","Hunting Park Recreation Area"],["p:imagine-that-philly","Imagine That Philly"],["p:iac-cooke","Indochinese American Council (IAC) Afterschool at Cooke"],["p:iac-edmonds","Indochinese American Council (IAC) Afterschool at Edmonds"],["p:jordan-family-learning-center","Jordan Family Learning Center"],["p:joshuas-academy-mastery-wister","Joshua’s Academy at Mastery Wister"],["p:kids-on-12th","Kids on 12th"],["p:kirkbride-clubs","Kirkbride clubs and teams"],["p:koresh-school-of-dance","Koresh School of Dance"],["p:kumon-south-philadelphia","Kumon Math & Reading Center of South Philadelphia"],["p:launch-philly-peirce","Launch Philly at Peirce"],["p:launch-philly-dick","Launch Philly Creative Kids at William Dick"],["p:lee-cultural-center","Lee Cultural Center"],["p:legacy-mcclure","LEGACY Champions on the Rise at McClure"],["p:legacy-oec","LEGACY Champions on the Rise at OEC"],["p:legacy-pennell","LEGACY Champions on the Rise at Pennell"],["p:legacy-champions-on-the-rise","LEGACY Champions on the Rise at Wright"],["p:little-shepherds","Little Shepherds Christian Learning Center"],["p:macguffin-theatre","MacGuffin Theatre & Film Company"],["p:made-institute-after-school","MADE Institute: After School Fashion Club"],["p:made-institute-sunday-sewing","MADE Institute: Sunday Sewing"],["p:makom-community","Makom Community"],["p:mander-playground","Mander Playground"],["p:marian-anderson-rec","Marian Anderson Recreation Center"],["p:markward-playground","Markward Playground"],["p:martial-posture","Martial Posture After School"],["p:mastermindz-mastery-mann","Mastermindz Aftercare at Mastery Mann"],["p:mastermindz-mastery-smedley","Mastermindz Aftercare at Mastery Smedley"],["p:mastermindz-thomas","Mastermindz Aftercare at Mastery Thomas"],["p:mccall-clubs","McCall clubs and teams"],["p:mccreesh-playground","McCreesh Playground"],["p:meredith-clubs","Meredith after-school clubs"],["p:methodist-services-farrell","Methodist Services after school at Farrell"],["p:methodist-services-gompers","Methodist Services after school at Gompers"],["p:methodist-services-welsh","Methodist Services after school at Welsh"],["p:mighty-writers-el-futuro","Mighty Writers El Futuro"],["p:miles-mack-playground","Miles Mack Playground"],["p:mister-johns-music","Mister John’s Music"],["p:moore-young-artists-workshop","Moore Young Artists Workshop"],["p:mount-airy-playground","Mount Airy Playground"],["p:movemakers","MoveMakers Philly"],["p:movement-callowhill","Movement Callowhill"],["p:mural-arts-lamberton","Mural Arts after school at Lamberton"],["p:music-theatre-philly","Music Theatre Philly"],["p:musicologie-center-city","Musicologie Center City"],["p:nlarts","NLArts"],["p:north-light-kidzone","North Light KidZone"],["p:occcda-carnell","OCCCDA After School at Carnell"],["p:pafa-saturday-art","PAFA Saturday Studio Art"],["p:pal-tilden","PAL Center at Tilden"],["p:palumbo-rec","Palumbo Recreation Center"],["p:parent-infant-center","Parent Infant Center After School Center"],["p:new-foundations-paw-pals","Paw Pals Aftercare at New Foundations"],["p:penn-ice-rink","Penn Ice Rink"],["p:pennsport-school-of-dance","Pennsport School of Dance"],["p:pennypack-environmental-center","Pennypack Environmental Center: Afterschool Adventures"],["p:phield-house","Phield House"],["p:lets-dance-conwell","Philadelphia Ballet: Let’s Dance at Conwell"],["p:philadelphia-city-rowing","Philadelphia City Rowing (middle school)"],["p:philadelphia-martial-arts-academy","Philadelphia Martial Arts Academy"],["p:philadelphia-museum-of-art-kids","Philadelphia Museum of Art: Art Kids Classes"],["p:philly-rock-gym-day-camps","Philadelphia Rock Gym"],["p:philadelphia-school-of-circus-arts","Philadelphia School of Circus Arts"],["p:philadelphia-youth-basketball","Philadelphia Youth Basketball"],["p:pyb-mifflin","Philadelphia Youth Basketball at Mifflin"],["p:magic-gardens-family-jams","Philadelphia’s Magic Gardens: Family Jams"],["p:philly-art-center-fairmount","Philly Art Center (Fairmount)"],["p:philly-art-center-mt-airy","Philly Art Center, Mt. Airy"],["p:philly-art-center-qv","Philly Art Center, Queen Village"],["p:philly-inmovement","Philly InMovement: MOVE After School"],["p:philly-kidz-anne-frank","Philly KiDZ Initiative at Anne Frank"],["p:philly-kidz-greenberg","Philly KiDZ Initiative at Greenberg"],["p:philly-pack","Philly PACK"],["p:phillys-got-dance","Philly’s Got Dance"],["p:playarts-afterschool","PlayArts AfterSchool"],["p:playarts-day-camps","PlayArts day camps"],["p:principal-academy","Principal Academy"],["p:pyn-conwell","PYN AIM Afterschool at Conwell"],["p:pyn-cooke","PYN AIM Afterschool at Cooke"],["p:pyn-fitzpatrick","PYN AIM Afterschool at Fitzpatrick"],["p:queen-and-rook","Queen & Rook Game Cafe"],["p:rebel-tumblers-rhoads","Rebel Arts Movement: Rebel Tumblers at Rhoads"],["p:right-at-school-ethel-allen","Right At School at Dr. Ethel Allen"],["p:right-at-school-prince-hall","Right At School at Prince Hall"],["p:rizzo-rink","Rizzo Rink"],["p:roxy-after-school","Roxy After-School Program"],["p:rumph-rec","Rumph Recreation Center"],["p:byers-after-school","Russell Byers Charter School: After School Program"],["p:russo-park","Russo Park"],["p:safe-haven-rhoads","Safe Haven IV at Rhoads"],["p:safehaven-thomas","SafeHaven Aftercare at Mastery Thomas"],["p:sawubona-creativity-project","Sawubona Creativity Project"],["p:pollock-clubs","School after-school activities at Pollock"],["p:hackett-clubs","School clubs and activities at Hackett"],["p:coppin-clubs","School clubs and ensembles at Coppin"],["p:add-b-anderson-clubs","School clubs and partners at Add B. Anderson"],["p:barry-clubs","School clubs and partners at Barry"],["p:ben-franklin-clubs","School clubs and partners at Ben Franklin"],["p:bregy-clubs","School clubs and partners at Bregy"],["p:bryant-clubs","School clubs and partners at Bryant"],["p:catharine-clubs","School clubs and partners at Catharine"],["p:farrell-clubs","School clubs and partners at Farrell"],["p:forrest-clubs","School clubs and partners at Forrest"],["p:lamberton-clubs","School clubs and partners at Lamberton"],["p:mcclure-clubs","School clubs and partners at McClure"],["p:peirce-clubs","School clubs and partners at Peirce"],["p:pennell-clubs","School clubs and partners at Pennell"],["p:potter-thomas-clubs","School clubs and partners at Potter-Thomas"],["p:prince-hall-clubs","School clubs and partners at Prince Hall"],["p:shawmont-clubs","School clubs and partners at Shawmont"],["p:sullivan-clubs","School clubs and partners at Sullivan"],["p:blankenburg-clubs","School clubs and programs at Blankenburg"],["p:mcmichael-clubs","School clubs and programs at McMichael"],["p:northwood-clubs","School clubs and sports at Northwood"],["p:ad-prima-clubs","School clubs and teams at Ad Prima"],["p:ad-prima-overbrook-clubs","School clubs and teams at Ad Prima Overbrook"],["p:adaire-clubs","School clubs and teams at Adaire"],["p:bache-martin-clubs","School clubs and teams at Bache-Martin"],["p:blaine-clubs","School clubs and teams at Blaine"],["p:childs-clubs","School clubs and teams at Childs"],["p:community-academy-clubs","School clubs and teams at Community Academy"],["p:conwell-clubs","School clubs and teams at Conwell"],["p:dobson-clubs","School clubs and teams at Dobson"],["p:esperanza-elementary-clubs","School clubs and teams at Esperanza Elementary"],["p:ethel-allen-clubs","School clubs and teams at Ethel Allen"],["p:gamp-clubs","School clubs and teams at GAMP"],["p:gideon-clubs","School clubs and teams at Gideon"],["p:greenfield-clubs","School clubs and teams at Greenfield"],["p:hartranft-clubs","School clubs and teams at Hartranft"],["p:heston-clubs","School clubs and teams at Heston"],["p:hopkinson-clubs","School clubs and teams at Hopkinson"],["p:jh-brown-clubs","School clubs and teams at J.H. Brown"],["p:kelley-clubs","School clubs and teams at Kelley"],["p:marian-anderson-clubs","School clubs and teams at Marian Anderson"],["p:martha-washington-clubs","School clubs and teams at Martha Washington"],["p:mastery-cleveland-clubs","School clubs and teams at Mastery Cleveland"],["p:mastery-clymer-clubs","School clubs and teams at Mastery Clymer"],["p:mastery-harrity-clubs","School clubs and teams at Mastery Harrity"],["p:mastery-mann-clubs","School clubs and teams at Mastery Mann"],["p:mastery-prep-clubs","School clubs and teams at Mastery Prep"],["p:mastery-smedley-clubs","School clubs and teams at Mastery Smedley"],["p:mastery-wister-clubs","School clubs and teams at Mastery Wister"],["p:morton-clubs","School clubs and teams at Morton"],["p:mya-clubs","School clubs and teams at MYA"],["p:nebinger-clubs","School clubs and teams at Nebinger"],["p:penn-alexander-clubs","School clubs and teams at Penn Alexander"],["p:rhodes-clubs","School clubs and teams at Rhodes"],["p:stanton-clubs","School clubs and teams at Stanton"],["p:steel-clubs","School clubs and teams at Steel"],["p:tacony-clubs","School clubs and teams at Tacony Academy"],["p:tilden-clubs","School clubs and teams at Tilden"],["p:vare-washington-clubs","School clubs and teams at Vare-Washington"],["p:as-jenks-clubs","School clubs at A.S. Jenks"],["p:ellwood-clubs","School clubs at Ellwood"],["p:emlen-clubs","School clubs at Emlen"],["p:fitzpatrick-clubs","School clubs at Fitzpatrick"],["p:morris-clubs","School clubs at Robert Morris"],["p:penrose-clubs","School clubs, music and teams at Penrose"],["p:bluford-clubs","School clubs, teams and partners at Bluford"],["p:ludlow-clubs","School clubs, teams and partners at Ludlow"],["p:oec-clubs","School clubs, teams and partners at OEC"],["p:school-of-philadelphia-ballet","School of Philadelphia Ballet"],["p:bayard-taylor-partners","School partners at Bayard Taylor"],["p:carnell-clubs","School partners at Carnell"],["p:fell-partners","School partners at Fell"],["p:girard-partners","School partners at Stephen Girard"],["p:welsh-partners","School partners at Welsh"],["p:dick-partners","School partners at William Dick"],["p:sheppard-clubs","School programs at Sheppard"],["p:wcs-sports-clubs","School sports and extracurricular activities"],["p:hamilton-clubs","School sports and teams at Hamilton"],["p:comegys-clubs","School sports at Comegys"],["p:gla-southwest-clubs","School sports at GLA Southwest"],["p:duckrey-clubs","School teams and after-school programs at Duckrey"],["p:new-foundations-clubs","School teams at New Foundations"],["p:settlement-kaleidoscope-plus","Settlement Music School: Kaleidoscope Plus"],["p:shissler-rec","Shissler Recreation Center"],["p:sbnp-wright","Shoot Basketballs NOT People: After School at Wright"],["p:shot-tower-rec","Shot Tower Recreation Center"],["p:shuler-playground","Shuler Playground"],["p:skate-the-foundry","Skate The Foundry"],["p:skilladelphia","Skilladelphia"],["p:soccer-shots-bache-martin","Soccer Shots at Bache-Martin"],["p:southwark-clubs","Southwark clubs and teams"],["p:squashsmarts","SquashSmarts"],["p:starfinder-saturday-soccer","Starfinder: Saturday soccer"],["p:starr-garden-rec","Starr Garden Recreation Center"],["p:stem-prep","STEM Prep: After-School STEM"],["p:sunrise-barry","Sunrise of Philadelphia at Barry"],["p:sunrise-blankenburg","Sunrise of Philadelphia at Blankenburg"],["p:sunrise-bluford","Sunrise of Philadelphia at Bluford"],["p:sunrise-bregy","Sunrise of Philadelphia at Bregy"],["p:sunrise-bryant","Sunrise of Philadelphia at Bryant"],["p:sunrise-key","Sunrise of Philadelphia at Key"],["p:sunrise-kirkbride","Sunrise of Philadelphia at Kirkbride"],["p:sunrise-mccall","Sunrise of Philadelphia at McCall"],["p:sunrise-mcmichael","Sunrise of Philadelphia at McMichael"],["p:sunrise-morton","Sunrise of Philadelphia at Morton"],["p:sunrise-powel","Sunrise of Philadelphia at Powel"],["p:sunrise-southwark","Sunrise of Philadelphia at Southwark"],["p:sunrise-stanton","Sunrise of Philadelphia at Stanton"],["p:tarken-rec","Tarken Recreation Center"],["p:temple-music-prep-cmsp","Temple Music Prep: Community Music Scholars"],["p:test-listing-free","Test Listing (Free)"],["p:test-listing-premium","Test Listing (Premium)"],["p:franklin-institute-pacts","The Franklin Institute: PACTS"],["p:old-pine","The NeighborHub"],["p:philadelphia-dance-academy","The Philadelphia Dance Academy"],["p:rock-school-for-dance","The Rock School for Dance Education"],["p:schuylkill-center","The Schuylkill Center for Environmental Education"],["p:towey-playground","Towey Playground"],["p:uacs-comegys","UACS After-School Program at Comegys"],["p:uacs-hamilton","UACS After-School Program at Hamilton"],["p:uacs-lea","UACS After-School Program at Lea"],["p:uykq-after-care","Urban Youth King & Queens (UYKQ) After-School"],["p:walnut-street-theatre-school","Walnut Street Theatre School"],["p:water-tower-rec","Water Tower Recreation Center"],["p:wes-willard","WES Health: WLCAS at Willard"],["p:wharton-square-playground","Wharton Square Playground"],["p:winchester-playground","Winchester Playground"],["p:wcs-after-school","Wissahickon Charter After School Program"],["p:wissahickon-skating-club","Wissahickon Skating Club"],["p:xiente-moffet","Xiente After Care at Moffet"],["p:ymca-base-fitzpatrick","YMCA Before & After School Enrichment at Fitzpatrick"],["p:ymca-juniata-park","YMCA OST School Program at Juniata Park"],["p:ymca-blaine","YMCA Out of School Time at Blaine"],["p:ymca-duckrey","YMCA Out of School Time at Duckrey"],["p:ymca-dunbar","YMCA Out of School Time at Dunbar"],["p:ymca-gideon","YMCA Out of School Time at Gideon"],["p:ymca-hartranft","YMCA Out of School Time at Hartranft"],["p:ymca-hopkinson","YMCA Out of School Time at Hopkinson"],["p:ymca-kelley","YMCA Out of School Time at Kelley"],["p:ymca-potter-thomas","YMCA Out of School Time at Potter-Thomas"],["p:ymca-rhodes","YMCA Out of School Time at Rhodes"],["p:ymca-sheppard","YMCA Out of School Time at Sheppard"],["p:yalc-carnell","Young Achievers Learning Center at Carnell"],["p:yalc-ellwood","Young Achievers Learning Center at Ellwood"],["p:yalc-pollock","Young Achievers Learning Center at Pollock"],["p:ycca","Young Children’s Center for the Arts (YCCA)"],["p:ymwic-edmonds","Young Men and Women In Charge (YMWIC) at Edmonds"],["p:yous-fitfulness","Yous “Fitfulness” After-School"],["p:cora-northwood","YouthCOR at Northwood"],["p:cora-jh-brown","YouthCOR before and after care at J.H. Brown"],["p:zazz-dance","ZAZZ"],["p:zhang-sah","Zhang Sah"],["p:zhang-sah-mt-airy","Zhang Sah (Mt. Airy)"],["p:zhang-sah-school-based","Zhang Sah School-Based Programs"],["p:ziehler-playground","Ziehler Playground"]]],["Summer camps",[["c:abington-art-center-camps","Abington Art Center summer camps"],["c:allens-lane-art-camp","Allens Lane Art Center summer art camp"],["c:arden-summer-camp","Arden Drama School"],["c:ardmore-avenue-youth-camp","Ardmore Avenue Youth Camp"],["c:awbury-adventures","Awbury Adventures at Awbury Arboretum"],["c:bala-house-montessori-summer-camp","Bala House Montessori summer camp"],["c:camp-beehive","Beehive summer crafting camps"],["c:butchers-sew-shop-camp","Butcher’s Sew Shop Junior"],["c:ceo-camp-phield-house","C.E.O. Camp at Phield House"],["c:camp-kef","Camp Kef at the Kaiserman JCC"],["c:camp-nerd-street","Camp Nerd Street video game and esports camp"],["c:camp-schuylkill","Camp Schuylkill at the Schuylkill Center"],["c:lavner-tech-camp-upenn","Camp Tech Revolution at UPenn (Lavner)"],["c:camp-tps","Camp TPS at The Philadelphia School"],["c:camp-walnut","Camp Walnut at Walnut Street Theatre"],["c:christian-street-ymca-day-camp","Christian Street YMCA summer camp"],["c:coco-academy-summer-camp","CoCo Academy"],["c:columbia-north-ymca-day-camp","Columbia North YMCA summer camp"],["c:natural-creativity-camp","Creativity Camp at Natural Creativity"],["c:college-settlement-day-camp","Day Camp at the Summer Camps at College Settlement"],["c:ensemble-arts-summer-arts-sessions","Ensemble Arts Philly Middle School Summer Arts Sessions"],["c:esf-camps","ESF Camps"],["c:fleisher-art-memorial-camp","Fleisher Art Memorial"],["c:flipout-camp","FlipOut Productions"],["c:friends-central-summer-programs","Friends’ Central Summer Programs"],["c:germantown-academy-summer-camps","Germantown Academy Summer Camps"],["c:germantown-friends-summer-camps","Germantown Friends School Summer Camps"],["c:ymca-day-camps","Greater Philadelphia YMCA day camps"],["c:haverford-innovation-studio","Haverford Summer Academy: Innovation Studio"],["c:haverford-ymca-day-camp","Haverford YMCA summer camp"],["c:hawk-hill-day-camp","Hawk Hill Day Camp at Saint Joseph’s University (Future Stars)"],["c:penn-state-abington-summer-camps","Kids and Teen College Summer Camps at Penn State Abington"],["c:kids-on-12th-summer-camp","Kids on 12th summer camp"],["c:la-salle-steam-summer-camp","La Salle University STEAM Summer Enrichment Camp"],["c:legacy-tennis-camp","Legacy Youth Tennis community camp"],["c:macguffin-camps","MacGuffin Theatre & Film Company"],["c:made-institute-summer-camp","Made Institute Fashion Summer Camp"],["c:makom-community-camp","Makom Community"],["c:medical-explorers","Medical Explorers"],["c:miquon-day-camp","Miquon Day Camp"],["c:mister-johns-music-camp","Mister John’s Music"],["c:moore-young-artists","Moore College of Art & Design youth courses"],["c:movemakers-camp","MoveMakers Philly"],["c:music-theatre-philly-camp","Music Theatre Philly"],["c:morris-arboretum-camp","Nature Explorers at Morris Arboretum & Gardens"],["c:nlarts-summer-camp","NLArts summer art camp"],["c:northeast-family-ymca-day-camp","Northeast Family YMCA summer camp"],["c:pafa-camp","PAFA summer art camp"],["c:parent-infant-center-summer-camp","Parent Infant Center summer camp"],["c:philadelphia-city-rowing-camp","Philadelphia City Rowing learn-to-row camp"],["c:parks-and-rec-camps","Philadelphia Parks & Recreation day camps"],["c:parks-and-rec-art-camp","Philadelphia Parks & Recreation Visual Arts Summer Camp"],["c:philly-rock-gym-camps","Philadelphia Rock Gym summer camps"],["c:circus-arts-camp","Philadelphia School of Circus Arts"],["c:philly-art-center","Philly Art Center"],["c:philly-pack-summer-camp","Philly PACK"],["c:play-on-philly-summer","Play On Philly Summer Program"],["c:playarts-summer-camp","PlayArts Summer Camp"],["c:project-home-summer-camp","Project HOME K-8 Summer Camp"],["c:queen-and-rook-camp","Queen & Rook Game Cafe"],["c:quintessence-theatre-camp","Quintessence Theatre Camp"],["c:riverbend-gladwyne-camp","Riverbend summer camp at the Gladwyne Preserve"],["c:rutabaga-naturearts","Rutabaga NatureArts summer camp"],["c:sawubona-summer-camp","Sawubona Creativity Project"],["c:philadelphia-ballet-camps","School of Philadelphia Ballet dance camps"],["c:school-of-rock-philadelphia","School of Rock Philadelphia"],["c:seaport-summer-camp","Seaport Summer Camp at Independence Seaport Museum"],["c:skate-the-foundry-camp","Skate The Foundry skateboard camp"],["c:stem-prep-summer-camp","STEM Prep summer camp"],["c:summer-achievers-edey","Summer Achievers at Extended Day, Extended Year schools"],["c:summer-at-baldwin-day-camp","Summer at Baldwin Day Camp"],["c:waldorf-school-summer-camps","Summer camps at the Waldorf School of Philadelphia"],["c:mpfs-summer-friends","Summer Friends at Media-Providence Friends School"],["c:greene-street-friends-summerfriends","SummerFriends Camp at Greene Street Friends School"],["c:summerside-camps-sch","Summerside Camps at SCH Academy"],["c:taller-puertorriqueno-camp","Taller Puertorriqueño"],["c:clay-studio-camp","The Clay Studio"],["c:dandelion-summer-camp","The Dandelion Project summer camp"],["c:neighborhub-summer-in-the-city","The NeighborHub: Summer in the City"],["c:philadelphia-dance-academy","The Philadelphia Dance Academy"],["c:rock-school-junior-intensive","The Rock School Junior Intensive"],["c:skateboard-academy-rizzo-rink","The Skateboard Academy summer camp at Rizzo Rink"],["c:theatre-horizon-woodmere","Theatre Horizon drama camp at Woodmere"],["c:tyler-arboretum-summer-camp","Tyler Arboretum summer camp"],["c:uykq-summer-enrichment-camp","UYKQ Summer Enrichment Camp"],["c:west-philadelphia-ymca-day-camp","West Philadelphia YMCA summer camp"],["c:willow-grove-ymca-day-camp","Willow Grove YMCA summer camp"],["c:wissahickon-figure-skating","Wissahickon Skating Club figure skating camp"],["c:work-to-ride-camp","Work to Ride at Chamounix Equestrian Center"],["c:yes-and-camp","Yes! And… Collaborative Arts camps"],["c:drexel-young-dragons","Young Dragons summer STEAM camps at Drexel University"],["c:yous-fitfulness-summer-camp","Yous Fitfulness & Mindfulness Summer Camp"],["c:zazz-summer-camp","ZAZZ Dance & Drama"],["c:zoomdance-camp","ZoomDance camp"]]]]', true);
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


const SPACE_DAYS = 30;
function push_feed(): ?array {
  $file = rtrim((string) $_SERVER['DOCUMENT_ROOT'], '/') . '/data/alerts.json';
  $d = is_file($file) ? json_decode((string) file_get_contents($file), true) : null;
  return is_array($d) && isset($d['alerts']) && is_array($d['alerts']) ? $d : null;
}
function event_fits(array $follows, array $mutedKeys, array $ev): array {
  $host = 'e:' . (string) $ev['host']; $hits = array();
  if (in_array($host, $mutedKeys, true) || (in_array(substr($host, 2), $mutedKeys, true) && !in_array($host, $follows, true))) return $hits;
  foreach ($follows as $k) {
    if (strncmp($k, 'e:', 2) !== 0) continue;
    if ($k === $host) { $hits[] = $k; continue; }
    $at = strpos($k, '@'); if ($at === false) continue;
    $type = substr($k, 2, $at - 2);
    if (($type === 'all' || in_array($type, $ev['topics'], true)) && in_array(substr($k, $at + 1), $ev['hoods'], true)) $hits[] = $k;
  }
  return $hits;
}
function push_due(array $follows, array $mutedKeys, array $feed, string $today): array {
  $schools = array(); $programs = array(); $camps = array(); $weeks = array();
  foreach ($follows as $k) {
    $id = substr($k, 2);
    if ($k[0] === 's') $schools[] = $id; elseif ($k[0] === 'p') $programs[] = $id; elseif ($k[0] === 'c') $camps[] = $id; elseif ($k[0] === 'w') $weeks[] = $id;
  }
  $list = function ($a, $key) { return isset($a[$key]) && is_array($a[$key]) ? $a[$key] : array(); };
  $wanted = array(); $got = array();
  foreach ($feed['alerts'] as $a) {
    if (!is_array($a) || !isset($a['id'], $a['date'], $a['sendOn'])) continue;
    if ((isset($a['expires']) ? $a['expires'] : $a['date']) < $today) continue;
    $isMuted = false;
    foreach ($list($a, 'programs') as $id) if (in_array('p:' . $id, $mutedKeys, true)) $isMuted = true;
    foreach ($list($a, 'camps') as $id) if (in_array('c:' . $id, $mutedKeys, true)) $isMuted = true;
    if ($isMuted) continue;
    $as = $list($a, 'schools');
    // "*" is every school, less any in "notSchools" (schools that keep their own calendar get their own day-off entries)
    $bySchool = $schools && (in_array('all', $schools, true) ? count($as) > 0 : (in_array('*', $as, true) && count(array_diff($schools, $list($a, 'notSchools'))) > 0) || count(array_intersect($as, $schools)) > 0);
    if ($bySchool || array_intersect($list($a, 'programs'), $programs) || array_intersect($list($a, 'camps'), $camps) || array_intersect($list($a, 'weeks'), $weeks) || (isset($a['events']['host']) && event_fits($follows, $mutedKeys, $a['events']))) { $wanted[] = $a; $got[$a['id']] = true; }
  }
  $stage = function ($a) { $k = isset($a['kind']) ? $a['kind'] : ''; return $k === 'soon' || $k === 'event-soon' ? 1 : ($k === 'today' ? 2 : 0); };
  $base = function ($a) { return preg_replace('/-(eve|day|soon-\d{4}-\d{2}-\d{2})$/', '', $a['id']); };
  $due = array();
  foreach ($wanted as $a) if ($a['sendOn'] === $today && !(isset($a['within']) && isset($got[$a['within']]))) $due[] = $a;   // a day off already names its camps
  $out = array();
  foreach ($due as $a) {
    $later = false;
    foreach ($due as $b) if ($b['id'] !== $a['id'] && $base($b) === $base($a) && $stage($b) < $stage($a)) $later = true;
    if (!$later) $out[] = $a;
  }
  return $out;
}
function push_note(array $items, array $feed): array {
  $a = $items[0]; $k = isset($a['kind']) ? $a['kind'] : '';
  $short = function ($iso) { $d = DateTime::createFromFormat('!Y-m-d', $iso, new DateTimeZone('UTC')); return $d ? $d->format('D, M j') : $iso; };
  $t = isset($a['title']) ? (string) $a['title'] : 'A date you follow';
  // a sign-up date whose kind the feed words ("say", from the sign-up calendar): "Tomorrow: last day for the early price at Camp X"
  $say = isset($a['say']) && is_string($a['say']) ? trim($a['say']) : '';
  if ($say !== '' && in_array($k, array('register', 'soon', 'today'), true)) $t = $say;
  $event = in_array($k, array('event', 'event-soon'), true);   // an event (step B3): its own words say which day
  $title = $event ? ($say !== '' ? $say : $t) : ($k === 'soon' ? 'Tomorrow: ' . $t : ($k === 'today' ? 'Today: ' . $t : ($k === 'dayoff' ? 'No school ' . $short($a['date']) : ($k === 'week' || $k === 'added' ? $t : ($k === 'update' ? $t . ': an update' : ($k === 'camp' ? preg_replace('/: camp on a day off$/', '', $t) . ' camp, ' . $short($a['date']) : $short($a['date']) . ': ' . $t))))));
  $body = $k === 'dayoff' ? preg_replace('/^No school: /', '', $t) . '. ' . (isset($a['text']) ? $a['text'] : '') : (isset($a['text']) ? (string) $a['text'] : '');
  $more = count($items) - 1;
  if ($more > 0) $body = rtrim($body) . ' Plus ' . $more . ' more ' . ($more === 1 ? 'date' : 'dates') . ' today.';
  $url = isset($a['url']) ? (string) $a['url'] : (isset($feed['site']) ? $feed['site'] . '/' : '/');
  $url = str_replace(array('utm_source=klaviyo', 'utm_medium=email'), array('utm_source=push', 'utm_medium=notification'), $url);
  return array('title' => mb_substr($title, 0, 90, 'UTF-8'), 'body' => mb_substr(trim($body), 0, 300, 'UTF-8'), 'url' => $url, 'tag' => 'dates-' . $a['id']);
}
function push_ahead(array $follows, array $mutedKeys, array $feed, string $from, int $days): array {
  $out = array();
  $d = DateTime::createFromFormat('!Y-m-d', $from, new DateTimeZone('UTC'));
  if (!$d || !$follows) return $out;
  for ($i = 0; $i < max(0, min($days, 60)); $i++) {
    $day = $d->format('Y-m-d');
    $due = push_due($follows, $mutedKeys, $feed, $day);
    if ($due) $out[$day] = $due;
    $d->modify('+1 day');
  }
  return $out;
}
function push_space(array $feed, string $today, ?array $space = null): array {
  if (!isset($feed['space']['words']) || !is_array($feed['space']['words'])) return $feed;
  $W = $feed['space']['words']; $oldest = (new DateTime($today . ' -' . (int) $feed['space']['days'] . ' days'))->format('Y-m-d');
  $zone = new DateTimeZone('America/New_York'); $kept = array();
  $said = function (string $k) use (&$kept, $space, $W, $oldest, $zone) {
    if (array_key_exists($k, $kept)) return $kept[$k];
    $s = $space === null ? space_of($k) : (isset($space[$k]) ? (array) $space[$k] : null);
    if (!$s || empty($W[$s['s']])) return $kept[$k] = null;
    $d = new DateTime('@' . (int) $s['t']); $d->setTimezone($zone);
    return $kept[$k] = $d->format('Y-m-d') >= $oldest ? array('{answer}' => (string) $W[$s['s']], '{day}' => $d->format('M j')) : null;
  };
  $words = function (array $list, bool $named = false) use ($said, $W) {
    $out = array();
    foreach ($list as $x) { $s = $said((string) $x[0]); if ($s) $out[] = trim(strtr((string) $W[$named || count($list) > 1 ? 'named' : 'one'], $s + array('{listing}' => (string) $x[1]))); }
    return implode(' ', array_filter($out, 'strlen'));
  };
  foreach ($feed['alerts'] as $i => $a) {
    if (isset($a['kind'], $a['lines']) && $a['kind'] === 'week') {
      $did = false;
      foreach ($a['lines'] as $j => $l) { $w = isset($l['space']) ? $words($l['space'], !empty($l['named'])) : ''; if ($w !== '') { $a['lines'][$j]['what'] = rtrim((string) $l['what'], '.') . '. ' . rtrim($w, '.'); $did = true; } }
      if ($did) { $a['text'] = implode(' ', array_map(function ($l) { return $l['when'] . ': ' . $l['what'] . '.'; }, $a['lines'])); $feed['alerts'][$i] = $a; }
    } elseif (isset($a['space'])) {
      $w = $words($a['space']);
      if ($w !== '') $feed['alerts'][$i]['text'] = trim($a['text'] . ' ' . $w);
    }
  }
  return $feed;
}
edit_open(array('emails'));
function se($v) { return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8'); }
function sn($n) { return $n ? number_format($n) : '<span class="nil">0</span>'; }
$tz = new DateTimeZone('America/New_York');
$today = (new DateTime('now', $tz))->format('Y-m-d');
$since = (new DateTime('-59 days', $tz))->format('Y-m-d');   // 60 days, today among them
$week = (new DateTime('-6 days', $tz))->format('Y-m-d');
$dayName = function ($iso) { $d = DateTime::createFromFormat('!Y-m-d', $iso, new DateTimeZone('UTC')); return $d ? $d->format('D M j') : $iso; };

// ----- the counts, from the accounts database -----
$db = edit_db();
$mail = array();     // id => day => array(sent, refused)
$alerts = array();   // day => array(people, dates)
$push = array();     // day => delivered
if ($db !== null) {
  try {
    $st = $db->prepare("SELECT k, day, n FROM tally WHERE day >= ? AND (k LIKE 'sent:%' OR k LIKE 'failed:%' OR k IN ('alerts_people', 'alerts_dates', 'push_sent')) ORDER BY day DESC");
    $st->execute(array($since));
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
      $k = (string) $r['k']; $d = (string) $r['day']; $n = (int) $r['n'];
      if ($k === 'push_sent') { $push[$d] = $n; continue; }
      if ($k === 'alerts_people' || $k === 'alerts_dates') { if (!isset($alerts[$d])) $alerts[$d] = array(0, 0); $alerts[$d][$k === 'alerts_people' ? 0 : 1] = $n; continue; }
      $failed = strpos($k, 'failed:') === 0;
      $id = substr($k, $failed ? 7 : 5);
      if (!isset($mail[$id][$d])) $mail[$id][$d] = array(0, 0);
      $mail[$id][$d][$failed ? 1 : 0] += $n;
    }
  } catch (Exception $e) { /* no tally table until the accounts service has run once */ }
}

// ----- block 1: the site's own emails, in the order The site's emails lists them -----
$NAMES = array(); foreach ($EMAILS_OUT as $e) $NAMES[$e[0]] = $e;
$row = function ($id) use ($mail, $week) {
  $days = isset($mail[$id]) ? $mail[$id] : array();
  $r = array('sent' => 0, 'refused' => 0, 'week' => 0, 'last' => '', 'days' => $days);
  foreach ($days as $d => $c) { $r['sent'] += $c[0]; $r['refused'] += $c[1]; if ($d >= $week) $r['week'] += $c[0]; if ($c[0] && $d > $r['last']) $r['last'] = $d; }
  return $r;
};
$rows = array(); $quiet = array();
foreach ($EMAILS_OUT as $e) {
  $r = $row($e[0]);
  if ($r['sent'] || $r['refused']) $rows[] = array($e[0], $e[1], $e[2], $r);   // linked when it is on The site's emails
  elseif ($e[2]) $quiet[] = $e;   // on The site's emails, and not sent in 60 days
}
// Notes to the site's own address have no page on The site's emails; an id no email has now is one renamed since.
foreach (array_keys($mail) as $id) {
  if (isset($NAMES[$id])) continue;
  $r = $row($id);
  if ($id === 'notice') $rows[] = array($id, 'Notes to the site’s own address (new accounts, claims, schools asked for)', false, $r);
  elseif ($id === 'other') $rows[] = array($id, 'Emails sent without saying which one they were', false, $r);
  else $rows[] = array($id, 'An email under a name it no longer has (' . $id . ')', false, $r);
}
$byDay = array();
foreach ($mail as $id => $days) foreach ($days as $d => $c) { if (!isset($byDay[$d])) $byDay[$d] = array(0, 0); $byDay[$d][0] += $c[0]; $byDay[$d][1] += $c[1]; }
krsort($byDay);
$total = array(0, 0); foreach ($byDay as $c) { $total[0] += $c[0]; $total[1] += $c[1]; }

// ----- block 3: outreach, while the site's own sender is on (the mailbox script's counts, kept 60 days) -----
$out = array('on' => false, 'paused' => false, 'cap' => 0, 'today' => 0, 'days' => array());
if ($OUTREACH_ON && $db !== null) {
  try {
    $st = $db->prepare("SELECT v FROM meta WHERE k = 'mail_info'"); $st->execute();
    $info = json_decode((string) $st->fetchColumn(), true);
    if (is_array($info) && isset($info['outreach']) && is_array($info['outreach'])) {
      $o = $info['outreach'];
      $out = array('on' => !empty($o['on']), 'paused' => !empty($o['paused']), 'cap' => isset($o['cap']) ? (int) $o['cap'] : 0, 'today' => isset($o['today']) ? (int) $o['today'] : 0, 'days' => array());
      if (isset($o['days']) && is_array($o['days'])) foreach ($o['days'] as $d => $c) if (is_string($d) && $d >= $since && is_array($c)) $out['days'][$d] = $c;
      krsort($out['days']);
    }
  } catch (Exception $e) { /* nothing from the script yet */ }
}

// ----- Tomorrow morning: what a follower of one school or listing is due, by the same rules as the emails -----
$tomorrow = (new DateTime('tomorrow', $tz))->format('Y-m-d');
if (PHP_SAPI === 'cli-server' && (string) getenv('PAS_TEST_PUSH') !== '' && isset($_GET['day']) && is_string($_GET['day']) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $_GET['day'])) $tomorrow = $_GET['day'];   // the tests only
$picked = isset($_GET['for']) && is_string($_GET['for']) ? $_GET['for'] : '';
$pickName = '';
foreach ($PICK as $g) foreach ($g[1] as $p) if ($p[0] === $picked) $pickName = $p[1];
$due = null; $sunday = array(); $feedOk = true;
if ($pickName !== '') {
  $feed = push_feed();
  // what programs say about space (step C3), as the emails will end with it
  if ($feed && isset($feed['space'])) {
    $space = array();
    try { foreach ($db->query("SELECT s.listing, s.state, s.updated FROM space s WHERE s.updated > " . (time() - SPACE_DAYS * 86400) . " AND EXISTS (SELECT 1 FROM claims c WHERE c.listing = s.listing AND c.status = 'ok')") as $x) $space[$x['listing']] = array('s' => $x['state'], 't' => (int) $x['updated']); } catch (Throwable $e) { $space = array(); }
    $feed = push_space($feed, $tomorrow, $space);
  }
  if (!$feed) $feedOk = false;
  else {
    $a = push_ahead(array($picked), array(), $feed, $tomorrow, 1);
    $due = isset($a[$tomorrow]) ? $a[$tomorrow] : array();
    if ($picked[0] === 's') { $w = push_ahead(array('w:' . substr($picked, 2)), array(), $feed, $tomorrow, 1); $sunday = isset($w[$tomorrow]) ? $w[$tomorrow] : array(); }
  }
}
$longDay = function ($iso) { $d = DateTime::createFromFormat('!Y-m-d', $iso, new DateTimeZone('UTC')); return $d ? $d->format('l, F j') : $iso; };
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
  if (isset($open['edit/switches/'])) $put('edit/switches/', '16 of 16', '16 of 16 on.', false);
  // how many listings are claimed, of all of them (step A3), the hidden test ones left out of both
  if (isset($open['edit/listings/'])) { $n = $num("SELECT COUNT(DISTINCT listing) FROM claims WHERE status = 'ok' AND listing NOT IN ('p:test-listing-premium', 'p:test-listing-free')"); $put('edit/listings/', (string) $n, $n . ' of 439 claimed.', false); }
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
<title>Staging: Emails out | Philly After School</title>
<meta name="description" content="What the site sent, by which sender, and what tomorrow morning’s email will say.">
<meta name="robots" content="noindex">
<link rel="icon" href="../../favicon.svg?v=88f8afa0" type="image/svg+xml">
<link rel="icon" href="../../favicon.png?v=58f67f81" type="image/png" sizes="48x48">
<meta name="color-scheme" content="only light">
<meta name="theme-color" content="#0A3566">
<link rel="preload" href="../../assets/fonts/atkinson-hyperlegible-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../../assets/site.css?v=42f6d786">
<link rel="stylesheet" href="../../assets/frame.css?v=00085c66">
<link rel="stylesheet" href="../../assets/admin.css?v=c1c27486">
</head>
<body>
<div class="staging-bar" role="note" style="background:#F3C613;color:#0B2140;font-weight:700;font-size:15px;line-height:1.35;text-align:center;padding:8px 14px;border-bottom:3px solid #0B2140">Staging: not the real site. Emails, notifications and changes go to <a href="/outbox/" style="color:inherit;text-decoration:underline">the outbox</a>.</div>
<script>document.documentElement.className+=' js';document.documentElement.setAttribute('data-quiet','');try{if(localStorage.getItem('pas-in')==='1')document.documentElement.className+=' signed'}catch(e){}</script>
<a class="adm-skip" href="#adm-page">Skip to the page</a>
<header class="adm-top">
  <a class="adm-brand" href="../home/"><img src="../../favicon.svg?v=88f8afa0" alt="Philly After School" width="34" height="34"><span>Admin</span></a>
  <details class="adm-menu"><summary>Menu</summary><nav aria-label="Admin pages"><?php echo admin_side('edit/sent/', '../'); ?></nav></details>
  <nav class="adm-acct" aria-label="The site and your account"><a href="../../">View the site</a><a href="../../profile/">My Profile</a><a href="../?out=1">Sign out</a></nav>
</header>
<div class="adm-frame">
  <nav class="adm-side" aria-label="Admin pages"><?php echo admin_side('edit/sent/', '../'); ?></nav>
  <main class="adm-main" id="adm-page" tabindex="-1">
    <div class="adm-head">
    <h1>Emails out</h1>
    <p class="lede">What went out in the last 60 days, and by which sender. Numbers only: never who, and never an email’s words.</p>
    </div>
<?php if (edit_signed_in()) { $pasTeam = array(); foreach (edit_pages() as $pasP) $pasTeam[] = $pasP[0]; if ($pasTeam) echo '<script>try{localStorage.removeItem("pas-admin");localStorage.setItem("pas-team",' . json_encode(implode(',', $pasTeam)) . ')}catch(e){}</script>'; } ?>
<div class="prose stats" data-sent-page>
  <p class="sent-jump"><a href="#site">The site’s own emails</a> · <a href="#morning">The morning and Sunday emails</a> · <a href="#outreach">Outreach</a> · <a href="#notifications">Notifications</a> · <a href="#tomorrow">Tomorrow morning</a></p>

  <section id="site">
  <h2>The site’s own emails</h2>
  <p>Sign-in codes, invitations, the notes to program managers, the answers to suggestions and the rest of <a href="../emails/">The site’s emails</a>, sent by the site’s own mailer (Postmark, or the host’s mail when Postmark isn’t set up). “Refused” is an email the mail service or the host wouldn’t take.</p>
  <?php if (!$rows) { ?><p class="hint">Nothing counted yet. Each email the site sends is counted from the day Emails out went up.</p><?php } else { ?>
  <p><b><?php echo number_format($total[0]); ?></b> sent in 60 days<?php if ($total[1]) { ?>, <b><?php echo number_format($total[1]); ?></b> refused<?php } ?>. Tap an email for its days.</p>
  <div class="sent-list">
  <?php foreach ($rows as $x) { $r = $x[3]; ?><details class="sent-row" id="sent-<?php echo se($x[0]); ?>">
    <summary><span class="sent-name"><?php if ($x[2]) { ?><a href="../emails/#email-<?php echo se($x[0]); ?>"><?php echo se($x[1]); ?></a><?php } else { echo se($x[1]); } ?></span>
      <span class="sent-sum"><?php echo number_format($r['sent']); ?> sent<?php if ($r['week']) { ?> (<?php echo number_format($r['week']); ?> in the last 7 days)<?php } ?><?php if ($r['refused']) { ?>, <b class="sent-bad"><?php echo number_format($r['refused']); ?> refused</b><?php } ?><?php if ($r['last'] !== '') { ?>. Last sent <?php echo se($dayName($r['last'])); ?><?php } ?>.</span></summary>
    <table class="stat-table"><thead><tr><th scope="col">Day</th><th scope="col">Sent</th><th scope="col">Refused</th></tr></thead><tbody>
    <?php foreach ($r['days'] as $d => $c) { ?><tr><th scope="row"><?php echo se($dayName($d)); ?></th><td><?php echo sn($c[0]); ?></td><td><?php echo sn($c[1]); ?></td></tr><?php } ?>
    </tbody></table>
  </details>
  <?php } ?>
  </div>
  <details class="sent-days"><summary>Every day, all of them together</summary>
    <div class="stat-scroll"><table class="stat-table"><thead><tr><th scope="col">Day</th><th scope="col">Sent</th><th scope="col">Refused</th></tr></thead><tbody>
    <?php foreach ($byDay as $d => $c) { ?><tr><th scope="row"><?php echo se($dayName($d)); ?></th><td><?php echo sn($c[0]); ?></td><td><?php echo sn($c[1]); ?></td></tr><?php } ?>
    </tbody><tfoot><tr><th scope="row">60 days</th><td><?php echo sn($total[0]); ?></td><td><?php echo sn($total[1]); ?></td></tr></tfoot></table></div>
  </details>
  <?php } ?>
  <?php if ($quiet) { ?><p class="hint sent-quiet">Not sent in the last 60 days: <?php $i = 0; foreach ($quiet as $e) { if ($i++) echo ' · '; ?><a href="../emails/#email-<?php echo se($e[0]); ?>"><?php echo se($e[1]); ?></a><?php } ?>.</p><?php } ?>
  </section>

  <section id="morning">
  <h2>The morning and Sunday emails</h2>
  <p>The dates emails Klaviyo sends from the site’s dates feed: the news of a sign-up date, its reminders, days off, the welcome email, and on Sundays this week at your school. Each morning the job that tells Klaviyo who is due one hands the site the day’s totals: how many people got an email, and how many dates those emails carried between them.</p>
  <?php if (!$alerts) { ?><p class="hint">Nothing counted yet. The morning job hands its totals over from the day Emails out went up.</p><?php } else { ?>
  <div class="stat-scroll"><table class="stat-table"><thead><tr><th scope="col">Morning</th><th scope="col">People emailed</th><th scope="col">Dates in them</th></tr></thead><tbody>
  <?php foreach ($alerts as $d => $c) { ?><tr><th scope="row"><?php echo se($dayName($d)); ?></th><td><?php echo sn($c[0]); ?></td><td><?php echo sn($c[1]); ?></td></tr><?php } ?>
  </tbody></table></div>
  <?php } ?>
  </section>

  <section id="outreach">
  <h2>Outreach</h2>
  <?php if (!$OUTREACH_ON) { ?><p>Outreach is sent from the mail-merge sheet, not from the site: the sheet’s “Sent on” and “Replied” columns are its record. The site’s own outreach sender is off.</p>
  <?php } elseif (!$out['days'] && !$out['on']) { ?><p class="hint">The mailbox script hasn’t reported any outreach yet.</p>
  <?php } else { ?>
  <p>The mailbox script’s outreach sender, from contact@: <?php echo $out['on'] ? 'on' : 'off'; ?>, <?php echo number_format($out['today']); ?> sent today against a cap of <?php echo number_format($out['cap']); ?> a day.<?php if ($out['paused']) { ?> <b class="sent-bad">Paused: too many bounces or opt-outs this week.</b><?php } ?></p>
  <div class="stat-scroll"><table class="stat-table"><thead><tr><th scope="col">Day</th><th scope="col">Sent</th><th scope="col">Bounced</th><th scope="col">Opted out</th><th scope="col">Replied</th></tr></thead><tbody>
  <?php foreach ($out['days'] as $d => $c) { ?><tr><th scope="row"><?php echo se($dayName($d)); ?></th><?php foreach (array('sent', 'bounced', 'optout', 'replied') as $k) { ?><td><?php echo sn(isset($c[$k]) ? (int) $c[$k] : 0); ?></td><?php } ?></tr><?php } ?>
  </tbody></table></div>
  <?php } ?>
  </section>

  <section id="notifications">
  <h2>Phone notifications</h2>
  <p>The morning’s notifications to the phones and computers that turned them on, as they were delivered.</p>
  <?php if (!$push) { ?><p class="hint">None delivered in the last 60 days.</p><?php } else { ?>
  <div class="stat-scroll"><table class="stat-table"><thead><tr><th scope="col">Morning</th><th scope="col">Delivered</th></tr></thead><tbody>
  <?php foreach ($push as $d => $n) { ?><tr><th scope="row"><?php echo se($dayName($d)); ?></th><td><?php echo sn($n); ?></td></tr><?php } ?>
  </tbody></table></div>
  <?php } ?>
  </section>

  <section id="tomorrow">
  <h2>Tomorrow morning</h2>
  <p>Pick a school or a listing to see the dates a family that follows it is due tomorrow morning, <?php echo se($longDay($tomorrow)); ?>, worked out the way the morning’s emails and notifications are. Public dates only: nothing here is about anyone’s account.</p>
  <form method="get" action="./#tomorrow" class="sent-pick">
    <label for="sent-for">School or listing</label>
    <select id="sent-for" name="for"><option value="">Pick one</option><?php foreach ($PICK as $g) { ?><optgroup label="<?php echo se($g[0]); ?>"><?php foreach ($g[1] as $p) { ?><option value="<?php echo se($p[0]); ?>"<?php if ($p[0] === $picked) echo ' selected'; ?>><?php echo se($p[1]); ?></option><?php } ?></optgroup><?php } ?></select>
    <button type="submit" class="btn">Show tomorrow</button>
  </form>
  <?php if ($pickName !== '' && !$feedOk) { ?><p class="hint">The dates feed isn’t on the site yet, so there is nothing to work it out from.</p>
  <?php } elseif ($pickName !== '') { ?><div class="panel sent-due" id="due">
    <?php if (!$due) { ?><p>Nothing is due tomorrow morning for a family that follows <?php echo se($pickName); ?>.</p>
    <?php } else { $note = push_note($due, $feed); ?><p>A family that follows <?php echo se($pickName); ?> is due <?php echo count($due) === 1 ? 'one date' : count($due) . ' dates'; ?> tomorrow morning:</p>
    <ul><?php foreach ($due as $a) { $one = push_note(array($a), $feed); ?><li><b><?php echo se($one['title']); ?></b><?php if ($one['body'] !== '') { ?>: <?php echo se($one['body']); ?><?php } ?></li><?php } ?></ul>
    <p class="hint">On a phone that takes notifications, it is one notification: “<?php echo se($note['title']); ?>”<?php if ($note['body'] !== '') { ?>, “<?php echo se($note['body']); ?>”<?php } ?>. By email, it is one email with every date in it.</p>
    <?php } ?>
    <?php if ($sunday) { ?><p>A family that also takes <?php echo se($pickName); ?>’s Sunday email gets this week at the school: <?php $i = 0; foreach ($sunday as $a) { if ($i++) echo '; '; $one = push_note(array($a), $feed); echo '<b>' . se($one['title']) . '</b>'; } ?>.</p><?php } ?>
  </div><?php } ?>
  </section>

  <p class="hint">The dates emails and the welcome series are templates in Klaviyo (their sources are in <code>email/</code> in the repository), and how many were opened and clicked is in Klaviyo, which has its own sign-in. To see any of the site’s own emails in your inbox, use “Send it to me” on <a href="../emails/">The site’s emails</a>.</p>
</div>

  </main>
</div>
<script src="../../assets/site.js?v=5f5ef4f9" data-edit="{&quot;js&quot;:&quot;../../assets/edit.js?v=1646bb83&quot;,&quot;send&quot;:&quot;../../edit/send.php&quot;,&quot;home&quot;:&quot;../../edit/&quot;,&quot;contact&quot;:&quot;contact@phillyafterschool.org&quot;}" data-api="../../groups/api.php"></script>
</body>
</html>
