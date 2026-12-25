// The autopilot gate: decides whether a research run's pull request can publish on its own, by checking every
// changed value against a quote re-read on the provider's own page. See docs/listings.md, "The autopilot gate".
//
//   node scripts/gate.mjs --local [--base origin/main] [--json] [--draft]
//       In a run's own session, before it opens a pull request: the working tree's data against main. Prints what
//       would publish and what is held, by listing, so held listings can go to a second pull request. Exit code 1
//       when anything is held. --draft adds a record to the evidence file for every changed value that has none,
//       with the path, old and new values filled in and the source and quote left for the run to fill.
//   node scripts/gate.mjs --local --split <dir>
//       The same, then splits the work in two when listings are held: the working tree keeps only what would publish,
//       and <dir> gets the held listings' versions of the data files (on main's data) and their evidence, as
//       evidence/<branch>-held.json, for a second pull request on the branch <branch>-held. Each file keeps its layout;
//       a file whose layout can't be kept, or a pull request held as a whole, is left for the run to split by hand.
//   node scripts/gate.mjs --pr <n> --stage <dir>
//   node scripts/gate.mjs --pr <n> --judge <dir> --tests passed|failed|skipped [--post]
//       In .github/workflows/autopilot.yml: --stage copies main's code and the pull request's allowlisted data
//       into <dir> (nothing else from the pull request is copied, and nothing from it is run); the workflow builds
//       and tests there; --judge runs the checks, writes <dir>/verdict.json and <dir>/comment.md, and with --post
//       comments on the pull request, labels it needs-josh when something is held, and, only when
//       data/autopilot.json on main says "on" and nothing is held, labels it autopilot-ready. It merges nothing itself:
//       scripts/merger.mjs, once an hour, builds and tests everything ready together and merges it (Phase 4).
//   node scripts/gate.mjs --replay <from> [--out <file>] [--only 10,12]
//       The checks on pull requests that were already decided (merged or closed), from number <from> on. Ones with
//       no evidence file get evidence built from each listing's stored sources and pickup lists where the page
//       still shows the new value; the report says what share could be verified.
//   node scripts/gate.mjs --report [--with-replay <file>] [--out <file>]
//       The shadow report: for each run's pull request, what the gate said beside what Josh did, and whether the
//       test for switching autopilot on has been passed.
//
// Code pull requests (step W1): every other pull request from a branch in this repository, by the owner's account.
// --local on a code branch says what the change touches and whether anything on the hold list ("code" in
// scripts/gate.config.json) holds it for Josh. In the workflow, --stage lays out GitHub's whole test merge (its own
// code and tests, for the read-only job to build and test), and --judge reads the change as git objects, comments, and,
// with "Code merges by itself" on (data/autopilot.json, "code"), labels it autopilot-ready or needs-josh.
//   node scripts/gate.mjs --code <ref> [--base origin/main] [--title "Step X: …"] [--json]
//       The same judgment on a committed branch (a fetched pull request), from main's own checkout: the change is read
//       as git objects and nothing from it is run. The review run uses it (docs/runs/review-run.md).
// Since step W2, with "review" on in "code", a second session reads each code pull request first (the review run): the
// judge asks the site (GET code_check) whether that commit was read and passed, and makes it ready only with that ok.
// A review's hold holds it, with its reasons on Needs you, never here.
//
// Settings: scripts/gate.config.json. The switch: data/autopilot.json. Tests: tests/cases/06-gate.mjs, with a
// stand-in for the provider sites, GitHub and the domain registry (GATE_TEST_ORIGIN, GATE_API, GATE_TODAY),
// tests/cases/52-gate-code.mjs for code pull requests, and tests/cases/56-gate-code-review.mjs for the review (GATE_SITE).
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { robots as robotsFor, disallowed, UA_BASE } from './robots.mjs';
import { htmlText, lines as linesOf, htmlLinks } from './page-text.mjs';
import { rangesOf, nameAt } from './code-map.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CFG = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/gate.config.json'), 'utf8'));
const UA = UA_BASE + ' PhillyAfterSchoolGate/1.0';
const API = (process.env.GATE_API || 'https://api.github.com').replace(/\/$/, '');
const REPO = process.env.GATE_REPO || process.env.GITHUB_REPOSITORY || 'shwamansilverbauer/phillyafterschool';
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
const TODAY = process.env.GATE_TODAY || new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
const MARK = 'pas-gate';
// The site, which the gate asks about each review in a pull request (scaling plan, Phase 6): its accounts API answers
// whether the entry is the one the reviewer sent and still passes its checks, and nothing more.
const SITE = (process.env.GATE_SITE || (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8')).siteUrl; } catch { return ''; } })() || '').replace(/\/$/, '');
const READY = 'autopilot-ready';   // the label the hourly merger looks for (scripts/merger.mjs)
// Tests only: every outside page, robots.txt and the registry are asked of this stand-in instead, with the real host
// in an x-test-host header (tests/cases/06-gate.mjs).
const TEST_ORIGIN = (process.env.GATE_TEST_ORIGIN || '').replace(/\/$/, '');
const BOOK = new Set(CFG.bookkeeping);
const ALL_SCHOOLS = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'data/all-schools.json'), 'utf8')).schools || []; } catch { return []; } })();
const KINDS = ['update', 'new-listing', 'new-school', 'link', 'date', 'note', 'told', 'review', 'event', 'news'];
const OUTCOMES = ['published', 'held', 'declined', 'duplicate', 'needs-info', 'no-change'];
const HOWS = ['fetch', 'browser', 'person'];
const STRICT = { fetch: 0, browser: 1, person: 2 };
const DATE_FIELDS = ['date', 'label', 'kind'];   // what a sign-up date may hold
const DATE_KINDS = ['open', 'early', 'aid', 'last'];   // its kinds, the same four as DATE_KINDS in build.mjs

// ---------------------------------------------------------------- small helpers
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const sortKeys = v => Array.isArray(v) ? v.map(sortKeys) : isObj(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sortKeys(v[k])])) : v;
const stripBook = v => Array.isArray(v) ? v.map(stripBook) : isObj(v) ? Object.fromEntries(Object.entries(v).filter(([k]) => !BOOK.has(k)).map(([k, x]) => [k, stripBook(x)])) : v;
const canon = v => JSON.stringify(sortKeys(v === undefined ? null : v));
const same = (a, b) => canon(a) === canon(b);
const sameish = (a, b) => canon(stripBook(a ?? null)) === canon(stripBook(b ?? null));   // ignoring bookkeeping dates
const short = v => { if (v === undefined || v === null) return '(nothing)'; if (typeof v === 'string') return `“${v.length > 80 ? v.slice(0, 77) + '…' : v}”`; const s = JSON.stringify(v); return s.length > 80 ? s.slice(0, 77) + '…' : s; };
const isUrl = s => typeof s === 'string' && /^https?:\/\/\S+$/i.test(s.trim());
const isEmail = s => typeof s === 'string' && /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(s.trim());
const hostOf = u => { try { return new URL(u).hostname.toLowerCase().replace(/^www\./, ''); } catch { return ''; } };
const regDomain = h => { const p = h.split('.'); if (p.length <= 2) return h; return p[p.length - 1].length === 2 && ['co', 'com', 'org', 'net', 'gov', 'edu', 'ac'].includes(p[p.length - 2]) ? p.slice(-3).join('.') : p.slice(-2).join('.'); };
const inHosts = (h, list) => !!h && list.some(x => h === x || h.endsWith('.' + x));
const isShared = h => inHosts(h, CFG.sharedHosts);
const normUrl = u => { try { const x = new URL(String(u).trim()); x.hash = ''; return x.href.replace(/^http:/, 'https:').replace('://www.', '://').replace(/\/$/, ''); } catch { return String(u || ''); } };
// Is a page on a listing's own website? The same registrable domain, or, where the website sits on a shared host
// (a Google site, a Sawyer page), under the website's own address.
const onSite = (url, website) => { if (!isUrl(url) || !isUrl(website)) return false; const h = hostOf(website); return isShared(h) ? normUrl(url).startsWith(normUrl(website)) : regDomain(hostOf(url)) === regDomain(h); };
const lastSeg = p => p.replace(/\[[^\]]*\]/g, '[]').split('.').pop();
const isBook = p => p === 'id' || (p !== '' && !p.endsWith(']') && BOOK.has(lastSeg(p)));   // a record's own id is its name, not a value
const join = (p, k) => p ? p + '.' + k : String(k);
const isAncestor = (a, b) => a === '' ? b !== '' : b.startsWith(a + '.') || b.startsWith(a + '[');
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
const addMonths = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const args = process.argv.slice(2);
const flag = n => args.includes('--' + n);
const opt = n => { const i = args.indexOf('--' + n); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : undefined; };
const git = (a, cwd = ROOT) => execFileSync('git', a, { cwd, encoding: 'utf8', maxBuffer: 512e6, stdio: ['ignore', 'pipe', 'pipe'] });
const gitShow = (ref, file, cwd = ROOT) => { try { return git(['show', `${ref}:${file}`], cwd); } catch { return null; } };
const parse = t => { if (t === null || t === undefined) return null; try { return JSON.parse(t); } catch { return undefined; } };

// ---------------------------------------------------------------- numbers, times, prices and dates in a text
// Every value's numbers must be found in its quote. Times and amounts are compared as plain numbers ("6:00 pm" and
// "6pm" are both 6; "$1,190.00" is 1190); dates by month and day, and by year when both sides give one.
const MONTH = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const MONTH_RE = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const numKey = s => { let x = String(s).replace(/,/g, ''); if (/\./.test(x)) x = x.replace(/0+$/, '').replace(/\.$/, ''); x = x.replace(/^0+(?=\d)/, ''); return 'n:' + x; };
export function tokens(text) {
  let t = String(text);
  const out = [];
  const take = (re, fn) => { t = t.replace(re, (...m) => { const pos = m[m.length - 2]; const r = fn(m); if (r) for (const x of [].concat(r)) out.push({ ...x, pos, end: pos + m[0].length }); return ' '.repeat(m[0].length); }); };
  take(/\b(20\d\d)-(\d\d)-(\d\d)\b/g, m => ({ k: 'date', date: { y: +m[1], m: +m[2], d: +m[3] } }));
  take(new RegExp(`\\b${MONTH_RE}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(20\\d\\d)\\b)?`, 'gi'), m => ({ k: 'date', date: { y: m[3] ? +m[3] : null, m: MONTH[m[1].slice(0, 3).toLowerCase()], d: +m[2] } }));
  take(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/g, m => +m[1] >= 1 && +m[1] <= 12 && +m[2] >= 1 && +m[2] <= 31 ? { k: 'date', date: { y: m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : null, m: +m[1], d: +m[2] } } : null);
  take(/\bnoon\b/gi, () => ({ k: 'n:12' }));
  take(/\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)(?![a-z])/gi, m => ({ k: 'n:' + (+m[1]) + (m[2] && m[2] !== '00' ? ':' + m[2] : '') }));
  take(/\b(\d{1,2}):(\d{2})\b/g, m => ({ k: 'n:' + (+m[1]) + (m[2] !== '00' ? ':' + m[2] : '') }));
  take(/\$\s?(\d[\d,]*)(?:\.(\d{1,2}))?/g, m => ({ k: numKey(m[1].replace(/,/g, '') + (m[2] && +m[2] ? '.' + m[2] : '')) }));
  take(/\b(\d[\d,]*(?:\.\d+)?)(?:st|nd|rd|th)?\b/g, m => ({ k: numKey(m[1]) }));
  return out.sort((a, b) => a.pos - b.pos);
}
// The numbers of a stored value (a string, a number, or a whole record), leaving out bookkeeping dates, links,
// email addresses and the words-only fields.
const SKIP_KEYS = new Set(['id', 'how', 'by', 'relation', 'types', 'tags', 'match', 'program']);
function valueTokens(v, key = '') {
  if (v === undefined || v === null || BOOK.has(key) || SKIP_KEYS.has(key)) return [];
  if (typeof v === 'number') return [{ k: numKey(v), alt: v > 0 && v < 1 ? numKey(Math.round(v * 1000) / 10) : null }];
  if (typeof v === 'string') return isUrl(v) || isEmail(v) ? [] : tokens(v);
  if (Array.isArray(v)) return v.flatMap(x => valueTokens(x, key));
  if (isObj(v)) return Object.entries(v).flatMap(([k, x]) => valueTokens(x, k));
  return [];
}
const tokId = t => t.k === 'date' ? `date:${t.date.y || ''}-${t.date.m}-${t.date.d}` : t.k;
function newTokens(oldV, newV) {
  const had = valueTokens(oldV);
  const seen = new Set(had.map(tokId)), hadDates = had.filter(t => t.k === 'date');
  const out = new Map();
  for (const t of valueTokens(newV)) {
    if (seen.has(tokId(t))) continue;
    if (t.k === 'date' && hadDates.some(d => d.date.m === t.date.m && d.date.d === t.date.d && (!d.date.y || !t.date.y || d.date.y === t.date.y))) continue;
    out.set(tokId(t), t);
  }
  return [...out.values()];
}
const tokenIn = (t, qs) => t.k === 'date'
  ? qs.some(q => q.k === 'date' && q.date.m === t.date.m && q.date.d === t.date.d && (!q.date.y || !t.date.y || q.date.y === t.date.y))
  : qs.some(q => q.k === t.k || (t.alt && q.k === t.alt));
const showTok = t => t.k === 'date' ? `${t.date.y ? t.date.y + '-' : ''}${String(t.date.m).padStart(2, '0')}-${String(t.date.d).padStart(2, '0')}` : t.k.slice(2);

// Text compared for a quote: lower case, accents and punctuation gone, one space between words.
export const norm = s => ' ' + String(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim() + ' ';

// ---------------------------------------------------------------- the data, as records
// Each allowlisted file becomes a map of records, each with a key the evidence file uses as "listing":
// p:<program id>, s:<school id>, c:<camp id>, d:<school id> (its dates), n:<date>|<title> (What's new),
// r:<review>, b:<event>, geo:<address>, reading:<match>, and <file>:* for a file's own top-level fields.
const FILEKEY = { 'data/programs.json': 'p', 'data/schools.json': 's', 'data/camps.json': 'c', 'data/school-dates.json': 'd', 'data/news.json': 'n', 'data/reviews.json': 'r', 'data/events.json': 'b', 'data/geo.json': 'geo', 'data/reading.json': 'reading' };
function recordsOf(file, data) {
  const m = new Map();
  if (data === null || data === undefined) return m;
  const add = (k, v) => { let key = k, n = 1; while (m.has(key)) key = `${k}#${++n}`; m.set(key, v); };
  const rest = (obj, skip) => { const o = Object.fromEntries(Object.entries(obj).filter(([k]) => k !== skip)); if (Object.keys(o).length) m.set(path.basename(file, '.json') + ':*', o); };
  switch (FILEKEY[file]) {
    case 'p': case 's': for (const r of data) add(`${FILEKEY[file]}:${r.id}`, r); break;
    case 'c': for (const r of data.camps || []) add(`c:${r.id}`, r); rest(data, 'camps'); break;
    case 'd': for (const [id, v] of Object.entries(data.schools || {})) add(`d:${id}`, v); rest(data, 'schools'); break;
    case 'n': for (const r of data) add(`n:${r.date}|${r.title}`, r); break;
    case 'r': for (const r of data) add(r && /^v[0-9a-f]{10}$/.test(r.id || '') ? `r:${r.id}` : `r:${r.id || r.program || r.programId || ''}|${r.date || ''}|${r.name || ''}`, r); break;   // a review the site stored has its own id (Phase 6)
    case 'b': for (const r of Array.isArray(data.events) ? data.events : []) add(`b:${r && r.id || ''}`, r); rest(data, 'events'); break;
    case 'geo': for (const [a, v] of Object.entries(data.places || {})) add(`geo:${a}`, v); rest(data, 'places'); break;
    case 'reading': for (const r of data) add(`reading:${r.match}`, r); break;
  }
  return m;
}

// ---------------------------------------------------------------- what changed, value by value
// Objects are compared key by key. A list of objects is compared element by element when every element has a key
// field (id, date, url, name, day, on or match): its path is written list[key], e.g. register.dates[2027-01-15] or
// sources[https://example.org/camp]; a repeated key gets #2, #3. Any other list is one value.
const KEYS = ['id', 'date', 'url', 'name', 'day', 'on', 'match'];
const keyField = els => els.length && els.every(isObj) ? KEYS.find(f => els.every(e => typeof e[f] === 'string' && e[f])) || null : null;
const keyed = (arr, f) => { const m = new Map(); for (const e of arr) { let k = e[f], n = 1; while (m.has(k)) k = `${e[f]}#${++n}`; m.set(k, e); } return m; };
function diffValue(p, a, b, out) {
  if (same(a, b)) return;
  if (isObj(a) && isObj(b)) { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) diffValue(join(p, k), a[k], b[k], out); return; }
  if (Array.isArray(a) && Array.isArray(b)) {
    const f = keyField([...a, ...b]);
    if (f) { const A = keyed(a, f), B = keyed(b, f); for (const k of new Set([...A.keys(), ...B.keys()])) diffValue(`${p}[${k}]`, A.get(k), B.get(k), out); return; }
  }
  if (!isBook(p)) out.push({ path: p, old: a, new: b });
}
// The value at a path in a record.
function splitPath(p) { const out = []; let i = 0, cur = ''; while (i < p.length) { const c = p[i]; if (c === '.') { if (cur) out.push({ k: cur }); cur = ''; i++; } else if (c === '[') { if (cur) out.push({ k: cur }); cur = ''; const j = p.indexOf(']', i); out.push({ idx: p.slice(i + 1, j) }); i = j + 1; } else { cur += c; i++; } } if (cur) out.push({ k: cur }); return out; }
function at(rec, p) {
  let v = rec;
  for (const s of splitPath(p)) {
    if (v === undefined || v === null) return undefined;
    if (s.k !== undefined) v = isObj(v) ? v[s.k] : undefined;
    else { if (!Array.isArray(v)) return undefined; const f = keyField(v); v = f ? keyed(v, f).get(s.idx) : undefined; }
  }
  return v;
}
// A change to a whole subtree, split into the changes to its parts.
function expand(ch) {
  const a = ch.old, b = ch.new;
  if ((isObj(a) || a === undefined || a === null) && (isObj(b) || b === undefined || b === null) && (isObj(a) || isObj(b))) {
    const out = []; diffValue(ch.path, isObj(a) ? a : {}, isObj(b) ? b : {}, out); return out;   // [] when only bookkeeping dates differ
  }
  if ((Array.isArray(a) || a == null) && (Array.isArray(b) || b == null) && (Array.isArray(a) || Array.isArray(b))) {
    const f = keyField([...(a || []), ...(b || [])]); if (!f) return null;
    const out = []; diffValue(ch.path, a || [], b || [], out); return out;
  }
  return null;
}

// ---------------------------------------------------------------- reading a page
const readingRules = list => (list || []).map(r => ({ match: String(r.match || '').toLowerCase(), how: r.how }));
const ruleHow = (url, rules) => { const u = String(url).toLowerCase().replace(/^https?:\/\/(www\.)?/, ''); let how = 'fetch'; for (const r of rules) if (r.match && u.startsWith(r.match.replace(/^www\./, '')) && STRICT[r.how] > STRICT[how]) how = r.how; return how; };
const limiter = n => { let active = 0; const q = []; const next = () => { if (active >= n || !q.length) return; active++; const { fn, res, rej } = q.shift(); fn().then(res, rej).finally(() => { active--; next(); }); }; return fn => new Promise((res, rej) => { q.push({ fn, res, rej }); next(); }); };
const fetchSlot = limiter(6), browserSlot = limiter(2);
const pages = new Map();
let browser = null;
const hiddenRes = CFG.hiddenInstructions.map(s => new RegExp(s, 'i'));
const hidden = text => { const t = String(text).replace(/\s+/g, ' '); for (const re of hiddenRes) { const m = re.exec(t); if (m) return m[0]; } return ''; };

function get(url, opts = {}) {
  const u = new URL(url);
  if (!TEST_ORIGIN || /^(127\.0\.0\.1|localhost)$/.test(u.hostname)) return fetch(url, opts);
  return fetch(TEST_ORIGIN + u.pathname + u.search, { ...opts, headers: { ...(opts.headers || {}), 'x-test-host': u.hostname } });
}
const finalOf = (r, asked) => TEST_ORIGIN && r.url.startsWith(TEST_ORIGIN) ? new URL(asked).origin + r.url.slice(TEST_ORIGIN.length) : r.url;
async function fetchText(url) {
  const r = await get(url, { headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml,*/*' }, redirect: 'follow', signal: AbortSignal.timeout(25000) });
  const type = r.headers.get('content-type') || '', final = finalOf(r, url);
  if (r.status !== 200) { r.body?.cancel?.().catch(() => {}); return { ok: false, why: `it answered ${r.status}`, final }; }
  if (/pdf/i.test(type)) { r.body?.cancel?.().catch(() => {}); return { ok: false, why: 'pdf', final }; }
  const html = (await r.text()).slice(0, 5e6);
  return { ok: true, final, lines: htmlText(html, { maxLines: 20000, maxChars: 600000 }), links: htmlLinks(html, final) };
}
async function browserText(url) {
  if (!browser) {
    let pw; try { pw = await import('playwright'); } catch { return { ok: false, why: 'nobrowser' }; }
    browser = await (pw.chromium || pw.default.chromium).launch();
  }
  const ctx = await browser.newContext({ userAgent: UA }); const page = await ctx.newPage();
  try {
    const r = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    if (!r || r.status() !== 200) return { ok: false, why: `it answered ${r ? r.status() : 'nothing'}`, final: page.url() };
    if (/pdf/i.test(r.headers()['content-type'] || '')) return { ok: false, why: 'pdf' };
    const text = await page.evaluate(() => document.body ? document.body.innerText : '');
    const links = await page.$$eval('a[href]', as => as.map(a => a.href)).catch(() => []);
    return { ok: true, final: page.url(), lines: linesOf(text, { maxLines: 20000, maxChars: 600000 }), links };
  } finally { await ctx.close(); }
}
// Read a page once, however many records lean on it. how: fetch, browser or person.
function readPage(url, how) {
  const key = how + ' ' + normUrl(url);
  if (pages.has(key)) return pages.get(key);
  const p = (async () => {
    if (!isUrl(url)) return { ok: false, why: 'not a web address' };
    if (how === 'person') return { ok: false, why: 'person' };
    if (/\.pdf($|\?)/i.test(new URL(url).pathname) || /drive\.google\.com\/file\//i.test(url)) return { ok: false, why: 'pdf' };
    const u = new URL(url);
    if (disallowed(await robotsFor(u.origin, UA, get), u.pathname + u.search)) return { ok: false, why: 'closed' };
    try {
      const r = how === 'browser' ? await browserSlot(() => browserText(url)) : await fetchSlot(() => fetchText(url));
      if (r.ok) { r.joined = r.lines.join('\n'); r.normed = norm(r.joined); r.hidden = hidden(r.joined); }
      return r;
    } catch (e) { return { ok: false, why: 'it did not answer (' + String((e.cause && e.cause.code) || e.name || e.message).slice(0, 60) + ')' }; }
  })();
  pages.set(key, p);
  return p;
}
const whyText = (why, host) => ({
  person: `${host} can only be read by a person (data/reading.json), so the gate can't check it`,
  pdf: `${host} is a PDF or a file viewer, which the gate can't read yet`,
  closed: `robots.txt on ${host} asks automated readers to stay out`,
  nobrowser: `${host} has to be read in a browser (data/reading.json), and there is no browser here`,
}[why] || `${host} couldn't be read: ${why}`);
// How old a domain is, from the registry (RDAP). null when it can't be told.
const ages = new Map();
function domainYears(domain) {
  if (!ages.has(domain)) ages.set(domain, (async () => {
    try {
      const r = await get(CFG.newListing.rdap + encodeURIComponent(domain), { headers: { accept: 'application/rdap+json, application/json', 'user-agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
      if (!r.ok) return null;
      const j = await r.json();
      const reg = (j.events || []).find(e => /registration/i.test(e.eventAction || ''));
      return reg ? daysBetween(reg.eventDate.slice(0, 10), TODAY) / 365.25 : null;
    } catch { return null; }
  })());
  return ages.get(domain);
}

// ---------------------------------------------------------------- the evidence file
function readEvidence(text, branch) {
  const errors = [], records = [];
  if (text === null || text === undefined) return { missing: true, errors, records, items: [] };
  const ev = parse(text);
  if (!isObj(ev)) return { errors: ['it is not valid JSON'], records, items: [] };
  if (typeof ev.run !== 'string' || !ev.run) errors.push('"run" is missing');
  if (!Array.isArray(ev.items)) { errors.push('"items" is not a list'); return { errors, records, items: [] }; }
  ev.items.forEach((it, i) => {
    const where = `item ${i + 1}${it && it.item ? ` (${it.item})` : ''}`;
    if (!isObj(it)) { errors.push(`${where} is not an object`); return; }
    if (typeof it.item !== 'string' || !it.item) errors.push(`${where} has no "item"`);
    if (!KINDS.includes(it.kind)) errors.push(`${where}: "kind" must be one of ${KINDS.join(', ')}`);
    if (!OUTCOMES.includes(it.outcome)) errors.push(`${where}: "outcome" must be one of ${OUTCOMES.join(', ')}`);
    const fields = it.fields === undefined ? [] : it.fields;
    if (!Array.isArray(fields)) { errors.push(`${where}: "fields" is not a list`); return; }
    if (fields.length && (typeof it.listing !== 'string' || !it.listing)) errors.push(`${where} changes values but names no "listing"`);
    fields.forEach((f, j) => {
      const w = `${where}, field ${j + 1}${f && f.path !== undefined ? ` (${f.path})` : ''}`;
      if (!isObj(f) || typeof f.path !== 'string') { errors.push(`${w} has no "path"`); return; }
      if (!('old' in f) || !('new' in f)) errors.push(`${w} needs both "old" and "new" (null for nothing)`);
      if (!isUrl(f.source)) errors.push(`${w}: "source" is not a web address`);
      if (typeof f.quote !== 'string') errors.push(`${w}: "quote" is missing`);
      else if (f.quote.length > CFG.quoteMax) errors.push(`${w}: the quote is ${f.quote.length} characters; ${CFG.quoteMax} at most`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(f.read || '')) errors.push(`${w}: "read" is not a date`);
      if (!HOWS.includes(f.how)) errors.push(`${w}: "how" must be fetch, browser or person`);
      records.push({ edit: it.kind === 'told' && Number.isInteger(it.edit) && it.edit > 0 ? it.edit : undefined, item: it.item, kind: it.kind, outcome: it.outcome, listing: it.listing, path: f.path, old: f.old ?? null, new: f.new ?? null, source: f.source, quote: typeof f.quote === 'string' ? f.quote : '', read: f.read, how: HOWS.includes(f.how) ? f.how : 'fetch' });
    });
  });
  return { errors, records, items: ev.items, run: ev.run };
}

// ---------------------------------------------------------------- the checks
// before/after: { '<file>': parsed data or null }. changed: every path the pull request changes.
export async function judge({ before, after, changed, evidenceText, branch, tests = 'skipped', buildCheck = true, mainReading = null }) {
  const whole = [], notes = [];
  const items = new Map();
  const item = (key, b, a) => {
    if (!items.has(key)) items.set(key, { key, label: labelOf(key, b, a, after, before), kind: !b ? 'new' : !a ? 'remove' : 'change', changes: [], held: [], checked: 0 });
    return items.get(key);
  };
  const evPath = CFG.evidenceDir + branch + '.json';

  // 1. Paths: only allowlisted files and the run's one evidence file.
  for (const f of changed) {
    if (CFG.allow.includes(f) || f === evPath) continue;
    if (f === 'data/autopilot.json') whole.push('It changes data/autopilot.json, the autopilot’s own switch. Only the owner turns it, from the Needs-you page; a run never may.');
    else if (f.startsWith(CFG.evidenceDir)) whole.push(`It changes ${f}. A run writes one evidence file, ${evPath}, and no other.`);
    else whole.push(`It changes ${f}, which is not a data file the autopilot may change.`);
  }
  for (const f of CFG.allow) if (after[f] === undefined && changed.includes(f)) whole.push(`${f} is not valid JSON.`);
  // Events (step B1): only the site's own pull requests touch them, and those touch nothing else.
  if (changed.includes(EVENTS_FILE) && !branch.startsWith(EVENT_BRANCH)) whole.push(`It changes ${EVENTS_FILE}. Events are posted by the people who run a program, from the site’s own tools, or published by Josh: a run never adds, changes or removes one.`);
  if (branch.startsWith(EVENT_BRANCH)) for (const f of changed) if (CFG.allow.includes(f) && f !== EVENTS_FILE) whole.push(`It changes ${f}. A program’s events go in ${EVENTS_FILE} and nowhere else.`);

  // 2. What changed, record by record.
  const recs = {};   // key -> { before, after }
  for (const f of CFG.allow) {
    if (!changed.includes(f)) continue;
    const B = recordsOf(f, before[f]), A = recordsOf(f, after[f] || null);
    for (const k of new Set([...B.keys(), ...A.keys()])) {
      const b = B.get(k), a = A.get(k);
      if (same(b, a)) continue;
      const list = [];
      if (!b || !a) list.push({ path: '', old: b, new: a });
      else diffValue('', b, a, list);
      if (!list.length) continue;   // only bookkeeping dates moved
      recs[k] = { before: b, after: a, file: f };
      item(k, b, a).changes.push(...list);
    }
  }
  if (!items.size && !whole.length) return finish({ whole, notes, items, tests, branch, nothing: true });

  // 3. The evidence file.
  const ev = readEvidence(evidenceText, branch);
  if (ev.missing && items.size) whole.push(`There is no evidence file (${evPath}), so no change can be checked.`);
  else if (ev.errors.length) whole.push(`The evidence file isn't in the expected shape: ${ev.errors.slice(0, 6).join('; ')}${ev.errors.length > 6 ? `; and ${ev.errors.length - 6} more` : ''}.`);
  const byListing = new Map();
  for (const r of ev.records) { if (!byListing.has(r.listing)) byListing.set(r.listing, []); byListing.get(r.listing).push(r); }
  for (const r of ev.records) { const h = hidden(r.quote); if (h) { const it = items.get(r.listing); (it ? it.held : whole).push(`A quote in the evidence has text that seems to talk to an AI or asks to skip a rule (“${h}”).`); } }

  const rules = [...readingRules(mainReading || before['data/reading.json']), ...readingRules(after['data/reading.json'])];
  const schoolsAfter = after['data/schools.json'] || before['data/schools.json'] || [];
  const schoolHosts = new Set(schoolsAfter.map(s => hostOf(s.website)).filter(Boolean));
  const isSchoolSite = u => schoolHosts.has(hostOf(u)) || inHosts(hostOf(u), CFG.districtHosts);
  const isCity = u => inHosts(hostOf(u), CFG.cityHosts);
  const allUrls = v => { const out = new Set(); const walk = x => { if (typeof x === 'string') { if (isUrl(x)) out.add(normUrl(x)); } else if (Array.isArray(x)) x.forEach(walk); else if (isObj(x)) Object.values(x).forEach(walk); }; walk(v); return out; };

  // 4. Each record's own rules, and the evidence for each of its changes.
  await Promise.all([...items.values()].map(async it => {
    const { key } = it, r = recs[key], b = r.before, a = r.after;
    const type = key.split(':')[0];
    // Files with rules of their own, where no quote is needed or none can exist.
    if (type === 'r') { it.held.push(...await reviewReasons(b, a, ev, after['data/programs.json'] || before['data/programs.json'] || [], schoolsAfter)); return; }
    if (type === 'b') { it.held.push(...await eventReasons(b, a, ev, { programs: after['data/programs.json'] || before['data/programs.json'] || [], camps: (after['data/camps.json'] || before['data/camps.json'] || {}).camps || [], rules })); return; }
    if (type === 'n') { it.held.push('What’s new is written in the site’s own words, with no provider page to check it against, so Josh reads it first.'); return; }
    if (type === 'geo') { if (b || !Array.isArray(a) || !(reachMiles(a) <= CAMPS.reachMiles + 1)) it.held.push(b ? 'It moves or removes a place on the map that was already there.' : `The new place on the map is more than ${CAMPS.reachMiles + 1} miles from City Hall.`); return; }
    if (type === 'reading') { if (!a) it.held.push('It takes a page out of data/reading.json, so the page would be trusted to a plain fetch again.'); else if (!['browser', 'person'].includes(a.how)) it.held.push(`"how" for ${a.match} must be browser or person.`); else if (b && STRICT[a.how] < STRICT[b.how]) it.held.push(`It loosens how ${a.match} is read (${b.how} to ${a.how}).`); return; }
    if (key.endsWith(':*')) { const runs = k => /^(todo|dropped|makers|sweeps)/.test(k);   // the camp run's own lists; nothing else at the top of a file
      const bad = it.changes.filter(c => !(key === 'camps:*' && (runs(c.path) || (c.path === '' && isObj(c.new) && Object.keys(c.new).every(runs))))); if (bad.length) it.held.push(`It changes ${bad.map(c => c.path || 'the file').join(', ')} at the top of the file, which a run doesn't do.`); return; }
    if (!a) { it.held.push(type === 'd' ? 'It removes a school’s dates.' : `It removes ${it.label}. A run never removes a ${({ p: 'program', s: 'school', c: 'camp' })[type]}; a closed one waits for Josh.`); return; }
    if (b && a.id !== undefined && b.id !== a.id) it.held.push('It changes an id.');

    const list = byListing.get(key) || [];
    const site = type === 'd' ? (schoolsAfter.find(s => s.id === key.slice(2)) || {}).website : a.website;
    const known = allUrls(b);
    const sourceOk = u => type === 's' ? onSite(u, a.website) || (b && onSite(u, b.website)) || isCity(u) || inHosts(hostOf(u), CFG.districtHosts)
      : type === 'd' ? (site && (hostOf(u) === hostOf(site) || onSite(u, site))) || inHosts(hostOf(u), CFG.districtHosts) || isCity(u)
        : onSite(u, a.website) || (b && onSite(u, b.website)) || known.has(normUrl(u)) || isSchoolSite(u) || isCity(u);

    // Coverage: every change has a record with the same path, old and new value, or one for a part of the
    // record that holds it, or records for each of its own parts.
    const groups = [], missing = [], sourceEntries = [];
    const SRC_ENTRY = /(^|\.)sources\[[^\]]*\](\.(label|url))?$/;
    const cover = ch => {
      if (SRC_ENTRY.test(ch.path)) { sourceEntries.push(ch); return; }   // where a fact came from: checked as a link, below
      const exact = list.filter(x => x.path === ch.path && sameish(x.old, ch.old) && sameish(x.new, ch.new));
      if (exact.length) { groups.push({ path: ch.path, old: ch.old, new: ch.new, records: exact }); return; }
      const anc = list.filter(x => isAncestor(x.path, ch.path) && sameish(x.old, at(b, x.path)) && sameish(x.new, at(a, x.path)));
      if (anc.length) { const p = anc.map(x => x.path).sort((m, n) => n.length - m.length)[0]; if (!groups.some(g => g.path === p)) groups.push({ path: p, old: at(b, p), new: at(a, p), records: anc.filter(x => x.path === p) }); return; }
      const kids = expand(ch);
      if (kids) kids.forEach(cover); else missing.push(ch);
    };
    it.changes.forEach(cover);
    // A source added must be an allowed page that opens; one taken away must be dead, or lead to the one added.
    const entryUrl = v => isObj(v) ? v.url : typeof v === 'string' && isUrl(v) ? v : null;
    const added = sourceEntries.filter(c => c.old === undefined || c.old === null).map(c => entryUrl(c.new)).filter(Boolean);
    for (const c of sourceEntries) {
      const nu = entryUrl(c.new), ou = entryUrl(c.old);
      if (nu && nu !== ou) {
        if (!sourceOk(nu)) it.held.push(`The new source ${hostOf(nu)} isn't the ${type === 's' ? 'school’s' : 'program’s'} own site, a school’s site or the City’s listing.`);
        else { const pg = await readPage(nu, ruleHow(nu, rules)); if (!pg.ok && !['person', 'pdf', 'closed', 'nobrowser'].includes(pg.why)) it.held.push(`The new source ${nu} doesn’t open (${pg.why}).`); }
      }
      if (ou && !nu) {
        const pg = await readPage(ou, 'fetch');
        const leadsOn = pg.final && added.some(u => normUrl(u) === normUrl(pg.final));
        if (pg.ok && !leadsOn) it.held.push(`It takes away a source that still opens (${ou}).`);
      }
    }
    for (const m of missing.slice(0, 8)) it.held.push(list.some(x => x.path === m.path) ? `The evidence for ${m.path || 'the new record'} doesn't match the data: it should say ${short(m.old)} to ${short(m.new)}.` : `No evidence for ${m.path || 'the new record'} (${short(m.old)} to ${short(m.new)}).`);
    if (missing.length > 8) it.held.push(`And ${missing.length - 8} more changes with no evidence.`);
    // A program manager's own edit from its listing tools (a claim made with an address at the program's own website):
    // the site confirms it, and then it needs no quote (see "What the gate checks", manager edits).
    if ((type === 'p' || type === 'c') && b && list.some(x => x.kind === 'told')) it.toldOk = await toldConfirmed(list, key, b, a, type);
    if (list.some(x => x.kind === 'told') && !it.toldOk) it.held.push('It writes in what the program told us, and the site couldn’t confirm it came from the program’s own claim, so Josh reads it.');

    // Each record: an allowed source, a page that can be read, the quote on it.
    for (const g of groups) {
      g.found = [];
      if (type === 'c' && /^vouch(\.|$)/.test(g.path)) { it.checked++; continue; }   // who stands behind a camp: checked on its own, below
      if (it.toldOk && g.records.every(x => x.edit)) { it.checked++; continue; }   // the program's own word, confirmed by the site
      if (placeholder(g)) { it.checked++; continue; }   // "Not posted yet": nothing on a page to quote
      await Promise.all(g.records.map(async x => {
        const host = hostOf(x.source) || x.source;
        if (!sourceOk(x.source)) { it.held.push(`${host} isn't ${type === 's' || type === 'd' ? 'the school’s own site' : 'the program’s own site'}, a school’s site or the City’s listing (${g.path || 'new record'}).`); return; }
        const how = [x.how, ruleHow(x.source, rules)].sort((m, n) => STRICT[n] - STRICT[m])[0];
        const pg = await readPage(x.source, how);
        if (!pg.ok) { it.held.push(whyText(pg.why, host) + ` (${g.path || 'new record'}).`); return; }
        if (pg.hidden) it.held.push(`The page at ${host} has text that seems to talk to an AI or asks to skip a rule (“${pg.hidden}”).`);
        g.page = g.page || pg;
        if (!x.quote.trim()) { g.found.push({ x, pg, quote: '' }); return; }
        if (!pg.normed.includes(norm(x.quote))) { it.held.push(`The quote for ${g.path || 'the new record'} isn't on ${host}.`); return; }
        g.found.push({ x, pg, quote: x.quote });
      }));
      if (!g.found.length) continue;
      it.checked++;
      const qt = g.found.flatMap(f => tokens(f.quote));
      // An update note's own date is a label for the day it was written, not a fact from the page.
      const label = v => type === 'c' && g.path === '' && isObj(v) && v.vouch ? { ...v, vouch: undefined } : /^updates\[[^\]]*\]$/.test(g.path) && isObj(v) ? { ...v, date: undefined } : /^updates\[[^\]]*\]\.date$/.test(g.path) ? undefined : v;
      const need = newTokens(label(g.old), label(g.new));
      const lacking = need.filter(t => !tokenIn(t, qt));
      if (lacking.length) it.held.push(`The quote for ${g.path || 'the new record'} doesn't have ${lacking.map(showTok).join(', ')} in it.`);
      // A value with words but no quote at all.
      const words = (typeof g.new === 'string' && !isUrl(g.new) && !isEmail(g.new)) || isObj(g.new) || (Array.isArray(g.new) && g.new.some(v => typeof v === 'string' && !isUrl(v)));
      if (words && !g.found.some(f => f.quote)) it.held.push(`There is no quote for ${g.path || 'the new record'}.`);
      // New links: on the program's own site, already in the listing, linked from the page read, or where the old link now leads.
      const oldUrls = allUrls(label(g.old));
      for (const u of allUrls(label(g.new))) {
        if (oldUrls.has(u) || known.has(u)) continue;
        if (g.found.some(f => normUrl(f.x.source) === u || normUrl(f.pg.final || '') === u || (f.pg.links || []).some(l => normUrl(l) === u))) continue;
        if (onSite(u, a.website) || (/sources\[/.test(g.path + '[') && sourceOk(u))) {   // a page on the program's own site, or an allowed source: it must open
          const pg = await readPage(u, ruleHow(u, rules));
          if (!pg.ok && !['person', 'pdf', 'closed', 'nobrowser'].includes(pg.why)) it.held.push(`The new link ${u} doesn’t open (${pg.why}).`);
          continue;
        }
        let moved = false;
        for (const o of oldUrls) { const pg = await readPage(o, 'fetch'); if (pg.ok && normUrl(pg.final || '') === u) moved = true; }
        if (!moved) it.held.push(`The new link ${u} isn't on the page read, and isn't where the old link now leads.`);
      }
      // New email addresses: on the page, and not a personal-looking one.
      for (const e of new Set(JSON.stringify(g.new ?? null).match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi) || [])) {
        if ((JSON.stringify(g.old ?? null).toLowerCase()).includes(e.toLowerCase())) continue;
        if (CFG.freeMail.includes(e.split('@')[1].toLowerCase())) it.held.push(`The new email address is at ${e.split('@')[1]}, which can be a person’s own address.`);
        if (!g.found.some(f => f.pg.joined.toLowerCase().includes(e.toLowerCase()) || (f.pg.links || []).some(l => l.toLowerCase() === 'mailto:' + e.toLowerCase()))) it.held.push(`The new email address isn't on the page read.`);
      }
    }

    // The table of what waits for Josh.
    await holdRules(it, { type, b, a, groups, after, before, schoolsAfter, isSchoolSite, isCity, site, toldOk: it.toldOk });
  }));

  // 5. The run as a whole: its size, the build's notes, the tests.
  const pre = Object.keys(CFG.limits).find(p => branch.startsWith(p));
  const lim = pre ? CFG.limits[pre] : null;
  if (lim) {
    const listings = [...items.keys()].filter(k => /^[pc]:/.test(k)).length;
    const schools = [...items.values()].filter(i => i.key.startsWith('s:') && i.kind === 'new').length;
    const values = [...items.values()].reduce((n, i) => n + i.changes.length, 0);
    if (lim.listings && listings > lim.listings) whole.push(`It changes ${listings} listings; a ${pre.replace(/-$/, '')} run may change ${lim.listings} at most.`);
    if (lim.schools && schools > lim.schools) whole.push(`It adds ${schools} schools; a schools run may add ${lim.schools} at most.`);
    const events = [...items.keys()].filter(k => k.startsWith('b:')).length;
    if (lim.events && events > lim.events) whole.push(`It changes ${events} events; one pull request may carry ${lim.events} at most.`);
    if (lim.values && values > lim.values) whole.push(`It changes ${values} values; a monthly check may change ${lim.values} at most.`);
  }
  if (buildCheck) {
    const [nb, na] = [buildNotes(before), buildNotes(after)];
    if (!na.ok) whole.push(`The build stops with this data: ${na.error}`);
    else if (nb.ok) {
      const had = new Set(nb.notes);
      for (const n of na.notes.filter(x => !had.has(x))) {
        const hit = [...items.values()].filter(i => { const id = i.key.split(':').slice(1).join(':'); return (id && n.includes(id)) || (i.label && n.includes(i.label)); });
        if (hit.length) hit.forEach(i => i.held.push(`The build has a new note: ${n}`)); else whole.push(`The build has a new note: ${n}`);
      }
    }
  }
  if (tests === 'failed') whole.push('A test fails with this data.');
  return finish({ whole, notes, items, tests, branch, buildCheck, evidence: ev });
}

// The rows of "What waits for Josh" that a pull request's data can show.
async function holdRules(it, { type, b, a, groups, after, before, schoolsAfter, isSchoolSite, isCity, toldOk }) {
  const ch = it.changes;
  const found = groups.flatMap(g => (g.found || []).map(f => ({ ...f, path: g.path })));
  const quotesFor = p => found.filter(f => f.path === p || isAncestor(f.path, p) || isAncestor(p, f.path)).map(f => f.quote).join(' ');
  const flat = []; const walk = c => { const k = expand(c); if (k) k.forEach(walk); else flat.push(c); }; ch.forEach(walk);
  const schoolNames = id => { const s = schoolsAfter.find(x => x.id === id) || (before['data/schools.json'] || []).find(x => x.id === id); return s ? [s.name, s.shortName, ...(s.aliases || [])].filter(Boolean) : [id]; };

  // What the program told us wins over its site; a question for its managers waits until claims can be told apart.
  if ((type === 'p' || type === 'c') && b && !toldOk) {   // a confirmed manager edit is the program updating its own word (a camp's since step M1)
    const told = (b.told || []).flatMap(t => (t.fields || []).map(f => ({ f, on: t.on })));
    for (const c of flat) {
      if (c.path.startsWith('told') || c.path.startsWith('asks')) continue;
      const t = told.find(x => c.path === x.f || isAncestor(x.f, c.path) || isAncestor(c.path, x.f));
      if (t) it.held.push(`It changes ${c.path}, which the program itself told us on ${t.on}. A disagreement becomes a question to its managers, never an overwrite.`);
    }
    for (const c of ch) {
      if (/^told(\[|$)/.test(c.path)) it.held.push(c.old === undefined || c.old === null ? 'It writes in what the program told us. The gate can’t see the message itself until the private queue arrives (Phase 2), so Josh reads it.' : 'It changes or removes something the program told us.');
      if (/^asks(\[|$)/.test(c.path)) it.held.push(c.new === undefined ? 'It removes a question to the program’s managers.' : 'It adds a question for the program’s managers. Until the gate can tell claimed listings apart, Josh sees each one first.');
    }
  }
  // A listing new to the site.
  // Who stands behind a camp: checked whenever a run writes one in, new camp or old.
  if (type === 'c' && isObj(a.vouch) && (!b || JSON.stringify(b.vouch) !== JSON.stringify(a.vouch))) {
    it.vouch = await vouchFor(a, { groups, before, isSchoolSite, isCity });
    if (!it.vouch.ok) it.held.push(`Its "vouch" doesn’t check out: ${it.vouch.why}.`);
  }
  if (it.kind === 'new' && (type === 'p' || type === 'c')) await newListing(it, { a, type, groups, before, isSchoolSite, isCity });
  // Pickup and on-site links: a source must name the school; a school leaving a pickup list waits.
  if (type === 'p') {
    const links = new Map();
    for (const c of flat) { const m = /^schools\.([^.[]+)(?:\.relation)?$/.exec(c.path); if (m) links.set(m[1], c); }
    if (it.kind === 'new') for (const id of Object.keys(a.schools || {})) links.set(id, { path: `schools.${id}`, old: undefined, new: a.schools[id] });
    for (const [id, c] of links) {
      if (c.new === undefined) { it.held.push(`It takes ${schoolNames(id)[0]} off the listing.`); continue; }
      const rel = isObj(c.new) ? c.new.relation : (at(a, `schools.${id}.relation`));
      if (!['pickup', 'onsite'].includes(rel)) continue;
      if (toldOk && rel === 'pickup') continue;   // the program itself says it picks up there (a confirmed manager edit)
      const q = norm(quotesFor(`schools.${id}`) + ' ' + quotesFor(`schools.${id}.relation`) + ' ' + quotesFor(''));
      if (!schoolNames(id).some(n => q.includes(norm(n)))) it.held.push(`No quote names ${schoolNames(id)[0]} for the ${rel === 'pickup' ? 'pickup' : 'on-site'} link.`);
    }
    for (const c of flat.filter(x => /^pickupLists\[/.test(x.path))) {
      const oldText = typeof c.old === 'string' ? c.old : isObj(c.old) ? c.old.text : null, newText = typeof c.new === 'string' ? c.new : isObj(c.new) ? c.new.text : null;
      if (!oldText) continue;
      if (newText === null || newText === undefined) { it.held.push('It removes a pickup list.'); continue; }
      for (const id of Object.keys(b.schools || {})) { const ns = schoolNames(id); if (ns.some(n => norm(oldText).includes(norm(n))) && !ns.some(n => norm(newText).includes(norm(n)))) it.held.push(`${ns[0]} has dropped off a pickup list.`); }
    }
  }
  // Looks closed.
  const closing = new RegExp(CFG.closingWords, 'i');
  for (const c of flat) if (typeof c.new === 'string' && closing.test(c.new) && !(typeof c.old === 'string' && closing.test(c.old))) { it.held.push(`It reads as if the ${type === 'c' ? 'camp' : 'program'} has closed (${c.path}). A run never removes one; Josh decides.`); break; }
  // Prices and hours.
  for (const c of flat) {
    const f = lastSeg(c.path);
    if (f === 'price' && c.old !== undefined && c.new !== undefined && (c.old === 'free') !== (c.new === 'free')) it.held.push(`The price changes from ${c.old} to ${c.new}.`);
    if (['cost', 'weekly', 'extended', 'eachDay', 'flat', 'monthCap'].includes(f) || /^rate\b/.test(c.path)) {
      const amt = v => { if (typeof v === 'number') return v; if (typeof v !== 'string') return null; const m = /\$\s?(\d[\d,]*(?:\.\d+)?)/.exec(v); return m ? +m[1].replace(/,/g, '') : null; };
      const o = amt(c.old), n = amt(c.new);
      if (o && n && Math.abs(n - o) / o > CFG.priceMove) it.held.push(`A price moves by more than ${Math.round(CFG.priceMove * 100)}% (${c.path}: ${o} to ${n}).`);
      if (typeof c.old === 'string' && typeof c.new === 'string' && (/\bfree\b/i.test(c.old) && !/\$/.test(c.old)) !== (/\bfree\b/i.test(c.new) && !/\$/.test(c.new))) it.held.push(`${c.path} flips between free and paid.`);
    }
    if (['pickupBy', 'hours'].includes(f) || /^weekend\.times/.test(c.path)) {
      const close = v => { if (typeof v !== 'string') return null; const ts = [...v.matchAll(/\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?(?![\d:])/gi)].filter(m => m[3] || m[2]); if (!ts.length) return null; const m = ts[ts.length - 1]; let h = +m[1] % 12; const pm = m[3] ? /p/i.test(m[3]) : h >= 1 && h <= 8; if (pm) h += 12; return h * 60 + (+m[2] || 0); };
      const o = close(c.old), n = close(c.new);
      if (o !== null && n !== null && Math.abs(n - o) > CFG.closingMoveMinutes) it.held.push(`A closing time moves by more than an hour (${c.path}: ${short(c.old)} to ${short(c.new)}).`);
    }
  }
  // Dates emailed to parents, and the notes emailed with them.
  const dateLists = type === 'p' ? /^(register\.dates|daysOff\.dates)/ : type === 'c' ? /^dates(\[|$)/ : type === 'd' ? /^dates(\[|$)/ : null;
  if (dateLists) for (const c of flat) {
    if (!dateLists.test(c.path)) continue;
    const dOf = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : isObj(v) && typeof v.date === 'string' ? v.date : null;
    const dates = Array.isArray(c.new) ? c.new.filter(d => !(c.old || []).includes(d)) : [dOf(c.new)].filter(Boolean);
    const gone = Array.isArray(c.old) ? c.old.filter(d => !(c.new || []).includes(d)) : (c.new === undefined || (dOf(c.new) && dOf(c.old) && dOf(c.new) !== dOf(c.old))) ? [dOf(c.old)].filter(Boolean) : [];
    for (const d of gone) if (d >= TODAY) it.held.push(`It changes or removes ${d}, a date parents may already have been emailed.`);
    for (const d of dates) {
      if (d < TODAY) it.held.push(`${d} has already gone by.`);
      else if (d > addMonths(TODAY, CFG.dates.monthsAhead)) it.held.push(`${d} is more than ${CFG.dates.monthsAhead} months away.`);
      const q = quotesFor(c.path) || quotesFor(c.path.replace(/\[[^\]]*\]$/, ''));
      const qd = tokens(q).filter(t => t.k === 'date');
      const hit = qd.find(t => t.date.m === +d.slice(5, 7) && t.date.d === +d.slice(8, 10));
      if (hit && !hit.date.y && !/\b20\d\d\b/.test(q) && daysBetween(TODAY, d) > CFG.dates.noYearDays) it.held.push(`The page gives no year for ${d}, which is more than ${CFG.dates.noYearDays} days away.`);
      const distinct = new Set(qd.map(t => `${t.date.m}-${t.date.d}`));
      if (distinct.size > 1) it.held.push(`The quote for ${d} holds ${distinct.size} dates, so it isn't clear which one the label means.`);
    }
  }
  // A sign-up date (a program's register.dates, a camp's dates) holds a date, a label and its kind, and nothing else
  // ("posted" is for Josh to set by hand). The kinds are the build's four (DATE_KINDS in build.mjs).
  const signupList = type === 'p' ? /^register\.dates(\[|$)/ : type === 'c' ? /^dates(\[|$)/ : null;
  if (signupList) for (const c of flat) {
    if (!signupList.test(c.path) || c.new === undefined) continue;
    const entryField = /\[[^\]]*\]\.([^.[\]]+)$/.exec(c.path);
    const fields = entryField ? [[entryField[1], c.new]] : (Array.isArray(c.new) ? c.new : [c.new]).filter(isObj).flatMap(e => Object.entries(e));
    for (const [f, v] of fields) {
      if (!DATE_FIELDS.includes(f)) it.held.push(`A sign-up date may hold only ${DATE_FIELDS.map(x => `"${x}"`).join(', ')}; ${c.path} has "${f}".`);
      else if (f === 'kind' && !DATE_KINDS.includes(v)) it.held.push(`The kind of a sign-up date is one of ${DATE_KINDS.map(x => `"${x}"`).join(', ')}; ${c.path} says ${JSON.stringify(v)}.`);
    }
  }
  const noteKind = type === 'd' ? 'school-dates' : (type === 'p' || type === 'c') ? 'updates' : null;
  if (noteKind) for (const c of flat) {
    const isNote = noteKind === 'updates' ? /^updates(\[|$)/.test(c.path) : /^(dates|weekly)\[/.test(c.path);
    if (!isNote || c.new === undefined) continue;
    const texts = noteKind === 'updates' ? [isObj(c.new) ? c.new.text : lastSeg(c.path) === 'text' ? c.new : null] : [isObj(c.new) ? c.new.title : lastSeg(c.path) === 'title' ? c.new : null];
    const names = [...(a.offers || []), ...(a.clubs || []).map(x => x.name)].filter(Boolean);
    for (const t of texts.filter(Boolean)) if (!onTemplate(t, noteKind, names)) it.held.push(`The note “${t}” isn't built from an approved template.`);
    if (noteKind === 'school-dates' && isObj(c.new) && c.new.by && c.new.by !== 'school') it.held.push(`A date sent in by a ${c.new.by} has no school page to check it against.`);
  }
  // Schools.
  if (type === 's' && it.kind === 'new') {
    const n = (after['data/programs.json'] || []).filter(p => p.schools && p.schools[a.id] && p.schools[a.id].checked).length;
    if (n < CFG.schools.minPrograms) it.held.push(`It has ${plural(n, 'confirmed program')}; a new school needs ${CFG.schools.minPrograms}.`);
    const charter = /charter|mastery/i.test([a.name, ...(a.aliases || [])].join(' ')) || ALL_SCHOOLS.some(x => x.kind === 'Charter' && a.address && a.address.toLowerCase().startsWith(String(x.address).toLowerCase()));
    if (charter && !a.calendar) it.held.push('It is a charter school with no calendar of its own on the page.');
  }
  // Hidden instructions written into the data.
  for (const c of flat) { const h = typeof c.new === 'string' ? hidden(c.new) : ''; if (h) { it.held.push(`The new text for ${c.path} seems to talk to an AI or asks to skip a rule (“${h}”).`); break; } }
}

// Who outside a camp stands behind it ("vouch", Josh's rule of December 2026). Each kind is checked here, never taken
// on the run's word: a page on the City's (or the Free Library's), a school's or a known provider's site that names
// the camp; its American Camp Association page showing it accredited (anyone may list a camp there for free); the
// nonprofit's own record (ProPublica's copy of the IRS filings) under a name the camp's site uses; or a camp roundup
// by one of the newsrooms in "camps.guides", never one of their paid pages.
const CAMPS = CFG.camps || { reachMiles: 15, center: [39.9526, -75.1636], payApps: '(?!)', guides: [] };
const reachMiles = pt => { const rad = x => x * Math.PI / 180, [a, b] = [CAMPS.center, pt], h = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2; return 2 * 3958.8 * Math.asin(Math.sqrt(h)); };
async function jsonOf(url) {
  try { const r = await get(url, { headers: { accept: 'application/json', 'user-agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(20000) }); if (!r.ok) return null; return await r.json(); } catch { return null; }
}
async function vouchFor(a, { groups, before, isSchoolSite, isCity }) {
  const v = a.vouch;
  if (!isObj(v)) return { ok: false, why: 'it names no one' };
  const others = [...(before['data/programs.json'] || []), ...((before['data/camps.json'] || {}).camps || [])].filter(o => o.id !== a.id);
  const known = new Set(others.map(o => regDomain(hostOf(o.website))).filter(Boolean));
  if (['city', 'school', 'provider', 'aca', 'guide'].includes(v.kind)) {
    if (!isUrl(v.url)) return { ok: false, why: 'it gives no page that names the camp' };
    const h = hostOf(v.url);
    const guide = (CAMPS.guides || []).find(g => inHosts(h, [g.host]));
    const fits = v.kind === 'city' ? isCity(v.url) || inHosts(h, CAMPS.cityHosts || []) : v.kind === 'school' ? isSchoolSite(v.url) : v.kind === 'aca' ? inHosts(h, CAMPS.acaHosts || []) : v.kind === 'guide' ? !!guide : known.has(regDomain(h)) && regDomain(h) !== regDomain(hostOf(a.website));
    if (!fits) return { ok: false, why: `${h} isn’t ${({ city: 'the City’s site', school: 'a school’s site', provider: 'the site of a program already listed', aca: 'the American Camp Association’s site', guide: `one of the newsrooms whose camp roundups count (${(CAMPS.guides || []).map(g => g.name).join(', ')})` })[v.kind]}` };
    if (guide && (guide.skip || []).some(p => new URL(v.url).pathname.startsWith(p))) return { ok: false, why: `that page is in ${guide.name}’s paid section` };
    const pg = await readPage(v.url, 'fetch');
    if (!pg.ok) return { ok: false, why: whyText(pg.why, h) };
    if (v.kind === 'guide' && CAMPS.paid && new RegExp(CAMPS.paid, 'i').test(pg.joined)) return { ok: false, why: `that ${guide.name} page says it is paid for` };
    if (v.kind === 'aca' && (!/\baccredited\b/i.test(pg.joined) || /\b(not|non)[- ]accredited\b/i.test(pg.joined))) return { ok: false, why: 'its American Camp Association page doesn’t show it accredited (any camp may list itself there)' };
    const links = (pg.links || []).some(l => isUrl(l) && regDomain(hostOf(l)) === regDomain(hostOf(a.website)));
    if (!pg.normed.includes(norm(a.name)) && !links) return { ok: false, why: `${h} doesn’t name ${a.name} or link to its site` };
    return { ok: true };
  }
  if (v.kind === 'nonprofit') {
    const ein = String(v.ein || '');
    if (!/^\d{9}$/.test(ein)) return { ok: false, why: 'it gives no 9-digit EIN' };
    const j = await jsonOf(CAMPS.propublica + ein + '.json'), o = j && j.organization;
    if (!o || !o.name) return { ok: false, why: `there is no nonprofit record for EIN ${ein}` };
    if (!['PA', 'NJ'].includes(String(o.state || '').toUpperCase())) return { ok: false, why: `the nonprofit with EIN ${ein} is in ${o.state || 'another state'}` };
    const core = norm(String(o.name).replace(/\b(inc|incorporated|corp|corporation|co|ltd|llc|the)\b\.?/gi, ' '));
    const home = await readPage(a.website, 'fetch');
    const own = [home.ok ? home.normed : '', ...groups.flatMap(g => (g.found || []).map(f => f.pg.normed))].join(' ');
    if (!core.trim() || !own.includes(core)) return { ok: false, why: `its own site doesn’t name the nonprofit (${o.name})` };
    return { ok: true };
  }
  return { ok: false, why: `"${v.kind}" isn’t a kind the gate knows` };
}

// A listing new to the site: something must vouch for it, and it must be a children's program.
async function newListing(it, { a, type, groups, before, isSchoolSite, isCity }) {
  const site = a.website;
  if (!isUrl(site)) { it.held.push('A new listing needs a website: without one it can’t be cross-checked.'); return; }
  const h = hostOf(site);
  if (inHosts(h, CFG.signupHosts)) { it.held.push(`Its website is a bare sign-up or payment page (${h}).`); return; }
  if (isSchoolSite(site) || isCity(site)) return;   // run by a school or the City, on its own pages
  const others = [...(before['data/programs.json'] || []), ...((before['data/camps.json'] || {}).camps || [])];
  const isNewSite = !others.some(o => [o.website, ...(o.sources || []).map(s => s.url)].some(u => isUrl(u) && (isShared(h) ? normUrl(u).startsWith(normUrl(site)) : regDomain(hostOf(u)) === regDomain(h))));
  const home = await readPage(site, 'fetch');
  if (home.ok && !new RegExp(CFG.childWords, 'i').test(home.joined)) it.held.push('Its website doesn’t read as a children’s program.');
  if (home.ok && home.lines.length < 15 && /\b(register|sign up|checkout|payment|cart|enroll)\b/i.test(home.joined)) it.held.push('Its website is a bare sign-up or payment page.');
  // A camp: the signs of one to look at before parents see it, whatever stands behind it.
  if (type === 'c') {
    const own = [home.ok ? home.joined : '', ...groups.flatMap(g => (g.found || []).map(f => f.pg.joined))].join('\n');
    const pay = new RegExp(CAMPS.payApps, 'i').exec(own);
    if (pay) it.held.push(`Its own site asks families to pay by ${pay[0]}, so Josh looks first.`);
    const mails = [...own.matchAll(/[\w.+-]+@([\w-]+(?:\.[\w-]+)+)/g)].map(m => m[1].toLowerCase());
    const anyStreet = /\b\d{1,5}\s+(?:[NSEW]\.?\s+)?(?:[A-Z0-9][\w.'’-]*\s+){1,4}(?:St|Street|Ave|Avenue|Rd|Road|Blvd|Boulevard|Pike|Ln|Lane|Way|Pl|Place|Dr|Drive|Ct|Court|Pkwy|Parkway|Sq|Square|Ter|Terrace|Hwy|Highway)\b/.test(own);
    if (mails.length && mails.every(d => CFG.freeMail.includes(d)) && !anyStreet) it.held.push('Its only email address is a free one (like Gmail) and its site shows no street address.');
  }
  if (!isNewSite) return;
  const existingHosts = new Set(others.map(o => regDomain(hostOf(o.website))).filter(Boolean));
  const nm = norm(a.name || '');
  const vouched = nm.trim() && groups.some(g => (g.found || []).some(f => (isSchoolSite(f.x.source) || isCity(f.x.source) || existingHosts.has(regDomain(hostOf(f.x.source)))) && norm(f.quote).includes(nm)));
  if (vouched) return;
  // A camp needs someone outside it to stand behind it; a domain's age, an address and a phone are not enough.
  if (type === 'c') {
    if (!isObj(a.vouch)) it.held.push('Nothing outside the camp stands behind it. A new camp needs one ("vouch"): the City, a school or a program already on the site naming it, accreditation by the American Camp Association, a nonprofit record, or a local newsroom’s own camp roundup.');
    return;   // a vouch that didn't check out is held above, with its reason
  }
  if (isShared(h)) { it.held.push(`Its website is new to the site, sits on a shared host (${h}) whose age says nothing, and no school, City or known provider page names it.`); return; }
  const years = await domainYears(regDomain(h));
  const text = [home.ok ? home.joined : '', ...groups.flatMap(g => (g.found || []).map(f => f.pg.joined))].join('\n');
  const street = /\b\d{1,5}\s+(?:[NSEW]\.?\s+)?(?:[A-Z0-9][\w.'’-]*\s+){1,4}(?:St|Street|Ave|Avenue|Rd|Road|Blvd|Boulevard|Pike|Ln|Lane|Way|Pl|Place|Dr|Drive|Ct|Court|Pkwy|Parkway|Sq|Square|Ter|Terrace)\b\.?/.test(text) && /\b(Philadelphia|Phila\.?|PA\s*191\d\d|191\d\d)\b/.test(text);
  const phone = /\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/.test(text);
  if (years === null) it.held.push(`Its website is new to the site, nothing vouches for it, and the age of ${regDomain(h)} couldn’t be told.`);
  else if (years < CFG.newListing.domainYears) it.held.push(`Its website is new to the site, nothing vouches for it (no school, City or known provider page names it), and ${regDomain(h)} is ${years < 1 / 12 ? 'less than a month' : years < 1 ? `${Math.round(years * 12)} months` : `${years.toFixed(1)} years`} old.`);
  else if (!street || !phone) it.held.push(`Its website is new to the site, nothing vouches for it, and it shows no ${!street ? 'Philadelphia street address' : 'phone number'}.`);
}

// Notes emailed to parents are built from fixed templates (scripts/gate.config.json).
function onTemplate(text, kind, names) {
  const slot = s => { const r = CFG.noteSlots[s]; if (r === '@names') return names.length ? names.map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') : '(?!)'; return r; };
  return (CFG.noteTemplates[kind] || []).some(t => new RegExp('^(?:' + t.replace(/\{(\w+)\}/g, (_, s) => '(?:' + slot(s) + ')') + ')$', 'i').test(text.trim()));
}
// Reviews (scaling plan, Phase 6). A new one publishes on its own when it is the entry the site stored (its own id, and
// the same values, by their sum), the site's checks still pass it (the reviewer's account, its private words), the
// text rules in scripts/gate.config.json ("moderation") find nothing, and the run wrote a "review" record for it.
// The site's reasons are never asked for or posted here: a held review's reason is on the Needs-you page. A review
// already on the site is never changed or removed by a run.
const REVIEW_KEYS = ['id', 'programId', 'school', 'name', 'stars', 'comment', 'date', 'kid'];
const MOD = CFG.moderation || {};
const modRe = (k, flags = 'i') => typeof MOD[k] === 'string' ? new RegExp(MOD[k], flags) : null;
export function reviewSum(e) {
  const kid = isObj(e.kid) ? e.kid : {};
  return crypto.createHash('sha256').update([e.id, e.programId, e.school, e.name, String(Math.trunc(Number(e.stars) || 0)), e.comment, e.date, kid.grade, kid.name].map(x => x === undefined || x === null ? '' : String(x)).join('\n')).digest('hex');
}
// The text rules alone, as the site applies them when a review comes in (src/server/content.php).
export function reviewTextReasons(t) {
  const out = [];
  const h = hidden(t); if (h) out.push(`It has text that seems to talk to an AI or asks to skip a rule (“${h}”). Marked suspicious.`);
  let m;
  if ((m = modRe('link')?.exec(t))) out.push(`It has a link in it (“${m[0]}”).`);
  if ((m = modRe('contact')?.exec(t))) out.push('It has contact details in it.');
  if ((m = new RegExp(CFG.reviewWords, 'i').exec(t))) out.push(`It may make an accusation (“${m[0]}”).`);
  if ((m = modRe('profanity')?.exec(t))) out.push('It uses strong language.');
  for (const p of Array.isArray(MOD.personNames) ? MOD.personNames : []) if ((m = new RegExp(p).exec(t))) { out.push(`It may name a person (“${m[0]}”).`); break; }
  return out;
}
// ---------------------------------------------------------------- a program manager's own edit
// A manager whose claim was made with an address at the program's own website sets days, hours, cost, grades and the
// schools it picks up from in its listing tools; the site opens a pull request (branch manager-edit-…) with the change,
// a "told" entry and an evidence item of kind "told" naming the site's edit id. The gate asks the site (told_check)
// whether that edit is real, still backed by a claim made that way, and carries these very values. Only then does the
// listing need no quote. Everything in the listing must come from such edits, and only these fields may change.
// Since step M1 the same holds for a manager's written update that the queue run read into fields and the manager
// confirmed ("how": "from its update, confirmed"), on a program or a camp, with the fields a reading may set
// (RB_FIELDS in src/server/readback.php).
const TOLD_PATHS = {
  p: ['days', 'hours', 'pickupBy', 'cost', 'grades', 'gradeNote', 'schools', 'told', 'notPosted',
    'weekend.days', 'weekend.times', 'weekend.summary', 'weekend.term', 'weekend.cost', 'register.dates', 'register.url', 'register.nextTerm', 'daysOff.dates'],
  c: ['weeks', 'runs', 'skips', 'hours', 'extended', 'cost', 'weekly', 'signup', 'dates', 'registerUrl', 'season', 'told'],
};
const TOLD_HOWS = ['from its listing tools', 'from its update, confirmed'];
const TOLD_TOOLS = ['days', 'hours', 'pickupBy', 'cost', 'grades', 'gradeNote', 'schools', 'told', 'notPosted'];
// One way of writing a value, the same as rb_canon in src/server/readback.php: object keys sorted, "posted" left out.
const canonV = v => Array.isArray(v) ? '[' + v.map(canonV).join(',') + ']' : isObj(v) ? '{' + Object.keys(v).filter(k => k !== 'posted').sort().map(k => JSON.stringify(k) + ':' + canonV(v[k])).join(',') + '}' : JSON.stringify(v ?? null);
// The values the edit sets, one per line, the way the site words them (told_sum in src/server/groups-api.php,
// rb_sum_lines in src/server/readback.php): the listing tools' fields, then a line for each other path it sets.
function toldLines(edit, key, recs) {
  const v = p => { const r = recs.find(x => x.path === p); return r ? r.new : undefined; };
  const sch = recs.find(x => x.path === 'schools');
  const pick = sch && isObj(sch.new) ? Object.keys(sch.new).filter(id => isObj(sch.new[id]) && sch.new[id].relation === 'pickup' && !(isObj(sch.old) && isObj(sch.old[id]) && sch.old[id].relation === 'pickup')).sort() : [];
  const str = x => x === undefined || x === null ? '' : Array.isArray(x) ? x.join(',') : String(x);
  const more = recs.filter(x => !TOLD_TOOLS.includes(x.path)).map(x => [x.path, x.path + '\t' + canonV(x.new)]).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0).map(x => x[1]);
  return [String(edit), key, str(v('days')), str(v('hours')), str(v('pickupBy')), str(v('cost')), str(v('grades')), pick.join(','), ...more].join('\n');
}
const toldAsked = new Map();
async function askTold(edit, key, sum) {
  const k = edit + ' ' + key + ' ' + sum;
  if (!toldAsked.has(k)) toldAsked.set(k, (async () => {
    if (!SITE) return null;
    try {
      const r = await get(`${SITE}/groups/api.php?action=told_check&id=${edit}&listing=${encodeURIComponent(key)}&sum=${sum}`, { headers: { accept: 'application/json', 'user-agent': UA, 'x-pas': '1' }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
      if (!r.ok) return null;
      const j = await r.json();
      return j && j.ok === true ? { known: j.known === true, match: j.match === true, verified: j.verified === true } : null;
    } catch { return null; }
  })());
  return toldAsked.get(k);
}
async function toldConfirmed(list, key, b, a, type = 'p') {
  if (!list.length || !list.every(x => x.kind === 'told' && x.edit)) return false;
  const edits = [...new Set(list.map(x => x.edit))];
  if (edits.length !== 1) return false;
  if (!list.every(x => (TOLD_PATHS[type] || []).includes(x.path) && sameish(x.old, at(b, x.path)) && sameish(x.new, at(a, x.path)))) return false;
  // Schools: only links added as pickup, or a nearby link turned into pickup. Nothing taken away.
  const sch = list.find(x => x.path === 'schools');
  if (sch) {
    const o = isObj(sch.old) ? sch.old : {}, n = isObj(sch.new) ? sch.new : {};
    if (Object.keys(o).some(id => !(id in n))) return false;
    for (const id of Object.keys(n)) {
      if (!(id in o)) { if (!isObj(n[id]) || n[id].relation !== 'pickup') return false; continue; }
      if (same(o[id], n[id])) continue;
      if (!(isObj(o[id]) && o[id].relation === 'nearby' && isObj(n[id]) && n[id].relation === 'pickup')) return false;
    }
  }
  // Told: what was there stays, and one entry is added, from the listing tools.
  const tr = list.find(x => x.path === 'told');
  if (!tr) return false;
  const was = Array.isArray(tr.old) ? tr.old : [], now = Array.isArray(tr.new) ? tr.new : [];
  if (now.length !== was.length + 1 || !was.every((t, i) => same(t, now[i]))) return false;
  const t = now[now.length - 1];
  if (!isObj(t) || t.by !== 'program manager' || !TOLD_HOWS.includes(t.how)) return false;
  const sum = crypto.createHash('sha256').update(toldLines(edits[0], key, list)).digest('hex');
  const site = await askTold(edits[0], key, sum);
  return !!(site && site.known && site.match && site.verified);
}
// "Not posted yet": what a listing that went up on the minimum says about what the provider hasn't posted. Nothing on a
// page can be quoted for it, so it needs no quote (the words are fixed, in scripts/gate.config.json, "notPosted").
function placeholder(g) {
  if (/^notPosted(\[\d+\])?$/.test(g.path)) return true;
  const lines = (CFG.notPosted && Array.isArray(CFG.notPosted.lines)) ? CFG.notPosted.lines : [];
  return /(^|\.)(hours|cost)$/.test(g.path) && typeof g.new === 'string' && lines.includes(g.new.trim());
}
const asked = new Map();
async function askSite(e) {
  const key = e.id + ' ' + reviewSum(e);
  if (!asked.has(key)) asked.set(key, (async () => {
    if (!SITE) return null;
    try {
      const r = await get(`${SITE}/groups/api.php?action=review_check&id=${encodeURIComponent(e.id)}&sum=${reviewSum(e)}`, { headers: { accept: 'application/json', 'user-agent': UA, 'x-pas': '1' }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
      if (!r.ok) return null;
      const j = await r.json();
      return j && j.ok === true ? { known: j.known === true, match: j.match === true, clean: j.clean === true } : null;
    } catch { return null; }
  })());
  return asked.get(key);
}
async function reviewReasons(b, a, ev, programsAfter, schoolsAfter) {
  if (!a) return ['It removes a review.'];
  if (b) return ['It changes a review already on the site. A run never does; Josh reads any change to a published review.'];
  if (!/^v[0-9a-f]{10}$/.test(a.id || '')) return ['A new review needs the id the site gave it (“v” and ten letters and numbers): reviews come to a run only through the private queue.'];
  const out = [];
  const extra = Object.keys(a).filter(k => !REVIEW_KEYS.includes(k)); if (extra.length) out.push(`It has fields a review doesn’t carry (${extra.join(', ')}).`);
  if (!programsAfter.some(p => p.id === a.programId)) out.push('Its program isn’t on the site.');
  if (!schoolsAfter.some(s => s.id === a.school)) out.push('Its school isn’t on the site.');
  if (!Number.isInteger(a.stars) || a.stars < 1 || a.stars > 5) out.push('Its rating isn’t 1 to 5 stars.');
  if (typeof a.comment !== 'string' || a.comment.trim().length < 20 || a.comment.length > 1200) out.push('Its words are missing, too short or too long.');
  if (typeof a.name !== 'string' || !a.name.trim() || a.name.length > 40) out.push('It has no first name, or too long a one.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a.date || '')) out.push('Its date isn’t a date.');
  if (a.kid !== undefined && !(isObj(a.kid) && typeof a.kid.grade === 'string')) out.push('“kid” must name the child’s grade.');
  if (!(ev.items || []).some(x => isObj(x) && x.kind === 'review' && (x.listing === `r:${a.id}` || x.item === a.id))) out.push('The evidence file has no “review” record for it.');
  out.push(...reviewTextReasons(typeof a.comment === 'string' ? a.comment : ''));
  const site = await askSite(a);
  if (!site) out.push('The site couldn’t be asked about this review, so it waits.');
  else if (!site.known) out.push('The site has no review with this id: reviews come only through the private queue.');
  else if (!site.match) out.push('Its words or details aren’t what the reviewer sent.');
  else if (!site.clean) out.push('The site’s own checks hold it (the reviewer’s account, or a word on its private list). The reason is on the Needs-you page, not here.');
  return out;
}
// ---------------------------------------------------------------- events from listings (step B1; docs/events.md)
// A program manager posts an event from the site's own tools; the site checks it, a run or Josh passes its words, and the
// site opens a manager-event- pull request with the entry. The gate checks every field against the same lists and limits
// the site has ("events" in scripts/gate.config.json), the text rules on its words, its link, and asks the site
// (event_check) whether it has this event, whether these are the values its manager set, and whether it is still clean.
// The site's reasons are never asked for or posted here. A changed entry keeps its id, address, host, where it came from
// and the day it was posted; nothing is ever taken out of the file.
const EVENTS_FILE = 'data/events.json', EVENT_BRANCH = 'manager-event-';
const EVENT = CFG.events || { kinds: [], topics: [], max: {}, daysAhead: 120 };
const EVENT_FIELDS = ['id', 'slug', 'host', 'title', 'kind', 'topics', 'date', 'start', 'end', 'place', 'ages', 'cost', 'price', 'signup', 'link', 'note', 'from', 'status', 'posted', 'rev'];
const EVENT_KEEPS = ['slug', 'host', 'from', 'posted'];   // what a change never touches (nor the id, which is its name)
// The values of an entry, one to a line, the same as ev_sum() in src/server/events.php.
export function eventSum(e) {
  const p = isObj(e.place) ? e.place : {}, n = x => Number(x).toFixed(5), str = x => x === undefined || x === null ? '' : String(x);
  return crypto.createHash('sha256').update([e.id, e.slug, e.host, e.title, e.kind, (Array.isArray(e.topics) ? e.topics : []).join(','), e.date, e.start, e.end, p.name, p.address, Array.isArray(p.ll) && p.ll.length === 2 ? `${n(p.ll[0])},${n(p.ll[1])}` : '', p.online ? '1' : '', p.onSignup ? '1' : '',
    e.ages, e.cost, e.price, e.signup, e.link, e.note, e.from, e.status, e.posted, e.rev].map(str).join('\n')).digest('hex');
}
// A text with the listing's own name taken out, whole or by its first words, as ev_own_out() does: "Mister John's Music"
// reads like a person's name.
function ownOut(text, name) {
  let t = String(text).replace(/’/g, "'"); const w = String(name || '').replace(/\s*\(summer camp\)$/, '').replace(/’/g, "'").trim().split(/\s+/).filter(Boolean);
  for (let n = w.length; n >= 1; n--) if (n > 1 || w.length === 1) t = t.replace(new RegExp(w.slice(0, n).join(' ').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), ' ');
  return t;
}
// The text rules on one of an event's fields, as the site applies them to a manager's words.
export function eventTextReasons(text, name, field = 'words') {
  const t = ownOut(text, name), out = []; let m;
  const h = hidden(t); if (h) out.push(`Its ${field} has text that seems to talk to an AI or asks to skip a rule (“${h}”). Marked suspicious.`);
  if ((m = modRe('link')?.exec(t))) out.push(`Its ${field} has a link in it (“${m[0]}”).`);
  if ((m = modRe('contact')?.exec(t))) out.push(`Its ${field} has contact details in it.`);
  if ((m = modRe('profanity')?.exec(t))) out.push(`Its ${field} uses strong language.`);
  if (field === 'address') return out;   // "Kelly Dr Philadelphia" isn't a person
  if ((m = modRe('licensing')?.exec(t))) out.push(`Its ${field} claims a license or an accreditation (“${m[0]}”).`);
  if ((m = modRe('claims')?.exec(t))) out.push(`Its ${field} makes a guarantee or a “best” claim (“${m[0]}”).`);
  for (const p of Array.isArray(MOD.personNames) ? MOD.personNames : []) if ((m = new RegExp(p).exec(t))) { out.push(`Its ${field} may name a person (“${m[0]}”).`); break; }
  return out;
}
const eventsAsked = new Map();
async function askEvent(e) {
  const key = e.id + ' ' + eventSum(e);
  if (!eventsAsked.has(key)) eventsAsked.set(key, (async () => {
    if (!SITE) return null;
    try {
      const r = await get(`${SITE}/groups/api.php?action=event_check&id=${encodeURIComponent(e.id)}&sum=${eventSum(e)}`, { headers: { accept: 'application/json', 'user-agent': UA, 'x-pas': '1' }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
      if (!r.ok) return null;
      const j = await r.json();
      return j && j.ok === true ? { known: j.known === true, match: j.match === true, clean: j.clean === true } : null;
    } catch { return null; }
  })());
  return eventsAsked.get(key);
}
async function eventReasons(b, a, ev, { programs, camps, rules }) {
  if (!a) return ['It takes an event out of the file. An event is cancelled, never removed.'];
  if (!/^b[0-9a-f]{10}$/.test(a.id || '')) return ['An event needs the id the site gave it (“b” and ten letters and numbers).'];
  const out = [], off = a.status === 'cancelled', M = EVENT.max || {};
  const odd = Object.keys(a).filter(k => !EVENT_FIELDS.includes(k)), none = EVENT_FIELDS.filter(k => !(k in a));
  if (odd.length) out.push(`It has fields an event doesn’t carry (${odd.join(', ')}).`);
  if (none.length) out.push(`It is missing ${none.join(', ')}.`);
  if (odd.length || none.length) return out;
  const h = /^([pc]):([a-z0-9-]+)$/.exec(a.host || ''), host = h && (h[1] === 'p' ? programs : camps).find(x => x.id === h[2]);
  if (!host) return ['Its listing isn’t on the site.'];
  const text = ['title', 'ages', 'price', 'note', 'link'];
  for (const k of text) if (typeof a[k] !== 'string' || a[k].length > (M[k] || 0) || /[\r\n]/.test(a[k])) out.push(`Its ${k} isn’t one line of up to ${M[k]} characters.`);
  if (typeof a.title === 'string' && !a.title.trim()) out.push('It has no title.');
  if (typeof a.slug !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(a.slug) || a.slug.length > 120) out.push('Its address isn’t in the shape the site gives one.');
  if (!EVENT.kinds.includes(a.kind)) out.push('Its kind isn’t one the bulletin has.');
  if (!Array.isArray(a.topics) || !a.topics.length || a.topics.length > 2 || a.topics.some(t => !EVENT.topics.includes(t))) out.push('Its topics aren’t one or two of the site’s types.');
  const day = /^\d{4}-\d{2}-\d{2}$/, clock = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (!day.test(a.date || '') || !day.test(a.posted || '')) out.push('Its date isn’t a date.');
  else if (a.date < TODAY) out.push('Its day has passed.');
  else if (daysBetween(TODAY, a.date) > EVENT.daysAhead) out.push(`It is more than ${EVENT.daysAhead} days ahead.`);
  if (!clock.test(a.start || '') || (a.end !== '' && (!clock.test(a.end || '') || a.end <= a.start))) out.push('Its times aren’t a start and a later end.');
  const p = isObj(a.place) ? a.place : {}, keys = Object.keys(p).sort().join(',');
  const placeOk = (keys === 'online' && p.online === true) || (keys === 'onSignup' && p.onSignup === true)
    || (!!(p.name || p.address) && Object.keys(p).every(k => ['name', 'address', 'll'].includes(k)) && [['name', M.place], ['address', M.address]].every(([k, n]) => p[k] === undefined || (typeof p[k] === 'string' && p[k].trim() && p[k].length <= n)));
  if (!placeOk) out.push('Its place isn’t a name, an address, “online” or “sent on sign-up”.');
  else if (p.ll !== undefined && (!Array.isArray(p.ll) || p.ll.length !== 2 || !p.ll.every(x => typeof x === 'number') || !(reachMiles(p.ll) <= CAMPS.reachMiles + 1))) out.push(`Its place on the map is more than ${CAMPS.reachMiles + 1} miles from City Hall.`);
  if (!['free', 'paid'].includes(a.cost) || !['none', 'required'].includes(a.signup) || !['form', 'page', 'sheet'].includes(a.from)) out.push('Its cost, its sign-up or where it came from isn’t one of the choices.');
  if (!['live', 'cancelled'].includes(a.status) || (!b && off)) out.push(b ? 'Its status isn’t live or cancelled.' : 'A new event is live, not cancelled.');
  if (!Number.isInteger(a.rev) || a.rev < 1 || (b ? !(a.rev > b.rev) : a.rev !== 1)) out.push(b ? 'Its version didn’t go up with the change.' : 'A new event’s version is 1.');
  if (b) {
    const moved = EVENT_KEEPS.filter(k => !same(a[k], b[k]));
    if (moved.length) out.push(`It changes the event’s ${moved.join(', ')}, which never changes.`);
    if (b.status === 'cancelled' && !off) out.push('It brings back a cancelled event.');
  }
  if (!(ev.items || []).some(x => isObj(x) && x.kind === 'event' && (x.listing === `b:${a.id}` || x.item === a.id))) out.push('The evidence file has no “event” record for it.');
  if (out.length) return out;
  // The text rules, on words that are new: ones that stand on the site already were passed before.
  const was = b ? { title: b.title, note: b.note, ages: b.ages, price: b.price, place: (b.place || {}).name, address: (b.place || {}).address } : {};
  const now = { title: a.title, note: a.note, ages: a.ages, price: a.price, place: p.name, address: p.address };
  for (const [k, t] of Object.entries(now)) if (t && t !== was[k]) out.push(...eventTextReasons(t, host.name, k));
  if (a.link && (!b || a.link !== b.link)) {
    if (!isUrl(a.link) || !/^https:/i.test(a.link) || !(onSite(a.link, host.website) || inHosts(hostOf(a.link), CFG.signupHosts || []))) out.push(`Its link (${hostOf(a.link) || a.link}) isn’t on the program’s own site or a sign-up service the site knows.`);
    else { const pg = await readPage(a.link, ruleHow(a.link, rules)); if (!pg.ok && !['person', 'pdf', 'closed', 'nobrowser'].includes(pg.why)) out.push(`Its link doesn’t open (${pg.why}).`); }
  }
  const site = await askEvent(a);
  if (!site) out.push('The site couldn’t be asked about this event, so it waits.');
  else if (!site.known) out.push('The site has no event with this id: events come only from the program managers’ own tools.');
  else if (!site.match) out.push('Its details aren’t what its manager set.');
  else if (!site.clean) out.push('The site’s own checks hold it (the claim, how many events the listing has up, or its words). The reason is on the site, not here.');
  return out;
}
function labelOf(key, b, a, after, before) {
  const r = a || b || {};
  const [t, ...rest] = key.split(':'); const id = rest.join(':');
  if (t === 'p' || t === 'c' || t === 's') return r.name || id;
  if (t === 'd') { const s = [...(after['data/schools.json'] || []), ...(before['data/schools.json'] || [])].find(x => x.id === id); return 'Dates at ' + (s ? s.shortName || s.name : id); }
  if (t === 'n') return 'What’s new: ' + (r.title || id);
  if (t === 'r') { const p = [...(after['data/programs.json'] || []), ...(before['data/programs.json'] || [])].find(x => x.id === r.programId); return 'A review' + (p ? ' of ' + p.name : ''); }
  if (t === 'b') return 'Event: ' + (r.title || id);
  if (t === 'geo') return 'Map place ' + id;
  if (t === 'reading') return 'How ' + id + ' is read';
  return key;
}

// The build's notes for a set of data files, with main's code: a copy in a temporary folder, so nothing here moves.
function buildNotes(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pas-gate-build-'));
  try {
    for (const f of ['build.mjs', 'site.config.json', 'data', 'src', 'email', 'scripts']) if (fs.existsSync(path.join(ROOT, f))) fs.cpSync(path.join(ROOT, f), path.join(dir, f), { recursive: true });
    for (const [f, v] of Object.entries(files)) if (v !== undefined && v !== null) fs.writeFileSync(path.join(dir, f), JSON.stringify(v, null, 2) + '\n');
    const r = spawnSync('node', ['build.mjs'], { cwd: dir, encoding: 'utf8', maxBuffer: 64e6, env: { ...process.env, PAS_NO_HISTORY: '1', PAS_TODAY: TODAY } });
    const out = (r.stdout || '') + '\n' + (r.stderr || '');
    if (r.status !== 0) return { ok: false, error: out.trim().split('\n').filter(Boolean).slice(-4).join(' / ').slice(0, 500) };
    return { ok: true, notes: out.split('\n').map(l => l.trim()).filter(l => /^Note:/.test(l)) };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

function finish({ whole, notes, items, tests, branch, nothing = false, buildCheck = true, evidence = null }) {
  const list = [...items.values()].map(i => ({ ...i, held: [...new Set(i.held)] }));
  const held = list.filter(i => i.held.length), ok = list.filter(i => !i.held.length);
  const changes = list.reduce((n, i) => n + i.changes.length, 0);
  const verdict = nothing ? 'nothing' : whole.length || held.length ? 'held' : 'publish';
  return { branch, today: TODAY, verdict, whole: [...new Set(whole)], notes, tests, buildCheck, items: list, counts: { listings: list.length, changes, publish: ok.length, held: held.length, verified: list.reduce((n, i) => n + i.checked, 0) }, evidenceRun: evidence && evidence.run };
}

// ---------------------------------------------------------------- words for people
function describe(c) { return c.path === '' ? (c.old === undefined ? 'new' : c.new === undefined ? 'removed' : 'changed') : `${c.path}: ${short(c.old)} → ${short(c.new)}`; }
export function comment(v, { mode, head, base, pr } = {}) {
  const pub = v.items.filter(i => !i.held.length), held = v.items.filter(i => i.held.length);
  const meta = { verdict: v.verdict, mode, head, base, tests: v.tests, branch: v.branch, today: v.today, changes: v.counts.changes, listings: v.counts.listings, held: held.length + (v.whole.length ? 1 : 0), publish: pub.length, whole: v.whole.length };
  const out = [`<!-- ${MARK} ${JSON.stringify(meta)} -->`];
  const head1 = v.verdict === 'nothing' ? 'No data changes to check.'
    : v.verdict === 'publish' ? `Everything checks out: ${plural(pub.length, 'listing')} (${plural(v.counts.changes, 'change')}) would publish.`
      : `${plural(pub.length, 'listing')} would publish, ${held.length ? plural(held.length, 'listing') + ' held' : 'nothing held by listing'}${v.whole.length ? ', and the pull request as a whole is held' : ''}.`;
  out.push(`### Autopilot gate: ${head1}`);
  out.push(mode === 'on' ? (v.verdict === 'publish' ? (v.tests === 'passed' ? '_Autopilot is on: this merges itself at the next hourly merge, built and tested together with any other run that is ready, and the site publishes once._' : '_Autopilot is on, but the tests didn’t run on this commit, so it isn’t merged. It is checked again when the pull request changes, or by hand (Actions > Autopilot gate)._') : '_Autopilot is on, but something is held, so this waits for Josh._')
    : mode === 'shadow' ? '_Shadow mode: the gate only says what it would do. Nothing is merged; Josh merges by hand as before._' : '');
  if (v.whole.length) { out.push('', '**Held as a whole, and why**'); for (const w of v.whole) out.push(`- ${w}`); }
  if (held.length) {
    out.push('', '**Held, and why**');
    for (const i of held) { out.push(`- **${i.label}** (${i.kind === 'new' ? 'new' : i.kind === 'remove' ? 'removed' : plural(i.changes.length, 'change')}, \`${i.key}\`)`); for (const r of i.held.slice(0, 8)) out.push(`  - ${r}`); if (i.held.length > 8) out.push(`  - and ${i.held.length - 8} more`); }
  }
  if (pub.length) {
    out.push('', '**Would publish**');
    for (const i of pub.slice(0, 40)) out.push(`- **${i.label}**: ${i.kind === 'new' ? 'new listing' : i.changes.slice(0, 3).map(describe).join('; ')}${i.changes.length > 3 ? `; and ${i.changes.length - 3} more` : ''}`);
    if (pub.length > 40) out.push(`- and ${pub.length - 40} more`);
  }
  const checks = [`build ${v.buildCheck === false ? 'not repeated' : v.whole.some(w => /build/.test(w)) ? '✗' : '✓'}`, `tests ${v.tests === 'passed' ? '✓' : v.tests === 'failed' ? '✗' : 'not run here'}`, `${plural(v.counts.verified, 'quote')} re-read on the provider’s page`];
  out.push('', `<sub>Checks: ${checks.join(' · ')}. Commit ${head ? head.slice(0, 7) : 'working tree'}, ${v.today}. Rules: docs/listings.md, “The autopilot gate”.</sub>`);
  return out.filter(l => l !== undefined).join('\n') + '\n';
}
function printLocal(v) {
  const held = v.items.filter(i => i.held.length), pub = v.items.filter(i => !i.held.length);
  console.log(`\nThe gate, on branch ${v.branch}: ${v.verdict === 'nothing' ? 'no data changes.' : `${pub.length} would publish, ${held.length} held${v.whole.length ? ', and the whole pull request is held' : ''}.`}`);
  for (const w of v.whole) console.log(`  HELD (whole): ${w}`);
  for (const i of held) { console.log(`  HELD ${i.key} (${i.label})`); for (const r of i.held) console.log(`      ${r}`); }
  for (const i of pub) console.log(`  ok   ${i.key} (${i.label}): ${i.changes.length} change(s)`);
  if (held.length) console.log(`\nMove the held listings to a second pull request (their keys are above), and keep this one clean.`);
}

// ---------------------------------------------------------------- code pull requests (step W1)
// A pull request from a branch in this repository that isn't a run's or a manager's edit is code: a step's, a fix's,
// work from a side chat. The gate reads what it changes as git objects (never running any of it), holds it when it
// touches a row of the hold list ("code" in scripts/gate.config.json) and says why in plain words, and otherwise lets
// it go by itself at the hourly merge, once "Code merges by itself" is on. Its own code and tests are built and tested
// in the workflow's read-only job, on GitHub's test merge with main. See docs/listings.md, "Code pull requests".
const CODE = CFG.code || { hold: [], emailSteps: [], review: false };
export const isRunBranch = ref => CFG.branches.some(b => String(ref || '').startsWith(b));
// Whether a pull request is a code pull request the gate judges: '' when it is, or why it is left alone.
export function eligibleCode(pr) {
  if (!pr || !pr.head || !pr.base) return 'not a pull request';
  if (pr.head.repo && pr.head.repo.full_name !== pr.base.repo.full_name) return 'it comes from a fork';
  if (isRunBranch(pr.head.ref)) return 'its branch is a run’s';
  if (CFG.authors.length && !CFG.authors.includes(pr.user && pr.user.login)) return `its author (${pr.user && pr.user.login}) isn’t the owner’s account`;
  if (pr.base.ref !== 'main') return 'it isn’t aimed at main';
  if (pr.state !== 'open') return 'it is closed';
  return '';
}
// "Step M2: …" names its step.
export const stepOf = title => { const m = /^Step ([A-Z]\d+[a-z]?):/.exec(String(title || '')); return m ? m[1] : ''; };
// "Code merges by itself": data/autopilot.json's "code", off unless it says "on".
export const codeMode = (text = null) => { const d = parse(text === null ? (fs.existsSync(path.join(ROOT, 'data/autopilot.json')) ? fs.readFileSync(path.join(ROOT, 'data/autopilot.json'), 'utf8') : null) : text) || {}; return d.code === 'on' ? 'on' : 'off'; };

// The review run's answer (step W2), as the site gives it (GET code_check): has a second session read this pull
// request at this commit, and did it pass it? { known, passed }, or null when the site couldn't be asked. Never why:
// the review's rule and sentences are for Josh on Needs you.
const codeAsked = new Map();
export async function askCode(n, head) {
  const k = n + ' ' + head;
  if (!codeAsked.has(k)) codeAsked.set(k, (async () => {
    if (!SITE || !Number.isInteger(n) || n < 1 || !/^[0-9a-f]{40}$/.test(String(head))) return null;
    try {
      const r = await get(`${SITE}/groups/api.php?action=code_check&pr=${n}&sha=${head}`, { headers: { accept: 'application/json', 'user-agent': UA, 'x-pas': '1' }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
      if (!r.ok) return null;
      const j = await r.json();
      return j && j.ok === true ? { known: j.known === true, passed: j.passed === true } : null;
    } catch { return null; }
  })());
  return codeAsked.get(k);
}
// What the review says about a judged code pull request: "off" (the review isn't on), "skipped" (the hold list holds it
// already, so the gate didn't ask), "ok", "hold", "waiting" (no answer for this commit yet) or "unasked" (the site
// couldn't be asked). A hold becomes a reason; only "off" and "ok" let it be ready.
export async function reviewCode(v, n, head) {
  if (!CODE.review) return 'off';
  if (v.verdict !== 'publish') return 'skipped';
  const a = await askCode(n, head);
  return !a ? 'unasked' : !a.known ? 'waiting' : a.passed ? 'ok' : 'hold';
}
export function withReview(v, review) {
  v.review = review;
  if (review === 'hold') {
    v.held.push({ area: 'The review', why: 'A second session read this commit and held it. What it found is on Needs you, for Josh; it isn’t posted here.', where: [] });
    v.verdict = 'held'; v.counts.held = v.held.length;
  }
  return v;
}
export const reviewLets = review => review === 'off' || review === 'ok';

// What a change touches, file by file, from git: { path, old, status (A, M, D, R, C or T), binary, hunks }, each hunk
// with the lines it removed (numbered as in base) and added (numbered as in the change). target null: the working tree,
// untracked files included (a session's own check before it opens its pull request).
export function codeChanges(base, target = null, cwd = ROOT) {
  const run = a => git(a, cwd);
  const files = new Map();
  const ns = run(['diff', '--name-status', '-M', '-z', base, ...(target ? [target] : [])]).split('\0');
  for (let i = 0; i < ns.length - 1;) {
    const st = ns[i++]; if (!st) continue;
    const s = st[0];
    if (s === 'R' || s === 'C') { const old = ns[i++], now = ns[i++]; files.set(now, { path: now, old, status: s, binary: false, hunks: [] }); }
    else { const p = ns[i++]; files.set(p, { path: p, old: p, status: s, binary: false, hunks: [] }); }
  }
  if (!target) for (const p of run(['ls-files', '--others', '--exclude-standard', '-z']).split('\0').filter(Boolean)) if (!files.has(p)) files.set(p, { path: p, old: p, status: 'A', binary: false, hunks: [], untracked: true });
  // The lines, from one diff with no context.
  const text = run(['diff', '-U0', '--no-color', '--no-ext-diff', '-M', base, ...(target ? [target] : [])]);
  let cur = null, h = null;
  for (const line of text.split('\n')) {
    let m;
    if ((m = /^diff --git a\/(.+) b\/(.+)$/.exec(line))) { cur = files.get(m[2]) || files.get(m[1]) || null; h = null; continue; }
    if (!cur) continue;
    if (/^Binary files /.test(line)) { cur.binary = true; continue; }
    if ((m = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(line))) { h = { oldStart: +m[1], oldLines: m[2] === undefined ? 1 : +m[2], newStart: +m[3], newLines: m[4] === undefined ? 1 : +m[4], removed: [], added: [] }; cur.hunks.push(h); continue; }
    if (!h) continue;
    if (line.startsWith('-') && !line.startsWith('--- ')) h.removed.push(line.slice(1));
    else if (line.startsWith('+') && !line.startsWith('+++ ')) h.added.push(line.slice(1));
  }
  // A file new to the branch and not yet committed: every line of it is added.
  for (const f of files.values()) if (f.untracked) { const t = fs.readFileSync(path.join(cwd, f.path), 'utf8'); const lines = t.split('\n'); if (lines[lines.length - 1] === '') lines.pop(); f.hunks.push({ oldStart: 0, oldLines: 0, newStart: 1, newLines: lines.length, removed: [], added: lines }); }
  const read = (side, p) => side === 'base' ? gitShow(base, p, cwd) : target ? gitShow(target, p, cwd) : (fs.existsSync(path.join(cwd, p)) ? fs.readFileSync(path.join(cwd, p), 'utf8') : null);
  return { files: [...files.values()], read };
}

// Where a file sits, in plain words, for the comment's "What it touches".
function codeArea(p) {
  if (p === 'build.mjs') return 'The build and the pages (build.mjs)';
  if (p === 'src/server/groups-api.php') return 'The accounts API (src/server/groups-api.php)';
  if (p.startsWith('src/server/')) return 'The admin pages and the server’s shared code (src/server/)';
  if (/^src\/[^/]+\.js$/.test(p)) return 'The pages’ scripts (src/)';
  if (p.startsWith('src/')) return 'The pages’ other files (src/)';
  if (p.startsWith('tests/')) return 'Tests';
  if (p.startsWith('docs/') || p === 'README.md' || p === 'CLAUDE.md') return 'Docs';
  if (p.startsWith('data/') || p.startsWith('evidence/')) return 'Data';
  if (p === 'site.config.json') return 'Settings (site.config.json)';
  if (p.startsWith('scripts/')) return 'Scripts';
  if (p.startsWith('.github/')) return 'GitHub workflows';
  if (p.startsWith('email/') || p.startsWith('mail/')) return 'Email';
  if (p.startsWith('analytics/')) return 'Analytics';
  return 'Other files';
}
const inPaths = (p, list) => list.some(x => x === '*' || (x.endsWith('/') ? p.startsWith(x) : p === x));
const nameRe = n => /^\/(.*)\/$/.test(n) ? new RegExp(n.slice(1, -1)) : null;
const nameHit = (name, list) => list.some(n => { const re = nameRe(n); return re ? re.test(name) : n === name; });
// A change to an object of settings, path by path: what was there and changed or went. A key that is new is fine.
function settingsChanged(a, b, at = '') {
  const out = [];
  for (const k of Object.keys(a || {})) {
    const p = at ? `${at}.${k}` : k;
    if (!b || !(k in b)) out.push(`${p} removed`);
    else if (isObj(a[k]) && isObj(b[k])) out.push(...settingsChanged(a[k], b[k], p));
    else if (!same(a[k], b[k])) out.push(`${p} changed`);
  }
  return out;
}
const OFF_VALUES = [false, 'off', '', null, 0];
const isOffValue = v => OFF_VALUES.includes(v) || (Array.isArray(v) && !v.length);

// The judgment on a code pull request. changes: what codeChanges() gives. Nothing here runs the pull request's code.
export function judgeCode({ files, read }, { tests = 'skipped', conflict = false, branch = '', title = '' } = {}) {
  const cfg = CODE, held = [], seen = new Set();
  const hold = (row, where) => { const key = row.area + '|' + where; if (seen.has(key)) return; seen.add(key); let h = held.find(x => x.area === row.area); if (!h) { h = { area: row.area, why: row.why, where: [] }; held.push(h); } if (h.where.length < 12) h.where.push(where); };
  const ranges = new Map();
  const rangesAt = (side, p) => { const k = side + ':' + p; if (!ranges.has(k)) { const t = read(side, p); ranges.set(k, t === null ? [] : rangesOf(t, p)); } return ranges.get(k); };
  // The names (functions, constants, routes) a file's change falls in, on either side.
  const namesTouched = new Map();
  const touched = f => {
    if (namesTouched.has(f.path)) return namesTouched.get(f.path);
    const out = new Set();
    if (f.status === 'D') for (const r of rangesAt('base', f.old)) out.add(r.name);
    else if (f.status === 'A') for (const r of rangesAt('head', f.path)) out.add(r.name);
    else for (const h of f.hunks) {
      for (let i = 0; i < h.removed.length; i++) { const n = nameAt(rangesAt('base', f.old), h.oldStart + i); if (n) out.add(n); }
      for (let i = 0; i < h.added.length; i++) { const n = nameAt(rangesAt('head', f.path), h.newStart + i); if (n) out.add(n); }
    }
    namesTouched.set(f.path, out);
    return out;
  };
  const textLines = (side, p) => { const t = read(side, p); if (t === null) return []; const l = t.split('\n'); if (l[l.length - 1] === '') l.pop(); return l; };
  const lineHit = (f, rule) => {
    const re = new RegExp(rule.pattern, 'i'), near = rule.near || 0;
    for (const h of f.hunks) {
      const sides = [['head', f.path, h.newStart, h.added], ...(rule.side === 'added' ? [] : [['base', f.old, h.oldStart, h.removed]])];
      for (const [side, p, start, lines] of sides) {
        if (!lines.length) continue;
        if (lines.some(l => re.test(l))) return true;
        if (near) { const all = textLines(side, p); for (let i = Math.max(0, start - 1 - near); i < Math.min(all.length, start - 1 + lines.length + near); i++) if (re.test(all[i])) return true; }
      }
    }
    return false;
  };
  for (const row of cfg.hold || []) {
    const fileList = (row.files || []).flatMap(x => x === '@allow' ? CFG.allow : [x]);
    for (const f of files) {
      const paths = [...new Set([f.path, f.old])];
      if (fileList.length && paths.some(p => inPaths(p, fileList))) hold(row, `\`${f.path}\`${f.status === 'D' ? ' (deleted)' : f.status === 'A' ? ' (new)' : ''}`);
      if (row.deleted && (f.status === 'D' || f.status === 'R') && inPaths(f.old, row.deleted)) hold(row, `\`${f.old}\` ${f.status === 'D' ? 'deleted' : 'renamed'}`);
      for (const [file, names] of Object.entries(row.functions || {})) {
        if (!paths.includes(file)) continue;
        for (const n of touched(f)) if (nameHit(n, names)) hold(row, `\`${n}\` in \`${file}\``);
      }
      for (const rule of row.lines || []) if (paths.some(p => inPaths(p, rule.files || ['*'])) && lineHit(f, rule)) hold(row, `a changed line in \`${f.path}\``);
    }
    if (row.check === 'tests') {
      for (const f of files) {
        if (!f.old.startsWith('tests/cases/') && !f.path.startsWith('tests/cases/')) continue;
        if (f.status === 'D') hold(row, `\`${f.old}\` deleted`);
        else if (f.status === 'R') hold(row, `\`${f.old}\` renamed to \`${f.path}\``);
        else if (f.status !== 'A' && !cfg.review) hold(row, `\`${f.path}\` changed`);
      }
    }
    if (row.check === 'settings') {
      const f = files.find(x => x.path === 'site.config.json' || x.old === 'site.config.json');
      if (f) {
        const a = parse(read('base', 'site.config.json')), b = f.status === 'D' ? null : parse(read('head', 'site.config.json'));
        if (b === undefined || (b === null && f.status !== 'A')) hold(row, '`site.config.json` can’t be read as JSON, or was removed');
        else for (const w of settingsChanged(a || {}, b || {})) hold(row, `\`${w.replace(/ (changed|removed)$/, '')}\` ${w.endsWith('removed') ? 'removed' : 'changed'}`);
      }
    }
    if (row.check === 'switches') {
      const f = files.find(x => x.path === 'data/switches.json' || x.old === 'data/switches.json');
      if (f) {
        const a = parse(read('base', 'data/switches.json')) || {}, b = f.status === 'D' ? null : parse(read('head', 'data/switches.json'));
        if (!isObj(b)) hold(row, '`data/switches.json` can’t be read as JSON, or was removed');
        else {
          for (const k of Object.keys(a)) if (k !== 'about' && !(k in b)) hold(row, `the switch \`${k}\` taken out`);
          for (const k of Object.keys(b)) {
            if (k === 'about') continue;
            if (!(k in a)) { if (!isOffValue(b[k])) hold(row, `the new switch \`${k}\` is added on (${JSON.stringify(b[k])}); add it off`); }
            else if (!same(a[k], b[k])) hold(row, `the switch \`${k}\` changed from ${JSON.stringify(a[k])} to ${JSON.stringify(b[k])}`);
          }
        }
      }
    }
    if (row.check === 'instructions') {
      for (const f of files) {
        if (f.path.startsWith('docs/runs/')) continue;
        for (const h of f.hunks) for (const l of h.added) { const w = hidden(l); if (w) { hold(row, `\`${f.path}\`: “${w.slice(0, 60)}”`); break; } }
      }
    }
  }
  if (conflict) held.push({ area: 'It no longer merges cleanly', why: 'It conflicts with main, so it can’t be checked or merged as it stands. A session brings it up to date.', where: [] });
  if (tests === 'failed') held.push({ area: 'Its tests', why: 'The build or a test failed on its test merge with main. The session that wrote it fixes it, or Josh approves it anyway.', where: [] });
  // What it touches, by area: the files, and in the two big files the functions and routes.
  const areas = new Map();
  let added = 0, removed = 0;
  for (const f of files) {
    const a = codeArea(f.path);
    if (!areas.has(a)) areas.set(a, { area: a, files: [], names: [] });
    const x = areas.get(a);
    x.files.push(f.status === 'A' ? `${f.path} (new)` : f.status === 'D' ? `${f.path} (deleted)` : f.status === 'R' ? `${f.old} → ${f.path}` : f.path);
    if (f.path === 'build.mjs' || f.path === 'src/server/groups-api.php') for (const n of touched(f)) if (n !== '(top of the file)' && !x.names.includes(n)) x.names.push(n);
    for (const h of f.hunks) { added += h.added.length; removed += h.removed.length; }
  }
  const verdict = held.length ? 'held' : 'publish';
  // The review (step W2) isn't known here: the workflow's judge asks the site for it (reviewCode, withReview).
  return { kind: 'code', branch, title, step: stepOf(title), today: TODAY, verdict, tests, conflict, held, areas: [...areas.values()], counts: { files: files.length, added, removed, held: held.length }, review: cfg.review ? 'unasked' : 'off' };
}

// The gate's comment on a code pull request, in plain words. The hidden line carries what the hourly merge and the
// Needs-you page read: the verdict, the commit it checked, the tests' result and the mode it was judged in.
export function codeComment(v, { mode = 'off', head = '', base = '' } = {}) {
  const review = v.review || 'off';
  const meta = { kind: 'code', verdict: v.verdict, mode, head, base, tests: v.tests, branch: v.branch, step: v.step, today: v.today, changes: v.counts.files, files: v.counts.files, added: v.counts.added, removed: v.counts.removed, listings: 0, publish: 0, held: v.counts.held, whole: 0, review };
  const out = [`<!-- ${MARK} ${JSON.stringify(meta)} -->`];
  out.push(`### Autopilot gate: ${v.verdict === 'held' ? `code, held for Josh (${plural(v.held.length, 'reason')})` : 'code, nothing on the hold list.'}`);
  out.push(mode === 'on'
    ? (v.verdict === 'held' ? '_Code merges by itself is on, but this waits for Josh on Needs you._'
      : v.tests !== 'passed' ? '_Code merges by itself is on, but the tests haven’t passed on this commit, so it isn’t merged. It is checked again when the pull request changes._'
        : reviewLets(review) ? '_Code merges by itself is on: this merges at the next hourly merge, by itself, after its test merge with main is built and tested once more._'
          : '_Code merges by itself is on: once a second session has read this commit and passed it, this merges at the next hourly merge, by itself. The hourly merge asks about the review each hour._')
    : '_Code merges by itself is off: the gate only says what it would do. Josh merges by hand, as before._');
  if (v.held.length) {
    out.push('', '**Held, and why**');
    for (const h of v.held) out.push(`- **${h.area}**${h.where.length ? ': ' + h.where.join('; ') : ''}. ${h.why}`);
  }
  // The review (step W2): only whether a second session read this commit and passed it. What it found stays off GitHub.
  if (review === 'ok') out.push('', '**The review:** a second session read this commit and passed it.');
  else if (review === 'waiting') out.push('', '**The review:** waiting. A second session (the review run, every two hours from 7 am to 11 pm) reads this commit before it can go by itself.');
  else if (review === 'unasked') out.push('', '**The review:** the site couldn’t be asked whether a second session has read this commit, so it waits. The hourly merge asks again.');
  out.push('', '**What it touches**');
  for (const a of v.areas) {
    const files = a.files.length > 6 ? `${a.files.slice(0, 6).map(f => `\`${f}\``).join(', ')} and ${a.files.length - 6} more` : a.files.map(f => `\`${f}\``).join(', ');
    out.push(`- ${a.area}: ${files}${a.names.length ? `. In it: ${a.names.slice(0, 14).map(n => `\`${n}\``).join(', ')}${a.names.length > 14 ? ` and ${a.names.length - 14} more` : ''}` : ''}`);
  }
  if (!v.areas.length) out.push('- Nothing: the pull request changes no file.');
  const checks = [`tests ${v.tests === 'passed' ? '✓' : v.tests === 'failed' ? '✗' : 'not run here'} (its own code and tests, on its test merge with main)`, `${plural(v.counts.files, 'file')}, +${v.counts.added} −${v.counts.removed}`];
  out.push('', `<sub>Checks: ${checks.join(' · ')}. Commit ${head ? head.slice(0, 7) : 'working tree'}, ${v.today}. Rules: docs/listings.md, “Code pull requests”; the hold list is \`code\` in scripts/gate.config.json.</sub>`);
  return out.join('\n') + '\n';
}
function printCode(v, mode) {
  console.log(`\nThe gate, on the code branch ${v.branch}: ${v.verdict === 'held' ? `held for Josh (${plural(v.held.length, 'reason')}).` : 'nothing on the hold list.'}`);
  for (const h of v.held) console.log(`  HELD ${h.area}${h.where.length ? ': ' + h.where.join('; ').replace(/`/g, '') : ''}\n      ${h.why}`);
  for (const a of v.areas) console.log(`  touches ${a.area}: ${a.files.length} file(s)${a.names.length ? ` (${a.names.slice(0, 10).join(', ')}${a.names.length > 10 ? ', …' : ''})` : ''}`);
  console.log(`  ${plural(v.counts.files, 'file')}, +${v.counts.added} −${v.counts.removed}.`);
  console.log(v.verdict === 'held'
    ? '\nIt will wait for Josh on Needs you. Say so at the top of the pull request and in your last message, with the reasons above, and why the step needs them.'
    : mode === 'on'
      ? (CODE.review
        ? '\nIt will go by itself if the review passes it: once its tests pass on GitHub and a second session (the review run) has read it and found nothing to hold, the hourly merge takes it (one code pull request an hour). A review that holds it sends it to Josh. Say so in the pull request and in your last message.'
        : '\nIt will go by itself: once its tests pass on GitHub, the hourly merge takes it (one code pull request an hour). Say so in the pull request and in your last message.')
      : '\nNothing is held, but “Code merges by itself” is off on main, so Josh merges it by hand. Say so in the pull request and in your last message.');
}

// ---------------------------------------------------------------- GitHub
async function gh(method, p, body) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(API + p, { method, headers: { accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'pas-gate', ...(TOKEN ? { authorization: `Bearer ${TOKEN}` } : {}), ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(30000) });
      const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch { /* not json */ }
      return { status: r.status, ok: r.ok, json, text };
    } catch (e) { if (i >= 3) throw e; await new Promise(r => setTimeout(r, 2000 * i)); }   // a dropped connection: try again
  }
}
const ghOk = async (method, p, body) => { const r = await gh(method, p, body); if (!r.ok) throw new Error(`GitHub ${method} ${p}: ${r.status} ${r.text.slice(0, 200)}`); return r.json; };
function eligible(pr) {
  if (!pr || !pr.head || !pr.base) return 'not a pull request';
  if (pr.head.repo && pr.head.repo.full_name !== pr.base.repo.full_name) return 'it comes from a fork';
  if (!CFG.branches.some(b => pr.head.ref.startsWith(b))) return `its branch (${pr.head.ref}) isn't a run's branch`;
  if (CFG.authors.length && !CFG.authors.includes(pr.user && pr.user.login)) return `its author (${pr.user && pr.user.login}) isn't the account the runs use`;
  if (pr.base.ref !== 'main') return 'it isn’t aimed at main';
  if (pr.state !== 'open') return 'it is closed';
  return '';
}
const mode = () => { const m = (parse(fs.readFileSync(path.join(ROOT, 'data/autopilot.json'), 'utf8')) || {}).mode; return ['off', 'shadow', 'on'].includes(m) ? m : 'off'; };
const output = (k, v) => { if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`); };
const filesAt = (ref, cwd) => Object.fromEntries(CFG.allow.map(f => [f, parse(gitShow(ref, f, cwd))]));

// main's code for a stage (here and in scripts/merger.mjs): every file main tracks, because a test can read any of them
// (the mailbox script, docs/runs/, the README, .gitignore). Only the evidence files stay out: they are runs' data, not code.
// A fixed list of folders here once left out mail/ and docs/, and 13 tests failed in every stage while the PR's own Test passed.
export function copyMain(dir) {
  let files = null;
  try { files = git(['ls-files', '-z']).split('\0').filter(Boolean); } catch { /* not a git checkout: the folders the build and tests need */ }
  if (!files) { for (const f of ['build.mjs', 'site.config.json', 'data', 'src', 'email', 'scripts', 'tests', 'mail', 'docs', 'README.md', 'CLAUDE.md', '.gitignore']) if (fs.existsSync(path.join(ROOT, f))) fs.cpSync(path.join(ROOT, f), path.join(dir, f), { recursive: true }); return; }
  for (const f of files) {
    if (f.startsWith(CFG.evidenceDir)) continue;
    const from = path.join(ROOT, f);
    if (!fs.existsSync(from)) continue;
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.copyFileSync(from, path.join(dir, f));
  }
}

async function prStage(n, dir) {
  const m = mode();
  let pr = await ghOk('GET', `/repos/${REPO}/pulls/${n}`);
  if (pr && pr.head && !isRunBranch(pr.head.ref)) return codeStage(n, pr, dir);
  if (m === 'off') { console.log('Autopilot is off (data/autopilot.json): nothing to do.'); output('skip', 'true'); return; }
  const why = eligible(pr);
  if (why) { console.log(`Pull request #${n} is left alone: ${why}.`); output('skip', 'true'); return; }
  for (let i = 0; i < 12 && pr.mergeable === null; i++) { await new Promise(r => setTimeout(r, 5000)); pr = await ghOk('GET', `/repos/${REPO}/pulls/${n}`); }
  const state = { pr: n, branch: pr.head.ref, head: pr.head.sha, mode: m, conflict: pr.mergeable === false };
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  copyMain(dir);
  fs.rmSync(path.join(dir, 'tests/.scratch'), { recursive: true, force: true });
  if (!state.conflict) {
    git(['fetch', '--no-tags', '--depth=2', 'origin', `+refs/pull/${n}/merge:refs/gate/merge`]);
    const [merge, base, head] = git(['rev-list', '--parents', '-n', '1', 'refs/gate/merge']).trim().split(/\s+/);
    if (head !== pr.head.sha) throw new Error(`GitHub's test merge is for ${head}, not the pull request's head ${pr.head.sha}; run again in a minute.`);
    Object.assign(state, { merge, base, changed: git(['diff', '--name-only', base, merge]).split('\n').filter(Boolean) });
    for (const f of CFG.allow) { const t = gitShow(merge, f); if (t !== null) fs.writeFileSync(path.join(dir, f), t); }   // data only, from the merge; nothing else from the pull request
  }
  git(['init', '-q'], dir); git(['add', '-A'], dir);   // the tests list the files a repository tracks
  fs.writeFileSync(path.join(dir, '.gate-state.json'), JSON.stringify(state, null, 1));
  console.log(`Staged #${n} (${state.branch} at ${state.head.slice(0, 7)}) in ${dir}${state.conflict ? ': it conflicts with main' : ''}.`);
  output('skip', 'false'); output('head', state.head);
}

// A code pull request's stage (step W1): GitHub's whole test merge, its own code and tests, for the read-only job to
// build and test. Nothing in this step runs it. The judge reads the change from the same git objects.
async function codeStage(n, pr, dir) {
  const why = eligibleCode(pr);
  if (why) { console.log(`Pull request #${n} is left alone: ${why}.`); output('skip', 'true'); return; }
  for (let i = 0; i < 12 && pr.mergeable === null; i++) { await new Promise(r => setTimeout(r, 5000)); pr = await ghOk('GET', `/repos/${REPO}/pulls/${n}`); }
  const state = { kind: 'code', pr: n, branch: pr.head.ref, title: String(pr.title || '').slice(0, 200), head: pr.head.sha, mode: codeMode(), conflict: pr.mergeable === false };
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  if (state.conflict) copyMain(dir);   // nothing to build of its own: main's, so the job still runs and the judge says why
  else {
    git(['fetch', '--no-tags', '--depth=2', 'origin', `+refs/pull/${n}/merge:refs/gate/merge`]);
    const [merge, base, head] = git(['rev-list', '--parents', '-n', '1', 'refs/gate/merge']).trim().split(/\s+/);
    if (head !== pr.head.sha) throw new Error(`GitHub's test merge is for ${head}, not the pull request's head ${pr.head.sha}; run again in a minute.`);
    Object.assign(state, { merge, base });
    const tar = execFileSync('git', ['archive', '--format=tar', merge], { cwd: ROOT, maxBuffer: 1024e6 });
    execFileSync('tar', ['-x', '-C', dir], { input: tar, maxBuffer: 1024e6 });
  }
  fs.rmSync(path.join(dir, 'tests/.scratch'), { recursive: true, force: true });
  git(['init', '-q'], dir); git(['add', '-A'], dir);   // the tests list the files a repository tracks
  fs.writeFileSync(path.join(dir, '.gate-state.json'), JSON.stringify(state, null, 1));
  console.log(`Staged code pull request #${n} (${state.branch} at ${state.head.slice(0, 7)}) in ${dir}${state.conflict ? ': it conflicts with main' : ''}.`);
  output('skip', 'false'); output('head', state.head); output('kind', 'code');
}
async function codeJudge(n, dir, state, tests, post) {
  let v;
  if (state.conflict) v = judgeCode({ files: [], read: () => null }, { tests, conflict: true, branch: state.branch, title: state.title });
  else v = judgeCode(codeChanges(state.base, state.merge), { tests, branch: state.branch, title: state.title });
  withReview(v, await reviewCode(v, n, state.head));   // step W2: a second session's ok, or its hold
  const body = codeComment(v, { mode: state.mode, head: state.head, base: state.base });
  fs.writeFileSync(path.join(dir, 'verdict.json'), JSON.stringify({ ...v, head: state.head, base: state.base, mode: state.mode }, null, 1));
  fs.writeFileSync(path.join(dir, 'comment.md'), body);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, body);
  console.log(body);
  if (!post) return v;
  const comments = await ghOk('GET', `/repos/${REPO}/issues/${n}/comments?per_page=100`);
  const mine = (comments || []).filter(c => (c.body || '').includes(`<!-- ${MARK} `)).pop();
  if (mine) await ghOk('PATCH', `/repos/${REPO}/issues/comments/${mine.id}`, { body }); else await ghOk('POST', `/repos/${REPO}/issues/${n}/comments`, { body });
  const off = async label => { const r = await gh('DELETE', `/repos/${REPO}/issues/${n}/labels/${label}`); if (!r.ok && r.status !== 404) throw new Error(`could not take the label ${label} off: ${r.status}`); };
  // With the mode off, the comment is all: no label. On, held is needs-josh (the site tells the owner once, from its
  // hourly job), and nothing held with the tests passed is autopilot-ready for the hourly merge.
  if (state.mode !== 'on') { await off(READY); await off('needs-josh'); return v; }
  if (v.verdict === 'held') { await ghOk('POST', `/repos/${REPO}/issues/${n}/labels`, { labels: ['needs-josh'] }); await off(READY); }
  else {
    await off('needs-josh');
    if (tests === 'passed' && reviewLets(v.review)) { await ghOk('POST', `/repos/${REPO}/issues/${n}/labels`, { labels: [READY] }); console.log(`#${n} at ${state.head.slice(0, 7)} is ready: the hourly merge takes it, by itself.`); }
    else { await off(READY); if (tests === 'passed') console.log(`#${n} at ${state.head.slice(0, 7)} waits for the review run (${v.review}): the hourly merge asks again.`); }
  }
  return v;
}

async function prJudge(n, dir, tests, post, buildCheck = true, testedHead = '') {
  const state = JSON.parse(fs.readFileSync(path.join(dir, '.gate-state.json'), 'utf8'));
  if (testedHead && testedHead !== state.head) { console.log(`The tests ran on ${testedHead.slice(0, 7)}, not ${state.head.slice(0, 7)}: counted as not run.`); tests = 'skipped'; }
  if (state.kind === 'code') return codeJudge(n, dir, state, tests, post);
  let v;
  if (state.conflict) v = finish({ whole: ['It conflicts with main, so it can’t be checked or merged as it stands. The next run brings it up to date.'], notes: [], items: new Map(), tests, branch: state.branch });
  else v = await judge({ before: filesAt(state.base), after: Object.fromEntries(CFG.allow.map(f => [f, fs.existsSync(path.join(dir, f)) ? parse(fs.readFileSync(path.join(dir, f), 'utf8')) : null])), changed: state.changed, evidenceText: gitShow(state.merge, CFG.evidenceDir + state.branch + '.json'), branch: state.branch, tests, buildCheck, mainReading: parse(gitShow(state.base, 'data/reading.json')) });
  if (browser) await browser.close().catch(() => {});
  const body = comment(v, { mode: state.mode, head: state.head, base: state.base, pr: n });
  fs.writeFileSync(path.join(dir, 'verdict.json'), JSON.stringify({ ...v, head: state.head, base: state.base, mode: state.mode }, null, 1));
  fs.writeFileSync(path.join(dir, 'comment.md'), body);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, body);
  console.log(body);
  if (!post) return v;
  // One comment per pull request, replaced each time; the label for the Needs-you page.
  const comments = await ghOk('GET', `/repos/${REPO}/issues/${n}/comments?per_page=100`);
  const mine = (comments || []).filter(c => (c.body || '').includes(`<!-- ${MARK} `)).pop();
  if (mine) await ghOk('PATCH', `/repos/${REPO}/issues/comments/${mine.id}`, { body }); else await ghOk('POST', `/repos/${REPO}/issues/${n}/comments`, { body });
  if (v.verdict === 'held') await ghOk('POST', `/repos/${REPO}/issues/${n}/labels`, { labels: ['needs-josh'] });
  else { const r = await gh('DELETE', `/repos/${REPO}/issues/${n}/labels/needs-josh`); if (!r.ok && r.status !== 404) throw new Error('could not take the label off: ' + r.status); }
  // Ready to merge: only in "on", only with nothing held and the tests passed. The merge itself is the hourly merger's
  // (scripts/merger.mjs): it builds and tests every ready pull request together on the main of that hour and merges
  // the exact commits this comment names, then starts one publish. A label is all this step changes.
  const ready = state.mode === 'on' && v.verdict === 'publish' && tests === 'passed';
  if (ready) { await ghOk('POST', `/repos/${REPO}/issues/${n}/labels`, { labels: [READY] }); console.log(`#${n} at ${state.head.slice(0, 7)} is ready: the hourly merge takes it.`); }
  else { const r = await gh('DELETE', `/repos/${REPO}/issues/${n}/labels/${READY}`); if (!r.ok && r.status !== 404) throw new Error('could not take the ready label off: ' + r.status); }
  return v;
}

async function local() {
  const base = opt('base') || 'origin/main';
  const mb = git(['merge-base', base, 'HEAD']).trim();
  const branch = opt('branch') || git(['rev-parse', '--abbrev-ref', 'HEAD']).trim();
  if (!isRunBranch(branch)) {   // a code branch (step W1): the hold list on what it changes, working tree included
    const cm = codeMode(gitShow(base, 'data/autopilot.json'));
    const title = opt('title') || '';
    const v = judgeCode(codeChanges(mb, null), { branch, title });
    if (flag('json')) console.log(JSON.stringify({ ...v, mode: cm }, null, 1)); else printCode(v, cm);
    process.exit(v.verdict === 'held' ? 1 : 0);
  }
  const changed = [...new Set([...git(['diff', '--name-only', mb]).split('\n'), ...git(['ls-files', '--others', '--exclude-standard']).split('\n')].filter(Boolean))];
  const after = Object.fromEntries(CFG.allow.map(f => [f, fs.existsSync(path.join(ROOT, f)) ? parse(fs.readFileSync(path.join(ROOT, f), 'utf8')) : null]));
  const evFile = path.join(ROOT, CFG.evidenceDir, branch + '.json');
  const before = filesAt(mb);
  const v = await judge({ before, after, changed, evidenceText: fs.existsSync(evFile) ? fs.readFileSync(evFile, 'utf8') : null, branch, buildCheck: !flag('no-build') });
  if (browser) await browser.close().catch(() => {});
  if (flag('draft')) draft(v, evFile, before, after);
  if (flag('json')) console.log(JSON.stringify(v, null, 1)); else printLocal(v);
  if (opt('split')) split(v, path.resolve(opt('split')), mb, branch, evFile);
  process.exit(v.verdict === 'held' ? 1 : 0);
}

// --code <ref> (step W2): a committed code branch judged from main's own checkout, as git objects, never run. For the
// review run, which reads a pull request it didn't write and must not run its code. The review isn't asked here.
function codeRef(ref) {
  const base = opt('base') || 'origin/main';
  const target = git(['rev-parse', '--verify', ref + '^{commit}']).trim();
  const mb = git(['merge-base', base, target]).trim();
  const v = judgeCode(codeChanges(mb, target), { branch: opt('branch') || ref, title: opt('title') || '' });
  const cm = codeMode(gitShow(base, 'data/autopilot.json'));
  if (flag('json')) console.log(JSON.stringify({ ...v, head: target, base: mb, mode: cm }, null, 1));
  else { printCode(v, cm); console.log(`  (commit ${target.slice(0, 7)}, against ${base} at ${mb.slice(0, 7)})`); }
  process.exit(v.verdict === 'held' ? 1 : 0);
}

// --split: the held listings out of the working tree and into <dir>, so the run opens two pull requests, one clean.
// Records are swapped whole, by the keys the gate uses (recordsOf), and each file is written back in its own layout
// (two-space or one-space JSON). Nothing is changed when the split can't be made cleanly.
function split(v, dir, mb, branch, evFile) {
  const held = new Set(v.items.filter(i => i.held.length).map(i => i.key));
  if (v.whole.length) { console.log(`\nNot split: the pull request is held as a whole (${v.whole[0]}). Fix that first, or open it for Josh as it is.`); return; }
  if (!held.size) { console.log('\nNothing to split: nothing is held.'); return; }
  const layout = t => { const j = parse(t); if (j === undefined || j === null) return null; for (const n of [2, 1]) if (t === JSON.stringify(j, null, n) + '\n') return n; return null; };
  const plan = [];
  for (const f of CFG.allow) {
    const beforeText = gitShow(mb, f), afterText = fs.existsSync(path.join(ROOT, f)) ? fs.readFileSync(path.join(ROOT, f), 'utf8') : null;
    if (beforeText === afterText) continue;
    const B = parse(beforeText), A = parse(afterText);
    const keysHere = new Set([...recordsOf(f, B).keys(), ...recordsOf(f, A).keys()].filter(k => held.has(k)));
    if (!keysHere.size) continue;
    const nA = afterText === null ? null : layout(afterText), nB = beforeText === null ? 2 : layout(beforeText);
    if (A === null || A === undefined || !nA || !nB) { console.log(`\nNot split: ${f} isn't laid out the way the gate writes JSON, so its held records must be moved by hand: ${[...keysHere].join(', ')}.`); return; }
    plan.push({ f, B: B ?? (Array.isArray(A) ? [] : {}), A, keys: keysHere, nA, nB });
  }
  const swap = (from, to, keys, f, newAt = null) => {   // "to" with the records named by keys taken from "from" (or taken out)
    const out = JSON.parse(JSON.stringify(to));
    const fromRecs = recordsOf(f, from), coll = { 'p': null, 's': null, 'n': null, 'r': null, 'reading': null, 'c': 'camps', 'd': 'schools', 'b': 'events', 'geo': 'places' }[FILEKEY[f]];
    const rest = path.basename(f, '.json') + ':*';
    const list = coll === null ? out : out[coll];
    if (Array.isArray(list)) {
      const toKeys = [...recordsOf(f, out).keys()].filter(k => k !== rest);
      const fromKeys = [...fromRecs.keys()].filter(k => k !== rest);
      const res = [];   // [key, record], in "to"'s order
      toKeys.forEach((k, i) => { if (!keys.has(k)) res.push([k, list[i]]); else if (fromRecs.has(k)) res.push([k, fromRecs.get(k)]); });
      fromKeys.forEach((k, i) => {   // a held record "to" doesn't have goes in after its nearest neighbour from "from"
        if (!keys.has(k) || res.some(e => e[0] === k)) return;
        if (newAt !== null) { res.splice(Math.min(newAt++, res.length - 1), 0, [k, fromRecs.get(k)]); return; }
        let at = 0;
        for (let j = i - 1; j >= 0; j--) { const x = res.findIndex(e => e[0] === fromKeys[j]); if (x >= 0) { at = x + 1; break; } }
        res.splice(at, 0, [k, fromRecs.get(k)]);
      });
      if (coll === null) return res.map(e => e[1]);
      out[coll] = res.map(e => e[1]);
    } else if (isObj(list)) {
      for (const k of keys) { if (k === rest) continue; const id = k.slice(k.indexOf(':') + 1); if (fromRecs.has(k)) list[id] = fromRecs.get(k); else delete list[id]; }
    }
    if (keys.has(rest) && isObj(out)) {   // the file's own top-level fields, in their order
      const fr = fromRecs.get(rest) || {}, o2 = {};
      for (const k of Object.keys(out)) { if (k === coll) o2[k] = out[k]; else if (k in fr) o2[k] = fr[k]; }
      for (const k of Object.keys(fr)) if (!(k in o2)) o2[k] = fr[k];
      return o2;
    }
    return out;
  };
  fs.mkdirSync(dir, { recursive: true });
  const heldReviews = [];
  for (const { f, B, A, keys, nA, nB } of plan) {
    // The held half's new camps never go at the end of the list: the first half and every later run add theirs there, and
    // git can't merge two additions made in one place, so the held pull request conflicted with main. The place moves up
    // one camp a day, so the held halves of two nights don't meet either. Camps only: a school's page lists its programs in
    // the file's order, and no page lists camps in it.
    const clean = swap(B, A, keys, f), heldOnes = swap(A, B, keys, f, FILEKEY[f] === 'c' ? 31 - Number(TODAY.slice(8)) : null);
    fs.writeFileSync(path.join(ROOT, f), JSON.stringify(clean, null, nA) + '\n');
    // A held review's words stay private until it is published: it goes in no pull request, held or not. The run
    // answers it "held" in its outcomes file, and it waits for Josh on the Needs-you page.
    if (FILEKEY[f] === 'r') { heldReviews.push(...keys); continue; }
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), JSON.stringify(heldOnes, null, nB) + '\n');
  }
  const ev = parse(fs.existsSync(evFile) ? fs.readFileSync(evFile, 'utf8') : null);
  if (isObj(ev) && Array.isArray(ev.items)) {
    const mine = it => it && held.has(it.listing) && !String(it.listing).startsWith('r:');
    fs.mkdirSync(path.join(dir, CFG.evidenceDir), { recursive: true });
    fs.writeFileSync(path.join(dir, CFG.evidenceDir, `${branch}-held.json`), JSON.stringify({ ...ev, run: `${ev.run || branch}-held`, items: ev.items.filter(mine) }, null, 2) + '\n');
    fs.writeFileSync(evFile, JSON.stringify({ ...ev, items: ev.items.filter(it => !mine(it) && !(it && heldReviews.includes(it.listing))) }, null, 2) + '\n');
  }
  const heldListings = [...held].filter(k => !k.startsWith('r:'));
  if (heldListings.length) {
    console.log(`\nSplit: ${plural(heldListings.length, 'held listing')} (${heldListings.join(', ')}) moved to ${dir}. The working tree now has only what would publish: run the gate again, then commit it.`);
    console.log(`For the second pull request: git switch -c ${branch}-held ${mb.slice(0, 12)}, copy ${dir}/. over the repository, commit, push, and open it for Josh.`);
  } else console.log('\nSplit: no listing is held, so there is no second pull request. The working tree now has only what would publish: run the gate again, then commit it.');
  if (heldReviews.length) console.log(`Held reviews (${heldReviews.join(', ')}) are taken out of your work and put in no pull request: a review's words stay private until it is published. Answer each one "held" in your outcomes file, with no "pr".`);
}
// --draft: a record for every changed value that has none yet, for the run to fill in (source, quote, how).
function draft(v, evFile, before, after) {
  const ev = parse(fs.existsSync(evFile) ? fs.readFileSync(evFile, 'utf8') : null) || { run: path.basename(evFile, '.json'), items: [] };
  const have = new Set(ev.items.flatMap(i => (i.fields || []).map(f => `${i.listing} ${f.path}`)));
  let n = 0;
  for (const i of v.items) {
    if (i.key.startsWith('b:')) continue;   // an event: never a run's (the pull request is held as a whole)
    if (i.key.startsWith('r:')) {   // a review: one record of kind "review", with no fields (the gate asks the site about it)
      if (/^r:v[0-9a-f]{10}$/.test(i.key) && !ev.items.some(x => x.listing === i.key)) { ev.items.push({ item: i.key.slice(2), kind: 'review', listing: i.key, outcome: 'published' }); n++; }
      continue;
    }
    const leaves = []; const walk = c => { const k = expand(c); if (k) k.forEach(walk); else leaves.push(c); }; i.changes.forEach(walk);
    const add = leaves.filter(c => !have.has(`${i.key} ${c.path}`)).map(c => ({ path: c.path, old: c.old ?? null, new: c.new ?? null, source: '', quote: '', read: TODAY, how: 'fetch' }));
    if (!add.length) continue;
    let it = ev.items.find(x => x.listing === i.key);
    if (!it) { it = { item: i.key.startsWith('s:') ? `school:${i.key.slice(2)}` : `monthly:${i.key.slice(2)}`, kind: i.kind === 'new' ? (i.key.startsWith('s:') ? 'new-school' : 'new-listing') : 'update', listing: i.key, outcome: 'published', fields: [] }; ev.items.push(it); }
    it.fields.push(...add); n += add.length;
  }
  fs.mkdirSync(path.dirname(evFile), { recursive: true });
  fs.writeFileSync(evFile, JSON.stringify(ev, null, 2) + '\n');
  console.log(`Added ${plural(n, 'record')} to ${path.relative(ROOT, evFile)}: fill in each one's source, quote and how.`);
}

// ---------------------------------------------------------------- replay and the shadow report
// Evidence for a change made before evidence files existed: the listing's own stored pages, read now, and the
// shortest stretch of a page (300 characters at most) that holds every new number. Words with no numbers count
// only when the value itself is on the page.
async function synthesize(items, recs, rules) {
  const records = [];
  await Promise.all([...items.values()].map(async it => {
    const r = recs[it.key]; if (!r || !r.after || !/^[pcsd]:/.test(it.key)) return;
    const urls = [...new Set([r.after.website, ...collectUrls(r.after), ...collectUrls(r.before)].filter(isUrl))].slice(0, 12);
    const leaves = []; const walk = c => { const k = expand(c); if (k) k.forEach(walk); else leaves.push(c); }; it.changes.forEach(walk);
    for (const c of leaves) {
      if (c.new === undefined) continue;
      const need = newTokens(c.old, c.new);
      for (const u of urls) {
        const pg = await readPage(u, ruleHow(u, rules)); if (!pg.ok) continue;
        let quote = null;
        const added = typeof c.old === 'string' && typeof c.new === 'string' && c.new.includes(c.old) ? c.new.replace(c.old, '').trim() : c.new;   // the words a longer value added
        if (need.length) quote = windowWith(pg.joined, need);
        else if (typeof added === 'string' && added.length && added.length <= CFG.quoteMax && !isUrl(added) && pg.normed.includes(norm(added))) quote = added;
        else if (isUrl(c.new) && (pg.links || []).some(l => normUrl(l) === normUrl(c.new))) quote = '';
        if (quote !== null) { records.push({ item: it.key, kind: 'update', outcome: 'published', listing: it.key, path: c.path, old: c.old ?? null, new: c.new ?? null, source: u, quote, read: TODAY, how: ruleHow(u, rules) }); break; }
      }
    }
  }));
  return records;
}
function collectUrls(v) { const out = []; const walk = x => { if (typeof x === 'string') { if (isUrl(x)) out.push(x); } else if (Array.isArray(x)) x.forEach(walk); else if (isObj(x)) Object.values(x).forEach(walk); }; walk(v); return out; }
function windowWith(text, need) {
  const hits = tokens(text).filter(t => need.some(n => tokenIn(n, [t])));
  let best = null;
  for (let i = 0; i < hits.length; i++) {
    for (let j = i; j < hits.length && hits[j].end - hits[i].pos <= CFG.quoteMax; j++) {
      if (need.every(n => tokenIn(n, hits.slice(i, j + 1)))) { const len = hits[j].end - hits[i].pos; if (!best || len < best.to - best.from) best = { from: hits[i].pos, to: hits[j].end }; break; }
    }
  }
  if (!best) return null;
  // Widen to the whole line where it fits, and always end on a word boundary, so the quote is found again as it is.
  const ls = text.lastIndexOf('\n', best.from) + 1; let le = text.indexOf('\n', best.to); if (le < 0) le = text.length;
  let from = ls, to = le;
  if (to - from > CFG.quoteMax) { const spare = CFG.quoteMax - (best.to - best.from); from = Math.max(ls, best.from - Math.floor(spare / 2)); to = Math.min(le, from + CFG.quoteMax); }
  while (from > ls && /\S/.test(text[from - 1])) from++;
  while (to < le && /\S/.test(text[to])) to--;
  const q = text.slice(from, to).trim();
  return q.length && q.length <= CFG.quoteMax ? q : null;
}

async function listRunPRs(state = 'all') {
  const out = [];
  for (let page = 1; page <= 5; page++) {
    const list = await ghOk('GET', `/repos/${REPO}/pulls?state=${state}&per_page=100&page=${page}`);
    out.push(...list.filter(p => CFG.branches.some(b => p.head.ref.startsWith(b))));
    if (list.length < 100) break;
  }
  return out.sort((a, b) => a.number - b.number);
}

async function replay(from) {
  const only = (opt('only') || '').split(',').filter(Boolean).map(Number);
  const prs = (await listRunPRs('closed')).filter(p => p.number >= from && (!only.length || only.includes(p.number)));
  const rows = [];
  for (const pr of prs) {
    const merged = !!pr.merged_at;
    let beforeRef, afterRef;
    try {
      if (merged) { git(['fetch', '--no-tags', '--depth=2', 'origin', pr.merge_commit_sha]); afterRef = pr.merge_commit_sha; beforeRef = git(['rev-parse', `${afterRef}^1`]).trim(); }
      else { git(['fetch', '--no-tags', '--depth=100', 'origin', pr.head.sha, pr.base.sha]); afterRef = pr.head.sha; beforeRef = git(['merge-base', pr.base.sha, pr.head.sha]).trim(); }
    } catch (e) { rows.push({ pr: pr.number, branch: pr.head.ref, josh: merged ? 'merged' : 'closed', error: 'its commits could not be fetched: ' + String(e.message).split('\n')[0] }); continue; }
    const changed = git(['diff', '--name-only', beforeRef, afterRef]).split('\n').filter(Boolean);
    const before = filesAt(beforeRef), after = filesAt(afterRef);
    const evText = gitShow(afterRef, CFG.evidenceDir + pr.head.ref + '.json');
    let built = null, v;
    if (evText === null) {
      // Build the evidence it can, then judge with it. The build and tests are not repeated: the code has moved on.
      const probe = await judge({ before, after, changed, evidenceText: JSON.stringify({ run: 'replay', items: [] }), branch: pr.head.ref, buildCheck: false });
      const items = new Map(probe.items.map(i => [i.key, i]));
      const recs = {}; for (const i of probe.items) { const f = Object.keys(FILEKEY).find(k => FILEKEY[k] === i.key.split(':')[0]); const B = recordsOf(f, before[f]), A = recordsOf(f, after[f]); recs[i.key] = { before: B.get(i.key), after: A.get(i.key) }; }
      const rules = [...readingRules(before['data/reading.json']), ...readingRules(after['data/reading.json'])];
      const records = await synthesize(items, recs, rules);
      const grouped = new Map(); for (const r of records) { if (!grouped.has(r.listing)) grouped.set(r.listing, []); grouped.get(r.listing).push(r); }
      const leavesTotal = probe.items.reduce((n, i) => { let k = 0; const walk = c => { const x = expand(c); if (x) x.forEach(walk); else if (c.new !== undefined) k++; }; i.changes.forEach(walk); return n + k; }, 0);
      built = { records: records.length, leaves: leavesTotal };
      v = await judge({ before, after, changed: [...changed, CFG.evidenceDir + pr.head.ref + '.json'], evidenceText: JSON.stringify({ run: 'replay-' + pr.number, items: [...grouped].map(([l, fs2]) => ({ item: l, kind: 'update', outcome: 'published', listing: l, fields: fs2.map(({ path: p, old, new: nw, source, quote, read, how }) => ({ path: p, old, new: nw, source, quote, read, how })) })) }), branch: pr.head.ref, buildCheck: false });
    } else v = await judge({ before, after, changed, evidenceText: evText, branch: pr.head.ref, buildCheck: false });
    const reasons = {}; for (const r of [...v.whole, ...v.items.flatMap(i => i.held)]) { const k = r.replace(/“[^”]*”|\([^)]*\)|\b\d[\d.,-]*\b|https?:\/\/\S+|[\w.-]+\.(org|com|net|gov|edu)\S*/g, '…').replace(/\s+/g, ' ').slice(0, 110); reasons[k] = (reasons[k] || 0) + 1; }
    rows.push({ pr: pr.number, branch: pr.head.ref, josh: merged ? 'merged' : 'closed', gate: v.verdict, listings: v.counts.listings, changes: v.counts.changes, publish: v.counts.publish, held: v.counts.held, whole: v.whole, built, reasons, items: v.items.filter(i => i.held.length).map(i => ({ key: i.key, held: i.held })) });
    console.log(`#${pr.number} ${pr.head.ref}: Josh ${merged ? 'merged' : 'closed'} it; the gate would have ${v.verdict === 'publish' ? 'merged it' : v.verdict === 'nothing' ? 'found nothing to publish' : 'held it'} (${v.counts.publish} of ${v.counts.listings} listings clean${built ? `; evidence built for ${built.records} of ${built.leaves} values` : ''}).`);
  }
  if (browser) await browser.close().catch(() => {});
  const md = replayMarkdown(rows, from);
  if (opt('out')) { fs.writeFileSync(opt('out'), JSON.stringify({ from, today: TODAY, rows }, null, 1)); fs.writeFileSync(opt('out').replace(/\.json$/, '') + '.md', md); }
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  console.log('\n' + md);
}
function replayMarkdown(rows, from) {
  const out = [`## Replay of the runs' pull requests from #${from}`, '', '| Pull request | Josh | The gate | Listings clean | Values with evidence |', '|---|---|---|---|---|'];
  for (const r of rows) out.push(r.error ? `| #${r.pr} ${r.branch} | ${r.josh} | ${r.error} | | |` : `| #${r.pr} ${r.branch} | ${r.josh} | ${r.gate === 'publish' ? 'would merge' : r.gate === 'nothing' ? 'nothing to check' : 'would hold'} | ${r.publish} of ${r.listings} | ${r.built ? `${r.built.records} of ${r.built.leaves} (${r.built.leaves ? Math.round(100 * r.built.records / r.built.leaves) : 0}%)` : 'evidence file'} |`);
  const bad = rows.filter(r => r.gate === 'publish' && r.josh === 'closed');
  out.push('', bad.length ? `**${plural(bad.length, 'pull request')} the gate would have merged that Josh closed: ${bad.map(r => '#' + r.pr).join(', ')}.**` : '**None that the gate would have merged and Josh closed.**');
  for (const r of rows.filter(x => !x.error && x.gate === 'held')) { out.push('', `Why #${r.pr} would be held (most common first):`); for (const [k, n] of Object.entries(r.reasons).sort((a, b) => b[1] - a[1]).slice(0, 8)) out.push(`- ${n} × ${k}`); }
  return out.join('\n') + '\n';
}

async function report() {
  const prs = await listRunPRs('all');
  const rows = [];
  for (const pr of prs) {
    const comments = await ghOk('GET', `/repos/${REPO}/issues/${pr.number}/comments?per_page=100`);
    const c = (comments || []).filter(x => (x.body || '').includes(`<!-- ${MARK} `)).pop();
    if (!c) continue;
    const meta = parse((/<!-- pas-gate (\{.*?\}) -->/.exec(c.body) || [])[1]) || {};
    rows.push({ pr: pr.number, branch: pr.head.ref, at: c.created_at.slice(0, 10), gate: meta.verdict, changes: meta.changes || 0, josh: pr.merged_at ? 'merged' : pr.state === 'closed' ? 'closed' : 'open' });
  }
  const decided = rows.filter(r => r.josh !== 'open');
  const judged = decided.reduce((n, r) => n + r.changes, 0);
  const wrong = decided.filter(r => r.gate === 'publish' && r.josh === 'closed');
  const first = rows.map(r => r.at).sort()[0];
  const days = first ? daysBetween(first, TODAY) : 0;
  const out = ['## Shadow report', '', `${plural(rows.length, 'run pull request')} the gate has commented on since ${first || '(none yet)'}.`, '', '| Pull request | The gate said | Josh | Changes |', '|---|---|---|---|'];
  for (const r of rows) out.push(`| #${r.pr} ${r.branch} | ${r.gate === 'publish' ? 'would merge' : r.gate === 'held' ? 'held' : r.gate || '?'} | ${r.josh} | ${r.changes} |`);
  out.push('', `**The test for switching on:** five shadow days (${days} so far), at least 30 changes judged (${judged} on decided pull requests), and none the gate would have merged that Josh rejected (${wrong.length}${wrong.length ? ': ' + wrong.map(r => '#' + r.pr).join(', ') : ''}).`);
  out.push(days >= 5 && judged >= 30 && !wrong.length ? '**Passed: autopilot can be switched on.**' : '**Not passed yet: keep merging by hand.**');
  out.push('', 'Held pull requests that Josh merged anyway are the ones to read when tuning the rules: each hold should have been worth his look.');
  let md = out.join('\n') + '\n';
  if (opt('with-replay') && fs.existsSync(opt('with-replay'))) md += '\n' + replayMarkdown(JSON.parse(fs.readFileSync(opt('with-replay'), 'utf8')).rows, JSON.parse(fs.readFileSync(opt('with-replay'), 'utf8')).from);
  if (opt('out')) fs.writeFileSync(opt('out'), md);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  console.log(md);
}

export const _reset = () => { pages.clear(); ages.clear(); asked.clear(); toldAsked.clear(); codeAsked.clear(); eventsAsked.clear(); };
export { windowWith, onTemplate, readEvidence, gh, ghOk, eligible, toldLines, CFG, MARK, READY, REPO, TODAY };
export const CODE_CFG = CODE;

// ---------------------------------------------------------------- start
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (flag('local')) await local();
    else if (opt('code')) codeRef(opt('code'));
    else if (opt('pr') && opt('stage')) await prStage(+opt('pr'), path.resolve(opt('stage')));
    else if (opt('pr') && opt('judge')) { await prJudge(+opt('pr'), path.resolve(opt('judge')), opt('tests') || 'skipped', flag('post'), !flag('no-build'), opt('tested-head') || ''); }
    else if (opt('replay')) await replay(+opt('replay'));
    else if (flag('report')) await report();
    else { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(0, 44).join('\n')); process.exit(2); }
    process.exit(0);
  } catch (e) { console.error('The gate stopped: ' + (e && e.stack || e)); process.exit(2); }
}
