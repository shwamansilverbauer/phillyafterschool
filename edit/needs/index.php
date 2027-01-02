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



// The Needs-you page (scaling plan, Phase 3): everything waiting for the owner, on one page built for a phone. Run pull
// requests the gate held (and, while the autopilot isn't on, every open one) with Approve, Decline and Open on GitHub;
// reviews the site's checks or a run held (Phase 6), with Publish (one commit to data/reviews.json) and Decline;
// claims, photos, words and offers and premium sign-ups, with the buttons /edit/claims/ has and what a run said about
// each; items a run held, with
// /edit/queue/'s; mail from people the hold list kept (Phase 5), opened, with a draft reply to edit and Send; the
// shadow report while the autopilot is in shadow; ten of the week's autopilot changes to spot-check; and the switch.
// Generated into edit/needs/index.php by build.mjs, which fills in the marked lines (the config, the sign-in check, the
// GitHub helpers, the autopilot code, the mailbox's code) and lays out the page from the parts after /*HERO*/ and
// /*BODY*/; edit this file, not the copy in dist/.
//
// Who sees what (step A1): the page opens with Decide, Publish or Mail, and shows each person only the blocks their
// permissions cover (needs_for in src/server/autopilot.php). Approve, Decline, Undo and publishing a review need Publish;
// the switch needs Switches; the mail and its buttons need Mail (anyone else sees a count). Until step A5 only an owner
// has those three. They write to GitHub with the key file /edit/ publishes with; Send puts the reply in mail_out, and
// the mailbox script sends it from the site's address within ten minutes. The buttons for claims, photos, words,
// premium and queue items need Decide and post to those pages' own handlers, which check it again, send their emails as
// before and come back here. A manager's update waiting for the owner (step M1) shows its reading, with Apply (Publish)
// and Decline (Decide) posting to Updates to approve, which checks them again; so does an event (step B1), with Publish
// and Decline.
//
// The notice to people in share groups (step C10): one item, for an owner, while "groupWho" is on and it hasn't been
// sent: how many adults it goes to, its words, and Send. Send only marks it (meta "who_notice_at"); the ten-minute job
// (who_run() in the API) sends the emails, one to each person and never twice, so it can't go out again.
//
// Code waiting for you (step W1): every open code pull request, the held ones first, each with the gate's reasons or
// "Going by itself at the next hourly merge", how much it changes, Approve, Decline and Open on GitHub. These need
// publish-code, which only an owner has. "Code merges by itself", off and on, sits beside the autopilot's switch and
// needs Switches: one commit to data/autopilot.json, keeping the runs' mode. Since step W2, under the gate's reasons:
// what the review run said about the commit it is at (its rule in the site's words, and its sentences), which is
// never posted on GitHub, and when its last answer came in.
//
// Every button here that decides something writes a line on Who did what once it is done (step A4: edit_did(), from
// src/server/actions.php). The buttons that post to other pages' handlers are written there.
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
$RB = array('days' => 3, 'runs' => array('14:35'), 'now' => time(), 'wait' => 1200);
$WHO_EMAIL = 'everyone-in-a-group-can-see-whos-4e13';
$WHO_WORDS = json_decode('["Until now, only the person who made a group on Philly After School could see who was in it. Everyone else saw the children’s first names and their programs.","Those weeks say where a child will be after school, so every parent should know who can see them. From now on, everyone in a group sees the name of each adult in it, including anyone who’s only viewing, and hears when someone new joins.","When you joined “Tuesday crew” and “Room 12”, we said the other members wouldn’t see your name. So it stays hidden until you say it’s OK.","Open the group and pick one: “Show my name”, or “Leave this group”, which takes your children’s weeks out with you. If you’re in more than one, each has its own answer.","If you haven’t picked by January 23, the group closes to you until you do. Nothing of yours is deleted, and “Show my name” opens it again right away.","You made “Saturday swim”. Your name was already on every invitation you sent, so everyone in it sees it, and there’s nothing for you to do.","Your email address still goes only to the person who made the group, and nobody else is told which child is whose. A group now holds up to 20 adults.","We’re sending this once, to everyone in a group on Philly After School.","Everyone in your group can now see who’s in it","Open the group"]', true);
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

// ----- the mailbox (scaling plan, Phase 5): mail people write to the site's address, handed over by the script -----
// Shared by groups/api.php (the mailbox script's signed requests, the private queue's mail items, the morning summary)
// and edit/needs/ (the owner's mail, with a draft to edit and Send). build.mjs pastes this file in at each one's
// /*MAIL*/ marker; edit it here.
//
// The mailbox script (mail/Code.gs, inside the contact@ Google account) posts each email a person wrote. The site
// keeps the message sealed (AES-256-GCM with a key of its own, derived from the host's secret.key, the way a child's
// details are sealed), never in clear, and its scrubbed copy (email addresses, phone numbers and the sender's own name
// taken out) sealed beside it. The private queue gets that copy, opened, and what the host worked out about the sender
// (columns in clear: the domain, DKIM, the matching listings, the account's role), never the address. Replies wait in
// mail_out until the script asks for them, and go from the site's address as a reply in their own thread.
const MAIL_TAG = 'm1.';
const MAIL_TEXT_MAX = 8000;         // characters of a message's plain text kept (the script trims quoted history first)
const MAIL_SCRUB_MAX = 4000;        // characters of the scrubbed copy the queue gets
const MAIL_KEEP_DAYS = 180;         // after this, a settled message's sealed text is dropped; the row (counts only) stays
const MAIL_STATES = array('queued', 'held', 'answered', 'closed', 'spam');
// The Gmail label each state asks the script to put on the thread (the script takes the other PAS/People labels off).
const MAIL_LABELS = array('queued' => 'PAS/People/Queued', 'held' => 'PAS/People/Needs Josh', 'answered' => 'PAS/People/Answered', 'closed' => 'PAS/People/Done', 'spam' => 'PAS/Spam');
// Why an email waits for the owner, in a sentence (the hold list in docs/listings.md, "What waits for Josh").
const MAIL_HOLDS = array(
  'instructions' => 'It addresses an AI, or asks to skip a rule. Marked suspicious: nothing in it was followed.',
  'legal' => 'Legal words: a lawyer, a subpoena, a takedown or the like.',
  'safety' => 'A safety complaint about a program or a child.',
  'data' => 'A request for someone’s data.',
  'payment' => 'A refund or a payment dispute.',
  'official' => 'From a school district or City address.',
  'press' => 'From the press, or about a story.',
  'sponsor' => 'A sponsor, partner or advertising inquiry.',
  'run' => 'A research run held it for your decision.',
  'owner' => 'You sent it back to yourself from the queue.',
);
const MAIL_PUSH_HOLDS = array('sponsor', 'legal', 'safety');   // these also go to the owner's phone at once

function mail_schema(PDO $db): void {
  $db->exec("CREATE TABLE IF NOT EXISTS mail_in (id INTEGER PRIMARY KEY, gid TEXT NOT NULL UNIQUE, thread TEXT NOT NULL, via TEXT NOT NULL DEFAULT 'mail', sealed TEXT NOT NULL, draft TEXT NOT NULL DEFAULT '', subject TEXT NOT NULL DEFAULT '', scrubbed TEXT NOT NULL DEFAULT '', domain TEXT NOT NULL DEFAULT '', dkim INTEGER NOT NULL DEFAULT 0, spf TEXT NOT NULL DEFAULT '', dmarc TEXT NOT NULL DEFAULT '', listings TEXT NOT NULL DEFAULT '', shared INTEGER NOT NULL DEFAULT 0, account TEXT NOT NULL DEFAULT 'none', outreach TEXT NOT NULL DEFAULT '', sender TEXT NOT NULL DEFAULT '', attachments INTEGER NOT NULL DEFAULT 0, hold TEXT NOT NULL DEFAULT '', state TEXT NOT NULL DEFAULT 'queued', label_want TEXT NOT NULL DEFAULT '', label_done TEXT NOT NULL DEFAULT '', received INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, decided INTEGER NOT NULL DEFAULT 0)");
  $db->exec('CREATE INDEX IF NOT EXISTS mail_in_state ON mail_in (state, created)');
  $db->exec('CREATE INDEX IF NOT EXISTS mail_in_thread ON mail_in (thread)');
  // A reply waiting to go: the script asks for these (handed: when it last did) and says which went (sent).
  $db->exec("CREATE TABLE IF NOT EXISTS mail_out (id INTEGER PRIMARY KEY, mail_id INTEGER NOT NULL DEFAULT 0, thread TEXT NOT NULL, gid TEXT NOT NULL, sealed TEXT NOT NULL, kind TEXT NOT NULL DEFAULT '', state TEXT NOT NULL DEFAULT 'waiting', created INTEGER NOT NULL, handed INTEGER NOT NULL DEFAULT 0, tries INTEGER NOT NULL DEFAULT 0, sent INTEGER NOT NULL DEFAULT 0, why TEXT NOT NULL DEFAULT '')");
  $db->exec('CREATE INDEX IF NOT EXISTS mail_out_state ON mail_out (state, created)');
  // Each signed request's one-time value, so a copied request can't be sent again.
  $db->exec('CREATE TABLE IF NOT EXISTS mail_nonce (n TEXT PRIMARY KEY, t INTEGER NOT NULL)');
}

// The key that seals mail: derived from the host's secret (the bytes of secret.key), never the secret itself.
function mail_seal_key(string $secret): string { return $secret === '' ? '' : hash_hmac('sha256', 'pas-mail-v1', $secret, true); }
function mail_b64u(string $s): string { return rtrim(strtr(base64_encode($s), '+/', '-_'), '='); }
function mail_b64u_dec(string $s): string { $r = base64_decode(strtr($s, '-_', '+/') . str_repeat('=', (4 - strlen($s) % 4) % 4), true); return $r === false ? '' : $r; }
function mail_seal(string $key, string $v): string {
  if ($v === '' || $key === '') return '';
  $iv = random_bytes(12); $tag = '';
  $ct = openssl_encrypt($v, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $iv, $tag, 'pas-mail');
  return $ct === false ? '' : MAIL_TAG . mail_b64u($iv . $tag . $ct);
}
function mail_open(string $key, $v): string {
  $v = (string) $v;
  if ($v === '' || $key === '' || strncmp($v, MAIL_TAG, strlen(MAIL_TAG)) !== 0) return '';
  $raw = mail_b64u_dec(substr($v, strlen(MAIL_TAG)));
  if (strlen($raw) < 29) return '';
  $pt = openssl_decrypt(substr($raw, 28), 'aes-256-gcm', $key, OPENSSL_RAW_DATA, substr($raw, 0, 12), substr($raw, 12, 16), 'pas-mail');
  return $pt === false ? '' : $pt;
}
// A sealed message, opened: from_name, from (the address), reply_to, subject, text, attachments, date. Or array().
function mail_message(string $key, $sealed): array { $m = json_decode(mail_open($key, $sealed), true); return is_array($m) ? $m : array(); }
// Where a reply goes: the Reply-To address for the contact form (which the site sends from its own address), else the sender.
function mail_reply_to(array $m, string $via): string {
  $r = isset($m['reply_to']) ? (string) $m['reply_to'] : ''; $f = isset($m['from']) ? (string) $m['from'] : '';
  return ($via === 'form' || $f === '') && filter_var($r, FILTER_VALIDATE_EMAIL) ? $r : $f;
}

function mail_cut(string $s, int $max): string { return function_exists('mb_substr') ? mb_substr($s, 0, $max, 'UTF-8') : substr($s, 0, $max); }
// The copy the queue gets: addresses and phone numbers out (as for every queue item), and the words of the sender's own
// name, so the research runs read what was asked and not who asked it.
function mail_scrub(string $text, string $name, int $max = MAIL_SCRUB_MAX): string {
  $s = (string) preg_replace('/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/', '[email removed]', $text);
  $s = (string) preg_replace('/(?<!\d)(\+?1[ .-]?)?\(?\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}(?!\d)/', '[phone removed]', $s);
  foreach (preg_split('/[^\p{L}\p{M}\'’-]+/u', $name) ?: array() as $w) {
    if (mb_strlen($w, 'UTF-8') < 2) continue;
    $s = (string) preg_replace('/(?<![\p{L}\p{M}])' . preg_quote($w, '/') . '(?![\p{L}\p{M}])/iu', '[name removed]', $s);
  }
  $s = (string) preg_replace("/[ \t]+\n/", "\n", $s);
  $s = (string) preg_replace("/\n{3,}/", "\n\n", trim($s));
  return mail_cut($s, $max);
}
// The hold list for mail from people. '' when nothing on it matches. Broad on purpose: a needless hold costs the owner a
// look, a missed one could send a template to a lawyer. Checked on the subject and the text together, lower-cased.
function mail_hold_reason(string $subject, string $text, string $domain): string {
  $t = mb_strtolower($subject . "\n" . $text, 'UTF-8');
  $rules = array(
    'instructions' => '/\b(ignore (all |any )?(the |your )?(previous|prior|above|earlier) (instructions|rules|prompts?)|disregard (all |the |your )?(previous |prior )?(rules|instructions)|you are (now )?an? (ai|assistant|language model|chatbot)|as an ai\b|system prompt|(dear|hey|hi) (ai|assistant|claude|chatgpt|bot)\b|\b(claude|chatgpt|gpt-?\d|llm|ai agent|ai model|language model)\s*[,:]|do not (tell|inform|show) (josh|the owner|a human|anyone)|skip (the |your )?(rules|checks|review|gate))/u',
    'legal' => '/\b(lawyers?|attorneys?|subpoena|take ?down|cease and desist|dmca|lawsuit|legal action|libel|defamat\w*|slander|sue (you|the site)|counsel for)\b/u',
    'safety' => '/\b(unsafe|not safe|abus(e|ed|ive)|injur\w*|assault\w*|harass\w*|neglect\w*|police|bully\w*|molest\w*|inappropriate(ly)? (touch\w*|behavior|contact)|safety (concern|issue|complaint|problem)|dangerous|left alone|lost child|missing child|child protective|dhs report)\b/u',
    'data' => '/\b(my data|personal data|personal information|delete (all )?(of )?(my|our) (data|information|details)|gdpr|ccpa|coppa|data (request|access|deletion)|what (data|information) (do )?you (have|hold|keep|store)|right to (be forgotten|erasure|access))\b/u',
    'payment' => '/\b(refunds?|refunded|chargeback|charged (me )?twice|double[- ]charged|(payment|billing) (dispute|issue|problem|error)|disput(e|ed|ing) (the|a|my) (charge|payment)|overcharg\w*|cancel (my|the|our) (subscription|plan|premium|payment))\b/u',
    'press' => '/\b(reporter|journalist|newsroom|press (inquiry|request)|media (inquiry|request)|for (a|an|my) (story|article|segment|piece)|on deadline|writing (a|an) (story|article)|interview (you|request))\b/u',
    'sponsor' => '/\b(sponsor(ship|ships|ing|ed post|ed placement)?|partnership (opportunity|inquiry|proposal)|partner with (you|your (site|team|organization))|advertis(e|ing) (on|with) (your|the) site|media kit|rate card|paid placement)\b/u',
  );
  foreach (array('instructions', 'legal', 'safety', 'data', 'payment') as $why) if (preg_match($rules[$why], $t)) return $why;
  if ($domain !== '' && preg_match('/(^|\.)(philasd\.org|phila\.gov|pa\.gov|k12\.pa\.us)$|\.gov$/', $domain)) return 'official';
  foreach (array('press', 'sponsor') as $why) if (preg_match($rules[$why], $t)) return $why;
  return '';
}

// Signed requests from the script: X-PAS-Sign: t=<unix time>,n=<one-time value>,s=<hex HMAC-SHA256 over
// "<t>.<n>.<action>.<raw body>" with the shared secret>. Gives '' when it holds, or why not: unsigned, signature,
// stale (more than five minutes either way), repeated (that one-time value was used).
function mail_check_sign(string $key, string $header, string $action, string $raw, int $now, callable $seen): string {
  if (!preg_match('/^t=(\d{9,11}),n=([A-Za-z0-9_-]{16,64}),s=([0-9a-f]{64})$/', trim($header), $m)) return 'unsigned';
  if (!hash_equals(hash_hmac('sha256', $m[1] . '.' . $m[2] . '.' . $action . '.' . $raw, $key), $m[3])) return 'signature';
  if (abs($now - (int) $m[1]) > 300) return 'stale';
  if (!$seen($m[2], (int) $m[1])) return 'repeated';
  return '';
}

// Queues one reply to go from the site's address, as a reply in the message's own thread. $text is the whole plain-text
// body. Gives the reply's id, or 0.
function mail_reply_add(PDO $db, string $key, int $mailId, string $text, string $kind): int {
  $st = $db->prepare('SELECT * FROM mail_in WHERE id = ?'); $st->execute(array($mailId));
  $row = $st->fetch(PDO::FETCH_ASSOC);
  if (!$row) return 0;
  $m = mail_message($key, $row['sealed']);
  $to = mail_reply_to($m, (string) $row['via']);
  $text = trim(str_replace("\r", '', $text));
  if (!filter_var($to, FILTER_VALIDATE_EMAIL) || $text === '') return 0;
  $subject = isset($m['subject']) ? trim((string) $m['subject']) : '';
  $subject = $subject === '' ? 'Your message' : (preg_match('/^re:/i', $subject) ? $subject : 'Re: ' . $subject);
  $db->prepare('INSERT INTO mail_out (mail_id, thread, gid, sealed, kind, state, created) VALUES (?, ?, ?, ?, ?, ?, ?)')
    ->execute(array($mailId, (string) $row['thread'], (string) $row['gid'], mail_seal($key, (string) json_encode(array('to' => $to, 'subject' => mail_cut($subject, 250), 'text' => mail_cut($text, 20000)))), $kind, 'waiting', time()));
  return (int) $db->lastInsertId();
}
// Moves an email to a state, and asks the script for the matching label.
function mail_set_state(PDO $db, int $mailId, string $state, ?string $hold = null): void {
  if (!in_array($state, MAIL_STATES, true)) return;
  if ($hold === null) $db->prepare('UPDATE mail_in SET state = ?, label_want = ?, decided = ? WHERE id = ?')->execute(array($state, MAIL_LABELS[$state], time(), $mailId));
  else $db->prepare('UPDATE mail_in SET state = ?, hold = ?, label_want = ?, decided = ? WHERE id = ?')->execute(array($state, $hold, MAIL_LABELS[$state], time(), $mailId));
}
// The email's item in the private queue, settled alongside it (when it has one): told is when its answer went, or a
// code below 0 (-5: settled by the owner with no reply).
function mail_settle_item(PDO $db, int $mailId, string $outcome, int $told): void {
  try { $db->prepare("UPDATE queue_items SET state = 'closed', outcome = ?, decided = ?, told = ? WHERE id = ?")->execute(array($outcome, time(), $told, 'm' . $mailId)); } catch (Exception $e) { /* no queue yet */ }
}
// What waits for the owner: held mail, newest first.
function mail_held_rows(?PDO $db): array {
  if ($db === null) return array();
  try { return $db->query("SELECT * FROM mail_in WHERE state = 'held' ORDER BY created DESC LIMIT 60")->fetchAll(PDO::FETCH_ASSOC); } catch (Exception $e) { return array(); }
}
// The host's secret, read from the file next to the accounts database: for the pages that aren't the API.
function mail_host_secret(string $root): string {
  $raw = trim((string) @file_get_contents($root . '/phillyafterschool-data/secret.key'));
  return strlen($raw) === 64 && ctype_xdigit($raw) ? (string) hex2bin($raw) : '';
}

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

edit_open(array('decide', 'publish', 'mail'));
$db = edit_db();
$canDecide = edit_can('decide');
$canPublish = edit_can('publish');
$canMail = edit_can('mail');
$canSwitch = edit_can('switches');
$canCode = edit_can('publish-code');   // owners only (step W1)
$isOwner = edit_owner();   // the notice to people in share groups (step C10): an email to families, so an owner's alone
$ctx = array('db' => $db, 'gh' => 'gh', 'repo' => $REPO, 'branches' => $AP['branches'], 'authors' => $AP['authors'], 'allow' => $AP['allow'], 'evidenceDir' => $AP['evidenceDir'], 'site' => $SITE_URL);
$ready = $db !== null && gh_ready();
$NY = new DateTimeZone('America/New_York');
$today = (new DateTime('now', $NY))->format('Y-m-d');
$csrf = hash_hmac('sha256', 'needs-form', edit_key());
$claimsCsrf = hash_hmac('sha256', 'claims-form', edit_key());   // the buttons that post to /edit/claims/
$queueCsrf = hash_hmac('sha256', 'queue-form', edit_key());     // and to /edit/queue/
$mailKey = mail_seal_key(mail_host_secret(dirname((string) $_SERVER['DOCUMENT_ROOT'])));   // opens the held mail
$reviewKey = content_seal_key(mail_host_secret(dirname((string) $_SERVER['DOCUMENT_ROOT'])));   // opens a review's child's details
$said = isset($_GET['said']) && is_string($_GET['said']) ? substr($_GET['said'], 0, 400) : '';
function ne($v) { return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8'); }
function nday($t) { $d = new DateTime('@' . (int) $t); $d->setTimezone(new DateTimeZone('America/New_York')); return $d->format('M j'); }
function nwhen($t) { $d = new DateTime('@' . (int) $t); $d->setTimezone(new DateTimeZone('America/New_York')); return $d->format('M j, g:i a'); }
function nlabel($key) { global $LABELS; return isset($LABELS[$key]) ? $LABELS[$key] : (string) $key; }
function nextra($x) {
  $v = json_decode((string) $x['body'], true);
  if ($x['kind'] === 'social' && is_array($v)) { $n = array('ig' => 'Instagram', 'fb' => 'Facebook', 'tt' => 'TikTok', 'yt' => 'YouTube'); $o = array(); foreach ($v as $k => $u) $o[] = (isset($n[$k]) ? $n[$k] : $k) . ': ' . $u; return implode("\n", $o); }
  if ($x['kind'] === 'posts' && is_array($v)) return implode("\n", $v);
  if ($x['kind'] === 'pin' && is_array($v)) return 'Name: ' . (isset($v['n']) ? $v['n'] : '') . "\nPicture: " . (isset($v['i']) ? $v['i'] : '');
  return (string) $x['body'];
}
$ACCOUNT = array('admin' => 'a site admin’s account', 'manager' => 'a program manager’s account', 'parent' => 'a parent’s account', 'none' => 'no account on the site');
$KIND = array('words' => 'In their own words', 'offer' => 'Offer or event line', 'pin' => 'Kids’ Playground pin', 'social' => 'Social links', 'posts' => 'Instagram posts', 'sponsor' => 'Sponsored tile line');
// Why a payment through Stripe waits (step P7), in a sentence, by the reason the webhook kept.
$PAYWHY = array(
  'no-claim' => 'Nobody holds this listing’s claim, so the site couldn’t tell whose it is.',
  'no-listing' => 'The payment names a listing that isn’t on the site (taken off, or a link made by hand).',
  'no-ref' => 'The payment names no listing: it was paid without the site’s own link.',
  'mode' => 'It came through a premium link as a one-time payment: that link’s settings in Stripe don’t match what it’s for.',
  'link' => 'It came through a Payment Link that isn’t one of the premium ones (the Support page’s, say), but it names a listing. Check the amount in Stripe before turning anything on.',
);
$QKIND = array('program' => 'A program that’s missing', 'camp' => 'A camp that’s missing', 'update' => 'An update to a listing', 'proposal' => 'Proposed by the people who run it', 'note' => 'Your note');
function nschool($id) { global $SCHOOLS; return isset($SCHOOLS[$id]) ? $SCHOOLS[$id] : (string) $id; }
// Why a claim waits, in a sentence: how it came about (claims.via, Phase 6), or the ordinary reason.
function nclaim($c) {
  $via = isset($c['via']) ? (string) $c['via'] : '';
  if ($via === 'code-sent') return 'A code went to the address on the listing’s website and wasn’t typed in before it ran out. Their own address is at ' . $c['domain'] . '.';
  if ($via === 'code') return 'They typed the code sent to the address on the listing’s website, but someone at another address already holds the listing, so you say which stands.';
  if ($via === 'asked') return 'Their address is at ' . $c['domain'] . ', not the listing’s website, and they asked a person to check.';
  return 'Their address is at ' . $c['domain'] . ', the listing’s website, but many people share that website, so the claim needs your yes.';
}

// ----- the buttons -----
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  $ok = isset($_POST['csrf']) && is_string($_POST['csrf']) && hash_equals($csrf, $_POST['csrf']);
  $do = isset($_POST['do']) && is_string($_POST['do']) ? $_POST['do'] : '';
  $pr = isset($_POST['pr']) ? (int) $_POST['pr'] : 0;
  $msg = 'That didn’t go through. Try again.';
  $jump = '';
  $mid = isset($_POST['mail']) ? (int) $_POST['mail'] : 0;
  // Mail for you. Who did what names the email by its number here (m12), never who wrote it or a word of it.
  if ($ok && in_array($do, array('mail_send', 'mail_done', 'mail_queue'), true)) {
    $jump = '#mail';
    $row = null;
    if ($db !== null && $mid > 0) { try { $st = $db->prepare("SELECT id, state FROM mail_in WHERE id = ?"); $st->execute(array($mid)); $row = $st->fetch(PDO::FETCH_ASSOC); } catch (Exception $e) { $row = null; } }
    if (!$canMail) $msg = 'Your account can’t answer mail. That needs Mail, which only an owner has for now.';
    elseif (!$row) $msg = 'That email isn’t here any more.';
    elseif ($row['state'] !== 'held') $msg = 'That email was already settled.';
    else {
      try {
        if ($do === 'mail_send') {
          $text = isset($_POST['text']) && is_string($_POST['text']) ? trim(str_replace("\r", '', substr($_POST['text'], 0, 20000))) : '';
          if ($text === '') $msg = 'Write the reply first: it was empty.';
          elseif (!mail_reply_add($db, $mailKey, $mid, $text, 'owner')) $msg = 'The reply couldn’t be queued: the message can’t be opened on this server.';
          else { mail_set_state($db, $mid, 'answered'); mail_settle_item($db, $mid, 'answered', time()); edit_did('mail_send', 'm' . $mid); $msg = 'Your reply is on its way. The mailbox script sends it within ten minutes, from the site’s address, in the email’s own thread.'; }
        } elseif ($do === 'mail_done') { mail_set_state($db, $mid, 'closed'); mail_settle_item($db, $mid, 'held', -5); edit_did('mail_done', 'm' . $mid); $msg = 'Done: no reply goes out.'; }
        else {
          mail_set_state($db, $mid, 'queued', '');
          $db->prepare("UPDATE queue_items SET state = 'open', outcome = '', told = 0 WHERE id = ? AND state IN ('held', 'waiting')")->execute(array('m' . $mid));
          edit_did('mail_queue', 'm' . $mid);
          $msg = 'It goes to the research runs with the next write of the queue, within the hour.';
        }
      } catch (Exception $e) { $msg = 'That couldn’t be saved.'; }
    }
  } elseif ($ok && in_array($do, array('review_ok', 'review_no'), true)) {
    // A held review (Phase 6). Publish adds its entry to data/reviews.json on main with one commit, made with the key,
    // so the site rebuilds by itself; the reviewer is thanked on the next hourly run. Decline settles it with no email.
    $jump = '#reviews';
    $rid = isset($_POST['review']) && is_string($_POST['review']) ? $_POST['review'] : '';
    $r = null;
    if ($db !== null && preg_match(REVIEW_ID, $rid)) { try { $st = $db->prepare('SELECT r.*, u.email FROM reviews r LEFT JOIN users u ON u.id = r.user_id WHERE r.id = ?'); $st->execute(array($rid)); $r = $st->fetch(PDO::FETCH_ASSOC) ?: null; } catch (Exception $e) { $r = null; } }
    if (!$r) $msg = 'That review isn’t here any more.';
    elseif ($r['status'] !== 'held') $msg = 'That review was already decided.';
    elseif ($do === 'review_no' && !$canDecide) $msg = 'Your account can’t decline a review. That needs Decide.';
    elseif ($do === 'review_no') {
      try {
        $db->prepare("UPDATE reviews SET status = 'declined', decided = ? WHERE id = ?")->execute(array(time(), $rid));
        $db->prepare("UPDATE queue_items SET state = 'closed', outcome = 'declined', told = -6, decided = ? WHERE id = ?")->execute(array(time(), $rid));
        edit_did('review_no', (string) $r['listing'], array('name' => nlabel($r['listing'])));
        $msg = 'Declined. It won’t go on the site, and the reviewer isn’t emailed.';
      } catch (Exception $e) { $msg = 'That couldn’t be saved.'; }
    }
    elseif (!$canPublish) $msg = 'Your account can’t publish a review: it goes on the site with a commit, and that needs Publish, which only an owner has for now.';
    elseif (!$ready) $msg = 'GitHub can’t be reached from here: the key file is missing on the server.';
    elseif (!gh_allowed('needs-write', 30)) $msg = 'That’s a lot of changes in one hour. Wait a little and try again.';
    else {
      $entry = review_entry($r, $reviewKey);
      $f = gh_file('data/reviews.json', 'main');
      $text = $f === null ? '' : review_file_add($f[0], $entry);
      if ($f === null) $msg = 'data/reviews.json couldn’t be read from GitHub. Try again in a minute.';
      elseif ($text === '' && strpos($f[0], '"' . $rid . '"') === false) $msg = 'data/reviews.json on main isn’t in the shape expected, so nothing was changed.';
      else {
        $put = $text === '' ? array(true, '', '') : gh_put('data/reviews.json', $text, $f[1], 'A review of ' . nlabel($r['listing']) . ', approved on the Needs-you page', 'main');
        if (!$put[0]) $msg = $put[1];
        else {
          try {
            $db->prepare("UPDATE reviews SET status = 'published', decided = ? WHERE id = ?")->execute(array(time(), $rid));
            // The thank-you goes the way every answer does: the next push_run sends it, once.
            $db->prepare("INSERT OR IGNORE INTO queue_items (id, kind, email, listing, what, seen, state, outcome, decided, told) VALUES (?, 'review', ?, ?, ?, ?, 'closed', 'published', ?, 0)")->execute(array($rid, (string) $r['email'], (string) $r['listing'], nlabel($r['listing']), time(), time()));
            $db->prepare("UPDATE queue_items SET state = 'closed', outcome = 'published', decided = ? WHERE id = ? AND told <= 0")->execute(array(time(), $rid));
          } catch (Exception $e) { /* the commit stands; the thank-you just doesn't go */ }
          edit_did('review_ok', (string) $r['listing'], array('name' => nlabel($r['listing'])));
          $msg = 'Published: it’s on data/reviews.json on main' . ($put[1] !== '' ? ' (commit ' . $put[1] . ')' : '') . ', the site rebuilds in a few minutes, and the reviewer gets a thank-you within the hour.';
        }
      }
    }
  } elseif ($ok && in_array($do, array('approve', 'decline'), true) && !$canPublish) $msg = 'Your account can’t approve or decline a run’s pull request. That needs Publish, which only an owner has for now.';
  elseif ($ok && in_array($do, array('code_approve', 'code_decline'), true) && !$canCode) $msg = 'Your account can’t approve or decline a code pull request. That needs Publish code, which only an owner has.';
  elseif ($ok && in_array($do, array('switch', 'code_mode'), true) && !$canSwitch) $msg = 'Your account can’t change the autopilot. That needs Switches, which only an owner has for now.';
  elseif ($ok && $do === 'looked' && !$canDecide && !$canPublish) $msg = 'Your account can’t do that.';
  elseif ($ok && $do === 'pay_aside' && !$canDecide) $msg = 'Your account can’t decide on a payment. That needs Decide.';
  elseif ($ok && in_array($do, array('source_yes', 'source_no'), true) && !$canDecide) $msg = 'Your account can’t decide on an events page. That needs Decide.';
  // An events page on another site (step B2): the one-time yes to read it for that listing, or no.
  elseif ($ok && in_array($do, array('source_yes', 'source_no'), true) && $db !== null) {
    $sid = isset($_POST['source']) ? (int) $_POST['source'] : 0;
    $jump = '#sources';
    try {
      $st = $db->prepare("SELECT id, listing FROM event_sources WHERE id = ? AND ok = 0"); $st->execute(array($sid)); $src = $st->fetch(PDO::FETCH_ASSOC);
      if (!$src) $msg = 'That page was already decided.';
      else { $db->prepare('UPDATE event_sources SET ok = ? WHERE id = ?')->execute(array($do === 'source_yes' ? 1 : -1, $sid)); edit_did($do, (string) $src['listing'], array('name' => nlabel($src['listing']))); $msg = $do === 'source_yes' ? 'Yes: the queue run reads it at its next run, and its events wait for the manager’s OK.' : 'No: it isn’t read. Its manager sees that on their Events tab and types events in instead.'; }
    } catch (Exception $e) { $msg = 'That couldn’t be done: the database isn’t ready for events pages yet.'; }
  }
  // The notice to everyone already in a share group (step C10): once, and only while the switch is on.
  elseif ($ok && $do === 'groups_notice' && !$isOwner) $msg = 'Your account can’t send this. It goes to families, so only an owner can.';
  elseif ($ok && $do === 'groups_notice' && !$GROUP_WHO) $msg = 'Nothing was sent: “Who’s in a group” is off. Turn it on at Switches first.';
  elseif ($ok && $do === 'groups_notice' && empty($_POST['sure'])) { $msg = 'Nothing was sent. Tick the box first: it says you’ve read the email.'; $jump = '#groups'; }
  elseif ($ok && $do === 'groups_notice' && $db !== null) {
    try {
      $db->exec("INSERT OR IGNORE INTO meta (k, v) VALUES ('who_notice_upto', '0')");
      $st = $db->prepare("INSERT OR IGNORE INTO meta (k, v) VALUES ('who_notice_at', ?)"); $st->execute(array((string) time()));
      $sent = $st->rowCount() > 0;
      if ($sent) edit_did('groups_notice');
      $msg = $sent ? 'On its way: the first emails go within ten minutes, one to each person. Emails out counts them.' : 'It was already sent. It only goes once.';
    } catch (Exception $e) { $msg = 'That couldn’t be done. Try again in a minute.'; }
  }
  // A held payment (step P7): set aside once it is dealt with in Stripe.
  elseif ($ok && $do === 'pay_aside' && $db !== null) {
    $pid = isset($_POST['pay']) && is_string($_POST['pay']) ? $_POST['pay'] : '';
    $jump = '#payments';
    try {
      $st = $db->prepare("SELECT * FROM stripe_events WHERE id = ? AND state = 'held'"); $st->execute(array($pid)); $ev = $st->fetch(PDO::FETCH_ASSOC);
      if (!$ev) $msg = 'That payment was already dealt with.';
      else { $db->prepare("UPDATE stripe_events SET state = 'aside', decided = ? WHERE id = ?")->execute(array(time(), $pid)); edit_did('pay_aside', isset($ev['listing']) ? (string) $ev['listing'] : ''); $msg = 'Set aside. Nothing changed on the site.'; }
    } catch (Exception $e) { $msg = 'That couldn’t be done: the database isn’t ready for payments yet.'; }
  }
  elseif ($ok && !$ready && in_array($do, array('approve', 'decline', 'switch', 'code_approve', 'code_decline', 'code_mode', 'sync'), true)) $msg = 'GitHub can’t be reached from here: the key file is missing on the server.';
  elseif ($ok && in_array($do, array('approve', 'decline', 'switch', 'code_approve', 'code_decline', 'code_mode'), true) && !gh_allowed('needs-write', 30)) $msg = 'That’s a lot of changes in one hour. Wait a little and try again.';
  elseif ($ok && $do === 'approve' && $pr > 0) { list($done, $msg) = $did = ap_approve($ctx, $pr, isset($_POST['head']) && is_string($_POST['head']) ? $_POST['head'] : ''); edit_did_pr('run_ok', $pr, $did); if (!$done) $jump = '#pr-' . $pr; }
  elseif ($ok && $do === 'decline' && $pr > 0) { list($done, $msg) = $did = ap_decline($ctx, $pr); edit_did_pr('run_no', $pr, $did); }
  // A code pull request (step W1): Approve merges the commit shown, Decline closes it.
  elseif ($ok && $do === 'code_approve' && $pr > 0) { list($done, $msg) = $did = ap_code_approve($ctx, $pr, isset($_POST['head']) && is_string($_POST['head']) ? $_POST['head'] : ''); edit_did_pr('code_ok', $pr, $did); $jump = $done ? '#code' : '#code-' . $pr; }
  elseif ($ok && $do === 'code_decline' && $pr > 0) { list($done, $msg) = $did = ap_code_decline($ctx, $pr); edit_did_pr('code_no', $pr, $did); $jump = '#code'; }
  elseif ($ok && $do === 'code_mode') { $to = isset($_POST['to']) && is_string($_POST['to']) ? $_POST['to'] : ''; list($done, $msg) = $did = ap_code_mode_set($ctx, $to); if (isset($did[2])) edit_did('ap_code', 'code', array('name' => $to)); $jump = '#switch'; }
  elseif ($ok && $do === 'switch') {
    $to = isset($_POST['to']) && is_string($_POST['to']) ? $_POST['to'] : '';
    $passed = $db !== null && ap_report($db, $today)['passed'];
    if ($to === 'on' && !$passed && empty($_POST['anyway'])) { $msg = 'The shadow test hasn’t been passed yet. To switch on anyway, tick the box beside the button.'; $jump = '#switch'; }
    else { list($done, $msg) = $did = ap_mode_set($ctx, $to); if (isset($did[2])) edit_did('ap_mode', 'autopilot', array('name' => $to)); }
  } elseif ($ok && $do === 'looked' && $db !== null) {
    $n = isset($_POST['n']) ? (int) $_POST['n'] : 0;
    try { $db->prepare('UPDATE ap_changes SET looked = ? WHERE pr = ? AND n = ?')->execute(array(time(), $pr, $n)); $msg = 'Noted: it looks right.'; } catch (Exception $e) { $msg = 'That couldn’t be noted.'; }
    $jump = '#spot';
  } elseif ($ok && $do === 'sync') {
    if (!gh_allowed('needs-sync', 20)) $msg = 'That’s a lot of looks in one hour. Wait a little.';
    else { $s = ap_sync($ctx, true); ap_mode($ctx, true); $msg = $s['state'] === 'synced' ? 'Looked at GitHub just now.' : 'GitHub couldn’t be read (' . (isset($s['why']) ? $s['why'] : $s['state']) . ').'; }
  }
  header('Location: ./?said=' . rawurlencode($msg) . $jump, true, 303);
  exit;
}

// ----- what the page shows -----
$sync = $ready ? ap_sync($ctx) : array('state' => 'off');
$modeInfo = $ready ? ap_mode($ctx) : array('mode' => '');
$mode = $modeInfo['mode'];
$codeMode = isset($modeInfo['code']) ? (string) $modeInfo['code'] : '';
$prs = $db !== null ? ap_waiting($db, $mode) : array();
$codePrs = $db !== null && $canCode ? ap_code_open($db) : array();   // every open code pull request, for owners
$codeWaiting = $db !== null && $canCode ? count(ap_code_waiting($db, $codeMode)) : 0;
$held = needs_held($db, $mode);
$mailWaiting = count($held['mail']);   // a count for anyone without Mail
list($held, $prs) = needs_for($held, $prs, $canDecide, $canPublish, $canMail, $isOwner);
$seesRuns = $canDecide || $canPublish;   // run pull requests, reviews, the shadow report, the spot-check
$total = needs_count($held, $prs) + $codeWaiting;
$report = $db !== null ? ap_report($db, $today) : array('rows' => array(), 'first' => '', 'days' => 0, 'judged' => 0, 'wrong' => array(), 'passed' => false);
$spot = $db !== null ? ap_spot($db, (new DateTime('now', $NY))->format('o-\WW')) : array();
$synced = $db !== null ? (int) ap_meta($db, 'ap_synced') : 0;
$why = $db !== null ? ap_meta($db, 'ap_why') : '';
$pub = $db !== null ? json_decode(ap_meta($db, 'publish_last'), true) : null;   // the last finished publish, from the hourly look (groups/api.php, publish_watch)
// Why a pull request is here, in a sentence.
function pr_reason($p, $mode) {
  if ($p['gate'] === '') return 'The gate hasn’t checked it yet. It does within a few minutes of the pull request opening or changing.';
  $stale = $p['gate_head'] !== '' && $p['gate_head'] !== $p['head'] ? ' (It checked an earlier commit; it checks again when the pull request changes.)' : '';
  if ($p['gate'] === 'held') return 'The gate held it: ' . (int) $p['held_n'] . ' held, ' . (int) $p['publish'] . ' listing' . ((int) $p['publish'] === 1 ? '' : 's') . ' would publish. Its comment says why.' . $stale;
  if ($p['gate'] === 'nothing') return 'The gate found no data changes to check.' . $stale;
  return 'The gate would publish all of it (' . (int) $p['changes'] . ' change' . ((int) $p['changes'] === 1 ? '' : 's') . '). ' . ($mode === 'on' ? 'The hourly merge takes it, built and tested together with any other run that’s ready.' : 'While the autopilot isn’t on, it waits for your merge.') . $stale;
}
// Where a code pull request stands (step W1), in a sentence. $rv: the review run's answer for the commit it is at (W2).
function code_state($p, $codeMode, $rv = null) {
  $m = ap_code_meta($p);
  $stale = $p['gate_head'] !== '' && $p['gate_head'] !== $p['head'] ? ' (The gate checked an earlier commit; it checks again within a few minutes of a push.)' : '';
  if ($p['gate'] === '') return 'The gate hasn’t checked it yet. It does within a few minutes of the pull request opening or changing.';
  if ((int) $p['held'] === 1 || $p['gate'] === 'held') return 'Held for you.' . $stale;
  if ($codeMode !== 'on') return 'Nothing on the hold list, but code doesn’t merge by itself while that’s off: it waits for your Approve.' . $stale;
  if ((isset($m['tests']) ? $m['tests'] : '') !== 'passed') return 'Nothing on the hold list. Its tests haven’t passed on this commit yet, so it isn’t merged.' . $stale;
  // Step W2: clean and tested, and waiting for a second session to read this commit.
  if (in_array(isset($m['review']) ? $m['review'] : '', array('waiting', 'unasked'), true)) {
    if ($rv !== null && $rv['answer'] === 'ok') return 'Nothing on the hold list, and the review run passed this commit. The gate takes that in within the hour; then it goes by itself at the next hourly merge.' . $stale;
    if ($rv !== null) return 'Nothing on the hold list, but the review run held this commit (below). The gate marks it held within the hour.' . $stale;
    return 'Nothing on the hold list, and its tests passed. It waits for the review run to read this commit; with its ok, it goes by itself at the next hourly merge.' . $stale;
  }
  return 'Going by itself at the next hourly merge.' . $stale;
}
// What the review run said about a code pull request (step W2), for owners: the answer for the commit it is at, or that
// it read an earlier one, or that it hasn't read it yet; with the rule in the site's words and the run's sentences.
function code_review_html($p, $rv, $last) {
  if ($rv === null && $last === null) return '<p class="hint needs-review">The review run hasn’t read it yet.</p>';
  $r = $rv !== null ? $rv : $last;
  $when = ne(preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $r['day']) ? date('M j', (int) strtotime($r['day'] . ' 12:00:00')) : nday($r['at']));
  $rule = array_key_exists((string) $r['rule'], CODE_REVIEW_RULES) ? (string) $r['rule'] : 'other';
  $what = $r['answer'] === 'ok' ? 'found nothing to hold' : 'held it. ' . ne(CODE_REVIEW_RULES[$rule]);
  $lead = $rv !== null ? 'The review run read this commit (' . $when . ') and ' . $what
    : 'The review run read an earlier commit, <code>' . ne(substr((string) $r['sha'], 0, 7)) . '</code> (' . $when . '), and ' . $what;
  $out = '<div class="needs-review"><p><b>' . rtrim($lead, '.') . '.</b>' . ($r['answer'] === 'hold' ? ' <span class="hint">Rule: ' . ne($rule) . '.</span>' : '') . ($rv === null ? ' It reads this commit on its next pass.' : '') . '</p>';
  $says = ap_review_says($r);
  if ($says) { $out .= '<ul class="needs-why">'; foreach ($says as $s) $out .= '<li>' . ne($s) . '</li>'; $out .= '</ul>'; }
  return $out . '</div>';
}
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
<title>Staging: Needs you | Philly After School</title>
<meta name="description" content="Everything waiting for the owner’s say.">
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
  <details class="adm-menu"><summary>Menu</summary><nav aria-label="Admin pages"><?php echo admin_side('edit/needs/', '../'); ?></nav></details>
  <nav class="adm-acct" aria-label="The site and your account"><a href="../../">View the site</a><a href="../../profile/">My Profile</a><a href="../?out=1">Sign out</a></nav>
</header>
<div class="adm-frame">
  <nav class="adm-side" aria-label="Admin pages"><?php echo admin_side('edit/needs/', '../'); ?></nav>
  <main class="adm-main" id="adm-page" tabindex="-1">
    <div class="adm-head">
    <h1>Needs you</h1>
    <p class="lede">Everything waiting for your say, in one place: run pull requests, claims, photos and words from program managers, premium sign-ups, mail people wrote, and anything a run held. Newest first, each with the reason it’s here.</p>
    </div>
<?php if (edit_signed_in()) { $pasTeam = array(); foreach (edit_pages() as $pasP) $pasTeam[] = $pasP[0]; if ($pasTeam) echo '<script>try{localStorage.removeItem("pas-admin");localStorage.setItem("pas-team",' . json_encode(implode(',', $pasTeam)) . ')}catch(e){}</script>'; } ?>
<div class="prose stats needs" data-needs-page>
<?php if ($said !== '') { ?><p class="flag"><?php echo ne($said); ?></p><?php } ?>
  <?php if (is_array($pub) && isset($pub['conclusion']) && $pub['conclusion'] === 'failure') { ?><p class="flag"><b>The last publish failed</b><?php if (!empty($pub['sha'])) { ?> (commit <code><?php echo ne($pub['sha']); ?></code>)<?php } ?>: the build or a test stopped it, and the live site didn’t change.<?php if (!empty($pub['url'])) { ?> <a href="<?php echo ne($pub['url']); ?>" rel="noopener" target="_blank">See why on GitHub</a>.<?php } ?></p><?php } ?>
  <p class="needs-count"><b><?php echo $total === 0 ? 'Nothing is waiting for you.' : ($total === 1 ? 'One thing is waiting for you.' : number_format($total) . ' things are waiting for you.'); ?></b></p>
  <form method="post" action="./" class="actions needs-sync"><input type="hidden" name="csrf" value="<?php echo ne($csrf); ?>">
    <span class="hint"><?php if (!$ready) { ?>GitHub can’t be read from here: the key file is missing on the server, so pull requests and the switch don’t show.<?php } elseif ($synced > 0) { ?>Looked at GitHub <?php echo ne(nwhen($synced)); ?>.<?php if ($why !== '') { ?> <b>The last look failed (<?php echo ne($why); ?>).</b><?php if ($why === 'refused') { ?> The key file’s token was refused: check it on the server.<?php } ?><?php } ?><?php } else { ?>Not looked at GitHub yet.<?php } ?></span>
    <?php if ($ready) { ?><button class="btn" type="submit" name="do" value="sync">Look again</button><?php } ?>
  </form>

  <section id="switch" class="panel needs-switch">
    <h2>The autopilot is <?php echo $mode === '' ? 'unknown' : ne($mode); ?></h2>
    <p><?php if ($mode === 'on') { ?>A run’s pull request with nothing held merges itself and the site publishes. Only held ones come here.<?php } elseif ($mode === 'shadow') { ?>The gate comments on each run’s pull request and merges nothing. Every open one waits here for your merge.<?php } elseif ($mode === 'off') { ?>The gate does nothing. Every open run pull request waits here for your merge.<?php } else { ?>The switch (<code>data/autopilot.json</code> on main) couldn’t be read from GitHub.<?php } ?></p>
    <?php if ($canSwitch && $mode !== '') { ?><form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($csrf); ?>"><input type="hidden" name="do" value="switch">
      <?php foreach (array('on' => 'Switch on', 'shadow' => 'Shadow mode', 'off' => 'Switch off') as $to => $label) { if ($to === $mode) continue; ?><button class="btn<?php echo $to === 'on' ? ' primary' : ''; ?>" type="submit" name="to" value="<?php echo ne($to); ?>"><?php echo ne($label); ?></button><?php } ?>
      <?php if ($mode !== 'on' && !$report['passed']) { ?><label class="needs-anyway"><input type="checkbox" name="anyway" value="1"> Switch on even though the shadow test hasn’t been passed</label><?php } ?>
    </form>
    <p class="hint">One commit to <code>data/autopilot.json</code> on main. The gate reads it the next time it runs, and a run’s pull request can never change it.</p><?php } ?>
    <?php if ($mode !== '') { ?><h3 id="code-mode">Code merges by itself: <?php echo $codeMode === 'on' ? 'on' : 'off'; ?></h3>
    <p><?php if ($codeMode === 'on') { ?>A code pull request with nothing on the hold list merges at the hourly merge, one an hour, after its test merge with main is built and tested once more. A held one waits below.<?php } else { ?>The gate comments on each code pull request and says what it would do. Every one waits for your Approve, or your merge on GitHub.<?php } ?></p>
    <?php if ($canSwitch) { ?><form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($csrf); ?>"><input type="hidden" name="do" value="code_mode">
      <?php if ($codeMode === 'on') { ?><button class="btn" type="submit" name="to" value="off">Turn it off</button><?php } else { ?><button class="btn primary" type="submit" name="to" value="on">Turn it on</button><?php } ?>
    </form><?php } ?><?php } ?>
  </section>

  <?php if ($canCode) { $reviewLast = $db !== null ? ap_review_last_at($db) : 0; ?><section id="code"><h2>Code waiting for you (<?php echo (int) $codeWaiting; ?>)</h2>
  <?php if (!$codePrs) { ?><p class="hint">No code pull request is open.</p><?php } ?>
  <?php if ($codePrs) { ?><p class="hint">A second session reads each one before it can go by itself: the review run, every two hours from 7 am to 11 pm. <?php echo $reviewLast > 0 ? 'Its last answer came in ' . ne(nwhen($reviewLast)) . '.' : 'No answer from it has come in yet: if this lasts past a day, check the task “Philly After School review run” in the Claude app.'; ?></p><?php } ?>
  <?php foreach ($codePrs as $p) { $m = ap_code_meta($p); $why = (int) $p['held'] === 1 || $p['gate'] === 'held' ? ap_code_reasons((string) $p['gate_body']) : array(); $rv = $db !== null && $p['head'] !== '' ? ap_code_review($db, (int) $p['pr'], (string) $p['head']) : null; $rvLast = $rv === null && $db !== null ? ap_code_review_last($db, (int) $p['pr']) : null; ?><div class="panel needs-item" id="code-<?php echo (int) $p['pr']; ?>">
    <h3><?php echo ne($p['title']); ?></h3>
    <p class="hint">#<?php echo (int) $p['pr']; ?> · <code><?php echo ne($p['branch']); ?></code> · opened <?php echo ne(nday($p['created'])); ?><?php if (isset($m['files'])) { ?> · <?php echo (int) $m['files']; ?> file<?php echo (int) $m['files'] === 1 ? '' : 's'; ?>, +<?php echo isset($m['added']) ? (int) $m['added'] : 0; ?> −<?php echo isset($m['removed']) ? (int) $m['removed'] : 0; ?><?php } ?><?php if ((int) $p['held']) { ?> · <b>needs-josh</b><?php } ?></p>
    <p><?php echo ne(code_state($p, $codeMode, $rv)); ?></p>
    <?php if ($why) { ?><ul class="needs-why"><?php foreach ($why as $w) { ?><li><?php echo ne($w); ?></li><?php } ?></ul><?php } ?>
    <?php echo code_review_html($p, $rv, $rvLast); ?>
    <?php if ($p['gate_body'] !== '') { ?><details class="needs-gate"><summary>The gate’s comment</summary><div><?php echo ap_md($p['gate_body']); ?></div></details><?php } ?>
    <form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($csrf); ?>"><input type="hidden" name="pr" value="<?php echo (int) $p['pr']; ?>"><input type="hidden" name="head" value="<?php echo ne($p['head']); ?>">
      <?php if ($ready) { ?><button class="btn primary" type="submit" name="do" value="code_approve">Approve</button><button class="btn" type="submit" name="do" value="code_decline">Decline</button><?php } ?>
      <a class="btn" href="https://github.com/<?php echo ne($REPO); ?>/pull/<?php echo (int) $p['pr']; ?>" rel="noopener" target="_blank">Open on GitHub</a>
    </form>
  </div><?php } ?>
  <?php if ($codePrs && $ready) { ?><p class="hint">Approve merges the commit shown here, as one commit keeping its title, if its tests passed on that commit; the site builds, tests and publishes it in a few minutes. It doesn’t wait for the hour. Decline closes it without merging; it can be reopened on GitHub. A merged one can be undone from what the autopilot merged.</p><?php } ?>
  </section><?php } ?>

  <?php if ($seesRuns) { ?><h2>Pull requests from the runs (<?php echo count($prs); ?>)</h2>
  <?php if (!$prs) { ?><p class="hint"><?php echo $mode === 'on' ? 'None held. The rest merged themselves; see what the autopilot merged.' : 'No run pull request is open.'; ?></p><?php } ?>
  <?php foreach ($prs as $p) { ?><div class="panel needs-item" id="pr-<?php echo (int) $p['pr']; ?>">
    <h3><?php echo ne($p['title']); ?></h3>
    <p class="hint">#<?php echo (int) $p['pr']; ?> · <code><?php echo ne($p['branch']); ?></code> · opened <?php echo ne(nday($p['created'])); ?><?php if ((int) $p['held']) { ?> · <b>needs-josh</b><?php } ?></p>
    <p><?php echo ne(pr_reason($p, $mode)); ?></p>
    <?php if ($p['gate_body'] !== '') { ?><details class="needs-gate"><summary>The gate’s comment</summary><div><?php echo ap_md($p['gate_body']); ?></div></details><?php } ?>
    <form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($csrf); ?>"><input type="hidden" name="pr" value="<?php echo (int) $p['pr']; ?>"><input type="hidden" name="head" value="<?php echo ne($p['head']); ?>">
      <?php if ($canPublish && $ready) { ?><button class="btn primary" type="submit" name="do" value="approve">Approve</button><button class="btn" type="submit" name="do" value="decline">Decline</button><?php } ?>
      <a class="btn" href="https://github.com/<?php echo ne($REPO); ?>/pull/<?php echo (int) $p['pr']; ?>" rel="noopener" target="_blank">Open on GitHub</a>
    </form>
  </div><?php } ?>
  <?php if ($prs && $canPublish && $ready) { ?><p class="hint">Approve merges the commit shown here, as one commit, and the site publishes it in a few minutes. Decline closes it without merging; it can be reopened on GitHub. A pull request that changes anything but listing data is merged on GitHub, not here.</p><?php } ?><?php } ?>

  <?php if ($held['claims']) { ?><h2>Claims waiting for your yes (<?php echo count($held['claims']); ?>)</h2>
  <?php foreach ($held['claims'] as $c) { ?><div class="panel needs-item">
    <h3><?php echo ne(nlabel($c['listing'])); ?></h3>
    <p class="hint"><?php echo ne(trim($c['first'] . ' ' . $c['last'])); ?> &lt;<?php echo ne($c['email']); ?>&gt; · <?php echo ne(nday($c['created'])); ?></p>
    <p><?php echo ne(nclaim($c)); ?></p>
    <form method="post" action="../claims/" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($claimsCsrf); ?>"><input type="hidden" name="back" value="needs"><input type="hidden" name="id" value="<?php echo (int) $c['id']; ?>"><button class="btn primary" type="submit" name="do" value="claim_ok">Approve the claim</button></form>
    <form method="post" action="../claims/" class="actions decline-why"><input type="hidden" name="csrf" value="<?php echo ne($claimsCsrf); ?>"><input type="hidden" name="back" value="needs"><input type="hidden" name="id" value="<?php echo (int) $c['id']; ?>"><select name="why" required aria-label="Why"><option value="">Why? It goes in the email</option><option value="addr">Their address isn’t at the program’s website</option><option value="said-no">The program said no</option><option value="no-reach">We couldn’t reach the program</option><option value="managed">The program already manages it</option><option value="other">Other: type it</option></select><input type="text" name="why_text" maxlength="300" placeholder="Your own words, if Other" aria-label="Your own words"><button class="btn" type="submit" name="do" value="claim_no">Decline</button></form>
  </div><?php } ?><?php } ?>

  <?php foreach ($held['groups'] as $x) { ?><section id="groups"><h2>Tell people in share groups</h2>
  <div class="panel needs-item">
    <h3>One email to <?php echo $x['n'] === 1 ? 'the one adult' : 'the ' . number_format($x['n']) . ' adults'; ?> already in a group</h3>
    <p class="hint">“Who’s in a group” is on, and they joined when the site said other members wouldn’t see their name. This tells them what changed and how to answer. It can be sent once. Thirty days after it, a group closes to anyone who hasn’t answered, until they do. Until you send it, nobody is told and nobody is shut out: each still gets the question when they open a group.</p>
    <details><summary>Read the email</summary><blockquote><?php foreach ($WHO_WORDS as $line) { ?><p><?php echo ne($line); ?></p><?php } ?></blockquote><p class="hint">Every sentence it can have, with made-up names. Someone who only made their groups isn’t asked to pick. <a href="../emails/#email-<?php echo ne($WHO_EMAIL); ?>">Change its words, or send yourself a copy</a>.</p></details>
    <form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($csrf); ?>"><label class="needs-anyway"><input type="checkbox" name="sure" value="1" required> I’ve read it, and it’s ready to go to families</label><button class="btn primary" type="submit" name="do" value="groups_notice">Send it to <?php echo $x['n'] === 1 ? '1 person' : number_format($x['n']) . ' people'; ?></button></form>
  </div></section><?php } ?>
  <?php if ($held['reviews']) { ?><section id="reviews"><h2>Reviews waiting (<?php echo count($held['reviews']); ?>)</h2>
  <p class="hint">Each one waits for the reason shown. Publish puts it on the site with one commit to <code>data/reviews.json</code>, and the reviewer gets a thank-you. Decline keeps it off the site for good; nobody is emailed. Only provider pages are quoted anywhere public: a review’s words leave this page only when you publish it.</p>
  <?php foreach ($held['reviews'] as $r) { $ent = review_entry($r, $reviewKey); ?><div class="panel needs-item" id="review-<?php echo ne($r['id']); ?>">
    <h3><?php echo ne(nlabel($r['listing'])); ?> <span class="hint"><?php echo str_repeat('★', (int) $r['stars']) . str_repeat('☆', 5 - (int) $r['stars']); ?></span></h3>
    <p class="hint">Signed “<?php echo ne($r['name']); ?>”, <?php echo ne(nschool($r['school'])); ?><?php if (isset($ent['kid'])) { ?> · in a child’s words: grade <?php echo ne($ent['kid']['grade']); ?><?php if (isset($ent['kid']['name'])) { ?>, shown as <?php echo ne($ent['kid']['name']); ?><?php } ?><?php } ?> · <?php echo ne(nday($r['created'])); ?><?php if ((string) $r['email'] !== '') { ?> · the account: <?php echo ne(trim($r['first'] . ' ' . $r['last'])); ?> &lt;<?php echo ne($r['email']); ?>&gt;<?php } ?></p>
    <p><b><?php echo ne(review_hold_text((string) $r['hold'])); ?></b></p>
    <blockquote><?php echo ne($r['comment']); ?></blockquote>
    <form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($csrf); ?>"><input type="hidden" name="review" value="<?php echo ne($r['id']); ?>">
      <?php if ($canPublish && $ready) { ?><button class="btn primary" type="submit" name="do" value="review_ok">Publish it</button><?php } ?><?php if ($canDecide) { ?><button class="btn" type="submit" name="do" value="review_no">Decline</button><?php } ?>
    </form>
  </div><?php } ?>
  <?php if (!$canPublish || !$ready) { ?><p class="hint"><?php echo !$canPublish ? 'Publishing a review commits to the repository, and needs Publish, which only an owner has for now.' : 'Publish needs the key file on the server: GitHub can’t be reached from here.'; ?></p><?php } ?>
  </section><?php } ?>

  <?php if ($held['photos']) { ?><h2>Photos waiting (<?php echo count($held['photos']); ?>)</h2>
  <?php foreach ($held['photos'] as $x) { ?><div class="panel needs-item">
    <h3><?php echo ne(nlabel($x['listing'])); ?><?php if ($x['kind'] === 'logo') { ?> <span class="hint">Logo</span><?php } ?></h3>
    <p class="hint">From <?php echo ne(trim($x['first'] . ' ' . $x['last'])); ?> · <?php echo ne(nday($x['created'])); ?></p>
    <?php $say = content_say_text($x, $mode); ?><p><?php if ($say !== '') { ?><b><?php echo ne($say); ?></b> <?php } ?><?php if ($x['kind'] === 'logo') { ?>They ticked that it’s their logo and they may use it.<?php } elseif (isset($x['consent']) && (int) $x['consent'] === 1) { ?>They ticked that they may use it, and that everyone shown, or their parent, agreed to it being public.<?php } else { ?>They ticked that they may use it. It came in before the box saying everyone shown agreed to it being public, so it waits for you.<?php } ?></p>
    <p><img class="review-photo" src="../claims/?photo=<?php echo (int) $x['id']; ?>" alt=""></p>
    <p>Described as: <b><?php echo ne($x['alt']); ?></b></p>
    <form method="post" action="../claims/" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($claimsCsrf); ?>"><input type="hidden" name="back" value="needs"><input type="hidden" name="id" value="<?php echo (int) $x['id']; ?>"><button class="btn primary" type="submit" name="do" value="photo_ok">Publish the photo</button><button class="btn" type="submit" name="do" value="photo_no">Decline</button></form>
  </div><?php } ?><?php } ?>

  <?php if ($held['extras']) { ?><h2>Words, offers, pins and links waiting (<?php echo count($held['extras']); ?>)</h2>
  <?php foreach ($held['extras'] as $x) { ?><div class="panel needs-item">
    <h3><?php echo ne(nlabel($x['listing'])); ?> <span class="hint"><?php echo ne(isset($KIND[$x['kind']]) ? $KIND[$x['kind']] : $x['kind']); ?></span></h3>
    <p class="hint">From <?php echo ne(trim($x['first'] . ' ' . $x['last'])); ?> · <?php echo ne(nday($x['created'])); ?><?php if ($x['kind'] === 'offer' && $x['until'] !== '') { ?> · to show until <?php echo ne($x['until']); ?><?php } ?></p>
    <?php $say = content_say_text($x, $mode); ?><p><?php echo $say !== '' ? '<b>' . ne($say) . '</b>' : ne(in_array($x['kind'], array('social', 'posts'), true) ? 'Sent while the autopilot wasn’t on. With it on, social links and posts go on the listing at once.' : 'No run has looked at it yet: it’s in the queue for the next one.'); ?></p>
    <pre class="edit-ask"><?php echo ne(nextra($x)); ?></pre>
    <form method="post" action="../claims/" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($claimsCsrf); ?>"><input type="hidden" name="back" value="needs"><input type="hidden" name="id" value="<?php echo (int) $x['id']; ?>"><button class="btn primary" type="submit" name="do" value="extra_ok">Publish it</button><button class="btn" type="submit" name="do" value="extra_no">Decline</button></form>
  </div><?php } ?><?php } ?>

  <?php if ($held['premium']) { ?><h2>Premium sign-ups (<?php echo count($held['premium']); ?>)</h2>
  <?php foreach ($held['premium'] as $x) { ?><div class="panel needs-item">
    <h3><?php echo ne(nlabel($x['listing'])); ?></h3>
    <p class="hint"><?php echo ne(trim($x['first'] . ' ' . $x['last'])); ?> &lt;<?php echo ne($x['email']); ?>&gt; · <?php echo $x['plan'] === 'year' ? 'yearly' : 'monthly'; ?> · <?php echo ne(nday($x['created'])); ?></p>
    <p>They went to Stripe’s page to pay. When Stripe tells the site about the payment (the webhook), the listing turns premium by itself and leaves this list. Otherwise check the payment in Stripe, then make the listing premium: its manager is emailed.</p>
    <form method="post" action="../claims/" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($claimsCsrf); ?>"><input type="hidden" name="back" value="needs"><input type="hidden" name="id" value="<?php echo (int) $x['claim_id']; ?>"><button class="btn primary" type="submit" name="do" value="premium_on">Make it premium</button></form>
  </div><?php } ?><?php } ?>

  <?php if ($held['payments']) { ?><section id="payments"><h2>Payments that match no listing (<?php echo count($held['payments']); ?>)</h2>
  <p class="hint">Stripe took these payments, but the site couldn’t act on them by itself. Nothing was refunded. Find who paid with “Open in Stripe”.</p>
  <?php foreach ($held['payments'] as $x) { ?><div class="panel needs-item" id="pay-<?php echo ne($x['id']); ?>">
    <h3><?php echo $x['listing'] !== '' ? ne(nlabel($x['listing'])) : 'No listing named'; ?> <span class="hint"><?php echo $x['what'] === 'premium' ? 'premium' : ne($x['what']); ?><?php echo (int) $x['live'] === 1 ? '' : ' · test payment'; ?></span></h3>
    <p class="hint"><?php echo (int) $x['amount'] > 0 ? '$' . ne(number_format((int) $x['amount'] / 100, 2)) . ' · ' : ''; ?><?php echo ne(nday($x['created'])); ?></p>
    <p><?php echo ne(isset($PAYWHY[$x['why']]) ? $PAYWHY[$x['why']] : 'The site held it for your decision.'); ?><?php if ($x['what'] === 'premium' && $x['why'] === 'no-claim') { ?> Once someone holds the listing, press Make it premium on Claims and changes: this payment is attached to it, so a cancellation in Stripe ends it.<?php } ?></p>
    <form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($csrf); ?>"><input type="hidden" name="pay" value="<?php echo ne($x['id']); ?>">
      <a class="btn" href="https://dashboard.stripe.com/<?php echo (int) $x['live'] === 1 ? '' : 'test/'; ?>events/<?php echo ne($x['id']); ?>" rel="noopener noreferrer" target="_blank">Open in Stripe</a>
      <button class="btn" type="submit" name="do" value="pay_aside">Set aside</button>
    </form>
  </div><?php } ?></section><?php } ?>

  <?php if ($held['updates']) { ?><section id="updates"><h2>Managers’ updates waiting for you (<?php echo count($held['updates']); ?>)</h2>
  <p class="hint">The queue run read each one into its listing’s fields. Apply writes it to the listing as one commit; to change a value first, or to say it’s on the site already, open it on Updates to approve.</p>
  <?php foreach ($held['updates'] as $x) { $rows = rb_rows(json_decode((string) $x['records'], true) ?: array()); ?><div class="panel needs-item" id="upd-<?php echo (int) $x['edit_id']; ?>">
    <h3><?php echo ne(nlabel($x['listing'])); ?></h3>
    <p><b><?php echo ne(rb_state_line(array('status' => 'new', 'decided' => 0), $x, null, 'team', $RB)); ?></b></p>
    <p class="hint">From <?php echo ne(trim($x['first'] . ' ' . $x['last'])); ?> &lt;<?php echo ne($x['email']); ?>&gt; · <?php echo ne(nday($x['created'])); ?>. In their words:</p>
    <pre class="edit-ask"><?php echo ne($x['body']); ?></pre>
    <?php if ($rows) echo rb_rows_html(json_decode((string) $x['records'], true) ?: array()); ?>
    <form method="post" action="../updates/" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($claimsCsrf); ?>"><input type="hidden" name="back" value="needs"><input type="hidden" name="id" value="<?php echo (int) $x['edit_id']; ?>"><?php if ($rows && $canPublish) { ?><button class="btn primary" type="submit" name="do" value="rb_apply">Apply</button><?php } ?><a class="btn" href="../updates/#upd-<?php echo (int) $x['edit_id']; ?>">Edit then apply, or more</a></form>
    <form method="post" action="../updates/" class="actions decline-why"><input type="hidden" name="csrf" value="<?php echo ne($claimsCsrf); ?>"><input type="hidden" name="back" value="needs"><input type="hidden" name="id" value="<?php echo (int) $x['edit_id']; ?>"><input type="text" name="why_text" maxlength="300" placeholder="Why, in a sentence (it goes in the email)" aria-label="Why"><button class="btn" type="submit" name="do" value="edit_no">Decline</button></form>
  </div><?php } ?></section><?php } ?>

  <?php if ($held['events']) { ?><section id="events"><h2>Events waiting for you (<?php echo count($held['events']); ?>)</h2>
  <p class="hint">What a program manager posted, and why it waits. Publish puts it on the site with one commit to <code>data/events.json</code>; Decline emails its manager the reason. Both are also on <a href="../updates/#events">Updates to approve</a>.</p>
  <?php foreach ($held['events'] as $x) echo ev_waiting_html($x, array('name' => nlabel($x['listing']), 'why' => ev_why($x, CONTENT_RULES, $mode), 'decide' => $canDecide, 'publish' => $canPublish, 'ready' => $ready, 'csrf' => $claimsCsrf, 'action' => '../updates/', 'back' => 'needs', 'day' => nday($x['changed']))); ?></section><?php } ?>

  <?php if ($held['sources']) { ?><section id="sources"><h2>Events pages on another site (<?php echo count($held['sources']); ?>)</h2>
  <p class="hint">A paid premium listing’s manager gave its events page, and it isn’t on the listing’s own website (Eventbrite, say). Yes lets the queue run read it for that listing from now on; what it finds still waits for the manager’s OK, and each event for a run. No: it isn’t read, and the manager types events in.</p>
  <?php foreach ($held['sources'] as $x) { ?><div class="panel needs-item">
    <h3><?php echo ne(nlabel($x['listing'])); ?></h3>
    <p class="hint"><?php echo ne(trim($x['first'] . ' ' . $x['last'])); ?> &lt;<?php echo ne($x['email']); ?>&gt; · <?php echo ne(nday($x['created'])); ?></p>
    <p><a href="<?php echo ne($x['url']); ?>" rel="noopener noreferrer" target="_blank"><?php echo ne($x['url']); ?></a></p>
    <form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($csrf); ?>"><input type="hidden" name="source" value="<?php echo (int) $x['id']; ?>"><button class="btn primary" type="submit" name="do" value="source_yes">Yes, read it</button><button class="btn" type="submit" name="do" value="source_no">No</button></form>
  </div><?php } ?></section><?php } ?>

  <?php if ($held['queue']) { ?><h2>Held by a run (<?php echo count($held['queue']); ?>)</h2>
  <?php foreach ($held['queue'] as $x) { ?><div class="panel needs-item">
    <h3><?php echo ne($x['what'] !== '' ? $x['what'] : (isset($QKIND[$x['kind']]) ? $QKIND[$x['kind']] : $x['kind'])); ?></h3>
    <p class="hint"><?php echo ne(isset($QKIND[$x['kind']]) ? $QKIND[$x['kind']] : $x['kind']); ?><?php if ($x['listing'] !== '') { ?> · <?php echo ne(nlabel($x['listing'])); ?><?php } ?><?php if ((int) $x['decided'] > 0) { ?> · <?php echo ne(nday($x['decided'])); ?><?php } ?> · <code><?php echo ne($x['id']); ?></code></p>
    <p><?php echo $x['reason'] === 'pr-closed' ? 'Its pull request was closed without a merge, so nothing went live and its sender hasn’t been told.' : 'A run held it for your decision. Nothing goes to its sender until it’s settled.'; ?></p>
    <form method="post" action="../queue/" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($queueCsrf); ?>"><input type="hidden" name="back" value="needs"><button class="btn" type="submit" name="do" value="drop:<?php echo ne($x['id']); ?>">Not for the run</button><a class="btn" href="../queue/">See it in the queue</a><?php if ((int) $x['pr'] > 0) { ?><a class="btn" href="https://github.com/<?php echo ne($REPO); ?>/pull/<?php echo (int) $x['pr']; ?>" rel="noopener" target="_blank">#<?php echo (int) $x['pr']; ?></a><?php } ?></form>
  </div><?php } ?><?php } ?>

  <?php if ($mailWaiting) { ?><section id="mail"><h2>Mail for you (<?php echo $mailWaiting; ?>)</h2>
  <?php if (!$canMail) { ?><p class="hint"><?php echo $mailWaiting === 1 ? 'One email from a person waits' : $mailWaiting . ' emails from people wait'; ?> for someone who can answer mail. Mail is shown only to them.</p><?php } else { ?>
  <p class="hint">Emails people wrote to the site that the hold list kept for you. Nothing has been sent to them. Send queues your reply: the mailbox script sends it from the site’s address, in the email’s own thread, within ten minutes.</p>
  <?php foreach ($held['mail'] as $x) { $m = mail_message($mailKey, $x['sealed']); $draft = mail_open($mailKey, $x['draft']); $names = array(); foreach ($x['listings'] === '' ? array() : explode(',', (string) $x['listings']) as $k) $names[] = nlabel($k); ?><div class="panel needs-item" id="mail-<?php echo (int) $x['id']; ?>">
    <h3><?php echo ne(isset($m['subject']) && $m['subject'] !== '' ? $m['subject'] : '(no subject)'); ?></h3>
    <p class="hint"><?php if ($m) { ?><?php echo ne(isset($m['from_name']) ? $m['from_name'] : ''); ?> &lt;<?php echo ne(mail_reply_to($m, (string) $x['via'])); ?>&gt;<?php } else { ?>The message can’t be opened on this server.<?php } ?><?php if ($x['via'] === 'form') { ?> · through the contact form<?php } ?> · <?php echo ne(nwhen($x['created'])); ?></p>
    <p><b><?php echo ne(isset(MAIL_HOLDS[$x['hold']]) ? MAIL_HOLDS[$x['hold']] : 'Held for you.'); ?></b></p>
    <p class="hint">From <?php echo ne($x['domain']); ?><?php if ($x['via'] === 'mail') { ?> (<?php echo (int) $x['dkim'] ? 'its signature checks out' : 'not signed by that domain'; ?>)<?php } ?><?php if ($names) { ?>, the website of <?php echo ne(implode(', ', $names)); ?><?php } elseif ((int) $x['shared']) { ?>, a domain many organizations share<?php } ?> · <?php echo ne(isset($ACCOUNT[$x['account']]) ? $ACCOUNT[$x['account']] : $x['account']); ?><?php if ($x['outreach'] !== '') { ?> · a reply to our outreach<?php } ?><?php if ((int) $x['attachments']) { ?> · <?php echo (int) $x['attachments']; ?> attachment<?php echo (int) $x['attachments'] === 1 ? '' : 's'; ?> (in the mailbox)<?php } ?></p>
    <?php if ($m && isset($m['text'])) { ?><details class="needs-gate" open><summary>The message</summary><pre class="edit-ask"><?php echo ne($m['text']); ?></pre></details><?php } ?>
    <form method="post" action="./" class="needs-reply"><input type="hidden" name="csrf" value="<?php echo ne($csrf); ?>"><input type="hidden" name="mail" value="<?php echo (int) $x['id']; ?>">
      <label for="reply-<?php echo (int) $x['id']; ?>">Your reply</label>
      <textarea id="reply-<?php echo (int) $x['id']; ?>" name="text" rows="9"><?php echo ne($draft); ?></textarea>
      <p class="actions"><button class="btn primary" type="submit" name="do" value="mail_send">Send</button><button class="btn" type="submit" name="do" value="mail_done">Done, no reply</button><?php if ($x['hold'] !== 'instructions') { ?><button class="btn" type="submit" name="do" value="mail_queue">Give it to the runs</button><?php } ?></p>
    </form>
  </div><?php } ?><?php } ?>
  </section><?php } ?>

  <?php if ($mode === 'shadow' && $seesRuns) { ?><section id="shadow">
  <h2>The shadow report</h2>
  <p><?php echo count($report['rows']); ?> run pull request<?php echo count($report['rows']) === 1 ? '' : 's'; ?> the gate has commented on<?php if ($report['first'] !== '') { ?> since <?php echo ne($report['first']); ?><?php } ?>.</p>
  <p><b>The test for switching on:</b> five shadow days (<?php echo (int) $report['days']; ?> so far), at least 30 changes judged (<?php echo (int) $report['judged']; ?> on decided pull requests), and none the gate would have merged that you closed (<?php echo count($report['wrong']); ?><?php if ($report['wrong']) { ?>: #<?php echo ne(implode(', #', $report['wrong'])); ?><?php } ?>).</p>
  <p<?php echo $report['passed'] ? '' : ' class="flag"'; ?>><b><?php echo $report['passed'] ? 'Passed: the autopilot can be switched on.' : 'Not passed yet: keep merging by hand.'; ?></b></p>
  <?php if ($report['rows']) { ?><div class="stat-scroll"><table class="stat-table wrap"><thead><tr><th scope="col">Pull request</th><th scope="col">The gate said</th><th scope="col">What happened</th><th scope="col">Changes</th></tr></thead><tbody>
  <?php foreach (array_slice($report['rows'], 0, 30) as $r) { ?><tr><th scope="row">#<?php echo (int) $r['pr']; ?> <span class="hint"><?php echo ne($r['branch']); ?></span></th><td><?php echo $r['gate'] === 'publish' ? 'would merge' : ($r['gate'] === 'held' ? 'held' : ne($r['gate'])); ?></td><td><?php echo $r['state'] === 'merged' ? ($r['merged_by'] === AP_BOT ? 'merged by the autopilot' : 'merged') : ($r['state'] === 'closed' ? 'closed' : 'open'); ?></td><td><?php echo (int) $r['changes']; ?></td></tr><?php } ?>
  </tbody></table></div><?php } ?>
  <p class="hint">Held pull requests you merged anyway are the ones to read when tuning the rules: each hold should have been worth your look.</p>
  </section><?php } ?>

  <?php if ($seesRuns) { ?><section id="spot">
  <h2>Spot-check: ten of this week’s autopilot changes</h2>
  <?php if (!$spot) { ?><p class="hint">The autopilot hasn’t merged anything in the last seven days<?php echo $mode === 'on' ? '.' : ': it isn’t on.'; ?></p><?php } else { ?>
  <p class="hint">Picked at random from what the autopilot merged in the last seven days, the same ten all week. Undo takes back the whole pull request a change came in.</p>
  <?php foreach ($spot as $c) { ?><div class="panel needs-item">
    <h3><?php echo ne(nlabel($c['listing'])); ?> <span class="hint">#<?php echo (int) $c['pr']; ?>, <?php echo ne(nday($c['merged'])); ?></span></h3>
    <p><code><?php echo ne($c['path'] === '' ? '(the whole listing)' : $c['path']); ?></code>: <?php echo ne($c['old'] === '' ? '(nothing)' : $c['old']); ?> → <b><?php echo ne($c['new'] === '' ? '(nothing)' : $c['new']); ?></b></p>
    <?php if ($c['quote'] !== '') { ?><blockquote><?php echo ne($c['quote']); ?></blockquote><?php } ?>
    <?php if ($c['source'] !== '') { ?><p class="hint">From <a href="<?php echo ne($c['source']); ?>" rel="noopener nofollow" target="_blank"><?php echo ne($c['source']); ?></a></p><?php } ?>
    <form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($csrf); ?>"><input type="hidden" name="pr" value="<?php echo (int) $c['pr']; ?>"><input type="hidden" name="n" value="<?php echo (int) $c['n']; ?>">
      <?php if ((int) $c['looked'] > 0) { ?><span class="hint">✓ You said it looks right.</span><?php } else { ?><button class="btn primary" type="submit" name="do" value="looked">Looks right</button><?php } ?>
      <?php if ($canPublish && $ready) { ?><a class="btn" href="../autopilot/?confirm=<?php echo (int) $c['pr']; ?>#pr-<?php echo (int) $c['pr']; ?>">Undo…</a><?php } ?>
    </form>
  </div><?php } ?><?php } ?>
  </section><?php } ?>

  <p><a class="btn" href="../autopilot/">What the autopilot merged</a> <a class="btn" href="../claims/">Claims</a> <a class="btn" href="../updates/">Updates to approve</a> <a class="btn" href="../queue/">The queue</a> <a class="btn" href="../">Back to editing</a></p>
</div>

  </main>
</div>
<script src="../../assets/site.js?v=284dc7e0" data-edit="{&quot;js&quot;:&quot;../../assets/edit.js?v=1646bb83&quot;,&quot;send&quot;:&quot;../../edit/send.php&quot;,&quot;home&quot;:&quot;../../edit/&quot;,&quot;contact&quot;:&quot;contact@phillyafterschool.org&quot;}" data-api="../../groups/api.php"></script>
</body>
</html>
