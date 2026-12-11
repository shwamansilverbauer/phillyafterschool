// ----- Pushing a program manager's update live, from /edit/claims/ -----
// A manager's "Send an update" is free text. On the claims page, someone with Publish sees the listing's fields as main
// has them, changes what the update asks for, and pushes it: one commit to data/programs.json on main through the GitHub
// key, as the switches page does, so the site builds, tests and publishes it in about ten minutes. The change carries a
// "told" entry ("from the program itself"), so no run puts the website's older words back. Only the fields below can be
// changed here, each checked the way the build checks it, so a push can't leave main unable to build. Programs only:
// camps have no "told" entries yet (step M2 adds them). build.mjs pastes this file into the claims page after gh.php.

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
// One settled update: what it was, how it ended, and for one pushed from here, each field before and after.
function cp_handled_html($x, $name, $day, $decide) {
  $pd = isset($x['pushed']) && $x['pushed'] !== '' ? json_decode($x['pushed'], true) : null;
  $how = $x['status'] === 'declined' ? 'Declined' : (is_array($pd) ? 'Pushed live from here' : 'Done (marked here, or settled by the queue run)');
  $o = '<details class="panel handled" data-edit="' . (int) $x['id'] . '"><summary><b>' . cp_h($name) . '</b> · ' . $how . ' · ' . cp_h($day) . '</summary>';
  if ($decide) {
    $o .= '<p class="hint">From ' . cp_h($x['first'] . ' ' . $x['last']) . ' &lt;' . cp_h($x['email']) . '&gt;</p>'
      . '<pre class="edit-ask">' . cp_h($x['body']) . ($x['link'] !== '' ? "\n\nLink: " . cp_h($x['link']) : '') . '</pre>';
  }
  if (is_array($pd) && !empty($pd['fields'])) {
    $o .= '<div class="stat-scroll"><table class="stat-table wrap"><thead><tr><th scope="col">Field</th><th scope="col">Before</th><th scope="col">After</th></tr></thead><tbody>';
    foreach ($pd['fields'] as $r) $o .= '<tr><th scope="row">' . cp_h(array_key_exists($r[0], CP_LABELS) ? CP_LABELS[$r[0]] : $r[0]) . '</th><td>' . cp_h($r[1]) . '</td><td>' . cp_h($r[2]) . '</td></tr>';
    $o .= '</tbody></table></div>' . (isset($pd['commit']) ? '<p class="hint">Commit ' . cp_h($pd['commit']) . ' on main.</p>' : '');
  }
  return $o . '</details>';
}
