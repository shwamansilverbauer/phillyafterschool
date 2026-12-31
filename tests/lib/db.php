<?php
// The tests' way into the test server's own database: seed an account with a session, or run one SELECT.
// Only ever pointed at the copy under tests/.scratch (the harness passes the path); never at a real database.
//   php tests/lib/db.php <groups.sqlite> seed <email> [first] [last] [origin]   -> {"id":..,"sid":".."}  (origin "managers": a program manager's account)
//   php tests/lib/db.php <groups.sqlite> select <sql>                   -> rows as JSON
//   php tests/lib/db.php <groups.sqlite> age <sid> <idle days> <age days> -> a sign-in last used, and begun, that long ago
//   php tests/lib/db.php <groups.sqlite> photo                         -> {"id":..}: a listing photo's record (its file is the test's to write)
//   php tests/lib/db.php <groups.sqlite> unmeta <key>                  -> forgets one of the server's own values in meta
//   php tests/lib/db.php <groups.sqlite> unthrottle-ip                 -> forgets what is counted against the tests' one address (127.0.0.1): sign-in emails, the hourly job's look for new accounts to tell the owner about, and searches that found nothing
//   php tests/lib/db.php <groups.sqlite> editor <email> <name>         -> a row of the editors table as it was before step A1 (no preset, no permissions)
//   php tests/lib/db.php <groups.sqlite> editors-drop <prefix>         -> takes the team rows whose address starts with that off again
//   php tests/lib/db.php <groups.sqlite> event-live <entry as JSON>    -> an event on the tests' pages, as if its listing's manager had posted it (step B1)
//   php tests/lib/db.php <groups.sqlite> premium-unpaid <listing> <days> -> a premium renewal that first failed that many days ago (step P7)
//   php tests/lib/db.php <groups.sqlite> sponsored-clear               -> every sponsored tile off, all the season's places free (step P7)
//   php tests/lib/db.php <groups.sqlite> readback-age <edit id> <days>  -> a reading emailed that many days ago, and its update's queue item settled that long ago (step M1)
//   php tests/lib/db.php <groups.sqlite> space-age <listing> <days>    -> a manager's answer about space given that many days ago (step M3)
//   php tests/lib/db.php <groups.sqlite> ask-told <listing> <days>     -> the families told about space at a listing, told that many days ago (step C3)
//   php tests/lib/db.php <groups.sqlite> event-ask <id> <gone|''> <days> -> a question about an event from its page or sheet, asked that many days ago, or none ('') (step B2)
//   php tests/lib/db.php <groups.sqlite> seen <key> <day, '' or forget>  -> the day a program, school or review was first on the site (step P9d)
//   php tests/lib/db.php <groups.sqlite> claim-age <listing> <days>  -> the claims on a listing, made that many days ago (step P9d)
//   php tests/lib/db.php <groups.sqlite> user-age <email> <days>      -> an account made, its last plan kept and everything it follows followed, that many days ago (step P9a)
//   php tests/lib/db.php <groups.sqlite> miss <words> <school> <list> <days> <n> -> words searched for that found nothing, that many days ago; n 0 forgets them (step P9e)
//   php tests/lib/db.php <groups.sqlite> source-due <listing>           -> a listing's events page and sheet as if never read, so the hourly job reads the sheet again (step B2)
$file = $argv[1] ?? '';
$mode = $argv[2] ?? '';
if ($file === '' || !is_file($file)) { fwrite(STDERR, "no database at $file\n"); exit(2); }
$db = new PDO('sqlite:' . $file);
$db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$db->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
$db->exec('PRAGMA busy_timeout=4000');
$b64 = function ($bytes) { return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '='); };
if ($mode === 'seed') {
  $email = strtolower($argv[3] ?? '');
  $first = $argv[4] ?? ''; $last = $argv[5] ?? ''; $origin = ($argv[6] ?? '') === 'managers' ? 'managers' : 'parents';
  $row = $db->prepare('SELECT id FROM users WHERE email = ?'); $row->execute(array($email)); $id = $row->fetchColumn();
  if (!$id) {
    $db->prepare('INSERT INTO users (email, created, via, origin, first, last, name) VALUES (?, ?, ?, ?, ?, ?, ?)')->execute(array($email, time(), 'email', $origin, $first, $last, trim($first . ' ' . $last)));
    $id = $db->lastInsertId();
  }
  $sid = $b64(random_bytes(32));
  $db->prepare('INSERT INTO sessions (user_id, sid_hash, expires, seen, created) VALUES (?, ?, ?, ?, ?)')->execute(array($id, hash('sha256', $sid), time() + 14 * 86400, time(), time()));
  echo json_encode(array('id' => (int) $id, 'sid' => $sid));
  exit;
}
if ($mode === 'photo') {   // kept (not 'new', not 'declined'), for a listing that doesn't exist, so no page or queue shows it
  $db->prepare('INSERT INTO photos (claim_id, listing, alt, status, created) VALUES (0, ?, ?, ?, ?)')->execute(array('p:offsite-test', 'test', 'approved', time()));
  echo json_encode(array('id' => (int) $db->lastInsertId()));
  exit;
}
if ($mode === 'age') {   // as the server would have left it at that last visit: 14 days on, never past 90 from the start
  $now = time(); $seen = $now - (int) round(86400 * (float) ($argv[4] ?? 0)); $created = $now - (int) round(86400 * (float) ($argv[5] ?? 0));
  $st = $db->prepare('UPDATE sessions SET seen = ?, created = ?, expires = ? WHERE sid_hash = ?');
  $st->execute(array($seen, $created, min($seen + 14 * 86400, $created + 90 * 86400), hash('sha256', $argv[3] ?? '')));
  echo json_encode(array('changed' => $st->rowCount()));
  exit;
}
if ($mode === 'unthrottle-ip') {   // every test signs in from 127.0.0.1: a late test that uses the real email flow starts below the address's limit
  $st = $db->prepare("DELETE FROM throttle WHERE k LIKE 'ip:%' OR k LIKE 'catchup:%' OR k LIKE 'miss:%'"); $st->execute();
  echo json_encode(array('changed' => $st->rowCount()));
  exit;
}
if ($mode === 'unmeta') {   // forget one of the server's own values (a test that needs the morning summary again today)
  $st = $db->prepare('DELETE FROM meta WHERE k = ?'); $st->execute(array($argv[3] ?? ''));
  echo json_encode(array('changed' => $st->rowCount()));
  exit;
}
if ($mode === 'editor') {   // someone an admin let in before people had permissions: the table as it was then, and a row in it
  $db->exec("CREATE TABLE IF NOT EXISTS editors (email TEXT PRIMARY KEY, name TEXT NOT NULL, added INTEGER NOT NULL, added_by TEXT NOT NULL DEFAULT '')");
  $cols = array(); foreach ($db->query('PRAGMA table_info(editors)') as $c) $cols[] = $c['name'];
  $db->prepare('INSERT OR REPLACE INTO editors (email, name, added, added_by) VALUES (?, ?, ?, ?)')->execute(array(strtolower($argv[3] ?? ''), $argv[4] ?? 'Editor', time() - 86400, ''));
  if (in_array('preset', $cols, true)) $db->prepare("UPDATE editors SET preset = '', can = '' WHERE email = ?")->execute(array(strtolower($argv[3] ?? '')));
  echo json_encode(array('ok' => true));
  exit;
}
if ($mode === 'editors-drop') {   // a test's own made-up team rows, gone again so the next test starts below the limit
  $prefix = $argv[3] ?? '';
  if (strlen($prefix) < 4) { fwrite(STDERR, "prefix too short\n"); exit(2); }
  $st = $db->prepare("DELETE FROM editors WHERE substr(email, 1, ?) = ?"); $st->execute(array(strlen($prefix), $prefix));
  echo json_encode(array('changed' => $st->rowCount()));
  exit;
}
if ($mode === 'premium-unpaid') {   // as if a renewal had failed that long ago, so the seven days can run out in a test
  $st = $db->prepare('UPDATE premium SET unpaid = ? WHERE listing = ?'); $st->execute(array(time() - (int) round(86400 * (float) ($argv[4] ?? 0)), $argv[3] ?? ''));
  echo json_encode(array('changed' => $st->rowCount()));
  exit;
}
if ($mode === 'event-ask') {   // as if a page or a sheet had said something else that long ago, and nobody answered (step B2)
  $ask = ($argv[4] ?? '') === 'gone' ? json_encode(array('k' => 'gone', 't' => time() - (int) round(86400 * (float) ($argv[5] ?? 0)))) : '';
  $st = $db->prepare('UPDATE events SET ask = ? WHERE id = ?'); $st->execute(array($ask, $argv[3] ?? ''));
  echo json_encode(array('changed' => $st->rowCount()));
  exit;
}
if ($mode === 'seen') {   // the day a program, a school or a review was first on the site, or forget it was ever seen (step P9d)
  if ($argv[4] === 'forget') $db->prepare('DELETE FROM site_seen WHERE k = ?')->execute(array($argv[3]));
  else $db->prepare('INSERT INTO site_seen (k, day) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET day = excluded.day')->execute(array($argv[3], (string) $argv[4]));
  echo json_encode(array('ok' => true)); exit;
}
if ($mode === 'miss') {   // words searched for that found nothing, as if typed that many days ago; 0 times forgets the words (step P9e)
  $day = (new DateTime('-' . (int) ($argv[6] ?? 0) . ' days', new DateTimeZone('America/New_York')))->format('Y-m-d');
  if ((int) ($argv[7] ?? 0) < 1) $db->prepare('DELETE FROM search_misses WHERE q = ?')->execute(array($argv[3]));
  else $db->prepare('INSERT INTO search_misses (q, school, list, day, n) VALUES (?, ?, ?, ?, ?) ON CONFLICT(q, school, list, day) DO UPDATE SET n = n + excluded.n')->execute(array($argv[3], (string) $argv[4], (string) $argv[5], $day, (int) $argv[7]));
  echo json_encode(array('ok' => true)); exit;
}
if ($mode === 'claim-age') {   // the claims on a listing, as if they had been made and decided that many days ago (step P9d)
  $st = $db->prepare('UPDATE claims SET created = ?, decided = ? WHERE listing = ?'); $t = time() - (int) $argv[4] * 86400; $st->execute(array($t, $t, $argv[3]));
  echo json_encode(array('changed' => $st->rowCount())); exit;
}
if ($mode === 'user-age') {   // as if the account had been made, had last kept a plan and had followed what it follows that long ago (step P9a)
  $t = time() - (int) round(86400 * (float) ($argv[4] ?? 0)); $day = (new DateTime('@' . $t))->setTimezone(new DateTimeZone('America/New_York'))->format('Y-m-d');
  $st = $db->prepare("UPDATE users SET created = ?, planned = CASE WHEN planned = '' THEN '' ELSE ? END WHERE email = ?"); $st->execute(array($t, $day, strtolower($argv[3] ?? '')));
  $f = $db->prepare('UPDATE follows SET created = ? WHERE user_id = (SELECT id FROM users WHERE email = ?)'); $f->execute(array($t, strtolower($argv[3] ?? '')));
  echo json_encode(array('changed' => $st->rowCount()));
  exit;
}
if ($mode === 'source-due') {   // a listing's sources as if never read (step B2)
  $st = $db->prepare('UPDATE event_sources SET read = 0 WHERE listing = ?'); $st->execute(array($argv[3] ?? ''));
  echo json_encode(array('changed' => $st->rowCount()));
  exit;
}
if ($mode === 'space-age') {   // as if a manager had said whether there's space that long ago, so it can run out in a test (step M3)
  $st = $db->prepare('UPDATE space SET updated = ? WHERE listing = ?'); $st->execute(array(time() - (int) round(86400 * (float) ($argv[4] ?? 0)), $argv[3] ?? ''));
  echo json_encode(array('changed' => $st->rowCount()));
  exit;
}
if ($mode === 'ask-told') {   // as if a listing's families had been told about space that long ago, so a test can reach the next day (step C3)
  $st = $db->prepare("UPDATE requests SET told = ? WHERE listing = ? AND told != ''"); $st->execute(array((new DateTime('-' . (int) ($argv[4] ?? 1) . ' days', new DateTimeZone('America/New_York')))->format('Y-m-d'), $argv[3] ?? ''));
  echo json_encode(array('changed' => $st->rowCount()));
  exit;
}
if ($mode === 'readback-age') {   // as if a reading had been emailed, and its queue item settled, that long ago (step M1)
  $t = time() - (int) round(86400 * (float) ($argv[4] ?? 0)); $id = (int) ($argv[3] ?? 0);
  $n = $db->prepare('UPDATE edit_readings SET mailed = CASE WHEN mailed > 0 THEN ? ELSE mailed END WHERE edit_id = ?'); $n->execute(array($t, $id));
  $q = $db->prepare('UPDATE queue_items SET decided = ? WHERE id = ?'); $q->execute(array($t, 'e' . $id));
  echo json_encode(array('changed' => $n->rowCount() + $q->rowCount()));
  exit;
}
if ($mode === 'sponsored-clear') {   // every sponsored tile taken off, so a test starts with all the season's places (step P7)
  echo json_encode(array('changed' => $db->exec('DELETE FROM sponsored')));
  exit;
}
if ($mode === 'event-live') {   // an event on the tests' pages, as if its listing's manager had posted it (step B1)
  $e = json_decode($argv[3] ?? '', true); $now = time() - 86400; $j = json_encode($e, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
  $words = array(); foreach (array('title', 'kind', 'topics', 'ages', 'signup', 'link', 'note') as $k) $words[$k] = $e[$k];
  $db->prepare("INSERT OR REPLACE INTO events (id, listing, claim_id, entry, good, live, state, created, changed, decided) VALUES (?, ?, (SELECT id FROM claims WHERE listing = ? AND status = 'ok' ORDER BY id DESC LIMIT 1), ?, ?, ?, 'live', ?, ?, ?)")
    ->execute(array($e['id'], $e['host'], $e['host'], $j, json_encode($words, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), $j, $now, $now, $now));
  echo json_encode(array('ok' => true));
  exit;
}
if ($mode === 'select') {
  $sql = $argv[3] ?? '';
  if (!preg_match('/^\s*select\b/i', $sql)) { fwrite(STDERR, "select only\n"); exit(2); }
  echo json_encode($db->query($sql)->fetchAll());
  exit;
}
fwrite(STDERR, "mode: seed, age, photo, unmeta, editor, editors-drop, premium-unpaid, sponsored-clear, readback-age, event-live or select\n");
exit(2);
