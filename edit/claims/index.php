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



// The owner’s review page for listing claims. Generated by build.mjs (editClaimsPhp); edit it there.
// /edit/claims/, /edit/premium/ and /edit/updates/ are the same code, each showing its own part.
// ----- sending mail on a staging copy (step S1; docs/staging.md): every email goes to the outbox, and nothing is sent.
// Generated by build.mjs in place of the Postmark and host mailers. pas_postmark() answers "sent", so no page ever falls
// back to the host's own mail. -----
function pas_mail_via() { return 'outbox'; }
function pas_mail_note($how, $result) { }
function pas_mail_state() { return array('via' => 'outbox', 'last' => ''); }
function pas_mail_week() { return 0; }
function pas_mail_kind($kind) { return is_string($kind) && preg_match('/^[a-z][a-z-]{1,23}$/', $kind) ? $kind : ''; }
function pas_postmark($fromName, $from, $to, $subject, $text, $html = '', $replyTo = '', $kind = '') {
  pas_outbox_add('email', (string) $to, (string) $subject, (string) $text, (string) $html, array('from' => trim((string) $fromName) . ' <' . $from . '>', 'replyTo' => (string) $replyTo, 'kind' => pas_mail_kind($kind)));
  return 1;
}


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

// Opens with Listings, to read: which listings are claimed, since when, premium or not, and what waits, with no buttons
// and nobody named. Deciding, and who sent each thing, need Decide (step A1).
edit_open(array('listings'));
$decide = edit_can('decide');
// Pushing a manager's update live is a commit to main: Publish (until step A5, only an owner has it).
$push = edit_can('publish');
$REPO = "shwamansilverbauer/phillyafterschool";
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


// ----- Pushing a program manager's update live, from /edit/updates/ (Updates to approve) -----
// A manager's "Send an update" is free text. On the claims page, someone with Publish sees the listing's fields as main
// has them, changes what the update asks for, and pushes it: one commit to data/programs.json on main through the GitHub
// key, as the switches page does, so the site builds, tests and publishes it in about ten minutes. The change carries a
// "told" entry ("from the program itself"), so no run puts the website's older words back. Only the fields below can be
// changed here, each checked the way the build checks it, so a push can't leave main unable to build. Programs only
// (a camp's update is applied from its reading, below). build.mjs pastes this file into the claims page after gh.php
// and src/server/readback.php.

const CP_DAYS = array('mon', 'tue', 'wed', 'thu', 'fri');
const CP_WDAYS = array('sat', 'sun');
const CP_KINDS = array('open', 'early', 'aid', 'last');
const CP_HOW = 'proposed from its claim, pushed live from the claims page';
// The fields this page can change, with the words the page and the told entry use for them.
const CP_LABELS = array('hours' => 'Hours', 'pickupBy' => 'Pick up by', 'cost' => 'Cost', 'days' => 'Days',
  'register.url' => 'Sign-up link', 'register.nextTerm' => 'Next term', 'register.dates' => 'Sign-up dates',
  'weekend.days' => 'Weekend days', 'weekend.times' => 'Weekend times', 'weekend.summary' => 'Weekend classes',
  'weekend.term' => 'Weekend term', 'weekend.cost' => 'Weekend cost');
// The longest each one may be, the same when the page reads the listing and when the form comes back, so a field nobody
// touched never counts as changed.
const CP_MAX = array('hours' => 600, 'pickupBy' => 120, 'cost' => 600, 'register.url' => 500, 'register.nextTerm' => 800, 'label' => 300,
  'time' => 120, 'weekend.summary' => 800, 'weekend.term' => 800, 'weekend.cost' => 600);

// JSON as the repository keeps it: two spaces, unescaped (JSON.stringify(v, null, 2)), as repo_json() in the API.
function cp_json($v) {
  $o = json_encode($v, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_LINE_TERMINATORS);
  return preg_replace_callback('/^( +)/m', function ($m) { return str_repeat(' ', intdiv(strlen($m[1]), 2)); }, (string) $o) . "\n";
}
function cp_today() { return (new DateTime('now', new DateTimeZone('America/New_York')))->format('Y-m-d'); }
// data/programs.json as main has it: array(records as objects, sha), or null when GitHub can't be read. Read once a request.
function cp_programs() {
  static $got = false, $out = null;
  if ($got) return $out;
  $got = true;
  $f = gh_file('data/programs.json', 'main');
  if ($f === null || $f[0] === '') return null;
  $all = json_decode($f[0]);
  if (!is_array($all)) return null;
  $out = array($all, $f[1]);
  return $out;
}
function cp_find($all, $id) {
  foreach ($all as $p) if (is_object($p) && isset($p->id) && $p->id === $id) return $p;
  return null;
}
// One line of plain text: control characters and runs of spaces become one space, cut to a length.
function cp_text($v, $max) {
  $v = is_string($v) ? $v : '';
  $v = trim((string) preg_replace('/[\x00-\x1F\x7F\s]+/u', ' ', $v));
  return mb_substr($v, 0, $max);
}
function cp_pick($v, $allowed) {
  $v = is_array($v) ? $v : array();
  return array_values(array_filter($allowed, function ($d) use ($v) { return in_array($d, $v, true); }));
}
// What the form shows for a program: its fields as main has them, as plain values.
function cp_view($p) {
  $r = isset($p->register) && is_object($p->register) ? $p->register : new stdClass();
  $dates = array();
  foreach (isset($r->dates) && is_array($r->dates) ? $r->dates : array() as $d) {
    if (!is_object($d)) continue;
    $dates[] = array('date' => isset($d->date) ? (string) $d->date : '', 'kind' => isset($d->kind) && in_array($d->kind, CP_KINDS, true) ? $d->kind : 'open', 'label' => cp_text(isset($d->label) ? $d->label : '', CP_MAX['label']));
  }
  $v = array(
    'hours' => cp_text(isset($p->hours) ? $p->hours : '', CP_MAX['hours']),
    'pickupBy' => cp_text(isset($p->pickupBy) ? $p->pickupBy : '', CP_MAX['pickupBy']),
    'cost' => cp_text(isset($p->cost) ? $p->cost : '', CP_MAX['cost']),
    'days' => cp_pick(isset($p->days) ? $p->days : array(), CP_DAYS),
    'register.url' => cp_text(isset($r->url) ? $r->url : '', CP_MAX['register.url']),
    'register.nextTerm' => cp_text(isset($r->nextTerm) ? $r->nextTerm : '', CP_MAX['register.nextTerm']),
    'register.dates' => $dates,
    'how' => isset($r->how) ? (string) $r->how : '',
    'weekend' => isset($p->weekend) && is_object($p->weekend));
  if ($v['weekend']) {
    $w = $p->weekend;
    $t = isset($w->times) && is_object($w->times) ? $w->times : new stdClass();
    $v['weekend.days'] = cp_pick(isset($w->days) ? $w->days : array(), CP_WDAYS);
    $v['weekend.times'] = array('sat' => cp_text(isset($t->sat) ? $t->sat : '', CP_MAX['time']), 'sun' => cp_text(isset($t->sun) ? $t->sun : '', CP_MAX['time']));
    foreach (array('summary', 'term', 'cost') as $f) $v['weekend.' . $f] = cp_text(isset($w->$f) ? $w->$f : '', CP_MAX['weekend.' . $f]);
  }
  return $v;
}
// The same shape from the form. Gives array(values, what's wrong or '').
function cp_from_post($f, $weekend) {
  $f = is_array($f) ? $f : array();
  $s = function ($k, $max) use ($f) { return cp_text(isset($f[$k]) ? $f[$k] : '', CP_MAX[$max]); };
  $v = array('hours' => $s('hours', 'hours'), 'pickupBy' => $s('pickupBy', 'pickupBy'), 'cost' => $s('cost', 'cost'), 'days' => cp_pick(isset($f['days']) ? $f['days'] : array(), CP_DAYS),
    'register.url' => $s('url', 'register.url'), 'register.nextTerm' => $s('next', 'register.nextTerm'), 'register.dates' => array(), 'weekend' => $weekend);
  foreach (isset($f['dates']) && is_array($f['dates']) ? array_slice($f['dates'], 0, 12) : array() as $d) {
    if (!is_array($d)) continue;
    $date = cp_text(isset($d['date']) ? $d['date'] : '', 10); $label = cp_text(isset($d['label']) ? $d['label'] : '', CP_MAX['label']);
    $kind = isset($d['kind']) && in_array($d['kind'], CP_KINDS, true) ? $d['kind'] : 'open';
    if ($date === '' && $label === '') continue;   // an empty row
    if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $date, $m) || !checkdate((int) $m[2], (int) $m[3], (int) $m[1])) return array(null, 'Each sign-up date needs a day. “' . ($label !== '' ? $label : $date) . '” doesn’t have one the site can read.');
    if ($label === '') return array(null, 'Each sign-up date needs a few words saying what happens that day (the one on ' . $date . ' has none).');
    $v['register.dates'][] = array('date' => $date, 'kind' => $kind, 'label' => $label);
  }
  if ($weekend) {
    $v['weekend.days'] = cp_pick(isset($f['wdays']) ? $f['wdays'] : array(), CP_WDAYS);
    $v['weekend.times'] = array('sat' => $s('wsat', 'time'), 'sun' => $s('wsun', 'time'));
    $v['weekend.summary'] = $s('wsummary', 'weekend.summary'); $v['weekend.term'] = $s('wterm', 'weekend.term'); $v['weekend.cost'] = $s('wcost', 'weekend.cost');
  }
  if ($v['hours'] === '') return array(null, 'Hours can’t be empty: every listing shows them.');
  if ($v['cost'] === '') return array(null, 'Cost can’t be empty: every listing shows it.');
  if ($v['register.url'] !== '' && !preg_match('~^https://[^\s<>"]+$~', $v['register.url'])) return array(null, 'The sign-up link has to start with https://.');
  if ($weekend) {
    if (!$v['weekend.days']) return array(null, 'Tick Saturday, Sunday or both for the weekend classes.');
    if ($v['weekend.summary'] === '') return array(null, 'The weekend classes need their one-line summary.');
    foreach (CP_WDAYS as $d) if ($v['weekend.times'][$d] !== '' && !in_array($d, $v['weekend.days'], true)) return array(null, 'There’s a time for ' . ($d === 'sat' ? 'Saturday' : 'Sunday') . ', but it isn’t ticked as a weekend day.');
  }
  return array($v, '');
}
// The fields that differ between two views, by the names in CP_LABELS.
function cp_changed($a, $b) {
  $out = array();
  foreach (array_keys(CP_LABELS) as $k) {
    if (!array_key_exists($k, $a) || !array_key_exists($k, $b)) continue;
    if (json_encode($a[$k]) !== json_encode($b[$k])) $out[] = $k;
  }
  return $out;
}
// A value as the page and the told entry say it.
function cp_say($k, $v) {
  $dn = array('mon' => 'Mon', 'tue' => 'Tue', 'wed' => 'Wed', 'thu' => 'Thu', 'fri' => 'Fri', 'sat' => 'Sat', 'sun' => 'Sun');
  if ($k === 'days' || $k === 'weekend.days') return $v ? implode(', ', array_map(function ($d) use ($dn) { return $dn[$d]; }, $v)) : '(none)';
  if ($k === 'weekend.times') { $o = array(); foreach ($v as $d => $t) if ($t !== '') $o[] = $dn[$d] . ' ' . $t; return $o ? implode('; ', $o) : '(none)'; }
  if ($k === 'register.dates') return $v ? implode('; ', array_map(function ($d) { return $d['date'] . ' (' . $d['kind'] . ') ' . $d['label']; }, $v)) : '(none)';
  return $v === '' ? '(none)' : (string) $v;
}
// Writes the changed fields into the program record. $was is what the form showed, $now what was sent; a field main has
// changed since the form was drawn is a conflict, and nothing is written. Gives array(records, what's wrong or ''):
// each record is array(field, old, new) in the page's words.
function cp_apply($p, $was, $now, $today) {
  $cur = cp_view($p);
  $keys = cp_changed($was, $now);
  if (!$keys) return array(array(), 'Nothing in the form is different from the listing, so there was nothing to push.');
  foreach ($keys as $k) if (!array_key_exists($k, $cur) || json_encode($cur[$k]) !== json_encode($was[$k])) return array(array(), 'The listing’s ' . strtolower(CP_LABELS[$k]) . ' changed on the site since this page opened (a run or another update). Reload the page and push again.');
  if (in_array('register.url', $keys, true) && $now['register.url'] === '' && $cur['how'] === 'online') return array(array(), 'This listing signs up online, so it needs a sign-up link.');
  $today = (string) $today;
  foreach ($now['register.dates'] as $d) {
    $known = false;
    foreach ($was['register.dates'] as $o) if ($o['date'] === $d['date']) { $known = true; break; }
    if (!$known && $d['date'] < $today) return array(array(), 'The sign-up date ' . $d['date'] . ' has already passed. Sign-up dates are emailed to families, so only upcoming ones go on.');
  }
  $recs = array();
  foreach ($keys as $k) $recs[] = array($k, cp_say($k, $was[$k]), cp_say($k, $now[$k]));
  $set = function ($o, $f, $v) { if ($v === '' || $v === array()) unset($o->$f); else $o->$f = $v; };
  foreach (array('hours', 'pickupBy', 'cost') as $k) if (in_array($k, $keys, true)) $set($p, $k, $now[$k]);
  if (in_array('days', $keys, true)) $set($p, 'days', $now['days']);
  if (!isset($p->register) || !is_object($p->register)) $p->register = new stdClass();
  if (in_array('register.url', $keys, true)) $set($p->register, 'url', $now['register.url']);
  if (in_array('register.nextTerm', $keys, true)) $set($p->register, 'nextTerm', $now['register.nextTerm']);
  if (in_array('register.dates', $keys, true)) {
    // a date that was there and is unchanged keeps its own entry (and its "posted" day)
    $old = isset($p->register->dates) && is_array($p->register->dates) ? $p->register->dates : array();
    $out = array();
    foreach ($now['register.dates'] as $d) {
      $keep = null;
      foreach ($old as $o) if (is_object($o) && isset($o->date, $o->label) && $o->date === $d['date'] && $o->label === $d['label'] && (isset($o->kind) ? $o->kind : 'open') === $d['kind']) { $keep = $o; break; }
      $out[] = $keep ? $keep : (object) array('date' => $d['date'], 'label' => $d['label'], 'kind' => $d['kind']);
    }
    usort($out, function ($a, $b) { return strcmp($a->date, $b->date); });
    $set($p->register, 'dates', $out);
  }
  if ($now['weekend'] && isset($p->weekend) && is_object($p->weekend)) {
    $w = $p->weekend;
    if (in_array('weekend.days', $keys, true)) $w->days = $now['weekend.days'];
    foreach (array('summary', 'term', 'cost') as $f) if (in_array('weekend.' . $f, $keys, true)) $set($w, $f, $now['weekend.' . $f]);
    if (in_array('weekend.times', $keys, true) || in_array('weekend.days', $keys, true)) {
      $t = array();
      foreach ($w->days as $d) if ($now['weekend.times'][$d] !== '') $t[$d] = $now['weekend.times'][$d];
      if ($t) $w->times = (object) $t; else unset($w->times);
    }
  }
  // What the update now gives is posted, so it leaves "notPosted", as the listing tools do.
  if (isset($p->notPosted) && is_array($p->notPosted)) {
    $drop = array();
    foreach (array('hours' => 'hours', 'cost' => 'cost', 'days' => 'days') as $k => $w) if (in_array($k, $keys, true) && $now[$k] !== '' && $now[$k] !== array()) $drop[] = $w;
    $left = array_values(array_diff($p->notPosted, $drop));
    if ($left) $p->notPosted = $left; else unset($p->notPosted);
  }
  $says = implode(' ', array_map(function ($r) { return CP_LABELS[$r[0]] . ': ' . rtrim($r[2], '.') . '.'; }, $recs));
  $told = isset($p->told) && is_array($p->told) ? $p->told : array();
  $told[] = (object) array('on' => $today, 'by' => 'program manager', 'how' => CP_HOW, 'fields' => $keys, 'says' => mb_substr($says, 0, 1200));
  $p->told = $told;
  return array($recs, '');
}
// ----- what the page shows -----
function cp_h($v) { return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8'); }
// A listing's name, linking to its page on Listings (step A3) when the page gives the address.
function cp_link($name, $href) { return $href === '' ? cp_h($name) : '<a href="' . cp_h($href) . '">' . cp_h($name) . '</a>'; }
const CP_KIND_WORDS = array('open' => 'Sign-ups open', 'early' => 'A lower price ends', 'aid' => 'Aid applications due', 'last' => 'Last day to enroll');
// The form under a waiting update: the listing's fields as main has them, to change and push.
function cp_form_html($id, $v, $csrf) {
  $id = (int) $id; $u = 'cp' . $id . '-';
  $box = function ($name, $label, $value, $max, $req = false, $long = false) use ($u) {
    $fid = $u . preg_replace('/[^a-z]/', '', $name);
    $field = $long ? '<textarea id="' . $fid . '" name="f[' . $name . ']" rows="3" maxlength="' . $max . '"' . ($req ? ' required' : '') . '>' . cp_h($value) . '</textarea>'
      : '<input id="' . $fid . '" type="text" name="f[' . $name . ']" value="' . cp_h($value) . '" maxlength="' . $max . '"' . ($req ? ' required' : '') . '>';
    return '<label for="' . $fid . '">' . cp_h($label) . '</label>' . $field;
  };
  $ticks = function ($name, $legend, $all, $on) {
    $dn = array('mon' => 'Mon', 'tue' => 'Tue', 'wed' => 'Wed', 'thu' => 'Thu', 'fri' => 'Fri', 'sat' => 'Sat', 'sun' => 'Sun');
    $o = '<fieldset class="push-ticks"><legend>' . cp_h($legend) . '</legend>';
    foreach ($all as $d) $o .= '<label class="tick"><input type="checkbox" name="f[' . $name . '][]" value="' . $d . '"' . (in_array($d, $on, true) ? ' checked' : '') . '> ' . $dn[$d] . '</label>';
    return $o . '</fieldset>';
  };
  $o = '<form method="post" action="./" class="g-form push-form" data-push="' . $id . '">'
    . '<input type="hidden" name="csrf" value="' . cp_h($csrf) . '"><input type="hidden" name="id" value="' . $id . '">'
    . '<input type="hidden" name="was" value="' . cp_h(json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)) . '">'
    . '<p class="hint">The listing as it is on the site now. Change what the update asks for, and leave the rest.</p>'
    . $box('hours', 'Hours', $v['hours'], CP_MAX['hours'], true)
    . $box('pickupBy', 'Pick up by', $v['pickupBy'], CP_MAX['pickupBy'])
    . $box('cost', 'Cost', $v['cost'], CP_MAX['cost'], true)
    . $ticks('days', 'Weekdays it runs', CP_DAYS, $v['days']);
  if (!empty($v['weekend'])) {
    $o .= $ticks('wdays', 'Weekend days', CP_WDAYS, $v['weekend.days'])
      . $box('wsat', 'Saturday times', $v['weekend.times']['sat'], CP_MAX['time'])
      . $box('wsun', 'Sunday times', $v['weekend.times']['sun'], CP_MAX['time'])
      . $box('wsummary', 'Weekend classes, in one line', $v['weekend.summary'], CP_MAX['weekend.summary'], true, true)
      . $box('wterm', 'Weekend term (each session, with its dates)', $v['weekend.term'], CP_MAX['weekend.term'], false, true)
      . $box('wcost', 'Weekend cost', $v['weekend.cost'], CP_MAX['weekend.cost']);
  }
  $o .= $box('url', 'Sign-up link', $v['register.url'], CP_MAX['register.url'])
    . $box('next', 'Next term (when sign-ups open)', $v['register.nextTerm'], CP_MAX['register.nextTerm'], false, true);
  $o .= '<fieldset class="push-dates"><legend>Sign-up dates</legend><p class="hint">Families following the listing are emailed about each one: the morning after it goes on, the day before and the morning of. Empty a row to take a date off.</p>';
  $rows = $v['register.dates'];
  $rows[] = array('date' => '', 'kind' => 'open', 'label' => ''); $rows[] = array('date' => '', 'kind' => 'open', 'label' => '');
  foreach ($rows as $i => $d) {
    $o .= '<div class="push-date"><input type="date" name="f[dates][' . $i . '][date]" value="' . cp_h($d['date']) . '" aria-label="Day">'
      . '<select name="f[dates][' . $i . '][kind]" aria-label="What kind of date">';
    foreach (CP_KIND_WORDS as $k => $w) $o .= '<option value="' . $k . '"' . ($d['kind'] === $k ? ' selected' : '') . '>' . cp_h($w) . '</option>';
    $o .= '</select><input type="text" name="f[dates][' . $i . '][label]" value="' . cp_h($d['label']) . '" maxlength="' . CP_MAX['label'] . '" placeholder="What happens that day" aria-label="What happens that day"></div>';
  }
  return $o . '</fieldset><div class="actions"><button class="btn primary" type="submit" name="do" value="edit_push">Push it live</button></div></form>';
}
// One settled update: what it was, how it ended, and for one pushed or applied from here, each field before and after.
// $state is its line in the words the page uses (rb_state_line), and $r its reading, if the queue run made one.
function cp_handled_html($x, $name, $day, $decide, $state = '', $r = null, $href = '') {
  $pd = isset($x['pushed']) && $x['pushed'] !== '' ? json_decode($x['pushed'], true) : null;
  $how = $state !== '' ? $state : ($x['status'] === 'declined' ? 'Declined' : (is_array($pd) ? 'Pushed live from here' : 'Done (marked here, or settled by the queue run)'));
  $o = '<details class="panel handled" data-edit="' . (int) $x['id'] . '"><summary><b>' . cp_link($name, $href) . '</b> · ' . cp_h($how) . ' · ' . cp_h($day) . '</summary>';
  if ($decide && $r && !is_array($pd)) $o .= cp_reading_table($r);
  if ($decide) {
    $o .= '<p class="hint">From ' . cp_h($x['first'] . ' ' . $x['last']) . ' &lt;' . cp_h($x['email']) . '&gt;</p>'
      . '<pre class="edit-ask">' . cp_h($x['body']) . ($x['link'] !== '' ? "\n\nLink: " . cp_h($x['link']) : '') . '</pre>';
  }
  if (is_array($pd) && !empty($pd['fields'])) {
    $o .= '<div class="stat-scroll"><table class="stat-table wrap"><thead><tr><th scope="col">Field</th><th scope="col">Before</th><th scope="col">After</th></tr></thead><tbody>';
    foreach ($pd['fields'] as $f) $o .= '<tr><th scope="row">' . cp_h(array_key_exists($f[0], CP_LABELS) ? CP_LABELS[$f[0]] : rb_label($f[0])) . '</th><td>' . cp_h($f[1]) . '</td><td>' . cp_h($f[2]) . '</td></tr>';
    $o .= '</tbody></table></div>' . (isset($pd['commit']) ? '<p class="hint">Commit ' . cp_h($pd['commit']) . ' on main.</p>' : '');
  }
  return $o . '</details>';
}

// ----- Step M1: a manager's update the queue run read into fields (a "reading"), applied from here -----
// The shared half (what a reading may set, how it is written, its words) is src/server/readback.php, pasted in before
// this file. Apply writes the reading into the listing on main as one commit, like Push it live, with a told entry
// ("from its update, applied on Updates to approve"); Edit then apply changes a value first. Programs and camps alike.
// The manager hears "Your update is live" from the hourly job once the site has had time to publish (cp_tell_later).

// The listing's data file as main has it: the program or camp record (an object inside the decoded file, so changing
// it changes the file), the decoded file, its sha and its text; or a sentence saying why not.
function cp_listing($key) {
  $camp = rb_kind($key) === 'c'; $path = $camp ? 'data/camps.json' : 'data/programs.json';
  $f = gh_file($path, 'main');
  if ($f === null || $f[0] === '') return 'The listings couldn’t be read from GitHub. Try again in a minute.';
  $doc = json_decode($f[0]);
  $list = $camp ? (is_object($doc) && isset($doc->camps) && is_array($doc->camps) ? $doc->camps : null) : $doc;
  if (!is_array($list)) return $path . ' on main isn’t in the shape expected, so nothing was changed.';
  foreach ($list as $x) if (is_object($x) && isset($x->id) && $x->id === substr($key, 2)) return array('path' => $path, 'doc' => $doc, 'rec' => $x, 'sha' => $f[1], 'raw' => $f[0]);
  return 'This listing isn’t in ' . $path . ' on main (a hidden test listing, say), so it can’t be applied from here.';
}
// Writes $set (path => value) into the listing on main, if each field still holds what the reading saw ($was). Gives
// array(each field before and after in the page's words, the commit, '') or array(array(), '', what's wrong).
function cp_commit_reading($key, $name, $set, $was, $says) {
  $L = cp_listing($key);
  if (is_string($L)) return array(array(), '', $L);
  $recs = rb_write($L['rec'], $set, array(), $says, cp_today(), RB_HOW_APPLIED, $was);
  if ($recs === null) return array(array(), '', 'The listing changed on the site after the update was read (a run, or another update), so nothing was written. Look at the listing, then use Edit then apply.');
  if (!$recs) return array(array(), '', 'Nothing in it is different from the listing, so there was nothing to apply.');
  list($put, $said) = gh_put($L['path'], rb_json($L['doc'], $L['raw']), $L['sha'], 'Updates to approve: ' . $name . ', a program manager’s update, applied', 'main');
  if (!$put) return array(array(), '', $said);
  $rows = array(); foreach ($set as $k => $v) $rows[] = array($k, rb_say($k, isset($was[$k]) ? $was[$k] : null), rb_say($k, $v));
  return array($rows, $said, '');
}
// "Your update is live" from the hourly job, once what was committed here has had time to publish: the manager's
// queue item, settled as published by the owner ("applied"). False when the queue isn't there to send it.
function cp_tell_later($db, $eid, $email, $listing, $name) {
  try {
    $db->prepare("INSERT OR IGNORE INTO queue_items (id, kind, email, listing, what, seen, state, told) VALUES (?, 'proposal', ?, ?, ?, ?, 'closed', 0)")->execute(array('e' . $eid, $email, $listing, $name, time()));
    $db->prepare("UPDATE queue_items SET state = 'closed', outcome = 'published', reason = '', run = 'applied', pr = 0, decided = ?, told = 0, email = ? WHERE id = ? AND told <= 0")->execute(array(time(), $email, 'e' . $eid));
    return true;
  } catch (Exception $e) { return false; }
}
// Moves a reading on, noting when each state began and who moved it.
function cp_reading_state($db, $eid, $state, $who) {
  try {
    $st = $db->prepare('SELECT states FROM edit_readings WHERE edit_id = ?'); $st->execute(array($eid)); $s = json_decode((string) $st->fetchColumn(), true);
    if (!is_array($s)) $s = array(); $s[$state] = time();
    $db->prepare("UPDATE edit_readings SET state = ?, why = '', who = ?, states = ? WHERE edit_id = ?")->execute(array($state, $who, json_encode($s), $eid));
  } catch (Exception $e) { /* a database from before step M1 */ }
}
// The reading as a table, field by field: what the listing says, and what the update gives.
function cp_reading_table($r) {
  $recs = json_decode((string) $r['records'], true) ?: array();
  $o = '';
  if ($recs) {
    $o .= rb_rows_html($recs);
    if (rb_has_dates($recs)) $o .= '<p class="hint">It adds or changes sign-up dates: families following the listing are emailed about each one.</p>';
  } else $o .= '<p class="hint">The run couldn’t put any of it in a field.</p>';
  $aside = json_decode((string) $r['aside'], true) ?: array();
  if ($aside) $o .= '<p class="hint">Read, but never applied from here (change it by hand if it’s right): ' . cp_h(implode('; ', array_map(function ($a) { return $a['path'] . ' to “' . $a['new'] . '”'; }, $aside))) . '.</p>';
  $bad = json_decode((string) $r['bad'], true) ?: array();
  if ($bad) $o .= '<p class="hint">Left out, because the site’s checks caught it: ' . cp_h(implode('; ', $bad)) . '.</p>';
  return $o;
}
// Edit then apply: each field of the reading as a box to change, in the shape it has.
function cp_reading_form($id, $key, $r, $csrf, $page) {
  $recs = json_decode((string) $r['records'], true) ?: array();
  $u = 'rb' . (int) $id . '-';
  $dn = array('mon' => 'Mon', 'tue' => 'Tue', 'wed' => 'Wed', 'thu' => 'Thu', 'fri' => 'Fri', 'sat' => 'Sat', 'sun' => 'Sun');
  $o = '<form method="post" action="./" class="g-form push-form" data-reading="' . (int) $id . '"><input type="hidden" name="csrf" value="' . cp_h($csrf) . '"><input type="hidden" name="id" value="' . (int) $id . '"><input type="hidden" name="page" value="' . (int) $page . '">';
  foreach ($recs as $i => $x) {
    $path = $x['path']; $type = rb_type($key, $path); $v = $x['new']; $n = 'f[' . cp_h($path) . ']'; $fid = $u . $i; $lab = cp_h(rb_label($path));
    if ($type === 'wdays' || $type === 'wend') {
      $o .= '<fieldset class="push-ticks"><legend>' . $lab . '</legend>';
      foreach ($type === 'wdays' ? array('mon', 'tue', 'wed', 'thu', 'fri') : array('sat', 'sun') as $d) $o .= '<label class="tick"><input type="checkbox" name="' . $n . '[]" value="' . $d . '"' . (in_array($d, (array) $v, true) ? ' checked' : '') . '> ' . $dn[$d] . '</label>';
      $o .= '</fieldset>';
    } elseif ($type === 'times') {
      foreach (array('sat', 'sun') as $d) $o .= '<label for="' . $fid . $d . '">' . $lab . ': ' . $dn[$d] . '</label><input id="' . $fid . $d . '" type="text" name="' . $n . '[' . $d . ']" value="' . cp_h(isset($v[$d]) ? $v[$d] : '') . '" maxlength="120">';
    } elseif ($type === 'dates') {
      $o .= '<fieldset class="push-dates"><legend>' . $lab . '</legend>';
      $rows = (array) $v; $rows[] = array('date' => '', 'kind' => 'open', 'label' => '');
      foreach ($rows as $j => $d) {
        $o .= '<div class="push-date"><input type="date" name="' . $n . '[' . $j . '][date]" value="' . cp_h($d['date']) . '" aria-label="Day"><select name="' . $n . '[' . $j . '][kind]" aria-label="What kind of date">';
        foreach (CP_KIND_WORDS as $k => $w) $o .= '<option value="' . $k . '"' . ($d['kind'] === $k ? ' selected' : '') . '>' . cp_h($w) . '</option>';
        $o .= '</select><input type="text" name="' . $n . '[' . $j . '][label]" value="' . cp_h($d['label']) . '" maxlength="120" placeholder="What happens that day" aria-label="What happens that day"></div>';
      }
      $o .= '</fieldset>';
    } else {
      $text = $type === 'runs' ? implode("\n", array_map(function ($p) { return $p[0] . ' to ' . $p[1]; }, (array) $v)) : ($type === 'isodays' ? implode("\n", (array) $v) : (string) $v);
      $long = $type === 'runs' || $type === 'isodays' || (strpos($type, 'text:') === 0 && (int) substr($type, 5) > 300);
      $hint = $type === 'runs' ? ' (one stretch a line: 2027-06-07 to 2027-06-25)' : ($type === 'isodays' ? ' (one day a line: 2027-02-16)' : '');
      $o .= '<label for="' . $fid . '">' . $lab . $hint . '</label>' . ($long ? '<textarea id="' . $fid . '" name="' . $n . '" rows="3">' . cp_h($text) . '</textarea>' : '<input id="' . $fid . '" type="text" name="' . $n . '" value="' . cp_h($text) . '">');
    }
  }
  return $o . '<div class="actions"><button class="btn primary" type="submit" name="do" value="rb_edit_apply">Apply with these values</button></div></form>';
}
// The same fields from the form, checked the way a reading's values are. Gives array(path => value, '') or
// array(array(), what's wrong).
function cp_reading_post($key, $r, $f, $ctx) {
  $recs = json_decode((string) $r['records'], true) ?: array();
  $f = is_array($f) ? $f : array(); $set = array();
  foreach ($recs as $x) {
    $path = $x['path']; $type = rb_type($key, $path); $v = isset($f[$path]) ? $f[$path] : null;
    if ($type === 'wdays' || $type === 'wend') $v = is_array($v) ? array_values(array_filter($v, 'is_string')) : array();
    elseif ($type === 'times') { $t = array(); foreach (array('sat', 'sun') as $d) if (is_array($v) && isset($v[$d]) && is_string($v[$d]) && trim($v[$d]) !== '') $t[$d] = $v[$d]; $v = $t; }
    elseif ($type === 'dates') { $d = array(); foreach (is_array($v) ? array_slice($v, 0, 13) : array() as $row) if (is_array($row) && (trim((string) ($row['date'] ?? '')) !== '' || trim((string) ($row['label'] ?? '')) !== '')) $d[] = array('date' => (string) ($row['date'] ?? ''), 'kind' => (string) ($row['kind'] ?? 'open'), 'label' => (string) ($row['label'] ?? '')); $v = $d; }
    elseif ($type === 'runs') { $d = array(); foreach (preg_split('/\R/', is_string($v) ? $v : '') as $line) if (preg_match('/(\d{4}-\d{2}-\d{2})\s*(?:to|-|–)\s*(\d{4}-\d{2}-\d{2})/', $line, $m)) $d[] = array($m[1], $m[2]); $v = $d; }
    elseif ($type === 'isodays') { preg_match_all('/\d{4}-\d{2}-\d{2}/', is_string($v) ? $v : '', $m); $v = $m[0]; }
    elseif ($type === 'money' || $type === 'season') $v = is_string($v) && preg_match('/^\d+(\.\d+)?$/', trim($v)) ? (strpos($v, '.') !== false ? (float) $v : (int) $v) : null;
    list($ok, $why) = rb_value($type, $v, $ctx + array('had' => $x['old']));
    if ($why !== '') return array(array(), rb_label($path) . ': ' . $why . '.');
    $set[$path] = $ok;
  }
  return array($set, '');
}
// One waiting update on Updates to approve. $o: 'decide', 'push' (Publish), 'csrf', 'page', 'name', 'day', 'state'
// (its line), 'form' (Push it live's values, or why there is no form: 'camp', 'unread', 'missing', 'nokey'),
// 'reading' (the reading, or null), 'href' (the listing's page on Listings, or ''). Someone with Listings and not Decide sees its line and nothing else.
function cp_update_html($x, $o) {
  $id = (int) $x['id']; $r = $o['reading'];
  $h = '<div class="panel upd" id="upd-' . $id . '" data-edit="' . $id . '"><h3>' . cp_link($o['name'], isset($o['href']) ? $o['href'] : '') . ' <span class="hint">' . cp_h($x['listing']) . '</span></h3>'
    . '<p class="upd-state"><b>' . cp_h($o['state']) . '</b></p>';
  if (!$o['decide']) return $h . '<p class="hint">A change to the listing, sent ' . cp_h($o['day']) . '.</p></div>';
  $h .= '<p class="hint">From ' . cp_h($x['first'] . ' ' . $x['last']) . ' &lt;' . cp_h($x['email']) . '&gt;, ' . cp_h($o['day']) . '. In their words:</p>'
    . '<pre class="edit-ask">' . cp_h($x['body']) . ($x['link'] !== '' ? "\n\nLink: " . cp_h($x['link']) : '') . '</pre>';
  $form = function ($buttons, $extra = '', $cls = 'actions') use ($id, $o) { return '<form method="post" action="./" class="' . $cls . '"><input type="hidden" name="csrf" value="' . cp_h($o['csrf']) . '"><input type="hidden" name="id" value="' . $id . '"><input type="hidden" name="page" value="' . (int) $o['page'] . '">' . $extra . $buttons . '</form>'; };
  $btn = function ($do, $label, $cls = 'btn') { return '<button class="' . $cls . '" type="submit" name="do" value="' . $do . '">' . $label . '</button>'; };
  $live = $x['status'] !== 'new' && empty($o['stuck']);   // publishing already (a manager's yes, or the listing tools), unless its pull request was closed
  if ($r) {
    $h .= '<p class="hint">How the queue run read it into the listing’s fields:</p>' . cp_reading_table($r);
    $open = !$live && in_array($r['state'], array('waiting', 'confirmed'), true) && (json_decode((string) $r['records'], true) ?: array());
    if ($open && $o['push']) {
      $h .= $form($btn('rb_apply', 'Apply', 'btn primary'))
        . '<details class="upd-edit"><summary>Edit then apply</summary>' . cp_reading_form($id, $x['listing'], $r, $o['csrf'], $o['page']) . '</details>'
        . '<p class="hint">Apply writes it to the listing as one commit on main: on the site in about ten minutes, once the build and its tests pass, marked as the program’s own word. The manager is emailed once it’s live.</p>';
    } elseif ($open) $h .= '<p class="hint">Applying it is a commit to the site, which needs Publish.</p>';
  } elseif (!$live) {
    $fv = $o['form'];
    if (is_array($fv)) $h .= cp_form_html($id, $fv, $o['csrf']);
    elseif ($fv === 'camp') $h .= '<p class="hint">A camp’s update is applied from its reading, once the queue run has read it.</p>';
    elseif ($fv === 'unread') $h .= '<p class="hint">The listing couldn’t be read from GitHub just now, so there’s no form to push it. Reload in a minute.</p>';
    elseif ($fv === 'missing') $h .= '<p class="hint">This listing isn’t in data/programs.json on main (a hidden test listing, say), so it can’t be pushed from here.</p>';
    elseif ($fv === 'nokey') $h .= '<p class="hint">There’s no form to push it: the GitHub key file isn’t on the server.</p>';
    elseif (!$o['push']) $h .= '<p class="hint">Nothing here has changed the site yet. Pushing one live needs Publish.</p>';
  }
  if (!$live) {
    $h .= '<details class="upd-other"><summary>Handled it another way, or not making it</summary>'
      . $form('<label class="tick"><input type="checkbox" name="sure" value="1"> It’s on the site now</label>' . $btn('edit_done', 'I changed it myself'))
      . '<p class="hint">“I changed it myself” emails the manager that their change is on the site, so tick the box only once it is.</p>'
      . $form('<input type="text" name="why_text" maxlength="300" placeholder="Why, in a sentence (it goes in the email)" aria-label="Why">' . $btn('edit_no', 'Decline'), '', 'actions decline-why')
      . '</details>';
  }
  return $h . '</div>';
}

// ----- events waiting for someone (step B1; docs/events.md) -----
// Publish puts the event on data/events.json on main as one commit, as a held review's does: its words have passed now,
// with the details its manager has set since. Decline keeps it off (or keeps the words it has on the site) and its
// manager gets "We couldn't post this one yet" with the rule's sentence. Both emails are sent by the hourly job, which
// has their words: the event's queue item says which. The helpers are in src/server/events.php.
function cp_event($db, $id, $ver) {
  if (!preg_match(EVENT_ID, (string) $id)) return null;
  try { $st = $db->prepare("SELECT e.*, u.email, u.first FROM events e LEFT JOIN claims c ON c.id = e.claim_id LEFT JOIN users u ON u.id = c.user_id WHERE e.id = ?"); $st->execute(array($id)); $r = $st->fetch(PDO::FETCH_ASSOC); } catch (Exception $e) { return null; }
  if (!$r || !in_array($r['state'], array('sent', 'held'), true)) return null;
  return (int) $r['ver'] === (int) $ver ? $r : false;   // false: its manager changed it since the page was opened
}
function cp_event_item($db, $r, $title, $outcome, $reason, $run) {
  try {
    $db->prepare("INSERT OR IGNORE INTO queue_items (id, kind, email, listing, what, seen, state, told) VALUES (?, 'event', ?, ?, ?, ?, 'closed', 0)")->execute(array($r['id'], (string) $r['email'], $r['listing'], mb_substr($title, 0, 120), time()));
    $db->prepare("UPDATE queue_items SET told = CASE WHEN outcome = 'declined' OR ? = 'declined' THEN 0 ELSE told END, tries = 0, state = 'closed', email = ?, what = ?, outcome = ?, reason = ?, run = ?, pr = 0, decided = ? WHERE id = ?")->execute(array($outcome, (string) $r['email'], mb_substr($title, 0, 120), $outcome, $reason, $run, time(), $r['id']));
  } catch (Exception $e) { /* no queue yet: nobody is told */ }
}
// An event in a few words for Who did what (step A4): its kind and its day, never its title, which is its manager's words.
function cp_event_say($entry) { $e = ev_entry(is_array($entry) ? $entry : array()); return ev_kind($e) . ((string) $e['date'] !== '' ? ', ' . ev_day((string) $e['date']) : ''); }
function cp_event_publish($db, $r, $name) {
  global $REPO;
  $entry = ev_open($r['entry']); if (!$entry) return 'That event can’t be read. Ask its manager to send it again.';
  if (ev_past(ev_entry($entry), ev_today())) return 'That event is over, so there’s nothing to publish.';
  $good = ev_json(ev_part($entry, EVENT_WORDS));
  $e = ev_next(array('good' => $good) + $r);
  $f = gh_file('data/events.json', 'main');
  if ($f === null) return 'data/events.json couldn’t be read from GitHub. Try again in a minute.';
  list($text, $wrote, $why) = ev_file_put($f[0], array($e), array());   // one taken off by hand goes back on: that is what Publish says here
  if ($why === 'unread') return 'data/events.json on main isn’t in the shape expected, so nothing was changed.';
  $put = $why === 'same' ? array(true, '', '') : gh_put('data/events.json', $text, $f[1], 'An event from ' . $name . ': ' . $e['title'] . ', approved on Updates to approve', 'main');
  if (!$put[0]) return $put[1];
  $live = ev_json($wrote[0]);
  $db->prepare("UPDATE events SET good = ?, live = ?, out = '', pr = 0, state = 'live', hold = '', say = 'ok', decided = ? WHERE id = ?")->execute(array($good, $live, time(), $r['id']));
  if ((int) $r['pr'] > 0) gh('PATCH', '/repos/' . $REPO . '/pulls/' . (int) $r['pr'], array('state' => 'closed'));   // an older version on its way: main has this one now
  cp_event_item($db, $r, $e['title'], 'published', '', 'applied');
  edit_did('event_ok', $r['listing'], array('name' => $name, 'thing' => cp_event_say($entry)));
  return 'Published: it’s on data/events.json on main' . ($put[1] !== '' ? ' (commit ' . $put[1] . ')' : '') . ', and the site rebuilds in about ten minutes.' . ($r['live'] === '' ? ' Its manager is emailed once it’s live.' : '');
}
function cp_event_decline($db, $r, $rule, $name) {
  $entry = ev_open($r['entry']) ?: array(); $title = isset($entry['title']) ? (string) $entry['title'] : 'The event';
  $live = ev_open($r['live']);
  if ($r['hold'] === 'taken-down' || !$live) $db->prepare("UPDATE events SET state = 'off', say = 'no', hold = ?, decided = ? WHERE id = ?")->execute(array($rule, time(), $r['id']));
  else {
    // It stays up as it is: the new words go, and after a pull request the owner closed, the new details too.
    $good = ev_open($r['good']) ?: ev_part($live, EVENT_WORDS);
    $keep = $r['hold'] === 'pr-closed' ? ev_entry($live) : ev_entry(array_merge($entry, $good));
    if ($r['hold'] === 'pr-closed') $good = ev_part($live, EVENT_WORDS);
    $db->prepare("UPDATE events SET entry = ?, good = ?, state = 'live', say = 'no', hold = ?, ver = ver + 1, decided = ? WHERE id = ?")->execute(array(ev_json($keep), ev_json($good), $rule, time(), $r['id']));
  }
  if ((int) $r['pr'] > 0 && !$live) { global $REPO; gh('PATCH', '/repos/' . $REPO . '/pulls/' . (int) $r['pr'], array('state' => 'closed')); $db->prepare("UPDATE events SET out = '', pr = 0 WHERE id = ?")->execute(array($r['id'])); }
  cp_event_item($db, $r, $title, 'declined', $rule, 'declined');
  edit_did('event_no', $r['listing'], array('name' => $name, 'thing' => cp_event_say($entry)));
  return 'Declined. Its manager is emailed why within the hour, and can change it and send it again.' . ($live && $r['hold'] !== 'taken-down' ? ' The event stays up with the words it had.' : '');
}

$ready = gh_ready();
// Step M1: reading a manager's update back to them (the switch), how long a reading waits for their yes, when the queue
// run reads the queue, the sign-up services a sign-up link may be on, and whether the private queue is there to send
// "Your update is live" once a change applied here has published.
$RB_ON = true;
$RB = array('days' => 3, 'runs' => array('14:35'), 'now' => time(), 'wait' => 1200);
$RB_HOSTS = json_decode('["hisawyer.com","forms.gle","docs.google.com","jotform.com","typeform.com","eventbrite.com","jackrabbitclass.com","captyn.com","square.site","squareup.com","paypal.com","paypal.me","venmo.com","buy.stripe.com","checkout.stripe.com","regpack.com","ultracamp.com","campbrainregistration.com","campminder.com","linktr.ee"]', true);
$RB_DOMAINS = json_decode('{"p:test-listing-premium":"phillyafterschool.org","p:test-listing-free":"joshsilverbauer.com","p:imagine-that-philly":"imaginethatphilly.org","p:nebinger-clubs":"philasd.org","p:girls-on-the-run":"gotrphiladelphia.org","p:soccer-shots-bache-martin":"bachemartin.org","p:fairmount-mountain-bike-team":"bachemartin.org","p:beat-the-streets-wrestling":"btsphilly.org","p:philadelphia-city-rowing":"philadelphiacityrowing.org","p:nebinger-arts-partners":"nebingerpta.org","p:meredith-clubs":"meredithmatters.org","p:coppin-clubs":"philasd.org","p:zhang-sah":"zhangsah.org","p:zhang-sah-mt-airy":"zhangsah.org","p:jordan-family-learning-center":"jordanfamilylearningcenter.com","p:shot-tower-rec":"phila.gov","p:chew-playground":"phila.gov","p:wharton-square-playground":"phila.gov","p:disilvestro-playground":"phila.gov","p:francisville-rec":"phila.gov","p:clemente-playground":"phila.gov","p:rumph-rec":"phila.gov","p:mount-airy-playground":"phila.gov","p:marian-anderson-rec":"phila.gov","p:capitolo-playground":"phila.gov","p:markward-playground":"phila.gov","p:philly-inmovement":"phillyinmovement.com","p:settlement-kaleidoscope-plus":"settlementmusic.org","p:philly-art-center-qv":"phillyartcenter.com","p:old-pine":"oldpinecommunitycenter.org","p:parent-infant-center":"parentinfantcenter.org","p:butchers-sew-shop":"butcherssewshop.com","p:mister-johns-music":"misterjohnsmusic.com","p:music-theatre-philly":"musictheatrephilly.com","p:arden-drama-school":"ardentheatre.org","p:walnut-street-theatre-school":"coursestorm.com","p:coco-academy":"cocoacademyphl.com","p:queen-and-rook":"queenandrookcafe.com","p:everland-homework-club":"shopeverland.com","p:beehive-at-bok":"beehiveatbok.com","p:dandelion-after-school":"thedandelionproject.us","p:code-ninjas-south-philly":"codeninjas.com","p:brilliant-minds":"philasd.org","p:early-childhood-environment":"philasd.org","p:principal-academy":"philasd.org","p:little-shepherds":"philasd.org","p:movemakers":"movemakersphilly.com","p:kids-on-12th":"ko12.org","p:columbus-square-rec":"phila.gov","p:hawthorne-cultural-center":"phila.gov","p:starr-garden-rec":"phila.gov","p:palumbo-rec":"phila.gov","p:mighty-writers-el-futuro":"mightywriters.org","p:free-library-leap":"freelibrary.org","p:fleisher-art-memorial":"fleisher.org","p:makom-community":"makomcommunity.org","p:vare-washington-edey":"phila.gov","p:childs-edey":"gpca-phila.org","p:vare-washington-clubs":"vwtigers.com","p:sunrise-mccall":"sunriseofphila.org","p:sunrise-stanton":"sunriseofphila.org","p:mccall-clubs":"philasd.org","p:sawubona-creativity-project":"sawubonacreativityproject.org","p:playarts-day-camps":"playartsphilly.com","p:philly-rock-gym-day-camps":"philarockgym.com","p:skate-the-foundry":"skatethefoundry.com","p:pafa-saturday-art":"pafa.org","p:moore-young-artists-workshop":"moore.edu","p:philadelphia-museum-of-art-kids":"philamuseum.org","p:made-institute-sunday-sewing":"made-institute.com","p:made-institute-after-school":"made-institute.com","p:rock-school-for-dance":"therockschool.org","p:koresh-school-of-dance":"koreshdance.org","p:school-of-philadelphia-ballet":"philadelphiaballet.org","p:zazz-dance":"zazzphilly.com","p:ics-21st-century":"independencecharter.org","p:beacon-center":"beaconcenterforchildren.com","p:evolve-dance":"evolvedancephilly.com","p:martial-posture":"martialposture.com","p:yous-fitfulness":"yous.life","p:temple-music-prep-cmsp":"temple.edu","p:wissahickon-skating-club":"wissskating.com","p:penn-ice-rink":"upenn.edu","p:starfinder-saturday-soccer":"starfinderfoundation.org","p:franklin-institute-pacts":"fi.edu","p:macguffin-theatre":"macguffintf.com","p:philadelphia-dance-academy":"philadelphiadanceacademy.com","p:sunrise-kirkbride":"sunriseofphila.org","p:sunrise-key":"sunriseofphila.org","p:kirkbride-clubs":"philasd.org","p:sunrise-southwark":"sunriseofphila.org","p:southwark-clubs":"philasd.org","p:stanton-clubs":"philasd.org","p:marian-anderson-clubs":"philasd.org","p:childs-clubs":"philasd.org","p:bache-martin-clubs":"bachemartin.org","p:greenfield-clubs":"philasd.org","p:east-passyunk-rec":"phila.gov","p:philadelphia-martial-arts-academy":"philadelphiamartialartsacademy.com","p:fitness-alive-south-philly":"fitnessalivephilly.com","p:christian-street-ymca":"philaymca.org","p:hudson-table-philadelphia":"hudsontable.com","p:rizzo-rink":"phila.gov","p:flips-4-kidz":"flips4kidz.com","p:equilibrium-dance-academy":"equilibriumdanceacademy.com","p:blue-chip-flag-south-philadelphia":"bluechipyouthsports.com","p:kumon-south-philadelphia":"kumon.com","p:pennsport-school-of-dance":"pennsportschoolofdance.com","p:philly-pack":"phillypack.org","p:magic-gardens-family-jams":"phillymagicgardens.org","p:phield-house":"phieldhouse.com","p:philadelphia-school-of-circus-arts":"phillycircus.com","p:schuylkill-center":"schuylkillcenter.org","p:flipout-productions":"flipoutproductions.com","p:elite-sports-factory":"elitesportsfactory.com","p:movement-callowhill":"movementgyms.com","p:the-philadelphia-school":"tpschool.org","p:nlarts":"nlarts.org","p:philadelphia-youth-basketball":"phillyyouthbasketball.org","p:awbury-arboretum":"awbury.org","p:skilladelphia":"skilladelphia.org","p:philly-art-center-mt-airy":"phillyartcenter.com","p:philly-art-center-fairmount":"phillyartcenter.com","p:uykq-after-care":"urbanyouthkq.com","p:byers-after-school":"byerschool.org","p:cpa-robert-morris":"caringpeoplealliance.org","p:morris-clubs":"philasd.org","p:water-tower-rec":"phila.gov","p:mastermindz-thomas":"masterycharter.org","p:safehaven-thomas":"masterycharter.org","p:bgc-emlen":"bgcphila.org","p:emlen-clubs":"philasd.org","p:legacy-champions-on-the-rise":"legacyyte.org","p:sbnp-wright":"joinsbnp.org","p:zhang-sah-school-based":"zhangsah.org","p:iac-edmonds":"iacphila.org","p:ymwic-edmonds":"ymwicfoundation.org","p:mander-playground":"phila.gov","p:gathers-rec":"phila.gov","p:happy-hollow-playground":"phila.gov","p:ela-willard":"elayouth.com","p:wes-willard":"weshealth.org","p:uacs-lea":"philasd.org","p:safe-haven-rhoads":"tocfwh.org","p:rebel-tumblers-rhoads":"rebelartsmovement.com","p:ymca-juniata-park":"philaymca.org","p:asas-juniata-park":"afterschoolallstars.org","p:bgc-greenberg":"bgcphila.org","p:philly-kidz-greenberg":"phillykidzinitiative.com","p:pennypack-environmental-center":"phila.gov","p:gpca-fell":"gpca-phila.org","p:ace-locke":"cchss.org","p:ela-richmond":"elayouth.com","p:ela-webster":"elayouth.com","p:webster-clubs":"philasd.org","p:bgc-stephen-girard":"bgcphila.org","p:bgc-mifflin":"bgcphila.org","p:cpa-south-bgc":"caringpeoplealliance.org","p:lee-cultural-center":"phila.gov","p:cohocksink-rec":"phila.gov","p:ymca-dunbar":"philaymca.org","p:catholic-charities-cayuga":"ccphila.org","p:catholic-charities-mayfair":"ccphila.org","p:bgc-bayard-taylor":"bgcphila.org","p:xiente-moffet":"xiente.org","p:al-bustan-moffet":"albustanseeds.org","p:philly-kidz-anne-frank":"phillykidzinitiative.com","p:dendy-rec":"phila.gov","p:hunting-park-rec":"phila.gov","p:towey-playground":"phila.gov","p:ymca-kelley":"philaymca.org","p:ymca-gideon":"philaymca.org","p:ymca-blaine":"philaymca.org","p:ymca-hopkinson":"philaymca.org","p:kelley-clubs":"philasd.org","p:gideon-clubs":"philasd.org","p:blaine-clubs":"philasd.org","p:hopkinson-clubs":"philasd.org","p:penn-alexander-clubs":"philasd.org","p:gpca-steel":"gpca-phila.org","p:steel-clubs":"philasd.org","p:ad-prima-clubs":"adprimacharterschools.org","p:pyn-conwell":"pyninc.org","p:lets-dance-conwell":"philasd.org","p:conwell-clubs":"philasd.org","p:ecs-mya":"ecsphilly.org","p:auni-cooking-club":"upenn.edu","p:mya-clubs":"philasd.org","p:ace-martha-washington":"cchss.org","p:ace-rhoads":"cchss.org","p:dance-exchange-olney":"philasd.org","p:martha-washington-clubs":"philasd.org","p:playarts-afterschool":"playartsphilly.com","p:fishtown-rec":"phila.gov","p:shissler-rec":"phila.gov","p:stem-prep":"stempreparatory.org","p:adaire-clubs":"philasd.org","p:community-academy-clubs":"communityacademy.org","p:change-4-a-dollar-mastery-prep":"masterycharter.org","p:mastery-prep-clubs":"masterycharter.org","p:gamp-clubs":"philasd.org","p:aspira-acap-esperanza":"aspirapa.org","p:aspira-hostos":"aspirapa.org","p:hostos-clubs":"google.com","p:esperanza-elementary-clubs":"esperanzaacademycs.org","p:baywaycares-mastery-cleveland":"masterycharter.org","p:mastery-cleveland-clubs":"masterycharter.org","p:asas-mcdaniel":"afterschoolallstars.org","p:brooklyn-robot-foundry-mcdaniel":"brooklynrobotfoundry.com","p:brooklyn-robot-foundry-fundays":"brooklynrobotfoundry.com","p:sunrise-blankenburg":"sunriseofphila.org","p:blankenburg-clubs":"philasd.org","p:gla-southwest-clubs":"glacharter.org","p:hackett-clubs":"philasd.org","p:uacs-hamilton":"philasd.org","p:hamilton-clubs":"philasd.org","p:christy-rec":"phila.gov","p:baywaycares-mastery-harrity":"masterycharter.org","p:mastery-harrity-clubs":"masterycharter.org","p:right-at-school-ethel-allen":"rightatschool.com","p:ethel-allen-clubs":"philasd.org","p:joshuas-academy-mastery-wister":"masterycharter.org","p:mastery-wister-clubs":"masterycharter.org","p:girls-inc-heston":"girlsincpa-nj.org","p:heston-clubs":"philasd.org","p:sunrise-mcmichael":"sunriseofphila.org","p:sunrise-powel":"sunriseofphila.org","p:mcmichael-clubs":"philasd.org","p:squashsmarts":"squashsmarts.org","p:miles-mack-playground":"phila.gov","p:cora-northwood":"coraservices.org","p:northwood-clubs":"northwoodcs.org","p:uacs-comegys":"philasd.org","p:comegys-clubs":"philasd.org","p:baywaycares-mastery-clymer":"masterycharter.org","p:mastery-clymer-clubs":"masterycharter.org","p:harlem-lacrosse-olney":"harlemlacrosse.org","p:cora-olney":"coraservices.org","p:ziehler-playground":"phila.gov","p:sunrise-bluford":"sunriseofphila.org","p:legacy-mcclure":"legacyyte.org","p:belmont-academy-ost":"belmontcharternetwork.org","p:greener-partners-belmont-academy":"greenerpartners.org","p:belmont-charter-ost":"belmontcharternetwork.org","p:catharine-clubs":"philasd.org","p:mcclure-clubs":"philasd.org","p:bluford-clubs":"philasd.org","p:mccreesh-playground":"phila.gov","p:sunrise-bryant":"sunriseofphila.org","p:bryant-clubs":"philasd.org","p:ecs-add-b-anderson":"ecsphilly.org","p:add-b-anderson-clubs":"philasd.org","p:ymca-rhodes":"philaymca.org","p:rhodes-clubs":"philasd.org","p:shuler-playground":"phila.gov","p:ymca-duckrey":"philaymca.org","p:duckrey-clubs":"philasd.org","p:winchester-playground":"phila.gov","p:ymca-potter-thomas":"philaymca.org","p:potter-thomas-clubs":"philasd.org","p:mastermindz-mastery-mann":"masterycharter.org","p:mastery-mann-clubs":"masterycharter.org","p:mastermindz-mastery-smedley":"masterycharter.org","p:mastery-smedley-clubs":"masterycharter.org","p:tacony-clubs":"ap-schools.org","p:north-light-kidzone":"northlightcommunitycenter.org","p:dobson-clubs":"philasd.org","p:roxy-after-school":"roxboroughchurch.org","p:shawmont-clubs":"philasd.org","p:ymca-base-fitzpatrick":"philaymca.org","p:pyn-fitzpatrick":"pyninc.org","p:fitzpatrick-clubs":"philasd.org","p:launch-philly-dick":"launchphilly.org","p:dick-partners":"philasd.org","p:as-jenks-clubs":"philasd.org","p:cyba-basketball":"cybabasketball.org","p:sunrise-bregy":"sunriseofphila.org","p:bregy-clubs":"philasd.org","p:launch-philly-peirce":"launchphilly.org","p:peirce-clubs":"philasd.org","p:methodist-services-welsh":"mshn.org","p:welsh-partners":"philasd.org","p:fell-partners":"philasd.org","p:pyb-mifflin":"phillyyouthbasketball.org","p:bayard-taylor-partners":"philasd.org","p:legacy-oec":"legacyyte.org","p:oec-clubs":"philasd.org","p:legacy-pennell":"legacyyte.org","p:pennell-clubs":"philasd.org","p:right-at-school-prince-hall":"rightatschool.com","p:prince-hall-clubs":"philasd.org","p:mural-arts-lamberton":"muralarts.org","p:lamberton-clubs":"philasd.org","p:yalc-ellwood":"yalcpa.org","p:ellwood-clubs":"philasd.org","p:ymca-hartranft":"philaymca.org","p:hartranft-clubs":"philasd.org","p:sunrise-barry":"sunriseofphila.org","p:barry-clubs":"philasd.org","p:ymca-sheppard":"philaymca.org","p:sheppard-clubs":"philasd.org","p:bgc-ludlow":"bgcphila.org","p:ludlow-clubs":"philasd.org","p:girard-partners":"philasd.org","p:hackett-partners":"philasd.org","p:baywaycares-northwood":"northwoodcs.org","p:green-woods-clubs":"greenwoodscharter.org","p:sunrise-morton":"sunriseofphila.org","p:morton-clubs":"philasd.org","p:new-foundations-paw-pals":"newfoundations.org","p:new-foundations-clubs":"newfoundations.org","p:bgc-ben-franklin":"bgcphila.org","p:bgc-sullivan":"bgcphila.org","p:bgc-forrest":"bgcphila.org","p:methodist-services-farrell":"mshn.org","p:methodist-services-gompers":"mshn.org","p:al-bustan-farrell":"albustanseeds.org","p:occcda-carnell":"occcda.org","p:yalc-carnell":"yalcpa.org","p:tarken-rec":"phila.gov","p:carmella-playground":"phila.gov","p:gambrel-playground":"phila.gov","p:russo-park":"phila.gov","p:ben-franklin-clubs":"philasd.org","p:sullivan-clubs":"philasd.org","p:farrell-clubs":"philasd.org","p:forrest-clubs":"philasd.org","p:carnell-clubs":"philasd.org","p:bgc-solis-cohen":"bgcphila.org","p:cora-jh-brown":"coraservices.org","p:jh-brown-clubs":"philasd.org","p:penrose-clubs":"philasd.org","p:iac-cooke":"iacphila.org","p:pyn-cooke":"pyninc.org","p:pal-tilden":"phillypal.org","p:tilden-clubs":"philasd.org","p:ad-prima-overbrook-clubs":"adprimacharterschools.org","p:beyond-basic-learning-academy":"btblearningacademy.org","p:wcs-after-school":"wissahickoncharter.org","p:wcs-sports-clubs":"wissahickoncharter.org","p:phillys-got-dance":"phillysgotdance.com","p:action-karate-south-philly":"actionkarate.net","p:ycca":"youngchildrenscenterforthearts.org","p:musicologie-center-city":"musicologie.com","p:allens-lane-art-center":"allenslane.org","p:yalc-pollock":"yalcpa.org","p:pollock-clubs":"philasd.org","c:philly-inmovement-summer-camp":"phillyinmovement.com","c:northwestern-stables-summer-camp":"northwesternstables.com","c:philly-art-center":"phillyartcenter.com","c:fleisher-art-memorial-camp":"fleisher.org","c:holy-child-academy-summer-camp":"holychildacademy.com","c:falcon-hill-camp-rosemont":"holychildrosemont.org","c:mister-johns-music-camp":"misterjohnsmusic.com","c:fitness-alive-swim-camp":"fitnessalivephilly.com","c:music-theatre-philly-camp":"musictheatrephilly.com","c:movemakers-camp":"movemakersphilly.com","c:christian-street-ymca-day-camp":"philaymca.org","c:yous-fitfulness-summer-camp":"yous.life","c:queen-and-rook-camp":"queenrookkeep.com","c:west-philadelphia-ymca-day-camp":"philaymca.org","c:columbia-north-ymca-day-camp":"philaymca.org","c:parent-infant-center-summer-camp":"parentinfantcenter.org","c:philadelphia-city-rowing-camp":"philadelphiacityrowing.org","c:parks-and-rec-camps":"phila.gov","c:parks-and-rec-art-camp":"phila.gov","c:theatre-horizon-woodmere":"theatrehorizon.org","c:butchers-sew-shop-camp":"jumbula.com","c:clay-studio-camp":"theclaystudio.org","c:pafa-camp":"pafa.org","c:moore-young-artists":"moore.edu","c:school-of-rock-philadelphia":"schoolofrock.com","c:arden-summer-camp":"ardentheatre.org","c:camp-walnut":"coursestorm.com","c:macguffin-camps":"macguffintf.com","c:flipout-camp":"flipoutproductions.com","c:philadelphia-ballet-camps":"philadelphiaballet.org","c:movement-fishtown-summer-camp":"movementgyms.com","c:wissahickon-figure-skating":"wissskating.com","c:philadelphia-dance-academy":"philadelphiadanceacademy.com","c:legacy-tennis-camp":"legacyyte.org","c:ceo-camp-phield-house":"phieldhouse.com","c:awbury-adventures":"awbury.org","c:camp-schuylkill":"schuylkillcenter.org","c:morris-arboretum-camp":"morrisarboretum.org","c:quintessence-theatre-camp":"quintessencetheatre.org","c:project-home-summer-camp":"projecthome.org","c:ardmore-avenue-youth-camp":"aaccnow.org","c:circus-arts-camp":"phillycircus.com","c:work-to-ride-camp":"worktoride.net","c:seaport-summer-camp":"phillyseaport.org","c:taller-puertorriqueno-camp":"tallerpr.org","c:camp-tps":"tpschool.org","c:ymca-day-camps":"philaymca.org","c:summer-achievers-edey":"phila.gov","c:allens-lane-art-camp":"allenslane.org","c:nlarts-summer-camp":"nlarts.org","c:yes-and-camp":"yesandcamp.org","c:zazz-summer-camp":"zazzphilly.com","c:sawubona-summer-camp":"sawubonacreativityproject.org","c:zoomdance-camp":"zoomdance.com","c:dandelion-summer-camp":"thedandelionproject.us","c:rutabaga-naturearts":"rutabagatoylibrary.com","c:skate-the-foundry-camp":"skatethefoundry.com","c:lavner-tech-camp-upenn":"lavnercampsandprograms.com","c:philly-rock-gym-camps":"philarockgym.com","c:coco-academy-summer-camp":"cocoacademyphl.com","c:philly-pack-summer-camp":"phillypack.org","c:esf-camps":"esfcamps.com","c:skateboard-academy-rizzo-rink":"bigcartel.com","c:hawk-hill-day-camp":"hawkhilldaycamp.com","c:kids-on-12th-summer-camp":"ko12.org","c:stem-prep-summer-camp":"stempreparatory.org","c:camp-nerd-street":"nerdstreet.com","c:makom-community-camp":"makomcommunity.org","c:natural-creativity-camp":"naturalcreativity.org","c:neighborhub-summer-in-the-city":"oldpinecommunitycenter.org","c:miquon-day-camp":"miquon.org","c:waldorf-school-summer-camps":"phillywaldorf.com","c:greene-street-friends-summerfriends":"greenestreetfriends.org","c:college-settlement-day-camp":"collegesettlement.org","c:ensemble-arts-summer-arts-sessions":"ensembleartsphilly.org","c:play-on-philly-summer":"playonphilly.org","c:la-salle-steam-summer-camp":"lasalle.edu","c:drexel-young-dragons":"drexel.edu","c:riverbend-gladwyne-camp":"riverbendeec.org","c:friends-central-summer-programs":"fcsprograms.org","c:germantown-academy-summer-camps":"gacamp.org","c:abington-art-center-camps":"abingtonartcenter.org","c:penn-state-abington-summer-camps":"psu.edu","c:summerside-camps-sch":"sch.org","c:germantown-friends-summer-camps":"germantownfriends.org","c:medical-explorers":"medicalexplorers.org","c:haverford-innovation-studio":"haverford.org","c:summer-at-baldwin-day-camp":"baldwinschool.org","c:tyler-arboretum-summer-camp":"tylerarboretum.org","c:playarts-summer-camp":"playartsphilly.com","c:haverford-ymca-day-camp":"philaymca.org","c:mpfs-summer-friends":"mpfs.org","c:bala-house-montessori-summer-camp":"balahouse.org","c:northeast-family-ymca-day-camp":"philaymca.org","c:willow-grove-ymca-day-camp":"philaymca.org","c:uykq-summer-enrichment-camp":"urbanyouthkq.com","c:camp-beehive":"beehiveatbok.com","c:made-institute-summer-camp":"made-institute.com","c:camp-kef":"campkefjcc.com","c:rock-school-junior-intensive":"therockschool.org","c:main-line-art-center-camp":"mainlineart.org","c:pyo-summer-string-camp":"pyomusic.org","c:girl-scouts-shelly-ridge-day-camp":"gsep.org","c:wolf-pac-summer-theatre-camp":"wolfperformingartscenter.org","c:penn-charter-summer-camps":"penncharter.com","c:movement-callowhill-summer-camp":"movementgyms.com"}', true);
$OPS_ON = false;
$SITE = "Philly After School";
$SITE_URL = "https://staging.phillyafterschool.org";
$FROM = "contact@phillyafterschool.org";
$NAMES = json_decode('{"p:test-listing-premium":"Test Listing (Premium)","p:test-listing-free":"Test Listing (Free)","p:imagine-that-philly":"Imagine That Philly","p:nebinger-clubs":"School clubs and teams at Nebinger","p:girls-on-the-run":"Girls on the Run","p:soccer-shots-bache-martin":"Soccer Shots at Bache-Martin","p:fairmount-mountain-bike-team":"Fairmount Mountain Bike Team at Bache-Martin","p:beat-the-streets-wrestling":"Beat the Streets wrestling (middle school)","p:philadelphia-city-rowing":"Philadelphia City Rowing (middle school)","p:nebinger-arts-partners":"Arts partners and Science Olympiad at Nebinger","p:meredith-clubs":"Meredith after-school clubs","p:coppin-clubs":"School clubs and ensembles at Coppin","p:zhang-sah":"Zhang Sah","p:zhang-sah-mt-airy":"Zhang Sah (Mt. Airy)","p:jordan-family-learning-center":"Jordan Family Learning Center","p:shot-tower-rec":"Shot Tower Recreation Center","p:chew-playground":"Chew Playground","p:wharton-square-playground":"Wharton Square Playground","p:disilvestro-playground":"DiSilvestro Playground","p:francisville-rec":"Francisville Playground & Rec Center","p:clemente-playground":"Clemente Playground","p:rumph-rec":"Rumph Recreation Center","p:mount-airy-playground":"Mount Airy Playground","p:marian-anderson-rec":"Marian Anderson Recreation Center","p:capitolo-playground":"Capitolo Playground","p:markward-playground":"Markward Playground","p:philly-inmovement":"Philly InMovement: MOVE After School","p:settlement-kaleidoscope-plus":"Settlement Music School: Kaleidoscope Plus","p:philly-art-center-qv":"Philly Art Center, Queen Village","p:old-pine":"The NeighborHub","p:parent-infant-center":"Parent Infant Center After School Center","p:butchers-sew-shop":"Butcher’s Sew Shop Junior","p:mister-johns-music":"Mister John’s Music","p:music-theatre-philly":"Music Theatre Philly","p:arden-drama-school":"Arden Drama School","p:walnut-street-theatre-school":"Walnut Street Theatre School","p:coco-academy":"CoCo Academy","p:queen-and-rook":"Queen & Rook Game Cafe","p:everland-homework-club":"Homework Club at Everland","p:beehive-at-bok":"Beehive at Bok","p:dandelion-after-school":"Dandelion After School","p:code-ninjas-south-philly":"Code Ninjas (South Philly)","p:brilliant-minds":"Brilliant Minds","p:early-childhood-environment":"Early Childhood Environment","p:principal-academy":"Principal Academy","p:little-shepherds":"Little Shepherds Christian Learning Center","p:movemakers":"MoveMakers Philly","p:kids-on-12th":"Kids on 12th","p:columbus-square-rec":"Columbus Square Recreation Center","p:hawthorne-cultural-center":"Hawthorne Cultural Center","p:starr-garden-rec":"Starr Garden Recreation Center","p:palumbo-rec":"Palumbo Recreation Center","p:mighty-writers-el-futuro":"Mighty Writers El Futuro","p:free-library-leap":"Free Library LEAP","p:fleisher-art-memorial":"Fleisher Art Memorial","p:makom-community":"Makom Community","p:vare-washington-edey":"Extended Day, Extended Year at Vare-Washington","p:childs-edey":"Extended Day, Extended Year at Childs","p:vare-washington-clubs":"School clubs and teams at Vare-Washington","p:sunrise-mccall":"Sunrise of Philadelphia at McCall","p:sunrise-stanton":"Sunrise of Philadelphia at Stanton","p:mccall-clubs":"McCall clubs and teams","p:sawubona-creativity-project":"Sawubona Creativity Project","p:playarts-day-camps":"PlayArts day camps","p:philly-rock-gym-day-camps":"Philadelphia Rock Gym","p:skate-the-foundry":"Skate The Foundry","p:pafa-saturday-art":"PAFA Saturday Studio Art","p:moore-young-artists-workshop":"Moore Young Artists Workshop","p:philadelphia-museum-of-art-kids":"Philadelphia Museum of Art: Art Kids Classes","p:made-institute-sunday-sewing":"MADE Institute: Sunday Sewing","p:made-institute-after-school":"MADE Institute: After School Fashion Club","p:rock-school-for-dance":"The Rock School for Dance Education","p:koresh-school-of-dance":"Koresh School of Dance","p:school-of-philadelphia-ballet":"School of Philadelphia Ballet","p:zazz-dance":"ZAZZ","p:ics-21st-century":"21st Century Community Learning Center at Independence Charter","p:beacon-center":"Beacon Center for Children: After-School Program","p:evolve-dance":"Evolve Dance","p:martial-posture":"Martial Posture After School","p:yous-fitfulness":"Yous “Fitfulness” After-School","p:temple-music-prep-cmsp":"Temple Music Prep: Community Music Scholars","p:wissahickon-skating-club":"Wissahickon Skating Club","p:penn-ice-rink":"Penn Ice Rink","p:starfinder-saturday-soccer":"Starfinder: Saturday soccer","p:franklin-institute-pacts":"The Franklin Institute: PACTS","p:macguffin-theatre":"MacGuffin Theatre & Film Company","p:philadelphia-dance-academy":"The Philadelphia Dance Academy","p:sunrise-kirkbride":"Sunrise of Philadelphia at Kirkbride","p:sunrise-key":"Sunrise of Philadelphia at Key","p:kirkbride-clubs":"Kirkbride clubs and teams","p:sunrise-southwark":"Sunrise of Philadelphia at Southwark","p:southwark-clubs":"Southwark clubs and teams","p:stanton-clubs":"School clubs and teams at Stanton","p:marian-anderson-clubs":"School clubs and teams at Marian Anderson","p:childs-clubs":"School clubs and teams at Childs","p:bache-martin-clubs":"School clubs and teams at Bache-Martin","p:greenfield-clubs":"School clubs and teams at Greenfield","p:east-passyunk-rec":"East Passyunk Community Center","p:philadelphia-martial-arts-academy":"Philadelphia Martial Arts Academy","p:fitness-alive-south-philly":"Fitness Alive: swim lessons in South Philly","p:christian-street-ymca":"Christian Street YMCA","p:hudson-table-philadelphia":"Hudson Table","p:rizzo-rink":"Rizzo Rink","p:flips-4-kidz":"Flips 4 Kidz","p:equilibrium-dance-academy":"Equilibrium Dance Academy","p:blue-chip-flag-south-philadelphia":"Blue Chip Flag football, South Philadelphia","p:kumon-south-philadelphia":"Kumon Math & Reading Center of South Philadelphia","p:pennsport-school-of-dance":"Pennsport School of Dance","p:philly-pack":"Philly PACK","p:magic-gardens-family-jams":"Philadelphia’s Magic Gardens: Family Jams","p:phield-house":"Phield House","p:philadelphia-school-of-circus-arts":"Philadelphia School of Circus Arts","p:schuylkill-center":"The Schuylkill Center for Environmental Education","p:flipout-productions":"FlipOut Productions","p:elite-sports-factory":"Elite Sports Factory","p:movement-callowhill":"Movement Callowhill","p:the-philadelphia-school":"Camp TPS at The Philadelphia School","p:nlarts":"NLArts","p:philadelphia-youth-basketball":"Philadelphia Youth Basketball","p:awbury-arboretum":"Awbury Arboretum","p:skilladelphia":"Skilladelphia","p:philly-art-center-mt-airy":"Philly Art Center, Mt. Airy","p:philly-art-center-fairmount":"Philly Art Center (Fairmount)","p:uykq-after-care":"Urban Youth King & Queens (UYKQ) After-School","p:byers-after-school":"Russell Byers Charter School: After School Program","p:cpa-robert-morris":"Caring People Alliance at Robert Morris","p:morris-clubs":"School clubs at Robert Morris","p:water-tower-rec":"Water Tower Recreation Center","p:mastermindz-thomas":"Mastermindz Aftercare at Mastery Thomas","p:safehaven-thomas":"SafeHaven Aftercare at Mastery Thomas","p:bgc-emlen":"Boys & Girls Club at Emlen","p:emlen-clubs":"School clubs at Emlen","p:legacy-champions-on-the-rise":"LEGACY Champions on the Rise at Wright","p:sbnp-wright":"Shoot Basketballs NOT People: After School at Wright","p:zhang-sah-school-based":"Zhang Sah School-Based Programs","p:iac-edmonds":"Indochinese American Council (IAC) Afterschool at Edmonds","p:ymwic-edmonds":"Young Men and Women In Charge (YMWIC) at Edmonds","p:mander-playground":"Mander Playground","p:gathers-rec":"Gathers Recreation Center","p:happy-hollow-playground":"Happy Hollow Playground","p:ela-willard":"Early Life Academy at Willard","p:wes-willard":"WES Health: WLCAS at Willard","p:uacs-lea":"UACS After-School Program at Lea","p:safe-haven-rhoads":"Safe Haven IV at Rhoads","p:rebel-tumblers-rhoads":"Rebel Arts Movement: Rebel Tumblers at Rhoads","p:ymca-juniata-park":"YMCA OST School Program at Juniata Park","p:asas-juniata-park":"After-School All-Stars at Juniata Park","p:bgc-greenberg":"Boys & Girls Club at Greenberg","p:philly-kidz-greenberg":"Philly KiDZ Initiative at Greenberg","p:pennypack-environmental-center":"Pennypack Environmental Center: Afterschool Adventures","p:gpca-fell":"GPCA Out of School Time at Fell","p:ace-locke":"Community Council ACE Program at Locke","p:ela-richmond":"Early Life Academy at Richmond","p:ela-webster":"Early Life Academy at Webster","p:webster-clubs":"After-school clubs at Webster","p:bgc-stephen-girard":"Boys & Girls Club at Stephen Girard","p:bgc-mifflin":"Boys & Girls Club at Mifflin","p:cpa-south-bgc":"Caring People Alliance: South Philadelphia Boys & Girls Club","p:lee-cultural-center":"Lee Cultural Center","p:cohocksink-rec":"Cohocksink Recreation Center","p:ymca-dunbar":"YMCA Out of School Time at Dunbar","p:catholic-charities-cayuga":"Catholic Charities OST at Cayuga","p:catholic-charities-mayfair":"Catholic Charities OST at Mayfair","p:bgc-bayard-taylor":"Boys & Girls Club at Bayard Taylor","p:xiente-moffet":"Xiente After Care at Moffet","p:al-bustan-moffet":"Al-Bustan Drumming at Moffet","p:philly-kidz-anne-frank":"Philly KiDZ Initiative at Anne Frank","p:dendy-rec":"Dendy Recreation Center","p:hunting-park-rec":"Hunting Park Recreation Area","p:towey-playground":"Towey Playground","p:ymca-kelley":"YMCA Out of School Time at Kelley","p:ymca-gideon":"YMCA Out of School Time at Gideon","p:ymca-blaine":"YMCA Out of School Time at Blaine","p:ymca-hopkinson":"YMCA Out of School Time at Hopkinson","p:kelley-clubs":"School clubs and teams at Kelley","p:gideon-clubs":"School clubs and teams at Gideon","p:blaine-clubs":"School clubs and teams at Blaine","p:hopkinson-clubs":"School clubs and teams at Hopkinson","p:penn-alexander-clubs":"School clubs and teams at Penn Alexander","p:gpca-steel":"GPCA After School at Steel","p:steel-clubs":"School clubs and teams at Steel","p:ad-prima-clubs":"School clubs and teams at Ad Prima","p:pyn-conwell":"PYN AIM Afterschool at Conwell","p:lets-dance-conwell":"Philadelphia Ballet: Let’s Dance at Conwell","p:conwell-clubs":"School clubs and teams at Conwell","p:ecs-mya":"Episcopal Community Services: After School at MYA","p:auni-cooking-club":"AUNI after-school cooking club (Netter Center) at MYA","p:mya-clubs":"School clubs and teams at MYA","p:ace-martha-washington":"Community Council ACE Program at Martha Washington","p:ace-rhoads":"Community Council ACE Program at Rhoads","p:dance-exchange-olney":"Dance Exchange at Olney Elementary","p:martha-washington-clubs":"School clubs and teams at Martha Washington","p:playarts-afterschool":"PlayArts AfterSchool","p:fishtown-rec":"Fishtown Recreation Center","p:shissler-rec":"Shissler Recreation Center","p:stem-prep":"STEM Prep: After-School STEM","p:adaire-clubs":"School clubs and teams at Adaire","p:community-academy-clubs":"School clubs and teams at Community Academy","p:change-4-a-dollar-mastery-prep":"Change 4 A Dollar at Mastery Prep","p:mastery-prep-clubs":"School clubs and teams at Mastery Prep","p:gamp-clubs":"School clubs and teams at GAMP","p:aspira-acap-esperanza":"ASPIRA Children’s Achievement Program at Esperanza Elementary","p:aspira-hostos":"Hostos After School Program (ASPIRA)","p:hostos-clubs":"After-school sports clubs at Hostos","p:esperanza-elementary-clubs":"School clubs and teams at Esperanza Elementary","p:baywaycares-mastery-cleveland":"Baywaycares at Mastery Cleveland","p:mastery-cleveland-clubs":"School clubs and teams at Mastery Cleveland","p:asas-mcdaniel":"After-School All-Stars at McDaniel","p:brooklyn-robot-foundry-mcdaniel":"Brooklyn Robot Foundry at McDaniel","p:brooklyn-robot-foundry-fundays":"Brooklyn Robot Foundry: Foundry Fundays (East Falls)","p:sunrise-blankenburg":"Sunrise of Philadelphia at Blankenburg","p:blankenburg-clubs":"School clubs and programs at Blankenburg","p:gla-southwest-clubs":"School sports at GLA Southwest","p:hackett-clubs":"School clubs and activities at Hackett","p:uacs-hamilton":"UACS After-School Program at Hamilton","p:hamilton-clubs":"School sports and teams at Hamilton","p:christy-rec":"Christy Recreation Center","p:baywaycares-mastery-harrity":"Baywaycares at Mastery Harrity","p:mastery-harrity-clubs":"School clubs and teams at Mastery Harrity","p:right-at-school-ethel-allen":"Right At School at Dr. Ethel Allen","p:ethel-allen-clubs":"School clubs and teams at Ethel Allen","p:joshuas-academy-mastery-wister":"Joshua’s Academy at Mastery Wister","p:mastery-wister-clubs":"School clubs and teams at Mastery Wister","p:girls-inc-heston":"Girls Inc. H.Y.P.E. at Heston","p:heston-clubs":"School clubs and teams at Heston","p:sunrise-mcmichael":"Sunrise of Philadelphia at McMichael","p:sunrise-powel":"Sunrise of Philadelphia at Powel","p:mcmichael-clubs":"School clubs and programs at McMichael","p:squashsmarts":"SquashSmarts","p:miles-mack-playground":"Miles Mack Playground","p:cora-northwood":"YouthCOR at Northwood","p:northwood-clubs":"School clubs and sports at Northwood","p:uacs-comegys":"UACS After-School Program at Comegys","p:comegys-clubs":"School sports at Comegys","p:baywaycares-mastery-clymer":"Baywaycares at Mastery Clymer","p:mastery-clymer-clubs":"School clubs and teams at Mastery Clymer","p:harlem-lacrosse-olney":"Harlem Lacrosse at Olney Elementary","p:cora-olney":"CORA Services before and after care at Olney Elementary","p:ziehler-playground":"Ziehler Playground","p:sunrise-bluford":"Sunrise of Philadelphia at Bluford","p:legacy-mcclure":"LEGACY Champions on the Rise at McClure","p:belmont-academy-ost":"Belmont Academy after school (OST)","p:greener-partners-belmont-academy":"Greener Partners at Belmont Academy","p:belmont-charter-ost":"Belmont Charter after school (OST)","p:catharine-clubs":"School clubs and partners at Catharine","p:mcclure-clubs":"School clubs and partners at McClure","p:bluford-clubs":"School clubs, teams and partners at Bluford","p:mccreesh-playground":"McCreesh Playground","p:sunrise-bryant":"Sunrise of Philadelphia at Bryant","p:bryant-clubs":"School clubs and partners at Bryant","p:ecs-add-b-anderson":"Episcopal Community Services: After School at Add B. Anderson","p:add-b-anderson-clubs":"School clubs and partners at Add B. Anderson","p:ymca-rhodes":"YMCA Out of School Time at Rhodes","p:rhodes-clubs":"School clubs and teams at Rhodes","p:shuler-playground":"Shuler Playground","p:ymca-duckrey":"YMCA Out of School Time at Duckrey","p:duckrey-clubs":"School teams and after-school programs at Duckrey","p:winchester-playground":"Winchester Playground","p:ymca-potter-thomas":"YMCA Out of School Time at Potter-Thomas","p:potter-thomas-clubs":"School clubs and partners at Potter-Thomas","p:mastermindz-mastery-mann":"Mastermindz Aftercare at Mastery Mann","p:mastery-mann-clubs":"School clubs and teams at Mastery Mann","p:mastermindz-mastery-smedley":"Mastermindz Aftercare at Mastery Smedley","p:mastery-smedley-clubs":"School clubs and teams at Mastery Smedley","p:tacony-clubs":"School clubs and teams at Tacony Academy","p:north-light-kidzone":"North Light KidZone","p:dobson-clubs":"School clubs and teams at Dobson","p:roxy-after-school":"Roxy After-School Program","p:shawmont-clubs":"School clubs and partners at Shawmont","p:ymca-base-fitzpatrick":"YMCA Before & After School Enrichment at Fitzpatrick","p:pyn-fitzpatrick":"PYN AIM Afterschool at Fitzpatrick","p:fitzpatrick-clubs":"School clubs at Fitzpatrick","p:launch-philly-dick":"Launch Philly Creative Kids at William Dick","p:dick-partners":"School partners at William Dick","p:as-jenks-clubs":"School clubs at A.S. Jenks","p:cyba-basketball":"CYBA Free After School Sports Program at William Dick","p:sunrise-bregy":"Sunrise of Philadelphia at Bregy","p:bregy-clubs":"School clubs and partners at Bregy","p:launch-philly-peirce":"Launch Philly at Peirce","p:peirce-clubs":"School clubs and partners at Peirce","p:methodist-services-welsh":"Methodist Services after school at Welsh","p:welsh-partners":"School partners at Welsh","p:fell-partners":"School partners at Fell","p:pyb-mifflin":"Philadelphia Youth Basketball at Mifflin","p:bayard-taylor-partners":"School partners at Bayard Taylor","p:legacy-oec":"LEGACY Champions on the Rise at OEC","p:oec-clubs":"School clubs, teams and partners at OEC","p:legacy-pennell":"LEGACY Champions on the Rise at Pennell","p:pennell-clubs":"School clubs and partners at Pennell","p:right-at-school-prince-hall":"Right At School at Prince Hall","p:prince-hall-clubs":"School clubs and partners at Prince Hall","p:mural-arts-lamberton":"Mural Arts after school at Lamberton","p:lamberton-clubs":"School clubs and partners at Lamberton","p:yalc-ellwood":"Young Achievers Learning Center at Ellwood","p:ellwood-clubs":"School clubs at Ellwood","p:ymca-hartranft":"YMCA Out of School Time at Hartranft","p:hartranft-clubs":"School clubs and teams at Hartranft","p:sunrise-barry":"Sunrise of Philadelphia at Barry","p:barry-clubs":"School clubs and partners at Barry","p:ymca-sheppard":"YMCA Out of School Time at Sheppard","p:sheppard-clubs":"School programs at Sheppard","p:bgc-ludlow":"Boys & Girls Club at Ludlow","p:ludlow-clubs":"School clubs, teams and partners at Ludlow","p:girard-partners":"School partners at Stephen Girard","p:hackett-partners":"After-school programs the school names at Hackett","p:baywaycares-northwood":"Baywaycares at Northwood","p:green-woods-clubs":"After-school clubs and teams at Green Woods","p:sunrise-morton":"Sunrise of Philadelphia at Morton","p:morton-clubs":"School clubs and teams at Morton","p:new-foundations-paw-pals":"Paw Pals Aftercare at New Foundations","p:new-foundations-clubs":"School teams at New Foundations","p:bgc-ben-franklin":"Boys & Girls Club at Ben Franklin","p:bgc-sullivan":"Boys & Girls Club at Sullivan","p:bgc-forrest":"Boys & Girls Club at Forrest","p:methodist-services-farrell":"Methodist Services after school at Farrell","p:methodist-services-gompers":"Methodist Services after school at Gompers","p:al-bustan-farrell":"Al-Bustan Arab Arts at Farrell","p:occcda-carnell":"OCCCDA After School at Carnell","p:yalc-carnell":"Young Achievers Learning Center at Carnell","p:tarken-rec":"Tarken Recreation Center","p:carmella-playground":"Carmella Playground","p:gambrel-playground":"Gambrel Playground","p:russo-park":"Russo Park","p:ben-franklin-clubs":"School clubs and partners at Ben Franklin","p:sullivan-clubs":"School clubs and partners at Sullivan","p:farrell-clubs":"School clubs and partners at Farrell","p:forrest-clubs":"School clubs and partners at Forrest","p:carnell-clubs":"School partners at Carnell","p:bgc-solis-cohen":"Boys & Girls Club at Solis-Cohen","p:cora-jh-brown":"YouthCOR before and after care at J.H. Brown","p:jh-brown-clubs":"School clubs and teams at J.H. Brown","p:penrose-clubs":"School clubs, music and teams at Penrose","p:iac-cooke":"Indochinese American Council (IAC) Afterschool at Cooke","p:pyn-cooke":"PYN AIM Afterschool at Cooke","p:pal-tilden":"PAL Center at Tilden","p:tilden-clubs":"School clubs and teams at Tilden","p:ad-prima-overbrook-clubs":"School clubs and teams at Ad Prima Overbrook","p:beyond-basic-learning-academy":"Beyond Basic Learning Academy","p:wcs-after-school":"Wissahickon Charter After School Program","p:wcs-sports-clubs":"School sports and extracurricular activities","p:phillys-got-dance":"Philly’s Got Dance","p:action-karate-south-philly":"Action Karate South Philadelphia","p:ycca":"Young Children’s Center for the Arts (YCCA)","p:musicologie-center-city":"Musicologie Center City","p:allens-lane-art-center":"Allens Lane Art Center","p:yalc-pollock":"Young Achievers Learning Center at Pollock","p:pollock-clubs":"School after-school activities at Pollock","c:philly-inmovement-summer-camp":"Philly InMovement summer camp (summer camp)","c:northwestern-stables-summer-camp":"Northwestern Stables Summer Camp (summer camp)","c:philly-art-center":"Philly Art Center (summer camp)","c:fleisher-art-memorial-camp":"Fleisher Art Memorial (summer camp)","c:holy-child-academy-summer-camp":"Holy Child Academy Summer Camp (summer camp)","c:falcon-hill-camp-rosemont":"Falcon Hill Camp at Holy Child School at Rosemont (summer camp)","c:mister-johns-music-camp":"Mister John’s Music (summer camp)","c:fitness-alive-swim-camp":"Fitness Alive summer swim camps (summer camp)","c:music-theatre-philly-camp":"Music Theatre Philly (summer camp)","c:movemakers-camp":"MoveMakers Philly (summer camp)","c:christian-street-ymca-day-camp":"Christian Street YMCA summer camp (summer camp)","c:yous-fitfulness-summer-camp":"Yous Fitfulness & Mindfulness Summer Camp (summer camp)","c:queen-and-rook-camp":"Queen & Rook Game Cafe (summer camp)","c:west-philadelphia-ymca-day-camp":"West Philadelphia YMCA summer camp (summer camp)","c:columbia-north-ymca-day-camp":"Columbia North YMCA summer camp (summer camp)","c:parent-infant-center-summer-camp":"Parent Infant Center summer camp (summer camp)","c:philadelphia-city-rowing-camp":"Philadelphia City Rowing learn-to-row camp (summer camp)","c:parks-and-rec-camps":"Philadelphia Parks & Recreation day camps (summer camp)","c:parks-and-rec-art-camp":"Philadelphia Parks & Recreation Visual Arts Summer Camp (summer camp)","c:theatre-horizon-woodmere":"Theatre Horizon drama camp at Woodmere (summer camp)","c:butchers-sew-shop-camp":"Butcher’s Sew Shop Junior (summer camp)","c:clay-studio-camp":"The Clay Studio (summer camp)","c:pafa-camp":"PAFA summer art camp (summer camp)","c:moore-young-artists":"Moore College of Art & Design youth courses (summer camp)","c:school-of-rock-philadelphia":"School of Rock Philadelphia (summer camp)","c:arden-summer-camp":"Arden Drama School (summer camp)","c:camp-walnut":"Camp Walnut at Walnut Street Theatre (summer camp)","c:macguffin-camps":"MacGuffin Theatre & Film Company (summer camp)","c:flipout-camp":"FlipOut Productions (summer camp)","c:philadelphia-ballet-camps":"School of Philadelphia Ballet dance camps (summer camp)","c:movement-fishtown-summer-camp":"Movement Fishtown Summer Climbing Program (summer camp)","c:wissahickon-figure-skating":"Wissahickon Skating Club figure skating camp (summer camp)","c:philadelphia-dance-academy":"The Philadelphia Dance Academy (summer camp)","c:legacy-tennis-camp":"Legacy Youth Tennis community camp (summer camp)","c:ceo-camp-phield-house":"C.E.O. Camp at Phield House (summer camp)","c:awbury-adventures":"Awbury Adventures at Awbury Arboretum (summer camp)","c:camp-schuylkill":"Camp Schuylkill at the Schuylkill Center (summer camp)","c:morris-arboretum-camp":"Nature Explorers at Morris Arboretum & Gardens (summer camp)","c:quintessence-theatre-camp":"Quintessence Theatre Camp (summer camp)","c:project-home-summer-camp":"Project HOME K-8 Summer Camp (summer camp)","c:ardmore-avenue-youth-camp":"Ardmore Avenue Youth Camp (summer camp)","c:circus-arts-camp":"Philadelphia School of Circus Arts (summer camp)","c:work-to-ride-camp":"Work to Ride at Chamounix Equestrian Center (summer camp)","c:seaport-summer-camp":"Seaport Summer Camp at Independence Seaport Museum (summer camp)","c:taller-puertorriqueno-camp":"Taller Puertorriqueño (summer camp)","c:camp-tps":"Camp TPS at The Philadelphia School (summer camp)","c:ymca-day-camps":"Greater Philadelphia YMCA day camps (summer camp)","c:summer-achievers-edey":"Summer Achievers at Extended Day, Extended Year schools (summer camp)","c:allens-lane-art-camp":"Allens Lane Art Center summer art camp (summer camp)","c:nlarts-summer-camp":"NLArts summer art camp (summer camp)","c:yes-and-camp":"Yes! And… Collaborative Arts camps (summer camp)","c:zazz-summer-camp":"ZAZZ Dance & Drama (summer camp)","c:sawubona-summer-camp":"Sawubona Creativity Project (summer camp)","c:zoomdance-camp":"ZoomDance camp (summer camp)","c:dandelion-summer-camp":"The Dandelion Project summer camp (summer camp)","c:rutabaga-naturearts":"Rutabaga NatureArts summer camp (summer camp)","c:skate-the-foundry-camp":"Skate The Foundry skateboard camp (summer camp)","c:lavner-tech-camp-upenn":"Camp Tech Revolution at UPenn (Lavner) (summer camp)","c:philly-rock-gym-camps":"Philadelphia Rock Gym summer camps (summer camp)","c:coco-academy-summer-camp":"CoCo Academy (summer camp)","c:philly-pack-summer-camp":"Philly PACK (summer camp)","c:esf-camps":"ESF Camps (summer camp)","c:skateboard-academy-rizzo-rink":"The Skateboard Academy summer camp at Rizzo Rink (summer camp)","c:hawk-hill-day-camp":"Hawk Hill Day Camp at Saint Joseph’s University (Future Stars) (summer camp)","c:kids-on-12th-summer-camp":"Kids on 12th summer camp (summer camp)","c:stem-prep-summer-camp":"STEM Prep summer camp (summer camp)","c:camp-nerd-street":"Camp Nerd Street video game and esports camp (summer camp)","c:makom-community-camp":"Makom Community (summer camp)","c:natural-creativity-camp":"Creativity Camp at Natural Creativity (summer camp)","c:neighborhub-summer-in-the-city":"The NeighborHub: Summer in the City (summer camp)","c:miquon-day-camp":"Miquon Day Camp (summer camp)","c:waldorf-school-summer-camps":"Summer camps at the Waldorf School of Philadelphia (summer camp)","c:greene-street-friends-summerfriends":"SummerFriends Camp at Greene Street Friends School (summer camp)","c:college-settlement-day-camp":"Day Camp at the Summer Camps at College Settlement (summer camp)","c:ensemble-arts-summer-arts-sessions":"Ensemble Arts Philly Middle School Summer Arts Sessions (summer camp)","c:play-on-philly-summer":"Play On Philly Summer Program (summer camp)","c:la-salle-steam-summer-camp":"La Salle University STEAM Summer Enrichment Camp (summer camp)","c:drexel-young-dragons":"Young Dragons summer STEAM camps at Drexel University (summer camp)","c:riverbend-gladwyne-camp":"Riverbend summer camp at the Gladwyne Preserve (summer camp)","c:friends-central-summer-programs":"Friends’ Central Summer Programs (summer camp)","c:germantown-academy-summer-camps":"Germantown Academy Summer Camps (summer camp)","c:abington-art-center-camps":"Abington Art Center summer camps (summer camp)","c:penn-state-abington-summer-camps":"Kids and Teen College Summer Camps at Penn State Abington (summer camp)","c:summerside-camps-sch":"Summerside Camps at SCH Academy (summer camp)","c:germantown-friends-summer-camps":"Germantown Friends School Summer Camps (summer camp)","c:medical-explorers":"Medical Explorers (summer camp)","c:haverford-innovation-studio":"Haverford Summer Academy: Innovation Studio (summer camp)","c:summer-at-baldwin-day-camp":"Summer at Baldwin Day Camp (summer camp)","c:tyler-arboretum-summer-camp":"Tyler Arboretum summer camp (summer camp)","c:playarts-summer-camp":"PlayArts Summer Camp (summer camp)","c:haverford-ymca-day-camp":"Haverford YMCA summer camp (summer camp)","c:mpfs-summer-friends":"Summer Friends at Media-Providence Friends School (summer camp)","c:bala-house-montessori-summer-camp":"Bala House Montessori summer camp (summer camp)","c:northeast-family-ymca-day-camp":"Northeast Family YMCA summer camp (summer camp)","c:willow-grove-ymca-day-camp":"Willow Grove YMCA summer camp (summer camp)","c:uykq-summer-enrichment-camp":"UYKQ Summer Enrichment Camp (summer camp)","c:camp-beehive":"Beehive summer crafting camps (summer camp)","c:made-institute-summer-camp":"Made Institute Fashion Summer Camp (summer camp)","c:camp-kef":"Camp Kef at the Kaiserman JCC (summer camp)","c:rock-school-junior-intensive":"The Rock School Junior Intensive (summer camp)","c:main-line-art-center-camp":"Main Line Art Center Summer Art Camp (summer camp)","c:pyo-summer-string-camp":"PYO Music Institute Summer String Camp (summer camp)","c:girl-scouts-shelly-ridge-day-camp":"Camp Shelly Ridge day camp (Girl Scouts of Eastern Pennsylvania) (summer camp)","c:wolf-pac-summer-theatre-camp":"Wolf Performing Arts Center Summer Theatre Camp (summer camp)","c:penn-charter-summer-camps":"Penn Charter Summer Camps (summer camp)","c:movement-callowhill-summer-camp":"Movement Callowhill Summer Climbing Program (summer camp)"}', true);
$name = function ($key) use ($NAMES) { return isset($NAMES[$key]) ? $NAMES[$key] : $key . ' (no longer on the site)'; };
// Its page on Listings (step A3), or '' for one no longer on the site; and its name, linking there.
$listingHref = function ($key) use ($NAMES) { return isset($NAMES[$key]) ? '../listings/?l=' . rawurlencode($key) : ''; };
$nameLink = function ($key) use ($name, $listingHref) { $n = htmlspecialchars($name($key), ENT_QUOTES, 'UTF-8'); $u = $listingHref($key); return $u === '' ? $n : '<a href="' . $u . '">' . $n . '</a>'; };
$NAMES_AZ = $NAMES; asort($NAMES_AZ, SORT_NATURAL | SORT_FLAG_CASE);
$day = function ($t) { $d = new DateTime('@' . (int) $t); $d->setTimezone(new DateTimeZone('America/New_York')); return $d->format('M j, Y'); };
$kindName = function ($k, $waiting) { return $k === 'sponsor' ? 'Sponsored tile line' : ($k === 'offer' ? 'Offer or event line' : ($k === 'pin' ? ($waiting ? 'Kids’ Playground pin (kids see it only after going there)' : 'Kids’ Playground pin') : ($k === 'social' ? 'Social links' : ($k === 'posts' ? 'Instagram posts (parents tap to load them)' : 'In their own words')))); };
$extraLinks = function ($x) { $v = json_decode($x['body'], true); return is_array($v) ? array_values(array_filter($v, function ($u) { return is_string($u) && preg_match('~^https://~', $u); })) : array(); };
$pinText = function ($x) { if ($x['kind'] === 'social') { $v = json_decode($x['body'], true); $n = array('ig' => 'Instagram', 'fb' => 'Facebook', 'tt' => 'TikTok', 'yt' => 'YouTube'); $out = array(); foreach (is_array($v) ? $v : array() as $k => $u) $out[] = (isset($n[$k]) ? $n[$k] : $k) . ': ' . $u; return implode("
", $out); }
  if ($x['kind'] === 'posts') { $v = json_decode($x['body'], true); return is_array($v) ? implode("
", $v) : $x['body']; }
  if ($x['kind'] !== 'pin') return $x['body']; $p = json_decode($x['body'], true); if (!is_array($p)) return $x['body']; $cols = array('red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'violet', 'pink', 'gray'); return 'Name: ' . $p['n'] . "
Color: " . (isset($cols[(int) $p['c']]) ? $cols[(int) $p['c']] : '?') . "
Picture: " . $p['i']; };
$csrf = hash_hmac('sha256', 'claims-form', edit_key());
$me = ($acct = edit_account()) ? (string) $acct['email'] : (string) edit_admin();   // who applied or declined an update (step M1)
$said = isset($_GET['said']) && is_string($_GET['said']) ? substr($_GET['said'], 0, 600) : '';
// The claimed listings (Claims) and the premium ones (Premium listings), a page at a time: 10 to a page, newest
// first. A button pressed on a page comes back to it.
$PER = 10;
$PART = 'claims';
$pageN = isset($_REQUEST['page']) && is_string($_REQUEST['page']) && ctype_digit($_REQUEST['page']) ? max(1, (int) $_REQUEST['page']) : 1;
$pages = 1; $claimsShown = array(); $prem = array(); $premShown = array(); $via = array();
// The pager above and below a list: Newer, the page numbers (the first, the last and two either side of this one), Older.
function cl_pager($at, $pages, $count, $per, $anchor, $label, $tail) {
  if ($pages < 2) return '';
  $h = '<nav class="pager" aria-label="' . $label . ', by page"><p class="hint">Listings ' . (($at - 1) * $per + 1) . ' to ' . min($at * $per, $count) . ' of ' . $count . $tail . '</p><p class="pager-links">';
  if ($at > 1) $h .= '<a class="btn" href="./?page=' . ($at - 1) . '#' . $anchor . '" rel="prev">Newer</a> ';
  $last = 0;
  for ($pp = 1; $pp <= $pages; $pp++) {
    if ($pp !== 1 && $pp !== $pages && abs($pp - $at) > 2) continue;
    if ($last && $pp > $last + 1) $h .= '<span class="pager-gap" aria-hidden="true">…</span> ';
    $h .= $pp === $at ? '<span class="pager-at" aria-current="page">' . $pp . '</span> ' : '<a href="./?page=' . $pp . '#' . $anchor . '">' . $pp . '</a> ';
    $last = $pp;
  }
  if ($at < $pages) $h .= '<a class="btn" href="./?page=' . ($at + 1) . '#' . $anchor . '" rel="next">Older</a>';
  return $h . '</p></nav>';
}
$file = dirname($_SERVER['DOCUMENT_ROOT']) . '/phillyafterschool-data/groups.sqlite';
$have = is_file($file);
$handled = array(); $forms = array(); $readings = array(); $qitems = array(); $eventsNew = array(); $AP_MODE = ''; $premEvents = array();
$pending = array(); $claims = array(); $declined = array(); $edits = array(); $photosNew = array(); $photosLive = array(); $extrasNew = array(); $extrasLive = array(); $premium = array(); $asks = array(); $paid = array(); $tiles = array();
$PREMIUM = "on";
$ALWAYS = array("p:test-listing-premium");   // test listings that are premium without a payment
$HIDDEN = array("p:test-listing-premium", "p:test-listing-free");   // test listings, never on the Sponsored page
// The Sponsored page's season now (step P7): camps ("c") from January 1 to the end of April 30 in Philadelphia, after-school
// programs ("p") the rest of the year; its key ("c2027") is what the counts are kept under.
$spNow = new DateTime('now', new DateTimeZone('America/New_York')); $spKind = $spNow->format('m-d') <= '04-30' ? 'c' : 'p';
if (PHP_SAPI === 'cli-server' && (string) getenv('PAS_TEST_PUSH') !== '') { $spTest = trim((string) @file_get_contents(dirname((string) $_SERVER['DOCUMENT_ROOT']) . '/pas-test-season')); if ($spTest === 'c' || $spTest === 'p') $spKind = $spTest; }   // the local test server only
$spSeason = $spKind . $spNow->format('Y');
$photoFile = function ($id) { return dirname($_SERVER['DOCUMENT_ROOT']) . '/phillyafterschool-data/photos/' . (int) $id . '.jpg'; };
if ($have) {
  try {
    $db = new PDO('sqlite:' . $file);
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $db->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $db->exec('PRAGMA busy_timeout=3000');
    $db->exec('PRAGMA foreign_keys=ON');
    $db->query('SELECT 1 FROM claims LIMIT 1');
  } catch (Exception $e) { $have = false; }   // no database yet, or one from before claims existed
}
// A photo, shown to the owner only: this page is behind the sign-in, and a waiting photo has no public address. It is
// for someone who decides on photos (Decide); with Listings alone the page names a photo and doesn't show it.
if ($have && isset($_GET['photo'])) {
  if (!$decide) { http_response_code(403); exit; }
  $f = $photoFile($_GET['photo']);
  if (!ctype_digit((string) $_GET['photo']) || !is_file($f)) { http_response_code(404); exit; }
  header('Content-Type: image/jpeg'); header('X-Content-Type-Options: nosniff'); header('Content-Length: ' . filesize($f));
  readfile($f); exit;
}
// Tells a director what was decided. Plain text, from the site's own address. $id is which of the claims page's emails
// it is (step A2), counted for the day like the API's.
function tell($to, $subject, $text, $id) {
  global $SITE, $FROM;
  $pm = pas_postmark($SITE, $FROM, $to, $subject, $text . "\n\n" . $SITE, '', $FROM);
  if ($pm >= 0) { sent_count($id, $pm === 1); return; }
  $ok = @mail($to, '=?UTF-8?B?' . base64_encode($subject) . '?=', $text . "\n\n" . $SITE, implode("\r\n", array('From: ' . $SITE . ' <' . $FROM . '>', 'Reply-To: ' . $FROM, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8')));
  sent_count($id, $ok);
}
function sent_count($id, $ok) {
  $db = edit_db();
  if ($db === null || !is_string($id) || !preg_match('/^[a-z0-9-]{1,48}$/', $id)) return;
  try {
    $st = $db->prepare('INSERT INTO tally (k, day, n) VALUES (?, ?, 1) ON CONFLICT(k, day) DO UPDATE SET n = n + 1');
    $st->execute(array(($ok ? 'sent:' : 'failed:') . $id, (new DateTime('now', new DateTimeZone('America/New_York')))->format('Y-m-d')));
  } catch (Exception $e) { /* no tally table yet */ }
}
// The emails' words, as edited at /edit/emails/: {words} filled in, and an emptied sentence left out.
$fill = function ($s, $v) { $m = array(); foreach ($v as $k => $x) $m['{' . $k . '}'] = (string) $x; return strtr($s, $m); };
$paras = function ($p) { return implode("\n\n", array_values(array_filter($p, function ($x) { return trim($x) !== ''; }))); };
// The listing's link for a program to send its own families (kitListing()), tagged as shared by the program (step P9b).
$KIT_AT = json_decode('{"c:philly-art-center":"programs/philly-art-center-qv/?utm_source=provider#summer","c:fleisher-art-memorial-camp":"programs/fleisher-art-memorial/?utm_source=provider#summer","c:mister-johns-music-camp":"programs/mister-johns-music/?utm_source=provider#summer","c:music-theatre-philly-camp":"programs/music-theatre-philly/?utm_source=provider#summer","c:movemakers-camp":"programs/movemakers/?utm_source=provider#summer","c:queen-and-rook-camp":"programs/queen-and-rook/?utm_source=provider#summer","c:butchers-sew-shop-camp":"programs/butchers-sew-shop/?utm_source=provider#summer","c:pafa-camp":"programs/pafa-saturday-art/?utm_source=provider#summer","c:moore-young-artists":"programs/moore-young-artists-workshop/?utm_source=provider#summer","c:arden-summer-camp":"programs/arden-drama-school/?utm_source=provider#summer","c:camp-walnut":"programs/walnut-street-theatre-school/?utm_source=provider#summer","c:macguffin-camps":"programs/macguffin-theatre/?utm_source=provider#summer","c:flipout-camp":"programs/flipout-productions/?utm_source=provider#summer","c:philadelphia-ballet-camps":"programs/school-of-philadelphia-ballet/?utm_source=provider#summer","c:wissahickon-figure-skating":"programs/wissahickon-skating-club/?utm_source=provider#summer","c:philadelphia-dance-academy":"programs/philadelphia-dance-academy/?utm_source=provider#summer","c:ceo-camp-phield-house":"programs/phield-house/?utm_source=provider#summer","c:awbury-adventures":"programs/awbury-arboretum/?utm_source=provider#summer","c:camp-schuylkill":"programs/schuylkill-center/?utm_source=provider#summer","c:circus-arts-camp":"programs/philadelphia-school-of-circus-arts/?utm_source=provider#summer","c:camp-tps":"programs/the-philadelphia-school/?utm_source=provider#summer","c:nlarts-summer-camp":"programs/nlarts/?utm_source=provider#summer","c:zazz-summer-camp":"programs/zazz-dance/?utm_source=provider#summer","c:sawubona-summer-camp":"programs/sawubona-creativity-project/?utm_source=provider#summer","c:dandelion-summer-camp":"programs/dandelion-after-school/?utm_source=provider#summer","c:skate-the-foundry-camp":"programs/skate-the-foundry/?utm_source=provider#summer","c:philly-rock-gym-camps":"programs/philly-rock-gym-day-camps/?utm_source=provider#summer","c:coco-academy-summer-camp":"programs/coco-academy/?utm_source=provider#summer","c:kids-on-12th-summer-camp":"programs/kids-on-12th/?utm_source=provider#summer","c:makom-community-camp":"programs/makom-community/?utm_source=provider#summer","c:neighborhub-summer-in-the-city":"programs/old-pine/?utm_source=provider#summer"}', true);
$kitLink = function ($key) use ($SITE_URL, $KIT_AT) { return $SITE_URL . '/' . (isset($KIT_AT[$key]) ? $KIT_AT[$key] : ($key[0] === 'c' ? 'summer-camps/' : 'programs/') . substr($key, 2) . '/?utm_source=provider'); };
$REASONS = array('addr' => 'The email address you claimed with isn’t at the program’s own website, and we couldn’t confirm you work there another way.', 'said-no' => 'We checked with the program, and they told us you don’t manage this listing.', 'no-reach' => 'We couldn’t reach the program to confirm that you work with them.', 'managed' => 'The program already manages this listing, and asked us not to add anyone else.');
if ($have && $_SERVER['REQUEST_METHOD'] === 'POST') {
  $ok = isset($_POST['csrf']) && is_string($_POST['csrf']) && hash_equals($csrf, $_POST['csrf']);
  $do = isset($_POST['do']) && is_string($_POST['do']) ? $_POST['do'] : '';
  $id = isset($_POST['id']) ? (int) $_POST['id'] : 0;
  $msg = 'That didn’t go through. Try again.';
  // Every button here decides something: Decide, checked here whatever the page showed.
  if ($ok && !$decide) { $ok = false; $msg = 'Your account can see this page but not decide on it. Someone who can decide does that.'; }
  // Give a listing to an account by hand: for someone the owner knows runs it, whose address isn't at its website.
  if ($ok && $do === 'claim_grant') {
    $email = strtolower(trim(isset($_POST['email']) && is_string($_POST['email']) ? substr($_POST['email'], 0, 150) : ''));
    $key = isset($_POST['listing']) && is_string($_POST['listing']) ? $_POST['listing'] : '';
    $st = $db->prepare('SELECT id, email, first, last FROM users WHERE email = ?'); $st->execute(array($email)); $u = $st->fetch();
    if (!isset($NAMES[$key])) $msg = 'Pick a listing from the list.';
    elseif (!$u) $msg = 'No account uses that address. Ask them to create a free account on the site first, then do this again.';
    elseif ($u['first'] === '' || $u['last'] === '') $msg = 'That account has no name on it yet. Ask them to finish signing up, then do this again.';
    else {
      $st = $db->prepare('SELECT id, status FROM claims WHERE user_id = ? AND listing = ?'); $st->execute(array($u['id'], $key)); $c = $st->fetch();
      if ($c && $c['status'] === 'ok') $msg = 'They already hold that listing.';
      else {
        if ($c) $db->prepare("UPDATE claims SET status = 'ok', domain = 'by hand', decided = ? WHERE id = ?")->execute(array(time(), $c['id']));
        else $db->prepare("INSERT INTO claims (user_id, listing, status, domain, created, decided) VALUES (?, ?, 'ok', 'by hand', ?, ?)")->execute(array($u['id'], $key, time(), time()));
        try { $db->prepare('UPDATE users SET told = 2 WHERE id = ?')->execute(array($u['id'])); } catch (Exception $e) { /* a database from before that column */ }
        $n = $name($key);
        $vv = array('name' => $n, 'site' => $SITE, 'first' => $u['first']);
        tell($u['email'], $fill('You now manage {name} on {site}', $vv), $paras(array($fill('Hi {first},', $vv), $fill('We’ve given your account the listing “{name}” on {site}. It now shows as claimed. Sign in with this email address to send changes to it, say whether there’s space and see its numbers:', $vv) . "\n" . $SITE_URL . '/managers/', $fill('Once your sign-up dates are on it, here’s a line ready to paste into your next email to families:', $vv), $fill('Our sign-up dates and reminders are on our Philly After School page:', $vv) . "\n" . $kitLink($key))), 'you-now-manage-a-listing-7fa4');
        edit_did('claim_grant', $key, array('name' => $n));   // Who did what (step A4): each decision on this page is a line there, once it is done
        $msg = 'Done. ' . $u['first'] . ' ' . $u['last'] . ' now holds ' . $n . ', and they’ve been told.';
      }
    }
  }
  // A decline says why, in the words below (editable at /edit/emails/) or the owner's own.
  $whyKey = isset($_POST['why']) && is_string($_POST['why']) ? $_POST['why'] : '';
  $whyOwn = trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', isset($_POST['why_text']) && is_string($_POST['why_text']) ? mb_substr($_POST['why_text'], 0, 300) : '') ?? '');
  $why = $whyKey === 'other' ? $whyOwn : (isset($REASONS[$whyKey]) ? $REASONS[$whyKey] : '');
  if ($ok && in_array($do, array('claim_no', 'claim_remove'), true) && $why === '') { $ok = false; $msg = $whyKey === 'other' ? 'Type the reason in your own words, then decline again.' : 'Pick a reason first: it goes in the email to them.'; }
  if ($ok && in_array($do, array('claim_ok', 'claim_no', 'claim_remove'), true)) {
    $st = $db->prepare('SELECT c.id, c.listing, c.status, u.email, u.first FROM claims c JOIN users u ON u.id = c.user_id WHERE c.id = ?'); $st->execute(array($id)); $c = $st->fetch();
    if ($c) {
      $to = $do === 'claim_ok' ? 'ok' : 'declined';
      $db->prepare('UPDATE claims SET status = ?, decided = ? WHERE id = ?')->execute(array($to, time(), $id));
      $n = $name($c['listing']);
      $vv = array('name' => $n, 'site' => $SITE, 'first' => $c['first'], 'contact' => $FROM);
      if ($to === 'ok') tell($c['email'], $fill('Your claim on {name} is approved', $vv), $paras(array($fill('Hi {first},', $vv), $fill('Your claim on “{name}” at {site} is approved. The listing now shows as claimed, and you can send changes to it here:', $vv) . "\n" . $SITE_URL . '/managers/', $fill('Once your sign-up dates are on it, here’s a line ready to paste into your next email to families:', $vv), $fill('Our sign-up dates and reminders are on our Philly After School page:', $vv) . "\n" . $kitLink($c['listing']))), 'your-claim-is-approved-264d');
      else tell($c['email'], $fill('About your claim on {name}', $vv), $paras(array($fill('Hi {first},', $vv), trim($fill($do === 'claim_remove' ? 'Thanks so much for claiming “{name}” on {site}! Unfortunately, we weren’t able to confirm that you run it, so the claim has been removed for now.' : 'Thanks so much for claiming “{name}” on {site}! Unfortunately, we weren’t able to confirm that you run it, so the claim has been declined for now.', $vv) . ' ' . $why), $fill('If we got this wrong, please reach out to {contact} or just reply to this email, tell us how you’re connected to the program, and we’ll take another look.', $vv))), 'about-your-claim-when-you-1a3e');
      edit_did($do, $c['listing'], array('name' => $n));
      $msg = $to === 'ok' ? 'Approved, and they’ve been told.' : 'Done, and they’ve been told.';
    }
  } elseif ($ok && in_array($do, array('edit_done', 'edit_no'), true)) {
    // "I changed it myself" (it is on the site already: the box says so, and the manager is told it is) and Decline,
    // with the reason in the email. Each settles the update, and its reading if the queue run made one (step M1).
    $st = $db->prepare('SELECT e.id, e.listing, e.status, u.email, u.first FROM edits e JOIN claims c ON c.id = e.claim_id JOIN users u ON u.id = c.user_id WHERE e.id = ?'); $st->execute(array($id)); $x = $st->fetch();
    $whyText = trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', isset($_POST['why_text']) && is_string($_POST['why_text']) ? mb_substr($_POST['why_text'], 0, 300) : '') ?? '');
    if (!$x) $msg = 'That update isn’t here any more.';
    elseif (!in_array($x['status'], array('new', 'pr'), true)) $msg = 'That update was already settled.';
    elseif ($do === 'edit_done' && empty($_POST['sure'])) $msg = 'Is it on the site now? “I changed it myself” emails the manager that it is, so tick the box first, once it is.';
    else {
      $db->prepare('UPDATE edits SET status = ?, decided = ? WHERE id = ?')->execute(array($do === 'edit_done' ? 'done' : 'declined', time(), $id));
      cp_reading_state($db, $id, $do === 'edit_done' ? 'live' : 'declined', $me);
      try { $db->prepare("UPDATE queue_items SET state = 'closed', outcome = ?, told = -2, decided = ? WHERE id = ? AND told <= 0")->execute(array($do === 'edit_done' ? 'published' : 'declined', time(), 'e' . $id)); } catch (Exception $e) { /* no queue yet */ }
      $n = $name($x['listing']);
      $vv = array('name' => $n, 'site' => $SITE, 'first' => $x['first'], 'contact' => $FROM);
      if ($do === 'edit_done') tell($x['email'], $fill('Your change to {name} is published', $vv), $paras(array($fill('Hi {first},', $vv), $fill('The change you sent for “{name}” is on the site now. Have a look, and send another if anything is off:', $vv) . "\n" . $SITE_URL . '/managers/')), 'your-change-is-published-70e4');
      else tell($x['email'], $fill('About the change you sent for {name}', $vv), $paras(array($fill('Hi {first},', $vv), trim($fill('Thanks so much for sending a change for “{name}”! Unfortunately, we weren’t able to make it this time.', $vv) . ' ' . $whyText), $fill('Please reach out to {contact} or just reply to this email if you’d like to talk it through. We’re happy to help.', $vv))), 'about-the-change-you-sent-7073');
      edit_did($do, $x['listing'], array('name' => $n));
      $msg = $do === 'edit_done' ? 'Marked as on the site, and they’ve been told it is.' : 'Declined, and they’ve been told' . ($whyText !== '' ? ', with your reason' : '') . '.';
    }
  }
  // Apply a reading (step M1): the values the queue run read from the update, written to the listing on main as one
  // commit; Edit then apply: the same with the values from the form. Checked here whatever the page showed: Publish, an
  // update still waiting with a reading, the key, each value's shape.
  if ($ok && in_array($do, array('rb_apply', 'rb_edit_apply'), true)) {
    $st = $db->prepare('SELECT e.id, e.listing, e.status, e.body, u.email, u.first FROM edits e JOIN claims c ON c.id = e.claim_id JOIN users u ON u.id = c.user_id WHERE e.id = ?'); $st->execute(array($id)); $x = $st->fetch();
    $r = null; try { $rq = $db->prepare('SELECT * FROM edit_readings WHERE edit_id = ?'); $rq->execute(array($id)); $r = $rq->fetch() ?: null; } catch (Exception $e) { $r = null; }
    $recs = $r ? (json_decode((string) $r['records'], true) ?: array()) : array();
    if (!$push) $msg = 'Applying an update is a commit to the site, which needs Publish. Only an owner has it for now.';
    elseif (!$x || !$r) $msg = 'That update has no reading to apply.';
    elseif ($x['status'] !== 'new' || !in_array($r['state'], array('waiting', 'confirmed'), true)) $msg = 'That update was already settled.';
    elseif (!$recs) $msg = 'The run couldn’t put any of that update in a field, so there’s nothing to apply. Change the listing another way, then use “I changed it myself”.';
    elseif (!$ready) $msg = 'GitHub can’t be reached from here: the key file isn’t on the server.';
    elseif (!gh_allowed('claims-write', 20)) $msg = 'That’s a lot of changes in one hour. Wait a little and try again.';
    else {
      $was = array(); $set = array(); foreach ($recs as $rr) { $was[$rr['path']] = $rr['old']; $set[$rr['path']] = $rr['new']; }
      $bad = '';
      if ($do === 'rb_edit_apply') list($set, $bad) = cp_reading_post($x['listing'], $r, isset($_POST['f']) ? $_POST['f'] : array(), array('today' => cp_today(), 'domain' => isset($RB_DOMAINS[$x['listing']]) ? $RB_DOMAINS[$x['listing']] : '', 'hosts' => $RB_HOSTS));
      if ($bad !== '') $msg = $bad;
      else {
        $n = $name($x['listing']);
        // The told entry's words: the values in plain words, as the listing tools and a manager's yes write them (never
        // the update's free text, which can hold a name or a phone number).
        $says = implode(' ', array_map(function ($k) use ($set) { return rb_label($k) . ': ' . rtrim(rb_say($k, $set[$k]), '.') . '.'; }, array_keys($set)));
        list($rows, $commit, $bad) = cp_commit_reading($x['listing'], $n, $set, $was, mb_substr($says, 0, 1200));
        if ($bad !== '') $msg = $bad;
        else {
          $db->prepare("UPDATE edits SET status = 'done', decided = ?, pushed = ? WHERE id = ?")->execute(array(time(), json_encode(array('commit' => $commit, 'fields' => $rows), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $id));
          cp_reading_state($db, $id, 'applied', $me);
          $later = $OPS_ON && cp_tell_later($db, $id, $x['email'], $x['listing'], $n);
          if (!$later) { $vv = array('name' => $n, 'site' => $SITE, 'first' => $x['first'], 'contact' => $FROM); tell($x['email'], $fill('Your change to {name} is published', $vv), $paras(array($fill('Hi {first},', $vv), $fill('The change you sent for “{name}” is on the site now. Have a look, and send another if anything is off:', $vv) . "\n" . $SITE_URL . '/managers/'))); }
          edit_did($do, $x['listing'], array('name' => $n, 'commit' => $commit));
          $msg = 'Applied (commit ' . $commit . '): ' . implode(', ', array_map(function ($f) { return rb_label($f[0]); }, $rows)) . '. The site is publishing again: the listing changes in about ten minutes, once the build and its tests pass. ' . ($later ? 'The manager is emailed once it’s live.' : 'The manager has been told.');
        }
      }
    }
  }
  // Push a manager's update live: the fields in the form, written into data/programs.json on main as one commit, with
  // a told entry. Checked here whatever the page showed: Publish, an update still waiting, a program, the key.
  if ($ok && $do === 'edit_push') {
    $st = $db->prepare('SELECT e.id, e.listing, e.status, u.email, u.first FROM edits e JOIN claims c ON c.id = e.claim_id JOIN users u ON u.id = c.user_id WHERE e.id = ?'); $st->execute(array($id)); $x = $st->fetch();
    $was = isset($_POST['was']) && is_string($_POST['was']) ? json_decode($_POST['was'], true) : null;
    if (!$push) $msg = 'Pushing an update live is a commit to the site, which needs Publish. Only an owner has it for now.';
    elseif (!$x || $x['status'] !== 'new') $msg = 'That update was already settled.';
    elseif (substr($x['listing'], 0, 2) !== 'p:') $msg = 'Camps can’t be pushed from here yet. Change it another way, then use “Already on the site”.';
    elseif (!$ready) $msg = 'GitHub can’t be reached from here: the key file isn’t on the server.';
    elseif (!is_array($was) || !isset($was['hours'], $was['register.dates']) || !is_array($was['register.dates'])) $msg = 'That form had run out. Reload the page and try again.';
    elseif (!gh_allowed('claims-write', 20)) $msg = 'That’s a lot of pushes in one hour. Wait a little and try again.';
    else {
      list($now, $bad) = cp_from_post(isset($_POST['f']) ? $_POST['f'] : array(), !empty($was['weekend']));
      $main = $bad === '' ? cp_programs() : null;
      $p = $main ? cp_find($main[0], substr($x['listing'], 2)) : null;
      if ($bad !== '') $msg = $bad;
      elseif ($main === null) $msg = 'The listings couldn’t be read from GitHub. Try again in a minute.';
      elseif (!$p) $msg = 'This listing isn’t in data/programs.json on main (a hidden test listing, say), so it can’t be pushed from here.';
      else {
        list($recs, $bad) = cp_apply($p, $was, $now, cp_today());
        if ($bad !== '') $msg = $bad;
        else {
          $n = $name($x['listing']);
          list($put, $said, $url) = gh_put('data/programs.json', cp_json($main[0]), $main[1], 'Updates to approve: ' . $n . ', a program manager’s update, pushed live', 'main');
          if (!$put) $msg = $said;
          else {
            try { $db->exec("ALTER TABLE edits ADD COLUMN pushed TEXT NOT NULL DEFAULT ''"); } catch (Exception $e) { /* there already */ }
            $db->prepare("UPDATE edits SET status = 'done', decided = ?, pushed = ? WHERE id = ?")->execute(array(time(), json_encode(array('commit' => $said, 'fields' => $recs), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $id));
            cp_reading_state($db, $id, 'applied', $me);
            // "Your update is live" goes once the site has published it (the hourly job), never before (step M1).
            $later = $OPS_ON && cp_tell_later($db, $id, $x['email'], $x['listing'], $n);
            if (!$later) { $vv = array('name' => $n, 'site' => $SITE, 'first' => $x['first'], 'contact' => $FROM); tell($x['email'], $fill('Your change to {name} is published', $vv), $paras(array($fill('Hi {first},', $vv), $fill('The change you sent for “{name}” is on the site now. Have a look, and send another if anything is off:', $vv) . "\n" . $SITE_URL . '/managers/'))); }
            edit_did('edit_push', $x['listing'], array('name' => $n, 'commit' => $said));
            $msg = 'Pushed live (commit ' . $said . '): ' . implode(', ', array_map(function ($r) { return CP_LABELS[$r[0]]; }, $recs)) . '. The site is publishing again: the listing changes in about ten minutes, once the build and its tests pass. ' . ($later ? 'The manager is emailed once it’s live.' : 'The manager has been told.');
          }
        }
      }
    }
  }
  if ($ok && in_array($do, array('photo_ok', 'photo_no'), true)) {
    try {
      $st = $db->prepare('SELECT p.*, u.email, u.first FROM photos p JOIN claims c ON c.id = p.claim_id JOIN users u ON u.id = c.user_id WHERE p.id = ?'); $st->execute(array($id)); $x = $st->fetch();
      if ($x) {
        $n = $name($x['listing']);
        if ($do === 'photo_ok') {
          // one photo a listing, and one logo; a premium listing keeps the photos it already has, up to six
          $kind = isset($x['kind']) ? $x['kind'] : 'photo';
          $isPrem = false; try { $pq = $db->prepare('SELECT 1 FROM premium WHERE listing = ?'); $pq->execute(array($x['listing'])); $isPrem = $PREMIUM !== 'off' && ((bool) $pq->fetchColumn() || in_array($x['listing'], $ALWAYS, true)); } catch (Exception $e) { $isPrem = false; }
          if ($isPrem && $kind === 'photo') {
            $keep = $db->prepare("SELECT id FROM photos WHERE listing = ? AND kind = 'photo' AND status = 'ok' AND id != ? ORDER BY id DESC"); $keep->execute(array($x['listing'], $id));
            foreach (array_slice($keep->fetchAll(PDO::FETCH_COLUMN), 5) as $old) { $db->prepare("UPDATE photos SET status = 'declined', decided = ? WHERE id = ?")->execute(array(time(), (int) $old)); @unlink($photoFile((int) $old)); }
          } else {
            try { $db->prepare("UPDATE photos SET status = 'declined', decided = ? WHERE listing = ? AND kind = ? AND status = 'ok' AND id != ?")->execute(array(time(), $x['listing'], $kind, $id)); }
            catch (Exception $e) { $db->prepare("UPDATE photos SET status = 'declined', decided = ? WHERE listing = ? AND status = 'ok' AND id != ?")->execute(array(time(), $x['listing'], $id)); }
          }
          $db->prepare("UPDATE photos SET status = 'ok', decided = ? WHERE id = ?")->execute(array(time(), $id));
          // no email: the manager sees it on the listing and in their listing tools
          edit_did('photo_ok', $x['listing'], array('name' => $n, 'thing' => $kind === 'logo' ? 'a logo' : 'a photo'));
          $msg = 'Published. No email goes to the manager: it shows in their listing tools.';
        } else {
          $was = $x['status'];
          $db->prepare("UPDATE photos SET status = 'declined', decided = ? WHERE id = ?")->execute(array(time(), $id));
          @unlink($photoFile($id));
          // no email: the photo just doesn't show on the listing
          edit_did($was === 'ok' ? 'photo_off' : 'photo_no', $x['listing'], array('name' => $n, 'thing' => isset($x['kind']) && $x['kind'] === 'logo' ? 'a logo' : 'a photo'));
          $msg = $was === 'ok' ? 'Taken down.' : 'Declined.';
        }
      }
    } catch (Exception $e) { /* a database from before photos: nothing to do */ }
  }
  // A tile taken off the Sponsored page for this season, or put back (step P7). The listing stays premium; nobody is
  // emailed.
  if ($ok && in_array($do, array('tile_off', 'tile_on'), true)) {
    $tile = isset($_POST['tile']) && is_string($_POST['tile']) ? $_POST['tile'] : '';
    try {
      if ($do === 'tile_off') { $db->prepare("INSERT INTO sponsored (listing, season, status, paid, until, event) VALUES (?, ?, 'off', ?, 0, '') ON CONFLICT(listing, season) DO UPDATE SET status = 'off', paid = excluded.paid")->execute(array($tile, $spSeason, time())); $msg = 'The tile is off the Sponsored page for this season. The listing is still premium, and nobody was emailed.'; }
      else { $db->prepare('DELETE FROM sponsored WHERE listing = ? AND season = ?')->execute(array($tile, $spSeason)); $msg = 'The tile is back on the Sponsored page.'; }
      if (isset($NAMES[$tile])) edit_did($do, $tile, array('name' => $name($tile)));
    } catch (Exception $e) { $msg = 'That didn’t go through. Try again.'; }
  }
  // Premium: which listings are, and what their managers wrote.
  if ($ok && $PREMIUM !== 'off' && in_array($do, array('premium_on', 'premium_off'), true)) {
    try {
      $st = $db->prepare("SELECT c.listing, u.email, u.first FROM claims c JOIN users u ON u.id = c.user_id WHERE c.id = ? AND c.status = 'ok'"); $st->execute(array($id)); $c = $st->fetch();
      if ($c) {
        $n = $name($c['listing']);
        if ($do === 'premium_on') {
          $db->prepare('INSERT OR IGNORE INTO premium (listing, since) VALUES (?, ?)')->execute(array($c['listing'], time()));
          // A payment through Stripe that was held because nobody held the claim then (step P7) is attached now, so a
          // cancellation or a failed renewal in Stripe reaches this listing.
          $held = null; try { $hq = $db->prepare("SELECT * FROM stripe_events WHERE state = 'held' AND what = 'premium' AND why = 'no-claim' AND listing = ? ORDER BY created DESC LIMIT 1"); $hq->execute(array($c['listing'])); $held = $hq->fetch(); } catch (Exception $e) { $held = null; }
          if ($held) {
            $db->prepare("UPDATE premium SET via = 'stripe', customer = ?, sub = ?, ends = 0, unpaid = 0 WHERE listing = ?")->execute(array($held['customer'], $held['sub'], $c['listing']));
            try { $db->prepare('UPDATE premium SET events = 1 WHERE listing = ?')->execute(array($c['listing'])); } catch (Exception $e) { /* a database from before events (step B1) */ }
            $db->prepare("UPDATE stripe_events SET state = 'done', why = 'by-hand', decided = ? WHERE id = ?")->execute(array(time(), $held['id']));
          }
          $vv = array('name' => $n, 'site' => $SITE, 'first' => $c['first']);
          tell($c['email'], $fill('{name} now has a premium listing', $vv), $paras(array($fill('Hi {first},', $vv), $fill('“{name}” on {site} now has the premium tools: up to six photos and a logo, a section in your own words, an offer or event line, a button parents can use to send you a question, fuller numbers, and a flyer to print. You’ll find them under your listing here:', $vv) . "
" . $SITE_URL . '/managers/')), 'a-premium-listing-e2e3');
          edit_did('premium_on', $c['listing'], array('name' => $n));
          $msg = 'It’s premium now, and its manager has been told.' . ($held ? ' Its held payment through Stripe is attached to it.' : '');
        } else {
          $db->prepare('DELETE FROM premium WHERE listing = ?')->execute(array($c['listing']));
          edit_did('premium_off', $c['listing'], array('name' => $n));
          $msg = 'Premium is off for that listing. What its manager added is kept, and hidden.';
        }
      } elseif ($do === 'premium_off' && isset($_POST['listing']) && is_string($_POST['listing'])) {
        // From Premium listings: a listing still premium after its claim was taken away has no claim to name. Nobody
        // holds it, so nobody is emailed.
        $st = $db->prepare('DELETE FROM premium WHERE listing = ?'); $st->execute(array($_POST['listing']));
        if ($st->rowCount()) { edit_did('premium_off', $_POST['listing'], array('name' => $name($_POST['listing']))); $msg = 'Premium is off for that listing. Nobody held its claim, so nobody was told.'; }
      }
    } catch (Exception $e) { $msg = 'That didn’t go through: the database isn’t ready for premium yet. Open the site once and try again.'; }
  }
  // "Events: up to 10" (step B1), beside Make it premium: a listing whose premium is paid for another way than through
  // Stripe (which sets it by itself) can have several events up at once. Never a free program's no-charge premium.
  if ($ok && $PREMIUM !== 'off' && in_array($do, array('events_on', 'events_off'), true)) {
    try {
      $st = $db->prepare("SELECT c.listing FROM claims c WHERE c.id = ? AND c.status = 'ok'"); $st->execute(array($id)); $c = $st->fetch();
      $up = $db->prepare("UPDATE premium SET events = ? WHERE listing = ? AND via != 'free'"); $up->execute(array($do === 'events_on' ? 1 : 0, $c ? $c['listing'] : ''));
      if ($c && $up->rowCount()) edit_did($do, $c['listing'], array('name' => $name($c['listing']), 'n' => 10));
      $msg = !$c || !$up->rowCount() ? 'Only a listing with paid premium can have several events up at once.' : ($do === 'events_on' ? $name($c['listing']) . ' can have up to 10 events up at once now. Nobody was emailed.' : $name($c['listing']) . ' is back to one event at a time. The ones it has up stay up.');
    } catch (Exception $e) { $msg = 'That didn’t go through: the database isn’t ready for events yet. Open the site once and try again.'; }
  }
  if ($ok && $PREMIUM !== 'off' && in_array($do, array('extra_ok', 'extra_no'), true)) {
    try {
      $st = $db->prepare('SELECT e.id, e.listing, e.kind, e.status, u.email, u.first FROM extras e JOIN claims c ON c.id = e.claim_id JOIN users u ON u.id = c.user_id WHERE e.id = ?'); $st->execute(array($id)); $x = $st->fetch();
      if ($x) {
        $n = $name($x['listing']); $what = $x['kind'] === 'sponsor' ? 'sponsored tile’s line' : ($x['kind'] === 'offer' ? 'offer line' : ($x['kind'] === 'pin' ? 'Kids’ Playground pin' : ($x['kind'] === 'social' ? 'social links' : ($x['kind'] === 'posts' ? 'Instagram posts' : 'section in your own words')))); $are = $x['kind'] === 'social' || $x['kind'] === 'posts' ? 'are' : 'is';
        $thing = array('sponsor' => 'its sponsored tile’s line', 'offer' => 'an offer line', 'pin' => 'a Kids’ Playground pin', 'social' => 'social links', 'posts' => 'Instagram posts'); $thing = isset($thing[$x['kind']]) ? $thing[$x['kind']] : 'words of its own';   // for Who did what: which part, never what it says
        if ($do === 'extra_ok') {
          $db->prepare("DELETE FROM extras WHERE listing = ? AND kind = ? AND status = 'ok' AND id != ?")->execute(array($x['listing'], $x['kind'], $id));   // the newer one takes its place
          $db->prepare("UPDATE extras SET status = 'ok', decided = ? WHERE id = ?")->execute(array(time(), $id));
          // no email: the manager sees it on the listing and in their listing tools
          edit_did('extra_ok', $x['listing'], array('name' => $n, 'thing' => $thing));
          $msg = 'Published. No email goes to the manager: it shows in their listing tools.';
        } else {
          $was = $x['status'];
          $db->prepare("UPDATE extras SET status = 'declined', decided = ? WHERE id = ?")->execute(array(time(), $id));
          // no email: their listing tools say it wasn't published, and what it should be
          edit_did($was === 'ok' ? 'extra_off' : 'extra_no', $x['listing'], array('name' => $n, 'thing' => $thing));
          $msg = $was === 'ok' ? 'Taken down.' : 'Declined.';
        }
      }
    } catch (Exception $e) { /* a database from before premium: nothing to do */ }
  }
  // A button pressed on the Needs-you page (edit/needs/), or on a listing's own page (edit/listings/, step A3), goes back
  // there with the message.
  $back = isset($_POST['back']) && is_string($_POST['back']) ? $_POST['back'] : '';
  header('Location: ' . ($back === 'needs' ? '../needs/?' : (isset($NAMES[$back]) ? '../listings/?l=' . rawurlencode($back) . '&' : './?' . ($pageN > 1 ? 'page=' . $pageN . '&' : ''))) . 'said=' . rawurlencode($msg), true, 303);
  exit;
}
if ($have) {
  $all = $db->query('SELECT c.id, c.listing, c.status, c.domain, c.created, u.email, u.first, u.last FROM claims c JOIN users u ON u.id = c.user_id ORDER BY c.id DESC')->fetchAll();
  foreach ($all as $c) { if ($c['status'] === 'pending') $pending[] = $c; elseif ($c['status'] === 'ok') $claims[] = $c; else $declined[] = $c; }
  // Waiting: not settled yet, or on its way to the site (a manager's yes, or the listing tools' pull request), each with its
  // reading (step M1) and its queue item, for the line that says where it stands.
  $edits = $db->query("SELECT e.id, e.listing, e.body, e.link, e.created, e.status, e.decided, u.email, u.first, u.last FROM edits e JOIN claims c ON c.id = e.claim_id JOIN users u ON u.id = c.user_id WHERE e.status IN ('new', 'pr', 'sending') ORDER BY e.id")->fetchAll();
  try { foreach ($db->query('SELECT * FROM edit_readings') as $r) $readings[(int) $r['edit_id']] = $r; } catch (Exception $e) { /* a database from before step M1 */ }
  try { foreach ($db->query("SELECT id, state, outcome, reason FROM queue_items WHERE substr(id, 1, 1) = 'e'") as $r) $qitems[$r['id']] = $r; } catch (Exception $e) { /* no queue yet */ }
  // Updates settled in the last 90 days, newest first, so what a manager asked for stays on this page once it's done.
  try {
    $ecols = array(); foreach ($db->query('PRAGMA table_info(edits)')->fetchAll() as $col) $ecols[] = $col['name'];
    $handled = $db->query("SELECT e.id, e.listing, e.body, e.link, e.status, e.decided, " . (in_array('pushed', $ecols, true) ? 'e.pushed' : "'' AS pushed") . ", u.email, u.first, u.last FROM edits e JOIN claims c ON c.id = e.claim_id JOIN users u ON u.id = c.user_id WHERE e.status IN ('done', 'declined', 'fixed') AND e.decided > " . (time() - 90 * 86400) . (in_array('kind', $ecols, true) ? " AND e.kind = ''" : '') . " ORDER BY e.decided DESC LIMIT 40")->fetchAll();
  } catch (Exception $e) { $handled = array(); }
  // The form under each waiting update, for someone who can push it: the program's fields as main has them. Camps have
  // no "told" entries yet, so they aren't pushed from here (step M2).
  if ($push && $ready) foreach ($edits as $x) {
    if ($x['status'] !== 'new' || isset($readings[(int) $x['id']])) continue;   // on its way, or applied from its reading
    if (substr($x['listing'], 0, 2) !== 'p:') { $forms[(int) $x['id']] = 'camp'; continue; }
    $main = cp_programs();
    if ($main === null) { $forms[(int) $x['id']] = 'unread'; continue; }
    $p = cp_find($main[0], substr($x['listing'], 2));
    $forms[(int) $x['id']] = $p ? cp_view($p) : 'missing';
  }
  try {
    foreach ($db->query("SELECT p.*, u.email, u.first, u.last FROM photos p JOIN claims c ON c.id = p.claim_id JOIN users u ON u.id = c.user_id WHERE p.status != 'declined' AND c.status = 'ok' ORDER BY p.id") as $x) { if (!is_file($photoFile($x['id']))) continue; if ($x['status'] === 'new') $photosNew[] = $x; else $photosLive[] = $x; }
  } catch (Exception $e) { /* a database from before photos */ }
  // The Sponsored page's tiles now (step P7): listings whose premium is on, paid through Stripe or made by hand (not a free
  // program's no-charge premium), of the season's kind,
  // with a claim that stands, and their counts; the ones taken off for the season too, to put back.
  try {
    $tq = $db->prepare("SELECT p.listing, p.since, EXISTS (SELECT 1 FROM sponsored s WHERE s.listing = p.listing AND s.season = ? AND s.status = 'off') AS off FROM premium p WHERE p.via IN ('stripe', 'hand') AND (p.ends = 0 OR p.ends > ?) AND (p.unpaid = 0 OR p.unpaid > ?) AND substr(p.listing, 1, 1) = ? AND EXISTS (SELECT 1 FROM claims c WHERE c.listing = p.listing AND c.status = 'ok') ORDER BY p.since");
    $tq->execute(array($spSeason, time(), time() - 7 * 86400, $spKind));
    $hq = $db->prepare('SELECT k, COALESCE(SUM(n), 0) AS n FROM sponsored_hits WHERE listing = ? AND season = ? GROUP BY k');
    foreach ($tq->fetchAll() as $x) {
      if (in_array($x['listing'], $HIDDEN, true) || !isset($NAMES[$x['listing']])) continue;
      $hq->execute(array($x['listing'], $spSeason)); $n = array('view' => 0, 'click' => 0); foreach ($hq->fetchAll() as $h) $n[$h['k']] = (int) $h['n'];
      $x['views'] = $n['view']; $x['clicks'] = $n['click']; $x['off'] = (int) $x['off'] === 1;
      $tiles[] = $x;
    }
  } catch (Exception $e) { /* a database from before the Sponsored page */ }
  if ($PREMIUM !== 'off') try {
    foreach ($db->query('SELECT listing, since FROM premium ORDER BY since DESC, rowid DESC') as $x) $premium[$x['listing']] = (int) $x['since'];   // newest first; the same second, the later one first
    // How each is paid for (step P7), for the Premium column: through Stripe, at no charge for a free program, or by hand,
    // and whether it is cancelled or a renewal failed. A row past its end is left out, as the rest of the site does.
    try { foreach ($db->query('SELECT listing, via, ends, unpaid FROM premium') as $x) {
      if (((int) $x['ends'] > 0 && (int) $x['ends'] <= time()) || ((int) $x['unpaid'] > 0 && (int) $x['unpaid'] <= time() - 7 * 86400)) { unset($premium[$x['listing']]); continue; }
      $via[$x['listing']] = (string) $x['via'];
      $paid[$x['listing']] = ($x['via'] === 'stripe' ? 'paid through Stripe' : ($x['via'] === 'free' ? 'free program, no charge' : 'made premium by hand'))
        . ((int) $x['ends'] > 0 ? ', ends ' . $day((int) $x['ends']) : '') . ((int) $x['unpaid'] > 0 ? ', a payment failed ' . $day((int) $x['unpaid']) : '');
    } } catch (Exception $e) { /* a database from before payments through Stripe */ }
    try { foreach ($db->query('SELECT listing, events FROM premium') as $x) $premEvents[$x['listing']] = (int) $x['events'] === 1; } catch (Exception $e) { /* a database from before events */ }
    try { foreach ($db->query('SELECT claim_id, plan, created FROM premium_asks') as $x) $asks[(int) $x['claim_id']] = $x; } catch (Exception $e) { /* a database from before sign-ups */ }
    $today = (new DateTime('now', new DateTimeZone('America/New_York')))->format('Y-m-d');
    foreach ($db->query("SELECT e.id, e.listing, e.kind, e.body, e.until, e.status, e.created, u.email, u.first, u.last FROM extras e JOIN claims c ON c.id = e.claim_id JOIN users u ON u.id = c.user_id WHERE e.status != 'declined' AND c.status = 'ok' ORDER BY e.id") as $x) {
      if ($x['status'] === 'new') $extrasNew[] = $x; elseif ($x['kind'] !== 'offer' || $x['until'] >= $today) $extrasLive[] = $x;
    }
  } catch (Exception $e) { /* a database from before premium: it is made the next time anyone opens the site */ }
  // Premium listings: every listing whose premium is on now, newest first, with the claim that stands on it (the newest,
  // if one does), and its tile on the Sponsored page this season or why it has none. A test listing that is always
  // premium counts once it is claimed.
  if ($PREMIUM !== 'off') {
    $tileBy = array(); foreach ($tiles as $x) $tileBy[$x['listing']] = $x;
    $claimBy = array(); foreach ($claims as $c) if (!isset($claimBy[$c['listing']])) $claimBy[$c['listing']] = $c;
    $since = $premium; foreach ($ALWAYS as $k) if (isset($claimBy[$k]) && !isset($since[$k])) $since[$k] = (int) $claimBy[$k]['created'];
    arsort($since);
    foreach ($since as $k => $t) {
      $always = in_array($k, $ALWAYS, true);
      $why = '';
      if (!isset($tileBy[$k])) {
        if ($always || in_array($k, $HIDDEN, true)) $why = 'None: a test listing.';
        elseif (isset($via[$k]) && $via[$k] === 'free') $why = 'None: a free program’s no-charge premium.';
        elseif (substr($k, 0, 1) !== $spKind) $why = substr($k, 0, 1) === 'c' ? 'Not this season: camps have tiles January 1 to April 30.' : 'Not this season: after-school programs have tiles May 1 to December 31.';
        elseif (!isset($claimBy[$k])) $why = 'None while nobody holds the claim.';
        else $why = 'None.';
      }
      $prem[] = array('listing' => $k, 'since' => (int) $t, 'always' => $always, 'claim' => isset($claimBy[$k]) ? $claimBy[$k] : null, 'tile' => isset($tileBy[$k]) ? $tileBy[$k] : null, 'why' => $why);
    }
  }
}
// The page shown: the claimed listings, or the premium ones.
$pages = max(1, (int) ceil(($PART === 'premium' ? count($prem) : count($claims)) / $PER)); if ($pageN > $pages) $pageN = $pages;
$claimsShown = array_slice($claims, ($pageN - 1) * $PER, $PER);
$premShown = array_slice($prem, ($pageN - 1) * $PER, $PER);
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
<title>Staging: Claims | Philly After School</title>
<meta name="description" content="Claims on listings, and every claimed listing.">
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
  <details class="adm-menu"><summary>Menu</summary><nav aria-label="Admin pages"><?php echo admin_side('edit/claims/', '../'); ?></nav></details>
  <nav class="adm-acct" aria-label="The site and your account"><a href="../../">View the site</a><a href="../../profile/">My Profile</a><a href="../?out=1">Sign out</a></nav>
</header>
<div class="adm-frame">
  <nav class="adm-side" aria-label="Admin pages"><?php echo admin_side('edit/claims/', '../'); ?></nav>
  <main class="adm-main" id="adm-page" tabindex="-1">
    <div class="adm-head">
    <h1>Claims</h1>
    <p class="lede">The claims waiting for your yes, and every claimed listing with its premium. Premium listings and what managers send have their own pages in the Admin menu.</p>
    </div>
<?php if (edit_signed_in()) { $pasTeam = array(); foreach (edit_pages() as $pasP) $pasTeam[] = $pasP[0]; if ($pasTeam) echo '<script>try{localStorage.removeItem("pas-admin");localStorage.setItem("pas-team",' . json_encode(implode(',', $pasTeam)) . ')}catch(e){}</script>'; } ?>
<div class="prose stats claims-page">
<?php if ($said !== '') { ?><p class="flag"><?php echo htmlspecialchars($said, ENT_QUOTES, 'UTF-8'); ?></p><?php } ?>
<?php if (!$have) { ?>
  <div class="panel"><p>Nobody has claimed a listing yet.</p></div>
<?php } else { ?>
<?php if (!$decide) { ?>
  <p class="hint" id="claims-read-only">Your account sees which listings are claimed and what is waiting, with no buttons. Who sent each one, and deciding it, are for someone who can decide.</p>
<?php } ?>

  <h2>Waiting for <?php echo $decide ? 'your' : 'a'; ?> yes (<?php echo count($pending); ?>)</h2>
  <?php if (!$pending) { ?><p class="hint">Nothing waiting. A claim only lands here when the listing’s website is one many people share (the city, the school district, a university, a booking site).</p><?php } ?>
  <?php foreach ($pending as $c) { ?><div class="panel">
    <h3><?php echo $nameLink($c["listing"]); ?></h3>
    <?php if ($decide) { ?><p><?php echo htmlspecialchars($c["first"] . " " . $c["last"], ENT_QUOTES, 'UTF-8'); ?> &lt;<?php echo htmlspecialchars($c["email"], ENT_QUOTES, 'UTF-8'); ?>&gt; asked on <?php echo htmlspecialchars($day($c["created"]), ENT_QUOTES, 'UTF-8'); ?>. Their address is at <b><?php echo htmlspecialchars($c["domain"], ENT_QUOTES, 'UTF-8'); ?></b>, the same as the listing’s website, but that address is shared.</p>
    <form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo htmlspecialchars($csrf, ENT_QUOTES, 'UTF-8'); ?>"><input type="hidden" name="id" value="<?php echo (int) $c["id"]; ?>"><input type="hidden" name="page" value="<?php echo (int) $pageN; ?>"><button class="btn primary" type="submit" name="do" value="claim_ok">Approve the claim</button></form>
    <form method="post" action="./" class="actions decline-why"><input type="hidden" name="csrf" value="<?php echo htmlspecialchars($csrf, ENT_QUOTES, 'UTF-8'); ?>"><input type="hidden" name="id" value="<?php echo (int) $c["id"]; ?>"><input type="hidden" name="page" value="<?php echo (int) $pageN; ?>"><select name="why" required aria-label="Why"><option value="">Why? It goes in the email</option><option value="addr">Their address isn’t at the program’s website</option><option value="said-no">The program said no</option><option value="no-reach">We couldn’t reach the program</option><option value="managed">The program already manages it</option><option value="other">Other: type it</option></select><input type="text" name="why_text" maxlength="300" placeholder="Your own words, if Other" aria-label="Your own words"><button class="btn" type="submit" name="do" value="claim_no">Decline</button></form><?php } else { ?><p class="hint">A claim, sent <?php echo htmlspecialchars($day($c["created"]), ENT_QUOTES, 'UTF-8'); ?>. Waiting for a yes.</p><?php } ?>
  </div><?php } ?>

  <h2 id="claimed">Claimed listings (<?php echo count($claims); ?>)</h2>
  <p class="hint" id="test-listings">Your test listings, hidden from the rest of the site: <a href="../../programs/test-listing-premium/">Test Listing (Premium)</a> (claimed with an address at phillyafterschool.org, always premium) and <a href="../../programs/test-listing-free/">Test Listing (Free)</a> (claimed with an address at joshsilverbauer.com).</p>
  <?php if (!$claims) { ?><p class="hint">None yet.</p><?php } else { ?>
  <?php echo cl_pager($pageN, $pages, count($claims), $PER, 'claimed', 'Claimed listings', ', newest claim first.'); ?>
  <ol class="cl-list cl-claims<?php echo $decide ? ' cl-decide' : ''; ?>" aria-labelledby="claimed">
    <li class="cl-head" aria-hidden="true"><span>Listing</span><?php if ($decide) { ?><span>Who</span><?php } ?><span>Claimed</span><span>Premium</span><?php if ($decide) { ?><span></span><?php } ?></li>
    <?php foreach ($claimsShown as $c) { $byHand = isset($c["domain"]) && $c["domain"] === 'by hand'; ?><li class="cl-row">
      <div class="cl-cell cl-name"><span class="cl-k">Listing</span><b><?php echo $nameLink($c["listing"]); ?></b></div>
      <?php if ($decide) { ?><div class="cl-cell cl-who"><span class="cl-k">Who</span><?php echo htmlspecialchars($c["first"] . " " . $c["last"], ENT_QUOTES, 'UTF-8'); ?><span class="hint cl-mail"><?php echo htmlspecialchars($c["email"], ENT_QUOTES, 'UTF-8'); ?></span></div><?php } ?>
      <div class="cl-cell cl-since"><span class="cl-k">Claimed</span><?php echo htmlspecialchars($day($c["created"]), ENT_QUOTES, 'UTF-8'); ?><?php if ($byHand) { ?><span class="hint">given by hand</span><?php } ?></div>
      <div class="cl-cell cl-prem"><span class="cl-k">Premium</span><?php if (in_array($c["listing"], $ALWAYS, true)) { ?><b>Premium</b><span class="hint">always: a test listing</span><?php } elseif (isset($premium[$c["listing"]])) { ?><b>Premium</b><span class="hint">since <?php echo htmlspecialchars($day($premium[$c["listing"]]), ENT_QUOTES, 'UTF-8'); ?><?php if (isset($paid[$c["listing"]])) { ?> · <?php echo htmlspecialchars($paid[$c["listing"]], ENT_QUOTES, 'UTF-8'); ?><?php } ?></span><?php if ($decide) { ?><?php if (isset($via[$c["listing"]]) && $via[$c["listing"]] === 'free') { ?><span class="hint">Events: one at a time</span><?php } else { ?><span class="hint">Events: <?php echo !empty($premEvents[$c["listing"]]) ? 'up to 10' : 'one at a time'; ?></span><?php if (!empty($premEvents[$c["listing"]])) { ?><form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo htmlspecialchars($csrf, ENT_QUOTES, 'UTF-8'); ?>"><input type="hidden" name="id" value="<?php echo (int) $c["id"]; ?>"><input type="hidden" name="page" value="<?php echo (int) $pageN; ?>"><button class="btn" type="submit" name="do" value="events_off">Events: back to one</button></form><?php } else { ?><form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo htmlspecialchars($csrf, ENT_QUOTES, 'UTF-8'); ?>"><input type="hidden" name="id" value="<?php echo (int) $c["id"]; ?>"><input type="hidden" name="page" value="<?php echo (int) $pageN; ?>"><button class="btn" type="submit" name="do" value="events_on">Events: up to 10</button></form><?php } ?><?php } ?><form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo htmlspecialchars($csrf, ENT_QUOTES, 'UTF-8'); ?>"><input type="hidden" name="id" value="<?php echo (int) $c["id"]; ?>"><input type="hidden" name="page" value="<?php echo (int) $pageN; ?>"><button class="btn" type="submit" name="do" value="premium_off">Turn off</button></form><?php } ?><?php } else { ?><?php if (isset($asks[(int) $c["id"]])) { ?><b>Signed up: <?php echo $asks[(int) $c["id"]]["plan"] === 'year' ? 'yearly' : 'monthly'; ?></b><span class="hint"><?php echo htmlspecialchars($day($asks[(int) $c["id"]]["created"]), ENT_QUOTES, 'UTF-8'); ?></span><?php } elseif (!$decide) { ?>Not premium<?php } ?><?php if ($decide) { ?><form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo htmlspecialchars($csrf, ENT_QUOTES, 'UTF-8'); ?>"><input type="hidden" name="id" value="<?php echo (int) $c["id"]; ?>"><input type="hidden" name="page" value="<?php echo (int) $pageN; ?>"><button class="btn" type="submit" name="do" value="premium_on">Make it premium</button></form><?php } ?><?php } ?></div>
      <?php if ($decide) { ?><details class="cl-away"><summary>Take the claim away</summary><form method="post" action="./" class="actions decline-why"><input type="hidden" name="csrf" value="<?php echo htmlspecialchars($csrf, ENT_QUOTES, 'UTF-8'); ?>"><input type="hidden" name="id" value="<?php echo (int) $c["id"]; ?>"><input type="hidden" name="page" value="<?php echo (int) $pageN; ?>"><select name="why" required aria-label="Why"><option value="">Why? It goes in the email</option><option value="addr">Their address isn’t at the program’s website</option><option value="said-no">The program said no</option><option value="no-reach">We couldn’t reach the program</option><option value="managed">The program already manages it</option><option value="other">Other: type it</option></select><input type="text" name="why_text" maxlength="300" placeholder="Your own words, if Other" aria-label="Your own words"><button class="btn" type="submit" name="do" value="claim_remove">Take the claim away</button></form></details><?php } ?>
    </li><?php } ?>
  </ol>
  <?php echo cl_pager($pageN, $pages, count($claims), $PER, 'claimed', 'Claimed listings', ', newest claim first.'); ?>
  <?php } ?>
  <?php if ($decide) { ?><h2 id="grant">Give a listing to an account by hand</h2>
  <p class="hint">For someone you know runs a program whose email address isn’t at the program’s website (a Gmail address, say). They need a free account on the site first, with their name on it. The listing then shows as claimed, and they’re emailed.</p>
  <form method="post" action="./" class="g-form grant-form"><input type="hidden" name="csrf" value="<?php echo htmlspecialchars($csrf, ENT_QUOTES, 'UTF-8'); ?>">
    <label for="grant-email">Their account’s email address</label><input id="grant-email" type="email" name="email" required autocomplete="off" maxlength="150">
    <label for="grant-listing">The listing</label><select id="grant-listing" name="listing" required><option value="">Choose a listing</option><?php foreach ($NAMES_AZ as $k => $n) { ?><option value="<?php echo htmlspecialchars($k, ENT_QUOTES, 'UTF-8'); ?>"><?php echo htmlspecialchars($n, ENT_QUOTES, 'UTF-8'); ?></option><?php } ?></select>
    <div class="actions"><button class="btn primary" type="submit" name="do" value="claim_grant">Give them the listing</button></div>
  </form><?php } ?>
  <?php if ($declined) { ?><h2>Declined or taken away (<?php echo count($declined); ?>)</h2>
  <ul><?php foreach ($declined as $c) { ?><li><?php echo $nameLink($c["listing"]); ?><?php if ($decide) { ?>: <?php echo htmlspecialchars($c["first"] . " " . $c["last"], ENT_QUOTES, 'UTF-8'); ?> &lt;<?php echo htmlspecialchars($c["email"], ENT_QUOTES, 'UTF-8'); ?>&gt; <form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo htmlspecialchars($csrf, ENT_QUOTES, 'UTF-8'); ?>"><input type="hidden" name="id" value="<?php echo (int) $c["id"]; ?>"><input type="hidden" name="page" value="<?php echo (int) $pageN; ?>"><button class="btn" type="submit" name="do" value="claim_ok">Let it stand after all</button></form><?php } ?></li><?php } ?></ul><?php } ?>
<?php } ?>
  <p><a class="btn" href="../">Back to editing</a> <a class="btn" href="../?out=1">Sign out</a></p>
</div>
  </main>
</div>
<script src="../../assets/site.js?v=284dc7e0" data-edit="{&quot;js&quot;:&quot;../../assets/edit.js?v=1646bb83&quot;,&quot;send&quot;:&quot;../../edit/send.php&quot;,&quot;home&quot;:&quot;../../edit/&quot;,&quot;contact&quot;:&quot;contact@phillyafterschool.org&quot;}" data-api="../../groups/api.php"></script>
</body>
</html>
