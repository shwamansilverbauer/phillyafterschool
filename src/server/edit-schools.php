<?php
// Numbers by school (/edit/stats/schools/, step P9a of the master plan; docs/search-and-analytics.md, "Numbers by
// school"): the headline number, where new accounts came from, the ladder each school climbs, and a row for every school
// with a page. Opens with Numbers, checked here. It only reads, and it shows counts, never who: no name, address, plan or
// child is read for it.
// Generated into edit/stats/schools/index.php by build.mjs, which fills in the marked lines (the config with every school
// as the site has it, the sign-in check, and the API's own functions for the counts, so this page, the morning summary
// and whatever counts a school later give one answer) and lays out the page from the parts after /*HERO*/ and /*BODY*/;
// edit this file, not the copy in dist/.
/*CONFIG*/
/*AUTH*/
/*GH*/
// The API's own functions read the database through db(): here, the same file by the admin pages' way in.
function db() { return edit_db(); }
/*API*/
edit_open(array('numbers'), '../../home/');
function sc($v) { return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8'); }
function sn($n) { return $n ? number_format($n) : '<span class="nil">0</span>'; }

// ---------- the ladder ----------
// A school climbs one step at a time, and stands on the last one it reached with none missed below it. What each step
// asks for: accounts that have saved the school, captains, claimed listings that serve it, and reviews between its
// programs. 'captains' is null while the site has none to count (they come with step P9c): that step is passed over,
// so it holds nobody back and nobody is said to have reached it.
const LADDER = array(2 => array('saved', 10), 3 => array('captains', 1), 4 => array('claimed', 1), 5 => array('reviews', 3));
// array(the step a school stands on, the next step it has to climb or 0, how many more that takes)
function school_ladder(array $r) {
  $at = 1;
  foreach (LADDER as $step => $need) {
    $have = $r[$need[0]];
    if ($have === null) continue;
    if ($have < $need[1]) return array($at, $step, $need[1] - $have);
    $at = $step;
  }
  return array($at, 0, 0);
}
function ladder_next($step, $n) {
  if ($step === 2) return $n . ' more ' . ($n === 1 ? 'account' : 'accounts');
  if ($step === 3) return 'a captain';
  if ($step === 4) return 'a claimed listing';
  if ($step === 5) return $n . ' more ' . ($n === 1 ? 'review' : 'reviews');
  return 'Top of the ladder';
}

// ---------- the counts ----------
// A question the database can't answer yet (no database, or one from before these columns) counts as zero.
$try = function ($fn, $none) { if (edit_db() === null) return $none; try { return $fn(); } catch (Throwable $e) { return $none; } };
$active = $try(function () { return families_active(); }, 0);
$by = $try(function () { return school_numbers(); }, array());
$claimed = $try(function () { $o = array(); foreach (q("SELECT DISTINCT listing FROM claims WHERE status = 'ok'") as $c) $o[(string) $c['listing']] = true; return $o; }, array());
$since = $try(function () { return (string) val("SELECT v FROM meta WHERE k = 'numbers_since'"); }, '');   // the day the site began to keep these
$firstDay = min(array_filter(array_column($SCHOOL_ROWS, 'a')) ?: array(''));   // the first schools went up before the day began to be kept
$rows = array(); $steps = array(1 => 0, 2 => 0, 4 => 0, 5 => 0);
foreach ($SCHOOL_ROWS as $id => $x) {
  $c = isset($by[$id]) ? $by[$id] : array('saved' => 0, 'planned' => 0, 'follows' => 0);
  $n = 0; foreach ($x['l'] as $pid) if (isset($claimed['p:' . $pid])) $n++;
  $r = array('id' => $id, 'name' => $x['n'], 'added' => $x['a'], 'serve' => count($x['l']), 'claimed' => $n, 'reviews' => $x['r'], 'captains' => null) + $c;
  $r['at'] = school_ladder($r); $steps[$r['at'][0]]++;
  $rows[] = $r;
}
// The schools furthest up first, then by how many have saved them, then A to Z.
usort($rows, function ($a, $b) { return $b['at'][0] <=> $a['at'][0] ?: $b['saved'] <=> $a['saved'] ?: strcasecmp($a['name'], $b['name']); });

// ---------- where new accounts came from ----------
$SOURCES = array('captain' => 'A captain’s link', 'school' => 'A school’s own page or newsletter', 'provider' => 'A program’s link', 'flyer' => 'A flyer', 'social' => 'A social post', 'group' => 'A class chat or parent group', 'press' => 'A news story', 'email' => 'One of our emails', 'paid' => 'An ad', 'direct' => 'Direct, or a link with no tag');
$t7 = days_from(7)->getTimestamp(); $t30 = days_from(30)->getTimestamp();
$came = array(); $sum = array(0, 0, 0);
foreach ($try(function () use ($t7, $t30) { return q("SELECT source, SUM(created >= ?) AS w, SUM(created >= ?) AS m, COUNT(*) AS n FROM users WHERE source != '' GROUP BY source", array($t7, $t30))->fetchAll(PDO::FETCH_ASSOC); }, array()) as $r) {
  $came[(string) $r['source']] = array((int) $r['w'], (int) $r['m'], (int) $r['n']);
  foreach ($came[(string) $r['source']] as $i => $v) $sum[$i] += $v;
}
$bySchoolLink = array();
foreach ($try(function () use ($t30) { return q("SELECT source_school AS s, COUNT(*) AS n FROM users WHERE source_school != '' AND created >= ? GROUP BY source_school ORDER BY n DESC, s", array($t30))->fetchAll(PDO::FETCH_ASSOC); }, array()) as $r) if (isset($SCHOOLS[$r['s']])) $bySchoolLink[] = $SCHOOLS[$r['s']] . ' (' . number_format((int) $r['n']) . ')';
$day = function ($iso) { $d = DateTime::createFromFormat('!Y-m-d', (string) $iso, new DateTimeZone('UTC')); return $d ? $d->format('M j, Y') : ''; };
?>
/*HERO*/
    <h1>Numbers by school</h1>
    <p class="lede">How each school is growing, and where new accounts come from. Counts only: nobody is named here, and nothing about a child is.</p>
/*BODY*/
<div class="prose stats school-stats">
  <div class="stat-grid"><div class="stat" id="active"><b><?php echo number_format($active); ?></b><span><?php echo $active === 1 ? 'family' : 'families'; ?> planned or followed something in the last 30 days</span><small>The one number to watch. It is in the morning summary too.<?php echo $since !== '' ? ' Plans have been counted since ' . sc($day($since)) . '.' : ''; ?></small></div></div>

  <h2 id="ladder">The ladder</h2>
  <p>A school climbs these in order. It stands on the last one it has reached with none missed below it.</p>
  <ol class="ladder">
    <li><b>Its page is live.</b> <span class="ladder-n"><?php echo number_format($steps[1]); ?> <?php echo $steps[1] === 1 ? 'school stands' : 'schools stand'; ?> here</span></li>
    <li><b>Ten accounts have saved it as their school.</b> <span class="ladder-n"><?php echo number_format($steps[2]); ?> here</span></li>
    <li><b>It has a captain.</b> <span class="ladder-n">Not counted yet: captains aren’t on the site, so this step is passed over</span></li>
    <li><b>A program that serves it has claimed its listing.</b> <span class="ladder-n"><?php echo number_format($steps[4]); ?> here</span></li>
    <li><b>Its programs have three reviews between them.</b> <span class="ladder-n"><?php echo number_format($steps[5]); ?> here</span></li>
  </ol>

  <h2 id="came">Where new accounts came from</h2>
  <?php if (!$came) { ?><p class="hint">Nothing counted yet. The first account made from now on starts it.</p><?php } else { ?>
  <div class="stat-scroll came"><table class="stat-table">
    <thead><tr><th scope="col">The first link that brought them</th><th scope="col">Last 7 days</th><th scope="col">Last 30 days</th><th scope="col"><?php echo $since !== '' ? 'Since ' . sc($day($since)) : 'In all'; ?></th></tr></thead>
    <tbody><?php foreach ($SOURCES as $k => $label) { $v = isset($came[$k]) ? $came[$k] : array(0, 0, 0); ?><tr data-source="<?php echo $k; ?>"><th scope="row"><?php echo sc($label); ?></th><?php foreach ($v as $x) { ?><td><?php echo sn($x); ?></td><?php } ?></tr><?php } ?></tbody>
    <tfoot><tr><th scope="row">All new accounts</th><?php foreach ($sum as $x) { ?><td><?php echo number_format($x); ?></td><?php } ?></tr></tfoot>
  </table></div>
  <?php if ($bySchoolLink) { ?><p id="came-schools">From a link for one school, in the last 30 days: <?php echo sc(implode(', ', $bySchoolLink)); ?>.</p><?php } ?>
  <p class="hint">Parents and program managers both. An account made before <?php echo $since !== '' ? sc($day($since)) : 'this was counted'; ?> isn’t in it. The outreach emails’ links carry no tag, so those count as direct.</p>
  <?php } ?>

  <h2 id="schools">Every school</h2>
  <div class="stat-scroll"><table class="stat-table school-table">
    <thead><tr><th scope="col">School</th><th scope="col">Step</th><th scope="col" class="sn-next">What’s next</th><th scope="col">Page live since</th><th scope="col">Saved it</th><th scope="col">Planned, 30 days</th><th scope="col">Follow it</th><th scope="col">Listings claimed</th><th scope="col">Reviews</th></tr></thead>
    <tbody>
    <?php foreach ($rows as $r) { ?><tr data-school="<?php echo sc($r['id']); ?>"><th scope="row"><a href="<?php echo sc('../../../' . $r['id'] . '/'); ?>"><?php echo sc($r['name']); ?></a></th><td><?php echo $r['at'][0]; ?></td><td class="sn-next"><?php echo sc(ladder_next($r['at'][1], $r['at'][2])); ?></td><td><?php echo $r['added'] !== '' ? sc($day($r['added'])) : '<span class="hint">Before ' . sc($day($firstDay)) . '</span>'; ?></td><td><?php echo sn($r['saved']); ?></td><td><?php echo sn($r['planned']); ?></td><td><?php echo sn($r['follows']); ?></td><td><?php echo sn($r['claimed']); ?> <span class="hint">of <?php echo number_format($r['serve']); ?></span></td><td><?php echo sn($r['reviews']); ?></td></tr>
    <?php } ?></tbody>
  </table></div>
  <p class="hint">Saved it: accounts with it kept as their school. Planned: families with it saved who kept or changed a week, a summer or a days-off plan. Follow it: accounts that get its dates or its Sunday email. Listings claimed: of the programs on its page (running there, picking up there or near it), how many someone has claimed. Reviews: on the site, for those programs. The furthest up come first, then the most saved.</p>
  <p><a class="btn" href="../">Site numbers</a></p>
</div>
