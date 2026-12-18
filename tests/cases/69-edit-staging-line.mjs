// Staging's line on the admin home (step S2; docs/staging.md), from the stand-in GitHub's runs of staging.yml: not built
// yet; green with when and which commit; red with the log's link; a run a newer one replaced not counted, and a newer
// one under way said; GitHub read at most every five minutes; for everyone on the team, owners or not; and without the
// key, that it can't be read. Then the API's ten-minute job, which keeps the same, and the morning summary, which says
// so only when staging's last build failed. Nothing here reaches GitHub.
import fs from 'node:fs';
import path from 'node:path';
import { test, ok, eq, includes, excludes } from '../lib/harness.mjs';

const REPO = 'shwamansilverbauer/phillyafterschool';
const STAGING = 'https://staging.phillyafterschool.org';
const fakeKey = () => ['github', 'pat', 'n'.repeat(48)].join('_');   // key-shaped, made here
const withKey = site => fs.writeFileSync(path.join(site.dir, 'phillyafterschool-github.key'), fakeKey() + '\n');
const noKey = site => { for (const f of ['phillyafterschool-github.key', 'phillyafterschool-github-check.json']) fs.rmSync(path.join(site.dir, f), { force: true }); };
const commit = c => c.repeat(40);
// A run of staging.yml as GitHub's API gives it.
const run = (id, status, conclusion, { at = '2026-11-09T14:05:00Z', built = commit('a') } = {}) => ({ id, status, conclusion, display_title: 'Staging copy of ' + built, head_sha: commit('f'), updated_at: at, html_url: `https://github.com/${REPO}/actions/runs/${id}` });
const look = site => { site.unmeta('staging_looked'); };   // as if five minutes had gone by
const home = async (site, cookie = site.adminCookie()) => { const r = await fetch(`${site.base}/edit/home/`, { headers: { Cookie: cookie }, redirect: 'manual' }); eq(r.status, 200); return r.text(); };
const line = h => { const m = /<section class="panel ah-staging[^"]*" id="staging">[\s\S]*?<\/section>/.exec(h); ok(m, 'the staging line is on the page'); return m[0]; };

test('the admin home’s staging line: not built yet, green with the time and the commit, red with the log, a replaced run not counted and a newer one said, GitHub read at most every five minutes', async ({ site, github }) => {
  withKey(site); site.unmeta('staging_last'); look(site);
  github.repo.stagingRuns = [];
  let l = line(await home(site));
  includes(l, 'Not yet'); includes(l, 'Staging hasn’t been built yet. A copy is built after each publish.');
  includes(l, `<a class="btn" href="${STAGING}/" target="_blank" rel="noopener">Open staging</a>`);
  ok(github.calls.some(c => c.path === `/github/repos/${REPO}/actions/workflows/staging.yml/runs`), 'read from GitHub');
  // went up: green, when (New York time) and which commit
  github.repo.stagingRuns = [run(11, 'completed', 'success')]; look(site);
  l = line(await home(site));
  includes(l, 'class="panel ah-staging ok"'); includes(l, '<span class="sw-state on">Built</span>');
  includes(l, 'Staging: built Mon Nov 9, 9:05 am, from commit aaaaaaa.'); excludes(l, 'See why on GitHub'); excludes(l, 'being built now');
  // GitHub is read at most every five minutes: a failure that came in since isn't shown yet
  github.repo.stagingRuns = [run(12, 'completed', 'failure', { at: '2026-11-09T16:30:00Z', built: commit('b') }), run(11, 'completed', 'success')];
  const calls = github.calls.length;
  includes(line(await home(site)), 'Staging: built Mon Nov 9');
  ok(!github.calls.slice(calls).some(c => c.path.endsWith('/staging.yml/runs')), 'not read again so soon');
  // failed: red, with its log
  look(site);
  l = line(await home(site));
  includes(l, 'class="panel ah-staging bad"'); includes(l, '<span class="sw-state bad">Failed</span>');
  includes(l, 'Staging: the last build failed, Mon Nov 9, 11:30 am (commit bbbbbbb). Staging still shows the copy before it, and the live site didn’t change.');
  includes(l, `href="https://github.com/${REPO}/actions/runs/12" target="_blank" rel="noopener">See why on GitHub</a>`);
  // a newer one under way, and one a newer one replaced (cancelled), which doesn't count
  github.repo.stagingRuns = [run(15, 'in_progress', null), run(14, 'completed', 'cancelled'), run(13, 'completed', 'success', { at: '2026-11-09T18:00:00Z', built: commit('c') }), run(12, 'completed', 'failure')]; look(site);
  l = line(await home(site));
  includes(l, 'class="panel ah-staging ok"'); includes(l, 'Staging: built Mon Nov 9, 1:00 pm, from commit ccccccc. A newer copy is being built now.');
  // the very first one, still building
  github.repo.stagingRuns = [run(16, 'queued', null)]; site.unmeta('staging_last'); look(site);
  l = line(await home(site));
  includes(l, 'Building'); includes(l, 'Staging: the first copy is being built now.'); excludes(l, 'ah-staging ok'); excludes(l, 'ah-staging bad');
  // GitHub not answering: what was read last stands
  github.repo.stagingRuns = [run(13, 'completed', 'success', { at: '2026-11-09T18:00:00Z', built: commit('c') })]; look(site); await home(site);
  github.refuse = true; look(site);
  try { includes(line(await home(site)), 'from commit ccccccc'); } finally { github.refuse = false; }
  // no key on the server: it says it can't be read, and still links to staging
  noKey(site);
  l = line(await home(site));
  includes(l, 'Staging’s last build can’t be read from here'); includes(l, `href="${STAGING}/"`);
  github.repo.stagingRuns = []; site.unmeta('staging_last'); look(site);
});

test('the staging line is for everyone on the team, owners or not', async ({ site, github }) => {
  const t = Date.now().toString(36), email = `stg-team-${t}@example.test`;
  withKey(site);
  github.repo.stagingRuns = [run(21, 'completed', 'failure', { built: commit('d') })]; look(site);
  site.oldEditor(email, 'Robin');
  try {
    const h = await home(site, 'pas_s=' + site.seed(email, 'Robin').sid);
    const l = line(h);
    includes(l, 'Staging: the last build failed'); includes(l, 'See why on GitHub'); includes(l, 'Open staging');
    includes(h, 'These are the pages your account opens', 'not an owner');
  } finally { site.dropEditors('stg-team-'); github.repo.stagingRuns = []; site.unmeta('staging_last'); look(site); noKey(site); }
});

test('the ten-minute job keeps staging’s last build, and the morning summary says when it failed, and nothing when it went up', async ({ api, site, github, mail }) => {
  withKey(site); site.unmeta('staging_last'); look(site);
  github.repo.stagingRuns = [run(31, 'completed', 'failure', { built: commit('e') })];
  eq((await api().okay('POST', 'push_run', {})).staging.state, 'test', 'the tests ask for it by name');
  eq((await api().okay('POST', 'push_run', { staging_go: true })).staging.state, 'failure');
  eq(JSON.parse(site.sql("SELECT v FROM meta WHERE k = 'staging_last'")[0].v).sha, 'eeeeeee');
  const tomorrow = new Date(Date.now() + 864e5).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
  const summary = async () => {
    site.unmeta('summary_day'); mail.clear();
    const s = (await api().okay('POST', 'push_run', { summary_go: true, summary_mode: 'on', summary_today: tomorrow, summary_clock: '07:45' })).summary;
    eq(s.state, 'sent', JSON.stringify(s));
    return mail.waitFor('contact@phillyafterschool.org', /this morning/);
  };
  let m = await summary();
  includes(m.TextBody, 'Staging’s last build failed, Mon Nov 9, 9:05 am: staging still shows the copy before it, and the live site didn’t change.');
  includes(m.TextBody, `https://github.com/${REPO}/actions/runs/31`);
  github.repo.stagingRuns = [run(32, 'completed', 'success'), run(31, 'completed', 'failure')];
  m = await summary();
  excludes(m.TextBody, 'Staging’s last build', 'nothing when it went up');
  eq((await api().okay('POST', 'push_run', { staging_go: true })).staging.state, 'success');
  noKey(site);
  eq((await api().okay('POST', 'push_run', { staging_go: true })).staging.state, 'off', 'no key: nothing read');
  github.repo.stagingRuns = []; site.unmeta('staging_last'); look(site); site.unmeta('summary_day');
});
