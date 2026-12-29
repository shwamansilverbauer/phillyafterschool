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



// The edit page, behind a sign-in. Generated by build.mjs; edit it there.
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

if (isset($_GET['out'])) {
  // The old shared-password cookie, if a browser still holds one: it opens nothing now, so clear it away.
  $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https');
  setcookie('pas_edit', '', array('expires' => time() - 3600, 'path' => '/edit/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Lax'));
  header('Location: ' . (edit_account() !== null ? '../account/#sign-out' : './'), true, 303);   // accounts sign out where every account does
  exit;
}
if (!edit_signed_in()) {
?>
<!doctype html>
<html lang="en" data-gate="1">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">

<title>Staging: Sign in | Philly After School</title>
<meta name="description" content="Sign in to edit the words on this site.">
<link rel="canonical" href="https://staging.phillyafterschool.org/edit/">
<meta name="robots" content="noindex">
<meta property="og:title" content="Sign in | Philly After School">
<meta property="og:description" content="Sign in to edit the words on this site.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://staging.phillyafterschool.org/edit/">
<meta property="og:site_name" content="Philly After School">
<meta property="og:image" content="https://staging.phillyafterschool.org/share.png?v=1a5458e0">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Philly After School: a row of Philadelphia rowhouses, a school and a yellow school bus">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="../favicon.svg?v=88f8afa0" type="image/svg+xml">
<link rel="icon" href="../favicon.png?v=58f67f81" type="image/png" sizes="48x48">
<link rel="apple-touch-icon" href="../apple-touch-icon.png?v=5456ed0b">
<link rel="manifest" href="../manifest.json">
<meta name="color-scheme" content="only light">
<meta name="theme-color" content="#0A3566">
<link rel="preload" href="../assets/fonts/atkinson-hyperlegible-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="../assets/fonts/luckiest-guy-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../assets/site.css?v=42f6d786">
</head>
<body>
<div class="staging-bar" role="note" style="background:#F3C613;color:#0B2140;font-weight:700;font-size:15px;line-height:1.35;text-align:center;padding:8px 14px;border-bottom:3px solid #0B2140">Staging: not the real site. Emails, notifications and changes go to <a href="/outbox/" style="color:inherit;text-decoration:underline">the outbox</a>.</div>
<script>document.documentElement.className+=' js';try{if(localStorage.getItem('pas-in')==='1'){document.documentElement.className+=' signed';if(localStorage.getItem('pas-role')==='parent')document.documentElement.className+=' parent'}}catch(e){}</script>
<div class="band topstrip when-out"><div class="topbar"><div class="in">
    <span class="top-claim"><span class="top-wide">Run a program or camp?</span><span class="top-narrow">Run a program?</span> <a href="../managers/">Claim your listing</a></span>
    <span class="top-login"><span class="top-wide">Already have an account?</span> <a href="../account/">Log in</a></span>
  </div></div></div>
<header class="band sitebar">
  <div class="in bar">
    <a class="brand" href="../"><img class="logo" src="../logo.png?v=05a08149" alt="Philly After School" width="773" height="240"></a>
    <button type="button" class="menu-btn" aria-expanded="false" aria-controls="site-nav"><span class="menu-bars" aria-hidden="true"></span>Menu</button>
    <nav class="nav" id="site-nav" aria-label="Site"><details class="menu" data-top="../all-programs/"><summary>Programs</summary><ul><li class="menu-all"><a href="../all-programs/">All Programs</a></li><li><a href="../programs/">After School</a></li><li><a href="../weekends/">Weekend Activities</a></li><li><a href="../day-camps/">Day Camps</a></li><li><a href="../summer-camps/">Summer Camps</a></li><li><a href="../sign-up-dates/">Sign-up Dates</a></li></ul></details><details class="menu" data-top="../schedules/"><summary>Schedule Builder</summary><ul><li class="menu-all"><a href="../schedules/">Build a Schedule</a></li><li><a href="../board/">After School</a></li><li><a href="../days-off/">Days Off</a></li><li><a href="../summer-schedule/">Summer</a></li><li><a href="../calendar/">My Calendar</a></li></ul></details><details class="menu when-out nav-feat" data-top="../features/"><summary>Account Features</summary><ul><li class="menu-all"><a href="../features/">All Account Features</a></li><li><a href="../features/calendar/">Calendar & Sharing</a></li><li><a href="../features/parent-portal/">Parent Portal</a></li><li><a href="../features/kids-playground/">Kids’ Playground</a></li></ul></details><a class="nav-sp" href="../sponsored/">Sponsored</a><a class="nav-app" href="#getapp" data-getapp>Get the app</a><a class="nav-more" href="../suggest/">Suggestion Box</a><a class="nav-more" href="../about/">About</a><a class="when-in nav-acct" href="../profile/">My Profile</a><a class="nav-cta when-out" href="../register/">Create a free account</a><a class="nav-cta when-in" href="../account/" data-news="2026-12-27" data-pm="1" data-lp="1">Parent Portal<span class="news-dot" hidden><span class="vh"> (something new)</span></span></a><a class="when-in nav-kc" href="../kids-playground/"><svg class="nav-kc-bulb" viewBox="0 0 24 30" width="20" height="25" aria-hidden="true" focusable="false"><path d="M8.5 20C8.5 17 3 15 3 10C3 5 7 1.5 12 1.5S21 5 21 10C21 15 15.5 17 15.5 20Z" fill="#F3C613" stroke="#0B2140" stroke-width="1.6"/><rect x="8.3" y="20" width="7.4" height="3" rx="1.5" fill="#E6F2FF" stroke="#0B2140" stroke-width="1.3"/><rect x="8.8" y="23" width="6.4" height="3" rx="1.5" fill="#96C9FF" stroke="#0B2140" stroke-width="1.3"/><circle cx="9.3" cy="9.5" r="1.4" fill="#0B2140"/><circle cx="14.7" cy="9.5" r="1.4" fill="#0B2140"/><path d="M9.3 12.6Q12 15.4 14.7 12.6" fill="none" stroke="#0B2140" stroke-width="1.4" stroke-linecap="round"/></svg><span class="vh">Kids’ </span>Playground</a></nav>
  </div>
</header>
<div class="band pagehead">
  <div class="in hero">
    <h1>Sign in to edit</h1>
    <p class="lede">This page is for the people who look after the site’s wording.</p>
  </div>
  
</div>
<main class="wrap">
<div class="signin">
  <div class="panel" id="edit-admin-way">
    <p>Sign in to your account on this site with a site admin’s address or an editor’s address, then come back to this page.</p>
    <p><a class="btn primary big" href="../account/">Sign in to your account</a></p>
    <p class="hint">Signed in already and still seeing this? That account isn’t an admin or an editor. A site admin can add you as an editor from this page.</p>
  </div>
</div>
</main>
<footer class="foot"><div class="in">
  <nav class="foot-cols" aria-label="Footer">
    <div class="foot-brand">
      <a class="brand" href="../"><img class="logo" src="../logo-text.png?v=1a5884ce" alt="Philly After School" width="479" height="184"></a>
      <p><span data-copy="2ded0fc514" data-was="After-school programs in Philadelphia, sorted by the school your child goes to.">After-school programs, day camps, &amp; summer camps in Philadelphia.</span></p>
      
      <p class="foot-app"><button type="button" class="btn foot-app-btn" data-getapp><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M7 1h10a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2zm0 3v14h10V4zm5 15.2a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z"/></svg><span data-copy="f353421634">Get the app</span></button></p>
      <p class="foot-social"><a href="https://www.instagram.com/phillyafterschool/" target="_blank" rel="noopener me"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r="1.1" fill="currentColor" stroke="none"/></svg><span data-copy="15099f0ac6">@phillyafterschool on Instagram</span></a></p>
    </div>
    <div>
      <h2><a href="../all-programs/"><span data-copy="ab14d0a7db">Programs</span></a></h2>
      <ul>
        <li><a href="../programs/"><span data-copy="28369b872d">After School</span></a></li>
        <li><a href="../weekends/"><span data-copy="132b22fd26">Weekend Activities</span></a></li>
        <li><a href="../day-camps/"><span data-copy="1800517f7a">Day Camps</span></a></li>
        <li><a href="../summer-camps/"><span data-copy="3b97ddc88a">Summer Camps</span></a></li>
        <li><a href="../sponsored/"><span data-copy="a0a85f4367">Sponsored</span></a></li>
        <li><a href="../sign-up-dates/"><span data-copy="46da0406dd">Sign-up Dates</span></a></li>
        
        <li><a href="../schools/"><span data-copy="808e60f599">By School</span></a></li>
        <li><a href="../neighborhoods/"><span data-copy="61da7e6243">By Neighborhood</span></a></li>
        <li><a href="../types/"><span data-copy="329298c36a">By Type</span></a></li>
        <li><a href="../by-day/"><span data-copy="1f0a4b0561">By Day of Week</span></a></li>
      </ul>
    </div>
    <div>
      <h2><a href="../schedules/"><span data-copy="fcfb82d732">Schedule Builder</span></a></h2>
      <ul>
        <li><a href="../board/"><span data-copy="28369b872d">After School</span></a></li>
        <li><a href="../days-off/"><span data-copy="da0e59aaf7">Days Off</span></a></li>
        <li><a href="../summer-schedule/"><span data-copy="7c92fc5cf6">Summer</span></a></li>
        <li><a href="../calendar/"><span data-copy="4b29c410c7">My Calendar</span></a></li>
        <li><a href="../alerts/"><span data-copy="8d786c59dd">Reminders by Email</span></a></li>
        <li><a href="../profile/"><span data-copy="9ba8d391c5">My Profile</span></a></li>
      </ul>
    </div>
    <div>
      <h2><a href="../features/"><span data-copy="74117762be">Account Features</span></a></h2>
      <ul>
        <li><a href="../features/calendar/"><span data-copy="9d4f049b4e">Calendar &amp; Sharing</span></a></li>
        <li><a href="../features/parent-portal/"><span data-copy="7ff0f3183b">Parent Portal</span></a></li>
        <li><a href="../features/kids-playground/"><span data-copy="9c2eae05db">Kids’ Playground</span></a></li>
        <li class="when-out"><a href="../register/"><span data-copy="65e5b31cc6">Create a free account</span></a></li>
      </ul>
    </div>
    <div>
      <h2><a href="../about/"><span data-copy="6b21fb791a">About</span></a></h2>
      <ul>
        <li><a href="../about/"><span data-copy="7a5ee4290b">The Story</span></a></li>
        <li><a href="../suggest/"><span data-copy="0d514ed933">Suggestion Box</span></a></li>
        <li><a href="../review/"><span data-copy="b0a4e87cbc">Write a Review</span></a></li>
        <li><a href="../managers/"><span data-copy="91fdb321c8">For Program Managers</span></a></li>
        <li><a href="../contact/"><span data-copy="b37456c453">Contact</span></a></li>
        <li><a href="../privacy/"><span data-copy="cf01481f62">Privacy</span></a></li>
        <li><a href="../terms/"><span data-copy="97738411d6">Terms of Use</span></a></li>
      </ul>
    </div>
  </nav>
  <div class="foot-fine">
    <img class="foot-bulb" src="../bulb-line.png?v=45ab668e" alt="" width="130" height="160">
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
<script src="../assets/site.js?v=cc55d163" data-edit="{&quot;js&quot;:&quot;../assets/edit.js?v=1646bb83&quot;,&quot;send&quot;:&quot;../edit/send.php&quot;,&quot;home&quot;:&quot;../edit/&quot;,&quot;contact&quot;:&quot;contact@phillyafterschool.org&quot;}" data-api="../groups/api.php"></script>

</body>
</html>
<?php
  exit;
}
if (!edit_can('wording')) { header('Location: home/', true, 303); exit; }   // on the team, without the wording: the admin home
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
  if (isset($open['edit/switches/'])) $put('edit/switches/', '17 of 17', '17 of 17 on.', false);
  // how many listings are claimed, of all of them (step A3), the hidden test ones left out of both
  if (isset($open['edit/listings/'])) { $n = $num("SELECT COUNT(DISTINCT listing) FROM claims WHERE status = 'ok' AND listing NOT IN ('p:test-listing-premium', 'p:test-listing-free')"); $put('edit/listings/', (string) $n, $n . ' of 443 claimed.', false); }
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
<title>Staging: Edit the copy | Philly After School</title>
<meta name="description" content="Edit the words on this site.">
<meta name="robots" content="noindex">
<link rel="icon" href="../favicon.svg?v=88f8afa0" type="image/svg+xml">
<link rel="icon" href="../favicon.png?v=58f67f81" type="image/png" sizes="48x48">
<meta name="color-scheme" content="only light">
<meta name="theme-color" content="#0A3566">
<link rel="preload" href="../assets/fonts/atkinson-hyperlegible-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../assets/site.css?v=42f6d786">
<link rel="stylesheet" href="../assets/frame.css?v=00085c66">
<link rel="stylesheet" href="../assets/admin.css?v=c1c27486">
</head>
<body>
<div class="staging-bar" role="note" style="background:#F3C613;color:#0B2140;font-weight:700;font-size:15px;line-height:1.35;text-align:center;padding:8px 14px;border-bottom:3px solid #0B2140">Staging: not the real site. Emails, notifications and changes go to <a href="/outbox/" style="color:inherit;text-decoration:underline">the outbox</a>.</div>
<script>document.documentElement.className+=' js';document.documentElement.setAttribute('data-quiet','');try{if(localStorage.getItem('pas-in')==='1')document.documentElement.className+=' signed'}catch(e){}</script>
<a class="adm-skip" href="#adm-page">Skip to the page</a>
<header class="adm-top">
  <a class="adm-brand" href="home/"><img src="../favicon.svg?v=88f8afa0" alt="Philly After School" width="34" height="34"><span>Admin</span></a>
  <details class="adm-menu"><summary>Menu</summary><nav aria-label="Admin pages"><?php echo admin_side('edit/', ''); ?></nav></details>
  <nav class="adm-acct" aria-label="The site and your account"><a href="../">View the site</a><a href="../profile/">My Profile</a><a href="?out=1">Sign out</a></nav>
</header>
<div class="adm-frame">
  <nav class="adm-side" aria-label="Admin pages"><?php echo admin_side('edit/', ''); ?></nav>
  <main class="adm-main" id="adm-page" tabindex="-1">
    <div class="adm-head">
    <h1>Edit the words on this site</h1>
    <p class="lede">Turn on editing, then click a sentence on any page and type. Nothing changes for visitors until you publish.</p>
    </div>
<?php if (edit_signed_in()) { $pasTeam = array(); foreach (edit_pages() as $pasP) $pasTeam[] = $pasP[0]; if ($pasTeam) echo '<script>try{localStorage.removeItem("pas-admin");localStorage.setItem("pas-team",' . json_encode(implode(',', $pasTeam)) . ')}catch(e){}</script>'; } ?>
<div class="prose" data-edit-page>
  <div class="panel">
    <h2 id="edit-state">Editing is off</h2>
    <p id="edit-state-text">Turn it on and a bar appears at the bottom of every page.</p>
    <div class="actions"><button type="button" class="btn primary big needs-js" id="edit-start">Start editing</button><button type="button" class="btn needs-js" id="edit-stop" hidden>Stop editing</button></div>
    <noscript><p>Editing needs JavaScript turned on.</p></noscript>
  </div>
  <?php if (edit_admin() !== '') { ?><p class="hint" id="edit-admin">You’re here through your account, <?php echo htmlspecialchars(edit_admin(), ENT_QUOTES, 'UTF-8'); ?>, which is a site admin. <a href="../account/#sign-out">Sign out of your account</a> to close these pages. Anyone who can read that address’s inbox can sign in as you, so keep 2-step verification on for it.</p><?php } elseif (edit_editor() !== null) { ?><p class="hint" id="edit-editor">You’re here through your account, <?php echo htmlspecialchars(edit_editor()['email'], ENT_QUOTES, 'UTF-8'); ?>, which is on the team as <?php echo htmlspecialchars(edit_editor()['name'], ENT_QUOTES, 'UTF-8'); ?>. <a href="../account/#sign-out">Sign out of your account</a> to close these pages.</p><?php } else { ?><p class="hint">You’re signed in on this device for 30 days. <a href="?out=1">Sign out</a></p><?php } ?>
  <h2>How it works</h2>
  <ol>
    <li>Click any text with a dotted outline and type. Text you’ve changed turns yellow. To take a sentence off the page, click it and choose “Remove this sentence” in the bar.</li>
    <li>Move between pages with the menu or the list below. Your edits are kept in this browser as you go, so stay on the same phone or computer until you’ve published them.</li>
    <li>Choose “Review and publish” in the bar at the bottom. You’ll see each change next to the original, can untick any to leave it out, and can undo any of them.</li>
    <li>“Show what’s changed” in the bar outlines in red every sentence that has been reworded from the site’s original wording, so you can edit around someone else’s changes. Click one and the bar says who reworded it, when, and what it said; “Put the original wording back” makes that a change of yours.</li>
    <li>“Leave a note” in the bar pins a note to the sentence you clicked, for one of the editors or for anyone. Sentences with a note are outlined in blue; click one to read it. A note is done when a change to that sentence is published, or with the Done button. “Send” emails an editor every note for them that hasn’t gone out yet.</li>
    <li>Publishing puts the ticked changes on the site within a few minutes. Every publish is kept as a version below, so a change can be taken back.</li>
  </ol>
  <section id="notes">
    <h2>Notes on the wording</h2>
    <p id="notes-msg" class="needs-js">Reading the notes…</p>
    <ol id="notes-list" class="notes-list"></ol>
    <div id="notes-send" class="actions"></div>
    <details id="notes-done" hidden><summary>Done in the last 30 days</summary><ol class="notes-list"></ol></details>
    <?php if (edit_owner()) { ?><div id="people-link">
      <h3>Who can edit</h3>
      <p>Everyone on the team, and what each person can do, is on <a href="people/">People</a>. Notes can be left for anyone there who can edit the wording.</p>
    </div><?php } ?>
  </section>
  <section id="pub">
    <h2>Published versions</h2>
    <p id="pub-msg" class="needs-js">Reading the published versions…</p>
    <ol id="pub-list" class="pub-list"></ol>
    <div id="pub-removed" hidden><h3>Sentences taken off the page</h3><ul></ul></div>
  </section>
  <h2>Pages</h2>
  <ul>
    <li><a href="../">Home</a></li>
    <li><a href="../schools/">Schools</a></li>
    <li><a href="../schools/request/">A school that isn’t covered yet</a></li>
    <li><a href="../nebinger/">Nebinger page</a></li>
    <li><a href="../meredith/">Meredith page</a></li>
    <li><a href="../coppin/">Coppin page</a></li>
    <li><a href="../vare-washington/">Vare-Washington page</a></li>
    <li><a href="../stanton/">Stanton page</a></li>
    <li><a href="../mccall/">McCall page</a></li>
    <li><a href="../kirkbride/">Kirkbride page</a></li>
    <li><a href="../southwark/">Southwark page</a></li>
    <li><a href="../columbus-charter/">Columbus Charter page</a></li>
    <li><a href="../marian-anderson/">Marian Anderson page</a></li>
    <li><a href="../lingelbach/">Lingelbach page</a></li>
    <li><a href="../houston/">Houston page</a></li>
    <li><a href="../childs/">Childs page</a></li>
    <li><a href="../bache-martin/">Bache-Martin page</a></li>
    <li><a href="../independence-charter/">Independence Charter page</a></li>
    <li><a href="../greenfield/">Greenfield page</a></li>
    <li><a href="../jenks/">J.S. Jenks page</a></li>
    <li><a href="../byers/">Russell Byers page</a></li>
    <li><a href="../cook-wissahickon/">Cook-Wissahickon page</a></li>
    <li><a href="../morris/">Robert Morris page</a></li>
    <li><a href="../henry/">C.W. Henry page</a></li>
    <li><a href="../mastery-thomas/">Mastery Thomas page</a></li>
    <li><a href="../emlen/">Emlen page</a></li>
    <li><a href="../wright/">Wright page</a></li>
    <li><a href="../jb-kelly/">J.B. Kelly page</a></li>
    <li><a href="../edmonds/">Edmonds page</a></li>
    <li><a href="../willard/">Willard page</a></li>
    <li><a href="../lea/">Lea page</a></li>
    <li><a href="../rhoads/">Rhoads page</a></li>
    <li><a href="../juniata-park/">Juniata Park page</a></li>
    <li><a href="../greenberg/">Greenberg page</a></li>
    <li><a href="../fell/">Fell page</a></li>
    <li><a href="../locke/">Locke page</a></li>
    <li><a href="../richmond/">Richmond page</a></li>
    <li><a href="../stephen-girard/">Stephen Girard page</a></li>
    <li><a href="../mifflin/">Mifflin page</a></li>
    <li><a href="../dunbar/">Dunbar page</a></li>
    <li><a href="../cayuga/">Cayuga page</a></li>
    <li><a href="../bayard-taylor/">Bayard Taylor page</a></li>
    <li><a href="../moffet/">Moffet page</a></li>
    <li><a href="../anne-frank/">Anne Frank page</a></li>
    <li><a href="../kelley/">Kelley page</a></li>
    <li><a href="../penn-alexander/">Penn Alexander page</a></li>
    <li><a href="../gideon/">Gideon page</a></li>
    <li><a href="../blaine/">Blaine page</a></li>
    <li><a href="../hopkinson/">Hopkinson page</a></li>
    <li><a href="../steel/">Steel page</a></li>
    <li><a href="../ad-prima/">Ad Prima page</a></li>
    <li><a href="../conwell/">Conwell page</a></li>
    <li><a href="../mya/">MYA page</a></li>
    <li><a href="../martha-washington/">Martha Washington page</a></li>
    <li><a href="../adaire/">Adaire page</a></li>
    <li><a href="../community-academy/">Community Academy page</a></li>
    <li><a href="../mastery-prep/">Mastery Prep page</a></li>
    <li><a href="../gamp/">GAMP page</a></li>
    <li><a href="../esperanza-elementary/">Esperanza Elementary page</a></li>
    <li><a href="../hackett/">Hackett page</a></li>
    <li><a href="../mastery-cleveland/">Mastery Cleveland page</a></li>
    <li><a href="../mcdaniel/">McDaniel page</a></li>
    <li><a href="../blankenburg/">Blankenburg page</a></li>
    <li><a href="../gla-southwest/">GLA Southwest page</a></li>
    <li><a href="../hamilton/">Hamilton page</a></li>
    <li><a href="../mastery-harrity/">Mastery Harrity page</a></li>
    <li><a href="../ethel-allen/">Ethel Allen page</a></li>
    <li><a href="../mastery-wister/">Mastery Wister page</a></li>
    <li><a href="../heston/">Heston page</a></li>
    <li><a href="../mcmichael/">McMichael page</a></li>
    <li><a href="../northwood/">Northwood page</a></li>
    <li><a href="../comegys/">Comegys page</a></li>
    <li><a href="../mastery-clymer/">Mastery Clymer page</a></li>
    <li><a href="../olney/">Olney Elementary page</a></li>
    <li><a href="../catharine/">Catharine page</a></li>
    <li><a href="../mcclure/">McClure page</a></li>
    <li><a href="../belmont-academy/">Belmont Academy page</a></li>
    <li><a href="../belmont-charter/">Belmont Charter page</a></li>
    <li><a href="../bluford/">Bluford page</a></li>
    <li><a href="../bryant/">Bryant page</a></li>
    <li><a href="../add-b-anderson/">Add B. Anderson page</a></li>
    <li><a href="../rhodes/">Rhodes page</a></li>
    <li><a href="../duckrey/">Duckrey page</a></li>
    <li><a href="../potter-thomas/">Potter-Thomas page</a></li>
    <li><a href="../mastery-mann/">Mastery Mann page</a></li>
    <li><a href="../mastery-smedley/">Mastery Smedley page</a></li>
    <li><a href="../dobson/">Dobson page</a></li>
    <li><a href="../shawmont/">Shawmont page</a></li>
    <li><a href="../fitzpatrick/">Fitzpatrick page</a></li>
    <li><a href="../dick/">William Dick page</a></li>
    <li><a href="../as-jenks/">A.S. Jenks page</a></li>
    <li><a href="../bregy/">Bregy page</a></li>
    <li><a href="../peirce/">Peirce page</a></li>
    <li><a href="../welsh/">Welsh page</a></li>
    <li><a href="../oec/">OEC page</a></li>
    <li><a href="../pennell/">Pennell page</a></li>
    <li><a href="../prince-hall/">Prince Hall page</a></li>
    <li><a href="../lamberton/">Lamberton page</a></li>
    <li><a href="../ellwood/">Ellwood page</a></li>
    <li><a href="../hartranft/">Hartranft page</a></li>
    <li><a href="../barry/">Barry page</a></li>
    <li><a href="../sheppard/">Sheppard page</a></li>
    <li><a href="../ludlow/">Ludlow page</a></li>
    <li><a href="../green-woods/">Green Woods page</a></li>
    <li><a href="../morton/">Morton page</a></li>
    <li><a href="../new-foundations/">New Foundations page</a></li>
    <li><a href="../ben-franklin/">Ben Franklin page</a></li>
    <li><a href="../carnell/">Carnell page</a></li>
    <li><a href="../sullivan/">Sullivan page</a></li>
    <li><a href="../farrell/">Farrell page</a></li>
    <li><a href="../forrest/">Forrest page</a></li>
    <li><a href="../webster/">Webster page</a></li>
    <li><a href="../key/">Key page</a></li>
    <li><a href="../hostos/">Hostos page</a></li>
    <li><a href="../gompers/">Gompers page</a></li>
    <li><a href="../tacony/">Tacony Academy page</a></li>
    <li><a href="../mayfair/">Mayfair page</a></li>
    <li><a href="../solis-cohen/">Solis-Cohen page</a></li>
    <li><a href="../penrose/">Penrose page</a></li>
    <li><a href="../jh-brown/">J.H. Brown page</a></li>
    <li><a href="../cooke/">Cooke page</a></li>
    <li><a href="../tilden/">Tilden page</a></li>
    <li><a href="../ad-prima-overbrook/">Ad Prima Overbrook page</a></li>
    <li><a href="../wissahickon-charter-awbury/">Wissahickon Charter (Awbury) page</a></li>
    <li><a href="../powel/">Powel page</a></li>
    <li><a href="../wissahickon-charter-fernhill/">Wissahickon Charter (Fernhill) page</a></li>
    <li><a href="../pollock/">Pollock page</a></li>
    <li><a href="../types/">Program types</a></li>
    <li><a href="../types/aftercare/">A type page (Aftercare)</a></li>
    <li><a href="../by-day/">By day of the week</a></li>
    <li><a href="../all-programs/">All programs, by kind</a></li>
    <li><a href="../programs/">After-school programs, A to Z</a></li>
    <li><a href="../neighborhoods/">Neighborhoods</a></li>
    <li><a href="../neighborhoods/west-philadelphia/">A neighborhood page (West Philadelphia)</a></li>
    <li><a href="../programs/imagine-that-philly/">A program page (Imagine That Philly)</a></li>
    <li><a href="../board/">Build your week</a></li>
    <li><a href="../suggest/">Suggest a program</a></li>
    <li><a href="../suggest/thanks/">Thank-you page after a suggestion</a></li>
    <li><a href="../ideas/">Request a feature</a></li>
    <li><a href="../ideas/thanks/">Thank-you page after an idea</a></li>
    <li><a href="../review/">Write a review</a></li>
    <li><a href="../review/thanks/">Thank-you page after a review</a></li>
    <li><a href="../about/">About</a></li>
    <li><a href="../privacy/">Privacy</a></li>
    <li><a href="../support/">Help the site keep going</a></li>
    <li><a href="../premium/">Premium listings</a></li>
    <li><a href="../404.html">Page not found</a></li>
  </ul>
  <h2>Emails</h2>
  <p><a href="../edit/emails/">The site’s own emails</a>: sign-in codes, invitations, the notes to program managers. Each is shown once with made-up names, and its sentences edit like a page’s.</p>
  <h2>Listings</h2>
  <p><a href="../edit/queue/">The weekly run’s queue</a>: suggestions, updates and proposed changes that need a program’s website read, sent as a batch to the scheduled research run, which answers with a pull request.</p>
  <h2>What can’t be edited here</h2>
  <ul>
    <li>Program details: names, descriptions, hours and costs come from the listings data. Send fixes for those through <a href="../suggest/">the suggestion form</a>.</li>
    <li>Menu labels, text that changes as you click (filter counts, the roster), the grey example text inside boxes, and the choices inside drop-downs.</li>
    <li>Words in curly braces, like {school}, are filled in for each page. Leave them in the sentence.</li>
  </ul>
</div>
  </main>
</div>
<script src="../assets/site.js?v=cc55d163" data-edit="{&quot;js&quot;:&quot;../assets/edit.js?v=1646bb83&quot;,&quot;send&quot;:&quot;../edit/send.php&quot;,&quot;home&quot;:&quot;../edit/&quot;,&quot;contact&quot;:&quot;contact@phillyafterschool.org&quot;}" data-api="../groups/api.php"></script>
</body>
</html>
