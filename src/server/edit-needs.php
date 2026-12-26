<?php
// The Needs-you page (scaling plan, Phase 3): everything waiting for the owner, on one page built for a phone. Run pull
// requests the gate held (and, while the autopilot isn't on, every open one) with Approve, Decline and Open on GitHub;
// reviews the site's checks or a run held (Phase 6), with Publish (one commit to data/reviews.json) and Decline;
// claims, photos, words and offers and premium sign-ups, with the buttons /edit/claims/ has and what a run said about
// each; items a run held, with
// /edit/queue/'s; mail from people the hold list kept (Phase 5), opened, with a draft reply to edit and Send; the
// shadow report while the autopilot is in shadow; ten of the week's autopilot changes to spot-check; and the switch.
// Generated into edit/needs/index.php by build.mjs, which fills in the marked lines (the config, the sign-in check, the
// GitHub helpers, the autopilot code, the mailbox's code) and lays out the page from the parts after /*HERO*/ and
// /*BODY*/; edit this file, not the copy in dist/.
//
// Who sees what (step A1): the page opens with Decide, Publish or Mail, and shows each person only the blocks their
// permissions cover (needs_for in src/server/autopilot.php). Approve, Decline, Undo and publishing a review need Publish;
// the switch needs Switches; the mail and its buttons need Mail (anyone else sees a count). Until step A5 only an owner
// has those three. They write to GitHub with the key file /edit/ publishes with; Send puts the reply in mail_out, and
// the mailbox script sends it from the site's address within ten minutes. The buttons for claims, photos, words,
// premium and queue items need Decide and post to those pages' own handlers, which check it again, send their emails as
// before and come back here. A manager's update waiting for the owner (step M1) shows its reading, with Apply (Publish)
// and Decline (Decide) posting to Updates to approve, which checks them again; so does an event (step B1), with Publish
// and Decline.
//
// The notice to people in share groups (step C10): one item, for an owner, while "groupWho" is on and it hasn't been
// sent: how many adults it goes to, its words, and Send. Send only marks it (meta "who_notice_at"); the ten-minute job
// (who_run() in the API) sends the emails, one to each person and never twice, so it can't go out again.
//
// Code waiting for you (step W1): every open code pull request, the held ones first, each with the gate's reasons or
// "Going by itself at the next hourly merge", how much it changes, Approve, Decline and Open on GitHub. These need
// publish-code, which only an owner has. "Code merges by itself", off and on, sits beside the autopilot's switch and
// needs Switches: one commit to data/autopilot.json, keeping the runs' mode. Since step W2, under the gate's reasons:
// what the review run said about the commit it is at (its rule in the site's words, and its sentences), which is
// never posted on GitHub, and when its last answer came in.
//
// Every button here that decides something writes a line on Who did what once it is done (step A4: edit_did(), from
// src/server/actions.php). The buttons that post to other pages' handlers are written there.
/*CONFIG*/
/*AUTH*/
/*ACTIONS*/
/*GH*/
/*AUTOPILOT*/
/*MAIL*/
/*CONTENT*/
/*EVENTS*/
/*READBACK*/
edit_open(array('decide', 'publish', 'mail'));
$db = edit_db();
$canDecide = edit_can('decide');
$canPublish = edit_can('publish');
$canMail = edit_can('mail');
$canSwitch = edit_can('switches');
$canCode = edit_can('publish-code');   // owners only (step W1)
$isOwner = edit_owner();   // the notice to people in share groups (step C10): an email to families, so an owner's alone
$ctx = array('db' => $db, 'gh' => 'gh', 'repo' => $REPO, 'branches' => $AP['branches'], 'authors' => $AP['authors'], 'allow' => $AP['allow'], 'evidenceDir' => $AP['evidenceDir'], 'site' => $SITE_URL);
$ready = $db !== null && gh_ready();
$NY = new DateTimeZone('America/New_York');
$today = (new DateTime('now', $NY))->format('Y-m-d');
$csrf = hash_hmac('sha256', 'needs-form', edit_key());
$claimsCsrf = hash_hmac('sha256', 'claims-form', edit_key());   // the buttons that post to /edit/claims/
$queueCsrf = hash_hmac('sha256', 'queue-form', edit_key());     // and to /edit/queue/
$mailKey = mail_seal_key(mail_host_secret(dirname((string) $_SERVER['DOCUMENT_ROOT'])));   // opens the held mail
$reviewKey = content_seal_key(mail_host_secret(dirname((string) $_SERVER['DOCUMENT_ROOT'])));   // opens a review's child's details
$said = isset($_GET['said']) && is_string($_GET['said']) ? substr($_GET['said'], 0, 400) : '';
function ne($v) { return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8'); }
function nday($t) { $d = new DateTime('@' . (int) $t); $d->setTimezone(new DateTimeZone('America/New_York')); return $d->format('M j'); }
function nwhen($t) { $d = new DateTime('@' . (int) $t); $d->setTimezone(new DateTimeZone('America/New_York')); return $d->format('M j, g:i a'); }
function nlabel($key) { global $LABELS; return isset($LABELS[$key]) ? $LABELS[$key] : (string) $key; }
function nextra($x) {
  $v = json_decode((string) $x['body'], true);
  if ($x['kind'] === 'social' && is_array($v)) { $n = array('ig' => 'Instagram', 'fb' => 'Facebook', 'tt' => 'TikTok', 'yt' => 'YouTube'); $o = array(); foreach ($v as $k => $u) $o[] = (isset($n[$k]) ? $n[$k] : $k) . ': ' . $u; return implode("\n", $o); }
  if ($x['kind'] === 'posts' && is_array($v)) return implode("\n", $v);
  if ($x['kind'] === 'pin' && is_array($v)) return 'Name: ' . (isset($v['n']) ? $v['n'] : '') . "\nPicture: " . (isset($v['i']) ? $v['i'] : '');
  return (string) $x['body'];
}
$ACCOUNT = array('admin' => 'a site admin’s account', 'manager' => 'a program manager’s account', 'parent' => 'a parent’s account', 'none' => 'no account on the site');
$KIND = array('words' => 'In their own words', 'offer' => 'Offer or event line', 'pin' => 'Kids’ Playground pin', 'social' => 'Social links', 'posts' => 'Instagram posts', 'sponsor' => 'Sponsored tile line');
// Why a payment through Stripe waits (step P7), in a sentence, by the reason the webhook kept.
$PAYWHY = array(
  'no-claim' => 'Nobody holds this listing’s claim, so the site couldn’t tell whose it is.',
  'no-listing' => 'The payment names a listing that isn’t on the site (taken off, or a link made by hand).',
  'no-ref' => 'The payment names no listing: it was paid without the site’s own link.',
  'mode' => 'It came through a premium link as a one-time payment: that link’s settings in Stripe don’t match what it’s for.',
  'link' => 'It came through a Payment Link that isn’t one of the premium ones (the Support page’s, say), but it names a listing. Check the amount in Stripe before turning anything on.',
);
$QKIND = array('program' => 'A program that’s missing', 'camp' => 'A camp that’s missing', 'update' => 'An update to a listing', 'proposal' => 'Proposed by the people who run it', 'note' => 'Your note');
function nschool($id) { global $SCHOOLS; return isset($SCHOOLS[$id]) ? $SCHOOLS[$id] : (string) $id; }
// Why a claim waits, in a sentence: how it came about (claims.via, Phase 6), or the ordinary reason.
function nclaim($c) {
  $via = isset($c['via']) ? (string) $c['via'] : '';
  if ($via === 'code-sent') return 'A code went to the address on the listing’s website and wasn’t typed in before it ran out. Their own address is at ' . $c['domain'] . '.';
  if ($via === 'code') return 'They typed the code sent to the address on the listing’s website, but someone at another address already holds the listing, so you say which stands.';
  if ($via === 'asked') return 'Their address is at ' . $c['domain'] . ', not the listing’s website, and they asked a person to check.';
  return 'Their address is at ' . $c['domain'] . ', the listing’s website, but many people share that website, so the claim needs your yes.';
}

// ----- the buttons -----
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  $ok = isset($_POST['csrf']) && is_string($_POST['csrf']) && hash_equals($csrf, $_POST['csrf']);
  $do = isset($_POST['do']) && is_string($_POST['do']) ? $_POST['do'] : '';
  $pr = isset($_POST['pr']) ? (int) $_POST['pr'] : 0;
  $msg = 'That didn’t go through. Try again.';
  $jump = '';
  $mid = isset($_POST['mail']) ? (int) $_POST['mail'] : 0;
  // Mail for you. Who did what names the email by its number here (m12), never who wrote it or a word of it.
  if ($ok && in_array($do, array('mail_send', 'mail_done', 'mail_queue'), true)) {
    $jump = '#mail';
    $row = null;
    if ($db !== null && $mid > 0) { try { $st = $db->prepare("SELECT id, state FROM mail_in WHERE id = ?"); $st->execute(array($mid)); $row = $st->fetch(PDO::FETCH_ASSOC); } catch (Exception $e) { $row = null; } }
    if (!$canMail) $msg = 'Your account can’t answer mail. That needs Mail, which only an owner has for now.';
    elseif (!$row) $msg = 'That email isn’t here any more.';
    elseif ($row['state'] !== 'held') $msg = 'That email was already settled.';
    else {
      try {
        if ($do === 'mail_send') {
          $text = isset($_POST['text']) && is_string($_POST['text']) ? trim(str_replace("\r", '', substr($_POST['text'], 0, 20000))) : '';
          if ($text === '') $msg = 'Write the reply first: it was empty.';
          elseif (!mail_reply_add($db, $mailKey, $mid, $text, 'owner')) $msg = 'The reply couldn’t be queued: the message can’t be opened on this server.';
          else { mail_set_state($db, $mid, 'answered'); mail_settle_item($db, $mid, 'answered', time()); edit_did('mail_send', 'm' . $mid); $msg = 'Your reply is on its way. The mailbox script sends it within ten minutes, from the site’s address, in the email’s own thread.'; }
        } elseif ($do === 'mail_done') { mail_set_state($db, $mid, 'closed'); mail_settle_item($db, $mid, 'held', -5); edit_did('mail_done', 'm' . $mid); $msg = 'Done: no reply goes out.'; }
        else {
          mail_set_state($db, $mid, 'queued', '');
          $db->prepare("UPDATE queue_items SET state = 'open', outcome = '', told = 0 WHERE id = ? AND state IN ('held', 'waiting')")->execute(array('m' . $mid));
          edit_did('mail_queue', 'm' . $mid);
          $msg = 'It goes to the research runs with the next write of the queue, within the hour.';
        }
      } catch (Exception $e) { $msg = 'That couldn’t be saved.'; }
    }
  } elseif ($ok && in_array($do, array('review_ok', 'review_no'), true)) {
    // A held review (Phase 6). Publish adds its entry to data/reviews.json on main with one commit, made with the key,
    // so the site rebuilds by itself; the reviewer is thanked on the next hourly run. Decline settles it with no email.
    $jump = '#reviews';
    $rid = isset($_POST['review']) && is_string($_POST['review']) ? $_POST['review'] : '';
    $r = null;
    if ($db !== null && preg_match(REVIEW_ID, $rid)) { try { $st = $db->prepare('SELECT r.*, u.email FROM reviews r LEFT JOIN users u ON u.id = r.user_id WHERE r.id = ?'); $st->execute(array($rid)); $r = $st->fetch(PDO::FETCH_ASSOC) ?: null; } catch (Exception $e) { $r = null; } }
    if (!$r) $msg = 'That review isn’t here any more.';
    elseif ($r['status'] !== 'held') $msg = 'That review was already decided.';
    elseif ($do === 'review_no' && !$canDecide) $msg = 'Your account can’t decline a review. That needs Decide.';
    elseif ($do === 'review_no') {
      try {
        $db->prepare("UPDATE reviews SET status = 'declined', decided = ? WHERE id = ?")->execute(array(time(), $rid));
        $db->prepare("UPDATE queue_items SET state = 'closed', outcome = 'declined', told = -6, decided = ? WHERE id = ?")->execute(array(time(), $rid));
        edit_did('review_no', (string) $r['listing'], array('name' => nlabel($r['listing'])));
        $msg = 'Declined. It won’t go on the site, and the reviewer isn’t emailed.';
      } catch (Exception $e) { $msg = 'That couldn’t be saved.'; }
    }
    elseif (!$canPublish) $msg = 'Your account can’t publish a review: it goes on the site with a commit, and that needs Publish, which only an owner has for now.';
    elseif (!$ready) $msg = 'GitHub can’t be reached from here: the key file is missing on the server.';
    elseif (!gh_allowed('needs-write', 30)) $msg = 'That’s a lot of changes in one hour. Wait a little and try again.';
    else {
      $entry = review_entry($r, $reviewKey);
      $f = gh_file('data/reviews.json', 'main');
      $text = $f === null ? '' : review_file_add($f[0], $entry);
      if ($f === null) $msg = 'data/reviews.json couldn’t be read from GitHub. Try again in a minute.';
      elseif ($text === '' && strpos($f[0], '"' . $rid . '"') === false) $msg = 'data/reviews.json on main isn’t in the shape expected, so nothing was changed.';
      else {
        $put = $text === '' ? array(true, '', '') : gh_put('data/reviews.json', $text, $f[1], 'A review of ' . nlabel($r['listing']) . ', approved on the Needs-you page', 'main');
        if (!$put[0]) $msg = $put[1];
        else {
          try {
            $db->prepare("UPDATE reviews SET status = 'published', decided = ? WHERE id = ?")->execute(array(time(), $rid));
            // The thank-you goes the way every answer does: the next push_run sends it, once.
            $db->prepare("INSERT OR IGNORE INTO queue_items (id, kind, email, listing, what, seen, state, outcome, decided, told) VALUES (?, 'review', ?, ?, ?, ?, 'closed', 'published', ?, 0)")->execute(array($rid, (string) $r['email'], (string) $r['listing'], nlabel($r['listing']), time(), time()));
            $db->prepare("UPDATE queue_items SET state = 'closed', outcome = 'published', decided = ? WHERE id = ? AND told <= 0")->execute(array(time(), $rid));
          } catch (Exception $e) { /* the commit stands; the thank-you just doesn't go */ }
          edit_did('review_ok', (string) $r['listing'], array('name' => nlabel($r['listing'])));
          $msg = 'Published: it’s on data/reviews.json on main' . ($put[1] !== '' ? ' (commit ' . $put[1] . ')' : '') . ', the site rebuilds in a few minutes, and the reviewer gets a thank-you within the hour.';
        }
      }
    }
  } elseif ($ok && in_array($do, array('approve', 'decline'), true) && !$canPublish) $msg = 'Your account can’t approve or decline a run’s pull request. That needs Publish, which only an owner has for now.';
  elseif ($ok && in_array($do, array('code_approve', 'code_decline'), true) && !$canCode) $msg = 'Your account can’t approve or decline a code pull request. That needs Publish code, which only an owner has.';
  elseif ($ok && in_array($do, array('switch', 'code_mode'), true) && !$canSwitch) $msg = 'Your account can’t change the autopilot. That needs Switches, which only an owner has for now.';
  elseif ($ok && $do === 'looked' && !$canDecide && !$canPublish) $msg = 'Your account can’t do that.';
  elseif ($ok && $do === 'pay_aside' && !$canDecide) $msg = 'Your account can’t decide on a payment. That needs Decide.';
  elseif ($ok && in_array($do, array('source_yes', 'source_no'), true) && !$canDecide) $msg = 'Your account can’t decide on an events page. That needs Decide.';
  // An events page on another site (step B2): the one-time yes to read it for that listing, or no.
  elseif ($ok && in_array($do, array('source_yes', 'source_no'), true) && $db !== null) {
    $sid = isset($_POST['source']) ? (int) $_POST['source'] : 0;
    $jump = '#sources';
    try {
      $st = $db->prepare("SELECT id, listing FROM event_sources WHERE id = ? AND ok = 0"); $st->execute(array($sid)); $src = $st->fetch(PDO::FETCH_ASSOC);
      if (!$src) $msg = 'That page was already decided.';
      else { $db->prepare('UPDATE event_sources SET ok = ? WHERE id = ?')->execute(array($do === 'source_yes' ? 1 : -1, $sid)); edit_did($do, (string) $src['listing'], array('name' => nlabel($src['listing']))); $msg = $do === 'source_yes' ? 'Yes: the queue run reads it at its next run, and its events wait for the manager’s OK.' : 'No: it isn’t read. Its manager sees that on their Events tab and types events in instead.'; }
    } catch (Exception $e) { $msg = 'That couldn’t be done: the database isn’t ready for events pages yet.'; }
  }
  // The notice to everyone already in a share group (step C10): once, and only while the switch is on.
  elseif ($ok && $do === 'groups_notice' && !$isOwner) $msg = 'Your account can’t send this. It goes to families, so only an owner can.';
  elseif ($ok && $do === 'groups_notice' && !$GROUP_WHO) $msg = 'Nothing was sent: “Who’s in a group” is off. Turn it on at Switches first.';
  elseif ($ok && $do === 'groups_notice' && empty($_POST['sure'])) { $msg = 'Nothing was sent. Tick the box first: it says you’ve read the email.'; $jump = '#groups'; }
  elseif ($ok && $do === 'groups_notice' && $db !== null) {
    try {
      $db->exec("INSERT OR IGNORE INTO meta (k, v) VALUES ('who_notice_upto', '0')");
      $st = $db->prepare("INSERT OR IGNORE INTO meta (k, v) VALUES ('who_notice_at', ?)"); $st->execute(array((string) time()));
      $sent = $st->rowCount() > 0;
      if ($sent) edit_did('groups_notice');
      $msg = $sent ? 'On its way: the first emails go within ten minutes, one to each person. Emails out counts them.' : 'It was already sent. It only goes once.';
    } catch (Exception $e) { $msg = 'That couldn’t be done. Try again in a minute.'; }
  }
  // A held payment (step P7): set aside once it is dealt with in Stripe.
  elseif ($ok && $do === 'pay_aside' && $db !== null) {
    $pid = isset($_POST['pay']) && is_string($_POST['pay']) ? $_POST['pay'] : '';
    $jump = '#payments';
    try {
      $st = $db->prepare("SELECT * FROM stripe_events WHERE id = ? AND state = 'held'"); $st->execute(array($pid)); $ev = $st->fetch(PDO::FETCH_ASSOC);
      if (!$ev) $msg = 'That payment was already dealt with.';
      else { $db->prepare("UPDATE stripe_events SET state = 'aside', decided = ? WHERE id = ?")->execute(array(time(), $pid)); edit_did('pay_aside', isset($ev['listing']) ? (string) $ev['listing'] : ''); $msg = 'Set aside. Nothing changed on the site.'; }
    } catch (Exception $e) { $msg = 'That couldn’t be done: the database isn’t ready for payments yet.'; }
  }
  elseif ($ok && !$ready && in_array($do, array('approve', 'decline', 'switch', 'code_approve', 'code_decline', 'code_mode', 'sync'), true)) $msg = 'GitHub can’t be reached from here: the key file is missing on the server.';
  elseif ($ok && in_array($do, array('approve', 'decline', 'switch', 'code_approve', 'code_decline', 'code_mode'), true) && !gh_allowed('needs-write', 30)) $msg = 'That’s a lot of changes in one hour. Wait a little and try again.';
  elseif ($ok && $do === 'approve' && $pr > 0) { list($done, $msg) = $did = ap_approve($ctx, $pr, isset($_POST['head']) && is_string($_POST['head']) ? $_POST['head'] : ''); edit_did_pr('run_ok', $pr, $did); if (!$done) $jump = '#pr-' . $pr; }
  elseif ($ok && $do === 'decline' && $pr > 0) { list($done, $msg) = $did = ap_decline($ctx, $pr); edit_did_pr('run_no', $pr, $did); }
  // A code pull request (step W1): Approve merges the commit shown, Decline closes it.
  elseif ($ok && $do === 'code_approve' && $pr > 0) { list($done, $msg) = $did = ap_code_approve($ctx, $pr, isset($_POST['head']) && is_string($_POST['head']) ? $_POST['head'] : ''); edit_did_pr('code_ok', $pr, $did); $jump = $done ? '#code' : '#code-' . $pr; }
  elseif ($ok && $do === 'code_decline' && $pr > 0) { list($done, $msg) = $did = ap_code_decline($ctx, $pr); edit_did_pr('code_no', $pr, $did); $jump = '#code'; }
  elseif ($ok && $do === 'code_mode') { $to = isset($_POST['to']) && is_string($_POST['to']) ? $_POST['to'] : ''; list($done, $msg) = $did = ap_code_mode_set($ctx, $to); if (isset($did[2])) edit_did('ap_code', 'code', array('name' => $to)); $jump = '#switch'; }
  elseif ($ok && $do === 'switch') {
    $to = isset($_POST['to']) && is_string($_POST['to']) ? $_POST['to'] : '';
    $passed = $db !== null && ap_report($db, $today)['passed'];
    if ($to === 'on' && !$passed && empty($_POST['anyway'])) { $msg = 'The shadow test hasn’t been passed yet. To switch on anyway, tick the box beside the button.'; $jump = '#switch'; }
    else { list($done, $msg) = $did = ap_mode_set($ctx, $to); if (isset($did[2])) edit_did('ap_mode', 'autopilot', array('name' => $to)); }
  } elseif ($ok && $do === 'looked' && $db !== null) {
    $n = isset($_POST['n']) ? (int) $_POST['n'] : 0;
    try { $db->prepare('UPDATE ap_changes SET looked = ? WHERE pr = ? AND n = ?')->execute(array(time(), $pr, $n)); $msg = 'Noted: it looks right.'; } catch (Exception $e) { $msg = 'That couldn’t be noted.'; }
    $jump = '#spot';
  } elseif ($ok && $do === 'sync') {
    if (!gh_allowed('needs-sync', 20)) $msg = 'That’s a lot of looks in one hour. Wait a little.';
    else { $s = ap_sync($ctx, true); ap_mode($ctx, true); $msg = $s['state'] === 'synced' ? 'Looked at GitHub just now.' : 'GitHub couldn’t be read (' . (isset($s['why']) ? $s['why'] : $s['state']) . ').'; }
  }
  header('Location: ./?said=' . rawurlencode($msg) . $jump, true, 303);
  exit;
}

// ----- what the page shows -----
$sync = $ready ? ap_sync($ctx) : array('state' => 'off');
$modeInfo = $ready ? ap_mode($ctx) : array('mode' => '');
$mode = $modeInfo['mode'];
$codeMode = isset($modeInfo['code']) ? (string) $modeInfo['code'] : '';
$prs = $db !== null ? ap_waiting($db, $mode) : array();
$codePrs = $db !== null && $canCode ? ap_code_open($db) : array();   // every open code pull request, for owners
$codeWaiting = $db !== null && $canCode ? count(ap_code_waiting($db, $codeMode)) : 0;
$held = needs_held($db, $mode);
$mailWaiting = count($held['mail']);   // a count for anyone without Mail
list($held, $prs) = needs_for($held, $prs, $canDecide, $canPublish, $canMail, $isOwner);
$seesRuns = $canDecide || $canPublish;   // run pull requests, reviews, the shadow report, the spot-check
$total = needs_count($held, $prs) + $codeWaiting;
$report = $db !== null ? ap_report($db, $today) : array('rows' => array(), 'first' => '', 'days' => 0, 'judged' => 0, 'wrong' => array(), 'passed' => false);
$spot = $db !== null ? ap_spot($db, (new DateTime('now', $NY))->format('o-\WW')) : array();
$synced = $db !== null ? (int) ap_meta($db, 'ap_synced') : 0;
$why = $db !== null ? ap_meta($db, 'ap_why') : '';
$pub = $db !== null ? json_decode(ap_meta($db, 'publish_last'), true) : null;   // the last finished publish, from the hourly look (groups/api.php, publish_watch)
// Why a pull request is here, in a sentence.
function pr_reason($p, $mode) {
  if ($p['gate'] === '') return 'The gate hasn’t checked it yet. It does within a few minutes of the pull request opening or changing.';
  $stale = $p['gate_head'] !== '' && $p['gate_head'] !== $p['head'] ? ' (It checked an earlier commit; it checks again when the pull request changes.)' : '';
  if ($p['gate'] === 'held') return 'The gate held it: ' . (int) $p['held_n'] . ' held, ' . (int) $p['publish'] . ' listing' . ((int) $p['publish'] === 1 ? '' : 's') . ' would publish. Its comment says why.' . $stale;
  if ($p['gate'] === 'nothing') return 'The gate found no data changes to check.' . $stale;
  return 'The gate would publish all of it (' . (int) $p['changes'] . ' change' . ((int) $p['changes'] === 1 ? '' : 's') . '). ' . ($mode === 'on' ? 'The hourly merge takes it, built and tested together with any other run that’s ready.' : 'While the autopilot isn’t on, it waits for your merge.') . $stale;
}
// Where a code pull request stands (step W1), in a sentence. $rv: the review run's answer for the commit it is at (W2).
function code_state($p, $codeMode, $rv = null) {
  $m = ap_code_meta($p);
  $stale = $p['gate_head'] !== '' && $p['gate_head'] !== $p['head'] ? ' (The gate checked an earlier commit; it checks again within a few minutes of a push.)' : '';
  if ($p['gate'] === '') return 'The gate hasn’t checked it yet. It does within a few minutes of the pull request opening or changing.';
  if ((int) $p['held'] === 1 || $p['gate'] === 'held') return 'Held for you.' . $stale;
  if ($codeMode !== 'on') return 'Nothing on the hold list, but code doesn’t merge by itself while that’s off: it waits for your Approve.' . $stale;
  if ((isset($m['tests']) ? $m['tests'] : '') !== 'passed') return 'Nothing on the hold list. Its tests haven’t passed on this commit yet, so it isn’t merged.' . $stale;
  // Step W2: clean and tested, and waiting for a second session to read this commit.
  if (in_array(isset($m['review']) ? $m['review'] : '', array('waiting', 'unasked'), true)) {
    if ($rv !== null && $rv['answer'] === 'ok') return 'Nothing on the hold list, and the review run passed this commit. The gate takes that in within the hour; then it goes by itself at the next hourly merge.' . $stale;
    if ($rv !== null) return 'Nothing on the hold list, but the review run held this commit (below). The gate marks it held within the hour.' . $stale;
    return 'Nothing on the hold list, and its tests passed. It waits for the review run to read this commit; with its ok, it goes by itself at the next hourly merge.' . $stale;
  }
  return 'Going by itself at the next hourly merge.' . $stale;
}
// What the review run said about a code pull request (step W2), for owners: the answer for the commit it is at, or that
// it read an earlier one, or that it hasn't read it yet; with the rule in the site's words and the run's sentences.
function code_review_html($p, $rv, $last) {
  if ($rv === null && $last === null) return '<p class="hint needs-review">The review run hasn’t read it yet.</p>';
  $r = $rv !== null ? $rv : $last;
  $when = ne(preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $r['day']) ? date('M j', (int) strtotime($r['day'] . ' 12:00:00')) : nday($r['at']));
  $rule = array_key_exists((string) $r['rule'], CODE_REVIEW_RULES) ? (string) $r['rule'] : 'other';
  $what = $r['answer'] === 'ok' ? 'found nothing to hold' : 'held it. ' . ne(CODE_REVIEW_RULES[$rule]);
  $lead = $rv !== null ? 'The review run read this commit (' . $when . ') and ' . $what
    : 'The review run read an earlier commit, <code>' . ne(substr((string) $r['sha'], 0, 7)) . '</code> (' . $when . '), and ' . $what;
  $out = '<div class="needs-review"><p><b>' . rtrim($lead, '.') . '.</b>' . ($r['answer'] === 'hold' ? ' <span class="hint">Rule: ' . ne($rule) . '.</span>' : '') . ($rv === null ? ' It reads this commit on its next pass.' : '') . '</p>';
  $says = ap_review_says($r);
  if ($says) { $out .= '<ul class="needs-why">'; foreach ($says as $s) $out .= '<li>' . ne($s) . '</li>'; $out .= '</ul>'; }
  return $out . '</div>';
}
?>
/*HERO*/
    <h1>Needs you</h1>
    <p class="lede">Everything waiting for your say, in one place: run pull requests, claims, photos and words from program managers, premium sign-ups, mail people wrote, and anything a run held. Newest first, each with the reason it’s here.</p>
/*BODY*/
<div class="prose stats needs" data-needs-page>
<?php if ($said !== '') { ?><p class="flag"><?php echo ne($said); ?></p><?php } ?>
  <?php if (is_array($pub) && isset($pub['conclusion']) && $pub['conclusion'] === 'failure') { ?><p class="flag"><b>The last publish failed</b><?php if (!empty($pub['sha'])) { ?> (commit <code><?php echo ne($pub['sha']); ?></code>)<?php } ?>: the build or a test stopped it, and the live site didn’t change.<?php if (!empty($pub['url'])) { ?> <a href="<?php echo ne($pub['url']); ?>" rel="noopener" target="_blank">See why on GitHub</a>.<?php } ?></p><?php } ?>
  <p class="needs-count"><b><?php echo $total === 0 ? 'Nothing is waiting for you.' : ($total === 1 ? 'One thing is waiting for you.' : number_format($total) . ' things are waiting for you.'); ?></b></p>
  <form method="post" action="./" class="actions needs-sync"><input type="hidden" name="csrf" value="<?php echo ne($csrf); ?>">
    <span class="hint"><?php if (!$ready) { ?>GitHub can’t be read from here: the key file is missing on the server, so pull requests and the switch don’t show.<?php } elseif ($synced > 0) { ?>Looked at GitHub <?php echo ne(nwhen($synced)); ?>.<?php if ($why !== '') { ?> <b>The last look failed (<?php echo ne($why); ?>).</b><?php if ($why === 'refused') { ?> The key file’s token was refused: check it on the server.<?php } ?><?php } ?><?php } else { ?>Not looked at GitHub yet.<?php } ?></span>
    <?php if ($ready) { ?><button class="btn" type="submit" name="do" value="sync">Look again</button><?php } ?>
  </form>

  <section id="switch" class="panel needs-switch">
    <h2>The autopilot is <?php echo $mode === '' ? 'unknown' : ne($mode); ?></h2>
    <p><?php if ($mode === 'on') { ?>A run’s pull request with nothing held merges itself and the site publishes. Only held ones come here.<?php } elseif ($mode === 'shadow') { ?>The gate comments on each run’s pull request and merges nothing. Every open one waits here for your merge.<?php } elseif ($mode === 'off') { ?>The gate does nothing. Every open run pull request waits here for your merge.<?php } else { ?>The switch (<code>data/autopilot.json</code> on main) couldn’t be read from GitHub.<?php } ?></p>
    <?php if ($canSwitch && $mode !== '') { ?><form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($csrf); ?>"><input type="hidden" name="do" value="switch">
      <?php foreach (array('on' => 'Switch on', 'shadow' => 'Shadow mode', 'off' => 'Switch off') as $to => $label) { if ($to === $mode) continue; ?><button class="btn<?php echo $to === 'on' ? ' primary' : ''; ?>" type="submit" name="to" value="<?php echo ne($to); ?>"><?php echo ne($label); ?></button><?php } ?>
      <?php if ($mode !== 'on' && !$report['passed']) { ?><label class="needs-anyway"><input type="checkbox" name="anyway" value="1"> Switch on even though the shadow test hasn’t been passed</label><?php } ?>
    </form>
    <p class="hint">One commit to <code>data/autopilot.json</code> on main. The gate reads it the next time it runs, and a run’s pull request can never change it.</p><?php } ?>
    <?php if ($mode !== '') { ?><h3 id="code-mode">Code merges by itself: <?php echo $codeMode === 'on' ? 'on' : 'off'; ?></h3>
    <p><?php if ($codeMode === 'on') { ?>A code pull request with nothing on the hold list merges at the hourly merge, one an hour, after its test merge with main is built and tested once more. A held one waits below.<?php } else { ?>The gate comments on each code pull request and says what it would do. Every one waits for your Approve, or your merge on GitHub.<?php } ?></p>
    <?php if ($canSwitch) { ?><form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($csrf); ?>"><input type="hidden" name="do" value="code_mode">
      <?php if ($codeMode === 'on') { ?><button class="btn" type="submit" name="to" value="off">Turn it off</button><?php } else { ?><button class="btn primary" type="submit" name="to" value="on">Turn it on</button><?php } ?>
    </form><?php } ?><?php } ?>
  </section>

  <?php if ($canCode) { $reviewLast = $db !== null ? ap_review_last_at($db) : 0; ?><section id="code"><h2>Code waiting for you (<?php echo (int) $codeWaiting; ?>)</h2>
  <?php if (!$codePrs) { ?><p class="hint">No code pull request is open.</p><?php } ?>
  <?php if ($codePrs) { ?><p class="hint">A second session reads each one before it can go by itself: the review run, every two hours from 7 am to 11 pm. <?php echo $reviewLast > 0 ? 'Its last answer came in ' . ne(nwhen($reviewLast)) . '.' : 'No answer from it has come in yet: if this lasts past a day, check the task “Philly After School review run” in the Claude app.'; ?></p><?php } ?>
  <?php foreach ($codePrs as $p) { $m = ap_code_meta($p); $why = (int) $p['held'] === 1 || $p['gate'] === 'held' ? ap_code_reasons((string) $p['gate_body']) : array(); $rv = $db !== null && $p['head'] !== '' ? ap_code_review($db, (int) $p['pr'], (string) $p['head']) : null; $rvLast = $rv === null && $db !== null ? ap_code_review_last($db, (int) $p['pr']) : null; ?><div class="panel needs-item" id="code-<?php echo (int) $p['pr']; ?>">
    <h3><?php echo ne($p['title']); ?></h3>
    <p class="hint">#<?php echo (int) $p['pr']; ?> · <code><?php echo ne($p['branch']); ?></code> · opened <?php echo ne(nday($p['created'])); ?><?php if (isset($m['files'])) { ?> · <?php echo (int) $m['files']; ?> file<?php echo (int) $m['files'] === 1 ? '' : 's'; ?>, +<?php echo isset($m['added']) ? (int) $m['added'] : 0; ?> −<?php echo isset($m['removed']) ? (int) $m['removed'] : 0; ?><?php } ?><?php if ((int) $p['held']) { ?> · <b>needs-josh</b><?php } ?></p>
    <p><?php echo ne(code_state($p, $codeMode, $rv)); ?></p>
    <?php if ($why) { ?><ul class="needs-why"><?php foreach ($why as $w) { ?><li><?php echo ne($w); ?></li><?php } ?></ul><?php } ?>
    <?php echo code_review_html($p, $rv, $rvLast); ?>
    <?php if ($p['gate_body'] !== '') { ?><details class="needs-gate"><summary>The gate’s comment</summary><div><?php echo ap_md($p['gate_body']); ?></div></details><?php } ?>
    <form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($csrf); ?>"><input type="hidden" name="pr" value="<?php echo (int) $p['pr']; ?>"><input type="hidden" name="head" value="<?php echo ne($p['head']); ?>">
      <?php if ($ready) { ?><button class="btn primary" type="submit" name="do" value="code_approve">Approve</button><button class="btn" type="submit" name="do" value="code_decline">Decline</button><?php } ?>
      <a class="btn" href="https://github.com/<?php echo ne($REPO); ?>/pull/<?php echo (int) $p['pr']; ?>" rel="noopener" target="_blank">Open on GitHub</a>
    </form>
  </div><?php } ?>
  <?php if ($codePrs && $ready) { ?><p class="hint">Approve merges the commit shown here, as one commit keeping its title, if its tests passed on that commit; the site builds, tests and publishes it in a few minutes. It doesn’t wait for the hour. Decline closes it without merging; it can be reopened on GitHub. A merged one can be undone from what the autopilot merged.</p><?php } ?>
  </section><?php } ?>

  <?php if ($seesRuns) { ?><h2>Pull requests from the runs (<?php echo count($prs); ?>)</h2>
  <?php if (!$prs) { ?><p class="hint"><?php echo $mode === 'on' ? 'None held. The rest merged themselves; see what the autopilot merged.' : 'No run pull request is open.'; ?></p><?php } ?>
  <?php foreach ($prs as $p) { ?><div class="panel needs-item" id="pr-<?php echo (int) $p['pr']; ?>">
    <h3><?php echo ne($p['title']); ?></h3>
    <p class="hint">#<?php echo (int) $p['pr']; ?> · <code><?php echo ne($p['branch']); ?></code> · opened <?php echo ne(nday($p['created'])); ?><?php if ((int) $p['held']) { ?> · <b>needs-josh</b><?php } ?></p>
    <p><?php echo ne(pr_reason($p, $mode)); ?></p>
    <?php if ($p['gate_body'] !== '') { ?><details class="needs-gate"><summary>The gate’s comment</summary><div><?php echo ap_md($p['gate_body']); ?></div></details><?php } ?>
    <form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($csrf); ?>"><input type="hidden" name="pr" value="<?php echo (int) $p['pr']; ?>"><input type="hidden" name="head" value="<?php echo ne($p['head']); ?>">
      <?php if ($canPublish && $ready) { ?><button class="btn primary" type="submit" name="do" value="approve">Approve</button><button class="btn" type="submit" name="do" value="decline">Decline</button><?php } ?>
      <a class="btn" href="https://github.com/<?php echo ne($REPO); ?>/pull/<?php echo (int) $p['pr']; ?>" rel="noopener" target="_blank">Open on GitHub</a>
    </form>
  </div><?php } ?>
  <?php if ($prs && $canPublish && $ready) { ?><p class="hint">Approve merges the commit shown here, as one commit, and the site publishes it in a few minutes. Decline closes it without merging; it can be reopened on GitHub. A pull request that changes anything but listing data is merged on GitHub, not here.</p><?php } ?><?php } ?>

  <?php if ($held['claims']) { ?><h2>Claims waiting for your yes (<?php echo count($held['claims']); ?>)</h2>
  <?php foreach ($held['claims'] as $c) { ?><div class="panel needs-item">
    <h3><?php echo ne(nlabel($c['listing'])); ?></h3>
    <p class="hint"><?php echo ne(trim($c['first'] . ' ' . $c['last'])); ?> &lt;<?php echo ne($c['email']); ?>&gt; · <?php echo ne(nday($c['created'])); ?></p>
    <p><?php echo ne(nclaim($c)); ?></p>
    <form method="post" action="../claims/" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($claimsCsrf); ?>"><input type="hidden" name="back" value="needs"><input type="hidden" name="id" value="<?php echo (int) $c['id']; ?>"><button class="btn primary" type="submit" name="do" value="claim_ok">Approve the claim</button></form>
    <form method="post" action="../claims/" class="actions decline-why"><input type="hidden" name="csrf" value="<?php echo ne($claimsCsrf); ?>"><input type="hidden" name="back" value="needs"><input type="hidden" name="id" value="<?php echo (int) $c['id']; ?>"><select name="why" required aria-label="Why"><!--CLAIM-WHY--></select><input type="text" name="why_text" maxlength="300" placeholder="Your own words, if Other" aria-label="Your own words"><button class="btn" type="submit" name="do" value="claim_no">Decline</button></form>
  </div><?php } ?><?php } ?>

  <?php foreach ($held['groups'] as $x) { ?><section id="groups"><h2>Tell people in share groups</h2>
  <div class="panel needs-item">
    <h3>One email to <?php echo $x['n'] === 1 ? 'the one adult' : 'the ' . number_format($x['n']) . ' adults'; ?> already in a group</h3>
    <p class="hint">“Who’s in a group” is on, and they joined when the site said other members wouldn’t see their name. This tells them what changed and how to answer. It can be sent once. Thirty days after it, a group closes to anyone who hasn’t answered, until they do. Until you send it, nobody is told and nobody is shut out: each still gets the question when they open a group.</p>
    <details><summary>Read the email</summary><blockquote><?php foreach ($WHO_WORDS as $line) { ?><p><?php echo ne($line); ?></p><?php } ?></blockquote><p class="hint">Every sentence it can have, with made-up names. Someone who only made their groups isn’t asked to pick. <a href="../emails/#email-<?php echo ne($WHO_EMAIL); ?>">Change its words, or send yourself a copy</a>.</p></details>
    <form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($csrf); ?>"><label class="needs-anyway"><input type="checkbox" name="sure" value="1" required> I’ve read it, and it’s ready to go to families</label><button class="btn primary" type="submit" name="do" value="groups_notice">Send it to <?php echo $x['n'] === 1 ? '1 person' : number_format($x['n']) . ' people'; ?></button></form>
  </div></section><?php } ?>
  <?php if ($held['reviews']) { ?><section id="reviews"><h2>Reviews waiting (<?php echo count($held['reviews']); ?>)</h2>
  <p class="hint">Each one waits for the reason shown. Publish puts it on the site with one commit to <code>data/reviews.json</code>, and the reviewer gets a thank-you. Decline keeps it off the site for good; nobody is emailed. Only provider pages are quoted anywhere public: a review’s words leave this page only when you publish it.</p>
  <?php foreach ($held['reviews'] as $r) { $ent = review_entry($r, $reviewKey); ?><div class="panel needs-item" id="review-<?php echo ne($r['id']); ?>">
    <h3><?php echo ne(nlabel($r['listing'])); ?> <span class="hint"><?php echo str_repeat('★', (int) $r['stars']) . str_repeat('☆', 5 - (int) $r['stars']); ?></span></h3>
    <p class="hint">Signed “<?php echo ne($r['name']); ?>”, <?php echo ne(nschool($r['school'])); ?><?php if (isset($ent['kid'])) { ?> · in a child’s words: grade <?php echo ne($ent['kid']['grade']); ?><?php if (isset($ent['kid']['name'])) { ?>, shown as <?php echo ne($ent['kid']['name']); ?><?php } ?><?php } ?> · <?php echo ne(nday($r['created'])); ?><?php if ((string) $r['email'] !== '') { ?> · the account: <?php echo ne(trim($r['first'] . ' ' . $r['last'])); ?> &lt;<?php echo ne($r['email']); ?>&gt;<?php } ?></p>
    <p><b><?php echo ne(review_hold_text((string) $r['hold'])); ?></b></p>
    <blockquote><?php echo ne($r['comment']); ?></blockquote>
    <form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($csrf); ?>"><input type="hidden" name="review" value="<?php echo ne($r['id']); ?>">
      <?php if ($canPublish && $ready) { ?><button class="btn primary" type="submit" name="do" value="review_ok">Publish it</button><?php } ?><?php if ($canDecide) { ?><button class="btn" type="submit" name="do" value="review_no">Decline</button><?php } ?>
    </form>
  </div><?php } ?>
  <?php if (!$canPublish || !$ready) { ?><p class="hint"><?php echo !$canPublish ? 'Publishing a review commits to the repository, and needs Publish, which only an owner has for now.' : 'Publish needs the key file on the server: GitHub can’t be reached from here.'; ?></p><?php } ?>
  </section><?php } ?>

  <?php if ($held['photos']) { ?><h2>Photos waiting (<?php echo count($held['photos']); ?>)</h2>
  <?php foreach ($held['photos'] as $x) { ?><div class="panel needs-item">
    <h3><?php echo ne(nlabel($x['listing'])); ?><?php if ($x['kind'] === 'logo') { ?> <span class="hint">Logo</span><?php } ?></h3>
    <p class="hint">From <?php echo ne(trim($x['first'] . ' ' . $x['last'])); ?> · <?php echo ne(nday($x['created'])); ?></p>
    <?php $say = content_say_text($x, $mode); ?><p><?php if ($say !== '') { ?><b><?php echo ne($say); ?></b> <?php } ?><?php if ($x['kind'] === 'logo') { ?>They ticked that it’s their logo and they may use it.<?php } elseif (isset($x['consent']) && (int) $x['consent'] === 1) { ?>They ticked that they may use it, and that everyone shown, or their parent, agreed to it being public.<?php } else { ?>They ticked that they may use it. It came in before the box saying everyone shown agreed to it being public, so it waits for you.<?php } ?></p>
    <p><img class="review-photo" src="../claims/?photo=<?php echo (int) $x['id']; ?>" alt=""></p>
    <p>Described as: <b><?php echo ne($x['alt']); ?></b></p>
    <form method="post" action="../claims/" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($claimsCsrf); ?>"><input type="hidden" name="back" value="needs"><input type="hidden" name="id" value="<?php echo (int) $x['id']; ?>"><button class="btn primary" type="submit" name="do" value="photo_ok">Publish the photo</button><button class="btn" type="submit" name="do" value="photo_no">Decline</button></form>
  </div><?php } ?><?php } ?>

  <?php if ($held['extras']) { ?><h2>Words, offers, pins and links waiting (<?php echo count($held['extras']); ?>)</h2>
  <?php foreach ($held['extras'] as $x) { ?><div class="panel needs-item">
    <h3><?php echo ne(nlabel($x['listing'])); ?> <span class="hint"><?php echo ne(isset($KIND[$x['kind']]) ? $KIND[$x['kind']] : $x['kind']); ?></span></h3>
    <p class="hint">From <?php echo ne(trim($x['first'] . ' ' . $x['last'])); ?> · <?php echo ne(nday($x['created'])); ?><?php if ($x['kind'] === 'offer' && $x['until'] !== '') { ?> · to show until <?php echo ne($x['until']); ?><?php } ?></p>
    <?php $say = content_say_text($x, $mode); ?><p><?php echo $say !== '' ? '<b>' . ne($say) . '</b>' : ne(in_array($x['kind'], array('social', 'posts'), true) ? 'Sent while the autopilot wasn’t on. With it on, social links and posts go on the listing at once.' : 'No run has looked at it yet: it’s in the queue for the next one.'); ?></p>
    <pre class="edit-ask"><?php echo ne(nextra($x)); ?></pre>
    <form method="post" action="../claims/" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($claimsCsrf); ?>"><input type="hidden" name="back" value="needs"><input type="hidden" name="id" value="<?php echo (int) $x['id']; ?>"><button class="btn primary" type="submit" name="do" value="extra_ok">Publish it</button><button class="btn" type="submit" name="do" value="extra_no">Decline</button></form>
  </div><?php } ?><?php } ?>

  <?php if ($held['premium']) { ?><h2>Premium sign-ups (<?php echo count($held['premium']); ?>)</h2>
  <?php foreach ($held['premium'] as $x) { ?><div class="panel needs-item">
    <h3><?php echo ne(nlabel($x['listing'])); ?></h3>
    <p class="hint"><?php echo ne(trim($x['first'] . ' ' . $x['last'])); ?> &lt;<?php echo ne($x['email']); ?>&gt; · <?php echo $x['plan'] === 'year' ? 'yearly' : 'monthly'; ?> · <?php echo ne(nday($x['created'])); ?></p>
    <p>They went to Stripe’s page to pay. When Stripe tells the site about the payment (the webhook), the listing turns premium by itself and leaves this list. Otherwise check the payment in Stripe, then make the listing premium: its manager is emailed.</p>
    <form method="post" action="../claims/" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($claimsCsrf); ?>"><input type="hidden" name="back" value="needs"><input type="hidden" name="id" value="<?php echo (int) $x['claim_id']; ?>"><button class="btn primary" type="submit" name="do" value="premium_on">Make it premium</button></form>
  </div><?php } ?><?php } ?>

  <?php if ($held['payments']) { ?><section id="payments"><h2>Payments that match no listing (<?php echo count($held['payments']); ?>)</h2>
  <p class="hint">Stripe took these payments, but the site couldn’t act on them by itself. Nothing was refunded. Find who paid with “Open in Stripe”.</p>
  <?php foreach ($held['payments'] as $x) { ?><div class="panel needs-item" id="pay-<?php echo ne($x['id']); ?>">
    <h3><?php echo $x['listing'] !== '' ? ne(nlabel($x['listing'])) : 'No listing named'; ?> <span class="hint"><?php echo $x['what'] === 'premium' ? 'premium' : ne($x['what']); ?><?php echo (int) $x['live'] === 1 ? '' : ' · test payment'; ?></span></h3>
    <p class="hint"><?php echo (int) $x['amount'] > 0 ? '$' . ne(number_format((int) $x['amount'] / 100, 2)) . ' · ' : ''; ?><?php echo ne(nday($x['created'])); ?></p>
    <p><?php echo ne(isset($PAYWHY[$x['why']]) ? $PAYWHY[$x['why']] : 'The site held it for your decision.'); ?><?php if ($x['what'] === 'premium' && $x['why'] === 'no-claim') { ?> Once someone holds the listing, press Make it premium on Claims and changes: this payment is attached to it, so a cancellation in Stripe ends it.<?php } ?></p>
    <form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($csrf); ?>"><input type="hidden" name="pay" value="<?php echo ne($x['id']); ?>">
      <a class="btn" href="https://dashboard.stripe.com/<?php echo (int) $x['live'] === 1 ? '' : 'test/'; ?>events/<?php echo ne($x['id']); ?>" rel="noopener noreferrer" target="_blank">Open in Stripe</a>
      <button class="btn" type="submit" name="do" value="pay_aside">Set aside</button>
    </form>
  </div><?php } ?></section><?php } ?>

  <?php if ($held['updates']) { ?><section id="updates"><h2>Managers’ updates waiting for you (<?php echo count($held['updates']); ?>)</h2>
  <p class="hint">The queue run read each one into its listing’s fields. Apply writes it to the listing as one commit; to change a value first, or to say it’s on the site already, open it on Updates to approve.</p>
  <?php foreach ($held['updates'] as $x) { $rows = rb_rows(json_decode((string) $x['records'], true) ?: array()); ?><div class="panel needs-item" id="upd-<?php echo (int) $x['edit_id']; ?>">
    <h3><?php echo ne(nlabel($x['listing'])); ?></h3>
    <p><b><?php echo ne(rb_state_line(array('status' => 'new', 'decided' => 0), $x, null, 'team', $RB)); ?></b></p>
    <p class="hint">From <?php echo ne(trim($x['first'] . ' ' . $x['last'])); ?> &lt;<?php echo ne($x['email']); ?>&gt; · <?php echo ne(nday($x['created'])); ?>. In their words:</p>
    <pre class="edit-ask"><?php echo ne($x['body']); ?></pre>
    <?php if ($rows) echo rb_rows_html(json_decode((string) $x['records'], true) ?: array()); ?>
    <form method="post" action="../updates/" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($claimsCsrf); ?>"><input type="hidden" name="back" value="needs"><input type="hidden" name="id" value="<?php echo (int) $x['edit_id']; ?>"><?php if ($rows && $canPublish) { ?><button class="btn primary" type="submit" name="do" value="rb_apply">Apply</button><?php } ?><a class="btn" href="../updates/#upd-<?php echo (int) $x['edit_id']; ?>">Edit then apply, or more</a></form>
    <form method="post" action="../updates/" class="actions decline-why"><input type="hidden" name="csrf" value="<?php echo ne($claimsCsrf); ?>"><input type="hidden" name="back" value="needs"><input type="hidden" name="id" value="<?php echo (int) $x['edit_id']; ?>"><input type="text" name="why_text" maxlength="300" placeholder="Why, in a sentence (it goes in the email)" aria-label="Why"><button class="btn" type="submit" name="do" value="edit_no">Decline</button></form>
  </div><?php } ?></section><?php } ?>

  <?php if ($held['events']) { ?><section id="events"><h2>Events waiting for you (<?php echo count($held['events']); ?>)</h2>
  <p class="hint">What a program manager posted, and why it waits. Publish puts it on the site with one commit to <code>data/events.json</code>; Decline emails its manager the reason. Both are also on <a href="../updates/#events">Updates to approve</a>.</p>
  <?php foreach ($held['events'] as $x) echo ev_waiting_html($x, array('name' => nlabel($x['listing']), 'why' => ev_why($x, CONTENT_RULES, $mode), 'decide' => $canDecide, 'publish' => $canPublish, 'ready' => $ready, 'csrf' => $claimsCsrf, 'action' => '../updates/', 'back' => 'needs', 'day' => nday($x['changed']))); ?></section><?php } ?>

  <?php if ($held['sources']) { ?><section id="sources"><h2>Events pages on another site (<?php echo count($held['sources']); ?>)</h2>
  <p class="hint">A paid premium listing’s manager gave its events page, and it isn’t on the listing’s own website (Eventbrite, say). Yes lets the queue run read it for that listing from now on; what it finds still waits for the manager’s OK, and each event for a run. No: it isn’t read, and the manager types events in.</p>
  <?php foreach ($held['sources'] as $x) { ?><div class="panel needs-item">
    <h3><?php echo ne(nlabel($x['listing'])); ?></h3>
    <p class="hint"><?php echo ne(trim($x['first'] . ' ' . $x['last'])); ?> &lt;<?php echo ne($x['email']); ?>&gt; · <?php echo ne(nday($x['created'])); ?></p>
    <p><a href="<?php echo ne($x['url']); ?>" rel="noopener noreferrer" target="_blank"><?php echo ne($x['url']); ?></a></p>
    <form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($csrf); ?>"><input type="hidden" name="source" value="<?php echo (int) $x['id']; ?>"><button class="btn primary" type="submit" name="do" value="source_yes">Yes, read it</button><button class="btn" type="submit" name="do" value="source_no">No</button></form>
  </div><?php } ?></section><?php } ?>

  <?php if ($held['queue']) { ?><h2>Held by a run (<?php echo count($held['queue']); ?>)</h2>
  <?php foreach ($held['queue'] as $x) { ?><div class="panel needs-item">
    <h3><?php echo ne($x['what'] !== '' ? $x['what'] : (isset($QKIND[$x['kind']]) ? $QKIND[$x['kind']] : $x['kind'])); ?></h3>
    <p class="hint"><?php echo ne(isset($QKIND[$x['kind']]) ? $QKIND[$x['kind']] : $x['kind']); ?><?php if ($x['listing'] !== '') { ?> · <?php echo ne(nlabel($x['listing'])); ?><?php } ?><?php if ((int) $x['decided'] > 0) { ?> · <?php echo ne(nday($x['decided'])); ?><?php } ?> · <code><?php echo ne($x['id']); ?></code></p>
    <p><?php echo $x['reason'] === 'pr-closed' ? 'Its pull request was closed without a merge, so nothing went live and its sender hasn’t been told.' : 'A run held it for your decision. Nothing goes to its sender until it’s settled.'; ?></p>
    <form method="post" action="../queue/" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($queueCsrf); ?>"><input type="hidden" name="back" value="needs"><button class="btn" type="submit" name="do" value="drop:<?php echo ne($x['id']); ?>">Not for the run</button><a class="btn" href="../queue/">See it in the queue</a><?php if ((int) $x['pr'] > 0) { ?><a class="btn" href="https://github.com/<?php echo ne($REPO); ?>/pull/<?php echo (int) $x['pr']; ?>" rel="noopener" target="_blank">#<?php echo (int) $x['pr']; ?></a><?php } ?></form>
  </div><?php } ?><?php } ?>

  <?php if ($mailWaiting) { ?><section id="mail"><h2>Mail for you (<?php echo $mailWaiting; ?>)</h2>
  <?php if (!$canMail) { ?><p class="hint"><?php echo $mailWaiting === 1 ? 'One email from a person waits' : $mailWaiting . ' emails from people wait'; ?> for someone who can answer mail. Mail is shown only to them.</p><?php } else { ?>
  <p class="hint">Emails people wrote to the site that the hold list kept for you. Nothing has been sent to them. Send queues your reply: the mailbox script sends it from the site’s address, in the email’s own thread, within ten minutes.</p>
  <?php foreach ($held['mail'] as $x) { $m = mail_message($mailKey, $x['sealed']); $draft = mail_open($mailKey, $x['draft']); $names = array(); foreach ($x['listings'] === '' ? array() : explode(',', (string) $x['listings']) as $k) $names[] = nlabel($k); ?><div class="panel needs-item" id="mail-<?php echo (int) $x['id']; ?>">
    <h3><?php echo ne(isset($m['subject']) && $m['subject'] !== '' ? $m['subject'] : '(no subject)'); ?></h3>
    <p class="hint"><?php if ($m) { ?><?php echo ne(isset($m['from_name']) ? $m['from_name'] : ''); ?> &lt;<?php echo ne(mail_reply_to($m, (string) $x['via'])); ?>&gt;<?php } else { ?>The message can’t be opened on this server.<?php } ?><?php if ($x['via'] === 'form') { ?> · through the contact form<?php } ?> · <?php echo ne(nwhen($x['created'])); ?></p>
    <p><b><?php echo ne(isset(MAIL_HOLDS[$x['hold']]) ? MAIL_HOLDS[$x['hold']] : 'Held for you.'); ?></b></p>
    <p class="hint">From <?php echo ne($x['domain']); ?><?php if ($x['via'] === 'mail') { ?> (<?php echo (int) $x['dkim'] ? 'its signature checks out' : 'not signed by that domain'; ?>)<?php } ?><?php if ($names) { ?>, the website of <?php echo ne(implode(', ', $names)); ?><?php } elseif ((int) $x['shared']) { ?>, a domain many organizations share<?php } ?> · <?php echo ne(isset($ACCOUNT[$x['account']]) ? $ACCOUNT[$x['account']] : $x['account']); ?><?php if ($x['outreach'] !== '') { ?> · a reply to our outreach<?php } ?><?php if ((int) $x['attachments']) { ?> · <?php echo (int) $x['attachments']; ?> attachment<?php echo (int) $x['attachments'] === 1 ? '' : 's'; ?> (in the mailbox)<?php } ?></p>
    <?php if ($m && isset($m['text'])) { ?><details class="needs-gate" open><summary>The message</summary><pre class="edit-ask"><?php echo ne($m['text']); ?></pre></details><?php } ?>
    <form method="post" action="./" class="needs-reply"><input type="hidden" name="csrf" value="<?php echo ne($csrf); ?>"><input type="hidden" name="mail" value="<?php echo (int) $x['id']; ?>">
      <label for="reply-<?php echo (int) $x['id']; ?>">Your reply</label>
      <textarea id="reply-<?php echo (int) $x['id']; ?>" name="text" rows="9"><?php echo ne($draft); ?></textarea>
      <p class="actions"><button class="btn primary" type="submit" name="do" value="mail_send">Send</button><button class="btn" type="submit" name="do" value="mail_done">Done, no reply</button><?php if ($x['hold'] !== 'instructions') { ?><button class="btn" type="submit" name="do" value="mail_queue">Give it to the runs</button><?php } ?></p>
    </form>
  </div><?php } ?><?php } ?>
  </section><?php } ?>

  <?php if ($mode === 'shadow' && $seesRuns) { ?><section id="shadow">
  <h2>The shadow report</h2>
  <p><?php echo count($report['rows']); ?> run pull request<?php echo count($report['rows']) === 1 ? '' : 's'; ?> the gate has commented on<?php if ($report['first'] !== '') { ?> since <?php echo ne($report['first']); ?><?php } ?>.</p>
  <p><b>The test for switching on:</b> five shadow days (<?php echo (int) $report['days']; ?> so far), at least 30 changes judged (<?php echo (int) $report['judged']; ?> on decided pull requests), and none the gate would have merged that you closed (<?php echo count($report['wrong']); ?><?php if ($report['wrong']) { ?>: #<?php echo ne(implode(', #', $report['wrong'])); ?><?php } ?>).</p>
  <p<?php echo $report['passed'] ? '' : ' class="flag"'; ?>><b><?php echo $report['passed'] ? 'Passed: the autopilot can be switched on.' : 'Not passed yet: keep merging by hand.'; ?></b></p>
  <?php if ($report['rows']) { ?><div class="stat-scroll"><table class="stat-table wrap"><thead><tr><th scope="col">Pull request</th><th scope="col">The gate said</th><th scope="col">What happened</th><th scope="col">Changes</th></tr></thead><tbody>
  <?php foreach (array_slice($report['rows'], 0, 30) as $r) { ?><tr><th scope="row">#<?php echo (int) $r['pr']; ?> <span class="hint"><?php echo ne($r['branch']); ?></span></th><td><?php echo $r['gate'] === 'publish' ? 'would merge' : ($r['gate'] === 'held' ? 'held' : ne($r['gate'])); ?></td><td><?php echo $r['state'] === 'merged' ? ($r['merged_by'] === AP_BOT ? 'merged by the autopilot' : 'merged') : ($r['state'] === 'closed' ? 'closed' : 'open'); ?></td><td><?php echo (int) $r['changes']; ?></td></tr><?php } ?>
  </tbody></table></div><?php } ?>
  <p class="hint">Held pull requests you merged anyway are the ones to read when tuning the rules: each hold should have been worth your look.</p>
  </section><?php } ?>

  <?php if ($seesRuns) { ?><section id="spot">
  <h2>Spot-check: ten of this week’s autopilot changes</h2>
  <?php if (!$spot) { ?><p class="hint">The autopilot hasn’t merged anything in the last seven days<?php echo $mode === 'on' ? '.' : ': it isn’t on.'; ?></p><?php } else { ?>
  <p class="hint">Picked at random from what the autopilot merged in the last seven days, the same ten all week. Undo takes back the whole pull request a change came in.</p>
  <?php foreach ($spot as $c) { ?><div class="panel needs-item">
    <h3><?php echo ne(nlabel($c['listing'])); ?> <span class="hint">#<?php echo (int) $c['pr']; ?>, <?php echo ne(nday($c['merged'])); ?></span></h3>
    <p><code><?php echo ne($c['path'] === '' ? '(the whole listing)' : $c['path']); ?></code>: <?php echo ne($c['old'] === '' ? '(nothing)' : $c['old']); ?> → <b><?php echo ne($c['new'] === '' ? '(nothing)' : $c['new']); ?></b></p>
    <?php if ($c['quote'] !== '') { ?><blockquote><?php echo ne($c['quote']); ?></blockquote><?php } ?>
    <?php if ($c['source'] !== '') { ?><p class="hint">From <a href="<?php echo ne($c['source']); ?>" rel="noopener nofollow" target="_blank"><?php echo ne($c['source']); ?></a></p><?php } ?>
    <form method="post" action="./" class="actions"><input type="hidden" name="csrf" value="<?php echo ne($csrf); ?>"><input type="hidden" name="pr" value="<?php echo (int) $c['pr']; ?>"><input type="hidden" name="n" value="<?php echo (int) $c['n']; ?>">
      <?php if ((int) $c['looked'] > 0) { ?><span class="hint">✓ You said it looks right.</span><?php } else { ?><button class="btn primary" type="submit" name="do" value="looked">Looks right</button><?php } ?>
      <?php if ($canPublish && $ready) { ?><a class="btn" href="../autopilot/?confirm=<?php echo (int) $c['pr']; ?>#pr-<?php echo (int) $c['pr']; ?>">Undo…</a><?php } ?>
    </form>
  </div><?php } ?><?php } ?>
  </section><?php } ?>

  <p><a class="btn" href="../autopilot/">What the autopilot merged</a> <a class="btn" href="../claims/">Claims</a> <a class="btn" href="../updates/">Updates to approve</a> <a class="btn" href="../queue/">The queue</a> <a class="btn" href="../">Back to editing</a></p>
</div>
