<?php
// The switches page (/edit/switches/): each feature switch, on or off, in plain words, with what turning it on and off
// does and what it costs, in two groups (step W3): "Features", which stay switches, and "Trying out", a change to how
// something looks ("trial" in SWITCHES), whose switch goes once it has been on for two weeks. Turning one is one commit to data/switches.json on main, through the key /edit/ publishes
// with; the site then builds, tests and publishes as after any merge, so the change is live in about ten minutes.
// Anyone on the team sees the page; turning a switch needs Switches (step A1: until step A5, only an owner has it).
// Each change is in the repository's history and listed here, and turning a switch back is the undo. Who turned it is on
// Who did what (step A4).
// Generated into edit/switches/index.php by build.mjs, which fills in the marked lines (the config with the switches as
// the published site has them, the sign-in check, the GitHub helpers) and lays out the page from the parts after
// /*HERO*/ and /*BODY*/; edit this file, not the copy in dist/.
/*CONFIG*/
/*AUTH*/
/*ACTIONS*/
/*GH*/
edit_open(array());
$admin = edit_can('switches');   // turning one
$ready = gh_ready();
$csrf = hash_hmac('sha256', 'switches-form', edit_key());
function se($v) { return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8'); }
// data/switches.json as main has it: array(settings, sha), or null when GitHub can't be read.
function sw_read() {
  $f = gh_file(SW_FILE, 'main');
  if ($f === null) return null;
  $d = $f[0] !== '' ? json_decode($f[0], true) : array();
  return array(is_array($d) ? $d : array(), $f[1]);
}
// One switch in those settings: true or false, or null when the file doesn't name it (the site.config.json fallback).
function sw_value(array $d, array $s) {
  if (!array_key_exists($s['key'], $d)) return null;
  $v = $d[$s['key']];
  return !empty($s['item']) ? (is_array($v) && in_array($s['item'], $v, true)) : $v === true;
}
// The file written back the way it is laid out: "about" first, then one setting a line.
function sw_text(array $d) {
  $f = JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE;
  $lines = array();
  if (isset($d['about'])) $lines[] = '  "about": ' . json_encode($d['about'], $f);
  foreach ($d as $k => $v) if ($k !== 'about') $lines[] = '  ' . json_encode((string) $k, $f) . ': ' . json_encode($v, $f);
  return "{\n" . implode(",\n", $lines) . "\n}\n";
}
function sw_find($id) { global $SWITCHES; foreach ($SWITCHES as $s) if ($s['id'] === $id) return $s; return null; }

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  $sw = sw_find(isset($_POST['id']) ? (string) $_POST['id'] : '');
  $to = isset($_POST['to']) ? (string) $_POST['to'] : '';
  if (!hash_equals($csrf, isset($_POST['t']) ? (string) $_POST['t'] : '')) $msg = 'That form had run out. Try again.';
  elseif (!$admin) $msg = 'Your account can see the switches but not turn them. That needs Switches, which only an owner has for now.';
  elseif (!$sw || !in_array($to, array('on', 'off'), true)) $msg = 'That isn’t a switch on this page.';
  elseif (!$ready) $msg = 'GitHub can’t be reached from here: the key file is missing on the server.';
  elseif (!gh_allowed('switches-write', 20)) $msg = 'That’s a lot of changes in one hour. Wait a little and try again.';
  else {
    $cur = sw_read();
    if ($cur === null) $msg = 'The switches couldn’t be read from GitHub. Try again in a minute.';
    else {
      list($d, $sha) = $cur;
      $want = $to === 'on';
      $was = sw_value($d, $sw);
      if ($was === null) $was = (bool) $sw['live'];
      if ($was === $want) $msg = $sw['name'] . ' was already ' . $to . '.';
      else {
        if (!isset($d['about'])) $d = array('about' => SW_ABOUT) + $d;
        if (!empty($sw['item'])) {
          $list = isset($d[$sw['key']]) && is_array($d[$sw['key']]) ? $d[$sw['key']] : array();
          $list = array_values(array_filter($list, function ($x) use ($sw) { return $x !== $sw['item']; }));
          if ($want) $list[] = $sw['item'];
          $d[$sw['key']] = $list;
        } else $d[$sw['key']] = $want;
        list($ok, $said, $url) = gh_put(SW_FILE, sw_text($d), $sha, 'Switches: ' . $sw['name'] . ' ' . $to . ', from /edit/switches/', 'main');
        if ($ok) edit_did('switch_' . $to, $sw['id'], array('name' => $sw['name']));
        $msg = $ok ? $sw['name'] . ' is turning ' . $to . ' (commit ' . $said . '). The site is publishing again: it changes in about ten minutes, once the build and its tests pass.' : $said;
      }
    }
  }
  header('Location: ./?said=' . rawurlencode($msg), true, 303);
  exit;
}
$said = isset($_GET['said']) && is_string($_GET['said']) ? substr($_GET['said'], 0, 400) : '';
$ask = isset($_GET['ask']) && is_string($_GET['ask']) ? sw_find($_GET['ask']) : null;
$main = $ready ? sw_read() : null;
$history = array();
if ($ready) {
  list($c, $r) = gh('GET', '/repos/' . $REPO . '/commits?path=' . rawurlencode(SW_FILE) . '&sha=main&per_page=8');
  if ($c === 200 && is_array($r)) foreach ($r as $x) if (is_array($x) && isset($x['commit']['message'])) {
    $t = strtotime(isset($x['commit']['committer']['date']) ? (string) $x['commit']['committer']['date'] : '');
    $d = new DateTime('@' . ($t ? $t : time())); $d->setTimezone(new DateTimeZone('America/New_York'));
    $history[] = array('what' => strtok((string) $x['commit']['message'], "\n"), 'when' => $d->format('M j, g:i a'), 'url' => isset($x['html_url']) ? (string) $x['html_url'] : '');
  }
}
// Each switch: what the published site does now ("live"), what main says it should do, and whether it's on its way.
$rows = array();
foreach ($SWITCHES as $s) {
  $next = $main !== null ? sw_value($main[0], $s) : null;
  $rows[] = $s + array('next' => $next === null ? (bool) $s['live'] : $next, 'moving' => $next !== null && $next !== (bool) $s['live']);
}
?>
/*HERO*/
    <h1>Switches</h1>
    <p class="lede">Each feature you can turn on or off, what it does, and what turning it off does. A change publishes the site again, and is live in about ten minutes.</p>
/*BODY*/
<div class="prose stats switches">
<?php if ($said !== '') { ?><div class="panel sw-said" role="status"><p><?php echo se($said); ?></p></div><?php } ?>
<?php if (!$ready) { ?><div class="panel"><p>GitHub can’t be reached from here (the key file isn’t on the server), so switches can’t be turned from this page. What’s shown is what the published site does.</p></div><?php } ?>
<?php if ($ask && $admin) { $to = $ask['live'] ? 'off' : 'on'; foreach ($rows as $r) if ($r['id'] === $ask['id']) $to = $r['next'] ? 'off' : 'on'; ?>
  <section class="panel sw-ask" id="ask">
    <h2>Turn <?php echo se($to); ?> “<?php echo se($ask['name']); ?>”?</h2>
    <p><b><?php echo $to === 'on' ? 'On:' : 'Off:'; ?></b> <?php echo se($to === 'on' ? $ask['on'] : $ask['off']); ?></p>
    <p class="hint">This makes one commit to <code><?php echo se(SW_FILE); ?></code> on main, and the site publishes again: about ten minutes, once the build and its tests pass. To undo it, turn it back here.</p>
    <form method="post" action="./" class="actions">
      <input type="hidden" name="t" value="<?php echo se($csrf); ?>">
      <input type="hidden" name="id" value="<?php echo se($ask['id']); ?>">
      <input type="hidden" name="to" value="<?php echo se($to); ?>">
      <button type="submit" class="btn primary">Yes, turn it <?php echo se($to); ?></button>
      <a class="btn" href="./">Cancel</a>
    </form>
  </section>
<?php } ?>
<?php if (!$admin) { ?><p class="hint">Your account can see the switches but not turn them. That needs Switches, which only an owner has for now.</p><?php } ?>
<?php // Each switch shows its name and whether it's on; the rest (what on and off do, the cost, the button) opens under it. ?>
<?php foreach (array('features' => 'Features', 'trying' => 'Trying out') as $g => $heading) { $in = array_filter($rows, function ($r) use ($g) { return !empty($r['trial']) === ($g === 'trying'); }); ?>
  <h2 class="sw-group" id="<?php echo $g; ?>"><?php echo $heading; ?></h2>
  <p class="hint"><?php echo $g === 'features' ? 'Things there’s a reason to turn off some day. The site makes sense without any of them.' : ($in ? 'New looks. Turn one on when you like it. Once it has been on for two weeks its switch goes, and the new way stays.' : 'Nothing right now. A new look goes here until it has been on for two weeks.'); ?></p>
<?php foreach ($in as $r) { ?>
  <details class="panel sw-row<?php echo $r['next'] ? ' is-on' : ''; ?>" id="sw-<?php echo se($r['id']); ?>" data-switch="<?php echo se($r['id']); ?>" data-live="<?php echo $r['live'] ? 'on' : 'off'; ?>">
    <summary class="sw-top">
      <h3><?php echo se($r['name']); ?></h3>
      <span class="sw-state <?php echo $r['moving'] ? 'moving' : ($r['next'] ? 'on' : 'off'); ?>"><?php echo $r['moving'] ? ($r['next'] ? 'Turning on' : 'Turning off') : ($r['next'] ? 'On' : 'Off'); ?></span>
    </summary>
    <div class="sw-more">
    <p class="hint"><?php echo se($r['part']); ?></p>
    <?php if ($r['moving']) { ?><p class="sw-moving">The site is publishing this change. It’s live once the build and its tests pass, usually within ten minutes. If it still says this after half an hour, the publish stopped: GitHub’s Actions page (Build and publish) says why, and the site stays as it was.</p><?php } ?>
    <p><b>On:</b> <?php echo se($r['on']); ?></p>
    <p><b>Off:</b> <?php echo se($r['off']); ?></p>
    <p class="hint">Cost: <?php echo se($r['cost']); ?></p>
    <?php if ($admin && $ready && !$r['moving']) { ?><p><a class="btn<?php echo $r['next'] ? '' : ' primary'; ?>" href="./?ask=<?php echo rawurlencode($r['id']); ?>#ask"><?php echo $r['next'] ? 'Turn off' : 'Turn on'; ?></a></p><?php } ?>
    </div>
  </details>
<?php } } ?>
<?php if ($history) { ?>
  <details class="panel sw-row sw-recent">
    <summary class="sw-top"><h2>Recent changes</h2></summary>
    <div class="sw-more">
    <ul class="sw-history">
    <?php foreach ($history as $h) { ?><li><b><?php echo se($h['when']); ?></b> <?php echo $h['url'] !== '' ? '<a href="' . se($h['url']) . '">' . se($h['what']) . '</a>' : se($h['what']); ?></li><?php } ?>
    </ul>
    </div>
  </details>
<?php } ?>
  <p class="hint">Prices, payment links, premium, the mail settings and who is an admin stay in <code>site.config.json</code>, changed by a pull request, so a signed-in browser can’t change them.</p>
</div>
