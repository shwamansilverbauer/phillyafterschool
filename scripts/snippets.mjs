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

// The opening of a longer text, for a row on a list: the whole sentences that fit in max, or, when those say too little
// ("Free."), up to the end of the next one, however long. A sentence is never cut, so a row never drops half a fact. The
// rest is on the listing's own page, which is then the one place that says it all: a paragraph repeated on five lists
// gives a search engine no reason to pick the listing.
const OPENING = 40;
export function firstSentences(text, max = 140) {
  const d = String(text || '').replace(/\s+/g, ' ').trim();
  if (d.length <= max) return d;
  const ends = [...sentenceEnds(d), d.length], fits = ends.filter(at => at <= max).pop() || 0;
  return d.slice(0, fits >= OPENING ? fits : ends.find(at => at > fits));
}
