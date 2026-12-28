// Accounts: signing in (an emailed code, or Google), the profile page, keeping a school and a week in a profile,
// sharing a week with one person, share groups, and the block on the roster page that ties them together.
// Loaded only on the account, join, group and roster pages. Talks to groups/api.php; see src/server/groups-api.php.
(function () {
  'use strict';
  var host = document.querySelector('[data-groups]');
  if (!host || !window.fetch || !window.Promise) return;
  var ROOT = host.getAttribute('data-root') || '';          // path back to the top of the site
  var INDEX = host.getAttribute('data-index') || '';        // "index.html" in the preview copy
  var API = host.getAttribute('data-api');                  // empty in the preview copy: nothing to talk to
  var REQUESTS = (host.getAttribute('data-requests') || '').split(',').filter(Boolean);   // the kinds of ask that are on (Phase 14)
  var EVF = host.getAttribute('data-events-follow') === '1';   // following events, and the account's two tabs for what's ahead (step B3)
  var GW = host.getAttribute('data-group-who') === '1';   // everyone in a group sees who's in it (step C10)
  var KL_KEY = host.getAttribute('data-kl-key') || '', KL_LIST = host.getAttribute('data-kl-list') || '';   // the email list accounts are added to
  var GOOGLE = host.getAttribute('data-google') || '';      // Google's public client id for "sign in with Google"; empty turns it off
  // Step M3 ("listingPage" on /edit/switches/): the managers page opens on the listing, and the account tab to it says
  // "Your listing". The build marks the menu's account button with it (data-lp), and site.js draws the menu from it.
  var LP = !!document.querySelector('.nav-cta.when-in[data-lp]');
  var NAME_NOTE = 'Anyone you share a week with or invite to a group sees your name on the invitation, and ' + (GW ? 'so does everyone in a group you’re in.' : 'a group’s creator sees it when you join.');
  var LIST_NOTE = KL_LIST ?'Making an account adds your name and email to our email list, for occasional news about the site. Every email has an unsubscribe link.' : '';
  var DAYS = [['mon', 'Monday', 'Mon'], ['tue', 'Tuesday', 'Tue'], ['wed', 'Wednesday', 'Wed'], ['thu', 'Thursday', 'Thu'], ['fri', 'Friday', 'Fri']];
  // A week can also carry weekend classes. On a device they sit beside the five days (board.wk); once they leave it
  // they travel as two more days, "sat" and "sun", holding program ids (and a class the program lists), nothing else.
  var WKDAYS = [['sat', 'Saturday', 'Sat'], ['sun', 'Sunday', 'Sun']];
  function weekendOut(b, out, offersOf) {
    WKDAYS.forEach(function (d) {
      out[d[0]] = [];
      ((b && b.wk && b.wk[d[0]]) || []).forEach(function (e) {
        if (typeof e !== 'string') return;
        var i = e.indexOf('~'), id = i < 0 ? e : e.slice(0, i), c = i < 0 ? '' : e.slice(i + 1), offers = offersOf(id);
        if (!offers) return;
        var v = c && offers.indexOf(c) > -1 ? id + '~' + c : id;
        if (out[d[0]].indexOf(v) < 0) out[d[0]].push(v);
      });
    });
    return out;
  }
  // The days a shared week shows: Monday to Friday, plus Saturday and Sunday when any child has something there.
  function daysShown(kids, which) {
    return DAYS.concat(WKDAYS.filter(function (d) { return kids.some(function (k) { return ((k[which] && k[which][d[0]]) || []).length > 0; }); }));
  }

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(cls, text) { var b = el('button', cls, text); b.type = 'button'; return b; }
  function get(key) { try { return window.localStorage.getItem(key); } catch (e) { return null; } }
  function set(key, value) {
    try { if (value == null) window.localStorage.removeItem(key); else window.localStorage.setItem(key, value); } catch (e) { /* storage blocked */ }
    if (key === 'pas-in') {   // the strip at the top of the page: "Log in / Register" or "Your account"
      var h = document.documentElement;
      h.className = h.className.replace(/(^|\s)signed(?!\S)/g, '') + (value === '1' ? ' signed' : '');
      if (value !== '1') noteTeam(null);   // signed out: the Admin group goes too
    }
  }
  // Someone on the team (an owner, or anyone an owner added on People) gets one more link in the menu, "Admin", drawn
  // by site.js while their account opens any admin page (steps A1 and A10; the admin's own side menu is written by the
  // server). This only remembers, in this browser, the list the server told this account about itself ("pas-team"):
  // every admin page checks the account itself every time. The older note ("pas-admin") goes, and the list goes on
  // signing out.
  function noteTeam(pages) {
    var list = Array.isArray(pages) ? pages.filter(function (p) { return typeof p === 'string' && /^edit\/([a-z-]+\/)?$/.test(p); }) : [];
    try {
      window.localStorage.removeItem('pas-admin');
      if (list.length) window.localStorage.setItem('pas-team', list.join(',')); else window.localStorage.removeItem('pas-team');
    } catch (e) { /* storage blocked */ }
    if (window.pasAdminNav) window.pasAdminNav(list.length ? list : null);
  }
  function page(path) { return ROOT + path + INDEX; }
  // ----- tabs -----
  // The profile, the account page and the page where a manager looks after their listings share one strip of tabs, so
  // the three read as one place and none of them is a long scroll. A tab whose part is on the page in view switches in
  // place; the others are links to the page that has them. (sessionStorage "pas-tabs" = "all" shows every part at once:
  // the tests use it, and so can anyone who would rather have the one long page.)
  // The kids, the school, the neighborhood, grades and ages, and what you follow are changed on the profile itself;
  // the emails are under Account.
  var ACCT_TABS = [['overview', 'Overview', 'account/', ''], ['todo', 'To do', 'to-do/', ''], ['profile', 'Profile', 'profile/', ''], ['you', 'Account', 'account/', '#you'], ['kids', 'Kids’ Playground', 'account/', '#kids'], ['favorites', 'Favorites', 'account/', '#favorites'], ['upcoming-events', 'Upcoming events', 'account/', '#upcoming-events'], ['upcoming-notifications', 'Upcoming notifications', 'account/', '#upcoming-notifications'], ['plans', 'Plans & sharing', 'account/', '#plans'], ['listings', 'Listings', 'managers/', '']];
  function tabsAll() { return sget('pas-tabs') === 'all'; }
  function acctStrip(box, active, hasListings, here, pick) {
    var nav = el('nav', 'jump acct-tabs'), links = {}; nav.setAttribute('aria-label', 'Your account');
    var yearOn = !!document.querySelector('[data-groups][data-year="1"]');   // the to-do list exists where the days off do
    var tabs = ACCT_TABS;
    // Step M3: the tab to the listing says "Your listing", and comes first for a program manager with no kids or plans
    // (it stays last for a parent).
    if (LP) {
      var mgrOnly = get('pas-role') === 'manager' && get('pas-parent') !== '1';
      tabs = ACCT_TABS.map(function (t) { return t[0] === 'listings' ? [t[0], +(get('pas-claims') || 0) > 1 ? 'Your listings' : 'Your listing', t[2], t[3]] : t; });
      if (mgrOnly) tabs = tabs.filter(function (t) { return t[0] === 'listings'; }).concat(tabs.filter(function (t) { return t[0] !== 'listings'; }));
    }
    tabs.forEach(function (t) {
      if (t[0] === 'listings' && !hasListings) return;
      if (t[0] === 'todo' && !yearOn) return;
      if (t[0] === 'kids' && !host.getAttribute('data-kids')) return;   // Kids' Playground is on the live site only
      if (/^upcoming-/.test(t[0]) && (!EVF || (get('pas-role') === 'manager' && get('pas-parent') !== '1'))) return;   // what's ahead for a family (step B3)
      if (t[0] === 'overview' && get('pas-role') === 'manager' && get('pas-parent') !== '1') return;   // the overview is a parent's: a program manager with no kids or plans starts on Details
      var a = el('a', null, t[1]); a.href = page(t[2]) + t[3]; a.setAttribute('data-tab-go', t[0]);
      if (t[2] === here && pick) a.addEventListener('click', function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); pick(t[0]); });
      links[t[0]] = a; nav.appendChild(a);
    });
    box.appendChild(nav);
    var wrap = window.pasRail ? window.pasRail(nav, 'Show earlier tabs', 'Show more tabs') : nav;
    wrap.className += ' tabs-wrap';
    nav.pasMark = function (id) {
      Object.keys(links).forEach(function (k) { if (k === id) links[k].setAttribute('aria-current', 'page'); else links[k].removeAttribute('aria-current'); });
      var a = links[id];   // on a phone the strip scrolls sideways: bring the open tab into it
      if (a && (a.offsetLeft < nav.scrollLeft || a.offsetLeft + a.offsetWidth > nav.scrollLeft + nav.clientWidth)) nav.scrollLeft = Math.max(0, a.offsetLeft - 48);
      if (nav.pasEnds) { nav.pasEnds(); window.setTimeout(nav.pasEnds, 400); }
    };
    nav.pasMark(active);
    // how many camp days and weeks wait on the to-do list, on its tab: yellow only while there are some
    nav.pasTodo = function (left) {
      var a = links.todo, n = left.n; if (!a) return;
      a.classList.toggle('tab-cta', n > 0);
      var old = a.querySelector('.tab-n'); if (old) a.removeChild(old);
      if (n > 0) { var b = el('span', 'tab-n', String(n)); b.setAttribute('aria-label', todoWords(left) + ' to sign up for'); a.appendChild(b); }
    };
    return nav;
  }
  // A small set of tabs inside one box: tabs is a list of [id, label, panel]. Arrow keys move between them.
  var tabsetN = 0;
  function tabset(name, tabs, open, onPick) {
    var wrap = el('div', 'tabset'), bar = el('div', 'tabs-bar'), allOn = tabsAll(), btns = [], n = ++tabsetN;
    bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', name);
    if (!tabs.some(function (t) { return t[0] === open; })) open = tabs[0][0];
    var show = function (id, focus) {
      tabs.forEach(function (t, i) {
        var on = t[0] === id;
        btns[i].setAttribute('aria-selected', String(on)); btns[i].tabIndex = on ? 0 : -1;
        t[2].className = t[2].className.replace(/ tab-off/g, '') + (on || allOn ? '' : ' tab-off');
        if (on && focus) btns[i].focus();
      });
    };
    tabs.forEach(function (t, i) {
      var b = btn('tab', t[1]); b.setAttribute('role', 'tab'); b.id = 'tab-' + n + '-' + t[0]; b.setAttribute('data-tab-go', t[0]);
      t[2].className = (t[2].className ? t[2].className + ' ' : '') + 'tab-panel'; t[2].setAttribute('role', 'tabpanel'); t[2].setAttribute('aria-labelledby', b.id); t[2].setAttribute('data-tab', t[0]);
      b.addEventListener('click', function () { show(t[0]); if (onPick) onPick(t[0]); });
      b.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
        e.preventDefault(); var to = tabs[(i + d + tabs.length) % tabs.length][0]; show(to, true); if (onPick) onPick(to);
      });
      btns.push(b); bar.appendChild(b);
    });
    wrap.appendChild(bar); tabs.forEach(function (t) { wrap.appendChild(t[2]); });
    show(open);
    return wrap;
  }
  function signedInHint() { return get('pas-in') === '1'; }
  function query() {
    var out = {};
    location.search.replace(/^\?/, '').split('&').forEach(function (p) { var i = p.indexOf('='); if (i > 0) { try { out[p.slice(0, i)] = decodeURIComponent(p.slice(i + 1)); } catch (e) { /* ignore */ } } });
    return out;
  }
  // Destructive buttons take two taps.
  function twoTap(b, armedText, go) {
    var first = b.textContent;
    b.addEventListener('click', function () {
      if (!b.getAttribute('data-armed')) { b.setAttribute('data-armed', '1'); b.textContent = armedText; window.setTimeout(function () { b.removeAttribute('data-armed'); b.textContent = first; }, 6000); return; }
      b.removeAttribute('data-armed'); b.textContent = first; go();
    });
  }

  function call(action, body, extra, leaving) {
    if (!API) return Promise.resolve({ ok: false, http: 0, message: 'Groups don’t work in this preview copy of the site.' });
    var opts = { credentials: 'same-origin', headers: { 'X-PAS': '1' } };
    if (leaving) opts.keepalive = true;   // sent as the page is left: the browser finishes it anyway
    if (body) { opts.method = 'POST'; opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
    return window.fetch(API + '?action=' + action + (extra || ''), opts).then(function (r) {
      return r.json().then(function (d) {
        d.http = r.status;
        if (r.status === 401) set('pas-in', null);
        if (d.user && d.user.role) noteRole(d.user);
        if (d.user && typeof d.user === 'object') noteTeam(d.user.team);
        return d;
      }, function () { return { ok: false, http: r.status, message: 'Something went wrong on our side. Please try again.' }; });
    }, function () { return { ok: false, http: 0, message: 'Couldn’t reach the site. Check your connection and try again.' }; });
  }

  // ----- signing in: an email with a link (for this device) and a 6-digit code (for the page that asked) -----
  // The sign-up page (/register/) is the one account page that loads analytics. It is told that a sign-up started and
  // how (email or Google), and that it finished: never the address, the name or anything typed.
  // The managers' page loads it too, and says so: "role" is which of the two doors the sign-up came through.
  function signupStep(step, method, d) {
    var role = document.querySelector('#account[data-mode="register"]') ? 'parent' : document.getElementById('claims') ? 'manager' : '';
    if (!role) return;
    var ev = { event: 'pas_signup', step: step, method: method, role: role };
    if (d) ev.account = d['new'] ? 'new' : 'returning';
    if (d && d['new']) ev.signup_source = d.source || 'direct';   // the one word the account keeps (step P9a), never the school with it
    (window.dataLayer = window.dataLayer || []).push(ev);
  }

  // Where this visitor first came from, if a link said so (step P9a; site.js keeps it as "group:nebinger"). It goes with a
  // request to sign in, so a new account has it whichever device the sign-in finishes on, and then leaves this browser.
  function cameFrom() { return get('pas-src') || ''; }
  function justSignedIn() { set('pas-in', '1'); set('pas-src', null); }

  // Parent or program manager? The server says which, and this device keeps the one word, so the pages that count
  // visits can tell the two groups apart. The email list is told as well, once the account is on it: the word, and
  // for a manager the names of the listings they hold. Nothing else about the person goes with it.
  function noteRole(u, listings) {
    if (!u || !/^(parent|manager)$/.test(u.role || '')) return;
    var menuWas = [get('pas-role'), get('pas-premium'), get('pas-parent'), get('pas-claims')].join('|');
    noteMenu(u);
    if ([get('pas-role'), get('pas-premium'), get('pas-parent'), get('pas-claims')].join('|') !== menuWas && window.pasNavRole) window.pasNavRole();   // the menu changes on this page too
    noteList(u, listings);
  }
  // What the menu goes by: the role, whether every listing held is premium, and whether there's a family.
  function noteMenu(u) {
    if (get('pas-role') !== u.role) {
      set('pas-role', u.role);
      if (window.dataLayer) window.dataLayer.push({ event: 'pas_role', pas_role: u.role, pas_signed_in: 'yes' });
      if (typeof window.clarity === 'function') window.clarity('set', 'role', u.role);
    }
    if (typeof u.premium === 'boolean') set('pas-premium', u.premium ? '1' : null);   // the menu's button for a manager: premium, or their listings once every one is premium
    if (typeof u.family === 'boolean') set('pas-parent', u.role === 'parent' || u.family ? '1' : null);   // a manager who plans for kids keeps the parent's menu
    if (typeof u.claims === 'number') set('pas-claims', u.claims > 0 ? String(u.claims) : null);   // how many listings, for "Your listing(s)" (step M3)
  }
  function noteList(u, listings) {
    if (!KL_KEY || !u.email || !u.listed) return;
    var mark = 0, i;
    for (i = 0; i < u.email.length; i++) mark = (mark * 31 + u.email.charCodeAt(i)) % 9973;   // tells two accounts on one device apart without keeping the address
    var was = {}; try { was = JSON.parse(get('pas-kl-role') || '{}') || {}; } catch (e) { was = {}; }
    var names = listings ? listings.join(' | ') : null;
    var place = (u.school || '') + '/' + (u.hood || '');   // where they are: which school they kept, and their neighborhood
    if (was.m === mark && was.r === u.role && (was.p || '/') === place && (names === null || was.l === names) && was.v === 2) return;   // v: told once more after holds_listing was added
    var asking = mark + '|' + u.role + '|' + place + '|' + names;
    if (noteRole.asking === asking) return;   // already on its way from this page
    noteRole.asking = asking;
    var props = { role: u.role, home_school: u.school || '', neighborhood: u.hood || '' };
    if (names !== null) { props.claimed_listings = listings; props.holds_listing = listings.length > 0; }   // a plain yes/no an email flow can start from
    window.fetch('https://a.klaviyo.com/client/profiles?company_id=' + encodeURIComponent(KL_KEY), {
      method: 'POST',
      headers: { 'content-type': 'application/vnd.api+json', revision: '2026-07-15' },
      body: JSON.stringify({ data: { type: 'profile', attributes: { email: u.email, properties: props } } })
    }).then(function (r) {
      if (r.status >= 200 && r.status < 300) set('pas-kl-role', JSON.stringify({ m: mark, r: u.role, p: place, l: names === null ? (was.m === mark ? was.l : undefined) : names, v: 2 }));
    }, function () { /* blocked or offline: tried again another time */ });
  }
  function signInBox(box, next, done, lede) {
    box.textContent = '';
    var wrap = el('div', 'signin');
    wrap.appendChild(el('h3', null, 'Sign in with your email'));
    var intro = el('p', 'hint', lede || 'No password to remember. We email you a 6-digit code, and you type it here.');
    if (lede !== false) wrap.appendChild(intro);   // false: no line under the heading (the sign-up page says enough around it)
    var form = el('form', 'signin-row');
    var input = el('input'); input.type = 'email'; input.required = true; input.autocomplete = 'email'; input.placeholder = 'you@example.com'; input.setAttribute('aria-label', 'Your email'); input.maxLength = 150;
    var send = el('button', 'btn primary', 'Email me a code'); send.type = 'submit';
    form.appendChild(input); form.appendChild(send);
    var status = el('p', 'g-status'); status.setAttribute('aria-live', 'polite');
    // step two, shown once the email has gone
    var step2 = el('div', 'signin-code'); step2.hidden = true;
    var sentTo = el('p', 'signin-sent');
    var codeForm = el('form', 'signin-row');
    var code = el('input'); code.type = 'text'; code.inputMode = 'numeric'; code.autocomplete = 'one-time-code'; code.maxLength = 7; code.placeholder = '123 456'; code.className = 'code-input'; code.setAttribute('aria-label', '6-digit code from the email');
    var go = el('button', 'btn primary', 'Sign in'); go.type = 'submit';
    codeForm.appendChild(code); codeForm.appendChild(go);
    var help = el('p', 'hint', 'It can take a minute, and it may be in spam. The email also has a button that signs you in on whichever device you tap it on. ');
    var again = btn('clear', 'Use a different email or send it again');
    help.appendChild(again);
    step2.appendChild(sentTo); step2.appendChild(codeForm); step2.appendChild(help);
    // Google first, for people who would rather not wait for an email: one tap on its own button. The button is
    // Google's, so its script loads with this form. It isn't offered inside apps (Facebook, Instagram) whose built-in
    // browsers Google refuses to sign in from, and it quietly goes away if the script can't be fetched.
    var alt = null;
    if (GOOGLE && API && !/FBAN|FBAV|FB_IAB|Instagram|MicroMessenger|Line\//i.test(navigator.userAgent || '')) {
      alt = el('div', 'signin-alt'); alt.hidden = true;
      var gslot = el('div', 'g-google');
      alt.appendChild(gslot);
      alt.appendChild(el('span', 'signin-or', 'or use your email'));
      wrap.appendChild(alt);
      googleUse = function (resp) {   // whichever sign-in form is on the page gets the answer
        status.className = 'g-status'; status.textContent = 'Signing you in…';
        call('login_google', { credential: (resp && resp.credential) || '', next: next, source: cameFrom() }).then(function (d) {
          if (!d.ok) { status.textContent = d.message; status.className = 'g-status bad'; return; }
          status.textContent = '';
          justSignedIn();
          signupStep('signed_in', 'google', d);
          done(d);
        });
      };
      loadGoogle(function (ok) {
        if (!ok || !alt.parentNode) return;
        if (!googleReady) { googleReady = true; window.google.accounts.id.initialize({ client_id: GOOGLE, ux_mode: 'popup', auto_select: false, callback: function (resp) { if (googleUse) googleUse(resp); } }); }
        alt.hidden = false;
        window.google.accounts.id.renderButton(gslot, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill', logo_alignment: 'left', width: Math.max(220, Math.min(380, wrap.clientWidth || 320)) });
      });
    }
    wrap.appendChild(form); wrap.appendChild(step2);
    wrap.appendChild(status);
    box.appendChild(wrap);
    var req = '';
    again.addEventListener('click', function () { step2.hidden = true; form.hidden = false; intro.hidden = false; if (alt) alt.hidden = false; status.textContent = ''; status.className = 'g-status'; input.focus(); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(input.value.trim())) { status.textContent = 'That email address doesn’t look right.'; status.className = 'g-status bad'; return; }
      send.disabled = true; status.className = 'g-status'; status.textContent = 'Sending…';
      call('login_start', { email: input.value.trim(), next: next, source: cameFrom() }).then(function (d) {
        send.disabled = false;
        if (!d.ok) { status.textContent = d.message; status.className = 'g-status bad'; return; }
        req = d.req;
        signupStep('code_sent', 'email');
        status.textContent = ''; status.className = 'g-status';
        sentTo.textContent = '';
        sentTo.appendChild(document.createTextNode('We emailed a 6-digit code to '));
        sentTo.appendChild(el('b', null, input.value.trim()));
        sentTo.appendChild(document.createTextNode('. Type it here (it lasts ' + d.minutes + ' minutes):'));
        form.hidden = true; intro.hidden = true; if (alt) alt.hidden = true; step2.hidden = false; code.value = ''; code.focus();
      });
    });
    codeForm.addEventListener('submit', function (e) {
      e.preventDefault();
      go.disabled = true;
      call('login_finish', { req: req, code: code.value }).then(function (d) {
        go.disabled = false;
        if (!d.ok) { status.textContent = d.message; status.className = 'g-status bad'; return; }
        justSignedIn();
        signupStep('signed_in', 'email', d);
        done(d);
      });
    });
  }

  var googleWait = null, googleReady = false, googleUse = null;
  function loadGoogle(cb) {
    if (window.google && window.google.accounts && window.google.accounts.id) return cb(true);
    if (googleWait) { googleWait.push(cb); return; }
    googleWait = [cb];
    var finish = function (ok) { var q = googleWait; googleWait = null; q.forEach(function (f) { f(ok && !!(window.google && window.google.accounts && window.google.accounts.id)); }); };
    var sc = document.createElement('script');
    sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true;
    sc.onload = function () { finish(true); }; sc.onerror = function () { finish(false); };
    document.head.appendChild(sc);
  }

  // ----- small things several pages share -----
  function sget(key) { try { return window.sessionStorage.getItem(key); } catch (e) { return null; } }
  function sset(key, value) { try { if (value == null) window.sessionStorage.removeItem(key); else window.sessionStorage.setItem(key, value); } catch (e) { /* storage blocked */ } }
  function tidyCode(v) { return String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12); }
  function showCode(c) { c = tidyCode(c); return c.length === 12 ? c.slice(0, 4) + '-' + c.slice(4, 8) + '-' + c.slice(8) : c; }
  function firstWord(s) { return String(s || '').replace(/^\s+/, '').split(/\s+/)[0].slice(0, 20); }
  var weekendOf = null;   // on Build your week: the programs with weekend classes, which may not be after-school listings at all
  function readRosters() { try { var r = JSON.parse(window.localStorage.getItem('pas-rosters') || 'null'); return r && Array.isArray(r.kids) ? r : null; } catch (e) { return null; } }
  // What leaves the device for a child's week: program ids, and a class only when it's one the program lists. No school, address or note.
  function weekOf(b, programs) {
    var out = {};
    DAYS.forEach(function (d) {
      out[d[0]] = [];
      ((b && b.days && b.days[d[0]]) || []).forEach(function (e) {
        var i = e.indexOf('~'), id = (i < 0 ? e : e.slice(0, i)).split('.')[0], c = i < 0 ? '' : e.slice(i + 1), p = programs[id];
        if (!p) return;
        var v = c && (p.offers || []).indexOf(c) > -1 ? id + '~' + c : id;
        if (out[d[0]].indexOf(v) < 0) out[d[0]].push(v);
      });
    });
    return weekendOut(b, out, function (id) { var p = programs[id]; return p && (p.wk || (weekendOf && weekendOf[id])) ? (p.offers || []) : weekendOf && weekendOf[id] ? [] : null; });
  }
  // What goes to someone's own profile: the same, plus the school each program was picked under, which is what lets the
  // week be put back on another device. Still no free-text notes.
  function weekFull(b, programs) {
    var out = {};
    DAYS.forEach(function (d) {
      out[d[0]] = [];
      ((b && b.days && b.days[d[0]]) || []).forEach(function (e) {
        var i = e.indexOf('~'), key = i < 0 ? e : e.slice(0, i), c = i < 0 ? '' : e.slice(i + 1), p = programs[key.split('.')[0]];
        if (!p) return;
        var v = c && (p.offers || []).indexOf(c) > -1 ? key + '~' + c : key;
        if (out[d[0]].indexOf(v) < 0) out[d[0]].push(v);
      });
    });
    return weekendOut(b, out, function (id) { var p = programs[id]; return p && (p.wk || (weekendOf && weekendOf[id])) ? (p.offers || []) : weekendOf && weekendOf[id] ? [] : null; });
  }
  function deviceSchool() { try { var m = JSON.parse(get('pas-my-school') || 'null'); return m && typeof m.id === 'string' ? m : null; } catch (e) { return null; } }
  // The school kept in a profile is the one this device starts from, too.
  function adoptSchool(id, name) {
    set('pas-prof-school', id ? '1' : null);
    if (!id || !name) return;
    var cur = deviceSchool();
    if (!cur || cur.id !== id) set('pas-my-school', JSON.stringify({ id: id, name: name }));
  }
  // The neighborhood kept in a profile becomes the one the day-camp and weekend lists start from (site.js reads
  // "pas-my-hoods", newest first). Only when the profile's changes, so a neighborhood picked on a list since isn't undone.
  function adoptHood(id) {
    id = id || '';
    if ((get('pas-prof-hood') || '') === id) return;
    set('pas-prof-hood', id || null);
    if (!id || id === 'other' || !/^[a-z0-9-]{1,60}$/.test(id)) return;
    var a = []; try { a = JSON.parse(get('pas-my-hoods') || '[]'); if (!Array.isArray(a)) a = []; } catch (e) { a = []; }
    a = a.filter(function (x) { return x !== id; }); a.unshift(id);
    set('pas-my-hoods', JSON.stringify(a.slice(0, 4)));
  }
  // The grades kept in a profile are copied to this browser, where the lists read them (no request from those pages).
  // Keeping grades for the first time, or changing them, makes "My kids" the grade the lists start on.
  function adoptGrades(list) {
    list = Array.isArray(list) ? list.filter(function (g) { return typeof g === 'string'; }) : [];
    var was = get('pas-my-grades') || '[]', now = JSON.stringify(list);
    if (list.length) { set('pas-my-grades', now); if (was !== now) set('pas-grade', 'MINE'); }
    else { set('pas-my-grades', null); if (get('pas-grade') === 'MINE') set('pas-grade', 'ALL'); }
  }
  // The ages kept in a profile, the same way: the lists of classes and camps read them from this browser.
  function adoptAges(list) {
    list = Array.isArray(list) ? list.filter(function (a) { return typeof a === 'string'; }) : [];
    var was = get('pas-my-ages') || '[]', now = JSON.stringify(list);
    if (list.length) { set('pas-my-ages', now); if (was !== now) set('pas-age', 'MINE'); }
    else { set('pas-my-ages', null); if (get('pas-age') === 'MINE') set('pas-age', 'ALL'); }
  }
  function ageWord(a) { return a === '14' ? '14 and up' : a; }
  function possessive(n) { return /s$/i.test(n) ? n + '’' : n + '’s'; }
  function gradeWord(g) { return g === 'PK' ? 'Pre-K' : g; }
  function shortDate(t) { var d = new Date(t * 1000); return isNaN(d) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
  function weekCount(b) {
    var n = 0;
    DAYS.forEach(function (d) { n += ((b && b.days && b.days[d[0]]) || []).length; });
    WKDAYS.forEach(function (d) { n += ((b && b.wk && b.wk[d[0]]) || []).length + ((b && b.days && b.days[d[0]]) || []).length; });   // on a device (wk) or as it came back from the server (days)
    return n;
  }
  // Inviting people: the owner types email addresses, each gets an invitation, and only those addresses can join.
  function inviteForm(gid, done, solo) {   // solo: a week shared with one person, which has no limit of 20 and no list of who's in it
    var f = el('form', 'g-form g-invite');
    var field = el('div', 'field');
    var l = el('label', null, 'Email addresses to invite'); l.htmlFor = 'inv-' + gid;
    var ta = el('textarea', 'g-invite-text'); ta.id = 'inv-' + gid; ta.rows = 3; ta.placeholder = 'bea@example.com, sam@example.com'; ta.setAttribute('autocapitalize', 'off'); ta.spellcheck = false;
    field.appendChild(l); field.appendChild(ta);
    field.appendChild(el('span', 'hint', 'Separate them with commas, spaces or new lines. Each person gets an email with a link and the code, and only these addresses can join. Invite people you know: everyone in a group sees each child’s first name and programs' + (GW && !solo ? ', and the name of each adult in it. A group holds 20 adults, counting the ones you’ve invited.' : '.')));
    var s = el('p', 'g-status'); s.setAttribute('aria-live', 'polite');
    var b = el('button', 'btn primary', 'Send invitations'); b.type = 'submit';
    var acts = el('div', 'actions'); acts.appendChild(b);
    f.appendChild(field); f.appendChild(s); f.appendChild(acts);
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!ta.value.replace(/\s+/g, '')) { s.textContent = 'Add at least one email address.'; s.className = 'g-status bad'; return; }
      b.disabled = true; s.className = 'g-status'; s.textContent = 'Sending…';
      call('invite_add', { group: gid, emails: ta.value }).then(function (r) {
        b.disabled = false;
        if (!r.ok) { s.textContent = r.message; s.className = 'g-status bad'; return; }
        var bits = [];
        if (r.sent) bits.push(r.sent === 1 ? '1 invitation sent.' : r.sent + ' invitations sent.');
        if (r.held) bits.push(r.held + (r.held === 1 ? ' address is' : ' addresses are') + ' on the list, but the email couldn’t go out just now (there’s a daily limit). Use “Send again” later.');
        if (r.bad && r.bad.length) bits.push('Not email addresses, so skipped: ' + r.bad.join(', ') + '.');
        if (r.full) bits.push(GW && !solo ? 'That fills the group: it holds 20 adults, counting people invited who haven’t joined.' : 'The group’s invite list is full.');
        if (!bits.length) bits.push('Those addresses are already in the group.');
        s.textContent = bits.join(' '); s.className = 'g-status ' + (r.sent ? 'good' : 'bad');
        if (r.sent || r.held) ta.value = '';
        if (done) done(r);
      });
    });
    return f;
  }

  // ----- who is in a group (step C10; docs/accounts.md, "Who's in a group") -----
  // The server's answer (w: how many adults can see it, the names of those who agreed, how many haven't answered, are
  // shut out, or are invited) as the same box everywhere: on the group's page, and wherever a week is about to go into
  // a group. It is a list of adults, apart from the children: it never says whose child is whose.
  function whoBox(w, tag, level) {
    var box = el(tag || 'section', (tag ? '' : 'panel ') + 'g-who'), named = w.names || [];
    box.appendChild(el(level || 'h2', null, 'Who can see this group'));
    var n = w.n === 1 ? 'Only you can see this group right now.' : w.n + ' adults can see this group.';
    if (w.ask) n += ' ' + named.length + (named.length === 1 ? ' is' : ' are') + ' named below, and ' + w.ask + (w.ask === 1 ? ' hasn’t' : ' haven’t') + ' answered yet.';
    box.appendChild(el('p', 'g-who-n', n));
    var ul = el('ul', 'g-who-list');
    named.forEach(function (x) {
      var li = el('li'); li.appendChild(el('b', null, x.name || 'Someone'));
      if (x.as) li.appendChild(el('span', 'hint', x.as === 'owner' ? 'made this group' : 'viewing only'));
      ul.appendChild(li);
    });
    box.appendChild(ul);
    if (w.shut) box.appendChild(el('p', 'hint', w.shut === 1 ? '1 more hasn’t said whether their name can show, so the group is closed to them until they do.' : w.shut + ' more haven’t said whether their names can show, so the group is closed to them until they do.'));
    if (w.invited) box.appendChild(el('p', 'hint', w.invited === 1 ? 'And 1 person is invited who hasn’t joined.' : 'And ' + w.invited + ' people are invited who haven’t joined.'));
    return box;
  }
  // Someone who joined when the site said the other members wouldn't see their name is asked, once for each group.
  // "me" is their part of the answer (state 'ask' or 'shut', how many others there are, the day it closes to them).
  function whoAsk(gid, name, me, onNamed, onLeft) {
    var shut = me.state === 'shut', box = el('section', 'panel g-callout g-ask');
    box.appendChild(el('h2', null, shut ? 'One question before you go in' : 'Can the others see your name?'));
    box.appendChild(el('p', null, 'People in a group can now see who else is in it. Show your name to the other ' + (me.others === 1 ? 'adult' : me.others + ' adults') + ' in “' + name + '”?'));
    box.appendChild(el('p', 'hint', 'When you joined, we said the other members wouldn’t see your name, so it stays hidden until you say it’s OK. Your email address still goes only to the person who made the group. '
      + (shut ? 'This group is closed to you until you answer. Nothing of yours was deleted.' : me.by ? 'If you haven’t answered by ' + longDate(me.by) + ', the group closes to you until you do. Nothing of yours is deleted.' : '')));
    var said = el('p', 'g-status'); said.setAttribute('aria-live', 'polite');
    var acts = el('div', 'actions'), yes = btn('btn primary', 'Show my name'), no = btn('btn', 'Leave this group');
    yes.addEventListener('click', function () {
      yes.disabled = true;
      call('group_named', { group: gid }).then(function (r) { yes.disabled = false; if (r.ok) onNamed(); else { said.textContent = r.message; said.className = 'g-status bad'; } });
    });
    twoTap(no, 'Tap again to leave and remove your weeks', function () {
      call('group_leave', { group: gid, asked: true }).then(function (r) { if (r.ok) onLeft(); else { said.textContent = r.message; said.className = 'g-status bad'; } });
    });
    acts.appendChild(yes); acts.appendChild(no); box.appendChild(acts); box.appendChild(said);
    return box;
  }

  // ----- every account has a first and last name; a new one is added to the email list, once -----
  function nameFields(prefix, me) {
    var wrap = el('div', 'pair');
    var mk = function (id, label, value, auto, max) {
      var f = el('div', 'field'), l = el('label', null, label), i = el('input');
      l.htmlFor = prefix + id; i.id = prefix + id; i.type = 'text'; i.required = true; i.maxLength = max; i.value = value || ''; i.autocomplete = auto;
      f.appendChild(l); f.appendChild(i); wrap.appendChild(f);
      return i;
    };
    var first = mk('first', 'Your first name', me.first, 'given-name', 30), last = mk('last', 'Your last name', me.last, 'family-name', 40);
    return { box: wrap, first: first, last: last };
  }
  function listOnce(me) {
    if (!me || me.listed || me.listing || !me.ready || !KL_KEY || !KL_LIST || !API) return;
    me.listing = true;   // one try per page, however many times this is called
    window.fetch('https://a.klaviyo.com/client/subscriptions?company_id=' + encodeURIComponent(KL_KEY), {
      method: 'POST',
      headers: { 'content-type': 'application/vnd.api+json', revision: '2026-07-15' },
      body: JSON.stringify({ data: { type: 'subscription',
        attributes: { custom_source: 'phillyafterschool.org account', profile: { data: { type: 'profile', attributes: { email: me.email, first_name: me.first, last_name: me.last, properties: { has_account: true, role: me.role === 'manager' ? 'manager' : 'parent' }, subscriptions: { email: { marketing: { consent: 'SUBSCRIBED' } } } } } } },
        relationships: { list: { data: { type: 'list', id: KL_LIST } } } } })
    }).then(function (r) { if (r.status >= 200 && r.status < 300) { me.listed = true; call('listed', {}); if (window.pasClaimNames) noteRole(me, window.pasClaimNames()); } }, function () { /* blocked or offline: it is tried again at the next sign-in */ });
  }
  // A mobile number for texts is optional, and is only kept with a yes to this exact wording (the server notes which).
  var TEXTS_YES = 'Yes, text me when something I follow posts a sign-up date. Texts haven’t started yet; when they do, expect a few a month at most. Message and data rates may apply. Reply STOP to end them at any time.';
  function phoneFields(prefix, value) {
    var wrap = el('div', 'g-phone');
    var f = el('div', 'field'), l = el('label', null, 'Mobile number for texts (optional)'), i = el('input');
    l.htmlFor = prefix + 'phone'; i.id = prefix + 'phone'; i.type = 'tel'; i.autocomplete = 'tel-national'; i.inputMode = 'tel'; i.maxLength = 20; i.placeholder = '215-555-0123'; i.value = value || '';
    f.appendChild(l); f.appendChild(i); wrap.appendChild(f);
    var yes = el('label', 'g-check'), box = el('input'); box.type = 'checkbox'; box.id = prefix + 'texts'; box.checked = !!value;
    yes.appendChild(box); yes.appendChild(el('span', null, TEXTS_YES));
    wrap.appendChild(yes);
    return { box: wrap, phone: i, yes: box };
  }
  // Listing pages fetch this script only when someone taps Follow or Save while signed out (see src/site.js).
  window.pasAccount = { signIn: signInBox, added: listOnce };
  function saveNames(me, first, last) {
    return call('set_name', { first: first, last: last }).then(function (r) {
      if (r.ok) { me.first = r.first; me.last = r.last; me.ready = true; listOnce(me); }
      return r;
    });
  }

  // The page a followed or saved thing lives on.
  function markHref(k) {
    var id = k.slice(2);
    if (k.charAt(0) === 'e') {   // events: one listing's, or a kind near a neighborhood (step B3)
      if (/^[pc]:/.test(id)) return markHref(id) + '#events';
      var at = id.split('@'); return page('bulletin/') + '?near=' + at[1] + (at[0] === 'all' ? '' : '&type=' + at[0]);
    }
    return k.charAt(0) === 'p' ? page('programs/' + id + '/') : k.charAt(0) === 'c' ? page('summer-camps/' + id + '/') : k.charAt(0) === 'w' ? page(id + '/') + '#this-week' : id === 'all' ? page('alerts/') : page(id + '/');
  }

  // =====================================================================================================
  // The profile page: sign in, your first name, your groups, make a group, sign out, delete the account
  // =====================================================================================================
  var hasYearPage = !!document.querySelector('[data-groups][data-year="1"]');   // the year calendar exists on this copy of the site
  var account = document.getElementById('account');
  if (account) {
    var aq = query();
    var registering = account.getAttribute('data-mode') === 'register';   // the page at /register/
    // One script draws two pages once someone is signed in. /profile/ is a snapshot: one card with who they are, their
    // kids, school, what they follow, their favorites, schedules and calendars, and nothing on it can be changed there.
    // /account/ is where everything is changed: name, email address, phone, school and grades, emails, follows, kept
    // plans, sharing, signing out. A link to a part that lives on the other page (/profile/#following) is sent there.
    var view = account.getAttribute('data-view') === 'profile' ? 'profile' : 'account';
    // The profile's rows that open to change in place ("#school" opens the school's), and the account page's parts.
    var PARTS = { profile: ['card', 'new', 'add-kid', 'school', 'hood', 'grades', 'ages', 'following', 'asked'], account: ['overview', 'new', 'you', 'email', 'texts', 'emails', 'push', 'muted', 'kids', 'favorites', 'kid-favs', 'upcoming-events', 'upcoming-notifications', 'plans', 'sharing', 'listings', 'sign-out'] };
    var MOVED = { profile: 'you' };   // names a part has had
    // the account page is tabs: which tab each part of it is on
    var TAB_OF = { overview: 'overview', 'new': 'overview', you: 'you', email: 'you', texts: 'you', emails: 'you', push: 'you', muted: 'you', listings: 'you', 'sign-out': 'you', kids: 'kids', favorites: 'favorites', 'kid-favs': 'favorites', plans: 'plans', sharing: 'plans' };
    if (EVF) { TAB_OF['upcoming-events'] = 'upcoming-events'; TAB_OF['upcoming-notifications'] = 'upcoming-notifications'; }
    var onHash = null;   // set once the signed-in page is drawn
    var fresh = false;   // someone signed in on this visit, rather than arriving signed in
    // a link followed while the page is already open (the address changes, the page doesn't load again)
    window.addEventListener('hashchange', function () {
      var h = /^#[a-z-]{2,30}$/.test(location.hash) ? location.hash.slice(1) : ''; if (MOVED[h]) h = MOVED[h];
      var other = view === 'profile' ? 'account' : 'profile';
      if (h && signedInHint() && PARTS[view].indexOf(h) < 0 && PARTS[other].indexOf(h) > -1) { location.replace(page(other + '/') + '#' + h); return; }
      if (onHash) onHash(h);
    });
    // The old address for creating an account was /account/?new=1. It still works: it goes to the real page.
    if (aq.new && !registering && !signedInHint()) { location.replace(page('register/') + (/^(board|summer|daysoff|calendar|todo)$/.test(aq.next || '') ? '?next=' + aq.next : '')); return; }
    if (aq.groups) set('pas-groups', '1');   // while groups are a pilot, this is the way in for someone who wasn't invited to one
    var ainfo = {}; try { ainfo = JSON.parse(document.getElementById('groups-data').textContent); } catch (e) { /* older page */ }
    var groupsOn = host.getAttribute('data-pilot') !== '1' || get('pas-groups') === '1';
    // dates and d:<key>: from a lock on sign-up dates (the sign-up calendar, or a program, camp or school page)
    var wantNext = /^(board|summer|daysoff|calendar|todo|kids|passport|profile|dates|d:[pcs]:[a-z0-9-]{1,80})$/.test(aq.next || '') ? aq.next : view === 'profile' ? 'profile' : 'account';
    var goNext = function (next) {
      if (next === 'join') { location.href = page('join/'); return true; }
      if (next === 'board') { location.href = page('board/') + '?back=1'; return true; }
      if (next === 'review') { location.href = page('review/') + '?back=1'; return true; }   // the review form keeps the draft on this device
      if (next === 'summer') { location.href = page('summer-schedule/') + '#plan'; return true; }
      if (next === 'daysoff') { location.href = page('days-off/') + '#plan'; return true; }
      if (next === 'calendar') { location.href = page('calendar/'); return true; }
      if (next === 'todo') { location.href = page('to-do/'); return true; }
      if (next === 'kids' || next === 'passport') { location.href = page('kids-playground/'); return true; }   // "passport": Kids' Playground's first name
      if (next === 'profile') { if (view === 'profile') return false; location.href = page('profile/'); return true; }
      if (next === 'managers' || next === 'directors') { location.href = page('managers/'); return true; }
      if (next === 'dates') { location.href = page('sign-up-dates/'); return true; }   // signed in from the sign-up calendar's preview
      var dm = /^d:(p|c|s):([a-z0-9-]+)$/.exec(next || '');   // signed in from a listing's or a school's locked sign-up dates: back there, dates showing
      if (dm) { location.href = markHref(dm[1] + ':' + dm[2]) + (dm[1] === 's' ? '#this-week' : '#signup-dates'); return true; }
      var fm = /^[fv]:(p|c|s):([a-z0-9-]+)$/.exec(next || '');   // signed in from a Follow or Save button: back to that page
      if (fm) { location.href = markHref(fm[1] + ':' + fm[2]) + '#by-email'; return true; }
      var em = /^f:(e:(?:([pc]:[a-z0-9-]+)|[a-z-]+@[a-z0-9-]+))$/.exec(next || '');   // from an "Events" tick, or "Get events like these"
      if (em) { location.href = em[2] ? markHref(em[2]) + '#by-email' : markHref(em[1]) + '#like-these'; return true; }
      var rm = /^r:pickup:p:([a-z0-9-]+):[a-z0-9-]+(?::[a-z.]+)?$/.exec(next || '');   // signed in from "Ask for pickup": back to the program, where the ask now shows
      if (rm) { location.href = markHref('p:' + rm[1]) + '#ask-pickup'; return true; }
      var sm = /^r:(?:spot|space):([pc]:[a-z0-9-]+)$/.exec(next || '');   // from "Tell me when a spot opens" or "Ask about space" (step C3)
      if (sm) { location.href = markHref(sm[1]) + '#ask-spot'; return true; }
      var m = /^groups\?g=([A-Za-z0-9]+)$/.exec(next || '');
      if (m) { location.href = page('groups/') + '?g=' + m[1]; return true; }
      return false;
    };
    // Signed out, the form sits beside the heading, in the first screen: on /register/ it starts there; on /account/ it
    // moves up from the page while nobody is signed in and back down once someone is.
    var heroSlot = document.querySelector('.acct-hero-form'), homeSlot = account.parentNode;
    var seat = function (out) {
      var to = out && heroSlot ? heroSlot : homeSlot; if (to && account.parentNode !== to) to.appendChild(account);
      document.documentElement.classList.toggle('signed', !out); document.documentElement.classList.toggle('form-up', out);   // the page's headings and the picture follow
    };
    var drawSignedOut = function (msg) {
      seat(true);
      account.textContent = '';
      if (msg) { var p = el('p', 'g-status bad', msg); account.appendChild(p); }
      // two kinds of account start on the sign-up page: a parent's, here, and a program manager's, on the page where listings are claimed
      if (registering) {
        var who = el('div', 'acct-who'); who.setAttribute('role', 'group'); who.setAttribute('aria-label', 'Who is the account for?');
        var mine = el('div', 'acct-who-on'); mine.setAttribute('aria-current', 'true');
        mine.appendChild(el('b', null, 'Parent or caregiver')); mine.appendChild(el('span', null, 'Create your account below'));
        var theirs = el('a', 'acct-who-go'); theirs.href = page('managers/');
        theirs.appendChild(el('b', null, 'Program manager')); theirs.appendChild(el('span', null, 'Claim your listing, or add your program'));
        who.appendChild(mine); who.appendChild(theirs); account.appendChild(who);
      }
      var box = el('div', 'panel'); account.appendChild(box);
      signInBox(box, wantNext, function (d) { fresh = true; if (wantNext !== 'account' && d.user.ready && goNext(wantNext)) return; drawProfile(d); }, registering ? false : 'One step for both: if you’re new, this makes your account. No password. With email, we send a 6-digit code and you type it here.');
      var sh = box.querySelector('h3');
      if (sh) sh.textContent = registering ? 'Create your account' : 'Log in, or create an account';
      var sb = registering && box.querySelector('.signin-row button[type="submit"]'); if (sb) sb.textContent = 'Create Free Account';   // it emails the code all the same
      // On /register/, what an account is for and what happens to the information, from the page (so it can be edited
      // there), at the foot of the form under the email field; and under Google's button, what Google passes on.
      var notice = document.getElementById('acct-notice'), signin = box.querySelector('.signin');
      if (notice && signin) { signin.appendChild(notice); notice.hidden = false; }
      var gnote = document.getElementById('acct-google'), gslot = box.querySelector('.signin-alt .g-google');
      if (gnote && gslot && gnote.textContent.trim()) { gslot.parentNode.insertBefore(gnote, gslot.nextSibling); gnote.hidden = false; }   // unless its line was taken off the page
      // an invitation to a group or a shared week comes with its own link; this is the quiet way in for someone who lost it
      // on /register/, the "Already have an account?" line from beside the heading comes over here, under the form
      var login = registering && document.getElementById('acct-login');
      if (login) { account.appendChild(login); login.hidden = false; }
      var have = el('p', 'hint acct-invite', 'Did someone send you an invitation? '); var hj = el('a', null, 'Open it here'); hj.href = page('join/'); have.appendChild(hj); have.appendChild(document.createTextNode('.'));
      account.appendChild(have);
    };
    // "Want Nebinger's dates by email?" (Phase 14, Part 1): one screen after "Finish your account" keeps a school, with
    // nothing ticked. Yes follows the school (its sign-up dates and days off, by email); the box under it adds the Sunday
    // email. Asked once: the step before it only ever shows to an account with no name yet.
    var firstFollow = function (sid, sname, done) {
      var MKf = window.pasMarks;
      account.textContent = '';
      var box = el('section', 'panel ff-screen'); box.id = 'first-follow';
      box.appendChild(el('h2', null, 'Want ' + possessive(sname) + ' dates by email?'));
      box.appendChild(el('p', null, 'Sign-up dates and days off, about two emails a month' + (ainfo.newAt ? ', and once a month what’s new there' : '') + '. Every email has a link that stops it, and your profile lists what you follow.'));
      var acts = el('div', 'actions'), yes = btn('btn primary', 'Yes, email me'), no = btn('btn', 'Not now');
      acts.appendChild(yes); acts.appendChild(no); box.appendChild(acts);
      var wk = el('label', 'follow-check'), wb = el('input'); wb.type = 'checkbox'; wb.id = 'ff-week'; wb.checked = false;
      wk.appendChild(wb); wk.appendChild(el('span', null, 'Also the Sunday email: what’s on at ' + sname + ' in the week ahead, once a week.'));
      box.appendChild(wk);
      // School closings (step P8): asked here too, with nothing ticked, for a school that goes by the District's calendar
      var clSchool = ainfo.closures ? (ainfo.schools || []).filter(function (x) { return x.id === sid && x.d; })[0] : null, cb = null;
      if (clSchool) {
        var cl = el('label', 'follow-check'); cb = el('input'); cb.type = 'checkbox'; cb.id = 'ff-closures'; cb.checked = false;
        cl.appendChild(cb); cl.appendChild(el('span', null, 'And tell me when ' + sname + ' closes, opens late or dismisses early: one email (or a notification) each time the District announces one.'));
        box.appendChild(cl);
      }
      var st = el('p', 'g-status'); st.setAttribute('aria-live', 'polite'); box.appendChild(st);
      var go = function (want) {
        yes.disabled = true; no.disabled = true;
        var keys = []; if (want) keys.push('s:' + sid); if (wb.checked) keys.push('w:' + sid);
        keys.reduce(function (p, k) { return p.then(function (r) { return r && r.ok === false ? r : MKf.follow(k, true); }); }, Promise.resolve(null)).then(function (r) {
          return r && r.ok === false || !(cb && cb.checked) ? r : call('closure_optin', { school: sid, on: true });
        }).then(function (r) {
          if (r && r.ok === false) { st.textContent = r.message || 'That didn’t save. Try again.'; st.className = 'g-status bad'; yes.disabled = false; no.disabled = false; return; }
          done();
        });
      };
      yes.addEventListener('click', function () { go(true); });
      no.addEventListener('click', function () { go(false); });
      account.appendChild(box);
      yes.focus();
    };
    var drawProfile = function (d) {
      if (registering) { location.replace(wantNext === 'account' ? page('profile/') : page('account/') + '?next=' + wantNext); return; }   // signed in: on to the profile, or to where they were headed
      seat(false);
      var me = d.user, groups = d.groups || [];
      adoptHood(me && me.hood);
      // someone who has just signed in on the account page lands on their profile: that is where their things are
      if (fresh && view === 'account' && me.ready && wantNext === 'account') { location.replace(page('profile/')); return; }
      // a link to a part that lives on the other page
      var hashPart = /^#[a-z-]{2,30}$/.test(location.hash) ? location.hash.slice(1) : '';
      if (MOVED[hashPart]) hashPart = MOVED[hashPart];
      if (hashPart && me.ready && PARTS[view].indexOf(hashPart) < 0) {
        var other = view === 'profile' ? 'account' : 'profile';
        if (PARTS[other].indexOf(hashPart) > -1) { location.replace(page(other + '/') + '#' + hashPart); return; }
      }
      account.textContent = '';
      if (!me.ready) {   // a new account: first and last name, then the rest
        var fin = el('section', 'panel');
        fin.appendChild(el('h2', null, 'Finish your account'));
        var fl = el('p', null, 'Signed in as '); fl.appendChild(el('b', null, me.email)); fin.appendChild(fl);
        var ff = el('form', 'g-form'), fn = nameFields('new-', me);
        ff.appendChild(fn.box);
        var pickOf = function (id, label, none, items, value) {
          var w = el('div', 'field'), l = el('label', null, label), sl = el('select');
          l.htmlFor = id; sl.id = id;
          var o0 = el('option', null, none); o0.value = ''; sl.appendChild(o0);
          (items || []).forEach(function (x) { var o = el('option', null, x.name); o.value = x.id; sl.appendChild(o); });
          sl.value = value || '';
          w.appendChild(l); w.appendChild(sl); ff.appendChild(w);
          return sl;
        };
        var devSchool = deviceSchool();
        var newSchool = pickOf('new-school', 'Your school (optional)', 'Not listed, or rather not say', ainfo.schools, me.school || (devSchool ? devSchool.id : ''));
        var newHood = pickOf('new-hood', 'Your neighborhood (optional)', 'Rather not say', ainfo.hoods, me.hood || '');
        ff.appendChild(el('p', 'hint', 'Your school and neighborhood set where lists start, and which news reaches you.'));
        var newPhone = phoneFields('new-', '');
        ff.appendChild(newPhone.box);
        ff.appendChild(el('p', 'hint', NAME_NOTE + ' ' + LIST_NOTE));
        var fs = el('p', 'g-status'); fs.setAttribute('aria-live', 'polite'); ff.appendChild(fs);
        var fa = el('div', 'actions'), fb = el('button', 'btn primary', 'Finish'); fb.type = 'submit';
        var fo = btn('btn', 'Sign out'); fo.addEventListener('click', function () { call('logout', {}).then(function () { set('pas-in', null); drawSignedOut(); }); });
        fa.appendChild(fb); fa.appendChild(fo); ff.appendChild(fa);
        ff.addEventListener('submit', function (e) {
          e.preventDefault(); fb.disabled = true;
          call('basics', { first: fn.first.value, last: fn.last.value, school: newSchool.value, hood: newHood.value, phone: newPhone.phone.value, texts: newPhone.yes.checked }).then(function (r) {
            fb.disabled = false;
            if (!r.ok) { fs.textContent = r.message; fs.className = 'g-status bad'; return; }
            Object.keys(r.user).forEach(function (k) { me[k] = r.user[k]; });
            var sName = (ainfo.schools || []).filter(function (x) { return x.id === me.school; }).map(function (x) { return x.name; })[0] || '';
            if (me.school) adoptSchool(me.school, sName);
            adoptHood(me.hood);
            listOnce(me);
            var onward = function () { if (wantNext !== 'account' && goNext(wantNext)) return; drawProfile(d); };
            // a new account that kept a school is asked once, on a screen of its own, whether it wants that school's dates
            if (me.school && sName && window.pasMarks) { firstFollow(me.school, sName, onward); return; }
            onward();
          });
        });
        fin.appendChild(ff); account.appendChild(fin);
        fn.first.focus();
        return;
      }
      listOnce(me);
      if (hashPart === 'listings' && me.claims) { location.replace(page('managers/')); return; }   // a manager's listings have a page of their own
      // The tabs. One strip runs across the profile, this page and the listings page; here it switches between the
      // parts of the account, so nobody has to scroll through all of them to find one.
      var firstTab = me.role === 'manager' && !me.family ? 'you' : 'overview', tabNow = firstTab;
      var showTab = function (id, byHand) {
        tabNow = id; var allOn = tabsAll();
        Array.prototype.forEach.call(account.children, function (c) { var t = c.getAttribute('data-tab'); if (t) c.className = c.className.replace(/ tab-off/g, '') + (allOn || t === id ? '' : ' tab-off'); });
        strip.pasMark(id);
        if ((id === 'kids' || allOn) && kcBody) loadKids();
        if ((id === 'overview' || allOn) && NEWS && NEWS.length) {   // What's new is on the overview: seen there, the dot on Parent Portal goes
          set('pas-news', NEWS[0].date);
          var nd = document.querySelector('.nav-cta .news-dot'); if (nd) nd.hidden = true;
        }
        if (!byHand) return;
        try { history.replaceState(null, '', location.pathname + location.search + (id === firstTab ? '' : '#' + id)); } catch (e) { /* the tab still opens */ }
        // the strip stays under the menu bar while the page scrolls: a new tab starts from its top
        var top = account.getBoundingClientRect().top + window.pageYOffset - 84;
        if (window.pageYOffset > top) window.scrollTo(0, Math.max(0, top));
      };
      var strip = acctStrip(account, view === 'profile' ? 'profile' : firstTab, !!me.claims, view + '/', view === 'account' ? function (id) { showTab(id, true); } : null);
      var part = function (box, id) { box.id = id; return box; };
      var put = function (panel, where, tab) { if (tab) panel.setAttribute('data-tab', tab); if (where === view) account.appendChild(panel); };   // each panel is built either way and shown on its own page
      // the account page starts with who is signed in, and a way out that is always in reach
      var who = el('p', 'acct-top', 'Signed in as '), whoMail = el('b', null, me.email), quickOut = btn('linklike', 'Sign out');
      who.appendChild(whoMail); who.appendChild(document.createTextNode('. ')); who.appendChild(quickOut);
      quickOut.addEventListener('click', function () { call('logout', {}).then(function () { set('pas-in', null); drawSignedOut(); }); });
      put(who, 'account');
      // The overview, where the Parent Portal button lands: where to start, each with how far it has got, and what's new.
      var ov = part(el('section', 'panel ov'), 'overview');
      ov.appendChild(el('h2', null, me.first ? 'Hi, ' + me.first + '! Where to start' : 'Where to start'));
      var ovGrid = el('div', 'ov-grid'); ov.appendChild(ovGrid);
      var OV_ICON = {
        week: 'M7 2h2v2h6V2h2v2h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2zm-2 8v10h14V10zm2 2h3v3H7zm5 0h3v3h-3zm-5 4h3v3H7z',
        daysoff: 'M11 1h2v22h-2zM1 11h22v2H1zm3.2-5.4 1.4-1.4 15.6 15.6-1.4 1.4zm15.6-1.4 1.4 1.4L5.6 21.2l-1.4-1.4z',
        profile: 'M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm0 2c-4.4 0-8 2.2-8 5v3h16v-3c0-2.8-3.6-5-8-5z',
        todo: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm5.6 12.6 7-7-1.4-1.4-5.6 5.6-2.8-2.8-1.4 1.4z',
        year: 'M7 2h2v2h6V2h2v2h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2zm-2 8v10h14V10zm2 2h4v4H7z',
        kids: 'M8.5 20C8.5 17 3 15 3 10C3 5 7 1.5 12 1.5S21 5 21 10C21 15 15.5 17 15.5 20ZM8.5 21h7v2h-7zm.5 3h6v2H9z',
        summer: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm-1-6h2v4h-2zm0 18h2v4h-2zM1 11h4v2H1zm18 0h4v2h-4zM4.2 5.6l1.4-1.4 2.9 2.9-1.4 1.4zm11.3 11.3 1.4-1.4 2.9 2.9-1.4 1.4zM4.2 18.4l2.9-2.9 1.4 1.4-2.9 2.9zM15.5 7.1l2.9-2.9 1.4 1.4-2.9 2.9z',
        help: 'M12 21s-7.5-4.6-9.5-9C1 8.6 3.2 5 6.6 5c2 0 3.6 1.1 4.4 2.6h2C13.8 6.1 15.4 5 17.4 5 20.8 5 23 8.6 21.5 12c-2 4.4-9.5 9-9.5 9z',
        app: 'M7 1h10a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2zm0 3v14h10V4zm5 15.2a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z'
      };
      var OV = [
        ['week', 'Build your kids’ week', 'After-school programs, day by day, for each child.', 'board/', ''],
        ['daysoff', 'Plan your days off', 'A camp for every day school is closed.', 'days-off/', '#plan', hasYearPage],
        ['profile', 'Update your profile', 'Your school, and your kids’ names, grades and ages. The lists start from these.', 'profile/', ''],
        ['todo', 'Manage your to-do list', 'The camps you’ve planned and haven’t signed up for yet.', 'to-do/', '', hasYearPage],
        ['year', 'Build your year calendar', 'Every plan you make, together, month by month.', 'calendar/', '', hasYearPage],
        ['kids', 'Have your kids play', 'Kids’ Playground: pins to earn, a map of Philly to explore, a bulb to dress up, and picking favorites.', 'kids-playground/', '', !!host.getAttribute('data-kids')],
        ['summer', 'Plan your summer', 'Camps, week by week, for each child.', 'summer-schedule/', '#plan'],
        ['app', 'Get the app', 'Philly After School on your home screen, one tap from your plans. No app store.', '', '#getapp'],   // site.js opens it; hidden where it can't be installed
        ['help', 'Help the site keep going', 'It’s free for families. If it saved you an evening, you can chip in.', 'support/', '']
      ];
      var ovState = {};
      OV.forEach(function (o) {
        if (o.length > 5 && !o[5]) return;
        var a = el('a', 'ov-card ov-' + o[0]); a.href = o[0] === 'app' ? '#getapp' : page(o[3]) + o[4];
        if (o[0] === 'app') a.setAttribute('data-getapp', '');
        var ic = el('span', 'ov-icon'); var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', o[0] === 'kids' ? '0 0 24 28' : '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
        var pth = document.createElementNS('http://www.w3.org/2000/svg', 'path'); pth.setAttribute('d', OV_ICON[o[0]]); pth.setAttribute('fill', 'currentColor'); svg.appendChild(pth); ic.appendChild(svg); a.appendChild(ic);
        a.appendChild(el('b', null, o[1])); a.appendChild(el('span', 'ov-text', o[2]));
        var stt = el('span', 'ov-state'); stt.hidden = true; a.appendChild(stt); ovState[o[0]] = stt;
        ovGrid.appendChild(a);
      });
      // "Coming up" (step B3): how many events, and the next morning something is sent, each opening its tab
      var ovComing = null;
      if (EVF && firstTab === 'overview') {
        ovComing = el('div', 'ov-card ov-coming');
        var cIc = el('span', 'ov-icon'), cSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), cP = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        cSvg.setAttribute('viewBox', '0 0 24 24'); cSvg.setAttribute('aria-hidden', 'true'); cSvg.setAttribute('focusable', 'false'); cP.setAttribute('d', 'M12 22a2.5 2.5 0 0 0 2.4-2H9.600a2.500 2.500 0 0 0 2.400 2zm7-6v-5a7 7 0 0 0-5.500-6.800v-.700a1.500 1.500 0 0 0-3 0v.700A7 7 0 0 0 5 11v5l-2 2v1h18v-1z'); cP.setAttribute('fill', 'currentColor');
        cSvg.appendChild(cP); cIc.appendChild(cSvg); ovComing.appendChild(cIc);
        ovComing.appendChild(el('b', null, 'Coming up')); ovComing.appendChild(el('span', 'ov-text', 'Events you’ve added or follow, and what we’ll send you, morning by morning.'));
        var cGo = el('span', 'ov-links');
        [['upcoming-events', 'Upcoming events'], ['upcoming-notifications', 'Upcoming notifications']].forEach(function (x) {
          var a = el('a', null, x[1]); a.href = page('account/') + '#' + x[0]; a.setAttribute('data-coming', x[0]);
          a.addEventListener('click', function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); showTab(x[0], true); });
          cGo.appendChild(a);
        });
        ovComing.appendChild(cGo);
        ovGrid.insertBefore(ovComing, ovGrid.children[1] || null);
      }
      // how far each has got, from the plans kept in the profile (filled in again once they arrive)
      var paintOverview = function () {
        var p = lastP || {}, kidsN = (p.kids || me.kids || []).length, count = function (list, key) { var n = 0; (list || []).forEach(function (k) { Object.keys(k[key] || {}).forEach(function (d) { if (k[key][d]) n++; }); }); return n; };
        var weeksN = (p.weeks || []).length, offN = count(p.daysoff && p.daysoff.kids, 'd'), sumN = count(p.summer && p.summer.kids, 'w'), left = lastP ? todoLeft(p).n : 0;
        var st = {
          week: weeksN ? [1, weeksN === 1 ? '1 week kept' : weeksN + ' weeks kept'] : [0, 'Not started'],
          daysoff: offN ? [1, offN === 1 ? '1 day planned' : offN + ' days planned'] : [0, 'Not started'],
          profile: (p.school || me.school) && kidsN ? [1, 'Done'] : [0, kidsN ? 'Add your school' : 'Add your kids'],
          todo: left ? [0, left === 1 ? '1 to sign up for' : left + ' to sign up for'] : offN || sumN ? [1, 'All signed up'] : [0, 'Nothing yet'],
          year: weeksN || offN || sumN ? [1, 'Has your plans'] : [0, 'Fills in as you plan'],
          summer: sumN ? [1, sumN === 1 ? '1 week planned' : sumN + ' weeks planned'] : [0, 'Not started']
        };
        if (!lastP) { delete st.week; delete st.daysoff; delete st.todo; delete st.year; delete st.summer; }   // not known yet
        if (kidsP) {   // Kids' Playground: whether any child has opened it yet, and classes waiting to be confirmed
          var playing = kidsP.kids.filter(function (k) { return k.av || (k.seen && k.seen.intro); }).length, waiting = 0;
          kidsP.kids.forEach(function (k) { waiting += (k.suggest || []).length; });
          st.kids = !kidsP.kids.length ? [0, 'Add your kids first'] : waiting ? [0, waiting === 1 ? '1 class to confirm' : waiting + ' classes to confirm'] : playing ? [1, playing === 1 ? (kidsP.kids.length === 1 ? 'Playing' : '1 playing') : playing + ' playing'] : [0, 'Not started'];
        }
        Object.keys(ovState).forEach(function (k) { var x = st[k], sp = ovState[k]; if (!x) { sp.hidden = true; return; } sp.hidden = false; sp.className = 'ov-state' + (x[0] ? ' done' : ''); sp.textContent = (x[0] ? '✓ ' : '') + x[1]; });
      };
      var kidsP = null;
      paintOverview();
      if (ovState.kids) call('passport').then(function (d) { if (d && d.ok) { kidsP = d; paintOverview(); } });   // just the children's state, for the card
      if (firstTab === 'overview') put(ov, 'account', 'overview');
      // your details: name, email address, mobile number
      var you = part(el('section', 'panel'), 'you');
      you.appendChild(el('h2', null, 'Your details'));
      var nameForm = el('form', 'g-form'), nf0 = nameFields('acct-', me);
      var nameSave = el('button', 'btn', 'Save'); nameSave.type = 'submit';
      var nameNote = el('span', 'hint'); nameNote.setAttribute('aria-live', 'polite');
      var nameActs = el('div', 'actions'); nameActs.appendChild(nameSave); nameActs.appendChild(nameNote);
      nameForm.appendChild(nf0.box); nameForm.appendChild(nameActs);
      you.appendChild(nameForm);
      you.appendChild(el('p', 'hint', NAME_NOTE));
      nameForm.addEventListener('submit', function (e) {
        e.preventDefault();
        saveNames(me, nf0.first.value, nf0.last.value).then(function (r) { nameNote.textContent = r.ok ? 'Saved.' : r.message; if (r.ok) { nf0.first.value = r.first; nf0.last.value = r.last; } });
      });
      // the address they sign in with: a code sent to the new one proves it is theirs
      var emHead = el('h3', null, 'Email address'); emHead.id = 'email'; you.appendChild(emHead);
      var emLine = el('p', null, 'You sign in with '), emNow = el('b', null, me.email); emLine.appendChild(emNow); emLine.appendChild(document.createTextNode(', and your date emails go there.')); you.appendChild(emLine);
      if (me.claims) you.appendChild(el('p', 'hint', 'This account manages a listing, and the listing was claimed with this address, so it can’t be changed here. Write to us and we’ll move it for you.'));
      else {
        var emOpen = btn('btn', 'Change my email address'), emOpenRow = el('div', 'actions'); emOpenRow.appendChild(emOpen); you.appendChild(emOpenRow);
        var emForm = el('form', 'g-form'); emForm.hidden = true; emForm.noValidate = true;
        var emF = el('div', 'field'), emL = el('label', null, 'New email address'), emIn = el('input');
        emL.htmlFor = 'acct-email'; emIn.id = 'acct-email'; emIn.type = 'email'; emIn.maxLength = 150; emIn.autocomplete = 'email'; emIn.setAttribute('autocapitalize', 'none');
        emF.appendChild(emL); emF.appendChild(emIn); emForm.appendChild(emF);
        var emC = el('div', 'field'), emCL = el('label', null, 'The 6-digit code we sent to it'), emCode = el('input'); emC.hidden = true;
        emCL.htmlFor = 'acct-email-code'; emCode.id = 'acct-email-code'; emCode.type = 'text'; emCode.inputMode = 'numeric'; emCode.maxLength = 7; emCode.autocomplete = 'one-time-code'; emCode.className = 'code-input';
        emC.appendChild(emCL); emC.appendChild(emCode); emForm.appendChild(emC);
        var emGo = el('button', 'btn primary', 'Send a code to it'); emGo.type = 'submit';
        var emStop = btn('clear', 'Never mind');
        var emNote = el('span', 'hint'); emNote.setAttribute('aria-live', 'polite');
        var emActs = el('div', 'actions'); emActs.appendChild(emGo); emActs.appendChild(emStop); emActs.appendChild(emNote); emForm.appendChild(emActs);
        emForm.appendChild(el('p', 'hint', 'We send a code to the new address to make sure it’s yours. Once you type it here, you sign in with the new address, what you follow moves to it, and a note goes to the old one. Other devices are signed out.'));
        you.appendChild(emForm);
        var emDone = el('p', 'g-status good'); emDone.setAttribute('aria-live', 'polite'); emDone.hidden = true; you.appendChild(emDone);
        var emReq = '';
        var emReset = function () { emReq = ''; emIn.value = ''; emCode.value = ''; emIn.readOnly = false; emC.hidden = true; emGo.textContent = 'Send a code to it'; emNote.textContent = ''; emForm.hidden = true; emOpenRow.hidden = false; };
        emOpen.addEventListener('click', function () { emForm.hidden = false; emOpenRow.hidden = true; emDone.hidden = true; emIn.focus(); });
        emStop.addEventListener('click', emReset);
        emForm.addEventListener('submit', function (e) {
          e.preventDefault(); emGo.disabled = true; emNote.textContent = emReq ? 'Checking…' : 'Sending…';
          if (!emReq) {
            call('email_start', { email: emIn.value }).then(function (r) {
              emGo.disabled = false;
              if (!r.ok) { emNote.textContent = r.message; return; }
              emReq = r.req; emIn.readOnly = true; emC.hidden = false; emGo.textContent = 'Use this address';
              emNote.textContent = 'Sent. It can take a minute, and it works for ' + r.minutes + ' minutes.'; emCode.focus();
            });
            return;
          }
          call('email_finish', { req: emReq, code: emCode.value }).then(function (r) {
            emGo.disabled = false;
            if (!r.ok) { emNote.textContent = r.message; if (r.error === 'expired' || r.error === 'taken') { emReq = ''; emIn.readOnly = false; emC.hidden = true; emCode.value = ''; emGo.textContent = 'Send a code to it'; } return; }
            var old = me.email;
            Object.keys(r.user).forEach(function (k) { me[k] = r.user[k]; });
            emNow.textContent = me.email; whoMail.textContent = me.email;
            set('pas-kl-role', null); listOnce(me);   // the email list hears about the new address
            if (MK && MK.moved) MK.moved(old).then(function () { if (typeof drawMarks === 'function') drawMarks(); });
            emReset();
            emDone.textContent = 'Done. You now sign in with ' + me.email + ', and that’s where your emails go. A note went to the old address.'; emDone.hidden = false;
          });
        });
      }
      // a mobile number for texts
      var phoneForm = el('form', 'g-form'), pf = phoneFields('acct-', me.phone || '');
      var phoneSave = el('button', 'btn', 'Save'); phoneSave.type = 'submit';
      var phoneDrop = btn('clear', 'Remove my number'); phoneDrop.hidden = !me.phone;
      var phoneNote = el('span', 'hint'); phoneNote.setAttribute('aria-live', 'polite');
      var phoneActs = el('div', 'actions'); phoneActs.appendChild(phoneSave); phoneActs.appendChild(phoneDrop); phoneActs.appendChild(phoneNote);
      phoneForm.id = 'texts';
      phoneForm.appendChild(el('h3', null, 'Mobile number')); phoneForm.appendChild(pf.box); phoneForm.appendChild(phoneActs);
      var savePhone = function (number, yes) {
        phoneNote.textContent = 'Saving…';
        call('phone_save', { phone: number, texts: yes }).then(function (r) {
          if (!r.ok) { phoneNote.textContent = r.message; return; }
          me.phone = r.phone; pf.phone.value = r.phone; pf.yes.checked = !!r.phone; phoneDrop.hidden = !r.phone;
          phoneNote.textContent = r.phone ? 'Saved. We’ll only use it for the texts described above.' : 'Your number is gone from your account.';
        });
      };
      phoneForm.addEventListener('submit', function (e) { e.preventDefault(); savePhone(pf.phone.value, pf.yes.checked); });
      phoneDrop.addEventListener('click', function () { savePhone('', false); });
      you.appendChild(phoneForm);
      put(you, 'account', 'you');
      // your school, your children's grades and ages, and your neighborhood: changed on the profile, in the row they're
      // on. The pieces are made once, below, and moved into whichever row is open (paintCard).
      var sch = el('div');
      // Kids' Playground at a glance: each child's bulb, level, pins and places, and the classes waiting for a yes or no.
      // Its script and data (kids-corner.js and its JSON) load only when this tab is opened; it draws into kcBody.
      var kcBody = null, kcScript = null;
      if (host.getAttribute('data-kids')) {
        var kcBox = part(el('section', 'panel'), 'kids');
        kcBox.appendChild(el('h2', null, 'Kids’ Playground'));
        kcBody = el('div', 'g-kc'); kcBox.appendChild(kcBody);
        put(kcBox, 'account', 'kids');
      }
      var loadKids = function () {
        var show = function () { if (window.pasKids) window.pasKids.summary(kcBody, { data: host.getAttribute('data-kids-data'), api: API }); };
        if (window.pasKids) { show(); return; }
        if (kcScript) return;
        kcBody.textContent = ''; kcBody.appendChild(el('p', 'hint', 'Opening Kids’ Playground…'));
        kcScript = document.createElement('script'); kcScript.src = host.getAttribute('data-kids');
        kcScript.onload = show;
        kcScript.onerror = function () { kcScript = null; kcBody.textContent = ''; kcBody.appendChild(el('p', 'g-status bad', 'Couldn’t open Kids’ Playground just now. Try again in a moment.')); };
        document.head.appendChild(kcScript);
      };
      // the emails, on the Account tab: the Sunday email (its tick box goes in further down, once the school is known),
      // notifications on this device, and listings stopped from an email
      var mail = part(el('section', 'panel'), 'emails');
      mail.appendChild(el('h2', null, 'Emails and notifications'));
      var mailIntro = el('p', null, 'Sign-up dates come by email for whatever you follow: the morning after one is posted, then the day before and that morning. Every email has a link to stop that one listing. ');
      var mailFol = el('a', null, 'See what you follow'); mailFol.href = page('profile/') + '#following'; mailIntro.appendChild(mailFol);
      mailIntro.appendChild(document.createTextNode(' on your profile. The Sunday email and notifications on your phone are extra, and both are off until you turn them on.'));
      mail.appendChild(mailIntro);
      put(mail, 'account', 'you');
      // what's new on the site, for someone who has been before
      var NEWS = ainfo.news || [];
      if (NEWS.length) {
        var seenNews = get('pas-news') || '';
        var newsBox = part(el('section', 'panel g-news'), 'new');
        newsBox.appendChild(el('h2', null, 'What’s new'));
        var nul = el('ul', 'g-list');
        NEWS.slice(0, 5).forEach(function (n, ni) {
          var li = el('li', n.date > seenNews ? 'fresh' : '');
          if (ni > 1 && !tabsAll()) li.hidden = true;   // the two newest show; the rest are one tap away
          var when = ''; try { when = new Date(n.date + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }); } catch (e) { when = n.date; }
          var top = el('p', 'news-top'); top.appendChild(el('b', null, n.title)); top.appendChild(el('span', 'hint', ' ' + when)); li.appendChild(top);
          var body = el('p', null, n.text + ' ');
          if (n.href) { var na = el('a', null, n.link || 'Have a look'); na.href = page(n.href.split('#')[0]) + (n.href.indexOf('#') > -1 ? '#' + n.href.split('#')[1] : ''); body.appendChild(na); }
          li.appendChild(body); nul.appendChild(li);
        });
        newsBox.appendChild(nul);
        var older = Math.min(NEWS.length, 5) - 2;
        if (older > 0 && !tabsAll()) {
          var moreNews = btn('btn', older === 1 ? 'Show 1 older' : 'Show ' + older + ' older'), mnRow = el('div', 'actions'); mnRow.appendChild(moreNews); newsBox.appendChild(mnRow);
          moreNews.addEventListener('click', function () { Array.prototype.forEach.call(nul.children, function (li) { li.hidden = false; }); mnRow.hidden = true; var f = nul.children[2] && nul.children[2].querySelector('a'); if (f) f.focus(); });
        }
        if (view === 'profile') {
          set('pas-news', NEWS[0].date);   // seen: the dot on "Parent Portal" goes
          var dot = document.querySelector('.nav-cta .news-dot'); if (dot) dot.hidden = true;
        }
      }
      // The Favorites tab: what they saved (kept here, nothing emailed), then each kid's favorites from Kids' Playground.
      // What they follow is on the profile, where it can be stopped; listings stopped from an email are with the emails.
      var MK = window.pasMarks;
      if (MK) {
        var fol = part(el('section', 'panel g-marks'), 'favorites');
        fol.appendChild(el('h2', null, 'Favorites'));
        fol.appendChild(el('p', 'hint', 'Saved so you can find them again. A favorite sends no email. Tap “Save to favorites” on a program’s or camp’s page to add one.'));
        var favBox = el('div'); fol.appendChild(favBox);
        var marksNote = el('p', 'g-status'); marksNote.setAttribute('aria-live', 'polite'); fol.appendChild(marksNote);
        var mutedBox = part(el('div', 'g-muted'), 'muted'); mail.appendChild(mutedBox);
        var kindWord = { p: 'Program', c: 'Summer camp', s: 'School', w: 'Sunday email' };
        var drawMarks = function () {
          var named = MK.state.named || { follows: [], favs: [], muted: [] };
          var fill = function (box, items, empty, removeLabel, remove, addToWeek) {
            box.textContent = '';
            if (!items.length) { box.appendChild(el('p', 'hint', empty)); return; }
            var ul = el('ul', 'g-list');
            items.forEach(function (x) {
              var li = el('li'), a = el('a', null, x.n); a.href = markHref(x.k);
              var b0 = el('b'); b0.appendChild(a); li.appendChild(b0);
              var KW = { after: 'after-school sign-ups', weekend: 'weekend classes', off: 'day camps', summer: 'summer camp' };
              li.appendChild(el('span', 'hint', (kindWord[x.k.charAt(0)] || '') + (x.kinds && x.kinds.length ? ' · ' + x.kinds.map(function (k) { return KW[k] || k; }).join(', ') + ' only' : '')));
              if (addToWeek && x.k.charAt(0) === 'p') { var aw = el('a', 'g-add', 'Add to your week'); aw.href = page('board/') + '?add=' + encodeURIComponent(x.k.slice(2)); li.appendChild(aw); }
              var rm = btn('clear', removeLabel);
              rm.addEventListener('click', function () { rm.disabled = true; remove(x).then(function (r) { if (r && r.ok === false) { marksNote.textContent = r.message; rm.disabled = false; return; } marksNote.textContent = ''; drawMarks(); }); });
              li.appendChild(rm); ul.appendChild(li);
            });
            box.appendChild(ul);
          };
          // listings stopped from an email: nothing about them is sent, even by way of a school that is followed
          mutedBox.textContent = '';
          if ((named.muted || []).length) {
            mutedBox.appendChild(el('h3', null, 'Stopped from an email'));
            mutedBox.appendChild(el('p', 'hint', 'You asked not to hear about these, so their dates are left out even when they serve a school you follow.'));
            var mb = el('div'); mutedBox.appendChild(mb);
            fill(mb, named.muted, '', 'Allow emails again', function (x) { return MK.unmute(x.k); });
          }
          if (typeof paintNewAt === 'function') paintNewAt();   // the schools followed decide which ticks there are (step P9d)
          fill(favBox, named.favs, 'No favorites yet. Tap “Save to favorites” on a program’s or camp’s page.', 'Remove', function (x) { return MK.fav(x.k, false); }, true);
        };
        MK.load().then(function () { drawMarks(); paintWeek(); paintCard(); });
        put(fol, 'account', 'favorites');
      }
      // each kid's favorites from Kids' Playground: the showdowns' ranking, best first (the planners offer them first)
      var kidFavs = part(el('section', 'panel g-kidfavs'), 'kid-favs');
      kidFavs.appendChild(el('h2', null, 'Your kids’ favorites'));
      kidFavs.appendChild(el('p', 'hint', 'From the showdowns in Kids’ Playground, best first. The planners offer these first when you plan.'));
      var kidFavBox = el('div'); kidFavs.appendChild(kidFavBox);
      var paintKidFavs = function () {
        kidFavBox.textContent = '';
        var list = ((lastP || {}).favorites || []).filter(function (x) { return x && x.fav && x.fav.length; });
        if (!list.length) { kidFavBox.appendChild(el('p', 'hint', lastP ? 'None yet. In Kids’ Playground, a showdown has your kid pick between the classes and camps they’ve been to, and the winner comes first.' : '')); return; }
        list.forEach(function (x) {
          var named = x.fav.map(function (k) { var id = k.slice(2), n = k.charAt(0) === 'c' ? (ainfo.camps || {})[id] : (ainfo.programs || {})[id]; return n ? { k: k, n: typeof n === 'string' ? n : n.name } : null; }).filter(Boolean);
          if (!named.length) return;
          kidFavBox.appendChild(el('h3', null, possessive(x.name)));
          var ol = el('ol', 'g-list g-favrank');
          named.forEach(function (f) { var li = el('li'), a = el('a', null, f.n); a.href = markHref(f.k); li.appendChild(a); ol.appendChild(li); });
          kidFavBox.appendChild(ol);
        });
      };
      if (host.getAttribute('data-kids')) put(kidFavs, 'account', 'favorites');
      // the plans kept in the account get a panel of their own
      // ----- the Plans & sharing tab: every way to share, together, then the plans kept in the account -----
      var shareSec = part(el('section', 'panel g-sharing'), 'sharing');
      shareSec.appendChild(el('h2', null, 'Sharing'));
      var shareWay = function (h, line) { var d = el('div', 'g-way'); d.appendChild(el('h3', null, h)); d.appendChild(el('p', 'g-way-line', line)); shareSec.appendChild(d); return d; };
      var wayCop = shareWay('Share with a co-parent', 'Everything is shared: the weeks, the days off, the summer, the kids list and the calendar. Either of you can change them, and a change shows for both of you right away.');
      var wayOne = shareWay('Share a week by email', 'Just one kid’s week, with one person, like a grandparent or a sitter. They can see it, and it keeps up with your changes, but they can’t change it.');
      var wayGroup = shareWay('Share with a group', 'A few families you know, like a carpool or close friends. Everyone in the group sees the weeks in it, and each family can change only its own.');
      var wayJoin = shareWay('Have an invite?', 'Type the code from the invitation email. It only works for the address it was sent to, which should be the one you’re signed in with.');
      var oneBox = el('div', 'g-way-body'); wayOne.appendChild(oneBox);
      var groupBox = el('div', 'g-way-body'); wayGroup.appendChild(groupBox);
      put(shareSec, 'account', 'plans');
      var prof = part(el('section', 'panel'), 'plans');
      prof.appendChild(el('h2', null, 'Plans you’ve kept'));
      prof.appendChild(el('p', null, 'A week, a summer and a days-off plan can live in your profile, so they’re there when you sign in on another phone or computer.'));
      // A co-parent: one other account that shares everything here, both ways. Drawn from me.coparent, which every
      // co-parent action sends back.
      var cop = el('div', 'g-coparent g-way-body'); wayCop.appendChild(cop);
      var paintCoparent = function (c) {
        cop.textContent = '';
        var said = el('span', 'hint'); said.setAttribute('aria-live', 'polite');
        var after = function (d) { if (!d.ok) { said.textContent = d.message; return false; } me.coparent = d.coparent || null; paintCoparent(me.coparent); loadProfile(); return true; };
        var pair = function (w) { return w.name ? w.name + ' (' + w.email + ')' : w.email; };
        if (!c) {
          cop.appendChild(el('p', 'hint', 'Name one other adult, by email. If you both have plans already, they choose whose to share when they accept. Either of you can end it.'));
          var f = el('form', 'g-row');
          var lab = el('label', null, 'Their email'); lab.htmlFor = 'cop-email';
          var inp = el('input'); inp.id = 'cop-email'; inp.type = 'email'; inp.maxLength = 150; inp.autocomplete = 'off'; inp.setAttribute('autocapitalize', 'off'); inp.placeholder = 'name@example.com';
          var go = el('button', 'btn primary', 'Invite'); go.type = 'submit';
          f.appendChild(lab); f.appendChild(inp); f.appendChild(go);
          f.addEventListener('submit', function (e) {
            e.preventDefault();
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(inp.value.trim())) { said.textContent = 'That email address doesn’t look right.'; return; }
            go.disabled = true; said.textContent = 'Sending…';
            call('coparent_invite', { email: inp.value.trim().toLowerCase() }).then(function (d) { go.disabled = false; if (d.ok) saidCop = d.sent ? 'Invitation sent. They sign in with that address and accept under Plans & sharing.' : 'Invitation saved, but the email couldn’t go out just now. Use “Send again” in a bit.'; after(d); });
          });
          cop.appendChild(f);
        } else if (c.role === 'invited') {
          cop.appendChild(el('p', 'g-cop-head', pair(c.from) + ' invited you to share everything.'));
          var m = c.mine || {}, t = c.theirs || {};
          var has = function (x) { return !!(x.weeks || x.kids || x.summer || x.daysoff); };
          var whatIn = function (x) {
            var bits = [];
            if (x.weeks) bits.push(x.weeks + (x.weeks === 1 ? ' week' : ' weeks'));
            if (x.kids) bits.push(x.kids + (x.kids === 1 ? ' kid' : ' kids'));
            if (x.summer) bits.push('a summer plan');
            if (x.daysoff) bits.push('a days-off plan');
            return bits.length ? bits.join(', ') : 'Nothing yet';
          };
          var both = has(m) && has(t), keep = both ? '' : has(m) ? 'mine' : 'theirs';
          var them = (c.from.name || c.from.email).split(' ')[0];
          var yes = btn('btn primary', 'Accept');
          if (both) {
            // You both have plans: whose do the two of you share? The other set isn't lost.
            cop.appendChild(el('p', null, 'You both have plans already. Whose should the two of you share?'));
            var picks = el('div', 'g-pick'); picks.setAttribute('role', 'radiogroup'); picks.setAttribute('aria-label', 'Whose plans to share');
            [['theirs', 'Use ' + possessive(them), whatIn(t)], ['mine', 'Use mine', whatIn(m)]].forEach(function (o) {
              var lab = el('label', 'g-pick-one'), r = el('input'); r.type = 'radio'; r.name = 'cop-keep'; r.value = o[0];
              r.addEventListener('change', function () { keep = o[0]; yes.disabled = false; });
              var tx = el('span'); tx.appendChild(el('b', null, o[1])); tx.appendChild(el('span', 'hint', o[2]));
              lab.appendChild(r); lab.appendChild(tx); picks.appendChild(lab);
            });
            cop.appendChild(picks);
            cop.appendChild(el('p', 'hint', 'The other plans aren’t deleted: they stay with that account, and come back to it if you ever stop sharing. Your kids lists and Kids’ Playground are put together either way, and a summer or days-off plan only one of you has comes along.'));
            yes.disabled = true;
          } else cop.appendChild(el('p', 'hint', has(m) ? 'Your plans (' + whatIn(m) + ') become the ones you share, and ' + them + ' sees and changes them too.' : 'You’ll share ' + possessive(them) + ' plans: the weeks, days off, summer, kids list and calendar, both ways.'));
          var acts = el('p', 'g-acts-row');
          yes.addEventListener('click', function () { if (!keep) return; yes.disabled = true; call('coparent_accept', { keep: keep }).then(function (d) { yes.disabled = false; if (d.ok) saidCop = 'You now share everything with ' + pair(c.from) + (d.kept === 'mine' ? ', using your plans.' : '.'); after(d); }); });
          var no = btn('clear', 'Decline'); no.addEventListener('click', function () { call('coparent_cancel', {}).then(after); });
          acts.appendChild(yes); acts.appendChild(no); cop.appendChild(acts);
        } else if (c.role === 'owner' && c.invited) {
          cop.appendChild(el('p', 'g-cop-head', 'Invitation sent to ' + c.invited + '.'));
          cop.appendChild(el('p', 'hint', 'They accept by signing in with that address and looking under Plans & sharing. If you both have plans, they choose whose to share. Until then nothing is shared.'));
          var acts2 = el('p', 'g-acts-row');
          var again = btn('clear', 'Send again'); again.addEventListener('click', function () { again.disabled = true; call('coparent_resend', {}).then(function (d) { again.textContent = d.ok && d.sent ? 'Sent' : 'Not sent just now'; }); });
          var cancel = btn('clear', 'Cancel the invitation'); cancel.addEventListener('click', function () { call('coparent_cancel', {}).then(after); });
          acts2.appendChild(again); acts2.appendChild(cancel); cop.appendChild(acts2);
        } else {
          var owner = c.role === 'owner';
          cop.appendChild(el('p', 'g-cop-head', 'You share everything with ' + pair(c.with) + '.'));
          cop.appendChild(el('p', 'hint', (owner ? 'The plans live with your account; they see and change them like their own.' : 'The plans live with their account; you see and change them here like your own.') + ' Either of you can end it' + (owner ? '.' : ': the plans stay with theirs, and yours go back to what you had before.')));
          var end = btn('clear', 'Stop sharing everything');
          twoTap(end, owner ? 'Tap again: they lose access to these plans' : 'Tap again: you go back to your own plans', function () { call('coparent_end', {}).then(after); });
          var acts3 = el('p', 'g-acts-row'); acts3.appendChild(end); cop.appendChild(acts3);
        }
        if (saidCop) { said.textContent = saidCop; saidCop = ''; }
        cop.appendChild(said);
      };
      var saidCop = '';
      paintCoparent(me.coparent || null);
      var schoolRow = el('form', 'g-row');
      var sl = el('label', null, 'Your school'); sl.htmlFor = 'prof-school';
      var ss = el('select'); ss.id = 'prof-school';
      var o0 = el('option', null, 'No school kept'); o0.value = ''; ss.appendChild(o0);
      (ainfo.schools || []).forEach(function (sc) { var o = el('option', null, sc.name); o.value = sc.id; ss.appendChild(o); });
      var sn = el('span', 'hint'); sn.setAttribute('aria-live', 'polite');
      schoolRow.appendChild(sl); schoolRow.appendChild(ss); schoolRow.appendChild(sn);
      sch.appendChild(schoolRow);
      var schoolName = function (id) { var f = (ainfo.schools || []).filter(function (x) { return x.id === id; })[0]; return f ? f.name : ''; };
      // "This week at your school": a Sunday email about the week ahead, off until it is ticked here
      var wkRow = el('label', 'g-check g-week'), wk = el('input'), wkText = el('span'), wkNote = el('p', 'hint');
      wk.type = 'checkbox'; wk.id = 'prof-week'; wkNote.setAttribute('aria-live', 'polite');
      wkRow.appendChild(wk); wkRow.appendChild(wkText);
      var weekKey = function () { return me.school ? 'w:' + me.school : ''; };
      var weekOn = function () { return !!MK && !!weekKey() && MK.state.follows.indexOf(weekKey()) > -1; };
      var paintWeek = function () {
        var name = schoolName(me.school || '');
        wkRow.hidden = !MK;
        wk.disabled = !name; wk.checked = weekOn();
        wkText.textContent = name ? 'Email me “This week at ' + name + '” on Sunday mornings: days off, the school’s own dates and sign-ups for the week ahead. It only comes in weeks with something out of the ordinary.' : 'Email me “This week at your school” on Sunday mornings. Add your school on your profile to turn this on.';
      };
      wk.addEventListener('change', function () {
        var k = weekKey(), want = wk.checked; if (!k || !MK) return;
        wk.disabled = true; wkNote.textContent = 'Saving…';
        MK.follow(k, want).then(function (r) {
          wk.disabled = false;
          wkNote.textContent = r && r.ok === false ? r.message : want ? 'On. The first one comes the next Sunday with something to say. Every one has a link to turn it off.' : 'Off.';
          paintWeek(); if (typeof drawMarks === 'function') drawMarks();
        });
      });
      var devNote = el('p', 'hint'); sch.appendChild(devNote);
      mail.appendChild(wkRow); mail.appendChild(wkNote);
      // "New at your school" (step P9d): part of the emails about a school, on the first Sunday of a month when something
      // is new there. A tick for each school this account hears about turns it off by itself, or back on.
      var naBox = el('div', 'g-newat'), naList = el('div'), naNote = el('p', 'hint'); naBox.id = 'new-at'; naBox.hidden = true; naNote.setAttribute('aria-live', 'polite');
      naBox.appendChild(el('h3', null, 'New at your school'));
      naBox.appendChild(el('p', 'hint', 'Once a month, in the first Sunday’s email: programs new to the site, programs whose own people have claimed their listing, and new reviews. It only comes when something is new.'));
      naBox.appendChild(naList); naBox.appendChild(naNote);
      mail.appendChild(naBox);
      var paintNewAt = function () {
        if (!ainfo.newAt || !MK) return;
        var ids = []; MK.state.follows.forEach(function (k) { var id = k.slice(2); if (/^[sw]:/.test(k) && ids.indexOf(id) < 0 && schoolName(id)) ids.push(id); });
        naBox.hidden = !ids.length; naList.textContent = '';
        ids.forEach(function (id) {
          var lab = el('label', 'g-check'), cb = el('input'); cb.type = 'checkbox'; cb.checked = (MK.state.newOff || []).indexOf(id) < 0; cb.setAttribute('data-new-at', id);
          lab.appendChild(cb); lab.appendChild(el('span', null, 'Tell me what’s new at ' + schoolName(id)));
          cb.addEventListener('change', function () {
            var want = cb.checked; cb.disabled = true; naNote.textContent = 'Saving…';
            MK.follow('n:' + id, want).then(function (r) { if (r && r.ok === false) { cb.disabled = false; cb.checked = !want; naNote.textContent = r.message; return; } naNote.textContent = want ? 'On.' : 'Off. The school’s dates still come.'; paintNewAt(); });
          });
          naList.appendChild(lab);
        });
      };
      // School closings (step P8): an email (or a notification, for an account that takes its dates that way) when a
      // school it keeps or follows closes, opens late or dismisses early. Off until ticked, one school at a time, and
      // only schools that go by the District's calendar: a charter announces its own.
      var clBox = el('div', 'g-closures'); clBox.id = 'closings'; clBox.hidden = true;
      var clList = el('div'), clNote = el('p', 'hint'); clNote.setAttribute('aria-live', 'polite');
      clBox.appendChild(el('h3', null, 'School closings'));
      clBox.appendChild(el('p', 'hint', 'When the District closes your school, opens it late or dismisses early: one email the moment it announces, with which programs say they’re open. Charter schools announce their own closings, so they aren’t here.'));
      clBox.appendChild(clList); clBox.appendChild(clNote);
      mail.appendChild(clBox);
      var clMine = [];
      var paintClosures = function (list) {
        if (!ainfo.closures) return;
        if (list) clMine = list.slice();
        var ids = [], add = function (id) { if (id && ids.indexOf(id) < 0) ids.push(id); };
        add(me.school);
        if (MK && MK.state && MK.state.follows) MK.state.follows.forEach(function (k) { if (k.indexOf('s:') === 0) add(k.slice(2)); });
        clMine.forEach(add);
        var ok = (ainfo.schools || []).filter(function (x) { return x.d && ids.indexOf(x.id) > -1; });
        clList.textContent = ''; clBox.hidden = false;
        if (!ok.length) { clList.appendChild(el('p', null, 'Keep or follow a school that goes by the District’s calendar to turn this on.')); return; }
        ok.forEach(function (x) {
          var lab = el('label', 'g-check'), cb = el('input'); cb.type = 'checkbox'; cb.checked = clMine.indexOf(x.id) > -1; cb.setAttribute('data-cl-school', x.id);
          lab.appendChild(cb); lab.appendChild(el('span', null, 'Tell me when ' + x.name + ' closes, opens late or dismisses early'));
          cb.addEventListener('change', function () {
            cb.disabled = true; clNote.textContent = 'Saving…';
            call('closure_optin', { school: x.id, on: cb.checked }).then(function (r) {
              cb.disabled = false;
              if (!r.ok) { cb.checked = !cb.checked; clNote.textContent = r.message || 'That didn’t save. Try again.'; return; }
              clMine = r.closures || clMine; clNote.textContent = cb.checked ? 'On. You’ll hear the moment the District announces one.' : 'Off.';
            });
          });
          clList.appendChild(lab);
        });
      };
      // ----- notifications on this phone or computer: the same dates as the emails, with no app to install -----
      var pushBox = el('div', 'g-push'); pushBox.id = 'push';
      pushBox.appendChild(el('h3', null, 'Notifications on this device'));
      pushBox.appendChild(el('p', 'hint', 'The same sign-up dates as the emails, as a notification on this phone or computer: the morning after a date is posted, the day before, and that morning. There’s no app to install, and it’s free.'));
      var pushBody = el('div', 'g-push-body'), pushNote = el('p', 'hint'); pushNote.setAttribute('aria-live', 'polite');
      pushBox.appendChild(pushBody); pushBox.appendChild(pushNote);
      mail.appendChild(pushBox);
      if (mutedBox) mail.appendChild(mutedBox);   // listings stopped from an email, last
      var swUrl = page('sw.js');
      var canPush = !!API && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
      var isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
      var toBytes = function (b64u) { var t = String(b64u).replace(/-/g, '+').replace(/_/g, '/'); while (t.length % 4) t += '='; var raw = window.atob(t), out = new Uint8Array(raw.length); for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i); return out; };
      var thisSub = function () { return navigator.serviceWorker.getRegistration(swUrl).then(function (reg) { return reg ? reg.pushManager.getSubscription() : null; }); };
      var pushSay = function (t) { pushNote.textContent = t || ''; };
      var took = function (r) { if (r && r.push) me.push = r.push; };
      var drawPush = function () {
        pushBody.textContent = '';
        var P = me.push || { devices: 0, only: false };
        var row = function () { var d = el('div', 'actions'); pushBody.appendChild(d); return d; };
        // "instead of the emails", once any device has them
        var modeRow = function () {
          if (!P.devices) return;
          var lab = el('label', 'g-check g-push-only'), box = el('input'); box.type = 'checkbox'; box.id = 'push-only'; box.checked = !!P.only;
          lab.appendChild(box); lab.appendChild(el('span', null, 'Send me notifications instead of the date emails.'));
          pushBody.appendChild(lab);
          pushBody.appendChild(el('p', 'hint', 'With this ticked, sign-up dates and days off come as notifications only. If notifications stop reaching your devices, the emails start again by themselves.'));
          box.addEventListener('change', function () {
            box.disabled = true; pushSay('Saving…');
            call('push_mode', { only: box.checked }).then(function (r) { box.disabled = false; if (!r.ok) { box.checked = !box.checked; pushSay(r.message); return; } took(r); pushSay(r.push.only ? 'Done. Date emails stop from tomorrow morning; notifications carry them.' : 'Done. You’ll get the emails as well.'); });
          });
        };
        var others = function (here) {
          var n = P.devices - (here ? 1 : 0);
          if (n < 1) return;
          var p = el('p', 'hint', (here ? 'Also on ' : 'On ') + n + (here ? ' other' : '') + (n === 1 ? ' device' : ' devices') + ' signed in to this account. ');
          var all = btn('clear', 'Turn them off everywhere');
          twoTap(all, 'Tap again to turn them all off', function () {
            (canPush ? thisSub().then(function (sub) { return sub ? sub.unsubscribe() : null; }).then(null, function () { return null; }) : Promise.resolve()).then(function () { return call('push_off', { all: true }); }).then(function (r) { took(r); pushSay(r.ok ? 'Notifications are off on every device.' : r.message); drawPush(); });
          });
          p.appendChild(all); pushBody.appendChild(p);
        };
        if (!canPush) {
          if (isIos && !standalone) {
            pushBody.appendChild(el('p', null, 'On an iPhone or iPad, notifications work once Philly After School is on your Home Screen:'));
            var ol = el('ol', 'g-push-steps');
            ['In Safari, tap the Share button (the square with an arrow).', 'Choose “Add to Home Screen”, then “Add”.', 'Open Philly After School from your Home Screen and log in there.', 'Come back to Account, and turn notifications on here.'].forEach(function (t) { ol.appendChild(el('li', null, t)); });
            pushBody.appendChild(ol);
          } else pushBody.appendChild(el('p', 'hint', API ? 'This browser can’t show notifications from a website. The emails still work, or try this page in Chrome, Edge, Firefox or Safari.' : 'Notifications don’t work in this preview copy of the site.'));
          others(false); modeRow(); return;
        }
        if (window.Notification.permission === 'denied') {
          pushBody.appendChild(el('p', 'g-status bad', 'Notifications from this site are blocked in this browser’s settings. Allow them there, then come back to this page.'));
          others(false); modeRow(); return;
        }
        thisSub().then(null, function () { return null; }).then(function (sub) {
          pushBody.textContent = '';
          var acts = row();
          if (sub) {
            pushBody.insertBefore(el('p', 'g-status good g-push-on', 'On for this device.'), acts);
            var test = btn('btn', 'Send me a test'), off = btn('btn', 'Turn off on this device');
            test.addEventListener('click', function () { test.disabled = true; pushSay('Sending…'); call('push_test', {}).then(function (r) { test.disabled = false; took(r); pushSay(r.ok ? 'Sent. It should arrive in a few seconds.' : r.message); }); });
            off.addEventListener('click', function () {
              off.disabled = true; var ep = sub.endpoint;
              sub.unsubscribe().then(null, function () { return false; }).then(function () { return call('push_off', { endpoint: ep }); }).then(function (r) { took(r); pushSay(r.ok ? 'Off for this device.' : r.message); drawPush(); });
            });
            acts.appendChild(test); acts.appendChild(off);
            // this device has them but the account doesn't know (a new sign-in on the same browser): tell it
            if (!P.devices) { var j0 = sub.toJSON(); call('push_on', { endpoint: sub.endpoint, p256dh: j0.keys.p256dh, auth: j0.keys.auth }).then(function (r) { if (r.ok) { took(r); drawPush(); } }); }
          } else {
            var on = btn('btn primary', 'Turn on notifications on this device');
            on.addEventListener('click', function () {
              on.disabled = true; pushSay('Your browser will ask if that’s OK.');
              var fail = function (why) { on.disabled = false; pushSay(why || 'That didn’t work on this device. The emails still do.'); };
              var answered = false;
              var asked = function (perm) {
                if (answered) return; answered = true;   // some browsers both call back and return a promise
                if (perm !== 'granted') { fail(perm === 'denied' ? 'Notifications are blocked for this site. You can allow them in your browser’s settings.' : 'No problem. Nothing was turned on.'); if (perm === 'denied') drawPush(); return; }
                pushSay('Turning them on…');
                call('push_key').then(function (k) {
                  if (!k.ok) { fail(k.message); return; }
                  var key = toBytes(k.key);
                  var subscribe = function (reg) { return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }); };
                  return navigator.serviceWorker.register(swUrl).then(function () { return navigator.serviceWorker.ready; }).then(function (reg) {
                    // an address made for another site's key (an old copy of this one): let it go and ask again
                    return subscribe(reg).then(null, function () { return reg.pushManager.getSubscription().then(function (old) { return old ? old.unsubscribe() : null; }).then(function () { return subscribe(reg); }); });
                  }).then(function (sub2) {
                    var j = sub2.toJSON();
                    return call('push_on', { endpoint: sub2.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }).then(function (r) {
                      if (!r.ok) { sub2.unsubscribe().then(null, function () { return null; }); fail(r.message); return; }
                      took(r); pushSay('On. Tap “Send me a test” to see one arrive.'); drawPush();
                    });
                  });
                }).then(null, function () { fail(); });
              };
              try { var p0 = window.Notification.requestPermission(asked); if (p0 && p0.then) p0.then(asked, function () { fail(); }); } catch (e) { fail(); }
            });
            acts.appendChild(on);
          }
          others(!!sub); modeRow();
        });
      };
      drawPush();
      var paintSchool = function (kept) {
        ss.value = kept || '';
        devNote.textContent = '';
        var dev = deviceSchool();
        if (!kept && dev && schoolName(dev.id)) {
          devNote.appendChild(document.createTextNode('This device has ' + dev.name + ' saved as your school. '));
          var keep = btn('clear', 'Keep it in my profile');
          keep.addEventListener('click', function () { ss.value = dev.id; saveSchool(); });
          devNote.appendChild(keep);
        } else if (kept) devNote.textContent = 'The home page, lists and your roster start from this school on any device you sign in on. Saving a different school on a school’s page changes it here too.';
      };
      var saveSchool = function () {
        sn.textContent = 'Saving…';
        var hadWeek = weekOn(), oldKey = weekKey();
        call('school_save', { school: ss.value }).then(function (r) {
          sn.textContent = r.ok ? (r.school ? 'Kept.' : 'Taken out of your profile. This device still remembers it until you change it on the school’s page.') : r.message;
          if (r.ok) {
            me.school = r.school; noteRole(me); adoptSchool(r.school, schoolName(r.school)); paintSchool(r.school);
            // the Sunday email follows the school: off for the old one, on for the new
            if (hadWeek && oldKey !== weekKey()) MK.follow(oldKey, false).then(function () { return weekKey() ? MK.follow(weekKey(), true) : null; }).then(function () { paintWeek(); if (typeof drawMarks === 'function') drawMarks(); wkNote.textContent = weekKey() ? 'The Sunday email moved to ' + schoolName(me.school) + '.' : 'The Sunday email is off, because no school is kept.'; });
            else paintWeek();
            if (view === 'profile') { paintCard(); ss.focus(); }   // the row shows the new school; the list stays open
          }
        });
      };
      ss.addEventListener('change', saveSchool);
      schoolRow.addEventListener('submit', function (e) { e.preventDefault(); });
      var gradeRow = el('div', 'g-grades');
      var gl0 = el('span', 'g-label', 'Grades the lists start on'); gl0.id = 'prof-grades-label'; gradeRow.appendChild(gl0);
      var gradeRail = el('div', 'g-grade-rail'); gradeRail.setAttribute('role', 'group'); gradeRail.setAttribute('aria-labelledby', 'prof-grades-label');
      var gradeNote = el('span', 'hint'); gradeNote.setAttribute('aria-live', 'polite');
      var keptGrades = [], gradeBtns = [];
      (ainfo.grades || []).forEach(function (g) {
        var b = btn('gbtn', ''); b.appendChild(el('span', 'g', g)); b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', g === 'PK' ? 'Pre-K' : g === 'K' ? 'Kindergarten' : 'Grade ' + g);
        b.addEventListener('click', function () {
          var want = keptGrades.indexOf(g) > -1 ? keptGrades.filter(function (x) { return x !== g; }) : keptGrades.concat([g]);
          gradeNote.textContent = 'Saving…';
          call('grades_save', { grades: want }).then(function (r) {
            if (!r.ok) { gradeNote.textContent = r.message; return; }
            adoptGrades(r.grades); paintGrades(r.grades); if (lastP) lastP.grades = r.grades;   // the profile's row says so once Done is tapped
            gradeNote.textContent = r.grades.length ? 'Kept. Lists of programs now start on “My kid' + (r.grades.length === 1 ? '' : 's') + '”: programs that take ' + r.grades.map(gradeWord).join(' or ') + '.' : 'No grades kept.';
          });
        });
        gradeBtns.push([g, b]); gradeRail.appendChild(b);
      });
      var paintGrades = function (list) { keptGrades = list || []; gradeBtns.forEach(function (x) { x[1].setAttribute('aria-pressed', String(keptGrades.indexOf(x[0]) > -1)); }); };
      gradeRow.appendChild(gradeRail); gradeRow.appendChild(gradeNote);
      gradeRow.appendChild(el('span', 'hint', 'Filled in from your kids. Rather not add names? Tap each grade you have a child in instead.'));
      if ((ainfo.grades || []).length) sch.appendChild(gradeRow);
      // their ages, the same way: weekend classes, day camps and summer camps go by age
      var ageRow = el('div', 'g-grades g-ages');
      var al0 = el('span', 'g-label', 'Ages the camp lists start on'); al0.id = 'prof-ages-label'; ageRow.appendChild(al0);
      var ageRail = el('div', 'g-grade-rail'); ageRail.setAttribute('role', 'group'); ageRail.setAttribute('aria-labelledby', 'prof-ages-label');
      var ageNote = el('span', 'hint'); ageNote.setAttribute('aria-live', 'polite');
      var keptAges = [], ageBtns = [];
      (ainfo.ages || []).forEach(function (a) {
        var b = btn('gbtn', ''); b.appendChild(el('span', 'g', a === '14' ? '14+' : a)); b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', a === '14' ? 'Age 14 and up' : 'Age ' + a);
        b.addEventListener('click', function () {
          var want = keptAges.indexOf(a) > -1 ? keptAges.filter(function (x) { return x !== a; }) : keptAges.concat([a]);
          ageNote.textContent = 'Saving…';
          call('ages_save', { ages: want }).then(function (r) {
            if (!r.ok) { ageNote.textContent = r.message; return; }
            adoptAges(r.ages); paintAges(r.ages); if (lastP) lastP.ages = r.ages;
            ageNote.textContent = r.ages.length ? 'Kept. Weekend classes, day camps and summer camps now start on “My kid' + (r.ages.length === 1 ? '' : 's') + '”: the ones that take ' + (r.ages.length === 1 ? 'age ' : 'ages ') + r.ages.map(ageWord).join(' or ') + '.' : 'No ages kept.';
          });
        });
        ageBtns.push([a, b]); ageRail.appendChild(b);
      });
      var paintAges = function (list) { keptAges = list || []; ageBtns.forEach(function (x) { x[1].setAttribute('aria-pressed', String(keptAges.indexOf(x[0]) > -1)); }); };
      ageRow.appendChild(ageRail); ageRow.appendChild(ageNote);
      ageRow.appendChild(el('span', 'hint', 'Filled in from your kids, and from ages you give on the summer planner. Or tap each age yourself.'));
      if ((ainfo.ages || []).length) sch.appendChild(ageRow);
      if ((ainfo.hoods || []).length) {
        var hoodRow = el('form', 'g-row');
        var hl = el('label', null, 'Your neighborhood'); hl.htmlFor = 'prof-hood';
        var hs = el('select'); hs.id = 'prof-hood';
        var h0 = el('option', null, 'None kept'); h0.value = ''; hs.appendChild(h0);
        ainfo.hoods.forEach(function (x) { var o = el('option', null, x.name); o.value = x.id; hs.appendChild(o); });
        hs.value = me.hood || '';
        var hn = el('span', 'hint'); hn.setAttribute('aria-live', 'polite');
        hs.addEventListener('change', function () { hn.textContent = 'Saving…'; call('hood_save', { hood: hs.value }).then(function (r) { hn.textContent = r.ok ? (r.hood ? 'Kept.' : 'Taken out of your profile.') : r.message; if (r.ok) { me.hood = r.hood; noteRole(me); adoptHood(r.hood); if (view === 'profile') { paintCard(); hs.focus(); } } }); });
        hoodRow.addEventListener('submit', function (e) { e.preventDefault(); });
        hoodRow.appendChild(hl); hoodRow.appendChild(hs); hoodRow.appendChild(hn);
        sch.appendChild(hoodRow);
      }
      var weeksHead = el('h3', null, 'Weeks'); prof.appendChild(weeksHead);
      var weeksBox = el('div'); prof.appendChild(weeksBox);
      var toBoard = el('p', 'hint', 'A week you make on '); var tb = el('a', null, 'Build your week'); tb.href = page('board/') + '?back=1'; toBoard.appendChild(tb); toBoard.appendChild(document.createTextNode(' is kept here once it has a first name and a program. Open it there to change it. To share one, see Sharing, above.'));
      prof.appendChild(toBoard);
      var shareSaid = '', groupSaid = '';   // what to say under the share forms, across repaints
      // The weeks kept in the account: what's on each and who it's shared with (shared and stopped from Sharing, above).
      var paintWeeks = function (weeks) {
        weeksBox.textContent = '';
        paintShareOne(weeks); paintShareGroup(weeks);
        if (!weeks.length) { weeksBox.appendChild(el('p', 'hint', 'No weeks here yet.')); return; }
        var ul = el('ul', 'g-list');
        weeks.forEach(function (w) {
          var li = el('li');
          li.appendChild(el('b', null, w.name + '’s week'));
          var n = weekCount({ days: w.now }) + weekCount({ days: w.next }), shares = w.shares || [], people = 0, inGroups = 0;
          shares.forEach(function (sh) { if (sh.solo) people += (sh.invites || []).length; else inGroups++; });
          var line = n + (n === 1 ? ' program' : ' programs') + ' · last changed ' + shortDate(w.updated);
          if (people) line += ' · shared with ' + (people === 1 ? 'one person' : people + ' people');
          if (inGroups) line += ' · in ' + (inGroups === 1 ? 'a group' : inGroups + ' groups');
          li.appendChild(el('span', 'hint', line));
          var rm = btn('clear', 'Remove from my profile');
          twoTap(rm, people || inGroups ? 'Tap again: it goes, and stops being shared' : 'Tap again to remove it', function () { call('week_delete', { week: w.id }).then(function () { unkeep(w.id); loadProfile(); }); });
          var acts = el('span', 'g-acts'); acts.appendChild(rm); li.appendChild(acts);
          ul.appendChild(li);
        });
        weeksBox.appendChild(ul);
      };
      var pickWeek = function (weeks, id) {   // which week: a list, or just its name when there's one
        if (weeks.length === 1) { var only = el('span', 'g-week-one', weeks[0].name + '’s week'); only.setAttribute('data-week', weeks[0].id); return { box: only, value: function () { return weeks[0].id; } }; }
        var fd = el('span', 'g-field'), lb = el('label', null, 'Which week'), sl = el('select'); lb.htmlFor = id; sl.id = id;
        weeks.forEach(function (w) { var o = el('option', null, w.name + '’s week'); o.value = w.id; sl.appendChild(o); });
        fd.appendChild(lb); fd.appendChild(sl);
        return { box: fd, value: function () { return +sl.value; } };
      };
      // Share a week by email: the form, then each person a week is shared with, and the weeks shared with you
      var paintShareOne = function (weeks) {
        oneBox.textContent = '';
        if (!weeks.length) {
          var none = el('p', 'hint', 'Keep a week in your account first: make one on '); var nb = el('a', null, 'Build your week'); nb.href = page('board/') + '?back=1';
          none.appendChild(nb); none.appendChild(document.createTextNode(', then keep it.')); oneBox.appendChild(none);
        } else {
          var f = el('form', 'g-row g-share-one'), wk = pickWeek(weeks, 'share-week');
          var lab = el('label', null, 'Their email'); lab.htmlFor = 'share-email';
          var inp = el('input'); inp.id = 'share-email'; inp.type = 'email'; inp.maxLength = 150; inp.placeholder = 'grandma@example.com'; inp.autocomplete = 'off'; inp.setAttribute('autocapitalize', 'off');
          var go = el('button', 'btn primary', 'Share'); go.type = 'submit';
          var said = el('span', 'hint'); said.setAttribute('aria-live', 'polite');
          f.appendChild(wk.box); f.appendChild(lab); f.appendChild(inp); f.appendChild(go);
          f.addEventListener('submit', function (e) {
            e.preventDefault();
            var to = inp.value.trim().toLowerCase(), w = weeks.filter(function (x) { return x.id === wk.value(); })[0];
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) { said.textContent = 'That email address doesn’t look right.'; return; }
            go.disabled = true; said.textContent = 'Sending…';
            call('share_one', { week: w.id, email: to }).then(function (d) {
              go.disabled = false;
              if (!d.ok) { said.textContent = d.message; return; }
              shareSaid = d.sent ? 'Invitation sent to ' + to + '. They sign in with that address and see ' + possessive(w.name) + ' week.' : to + ' is on the list, but the email couldn’t go out just now. Use “Send again” in a bit.';
              loadProfile();
            });
          });
          oneBox.appendChild(f); oneBox.appendChild(said);
        }
        if (shareSaid) { oneBox.appendChild(el('p', 'g-status good', shareSaid)); shareSaid = ''; }
        // who has what
        var ul = el('ul', 'g-list g-sub');
        weeks.forEach(function (w) {
          (w.shares || []).forEach(function (sh) {
            if (!sh.solo) return;
            (sh.invites || []).forEach(function (iv) {
              var r = el('li'); r.appendChild(el('span', null, iv.email));
              r.appendChild(el('span', 'hint', possessive(w.name) + ' week · ' + (iv.joined ? 'has opened it' : 'invited, hasn’t opened it yet')));
              var acts = el('span', 'g-acts');
              if (!iv.joined) { var again = btn('clear', 'Send again'); again.addEventListener('click', function () { again.disabled = true; call('share_one', { group: sh.id, email: iv.email }).then(function (d) { again.textContent = d.ok && d.sent ? 'Sent' : 'Not sent just now'; }); }); acts.appendChild(again); }
              var un = btn('clear', 'Stop sharing'); twoTap(un, 'Tap again: they stop seeing it', function () { call('invite_remove', { group: sh.id, email: iv.email }).then(function () { loadProfile(); }); });
              acts.appendChild(un); r.appendChild(acts); ul.appendChild(r);
            });
          });
        });
        if (ul.children.length) oneBox.appendChild(ul);
        // weeks other people shared with this account
        var withMe = (groups || []).filter(function (g) { return g.solo && g.role !== 'owner'; });
        if (withMe.length) {
          oneBox.appendChild(el('p', 'g-label', 'Shared with you'));
          var wl = el('ul', 'g-list g-sub');
          withMe.forEach(function (g) { var li = el('li'), a = el('a', null, g.name); a.href = page('groups/') + '?g=' + g.id; li.appendChild(a); if (g.status !== 'approved') li.appendChild(el('span', 'hint', 'Waiting')); wl.appendChild(li); });
          oneBox.appendChild(wl);
        }
      };
      // Share with a group: the groups, the weeks in them, adding a week to one, and starting one
      var paintShareGroup = function (weeks) {
        groupBox.textContent = '';
        var gs = (groups || []).filter(function (g) { return !g.solo; });
        wayGroup.hidden = !groupsOn && !gs.length;   // while groups are a pilot, only for people let in to it
        if (gs.length) {
          var ul = el('ul', 'g-list');
          gs.forEach(function (g) {
            var li = el('li'), a = el('a', null, g.name); a.href = page('groups/') + '?g=' + g.id; li.appendChild(a);
            var what = g.status !== 'approved' ? 'Waiting for the group’s creator' : g.role === 'owner' ? 'You made this group' : g.role === 'viewer' ? 'Viewing only' : 'Member';
            if (g.kids && g.kids.length) what += ' · ' + g.kids.map(function (k) { return k.name; }).join(', ');
            li.appendChild(el('span', 'hint', what));
            if (g.waiting) li.appendChild(el('span', 'pill pickup', g.waiting + ' waiting for you'));
            if (g.ask) li.appendChild(el('span', 'pill pickup', g.ask === 'shut' ? 'Closed until you answer a question' : 'Has a question for you'));   // step C10
            weeks.forEach(function (w) {   // this account's weeks in it, each with a way to take it out
              (w.shares || []).forEach(function (sh) {
                if (sh.solo || sh.id !== g.id) return;
                var r = el('div', 'g-in-group'); r.appendChild(el('span', 'hint', possessive(w.name) + ' week is in it. '));
                var out = btn('clear', 'Take it out'); twoTap(out, 'Tap again to take it out', function () { call('kid_delete', { kid: sh.kid }).then(function () { loadProfile(); }); });
                r.appendChild(out); li.appendChild(r);
              });
            });
            ul.appendChild(li);
          });
          groupBox.appendChild(ul);
          var open = gs.filter(function (g) { return g.status === 'approved' && g.ask !== 'shut'; });
          if (weeks.length && open.length) {
            var f = el('form', 'g-row'), wk = pickWeek(weeks, 'group-week');
            var glab = el('label', null, 'Add it to'); glab.htmlFor = 'group-pick';
            var sel = el('select'); sel.id = 'group-pick';
            open.forEach(function (g) { var o = el('option', null, g.name); o.value = g.id; sel.appendChild(o); });
            var add = el('button', 'btn', 'Add'); add.type = 'submit';
            var said = el('span', 'hint'); said.setAttribute('aria-live', 'polite');
            f.appendChild(wk.box); f.appendChild(glab); f.appendChild(sel); f.appendChild(add);
            f.addEventListener('submit', function (e) {
              e.preventDefault(); add.disabled = true; said.textContent = 'Adding…';
              call('kid_save', { group: sel.value, week: wk.value() }).then(function (d) {
                add.disabled = false;
                if (!d.ok) { said.textContent = d.message; return; }
                groupSaid = 'Added to ' + sel.options[sel.selectedIndex].textContent + '. It keeps up with the week.'; loadProfile();
              });
            });
            groupBox.appendChild(f); groupBox.appendChild(said);
            if (GW) {   // who will see it, before it goes in: the group that is picked (step C10)
              var seen = el('div', 'g-who-at'); seen.setAttribute('aria-live', 'polite'); groupBox.appendChild(seen);
              var look = function () {
                var id = sel.value;
                call('group_who', null, '&g=' + id).then(function (d) { if (sel.value !== id) return; seen.textContent = ''; if (d.ok && d.who && !d.shut) seen.appendChild(whoBox(d.who, 'div', 'h4')); });
              };
              sel.addEventListener('change', look); look();
            }
          }
        }
        if (groupSaid) { groupBox.appendChild(el('p', 'g-status good', groupSaid)); groupSaid = ''; }
        if (makeBox && groupsOn) groupBox.appendChild(makeBox);
      };
      // the summer schedule, when one is kept: who is on it and how many weeks each has
      prof.appendChild(el('h3', null, 'Summer'));
      var summerBox = el('div'); prof.appendChild(summerBox);
      var paintSummer = function (sm) {
        summerBox.textContent = '';
        var open = el('a', null, 'the summer schedule'); open.href = page('summer-schedule/') + '#plan';
        if (!sm) { var none = el('p', 'hint', 'No summer here yet. Plan one on '); none.appendChild(open); none.appendChild(document.createTextNode(' and it’s kept here.')); summerBox.appendChild(none); return; }
        var ul = el('ul', 'g-list'), li = el('li');
        li.appendChild(el('b', null, 'Summer ' + sm.y));
        li.appendChild(el('span', 'hint', summerLine(sm) + ' · last changed ' + shortDate(sm.updated)));
        var rm = btn('clear', 'Remove from my profile');
        twoTap(rm, 'Tap again to remove it', function () { call('summer_delete', {}).then(function () { unkeepSummer(); loadProfile(); }); });
        li.appendChild(rm); ul.appendChild(li); summerBox.appendChild(ul);
        var more = el('p', 'hint', 'To change it, or put it on this device, open '); more.appendChild(open); more.appendChild(document.createTextNode('.')); summerBox.appendChild(more);
      };
      // the days-off plan, when one is kept
      if (hasYearPage) { var yr = el('p', 'year-link'); var ya = el('a', 'btn', 'My kids’ calendar'); ya.href = page('calendar/'); yr.appendChild(ya); yr.appendChild(el('span', 'hint', ' Everything you’ve planned for the year, in one place.')); prof.appendChild(yr); }
      prof.appendChild(el('h3', null, 'Days off'));
      var offBox2 = el('div'); prof.appendChild(offBox2);
      var paintDaysOff = function (dp) {
        offBox2.textContent = '';
        var open = el('a', null, 'the days-off page'); open.href = page('days-off/') + '#plan';
        if (!dp) { var none = el('p', 'hint', 'No days-off plan here yet. Make one on '); none.appendChild(open); none.appendChild(document.createTextNode(' and it’s kept here.')); offBox2.appendChild(none); return; }
        var ul = el('ul', 'g-list'), li = el('li');
        li.appendChild(el('b', null, 'School year ' + dp.y + '–' + String(dp.y + 1).slice(2)));
        li.appendChild(el('span', 'hint', daysOffLine(dp) + ' · last changed ' + shortDate(dp.updated)));
        var rm = btn('clear', 'Remove from my profile');
        twoTap(rm, 'Tap again to remove it', function () { call('daysoff_delete', {}).then(function () { unkeepPlan('offProf'); loadProfile(); }); });
        li.appendChild(rm); ul.appendChild(li); offBox2.appendChild(ul);
        var more = el('p', 'hint', 'To change it, or put it on this device, open '); more.appendChild(open); more.appendChild(document.createTextNode('.')); offBox2.appendChild(more);
      };
      // ----- the profile page: one card with everything on it, and nothing to fill in -----
      var card = el('section', 'panel prof-card'); card.id = 'card';
      var rvCard = el('section', 'panel rv-nudge'); rvCard.id = 'rv-nudge'; rvCard.hidden = true; rvCard.setAttribute('aria-live', 'polite');   // "has your family been to ...?", when it is time to ask
      var lastP = null, rvAsked = false;
      var gradeName = function (g) { return g === 'PK' ? 'Pre-K' : g === 'K' ? 'K' : g + (g === '1' ? 'st' : g === '2' ? 'nd' : g === '3' ? 'rd' : 'th'); };
      var listWords = function (a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; };
      var kidNames = function (p) {   // first names, from the plans kept in the account and the ones on this device
        var out = [];
        var add = function (n) { n = firstWord(n); if (n && !out.some(function (x) { return x.toLowerCase() === n.toLowerCase(); })) out.push(n); };
        (p.weeks || []).forEach(function (w) { add(w.name); });
        ((p.summer && p.summer.kids) || []).forEach(function (k) { add(k.name); });
        ((p.daysoff && p.daysoff.kids) || []).forEach(function (k) { add(k.name); });
        var r = readRosters(); if (r) r.kids.forEach(function (k) { add(k.name); });
        return out;
      };
      // Adding a child to the profile: a first name, and the grade and age if they want lists to start there.
      var kidsSay = '';
      var kidForm = function (onSave, onCancel, start, idp) {
        start = start || null; idp = idp || 'pk';
        var f = el('form', 'g-form kid-form pc-wide'), f1 = el('div', 'field'), l1 = el('label', null, 'First name'), n1 = el('input');
        f.noValidate = true; n1.id = idp + '-name'; n1.type = 'text'; n1.maxLength = 20; n1.autocomplete = 'off'; n1.required = true; l1.htmlFor = n1.id;
        if (start) { n1.value = start.n; n1.readOnly = true; }   // the name is how plans and Kids' Playground find a child: changing a kid changes grade and age
        f1.appendChild(l1); f1.appendChild(n1); f.appendChild(f1);
        var pair = el('div', 'kid-pair');
        var sel = function (id, label, items, word) {
          var fd = el('div', 'field'), lb = el('label', null, label), sl = el('select'); sl.id = id; lb.htmlFor = id;
          var o0 = el('option', null, 'Not yet'); o0.value = ''; sl.appendChild(o0);
          items.forEach(function (v) { var o = el('option', null, word(v)); o.value = v; sl.appendChild(o); });
          fd.appendChild(lb); fd.appendChild(sl); pair.appendChild(fd); return sl;
        };
        var gs = sel(idp + '-grade', 'Grade', ainfo.grades || [], function (g) { return g === 'PK' ? 'Pre-K' : g === 'K' ? 'Kindergarten' : gradeName(g) + ' grade'; });
        var as = sel(idp + '-age', 'Age', (ainfo.ages || []).map(String), function (a) { return a === '14' ? '14 and up' : a; });
        if (start) { gs.value = start.g || ''; as.value = start.a || ''; }
        f.appendChild(pair);
        var acts = el('div', 'actions'), ok = el('button', 'btn primary', start ? 'Save' : 'Add'), no = btn('btn quiet', 'Cancel'), kn = el('span', 'hint'); ok.type = 'submit'; kn.setAttribute('aria-live', 'polite');
        acts.appendChild(ok); acts.appendChild(no); acts.appendChild(kn); f.appendChild(acts);
        f.appendChild(el('p', 'hint', 'The first name only, with the grade and age if you like: the lists of programs and camps then start on your kids. Nobody else sees this.'));
        no.addEventListener('click', onCancel);
        f.addEventListener('submit', function (e) {
          e.preventDefault();
          var n = firstWord(n1.value); if (!n) { kn.textContent = 'A first name is needed.'; n1.focus(); return; }
          if (!start && (lastP && lastP.kids || []).some(function (k) { return k.n.toLowerCase() === n.toLowerCase(); })) { kn.textContent = n + ' is already on your profile.'; return; }
          ok.disabled = true; kn.textContent = 'Saving…';
          onSave({ n: n, g: gs.value, a: as.value });
        });
        return f;
      };
      var saveKids = function (kids, said) {
        call('kids_save', { kids: kids }).then(function (r) {
          if (!r.ok) { kidsSay = r.message || 'That didn’t save. Try again.'; paintCard(); kidsSay = ''; return; }
          if (lastP) lastP.kids = r.kids; else lastP = { kids: r.kids, grades: r.grades, ages: r.ages, weeks: [] };
          if ((r.kids || []).length && get('pas-parent') !== '1') { me.family = true; set('pas-parent', '1'); if (window.pasNavRole) window.pasNavRole(); }
          adoptGrades(r.grades); adoptAges(r.ages); paintGrades(r.grades || []); paintAges(r.ages || []);
          seedKids(r.kids, null);
          kidsSay = said; paintCard(); kidsSay = '';
        });
      };
      var cardOpen = '';   // the profile row open for changing: add-kid, kid:<name>, grades, ages, school, hood or following
      var paintCard = function () {
        if (view !== 'profile') return;
        var p = lastP || { grades: me.grades || [], weeks: [] }, named = (MK && MK.state.named) || { follows: [], favs: [], muted: [] };
        card.textContent = '';
        var head = el('div', 'pc-head'), mark = el('span', 'pc-mark', ((me.first || '').charAt(0) + (me.last || '').charAt(0)).toUpperCase() || '?'); mark.setAttribute('aria-hidden', 'true');
        var hw = el('div', 'pc-who'); hw.appendChild(el('h2', null, [me.first, me.last].filter(Boolean).join(' ') || 'Your profile'));
        hw.appendChild(el('p', 'pc-mail', me.email));
        hw.appendChild(el('span', 'pill', me.role === 'manager' ? 'Program manager' : 'Parent or caregiver'));
        var edit = el('a', 'btn primary pc-edit', 'Edit my account'); edit.href = page('account/') + '#you';
        head.appendChild(mark); head.appendChild(hw); head.appendChild(edit); card.appendChild(head);
        var rows = el('dl', 'pc-rows'); card.appendChild(rows);
        // A row's link goes elsewhere; a row with an editor opens it in place instead, under the row (cardOpen says which
        // is open, so it stays open when the card is drawn again after a save).
        var row = function (label, fill, go, href, edit) {
          var r = el('div', 'pc-row'), dd = el('dd');
          fill(dd); r.appendChild(el('dt', null, label)); r.appendChild(dd);
          if (edit) {
            r.id = edit.id;
            var open = cardOpen === edit.id, t = btn('linklike pc-go', open ? 'Done' : go);
            t.setAttribute('aria-expanded', String(open)); t.setAttribute('aria-label', (open ? 'Done: ' : go + ': ') + label.toLowerCase());
            t.addEventListener('click', function () { cardOpen = open ? '' : edit.id; paintCard(); var f = card.querySelector('#' + edit.id + ' .pc-editor select, #' + edit.id + ' .pc-editor input, #' + edit.id + ' .pc-editor button'); if (!open && f) f.focus(); else { var b2 = card.querySelector('#' + edit.id + ' .pc-go'); if (b2) b2.focus(); } });
            r.appendChild(t);
            if (open) { var box = el('div', 'pc-editor pc-wide'); edit.draw(box); dd.appendChild(box); }
          } else if (go) { var a = el('a', 'pc-go', go); a.href = href; a.setAttribute('aria-label', go + ': ' + label.toLowerCase()); r.appendChild(a); }
          rows.appendChild(r);
          return r;
        };
        var say = function (text, quiet) { return function (dd) { dd.appendChild(el('span', quiet ? 'hint' : null, text)); }; };
        var chips = function (items, empty) {
          return function (dd) {
            if (!items.length) { dd.appendChild(el('span', 'hint', empty)); return; }
            dd.appendChild(el('b', 'pc-n', String(items.length)));
            var box = el('span', 'pc-chips');
            items.slice(0, 12).forEach(function (x) { var a = el('a', 'pc-chip', x.n); a.href = markHref(x.k); box.appendChild(a); });
            if (items.length > 12) box.appendChild(el('span', 'hint', 'and ' + (items.length - 12) + ' more'));
            dd.appendChild(box);
          };
        };
        // kids: the ones kept on the profile (with grade and age), then names that come only from plans. "Add a kid"
        // opens the form under the row; each kid's Change opens it for their grade and age.
        var profKids = p.kids || [], planKids = kidNames(p).filter(function (n) { return !profKids.some(function (k) { return k.n.toLowerCase() === n.toLowerCase(); }); }), grades = p.grades || [];
        row('Kids', function (dd) {
          if (profKids.length || planKids.length) {
            dd.appendChild(el('b', 'pc-n', String(profKids.length + planKids.length)));
            var ul = el('ul', 'pc-list pc-kids');
            profKids.forEach(function (k, ki) {
              var li = el('li'); li.appendChild(el('b', null, k.n));
              var bits = []; if (k.g) bits.push(gradeName(k.g) + (k.g === 'PK' || k.g === 'K' ? '' : ' grade')); if (k.a) bits.push('age ' + ageWord(k.a));
              li.appendChild(el('span', 'hint', bits.join(', ') || 'no grade or age yet'));
              var ch = btn('clear', cardOpen === 'kid:' + k.n ? 'Close' : 'Change'); ch.setAttribute('aria-label', 'Change ' + possessive(k.n) + ' grade or age'); ch.setAttribute('aria-expanded', String(cardOpen === 'kid:' + k.n));
              ch.addEventListener('click', function () { cardOpen = cardOpen === 'kid:' + k.n ? '' : 'kid:' + k.n; paintCard(); });
              var rm = btn('clear', 'Remove'); rm.setAttribute('aria-label', 'Remove ' + k.n + ' from your profile');
              twoTap(rm, 'Tap again to remove ' + k.n, function () { saveKids(profKids.filter(function (x) { return x !== k; }), k.n + ' is off your profile. Plans with that name stay, and their Kids’ Playground comes back if you add ' + k.n + ' again.'); });
              li.appendChild(ch); li.appendChild(rm);
              if (cardOpen === 'kid:' + k.n) li.appendChild(kidForm(function (x) { cardOpen = ''; saveKids(profKids.map(function (y) { return y === k ? { n: k.n, g: x.g, a: x.a } : y; }), 'Saved.'); }, function () { cardOpen = ''; paintCard(); }, k, 'ak-' + ki));
              ul.appendChild(li);
            });
            planKids.forEach(function (n) {
              var li = el('li'); li.appendChild(el('b', null, n)); li.appendChild(el('span', 'hint', 'from a plan'));
              var keep = btn('clear', 'Add to profile'); keep.addEventListener('click', function () { keep.disabled = true; saveKids(profKids.concat([{ n: n, g: '', a: '' }]), n + ' is on your profile now.'); });
              li.appendChild(keep); ul.appendChild(li);
            });
            dd.appendChild(ul);
          } else dd.appendChild(el('span', 'hint', 'No kids yet. Add one here, and every planner starts with them.'));
          if (kidsSay) dd.appendChild(el('span', 'hint pc-wide pc-said', kidsSay));
        }, profKids.length < 8 ? (profKids.length ? 'Add another kid' : 'Add a kid') : '', '', profKids.length < 8 ? { id: 'add-kid', draw: function (box) {
          box.appendChild(kidForm(function (k) { cardOpen = ''; saveKids(profKids.concat([k]), k.n + ' is on your profile, on every planner, and in Kids’ Playground.'); }, function () { cardOpen = ''; paintCard(); }, null, 'ak-new'));
        } } : null);
        // grades and ages: the buttons from before, each tapped on or off (filled in from the kids, too)
        var doneBtn = function (box) { var d = btn('btn quiet', 'Done'); d.addEventListener('click', function () { cardOpen = ''; paintCard(); }); var r0 = el('div', 'actions'); r0.appendChild(d); box.appendChild(r0); };
        if ((ainfo.grades || []).length) row('Grades', grades.length ? say(listWords(grades.map(gradeName))) : say('None kept', true), grades.length ? 'Change' : 'Add', '', { id: 'grades', draw: function (box) { box.appendChild(gradeRow); doneBtn(box); } });
        var ages = p.ages || [];
        if ((ainfo.ages || []).length) row('Ages', ages.length ? say(listWords(ages.map(ageWord))) : say('None kept', true), ages.length ? 'Change' : 'Add', '', { id: 'ages', draw: function (box) { box.appendChild(ageRow); doneBtn(box); } });
        // the school and the neighborhood: a list to pick from, kept as soon as it's picked
        var sName = schoolName(me.school || '');
        row('School', sName ? function (dd) { var a = el('a', null, sName); a.href = page(me.school + '/'); dd.appendChild(a); } : say('None kept', true), sName ? 'Change' : 'Add', '', { id: 'school', draw: function (box) { box.appendChild(schoolRow); box.appendChild(devNote); doneBtn(box); } });
        var hName = ((ainfo.hoods || []).filter(function (x) { return x.id === me.hood; })[0] || {}).name || '';
        if (hoodRow) row('Neighborhood', hName ? say(hName) : say('None kept', true), hName ? 'Change' : 'Add', '', { id: 'hood', draw: function (box) { box.appendChild(hoodRow); doneBtn(box); } });
        // what they follow (the Sunday email is counted with the emails, below): Change opens the list, to stop one
        var follows = named.follows.filter(function (x) { return x.k.charAt(0) !== 'w'; });
        var folRow = row('Following', chips(follows, 'Nothing yet. Follow a program, a camp or a school from its page to get its sign-up dates by email.'), follows.length ? 'Change' : '', '', follows.length && MK ? { id: 'following', draw: function (box) {
          if (EVF && follows.some(function (x) { return x.k.charAt(0) === 'e'; })) box.appendChild(el('p', 'hint', 'For events, an email the morning after one is posted and another a few days before it.'));
          box.appendChild(el('p', 'hint', 'When one of these posts a sign-up date or a deadline, you get an email the next morning, then reminders the day before and at about 8 that morning. Days off come in a Sunday round-up.'));
          var ul = el('ul', 'g-list');
          follows.forEach(function (x) {
            var li = el('li'), a = el('a', null, x.n); a.href = markHref(x.k);
            var b0 = el('b'); b0.appendChild(a); li.appendChild(b0);
            var stop = btn('clear', 'Stop following'); stop.setAttribute('aria-label', 'Stop following ' + x.n);
            stop.addEventListener('click', function () { stop.disabled = true; MK.follow(x.k, false).then(function (r) { if (r && r.ok === false) { stop.disabled = false; return; } paintWeek(); if (typeof drawMarks === 'function') drawMarks(); paintCard(); }); });
            li.appendChild(stop); ul.appendChild(li);
          });
          box.appendChild(ul); doneBtn(box);
        } } : null);
        folRow.id = 'following';   // a link to #following finds the row even with nothing to change in it
        if (cardOpen === 'following' && !follows.length) cardOpen = '';
        // what the household has asked programs for (Phase 14): each ask, the program's answer once it has one, and Stop
        if (REQUESTS.length) {
          var asks = p.requests || [];
          var DAYW = { mon: 'Mondays', tue: 'Tuesdays', wed: 'Wednesdays', thu: 'Thursdays', fri: 'Fridays' };
          var isoDay = function (iso) { var d = new Date(iso + 'T12:00:00Z'); return isNaN(d) ? iso : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }); };
          // about space (step C3): what was asked and when, what the listing says now, and "Got a spot" or "Stop"
          var askSpace = function (r, li) {
            var SAYS = { open: 'it has spots', waitlist: 'it has a waitlist', full: 'it’s full' }, now = r.space && SAYS[r.space.s] ? ' It says ' + SAYS[r.space.s] + ', as of ' + new Date(r.space.t * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + '.' : '';
            var line = (r.kind === 'spot' ? 'To hear when a spot opens, asked ' : 'Whether there’s space, asked ') + isoDay(r.made) + '.';
            if (r.state === 'answered') line += ' We told you on ' + isoDay(r.told) + '.' + now;
            else line += now + (r.others ? ' You and ' + r.others + ' other families are waiting.' : r.kind === 'spot' ? ' We’ll tell you once, when it says it has spots.' : ' We’ll tell you once, when it says.');
            li.appendChild(el('span', 'hint', line));
            var end = function (label, words, got) {
              var b = btn('clear', label); b.setAttribute('aria-label', words + r.n);
              b.addEventListener('click', function () {
                b.disabled = true;
                call('request_stop', { kind: r.kind, listing: r.listing, got: got }).then(function (x) { if (!x.ok) { b.disabled = false; return; } if (lastP) lastP.requests = x.requests || []; paintCard(); });
              });
              li.appendChild(b);
            };
            if (r.kind === 'spot') end('Got a spot', 'We got a spot at ', true);
            if (r.state === 'open') end('Stop', 'Stop asking about space at ', false);
            else if (r.kind !== 'spot') end('Remove', 'Remove the ask about space at ', false);
            else end('Remove', 'Remove the ask for a spot at ', false);
          };
          var askRow = row('What you’ve asked for', function (dd) {
            if (!asks.length) {
              dd.appendChild(el('span', 'hint', 'Nothing yet.' + (REQUESTS.indexOf('pickup') > -1 ? ' On a program that doesn’t pick up from your school, tap “Ask for pickup”, and we’ll email you when it answers.' : '')
                + (REQUESTS.indexOf('spot') > -1 ? ' On one that’s full or has a waitlist, tap “Tell me when a spot opens”.' : '')));
              return;
            }
            dd.appendChild(el('b', 'pc-n', String(asks.length)));
            var ul = el('ul', 'pc-list pc-asks');
            asks.forEach(function (r) {
              var li = el('li'), a = el('a', null, r.n); a.href = markHref(r.listing) + (r.kind === 'pickup' ? '#ask-pickup' : '#ask-spot');
              var b0 = el('b'); b0.appendChild(a); li.appendChild(b0);
              if (r.kind !== 'pickup') { askSpace(r, li); ul.appendChild(li); return; }
              var line = 'Pickup from ' + r.sn + (r.days.length ? ' on ' + listWords(r.days.map(function (x) { return DAYW[x] || x; })) : '') + ', asked ' + isoDay(r.made) + '. ';
              if (r.served) line += 'It picks up there now.';
              else if (r.state === 'answered' || (r.answer && r.answer.a === 'no')) line += 'It says it can’t add that school this year.';
              else if (r.answer && r.answer.a === 'looking') line += 'It says it’s looking into it.';
              else line += r.others ? 'You and ' + r.others + ' other families are waiting on an answer.' : 'Waiting on an answer.';
              li.appendChild(el('span', 'hint', line));
              var sb = btn('clear', r.state === 'open' ? 'Stop' : 'Remove'); sb.setAttribute('aria-label', (r.state === 'open' ? 'Stop asking ' : 'Remove the ask to ') + r.n + ' about ' + r.sn);
              sb.addEventListener('click', function () {
                sb.disabled = true;
                call('request_stop', { kind: r.kind, listing: r.listing, school: r.school }).then(function (x) { if (!x.ok) { sb.disabled = false; return; } if (lastP) lastP.requests = x.requests || []; paintCard(); });
              });
              li.appendChild(sb); ul.appendChild(li);
            });
            dd.appendChild(ul);
            dd.appendChild(el('span', 'hint pc-wide', 'The program sees how many families asked, never who. We ' + (asks.some(function (r) { return r.kind !== 'pickup'; }) ? 'tell' : 'email') + ' you once when it answers' + (asks.some(function (r) { return r.kind === 'pickup'; }) ? ', or adds your school.' : '.')));
          });
          askRow.id = 'asked';
        }
        row('Favorites', chips(named.favs, 'None yet. Tap “Save to favorites” on a program’s or camp’s page.'), named.favs.length ? 'Change' : '', page('account/') + '#favorites');
        // schedules made, kept in the account
        var made = [];
        (p.weeks || []).forEach(function (w) { var n = weekCount({ days: w.now }) + weekCount({ days: w.next }); made.push([(w.name ? w.name + '’s week' : 'A week'), n + (n === 1 ? ' program' : ' programs'), page('board/') + '?back=1']); });
        if (p.summer) made.push(['Summer ' + p.summer.y, summerLine(p.summer), page('summer-schedule/') + '#plan']);
        if (p.daysoff) made.push(['Days off, ' + p.daysoff.y + '–' + String(p.daysoff.y + 1).slice(2), daysOffLine(p.daysoff), page('days-off/') + '#plan']);
        row('Schedules', made.length ? function (dd) {
          var ul = el('ul', 'pc-list');
          made.forEach(function (m) { var li = el('li'), a = el('a', null, m[0]); a.href = m[2]; li.appendChild(a); li.appendChild(el('span', 'hint', m[1])); ul.appendChild(li); });
          dd.appendChild(ul);
        } : say('None kept yet. Build a week, a summer or a days-off plan, then keep it in your account.', true), made.length ? 'Manage' : 'Make one', made.length ? page('account/') + '#plans' : page('schedules/'));
        // calendars: the year in one place, and the dates they added on this device
        if (hasYearPage) {
          var ownN = 0; try { ownN = ((readRosters() || {}).own || []).length; } catch (e) { ownN = 0; }
          row('Calendars', function (dd) {
            var a = el('a', null, 'My kids’ calendar'); a.href = page('calendar/'); dd.appendChild(a);
            dd.appendChild(el('span', 'hint', ownN ? ownN + (ownN === 1 ? ' date' : ' dates') + ' of your own on this device' : 'No dates of your own on this device yet'));
          }, 'Open', page('calendar/'));
          // the to-do list: camp days and weeks planned and not yet signed up for
          var left = todoLeft(p);
          row('To do', left.n ? say(todoWords(left) + ' to sign up for') : say('Nothing waiting. A camp you plan sits on the list until you tick it off.', true), 'Open', page('to-do/'));
        }
        // emails and texts
        var bits = [follows.length ? 'Sign-up dates for the ' + (follows.length === 1 ? 'one thing' : follows.length + ' things') + ' you follow' : 'No date emails yet'];
        bits.push(weekOn() ? 'Sunday email on, for ' + sName : 'Sunday email off');
        if (me.push && me.push.devices) bits.push('Notifications on ' + (me.push.devices === 1 ? 'one device' : me.push.devices + ' devices') + (me.push.only ? ', instead of the date emails' : ''));
        bits.push(me.phone ? 'Texts to the number ending ' + String(me.phone).replace(/\D/g, '').slice(-4) : 'No number for texts');
        row('Emails and texts', function (dd) { var ul = el('ul', 'pc-list'); bits.forEach(function (b) { ul.appendChild(el('li', null, b)); }); dd.appendChild(ul); }, 'Change', page('account/') + '#emails');
        if (groups.length) {
          var solo = groups.filter(function (g) { return g.solo; }).length, grp = groups.length - solo, sb = [];
          if (solo) sb.push(solo === 1 ? 'One week shared' : solo + ' weeks shared');
          if (grp) sb.push(grp === 1 ? 'one group' : grp + ' groups');
          row('Sharing', say(sb.join(', ').replace(/^o/, 'O')), 'Open', page('account/') + '#sharing');
        }
        row('Invitations', say('Did someone invite you to a group, or share a week with you? Open the invitation with the code from the email.', true), 'Open', page('join/'));
        if (me.claims) row('Listings', say(me.claims === 1 ? 'One listing claimed' : me.claims + ' listings claimed'), 'Manage', page('managers/'));
        // reviews: the programs on their weeks (here or kept in the account) that they could tell other parents about
        var RVW = window.pasReview, progNames = ainfo.programs || {};
        if (RVW) {
          var onWeeks = [];
          (p.weeks || []).forEach(function (w) {
            ['now', 'next'].forEach(function (b) {
              var bd = w[b] || {};
              Object.keys(bd).forEach(function (d) { (Array.isArray(bd[d]) ? bd[d] : []).forEach(function (e) { var k = String(e).split('~')[0].split('.'); onWeeks.push({ id: k[0], school: k[1] || '', now: b === 'now' }); }); });
            });
          });
          var could = RVW.list(onWeeks).filter(function (i) { return !i.done && !i.never && progNames[i.id]; });
          if (could.length) row('Reviews', function (dd) {
            dd.appendChild(el('span', 'hint pc-wide', 'Has your family been to ' + (could.length === 1 ? 'this one' : 'any of these') + '? A short review helps the next family choose.'));
            var box = el('span', 'pc-chips');
            could.slice(0, 8).forEach(function (i) { var a = el('a', 'pc-chip', progNames[i.id]); a.href = RVW.href(page('review/'), i); box.appendChild(a); });
            dd.appendChild(box);
          });
          if (lastP && !rvAsked) { rvAsked = true; RVW.mount(rvCard, progNames, 'profile', page('review/'), onWeeks); }
        }
        card.appendChild(el('p', 'hint pc-foot', 'What your account holds, with the names and dates saved on this device. Nobody else sees this page.'));
      };
      var loadProfile = function () {
        call('profile').then(function (p) {
          if (!p.ok) return;
          adoptSchool(p.school, schoolName(p.school)); adoptGrades(p.grades); adoptAges(p.ages);
          paintSchool(p.school); paintGrades(p.grades || []); paintAges(p.ages || []); paintWeeks(p.weeks || []); paintSummer(p.summer || null); paintDaysOff(p.daysoff || null);
          seedKids(p.kids, null);
          if (strip.pasTodo) strip.pasTodo(todoLeft(p));
          lastP = p; paintCard(); paintOverview(); paintKidFavs(); paintComing();
          paintClosures(p.closures || []);
        });
      };
      paintSchool(me.school || ''); paintGrades(me.grades || []); paintAges(me.ages || []); paintWeek(); loadProfile();
      put(prof, 'account', 'plans');
      // the profile page: the card, then what's new on the site
      paintCard(); put(card, 'profile'); put(rvCard, 'profile');
      if (NEWS.length) { put(newsBox, 'profile'); if (firstTab === 'overview') put(newsBox, 'account', 'overview'); }   // on the profile, and on the overview
      if (groups.some(function (g) { return !g.solo; })) groupsOn = true;
      // Have an invite? The code goes here, under Sharing.
      var jf = el('form', 'g-row');
      var jl = el('label', null, 'Invitation code'); jl.htmlFor = 'join-code';
      var ji = el('input'); ji.id = 'join-code'; ji.type = 'text'; ji.maxLength = 20; ji.autocomplete = 'off'; ji.placeholder = 'ABCD-EFGH-JKMN'; ji.className = 'code-input'; ji.setAttribute('autocapitalize', 'characters');
      var jb = el('button', 'btn primary', 'Next'); jb.type = 'submit';
      var jn = el('span', 'hint'); jn.setAttribute('aria-live', 'polite');
      jf.appendChild(jl); jf.appendChild(ji); jf.appendChild(jb); jf.appendChild(jn);
      jf.addEventListener('submit', function (e) {
        e.preventDefault();
        if (tidyCode(ji.value).length !== 12) { jn.textContent = 'A code is 12 letters and numbers, like ABCD-EFGH-JKMN.'; return; }
        sset('pas-join', tidyCode(ji.value)); location.href = page('join/');
      });
      var jbody = el('div', 'g-way-body'); jbody.appendChild(jf); wayJoin.appendChild(jbody);
      // start a group (while groups are a pilot, only for people who have been let in to it): under Share with a group
      var makeBox = el('div', 'g-make');
      makeBox.appendChild(el('p', 'g-label', 'Start a group'));
      makeBox.appendChild(el('p', 'hint', 'You invite people by email address, and only the addresses you invite can get in.'));
      var makeForm = el('form', 'g-row');
      var gl = el('label', null, 'Group name'); gl.htmlFor = 'new-group';
      var gi = el('input'); gi.id = 'new-group'; gi.type = 'text'; gi.maxLength = 50; gi.placeholder = 'Tuesday carpool';
      var gb = el('button', 'btn primary', 'Start the group'); gb.type = 'submit';
      makeForm.appendChild(gl); makeForm.appendChild(gi); makeForm.appendChild(gb);
      var made = el('div', 'g-made'); made.setAttribute('aria-live', 'polite');
      makeBox.appendChild(makeForm); makeBox.appendChild(made);
      makeForm.addEventListener('submit', function (e) {
        e.preventDefault();
        call('group_create', { name: gi.value }).then(function (c) {
          made.textContent = '';
          if (!c.ok) { made.appendChild(el('p', 'g-status bad', c.message)); return; }
          made.appendChild(el('p', 'g-status good', '“' + c.name + '” is ready. Two things to do next:'));
          made.appendChild(el('h4', null, '1. Add your own child’s week'));
          var acts = el('div', 'actions');
          var add = el('a', 'btn primary', 'Add your child’s week'); add.href = page('join/') + '?g=' + c.id;
          var open = el('a', 'btn', 'Open the group'); open.href = page('groups/') + '?g=' + c.id;
          acts.appendChild(add); acts.appendChild(open); made.appendChild(acts);
          made.appendChild(el('h4', null, '2. Invite the others'));
          made.appendChild(inviteForm(c.id));
          var later = el('p', 'hint', 'You can invite more people, send an invitation again or remove someone from '); var gl2 = el('a', null, 'the group’s page'); gl2.href = open.href; later.appendChild(gl2); later.appendChild(document.createTextNode('.'));
          made.appendChild(later);
          gi.value = '';
          groups.push({ id: c.id, name: c.name, role: 'owner', status: 'approved', solo: false, kids: [] });
          paintShareGroup((lastP || {}).weeks || []);
        });
      });
      paintShareGroup([]);   // the groups, until the profile (and its weeks) arrives
      // ----- what's ahead (step B3): "Upcoming events", the ones on My kids' calendar and the ones this account's event
      // follows bring, for 60 days; and "Upcoming notifications", what the site will send and on which morning, for 30,
      // from everything the account follows. Both come with the profile, worked out as it is read; nothing is kept. -----
      var paintComing = function () {};
      if (EVF && firstTab === 'overview') (function () {
        var upE = part(el('section', 'panel up'), 'upcoming-events'), upN = part(el('section', 'panel up'), 'upcoming-notifications');
        var link = function (text, href, cls) { var a = el('a', cls || null, text); a.href = href; return a; };
        var dayOf = function (iso, long) { return new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: long ? 'long' : 'short', month: long ? 'long' : 'short', day: 'numeric', timeZone: 'UTC' }); };
        upE.appendChild(el('h2', null, 'Upcoming events'));
        upE.appendChild(el('p', 'hint', 'The next 60 days: events on My kids’ calendar, and new ones from the programs and neighborhoods whose events you follow.'));
        var eBox = el('div'), eNote = el('p', 'g-status'); eNote.setAttribute('aria-live', 'polite'); eBox.appendChild(el('p', 'hint', 'One moment…')); upE.appendChild(eNote); upE.appendChild(eBox);
        var eGo = el('div', 'actions'); if (hasYearPage) eGo.appendChild(link('Open My kids’ calendar', page('calendar/'), 'btn')); eGo.appendChild(link('Every event coming up', page('bulletin/'), 'btn')); upE.appendChild(eGo);
        upN.appendChild(el('h2', null, 'Upcoming notifications'));
        upN.appendChild(el('p', 'hint', 'What we’ll send you in the next 30 days, from everything you follow: one email each morning with all of it, and a notification if you have those on. More comes as programs post new dates and events.'));
        var nBox = el('div'), nNote = el('p', 'g-status'); nNote.setAttribute('aria-live', 'polite'); nBox.appendChild(el('p', 'hint', 'One moment…')); upN.appendChild(nNote); upN.appendChild(nBox);
        var dp = el('p', 'hint', 'The sign-up dates of the programs on your plans are on the '); dp.appendChild(link('sign-up calendar', page('sign-up-dates/'))); dp.appendChild(document.createTextNode(', under “On my plans”.')); upN.appendChild(dp);
        var again = function (note, text) { return call('profile').then(function (p) { if (p && p.ok) { lastP = p; paintComing(); paintCard(); paintOverview(); } note.textContent = text || ''; note.className = 'g-status good'; }); };
        paintComing = function () {
          var evs = (lastP && lastP.events) || [], ahead = (lastP && lastP.ahead) || [];
          if (!lastP || !lastP.events) return;
          var soon = evs.filter(function (e) { return !e.far; }), far = evs.length - soon.length;
          eBox.textContent = '';
          if (!soon.length) {
            var none = el('p', null, 'Nothing yet. Open an event and tap “Add to my calendar”, or tick “Events” on a program’s listing to hear about new ones.');
            eBox.appendChild(none);
          } else {
            var ul = el('ul', 'g-list up-list');
            soon.forEach(function (e) {
              var li = el('li'), say = el('div', 'up-say'), t = el('b'); t.appendChild(link(e.t, page(e.u), e.x ? 'ev-struck' : null));
              say.appendChild(el('span', 'up-day', dayOf(e.d) + ', ' + e.time)); say.appendChild(t);
              if (e.x) t.appendChild(el('span', 'pill ev-gone', 'Cancelled')); else if (e.ch) t.appendChild(el('span', 'pill ev-new', 'Changed'));
              say.appendChild(el('span', 'hint', 'From ' + e.by + (e.w ? '. ' + e.w : '') + (e.m && !e.x ? '. Its details may have changed: check with the program.' : '')));
              if (e.on) say.appendChild(el('span', 'hint up-on', 'On My kids’ calendar')); 
              li.appendChild(say);
              var b = btn(e.on ? 'clear' : 'btn', e.on ? 'Remove' : 'Add'); b.setAttribute('aria-label', (e.on ? 'Take ' : 'Add ') + e.t + (e.on ? ' off' : ' to') + ' My kids’ calendar');
              b.addEventListener('click', function () {
                b.disabled = true;
                call(e.on ? 'event_remove' : 'event_add', { id: e.id, mine: true }).then(function (r) {
                  if (!r.ok) { b.disabled = false; eNote.textContent = r.message; eNote.className = 'g-status bad'; return; }
                  if (!e.on) (window.dataLayer = window.dataLayer || []).push({ event: 'pas_event_add', method: 'calendar' });
                  lastP.events = r.events || []; eNote.textContent = e.on ? 'Taken off My kids’ calendar: ' + e.t + '.' : 'On My kids’ calendar: ' + e.t + '. We’ll tell you if it moves or is cancelled.'; eNote.className = 'g-status good';
                  paintComing();
                });
              });
              li.appendChild(b); ul.appendChild(li);
            });
            eBox.appendChild(ul);
          }
          if (far) eBox.appendChild(el('p', 'hint', (far === 1 ? 'One more, further ahead, is' : far + ' more, further ahead, are') + ' on My kids’ calendar.'));
          nBox.textContent = '';
          if (!ahead.length) nBox.appendChild(el('p', null, 'Nothing is due in the next 30 days. Follow a program, a camp or your school from its page, and what it brings shows here.'));
          ahead.forEach(function (d) {
            nBox.appendChild(el('h3', 'up-h', dayOf(d.day, true)));
            var ul = el('ul', 'g-list up-list');
            d.items.forEach(function (it) {
              var li = el('li'), say = el('div', 'up-say'), t = el('b'); if (it.u) t.appendChild(link(it.t, page(it.u.split('#')[0]) + (it.u.indexOf('#') > -1 ? '#' + it.u.split('#')[1] : ''))); else t.textContent = it.t;
              say.appendChild(t); if (it.text) say.appendChild(el('span', 'hint', it.text));
              it.why.forEach(function (w) {
                var isNew = w.k.charAt(0) === 'n';   // "New at <school>" (step P9d) comes with the school, and is stopped by itself
                var line = el('span', 'up-why', isNew ? 'Once a month, with the school’s dates. ' : 'Because you follow '); if (!isNew) { line.appendChild(link(w.n, markHref(w.k))); line.appendChild(document.createTextNode('. ')); }
                var st = btn('clear', 'Stop these'); st.setAttribute('aria-label', 'Stop following ' + w.n);
                st.addEventListener('click', function () {
                  if (!window.pasMarks) return;
                  st.disabled = true;
                  window.pasMarks.follow(w.k, false).then(function (r) { if (r && r.ok === false) { st.disabled = false; nNote.textContent = r.message; nNote.className = 'g-status bad'; return; } if (typeof drawMarks === 'function') drawMarks(); again(nNote, 'Stopped: ' + w.n + (isNew ? '. You can turn it back on under Emails and notifications, on the Account tab.' : '. You can follow it again from its page.')); });
                });
                line.appendChild(st); say.appendChild(line);
              });
              li.appendChild(say); ul.appendChild(li);
            });
            nBox.appendChild(ul);
          });
          if (ovComing) {
            var n1 = ovComing.querySelector('[data-coming="upcoming-events"]'), n2 = ovComing.querySelector('[data-coming="upcoming-notifications"]');
            n1.textContent = soon.length ? soon.length + (soon.length === 1 ? ' event' : ' events') + ' in the next 60 days' : 'Upcoming events';
            n2.textContent = ahead.length ? 'Next from us: ' + dayOf(ahead[0].day) : 'Upcoming notifications';
          }
        };
        put(upE, 'account', 'upcoming-events'); put(upN, 'account', 'upcoming-notifications');
      })();
      // the site's one ask
      var help = el('section', 'panel g-support');
      var dir = part(el('section', 'panel'), 'listings');
      dir.appendChild(el('h2', null, me.claims ? 'Your listings' : 'Run a program or camp?'));
      dir.appendChild(el('p', null, me.claims ? 'This account has claimed ' + (me.claims === 1 ? 'a listing' : me.claims + ' listings') + '. Send changes or give one up from the program managers page.' : 'This same account can claim your program’s listing, if your email address is at its website. Then you can send changes as its manager.'));
      var dl = el('a', 'btn', me.claims ? 'Manage your listings' : 'Claim your listing'); dl.href = page('managers/'); dir.appendChild(dl);
      if (!me.claims) put(dir, 'account', 'you');   // a manager has the Listings tab instead
      help.appendChild(el('h2', null, 'Help the site keep going'));
      help.appendChild(el('p', null, 'Philly After School is free for families, but it isn’t free to run. If it saved you an evening of searching, you can chip in toward what it costs to keep it going.'));
      var ha = el('a', 'btn', 'See how to chip in'); ha.href = page('support/'); help.appendChild(ha);
      put(help, 'account', 'you');
      // leaving
      var out = part(el('section', 'panel'), 'sign-out');
      out.appendChild(el('h2', null, 'Signing out'));
      var acts = el('div', 'actions');
      var so = btn('btn', 'Sign out'), sa = btn('btn', 'Sign out on every device'), del = btn('clear', 'Delete my account');
      acts.appendChild(so); acts.appendChild(sa); acts.appendChild(del);
      out.appendChild(acts);
      out.appendChild(el('p', 'hint', 'Deleting your account removes your email, the school, grades and weeks kept in your profile, what you follow and your favorites, every week you shared, and every group you made (for everyone in it). Rosters saved on this device stay.'));
      so.addEventListener('click', function () { call('logout', {}).then(function () { set('pas-in', null); drawSignedOut(); }); });
      sa.addEventListener('click', function () { call('logout_all', {}).then(function () { set('pas-in', null); drawSignedOut(); }); });
      twoTap(del, 'Tap again to delete everything', function () { (window.pasMarks ? window.pasMarks.clear().then(null, function () { /* the unsubscribe link still works */ }) : Promise.resolve()).then(function () { return call('delete_account', {}); }).then(function (r) { if (r.ok) { set('pas-in', null); set('pas-role', null); set('pas-claims', null); set('pas-kl-role', null); unlinkAll(); drawSignedOut('Your account and everything you shared are deleted.'); } }); });
      put(out, 'account', 'you');
      // Arriving on a link to one part of the account: open the tab it is on. A part further down its tab is scrolled
      // to as well (the page was empty when the browser looked for it).
      // On the profile, a link to one of its rows (#school, #following, #add-kid) opens that row to change.
      var openRow = function (h) {
        if (view !== 'profile' || PARTS.profile.indexOf(h) < 2) return;
        cardOpen = h; paintCard();
        var r = document.getElementById(h); if (r && r.scrollIntoView) r.scrollIntoView({ block: 'center' });
      };
      var openPart = function (h) {
        if (view === 'profile') { openRow(h); return; }
        if (view !== 'account' || !TAB_OF[h]) return;
        showTab(TAB_OF[h]);
        var want = h !== TAB_OF[h] ? document.getElementById(h) : null;
        if (want && want.scrollIntoView) want.scrollIntoView();
      };
      if (view === 'account') { showTab(firstTab); openPart(hashPart); }
      else if (PARTS.profile.indexOf(hashPart) > 1) openRow(hashPart);
      else { var wantP = hashPart ? document.getElementById(hashPart) : null; if (wantP && wantP.scrollIntoView) wantP.scrollIntoView(); }
      onHash = openPart;
    };
    // Arriving from the email: the token is after the #, so it never reaches a server log. Use it once and take it out of the address.
    var tok = /(?:^#|&)t=([A-Za-z0-9_-]{20,80})/.exec(location.hash);
    if (tok) {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { location.hash = ''; }
      account.appendChild(el('p', 'g-status', 'Signing you in…'));
      call('login_finish', { token: tok[1] }).then(function (d) {
        if (!d.ok) { drawSignedOut(d.message); return; }
        justSignedIn(); fresh = true;
        if (!goNext(d.next)) drawProfile(d);
      });
    } else {
      call('me').then(function (d) {
        if (d.ok && d.user) { set('pas-in', '1'); drawProfile(d); } else { if (d.ok) set('pas-in', null); drawSignedOut(API ? (d.ok ? '' : d.message) : d.message); }
      });
    }
  }

  // ----- the directors page: find a listing, claim it with an email address at its website, then keep it up to date -----
  var claimsBox = document.getElementById('claims');
  if (claimsBox) {
    var LIST = [];
    try { LIST = JSON.parse(document.getElementById('claims-data').textContent) || []; } catch (e) { LIST = []; }
    var byKey = {};
    LIST.forEach(function (l) { byKey[l[0]] = { key: l[0], name: l[1], domain: l[2], match: l[3] === 1, hidden: l[4] === 1 }; });   // hidden: the owner's test listings, offered by address but never found by name
    var LISTED = LIST.filter(function (l) { return l[4] !== 1; }).length;
    var cq = query();
    var wanted = byKey[cq.l] ? cq.l : (byKey[sget('pas-claim')] ? sget('pas-claim') : '');   // the listing someone has said they want
    if (byKey[cq.l]) sset('pas-claim', cq.l);   // kept through signing in
    var findText = (cq.q || '').replace(/\+/g, ' ').slice(0, 80);
    // Arriving from the email that reads a manager's update back to them (step M1): its token, and which button they
    // pressed. The page shows the reading and asks once more, so opening the link changes nothing by itself.
    var rbTok = /^[0-9]{1,9}\.[0-9]{9,11}\.[0-9a-f]{40}$/.test(cq.rb || '') ? cq.rb : '', rbWant = cq.a === 'no' ? 'no' : 'yes', rbView = null, rbDone = '', rbBad = false;
    if (rbTok) call('readback_view', null, '&t=' + encodeURIComponent(rbTok)).then(function (d) { rbView = d; render(); });
    // A reading the manager said "Not quite" to: their own lines go back in the update form, to fix and send again.
    var rbFix = function (listing) { var f = null; try { f = JSON.parse(sget('pas-rb-fix') || 'null'); } catch (e) { f = null; } return f && f.listing === listing ? f : null; };
    // The reading as a table: each field, what the listing says now, and what it would say.
    var rbTable = function (rd) {
      var t = el('dl', 'reading-rows claim-reading');
      (rd.rows || []).forEach(function (x) {
        var row = el('div', 'rd-row'), now = el('dd'), would = el('dd');
        now.appendChild(el('span', 'rd-k', 'Your listing says now')); now.appendChild(document.createTextNode(x[1]));
        would.appendChild(el('span', 'rd-k', 'It would say')); would.appendChild(document.createTextNode(x[2]));
        row.appendChild(el('dt', null, x[0])); row.appendChild(now); row.appendChild(would); t.appendChild(row);
      });
      var box = el('div', 'claim-reading-wrap'); box.appendChild(t);
      if (rd.dates) box.appendChild(el('p', 'hint', 'Families who follow your listing are emailed about each sign-up date: the morning after it goes on, the day before it and the morning of it.'));
      return box;
    };
    var rbAnswer = function (body, done) {
      call('readback_answer', body).then(function (r) {
        if (!r.ok) { done(r.message || 'That didn’t go through. Try again.', true); return; }
        pushStep(r.fixed ? 'readback_no' : r.confirmed ? 'readback_yes' : 'readback_seen');
        if (r.fixed) {
          sset('pas-rb-fix', JSON.stringify({ listing: r.listing, body: r.body, values: r.values || null })); tabOf[r.listing] = 'update';
          if (LP) { lpCur = r.listing; lpWant = { listing: r.listing, part: 'dates', focus: 'textarea[id^="cd-"]' }; }   // on the listing's page: "Days, hours and price", with the update open
        }
        done(r.said || '', false);
      });
    };
    var cMe = null, cDomain = '', cClaims = [], cMail = true, cState = 'checking';   // checking | out | name | in
    var cSpotsOff = false;   // this account hid the premium extras on the listing's page (step M4)
    var said = '', saidBad = false;
    var PERSONAL = /^(gmail|googlemail|yahoo|hotmail|outlook|live|msn|aol|icloud|me|comcast|verizon|proton|protonmail)\.(com|net|me)$/;
    var CLAIM_CODE = claimsBox.getAttribute('data-claim-code') === '1';   // claims by code (scaling plan, Phase 6, call 2)
    var when = function (t) { try { return new Date(t * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); } catch (e) { return ''; } };
    var STATUS = { ok: 'Claimed', pending: 'Waiting for our yes', declined: 'Not approved' };
    var EDIT = { 'new': 'Waiting to be read', pr: 'Going on the listing', sending: 'Sending', done: 'Published', declined: 'Not made' };
    // What a manager does with events is also an event of its own (step B3), "pas_events", with one word for the step
    var EV_STEP = { event_sent: 'posted', import_page_set: 'page', import_sheet_set: 'sheet', import_approve: 'approved', import_approve_all: 'approved', event_cancel: 'cancelled' };
    var pushStep = function (step) { (window.dataLayer = window.dataLayer || []).push({ event: 'pas_claim', step: step }); if (EVF && EV_STEP[step]) window.dataLayer.push({ event: 'pas_events', step: EV_STEP[step] }); };
    var field = function (form, id, label, tag, attrs) {
      var l = el('label', null, label); l.htmlFor = id;
      var i = el(tag || 'input'); i.id = id;
      Object.keys(attrs || {}).forEach(function (k) { i[k] = attrs[k]; });
      form.appendChild(l); form.appendChild(i);
      return i;
    };
    // The listing's own fields (listing_fields in the API): days, hours, cost, grades, and the schools it picks up from.
    // c.fields: { now: what the listing says, np: what it hasn't posted, live: goes on by itself, schools: id -> name }.
    var LF_DAYS = [['mon', 'Mon'], ['tue', 'Tue'], ['wed', 'Wed'], ['thu', 'Thu'], ['fri', 'Fri']];
    var LF_GRADES = ['PK', 'K', '1', '2', '3', '4', '5', '6', '7', '8'];
    var fieldsForm = function (c) {
      var f = c.fields, now = f.now || {}, form = el('form', 'g-form claim-fields');
      // A listing with weekend classes and no weekday program doesn't see the weekday boxes (the days, the hours that end
      // in "Pick up by", the pickup schools), so a Sunday class is never written as a weekday one again. Its weekend
      // classes have their own fields below.
      var wkOnly = f.more.wd === 0 && !!f.more.wk;
      if (wkOnly) form.className += ' lf-wk';
      form.appendChild(el('h4', null, wkOnly ? 'Price and grades' : 'Days, hours and price'));
      form.appendChild(el('p', 'hint', f.np && f.np.length ? 'Families see “Not posted yet” for what’s missing. Fill in what you can.' : 'Change what’s different. Leave the rest as it is.'));
      var boxes = [], from = null, to = null, disB = null, hoursTouched = false;
      if (!wkOnly) {
        var days = el('fieldset', 'lf-days'); days.appendChild(el('legend', null, 'Days it runs'));
        boxes = LF_DAYS.map(function (d) {
          var lab = el('label', 'lf-day'), b = el('input'); b.type = 'checkbox'; b.value = d[0];
          b.checked = !!(now.days && now.days.indexOf(d[0]) > -1);
          lab.appendChild(b); lab.appendChild(document.createTextNode(' ' + d[1])); days.appendChild(lab); return b;
        });
        form.appendChild(days);
        var dis = el('label', 'lf-dis'); disB = el('input'); disB.type = 'checkbox'; disB.checked = /^dismissal/i.test(now.hours || '');
        dis.appendChild(disB); dis.appendChild(document.createTextNode(' Starts at school dismissal'));
        from = field(form, 'lf-from-' + c.listing, 'Starts at', 'input', { type: 'time' });
        form.appendChild(dis);
        to = field(form, 'lf-to-' + c.listing, 'Ends at (pick up by)', 'input', { type: 'time' });
        var tm = /^(\d{1,2}):(\d{2}) ?(am|pm)$/i.exec(now.pickupBy || '');   // "6:00 pm" back into the time box
        if (tm) to.value = ('0' + ((+tm[1] % 12) + (/pm/i.test(tm[3]) ? 12 : 0))).slice(-2) + ':' + tm[2];
        [from, to, disB].forEach(function (x) { x.addEventListener('change', function () { hoursTouched = true; }); });
      }
      var cost = field(form, 'lf-cost-' + c.listing, 'Price', 'input', { type: 'text', maxLength: 200, placeholder: '$75 a week', value: now.cost || '' });
      var gRow = el('div', 'lf-grades');
      var gSel = function (id, label) { var s = field(gRow, id, label, 'select'); s.appendChild(el('option', null, '')); LF_GRADES.forEach(function (g) { var o = el('option', null, g); o.value = g; s.appendChild(o); }); return s; };
      var gFrom = gSel('lf-gf-' + c.listing, 'Youngest grade'), gTo = gSel('lf-gt-' + c.listing, 'Oldest grade');
      var gm = /^(PK|K|\d)(?:-(K|\d))?$/.exec(now.grades || ''); if (gm) { gFrom.value = gm[1]; gTo.value = gm[2] || gm[1]; }
      form.appendChild(gRow);
      var had = now.schools || {}, choices = wkOnly ? [] : Object.keys(f.schools || {}).filter(function (id) { return had[id] !== 'pickup' && had[id] !== 'onsite'; });
      var pick = null;
      if (choices.length) {
        pick = field(form, 'lf-pick-' + c.listing, 'Schools you pick up from (hold Ctrl or ⌘ to pick more than one)', 'select', { multiple: true, size: 6 });
        choices.forEach(function (id) { var o = el('option', null, f.schools[id]); o.value = id; pick.appendChild(o); });
      }
      form.appendChild(el('p', 'hint', f.live ? 'You claimed this with your work email, so these go on the listing by themselves once our checks pass, marked as from the program itself. We’ll email you when they’re live.' : 'A person reads these first, usually within a few days. We’ll email you when they’re live.'));
      var st = el('p', 'g-status'); st.setAttribute('aria-live', 'polite'); form.appendChild(st);
      var sb = el('button', 'btn primary', 'Save to the listing'); sb.type = 'submit';
      var acts = el('div', 'actions'); acts.appendChild(sb); form.appendChild(acts);
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var body = { listing: c.listing };
        var ds = boxes.filter(function (b) { return b.checked; }).map(function (b) { return b.value; });
        if (ds.length) body.days = ds;
        if (hoursTouched) { body.to = to.value; body.from = disB.checked ? 'dismissal' : from.value; }
        if (cost.value.replace(/\s+/g, '') !== '') body.cost = cost.value.trim();
        if (gFrom.value) { body.gradeFrom = gFrom.value; body.gradeTo = gTo.value || gFrom.value; }
        if (pick) body.pickup = Array.prototype.filter.call(pick.options, function (o) { return o.selected; }).map(function (o) { return o.value; });
        sb.disabled = true; st.textContent = 'Saving…'; st.className = 'g-status';
        call('listing_fields', body).then(function (r) {
          sb.disabled = false;
          if (!r.ok) { st.textContent = r.message; st.className = 'g-status bad'; return; }
          said = r.live ? 'Saved. Your update to ' + c.name + ' goes on the listing once our checks pass. We’ll email you when it’s live.' : 'Sent. We’ll email you when the update to ' + c.name + ' is published.'; saidBad = false;
          pushStep(r.live ? 'fields_live' : 'fields_sent');
          cClaims = r.claims || []; render();
        });
      });
      return form;
    };

    // ----- step M2: more of the listing in the manager's own fields (listing_more in the API) -----
    // c.fields.more is what the listing has now, c.fields.today the site's day, and for a listing
    // with camps on days off c.fields.district the District's days off ahead. Each part is a form of its own with its
    // own Save, so one save is one change on the listing. A camp's tools are these alone (c.fields.camp). After "Not
    // quite" on a reading, what the run read goes back into these fields (the values kept with pas-rb-fix).
    var MORE_KINDS = [['open', 'Sign-ups open'], ['early', 'The lower price ends'], ['aid', 'Aid applications due'], ['last', 'Last day to enroll']];
    var MORE_WDAY = { sat: 'Saturday', sun: 'Sunday' };
    var MORE_HOW = { phone: 'by phone', school: 'at the school', contact: 'by getting in touch', none: 'with no sign-up' };
    // "Mon, Jan 18" (week), "June 14" ('md'), or "January 18, 2027"
    var dayWords = function (iso, week) { var d = new Date(iso + 'T12:00:00Z'); return isNaN(d) ? iso : d.toLocaleDateString('en-US', week === 'md' ? { month: 'long', day: 'numeric', timeZone: 'UTC' } : week ? { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' } : { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }); };
    var isoPlus = function (iso, n) { var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
    var mondayOf = function (iso) { var d = new Date(iso + 'T12:00:00Z'); return isoPlus(iso, -((d.getUTCDay() + 6) % 7)); };
    var moreFix = function (c) { var x = rbFix(c.listing); return x && x.values && typeof x.values === 'object' ? x.values : {}; };
    var moreSlug = function (c) { return c.listing.replace(/[^a-z0-9]+/gi, '-'); };
    // A line under a field: what the listing says now, or that it isn't posted; and what the run read, after "Not quite".
    var moreNow = function (box, text, from) {
      box.appendChild(el('p', 'lf-now', text ? 'Your listing says now: ' + text : 'Not posted yet.'));
      if (from) box.appendChild(el('p', 'lf-now lf-from', 'What we read from your update: ' + from));
    };
    var moreLabel = function (box, id, text, tag, attrs) { var l = el('label', null, text); l.htmlFor = id; var i = el(tag || 'input'); i.id = id; Object.keys(attrs || {}).forEach(function (k) { i[k] = attrs[k]; }); box.appendChild(l); box.appendChild(i); return i; };
    // Under each form: what happens to it, a line for the answer, and Save. build(st) gives the request's body, or null
    // (having said why in st).
    var moreAct = function (form, c, part, build) {
      form.appendChild(el('p', 'hint', c.fields.live ? 'Goes on your listing within the hour, once our checks pass.' : 'A person checks it first, usually within a day.'));
      var st = el('p', 'g-status'); st.setAttribute('aria-live', 'polite'); form.appendChild(st);
      var sb = el('button', 'btn primary', 'Save'); sb.type = 'submit';
      var acts = el('div', 'actions'); acts.appendChild(sb); form.appendChild(acts);
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        st.textContent = ''; st.className = 'g-status';
        var body = build(st);
        if (!body) { st.className = 'g-status bad'; return; }
        body.listing = c.listing; body.part = part;
        sb.disabled = true; st.textContent = 'Saving…';
        call('listing_more', body).then(function (r) {
          sb.disabled = false;
          if (!r.ok) { st.textContent = r.message; st.className = 'g-status bad'; return; }
          said = r.live ? 'Saved. It goes on ' + c.name + '’s listing once our checks pass, within the hour. We’ll email you when it’s live.' : 'Saved. A person checks it and puts it on ' + c.name + '’s listing, usually within a day. We’ll email you when it’s live.'; saidBad = false;
          if (rbFix(c.listing)) sset('pas-rb-fix', null);
          pushStep(r.live ? 'more_live' : 'more_sent');
          cClaims = r.claims || []; render();
        });
      });
    };
    // A list of rows with "Add" and a remove button on each; make(row, values) fills a row and gives what it reads.
    var moreRows = function (box, addText, make, start) {
      var rows = el('div', 'more-rows'), got = [];
      var add = function (v) {
        var row = el('div', 'more-row'), read = make(row, v || {}, got.length);
        var rm = btn('btn more-rm', 'Take off'); rm.setAttribute('aria-label', 'Take this one off');
        rm.addEventListener('click', function () { rows.removeChild(row); got = got.filter(function (x) { return x !== read; }); });
        row.appendChild(rm); rows.appendChild(row); got.push(read);
      };
      (start && start.length ? start : [{}]).forEach(add);
      var more = btn('btn more-add', addText); more.addEventListener('click', function () { add({}); });
      box.appendChild(rows); box.appendChild(more);
      return function () { return got.map(function (r) { return r(); }); };
    };

    // Weekend classes: the days, each class's start and end (with its ages when a day has more than one), what they
    // are, the sessions with their days off, and the price. For a listing without weekend classes, a folded "Add".
    var weekendForm = function (c) {
      var m = c.fields.more, wk = m.wk, fix = moreFix(c), s = moreSlug(c), form = el('form', 'g-form claim-more more-weekend');
      form.appendChild(el('h4', null, wk ? 'Weekend classes' : 'Add weekend classes'));
      form.appendChild(el('p', 'hint', wk ? 'Change what’s different. Leave the rest as it is.' : 'For classes on Saturdays or Sundays. Weekend classes added to a listing for the first time are checked by a person, usually within a day.'));
      var daysFs = el('fieldset', 'lf-days'); daysFs.appendChild(el('legend', null, 'Days the classes meet'));
      var dayBox = {};
      ['sat', 'sun'].forEach(function (d) {
        var lab = el('label', 'lf-day'), b = el('input'); b.type = 'checkbox'; b.value = d;
        b.checked = (fix['weekend.days'] || (wk && wk.days) || []).indexOf(d) > -1;
        lab.appendChild(b); lab.appendChild(document.createTextNode(' ' + MORE_WDAY[d])); daysFs.appendChild(lab); dayBox[d] = b;
      });
      form.appendChild(daysFs);
      var timesText = function (t) { return t ? Object.keys(t).map(function (d) { return MORE_WDAY[d] + ' ' + t[d]; }).join('; ') : ''; };
      var tFs = el('fieldset', 'more-times'); tFs.appendChild(el('legend', null, 'Class times'));
      moreNow(tFs, timesText(wk && wk.times), timesText(fix['weekend.times']));
      tFs.appendChild(el('p', 'hint', 'Leave these empty to keep the times as they are. With more than one class on a day, give each one’s ages.'));
      var perDay = {};
      ['sat', 'sun'].forEach(function (d) {
        var box = el('div', 'more-day'); box.appendChild(el('h5', null, MORE_WDAY[d]));
        perDay[d] = moreRows(box, 'Add another class on ' + MORE_WDAY[d], function (row, v, i) {
          var id = 'wk-' + s + '-' + d + '-' + i + '-' + Date.now().toString(36);
          var a = moreLabel(row, id + '-f', 'Starts', 'input', { type: 'time' }), b = moreLabel(row, id + '-t', 'Ends', 'input', { type: 'time' });
          var g = moreLabel(row, id + '-a', 'Ages', 'input', { type: 'text', maxLength: 40, placeholder: '6 to 10' });
          return function () { return { from: a.value, to: b.value, ages: g.value.trim() }; };
        });
        box.hidden = !dayBox[d].checked;
        dayBox[d].addEventListener('change', function () { box.hidden = !dayBox[d].checked; });
        tFs.appendChild(box);
      });
      form.appendChild(tFs);
      var sum = moreLabel(form, 'wk-sum-' + s, 'What the classes are, and for what ages', 'textarea', { rows: 2, maxLength: 400, placeholder: 'Sewing for ages 6 to 10 in the morning, and for 11 and up in the afternoon.' });
      sum.value = fix['weekend.summary'] || (wk && wk.summary) || '';
      var sFs = el('fieldset', 'more-sessions'); sFs.appendChild(el('legend', null, 'Sessions'));
      moreNow(sFs, wk && wk.term, fix['weekend.term']);
      sFs.appendChild(el('p', 'hint', 'List each session families are in now or can still sign up for: what you list here takes the place of what the listing says now. Leave them empty to keep it.'));
      var sessions = moreRows(sFs, 'Add another session', function (row, v, i) {
        var id = 'ws-' + s + '-' + i + '-' + Date.now().toString(36);
        var n = moreLabel(row, id + '-n', 'Name', 'input', { type: 'text', maxLength: 40, placeholder: 'Spring 2027' });
        var a = moreLabel(row, id + '-a', 'First day', 'input', { type: 'date' }), b = moreLabel(row, id + '-b', 'Last day', 'input', { type: 'date' });
        var off = [], chips = el('ul', 'more-chips');
        var o = moreLabel(row, id + '-o', 'A day off inside it', 'input', { type: 'date' });
        var oAdd = btn('btn', 'Add the day off');
        var draw = function () {
          chips.textContent = '';
          off.forEach(function (d) { var li = el('li', null, dayWords(d, true) + ' '), x = btn('btn more-rm', '×'); x.setAttribute('aria-label', 'Take off ' + dayWords(d)); x.addEventListener('click', function () { off = off.filter(function (y) { return y !== d; }); draw(); }); li.appendChild(x); chips.appendChild(li); });
        };
        oAdd.addEventListener('click', function () { if (o.value && off.indexOf(o.value) < 0) { off.push(o.value); off.sort(); draw(); } o.value = ''; });
        row.appendChild(oAdd); row.appendChild(chips);
        return function () { return { name: n.value.trim(), first: a.value, last: b.value, off: off.slice() }; };
      });
      form.appendChild(sFs);
      var cost = moreLabel(form, 'wk-cost-' + s, 'Price for a session', 'input', { type: 'text', maxLength: 200, placeholder: '$600 for the 11-week session' });
      cost.value = fix['weekend.cost'] || (wk && wk.cost) || '';
      moreAct(form, c, 'weekend', function (st) {
        var days = ['sat', 'sun'].filter(function (d) { return dayBox[d].checked; });
        if (!days.length) { st.textContent = 'Tick the day or days the classes meet.'; return null; }
        var classes = {}; days.forEach(function (d) { classes[d] = perDay[d]().filter(function (x) { return x.from || x.to; }); });
        var body = { days: days, classes: classes, sessions: sessions().filter(function (x) { return x.name || x.first || x.last; }) };
        if (sum.value.trim()) body.summary = sum.value.trim();
        if (cost.value.trim()) body.cost = cost.value.trim();
        return body;
      });
      if (wk) return form;
      var fold = el('details', 'more-fold'); fold.appendChild(el('summary', null, 'Run classes on Saturdays or Sundays? Add them'));
      if (fix['weekend.days'] || fix['weekend.summary']) fold.open = true;
      fold.appendChild(form);
      return fold;
    };

    // Sign-up dates, each with what it is: a program's register.dates, a camp's dates. Today's and later ones only; the
    // server keeps the ones gone by.
    var datesForm = function (c) {
      var f = c.fields, m = f.more, fix = moreFix(c), s = moreSlug(c), path = f.camp ? 'dates' : 'register.dates';
      var ahead = function (l) { return (l || []).filter(function (d) { return d && d.date >= f.today; }); };
      var form = el('form', 'g-form claim-more more-dates');
      form.appendChild(el('h4', null, 'Sign-up dates'));
      if (!ahead(m.dates).length) moreNow(form, '', '');
      if (fix[path]) form.appendChild(el('p', 'lf-now lf-from', 'The dates below are what we read from your update.'));
      form.appendChild(el('p', 'hint', 'Families who follow your listing are emailed about each one: the morning after it goes on, the day before it and the morning of it. Taking off a date they may already have been told about is checked by a person first.'));
      var rows = moreRows(form, 'Add a date', function (row, v, i) {
        var id = 'sd-' + s + '-' + i + '-' + Date.now().toString(36);
        var d = moreLabel(row, id + '-d', 'Date', 'input', { type: 'date', min: f.today }); d.value = v.date || '';
        var k = moreLabel(row, id + '-k', 'What it is', 'select');
        MORE_KINDS.forEach(function (x) { var o = el('option', null, x[1]); o.value = x[0]; k.appendChild(o); });
        k.value = v.kind || 'open';
        var l = moreLabel(row, id + '-l', 'In a few words', 'input', { type: 'text', maxLength: 120 }); l.value = v.label || '';
        var hold = function () { l.placeholder = MORE_KINDS.filter(function (x) { return x[0] === k.value; })[0][1] + ' for spring'; };
        hold(); k.addEventListener('change', hold);
        return function () { return { date: d.value, kind: k.value, label: l.value.trim() }; };
      }, ahead(fix[path] || m.dates));
      moreAct(form, c, 'dates', function () { return { dates: rows().filter(function (x) { return x.date || x.label; }) }; });
      return form;
    };

    // The sign-up link (register.url), for a listing families sign up for online.
    var linkForm = function (c) {
      var m = c.fields.more, fix = moreFix(c), form = el('form', 'g-form claim-more more-link');
      form.appendChild(el('h4', null, 'Sign-up link'));
      if (m.how !== 'online') { form.appendChild(el('p', 'hint', 'Your listing says families sign up ' + (MORE_HOW[m.how] || 'another way') + '. To sign them up online instead, send an update below.')); return form; }
      moreNow(form, m.url, fix['register.url']);
      var u = moreLabel(form, 'sl-' + moreSlug(c), 'The page families use to sign up', 'input', { type: 'url', maxLength: 500, placeholder: 'https://' });
      u.value = fix['register.url'] || m.url || '';
      form.appendChild(el('p', 'hint', 'It has to be on your own website or a sign-up service we know, and open for anyone without signing in.'));
      moreAct(form, c, 'link', function (st) { if (!/^https:\/\//i.test(u.value.trim())) { st.textContent = 'Paste the link families use to sign up. It starts with https://'; return null; } return { url: u.value.trim() }; });
      return form;
    };

    // When next term's sign-ups open (register.nextTerm), from a term's name and a day.
    var nextForm = function (c) {
      var f = c.fields, m = f.more, fix = moreFix(c), s = moreSlug(c), form = el('form', 'g-form claim-more more-next');
      form.appendChild(el('h4', null, 'When next term’s sign-ups open'));
      moreNow(form, m.next, fix['register.nextTerm']);
      var t = moreLabel(form, 'nt-' + s, 'The term', 'input', { type: 'text', maxLength: 40, placeholder: 'Fall 2027' });
      var d = moreLabel(form, 'nd-' + s, 'The day sign-ups open', 'input', { type: 'date', min: f.today });
      form.appendChild(el('p', 'hint', 'Your listing then says “Sign-ups for Fall 2027 open March 1, 2027.” To have families emailed about the day, add it under Sign-up dates too.'));
      moreAct(form, c, 'next', function (st) { if (!t.value.trim() || !d.value) { st.textContent = 'Give the term and the day its sign-ups open.'; return null; } return { term: t.value.trim(), date: d.value }; });
      return form;
    };

    // The days a listing's camp runs when schools are closed (daysOff.dates), ticked from the District's days off.
    var offForm = function (c) {
      var f = c.fields, m = f.more, fix = moreFix(c), form = el('form', 'g-form claim-more more-off');
      form.appendChild(el('h4', null, 'Camps on days off'));
      var on = fix['daysOff.dates'] || m.off || [];
      if (fix['daysOff.dates']) form.appendChild(el('p', 'lf-now lf-from', 'The days ticked are what we read from your update.'));
      form.appendChild(el('p', 'hint', 'Tick the days your camp runs when Philadelphia’s public schools are closed. Families planning their days off see these.'));
      if (!f.district || !f.district.length) { form.appendChild(el('p', 'hint', 'There are no District days off left this school year.')); return form; }
      var fs = el('fieldset', 'more-off-days'); fs.appendChild(el('legend', null, 'The District’s days off'));
      var boxes = f.district.map(function (x) {
        var lab = el('label', 'lf-day'), b = el('input'); b.type = 'checkbox'; b.value = x[0]; b.checked = on.indexOf(x[0]) > -1;
        lab.appendChild(b); lab.appendChild(document.createTextNode(' ' + dayWords(x[0], true) + ': ' + x[1])); fs.appendChild(lab); return b;
      });
      form.appendChild(fs);
      moreAct(form, c, 'off', function () { return { dates: boxes.filter(function (b) { return b.checked; }).map(function (b) { return b.value; }) }; });
      return form;
    };

    // A summer camp's own fields: its weeks and weeks off, hours, early and late care, and price. Sign-up dates follow.
    var campForm = function (c) {
      var m = c.fields.more, fix = moreFix(c), s = moreSlug(c), form = el('form', 'g-form claim-more more-camp');
      form.appendChild(el('h4', null, 'Your camp’s summer'));
      form.appendChild(el('p', 'hint', 'This is what families planning their summer see: the weeks your camp runs, its hours and its price. Change what’s different and leave the rest.'));
      if (Object.keys(fix).length) form.appendChild(el('p', 'lf-now lf-from', 'What we read from your update is in these fields: fix what’s wrong and save.'));
      // The weeks: the first and last day as runs give them, or as the weeks line's first range for that summer.
      var runs = fix.runs || m.runs, first = '', last = '';
      if (runs && runs.length && runs[runs.length - 1][1] >= c.fields.today) { first = runs[0][0]; last = runs[runs.length - 1][1]; }
      else if (m.weeks && m.season) {
        var MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
        var r = new RegExp('(' + MN.join('|') + ') (\\d{1,2}) to (?:(' + MN.join('|') + ') )?(\\d{1,2})(?:, (\\d{4}))?').exec(m.weeks);
        var iso = function (mo, d) { return m.season + '-' + ('0' + (MN.indexOf(mo) + 1)).slice(-2) + '-' + ('0' + d).slice(-2); };
        if (r && (!r[5] || +r[5] === m.season) && iso(r[3] || r[1], r[4]) >= c.fields.today) { first = iso(r[1], r[2]); last = iso(r[3] || r[1], r[4]); }
      }
      var wFs = el('fieldset', 'more-weeks'); wFs.appendChild(el('legend', null, 'The weeks camp runs'));
      moreNow(wFs, m.weeks ? m.weeks + (m.season ? ' (summer ' + m.season + ')' : '') : '', fix.weeks || '');
      var a = moreLabel(wFs, 'cf-' + s, 'First day of camp', 'input', { type: 'date', min: c.fields.today }), b = moreLabel(wFs, 'cl-' + s, 'Last day of camp', 'input', { type: 'date', min: c.fields.today });
      a.value = first; b.value = last;
      // Weeks off: the Mondays between, ticked where the camp doesn't run that week.
      // (runs from another summer say nothing about this one's weeks)
      var skip = (fix.skips || m.skips || []).map(mondayOf), covered = function (w) { return !runs || !runs.length || runs[0][0].slice(0, 4) !== w.slice(0, 4) || runs.some(function (x) { return x[1] >= w && x[0] <= isoPlus(w, 4); }); };
      var offBox = el('div', 'more-weeks-off'), weekBoxes = [], weeksTouched = false;
      var drawWeeks = function () {
        var was = {}; weekBoxes.forEach(function (x) { was[x.value] = x.checked; });
        offBox.textContent = ''; weekBoxes = [];
        if (!a.value || !b.value || a.value > b.value) return;
        offBox.appendChild(el('p', 'hint', 'Tick a week camp doesn’t run.'));
        for (var w = mondayOf(a.value); w <= b.value; w = isoPlus(w, 7)) {
          var lab = el('label', 'lf-day'), x = el('input'); x.type = 'checkbox'; x.value = w;
          x.checked = w in was ? was[w] : (skip.indexOf(w) > -1 || !covered(w));
          x.addEventListener('change', function () { weeksTouched = true; });
          lab.appendChild(x); lab.appendChild(document.createTextNode(' Week of ' + dayWords(w, 'md'))); offBox.appendChild(lab); weekBoxes.push(x);
        }
      };
      drawWeeks();
      [a, b].forEach(function (x) { x.addEventListener('change', function () { weeksTouched = true; drawWeeks(); }); });
      if (fix.runs || fix.weeks || fix.skips) weeksTouched = true;
      wFs.appendChild(offBox); form.appendChild(wFs);
      var hFs = el('fieldset', 'more-hours'); hFs.appendChild(el('legend', null, 'Hours'));
      moreNow(hFs, m.hours, fix.hours);
      var hf = moreLabel(hFs, 'chf-' + s, 'Starts', 'input', { type: 'time' }), ht = moreLabel(hFs, 'cht-' + s, 'Ends', 'input', { type: 'time' });
      hFs.appendChild(el('p', 'hint', 'Leave these empty to keep the hours as they are.'));
      form.appendChild(hFs);
      var ext = moreLabel(form, 'ce-' + s, 'Early drop-off and late pick-up', 'input', { type: 'text', maxLength: 300, placeholder: 'Early drop-off at 8 am, $50 a week. Late pick-up to 5:30 pm, $100 a week.' });
      ext.value = fix.extended || m.extended || '';
      var wk = moreLabel(form, 'cw-' + s, 'Price of a full week, in dollars', 'input', { type: 'number', min: 0, max: 5000, step: 'any', inputMode: 'decimal' });
      wk.value = fix.weekly != null ? fix.weekly : (m.weekly != null ? m.weekly : '');
      var cost = moreLabel(form, 'cc2-' + s, 'The price, in a line', 'input', { type: 'text', maxLength: 200, placeholder: '$425 a week' });
      cost.value = fix.cost || m.cost || '';
      form.appendChild(el('p', 'hint', 'If the line names the price, change it too.'));
      moreAct(form, c, 'camp', function (st) {
        var body = {};
        if (weeksTouched) {
          if (!a.value || !b.value) { st.textContent = 'Give camp’s first and last day.'; return null; }
          body.first = a.value; body.last = b.value; body.off = weekBoxes.filter(function (x) { return x.checked; }).map(function (x) { return x.value; });
        }
        if (hf.value || ht.value) { body.from = hf.value; body.to = ht.value; }
        if (ext.value.trim()) body.extended = ext.value.trim();
        if (String(wk.value).trim() !== '') body.weekly = String(wk.value).trim();
        if (cost.value.trim()) body.cost = cost.value.trim();
        return body;
      });
      return form;
    };
    // Everything step M2 adds to a listing's Update tab, in order.
    var moreForms = function (c) {
      var m = c.fields.more;
      if (c.fields.camp) return [campForm(c), datesForm(c)];
      return [weekendForm(c), datesForm(c), linkForm(c), nextForm(c)].concat(m.off ? [offForm(c)] : []);
    };

    // Shrinks a chosen picture in the browser and hands back a JPEG, so the original file (and whatever is tucked
    // inside it, such as where it was taken) never leaves the device.
    var shrink = function (file, done, logo) {
      var url = (window.URL || window.webkitURL).createObjectURL(file), img = new Image();
      img.onload = function () {
        var tryAt = function (side, quality) {
          var k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
          var c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
          var cx = c.getContext('2d'); cx.fillStyle = '#FFFFFF'; cx.fillRect(0, 0, c.width, c.height);   // white behind a see-through logo
          cx.drawImage(img, 0, 0, c.width, c.height);
          return { data: c.toDataURL('image/jpeg', quality), w: c.width, h: c.height };
        };
        var out = tryAt(logo ? 800 : 1600, logo ? 0.92 : 0.86);
        if (out.data.length > 1900000) out = tryAt(1280, 0.8);
        (window.URL || window.webkitURL).revokeObjectURL(url);
        if (logo && (out.w < 160 || out.h < 160)) { done(null, 'That logo is too small. Use one at least 160 pixels across.'); return; }
        if (!logo && (out.w < 400 || out.h < 300)) { done(null, 'That photo is too small. Use one at least 400 pixels wide.'); return; }
        if (out.data.length > 2100000) { done(null, 'That photo is too big to send. Try a different one.'); return; }
        done(out);
      };
      img.onerror = function () { (window.URL || window.webkitURL).revokeObjectURL(url); done(null, 'That file couldn’t be read as a photo. Try a JPEG or PNG.'); };
      img.src = url;
    };

    var reload = function () {
      return call('claims').then(function (d) {
        if (!d.ok) { if (d.http === 401) { cMe = null; cState = 'out'; said = 'Please sign in again.'; saidBad = true; } else { said = d.message; saidBad = true; } return; }
        cDomain = d.domain; cClaims = d.claims || []; cMail = d.mail !== false; cSpotsOff = !!d.spotsOff;
        tellRole();
      });
    };
    // The names of the listings this account holds, for the email list: "manager of X" is what makes a useful note there.
    var claimNames = function () { return cClaims.filter(function (c) { return c.status === 'ok' && !c.gone; }).map(function (c) { return c.name; }).slice(0, 20); };
    window.pasClaimNames = claimNames;
    var tellRole = function () {
      if (!cMe) return;
      if (cClaims.some(function (c) { return c.status !== 'declined'; })) cMe.role = 'manager';
      cMe.claims = cClaims.filter(function (c) { return c.status !== 'declined'; }).length;   // for the menu's "Your listing(s)" (step M3)
      noteRole(cMe, claimNames());
    };
    var signedIn = function (user) {
      cMe = user; cState = user.ready ? 'in' : 'name';
      listOnce(cMe);   // making an account adds it to the email list, whichever page it was made on
      if (cState === 'in') return reload().then(function () { lfWait = false; render(); });
      lfWait = false; render();
    };

    // ----- Events (step B1; docs/events.md) -----
    // One-off events of a listing: what it has up and where each stands, and one form to post one or change one
    // (event_save in the API). c.events says how many it can have at once, its own addresses, and the list. What is
    // typed is kept while the page redraws (evDraft), so a refusal or another tab never loses it.
    var evDraft = {};   // listing -> { id, v: what is in the form }
    var eventTools = function (box, c, lp) {
      var E = c.events, key = moreSlug(c), used = E.used, left = E.limit - used;
      box.appendChild(el('h4', null, 'Events'));
      box.appendChild(el('p', 'hint', 'Something one-off that families who aren’t enrolled can come to: an open house, a free trial class, a show, a parents’ night out. It gets its own page, a place in Events, and a line on your listing. Posting is free.'));
      box.appendChild(el('p', 'ev-count', E.more ? (used + ' of ' + E.limit + ' events up or on their way') : used ? 'Your free event is ' + (E.list.some(function (x) { return x.on && x.look !== 'past'; }) ? 'up' : 'on its way') + '.' : 'You can have ' + (E.free === 1 ? 'one event' : E.free + ' events') + ' up at a time, free.'));
      var draft = evDraft[c.listing] || null, formHome = el('div');
      var mine = el('ul', 'ev-mine');
      E.list.forEach(function (x) {
        var li = el('li', x.look === 'past' ? 'is-past' : null); li.setAttribute('data-my-event', x.id);
        li.appendChild(el('b', null, x.entry.title));
        li.appendChild(el('span', null, x.when + (x.where ? ' · ' + x.where : '')));
        li.appendChild(el('span', 'claim-status ' + x.look, x.look === 'past' ? x.state : x.look === 'ok' ? 'Live' : x.look === 'pending' ? (/^Held|held\. /.test(x.state) ? 'Held for a person' : 'On its way') : x.state.split(':')[0].split(',')[0]));
        if (x.state !== 'Live' && x.state !== 'Over' && x.state !== 'Cancelled' && x.state !== 'Taken back') li.appendChild(el('span', 'hint', x.state));
        var acts = el('div', 'actions');
        if (x.on) { var see = el('a', 'btn', 'See it'); see.href = page('bulletin/' + x.entry.slug + '/'); acts.appendChild(see); }
        if (x.edit) { var ed = btn('btn', 'Change'); ed.setAttribute('aria-label', 'Change ' + x.entry.title); ed.addEventListener('click', function () { evDraft[c.listing] = { id: x.id, v: null }; pushStep('event_change'); drawForm(true); }); acts.appendChild(ed); }
        if (x.cancel) {
          var say = el('span', 'hint'); say.setAttribute('aria-live', 'polite');
          var cx = btn('btn', 'Cancel it'); cx.setAttribute('aria-label', 'Cancel ' + x.entry.title);
          twoTap(cx, 'Yes, cancel it', function () {
            cx.disabled = true;
            call('event_cancel', { listing: c.listing, id: x.id }).then(function (r) {
              if (!r.ok) { cx.disabled = false; say.textContent = r.message || 'That didn’t work. Try again.'; return; }
              pushStep('event_cancel'); delete evDraft[c.listing];
              said = x.on ? '“' + x.entry.title + '” is marked cancelled on the site now. Its page stays up until the day has passed, so families who saved it see the news.' : '“' + x.entry.title + '” is taken back. It was never published.'; saidBad = false;
              cClaims = r.claims || cClaims; render();
            });
          });
          acts.appendChild(cx); acts.appendChild(say);
        }
        if (acts.firstChild) li.appendChild(acts);
        if (x.ask) li.appendChild(evAsk(c, x));   // its page or sheet says something else now, or no longer has it (step B2)
        mine.appendChild(li);
      });
      if (mine.firstChild) box.appendChild(mine);
      if (E.import && E.found && E.found.length) box.appendChild(evFound(c, function (f) { evDraft[c.listing] = { id: '', found: f.id, v: null }; pushStep('import_edit'); drawForm(true); }));   // what was found, waiting for an OK (step B2)
      box.appendChild(formHome);

      var blank = function () { return { title: '', kind: '', topics: (E.topics || []).slice(0, 1), date: '', start: '', end: '', where: E.at.length ? 'ours' : 'else', at: 0, place: '', address: '', ages: '', cost: 'free', price: '', signup: '', link: '', note: '' }; };
      var from = function (e) {
        var v = blank(), p = e.place || {}, at = -1;
        ['title', 'kind', 'date', 'start', 'end', 'ages', 'cost', 'price', 'link', 'note'].forEach(function (k) { v[k] = e[k] || ''; });
        v.topics = (e.topics || []).slice(); v.signup = e.signup === 'required' ? 'required' : 'none';
        E.at.forEach(function (a, i) { if (p.address && !p.name && a[0] === p.address) at = i; });
        v.where = p.online ? 'online' : p.onSignup ? 'signup' : at > -1 ? 'ours' : 'else'; v.at = Math.max(at, 0);
        v.place = p.name || ''; v.address = v.where === 'else' ? p.address || '' : '';
        return v;
      };
      var drawForm = function (go) {
        while (formHome.firstChild) formHome.removeChild(formHome.firstChild);
        draft = evDraft[c.listing] || null;
        var was = draft && draft.id ? E.list.filter(function (x) { return x.id === draft.id && x.edit; })[0] : null;
        if (draft && draft.id && !was) { delete evDraft[c.listing]; draft = null; }
        var found = draft && draft.found ? (E.found || []).filter(function (x) { return x.id === draft.found; })[0] : null;   // (step B2)
        if (draft && draft.found && !found) { delete evDraft[c.listing]; draft = null; }
        if (!was && left < 1) {   // full: what frees a place, and what a premium listing has
          // (on the listing's page what premium adds is the events spot under this, step M4, and not said twice)
          formHome.appendChild(el('p', 'hint', E.more ? 'That’s the most a listing can have at once. When one passes or you cancel it, you can post the next.' : 'When it passes, or you cancel it, you can post the next one.' + (lp ? '' : ' A premium listing, which is paid, can have up to ' + E.max + ' at once.' + (E.import !== undefined ? ' It can bring them in from its events page or a sheet too.' : ''))));
          if (!E.more && !c.premium && !lp) { var pl = el('a', null, 'What premium is'); pl.href = page('premium/'); var pp = el('p'); pp.appendChild(pl); formHome.appendChild(pp); }
          return;
        }
        if (!was && !draft) {
          var op = btn('btn primary', E.list.length ? 'Post another event' : 'Post an event');
          op.addEventListener('click', function () { evDraft[c.listing] = { id: '', v: null }; pushStep('event_start'); drawForm(true); });
          var oa = el('div', 'actions'); oa.appendChild(op); formHome.appendChild(oa); return;
        }
        var v = draft.v || (was ? from(was.entry) : found ? from(found.entry) : blank()); draft.v = v;
        if (found && !found.entry.cost) v.cost = '';
        var f = el('form', 'g-form claim-more ev-form'), err = {}; f.noValidate = true;
        f.appendChild(el('h4', null, was ? 'Change “' + was.entry.title + '”' : found ? 'Check “' + found.entry.title + '”, then approve it' : 'Your event'));
        var lead = el('p', 'hint', was ? (was.on ? 'A new date, time, place or price shows on the site at once. New words are read first, and the earlier ones stay up until then.' : 'It’s read again before it goes up.') : found ? 'As we found it on your ' + (found.entry.from === 'sheet' ? 'sheet' : 'page') + '. Fill in what’s missing, change anything that’s off, and approve it. It’s read before it goes up.' : 'For something that happens once. Classes, camps, terms and sign-up dates go in your listing’s own fields, free and with no limit: ');
        if (!was && !found) {
          var upd = btn('clear', LP ? 'open Days, hours and price' : 'open the Update tab');
          upd.addEventListener('click', function () {
            var mineBox = f.closest('.claim');
            if (mineBox && mineBox.classList.contains('lp')) { goPart(mineBox, c, 'dates'); return; }   // the listing's page (step M3)
            var tb = mineBox && mineBox.querySelector('[data-tab-go="update"]'); if (tb) { tb.click(); tb.focus(); }
          });
          lead.appendChild(upd); lead.appendChild(document.createTextNode('.'));
        }
        f.appendChild(lead);
        var put = function (id, node) { err[id] = node; return node; };
        var text = function (home, id, label, tag, attrs, hint) {
          var b = el('div'), i = moreLabel(b, 'ev-' + id + '-' + key, label, tag, attrs); i.value = v[id] || '';
          i.addEventListener('input', function () { v[id] = i.value; });
          i.addEventListener('change', function () { v[id] = i.value; });
          if (hint) { var h = el('p', 'lf-now', hint); h.id = i.id + '-h'; i.setAttribute('aria-describedby', h.id); b.appendChild(h); }
          home.appendChild(b); return put(id, i);
        };
        // one of a few: radio buttons in a group
        var choose = function (id, legend, list, onPick) {
          var fs = el('fieldset'); fs.appendChild(el('legend', null, legend));
          list.forEach(function (o, n) {
            var l = el('label', 'lf-day'), i = el('input'); i.type = 'radio'; i.name = 'ev-' + id + '-' + key; i.value = o[0]; i.checked = v[id] === o[0]; if (!n) put(id, i);
            i.addEventListener('change', function () { if (i.checked) { v[id] = o[0]; if (onPick) onPick(); } });
            l.appendChild(i); l.appendChild(document.createTextNode(o[1])); fs.appendChild(l);
          });
          f.appendChild(fs); return fs;
        };
        text(f, 'title', 'What it’s called', 'input', { type: 'text', maxLength: 70, placeholder: 'Holiday Singalong' });
        var kb = el('div'), ks = moreLabel(kb, 'ev-kind-' + key, 'What kind of event', 'select');
        [['', 'Pick one']].concat(E.kinds).forEach(function (o) { var x = el('option', null, o[1]); x.value = o[0]; ks.appendChild(x); });
        ks.value = v.kind; ks.addEventListener('change', function () { v.kind = ks.value; }); f.appendChild(kb); put('kind', ks);
        var tf = el('fieldset'); tf.appendChild(el('legend', null, 'What it’s about (one or two)'));
        E.types.forEach(function (o, n) {
          var l = el('label', 'lf-day'), i = el('input'); i.type = 'checkbox'; i.value = o[0]; i.checked = v.topics.indexOf(o[0]) > -1; if (!n) put('topics', i);
          i.addEventListener('change', function () { v.topics = v.topics.filter(function (t) { return t !== o[0]; }); if (i.checked) v.topics.push(o[0]); });
          l.appendChild(i); l.appendChild(document.createTextNode(o[1])); tf.appendChild(l);
        });
        f.appendChild(tf);
        var wr = el('div', 'ev-two');
        text(wr, 'date', 'The day', 'input', { type: 'date', min: E.today, max: E.until });
        text(wr, 'start', 'Starts', 'input', { type: 'time' });
        text(wr, 'end', 'Ends (if you know)', 'input', { type: 'time' });
        f.appendChild(wr);
        var elseBox = el('div'), atBox = el('div');
        var place = function () { elseBox.hidden = v.where !== 'else'; atBox.hidden = v.where !== 'ours' || E.at.length < 2; };
        choose('where', 'Where', (E.at.length ? [['ours', E.at.length === 1 ? 'At our place, ' + E.at[0][0] : 'At one of our places']] : []).concat([['else', 'Somewhere else'], ['online', 'Online'], ['signup', 'We send the address when they sign up']]), place);
        if (E.at.length > 1) {
          var as = moreLabel(atBox, 'ev-at-' + key, 'Which one', 'select');
          E.at.forEach(function (a, i) { var x = el('option', null, a[0]); x.value = String(i); as.appendChild(x); });
          as.value = String(v.at); as.addEventListener('change', function () { v.at = +as.value; });
        }
        f.appendChild(atBox);
        text(elseBox, 'place', 'The place’s name', 'input', { type: 'text', maxLength: 80, placeholder: 'Capitolo Playground' });
        text(elseBox, 'address', 'Its street address, if it has one', 'input', { type: 'text', maxLength: 120, placeholder: '900 Federal St' }, 'We put it on a map. Don’t give someone’s home: pick “We send the address when they sign up” for that.');
        f.appendChild(elseBox); place();
        text(f, 'ages', 'Who it’s for', 'input', { type: 'text', maxLength: 60, placeholder: 'Ages 4 to 8, or All ages' });
        var pb = el('div'), money = function () { pb.hidden = v.cost !== 'paid'; };
        choose('cost', 'Cost', [['free', 'Free'], ['paid', 'There’s a charge']], money);
        text(pb, 'price', 'The price, in a line', 'input', { type: 'text', maxLength: 60, placeholder: '$50 a child' }); f.appendChild(pb); money();
        choose('signup', 'Do families need to sign up?', [['none', 'No, just come'], ['required', 'Yes']]);
        text(f, 'link', 'A page about it or to sign up (if there is one)', 'input', { type: 'url', maxLength: 500, placeholder: 'https://' }, 'On your own website, or on a sign-up service such as Eventbrite or Google Forms.');
        text(f, 'note', 'Anything else families should know (a sentence or two)', 'textarea', { maxLength: 280, rows: 3 }, 'No phone numbers, email addresses or people’s names here.');
        f.appendChild(el('p', 'hint', E.test ? 'This is a test listing: what you post is checked and kept here, and never goes on the site.' : 'We read it before it goes up, usually within a day, and email you when it’s live.'));
        var st = el('p', 'g-status'); st.setAttribute('aria-live', 'polite'); f.appendChild(st);
        var sb = el('button', 'btn primary', was ? 'Save the change' : found ? 'Approve it' : 'Post it'); sb.type = 'submit';
        var no = btn('btn', 'Never mind'); no.addEventListener('click', function () { delete evDraft[c.listing]; drawForm(); var b0 = formHome.querySelector('button'); if (b0) b0.focus(); });
        var acts = el('div', 'actions'); acts.appendChild(sb); acts.appendChild(no); f.appendChild(acts);
        f.addEventListener('submit', function (e) {
          e.preventDefault(); st.className = 'g-status'; st.textContent = '';
          if (!v.signup) { st.className = 'g-status bad'; st.textContent = 'Say whether families need to sign up.'; err.signup.focus(); return; }
          sb.disabled = true; st.textContent = 'Checking…';
          call(found ? 'event_approve' : 'event_save', { listing: c.listing, id: was ? was.id : found ? found.id : '', edit: !!found, title: v.title, kind: v.kind, topics: v.topics, date: v.date, start: v.start, end: v.end, where: v.where, at: v.at, place: v.place, address: v.address, ages: v.ages, cost: v.cost, price: v.price, signup: v.signup, link: v.link, note: v.note }).then(function (r) {
            sb.disabled = false;
            if (!r.ok) { st.textContent = r.message; st.className = 'g-status bad'; if (err[r.error] && err[r.error].focus) err[r.error].focus(); return; }
            pushStep(was ? 'event_changed' : found ? 'import_approve' : 'event_sent'); delete evDraft[c.listing];
            said = was ? '“' + v.title + '” is changed. The list under Events says where it stands.' : '“' + v.title + '” is ' + (found ? 'approved' : 'in') + '. We read it before it goes up, and email you when it’s live.'; saidBad = false;
            cClaims = r.claims || cClaims; render();
          });
        });
        formHome.appendChild(f);
        if (go) { if (f.scrollIntoView) f.scrollIntoView({ block: 'start' }); err.title.focus(); }
      };
      drawForm();
      if (E.import) box.appendChild(evSources(c));   // a page or a sheet to bring events in from (step B2)
    };
    // ----- bringing events in from a page or a sheet (step B2; docs/events.md, "Bringing events in") -----
    // A paid premium listing gives the site its events page or a Google Sheet made from the template. What is found
    // waits here ("Waiting for your OK") until its manager approves it all in one tap, or changes or skips any first;
    // nothing is posted before. When the source later says something else about an approved event, or no longer has
    // it, the event gets a question; nothing is overwritten.
    var evAfter = function (okText) { return function (r) { if (!r.ok) { said = r.message || 'That didn’t go through. Try again.'; saidBad = true; } else { said = okText; saidBad = false; cClaims = r.claims || cClaims; } render(); }; };
    var evDay = function (t) { return t ? new Date(t * 1000).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) : ''; };
    var evAsk = function (c, x) {
      var q = el('div', 'ev-ask'); q.appendChild(el('p', null, x.ask.say));
      var a = el('div', 'actions');
      (x.ask.k === 'gone' ? [['on', 'Yes, it’s still on'], ['cancel', 'No, cancel it']] : [['update', 'Update it'], ['keep', 'Keep it as it is']]).forEach(function (o, i) {
        var b = btn(i ? 'btn' : 'btn primary', o[1]); b.setAttribute('aria-label', o[1] + ': ' + x.entry.title);
        var go = function () { b.disabled = true; pushStep('import_answer_' + o[0]); call('event_answer', { listing: c.listing, id: x.id, answer: o[0] }).then(evAfter(o[0] === 'update' ? '“' + x.entry.title + '” is updated, on its page at once.' : o[0] === 'cancel' ? '“' + x.entry.title + '” is cancelled.' : 'Thanks. “' + x.entry.title + '” stays as it is.')); };
        if (o[0] === 'cancel') twoTap(b, 'Tap again to cancel it', go); else b.addEventListener('click', go);
        a.appendChild(b);
      });
      q.appendChild(a); return q;
    };
    var evFound = function (c, edit) {
      var E = c.events, wrap = el('div', 'ev-found'), src = E.found[0].entry.from === 'sheet' ? 'sheet' : 'page';
      wrap.appendChild(el('h4', null, 'Waiting for your OK'));
      wrap.appendChild(el('p', 'hint', 'We found these on your ' + (E.sources && E.sources.page && E.sources.sheet ? 'page and sheet' : src) + '. Nothing is posted until you approve it. Approved, each is read before it goes up, like one you type.'));
      var ul = el('ul', 'ev-mine ev-found-list'), boxes = [];
      E.found.forEach(function (x) {
        var li = el('li', x.look === 'skipped' ? 'is-past' : null), id = 'ef-' + x.id;
        li.setAttribute('data-found', x.id);
        var lab = el('label', 'ev-found-pick'), cb = el('input'); cb.type = 'checkbox'; cb.id = id; cb.value = x.id;
        cb.checked = x.look === 'ready' || x.look === 'look'; cb.disabled = x.look === 'needs' || x.look === 'skipped';
        lab.appendChild(cb); lab.appendChild(el('b', null, x.entry.title)); li.appendChild(lab); boxes.push(cb);
        li.appendChild(el('span', null, [x.when, x.where, x.price].filter(Boolean).join(' · ')));
        if (x.look === 'needs') li.appendChild(el('span', 'hint', 'Add ' + x.need.join(' and ') + ' first: Edit it.'));
        if (x.look === 'skipped') li.appendChild(el('span', 'hint', 'Skipped. It won’t come back from later reads.'));
        if (x.say) li.appendChild(el('span', 'hint', x.say));
        var acts = el('div', 'actions');
        if (x.look !== 'skipped') { var ed = btn('btn', 'Edit'); ed.setAttribute('aria-label', 'Edit ' + x.entry.title); ed.addEventListener('click', function () { edit(x); }); acts.appendChild(ed); }
        var sk = btn('btn', x.look === 'skipped' ? 'Bring it back' : 'Skip'); sk.setAttribute('aria-label', (x.look === 'skipped' ? 'Bring back ' : 'Skip ') + x.entry.title);
        sk.addEventListener('click', function () { sk.disabled = true; pushStep(x.look === 'skipped' ? 'import_unskip' : 'import_skip'); call('event_skip', { listing: c.listing, id: x.id, back: x.look === 'skipped' }).then(evAfter(x.look === 'skipped' ? '“' + x.entry.title + '” is back on the list.' : '“' + x.entry.title + '” is skipped.')); });
        acts.appendChild(sk); li.appendChild(acts); ul.appendChild(li);
      });
      wrap.appendChild(ul);
      var row = el('div', 'actions'), all = btn('btn primary', 'Approve all'), say = el('span', 'hint'); say.setAttribute('aria-live', 'polite');
      var count = function () { var n = boxes.filter(function (b) { return b.checked; }).length; all.textContent = n === boxes.filter(function (b) { return !b.disabled; }).length ? 'Approve all' : 'Approve ' + n; all.disabled = !n; };
      boxes.forEach(function (b) { b.addEventListener('change', count); }); count();
      all.addEventListener('click', function () {
        var ids = boxes.filter(function (b) { return b.checked; }).map(function (b) { return b.value; });
        all.disabled = true; say.textContent = 'Approving…'; pushStep('import_approve_all');
        call('event_approve', { listing: c.listing, ids: ids }).then(function (r) {
          if (!r.ok) { all.disabled = false; say.textContent = r.message || 'That didn’t go through. Try again.'; return; }
          said = (r.approved === 1 ? '1 event is approved.' : r.approved + ' events are approved.') + (r.approved ? ' Each is read before it goes up, and we email you as each one goes live.' : '') + (r.full ? ' ' + r.full + (r.full === 1 ? ' wasn’t' : ' weren’t') + ' approved: your listing has as many events up as it can. They wait here.' : '') + (r.needs ? ' ' + r.needs + ' still need' + (r.needs === 1 ? 's' : '') + ' something filled in: Edit ' + (r.needs === 1 ? 'it' : 'them') + '.' : '');
          saidBad = !r.approved; cClaims = r.claims || cClaims; render();
        });
      });
      row.appendChild(all); row.appendChild(say); wrap.appendChild(row);
      return wrap;
    };
    var evSources = function (c) {
      var E = c.events, S = E.sources || {}, wrap = el('div', 'ev-sources'), key = moreSlug(c);
      wrap.appendChild(el('h4', null, 'Bring in your events'));
      wrap.appendChild(el('p', 'hint', 'Give us your events page' + (E.sheet ? ', or a sheet' : '') + ', and we find the events on it. They wait for your OK above before anything is posted.'));
      var one = function (kind) {
        var s = S[kind], part = el('div', 'pm-part ev-src'), word = kind === 'sheet' ? 'sheet' : 'page';
        part.appendChild(el('h5', null, kind === 'sheet' ? 'From a sheet' : 'From your events page'));
        if (s) {
          var at = el('p', 'ev-src-url'), a = el('a', null, s.url); a.href = s.url; a.target = '_blank'; a.rel = 'noopener'; at.appendChild(a); part.appendChild(at);
          var st = s.ok === 0 ? 'Waiting for a person’s yes, because it isn’t on your own website. Usually within a day.'
            : s.ok < 0 ? 'We can’t read that page for your listing. Type your events in instead.'
            : s.state === 'closed' ? (kind === 'sheet' ? 'We couldn’t open it. In the sheet, press Share and set it to “Anyone with the link: Viewer”.' : 'It’s closed to automated reading, so we can’t read it. Type your events in instead.')
            : s.state === 'gone' ? 'That page didn’t open when we read it. Check the link.'
            : s.state === 'columns' ? 'Its first row needs these columns, named as in the template: ' + s.missing.join(', ') + '.'
            : s.state === 'failed' ? 'We couldn’t read it just now. We try again tomorrow.'
            : s.read ? 'Read ' + evDay(s.read) + ': ' + (s.found === 1 ? '1 event' : s.found + ' events') + ' found.' + (s.asked ? ' On the list for the next read.' : '')
            : kind === 'sheet' ? 'We read it once a day.' : 'We read it at the next queue run, usually within a day, and again once a week.';
          part.appendChild(el('p', 'claim-status ' + (s.ok < 0 || s.state === 'closed' || s.state === 'gone' || s.state === 'columns' ? 'declined' : s.ok === 0 ? 'pending' : 'ok'), st));
          var probs = (s.bad || []).map(function (x) { return 'Row ' + x.row + (x.t ? ' (' + x.t + ')' : '') + ', ' + x.cell + ': ' + x.why + '.'; }).concat((s.left || []).map(function (x) { return (x.t ? '“' + x.t + '”: ' : '') + x.why + '.'; }));
          if (probs.length) {
            part.appendChild(el('p', 'hint', kind === 'sheet' ? 'Rows we didn’t take, and why. Fix them in the sheet and check again:' : 'What we left out, and why:'));
            var ul = el('ul', 'ev-src-left'); probs.forEach(function (t) { ul.appendChild(el('li', null, t)); }); part.appendChild(ul);
          }
          var acts = el('div', 'actions');
          if (s.ok === 1 && s.check) { var ck = btn('btn', kind === 'sheet' ? 'Check my sheet now' : 'Check my page now'); ck.addEventListener('click', function () { ck.disabled = true; pushStep('import_check_' + kind); call('event_source_check', { listing: c.listing, kind: kind }).then(evAfter(kind === 'sheet' ? 'Your sheet is read. What we found is under Events.' : 'It’s on the list for the next queue run, usually within a day.')); }); acts.appendChild(ck); }
          var rm = btn('btn', 'Stop reading it'); twoTap(rm, 'Tap again to stop', function () { pushStep('import_stop_' + kind); call('event_source', { listing: c.listing, kind: kind, url: '' }).then(evAfter('We won’t read your ' + word + ' any more. Your approved events stay up.')); }); acts.appendChild(rm);
          part.appendChild(acts);
        } else {
          if (kind === 'sheet') {
            var ol = el('ol', 'ev-src-steps');
            var l1 = el('li', null, 'Make a copy of '), t1 = el('a', null, 'our template'); t1.href = E.sheet; t1.target = '_blank'; t1.rel = 'noopener'; l1.appendChild(t1); l1.appendChild(document.createTextNode(' (File, then Make a copy).')); ol.appendChild(l1);
            ol.appendChild(el('li', null, 'Fill in a row for each event. Every cell is needed, and the link has to open a page that shows the event’s date.'));
            ol.appendChild(el('li', null, 'Press Share and set it to “Anyone with the link: Viewer”.'));
            ol.appendChild(el('li', null, 'Paste its link here.'));
            part.appendChild(ol);
          } else part.appendChild(el('p', 'hint', 'A page anyone can open that lists your events. On your own website we read it at the next queue run; on another site (Eventbrite, say) a person says yes first. We read it again once a week.'));
          var f = el('form', 'g-form ev-src-form'), inp = field(f, 'es-' + kind + '-' + key, kind === 'sheet' ? 'The sheet’s link' : 'Your events page', 'input', { type: 'url', maxLength: 500, placeholder: kind === 'sheet' ? 'https://docs.google.com/spreadsheets/d/…' : 'https://' });
          var fs = el('p', 'g-status'); fs.setAttribute('aria-live', 'polite'); f.appendChild(fs);
          var go = el('button', 'btn primary', kind === 'sheet' ? 'Read my sheet' : 'Read my page'); go.type = 'submit'; var fa = el('div', 'actions'); fa.appendChild(go); f.appendChild(fa);
          f.addEventListener('submit', function (e) {
            e.preventDefault(); go.disabled = true; fs.className = 'g-status'; fs.textContent = kind === 'sheet' ? 'Reading it…' : 'Checking it…';
            call('event_source', { listing: c.listing, kind: kind, url: inp.value.trim() }).then(function (r) {
              go.disabled = false;
              if (!r.ok) { fs.textContent = r.message; fs.className = 'g-status bad'; inp.focus(); return; }
              pushStep('import_' + kind + '_set'); said = kind === 'sheet' ? 'Your sheet is read. What we found is under Events, waiting for your OK.' : 'Thanks. We read your page at the next queue run, usually within a day, and email you what we find.'; saidBad = false; cClaims = r.claims || cClaims; render();
            });
          });
          part.appendChild(f);
        }
        return part;
      };
      wrap.appendChild(one('page'));
      if (E.sheet || S.sheet) wrap.appendChild(one('sheet'));
      return wrap;
    };

    // one listing the account holds: its status, a change to send, a photo
    // lp: the managers page opening on the listing (step M3, while "listingPage" is on): the band above says the name and
    // where the claim stands, and the same tools go into the parts of one page (lpFinish()) in place of tabs.
    var claimItem = function (c, lp) {
      var item = el('div', 'claim' + (lp ? ' lp' : ''));
      if (lp) item.setAttribute('data-listing', c.listing);
      else {
        var nameH = el('h3', null, c.name); item.appendChild(nameH);
        if (c.premium && c.status === 'ok' && !c.gone) { nameH.appendChild(document.createTextNode(' ')); nameH.appendChild(el('span', 'pm-tease-tag pm-on', 'Premium')); }
        item.appendChild(el('p', 'claim-status ' + c.status, STATUS[c.status] || c.status));
      }
      if (c.status === 'pending') item.appendChild(el('p', 'hint', 'This listing’s website is one many people share, so a person checks the claim. You’ll get an email either way.'));
      if (c.status === 'declined') item.appendChild(el('p', 'hint', 'We couldn’t confirm this one. Reply to the email we sent if that looks wrong.'));
      if (c.gone) item.appendChild(el('p', 'hint', 'This listing has been taken off the site.'));
      // An update the queue run read into the listing's fields, waiting for a yes (step M1): at the top, before the tabs.
      if (c.status === 'ok' && !c.gone && c.readings && c.readings.length) c.readings.forEach(function (rd) {
        var rbI = el('div', 'claim-readback'); rbI.id = 'reading-' + rd.id;
        rbI.appendChild(el('h4', null, 'Check how we read your update'));
        rbI.appendChild(el('p', 'hint', 'Nothing has changed on your listing yet. “That’s right” puts it on; “Not quite” opens your update again to fix it.'));
        rbI.appendChild(rbTable(rd));
        var rbA = el('div', 'actions'), rbY = btn('btn primary', 'That’s right'), rbN = btn('btn', 'Not quite');
        [[rbY, 'yes'], [rbN, 'no']].forEach(function (b) {
          b[0].addEventListener('click', function () {
            rbY.disabled = true; rbN.disabled = true;
            rbAnswer({ id: rd.id, a: b[1] }, function (text, bad) { said = text; saidBad = bad; reload().then(render); });
          });
        });
        rbA.appendChild(rbY); rbA.appendChild(rbN); rbI.appendChild(rbA);
        item.appendChild(rbI);
      });
      if (c.status === 'ok' && !c.gone) {
        var view = el('a', 'btn', 'See the listing');
        view.href = c.listing.charAt(0) === 'p' ? page('programs/' + c.listing.slice(2) + '/') : page('summer-camps/' + c.listing.slice(2) + '/');
        // The listing's tools are on tabs, so the box is one screen and not six. Each tab is a plain box that the
        // parts below are put into; a tab with nothing in it is left out.
        var T = { over: el('div'), update: el('div'), photos: el('div'), words: el('div'), events: el('div'), word: el('div'), sponsor: el('div'), premium: el('div') };
        // On tabs, families asking, the space question, school closings and billing are on the Overview tab; on the
        // listing's page each has a place of its own: its part, the last row of "What now?", "Days, hours and price"
        // and the foot.
        if (lp) { T.lp = true; T.asking = el('div'); T.space = el('div'); T.closures = el('div'); T.bill = el('div'); }
        else { T.asking = T.over; T.space = T.over; T.closures = T.over; T.bill = T.over; }
        var finish = function () {
          if (lp) { if (!c.premium) lpSpots(T, c); return lpFinish(item, c, T); }   // what premium would add, last in the parts it extends (step M4)
          var tabs = [['over', 'Overview'], ['update', 'Update'], ['photos', c.premium ? 'Photos & logo' : 'Photo'], ['words', 'Words & offer'], ['events', 'Events'], ['word', 'Spread the word'], ['sponsor', 'Sponsored tile'], ['premium', 'Premium']]
            .filter(function (t) { return T[t[0]].firstChild; }).map(function (t) { return [t[0], t[1], T[t[0]]]; });
          item.appendChild(tabset(c.name, tabs, tabOf[c.listing], function (id) { tabOf[c.listing] = id; pushStep('tab_' + id); }));
          return dropBtn(item, c);
        };
        // your listing this month: how often it was opened, followed, planned and asked about. Numbers, never people.
        if (c.stats) {
          var st = c.stats, stBox = el('div', 'claim-stats'), day0 = function (iso) { var d = new Date(iso + 'T12:00:00Z'); return isNaN(d) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }); };
          var young = !st.since || st.since > st.from;   // counting began inside the last 30 days
          stBox.appendChild(el('h4', null, young ? 'Your listing so far' : 'Your listing, last 30 days'));
          var tiles = el('div', 'claim-nums');
          [['view', 'time your listing was opened', 'times your listing was opened'], ['signup', 'click to sign up', 'clicks to sign up'], ['site', 'click to your website', 'clicks to your website'], ['plan', 'time it was put on a family’s plan', 'times it was put on a family’s plan'], ['email', 'person asked for its emails', 'people asked for its emails']].concat(c.requests ? [['request', 'family asked about pickup', 'families asked about pickup']] : []).forEach(function (t) {
            var tile = el('div', 'claim-num');
            tile.appendChild(el('b', null, String(st.now[t[0]] || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ',')));
            tile.appendChild(el('span', null, st.now[t[0]] === 1 ? t[1] : t[2]));
            if (st.full) tile.appendChild(el('small', null, (st.prev[t[0]] || 0) + ' in the 30 days before'));
            tiles.appendChild(tile);
          });
          stBox.appendChild(tiles);
          var max = Math.max.apply(null, st.views.concat(1)), ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
          svg.setAttribute('viewBox', '0 0 300 44'); svg.setAttribute('class', 'claim-spark'); svg.setAttribute('role', 'img'); svg.setAttribute('preserveAspectRatio', 'none');
          svg.setAttribute('aria-label', 'Times the listing was opened, day by day for 30 days. Busiest day: ' + max + '.');
          st.views.forEach(function (v, i) { var r = document.createElementNS(ns, 'rect'), h = v ? Math.max(3, Math.round(v / max * 40)) : 1; r.setAttribute('x', String(i * 10 + 1)); r.setAttribute('y', String(44 - h)); r.setAttribute('width', '8'); r.setAttribute('height', String(h)); r.setAttribute('rx', '2'); if (!v) r.setAttribute('class', 'nil'); svg.appendChild(r); });
          stBox.appendChild(svg);
          stBox.appendChild(el('p', 'hint', 'Opened, day by day, ' + day0(st.from) + ' to today.' + (st.since ? ' Counting began ' + day0(st.since) + '.' : ' Counting has just begun.') + ' These are numbers only: nothing about who visited. Your own visits while you’re signed in aren’t counted.'));
          T.over.appendChild(stBox);
        }
        // families asking (Phase 14): how many households asked whether it picks up from their school, by school, and
        // the answer given. A count, never who. Each school has three answers: adding the school (the listing's own
        // pickup field, on the Update tab), or one of two fixed words the families are told. On the listing's page it is
        // a part of its own, shown while anyone has asked. Families waiting to hear about space (step C3) come first in
        // it, as one number: the answer to them is "Is there space right now?", so the button goes there.
        var spN = c.spots ? c.spots.n : 0;
        if ((c.requests && (!lp || c.requests.length)) || spN) {
          var rqBox = el('div', 'claim-req'); rqBox.id = 'asking-' + c.listing.replace(/[^a-z0-9]/g, '-');
          rqBox.appendChild(el('h4', null, 'Families asking'));
          if (spN) {
            var wtBox = el('div', 'claim-spots'), wtP = el('p'), bits = [];
            wtP.appendChild(el('b', null, 'About space: ')); wtP.appendChild(document.createTextNode((spN === 1 ? '1 family.' : spN + ' families.')));
            if (c.spots.spot) bits.push(c.spots.spot + (c.spots.spot === 1 ? ' wants' : ' want') + ' to hear when a spot opens'); if (c.spots.space) bits.push(c.spots.space + ' asked whether there’s any');
            wtBox.appendChild(wtP);
            wtBox.appendChild(el('p', 'hint', (c.space && c.space.s === 'open' ? 'You said “Spots open”, so they’re told shortly.' : bits.join(', and ') + '. ' + (c.space ? 'When you have a spot, say “Spots open” and they’re told, once.' : 'Say whether there’s space and they’re told what you say, once.')) + ' You see how many, never who.'));
            if (!(c.space && c.space.s === 'open')) {
              var wtA = el('div', 'actions'), wtB = btn('kid', c.space ? 'Change what your listing says' : 'Say if there’s space');
              wtB.addEventListener('click', function () { pushStep('ask_space'); goPart(item, c, 'space', '.claim-space button'); });
              wtA.appendChild(wtB); wtBox.appendChild(wtA);
            }
            rqBox.appendChild(wtBox);
          }
          if (c.requests && (c.requests.length || !spN)) rqBox.appendChild(el('p', 'hint', c.requests.length ? 'Families who asked whether you pick up from their school. You see how many, never who, and each family is told what you answer.' : 'When a family asks whether you pick up from their school, the count shows here, school by school. You never see who asked, and each family is told what you answer.'));
          var openPickup = function (sid) {   // "We pick up there now": the listing's own pickup schools, with this one picked
            goPart(item, c, 'dates');
            var sel = document.getElementById('lf-pick-' + c.listing);
            if (!sel) { var other = document.getElementById('ce-' + c.listing); if (other) { other.focus(); } return; }
            Array.prototype.forEach.call(sel.options, function (o) { if (o.value === sid) o.selected = true; });
            sel.focus(); if (sel.scrollIntoView) sel.scrollIntoView({ block: 'center' });
            pushStep('ask_pickup_now');
          };
          if (c.requests && c.requests.length) {
            var rul = el('ul');
            c.requests.forEach(function (r) {
              var li = el('li'), head = el('p');
              head.appendChild(el('b', null, 'Pickup from ' + r.sn + ': '));
              head.appendChild(document.createTextNode(r.n ? (r.n === 1 ? '1 family.' : r.n + ' families.') : 'nobody waiting now.'));
              li.appendChild(head);
              if (r.answer) li.appendChild(el('p', 'hint', (r.answer.a === 'looking' ? 'You said you’re looking into it.' : 'You said not this year.') + (r.n ? ' The families who asked are told the next morning' + (r.answer.a === 'looking' ? ', and again if you add the school.' : '.') : '')));
              var acts = el('div', 'actions');
              var now = btn('kid', 'We pick up there now'); now.addEventListener('click', function () { openPickup(r.school); });
              acts.appendChild(now);
              [['looking', 'We’re looking into it'], ['no', 'Not this year']].forEach(function (o) {
                var b = btn('kid', o[1]); var on = !!(r.answer && r.answer.a === o[0]); b.setAttribute('aria-pressed', String(on));
                b.addEventListener('click', function () {
                  b.disabled = true;
                  call('request_answer', { listing: c.listing, kind: r.kind, school: r.school, answer: on ? '' : o[0] }).then(function (x) {
                    if (!x.ok) { b.disabled = false; said = x.message || 'That didn’t save. Try again.'; saidBad = true; render(); return; }
                    pushStep('ask_' + (on ? 'answer_cleared' : o[0])); cClaims = x.claims || cClaims;
                    said = on ? 'Answer taken back.' : 'Saved. The families who asked about ' + r.sn + ' are told tomorrow morning.'; saidBad = false; render();
                  });
                });
                acts.appendChild(b);
              });
              li.appendChild(acts); rul.appendChild(li);
            });
            rqBox.appendChild(rul);
          }
          T.asking.appendChild(rqBox);
        }
        // is there space: one of three words, on the listing straight away, and off again after a month
        var spBox = el('div', 'claim-space');
        spBox.appendChild(el('h4', null, 'Is there space right now?'));
        var spNow = c.space ? c.space.s : '';
        var spRow = el('div', 'actions'), spSay = el('p', 'hint');
        spSay.textContent = c.space ? 'Showing on your listing since ' + shortDate(c.space.t) + '. It comes down after 30 days unless you set it again.'
          : lp && c.spaceOut ? 'Your last answer ran out on ' + shortDate(c.spaceOut) + ', so parents don’t see one now. Set it again and it stays up for 30 days.'
          : 'Parents see this on your listing straight away. It comes down after 30 days unless you set it again, so it never goes stale.';
        [['open', 'Spots open'], ['waitlist', 'Waitlist'], ['full', 'Full'], ['', 'Don’t show']].forEach(function (o) {
          var b = btn('kid', o[1]); b.setAttribute('aria-pressed', String(spNow === o[0]));
          b.addEventListener('click', function () {
            call('space_set', { listing: c.listing, state: o[0] }).then(function (r) {
              if (!r.ok) { spSay.textContent = r.message || 'That didn’t save. Try again.'; return; }
              pushStep('space_' + (o[0] || 'cleared')); cClaims = r.claims || cClaims;
              // who that answers (step C3): everyone waiting for a spot, or the ones who asked whether there's any
              var told = !c.spots || !o[0] ? 0 : o[0] === 'open' ? c.spots.n : c.spots.space;
              said = told ? 'Saved. We’ll tell the ' + (told === 1 ? 'family' : told + ' families') + ' who asked, about ten minutes from now (or in the morning, if it’s late).' : ''; saidBad = false; render();
            });
          });
          spRow.appendChild(b);
        });
        spBox.appendChild(spRow); spBox.appendChild(spSay);
        T.space.appendChild(spBox);
        // School closings (step P8): what the program usually does when schools close and on an early dismissal. Fixed
        // answers, on the listing at once; when the District closes, families see them until the program answers the
        // day's roll call.
        if (c.closure && claimsBox.getAttribute('data-closures') === '1') {
          var clBox = el('div', 'claim-space claim-closure');
          clBox.appendChild(el('h4', null, 'When schools close'));
          clBox.appendChild(el('p', 'hint', 'When the District closes schools, opens late or dismisses early, families check which programs are open. Say what you usually do and it shows on your listing now. On the day, we email you to ask, with three one-tap answers.'));
          var clSay = el('p', 'hint'); clSay.setAttribute('aria-live', 'polite');
          var clSet = function (which, value) {
            var body = { listing: c.listing, closed: which === 'closed' ? value : c.closure.c, early: which === 'early' ? value : c.closure.e };
            call('closure_policy', body).then(function (r) {
              if (!r.ok) { clSay.textContent = r.message || 'That didn’t save. Try again.'; return; }
              pushStep('closure_' + which); cClaims = r.claims || cClaims; said = ''; render();
            });
          };
          [['closed', 'When schools close', [['closed', 'Closed'], ['allday', 'Open all day'], ['normal', 'Open normal hours'], ['varies', 'Decided each time']], c.closure.c],
           ['early', 'On an early dismissal', [['early', 'We pick up at the early time'], ['usual', 'We open at the usual time'], ['ask', 'Ask us']], c.closure.e]].forEach(function (q) {
            clBox.appendChild(el('p', 'claim-closure-q', q[1]));
            var row = el('div', 'actions');
            q[2].concat([['', 'Don’t show']]).forEach(function (o) {
              var b = btn('kid', o[1]); b.setAttribute('aria-pressed', String(q[3] === o[0]));
              b.addEventListener('click', function () { clSet(q[0], o[0]); });
              row.appendChild(b);
            });
            clBox.appendChild(row);
          });
          if (c.closure.t) clSay.textContent = 'Showing on your listing since ' + shortDate(c.closure.t) + '.';
          clBox.appendChild(clSay);
          T.closures.appendChild(clBox);
        }
        // the line for their own families (step P9b, while "shareKit" is on: the page carries the camps whose place is on
        // their program's page): ready to paste, with the listing's link tagged as shared by the program
        if (KIT) {
          var kBox = el('div', 'claim-kit'), kUrl = '';
          try { kUrl = new URL(ROOT + (KIT[c.listing] || (c.listing.charAt(0) === 'c' ? 'summer-camps/' : 'programs/') + c.listing.slice(2) + '/?utm_source=provider'), location.href).href; } catch (e) { kUrl = ''; }
          kBox.appendChild(el('h4', null, 'A line for your families'));
          kBox.appendChild(el('p', 'hint', 'Paste it into your next email or newsletter. Families who follow your listing get your sign-up dates by email, so you don’t have to chase them.'));
          if ((c.next || []).indexOf('date') > -1) kBox.appendChild(el('p', 'hint claim-kit-date', 'No sign-up date is on your listing yet. Add one first, so there’s something for them to find.'));
          var kText = el('textarea', 'claim-kit-line'); kText.readOnly = true; kText.rows = 5; kText.value = 'Our sign-up dates and reminders are on our Philly After School page: ' + kUrl;
          kText.setAttribute('aria-label', 'A line for ' + c.name + '’s families'); kText.addEventListener('focus', function () { kText.select(); });
          var kAct = el('div', 'actions'), kBtn = btn('btn', 'Copy the line'), kSay = el('span', 'hint'); kSay.setAttribute('aria-live', 'polite');
          kBtn.addEventListener('click', function () {
            var no = function () { kText.focus(); kText.select(); kSay.textContent = 'Couldn’t copy here. The line is selected: copy it from the box.'; };
            var ok = function () { kSay.textContent = 'Copied. Paste it into an email or a newsletter to your families.'; pushStep('kit_line'); };
            if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(kText.value).then(ok, no); else no();
          });
          kAct.appendChild(kBtn); kAct.appendChild(kSay); kBox.appendChild(kText); kBox.appendChild(kAct);
          if (kUrl) T.word.appendChild(kBox);
        }
        // asking their own families for a review: a link that opens the form with the program already chosen
        if (c.listing.charAt(0) === 'p') {
          var askBox = el('div', 'claim-ask');
          askBox.appendChild(el('h4', null, 'Ask your families for a review'));
          askBox.appendChild(el('p', 'hint', 'Reviews are what parents read first. This link opens the review form with ' + c.name + ' already chosen. Send it to every family, not only the ones you expect to be happy. Each review is read before it’s posted, and a program can’t review itself.'));
          var askUrl = ''; try { askUrl = new URL(page('review/') + '?program=' + encodeURIComponent(c.listing.slice(2)), location.href).href; } catch (e) { askUrl = ''; }
          var askIn = el('input', 'rv-link'); askIn.type = 'text'; askIn.readOnly = true; askIn.value = askUrl; askIn.setAttribute('aria-label', 'Review link for ' + c.name); askIn.addEventListener('focus', function () { askIn.select(); });
          var askMsg = 'We’re listed on Philly After School, a free site Philadelphia parents use to find after-school programs. If your child comes to ' + c.name + ', a short review helps other families find us. It takes about two minutes: ' + askUrl;
          var askSay = el('span', 'hint'); askSay.setAttribute('aria-live', 'polite');
          var copyIt = function (text, done) {
            var ok = function () { askSay.textContent = done; }, no = function () { askIn.focus(); askIn.select(); askSay.textContent = 'Couldn’t copy here. The link is selected: copy it from the box.'; };
            if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, no); else no();
          };
          var askActs = el('div', 'actions'), askLink = btn('btn', 'Copy the link'), askText = btn('btn', 'Copy a message to send');
          askLink.addEventListener('click', function () { copyIt(askUrl, 'Link copied.'); });
          askText.addEventListener('click', function () { copyIt(askMsg, 'Message copied. Paste it into an email or a text to your families.'); });
          askActs.appendChild(askLink); askActs.appendChild(askText); askActs.appendChild(askSay);
          askBox.appendChild(askIn); askBox.appendChild(askActs);
          if (askUrl) T.word.appendChild(askBox);
          // a badge for their own website: it links to the listing, so families on their site find its dates and reviews here
          var bPage = '', bSrc = '';
          try { bPage = new URL(view.href, location.href).href.split('#')[0].split('?')[0]; bSrc = new URL(page('badge.svg'), location.href).href; } catch (e) { bPage = ''; }
          if (bPage && bSrc) {
            var bBox = el('div', 'claim-ask claim-badge');
            bBox.appendChild(el('h4', null, 'Put a badge on your website'));
            bBox.appendChild(el('p', 'hint', 'It links to your listing here, so families already on your site can find your dates, your reviews and whether you have space. It’s free with every claimed listing.'));
            var bRow = el('div', 'pm-badge'), bImg = el('img'); bImg.src = bSrc; bImg.alt = 'Find us on Philly After School'; bImg.width = 240; bImg.height = 72; bRow.appendChild(bImg);
            var snippet = '<a href="' + bPage + '"><img src="' + bSrc + '" alt="' + c.name.replace(/[<>"&]/g, '') + ' on Philly After School" width="240" height="72"></a>';
            var plain = '<a href="' + bPage + '">' + c.name.replace(/[<>&]/g, '') + ' on Philly After School</a>';
            var code = el('textarea', 'pm-code'); code.readOnly = true; code.rows = 4; code.value = snippet; code.setAttribute('aria-label', 'Code for the badge'); code.addEventListener('focus', function () { code.select(); });
            var bAct = el('div', 'actions'), bCopy = btn('btn', 'Copy the badge code'), bText = btn('btn', 'Copy a plain link instead'), bSay = el('span', 'hint'); bSay.setAttribute('aria-live', 'polite');
            var bPut = function (text, done) {
              var no = function () { code.value = text; code.focus(); code.select(); bSay.textContent = 'Couldn’t copy here. The code is selected: copy it from the box.'; };
              if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { bSay.textContent = done; }, no); else no();
            };
            bCopy.addEventListener('click', function () { code.value = snippet; bPut(snippet, 'Copied. Paste it into your website where you want the badge.'); });
            bText.addEventListener('click', function () { code.value = plain; bPut(plain, 'Copied. Paste it into your website: it shows as a line of text that links to your listing.'); });
            bAct.appendChild(bCopy); bAct.appendChild(bText); bAct.appendChild(bSay);
            bBox.appendChild(bRow); bBox.appendChild(code); bBox.appendChild(bAct);
            T.word.appendChild(bBox);
          }
        }
        // the listing's own fields: days, hours, cost, grades and pickup schools, set by the manager (listing_fields).
        // From a claim made with an address at the program's own website they publish without a person reading them.
        if (c.fields && !c.fields.camp) T.update.appendChild(fieldsForm(c));
        // step M2's fields: weekend classes, sign-up dates, the sign-up link, next term and the day-off camp dates on a
        // program; a camp's own weeks, hours, care, price and sign-up dates (moreForms)
        if (c.fields) moreForms(c).forEach(function (x) { T.update.appendChild(x); });
        // on the listing's page, what the program does when schools close comes next in "Days, hours and price"
        if (lp && T.closures.firstChild) T.update.appendChild(T.closures);
        // a change: dates, cost, hours, anything else
        var form = el('form', 'g-form claim-edit');
        form.appendChild(el('h4', null, 'Send an update'));
        form.appendChild(el('p', 'hint', 'Fill in only what has changed.'));
        var fd = field(form, 'cd-' + c.listing, 'Dates', 'textarea', { rows: 2, maxLength: 700, placeholder: 'Sign-ups open November 3. Winter term runs January 5 to March 20.' });
        var fc = field(form, 'cc-' + c.listing, 'Cost', 'input', { type: 'text', maxLength: 300, placeholder: '$420 a month for five days' });
        var fh = field(form, 'ch-' + c.listing, 'Days and hours', 'input', { type: 'text', maxLength: 300, placeholder: 'Monday to Friday, dismissal to 6:30 pm' });
        var fo = field(form, 'ce-' + c.listing, 'Anything else', 'textarea', { rows: 3, maxLength: 1500, placeholder: 'Grades, pickup schools, how to register, what the listing gets wrong.' });
        var li = field(form, 'cl-' + c.listing, 'A page on your website that shows it (optional)', 'input', { type: 'url', maxLength: 300, placeholder: 'https://' });
        form.appendChild(el('p', 'hint', c.readBack ? 'We read it into your listing and email you to check it, usually within a day.' : 'A person reads this and updates the listing, usually within a few days. You’ll get an email when it’s published.'));
        // "Not quite" on a reading: the manager's own lines back in the boxes they came from, to fix and send again.
        var fix = rbFix(c.listing);
        if (fix && typeof fix.body === 'string') {
          var parts0 = { Dates: fd, Cost: fc, 'Days and hours': fh, Other: fo }, cur = null;
          fix.body.split('\n').forEach(function (line) {
            var m = /^(Dates|Cost|Days and hours|Other): ?(.*)$/.exec(line);
            if (m) { cur = parts0[m[1]]; cur.value = m[2]; } else if (cur) cur.value += '\n' + line; else { cur = fo; fo.value = line; }
          });
          form.insertBefore(el('p', 'g-status', 'Your update, as you sent it: fix what we got wrong and send it again.'), form.children[1]);
        }
        var fs2 = el('p', 'g-status'); fs2.setAttribute('aria-live', 'polite'); form.appendChild(fs2);
        var sb = el('button', 'btn primary', 'Send the update'); sb.type = 'submit';
        var fa2 = el('div', 'actions'); fa2.appendChild(sb); form.appendChild(fa2);
        if (!lp) { var seeRow = el('div', 'actions claim-see'); seeRow.appendChild(view); item.appendChild(seeRow); }   // on the listing's page the band links to it
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var parts = [['Dates', fd.value], ['Cost', fc.value], ['Days and hours', fh.value], ['Other', fo.value]].filter(function (x) { return x[1].replace(/\s+/g, '') !== ''; });
          if (!parts.length) { fs2.textContent = 'Fill in at least one box.'; fs2.className = 'g-status bad'; return; }
          sb.disabled = true;
          call('edit_add', { listing: c.listing, body: parts.map(function (x) { return x[0] + ': ' + x[1].replace(/^\s+|\s+$/g, ''); }).join('\n'), link: li.value.trim() }).then(function (r) {
            sb.disabled = false;
            if (!r.ok) { fs2.textContent = r.message; fs2.className = 'g-status bad'; return; }
            said = c.readBack ? 'Sent. We’ll read it into ' + c.name + '’s listing and email you to check it, usually within a day.' : 'Sent. We’ll email you when the update to ' + c.name + ' is published.'; saidBad = false;
            if (rbFix(c.listing)) sset('pas-rb-fix', null);
            pushStep('change_sent');
            cClaims = r.claims || []; render();
          });
        });
        // On the listing's page "Send an update" is a long form: it opens inside its part when asked for, by its button,
        // by "Not quite" on a reading (the lines come back in it), or by a "What now?" button that needs a box in it.
        if (lp) {
          var foldOpen = !!(lpFold[c.listing] || (fix && typeof fix.body === 'string'));
          var fold = el('div', 'lp-fold' + (foldOpen ? ' is-open' : '')), fb = btn('btn', 'Send an update');
          form.id = 'lp-update-' + moreSlug(c); fb.setAttribute('aria-expanded', String(foldOpen)); fb.setAttribute('aria-controls', form.id);
          form.hidden = !foldOpen;
          fb.addEventListener('click', function () { var open = form.hidden; lpFold[c.listing] = open; lpUnfold(fold, open); if (open) fd.focus(); });
          fold.appendChild(el('p', 'hint', 'For anything the boxes above don’t hold: a change in your own words, which we read into your listing.'));
          fold.appendChild(fb); fold.appendChild(form);
          T.update.appendChild(fold);
        } else T.update.appendChild(form);
        if (c.edits && c.edits.length) {
          var ul = el('ul', 'g-list claim-edits');
          c.edits.forEach(function (x) {
            var li2 = el('li');
            li2.appendChild(el('span', 'claim-status ' + (x.status === 'done' ? 'ok' : x.status === 'declined' ? 'declined' : 'pending'), (x.state || EDIT[x.status] || x.status) + (when(x.created) ? ' · sent ' + when(x.created) : '')));
            li2.appendChild(el('span', 'claim-body', x.body.length > 260 ? x.body.slice(0, 260) + '…' : x.body));
            ul.appendChild(li2);
          });
          T.update.appendChild(el('h4', null, 'What you’ve sent')); T.update.appendChild(ul);
        }
        if (c.events) eventTools(T.events, c, lp);   // while the events switch is on (step B1)
        // a premium listing's tile on the Sponsored page, while that page is on (step P7)
        if (c.sponsor) sponsorTools(T.sponsor, c);
        // a premium listing has its own tools: photos, a logo, its own words, an offer line, fuller numbers, and a flyer
        if (c.premium) { premiumTools(T, c, view.href); return finish(); }
        if (!lp) premiumTease(T.premium, c, lp);   // (on the listing's page, premium shows inside the parts: lpSpots())
        // the photo: a paid extra, so the form is there only when photos are switched on
        if (claimsBox.getAttribute('data-photos') !== '1') return finish();
        var pf = el('form', 'g-form claim-photo');
        pf.appendChild(el('h4', null, 'Your photo'));
        if (c.photoLive) {
          var live = el('img', 'claim-photo-now'); live.alt = ''; live.src = API + '?action=photo&l=' + encodeURIComponent(c.listing) + '&v=' + c.photoLive; pf.appendChild(live);
          pf.appendChild(el('p', 'claim-status ok', 'On your listing'));
        }
        if (c.photo && c.photo.status === 'new') pf.appendChild(el('p', 'claim-status pending', c.photoLive ? 'A newer photo is waiting to be approved' : 'Your photo is waiting to be approved'));
        pf.appendChild(el('p', 'hint', 'One picture of your space or an activity, shown at the top of your listing once a person has approved it. It is shrunk on your device before it’s sent.'));
        var pick = field(pf, 'cp-' + c.listing, c.photoLive || c.photo ? 'Choose a different photo' : 'Choose a photo', 'input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/*' });
        var prev = el('img', 'claim-photo-now'); prev.alt = ''; prev.hidden = true; pf.appendChild(prev);
        var alt = field(pf, 'ca-' + c.listing, 'Describe it in a few words', 'input', { type: 'text', maxLength: 160, placeholder: 'Children building a robot at a workbench' });
        var okRow = el('label', 'check');
        var ok = el('input'); ok.type = 'checkbox'; okRow.appendChild(ok);
        okRow.appendChild(document.createTextNode(' I have the right to use this photo, and permission from the families of any children in it.'));
        pf.appendChild(okRow);
        var agreeRow = el('label', 'check'), agree = el('input'); agree.type = 'checkbox'; agreeRow.appendChild(agree);
        agreeRow.appendChild(document.createTextNode(' Everyone shown, or their parent, has agreed to this photo being public.'));
        pf.appendChild(agreeRow);
        var ps = el('p', 'g-status'); ps.setAttribute('aria-live', 'polite'); pf.appendChild(ps);
        var pa = el('div', 'actions');
        var pb = el('button', 'btn primary', 'Send the photo'); pb.type = 'submit'; pa.appendChild(pb);
        if (c.photoLive || c.photo) {
          var rm = btn('btn', 'Remove my photo');
          twoTap(rm, 'Tap again to remove it', function () { call('photo_drop', { listing: c.listing }).then(function (r) { if (r.ok) { cClaims = r.claims || []; said = 'Your photo is off ' + c.name + '.'; saidBad = false; } else { said = r.message; saidBad = true; } render(); }); });
          pa.appendChild(rm);
        }
        pf.appendChild(pa);
        var ready = null;
        pick.addEventListener('change', function () {
          ready = null; prev.hidden = true; ps.textContent = ''; ps.className = 'g-status';
          if (!pick.files || !pick.files[0]) return;
          ps.textContent = 'Getting the photo ready…';
          shrink(pick.files[0], function (out, err) {
            if (!out) { ps.textContent = err; ps.className = 'g-status bad'; return; }
            ready = out; prev.src = out.data; prev.hidden = false; ps.textContent = '';
          });
        });
        pf.addEventListener('submit', function (e) {
          e.preventDefault();
          if (!ready) { ps.textContent = 'Choose a photo first.'; ps.className = 'g-status bad'; return; }
          if (alt.value.replace(/\s+/g, ' ').replace(/^ | $/g, '').length < 8) { ps.textContent = 'Describe the photo in a few words, for people who can’t see it.'; ps.className = 'g-status bad'; return; }
          if (!ok.checked) { ps.textContent = 'Tick the box to say you have the right to use this photo.'; ps.className = 'g-status bad'; return; }
          if (!agree.checked) { ps.textContent = 'Tick the box to say everyone shown, or their parent, has agreed to it being public.'; ps.className = 'g-status bad'; return; }
          pb.disabled = true; ps.className = 'g-status'; ps.textContent = 'Sending…';
          call('photo_add', { listing: c.listing, alt: alt.value, permission: true, consent: true, data: ready.data.slice(ready.data.indexOf(',') + 1) }).then(function (r) {
            pb.disabled = false;
            if (!r.ok) { ps.textContent = r.message; ps.className = 'g-status bad'; return; }
            said = 'Photo sent. It goes on ' + c.name + ' once it’s been checked, and we’ll email you.'; saidBad = false;
            pushStep('photo_sent');
            cClaims = r.claims || []; render();
          });
        });
        T.photos.appendChild(pf);
        return finish();
      }
      return lp ? lpFinish(item, c, null) : dropBtn(item, c);
    };
    // ----- a listing that isn't premium: what premium would add, on a tab of its own -----
    // Shown only once the premium page is open to everyone. The tab is always there and never in the way, so there is
    // nothing to dismiss: it leads with the listing's own number and lists what would be added.
    var PM_FROM = claimsBox.getAttribute('data-pm-from') || '';
    var tabOf = {};   // the tab open in each listing's box, kept while the page redraws

    // ----- the managers page opening on the listing (step M3, while "listingPage" is on) -----
    // One listing at a time. The band at the top of the page has its name, where the claim stands and "See your public
    // page", with the other listings' names as buttons under it. Then what needs doing ("What now?": up to three things
    // from the server's one list, mgr_next(), and the space question as its last row), then the listing's tools as parts
    // of one page in place of tabs, then the foot. On a computer the parts are open cards in one column; on a phone each
    // is a row with its name and where it stands, which opens in place. /managers/?l=<listing>#<part> opens that listing
    // and that part. Nothing here sells premium.
    var lpCur = '';      // the listing open; the last one opened is kept on the device ("pas-lp-open")
    var lpOpen = {};     // on a phone, the parts opened (listing + ':' + part)
    var lpFold = {};     // "Send an update" opened, by listing
    var lpWant = null;   // after the next draw: { listing, part, focus }, the part to open and the field to put the cursor in
    var lpUrl = { l: cq.l || '', part: (location.hash || '').replace(/^#/, ''), done: false };
    var lpPhone = window.matchMedia ? window.matchMedia('(max-width: 759px)') : { matches: false };
    if (lpPhone.addEventListener) lpPhone.addEventListener('change', function () { if (LP && !lfOn && cState === 'in' && cClaims.length) render(); });   // (in the frame, step M5, the stylesheet does it, and nothing typed is lost)
    // The parts in their order: id (the link's #part), name, and the tab whose counting step opening it sends
    // (pas_claim "tab_<tab>", so the reports carry on).
    var LP_PARTS = [['asking', 'Families asking', 'over'], ['events', 'Your events', 'events'], ['photos', 'Photos and words', 'photos'], ['dates', 'Days, hours and price', 'update'], ['numbers', 'Who’s looking', 'over'], ['share', 'Spread the word', 'word'], ['premium', 'Premium', 'premium']];
    var LP_TAB = { space: 'over' }; LP_PARTS.forEach(function (p) { LP_TAB[p[0]] = p[2]; });
    var LP_HASH = ['now', 'space', 'foot', 'look'].concat(LP_PARTS.map(function (p) { return p[0]; }));
    var lpHref = function (c) { return c.listing.charAt(0) === 'p' ? page('programs/' + c.listing.slice(2) + '/') : page('summer-camps/' + c.listing.slice(2) + '/'); };
    // "What now?": for each thing the server's list can hold, its sentence, its hint, its one button, and what the button
    // does (open the exact field, with the cursor in it). "space" is the last row and "update" is left out, since it
    // always matches; an id this page has no words for yet is passed over.
    var LP_NOW = {
      asks: function (c) {
        var a = (c.requests || []).filter(function (r) { return r.n > 0; }), n = 0; a.forEach(function (r) { n += r.n; });
        return [(n === 1 ? '1 family' : n + ' families') + ' asked about pickup' + (a.length === 1 ? ' from ' + a[0].sn : ', from ' + a.length + ' schools') + '.',
          'Say whether you pick up there now, are looking into it, or can’t this year. They’re told what you say, never who asked.', 'Answer them',
          function (item) { goPart(item, c, 'asking', '.claim-req li .actions button'); }];
      },
      spots: function (c) {   // (step C3)
        var n = c.spots ? c.spots.n : 0, who = n === 1 ? '1 family' : n + ' families';
        return c.space ? [who + (n === 1 ? ' is' : ' are') + ' waiting to hear about a spot.', 'When one opens, say “Spots open” and they’re told, once. You never see who asked.', 'Say if a spot opened',
          function (item) { goPart(item, c, 'space', '.claim-space button'); }]
          : [who + (n === 1 ? ' wants' : ' want') + ' to hear about space.', 'Your listing doesn’t say whether there is any. One tap answers them all, and you never see who asked.', 'Say if there’s space',
          function (item) { goPart(item, c, 'space', '.claim-space button'); }];
      },
      event: function (c) {
        var first = !(c.events && c.events.list && c.events.list.length);
        return [first ? 'Post your first event.' : 'Post your next event.', 'An open house, a free trial class, a show: it gets a page of its own and a line on your listing. Posting is free.', 'Post an event',
          function () { evDraft[c.listing] = { id: '', v: null }; lpWant = { listing: c.listing, part: 'events', focus: 'form.ev-form input' }; render(); }];
      },
      date: function (c) {
        return ['No sign-up date is on your listing.', 'Families who follow your listing are reminded about each date: the day before it, and the morning of it.', 'Add a date',
          function (item) { goPart(item, c, 'dates', 'form.more-dates input[type="date"]'); }];
      },
      review: function (c) {
        return ['Your listing has no reviews yet.', 'Reviews are what parents read first. Send your families the link to the review form, or a message you can copy.', 'Get the link',
          function (item) { goPart(item, c, 'share', 'input.rv-link'); }];
      }
    };
    // Where each part stands, on its row on a phone ("Your events: none yet").
    var lpNum = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
    var lpAsking = function (c) { var n = c.spots ? c.spots.n : 0; (c.requests || []).forEach(function (r) { n += r.n; }); return n; };   // families waiting: about pickup, and about space (step C3)
    var LP_SAY = {
      asking: function (c) { var n = lpAsking(c); return n ? (n === 1 ? '1 family waiting' : n + ' families waiting') : 'Answered'; },
      events: function (c) {
        var E = c.events; if (!E) return '';
        var up = E.list.filter(function (x) { return x.look !== 'past' && x.on && x.entry.status === 'live'; }).length, way = Math.max(0, E.used - up);
        var wait = (E.found || []).filter(function (x) { return x.look === 'ready' || x.look === 'look' || x.look === 'needs'; }).length;   // found on a page or a sheet (step B2)
        return (up ? up + ' up' + (way ? ', ' + way + ' on its way' : '') : way ? way + ' on its way' : 'none yet') + (wait ? ', ' + wait + ' waiting for your OK' : '');
      },
      photos: function (c) {
        if (c.premium) { var n = c.premium.photos.filter(function (x) { return x.kind === 'photo' && x.status === 'ok'; }).length; return n === 1 ? '1 photo on your listing' : n + ' photos on your listing'; }
        return c.photoLive ? 'a photo on your listing' : 'no photo yet';
      },
      dates: function (c) {
        var np = (c.fields && c.fields.np) || [], going = (c.edits || []).some(function (x) { return x.status === 'new' || x.status === 'pr' || x.status === 'sending'; });
        return np.length ? np.length + ' not posted yet' : going ? 'an update on its way' : 'change what’s different';
      },
      numbers: function (c) { var st = c.stats; if (!st) return ''; var n = st.now.view || 0; return 'opened ' + (n === 1 ? 'once' : lpNum(n) + ' times') + (!st.since || st.since > st.from ? ' so far' : ' in 30 days'); },
      share: function (c) { var p = c.listing.charAt(0) === 'p'; return KIT ? (p ? 'your line, review link and badge' : c.premium ? 'your line and flyer' : 'a line for your families') : p ? 'your review link and badge' : c.premium ? 'your flyer' : ''; },
      premium: function (c) { return c.premium ? '' : c.free ? 'free for you' : c.asked ? 'signed up' : 'not on yet'; }
    };
    // Is anything waiting on this listing? Its name in the band gets a dot.
    var lpWaiting = function (c) { return c.status === 'ok' && !c.gone && (!!(c.readings && c.readings.length) || (c.next || []).some(function (id) { return !!LP_NOW[id]; })); };
    // "Send an update", folded or open
    var lpUnfold = function (fold, open) {
      var f = fold.querySelector('form'), b = fold.querySelector('button[aria-controls]');
      if (f) f.hidden = !open;
      if (b) b.setAttribute('aria-expanded', String(open));
      fold.classList.toggle('is-open', open);
    };
    // One way to a part of a listing's tools, in either layout, for the places that used to click a tab ("We pick up
    // there now", "Not quite", the event form's link to the listing's own fields) and for "What now?": on tabs it opens
    // the tab; on the listing's page it opens the part's row on a phone, and unfolds "Send an update" when the field is
    // in it; in the frame (step M5) it opens the part's item. focus: a selector inside the part (or a function given the
    // part), for the field to put the cursor in.
    var goPart = function (item, c, part, focus) {
      var box = null, lp = item.classList.contains('lp');
      if (lp) {
        box = document.getElementById(part);
        if (!box) return null;
        var row = lfOn ? null : box.querySelector('.lp-row');
        if (lfOn) lfOpen(part);   // the frame: its item (counted there)
        else if (row && row.getAttribute('aria-expanded') !== 'true') row.click();   // a phone: open the row (counted there)
        else if (LP_TAB[part]) pushStep('tab_' + LP_TAB[part]);
      } else {
        var tab = LP_TAB[part] || part, tb = item.querySelector('[role="tab"][data-tab-go="' + tab + '"]');
        if (tb) tb.click();   // counted by the tab
        box = item.querySelector('[data-tab="' + tab + '"]');
      }
      var f = box && focus ? (typeof focus === 'function' ? focus(box) : box.querySelector(focus)) : null;
      if (f) {
        var fold = f.closest ? f.closest('.lp-fold') : null;
        if (fold && fold.querySelector('form').hidden) { lpFold[c.listing] = true; lpUnfold(fold, true); }
        f.focus();
        if (f.scrollIntoView) f.scrollIntoView({ block: 'center' });
      } else if (lp && box && box.scrollIntoView && (!lfOn || part === 'space')) box.scrollIntoView({ block: 'start' });
      return box;
    };
    // A link to a part of the page already open (#dates, say) opens it the same way. In the frame the browser's Back
    // comes this way too, and the plain address is "What now?".
    window.addEventListener('hashchange', function () {
      var part = (location.hash || '').replace(/^#/, '') || (lfOn ? 'now' : ''), it = claimsBox.querySelector('.claim.lp');
      var cc = cClaims.filter(function (c) { return c.listing === lpCur; })[0];
      if (it && part === 'premium' && lpSpotsOn(cc) && !pmItem(cc)) { lpSee(cc); return; }   // (step M4: premium is in the page; from step M6 it has an item in the frame)
      if (it && LP_HASH.indexOf(part) > -1) goPart(it, { listing: lpCur }, part);
    });
    // "What now?": up to three things from the server's list, then the space question as its last row. In the frame
    // (step M5) the heading is the page's own, above it.
    var lpNow = function (item, c, T) {
      var now = el('section', 'lp-now'); now.id = 'now';
      if (!lfOn) now.appendChild(el('h2', null, 'What now?'));
      var ids = (c.next || []).filter(function (id) { return !!LP_NOW[id]; }).slice(0, 3);
      if (ids.length) {
        var ul = el('ul', 'lp-now-list');
        ids.forEach(function (id) {
          var w = LP_NOW[id](c), li = el('li', 'lp-now-item'); li.setAttribute('data-now', id);
          li.appendChild(el('p', 'lp-now-say', w[0])); li.appendChild(el('p', 'hint', w[1]));
          var b = btn('btn primary', w[2]), a = el('div', 'actions');
          b.addEventListener('click', function () { pushStep('now_' + id); w[3](item); });
          a.appendChild(b); li.appendChild(a); ul.appendChild(li);
        });
        now.appendChild(ul);
      } else now.appendChild(el('p', 'lp-now-all', 'You’re all set. Nothing needs you right now.'));
      var sp = el('div', 'lp-space'); sp.id = 'space'; sp.appendChild(T.space); now.appendChild(sp);
      return now;
    };
    // The boxes each part is filled from; a part with nothing in it for this listing isn't shown.
    var lpKids = function (T, id) {
      return { asking: [T.asking], events: [T.events], photos: [T.photos, T.words], dates: [T.update], numbers: [T.over], share: [T.word, T.sponsor], premium: [T.premium] }[id].filter(function (x) { return !!x.firstChild; });
    };
    var lpPart = function (id, kids) {   // a part's own box, its tools inside
      var sec = el('section', 'lp-part'), body = el('div', 'lp-body'); sec.id = id; sec.setAttribute('data-part', id); body.id = 'lp-' + id + '-body';
      kids.forEach(function (x) { x.className = 'lp-in'; body.appendChild(x); });
      sec.appendChild(body);
      return sec;
    };
    // The foot: how premium is billed, then (from render()) the emails about the listing, claiming another, how
    // claiming works, giving this claim up, and who is signed in.
    var lpFoot = function (item, c, T) {
      var foot = el('div', 'lp-foot'); foot.id = 'foot';
      if (T && lpOffered(c) && cSpotsOff) foot.appendChild(lpBack(c));   // the premium extras hidden (step M4)
      if (T && T.bill.firstChild) { T.bill.className = 'lp-in'; foot.appendChild(T.bill); }
      item.lpFoot = foot; item.lpDrop = function () { dropBtn(foot, c); };
      return foot;
    };
    // The listing's page itself: "What now?", the parts, and the foot (T is null for a claim that doesn't stand yet).
    var lpFinish = function (item, c, T) {
      if (lfOn) return lfFinish(item, c, T);   // in the frame: one part open at a time (step M5)
      var phone = lpPhone.matches;
      if (T) {
        var now = lpNow(item, c, T);
        // "How families see you" (step M4): right after "What now?" on a phone, beside the parts on a computer
        var look = lpLook(c), main = item;
        if (phone) { item.appendChild(now); item.appendChild(look); }
        else {
          var cols = el('div', 'lp-cols'), side = el('div', 'lp-side'); main = el('div', 'lp-main');
          main.appendChild(now); side.appendChild(look); cols.appendChild(main); cols.appendChild(side); item.appendChild(cols);
        }
        LP_PARTS.forEach(function (p) {
          var kids = lpKids(T, p[0]);
          if (!kids.length) return;
          var sec = lpPart(p[0], kids), body = sec.firstChild, h = el('h2', 'lp-h', phone ? null : p[1]);
          sec.insertBefore(h, body);
          if (phone) {
            var key = c.listing + ':' + p[0], open = !!lpOpen[key], row = btn('lp-row'), say = LP_SAY[p[0]] ? LP_SAY[p[0]](c) : '';
            row.setAttribute('aria-expanded', String(open)); row.setAttribute('aria-controls', body.id);
            row.appendChild(el('span', 'lp-row-name', p[1])); if (say) row.appendChild(el('span', 'lp-row-say', say));
            row.addEventListener('click', function () {
              var o = row.getAttribute('aria-expanded') !== 'true';
              lpOpen[key] = o; row.setAttribute('aria-expanded', String(o)); body.hidden = !o; sec.classList.toggle('is-open', o);
              if (o) pushStep('tab_' + p[2]);
            });
            h.appendChild(row); body.hidden = !open; if (open) sec.classList.add('is-open');
          }
          main.appendChild(sec);
        });
      }
      item.appendChild(lpFoot(item, c, T));
      return item;
    };
    // The band: the listing's name as the page's heading, where the claim stands with "See your public page", and with
    // several listings their names as buttons (a dot, which a screen reader hears too, on one with something waiting).
    var lpBand = function (cur, h, p) {
      h.textContent = cur.name;
      p.textContent = '';
      var ok = cur.status === 'ok' && !cur.gone;
      p.appendChild(document.createTextNode(ok ? 'Claimed by you. ' : cur.gone ? 'This listing has been taken off the site.' : (STATUS[cur.status] || cur.status) + '. '));
      if (ok) { var a = el('a', null, 'See your public page'); a.href = lpHref(cur); p.appendChild(a); }
      if (cClaims.length > 1) p.parentNode.insertBefore(lpPick(cur), p.nextSibling);
    };
    var lpPick = function (cur) {
      var pick = el('div', 'lp-pick'); pick.setAttribute('role', 'group'); pick.setAttribute('aria-label', 'Your listings');
      cClaims.forEach(function (c) {
        var b = btn('lp-pick-btn', c.name); b.setAttribute('aria-pressed', String(c.listing === cur.listing)); b.setAttribute('data-listing', c.listing);
        if (lpWaiting(c)) { var d = el('span', 'lp-dot'); d.setAttribute('aria-hidden', 'true'); b.appendChild(d); b.appendChild(el('span', 'vh', ' (something needs you)')); }
        b.addEventListener('click', function () { if (c.listing === lpCur) return; lpCur = c.listing; set('pas-lp-open', c.listing); said = ''; if (lfOn) lfFresh(); render(); if (lfOn) lfHead(); });
        pick.appendChild(b);
      });
      return pick;
    };
    // ----- the managers' page in a frame of its own (step M5, while "listingFrame" is on too) -----
    // For someone with a claim that stands, this page is a place of its own, as /edit/ is for the team: a bar across the
    // top, a menu down the side in groups, and one part of the listing open beside it, with no public menu and no footer.
    // Its styles are the admin's (src/frame.css). It is drawn here, on the same address, so every link already sent in an
    // email still opens its part, and everyone else (signed out, or no claim that stands) has the public page. The parts
    // and what is in them are steps M3 and M4's: only where they sit is new. Everything stays on the page, the closed
    // items hidden, so nothing half typed is lost by looking at another part. Not while the owner edits the site's
    // wording ("pas-edit"), which needs the page's own words.
    var LF = LP && claimsBox.getAttribute('data-frame') === '1';
    var LC = LF && claimsBox.getAttribute('data-pm-cta') === '1';   // "Get premium" in the bar, and what premium includes as an item (step M6, while "premiumCta" is on too)
    var KIT = null; try { KIT = JSON.parse(claimsBox.getAttribute('data-kit-at') || 'null'); } catch (e) { KIT = null; }   // the line for their families under "Spread the word" (step P9b, while "shareKit" is on), and the camps whose place is on a program's page
    var lfOn = false;    // the frame is up
    var lfWait = LF && signedInHint() && document.documentElement.classList.contains('mf');   // drawn from what the device knows, until the site has answered
    var lfPart = 'now';  // the item open
    var lfSecs = {};     // each item's section, by id
    var lfUp = null;     // the frame's own pieces while it is up, and the public ones it took out of the page
    // The side menu's groups, each a heading and its items in order. A step that adds a part gives it a group here.
    var LF_GROUPS = [['', ['now']], ['Your listing', ['look', 'dates', 'photos', 'events']], ['Families', ['asking', 'numbers']], ['Spread the word', ['share']], ['Your account', ['foot']], ['Premium', ['premium']]];
    var LF_NAME = { now: 'What now?', look: 'How families see you', foot: 'Billing and your claim' }; LP_PARTS.forEach(function (p) { LF_NAME[p[0]] = p[1]; });
    var lfName = function (c, id) { return id === 'premium' ? (c && c.premium ? 'Your premium' : 'What you get with premium') : LF_NAME[id]; };
    var lfFresh = function () {   // back to "What now?", with the address saying nothing about another listing
      lfPart = 'now';
      try { history.replaceState(null, '', location.pathname); } catch (e) { /* the address stays as it was */ }
    };
    var lfHead = function () { var h = lfSecs[lfPart] && lfSecs[lfPart].querySelector('.lf-h'); if (h) h.focus({ preventScroll: true }); };   // the cursor on the open item's heading
    // The items, each in a section with its heading, one of them open.
    var lfFinish = function (item, c, T) {
      item.classList.add('lf'); lfSecs = {};
      var add = function (id, box) {
        var sec = el('section', 'lf-sec'), h = el('h1', 'lf-h', lfName(c, id));
        h.id = id === 'look' ? 'look-h' : 'lf-h-' + id; h.tabIndex = -1; sec.setAttribute('aria-labelledby', h.id); sec.setAttribute('data-item', id);
        if (id !== 'now' && T) { var back = el('a', 'lf-back', 'Back to What now?'); lfDoor(back, c, 'now'); sec.appendChild(back); }   // on a phone
        sec.appendChild(h); sec.appendChild(box); item.appendChild(sec); lfSecs[id] = sec;
      };
      LF_GROUPS.forEach(function (g) {
        g[1].forEach(function (id) {
          if (id === 'foot') add(id, lpFoot(item, c, T));
          else if (!T) return;   // a claim that doesn't stand has its status and the foot
          else if (id === 'now') add(id, lpNow(item, c, T));
          else if (id === 'look') add(id, lpLook(c));
          else if (id === 'premium') { if (pmItem(c)) add(id, pmAll(c)); }   // (step M6; last, so the parts its lines open are here)
          else { var kids = lpKids(T, id); if (kids.length) add(id, lpPart(id, kids)); }
        });
      });
      if (T) {   // on a phone: the parts under "What now?", each with where it stands
        var list = el('nav', 'lf-list'), ul = el('ul'); list.setAttribute('aria-label', 'The parts of your listing');
        LF_GROUPS.forEach(function (g) { g[1].forEach(function (id) { if (id !== 'now' && lfSecs[id]) { var li = el('li'); li.appendChild(lfItem(c, id, true)); ul.appendChild(li); } }); });
        list.appendChild(ul); lfSecs.now.appendChild(list);
      }
      return item;
    };
    // A link that opens an item in place; with a key held down it is a plain link to that part. focus: what in it to put
    // the cursor on, as goPart() takes it (its heading, without one).
    var lfDoor = function (a, c, id, focus) {
      a.href = '#' + id;
      a.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        e.preventDefault();
        var it = claimsBox.querySelector('.claim.lf'); if (it) goPart(it, c, id, focus); else window.scrollTo(0, 0);
      });
      return a;
    };
    // One item's link: its name, then a count where something waits (families asking), or where it stands in a few words.
    // rows: the phone's list, which has the words as well as the count.
    var lfItem = function (c, id, rows) {
      var a = lfDoor(el('a'), c, id), say = LP_SAY[id] ? LP_SAY[id](c) : '', n = 0;
      if (id === 'asking') n = lpAsking(c);
      a.appendChild(el('span', 'adm-name', lfName(c, id)));
      if (n) { var b = el('span', 'adm-n adm-wait', lpNum(n)); b.setAttribute('aria-hidden', 'true'); a.appendChild(b); }
      if (say) {
        var w = el('span', n && !rows ? 'vh' : 'adm-say'); w.appendChild(el('span', 'vh', ': ')); w.appendChild(document.createTextNode(say)); a.appendChild(w);
      }
      return a;
    };
    // The side menu: the listings' names for someone with several, then the groups. Written twice, as the admin's is:
    // down the side, and inside "Menu" on a phone.
    var lfSide = function (box, cur) {
      box.textContent = '';
      if (!cur) return;
      if (cClaims.length > 1) {
        var mine = el('div', 'adm-group'), mh = el('p', 'adm-gh', 'Your listings'); mh.setAttribute('aria-hidden', 'true');
        mine.appendChild(mh); mine.appendChild(lpPick(cur)); box.appendChild(mine);
      }
      LF_GROUPS.forEach(function (g) {
        var ids = g[1].filter(function (id) { return !!lfSecs[id]; });
        if (!ids.length) return;   // a group with nothing in it for this listing isn't shown
        var d = el('div', 'adm-group'), ul = el('ul');
        if (g[0]) { var h = el('p', 'adm-gh', g[0]); h.setAttribute('aria-hidden', 'true'); d.appendChild(h); ul.setAttribute('aria-label', g[0]); }
        ids.forEach(function (id) { var li = el('li'), a = lfItem(cur, id, false); a.setAttribute('data-item', id); li.appendChild(a); ul.appendChild(li); });
        d.appendChild(ul); box.appendChild(d);
      });
    };
    // What is open, as the page now has it: the other items hidden, the open one marked in the menu, "Menu" closed, and
    // what claiming is about only under "Billing and your claim", once "How claiming works" was pressed there.
    var lfShow = function () {
      if (!lfSecs[lfPart]) lfPart = lfSecs.now ? 'now' : 'foot';
      Object.keys(lfSecs).forEach(function (id) { lfSecs[id].hidden = id !== lfPart && !tabsAll(); });   // ("pas-tabs" set to "all" shows every part at once, as it does everywhere)
      claimsBox.classList.toggle('about-open', aboutOpen && lfPart === 'foot' || tabsAll());
      if (!lfUp) return;
      [lfUp.side, lfUp.menu].forEach(function (box) {
        Array.prototype.forEach.call(box.querySelectorAll('a[data-item]'), function (a) { if (a.getAttribute('data-item') === lfPart) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      });
      lfUp.fold.open = false;
    };
    // Open an item: counted as its part is when it's opened on a phone, in the address (so the browser's Back and a
    // reload come back to it), with the cursor on its heading.
    var lfAt = function () { var h = (location.hash || '').replace(/^#/, ''); return h === '' || h === 'space' ? 'now' : h === 'premium' && !lfSecs.premium ? 'look' : h; };
    var lfOpen = function (part) {
      var id = part === 'space' ? 'now' : part;
      if (!lfSecs[id]) return;
      if (LP_TAB[part] && (part === 'space' || id !== lfPart)) pushStep('tab_' + LP_TAB[part]);
      lfPart = id; lfShow();
      if (lfAt() !== id) { try { history.pushState(null, '', location.pathname + location.search + (id === 'now' ? '' : '#' + id)); } catch (e) { /* the item is open all the same */ } }
      window.scrollTo(0, 0); lfHead();
    };
    var lfOut = function () { call('logout', {}).then(function () { set('pas-in', null); cMe = null; cClaims = []; cDomain = ''; cState = 'out'; said = ''; if (lfOn) lfFresh(); render(); }); };
    // The top bar: the site's mark and "Your listing", which opens "What now?", the listing's public page, the site,
    // Parent Portal for a manager who is also a parent, and Sign out. With step M6's switch on, "Get premium" too, the
    // frame's one yellow button, for the listing that is open while it isn't premium, on the spots' own conditions (so
    // Hide takes it away with them): it opens "What you get with premium", or, once signed up and not paid yet, the
    // sign-up box.
    var lfBar = function (cur) {
      lfUp.name.textContent = (cur ? cClaims.length : +(get('pas-claims') || 0)) > 1 ? 'Your listings' : 'Your listing';
      lfUp.fold.hidden = !cur;
      lfUp.acct.textContent = '';
      if (lfUp.cta) {
        lfUp.cta.textContent = '';
        if (pmItem(cur) && !cur.premium) {
          var signed = !!cur.asked && !cur.free, cta = el('a', null, signed ? 'Finish signing up' : 'Get premium');
          cta.addEventListener('click', function () { pushStep('premium_cta'); if (signed) pushStep('premium_open'); });
          if (signed) cta.href = pmSignUp(cur); else lfDoor(cta, cur, 'premium');
          lfUp.cta.appendChild(cta);
        }
        lfUp.cta.hidden = !lfUp.cta.firstChild;
      }
      var link = function (text, href) { var a = el('a', null, text); a.href = href; lfUp.acct.appendChild(a); };
      if (cur && cur.status === 'ok' && !cur.gone) link('See your public page', lpHref(cur));
      link('View the site', ROOT + INDEX || './');
      if (get('pas-parent') === '1') link('Parent Portal', page('account/'));
      var out = btn(null, 'Sign out'); out.addEventListener('click', lfOut); lfUp.acct.appendChild(out);
    };
    // Put the frame up around the page, or take it down. The public menu, the page's band and the footer are taken out of
    // the page while it is up, not only hidden, so a keyboard and a screen reader never land in them; each leaves a mark
    // where it was, and goes back there.
    var lfFrame = function (on) {
      var html = document.documentElement;
      html.classList.toggle('mf', on); lfOn = on;
      if (on === !!lfUp) return;
      if (on) {
        var main = document.querySelector('main.wrap'), icon = document.querySelector('link[rel="icon"][type="image/svg+xml"]'), up = { main: main, out: [] };
        up.skip = el('a', 'adm-skip', 'Skip to the page'); up.skip.href = '#lf-page';
        up.skip.addEventListener('click', function (e) { e.preventDefault(); main.focus(); });
        up.top = el('header', 'adm-top lf-top'); up.top.setAttribute('data-clarity-mask', 'true');
        up.brand = lfDoor(el('a', 'adm-brand'), null, 'now');
        var mark = el('img'); mark.src = icon ? icon.getAttribute('href') : ROOT + 'favicon.svg'; mark.alt = 'Philly After School'; mark.width = 34; mark.height = 34;
        up.name = el('span'); up.brand.appendChild(mark); up.brand.appendChild(up.name);
        up.fold = el('details', 'adm-menu'); up.fold.appendChild(el('summary', null, 'Menu'));
        up.menu = el('nav'); up.menu.setAttribute('aria-label', 'Your listing'); up.fold.appendChild(up.menu);
        up.acct = el('nav', 'adm-acct'); up.acct.setAttribute('aria-label', 'The site and your account');
        up.top.appendChild(up.brand); up.top.appendChild(up.fold);
        if (LC) { up.cta = el('div', 'lf-cta'); up.cta.hidden = true; up.top.appendChild(up.cta); }   // (step M6)
        up.top.appendChild(up.acct);
        up.frame = el('div', 'adm-frame'); up.side = el('nav', 'adm-side'); up.side.setAttribute('aria-label', 'Your listing'); up.side.setAttribute('data-clarity-mask', 'true');
        [up.skip, up.top, up.frame].forEach(function (x) { main.parentNode.insertBefore(x, main); });
        up.frame.appendChild(up.side); up.frame.appendChild(main);
        main.classList.add('adm-main'); main.id = 'lf-page'; main.tabIndex = -1;
        ['.topstrip', 'header.sitebar', '.pagehead', 'footer.foot'].forEach(function (sel) {
          var x = document.querySelector(sel); if (!x) return;
          var at = document.createComment(''); x.parentNode.replaceChild(at, x); up.out.push([x, at]);
        });
        lfUp = up;
      } else {
        var was = lfUp; lfUp = null; lfSecs = {}; lfPart = 'now';
        was.frame.parentNode.insertBefore(was.main, was.frame);
        was.main.classList.remove('adm-main'); was.main.removeAttribute('id'); was.main.removeAttribute('tabindex');
        [was.skip, was.top, was.frame].forEach(function (x) { x.parentNode.removeChild(x); });
        was.out.forEach(function (o) { o[1].parentNode.replaceChild(o[0], o[1]); });
        // the menu as this account has it now (the last claim may just have been given up), and its height, which nothing
        // measured while it was out
        var held = cClaims.filter(function (c) { return c.status !== 'declined'; }).length;
        if (cState === 'in') set('pas-claims', held ? String(held) : null);
        if (window.pasNavRole) window.pasNavRole();
        if (window.pasAdminNav) window.pasAdminNav(signedInHint() && get('pas-team') ? get('pas-team').split(',') : null);
        window.dispatchEvent(new Event('resize'));
      }
    };
    // ----- premium inside the listing's page (step M4, while "listingPage" is on) -----
    // For a listing that isn't premium: a quiet spot in each part it would extend (a dashed line, a "With premium" tag,
    // one sentence, "See how it looks"), and "How families see you": the listing as a family sees it, Now or With
    // premium, with labeled blanks for what premium adds and nothing made up. The price and the button to turn premium
    // on are under it, on With premium only. A program free for families gets premium at no charge instead, with no
    // price, and its spots leave out the ten events and the Sponsored tile, which its premium doesn't come with. "Hide
    // the premium extras on this page" takes all of it away for the account, on every device; "See what premium adds",
    // at the foot, brings it back. A premium listing has none of it: its tools are in the parts, and the preview is its
    // real listing. Nothing here is in "What now?", and nothing paid changes any order. In the frame, step M6 adds the
    // whole list in one place, with the price a second time (pmAll(), below).
    var PM_YEAR = claimsBox.getAttribute('data-pm-year') || '';
    var lpView = {};   // the preview's choice, by listing: 'now' (the start) or 'premium'
    var lpOffered = function (c) { return !!c && c.status === 'ok' && !c.gone && !c.premium && (!!c.free || !!PM_FROM); };
    var lpSpotsOn = function (c) { return lpOffered(c) && !cSpotsOff; };
    // Whether the frame has an item for premium (step M6): "What you get with premium" while the spots show, and "Your
    // premium" for a premium listing, which isn't an extra, so Hide leaves it.
    var pmItem = function (c) { return LC && lfOn && !!c && (c.premium ? c.status === 'ok' && !c.gone : lpSpotsOn(c)); };
    var pmSignUp = function (c) { return page('premium/') + '?l=' + encodeURIComponent(c.listing) + '#signup'; };   // the sign-up box, with this listing first
    var lpDay = function (iso) { var d = new Date(iso + 'T12:00:00Z'); return isNaN(d) ? '' : d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' }); };
    // The preview turned to With premium, in view, with the cursor on its choice (a spot's "See how it looks", #premium).
    var lpSee = function (c, step) {
      if (step) pushStep(step);
      lpView[c.listing] = 'premium';
      lpWant = { listing: c.listing, part: 'look', focus: '.lp-look-pick button[data-view="premium"]' };
      render();
    };
    var lpSpot = function (c, part, body) {
      var d = el('div', 'lp-spot'); d.setAttribute('data-spot', part);
      d.appendChild(el('span', 'lp-tag', 'With premium'));
      if (typeof body === 'string') d.appendChild(el('p', 'lp-spot-say', body)); else d.appendChild(body);
      var see = btn('linklike lp-spot-see', 'See how it looks');
      see.addEventListener('click', function () { lpSee(c, 'spot_' + part); });
      d.appendChild(see);
      return d;
    };
    // One spot in each part it extends, written from the plan's table "Free, claimed, premium".
    var lpSpots = function (T, c) {
      if (!lpSpotsOn(c)) return;
      var E = c.events, L = c.look || {};
      if (E && !c.free && E.max > E.limit) {   // Your events: ten at once; with the free one up, the day the next free one opens
        var up = E.used >= E.limit ? E.list.filter(function (x) { return x.look !== 'past' && x.entry && x.entry.status === 'live' && x.entry.date; }).map(function (x) { return x.entry.date; }).sort()[0] : '';
        var opens = up ? lpDay(new Date(Date.parse(up + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10)) : '';
        T.events.appendChild(lpSpot(c, 'events', 'Post up to ' + E.max + ' at once.' + (E.import !== undefined ? ' Bring them in from your events page or a sheet.' : '') + (opens ? ' Your next free one opens up ' + opens + '.' : '')));
      }
      var blanks = el('div', 'lp-spot-body'), grid = el('div', 'lp-blanks');   // Photos and words: four labeled blanks
      ['Up to 6 photos', 'Your logo', 'Your own words', 'An offer line'].forEach(function (w) { grid.appendChild(el('span', 'lp-blank', w)); });
      blanks.appendChild(grid); blanks.appendChild(el('p', 'lp-spot-say', 'These fill in, and show on your listing once a person has looked at them.'));
      T.photos.appendChild(lpSpot(c, 'photos', blanks));
      if (T.over.firstChild) T.over.appendChild(lpSpot(c, 'numbers', 'See which schools those families come from, and how each month compares.'));
      T.word.appendChild(lpSpot(c, 'share', !c.free && L.tile ? 'A flyer to print, and a tile on the Sponsored page from ' + (c.listing.charAt(0) === 'c' ? 'January to April.' : 'May to December.') : 'A flyer to print, with a code that opens your listing.'));
    };
    // The listing as a family sees it, from what the page already has: never words, photos, offers or reviews it
    // doesn't. pm: With premium, with labeled blanks for what premium adds.
    var lpCard = function (c, pm) {
      var L = c.look, P = c.premium, E = c.events, card = el('div', 'lp-card'), body = el('div', 'lp-card-body'), head = el('div', 'lp-card-head');
      var ok = function (kind) { return P ? P.photos.filter(function (x) { return x.kind === kind && x.status === 'ok'; }) : []; };
      var src = function (id) { return API + '?action=photo&l=' + encodeURIComponent(c.listing) + '&id=' + id; };
      var pics = el('div', 'lp-card-pics');
      if (P) ok('photo').slice(0, 3).forEach(function (x) { var im = el('img'); im.src = src(x.id); im.alt = x.alt; pics.appendChild(im); });
      else if (pm) ['Your photos', 'Photo 2', 'Photo 3'].forEach(function (w) { pics.appendChild(el('span', 'lp-blank', w)); });
      else if (c.photoLive && claimsBox.getAttribute('data-photos') === '1') { var one = el('img'); one.alt = c.photo ? c.photo.alt : ''; one.src = API + '?action=photo&l=' + encodeURIComponent(c.listing) + '&v=' + c.photoLive; pics.appendChild(one); }
      if (pics.firstChild) { pics.className += ' n' + pics.children.length; card.appendChild(pics); }
      var logo = ok('logo')[0];
      if (logo) { var li = el('img', 'lp-card-logo'); li.src = src(logo.id); li.alt = logo.alt; head.appendChild(li); }
      else if (pm) head.appendChild(el('span', 'lp-blank lp-card-logo', 'Your logo'));
      var nm = el('div', 'lp-card-id');
      nm.appendChild(el('p', 'lp-card-name', c.name.replace(/ \(summer camp\)$/, '')));
      var what = L ? [L.what, L.who].filter(Boolean).join(' · ') : '';
      if (what) nm.appendChild(el('p', 'lp-card-what', what));
      head.appendChild(nm); body.appendChild(head);
      var next = E ? E.list.filter(function (x) { return x.on && x.look !== 'past' && x.entry && x.entry.status === 'live'; })[0] : null;
      if (next) { var ne = el('p', 'lp-card-line'); ne.appendChild(el('b', null, 'Next event: ')); ne.appendChild(document.createTextNode(next.entry.title + ', ' + next.when)); body.appendChild(ne); }
      var offer = P && P.texts.offer.live, words = P && P.texts.words.live;
      if (offer) { var of = el('p', 'lp-card-line lp-card-offer'); of.appendChild(el('b', null, 'Offer: ')); of.appendChild(document.createTextNode(offer)); body.appendChild(of); }
      else if (pm) body.appendChild(el('p', 'lp-blank lp-card-offer', 'Your offer line goes here.'));
      if (words) body.appendChild(el('p', 'lp-card-words', words));
      else if (pm) body.appendChild(el('p', 'lp-blank', 'Your own words go here.'));
      if (L) {
        var dl = el('dl', 'lp-card-facts');
        [[c.listing.charAt(0) === 'c' ? 'Weeks' : 'Days', L.when], ['Hours', L.hours], ['Price', L.cost]].forEach(function (f) { dl.appendChild(el('dt', null, f[0])); dl.appendChild(el('dd', f[1] ? null : 'lp-np', f[1] || 'Not posted yet')); });
        body.appendChild(dl);
      }
      if (P || pm) body.appendChild(el('span', 'lp-card-ask' + (P ? '' : ' lp-blank'), 'Ask a question'));
      card.appendChild(body);
      return card;
    };
    // The price and the way to turn premium on, under the preview (With premium) and on "What you get with premium" (step
    // M6): the sign-up box that exists, or, for a program that is free for families, one button and no price. lead: the
    // words the price finishes, if any.
    var lpBuy = function (c, lead) {
      var buy = el('div', 'lp-look-buy'), acts = el('div', 'actions');
      if (c.free) {
        buy.appendChild(el('p', null, 'Your program is free for families, so premium is free for you too.'));
        var fgo = btn('btn primary', 'Turn premium on, at no charge');
        fgo.addEventListener('click', function () {
          fgo.disabled = true; pushStep('premium_open');
          call('premium_free', { listing: c.listing }).then(function (r) {
            fgo.disabled = false;
            if (!r.ok) { said = r.message || 'That didn’t go through. Try again.'; saidBad = true; render(); return; }
            pushStep('premium_free'); cClaims = r.claims || cClaims; said = c.name + ' is premium now. ' + (lfOn ? 'Its tools are in each part of your listing.' : 'Its tools are in the parts of this page.'); saidBad = false; render();
          });
        });
        acts.appendChild(fgo); buy.appendChild(acts);
      } else {
        buy.appendChild(el('p', 'lp-price', (lead || '') + '$' + PM_FROM + ' a month' + (PM_YEAR ? ' or $' + PM_YEAR + ' a year' : '') + '.'));
        var go = el('a', 'btn primary', c.asked ? 'Finish signing up' : 'Turn on premium');
        go.href = pmSignUp(c);
        go.addEventListener('click', function () { pushStep('premium_open'); });
        acts.appendChild(go); buy.appendChild(acts);
        buy.appendChild(el('p', 'hint', 'Your place in every list stays the same either way.'));
      }
      return buy;
    };
    // "How families see you": beside the parts on a computer, right after "What now?" on a phone, an item of its own in
    // the frame (step M5).
    var lpLook = function (c) {
      var sec = el('section', 'lp-look'), spots = lpSpotsOn(c), view = spots && lpView[c.listing] === 'premium' ? 'premium' : 'now';
      sec.id = 'look'; sec.setAttribute('aria-labelledby', 'look-h');
      if (!lfOn) { var h = el('h2', null, 'How families see you'); h.id = 'look-h'; sec.appendChild(h); }   // (in the frame it is the item's own heading)
      sec.appendChild(el('p', 'hint lp-look-only', c.premium ? 'Only you see this: your listing as families see it, with premium on.' : 'Only you see this.'));
      if (spots) {
        var pick = el('div', 'lp-look-pick'); pick.setAttribute('role', 'group'); pick.setAttribute('aria-label', 'Show your listing');
        [['now', 'Now'], ['premium', 'With premium']].forEach(function (v) {
          var b = btn('lp-look-btn', v[1]); b.setAttribute('data-view', v[0]); b.setAttribute('aria-pressed', String(view === v[0]));
          b.addEventListener('click', function () {
            if (view === v[0]) return;
            lpView[c.listing] = v[0]; if (v[0] === 'premium') pushStep('preview_premium');
            var fresh = lpLook(c); sec.parentNode.replaceChild(fresh, sec);
            var again = fresh.querySelector('button[data-view="' + v[0] + '"]'); if (again) again.focus();
          });
          pick.appendChild(b);
        });
        sec.appendChild(pick);
      }
      sec.appendChild(lpCard(c, view === 'premium'));
      if (spots && view === 'premium') {   // the price, and the way to turn it on
        sec.appendChild(lpBuy(c, 'This, plus ' + (c.events ? 'up to ' + c.events.max + ' events and ' : '') + 'month-by-month numbers, is '));
      } else if (spots) sec.appendChild(el('p', 'hint', 'This is your listing today. Tap “With premium” to see yours with it on.'));
      if (spots) {
        var hide = btn('linklike lp-look-hide', 'Hide the premium extras on this page');
        hide.addEventListener('click', function () {
          hide.disabled = true;
          call('spots_hide', { off: true }).then(function (r) {
            hide.disabled = false;
            if (!r.ok) { said = r.message || 'That didn’t save. Try again.'; saidBad = true; render(); return; }
            pushStep('premium_hide'); cSpotsOff = true; said = 'Hidden, on every device you sign in on. “See what premium adds”, ' + (lfOn ? 'under Billing and your claim' : 'at the foot of the page') + ', brings it back.'; saidBad = false; render();
          });
        });
        sec.appendChild(hide);
      }
      return sec;
    };
    // At the foot once they're hidden: one plain line that brings them back.
    var lpBack = function (c) {
      var p = el('p', 'lp-pm-back'), b = btn('linklike', 'See what premium adds');
      b.addEventListener('click', function () {
        b.disabled = true;
        call('spots_hide', { off: false }).then(function (r) {
          b.disabled = false;
          if (!r.ok) { said = r.message || 'That didn’t save. Try again.'; saidBad = true; render(); return; }
          cSpotsOff = false; said = ''; lpSee(c);
        });
      });
      p.appendChild(b); return p;
    };
    // ----- what premium includes, in one list (step M6) -----
    // Written from the master plan's table "Free, claimed, premium". The frame's item (pmAll()) and the old Premium tab
    // (premiumTease()) both draw it, so a step that adds something to premium adds one line here. say: a few words, or a
    // function that gives them for a listing; part: the part of the listing's page it lives in; at: its tool there, on a
    // premium listing (data-pm-tool, on the tool's heading); has: whether this listing has it, or would (every one,
    // without it); tab: false keeps it off the old tab, which has never named the tile or the events (step B4 adds them).
    var PM_GETS = [
      { say: 'Up to six photos and your logo', part: 'photos', at: 'photos' },
      { say: 'A section in your own words', part: 'photos', at: 'words' },
      { say: 'An offer or event line', part: 'photos', at: 'offer' },
      { say: 'Your social links, and up to three Instagram posts', part: 'photos', at: 'social' },
      { say: 'A button parents use to send you a question', part: 'photos', at: 'ask' },
      { say: 'Month-by-month numbers, and the schools families come from', part: 'numbers', at: 'numbers' },
      { say: 'A flyer to print', part: 'share', at: 'flyer' },
      { say: 'A pin of your own in Kids’ Playground', part: 'photos', at: 'pin' },
      // A free program's no-charge premium has neither of these two.
      { say: function (c) { return 'A tile on the Sponsored page, from ' + (c.listing.charAt(0) === 'c' ? 'January to April' : 'May to December'); }, part: 'share', at: 'tile', tab: false,
        has: function (c) { return c.premium ? !!(c.sponsor && c.sponsor.paid) : !c.free && !!(c.look && c.look.tile); } },
      { say: function (c) { return 'Up to ' + c.events.max + ' events at once' + (c.events.import !== undefined ? ', and bringing them in from a page or a sheet' : ''); }, part: 'events', tab: false,
        has: function (c) { return !!c.events && (c.premium ? c.events.more : !c.free && c.events.max > c.events.limit); } }
    ];
    var pmGets = function (c, tab) {   // the lines for this listing, on the old tab or in the frame
      return PM_GETS.filter(function (g) { return !(tab && g.tab === false) && (!g.has || g.has(c)); }).map(function (g) { return { say: typeof g.say === 'function' ? g.say(c) : g.say, part: g.part, at: g.at }; });
    };
    // The item in the frame: "What you get with premium", with the price and the way to turn it on, or "Your premium", the
    // same list as what the listing has, with neither. Each line opens the part it lives in, on a premium listing at the
    // tool itself.
    var pmAll = function (c) {
      var P = !!c.premium, box = el('section', 'lf-get' + (P ? ' has' : '')), ul = el('ul', 'lf-get-list'); box.id = 'premium'; box.setAttribute('aria-labelledby', 'lf-h-premium');
      box.appendChild(el('p', null, P ? 'This is everything your premium listing has, and where each thing is.' : 'Premium is the extras on top of your listing, which is free and stays free.'));
      pmGets(c).forEach(function (g) {
        var li = el('li'); li.appendChild(el('span', 'lf-get-say', g.say));
        if (lfSecs[g.part]) { li.appendChild(document.createTextNode(' ')); li.appendChild(lfDoor(el('a', null, LF_NAME[g.part]), c, g.part, P && g.at ? '[data-pm-tool="' + g.at + '"]' : '')); }
        ul.appendChild(li);
      });
      box.appendChild(ul);
      if (P) return box;
      box.appendChild(lpBuy(c));
      var see = btn('linklike lf-get-see', 'See how it looks on your listing');
      see.addEventListener('click', function () { lpSee(c); });
      box.appendChild(see);
      return box;
    };
    var premiumTease = function (panel, c, lp) {
      // A program that is free for families gets premium at no charge, with one button (step P7).
      if (c.free) {
        var fbox = el('div', 'pm-tease'), fh = el('h4', null, 'Premium listing ');
        fh.appendChild(el('span', 'pm-tease-tag', 'Free for you')); fbox.appendChild(fh);
        fbox.appendChild(el('p', null, 'Your program is free for families, so premium is free for you too: photos and your logo, your own words, an offer line, your social links, a question button, month-by-month numbers and a flyer.'));
        var frow = el('div', 'actions'), fgo = btn('btn primary', 'Turn premium on, at no charge');
        fgo.addEventListener('click', function () {
          fgo.disabled = true;
          call('premium_free', { listing: c.listing }).then(function (r) {
            fgo.disabled = false;
            if (!r.ok) { said = r.message || 'That didn’t go through. Try again.'; saidBad = true; render(); return; }
            pushStep('premium_free'); cClaims = r.claims || cClaims; said = c.name + ' is premium now. Its tools are on ' + (lp ? 'this page.' : 'the other tabs.'); saidBad = false; render();
          });
        });
        frow.appendChild(fgo); fbox.appendChild(frow); panel.appendChild(fbox);
        return;
      }
      if (!PM_FROM) return;
      var url = page('premium/');
      var box = el('div', 'pm-tease'), head = el('h4', null, 'Premium listing ');
      head.appendChild(el('span', 'pm-tease-tag', c.asked ? 'Signed up' : 'Not on yet')); box.appendChild(head);
      var n = c.stats && c.stats.now ? c.stats.now.view || 0 : 0, young = c.stats && (!c.stats.since || c.stats.since > c.stats.from);
      box.appendChild(el('p', null, c.asked
        ? 'You signed this listing up, ' + (c.asked.plan === 'month' ? 'monthly' : 'yearly') + '. The premium page has the next step.'
        : n >= 20 ? 'Your listing was opened ' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' times ' + (young ? 'so far' : 'in the last 30 days') + '. Premium gives those families more to go on:'
          : 'Premium gives the families who open your listing more to go on:'));
      if (!c.asked) {
        var ul = el('ul', 'pm-locks');
        pmGets(c, true).forEach(function (g) { ul.appendChild(el('li', null, g.say)); });
        box.appendChild(ul);
      }
      var row = el('div', 'actions'), go = el('a', 'btn primary', c.asked ? 'Open the premium page' : 'See what premium adds'); go.href = url;
      go.addEventListener('click', function () { pushStep('premium_see'); });
      row.appendChild(go);
      if (!c.asked) row.appendChild(el('span', 'hint', 'From $' + PM_FROM + ' a month.'));
      box.appendChild(row); panel.appendChild(box);
    };
    // A premium tool's heading, marked so its line in "Your premium" (step M6) can put the cursor there.
    var pmTool = function (h, tool) { if (tool && LC) { h.setAttribute('data-pm-tool', tool); h.tabIndex = -1; } return h; };
    // ----- how premium is paid for, on the Overview (step P7): through Stripe with a link to Stripe's billing page, at
    // no charge for a free program, or turned on by the site; and whether it is cancelled or a payment failed. -----
    var billingBox = function (panel, b) {
      if (!b) return;
      var box = el('div', 'claim-billing');
      box.appendChild(el('h4', null, 'Premium'));
      if (b.unpaid) box.appendChild(el('p', 'claim-status pending', 'Your latest payment didn’t go through. Premium stays on until ' + b.unpaid + ': update your card before then.'));
      if (b.ends) box.appendChild(el('p', 'claim-status pending', 'Cancelled. Premium stays on until ' + b.ends + ', the end of what you paid for.'));
      box.appendChild(el('p', 'hint', b.via === 'free' ? 'At no charge, because your program is free for families.' : b.via === 'stripe' ? 'Paid through Stripe.' : 'Turned on for you by the site.'));
      if (b.link) {
        var a = el('a', 'btn', 'Manage billing'); a.href = b.link; a.target = '_blank'; a.rel = 'noopener';
        a.addEventListener('click', function () { pushStep('billing_open'); });
        box.appendChild(a);
        box.appendChild(el('p', 'hint', 'On Stripe: change your card, see your receipts, or cancel. Sign in there with the email address you paid with. Cancelling keeps premium on to the end of what you paid for.'));
      }
      panel.appendChild(box);
    };
    // ----- a premium listing's tile on the Sponsored page (step P7): it comes with premium (paid, or made premium by the owner;
    // not a free program's no-charge premium). Camps show
    // from January to April, after-school programs the rest of the year. Write one line, see the tile, and see how often
    // it was seen and opened (numbers, never who). The line is checked like an offer line before it shows. -----
    var sponsorTools = function (panel, c) {
      var S = c.sponsor, key = c.listing, slug = key.replace(/[^a-z0-9]+/g, '-'), camp = S.kind === 'c';
      var when = camp ? 'from January 1 to April 30, while families choose summer camps' : 'from May to December, while families choose after-school programs';
      var box = el('div', 'claim-sponsor');
      box.appendChild(pmTool(el('h4', null, 'Your tile on the Sponsored page'), 'tile'));
      var intro = el('p', 'hint', 'It comes with premium. One labeled page shows ' + (camp ? 'camps' : 'after-school programs') + ' ' + when + '. Every tile says Sponsored, the tiles come in a new order on every visit, and nothing paid shows anywhere else on the site. ');
      var see = el('a', null, 'See the page'); see.href = page('sponsored/'); intro.appendChild(see);
      box.appendChild(intro);
      if (!S.paid) box.appendChild(el('p', 'claim-status', 'Premium at no charge for a free program doesn’t come with a tile, so yours isn’t on the Sponsored page.'));
      else if (S.off) box.appendChild(el('p', 'claim-status declined', 'Your tile is off the page this season. Write to us if you’d like to know why.'));
      else if (S.showing) box.appendChild(el('p', 'claim-status ok', 'Your tile is on the page now.'));
      else if (!S.inSeason) box.appendChild(el('p', 'claim-status pending', 'Your tile shows ' + when + '.'));
      var nums = el('div', 'claim-nums');
      [[S.views, 'time your tile was seen', 'times your tile was seen'], [S.clicks, 'time it was opened', 'times it was opened']].forEach(function (t) {
        var tile = el('div', 'claim-num'); tile.appendChild(el('b', null, String(t[0] || 0))); tile.appendChild(el('span', null, t[0] === 1 ? t[1] : t[2])); nums.appendChild(tile);
      });
      box.appendChild(nums);
      box.appendChild(el('p', 'hint', (S.inSeason ? 'This season' : 'Its last season') + ', numbers only: nothing about who. Your own visits while you’re signed in aren’t counted.'));
      // the line
      var p1 = el('div', 'pm-part'); p1.appendChild(el('h5', null, 'Your line'));
      p1.appendChild(el('p', 'hint', 'One line under your listing’s name, up to 140 characters. A person looks at it before it shows, as with an offer line: no links or contact details, and no claims to be the best.'));
      var L = S.line || {};
      if (L.live) p1.appendChild(el('p', 'claim-status ok', 'On your tile'));
      if (L['new']) p1.appendChild(el('p', 'claim-status pending', L.live ? 'A newer version is waiting to be approved' : 'Waiting to be approved'));
      if (L.declined && !L['new']) p1.appendChild(el('p', 'claim-status declined', 'The last one you sent wasn’t published. Keep it to what you do and who it’s for, and send another.'));
      var f = el('form', 'g-form pm-form'), inp = field(f, 'sp-' + slug, 'The line', 'input', { type: 'text', maxLength: 140, placeholder: camp ? 'Outdoor science by the creek, ages 6 to 12.' : 'Homework help, then chess or soccer until 6.' });
      inp.value = L['new'] || L.live || '';
      var st = el('p', 'g-status'); st.setAttribute('aria-live', 'polite'); f.appendChild(st);
      var acts = el('div', 'actions'), go = el('button', 'btn primary', L.live || L['new'] ? 'Send the new version' : 'Send it for a look'); go.type = 'submit'; acts.appendChild(go);
      if (L.live || L['new']) { var rm = btn('btn', 'Take it off my tile'); twoTap(rm, 'Tap again to take it off', function () { call('extra_drop', { listing: key, kind: 'sponsor' }).then(function (r) { if (!r.ok) { said = r.message; saidBad = true; } else { said = 'The line is off your tile.'; saidBad = false; cClaims = r.claims || cClaims; } render(); }); }); acts.appendChild(rm); }
      f.appendChild(acts);
      f.addEventListener('submit', function (e) {
        e.preventDefault(); go.disabled = true; st.className = 'g-status'; st.textContent = 'Sending…';
        call('extra_save', { listing: key, kind: 'sponsor', body: inp.value }).then(function (r) {
          go.disabled = false;
          if (!r.ok) { st.textContent = r.message; st.className = 'g-status bad'; return; }
          pushStep('sponsor_line_sent'); said = 'Sent. It shows on your tile once a person has looked at it.'; saidBad = false; cClaims = r.claims || cClaims; render();
        });
      });
      p1.appendChild(f); box.appendChild(p1);
      // the tile, as families see it
      if (S.tile) {
        var p2 = el('div', 'pm-part'); p2.appendChild(el('h5', null, 'Your tile'));
        var wrap = el('div', 'sp-preview'), t = el('div', 'sp-tile');
        t.appendChild(el('span', 'sp-tag', 'Sponsored')); t.appendChild(el('h3', null, S.tile.n));
        var facts = [S.tile.a, S.tile.w, S.tile.h].filter(function (x) { return x; });
        if (facts.length) t.appendChild(el('p', 'sp-facts', facts.join(' · ')));
        var lineP = el('p', 'sp-line', inp.value); lineP.hidden = !inp.value; t.appendChild(lineP);
        inp.addEventListener('input', function () { lineP.textContent = inp.value; lineP.hidden = !inp.value; });
        t.appendChild(el('span', 'sp-go', camp ? 'See the camp’s listing' : 'See the program’s listing'));
        wrap.appendChild(t); p2.appendChild(wrap);
        p2.appendChild(el('p', 'hint', (camp ? 'The name, ages, weeks and neighborhood' : 'The name, grades, schools and neighborhood') + ' come from your listing. Your line shows once it’s approved.'));
        box.appendChild(p2);
      }
      panel.appendChild(box);
    };
    // ----- a premium listing's tools -----
    var premiumTools = function (T, c, listingUrl) {
      var P = c.premium, key = c.listing, slug = key.replace(/[^a-z0-9]+/g, '-');
      billingBox(T.bill || T.over, P.billing);   // on the listing's page, in the foot
      // each tab gets one premium box; the two where things are added say who sees them and when
      var boxes = {}, boxIn = function (where) {
        if (boxes[where]) return boxes[where];
        var b = boxes[where] = el('div', 'claim-premium'); T[where].appendChild(b);
        // (on the listing's page photos and words are one part, so the line is said once)
        if (where === 'photos' || (where === 'words' && !(T.lp && boxes.photos))) b.appendChild(el('p', 'hint pm-how', P.mode === 'preview'
          ? 'These are being tried out. Until premium listings open to everyone, what you add shows on your listing only to you, while you’re signed in. A person looks at each thing before it shows.'
          : 'What you add here shows on your listing once a person has looked at it.'));
        return b;
      };
      var after = function (okText) { return function (r) { if (!r.ok) { said = r.message; saidBad = true; } else { said = okText; saidBad = false; cClaims = r.claims || cClaims; } render(); }; };
      var sub = function (where, title, hint, tool) { var d = el('div', 'pm-part'); d.appendChild(pmTool(el('h5', null, title), tool)); if (hint) d.appendChild(el('p', 'hint', hint)); boxIn(where).appendChild(d); return d; };
      var src = function (id) { return API + '?action=photo&l=' + encodeURIComponent(key) + '&id=' + id; };
      // --- photos and the logo: the same form, twice
      var pictures = function (kind, part, list, room) {
        var isLogo = kind === 'logo';
        if (list.length) {
          var grid = el('div', 'pm-photos');
          list.forEach(function (ph) {
            var fig = el('figure', 'pm-photo' + (isLogo ? ' logo' : '')), im = el('img'); im.alt = ph.alt; im.src = src(ph.id);
            fig.appendChild(im);
            fig.appendChild(el('span', 'claim-status ' + (ph.status === 'ok' ? 'ok' : 'pending'), ph.status === 'ok' ? 'On your listing' : 'Waiting to be approved'));
            var rm = btn('clear', 'Remove'); rm.setAttribute('aria-label', 'Remove this ' + kind + ': ' + ph.alt);
            twoTap(rm, 'Tap again to remove it', function () { call('photo_drop', { listing: key, id: ph.id }).then(after('That ' + kind + ' is off ' + c.name + '.')); });
            fig.appendChild(rm); grid.appendChild(fig);
          });
          part.appendChild(grid);
        }
        if (!room) { part.appendChild(el('p', 'hint', 'That’s all ' + P.max + '. Remove one to add another.')); return; }
        var f = el('form', 'g-form claim-photo pm-form'), id = (isLogo ? 'pl-' : 'pp-') + slug;
        var pick = field(f, id, isLogo ? (list.length ? 'Choose a different logo' : 'Choose your logo') : (list.length ? 'Add another photo' : 'Choose a photo'), 'input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/*' });
        var prev = el('img', 'claim-photo-now'); prev.alt = ''; prev.hidden = true; f.appendChild(prev);
        var alt = field(f, id + '-alt', 'Describe it in a few words', 'input', { type: 'text', maxLength: 160, placeholder: isLogo ? 'The ' + c.name + ' logo' : 'Children building a robot at a workbench' });
        var okRow = el('label', 'check'), ok = el('input'); ok.type = 'checkbox'; okRow.appendChild(ok);
        okRow.appendChild(document.createTextNode(isLogo ? ' This is our logo, and I have the right to use it.' : ' I have the right to use this photo, and permission from the families of any children in it.'));
        f.appendChild(okRow);
        var agree = null;
        if (!isLogo) { var agreeRow = el('label', 'check'); agree = el('input'); agree.type = 'checkbox'; agreeRow.appendChild(agree); agreeRow.appendChild(document.createTextNode(' Everyone shown, or their parent, has agreed to this photo being public.')); f.appendChild(agreeRow); }
        var st = el('p', 'g-status'); st.setAttribute('aria-live', 'polite'); f.appendChild(st);
        var acts = el('div', 'actions'), go = el('button', 'btn primary', isLogo ? 'Send the logo' : 'Send the photo'); go.type = 'submit'; acts.appendChild(go); f.appendChild(acts);
        var ready = null;
        pick.addEventListener('change', function () {
          ready = null; prev.hidden = true; st.textContent = ''; st.className = 'g-status';
          if (!pick.files || !pick.files[0]) return;
          st.textContent = 'Getting it ready…';
          shrink(pick.files[0], function (out, err) { if (!out) { st.textContent = err; st.className = 'g-status bad'; return; } ready = out; prev.src = out.data; prev.hidden = false; st.textContent = ''; }, isLogo);
        });
        f.addEventListener('submit', function (e) {
          e.preventDefault();
          if (!ready) { st.textContent = 'Choose a ' + kind + ' first.'; st.className = 'g-status bad'; return; }
          if (alt.value.replace(/\s+/g, ' ').replace(/^ | $/g, '').length < 8) { st.textContent = 'Describe it in a few words, for people who can’t see it.'; st.className = 'g-status bad'; return; }
          if (!ok.checked) { st.textContent = 'Tick the box to say you have the right to use it.'; st.className = 'g-status bad'; return; }
          if (agree && !agree.checked) { st.textContent = 'Tick the box to say everyone shown, or their parent, has agreed to it being public.'; st.className = 'g-status bad'; return; }
          go.disabled = true; st.className = 'g-status'; st.textContent = 'Sending…';
          call('photo_add', { listing: key, kind: kind, alt: alt.value, permission: true, consent: !!agree, data: ready.data.slice(ready.data.indexOf(',') + 1) }).then(function (r) {
            go.disabled = false;
            if (!r.ok) { st.textContent = r.message; st.className = 'g-status bad'; return; }
            pushStep(kind + '_sent');
            after((isLogo ? 'Logo' : 'Photo') + ' sent. It goes on ' + c.name + ' once it’s been checked, and we’ll email you.')(r);
          });
        });
        part.appendChild(f);
      };
      var shots = P.photos.filter(function (x) { return x.kind === 'photo'; }), logos = P.photos.filter(function (x) { return x.kind === 'logo'; });
      pictures('photo', sub('photos', 'Photos (' + shots.length + ' of ' + P.max + ')', 'Your space, an activity, the room at pickup. The newest one sits at the top of your listing and the rest make a gallery. Each is shrunk on your device before it’s sent.', 'photos'), shots, shots.length < P.max);
      pictures('logo', sub('photos', 'Your logo', 'Shown beside what you write about your program.'), logos.slice(0, 2), true);
      // --- in their own words, and the offer line: text that waits for a look
      // what a person looks for, said when the last one sent wasn't published (no email is sent about it)
      var NOT_USED = {
        words: 'It should describe the program in plain words, with no prices that differ from the listing and no claims about other programs.',
        offer: 'It should describe the program in plain words, with no prices that differ from the listing and no claims about other programs.',
        pin: 'A pin’s name should be the program’s name or a short, kid-friendly title, with no prices, offers or web addresses.',
        social: 'Social links should go to the program’s own accounts.',
        posts: 'Instagram posts should be public posts from the program’s own account that are fine for families to see on the site.'
      };
      var texts = function (kind, part, t, make) {
        if (t.live) part.appendChild(el('p', 'claim-status ok', kind === 'pin' ? 'In Kids’ Playground' : 'On your listing' + (kind === 'offer' && t.liveUntil ? ' until ' + when2(t.liveUntil) : '')));
        if (t['new']) part.appendChild(el('p', 'claim-status pending', t.live ? 'A newer version is waiting to be approved' : 'Waiting to be approved'));
        if (t.declined && !t['new']) part.appendChild(el('p', 'claim-status declined', 'The last one you sent wasn’t published. ' + (NOT_USED[kind] || '') + ' Send another, or reply to any email from us with a question.'));
        var f = el('form', 'g-form pm-form'), inputs = make(f, t);
        var st = el('p', 'g-status'); st.setAttribute('aria-live', 'polite'); f.appendChild(st);
        var acts = el('div', 'actions'), go = el('button', 'btn primary', t.live || t['new'] ? 'Send the new version' : 'Send it for a look'); go.type = 'submit'; acts.appendChild(go);
        if (t.live || t['new']) { var rm = btn('btn', kind === 'pin' ? 'Take the pin down' : kind === 'social' || kind === 'posts' ? 'Take them off my listing' : 'Take it off my listing'); twoTap(rm, 'Tap again to take it off', function () { call('extra_drop', { listing: key, kind: kind }).then(after(kind === 'offer' ? 'The offer line is off ' + c.name + '.' : kind === 'pin' ? 'Your pin is out of Kids’ Playground.' : kind === 'social' ? 'Your social links are off ' + c.name + '.' : kind === 'posts' ? 'Your Instagram posts are off ' + c.name + '.' : 'Your words are off ' + c.name + '.')); }); acts.appendChild(rm); }
        f.appendChild(acts);
        f.addEventListener('submit', function (e) {
          e.preventDefault(); go.disabled = true; st.className = 'g-status'; st.textContent = 'Sending…';
          call('extra_save', { listing: key, kind: kind, body: inputs.body.value, until: inputs.until ? inputs.until.value : '' }).then(function (r) {
            go.disabled = false;
            if (!r.ok) { st.textContent = r.message; st.className = 'g-status bad'; return; }
            pushStep(kind + '_sent');
            after(kind === 'pin' ? 'Sent. Your pin goes into Kids’ Playground once a person has looked at it, and we’ll email you.' : 'Sent. It shows on ' + c.name + ' once a person has looked at it, and we’ll email you.')(r);
          });
        });
        part.appendChild(f);
      };
      var when2 = function (iso) { var d = new Date(iso + 'T12:00:00Z'); return isNaN(d) ? iso : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }); };
      texts('words', sub('words', 'In your own words', 'What a day looks like, who runs it, what makes it yours. It appears on your listing marked as written by you. Plain text, up to 900 characters.', 'words'), P.texts.words, function (f, t) {
        var ta = field(f, 'pw-' + slug, 'About ' + c.name, 'textarea', { rows: 7, maxLength: 900, placeholder: 'We’ve run after-school at the corner of 4th and Pine since 2009. Afternoons start with a snack and homework help, then…' });
        ta.value = t['new'] || t.live || '';
        var left = el('span', 'hint'); var count = function () { left.textContent = (900 - ta.value.length) + ' characters left'; }; ta.addEventListener('input', count); count(); f.appendChild(left);
        return { body: ta };
      });
      texts('offer', sub('words', 'An offer or event line', 'One line near the top of your listing: an open house, a trial class, a sibling discount, financial aid. It comes down by itself after the last day you pick.', 'offer'), P.texts.offer, function (f, t) {
        var inp = field(f, 'po-' + slug, 'The line', 'input', { type: 'text', maxLength: 140, placeholder: 'Open house on November 12 at 6 pm. Come see the space.' });
        inp.value = t['new'] || t.live || '';
        var until = field(f, 'pu-' + slug, 'Show it until', 'input', { type: 'date' });
        var d0 = new Date(), iso = function (d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
        until.min = iso(d0); until.max = iso(new Date(d0.getTime() + 90 * 86400000)); until.value = t.newUntil || (t.liveUntil >= iso(d0) ? t.liveUntil : '') || '';
        return { body: inp, until: until };
      });
      // --- the program's own social accounts, and up to three Instagram posts it picks (parents tap to load them)
      if (P.texts.social) texts('social', sub('words', 'Your social accounts', 'Links to your own accounts, shown on your listing under “Follow ' + c.name + '”. Paste an address or a handle; leave out any you don’t use.', 'social'), P.texts.social, function (f, t) {
        var cur = {}; try { cur = JSON.parse(t['new'] || t.live || '{}') || {}; } catch (e) { cur = {}; }
        var ins = [['ig', 'Instagram', 'instagram.com/yourprogram'], ['fb', 'Facebook', 'facebook.com/yourprogram'], ['tt', 'TikTok', 'tiktok.com/@yourprogram'], ['yt', 'YouTube', 'youtube.com/@yourprogram']].map(function (x) {
          var i = field(f, 'ps-' + x[0] + '-' + slug, x[1], 'input', { type: 'text', maxLength: 200, placeholder: x[2], autocomplete: 'off', spellcheck: false }); i.value = cur[x[0]] || ''; i.setAttribute('data-site', x[0]); return i;
        });
        var body = el('input'); body.type = 'hidden'; f.appendChild(body);
        var sync = function () { var o = {}; ins.forEach(function (i) { if (i.value.trim()) o[i.getAttribute('data-site')] = i.value.trim(); }); body.value = JSON.stringify(o); };
        ins.forEach(function (i) { i.addEventListener('input', sync); }); sync();
        return { body: body };
      });
      if (P.texts.posts) texts('posts', sub('words', 'Instagram posts on your listing', 'Pick up to three of your public posts or reels to show on your listing. On Instagram, tap ⋯ on a post, then “Copy link”, and paste it here. Parents see the posts when they tap to load them, so Instagram is only asked for by those who want it. Please pick posts where no child can be named or recognized up close.'), P.texts.posts, function (f, t) {
        var cur = []; try { cur = JSON.parse(t['new'] || t.live || '[]') || []; } catch (e) { cur = []; }
        var ins = [1, 2, 3].map(function (n) { var i = field(f, 'pp-' + n + '-' + slug, 'Post ' + n, 'input', { type: 'text', inputMode: 'url', maxLength: 300, placeholder: 'https://www.instagram.com/p/…', autocomplete: 'off', spellcheck: false }); i.value = cur[n - 1] || ''; return i; });
        var body = el('input'); body.type = 'hidden'; f.appendChild(body);
        var sync = function () { body.value = JSON.stringify(ins.map(function (i) { return i.value.trim(); }).filter(Boolean)); };
        ins.forEach(function (i) { i.addEventListener('input', sync); }); sync();
        return { body: body };
      });
      // --- the program's own pin in Kids' Playground: a name, a color and a picture, drawn the way Kids' Playground draws it
      var KJS = host.getAttribute('data-kids'), KDATA = host.getAttribute('data-kids-data');
      if (KJS && KDATA && P.texts.pin) texts('pin', sub('words', 'Your pin in Kids’ Playground', 'Kids’ Playground is where children earn pins for the classes their parents confirm. Your listing can have a pin of its own: a child gets it only after going to ' + c.name + ', and it levels up from bronze to diamond as they keep going. It never shows to a child as something to go and get, and it carries no link or offer.', 'pin'), P.texts.pin, function (f, t) {
        var cur = {}; try { cur = JSON.parse(t['new'] || t.live || '{}') || {}; } catch (e) { cur = {}; }
        var name = field(f, 'pn-' + slug, 'The pin’s name', 'input', { type: 'text', maxLength: 28, placeholder: 'Dance Star' }); name.value = cur.n || '';
        var cs = el('fieldset', 'pm-pin-colors'); cs.appendChild(el('legend', null, 'Its color'));
        var COLORS = ['Red', 'Orange', 'Yellow', 'Green', 'Teal', 'Blue', 'Purple', 'Violet', 'Pink', 'Gray'], HEX = ['#C92A2A', '#E8590C', '#F59F00', '#2B8A3E', '#0B7285', '#1971C2', '#5F3DC4', '#AE3EC9', '#C2255C', '#495057'];
        var radios = COLORS.map(function (nm, i) {
          var lab = el('label', 'pm-pin-swatch'), r = el('input'); r.type = 'radio'; r.name = 'pc-' + slug; r.value = String(i); r.checked = (cur.c === undefined ? 5 : cur.c) === i;
          var sw = el('span'); sw.style.background = HEX[i]; lab.appendChild(r); lab.appendChild(sw); lab.appendChild(el('span', 'vh', nm)); lab.title = nm; cs.appendChild(lab); return r;
        });
        f.appendChild(cs);
        var pic = field(f, 'pi-' + slug, 'Its picture', 'select');
        [['star', 'A star'], ['heart', 'A heart'], ['bolt', 'A lightning bolt'], ['music', 'Music'], ['theater', 'Theater'], ['art', 'Art'], ['movement', 'Sports and dance'], ['stem', 'Science'], ['academics', 'Reading'], ['games', 'Games'], ['nature', 'Nature'], ['daycamp', 'Camp'], ['clubs', 'Clubs'], ['aftercare', 'After school'], ['rec-center', 'Rec center']].forEach(function (o) { var op = el('option', null, o[1]); op.value = o[0]; pic.appendChild(op); });
        pic.value = cur.i || 'star';
        var prev = el('div', 'pm-pin-prev'); prev.setAttribute('aria-hidden', 'true'); f.appendChild(prev);
        var body = el('input'); body.type = 'hidden'; f.appendChild(body);
        var color = function () { var v = 5; radios.forEach(function (r) { if (r.checked) v = +r.value; }); return v; };
        var draw = function () {
          body.value = JSON.stringify({ n: name.value, c: color(), i: pic.value });
          if (!window.pasKids || !window.pasKids.programPin) return;
          prev.textContent = '';
          [[1, 'Bronze'], [3, 'Gold'], [5, 'Diamond']].forEach(function (x) { var fig = el('figure'); fig.appendChild(window.pasKids.programPin(name.value || 'Your pin', color(), pic.value, x[0])); fig.appendChild(el('figcaption', null, x[1])); prev.appendChild(fig); });
        };
        [name, pic].forEach(function (x) { x.addEventListener('input', draw); x.addEventListener('change', draw); }); radios.forEach(function (r) { r.addEventListener('change', draw); });
        var ready = function () { window.pasKids.load(KDATA).then(draw, draw); };
        if (window.pasKids && window.pasKids.load) ready();
        else { var sc = document.createElement('script'); sc.src = KJS; sc.onload = ready; document.head.appendChild(sc); }
        draw();
        return { body: body };
      });
      // --- questions
      sub('words', 'Questions from parents', 'Your listing has an “Ask a question” button. A parent’s question comes by email to ' + (cMe ? cMe.email : 'you') + (P.mode === 'preview' ? ' (for now only you can see the button)' : '') + ', and to anyone else who holds this listing. Reply to that email to answer them. We pass it along and don’t keep a copy.', 'ask');
      // --- fuller numbers
      var M = P.more, nums = sub('over', 'More numbers', 'Month by month for as long as we’ve counted, up to a year. Numbers only: nothing about who.', 'numbers');
      var tiles = el('div', 'claim-nums');
      [[M.follows, 'person follows it for sign-up emails', 'people follow it for sign-up emails'], [M.favs, 'family saved it as a favorite', 'families saved it as a favorite']].forEach(function (t) {
        var tile = el('div', 'claim-num'); tile.appendChild(el('b', null, String(t[0]))); tile.appendChild(el('span', null, t[0] === 1 ? t[1] : t[2])); tiles.appendChild(tile);
      });
      nums.appendChild(tiles);
      if (M.months.length) {
        var wrap = el('div', 'stat-scroll'), tb = el('table', 'stat-table pm-months'), thead = el('thead'), hr = el('tr'), body = el('tbody');
        var mCols = ['view', 'signup', 'site', 'plan', 'email', 'ask'].concat(c.requests ? ['request'] : []);   // asks for pickup, while they are on (Phase 14)
        [['Month'], ['Opened'], ['Sign-up clicks'], ['Website clicks'], ['Put on a plan'], ['Asked for emails'], ['Questions']].concat(c.requests ? [['Asked about pickup']] : []).forEach(function (h, i) { var th = el('th', null, h[0]); th.scope = 'col'; hr.appendChild(th); });
        thead.appendChild(hr); tb.appendChild(thead);
        M.months.slice().reverse().forEach(function (m) {
          var tr = el('tr'), th = el('th', null, new Date(m.m + '-15T12:00:00Z').toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })); th.scope = 'row'; tr.appendChild(th);
          mCols.forEach(function (k) { tr.appendChild(el('td', null, String(m[k] || 0))); });
          body.appendChild(tr);
        });
        tb.appendChild(body); wrap.appendChild(tb); nums.appendChild(wrap);
      } else nums.appendChild(el('p', 'hint', 'Nothing counted yet.'));
      if (M.schools.length) {
        nums.appendChild(el('p', 'pm-label', 'Schools saved by the people who opened your listing, last three months'));
        var ul = el('ul', 'pm-schools');
        M.schools.forEach(function (x) { var li = el('li'); li.appendChild(el('b', null, x.name)); li.appendChild(el('span', null, ' ' + x.n + (x.n === 1 ? ' visit' : ' visits'))); ul.appendChild(li); });
        nums.appendChild(ul);
        nums.appendChild(el('p', 'hint', 'Only visits from a browser that has a school saved are counted here, so this is a share of the whole.'));
      }
      // --- a flyer with a code to scan (the badge for their website comes with every claimed listing)
      var kit = sub('word', 'A flyer', 'A page to print or post that sends families to your listing.', 'flyer');
      var pageUrl = ''; try { pageUrl = new URL(listingUrl, location.href).href.split('#')[0].split('?')[0]; } catch (e) { pageUrl = ''; }
      var flyAct = el('div', 'actions'), flyBtn = btn('btn', 'Make the flyer'), flySay = el('span', 'hint'); flySay.setAttribute('aria-live', 'polite');
      var flyBox = el('div', 'pm-flyer'); flyBox.hidden = true;
      flyAct.appendChild(flyBtn); flyAct.appendChild(flySay); kit.appendChild(flyAct); kit.appendChild(flyBox);
      flyBtn.addEventListener('click', function () {
        flySay.textContent = 'Drawing it…';
        var draw = function () {
          var rows = window.pasQR ? window.pasQR(pageUrl + '?utm_source=flyer&utm_medium=qr') : null;
          if (!rows) { flySay.textContent = 'The flyer couldn’t be drawn here.'; return; }
          var cv = flyer(c.name, pageUrl, rows);
          flyBox.textContent = ''; cv.className = 'pm-flyer-pic'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'A flyer for ' + c.name + ' with a code to scan');
          flyBox.appendChild(cv);
          var acts = el('div', 'actions'), save = btn('btn primary', 'Save the flyer');
          save.addEventListener('click', function () {
            cv.toBlob(function (blob) { var a = el('a'); a.href = URL.createObjectURL(blob); a.download = slug.replace(/^[pc]-/, '') + '-flyer.png'; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000); flySay.textContent = 'Saved. It prints on one letter-size page.'; }, 'image/png');
          });
          acts.appendChild(save); flyBox.appendChild(acts);
          flyBox.hidden = false; flySay.textContent = 'Scanning the code opens your listing.';
        };
        if (window.pasQR) { draw(); return; }
        var sc = document.createElement('script'); sc.src = claimsBox.getAttribute('data-qr') || ''; sc.onload = draw; sc.onerror = function () { flySay.textContent = 'The flyer couldn’t be loaded. Check your connection and try again.'; };
        document.head.appendChild(sc);
      });
    };
    // The flyer: one letter-size page with the program's name and a code that opens its listing.
    var flyer = function (name, url, rows) {
      var W = 1275, H = 1650, cv = document.createElement('canvas'), x = cv.getContext('2d');
      cv.width = W; cv.height = H;
      var DISPLAY = '"Figtree","Arial Black","Helvetica Neue",Arial,sans-serif', BODY = '"Atkinson Hyperlegible","Segoe UI",system-ui,sans-serif', NAVY = '#0B2140', YELLOW = '#F3C613';
      var fit = function (text, font, size, max, min) { do { x.font = font.replace('SIZE', size); size -= 4; } while (x.measureText(text).width > max && size > min); return x.font; };
      var wrap = function (text, max) { var words = text.split(' '), lines = [], line = ''; words.forEach(function (w) { var t = line ? line + ' ' + w : w; if (x.measureText(t).width > max && line) { lines.push(line); line = w; } else line = t; }); if (line) lines.push(line); return lines; };
      x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, W, H);
      var sky = x.createLinearGradient(0, 0, 0, 250); sky.addColorStop(0, '#96C9FF'); sky.addColorStop(1, '#C3E1FF');
      x.fillStyle = sky; x.fillRect(0, 0, W, 250);
      // the bus and the site's name
      x.fillStyle = YELLOW; x.beginPath(); if (x.roundRect) x.roundRect(90, 92, 84, 44, 12); else x.rect(90, 92, 84, 44); x.fill();
      x.fillStyle = NAVY; x.beginPath(); x.arc(112, 142, 11, 0, 7); x.fill(); x.beginPath(); x.arc(154, 142, 11, 0, 7); x.fill();
      x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.font = '800 52px ' + DISPLAY; x.fillText('Philly After School', 200, 138);
      x.font = '400 30px ' + BODY; x.fillStyle = '#1F3A60'; x.fillText('After-school programs in Philadelphia, by the school your child goes to', 92, 205);
      // the ask
      x.textAlign = 'center'; x.fillStyle = '#1F3A60'; x.font = '700 44px ' + BODY; x.fillText('Find us on Philly After School', W / 2, 345);
      x.fillStyle = NAVY; fit(name, '850 SIZEpx ' + DISPLAY, 104, W - 180, 52);
      var nameLines = wrap(name, W - 180).slice(0, 2), ny = 450;
      nameLines.forEach(function (l, i) { x.fillText(l, W / 2, ny + i * 100); });
      var top = ny + (nameLines.length - 1) * 100 + 60;
      // the code, on white with room around it
      var n = rows.length, side = Math.min(700, H - top - 430), cell = Math.floor(side / (n + 8)), size = cell * n, qx = Math.round((W - size) / 2), qy = top + cell * 4;
      x.fillStyle = '#FFFFFF'; x.fillRect(qx - cell * 4, qy - cell * 4, size + cell * 8, size + cell * 8);
      x.strokeStyle = YELLOW; x.lineWidth = 10; x.strokeRect(qx - cell * 4, qy - cell * 4, size + cell * 8, size + cell * 8);
      x.fillStyle = '#000000';
      for (var r = 0; r < n; r++) for (var c2 = 0; c2 < n; c2++) if (rows[r].charAt(c2) === '1') x.fillRect(qx + c2 * cell, qy + r * cell, cell, cell);
      var under = qy + size + cell * 4 + 78;
      x.fillStyle = NAVY; x.font = '800 46px ' + DISPLAY; x.fillText('Point your phone’s camera here', W / 2, under);
      x.fillStyle = '#1F3A60'; x.font = '400 34px ' + BODY;
      wrap('See our hours, cost and pickup, when sign-ups open, and what other parents say.', W - 260).forEach(function (l, i) { x.fillText(l, W / 2, under + 60 + i * 46); });
      // the address, for anyone typing it
      x.fillStyle = '#0A3566'; x.fillRect(0, H - 150, W, 150);
      x.fillStyle = '#FFFFFF'; fit(url.replace(/^https?:\/\//, ''), '700 SIZEpx ' + BODY, 38, W - 160, 22); x.fillText(url.replace(/^https?:\/\//, ''), W / 2, H - 82);
      x.fillStyle = '#CFE3FB'; x.font = '400 26px ' + BODY; x.fillText('Free for families', W / 2, H - 38);
      return cv;
    };
    var dropBtn = function (item, c) {
      if (c.status !== 'declined') {
        var drop = btn('clear', 'Give up this claim');
        twoTap(drop, 'Tap again to give it up', function () {
          call('claim_drop', { listing: c.listing }).then(function (r) { if (!r.ok) { said = r.message; saidBad = true; } else { said = 'You no longer hold ' + c.name + '.'; saidBad = false; cClaims = r.claims || []; } render(); });
        });
        item.appendChild(drop);
      }
      return item;
    };

    // Someone who already holds a listing came to look after it, not to be told why to claim one: the page's heading
    // says so, the strip of account tabs is across the top, and the sections about claiming are folded away.
    var heroH = document.querySelector('.hero h1'), heroP = document.querySelector('.hero .lede'), heroWas = heroH && heroP ? [heroH.innerHTML, heroP.innerHTML] : null;
    var aboutOpen = false, addOpen = false;
    var cHero = document.querySelector('.acct-hero-form'), cHome = document.querySelector('.acct-main');
    var seatClaims = function (up) {   // up: beside the heading; down: the page, where a listing's tools have room
      var to = up ? cHero : cHome; if (to && claimsBox.parentNode !== to) to.appendChild(claimsBox);
      document.documentElement.classList.toggle('form-up', up);
    };
    var render = function (keepFocus) {
      claimsBox.textContent = '';
      var held = {};
      cClaims.forEach(function (c) { held[c.listing] = c; });
      var holder = cState === 'in' && cClaims.length > 0;
      // The frame (step M5): up for someone whose claim stands, and until the site has answered for a device that says so.
      var stands = cState === 'in' && cClaims.some(function (c) { return c.status === 'ok' && !c.gone; });
      if (LF && cState === 'in') set('pas-lf', stands || !cClaims.length ? null : '0');   // a claim that only waits: no frame next time either
      var framed = LF && (stands || lfWait) && get('pas-edit') !== '1';
      if (framed) seatClaims(false);   // out of the page's band before that goes
      lfFrame(framed);
      // The listing's page (step M3): which listing is open. A link's ?l= and #part are read once, after the first draw
      // with the listings; then the one picked, the last one opened on this device, or the first that stands.
      var lpOn = LP && holder, cur = null, plain = lfOn && !lpUrl.done && !lpUrl.l;
      if (lpOn) {
        if (!lpUrl.done) {
          lpUrl.done = true;
          if (held[lpUrl.l]) {
            lpCur = lpUrl.l; set('pas-lp-open', lpCur); if (LP_HASH.indexOf(lpUrl.part) > -1) lpWant = { listing: lpCur, part: lpUrl.part };
            if (lpUrl.part === 'premium' && lpSpotsOn(held[lpCur]) && !pmItem(held[lpCur])) { lpView[lpCur] = 'premium'; lpWant = { listing: lpCur, part: 'look' }; }   // (step M4: premium is in the page; from step M6 it has an item in the frame)
          }
          if (wanted && held[wanted]) { sset('pas-claim', null); wanted = ''; }   // a link to a listing they hold opens it, and isn't a claim to make
        }
        cur = held[lpCur] || held[get('pas-lp-open') || ''] || cClaims.filter(function (c) { return c.status === 'ok' && !c.gone; })[0] || cClaims[0];
        lpCur = cur.listing;
        // In the frame the open item is in the address, so #part alone opens it too: a reload, or Back from another page.
        if (plain && LP_HASH.indexOf(lpUrl.part) > -1) {
          lpWant = { listing: lpCur, part: lpUrl.part };
          if (lpUrl.part === 'premium' && lpSpotsOn(cur) && !pmItem(cur)) { lpView[lpCur] = 'premium'; lpWant.part = 'look'; }
        }
      }
      if (!lfOn) seatClaims(!holder && !(cState === 'out' && !cMe && signedInHint()));   // while a signed-in person is still being looked up, stay down: their listings may be about to show
      claimsBox.className = claimsBox.className.replace(/ (holds|about-open|lp-on)/g, '') + (holder ? ' holds' + (aboutOpen || tabsAll() ? ' about-open' : '') + (lpOn ? ' lp-on' : '') : '');
      var oldPick = document.querySelector('.hero .lp-pick'); if (oldPick) oldPick.parentNode.removeChild(oldPick);
      if (heroWas && get('pas-edit') !== '1') {   // (the owner editing the site's wording sees the page's own words)
        if (lpOn && !lfOn) lpBand(cur, heroH, heroP);
        else if (holder && !lpOn) { heroH.textContent = cClaims.length === 1 ? 'Your listing' : 'Your listings'; heroP.textContent = 'Keep the dates, costs and hours right, say whether there’s space, and see how many families are finding you.'; }
        else if (heroH.innerHTML !== heroWas[0]) { heroH.innerHTML = heroWas[0]; heroP.innerHTML = heroWas[1]; }
      }
      if (holder && !lpOn) {   // (on the listing's page the strip of account tabs goes, and "Signed in as" is in the foot)
        acctStrip(claimsBox, 'listings', true, 'managers/', null);
        var top = el('p', 'acct-top', 'Signed in as '), topOut = btn('linklike', 'Sign out');
        top.appendChild(el('b', null, cMe.email)); top.appendChild(document.createTextNode('. ')); top.appendChild(topOut);
        topOut.addEventListener('click', function () { call('logout', {}).then(function () { set('pas-in', null); cMe = null; cClaims = []; cDomain = ''; cState = 'out'; said = ''; render(); }); });
        claimsBox.appendChild(top);
      }
      if (lpOn && lfOn) {   // in the frame, whose page this is: above everything, whichever part is open
        var lfN = el('p', 'lf-name'); lfN.appendChild(el('b', null, cur.name));
        lfN.appendChild(document.createTextNode(' · ' + (cur.gone ? 'This listing has been taken off the site.' : cur.status === 'ok' ? 'Claimed by you' : STATUS[cur.status] || cur.status)));
        claimsBox.appendChild(lfN);
      }
      if (said) { var sp = el('p', 'g-status ' + (saidBad ? 'bad' : 'good'), said); sp.setAttribute('role', 'status'); claimsBox.appendChild(sp); }
      if (rbTok) {   // from the read-back email (step M1)
        var rbBox = el('section', 'panel claim-readback'); rbBox.id = 'readback';
        if (rbDone) { var rdp = el('p', 'g-status ' + (rbBad ? 'bad' : 'good'), rbDone); rdp.setAttribute('role', 'status'); rbBox.appendChild(rdp); }
        else if (!rbView) rbBox.appendChild(el('p', 'hint', 'Opening your update…'));
        else if (!rbView.ok) rbBox.appendChild(el('p', 'g-status bad', rbView.message || 'That link didn’t open.'));
        else {
          rbBox.appendChild(el('h2', null, 'Is this how your update to ' + rbView.reading.name + ' should read?'));
          rbBox.appendChild(rbTable(rbView.reading));
          if (rbView.said) rbBox.appendChild(el('p', 'hint', rbView.said));
          else {
            rbBox.appendChild(el('p', 'hint', 'Nothing has changed on your listing yet. “That’s right” puts it on; “Not quite” opens your update again to fix it.'));
            var rbActs = el('div', 'actions'), rbYes = btn(rbWant === 'yes' ? 'btn primary' : 'btn', 'That’s right'), rbNo = btn(rbWant === 'no' ? 'btn primary' : 'btn', 'Not quite');
            [[rbYes, 'yes'], [rbNo, 'no']].forEach(function (b) {
              b[0].addEventListener('click', function () {
                rbYes.disabled = true; rbNo.disabled = true;
                rbAnswer({ t: rbTok, a: b[1] }, function (text, bad) {
                  rbDone = text + (b[1] === 'no' && cState !== 'in' && !bad ? ' Sign in below with the address the email went to, and your update is in the form under ' + (LP ? 'Days, hours and price.' : 'the listing’s Update tab.') : ''); rbBad = bad;
                  try { history.replaceState(null, '', location.pathname); } catch (e) { /* the box still says what happened */ }
                  if (cState === 'in') reload().then(render); else render();
                });
              });
            });
            rbActs.appendChild(rbYes); rbActs.appendChild(rbNo); rbBox.appendChild(rbActs);
          }
        }
        claimsBox.appendChild(rbBox);
      }
      if (lfOn && !lpOn) {   // the frame, waiting for the site's answer
        var lfP = el('p', 'hint', 'Opening your listing…'); lfP.setAttribute('role', 'status'); claimsBox.appendChild(lfP);
        lfBar(null); lfSide(lfUp.side, null); lfSide(lfUp.menu, null);
        return;
      }

      if (cState === 'name') {   // a new account: a name first, so we know who is claiming
        var fin = el('section', 'panel');
        fin.appendChild(el('h2', null, 'First, your name'));
        var fl = el('p', null, 'Signed in as '); fl.appendChild(el('b', null, cMe.email)); fin.appendChild(fl);
        var ff = el('form', 'g-form'), fn = nameFields('dir-', cMe);
        ff.appendChild(fn.box);
        ff.appendChild(el('p', 'hint', 'Only the person who runs this site sees your name. It is never shown on a listing. ' + LIST_NOTE));
        var fs = el('p', 'g-status'); fs.setAttribute('aria-live', 'polite'); ff.appendChild(fs);
        var fb = el('button', 'btn primary', 'Continue'); fb.type = 'submit'; ff.appendChild(fb);
        ff.addEventListener('submit', function (e) {
          e.preventDefault(); fb.disabled = true;
          saveNames(cMe, fn.first.value, fn.last.value).then(function (r) { fb.disabled = false; if (!r.ok) { fs.textContent = r.message; fs.className = 'g-status bad'; return; } signedIn(cMe); });
        });
        fin.appendChild(ff); claimsBox.appendChild(fin); fn.first.focus();
        return;
      }

      if (cState === 'in') {
        var who = el('section', 'panel'); who.id = 'claim-who';
        var wp = el('p', null, 'Signed in as '); wp.appendChild(el('b', null, cMe.email)); wp.appendChild(document.createTextNode('. '));
        if (PERSONAL.test(cDomain)) wp.appendChild(document.createTextNode('That’s a personal address, so it can’t claim a listing. Sign out and sign in with your work email: the one at your program’s website address.'));
        else { wp.appendChild(document.createTextNode('You can claim listings whose website is at ')); wp.appendChild(el('b', null, cDomain || 'your address')); wp.appendChild(document.createTextNode('.')); }
        who.appendChild(wp);
        var wa = el('div', 'actions');
        var acct = el('a', 'btn', 'Your account'); acct.href = page('account/'); wa.appendChild(acct);
        var so = btn('btn', 'Sign out'); so.addEventListener('click', function () { call('logout', {}).then(function () { set('pas-in', null); cMe = null; cClaims = []; cDomain = ''; cState = 'out'; said = ''; render(); }); }); wa.appendChild(so);
        who.appendChild(wa); if (!holder) claimsBox.appendChild(who);
        var lpItem = null;
        if (cClaims.length) {
          var mine = el('section', lpOn ? 'lp-wrap' : 'panel');
          if (lpOn) {
            // the listing's page (step M3): one listing, with the band in the box when the page's heading can't be it
            if (!lfOn && (get('pas-edit') === '1' || !heroWas)) { var bh = el('h2', 'lp-band-h'), bp = el('p', 'lp-band'); mine.appendChild(bh); mine.appendChild(bp); lpBand(cur, bh, bp); }
            lpItem = claimItem(cur, true); mine.appendChild(lpItem);
          } else {
            if (get('pas-edit') === '1' || !heroWas) mine.appendChild(el('h2', null, cClaims.length === 1 ? 'Your listing' : 'Your listings'));   // otherwise the page's own heading says it
            cClaims.forEach(function (c) { mine.appendChild(claimItem(c)); });
          }
          if (cClaims.some(function (c) { return c.status === 'ok' && !c.gone; })) {
            // the emails about their own listing: on unless they say otherwise
            var mailRow = el('p', 'claim-mail'), mailLab = el('label', 'g-check'), mailBox = document.createElement('input'), mailNote = el('span', 'hint');
            mailBox.type = 'checkbox'; mailBox.id = 'claim-mail'; mailBox.checked = cMail; mailNote.setAttribute('aria-live', 'polite');
            mailLab.appendChild(mailBox); mailLab.appendChild(document.createTextNode(' Email me about my listing: its numbers once a month, new reviews, and new followers'));
            mailBox.addEventListener('change', function () {
              var want = mailBox.checked; mailBox.disabled = true;
              call('mgr_mail', { on: want }).then(function (r) {
                mailBox.disabled = false;
                if (!r.ok) { mailBox.checked = !want; mailNote.textContent = ' ' + (r.message || 'That didn’t save. Try again.'); return; }
                cMail = want; mailNote.textContent = want ? ' On.' : ' Off. Emails about your claim and what you send in still come.';
              });
            });
            mailRow.appendChild(mailLab); mailRow.appendChild(mailNote); (lpItem ? lpItem.lpFoot : mine).appendChild(mailRow);
          }
          claimsBox.appendChild(mine);
        }
      }

      // signing in, once someone has picked the listing they want
      if (cState === 'out' && wanted && byKey[wanted]) {
        var sbox = el('div', 'panel'); sbox.id = 'claim-signin'; claimsBox.appendChild(sbox);
        signInBox(sbox, 'managers', function (d) { signedIn(d.user); },
          'To claim ' + byKey[wanted].name + ', sign in with an email address at ' + (byKey[wanted].domain || 'its website') + '. No password. We send a 6-digit code and you type it here.');
        var sh = sbox.querySelector('h3'); if (sh) sh.textContent = 'Sign in to claim ' + byKey[wanted].name;
      }

      // find a listing
      var add = el('section', 'panel'); add.id = 'claim-search';
      add.appendChild(el('h2', null, cState === 'in' && cClaims.length ? 'Claim another listing' : 'Find your listing'));
      if (holder) add.appendChild(el('p', 'hint', PERSONAL.test(cDomain) ? (CLAIM_CODE ? 'You’re signed in with a personal address: claim with a code sent to the address your listing’s website shows.' : 'You’re signed in with a personal address, which can’t claim a listing.') : 'You can claim listings whose website is at ' + (cDomain || 'your address') + '.' + (CLAIM_CODE ? ' Others, with a code sent to the address their website shows.' : '')));
      var sl = el('label', null, 'Search by name'); sl.htmlFor = 'claim-find';
      var si = el('input'); si.id = 'claim-find'; si.type = 'search'; si.autocomplete = 'off'; si.placeholder = 'Start typing your program’s name'; si.value = findText;
      var results = el('ul', 'g-list claim-results');
      var note = el('p', 'hint');
      add.appendChild(sl); add.appendChild(si); add.appendChild(results); add.appendChild(note);
      // A claim that stood or waits: the page says so and redraws.
      var claimed = function (l, r) {
        sset('pas-claim', null); wanted = ''; findText = '';
        said = r.status === 'ok' ? 'It’s yours: ' + l.name + ' now shows as claimed. Send an update whenever something changes.' : 'Asked. A person checks your claim on ' + l.name + ', and you’ll get an email either way.';
        saidBad = false; cClaims = r.claims || []; tellRole();
        render();
        window.scrollTo(0, Math.max(0, claimsBox.getBoundingClientRect().top + window.pageYOffset - 90));
      };
      // Claims by code: the address doesn't match, so a code goes to the address the listing's website shows (the
      // server says it, partly hidden), or a person checks the claim. box: where the choices go; r: claim_add's answer.
      var otherWay = function (l, box, r) {
        box.textContent = '';
        box.appendChild(el('p', 'hint', r && r.message ? r.message : 'Your address isn’t at ' + (l.domain || 'its website') + '.'));
        var row = el('div', 'actions'), status = el('p', 'g-status'); status.setAttribute('aria-live', 'polite');
        if (!r || r.code) {
          var send = btn('btn primary', r && r.code ? 'Send a code to ' + r.code : 'Send a code to the address its website shows');
          send.addEventListener('click', function () {
            send.disabled = true; status.className = 'g-status'; status.textContent = 'Sending…';
            call('claim_code_start', { listing: l.key }).then(function (d) {
              send.disabled = false;
              if (d.ok && d.status === 'ok') { claimed(l, d); return; }
              if (!d.ok) { status.textContent = d.message; status.className = 'g-status bad'; if (d.error === 'no-email') send.hidden = true; return; }
              pushStep('code_sent');
              box.textContent = '';
              box.appendChild(el('p', 'hint', 'We sent a 6-digit code to ' + d.to + ', the address ' + l.name + '’s website shows. Ask whoever reads that inbox for it, then type it here. It works for 2 hours.'));
              var f = el('form', 'g-form'), code = field(f, 'cc-' + l.key.replace(/[^a-z0-9]/g, '-'), 'The code', 'input', { type: 'text', inputMode: 'numeric', autocomplete: 'one-time-code', maxLength: 7 });
              var st2 = el('p', 'g-status'); st2.setAttribute('aria-live', 'polite'); f.appendChild(st2);
              var a2 = el('div', 'actions'), go = el('button', 'btn primary', 'Claim it'); go.type = 'submit'; a2.appendChild(go); f.appendChild(a2);
              f.addEventListener('submit', function (e) {
                e.preventDefault(); go.disabled = true; st2.className = 'g-status'; st2.textContent = 'Checking…';
                call('claim_code_finish', { req: d.req, code: code.value }).then(function (fin) {
                  go.disabled = false;
                  if (!fin.ok) { st2.textContent = fin.message; st2.className = 'g-status bad'; return; }
                  pushStep(fin.status === 'ok' ? 'claimed_by_code' : 'waiting');
                  claimed(l, fin);
                });
              });
              box.appendChild(f);
              code.focus();
            });
          });
          row.appendChild(send);
        }
        var ask = btn('btn', 'Ask a person to check');
        ask.addEventListener('click', function () {
          ask.disabled = true; status.className = 'g-status'; status.textContent = 'Asking…';
          call('claim_add', { listing: l.key, ask: true }).then(function (d) {
            ask.disabled = false;
            if (!d.ok) { status.textContent = d.message; status.className = 'g-status bad'; return; }
            pushStep('waiting'); claimed(l, d);
          });
        });
        row.appendChild(ask);
        box.appendChild(row); box.appendChild(status);
      };
      var claim = function (l, b, st) {
        b.disabled = true; st.className = 'g-status'; st.textContent = 'Checking…';
        call('claim_add', { listing: l.key }).then(function (r) {
          b.disabled = false;
          pushStep(r.ok ? (r.status === 'ok' ? 'claimed' : 'waiting') : (r.error === 'domain' ? 'address_mismatch' : 'refused'));
          if (!r.ok && r.error === 'domain' && r.ask) { b.hidden = true; st.className = ''; otherWay(l, st, r); return; }
          if (!r.ok) { st.textContent = r.message; st.className = 'g-status bad'; return; }
          sset('pas-claim', null); wanted = ''; findText = '';
          said = r.status === 'ok' ? 'It’s yours: ' + l.name + ' now shows as claimed. Send an update whenever something changes.' : 'Asked. ' + l.name + ' is on a website many people share, so a person checks the claim. You’ll get an email either way.';
          saidBad = false; cClaims = r.claims || []; tellRole();
          render();
          window.scrollTo(0, Math.max(0, claimsBox.getBoundingClientRect().top + window.pageYOffset - 90));
        });
      };
      var show = function () {
        var text = si.value.trim().toLowerCase();
        findText = si.value;
        results.textContent = '';
        var pool = LIST.map(function (l) { return byKey[l[0]]; }).filter(function (l) { return !held[l.key]; });
        var hits = text.length < 2 ? (wanted && byKey[wanted] && !held[wanted] ? [byKey[wanted]] : (cState === 'in' && cDomain ? pool.filter(function (l) { return l.domain === cDomain; }) : []))
          : pool.filter(function (l) { return !l.hidden && l.name.toLowerCase().indexOf(text) > -1; });
        hits.slice(0, 8).forEach(function (l) {
          var li3 = el('li');
          li3.appendChild(el('b', null, l.name));
          var st = el('p', 'g-status'); st.setAttribute('aria-live', 'polite');
          if (cState === 'in') {
            var same = !!cDomain && l.domain === cDomain;
            li3.appendChild(el('span', 'hint', l.domain ? 'Website at ' + l.domain + (same ? (l.match ? '. Your address matches.' : '. Your address matches, and a person checks this one.') : '. You’re signed in at ' + cDomain + ', which doesn’t match.') : 'No website we can check.'));
            if (same) { var b = btn('btn primary', 'Claim this listing'); b.addEventListener('click', function () { claim(l, b, st); }); li3.appendChild(b); }
            else if (CLAIM_CODE) { var bo = btn('btn primary', 'Claim this listing'); bo.addEventListener('click', function () { claim(l, bo, st); }); li3.appendChild(bo); }
            else li3.appendChild(el('span', 'hint', 'To claim it, sign out and sign in with an address at ' + (l.domain || 'its website') + '.'));
          } else {
            li3.appendChild(el('span', 'hint', l.domain ? 'Website at ' + l.domain + '. You’ll need an email address there to claim it.' : 'No website we can check.'));
            if (wanted === l.key) li3.appendChild(el('span', 'claim-status', 'Sign in above to claim it'));
            else {
              var pickIt = btn('btn primary', 'Claim this listing');
              pickIt.addEventListener('click', function () {
                wanted = l.key; sset('pas-claim', l.key); pushStep('picked');
                render();
                var box = document.getElementById('claim-signin');
                if (box) { window.scrollTo(0, Math.max(0, box.getBoundingClientRect().top + window.pageYOffset - 90)); var em = box.querySelector('input[type=email]'); if (em) em.focus(); }
              });
              li3.appendChild(pickIt);
            }
          }
          li3.appendChild(st);
          results.appendChild(li3);
        });
        // A place with several listings (an after-school program and a camp, say) can take them all in one go.
        var mine = cState === 'in' && cDomain && text.length < 2 ? pool.filter(function (l) { return l.domain === cDomain; }) : [];
        if (mine.length > 1) {
          var allLi = el('li', 'claim-all');
          allLi.appendChild(el('b', null, mine.length + ' listings have a website at ' + cDomain));
          var allSt = el('p', 'g-status'); allSt.setAttribute('aria-live', 'polite');
          var allBtn = btn('btn primary', 'Claim all ' + mine.length);
          allBtn.addEventListener('click', function () {
            allBtn.disabled = true; allSt.className = 'g-status'; allSt.textContent = 'Checking…';
            var got = 0, waiting = 0, bad = '', last = null;
            var next = function (i) {
              if (i >= mine.length) {
                if (last) { cClaims = last; tellRole(); }
                sset('pas-claim', null); wanted = ''; findText = '';
                said = (got ? got + (got === 1 ? ' listing is yours' : ' listings are yours') + ' and now show as claimed. ' : '') + (waiting ? waiting + (waiting === 1 ? ' is' : ' are') + ' on a website many people share, so a person checks ' + (waiting === 1 ? 'that claim' : 'those claims') + '. ' : '') + (bad ? bad : '');
                saidBad = !got && !waiting; pushStep(got ? 'claimed_all' : waiting ? 'waiting' : 'refused');
                render(); window.scrollTo(0, Math.max(0, claimsBox.getBoundingClientRect().top + window.pageYOffset - 90));
                return;
              }
              call('claim_add', { listing: mine[i].key }).then(function (r) {
                if (r.ok) { if (r.status === 'ok') got++; else waiting++; last = r.claims || last; } else bad = r.message || 'One of them couldn’t be claimed.';
                next(i + 1);
              });
            };
            next(0);
          });
          allLi.appendChild(allBtn); allLi.appendChild(allSt);
          results.insertBefore(allLi, results.firstChild);
        }
        note.textContent = text.length < 2
          ? (hits.length || cState !== 'in' ? '' : 'No listing has a website at ' + (cDomain || 'your address') + '. Search by name to check, or suggest your program.')
          : (hits.length ? (hits.length > 8 ? 'Showing the first 8. Keep typing to narrow it.' : '') : 'Listing not here? ');
        if (text.length >= 2 && !hits.length) { var sg = el('a', null, 'Suggest your program or camp'); sg.href = page('suggest/'); note.appendChild(sg); note.appendChild(document.createTextNode(', with its website, and claim it once it’s up.')); }
      };
      si.addEventListener('input', show);
      show();
      if (cState === 'out' && !wanted) {
        var have = el('p', 'hint', 'Already claimed yours? ');
        var hl = btn('linklike', 'Sign in');
        hl.addEventListener('click', function () {
          var box = el('div', 'panel'); box.id = 'claim-signin'; claimsBox.insertBefore(box, add);
          signInBox(box, 'managers', function (d) { signedIn(d.user); }, 'Sign in with your work email. No password. We send a 6-digit code and you type it here.');
          var h = box.querySelector('h3'); if (h) h.textContent = 'Sign in';
          have.hidden = true;
        });
        have.appendChild(hl); add.appendChild(have);
      }
      if (holder) {
        // Folded away until asked for, unless there is something in it to see: another listing at the same website, or a search under way.
        var more = LIST.some(function (l) { var x = byKey[l[0]]; return x && !held[x.key] && !!cDomain && x.domain === cDomain; });
        var showAdd = addOpen || more || !!findText || tabsAll();
        var fold = el('div', 'actions claim-more');
        if (!showAdd) {
          var openAdd = btn('btn', 'Claim another listing');
          openAdd.addEventListener('click', function () { addOpen = true; render(true); });
          fold.appendChild(openAdd);
        }
        if (!aboutOpen && !tabsAll()) {
          var openAbout = btn('btn', 'How claiming works');
          openAbout.addEventListener('click', function () { aboutOpen = true; render(); var why = document.getElementById('why'); if (why && why.scrollIntoView) why.scrollIntoView(); });
          fold.appendChild(openAbout);
        }
        if (lpItem) {   // the listing's page (step M3): these are in its foot, then "Give up this claim" and who is signed in
          var foot = lpItem.lpFoot;
          if (fold.firstChild) foot.appendChild(fold);
          lpItem.lpDrop();
          var signed = el('p', 'lp-signed', 'Signed in as '), signedOut = btn('linklike', 'Sign out');
          signed.appendChild(el('b', null, cMe.email)); signed.appendChild(document.createTextNode('. ')); signed.appendChild(signedOut);
          signedOut.addEventListener('click', lfOut);
          foot.appendChild(signed);
          if (showAdd) (lfOn ? lfSecs.foot : claimsBox).appendChild(add);
        } else {
          if (showAdd) claimsBox.appendChild(add);
          if (fold.firstChild) claimsBox.appendChild(fold);
        }
      } else claimsBox.appendChild(add);
      if (lpItem && lfOn) { lfBar(cur); lfSide(lfUp.side, cur); lfSide(lfUp.menu, cur); lfShow(); }   // the frame's bar and menus, and the item that is open
      if (keepFocus) { var again = document.getElementById('claim-find'); if (again) again.focus(); }
      // a part asked for before this draw (a link's #part, "Not quite", "Post an event"): open it, cursor in the field
      if (lpItem && lpWant && lpWant.listing === lpCur) { var w = lpWant; lpWant = null; goPart(lpItem, held[w.listing], w.part, w.focus); }
    };

    if (!API) { cState = 'out'; render(); claimsBox.appendChild(el('p', 'g-status', 'Claiming doesn’t work in this preview copy of the site.')); }
    else if (!signedInHint()) { cState = 'out'; render(); }   // nothing to wait for: the search is there at once
    else {
      cState = 'out'; render();
      call('me').then(function (d) {
        if (d.ok && d.user) { set('pas-in', '1'); signedIn(d.user); }
        else { if (d.ok) set('pas-in', null); if (lfWait) { lfWait = false; render(); } }   // not signed in after all, or no answer: the public page
      });
    }
  }

  // Forget, on this device, which rosters were shared or kept in a profile (after deleting the account).
  function unlinkAll() {
    try {
      var r = JSON.parse(window.localStorage.getItem('pas-rosters') || 'null');
      if (r && Array.isArray(r.kids)) { r.kids.forEach(function (k) { delete k.groups; delete k.prof; delete k.profOff; }); delete r.sumProf; delete r.offProf; delete r.sumProfOff; delete r.offProfOff; window.localStorage.setItem('pas-rosters', JSON.stringify(r)); }
    } catch (e) { /* nothing saved */ }
    set('pas-prof-school', null);
    adoptGrades([]); adoptAges([]);
  }
  // A week taken out of the profile: this device's copy stays, it stops being sent, and it is marked (profOff) so it
  // doesn't keep itself again.
  function unkeep(weekId) {
    try {
      var r = JSON.parse(window.localStorage.getItem('pas-rosters') || 'null');
      if (r && Array.isArray(r.kids)) { r.kids.forEach(function (k) { if (k.prof && k.prof.id === weekId) { delete k.prof; k.profOff = 1; } }); window.localStorage.setItem('pas-rosters', JSON.stringify(r)); }
    } catch (e) { /* nothing saved */ }
  }

  // =====================================================================================================
  // A group's page: first names and programs, by day and by child. Only an approved, signed-in member gets the data.
  // =====================================================================================================
  var groupBox = document.getElementById('group');
  if (groupBox) {
    var info = JSON.parse(document.getElementById('groups-data').textContent);
    var gid = (query().g || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 30);
    var title = document.getElementById('group-title'), lede = document.getElementById('group-lede');
    var which = 'now';
    var say = function (msg, kind) { var p = document.getElementById('group-say'); if (!p) return; p.textContent = msg || ''; p.className = 'g-status' + (kind ? ' ' + kind : ''); };
    var progName = function (entry) {
      var i = entry.indexOf('~'), id = i < 0 ? entry : entry.slice(0, i), p = info.programs[id];
      return { id: id, name: p ? p.name : 'A program no longer listed', cls: i < 0 ? '' : entry.slice(i + 1), color: p && info.types[p.type] ? info.types[p.type].color : '#0F4D90' };
    };
    var load = function () {
      if (!gid) { location.replace(page('account/')); return; }
      call('group', null, '&g=' + gid).then(function (d) {
        if (d.http === 401) {
          groupBox.textContent = '';
          var box = el('div', 'panel'); groupBox.appendChild(box);
          signInBox(box, 'groups?g=' + gid, function () { load(); }, 'This page is only for the people it was shared with. Sign in with the email address your invitation was sent to. No password: we email you a 6-digit code.');
          return;
        }
        if (!d.ok) {
          groupBox.textContent = '';
          var p = el('div', 'panel'); p.appendChild(el('p', null, d.message));
          p.appendChild(el('p', null, 'This is invitation only. If you were invited, use the link in your invitation email and sign in with the address it was sent to.'));
          var pa = el('div', 'actions');
          var j = el('a', 'btn primary', 'Open my invitation'); j.href = page('join/'); pa.appendChild(j);
          var a = el('a', 'btn', 'Your account'); a.href = page('account/'); pa.appendChild(a);
          p.appendChild(pa); groupBox.appendChild(p); return;
        }
        set('pas-in', '1');
        draw(d);
      });
    };
    var draw = function (d) {
      groupBox.textContent = '';
      title.textContent = d.name;
      document.title = d.name + ' | ' + info.site;
      if (!d.solo) set('pas-groups', '1');   // someone in a real group has groups switched on in this browser
      if (d.status !== 'approved') {
        lede.textContent = 'You’ve asked to join.';
        var w = el('div', 'panel');
        w.appendChild(el('h2', null, 'Waiting for approval'));
        w.appendChild(el('p', null, 'The person who made this group has been emailed. You’ll get an email when they let you in, and nothing in the group shows until then.'));
        var wa = el('div', 'actions'); var leave0 = btn('clear', 'Take back my request');
        twoTap(leave0, 'Tap again to take it back', function () { call('group_leave', { group: gid }).then(function () { location.href = page('account/'); }); });
        wa.appendChild(leave0); w.appendChild(wa); groupBox.appendChild(w);
        return;
      }
      var left = function () { (d.kids || []).forEach(function (k) { if (k.mine) forget(k.id); }); location.href = page('account/'); };
      if (d.shut && d.who && d.who.mine) {   // step C10: closed to someone who hasn't answered, until they do
        lede.textContent = 'This group is waiting for your answer.';
        groupBox.appendChild(whoAsk(gid, d.name, d.who.mine, load, left));
        return;
      }
      var kids = d.kids || [];
      // Open on whichever has more in it: early in a term that is usually the upcoming one.
      var count = function (w) { var n = 0; kids.forEach(function (k) { DAYS.concat(WKDAYS).forEach(function (dd) { n += (k[w][dd[0]] || []).length; }); }); return n; };
      if (!draw.picked) { which = count('next') > count('now') ? 'next' : 'now'; }
      lede.textContent = d.solo ? 'A first name and programs only. It opens for the people it was shared with and nobody else.'
        : kids.length ? kids.length + (kids.length === 1 ? ' child' : ' children') + '. First names and programs only, seen by the people this group’s creator invited.' : 'Nobody has added a week yet.';
      var status = el('p', 'g-status'); status.id = 'group-say'; status.setAttribute('aria-live', 'polite'); groupBox.appendChild(status);

      // the owner's to-do: people waiting
      if (d.role === 'owner') {
        var waiting = (d.members || []).filter(function (m) { return m.status !== 'approved'; });
        if (waiting.length) {
          var wp = el('section', 'panel g-waiting');
          wp.appendChild(el('h2', null, waiting.length === 1 ? 'One person is waiting' : waiting.length + ' people are waiting'));
          wp.appendChild(el('p', 'hint', 'Approve only people you know belong here. Until you do, they see nothing.'));
          var wl = el('ul', 'g-list');
          waiting.forEach(function (m) {
            var li = el('li');
            li.appendChild(el('b', null, m.name || 'Someone'));
            li.appendChild(el('span', 'hint', m.role === 'viewer' ? 'wants to view only' : 'wants to add ' + (m.kids.join(', ') || 'a child')));
            var ok = btn('btn primary', 'Approve'), no = btn('btn', 'Decline');
            ok.addEventListener('click', function () { call('member_decide', { group: gid, member: m.id, approve: true }).then(load); });
            no.addEventListener('click', function () { call('member_decide', { group: gid, member: m.id, approve: false }).then(load); });
            var a = el('span', 'actions'); a.appendChild(ok); a.appendChild(no); li.appendChild(a);
            wl.appendChild(li);
          });
          wp.appendChild(wl); groupBox.appendChild(wp);
        }
      }

      // who can see it (step C10), above the children, and first the question for someone who hasn't answered it
      if (d.who && d.who.mine) groupBox.appendChild(whoAsk(gid, d.name, d.who.mine, load, left));
      if (d.who) groupBox.appendChild(whoBox(d.who));

      // current or upcoming
      var tabs = el('div', 'tabs'); tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'Current or upcoming');
      [['now', 'Current session'], ['next', 'Upcoming session']].forEach(function (t) {
        var b = btn('tab', t[1]); b.setAttribute('aria-pressed', String(which === t[0]));
        b.addEventListener('click', function () { which = t[0]; draw.picked = true; draw(d); });
        tabs.appendChild(b);
      });
      var view = el('section', 'section');
      view.appendChild(tabs);

      if (!kids.length) {
        var none = el('div', 'panel');
        none.appendChild(el('p', null, 'No weeks here yet. Add your child’s from Build your week, and hand the code to the others.'));
        var na = el('a', 'btn primary', 'Add a week'); na.href = page('join/') + '?g=' + gid; none.appendChild(na);
        view.appendChild(none);
      } else {
        // by day: each program, and who is there
        view.appendChild(el('h2', null, 'By day'));
        var grid = el('div', 'week g-week'), showDays = daysShown(kids, which);
        if (showDays.length > 5) grid.className += ' g-week7';
        showDays.forEach(function (day) {
          var col = el('section', 'daycol');
          col.appendChild(el('h3', null, day[1]));
          var by = {}, order = [], off = [];
          kids.forEach(function (k) {
            var list = (k[which][day[0]] || []);
            if (!list.length) { off.push(k.name); return; }
            list.forEach(function (e) {
              var p = progName(e), key = p.id;
              if (!by[key]) { by[key] = { p: p, names: [] }; order.push(key); }
              by[key].names.push(k.name + (p.cls ? ' (' + p.cls + ')' : ''));
            });
          });
          order.sort(function (a, b) { return by[b].names.length - by[a].names.length || by[a].p.name.localeCompare(by[b].p.name); });
          order.forEach(function (key) {
            var card = el('div', 'g-prog'); card.style.setProperty('--tc', by[key].p.color);
            card.appendChild(el('b', null, by[key].p.name));
            card.appendChild(el('span', null, by[key].names.join(', ')));
            col.appendChild(card);
          });
          if (off.length) { var o = el('p', 'hint g-off'); o.appendChild(el('b', null, 'Nothing listed: ')); o.appendChild(document.createTextNode(off.join(', '))); col.appendChild(o); }
          grid.appendChild(col);
        });
        view.appendChild(grid);
        // by child: the sheet a teacher can print
        var head = el('div', 'g-head');
        head.appendChild(el('h2', null, 'By child'));
        var print = btn('btn', 'Print this sheet');
        print.addEventListener('click', function () { document.body.classList.add('print-group'); window.print(); });
        head.appendChild(print);
        view.appendChild(head);
        var scroll = el('div', 'g-scroll'), table = el('table', 'g-table');
        var cap = el('caption', null, d.name + ': ' + (which === 'next' ? 'upcoming' : 'current') + ' after-school programs'); table.appendChild(cap);
        var thead = el('thead'), hr = el('tr'); hr.appendChild(el('th', null, 'Child'));
        showDays.forEach(function (day) { var th = el('th', null, day[1]); th.scope = 'col'; hr.appendChild(th); });
        thead.appendChild(hr); table.appendChild(thead);
        var tb = el('tbody');
        kids.forEach(function (k) {
          var tr = el('tr'); var th = el('th', null, k.name); th.scope = 'row'; tr.appendChild(th);
          showDays.forEach(function (day) {
            var td = el('td');
            (k[which][day[0]] || []).forEach(function (e) { var p = progName(e); td.appendChild(el('span', null, p.name + (p.cls ? ': ' + p.cls : ''))); });
            tr.appendChild(td);
          });
          tb.appendChild(tr);
        });
        table.appendChild(tb); scroll.appendChild(table); view.appendChild(scroll);
      }
      groupBox.appendChild(view);

      // your own children here
      var mine = kids.filter(function (k) { return k.mine; });
      var you = el('section', 'panel');
      you.appendChild(el('h2', null, d.solo ? (d.role === 'owner' ? 'Your child’s week' : 'Shared with you') : d.role === 'viewer' ? 'You’re viewing only' : 'Your part of this group'));
      if (d.role === 'viewer') you.appendChild(el('p', 'hint', d.solo ? 'You can see and print this week. You can’t change it, and it keeps itself up to date.' : 'You can see and print the group. You can’t change it.'));
      if (mine.length) {
        var ml = el('ul', 'g-list');
        mine.forEach(function (k) {
          var li = el('li'); li.appendChild(el('b', null, k.name));
          li.appendChild(el('span', 'hint', 'Updates itself from the device you shared it from.'));
          var rm = btn('clear', d.solo ? 'Stop sharing this week' : 'Remove from this group');
          twoTap(rm, 'Tap again to remove', function () {
            if (d.solo && d.role === 'owner') call('group_delete', { group: gid }).then(function () { forget(k.id); location.href = page('account/'); });   // nothing left to share
            else call('kid_delete', { kid: k.id }).then(function () { forget(k.id); load(); });
          });
          li.appendChild(rm); ml.appendChild(li);
        });
        you.appendChild(ml);
      }
      var ya = el('div', 'actions');
      if (d.role !== 'viewer' && !d.solo) { var add = el('a', 'btn', mine.length ? 'Add another child’s week' : 'Add your child’s week'); add.href = page('join/') + '?g=' + gid; ya.appendChild(add); }
      var acct = el('a', 'btn', 'Your account'); acct.href = page('account/'); ya.appendChild(acct);
      if (d.role !== 'owner') {
        var leave = btn('clear', d.solo ? 'Stop seeing this week' : 'Leave this group');
        twoTap(leave, d.solo ? 'Tap again to stop seeing it' : 'Tap again to leave and remove your weeks', function () { call('group_leave', { group: gid }).then(function () { mine.forEach(function (k) { forget(k.id); }); location.href = page('account/'); }); });
        ya.appendChild(leave);
      }
      you.appendChild(ya);
      you.appendChild(el('p', 'hint', (d.solo ? 'This stops being shared, and our copy is deleted, on ' : 'This group and everything in it is deleted on ') + longDate(d.expires) + ', after the school year ends.'));
      groupBox.appendChild(you);

      // the owner's controls
      if (d.role === 'owner') {
        var own = el('section', 'panel');
        own.appendChild(el('h2', null, d.solo ? 'Who can see this' : 'Running the group'));
        own.appendChild(el('h3', null, d.solo ? 'Share with someone else' : 'Invite people'));
        // Step C10: a group holds 20 adults, counting invitations not used yet. Full, it takes no more; over (it was
        // bigger before), an invitation already sent doesn't open either. Everyone in it stays.
        var full = d.who && d.who.size >= d.who.max;
        if (full) own.appendChild(el('p', 'g-full', (d.who.size > d.who.max ? 'This group has ' + d.who.size + ' adults' + (d.who.invited ? ', counting ' + d.who.invited + ' invited who ' + (d.who.invited === 1 ? 'hasn’t' : 'haven’t') + ' joined' : '') + '. A group now holds ' + d.who.max + '. Everyone already in it stays, but nobody new can be invited, and an invitation that hasn’t been used won’t open until there are ' + d.who.max + ' or fewer.'
          : 'This group is full: it holds ' + d.who.max + ' adults' + (d.who.invited ? ', counting ' + d.who.invited + ' invited who ' + (d.who.invited === 1 ? 'hasn’t' : 'haven’t') + ' joined' : '') + '.') + ' To make room, take back an invitation or remove someone below.'));
        else own.appendChild(inviteForm(gid, function () { load(); }, d.solo));
        var members = (d.members || []).filter(function (m) { return m.status === 'approved'; });
        var waitingList = (d.invites || []).filter(function (i) { return !i.joined; });
        own.appendChild(el('h3', null, 'Who’s in (' + members.length + ')' + (waitingList.length ? ', and ' + waitingList.length + ' invited' : '')));
        var ol = el('ul', 'g-list');
        members.forEach(function (m) {
          var li = el('li'); li.appendChild(el('b', null, m.name || 'Someone'));
          li.appendChild(el('span', 'hint', (m.role === 'owner' ? 'you' : m.email || '') + (m.role === 'owner' ? '' : ' · ' + (m.role === 'viewer' ? 'viewing only' : (m.kids.join(', ') || 'no week added yet')))));
          if (m.role !== 'owner') {
            var rm = btn('clear', 'Remove');
            twoTap(rm, 'Tap again to remove them and their weeks', function () { call('member_decide', { group: gid, member: m.id, approve: false }).then(load); });
            li.appendChild(rm);
          }
          ol.appendChild(li);
        });
        waitingList.forEach(function (i) {
          var li = el('li'); li.appendChild(el('b', null, i.email));
          li.appendChild(el('span', 'hint', 'invited, hasn’t joined yet'));
          var acts = el('span', 'actions');
          var again = btn('clear', 'Send again');
          again.addEventListener('click', function () { again.disabled = true; call('invite_add', { group: gid, emails: i.email }).then(function (r) { again.disabled = false; say(r.ok ? (r.sent ? 'Invitation sent again to ' + i.email + '.' : r.full ? 'The group has more than 20 adults, so an invitation won’t open right now. Make room first.' : 'That one has had as many emails as it can today. Try again tomorrow.') : r.message, r.ok && r.sent ? 'good' : 'bad'); }); });
          var un = btn('clear', 'Remove');
          twoTap(un, 'Tap again to take back the invitation', function () { call('invite_remove', { group: gid, email: i.email }).then(load); });
          acts.appendChild(again); acts.appendChild(un); li.appendChild(acts);
          ol.appendChild(li);
        });
        own.appendChild(ol);
        var codeLine = el('p', 'hint', 'The group’s code, which is in every invitation: '); codeLine.appendChild(el('span', 'g-code small', showCode(d.code || ''))); own.appendChild(codeLine);
        own.appendChild(el('p', 'hint', 'The code alone gets nobody in: it only works from an address you invited.'));
        var fresh = btn('clear', 'Make a new code');
        twoTap(fresh, 'Tap again: invitations already sent stop working', function () { call('group_code', { group: gid }).then(function (r) { if (r.ok) { say('New code made. People already in stay in. Use “Send again” for anyone who hasn’t joined yet.', 'good'); d.code = r.code; codeLine.lastChild.textContent = showCode(r.code); } }); });
        own.appendChild(fresh);
        var rn = el('form', 'g-row');
        var rl = el('label', null, 'Group name'); rl.htmlFor = 'g-rename';
        var ri = el('input'); ri.id = 'g-rename'; ri.type = 'text'; ri.maxLength = 50; ri.value = d.name;
        var rb = el('button', 'btn', 'Rename'); rb.type = 'submit';
        rn.appendChild(rl); rn.appendChild(ri); rn.appendChild(rb);
        rn.addEventListener('submit', function (e) { e.preventDefault(); call('group_rename', { group: gid, name: ri.value }).then(function (r) { if (r.ok) load(); else say(r.message, 'bad'); }); });
        own.appendChild(rn);
        var del = btn('clear', 'Delete this group');
        twoTap(del, 'Tap again to delete it for everyone', function () { call('group_delete', { group: gid }).then(function () { location.href = page('account/'); }); });
        own.appendChild(del);
        groupBox.appendChild(own);
      }
    };
    window.addEventListener('afterprint', function () { document.body.classList.remove('print-group'); });
    load();
  }
  function longDate(iso) { var p = String(iso || '').split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2]); return isNaN(d) ? iso : d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }); }
  // Drop this device's note that a roster is shared, once that share is gone.
  function forget(kidId) {
    try {
      var r = JSON.parse(window.localStorage.getItem('pas-rosters') || 'null');
      if (r && Array.isArray(r.kids)) {
        r.kids.forEach(function (k) { if (Array.isArray(k.groups)) k.groups = k.groups.filter(function (l) { return l.k !== kidId; }); });
        window.localStorage.setItem('pas-rosters', JSON.stringify(r));
      }
    } catch (e) { /* nothing saved */ }
  }

  // =====================================================================================================
  // Joining, step by step: the code, signing in, your name, whose week, done
  // =====================================================================================================
  var joinBox = document.getElementById('join');
  if (joinBox) {
    var jinfo = JSON.parse(document.getElementById('groups-data').textContent);
    var jq = query();
    var target = { code: '', gid: (jq.g || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 30), name: '', member: false };
    // An invitation link carries the code after the #. Take it out of the address and keep it for this tab only.
    var fromLink = tidyCode(location.hash);
    if (fromLink.length === 12) { sset('pas-join', fromLink); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { location.hash = ''; } }
    if (!target.gid) target.code = tidyCode(sget('pas-join'));
    var jme = null, jgroups = [];
    var STEPS = ['Code', 'Sign in', 'Your name', 'Who’s joining', 'Done'];
    var frame = function (n, heading) {
      joinBox.textContent = '';
      var ol = el('ol', 'g-steps');
      (target.solo ? ['Code', 'Sign in', 'Your name', 'Done'] : STEPS).forEach(function (s, i) { var li = el('li', i + 1 < n ? 'done' : i + 1 === n ? 'now' : '', s); if (i + 1 === n) li.setAttribute('aria-current', 'step'); ol.appendChild(li); });
      joinBox.appendChild(ol);
      var panel = el('section', 'panel');
      panel.appendChild(el('h2', null, heading));
      joinBox.appendChild(panel);
      return panel;
    };
    var route = function () {
      if (!target.gid && target.code.length !== 12) return stepCode();
      if (!jme) return stepSignIn();
      if (!jme.ready) return stepName();
      if (target.gid) {
        var g = jgroups.filter(function (x) { return x.id === target.gid; })[0];
        if (!g) return stepCode('You’re not in that group yet. Enter its code to join.', true);
        target.name = g.name; target.member = true;
        set('pas-groups', '1');
        return stepWho();
      }
      if (!target.name) {
        frame(4, 'Checking the code…');
        return call('group_peek', { code: target.code }).then(function (d) {
          if (d.http === 401) { jme = null; return route(); }
          if (!d.ok && d.error === 'notinvited') return stepNotInvited(d.message);
          if (!d.ok) { target.code = ''; sset('pas-join', null); return stepCode(d.message); }
          target.name = d.name; target.gid2 = d.id; target.member = !!d.member; target.solo = !!d.solo; target.adults = d.adults || 0;
          if (!target.solo) { set('pas-groups', '1'); return stepWho(); }   // invited to a real group: groups are on in this browser from here
          if (target.member) return stepDone(d.id, true, true);
          call('group_join', { code: target.code, viewer: true }).then(function (j) {   // nothing to choose: they were sent a week to look at
            if (j.http === 401) { jme = null; target.solo = false; target.name = ''; return route(); }
            if (!j.ok && j.error === 'notinvited') { target.solo = false; return stepNotInvited(j.message); }
            if (!j.ok) { target.solo = false; target.code = ''; target.name = ''; sset('pas-join', null); return stepCode(j.message); }
            sset('pas-join', null);
            stepDone(j.id, true, true);
          });
        });
      }
      stepWho();
    };
    var stepCode = function (msg, dropGid) {
      if (dropGid) target.gid = '';
      var panel = frame(1, 'Enter the code from your invitation');
      panel.appendChild(el('p', null, 'It’s the 12 letters and numbers in your invitation email. Tapping the link in that email fills this in for you.'));
      if (msg) panel.appendChild(el('p', 'g-status bad', msg));
      var f = el('form', 'g-row');
      var l = el('label', null, 'Invitation code'); l.htmlFor = 'jc';
      var i = el('input'); i.id = 'jc'; i.type = 'text'; i.maxLength = 20; i.autocomplete = 'off'; i.placeholder = 'ABCD-EFGH-JKMN'; i.className = 'code-input'; i.setAttribute('autocapitalize', 'characters');
      var b = el('button', 'btn primary', 'Next'); b.type = 'submit';
      var note = el('span', 'hint'); note.setAttribute('aria-live', 'polite');
      f.appendChild(l); f.appendChild(i); f.appendChild(b); f.appendChild(note);
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var c = tidyCode(i.value);
        if (c.length !== 12) { note.textContent = 'A code is 12 letters and numbers, like ABCD-EFGH-JKMN.'; return; }
        target.code = c; target.name = ''; sset('pas-join', c); route();
      });
      panel.appendChild(f);
      var alt = el('p', 'hint', 'No invitation? '); var mk = el('a', null, 'Go to your account'); mk.href = page('account/'); alt.appendChild(mk); alt.appendChild(document.createTextNode('.'));
      panel.appendChild(alt);
      i.focus();
    };
    // The code is right, but the group hasn't invited the address that is signed in.
    var stepNotInvited = function (msg) {
      var panel = frame(2, 'This address isn’t on the invite list');
      panel.appendChild(el('p', null, msg));
      var acts = el('div', 'actions');
      var other = btn('btn primary', 'Sign in with a different address');
      other.addEventListener('click', function () { call('logout', {}).then(function () { set('pas-in', null); jme = null; route(); }); });
      var back = btn('btn', 'Use a different code');
      back.addEventListener('click', function () { target.code = ''; target.name = ''; sset('pas-join', null); stepCode(); });
      acts.appendChild(other); acts.appendChild(back); panel.appendChild(acts);
    };
    var stepSignIn = function () {
      var panel = frame(2, 'Sign in, or make an account');
      var box = el('div'); panel.appendChild(box);
      signInBox(box, 'join', function (d) { jme = d.user; jgroups = d.groups || []; route(); }, 'Use the email address your invitation was sent to: the group only lets that address in. No password: we email you a 6-digit code, and you type it here. New here? This makes your account.');
      var dup = box.querySelector('h3'); if (dup) dup.parentNode.removeChild(dup);   // the step already has its heading
    };
    var stepName = function () {
      var panel = frame(3, 'Your name');
      var f = el('form', 'g-form'), n = nameFields('jn-', jme);
      f.appendChild(n.box);
      f.appendChild(el('p', 'hint', (GW ? 'Everyone in a group sees the name of each adult in it, so they’ll see yours when you join, and you’ll see theirs. ' : 'The group’s creator sees your name when you join, so they know who came in. Other members don’t see it. ') + LIST_NOTE));
      var s = el('p', 'g-status'); s.setAttribute('aria-live', 'polite'); f.appendChild(s);
      var b = el('button', 'btn primary', 'Next'); b.type = 'submit'; var a = el('div', 'actions'); a.appendChild(b); f.appendChild(a);
      f.addEventListener('submit', function (e) {
        e.preventDefault(); b.disabled = true;
        saveNames(jme, n.first.value, n.last.value).then(function (r) { b.disabled = false; if (!r.ok) { s.textContent = r.message; s.className = 'g-status bad'; return; } route(); });
      });
      panel.appendChild(f); n.first.focus();
    };
    var stepWho = function () {
      var gid = target.gid || target.gid2 || '';
      var panel = frame(4, 'Joining “' + target.name + '”');
      var r = readRosters(), kids = [];
      if (r) r.kids.forEach(function (k, i) {
        var n = weekCount(k.now) + weekCount(k.next);
        var linked = (Array.isArray(k.groups) ? k.groups : []).some(function (l) { return l.g === gid; });
        if (n || k.name) kids.push({ i: i, k: k, n: n, linked: linked });
      });
      var usable = kids.filter(function (x) { return x.n && !x.linked; });
      panel.appendChild(el('p', null, usable.length ? 'Whose week do you want the group to see?' : 'There’s no week saved on this device yet. Build your child’s week first, then come back: your place here is kept.'));
      // Who will see it, before anything is shared (step C10): the names, for someone already in the group; for someone
      // about to join, how many there are, and that everyone will see their name.
      var seen = el('div', 'g-who-at');
      if (GW) panel.appendChild(seen);
      if (GW && target.member) call('group_who', null, '&g=' + gid).then(function (d) {
        if (!d.ok || !d.who) return;
        if (d.shut) { panel.textContent = ''; panel.appendChild(whoAsk(gid, d.name, d.who.mine, route, function () { location.href = page('account/'); })); return; }
        seen.appendChild(whoBox(d.who, 'div', 'h3'));
      });
      else if (GW) {
        seen.appendChild(el('p', 'g-who-n', target.adults === 1 ? '1 adult can see this group.' : target.adults + ' adults can see this group.'));
        seen.appendChild(el('p', null, 'If you join, everyone in it sees your name, ' + jme.first + ' ' + jme.last + ', and you see theirs. Your email address goes only to the person who made it.'));
      }
      var f = el('form', 'g-form'), opts = el('div', 'g-opts'), radios = [];
      var want = parseInt(sget('pas-join-kid') || '', 10);
      var opt = function (value, title, sub, disabled) {
        var lab = el('label', 'g-opt' + (disabled ? ' off' : '')), rd = el('input'); rd.type = 'radio'; rd.name = 'who'; rd.value = value; rd.disabled = !!disabled;
        var txt = el('span'); txt.appendChild(el('b', null, title)); if (sub) txt.appendChild(el('span', null, sub));
        lab.appendChild(rd); lab.appendChild(txt); opts.appendChild(lab); radios.push(rd);
        return rd;
      };
      kids.forEach(function (x) {
        opt('k' + x.i, x.k.name || 'Child ' + (x.i + 1), x.linked ? 'Already in this group' : x.n ? x.n + (x.n === 1 ? ' program' : ' programs') + ' on their current and upcoming weeks' : 'No programs on their week yet', x.linked || !x.n);
      });
      opt('build', usable.length ? 'A child whose week isn’t built yet' : 'Build my child’s week first', 'Takes you to Build your week. Come back here when it’s ready.');
      if (!target.member) opt('view', 'Nobody. I only want to see the group', 'For a caregiver or another adult. You’ll be able to see and print it, and not change it.');
      var pick = radios.filter(function (rd) { return rd.value === 'k' + want && !rd.disabled; })[0] || radios.filter(function (rd) { return !rd.disabled; })[0];
      if (pick) pick.checked = true;
      f.appendChild(opts);
      var nameField = el('div', 'field');
      var nl = el('label', null, 'Child’s first name, as the group will see it'); nl.htmlFor = 'jk';
      var ni = el('input'); ni.id = 'jk'; ni.type = 'text'; ni.maxLength = 20; ni.autocomplete = 'off';
      nameField.appendChild(nl); nameField.appendChild(ni); nameField.appendChild(el('span', 'hint', 'First name only.'));
      f.appendChild(nameField);
      var consent = el('p', 'hint', 'This shares that first name and the programs on the child’s current and upcoming weeks with the people in this group. Addresses, notes, the teacher’s name and photos are not shared. It keeps itself up to date from this device, and you can stop any time.');
      f.appendChild(consent);
      var s = el('p', 'g-status'); s.setAttribute('aria-live', 'polite'); f.appendChild(s);
      var go = el('button', 'btn primary', ''); go.type = 'submit';
      var acts = el('div', 'actions'); acts.appendChild(go);
      if (!target.gid) { var back = btn('btn', 'Use a different code'); back.addEventListener('click', function () { target.code = ''; target.name = ''; sset('pas-join', null); stepCode(); }); acts.appendChild(back); }
      f.appendChild(acts);
      var chosen = function () { var v = ''; radios.forEach(function (rd) { if (rd.checked) v = rd.value; }); return v; };
      var sync = function () {
        var v = chosen(), isKid = v.charAt(0) === 'k';
        nameField.hidden = !isKid; consent.hidden = !isKid;
        if (isKid) { var kid = r.kids[+v.slice(1)]; ni.value = firstWord(kid.name); }
        go.textContent = v === 'build' ? 'Go to Build your week' : target.member ? 'Add to the group' : 'Join the group';
      };
      radios.forEach(function (rd) { rd.addEventListener('change', sync); });
      sync();
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = chosen();
        if (v === 'build') { sset('pas-join-return', '1'); location.href = page('board/'); return; }
        var body, action;
        if (v === 'view') { action = 'group_join'; body = { code: target.code, viewer: true }; }
        else {
          var idx = +v.slice(1), kid = r.kids[idx];
          if (!ni.value.replace(/\s+/g, '')) { s.textContent = 'Add your child’s first name.'; s.className = 'g-status bad'; ni.focus(); return; }
          var child = { name: ni.value, now: weekOf(kid.now, jinfo.programs), next: weekOf(kid.next, jinfo.programs) };
          if (target.gid) { action = 'kid_save'; body = { group: target.gid, kid: child }; if (kid.prof) body.week = kid.prof; } else { action = 'group_join'; body = { code: target.code, kid: child }; }
        }
        if (GW && action === 'group_join' && !target.member) body.named = true;   // this form said everyone in the group will see their name (step C10)
        go.disabled = true; s.className = 'g-status'; s.textContent = 'Sending…';
        call(action, body).then(function (d) {
          go.disabled = false;
          if (d.http === 401) { jme = null; return route(); }
          if (!d.ok && d.error === 'notinvited') return stepNotInvited(d.message);
          if (!d.ok) { s.textContent = d.message; s.className = 'g-status bad'; return; }
          var id = target.gid || d.id;
          if (v !== 'view' && d.kid) {   // remember, on this device, that this roster is shared, so changes carry over
            try {
              var fresh = readRosters();
              if (fresh && fresh.kids[+v.slice(1)]) {
                var k = fresh.kids[+v.slice(1)];
                k.groups = (Array.isArray(k.groups) ? k.groups : []).concat([{ g: id, k: d.kid, n: d.name || target.name, c: firstWord(ni.value) || ni.value.slice(0, 20) }]);
                window.localStorage.setItem('pas-rosters', JSON.stringify(fresh));
              }
            } catch (e2) { /* storage blocked: the week is in the group, it just won't update itself */ }
          }
          sset('pas-join', null); sset('pas-join-kid', null); sset('pas-join-return', null);
          stepDone(id, d.status === 'approved', v === 'view');
        });
      });
      panel.appendChild(f);
    };
    var stepDone = function (id, inAlready, viewOnly) {
      var panel = frame(target.solo ? 4 : 5, target.solo ? '“' + target.name + '” is open for you' : inAlready ? (viewOnly ? 'You’re in “' + target.name + '”' : 'Added to “' + target.name + '”') : 'Request sent');
      if (target.solo) panel.appendChild(el('p', null, 'You can see it any time you’re signed in with this address, and it keeps itself up to date.'));
      else if (inAlready) panel.appendChild(el('p', null, viewOnly ? 'You can see and print the group now.' : 'The week is in the group now, and it will keep itself up to date when you change it on this device.'));
      else {
        panel.appendChild(el('p', null, 'The person who made “' + target.name + '” has been emailed. When they approve you, you’ll get an email and the group will open for you.'));
        panel.appendChild(el('p', 'hint', viewOnly ? 'Until then the group shows you nothing.' : 'Until then the group shows you nothing, and nobody in it sees your child’s week.'));
      }
      var acts = el('div', 'actions');
      var open = el('a', 'btn primary', target.solo ? 'See the week' : inAlready ? 'Open the group' : 'See your request'); open.href = page('groups/') + '?g=' + id; acts.appendChild(open);
      if (!target.solo) { var wk = el('a', 'btn', 'Back to Build your week'); wk.href = page('board/'); acts.appendChild(wk); }
      var ac = el('a', 'btn', 'Your account'); ac.href = page('account/'); acts.appendChild(ac);
      panel.appendChild(acts);
    };
    call('me').then(function (d) {
      if (d.ok && d.user) { set('pas-in', '1'); jme = d.user; jgroups = d.groups || []; listOnce(jme); }
      route();
    });
  }

  // A summer or a days-off plan taken out of the profile: this device's copy stays, and it stops being sent. Plans
  // keep themselves in the profile of whoever is signed in, so the device also remembers that this one was taken out
  // (flag + 'Off'), or the next change would put it straight back.
  function unkeepPlan(flag) {
    try {
      var r = JSON.parse(window.localStorage.getItem('pas-rosters') || 'null');
      if (r) { delete r[flag]; r[flag + 'Off'] = 1; window.localStorage.setItem('pas-rosters', JSON.stringify(r)); }
    } catch (e) { /* nothing saved */ }
  }
  function unkeepSummer() { unkeepPlan('sumProf'); }
  // "Sam: 5 weeks, Rae: 3 weeks" for a summer kept in a profile.
  function summerLine(sm) {
    var bits = (sm.kids || []).map(function (k, i) { var n = Object.keys(k.w || {}).length; return (k.name || 'Child ' + (i + 1)) + ': ' + n + (n === 1 ? ' week' : ' weeks'); });
    return bits.join(', ') || 'Nothing on it yet';
  }
  // "Sam: 6 days, Rae: 2 days" for a days-off plan kept in a profile.
  // The children kept on the profile, put onto this device: a roster for each first name that isn't here yet, with
  // nothing planned (a roster nobody has named yet takes the first such name). On a planner page the planner's own
  // rosters are used (plan: what site.js exposes), so it redraws; elsewhere the saved copy is written as it is.
  function seedKids(kids, plan) {
    kids = Array.isArray(kids) ? kids.filter(function (k) { return k && k.n; }) : [];
    if (!kids.length) return false;
    var same = function (a, b) { return firstWord(a).toLowerCase() === firstWord(b).toLowerCase(); };
    var r = plan ? plan.rosters() : (readRosters() || { kid: 0, active: 'next', kids: [] }), max = plan ? plan.maxKids : 6, put = false;
    kids.forEach(function (k) {
      if (r.kids.some(function (x) { return same(x.name || '', k.n); })) return;
      var blank = r.kids.filter(function (x) { return !firstWord(x.name || ''); })[0];
      if (blank) { blank.name = k.n; if (k.a && !blank.age) blank.age = k.a; put = true; return; }
      if (r.kids.length >= max) return;
      var nk = plan ? plan.newKid(k.n) : { name: k.n, age: '' };
      if (k.a) nk.age = k.a;
      r.kids.push(nk); put = true;
    });
    if (!put) return false;
    if (plan) { plan.save(); plan.redraw(); } else { try { window.localStorage.setItem('pas-rosters', JSON.stringify(r)); } catch (e) { /* no storage: the planners will seed it */ } }
    return true;
  }
  // What is still to sign up for, as { days, weeks, n }: the days-off plan's picks from today on, and the summer's from
  // this week on (a camp week counts until its Friday), that are a program or a camp (not a place) and not ticked. Each
  // from the profile's plan when one is kept there, like the To do page, and otherwise from this device's.
  function todoLeft(p) {
    var isoAt = function (back) { var d = new Date(); d.setDate(d.getDate() - back); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
    var today = isoAt(0), monday = isoAt(4), out = { days: 0, weeks: 0, n: 0 }, here = (readRosters() || {}).kids || [];
    var real = function (v) { return typeof v === 'string' && !!v && !/^(home|away|other)$/.test(v); };
    var offs = function (picks, ticked) { Object.keys(picks || {}).forEach(function (day) { if (day >= today && real(picks[day]) && !ticked(day)) out.days++; }); };
    var sums = function (w, ok) { Object.keys(w || {}).forEach(function (d) { if (d >= monday) (w[d] || []).forEach(function (id) { if (real(id) && ((ok || {})[d] || []).indexOf(id) < 0) out.weeks++; }); }); };
    if (p && p.daysoff) p.daysoff.kids.forEach(function (k) { offs(k.d, function (day) { return (k.ok || []).indexOf(day) > -1; }); });
    else here.forEach(function (k) { offs(k.off, function (day) { return !!(k.offOk && k.offOk[day]); }); });
    if (p && p.summer) p.summer.kids.forEach(function (k) { sums(k.w, k.ok); });
    else here.forEach(function (k) { if (k.sum) sums(k.sum.w, k.sum.ok); });
    out.n = out.days + out.weeks;
    return out;
  }
  // "2 camp days and 1 camp week"
  function todoWords(left) {
    return [left.days ? left.days + (left.days === 1 ? ' camp day' : ' camp days') : '', left.weeks ? left.weeks + (left.weeks === 1 ? ' camp week' : ' camp weeks') : ''].filter(Boolean).join(' and ');
  }
  function daysOffLine(p) {
    var bits = (p.kids || []).map(function (k, i) { var n = Object.keys(k.d || {}).length; return (k.name || 'Child ' + (i + 1)) + ': ' + n + (n === 1 ? ' day' : ' days'); });
    return bits.join(', ') || 'Nothing on it yet';
  }

  // =====================================================================================================
  // On the summer schedule and the days-off page: the plan of someone who is signed in keeps itself in their profile,
  // with nothing to press. It is the account holder's own copy, for their other devices. Nothing here shares it with
  // anyone. What leaves the device: each child's first name and their picks (camps by week, or a place for each day
  // off). There is a choice in two cases only: the profile and this device both hold a plan that were never tied
  // together (which one wins is theirs to say), and a plan they took out of the profile (it stays out until they put
  // it back).
  // =====================================================================================================
  // The profile's copy, put onto this device: children are matched by first name, then a child with no name yet, then
  // added. `put` writes one child's picks; `clear` empties a child the profile's copy doesn't have.
  function matchKids(plan, copy, put, clear) {
    var r = plan.rosters(), used = [];
    (copy.kids || []).forEach(function (sk, i) {
      var name = String(sk.name || ''), at = -1;
      if (name) r.kids.forEach(function (k, j) { if (at < 0 && used.indexOf(j) < 0 && firstWord(k.name).toLowerCase() === name.toLowerCase()) at = j; });
      if (at < 0 && !name && i < r.kids.length && used.indexOf(i) < 0) at = i;
      if (at < 0) r.kids.forEach(function (k, j) { if (at < 0 && used.indexOf(j) < 0 && !k.name) at = j; });   // a child nobody has named yet: their plan is being replaced anyway
      if (at < 0) { if (r.kids.length >= plan.maxKids) return; r.kids.push(plan.newKid(name)); at = r.kids.length - 1; }
      used.push(at);
      put(r.kids[at], sk);
      if (!r.kids[at].name && name) r.kids[at].name = name;
    });
    r.kids.forEach(function (k, j) { if (used.indexOf(j) < 0) clear(k); });   // the profile's copy is the whole plan
  }
  // Whether two copies of a plan have the same picks, of the ones this page can still show (shown: one child's, as text).
  // A day that has gone by, a camp the site no longer lists and a child with nothing planned are no difference. Children
  // are told apart by first name; one whose name the other copy doesn't have (a child named since) is taken in order.
  function samePicks(a, b, shown) {
    var all = function (copy) { return ((copy && copy.kids) || []).map(function (k) { return { n: firstWord(k.name).toLowerCase(), p: shown(k) }; }); };
    var named = function (list) { return function (k) { return !!k.n && list.some(function (x) { return x.n === k.n; }); }; };
    var picks = function (list) { return list.map(function (k) { return k.p; }).join('\n'); };
    var A = all(a), B = all(b), restB = B.filter(function (k) { return k.p; });
    var restA = A.filter(function (k) {
      if (!k.p) return false;
      for (var i = 0; i < restB.length; i++) if (restB[i].n === k.n && restB[i].p === k.p) { restB.splice(i, 1); return false; }
      return true;
    });
    if (restA.some(named(B)) || restB.some(named(A))) return false;   // the same child, with other picks
    return picks(restA) === picks(restB);
  }
  // K: box (where the panel is drawn), plan (what site.js exposes), field (the profile's name for it: its actions are
  // field_save and field_delete), flag (set on this device while it is kept), next (where signing in comes back to),
  // event (the analytics event), n (the words for it), has(), body(), shown(kid) (that child's picks the page can still
  // show, ticks too, as text; '' for none), apply(copy), line(copy), empty and gets (two hints).
  function keepPlan(K) {
    var box = K.box, plan = K.plan, n = K.n;
    var me = null, kept = null, loaded = false, note = '', bad = false, timer = null, sent = '', sending = '', busy = false, failed = false;
    var OFF = K.flag + 'Off';   // set on this device while the plan is taken out of the profile
    // The plan as the profile is known to have it, in the words a save sends. A save goes out when the page is only opened
    // too, so each one says whether the family changed anything ("changed"): the account notes the day unless it says no
    // (step P9a). '' until that is known, so a first save, and a change made offline or signed out, counts.
    var asKept = '';
    var ros = function () { return plan.rosters(); };
    var tell = function (action) { var o = { event: K.event, action: action }; plan.track(o); };
    var push = function (then) {
      var body = K.body(), text = JSON.stringify(body), data = { changed: text !== asKept }; data[K.field] = body;
      busy = true; sending = text;
      call(K.field + '_save', data, '', true).then(function (d) {   // finished even if the page is left while it is on its way
        busy = false;
        if (d.http === 401) { me = null; note = 'Sign in again to keep ' + n.your + ' up to date in your profile.'; bad = true; draw(); return; }
        if (!d.ok) { failed = true; note = d.message || 'That didn’t save. Try again.'; bad = true; draw(); return; }
        failed = false; sent = asKept = text; kept = d[K.field]; ros()[K.flag] = { u: kept.updated }; delete ros()[OFF]; plan.save();
        if (K.after) K.after();
        if (then) then();
        if (JSON.stringify(K.body()) !== sent) plan.onSave();   // changed again while that was on its way
      });
    };
    var apply = function (copy) { K.apply(copy); ros()[K.flag] = { u: copy.updated }; delete ros()[OFF]; sent = asKept = JSON.stringify(K.body()); plan.save(); plan.redraw(); };
    // Signed in, the plan keeps itself. A plan here and none in the profile is sent; one in the profile and none here
    // is put on this device. Both, never tied together, is left for the parent to choose between.
    var auto = function () {
      if (!me || !loaded || busy || failed || ros()[K.flag] || ros()[OFF]) return;   // (OFF clears itself the next time the plan is changed here: see saveRosters in site.js)
      var there = kept && kept.y === plan.year ? kept : null;
      if (there && !K.has()) { apply(there); tell('profile_put'); draw(); }
      else if (!there && K.has()) push(function () { if (bad) { note = ''; bad = false; } tell('profile_keep'); draw(); });
    };
    var draw = function () {
      // The plan keeps itself, so the box stays out of the way: it shows only when there is something to decide (a
      // plan here and a different one in the profile) or something to try again.
      var linked0 = !!ros()[K.flag], there0 = kept && kept.y === plan.year ? kept : null;
      var needs = !!me && loaded && ((there0 && !linked0 && K.has()) || (failed && K.has()) || (bad && !!note));
      box.textContent = ''; box.hidden = !needs;
      if (!needs) return;
      box.appendChild(el('h3', null, 'In your profile'));
      if (note) box.appendChild(el('p', 'g-status' + (bad ? ' bad' : ''), note));
      if (!me) {
        box.appendChild(el('p', null, 'With a free account, ' + n.it + ' is there on your phone and your computer. It stays yours: there’s no sharing it from here.'));
        var oa = el('div', 'actions');
        var li = el('a', 'btn', 'Log in'); li.href = page('account/') + '?next=' + K.next; oa.appendChild(li);
        var ca = el('a', 'btn', 'Create a free account'); ca.href = page('register/') + '?next=' + K.next; oa.appendChild(ca);
        box.appendChild(oa);
        if (K.more) { var yp = el('p', 'hint', 'An account also lines up your week, your days off and your summer in one private calendar: '); var yl = el('a', null, 'My kids’ calendar'); yl.href = page('calendar/'); yp.appendChild(yl); yp.appendChild(document.createTextNode('.')); box.appendChild(yp); }
        return;
      }
      if (!loaded) { box.appendChild(el('p', 'hint', 'Checking your profile…')); return; }
      var linked = !!ros()[K.flag], there = kept && kept.y === plan.year ? kept : null;
      var acts = el('div', 'actions');
      if (linked) {
        box.appendChild(el('p', null, n.It + ' is kept in your profile. Changes you make here save themselves, and show up on your other devices.'));
        var stop = btn('clear', 'Take it out of my profile');
        twoTap(stop, 'Tap again to take it out', function () { call(K.field + '_delete', {}).then(function (d) { if (!d.ok) return; kept = null; asKept = ''; ros()[K.flag] = null; ros()[OFF] = 1; plan.save(); note = 'Taken out of your profile. It’s still on this device.'; bad = false; tell('profile_stop'); draw(); }); });
        acts.appendChild(stop);
      } else if (there) {
        box.appendChild(el('p', null, 'Your profile already has ' + n.a + ': ' + K.line(there) + '.'));
        var put = btn('btn primary', 'Put it on this device');
        var doPut = function () { apply(there); note = 'Done. This is ' + n.the + ' from your profile.'; bad = false; tell('profile_put'); draw(); };
        if (K.has()) twoTap(put, 'It replaces ' + n.the + ' on this device. Tap again', doPut); else put.addEventListener('click', doPut);
        acts.appendChild(put);
        if (K.has()) {
          var mine = btn('btn', 'Keep this device’s ' + n.word + ' instead');
          twoTap(mine, 'It replaces the one in your profile. Tap again', function () { push(function () { note = 'Kept. Your profile now has ' + n.it + '.'; bad = false; tell('profile_keep'); draw(); }); });
          acts.appendChild(mine);
        }
      } else if (K.has() && (ros()[OFF] || failed)) {
        box.appendChild(el('p', null, ros()[OFF] ? n.It + ' is only on this device. Keep it with your account and it’s there on your other devices. It stays yours: there’s no sharing it from here.' : n.It + ' hasn’t reached your profile yet.'));
        var keep = btn('btn primary', ros()[OFF] ? 'Keep ' + n.it + ' in my profile' : 'Try again');
        keep.addEventListener('click', function () { keep.disabled = true; failed = false; push(function () { note = 'Kept. Changes you make here save themselves to your profile.'; bad = false; tell('profile_keep'); draw(); }); });
        acts.appendChild(keep);
      } else if (K.has()) {
        box.appendChild(el('p', 'hint', 'Saving ' + n.it + ' to your profile…'));
      } else {
        box.appendChild(el('p', 'hint', K.empty));
      }
      if (acts.childNodes.length) box.appendChild(acts);
      box.appendChild(el('p', 'hint', K.gets));
      if (linked && K.more) box.appendChild(K.more());
    };
    // Every change on the page lands here. A kept plan is sent a moment later; otherwise the box just keeps up.
    var was = '';
    plan.onSave = function () {
      auto();
      var key = (me ? 1 : 0) + '|' + (ros()[K.flag] ? 1 : 0) + '|' + (K.has() ? 1 : 0) + '|' + (ros()[OFF] ? 1 : 0);
      if (key !== was) { was = key; if (note && !bad) note = ''; draw(); }
      if (!me || !ros()[K.flag]) return;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(function () { timer = null; if (ros()[K.flag] && JSON.stringify(K.body()) !== sent) push(); }, 1500);
    };
    // A change still waiting to go when the page is left goes now, so the next page (the To do list, My kids' calendar,
    // another device) has it.
    var flush = function () {
      if (timer) { window.clearTimeout(timer); timer = null; }
      if (!me || !loaded || !(ros()[K.flag] || busy)) return;   // kept, or on its way to being
      var data = {}; data[K.field] = K.body();
      var text = JSON.stringify(data[K.field]);
      if (text === (busy ? sending : sent)) return;
      sent = sending = text; data.changed = text !== asKept;
      call(K.field + '_save', data, '', true);
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flush(); });
    draw();
    if (signedInHint()) call('me').then(function (d) {
      if (!d.ok || !d.user) { if (d.ok) set('pas-in', null); return; }
      set('pas-in', '1'); me = d.user; draw();
      call('profile').then(function (p) {
        loaded = true;
        if (!p.ok) { sent = JSON.stringify(K.body()); note = 'Couldn’t reach your profile just now.'; bad = true; draw(); return; }   // nothing to compare with: only a change on the page is sent, and the next visit looks again
        seedKids(p.kids, plan);
        if (plan.favorites) plan.favorites(p.favorites || []);
        kept = p[K.field] || null;
        var link = ros()[K.flag];
        if (link && !kept) { ros()[K.flag] = null; ros()[OFF] = 1; plan.save(); }                   // taken out of the profile somewhere else: it stays out here too
        else if (link && kept.y === plan.year && kept.updated > link.u) apply(kept);             // changed on another device since
        else if (link) {
          sent = '';
          var here = K.body();
          if (samePicks(here, kept, K.shown)) asKept = JSON.stringify(here);   // only opened: whatever this visit sends before a change on the page says so
          if (JSON.stringify(here) !== JSON.stringify({ y: kept.y, kids: kept.kids })) push();   // changed here while signed out or offline, or a day has gone by, or a child was added since
        }
        was = ''; plan.onSave();
      });
    });
  }
  // Where the whole year is: a line under a kept plan.
  function yearLink() {
    var p = el('p', 'hint', 'See everything you’ve planned for the year in one place: ');
    var a = el('a', null, 'My kids’ calendar'); a.href = page('calendar/'); p.appendChild(a); p.appendChild(document.createTextNode('.'));
    return p;
  }

  var hasYear = hasYearPage;
  var sumBox = document.getElementById('sum-profile');
  var summer = window.pasSummer;   // set by site.js on the summer schedule
  if (sumBox && summer && API) keepPlan({
    box: sumBox, plan: summer, field: 'summer', flag: 'sumProf', next: 'summer', event: 'pas_summer', more: hasYear ? yearLink : null,
    n: { it: 'this summer', It: 'This summer', a: 'a summer', the: 'the summer', your: 'your summer', word: 'summer' },
    has: function () { return summer.rosters().kids.some(function (k) { return k.sum && k.sum.y === summer.year && Object.keys(k.sum.w || {}).length > 0; }); },
    // ok: the camp weeks ticked "signed up", only where the camp is on that week
    body: function () { return { y: summer.year, kids: summer.rosters().kids.map(function (k) { var s = k.sum && k.sum.y === summer.year ? k.sum : {}, w = s.w || {}; return { name: firstWord(k.name), w: w, ok: summer.cleanOk(s.ok, w) }; }) }; },
    shown: function (k) {
      return summer.weeks.map(function (d) {
        var ids = ((k.w && k.w[d]) || []).filter(function (id) { return summer.camps[id]; }).sort(), ok = (k.ok && k.ok[d]) || [];
        return ids.length ? d + ' ' + ids.map(function (id) { return id + (ok.indexOf(id) > -1 ? ' ok' : ''); }).join(', ') : '';
      }).filter(Boolean).join('; ');
    },
    apply: function (sm) {
      matchKids(summer, sm, function (k, sk) {
        var w = {};
        summer.weeks.forEach(function (d) { var ids = ((sk.w && sk.w[d]) || []).filter(function (id) { return typeof id === 'string' && summer.camps[id]; }).slice(0, 6); if (ids.length) w[d] = ids; });
        k.sum = { y: summer.year, w: w, ok: summer.cleanOk(sk.ok, w), age: (k.sum && k.sum.age) || '' };
        if (k.sumWhat) Object.keys(k.sumWhat).forEach(function (d) { if (!(w[d] || []).some(function (id) { return /^(home|away|other)$/.test(id); })) delete k.sumWhat[d]; });   // words written in for a week that no longer has a plan of their own
      }, function (k) { if (k.sum && k.sum.y === summer.year) { k.sum.w = {}; k.sum.ok = {}; } });
    },
    line: summerLine,
    // the ages given here go to the profile's ages (not which child), so the lists of classes and camps can start there
    after: function () {
      var ages = [];   // the profile's steps are 3 to 13, then 14 and up
      summer.rosters().kids.forEach(function (k) { var a = k.sum && k.sum.age !== undefined && k.sum.age !== '' && isFinite(Number(k.sum.age)) ? Math.min(14, Math.max(3, Math.round(Number(k.sum.age)))) : null; if (a && ages.indexOf(String(a)) < 0) ages.push(String(a)); });
      var had = []; try { had = JSON.parse(get('pas-my-ages') || '[]') || []; } catch (e) { had = []; }
      if (!ages.length || ages.every(function (a) { return had.indexOf(a) > -1; })) return;
      call('ages_save', { ages: ages, add: 1 }).then(function (r) { if (r.ok) adoptAges(r.ages); });
    },
    empty: 'Add a camp to a week and your summer is kept in your profile, so it’s there on your other devices.',
    gets: 'Your profile gets each child’s first name, their camps by week, which of those you’ve ticked as signed up, and their ages. Anything you write in for a week, the calendar’s title and photos stay on this device.'
  });

  var offBox = document.getElementById('off-profile');
  var daysOff = window.pasDaysOff;   // set by site.js on the days-off page
  if (offBox && daysOff && API) {
    // "home", "away" and "other" stand for a day with no listed camp; what a parent wrote in for such a day stays on this device
    var OWN_DAY = /^(home|away|other)$/;
    var offPicks = function (k) { var d = {}; daysOff.days.forEach(function (day) { var v = k.off && k.off[day]; if (OWN_DAY.test(v) || (v && daysOff.programs[v])) d[day] = v; }); return d; };
    keepPlan({
      box: offBox, plan: daysOff, field: 'daysoff', flag: 'offProf', next: 'daysoff', event: 'pas_dayoff', more: hasYear ? yearLink : null,
      n: { it: 'this plan', It: 'This plan', a: 'a days-off plan', the: 'the plan', your: 'your days off', word: 'plan' },
      has: function () { return daysOff.rosters().kids.some(function (k) { return Object.keys(offPicks(k)).length > 0; }); },
      // the days ticked "signed up": only days that have a program on them, in date order
      body: function () { return { y: daysOff.year, kids: daysOff.rosters().kids.map(function (k) { var d = offPicks(k); return { name: firstWord(k.name), d: d, ok: Object.keys(d).filter(function (day) { return !OWN_DAY.test(d[day]) && k.offOk && k.offOk[day]; }).sort() }; }) }; },
      shown: function (k) { var d = offPicks({ off: k.d }), ok = k.ok || []; return daysOff.days.filter(function (day) { return d[day]; }).map(function (day) { return day + ' ' + d[day] + (ok.indexOf(day) > -1 ? ' ok' : ''); }).join('; '); },
      apply: function (copy) {
        // Only the days still to come are replaced: a day that has gone by keeps whatever this device had.
        var wipe = function (k) { daysOff.days.forEach(function (day) { if (k.off) delete k.off[day]; if (k.offOk) delete k.offOk[day]; }); };
        matchKids(daysOff, copy, function (k, sk) {
          if (!k.off) k.off = {};
          if (!k.offOk) k.offOk = {};
          wipe(k);
          daysOff.days.forEach(function (day) { var v = sk.d && sk.d[day]; if (OWN_DAY.test(v) || (typeof v === 'string' && daysOff.programs[v])) { k.off[day] = v; if (!OWN_DAY.test(v) && Array.isArray(sk.ok) && sk.ok.indexOf(day) > -1) k.offOk[day] = 1; } });
          if (k.offWhat) Object.keys(k.offWhat).forEach(function (day) { if (!OWN_DAY.test(k.off[day])) delete k.offWhat[day]; });   // words written in for a day that is now a camp day, or nothing
        }, wipe);
      },
      line: daysOffLine,
      empty: 'Choose a plan for a day and your days off are kept in your profile, so they’re there on your other devices.',
      gets: 'Your profile gets each child’s first name, where they’ll be on each day off, and which days you’ve ticked as signed up. Anything you write in for a day, each child’s age, the calendar’s title and photos stay on this device.'
    });
  }

  // =====================================================================================================
  // My kids' calendar: the page is only filled in for someone who is signed in. It gets what their profile holds and
  // hands it to site.js, which draws the year from that and from the plans on this device. Nothing is sent from here.
  // =====================================================================================================
  var yearBox = document.getElementById('year');
  if (yearBox && window.pasYear && API) {
    var yOut = document.getElementById('year-out'), yWait = document.getElementById('year-wait');
    var yearOut = function () { set('pas-in', null); document.documentElement.classList.remove('signed'); yOut.hidden = false; yearBox.hidden = true; if (yWait) yWait.hidden = true; };
    if (signedInHint()) {
      yOut.hidden = true;
      call('me').then(function (d) {
        if (!d.ok || !d.user) { yearOut(); return; }
        set('pas-in', '1');
        call('profile').then(function (p) {
          if (yWait) yWait.hidden = true;
          yearBox.hidden = false;
          // ticking a camp day "signed up" on the calendar, when the days-off plan is the one kept in the profile
          window.pasYear.keep = function (daysoff, then) { call('daysoff_save', { daysoff: daysoff }).then(then); };
          window.pasYear.show(p.ok ? p : null);
          if (!p.ok) { var warn = el('p', 'g-status bad', 'Couldn’t reach your profile just now, so this shows only what’s on this device. Reload to try again.'); yearBox.insertBefore(warn, yearBox.firstChild.nextSibling); }
        });
      });
    }
  }

  // =====================================================================================================
  // The To do page: filled in only for someone who is signed in. Like the calendar, it gets the profile and hands it to
  // site.js, with the way to save a tick for each plan that is kept in the profile.
  // =====================================================================================================
  var todoBox = document.getElementById('todo-page');
  if (todoBox && window.pasTodo && API && signedInHint()) {
    var tWait = document.getElementById('todo-wait');
    call('me').then(function (d) {
      if (!d.ok || !d.user) { set('pas-in', null); if (tWait) tWait.hidden = true; return; }
      set('pas-in', '1');
      var stripBox = el('div', 'g-page todo-tabs'); (tWait || todoBox).parentNode.insertBefore(stripBox, tWait || todoBox);
      var tStrip = acctStrip(stripBox, 'todo', !!d.user.claims, 'to-do/', null);
      call('profile').then(function (p) {
        if (tWait) tWait.hidden = true;
        todoBox.hidden = false;
        if (p.ok) tStrip.pasTodo(todoLeft(p));
        window.pasTodo.show(p.ok ? p : null, {
          daysoff: function (daysoff, then) { call('daysoff_save', { daysoff: daysoff }).then(then); },
          summer: function (sm, then) { call('summer_save', { summer: sm }).then(then); }
        });
        if (!p.ok) todoBox.insertBefore(el('p', 'g-status bad', 'Couldn’t reach your profile just now, so this shows only what’s on this device. Reload to try again.'), todoBox.firstChild.nextSibling);
      });
    });
  }

  // =====================================================================================================
  // On Build your week: keeping this child's week in a profile, sharing it with one person, and groups
  // =====================================================================================================
  var share = document.getElementById('group-share');
  var board = window.pasBoard;   // set by site.js on the roster page
  if (share && board) {
    var asked = query();
    if (asked.group) set('pas-groups', '1');
    var pilot = share.getAttribute('data-pilot') === '1';
    var groupsOn = function () { return !pilot || get('pas-groups') === '1'; };   // groups for several families stay unlisted while they're a pilot
    var me = null, myGroups = [], notice = '', profile = null, people = {}, checked = false;
    var P = board.data.programs;
    weekendOf = board.data.weekend || null;
    var toWeek = function (b) { return weekOf(b, P); };
    var toFull = function (b) { return weekFull(b, P); };
    var links = function (kid) { return Array.isArray(kid.groups) ? kid.groups : []; };
    var schoolName = function (id) { var x = board.data.schools && board.data.schools[id]; return x ? x.name : ''; };

    // ----- keeping shared and kept weeks current -----
    // Each week kept in the profile, as it stood when this page last knew it to be there. A sync goes out when a page is
    // only opened or a tab turned, so it says whether a kept week is really different ("changed"): the account notes the
    // day only then (step P9a). Worked out here, so the site never has to read a kept plan to know.
    var asKept = {};
    var weekText = function (k) { return JSON.stringify([firstWord(k.name), toFull(k.now), toFull(k.next)]); };
    board.rosters().kids.forEach(function (k) { if (k.prof) asKept[k.prof.id] = weekText(k); });
    var sameWeek = function (a, b) { a = a || {}; b = b || {}; return Object.keys(a).concat(Object.keys(b)).every(function (d) { return (a[d] || []).join('|') === (b[d] || []).join('|'); }); };
    // The picks of a week that the site still lists. The server keeps no others, so when a program leaves a school, or a
    // class moves off a Saturday, the pick stays on this page and goes from the profile's copy. That is the site's change,
    // not the family's.
    var listed = function (w) {
      var full = toFull({ days: w, wk: w }), id = function (e) { return e.split('~')[0]; };
      DAYS.forEach(function (d) { full[d[0]] = full[d[0]].filter(function (e) { var at = id(e).split('.'); return !!(P[at[0]].schools || {})[at[1]]; }); });
      WKDAYS.forEach(function (d) { full[d[0]] = full[d[0]].filter(function (e) { return (((weekendOf || {})[id(e)] || {}).days || []).indexOf(d[0]) > -1; }); });
      return full;
    };
    var timer = null, lastSent = '';
    var syncNow = function (leaving) {
      timer = null;
      if (!signedInHint()) return;
      var kids = [], weeks = [];
      board.rosters().kids.forEach(function (k) {
        links(k).forEach(function (l) { kids.push({ id: l.k, now: toWeek(k.now), next: toWeek(k.next) }); });
        if (k.prof) weeks.push({ id: k.prof.id, name: firstWord(k.name), now: toFull(k.now), next: toFull(k.next) });
      });
      if (!kids.length && !weeks.length) return;
      var body = JSON.stringify([kids, weeks]);
      if (body === lastSent) return;
      var changed = weeks.some(function (w) { return JSON.stringify([w.name, w.now, w.next]) !== asKept[w.id]; });
      call('sync', { kids: kids, weeks: weeks, changed: changed }, '', leaving === true).then(function (d) {
        if (d.http === 401) { notice = 'Sign in again to keep your profile and shared weeks up to date.'; me = null; draw(); return; }
        if (!d.ok) return;
        lastSent = body;
        weeks.forEach(function (w) { asKept[w.id] = JSON.stringify([w.name, w.now, w.next]); });
        var touched = false, redraw = false;
        (d.weeks || []).forEach(function (w) { board.rosters().kids.forEach(function (k) { if (k.prof && k.prof.id === w.id) { k.prof.u = w.updated; touched = true; } }); });
        if (d.weeksGone && d.weeksGone.length) {
          board.rosters().kids.forEach(function (k) { if (k.prof && d.weeksGone.indexOf(k.prof.id) > -1) { k.prof = null; k.profOff = 1; touched = true; redraw = true; } });   // taken out somewhere else: it stays out here too
        }
        if (d.gone && d.gone.length) {
          board.rosters().kids.forEach(function (k) { if (Array.isArray(k.groups)) k.groups = k.groups.filter(function (l) { return d.gone.indexOf(l.k) < 0; }); });
          touched = true; redraw = true;
          notice = 'One of these weeks is no longer shared, so it has stopped updating there.';
        }
        if (touched) board.save();
        if (redraw) draw();
      });
    };
    board.onSave = function () { if (timer) window.clearTimeout(timer); timer = window.setTimeout(function () { syncNow(); autoKeep(); }, 1500); drawTop(); };
    // A change still waiting to go when the page is left goes now, so the next page or device has it.
    var flushWeek = function () { if (!timer) return; window.clearTimeout(timer); syncNow(true); };
    window.addEventListener('pagehide', flushWeek);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flushWeek(); });
    // Removing a child from this device stops sharing their week, and takes it out of the profile too: a week left
    // there would be put straight back on this device.
    board.onKidGone = function (kid) {
      links(kid).forEach(function (l) { if (l.s) call('group_delete', { group: l.g }); else call('kid_delete', { kid: l.k }); });
      if (kid.prof) { var gone = kid.prof.id; call('week_delete', { week: gone }); if (profile) profile.weeks = (profile.weeks || []).filter(function (w) { return w.id !== gone; }); }
    };
    // The roster page redraws on every keystroke; this block only needs to when the child, their name or the view changes.
    var shownFor = '';
    var shownKey = function () { var k = board.kid(); return board.rosters().kid + '|' + firstWord(k.name) + '|' + (weekCount(k.now) + weekCount(k.next) > 0); };
    board.onShow = function () { var key = shownKey(); if (key !== shownFor) { shownFor = key; draw(); } };

    // A week from the profile, put onto a roster on this device. Notes typed on this device for the same program stay.
    var applyWeek = function (k, w) {
      ['now', 'next'].forEach(function (which) {
        var old = k[which] || board.emptyBoard(), fresh = board.emptyBoard();
        DAYS.forEach(function (d) {
          ((w[which] && w[which][d[0]]) || []).forEach(function (e) {
            if (typeof e !== 'string') return;
            var key = e.split('~')[0], parts = key.split('.'), p = P[parts[0]];
            if (!p || !p.schools || !p.schools[parts[1]]) return;   // a program or school the site no longer lists
            var had = (old.days[d[0]] || []).filter(function (x) { return x.split('~')[0] === key; })[0];
            fresh.days[d[0]].push(e.indexOf('~') > -1 ? e : (had || e));
          });
        });
        WKDAYS.forEach(function (d) {
          ((w[which] && w[which][d[0]]) || []).forEach(function (e) {
            if (typeof e !== 'string' || !fresh.wk) return;
            var id = e.split('~')[0];
            if (!weekendOf || !weekendOf[id]) return;   // no longer runs on weekends
            var had = ((old.wk && old.wk[d[0]]) || []).filter(function (x) { return x.split('~')[0] === id; })[0];
            fresh.wk[d[0]].push(e.indexOf('~') > -1 ? e : (had || e));
          });
        });
        k[which] = fresh;
      });
      if (!k.name && w.name) k.name = w.name;
      k.prof = { id: w.id, u: w.updated }; asKept[w.id] = weekText(k);
    };
    // What the profile holds, compared with this device: a newer copy there replaces the one here.
    var reconcile = function (p) {
      profile = p;
      adoptSchool(p.school, schoolName(p.school)); adoptGrades(p.grades); adoptAges(p.ages);
      if (board.favorites) board.favorites(p.favorites || []);
      seedKids(p.kids, board);
      var changed = false;
      board.rosters().kids.forEach(function (k) {
        if (!k.prof) return;
        var w = (p.weeks || []).filter(function (x) { return x.id === k.prof.id; })[0];
        if (!w) { k.prof = null; k.profOff = 1; changed = true; return; }   // taken out of the profile somewhere else: it stays out here too
        if (w.updated > k.prof.u) { applyWeek(k, w); changed = true; }
        else if (w.updated === k.prof.u && !(sameWeek(listed(toFull(k.now)), listed(w.now)) && sameWeek(listed(toFull(k.next)), listed(w.next)))) asKept[w.id] = '';   // changed here while signed out or offline: the next sync takes it, as a change
      });
      if (changed) { board.save(); board.redraw(); }
    };
    var elsewhere = function () {   // weeks in the profile that no roster on this device is tied to
      var here = board.rosters().kids.filter(function (k) { return k.prof; }).map(function (k) { return k.prof.id; });
      return ((profile && profile.weeks) || []).filter(function (w) { return here.indexOf(w.id) < 0; });
    };

    // Signed in, a week keeps itself in the profile, with nothing to press: once the child has a first name (weeks in
    // a profile are told apart by it) and a program. A week the profile has and this device doesn't is put on this
    // device. Two things are left for the parent: a week they took out of the profile (profOff), and a child here and
    // a week there with the same first name that were never tied together, where which one wins is theirs to say.
    var sameName = function (a, b) { return !!a && String(a).toLowerCase() === String(b || '').toLowerCase(); };
    var hasWeek = function (k) { return weekCount(k.now) + weekCount(k.next) > 0; };
    var clashes = function (k) { return !k.prof && elsewhere().some(function (w) { return sameName(firstWord(k.name), w.name); }); };
    var keeping = [], keepFail = [];   // children whose week is on its way to the profile, and the ones it didn't work for
    var keepWeek = function (k, then) {
      var name = firstWord(k.name);
      if (!name || keeping.indexOf(k) > -1) return;
      keeping.push(k);
      var sentAs = weekText(k);
      call('week_save', { week: { name: name, now: toFull(k.now), next: toFull(k.next) } }, '', true).then(function (d) {   // finished even if the page is left while it is on its way
        keeping.splice(keeping.indexOf(k), 1);
        if (board.rosters().kids.indexOf(k) < 0) { if (d.ok) call('week_delete', { week: d.week.id }); return; }   // removed while it was on its way
        if (!d.ok) { if (keepFail.indexOf(k) < 0) keepFail.push(k); if (then) then(d); draw(); return; }
        if (keepFail.indexOf(k) > -1) keepFail.splice(keepFail.indexOf(k), 1);
        k.prof = { id: d.week.id, u: d.week.updated }; delete k.profOff; asKept[d.week.id] = sentAs; board.save();
        if (profile) profile.weeks = (profile.weeks || []).concat([d.week]);
        board.track({ event: 'pas_group_share', method: 'profile' });
        if (then) then(d);
        draw(); syncNow();   // anything changed while it was on its way goes with the next sync
      });
    };
    var autoKeep = function () {
      if (!me || !me.ready || !profile) return;
      var r = board.rosters(), put = false;
      // A week here that the profile already has, same first name and same programs, is the same week (it was sent
      // just as the page was left, say): they are tied together rather than asked about.
      elsewhere().forEach(function (w) {
        var twin = r.kids.filter(function (k) { return !k.prof && !k.profOff && keeping.indexOf(k) < 0 && sameName(firstWord(k.name), w.name) && sameWeek(toFull(k.now), w.now) && sameWeek(toFull(k.next), w.next); })[0];
        if (twin) { twin.prof = { id: w.id, u: w.updated }; asKept[w.id] = weekText(twin); put = true; }
      });
      elsewhere().forEach(function (w) {
        if (r.kids.some(function (k) { return !k.prof && sameName(firstWord(k.name), w.name) && (hasWeek(k) || k.profOff); })) return;   // theirs to choose
        var at = -1;
        r.kids.forEach(function (k, i) { if (at < 0 && !k.prof && !k.profOff && !hasWeek(k) && (!k.name || sameName(firstWord(k.name), w.name)) && keeping.indexOf(k) < 0) at = i; });   // an untouched roster first
        if (at < 0) { if (r.kids.length >= board.maxKids) return; r.kids.push(board.newKid(w.name)); at = r.kids.length - 1; }
        applyWeek(r.kids[at], w); put = true;
      });
      if (put) { board.save(); board.redraw(); draw(); }
      r.kids.forEach(function (k) { if (!k.prof && !k.profOff && hasWeek(k) && firstWord(k.name) && !clashes(k) && keepFail.indexOf(k) < 0) keepWeek(k); });   // (profOff clears itself the next time the week is changed here)
    };

    // Someone sent here from the join page to build a week sees the way back at the top, where they are working.
    var topNote = el('div', 'panel g-callout g-top'); topNote.hidden = true;
    var anchor = document.getElementById('board-adder');
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(topNote, anchor);
    var drawTop = function () {
      var midway = tidyCode(sget('pas-join')).length === 12;
      topNote.hidden = !midway; topNote.textContent = '';
      if (!midway) return;
      var kid = board.kid(), n = weekCount(kid.now) + weekCount(kid.next);
      topNote.appendChild(el('p', null, n ? 'You’re part-way through joining a group. When this week looks right, carry on.' : 'You’re part-way through joining a group. Add your child’s programs below, then carry on.'));
      var cont = btn('btn primary', 'Continue joining'); cont.disabled = !n;
      cont.addEventListener('click', toJoin());
      topNote.appendChild(cont);
    };
    var toJoin = function (extra) { return function () { sset('pas-join-kid', String(board.rosters().kid)); location.href = page('join/') + (extra || ''); }; };

    var draw = function () {
      drawTop();
      share.textContent = '';
      share.hidden = false;
      var kid = board.kid(), name = firstWord(kid.name), who = name ? name + '’s week' : 'this week';
      var picks = weekCount(kid.now) + weekCount(kid.next);
      var solo = links(kid).filter(function (l) { return l.s; })[0] || null;
      var inGroups = links(kid).filter(function (l) { return !l.s; });
      share.appendChild(el('h2', null, signedInHint() && me ? 'Keep and share this week' : 'Save this week, or share it'));
      if (notice) share.appendChild(el('p', 'g-status bad', notice));

      if (!signedInHint() || !me) {
        if (signedInHint() && !me && !checked) { share.appendChild(el('p', 'hint', 'Checking your account…')); return; }
        share.appendChild(el('p', null, 'A free account keeps ' + who + ' in your profile, so it’s on your phone and your computer, and lets you share it with one person, like a grandparent or a sitter, who signs in to see it.' + (groupsOn() ? ' You can also share it with a small group of families you invite.' : '')));
        var row0 = el('div', 'actions');
        var si = el('a', 'btn primary', 'Create a free account'); si.href = page('register/') + '?next=board'; row0.appendChild(si);
        var li0 = el('a', 'btn', 'Log in'); li0.href = page('account/') + '?next=board'; row0.appendChild(li0);
        if (groupsOn()) { var inv0 = btn('btn', 'I was invited to a group'); inv0.addEventListener('click', toJoin()); row0.appendChild(inv0); }
        share.appendChild(row0);
        return;
      }
      if (!me.ready) {
        share.appendChild(el('p', null, 'Add your first and last name to your account first.'));
        var fin = el('a', 'btn primary', 'Finish your account'); fin.href = page('account/') + '?next=board'; share.appendChild(fin);
        return;
      }

      // ----- 1. the profile -----
      // The week keeps itself in the profile, so nothing is said about it here unless there is something to sort out:
      // a week in the profile under the same name from another device, a save that didn't work, or a week in the
      // profile that this device doesn't have.
      var others = elsewhere();
      if (name && (clashes(kid) || keepFail.indexOf(kid) > -1) || others.length) {
        var keep = el('div', 'g-part');
        keep.appendChild(el('h3', null, 'In your profile'));
        if (name && (clashes(kid) || keepFail.indexOf(kid) > -1)) {
          keep.appendChild(el('p', null, clashes(kid) ? 'Your profile already has a week for ' + name + ', from another device. Put that one on this device, below, or keep this device’s as well.'
            : name + '’s week hasn’t reached your profile yet.'));
          var kb = btn('btn primary', keepFail.indexOf(kid) > -1 && !clashes(kid) ? 'Try again' : 'Keep ' + who + ' in my profile');
          kb.addEventListener('click', function () {
            kb.disabled = true;
            keepWeek(kid, function (d) { if (!d.ok) notice = d.message || 'That didn’t save. Try again.'; else notice = ''; });
          });
          var ka = el('div', 'actions'); ka.appendChild(kb); keep.appendChild(ka);
        }
        if (others.length) {
          var ol = el('ul', 'g-list');
          others.forEach(function (w) {
            var li = el('li');
            li.appendChild(el('b', null, w.name + '’s week'));
            li.appendChild(el('span', 'hint', 'In your profile, not on this device. Last changed ' + shortDate(w.updated) + '.'));
            var put = btn('clear', 'Put it on this device');
            var twin = board.rosters().kids.filter(function (k) { return !k.prof && sameName(firstWord(k.name), w.name) && hasWeek(k); })[0];   // the child of the same name here: the profile's week replaces theirs
            (twin ? function (go) { twoTap(put, 'It replaces ' + w.name + '’s week on this device. Tap again', go); } : function (go) { put.addEventListener('click', go); })(function () {
              var r = board.rosters(), at = -1;
              r.kids.forEach(function (k, i) { if (at < 0 && !k.prof && sameName(firstWord(k.name), w.name)) at = i; });
              r.kids.forEach(function (k, i) { if (at < 0 && !k.prof && !k.name && !weekCount(k.now) && !weekCount(k.next)) at = i; });   // or an untouched roster
              if (at < 0) {
                if (r.kids.length >= board.maxKids) { notice = 'This device already has ' + board.maxKids + ' rosters. Remove one first.'; draw(); return; }
                r.kids.push(board.newKid(w.name)); at = r.kids.length - 1;
              }
              applyWeek(r.kids[at], w); delete r.kids[at].profOff; r.kid = at;
              board.save(); notice = ''; board.redraw(); draw();
            });
            li.appendChild(put); ol.appendChild(li);
          });
          keep.appendChild(ol);
        }
        share.appendChild(keep);
      }

      // ----- 2. one person -----
      var one = el('div', 'g-part');
      one.appendChild(el('h3', null, 'Share with one person'));
      one.appendChild(el('p', null, 'For a grandparent, a sitter or your co-parent. They get an email, sign in with that address, and see ' + (name || 'your child') + '’s first name and programs. It keeps itself up to date, and you can take it back.'));
      if (solo) {
        var list = el('ul', 'g-list');
        var known = people[solo.g];
        if (!known) {
          list.appendChild(el('li', 'hint', 'Checking who has it…'));
          call('group', null, '&g=' + solo.g).then(function (d) {
            if (d.ok) { people[solo.g] = d.invites || []; }
            else if (d.http === 403 || d.http === 404) { kid.groups = links(kid).filter(function (x) { return x.g !== solo.g; }); board.save(); }
            else return;
            draw();
          });
        } else if (!known.length) list.appendChild(el('li', 'hint', 'Nobody yet.'));
        else known.forEach(function (i) {
          var li = el('li');
          li.appendChild(el('b', null, i.email));
          li.appendChild(el('span', 'hint', i.joined ? 'Has opened it' : 'Invited, hasn’t opened it yet'));
          var acts = el('span', 'g-acts');
          if (!i.joined) {
            var again = btn('clear', 'Send again');
            again.addEventListener('click', function () { again.disabled = true; call('share_one', { group: solo.g, email: i.email }).then(function (d) { again.textContent = d.ok && d.sent ? 'Sent' : 'Not sent just now'; }); });
            acts.appendChild(again);
          }
          var un = btn('clear', 'Remove');
          twoTap(un, 'Tap again: they stop seeing it', function () { call('invite_remove', { group: solo.g, email: i.email }).then(function (d) { if (d.ok) { people[solo.g] = d.invites || []; draw(); } }); });
          acts.appendChild(un); li.appendChild(acts); list.appendChild(li);
        });
        one.appendChild(list);
      }
      var of = el('form', 'g-row');
      var olab = el('label', null, solo ? 'Share with someone else' : 'Their email address'); olab.htmlFor = 'one-email';
      var oi = el('input'); oi.id = 'one-email'; oi.type = 'email'; oi.maxLength = 150; oi.placeholder = 'grandma@example.com'; oi.autocomplete = 'off'; oi.setAttribute('autocapitalize', 'off');
      var ob = el('button', 'btn primary', 'Share ' + who); ob.type = 'submit';
      var os = el('span', 'hint'); os.setAttribute('aria-live', 'polite');
      of.appendChild(olab); of.appendChild(oi); of.appendChild(ob); of.appendChild(os);
      of.addEventListener('submit', function (e) {
        e.preventDefault();
        if (!name) { os.textContent = 'Add your child’s first name at the top of the page first.'; return; }
        if (!picks) { os.textContent = 'Add at least one program to the week first.'; return; }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(oi.value.trim())) { os.textContent = 'That email address doesn’t look right.'; return; }
        ob.disabled = true; os.textContent = 'Sending…';
        var body = solo ? { group: solo.g, email: oi.value.trim().toLowerCase() } : { email: oi.value.trim().toLowerCase(), kid: { name: name, now: toWeek(kid.now), next: toWeek(kid.next) } };
        if (!solo && kid.prof) body.week = kid.prof;   // kept in the profile: the shared copy then follows the profile's week from any device
        call('share_one', body).then(function (d) {
          ob.disabled = false;
          if (!d.ok) { os.textContent = d.message; return; }
          if (d.made && d.kid) { kid.groups = links(kid).concat([{ g: d.id, k: d.kid, n: d.name, c: name, s: 1 }]); board.save(); }
          people[d.id] = d.invites || [];
          board.track({ event: 'pas_group_share', method: 'one_person' });
          notice = '';
          draw();
          var said = document.getElementById('one-said'); if (said) said.textContent = d.sent ? 'Invitation sent to ' + body.email + '.' : body.email + ' is on the list, but the email couldn’t go out just now. Use “Send again” later.';
        });
      });
      one.appendChild(of);
      var said = el('p', 'g-status good'); said.id = 'one-said'; said.setAttribute('aria-live', 'polite'); one.appendChild(said);
      if (solo) {
        var foot = el('p', 'hint');
        var see = el('a', null, 'See what they see'); see.href = page('groups/') + '?g=' + solo.g; foot.appendChild(see);
        foot.appendChild(document.createTextNode(' · '));
        var stopAll = btn('clear', 'Stop sharing with everyone');
        twoTap(stopAll, 'Tap again to stop', function () {
          call('group_delete', { group: solo.g }).then(function (d) {
            if (!d.ok && d.http !== 401 && d.http !== 403) { notice = d.message; draw(); return; }
            kid.groups = links(kid).filter(function (x) { return x.g !== solo.g; }); delete people[solo.g]; board.save(); notice = ''; draw();
          });
        });
        foot.appendChild(stopAll); one.appendChild(foot);
      }
      share.appendChild(one);

      // ----- 3. groups (unlisted while they're a pilot) -----
      if (!groupsOn() && !inGroups.length) return;
      var grp = el('div', 'g-part');
      grp.appendChild(el('h3', null, 'Share with a small group'));
      var midway = tidyCode(sget('pas-join')).length === 12;
      if (midway) {   // came here from the join page to build the week first
        var back = el('div', 'panel g-callout');
        back.appendChild(el('p', null, 'You’re part-way through joining a group. When ' + who + ' looks right, pick up where you left off.'));
        var cont = btn('btn primary', 'Continue joining with ' + who);
        cont.addEventListener('click', toJoin());
        back.appendChild(cont); grp.appendChild(back);
      }
      if (inGroups.length) {
        var ul = el('ul', 'g-list');
        inGroups.forEach(function (l) {
          var li = el('li');
          var a = el('a', null, l.n); a.href = page('groups/') + '?g=' + l.g; li.appendChild(a);
          li.appendChild(el('span', 'hint', 'Shared as “' + l.c + '”. Changes you make here show up there by themselves.'));
          var stop = btn('clear', 'Stop sharing');
          twoTap(stop, 'Tap again to take it out of the group', function () {
            call('kid_delete', { kid: l.k }).then(function (d) {
              if (!d.ok && d.http !== 401) { notice = d.message; draw(); return; }
              kid.groups = links(kid).filter(function (x) { return x.k !== l.k; }); board.save(); notice = ''; draw();
            });
          });
          li.appendChild(stop); ul.appendChild(li);
        });
        grp.appendChild(ul);
      } else {
        grp.appendChild(el('p', null, 'A few families you know, seeing each other’s weeks. A group is invitation only, and shows first names and programs to the people in it.'));
      }
      var row = el('div', 'actions');
      if (!midway) {
        var code = btn('btn', 'I was invited to a group');
        code.addEventListener('click', toJoin());
        row.appendChild(code);
      }
      var taken = inGroups.map(function (l) { return l.g; });
      myGroups.filter(function (g) { return !g.solo && taken.indexOf(g.id) < 0; }).slice(0, 4).forEach(function (g) {
        var b = btn('btn', 'Add ' + who + ' to ' + g.name);
        b.addEventListener('click', toJoin('?g=' + g.id));
        row.appendChild(b);
      });
      var acct = el('a', 'btn', 'Start a group'); acct.href = page('account/'); row.appendChild(acct);
      grp.appendChild(row);
      share.appendChild(grp);
    };
    var refresh = function () {
      call('me').then(function (d) {
        checked = true;
        if (d.ok && d.user) { set('pas-in', '1'); me = d.user; myGroups = d.groups || []; listOnce(me); } else { me = null; myGroups = []; if (d.ok) set('pas-in', null); else notice = d.message; }
        // pick up new names for groups that were renamed
        var changed = false;
        board.rosters().kids.forEach(function (k) { links(k).forEach(function (l) { myGroups.forEach(function (g) { if (g.id === l.g && g.name !== l.n) { l.n = g.name; changed = true; } }); }); });
        if (changed) board.save();
        if (!me) { draw(); return; }
        call('profile').then(function (p) {
          if (p.ok) reconcile({ school: p.school || '', grades: p.grades || [], ages: p.ages || [], weeks: p.weeks || [], favorites: p.favorites || [] });
          draw();
          syncNow();
          autoKeep();
        });
      });
    };
    if (asked.group || asked.back) {
      try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* file preview */ }
      // back from signing in: on to "keep and share", unless there is no week yet (someone who made the account in order to start one)
      var anyWeek = board.rosters().kids.some(function (k) { return weekCount(k.now) + weekCount(k.next) > 0; });
      if (asked.group || anyWeek) window.setTimeout(function () { if (share.scrollIntoView) share.scrollIntoView({ block: 'start' }); }, 80);
    }
    shownFor = shownKey();
    draw();
    if (signedInHint()) refresh();
  }
  // ----- the premium sign-up page (/premium/): pick a plan for a listing you hold -----
  // Signing up charges nothing here. It keeps the plan with the claim and tells the site's owner, who makes the
  // listing premium. When the page carries payment links, the next step is paying on Stripe's own page; the link
  // takes along which listing it is for (never who), so the payment can be matched to it.
  var pmBox = document.getElementById('premium-signup');
  if (pmBox) {
    var PRICE = { month: pmBox.getAttribute('data-month'), year: pmBox.getAttribute('data-year') };
    var PAY = { month: pmBox.getAttribute('data-pay-month') || '', year: pmBox.getAttribute('data-pay-year') || '' };
    var TESTPAY = /\/test_/.test(PAY.month + ' ' + PAY.year);   // links from Stripe's sandbox: the page says so, so nobody thinks they have paid
    // A staging copy without Stripe's sandbox links (step S2; docs/staging.md): no pay button, and the page says why.
    var NOPAY = !PAY.year && pmBox.getAttribute('data-nopay') === 'staging';
    var NOPAY_SAY = 'This is the staging copy, and payments can’t be tried here: Stripe’s sandbox links aren’t set up for it yet. Signing up still works, and what it would email goes to the outbox.';
    var PLAN = { month: 'Monthly', year: 'Yearly' }, COST = { month: '$' + PRICE.month + ' a month', year: '$' + PRICE.year + ' a year' };
    var pmMe = null, pmClaims = [], pmState = 'checking', pmSaid = '', pmBad = false, pmChange = {};
    var pmDay = function (t) { try { return new Date(t * 1000).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }); } catch (e) { return ''; } };
    var pmStep = function (step, plan) { (window.dataLayer = window.dataLayer || []).push({ event: 'pas_premium', step: step, plan: plan || '' }); };
    // What analytics is told about money, in the shape Google Analytics expects for a sale: the plan and its price,
    // never the listing or the person.
    var sale = function (plan, id) {
      var price = Number(PRICE[plan]) || 0, o = { value: price, currency: 'USD', items: [{ item_id: 'premium_' + plan, item_name: 'Premium listing (' + PLAN[plan].toLowerCase() + ')', price: price, quantity: 1 }] };
      if (id) o.transaction_id = id;
      return o;
    };
    var pmSale = function (event, plan, id, test) {
      var dl = (window.dataLayer = window.dataLayer || []);
      dl.push({ ecommerce: null });
      dl.push({ event: event, ecommerce: sale(plan, id), pas_test: !!test });
    };
    // ----- back from paying -----
    // Stripe sends the payer back here with ?paid=year (or month) and its own id for the checkout. The page thanks
    // them and tells analytics once, by that id, that a sale was made. Nothing here turns premium on: the address
    // proves nothing, so the owner still matches the payment in Stripe.
    var pq = query(), pmPaid = pq.paid ? (pq.paid === 'year' || pq.paid === 'month' ? pq.paid : 'any') : '';
    var pmSess = /^cs_(test|live)_[A-Za-z0-9]{8,200}$/.test(pq.session_id || '') ? pq.session_id : '';
    if (pmPaid) {
      var seen = []; try { seen = JSON.parse(window.localStorage.getItem('pas-paid-seen') || '[]') || []; } catch (e) { seen = []; }
      var fresh = pmSess ? seen.indexOf(pmSess) < 0 : false;
      if (fresh) {
        try { window.localStorage.setItem('pas-paid-seen', JSON.stringify(seen.concat(pmSess).slice(-12))); } catch (e) { /* private window: it may count twice on a reload */ }
        pmStep('paid', pmPaid === 'any' ? '' : pmPaid);
        if (pmPaid !== 'any') pmSale('purchase', pmPaid, pmSess, /^cs_test_/.test(pmSess));
      }
      if (window.history && history.replaceState) {   // so a reload or a shared address doesn't say "paid" again
        var keep = location.search.replace(/^\?/, '').split('&').filter(function (x) { return x && !/^(paid|session_id)=/.test(x); });
        try { history.replaceState(null, '', location.pathname + (keep.length ? '?' + keep.join('&') : '') + '#signup'); } catch (e) { /* file preview */ }
      }
    }
    var payUrl = function (plan, key) { return PAY[plan] ? PAY[plan] + (PAY[plan].indexOf('?') < 0 ? '?' : '&') + 'client_reference_id=' + encodeURIComponent(key.replace(/[^A-Za-z0-9_-]/g, '_')) : ''; };
    var pmLoad = function () {
      return call('claims').then(function (d) {
        if (!d.ok) { if (d.http === 401) { pmMe = null; pmState = 'out'; set('pas-in', null); } else { pmSaid = d.message; pmBad = true; pmState = 'in'; } return; }
        pmClaims = d.claims || []; pmState = 'in';
      });
    };
    var pmWant = query().plan === 'month' ? 'month' : 'year';   // the plan whose button brought them here
    var pmFirst = /^[pc]:[a-z0-9-]{1,80}$/.test(query().l || '') ? query().l : '';   // the listing whose "Turn on premium" brought them here (step M4)
    var pmPicker = function (item, c, now) {
      var form = el('form', 'pm-pick'), fs = el('fieldset'), id = 'pm-' + c.listing.replace(/[^a-z0-9]+/g, '-');
      fs.appendChild(el('legend', null, now ? 'Change the plan for ' + c.name : 'Pick a plan for ' + c.name));
      ['year', 'month'].forEach(function (p) {
        var l = el('label', 'pm-opt'), r = el('input'); r.type = 'radio'; r.name = id; r.value = p; r.checked = now ? p !== now : p === pmWant;
        l.appendChild(r); l.appendChild(el('b', null, PLAN[p])); l.appendChild(el('span', null, COST[p])); fs.appendChild(l);
      });
      form.appendChild(fs);
      var go = el('button', 'btn primary', now ? 'Change the plan' : 'Sign up for premium'); go.type = 'submit';
      var row = el('div', 'actions'); row.appendChild(go);
      if (now) { var no = el('button', 'btn', 'Keep ' + PLAN[now].toLowerCase()); no.type = 'button'; no.addEventListener('click', function () { delete pmChange[c.listing]; pmDraw(); }); row.appendChild(no); }
      form.appendChild(row);
      if (!now) form.appendChild(el('p', 'hint', PAY.year ? (TESTPAY ? 'Payments are being tested: the next step is Stripe’s practice checkout, and no real payment is taken.' : 'Next you pay on Stripe’s secure page. Your listing becomes premium once the payment is in, usually within a day.') : NOPAY ? NOPAY_SAY : 'Nothing is charged today. We’ll email you before premium starts and before anything is charged.'));
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var plan = (form.querySelector('input:checked') || {}).value || 'year';
        go.disabled = true;
        call('premium_ask', { listing: c.listing, plan: plan }).then(function (r) {
          go.disabled = false;
          if (!r.ok) { pmSaid = r.message; pmBad = true; }
          else { pmClaims = r.claims || pmClaims; delete pmChange[c.listing]; pmSaid = c.name + ' is signed up for premium, ' + PLAN[plan].toLowerCase() + '.'; pmBad = false; pmStep(now ? 'plan_changed' : 'signed_up', plan); }
          pmDraw();
        });
      });
      item.appendChild(form);
    };
    var pmDraw = function () {
      pmBox.textContent = '';
      if (pmPaid) {
        var ty = el('div', 'g-status good pm-thanks'); ty.setAttribute('role', 'status');
        ty.appendChild(el('b', null, 'Thank you!'));
        ty.appendChild(document.createTextNode(/^cs_test_/.test(pmSess) ? ' That was a practice payment, so no money moved. A real one would be confirmed here the same way.' : ' Stripe is emailing you a receipt. We’ll switch your listing to premium within a day and email you when it’s on.'));
        pmBox.appendChild(ty);
      }
      if (pmState === 'checking') { pmBox.appendChild(el('p', 'hint', 'One moment…')); return; }
      if (pmSaid) { var st = el('p', 'g-status ' + (pmBad ? 'bad' : 'good'), pmSaid); st.setAttribute('role', 'status'); pmBox.appendChild(st); }
      var toClaim = function (text, label) {
        var p = el('p', null, text + ' '); var a = el('a', 'btn', label); a.href = page('managers/');
        var row = el('p', 'actions'); row.appendChild(a); pmBox.appendChild(p); pmBox.appendChild(row);
      };
      if (pmState === 'out') {
        var sbox = el('div', 'panel'); pmBox.appendChild(sbox);
        signInBox(sbox, 'managers', function (d) { pmMe = d.user; pmState = 'checking'; pmDraw(); pmLoad().then(pmDraw); }, 'Sign in with the work email you claimed your listing with. No password. We send a 6-digit code and you type it here.');
        var h = sbox.querySelector('h3'); if (h) h.textContent = 'Sign in to sign up';
        var first = el('p', 'hint', 'Haven’t claimed your listing yet? '); var fl = el('a', null, 'Claim it first'); fl.href = page('managers/'); first.appendChild(fl); first.appendChild(document.createTextNode('. It’s free and takes a couple of minutes.'));
        pmBox.appendChild(first);
        return;
      }
      var mine = pmClaims.filter(function (c) { return c.status === 'ok' && !c.gone; });
      var waiting = pmClaims.filter(function (c) { return c.status === 'pending' && !c.gone; });
      if (pmFirst) mine.sort(function (a, b) { return (b.listing === pmFirst) - (a.listing === pmFirst); });   // "Turn on premium" on the managers page brings its listing first
      if (!mine.length) {
        if (waiting.length) toClaim('Your claim on ' + waiting[0].name + ' is waiting for our yes. You can sign it up for premium as soon as the claim stands.', 'See your claim');
        else toClaim('Premium is added to a listing you’ve claimed, and this account hasn’t claimed one yet. Claiming is free and takes a couple of minutes.', 'Claim your listing');
        return;
      }
      var list = el('div', 'pm-mine');
      mine.forEach(function (c) {
        var item = el('div', 'panel pm-item'); item.appendChild(el('h3', null, c.name));
        if (c.premium) {
          item.appendChild(el('p', null, 'This listing is premium.'));
          var a = el('a', 'btn', 'Open its premium tools'); a.href = page('managers/'); var row = el('p', 'actions'); row.appendChild(a); item.appendChild(row);
        } else if (c.asked && !pmChange[c.listing]) {
          var plan = c.asked.plan === 'month' ? 'month' : 'year';
          item.appendChild(el('p', null, 'Signed up' + (pmDay(c.asked.t) ? ' on ' + pmDay(c.asked.t) : '') + ': ' + PLAN[plan].toLowerCase() + ', ' + COST[plan] + '.'));
          var row2 = el('p', 'actions');
          if (payUrl(plan, c.listing)) {
            var pay = el('a', 'btn primary', TESTPAY ? 'Pay on Stripe (test)' : 'Pay on Stripe'); pay.href = payUrl(plan, c.listing); pay.rel = 'noopener';
            pay.addEventListener('click', function () { pmStep('to_payment', plan); pmSale('begin_checkout', plan, '', /\/test_/.test(PAY[plan])); });
            row2.appendChild(pay);
            item.appendChild(el('p', 'hint', TESTPAY ? 'Payments are being tested: this goes to Stripe’s practice checkout, and no real payment is taken.' : pmPaid ? 'If you’ve just paid, there’s nothing more to do.' : 'Paid already? Your listing becomes premium once we see the payment, usually within a day. We’ll email you.'));
          } else item.appendChild(el('p', 'hint', NOPAY ? NOPAY_SAY : 'Nothing is charged yet. We’ll email you before premium starts and before anything is charged.'));
          var ch = el('button', 'btn', 'Change the plan'); ch.type = 'button'; ch.addEventListener('click', function () { pmChange[c.listing] = true; pmSaid = ''; pmDraw(); }); row2.appendChild(ch);
          item.appendChild(row2);
        } else pmPicker(item, c, c.asked ? (c.asked.plan === 'month' ? 'month' : 'year') : '');
        list.appendChild(item);
      });
      pmBox.appendChild(list);
      if (waiting.length) pmBox.appendChild(el('p', 'hint', 'Your claim on ' + waiting.map(function (c) { return c.name; }).join(', ') + ' is still waiting for our yes.'));
    };
    pmDraw();
    if (!API) { pmState = 'out'; pmDraw(); }
    else if (signedInHint()) call('me').then(function (d) {
      if (!d.ok || !d.user) { pmState = 'out'; if (d.ok) set('pas-in', null); pmDraw(); return; }
      pmMe = d.user; set('pas-in', '1'); pmLoad().then(pmDraw);
    });
    else { pmState = 'out'; pmDraw(); }
  }
})();
