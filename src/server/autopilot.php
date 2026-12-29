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
