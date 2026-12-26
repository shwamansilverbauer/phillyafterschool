<?php
// School closings (step P8 of the master plan; docs/closures.md): what the closings watch last read on the District's
// site, each closing it found with who was told and how programs answered, and Take it back, which takes an alert
// down at once and sends everyone it reached a correction. The dry run reads the District's site now, the way the
// watch does, and changes nothing; "Send a test to my phone" sends one sample notification to your own devices.
// Generated into edit/closures/index.php by build.mjs, which fills in the marked lines (the config with the watch's
// settings, the sign-in check, the GitHub helpers, the watch's own code) and lays out the page from the parts after
// /*HERO*/ and /*BODY*/; edit this file, not the copy in dist/. It opens with Decide or Publish; taking an alert back
// and the dry run need Publish (step A1: until step A5, only an owner has it).
/*CONFIG*/
/*AUTH*/
/*ACTIONS*/
/*GH*/
/*CLOSURES*/
edit_open(array('decide', 'publish'));
$db = edit_db();
$can = edit_can('publish');
$csrf = hash_hmac('sha256', 'closures-form', edit_key());
$said = isset($_GET['said']) && is_string($_GET['said']) ? substr($_GET['said'], 0, 400) : '';
$focus = isset($_GET['e']) && ctype_digit((string) $_GET['e']) ? (int) $_GET['e'] : 0;
// now, or under the tests' server the moment a test names, as the API's closings clock does
$clock = PHP_SAPI === 'cli-server' && (string) getenv('PAS_TEST_PUSH') !== '' && isset($_GET['test_clock']) && ctype_digit((string) $_GET['test_clock']) ? (int) $_GET['test_clock'] : time();
function ce($v) { return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8'); }
function cwhen($t) { $d = new DateTime('@' . (int) $t); $d->setTimezone(new DateTimeZone('America/New_York')); return $d->format('D M j, g:i a'); }
// One query against the accounts database, or no rows while its tables don't exist yet (nothing has been watched).
function cq($sql, $args = array()) {
  global $db;
  if ($db === null) return array();
  try { $st = $db->prepare($sql); $st->execute($args); return $st->fetchAll(PDO::FETCH_ASSOC); } catch (Exception $e) { return array(); }
}
function cmeta($k) { $r = cq('SELECT v FROM meta WHERE k = ?', array($k)); return $r ? (string) $r[0]['v'] : ''; }

$dry = null;
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  $ok = isset($_POST['csrf']) && is_string($_POST['csrf']) && hash_equals($csrf, $_POST['csrf']);
  $do = isset($_POST['do']) && is_string($_POST['do']) ? $_POST['do'] : '';
  $id = isset($_POST['e']) ? (int) $_POST['e'] : 0;
  $msg = 'That didn’t go through. Try again.'; $tail = '';
  if ($ok && !$can) $msg = 'Your account can’t do that. It needs Publish, which only an owner has for now.';
  elseif ($ok && $do === 'dry') {
    $dry = cl_read($CL, $clock);   // read now, change nothing: the page shows what it found below
  } elseif ($ok && $do === 'recall' && $id > 0 && $db !== null) {
    $who = edit_account();
    try {
      $st = $db->prepare("UPDATE closure_events SET state = 'recalled', recalled = ?, recalled_by = ? WHERE id = ? AND state = 'live'");
      $st->execute(array($clock, $who ? $who['email'] : '', $id));
      $msg = $st->rowCount() === 1 ? 'Taken back. It’s off the closings page and the school pages now, and a correction is going to everyone it reached.' : 'That one was already taken back, or is over.';
      if ($st->rowCount() === 1) { $tail = '&sent=1'; edit_did('closure_back', (string) $id); }   // on Who did what (step A4)
    } catch (Exception $e) { $msg = 'The database couldn’t be written just now. Try again.'; }
  }
  if ($dry === null) { header('Location: ./?said=' . rawurlencode($msg) . $tail . ($id ? '&e=' . $id . '#e' . $id : ''), true, 303); exit; }
}
$today = cl_day_ny($clock);
$last = json_decode(cmeta('closures_last'), true);
$blind = cmeta('closures_blind');
$events = cq('SELECT * FROM closure_events ORDER BY id DESC LIMIT 30');
$counts = array(); foreach (cq("SELECT event_id, role, COUNT(*) AS n, SUM(fixed) AS f FROM closure_sent WHERE how NOT IN ('', 'none') GROUP BY event_id, role") as $r) $counts[(int) $r['event_id']][$r['role']] = array((int) $r['n'], (int) $r['f']);
$answered = array(); foreach (cq('SELECT event_id, COUNT(*) AS n FROM closure_answers GROUP BY event_id') as $r) $answered[(int) $r['event_id']] = (int) $r['n'];
$asked = cq('SELECT COUNT(DISTINCT user_id) AS n FROM closure_optins');
$state = !empty($CL['families']) ? 'families' : (!empty($CL['watch']) ? 'watch' : 'off');
$findWords = function ($xs) { $out = array(); foreach ((array) $xs as $x) if (is_array($x)) $out[] = $x; return $out; };
?>
/*HERO*/
    <h1>School closings</h1>
    <p class="lede">What the closings watch read on the District’s site, each closing it found, who was told, and how programs answered. Taking one back takes it down at once and sends a correction to everyone it reached.</p>
/*BODY*/
<div class="prose stats closings" data-closures-admin>
<?php if ($said !== '') { ?><div class="panel cl-said" role="status"><p><?php echo ce($said); ?></p></div><?php } ?>
  <section class="panel">
    <h2>The watch</h2>
    <p><?php if ($state === 'off') { ?>Off. Nothing reads the District’s site. Turn on <b>The closings watch, for you only</b> on <a href="../switches/">Switches</a> to start, and <b>School closings for families and programs</b> once you trust it.<?php } elseif ($state === 'watch') { ?>On, for you only: you’re notified of each closing it finds, and no family or program is told.<?php } else { ?>On for families and programs: each closing it finds is public at once, the families who asked are told, and programs get the roll call. <?php echo $asked ? (int) $asked[0]['n'] : 0; ?> accounts have asked about a school.<?php } ?></p>
    <p class="hint">It reads <a href="<?php echo ce($CL['source']); ?>?orderby=modified&amp;order=desc&amp;per_page=10&amp;_fields=id,modified_gmt,link,title" rel="noopener">the District’s newest posts</a> every ten minutes, from 4:30 am to 10:30 pm in the school year, and takes a closing only when two reads at least <?php echo (int) $CL['confirm']; ?> minutes apart say the same thing. <a href="<?php echo ce($CL['page']); ?>" rel="noopener">The District’s protocol</a>.</p>
<?php if ($blind !== '') { ?>    <p class="cl-bad"><b>It can’t read the District’s site</b> since <?php echo ce(cwhen((int) $blind)); ?>: the site answers, but not in the shape the watch reads. No alert goes out until it can. A session can fix the reader (src/server/closures.php).</p>
<?php } ?>
<?php if (is_array($last)) { ?>    <p>Last read <?php echo ce(cwhen((int) $last['at'])); ?>: <?php echo $last['state'] === 'ok' ? ((int) $last['looked'] ? (int) $last['looked'] . ' post' . ((int) $last['looked'] === 1 ? '' : 's') . ' that looked like a closing.' : 'nothing that looks like a closing.') : ce($last['state'] === 'down' ? 'the District’s site didn’t answer (' . $last['why'] . ').' : 'it couldn’t read it (' . $last['why'] . ').'); ?></p>
<?php foreach (array('hits' => 'Waiting for its second read, or already out', 'unplaced' => 'Looked like a closing, but it couldn’t place it (nothing went out)', 'other' => 'Set aside') as $k => $h) { $xs = $findWords(isset($last[$k]) ? $last[$k] : array()); if (!$xs) continue; ?>
    <h3><?php echo ce($h); ?></h3>
    <ul><?php foreach ($xs as $x) { ?><li><a href="<?php echo ce($x['link']); ?>" rel="noopener">“<?php echo ce($x['title']); ?>”</a><?php echo $x['day'] !== '' ? ' (' . ce($x['day']) . ')' : ''; ?><?php echo $x['why'] !== '' ? ': ' . ce($x['why']) : ''; ?></li><?php } ?></ul>
<?php } } else { ?>    <p>It hasn’t read the District’s site yet.</p>
<?php } ?>
<?php if ($can) { ?>    <form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo ce($csrf); ?>"><input type="hidden" name="do" value="dry"><button class="btn" type="submit">Read the District’s site now (a dry run)</button> <button class="btn" type="button" data-cl-test>Send a test to my phone</button> <span class="hint" data-cl-said aria-live="polite"></span></form>
<?php } ?>
  </section>
<?php if ($dry !== null) { ?>
  <section class="panel cl-dry" id="dry">
    <h2>The dry run</h2>
    <p>Read <?php echo ce(cwhen($clock)); ?>. <?php echo $dry['state'] === 'ok' ? 'The District’s site answered in the shape the watch reads.' : ($dry['state'] === 'down' ? 'The District’s site didn’t answer: ' . ce($dry['why']) . '.' : 'It answered, but not in the shape the watch reads: ' . ce($dry['why']) . '. The watch would notify you once, and send nothing.'); ?> Nothing was saved and nobody was told.</p>
<?php if ($dry['state'] === 'ok') { ?>
    <p>The newest posts: <?php echo count($dry['titles']); ?>. Of them, <?php echo (int) $dry['looked']; ?> looked like a closing.</p>
    <ul><?php foreach (array_slice($dry['titles'], 0, 10, true) as $t) { ?><li>“<?php echo ce($t); ?>”</li><?php } ?></ul>
<?php foreach (array('hits' => 'Would go out after a second read', 'unplaced' => 'Would be left for you, with a notification', 'other' => 'Would be set aside') as $k => $h) { if (!$dry[$k]) continue; ?>
    <h3><?php echo ce($h); ?></h3>
    <ul><?php foreach ($dry[$k] as $x) { ?><li>“<?php echo ce($x['title']); ?>”: <?php echo ce(cl_kind_words($x['kind'])); ?><?php echo isset($x['day']) ? ', ' . ce($x['day']) : ''; ?><?php echo isset($x['schools']) ? ', ' . ce(cl_school_words($x['schools'], $CL['schools'])) : ''; ?><?php echo isset($x['why']) ? ' (' . ce($x['why']) . ')' : ''; ?></li><?php } ?></ul>
<?php } } ?>
  </section>
<?php } ?>
  <section class="panel">
    <h2>Closings found</h2>
<?php if (!$events) { ?>    <p>None yet.</p>
<?php } ?>
<?php foreach ($events as $e) { $sc = json_decode((string) $e['schools'], true) ?: array(); $c = isset($counts[(int) $e['id']]) ? $counts[(int) $e['id']] : array(); $live = $e['state'] === 'live' && $e['day'] >= $today; ?>
    <article class="cl-event<?php echo (int) $e['id'] === $focus ? ' is-focus' : ''; ?>" id="e<?php echo (int) $e['id']; ?>">
      <h3><?php echo ce(cl_kind_words((string) $e['kind'])); ?>, <?php echo ce(gmdate('D M j', strtotime($e['day'] . ' 12:00:00 UTC'))); ?>: <?php echo ce($sc === array('*') ? 'District-wide' : cl_school_words($sc, $CL['schools'])); ?></h3>
      <p>“<?php echo ce($e['sentence']); ?>” <a href="<?php echo ce($e['link']); ?>" rel="noopener">The District’s post</a>. First seen <?php echo ce(cwhen((int) $e['seen'])); ?>, out <?php echo ce(cwhen((int) $e['made'])); ?>.<?php echo (int) $e['named'] > count($sc) && $sc !== array('*') ? ' The post names ' . (int) $e['named'] . ' schools; these are the ones on the site.' : ''; ?></p>
      <p class="hint"><?php if (!(int) $e['families']) { ?>Found while families’ side was off: nobody was told.<?php } else { ?>Told: <?php echo isset($c['parent']) ? $c['parent'][0] : 0; ?> families, <?php echo isset($c['manager']) ? $c['manager'][0] : 0; ?> program managers. Programs that answered: <?php echo isset($answered[(int) $e['id']]) ? $answered[(int) $e['id']] : 0; ?>.<?php } ?></p>
<?php if ($e['state'] === 'recalled') { ?>      <p class="cl-bad">Taken back <?php echo ce(cwhen((int) $e['recalled'])); ?>. Corrections sent: <?php echo (isset($c['parent']) ? $c['parent'][1] : 0) + (isset($c['manager']) ? $c['manager'][1] : 0); ?>.</p>
<?php } elseif ($live && $can) { ?>      <form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo ce($csrf); ?>"><input type="hidden" name="do" value="recall"><input type="hidden" name="e" value="<?php echo (int) $e['id']; ?>"><button class="btn" type="submit">Take it back</button> <span class="hint">It comes off the closings page and every school page at once, and everyone it reached gets a correction.</span></form>
<?php } elseif ($live) { ?>      <p class="hint">Taking it back needs Publish.</p>
<?php } ?>
    </article>
<?php } ?>
  </section>
</div>
<script>
(function () {
  var api = '../../groups/api.php';
  var post = function (action, body) { return fetch(api + '?action=' + action, { method: 'POST', credentials: 'same-origin', headers: { 'X-PAS': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }).then(function (r) { return r.json(); }).catch(function () { return { ok: false, message: 'That didn’t go through.' }; }); };
  var said = document.querySelector('[data-cl-said]');
  var test = document.querySelector('[data-cl-test]');
  if (test) test.addEventListener('click', function () { test.disabled = true; post('closure_test').then(function (r) { test.disabled = false; if (said) said.textContent = r.ok ? 'Sent to ' + r.sent + (r.sent === 1 ? ' device.' : ' devices.') : (r.message || 'That didn’t go through.'); }); });
  // just taken back: start the corrections now rather than at the next ten-minute call
  if (/[?&]sent=1\b/.test(location.search)) post('closures_watch', { send: 1 });
})();
</script>
