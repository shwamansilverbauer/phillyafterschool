<?php
// The admin home (/edit/home/): every page the owner keeps the site with, on one page, with what's waiting on each up
// top. Counts only: no name, address or anything about a child is shown here. Opens for a site admin's or an editor's
// account, like the pages it links to.
// Generated into edit/home/index.php by build.mjs, which fills in the marked lines (the config with the switches as the
// published site has them, the sign-in check, the GitHub helpers and the autopilot's shared code, which counts what
// waits on the Needs-you page) and lays out the page from the parts after /*HERO*/ and /*BODY*/; edit this file, not
// the copy in dist/.
/*CONFIG*/
/*AUTH*/
/*GH*/
/*AUTOPILOT*/
if (!edit_signed_in()) { header('Location: ../', true, 303); exit; }
$admin = edit_admin() !== '';
$db = edit_db();
$ready = $db !== null && gh_ready();
$ctx = array('db' => $db, 'gh' => 'gh', 'repo' => $REPO, 'branches' => $AP['branches'], 'authors' => $AP['authors'], 'allow' => $AP['allow'], 'evidenceDir' => $AP['evidenceDir'], 'site' => $SITE_URL);
function he($v) { return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8'); }
// What waits on the Needs-you page, by kind (the same count that page shows), from the copy the pages keep.
if ($ready) ap_sync($ctx);
$mode = $ready ? ap_mode($ctx)['mode'] : '';
$prs = $db !== null ? ap_waiting($db, $mode) : array();
$held = needs_held($db, $mode);
$waiting = needs_count($held, $prs);
$parts = array();
foreach (array(array(count($prs), 'run pull request', 'run pull requests'), array(count($held['claims']), 'claim', 'claims'), array(count($held['reviews']), 'review', 'reviews'), array(count($held['photos']) + count($held['extras']), 'photo, word or offer', 'photos, words or offers'), array(count($held['premium']), 'premium sign-up', 'premium sign-ups'), array(count($held['queue']), 'queue item', 'queue items'), array(count($held['mail']), 'email', 'emails')) as $p) if ($p[0] > 0) $parts[] = $p[0] . ' ' . ($p[0] === 1 ? $p[1] : $p[2]);
$num = function ($sql) use ($db) { if ($db === null) return 0; try { return (int) $db->query($sql)->fetchColumn(); } catch (Exception $e) { return 0; } };
$accounts = $num('SELECT COUNT(*) FROM users');
$asks = $ASKS_ON ? $num("SELECT COUNT(*) FROM requests r WHERE r.state = 'open' AND NOT EXISTS (SELECT 1 FROM claims c WHERE c.listing = r.listing AND c.status = 'ok')") : 0;
$on = 0; foreach ($SWITCHES as $s) if ($s['live']) $on++;
// The pages, in the order they're needed: what waits, then the numbers, the switches, and the tools.
$PAGES = array(
  array('needs/', 'Needs you', $waiting ? ($waiting . ' waiting: ' . implode(', ', $parts) . '.') : 'Nothing is waiting for you.', 'Run pull requests the gate held, claims, reviews, managers’ photos and words, premium sign-ups, held queue items and mail, and the autopilot switch.'),
  array('stats/', 'Site numbers', number_format($accounts) . ' ' . ($accounts === 1 ? 'account' : 'accounts') . '.', 'Accounts, plans, follows, asks and the share of accounts that follow something. Counts only.'),
  array('switches/', 'Switches', $on . ' of ' . count($SWITCHES) . ' on.', 'Turn features on and off. Each change publishes the site again.'),
  array('claims/', 'Claims and changes', '', 'Every claim, managers’ photos, words and offers, premium listings, and the hidden test listings.'),
  array('requests/', 'Families asking', $ASKS_ON ? ($asks ? $asks . ' open ' . ($asks === 1 ? 'ask' : 'asks') . ' at listings nobody has claimed.' : 'No ask waiting at an unclaimed listing.') : 'Asks are switched off.', 'Asks for pickup at every listing, with a line to copy into the outreach sheet for the ones nobody has claimed.'),
  array('queue/', 'The queue', '', 'What came in through the site for the runs to read, with Rush and notes.'),
  array('autopilot/', 'What the autopilot merged', '', 'Every merge the autopilot made, with what it changed and Undo.'),
  array('', 'Edit the site’s wording', '', 'Turn on editing and change any sentence on the site, with notes and who can edit.'),
  array('emails/', 'The site’s emails', '', 'Every email the site sends, to edit like a page.'),
);
?>
/*HERO*/
    <h1>Admin home</h1>
    <p class="lede">Everything you keep the site with, on one page, with what’s waiting up top. Counts only: nobody is named here.</p>
/*BODY*/
<div class="prose stats admin-home">
  <section class="panel ah-now<?php echo $waiting ? ' has-waiting' : ''; ?>">
    <h2><?php echo $waiting ? he($waiting . ' ' . ($waiting === 1 ? 'thing needs' : 'things need') . ' you') : 'Nothing needs you right now'; ?></h2>
    <?php if ($waiting) { ?><p><?php echo he(implode(', ', $parts)); ?>.</p><p><a class="btn primary" href="../needs/">Open Needs you</a></p><?php } ?>
    <?php if (!$ready) { ?><p class="hint">GitHub can’t be read from here, so held run pull requests aren’t counted.</p><?php } ?>
  </section>
  <section class="panel">
    <h2>Switches</h2>
    <ul class="ah-switches">
    <?php foreach ($SWITCHES as $s) { ?><li><span class="sw-state <?php echo $s['live'] ? 'on' : 'off'; ?>"><?php echo $s['live'] ? 'On' : 'Off'; ?></span> <?php echo he($s['name']); ?></li><?php } ?>
    </ul>
    <p><a class="btn" href="../switches/">Turn them on or off</a></p>
  </section>
  <div class="ah-pages">
  <?php foreach ($PAGES as $p) { ?>
    <a class="panel ah-page" href="../<?php echo he($p[0]); ?>">
      <h2><?php echo he($p[1]); ?></h2>
      <?php if ($p[2] !== '') { ?><p class="ah-count"><?php echo he($p[2]); ?></p><?php } ?>
      <p class="hint"><?php echo he($p[3]); ?></p>
    </a>
  <?php } ?>
  </div>
  <?php if (!$admin) { ?><p class="hint">You’re signed in as an editor: some pages show you everything but keep their buttons for a site admin.</p><?php } ?>
</div>
