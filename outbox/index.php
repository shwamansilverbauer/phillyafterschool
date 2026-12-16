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



// The outbox (step S1 of the master plan; docs/staging.md), at /outbox/ on a staging copy only: every email in full, each
// notification, and each commit a page would have made (the file, the branch, the message and what would change),
// newest first, kept 14 days. It needs no sign-in: a test account's sign-in code is read here, and the staging site's
// own password is the gate. "Start over" empties the staging database and the outbox; the four test accounts are made
// again on the next request to the site.
function pas_staging_start_over() {
  $dir = pas_staging_dir();
  foreach (array('groups.sqlite', 'outbox.sqlite') as $f) foreach (array('', '-wal', '-shm', '-journal') as $x) @unlink($dir . '/' . $f . $x);
  foreach (array('photos', 'backups') as $sub) foreach ((array) @glob($dir . '/' . $sub . '/*') as $f) if (is_string($f) && is_file($f)) @unlink($f);
}
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');
header('Referrer-Policy: no-referrer');
if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'POST') {
  // only this page's own button: the browser says where the form came from
  $from = isset($_SERVER['HTTP_ORIGIN']) ? strtolower((string) parse_url((string) $_SERVER['HTTP_ORIGIN'], PHP_URL_HOST)) : '';
  if ($from !== PAS_STAGING || !isset($_POST['do']) || $_POST['do'] !== 'start-over') { http_response_code(403); echo 'Start over is a button on this page.'; exit; }
  pas_staging_start_over();
  header('Location: ./?started=1', true, 303);
  exit;
}
$e = function ($v) { return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8'); };
$links = function ($v) use ($e) { return (string) preg_replace_callback('~https?://[^\s<>"]+~', function ($m) { $u = rtrim($m[0], '.,);'); return '<a href="' . $u . '">' . $u . '</a>' . substr($m[0], strlen($u)); }, $e($v)); };
$when = function ($t) { $d = new DateTime('@' . (int) $t); $d->setTimezone(new DateTimeZone('America/New_York')); return $d->format('D M j, g:i:s a'); };
$kinds = array('email' => 'Email', 'push' => 'Notification', 'commit' => 'Commit');
$rows = array(); $one = null; $more = 0;
$id = isset($_GET['id']) && ctype_digit((string) $_GET['id']) ? (int) $_GET['id'] : 0;
$kind = isset($_GET['kind']) && is_string($_GET['kind']) && isset($kinds[$_GET['kind']]) ? $_GET['kind'] : '';
$before = isset($_GET['before']) && ctype_digit((string) $_GET['before']) ? (int) $_GET['before'] : 0;
try {
  $db = pas_outbox_db();
  $db->prepare('DELETE FROM outbox WHERE at < ?')->execute(array(time() - PAS_STAGING_KEEP_DAYS * 86400));
  if ($id) { $st = $db->prepare('SELECT * FROM outbox WHERE id = ?'); $st->execute(array($id)); $one = $st->fetch() ?: null; }
  else {
    $sql = 'SELECT id, at, kind, who, title FROM outbox WHERE 1 = 1' . ($kind !== '' ? ' AND kind = ?' : '') . ($before ? ' AND id < ?' : '') . ' ORDER BY id DESC LIMIT 51';
    $st = $db->prepare($sql); $st->execute(array_values(array_filter(array($kind, $before ?: ''), function ($x) { return $x !== ''; })));
    $rows = $st->fetchAll(); $more = count($rows) > 50; $rows = array_slice($rows, 0, 50);
  }
} catch (Exception $ex) { $rows = array(); }
// An email as it looks, on a page of its own.
if ($one && isset($_GET['html']) && $one['kind'] === 'email' && $one['html'] !== '') { echo $one['html']; exit; }
if ($id && !$one) http_response_code(404);
$meta = $one ? (json_decode((string) $one['meta'], true) ?: array()) : array();
?><!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Staging: The outbox</title>
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="../assets/site.css">
<style>
.ob{max-width:62rem;margin:0 auto;padding:1rem 1.1rem 3rem}.ob h1{margin:.6rem 0 .3rem}.ob h2{margin:1.8rem 0 .4rem}.ob table{width:100%;border-collapse:collapse}.ob td,.ob th{text-align:left;vertical-align:top;padding:.45rem .5rem;border-bottom:1px solid #D5E2F2}
.ob pre{white-space:pre-wrap;word-break:break-word;background:#F4F8FD;border:1px solid #D5E2F2;border-radius:8px;padding:.8rem;font-size:.92rem;max-height:70vh;overflow:auto}
.ob .tag{display:inline-block;font-size:.8rem;font-weight:700;border-radius:99px;padding:.1rem .55rem;background:#E6F2FF}.ob .tag.push{background:#FFF4C2}.ob .tag.commit{background:#E3F5E8}
.ob nav a{margin-right:.8rem}.ob .people li{margin:.25rem 0}.ob dl{display:grid;grid-template-columns:max-content 1fr;gap:.3rem .9rem}.ob dt{font-weight:700}.ob dd{margin:0;word-break:break-word}
</style>
</head>
<body>
<div class="staging-bar" role="note" style="background:#F3C613;color:#0B2140;font-weight:700;font-size:15px;line-height:1.35;text-align:center;padding:8px 14px;border-bottom:3px solid #0B2140">Staging: not the real site. Emails, notifications and changes go to <a href="/outbox/" style="color:inherit;text-decoration:underline">the outbox</a>.</div>
<main class="ob">
<?php if ($one) { ?>
  <p><a href="./">Back to the outbox</a></p>
  <h1><?php echo $e($kinds[$one['kind']] ?? $one['kind']); ?> #<?php echo (int) $one['id']; ?></h1>
  <dl>
    <dt>When</dt><dd><?php echo $e($when($one['at'])); ?> (New York)</dd>
    <dt><?php echo $one['kind'] === 'commit' ? 'Where' : 'To'; ?></dt><dd><?php echo $e($one['who']); ?></dd>
    <?php if ($one['kind'] === 'email') { ?>
    <dt>From</dt><dd><?php echo $e($meta['from'] ?? ''); ?></dd>
    <?php if (!empty($meta['replyTo'])) { ?><dt>Reply to</dt><dd><?php echo $e($meta['replyTo']); ?></dd><?php } ?>
    <?php if (!empty($meta['kind'])) { ?><dt>X-PAS-Kind</dt><dd><?php echo $e($meta['kind']); ?></dd><?php } ?>
    <dt>Subject</dt><dd><?php echo $e($one['title']); ?></dd>
    <?php } elseif ($one['kind'] === 'push') { ?>
    <dt>Title</dt><dd><?php echo $e($one['title']); ?></dd>
    <?php if (!empty($meta['url'])) { ?><dt>Opens</dt><dd><a href="<?php echo $e($meta['url']); ?>"><?php echo $e($meta['url']); ?></a></dd><?php } ?>
    <?php } else { ?>
    <dt>What</dt><dd><?php echo $e($one['title']); ?></dd>
    <?php if (!empty($meta['repo'])) { ?><dt>Repository</dt><dd><?php echo $e($meta['repo']); ?></dd><?php } ?>
    <?php if (!empty($meta['file'])) { ?><dt>File</dt><dd><?php echo $e($meta['file']); ?></dd><?php } ?>
    <?php if (!empty($meta['branch'])) { ?><dt>Branch</dt><dd><?php echo $e($meta['branch']); ?></dd><?php } ?>
    <dt>Request</dt><dd><code><?php echo $e(($meta['method'] ?? '') . ' ' . ($meta['path'] ?? '')); ?></code></dd>
    <?php } ?>
  </dl>
  <?php if ($one['kind'] === 'email' && $one['html'] !== '') { ?><p><a href="./?id=<?php echo (int) $one['id']; ?>&amp;html=1">See it as the email looks</a></p><?php } ?>
  <h2><?php echo $one['kind'] === 'commit' ? 'What would change' : ($one['kind'] === 'push' ? 'What it says' : 'The email'); ?></h2>
  <pre><?php echo $links($one['text']); ?></pre>
<?php } elseif ($id) { ?>
  <p><a href="./">Back to the outbox</a></p>
  <h1>Not in the outbox</h1>
  <p>It may be more than <?php echo PAS_STAGING_KEEP_DAYS; ?> days old, or the outbox was started over.</p>
<?php } else { ?>
  <h1>The outbox</h1>
  <p>This is the staging copy of the site. Everything it would have sent is here instead, and nothing left it: every email in full, every notification for a phone, and every change a page would have committed to GitHub. Kept <?php echo PAS_STAGING_KEEP_DAYS; ?> days, newest first.</p>
  <?php if (isset($_GET['started'])) { ?><p class="flag"><b>Started over.</b> The staging database and the outbox are empty. The four test accounts are made again the next time a page of the site is opened.</p>
  <script>try{fetch('../groups/api.php?action=health',{credentials:'same-origin'})}catch(e){}</script><?php } ?>
  <h2>Test accounts</h2>
  <p>Sign in on the site with one of these addresses. The sign-in code comes here, in the outbox.</p>
  <ul class="people">
  <?php foreach (pas_staging_people() as $p) { ?><li><b><?php echo $e($p['email']); ?></b>: <?php echo $e($p['about']); ?></li><?php } ?>
  </ul>
  <h2><?php echo $kind !== '' ? $e($kinds[$kind]) . 's' : 'Everything'; ?></h2>
  <nav aria-label="What to show"><a href="./">Everything</a><?php foreach ($kinds as $k => $n) { ?><a href="./?kind=<?php echo $k; ?>"><?php echo $e($n); ?>s</a><?php } ?></nav>
  <?php if (!$rows) { ?><p>Nothing yet.</p><?php } else { ?>
  <table>
    <thead><tr><th scope="col">When</th><th scope="col">What</th><th scope="col">To, or where</th><th scope="col">Subject</th></tr></thead>
    <tbody>
    <?php foreach ($rows as $r) { ?><tr data-outbox="<?php echo $e($r['kind']); ?>"><td><?php echo $e($when($r['at'])); ?></td><td><span class="tag <?php echo $e($r['kind']); ?>"><?php echo $e($kinds[$r['kind']] ?? $r['kind']); ?></span></td><td><?php echo $e($r['who']); ?></td><td><a href="./?id=<?php echo (int) $r['id']; ?>"><?php echo $e($r['title'] !== '' ? $r['title'] : '(no subject)'); ?></a></td></tr>
    <?php } ?>
    </tbody>
  </table>
  <?php if ($more) { ?><p><a href="./?<?php echo $kind !== '' ? 'kind=' . $kind . '&amp;' : ''; ?>before=<?php echo (int) end($rows)['id']; ?>">Older</a></p><?php } ?>
  <?php } ?>
  <h2>Start over</h2>
  <p>Empties the staging database and the outbox: every account, plan, claim and answer made here goes, and the four test accounts are made again.</p>
  <form method="post" action="./" onsubmit="return confirm('Empty the staging database and the outbox, and start again with the four test accounts?')"><button class="btn" type="submit" name="do" value="start-over">Start over</button></form>
<?php } ?>
</main>
</body>
</html>
