// ----- School closings and surprise early dismissals (step P8 of the master plan; docs/closures.md) -----
// The District announces a closing, a late opening or an early dismissal as a news post on its own website, by 9 pm
// the night before or 4:45 am the same day (its Inclement Weather and Emergency Protocol), and often in the afternoon.
// The watch reads the newest posts through the District's own WordPress feed (wp-json/wp/v2/posts, by last change,
// since the District reuses and retitles old posts), and only a post's title decides what it says. A post becomes an
// event only when the same reading (kind, day, schools, words) is there on two reads at least confirmMinutes apart.
// Pasted by build.mjs into the API (at its CLOSURES marker) and the School closings page (/edit/closures/), so both
// read the District the same way. Plain PHP 8, no globals and no database here: the caller passes what it knows.
//
// $conf, from build.mjs ("closures" in the API's settings): source (the feed's address), page (the District's own
// protocol page), windows (when the watch reads), confirm (minutes between the two reads), schools (each school page:
// id, short name, the names a list may use for it, and 1 when it goes by the District's calendar), off (the District's
// weekdays off, when nothing is announced), watch and families (the two switches).

// The kinds of event, and the family each belongs to: a closed building and an online-only day are the same to a
// parent who needs care, so a post that changes one to the other is the same event reworded.
const CL_KINDS = array('closed', 'remote', 'delay', 'early');
function cl_family(string $kind): string { return $kind === 'closed' || $kind === 'remote' ? 'off' : $kind; }
// Whether programs are asked "Are you open?": not for a late opening, which leaves the afternoon as it was.
function cl_rolls(string $kind): bool { return $kind === 'closed' || $kind === 'remote' || $kind === 'early'; }
// A program's standing answers, in plain words (closurePolicy and earlyPolicy in data/programs.json, or what its
// manager set on /managers/).
function cl_policy_words(): array {
  return array('closed' => 'Closed when schools close', 'allday' => 'Open all day when schools close', 'normal' => 'Open normal after-school hours when schools close', 'varies' => 'Decides each time schools close');
}
function cl_early_words(): array {
  return array('early' => 'Picks up at the early time on early-dismissal days', 'usual' => 'Opens at the usual time on early-dismissal days', 'ask' => 'Ask it about early-dismissal days');
}
// The roll call's three answers, by the kind of event.
function cl_answers(string $kind): array {
  return $kind === 'early' ? array('early' => 'Picking up at the early time', 'usual' => 'Open at the usual time', 'closed' => 'Closed')
    : array('allday' => 'Open all day', 'normal' => 'Open normal hours', 'closed' => 'Closed');
}

// ----- reading a post -----
// Text from a bit of HTML: tags out, entities decoded, spaces closed up.
function cl_text(string $html): string {
  $t = preg_replace('~<(script|style)\b[^>]*>.*?</\1>~is', ' ', $html);
  $t = preg_replace('~<br\s*/?>|</(p|li|h[1-6]|div)>~i', "\n", (string) $t);
  $t = html_entity_decode(strip_tags((string) $t), ENT_QUOTES | ENT_HTML5, 'UTF-8');
  $t = str_replace(array("\u{2018}", "\u{2019}", "\u{201C}", "\u{201D}", "\u{2013}", "\u{2014}", "\u{00A0}"), array("'", "'", '"', '"', '-', '-', ' '), $t);
  return trim(preg_replace('/[ \t]+/', ' ', preg_replace('/\s*\n\s*/', "\n", $t)));
}
// What a title announces, or '' for anything else. The patterns are narrow on purpose: a false alarm reaches every
// parent who asked, so a post the watch isn't sure of is left for a person (docs/closures.md, "What the watch reads").
function cl_kind(string $title): string {
  $t = strtolower($title);
  if (preg_match('/\bearly dismissal|\bdismiss(ed|ing|es)?\s+(\w+\s+){0,3}early\b|\b(two|three|2|3)[- ]hours? early\b/', $t)) return 'early';
  if (preg_match('/\b(two|three|2|3)[- ]hours?\s+(late\s+)?(delay|delayed)|\bdelayed\s+(opening|start)|\bopen(ing|s)?\s+(two|three|2|3)\s+hours\s+late\b/', $t)) return 'delay';
  if (preg_match('/\b(operate|operating|learning|classes|instruction)\b.{0,20}\b(virtual(ly)?|remote(ly)?|online)\b|\b(virtual|remote)\s+(learning|instruction|day)\b|\b100\s*(%|percent)\s+virtual\b|\bshift(s|ing)?\s+to\s+(virtual|remote)\b/', $t)) return 'remote';
  if (preg_match('/\b(schools?|buildings?|district|offices?|sdp)\b.{0,40}\bclos(ed|e|es|ing|ure|ures)\b|\bclos(ed|ing|ure|ures)\b.{0,40}\b(schools?|buildings?)\b/', $t)) return 'closed';
  return '';
}
// A title that also says schools are back to normal, opening as usual, or that a change is called off: never an
// event on its own. (Offices staying open doesn't count: "Schools Closed; Offices Open" is a closing.)
function cl_negated(string $title): bool {
  return (bool) preg_match('/\b(normal|regular)\s+(schedule|operations?|hours|dismissal)\b|\breturn(s|ing)?\s+to\b|\bresum(e|es|ing)\b|\bre-?open(s|ing)?\b|\bschools?\s+(will\s+)?(be\s+|remain\s+|stay\s+)?open\b|\bopen(s)?\s+(as\s+usual|on\s+time)\b|\bno\s+(closures?|delays?|early\s+dismissals?)\b|\b(cancel(l?ed|s)?|call(ed)?\s+off|lift(ed)?)\s+(the\s+)?(early\s+dismissal|delay|closures?)/i', $title);
}
function cl_iso_add(string $iso, int $n): string { return gmdate('Y-m-d', strtotime($iso . ' 12:00:00 UTC') + $n * 86400); }
function cl_weekday(string $iso): int { return (int) gmdate('w', strtotime($iso . ' 12:00:00 UTC')); }
function cl_day_ny(int $ts): string { return (new DateTime('@' . $ts))->setTimezone(new DateTimeZone('America/New_York'))->format('Y-m-d'); }
// The day a bit of text names, worked out from the day the post was last changed in Philadelphia ($ref): a month and a
// day ("Tuesday, February 24", "September 3"), or "today" or "tomorrow". array(day, '') or array('', why).
function cl_date_in(string $text, string $ref): array {
  $t = strtolower($text);
  $months = array('jan' => 1, 'feb' => 2, 'mar' => 3, 'apr' => 4, 'may' => 5, 'jun' => 6, 'jul' => 7, 'aug' => 8, 'sep' => 9, 'oct' => 10, 'nov' => 11, 'dec' => 12);
  $days = array('sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday');
  if (preg_match('/(?:\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday),?\s+)?\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec)\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s+(20\d\d))?/', $t, $m)) {
    $mon = $months[substr($m[2], 0, 3)]; $d = (int) $m[3];
    $best = '';
    foreach (isset($m[4]) && $m[4] !== '' ? array((int) $m[4]) : array((int) substr($ref, 0, 4) - 1, (int) substr($ref, 0, 4), (int) substr($ref, 0, 4) + 1) as $y) {
      if (!checkdate($mon, $d, $y)) continue;
      $iso = sprintf('%04d-%02d-%02d', $y, $mon, $d);
      if ($iso >= cl_iso_add($ref, -3) && $iso <= cl_iso_add($ref, 10)) $best = $iso;
    }
    if ($best === '') return array('', 'it names ' . trim($m[0]) . ', which isn’t a day near when it was posted');
    if ($m[1] !== '' && $days[cl_weekday($best)] !== $m[1]) return array('', 'it says ' . trim($m[0]) . ', but that date is a ' . ucfirst($days[cl_weekday($best)]));
    return array($best, '');
  }
  if (preg_match('/\btomorrow\b/', $t)) return array(cl_iso_add($ref, 1), '');
  if (preg_match('/\btoday\b|\bthis (morning|afternoon)\b/', $t)) return array($ref, '');
  return array('', '');
}
// A weekday on its own ("Schools Closed Wednesday"): the first such day from the day the post last changed.
function cl_weekday_in(string $text, string $ref): string {
  if (!preg_match('/\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i', $text, $m)) return '';
  $want = array_search(strtolower($m[1]), array('sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'), true);
  for ($i = 0; $i < 7; $i++) if (cl_weekday(cl_iso_add($ref, $i)) === $want) return cl_iso_add($ref, $i);
  return '';
}
// The day a post is about: its title first (a date, then today or tomorrow, then a weekday), else the start of its
// page. A weekday in the title that the page's first date doesn't agree with is left for a person.
function cl_date_of(string $title, string $body, string $ref): array {
  list($d, $why) = cl_date_in($title, $ref);
  if ($d !== '' || $why !== '') return array($d, $why);
  list($b, $bwhy) = cl_date_in(mb_substr($body, 0, 700, 'UTF-8'), $ref);
  $w = cl_weekday_in($title, $ref);
  if ($w !== '') return $b !== '' && $b !== $w ? array('', 'its title and its page name different days') : array($w, '');
  return $b !== '' || $bwhy !== '' ? array($b, $bwhy) : array('', 'it doesn’t say which day');
}

// ----- which schools -----
// A school's name as a set of words, for comparing a list on the District's page with the site's own names: lower
// case, no punctuation, no grades in brackets, and without the words every school name has. "Nebinger, George W." and
// "George W. Nebinger School" are the same; "Girard Academic Music Program" is not "Stephen Girard School".
function cl_norm(string $s): string {
  $s = strtolower(html_entity_decode($s, ENT_QUOTES | ENT_HTML5, 'UTF-8'));
  $s = preg_replace('/\([^)]*\)/', ' ', $s);
  $s = str_replace(array('&', "\u{2019}", "'", '.'), array(' and ', '', '', ' '), (string) $s);
  $s = preg_replace('/[^a-z0-9]+/', ' ', (string) $s);
  $skip = array('school' => 1, 'schools' => 1, 'elementary' => 1, 'middle' => 1, 'the' => 1, 'es' => 1, 'ms' => 1, 'k' => 1, 'pk' => 1, 'k8' => 1, 'pk8' => 1, 'of' => 1);
  $w = array();
  foreach (preg_split('/\s+/', trim((string) $s)) as $x) if ($x !== '' && !isset($skip[$x]) && !preg_match('/^\d+$/', $x)) $w[] = $x;
  sort($w);
  return implode(' ', array_unique($w));
}
// The site's schools by each name a list may use for them: normalized name => school ids (more than one is ambiguous).
function cl_name_index(array $schools): array {
  $by = array();
  foreach ($schools as $s) {
    if (!is_array($s) || !isset($s[0], $s[2]) || !is_array($s[2])) continue;
    foreach ($s[2] as $n) { $k = cl_norm((string) $n); if ($k === '') continue; if (!isset($by[$k])) $by[$k] = array(); if (!in_array($s[0], $by[$k], true)) $by[$k][] = (string) $s[0]; }
  }
  return $by;
}
// Which schools a post is about: array('all' => true) for every school that goes by the District's calendar;
// array('ids' => [...], 'named' => n) for the ones a list on the page names that are on the site; or a 'why' when the
// post can't be placed. A school's own name in the title ("… School to Dismiss Early") counts as a list of one.
function cl_scope(string $title, string $html, array $schools): array {
  $by = cl_name_index($schools);
  $items = array(); $schoolish = 0;
  if (preg_match_all('~<li\b[^>]*>(.*?)</li>~is', $html, $m)) foreach ($m[1] as $li) {
    $x = cl_text($li);
    if (mb_strlen($x, 'UTF-8') < 3 || mb_strlen($x, 'UTF-8') > 90) continue;
    $items[] = $x;
  }
  $ids = array();
  foreach ($items as $x) {
    $k = cl_norm($x);
    $hit = isset($by[$k]) ? $by[$k] : array();
    if (count($hit) === 1) { if (!in_array($hit[0], $ids, true)) $ids[] = $hit[0]; $schoolish++; }
    elseif (preg_match('/\b(school|academy|elementary|middle|high|charter|ecc|center)\b/i', $x)) $schoolish++;
  }
  $allRe = '/\ball\s+(?:of\s+the\s+)?(?:(?:school\s+district\s+of\s+philadelphia|sdp|district|philadelphia|public)\s+)*(?:schools|school\s+buildings|buildings)\b(?!\s+(?:listed|below|without|that|which|on\s+the|named|in\s+the|on\s+this))|\bdistrict-?wide\b|\ball\s+schools\s+and\s+offices\b/i';
  $allTitle = (bool) preg_match($allRe, $title);
  $allBody = (bool) preg_match($allRe, mb_substr(cl_text($html), 0, 2500, 'UTF-8'));
  if ($ids && $allTitle) return array('why' => 'its title says every school, and its page lists some schools');
  if ($ids) return array('ids' => $ids, 'named' => max($schoolish, count($ids)));
  if ($allTitle || $allBody) return array('all' => true);
  if ($schoolish > 0) return array('ids' => array(), 'named' => $schoolish);
  // One school named in the title, with "School" after its name, or its full name.
  $one = array();
  foreach ($schools as $s) {
    if (!is_array($s) || empty($s[3]) || !isset($s[2]) || !is_array($s[2])) continue;
    foreach ($s[2] as $n) {
      $n = trim((string) $n); if ($n === '') continue;
      $re = '/\b' . preg_quote($n, '/') . (preg_match('/\bschool\b/i', $n) ? '' : '\s+(?:elementary\s+|middle\s+)?school') . '\b/i';
      if (preg_match($re, $title)) { $one[(string) $s[0]] = true; break; }
    }
  }
  if (count($one) === 1) return array('ids' => array_keys($one), 'named' => 1);
  return array('why' => count($one) > 1 ? 'its title could be about more than one school' : 'it doesn’t say which schools');
}

// ----- reading the District's site -----
// One GET from the host: array(status, body). Under the tests' server, an address is stood in by a file under links/
// in the stand-in GitHub (as for a sign-up link), so no test reaches the District's site.
function cl_fetch(string $url): array {
  if (!function_exists('curl_init')) return array(0, '');
  $p = parse_url($url);
  if (!is_array($p) || (isset($p['scheme']) ? $p['scheme'] : '') !== 'https' || !isset($p['host'])) return array(0, '');
  $test = PHP_SAPI === 'cli-server' && getenv('PAS_TEST_GITHUB');   // the local test server only
  $get = $test ? rtrim((string) getenv('PAS_TEST_GITHUB'), '/') . '/repos/links/links/contents/links/' . strtolower((string) $p['host']) . (isset($p['path']) ? (string) $p['path'] : '/') : $url;
  $c = curl_init($get);
  curl_setopt_array($c, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 3, CURLOPT_TIMEOUT => 12, CURLOPT_CONNECTTIMEOUT => 6,
    CURLOPT_USERAGENT => 'Mozilla/5.0 (compatible; PhillyAfterSchool closings watch; +https://phillyafterschool.org/closures/)', CURLOPT_HTTPHEADER => array('Accept: application/json')));
  $body = curl_exec($c);
  $code = (int) curl_getinfo($c, CURLINFO_RESPONSE_CODE);
  curl_close($c);
  if (!is_string($body)) return array($code ?: 0, '');
  if ($test && $code === 200) { $j = json_decode($body, true); $body = is_array($j) && isset($j['content']) ? (string) base64_decode((string) $j['content']) : ''; }
  return array($code, $body);
}
// Whether the watch reads now: within one of the windows (months, and times in Philadelphia).
function cl_in_window(array $windows, int $now): bool {
  $ny = (new DateTime('@' . $now))->setTimezone(new DateTimeZone('America/New_York'));
  $mon = (int) $ny->format('n'); $hm = $ny->format('H:i');
  foreach ($windows as $w) {
    if (!is_array($w) || !isset($w['months'], $w['times']) || !in_array($mon, $w['months'], true)) continue;
    foreach ($w['times'] as $t) if (is_array($t) && count($t) === 2 && $hm >= $t[0] && $hm < $t[1]) return true;
  }
  return false;
}
// One read of the District's newest posts. Returns state ('ok'; 'down' when the site didn't answer; 'blind' when it
// answered with something not in the shape the watch reads), why, and the posts by what became of them: hits (a
// reading that can become an event), unplaced (looks like a closing, but the day or the schools can't be told, or the
// title is mixed), other (past, too far ahead, a day off, or about no school on the site), and titles (every post
// read, by id, for spotting a post that changed under a live event).
function cl_read(array $conf, int $now): array {
  $out = array('state' => 'ok', 'why' => '', 'looked' => 0, 'hits' => array(), 'unplaced' => array(), 'other' => array(), 'titles' => array());
  $src = isset($conf['source']) ? (string) $conf['source'] : '';
  $host = (string) parse_url($src, PHP_URL_HOST);
  if ($src === '' || $host === '') return array('state' => 'blind', 'why' => 'no address to read') + $out;
  list($code, $body) = cl_fetch($src . '?orderby=modified&order=desc&per_page=10&_fields=id,modified_gmt,link,title');
  if ($code !== 200) return array('state' => 'down', 'why' => $code ? 'the District’s site answered ' . $code : 'the District’s site didn’t answer') + $out;
  $list = json_decode($body, true);
  if (!is_array($list) || !$list || array_keys($list) !== range(0, count($list) - 1)) return array('state' => 'blind', 'why' => 'it didn’t send a list of posts') + $out;
  foreach ($list as $p) if (!is_array($p) || !isset($p['id'], $p['modified_gmt'], $p['link'], $p['title']) || !is_array($p['title']) || !isset($p['title']['rendered']) || !is_string($p['title']['rendered']) || strtotime((string) $p['modified_gmt'] . ' UTC') === false)
    return array('state' => 'blind', 'why' => 'a post came without its title, link or date') + $out;
  $today = cl_day_ny($now);
  $off = isset($conf['off']) && is_array($conf['off']) ? $conf['off'] : array();
  $schools = isset($conf['schools']) && is_array($conf['schools']) ? $conf['schools'] : array();
  foreach ($list as $p) {
    $id = (int) $p['id'];
    $title = cl_text((string) $p['title']['rendered']);
    $out['titles'][$id] = $title;
    $mod = (int) strtotime((string) $p['modified_gmt'] . ' UTC');
    if ($mod < $now - 36 * 3600) continue;   // older news; the newest changes come first
    $kind = cl_kind($title);
    if ($kind === '') continue;
    $out['looked']++;
    $link = (string) $p['link'];
    $base = array('post' => $id, 'mod' => $mod, 'title' => mb_substr($title, 0, 200, 'UTF-8'), 'link' => $link, 'kind' => $kind);
    if (!preg_match('~^https://(www\.)?' . preg_quote(preg_replace('/^www\./', '', $host), '~') . '/~', $link)) { $out['unplaced'][] = $base + array('why' => 'its link isn’t on the District’s own site'); continue; }
    if (cl_negated($title)) { $out['unplaced'][] = $base + array('why' => 'its title also says something is back to normal, or is about activities rather than school'); continue; }
    list($c2, $b2) = cl_fetch($src . '/' . $id . '?_fields=id,modified_gmt,link,title,content');
    $pj = $c2 === 200 ? json_decode($b2, true) : null;
    if (!is_array($pj) || !isset($pj['content']['rendered']) || !is_string($pj['content']['rendered'])) { $out['unplaced'][] = $base + array('why' => 'its page couldn’t be read this time'); continue; }
    $html = $pj['content']['rendered'];
    list($day, $why) = cl_date_of($title, cl_text($html), cl_day_ny($mod));
    if ($day === '') { $out['unplaced'][] = $base + array('why' => $why); continue; }
    $base['day'] = $day;
    if ($day < $today) { $out['other'][] = $base + array('why' => 'past'); continue; }
    if ($day > cl_iso_add($today, 6)) { $out['other'][] = $base + array('why' => 'more than six days ahead'); continue; }
    if (cl_weekday($day) === 0 || cl_weekday($day) === 6 || in_array($day, $off, true)) { $out['other'][] = $base + array('why' => 'not a school day'); continue; }
    $scope = cl_scope($title, $html, $schools);
    if (isset($scope['why'])) { $out['unplaced'][] = $base + array('why' => $scope['why']); continue; }
    if (empty($scope['all']) && !$scope['ids']) { $out['other'][] = $base + array('why' => 'it names ' . (int) $scope['named'] . ' schools, none of them on the site'); continue; }
    $hit = $base + array('schools' => !empty($scope['all']) ? array('*') : $scope['ids'], 'named' => !empty($scope['all']) ? 0 : (int) $scope['named']);
    $sorted = $hit['schools']; sort($sorted);
    $hit['k'] = substr(sha1($kind . '|' . $day . '|' . implode(',', $sorted) . '|' . $hit['title']), 0, 32);
    $out['hits'][] = $hit;
  }
  return $out;
}

// ----- words for the pages and the messages -----
function cl_kind_words(string $kind): string {
  $w = array('closed' => 'Schools closed', 'remote' => 'School buildings closed, classes online', 'delay' => 'Schools open late', 'early' => 'Early dismissal');
  return isset($w[$kind]) ? $w[$kind] : 'A change to the school day';
}
function cl_day_words(string $day, string $today): string {
  if ($day === $today) return 'today';
  if ($day === cl_iso_add($today, 1)) return 'tomorrow';
  return 'on ' . gmdate('D, M j', strtotime($day . ' 12:00:00 UTC'));
}
function cl_time_words(int $ts): string { return (new DateTime('@' . $ts))->setTimezone(new DateTimeZone('America/New_York'))->format('g:i a \o\n D, M j'); }
// The schools an event covers, for a page: "every school that goes by the District's calendar" or their short names.
function cl_school_words(array $ids, array $schools): string {
  if (in_array('*', $ids, true)) return 'every school that goes by the District’s calendar';
  $names = array();
  foreach ($schools as $s) if (is_array($s) && in_array((string) $s[0], $ids, true)) $names[] = (string) $s[1];
  if (count($names) <= 1) return implode('', $names);
  return implode(', ', array_slice($names, 0, -1)) . ' and ' . $names[count($names) - 1];
}
// Whether an event covers a school: every school that goes by the District's calendar for "*", or one it names.
function cl_covers(array $ids, string $school, array $schools): bool {
  if (in_array($school, $ids, true)) return true;
  if (!in_array('*', $ids, true)) return false;
  foreach ($schools as $s) if (is_array($s) && (string) $s[0] === $school) return !empty($s[3]);
  return false;
}
