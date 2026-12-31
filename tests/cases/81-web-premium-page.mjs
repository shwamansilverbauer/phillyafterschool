// Premium inside the managers page (step M4), in a browser, as one column, with the frame around it off for each browser
// (column() in tests/lib/managers.mjs; in step M5's frame it is 85-web-managers-frame.mjs), and with "listingPage" off
// for one browser (lpOff()): the spots for each kind of listing (a program that isn't
// premium, a premium one, a free program before and after its no-charge premium, a camp, one signed up and not paid
// yet), never in "What now?"; the free event's "opens up" day; no price anywhere on the page until "With premium";
// "How families see you" with nothing in it the manager or the site didn't supply, and "Only you see this", beside the
// parts on a computer and right after "What now?" on a phone; Hide on two devices and back again; "Turn on premium"
// reaching the sign-up box with that listing first; the counting; and switched off, the Premium tab as before. Real
// listings given by hand to made-up accounts, in the test database only.
import { test, ok, eq, deepEq, includes, excludes, matches, someone } from '../lib/harness.mjs';
import { programs, camps } from '../lib/data.mjs';
import { column, lpOff } from '../lib/managers.mjs';
import { plus, today } from '../lib/events.mjs';

const flat = s => s.replace(/\s+/g, ' ').trim();
async function admin(site, data) {   // a form on /edit/claims/, as the owner
  const cookie = site.adminCookie();
  const page = await (await fetch(`${site.base}/edit/claims/`, { headers: { Cookie: cookie } })).text();
  const csrf = /name="csrf" value="([0-9a-f]{64})"/.exec(page)[1];
  await fetch(`${site.base}/edit/claims/`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf, ...data }).toString(), redirect: 'manual' });
}
const grant = (site, email, key) => admin(site, { do: 'claim_grant', email, listing: key });
async function premiumOn(site, key) {
  const id = site.sql(`SELECT id FROM claims WHERE listing = '${key}' AND status = 'ok' ORDER BY id DESC LIMIT 1`)[0].id;
  await admin(site, { do: 'premium_on', id: String(id) });
}
// Listings nobody in the tests has claimed, asked about or posted for (the tests share one database).
const used = site => new Set(site.sql('SELECT listing FROM claims UNION SELECT listing FROM requests UNION SELECT listing FROM events UNION SELECT listing FROM space UNION SELECT listing FROM premium').map(r => r.listing));
const freshProgram = (site, free = false) => { const u = used(site); return programs().find(p => (free ? p.price === 'free' : p.price === 'paid') && !p.scope && !p.clubs && !u.has('p:' + p.id) && Object.keys(p.schools || {}).length); };
const freshCamp = site => { const u = used(site); return camps().camps.find(c => c.price === 'paid' && !c.program && !u.has('c:' + c.id)); };   // (one that charges: a camp free for families has no Sponsored tile)
const steps = page => page.evaluate(() => (window.dataLayer || []).filter(x => x && x.event === 'pas_claim').map(x => x.step));
// A manager holding the listings given, with a browser of their own.
async function manager(ctx, tag, keys) {
  const { site } = ctx, email = someone(tag), s = site.seed(email, 'Pat', 'Lee', 'managers');
  for (const k of keys) await grant(site, email, k);
  return { email, sid: s.sid, api: ctx.api().as(email, 'Pat', 'Lee', 'managers') };
}
// The two prices, as the managers page carries them.
const prices = page => page.locator('#claims').evaluate(e => [e.getAttribute('data-pm-from'), e.getAttribute('data-pm-year')]);
const bodyText = async page => flat(await page.locator('body').innerText());

test('the spots: in each part premium would extend for a listing that isn’t premium, never in “What now?”, none for a premium listing; a free program’s leave out the ten events and the Sponsored tile; a camp’s tile is for January to April', async (ctx) => {
  const { site } = ctx, b = await ctx.browser();
  // (each picked once the one before it is claimed, so no two are the same)
  const p = freshProgram(site), m = await manager(ctx, 'pmspots', ['p:' + p.id]);
  const pp = freshProgram(site), mp = await manager(ctx, 'pmspotsp', ['p:' + pp.id]); await premiumOn(site, 'p:' + pp.id);
  const c = freshCamp(site), mc = await manager(ctx, 'pmspotsc', ['c:' + c.id]);
  const pf = freshProgram(site, true), mf = pf ? await manager(ctx, 'pmspotsf', ['p:' + pf.id]) : null;
  const open = async who => { const t = await column(b, site, { sid: who.sid, width: 1280 }); const page = await t.open('/managers/'); await page.locator('#claims .claim.lp #look').waitFor(); return { t, page }; };
  // A program that isn't premium.
  let { t, page } = await open(m);
  const spots = await page.locator('.lp-spot').evaluateAll(l => l.map(e => [e.closest('.lp-part').id, e.getAttribute('data-spot')]));
  for (const [part, spot] of spots) eq(part, spot === 'events' ? 'events' : spot, 'each spot in its own part');
  const parts = spots.map(x => x[0]);
  deepEq([...new Set(parts)], parts, 'one spot in each part at most');
  ok(['photos', 'numbers', 'share'].every(x => parts.includes(x)), 'photos and words, who’s looking, spread the word: ' + parts.join(', '));
  if (await page.locator('#events').count()) { ok(parts.includes('events'), 'and your events'); includes(flat(await page.locator('#events .lp-spot').innerText()), 'Post up to 10 at once.'); }
  eq(await page.locator('#now .lp-spot').count(), 0, 'nothing in “What now?”'); excludes(flat(await page.locator('#now').innerText()).toLowerCase(), 'premium');
  for (const s of await page.locator('.lp-spot').all()) { includes(await s.innerText(), 'With premium'); excludes(await s.innerText(), '$', 'no price in a spot'); }
  includes(flat(await page.locator('#share .lp-spot').innerText()), 'a tile on the Sponsored page from May to December');
  eq(await page.locator('#premium').count(), 0, 'no Premium part');
  eq(t.errors.length, 0, t.errors.join(' | ')); await t.close();
  // A premium listing: the real tools in the same places, no spot, no choice, no price.
  ({ t, page } = await open(mp));
  eq(await page.locator('.lp-spot').count(), 0); eq(await page.locator('.lp-look-pick').count(), 0);
  includes(flat(await page.locator('#look').innerText()), 'with premium on');
  ok(await page.locator('#photos .claim-premium').count() > 0, 'its photos and words');
  const [from] = await prices(page); excludes(await bodyText(page), `$${from} a month`);
  await t.close();
  // A camp: its tile is for January to April.
  ({ t, page } = await open(mc));
  includes(flat(await page.locator('#share .lp-spot').innerText()), 'January to April');
  eq(t.errors.length, 0, t.errors.join(' | ')); await t.close();
  // A free program: no ten events and no Sponsored tile; no price, its own words and button; then premium at no charge.
  if (mf) {
    ({ t, page } = await open(mf));
    eq(await page.locator('#events .lp-spot').count(), 0, 'no ten events');
    eq(flat(await page.locator('#share .lp-spot .lp-spot-say').innerText()), 'A flyer to print, with a code that opens your listing.');
    await page.locator('.lp-look-btn[data-view="premium"]').click();
    const look = flat(await page.locator('#look').innerText());
    includes(look, 'Your program is free for families, so premium is free for you too.'); excludes(look, '$');
    await page.getByRole('button', { name: 'Turn premium on, at no charge' }).click();
    await page.locator('#claims .g-status.good', { hasText: 'is premium now' }).waitFor();
    eq(await page.locator('.lp-spot').count(), 0, 'after: no spots'); eq(await page.locator('.lp-look-pick').count(), 0);
    ok((await steps(page)).includes('premium_open') && (await steps(page)).includes('premium_free'));
    eq(t.errors.length, 0, t.errors.join(' | ')); await t.close();
  }
});

test('the free event’s next one “opens up” the day after it, and the line at the limit doesn’t say what premium adds a second time; no price anywhere on the page until “With premium”; signed up and not paid, “Finish signing up”', async (ctx) => {
  const { site } = ctx, b = await ctx.browser();
  // A program that can host events.
  let m = null, key = '', E = null;
  for (let i = 0; i < 6 && !E; i++) {
    const p = freshProgram(site); key = 'p:' + p.id; m = await manager(ctx, 'pmev' + i, [key]);
    E = (await m.api.okay('GET', 'claims')).claims.find(x => x.listing === key).events;
  }
  ok(E, 'a program that hosts events');
  const day = plus(today(), 12);
  await m.api.okay('POST', 'event_save', { listing: key, id: '', title: 'Open Studio Afternoon', kind: E.kinds[0][0], topics: [E.types[0][0]], date: day, start: '15:00', end: '17:00', where: 'signup', at: 0, place: '', address: '', ages: 'Ages 5 to 10', cost: 'free', price: '', signup: 'none', link: '', note: '' });
  const t = await column(b, site, { sid: m.sid, width: 1280 });
  const page = await t.open('/managers/'); await page.locator('#look').waitFor();
  const opens = new Date(Date.parse(plus(day, 1) + 'T12:00:00Z')).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
  matches(flat(await page.locator('#events .lp-spot .lp-spot-say').innerText()), new RegExp(`^Post up to 10 at once\\. (Bring them in from your events page or a sheet\\. )?Your next free one opens up ${opens}\\.$`));   // (the middle sentence with step B2's switch on)
  const ev = flat(await page.locator('#events .lp-body').innerText());
  includes(ev, 'When it passes, or you cancel it, you can post the next one.'); excludes(ev, 'A premium listing, which is paid'); eq(await page.locator('#events a', { hasText: 'What premium is' }).count(), 0);
  // No price anywhere on the page, then on "With premium" under the preview only.
  const [from, year] = await prices(page);
  excludes(await bodyText(page), `$${from} a month`, 'no price on Now');
  await page.locator('.lp-look-btn[data-view="premium"]').click();
  const buy = flat(await page.locator('.lp-look-buy').innerText());
  includes(buy, `This, plus up to 10 events and month-by-month numbers, is $${from} a month or $${year} a year.`);
  includes(buy, 'Your place in every list stays the same either way.');
  const go = page.getByRole('link', { name: 'Turn on premium' });
  matches(await go.getAttribute('href'), new RegExp('premium/\\?l=' + encodeURIComponent(key).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '#signup$'));
  eq((await bodyText(page)).split(`$${from} a month`).length, 2, 'the price in one place');
  // Signed up and not paid yet.
  await m.api.okay('POST', 'premium_ask', { listing: key, plan: 'year' });
  await page.reload(); await page.locator('#look').waitFor();
  await page.locator('.lp-look-btn[data-view="premium"]').click();
  ok(await page.getByRole('link', { name: 'Finish signing up' }).isVisible()); eq(await page.getByRole('link', { name: 'Turn on premium' }).count(), 0);
  eq(t.errors.length, 0, t.errors.join(' | ')); await t.close();
});

test('“How families see you”: beside the parts on a computer, right after “What now?” on a phone; nothing in it the manager or the site didn’t supply, and “Only you see this”; a spot’s “See how it looks” and a link to #premium turn it to “With premium”, counted', async (ctx) => {
  const { site } = ctx, b = await ctx.browser();
  const p = freshProgram(site), key = 'p:' + p.id, m = await manager(ctx, 'pmlookw', [key]);
  const c = (await m.api.okay('GET', 'claims')).claims.find(x => x.listing === key), L = c.look;
  const next = c.events ? c.events.list.filter(x => x.on && x.look !== 'past' && x.entry.status === 'live')[0] : null;
  const ALLOWED = new Set([c.name, [L.what, L.who].filter(Boolean).join(' · '), 'Days', 'Hours', 'Price', L.when, L.hours, L.cost, 'Not posted yet', 'Ask a question',
    'Your photos', 'Photo 2', 'Photo 3', 'Your logo', 'Your offer line goes here.', 'Your own words go here.', ...(next ? ['Next event:', next.entry.title + ', ' + next.when] : [])].filter(Boolean));
  const words = page => page.locator('#look .lp-card').evaluate(card => { const out = [], w = document.createTreeWalker(card, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const v = w.currentNode.nodeValue.replace(/\s+/g, ' ').trim(); if (v) out.push(v); } return out; });
  // On a computer: beside the parts.
  let t = await column(b, site, { sid: m.sid, width: 1280 });
  let page = await t.open('/managers/'); await page.locator('#look').waitFor();
  const [now, look] = [await page.locator('#now').boundingBox(), await page.locator('#look').boundingBox()];
  ok(look.x >= now.x + now.width, 'beside the parts'); ok(await page.locator('.lp-side #look').count() === 1);
  includes(flat(await page.locator('#look').innerText()), 'Only you see this.');
  eq(await page.locator('.lp-look-btn[data-view="now"]').getAttribute('aria-pressed'), 'true', 'it starts on Now');
  for (const w of await words(page)) ok(ALLOWED.has(w), 'Now: ' + w);
  eq(await page.locator('#look .lp-blank').count(), 0, 'no blanks on Now');
  await page.locator('#photos .lp-spot-see').click();
  await page.locator('.lp-look-btn[data-view="premium"][aria-pressed="true"]').waitFor();
  ok(await page.locator('.lp-look-btn[data-view="premium"]').evaluate(e => e === document.activeElement), 'the cursor on its choice');
  for (const w of await words(page)) ok(ALLOWED.has(w), 'With premium: ' + w);
  ok(await page.locator('#look .lp-blank').count() >= 5, 'labeled blanks for photos, logo, words, offer and the question button');
  const s1 = await steps(page); ok(s1.includes('spot_photos') && !s1.includes('preview_premium'), 'the spot is counted: ' + s1.join(', '));
  await page.locator('.lp-look-btn[data-view="now"]').click(); await page.locator('.lp-look-btn[data-view="premium"]').click();
  ok((await steps(page)).includes('preview_premium'), 'and the choice');
  eq(t.errors.length, 0, t.errors.join(' | ')); await t.close();
  // On a phone: right after "What now?", and a link to #premium opens it turned to "With premium".
  t = await column(b, site, { sid: m.sid, mobile: true });
  page = await t.open(`/managers/?l=${encodeURIComponent(key)}#premium`); await page.locator('#look').waitFor();
  eq(await page.locator('#now').evaluate(e => e.nextElementSibling && e.nextElementSibling.id), 'look', 'right after “What now?”');
  await page.locator('.lp-look-btn[data-view="premium"][aria-pressed="true"]').waitFor();
  ok(await page.locator('#look').evaluate(e => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }), 'in view');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing wider than the phone');
  eq(t.errors.length, 0, t.errors.join(' | ')); await t.close();
});

test('Hide, on two devices, and back again; “Turn on premium” reaches the sign-up box with that listing first; switched off, the Premium tab as before', async (ctx) => {
  const { site } = ctx, b = await ctx.browser();
  const p1 = freshProgram(site), k1 = 'p:' + p1.id, m = await manager(ctx, 'pmhidew', [k1]);
  const p2 = freshProgram(site), k2 = 'p:' + p2.id; await grant(site, m.email, k2);
  const one = await column(b, site, { sid: m.sid, width: 1280 }), two = await column(b, site, { sid: m.sid, mobile: true });
  try {
    let page = await one.open(`/managers/?l=${encodeURIComponent(k1)}`); await page.locator('#look').waitFor();
    await page.getByRole('button', { name: 'Hide the premium extras on this page' }).click();
    await page.locator('#foot .lp-pm-back').waitFor();
    eq(await page.locator('.lp-spot, .lp-look-pick, .lp-look-buy').count(), 0, 'the spots, the choice and the price go');
    ok(await page.locator('#look .lp-card').isVisible(), 'the listing as families see it stays');
    ok((await steps(page)).includes('premium_hide'));
    // The other device: hidden there too, the listing it opens on as well.
    let p2page = await two.open(`/managers/?l=${encodeURIComponent(k2)}`); await p2page.locator('#look').waitFor();
    eq(await p2page.locator('.lp-spot, .lp-look-pick').count(), 0, 'hidden on the second device');
    const back = p2page.locator('#foot').getByRole('button', { name: 'See what premium adds' });
    ok(await back.isVisible(), 'one plain line at the foot'); await back.click();
    await p2page.locator('.lp-look-btn[data-view="premium"][aria-pressed="true"]').waitFor();
    ok(await p2page.locator('.lp-spot').count() > 0, 'back');
    await page.reload(); await page.locator('#look').waitFor();
    ok(await page.locator('.lp-spot').count() > 0, 'back on the first device too'); eq(await page.locator('#foot .lp-pm-back').count(), 0);
    // "Turn on premium" on the second listing: the sign-up box, with that listing first.
    page = await one.open(`/managers/?l=${encodeURIComponent(k2)}`); await page.locator('#look').waitFor();
    await page.locator('.lp-look-btn[data-view="premium"]').click();
    await page.getByRole('link', { name: 'Turn on premium' }).click();
    await page.waitForURL(/\/premium\//); await page.locator('#premium-signup .pm-item h3').first().waitFor();
    const names = await page.locator('#premium-signup .pm-item h3').allInnerTexts();
    eq(names.length, 2); includes(names[0].toLowerCase(), p2.name.toLowerCase().slice(0, 12), 'that listing first');
    ok(await page.locator('#premium-signup .pm-item').first().getByRole('button', { name: 'Sign up for premium' }).isVisible());
    eq(one.errors.length + two.errors.length, 0, one.errors.concat(two.errors).join(' | '));
  } finally { await one.close(); await two.close(); }
  // Switched off for one browser: the Premium tab, with what premium adds, as before; no spots and no preview.
  const off = await b.context(site, { sid: m.sid }); await lpOff(off);
  try {
    const page = await off.open('/managers/'); await page.locator('#claims .tabs-bar').first().waitFor();
    eq(await page.locator('.lp-spot, #look').count(), 0);
    const box = page.locator('.claim').first(); await box.locator('button[data-tab-go="premium"]').click();
    ok(await box.locator('[data-tab="premium"] .pm-tease').isVisible(), 'the Premium tab');
    eq(off.errors.length, 0, off.errors.join(' | '));
  } finally { await off.close(); }
});
