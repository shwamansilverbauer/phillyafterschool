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
