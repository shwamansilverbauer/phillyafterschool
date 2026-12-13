// What the review run has to read (step W2; docs/runs/review-run.md). Reads queue/code.json, the code pull requests the
// site lists as not yet read at the commit each is at, from a clone of the ops repository, leaves out each one already
// answered at that commit in any reviews/*.json (the site takes a run's answers in within the hour, so the list can lag
// behind them), and prints what is left, oldest pull request first, as many as one run reads. It reads two folders and
// changes nothing, so a run with nothing to read ends at once.
//
//   node scripts/review-work.mjs <ops clone> [--max 5] [--json]
//
// With --json it prints { written, total, left, run, todo: [{ pr, branch, commit, title, opened }] }: "run" is the name
// of this run's answers file, reviews/<run>.json (review-YYYY-MM-DD-HHMM, Philadelphia time). Without, a line per pull
// request. Exit code 0 either way; "Nothing to do." is the signal to stop.
// Tests: tests/cases/55-api-code-review.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const MAX = 5;   // pull requests read in one run, at most; the rest wait for the next one

// The name of a review run's files: review-YYYY-MM-DD-HHMM, Philadelphia time.
export function runName(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map(x => [x.type, x.value]));
  return `review-${p.year}-${p.month}-${p.day}-${p.hour}${p.minute}`;
}

export function work(ops, max = MAX) {
  const read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  const queue = read(path.join(ops, 'queue', 'code.json'));
  const answered = new Set();
  const dir = path.join(ops, 'reviews');
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter(x => x.endsWith('.json')).sort() : []) {
    const doc = read(path.join(dir, f));
    for (const x of doc && Array.isArray(doc.items) ? doc.items : []) if (x && Number.isInteger(x.pr) && typeof x.commit === 'string' && (x.answer === 'ok' || x.answer === 'hold')) answered.add(x.pr + ' ' + x.commit.toLowerCase());
  }
  const items = (queue && Array.isArray(queue.items) ? queue.items : []).filter(x => x && Number.isInteger(x.pr) && x.pr > 0 && typeof x.commit === 'string' && /^[0-9a-f]{40}$/.test(x.commit));
  const open = items.filter(x => !answered.has(x.pr + ' ' + x.commit)).sort((a, b) => a.pr - b.pr);
  const todo = open.slice(0, max).map(x => ({ pr: x.pr, branch: String(x.branch || ''), commit: x.commit, title: String(x.title || ''), opened: String(x.opened || '') }));
  return { written: queue && queue.written || null, total: open.length, left: open.length - todo.length, run: runName(), todo, missing: !queue };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const ops = args.find(a => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--max');
  const i = args.indexOf('--max'); const max = i >= 0 ? Math.max(1, parseInt(args[i + 1], 10) || MAX) : MAX;
  if (!ops || !fs.existsSync(ops)) { console.error('Usage: node scripts/review-work.mjs <a clone of the ops repository> [--max 5] [--json]'); process.exit(2); }
  const w = work(ops, max);
  if (args.includes('--json')) { console.log(JSON.stringify(w, null, 1)); process.exit(0); }
  if (w.missing) console.log('There is no queue/code.json in the ops repository yet.');
  if (!w.todo.length) { console.log('Nothing to do.'); process.exit(0); }
  console.log(`${w.total} code pull request(s) to read${w.left ? `; this run reads the oldest ${w.todo.length}, and ${w.left} wait for the next run` : ''}. List written ${w.written || '(unknown)'}. Answers file: reviews/${w.run}.json`);
  for (const x of w.todo) console.log(`  #${x.pr}  ${x.commit.slice(0, 7)}  ${x.branch}  ${x.title}`.slice(0, 160));
}
