// What a page shows in search results: its title and its description, kept to what a results page has room for.
// Google shows about 60 characters of a title (it measures in pixels, and cut "Philly After School: Philadelphia
// after-school programs and …" at 59) and about 155 of a description, and cuts anything longer with "…". So the build
// ends a description at a whole sentence that fits, or failing that at a colon, a dash or a comma, and closes it with a
// full stop, rather than chopping a word and printing the "…" itself. Used by build.mjs; tested in tests/cases/47.
export const TITLE_MAX = 60;
export const DESC_MAX = 155;

// The site's name goes after a title only when the two still fit, so a long title isn't cut in the middle of the name.
export const withSiteName = (title, siteName, max = TITLE_MAX) => `${title} | ${siteName}`.length <= max ? `${title} | ${siteName}` : title;
// The first of several wordings that fits, or the last (the shortest) when none does.
export const firstFit = (...ts) => ts.find(t => t.length <= TITLE_MAX) || ts[ts.length - 1];

// A full stop after one of these is an abbreviation, not the end of a sentence: "Dr. Martin Luther King Jr. Day",
// "Mt. Airy", "Girls Inc.", "String Theory (E. Campus)", "6 p.m.".
const ABBR = /(?:^|[\s(])(?:[A-Z]|Dr|St|Sts|Mt|Ft|Ave|Inc|Jr|Sr|Mr|Mrs|Ms|Rd|Blvd|Co|No|vs|Rev|Hon|Prof|[ap]\.m|U\.S)$/;
const GOOD = 90;    // long enough to say what the page is: the cleanest ending that reaches it wins
const ENOUGH = 70;  // below this, a cut word with "…" says more than a short clean ending
const open = s => (s.match(/\(/g) || []).length > (s.match(/\)/g) || []).length || (s.match(/“/g) || []).length > (s.match(/”/g) || []).length;
// Where each sentence of a text ends (just past its full stop), the last one left out.
const sentenceEnds = d => [...d.matchAll(/[.!?](?=\s+[A-Z0-9“"‘(])/g)]
  .filter(m => !(m[0] === '.' && ABBR.test(d.slice(Math.max(0, m.index - 6), m.index))) && !open(d.slice(0, m.index))).map(m => m.index + 1);
export function fitDescription(text, max = DESC_MAX) {
  const d = String(text || '').replace(/\s+/g, ' ').replace(/([^.])\.\.(?=\s|$)/g, '$1.').trim();   // "by season.." when a summary already ended in a full stop
  if (d.length <= max) return d;
  const whole = sentenceEnds(d).filter(at => at <= max).pop() || 0;
  const sentences = d.slice(0, whole);
  // Or the last break inside the next sentence, outside brackets and quotes: a colon, semicolon or spaced dash (the end
  // of a thought), or a comma. A comma is often the middle of a list ("with single-day, multi-day and …"), so it is used
  // only when it leaves a long description, and never as the fallback.
  // A comma that closes a hanging phrase ("…, and the string", "…, with single-day") isn't used either: the phrase most
  // likely runs on past it.
  const hangs = at => /(?:^|[,;:]\s|[—–]\s)(?:and|or|with|plus|including)\s[^,;:—–]*$/i.test(d.slice(whole, at));
  const lastBreak = re => { let at = 0; for (const m of d.slice(0, max).matchAll(re)) if (m.index >= whole + 15 && !open(d.slice(0, m.index)) && !(m[0][0] === ',' && hangs(m.index))) at = m.index; return at ? d.slice(0, at).replace(/[\s,;:—–]+$/, '') + '.' : ''; };
  const strong = lastBreak(/(?:[;:]|\s[—–])\s/g), comma = lastBreak(/,\s/g);
  const clean = [sentences, strong, comma].find(x => x.length >= GOOD) || (sentences.length > strong.length ? sentences : strong);
  if (clean.length >= ENOUGH) return clean;
  // Nothing clean that says enough: cut at a word, and say so.
  return d.slice(0, max - 1).replace(/\s+\S*$/, '').replace(/[\s,;:.—–-]+$/, '') + '…';
}

// How a listing says that a program may not be running as listed, or that what the site has is old or unconfirmed. The
// words were settled on Dec 31, 2026 from every sentence the rows were dropping. They lean to keeping: one sentence too
// many makes a row a line longer, one too few sends a parent to a closed door. Not here, because it is simply so: a
// price, what to bring, extra care, a day it is known to be closed (the row's dates leave that day out), the last day
// to register. A new way of saying it goes here and in tests/cases/112.
const UNSURE = [
  // It may not be running as listed: stopped, stopping, or changing.
  /\bon hold\b|\bpaused?\b|\bsuspended\b|\bpostponed\b|\bcancell?ed\b|\bdiscontinued\b|\bno longer\b|\bfurther notice\b|\btemporar|\btentative/i,
  /\b(?:registration|enrollment|sign-?ups?)\b[^.;]{0,25}\bclosed\b|\bmarked closed\b|\bclosed (?:for (?:registration|the season|repairs|renovations?)|when we|until)\b/i,
  /\b(?:may|might|could|can) change\b|\bsubject to\b|\btoo few\b|\benough (?:children|kids|families|sign)|\bexpected to (?:begin|start|open|reopen|run|return|resume)\b|\b(?:plans?|hopes?) to\b/i,
  // It runs, with no room in it ("full", but not "full days" or "full of games").
  /\bsold out\b|\bfully booked\b|\bwait-? ?list|\b(?:is|are|was|were|now|already|as) full\b(?! (?:day|week|of)|-)/i,
  // When it runs isn't known: nothing posted yet, or the page doesn't say, or says two things.
  /(?:n[’']t|\bnot)\s+(?:(?:yet|been|always|currently|now)\s+)*(?:posted|listed|published|announced|confirmed|updated|set|final|say|give|list|print|show|name|mention|match|agree|post|confirm|run|running|open|offered|enrolling|taking|accepting)\b/i,
  /\bno (?:set |new )?(?:dates?|days|hours|times|schedule|sessions)\b|\bso far\b|\byet\b|\bannounced\b|\bTB[AD]\b|\bto be (?:confirmed|determined|decided)\b|\bunconfirmed\b|\bunclear\b|\bin one place\b|\b(?:dates|days|hours|times) here are\b/i,
  // It sends the parent to find out.
  /\b(?:so|or) ask\b|\bask\b(?! (?:\w+ )?questions)|\bcall\b|\bconfirm\b|\bdouble-check\b|\bcheck (?:with|before|its|the|for|that|whether|which|back)\b|\bcontact (?:the|them|it)\b/i,
  // It is old, or only what a page said on the day it was read.
  /\bwhen (?:we|it was|this was) (?:last )?(?:checked|read|looked)\b|\bwe (?:couldn[’']t|could not)\b|\b(?:page|site|listing) said\b|\blast (?:school )?(?:year|season|summer|fall|autumn|winter|spring|term)\b|\bout of date\b/i,
  /\bentered in\b|\b(?:is|are|was|were|dates?|dated) from (?:the |last |early |late |spring |summer |fall |winter )*20\d\d\b|\bstill (?:describes?|shows?|lists?|says?|gives?)\b/i,
];

// The opening of a longer text, for a row on a list: the whole sentences that fit in max, or, when those say too little
// ("Free."), up to the end of the next one, however long. A sentence is never cut, so a row never drops half a fact. The
// rest is on the listing's own page, which is then the one place that says it all: a paragraph repeated on five lists
// gives a search engine no reason to pick the listing.
// But a row never reads surer than the full text: a later sentence that says the listing may not hold (UNSURE) stays,
// after the opening. "Skateboard camps for ages 7–13" on its own reads as running, and those camps are on hold.
const OPENING = 40;
export function firstSentences(text, max = 140) {
  const d = String(text || '').replace(/\s+/g, ' ').trim();
  if (d.length <= max) return d;
  const ends = [...sentenceEnds(d), d.length], fits = ends.filter(at => at <= max).pop() || 0;
  const opening = fits >= OPENING ? fits : ends.find(at => at > fits);
  const later = ends.filter(at => at > opening).map((at, i, all) => d.slice(i ? all[i - 1] : opening, at).trim());
  return [d.slice(0, opening), ...later.filter(s => UNSURE.some(re => re.test(s)))].join(' ');
}
