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
