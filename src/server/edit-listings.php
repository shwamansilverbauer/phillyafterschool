<?php
// Listings (/edit/listings/, step A3 of the master plan; docs/program-managers.md, "Listings, for the team"): every
// program and camp with where it stands (claimed or not, since when and how; premium; when a manager last did anything;
// what it has; families asking), with filters and a download of the table as filtered. With ?l=<key>, everything about
// one listing on one page. Opens with Listings. A manager's name or address, what a manager wrote, and every button
// need Decide, checked here; without it the names are never read from the database at all. Nothing here changes
// anything: the buttons post to /edit/claims/, where things are decided, and it sends them back here ("back").
// Counts, never who, for families, and nothing about a child. What the team did about a listing (step A4) is on its page
// for someone with Decide or Publish, and a download with managers' addresses in it is a line on Who did what.
// Generated into edit/listings/index.php by build.mjs, which fills in the marked lines (the config with every listing
// as the site has it, the sign-in check, the shared code, and the API's own functions for a listing's numbers, space,
// asks and events, so this page and a manager's give one answer) and lays out the page from the parts after /*HERO*/
// and /*BODY*/; edit this file, not the copy in dist/.
/*CONFIG*/
/*AUTH*/
/*ACTIONS*/
/*GH*/
/*CONTENT*/
/*EVENTS*/
/*READBACK*/
/*LISTINGS*/
// The API's own functions read the database through db(): here, the same file by the admin pages' way in.
function db() { return edit_db(); }
/*API*/
// Why an event isn't posted, in the owner's words (event_state_words() asks; on a manager's page it is a kinder sentence).
function event_rule_words($rule) { return isset(CONTENT_RULES[$rule]) ? CONTENT_RULES[$rule] : 'It was declined.'; }
edit_open(array('listings'));
$decide = edit_can('decide');
$seesDid = $decide || edit_can('publish');
function le($v) { return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8'); }
function ln($n) { return $n ? number_format($n) : '<span class="nil">0</span>'; }
function lplural($n, $one, $many) { return number_format($n) . ' ' . ($n === 1 ? $one : $many); }
$db = edit_db();
$CFG['listings'] = array(); foreach ($LIST as $k => $x) $CFG['listings'][$k] = array('f' => array('schools' => $x['sc']));   // what request_serves() reads
$opts = array('list' => $LIST, 'premium' => $PREMIUM_ON, 'always' => $CFG['premiumAlways'], 'asks' => request_on('pickup'), 'spots' => array_values(array_filter(SPOT_KINDS, 'request_on')));
$hoodNames = function (array $x) use ($HOODS) { return implode(', ', array_map(function ($h) use ($HOODS) { return isset($HOODS[$h]) ? $HOODS[$h] : $h; }, $x['h'])); };
$kindNames = function (array $x) use ($KINDS) { return implode(', ', array_map(function ($k) use ($KINDS) { return $KINDS[$k]; }, $x['k'])); };
$REL = array('onsite' => 'runs at', 'pickup' => 'picks up from', 'nearby' => 'near, no pickup:');
$said = isset($_GET['said']) && is_string($_GET['said']) ? mb_substr($_GET['said'], 0, 600) : '';

// ----- one listing -----
$key = isset($_GET['l']) && is_string($_GET['l']) ? $_GET['l'] : '';
$one = $key !== '' && isset($LIST[$key]) ? $LIST[$key] : null;
if ($key !== '' && !$one) http_response_code(404);
if ($one) {
  $all = lst_state($db, $opts, $key, $decide);
  $s = isset($all[$key]) ? $all[$key] : lst_none();
  $csrf = $decide ? hash_hmac('sha256', 'claims-form', edit_key()) : '';   // the claims page's own, so its forms work from here
  // A part of the page the database can't answer yet (a table from a later version) is left empty, never an error.
  $try = function ($fn, $none) { try { return $fn(); } catch (Throwable $e) { return $none; } };
  $gone = lst_rows($db, "SELECT c.id, c.status, c.decided, c.created FROM claims c WHERE c.listing = ? AND c.status = 'declined' ORDER BY c.id DESC", array($key));
  $signed = lst_rows($db, "SELECT a.plan, a.created FROM premium_asks a JOIN claims c ON c.id = a.claim_id WHERE a.listing = ? AND c.status = 'ok' ORDER BY a.created DESC LIMIT 1", array($key));
  $heldPay = !$decide ? array() : lst_rows($db, "SELECT created FROM stripe_events WHERE listing = ? AND state = 'held' ORDER BY created DESC", array($key));
  $space = $try(function () use ($key) { return space_of($key); }, null);
  $spaceWas = lst_rows($db, 'SELECT state, updated FROM space WHERE listing = ?', array($key));
  $asks = $key[0] === 'p' && request_on('pickup') ? $try(function () use ($key) { return requests_for_listing($key); }, array()) : array();
  $waits = $try(function () use ($key) { return spots_waiting($key); }, array('spot' => 0, 'space' => 0, 'n' => 0));   // to hear about space (step C3), at a camp too
  $stats = $try(function () use ($key) { return stats_of($key); }, null);
  $more = $s['premium'] ? $try(function () use ($key) { return stats_more($key); }, null) : null;
  // Words, offer, pin, links, photos and logo, on the listing and waiting. What a manager wrote is read only with Decide.
  $today = today_ny();
  $texts = lst_rows($db, 'SELECT e.id, e.kind, e.status, e.until, e.created' . ($decide ? ', e.body' : '') . " FROM extras e JOIN claims c ON c.id = e.claim_id AND c.status = 'ok' WHERE e.listing = ? AND e.status IN ('new', 'ok') ORDER BY e.id DESC", array($key));
  $texts = array_values(array_filter($texts, function ($x) use ($today) { return $x['status'] === 'new' || $x['kind'] !== 'offer' || $x['until'] >= $today; }));
  $photos = lst_rows($db, 'SELECT p.id, p.kind, p.status, p.created' . ($decide ? ', p.alt' : '') . " FROM photos p JOIN claims c ON c.id = p.claim_id AND c.status = 'ok' WHERE p.listing = ? AND p.status IN ('new', 'ok') ORDER BY p.id DESC", array($key));
  $TEXT = array('words' => 'In their own words', 'offer' => 'Offer or event line', 'pin' => 'Kids’ Playground pin', 'social' => 'Social links', 'posts' => 'Instagram posts', 'sponsor' => 'Sponsored tile line');
  $textBody = function (array $x) {
    if (in_array($x['kind'], array('words', 'offer', 'sponsor'), true)) return (string) $x['body'];
    $v = json_decode((string) $x['body'], true);
    if (!is_array($v)) return (string) $x['body'];
    return $x['kind'] === 'pin' ? 'Name: ' . (isset($v['n']) ? $v['n'] : '') : implode("\n", array_filter(array_values($v), 'is_string'));
  };
  // Its events (step B1): each with where it stands. One waiting says why, in the owner's words, as Updates to approve does.
  $events = array(); $sources = array(); $found = 0; $limit = 0;
  if ($EVENTS_ON) {
    $mode = ''; foreach (lst_rows($db, "SELECT v FROM meta WHERE k = 'ap_mode'") as $m) $mode = (string) $m['v'];
    $since = (new DateTime('-60 days', new DateTimeZone('America/New_York')))->format('Y-m-d');
    foreach (lst_rows($db, 'SELECT * FROM events WHERE listing = ? ORDER BY created DESC LIMIT 80', array($key)) as $r) {
      if ($r['state'] === 'found') { $found++; continue; }
      $e = ev_open($r['entry']); if (!$e) continue;
      $e = ev_entry($e); if ($e['date'] < $since) continue;
      if (ev_past($e, $today)) $say = 'Over';
      elseif (in_array($r['state'], array('sent', 'held'), true)) $say = ($r['live'] !== '' ? 'Live, with its earlier words. The new ones wait: ' : 'Waiting: ') . ev_why($r, CONTENT_RULES, $mode);
      else { list(, $say) = event_state_words($r, time()); $say = str_replace('your change', 'its manager’s change', $say); }
      // Its title is its manager's words. One turned down for naming a child or a person shows to nobody. Without Decide,
      // only a title families can read now shows, as the site has it: an event that isn't on the site, or new words that
      // wait on one that is, never do. With no title an event is its kind, its day and where it stands, and has no link.
      $b = event_built((string) $r['id']);
      $named = $r['state'] === 'off' && $r['hold'] === 'child-named';
      $title = $named ? '' : ($decide ? $e['title'] : ($b ? $b['t'] : ''));
      $events[] = array('title' => $title, 'kind' => ev_kind($b && !$decide ? array('kind' => $b['k']) : $e), 'when' => $title !== '' ? ev_when($e) : ev_day($e['date']), 'date' => $e['date'], 'say' => $say, 'url' => $b && $title !== '' ? '../../bulletin/' . $b['s'] . '/' : '');
    }
    usort($events, function ($a, $b) use ($today) { $pa = $a['date'] < $today; $pb = $b['date'] < $today; return $pa <=> $pb ?: ($pa ? strcmp($b['date'], $a['date']) : strcmp($a['date'], $b['date'])); });
    $limit = (int) $try(function () use ($key) { return events_limit($key); }, 0);
    $used = (int) $try(function () use ($key) { return events_used($key); }, 0);
    if ($EVENTS_IMPORT) $sources = lst_rows($db, "SELECT s.kind, s.url, s.ok, s.read FROM event_sources s JOIN claims c ON c.id = s.claim_id AND c.status = 'ok' WHERE s.listing = ? ORDER BY s.kind", array($key));
  }
  // What its managers sent, with where each stands, in the words Updates to approve uses.
  $edits = array();
  foreach (lst_rows($db, 'SELECT e.*' . ($decide ? ', u.first, u.last, u.email' : '') . ' FROM edits e JOIN claims c ON c.id = e.claim_id JOIN users u ON u.id = c.user_id WHERE e.listing = ? ORDER BY e.id DESC LIMIT 20', array($key)) as $e) {
    $rd = lst_rows($db, 'SELECT * FROM edit_readings WHERE edit_id = ?', array((int) $e['id']));
    $qi = lst_rows($db, 'SELECT state, outcome, reason FROM queue_items WHERE id = ?', array('e' . $e['id']));
    $e['say'] = rb_state_line($e, $rd ? $rd[0] : null, $qi ? $qi[0] : null, 'team', $RB);
    $edits[] = $e;
  }
  // Reviews: the ones on the site are the build's count; here, the ones not on it yet and why. Never a review's words.
  // What the team did about it (step A4), newest first, with who: the last ten.
  list($did, $didN) = $seesDid ? did_rows($db, array('about' => $key), 10) : array(array(), 0);
  $didWho = $did ? did_names($db, array_column($did, 'who')) : array();
  $reviews = lst_rows($db, "SELECT status, hold, created FROM reviews WHERE listing = ? AND status IN ('new', 'held') ORDER BY created DESC", array($key));
}

// ----- the table -----
if (!$one) {
  $f = lst_filters($_GET, $KINDS, $HOODS, $SCHOOLS);
  $state = lst_state($db, $opts, '', $decide);
  $rows = array(); $claimedAll = 0; $shown = 0;
  foreach ($LIST as $k => $x) {
    if (!empty($x['t'])) continue;   // the owner's hidden test listings: a page of their own, never in the table or the download
    $s = isset($state[$k]) ? $state[$k] : lst_none();
    $shown++; if ($s['claim'] === 'ok') $claimedAll++;
    if (lst_pass($x, $s, $f)) $rows[$k] = array($x, $s);
  }
  uasort($rows, function ($a, $b) { return strcasecmp($a[0]['n'], $b[0]['n']); });   // A to Z, whatever anyone pays
  $q = array_filter($f, 'strlen');
  if (isset($_GET['download'])) {
    if ($decide) edit_did('listings_file', '', array('n' => lplural(count($rows), 'listing', 'listings')));
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="listings-' . today_ny() . '.csv"');
    header('X-Content-Type-Options: nosniff');
    $head = array('Listing', 'Kind', 'Neighborhoods', 'Runs at', 'Picks up from', 'Claimed', 'Claimed since', 'How', 'Claims waiting', 'Premium', 'Premium since', 'How premium is paid for', 'Manager last active', 'What they did', 'Photos', 'Logo', 'Own words', 'Offer until', 'Space', 'Space said on', 'Families asking', 'Last checked', 'Page');
    if ($decide) array_push($head, 'Managers', 'Their addresses');
    echo "\xEF\xBB\xBF" . lst_csv($head);
    $at = function ($x, $rel) use ($SCHOOLS) { $o = array(); foreach ($x['sc'] as $sid => $r) if ($r === $rel) $o[] = isset($SCHOOLS[$sid]) ? $SCHOOLS[$sid] : $sid; return implode('; ', $o); };
    foreach ($rows as $k => $r) {
      list($x, $s) = $r; $p = $s['premium'];
      $line = array($x['n'], str_replace(', ', '; ', $kindNames($x)), str_replace(', ', '; ', $hoodNames($x)), $at($x, 'onsite'), $at($x, 'pickup'),
        $s['claim'] === 'ok' ? 'yes' : 'no', $s['claim'] === 'ok' ? lst_iso($s['since']) : '', $s['claim'] === 'ok' ? $s['how'] : '', $s['waiting'] ? (string) $s['waiting'] : '', $p ? 'yes' : 'no', $p ? lst_iso($p['since']) : '', $p ? lst_paid($p) : '',
        $s['did'] ? lst_iso($s['did'][0]) : '', $s['did'] ? MGR_DID[$s['did'][1]] : '', (string) $s['photos'], $s['logo'] ? 'yes' : 'no', $s['words'] ? 'yes' : 'no', $s['offer'],
        $s['space'] ? (isset(LST_SPACE[$s['space'][0]]) ? LST_SPACE[$s['space'][0]] : $s['space'][0]) : '', $s['space'] ? lst_iso($s['space'][1]) : '', (string) ($s['asks'] + $s['spots']), $x['v'], $SITE_URL . '/' . $x['u']);
      if ($decide) array_push($line, implode('; ', array_column($s['people'], 'name')), implode('; ', array_column($s['people'], 'email')));
      echo lst_csv($line);
    }
    exit;
  }
  $PER = 25; $pages = max(1, (int) ceil(count($rows) / $PER));
  $at = isset($_GET['page']) && is_string($_GET['page']) && ctype_digit($_GET['page']) ? min($pages, max(1, (int) $_GET['page'])) : 1;
  $view = array_slice($rows, ($at - 1) * $PER, $PER, true);
  $to = function (array $more = array()) use ($q) { $s = http_build_query($q + $more); return './' . ($s !== '' ? '?' . $s : ''); };
  // The filters in a sentence, so the count above the table says what it counts.
  $words = array();
  if ($f['q'] !== '') $words[] = 'with “' . $f['q'] . '” in the name';
  if ($f['claimed'] !== '') $words[] = array('yes' => 'claimed', 'no' => 'not claimed', 'waiting' => 'with a claim waiting')[$f['claimed']];
  if ($f['premium'] !== '') $words[] = $f['premium'] === 'yes' ? 'premium' : 'not premium';
  if ($f['kind'] !== '') $words[] = 'under ' . $KINDS[$f['kind']];
  if ($f['hood'] !== '') $words[] = $f['hood'] === 'none' ? 'with no neighborhood listed' : 'in ' . $HOODS[$f['hood']];
  if ($f['school'] !== '') $words[] = 'on ' . $SCHOOLS[$f['school']] . '’s page';
  $pager = function () use ($at, $pages, $to, $PER, $rows) {
    if ($pages < 2) return '';
    $h = '<nav class="pager" aria-label="Listings, by page"><p class="hint">Listings ' . (($at - 1) * $PER + 1) . ' to ' . min($at * $PER, count($rows)) . ' of ' . count($rows) . ', A to Z.</p><p class="pager-links">';
    if ($at > 1) $h .= '<a class="btn" href="' . le($to(array('page' => $at - 1))) . '#listings" rel="prev">Back</a> ';
    $last = 0;
    for ($p = 1; $p <= $pages; $p++) {
      if ($p !== 1 && $p !== $pages && abs($p - $at) > 2) continue;
      if ($last && $p > $last + 1) $h .= '<span class="pager-gap" aria-hidden="true">…</span> ';
      $h .= $p === $at ? '<span class="pager-at" aria-current="page">' . $p . '</span> ' : '<a href="' . le($to(array('page' => $p))) . '#listings">' . $p . '</a> ';
      $last = $p;
    }
    if ($at < $pages) $h .= '<a class="btn" href="' . le($to(array('page' => $at + 1))) . '#listings" rel="next">Next</a>';
    return $h . '</p></nav>';
  };
}
$pick = function ($name, $label, array $options, $now, $any) {
  $h = '<label for="lst-' . $name . '">' . $label . '</label><select id="lst-' . $name . '" name="' . $name . '"><option value="">' . $any . '</option>';
  foreach ($options as $v => $t) $h .= '<option value="' . le($v) . '"' . ((string) $v === $now ? ' selected' : '') . '>' . le($t) . '</option>';
  return '<div>' . $h . '</select></div>';
};
// A form that posts to the claims page, which decides and comes back here with what it said.
$form = function ($buttons, $extra = '', $cls = 'actions') use (&$csrf, $key) { return '<form method="post" action="../claims/" class="' . $cls . '"><input type="hidden" name="csrf" value="' . le($csrf) . '"><input type="hidden" name="back" value="' . le($key) . '">' . $extra . $buttons . '</form>'; };
$btn = function ($do, $label, $cls = 'btn') { return '<button class="' . $cls . '" type="submit" name="do" value="' . $do . '">' . $label . '</button>'; };
?>
/*HERO*/
    <h1><?php echo $one ? le($one['n']) : 'Listings'; ?></h1>
    <p class="lede"><?php if ($one) { ?><?php echo le($kindNames($one)); ?><?php if ($one['h']) echo ' · ' . le($hoodNames($one)); ?><?php if (!empty($one['t'])) echo ' · a test listing, hidden from the rest of the site'; ?><?php } else { ?>Every program and camp on the site: who has claimed theirs, what each one has, and how many families are asking. Tap a name for everything about it.<?php } ?></p>
/*BODY*/
<div class="prose stats claims-page" data-listings-page>
<?php if ($said !== '') { ?><p class="flag" role="status"><?php echo le($said); ?></p><?php } ?>
<?php if ($one) { ?>
  <p class="lst-go"><a class="btn" href="<?php echo le('../../' . $one['u']); ?>">See it on the site</a> <?php if ($one['g'] !== '') { ?><a class="btn" href="<?php echo le($one['g']); ?>" target="_blank" rel="noopener">Open on GitHub</a> <?php } ?><a href="./">All listings</a></p>
  <p class="hint"><?php echo $one['v'] !== '' ? 'Its facts were last checked ' . le(lst_iso_day($one['v'])) . '.' : 'No day on it for when its facts were last checked.'; ?><?php if (!empty($one['np'])) { ?> Not posted yet: <?php echo le(implode(', ', $one['np'])); ?>.<?php } ?></p>

  <section id="claim">
    <h2>Claim</h2>
    <?php if ($s['claim'] === 'ok') { ?>
    <p><b>Claimed since <?php echo le(lst_day($s['since'])); ?></b>, <?php echo le($s['how']); ?>. <?php echo $s['did'] ? 'A manager last did something ' . le(lst_day($s['did'][0])) . ': ' . le(MGR_DID[$s['did'][1]]) . '.' : 'Nobody who runs it has done anything with it since.'; ?></p>
    <?php if ($decide) foreach ($s['people'] as $p) { ?><div class="panel lst-who">
      <p><b><?php echo le($p['name']); ?></b> &lt;<?php echo le($p['email']); ?>&gt;<br><span class="hint">Since <?php echo le(lst_day($p['since'])); ?>, <?php echo le($p['how']); ?>.</span></p>
      <details class="cl-away"><summary>Take the claim away</summary><?php echo $form('<select name="why" required aria-label="Why"><!--CLAIM-WHY--></select><input type="text" name="why_text" maxlength="300" placeholder="Your own words, if Other" aria-label="Your own words">' . $btn('claim_remove', 'Take the claim away'), '<input type="hidden" name="id" value="' . (int) $p['id'] . '">', 'actions decline-why'); ?></details>
    </div><?php } ?>
    <?php } else { ?><p><b>Nobody has claimed it.</b></p><?php } ?>
    <?php if ($s['waiting']) { ?><p><b><?php echo $s['waiting'] === 1 ? 'A claim is waiting for a yes.' : $s['waiting'] . ' claims are waiting for a yes.'; ?></b> <a href="../claims/">Open Claims</a></p><?php } ?>
    <?php if ($gone) { ?><p class="hint"><?php echo $gone[0]['decided'] ? lplural(count($gone), 'claim', 'claims') . ' declined or taken away, the last on ' . le(lst_day($gone[0]['decided'])) . '.' : ''; ?></p><?php } ?>
    <?php if ($decide) { ?><details class="lst-more"><summary>Give it to an account by hand</summary>
      <p class="hint">For someone you know runs it whose email address isn’t at its website. They need a free account on the site first, with their name on it. They’re emailed.</p>
      <?php echo $form($btn('claim_grant', 'Give them the listing', 'btn primary'), '<input type="hidden" name="listing" value="' . le($key) . '"><label for="lst-give">Their account’s email address</label><input id="lst-give" type="email" name="email" required autocomplete="off" maxlength="150">', 'actions lst-give'); ?>
    </details><?php } ?>
  </section>

  <?php if ($PREMIUM_ON) { ?><section id="premium">
    <h2>Premium</h2>
    <?php if ($s['premium']) { $p = $s['premium']; ?>
    <p><b>Premium since <?php echo le(lst_day($p['since'])); ?></b>, <?php echo le(lst_paid($p)); ?>.<?php if ($EVENTS_ON && $s['claim'] === 'ok') { ?> Events: <?php echo $limit > 1 ? 'up to ' . (int) $limit : 'one at a time'; ?>.<?php } ?></p>
    <?php if ($decide && !$p['always']) { $id = $s['people'] ? '<input type="hidden" name="id" value="' . (int) $s['people'][0]['id'] . '">' : '<input type="hidden" name="listing" value="' . le($key) . '">';
      echo $form(($EVENTS_ON && $s['people'] && $p['via'] !== 'free' ? ($p['events'] ? $btn('events_off', 'Events: back to one') : $btn('events_on', 'Events: up to ' . (int) events_rules()['max'])) . ' ' : '') . $btn('premium_off', 'Turn premium off'), $id); } ?>
    <p class="hint">Its tile on the Sponsored page is on <a href="../premium/">Premium listings</a>.</p>
    <?php } else { ?>
    <p>Not premium.<?php if ($signed) { ?> <b>Signed up for the <?php echo $signed[0]['plan'] === 'year' ? 'yearly' : 'monthly'; ?> plan <?php echo le(lst_day($signed[0]['created'])); ?></b>, and no payment has come in.<?php } ?></p>
    <?php if ($decide && $s['people']) echo $form($btn('premium_on', 'Make it premium'), '<input type="hidden" name="id" value="' . (int) $s['people'][0]['id'] . '">'); ?>
    <?php } ?>
    <?php if ($heldPay) { ?><p><b><?php echo count($heldPay) === 1 ? 'A payment through Stripe is held' : count($heldPay) . ' payments through Stripe are held'; ?></b> since <?php echo le(lst_day($heldPay[count($heldPay) - 1]['created'])); ?>. <a href="../needs/">Open Needs you</a></p><?php } ?>
  </section><?php } ?>

  <section id="space">
    <h2>Is there space?</h2>
    <p><?php if ($space) { ?><b><?php echo le(isset(LST_SPACE[$space['s']]) ? LST_SPACE[$space['s']] : $space['s']); ?></b>, said <?php echo le(lst_day($space['t'])); ?>. It stays up until <?php echo le(lst_day($space['t'] + SPACE_DAYS * 86400)); ?>.<?php } elseif ($spaceWas && $s['claim'] === 'ok') { ?>No answer now: the last one ran out <?php echo le(lst_day((int) $spaceWas[0]['updated'] + SPACE_DAYS * 86400)); ?>.<?php } else { ?>No answer.<?php } ?></p>
  </section>

  <?php if (($key[0] === 'p' && request_on('pickup')) || spots_on()) { ?><section id="asks">
    <h2>Families asking<?php if ($s['asks'] + $s['spots']) echo ' (' . number_format($s['asks'] + $s['spots']) . ')'; ?></h2>
    <?php if (spots_on()) { ?><p><?php if (!$waits['n']) { ?>No family is waiting to hear about space.<?php } else { ?><b>About space</b>: <?php echo implode(', ', array_filter(array($waits['spot'] ? lplural($waits['spot'], 'family', 'families') . ' to hear when a spot opens' : '', $waits['space'] ? lplural($waits['space'], 'family', 'families') . ' whether there’s any' : ''))); ?>. Never who.<?php } ?></p><?php } ?>
    <?php if ($key[0] === 'p' && request_on('pickup')) { ?><?php if (!$asks) { ?><p>No family is waiting on it about pickup.</p><?php } else { ?>
    <ul><?php foreach ($asks as $a) { ?><li><b><?php echo le($a['sn']); ?></b>: <?php echo $a['n'] ? lplural($a['n'], 'family', 'families') . ' waiting' : 'nobody waiting now'; ?><?php if ($a['answer']) { ?>. Answered <?php echo le(lst_iso_day($a['answer']['day'])); ?>: <?php echo $a['answer']['a'] === 'looking' ? 'looking into it' : 'not this year'; ?><?php } ?></li><?php } ?></ul>
    <p class="hint">How many households asked whether it picks up from their school. Never who.</p><?php } ?><?php } ?>
  </section><?php } ?>

  <section id="numbers">
    <h2>Its numbers</h2>
    <?php if (!$stats || $stats['since'] === '') { ?><p>Nothing counted yet.</p><?php } else { $HIT = array('view' => 'Page opened', 'signup' => 'Clicks to sign up', 'site' => 'Clicks to its website', 'plan' => 'Put on a family’s plan', 'email' => 'Asked for its emails', 'ask' => 'Questions sent') + (request_on('pickup') ? array('request' => 'Asked about pickup') : array()); ?>
    <div class="stat-scroll lst-nums"><table class="stat-table"><thead><tr><th scope="col"></th><th scope="col">Last 30 days</th><?php if ($stats['full']) { ?><th scope="col">The 30 before</th><?php } ?></tr></thead><tbody>
    <?php foreach ($HIT as $h => $label) { ?><tr><th scope="row"><?php echo $label; ?></th><td><?php echo ln($stats['now'][$h]); ?></td><?php if ($stats['full']) { ?><td><?php echo ln($stats['prev'][$h]); ?></td><?php } ?></tr><?php } ?>
    </tbody></table></div>
    <?php if ($more) { ?>
    <p><?php echo lplural($more['follows'], 'person follows', 'people follow'); ?> it, and <?php echo lplural($more['favs'], 'family has', 'families have'); ?> saved it as a favorite.</p>
    <?php if ($more['months']) { ?><h3>Month by month</h3>
    <div class="stat-scroll"><table class="stat-table"><thead><tr><th scope="col">Month</th><?php foreach ($HIT as $label) { ?><th scope="col"><?php echo $label; ?></th><?php } ?></tr></thead><tbody>
    <?php foreach (array_reverse($more['months']) as $m) { $d = DateTime::createFromFormat('!Y-m', $m['m']); ?><tr><th scope="row"><?php echo le($d ? $d->format('M Y') : $m['m']); ?></th><?php foreach ($HIT as $h => $label) { ?><td><?php echo ln($m[$h]); ?></td><?php } ?></tr><?php } ?>
    </tbody></table></div><?php } ?>
    <?php if ($more['schools']) { ?><p>Schools its visitors had saved, in the last three months: <?php echo le(implode(', ', array_map(function ($x) { return $x['name'] . ' (' . number_format($x['n']) . ')'; }, $more['schools']))); ?>.</p><?php } ?>
    <?php } ?>
    <p class="hint">Numbers only, nothing about who, and the same ones its manager sees.<?php if (!$more) { ?> A premium listing’s page has them month by month.<?php } ?></p><?php } ?>
  </section>

  <section id="has">
    <h2>Words, offer and photos</h2>
    <?php if (!$texts && !$photos) { ?><p>None.</p><?php } else { ?>
    <ul class="lst-has"><?php foreach ($texts as $x) { ?><li><b><?php echo $TEXT[$x['kind']] ?? le($x['kind']); ?></b>: <?php echo $x['status'] === 'ok' ? 'approved' : 'waiting for a look, sent ' . le(lst_day($x['created'])); ?><?php if ($x['kind'] === 'offer' && $x['until'] !== '') echo ', until ' . le(lst_iso_day($x['until'])); ?><?php if ($decide) { ?><pre class="edit-ask"><?php echo le($textBody($x)); ?></pre><?php } ?></li><?php } ?>
    <?php foreach ($photos as $x) { ?><li><b><?php echo $x['kind'] === 'logo' ? 'Logo' : 'Photo'; ?></b>: <?php echo $x['status'] === 'ok' ? 'approved' : 'waiting for a look, sent ' . le(lst_day($x['created'])); ?><?php if ($decide) { ?><br><img class="review-photo" src="../updates/?photo=<?php echo (int) $x['id']; ?>" alt="<?php echo le($x['alt']); ?>" loading="lazy"><?php } ?></li><?php } ?></ul>
    <?php if (!$s['premium']) { ?><p class="hint">These show to families only while the listing is premium.</p><?php } ?>
    <?php if ($s['new']) { ?><p><a href="../updates/">Open Updates to approve</a></p><?php } ?><?php } ?>
  </section>

  <?php if ($EVENTS_ON) { ?><section id="events">
    <h2>Events<?php if ($events) echo ' (' . count($events) . ')'; ?></h2>
    <?php if (!$events) { ?><p>None in the last 60 days or ahead.</p><?php } else { ?><ul><?php foreach ($events as $e) { ?><li><?php if ($e['title'] === '') { ?><b><?php echo le($e['kind']); ?></b><?php } else { if ($e['url'] !== '') { ?><a href="<?php echo le($e['url']); ?>"><?php echo le($e['title']); ?></a><?php } else { ?><b><?php echo le($e['title']); ?></b><?php } ?> (<?php echo le($e['kind']); ?>)<?php } ?>, <?php echo le($e['when']); ?>. <?php echo le(rtrim($e['say'], '.')); ?>.</li><?php } ?></ul><?php } ?>
    <?php if ($s['claim'] === 'ok') { ?><p class="hint"><?php echo (int) $used; ?> of the <?php echo $limit === 1 ? 'one it' : (int) $limit . ' it'; ?> can have up at once.</p><?php } ?>
    <?php foreach ($sources as $x) { ?><p>Brings events in from <?php if ($x['kind'] === 'page') { ?>its events page, <a href="<?php echo le($x['url']); ?>" rel="noopener noreferrer" target="_blank"><?php echo le($x['url']); ?></a><?php } else { ?>a Google Sheet<?php } ?>: <?php echo (int) $x['ok'] === 0 ? 'waiting for a yes, since the page is on another site' : ((int) $x['ok'] < 0 ? 'turned down, since the page is on another site' : ((int) $x['read'] > 0 ? 'last read ' . le(lst_day($x['read'])) : 'not read yet')); ?>.</p><?php } ?>
    <?php if ($found) { ?><p class="hint"><?php echo lplural($found, 'event found there', 'events found there'); ?>, waiting for its manager’s OK or skipped.</p><?php } ?>
  </section><?php } ?>

  <section id="updates">
    <h2>What its managers sent<?php if ($edits) echo ' (' . (count($edits) === 20 ? 'the last 20' : count($edits)) . ')'; ?></h2>
    <?php if (!$edits) { ?><p>Nothing yet.</p><?php } else { ?><ul class="lst-edits"><?php foreach ($edits as $e) { ?><li><?php echo le(lst_day($e['created'])); ?>, <?php echo isset($e['kind']) && $e['kind'] === 'fields' ? 'from its listing tools' : 'a written update'; ?>. <b><?php echo le($e['say']); ?></b><?php if ($decide) { ?><details><summary>What it says, and who sent it</summary><p class="hint">From <?php echo le($e['first'] . ' ' . $e['last']); ?> &lt;<?php echo le($e['email']); ?>&gt;</p><pre class="edit-ask"><?php echo le($e['body']); ?></pre></details><?php } ?></li><?php } ?></ul>
    <p><a href="../updates/">Open Updates to approve</a></p><?php } ?>
  </section>

  <section id="reviews">
    <h2>Reviews</h2>
    <p><?php echo $one['r'] ? lplural($one['r'], 'review', 'reviews') . ' on the site.' : 'None on the site.'; ?></p>
    <?php if ($reviews) { ?><ul><?php foreach ($reviews as $r) { ?><li>Sent <?php echo le(lst_day($r['created'])); ?>: <?php echo $r['status'] === 'held' ? 'held. ' . le(isset(REVIEW_HOLDS[$r['hold']]) ? REVIEW_HOLDS[$r['hold']] : 'It needs a look.') : 'being checked'; ?></li><?php } ?></ul><?php if ($decide) { ?><p><a href="../needs/#reviews">Open Needs you</a></p><?php } ?><?php } ?>
  </section>

  <?php if ($seesDid) { ?><section id="did">
    <h2>What the team did<?php if ($didN) echo ' (' . ($didN > count($did) ? 'the last ' . count($did) . ' of ' . number_format($didN) : $didN) . ')'; ?></h2>
    <?php if (!$did) { ?><p>Nothing yet, or nothing since this began to be kept.</p><?php } else { ?><ul class="did-short"><?php foreach ($did as $r) { ?><li><?php echo le(did_when($r['at'], 'M j, Y, g:i a')); ?>, <b><?php echo le($didWho[$r['who']] ?? $r['who']); ?></b>: <?php echo le($r['line']); ?>.</li><?php } ?></ul>
    <?php if (edit_can('publish')) { ?><p><a href="../actions/?l=<?php echo le(rawurlencode($key)); ?>">See them on Who did what</a></p><?php } ?><?php } ?>
  </section><?php } ?>
<?php } else { ?>
<?php if ($key !== '') { ?><p class="flag" role="status">There’s no listing at that address on the site now.</p><?php } ?>
  <form method="get" action="./" class="panel lst-filter" role="search">
    <div class="lst-q"><label for="lst-q">Name</label><input id="lst-q" type="search" name="q" value="<?php echo le($f['q']); ?>" maxlength="80" autocomplete="off"></div>
    <?php echo $pick('claimed', 'Claimed', array('yes' => 'Claimed', 'no' => 'Not claimed', 'waiting' => 'A claim waiting'), $f['claimed'], 'Either'); ?>
    <?php if ($PREMIUM_ON) echo $pick('premium', 'Premium', array('yes' => 'Premium', 'no' => 'Not premium'), $f['premium'], 'Either'); ?>
    <?php echo $pick('kind', 'Kind', $KINDS, $f['kind'], 'Every kind'); ?>
    <?php echo $pick('hood', 'Neighborhood', $HOODS + array('none' => 'None listed'), $f['hood'], 'Everywhere'); ?>
    <?php echo $pick('school', 'On a school’s page', $SCHOOLS_AZ, $f['school'], 'Any school'); ?>
    <p class="lst-act"><button type="submit" class="btn primary">Show</button><?php if ($q) { ?> <a href="./">Clear</a><?php } ?></p>
  </form>
  <h2 id="listings"><?php echo lplural(count($rows), 'listing', 'listings'); ?><?php if ($words) echo ' ' . le(implode(', ', $words)); ?></h2>
  <p class="hint"><?php echo number_format($claimedAll); ?> of all <?php echo number_format($shown); ?> are claimed. Active means that someone who holds the listing said whether there’s space, answered families, posted or changed an event, or sent a change or an offer line.</p>
  <?php if ($TESTS) { ?><p class="hint">Your test listings aren’t counted: <?php $i = 0; foreach ($TESTS as $k => $n) { if ($i++) echo ', '; ?><a href="<?php echo le('./?l=' . rawurlencode($k)); ?>"><?php echo le($n); ?></a><?php } ?>.</p><?php } ?>
  <?php if (!$rows) { ?><p>No listing fits all of that. <a href="./">See them all</a></p><?php } else { ?>
  <p><a class="btn" href="<?php echo le($to(array('download' => 1))); ?>" download>Download these <?php echo number_format(count($rows)); ?></a> <span class="hint">A file a spreadsheet opens.<?php if ($decide) { ?> It has managers’ names and addresses in it, because your account sees them here.<?php } ?></span></p>
  <?php echo $pager(); ?>
  <ol class="cl-list lst<?php echo $PREMIUM_ON ? '' : ' lst-no-prem'; ?>" aria-labelledby="listings">
    <li class="cl-head" aria-hidden="true"><span>Listing</span><span>Claimed</span><?php if ($PREMIUM_ON) { ?><span>Premium</span><?php } ?><span>Manager last active</span><span>What it has</span><span>Asking</span></li>
    <?php foreach ($view as $k => $r) { list($x, $s) = $r; ?><li class="cl-row" data-listing="<?php echo le($k); ?>">
      <div class="cl-cell cl-name"><span class="cl-k">Listing</span><b><a href="<?php echo le('./?l=' . rawurlencode($k)); ?>"><?php echo le($x['n']); ?></a></b><span class="hint"><?php echo le($kindNames($x)); ?><?php if ($x['h']) echo ' · ' . le($hoodNames($x)); ?><?php if ($f['school'] !== '') echo ' · ' . le($REL[$x['sc'][$f['school']]] . ' ' . $SCHOOLS[$f['school']]); ?></span></div>
      <div class="cl-cell lst-claim"><span class="cl-k">Claimed</span><?php if ($s['claim'] === 'ok') { ?><b><?php echo le(lst_day($s['since'])); ?></b><span class="hint"><?php echo le($s['how']); ?></span><?php foreach ($s['people'] as $p) { ?><span class="lst-mgr"><?php echo le($p['name']); ?> <span class="hint cl-mail"><?php echo le($p['email']); ?></span></span><?php } ?><?php } else { ?><span class="hint">No</span><?php } ?><?php if ($s['waiting']) { ?><b class="lst-wait"><?php echo $s['waiting'] === 1 ? 'A claim is waiting' : $s['waiting'] . ' claims are waiting'; ?></b><?php } ?></div>
      <?php if ($PREMIUM_ON) { ?><div class="cl-cell"><span class="cl-k">Premium</span><?php if ($s['premium']) { ?><b><?php echo le(lst_day($s['premium']['since'])); ?></b><span class="hint"><?php echo le(lst_paid($s['premium'])); ?></span><?php } else { ?><span class="hint">No</span><?php } ?></div><?php } ?>
      <div class="cl-cell"><span class="cl-k">Manager last active</span><?php if ($s['did']) { ?><?php echo le(lst_day($s['did'][0])); ?><span class="hint"><?php echo le(MGR_DID[$s['did'][1]]); ?></span><?php } else { ?><span class="hint"><?php echo $s['claim'] === 'ok' ? 'Nothing yet' : 'No manager'; ?></span><?php } ?></div>
      <div class="cl-cell"><span class="cl-k">What it has</span><?php $has = lst_has($s); if ($s['space']) { ?><span><?php echo le(LST_SPACE[$s['space'][0]] ?? $s['space'][0]); ?> <span class="hint">(<?php echo le(lst_day($s['space'][1])); ?>)</span></span><?php } ?><?php if ($has !== '') { ?><span><?php echo le(ucfirst($has)); ?></span><?php } ?><?php if ($s['new']) { ?><b class="lst-wait"><?php echo (int) $s['new']; ?> waiting for a look</b><?php } ?><?php if (!$s['space'] && $has === '' && !$s['new']) { ?><span class="hint">Nothing added</span><?php } ?></div>
      <div class="cl-cell"><span class="cl-k">Families asking</span><?php echo $s['asks'] + $s['spots'] ? '<b>' . number_format($s['asks'] + $s['spots']) . '</b>' : '<span class="hint">None</span>'; ?></div>
    </li><?php } ?>
  </ol>
  <?php echo $pager(); ?>
  <?php } ?>
<?php } ?>
</div>
