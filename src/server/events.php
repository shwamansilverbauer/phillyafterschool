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
