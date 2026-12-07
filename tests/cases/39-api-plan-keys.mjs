// "On my plans" on the sign-up calendar (Phase 14, Part 2): GET plan_keys gives a signed-in household the listings on
// its own plans, by plan (the after-school weeks, their weekend days, the days off, the summer), and nothing else: no
// child's name, no day, no note, nothing typed. A co-parent gets the same; someone signed out gets nothing.
import { test, ok, eq, deepEq, includes, excludes, person } from '../lib/harness.mjs';
import { pickupPair, weekendProgram, dayOffProgram, twoCamps, upcomingDaysOff, schoolYearStart } from '../lib/data.mjs';

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const empty = () => Object.fromEntries(DAYS.map(d => [d, []]));

test('plan_keys: the listings on the household’s own plans, by plan, with no child’s name or day in it; a co-parent sees the same, a stranger nothing', async (ctx) => {
  await ctx.api().fails('GET', 'plan_keys', null, 'signin', 401);
  const pat = person(ctx, 'Pat', 'Lee', 'plankeys');
  eq(JSON.stringify((await pat.okay('GET', 'plan_keys')).plans), JSON.stringify({ after: [], weekend: [], off: [], summer: [] }), 'no plans, nothing');
  const { entry, program } = pickupPair();
  const { program: wp, day: wd } = weekendProgram();
  const off = dayOffProgram();
  const { season, ids } = twoCamps();
  const y = schoolYearStart(), day = upcomingDaysOff()[0];
  await pat.okay('POST', 'week_save', { week: { name: 'Zelphina', now: { ...empty(), mon: [entry, entry], [wd]: [wp.id] }, next: { ...empty(), tue: [entry] } } });
  await pat.okay('POST', 'daysoff_save', { daysoff: { y, kids: [{ name: 'Zelphina', d: { [day]: off.id } }] } });
  await pat.okay('POST', 'summer_save', { summer: { y: season, kids: [{ name: 'Thaddeus', w: { [`${season}-07-06`]: [ids[0], 'home'], [`${season}-07-13`]: [ids[1]] } }] } });
  const r = await pat.okay('GET', 'plan_keys');
  deepEq(r.plans.after, ['p:' + program.id], 'the weekday program, once, from this week and next');
  deepEq(r.plans.weekend, ['p:' + wp.id]);
  deepEq(r.plans.off, ['p:' + off.id]);
  deepEq(r.plans.summer, ids.map(id => 'c:' + id), 'the camps, and not a week at home');
  const raw = JSON.stringify(r);
  for (const word of ['Zelphina', 'Thaddeus', day, `${season}-07-06`, wd]) excludes(raw, word, 'nothing but the listings');
  deepEq(Object.keys(r).sort(), ['ok', 'plans']);
  // A co-parent shares the household's plans, so the same keys.
  const dana = person(ctx, 'Dana', 'Reyes', 'plankeys2');
  await pat.okay('POST', 'coparent_invite', { email: dana.email });
  await dana.okay('POST', 'coparent_accept', { keep: 'theirs' });
  deepEq((await dana.okay('GET', 'plan_keys')).plans, r.plans);
  // Someone else's household is its own.
  const zoe = person(ctx, 'Zoe', 'Ng', 'plankeys3');
  deepEq((await zoe.okay('GET', 'plan_keys')).plans.after, []);
});
