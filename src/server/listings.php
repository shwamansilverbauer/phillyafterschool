// ----- Where each listing stands, for the team (step A3 of the master plan; docs/program-managers.md, "Listings, for the team") -----
// Shared by the pages that need one answer about a listing: Listings (/edit/listings/), its table, its download and its
// page for one listing. mgr_last_did() is also what "an active program manager" means (step C4's tile on Site numbers
// counts with it), so it is written here once. build.mjs pastes this file in at a page's LISTINGS marker; edit it here.
// Plain PHP 8, no globals, reading only: nothing here writes to the database, sends an email or calls GitHub.
//
// Nobody is named unless the caller asks for the people ($who), which only a page that has checked Decide does. Nothing
// about a family is ever read here but how many are waiting. lst_state() reads two of the API's own numbers, UNPAID_DAYS
// and SPACE_DAYS, which the page pastes in beside it (apiConstsPhp() in build.mjs).
function lst_day($t) { if ((int) $t <= 0) return ''; $d = new DateTime('@' . (int) $t); $d->setTimezone(new DateTimeZone('America/New_York')); return $d->format('M j, Y'); }
function lst_iso($t) { if ((int) $t <= 0) return ''; $d = new DateTime('@' . (int) $t); $d->setTimezone(new DateTimeZone('America/New_York')); return $d->format('Y-m-d'); }
function lst_iso_day($iso) { $d = DateTime::createFromFormat('!Y-m-d', (string) $iso, new DateTimeZone('UTC')); return $d ? $d->format('M j, Y') : (string) $iso; }
// Every row of a question, or none when the database is from before that table or column.
function lst_rows($db, $sql, array $args = array()) {
  if ($db === null) return array();
  try { $st = $db->prepare($sql); $st->execute($args); return $st->fetchAll(PDO::FETCH_ASSOC); } catch (Exception $e) { return array(); }
}

// ---------- when a manager last did anything ----------
// By listing: array(when, what). Only what someone who holds the listing now did themselves: said whether there's space,
// answered families' asks, posted or changed an event, sent a change to the listing (from its tools or written), or sent
// an offer line. Signing in isn't doing something, and neither is anything the site or a run did. That is step C4's
// definition of an active manager: one whose listing's day here is in the last 30.
const MGR_DID = array('space' => 'said whether there’s space', 'ask' => 'answered families asking', 'event' => 'posted or changed an event', 'edit' => 'sent a change', 'offer' => 'sent an offer line');
function mgr_last_did($db, $key = '') {
  $out = array(); $one = $key !== '' ? ' AND c.listing = ?' : ''; $args = $key !== '' ? array($key) : array();
  $ask = array(
    'space' => "SELECT c.listing, MAX(s.updated) AS t FROM space s JOIN claims c ON c.listing = s.listing AND c.user_id = s.user_id AND c.status = 'ok' WHERE 1 = 1" . $one . ' GROUP BY c.listing',
    'ask' => "SELECT c.listing, MAX(a.day) AS t FROM request_answers a JOIN claims c ON c.listing = a.listing AND c.user_id = a.user_id AND c.status = 'ok' WHERE 1 = 1" . $one . ' GROUP BY c.listing',
    // one found on its page or sheet isn't something the manager did until they approve it
    'event' => "SELECT c.listing, MAX(e.changed) AS t FROM events e JOIN claims c ON c.id = e.claim_id AND c.status = 'ok' WHERE e.state != 'found'" . $one . ' GROUP BY c.listing',
    'edit' => "SELECT c.listing, MAX(e.created) AS t FROM edits e JOIN claims c ON c.id = e.claim_id AND c.status = 'ok' WHERE 1 = 1" . $one . ' GROUP BY c.listing',
    'offer' => "SELECT c.listing, MAX(x.created) AS t FROM extras x JOIN claims c ON c.id = x.claim_id AND c.status = 'ok' WHERE x.kind = 'offer'" . $one . ' GROUP BY c.listing');
  foreach ($ask as $what => $sql) foreach (lst_rows($db, $sql, $args) as $r) {
    // an answer to an ask keeps its day, not its time: the start of that day, so anything else that day is the later one
    if ($what === 'ask') { $d = DateTime::createFromFormat('!Y-m-d', (string) $r['t'], new DateTimeZone('America/New_York')); $t = $d ? $d->getTimestamp() : 0; } else $t = (int) $r['t'];
    if ($t > 0 && (!isset($out[$r['listing']]) || $t > $out[$r['listing']][0])) $out[$r['listing']] = array($t, $what);
  }
  return $out;
}

// ---------- how a claim came about ----------
// $match: whether an address at the listing's website is proof enough by itself (the build's "m"), or a person says yes.
function lst_how(array $c, $match) {
  $via = (string) ($c['via'] ?? '');
  if ((string) $c['domain'] === 'by hand') return 'given by hand';
  if ($via === 'code') return 'with a code sent to the address on its website';
  if ($via === 'code-sent' || $via === 'asked') return $c['status'] === 'ok' ? 'they asked, and a person said yes' : 'they asked for a person to check';
  return $match ? 'with an email address at its own website' : 'with an email address at a website many share, and a person said yes';
}
// How premium is paid for, in the words Claims uses, with when it ends or a payment failed.
function lst_paid(array $p) {
  if (!empty($p['always'])) return 'always: a test listing';
  return ($p['via'] === 'stripe' ? 'paid through Stripe' : ($p['via'] === 'free' ? 'free program, no charge' : 'made premium by hand'))
    . ($p['ends'] > 0 ? ', ends ' . lst_day($p['ends']) : '') . ($p['unpaid'] > 0 ? ', a payment failed ' . lst_day($p['unpaid']) : '');
}
const LST_SPACE = array('open' => 'Spots open', 'waitlist' => 'Waitlist', 'full' => 'Full');

// ---------- where each listing stands ----------
// By listing key, for every listing anyone has touched (or the one asked about):
//   claim     'ok' (it stands), 'pending' (one waits for a yes) or ''; since, how: of the claim that has stood longest
//   people    only with $who: everyone whose claim stands, array(name, address, since, how, claim id)
//   waiting   claims waiting for a yes
//   premium   null, or array(since, via, ends, unpaid, events, always)
//   did       null, or array(when, what) (mgr_last_did)
//   photos, logo, words, offer (its last day), pin, social, posts: what is on the listing; new: how many wait for a look
//   space     null, or array(answer, when) while the answer is up
//   asks      families waiting for an answer about pickup
//   spots     families waiting to hear about space (step C3), at a program or a camp: one that asked both ways counts once
// $o: 'list' (the build's listings: "m" for a claim's proof, "sc" for the schools it already serves), 'premium' (whether
// premium is on for the site), 'always' (test listings premium without a payment), 'asks' (whether asks for pickup are
// on), 'spots' (the kinds of ask about space that are on), 'now'.
function lst_state($db, array $o, $key = '', $who = false) {
  $now = isset($o['now']) ? (int) $o['now'] : time(); $today = lst_iso($now); $list = $o['list'];
  $w = $key !== '' ? ' AND c.listing = ?' : ''; $a = $key !== '' ? array($key) : array();
  $out = array();
  $at = function ($k) use (&$out) { if (!isset($out[$k])) $out[$k] = lst_none(); };
  // The claims. Names and addresses are read only when the caller may see them.
  $people = $who ? ', u.email, u.first, u.last' : '';
  // One waiting on a code that was sent and still works isn't waiting for a yes (needs_held() goes by the same rule).
  $live = "(c.status = 'ok' OR (c.status = 'pending' AND NOT (c.via = 'code-sent' AND EXISTS (SELECT 1 FROM logins l WHERE l.next = 'claim:' || c.id AND l.used = 0 AND l.expires > " . $now . '))))';
  foreach (lst_rows($db, 'SELECT c.*' . $people . ' FROM claims c JOIN users u ON u.id = c.user_id WHERE ' . $live . $w . ' ORDER BY c.id', $a) as $c) {
    $k = (string) $c['listing']; $at($k);
    if ($c['status'] === 'pending') { $out[$k]['waiting']++; if ($out[$k]['claim'] === '') $out[$k]['claim'] = 'pending'; continue; }
    $since = (int) $c['decided'] > 0 ? (int) $c['decided'] : (int) $c['created'];
    $how = lst_how($c, !isset($list[$k]['m']) || $list[$k]['m'] === 'match');
    if ($out[$k]['claim'] !== 'ok' || $since < $out[$k]['since']) { $out[$k]['since'] = $since; $out[$k]['how'] = $how; }
    $out[$k]['claim'] = 'ok';
    if ($who) $out[$k]['people'][] = array('name' => trim($c['first'] . ' ' . $c['last']), 'email' => (string) $c['email'], 'since' => $since, 'how' => $how, 'id' => (int) $c['id']);
  }
  // Premium, by the rule the rest of the site goes by: not past its end, nor a week past a payment that failed.
  if (!empty($o['premium'])) {
    foreach (lst_rows($db, 'SELECT c.* FROM premium c WHERE 1 = 1' . $w, $a) as $p) {
      $ends = (int) ($p['ends'] ?? 0); $unpaid = (int) ($p['unpaid'] ?? 0);
      if (($ends > 0 && $ends <= $now) || ($unpaid > 0 && $unpaid <= $now - UNPAID_DAYS * 86400)) continue;
      $at($p['listing']); $out[$p['listing']]['premium'] = array('since' => (int) $p['since'], 'via' => (string) ($p['via'] ?? 'hand'), 'ends' => $ends, 'unpaid' => $unpaid, 'events' => (int) ($p['events'] ?? 0), 'always' => false);
    }
    foreach ($o['always'] as $k) if (isset($out[$k]) && $out[$k]['claim'] === 'ok') $out[$k]['premium'] = array('since' => $out[$k]['since'], 'via' => 'hand', 'ends' => 0, 'unpaid' => 0, 'events' => 1, 'always' => true);
  }
  foreach (mgr_last_did($db, $key) as $k => $d) { $at($k); $out[$k]['did'] = $d; }
  // What it has on it, from claims that stand: approved photos and logo, and the newest approved text of each kind (an
  // offer until its last day). What is still waiting for a look is one number.
  foreach (lst_rows($db, "SELECT c.listing, p.kind, p.status, COUNT(*) AS n FROM photos p JOIN claims c ON c.id = p.claim_id AND c.status = 'ok' WHERE p.status IN ('new', 'ok')" . $w . ' GROUP BY c.listing, p.kind, p.status', $a) as $r) {
    $at($r['listing']);
    if ($r['status'] === 'new') $out[$r['listing']]['new'] += (int) $r['n']; elseif ($r['kind'] === 'logo') $out[$r['listing']]['logo'] = 1; else $out[$r['listing']]['photos'] = (int) $r['n'];
  }
  foreach (lst_rows($db, "SELECT c.listing, x.kind, x.status, x.until FROM extras x JOIN claims c ON c.id = x.claim_id AND c.status = 'ok' WHERE x.status IN ('new', 'ok')" . $w . ' ORDER BY x.id', $a) as $r) {
    $at($r['listing']);
    if ($r['status'] === 'new') $out[$r['listing']]['new']++;
    elseif ($r['kind'] === 'offer') $out[$r['listing']]['offer'] = $r['until'] >= $today ? (string) $r['until'] : '';
    elseif (in_array($r['kind'], array('words', 'pin', 'social', 'posts'), true)) $out[$r['listing']][$r['kind']] = 1;
  }
  foreach (lst_rows($db, "SELECT c.listing, c.state, c.updated FROM space c WHERE c.updated > " . ($now - SPACE_DAYS * 86400) . " AND EXISTS (SELECT 1 FROM claims k WHERE k.listing = c.listing AND k.status = 'ok')" . $w, $a) as $r) {
    $at($r['listing']); $out[$r['listing']]['space'] = array((string) $r['state'], (int) $r['updated']);
  }
  // Families waiting about pickup, leaving out a school the listing has added since (they are told the next morning).
  if (!empty($o['asks'])) foreach (lst_rows($db, "SELECT c.listing, c.school, COUNT(*) AS n FROM requests c WHERE c.state = 'open' AND c.kind = 'pickup'" . $w . ' GROUP BY c.listing, c.school', $a) as $r) {
    $rel = isset($list[$r['listing']]['sc'][$r['school']]) ? $list[$r['listing']]['sc'][$r['school']] : '';
    if ($rel === 'onsite' || $rel === 'pickup') continue;
    $at($r['listing']); $out[$r['listing']]['asks'] += (int) $r['n'];
  }
  // Families waiting to hear about space: whichever of the two kinds is on (words from the code's own list, never typed).
  $kinds = isset($o['spots']) ? array_values(array_intersect(array('spot', 'space'), $o['spots'])) : array();
  if ($kinds) foreach (lst_rows($db, "SELECT c.listing, COUNT(DISTINCT c.home) AS n FROM requests c WHERE c.state = 'open' AND c.kind IN ('" . implode("', '", $kinds) . "')" . $w . ' GROUP BY c.listing', $a) as $r) {
    $at($r['listing']); $out[$r['listing']]['spots'] = (int) $r['n'];
  }
  return $out;
}
// A listing nobody has touched.
function lst_none() { return array('claim' => '', 'since' => 0, 'how' => '', 'people' => array(), 'waiting' => 0, 'premium' => null, 'did' => null, 'photos' => 0, 'logo' => 0, 'words' => 0, 'offer' => '', 'pin' => 0, 'social' => 0, 'posts' => 0, 'new' => 0, 'space' => null, 'asks' => 0, 'spots' => 0); }
// What a listing has, in a few words: "3 photos, a logo, its own words, an offer to Jan 5, 2027".
function lst_has(array $s) {
  $h = array();
  if ($s['photos']) $h[] = $s['photos'] === 1 ? 'a photo' : $s['photos'] . ' photos';
  if ($s['logo']) $h[] = 'a logo';
  if ($s['words']) $h[] = 'its own words';
  if ($s['offer'] !== '') $h[] = 'an offer to ' . lst_iso_day($s['offer']);
  if ($s['social']) $h[] = 'social links';
  if ($s['posts']) $h[] = 'Instagram posts';
  if ($s['pin']) $h[] = 'a pin';
  return implode(', ', $h);
}

// ---------- the filters ----------
// The filters from the address, each only a value it can have: q (words in the name), claimed (yes, no, waiting),
// premium (yes, no), kind, hood ("none" for a listing with no neighborhood) and school.
function lst_filters(array $get, array $kinds, array $hoods, array $schools) {
  $s = function ($k) use ($get) { return isset($get[$k]) && is_string($get[$k]) ? trim($get[$k]) : ''; };
  $f = array('q' => mb_substr(trim((string) preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $s('q'))), 0, 80));
  $f['claimed'] = in_array($s('claimed'), array('yes', 'no', 'waiting'), true) ? $s('claimed') : '';
  $f['premium'] = in_array($s('premium'), array('yes', 'no'), true) ? $s('premium') : '';
  $f['kind'] = isset($kinds[$s('kind')]) ? $s('kind') : '';
  $f['hood'] = $s('hood') === 'none' || isset($hoods[$s('hood')]) ? $s('hood') : '';
  $f['school'] = isset($schools[$s('school')]) ? $s('school') : '';
  return $f;
}
// A name as the search reads it: small letters, one kind of apostrophe, no dots or dashes in the way.
function lst_plain($t) { return trim((string) preg_replace('/[^\p{L}\p{N}]+/u', ' ', str_replace(array('’', "'", '.'), '', mb_strtolower((string) $t)))); }
// Every word typed starts a word of the name, in any order ("art" finds Fleisher Art Memorial, not every charter).
function lst_match($q, $name) { $n = ' ' . lst_plain($name); foreach (explode(' ', lst_plain($q)) as $w) if ($w !== '' && mb_strpos($n, ' ' . $w) === false) return false; return true; }
function lst_pass(array $x, array $s, array $f) {
  if ($f['q'] !== '' && !lst_match($f['q'], $x['n'])) return false;
  if ($f['claimed'] === 'yes' && $s['claim'] !== 'ok') return false;
  if ($f['claimed'] === 'no' && $s['claim'] === 'ok') return false;
  if ($f['claimed'] === 'waiting' && !$s['waiting']) return false;
  if ($f['premium'] === 'yes' && $s['premium'] === null) return false;
  if ($f['premium'] === 'no' && $s['premium'] !== null) return false;
  if ($f['kind'] !== '' && !in_array($f['kind'], $x['k'], true)) return false;
  if ($f['hood'] === 'none' && $x['h']) return false;
  if ($f['hood'] !== '' && $f['hood'] !== 'none' && !in_array($f['hood'], $x['h'], true)) return false;
  return $f['school'] === '' || isset($x['sc'][$f['school']]);
}

// ---------- the download ----------
// One line of a CSV file. A cell that starts the way a spreadsheet starts a formula gets an apostrophe in front, so a
// name someone typed is never run as one.
function lst_csv(array $cells) {
  return implode(',', array_map(function ($v) {
    $v = (string) preg_replace('/[\r\n]+/', ' ', (string) $v);
    if ($v !== '' && strpos("=+-@\t", $v[0]) !== false) $v = "'" . $v;
    return '"' . str_replace('"', '""', $v) . '"';
  }, $cells)) . "\r\n";
}
