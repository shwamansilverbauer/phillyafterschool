// A manager's update read back to them, in a browser (step M1): the email's link opens the managers page, which shows
// the reading and asks once more; "That's right" confirms it. Signed in, the same reading sits at the top of the
// listing's tools, and "Not quite" opens the Update tab with the manager's own lines back in the update form. Uses the
// hidden test listing and the stand-in GitHub, mail and ops repository.
import fs from 'node:fs';
import path from 'node:path';
import { test, ok, eq, includes, ROOT } from '../lib/harness.mjs';

const FREE = 'p:test-listing-free';   // claimDomain joshsilverbauer.com
const listing = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'data/test-listings.json'), 'utf8')).find(p => 'p:' + p.id === FREE);
const keyFile = site => path.join(site.dir, 'phillyafterschool-github.key');
const TERM = 'Winter 2027: January 3 to March 14.';
const SPRING = 'Winter 2027: January 3 to March 14. Spring 2027: March 21 to June 6.';

test('read back in a browser: the email’s link shows the reading and “That’s right” confirms it; in the tools, “Not quite” puts the manager’s own lines back in the update form', async (ctx) => {
  const { site, github, mail, api } = ctx;
  const t = Date.now().toString(36);
  fs.writeFileSync(keyFile(site), ['github', 'pat', 'w'.repeat(48)].join('_') + '\n');
  github.repo.put('data/programs.json', JSON.stringify([{ ...listing(), weekend: { summary: 'Sunday sewing', days: ['sun'], term: TERM, cost: '$600 a term.' } }], null, 2) + '\n');
  const email = `rbweb${t}@joshsilverbauer.com`;
  const account = site.seed(email, 'Robin', 'Vale', 'managers');
  const manager = api().as(email, 'Robin', 'Vale');
  const b = await ctx.browser();
  try {
    await manager.okay('POST', 'claim_add', { listing: FREE });
    const read = async body => {
      await manager.okay('POST', 'edit_add', { listing: FREE, body });
      const id = +site.sql(`SELECT id FROM edits WHERE listing = '${FREE}' AND status = 'new' ORDER BY id DESC LIMIT 1`)[0].id;
      await api().okay('POST', 'push_run', { queue_force: true });
      const tag = `queue-web-${t}-${id}`;
      github.ops.put(`outcomes/${tag}.json`, JSON.stringify({ run: tag, items: [{ item: 'e' + id, listing: FREE, outcome: 'held' }] }));
      github.ops.put(`readings/${tag}.json`, JSON.stringify({ run: tag, items: [{ item: 'e' + id, listing: FREE, records: [{ path: 'weekend.term', old: TERM, new: SPRING }] }] }));
      mail.clear();
      await api().okay('POST', 'push_run', { queue_force: true });
      return { id, m: await mail.waitFor(email, /Check how we read your update/) };
    };
    // The link from the email, signed out: the reading, and nothing done until a button is pressed.
    const one = await read('Dates: Spring session March 21 to June 6.');
    const link = /https?:\/\/\S+\/managers\/\?rb=\S+&a=yes/.exec(one.m.TextBody)[0].replace(/^https?:\/\/[^/]+/, '');
    const out = await b.context(site);
    const page = await out.open(link);
    await page.waitForSelector('text=Is this how your update to Test Listing (Free) should read?');
    includes(await page.locator('#readback').innerText(), 'Spring 2027: March 21 to June 6.');
    eq(site.sql(`SELECT state FROM edit_readings WHERE edit_id = ${one.id}`)[0].state, 'waiting', 'opening the link changes nothing');
    await page.locator('#readback button:has-text("That’s right")').click();
    await page.waitForSelector('#readback .g-status.good');
    includes(await page.locator('#readback').innerText(), 'within the hour');
    eq(site.sql(`SELECT state FROM edit_readings WHERE edit_id = ${one.id}`)[0].state, 'confirmed');
    ok(!/rb=/.test(page.url()), 'the token is taken out of the address');
    eq(out.errors.length, 0, out.errors.join(' | '));
    await out.close();
    // Signed in: a second reading at the top of the listing's tools; "Not quite" opens the update form with their lines.
    const two = await read('Dates: Spring session March 21 to June 6.\nCost: $650 a term.');
    const inside = await b.context(site, { sid: account.sid });
    const p2 = await inside.open('/managers/');
    const box = p2.locator(`#reading-${two.id}`);
    await box.waitFor();
    includes(await box.innerText(), 'Check how we read your update'); includes(await box.innerText(), 'Spring 2027');
    await box.locator('button:has-text("Not quite")').click();
    await p2.waitForSelector('text=Your update, as you sent it');
    const form = p2.locator('form.claim-edit');
    eq(await form.locator('textarea').first().inputValue(), 'Spring session March 21 to June 6.');
    eq(await form.locator('input[type="text"]').first().inputValue(), '$650 a term.');
    ok(await form.locator('textarea').first().isVisible(), 'the form is open, in “Days, hours and price”');
    ok(await p2.evaluate(() => !!document.activeElement && document.activeElement.matches('#dates textarea[id^="cd-"]')), 'with the cursor in it');
    eq(site.sql(`SELECT state FROM edit_readings WHERE edit_id = ${two.id}`)[0].state, 'fixed');
    eq(await p2.locator(`#reading-${two.id}`).count(), 0, 'its buttons are gone');
    eq(inside.errors.length, 0, inside.errors.join(' | '));
    await inside.close();
  } finally {
    await manager.okay('POST', 'claim_drop', { listing: FREE }).catch(() => {});
    fs.rmSync(keyFile(site), { force: true });
  }
});
