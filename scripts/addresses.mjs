// Pulls the street addresses out of a listing's "address" text, so a place can be put on a map and measured from.
// "761 S 8th St and 904 S 9th St" gives two; "Bok, 1901 S 9th St" gives one; "At about 30 district schools" gives none.
// A range like "700–702 N 3rd St" counts as its first number. Used by build.mjs and by scripts/geocode.mjs.
const KNOWN = {   // places written without a street number
  '12th and Wharton Sts': '1200 Wharton St',
  'Woodmere Art Museum': '9201 Germantown Ave',
  'One Awbury Rd': '1 Awbury Rd',
};
const STREET = /(\d+)(?:\s*[–-]\s*\d+)?\s+((?:[NSEW]\.? )?(?:[A-Z0-9][A-Za-z0-9’'.]*\s)+?(?:St|Ave|Blvd|Rd|Ln|Pkwy|Dr|Way|Pl|Ct|Ter|Pike|Sq|Hwy)\b)/g;
export const addressKey = a => a.toLowerCase().replace(/[’']/g, '').replace(/\./g, '').replace(/\s+/g, ' ').trim();
// A camp just outside the city writes its town after the street ("2025 Harts Ln, Conshohocken, PA 19428"). The town
// stays on the address it gives back, so the place is looked up there and never mixed up with a Philadelphia street of
// the same name. "Philadelphia" itself is left off, so the city's addresses keep the keys they've always had.
const TOWN = /^\s*,\s*([A-Z][A-Za-z.'’ -]{1,40}?)\s*,\s*(PA|NJ|Pennsylvania|New Jersey)\b/;
const STATE = { Pennsylvania: 'PA', 'New Jersey': 'NJ' };
export function streetAddresses(text) {
  let t = String(text || '');
  for (const [name, at] of Object.entries(KNOWN)) if (t.includes(name)) t = t.replace(name, at);
  const out = [];
  for (const m of t.matchAll(STREET)) {
    let a = `${m[1]} ${m[2].trim()}`;
    const town = TOWN.exec(t.slice(m.index + m[0].length));
    if (town && !/^philadelphia$/i.test(town[1].trim())) a += `, ${town[1].trim()}, ${STATE[town[2]] || town[2]}`;
    if (!out.some(x => addressKey(x) === addressKey(a))) out.push(a);
  }
  return out;
}
// The town a street address carries ("Conshohocken, PA"), or '' for one in Philadelphia.
export const townOf = a => { const m = /, ([^,]+), (PA|NJ)$/.exec(a); return m ? `${m[1]}, ${m[2]}` : ''; };
