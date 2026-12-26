<?php
// The admin home (/edit/home/): every page the owner keeps the site with, on one page, with what's waiting on each up
// top. Counts only: no name, address or anything about a child is shown here. Opens for anyone on the team, and shows
// each person only the cards of the pages their permissions open (edit_pages(), step A1), under the side menu's
// headings (step A10). The "Admin" link on the public site opens it.
// Generated into edit/home/index.php by build.mjs, which fills in the marked lines (the config with the switches as the
// published site has them, the sign-in check, the GitHub helpers and the autopilot's shared code, which counts what
// waits on the Needs-you page) and lays out the page from the parts after /*HERO*/ and /*BODY*/; edit this file, not
// the copy in dist/. Since step A3 it has a search for a listing or a school by name. Since step S2 it also says how staging's last build went, for everyone who opens it.
/*CONFIG*/
/*AUTH*/
/*GH*/
/*AUTOPILOT*/
/*LISTINGS*/
edit_open(array());
$owner = edit_owner();
$open = array(); foreach (edit_pages() as $p) $open[$p[0]] = true;   // the pages this person can open
$db = edit_db();
$ready = $db !== null && gh_ready() && isset($open['edit/needs/']);
$ctx = array('db' => $db, 'gh' => 'gh', 'repo' => $REPO, 'branches' => $AP['branches'], 'authors' => $AP['authors'], 'allow' => $AP['allow'], 'evidenceDir' => $AP['evidenceDir'], 'site' => $SITE_URL);
function he($v) { return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8'); }
// What waits on the Needs-you page, by kind (the same count that page shows), from the copy the pages keep.
if ($ready) ap_sync($ctx);
$modeInfo = $ready ? ap_mode($ctx) : array('mode' => '', 'code' => '');
$mode = $modeInfo['mode'];
$prs = $db !== null && isset($open['edit/needs/']) ? ap_waiting($db, $mode) : array();
$held = isset($open['edit/needs/']) ? needs_held($db, $mode) : needs_held(null);
list($held, $prs) = needs_for($held, $prs, edit_can('decide'), edit_can('publish'), edit_can('mail'), $owner);   // only what is theirs to do
$code = $db !== null && isset($open['edit/needs/']) && edit_can('publish-code') ? count(ap_code_waiting($db, isset($modeInfo['code']) ? (string) $modeInfo['code'] : '')) : 0;   // step W1: owners only
$waiting = needs_count($held, $prs) + $code;
$parts = array();
foreach (array(array($code, 'code pull request', 'code pull requests'), array(count($prs), 'run pull request', 'run pull requests'), array(count($held['claims']), 'claim', 'claims'), array(count($held['reviews']), 'review', 'reviews'), array(count($held['photos']) + count($held['extras']), 'photo, word or offer', 'photos, words or offers'), array(count($held['premium']), 'premium sign-up', 'premium sign-ups'), array(count($held['payments']), 'payment', 'payments'), array(count($held['updates']), 'manager’s update', 'managers’ updates'), array(count($held['events']), 'event', 'events'), array(count($held['groups']), 'notice to people in share groups', 'notices to people in share groups'), array(count($held['queue']), 'queue item', 'queue items'), array(count($held['mail']), 'email', 'emails')) as $p) if ($p[0] > 0) $parts[] = $p[0] . ' ' . ($p[0] === 1 ? $p[1] : $p[2]);
// The other cards' counts are the side menu's (admin_counts(), in the frame adminLayout() writes into every admin
// page), so the two never disagree.
$counts = admin_counts();
$say = function ($to) use ($counts) { return isset($counts[$to]) ? $counts[$to]['say'] : ''; };
// The search (step A3), for someone who opens Listings: every listing and school whose name, or a school's full one, has
// every word typed at the start of a word, by the names the site was built with. A listing goes to its page on Listings, a school to the
// listings on its page. A to Z, and nothing about anyone.
$FIND_MAX = 30;
$findOn = isset($open['edit/listings/']);
$findQ = $findOn && isset($_GET['q']) && is_string($_GET['q']) ? mb_substr(trim((string) preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $_GET['q'])), 0, 80) : '';
$foundL = array(); $foundS = array();
if (lst_plain($findQ) !== '') {
  foreach ($FIND_SCHOOLS as $x) if (lst_match($findQ, $x[1]) || lst_match($findQ, $x[2])) $foundS[] = $x;
  foreach ($FIND as $x) if (lst_match($findQ, $x[1])) $foundL[] = $x;
  usort($foundS, function ($a, $b) { return strcasecmp($a[1], $b[1]); });
  usort($foundL, function ($a, $b) { return strcasecmp($a[1], $b[1]); });
}
// Each page's card: the line with its count, where it has one, and what the page is for. They are drawn under the side
// menu's headings, in its order (admin_groups()).
$PAGES = array(
  'edit/needs/' => array($waiting ? ($waiting . ' waiting: ' . implode(', ', $parts) . '.') : 'Nothing is waiting for you.', 'Run pull requests the gate held, claims, reviews, managers’ photos and words, premium sign-ups, held queue items and mail, and the autopilot switch.'),
  'edit/stats/' => array($say('edit/stats/'), 'Accounts, plans, follows, asks and the share of accounts that follow something. Counts only.'),
  'edit/stats/schools/' => array('', 'Each school’s step on the ladder, with its accounts, plans, follows, claimed listings and reviews, and where new accounts came from. Counts only.'),
  'edit/switches/' => array($say('edit/switches/'), 'Turn features on and off. Each change publishes the site again.'),
  'edit/listings/' => array($say('edit/listings/'), 'Every program and camp: claimed or not, premium, what each has and who’s asking, with filters and a download, and one page for each.'),
  'edit/claims/' => array('', 'The claims waiting for a yes, every claimed listing ten at a time with its premium, giving a listing by hand, and the hidden test listings.'),
  'edit/premium/' => array($say('edit/premium/'), 'Every premium listing ten at a time: who runs it, how it’s paid for, and its tile on the Sponsored page this season, with Take the tile off.'),
  'edit/updates/' => array($say('edit/updates/'), 'What managers sent for their listings: proposed changes with Push it live, photos and logos, words, offer lines and pins.'),
  'edit/requests/' => array($say('edit/requests/'), 'What families asked each listing for (pickup from their school, or about space), with a line to copy into the outreach sheet for the ones nobody has claimed.'),
  'edit/queue/' => array('', 'What came in through the site for the runs to read, with Rush and notes.'),
  'edit/autopilot/' => array('', 'Every merge the autopilot made, with what it changed and Undo.'),
  'edit/' => array('', 'Turn on editing and change any sentence on the site, with notes and who can edit.'),
  'edit/emails/' => array('', 'Every email the site sends, to edit like a page, and “Send it to me” to see one in your inbox.'),
  'edit/sent/' => array('', 'How many of each email went out each day, by which sender, and what tomorrow morning’s email will say for a school.'),
  'edit/actions/' => array('', 'Each approve, decline, publish, Undo, switch and change of people made from these pages, newest first, with who did it.'),
  'edit/people/' => array($say('edit/people/'), 'Who is on the team and what each person can open and do. Add, change or remove anyone.'),
);
// Only the cards for pages this person can open, in the side menu's groups: a door that wouldn't open isn't drawn, and a
// heading with none of their pages under it isn't either. A page added to TEAM_PAGES and TEAM_GROUPS gets a card with its
// name even before it has a line here.
$GROUPS = array();
foreach (admin_groups() as $g) {
  $cards = array();
  foreach ($g[1] as $p) if (isset($open[$p[0]]) && $p[0] !== 'edit/home/') $cards[] = array('../' . substr($p[0], 5), $p[1], isset($PAGES[$p[0]]) ? $PAGES[$p[0]][0] : '', isset($PAGES[$p[0]]) ? $PAGES[$p[0]][1] : '');
  if ($cards) $GROUPS[] = array($g[0], $cards);
}
// Staging's last build (step S2; docs/staging.md), for anyone on the team: the job that builds the staging copy of each
// published commit and puts it up, read from GitHub at most every five minutes (ap_staging(), which the morning summary
// reads too). $STAGING_URL is staging's address, from site.config.staging.json. Green when it went up, red when it failed.
$stagingAt = function ($iso) { $t = ap_time($iso); if ($t <= 0) return ''; $d = new DateTime('@' . $t); $d->setTimezone(new DateTimeZone('America/New_York')); return $d->format('D M j, g:i a'); };
$stg = $db !== null && gh_ready() ? ap_staging($ctx) : null;
if ($db === null || !gh_ready()) $stagingLine = array('', 'Unknown', 'Staging’s last build can’t be read from here: GitHub can’t be reached from this server.', '');
elseif ($stg === null) $stagingLine = array('', 'Not yet', 'Staging hasn’t been built yet. A copy is built after each publish.', '');
elseif ($stg['conclusion'] === '') $stagingLine = array('', 'Building', 'Staging: the first copy is being built now.', '');
elseif ($stg['conclusion'] === 'success') $stagingLine = array('ok', 'Built', 'Staging: built ' . $stagingAt($stg['at']) . ($stg['sha'] !== '' ? ', from commit ' . $stg['sha'] : '') . '.' . (!empty($stg['building']) ? ' A newer copy is being built now.' : ''), '');
else $stagingLine = array('bad', 'Failed', 'Staging: the last build failed, ' . $stagingAt($stg['at']) . ($stg['sha'] !== '' ? ' (commit ' . $stg['sha'] . ')' : '') . '. Staging still shows the copy before it, and the live site didn’t change.' . (!empty($stg['building']) ? ' A newer copy is being built now.' : ''), $stg['url']);
?>
/*HERO*/
    <h1>Admin home</h1>
    <p class="lede">Everything you keep the site with, on one page, with what’s waiting up top. Counts only: nobody is named here.</p>
/*BODY*/
<div class="prose stats admin-home">
  <?php if (isset($open['edit/needs/'])) { ?><section class="panel ah-now<?php echo $waiting ? ' has-waiting' : ''; ?>">
    <h2><?php echo $waiting ? he($waiting . ' ' . ($waiting === 1 ? 'thing needs' : 'things need') . ' you') : 'Nothing needs you right now'; ?></h2>
    <?php if ($waiting) { ?><p><?php echo he(implode(', ', $parts)); ?>.</p><p><a class="btn primary" href="../needs/">Open Needs you</a></p><?php } ?>
    <?php if (!$ready && (edit_can('decide') || edit_can('publish'))) { ?><p class="hint">GitHub can’t be read from here, so held run pull requests aren’t counted.</p><?php } ?>
  </section><?php } ?>
  <?php if ($findOn) { ?><section class="panel ah-find" id="find">
    <h2>Find a listing or a school</h2>
    <form method="get" action="./#find" role="search" class="ah-find-form"><label class="vh" for="ah-q">Name of a listing or a school</label><input id="ah-q" type="search" name="q" value="<?php echo he($findQ); ?>" maxlength="80" autocomplete="off" placeholder="Part of its name"><button type="submit" class="btn primary">Find</button></form>
    <?php if ($findQ !== '') { ?><?php if (!$foundL && !$foundS) { ?><p role="status">Nothing on the site has “<?php echo he($findQ); ?>” in its name.</p><?php } ?>
    <?php if ($foundS) { ?><h3>Schools</h3>
    <ul class="ah-found"><?php foreach (array_slice($foundS, 0, $FIND_MAX) as $x) { ?><li><a href="../listings/?school=<?php echo he(rawurlencode($x[0])); ?>"><?php echo he($x[1]); ?></a> <span class="hint">the listings on its page · <a href="<?php echo he('../../' . $x[0] . '/'); ?>">see it on the site</a></span></li><?php } ?></ul><?php } ?>
    <?php if ($foundL) { ?><h3>Listings</h3>
    <ul class="ah-found"><?php foreach (array_slice($foundL, 0, $FIND_MAX) as $x) { ?><li><a href="../listings/?l=<?php echo he(rawurlencode($x[0])); ?>"><?php echo he($x[1]); ?></a><?php if ($x[2] !== '') { ?> <span class="hint"><?php echo he($x[2]); ?></span><?php } ?></li><?php } ?></ul>
    <?php if (count($foundL) > $FIND_MAX) { ?><p><a href="../listings/?q=<?php echo he(rawurlencode($findQ)); ?>">All <?php echo count($foundL); ?> on Listings</a></p><?php } ?><?php } ?><?php } ?>
  </section><?php } ?>
  <section class="panel ah-staging<?php echo $stagingLine[0] !== '' ? ' ' . $stagingLine[0] : ''; ?>" id="staging">
    <p><span class="sw-state<?php echo $stagingLine[0] === 'ok' ? ' on' : ($stagingLine[0] === 'bad' ? ' bad' : ''); ?>"><?php echo he($stagingLine[1]); ?></span> <?php echo he($stagingLine[2]); ?></p>
    <p class="ah-staging-go"><?php if ($STAGING_URL !== '') { ?><a class="btn" href="<?php echo he($STAGING_URL); ?>/" target="_blank" rel="noopener">Open staging</a><?php } ?><?php if ($stagingLine[3] !== '') { ?> <a href="<?php echo he($stagingLine[3]); ?>" target="_blank" rel="noopener">See why on GitHub</a><?php } ?></p>
  </section>
  <section class="panel">
    <h2>Switches</h2>
    <ul class="ah-switches">
    <?php foreach ($SWITCHES as $s) { ?><li><span class="sw-state <?php echo $s['live'] ? 'on' : 'off'; ?>"><?php echo $s['live'] ? 'On' : 'Off'; ?></span> <?php echo he($s['name']); ?></li><?php } ?>
    </ul>
    <p><a class="btn" href="../switches/"><?php echo edit_can('switches') ? 'Turn them on or off' : 'See what each one does'; ?></a></p>
  </section>
  <?php foreach ($GROUPS as $g) { ?>
  <section class="ah-group">
    <?php if ($g[0] !== '') { ?><h2><?php echo he($g[0]); ?></h2><?php } ?>
    <div class="ah-pages">
    <?php foreach ($g[1] as $p) { ?>
      <a class="panel ah-page" href="<?php echo he($p[0]); ?>">
        <h3><?php echo he($p[1]); ?></h3>
        <?php if ($p[2] !== '') { ?><p class="ah-count"><?php echo he($p[2]); ?></p><?php } ?>
        <?php if ($p[3] !== '') { ?><p class="hint"><?php echo he($p[3]); ?></p><?php } ?>
      </a>
    <?php } ?>
    </div>
  </section>
  <?php } ?>
  <?php if (!$owner) { ?><p class="hint">These are the pages your account opens. An owner can change what you can do, on People.</p><?php } ?>
</div>
