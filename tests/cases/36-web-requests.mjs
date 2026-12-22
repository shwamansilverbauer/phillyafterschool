// Asks (Phase 14, Part 1) in a browser: the "Ask for pickup" button for the school saved on the device, the page after
// asking, the profile's "What you've asked for", the managers' "Families asking", and the new account's one screen
// asking whether it wants its school's dates, with nothing ticked. Uses the hidden premium test listing, which picks up
// from Nebinger only.
import { test, ok, eq, deepEq, includes, excludes, someone } from '../lib/harness.mjs';
import { programs, schools, holder } from '../lib/data.mjs';
import { openPart } from '../lib/managers.mjs';

const L = 'p:test-listing-premium';
const PAGE = '/programs/test-listing-premium/';
const S = schools().filter(s => s.id !== 'nebinger');
const flat = s => s.replace(/\s+/g, ' ').trim();
const saveSchool = (t, s) => t.ctx.addInitScript(([id, name]) => { try { localStorage.setItem('pas-my-school', JSON.stringify({ id, name })); } catch (e) { /* storage blocked */ } }, [s.id, s.shortName]);

test('a program’s page: “Ask for pickup” for the saved school, one tap with no days to choose, the page after asking, and Stop', async (ctx) => {
  const s = S[90];
  const b = await ctx.browser();
  const pat = ctx.api().as(someone('webask'), 'Pat', 'Lee');
  const t = await b.context(ctx.site, { sid: pat.cookie });
  await saveSchool(t, s);
  const page = await t.open(PAGE);
  await page.waitForSelector('#ask-pickup .ask-btn');
  eq(flat(await page.locator('#ask-pickup .ask-btn').innerText()), `Ask for pickup from ${s.shortName}`);
  includes(flat(await page.locator('#ask-pickup').innerText()), 'never who');
  eq(await page.locator('#ask-pickup .ask-days, #ask-pickup button.day').count(), 0, 'no days to choose');
  await page.click('#ask-pickup .ask-btn');
  await page.waitForSelector('#ask-pickup .ask-done');
  const said = flat(await page.locator('#ask-pickup').innerText());
  includes(said, 'Asked on'); includes(said, `for pickup from ${s.shortName}.`);
  const mine = (await pat.okay('GET', 'profile')).requests;
  eq(mine.length, 1); eq(mine[0].school, s.id); deepEq(mine[0].days, []);
  // Analytics hears the kind of ask, the step and the kind of program: never the school or the listing.
  const ev = await page.evaluate(() => (window.dataLayer || []).filter(x => x.event === 'pas_request'));
  ok(ev.some(x => x.step === 'asked' && x.request_kind === 'pickup' && x.program_type === 'art'), JSON.stringify(ev));
  excludes(JSON.stringify(ev), s.id); excludes(JSON.stringify(ev), 'test-listing');
  // It stays asked on the next visit, and Stop takes it back.
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('#ask-pickup .ask-done');
  await page.click('#ask-pickup button.clear');
  await page.waitForSelector('#ask-pickup .ask-btn');
  includes(flat(await page.locator('#ask-pickup').innerText()), 'Stopped.');
  eq((await pat.okay('GET', 'profile')).requests.length, 0);
  // The school it already picks up from gets no button.
  const t2 = await b.context(ctx.site, { sid: pat.cookie });
  await saveSchool(t2, schools().find(x => x.id === 'nebinger'));
  const p2 = await t2.open(PAGE);
  await p2.waitForTimeout(300);
  ok(await p2.locator('#ask-pickup').isHidden(), 'no ask for a school it serves');
  eq(t.errors.length + t2.errors.length, 0, t.errors.concat(t2.errors).join(' | '));
  await t.close(); await t2.close();
});

test('signed out, the button opens the sign-in form in place; with no school saved it asks which school first', async (ctx) => {
  const b = await ctx.browser();
  const t = await b.context(ctx.site);
  const page = await t.open(PAGE);
  await page.waitForSelector('#ask-pickup .ask-btn');
  eq(flat(await page.locator('#ask-pickup .ask-btn').innerText()), 'Ask for pickup from my school');
  await page.click('#ask-pickup .ask-btn');
  await page.waitForSelector('#ask-pickup .ask-pick select option[value]', { state: 'attached' });
  const opts = await page.locator('#ask-pickup .ask-pick select option').evaluateAll(os => os.map(o => o.value));
  ok(opts.length > 50, 'the schools with a page'); ok(!opts.includes('nebinger'), 'not the one it already serves');
  await page.selectOption('#ask-pickup .ask-pick select', S[91].id);
  await page.click('#ask-pickup .ask-pick button[type=submit]');
  await page.waitForSelector('#ask-pickup .ask-signin .signin input[type=email]');
  includes(flat(await page.locator('#ask-pickup .ask-signin').innerText()), 'your ask goes to Test Listing (Premium)');
  eq(await page.evaluate(() => JSON.parse(localStorage.getItem('pas-my-school') || 'null').id), S[91].id, 'the school picked is this device’s school now');
  eq(t.errors.length, 0, t.errors.join(' | '));
  await t.close();
});

test('a school page: the card of a program listed as nearby asks for that school, unless the device has another school saved', async (ctx) => {
  let pair = null;
  for (const s of schools()) { const p = programs().find(x => x.schools && x.schools[s.id] && x.schools[s.id].relation === 'nearby' && !x.scope); if (p) { pair = { p, s }; break; } }
  ok(pair, 'a program listed as nearby a school');
  const b = await ctx.browser();
  const t = await b.context(ctx.site);
  const page = await t.open(`/${pair.s.id}/`);
  const slot = page.locator(`[data-ask="p:${pair.p.id}"][data-ask-school="${pair.s.id}"]`);
  await slot.locator('.ask-btn').waitFor();
  eq(flat(await slot.locator('.ask-btn').innerText()), `Ask for pickup from ${pair.s.shortName}`);
  const other = schools().find(x => x.id !== pair.s.id);
  const t2 = await b.context(ctx.site);
  await saveSchool(t2, other);
  const p2 = await t2.open(`/${pair.s.id}/`);
  await p2.waitForTimeout(300);
  ok(await p2.locator(`[data-ask="p:${pair.p.id}"][data-ask-school="${pair.s.id}"]`).isHidden(), 'a family at another school isn’t asked to');
  eq(t.errors.length + t2.errors.length, 0, t.errors.concat(t2.errors).join(' | '));
  await t.close(); await t2.close();
});

test('the All programs page: the button under each program listed as near the saved school, and it follows the school picked there', async (ctx) => {
  // A program near a school (not a school's own clubs), and a second school on the list it isn't near.
  let pair = null;
  for (const s of schools()) { const p = programs().find(x => x.schools && x.schools[s.id] && x.schools[s.id].relation === 'nearby' && !(x.types || []).includes('clubs')); if (p) { pair = { p, s }; break; } }
  ok(pair, 'a program listed as nearby a school');
  const other = schools().find(x => x.id !== pair.s.id && !pair.p.schools[x.id] && programs().some(p => p.schools && p.schools[x.id] && !(p.types || []).includes('clubs')));
  const b = await ctx.browser();
  const t = await b.context(ctx.site);
  await saveSchool(t, pair.s);
  const page = await t.open('/programs/');
  const slot = page.locator(`.ask-row[data-ask="p:${pair.p.id}"]`);
  await slot.locator('.ask-btn').waitFor();
  eq(flat(await slot.locator('.ask-btn').innerText()), `Ask for pickup from ${pair.s.shortName}`);
  ok(await page.evaluate(id => { const row = document.getElementById(id); return !!row && !!row.nextElementSibling && row.nextElementSibling.matches('.ask-row'); }, pair.p.id), 'right after its row, outside the row’s link');
  eq(await page.locator('.ask-row .ask-btn').count(), await page.locator(`.ask-row[data-ask-near*="${pair.s.id}"] .ask-btn`).count(), 'only under programs near that school');
  eq(await page.locator('.ask-row button.day').count(), 0, 'no days to choose');
  // A filter that hides the row hides its ask with it.
  await page.evaluate(id => { document.getElementById(id).hidden = true; }, pair.p.id);
  ok(await slot.isHidden(), 'gone with its row');
  await page.evaluate(id => { document.getElementById(id).hidden = false; }, pair.p.id);
  // Picking another school in "Showing what works for" moves the asks to that school's nearby programs.
  if (other) {
    await page.click('.focus-change');
    await page.selectOption('.focus-pick', other.id);
    await page.waitForTimeout(300);
    ok(await slot.isHidden(), 'not under a program that isn’t near the school picked');
  }
  eq(t.errors.length, 0, t.errors.join(' | '));
  await t.close();
});

test('the profile lists what the household asked for, with the answer, and Stop; the managers see “Families asking” and answer', async (ctx) => {
  const s = S[92];
  const b = await ctx.browser();
  const fam = ctx.api().as(someone('webaskp'), 'Ana', 'Diaz'), fam2 = ctx.api().as(someone('webaskp2'), 'Ben', 'Ito');
  await fam.okay('POST', 'request_add', { kind: 'pickup', listing: L, school: s.id });
  await fam2.okay('POST', 'request_add', { kind: 'pickup', listing: L, school: s.id });
  // The manager's Overview tab: the count by school and three answers.
  const t0 = Date.now().toString(36);
  const mgr = await holder(ctx, L, `webmgr${t0}@phillyafterschool.org`);
  const tm = await b.context(ctx.site, { sid: mgr.cookie });
  const mp = await tm.open('/managers/');
  await openPart(mp, 'asking');
  await mp.waitForSelector('.claim-req li');
  const row = mp.locator('.claim-req li', { hasText: `Pickup from ${s.shortName}` });
  includes(flat(await row.innerText()), `Pickup from ${s.shortName}: 2 families.`);
  excludes(flat(await mp.locator('.claim-req').innerText()), 'Ana');
  await row.locator('button', { hasText: 'Not this year' }).click();
  await row.locator('button[aria-pressed="true"]', { hasText: 'Not this year' }).waitFor();   // the box draws again with the answer on
  includes(flat(await row.innerText()), 'You said not this year.');
  // "We pick up there now" opens the listing's own pickup schools, with this one picked.
  await mp.locator('.claim-req li', { hasText: `Pickup from ${s.shortName}` }).locator('button', { hasText: 'We pick up there now' }).click();
  await mp.waitForTimeout(200);
  eq(await mp.evaluate(([id, sid]) => { const el = document.getElementById('lf-pick-' + id); return el ? Array.prototype.filter.call(el.options, o => o.selected).map(o => o.value).join(',') : 'none'; }, [L, s.id]), s.id);
  eq(tm.errors.length, 0, tm.errors.join(' | '));
  await tm.close();
  // The family's profile: the ask, the program's answer, and Stop.
  const t = await b.context(ctx.site, { sid: fam.cookie });
  const page = await t.open('/profile/');
  await page.waitForSelector('#asked .pc-asks li');
  const line = flat(await page.locator('#asked').innerText());
  includes(line, 'Test Listing (Premium)'); includes(line, `Pickup from ${s.shortName}, asked`); includes(line, 'can’t add that school this year');
  await page.click('#asked .pc-asks li button');
  await page.waitForFunction(() => /Nothing yet/.test(document.getElementById('asked').textContent));
  eq((await fam.okay('GET', 'profile')).requests.length, 0);
  eq(t.errors.length, 0, t.errors.join(' | '));
  await t.close();
  if (mgr.made) await mgr.okay('POST', 'claim_drop', { listing: L });
});

test('a new account is asked once, on a screen of its own and with nothing ticked, whether it wants its school’s dates', async (ctx) => {
  const s = S[93];
  const b = await ctx.browser();
  const run = async (yes, sunday) => {
    const acct = ctx.api().as(someone('webff'));   // no name yet: the account page asks for it first
    const t = await b.context(ctx.site, { sid: acct.cookie });
    const page = await t.open('/account/');
    await page.waitForSelector('#new-first');
    await page.fill('#new-first', 'Rae'); await page.fill('#new-last', 'Cho');
    await page.selectOption('#new-school', s.id);
    await page.click('#account form button[type=submit]');
    await page.waitForSelector('#first-follow');
    eq(flat(await page.locator('#first-follow h2').textContent()), `Want ${s.shortName}’s dates by email?`);   // the page's style shows headings in capitals
    includes(flat(await page.locator('#first-follow').innerText()), 'about two emails a month');
    eq(await page.locator('#first-follow input:checked').count(), 0, 'nothing ticked');
    if (sunday) await page.check('#ff-week');
    await page.click(`#first-follow button:text-is("${yes ? 'Yes, email me' : 'Not now'}")`);
    await page.waitForSelector('#first-follow', { state: 'detached' });
    const follows = (await acct.okay('GET', 'marks')).follows.map(f => f.k).sort();
    eq(t.errors.length, 0, t.errors.join(' | '));
    await t.close();
    return follows;
  };
  deepEq(await run(false, false), [], 'Not now follows nothing');
  deepEq(await run(true, true), [`s:${s.id}`, `w:${s.id}`], 'Yes follows the school; the box adds the Sunday email');
});
