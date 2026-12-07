// Gives each sign-up date a kind, from the words of its label (Phase 14, Part 2: the sign-up calendar). A date in a
// program's register.dates or a camp's "dates" can carry "kind": "open" (sign-ups open: what a date without one means),
// "early" (a lower price ends), "aid" (aid or scholarship applications are due) or "last" (the last day to enroll).
// It was run once, in the pull request that added kinds, to set them on the dates already in the data. The runs write
// a kind themselves from then on, so it only matters again if dates without one pile up.
//
//   node scripts/date-kinds.mjs            print the kind it would choose for each date without one, change nothing
//   node scripts/date-kinds.mjs --write    the same, and write them into data/programs.json and data/camps.json
//
// It never changes a kind a date already has. Its guess is only a guess: read what it printed. A line marked "check"
// is one whose label doesn't fit any of the four kinds well, so it got the nearest one.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const WRITE = process.argv.includes('--write');

// The rules, in order. The first that matches decides.
const AID = /\b(financial aid|scholarships?|aid applications?|tuition assistance|financial assistance|fee waivers?)\b/i;
const PRICE = /early[- ]?bird|\d+% off|\$[\d,]+ off|\bsave \$|\bdiscount|\brate\b|\bprice\b/i;
const ENDS = /\b(last day|ends?|until|before|deadline|through)\b/i;
const LAST = /\b(last day|deadline|closes|closed|until this day)\b/i;
const ODD = /\b(change|refund|refundable|withdraw|cancel)/i;   // a deadline that isn't about signing up: the nearest kind, flagged
export function kindOf(label) {
  const t = String(label || '');
  if (AID.test(t)) return { kind: 'aid', why: 'names aid or a scholarship' };
  if (PRICE.test(t) && ENDS.test(t)) return { kind: 'early', why: 'a lower price that ends' };
  if (LAST.test(t)) return { kind: 'last', why: ODD.test(t) ? 'a last day, but not to enroll' : 'a last day or a deadline', check: ODD.test(t) };
  return { kind: 'open', why: /\bopens?\b|\bregistration\b|\bsign-ups?\b|\benrollment\b/i.test(t) ? 'sign-ups open' : 'nothing else fits', check: !/\bopens?\b|\bregistration\b|\bsign-ups?\b|\benrollment\b/i.test(t) };
}

// Each file is written back the way it is laid out (programs.json indents by two spaces, camps.json by one).
const files = [
  ['data/programs.json', d => d.map(p => [p.id, p.register?.dates || []])],
  ['data/camps.json', d => d.camps.map(c => [c.id, c.dates || []])],
];
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let n = 0, set = 0, check = 0;
  for (const [rel, lists] of files) {
    const file = path.join(ROOT, rel), text = fs.readFileSync(file, 'utf8'), data = JSON.parse(text);
    const indent = (/^\[?\{?\n( +)/.exec(text) || [, '  '])[1].length;
    console.log(`\n${rel}`);
    for (const [id, dates] of lists(data)) for (const d of dates) {
      n++;
      if (d.kind) { console.log(`  kept   ${d.kind.padEnd(5)} ${id} ${d.date}: ${d.label}`); continue; }
      const k = kindOf(d.label);
      d.kind = k.kind; set++;
      if (k.check) check++;
      console.log(`  ${k.check ? 'check' : 'set  '}  ${k.kind.padEnd(5)} ${id} ${d.date}: ${d.label}  (${k.why})`);
    }
    if (WRITE) fs.writeFileSync(file, JSON.stringify(data, null, indent) + (text.endsWith('\n') ? '\n' : ''));
  }
  console.log(`\n${n} date(s); ${set} given a kind${check ? `, ${check} marked "check"` : ''}.${WRITE ? ' Written.' : ' Nothing written: add --write to keep them.'}`);
}
