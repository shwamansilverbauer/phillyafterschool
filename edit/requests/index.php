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



// The owner's page of families' asks. Generated by build.mjs; edit it there.
$EDIT_ADMINS = json_decode('["owner@example.com"]', true);
$EDIT_TEAM = json_decode('{"offered":["wording","emails","numbers","listings","decide"],"presets":{"marketing":{"name":"Marketing","can":["wording","numbers","listings"]},"creative":{"name":"Creative","can":["wording","emails"]},"editor":{"name":"Editor","can":["wording","emails","numbers","decide"]}},"pages":[["edit/home/","Admin home",[]],["edit/needs/","Needs you",["decide","publish","mail"]],["edit/stats/","Site numbers",["numbers"]],["edit/stats/schools/","By school",["numbers"]],["edit/switches/","Switches",[]],["edit/listings/","Listings",["listings"]],["edit/claims/","Claims",["listings"]],["edit/premium/","Premium listings",["listings"]],["edit/updates/","Updates to approve",["listings"]],["edit/requests/","Families asking",["listings"]],["edit/queue/","The queue",["decide"]],["edit/autopilot/","What the autopilot merged",["decide","publish"]],["edit/closures/","School closings",["decide","publish"]],["edit/","Edit the site’s wording",["wording"]],["edit/emails/","The site’s emails",["emails"]],["edit/sent/","Emails out",["emails"]],["edit/people/","People",null]],"limit":25}', true);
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

edit_open(array('listings'));
$SCHOOLS = json_decode('{"nebinger":"Nebinger","meredith":"Meredith","coppin":"Coppin","vare-washington":"Vare-Washington","stanton":"Stanton","mccall":"McCall","kirkbride":"Kirkbride","southwark":"Southwark","columbus-charter":"Columbus Charter","marian-anderson":"Marian Anderson","lingelbach":"Lingelbach","houston":"Houston","childs":"Childs","bache-martin":"Bache-Martin","independence-charter":"Independence Charter","greenfield":"Greenfield","jenks":"J.S. Jenks","byers":"Russell Byers","cook-wissahickon":"Cook-Wissahickon","morris":"Robert Morris","henry":"C.W. Henry","mastery-thomas":"Mastery Thomas","emlen":"Emlen","wright":"Wright","jb-kelly":"J.B. Kelly","edmonds":"Edmonds","willard":"Willard","lea":"Lea","rhoads":"Rhoads","juniata-park":"Juniata Park","greenberg":"Greenberg","fell":"Fell","locke":"Locke","richmond":"Richmond","stephen-girard":"Stephen Girard","mifflin":"Mifflin","dunbar":"Dunbar","cayuga":"Cayuga","bayard-taylor":"Bayard Taylor","moffet":"Moffet","anne-frank":"Anne Frank","kelley":"Kelley","penn-alexander":"Penn Alexander","gideon":"Gideon","blaine":"Blaine","hopkinson":"Hopkinson","steel":"Steel","ad-prima":"Ad Prima","conwell":"Conwell","mya":"MYA","martha-washington":"Martha Washington","adaire":"Adaire","community-academy":"Community Academy","mastery-prep":"Mastery Prep","gamp":"GAMP","esperanza-elementary":"Esperanza Elementary","hackett":"Hackett","mastery-cleveland":"Mastery Cleveland","mcdaniel":"McDaniel","blankenburg":"Blankenburg","gla-southwest":"GLA Southwest","hamilton":"Hamilton","mastery-harrity":"Mastery Harrity","ethel-allen":"Ethel Allen","mastery-wister":"Mastery Wister","heston":"Heston","mcmichael":"McMichael","northwood":"Northwood","comegys":"Comegys","mastery-clymer":"Mastery Clymer","olney":"Olney Elementary","catharine":"Catharine","mcclure":"McClure","belmont-academy":"Belmont Academy","belmont-charter":"Belmont Charter","bluford":"Bluford","bryant":"Bryant","add-b-anderson":"Add B. Anderson","rhodes":"Rhodes","duckrey":"Duckrey","potter-thomas":"Potter-Thomas","mastery-mann":"Mastery Mann","mastery-smedley":"Mastery Smedley","dobson":"Dobson","shawmont":"Shawmont","fitzpatrick":"Fitzpatrick","dick":"William Dick","as-jenks":"A.S. Jenks","bregy":"Bregy","peirce":"Peirce","welsh":"Welsh","oec":"OEC","pennell":"Pennell","prince-hall":"Prince Hall","lamberton":"Lamberton","ellwood":"Ellwood","hartranft":"Hartranft","barry":"Barry","sheppard":"Sheppard","ludlow":"Ludlow","green-woods":"Green Woods","morton":"Morton","new-foundations":"New Foundations","ben-franklin":"Ben Franklin","carnell":"Carnell","sullivan":"Sullivan","farrell":"Farrell","forrest":"Forrest","webster":"Webster","key":"Key","hostos":"Hostos","gompers":"Gompers","tacony":"Tacony Academy","mayfair":"Mayfair","solis-cohen":"Solis-Cohen","penrose":"Penrose","jh-brown":"J.H. Brown","cooke":"Cooke","tilden":"Tilden","ad-prima-overbrook":"Ad Prima Overbrook","wissahickon-charter-awbury":"Wissahickon Charter (Awbury)","powel":"Powel","wissahickon-charter-fernhill":"Wissahickon Charter (Fernhill)","pollock":"Pollock"}', true);
$LISTINGS = json_decode('{"p:test-listing-premium":["Test Listing (Premium)","","https://staging.phillyafterschool.org/programs/test-listing-premium/"],"p:test-listing-free":["Test Listing (Free)","","https://staging.phillyafterschool.org/programs/test-listing-free/"],"p:imagine-that-philly":["Imagine That Philly","info@imaginethatphilly.org","https://staging.phillyafterschool.org/programs/imagine-that-philly/"],"p:nebinger-clubs":["School clubs and teams at Nebinger","","https://staging.phillyafterschool.org/programs/nebinger-clubs/"],"p:girls-on-the-run":["Girls on the Run","","https://staging.phillyafterschool.org/programs/girls-on-the-run/"],"p:soccer-shots-bache-martin":["Soccer Shots at Bache-Martin","","https://staging.phillyafterschool.org/programs/soccer-shots-bache-martin/"],"p:fairmount-mountain-bike-team":["Fairmount Mountain Bike Team at Bache-Martin","bgibney@cadencecycling.com","https://staging.phillyafterschool.org/programs/fairmount-mountain-bike-team/"],"p:beat-the-streets-wrestling":["Beat the Streets wrestling (middle school)","btsphilly@btsphilly.org","https://staging.phillyafterschool.org/programs/beat-the-streets-wrestling/"],"p:philadelphia-city-rowing":["Philadelphia City Rowing (middle school)","","https://staging.phillyafterschool.org/programs/philadelphia-city-rowing/"],"p:nebinger-arts-partners":["Arts partners and Science Olympiad at Nebinger","","https://staging.phillyafterschool.org/programs/nebinger-arts-partners/"],"p:meredith-clubs":["Meredith after-school clubs","","https://staging.phillyafterschool.org/programs/meredith-clubs/"],"p:coppin-clubs":["School clubs and ensembles at Coppin","","https://staging.phillyafterschool.org/programs/coppin-clubs/"],"p:zhang-sah":["Zhang Sah","","https://staging.phillyafterschool.org/programs/zhang-sah/"],"p:zhang-sah-mt-airy":["Zhang Sah (Mt. Airy)","","https://staging.phillyafterschool.org/programs/zhang-sah-mt-airy/"],"p:jordan-family-learning-center":["Jordan Family Learning Center","admin@jordanfamilylearningcenter.com","https://staging.phillyafterschool.org/programs/jordan-family-learning-center/"],"p:shot-tower-rec":["Shot Tower Recreation Center","ShotTowerPlayground@phila.gov","https://staging.phillyafterschool.org/programs/shot-tower-rec/"],"p:chew-playground":["Chew Playground","","https://staging.phillyafterschool.org/programs/chew-playground/"],"p:wharton-square-playground":["Wharton Square Playground","","https://staging.phillyafterschool.org/programs/wharton-square-playground/"],"p:disilvestro-playground":["DiSilvestro Playground","","https://staging.phillyafterschool.org/programs/disilvestro-playground/"],"p:francisville-rec":["Francisville Playground & Rec Center","FrancisvilleRecCenter@phila.gov","https://staging.phillyafterschool.org/programs/francisville-rec/"],"p:clemente-playground":["Clemente Playground","","https://staging.phillyafterschool.org/programs/clemente-playground/"],"p:rumph-rec":["Rumph Recreation Center","","https://staging.phillyafterschool.org/programs/rumph-rec/"],"p:mount-airy-playground":["Mount Airy Playground","","https://staging.phillyafterschool.org/programs/mount-airy-playground/"],"p:marian-anderson-rec":["Marian Anderson Recreation Center","","https://staging.phillyafterschool.org/programs/marian-anderson-rec/"],"p:capitolo-playground":["Capitolo Playground","","https://staging.phillyafterschool.org/programs/capitolo-playground/"],"p:markward-playground":["Markward Playground","","https://staging.phillyafterschool.org/programs/markward-playground/"],"p:philly-inmovement":["Philly InMovement: MOVE After School","info@phillyinmovement.com","https://staging.phillyafterschool.org/programs/philly-inmovement/"],"p:settlement-kaleidoscope-plus":["Settlement Music School: Kaleidoscope Plus","tarrell.davis@settlementmusic.org","https://staging.phillyafterschool.org/programs/settlement-kaleidoscope-plus/"],"p:philly-art-center-qv":["Philly Art Center, Queen Village","info@phillyartcenter.com","https://staging.phillyafterschool.org/programs/philly-art-center-qv/"],"p:old-pine":["The NeighborHub","afterschool@oldpinecommunitycenter.org","https://staging.phillyafterschool.org/programs/old-pine/"],"p:parent-infant-center":["Parent Infant Center After School Center","atorrence@parentinfantcenter.org","https://staging.phillyafterschool.org/programs/parent-infant-center/"],"p:butchers-sew-shop":["Butcher’s Sew Shop Junior","megan@butcherssewshop.com","https://staging.phillyafterschool.org/programs/butchers-sew-shop/"],"p:mister-johns-music":["Mister John’s Music","","https://staging.phillyafterschool.org/programs/mister-johns-music/"],"p:music-theatre-philly":["Music Theatre Philly","","https://staging.phillyafterschool.org/programs/music-theatre-philly/"],"p:arden-drama-school":["Arden Drama School","","https://staging.phillyafterschool.org/programs/arden-drama-school/"],"p:walnut-street-theatre-school":["Walnut Street Theatre School","","https://staging.phillyafterschool.org/programs/walnut-street-theatre-school/"],"p:coco-academy":["CoCo Academy","info@cocoacademyphl.com","https://staging.phillyafterschool.org/programs/coco-academy/"],"p:queen-and-rook":["Queen & Rook Game Cafe","kat@queenandrookcafe.com","https://staging.phillyafterschool.org/programs/queen-and-rook/"],"p:everland-homework-club":["Homework Club at Everland","info@shopeverland.com","https://staging.phillyafterschool.org/programs/everland-homework-club/"],"p:beehive-at-bok":["Beehive at Bok","","https://staging.phillyafterschool.org/programs/beehive-at-bok/"],"p:dandelion-after-school":["Dandelion After School","hello@thedandelionproject.us","https://staging.phillyafterschool.org/programs/dandelion-after-school/"],"p:code-ninjas-south-philly":["Code Ninjas (South Philly)","","https://staging.phillyafterschool.org/programs/code-ninjas-south-philly/"],"p:brilliant-minds":["Brilliant Minds","","https://staging.phillyafterschool.org/programs/brilliant-minds/"],"p:early-childhood-environment":["Early Childhood Environment","","https://staging.phillyafterschool.org/programs/early-childhood-environment/"],"p:principal-academy":["Principal Academy","","https://staging.phillyafterschool.org/programs/principal-academy/"],"p:little-shepherds":["Little Shepherds Christian Learning Center","","https://staging.phillyafterschool.org/programs/little-shepherds/"],"p:movemakers":["MoveMakers Philly","","https://staging.phillyafterschool.org/programs/movemakers/"],"p:kids-on-12th":["Kids on 12th","","https://staging.phillyafterschool.org/programs/kids-on-12th/"],"p:columbus-square-rec":["Columbus Square Recreation Center","","https://staging.phillyafterschool.org/programs/columbus-square-rec/"],"p:hawthorne-cultural-center":["Hawthorne Cultural Center","Hawthornecultural@phila.gov","https://staging.phillyafterschool.org/programs/hawthorne-cultural-center/"],"p:starr-garden-rec":["Starr Garden Recreation Center","StarrGarden@phila.gov","https://staging.phillyafterschool.org/programs/starr-garden-rec/"],"p:palumbo-rec":["Palumbo Recreation Center","PalumboRec@phila.gov","https://staging.phillyafterschool.org/programs/palumbo-rec/"],"p:mighty-writers-el-futuro":["Mighty Writers El Futuro","cperegrina@mightywriters.org","https://staging.phillyafterschool.org/programs/mighty-writers-el-futuro/"],"p:free-library-leap":["Free Library LEAP","","https://staging.phillyafterschool.org/programs/free-library-leap/"],"p:fleisher-art-memorial":["Fleisher Art Memorial","cy@fleisher.org","https://staging.phillyafterschool.org/programs/fleisher-art-memorial/"],"p:makom-community":["Makom Community","beverly@makomcommunity.org","https://staging.phillyafterschool.org/programs/makom-community/"],"p:vare-washington-edey":["Extended Day, Extended Year at Vare-Washington","LisaWashington@gpca-phila.org","https://staging.phillyafterschool.org/programs/vare-washington-edey/"],"p:childs-edey":["Extended Day, Extended Year at Childs","","https://staging.phillyafterschool.org/programs/childs-edey/"],"p:vare-washington-clubs":["School clubs and teams at Vare-Washington","","https://staging.phillyafterschool.org/programs/vare-washington-clubs/"],"p:sunrise-mccall":["Sunrise of Philadelphia at McCall","Info@sunriseofphila.org","https://staging.phillyafterschool.org/programs/sunrise-mccall/"],"p:sunrise-stanton":["Sunrise of Philadelphia at Stanton","Info@sunriseofphila.org","https://staging.phillyafterschool.org/programs/sunrise-stanton/"],"p:mccall-clubs":["McCall clubs and teams","","https://staging.phillyafterschool.org/programs/mccall-clubs/"],"p:sawubona-creativity-project":["Sawubona Creativity Project","","https://staging.phillyafterschool.org/programs/sawubona-creativity-project/"],"p:playarts-day-camps":["PlayArts day camps","","https://staging.phillyafterschool.org/programs/playarts-day-camps/"],"p:philly-rock-gym-day-camps":["Philadelphia Rock Gym","","https://staging.phillyafterschool.org/programs/philly-rock-gym-day-camps/"],"p:skate-the-foundry":["Skate The Foundry","","https://staging.phillyafterschool.org/programs/skate-the-foundry/"],"p:pafa-saturday-art":["PAFA Saturday Studio Art","","https://staging.phillyafterschool.org/programs/pafa-saturday-art/"],"p:moore-young-artists-workshop":["Moore Young Artists Workshop","","https://staging.phillyafterschool.org/programs/moore-young-artists-workshop/"],"p:philadelphia-museum-of-art-kids":["Philadelphia Museum of Art: Art Kids Classes","","https://staging.phillyafterschool.org/programs/philadelphia-museum-of-art-kids/"],"p:made-institute-sunday-sewing":["MADE Institute: Sunday Sewing","","https://staging.phillyafterschool.org/programs/made-institute-sunday-sewing/"],"p:made-institute-after-school":["MADE Institute: After School Fashion Club","","https://staging.phillyafterschool.org/programs/made-institute-after-school/"],"p:rock-school-for-dance":["The Rock School for Dance Education","","https://staging.phillyafterschool.org/programs/rock-school-for-dance/"],"p:koresh-school-of-dance":["Koresh School of Dance","","https://staging.phillyafterschool.org/programs/koresh-school-of-dance/"],"p:school-of-philadelphia-ballet":["School of Philadelphia Ballet","","https://staging.phillyafterschool.org/programs/school-of-philadelphia-ballet/"],"p:zazz-dance":["ZAZZ","","https://staging.phillyafterschool.org/programs/zazz-dance/"],"p:ics-21st-century":["21st Century Community Learning Center at ICS at Independence Charter","","https://staging.phillyafterschool.org/programs/ics-21st-century/"],"p:beacon-center":["Beacon Center for Children: After-School Program","info@beaconcenterforchildren.com","https://staging.phillyafterschool.org/programs/beacon-center/"],"p:evolve-dance":["Evolve Dance","hello@evolvedancephilly.com","https://staging.phillyafterschool.org/programs/evolve-dance/"],"p:martial-posture":["Martial Posture After School","martialposture@gmail.com","https://staging.phillyafterschool.org/programs/martial-posture/"],"p:yous-fitfulness":["Yous “Fitfulness” After-School","","https://staging.phillyafterschool.org/programs/yous-fitfulness/"],"p:temple-music-prep-cmsp":["Temple Music Prep: Community Music Scholars","","https://staging.phillyafterschool.org/programs/temple-music-prep-cmsp/"],"p:wissahickon-skating-club":["Wissahickon Skating Club","","https://staging.phillyafterschool.org/programs/wissahickon-skating-club/"],"p:penn-ice-rink":["Penn Ice Rink","","https://staging.phillyafterschool.org/programs/penn-ice-rink/"],"p:starfinder-saturday-soccer":["Starfinder: Saturday soccer","","https://staging.phillyafterschool.org/programs/starfinder-saturday-soccer/"],"p:franklin-institute-pacts":["The Franklin Institute: PACTS","","https://staging.phillyafterschool.org/programs/franklin-institute-pacts/"],"p:macguffin-theatre":["MacGuffin Theatre & Film Company","","https://staging.phillyafterschool.org/programs/macguffin-theatre/"],"p:philadelphia-dance-academy":["The Philadelphia Dance Academy","","https://staging.phillyafterschool.org/programs/philadelphia-dance-academy/"],"p:sunrise-kirkbride":["Sunrise of Philadelphia at Kirkbride","Info@sunriseofphila.org","https://staging.phillyafterschool.org/programs/sunrise-kirkbride/"],"p:sunrise-key":["Sunrise of Philadelphia at Key","Info@sunriseofphila.org","https://staging.phillyafterschool.org/programs/sunrise-key/"],"p:kirkbride-clubs":["Kirkbride clubs and teams","","https://staging.phillyafterschool.org/programs/kirkbride-clubs/"],"p:sunrise-southwark":["Sunrise of Philadelphia at Southwark","Info@sunriseofphila.org","https://staging.phillyafterschool.org/programs/sunrise-southwark/"],"p:southwark-clubs":["Southwark clubs and teams","","https://staging.phillyafterschool.org/programs/southwark-clubs/"],"p:stanton-clubs":["School clubs and teams at Stanton","","https://staging.phillyafterschool.org/programs/stanton-clubs/"],"p:marian-anderson-clubs":["School clubs and teams at Marian Anderson","","https://staging.phillyafterschool.org/programs/marian-anderson-clubs/"],"p:childs-clubs":["School clubs and teams at Childs","","https://staging.phillyafterschool.org/programs/childs-clubs/"],"p:bache-martin-clubs":["School clubs and teams at Bache-Martin","","https://staging.phillyafterschool.org/programs/bache-martin-clubs/"],"p:greenfield-clubs":["School clubs and teams at Greenfield","","https://staging.phillyafterschool.org/programs/greenfield-clubs/"],"p:east-passyunk-rec":["East Passyunk Community Center","EastPassyunkCommunityCenter@phila.gov","https://staging.phillyafterschool.org/programs/east-passyunk-rec/"],"p:philadelphia-martial-arts-academy":["Philadelphia Martial Arts Academy","info@philadelphiamartialartsacademy.com","https://staging.phillyafterschool.org/programs/philadelphia-martial-arts-academy/"],"p:fitness-alive-south-philly":["Fitness Alive: swim lessons in South Philly","","https://staging.phillyafterschool.org/programs/fitness-alive-south-philly/"],"p:christian-street-ymca":["Christian Street YMCA","","https://staging.phillyafterschool.org/programs/christian-street-ymca/"],"p:hudson-table-philadelphia":["Hudson Table","","https://staging.phillyafterschool.org/programs/hudson-table-philadelphia/"],"p:rizzo-rink":["Rizzo Rink","","https://staging.phillyafterschool.org/programs/rizzo-rink/"],"p:flips-4-kidz":["Flips 4 Kidz","flips4kidz@gmail.com","https://staging.phillyafterschool.org/programs/flips-4-kidz/"],"p:equilibrium-dance-academy":["Equilibrium Dance Academy","","https://staging.phillyafterschool.org/programs/equilibrium-dance-academy/"],"p:blue-chip-flag-south-philadelphia":["Blue Chip Flag football, South Philadelphia","","https://staging.phillyafterschool.org/programs/blue-chip-flag-south-philadelphia/"],"p:kumon-south-philadelphia":["Kumon Math & Reading Center of South Philadelphia","","https://staging.phillyafterschool.org/programs/kumon-south-philadelphia/"],"p:pennsport-school-of-dance":["Pennsport School of Dance","","https://staging.phillyafterschool.org/programs/pennsport-school-of-dance/"],"p:philly-pack":["Philly PACK","","https://staging.phillyafterschool.org/programs/philly-pack/"],"p:magic-gardens-family-jams":["Philadelphia’s Magic Gardens: Family Jams","","https://staging.phillyafterschool.org/programs/magic-gardens-family-jams/"],"p:phield-house":["Phield House","Info@phieldhouse.com","https://staging.phillyafterschool.org/programs/phield-house/"],"p:philadelphia-school-of-circus-arts":["Philadelphia School of Circus Arts","","https://staging.phillyafterschool.org/programs/philadelphia-school-of-circus-arts/"],"p:schuylkill-center":["The Schuylkill Center for Environmental Education","","https://staging.phillyafterschool.org/programs/schuylkill-center/"],"p:flipout-productions":["FlipOut Productions","registration@flipoutproductions.com","https://staging.phillyafterschool.org/programs/flipout-productions/"],"p:elite-sports-factory":["Elite Sports Factory","stats@elitesportsfactory.com","https://staging.phillyafterschool.org/programs/elite-sports-factory/"],"p:movement-callowhill":["Movement Callowhill","","https://staging.phillyafterschool.org/programs/movement-callowhill/"],"p:the-philadelphia-school":["Camp TPS at The Philadelphia School","tpscamps@tpschool.org","https://staging.phillyafterschool.org/programs/the-philadelphia-school/"],"p:nlarts":["NLArts","info@nlarts.org","https://staging.phillyafterschool.org/programs/nlarts/"],"p:philadelphia-youth-basketball":["Philadelphia Youth Basketball","info@phillyyouthbasketball.org","https://staging.phillyafterschool.org/programs/philadelphia-youth-basketball/"],"p:awbury-arboretum":["Awbury Arboretum","","https://staging.phillyafterschool.org/programs/awbury-arboretum/"],"p:skilladelphia":["Skilladelphia","admin@skilladelphia.org","https://staging.phillyafterschool.org/programs/skilladelphia/"],"p:philly-art-center-mt-airy":["Philly Art Center, Mt. Airy","info@phillyartcenter.com","https://staging.phillyafterschool.org/programs/philly-art-center-mt-airy/"],"p:philly-art-center-fairmount":["Philly Art Center (Fairmount)","info@phillyartcenter.com","https://staging.phillyafterschool.org/programs/philly-art-center-fairmount/"],"p:uykq-after-care":["Urban Youth King & Queens (UYKQ) After-School","info@uykq.org","https://staging.phillyafterschool.org/programs/uykq-after-care/"],"p:byers-after-school":["Russell Byers Charter School: After School Program","","https://staging.phillyafterschool.org/programs/byers-after-school/"],"p:cpa-robert-morris":["Caring People Alliance at Robert Morris","","https://staging.phillyafterschool.org/programs/cpa-robert-morris/"],"p:morris-clubs":["School clubs at Robert Morris","","https://staging.phillyafterschool.org/programs/morris-clubs/"],"p:water-tower-rec":["Water Tower Recreation Center","","https://staging.phillyafterschool.org/programs/water-tower-rec/"],"p:mastermindz-thomas":["Mastermindz Aftercare at Mastery Thomas","","https://staging.phillyafterschool.org/programs/mastermindz-thomas/"],"p:safehaven-thomas":["SafeHaven Aftercare at Mastery Thomas","","https://staging.phillyafterschool.org/programs/safehaven-thomas/"],"p:bgc-emlen":["Boys & Girls Club at Emlen","","https://staging.phillyafterschool.org/programs/bgc-emlen/"],"p:emlen-clubs":["School clubs at Emlen","","https://staging.phillyafterschool.org/programs/emlen-clubs/"],"p:legacy-champions-on-the-rise":["LEGACY Champions on the Rise at Wright","","https://staging.phillyafterschool.org/programs/legacy-champions-on-the-rise/"],"p:sbnp-wright":["Shoot Basketballs NOT People: After School at Wright","","https://staging.phillyafterschool.org/programs/sbnp-wright/"],"p:zhang-sah-school-based":["Zhang Sah School-Based Programs","","https://staging.phillyafterschool.org/programs/zhang-sah-school-based/"],"p:iac-edmonds":["Indochinese American Council (IAC) Afterschool at Edmonds","","https://staging.phillyafterschool.org/programs/iac-edmonds/"],"p:ymwic-edmonds":["Young Men and Women In Charge (YMWIC) at Edmonds","","https://staging.phillyafterschool.org/programs/ymwic-edmonds/"],"p:mander-playground":["Mander Playground","","https://staging.phillyafterschool.org/programs/mander-playground/"],"p:gathers-rec":["Gathers Recreation Center","","https://staging.phillyafterschool.org/programs/gathers-rec/"],"p:happy-hollow-playground":["Happy Hollow Playground","","https://staging.phillyafterschool.org/programs/happy-hollow-playground/"],"p:ela-willard":["Early Life Academy at Willard","","https://staging.phillyafterschool.org/programs/ela-willard/"],"p:wes-willard":["WES Health: WLCAS at Willard","","https://staging.phillyafterschool.org/programs/wes-willard/"],"p:uacs-lea":["UACS After-School Program at Lea","","https://staging.phillyafterschool.org/programs/uacs-lea/"],"p:safe-haven-rhoads":["Safe Haven IV at Rhoads","","https://staging.phillyafterschool.org/programs/safe-haven-rhoads/"],"p:rebel-tumblers-rhoads":["Rebel Arts Movement: Rebel Tumblers at Rhoads","","https://staging.phillyafterschool.org/programs/rebel-tumblers-rhoads/"],"p:ymca-juniata-park":["YMCA OST School Program at Juniata Park","","https://staging.phillyafterschool.org/programs/ymca-juniata-park/"],"p:asas-juniata-park":["After-School All-Stars at Juniata Park","","https://staging.phillyafterschool.org/programs/asas-juniata-park/"],"p:bgc-greenberg":["Boys & Girls Club at Greenberg","","https://staging.phillyafterschool.org/programs/bgc-greenberg/"],"p:philly-kidz-greenberg":["Philly KiDZ Initiative at Greenberg","","https://staging.phillyafterschool.org/programs/philly-kidz-greenberg/"],"p:pennypack-environmental-center":["Pennypack Environmental Center: Afterschool Adventures","","https://staging.phillyafterschool.org/programs/pennypack-environmental-center/"],"p:gpca-fell":["GPCA Out of School Time at Fell","info@gpca-phila.org","https://staging.phillyafterschool.org/programs/gpca-fell/"],"p:ace-locke":["Community Council ACE Program at Locke","","https://staging.phillyafterschool.org/programs/ace-locke/"],"p:ela-richmond":["Early Life Academy at Richmond","","https://staging.phillyafterschool.org/programs/ela-richmond/"],"p:ela-webster":["Early Life Academy at Webster","","https://staging.phillyafterschool.org/programs/ela-webster/"],"p:webster-clubs":["After-school clubs at Webster","","https://staging.phillyafterschool.org/programs/webster-clubs/"],"p:bgc-stephen-girard":["Boys & Girls Club at Stephen Girard","","https://staging.phillyafterschool.org/programs/bgc-stephen-girard/"],"p:bgc-mifflin":["Boys & Girls Club at Mifflin","","https://staging.phillyafterschool.org/programs/bgc-mifflin/"],"p:cpa-south-bgc":["Caring People Alliance: South Philadelphia Boys & Girls Club","","https://staging.phillyafterschool.org/programs/cpa-south-bgc/"],"p:lee-cultural-center":["Lee Cultural Center","","https://staging.phillyafterschool.org/programs/lee-cultural-center/"],"p:cohocksink-rec":["Cohocksink Recreation Center","","https://staging.phillyafterschool.org/programs/cohocksink-rec/"],"p:ymca-dunbar":["YMCA Out of School Time at Dunbar","","https://staging.phillyafterschool.org/programs/ymca-dunbar/"],"p:catholic-charities-cayuga":["Catholic Charities OST at Cayuga","","https://staging.phillyafterschool.org/programs/catholic-charities-cayuga/"],"p:catholic-charities-mayfair":["Catholic Charities OST at Mayfair","","https://staging.phillyafterschool.org/programs/catholic-charities-mayfair/"],"p:bgc-bayard-taylor":["Boys & Girls Club at Bayard Taylor","","https://staging.phillyafterschool.org/programs/bgc-bayard-taylor/"],"p:xiente-moffet":["Xiente After Care at Moffet","","https://staging.phillyafterschool.org/programs/xiente-moffet/"],"p:al-bustan-moffet":["Al-Bustan Drumming at Moffet","info@albustanseeds.org","https://staging.phillyafterschool.org/programs/al-bustan-moffet/"],"p:philly-kidz-anne-frank":["Philly KiDZ Initiative at Anne Frank","","https://staging.phillyafterschool.org/programs/philly-kidz-anne-frank/"],"p:dendy-rec":["Dendy Recreation Center","","https://staging.phillyafterschool.org/programs/dendy-rec/"],"p:hunting-park-rec":["Hunting Park Recreation Area","","https://staging.phillyafterschool.org/programs/hunting-park-rec/"],"p:towey-playground":["Towey Playground","","https://staging.phillyafterschool.org/programs/towey-playground/"],"p:ymca-kelley":["YMCA Out of School Time at Kelley","","https://staging.phillyafterschool.org/programs/ymca-kelley/"],"p:ymca-gideon":["YMCA Out of School Time at Gideon","","https://staging.phillyafterschool.org/programs/ymca-gideon/"],"p:ymca-blaine":["YMCA Out of School Time at Blaine","","https://staging.phillyafterschool.org/programs/ymca-blaine/"],"p:ymca-hopkinson":["YMCA Out of School Time at Hopkinson","","https://staging.phillyafterschool.org/programs/ymca-hopkinson/"],"p:kelley-clubs":["School clubs and teams at Kelley","","https://staging.phillyafterschool.org/programs/kelley-clubs/"],"p:gideon-clubs":["School clubs and teams at Gideon","","https://staging.phillyafterschool.org/programs/gideon-clubs/"],"p:blaine-clubs":["School clubs and teams at Blaine","","https://staging.phillyafterschool.org/programs/blaine-clubs/"],"p:hopkinson-clubs":["School clubs and teams at Hopkinson","","https://staging.phillyafterschool.org/programs/hopkinson-clubs/"],"p:penn-alexander-clubs":["School clubs and teams at Penn Alexander","","https://staging.phillyafterschool.org/programs/penn-alexander-clubs/"],"p:gpca-steel":["GPCA After School at Steel","info@gpca-phila.org","https://staging.phillyafterschool.org/programs/gpca-steel/"],"p:steel-clubs":["School clubs and teams at Steel","","https://staging.phillyafterschool.org/programs/steel-clubs/"],"p:ad-prima-clubs":["School clubs and teams at Ad Prima","","https://staging.phillyafterschool.org/programs/ad-prima-clubs/"],"p:pyn-conwell":["PYN AIM Afterschool at Conwell","afterschool@pyninc.org","https://staging.phillyafterschool.org/programs/pyn-conwell/"],"p:lets-dance-conwell":["Philadelphia Ballet: Let’s Dance at Conwell","","https://staging.phillyafterschool.org/programs/lets-dance-conwell/"],"p:conwell-clubs":["School clubs and teams at Conwell","","https://staging.phillyafterschool.org/programs/conwell-clubs/"],"p:ecs-mya":["Episcopal Community Services: After School at MYA","info@ecsphilly.org","https://staging.phillyafterschool.org/programs/ecs-mya/"],"p:auni-cooking-club":["AUNI after-school cooking club (Netter Center) at MYA","nettercenter@upenn.edu","https://staging.phillyafterschool.org/programs/auni-cooking-club/"],"p:mya-clubs":["School clubs and teams at MYA","","https://staging.phillyafterschool.org/programs/mya-clubs/"],"p:ace-martha-washington":["Community Council ACE Program at Martha Washington","","https://staging.phillyafterschool.org/programs/ace-martha-washington/"],"p:ace-rhoads":["Community Council ACE Program at Rhoads","","https://staging.phillyafterschool.org/programs/ace-rhoads/"],"p:dance-exchange-olney":["Dance Exchange at Olney at Olney Elementary","","https://staging.phillyafterschool.org/programs/dance-exchange-olney/"],"p:martha-washington-clubs":["School clubs and teams at Martha Washington","","https://staging.phillyafterschool.org/programs/martha-washington-clubs/"],"p:playarts-afterschool":["PlayArts AfterSchool","","https://staging.phillyafterschool.org/programs/playarts-afterschool/"],"p:fishtown-rec":["Fishtown Recreation Center","","https://staging.phillyafterschool.org/programs/fishtown-rec/"],"p:shissler-rec":["Shissler Recreation Center","","https://staging.phillyafterschool.org/programs/shissler-rec/"],"p:stem-prep":["STEM Prep: After-School STEM","info@stempreparatory.org","https://staging.phillyafterschool.org/programs/stem-prep/"],"p:adaire-clubs":["School clubs and teams at Adaire","","https://staging.phillyafterschool.org/programs/adaire-clubs/"],"p:community-academy-clubs":["School clubs and teams at Community Academy","","https://staging.phillyafterschool.org/programs/community-academy-clubs/"],"p:change-4-a-dollar-mastery-prep":["Change 4 A Dollar at Mastery Prep","","https://staging.phillyafterschool.org/programs/change-4-a-dollar-mastery-prep/"],"p:mastery-prep-clubs":["School clubs and teams at Mastery Prep","","https://staging.phillyafterschool.org/programs/mastery-prep-clubs/"],"p:gamp-clubs":["School clubs and teams at GAMP","","https://staging.phillyafterschool.org/programs/gamp-clubs/"],"p:aspira-acap-esperanza":["ASPIRA Children’s Achievement Program at Esperanza at Esperanza Elementary","","https://staging.phillyafterschool.org/programs/aspira-acap-esperanza/"],"p:aspira-hostos":["Hostos After School Program (ASPIRA)","","https://staging.phillyafterschool.org/programs/aspira-hostos/"],"p:hostos-clubs":["After-school sports clubs at Hostos","","https://staging.phillyafterschool.org/programs/hostos-clubs/"],"p:esperanza-elementary-clubs":["School clubs and teams at Esperanza Elementary","","https://staging.phillyafterschool.org/programs/esperanza-elementary-clubs/"],"p:baywaycares-mastery-cleveland":["Baywaycares at Mastery Cleveland","","https://staging.phillyafterschool.org/programs/baywaycares-mastery-cleveland/"],"p:mastery-cleveland-clubs":["School clubs and teams at Mastery Cleveland","","https://staging.phillyafterschool.org/programs/mastery-cleveland-clubs/"],"p:asas-mcdaniel":["After-School All-Stars at McDaniel","","https://staging.phillyafterschool.org/programs/asas-mcdaniel/"],"p:brooklyn-robot-foundry-mcdaniel":["Brooklyn Robot Foundry at McDaniel","","https://staging.phillyafterschool.org/programs/brooklyn-robot-foundry-mcdaniel/"],"p:brooklyn-robot-foundry-fundays":["Brooklyn Robot Foundry: Foundry Fundays (East Falls)","","https://staging.phillyafterschool.org/programs/brooklyn-robot-foundry-fundays/"],"p:sunrise-blankenburg":["Sunrise of Philadelphia at Blankenburg","","https://staging.phillyafterschool.org/programs/sunrise-blankenburg/"],"p:blankenburg-clubs":["School clubs and programs at Blankenburg","","https://staging.phillyafterschool.org/programs/blankenburg-clubs/"],"p:gla-southwest-clubs":["School sports at GLA Southwest","","https://staging.phillyafterschool.org/programs/gla-southwest-clubs/"],"p:hackett-clubs":["School clubs and activities at Hackett","","https://staging.phillyafterschool.org/programs/hackett-clubs/"],"p:uacs-hamilton":["UACS After-School Program at Hamilton","","https://staging.phillyafterschool.org/programs/uacs-hamilton/"],"p:hamilton-clubs":["School sports and teams at Hamilton","","https://staging.phillyafterschool.org/programs/hamilton-clubs/"],"p:christy-rec":["Christy Recreation Center","","https://staging.phillyafterschool.org/programs/christy-rec/"],"p:baywaycares-mastery-harrity":["Baywaycares at Mastery Harrity","","https://staging.phillyafterschool.org/programs/baywaycares-mastery-harrity/"],"p:mastery-harrity-clubs":["School clubs and teams at Mastery Harrity","","https://staging.phillyafterschool.org/programs/mastery-harrity-clubs/"],"p:right-at-school-ethel-allen":["Right At School at Dr. Ethel Allen","","https://staging.phillyafterschool.org/programs/right-at-school-ethel-allen/"],"p:ethel-allen-clubs":["School clubs and teams at Ethel Allen","","https://staging.phillyafterschool.org/programs/ethel-allen-clubs/"],"p:joshuas-academy-mastery-wister":["Joshua’s Academy at Mastery Wister","","https://staging.phillyafterschool.org/programs/joshuas-academy-mastery-wister/"],"p:mastery-wister-clubs":["School clubs and teams at Mastery Wister","","https://staging.phillyafterschool.org/programs/mastery-wister-clubs/"],"p:girls-inc-heston":["Girls Inc. H.Y.P.E. at Heston","","https://staging.phillyafterschool.org/programs/girls-inc-heston/"],"p:heston-clubs":["School clubs and teams at Heston","","https://staging.phillyafterschool.org/programs/heston-clubs/"],"p:sunrise-mcmichael":["Sunrise of Philadelphia at McMichael","","https://staging.phillyafterschool.org/programs/sunrise-mcmichael/"],"p:sunrise-powel":["Sunrise of Philadelphia at Powel","","https://staging.phillyafterschool.org/programs/sunrise-powel/"],"p:mcmichael-clubs":["School clubs and programs at McMichael","","https://staging.phillyafterschool.org/programs/mcmichael-clubs/"],"p:squashsmarts":["SquashSmarts","","https://staging.phillyafterschool.org/programs/squashsmarts/"],"p:miles-mack-playground":["Miles Mack Playground","","https://staging.phillyafterschool.org/programs/miles-mack-playground/"],"p:cora-northwood":["YouthCOR at Northwood","","https://staging.phillyafterschool.org/programs/cora-northwood/"],"p:northwood-clubs":["School clubs and sports at Northwood","","https://staging.phillyafterschool.org/programs/northwood-clubs/"],"p:uacs-comegys":["UACS After-School Program at Comegys","","https://staging.phillyafterschool.org/programs/uacs-comegys/"],"p:comegys-clubs":["School sports at Comegys","","https://staging.phillyafterschool.org/programs/comegys-clubs/"],"p:baywaycares-mastery-clymer":["Baywaycares at Mastery Clymer","","https://staging.phillyafterschool.org/programs/baywaycares-mastery-clymer/"],"p:mastery-clymer-clubs":["School clubs and teams at Mastery Clymer","","https://staging.phillyafterschool.org/programs/mastery-clymer-clubs/"],"p:harlem-lacrosse-olney":["Harlem Lacrosse at Olney Elementary","","https://staging.phillyafterschool.org/programs/harlem-lacrosse-olney/"],"p:cora-olney":["CORA Services before and after care at Olney at Olney Elementary","","https://staging.phillyafterschool.org/programs/cora-olney/"],"p:ziehler-playground":["Ziehler Playground","","https://staging.phillyafterschool.org/programs/ziehler-playground/"],"p:sunrise-bluford":["Sunrise of Philadelphia at Bluford","","https://staging.phillyafterschool.org/programs/sunrise-bluford/"],"p:legacy-mcclure":["LEGACY Champions on the Rise at McClure","","https://staging.phillyafterschool.org/programs/legacy-mcclure/"],"p:belmont-academy-ost":["Belmont Academy after school (OST)","","https://staging.phillyafterschool.org/programs/belmont-academy-ost/"],"p:greener-partners-belmont-academy":["Greener Partners at Belmont Academy","","https://staging.phillyafterschool.org/programs/greener-partners-belmont-academy/"],"p:belmont-charter-ost":["Belmont Charter after school (OST)","","https://staging.phillyafterschool.org/programs/belmont-charter-ost/"],"p:catharine-clubs":["School clubs and partners at Catharine","","https://staging.phillyafterschool.org/programs/catharine-clubs/"],"p:mcclure-clubs":["School clubs and partners at McClure","","https://staging.phillyafterschool.org/programs/mcclure-clubs/"],"p:bluford-clubs":["School clubs, teams and partners at Bluford","","https://staging.phillyafterschool.org/programs/bluford-clubs/"],"p:mccreesh-playground":["McCreesh Playground","","https://staging.phillyafterschool.org/programs/mccreesh-playground/"],"p:sunrise-bryant":["Sunrise of Philadelphia at Bryant","","https://staging.phillyafterschool.org/programs/sunrise-bryant/"],"p:bryant-clubs":["School clubs and partners at Bryant","","https://staging.phillyafterschool.org/programs/bryant-clubs/"],"p:ecs-add-b-anderson":["Episcopal Community Services: After School at Add B. Anderson","info@ecsphilly.org","https://staging.phillyafterschool.org/programs/ecs-add-b-anderson/"],"p:add-b-anderson-clubs":["School clubs and partners at Add B. Anderson","","https://staging.phillyafterschool.org/programs/add-b-anderson-clubs/"],"p:ymca-rhodes":["YMCA Out of School Time at Rhodes","","https://staging.phillyafterschool.org/programs/ymca-rhodes/"],"p:rhodes-clubs":["School clubs and teams at Rhodes","","https://staging.phillyafterschool.org/programs/rhodes-clubs/"],"p:shuler-playground":["Shuler Playground","","https://staging.phillyafterschool.org/programs/shuler-playground/"],"p:ymca-duckrey":["YMCA Out of School Time at Duckrey","","https://staging.phillyafterschool.org/programs/ymca-duckrey/"],"p:duckrey-clubs":["School teams and after-school programs at Duckrey","","https://staging.phillyafterschool.org/programs/duckrey-clubs/"],"p:winchester-playground":["Winchester Playground","","https://staging.phillyafterschool.org/programs/winchester-playground/"],"p:ymca-potter-thomas":["YMCA Out of School Time at Potter-Thomas","","https://staging.phillyafterschool.org/programs/ymca-potter-thomas/"],"p:potter-thomas-clubs":["School clubs and partners at Potter-Thomas","","https://staging.phillyafterschool.org/programs/potter-thomas-clubs/"],"p:mastermindz-mastery-mann":["Mastermindz Aftercare at Mastery Mann","","https://staging.phillyafterschool.org/programs/mastermindz-mastery-mann/"],"p:mastery-mann-clubs":["School clubs and teams at Mastery Mann","","https://staging.phillyafterschool.org/programs/mastery-mann-clubs/"],"p:mastermindz-mastery-smedley":["Mastermindz Aftercare at Mastery Smedley","","https://staging.phillyafterschool.org/programs/mastermindz-mastery-smedley/"],"p:mastery-smedley-clubs":["School clubs and teams at Mastery Smedley","","https://staging.phillyafterschool.org/programs/mastery-smedley-clubs/"],"p:tacony-clubs":["School clubs and teams at Tacony Academy","","https://staging.phillyafterschool.org/programs/tacony-clubs/"],"p:north-light-kidzone":["North Light KidZone","","https://staging.phillyafterschool.org/programs/north-light-kidzone/"],"p:dobson-clubs":["School clubs and teams at Dobson","","https://staging.phillyafterschool.org/programs/dobson-clubs/"],"p:roxy-after-school":["Roxy After-School Program","education@roxboroughchurch.org","https://staging.phillyafterschool.org/programs/roxy-after-school/"],"p:shawmont-clubs":["School clubs and partners at Shawmont","","https://staging.phillyafterschool.org/programs/shawmont-clubs/"],"p:ymca-base-fitzpatrick":["YMCA Before & After School Enrichment at Fitzpatrick","","https://staging.phillyafterschool.org/programs/ymca-base-fitzpatrick/"],"p:pyn-fitzpatrick":["PYN AIM Afterschool at Fitzpatrick","afterschool@pyninc.org","https://staging.phillyafterschool.org/programs/pyn-fitzpatrick/"],"p:fitzpatrick-clubs":["School clubs at Fitzpatrick","","https://staging.phillyafterschool.org/programs/fitzpatrick-clubs/"],"p:launch-philly-dick":["Launch Philly Creative Kids at William Dick","","https://staging.phillyafterschool.org/programs/launch-philly-dick/"],"p:dick-partners":["School partners at William Dick","","https://staging.phillyafterschool.org/programs/dick-partners/"],"p:as-jenks-clubs":["School clubs at A.S. Jenks","","https://staging.phillyafterschool.org/programs/as-jenks-clubs/"],"p:cyba-basketball":["CYBA Free After School Sports Program at William Dick","","https://staging.phillyafterschool.org/programs/cyba-basketball/"],"p:sunrise-bregy":["Sunrise of Philadelphia at Bregy","","https://staging.phillyafterschool.org/programs/sunrise-bregy/"],"p:bregy-clubs":["School clubs and partners at Bregy","","https://staging.phillyafterschool.org/programs/bregy-clubs/"],"p:launch-philly-peirce":["Launch Philly at Peirce","","https://staging.phillyafterschool.org/programs/launch-philly-peirce/"],"p:peirce-clubs":["School clubs and partners at Peirce","","https://staging.phillyafterschool.org/programs/peirce-clubs/"],"p:methodist-services-welsh":["Methodist Services after school at Welsh","","https://staging.phillyafterschool.org/programs/methodist-services-welsh/"],"p:welsh-partners":["School partners at Welsh","","https://staging.phillyafterschool.org/programs/welsh-partners/"],"p:fell-partners":["School partners at Fell","","https://staging.phillyafterschool.org/programs/fell-partners/"],"p:pyb-mifflin":["Philadelphia Youth Basketball at Mifflin","","https://staging.phillyafterschool.org/programs/pyb-mifflin/"],"p:bayard-taylor-partners":["School partners at Bayard Taylor","","https://staging.phillyafterschool.org/programs/bayard-taylor-partners/"],"p:legacy-oec":["LEGACY Champions on the Rise at OEC","","https://staging.phillyafterschool.org/programs/legacy-oec/"],"p:oec-clubs":["School clubs, teams and partners at OEC","","https://staging.phillyafterschool.org/programs/oec-clubs/"],"p:legacy-pennell":["LEGACY Champions on the Rise at Pennell","","https://staging.phillyafterschool.org/programs/legacy-pennell/"],"p:pennell-clubs":["School clubs and partners at Pennell","","https://staging.phillyafterschool.org/programs/pennell-clubs/"],"p:right-at-school-prince-hall":["Right At School at Prince Hall","","https://staging.phillyafterschool.org/programs/right-at-school-prince-hall/"],"p:prince-hall-clubs":["School clubs and partners at Prince Hall","","https://staging.phillyafterschool.org/programs/prince-hall-clubs/"],"p:mural-arts-lamberton":["Mural Arts after school at Lamberton","","https://staging.phillyafterschool.org/programs/mural-arts-lamberton/"],"p:lamberton-clubs":["School clubs and partners at Lamberton","","https://staging.phillyafterschool.org/programs/lamberton-clubs/"],"p:yalc-ellwood":["Young Achievers Learning Center at Ellwood","","https://staging.phillyafterschool.org/programs/yalc-ellwood/"],"p:ellwood-clubs":["School clubs at Ellwood","","https://staging.phillyafterschool.org/programs/ellwood-clubs/"],"p:ymca-hartranft":["YMCA Out of School Time at Hartranft","","https://staging.phillyafterschool.org/programs/ymca-hartranft/"],"p:hartranft-clubs":["School clubs and teams at Hartranft","","https://staging.phillyafterschool.org/programs/hartranft-clubs/"],"p:sunrise-barry":["Sunrise of Philadelphia at Barry","","https://staging.phillyafterschool.org/programs/sunrise-barry/"],"p:barry-clubs":["School clubs and partners at Barry","","https://staging.phillyafterschool.org/programs/barry-clubs/"],"p:ymca-sheppard":["YMCA Out of School Time at Sheppard","","https://staging.phillyafterschool.org/programs/ymca-sheppard/"],"p:sheppard-clubs":["School programs at Sheppard","","https://staging.phillyafterschool.org/programs/sheppard-clubs/"],"p:bgc-ludlow":["Boys & Girls Club at Ludlow","","https://staging.phillyafterschool.org/programs/bgc-ludlow/"],"p:ludlow-clubs":["School clubs, teams and partners at Ludlow","","https://staging.phillyafterschool.org/programs/ludlow-clubs/"],"p:girard-partners":["School partners at Stephen Girard","","https://staging.phillyafterschool.org/programs/girard-partners/"],"p:hackett-partners":["After-school programs the school names at Hackett","","https://staging.phillyafterschool.org/programs/hackett-partners/"],"p:baywaycares-northwood":["Baywaycares at Northwood","","https://staging.phillyafterschool.org/programs/baywaycares-northwood/"],"p:green-woods-clubs":["After-school clubs and teams at Green Woods","","https://staging.phillyafterschool.org/programs/green-woods-clubs/"],"p:sunrise-morton":["Sunrise of Philadelphia at Morton","","https://staging.phillyafterschool.org/programs/sunrise-morton/"],"p:morton-clubs":["School clubs and teams at Morton","","https://staging.phillyafterschool.org/programs/morton-clubs/"],"p:new-foundations-paw-pals":["Paw Pals Aftercare at New Foundations","info@newfoundations.org","https://staging.phillyafterschool.org/programs/new-foundations-paw-pals/"],"p:new-foundations-clubs":["School teams at New Foundations","","https://staging.phillyafterschool.org/programs/new-foundations-clubs/"],"p:bgc-ben-franklin":["Boys & Girls Club at Ben Franklin","","https://staging.phillyafterschool.org/programs/bgc-ben-franklin/"],"p:bgc-sullivan":["Boys & Girls Club at Sullivan","","https://staging.phillyafterschool.org/programs/bgc-sullivan/"],"p:bgc-forrest":["Boys & Girls Club at Forrest","","https://staging.phillyafterschool.org/programs/bgc-forrest/"],"p:methodist-services-farrell":["Methodist Services after school at Farrell","","https://staging.phillyafterschool.org/programs/methodist-services-farrell/"],"p:methodist-services-gompers":["Methodist Services after school at Gompers","","https://staging.phillyafterschool.org/programs/methodist-services-gompers/"],"p:al-bustan-farrell":["Al-Bustan Arab Arts at Farrell","info@albustanseeds.org","https://staging.phillyafterschool.org/programs/al-bustan-farrell/"],"p:occcda-carnell":["OCCCDA After School at Carnell","infoAfterSchool@occcda.org","https://staging.phillyafterschool.org/programs/occcda-carnell/"],"p:yalc-carnell":["Young Achievers Learning Center at Carnell","","https://staging.phillyafterschool.org/programs/yalc-carnell/"],"p:tarken-rec":["Tarken Recreation Center","","https://staging.phillyafterschool.org/programs/tarken-rec/"],"p:carmella-playground":["Carmella Playground","","https://staging.phillyafterschool.org/programs/carmella-playground/"],"p:gambrel-playground":["Gambrel Playground","","https://staging.phillyafterschool.org/programs/gambrel-playground/"],"p:russo-park":["Russo Park","","https://staging.phillyafterschool.org/programs/russo-park/"],"p:ben-franklin-clubs":["School clubs and partners at Ben Franklin","","https://staging.phillyafterschool.org/programs/ben-franklin-clubs/"],"p:sullivan-clubs":["School clubs and partners at Sullivan","","https://staging.phillyafterschool.org/programs/sullivan-clubs/"],"p:farrell-clubs":["School clubs and partners at Farrell","","https://staging.phillyafterschool.org/programs/farrell-clubs/"],"p:forrest-clubs":["School clubs and partners at Forrest","","https://staging.phillyafterschool.org/programs/forrest-clubs/"],"p:carnell-clubs":["School partners at Carnell","","https://staging.phillyafterschool.org/programs/carnell-clubs/"],"p:bgc-solis-cohen":["Boys & Girls Club at Solis-Cohen","","https://staging.phillyafterschool.org/programs/bgc-solis-cohen/"],"p:cora-jh-brown":["YouthCOR before and after care at J.H. Brown","","https://staging.phillyafterschool.org/programs/cora-jh-brown/"],"p:jh-brown-clubs":["School clubs and teams at J.H. Brown","","https://staging.phillyafterschool.org/programs/jh-brown-clubs/"],"p:penrose-clubs":["School clubs, music and teams at Penrose","","https://staging.phillyafterschool.org/programs/penrose-clubs/"],"p:iac-cooke":["Indochinese American Council (IAC) Afterschool at Cooke","","https://staging.phillyafterschool.org/programs/iac-cooke/"],"p:pyn-cooke":["PYN AIM Afterschool at Cooke","afterschool@pyninc.org","https://staging.phillyafterschool.org/programs/pyn-cooke/"],"p:pal-tilden":["PAL Center at Tilden","","https://staging.phillyafterschool.org/programs/pal-tilden/"],"p:tilden-clubs":["School clubs and teams at Tilden","","https://staging.phillyafterschool.org/programs/tilden-clubs/"],"p:ad-prima-overbrook-clubs":["School clubs and teams at Ad Prima Overbrook","","https://staging.phillyafterschool.org/programs/ad-prima-overbrook-clubs/"],"p:beyond-basic-learning-academy":["Beyond Basic Learning Academy","info@btblearningacademy.org","https://staging.phillyafterschool.org/programs/beyond-basic-learning-academy/"],"p:wcs-after-school":["Wissahickon Charter After School Program","","https://staging.phillyafterschool.org/programs/wcs-after-school/"],"p:wcs-sports-clubs":["School sports and extracurricular activities","","https://staging.phillyafterschool.org/programs/wcs-sports-clubs/"],"p:phillys-got-dance":["Philly’s Got Dance","","https://staging.phillyafterschool.org/programs/phillys-got-dance/"],"p:action-karate-south-philly":["Action Karate South Philadelphia","","https://staging.phillyafterschool.org/programs/action-karate-south-philly/"],"p:ycca":["Young Children’s Center for the Arts (YCCA)","","https://staging.phillyafterschool.org/programs/ycca/"],"p:musicologie-center-city":["Musicologie Center City","","https://staging.phillyafterschool.org/programs/musicologie-center-city/"],"p:allens-lane-art-center":["Allens Lane Art Center","info@allenslane.org","https://staging.phillyafterschool.org/programs/allens-lane-art-center/"],"p:yalc-pollock":["Young Achievers Learning Center at Pollock","","https://staging.phillyafterschool.org/programs/yalc-pollock/"],"p:pollock-clubs":["School after-school activities at Pollock","","https://staging.phillyafterschool.org/programs/pollock-clubs/"]}', true);
$on = true;
$rows = array(); $families = 0; $unclaimed = 0;
$file = dirname($_SERVER['DOCUMENT_ROOT']) . '/phillyafterschool-data/groups.sqlite';
if ($on && is_file($file)) {
  try {
    $db = new PDO('sqlite:' . $file);
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $db->exec('PRAGMA busy_timeout=3000');
    $claimed = array(); foreach ($db->query("SELECT DISTINCT listing FROM claims WHERE status = 'ok'") as $c) $claimed[$c['listing']] = true;
    foreach ($db->query("SELECT listing, school, COUNT(*) AS n, MAX(made) AS newest FROM requests WHERE state = 'open' AND kind = 'pickup' GROUP BY listing, school") as $q) {
      $key = (string) $q['listing'];
      if (!isset($LISTINGS[$key])) continue;   // a listing no longer on the site
      if (!isset($rows[$key])) $rows[$key] = array('name' => $LISTINGS[$key][0], 'email' => $LISTINGS[$key][1], 'url' => $LISTINGS[$key][2], 'claimed' => isset($claimed[$key]), 'newest' => '', 'schools' => array());
      $n = (int) $q['n']; $sn = isset($SCHOOLS[$q['school']]) ? $SCHOOLS[$q['school']] : (string) $q['school'];
      $d = DateTime::createFromFormat('!Y-m-d', (string) $q['newest']);
      $rows[$key]['schools'][] = array('name' => $sn, 'n' => $n, 'newest' => $d ? $d->format('M j') : (string) $q['newest'], 'line' => $n . ($n === 1 ? ' family at ' . $sn . ' has asked' : ' families at ' . $sn . ' have asked') . ' whether you pick up there');
      if ((string) $q['newest'] > $rows[$key]['newest']) $rows[$key]['newest'] = (string) $q['newest'];
      $families += $n;
    }
  } catch (Exception $e) { $rows = array(); /* a database from before asks existed */ }
}
foreach ($rows as $key => $r) { usort($rows[$key]['schools'], function ($a, $b) { return $b['n'] <=> $a['n'] ?: strcmp($a['name'], $b['name']); }); if (!$r['claimed']) $unclaimed++; }
uasort($rows, function ($a, $b) { return strcmp($b['newest'], $a['newest']) ?: strcmp($a['name'], $b['name']); });
?>
<?php
// The side menu's groups (TEAM_GROUPS in build.mjs): each heading, and its pages as array(address, name).
function admin_groups() {
  return json_decode('[["",[["edit/home/","Admin home"]]],["To do",[["edit/needs/","Needs you"],["edit/claims/","Claims"],["edit/updates/","Updates to approve"],["edit/queue/","The queue"]]],["Listings",[["edit/listings/","Listings"],["edit/premium/","Premium listings"],["edit/requests/","Families asking"]]],["Words and emails",[["edit/","Edit the site’s wording"],["edit/emails/","The site’s emails"],["edit/sent/","Emails out"]]],["Numbers",[["edit/stats/","Site numbers"],["edit/stats/schools/","By school"]]],["Running the site",[["edit/autopilot/","What the autopilot merged"],["edit/closures/","School closings"],["edit/switches/","Switches"]]],["People",[["edit/people/","People"]]]]', true);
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
  if (isset($open['edit/listings/'])) { $n = $num("SELECT COUNT(DISTINCT listing) FROM claims WHERE status = 'ok' AND listing NOT IN ('p:test-listing-premium', 'p:test-listing-free')"); $put('edit/listings/', (string) $n, $n . ' of 427 claimed.', false); }
  // listings with premium on now (a row past its end, or unpaid for a week, no longer counts)
  if (isset($open['edit/premium/'])) { $n = $num('SELECT COUNT(*) FROM premium WHERE (ends = 0 OR ends > ' . time() . ') AND (unpaid = 0 OR unpaid > ' . (time() - 7 * 86400) . ')'); $put('edit/premium/', (string) $n, $n . ' ' . ($n === 1 ? 'listing has' : 'listings have') . ' premium on.', false); }
  // what managers sent that waits on Updates to approve: proposed changes, photos and logos, and words, lines and pins
  if (isset($open['edit/updates/'])) { $n = $num("SELECT (SELECT COUNT(*) FROM edits WHERE status = 'new') + (SELECT COUNT(*) FROM photos p JOIN claims c ON c.id = p.claim_id WHERE p.status = 'new' AND c.status = 'ok') + (SELECT COUNT(*) FROM extras e JOIN claims c ON c.id = e.claim_id WHERE e.status = 'new' AND c.status = 'ok')") + $num("SELECT COUNT(*) FROM events e JOIN claims c ON c.id = e.claim_id WHERE e.state IN ('sent', 'held') AND c.status = 'ok'"); $put('edit/updates/', $n ? (string) $n : '', $n ? $n . ' waiting.' : 'Nothing waiting.', true); }
  // asks for pickup at listings nobody has claimed
  if (isset($open['edit/requests/'])) {
    if (!true) $put('edit/requests/', '', 'Asks are switched off.', true);
    else { $n = $num("SELECT COUNT(*) FROM requests r WHERE r.state = 'open' AND NOT EXISTS (SELECT 1 FROM claims c WHERE c.listing = r.listing AND c.status = 'ok')"); $put('edit/requests/', $n ? (string) $n : '', $n ? $n . ' open ' . ($n === 1 ? 'ask' : 'asks') . ' at listings nobody has claimed.' : 'No ask waiting at an unclaimed listing.', true); }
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
<title>Staging: Families asking | Philly After School</title>
<meta name="description" content="Asks from families, by listing and school.">
<meta name="robots" content="noindex">
<link rel="icon" href="../../favicon.svg?v=88f8afa0" type="image/svg+xml">
<link rel="icon" href="../../favicon.png?v=58f67f81" type="image/png" sizes="48x48">
<meta name="color-scheme" content="only light">
<meta name="theme-color" content="#0A3566">
<link rel="preload" href="../../assets/fonts/atkinson-hyperlegible-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../../assets/site.css?v=7484d23d">
<link rel="stylesheet" href="../../assets/frame.css?v=00085c66">
<link rel="stylesheet" href="../../assets/admin.css?v=e6ac2851">
</head>
<body>
<div class="staging-bar" role="note" style="background:#F3C613;color:#0B2140;font-weight:700;font-size:15px;line-height:1.35;text-align:center;padding:8px 14px;border-bottom:3px solid #0B2140">Staging: not the real site. Emails, notifications and changes go to <a href="/outbox/" style="color:inherit;text-decoration:underline">the outbox</a>.</div>
<script>document.documentElement.className+=' js';document.documentElement.setAttribute('data-quiet','');try{if(localStorage.getItem('pas-in')==='1')document.documentElement.className+=' signed'}catch(e){}</script>
<a class="adm-skip" href="#adm-page">Skip to the page</a>
<header class="adm-top">
  <a class="adm-brand" href="../home/"><img src="../../favicon.svg?v=88f8afa0" alt="Philly After School" width="34" height="34"><span>Admin</span></a>
  <details class="adm-menu"><summary>Menu</summary><nav aria-label="Admin pages"><?php echo admin_side('edit/requests/', '../'); ?></nav></details>
  <nav class="adm-acct" aria-label="The site and your account"><a href="../../">View the site</a><a href="../../profile/">My Profile</a><a href="../?out=1">Sign out</a></nav>
</header>
<div class="adm-frame">
  <nav class="adm-side" aria-label="Admin pages"><?php echo admin_side('edit/requests/', '../'); ?></nav>
  <main class="adm-main" id="adm-page" tabindex="-1">
    <div class="adm-head">
    <h1>Families asking</h1>
    <p class="lede">Every listing families have asked for pickup from their school, by school, newest first. Counts only: nobody who asked is named here, and nothing on this page sends anything.</p>
    </div>
<?php if (edit_signed_in()) { $pasTeam = array(); foreach (edit_pages() as $pasP) $pasTeam[] = $pasP[0]; if ($pasTeam) echo '<script>try{localStorage.removeItem("pas-admin");localStorage.setItem("pas-team",' . json_encode(implode(',', $pasTeam)) . ')}catch(e){}</script>'; } ?>
<div class="prose stats">
<?php if (!$on) { ?>
  <div class="panel"><p>Asks are switched off: <code>"requests"</code> under <code>"groups"</code> in site.config.json doesn’t list <code>pickup</code>.</p></div>
<?php } elseif (!$rows) { ?>
  <div class="panel"><p>No family is waiting on an answer right now.</p></div>
<?php } else { ?>
  <p class="hint"><?php echo number_format($families); ?> open <?php echo $families === 1 ? 'ask' : 'asks'; ?> at <?php echo number_format(count($rows)); ?> <?php echo count($rows) === 1 ? 'listing' : 'listings'; ?>, <?php echo number_format($unclaimed); ?> of them nobody has claimed. A claimed listing’s managers see its asks on their own page and answer there.</p>
  <?php foreach ($rows as $key => $r) { ?>
  <section class="panel req-row">
    <h2><?php echo htmlspecialchars($r['name'], ENT_QUOTES, 'UTF-8'); ?> <span class="hint"><?php echo $r['claimed'] ? '(claimed)' : '(not claimed)'; ?></span></h2>
    <p class="hint"><?php if ($r['email'] !== '') { ?>Its website lists <a href="mailto:<?php echo htmlspecialchars($r['email'], ENT_QUOTES, 'UTF-8'); ?>"><?php echo htmlspecialchars($r['email'], ENT_QUOTES, 'UTF-8'); ?></a>. <?php } else { ?>Its website lists no email address. <?php } ?><a href="<?php echo htmlspecialchars($r['url'], ENT_QUOTES, 'UTF-8'); ?>">The listing</a></p>
    <ul class="req-schools">
    <?php foreach ($r['schools'] as $sc) { ?><li><b><?php echo htmlspecialchars($sc['name'], ENT_QUOTES, 'UTF-8'); ?></b>: <?php echo number_format($sc['n']); ?> <?php echo $sc['n'] === 1 ? 'family' : 'families'; ?>, newest <?php echo htmlspecialchars($sc['newest'], ENT_QUOTES, 'UTF-8'); ?><?php if (!$r['claimed']) { ?> <button type="button" class="btn" data-copy="<?php echo htmlspecialchars($sc['line'], ENT_QUOTES, 'UTF-8'); ?>">Copy for the outreach sheet</button><?php } ?></li><?php } ?>
    </ul>
  </section>
  <?php } ?>
  <p class="hint" data-copy-said aria-live="polite"></p>
<?php } ?>
  <p><a class="btn" href="../stats/">Site numbers</a> <a class="btn" href="../">Back to editing</a></p>
</div>
<script>
document.addEventListener('click', function (e) {
  var b = e.target.closest ? e.target.closest('[data-copy]') : null; if (!b) return;
  var said = document.querySelector('[data-copy-said]'), text = b.getAttribute('data-copy');
  var done = function (m) { if (said) said.textContent = m; };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done('Copied: ' + text); }, function () { done('Couldn’t copy here. The line is: ' + text); });
  else done('Couldn’t copy here. The line is: ' + text);
});
</script>
  </main>
</div>
<script src="../../assets/site.js?v=7c9dffdb" data-edit="{&quot;js&quot;:&quot;../../assets/edit.js?v=1646bb83&quot;,&quot;send&quot;:&quot;../../edit/send.php&quot;,&quot;home&quot;:&quot;../../edit/&quot;,&quot;contact&quot;:&quot;contact@phillyafterschool.org&quot;}" data-api="../../groups/api.php"></script>
</body>
</html>
