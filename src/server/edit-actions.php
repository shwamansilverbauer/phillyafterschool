<?php
// Who did what (/edit/actions/, step A4 of the master plan; docs/setup.md, "Who did what"): one line for each approve,
// decline, publish, Undo, switch and change of people made from the admin pages, newest first, a hundred to a page,
// with who did it, filtered by person, by kind and by listing. Each line opens what it is about. For owners and anyone
// with Publish (until step A5 only an owner has it). It only reads: the pages that do things write the lines
// (edit_did() in src/server/actions.php). No parent's or manager's name or address, nothing about a child and no
// email's words are in one, because a line is only ever one of the site's own sentences.
// This isn't What the autopilot merged (/edit/autopilot/), which lists merges, a run's and code's, whoever made them.
// Generated into edit/actions/index.php by build.mjs, which fills in the marked lines (the config, the sign-in check,
// the record's own code, the GitHub helpers) and lays out the page from the parts after /*HERO*/ and /*BODY*/; edit
// this file, not the copy in dist/.
/*CONFIG*/
/*AUTH*/
/*ACTIONS*/
/*GH*/
edit_open(array('publish'));
$db = edit_db();
function de($v) { return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8'); }
function dplural($n, $one, $many) { return number_format($n) . ' ' . ($n === 1 ? $one : $many); }
$PER = 100;
$people = did_people($db);   // everyone with a line: address => name
$keyOf = function ($email) { return substr(hash('sha256', $email), 0, 12); };   // stands for an address in the page's own address
$get = function ($k) { return isset($_GET[$k]) && is_string($_GET[$k]) ? $_GET[$k] : ''; };
// The filters: a value that isn't one is ignored.
$who = ''; foreach ($people as $email => $n) if ($get('who') !== '' && $keyOf($email) === $get('who')) $who = $email;
$kind = isset(DID_KINDS[$get('kind')]) ? $get('kind') : '';
$listing = isset($LABELS[$get('l')]) && preg_match('/^[pc]:/', $get('l')) ? $get('l') : '';
$f = array('who' => $who, 'kind' => $kind, 'about' => $listing);
$q = array_filter(array('who' => $who !== '' ? $keyOf($who) : '', 'kind' => $kind, 'l' => $listing), 'strlen');
list(, $count) = did_rows($db, $f, 1);
$pages = max(1, (int) ceil($count / $PER));
$at = ctype_digit($get('page')) ? min($pages, max(1, (int) $get('page'))) : 1;
list($rows) = did_rows($db, $f, $PER, ($at - 1) * $PER);
$names = array_map('strval', $people);
$twice = array_count_values(array_values($names));   // two people the team calls the same thing
$open = array(); foreach (edit_pages() as $p) $open[$p[0]] = true;
$lead = array('listings' => $LABELS, 'repo' => $REPO, 'open' => $open);
$to = function (array $more = array()) use ($q) { $s = http_build_query($q + $more); return './' . ($s !== '' ? '?' . $s : ''); };
// By day, in Philadelphia.
$days = array(); foreach ($rows as $r) $days[did_when($r['at'], 'l, F j, Y')][] = $r;
$pager = function () use ($at, $pages, $to, $PER, $count) {
  if ($pages < 2) return '';
  $h = '<nav class="pager" aria-label="Lines, by page"><p class="hint">' . number_format(($at - 1) * $PER + 1) . ' to ' . number_format(min($at * $PER, $count)) . ' of ' . number_format($count) . ', newest first.</p><p class="pager-links">';
  if ($at > 1) $h .= '<a class="btn" href="' . de($to(array('page' => $at - 1))) . '#did" rel="prev">Newer</a> ';
  $last = 0;
  for ($p = 1; $p <= $pages; $p++) {
    if ($p !== 1 && $p !== $pages && abs($p - $at) > 2) continue;
    if ($last && $p > $last + 1) $h .= '<span class="pager-gap" aria-hidden="true">…</span> ';
    $h .= $p === $at ? '<span class="pager-at" aria-current="page">' . $p . '</span> ' : '<a href="' . de($to(array('page' => $p))) . '#did">' . $p . '</a> ';
    $last = $p;
  }
  if ($at < $pages) $h .= '<a class="btn" href="' . de($to(array('page' => $at + 1))) . '#did" rel="next">Older</a>';
  return $h . '</p></nav>';
};
$say = array();
if ($who !== '') $say[] = 'by ' . $names[$who];
if ($kind !== '') $say[] = 'under ' . DID_KINDS[$kind];
if ($listing !== '') $say[] = 'about ' . $LABELS[$listing];
?>
/*HERO*/
    <h1>Who did what</h1>
    <p class="lede">Each approve, decline, publish, Undo, switch and change of people made from these pages, newest first, with who did it. Tap a line for what it’s about.</p>
/*BODY*/
<div class="prose stats claims-page did-page" data-actions-page>
<?php if (!$people) { ?>
  <div class="panel"><p>Nothing yet. A line shows here once someone approves, declines or publishes something, undoes a merge, turns a switch, or changes who is on the team. Nothing from before this page began was kept.</p></div>
<?php } else { ?>
  <form method="get" action="./" class="panel lst-filter" role="search">
    <div><label for="did-who">Who</label><select id="did-who" name="who"><option value="">Everyone</option><?php foreach ($names as $email => $n) { ?><option value="<?php echo de($keyOf($email)); ?>"<?php echo $email === $who ? ' selected' : ''; ?>><?php echo de($n . ($twice[$n] > 1 ? ' (' . $email . ')' : '')); ?></option><?php } ?></select></div>
    <div><label for="did-kind">Kind</label><select id="did-kind" name="kind"><option value="">Everything</option><?php foreach (DID_KINDS as $k => $n) { ?><option value="<?php echo de($k); ?>"<?php echo $k === $kind ? ' selected' : ''; ?>><?php echo de($n); ?></option><?php } ?></select></div>
    <?php if ($listing !== '') { ?><input type="hidden" name="l" value="<?php echo de($listing); ?>"><?php } ?>
    <p class="lst-act"><button type="submit" class="btn primary">Show</button><?php if ($q) { ?> <a href="./">Show everything</a><?php } ?></p>
  </form>
  <h2 id="did"><?php echo de(dplural($count, 'line', 'lines') . ($say ? ' ' . implode(', ', $say) : '')); ?></h2>
  <?php if (!$rows) { ?><p role="status">Nothing matches.</p><?php } ?>
  <?php echo $pager(); ?>
  <?php foreach ($days as $day => $list) { ?><h3 class="did-day"><?php echo de($day); ?></h3>
  <ol class="did-list"><?php foreach ($list as $r) { $link = did_link($r, $lead); $out = strpos($link, 'https://') === 0; ?>
    <li class="did-row" data-did="<?php echo de($r['what']); ?>"><span class="did-at"><?php echo de(did_when($r['at'], 'g:i a')); ?></span><span class="did-who"><b><?php echo de($names[$r['who']]); ?></b><?php if ($names[$r['who']] !== $r['who']) { ?> <span class="hint"><?php echo de($r['who']); ?></span><?php } ?></span><span class="did-what"><?php if ($link !== '') { ?><a href="<?php echo de($link); ?>"<?php echo $out ? ' target="_blank" rel="noopener"' : ''; ?>><?php echo de($r['line']); ?></a><?php } else echo de($r['line']); ?><?php if (isset(DID[$r['what']]) && DID[$r['what']][0] === 'people' && $r['about'] !== '') { ?> <span class="hint"><?php echo de($r['about']); ?></span><?php } ?></span></li><?php } ?>
  </ol><?php } ?>
  <?php echo $pager(); ?>
<?php } ?>
  <p class="hint">Kept two years. What someone does on GitHub itself isn’t here, and neither is what the runs and the hourly merge do by themselves: those are on <?php echo isset($open['edit/autopilot/']) ? '<a href="../autopilot/">What the autopilot merged</a>' : 'What the autopilot merged'; ?>. A line never has a parent’s or a manager’s name or address, anything about a child, or an email’s words.</p>
</div>
