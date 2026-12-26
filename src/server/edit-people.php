<?php
// People (/edit/people/, step A1 of the master plan): everyone on the team and what each person can do, for owners.
// Owners are the addresses on "admins" in site.config.json: listed first, with no buttons, because only a pull request
// changes them. Everyone else is a row in the editors table with a preset and a list of permissions (build.mjs,
// TEAM_PERMS and TEAM_PRESETS; until step A5 only Wording, Emails, Numbers, Listings and Decide can be given). An owner
// adds a person by the address they sign in to the site with, a name and a preset, then can tick or untick any
// permission, or remove them; a person who is removed loses every page on their next request. Adding someone emails
// them, and every add, change and removal emails each owner, by the site's own mailer; both emails are editable on
// /edit/emails/. Each is a line on Who did what too (step A4). Twenty changes an hour at most. No one's name or
// address is in the repository: they are typed here and kept in the accounts database.
// Generated into edit/people/index.php by build.mjs, which fills in the marked lines (the mailer, the config with the
// permissions and presets, the sign-in check, the GitHub helpers, which hold the hourly limit) and lays out the page
// from the parts after /*HERO*/ and /*BODY*/; edit this file, not the copy in dist/.
/*MAILER*/
/*CONFIG*/
/*AUTH*/
/*ACTIONS*/
/*GH*/
edit_open(null);   // owners only: anyone else on the team goes to the admin home
$db = edit_db(true);
$csrf = hash_hmac('sha256', 'people-form', edit_key());
$said = isset($_GET['said']) && is_string($_GET['said']) ? substr($_GET['said'], 0, 400) : '';
function pe($v) { return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8'); }
function pday($t) { $d = new DateTime('@' . (int) $t); $d->setTimezone(new DateTimeZone('America/New_York')); return $d->format('M j, Y'); }
function pclean($v, $max) {
  if (!is_string($v)) return '';
  $v = trim(preg_replace('/\s+/u', ' ', strip_tags(str_replace(chr(0), '', $v))) ?? '');
  return function_exists('mb_substr') ? mb_substr($v, 0, $max, 'UTF-8') : substr($v, 0, $max);
}
// A list of permission words as People keeps it: only those that can be given, in the table's order, and Listings
// left out when Decide is there (Decide includes it).
function people_norm(array $can) {
  global $EDIT_TEAM;
  $out = array_values(array_intersect($EDIT_TEAM['offered'], $can));
  if (in_array('decide', $out, true)) $out = array_values(array_diff($out, array('listings')));
  return $out;
}
// The preset a list of permissions is, or 'custom'.
function people_preset_of(array $can) {
  global $EDIT_TEAM;
  $can = people_norm($can);
  foreach ($EDIT_TEAM['presets'] as $k => $p) if (people_norm($p['can']) === $can) return $k;
  return 'custom';
}
function people_preset_name($k) { global $PRESETS; return isset($PRESETS[$k]) ? $PRESETS[$k]['name'] : 'Custom'; }
// The names of the pages a list of permissions opens, from the same table the pages check.
function people_pages(array $can) {
  global $EDIT_TEAM;
  if (in_array('decide', $can, true)) $can[] = 'listings';
  $out = array();
  foreach ($EDIT_TEAM['pages'] as $p) if ($p[2] !== null && (!$p[2] || array_intersect($p[2], $can))) $out[] = $p[1];
  return $out;
}
// Everyone on the team, oldest first, with when each was last on the site (a signed-in visit to any page).
function people_rows($db) {
  $rows = array();
  if ($db === null) return $rows;
  try {
    foreach ($db->query('SELECT * FROM editors ORDER BY added, email')->fetchAll(PDO::FETCH_ASSOC) as $r) { $r['can_list'] = edit_row_can($r); $r['seen'] = people_seen($db, $r['email']); $rows[] = $r; }
  } catch (Exception $e) { /* no table yet */ }
  return $rows;
}
function people_seen($db, $email) {
  try { $st = $db->prepare('SELECT MAX(s.seen) FROM sessions s JOIN users u ON u.id = s.user_id WHERE u.email = ?'); $st->execute(array($email)); return (int) $st->fetchColumn(); } catch (Exception $e) { return 0; }
}
function people_find($db, $email) {
  $st = $db->prepare('SELECT * FROM editors WHERE email = ?'); $st->execute(array($email));
  $r = $st->fetch(PDO::FETCH_ASSOC);
  return $r ?: null;
}
// Who is making the change, for the emails: the owner's first name on their account, or their address.
function people_by() { $a = edit_account(); return $a !== null && $a['name'] !== '' ? $a['name'] : edit_admin(); }

// ----- the emails, by the site's own mailer (Postmark, then the host's mail), in plain text -----
// {words} filled in, and a sentence taken off at /edit/emails/ ('') left out.
function people_t($s, $v) { if ($s === '') return ''; $m = array(); foreach ($v as $k => $x) $m['{' . $k . '}'] = (string) $x; return strtr($s, $m); }
// $id: which email it is (step A2), counted for the day like the API's emails (sent_count(), from build.mjs).
function people_send($to, $subject, array $paras, $id) {
  global $SITE, $TO;
  $text = implode("\n\n", array_values(array_filter($paras, function ($x) { return trim($x) !== ''; }))) . "\n\n" . $SITE;
  $pm = pas_postmark($SITE, $TO, $to, $subject, $text, '', $TO);
  if ($pm >= 0) { sent_count($id, $pm === 1); return; }
  $ok = @mail($to, '=?UTF-8?B?' . base64_encode($subject) . '?=', chunk_split(base64_encode($text)), implode("\r\n", array('From: ' . $SITE . ' <' . $TO . '>', 'Reply-To: ' . $TO, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64')));
  sent_count($id, $ok);
}
function people_mail_added($to, array $v) {
  /*EMAIL You’re on the team (to someone an owner adds on People)*/
  $subject = people_t(__T("You’re on the team at {site}"), $v);
  people_send($to, $subject, array(
    people_t(__T("Hi {name},"), $v),
    people_t(__T("{by} added you to the team that looks after {site}."), $v),
    people_t(__T("Sign in to the site with this address, {email}, and an Admin menu appears with the pages you can open: {pages}."), $v),
    people_t(__T("Everything starts from the admin home:"), $v) . "\n" . $v['home'],
    people_t(__T("If you weren’t expecting this, reply and tell us."), $v),
  ), __EMAIL_ID__);
}
function people_mail_owners($what, array $v) {
  global $EDIT_ADMINS;
  /*EMAIL Someone added to the team, changed or removed (to each owner, from People)*/
  if ($what === 'added') { $subject = people_t(__T("{name} was added to the team"), $v); $line = people_t(__T("{by} added {name} ({email}) to the team as {preset}. They can open: {pages}."), $v); }
  elseif ($what === 'changed') { $subject = people_t(__T("What {name} can do on the team changed"), $v); $line = people_t(__T("{by} changed what {name} ({email}) can do. They’re now {preset}, and can open: {pages}."), $v); }
  else { $subject = people_t(__T("{name} was taken off the team"), $v); $line = people_t(__T("{by} took {name} ({email}) off the team. Every admin page closed to them at once."), $v); }
  $more = people_t(__T("Everyone on the team, and what each can do, is on People:"), $v) . "\n" . $v['people'];
  foreach ($EDIT_ADMINS as $owner) people_send($owner, '[' . $v['site'] . '] ' . $subject, array($line, $more), __EMAIL_ID__);
}

// ----- the buttons -----
// Twenty changes an hour (adds, changes and removals together), counted in a file next to the public folder.
const PEOPLE_BUSY = 'That’s twenty changes in one hour, which is the most People makes. Wait a little and try again.';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  $ok = isset($_POST['csrf']) && is_string($_POST['csrf']) && hash_equals($csrf, $_POST['csrf']);
  $do = isset($_POST['do']) && is_string($_POST['do']) ? $_POST['do'] : '';
  $email = strtolower(pclean(isset($_POST['email']) ? $_POST['email'] : '', 120));
  $msg = 'That didn’t go through. Try again.';
  $v = array('site' => $SITE, 'by' => people_by(), 'email' => $email, 'home' => $SITE_URL . '/edit/home/', 'people' => $SITE_URL . '/edit/people/');
  if (!$ok) $msg = 'That form had run out. Try again.';
  elseif ($db === null) $msg = 'People needs the accounts database, which isn’t set up here.';
  elseif (!in_array($do, array('add', 'preset', 'ticks', 'remove'), true)) $msg = 'That isn’t something this page does.';
  elseif (!filter_var($email, FILTER_VALIDATE_EMAIL)) $msg = 'That doesn’t look like an email address.';
  elseif (in_array($email, $EDIT_ADMINS, true)) $msg = 'That address is an owner. Owners are changed in site.config.json, by a pull request.';
  elseif ($do === 'add') {
    $name = pclean(isset($_POST['name']) ? $_POST['name'] : '', 40);
    $preset = isset($_POST['preset']) && is_string($_POST['preset']) ? $_POST['preset'] : '';
    $count = (int) $db->query('SELECT COUNT(*) FROM editors')->fetchColumn();
    if ($name === '') $msg = 'Give them a name, the one the team knows them by.';
    elseif (!isset($EDIT_TEAM['presets'][$preset])) $msg = 'Pick a preset. You can tick or untick anything after.';
    elseif (people_find($db, $email) !== null) $msg = $email . ' is on the team already. Change what they can do below.';
    elseif ($count >= (int) $EDIT_TEAM['limit']) $msg = 'The team has ' . (int) $EDIT_TEAM['limit'] . ' people, which is as many as it can have. Take someone off first.';
    elseif (!gh_allowed('people-write', 20)) $msg = PEOPLE_BUSY;
    else {
      $can = people_norm($EDIT_TEAM['presets'][$preset]['can']);
      $db->prepare('INSERT INTO editors (email, name, added, added_by, can, preset) VALUES (?, ?, ?, ?, ?, ?)')->execute(array($email, $name, time(), edit_admin(), implode(',', $can), $preset));
      $v += array('name' => $name, 'preset' => people_preset_name($preset), 'pages' => implode(', ', people_pages($can)));
      people_mail_added($email, $v);
      people_mail_owners('added', $v);
      edit_did('person_add', $email, array('name' => $name, 'thing' => people_preset_name($preset)));
      $msg = $name . ' is on the team as ' . people_preset_name($preset) . ', and has been emailed. They see their pages the next time they sign in to the site with ' . $email . '.';
    }
  } else {
    $row = people_find($db, $email);
    if ($row === null) $msg = 'That address isn’t on the team.';
    elseif ($do === 'remove' && !gh_allowed('people-write', 20)) $msg = PEOPLE_BUSY;
    elseif ($do === 'remove') {
      $db->prepare('DELETE FROM editors WHERE email = ?')->execute(array($email));
      $v += array('name' => $row['name']);
      people_mail_owners('removed', $v);
      edit_did('person_remove', $email, array('name' => $row['name']));
      $msg = $row['name'] . ' is off the team. Every admin page closed to them at once.';
    } else {
      if ($do === 'preset') {
        $preset = isset($_POST['preset']) && is_string($_POST['preset']) ? $_POST['preset'] : '';
        $can = isset($EDIT_TEAM['presets'][$preset]) ? people_norm($EDIT_TEAM['presets'][$preset]['can']) : null;
      } else {
        $ticks = isset($_POST['can']) && is_array($_POST['can']) ? array_filter($_POST['can'], 'is_string') : array();
        $bad = array_diff($ticks, $EDIT_TEAM['offered']);
        $can = $bad ? null : people_norm($ticks);
      }
      if ($can === null) $msg = $do === 'preset' ? 'Pick a preset from the list.' : 'Only the permissions listed can be given yet.';
      elseif (!$can) $msg = 'Tick at least one, or take them off the team.';
      elseif ($can === people_norm(edit_row_can($row))) $msg = 'Nothing changed: ' . $row['name'] . ' could already do exactly that.';
      elseif (!gh_allowed('people-write', 20)) $msg = PEOPLE_BUSY;
      else {
        $preset = people_preset_of($can);
        $db->prepare('UPDATE editors SET can = ?, preset = ? WHERE email = ?')->execute(array(implode(',', $can), $preset, $email));
        $v += array('name' => $row['name'], 'preset' => people_preset_name($preset), 'pages' => implode(', ', people_pages($can)));
        people_mail_owners('changed', $v);
        edit_did('person_change', $email, array('name' => $row['name'], 'thing' => people_preset_name($preset) . ($preset === 'custom' ? ' (' . implode(', ', $can) . ')' : '')));
        $msg = $row['name'] . ' is now ' . people_preset_name($preset) . '. It takes effect on their next page.';
      }
    }
  }
  header('Location: ./?said=' . rawurlencode($msg), true, 303);
  exit;
}

$rows = people_rows($db);
$owners = array();
foreach ($EDIT_ADMINS as $o) $owners[] = array('email' => $o, 'seen' => $db !== null ? people_seen($db, $o) : 0);
$offered = array(); foreach ($PERMS as $p) if (in_array($p['id'], $EDIT_TEAM['offered'], true)) $offered[] = $p;
$later = array(); $ownersOnly = array();
foreach ($PERMS as $p) if (!in_array($p['id'], $EDIT_TEAM['offered'], true)) { if (!empty($p['owners'])) $ownersOnly[] = $p; else $later[] = $p['name']; }   // step W1: Publish code is an owner's alone
?>
/*HERO*/
    <h1>People</h1>
    <p class="lede">Everyone who can open the admin pages, and what each person can do. Add someone by the address they sign in to the site with.</p>
/*BODY*/
<div class="prose stats people" data-people-page>
<?php if ($said !== '') { ?><div class="panel sw-said" role="status"><p><?php echo pe($said); ?></p></div><?php } ?>
  <section class="panel">
    <h2>Owners</h2>
    <p class="hint">Owners can do everything. Owners are changed in <code>site.config.json</code>, by a pull request, so a signed-in browser can never make one.</p>
    <ul class="people-list people-owners"><?php foreach ($owners as $o) { ?><li class="pp-person">
      <div class="pp-head"><b class="pp-name pp-mail"><?php echo pe($o['email']); ?></b> <span class="pp-chip pp-owner">Owner</span></div>
      <p class="hint pp-meta"><?php echo $o['seen'] ? 'Last on the site ' . pe(pday($o['seen'])) : 'Not signed in yet'; ?></p>
    </li><?php } ?></ul>
  </section>

  <section class="panel">
    <h2>The team (<?php echo count($rows); ?> of <?php echo (int) $EDIT_TEAM['limit']; ?>)</h2>
    <?php if (!$rows) { ?><p class="hint">Nobody yet besides the owners. Add someone below.</p><?php } else { ?>
    <ul class="people-list">
    <?php foreach ($rows as $r) { $pre = people_preset_of($r['can_list']); $id = substr(hash('sha256', $r['email']), 0, 10); ?>
    <li class="pp-person people-row" id="p-<?php echo pe($id); ?>" data-person="<?php echo pe($r['email']); ?>" data-preset="<?php echo pe($pre); ?>">
      <div class="pp-head"><h3 class="pp-name"><?php echo pe($r['name']); ?></h3> <span class="pp-chip"><?php echo pe(people_preset_name($pre)); ?></span></div>
      <p class="hint pp-meta"><span class="pp-mail"><?php echo pe($r['email']); ?></span> · added <?php echo pe(pday($r['added'])); ?><?php if ((string) $r['added_by'] !== '') { ?> by <span class="pp-mail"><?php echo pe($r['added_by']); ?></span><?php } ?> · <?php echo $r['seen'] ? 'last on the site ' . pe(pday($r['seen'])) : 'not signed in yet'; ?></p>
      <p class="pp-opens"><span class="pp-k">Opens</span> <?php foreach (people_pages($r['can_list']) as $pg) { ?><span class="pp-page"><?php echo pe($pg); ?></span> <?php } ?></p>
      <details class="people-change"><summary>Change what <?php echo pe($r['name']); ?> can do, or take them off</summary>
      <div class="pp-edit">
        <form method="post" action="./" class="people-ticks">
          <input type="hidden" name="csrf" value="<?php echo pe($csrf); ?>"><input type="hidden" name="email" value="<?php echo pe($r['email']); ?>">
          <fieldset><legend>What they can do <span class="hint">(each is explained at the foot of the page)</span></legend>
          <?php foreach ($offered as $p) { $has = in_array($p['id'], $r['can_list'], true) || ($p['id'] === 'listings' && in_array('decide', $r['can_list'], true)); ?><label class="people-tick"><input type="checkbox" name="can[]" value="<?php echo pe($p['id']); ?>"<?php echo $has ? ' checked' : ''; ?>> <?php echo pe($p['name']); ?></label>
          <?php } ?></fieldset>
          <div class="actions"><button class="btn primary" type="submit" name="do" value="ticks">Save the ticks</button></div>
        </form>
        <form method="post" action="./" class="people-preset">
          <input type="hidden" name="csrf" value="<?php echo pe($csrf); ?>"><input type="hidden" name="email" value="<?php echo pe($r['email']); ?>">
          <label for="pp-pre-<?php echo pe($id); ?>">Or make them</label>
          <div class="pp-inline"><select id="pp-pre-<?php echo pe($id); ?>" name="preset"><?php foreach ($PRESETS as $k => $p) { ?><option value="<?php echo pe($k); ?>"<?php echo $k === $pre ? ' selected' : ''; ?>><?php echo pe($p['name']); ?></option><?php } ?></select>
          <button class="btn" type="submit" name="do" value="preset">Use this preset</button></div>
        </form>
        <form method="post" action="./" class="actions people-remove">
          <input type="hidden" name="csrf" value="<?php echo pe($csrf); ?>"><input type="hidden" name="email" value="<?php echo pe($r['email']); ?>">
          <button class="btn pp-danger" type="submit" name="do" value="remove">Take <?php echo pe($r['name']); ?> off the team</button>
        </form>
      </div>
      </details>
    </li>
    <?php } ?>
    </ul>
    <?php } ?>
  </section>

  <section class="panel" id="add">
    <h2>Add a person</h2>
    <?php if (count($rows) >= (int) $EDIT_TEAM['limit']) { ?><p>The team has <?php echo (int) $EDIT_TEAM['limit']; ?> people, which is as many as it can have. Take someone off first.</p><?php } else { ?>
    <p class="hint">Use the address they sign in to the site with (a code by email, or Google). They don’t need an account yet: the pages open once they make one with this address. They get one email saying they were added, by whom, and which pages they can open, and each owner gets one too.</p>
    <form method="post" action="./" class="people-add">
      <input type="hidden" name="csrf" value="<?php echo pe($csrf); ?>">
      <div class="pp-field"><label for="people-email">Their address</label><input id="people-email" type="email" name="email" required maxlength="120" autocomplete="off"></div>
      <div class="pp-field"><label for="people-name">Their name</label><input id="people-name" type="text" name="name" required maxlength="40" autocomplete="off"></div>
      <div class="pp-field pp-wide"><label for="people-preset">To start with</label><select id="people-preset" name="preset" required><option value="">Pick a preset</option><?php foreach ($PRESETS as $k => $p) { ?><option value="<?php echo pe($k); ?>"><?php echo pe($p['name'] . ': ' . $p['for']); ?></option><?php } ?></select></div>
      <div class="actions pp-wide"><button class="btn primary" type="submit" name="do" value="add">Add them</button></div>
      <p class="hint pp-wide">You can tick or untick anything once they’re on the list.</p>
    </form>
    <?php } ?>
  </section>

  <section class="panel">
    <h2>What each permission lets someone do</h2>
    <dl class="people-perms"><?php foreach ($offered as $p) { ?><dt><?php echo pe($p['name']); ?></dt><dd><?php echo pe($p['about']); ?></dd><?php } ?></dl>
    <p class="hint">The presets: <?php $i = 0; foreach ($PRESETS as $p) { echo ($i++ ? '; ' : '') . pe($p['name'] . ' (' . $p['for'] . ')'); } ?>.</p>
    <?php if ($later) { ?><p class="hint"><?php echo pe(implode(', ', $later)); ?> come with a second step at sign-in. Until then only owners have them.</p><?php } ?>
    <?php foreach ($ownersOnly as $p) { ?><p class="hint"><b><?php echo pe($p['name']); ?></b>: <?php echo pe($p['about']); ?></p><?php } ?>
    <p class="hint">A person taken off the team loses every admin page on their next click. Nobody’s name or address goes into the site’s public code: they stay in the accounts database on the server.</p>
  </section>
</div>
