<?php
// Emails out (/edit/sent/, step A2 of the master plan; docs/emails.md, "Emails out"): what went out in the last 60
// days, by which sender, and what tomorrow morning's email will say for a school or a listing. Four blocks: the site's
// own emails (each one by the name it has on The site's emails, sent and refused by day, from the "sent:<id>" and
// "failed:<id>" counts its mailer keeps), the morning and Sunday emails Klaviyo sends (the totals the morning job hands
// the site), outreach (the mailbox script's sender, while it is on), and phone notifications. Numbers only: never who,
// and never an email's words (the site keeps no copy of any email it sent). Opens with Emails, like The site's emails.
// Generated into edit/sent/index.php by build.mjs, which fills in the marked lines (the config with every email's id
// and name, the sign-in check, and the API's own push_due(), push_note(), push_ahead(), push_space(), push_feed() and newat_entries() for "Tomorrow
// morning") and lays out the page from the parts after /*HERO*/ and /*BODY*/; edit this file, not the copy in dist/.
/*CONFIG*/
/*AUTH*/
/*GH*/
/*DUE*/
edit_open(array('emails'));
function se($v) { return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8'); }
function sn($n) { return $n ? number_format($n) : '<span class="nil">0</span>'; }
$tz = new DateTimeZone('America/New_York');
$today = (new DateTime('now', $tz))->format('Y-m-d');
$since = (new DateTime('-59 days', $tz))->format('Y-m-d');   // 60 days, today among them
$week = (new DateTime('-6 days', $tz))->format('Y-m-d');
$dayName = function ($iso) { $d = DateTime::createFromFormat('!Y-m-d', $iso, new DateTimeZone('UTC')); return $d ? $d->format('D M j') : $iso; };

// ----- the counts, from the accounts database -----
$db = edit_db();
$mail = array();     // id => day => array(sent, refused)
$alerts = array();   // day => array(people, dates)
$push = array();     // day => delivered
if ($db !== null) {
  try {
    $st = $db->prepare("SELECT k, day, n FROM tally WHERE day >= ? AND (k LIKE 'sent:%' OR k LIKE 'failed:%' OR k IN ('alerts_people', 'alerts_dates', 'push_sent')) ORDER BY day DESC");
    $st->execute(array($since));
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
      $k = (string) $r['k']; $d = (string) $r['day']; $n = (int) $r['n'];
      if ($k === 'push_sent') { $push[$d] = $n; continue; }
      if ($k === 'alerts_people' || $k === 'alerts_dates') { if (!isset($alerts[$d])) $alerts[$d] = array(0, 0); $alerts[$d][$k === 'alerts_people' ? 0 : 1] = $n; continue; }
      $failed = strpos($k, 'failed:') === 0;
      $id = substr($k, $failed ? 7 : 5);
      if (!isset($mail[$id][$d])) $mail[$id][$d] = array(0, 0);
      $mail[$id][$d][$failed ? 1 : 0] += $n;
    }
  } catch (Exception $e) { /* no tally table until the accounts service has run once */ }
}

// ----- block 1: the site's own emails, in the order The site's emails lists them -----
$NAMES = array(); foreach ($EMAILS_OUT as $e) $NAMES[$e[0]] = $e;
$row = function ($id) use ($mail, $week) {
  $days = isset($mail[$id]) ? $mail[$id] : array();
  $r = array('sent' => 0, 'refused' => 0, 'week' => 0, 'last' => '', 'days' => $days);
  foreach ($days as $d => $c) { $r['sent'] += $c[0]; $r['refused'] += $c[1]; if ($d >= $week) $r['week'] += $c[0]; if ($c[0] && $d > $r['last']) $r['last'] = $d; }
  return $r;
};
$rows = array(); $quiet = array();
foreach ($EMAILS_OUT as $e) {
  $r = $row($e[0]);
  if ($r['sent'] || $r['refused']) $rows[] = array($e[0], $e[1], $e[2], $r);   // linked when it is on The site's emails
  elseif ($e[2]) $quiet[] = $e;   // on The site's emails, and not sent in 60 days
}
// Notes to the site's own address have no page on The site's emails; an id no email has now is one renamed since.
foreach (array_keys($mail) as $id) {
  if (isset($NAMES[$id])) continue;
  $r = $row($id);
  if ($id === 'notice') $rows[] = array($id, 'Notes to the site’s own address (new accounts, claims, schools asked for)', false, $r);
  elseif ($id === 'other') $rows[] = array($id, 'Emails sent without saying which one they were', false, $r);
  else $rows[] = array($id, 'An email under a name it no longer has (' . $id . ')', false, $r);
}
$byDay = array();
foreach ($mail as $id => $days) foreach ($days as $d => $c) { if (!isset($byDay[$d])) $byDay[$d] = array(0, 0); $byDay[$d][0] += $c[0]; $byDay[$d][1] += $c[1]; }
krsort($byDay);
$total = array(0, 0); foreach ($byDay as $c) { $total[0] += $c[0]; $total[1] += $c[1]; }

// ----- block 3: outreach, while the site's own sender is on (the mailbox script's counts, kept 60 days) -----
$out = array('on' => false, 'paused' => false, 'cap' => 0, 'today' => 0, 'days' => array());
if ($OUTREACH_ON && $db !== null) {
  try {
    $st = $db->prepare("SELECT v FROM meta WHERE k = 'mail_info'"); $st->execute();
    $info = json_decode((string) $st->fetchColumn(), true);
    if (is_array($info) && isset($info['outreach']) && is_array($info['outreach'])) {
      $o = $info['outreach'];
      $out = array('on' => !empty($o['on']), 'paused' => !empty($o['paused']), 'cap' => isset($o['cap']) ? (int) $o['cap'] : 0, 'today' => isset($o['today']) ? (int) $o['today'] : 0, 'days' => array());
      if (isset($o['days']) && is_array($o['days'])) foreach ($o['days'] as $d => $c) if (is_string($d) && $d >= $since && is_array($c)) $out['days'][$d] = $c;
      krsort($out['days']);
    }
  } catch (Exception $e) { /* nothing from the script yet */ }
}

// ----- Tomorrow morning: what a follower of one school or listing is due, by the same rules as the emails -----
$tomorrow = (new DateTime('tomorrow', $tz))->format('Y-m-d');
if (PHP_SAPI === 'cli-server' && (string) getenv('PAS_TEST_PUSH') !== '' && isset($_GET['day']) && is_string($_GET['day']) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $_GET['day'])) $tomorrow = $_GET['day'];   // the tests only
$picked = isset($_GET['for']) && is_string($_GET['for']) ? $_GET['for'] : '';
$pickName = '';
foreach ($PICK as $g) foreach ($g[1] as $p) if ($p[0] === $picked) $pickName = $p[1];
$due = null; $sunday = array(); $feedOk = true;
if ($pickName !== '') {
  $feed = push_feed();
  // what programs say about space (step C3), as the emails will end with it
  if ($feed && isset($feed['space'])) {
    $space = array();
    try { foreach ($db->query("SELECT s.listing, s.state, s.updated FROM space s WHERE s.updated > " . (time() - SPACE_DAYS * 86400) . " AND EXISTS (SELECT 1 FROM claims c WHERE c.listing = s.listing AND c.status = 'ok')") as $x) $space[$x['listing']] = array('s' => $x['state'], 't' => (int) $x['updated']); } catch (Throwable $e) { $space = array(); }
    $feed = push_space($feed, $tomorrow, $space);
  }
  if (!$feed) $feedOk = false;
  else {
    $feed['alerts'] = array_merge($feed['alerts'], newat_entries($feed, $tomorrow));   // what's new at a school, once a month (step P9d)
    $a = push_ahead(array($picked), array(), $feed, $tomorrow, 1);
    $due = isset($a[$tomorrow]) ? $a[$tomorrow] : array();
    if ($picked[0] === 's') { $w = push_ahead(array('w:' . substr($picked, 2)), array(), $feed, $tomorrow, 1); $sunday = array_values(array_filter(isset($w[$tomorrow]) ? $w[$tomorrow] : array(), function ($x) { return $x['kind'] !== 'new'; })); }   // what's new there is in the list above already
  }
}
$longDay = function ($iso) { $d = DateTime::createFromFormat('!Y-m-d', $iso, new DateTimeZone('UTC')); return $d ? $d->format('l, F j') : $iso; };
?>
/*HERO*/
    <h1>Emails out</h1>
    <p class="lede">What went out in the last 60 days, and by which sender. Numbers only: never who, and never an email’s words.</p>
/*BODY*/
<div class="prose stats" data-sent-page>
  <p class="sent-jump"><a href="#site">The site’s own emails</a> · <a href="#morning">The morning and Sunday emails</a> · <a href="#outreach">Outreach</a> · <a href="#notifications">Notifications</a> · <a href="#tomorrow">Tomorrow morning</a></p>

  <section id="site">
  <h2>The site’s own emails</h2>
  <p>Sign-in codes, invitations, the notes to program managers, the answers to suggestions and the rest of <a href="../emails/">The site’s emails</a>, sent by the site’s own mailer (Postmark, or the host’s mail when Postmark isn’t set up). “Refused” is an email the mail service or the host wouldn’t take.</p>
  <?php if (!$rows) { ?><p class="hint">Nothing counted yet. Each email the site sends is counted from the day Emails out went up.</p><?php } else { ?>
  <p><b><?php echo number_format($total[0]); ?></b> sent in 60 days<?php if ($total[1]) { ?>, <b><?php echo number_format($total[1]); ?></b> refused<?php } ?>. Tap an email for its days.</p>
  <div class="sent-list">
  <?php foreach ($rows as $x) { $r = $x[3]; ?><details class="sent-row" id="sent-<?php echo se($x[0]); ?>">
    <summary><span class="sent-name"><?php if ($x[2]) { ?><a href="../emails/#email-<?php echo se($x[0]); ?>"><?php echo se($x[1]); ?></a><?php } else { echo se($x[1]); } ?></span>
      <span class="sent-sum"><?php echo number_format($r['sent']); ?> sent<?php if ($r['week']) { ?> (<?php echo number_format($r['week']); ?> in the last 7 days)<?php } ?><?php if ($r['refused']) { ?>, <b class="sent-bad"><?php echo number_format($r['refused']); ?> refused</b><?php } ?><?php if ($r['last'] !== '') { ?>. Last sent <?php echo se($dayName($r['last'])); ?><?php } ?>.</span></summary>
    <table class="stat-table"><thead><tr><th scope="col">Day</th><th scope="col">Sent</th><th scope="col">Refused</th></tr></thead><tbody>
    <?php foreach ($r['days'] as $d => $c) { ?><tr><th scope="row"><?php echo se($dayName($d)); ?></th><td><?php echo sn($c[0]); ?></td><td><?php echo sn($c[1]); ?></td></tr><?php } ?>
    </tbody></table>
  </details>
  <?php } ?>
  </div>
  <details class="sent-days"><summary>Every day, all of them together</summary>
    <div class="stat-scroll"><table class="stat-table"><thead><tr><th scope="col">Day</th><th scope="col">Sent</th><th scope="col">Refused</th></tr></thead><tbody>
    <?php foreach ($byDay as $d => $c) { ?><tr><th scope="row"><?php echo se($dayName($d)); ?></th><td><?php echo sn($c[0]); ?></td><td><?php echo sn($c[1]); ?></td></tr><?php } ?>
    </tbody><tfoot><tr><th scope="row">60 days</th><td><?php echo sn($total[0]); ?></td><td><?php echo sn($total[1]); ?></td></tr></tfoot></table></div>
  </details>
  <?php } ?>
  <?php if ($quiet) { ?><p class="hint sent-quiet">Not sent in the last 60 days: <?php $i = 0; foreach ($quiet as $e) { if ($i++) echo ' · '; ?><a href="../emails/#email-<?php echo se($e[0]); ?>"><?php echo se($e[1]); ?></a><?php } ?>.</p><?php } ?>
  </section>

  <section id="morning">
  <h2>The morning and Sunday emails</h2>
  <p>The dates emails Klaviyo sends from the site’s dates feed: the news of a sign-up date, its reminders, days off, the welcome email, on Sundays this week at your school, and on the first Sunday of a month what’s new at a school (while that is on at <a href="../switches/">Switches</a>). Each morning the job that tells Klaviyo who is due one hands the site the day’s totals: how many people got an email, and how many dates those emails carried between them.</p>
  <?php if (!$alerts) { ?><p class="hint">Nothing counted yet. The morning job hands its totals over from the day Emails out went up.</p><?php } else { ?>
  <div class="stat-scroll"><table class="stat-table"><thead><tr><th scope="col">Morning</th><th scope="col">People emailed</th><th scope="col">Dates in them</th></tr></thead><tbody>
  <?php foreach ($alerts as $d => $c) { ?><tr><th scope="row"><?php echo se($dayName($d)); ?></th><td><?php echo sn($c[0]); ?></td><td><?php echo sn($c[1]); ?></td></tr><?php } ?>
  </tbody></table></div>
  <?php } ?>
  </section>

  <section id="outreach">
  <h2>Outreach</h2>
  <?php if (!$OUTREACH_ON) { ?><p>Outreach is sent from the mail-merge sheet, not from the site: the sheet’s “Sent on” and “Replied” columns are its record. The site’s own outreach sender is off.</p>
  <?php } elseif (!$out['days'] && !$out['on']) { ?><p class="hint">The mailbox script hasn’t reported any outreach yet.</p>
  <?php } else { ?>
  <p>The mailbox script’s outreach sender, from contact@: <?php echo $out['on'] ? 'on' : 'off'; ?>, <?php echo number_format($out['today']); ?> sent today against a cap of <?php echo number_format($out['cap']); ?> a day.<?php if ($out['paused']) { ?> <b class="sent-bad">Paused: too many bounces or opt-outs this week.</b><?php } ?></p>
  <div class="stat-scroll"><table class="stat-table"><thead><tr><th scope="col">Day</th><th scope="col">Sent</th><th scope="col">Bounced</th><th scope="col">Opted out</th><th scope="col">Replied</th></tr></thead><tbody>
  <?php foreach ($out['days'] as $d => $c) { ?><tr><th scope="row"><?php echo se($dayName($d)); ?></th><?php foreach (array('sent', 'bounced', 'optout', 'replied') as $k) { ?><td><?php echo sn(isset($c[$k]) ? (int) $c[$k] : 0); ?></td><?php } ?></tr><?php } ?>
  </tbody></table></div>
  <?php } ?>
  </section>

  <section id="notifications">
  <h2>Phone notifications</h2>
  <p>The morning’s notifications to the phones and computers that turned them on, as they were delivered.</p>
  <?php if (!$push) { ?><p class="hint">None delivered in the last 60 days.</p><?php } else { ?>
  <div class="stat-scroll"><table class="stat-table"><thead><tr><th scope="col">Morning</th><th scope="col">Delivered</th></tr></thead><tbody>
  <?php foreach ($push as $d => $n) { ?><tr><th scope="row"><?php echo se($dayName($d)); ?></th><td><?php echo sn($n); ?></td></tr><?php } ?>
  </tbody></table></div>
  <?php } ?>
  </section>

  <section id="tomorrow">
  <h2>Tomorrow morning</h2>
  <p>Pick a school or a listing to see the dates a family that follows it is due tomorrow morning, <?php echo se($longDay($tomorrow)); ?>, worked out the way the morning’s emails and notifications are. Public dates only: nothing here is about anyone’s account.</p>
  <form method="get" action="./#tomorrow" class="sent-pick">
    <label for="sent-for">School or listing</label>
    <select id="sent-for" name="for"><option value="">Pick one</option><?php foreach ($PICK as $g) { ?><optgroup label="<?php echo se($g[0]); ?>"><?php foreach ($g[1] as $p) { ?><option value="<?php echo se($p[0]); ?>"<?php if ($p[0] === $picked) echo ' selected'; ?>><?php echo se($p[1]); ?></option><?php } ?></optgroup><?php } ?></select>
    <button type="submit" class="btn">Show tomorrow</button>
  </form>
  <?php if ($pickName !== '' && !$feedOk) { ?><p class="hint">The dates feed isn’t on the site yet, so there is nothing to work it out from.</p>
  <?php } elseif ($pickName !== '') { ?><div class="panel sent-due" id="due">
    <?php if (!$due) { ?><p>Nothing is due tomorrow morning for a family that follows <?php echo se($pickName); ?>.</p>
    <?php } else { $note = push_note($due, $feed); ?><p>A family that follows <?php echo se($pickName); ?> is due <?php echo count($due) === 1 ? 'one date' : count($due) . ' dates'; ?> tomorrow morning:</p>
    <ul><?php foreach ($due as $a) { $one = push_note(array($a), $feed); ?><li><b><?php echo se($one['title']); ?></b><?php if ($one['body'] !== '') { ?>: <?php echo se($one['body']); ?><?php } ?></li><?php } ?></ul>
    <p class="hint">On a phone that takes notifications, it is one notification: “<?php echo se($note['title']); ?>”<?php if ($note['body'] !== '') { ?>, “<?php echo se($note['body']); ?>”<?php } ?>. By email, it is one email with every date in it.</p>
    <?php } ?>
    <?php if ($sunday) { ?><p>A family that also takes <?php echo se($pickName); ?>’s Sunday email gets this week at the school: <?php $i = 0; foreach ($sunday as $a) { if ($i++) echo '; '; $one = push_note(array($a), $feed); echo '<b>' . se($one['title']) . '</b>'; } ?>.</p><?php } ?>
  </div><?php } ?>
  </section>

  <p class="hint">The dates emails and the welcome series are templates in Klaviyo (their sources are in <code>email/</code> in the repository), and how many were opened and clicked is in Klaviyo, which has its own sign-in. To see any of the site’s own emails in your inbox, use “Send it to me” on <a href="../emails/">The site’s emails</a>.</p>
</div>
