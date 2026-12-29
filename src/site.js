// Small enhancements. Every page reads fine without JavaScript; this adds the school search,
// the grade/type filter, the rosters, and a few form conveniences.
// A small window over the page (a <dialog>): a button with data-dialog="id" opens it; Esc, a button with
// data-dialog-close, or a tap outside the window closes it.
document.addEventListener('click', function (e) {
  var t = e.target, open = t.closest && t.closest('[data-dialog]');
  if (open) {
    var dlg = document.getElementById(open.getAttribute('data-dialog'));
    if (dlg) { e.preventDefault(); if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); }
    return;
  }
  var shut = t.closest && t.closest('[data-dialog-close]');
  if (shut) { var d = shut.closest('dialog'); if (d) { if (d.close) d.close(); else d.removeAttribute('open'); } return; }
  if (t.tagName === 'DIALOG' && t.open && t.close) t.close();   // the backdrop, outside the window's own box
});
(function () {
  // The menu bar sticks to the top of the screen. Its height goes into --bar-h so the things that stick under it, and
  // links that jump down a page, leave room for it.
  (function () {
    var bar = document.querySelector('.sitebar');
    if (!bar) return;
    var last = 0;
    var measure = function () { var h = Math.round(bar.getBoundingClientRect().height); if (h && h !== last) { last = h; document.documentElement.style.setProperty('--bar-h', h + 'px'); } };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('load', measure);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure, function () { /* system fonts */ });
  })();
  function store(key, value) {
    try {
      if (value === undefined) return window.localStorage.getItem(key);
      window.localStorage.setItem(key, value);
    } catch (e) { return null; }
  }
  // ----- where a visitor first came from (step P9a; docs/search-and-analytics.md, "Where a sign-up came from") -----
  // A link can say where it was shared: utm_source, a word from this list, and in utm_campaign the school it was for.
  // The first such link that brings someone here is kept in this browser as "group:nebinger", nothing else about the
  // visit with it. The sign-in forms hand it over once, a new account keeps it, and it goes from the browser. Any other
  // tag is left alone (the home screen's, a shared card's, an ad network's), and a visitor who is signed in leaves
  // nothing. The site's own emails say "klaviyo". The server has the same list (SIGNUP_SOURCES); a test compares them.
  var SOURCES = ['captain', 'school', 'provider', 'flyer', 'social', 'group', 'press', 'email', 'paid'];
  (function () {
    var tag = function (k) { var m = new RegExp('[?&]utm_' + k + '=([A-Za-z0-9-]{1,80})(?:&|$)').exec(location.search); return m ? m[1].toLowerCase() : ''; };
    var src = tag('source'), school = tag('campaign');
    if (src === 'klaviyo') src = 'email';
    if (SOURCES.indexOf(src) < 0 || store('pas-in') === '1' || store('pas-src')) return;
    store('pas-src', src + (school ? ':' + school : ''));
  })();
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function all(root, sel) { return [].slice.call(root.querySelectorAll(sel)); }
  // The wordmark for the pictures the planners make: the lettering of the logo (/logo-text.png) on a navy tab at the
  // top left, where the bus and the name used to be. It is fetched once, from wherever the header's logo is served;
  // a picture drawn before it has arrived is drawn again once it has (again: the card's own redraw).
  var MARK = (function () {
    var logo = document.querySelector('a.brand img.logo'), src = logo ? logo.getAttribute('src').replace(/logo(-text)?\.png.*$/, 'logo-text.png') : '';
    if (!src) return null;
    var im = new Image(); im.src = src; return im;
  })();
  function drawMark(ctx, x, y, h, again) {
    var ready = !!(MARK && MARK.complete && MARK.naturalWidth), pad = 12;
    var w = ready ? Math.round(MARK.naturalWidth * h / MARK.naturalHeight) : Math.round(h * 2.78), bw = w + pad * 2, bh = h + pad * 2, rad = 14;
    ctx.save();
    ctx.fillStyle = '#0A3566';
    ctx.beginPath(); ctx.moveTo(x + rad, y); ctx.arcTo(x + bw, y, x + bw, y + bh, rad); ctx.arcTo(x + bw, y + bh, x, y + bh, rad); ctx.arcTo(x, y + bh, x, y, rad); ctx.arcTo(x, y, x + bw, y, rad); ctx.closePath(); ctx.fill();
    if (ready) ctx.drawImage(MARK, x + pad, y + pad, w, h);
    else if (MARK && again && !MARK.pasAgain) { MARK.pasAgain = true; MARK.addEventListener('load', function () { MARK.pasAgain = false; again(); }, { once: true }); }
    ctx.restore();
  }
  // Taking a child off a planner asks first, in place: the button gives way to the question and two real buttons,
  // which stay until one is pressed (a redraw of the page does not take them away). A button whose label turned
  // into "tap again" was too easy to read as a notice and walk away from. Returns a function that closes the ask.
  function askSure(btn, question, yesLabel, onYes, onClose) {
    var box = el('span', 'sure'); box.setAttribute('role', 'group');
    box.appendChild(el('span', 'sure-q', question));
    var yes = el('button', 'btn sure-yes', yesLabel), no = el('button', 'clear', 'Keep'); yes.type = 'button'; no.type = 'button';
    var done = function () { if (box.parentNode) box.parentNode.removeChild(box); btn.hidden = false; if (onClose) onClose(); };
    yes.addEventListener('click', function () { done(); onYes(); });
    no.addEventListener('click', function () { done(); try { btn.focus(); } catch (e) { /* fine */ } });
    box.appendChild(yes); box.appendChild(no);
    btn.hidden = true; btn.parentNode.insertBefore(box, btn.nextSibling);
    try { yes.focus(); } catch (e) { /* fine */ }
    return done;
  }

  // ----- the planners need a free account, when the page says so (data-gate on <html>; build.mjs decides). Signed
  // out, each planner page shows an ask where the planner would be. A link that meant to add something ("Add to
  // your week", a day named by an email) is remembered for this tab and picked up when the visitor is back, signed in.
  var GATED = document.documentElement.getAttribute('data-gate') === '1';
  function mayPlan() { return !GATED || store('pas-in') === '1'; }
  function wantLater(path, q, h) { try { window.sessionStorage.setItem('pas-want', JSON.stringify({ p: path, q: q || '', h: h || '' })); } catch (e) { /* storage blocked */ } }
  (function () {
    if (!GATED || !document.querySelector('[data-acct-ask]')) return;
    var here = location.pathname;
    if (!mayPlan()) {
      var q = location.search, h = /^#d-\d{4}-\d{2}-\d{2}$/.test(location.hash) ? location.hash : '';
      if ((/^\?[A-Za-z0-9=&%._~:-]{1,200}$/.test(q) && /[?&](add|wk|roll)=/.test(q)) || h) wantLater(here, /[?&](add|wk|roll)=/.test(q) ? q : '', h);
      if (h) {   // the day they asked for is inside the planner: show them the ask that stands in its place
        var ask = document.getElementById('plan');
        if (ask && ask.scrollIntoView) window.setTimeout(function () { ask.scrollIntoView(); }, 0);
      }
      return;
    }
    var want = null;
    try { want = JSON.parse(window.sessionStorage.getItem('pas-want') || 'null'); window.sessionStorage.removeItem('pas-want'); } catch (e) { want = null; }
    if (!want || want.p !== here || typeof want.q !== 'string' || typeof want.h !== 'string') return;
    if (want.q && !/^\?[A-Za-z0-9=&%._~:-]{1,200}$/.test(want.q)) return;
    if (want.h && !/^#d-\d{4}-\d{2}-\d{2}$/.test(want.h)) return;
    if (want.q && !/[?&](add|wk|roll)=/.test(location.search)) { location.replace(here + want.q + want.h); return; }
    if (want.h && want.h !== location.hash) { try { history.replaceState(null, '', here + location.search + want.h); } catch (e) { location.hash = want.h; } }
  })();

  // ----- jump links: on a long page, a strip that stays under the menu bar with a link to each part. A part is any
  // element with an id and a data-jump-to label; parts that are hidden or still empty are left out. Pages that fill
  // themselves in later call window.pasJump() again. -----
  // A strip that scrolls sideways when it doesn't fit: an arrow and a fade at each end say there is more, as on the
  // filters. Used by the jump links here and by the tabs on the account pages.
  window.pasRail = function (nav, earlier, later) {
    var wrap = nav.parentNode;
    if (/(^| )jump-wrap( |$)/.test(wrap.className)) return wrap;
    wrap = el('div', 'jump-wrap'); nav.parentNode.insertBefore(wrap, nav); wrap.appendChild(nav);
    var mk = function (cls, label, dir) {
      var b = el('button', 'rail-go ' + cls); b.type = 'button'; b.hidden = true; b.setAttribute('aria-label', label);
      b.addEventListener('click', function () {
        var by = Math.max(120, Math.round(nav.clientWidth * 0.7)) * dir, calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (nav.scrollBy) nav.scrollBy({ left: by, behavior: calm ? 'auto' : 'smooth' }); else nav.scrollLeft += by;
      });
      wrap.appendChild(b); return b;
    };
    var prev = mk('prev', earlier || 'Show earlier parts of this page', -1), fwd = mk('fwd', later || 'Show more parts of this page', 1);
    nav.pasEnds = function () {
      var left = nav.scrollLeft > 4, right = nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 4;
      prev.hidden = !left; fwd.hidden = !right;
      wrap.className = wrap.className.replace(/ more-(left|right)/g, '') + (left ? ' more-left' : '') + (right ? ' more-right' : '');
    };
    nav.addEventListener('scroll', nav.pasEnds, { passive: true });
    window.addEventListener('resize', nav.pasEnds);
    if (window.ResizeObserver) new window.ResizeObserver(nav.pasEnds).observe(nav);
    return wrap;
  };
  window.pasJump = function () {
    all(document, 'nav[data-jump]').forEach(function (nav) {
      var wrap = window.pasRail(nav);
      var signedNow = /(^|\s)signed(\s|$)/.test(document.documentElement.className);
      var parts = all(document, '[data-jump-to][id]').filter(function (t) { return !t.closest('[hidden]') && !t.closest(signedNow ? '.when-out' : '.when-in') && /\S/.test(t.textContent); });
      nav.textContent = '';
      nav.hidden = parts.length < 2; wrap.hidden = nav.hidden;
      parts.forEach(function (t) { var a = el('a', null, t.getAttribute('data-jump-to')); a.href = '#' + t.id; nav.appendChild(a); });
      nav.pasEnds(); window.setTimeout(nav.pasEnds, 400);
    });
  };
  window.pasJump();
  window.addEventListener('load', window.pasJump);

  // ----- a page that is two views of itself (the day-camps page: the programs, or the days): buttons in a
  // [data-views] strip, a [data-pane] apiece. The address's #hash names a view, so a link can open the page on
  // either; without this script both show, one under the other. -----
  all(document, '[data-views]').forEach(function (sw) {
    var btns = all(sw, '[data-view]'), panes = all(document, '[data-pane]'), first = sw.getAttribute('data-views') || '';
    var names = panes.map(function (p) { return p.getAttribute('data-pane'); });
    var current = first;
    // a view whose pane has nothing to show yet (the week builder's budget before a program is on it) has no tab
    var has = function (name) { var p = panes.filter(function (x) { return x.getAttribute('data-pane') === name; })[0]; return !!p && all(p, ':scope > *').some(function (c) { return !c.hidden && c.tagName !== 'SCRIPT'; }); };
    var sync = function () {
      var shown = 0;
      btns.forEach(function (b) { var ok = b.getAttribute('data-view') === first || has(b.getAttribute('data-view')); b.hidden = !ok; if (ok) shown++; });
      sw.hidden = shown < 2;
      if (current !== first && !has(current)) set(first, true);
    };
    var set = function (v, quiet) {
      if (names.indexOf(v) < 0 || (v !== first && !has(v))) v = first;
      current = v;
      btns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-view') === v)); });
      panes.forEach(function (p) { p.hidden = p.getAttribute('data-pane') !== v; });
      if (window.pasJump) window.pasJump();   // the jump links are the visible view's
      if (quiet) return;
      try { history.replaceState(null, '', location.pathname + location.search + (v === first ? '' : '#' + v)); } catch (e) { /* file preview */ }
      track({ event: 'pas_page_view', view: v });
      var ev; try { ev = new Event('resize'); } catch (e) { ev = document.createEvent('Event'); ev.initEvent('resize', true, true); }
      window.dispatchEvent(ev);   // the rows that scroll sideways measure themselves once they can be seen
    };
    var up = function () { if (sw.scrollIntoView && sw.getBoundingClientRect().top < 0) sw.scrollIntoView(); };   // the strip back in sight, so the new view starts at its top
    btns.forEach(function (b) { b.addEventListener('click', function () { set(b.getAttribute('data-view')); up(); }); });
    // a pane's box appears when the page has something for it (the keep-and-share box once the account is known), so
    // the tabs follow every hidden/shown change under the panes, not only the panes' own
    if (window.MutationObserver) panes.forEach(function (p) { new window.MutationObserver(sync).observe(p, { attributes: true, attributeFilter: ['hidden'], childList: true, subtree: true }); });
    window.pasPageView = function (v, scroll) { set(v); if (scroll) up(); };   // for a button elsewhere on the page that means "open that view"
    all(document, '[data-go-view]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); set(a.getAttribute('data-go-view')); up(); }); });
    sync(); set((location.hash || '').slice(1), true); sync();
    window.addEventListener('hashchange', function () { var h = (location.hash || '').slice(1); if (names.indexOf(h) > -1) set(h, true); });
  });

  // Events for Google Tag Manager. Harmless when GTM is not installed. A few of them are also the moment to suggest
  // putting the site on the phone's home screen (homeNudge, below).
  function track(data) { (window.dataLayer = window.dataLayer || []).push(data); if (homeWorth(data)) homeNudge(data.event); }

  // ----- "Put it on your home screen" -----
  // The site is already an app a phone can keep (manifest.json, display: standalone), and on an iPhone the home screen
  // copy is the only one notifications reach. So right after something worth coming back to (following a school,
  // program or camp; saving a favorite or a school; putting something on a week, a day off or the summer), a phone
  // that isn't running the home screen copy gets a small card at the bottom: Android's own "Install" prompt behind
  // one button where the browser offers it (beforeinstallprompt), the steps on an iPhone or iPad and on an Android
  // phone whose browser doesn't offer it, nothing on a computer. It shows a few seconds after the action, once a visit,
  // at most three times two weeks apart, and never again after "No thanks" or once it's added (pas-home, on this
  // device). Never on a quiet page. Analytics hears pas_home_screen: shown, add, dismiss, installed, and the platform.
  var homePrompt = null;
  window.addEventListener('beforeinstallprompt', function (e) { if (e.preventDefault) e.preventDefault(); homePrompt = e; });
  window.addEventListener('appinstalled', function () { homeKeep({ off: 1 }); homePrompt = null; document.documentElement.classList.remove('app-ok'); var c = document.getElementById('homecard'); if (c) c.parentNode.removeChild(c); track({ event: 'pas_home_screen', action: 'installed' }); });
  function homeWorth(d) {
    if (!d) return false;
    if (d.event === 'pas_alert_signup' || d.event === 'pas_school_save' || d.event === 'pas_board_add' || d.event === 'pas_dayoff_pick') return true;
    if (d.event === 'pas_favorite' || d.event === 'pas_summer') return d.action === 'save' || d.action === 'add';
    return false;
  }
  function homeState() { try { var o = JSON.parse(window.localStorage.getItem('pas-home') || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
  function homeKeep(o) { try { var cur = homeState(); Object.keys(o).forEach(function (k) { cur[k] = o[k]; }); window.localStorage.setItem('pas-home', JSON.stringify(cur)); } catch (e) { /* storage blocked: it may ask again */ } }
  // ----- "Get the app": a button that's always there (the menu on a phone, the footer, the Parent Portal) -----
  // Where the browser has offered its own install prompt (beforeinstallprompt: Chrome, Edge and Samsung Internet, on
  // Android and on computers) the button opens it, and where a browser has the newer navigator.install() it uses that;
  // otherwise it opens #getapp at the steps for this device. The buttons are hidden (html:not(.app-ok) in site.css)
  // when the site is already running as the installed app, and where a site can't be installed (Firefox on a computer).
  // Analytics hears pas_home_screen with after: button (action: add for the prompt, steps for the window).
  var appPlat = (function () {
    var ua = navigator.userAgent || '';
    if (/iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
    if (/Android/i.test(ua)) return 'android';
    if (/Firefox\//.test(ua)) return '';
    if (/Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome\/|Chromium\/|Edg\//.test(ua)) return 'mac';
    return ('onbeforeinstallprompt' in window || typeof navigator.install === 'function') ? 'desktop' : '';
  })();
  var appRunning = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  if (appPlat && !appRunning && document.getElementById('getapp')) document.documentElement.classList.add('app-ok');
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-getapp]');
    if (!b) return;
    e.preventDefault();
    var steps = function () {
      var d = document.getElementById('getapp'); if (!d) return;
      [].forEach.call(d.querySelectorAll('[data-plat]'), function (x) { x.hidden = x.getAttribute('data-plat') !== appPlat; });
      if (d.showModal) d.showModal(); else d.setAttribute('open', '');
      track({ event: 'pas_home_screen', action: 'steps', platform: appPlat, after: 'button' });
    };
    if (homePrompt && homePrompt.prompt) {
      var pr = homePrompt; homePrompt = null;
      track({ event: 'pas_home_screen', action: 'add', platform: appPlat, after: 'button' });
      pr.prompt();
      if (pr.userChoice && pr.userChoice.then) pr.userChoice.then(function (c) { if (c && c.outcome === 'accepted') homeKeep({ off: 1 }); });
      return;
    }
    if (appPlat === 'desktop' && typeof navigator.install === 'function') {
      track({ event: 'pas_home_screen', action: 'add', platform: appPlat, after: 'button' });
      try { navigator.install().then(function () { homeKeep({ off: 1 }); }, function (err) { if (!err || err.name !== 'AbortError') steps(); }); } catch (err) { steps(); }
      return;
    }
    steps();
  });
  var homeAsked = false;
  function homeNudge(why) {
    if (homeAsked || document.documentElement.hasAttribute('data-quiet')) return;
    var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
    if (standalone) return;
    var ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var android = /Android/i.test(navigator.userAgent);
    if (!ios && !android) return;
    var st = homeState(), now = Date.now();
    if (st.off || (st.n || 0) >= 3 || (st.last && now - st.last < 14 * 864e5)) return;
    homeAsked = true;
    window.setTimeout(function () {
      if (document.getElementById('homecard')) return;
      homeKeep({ n: (st.n || 0) + 1, last: now });
      var platform = ios ? 'ios' : 'android';
      var card = document.createElement('aside'); card.className = 'homecard'; card.id = 'homecard'; card.setAttribute('aria-labelledby', 'homecard-h');
      var inner = el('div', 'homecard-in');
      var ic = el('img', 'homecard-ic'); ic.src = (document.querySelector('link[rel="apple-touch-icon"]') || {}).href || '/apple-touch-icon.png'; ic.alt = ''; ic.width = 48; ic.height = 48; inner.appendChild(ic);
      var words = el('div', 'homecard-words');
      var h = el('p', 'homecard-h', 'Put Philly After School on your home screen'); h.id = 'homecard-h'; words.appendChild(h);
      words.appendChild(el('p', 'homecard-p', ios ? 'One tap back to your plans, and on an iPhone it’s how notifications for the dates you follow reach you. No app store, nothing to pay.' : 'One tap back to your plans and the dates you follow. No app store, nothing to pay.'));
      var acts = el('p', 'homecard-acts');
      var close = function (how) { if (card.parentNode) card.parentNode.removeChild(card); if (how) track({ event: 'pas_home_screen', action: how, platform: platform }); };
      if (ios || !homePrompt) {
        var ol = el('ol', 'homecard-steps');
        (ios ? ['Tap Share (the square with an arrow).', 'Choose “Add to Home Screen”, then “Add”.', 'Open it from your home screen. With an account, log in there once.']
          : ['Open your browser’s menu (the three dots).', 'Choose “Add to Home screen” or “Install app”.']).forEach(function (t) { ol.appendChild(el('li', null, t)); });
        words.appendChild(ol);
        var ok = el('button', 'btn primary', 'Got it'); ok.type = 'button';
        ok.addEventListener('click', function () { homeKeep({ off: 1 }); close('add'); });
        acts.appendChild(ok);
      } else {
        var add = el('button', 'btn primary', 'Add it'); add.type = 'button';
        add.addEventListener('click', function () {
          var pr = homePrompt; homePrompt = null; close('add');
          if (!pr || !pr.prompt) return;
          pr.prompt();
          if (pr.userChoice && pr.userChoice.then) pr.userChoice.then(function (c) { if (c && c.outcome === 'accepted') homeKeep({ off: 1 }); });
        });
        acts.appendChild(add);
      }
      var no = el('button', 'clear homecard-no', 'No thanks'); no.type = 'button';
      no.addEventListener('click', function () { homeKeep({ off: 1 }); close('dismiss'); });
      acts.appendChild(no);
      words.appendChild(acts);
      inner.appendChild(words);
      var x = el('button', 'homecard-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close');
      x.addEventListener('click', function () { close('later'); });
      inner.appendChild(x);
      card.appendChild(inner);
      document.body.appendChild(card);
      track({ event: 'pas_home_screen', action: 'shown', platform: platform, after: why });
    }, 2500);
  }

  // ----- the tour a signed-out visitor sees where a planner would be: an example of each view, a tab apiece. Without
  // this script every example shows, one under the other. Analytics hears which view was opened, and a press of
  // "Create a free account" with where on the page it was; nothing about the visitor. -----
  all(document, '[data-pshow]').forEach(function (box) {
    var tabs = all(box, '.pshow-tabs .vs'), panels = all(box, '.pshow-panel'), kind = box.getAttribute('data-pshow');
    var show = function (id, byHand) {
      panels.forEach(function (p) { p.hidden = p.getAttribute('data-pv') !== id; });
      tabs.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-pv') === id)); });
      if (byHand) track({ event: 'pas_plan_tour', planner: kind, view: id });
    };
    if (tabs.length > 1) {
      tabs.forEach(function (b) { b.addEventListener('click', function () { show(b.getAttribute('data-pv'), true); }); });
      all(box, '.pshow-next').forEach(function (b) { b.addEventListener('click', function () {   // "Next: Calendar", under each example
        var id = b.getAttribute('data-pv-next'); show(id, true);
        var tab = tabs.filter(function (t) { return t.getAttribute('data-pv') === id; })[0]; if (tab && tab.focus) tab.focus();
      }); });
      show(tabs[0].getAttribute('data-pv'));
    }
  });
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[data-plan-cta]') : null;
    if (a) track({ event: 'pas_plan_cta', place: a.getAttribute('data-plan-cta'), next: (/[?&]next=([a-z]+)/.exec(a.getAttribute('href') || '') || [])[1] || '' });
  });

  // ----- edit mode: switched on from /edit/, it loads a second script that makes the site's copy editable -----
  var editCfg = null;
  try { editCfg = JSON.parse(document.currentScript.getAttribute('data-edit')); } catch (e) { /* no edit mode on this page */ }
  var editLoaded = false;
  function loadEditor() {
    if (editLoaded || !editCfg) return;
    editLoaded = true;
    window.PAS_EDIT = editCfg;
    var s = document.createElement('script');
    s.src = editCfg.js;
    document.body.appendChild(s);
  }
  if (store('pas-edit') === '1' || /^#note=[a-f0-9]{10}$/.test(location.hash)) loadEditor();   // a link from a notes email: the editor turns editing on if the visitor may edit
  var editPage = document.querySelector('[data-edit-page]');
  if (editPage) {
    var startBtn = editPage.querySelector('#edit-start'), stopBtn = editPage.querySelector('#edit-stop');
    var stateTitle = editPage.querySelector('#edit-state'), stateText = editPage.querySelector('#edit-state-text');
    var showState = function () {
      var on = store('pas-edit') === '1';
      startBtn.hidden = on; stopBtn.hidden = !on;
      stateTitle.textContent = on ? 'Editing is on' : 'Editing is off';
      stateText.textContent = on ? 'Open any page from the menu or the list below, click a sentence and type.' : 'Turn it on and a bar appears at the bottom of every page.';
    };
    startBtn.addEventListener('click', function () {
      store('pas-edit', '1');
      if (store('pas-edit') !== '1') { stateText.textContent = 'This browser is blocking saved data, so editing can’t carry from page to page. Try a regular (not private) window.'; return; }
      location.reload();   // the editor is already on this page for the versions list; a fresh load starts it in editing mode
    });
    stopBtn.addEventListener('click', function () { store('pas-edit', '0'); location.reload(); });
    var signOut = editPage.querySelector('a[href="?out=1"]');
    if (signOut) signOut.addEventListener('click', function () { store('pas-edit', '0'); });   // signing out also switches editing off
    showState();
    loadEditor();   // on this page the editor also lists the published versions, whether or not editing is on
  }

  // Today in Philadelphia, as YYYY-MM-DD, for the events pages.
  function evToday() { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); } catch (e) { return new Date().toISOString().slice(0, 10); } }

  // ----- counting for "your listing this month": one more for a listing each time its page is opened, a link on it is
  // followed, it goes on a plan or someone asks for its emails. Only the listing and the kind are sent: nothing about
  // who, no cookie, and what was picked for which child stays here. A page left open counts once. -----
  var hitApi = (function () { var t = document.querySelector('script[data-api]'); return t ? t.getAttribute('data-api') : ''; })();
  function hit(listing, kind) {
    if (!hitApi || !window.fetch || !listing || navigator.webdriver || store('pas-edit') === '1') return;   // not a script driving a browser, and not the owner editing
    try { window.fetch(hitApi + '?action=hit', { method: 'POST', credentials: 'same-origin', keepalive: true, headers: { 'Content-Type': 'application/json', 'X-PAS': '1' }, body: JSON.stringify(kind === 'view' && mySchool() ? { l: listing, k: kind, s: mySchool().id } : { l: listing, k: kind }) }).catch(function () { /* counting never gets in the way */ }); } catch (e) { /* nor here */ }
  }
  (function () {
    var p = document.querySelector('[data-program-page]'), c = document.querySelector('[data-camp-page]');
    var key = p ? 'p:' + p.getAttribute('data-program-page') : c ? 'c:' + c.getAttribute('data-camp-page') : '';
    if (!key) return;
    var seen = [];
    try { seen = JSON.parse(window.sessionStorage.getItem('pas-seen') || '[]'); } catch (e) { seen = []; }
    if (!Array.isArray(seen) || seen.indexOf(key) > -1) return;   // already counted while this tab has been open
    try { window.sessionStorage.setItem('pas-seen', JSON.stringify(seen.concat(key).slice(-80))); } catch (e) { /* counted anyway */ }
    hit(key, 'view');
  })();

  // ----- an event's page (step B1): one more each time it is opened (once a tab), saved to a phone or a calendar, or its
  // program's page is followed from it. The event's id and the kind, nothing about who. Then the map, which loads only
  // when someone asks for it, and, once the day has passed, a line saying so until the page itself comes down. -----
  (function () {
    var box = document.querySelector('[data-event-page]');
    if (!box) return;
    var id = box.getAttribute('data-event-page');
    var count = function (kind) {
      if (!hitApi || !window.fetch || navigator.webdriver || store('pas-edit') === '1') return;
      try { window.fetch(hitApi + '?action=event_hit', { method: 'POST', credentials: 'same-origin', keepalive: true, headers: { 'Content-Type': 'application/json', 'X-PAS': '1' }, body: JSON.stringify({ id: id, k: kind }) }).catch(function () { /* counting never gets in the way */ }); } catch (e) { /* nor here */ }
    };
    var seen = [];
    try { seen = JSON.parse(window.sessionStorage.getItem('pas-seen') || '[]'); } catch (e) { seen = []; }
    if (!Array.isArray(seen)) seen = [];
    if (seen.indexOf('b:' + id) < 0) { try { window.sessionStorage.setItem('pas-seen', JSON.stringify(seen.concat('b:' + id).slice(-80))); } catch (e) { /* counted anyway */ } count('view'); }
    all(box, '[data-event-file]').forEach(function (a) { a.addEventListener('click', function () { count('file'); }); });
    all(box, '[data-event-signup]').forEach(function (a) { a.addEventListener('click', function () { count('signup'); }); });
    if (box.getAttribute('data-edate') < evToday()) all(box, '[data-ev-over]').forEach(function (x) { x.hidden = false; });
    var m = box.querySelector('[data-ev-map]');
    if (m) (function () {
      var b = m.querySelector('button'), pic = m.querySelector('.mapbox'), note = m.querySelector('.hint'), base = m.getAttribute('data-leaflet'), map = null;
      var ll = m.getAttribute('data-ev-map').split(',').map(Number);
      var draw = function () {
        var L = window.L;
        map = L.map(pic, { scrollWheelZoom: false }).setView(ll, 15);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
        L.circleMarker(ll, { radius: 10, color: '#0B2140', weight: 2, fillColor: '#F3C613', fillOpacity: 1 }).bindPopup(el('b', null, m.getAttribute('data-name'))).addTo(map);
      };
      b.addEventListener('click', function () {
        var open = pic.hidden;
        pic.hidden = !open; note.hidden = !open; b.setAttribute('aria-expanded', String(open)); b.textContent = open ? 'Hide the map' : 'Show the map';
        if (!open || map) { if (open && map) map.invalidateSize(); return; }
        track({ event: 'pas_map_open' });
        if (window.L) { draw(); return; }
        var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = base + 'leaflet.css'; document.head.appendChild(css);
        var js = document.createElement('script'); js.src = base + 'leaflet.js'; js.onload = draw;
        js.onerror = function () { pic.hidden = true; note.hidden = false; note.textContent = 'The map didn’t load. Check your connection and try again.'; };
        document.head.appendChild(js);
      });
    })();
  })();

  // Clicks on register, website, calendar and review links, on school pages and program pages.
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[data-track]') : null;
    if (!a || a.getAttribute('data-track') === 'support') return;
    var card = a.closest('.prog[id]'), prog = a.closest('[data-program-page]'), sch = a.closest('[data-school-page]');
    var campPage = a.closest('[data-camp-page]'), kind = { register: 'signup', camp: 'signup', website: 'site' }[a.getAttribute('data-track')];
    if (kind) hit(campPage ? 'c:' + campPage.getAttribute('data-camp-page') : card ? 'p:' + card.id : prog ? 'p:' + prog.getAttribute('data-program-page') : '', kind);
    track({ event: 'pas_outbound', link_type: a.getAttribute('data-track'), program_id: card ? card.id : prog ? prog.getAttribute('data-program-page') : '', school: sch ? sch.getAttribute('data-school-page') : '' });
  });

  // ----- the Sponsored page (step P7): the season's heading (camps January to April, after-school programs the rest of
  // the year) and its tiles, from the accounts service: every listing whose premium is paid through Stripe, drawn from
  // its own facts plus its approved line, every one labeled "Sponsored", in a new order on every visit. A tile seen and a
  // tile opened are counted (the listing's key and the kind, nothing about who), each tile seen once a tab. -----
  (function () {
    var box = document.getElementById('sp-tiles');
    if (!box || !box.hasAttribute('data-sponsored') || !window.fetch) return;
    var api = box.getAttribute('data-api') || '', root = box.getAttribute('data-root') || '';
    var post = function (body) {
      if (!api || navigator.webdriver || store('pas-edit') === '1') return;
      try { window.fetch(api + '?action=sponsored_hit', { method: 'POST', credentials: 'same-origin', keepalive: true, headers: { 'Content-Type': 'application/json', 'X-PAS': '1' }, body: JSON.stringify(body) }).catch(function () { /* counting never gets in the way */ }); } catch (e) { /* nor here */ }
    };
    var shuffle = function (a) {   // a fresh order each visit: nobody buys a position
      for (var i = a.length - 1; i > 0; i--) {
        var r = window.crypto && window.crypto.getRandomValues ? window.crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296 : Math.random();
        var j = Math.floor(r * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
      }
      return a;
    };
    var say = function (text) { box.innerHTML = ''; var p = document.createElement('p'); p.className = 'hint'; p.textContent = text; box.appendChild(p); };
    window.fetch(api + '?action=sponsored', { credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || !d.ok || !d.on) { say('The sponsored listings aren’t showing right now. Everything is on the site’s own lists.'); return; }
      var camps = d.kind === 'camps', tpl = document.getElementById(camps ? 'sp-season-camps' : 'sp-season-programs');
      if (tpl && tpl.content) {   // the season's heading and line, from the page's own (editable) words
        var title = document.getElementById('sp-title'), lede = document.getElementById('sp-lede'), b = tpl.content.querySelector('b'), sp = tpl.content.querySelector('span');
        if (title && b) title.textContent = b.textContent;
        if (lede && sp) lede.textContent = sp.textContent;
      }
      var tiles = shuffle((d.tiles || []).filter(function (t) { return t && typeof t.l === 'string' && typeof t.n === 'string' && typeof t.u === 'string' && /^[a-z0-9#\/-]+$/.test(t.u); }));
      if (!tiles.length) { say(camps ? 'No camps are on this page yet this season.' : 'No after-school programs are on this page yet.'); return; }
      box.innerHTML = '';
      var ul = document.createElement('ul'); ul.className = 'sp-grid';
      tiles.forEach(function (t) {
        var li = document.createElement('li'), a = document.createElement('a');
        a.className = 'sp-tile'; a.href = root + t.u; a.setAttribute('data-sp', t.l);
        var tag = document.createElement('span'); tag.className = 'sp-tag'; tag.textContent = 'Sponsored'; a.appendChild(tag);
        var h = document.createElement('h3'); h.textContent = t.n; a.appendChild(h);
        var facts = [t.a, t.w, t.h].filter(function (x) { return typeof x === 'string' && x; });
        if (facts.length) { var f = document.createElement('p'); f.className = 'sp-facts'; f.textContent = facts.join(' · '); a.appendChild(f); }
        if (typeof t.line === 'string' && t.line) { var q = document.createElement('p'); q.className = 'sp-line'; q.textContent = t.line; a.appendChild(q); }
        var go = document.createElement('span'); go.className = 'sp-go'; go.textContent = camps ? 'See the camp’s listing' : 'See the program’s listing'; a.appendChild(go);
        a.addEventListener('click', function () { post({ k: 'click', l: t.l }); });
        li.appendChild(a); ul.appendChild(li);
      });
      box.appendChild(ul);
      var seen = [];
      try { seen = JSON.parse(window.sessionStorage.getItem('pas-sp-seen') || '[]'); } catch (e) { seen = []; }
      if (!Array.isArray(seen)) seen = [];
      var fresh = tiles.map(function (t) { return t.l; }).filter(function (k) { return seen.indexOf(k) < 0; });
      if (fresh.length) {
        try { window.sessionStorage.setItem('pas-sp-seen', JSON.stringify(seen.concat(fresh).slice(-60))); } catch (e) { /* counted anyway */ }
        post({ k: 'view', ls: fresh });
      }
    }).catch(function () { say('The sponsored listings couldn’t be loaded. Everything is on the site’s own lists.'); });
  })();

  // ----- School closings (step P8; docs/closures.md): the strip on a school's page, the closings page, and the page a
  // manager's one-tap answer lands on. Each asks the public "closures" request (the answer page asks for its link). -----
  (function () {
    var strips = all(document, '[data-closure-strip]'), page = document.querySelector('[data-closures-page]'), ans = document.querySelector('[data-closure-answer]');
    var first = strips[0] || page || ans;
    if (!first || !window.fetch) return;
    var api = first.getAttribute('data-api');
    var dayWords = function (day, today) {
      var t = Date.parse(today + 'T12:00:00Z'), d = Date.parse(day + 'T12:00:00Z');
      if (d === t) return 'today';
      if (d - t === 864e5) return 'tomorrow';
      return 'on ' + new Date(d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
    };
    var timeWords = function (ts) { return new Date(ts * 1000).toLocaleString('en-US', { hour: 'numeric', minute: '2-digit', weekday: 'short', month: 'short', day: 'numeric' }); };
    var covers = function (ev, school, district) { return ev.schools.indexOf(school) > -1 || (ev.schools.indexOf('*') > -1 && district); };
    var query = function () { var o = {}; location.search.replace(/^\?/, '').split('&').forEach(function (kv) { var i = kv.indexOf('='); if (i > 0) o[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' ')); }); return o; };
    var said = function (ev, box) {   // the District's words, its link and when it was seen
      var q = el('span', 'cl-said'); q.appendChild(el('span', null, '“' + ev.sentence + '” '));
      var a = el('a', null, 'The District, ' + timeWords(ev.at)); a.href = ev.link; a.rel = 'noopener'; q.appendChild(a);
      box.appendChild(q);
    };
    // The answer page: the question again, and the three answers (the one tapped in the email first), so opening the
    // link changes nothing by itself.
    if (ans) {
      var Q = query(), tok = /^[0-9]{1,9}\.[0-9]{9,11}\.[0-9a-f]{40}$/.test(Q.t || '') ? Q.t : '', key = /^p:[a-z0-9-]{1,80}$/.test(Q.l || '') ? Q.l : '';
      var say = function (text, bad) { ans.textContent = ''; ans.appendChild(el('p', bad ? 'g-status bad' : 'g-status', text)); };
      if (!tok || !key) { say('That link isn’t complete. Open it from the email again.', true); return; }
      window.fetch(api + '?action=closure_answer&t=' + encodeURIComponent(tok) + '&l=' + encodeURIComponent(key), { credentials: 'omit' }).then(function (r) { return r.json(); }).then(function (d) {
        if (!d.ok) { say(d.message || 'That link didn’t work.', true); return; }
        ans.textContent = '';
        ans.appendChild(el('h2', null, d.what + ': ' + d.listing));
        var q = el('p', 'cl-said', '“' + d.sentence + '” '); var a = el('a', null, 'The District’s post'); a.href = d.link; a.rel = 'noopener'; q.appendChild(a); ans.appendChild(q);
        if (d.said) { ans.appendChild(el('p', 'g-status', 'Answered: ' + d.said[0] + ', ' + timeWords(d.said[1]) + '. Families see it now.')); return; }
        var row = el('div', 'actions cl-choices'), st = el('p', 'g-status'); st.setAttribute('aria-live', 'polite');
        d.choices.forEach(function (c) {
          var b = el('button', c[0] === Q.a ? 'btn primary' : 'btn', c[1]); b.type = 'button';
          b.addEventListener('click', function () {
            all(row, 'button').forEach(function (x) { x.disabled = true; });
            window.fetch(api + '?action=closure_answer', { method: 'POST', credentials: 'omit', headers: { 'X-PAS': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ t: tok, listing: key, answer: c[0] }) }).then(function (r) { return r.json(); }).then(function (r) {
              if (!r.ok) { st.textContent = r.message || 'That didn’t go through. Try again.'; st.className = 'g-status bad'; all(row, 'button').forEach(function (x) { x.disabled = false; }); return; }
              row.remove(); st.className = 'g-status'; st.textContent = 'Thanks. “' + r.said[0] + '” shows on your listing and on the closings page now.';
            }, function () { st.textContent = 'That didn’t go through. Try again.'; all(row, 'button').forEach(function (x) { x.disabled = false; }); });
          });
          row.appendChild(b);
        });
        ans.appendChild(el('p', null, 'Tap your answer. It shows straight away, with the time you gave it.'));
        ans.appendChild(row); ans.appendChild(st);
      }, function () { say('The site couldn’t be reached. Try again in a minute.', true); });
      return;
    }
    window.fetch(api + '?action=closures', { credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || !d.ok || !d.on) { if (page) { var now0 = page.querySelector('[data-cl-now]'); if (now0) now0.textContent = ''; } return; }
      // the strip at the top of a school's page
      strips.forEach(function (strip) {
        var sid = strip.getAttribute('data-closure-strip'), name = strip.getAttribute('data-name'), district = strip.getAttribute('data-district') === '1';
        var mine = d.events.filter(function (ev) { return covers(ev, sid, district); });
        var wide = !district && d.events.filter(function (ev) { return ev.schools.indexOf('*') > -1; })[0];
        if (!mine.length && !wide) return;
        strip.textContent = '';
        mine.forEach(function (ev) {
          var p = el('span', 'cl-line'); p.appendChild(el('b', null, ev.words + ' ' + dayWords(ev.day, d.today) + '. '));
          said(ev, p);
          if (ev.kind !== 'delay') { var go = el('a', 'cl-go', 'See which programs are open'); go.href = strip.getAttribute('data-page') + '?s=' + encodeURIComponent(sid); p.appendChild(go); }
          strip.appendChild(p);
        });
        if (!mine.length && wide) strip.appendChild(el('span', 'cl-line', 'The District announced: ' + wide.words.toLowerCase() + ' ' + dayWords(wide.day, d.today) + '. ' + name + ' keeps its own calendar, so check with the school.'));
        strip.hidden = false;
      });
      if (!page) return;
      // the closings page: the school picked, its announcements, then the programs that serve it by their answer
      var data = {}; try { data = JSON.parse(document.getElementById('closures-data').textContent); } catch (e) { data = { schools: [], programs: [], words: { c: {}, e: {} } }; }
      var pick = page.querySelector('#cl-school'), now = page.querySelector('[data-cl-now]');
      var Q2 = query(), saved = null;
      try { saved = JSON.parse(window.localStorage.getItem('pas-my-school') || 'null'); } catch (e) { saved = null; }
      pick.value = Q2.s || (saved && saved.id) || '';
      var draw = function () {
        now.textContent = '';
        var sid = pick.value, sc = data.schools.filter(function (x) { return x[0] === sid; })[0];
        var serving = data.programs.filter(function (p) { return sid ? p[3].indexOf(sid) > -1 : false; });
        var usual = function (p, early) { var pol = d.policy[p[0]]; var w = early ? (pol && pol[1] ? pol[1] : p[5]) : (pol && pol[0] ? pol[0] : p[4]); return w ? (early ? data.words.e[w] : data.words.c[w]) : ''; };
        var row = function (p, text) { var li = el('li'); var a = el('a', null, p[1]); a.href = p[2]; li.appendChild(a); if (text) li.appendChild(el('span', 'hint', ' ' + text)); return li; };
        if (!sid) {
          if (d.events.length) d.events.forEach(function (ev) { var box = el('div', 'panel cl-event'); box.appendChild(el('h2', null, ev.words + ' ' + dayWords(ev.day, d.today))); said(ev, box); box.appendChild(el('p', 'hint', 'Pick your school above to see which programs that serve it are open.')); now.appendChild(box); });
          else now.appendChild(el('p', null, 'Nothing is announced right now. Pick your school to see what its programs usually do when schools close.'));
          return;
        }
        var evs = d.events.filter(function (ev) { return covers(ev, sid, sc && sc[2] === 1); });
        if (!evs.length) {
          var wide = sc && sc[2] !== 1 && d.events.filter(function (ev) { return ev.schools.indexOf('*') > -1; })[0];
          now.appendChild(el('p', null, wide ? 'The District announced: ' + wide.words.toLowerCase() + ' ' + dayWords(wide.day, d.today) + '. ' + sc[1] + ' keeps its own calendar, so check with the school.' : 'Nothing is announced for ' + (sc ? sc[1] : 'this school') + ' right now.'));
          var known = serving.filter(function (p) { return usual(p, false) || usual(p, true); });
          if (known.length) {
            now.appendChild(el('h2', null, 'What its programs usually do'));
            var ul = el('ul', 'cl-list'); known.forEach(function (p) { ul.appendChild(row(p, [usual(p, false), usual(p, true)].filter(Boolean).join('. '))); }); now.appendChild(ul);
          }
          return;
        }
        evs.forEach(function (ev) {
          var box = el('div', 'panel cl-event'); box.appendChild(el('h2', null, ev.words + ' ' + dayWords(ev.day, d.today)));
          said(ev, box);
          if (ev.kind === 'delay') { box.appendChild(el('p', null, 'Programs’ afternoons usually stay as they are on a late opening. Check with yours if it runs before school.')); now.appendChild(box); return; }
          var A = d.answers[String(ev.id)] || {}, early = ev.kind === 'early';
          var groups = early ? [['early', 'Picking up at the early time'], ['usual', 'Open at the usual time'], ['closed', 'Closed']] : [['allday', 'Open all day'], ['normal', 'Open normal hours'], ['closed', 'Closed']];
          groups.forEach(function (g) {
            var these = serving.filter(function (p) { return A[p[0]] && A[p[0]][0] === g[0]; });
            if (!these.length) return;
            box.appendChild(el('h3', null, g[1]));
            var ul = el('ul', 'cl-list'); these.forEach(function (p) { ul.appendChild(row(p, 'said so at ' + new Date(A[p[0]][1] * 1000).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }))); }); box.appendChild(ul);
          });
          var quiet = serving.filter(function (p) { return !A[p[0]]; });
          if (quiet.length) {
            box.appendChild(el('h3', null, 'Haven’t said yet'));
            var ul2 = el('ul', 'cl-list'); quiet.forEach(function (p) { var u = usual(p, early); ul2.appendChild(row(p, u ? 'Usually: ' + u.charAt(0).toLowerCase() + u.slice(1) : '')); }); box.appendChild(ul2);
          }
          box.appendChild(el('p', 'hint', 'Check with a program before you count on it, and go by the District’s page for the latest.'));
          now.appendChild(box);
        });
      };
      pick.addEventListener('change', draw);
      draw();
    }).catch(function () { /* the page still says how it works */ });
  })();

  // ----- "Claimed": listings whose own director has claimed them. One small request, and only on pages that list any. -----
  var marks = all(document, '[data-claimed],[data-space],[data-event]');
  if (marks.length && window.fetch && marks[0].getAttribute('data-api')) {
    window.fetch(marks[0].getAttribute('data-api') + '?action=claimed', { credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || !d.ok || !d.claimed) return;
      marks.forEach(function (m) { if (m.hasAttribute('data-claimed') && d.claimed.indexOf(m.getAttribute('data-claimed')) > -1) m.hidden = false; });
      all(document, '[data-claim-cta]').forEach(function (b) { if (d.claimed.indexOf(b.getAttribute('data-claim-cta')) > -1) b.classList.add('is-claimed'); });   // the claim box says it is claimed
      // "Is there space?", as the listing's manager last said it, with the day they said it.
      var SPACE = { open: 'Spots open', waitlist: 'Waitlist', full: 'Full' };
      all(document, '[data-space]').forEach(function (m) {
        var sp = d.space && d.space[m.getAttribute('data-space')];
        if (!sp || !SPACE[sp.s]) return;
        var when = new Date(sp.t * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        m.textContent = ''; m.className = 'space-mark ' + sp.s;
        m.appendChild(el('b', null, SPACE[sp.s]));
        m.appendChild(el('span', null, ' as of ' + when));
        m.title = 'What the program told us on ' + when + '. Check with the program before you count on it.';
        m.hidden = false;
      });
      // What can be asked about space, now that the page knows what each listing says, and "Has space" on a school's
      // page (step C3).
      if (window.pasSpots) window.pasSpots(d);
      if (window.pasSpace) window.pasSpace(d.space || {});
      // A program's standing answers about school closings (step P8), as its manager set them: they take the place of
      // what its website says.
      all(document, '[data-closure]').forEach(function (m) {
        var cp = d.closure && d.closure[m.getAttribute('data-closure')], W = null;
        try { W = JSON.parse(m.getAttribute('data-words')); } catch (e) { W = null; }
        if (!cp || !W || (!W.c[cp.c] && !W.e[cp.e])) return;
        m.textContent = [W.c[cp.c], W.e[cp.e]].filter(Boolean).join('. ') + ' ';
        m.appendChild(el('span', 'hint', '(from the program, ' + new Date(cp.t * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ')'));
        m.hidden = false;
      });
      // Events (step B1): one its manager cancelled, or moved, since this page was made. What is different shows at once,
      // on its own page, on its listing and on the bulletin.
      all(document, '[data-event]').forEach(function (box) {
        var ev = d.events && d.events[box.getAttribute('data-event')];
        if (!ev) return;
        if (ev.x) { box.classList.add('ev-off'); all(box, '[data-ev-gone]').forEach(function (x) { x.hidden = false; }); all(box, '[data-ev-live]').forEach(function (x) { x.hidden = true; }); all(box, '[data-ev-add][aria-pressed="false"]').forEach(function (x) { x.hidden = true; }); return; }   // (one on My kids' calendar can still be taken off)
        // Its page or sheet says something else now and the program hasn't said which is right (step B2): say so.
        if (ev.m) all(box, '[data-ev-maybe]').forEach(function (x) { x.hidden = false; });
        if (!ev.when) return;
        [['when', ev.when], ['where', ev.where], ['price', ev.price]].forEach(function (p) { all(box, '[data-ev-' + p[0] + ']').forEach(function (x) { if (p[1] && x.textContent !== p[1]) x.textContent = p[1]; }); });
        box.setAttribute('data-edate', ev.d);
        all(box, '[data-ev-changed]').forEach(function (x) { x.hidden = false; });
        all(box, '[data-ev-live]').forEach(function (x) { x.hidden = true; });   // the calendar file still has the old time, until the page is made again
        var h = box.querySelector('h3'); if (h && !h.querySelector('.ev-new')) h.appendChild(el('span', 'pill ev-new', 'Changed'));
      });
      if (window.pasEvents) window.pasEvents();
      // A photo the director sent and the site's owner approved.
      var api = marks[0].getAttribute('data-api');
      all(document, '[data-photo]').forEach(function (slot) {
        var ph = d.photos && d.photos[slot.getAttribute('data-photo')];
        if (!ph) return;
        var img = document.createElement('img');
        img.alt = ph.alt || ''; img.decoding = 'async';   // not lazy: a picture inside a hidden box would never load, and the box shows only once it has
        img.src = api + '?action=photo&l=' + encodeURIComponent(slot.getAttribute('data-photo')) + '&v=' + ph.v;
        img.onload = function () { slot.hidden = false; };
        slot.appendChild(img);
      });
      // Premium listings, once they are open to everyone: an offer line on each one's card, and the rest on its own page.
      Object.keys(d.offers || {}).forEach(function (k) {
        var card = document.getElementById(k.slice(2));
        if (!card || !/^(ARTICLE)$/.test(card.tagName) || card.querySelector('.pm-offer-line')) return;
        var line = el('p', 'pm-offer-line'); line.appendChild(el('b', null, 'From the program')); line.appendChild(document.createTextNode(' ' + d.offers[k]));
        var before = card.querySelector('.actions'); if (before && before.parentNode === card) card.insertBefore(line, before); else card.appendChild(line);
      });
      if (window.pasPremium) window.pasPremium(d.premium || []);
    }, function () { /* offline: no marks */ });
  }

  // ----- a premium listing: what its own page adds -----
  // The program's photos, what it wrote about itself (marked as theirs), an offer or event line, and a button to send
  // it a question. All of it comes from the accounts service, after the site's owner has approved it. While premium
  // is being tried out ("preview") the service answers only for someone signed in who manages the listing, so
  // nobody else is even asked. ?premium=demo shows a made-up sample.
  var pmBox = document.getElementById('premium');
  if (pmBox && window.fetch) (function () {
    var key = pmBox.getAttribute('data-pm-key'), name = pmBox.getAttribute('data-pm-name') || 'this program', api = pmBox.getAttribute('data-api'), mode = pmBox.getAttribute('data-premium');
    var photoUrl = function (ph) { return ph.src || api + '?action=photo&l=' + encodeURIComponent(key) + '&id=' + ph.v; };
    var show = function (d, demo) {
      pmBox.textContent = '';
      if (demo || d.preview) pmBox.appendChild(el('p', 'pm-note', demo ? 'A sample of a premium listing. Nothing in it is real, and nothing is sent.' : 'Only you can see this part of your listing for now, because you manage it. It opens to everyone when premium listings do.'));
      // the offer or event line, near the top of the details
      var offerEl = document.querySelector('[data-pm-offer]');
      if (d.offer && offerEl) { offerEl.textContent = ''; offerEl.appendChild(el('b', null, 'From the program')); offerEl.appendChild(document.createTextNode(' ' + d.offer.t)); offerEl.hidden = false; }
      // the photo at the top, when the page hasn't already been given one
      var slot = document.querySelector('[data-photo]'), photos = d.photos || [];
      if (slot && !slot.querySelector('img') && photos[0]) { var top = document.createElement('img'); top.alt = photos[0].alt || ''; top.decoding = 'async'; top.src = photoUrl(photos[0]); top.onload = function () { slot.hidden = false; }; slot.appendChild(top); }
      // in their own words
      if (d.words) {
        var w = el('section', 'section pm-words'); w.id = 'own-words';
        w.appendChild(el('h2', null, 'In their own words'));
        var by = el('p', 'pm-by');
        if (d.logo) { var lg = document.createElement('img'); lg.className = 'pm-logo'; lg.alt = ''; lg.src = d.logoSrc || api + '?action=photo&l=' + encodeURIComponent(key) + '&id=' + d.logo; by.appendChild(lg); }
        by.appendChild(el('span', null, 'Written by ' + name + ', not by us.'));
        w.appendChild(by);
        String(d.words).split(/\n{2,}/).forEach(function (para) { if (para.replace(/\s+/g, '')) w.appendChild(el('p', 'pm-text', para)); });
        pmBox.appendChild(w);
      }
      // the program's own accounts, and up to three Instagram posts it picked. A post loads Instagram only when a parent
      // asks for it: until then the page lists plain links, and nothing is fetched from Instagram.
      var SOC = [['ig', 'Instagram', /^https:\/\/www\.instagram\.com\//], ['fb', 'Facebook', /^https:\/\/www\.facebook\.com\//], ['tt', 'TikTok', /^https:\/\/www\.tiktok\.com\/@/], ['yt', 'YouTube', /^https:\/\/www\.youtube\.com\//]];
      var socs = SOC.filter(function (x) { return d.social && typeof d.social[x[0]] === 'string' && (demo || x[2].test(d.social[x[0]])); });
      if (socs.length) {
        var so = el('section', 'section pm-social'); so.id = 'social';
        so.appendChild(el('h2', null, 'Follow ' + name));
        var row = el('p', 'pm-social-row');
        socs.forEach(function (x) { var a = el(demo ? 'span' : 'a', 'pm-soc ' + x[0], x[1]); if (!demo) { a.href = d.social[x[0]]; a.rel = 'noopener'; } row.appendChild(a); });
        so.appendChild(row);
        pmBox.appendChild(so);
      }
      var posts = (d.posts || []).filter(function (u) { return typeof u === 'string' && (demo || /^https:\/\/www\.instagram\.com\/(p|reel)\/[A-Za-z0-9_-]+\/$/.test(u)); }).slice(0, 3);
      if (posts.length) {
        var ig = el('section', 'section pm-ig'); ig.id = 'instagram';
        ig.appendChild(el('h2', null, 'From ' + name + ' on Instagram'));
        var posted = el('div', 'pm-ig-posts'), links = el('ul', 'pm-ig-links');
        posts.forEach(function (u, i) { var li = el('li'), a = el(demo ? 'span' : 'a', null, (posts.length > 1 ? 'Post ' + (i + 1) : 'Their post') + ' on Instagram'); if (!demo) { a.href = u; a.rel = 'noopener'; } li.appendChild(a); links.appendChild(li); });
        posted.appendChild(links);
        var load = el('button', 'btn', posts.length > 1 ? 'Show the posts here' : 'Show the post here'); load.type = 'button';
        var igNote = el('p', 'hint', 'Picked by ' + name + '. Showing ' + (posts.length > 1 ? 'them' : 'it') + ' here loads Instagram, which may set its own cookies.');
        load.addEventListener('click', function () {
          if (demo) { igNote.textContent = 'This is a sample, so there are no posts to show.'; return; }
          load.hidden = true; links.hidden = true;
          posts.forEach(function (u) {
            var bq = document.createElement('blockquote'); bq.className = 'instagram-media'; bq.setAttribute('data-instgrm-permalink', u); bq.setAttribute('data-instgrm-version', '14');
            var a = document.createElement('a'); a.href = u; a.rel = 'noopener'; a.textContent = 'View this post on Instagram'; bq.appendChild(a); posted.appendChild(bq);
          });
          if (window.instgrm && window.instgrm.Embeds) window.instgrm.Embeds.process();
          else { var sc = document.createElement('script'); sc.async = true; sc.src = 'https://www.instagram.com/embed.js'; document.body.appendChild(sc); }
          track({ event: 'pas_instagram', program_id: key.slice(2), listing_kind: key.charAt(0) === 'c' ? 'camp' : 'program' });
        });
        ig.appendChild(posted); ig.appendChild(load); ig.appendChild(igNote);
        pmBox.appendChild(ig);
      }
      // the rest of the photos
      if (photos.length > 1) {
        var g = el('section', 'section pm-gallery'); g.id = 'photos';
        g.appendChild(el('h2', null, 'Photos'));
        var grid = el('div', 'pm-grid');
        photos.slice(1).forEach(function (ph) { var fig = el('figure'), im = document.createElement('img'); im.alt = ph.alt || ''; im.decoding = 'async'; im.src = photoUrl(ph); fig.appendChild(im); grid.appendChild(fig); });
        g.appendChild(grid);
        g.appendChild(el('p', 'hint', 'Photos sent by ' + name + '.'));
        pmBox.appendChild(g);
      }
      // a question for the program
      if (d.ask) {
        var a = el('section', 'section pm-ask'); a.id = 'ask';
        a.appendChild(el('h2', null, 'Ask ' + name + ' a question'));
        a.appendChild(el('p', null, 'Not sure about pickup, a waitlist or what to bring? Your question goes straight to the people who run it, and they answer you by email.'));
        var open = el('button', 'btn', 'Ask a question'); open.type = 'button';
        var f = el('form', 'form pm-ask-form'); f.hidden = true; f.noValidate = true;
        var fld = function (id, label, tag, attrs) { var wrap = el('div', 'field'), l = el('label', null, label), i = document.createElement(tag); l.htmlFor = id; i.id = id; Object.keys(attrs).forEach(function (k) { i[k] = attrs[k]; }); wrap.appendChild(l); wrap.appendChild(i); f.appendChild(wrap); return i; };
        var qn = fld('pm-q-name', 'Your first name', 'input', { type: 'text', maxLength: 40, autocomplete: 'given-name' });
        var qe = fld('pm-q-email', 'Your email', 'input', { type: 'email', maxLength: 150, autocomplete: 'email' });
        var qt = fld('pm-q-text', 'Your question', 'textarea', { maxLength: 1000, rows: 4 });
        var hp = el('div', 'hp'); hp.setAttribute('aria-hidden', 'true'); hp.style.cssText = 'position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden';
        var hpIn = document.createElement('input'); hpIn.type = 'text'; hpIn.tabIndex = -1; hpIn.autocomplete = 'off'; hpIn.setAttribute('aria-label', 'Leave this blank'); hp.appendChild(hpIn); f.appendChild(hp);
        f.appendChild(el('p', 'hint', 'Your first name, email address and question are sent to the people who run ' + name + ', so they can answer you. We pass it along and don’t keep a copy. Please don’t include your child’s full name.'));
        var st = el('p', 'hint'); st.setAttribute('aria-live', 'polite'); f.appendChild(st);
        var send = el('button', 'btn primary', 'Send my question'); send.type = 'submit'; var sw = el('div'); sw.appendChild(send); f.appendChild(sw);
        open.addEventListener('click', function () {
          open.hidden = true; f.hidden = false; qn.focus();
          if (!demo && store('pas-in') === '1') window.fetch(api + '?action=me', { credentials: 'same-origin', headers: { 'X-PAS': '1' } }).then(function (r) { return r.json(); }).then(function (m) { if (m && m.ok && m.user) { if (!qn.value) qn.value = m.user.first || ''; if (!qe.value) qe.value = m.user.email || ''; } }).then(null, function () { /* they can type them */ });
        });
        f.addEventListener('submit', function (e) {
          e.preventDefault();
          if (demo) { st.textContent = 'This is a sample, so nothing was sent.'; return; }
          send.disabled = true; st.textContent = 'Sending…';
          window.fetch(api + '?action=ask', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-PAS': '1' }, body: JSON.stringify({ listing: key, name: qn.value, email: qe.value, text: qt.value, company: hpIn.value }) })
            .then(function (r) { return r.json(); }, function () { return { ok: false, message: 'Couldn’t reach the site. Check your connection and try again.' }; })
            .then(function (r) {
              send.disabled = false;
              if (!r || !r.ok) { st.textContent = (r && r.message) || 'Something went wrong on our side. Please try again.'; return; }
              track({ event: 'pas_ask', program_id: key.slice(2), listing_kind: key.charAt(0) === 'c' ? 'camp' : 'program' });
              var done = el('p', 'pm-sent', 'Sent. ' + name + ' will answer you at ' + qe.value + '.'); done.setAttribute('role', 'status');
              a.replaceChild(done, f);
            });
        });
        a.appendChild(open); a.appendChild(f);
        pmBox.appendChild(a);
      }
      pmBox.hidden = false;
    };
    var get = function () {
      window.fetch(api + '?action=extras&l=' + encodeURIComponent(key), { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { if (d && d.ok && d.premium) show(d, false); }).then(null, function () { /* offline: the listing reads the same without it */ });
    };
    if (query().premium === 'demo') {
      var block = function (fill, label) { return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520"><rect width="800" height="520" fill="' + fill + '"/><text x="400" y="275" text-anchor="middle" font-family="Arial, sans-serif" font-size="44" font-weight="700" fill="#0B2140">' + label + '</text></svg>'); };
      show({ offer: { t: 'Open house on November 12 at 6 pm. Come see the space and meet the staff.' }, logo: 1, logoSrc: block('#F3C613', 'Logo'),
        words: 'This is where the program describes itself: what an afternoon looks like, who the staff are, and what makes it theirs.\n\nIt is always marked as written by the program, and a person reads it before it shows.',
        photos: [{ src: block('#C3E1FF', 'Sample photo 1'), alt: 'A sample photo' }, { src: block('#DAEDFE', 'Sample photo 2'), alt: 'A sample photo' }, { src: block('#FFF4C2', 'Sample photo 3'), alt: 'A sample photo' }, { src: block('#D6F3D2', 'Sample photo 4'), alt: 'A sample photo' }], ask: true,
        social: { ig: '', fb: '' }, posts: ['', '', ''] }, true);
      return;
    }
    if (!api) return;
    if (mode === 'preview') { if (store('pas-in') === '1') get(); }
    else window.pasPremium = function (keys) { if (keys.indexOf(key) > -1) get(); };
  })();

  // ----- filter rows that scroll sideways: show that there is more, and give an arrow to press -----
  all(document, '.rail').forEach(function (rail) {
    var wrap = document.createElement('div'); wrap.className = 'rail-wrap';
    rail.parentNode.insertBefore(wrap, rail); wrap.appendChild(rail);
    var mk = function (cls, label, dir) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'rail-go ' + cls; b.hidden = true;
      b.setAttribute('aria-label', label);
      b.addEventListener('click', function () {
        var by = Math.max(120, Math.round(rail.clientWidth * 0.7)) * dir;
        var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (rail.scrollBy) rail.scrollBy({ left: by, behavior: calm ? 'auto' : 'smooth' }); else rail.scrollLeft += by;
      });
      wrap.appendChild(b);
      return b;
    };
    var name = rail.getAttribute('aria-label') || 'choices';
    var prev = mk('prev', 'Show earlier ' + name.toLowerCase() + ' choices', -1), fwd = mk('fwd', 'Show more ' + name.toLowerCase() + ' choices', 1);
    var sync = function () {
      var left = rail.scrollLeft > 4, right = rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 4;
      prev.hidden = !left; fwd.hidden = !right;
      wrap.className = 'rail-wrap' + (left ? ' more-left' : '') + (right ? ' more-right' : '');
    };
    rail.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    if (window.ResizeObserver) new window.ResizeObserver(sync).observe(rail);
    sync(); window.setTimeout(sync, 400);   // again once fonts have settled the widths
  });
  // "Find your school" on the home page: go to the search box and put the cursor in it.
  all(document, 'a[href="#find-school"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var box = document.getElementById('find-school'); if (!box) return;
      e.preventDefault(); window.scrollTo(0, 0); box.focus();
    });
  });

  // ----- suggest-a-program form -----
  var form = document.querySelector('#suggest-form');
  if (form) {
    // Show only the fields that fit what is being sent: a program, a camp, an update to a listing, or a school.
    var KINDS = ['program', 'camp', 'correction', 'school'];
    var kindInputs = all(form, 'input[name="kind"]');
    var kindKey = function () {
      for (var i = 0; i < kindInputs.length; i++) if (kindInputs[i].checked) return KINDS[i];
      return 'program';
    };
    var sync = function () {
      var key = kindKey();
      all(form, '[data-show]').forEach(function (box) {
        var on = box.getAttribute('data-show').split(' ').indexOf(key) > -1;
        box.hidden = !on;
        all(box, 'input, select, textarea').forEach(function (c) { c.disabled = !on; });
      });
      all(form, '[data-text-' + key + ']').forEach(function (t) {
        t.textContent = t.getAttribute('data-text-' + key);
      });
      form.querySelector('#f-details').required = key === 'correction';
      form.querySelector('#f-newschool').required = key === 'school';
      // A new program or camp needs a name and its own website: every listing is checked against it.
      var isNew = key === 'program' || key === 'camp';
      form.querySelector('#f-program').required = isNew;
      form.querySelector('#f-website').required = isNew;
    };
    kindInputs.forEach(function (i) { i.addEventListener('change', sync); });
    var asked = query();   // arriving from "ask for a school" or "request a feature"
    var wanted = KINDS.indexOf(asked.kind);
    if (wanted > -1 && kindInputs[wanted]) kindInputs[wanted].checked = true;
    sync();
    if (asked.newschool) form.querySelector('#f-newschool').value = asked.newschool.slice(0, 120);
    // Arriving from "Know a program here? Tell us" on a school that isn't covered yet (step P9b): that school, by name, is
    // the one chosen, so the note says which it is for.
    if (asked.kind === 'program' && asked.newschool) { var here = el('option', null, asked.newschool.slice(0, 80)), pickS = form.querySelector('#f-school'); pickS.insertBefore(here, pickS.firstChild); pickS.value = here.value; }
    // Arriving from "Suggest an update" on a listing: the listing is already named.
    if (asked.program) form.querySelector('#f-program').value = asked.program.slice(0, 150);
    // Arriving from "Is it a camp? Suggest it" in the summer planner: the name came on this device, not in the address.
    if (asked.kind === 'camp') { try { var carried = window.sessionStorage.getItem('pas-suggest-camp'); window.sessionStorage.removeItem('pas-suggest-camp'); if (carried && !form.querySelector('#f-program').value) form.querySelector('#f-program').value = String(carried).slice(0, 150); } catch (e) { /* the form just opens empty */ } }
    if (/^[pc]:[a-z0-9-]{1,80}$/.test(asked.fix || '')) {
      form.querySelector('#f-listing').value = asked.fix;
      var sch = form.querySelector('#f-school');
      if (sch) sch.value = 'No particular school';
      var det = form.querySelector('#f-details'); if (det) det.focus();
    }
    form.addEventListener('submit', function () {
      var key = kindKey();
      track({ event: 'pas_suggest_submit', suggest_kind: key, school: key === 'school' ? 'new school' : form.querySelector('#f-school').value });
    });
  }

  var ideaForm = document.querySelector('#idea-form');
  if (ideaForm) ideaForm.addEventListener('submit', function () { track({ event: 'pas_suggest_submit', suggest_kind: 'idea', school: '' }); });

  // ----- dates by email: the sign-up goes from this page straight to Klaviyo, with its public key -----
  // Only a first name, the email address and the chosen school or program are sent. Nothing from a roster goes with it.
  all(document, 'form[data-alerts]').forEach(function (form) {
    var sel = form.querySelector('select[name="school"]');
    var status = form.querySelector('[data-alerts-status]');
    var row = form.querySelector('.alerts-row');
    var btn = form.querySelector('button[type="submit"]');
    var place = form.getAttribute('data-place') || '';
    var saved = mySchool();
    if (sel && saved && all(sel, 'option').some(function (o) { return o.value === saved.id; })) sel.value = saved.id;
    function say(msg, kind) { status.textContent = msg; status.className = 'alerts-status' + (kind ? ' ' + kind : ''); }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = form.elements.email.value.trim();
      var first = form.elements.first_name.value.replace(/\s+/g, ' ').trim().slice(0, 60);
      if (form.elements.company && form.elements.company.value) return;   // only a script fills the hidden field
      if (!first) { say('Add your first name so we know what to call you.', 'bad'); form.elements.first_name.focus(); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { say('That email address doesn’t look right. Check it and try again.', 'bad'); form.elements.email.focus(); return; }
      var camp = form.elements.camp || null;         // a summer camp's page follows that one camp
      var follow = form.elements.program || camp || null;   // a program page follows that one program instead of a school
      var field = follow || form.elements.school, school = follow ? '' : field.value;
      var name = sel ? (sel.options[sel.selectedIndex].getAttribute('data-name') || '') : (field.getAttribute('data-name') || '');
      if (form.getAttribute('data-preview')) { say('This is the preview, so nothing was sent. Sign-ups work on the live site.'); return; }
      btn.disabled = true;
      say('Sending…');
      // Following a program leaves any school already on the address alone, and adds the program to its list.
      var props = follow ? { signup_place: place } : { school: school, signup_place: place };
      if (name && !follow) props.school_name = name;
      var klaviyo = function (path, body) {
        return fetch('https://a.klaviyo.com/client/' + path + '?company_id=' + encodeURIComponent(form.getAttribute('data-key')), {
          method: 'POST', headers: { 'content-type': 'application/vnd.api+json', revision: '2026-07-15' }, body: JSON.stringify(body)
        }).then(function (r) { if (r.status < 200 || r.status > 299) throw new Error('status ' + r.status); return r; });
      };
      fetch('https://a.klaviyo.com/client/subscriptions?company_id=' + encodeURIComponent(form.getAttribute('data-key')), {
        method: 'POST',
        headers: { 'content-type': 'application/vnd.api+json', revision: '2026-07-15' },
        body: JSON.stringify({ data: { type: 'subscription',
          attributes: { custom_source: 'phillyafterschool.org ' + place, profile: { data: { type: 'profile', attributes: { email: email, first_name: first, properties: props, subscriptions: { email: { marketing: { consent: 'SUBSCRIBED' } } } } } } },
          relationships: { list: { data: { type: 'list', id: form.getAttribute('data-list') } } } } })
      }).then(function (r) {
        if (r.status < 200 || r.status > 299) throw new Error('status ' + r.status);
        if (!follow) return r;
        return klaviyo('profiles', { data: { type: 'profile', attributes: { email: email }, meta: { patch_properties: { append: camp ? { camps: camp.value } : { programs: follow.value } } } } });
      }).then(function () {
        row.hidden = true;
        var hint = form.querySelector('.hint'); if (hint) hint.hidden = true;
        say(form.getAttribute('data-confirm')
          ? 'Almost there. Check your inbox for a confirmation email and tap the button in it.'
          : camp ? 'Done, ' + first + '. You’ll hear when ' + name + ' posts next summer or names a sign-up day. We read each camp’s site about once a month, so keep an eye on a camp that fills fast.'
          : follow ? 'Done, ' + first + '. You’ll hear when ' + name + ' posts a date. If it already has some posted, they reach you tomorrow morning.'
          : 'You’re on the list' + (name ? ' for ' + name : '') + ', ' + first + '. Dates already on the calendar reach you tomorrow morning. After that you hear the morning after a sign-up date is posted, the day before it, and ahead of each day off.', 'good');
        track({ event: 'pas_alert_signup', school: school, program_id: follow && !camp ? follow.value : '', camp_id: camp ? camp.value : '', place: place });
        if (follow) hit((camp ? 'c:' : 'p:') + follow.value, 'email');
      }).catch(function () {
        btn.disabled = false;
        say('That didn’t go through. Please try again in a minute.', 'bad');
      });
    });
  });

  // ----- a dot on "Parent Portal" when the site has news this device hasn't seen (its overview and the profile list it) -----
  (function () {
    var a = document.querySelector('.nav-cta[data-news]'), dot = a ? a.querySelector('.news-dot') : null;
    if (!dot || store('pas-in') !== '1') return;
    if ((store('pas-news') || '') < a.getAttribute('data-news')) dot.hidden = false;
  })();

  // ----- following and favorites -----
  // Following a program, a camp or a school: its dates come by email. Saving a listing: it is kept in the account as
  // a favorite, and nothing is emailed. Both belong to an account, so the server holds the list and this page asks it.
  // The emails themselves are sent from the email list (Klaviyo), which this browser tells directly with the public
  // key, exactly as the old sign-up form did: the address, and which listing. The server remembers what the list has
  // yet to be told, so a change made on a device that then lost its connection is finished the next time.
  var marksHost = document.querySelector('[data-follow]') || document.querySelector('[data-groups]');
  var MK = null;
  if (marksHost && window.fetch && window.Promise) MK = (function () {
    var API = marksHost.getAttribute('data-api') || '', KEY = marksHost.getAttribute('data-dates-key') || '', LIST = marksHost.getAttribute('data-dates-list') || '';
    var state = { user: null, follows: [], favs: [], lists: null, requests: [], loaded: false };
    var PROP = { p: 'programs', c: 'camps', s: 'schools', w: 'weeks' };
    if (marksHost.getAttribute('data-events-follow') === '1') PROP.e = 'events';   // events (step B3): "e:p:<program>", or "e:<type>@<neighborhood>"
    function api(action, body) {
      if (!API) return Promise.resolve({ ok: false, message: 'This is the preview, so nothing was saved. It works on the live site.' });
      var o = { credentials: 'same-origin', headers: { 'X-PAS': '1' } };
      if (body) { o.method = 'POST'; o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(body); }
      return window.fetch(API + '?action=' + action, o).then(function (r) {
        return r.json().then(function (d) { d.http = r.status; return d; }, function () { return { ok: false, http: r.status, message: 'Something went wrong on our side. Please try again.' }; });
      }, function () { return { ok: false, http: 0, message: 'Couldn’t reach the site. Check your connection and try again.' }; });
    }
    function klaviyo(path, body) {
      return window.fetch('https://a.klaviyo.com/client/' + path + '?company_id=' + encodeURIComponent(KEY), {
        method: 'POST', headers: { 'content-type': 'application/vnd.api+json', revision: '2026-07-15' }, body: JSON.stringify(body)
      }).then(function (r) { if (r.status < 200 || r.status > 299) throw new Error('status ' + r.status); return r; });
    }
    // One change, told to the email list: on (join the dates list, add the listing) or off (take the listing away).
    function tell(ch, oldEmail) {
      var u = state.user, prop = PROP[ch.k.charAt(0)], patch = {};
      if (!u || !KEY || !LIST || !prop) return Promise.reject(new Error('nothing to tell'));
      patch[prop] = ch.k.slice(2);
      if (!ch.on) return klaviyo('profiles', { data: { type: 'profile', attributes: { email: oldEmail || u.email }, meta: { patch_properties: { unappend: patch } } } });
      var who = { email: u.email, properties: { follows_from_account: true }, subscriptions: { email: { marketing: { consent: 'SUBSCRIBED' } } } };
      if (state.stop) who.properties.stop_code = state.stop;   // lets the emails carry a "stop emails about this" link
      if (u.first) who.first_name = u.first;
      return klaviyo('subscriptions', { data: { type: 'subscription',
        attributes: { custom_source: 'phillyafterschool.org follow', profile: { data: { type: 'profile', attributes: who } } },
        relationships: { list: { data: { type: 'list', id: LIST } } } } })
        .then(function () { return klaviyo('profiles', { data: { type: 'profile', attributes: { email: u.email }, meta: { patch_properties: { append: patch } } } }); });
    }
    var busy = null;
    function sync(list) {
      if (!list || !list.length || !KEY || !LIST) return Promise.resolve();
      if (busy) return busy.then(function () { return sync(list); });
      var done = [];
      busy = list.reduce(function (p, ch) { return p.then(function () { return tell(ch).then(function () { done.push({ k: ch.k, on: !!ch.on }); }, function () { /* tried again next time */ }); }); }, Promise.resolve())
        .then(function () { return done.length ? api('follow_synced', { keys: done }) : null; })
        .then(function () { busy = null; }, function () { busy = null; });
      return busy;
    }
    function take(d) {
      if (!d || !d.ok) return d;
      if ('user' in d) state.user = d.user || null;
      state.follows = (d.follows || []).map(function (x) { return x.k; });
      state.favs = (d.favs || []).map(function (x) { return x.k; });
      state.named = { follows: d.follows || [], favs: d.favs || [], muted: d.muted || [] };
      if (d.lists) state.lists = d.lists;
      if (d.requests) state.requests = d.requests;   // the household's own asks, while asks are on
      if (d.adds) state.adds = d.adds;   // the events on My kids' calendar, by id (step B3)
      state.newOff = d.newOff || [];   // the followed schools whose "New at your school" is stopped (step P9d)
      state.stop = d.stop || '';
      state.loaded = true;
      if (state.user) sync(d.sync);
      // someone who followed before the emails had stop links: put their stop code on the email list once
      if (state.user && state.stop && KEY && state.follows.length && !(d.sync || []).length && store('pas-kl-stop') !== state.stop) {
        var code = state.stop;
        klaviyo('profiles', { data: { type: 'profile', attributes: { email: state.user.email, properties: { stop_code: code } } } }).then(function () { store('pas-kl-stop', code); }, function () { /* next visit */ });
      }
      return d;
    }
    var first = null;
    return {
      state: state, api: api, sync: sync,
      load: function () { return api('marks').then(take); },
      once: function () { return first || (first = api('marks').then(take)); },   // one request for every part of the page that paints from it
      follow: function (k, on, kinds, auto) { var body = { key: k, on: !!on }; if (on && kinds && kinds.length) body.kinds = kinds; if (on && auto !== undefined) body.auto = !!auto; return api('follow', body).then(take); },
      autoOf: function (k) { return (state.named && state.named.follows || []).some(function (x) { return x.k === k && x.auto; }); },   // an events follow that puts them on the calendar by itself
      event: function (id, on, mine) { var body = { id: id }; if (mine) body.mine = true; return api(on ? 'event_add' : 'event_remove', body).then(function (d) { if (d.ok && d.adds) state.adds = d.adds; return d; }); },
      kindsOf: function (k) { var f = (state.named && state.named.follows || []).filter(function (x) { return x.k === k; })[0]; return f && f.kinds ? f.kinds : null; },
      fav: function (k, on) { return api('fav', { key: k, on: !!on }).then(take); },
      unmute: function (k) { return api('unmute', { key: k }).then(take); },
      // The account now uses a different email address. The server has marked every follow as untold, so loading
      // tells the email list about them under the new address; then each is taken off the old one.
      moved: function (oldEmail) {
        store('pas-kl-stop', '');
        return api('marks').then(take).then(function () {
          return state.follows.reduce(function (p, k) { return p.then(function () { return tell({ k: k, on: false }, oldEmail).then(null, function () { /* the old address can still unsubscribe itself */ }); }); }, Promise.resolve());
        });
      },
      clear: function () { return api('follow_clear', {}).then(function (d) { if (d && d.ok && d.sync) return sync(d.sync); }); }
    };
  })();
  window.pasMarks = MK;

  // ----- "Stop emails about ..." from an email: one follow turned off, with no sign-in. The link's code and listing
  // come after the #, and are taken out of the address as soon as they are read. -----
  var stopEl = document.querySelector('[data-stop-page]');
  if (stopEl && MK) (function run() {
    if (!run.heard) { run.heard = true; window.addEventListener('hashchange', function () { if (/[#&]c=/.test(location.hash)) run(); }); }   // a second link opened in the same tab
    var box = document.getElementById('stop-box');
    box.textContent = ''; box.appendChild(el('p', 'hint', 'One moment…'));
    var raw = (location.hash || '').replace(/^#/, '') || (location.search || '').replace(/^\?/, ''), got = {};
    raw.split('&').forEach(function (p) { var i = p.indexOf('='); if (i > 0) { try { got[p.slice(0, i)] = decodeURIComponent(p.slice(i + 1)); } catch (e) { /* not ours */ } } });
    try { history.replaceState(null, '', location.pathname); } catch (e) { /* the address stays as it was */ }
    var c = /^[a-f0-9]{32}$/.test(got.c || '') ? got.c : '', k = /^(p|c|s|w|n):[a-z0-9-]{1,80}$/.test(got.k || '') || /^e:([pc]:[a-z0-9-]{1,80}|[a-z-]{2,20}@[a-z0-9-]{2,80})$/.test(got.k || '') || got.k === 'm:listing' ? got.k : '';
    var account = (stopEl.getAttribute('data-root') || '') + 'account/' + (stopEl.getAttribute('data-index') || '') + '#following';
    var btn = function (cls, text, go) { var b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', function () { go(b); }); return b; };
    var paint = function (parts) { box.textContent = ''; parts.forEach(function (x) { if (x) box.appendChild(x); }); };
    var signIn = function () { var a = el('a', 'btn', 'Sign in to choose what you follow'); a.href = account; var w = el('div', 'actions'); w.appendChild(a); return w; };
    var still = function (left) {
      if (k === 'm:listing') return null;
      if (!left.length) return el('p', 'hint', 'You aren’t following anything else, so no more date emails will come.');
      return el('p', 'hint', 'You still follow ' + (left.length > 4 ? left.slice(0, 3).map(function (x) { return x.n; }).join(', ') + ' and ' + (left.length - 3) + ' more' : left.map(function (x) { return x.n; }).join(', ')) + '.');
    };
    var ask = function (action, key) { return MK.api('stop', { c: c, k: key, 'do': action }); };
    var failed = function (d) { paint([el('h2', null, 'That didn’t work'), el('p', null, d.message || 'Something went wrong. Please try again.'), signIn()]); };
    var isNew = k.charAt(0) === 'n';   // "New at <school>" (step P9d): one part of the school's emails, stopped by itself
    var isEv = k.charAt(0) === 'e';   // events from one program, or a kind near a neighborhood (step B3)
    var done = function (d, name, was) {
      var acts = el('div', 'actions');
      acts.appendChild(btn('btn', 'Undo', function (b) { b.disabled = true; MK.api('stop', { c: c, k: k, 'do': 'undo', follow: was, events: !!d.events }).then(function (r) { if (!r.ok) return failed(r); paint([el('h2', null, isNew ? 'Undone. “' + name + '” will keep coming.' : 'Undone. Emails about ' + name + ' will keep coming.'), still(r.left.filter(function (x) { return x.k !== k; }))]); }); }));
      paint([el('h2', null, k.charAt(0) === 'w' || isNew ? 'Done. “' + name + '” is off.' : 'Done. No more emails about ' + name + '.'), el('p', null, isNew ? 'The rest of what you get about the school still comes. You can turn this back on in your account, under “Emails and notifications”.' : k.charAt(0) === 'w' ? 'The Sunday email is off. You can turn it back on in your profile.' : k.charAt(0) === 's' ? 'You won’t get this school’s dates or its days off.' : k === 'm:listing' ? 'The monthly numbers and the notes about new reviews and followers have stopped. Emails about your claim and about things you send in still come. You can turn these back on on the managers page.' : isEv ? 'Events already on My kids’ calendar stay there. Anything else you follow stays as it is.' : 'That includes its dates that would have reached you through a school you follow.'), still(d.left), acts]);
      MK.load();   // if this browser is signed in, the email list is told straight away
    };
    if (!c || !k) { paint([el('h2', null, 'This link is missing something'), el('p', null, 'It may have been cut off on its way from the email. You can stop following from your profile instead.'), signIn()]); return; }
    ask('look', k).then(function (d) {
      if (!d.ok) return failed(d);
      var name = isEv && !/^STEM/.test(d.name) ? d.name.charAt(0).toLowerCase() + d.name.slice(1) : d.name;
      if (d.muted && !d.on) { paint([el('h2', null, isNew ? '“' + name + '” is already off' : 'Emails about ' + name + ' are already stopped'), still(d.left), signIn()]); return; }
      var acts = el('div', 'actions');
      acts.appendChild(btn('btn primary', 'Stop these emails', function (b) { b.disabled = true; ask('stop', k).then(function (r) { if (!r.ok) return failed(r); done(r, name, d.on); }); }));
      var keep = el('a', 'btn', 'Keep them'); keep.href = stopEl.getAttribute('data-root') || './'; acts.appendChild(keep);
      var parts = [el('h2', null, k.charAt(0) === 'w' || isNew ? 'Stop “' + name + '”?' : 'Stop emails about ' + name + '?'), el('p', null, isNew ? 'What’s new at the school, once a month, will stop. Its dates and anything else you follow stay as they are.' : k.charAt(0) === 'w' ? 'The Sunday email about the week ahead will stop. Anything else you follow stays as it is.' : k === 'm:listing' ? 'These are the monthly numbers and the notes about new reviews and new followers. Your listing and your claim stay as they are.' : isEv ? 'No more emails or notifications when one is posted or coming up. Anything else you follow stays as it is.' : 'You’ll stop getting its sign-up dates and reminders. Anything else you follow stays as it is.'), acts];
      if (d.left.length > 1) {
        var armed = false;
        parts.push(btn('clear', 'Stop every date email instead', function (b) {
          if (!armed) { armed = true; b.textContent = 'Stop all ' + d.left.length + ' of them? Tap again'; window.setTimeout(function () { armed = false; b.textContent = 'Stop every date email instead'; }, 5000); return; }
          b.disabled = true;
          ask('stop', '*').then(function (r) { if (!r.ok) return failed(r); paint([el('h2', null, 'Done. No more date emails.'), el('p', null, 'You’re not following anything now. Your account and your plans are untouched, and you can follow again from any listing.')]); MK.load(); });
        }));
      }
      paint(parts);
    });
  })();

  // The sign-in form lives in the accounts script, which listing pages don't carry until someone needs it.
  var accountsFrom = function (src, then) {
    if (window.pasAccount) { then(window.pasAccount); return; }
    if (!src) { then(null); return; }
    var t = document.createElement('script'); t.src = src;
    t.onload = function () { then(window.pasAccount || null); };
    t.onerror = function () { then(null); };
    document.body.appendChild(t);
  };
  // One thing done and a place to sign in first, when nobody is: opens the form in "spot", for "next", and calls
  // done() once the marks are loaded again.
  var signInAt = function (spot, src, next, lede, bad, done) {
    spot.hidden = false; spot.textContent = 'Loading…';
    accountsFrom(src, function (A) {
      if (!A) { spot.hidden = true; bad('The sign-in couldn’t load. Check your connection and try again.'); return; }
      spot.textContent = '';
      A.signIn(spot, next, function () { spot.hidden = true; spot.textContent = ''; document.documentElement.classList.add('signed'); MK.load().then(done); }, lede);
      var first = spot.querySelector('input'); if (first) first.focus();
    });
  };
  var signedOutNow = function (d) { if (d.http !== 401) return false; MK.state.user = null; try { window.localStorage.removeItem('pas-in'); } catch (e) { /* storage blocked */ } document.documentElement.classList.remove('signed'); return true; };

  (function () {
    var boxes = all(document, '[data-follow]');
    if (!boxes.length || !MK) return;
    var signedHint = function () { return store('pas-in') === '1'; };
    var accounts = function (then) { accountsFrom(boxes[0].getAttribute('data-accounts'), then); };
    var painters = [];
    var paintAll = function () { painters.forEach(function (p) { p(); }); };
    boxes.forEach(function (box) {
      var fixed = box.getAttribute('data-follow'), pick = box.querySelector('[data-follow-pick]'), place = box.getAttribute('data-place') || '';
      var fb = box.querySelector('[data-follow-btn]'), vb = box.querySelector('[data-fav-btn]');
      var status = box.querySelector('[data-follow-status]'), signin = box.querySelector('[data-follow-signin]'), more = box.querySelector('[data-follow-more]');
      var followLabel = fb.textContent, favLabel = vb ? vb.textContent : '';
      // A listing with more than one part (after school, day camps, a summer camp…) asks which parts to follow. The
      // summer camp is a listing of its own, so "summer" follows (or stops following) that one alongside.
      var KINDS = (box.getAttribute('data-follow-kinds') || '').split('|').filter(Boolean).map(function (x) { var i = x.indexOf(':'); return { id: x.slice(0, i), label: x.slice(i + 1) }; });
      var campKey = box.getAttribute('data-camp') || '';
      var evTick = box.querySelector('[data-follow-ev]'), evAutoRow = box.querySelector('[data-follow-auto-row]'), evAuto = box.querySelector('[data-follow-auto]');
      var evKeys = evTick ? box.querySelector('[data-follow-events]').getAttribute('data-follow-events').split(' ') : [];
      var kindWords = function (ids) { return ids.map(function (id) { var k = KINDS.filter(function (x) { return x.id === id; })[0]; return k ? k.label.toLowerCase() : id; }); };
      var key = function () { return pick ? 's:' + pick.value : fixed; };
      var name = function () { return pick ? (pick.options[pick.selectedIndex].getAttribute('data-name') || '') : (box.getAttribute('data-name') || ''); };
      var say = function (msg, kind) { status.textContent = msg || ''; status.className = 'follow-status' + (kind ? ' ' + kind : ''); };
      var saved = mySchool();
      if (pick && saved && all(pick, 'option').some(function (o) { return o.value === saved.id; })) pick.value = saved.id;
      var paint = function () {
        var on = MK.state.follows.indexOf(key()) > -1;
        var narrowed = on && KINDS.length ? MK.kindsOf(key()) : null;
        fb.textContent = on ? (narrowed ? 'Following: ' + kindWords(narrowed).join(', ') : 'Following') : followLabel;
        fb.className = 'btn ' + (on ? 'following' : 'primary');
        fb.setAttribute('aria-pressed', String(on));
        fb.title = on ? 'Tap to stop following' : '';
        if (vb) { var f = MK.state.favs.indexOf(key()) > -1; vb.textContent = f ? 'Saved to favorites' : favLabel; vb.className = 'btn' + (f ? ' saved' : ''); vb.setAttribute('aria-pressed', String(f)); }
        box.classList.toggle('is-following', on);
        if (evTick) {
          var evOn = evKeys.some(function (x) { return MK.state.follows.indexOf(x) > -1; });
          evTick.checked = evOn; evAutoRow.hidden = !evOn; evAuto.checked = evOn && evKeys.some(MK.autoOf);
        }
      };
      painters.push(paint);
      // "Events" (step B3): a follow of its own beside the listing's, so nobody who follows the listing gets its events
      // without ticking it. A program with a summer camp's listing follows both listings' events. Under it, once it is
      // on, whether each one goes on My kids' calendar by itself.
      var evFollow = function (on, auto) {
        evTick.disabled = evAuto.disabled = true;
        var last = null;
        return evKeys.reduce(function (p, x) { return p.then(function (d) { return d && !d.ok ? d : MK.follow(x, on, null, auto).then(function (r) { last = r; return r; }); }); }, Promise.resolve(null)).then(function () {
          evTick.disabled = evAuto.disabled = false;
          return last;
        });
      };
      var evDone = function (on, auto) {
        paintAll();
        if (!on) { say('Stopped. No more emails about its events.'); return; }
        if (auto !== undefined) { say(auto ? 'Its events go on My kids’ calendar by themselves now.' : 'Off. What’s already on My kids’ calendar stays there.', auto ? 'good' : ''); if (auto) track({ event: 'pas_event_add', method: 'auto' }); return; }
        say('You’ll hear the morning after ' + name() + ' posts an event, and again a few days before it.', 'good');
        track({ event: 'pas_event_follow', follow_kind: 'program', program_type: box.querySelector('[data-follow-events]').getAttribute('data-ev-type') || '' });
        basics();
      };
      var evAct = function (on, auto) {
        if (box.getAttribute('data-preview')) { say('This is the preview, so nothing was saved. Following works on the live site.'); paint(); return; }
        if (!MK.state.user) {
          paint(); say('');
          signInAt(signin, boxes[0].getAttribute('data-accounts'), 'f:' + evKeys[0], 'Sign in, and you get its events. If you’re new, this makes your free account. No password: we email you a 6-digit code, and you type it here.', function (m) { say(m, 'bad'); }, function () { evFollow(true).then(function (d) { if (d && !d.ok) { say(d.message, 'bad'); paintAll(); return; } evDone(true); }); });
          return;
        }
        evFollow(on, auto).then(function (d) {
          if (!d.ok) { if (signedOutNow(d)) { evAct(on, auto); return; } paint(); say(d.message, 'bad'); return; }
          evDone(on, auto);
        });
      };
      if (evTick) {
        evTick.addEventListener('change', function () { evAct(evTick.checked); });
        evAuto.addEventListener('change', function () { evAct(true, evAuto.checked); });
      }
      if (pick) pick.addEventListener('change', function () { say(''); paint(); });
      var followed = function (kinds) {
        var k = key(), kind = k.charAt(0), parts = kinds ? kindWords(kinds) : [];
        var which = parts.length ? ' for ' + (parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0]) : '';
        say(kind === 's' ? 'You’re following ' + name() + '. Sign-up dates come the morning after they’re posted, and days off in a Sunday round-up.'
          : kind === 'c' ? 'You’re following ' + name() + '. You’ll hear when it posts next summer or names a sign-up day.'
          : 'You’re following ' + name() + which + '. You’ll hear the morning after it posts a date, and again the day before.', 'good');
        track({ event: 'pas_alert_signup', school: kind === 's' ? k.slice(2) : '', program_id: kind === 'p' ? k.slice(2) : '', camp_id: kind === 'c' ? k.slice(2) : '', place: place });
        if (kind !== 's') hit(k, 'email');
        basics();
      };
      // A new account has no name yet. Ask once, here, with the two things that make the site start in the right place.
      var basics = function () {
        var u = MK.state.user, L = MK.state.lists;
        if (!u || u.ready || !more || !L) return;
        more.textContent = ''; more.hidden = false;
        var f = document.createElement('form'); f.className = 'follow-basics';
        var h = document.createElement('p'); h.className = 'follow-basics-h'; h.textContent = 'One more step: tell us who you are, so the site starts in the right place.'; f.appendChild(h);
        var field = function (id, label, node) { var w = document.createElement('div'); w.className = 'field'; var l = document.createElement('label'); l.htmlFor = id; l.textContent = label; node.id = id; w.appendChild(l); w.appendChild(node); f.appendChild(w); return node; };
        var input = function (auto, max) { var i = document.createElement('input'); i.type = 'text'; i.required = true; i.maxLength = max; i.autocomplete = auto; return i; };
        var select = function (none, items, value) { var sl = document.createElement('select'); var o0 = document.createElement('option'); o0.value = ''; o0.textContent = none; sl.appendChild(o0); Object.keys(items).forEach(function (id) { var o = document.createElement('option'); o.value = id; o.textContent = items[id]; sl.appendChild(o); }); sl.value = value || ''; return sl; };
        var first = field('fb-first-' + place, 'Your first name', input('given-name', 30)), last = field('fb-last-' + place, 'Your last name', input('family-name', 40));
        first.value = u.first || ''; last.value = u.last || '';
        var dev = mySchool(), fixedSchool = !pick && fixed.charAt(0) === 's' ? fixed.slice(2) : '';
        var school = field('fb-school-' + place, 'Your school (optional)', select('Not listed, or rather not say', L.schools || {}, u.school || fixedSchool || (pick && pick.value !== 'all' ? pick.value : '') || (dev ? dev.id : '')));
        var hood = field('fb-hood-' + place, 'Your neighborhood (optional)', select('Rather not say', L.hoods || {}, u.hood || ''));
        var tel = document.createElement('input'); tel.type = 'tel'; tel.autocomplete = 'tel-national'; tel.inputMode = 'tel'; tel.maxLength = 20; tel.placeholder = '215-555-0123';
        field('fb-phone-' + place, 'Mobile number for texts (optional)', tel).parentNode.className = 'field wide';
        var yes = document.createElement('label'); yes.className = 'follow-check'; var yb = document.createElement('input'); yb.type = 'checkbox'; yb.id = 'fb-texts-' + place;
        var yt = document.createElement('span'); yt.textContent = 'Yes, text me when something I follow posts a sign-up date. Texts haven’t started yet; when they do, expect a few a month at most. Message and data rates may apply. Reply STOP to end them at any time.';
        yes.appendChild(yb); yes.appendChild(yt); f.appendChild(yes);
        var b = document.createElement('button'); b.type = 'submit'; b.className = 'btn primary'; b.textContent = 'Save'; f.appendChild(b);
        var note = document.createElement('p'); note.className = 'hint'; note.textContent = 'Your name shows to someone you share a week with. Your school and neighborhood only set where lists start, and which news reaches you.'; f.appendChild(note);
        f.addEventListener('submit', function (e) {
          e.preventDefault(); b.disabled = true;
          MK.api('basics', { first: first.value, last: last.value, school: school.value, hood: hood.value, phone: tel.value, texts: yb.checked }).then(function (r) {
            b.disabled = false;
            if (!r.ok) { note.textContent = r.message; note.className = 'hint bad'; return; }
            MK.state.user = r.user; more.hidden = true; more.textContent = '';
            // the school kept in the profile becomes this device's school too, as it does on the account page
            if (r.user.school && L.schools && L.schools[r.user.school]) { try { window.localStorage.setItem('pas-prof-school', '1'); var cur = mySchool(); if (!cur || cur.id !== r.user.school) window.localStorage.setItem('pas-my-school', JSON.stringify({ id: r.user.school, name: L.schools[r.user.school] })); } catch (e) { /* storage blocked */ } }
            say('Thanks, ' + r.first + '. ' + status.textContent, 'good');
            accounts(function (A) { if (A && A.added) A.added(r.user); });   // the account joins the site's own email list, as any new account does
          });
        });
        more.appendChild(f);
      };
      var picking = null;   // the parts picker, while it is open
      var askKinds = function () {
        if (!more) return;
        more.textContent = ''; more.hidden = false;
        var f = document.createElement('form'); f.className = 'follow-kinds';
        var h = document.createElement('p'); h.className = 'follow-basics-h'; h.textContent = 'Which parts of ' + name() + ' do you want to hear about?'; f.appendChild(h);
        var was = MK.kindsOf(key());
        var boxes = KINDS.map(function (kd) {
          var l = document.createElement('label'); l.className = 'follow-check';
          var c = document.createElement('input'); c.type = 'checkbox'; c.value = kd.id; c.checked = !was || was.indexOf(kd.id) > -1;
          var t = document.createElement('span'); t.textContent = kd.label;
          l.appendChild(c); l.appendChild(t); f.appendChild(l); return c;
        });
        var acts = document.createElement('div'); acts.className = 'actions';
        var go = document.createElement('button'); go.type = 'submit'; go.className = 'btn primary'; go.textContent = 'Follow'; acts.appendChild(go);
        var no = document.createElement('button'); no.type = 'button'; no.className = 'btn'; no.textContent = 'Cancel'; no.addEventListener('click', function () { more.hidden = true; more.textContent = ''; picking = null; }); acts.appendChild(no);
        f.appendChild(acts);
        var note = document.createElement('p'); note.className = 'hint'; note.textContent = 'Tick everything to hear about all of it.'; f.appendChild(note);
        f.addEventListener('submit', function (e) {
          e.preventDefault();
          var chosen = boxes.filter(function (c) { return c.checked; }).map(function (c) { return c.value; });
          if (!chosen.length) { note.textContent = 'Tick at least one.'; note.className = 'hint bad'; return; }
          go.disabled = true;
          doFollow(chosen.length === KINDS.length ? null : chosen, function () { go.disabled = false; more.hidden = true; more.textContent = ''; picking = null; });
        });
        more.appendChild(f); picking = f;
        var first = f.querySelector('input'); if (first) first.focus();
      };
      // following with the parts chosen; "summer" follows the summer camp's own listing too, and leaving it out stops that
      var doFollow = function (kinds, then) {
        var k = key();
        fb.disabled = true;
        MK.follow(k, true, kinds).then(function (d) {
          fb.disabled = false;
          if (!d.ok) { if (then) then(); if (d.http === 401) { MK.state.user = null; try { window.localStorage.removeItem('pas-in'); } catch (e) { /* storage blocked */ } open('follow'); return; } say(d.message, 'bad'); return; }
          var wantCamp = !!campKey && (!kinds || kinds.indexOf('summer') > -1), hasCamp = !!campKey && MK.state.follows.indexOf(campKey) > -1;
          var next = wantCamp !== hasCamp ? MK.follow(campKey, wantCamp) : Promise.resolve(d);
          next.then(function () { paintAll(); if (then) then(); followed(kinds); });
        });
      };
      var act = function (what) {
        if (box.getAttribute('data-preview')) { say('This is the preview, so nothing was saved. Following works on the live site.'); return; }
        var k = key();
        if (!MK.state.user) { open(what); return; }
        var list = what === 'fav' ? MK.state.favs : MK.state.follows, on = list.indexOf(k) < 0, b = what === 'fav' ? vb : fb;
        if (what === 'follow' && on && KINDS.length) { if (picking) { more.hidden = true; more.textContent = ''; picking = null; } else askKinds(); return; }
        if (what === 'follow' && picking) { more.hidden = true; more.textContent = ''; picking = null; }
        b.disabled = true;
        MK[what](k, on).then(function (d) {
          b.disabled = false;
          if (!d.ok) { if (d.http === 401) { MK.state.user = null; try { window.localStorage.removeItem('pas-in'); } catch (e) { /* storage blocked */ } open(what); return; } say(d.message, 'bad'); return; }
          // stopping a program stops its summer camp's listing too, when it was followed along with it
          if (what === 'follow' && !on && campKey && MK.state.follows.indexOf(campKey) > -1) { MK.follow(campKey, false).then(paintAll); }
          // and its events, when they were followed too (the "Events" tick)
          if (what === 'follow' && !on && evKeys.some(function (x) { return MK.state.follows.indexOf(x) > -1; })) evFollow(false).then(paintAll);
          paintAll();
          if (what === 'fav') { say(on ? name() + ' is in your favorites. Find it on your profile.' : 'Taken out of your favorites.', on ? 'good' : ''); track({ event: 'pas_favorite', action: on ? 'save' : 'remove', listing: k, place: place }); }
          else if (on) followed();
          else say('Stopped. No more emails about ' + name() + '.');
        });
      };
      var open = function (what) {
        say(''); signin.hidden = false; signin.textContent = 'Loading…';
        accounts(function (A) {
          if (!A) { signin.hidden = true; say('The sign-in couldn’t load. Check your connection and try again.', 'bad'); return; }
          signin.textContent = '';
          A.signIn(signin, (what === 'fav' ? 'v:' : 'f:') + key(), function () {
            signin.hidden = true; signin.textContent = '';
            MK.load().then(function () {   // signing in from this button already did what was asked
              paintAll();
              var k = key(), did = (what === 'fav' ? MK.state.favs : MK.state.follows).indexOf(k) > -1;
              if (!did) { act(what); return; }
              if (what === 'follow' && KINDS.length && MK.state.user && MK.state.user.ready) { followed(null); askKinds(); return; }   // following everything so far; the parts can be narrowed here (a new account is asked its name first instead)
              if (what === 'fav') { say(name() + ' is in your favorites. Find it on your profile.', 'good'); track({ event: 'pas_favorite', action: 'save', listing: k, place: place }); basics(); }
              else followed();
            });
          }, what === 'fav' ? 'Favorites are kept in a free account. No password: we email you a 6-digit code, and you type it here.' : 'Sign in, and you’re following. If you’re new, this makes your free account. No password: we email you a 6-digit code, and you type it here.');
          var first = signin.querySelector('input'); if (first) first.focus();
        });
      };
      fb.addEventListener('click', function () { act('follow'); });
      if (vb) vb.addEventListener('click', function () { act('fav'); });
      paint();
    });
    if (signedHint()) MK.once().then(paintAll);
  })();

  // ----- "Get events like these" on the bulletin (step B3): a kind of event, or every kind, near one neighborhood. It is
  // a follow like any other ("e:<type>@<neighborhood>"). It starts from the neighborhood saved on this device, or the
  // one closest to the saved school. The calendar address under it follows what is picked. -----
  (function () {
    var box = document.querySelector('[data-ev-like]');
    if (!box) return;
    var type = box.querySelector('[data-ev-like-type]'), hood = box.querySelector('[data-ev-like-hood]'), auto = box.querySelector('[data-follow-auto]'), go = box.querySelector('[data-ev-like-btn]');
    var status = box.querySelector('[data-follow-status]'), signin = box.querySelector('[data-follow-signin]'), label = go.textContent, phone = box.querySelector('[data-ev-phone]');
    var say = function (msg, kind) { status.textContent = msg || ''; status.className = 'follow-status' + (kind ? ' ' + kind : ''); };
    var asked = type.options.length ? /[?&]type=([a-z-]+)/.exec(location.search) : null;
    if (asked && all(type, 'option').some(function (o) { return o.value === asked[1]; })) type.value = asked[1];
    (function () {
      var near = /^hood:([a-z0-9-]+)$/.exec(store('pas-my-near') || ''), q = /[?&]near=([a-z0-9-]+)/.exec(location.search), want = q ? q[1] : near ? near[1] : '';
      var has = function (v) { return all(hood, 'option').some(function (o) { return o.value === v; }); };
      if (want && has(want)) { hood.value = want; return; }
      var bar = document.querySelector('[data-near][data-schools]'), mine = mySchool(), at = null;
      try { at = bar && mine ? JSON.parse(bar.getAttribute('data-schools'))[mine.id] : null; } catch (e) { at = null; }
      if (!at) return;
      var best = null;
      all(hood, 'option').forEach(function (o) {
        var ll = (o.getAttribute('data-ll') || '').split(',').map(Number); if (ll.length !== 2) return;
        var d = Math.pow(ll[0] - at[0], 2) + Math.pow((ll[1] - at[1]) * 0.767, 2);   // near enough to pick the closest one
        if (!best || d < best.d) best = { d: d, v: o.value };
      });
      if (best) hood.value = best.v;
    })();
    var key = function () { return hood.value ? 'e:' + type.value + '@' + hood.value : ''; };
    var words = function () { var t = type.options[type.selectedIndex].textContent; return (type.value === 'all' ? 'every event' : type.value === 'stem' ? 'STEM events' : t.toLowerCase() + ' events') + ' near ' + hood.options[hood.selectedIndex].textContent; };
    var phoneTo = function () {
      if (!phone) return;
      var q = [type.value === 'all' ? '' : 't=' + type.value, hood.value ? 'near=' + hood.value : ''].filter(Boolean).join('&'), a = phone.getAttribute('data-ev-phone') + (q ? '?' + q : '');
      phone.querySelector('[data-ev-webcal]').href = 'webcal://' + a;
      phone.querySelector('[data-ev-gcal]').href = 'https://calendar.google.com/calendar/r?cid=' + encodeURIComponent('webcal://' + a);
      phone.querySelector('[data-ev-address]').value = 'https://' + a;
    };
    var paint = function () {
      var on = !!MK && !!key() && MK.state.follows.indexOf(key()) > -1;
      go.textContent = on ? 'Following' : label; go.className = 'btn ' + (on ? 'following' : 'primary'); go.setAttribute('aria-pressed', String(on)); go.title = on ? 'Tap to stop' : '';
      if (on) auto.checked = MK.autoOf(key());
    };
    var picked = function () { say(''); phoneTo(); paint(); };
    type.addEventListener('change', picked); hood.addEventListener('change', picked);
    phoneTo();
    if (!MK) return;
    var src = box.getAttribute('data-accounts');
    var finish = function (d, on, what) {
      go.disabled = auto.disabled = false;
      if (!d.ok) { if (signedOutNow(d)) { act(on); return; } say(d.message, 'bad'); paint(); return; }
      paint();
      if (!on) { say('Stopped. No more emails about ' + words() + '.'); return; }
      if (what === 'auto') { say(auto.checked ? 'They go on My kids’ calendar by themselves now.' : 'Off. What’s already on My kids’ calendar stays there.', auto.checked ? 'good' : ''); if (auto.checked) track({ event: 'pas_event_add', method: 'auto' }); return; }
      say('You’ll hear about ' + words() + ' the morning after one is posted, and again a few days before it.' + (auto.checked ? ' They go on My kids’ calendar too.' : ''), 'good');
      track({ event: 'pas_event_follow', follow_kind: 'near', program_type: type.value });
      if (auto.checked) track({ event: 'pas_event_add', method: 'auto' });
    };
    var act = function (on, what) {
      if (box.getAttribute('data-preview')) { say('This is the preview, so nothing was saved. It works on the live site.'); return; }
      if (!key()) { say('Pick a neighborhood first.', 'bad'); hood.focus(); return; }
      if (!MK.state.user) {
        signInAt(signin, src, 'f:' + key(), 'Sign in, and you get these. If you’re new, this makes your free account. No password: we email you a 6-digit code, and you type it here.', function (m) { say(m, 'bad'); }, function () { MK.follow(key(), true, null, auto.checked).then(function (d) { finish(d, true); }); });
        return;
      }
      go.disabled = auto.disabled = true;
      MK.follow(key(), on, null, on ? auto.checked : undefined).then(function (d) { finish(d, on, what); });
    };
    go.addEventListener('click', function () { act(!(key() && MK.state.follows.indexOf(key()) > -1)); });
    auto.addEventListener('change', function () { if (key() && MK.state.follows.indexOf(key()) > -1) act(true, 'auto'); });
    if (store('pas-in') === '1') MK.once().then(paint);
  })();

  // ----- "Add to my calendar" on an event's page (step B3): signed in, it goes on My kids' calendar, for both
  // co-parents, and the same button takes it off. Signed out it is the file, as before, with a way to sign in. -----
  (function () {
    var b = document.querySelector('[data-ev-add]');
    if (!b || !MK) return;
    var id = b.getAttribute('data-ev-add'), label = b.textContent, status = document.querySelector('[data-ev-said]'), spot = document.querySelector('[data-ev-signin]'), login = document.querySelector('[data-ev-login]');
    var has = function () { return (MK.state.adds || []).indexOf(id) > -1; };
    var say = function (text, kind, link) {
      status.textContent = text; status.className = 'follow-status when-in' + (kind ? ' ' + kind : '');
      if (link) { var a = el('a', null, 'See the calendar'); a.href = status.getAttribute('data-calendar'); status.appendChild(document.createTextNode(' ')); status.appendChild(a); }
    };
    var paint = function () { var on = has(); b.textContent = on ? 'On My kids’ calendar' : label; b.className = 'btn when-in ' + (on ? 'ev-on' : 'primary'); b.setAttribute('aria-pressed', String(on)); b.title = on ? 'Tap to take it off' : ''; };
    var signIn = function () {
      signInAt(spot, spot.getAttribute('data-accounts'), 'account', 'Sign in, and it goes on My kids’ calendar. If you’re new, this makes your free account. No password: we email you a 6-digit code, and you type it here.', function (m) { spot.hidden = false; spot.textContent = m; }, function () { set(true); });
    };
    var set = function (on) {
      b.disabled = true;
      MK.event(id, on).then(function (d) {
        b.disabled = false;
        if (!d.ok) { if (signedOutNow(d)) { signIn(); return; } say(d.message, 'bad'); return; }
        paint();
        if (on) { say('It’s on My kids’ calendar. We’ll tell you if it moves or is cancelled.', 'good', true); track({ event: 'pas_event_add', method: 'calendar' }); }
        else say('Taken off My kids’ calendar.');
      });
    };
    b.addEventListener('click', function () { set(!has()); });
    if (login) login.addEventListener('click', signIn);
    if (store('pas-in') === '1') MK.once().then(function () { paint(); if (has()) say('It’s on My kids’ calendar.', 'good', true); });
  })();
  // "Subscribe on my phone": analytics hears that a calendar app was opened with the address, never which one.
  all(document, '[data-ev-webcal],[data-ev-gcal]').forEach(function (a) { a.addEventListener('click', function () { track({ event: 'pas_event_add', method: 'phone' }); }); });
  all(document, '[data-ev-address]').forEach(function (i) { i.addEventListener('focus', function () { i.select(); }); });

  // What the two kinds of ask share: for pickup, and about space (below it).
  var askTools = (function () {
    var host = document.querySelector('[data-ask][data-accounts],[data-spot][data-accounts]') || document.querySelector('[data-accounts]');
    return {
      OTHERS: 'You and {n} other families have asked.',
      shortDay: function (iso) { var d = new Date(iso + 'T12:00:00Z'); return isNaN(d) ? iso : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }); },
      accounts: function (then) {   // the sign-in form lives in the accounts script, fetched only when it's needed
        if (window.pasAccount) { then(window.pasAccount); return; }
        var src = host ? host.getAttribute('data-accounts') : '';
        if (!src) { then(null); return; }
        var t = document.createElement('script'); t.src = src;
        t.onload = function () { then(window.pasAccount || null); };
        t.onerror = function () { then(null); };
        document.body.appendChild(t);
      },
      accountPage: function () { var b = document.querySelector('a.brand'); return (b ? b.getAttribute('href').replace(/index\.html$/, '') : '') + 'account/'; }
    };
  })();

  // ----- asking a program for pickup from your school (Phase 14, Part 1; docs/requests.md) -----
  // A program that doesn't pick up from the family's school gets a button: "Ask for pickup from Nebinger", for the
  // school saved on this device (on a school's own page, that school; on the All programs page, under each program
  // listed as near the saved school). One tap asks: a program that picks up from a school picks up every day, so there
  // are no days to choose. The ask belongs to the account: the server keeps it (a program and a school, nothing typed),
  // the program sees how many families asked and never who, and the family is emailed when the program answers. Signed
  // out, the tap opens the sign-in form in place, and the ask is made as the sign-in finishes ("r:pickup:<listing>:<school>").
  // Analytics hears the kind of ask, the step and the kind of program: never the school or the listing.
  (function () {
    var slots = all(document, '[data-ask]');
    if (!slots.length || !MK) return;
    var DAYS = [['mon', 'Mon', 'Mondays'], ['tue', 'Tue', 'Tuesdays'], ['wed', 'Wed', 'Wednesdays'], ['thu', 'Thu', 'Thursdays'], ['fri', 'Fri', 'Fridays']];
    var OTHERS = askTools.OTHERS, shortDay = askTools.shortDay, accounts = askTools.accounts;
    var dayWords = function (ids) { var w = DAYS.filter(function (d) { return ids.indexOf(d[0]) > -1; }).map(function (d) { return d[2]; }); return w.length < 2 ? w.join('') : w.slice(0, -1).join(', ') + ' and ' + w[w.length - 1]; };
    var covered = null;   // the schools with a page, for the picker, fetched once
    var loadSchools = function (src, then) {
      if (covered) { then(covered); return; }
      if (!src || !window.fetch) { then(null); return; }
      window.fetch(src).then(function (r) { return r.json(); }).then(function (d) { covered = d && d.covered ? d.covered : {}; then(covered); }, function () { then(null); });
    };
    var mine = function (key, school) { return (MK.state.requests || []).filter(function (r) { return r.kind === 'pickup' && r.listing === key && r.school === school; })[0] || null; };
    var painters = [];
    var paintAll = function () { painters.forEach(function (p) { p(); }); };
    slots.forEach(function (slot) {
      var key = slot.getAttribute('data-ask'), serves = (slot.getAttribute('data-ask-serves') || '').split(',').filter(Boolean);
      var fixed = slot.getAttribute('data-ask-school') || '', fixedName = slot.getAttribute('data-ask-school-name') || '';
      var near = (slot.getAttribute('data-ask-near') || '').split(',').filter(Boolean);   // a row on the All programs page: the schools it is near
      var pname = slot.getAttribute('data-ask-name') || 'This program', type = slot.getAttribute('data-ask-type') || '';
      var picking = false, said = '', saidBad = false, signing = false;
      var school = function () { return fixed ? { id: fixed, name: fixedName } : mySchool(); };
      var tell = function (step) { track({ event: 'pas_request', request_kind: 'pickup', step: step, program_type: type }); };
      var say = function (msg, bad) { said = msg || ''; saidBad = !!bad; };
      var signinBox = el('div', 'ask-signin'); signinBox.hidden = true;
      var waited = false;
      var ask = function (s) {
        if (!MK.state.loaded && store('pas-in') === '1' && !waited) { waited = true; MK.once().then(function () { ask(s); }); return; }   // signed in, and the page hasn't heard back yet
        if (!MK.state.user) { open(s); return; }
        MK.api('request_add', { kind: 'pickup', listing: key, school: s.id }).then(function (d) {
          if (!d.ok) {
            if (d.http === 401) { MK.state.user = null; try { window.localStorage.removeItem('pas-in'); } catch (e) { /* storage blocked */ } open(s); return; }
            say(d.message, true); if (d.error === 'already') MK.load().then(paintAll); else paint();
            return;
          }
          MK.state.requests = d.requests || []; say(''); tell('asked'); paintAll();
        });
      };
      var stop = function (r) {
        MK.api('request_stop', { kind: 'pickup', listing: key, school: r.school }).then(function (d) {
          if (!d.ok) { say(d.message, true); paint(); return; }
          MK.state.requests = d.requests || []; say(r.state === 'open' ? 'Stopped. ' + pname + ' won’t count your family for ' + r.sn + ' any more.' : ''); tell('stopped'); paintAll();
        });
      };
      // signed out: the sign-in form opens here, and signing in makes the ask (on whichever device the code is typed)
      var open = function (s) {
        signinBox.hidden = false; signinBox.textContent = 'Loading…'; signing = true; say('');
        tell('signin'); paint();
        accounts(function (A) {
          if (!A) { signinBox.hidden = true; signing = false; say('The sign-in couldn’t load. Check your connection and try again.', true); paint(); return; }
          signinBox.textContent = '';
          A.signIn(signinBox, 'r:pickup:' + key + ':' + s.id, function (d) {
            signinBox.hidden = true; signinBox.textContent = ''; signing = false;
            MK.load().then(function () {
              var r = d && d.request;
              if (r && r.error && r.error !== 'already') say('You’re signed in, but the ask didn’t go through. Try the button again.', true);
              else { say(''); tell('asked'); }
              if (d && d.user && !d.user.ready) say((said ? said + ' ' : '') + 'One more step: add your name on your account page, so the site knows who you are.', false);
              paintAll();
            });
          }, 'Sign in, and your ask goes to ' + pname + '. If you’re new, this makes your free account. No password: we email you a 6-digit code, and you type it here.');
          var first = signinBox.querySelector('input'); if (first) first.focus();
        });
      };
      var paint = function () {
        var s = school(), dev = mySchool();
        slot.textContent = '';
        // On a school's page the card is for that school: not for a family whose saved school is another one.
        if ((fixed && dev && dev.id !== fixed) || (!fixed && s && serves.indexOf(s.id) > -1)) { slot.hidden = true; return; }
        if (near.length && (!dev || near.indexOf(dev.id) < 0)) { slot.hidden = true; return; }   // a list row: only under a program near the family's school
        slot.hidden = false;
        var r = s ? mine(key, s.id) : null;
        if (r && r.state === 'open') {
          var done = el('p', 'ask-done'); done.appendChild(el('b', null, 'Asked on ' + shortDay(r.made)));
          done.appendChild(document.createTextNode(' for pickup from ' + r.sn + (r.days.length ? ' on ' + dayWords(r.days) : '') + '.' + (r.others ? ' ' + OTHERS.replace('{n}', r.others) : '')));
          slot.appendChild(done);
          if (r.answer && r.answer.a === 'looking') slot.appendChild(el('p', 'hint', pname + ' says it’s looking into it. We’ll email you if it adds ' + r.sn + '.'));
          else slot.appendChild(el('p', 'hint', 'We’ll email you when ' + pname + ' answers, or adds ' + r.sn + '.'));
          var sb = el('button', 'clear', 'Stop'); sb.type = 'button'; sb.setAttribute('aria-label', 'Stop asking ' + pname + ' about ' + r.sn);
          sb.addEventListener('click', function () { sb.disabled = true; stop(r); });
          slot.appendChild(sb);
        } else {
          if (r && r.state === 'answered' && r.answer && r.answer.a === 'no') slot.appendChild(el('p', 'hint ask-answer', pname + ' said it can’t add pickup from ' + r.sn + ' this year.'));
          var b = el('button', 'btn ask-btn', s ? (r ? 'Ask again for pickup from ' + s.name : 'Ask for pickup from ' + s.name) : 'Ask for pickup from my school'); b.type = 'button';
          b.addEventListener('click', function () {
            var now = school();
            if (now) { b.disabled = true; ask(now); return; }
            picking = !picking; paint();
          });
          slot.appendChild(b);
          if (picking && !s) {   // no school saved: pick it here, and it becomes this device's school too
            var pf = el('form', 'ask-pick'), lab = el('label', null, 'Your school'), sel = el('select'), go = el('button', 'btn primary', 'Ask'); go.type = 'submit';
            lab.htmlFor = 'ask-pick-' + key.replace(/[^a-z0-9]/g, '-'); sel.id = lab.htmlFor;
            sel.appendChild(el('option', null, 'Loading the schools…'));
            pf.appendChild(lab); pf.appendChild(sel); pf.appendChild(go);
            loadSchools(slot.getAttribute('data-schools-src'), function (list) {
              sel.textContent = '';
              if (!list) { sel.appendChild(el('option', null, 'The schools couldn’t load')); go.disabled = true; return; }
              Object.keys(list).filter(function (id) { return serves.indexOf(id) < 0; }).sort(function (x, y) { return list[x].localeCompare(list[y]); }).forEach(function (id) { var o = el('option', null, list[id]); o.value = id; sel.appendChild(o); });
            });
            pf.addEventListener('submit', function (e) {
              e.preventDefault();
              if (!sel.value || !covered || !covered[sel.value]) return;
              keepSchool(sel.value, covered[sel.value]);
              picking = false; go.disabled = true;
              ask({ id: sel.value, name: covered[sel.value] });
            });
            slot.appendChild(pf);
          }
          slot.appendChild(el('p', 'hint', pname + ' sees how many families asked, never who. We email you when it answers.'));
        }
        if (said) slot.appendChild(el('p', 'ask-status' + (saidBad ? ' bad' : ''), said));
        if (said && /account page/.test(said)) { var fin = el('a', null, 'Finish your account'); fin.href = askTools.accountPage(); slot.appendChild(fin); }
        if (signing) slot.appendChild(signinBox);
      };
      painters.push(paint);
      paint();
    });
    document.addEventListener('pas-school', paintAll);   // a school saved or changed somewhere on the page (the list's "Showing what works for")
    if (store('pas-in') === '1') MK.once().then(function () { paintAll(); if (location.hash === '#ask-pickup') { var a = document.getElementById('ask-pickup'); if (a && a.scrollIntoView) a.scrollIntoView(); } });
  })();

  // ----- asking about space (step C3; docs/requests.md, "Asks about space") -----
  // A listing whose manager says Waitlist or Full gets "Tell me when a spot opens"; one that hasn't said gets "Ask about
  // space", on its own page only. Neither shows until the public "claimed" answer has said what the listing says now,
  // and neither shows at one that says it has spots. Like an ask for pickup: one tap, kept with the account, the
  // managers see a number and never who, and signed out the sign-in opens in place ("r:spot:<listing>", "r:space:<listing>").
  // Analytics hears the kind of ask, the step and the kind of program: never the listing.
  (function () {
    var slots = all(document, '[data-spot]');
    if (!slots.length || !MK) return;
    var SAID = null, CLAIMED = [];   // what each listing says, once the site has answered; null until then
    var painters = [], paintAll = function () { painters.forEach(function (p) { p(); }); };
    var mine = function (key, kind) { return (MK.state.requests || []).filter(function (r) { return r.kind === kind && r.listing === key && r.state === 'open'; })[0] || null; };
    slots.forEach(function (slot) {
      var key = slot.getAttribute('data-spot'), kinds = (slot.getAttribute('data-spot-kinds') || '').split(' ');
      var pname = slot.getAttribute('data-spot-name') || 'This program', type = slot.getAttribute('data-spot-type') || '';
      var said = '', saidBad = false, signing = false, waited = false;
      var tell = function (kind, step) { track({ event: 'pas_request', request_kind: kind, step: step, program_type: type }); };
      var say = function (msg, bad) { said = msg || ''; saidBad = !!bad; };
      var signinBox = el('div', 'ask-signin'); signinBox.hidden = true;
      var ask = function (kind) {
        if (!MK.state.loaded && store('pas-in') === '1' && !waited) { waited = true; MK.once().then(function () { ask(kind); }); return; }
        if (!MK.state.user) { open(kind); return; }
        MK.api('request_add', { kind: kind, listing: key }).then(function (d) {
          if (!d.ok) {
            if (d.http === 401) { MK.state.user = null; try { window.localStorage.removeItem('pas-in'); } catch (e) { /* storage blocked */ } open(kind); return; }
            say(d.message, true); if (d.error === 'already') MK.load().then(paintAll); else paint();
            return;
          }
          MK.state.requests = d.requests || []; say(''); tell(kind, 'asked'); paintAll();
        });
      };
      var stop = function (r) {
        MK.api('request_stop', { kind: r.kind, listing: key }).then(function (d) {
          if (!d.ok) { say(d.message, true); paint(); return; }
          MK.state.requests = d.requests || []; say('Stopped. We won’t tell you about space at ' + pname + '.'); tell(r.kind, 'stopped'); paintAll();
        });
      };
      var open = function (kind) {
        signinBox.hidden = false; signinBox.textContent = 'Loading…'; signing = true; say('');
        tell(kind, 'signin'); paint();
        askTools.accounts(function (A) {
          if (!A) { signinBox.hidden = true; signing = false; say('The sign-in couldn’t load. Check your connection and try again.', true); paint(); return; }
          signinBox.textContent = '';
          A.signIn(signinBox, 'r:' + kind + ':' + key, function (d) {
            signinBox.hidden = true; signinBox.textContent = ''; signing = false;
            MK.load().then(function () {
              var r = d && d.request;
              if (r && r.error && r.error !== 'already') say(r.error === 'said' && r.message ? 'You’re signed in. ' + r.message : 'You’re signed in, but the ask didn’t go through. Try the button again.', r.error !== 'said');
              else { say(''); tell(kind, 'asked'); }
              if (d && d.user && !d.user.ready) say((said ? said + ' ' : '') + 'One more step: add your name on your account page, so the site knows who you are.', false);
              paintAll();
            });
          }, 'Sign in, and we’ll tell you when ' + pname + (kind === 'spot' ? ' has a spot' : ' answers') + '. If you’re new, this makes your free account. No password: we email you a 6-digit code, and you type it here.');
          var first = signinBox.querySelector('input'); if (first) first.focus();
        });
      };
      var paint = function () {
        slot.textContent = '';
        var sp = SAID && SAID[key], r = mine(key, 'spot') || mine(key, 'space');
        if (r && kinds.indexOf(r.kind) < 0) r = null;
        var kind = sp ? 'spot' : 'space', can = kinds.indexOf(kind) > -1;
        // nothing until the site has said what the listing says, and nothing at one that says it has spots
        if (!SAID || (sp && sp.s === 'open') || (!r && !can && !said)) { slot.hidden = true; return; }
        slot.hidden = false;
        if (r) {
          var done = el('p', 'ask-done'); done.appendChild(el('b', null, 'Asked on ' + askTools.shortDay(r.made)));
          done.appendChild(document.createTextNode((r.kind === 'spot' ? ' to hear when a spot opens.' : ' whether there’s space.') + (r.others ? ' ' + askTools.OTHERS.replace('{n}', r.others) : '')));
          slot.appendChild(done);
          slot.appendChild(el('p', 'hint', r.kind === 'spot' ? 'We’ll tell you once, when ' + pname + ' says it has spots.' : 'We’ll tell you once, when ' + pname + ' says.'));
          var sb = el('button', 'clear', 'Stop'); sb.type = 'button'; sb.setAttribute('aria-label', 'Stop asking about space at ' + pname);
          sb.addEventListener('click', function () { sb.disabled = true; stop(r); });
          slot.appendChild(sb);
        } else if (can) {
          var b = el('button', 'btn ask-btn', kind === 'spot' ? 'Tell me when a spot opens' : 'Ask about space'); b.type = 'button';
          b.setAttribute('aria-label', kind === 'spot' ? 'Tell me when a spot opens at ' + pname : 'Ask ' + pname + ' about space');
          b.addEventListener('click', function () { b.disabled = true; ask(kind); });
          slot.appendChild(b);
          slot.appendChild(el('p', 'hint', kind === 'spot' ? 'We tell you once, when it says it has spots. ' + pname + ' sees how many families are waiting, never who.'
            : CLAIMED.indexOf(key) > -1 ? 'It hasn’t said lately. ' + pname + ' sees how many families asked, never who. We tell you when it answers.'
            : 'Nobody from ' + pname + ' has claimed this listing yet, so an answer can take a while. We tell you when there is one.'));
        }
        if (said) slot.appendChild(el('p', 'ask-status' + (saidBad ? ' bad' : ''), said));
        if (said && /account page/.test(said)) { var fin = el('a', null, 'Finish your account'); fin.href = askTools.accountPage(); slot.appendChild(fin); }
        if (signing) slot.appendChild(signinBox);
      };
      painters.push(paint);
    });
    window.pasSpots = function (d) {   // the public answer, once it is in
      SAID = d.space || {}; CLAIMED = d.claimed || []; paintAll();
      if (location.hash === '#ask-spot') { var a = document.getElementById('ask-spot'); if (a && !a.hidden && a.scrollIntoView) a.scrollIntoView(); }
    };
    if (store('pas-in') === '1') MK.once().then(paintAll);
  })();

  // ----- "Is there still space?" (step C3): where a link from that email lands. It asks once more, with the answer that
  // was tapped first in line, because opening a link must change nothing: mail scanners open links. -----
  (function () {
    var box = document.querySelector('[data-space-answer]');
    if (!box || !window.fetch) return;
    var api = box.getAttribute('data-api'), Q = {};
    location.search.replace(/^\?/, '').split('&').forEach(function (kv) { var i = kv.indexOf('='); if (i > 0) { try { Q[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' ')); } catch (e) { /* not a link of ours */ } } });
    var tok = /^[0-9]{9,11}\.[0-9a-f]{40}$/.test(Q.t || '') ? Q.t : '', key = /^[pc]:[a-z0-9-]{1,80}$/.test(Q.l || '') ? Q.l : '';
    var tools = function () { var p = el('p'), a = el('a', 'btn', 'Open your listing’s own page'); a.href = box.getAttribute('data-page') + (key ? '?l=' + encodeURIComponent(key) : ''); p.appendChild(a); return p; };
    var say = function (text, bad) { box.textContent = ''; box.appendChild(el('p', bad ? 'g-status bad' : 'g-status', text)); box.appendChild(tools()); };
    if (!tok || !key) { say('That link isn’t complete. Open it from the email again.', true); return; }
    window.fetch(api + '?action=space_answer&t=' + encodeURIComponent(tok) + '&l=' + encodeURIComponent(key), { credentials: 'omit' }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.ok) { say(d.message || 'That link didn’t work.', true); return; }
      box.textContent = '';
      box.appendChild(el('h2', null, d.listing));
      box.appendChild(el('p', null, 'You said “' + d.now[0] + '” on ' + new Date(d.now[1] * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + '.' + (d.waiting ? ' ' + d.waiting + (d.waiting === 1 ? ' family is' : ' families are') + ' waiting to hear about a spot.' : '') + ' What’s true now?'));
      var row = el('div', 'actions cl-choices'), st = el('p', 'g-status'); st.setAttribute('aria-live', 'polite');
      d.choices.forEach(function (c) {
        var b = el('button', c[0] === Q.a ? 'btn primary' : 'btn', c[1]); b.type = 'button'; b.setAttribute('data-space-say', c[0]);
        b.addEventListener('click', function () {
          var on = function (v) { all(row, 'button').forEach(function (x) { x.disabled = !v; }); };
          on(false);
          window.fetch(api + '?action=space_answer', { method: 'POST', credentials: 'omit', headers: { 'X-PAS': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ t: tok, listing: key, answer: c[0] }) }).then(function (r) { return r.json(); }).then(function (r) {
            if (!r.ok) { st.textContent = r.message || 'That didn’t go through. Try again.'; st.className = 'g-status bad'; on(true); return; }
            row.remove(); st.className = 'g-status'; st.textContent = 'Thanks. Your listing says “' + r.said + '” now, with today’s date. It stays up for ' + r.days + ' days.';
            box.appendChild(tools());
          }, function () { st.textContent = 'That didn’t go through. Try again.'; st.className = 'g-status bad'; on(true); });
        });
        row.appendChild(b);
      });
      box.appendChild(row); box.appendChild(st);
    }, function () { say('The site couldn’t be reached. Try again in a minute.', true); });
  })();

  // ----- asking for a review -----
  // The person a review should come from is someone whose child goes to the program, and the rosters on this device
  // say which programs those might be. So the asking is worked out here, in the browser, and nothing about it is
  // sent anywhere. This device remembers (pas-rv) the day it first saw each program on a roster, which programs
  // have been reviewed from here, which ones never to ask about, and when it last asked.
  var RV = (function () {
    var WAIT = { now: 14, next: 45, again: 30 };   // days on a current week, days on an upcoming one, days between asks
    var day = function () { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
    var apart = function (a, b) { return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000); };
    var okDay = function (v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v); };
    var okId = function (v) { return typeof v === 'string' && /^[a-z0-9-]{1,60}$/.test(v); };
    var load = function () {
      var x = parse('pas-rv'), out = { s: {}, d: {}, n: {}, t: '' };
      if (x && typeof x === 'object') {
        ['s', 'd', 'n'].forEach(function (k) { if (x[k] && typeof x[k] === 'object') Object.keys(x[k]).slice(0, 80).forEach(function (id) { if (okId(id) && okDay(x[k][id])) out[k][id] = x[k][id]; }); });
        if (okDay(x.t)) out.t = x.t;
      }
      return out;
    };
    var save = function (x) { store('pas-rv', JSON.stringify(x)); };
    // every program on a roster on this device: the school it was picked for, and whether it is on a current week
    var onRosters = function () {
      var raw = parse('pas-rosters'), by = {}, order = [];
      var add = function (e, board, withSchool) {
        if (typeof e !== 'string') return;
        var key = entryKey(e).split('.'), id = key[0];
        if (!okId(id)) return;
        if (!by[id]) { by[id] = { id: id, school: '', now: false }; order.push(id); }
        if (withSchool && okId(key[1]) && !by[id].school) by[id].school = key[1];
        if (board === 'now') by[id].now = true;
      };
      if (raw && Array.isArray(raw.kids)) raw.kids.slice(0, 6).forEach(function (k) {
        ['now', 'next'].forEach(function (b) {
          var bd = k && k[b]; if (!bd || typeof bd !== 'object') return;
          if (bd.days && typeof bd.days === 'object') Object.keys(bd.days).forEach(function (d) { if (Array.isArray(bd.days[d])) bd.days[d].forEach(function (e) { add(e, b, true); }); });
          if (bd.wk && typeof bd.wk === 'object') Object.keys(bd.wk).forEach(function (d) { if (Array.isArray(bd.wk[d])) bd.wk[d].forEach(function (e) { add(e, b, false); }); });
        });
      });
      return order.map(function (id) { return by[id]; });
    };
    var api = {
      // What could be reviewed from here; the day each program was first seen is noted as it goes.
      // extra: programs on a week kept in the account, which may not be on this device ([{ id, school, now }]).
      list: function (extra) {
        var st = load(), today = day(), items = onRosters(), changed = false;
        (extra || []).forEach(function (x) {
          if (!x || !okId(x.id)) return;
          var hit = items.filter(function (i) { return i.id === x.id; })[0];
          if (!hit) items.push({ id: x.id, school: okId(x.school) ? x.school : '', now: !!x.now }); else if (x.now) hit.now = true;
        });
        items.forEach(function (i) { if (!st.s[i.id]) { st.s[i.id] = today; changed = true; } i.since = st.s[i.id]; i.done = st.d[i.id] || ''; i.never = !!st.n[i.id]; });
        if (changed) save(st);
        return items;
      },
      // the one to ask about today, if any
      due: function (extra) {
        var st = load(), today = day();
        if (st.t && apart(st.t, today) < WAIT.again) return null;
        return api.list(extra).filter(function (i) { return !i.done && !i.never && apart(i.since, today) >= (i.now ? WAIT.now : WAIT.next); })[0] || null;
      },
      later: function () { var st = load(); st.t = day(); save(st); },
      never: function (id) { var st = load(); if (okId(id)) st.n[id] = day(); st.t = day(); save(st); },
      done: function (id) { var st = load(); if (okId(id)) st.d[id] = day(); st.t = day(); save(st); },
      href: function (base, i) { return base + '?program=' + encodeURIComponent(i.id) + (i.school ? '&school=' + encodeURIComponent(i.school) : ''); },
      // Draws the question into a box, when there is one to ask. names: { id: name }. base: where the review form is.
      // ?rv=now on the page's address shows it straight away, for looking at it.
      mount: function (box, names, place, base, extra) {
        if (!box || !names) return false;
        var open = api.list(extra).filter(function (i) { return !i.done && !i.never && names[i.id]; });
        var it = query().rv === 'now' ? open[0] : api.due(extra);
        if (!it || !names[it.id]) return false;
        var name = names[it.id];
        var say = function (action) { track({ event: 'pas_review_nudge', nudge_action: action, program_id: it.id, nudge_place: place || '' }); };
        box.textContent = '';
        box.appendChild(el('h2', null, 'Has your family been to ' + name + '?'));
        box.appendChild(el('p', null, 'It’s on your week. If your child has been going for a while, a short review helps the next family choose. It takes about two minutes, and every review is read before it’s posted.'));
        var acts = el('div', 'actions'), go = el('a', 'btn primary', 'Write a review'), later = el('button', 'btn', 'Not yet'), never = el('button', 'clear', 'Don’t ask about this one');
        go.href = api.href(base, it); later.type = 'button'; never.type = 'button';
        var close = function (text) { box.textContent = ''; var p = el('p', 'hint', text); p.setAttribute('role', 'status'); box.appendChild(p); };
        go.addEventListener('click', function () { say('open'); });
        later.addEventListener('click', function () { api.later(); say('later'); close('No problem. We’ll leave it for a month.'); });
        never.addEventListener('click', function () { api.never(it.id); say('never'); close('Done. We won’t ask about ' + name + ' again.'); });
        acts.appendChild(go); acts.appendChild(later); acts.appendChild(never); box.appendChild(acts);
        box.hidden = false; say('shown');
        return true;
      }
    };
    return api;
  })();
  window.pasReview = RV;
  var rvNames = function () { try { return JSON.parse(document.getElementById('rv-names').textContent) || {}; } catch (e) { return null; } };
  // on Build your week: the question itself
  var rvBox = document.getElementById('rv-nudge');
  if (rvBox) RV.mount(rvBox, rvNames(), rvBox.getAttribute('data-rv-place'), rvBox.getAttribute('data-review') || '');
  // on a program's page: say so when it is on this device's week, or when a review has been sent from here
  var rvHere = document.querySelector('[data-rv-program]');
  if (rvHere) (function () {
    var id = rvHere.getAttribute('data-rv-program'), it = RV.list().filter(function (i) { return i.id === id; })[0], note = rvHere.querySelector('.rv-yours'), btn = rvHere.querySelector('a[data-track="review"]');
    if (!it || !note) return;
    if (it.done) { var when = ''; try { when = new Date(it.done + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }); } catch (e) { when = ''; } note.textContent = 'You sent a review of this program from this device' + (when ? ' on ' + when : '') + '. It appears here once it has been read. Thank you.'; note.hidden = false; return; }
    note.textContent = 'This one is on your week. If your child has been going for a while, yours is the review the next family is looking for.';
    note.hidden = false; if (btn) { btn.className = 'btn primary'; if (it.school && btn.href.indexOf('school=') < 0) btn.href = btn.href + '&school=' + encodeURIComponent(it.school); }
  })();
  // after a review is sent: the other programs on the week
  var rvMore = document.getElementById('rv-more');
  if (rvMore) (function () {
    var names = rvNames() || {}, left = RV.list().filter(function (i) { return !i.done && !i.never && names[i.id]; });
    if (!left.length) return;
    rvMore.appendChild(el('h2', null, left.length === 1 ? 'One more on your week' : 'The others on your week'));
    rvMore.appendChild(el('p', null, 'Has your family been to ' + (left.length === 1 ? 'this one' : 'any of these') + ' too?'));
    var row = el('p', 'rv-chips');
    left.slice(0, 8).forEach(function (i) { var a = el('a', 'pc-chip', names[i.id]); a.href = RV.href(rvMore.getAttribute('data-review') || '', i); row.appendChild(a); });
    rvMore.appendChild(row); rvMore.hidden = false;
  })();

  // ----- review form: arrive with the program and school already chosen -----
  var review = document.querySelector('#review-form');
  if (review) {
    var qs = query();
    ['program', 'school'].forEach(function (name) {
      var sel = review.querySelector('[name="' + name + '"]');
      if (qs[name] && all(sel, 'option').some(function (o) { return o.value === qs[name]; })) sel.value = qs[name];
    });
    // no school in the link: start on the school saved on this device
    var rSchool = review.querySelector('[name="school"]'), rMine = mySchool();
    if (!qs.school && rMine && all(rSchool, 'option').some(function (o) { return o.value === rMine.id; })) rSchool.value = rMine.id;
    // A review written before the emailed code came (scaling plan, Phase 6) is kept on this device for a day, so opening
    // the email's link instead of typing the code, even in another tab, brings it back. Gone once it is sent.
    var RV_DRAFT = 'pas-rv-draft';
    var dropDraft = function () { try { window.localStorage.removeItem(RV_DRAFT); } catch (e) { /* nothing kept */ } };
    var draft = null; try { draft = JSON.parse(store(RV_DRAFT) || 'null'); } catch (e) { draft = null; }
    var draftOk = !!(draft && draft.f && draft.t > Date.now() - 864e5 && (!qs.program || qs.program === draft.f.program));
    if (draftOk) {
      ['program', 'school', 'comment', 'name', 'email', 'kidname', 'kidgrade'].forEach(function (k) { var x = review.querySelector('[name="' + k + '"]'); if (x && draft.f[k] && (x.tagName !== 'SELECT' || all(x, 'option').some(function (o) { return o.value === draft.f[k]; }))) x.value = draft.f[k]; });
      var st0 = review.querySelector('input[name="stars"][value="' + draft.f.stars + '"]'); if (st0) st0.checked = true;
    } else if (draft) dropDraft();
    // signed in: the first name and email address are already known, so they are filled in; the review is sent from
    // that account, so its address can't be changed here
    var rApi = review.getAttribute('data-api');
    var rvIn = store('pas-in') === '1';
    if (rApi && rvIn && window.fetch) {
      window.fetch(rApi + '?action=me', { credentials: 'same-origin', headers: { 'X-PAS': '1' } }).then(function (r) { return r.json(); }).then(function (d) {
        if (!d || !d.ok || !d.user) { rvIn = false; return; }
        var n = review.querySelector('[name="name"]'), m = review.querySelector('[name="email"]'), mh = review.querySelector('#rv-email-hint');
        if (n && !n.value && d.user.first) n.value = d.user.first;
        if (m && d.user.email) { m.value = d.user.email; m.readOnly = true; if (mh) mh.textContent = 'You’re signed in, so your review is sent from this account. Never shown.'; }
        if (!qs.school && !rMine && d.user.school && all(rSchool, 'option').some(function (o) { return o.value === d.user.school; })) rSchool.value = d.user.school;
      }).then(null, function () { /* they can type them */ });
    }
    // In a child's words: the link from Kids' Playground says so (?kid=<first name>&grade=), or the parent switches to it.
    var kidBox = review.querySelector('#rv-kid'), kidFlag = review.querySelector('#r-kid'), kidOn = review.querySelector('#rv-kid-on'), kidOff = review.querySelector('#rv-kid-off');
    var firstP = review.querySelector('.rv-first-parent'), firstK = review.querySelector('.rv-first-kid'), comment = review.querySelector('[name="comment"]');
    var commentHint = comment && comment.parentNode ? comment.parentNode.querySelector('.hint') : null, plainHint = commentHint ? commentHint.textContent : '';
    var setKid = function (on) {
      if (!kidBox) return;
      kidBox.hidden = !on; kidFlag.value = on ? 'yes' : '';
      if (kidOn) kidOn.hidden = on; if (kidOff) kidOff.hidden = !on;
      if (firstP) firstP.hidden = on; if (firstK) firstK.hidden = !on;
      var kn = review.querySelector('[name="kidname"]'), kg = review.querySelector('[name="kidgrade"]');
      if (kg) kg.required = on;
      if (commentHint) commentHint.textContent = on ? 'What did ' + (kn && kn.value ? kn.value : 'your child') + ' say about it? Their words, as they said them.' : plainHint;
    };
    if (kidBox) {
      if (qs.kid) {
        var kn0 = review.querySelector('[name="kidname"]'), kg0 = review.querySelector('[name="kidgrade"]');
        if (kn0) kn0.value = String(qs.kid).replace(/[^A-Za-z\u00C0-\u024F\u1E00-\u1EFF '’.-]/g, '').slice(0, 20);
        if (kg0 && qs.grade && all(kg0, 'option').some(function (o) { return o.value === qs.grade; })) kg0.value = qs.grade;
        setKid(true);
      }
      if (draftOk && draft.f.kid) setKid(true);   // a kept draft in a child's words
      if (kidOn) kidOn.addEventListener('click', function () { setKid(true); var kg = review.querySelector('[name="kidgrade"]'); if (kg) kg.focus(); });
      if (kidOff) kidOff.addEventListener('click', function () { setKid(false); });
      var knIn = review.querySelector('[name="kidname"]'); if (knIn) knIn.addEventListener('input', function () { if (kidFlag.value === 'yes') setKid(true); });
    }
    var sent = function () {
      var s = review.querySelector('input[name="stars"]:checked');
      RV.done(review.querySelector('[name="program"]').value);   // this device won't ask about it again
      track({ event: 'pas_review_submit', program_id: review.querySelector('[name="program"]').value, school: review.querySelector('[name="school"]').value, stars: s ? s.value : '', kid: kidFlag && kidFlag.value === 'yes' ? 'yes' : 'no' });   // whether it is in a child's words, nothing about the child
    };
    if (!rApi || !window.fetch) review.addEventListener('submit', sent);   // no accounts: the form posts to send.php, which emails it
    else {
      // With accounts (Phase 6) the review is sent from here: someone not signed in gets a 6-digit code by email (the
      // sign-in code the site already uses, which makes their account), types it in, and the review is stored. Nothing
      // is posted to send.php, and nothing about a child leaves this page except to the site itself.
      var codeBox = review.querySelector('#rv-code'), codeIn = review.querySelector('#r-code'), codeTo = review.querySelector('#rv-code-to'), status = review.querySelector('#rv-status'), sendBtn = review.querySelector('#rv-send');
      var req = '', busy = false;
      var say = function (t, bad) { if (status) { status.textContent = t || ''; status.className = 'g-status' + (bad ? ' bad' : ''); } };
      var post = function (action, body) {
        return window.fetch(rApi + '?action=' + action, { method: 'POST', credentials: 'same-origin', headers: { 'X-PAS': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
          .then(function (r) { return r.json().then(null, function () { return { ok: false, message: 'Something went wrong on our side. Please try again.' }; }); });
      };
      var val = function (k) { var x = review.querySelector('[name="' + k + '"]'); return x ? x.value : ''; };
      var fields = function () {
        var s = review.querySelector('input[name="stars"]:checked'), fh = review.querySelector('[name="firsthand"]'), ks = review.querySelector('[name="kidshow"]');
        var f = { program: val('program'), school: val('school'), stars: s ? parseInt(s.value, 10) : 0, comment: val('comment'), name: val('name'), email: val('email').trim(), firsthand: !!(fh && fh.checked) };
        if (kidFlag && kidFlag.value === 'yes') { f.kid = true; f.kidgrade = val('kidgrade'); f.kidname = val('kidname'); f.kidshow = !!(ks && ks.checked); }
        return f;
      };
      var askCode = function (f) {
        store(RV_DRAFT, JSON.stringify({ t: Date.now(), f: f }));
        return post('login_start', { email: f.email, next: 'review', source: store('pas-src') || '' }).then(function (d) {
          if (!d || !d.ok) { say(d && d.message ? d.message : 'The code couldn’t be sent. Please try again.', true); return; }
          req = d.req;
          if (codeBox) codeBox.hidden = false;
          if (codeIn) { codeIn.required = true; codeIn.value = ''; codeIn.focus(); }
          if (codeTo) codeTo.textContent = 'Sent to ' + f.email + '. It can take a minute; check the spam folder if it doesn’t come. Or open the link in the email.';
          if (sendBtn) sendBtn.textContent = 'Confirm and send';
          say('');
        });
      };
      var store1 = function (f) {
        say('Sending…');
        return post('review_add', f).then(function (d) {
          if (d && d.ok) { sent(); dropDraft(); location.href = review.getAttribute('data-thanks') || 'thanks/'; return; }
          if (d && d.error === 'signin') { rvIn = false; store('pas-in', null); return askCode(f); }
          say(d && d.message ? d.message : 'That didn’t send. Please try again.', true);
        });
      };
      review.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (busy) return;
        var f = fields();
        busy = true; if (sendBtn) sendBtn.disabled = true;
        var step = req
          ? post('login_finish', { req: req, code: codeIn ? codeIn.value : '' }).then(function (d) {
              if (!d || !d.ok) { say(d && d.message ? d.message : 'That code isn’t right.', true); return; }
              store('pas-in', '1'); rvIn = true; req = '';
              try { window.localStorage.removeItem('pas-src'); } catch (e) { /* storage blocked */ }   // where they came from is the account's now
              if (codeBox) codeBox.hidden = true; if (codeIn) codeIn.required = false; if (sendBtn) sendBtn.textContent = 'Send review';
              return store1(f);
            })
          : rvIn ? store1(f) : askCode(f);
        step.then(function () { busy = false; if (sendBtn) sendBtn.disabled = false; }, function () { busy = false; if (sendBtn) sendBtn.disabled = false; say('That didn’t send. Check your connection and try again.', true); });
      });
    }
  }
  // On a program's page, parents' and kids' reviews side by side: a switch between the two lists.
  all(document, '.rv-tabs').forEach(function (tabs) {
    all(tabs, '.tab').forEach(function (t) {
      t.addEventListener('click', function () {
        all(tabs, '.tab').forEach(function (x) { x.setAttribute('aria-selected', String(x === t)); var panel = document.getElementById(x.getAttribute('aria-controls')); if (panel) panel.hidden = x !== t; });
      });
    });
  });

  // Copy a canvas to the clipboard as one PNG, with a line saying where to make one.
  // Safari can hold the picture and the line as two things, so both paste into a message. Chrome holds one thing:
  // there the line rides along as rich text, which mail and documents paste under the picture, and a chat app
  // that takes only the picture still gets the picture.
  function copyCanvas(canvas, line, done) {
    var CI = window.ClipboardItem;
    var blobLater = new Promise(function (resolve, reject) { canvas.toBlob(function (b) { if (b) resolve(b); else reject(new Error('no picture')); }, 'image/png'); });
    var together = function () {
      var site = line.replace(/^.* at /, ''), html = '<img src="' + canvas.toDataURL('image/png') + '" alt=""><p>' + line.replace(site, '<a href="https://' + site + '">' + site + '</a>') + '</p>';
      return blobLater.then(function (b) { return navigator.clipboard.write([new CI({ 'image/png': b, 'text/html': new Blob([html], { type: 'text/html' }) })]); })
        .catch(function () { return blobLater.then(function (b) { return navigator.clipboard.write([new CI({ 'image/png': b })]); }); });
    };
    var write;
    try { write = navigator.clipboard.write([new CI({ 'image/png': blobLater }), new CI({ 'text/plain': Promise.resolve(new Blob([line], { type: 'text/plain' })) })]).catch(together); }
    catch (e) { write = together(); }
    write.then(function () { done(true); }, function () { done(false); });
  }
  var canCopyPicture = !!(navigator.clipboard && navigator.clipboard.write && window.ClipboardItem);

  // Sharing a picture has to start inside the tap itself: Safari refuses a share sheet that opens a moment later, once
  // the picture has been made. So each card keeps its picture ready: stale() after every redraw, share() from the tap.
  // When the share sheet won't open at all (some in-app browsers), fail() gets to say so instead of nothing happening.
  function pictureSharer(canvas) {
    var blob = null, timer = 0;
    return {
      stale: function () {
        blob = null;
        if (!canvas || !canvas.toBlob || !navigator.share) return;
        window.clearTimeout(timer);
        timer = window.setTimeout(function () { try { canvas.toBlob(function (b) { blob = b; }, 'image/png'); } catch (e) { blob = null; } }, 150);
      },
      share: function (name, text, ok, fail) {
        var go = function (b) {
          var sent;
          try { sent = navigator.share({ files: [new File([b], name, { type: 'image/png' })], text: text }); } catch (e) { fail(); return; }
          sent.then(ok, function (e) { if (!e || e.name !== 'AbortError') fail(); });   // AbortError: they closed the sheet themselves
        };
        if (blob) go(blob); else canvas.toBlob(function (b) { if (b) go(b); else fail(); }, 'image/png');
      }
    };
  }

  // The name inside every calendar entry's id. It is the site's first address and stays that way if the address
  // changes, so a file saved again updates the entries a calendar already has instead of doubling them.
  var CAL_ID_HOST = 'phillyafterschool.org';
  // A calendar file (.ics) made here in the browser and handed to the device, so what's in it goes nowhere else.
  // Each event is { uid, start: "2027-06-07", days: 5, title, text, url }, and lasts whole days.
  function saveCalendar(name, events) {
    var esc = function (s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); };
    var ymd = function (iso, add) { var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + (add || 0)); return d.toISOString().slice(0, 10).replace(/-/g, ''); };
    var fold = function (line) { var out = []; while (line.length > 60) { out.push(line.slice(0, 60)); line = line.slice(60); } out.push(line); return out.join('\r\n '); };
    var stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Philly After School//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    events.forEach(function (e) {
      lines.push('BEGIN:VEVENT', 'UID:' + e.uid + '@' + CAL_ID_HOST, 'DTSTAMP:' + stamp);
      if (e.at) lines.push('DTSTART:' + e.at[0], 'DTEND:' + e.at[1]);   // at a time of day (an event from a listing, step B3)
      else lines.push('DTSTART;VALUE=DATE:' + ymd(e.start), 'DTEND;VALUE=DATE:' + ymd(e.start, e.days || 1));
      lines.push('SUMMARY:' + esc(e.title));
      if (e.place) lines.push('LOCATION:' + esc(e.place));
      if (e.at) lines.push('STATUS:' + (e.off ? 'CANCELLED' : 'CONFIRMED'));
      if (e.text) lines.push('DESCRIPTION:' + esc(e.text));
      if (e.url) lines.push('URL:' + e.url);
      if (e.rule) lines.push('RRULE:' + e.rule);   // an entry that repeats, and the days it skips
      if (e.skip && e.skip.length) lines.push('EXDATE;VALUE=DATE:' + e.skip.map(function (d) { return ymd(d); }).join(','));
      if (!e.at) lines.push('TRANSP:TRANSPARENT');
      lines.push('END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    var blob = new Blob([lines.map(fold).join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' });
    var a = el('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }

  // ----- "my school": saved on this device, no account. The home page, lists and roster start from it. -----
  function mySchool() {
    try { var m = JSON.parse(store('pas-my-school') || 'null'); return m && /^[a-z0-9-]+$/.test(m.id || '') && typeof m.name === 'string' ? { id: m.id, name: m.name.slice(0, 60) } : null; } catch (e) { return null; }
  }
  // Saving "my school" from anywhere that asks (a school's page, the question at the top of the after-school list, the
  // week builder): on this device, and in the profile too for someone signed in who keeps their school there. Nothing is
  // sent for anyone else. `done` hears whether the profile has it now.
  function keepSchool(id, name, done) {
    if (!id) { try { window.localStorage.removeItem('pas-my-school'); } catch (e) { /* nothing saved */ } }
    else { store('pas-my-school', JSON.stringify({ id: id, name: name })); track({ event: 'pas_school_save', school: id }); }
    try { document.dispatchEvent(new CustomEvent('pas-school', { detail: { id: id || '', name: name || '' } })); } catch (e) { /* an old browser: the page catches up on its next load */ }
    var tag = document.querySelector('script[data-api]'), api = tag ? tag.getAttribute('data-api') : '';
    if (api && window.fetch && store('pas-in') === '1' && store('pas-prof-school') === '1') {
      window.fetch(api + '?action=school_save', { method: 'POST', credentials: 'same-origin', headers: { 'X-PAS': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ school: id || '' }) })
        .then(function (r) { if (done) done(!!r.ok); }, function () { if (done) done(false); });   // offline: the device still has it
    } else if (done) done(false);
  }
  // ----- the days a program runs: null when it doesn't say, otherwise whether that day is one of them -----
  var DAY_FULL = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
  function daysFor(days, offerDays, cls) { return (cls && offerDays && offerDays[cls]) || days || null; }
  function sayDays(list) {
    var n = list.map(function (d) { return DAY_FULL[d]; });
    return n.length < 3 ? n.join(' and ') : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1];
  }
  // "Not listed for Thursdays. It runs Tuesday and Wednesday." for the days in `picked` that the listing doesn't show.
  function dayWarning(days, offerDays, cls, picked, brief) {
    var runs = daysFor(days, offerDays, cls);
    if (!runs) return '';
    var off = picked.filter(function (d) { return runs.indexOf(d) < 0; });
    if (!off.length) return '';
    if (brief) return 'Not listed for ' + DAY_FULL[off[0]] + 's. Runs ' + runs.map(function (d) { return DAY_FULL[d].slice(0, 3); }).join(', ') + '.';
    return 'Not listed for ' + off.map(function (d) { return DAY_FULL[d] + 's'; }).join(' or ') + '. ' + (cls && offerDays && offerDays[cls] ? cls : 'It') + ' runs ' + sayDays(runs) + ', so check with the program.';
  }

  // Days off that have passed since the site was last built are hidden, and the "next day off" line is filled in.
  (function () {
    var now = new Date(), today = now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2) + '-' + ('0' + now.getDate()).slice(-2);
    var firstOff = null;
    all(document, '[data-until]').forEach(function (d) { if (d.getAttribute('data-until') < today) d.hidden = true; else if (!firstOff) firstOff = d; });
    if (firstOff && firstOff.tagName === 'DETAILS' && !/^#d-/.test(location.hash)) firstOff.open = true;
    var asked = /^#d-/.test(location.hash) ? document.getElementById(location.hash.slice(1)) : null;
    if (asked && asked.tagName === 'DETAILS') asked.open = true;
    // a day off already planned here is not news: the line and the bar move on to the next one still unplanned,
    // and say nothing when that one is more than 60 days away
    var soon = (function () { var t = new Date(now); t.setDate(t.getDate() + 60); return t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2); })();
    all(document, '[data-next-off]').forEach(function (b) {
      var list; try { list = JSON.parse(b.getAttribute('data-next-off')); } catch (e) { return; }
      var next = null;
      list.forEach(function (d) { if (!next && d.u >= today && !offPlanned(d.d)) next = d; });
      if (!next || (next.s || next.u) > soon) return;
      b.textContent = 'Next day off: ' + next.w + ' (' + next.n + ').' + (next.c ? ' ' + next.c + (next.c === 1 ? ' listed program has' : ' listed programs have') + ' a camp posted.' : '');
      b.hidden = false;
      var day = b.parentNode.querySelector('[data-next-off-day]');   // that day's own page: who has a camp
      if (day && next.p) { day.href = next.p; day.hidden = false; }
    });
    // the bar along the bottom of the home page: the next day off still ahead, until it is closed in this browser
    var bar = document.getElementById('offbar');
    if (bar) {
      var days; try { days = JSON.parse(bar.getAttribute('data-offbar')); } catch (e) { days = []; }
      var nx = null; days.forEach(function (d) { if (!nx && d.u >= today && !offPlanned(d.d)) nx = d; });
      if (nx && nx.s <= soon && store('pas-offbar') !== nx.s) {
        var go = bar.querySelector('.offbar-go'), room = function () { document.body.style.paddingBottom = bar.hidden ? '' : bar.offsetHeight + 'px'; };
        bar.querySelector('.offbar-q').textContent = nx.q;
        go.textContent = nx.g; go.href = nx.p;
        bar.hidden = false; room();
        window.addEventListener('resize', room);
        bar.querySelector('.offbar-x').addEventListener('click', function () {
          store('pas-offbar', nx.s); bar.hidden = true; room();
          track({ event: 'pas_offbar', action: 'close', day: nx.s });
        });
      }
    }
  })();

  // ----- the Admin link: one link in the menu, only in a browser where someone on the team is signed in -----
  // The admin pages are a place of their own (step A10): a frame with its own menu down the side, written by the server
  // with only the pages that person opens. The public site carries one door to it, "Admin", to the admin home. It is
  // built here and not written into the page, so nobody else's page carries an admin page's address. The account pages
  // note which admin pages the signed-in account can open (pas-team, see groups.js; step A1), and every admin page writes
  // the note again: the link shows when that list isn't empty. It only draws the door: the admin home checks the account
  // itself, so a stale note opens nothing.
  var teamPages = function () {
    if (store('pas-in') !== '1') return null;
    var t = store('pas-team');
    if (t) return t.split(',');
    return store('pas-admin') === '1' ? ['*'] : null;   // a note from before step A1: the door, until the account is next read
  };
  var adminNav = function (pages) {
    var on = !!(pages && pages.length);
    var nav = document.querySelector('#site-nav'), old = document.getElementById('admin-link');
    if (old && !on) { old.parentNode.removeChild(old); return null; }
    if (!on || old || !nav) return old || null;
    var brand = document.querySelector('a.brand'), root = brand ? brand.getAttribute('href').replace(/index\.html$/, '') : './';
    if (root === './') root = '';
    var a = document.createElement('a');
    a.className = 'nav-admin'; a.id = 'admin-link'; a.textContent = 'Admin'; a.href = root + 'edit/home/';
    var before = nav.querySelector('.nav-acct') || nav.querySelector('.nav-cta');   // just before a signed-in person's own links
    if (before) nav.insertBefore(a, before); else nav.appendChild(a);
    return a;
  };
  adminNav(teamPages());
  // A program manager's menu button is about their listing: premium while a listing they hold isn't, their listings
  // once every one is. A manager who is also a parent (kids named, or plans kept: "pas-parent") keeps Parent Portal and
  // Kids' Playground, and the listings get a link of their own beside My Profile. The device learns the role, the premium
  // state and whether there's a family from the accounts script whenever it asks the server who's signed in, and the
  // accounts script calls this again when any of them changed, so the menu is right on that page, not only the next.
  var navRole = function () {
    var cta = document.querySelector('.nav-cta.when-in');
    if (!cta) return;
    if (!navRole.was) navRole.was = { html: cta.innerHTML, href: cta.getAttribute('href'), news: cta.getAttribute('data-news'), here: cta.getAttribute('aria-current') };
    // back to the parent's menu first, then the manager's changes, if any
    var w = navRole.was;
    cta.innerHTML = w.html; cta.setAttribute('href', w.href); if (w.news !== null) cta.setAttribute('data-news', w.news);
    if (w.here) cta.setAttribute('aria-current', w.here); else cta.removeAttribute('aria-current');
    cta.classList.remove('nav-cta-mgr', 'nav-cta-pp');
    all(document, '.nav-mgr, .nav-lp-bar').forEach(function (a) { a.parentNode.removeChild(a); });
    var kc = document.querySelector('.nav-kc'); if (kc) kc.style.display = '';
    document.documentElement.classList.remove('nav-both', 'nav-lp');
    if (store('pas-in') !== '1' || store('pas-role') !== 'manager') return;
    var brand = document.querySelector('a.brand'), root = brand ? brand.getAttribute('href').replace(/index\.html$/, '') : './';
    if (root === './') root = '';
    // Step M3 ("listingPage"): the button is about their listing, paid for or not: "Your listing" ("Your listings" for
    // more than one, "Claim your listing" before they hold one), to the managers page. On a phone it sits in the bar
    // beside Menu (.nav-lp-bar), so it's one tap from any page; in the opened menu it isn't repeated. A manager who is
    // also a parent gets it beside Parent Portal, which stays the first thing in the opened menu. "Go premium" goes.
    if (cta.hasAttribute('data-lp')) {
      var n = +(store('pas-claims') || 0);
      var words = n > 1 ? 'Your listings' : n === 1 ? 'Your listing' : 'Claim your listing';
      var at = /\/managers\/(index\.html)?$/.test(location.pathname);
      var mine = document.createElement('a'); mine.className = 'when-in nav-mgr nav-mgr-lp'; mine.textContent = words; mine.href = root + 'managers/';
      if (at) mine.setAttribute('aria-current', 'page');
      document.documentElement.classList.add('nav-lp');
      if (store('pas-parent') === '1') {
        document.documentElement.classList.add('nav-both');
        cta.classList.add('nav-cta-pp');   // Parent Portal beside it, as a plain button: one yellow button in the bar
        cta.parentNode.insertBefore(mine, cta);
      } else {
        cta.textContent = words; cta.href = mine.href;
        if (at) cta.setAttribute('aria-current', 'page'); else cta.removeAttribute('aria-current');
        cta.classList.add('nav-cta-mgr'); cta.removeAttribute('data-news');
        if (kc) kc.style.display = 'none';   // Kids' Playground is for a parent's kids
      }
      var bar = document.querySelector('.sitebar .bar'), menuBtn = bar && bar.querySelector('.menu-btn');
      if (menuBtn) {
        var b = mine.cloneNode(true); b.className = 'nav-lp-bar';
        bar.insertBefore(b, menuBtn);
      }
      return;
    }
    var premium = store('pas-premium') === '1' || !cta.hasAttribute('data-pm');   // no premium page yet: the button goes to their listings
    if (store('pas-parent') === '1') {
      document.documentElement.classList.add('nav-both');   // a parent and a manager: About and the Suggestion Box step out of the bar on a wide screen (they're in the footer)
      var mine = document.createElement('a'); mine.className = 'when-in nav-mgr'; mine.textContent = premium ? 'Your listings' : 'Go premium'; mine.href = root + (premium ? 'managers/' : 'premium/');
      var at = document.querySelector('.nav-acct'); if (at) at.parentNode.insertBefore(mine, at);
      return;
    }
    cta.textContent = premium ? 'Your listings' : 'Go premium';
    cta.href = root + (premium ? 'managers/' : 'premium/');
    cta.classList.add('nav-cta-mgr');
    cta.removeAttribute('data-news');
    if (kc) kc.style.display = 'none';   // Kids' Playground is for a parent's kids
  };
  navRole();
  window.pasNavRole = function () { navRole(); fitNav(); };

  // ----- the menu. Wide screens: the logo on the left, groups on the right, one open at a time.
  // Narrow screens: a Menu button that opens every group in one panel. A tap elsewhere or Escape closes either. -----
  var menus = all(document, 'details.menu');
  var menuBtn = document.querySelector('.menu-btn'), siteNav = document.querySelector('#site-nav');
  var narrow = window.matchMedia ? window.matchMedia('(max-width: 1099px)') : { matches: false };
  var panelOpen = function () { return !!siteNav && siteNav.className.indexOf('open') > -1; };
  // The panel on a phone: each group is a row that opens on a tap, and only the group this page is in starts open,
  // so the panel is a short list of sections rather than every link at once.
  var setPanel = function (open) {
    if (!siteNav || !menuBtn) return;
    siteNav.className = 'nav' + (open ? ' open' : '');
    menuBtn.setAttribute('aria-expanded', String(open));
    menus.forEach(function (m) { m.open = open && /(^| )here( |$)/.test(m.className); });
  };
  if (menuBtn) menuBtn.addEventListener('click', function () { setPanel(!panelOpen()); });
  if (narrow.addEventListener) narrow.addEventListener('change', function () { setPanel(false); });
  // Wide screens with a mouse: a group opens on hover (and on focus, for the keyboard), and its label is the link to
  // the whole list (data-top), whose own row in the list is hidden there. Phones, and anything without hover: a tap
  // on the label opens the list, with the whole list as its first row.
  var hoverable = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : { matches: false };
  var wide = function () { return !narrow.matches && hoverable.matches; };
  if (hoverable.matches) document.documentElement.className += ' hoverable';
  var wireMenu = function (m) {
    m.addEventListener('toggle', function () { if (m.open && !panelOpen()) menus.forEach(function (o) { if (o !== m) o.open = false; }); });
    var sm = m.querySelector('summary'), top = m.getAttribute('data-top'), leaving = null;
    if (sm) sm.addEventListener('click', function (e) {
      if (panelOpen()) { track({ event: 'pas_menu_group', group: sm.textContent, open: !m.open }); return; }
      if (top && wide()) { e.preventDefault(); location.href = top; }
    });
    if (top) {
      m.addEventListener('mouseenter', function () { if (!wide()) return; if (leaving) { window.clearTimeout(leaving); leaving = null; } menus.forEach(function (o) { if (o !== m) o.open = false; }); m.open = true; });
      m.addEventListener('mouseleave', function () { if (!wide()) return; leaving = window.setTimeout(function () { leaving = null; m.open = false; }, 220); });
      m.addEventListener('focusin', function () { if (wide()) m.open = true; });
      m.addEventListener('focusout', function (e) { if (wide() && !(e.relatedTarget && m.contains(e.relatedTarget))) m.open = false; });
    }
  };
  menus.forEach(wireMenu);
  // someone on the team who signs in or out on this page gets or loses the Admin link without a reload
  window.pasAdminNav = function (pages) {
    adminNav(pages && pages.length ? pages : null);
    fitNav();
  };
  // On a wide screen the logo and the menu share one line. When the menu has more in it than usual (a manager who is
  // also a parent, an admin) and the window is on the narrow side, it closes up a step or two (nav-tight, nav-tighter)
  // rather than run off the page or squeeze the logo.
  function fitNav() {
    var h = document.documentElement, bar = document.querySelector('.sitebar .bar');
    if (!bar) return;
    h.classList.remove('nav-tight', 'nav-tighter');
    if (narrow.matches) return;
    if (bar.scrollWidth > bar.clientWidth + 1) h.classList.add('nav-tight');
    if (bar.scrollWidth > bar.clientWidth + 1) h.classList.add('nav-tighter');
  }
  fitNav();
  var fitLater = null;
  window.addEventListener('resize', function () { if (fitLater) window.clearTimeout(fitLater); fitLater = window.setTimeout(fitNav, 120); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitNav, function () { /* fonts or not, it fits */ });
  document.addEventListener('click', function (e) {
    if (panelOpen()) { if (!siteNav.contains(e.target) && !menuBtn.contains(e.target)) setPanel(false); return; }
    menus.forEach(function (m) { if (m.open && !m.contains(e.target)) m.open = false; });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (panelOpen()) { setPanel(false); menuBtn.focus(); return; }
    menus.forEach(function (m) { if (m.open) { m.open = false; var sm = m.querySelector('summary'); if (sm) sm.focus(); } });
  });

  // Support button
  all(document, 'a[data-track="support"]').forEach(function (give) { give.addEventListener('click', function () { track({ event: 'pas_support_click', plan: give.getAttribute('data-support') === 'monthly' ? 'month' : 'once' }); }); });
  // Back from paying on Stripe (?thanks=1&session_id=cs_…, set on the Payment Link): a thank-you at the top of the
  // page, one pas_support_thanks per checkout id for the counts, and the address tidied. Nothing about the amount
  // or the person is in the address, and a made-up id shows the thanks but is not counted.
  var thanksBox = document.getElementById('support-thanks');
  if (thanksBox) (function () {
    var q = query(); if (!q.thanks) return;
    var sess = /^cs_(test|live)_[A-Za-z0-9]{8,200}$/.test(q.session_id || '') ? q.session_id : '';
    var plan = q.thanks === '2' ? 'month' : 'once';   // thanks=2 is the monthly link's return address
    all(thanksBox, '[data-thanks]').forEach(function (p) { p.hidden = p.getAttribute('data-thanks') !== (plan === 'month' ? '2' : '1'); });
    thanksBox.hidden = false;
    try { history.replaceState(null, '', location.pathname); } catch (e) { /* file preview */ }
    if (sess) {
      var seen = []; try { seen = JSON.parse(window.localStorage.getItem('pas-paid-seen') || '[]') || []; } catch (e) { seen = []; }
      if (seen.indexOf(sess) < 0) {
        try { window.localStorage.setItem('pas-paid-seen', JSON.stringify(seen.concat(sess).slice(-12))); } catch (e) { /* private window */ }
        track({ event: 'pas_support_thanks', plan: plan, pas_test: /^cs_test_/.test(sess) });
      }
    }
    if (thanksBox.scrollIntoView) thanksBox.scrollIntoView({ block: 'center' });
    var h = thanksBox.querySelector('h3'); if (h) { h.setAttribute('tabindex', '-1'); try { h.focus({ preventScroll: true }); } catch (e) { /* older browsers */ } }
  })();

  // Registration dates that have passed since the site was last built are hidden.
  var d = new Date();
  var today = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  all(document, '.cal[data-date]').forEach(function (c) { if (c.getAttribute('data-date') < today) c.hidden = true; });
  // A camp's list of days: the ones that have gone by drop off, even before the site is next rebuilt.
  all(document, '[data-day-list]').forEach(function (dd) {
    var list = []; try { list = JSON.parse(dd.getAttribute('data-day-list')) || []; } catch (e) { return; }
    var left = list.filter(function (x) { return x[0] >= today; });
    if (left.length === list.length) return;
    dd.textContent = left.length ? left.map(function (x) { return x[1]; }).join(', ') + '.' : 'The days it posted have passed. Ask which ones it covers next.';
  });

  // ----- a type page's "clubs at the school itself": someone who has saved a school sees theirs, with the rest a tap away -----
  all(document, '[data-school-clubs]').forEach(function (box) {
    var mine = mySchool(), lines = all(box, 'li[data-school]'), more = box.querySelector('.sc-more');
    if (!mine || !more || lines.length < 2 || !lines.some(function (li) { return li.getAttribute('data-school') === mine.id; })) return;
    lines.forEach(function (li) { li.hidden = li.getAttribute('data-school') !== mine.id; });
    more.hidden = false;
    more.querySelector('button').addEventListener('click', function () { lines.forEach(function (li) { li.hidden = false; }); more.hidden = true; });
  });

  // ----- find your school: every district and charter school in the city, covered or not -----
  function query() {
    var out = {};
    location.search.replace(/^\?/, '').split('&').forEach(function (p) {
      var i = p.indexOf('=');
      if (i > 0) { try { out[p.slice(0, i)] = decodeURIComponent(p.slice(i + 1).replace(/\+/g, ' ')); } catch (e) { /* ignore */ } }
    });
    return out;
  }
  // ----- where you live: a ZIP code or a neighborhood (placeInput in build.mjs) -----
  // The home page's search and the question at the top of each closest-first list. A neighborhood is picked from what
  // is typed (the names in data-hoods: [slug, name, lat, lng, other names]); five digits are a ZIP code. What was
  // picked is kept on this device only: "pas-my-near" holds "zip:19147" or "hood:passyunk-square" (the newest answer
  // wins), and a ZIP code also goes in "pas-my-zip", where the lists kept it before neighborhoods.
  function placeLists(box) {
    var z = {}, h = [];
    try { z = JSON.parse(box.getAttribute('data-zips')) || {}; } catch (e) { z = {}; }
    try { h = JSON.parse(box.getAttribute('data-hoods')) || []; } catch (e) { h = []; }
    return { zips: z, hoods: h };
  }
  var plain = function (s) { return String(s || '').toLowerCase().replace(/[’'.]/g, '').replace(/[–—\-\/,]+/g, ' ').replace(/\s+/g, ' ').trim(); };
  function hoodsLike(hoods, text) {
    var q = plain(text); if (!q) return [];
    var words = q.split(' ');
    var scored = [];
    hoods.forEach(function (r) {
      var name = plain(r[1]), hay = (name + ' ' + plain(r[4])).split(' ');
      if (!words.every(function (w) { return hay.some(function (x) { return x.indexOf(w) === 0; }); })) return;
      scored.push({ r: r, s: name === q ? 0 : name.indexOf(q) === 0 ? 1 : (' ' + plain(r[4]) + ' ').indexOf(' ' + q) > -1 ? 2 : 3 });
    });
    scored.sort(function (a, b) { return a.s - b.s || a.r[1].localeCompare(b.r[1]); });
    return scored.map(function (x) { return x.r; });
  }
  function placeFrom(lists, text) {
    var q = String(text || '').trim();
    if (!q) return { error: 'Type your ZIP code or neighborhood.' };
    if (/^[\d\s-]+$/.test(q)) {
      var z = q.replace(/\D/g, '').slice(0, 5);
      if (z.length < 5) return { error: 'Type a five-digit ZIP code.' };
      if (!lists.zips[z]) return { error: 'That ZIP code isn’t one this site knows. It has the ones in and around Philadelphia.' };
      return { kind: 'zip', key: 'zip:' + z, text: z, label: 'ZIP code ' + z, ll: lists.zips[z] };
    }
    var hit = hoodsLike(lists.hoods, q)[0];
    if (!hit) return { error: 'That isn’t a Philadelphia neighborhood this site knows. Try your ZIP code.' };
    return { kind: 'hood', key: 'hood:' + hit[0], text: hit[1], label: hit[1], ll: [hit[2], hit[3]] };
  }
  function savedPlace(lists) {
    var k = store('pas-my-near') || '', z = store('pas-my-zip') || '';
    if (/^hood:/.test(k)) {
      var slug = k.slice(5), r = null;
      lists.hoods.forEach(function (x) { if (x[0] === slug) r = x; });
      if (r) return { kind: 'hood', key: k, text: r[1], label: r[1], ll: [r[2], r[3]] };
    }
    if (/^zip:\d{5}$/.test(k)) z = k.slice(4);
    if (z && lists.zips[z]) return { kind: 'zip', key: 'zip:' + z, text: z, label: 'ZIP code ' + z, ll: lists.zips[z] };
    return null;
  }
  function keepPlace(p) { store('pas-my-near', p.key); if (p.kind === 'zip') store('pas-my-zip', p.text); }
  function forgetPlace() { try { window.localStorage.removeItem('pas-my-near'); window.localStorage.removeItem('pas-my-zip'); } catch (e) { /* nothing saved */ } }
  // The suggestions under the box: neighborhoods that match what's typed. Picking one (a tap, or Enter on a highlighted
  // one) fills the box and calls picked(place). With opts.names (the home page's Days Off, Summer Camps and Weekends
  // tabs), camps or classes whose names match come under the neighborhoods: names(text) gives { rows, note }, each row
  // { href, name, meta, pillText, event }, and picking one opens its page. render() draws the list again, for when the
  // names arrive after the box was typed in.
  function placePicker(input, lists, picked, opts) {
    var names = opts && opts.names;
    var list = document.getElementById(input.getAttribute('aria-controls')), shown = [], active = -1;
    var close = function () { if (!list) return; list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); active = -1; };
    var mark = function () {
      all(list, 'li[role="option"]').forEach(function (li, i) { li.setAttribute('aria-selected', String(i === active)); });
      if (active > -1) input.setAttribute('aria-activedescendant', list.id + '-' + active); else input.removeAttribute('aria-activedescendant');
    };
    var choose = function (r) {
      input.value = r[1]; close();
      picked({ kind: 'hood', key: 'hood:' + r[0], text: r[1], label: r[1], ll: [r[2], r[3]] });
    };
    var render = function () {
      if (!list) return;
      list.textContent = ''; active = -1;
      var q = input.value.trim(), word = !/^[\d\s-]*$/.test(q);
      var hoods = word ? hoodsLike(lists.hoods, q) : [];
      var found = word && names ? names(q, hoods.length > 0) : { rows: [] };
      // neighborhoods first: finding what's close is the tab's first job. With names too, three of them at most.
      shown = hoods.slice(0, found.rows.length ? 3 : 6).map(function (r) { return { hood: r }; });
      shown = shown.concat(found.rows.slice(0, 8 - shown.length).map(function (r) { return { row: r }; }));
      if (!shown.length) { close(); return; }
      var at = 0;
      shown.forEach(function (x, i) {
        if (x.row && !at++ && found.note) list.appendChild(el('li', 'finder-note', found.note));
        var li = el('li'); li.id = list.id + '-' + i; li.setAttribute('role', 'option');
        var b;
        if (x.hood) {
          b = el('button', names ? 'place-hood' : null); b.type = 'button';
          b.appendChild(el('b', null, x.hood[1]));
          if (names) b.appendChild(el('span', 'finder-meta', 'Neighborhood: closest first'));
          b.addEventListener('click', function () { choose(x.hood); });
        } else {
          b = el('a', 'place-name'); b.href = x.row.href;
          b.appendChild(el('b', null, x.row.name));
          if (x.row.meta) b.appendChild(el('span', 'finder-meta', x.row.meta));
          b.appendChild(el('span', 'pill pickup', x.row.pillText));
          b.addEventListener('click', function () { track(x.row.event); });
        }
        b.tabIndex = -1;
        b.addEventListener('mousedown', function (e) { e.preventDefault(); });   // keep the box focused until the tap lands
        li.appendChild(b); list.appendChild(li);
      });
      list.hidden = false; input.setAttribute('aria-expanded', 'true');
    };
    input.addEventListener('input', render);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (!shown.length || !list || list.hidden) return;
        e.preventDefault();
        active = e.key === 'ArrowDown' ? (active + 1) % shown.length : (active <= 0 ? shown.length - 1 : active - 1);
        mark();
      } else if (e.key === 'Enter' && active > -1 && shown[active]) {
        e.preventDefault();
        var x = shown[active];
        if (x.hood) choose(x.hood); else { close(); track(x.row.event); location.href = x.row.href; }
      }
      else if (e.key === 'Escape') close();
    });
    input.addEventListener('blur', function () { setTimeout(close, 150); });
    return { close: close, render: function () { if (document.activeElement === input && input.value.trim()) render(); } };
  }

  // ----- the home page's search: a tab for each part of the year (heroSearch in build.mjs) -----
  var hs = document.querySelector('[data-hero-search]');
  if (hs) (function () {
    var tabRow = hs.querySelector('.hs-tabs'), tabs = all(hs, '.hs-tab'), panels = all(hs, '[data-panel]');
    var lists = placeLists(hs);
    var pick = function (id, byHand) {
      tabs.forEach(function (t) {
        var on = t.getAttribute('data-tab') === id;
        t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; t.removeAttribute('aria-current');
      });
      panels.forEach(function (p) { p.hidden = p.getAttribute('data-panel') !== id; });
      if (byHand) { store('pas-hero-tab', id); track({ event: 'pas_hero_tab', hero_tab: id }); }
    };
    tabRow.setAttribute('role', 'tablist');
    tabs.forEach(function (t, i) {
      t.setAttribute('role', 'tab');
      t.addEventListener('click', function (e) { e.preventDefault(); pick(t.getAttribute('data-tab'), true); });
      t.addEventListener('keydown', function (e) {
        var to = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
        if (to === null) return;
        e.preventDefault();
        to = (to + tabs.length) % tabs.length;
        pick(tabs[to].getAttribute('data-tab'), true); tabs[to].focus();
      });
    });
    var open = panels.filter(function (p) { return !p.hidden; })[0];
    pick(open ? open.getAttribute('data-panel') : 'after', false);
    // Days Off: the days still ahead, the next one picked, and "All days off" for planning the whole year.
    var day = hs.querySelector('.hs-day-pick');
    if (day) {
      all(day, 'option[data-until]').forEach(function (o) { if (o.getAttribute('data-until') < today) day.removeChild(o); });
      var next = day.querySelector('option[data-until]');
      (next || day.querySelector('option[data-all]')).selected = true;
    }
    var mine = savedPlace(lists);
    // Names: each tab's own camps or classes ("kinds" in data/school-finder.json, made by heroNames in build.mjs), fetched
    // with the After-School tab's finder the first time one of these boxes is used. A name matches when each word typed
    // starts a word of it. When nothing of the tab's kind matches and no neighborhood does either, any program whose name
    // matches is offered instead, under a line saying so, so a name typed on the wrong tab still finds its page.
    var finder = hs.querySelector('[data-finder]'), kinds = null, progs = [], waiting = [], loading = false;
    var root = finder ? finder.getAttribute('data-root') || '' : '', index = finder ? finder.getAttribute('data-index') || '' : '';
    var loadNames = function (then) {
      if (kinds || !finder) { kinds = kinds || {}; if (then) then(); return; }
      if (then && waiting.indexOf(then) < 0) waiting.push(then);
      if (loading) return;
      loading = true;
      loadFinder(finder, function (d) {
        kinds = (d && d.kinds) || {}; progs = (d && d.programs) || [];
        var w = waiting; waiting = [];
        w.forEach(function (f) { f(); });
      });
    };
    var cut = function (s) { return plain(s).split(/[^a-z0-9]+/).filter(Boolean); };
    var PILL = { off: 'Day-off camp', summer: 'Summer camp', weekend: 'Weekend class' };
    var kindRow = function (tab, r) {   // [key, name, what it is, where it leads]
      var at = r[3].indexOf('#'), to = at > -1 ? r[3].slice(0, at) : r[3], hash = at > -1 ? r[3].slice(at) : '';
      var camp = r[0].slice(0, 2) === 'c:';
      return { href: root + to + index + hash, name: r[1], meta: r[2], pillText: PILL[tab],
        event: { event: 'pas_program_pick', program_id: camp ? '' : r[0].slice(2), camp_id: camp ? r[0].slice(2) : '', method: 'home_search', hero_tab: tab } };
    };
    var namesFor = function (tab, noun, again) {
      return function (text, hoodsToo) {
        if (!kinds) { loadNames(again); return { rows: [] }; }
        var words = cut(text), q = words.join(' ');
        if (!words.length) return { rows: [] };
        var ok = function (name) { var hay = cut(name); return words.every(function (w) { return hay.some(function (x) { return x.indexOf(w) === 0; }); }); };
        var first = function (a, b) { return (cut(b[1]).join(' ').indexOf(q) === 0 ? 1 : 0) - (cut(a[1]).join(' ').indexOf(q) === 0 ? 1 : 0); };
        var own = (kinds[tab] || []).filter(function (r) { return ok(r[1]); }).sort(first);
        if (own.length || hoodsToo) return { rows: own.map(function (r) { return kindRow(tab, r); }) };
        var other = progs.filter(function (r) { return ok(r[1]); }).sort(first);
        return { note: 'No ' + noun + ' by that name. Other programs that match:', rows: other.map(function (r) {
          return { href: root + 'programs/' + r[0] + '/' + index, name: r[1], meta: r[2] + (r[3] ? ' · ' + r[3] : ''), pillText: 'Program', event: { event: 'pas_program_pick', program_id: r[0], camp_id: '', method: 'home_search', hero_tab: tab } };
        }) };
      };
    };
    all(hs, 'form[data-panel]').forEach(function (form) {
      var input = form.querySelector('.place-q'), say = form.querySelector('.hs-say'), tab = form.getAttribute('data-panel');
      var noun = form.getAttribute('data-noun') || 'camp', picker = null;
      var names = namesFor(tab, noun, function () { if (picker) picker.render(); });
      if (mine && !input.value) input.value = mine.text;
      var go = function (p) {
        var to = day && tab === 'off' ? day.value : form.getAttribute('action');
        if (p) keepPlace(p);
        var when = '';
        if (day && tab === 'off') { var o = day.options[day.selectedIndex]; when = o.hasAttribute('data-all') ? 'all' : o === day.querySelector('option[data-until]') ? 'next' : 'later'; }
        track({ event: 'pas_hero_search', hero_tab: tab, place: p ? (p.kind === 'zip' ? 'zip' : 'neighborhood') : 'none', day_off: when });
        location.href = to;
      };
      picker = placePicker(input, lists, go, { names: names });
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var text = input.value.trim();
        if (!text) { forgetPlace(); go(null); return; }   // nothing typed: the whole list, in its own order
        var p = placeFrom(lists, text);
        if (!p.error) { say.textContent = ''; go(p); return; }
        if (/^[\d\s-]+$/.test(text)) { say.textContent = p.error; input.focus(); return; }   // a ZIP code the site doesn't know
        // Not a place: a name, then. The first one the list under the box would show opens.
        loadNames(function () {
          var hit = names(text, false).rows[0];
          if (hit) { say.textContent = ''; picker.close(); track(hit.event); location.href = hit.href; return; }
          say.textContent = 'That isn’t a Philadelphia neighborhood or a ' + noun + ' this site knows. Try your ZIP code, or another name.';
          input.focus();
        });
      });
      input.addEventListener('focus', function () { loadNames(); });
      input.addEventListener('input', function () { if (say.textContent) say.textContent = ''; });
    });
  })();

  var finderCache = null;
  function loadFinder(box, done) {
    if (finderCache) { done(finderCache); return; }
    var inline = document.getElementById('finder-data');
    if (inline) { finderCache = JSON.parse(inline.textContent); done(finderCache); return; }
    var src = box.getAttribute('data-src');
    if (!src || !window.fetch) { done(null); return; }
    window.fetch(src).then(function (r) { return r.json(); }).then(function (d) { finderCache = d; done(d); }, function () { done(null); });
  }
  // rows are [id, name, address, grades, kind, covered school id, programs listed, nearest covered id, miles]
  function schoolHref(box, row) {
    var root = box.getAttribute('data-root') || '', index = box.getAttribute('data-index') || '';
    if (row[5]) return root + row[5] + '/' + index;
    return box.hasAttribute('data-school-pages') ? root + 'schools/' + row[0] + '/' : root + 'schools/request/' + index + '?s=' + row[0];   // each school has a page of its own, except in the preview copy
  }
  all(document, '[data-finder]').forEach(function (box) {
    var input = box.querySelector('input'), list = box.querySelector('.finder-list');
    var data = null, shown = [], active = -1;
    var withPrograms = box.hasAttribute('data-programs');
    var saved = mySchool();
    if (saved && !box.hasAttribute('data-no-mine') && !document.querySelector('[data-request-page]')) {   // a shortcut to the school saved on this device (not on the home page, which is kept bare)
      var mine = el('p', 'mine');
      mine.appendChild(el('span', null, 'Your school'));
      var go = el('a', 'btn', saved.name);
      go.href = (box.getAttribute('data-root') || '') + saved.id + '/' + (box.getAttribute('data-index') || '');
      go.addEventListener('click', function () { track({ event: 'pas_school_pick', school: saved.id, covered: 'yes' }); });
      mine.appendChild(go);
      box.insertBefore(mine, box.firstChild);
    }
    var close = function () { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); active = -1; };
    var mark = function () {
      all(list, 'li').forEach(function (li, i) { li.setAttribute('aria-selected', String(i === active)); });
      if (active > -1) input.setAttribute('aria-activedescendant', 'finder-opt-' + active); else input.removeAttribute('aria-activedescendant');
    };
    var render = function () {
      var words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
      list.textContent = '';
      shown = []; active = -1;
      if (!words.length) { close(); return; }
      if (!data) { var wait = el('li', 'finder-note', 'Loading…'); list.appendChild(wait); list.hidden = false; return; }
      var tests = words.map(function (w) { return new RegExp('(^|[^a-z0-9])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); });
      var match = function (hay) { hay = hay.toLowerCase(); return tests.every(function (t) { return t.test(hay); }); };
      var root = box.getAttribute('data-root') || '', index = box.getAttribute('data-index') || '';
      var schoolHits = data.schools.filter(function (r) { return match(r[1] + ' ' + r[2]); });
      schoolHits.sort(function (a, b) { return (b[5] ? 1 : 0) - (a[5] ? 1 : 0) || a[1].localeCompare(b[1]); });
      // programs are [id, name, type, which schools]; matched on the name alone, so a school search stays a school search
      var progHits = withPrograms ? (data.programs || []).filter(function (r) { return match(r[1]); }) : [];
      var keepSchools = progHits.length ? Math.max(8 - progHits.length, Math.min(schoolHits.length, 5)) : 8;
      var hits = schoolHits.concat(progHits);
      shown = schoolHits.slice(0, keepSchools).map(function (r) {
        return { href: schoolHref(box, r), name: r[1], meta: r[2] + (r[3] ? ' · grades ' + r[3] : '') + (r[4] ? ' · ' + r[4] : ''), pill: r[5] ? 'onsite' : 'nearby', pillText: r[5] ? r[6] + ' programs listed' : 'Not covered yet: ask for it',
          event: { event: 'pas_school_pick', school: r[5] || r[0], covered: r[5] ? 'yes' : 'no' } };
      });
      shown = shown.concat(progHits.slice(0, 8 - shown.length).map(function (r) {
        return { href: root + 'programs/' + r[0] + '/' + index, name: r[1], meta: r[2] + (r[3] ? ' · ' + r[3] : ''), pill: 'pickup', pillText: 'Program', event: { event: 'pas_program_pick', program_id: r[0], method: 'home_search' } };
      }));
      shown.forEach(function (r, i) {
        var li = el('li'); li.id = 'finder-opt-' + i; li.setAttribute('role', 'option');
        var a = el('a'); a.href = r.href; a.tabIndex = -1;
        a.appendChild(el('b', null, r.name));
        a.appendChild(el('span', 'finder-meta', r.meta));
        a.appendChild(el('span', 'pill ' + r.pill, r.pillText));
        a.addEventListener('click', function () { track(r.event); });
        li.appendChild(a); list.appendChild(li);
      });
      if (hits.length > shown.length) list.appendChild(el('li', 'finder-note', (hits.length - shown.length) + ' more. Keep typing to narrow it down.'));
      if (!hits.length) {
        var none = el('li', 'finder-note');
        none.appendChild(document.createTextNode(withPrograms ? 'No school or program matches that. ' : 'No district or charter school matches that. '));
        var ask = el('a', null, 'Tell us about it.'); ask.href = (box.getAttribute('data-root') || '') + 'suggest/' + (box.getAttribute('data-index') || '') + '?kind=school&newschool=' + encodeURIComponent(input.value.trim());
        none.appendChild(ask); list.appendChild(none);
      }
      list.hidden = false; input.setAttribute('aria-expanded', 'true');
    };
    var start = function () { if (!data) loadFinder(box, function (d) { data = d || { schools: [] }; if (input.value) render(); }); };
    input.addEventListener('focus', start);
    input.addEventListener('input', function () { start(); render(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (!shown.length) return;
        e.preventDefault();
        active = e.key === 'ArrowDown' ? (active + 1) % shown.length : (active <= 0 ? shown.length - 1 : active - 1);
        mark();
      } else if (e.key === 'Enter') {
        var pick = shown[active > -1 ? active : 0];
        if (!pick) return;
        e.preventDefault();
        track(pick.event);
        location.href = pick.href;
      } else if (e.key === 'Escape') { close(); }
    });
    document.addEventListener('click', function (e) { if (!box.contains(e.target)) close(); });
  });

  // ----- a school that isn't covered yet: say so, take the request, point somewhere useful -----
  var reqPage = document.querySelector('[data-request-page]');
  if (reqPage) {
    var fixed = reqPage.getAttribute('data-slug') || '';   // a school's own page: everything is already written out, and only the buttons need wiring
    var slug = fixed || query().s || '';
    loadFinder(reqPage, function (d) {
      var row = null;
      if (d) d.schools.forEach(function (r) { if (r[0] === slug) row = r; });
      if (!row) return;   // no school chosen: the page stays as a search box
      var root = reqPage.getAttribute('data-root') || '', index = reqPage.getAttribute('data-index') || '';
      if (row[5]) { location.replace(root + row[5] + '/' + index); return; }   // it has a page after all
      if (!fixed && document.querySelector('[data-finder][data-school-pages]')) { location.replace(root + 'schools/' + row[0] + '/'); return; }   // the old address for a school: on to its own page
      var $ = function (id) { return document.getElementById(id); };
      if (!fixed) {
        $('req-title').textContent = row[1] + ' isn’t covered yet';
        $('req-meta').textContent = row[2] + (row[3] ? ' · grades ' + row[3] : '') + (row[4] ? ' · ' + row[4] + ' school' : '') + '. We haven’t checked which programs pick up here.';
        document.title = row[1] + ' | Philly After School';
      }
      // Asking uses a free account: one ask per family, and the school's page is announced to them by email. Signed
      // in, the button asks straight away; signed out, it opens the sign-in in place (src/groups.js, fetched on
      // demand), and signing in with next = "a:<school>" counts the ask on the server as part of signing in.
      var btn = $('req-btn'), status = $('req-status'), panel = $('req-panel'), signin = $('req-signin');
      var preview = panel.getAttribute('data-preview') === '1';
      if (!fixed) { $('req-heading').textContent = 'Want ' + row[1] + ' added?'; btn.textContent = 'Ask for ' + row[1]; }
      panel.hidden = false;
      var say = function (msg) { status.textContent = msg; };
      var families = function (n) { return n === 1 ? 'One family has asked so far.' : n + ' families have asked so far.'; };
      var done = function (n) { btn.disabled = true; btn.textContent = 'Asked. Thank you.'; signin.hidden = true; signin.textContent = ''; say('Counted. You’ll get one email when ' + row[1] + ' has its page. ' + families(n)); };
      // The email list is told which school this address is waiting for, with the address the account uses, so the
      // "it's here" email can find them. Nothing else about the person goes with it.
      var waitFor = function (u) {
        if (!u || !u.email || !panel.getAttribute('data-kl-key') || !panel.getAttribute('data-kl-list') || !window.fetch) return;
        var kl = function (path, body) {
          return window.fetch('https://a.klaviyo.com/client/' + path + '?company_id=' + encodeURIComponent(panel.getAttribute('data-kl-key')), {
            method: 'POST', headers: { 'content-type': 'application/vnd.api+json', revision: '2026-07-15' }, body: JSON.stringify(body)
          });
        };
        var attrs = { email: u.email, properties: { signup_place: 'school_request', waiting_school_name: row[1], has_account: true } };
        if (u.first) attrs.first_name = u.first;
        if (u.last) attrs.last_name = u.last;
        kl('subscriptions', { data: { type: 'subscription', attributes: { custom_source: 'phillyafterschool.org school_request', profile: { data: { type: 'profile', attributes: attrs } } }, relationships: { list: { data: { type: 'list', id: panel.getAttribute('data-kl-list') } } } } })
          .then(function () { return kl('profiles', { data: { type: 'profile', attributes: { email: u.email }, meta: { patch_properties: { append: { waiting_schools: slug } } } } }); })
          .then(function () { track({ event: 'pas_school_notify', school: slug }); }, function () { /* tried again the next time they ask */ });
      };
      var ask = function () {
        btn.disabled = true; say('Sending…');
        MK.api('school_ask', { s: slug }).then(function (r) {
          if (!r.ok) { btn.disabled = false; say(r.message || 'That didn’t go through. Please try again.'); return; }
          if (r.new) { track({ event: 'pas_school_request', school: slug }); waitFor(MK.state.user); }
          done(r.count);
        });
      };
      var openSignIn = function () {
        say(''); signin.hidden = false; signin.textContent = 'Loading…';
        var go = function (A) {
          if (!A) { signin.hidden = true; say('The sign-in couldn’t load. Check your connection and try again.'); return; }
          signin.textContent = '';
          A.signIn(signin, 'a:' + slug, function (d) {   // signing in counted the ask
            if (d && d.user) { MK.state.user = d.user; if (d.asked && d.asked.new) { track({ event: 'pas_school_request', school: slug }); waitFor(d.user); } }
            done(d && d.asked ? d.asked.count : 1);
          }, 'Sign in, and ' + row[1] + ' is asked for. If you’re new, this makes your free account. No password: we email you a 6-digit code, and you type it here.');
          var first = signin.querySelector('input'); if (first) first.focus();
        };
        if (window.pasAccount) { go(window.pasAccount); return; }
        var src = panel.getAttribute('data-accounts');
        if (!src) { go(null); return; }
        var t = document.createElement('script'); t.src = src;
        t.onload = function () { go(window.pasAccount || null); };
        t.onerror = function () { go(null); };
        document.body.appendChild(t);
      };
      btn.addEventListener('click', function () {
        if (preview || !MK) { say('This is the preview, so nothing was sent. Asking works on the live site.'); return; }
        if (store('pas-in') === '1') { MK.load().then(function () { if (MK.state.user) ask(); else openSignIn(); }); } else openSignIn();
      });
      // Already asked from this account: say so, and show the count.
      if (MK && !preview && store('pas-in') === '1') {
        MK.api('school_ask&s=' + encodeURIComponent(slug)).then(function (r) { if (r.ok && r.asked) done(r.count); else if (r.ok && r.count) say(families(r.count)); });
      }
      if (fixed) return;
      if (row[7] && row[8] <= 2 && d.covered[row[7]]) {   // close enough that the same programs may reach both
        $('req-near-text').textContent = 'The closest school with a page is ' + d.covered[row[7]] + ', about ' + row[8] + (row[8] === 1 ? ' mile' : ' miles') + ' away. Programs that serve it may be near you too, but ask each one whether it picks up from ' + row[1] + '.';
        $('req-near-link').textContent = 'See ' + d.covered[row[7]];
        $('req-near-link').href = root + row[7] + '/' + index;
      } else {
        $('req-near-text').textContent = 'No school with a page is close by yet. You can still browse by neighborhood or look through every program.';
        $('req-near-link').hidden = true;
      }
      $('req-near').hidden = false;
      $('req-tell').href = root + 'suggest/' + index + '?kind=school&newschool=' + encodeURIComponent(row[1]);
      $('req-tell-wrap').hidden = false;
    });
  }

  // ----- rosters: one per child, each with a current week and an upcoming one, kept in this browser -----
  var DAYS = [['mon', 'Monday', 'Mon'], ['tue', 'Tuesday', 'Tue'], ['wed', 'Wednesday', 'Wed'], ['thu', 'Thursday', 'Thu'], ['fri', 'Friday', 'Fri']];
  var MAX_KIDS = 6;
  var rosters = null;
  var storageOk = true;
  try { window.localStorage.setItem('pas-test', '1'); window.localStorage.removeItem('pas-test'); } catch (e) { storageOk = false; }
  // The weekend is kept beside the five school days, not among them: a weekend class has no school and no pickup, so
  // its picks are just "program", optionally followed by "~" and a class or a time.
  var WKDAYS = [['sat', 'Saturday', 'Sat'], ['sun', 'Sunday', 'Sun']];
  function emptyBoard() { return { days: { mon: [], tue: [], wed: [], thu: [], fri: [] }, wk: { sat: [], sun: [] } }; }
  function cleanBoard(b) {
    var out = emptyBoard();
    if (b && typeof b === 'object') {
      DAYS.forEach(function (day) {
        var a = b.days && b.days[day[0]];
        if (Array.isArray(a)) out.days[day[0]] = a.filter(function (x) { return typeof x === 'string' && /^[a-z0-9-]+\.[a-z0-9-]+(~[^~,&=#]{1,40})?$/.test(x); }).slice(0, 8);
      });
      WKDAYS.forEach(function (day) {
        var a = b.wk && b.wk[day[0]];
        if (Array.isArray(a)) out.wk[day[0]] = a.filter(function (x) { return typeof x === 'string' && /^[a-z0-9-]+(~[^~,&=#]{1,40})?$/.test(x); }).slice(0, 6);
      });
    }
    return out;
  }
  function weekendCount(b) { return b && b.wk ? b.wk.sat.length + b.wk.sun.length : 0; }
  function cleanName(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').replace(/^ | $/g, '').slice(0, 40); }
  // A day off, or a week of the summer, can be somewhere other than a listed camp: at home, away, or whatever a parent
  // writes in. These three stand in for a program id in a plan and go to the profile like one. What a parent writes
  // in ("Nana’s", "the shore") is kept with the plan on this device only, by date (offWhat and sumWhat).
  var OWN = { home: 'At home or with family', away: 'Away or out of town', other: 'Another plan' };
  var OWN_SHORT = { home: 'At home', away: 'Away', other: 'Another plan' };
  function isOwn(v) { return typeof v === 'string' && Object.prototype.hasOwnProperty.call(OWN, v); }
  function cleanWhat(o) {
    var out = {};
    if (o && typeof o === 'object') Object.keys(o).slice(0, 140).forEach(function (d) { if (/^\d{4}-\d{2}-\d{2}$/.test(d)) { var t = cleanName(o[d]); if (t) out[d] = t; } });
    return out;
  }
  function cleanAge(a) { return /^\d{1,2}$/.test(String(a == null ? '' : a)) ? String(a) : ''; }
  // A day-off plan is { "2026-10-09": "program-id" } ("home", "away" or "other" for a day with no listed camp); own prices are { "program.school": { a: 120, per: "month" } }.
  function cleanOff(o) {
    var out = {};
    if (o && typeof o === 'object') Object.keys(o).slice(0, 120).forEach(function (d) { if (/^\d{4}-\d{2}-\d{2}$/.test(d) && typeof o[d] === 'string' && /^[a-z0-9-]{1,60}$/.test(o[d])) out[d] = o[d]; });
    return out;
  }
  function cleanPrices(o) {
    var out = {};
    if (o && typeof o === 'object') Object.keys(o).slice(0, 60).forEach(function (k) {
      var v = o[k];
      if (/^[a-z0-9-]+\.[a-z0-9-]+$/.test(k) && v && typeof v.a === 'number' && v.a >= 0 && v.a <= 100000 && /^(week|month|term)$/.test(v.per)) out[k] = { a: v.a, per: v.per };
    });
    return out;
  }
  // A roster added to a share group remembers it: [{ g: group id, k: the child's id there, n: the group's name, c: the first name shared }].
  function cleanLinks(a) {
    return (Array.isArray(a) ? a : []).filter(function (l) { return l && /^[A-Za-z0-9]{6,30}$/.test(l.g || '') && typeof l.k === 'number' && l.k > 0; }).slice(0, 12)
      .map(function (l) { var o = { g: l.g, k: l.k, n: String(l.n == null ? '' : l.n).slice(0, 50), c: String(l.c == null ? '' : l.c).slice(0, 20) }; if (l.s) o.s = 1; return o; });
  }
  // A roster kept in the signed-in person's profile remembers which one: { id: its id there, u: when the two last matched }.
  function cleanProf(p) { return p && typeof p.id === 'number' && p.id > 0 ? { id: p.id, u: typeof p.u === 'number' ? p.u : 0 } : null; }
  // The days off a parent has marked "signed up": only days that have a program on them.
  function cleanOk(o, off) {
    var out = {};
    if (o && typeof o === 'object') Object.keys(o).slice(0, 120).forEach(function (d) { if (o[d] && off[d] && !isOwn(off[d])) out[d] = 1; });
    return out;
  }
  // The same for the summer, where a week can hold more than one camp: { "2027-06-07": [the camps ticked that week] }.
  // Only a camp that is on that week can be ticked, and never a week at home, away or of the parent's own.
  function cleanSumOk(o, w) {
    var out = {};
    if (o && typeof o === 'object') Object.keys(w).forEach(function (d) {
      var a = Array.isArray(o[d]) ? w[d].filter(function (id) { return !isOwn(id) && o[d].indexOf(id) > -1; }) : [];
      if (a.length) out[d] = a;
    });
    return out;
  }
  // A child's summer is { y: 2027, w: { "2027-06-07": [camp ids] }, ok: { "2027-06-07": [camp ids] }, age: "7" }: the
  // camps by the Monday of each week, and which of them are ticked "signed up".
  function cleanSum(s) {
    if (!s || typeof s !== 'object' || typeof s.y !== 'number') return null;
    var w = {};
    if (s.w && typeof s.w === 'object') Object.keys(s.w).slice(0, 20).forEach(function (d) {
      var a = Array.isArray(s.w[d]) ? s.w[d].filter(function (x, i, l) { return typeof x === 'string' && /^[a-z0-9-]{1,60}$/.test(x) && l.indexOf(x) === i; }).slice(0, 6) : [];
      if (/^\d{4}-\d{2}-\d{2}$/.test(d) && a.length) w[d] = a;
    });
    return { y: s.y, w: w, ok: cleanSumOk(s.ok, w), age: cleanAge(s.age) };
  }
  // Dates a parent adds themselves (picture day, pretzel day, a form that's due). Kept on this device only:
  // { id, t: what, d: the day (or the first one), r: 'w' when it repeats every week, w: the children it is for (none = everyone) }.
  function cleanOwn(list) {
    var seen = {}, out = [];
    (Array.isArray(list) ? list : []).forEach(function (o) {
      if (!o || typeof o !== 'object' || out.length >= 200) return;
      var id = String(o.id || ''), t = String(o.t == null ? '' : o.t).replace(/\s+/g, ' ').replace(/^ | $/g, '').slice(0, 60), d = String(o.d || '');
      if (!/^[a-z0-9]{4,14}$/.test(id) || seen[id] || !t || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
      seen[id] = 1;
      out.push({ id: id, t: t, d: d, r: o.r === 'w' ? 'w' : '', w: (Array.isArray(o.w) ? o.w : []).map(function (n) { return cleanName(n).split(' ')[0].slice(0, 20); }).filter(Boolean).slice(0, 6) });
    });
    return out;
  }
  function newKid(name) { return { name: cleanName(name), now: emptyBoard(), next: emptyBoard(), teacher: '', cardNote: '', off: {}, offOk: {}, offWhat: {}, sumWhat: {}, age: '', offNote: '', prices: {}, groups: [], sum: null }; }
  function possessive(name) { return name + '’s'; }
  // Each child's favorites from Kids' Playground (the battle's ranking, "p:<program>" and "c:<camp>" keys), by first
  // name, handed over by the accounts script once the profile is read. The planners offer them first.
  var favsByName = {};
  function setFavs(list) { favsByName = {}; (list || []).forEach(function (x) { if (x && x.name) favsByName[String(x.name).toLowerCase()] = x.fav || []; }); }
  function favsOf(kid) { var n = kid && (kid.name || kid.n); return n ? favsByName[String(n).toLowerCase().split(/\s+/)[0]] || favsByName[String(n).toLowerCase()] || [] : []; }
  function isFav(kid, key) { return favsOf(kid).indexOf(key) > -1; }
  function favFirst(kid, prefix, ids) { var f = favsOf(kid); if (!f.length) return ids; return ids.slice().sort(function (a, b) { var ia = f.indexOf(prefix + a), ib = f.indexOf(prefix + b); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib); }); }
  // A pick is "program.school", optionally followed by "~" and a class or short note.
  function entryKey(e) { var i = e.indexOf('~'); return i < 0 ? e : e.slice(0, i); }
  function entryNote(e) { var i = e.indexOf('~'); return i < 0 ? '' : e.slice(i + 1); }
  function cleanNote(s) { return String(s || '').replace(/[~,&=#\r\n]/g, ' ').replace(/\s+/g, ' ').replace(/^ | $/g, '').slice(0, 40); }
  function makeEntry(key, note) { note = cleanNote(note); return note ? key + '~' + note : key; }
  function findEntry(list, key) { for (var i = 0; i < list.length; i++) if (entryKey(list[i]) === key) return i; return -1; }
  function parse(key) { try { return JSON.parse(store(key) || 'null'); } catch (e) { return null; } }
  function loadRosters() {
    if (rosters) return rosters;
    var raw = parse('pas-rosters');
    if (raw && Array.isArray(raw.kids) && raw.kids.length) {
      rosters = { kid: 0, active: raw.active === 'now' ? 'now' : 'next', wk: !!raw.wk, kids: raw.kids.slice(0, MAX_KIDS).map(function (k) {
        k = k && typeof k === 'object' ? k : {};
        var off0 = cleanOff(k.off);
        return { name: cleanName(k.name), now: cleanBoard(k.now), next: cleanBoard(k.next), teacher: cleanName(k.teacher), cardNote: String(k.cardNote == null ? '' : k.cardNote).slice(0, 110), off: off0, offOk: cleanOk(k.offOk, off0), offWhat: cleanWhat(k.offWhat), sumWhat: cleanWhat(k.sumWhat), age: cleanAge(k.age), offNote: String(k.offNote == null ? '' : k.offNote).slice(0, 110), prices: cleanPrices(k.prices), groups: cleanLinks(k.groups), prof: cleanProf(k.prof), sum: cleanSum(k.sum) };
      }) };
      rosters.sumTitle = cleanName(raw.sumTitle);
      rosters.offTitle = cleanName(raw.offTitle);
      rosters.yearTitle = cleanName(raw.yearTitle);
      rosters.own = cleanOwn(raw.own);
      rosters.offProf = raw.offProf && typeof raw.offProf.u === 'number' ? { u: raw.offProf.u } : null;   // set while the days off are kept in a profile
      rosters.sumProf = raw.sumProf && typeof raw.sumProf.u === 'number' ? { u: raw.sumProf.u } : null;   // set while the summer is kept in a profile
      if (typeof raw.kid === 'number' && raw.kid % 1 === 0 && raw.kid >= 0 && raw.kid < rosters.kids.length) rosters.kid = raw.kid;
    } else {
      // Carry over a board saved before each child had their own roster: it becomes the first child's.
      var old = parse('pas-boards') || { active: parse('pas-board') ? 'now' : 'next', now: parse('pas-board'), next: null };   // someone new starts on the upcoming roster: planning the next term is why most people come
      var name = (old.now && old.now.name) || (old.next && old.next.name) || '';
      var kid = newKid(String(name).replace(/[’']s (week|board|roster)$/i, ''));
      kid.now = cleanBoard(old.now); kid.next = cleanBoard(old.next);
      rosters = { kid: 0, active: old.active === 'now' ? 'now' : 'next', kids: [kid], own: [] };
    }
    return rosters;
  }
  function saveRosters() {
    // A change made here is the parent's say: a plan they had taken out of their profile goes back to keeping itself.
    var kk = rosters.kids && rosters.kids[rosters.kid]; if (kk && kk.profOff) delete kk.profOff;
    delete rosters.sumProfOff; delete rosters.offProfOff;
    store('pas-rosters', JSON.stringify(rosters)); if (window.pasBoard && window.pasBoard.onSave) window.pasBoard.onSave(); if (window.pasSummer && window.pasSummer.onSave) window.pasSummer.onSave(); if (window.pasDaysOff && window.pasDaysOff.onSave) window.pasDaysOff.onSave(); }
  function activeKid() { var r = loadRosters(); return r.kids[r.kid]; }
  // true when every child on this device has a pick, in the days-off planner, for every date of a break
  function offPlanned(dates) {
    if (!dates || !dates.length) return false;
    var raw = rosters || parse('pas-rosters'), kids = raw && Array.isArray(raw.kids) ? raw.kids : [];   // read, never load: this runs before the planners are set up
    return kids.length > 0 && kids.every(function (k) { var off = k && k.off && typeof k.off === 'object' ? k.off : {}; return dates.every(function (x) { return !!off[x]; }); });
  }
  function activeBoard() { var r = loadRosters(); return r.kids[r.kid][r.active]; }
  function kidLabel(k, i) { return k.name || 'Child ' + (i + 1); }
  function countPicks(b) {
    var seen = {};
    DAYS.forEach(function (day) { b.days[day[0]].forEach(function (k) { seen[entryKey(k)] = 1; }); });
    WKDAYS.forEach(function (day) { ((b.wk && b.wk[day[0]]) || []).forEach(function (k) { seen['wk:' + entryKey(k)] = 1; }); });
    return Object.keys(seen).length;
  }


  // ----- Eddie Bulboa, the bulb in the logo, slides across the screen in sunglasses when the last open day in a part of
  // a plan is filled in: a month of days off, every day off, the whole summer, all five days of a week. Once for each
  // on a visit; he gets out of the way by himself (or with Escape), takes no taps, and stands still for anyone who has
  // asked for less motion. He faces left, so he comes in from the right, and what he says sits to his left. -----
  var EDDIE_SRC = (function () { var s = document.currentScript && document.currentScript.src; return s ? s.replace(/assets\/site\.js.*$/, 'bulb.png') : 'bulb.png'; })();
  var SHADES = '<svg class="cheer-shades" viewBox="0 0 327 400" aria-hidden="true" focusable="false"><g class="cheer-shades-on">'
    + '<path d="M146 116L200 105" stroke="#0B2140" stroke-width="8" stroke-linecap="round"/>'
    + '<path d="M66 112Q104 102 148 112Q148 132 138 144Q116 158 90 152Q70 146 66 126Z" fill="#0B2140"/>'
    + '<path d="M60 114L68 112" stroke="#0B2140" stroke-width="6" stroke-linecap="round"/>'
    + '<path d="M84 122L104 116" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" opacity=".85"/>'
    + '<path d="M91 134L98 132" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity=".55"/></g>'
    + '<path class="cheer-glint" d="M112 104l4 12 12 4-12 4-4 12-4-12-12-4 12-4z" fill="#FFFFFF"/></svg>';
  var cheered = {};
  function cheer(kind, key, line) {
    if (cheered[key] || !document.body) return;
    cheered[key] = 1;
    track({ event: 'pas_cheer', what: kind });
    try { document.dispatchEvent(new CustomEvent('pas-cheer', { detail: { what: kind } })); } catch (e) { /* an old browser: nothing else is asked */ }   // the share kit asks once he has gone (step P9b)
    var old = document.querySelector('.cheer'); if (old && old.parentNode) old.parentNode.removeChild(old);
    var calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var box = el('div', 'cheer' + (calm ? ' calm' : '')), train = el('div', 'cheer-train'), bob = el('div', 'cheer-bob'), say = el('div', 'cheer-say'), art = el('div', 'cheer-eddie');
    box.setAttribute('role', 'status');
    say.appendChild(el('b', null, 'You did it!')); say.appendChild(el('span', null, line)); say.appendChild(el('em', null, 'Too cool for school!'));
    var img = el('img'); img.src = EDDIE_SRC; img.alt = ''; img.width = 327; img.height = 400;
    art.appendChild(img); art.insertAdjacentHTML('beforeend', SHADES);
    bob.appendChild(say); bob.appendChild(art); train.appendChild(bob); box.appendChild(train);
    var gone = false;
    var done = function () { if (gone) return; gone = true; if (box.parentNode) box.parentNode.removeChild(box); document.removeEventListener('keydown', esc); };
    var esc = function (e) { if (e.key === 'Escape') done(); };
    document.addEventListener('keydown', esc);
    if (calm) { var x = el('button', 'cheer-x', 'Close'); x.type = 'button'; x.addEventListener('click', done); say.appendChild(x); }
    document.body.appendChild(box);
    window.setTimeout(done, calm ? 9000 : 7400);
  }
  window.pasCheer = cheer;

  // ----- a month of squares, for My kids' calendar and the days-off planner -----
  // box is emptied and gets the month's name between two arrows, then the grid. o: month ('YYYY-MM'), months (the ones
  // the arrows move through), today, caption, marks(iso) -> [{ cls, text, ink }], off(iso), onMonth(month), onDay(iso).
  // A day with something on it is a button; the page that asked says which one is picked with calPick().
  function calFullDay(iso) { return new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }); }
  function calPick(box, iso) { all(box, '.cal-day').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-d') === iso)); }); }
  function calMonthView(box, o) {
    var NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    box.textContent = '';
    var y = +o.month.slice(0, 4), mo = +o.month.slice(5) - 1, at = o.months.indexOf(o.month), title = NAMES[mo] + ' ' + y;
    var head = el('div', 'cal-head'), prev = el('button', 'btn cal-nav', '‹'), next = el('button', 'btn cal-nav', '›'), h = el('h4', 'cal-title', title);
    prev.type = next.type = 'button'; prev.setAttribute('aria-label', 'The month before'); next.setAttribute('aria-label', 'The month after');
    prev.disabled = at <= 0; next.disabled = at < 0 || at >= o.months.length - 1;
    h.setAttribute('aria-live', 'polite');
    var go = function (n) { return function () {   // the page redraws the month; the keyboard stays on the arrow that was pressed, or the other one at either end
      o.onMonth(o.months[at + n]);
      var navs = all(box, '.cal-nav'), b = navs[n < 0 ? 0 : 1]; if (b && b.disabled) b = navs[n < 0 ? 1 : 0]; if (b) b.focus();
    }; };
    prev.addEventListener('click', go(-1)); next.addEventListener('click', go(1));
    head.appendChild(prev); head.appendChild(h); head.appendChild(next); box.appendChild(head);
    var table = el('table', 'cal-grid'), cap = el('caption', 'vh', title + ', ' + o.caption), thead = el('thead'), hr = el('tr'), tbody = el('tbody');
    [['Sunday', 'Sun'], ['Monday', 'Mon'], ['Tuesday', 'Tue'], ['Wednesday', 'Wed'], ['Thursday', 'Thu'], ['Friday', 'Fri'], ['Saturday', 'Sat']].forEach(function (d) { var th = el('th'); th.scope = 'col'; var ab = el('abbr', null, d[1]); ab.title = d[0]; th.appendChild(ab); hr.appendChild(th); });
    thead.appendChild(hr); table.appendChild(cap); table.appendChild(thead);
    var lead = new Date(Date.UTC(y, mo, 1, 12)).getUTCDay(), days = new Date(Date.UTC(y, mo + 1, 0, 12)).getUTCDate(), tr = el('tr');
    for (var i = 0; i < lead; i++) tr.appendChild(el('td', 'cal-pad'));
    for (var d = 1; d <= days; d++) {
      var iso = o.month + '-' + ('0' + d).slice(-2), marks = o.marks(iso), td = el('td');
      td.className = (iso < o.today ? 'cal-past ' : '') + (iso === o.today ? 'cal-today ' : '') + (o.off(iso) ? 'cal-off' : '');
      if (marks.length) {
        var btn = el('button', 'cal-day'); btn.type = 'button'; btn.setAttribute('data-d', iso); btn.setAttribute('aria-pressed', 'false');
        btn.setAttribute('aria-label', calFullDay(iso) + ': ' + marks.map(function (x) { return x.say || x.text; }).join('; '));
        btn.appendChild(el('span', 'cal-n', String(d)));
        var ms = el('span', 'cal-marks');
        marks.slice(0, marks.length > 4 ? 3 : 4).forEach(function (x) { var sp = el('span', 'cal-m ' + x.cls, x.text); if (x.ink) sp.style.setProperty('--mk', x.ink[1]); ms.appendChild(sp); });
        if (marks.length > 4) ms.appendChild(el('span', 'cal-more', '+ ' + (marks.length - 3) + ' more'));
        btn.appendChild(ms);
        btn.addEventListener('click', (function (iso2) { return function () { o.onDay(iso2); }; })(iso));
        td.appendChild(btn);
      } else td.appendChild(el('span', 'cal-n', String(d)));
      tr.appendChild(td);
      if ((lead + d) % 7 === 0 && d < days) { tbody.appendChild(tr); tr = el('tr'); }
    }
    while (tr.children.length < 7) tr.appendChild(el('td', 'cal-pad'));
    tbody.appendChild(tr); table.appendChild(tbody); box.appendChild(table);
  }

  // ----- the to-do list of camp sign-ups, as the To do page draws it: once for the days off and once for the summer.
  // A "day" here is a day off or a week of the summer. o: kids ([{ label }]), days ([{ d, name }]), picks(kid, iso) -> the
  // ids on it, isOk(kid, iso, id), unit (['day', 'days']), day(iso) for its words, program(id) -> { name, href, go },
  // note(id, iso) for what to check with the camp, can(kid), tick(kid, id, [iso], on, focusId), id (a prefix for the
  // boxes), plan (where it is planned), clear (said when everything is ticked), openWords(n) to count what has no plan
  // yet, and open/onToggle for the "Signed up" list. Returns the counts. -----
  function signupTodo(box, o) {
    var many = o.kids.length > 1, groups = [], by = {}, done = [], open = 0;
    o.kids.forEach(function (k, i) {
      o.days.forEach(function (d) {
        var ids = o.picks(k, d.d);
        if (!ids.length) { open++; return; }
        ids.forEach(function (v) {
          if (isOwn(v)) return;
          if (o.isOk(k, d.d, v)) { done.push({ k: k, i: i, d: d, v: v }); return; }
          var key = i + ':' + v; if (!by[key]) { by[key] = { k: k, i: i, v: v, days: [] }; groups.push(by[key]); }
          by[key].days.push(d);
        });
      });
    });
    var left = groups.reduce(function (n, g) { return n + g.days.length; }, 0), out = { left: left, done: done.length, open: open };
    var units = function (n) { return n + ' ' + o.unit[n === 1 ? 0 : 1]; };
    box.textContent = '';
    var dayBox = function (k, i, d, v, checked) {
      var id = o.id + i + '-' + d.d + '-' + v, lab = el('label', 'sum-ok' + (checked ? ' on' : '')), cb = el('input'); cb.type = 'checkbox'; cb.checked = checked; cb.id = id; cb.disabled = !o.can(k);
      lab.appendChild(cb); lab.appendChild(document.createTextNode(' ')); lab.appendChild(el('b', null, o.day(d.d))); if (d.name) lab.appendChild(el('span', 'hint', ' ' + d.name));
      cb.addEventListener('change', function () { o.tick(k, v, [d.d], cb.checked, id); });
      return lab;
    };
    if (!left && done.length) box.appendChild(el('p', 'todo-clear', o.clear));
    if (left) {
      var ul = el('ul', 'todo-list');
      groups.forEach(function (g) {
        var p = o.program(g.v), li = el('li', 'todo-item'), head = el('div', 'todo-head'), a = el('a', null, p.name), hb = el('b'); a.href = p.href; hb.appendChild(a); head.appendChild(hb);
        if (many && g.k.label) head.appendChild(el('span', 'todo-who', 'for ' + g.k.label));
        head.appendChild(el('span', 'hint', units(g.days.length)));
        li.appendChild(head);
        var dl = el('ul', 'todo-days');
        g.days.forEach(function (d) { var row = el('li'), nt = o.note(g.v, d.d); row.appendChild(dayBox(g.k, g.i, d, g.v, false)); if (nt) row.appendChild(el('span', 'todo-ask', nt)); dl.appendChild(row); });
        li.appendChild(dl);
        var acts = el('div', 'actions');
        if (p.go) { var go = el('a', 'btn primary', 'Go to its sign-up page'); go.href = p.go; go.target = '_blank'; go.rel = 'noopener'; go.setAttribute('data-track', 'camp'); acts.appendChild(go); }
        if (g.days.length > 1 && o.can(g.k)) { var allB = el('button', 'clear', 'Tick all ' + g.days.length); allB.type = 'button'; allB.addEventListener('click', function () { o.tick(g.k, g.v, g.days.map(function (d) { return d.d; }), true, o.id + 'none'); }); acts.appendChild(allB); }
        if (acts.childNodes.length) li.appendChild(acts);
        ul.appendChild(li);
      });
      box.appendChild(ul);
    }
    if (open) {
      var op = el('p', 'hint todo-open', o.openWords(open) + ' no plan yet. '), ol = el('a', null, 'Choose a plan for ' + (open === 1 ? 'it' : 'them')); ol.href = o.plan;
      op.appendChild(ol); op.appendChild(document.createTextNode('.')); box.appendChild(op);
    }
    if (done.length) {
      var dd = el('details', 'todo-done'), dul = el('ul', 'todo-days');
      dd.open = !!o.open; dd.addEventListener('toggle', function () { o.onToggle(dd.open); });
      dd.appendChild(el('summary', null, 'Signed up: ' + units(done.length)));
      done.forEach(function (it) { var row = el('li'); row.appendChild(dayBox(it.k, it.i, it.d, it.v, true)); row.appendChild(el('span', 'hint', o.program(it.v).name + (many && it.k.label ? ', for ' + it.k.label : ''))); dul.appendChild(row); });
      dd.appendChild(dul); box.appendChild(dd);
    }
    return out;
  }
  // A tick goes wherever the days-off plan lives: into the profile's copy (keep sends it), or onto this device.
  // then(saved, problem): the profile's plan as the server now has it, or the words for what went wrong.
  function tickSignup(k, list, on, daysoff, keep, then) {
    if (daysoff && k.pk && keep) {
      var was = (k.pk.ok || []).slice(), now = was.filter(function (d) { return list.indexOf(d) < 0; });
      if (on) list.forEach(function (d) { now.push(d); });
      k.pk.ok = now.sort();
      keep({ y: daysoff.y, kids: daysoff.kids.map(function (x) { return { name: x.name, d: x.d, ok: x.ok || [] }; }) }, function (r) {
        if (r && r.ok && r.daysoff) then(r.daysoff, ''); else { k.pk.ok = was; then(null, (r && r.message) || 'That didn’t save. Try again.'); }
      });
      return;
    }
    if (!k.dev) { then(null, ''); return; }
    if (!k.dev.offOk) k.dev.offOk = {};
    list.forEach(function (d) { if (on) k.dev.offOk[d] = 1; else delete k.dev.offOk[d]; });
    saveRosters(); then(null, '');
  }
  // The same for a camp on weeks of the summer: id, ticked or not on each week in list (Mondays).
  function tickWeek(k, id, list, on, summer, keep, then) {
    var put = function (ok, w) {   // what is ticked after this tap, as a new set
      var next = {}; Object.keys(ok || {}).forEach(function (d) { next[d] = ok[d].filter(function (x) { return x !== id || list.indexOf(d) < 0; }); });
      if (on) list.forEach(function (d) { next[d] = (next[d] || []).concat(id); });
      return cleanSumOk(next, w);
    };
    if (summer && k.pk && keep) {
      var was = k.pk.ok;
      k.pk.ok = put(was, k.pk.w);
      keep({ y: summer.y, kids: summer.kids.map(function (x) { return { name: x.name, w: x.w, ok: x.ok || {} }; }) }, function (r) {
        if (r && r.ok && r.summer) then(r.summer, ''); else { k.pk.ok = was; then(null, (r && r.message) || 'That didn’t save. Try again.'); }
      });
      return;
    }
    if (!k.dev || !k.dev.sum) { then(null, ''); return; }
    k.dev.sum.ok = put(k.dev.sum.ok, k.dev.sum.w);
    saveRosters(); then(null, '');
  }

  // ----- the To do page: what is left to sign up for, from the days-off plan and the summer, each from the profile when
  // it is kept there and otherwise from this device -----
  var todoPage = document.getElementById('todo-page');
  if (todoPage) (function () {
    var td = JSON.parse(document.getElementById('todo-data').textContent), S = td.summer;
    var $t = function (id) { return document.getElementById(id); }, statusEl = $t('todo-status');
    var n0 = new Date(), today0 = n0.getFullYear() + '-' + ('0' + (n0.getMonth() + 1)).slice(-2) + '-' + ('0' + n0.getDate()).slice(-2);
    var friday = function (iso) { var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 4); return d.toISOString().slice(0, 10); };
    var days = td.offDays.filter(function (d) { return d.d >= today0; }), profile = null, keep = {};
    var weeks = S ? S.weeks.filter(function (w) { return friday(w.d) >= today0; }) : [], weekAt = {};   // a camp week counts until its Friday
    if (S) S.weeks.forEach(function (w, i) { weekAt[w.d] = { i: i, label: w.label }; });
    var shut = { off: true, sum: true };   // the two "Signed up" lists, closed until they're opened
    var dayWords = function (iso) { return new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }); };
    var named = function (kids) { kids.forEach(function (k, i) { k.label = k.name || (kids.length > 1 ? 'Child ' + (i + 1) : ''); }); return kids; };
    var offModel = function () {
      var po = profile && profile.daysoff && profile.daysoff.y === td.year ? profile.daysoff : null;
      var offOf = function (o) { var out = {}; days.forEach(function (d) { var v = o && o[d.d]; if (isOwn(v) || (typeof v === 'string' && td.programs[v])) out[d.d] = v; }); return out; };
      var okOf = function (off, ticked) { var out = {}; Object.keys(off).forEach(function (d) { if (!isOwn(off[d]) && ticked(d)) out[d] = 1; }); return out; };
      var kids = po
        ? po.kids.map(function (pk) { var off = offOf(pk.d); return { name: cleanName(pk.name).split(' ')[0], off: off, ok: okOf(off, function (d) { return Array.isArray(pk.ok) && pk.ok.indexOf(d) > -1; }), pk: pk }; })
        : loadRosters().kids.map(function (k) { var off = offOf(k.off); return { name: cleanName(k.name).split(' ')[0], off: off, ok: okOf(off, function (d) { return !!(k.offOk && k.offOk[d]); }), dev: k }; });
      return { kids: named(kids.filter(function (k) { return Object.keys(k.off).length > 0; })), kept: po };
    };
    var sumModel = function () {
      var ps = S && profile && profile.summer && profile.summer.y === S.year ? profile.summer : null;
      var weeksOf = function (w) { var out = {}; weeks.forEach(function (wk) { var a = (w && Array.isArray(w[wk.d]) ? w[wk.d] : []).filter(function (id) { return isOwn(id) || (typeof id === 'string' && S.camps[id]); }); if (a.length) out[wk.d] = a; }); return out; };
      var kids = !S ? [] : ps
        ? ps.kids.map(function (pk) { var w = weeksOf(pk.w); return { name: cleanName(pk.name).split(' ')[0], w: w, ok: cleanSumOk(pk.ok, w), pk: pk }; })
        : loadRosters().kids.map(function (k) { var mine = k.sum && k.sum.y === S.year ? k.sum : null, w = weeksOf(mine && mine.w); return { name: cleanName(k.name).split(' ')[0], w: w, ok: cleanSumOk(mine && mine.ok, w), dev: k }; });
      return { kids: named(kids.filter(function (k) { return Object.keys(k.w).length > 0; })), kept: ps };
    };
    // "From the summer plan kept in your profile. Open the plan."
    var source = function (box, words, kept, href) {
      box.textContent = 'From ' + words + (kept ? ' kept in your profile. ' : ' on this device. ');
      var pl = el('a', null, 'Open the plan'); pl.href = href; box.appendChild(pl); box.appendChild(document.createTextNode('.'));
    };
    var draw = function (focusId) {
      var off = offModel(), sum = sumModel(), left = 0, any = false;
      var ticked = function (kept, on, n, unit, id) { return function (saved, problem) {
        if (saved) profile[unit === 'days' ? 'daysoff' : 'summer'] = saved;
        statusEl.textContent = problem || (kept ? 'Saved.' : '');
        var e = { event: 'pas_todo', action: on ? 'signed_up' : 'signed_up_undo' }; e[unit] = n; track(e);
        draw(id);
      }; };
      var n = signupTodo($t('todo-list'), {
        kids: off.kids, days: days, unit: ['day', 'days'], day: dayWords, id: 'todo-', plan: td.offPage + '#plan', open: !shut.off, onToggle: function (o) { shut.off = !o; },
        picks: function (k, d) { return k.off[d] ? [k.off[d]] : []; },
        isOk: function (k, d) { return !!k.ok[d]; },
        clear: 'You’re signed up for every camp day in your plan.',
        openWords: function (x) { return x + (x === 1 ? ' day off has' : ' days off have'); },
        program: function (v) { var p = td.programs[v]; return { name: p.n, href: p.href, go: p.go }; },
        note: function (v, d) { return td.programs[v].off.indexOf(d) > -1 ? '' : 'It hasn’t posted this date. Ask if it’s open.'; },
        can: function (k) { return off.kept ? !!(k.pk && keep.daysoff) : !!k.dev; },
        tick: function (k, v, list, on, id) { if (off.kept) statusEl.textContent = 'Saving…'; tickSignup(k, list, on, off.kept, keep.daysoff, ticked(off.kept, on, list.length, 'days', id)); }
      });
      $t('todo-off').hidden = !off.kids.length; left += n.left; any = any || !!(n.left || n.done);
      if (off.kids.length) source($t('todo-src'), 'the days-off plan', off.kept, td.offPage + '#plan');
      if (S) {
        n = signupTodo($t('todo-sum-list'), {
          kids: sum.kids, days: weeks.map(function (w) { return { d: w.d, name: '' }; }), unit: ['week', 'weeks'], day: function (d) { return weekAt[d].label; }, id: 'todo-w', plan: td.sumPage + '#plan', open: !shut.sum, onToggle: function (o) { shut.sum = !o; },
          picks: function (k, d) { return k.w[d] || []; },
          isOk: function (k, d, v) { return !!k.ok[d] && k.ok[d].indexOf(v) > -1; },
          clear: 'You’re signed up for every camp week in your plan.',
          openWords: function (x) { return x + (x === 1 ? ' week of summer' : ' weeks of summer') + (sum.kids.length > 1 ? ', counting each child,' : '') + (x === 1 ? ' has' : ' have'); },   // there are only so many weeks in a summer
          program: function (v) { var c = S.camps[v]; return { name: c.n, href: c.href, go: c.go }; },
          note: function (v, d) { var c = S.camps[v]; return !c.w.length ? 'It hasn’t listed dates. Check with the camp.' : c.w.indexOf(weekAt[d].i) < 0 ? 'It didn’t list this week. Check with the camp.' : c.x ? '' : 'The week it ran in ' + c.y + '. Check the ' + S.year + ' dates.'; },
          can: function (k) { return sum.kept ? !!(k.pk && keep.summer) : !!k.dev; },
          tick: function (k, v, list, on, id) { if (sum.kept) statusEl.textContent = 'Saving…'; tickWeek(k, v, list, on, sum.kept, keep.summer, ticked(sum.kept, on, list.length, 'weeks', id)); }
        });
        $t('todo-sum').hidden = !sum.kids.length; left += n.left; any = any || !!(n.left || n.done);
        if (sum.kids.length) source($t('todo-sum-src'), 'the summer plan', sum.kept, td.sumPage + '#plan');
      }
      $t('todo-none').hidden = any;
      todoPage.setAttribute('data-left', String(left));
      var f = focusId && (document.getElementById(focusId) || $t(/^todo-w/.test(focusId) ? 'todo-sum-list' : 'todo-list').querySelector('input[type=checkbox], a, summary'));
      if (f && f.focus) f.focus();
    };
    window.pasTodo = { show: function (p, send) { profile = p; keep = send || {}; draw(); } };
  })();

  // ----- days off: for each day school is closed, where each child will be. Kept with the rosters, on this device. -----
  var planEl = document.querySelector('[data-off-plan]');
  if (planEl) (function () {
    var od = JSON.parse(document.getElementById('off-data').textContent);
    var $o = function (sel) { return planEl.querySelector(sel); };
    var now0 = new Date(), today0 = now0.getFullYear() + '-' + ('0' + (now0.getMonth() + 1)).slice(-2) + '-' + ('0' + now0.getDate()).slice(-2);
    od.days.forEach(function (d, i) { d.i = i; });
    var days = od.days.filter(function (d) { return d.d >= today0; });   // a day that has gone by since the site was built drops out
    var daysEl = $o('#off-days'), stripEl = $o('#off-strip'), countEl = $o('#off-count'), openEl = $o('#off-open');
    var toolsEl = $o('#off-tools'), statusEl = $o('#off-status'), nameBox = $o('#off-name'), ageBox = $o('#off-age');
    var kidsRow = $o('#off-kids'), kidAdd = $o('#off-kid-add'), kidDrop = $o('#off-kid-drop');
    var dropSure = null, dropSureFor = -1;   // the open "remove this child?" ask, if any
    var chart = document.querySelector('.off-chart'), chartNote = document.getElementById('off-chart-note');
    var HOME = 'home', OTHER = 'other';
    var ids = Object.keys(od.programs).sort(function (a, b) { return od.programs[a].name.localeCompare(od.programs[b].name); });
    var r = loadRosters();
    var kid = function () { return r.kids[r.kid]; };
    // What a day's pick is called: a camp's name, or for a day at home, away or with a plan of the parent's own, the
    // words they wrote in for that day on this device, else the plain label.
    var whatOf = function (k, d) { return (d && k && k.offWhat && k.offWhat[d.d]) || ''; };
    var label = function (v, d, k) { return isOwn(v) ? whatOf(k || kid(), d) || OWN[v] : od.programs[v] ? od.programs[v].name : ''; };
    var pickOf = function (k, d) { var v = k.off[d.d]; return v && (isOwn(v) || od.programs[v]) ? v : ''; };
    // Does a camp take this child's age? With no age set, or a camp that posts no ages or grades, yes. 14 means 14 and up.
    var fitsAge = function (k, id) { var age = k.age, a = od.programs[id] && od.programs[id].a; return !age || !a || (+age >= a[0] && (+age <= a[1] || a[1] >= 14)); };
    var plannedOf = function (k) { return days.filter(function (d) { return pickOf(k, d); }); };
    // The child's own programs: a day off that falls on a weekday the child already goes somewhere, and that
    // somewhere runs a camp that day, is the obvious pick. The roster is the current session's, or the upcoming one
    // when the current is empty (the rule My kids' calendar uses). Nothing is filled in by itself: each is a tap.
    var WEEKDAY = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    var weekdayOf = function (iso) { return WEEKDAY[new Date(iso + 'T12:00:00Z').getUTCDay()]; };
    var rosterOf = function (k) { var has = function (b) { return b && b.days && countPicks(b) ? b : null; }; return has(k.now) || has(k.next); };
    var ownFor = function (k, d) {   // programs on the child's roster that weekday that run camps on days off, the ones that posted this date first
      var b = rosterOf(k); if (!b) return [];
      var ids = [], seen = {};
      (b.days[weekdayOf(d.d)] || []).forEach(function (e) { var id = entryKey(e).split('.')[0]; if (od.programs[id] && !seen[id]) { seen[id] = 1; ids.push(id); } });
      return ids.sort(function (x, y) { return (d.camps.indexOf(y) > -1 ? 1 : 0) - (d.camps.indexOf(x) > -1 ? 1 : 0); });
    };
    var dayName = function (d) { return DAYS.filter(function (x) { return x[0] === weekdayOf(d.d); }).map(function (x) { return x[1]; })[0] || ''; };
    // the days with nothing on them yet where one of the child's own programs posted a camp that takes the child's age
    var fillable = function (k) { return days.filter(function (d) { return !pickOf(k, d) && ownFor(k, d).some(function (id) { return d.camps.indexOf(id) > -1 && fitsAge(k, id); }); }); };
    var fillPick = function (k, d) { return ownFor(k, d).filter(function (id) { return d.camps.indexOf(id) > -1 && fitsAge(k, id); })[0]; };
    var filled = null;   // the last one-tap fill: { kid, days: [[iso, id]] }, so it can be put back
    var planners = function () { return r.kids.map(function (k, i) { return { k: k, i: i, name: k.name || (r.kids.length > 1 ? 'Child ' + (i + 1) : '') }; }).filter(function (x) { return plannedOf(x.k).length > 0; }); };
    var posted = function (v, d) { return isOwn(v) || d.camps.indexOf(v) > -1; };
    // Putting a camp on a day isn't signing up for it. A parent ticks a day once they have, and the page keeps the list
    // of what is left: a mark of their own, kept with the plan, that the site has no way to check.
    var okOf = function (k, d) { var v = pickOf(k, d); return !!v && !isOwn(v) && !!(k.offOk && k.offOk[d.d]); };
    var needOf = function (k, d) { var v = pickOf(k, d); return !!v && !isOwn(v) && !okOf(k, d); };
    var todoLine = $o('#off-todo-line');
    var say = function (t) { statusEl.textContent = t || ''; };
    var ev = function (action, more) { var o = { event: 'pas_dayoff', action: action, days_planned: plannedOf(kid()).length, children: r.kids.length }; if (more) Object.keys(more).forEach(function (x) { o[x] = more[x]; }); track(o); };
    var openDay = '';
    var setOk = function (k, list, on, how, focusId) {
      if (!k.offOk) k.offOk = {};
      list.forEach(function (d) { if (on) k.offOk[d.d] = 1; else delete k.offOk[d.d]; });
      saveRosters();
      ev(on ? 'signed_up' : 'signed_up_undo', { method: how, days: list.length });
      if (list.length === 1) say(on ? 'Marked: signed up for ' + label(pickOf(k, list[0]), list[0], k) + ' on ' + list[0].label + '.' : list[0].label + ' is back on your to-do list.');
      else say(on ? 'Marked: signed up for ' + list.length + ' days.' : '');
      draw();
      var f = focusId && document.getElementById(focusId);   // the page was redrawn: put the keyboard back where it was
      if (f && f.focus) f.focus();
    };
    // the days as a list (how the page opens) or as a calendar, a month at a time; the choice is kept on this device
    var monthBox = $o('#off-month'), viewBtns = all(planEl, '#off-views .vs'), shareEmpty = $o('#off-share-empty');
    // Signed in, "Who's open each day off" is the planner's third view, so it isn't lost further down the page. The
    // chart itself is moved here from its own section, which then goes (signed out, that section is where it stays).
    var chartSlot = $o('#off-chart-slot'), chartBlock = document.getElementById('off-chart-block'), chartSec = document.getElementById('chart');
    var chartIn = !!(chartSlot && chartBlock && chartSec && mayPlan());
    if (chartIn) { chartSlot.appendChild(chartBlock); chartSec.hidden = true; if (window.pasJump) window.pasJump(); }
    viewBtns.forEach(function (b) { if (b.getAttribute('data-view') === 'chart' && !chartIn) b.hidden = true; });
    var kept = store('pas-off-view');
    var offView = kept === 'cal' && monthBox ? 'cal' : kept === 'chart' && chartIn ? 'chart' : 'list', offMonth = '', offDay = '';
    // "Make it a calendar" is the planner's fourth view once any child has a day planned: the picture to print or
    // send. It is never the view the page opens on, so it isn't kept.
    var canCard = function () { return !!(cardBox && canvas && canvas.getContext && canvas.toBlob) && planners().length > 0; };
    var dayAt = function (iso) { for (var i = 0; i < days.length; i++) if (days[i].d === iso) return days[i]; return null; };
    var offMonths = function () {
      var out = [];
      if (!days.length) return out;
      for (var y = +days[0].d.slice(0, 4), m = +days[0].d.slice(5, 7), last = days[days.length - 1].d.slice(0, 7), g = 0; g < 24; g++) {
        var mk = y + '-' + ('0' + m).slice(-2);
        if (mk > last) break;
        out.push(mk);
        if (++m > 12) { m = 1; y++; }
      }
      return out;
    };
    var firstIn = function (mk) { var inMonth = days.filter(function (d) { return d.d.slice(0, 7) === mk; }); return (inMonth.filter(function (d) { return !pickOf(kid(), d); })[0] || inMonth[0] || { d: '' }).d; };
    viewBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        var want = b.getAttribute('data-view');
        offView = want === 'cal' && monthBox ? 'cal' : want === 'chart' && chartIn ? 'chart' : want === 'card' ? 'card' : 'list'; if (offView !== 'card') store('pas-off-view', offView); openDay = '';
        track({ event: 'pas_dayoff', action: 'view_' + offView, children: r.kids.length });
        draw();
      });
    });
    // The last open day of a month, or of the whole year, brings Eddie in his sunglasses.
    var monthName = function (mk) { return ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][+mk.slice(5) - 1]; };
    var doneNow = function (k) { var o = { all: days.length > 0, m: {} }; days.forEach(function (d) { var mk = d.d.slice(0, 7); if (!(mk in o.m)) o.m[mk] = true; if (!pickOf(k, d)) { o.m[mk] = false; o.all = false; } }); return o; };
    var cheerOff = function (was) {
      var me = kid(), now = doneNow(me), line = '';
      if (now.all && !was.all) {
        var others = r.kids.filter(function (k) { return k !== me && plannedOf(k).length > 0 && !doneNow(k).all; });
        line = others.length && me.name ? 'You planned ' + possessive(me.name) + ' whole year.' : 'You planned the whole year.';
        cheer('days_off_year', 'off-year-' + r.kid, line);
      } else {
        var fresh = Object.keys(now.m).filter(function (mk) { return now.m[mk] && !was.m[mk]; }).sort();
        if (!fresh.length) return;
        line = fresh.length === 1 ? monthName(fresh[0]) + ' is planned.' : fresh.length === 2 ? monthName(fresh[0]) + ' and ' + monthName(fresh[1]) + ' are planned.' : fresh.length + ' more months are planned.';
        cheer('days_off_month', 'off-' + r.kid + '-' + fresh.join(), line);
      }
      if (line) say('You did it! ' + line + ' Too cool for school!');
    };
    // One place a day: picking the same one again takes it off, picking another replaces it.
    var set = function (d, val, how, what) {
      var me = kid(), was = pickOf(me, d), p = od.programs[val], done0 = doneNow(me);
      if (!me.offWhat) me.offWhat = {};
      if (val && (val !== was || (isOwn(val) && what !== undefined))) { me.off[d.d] = val; track({ event: 'pas_dayoff_pick', program_id: val, day: d.d, method: how }); if (!isOwn(val)) hit('p:' + val, 'plan'); }
      else { delete me.off[d.d]; val = ''; }
      if (isOwn(val) && what !== undefined) { if (cleanName(what)) me.offWhat[d.d] = cleanName(what); else delete me.offWhat[d.d]; }   // the words stay on this device
      else if (!isOwn(val)) delete me.offWhat[d.d];
      if (me.offOk) delete me.offOk[d.d];   // a different place, or none: whatever was signed up for is no longer the plan
      saveRosters();
      say(val ? label(val, d) + ' is on ' + d.label + '.' + (p && !posted(val, d) ? (p.n ? ' It hasn’t posted that date, so ask if it’s open.' : ' It hasn’t posted any dates, so ask if it’s open.') : '') : label(was) + ' is off ' + d.label + '.');
      draw();
      if (val) cheerOff(done0);
    };
    // The other days of the same break this pick could cover: days with nothing on them yet, and for a program only the dates it posted.
    var restOfBreak = function (d, v) { return days.filter(function (x) { return x.b === d.b && x.d !== d.d && !pickOf(kid(), x) && (isOwn(v) || x.camps.indexOf(v) > -1); }); };
    var option = function (v, d, small) {
      var b = el('button', 'sum-opt' + (isOwn(v) ? ' own' : '')); b.type = 'button';
      b.appendChild(el('b', null, isOwn(v) ? OWN[v] : label(v, d)));
      if (small) b.appendChild(el('small', null, small));
      b.addEventListener('click', function () { openDay = ''; set(d, v, 'day_list'); });
      return b;
    };
    var drawCard = function () { /* set below, once the canvas is ready */ };
    // ----- what is left to sign up for, as one line in the tally: the list itself is the To do page -----
    var drawTodo = function () {
      if (!todoLine) return;
      var left = 0, done = 0;
      planners().forEach(function (x) { days.forEach(function (d) { if (needOf(x.k, d)) left++; else if (okOf(x.k, d)) done++; }); });
      todoLine.textContent = '';
      if (!left && !done) return;
      todoLine.appendChild(document.createTextNode(left ? left + (left === 1 ? ' camp day' : ' camp days') + ' still to sign up for. ' : 'Signed up for every camp day in the plan. '));
      if (od.todo) { var tl = el('a', null, left ? 'See your to-do list' : 'See the list'); tl.href = od.todo; todoLine.appendChild(tl); }
    };
    var draw = function () {
      var me = kid(), mine = plannedOf(me), many = r.kids.length > 1;
      kidsRow.textContent = ''; kidsRow.hidden = !many;
      if (many) r.kids.forEach(function (k, i) {
        var chip = el('button', 'kid', kidLabel(k, i)); chip.type = 'button'; chip.setAttribute('aria-pressed', String(i === r.kid));
        chip.addEventListener('click', function () { r.kid = i; saveRosters(); openDay = ''; say(''); draw(); });
        kidsRow.appendChild(chip);
      });
      kidAdd.hidden = r.kids.length >= MAX_KIDS;
      var bare = !countPicks(me.now) && !countPicks(me.next) && !(me.sum && Object.keys(me.sum.w || {}).length) && !(me.groups || []).length && !me.prof;
      if (dropSure && (dropSureFor !== r.kid || !many || !bare)) dropSure();   // the question was about another child
      kidDrop.hidden = !many || !bare || !!dropSure;   // a child with an after-school roster is removed on the roster page, where share groups are told
      if (document.activeElement !== nameBox) nameBox.value = me.name || '';
      if (!me.name && $o('#off-kid-edit')) $o('#off-kid-edit').open = true;
      daysEl.textContent = ''; stripEl.textContent = '';
      // a sibling's days, to start from
      var same = planEl.querySelector('.sum-same'); if (same) same.parentNode.removeChild(same);
      if (many && !mine.length && offView !== 'card') {
        var others = r.kids.filter(function (k) { return k !== me && plannedOf(k).length > 0; });
        if (others.length) {
          same = el('p', 'sum-same'); same.appendChild(el('span', 'hint', 'Going to the same places? '));
          others.forEach(function (k) {
            var b = el('button', 'clear', 'Copy ' + possessive(kidLabel(k, r.kids.indexOf(k))) + ' days'); b.type = 'button';
            b.addEventListener('click', function () { var done0 = doneNow(me); if (!me.offWhat) me.offWhat = {}; plannedOf(k).forEach(function (d) { me.off[d.d] = k.off[d.d]; var w = whatOf(k, d); if (w) me.offWhat[d.d] = w; else delete me.offWhat[d.d]; }); saveRosters(); ev('copy_sibling'); say('Copied. Change any day that’s different.'); draw(); cheerOff(done0); });
            same.appendChild(b);
          });
          daysEl.parentNode.insertBefore(same, daysEl);
        }
      }
      // days off that fall on a weekday this child already goes somewhere that posted a camp: one tap fills them all
      var sg = planEl.querySelector('.sum-sugg'); if (sg) { sg.parentNode.removeChild(sg); sg = null; }
      if (offView !== 'card' && offView !== 'chart') {
        var fill = fillable(me), who = me.name || (many ? kidLabel(me, r.kid) : 'your child');
        if (fill.length) {
          var progs = []; fill.forEach(function (d) { var n = od.programs[fillPick(me, d)].name; if (progs.indexOf(n) < 0) progs.push(n); });
          var where = progs.length === 1 ? progs[0] : progs.length === 2 ? progs[0] + ' or ' + progs[1] : progs.slice(0, -1).join(', ') + ' or ' + progs[progs.length - 1];
          sg = el('div', 'sum-sugg');
          sg.appendChild(el('p', null, fill.length + ' of ' + possessive(who) + ' days off ' + (fill.length === 1 ? 'falls on a day ' : 'fall on days ') + who + ' already goes to ' + where + ', and ' + (progs.length === 1 ? 'it has' : 'they have') + ' a camp posted.'));
          var fb = el('button', 'btn', fill.length === 1 ? 'Fill that day' : 'Fill those ' + fill.length + ' days'); fb.type = 'button';
          fb.addEventListener('click', function () {
            var done0 = doneNow(me); if (!me.offWhat) me.offWhat = {};
            filled = { kid: r.kid, days: fill.map(function (d) { return [d.d, fillPick(me, d)]; }) };
            filled.days.forEach(function (x) { me.off[x[0]] = x[1]; delete me.offWhat[x[0]]; if (me.offOk) delete me.offOk[x[0]]; });
            saveRosters(); ev('own_fill', { days: filled.days.length });
            say('Done: ' + filled.days.length + (filled.days.length === 1 ? ' day' : ' days') + ' filled from ' + possessive(who) + ' week. Each camp is still its own sign-up.');
            draw(); cheerOff(done0);
          });
          sg.appendChild(fb);
          sg.appendChild(el('span', 'hint', 'A camp day is its own sign-up, at the camp’s own hours and price.'));
        } else if (filled && filled.kid === r.kid && filled.days.some(function (x) { return me.off[x[0]] === x[1]; })) {
          sg = el('div', 'sum-sugg done');
          sg.appendChild(el('p', null, 'Filled ' + filled.days.length + (filled.days.length === 1 ? ' day' : ' days') + ' from ' + possessive(who) + ' week.'));
          var ub = el('button', 'clear', 'Put them back'); ub.type = 'button';
          ub.addEventListener('click', function () {
            filled.days.forEach(function (x) { if (me.off[x[0]] === x[1]) { delete me.off[x[0]]; if (me.offOk) delete me.offOk[x[0]]; } });
            filled = null; saveRosters(); ev('own_fill_undo'); say('Put back.'); draw();
          });
          sg.appendChild(ub);
        }
        if (sg) daysEl.parentNode.insertBefore(sg, daysEl);
      }
      // the calendar, when that's the view: this child's month, then the one day that is picked, as a row to choose on;
      // or the picture of the days off
      // Share/Save (the "card" view): the sharing tools, the profile box and the picture, and nothing to pick on
      planEl.classList.toggle('card-view', offView === 'card');
      viewBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-view') === offView)); });
      if (shareEmpty) shareEmpty.hidden = !(offView === 'card' && !planners().length);
      if (chartSlot) chartSlot.hidden = offView !== 'chart';
      daysEl.hidden = offView === 'chart' || offView === 'card';
      if (monthBox) {
        monthBox.hidden = offView !== 'cal';
        daysEl.classList.toggle('cal-mode', offView === 'cal');
        if (offView === 'cal' && days.length) {
          var months = offMonths();
          if (openDay && dayAt(openDay)) { offDay = openDay; offMonth = openDay.slice(0, 7); }
          if (months.indexOf(offMonth) < 0) offMonth = ((days.filter(function (d) { return !pickOf(me, d); })[0] || days[0]).d).slice(0, 7);
          if (!offDay || offDay.slice(0, 7) !== offMonth || !dayAt(offDay)) offDay = firstIn(offMonth);
          var ink = ['#DAEDFE', '#1763B8'];
          calMonthView(monthBox, {
            month: offMonth, months: months, today: today0, caption: 'days off' + (me.name ? ' for ' + me.name : ''),
            off: function (iso) { return !!dayAt(iso); },
            marks: function (iso) {
              var d = dayAt(iso); if (!d) return [];
              var v = pickOf(me, d);
              var ok = okOf(me, d), need = needOf(me, d);
              return [{ cls: 'm-off', text: d.name }, v ? { cls: 'm-kid' + (posted(v, d) ? '' : ' m-ask') + (ok ? ' m-ok' : need ? ' m-need' : ''), text: isOwn(v) ? whatOf(me, d) || OWN_SHORT[v] : (ok ? '✓ ' : '') + label(v), say: isOwn(v) ? '' : label(v) + (ok ? ', signed up' : ', still to sign up'), ink: ok ? ['#D6F3D2', '#2C8444'] : need ? ['#FFEFA2', '#B88A00'] : ink } : { cls: 'm-kid m-todo', text: 'Not planned', ink: ink }];
            },
            onMonth: function (mk) { offMonth = mk; offDay = firstIn(mk); openDay = ''; draw(); },
            onDay: function (iso) { offDay = iso; openDay = pickOf(kid(), dayAt(iso)) ? '' : iso; draw(); var row = document.getElementById('d-' + iso); if (row && row.scrollIntoView) row.scrollIntoView({ block: 'nearest' }); }
          });
          calPick(monthBox, offDay);
          var key = el('p', 'cal-key');
          [['k-off', 'No school'], ['k-ok', '✓ Signed up'], ['k-need', 'Still to sign up'], ['k-kid', 'At home'], ['k-todo', 'Not planned yet']].forEach(function (x) { var sw = el('span', 'cal-sw'); sw.appendChild(el('i', x[0])); sw.appendChild(document.createTextNode(x[1])); key.appendChild(sw); });
          monthBox.appendChild(key);
          monthBox.appendChild(el('p', 'hint', days.some(function (d) { return d.d.slice(0, 7) === offMonth; }) ? 'Tap a yellow day to choose where ' + (me.name || 'your child') + ' will be.' : 'School is open every weekday this month.'));
        }
      }
      days.forEach(function (d) {
        var v = pickOf(me, d), p = od.programs[v];
        stripEl.appendChild(el('i', v ? 'on' : ''));
        var li = el('li', 'sum-week' + (v ? ' has' : '') + (offView === 'cal' && d.d !== offDay ? ' cal-hide' : '')); li.id = 'd-' + d.d;
        var when = el('div', 'sum-when'); when.appendChild(el('b', null, d.label)); when.appendChild(el('span', 'hint', d.name));
        li.appendChild(when);
        var box = el('div', 'sum-picks');
        if (v) {
          var isOk = okOf(me, d);
          var chip = el('span', 'sum-chip' + (posted(v, d) ? '' : ' ask') + (isOwn(v) ? ' home' : isOk ? ' ok' : ' need'));
          if (p) { var a = el('a', null, p.name); a.href = p.href; chip.appendChild(a); } else chip.appendChild(el('b', null, label(v, d)));
          var bits = p ? (posted(v, d) ? 'Camp posted for this day' : p.n ? 'hasn’t posted this date' : 'no dates posted') : v === OTHER && whatOf(me, d) ? 'written in' : '';
          if (bits) chip.appendChild(el('small', null, bits));
          var x = el('button', 'sum-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Take ' + label(v, d) + ' off ' + d.label);
          x.addEventListener('click', function () { set(d, v, 'day_list'); });
          chip.appendChild(x); box.appendChild(chip);
          if (!isOwn(v)) {   // signed up yet?
            var okL = el('label', 'sum-ok' + (isOk ? ' on' : '')), okB = el('input'); okB.type = 'checkbox'; okB.checked = isOk; okB.id = 'ok-' + d.d;
            okB.setAttribute('aria-label', 'Signed up for ' + label(v, d) + ' on ' + d.label);
            okL.appendChild(okB); okL.appendChild(document.createTextNode(isOk ? ' Signed up' : ' Signed up?'));
            okB.addEventListener('change', function () { setOk(me, [d], okB.checked, 'day_list', 'ok-' + d.d); });
            box.appendChild(okL);
          }
          var rest = restOfBreak(d, v);
          if (rest.length) {
            var fill = el('button', 'clear', 'Same for ' + (rest.length === 1 ? 'the other day' : 'the other ' + rest.length + ' days') + ' of ' + d.name.replace(/^(\S)/, function (c) { return c.toLowerCase(); })); fill.type = 'button';
            fill.addEventListener('click', function () { var done0 = doneNow(me); var w = whatOf(me, d); if (!me.offWhat) me.offWhat = {}; rest.forEach(function (o) { me.off[o.d] = v; if (w) me.offWhat[o.d] = w; else delete me.offWhat[o.d]; }); saveRosters(); ev('fill_break', { days: rest.length }); say('Done: ' + label(v, d) + ' is on ' + (rest.length + 1) + ' days of ' + d.name + '.'); draw(); cheerOff(done0); });
            box.appendChild(fill);
          }
        } else {
          box.appendChild(el('span', 'sum-none', d.camps.length ? (d.camps.length === 1 ? '1 camp posted' : d.camps.length + ' camps posted') : 'No camp posted yet'));
          var sid = fillPick(me, d);
          if (sid) {   // the child's own program that weekday has a camp this day: one tap
            var sb = el('button', 'clear sum-mine-pick', 'Use ' + od.programs[sid].name + ', ' + possessive(me.name || 'your child') + ' ' + dayName(d) + ' program'); sb.type = 'button';
            sb.addEventListener('click', function () { openDay = ''; set(d, sid, 'own_week'); });
            box.appendChild(sb);
          }
        }
        li.appendChild(box);
        var add = el('button', 'btn sum-add', v ? 'Change' : 'Choose'); add.type = 'button';
        add.setAttribute('aria-expanded', openDay === d.d ? 'true' : 'false');
        add.setAttribute('aria-label', (v ? 'Change the plan for ' : 'Choose a plan for ') + d.label);
        add.addEventListener('click', function () { openDay = openDay === d.d ? '' : d.d; draw(); var o = daysEl.querySelector('.sum-choose'); if (o && o.scrollIntoView) o.scrollIntoView({ block: 'nearest' }); });
        li.appendChild(add);
        if (openDay === d.d) {
          var ch = el('div', 'sum-choose');
          // where the child already goes that weekday, when it runs camps on days off: first of all
          var mineIds = ownFor(me, d).filter(function (id) { return id !== v; });
          if (mineIds.length) {
            var mb = el('div', 'sum-own sum-mine');
            mb.appendChild(el('p', 'sum-choose-h', possessive(me.name || 'Your child') + ' ' + dayName(d) + ' program' + (mineIds.length > 1 ? 's' : '')));
            var mg = el('div', 'sum-opts');
            mineIds.forEach(function (id) {
              var mp = od.programs[id], isPosted = d.camps.indexOf(id) > -1;
              mg.appendChild(option(id, d, [isPosted ? 'Camp posted' : mp.n ? 'hasn’t posted this date, ask' : 'no dates posted, ask', mp.h, mp.c, !fitsAge(me, id) && mp.a ? 'ages ' + mp.a[0] + '–' + mp.a[1] + ' by its page' : ''].filter(Boolean).join(' · ')));
            });
            mb.appendChild(mg); ch.appendChild(mb);
          }
          // Not a camp day? At home, away, or whatever the parent writes in: next, so nobody hunts for it among the camps.
          var ownBox = el('div', 'sum-own');
          ownBox.appendChild(el('p', 'sum-choose-h', 'Not a camp day?'));
          var og = el('div', 'sum-opts own-opts');
          if (v !== HOME) og.appendChild(option(HOME, d, 'No camp that day'));
          if (v !== 'away') og.appendChild(option('away', d, 'A trip, or out of town'));
          var wi = el('div', 'sum-writein'), wiLab = el('label', null, v === OTHER ? 'Or change what you wrote in' : 'Or write in your own plan'); wiLab.htmlFor = 'own-' + d.d;
          var wiRow = el('div', 'sum-writein-row'), inp = el('input'), go = el('button', 'btn', v === OTHER ? 'Change it' : 'Use that');
          inp.type = 'text'; inp.id = 'own-' + d.d; inp.maxLength = 40; inp.placeholder = 'Nana’s, the shore, a camp that isn’t listed here'; inp.autocomplete = 'off'; inp.value = v === OTHER ? whatOf(me, d) : '';
          go.type = 'button';
          go.addEventListener('click', function () { var t = cleanName(inp.value); if (!t) { inp.focus(); return; } openDay = ''; set(d, OTHER, 'day_list', t); });
          inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go.click(); } });
          wiRow.appendChild(inp); wiRow.appendChild(go);
          wi.appendChild(wiLab); wi.appendChild(wiRow); wi.appendChild(el('span', 'hint', 'What you write stays on this device.'));
          og.appendChild(wi); ownBox.appendChild(og); ch.appendChild(ownBox);
          // the camps, for this child's age when one is set
          var age = me.age, fits = function (id) { return fitsAge(me, id); };
          var rest = ids.filter(function (id) { return id !== v && mineIds.indexOf(id) < 0; });   // the child's own programs are shown above
          var runs = favFirst(me, 'p:', rest.filter(function (id) { return d.camps.indexOf(id) > -1 && fits(id); }));
          var tooOld = rest.filter(function (id) { return d.camps.indexOf(id) > -1 && !fits(id); });
          var quiet = rest.filter(function (id) { return d.camps.indexOf(id) < 0 && fits(id); });
          ch.appendChild(el('p', 'sum-choose-h', (d.camps.length ? (d.camps.length === 1 ? '1 program has posted a camp for this day' : d.camps.length + ' programs have posted a camp for this day') : 'No listed program has posted a camp for this day yet') + (age && d.camps.length ? (tooOld.length ? ', ' + (runs.length + mineIds.filter(function (id) { return d.camps.indexOf(id) > -1 && fits(id); }).length + (v && d.camps.indexOf(v) > -1 && fits(v) ? 1 : 0)) + ' for age ' + age : ', all for age ' + age) : '')));
          var grid = el('div', 'sum-opts');
          runs.forEach(function (id) { grid.appendChild(option(id, d, [isFav(me, 'p:' + id) ? '★ ' + possessive(me.name || 'their') + ' favorite' : '', od.programs[id].hood, 'Camp posted'].filter(Boolean).join(' · '))); });
          ch.appendChild(grid);
          if (tooOld.length) {
            var mo = el('details', 'sum-more');
            mo.appendChild(el('summary', null, tooOld.length + (tooOld.length === 1 ? ' camp posted for this day doesn’t' : ' camps posted for this day don’t') + ' list age ' + age));
            var g3 = el('div', 'sum-opts'); tooOld.forEach(function (id) { var a = od.programs[id].a; g3.appendChild(option(id, d, [od.programs[id].hood, a ? 'Ages ' + a[0] + '–' + a[1] : ''].filter(Boolean).join(' · '))); }); mo.appendChild(g3);
            ch.appendChild(mo);
          }
          if (quiet.length) {
            var more = el('details', 'sum-more');
            more.appendChild(el('summary', null, quiet.length + (quiet.length === 1 ? ' program that hasn’t' : ' programs that haven’t') + ' posted this date'));
            var g2 = el('div', 'sum-opts'); quiet.forEach(function (id) { g2.appendChild(option(id, d, [od.programs[id].hood, od.programs[id].n ? 'Other dates posted' : 'No dates posted'].filter(Boolean).join(' · '))); }); more.appendChild(g2);
            ch.appendChild(more);
          }
          li.appendChild(ch);
        }
        daysEl.appendChild(li);
      });
      var whose = me.name ? possessive(me.name) + ' days off: ' : many ? possessive(kidLabel(me, r.kid)) + ' days off: ' : '';
      countEl.textContent = mine.length ? whose + mine.length + ' of ' + days.length + ' planned.' : whose + 'Nothing planned yet. ' + days.length + (days.length === 1 ? ' day off is' : ' days off are') + ' still to come this year.';
      var open = days.filter(function (d) { return d.camps.length; }).length;
      openEl.textContent = open ? 'Camps are posted for ' + open + ' of those days so far. Programs post a few months at a time.' : 'No camps are posted yet. Programs post a few months at a time.';
      toolsEl.hidden = !planners().length || offView !== 'card';   // the tools live on Share/Save
      drawTodo();
      // the chart: which boxes are in this child's plan; a day that has gone by loses its column
      if (chart) {
        all(chart, '[data-w]').forEach(function (c) { if (od.days[+c.getAttribute('data-w')].d < today0) c.hidden = true; });
        all(chart, 'tbody tr').forEach(function (tr) {
          var id = tr.getAttribute('data-camp'), p = od.programs[id];
          tr.hidden = mayPlan() && !!p && !fitsAge(me, id);   // a camp that doesn't take this child's age leaves the grid
          if (mayPlan()) all(tr, 'td.on').forEach(function (td) {
            var d = od.days[+td.getAttribute('data-w')], b = td.querySelector('button'), inPlan = pickOf(me, d) === id;
            if (!b) {
              b = el('button'); b.type = 'button';
              b.addEventListener('click', function () { openDay = ''; set(d, id, 'chart'); });
              td.textContent = ''; td.appendChild(b);
            }
            b.setAttribute('aria-pressed', inPlan ? 'true' : 'false');
            b.setAttribute('aria-label', p.name + ', ' + d.label + (inPlan ? ', in your plan' : ''));
            td.classList.toggle('picked', inPlan);
          });
        });
      }
      if (chartNote) chartNote.textContent = [many ? 'Taps go on ' + possessive(kidLabel(me, r.kid)) + ' days off.' : '', me.age ? 'Showing camps that take age ' + me.age + '.' : ''].filter(Boolean).join(' ');
      if (ageBox && document.activeElement !== ageBox) ageBox.value = me.age || '';
      drawCard();
    };
    // ----- children -----
    nameBox.addEventListener('input', function () { kid().name = cleanName(nameBox.value); saveRosters(); draw(); });
    if (ageBox) ageBox.addEventListener('change', function () { kid().age = cleanAge(ageBox.value); saveRosters(); openDay = ''; draw(); ev('age'); });
    kidAdd.addEventListener('click', function () {
      if (r.kids.length >= MAX_KIDS) return;
      r.kids.push(newKid('')); r.kid = r.kids.length - 1; saveRosters(); openDay = '';
      ev('sibling_add'); say('Added. Type a first name if you’d like it on the calendar.'); draw();
      if (nameBox.focus) nameBox.focus();
    });
    kidDrop.addEventListener('click', function () {
      if (r.kids.length < 2 || dropSure) return;
      dropSureFor = r.kid;
      dropSure = askSure(kidDrop, 'Remove ' + kidLabel(kid(), r.kid) + ' and their days off?', 'Yes, remove', function () {
        if (r.kids.length < 2) return;
        r.kids.splice(r.kid, 1); r.kid = Math.max(0, r.kid - 1); saveRosters(); openDay = ''; say('Removed.'); draw();
      }, function () { dropSure = null; dropSureFor = -1; });
    });
    // ----- the plan as text, and as a calendar file -----
    var asText = function () {
      var who = planners(), lines = [];
      who.forEach(function (x, n) {
        if (n) lines.push('');
        lines.push((x.name ? possessive(x.name) + ' days off, ' : 'Days off, ') + od.schoolYear);
        plannedOf(x.k).forEach(function (d) { var v = pickOf(x.k, d); lines.push(d.label + ' (' + d.name + '): ' + label(v, d, x.k) + (posted(v, d) ? '' : ' (date not posted, ask)') + (isOwn(v) ? '' : okOf(x.k, d) ? ' (signed up)' : ' (still to sign up)')); });
      });
      lines.push('Made at ' + od.page);
      return lines.join('\n');
    };
    $o('#off-copy').addEventListener('click', function () {
      var text = asText(), done = function () { say('Copied. Paste it into a text or an email.'); ev('copy'); };
      var old = function () { var ta = el('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; } document.body.removeChild(ta); if (ok) done(); else say('This browser wouldn’t copy it. Try Print instead.'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, old); else old();
    });
    var shareText = $o('#off-share-text');
    if (navigator.share) {
      shareText.hidden = false;
      shareText.addEventListener('click', function () { navigator.share({ text: asText() }).then(function () { ev('share'); }, function (e) { if (!e || e.name !== 'AbortError') say('Sharing didn’t open here. Use “Copy the plan as text” instead.'); }); });
    }
    // Each planned day becomes one all-day entry. The file is made here, so the names in it go nowhere.
    $o('#off-cal').addEventListener('click', function () {
      var events = [];
      planners().forEach(function (x) {
        plannedOf(x.k).forEach(function (d) {
          var v = pickOf(x.k, d), p = od.programs[v];
          events.push({ uid: 'dayoff-' + x.i + '-' + d.d, start: d.d, days: 1, title: (x.name ? x.name + ': ' : '') + label(v, d, x.k) + ' (no school)',
            text: ['No school: ' + d.name + '.', p && !posted(v, d) ? 'The program hasn’t posted this date. Ask if it’s open.' : '', p ? (okOf(x.k, d) ? 'Signed up.' : 'Still to sign up.') : ''].filter(Boolean).join('\n'), url: p ? p.url : od.page });
        });
      });
      if (!events.length) { say('Choose a plan for a day first.'); return; }
      saveCalendar('days-off.ics', events);
      say('Saved days-off.ics with ' + events.length + (events.length === 1 ? ' day' : ' days') + '. Open the file to add them to your calendar.');
      track({ event: 'pas_board_share', method: 'calendar', board: 'day_camp' });
    });
    $o('#off-print-list').addEventListener('click', function () {
      ev('print');
      if (offView !== 'list') {   // "Print the list" means the days, whatever is showing: the view comes back afterwards
        var was = offView, back = function () { window.removeEventListener('afterprint', back); offView = was; draw(); };
        offView = 'list'; draw(); window.addEventListener('afterprint', back);
      }
      window.print();
    });
    var clearBtn = $o('#off-clear'), sure = false;
    clearBtn.addEventListener('click', function () {
      if (!sure) { sure = true; clearBtn.textContent = 'Clear every day' + (r.kids.length > 1 ? ' for ' + kidLabel(kid(), r.kid) : '') + '? Tap again'; window.setTimeout(function () { sure = false; clearBtn.textContent = 'Clear the plan'; }, 5000); return; }
      sure = false; clearBtn.textContent = 'Clear the plan';
      kid().off = {}; kid().offOk = {}; kid().offWhat = {}; saveRosters(); openDay = ''; draw(); say('Cleared.'); ev('clear');
    });

    // ----- the calendar picture: every day off on one card, or a card for each month, with every child on it -----
    var cardBox = $o('#off-card'), canvas = $o('#off-canvas'), pagesEl = $o('#off-pages'), titleBox = $o('#off-title');
    var photoBox = $o('#off-photo'), photoClear = $o('#off-photo-clear'), cardStatus = $o('#off-card-status');
    var photo = null, page = 'all';
    var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var DISPLAY = '"Figtree", "Arial Black", Arial, sans-serif', BODY = '"Atkinson Hyperlegible", "Segoe UI", system-ui, sans-serif';
    var NAVY = '#0B2140', YELLOW = '#F3C613';
    var INKS = [['#DAEDFE', '#1763B8'], ['#FFEFA2', '#B88A00'], ['#D6F3D2', '#2C8444'], ['#F0DDF7', '#6B3FA0'], ['#FFD9CC', '#CC3000'], ['#E4ECF6', '#4D607A']];
    var utc = function (iso, n) { var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + (n || 0)); return d; };
    var isoOf = function (d) { return d.toISOString().slice(0, 10); };
    var byDate = {}; days.forEach(function (d) { byDate[d.d] = d; });
    // the months that still have a day off in them, in order
    var months = (function () { var out = []; days.forEach(function (d) { var k = d.d.slice(0, 7); if (!out.length || out[out.length - 1].k !== k) out.push({ k: k, y: +d.d.slice(0, 4), m: +d.d.slice(5, 7) - 1 }); }); return out; })();
    // each break or single day as one line: its dates, and the days in it
    var groups = (function () { var out = []; days.forEach(function (d) { var g = out.length && out[out.length - 1].b === d.b ? out[out.length - 1] : null; if (!g) { g = { b: d.b, name: d.name, days: [] }; out.push(g); } g.days.push(d); }); return out; })();
    var shortDay = function (iso) { var d = utc(iso); return MONTHS[d.getUTCMonth()].slice(0, 3) + ' ' + d.getUTCDate(); };
    var fitText = function (ctx, text, max) { if (ctx.measureText(text).width <= max) return text; while (text.length > 1 && ctx.measureText(text + '…').width > max) text = text.slice(0, -1); return text.replace(/\s+$/, '') + '…'; };
    var rbox = function (ctx, x, y, w, h, rad) { rad = Math.min(rad, h / 2, w / 2); ctx.beginPath(); ctx.moveTo(x + rad, y); ctx.arcTo(x + w, y, x + w, y + h, rad); ctx.arcTo(x + w, y + h, x, y + h, rad); ctx.arcTo(x, y + h, x, y, rad); ctx.arcTo(x, y, x + w, y, rad); ctx.closePath(); };
    var shortLabel = function (v, d, k) { return isOwn(v) ? whatOf(k || kid(), d) || OWN_SHORT[v] : label(v); };
    var defaultTitle = function () {
      var named = planners().filter(function (x) { return x.k.name; }).map(function (x) { return x.k.name; });
      if (named.length && named.length === planners().length && named.length <= 3) return (named.length === 1 ? possessive(named[0]) : named.length === 2 ? named[0] + ' and ' + possessive(named[1]) : named[0] + ', ' + named[1] + ' and ' + possessive(named[2])) + ' days off';
      return 'Our days off';
    };
    var cardTitle = function () { return cleanName(r.offTitle) || defaultTitle(); };
    var paint = function (which) {
      var ctx = canvas.getContext('2d'), W = 1080, H = 1350, FOOT = 150, who = planners(), many = who.length > 1;
      ctx.clearRect(0, 0, W, H);
      var sky = ctx.createLinearGradient(0, 0, 0, H - FOOT); sky.addColorStop(0, '#96C9FF'); sky.addColorStop(1, '#C3E1FF');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#0A3566'; ctx.fillRect(0, H - FOOT, W, FOOT);
      // brand
      drawMark(ctx, 56, 44, 44, drawCard);
      ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
      // top right: the photo, or a kite
      var cx = 928, cy = 158, rad = 100;
      if (photo) {
        ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, rad, 0, 7); ctx.closePath(); ctx.clip();
        var pw = photo.naturalWidth || photo.width, ph = photo.naturalHeight || photo.height, side = Math.min(pw, ph);
        ctx.drawImage(photo, (pw - side) / 2, (ph - side) / 2, side, side, cx - rad, cy - rad, rad * 2, rad * 2);
        ctx.restore();
        ctx.lineWidth = 8; ctx.strokeStyle = YELLOW; ctx.beginPath(); ctx.arc(cx, cy, rad, 0, 7); ctx.stroke();
      } else {
        var kx = 934, ky = 128;
        ctx.strokeStyle = '#0A3566'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(kx, ky + 66); ctx.bezierCurveTo(kx - 34, ky + 100, kx + 30, ky + 120, kx - 6, ky + 150); ctx.stroke();
        ctx.fillStyle = '#1763B8';
        [[kx - 12, ky + 96, 1], [kx + 8, ky + 126, -1]].forEach(function (b) { ctx.beginPath(); ctx.moveTo(b[0] - 12 * b[2], b[1] - 8); ctx.lineTo(b[0] + 12 * b[2], b[1]); ctx.lineTo(b[0] - 10 * b[2], b[1] + 9); ctx.closePath(); ctx.fill(); });
        ctx.fillStyle = '#CC3000'; ctx.beginPath(); ctx.moveTo(kx, ky - 66); ctx.lineTo(kx + 50, ky); ctx.lineTo(kx, ky + 66); ctx.lineTo(kx - 50, ky); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#FFF6D6'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(kx, ky - 66); ctx.lineTo(kx, ky + 66); ctx.moveTo(kx - 50, ky); ctx.lineTo(kx + 50, ky); ctx.stroke();
      }
      // title, and which calendar this is
      var textMax = 720, title = cardTitle(), size = 88;
      do { ctx.font = '850 ' + size + 'px ' + DISPLAY; size -= 4; } while (ctx.measureText(title).width > textMax && size > 44);
      ctx.fillStyle = NAVY; ctx.fillText(fitText(ctx, title, textMax), 56, 190);
      var sub = which === 'all' ? 'No school, ' + od.schoolYear : MONTHS[which.m] + ' ' + which.y;
      ctx.font = '700 34px ' + BODY; ctx.fillStyle = '#1F3A60'; ctx.fillText(sub, 56, 244);
      if (many) {
        var lx = 56 + ctx.measureText(sub).width + 34;
        ctx.font = '700 26px ' + BODY;
        who.forEach(function (x, n) {
          var lab = fitText(ctx, x.name, 170), w = ctx.measureText(lab).width;
          if (lx + 30 + w > 56 + textMax) return;
          ctx.fillStyle = INKS[n % 6][1]; ctx.beginPath(); ctx.arc(lx + 10, 235, 10, 0, 7); ctx.fill();
          ctx.fillStyle = NAVY; ctx.fillText(lab, lx + 28, 244);
          lx += 28 + w + 26;
        });
      }
      var top = 290, bottom = H - FOOT - 28, X = 48, WIDE = 984;
      if (which === 'all') {
        // one row for each day off or break: its dates on a yellow tab, then a column for each child
        var gap = 6, n = Math.max(groups.length, 8), rowH = Math.min(84, (bottom - top - gap * (n - 1)) / n), TAB = 236, colW = (WIDE - TAB - 14) / Math.max(1, who.length);
        groups.forEach(function (g, i) {
          var y = top + i * (rowH + gap), a = g.days[0].d, z = g.days[g.days.length - 1].d;
          ctx.fillStyle = '#FFFFFF'; rbox(ctx, X, y, WIDE, rowH, 14); ctx.fill();
          ctx.fillStyle = YELLOW; rbox(ctx, X, y, TAB, rowH, 14); ctx.fill(); ctx.fillRect(X + TAB - 20, y, 20, rowH);
          var fs = rowH < 40 ? 20 : rowH < 52 ? 23 : 27;
          ctx.fillStyle = '#2A2100'; ctx.font = '800 ' + fs + 'px ' + DISPLAY; ctx.textAlign = 'center';
          ctx.fillText(fitText(ctx, a === z ? utc(a).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }) + ', ' + shortDay(a) : shortDay(a) + ' – ' + shortDay(z), TAB - 20), X + TAB / 2, y + rowH / 2 + fs * 0.36); ctx.textAlign = 'left';
          who.forEach(function (x, c) {
            var cxl = X + TAB + 14 + c * colW, mine = [];
            g.days.forEach(function (d) { var v = pickOf(x.k, d), t = shortLabel(v, d, x.k); if (v && mine.indexOf(t) < 0) mine.push(t); });
            ctx.fillStyle = INKS[c % 6][1]; rbox(ctx, cxl, y + 7, 8, rowH - 14, 4); ctx.fill();
            if (!mine.length) { ctx.fillStyle = '#9DB2CC'; ctx.font = '400 ' + (fs - 3) + 'px ' + BODY; ctx.fillText(who.length > 2 ? 'open' : fitText(ctx, g.name, colW - 34), cxl + 20, y + rowH / 2 + fs * 0.32); return; }
            ctx.fillStyle = NAVY; ctx.font = '750 ' + (who.length > 2 ? fs - 4 : fs - 1) + 'px ' + DISPLAY;
            ctx.fillText(fitText(ctx, mine.join(' + '), colW - 34), cxl + 20, y + rowH / 2 + fs * 0.34);
          });
        });
      } else {
        // a month: Monday to Friday across and a row a week. A day off is yellow, with a bar for each child's plan.
        var first = new Date(Date.UTC(which.y, which.m, 1, 12)), start = utc(isoOf(first), -((first.getUTCDay() + 6) % 7)), rows = [];
        for (var wk = 0; wk < 6; wk++) { var mon = utc(isoOf(start), wk * 7), any = false; for (var q = 0; q < 5; q++) if (utc(isoOf(mon), q).getUTCMonth() === which.m) any = true; if (any) rows.push(mon); }
        var HEAD = 44, g2 = 8, cellW = (WIDE - g2 * 4) / 5, rH = Math.min(214, (bottom - top - HEAD - g2 * (rows.length - 1)) / rows.length);
        ctx.font = '800 24px ' + DISPLAY; ctx.fillStyle = '#1F3A60'; ctx.textAlign = 'center';
        ['MON', 'TUE', 'WED', 'THU', 'FRI'].forEach(function (d, c) { ctx.fillText(d, X + c * (cellW + g2) + cellW / 2, top + 28); });
        ctx.textAlign = 'left';
        rows.forEach(function (mon, rn) {
          var y = top + HEAD + rn * (rH + g2);
          for (var c = 0; c < 5; c++) {
            var dt = utc(isoOf(mon), c), inMonth = dt.getUTCMonth() === which.m, x = X + c * (cellW + g2), off = byDate[isoOf(dt)];
            ctx.fillStyle = off ? YELLOW : inMonth ? 'rgba(255,255,255,.62)' : 'rgba(255,255,255,.3)'; rbox(ctx, x, y, cellW, rH, 14); ctx.fill();
            ctx.fillStyle = off ? '#2A2100' : inMonth ? '#3A5578' : '#7C93B1'; ctx.font = '800 26px ' + DISPLAY;
            ctx.fillText(String(dt.getUTCDate()), x + 12, y + 32);
            if (!inMonth || dt.getUTCDate() === 1) { ctx.font = '700 18px ' + BODY; ctx.fillText(MONTHS[dt.getUTCMonth()].slice(0, 3), x + 12 + (dt.getUTCDate() > 9 ? 38 : 22), y + 31); }
            if (!off) continue;
            ctx.fillStyle = '#4A3B00'; ctx.font = '700 17px ' + BODY; ctx.fillText(fitText(ctx, off.name, cellW - 22), x + 12, y + 56);
            var bars = who.map(function (w, wn) { return { n: wn, k: w.k, v: pickOf(w.k, off) }; }).filter(function (b) { return b.v; });
            if (!bars.length) { ctx.fillStyle = '#6B5800'; ctx.font = '400 18px ' + BODY; ctx.fillText('nothing yet', x + 12, y + 84); continue; }
            var room = rH - 72, bh = Math.min(38, (room - 4 * (bars.length - 1)) / bars.length), fsz = Math.max(13, Math.min(19, Math.floor(bh * 0.52)));
            bars.forEach(function (b, bn) {
              var by = y + 66 + bn * (bh + 4), ink = INKS[b.n % 6];
              ctx.fillStyle = '#FFFFFF'; rbox(ctx, x + 8, by, cellW - 16, bh, 9); ctx.fill();
              ctx.fillStyle = ink[1]; rbox(ctx, x + 8, by, 9, bh, 4); ctx.fill();
              var fz = fsz, lab = shortLabel(b.v, off, b.k);
              do { ctx.font = '750 ' + fz + 'px ' + DISPLAY; fz--; } while (ctx.measureText(lab).width > cellW - 44 && fz >= 13);   // shrink a long name before cutting it
              ctx.fillStyle = NAVY;
              ctx.fillText(fitText(ctx, lab, cellW - 44), x + 26, by + bh / 2 + fsz * 0.36);
            });
          }
        });
      }
      // footer: where this came from
      var host = String(od.page || '').replace(/^https?:\/\//, '').replace(/\/$/, '') || location.host + '/days-off';
      ctx.fillStyle = YELLOW; ctx.font = '800 38px ' + DISPLAY; ctx.fillText('Plan your days off', 56, H - FOOT + 64);
      ctx.fillStyle = '#FFFFFF'; ctx.font = '700 32px ' + BODY; ctx.fillText(host, 56, H - FOOT + 110);
      if (od.qr && od.qr.length) {
        var qn = od.qr.length, quiet = 3, boxSize = 128, cell = boxSize / (qn + quiet * 2), qx = W - 56 - boxSize, qy = H - FOOT + 11;
        ctx.fillStyle = '#FFFFFF'; rbox(ctx, qx, qy, boxSize, boxSize, 10); ctx.fill();
        ctx.fillStyle = NAVY;
        for (var ry = 0; ry < qn; ry++) for (var rx = 0; rx < qn; rx++) if (od.qr[ry].charAt(rx) === '1') ctx.fillRect(qx + (rx + quiet) * cell, qy + (ry + quiet) * cell, Math.ceil(cell), Math.ceil(cell));
      } else { ctx.fillStyle = '#CFE3FB'; ctx.font = '400 24px ' + BODY; ctx.textAlign = 'right'; ctx.fillText('Check dates with each program', W - 56, H - FOOT + 110); ctx.textAlign = 'left'; }
      offSharer.stale();
    };
    var offSharer = pictureSharer(canvas);
    var shareEvent = function (method) { track({ event: 'pas_board_share', method: method, board: 'day_camp' }); };
    var pageList = function () { return [['all', 'Every day off', 'all']].concat(months.map(function (o) { return [o.k, MONTHS[o.m], o]; })); };
    var current = function () { var hit = null; pageList().forEach(function (p) { if (p[0] === page) hit = p; }); return hit || pageList()[0]; };
    var slug = function () { return (cardTitle().toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'our-days-off'); };
    var fileName = function (p) { return slug() + (p[0] === 'all' ? '' : '-' + p[1].toLowerCase()) + '.png'; };
    if (cardBox && canvas && canvas.getContext && canvas.toBlob) {
      drawCard = function () {
        var any = planners().length > 0 && offView === 'card';
        cardBox.hidden = !any;
        if (!any) return;
        titleBox.placeholder = defaultTitle();
        if (document.activeElement !== titleBox) titleBox.value = r.offTitle || '';
        pagesEl.textContent = '';
        pageList().forEach(function (p) {
          var b = el('button', 'kid', p[1]); b.type = 'button'; b.setAttribute('aria-pressed', String(p[0] === current()[0]));
          b.addEventListener('click', function () { page = p[0]; drawCard(); });
          pagesEl.appendChild(b);
        });
        paint(current()[2]);
      };
      var fileOf = function (p, done) { paint(p[2]); canvas.toBlob(function (blob) { done(blob, fileName(p)); }, 'image/png'); };
      var saveBlob = function (blob, name) { var a = el('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000); };
      titleBox.addEventListener('input', function () { r.offTitle = titleBox.value.slice(0, 40); saveRosters(); paint(current()[2]); });
      photoBox.addEventListener('change', function () {
        var file = photoBox.files && photoBox.files[0];
        if (!file) return;
        var url = URL.createObjectURL(file), img = new Image();
        img.onload = function () { URL.revokeObjectURL(url); photo = img; photoClear.hidden = false; cardStatus.textContent = 'Photo added. It stays on this device.'; drawCard(); };
        img.onerror = function () { URL.revokeObjectURL(url); cardStatus.textContent = 'That file couldn’t be read as a picture. Try a JPG or PNG.'; };
        img.src = url;
      });
      photoClear.addEventListener('click', function () { photo = null; photoBox.value = ''; photoClear.hidden = true; cardStatus.textContent = 'Photo removed.'; drawCard(); });
      $o('#off-save').addEventListener('click', function () {
        fileOf(current(), function (blob, name) { saveBlob(blob, name); cardStatus.textContent = 'Saved as ' + name + '.'; shareEvent('image_save'); });
      });
      $o('#off-save-all').addEventListener('click', function () {
        var list = pageList(), n = 0;
        var next = function () {
          if (n >= list.length) { paint(current()[2]); cardStatus.textContent = 'Saved ' + list.length + ' pictures. If only one arrived, your browser asked whether to allow the rest.'; shareEvent('image_save_all'); return; }
          fileOf(list[n], function (blob, name) { saveBlob(blob, name); n++; window.setTimeout(next, 350); });
        };
        next();
      });
      var picShare = $o('#off-share');
      // The link goes inside the text: several apps (Messenger among them) drop a separate url when a picture is attached.
      if (navigator.share && navigator.canShare && window.File) {
        var probe = null;
        try { probe = new File([new Blob(['x'], { type: 'image/png' })], 'days-off.png', { type: 'image/png' }); } catch (e) { probe = null; }
        if (probe && navigator.canShare({ files: [probe] })) {
          picShare.hidden = false;
          picShare.addEventListener('click', function () {
            // No title: Apple's share sheet turns a title into a second preview of the picture. The link rides along as text.
            offSharer.share(fileName(current()), cardTitle() + '. Plan yours: ' + (od.site || '') + '/days-off/?utm_source=dayoff_card&utm_medium=share',
              function () { shareEvent('image_share'); }, function () { cardStatus.textContent = 'Sharing didn’t open here. Use Save as image, then send the picture.'; });
          });
        }
      }
      var copyPic = $o('#off-copy-pic');
      if (copyPic && canCopyPicture) {
        copyPic.hidden = false;
        copyPic.addEventListener('click', function () { copyCanvas(canvas, 'Plan your own at ' + String(od.site || '').replace(/^https?:\/\//, '') + '/days-off', function (ok) { cardStatus.textContent = ok ? 'Picture copied. Paste it into a message.' : 'Copying didn’t work in this browser. Use Save as image.'; if (ok) shareEvent('image_copy'); }); });
      }
      $o('#off-print').addEventListener('click', function () {
        document.body.classList.add('print-card');
        var after = function () { document.body.classList.remove('print-card'); window.removeEventListener('afterprint', after); };
        window.addEventListener('afterprint', after);
        shareEvent('print');
        window.print();
      });
      if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('800 88px Figtree'), document.fonts.load('400 30px "Atkinson Hyperlegible"')]).then(function () { if (!cardBox.hidden) drawCard(); }, function () { /* system fonts will do */ });
    } else if (cardBox) cardBox.hidden = true;

    // What the accounts script (groups.js) needs to keep the days off in a profile. It adds onSave.
    window.pasDaysOff = {
      year: od.year, days: days.map(function (d) { return d.d; }), programs: od.programs, track: track, maxKids: MAX_KIDS, newKid: newKid,
      rosters: function () { return r; },
      save: function () { store('pas-rosters', JSON.stringify(r)); },
      redraw: function () { openDay = ''; draw(); },
      favorites: function (list) { setFavs(list); draw(); }   // from Kids' Playground, by first name
    };
    // An email's "See who's open" button names the day: open it. A day-off page's "Add it to your plan for …" names
    // the day and the program (?add=): that program goes on that day for the child in view, and the address is
    // tidied so a reload doesn't add it again.
    var asked = /^#d-(\d{4}-\d{2}-\d{2})$/.exec(location.hash || '');
    if (asked && byDate[asked[1]]) openDay = asked[1];
    var qAdd = query().add;
    if (asked && byDate[asked[1]] && qAdd && od.programs[qAdd] && mayPlan()) {   // signed out, the ask keeps the request for after the sign-up
      var dAsk = byDate[asked[1]];
      try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* file preview */ }
      if (pickOf(kid(), dAsk) === qAdd) say(label(qAdd) + ' is already on ' + dAsk.label + '.');
      else { openDay = ''; set(dAsk, qAdd, 'day_page'); }
    }
    draw();
    if (openDay) window.setTimeout(function () { var row = document.getElementById('d-' + openDay); if (row && row.scrollIntoView) row.scrollIntoView({ block: 'start' }); }, 0);
    if (!storageOk) say('This browser is blocking saved data, so your plan won’t be here when you come back. Copy or print it before you leave.');
  })();

  var boardPage = document.querySelector('[data-board-page]');
  if (boardPage) {
    var data = JSON.parse(document.getElementById('pas-data').textContent);
    var $ = function (id) { return boardPage.querySelector(id); };
    var week = $('#week'), nameInput = $('#board-name'), status = $('#board-status'), tools = $('#board-tools');
    var banner = $('#board-retired'), emptyNote = $('#board-empty'), emptyText = $('#board-empty-text');
    var title = $('#board-title'), tabs = $('#board-tabs'), promote = $('#board-promote');
    var kidBar = $('#kid-bar'), kidTabs = $('#kid-tabs'), kidAdd = $('#kid-add'), kidRemove = $('#kid-remove');
    var WHICH = { now: 'current', next: 'upcoming' };

    var decode = function (hash) {
      var b = emptyBoard(), any = false, which = 'now', name = '';
      hash.replace(/^#/, '').split('&').forEach(function (p) {
        var i = p.indexOf('=');
        if (i < 0) return;
        var k = p.slice(0, i), v = p.slice(i + 1);
        if (k === 'n') { try { name = cleanName(decodeURIComponent(v)); } catch (e) { /* ignore */ } }
        else if (k === 'b') { which = v === 'next' ? 'next' : 'now'; }
        else if (b.days[k]) {
          b.days[k] = v.split(',').map(function (e) { var n = entryNote(e); try { n = decodeURIComponent(n); } catch (err) { n = ''; } return makeEntry(entryKey(e), n); });
          any = true;
        }
      });
      return any ? { which: which, name: name, board: cleanBoard(b) } : null;
    };
    // A week used to be shareable as a link that held the whole week. Those links are retired: anyone could open one and it
    // could not be taken back. The page's first script still moves an old link out of the address (see build.mjs) so
    // analytics never sees the name in it; here it is only noticed, never shown.
    var sharedHash = window.__pasShared || '';
    try { sharedHash = sharedHash || window.sessionStorage.getItem('pas-shared') || ''; window.sessionStorage.removeItem('pas-shared'); } catch (e) { /* no session storage */ }
    var oldLink = !!decode(sharedHash || location.hash);
    if (oldLink && window.history && history.replaceState) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* file preview */ } }
    var shared = null;
    var lookup = function (entry) {
      var p = entryKey(entry).split('.'), prog = data.programs[p[0]], sch = data.schools[p[1]];
      return prog && sch && prog.schools[p[1]] ? { id: p[0], prog: prog, sch: sch, link: prog.schools[p[1]], note: entryNote(entry) } : null;
    };
    var pillText = function (k) {
      return k.link.rel === 'onsite' ? 'At ' + k.sch.name : k.link.rel === 'pickup' ? k.sch.name + ' pickup' : 'Near ' + k.sch.name;
    };
    var heading = function (name, which) { return (name ? possessive(name) + ' after-school roster' : 'After-school roster') + (which === 'next' ? ' (upcoming)' : ''); };
    var say = function (msg) { status.textContent = msg; };
    // What the share-groups script (groups.js) needs from this page. It adds onSave, onKidGone and onShow.
    window.pasBoard = {
      data: data, track: track,
      rosters: loadRosters, kid: activeKid,
      shared: function () { return shared; },
      save: function () { store('pas-rosters', JSON.stringify(rosters)); },
      emptyBoard: emptyBoard, newKid: newKid, maxKids: MAX_KIDS,
      redraw: function () { weekFull.key = ''; render(); },   // after the share-groups script changes a roster (a week put back from a profile): no Eddie for that
      favorites: function (list) { setFavs(list); render(); }   // from Kids' Playground, by first name
    };
    // The child's favorites from Kids' Playground (the battle's ranking), offered first when a program is added.
    var drawFavs = function (kid) {
      var box = $('#add-favs'); if (!box) return;
      var ids = favsOf(kid).filter(function (k) { return k.indexOf('p:') === 0 && data.programs[k.slice(2)]; }).map(function (k) { return k.slice(2); }).slice(0, 6);
      box.textContent = ''; box.hidden = !ids.length || !!shared;
      if (box.hidden) return;
      box.appendChild(el('span', 'fav-row-h', possessive(kid.name) + ' favorites:'));
      ids.forEach(function (id) { var c = el('button', 'chip-btn', data.programs[id].name); c.type = 'button'; c.addEventListener('click', function () { pickAdd(id, '', 'favorite'); }); box.appendChild(c); });
    };
    var syncRoller = null;   // set further down, by the themed-week section
    var savedNote = function () { return storageOk ? 'Saved on this device.' : 'Your browser is blocking saved data, so this roster will be gone when you close the page. Make a card to keep a copy.'; };

    var weekFull = { key: '', on: true };   // was this child's roster full the last time it was drawn?
    var render = function () {
      var r = loadRosters();
      var which = shared ? shared.which : r.active;
      var kid = shared ? null : r.kids[r.kid];
      var name = shared ? shared.name : kid.name;
      var b = shared ? shared.board : kid[which];
      if (!shared) {   // something on all five school days, made so by a change here, brings Eddie
        var fullKey = r.kid + '|' + which, fullNow = DAYS.every(function (day) { return b.days[day[0]].length > 0; });
        if (weekFull.key === fullKey && !weekFull.on && fullNow) cheer('week', 'week-' + fullKey, 'You planned the whole week.');
        weekFull = { key: fullKey, on: fullNow };
      }
      var total = 0;
      week.textContent = '';
      DAYS.forEach(function (day) {
        var col = el('section', 'daycol');
        col.setAttribute('data-day', day[0]);
        col.appendChild(el('h3', null, day[1]));
        var list = el('ul'), n = 0;
        b.days[day[0]].forEach(function (key) {
          var k = lookup(key);
          if (!k) return;
          n++; total++;
          var li = el('li', 'pick tc');
          li.setAttribute('data-day', day[0]); li.setAttribute('data-entry', key);
          var type = data.types[k.prog.type];
          if (type) {   // the card wears its program type: color band, icon, and its number in the set
            li.style.setProperty('--tc', type.color);
            var band = el('span', 'tc-top');
            var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('width', '16'); svg.setAttribute('height', '16'); svg.setAttribute('aria-hidden', 'true');
            var shape = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            shape.setAttribute('d', type.icon); shape.setAttribute('fill', 'currentColor'); shape.setAttribute('fill-rule', 'evenodd');
            svg.appendChild(shape); band.appendChild(svg);
            band.appendChild(el('span', null, type.label));
            band.appendChild(el('span', 'tc-no', 'No. ' + k.prog.no));
            if (!shared) band.title = 'Drag to another day';
            li.appendChild(band);
          }
          li.appendChild(el('span', 'pill ' + k.link.rel, pillText(k)));
          var a = el('a', null, k.prog.name);
          a.href = k.sch.path + '#' + k.id;
          var strong = el('b'); strong.appendChild(a); li.appendChild(strong);
          if (shared) { if (k.note) li.appendChild(el('span', 'cls', k.note)); }
          else {
            var note = el('input', 'note');
            note.type = 'text'; note.maxLength = 40; note.value = k.note;
            note.placeholder = k.prog.offers.length ? 'Which class?' : 'Add a note';
            note.setAttribute('aria-label', 'Class or note for ' + k.prog.name + ' on ' + day[1]);
            if (k.prog.offers.length) note.setAttribute('list', 'offers-' + k.id);
            note.addEventListener('change', function () {
              var mine = activeBoard(), i = mine.days[day[0]].indexOf(key);
              if (i > -1) { mine.days[day[0]][i] = makeEntry(entryKey(key), note.value); saveRosters(); say(savedNote()); render(); }
            });
            li.appendChild(note);
          }
          var offDay = dayWarning(k.prog.days, k.prog.offerDays, k.note, [day[0]], true);
          if (offDay) { li.className += ' tc-off'; li.appendChild(el('span', 'tc-warn', offDay)); }
          // a listing that went up before the program posted its days (notPosted): it can still be picked, and says so
          else if (k.prog.np && k.prog.np.indexOf('days') > -1) li.appendChild(el('span', 'tc-np hint', 'Days not posted, check with the program'));
          if (k.prog.pickupBy) li.appendChild(el('span', 'by-time', 'Pick up by ' + k.prog.pickupBy));
          if (k.link.where) li.appendChild(el('span', 'hint', k.link.where));
          if (!k.prog.pickupBy) li.appendChild(el('span', 'hint', k.prog.hours));
          if (!shared) {
            var mv = el('span', 'tc-move');
            mv.appendChild(el('span', 'hint', 'Move to'));
            DAYS.forEach(function (d2) {
              var mb = el('button', 'mv', d2[2].charAt(0) + (d2[0] === 'tue' || d2[0] === 'thu' ? d2[2].charAt(1) : ''));
              mb.type = 'button';
              mb.setAttribute('aria-label', 'Move ' + k.prog.name + ' to ' + d2[1]);
              if (d2[0] === day[0]) { mb.disabled = true; mb.setAttribute('aria-label', k.prog.name + ' is on ' + d2[1]); }
              mb.addEventListener('click', function () { moveEntry(day[0], key, d2[0], null); });
              mv.appendChild(mb);
            });
            li.appendChild(mv);
            var rm = el('button', 'clear', 'Remove');
            rm.type = 'button';
            rm.addEventListener('click', function () {
              var mine = activeBoard(), i = mine.days[day[0]].indexOf(key);
              if (i > -1) mine.days[day[0]].splice(i, 1);
              saveRosters(); say(savedNote()); render();
            });
            li.appendChild(rm);
          }
          list.appendChild(li);
        });
        col.appendChild(n ? list : el('p', 'hint', 'Nothing yet.'));
        week.appendChild(col);
      });
      banner.hidden = !oldLink;
      if (adder) { adder.hidden = !!shared; drawAdd(); }
      if (syncRoller) syncRoller(total);
      total += drawWeekend(b);   // from here on, "anything on this week" includes the weekend
      if (window.pasBoard && window.pasBoard.onShow) window.pasBoard.onShow();
      drawCost(b);
      tabs.hidden = !!shared;
      kidBar.hidden = !!shared;
      tools.hidden = !!shared || total === 0;
      var dragHint = $('#board-hint'); if (dragHint) dragHint.hidden = !!shared || total === 0;
      if (maker) maker.hidden = !!shared || total === 0;
      var shareCta = $('#share-cta'); if (shareCta) shareCta.hidden = !maker || !!shared || total === 0;
      emptyNote.hidden = !!shared || total > 0;
      promote.hidden = !!shared || which !== 'next' || total === 0;
      promote.textContent = 'The new term has started: make this the current roster';
      promote.removeAttribute('data-armed');
      all(tabs, '.tab').forEach(function (t) { t.setAttribute('aria-pressed', String(t.getAttribute('data-board') === which)); });
      // one chip per child, once there is more than one
      kidTabs.textContent = '';
      kidTabs.hidden = r.kids.length < 2;
      r.kids.forEach(function (k, i) {
        var chip = el('button', 'kid', kidLabel(k, i));
        chip.type = 'button';
        chip.setAttribute('aria-pressed', String(i === r.kid));
        chip.addEventListener('click', function () { r.kid = i; photo = null; if (photoBox) { photoBox.value = ''; photoClear.hidden = true; } saveRosters(); say(''); render(); });
        kidTabs.appendChild(chip);
      });
      kidAdd.hidden = r.kids.length >= MAX_KIDS;
      if (kidSure && (kidSureFor !== r.kid || r.kids.length < 2)) kidSure();   // the question was about another child
      kidRemove.hidden = r.kids.length < 2 || !!kidSure;
      kidRemove.textContent = 'Remove ' + (kid.name ? possessive(kid.name) + ' rosters' : 'this child');
      title.textContent = (kid.name ? possessive(kid.name) : 'Your') + (which === 'next' ? ' upcoming week' : ' current week');
      emptyText.textContent = which === 'next'
        ? 'Search for a program above and pick its days, or tap Browse to look through them by type, school or neighborhood. Not sure? Switch to “Roll a themed week”.'
        : 'Nothing on the current roster yet. Search for a program above, or tap Browse, and pick its days.';
      if (document.activeElement !== nameInput) nameInput.value = kid.name;
      if (!kid.name && $('#kid-edit')) $('#kid-edit').open = true;
      drawFavs(kid);
      if (maker) {
        if (document.activeElement !== teacherBox) teacherBox.value = kid.teacher || '';
        if (document.activeElement !== noteBox) noteBox.value = kid.cardNote || '';
        drawCard();
      }
      if (window.pasExploreRedraw) window.pasExploreRedraw();   // the "On this week" marks in the Browse list
      personalOff();
    };
    // The "Next day off" line names this child's own program when it has a camp posted for that day: a Tuesday off,
    // and the child goes to Mister John's on Tuesdays, which posted a camp. Otherwise the line stays as it is.
    var personalOff = function () {
      var b = document.querySelector('.nextoff [data-next-off]'); if (!b || !data.offAhead || shared) return;
      if (!b.getAttribute('data-plain')) b.setAttribute('data-plain', b.textContent);
      var plain = b.getAttribute('data-plain'); if (!plain) return;
      var today = new Date(), iso0 = today.getFullYear() + '-' + ('0' + (today.getMonth() + 1)).slice(-2) + '-' + ('0' + today.getDate()).slice(-2);
      var next = null; data.offAhead.forEach(function (d) { if (!next && d.u >= iso0 && !offPlanned(d.dates)) next = d; });
      var kid = activeKid(), board = countPicks(kid.now) ? kid.now : countPicks(kid.next) ? kid.next : null;
      if (!next || !board) { b.textContent = plain; return; }
      var WD = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'], found = {}, order = [];
      next.dates.forEach(function (iso) {
        var wd = WD[new Date(iso + 'T12:00:00Z').getUTCDay()];
        (board.days[wd] || []).forEach(function (e) { var id = entryKey(e).split('.')[0]; if (data.programs[id] && next.camps.indexOf(id) > -1) { if (!found[id]) { found[id] = { days: [] }; order.push(id); } if (found[id].days.indexOf(wd) < 0) found[id].days.push(wd); } });
      });
      if (!order.length) { b.textContent = plain; return; }
      var who = possessive(kid.name || 'your child');
      var dayWord = function (wd) { return DAYS.filter(function (x) { return x[0] === wd; })[0][1] + 's'; };
      var parts = order.slice(0, 2).map(function (id) { return data.programs[id].name + ', on ' + who + ' ' + found[id].days.map(dayWord).join(' and '); });
      var others = next.camps.length - order.length;
      b.textContent = plain.replace(/\s*\d+ listed programs? (has|have) a camp posted\.$/, '') + ' ' + parts.join(' and ') + (order.length === 1 ? ', has' : ', have') + ' a camp posted.' + (others > 0 ? ' ' + others + (others === 1 ? ' other program has' : ' other programs have') + ' one too.' : '');
    };

    // ----- the weekend: an optional Saturday and Sunday under the five school days -----
    // A weekend class has no school and no pickup, so a pick is just the program, with a class or a time typed beside it.
    var wkBox = $('#wkend'), wkStatus = '';
    var wkLookup = function (entry) { var id = entryKey(entry), p = data.weekend && data.weekend[id]; return p ? { id: id, prog: p, note: entryNote(entry) } : null; };
    var drawWeekend = function (b) {
      if (!wkBox) return 0;
      var r = loadRosters(), n = weekendCount(b), any = Object.keys(data.weekend || {}).length > 0;
      wkBox.textContent = '';
      wkBox.hidden = !!shared || !any;
      if (shared || !any) return n;
      if (!r.wk && !n) {   // off until someone asks for it
        var ask = el('p', 'wk-ask');
        var on = el('button', 'btn', 'Add Saturday and Sunday'); on.type = 'button'; on.id = 'wk-on';
        on.addEventListener('click', function () { loadRosters().wk = true; saveRosters(); render(); var first = wkBox.querySelector('select'); if (first) first.focus(); });
        ask.appendChild(on);
        ask.appendChild(el('span', 'hint', 'Weekend classes can go on the same week and the same card.'));
        wkBox.appendChild(ask);
        return n;
      }
      var head = el('div', 'wk-head');
      head.appendChild(el('h3', null, 'The weekend'));
      var more = el('a', null, 'See every weekend class'); more.href = data.weekendPath; head.appendChild(more);
      wkBox.appendChild(head);
      var grid = el('div', 'wk-grid');
      WKDAYS.forEach(function (day) {
        var col = el('section', 'wkcol');
        col.setAttribute('data-wkday', day[0]);
        col.appendChild(el('h3', null, day[1]));
        var list = el('ul'), shown = 0;
        b.wk[day[0]].forEach(function (entry) {
          var k = wkLookup(entry);
          if (!k) return;
          shown++;
          var li = el('li', 'pick tc wkpick');
          var type = data.types[k.prog.type];
          if (type) {
            li.style.setProperty('--tc', type.color);
            var band = el('span', 'tc-top');
            var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('width', '16'); svg.setAttribute('height', '16'); svg.setAttribute('aria-hidden', 'true');
            var shape = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            shape.setAttribute('d', type.icon); shape.setAttribute('fill', 'currentColor'); shape.setAttribute('fill-rule', 'evenodd');
            svg.appendChild(shape); band.appendChild(svg);
            band.appendChild(el('span', null, type.label));
            li.appendChild(band);
          }
          var a = el('a', null, k.prog.name); a.href = k.prog.path;
          var strong = el('b'); strong.appendChild(a); li.appendChild(strong);
          var note = el('input', 'note');
          note.type = 'text'; note.maxLength = 40; note.value = k.note;
          note.placeholder = 'Class or time';
          note.setAttribute('aria-label', 'Class or time for ' + k.prog.name + ' on ' + day[1]);
          note.addEventListener('change', function () {
            var mine = activeBoard(), i = mine.wk[day[0]].indexOf(entry);
            if (i > -1) { mine.wk[day[0]][i] = makeEntry(k.id, note.value); saveRosters(); wkStatus = savedNote(); render(); }
          });
          li.appendChild(note);
          if (k.prog.times && k.prog.times[day[0]]) li.appendChild(el('span', 'hint', 'Classes run ' + k.prog.times[day[0]]));
          if (k.prog.days.indexOf(day[0]) < 0) { li.className += ' tc-off'; li.appendChild(el('span', 'tc-warn', 'Not listed for ' + day[1] + 's')); }
          var rm = el('button', 'clear', 'Remove'); rm.type = 'button';
          rm.addEventListener('click', function () {
            var mine = activeBoard(), i = mine.wk[day[0]].indexOf(entry);
            if (i > -1) mine.wk[day[0]].splice(i, 1);
            saveRosters(); wkStatus = 'Removed. ' + savedNote(); render();
          });
          li.appendChild(rm);
          list.appendChild(li);
        });
        col.appendChild(shown ? list : el('p', 'hint', 'Nothing yet.'));
        // what can be added: the programs with a class that day, minus the ones already here
        var have = b.wk[day[0]].map(entryKey);
        var open = Object.keys(data.weekend).filter(function (id) { return data.weekend[id].days.indexOf(day[0]) > -1 && have.indexOf(id) < 0; })
          .sort(function (x, y) { return data.weekend[x].name.localeCompare(data.weekend[y].name); });
        if (open.length && b.wk[day[0]].length < 6) {
          var sel = el('select', 'wk-add'); sel.setAttribute('aria-label', 'Add a ' + day[1] + ' class');
          var first = el('option', null, 'Add a ' + day[1] + ' class…'); first.value = ''; sel.appendChild(first);
          open.forEach(function (id) { var o = el('option', null, data.weekend[id].name + (data.weekend[id].hood ? ' · ' + data.weekend[id].hood : '')); o.value = id; sel.appendChild(o); });
          sel.addEventListener('change', function () { if (sel.value) addWeekend(sel.value, day[0], 'roster_weekend'); });
          col.appendChild(sel);
        }
        grid.appendChild(col);
      });
      wkBox.appendChild(grid);
      var foot = el('p', 'wk-foot');
      var say2 = el('span', 'hint'); say2.setAttribute('aria-live', 'polite'); say2.textContent = wkStatus || 'Weekend classes aren’t in the cost estimate.'; wkStatus = '';
      foot.appendChild(say2);
      if (!n) {
        var off = el('button', 'clear', 'Hide the weekend'); off.type = 'button';
        off.addEventListener('click', function () { loadRosters().wk = false; saveRosters(); render(); });
        foot.appendChild(off);
      }
      wkBox.appendChild(foot);
      return n;
    };
    var addWeekend = function (id, day, how) {
      var p = data.weekend && data.weekend[id], r = loadRosters(), b = activeBoard();
      if (!p || !b.wk[day]) return;
      r.wk = true;
      if (b.wk[day].map(entryKey).indexOf(id) < 0 && b.wk[day].length < 6) {
        b.wk[day].push(id);
        track({ event: 'pas_board_add', program_id: id, school: 'weekend', day: day, method: how, board: r.active === 'next' ? 'upcoming' : 'current', children: r.kids.length });
        hit('p:' + id, 'plan');
        wkStatus = 'Added ' + p.name + ' to ' + (day === 'sat' ? 'Saturday' : 'Sunday') + '. ' + savedNote();
      }
      saveRosters(); render();
    };

    all(tabs, '.tab').forEach(function (t) {

      t.addEventListener('click', function () { loadRosters().active = t.getAttribute('data-board'); saveRosters(); say(''); render(); });
    });
    nameInput.addEventListener('input', function () { activeKid().name = nameInput.value.replace(/\s+/g, ' ').slice(0, 40); saveRosters(); say(savedNote()); render(); });
    nameInput.addEventListener('blur', function () { var k = activeKid(); if (k.name !== cleanName(k.name)) { k.name = cleanName(k.name); saveRosters(); render(); } });
    kidAdd.addEventListener('click', function () {
      var r = loadRosters();
      if (r.kids.length >= MAX_KIDS) return;
      r.kids.push(newKid('')); r.kid = r.kids.length - 1; r.active = 'next';
      saveRosters(); say('New roster added. Give it a name, then search for programs to add.'); render();
      nameInput.value = ''; if ($('#kid-edit')) $('#kid-edit').open = true; nameInput.focus();
    });
    var kidSure = null, kidSureFor = -1;
    kidRemove.addEventListener('click', function () {
      var r0 = loadRosters(), k0 = r0.kids[r0.kid];
      if (r0.kids.length < 2 || kidSure) return;
      kidSureFor = r0.kid;
      kidSure = askSure(kidRemove, 'Remove ' + kidLabel(k0, r0.kid) + ' and both of their rosters?', 'Yes, remove', function () {
        var r = loadRosters();
        if (r.kids.length < 2) return;
        if (window.pasBoard && window.pasBoard.onKidGone) window.pasBoard.onKidGone(r.kids[r.kid]);   // take their week out of any share group too
        r.kids.splice(r.kid, 1); r.kid = Math.max(0, r.kid - 1);
        saveRosters(); say('Removed.'); render();
      }, function () { kidSure = null; kidSureFor = -1; });
    });
    var cardNext = $('#card-next');
    var track_share = function (method) {
      track({ event: 'pas_board_share', method: method, board: WHICH[loadRosters().active] });
      // Someone who has just sent, saved, copied or printed a card is asked whether they want to keep the week too.
      if (cardNext && /^(image_|print$)/.test(method) && document.getElementById('group-share')) cardNext.hidden = false;
    };
    $('#board-clear').addEventListener('click', function () { var r = loadRosters(); r.kids[r.kid][r.active] = emptyBoard(); saveRosters(); say('Roster cleared.'); render(); });
    promote.addEventListener('click', function () {
      if (!promote.getAttribute('data-armed')) {   // two taps, because it replaces the current roster
        promote.setAttribute('data-armed', '1');
        promote.textContent = 'Tap again to replace the current roster with this one';
        return;
      }
      var r = loadRosters(), k = activeKid();
      k.now = k.next; k.next = emptyBoard(); r.active = 'now';
      saveRosters(); say('Done. This is now the current roster.'); render();
    });
    $('#board-retired-ok').addEventListener('click', function () { oldLink = false; banner.hidden = true; });
    // ----- what the roster costs: an estimate for half a school year, from the prices programs publish -----
    var WEEKS = 18, BILLS = 5;   // a semester: 18 weeks of school, or five monthly bills
    var money = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); };
    var span = function (lo, hi) { return money(lo) + (Math.round(hi) > Math.round(lo) ? ' to ' + money(hi) : ''); };
    var exact = function (n) { return n % 1 ? '$' + n.toFixed(2) : money(n); };   // a published price, cents and all
    var priced = function (lo, hi) { return exact(lo) + (hi > lo ? ' to ' + exact(hi) : ''); };
    var tidy = function (n) { return n >= 200 ? Math.round(n / 10) * 10 : Math.round(n); };
    // The cost of one program for n days a week: { lo, hi } for the semester, with a few words on how it's priced.
    var PER_WORD = { week: 'a week', month: 'a month', term: 'for the semester' };
    var costOf = function (prog, link, n, own) {
      if (own) { var mine = own.a * (own.per === 'week' ? WEEKS : own.per === 'month' ? BILLS : 1); return { lo: mine, hi: mine, how: 'Your price: ' + exact(own.a) + ' ' + PER_WORD[own.per], own: true }; }
      if (link.free) return { lo: 0, hi: 0, how: 'Free' };
      var r = prog.rate;
      if (!r) return null;
      var lo, hi, how, unit = r.per === 'day' ? 'a day' : r.per === 'week' ? 'a week' : r.per === 'month' ? 'a month' : 'for the term';
      var pair = function (x) { return Array.isArray(x) ? x : [x, x]; };
      if (r.flat !== undefined) { lo = pair(r.flat)[0]; hi = pair(r.flat)[1]; how = (r.atLeast ? 'from ' : '') + priced(lo, hi) + ' ' + unit; }
      else if (r.eachDay !== undefined) {
        lo = pair(r.eachDay)[0] * n; hi = pair(r.eachDay)[1] * n;
        how = priced(pair(r.eachDay)[0], pair(r.eachDay)[1]) + (r.per === 'day' ? ' a day' : ' per weekday ' + unit);
        if (r.fullWeekOff && n === 5) { lo *= 1 - r.fullWeekOff; hi *= 1 - r.fullWeekOff; how += ', less ' + Math.round(r.fullWeekOff * 100) + '% for a full week'; }
      } else {   // a price for each number of days a week; between two published tiers, the range they bound
        var tiers = Object.keys(r.byDays).map(Number).sort(function (a, b) { return a - b; });
        if (r.byDays[n] !== undefined) { lo = hi = r.byDays[n]; }
        else {
          var below = tiers.filter(function (t) { return t < n; }).pop(), above = tiers.filter(function (t) { return t > n; })[0];
          lo = r.byDays[below !== undefined ? below : above]; hi = r.byDays[above !== undefined ? above : below];
        }
        how = priced(lo, hi) + ' ' + unit + ' for ' + n + (n === 1 ? ' day' : ' days');
      }
      var times = r.per === 'day' ? WEEKS : r.per === 'week' ? WEEKS : r.per === 'month' ? BILLS : 1;
      lo *= times; hi *= times;
      if (r.monthCap) { lo = Math.min(lo, r.monthCap * BILLS); hi = Math.min(hi, r.monthCap * BILLS); if (hi === r.monthCap * BILLS) how += ', capped at ' + money(r.monthCap) + ' a month'; }
      return { lo: lo, hi: hi, how: how, more: !!r.atLeast, extra: r.extra || '' };
    };
    var costEdit = '';   // the line whose price is being typed
    var boardCost = function (b, prices) {
      var seen = {}, order = [];
      DAYS.forEach(function (day) { b.days[day[0]].forEach(function (e) { var key = entryKey(e); if (!seen[key]) { seen[key] = 0; order.push(key); } seen[key]++; }); });
      var out = { lo: 0, hi: 0, more: false, lines: [], missing: 0, counted: 0 };
      order.forEach(function (key) {
        var k = lookup(key);
        if (!k) return;
        var n = seen[key], c = costOf(k.prog, k.link, n, prices && prices[key]);
        if (!c) { out.missing++; out.lines.push({ key: key, name: k.prog.name, n: n, none: true }); return; }
        out.lo += c.lo; out.hi += c.hi; out.more = out.more || !!c.more; out.counted++;
        out.lines.push({ key: key, name: k.prog.name, n: n, c: c });
      });
      return out;
    };
    var totalText = function (t) { return (t.more ? 'At least ' : 'About ') + (tidy(t.hi) > tidy(t.lo) && !t.more ? money(tidy(t.lo)) + ' to ' + money(tidy(t.hi)) : money(tidy(t.lo))); };
    var drawCost = function (b) {
      var boxEl = $('#board-cost');
      if (!boxEl) return;
      var mineKid = shared ? null : activeKid();
      var t = boardCost(b, mineKid && mineKid.prices), lines = $('#cost-lines'), family = $('#cost-family');
      boxEl.hidden = !!shared || !t.lines.length;
      if (boxEl.hidden) return;
      $('#cost-total').textContent = !t.counted ? 'No published prices to add up yet' : t.hi === 0 && !t.more ? (t.missing ? '$0 counted so far' : 'Free for a semester') : totalText(t) + ' for a semester';
      $('#cost-month').textContent = t.counted && t.hi > 0 ? 'That’s ' + totalText({ lo: t.lo / BILLS, hi: t.hi / BILLS, more: t.more }).replace(/^A/, 'a') + ' a month.' + (t.missing ? ' ' + t.missing + (t.missing === 1 ? ' program isn’t' : ' programs aren’t') + ' counted, because ' + (t.missing === 1 ? 'it doesn’t' : 'they don’t') + ' publish a price.' : '')
        : t.missing ? (t.counted ? 'The rest is free, but ' + t.missing + (t.missing === 1 ? ' program doesn’t' : ' programs don’t') + ' publish a price, so ask.' : 'None of these programs publish a price we can add up. Ask each one.') : '';
      lines.textContent = '';
      t.lines.forEach(function (l) {
        var li = el('li');
        li.appendChild(el('b', null, l.name));
        li.appendChild(el('span', 'cost-days', l.n + (l.n === 1 ? ' day a week' : ' days a week')));
        if (l.none) li.appendChild(el('span', 'cost-none', 'Price not published. Not counted until you add what you pay.'));
        else {
          li.appendChild(el('span', 'cost-how', l.c.how));
          li.appendChild(el('span', 'cost-sum', l.c.hi === 0 ? '$0' : (l.c.more ? 'at least ' : '') + span(l.c.lo, l.c.hi)));
          if (l.c.extra) li.appendChild(el('span', 'hint', l.c.extra));
        }
        // what this family actually pays, typed in: for a program with no published price, or a different deal
        var own = el('span', 'cost-own');
        if (costEdit === l.key) {
          var cur = mineKid.prices[l.key] || { a: '', per: 'month' };
          var amt = el('input'); amt.type = 'number'; amt.min = '0'; amt.step = '0.01'; amt.inputMode = 'decimal'; amt.value = cur.a; amt.placeholder = '0'; amt.setAttribute('aria-label', 'What you pay for ' + l.name + ', in dollars');
          var per = el('select'); per.setAttribute('aria-label', 'How often');
          [['week', 'a week'], ['month', 'a month'], ['term', 'for the semester']].forEach(function (o) { var op = el('option', null, o[1]); op.value = o[0]; op.selected = cur.per === o[0]; per.appendChild(op); });
          var save = el('button', 'btn', 'Save'); save.type = 'button';
          var commit = function () {
            var v = parseFloat(amt.value);
            if (isNaN(v) || v < 0) { amt.focus(); return; }
            mineKid.prices[l.key] = { a: Math.min(v, 100000), per: per.value };
            costEdit = ''; saveRosters(); drawCost(b);
          };
          save.addEventListener('click', commit);
          amt.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); commit(); } });
          var dollar = el('span', 'hint', '$');
          own.appendChild(el('span', 'hint', 'I pay')); own.appendChild(dollar); own.appendChild(amt); own.appendChild(per); own.appendChild(save);
          var cancel = el('button', 'clear', 'Cancel'); cancel.type = 'button';
          cancel.addEventListener('click', function () { costEdit = ''; drawCost(b); });
          own.appendChild(cancel);
          window.setTimeout(function () { amt.focus(); }, 0);
        } else {
          var isOwn = !!(mineKid.prices && mineKid.prices[l.key]);
          var open = el('button', 'clear', isOwn ? 'Change' : l.none ? 'Add what you pay' : 'I pay something else'); open.type = 'button';
          open.addEventListener('click', function () { costEdit = l.key; drawCost(b); });
          own.appendChild(open);
          if (isOwn) {
            var listed = lookup(l.key), undo = el('button', 'clear', listed && costOf(listed.prog, listed.link, l.n, null) ? 'Use the listed price' : 'Remove my price'); undo.type = 'button';
            undo.addEventListener('click', function () { delete mineKid.prices[l.key]; saveRosters(); drawCost(b); });
            own.appendChild(undo);
          }
        }
        li.appendChild(own);
        lines.appendChild(li);
      });
      // every child together, once there is more than one roster with something on it
      var r = loadRosters(), all2 = { lo: 0, hi: 0, more: false }, withPicks = 0;
      r.kids.forEach(function (kd) { var c = boardCost(kd[r.active], kd.prices); if (c.lines.length) withPicks++; all2.lo += c.lo; all2.hi += c.hi; all2.more = all2.more || c.more; });
      family.hidden = withPicks < 2;
      if (withPicks > 1) family.textContent = 'All ' + withPicks + ' children’s ' + WHICH[r.active] + ' rosters: ' + totalText(all2).replace(/^A/, 'a') + ' for a semester.';
    };

    // ----- add a program without leaving the page: search by name, say which school, pick the days -----
    var adder = $('#board-adder'), addInput = $('#add-search'), addList = $('#add-list'), addPanel = $('#add-panel'), addStatus = $('#add-status');
    var fillTabs = $('#fill-tabs'), fill = 'add';
    var setFill = function (which, how) {
      fill = which === 'roll' ? 'roll' : 'add';
      all(fillTabs, '.tab').forEach(function (t) { t.setAttribute('aria-pressed', String(t.getAttribute('data-fill') === fill)); });
      all(adder, '[data-fill-pane]').forEach(function (p) { p.hidden = p.getAttribute('data-fill-pane') !== fill; });
      if (how) track({ event: 'pas_board_fill', which: fill, method: how });
    };
    if (fillTabs) fillTabs.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('.tab[data-fill]') : null; if (!t) return;
      setFill(t.getAttribute('data-fill'), 'tab');
      var f = fill === 'roll' ? $('#roll-school') : addInput; if (f && f.focus) f.focus();
    });
    var adding = null;   // the program being added: { id, school }
    var addShown = [], addActive = -1;
    var schoolsOf = function (prog) { return Object.keys(prog.schools).filter(function (id) { return data.schools[id]; }); };
    // Which school to assume: the only one, the one already on this child's rosters, or the one looked at last.
    var guessSchool = function (prog) {
      var ids = schoolsOf(prog);
      if (ids.length === 1) return ids[0];
      var kid = activeKid(), tally = {}, best = '', n = 0;
      [kid.now, kid.next].forEach(function (b) { DAYS.forEach(function (d) { b.days[d[0]].forEach(function (e) { var sid = entryKey(e).split('.')[1]; tally[sid] = (tally[sid] || 0) + 1; }); }); });
      ids.forEach(function (id) { if ((tally[id] || 0) > n) { best = id; n = tally[id]; } });
      if (best) return best;
      var mine = mySchool(), last = store('pas-school');
      return mine && ids.indexOf(mine.id) > -1 ? mine.id : last && ids.indexOf(last) > -1 ? last : '';
    };
    var drawAdd = function () {
      addPanel.textContent = '';
      addPanel.hidden = !adding || !!shared;
      if (!adding || shared) return;
      var prog = data.programs[adding.id], b = activeBoard(), ids = schoolsOf(prog);
      var head = el('div', 'add-head');
      head.appendChild(el('h3', null, prog.name));
      var more = el('a', null, 'Full details'); more.href = prog.path; head.appendChild(more);
      addPanel.appendChild(head);
      if (ids.length > 1) {
        var row = el('div', 'add-row');
        row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Which school');
        row.appendChild(el('span', 'hint', 'Which school?'));
        ids.forEach(function (id) {
          var bt = el('button', 'kd', data.schools[id].name);
          bt.type = 'button'; bt.setAttribute('data-school', id); bt.setAttribute('aria-pressed', String(id === adding.school));
          row.appendChild(bt);
        });
        addPanel.appendChild(row);
      }
      if (adding.school) {
        var l = prog.schools[adding.school], how = el('p', 'add-how');
        how.appendChild(el('span', 'pill ' + l.rel, (data.rels[l.rel] || '').replace('{s}', data.schools[adding.school].name)));
        if (l.where) how.appendChild(el('span', null, l.where));
        addPanel.appendChild(how);
      }
      var days = el('div', 'add-row'), key = adding.id + '.' + adding.school, picked = [], pickedNote = '';
      days.setAttribute('role', 'group'); days.setAttribute('aria-label', 'Which days');
      days.appendChild(el('span', 'hint', adding.school ? 'Which days?' : 'Choose the school first, then the days.'));
      DAYS.forEach(function (d) {
        var bt = el('button', 'day', d[2]);
        bt.type = 'button'; bt.setAttribute('data-day', d[0]); bt.setAttribute('aria-label', d[1]);
        bt.disabled = !adding.school;
        var isOn = !!adding.school && findEntry(b.days[d[0]], key) > -1;
        bt.setAttribute('aria-pressed', String(isOn));
        if (prog.days && prog.days.indexOf(d[0]) < 0) { bt.className += ' off'; bt.title = 'Not listed for ' + d[1] + 's'; }
        if (adding.day === d[0]) bt.className += ' asked';
        if (isOn) { picked.push(d[0]); var at0 = findEntry(b.days[d[0]], key); if (!pickedNote) pickedNote = entryNote(b.days[d[0]][at0]); }
        days.appendChild(bt);
      });
      addPanel.appendChild(days);
      var addWarn = dayWarning(prog.days, prog.offerDays, pickedNote, picked);
      if (addWarn) addPanel.appendChild(el('p', 'day-warn', addWarn));
      var foot = el('div', 'actions'), done = el('button', 'btn', 'Done');
      done.type = 'button'; done.setAttribute('data-add-done', '');
      foot.appendChild(done);
      addPanel.appendChild(foot);
    };
    var closeAdd = function () { addList.hidden = true; addInput.setAttribute('aria-expanded', 'false'); addInput.removeAttribute('aria-activedescendant'); addActive = -1; };
    var pickAdd = function (id, schoolId, how, day) {
      var prog = data.programs[id];
      if (!prog) return;
      adding = { id: id, school: schoolId && prog.schools[schoolId] && data.schools[schoolId] ? schoolId : guessSchool(prog), day: day || '' };   // day: the one Plan my week picked, marked until the panel closes
      if (fillTabs && fill !== 'add') setFill('add');   // a program picked from elsewhere lands on the Add tab
      addInput.value = ''; closeAdd(); addStatus.textContent = '';
      drawAdd();
      track({ event: 'pas_program_pick', program_id: id, method: how });
      var first = addPanel.querySelector(adding.school ? (day ? '.day[data-day="' + day + '"]' : '.day') : '.kd') || addPanel.querySelector('.day');
      if (first) first.focus();
    };
    var renderAdd = function () {
      var words = addInput.value.toLowerCase().split(/\s+/).filter(Boolean);
      addList.textContent = ''; addShown = []; addActive = -1;
      if (!words.length) { closeAdd(); return; }
      var tests = words.map(function (w) { return new RegExp('(^|[^a-z0-9])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); });
      var every = function (hay) { return tests.every(function (t) { return t.test(hay); }); };
      var hits = Object.keys(data.programs).filter(function (id) { return every(data.programs[id].q); });
      var mineB = mySchool();   // a match in the name comes first, then what works for the child's school
      var rank = function (id) { return (every(data.programs[id].name.toLowerCase()) ? 0 : 2) + (mineB && !data.programs[id].schools[mineB.id] ? 1 : 0); };
      hits.sort(function (a, b) { return rank(a) - rank(b) || data.programs[a].name.localeCompare(data.programs[b].name); });
      addShown = hits.slice(0, 8);
      var b = activeBoard();
      addShown.forEach(function (id, i) {
        var prog = data.programs[id], names = schoolsOf(prog).map(function (sid) { return data.schools[sid].name; });
        var li = el('li'); li.id = 'add-opt-' + i; li.setAttribute('role', 'option');
        var bt = el('button'); bt.type = 'button'; bt.tabIndex = -1;
        bt.appendChild(el('b', null, prog.name));
        bt.appendChild(el('span', 'finder-meta', (data.types[prog.type] ? data.types[prog.type].label + ' · ' : '') + names.slice(0, 3).join(', ') + (names.length > 3 ? ' and ' + (names.length - 3) + ' more' : '')));
        var on = DAYS.filter(function (d) { return b.days[d[0]].some(function (e) { return entryKey(e).split('.')[0] === id; }); }).map(function (d) { return d[2]; });
        if (on.length) bt.appendChild(el('span', 'pill onsite', 'On this week: ' + on.join(', ')));
        bt.addEventListener('click', function () { pickAdd(id, '', 'roster_search'); });
        li.appendChild(bt); addList.appendChild(li);
      });
      if (hits.length > addShown.length) addList.appendChild(el('li', 'finder-note', (hits.length - addShown.length) + ' more. Keep typing to narrow it down.'));
      if (!hits.length) {
        var none = el('li', 'finder-note');
        none.appendChild(document.createTextNode('No program by that name is listed yet. '));
        var ask = el('a', null, 'Tell us about it.'); ask.href = data.suggest;
        none.appendChild(ask); addList.appendChild(none);
      }
      addList.hidden = false; addInput.setAttribute('aria-expanded', 'true');
    };
    if (adder) {
      addInput.addEventListener('input', renderAdd);
      addInput.addEventListener('focus', function () { if (addInput.value) renderAdd(); });
      addInput.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          if (!addShown.length) return;
          e.preventDefault();
          addActive = e.key === 'ArrowDown' ? (addActive + 1) % addShown.length : (addActive <= 0 ? addShown.length - 1 : addActive - 1);
          all(addList, 'li[role="option"]').forEach(function (li, i) { li.setAttribute('aria-selected', String(i === addActive)); });
          addInput.setAttribute('aria-activedescendant', 'add-opt-' + addActive);
        } else if (e.key === 'Enter') {
          var pick = addShown[addActive > -1 ? addActive : 0];
          if (!pick) return;
          e.preventDefault();
          pickAdd(pick, '', 'roster_search');
        } else if (e.key === 'Escape') { closeAdd(); }
      });
      document.addEventListener('click', function (e) { if (!adder.contains(e.target)) closeAdd(); });
      addPanel.addEventListener('click', function (e) {
        var t = e.target.closest ? e.target.closest('[data-school], [data-day], [data-add-done]') : null;
        if (!t || !adding) return;
        if (t.hasAttribute('data-add-done')) { adding = null; addStatus.textContent = ''; drawAdd(); addInput.focus(); return; }
        if (t.hasAttribute('data-school')) {
          adding.school = t.getAttribute('data-school');
          store('pas-school', adding.school);
          drawAdd();
          var again = addPanel.querySelector('.kd[aria-pressed="true"]');
          if (again) again.focus();
          return;
        }
        var day = t.getAttribute('data-day'), r = loadRosters(), b = activeBoard(), key = adding.id + '.' + adding.school, prog = data.programs[adding.id];
        var dayName = DAYS.filter(function (d) { return d[0] === day; })[0][1];
        var i = findEntry(b.days[day], key), msg;
        if (i > -1) { b.days[day].splice(i, 1); msg = 'Took ' + prog.name + ' off ' + dayName + '. '; }
        else {
          if (b.days[day].length >= 8) { addStatus.textContent = dayName + ' is full.'; return; }
          var note = '';   // keep the class already chosen for this program on another day
          DAYS.forEach(function (d) { var at = findEntry(b.days[d[0]], key); if (at > -1 && !note) note = entryNote(b.days[d[0]][at]); });
          b.days[day].push(makeEntry(key, note));
          track({ event: 'pas_board_add', program_id: adding.id, school: adding.school, day: day, board: r.active === 'next' ? 'upcoming' : 'current', children: r.kids.length });
          hit('p:' + adding.id, 'plan');
          msg = 'Added ' + prog.name + ' to ' + dayName + '. ';
        }
        saveRosters();
        render();
        addStatus.textContent = msg + savedNote();
        var same = addPanel.querySelector('[data-day="' + day + '"]');
        if (same) same.focus();
      });
      // ----- Browse: for someone who doesn't know what to type. Every after-school program, narrowed by what it is, which
      // school it serves, its neighborhood and whether it's free; "Add" opens the same day picker as a search hit. -----
      var explore = $('#explore'), exToggle = $('#explore-toggle'), exClose = $('#explore-close'), exTypes = $('#explore-types'), exSchool = $('#explore-school'), exHood = $('#explore-hood'), exFree = $('#explore-free'), exCount = $('#explore-count'), exList = $('#explore-list'), exMore = $('#explore-more');
      if (explore && exToggle) {
        var exState = { type: '', school: '', hood: '', free: false, shown: 12 };
        (data.hoods || []).forEach(function (h) { var o = el('option', null, h); o.value = h; exHood.appendChild(o); });
        var exHits = function () {
          return Object.keys(data.programs).filter(function (id) {
            var p = data.programs[id];
            if (exState.type && p.types.indexOf(exState.type) < 0) return false;
            if (exState.school && !p.schools[exState.school]) return false;
            if (exState.hood && (p.hoods || []).indexOf(exState.hood) < 0) return false;
            if (exState.free && !(p.free || (exState.school && p.schools[exState.school].free))) return false;
            return true;
          }).sort(function (a, b) { return data.programs[a].name.localeCompare(data.programs[b].name); });
        };
        var drawExplore = function () {
          if (explore.hidden) return;
          var hits = exHits(), b = activeBoard(), sid = exState.school;
          all(exTypes, '.xt').forEach(function (x) { x.setAttribute('aria-pressed', String(x.getAttribute('data-type') === exState.type)); });
          exList.textContent = '';
          hits.slice(0, exState.shown).forEach(function (id) {
            var p = data.programs[id], li = el('li', 'explore-item'), main = el('div', 'explore-main'), t = data.types[p.type];
            var name = el('b', null, p.name);
            var meta = [t ? t.label : '', (p.hoods || []).slice(0, 2).join(', ')].filter(Boolean).join(' · ');
            var where = sid && p.schools[sid] ? (data.rels[p.schools[sid].rel] || '').replace('{s}', data.schools[sid].name) : schoolsOf(p).slice(0, 3).map(function (x) { return data.schools[x].name; }).join(', ') + (schoolsOf(p).length > 3 ? ' and ' + (schoolsOf(p).length - 3) + ' more' : '');
            main.appendChild(name);
            main.appendChild(el('span', 'finder-meta', meta + (where ? ' · ' + where : '')));
            if (p.free || (sid && p.schools[sid] && p.schools[sid].free)) main.appendChild(el('span', 'pill onsite', 'Free'));
            var on = DAYS.filter(function (d) { return b.days[d[0]].some(function (e) { return entryKey(e).split('.')[0] === id; }); }).map(function (d) { return d[2]; });
            if (on.length) main.appendChild(el('span', 'pill pickup', 'On this week: ' + on.join(', ')));
            li.appendChild(main);
            var acts = el('div', 'explore-acts'), add = el('button', 'btn', 'Add'), more = el('a', null, 'Details');
            add.type = 'button'; add.setAttribute('aria-label', 'Add ' + p.name);
            add.addEventListener('click', function () { pickAdd(id, sid, 'explore'); if (addPanel.scrollIntoView) addPanel.scrollIntoView({ block: 'center' }); });
            more.href = p.path;
            acts.appendChild(add); acts.appendChild(more); li.appendChild(acts);
            exList.appendChild(li);
          });
          exCount.textContent = hits.length ? [hits.length, exState.free ? 'free' : '', exState.type && data.types[exState.type] ? data.types[exState.type].label.toLowerCase() : '', hits.length === 1 ? 'program' : 'programs', sid ? 'at or picking up from ' + data.schools[sid].name : '', exState.hood ? 'in ' + exState.hood : ''].filter(Boolean).join(' ') + '.' : 'Nothing matches that mix. Loosen one of the choices.';
          exMore.hidden = hits.length <= exState.shown;
          if (!exMore.hidden) exMore.textContent = 'Show ' + Math.min(12, hits.length - exState.shown) + ' more';
        };
        var openExplore = function (open) {
          explore.hidden = !open; exToggle.setAttribute('aria-expanded', String(open));
          if (open) { closeAdd(); exState.shown = 12; drawExplore(); track({ event: 'pas_explore', action: 'open' }); var f = exTypes.querySelector('.xt'); if (f && f.focus) f.focus(); }
          else exToggle.focus();
        };
        exToggle.addEventListener('click', function () { openExplore(explore.hidden); });
        exClose.addEventListener('click', function () { openExplore(false); });
        exTypes.addEventListener('click', function (e) {
          var t = e.target.closest ? e.target.closest('.xt') : null; if (!t) return;
          exState.type = t.getAttribute('data-type'); exState.shown = 12; drawExplore();
          track({ event: 'pas_explore', action: 'type', type: exState.type || 'all' });
        });
        exSchool.addEventListener('change', function () { exState.school = data.schools[exSchool.value] ? exSchool.value : ''; exState.shown = 12; drawExplore(); track({ event: 'pas_explore', action: 'school', school: exState.school || 'any' }); });
        exHood.addEventListener('change', function () { exState.hood = exHood.value; exState.shown = 12; drawExplore(); track({ event: 'pas_explore', action: 'neighborhood' }); });
        exFree.addEventListener('change', function () { exState.free = exFree.checked; exState.shown = 12; drawExplore(); track({ event: 'pas_explore', action: 'free', on: exFree.checked ? 1 : 0 }); });
        exMore.addEventListener('click', function () { exState.shown += 12; drawExplore(); });
        // a school already chosen for this child starts the browsing there
        var mine0 = mySchool();
        if (mine0 && data.schools[mine0.id]) { exSchool.value = mine0.id; exState.school = mine0.id; }
        window.pasExploreRedraw = drawExplore;
      }
      // The week builder starts from the child's school as well (focusCard in build.mjs): asked until it's known, then one
      // line. The answer is the same "my school" the lists use, and browsing and search start from it.
      var bFocus = $('#board-focus');
      if (bFocus) (function () {
        var bAsk = bFocus.querySelector('.focus-ask'), bOn = bFocus.querySelector('.focus-on'), bName = bFocus.querySelector('.focus-name'), bPick = bFocus.querySelector('.focus-pick'), bChange = bFocus.querySelector('.focus-change');
        var paintB = function (asking) {
          var m = mySchool(), on = !!m && !!data.schools[m.id] && !asking;
          bAsk.hidden = on; bOn.hidden = !on;
          bFocus.className = bFocus.className.replace(/ answered\b/g, '') + (on ? ' answered' : '');
          if (on) bName.textContent = data.schools[m.id].name;
          if (m && data.schools[m.id]) bPick.value = m.id;
        };
        bPick.addEventListener('change', function () {
          var id = bPick.value; if (!id || !data.schools[id]) return;
          keepSchool(id, data.schools[id].name);
          if (exSchool) { exSchool.value = id; var ev; try { ev = new Event('change'); } catch (e) { ev = document.createEvent('Event'); ev.initEvent('change', true, true); } exSchool.dispatchEvent(ev); }
          paintB(false);
          if (addInput.value) renderAdd();
          track({ event: 'pas_focus', focus: 'school', how: 'planner' });
        });
        bChange.addEventListener('click', function () { paintB(true); if (bPick.focus) bPick.focus(); });
        bFocus.hidden = !!shared;
        paintB(false);
      })();
      // Arriving from a program's page ("Add to your week"): open that program here, ready for its days.
      var asked = query();
      if (asked.wk && data.weekend && data.weekend[asked.wk] && !shared && mayPlan()) {   // from the weekend classes page: "Add Saturday to your week"
        if (window.history && history.replaceState) { try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* file preview */ } }
        window.setTimeout(function () { addWeekend(asked.wk, asked.day === 'sun' ? 'sun' : 'sat', 'weekend_page'); if (wkBox && wkBox.scrollIntoView) wkBox.scrollIntoView({ block: 'center' }); }, 0);
      }
      if (asked.add && data.programs[asked.add] && !shared && mayPlan()) {
        if (window.history && history.replaceState) { try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* file preview */ } }
        var askDay = /^(mon|tue|wed|thu|fri|sat|sun)$/.test(asked.day || '') ? asked.day : '';   // from Kids' Playground's "Plan my week": the day picked
        window.setTimeout(function () { pickAdd(asked.add, asked.school || '', askDay ? 'plan_my_week' : 'program_page', askDay); if (adder.scrollIntoView) adder.scrollIntoView({ block: 'center' }); }, 0);
      }
    }

    // ----- a themed week: pick a school and a theme, and Monday to Friday fills at random from the matching programs -----
    var roller = $('#roller');
    if (roller && data.themes) {
      var rollSchool = $('#roll-school'), rollGrade = $('#roll-grade'), rollStatus = $('#roll-status'), rollAfter = $('#roll-after'), rollUndo = $('#roll-undo'), rollAgain = $('#roll-again');
      var themeBtns = all(roller, '[data-theme]');
      var rolled = null;      // the last roll: { kid, which, before, sig, theme }. "before" is the week as it was before the first roll.
      var rollerSeen = false;
      var themeName = function (id) { var b = roller.querySelector('[data-theme="' + id + '"] b'); return b ? b.textContent : 'Themed'; };
      var inTheme = function (theme, tags) { return tags.some(function (t) { return theme.types.indexOf(t) > -1 || (theme.words || []).indexOf(t) > -1; }); };
      // A listing made of separate clubs is judged club by club: each has its own grades and its own kind.
      var classFits = function (p, c, theme, grade) {
        var info = p.cls && p.cls[c];
        if (!info) return true;
        return (!grade || !info.g || info.g.indexOf(grade) > -1) && inTheme(theme, info.t);
      };
      var themePool = function (theme, sid, grade) {
        return Object.keys(data.programs).filter(function (id) {
          var p = data.programs[id];
          if (!p.schools[sid] || (grade && p.grades && p.grades.indexOf(grade) < 0)) return false;
          if (p.cls) return p.offers.some(function (c) { return classFits(p, c, theme, grade); });
          // A whole program is in a theme by its type, or by a keyword the theme names. (A keyword that happens to
          // spell a type, like an aftercare that mentions "games", doesn't make it a games program.)
          return p.types.some(function (x) { return theme.types.indexOf(x) > -1; }) || p.kw.some(function (w) { return (theme.words || []).indexOf(w) > -1; });
        });
      };
      // One program a day. A program or class already used this week costs points, so the week spreads out before it repeats;
      // a program that doesn’t publish its days is a last resort, one that is only nearby costs a little; the rest is chance.
      var rollWeek = function (theme, sid, grade) {
        var ids = themePool(theme, sid, grade), used = {}, usedClass = {}, usedType = {}, board = emptyBoard(), guessed = [], n = 0;
        DAYS.forEach(function (d) {
          var best = null;
          ids.forEach(function (id) {
            var p = data.programs[id];
            if (p.days && p.days.indexOf(d[0]) < 0) return;
            var classes = p.offers.length ? p.offers.filter(function (c) { var on = p.offerDays && p.offerDays[c]; return (!on || on.indexOf(d[0]) > -1) && classFits(p, c, theme, grade); }) : [''];
            classes.forEach(function (c) {
              var kind = '', kindUse = 99;
              (p.cls && p.cls[c] ? p.cls[c].t : p.types).forEach(function (t) { if (theme.types.indexOf(t) > -1 && (usedType[t] || 0) < kindUse) { kind = t; kindUse = usedType[t] || 0; } });
              if (kindUse === 99) kindUse = 0;   // in the theme by a keyword, not a type
              var score = (used[id] || 0) * 7 + (usedClass[id + '~' + c] || 0) * 100 + (theme.mix ? kindUse * 6 : 0) + (!p.days ? 30 : p.schools[sid].rel === 'nearby' ? 3 : 0) + Math.random() * 12;
              if (!best || score < best.score) best = { id: id, c: c, kind: kind, score: score };
            });
          });
          if (!best) return;
          used[best.id] = (used[best.id] || 0) + 1;
          usedClass[best.id + '~' + best.c] = 1;
          usedType[best.kind] = (usedType[best.kind] || 0) + 1;
          board.days[d[0]].push(makeEntry(best.id + '.' + sid, best.c));
          n++;
          var prog = data.programs[best.id];
          if (!prog.days && guessed.indexOf(prog.name) < 0) guessed.push(prog.name);
        });
        return { board: board, guessed: guessed, n: n };
      };
      var sameSpot = function () { var r = loadRosters(); return !!rolled && rolled.kid === r.kid && rolled.which === r.active; };
      // A week someone built by hand, or changed since the last roll, takes a second tap to replace.
      var needsOk = function () { var b = activeBoard(); return countPicks(b) > 0 && !(sameSpot() && rolled.sig === JSON.stringify(b.days)); };
      var disarm = function () { themeBtns.concat([rollAgain]).forEach(function (b) { b.removeAttribute('data-armed'); }); };
      var drawThemes = function () {
        var sid = rollSchool.value, grade = rollGrade.value;
        themeBtns.forEach(function (b) {
          var n = sid ? themePool(data.themes[b.getAttribute('data-theme')], sid, grade).length : 0;
          b.disabled = !n;
          b.querySelector('[data-n]').textContent = !sid ? '' : n ? n + (n === 1 ? ' program' : ' programs') + ' to draw from' : 'Nothing listed yet';
        });
        disarm();
      };
      var doRoll = function (id, btn, how) {
        var theme = data.themes[id], sid = rollSchool.value, r = loadRosters();
        if (!theme || shared) return;
        if (!sid || !data.schools[sid]) { rollStatus.textContent = 'Choose a school first.'; rollSchool.focus(); return; }
        if (needsOk() && !btn.getAttribute('data-armed')) {
          disarm(); btn.setAttribute('data-armed', '1');
          rollStatus.textContent = 'This replaces the week below. Tap again to go ahead.';
          return;
        }
        disarm();
        var res = rollWeek(theme, sid, rollGrade.value);
        if (!res.n) { rollStatus.textContent = 'Nothing is listed for that theme at ' + data.schools[sid].name + ' yet.'; return; }
        if (!sameSpot()) rolled = { kid: r.kid, which: r.active, before: cleanBoard(activeBoard()) };
        res.board.wk = cleanBoard(activeBoard()).wk;   // a themed week fills Monday to Friday; the weekend stays as it was
        r.kids[r.kid][r.active] = res.board;
        rolled.sig = JSON.stringify(res.board.days); rolled.theme = id;
        saveRosters(); say(''); render();
        rollUndo.textContent = countPicks(rolled.before) ? 'Put back what I had' : 'Clear it';
        rollAfter.hidden = false;
        rollStatus.textContent = themeName(id) + ' week rolled for ' + data.schools[sid].name + (res.n < 5 ? ', with ' + res.n + ' of the 5 days filled' : '') + '. '
          + (res.guessed.length ? 'The day is a guess for ' + res.guessed.join('; ') + ', which ' + (res.guessed.length > 1 ? 'don’t' : 'doesn’t') + ' publish ' + (res.guessed.length > 1 ? 'their' : 'its') + ' days. ' : '')
          + savedNote();
        track({ event: 'pas_theme_week', theme: id, school: sid, method: how });
      };
      themeBtns.forEach(function (b) { b.addEventListener('click', function () { doRoll(b.getAttribute('data-theme'), b, 'roll'); }); });
      rollAgain.addEventListener('click', function () { if (rolled) doRoll(rolled.theme, rollAgain, 'again'); });
      rollUndo.addEventListener('click', function () {
        if (!sameSpot()) return;
        var r = loadRosters(), had = countPicks(rolled.before);
        r.kids[r.kid][r.active] = rolled.before;
        track({ event: 'pas_theme_week', theme: rolled.theme, school: rollSchool.value, method: 'undo' });
        rolled = null; rollAfter.hidden = true; disarm();
        saveRosters(); render();
        rollStatus.textContent = had ? 'Your week is back the way it was.' : 'Cleared.';
      });
      rollSchool.addEventListener('change', function () { if (rollSchool.value) store('pas-school', rollSchool.value); rollStatus.textContent = ''; drawThemes(); });
      rollGrade.addEventListener('change', function () { rollStatus.textContent = ''; drawThemes(); });
      // One grade kept in the profile is the obvious starting point; with several, the parent picks.
      try { var keptGrades = JSON.parse(store('pas-my-grades') || '[]'); if (Array.isArray(keptGrades) && keptGrades.length === 1 && all(rollGrade, 'option').some(function (o) { return o.value === keptGrades[0]; })) rollGrade.value = keptGrades[0]; } catch (e) { /* nothing kept */ }
      // Start from the school in the link ("Roll a themed week for Nebinger"), the saved school, or the one looked at last.
      var rollAsk = query().roll || '', mineNow = mySchool(), lastSchool = store('pas-school');
      var startSchool = data.schools[rollAsk] ? rollAsk : mineNow && data.schools[mineNow.id] ? mineNow.id : lastSchool && data.schools[lastSchool] ? lastSchool : Object.keys(data.schools).length === 1 ? Object.keys(data.schools)[0] : '';
      if (startSchool) rollSchool.value = startSchool;
      drawThemes();
      syncRoller = function (total) {
        if (fillTabs) fillTabs.hidden = !!shared;
        if (!rollerSeen) { rollerSeen = true; if (data.schools[rollAsk]) setFill('roll'); }   // on the roll tab when a school's page sent someone here to roll; a tap away otherwise
        if (rolled && !sameSpot()) { rolled = null; rollAfter.hidden = true; rollStatus.textContent = ''; disarm(); }
      };
      if (data.schools[rollAsk] && !shared) {
        if (window.history && history.replaceState) { try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* file preview */ } }
        window.setTimeout(function () { if (adder.scrollIntoView) adder.scrollIntoView({ block: 'start' }); }, 0);
      }
    }

    // ----- moving cards: drag one by its colored top to another day, or use the day buttons on the card -----
    var moveEntry = function (from, entry, to, at) {
      var b = activeBoard(), i = b.days[from].indexOf(entry);
      if (i < 0) return;
      var k = lookup(entry), label = k ? k.prog.name : 'That';
      var toName = DAYS.filter(function (d) { return d[0] === to; })[0][1];
      if (from !== to && findEntry(b.days[to], entryKey(entry)) > -1) { say(label + ' is already on ' + toName + '.'); return; }
      if (from !== to && b.days[to].length >= 8) { say(toName + ' is full.'); return; }
      b.days[from].splice(i, 1);
      if (at == null || at > b.days[to].length) at = b.days[to].length;
      b.days[to].splice(at, 0, entry);
      saveRosters();
      var heads = k ? dayWarning(k.prog.days, k.prog.offerDays, k.note, [to]) : '';
      say(from === to ? savedNote() : 'Moved ' + label + ' to ' + toName + '. ' + (heads ? 'Heads up: ' + heads.charAt(0).toLowerCase() + heads.slice(1) + ' ' : '') + savedNote());
      render();
    };
    var drag = null;
    var endDrag = function () {
      if (!drag) return;
      if (drag.ghost && drag.ghost.parentNode) drag.ghost.parentNode.removeChild(drag.ghost);
      if (drag.li) drag.li.classList.remove('dragging');
      all(week, '.daycol.drop').forEach(function (c) { c.classList.remove('drop'); });
      document.body.classList.remove('is-dragging');
      drag = null;
    };
    var columnAt = function (x, y) {
      var under = document.elementFromPoint(x, y);
      return under && under.closest ? under.closest('.daycol') : null;
    };
    week.addEventListener('pointerdown', function (e) {
      var handle = e.target.closest ? e.target.closest('.tc-top') : null;
      if (!handle || shared || (e.pointerType === 'mouse' && e.button !== 0)) return;
      var li = handle.closest('li.pick');
      drag = { li: li, day: li.getAttribute('data-day'), entry: li.getAttribute('data-entry'), x: e.clientX, y: e.clientY, started: false, ghost: null, handle: handle };
      try { handle.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
    });
    week.addEventListener('pointermove', function (e) {
      if (!drag) return;
      if (!drag.started) {
        if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 8) return;
        drag.started = true;
        var box = drag.li.getBoundingClientRect();
        drag.dx = e.clientX - box.left; drag.dy = e.clientY - box.top;
        drag.ghost = drag.li.cloneNode(true);
        drag.ghost.className += ' ghost';
        drag.ghost.style.width = box.width + 'px';
        document.body.appendChild(drag.ghost);
        drag.li.classList.add('dragging');
        document.body.classList.add('is-dragging');
      }
      e.preventDefault();
      drag.ghost.style.left = (e.clientX - drag.dx) + 'px';
      drag.ghost.style.top = (e.clientY - drag.dy) + 'px';
      var col = columnAt(e.clientX, e.clientY);
      all(week, '.daycol.drop').forEach(function (c) { if (c !== col) c.classList.remove('drop'); });
      if (col) col.classList.add('drop');
      // on a phone the days are stacked: scroll when the card is held near the top or bottom of the screen
      if (e.clientY < 70) window.scrollBy(0, -14); else if (e.clientY > window.innerHeight - 70) window.scrollBy(0, 14);
    });
    week.addEventListener('pointerup', function (e) {
      if (!drag) return;
      var d = drag, col = d.started ? columnAt(e.clientX, e.clientY) : null;
      var at = null;
      if (col) {   // drop above the first card whose middle is below the pointer
        at = 0;
        all(col, 'li.pick').forEach(function (other) {
          if (other === d.li) return;
          var r = other.getBoundingClientRect();
          if (e.clientY > r.top + r.height / 2) at++;
        });
      }
      endDrag();
      if (col) moveEntry(d.day, d.entry, col.getAttribute('data-day'), at);
    });
    week.addEventListener('pointercancel', endDrag);

    // ----- the week card: one picture of the roster, drawn here in the browser -----
    // Nothing is uploaded. An optional photo is read straight off the device, drawn onto the card, and never stored.
    var maker = $('#card-maker'), canvas = $('#card-canvas');
    var teacherBox = $('#card-teacher'), noteBox = $('#card-note'), photoBox = $('#card-photo'), photoClear = $('#card-photo-clear'), cardStatus = $('#card-status');
    var photo = null;
    var DISPLAY = '"Figtree", "Arial Black", Arial, sans-serif', BODY = '"Atkinson Hyperlegible", "Segoe UI", system-ui, sans-serif';
    var fit = function (ctx, text, max) {   // shorten with an ellipsis until it fits
      if (ctx.measureText(text).width <= max) return text;
      while (text.length > 1 && ctx.measureText(text + '…').width > max) text = text.slice(0, -1);
      return text.replace(/[\s,;:(]+$/, '') + '…';
    };
    var box = function (ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    };
    var drawCard = function () {
      if (!canvas || !canvas.getContext || shared) return;
      var r = loadRosters(), kid = r.kids[r.kid], which = r.active, b = kid[which];
      // A week with something on Saturday or Sunday gets a taller card: the five days keep their size and the weekend
      // sits in one more row beneath them, split in two.
      var wkOn = weekendCount(b) > 0, EXTRA = wkOn ? 184 : 0;
      if (canvas.height !== 1350 + EXTRA) canvas.height = 1350 + EXTRA;
      var ctx = canvas.getContext('2d'), W = 1080, H = 1350 + EXTRA, FOOT = 160;
      var teacher = cleanName(kid.teacher), note = String(kid.cardNote || '').replace(/\s+/g, ' ').replace(/^ | $/g, '');
      ctx.clearRect(0, 0, W, H);
      // a daytime sky, like the top of the site, over the site's deep-blue footer
      var sky = ctx.createLinearGradient(0, 0, 0, H - FOOT); sky.addColorStop(0, '#96C9FF'); sky.addColorStop(1, '#C3E1FF');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#0A3566'; ctx.fillRect(0, H - FOOT, W, FOOT);
      // brand
      drawMark(ctx, 56, 44, 44, drawCard);
      ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
      // photo
      var hasPhoto = !!photo, textMax = hasPhoto ? 720 : 968;
      if (hasPhoto) {
        var cx = 916, cy = 176, rad = 104;
        ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, rad, 0, 7); ctx.closePath(); ctx.clip();
        var pw = photo.naturalWidth || photo.width, ph = photo.naturalHeight || photo.height, side = Math.min(pw, ph);
        ctx.drawImage(photo, (pw - side) / 2, (ph - side) / 2, side, side, cx - rad, cy - rad, rad * 2, rad * 2);
        ctx.restore();
        ctx.lineWidth = 8; ctx.strokeStyle = '#F3C613'; ctx.beginPath(); ctx.arc(cx, cy, rad, 0, 7); ctx.stroke();
      }
      // title
      var title = (kid.name ? possessive(kid.name) : 'Our') + ' week', size = 92;
      do { ctx.font = '850 ' + size + 'px ' + DISPLAY; size -= 4; } while (ctx.measureText(title).width > textMax && size > 44);
      ctx.fillStyle = '#0B2140'; ctx.fillText(fit(ctx, title, textMax), 56, 196);
      ctx.font = '400 32px ' + BODY; ctx.fillStyle = '#1F3A60';
      ctx.fillText(fit(ctx, (wkOn ? 'After school and weekends' : 'After school') + (which === 'next' ? ', next term' : '') + (teacher ? '  ·  for ' + teacher : ''), textMax), 56, 248);
      // the five days
      var top = 300, bottom = note ? 1068 : 1172, gap = 12, rowH = (bottom - top - gap * 4) / 5;
      DAYS.forEach(function (day, i) {
        var y = top + i * (rowH + gap);
        ctx.fillStyle = '#FFFFFF'; box(ctx, 48, y, 984, rowH, 22); ctx.fill();
        ctx.fillStyle = '#F3C613'; box(ctx, 48, y, 150, rowH, 22); ctx.fill(); ctx.fillRect(170, y, 28, rowH);
        ctx.fillStyle = '#2A2100'; ctx.font = '800 44px ' + DISPLAY; ctx.textAlign = 'center';
        var picks = b.days[day[0]].map(lookup).filter(Boolean);
        ctx.fillText(day[2].toUpperCase(), 123, y + rowH / 2 + (picks.length > 2 ? 4 : 16));
        if (picks.length > 2) { ctx.font = '700 22px ' + BODY; ctx.fillText('+ ' + (picks.length - 2) + ' more', 123, y + rowH / 2 + 40); }
        ctx.textAlign = 'left';
        if (!picks.length) { ctx.fillStyle = '#7A8DA6'; ctx.font = '400 30px ' + BODY; ctx.fillText('No program', 232, y + rowH / 2 + 10); return; }
        var showN = Math.min(picks.length, 2), blockH = Math.min(74, Math.floor(rowH / 2) - 1), startY = y + (rowH - showN * blockH) / 2;
        picks.slice(0, showN).forEach(function (k, j) {
          var by = startY + j * blockH, type = data.types[k.prog.type] || { color: '#0F4D90' };
          ctx.fillStyle = type.color; box(ctx, 222, by + 6, 10, blockH - 14, 5); ctx.fill();
          ctx.fillStyle = '#0B2140'; ctx.font = '750 34px ' + DISPLAY; ctx.fillText(fit(ctx, k.prog.name, 760), 248, by + (blockH < 74 ? 31 : 34));
          var bits = [k.note, k.prog.pickupBy ? 'pick up by ' + k.prog.pickupBy : '', k.link.where].filter(Boolean).join('  ·  ');
          ctx.fillStyle = '#4D607A'; ctx.font = '400 25px ' + BODY; ctx.fillText(fit(ctx, bits || pillText(k), 760), 248, by + (blockH < 74 ? 61 : 66));
        });
      });
      if (wkOn) {   // Saturday and Sunday, side by side
        var wy = bottom + gap, wh = EXTRA - gap, cw = (984 - gap) / 2;
        WKDAYS.forEach(function (day, i) {
          var x = 48 + i * (cw + gap);
          ctx.fillStyle = '#FFFFFF'; box(ctx, x, wy, cw, wh, 22); ctx.fill();
          ctx.fillStyle = '#FFEFA2'; box(ctx, x, wy, 104, wh, 22); ctx.fill(); ctx.fillRect(x + 78, wy, 26, wh);
          var picks = b.wk[day[0]].map(wkLookup).filter(Boolean);
          ctx.fillStyle = '#0B2140'; ctx.font = '800 34px ' + DISPLAY; ctx.textAlign = 'center';
          ctx.fillText(day[2].toUpperCase(), x + 52, wy + wh / 2 + (picks.length > 2 ? 0 : 12));
          if (picks.length > 2) { ctx.font = '700 19px ' + BODY; ctx.fillText('+ ' + (picks.length - 2) + ' more', x + 52, wy + wh / 2 + 30); }
          ctx.textAlign = 'left';
          var tw = cw - 104 - 46;
          if (!picks.length) { ctx.fillStyle = '#7A8DA6'; ctx.font = '400 27px ' + BODY; ctx.fillText('Nothing planned', x + 126, wy + wh / 2 + 9); return; }
          var showN = Math.min(picks.length, 2), blockH = 76, startY = wy + (wh - showN * blockH) / 2;
          picks.slice(0, showN).forEach(function (k, j) {
            var by = startY + j * blockH, type = data.types[k.prog.type] || { color: '#0F4D90' };
            ctx.fillStyle = type.color; box(ctx, x + 120, by + 8, 9, blockH - 18, 4.5); ctx.fill();
            ctx.fillStyle = '#0B2140'; ctx.font = '750 28px ' + DISPLAY; ctx.fillText(fit(ctx, k.prog.name, tw), x + 142, by + 33);
            ctx.fillStyle = '#4D607A'; ctx.font = '400 22px ' + BODY; ctx.fillText(fit(ctx, k.note || (k.prog.times && k.prog.times[day[0]]) || 'Weekend class', tw), x + 142, by + 61);
          });
        });
      }
      if (note) {
        ctx.fillStyle = '#0A3566'; box(ctx, 48, 1082 + EXTRA, 984, 92, 22); ctx.fill();
        ctx.fillStyle = '#FFFFFF'; ctx.font = '400 30px ' + BODY; ctx.fillText(fit(ctx, 'Note: ' + note, 930), 76, 1139 + EXTRA);
      }
      // footer: where this came from, so a shared or printed card leads back to the site
      var host = String(data.site || '').replace(/^https?:\/\//, '') || location.host;
      ctx.fillStyle = '#F3C613'; ctx.font = '800 40px ' + DISPLAY; ctx.fillText('Build your own week', 56, H - FOOT + 70);
      ctx.fillStyle = '#FFFFFF'; ctx.font = '700 36px ' + BODY; ctx.fillText(host, 56, H - FOOT + 118);
      if (data.qr && data.qr.length) {   // a QR code to the site, drawn from the pattern the build provides
        var n = data.qr.length, quiet = 2, boxSize = 130, cell = boxSize / (n + quiet * 2), qx = W - 56 - boxSize, qy = H - FOOT + 15;
        ctx.fillStyle = '#FFFFFF'; box(ctx, qx, qy, boxSize, boxSize, 10); ctx.fill();
        ctx.fillStyle = '#0B2140';
        for (var ry = 0; ry < n; ry++) for (var rx = 0; rx < n; rx++) if (data.qr[ry].charAt(rx) === '1') ctx.fillRect(qx + (rx + quiet) * cell, qy + (ry + quiet) * cell, Math.ceil(cell), Math.ceil(cell));
        ctx.fillStyle = '#CFE3FB'; ctx.font = '400 24px ' + BODY; ctx.textAlign = 'right'; ctx.fillText('Scan to plan yours', qx - 20, H - FOOT + 118); ctx.textAlign = 'left';
      }
      weekSharer.stale();
    };
    var weekSharer = pictureSharer(canvas);
    var cardFile = function (done) {
      var name = (cleanName(activeKid().name) || 'our').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'our';
      canvas.toBlob(function (blob) { done(blob, name + '-week.png'); }, 'image/png');
    };
    if (maker && canvas && canvas.getContext && canvas.toBlob) {
      teacherBox.addEventListener('input', function () { activeKid().teacher = teacherBox.value.slice(0, 40); saveRosters(); drawCard(); });
      noteBox.addEventListener('input', function () { activeKid().cardNote = noteBox.value.slice(0, 110); saveRosters(); drawCard(); });
      photoBox.addEventListener('change', function () {
        var file = photoBox.files && photoBox.files[0];
        if (!file) return;
        var url = URL.createObjectURL(file), img = new Image();
        img.onload = function () { URL.revokeObjectURL(url); photo = img; photoClear.hidden = false; cardStatus.textContent = 'Photo added. It stays on this device.'; drawCard(); };
        img.onerror = function () { URL.revokeObjectURL(url); cardStatus.textContent = 'That file couldn’t be read as a picture. Try a JPG or PNG.'; };
        img.src = url;
      });
      photoClear.addEventListener('click', function () { photo = null; photoBox.value = ''; photoClear.hidden = true; cardStatus.textContent = 'Photo removed.'; drawCard(); });
      $('#card-save').addEventListener('click', function () {
        cardFile(function (blob, name) {
          var a = el('a'); a.href = URL.createObjectURL(blob); a.download = name;
          document.body.appendChild(a); a.click(); document.body.removeChild(a);
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
          cardStatus.textContent = 'Saved as ' + name + '. Attach it to an email or a text.';
          track_share('image_save');
        });
      });
      var shareCard = $('#card-share');
      if (navigator.share && navigator.canShare && window.File) {
        var probe = null;
        try { probe = new File([new Blob(['x'], { type: 'image/png' })], 'week.png', { type: 'image/png' }); } catch (e) { probe = null; }
        if (probe && navigator.canShare({ files: [probe] })) {
          shareCard.hidden = false;
          shareCard.addEventListener('click', function () {
            var who = (cleanName(activeKid().name) || 'our').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'our';
            // No title: Apple's share sheet turns a title into a second preview of the picture. The link rides along as text.
            weekSharer.share(who + '-week.png', heading(activeKid().name, loadRosters().active) + '. Make your own at ' + (data.site || '') + '/?utm_source=week_card&utm_medium=share',
              function () { track_share('image_share'); }, function () { cardStatus.textContent = 'Sharing didn’t open here. Use Save as image, then send the picture.'; });
          });
        }
      }
      var copyCard = $('#card-copy-pic');
      if (copyCard && canCopyPicture) {
        copyCard.hidden = false;
        copyCard.addEventListener('click', function () { copyCanvas(canvas, 'Make your own at ' + String(data.site || '').replace(/^https?:\/\//, ''), function (ok) { cardStatus.textContent = ok ? 'Picture copied. Paste it into a message.' : 'Copying didn’t work in this browser. Use Save as image.'; if (ok) track_share('image_copy'); }); });
      }
      $('#card-print').addEventListener('click', function () {
        document.body.classList.add('print-card');
        var after = function () { document.body.classList.remove('print-card'); window.removeEventListener('afterprint', after); };
        window.addEventListener('afterprint', after);
        track_share('print');
        window.print();
      });
      // A small copy of the card sits in the "Share this schedule" strip under the week, so people see what they would send.
      var thumb = $('#share-thumb'), paintCard = drawCard;
      drawCard = function () { paintCard(); if (thumb) { try { var th = Math.round(thumb.width * canvas.height / canvas.width); if (thumb.height !== th) thumb.height = th; var t = thumb.getContext('2d'); t.clearRect(0, 0, thumb.width, thumb.height); t.drawImage(canvas, 0, 0, thumb.width, thumb.height); } catch (e) { /* the strip works without its preview */ } } };
      var shareCtaBtn = $('#share-cta-btn');
      if (shareCtaBtn) shareCtaBtn.addEventListener('click', function () {
        var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (window.pasPageView) window.pasPageView('card');   // the card is a view of the week builder
        maker.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
        maker.classList.add('flash');
        setTimeout(function () { maker.classList.remove('flash'); }, 2200);
        var head = maker.querySelector('h2'); if (head) { try { head.focus({ preventScroll: true }); } catch (e) { /* older browsers */ } }
        track_share('cta_click');
      });
      if (document.fonts && document.fonts.load) {   // draw again once the site's fonts are ready
        Promise.all([document.fonts.load('800 92px Figtree'), document.fonts.load('400 30px "Atkinson Hyperlegible"')]).then(drawCard, function () { /* fall back to system fonts */ });
      }
    }

    Object.keys(data.programs).forEach(function (id) {   // suggestions for the class field
      if (!data.programs[id].offers.length) return;
      var dl = el('datalist'); dl.id = 'offers-' + id;
      data.programs[id].offers.forEach(function (o) { var opt = el('option'); opt.value = o; dl.appendChild(opt); });
      boardPage.appendChild(dl);
    });
    render();
    if (!shared && !storageOk) say(savedNote());
  }

  // ----- summer schedule: a camp for each week of the summer, for each child, kept with the rosters on this device -----
  var sumEl = document.querySelector('[data-summer]');
  if (sumEl) (function () {
    var sd = JSON.parse(document.getElementById('summer-data').textContent);
    var $s = function (sel) { return sumEl.querySelector(sel); };
    var weeksEl = $s('#sum-weeks'), stripEl = $s('#sum-strip'), countEl = $s('#sum-count'), costEl = $s('#sum-cost');
    var toolsEl = $s('#sum-tools'), statusEl = $s('#sum-status'), ageBox = $s('#sum-age'), nameBox = $s('#sum-name');
    var kidsRow = $s('#sum-kids'), kidAdd = $s('#sum-kid-add'), kidDrop = $s('#sum-kid-drop');
    var dropSure = null, dropSureFor = -1;   // the open "remove this child?" ask, if any
    var chart = document.querySelector('.sum-chart'), chartNote = document.getElementById('sum-chart-note');
    var ids = Object.keys(sd.camps).sort(function (a, b) { return sd.camps[a].n.localeCompare(sd.camps[b].n); });
    var suggestUrl = sumEl.getAttribute('data-suggest') || '';   // the suggestion form, set to a missing camp
    // A week at home, away or with a plan of the parent's own goes on the week like a camp. Each stands in as a camp
    // with no dates, hours or price; what the parent wrote in for the week is on this device (sumWhat, by Monday).
    Object.keys(OWN).forEach(function (t) { sd.camps[t] = { n: OWN[t], w: [], y: 0, x: 1, p: null, h: '', a: [0, 99], hood: '', own: true }; });
    var r = loadRosters();
    var weekWhat = function (k, i) { return (k && k.sumWhat && k.sumWhat[sd.weeks[i].d]) || ''; };
    var nameOf = function (id, i, k) { var c = sd.camps[id]; return c.own ? weekWhat(k || kid(), i) || c.n : c.n; };
    // Each child's summer is { y: the summer, w: { "2027-06-07": [camp ids] }, ok: the ones ticked, age: "7" }. One made for another summer starts over.
    var sumOf = function (k) {
      if (!k.sum || k.sum.y !== sd.year) k.sum = { y: sd.year, w: {}, ok: {}, age: (k.sum && k.sum.age) || '' };
      if (!k.sum.ok) k.sum.ok = {};
      return k.sum;
    };
    r.kids.forEach(function (k) {
      var s = sumOf(k), w = {};
      sd.weeks.forEach(function (wk) { var got = (s.w[wk.d] || []).filter(function (id, i, a) { return sd.camps[id] && a.indexOf(id) === i; }); if (got.length) w[wk.d] = got; });
      s.w = w; s.ok = cleanSumOk(s.ok, w);
    });
    // A plan made before children could be named was kept on its own: it becomes the first child's.
    try {
      var old = JSON.parse(store('pas-summer') || 'null');
      if (old && old.y === sd.year && old.w && typeof old.w === 'object' && !Object.keys(sumOf(r.kids[0]).w).length) {
        sd.weeks.forEach(function (wk) { var got = Array.isArray(old.w[wk.d]) ? old.w[wk.d].filter(function (id, i, a) { return typeof id === 'string' && sd.camps[id] && a.indexOf(id) === i; }).slice(0, 6) : []; if (got.length) r.kids[0].sum.w[wk.d] = got; });
        if (/^\d{1,2}$/.test(String(old.age || ''))) r.kids[0].sum.age = String(old.age);
      }
      if (old) { window.localStorage.removeItem('pas-summer'); saveRosters(); }
    } catch (e) { /* nothing to carry over */ }
    var kid = function () { return r.kids[r.kid]; };
    var plan = function () { return sumOf(kid()); };
    var campHref = function (id) { return sd.camps[id] && sd.camps[id].u ? sd.camps[id].u : sd.campUrl ? sd.campUrl.replace('CAMP-ID', id) : sd.campsPage + '#' + id; };   // each camp's own page, or its program's page
    var say = function (t) { statusEl.textContent = t || ''; };
    var picksOf = function (k, i) { return sumOf(k).w[sd.weeks[i].d] || []; };
    var picks = function (i) { return picksOf(kid(), i); };
    var ageOf = function (k) { return k.age || sumOf(k).age || ''; };
    var fitsAge = function (c) { var age = ageOf(kid()); if (!age || c.own) return true; var a = +age; return a >= Math.floor(c.a[0]) && a <= c.a[1]; };
    var price = function (c) { return c.p === 0 ? 'Free' : c.p ? '$' + c.p + ' a week' : ''; };
    var dates = function (c) { return !c.w.length ? 'No dates listed' : c.x ? sd.year + ' dates' : c.y + ' dates, as a guide'; };
    var coveredOf = function (k) { return sd.weeks.filter(function (w, i) { return picksOf(k, i).length; }).length; };
    var covered = function () { return coveredOf(kid()); };
    var planners = function () { return r.kids.map(function (k, i) { return { k: k, i: i, name: k.name || (r.kids.length > 1 ? 'Child ' + (i + 1) : '') }; }).filter(function (x) { return coveredOf(x.k) > 0; }); };
    var costOf = function (k) { var t = 0; sd.weeks.forEach(function (w, i) { picksOf(k, i).forEach(function (id) { t += sd.camps[id].p || 0; }); }); return t; };
    var ev = function (action, more) { var o = { event: 'pas_summer', action: action, weeks_covered: covered(), children: r.kids.length }; if (more) Object.keys(more).forEach(function (x) { o[x] = more[x]; }); track(o); };
    var openWeek = -1;
    // Putting a camp on a week isn't signing up for it. As on the days-off plan, a parent ticks each camp week once they
    // have: a mark of their own, kept with the plan, that the site has no way to check. What is left is on the To do page.
    var okOf = function (k, i, id) { var t = sumOf(k).ok[sd.weeks[i].d]; return !!t && t.indexOf(id) > -1; };
    var todoLine = $s('#sum-todo-line');
    var untick = function (k, i, id) { var o = sumOf(k).ok, d = sd.weeks[i].d; if (!o[d]) return; o[d] = o[d].filter(function (x) { return x !== id; }); if (!o[d].length) delete o[d]; };
    var setOk = function (k, i, id, on, how, focusId) {
      var o = sumOf(k).ok, d = sd.weeks[i].d;
      untick(k, i, id);
      if (on) o[d] = picksOf(k, i).filter(function (x) { return x === id || (o[d] || []).indexOf(x) > -1; });   // in the order the week has them
      saveRosters();
      ev(on ? 'signed_up' : 'signed_up_undo', { method: how, weeks: 1 });
      say(on ? 'Marked: signed up for ' + sd.camps[id].n + ', ' + sd.weeks[i].label + '.' : sd.camps[id].n + ', ' + sd.weeks[i].label + ', is back on your to-do list.');
      draw();
      var f = focusId && document.getElementById(focusId);   // the page was redrawn: put the keyboard back where it was
      if (f && f.focus) f.focus();
    };
    // what is left to sign up for, as one line in the tally, for every child; a week counts until its Friday
    var drawTodo = function () {
      if (!todoLine) return;
      var left = 0, done = 0;
      planners().forEach(function (x) { sd.weeks.forEach(function (wk, i) { if (isoDay(wk.d, 4) < today0) return; picksOf(x.k, i).forEach(function (id) { if (sd.camps[id].own) return; if (okOf(x.k, i, id)) done++; else left++; }); }); });
      todoLine.textContent = '';
      if (!left && !done) return;
      todoLine.appendChild(document.createTextNode(left ? left + (left === 1 ? ' camp week' : ' camp weeks') + ' still to sign up for. ' : 'Signed up for every camp week in the plan. '));
      if (sd.todo) { var tl = el('a', null, left ? 'See your to-do list' : 'See the list'); tl.href = sd.todo; todoLine.appendChild(tl); }
    };
    // The weeks as a list (how the page opens), on a calendar a month at a time, or as the chart of when each camp runs.
    // Signed in, that chart is moved here from its own section further down, which then goes, so nobody has to scroll
    // for it (signed out, that section is where it stays). The choice is kept on this device.
    var n0 = new Date(), today0 = n0.getFullYear() + '-' + ('0' + (n0.getMonth() + 1)).slice(-2) + '-' + ('0' + n0.getDate()).slice(-2);
    var monthBox = $s('#sum-month'), viewBtns = all(sumEl, '#sum-views .vs'), shareEmpty = $s('#sum-share-empty');
    var chartSlot = $s('#sum-chart-slot'), chartBlock = document.getElementById('sum-chart-block'), chartSec = document.getElementById('chart');
    var chartIn = !!(chartSlot && chartBlock && chartSec && mayPlan());
    if (chartIn) { chartSlot.appendChild(chartBlock); chartSec.hidden = true; if (window.pasJump) window.pasJump(); }
    viewBtns.forEach(function (b) { if (b.getAttribute('data-view') === 'chart' && !chartIn) b.hidden = true; });
    var isoDay = function (iso, n) { var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
    // which week each weekday of the summer belongs to, and the months to page through (one that only gets the tail of a week is left out)
    var weekOfDay = {}, inMonth = {};
    sd.weeks.forEach(function (wk, i) { for (var n = 0; n < 5; n++) { var iso = isoDay(wk.d, n); weekOfDay[iso] = i; inMonth[iso.slice(0, 7)] = (inMonth[iso.slice(0, 7)] || 0) + 1; } });
    var calMonths = Object.keys(inMonth).sort().filter(function (mk) { return inMonth[mk] >= 5; });
    var weeksIn = function (mk) { var out = []; sd.weeks.forEach(function (wk, i) { for (var n = 0; n < 5; n++) if (isoDay(wk.d, n).slice(0, 7) === mk) { out.push(i); return; } }); return out; };
    var kept = store('pas-sum-view');
    var view = kept === 'cal' && monthBox ? 'cal' : kept === 'chart' && chartIn ? 'chart' : 'list', calMonth = '', calWeek = -1;
    // "Make it a calendar" is the planner's fourth view once any child has a week planned: the picture to print or
    // send. It is never the view the page opens on, so it isn't kept.
    var canCard = function () { return !!(cardBox && canvas && canvas.getContext && canvas.toBlob) && planners().length > 0; };
    var setView = function (want, quiet) {
      view = want === 'cal' && monthBox ? 'cal' : want === 'chart' && chartIn ? 'chart' : want === 'card' ? 'card' : 'list'; openWeek = -1;
      if (!quiet) { if (view !== 'card') store('pas-sum-view', view); ev('view_' + view); }   // quiet: the page chose the view (a link in from a camp), so it isn't kept
      draw();
    };
    viewBtns.forEach(function (b) { b.addEventListener('click', function () { setView(b.getAttribute('data-view')); }); });
    // Every week of the summer with a camp on it brings Eddie.
    var cheerSum = function (was) {
      var full = sd.weeks.length > 0 && covered() === sd.weeks.length;
      if (!full || was) return;
      var me = kid(), others = r.kids.filter(function (k) { return k !== me && coveredOf(k) > 0 && coveredOf(k) < sd.weeks.length; });
      var line = others.length && me.name ? 'You planned ' + possessive(me.name) + ' whole summer.' : 'You planned the whole summer.';
      cheer('summer', 'sum-' + r.kid, line);
      say('You did it! ' + line + ' Too cool for school!');
    };
    var toggle = function (id, i, how, what) {
      var s = plan(), d = sd.weeks[i].d, list = s.w[d] || [], at = list.indexOf(id), c = sd.camps[id], full0 = sd.weeks.length > 0 && covered() === sd.weeks.length;
      var me = kid(); if (!me.sumWhat) me.sumWhat = {};
      if (at > -1 && !(c.own && what !== undefined)) { list.splice(at, 1); untick(me, i, id); }   // off the week: whatever was signed up for is no longer the plan
      else if (at < 0) {
        if (list.length >= 6) { say('That week already has six camps. Take one off first.'); return; }
        list.push(id);
      }
      if (c.own) { if (at > -1 && what === undefined) { if (!list.some(function (x) { return sd.camps[x].own; })) delete me.sumWhat[d]; } else if (what !== undefined) { if (cleanName(what)) me.sumWhat[d] = cleanName(what); else delete me.sumWhat[d]; } }
      var name = nameOf(id, i);
      if (list.length) s.w[d] = list; else delete s.w[d];
      saveRosters();
      ev(at > -1 && !(c.own && what !== undefined) ? 'remove' : 'add', { camp_id: id, week: i + 1, method: how });
      if (at < 0 && !c.own) hit('c:' + id, 'plan');
      if (c.own) { say(at > -1 && what === undefined ? name + ' is off ' + sd.weeks[i].label + '.' : name + ' is on ' + sd.weeks[i].label + '.'); draw(); if (at < 0) cheerSum(full0); return; }
      say(at > -1 ? c.n + ' is off ' + sd.weeks[i].label + '.' : c.n + ' is on ' + sd.weeks[i].label + '.' + (c.w.indexOf(i) < 0 ? (c.w.length ? ' It didn’t list that week, so check with the camp.' : ' It hasn’t listed dates, so check with the camp.') : !c.x ? ' That’s the week it ran in ' + c.y + '.' : ''));
      draw();
      if (at < 0) cheerSum(full0);
    };
    var option = function (id, i) {
      var c = sd.camps[id], b = el('button', 'sum-opt');
      b.type = 'button';
      b.appendChild(el('b', null, c.n));
      b.appendChild(el('small', null, [isFav(kid(), 'c:' + id) ? '★ ' + possessive(kid().name || 'their') + ' favorite' : '', c.hood, c.h, price(c), dates(c)].filter(Boolean).join(' · ')));
      b.addEventListener('click', function () { openWeek = -1; toggle(id, i, 'week_list'); });
      return b;
    };
    var drawCard = function () { /* set below, once the canvas is ready */ };
    var draw = function () {
      var me = kid(), n = covered(), total = 0, unpriced = 0, booked = 0, many = r.kids.length > 1;
      // who: one chip per child once there are two, and the name and age of the one being planned
      kidsRow.textContent = ''; kidsRow.hidden = !many;
      if (many) r.kids.forEach(function (k, i) {
        var chip = el('button', 'kid', kidLabel(k, i)); chip.type = 'button'; chip.setAttribute('aria-pressed', String(i === r.kid));
        chip.addEventListener('click', function () { r.kid = i; saveRosters(); openWeek = -1; say(''); draw(); });
        kidsRow.appendChild(chip);
      });
      kidAdd.hidden = r.kids.length >= MAX_KIDS;
      var bare = !countPicks(me.now) && !countPicks(me.next) && !Object.keys(me.off || {}).length && !(me.groups || []).length && !me.prof;
      if (dropSure && (dropSureFor !== r.kid || !many || !bare)) dropSure();   // the question was about another child
      kidDrop.hidden = !many || !bare || !!dropSure;   // a child with an after-school roster is removed on the roster page, where share groups are told
      if (document.activeElement !== nameBox) nameBox.value = me.name || '';
      if (!me.name && $s('#sum-kid-edit')) $s('#sum-kid-edit').open = true;
      if (document.activeElement !== ageBox) ageBox.value = ageOf(me);
      weeksEl.textContent = ''; stripEl.textContent = '';
      // a sibling's weeks, to start from
      var same = sumEl.querySelector('.sum-same'); if (same) same.parentNode.removeChild(same);
      if (many && !n && view !== 'card') {
        var others = r.kids.filter(function (k) { return k !== me && coveredOf(k) > 0; });
        if (others.length) {
          same = el('p', 'sum-same'); same.appendChild(el('span', 'hint', 'Going to the same camps? '));
          others.forEach(function (k) {
            var b = el('button', 'clear', 'Copy ' + possessive(kidLabel(k, r.kids.indexOf(k))) + ' weeks'); b.type = 'button';
            b.addEventListener('click', function () { var w = {}, what = {}; Object.keys(sumOf(k).w).forEach(function (d) { w[d] = sumOf(k).w[d].slice(); if (k.sumWhat && k.sumWhat[d]) what[d] = k.sumWhat[d]; }); plan().w = w; plan().ok = {}; me.sumWhat = what; saveRosters(); ev('copy_sibling'); say('Copied. Change any week that’s different.'); draw(); });
            same.appendChild(b);
          });
          weeksEl.parentNode.insertBefore(same, weeksEl);
        }
      }
      // which view: the chart instead of the weeks, this child's month with the one week that is picked as a row to
      // choose on, or the picture of the summer
      // Share/Save (the "card" view): the sharing tools, the profile box and the picture, and nothing to pick on
      sumEl.classList.toggle('card-view', view === 'card');
      viewBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-view') === view)); });
      if (shareEmpty) shareEmpty.hidden = !(view === 'card' && !planners().length);
      if (chartSlot) chartSlot.hidden = view !== 'chart';
      weeksEl.hidden = view === 'chart' || view === 'card';
      if (monthBox) {
        monthBox.hidden = view !== 'cal';
        weeksEl.classList.toggle('cal-mode', view === 'cal');
        if (view === 'cal' && calMonths.length) {
          var firstIn = function (mk) { var inM = weeksIn(mk), open = inM.filter(function (i) { return !picks(i).length; }); return open.length ? open[0] : inM.length ? inM[0] : -1; };
          if (calMonths.indexOf(calMonth) < 0) {
            var todo = sd.weeks.filter(function (wk, i) { return !picks(i).length; })[0] || sd.weeks[0];
            calMonth = calMonths.indexOf(todo.d.slice(0, 7)) > -1 ? todo.d.slice(0, 7) : calMonths[0];
          }
          if (openWeek > -1 && weeksIn(calMonth).indexOf(openWeek) > -1) calWeek = openWeek;
          if (calWeek < 0 || weeksIn(calMonth).indexOf(calWeek) < 0) calWeek = firstIn(calMonth);
          var ink = ['#DAEDFE', '#1763B8'];
          calMonthView(monthBox, {
            month: calMonth, months: calMonths, today: today0, caption: 'summer camp weeks' + (me.name ? ' for ' + me.name : ''),
            off: function () { return false; },
            marks: function (iso) {
              var i = weekOfDay[iso]; if (i === undefined) return [];
              var got = picks(i);
              return got.length ? got.map(function (id) {
                var c = sd.camps[id], nm = nameOf(id, i, me); if (c.own) return { cls: 'm-kid', text: nm, ink: ink };
                var ok = okOf(me, i, id);
                return { cls: 'm-kid' + (c.w.indexOf(i) < 0 ? ' m-ask' : '') + (ok ? ' m-ok' : ' m-need'), text: (ok ? '✓ ' : '') + nm, say: nm + (ok ? ', signed up' : ', still to sign up'), ink: ok ? ['#D6F3D2', '#2C8444'] : ['#FFEFA2', '#B88A00'] };
              }) : [{ cls: 'm-kid m-todo', text: 'Not planned', ink: ink }];
            },
            onMonth: function (mk) { calMonth = mk; calWeek = firstIn(mk); openWeek = -1; draw(); },
            onDay: function (iso) {
              calWeek = weekOfDay[iso]; openWeek = picks(calWeek).length ? -1 : calWeek; draw();
              var again = monthBox.querySelector('.cal-day[data-d="' + iso + '"]'); if (again && again.focus) again.focus();   // the month was redrawn: the keyboard stays on the day
              var row = document.getElementById('w-' + sd.weeks[calWeek].d); if (row && row.scrollIntoView) row.scrollIntoView({ block: 'nearest' });
            }
          });
          all(monthBox, '.cal-day').forEach(function (b) { b.setAttribute('aria-pressed', String(weekOfDay[b.getAttribute('data-d')] === calWeek)); });   // the whole week is the pick
          var key = el('p', 'cal-key');
          [['k-ok', '✓ Signed up'], ['k-need', 'Still to sign up'], ['k-kid', 'At home or away'], ['k-todo', 'Not planned yet']].forEach(function (x) { var sw = el('span', 'cal-sw'); sw.appendChild(el('i', x[0])); sw.appendChild(document.createTextNode(x[1])); key.appendChild(sw); });
          monthBox.appendChild(key);
          monthBox.appendChild(el('p', 'hint', 'Tap a week to choose a camp for ' + (me.name || 'your child') + '.'));
        }
      }
      sd.weeks.forEach(function (wk, i) {
        var mine = picks(i);
        var cell = el('i', mine.length ? 'on' : ''); stripEl.appendChild(cell);
        var li = el('li', 'sum-week' + (mine.length ? ' has' : '') + (view === 'cal' && i !== calWeek ? ' cal-hide' : '')); li.id = 'w-' + wk.d;
        var when = el('div', 'sum-when'); when.appendChild(el('b', null, wk.label));
        if (wk.note) when.appendChild(el('span', 'hint', wk.note));
        li.appendChild(when);
        var box = el('div', 'sum-picks');
        mine.forEach(function (id) {
          var c = sd.camps[id], isOk = !c.own && okOf(me, i, id), chip = el('span', 'sum-chip' + (c.own ? ' home' : (c.w.indexOf(i) < 0 ? ' ask' : '') + (isOk ? ' ok' : ' need')));
          if (c.own) chip.appendChild(el('b', null, nameOf(id, i, me)));
          else { var a = el('a', null, c.n); a.href = campHref(id); chip.appendChild(a); }
          var bits = c.own ? (id === 'other' && weekWhat(me, i) ? 'written in' : '') : [c.h, price(c), c.w.indexOf(i) < 0 ? (c.w.length ? 'not a week it listed' : 'no dates listed') : c.x ? '' : 'ran this week in ' + c.y].filter(Boolean).join(' · ');
          if (bits) chip.appendChild(el('small', null, bits));
          var x = el('button', 'sum-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Take ' + nameOf(id, i, me) + ' off ' + wk.label);
          x.addEventListener('click', function () { toggle(id, i, 'week_list'); });
          chip.appendChild(x);
          if (c.own) { box.appendChild(chip); return; }
          // signed up yet? Beside its own camp, because a week can hold more than one
          var pair = el('span', 'sum-pair'), okId = 'ok-' + wk.d + '-' + id, okL = el('label', 'sum-ok' + (isOk ? ' on' : '')), okB = el('input');
          okB.type = 'checkbox'; okB.checked = isOk; okB.id = okId; okB.setAttribute('aria-label', 'Signed up for ' + c.n + ', ' + wk.label);
          okL.appendChild(okB); okL.appendChild(document.createTextNode(isOk ? ' Signed up' : ' Signed up?'));
          okB.addEventListener('change', function () { setOk(me, i, id, okB.checked, 'week_list', okId); });
          pair.appendChild(chip); pair.appendChild(okL); box.appendChild(pair);
          booked++; if (c.p === null) unpriced++; else total += c.p;
        });
        if (!mine.length) box.appendChild(el('span', 'sum-none', 'Nothing yet'));
        li.appendChild(box);
        var add = el('button', 'btn sum-add', mine.length ? 'Add another' : 'Add a camp'); add.type = 'button';
        add.setAttribute('aria-expanded', openWeek === i ? 'true' : 'false');
        add.addEventListener('click', function () { openWeek = openWeek === i ? -1 : i; draw(); var o = weeksEl.querySelector('.sum-choose'); if (o && o.scrollIntoView) o.scrollIntoView({ block: 'nearest' }); });
        li.appendChild(add);
        if (openWeek === i) {
          var age = ageOf(me), ch = el('div', 'sum-choose');
          // Not a camp week? At home, away, or whatever the parent writes in: first, so nobody hunts for it among the camps.
          var ownBox = el('div', 'sum-own');
          ownBox.appendChild(el('p', 'sum-choose-h', 'Not a camp week?'));
          var og = el('div', 'sum-opts own-opts');
          var ownOpt = function (t, small) { var b = el('button', 'sum-opt own'); b.type = 'button'; b.appendChild(el('b', null, OWN[t])); b.appendChild(el('small', null, small)); b.addEventListener('click', function () { openWeek = -1; toggle(t, i, 'week_list'); }); return b; };
          if (mine.indexOf('home') < 0) og.appendChild(ownOpt('home', 'No camp that week'));
          if (mine.indexOf('away') < 0) og.appendChild(ownOpt('away', 'A trip, or out of town'));
          var hasOther = mine.indexOf('other') > -1;
          var wi = el('div', 'sum-writein'), wiLab = el('label', null, hasOther ? 'Or change what you wrote in' : 'Or write in your own plan'); wiLab.htmlFor = 'own-' + wk.d;
          var wiRow = el('div', 'sum-writein-row'), inp = el('input'), go = el('button', 'btn', hasOther ? 'Change it' : 'Use that');
          inp.type = 'text'; inp.id = 'own-' + wk.d; inp.maxLength = 40; inp.placeholder = 'Nana’s, the shore, a camp that isn’t listed here'; inp.autocomplete = 'off'; inp.value = hasOther ? weekWhat(me, i) : '';
          go.type = 'button';
          go.addEventListener('click', function () { var t = cleanName(inp.value); if (!t) { inp.focus(); return; } openWeek = -1; toggle('other', i, 'week_list', t); });
          inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go.click(); } });
          wiRow.appendChild(inp); wiRow.appendChild(go);
          wi.appendChild(wiLab); wi.appendChild(wiRow); wi.appendChild(el('span', 'hint', 'What you write stays on this device.'));
          // A camp the site doesn't list: a way to tell the site, with the name carried to the form on this device only
          // (never in the address, which analytics would see). Nothing is sent unless the parent sends the form.
          if (hasOther && weekWhat(me, i) && suggestUrl) {
            var sg = el('p', 'hint sum-suggest'), sga = el('a', null, 'Suggest it');
            sga.href = suggestUrl;
            sga.addEventListener('click', function () { try { window.sessionStorage.setItem('pas-suggest-camp', weekWhat(me, i)); } catch (e) { /* the form just opens empty */ } ev('suggest_camp', { week: i + 1 }); });
            sg.appendChild(document.createTextNode('Is “' + weekWhat(me, i) + '” a camp? ')); sg.appendChild(sga); sg.appendChild(document.createTextNode(' so other families can find it.'));
            wi.appendChild(sg);
          }
          og.appendChild(wi); ownBox.appendChild(og); ch.appendChild(ownBox);
          var open = ids.filter(function (id) { return mine.indexOf(id) < 0 && fitsAge(sd.camps[id]); });
          var runs = favFirst(me, 'c:', open.filter(function (id) { return sd.camps[id].w.indexOf(i) > -1; }));
          var undated = open.filter(function (id) { return !sd.camps[id].w.length; });
          ch.appendChild(el('p', 'sum-choose-h', runs.length ? (runs.length === 1 ? '1 camp lists this week' : runs.length + ' camps list this week') + (age ? ' for age ' + age : '') : 'No camp' + (age ? ' for age ' + age : '') + ' lists this week yet'));
          var grid = el('div', 'sum-opts'); runs.forEach(function (id) { grid.appendChild(option(id, i)); }); ch.appendChild(grid);
          if (undated.length) {
            var more = el('details', 'sum-more'), sm = el('summary', null, undated.length + (undated.length === 1 ? ' camp that hasn’t' : ' camps that haven’t') + ' listed dates');
            more.appendChild(sm);
            var g2 = el('div', 'sum-opts'); undated.forEach(function (id) { g2.appendChild(option(id, i)); }); more.appendChild(g2);
            ch.appendChild(more);
          }
          if (suggestUrl) {
            var dsc = el('p', 'hint sum-suggest'), dsa = el('a', null, 'Suggest it');
            dsa.href = suggestUrl;
            dsa.addEventListener('click', function () { ev('suggest_camp', { week: i + 1 }); });
            dsc.appendChild(document.createTextNode('Don’t see your camp? ')); dsc.appendChild(dsa); dsc.appendChild(document.createTextNode(', or write it in above for your own plan.'));
            ch.appendChild(dsc);
          }
          li.appendChild(ch);
        }
        weeksEl.appendChild(li);
      });
      var whose = me.name ? possessive(me.name) + ' summer: ' : many ? possessive(kidLabel(me, r.kid)) + ' summer: ' : '';
      countEl.textContent = n ? whose + n + ' of ' + sd.weeks.length + (n === 1 ? ' weeks has a camp.' : ' weeks have a camp.') : whose + 'No weeks filled in yet. ' + sd.weeks.length + ' to go.';
      var everyone = 0; r.kids.forEach(function (k) { everyone += costOf(k); });
      costEl.textContent = booked ? (total ? 'About $' + total.toLocaleString('en-US') + ' at the weekly prices the camps posted' : booked - unpriced ? 'Free, by the prices the camps posted' : '') + (unpriced ? (total || booked - unpriced ? ', not counting ' : '') + (unpriced === 1 ? '1 camp-week' : unpriced + ' camp-weeks') + ' with no weekly price posted' : '') + '.' + (many && everyone > total ? ' All children: about $' + everyone.toLocaleString('en-US') + '.' : '') + ' Before-care, after-care and sibling prices aren’t counted.' : '';
      toolsEl.hidden = !planners().length || view !== 'card';   // the tools live on Share/Save
      drawTodo();
      // the chart: which boxes are in this child's summer, and which camps suit their age
      if (chart) all(chart, 'tbody tr').forEach(function (tr) {
        var id = tr.getAttribute('data-camp'), c = sd.camps[id];
        tr.hidden = mayPlan() && !!c && !fitsAge(c);
        if (mayPlan()) all(tr, 'td.on').forEach(function (td) {
          var i = +td.getAttribute('data-w'), b = td.querySelector('button'), inPlan = picks(i).indexOf(id) > -1;
          if (!b) {
            b = el('button'); b.type = 'button';
            b.addEventListener('click', function () { toggle(id, i, 'chart'); });
            td.textContent = ''; td.appendChild(b);
          }
          b.setAttribute('aria-pressed', inPlan ? 'true' : 'false');
          b.setAttribute('aria-label', c.n + ', ' + sd.weeks[i].label + (inPlan ? ', in your summer' : c.x ? '' : ', ran in ' + c.y));
          td.classList.toggle('picked', inPlan);
        });
      });
      if (chartNote && !chartNote.getAttribute('data-ask')) chartNote.textContent = [many ? 'Taps add to ' + possessive(kidLabel(me, r.kid)) + ' summer.' : '', ageOf(me) ? 'Showing camps that take age ' + ageOf(me) + '.' : ''].filter(Boolean).join(' ');
      drawCard();
    };
    // ----- children -----
    nameBox.addEventListener('input', function () { kid().name = cleanName(nameBox.value); saveRosters(); draw(); });
    kidAdd.addEventListener('click', function () {
      if (r.kids.length >= MAX_KIDS) return;
      r.kids.push(newKid('')); r.kid = r.kids.length - 1; sumOf(kid()); saveRosters(); openWeek = -1;
      ev('sibling_add'); say('Added. Type a first name if you’d like it on the calendar.'); draw();
      if (nameBox.focus) nameBox.focus();
    });
    kidDrop.addEventListener('click', function () {
      if (r.kids.length < 2 || dropSure) return;
      dropSureFor = r.kid;
      dropSure = askSure(kidDrop, 'Remove ' + kidLabel(kid(), r.kid) + ' and their summer?', 'Yes, remove', function () {
        if (r.kids.length < 2) return;
        r.kids.splice(r.kid, 1); r.kid = Math.max(0, r.kid - 1); saveRosters(); openWeek = -1; say('Removed.'); draw();
      }, function () { dropSure = null; dropSureFor = -1; });
    });
    ageBox.addEventListener('change', function () { kid().age = cleanAge(ageBox.value); plan().age = kid().age; saveRosters(); openWeek = -1; draw(); ev('age'); });
    // ----- the plan as text, and as a calendar file -----
    var asText = function () {
      var who = planners(), lines = [], total = 0;
      who.forEach(function (x, n) {
        if (n) lines.push('');
        lines.push((x.name ? possessive(x.name) + ' summer ' : 'Summer ') + sd.year);
        sd.weeks.forEach(function (wk, i) {
          var mine = picksOf(x.k, i).map(function (id) { var c = sd.camps[id], bits = [c.h, price(c), c.own ? '' : okOf(x.k, i, id) ? 'signed up' : 'still to sign up'].filter(Boolean); if (c.p) total += c.p; return nameOf(id, i, x.k) + (bits.length ? ' (' + bits.join(', ') + ')' : ''); });
          lines.push(wk.label + ': ' + (mine.length ? mine.join(' + ') : 'nothing yet'));
        });
      });
      if (!who.length) lines.push('Summer ' + sd.year);
      if (total) lines.push('', 'About $' + total.toLocaleString('en-US') + ' at posted weekly prices.');
      lines.push('Made at ' + sd.page);
      return lines.join('\n');
    };
    $s('#sum-copy').addEventListener('click', function () {
      var text = asText(), done = function () { say('Copied. Paste it into a text or an email.'); ev('copy'); };
      var old = function () { var ta = el('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; } document.body.removeChild(ta); if (ok) done(); else say('This browser wouldn’t copy it. Try Print instead.'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, old); else old();
    });
    var shareBtn = $s('#sum-share');
    if (navigator.share) {
      shareBtn.hidden = false;
      shareBtn.addEventListener('click', function () { navigator.share({ text: asText() }).then(function () { ev('share'); }, function (e) { if (!e || e.name !== 'AbortError') say('Sharing didn’t open here. Use “Copy the plan as text” instead.'); }); });
    }
    // Each camp week becomes one Monday-to-Friday entry. The file is made here, so the names in it go nowhere.
    $s('#sum-cal').addEventListener('click', function () {
      var events = [];
      planners().forEach(function (x) {
        sd.weeks.forEach(function (wk, i) {
          picksOf(x.k, i).forEach(function (id) {
            var c = sd.camps[id];
            events.push({ uid: 'summer-' + sd.year + '-' + x.i + '-' + wk.d + '-' + id, start: wk.d, days: 5, title: (x.name ? x.name + ': ' : '') + nameOf(id, i, x.k),
              text: c.own ? '' : [c.h, price(c), c.hood, c.w.indexOf(i) < 0 ? 'The camp hasn’t listed this week. Check with the camp.' : c.x ? '' : 'This is the week it ran in ' + c.y + '. Check the ' + sd.year + ' dates with the camp.', okOf(x.k, i, id) ? 'Signed up.' : 'Still to sign up.'].filter(Boolean).join('\n'), url: c.own ? sd.page : new URL(campHref(id), location.href).href });
          });
        });
      });
      if (!events.length) { say('Add a camp to a week first.'); return; }
      saveCalendar('summer-' + sd.year + '.ics', events);
      say('Saved summer-' + sd.year + '.ics with ' + events.length + (events.length === 1 ? ' camp week' : ' camp weeks') + '. Open the file to add them to your calendar.');
      ev('calendar', { events: events.length });
    });
    $s('#sum-print').addEventListener('click', function () {
      ev('print');
      if (view !== 'list') {   // "Print the list" means the weeks, whatever is showing: the view comes back afterwards
        var was = view, back = function () { window.removeEventListener('afterprint', back); view = was; draw(); };
        view = 'list'; draw(); window.addEventListener('afterprint', back);
      }
      window.print();
    });
    var clearBtn = $s('#sum-clear'), sure = false;
    clearBtn.addEventListener('click', function () {
      if (!sure) { sure = true; clearBtn.textContent = 'Clear every week' + (r.kids.length > 1 ? ' for ' + kidLabel(kid(), r.kid) : '') + '? Tap again'; window.setTimeout(function () { sure = false; clearBtn.textContent = 'Clear the plan'; }, 5000); return; }
      sure = false; clearBtn.textContent = 'Clear the plan';
      plan().w = {}; plan().ok = {}; kid().sumWhat = {}; saveRosters(); openWeek = -1; draw(); say('Cleared.'); ev('clear');
    });

    // ----- the calendar picture: the whole summer on one card, or a card for each month, with every child on it -----
    var cardBox = $s('#sum-card'), canvas = $s('#sum-canvas'), pagesEl = $s('#sum-pages'), titleBox = $s('#sum-title');
    var photoBox = $s('#sum-photo'), photoClear = $s('#sum-photo-clear'), cardStatus = $s('#sum-card-status');
    var photo = null, page = 'all';
    var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var DISPLAY = '"Figtree", "Arial Black", Arial, sans-serif', BODY = '"Atkinson Hyperlegible", "Segoe UI", system-ui, sans-serif';
    var NAVY = '#0B2140', YELLOW = '#F3C613';
    var INKS = [['#DAEDFE', '#1763B8'], ['#FFEFA2', '#B88A00'], ['#D6F3D2', '#2C8444'], ['#F0DDF7', '#6B3FA0'], ['#FFD9CC', '#CC3000'], ['#E4ECF6', '#4D607A']];
    var dayOf = function (iso, n) { var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + (n || 0)); return d; };
    // The months the summer touches, each with the weeks that have a weekday in it.
    var months = (function () {
      var out = [];
      sd.weeks.forEach(function (wk, i) {
        for (var n = 0; n < 5; n++) {
          var m = dayOf(wk.d, n).getUTCMonth(), at = null;
          out.forEach(function (o) { if (o.m === m) at = o; });
          if (!at) { at = { m: m, weeks: [] }; out.push(at); }
          if (at.weeks.indexOf(i) < 0) at.weeks.push(i);
        }
      });
      return out.filter(function (o) { return o.weeks.some(function (i) { return dayOf(sd.weeks[i].d).getUTCMonth() === o.m; }); });   // a month that only gets the tail of a week isn't worth a card
    })();
    var fitText = function (ctx, text, max) { if (ctx.measureText(text).width <= max) return text; while (text.length > 1 && ctx.measureText(text + '…').width > max) text = text.slice(0, -1); return text.replace(/\s+$/, '') + '…'; };
    var rbox = function (ctx, x, y, w, h, rad) { rad = Math.min(rad, h / 2, w / 2); ctx.beginPath(); ctx.moveTo(x + rad, y); ctx.arcTo(x + w, y, x + w, y + h, rad); ctx.arcTo(x + w, y + h, x, y + h, rad); ctx.arcTo(x, y + h, x, y, rad); ctx.arcTo(x, y, x + w, y, rad); ctx.closePath(); };
    var shortWeek = function (i) { var a = dayOf(sd.weeks[i].d), b = dayOf(sd.weeks[i].d, 4), ma = MONTHS[a.getUTCMonth()].slice(0, 3), mb = MONTHS[b.getUTCMonth()].slice(0, 3); return ma === mb ? ma + ' ' + a.getUTCDate() + '–' + b.getUTCDate() : ma + ' ' + a.getUTCDate() + ' – ' + mb + ' ' + b.getUTCDate(); };
    var defaultTitle = function () {
      var named = planners().filter(function (x) { return x.k.name; }).map(function (x) { return x.k.name; });
      if (named.length && named.length === planners().length && named.length <= 3) return (named.length === 1 ? possessive(named[0]) : named.length === 2 ? named[0] + ' and ' + possessive(named[1]) : named[0] + ', ' + named[1] + ' and ' + possessive(named[2])) + ' summer';
      return 'Our summer';
    };
    var cardTitle = function () { return cleanName(r.sumTitle) || defaultTitle(); };
    var names = function (k, i) { return picksOf(k, i).map(function (id) { return nameOf(id, i, k); }); };
    var paint = function (which) {
      var ctx = canvas.getContext('2d'), W = 1080, H = 1350, FOOT = 150, who = planners(), many = who.length > 1;
      ctx.clearRect(0, 0, W, H);
      var sky = ctx.createLinearGradient(0, 0, 0, H - FOOT); sky.addColorStop(0, '#96C9FF'); sky.addColorStop(1, '#C3E1FF');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#0A3566'; ctx.fillRect(0, H - FOOT, W, FOOT);
      // brand
      drawMark(ctx, 56, 44, 44, drawCard);
      ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
      // top right: the photo, or the sun
      var cx = 928, cy = 158, rad = 100;
      if (photo) {
        ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, rad, 0, 7); ctx.closePath(); ctx.clip();
        var pw = photo.naturalWidth || photo.width, ph = photo.naturalHeight || photo.height, side = Math.min(pw, ph);
        ctx.drawImage(photo, (pw - side) / 2, (ph - side) / 2, side, side, cx - rad, cy - rad, rad * 2, rad * 2);
        ctx.restore();
        ctx.lineWidth = 8; ctx.strokeStyle = YELLOW; ctx.beginPath(); ctx.arc(cx, cy, rad, 0, 7); ctx.stroke();
      } else {
        ctx.fillStyle = YELLOW; ctx.beginPath(); ctx.arc(cx, cy, 50, 0, 7); ctx.fill();
        ctx.strokeStyle = YELLOW; ctx.lineWidth = 9; ctx.lineCap = 'round';
        for (var a = 0; a < 12; a++) { var t = a * Math.PI / 6; ctx.beginPath(); ctx.moveTo(cx + Math.cos(t) * 68, cy + Math.sin(t) * 68); ctx.lineTo(cx + Math.cos(t) * 90, cy + Math.sin(t) * 90); ctx.stroke(); }
        ctx.lineCap = 'butt';
      }
      // title, and which calendar this is
      var textMax = 720, title = cardTitle(), size = 88;
      do { ctx.font = '850 ' + size + 'px ' + DISPLAY; size -= 4; } while (ctx.measureText(title).width > textMax && size > 44);
      ctx.fillStyle = NAVY; ctx.fillText(fitText(ctx, title, textMax), 56, 190);
      var sub = which === 'all' ? 'Summer ' + sd.year : MONTHS[which.m] + ' ' + sd.year;
      ctx.font = '700 34px ' + BODY; ctx.fillStyle = '#1F3A60'; ctx.fillText(sub, 56, 244);
      // who is who, once there are two
      if (many) {
        var lx = 56 + ctx.measureText(sub).width + 34;
        ctx.font = '700 26px ' + BODY;
        who.forEach(function (x, n) {
          var label = fitText(ctx, x.name, 170), w = ctx.measureText(label).width;
          if (lx + 30 + w > 56 + textMax) return;
          ctx.fillStyle = INKS[n % 6][1]; ctx.beginPath(); ctx.arc(lx + 10, 235, 10, 0, 7); ctx.fill();
          ctx.fillStyle = NAVY; ctx.fillText(label, lx + 28, 244);
          lx += 28 + w + 26;
        });
      }
      var top = 290, bottom = H - FOOT - 28, X = 48, WIDE = 984;
      if (which === 'all') {
        // one row a week: the dates on a yellow tab, then a column for each child
        var gap = 8, rowH = (bottom - top - gap * (sd.weeks.length - 1)) / sd.weeks.length, TAB = 236, colW = (WIDE - TAB - 14) / Math.max(1, who.length);
        sd.weeks.forEach(function (wk, i) {
          var y = top + i * (rowH + gap);
          ctx.fillStyle = '#FFFFFF'; rbox(ctx, X, y, WIDE, rowH, 16); ctx.fill();
          ctx.fillStyle = YELLOW; rbox(ctx, X, y, TAB, rowH, 16); ctx.fill(); ctx.fillRect(X + TAB - 20, y, 20, rowH);
          ctx.fillStyle = '#2A2100'; ctx.font = '800 ' + (rowH < 50 ? 24 : 27) + 'px ' + DISPLAY; ctx.textAlign = 'center';
          ctx.fillText(fitText(ctx, shortWeek(i), TAB - 20), X + TAB / 2, y + rowH / 2 + 10); ctx.textAlign = 'left';
          who.forEach(function (x, n) {
            var cxl = X + TAB + 14 + n * colW, mine = names(x.k, i);
            ctx.fillStyle = INKS[n % 6][1]; rbox(ctx, cxl, y + 9, 8, rowH - 18, 4); ctx.fill();
            if (!mine.length) { ctx.fillStyle = '#9DB2CC'; ctx.font = '400 24px ' + BODY; ctx.fillText('open', cxl + 20, y + rowH / 2 + 8); return; }
            ctx.fillStyle = NAVY; ctx.font = '750 ' + (who.length > 2 ? 22 : 26) + 'px ' + DISPLAY;
            ctx.fillText(fitText(ctx, mine.join(' + '), colW - 34), cxl + 20, y + rowH / 2 + 9);
          });
        });
      } else {
        // a month: Monday to Friday across, a row for each week, and a bar for each child's camp
        var rows = which.weeks, HEAD = 44, g = 8, cellW = (WIDE - g * 4) / 5, rH = Math.min(214, (bottom - top - HEAD - g * (rows.length - 1)) / rows.length);
        ctx.font = '800 24px ' + DISPLAY; ctx.fillStyle = '#1F3A60'; ctx.textAlign = 'center';
        ['MON', 'TUE', 'WED', 'THU', 'FRI'].forEach(function (d, n) { ctx.fillText(d, X + n * (cellW + g) + cellW / 2, top + 28); });
        ctx.textAlign = 'left';
        rows.forEach(function (i, rn) {
          var y = top + HEAD + rn * (rH + g);
          for (var n = 0; n < 5; n++) {
            var d = dayOf(sd.weeks[i].d, n), inMonth = d.getUTCMonth() === which.m, x = X + n * (cellW + g);
            ctx.fillStyle = inMonth ? '#FFFFFF' : 'rgba(255,255,255,.45)'; rbox(ctx, x, y, cellW, rH, 14); ctx.fill();
            ctx.fillStyle = inMonth ? NAVY : '#6F87A6'; ctx.font = '800 26px ' + DISPLAY;
            ctx.fillText(String(d.getUTCDate()), x + 14, y + 34);
            if (!inMonth || d.getUTCDate() === 1) { ctx.font = '700 18px ' + BODY; ctx.fillText(MONTHS[d.getUTCMonth()].slice(0, 3), x + 14 + (d.getUTCDate() > 9 ? 38 : 22), y + 33); }
          }
          var bars = who.map(function (x, n) { return { n: n, k: x.k, name: x.name, camps: names(x.k, i) }; }).filter(function (b) { return b.camps.length; });
          if (!bars.length) { ctx.fillStyle = '#9DB2CC'; ctx.font = '400 26px ' + BODY; ctx.textAlign = 'center'; ctx.fillText('Nothing yet', X + WIDE / 2, y + rH / 2 + 26); ctx.textAlign = 'left'; return; }
          var room = rH - 50, bh = Math.min(54, (room - 6 * (bars.length - 1)) / bars.length), fs = Math.max(15, Math.min(28, Math.floor(bh * 0.56)));
          var by0 = y + 46 + Math.max(0, (room - 8 - bars.length * bh - 6 * (bars.length - 1)) / 2);
          bars.forEach(function (b, bn) {
            var by = by0 + bn * (bh + 6), ink = INKS[b.n % 6];
            ctx.fillStyle = ink[0]; rbox(ctx, X + 10, by, WIDE - 20, bh, 12); ctx.fill();
            ctx.fillStyle = ink[1]; rbox(ctx, X + 10, by, 12, bh, 6); ctx.fill();
            ctx.fillStyle = NAVY; ctx.font = '750 ' + fs + 'px ' + DISPLAY;
            var lead = many && b.name ? b.name + ': ' : '', hours = b.camps.length === 1 ? sd.camps[picksOf(b.k, i)[0]].h : '';
            ctx.fillText(fitText(ctx, lead + b.camps.join(' + ') + (hours ? '  ·  ' + hours : ''), WIDE - 64), X + 36, by + bh / 2 + fs * 0.36);
          });
        });
      }
      // footer: where this came from
      var host = String(sd.page || '').replace(/^https?:\/\//, '').replace(/\/$/, '') || location.host + '/summer-schedule';
      ctx.fillStyle = YELLOW; ctx.font = '800 38px ' + DISPLAY; ctx.fillText('Plan your summer', 56, H - FOOT + 64);
      ctx.fillStyle = '#FFFFFF'; ctx.font = '700 32px ' + BODY; ctx.fillText(host, 56, H - FOOT + 110);
      ctx.fillStyle = '#CFE3FB'; ctx.font = '400 24px ' + BODY; ctx.textAlign = 'right'; ctx.fillText('Check dates with each camp', W - 56, H - FOOT + 110); ctx.textAlign = 'left';
      sumSharer.stale();
    };
    var sumSharer = pictureSharer(canvas);
    var pageList = function () { return [['all', 'Whole summer', 'all']].concat(months.map(function (o) { return [String(o.m), MONTHS[o.m], o]; })); };
    var current = function () { var hit = null; pageList().forEach(function (p) { if (p[0] === page) hit = p; }); return hit || pageList()[0]; };
    var slug = function () { return (cardTitle().toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'our-summer'); };
    var fileName = function (p) { return slug() + (p[0] === 'all' ? '' : '-' + p[1].toLowerCase()) + '.png'; };
    if (cardBox && canvas && canvas.getContext && canvas.toBlob) {
      drawCard = function () {
        var any = planners().length > 0 && view === 'card';
        cardBox.hidden = !any;
        if (!any) return;
        titleBox.placeholder = defaultTitle();
        if (document.activeElement !== titleBox) titleBox.value = r.sumTitle || '';
        pagesEl.textContent = '';
        pageList().forEach(function (p) {
          var b = el('button', 'kid', p[1]); b.type = 'button'; b.setAttribute('aria-pressed', String(p[0] === current()[0]));
          b.addEventListener('click', function () { page = p[0]; drawCard(); });
          pagesEl.appendChild(b);
        });
        paint(current()[2]);
      };
      var fileOf = function (p, done) { paint(p[2]); canvas.toBlob(function (blob) { done(blob, fileName(p)); }, 'image/png'); };
      var saveBlob = function (blob, name) { var a = el('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000); };
      titleBox.addEventListener('input', function () { r.sumTitle = titleBox.value.slice(0, 40); saveRosters(); paint(current()[2]); });
      photoBox.addEventListener('change', function () {
        var file = photoBox.files && photoBox.files[0];
        if (!file) return;
        var url = URL.createObjectURL(file), img = new Image();
        img.onload = function () { URL.revokeObjectURL(url); photo = img; photoClear.hidden = false; cardStatus.textContent = 'Photo added. It stays on this device.'; drawCard(); };
        img.onerror = function () { URL.revokeObjectURL(url); cardStatus.textContent = 'That file couldn’t be read as a picture. Try a JPG or PNG.'; };
        img.src = url;
      });
      photoClear.addEventListener('click', function () { photo = null; photoBox.value = ''; photoClear.hidden = true; cardStatus.textContent = 'Photo removed.'; drawCard(); });
      $s('#sum-pic-save').addEventListener('click', function () {
        fileOf(current(), function (blob, name) { saveBlob(blob, name); cardStatus.textContent = 'Saved as ' + name + '.'; ev('card_save', { card: current()[0] === 'all' ? 'summer' : 'month' }); });
      });
      $s('#sum-pic-all').addEventListener('click', function () {
        var list = pageList(), n = 0;
        var next = function () {
          if (n >= list.length) { paint(current()[2]); cardStatus.textContent = 'Saved ' + list.length + ' pictures. If only one arrived, your browser asked whether to allow the rest.'; ev('card_save', { card: 'all' }); return; }
          fileOf(list[n], function (blob, name) { saveBlob(blob, name); n++; window.setTimeout(next, 350); });
        };
        next();
      });
      var picShare = $s('#sum-pic-share');
      if (navigator.share && navigator.canShare && window.File) {
        var probe = null;
        try { probe = new File([new Blob(['x'], { type: 'image/png' })], 'summer.png', { type: 'image/png' }); } catch (e) { probe = null; }
        if (probe && navigator.canShare({ files: [probe] })) {
          picShare.hidden = false;
          picShare.addEventListener('click', function () {
            sumSharer.share(fileName(current()), cardTitle() + '. Plan yours: ' + sd.page + '?utm_source=summer_card&utm_medium=share',
              function () { ev('card_share'); }, function () { cardStatus.textContent = 'Sharing didn’t open here. Use Save as image, then send the picture.'; });
          });
        }
      }
      var picCopy = $s('#sum-pic-copy');
      if (canCopyPicture) {
        picCopy.hidden = false;
        picCopy.addEventListener('click', function () { copyCanvas(canvas, 'Plan your own at ' + String(sd.page || '').replace(/^https?:\/\//, '').replace(/\/$/, ''), function (ok) { cardStatus.textContent = ok ? 'Picture copied. Paste it into a message.' : 'Copying didn’t work in this browser. Use Save as image.'; if (ok) ev('card_copy'); }); });
      }
      $s('#sum-pic-print').addEventListener('click', function () {
        document.body.classList.add('print-card');
        var after = function () { document.body.classList.remove('print-card'); window.removeEventListener('afterprint', after); };
        window.addEventListener('afterprint', after);
        ev('card_print'); window.print();
      });
      if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('800 88px Figtree'), document.fonts.load('400 30px "Atkinson Hyperlegible"')]).then(function () { if (!cardBox.hidden) drawCard(); }, function () { /* system fonts will do */ });
    } else if (cardBox) cardBox.hidden = true;

    // What the accounts script (groups.js) needs to keep the summer in a profile. It adds onSave.
    window.pasSummer = {
      year: sd.year, weeks: sd.weeks.map(function (w) { return w.d; }), camps: sd.camps, track: track, maxKids: MAX_KIDS, newKid: newKid,
      rosters: function () { return r; },
      save: function () { store('pas-rosters', JSON.stringify(r)); },
      redraw: function () { openWeek = -1; draw(); },
      cleanOk: cleanSumOk,   // the ticks that still have their camp on their week
      favorites: function (list) { setFavs(list); draw(); }   // from Kids' Playground, by first name
    };
    draw();
    if (!storageOk) say('This browser is blocking saved data, so your summer won’t be here when you come back. Copy or print it before you leave.');
    // From a camp's card: "Add to your summer" lands on that camp's row of the chart.
    var asked = query().add;
    if (asked && sd.camps[asked]) {
      var c0 = sd.camps[asked], row = chart ? chart.querySelector('tr[data-camp="' + asked + '"]') : null;
      if (row && c0.w.length) {
        if (row.hidden) { plan().age = ''; draw(); }
        row.classList.add('ask');
        if (chartNote) { chartNote.setAttribute('data-ask', '1'); chartNote.textContent = 'Tap the weeks you want for ' + c0.n + '.'; }
        if (chartIn && view !== 'chart') setView('chart', true);   // signed in, the chart is one of the planner's views
        window.setTimeout(function () { var wrap = chartIn ? chartSlot : document.getElementById('chart'); if (wrap && wrap.scrollIntoView) wrap.scrollIntoView(); if (row.scrollIntoView) row.scrollIntoView({ block: 'center' }); }, 0);
      } else say(c0.n + ' hasn’t listed dates we can chart. Add it to any week with “Add a camp”, under the camps that haven’t listed dates.');
    }
  })();

  // ----- my kids' calendar: the whole year from every plan. Only a signed-in parent sees it: groups.js checks who is
  // signed in and hands over what their profile holds, and this draws it. Nothing on this page is sent anywhere. -----
  var yearEl = document.querySelector('[data-year-page]');
  if (yearEl) (function () {
    var yd = JSON.parse(document.getElementById('year-data').textContent);
    var $y = function (id) { return document.getElementById(id); };
    var now0 = new Date(), today0 = now0.getFullYear() + '-' + ('0' + (now0.getMonth() + 1)).slice(-2) + '-' + ('0' + now0.getDate()).slice(-2);
    var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var DISPLAY = '"Figtree", "Arial Black", Arial, sans-serif', BODY = '"Atkinson Hyperlegible", "Segoe UI", system-ui, sans-serif';
    var NAVY = '#0B2140', YELLOW = '#F3C613';
    var INKS = [['#DAEDFE', '#1763B8'], ['#FFEFA2', '#B88A00'], ['#D6F3D2', '#2C8444'], ['#F0DDF7', '#6B3FA0'], ['#FFD9CC', '#CC3000'], ['#E4ECF6', '#4D607A']];
    var utc = function (iso, n) { var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + (n || 0)); return d; };
    var isoOf = function (d) { return d.toISOString().slice(0, 10); };
    var shortDay = function (iso) { var d = utc(iso); return MONTHS[d.getUTCMonth()].slice(0, 3) + ' ' + d.getUTCDate(); };
    var longDay = function (iso) { return utc(iso).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }) + ', ' + shortDay(iso); };
    var first = function (s) { return String(s || '').replace(/^\s+/, '').split(/\s+/)[0].slice(0, 20); };
    var offDays = yd.offDays.filter(function (d) { return d.d >= today0; }), offBy = {};
    offDays.forEach(function (d) { offBy[d.d] = d; });
    var S = yd.summer, sumWeeks = S ? S.weeks.filter(function (w) { return utc(w.d, 4) >= utc(today0); }) : [];
    // a week at home, away or with a plan of the parent's own stands in as a camp with no dates; its written-in words are on this device
    if (S) Object.keys(OWN).forEach(function (t) { S.camps[t] = { n: OWN[t], w: [], y: 0, x: 1, h: '', href: '', own: true }; });
    var sumName = function (id, k, d) { var c = S.camps[id]; return c.own ? (k && k.dev && k.dev.sumWhat && k.dev.sumWhat[d]) || c.n : c.n; };
    var weekIndex = function (d) { for (var i = 0; i < S.weeks.length; i++) if (S.weeks[i].d === d) return i; return -1; };
    // A day at home, away or with a plan of the parent's own: the words written in for it are on this device, so they
    // show when this child is also on this device (k.dev), whichever copy the plan itself came from.
    var whatOff = function (k, d) { return (k && k.dev && k.dev.offWhat && k.dev.offWhat[d]) || ''; };
    var offLabel = function (v, k, d) { return isOwn(v) ? whatOff(k, d) || OWN[v] : yd.programs[v] && yd.programs[v].off ? yd.programs[v].n : ''; };
    var shortOff = function (v, k, d) { return isOwn(v) ? whatOff(k, d) || OWN_SHORT[v] : offLabel(v); };
    var postedOff = function (v, d) { return isOwn(v) || (yd.programs[v].off || []).indexOf(d) > -1; };
    var has = function (o) { return Object.keys(o).length > 0; };
    var model = null, photo = null, page = '', statusEl = $y('year-status');
    var say = function (t) { statusEl.textContent = t || ''; };
    // ----- dates of your own -----
    var sameName = function (a, b) { return !!a && !!b && String(a).toLowerCase() === String(b).toLowerCase(); };
    var ownLive = function () {   // what still matters: a single day that hasn't passed, or a weekly one while school is in
      return (loadRosters().own || []).filter(function (o) { return o.r === 'w' ? (!yd.lastDay || yd.lastDay >= today0) : o.d >= today0; });
    };
    var ownFor = function (o, k) { return !o.w.length || o.w.some(function (n) { return sameName(n, k.name); }); };
    var ownWho = function (o) { return o.w.length ? o.w.join(' and ') : ''; };
    var ownWeekly = function (k) { return model.own.filter(function (o) { return o.r === 'w' && (k ? ownFor(o, k) : !o.w.length); }); };
    var ownDayId = function (o) { return ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][utc(o.d).getUTCDay()]; };

    // ----- what there is: each kind of plan comes from the profile when it is kept there, otherwise from this device -----
    var build = function (profile) {
      var r = loadRosters(), kids = [], src = { week: 'none', off: 'none', sum: 'none' }, blank = 0;
      var at = function (name, nth) {   // the child with this first name, or the nth one nobody has named; made if new
        var w = first(name), hit = null, blanks = 0;
        kids.forEach(function (k) { if (hit) return; if (w) { if (k.name.toLowerCase() === w.toLowerCase()) hit = k; } else if (!k.name && blanks++ === nth) hit = k; });
        if (!hit) { hit = { name: w, week: null, off: {}, ok: {}, sum: {}, sumOk: {} }; kids.push(hit); }
        return hit;
      };
      var offOf = function (o) { var out = {}; offDays.forEach(function (d) { var v = o && o[d.d]; if (typeof v === 'string' && offLabel(v)) out[d.d] = v; }); return out; };
      var sumOf = function (w) { var out = {}; sumWeeks.forEach(function (wk) { var a = (w && Array.isArray(w[wk.d]) ? w[wk.d] : []).filter(function (id) { return typeof id === 'string' && S.camps[id]; }).slice(0, 6); if (a.length) out[wk.d] = a; }); return out; };
      var boardOf = function (k) {
        var pick = function (b) { b = cleanBoard(b); return countPicks(b) ? b : null; }, a = pick(k.now), z = pick(k.next);
        return a ? { b: a, which: 'now' } : z ? { b: z, which: 'next' } : null;
      };
      r.kids.forEach(function (k) { kids.push({ name: first(k.name), week: null, off: {}, ok: {}, sum: {}, sumOk: {}, dev: k }); });
      var okFor = function (off, ticked) { var out = {}; Object.keys(off).forEach(function (d) { if (!isOwn(off[d]) && ticked(d)) out[d] = 1; }); return out; };   // the days ticked "signed up"
      var po = profile && profile.daysoff && profile.daysoff.y === yd.year ? profile.daysoff : null;
      if (po) { src.off = 'profile'; blank = 0; po.kids.forEach(function (pk) { var k = at(pk.name, pk.name ? 0 : blank++); k.off = offOf(pk.d); k.ok = okFor(k.off, function (d) { return Array.isArray(pk.ok) && pk.ok.indexOf(d) > -1; }); k.pk = pk; }); }
      else kids.forEach(function (k) { k.off = offOf(k.dev.off); k.ok = okFor(k.off, function (d) { return !!(k.dev.offOk && k.dev.offOk[d]); }); if (has(k.off)) src.off = 'device'; });
      var ps = S && profile && profile.summer && profile.summer.y === S.year ? profile.summer : null;
      if (ps) { src.sum = 'profile'; blank = 0; ps.kids.forEach(function (pk) { var k = at(pk.name, pk.name ? 0 : blank++); k.sum = sumOf(pk.w); k.sumOk = cleanSumOk(pk.ok, k.sum); }); }
      else if (S) kids.forEach(function (k) { if (!k.dev) return; var mine = k.dev.sum && k.dev.sum.y === S.year ? k.dev.sum : null; k.sum = sumOf(mine && mine.w); k.sumOk = cleanSumOk(mine && mine.ok, k.sum); if (has(k.sum)) src.sum = 'device'; });
      blank = 0;
      ((profile && profile.weeks) || []).forEach(function (w) { var b = boardOf(w); if (!b) return; var k = at(w.name, w.name ? 0 : blank++); k.week = b; k.weekSrc = 'profile'; });
      kids.forEach(function (k) { if (k.week || !k.dev) return; var b = boardOf(k.dev); if (b) { k.week = b; k.weekSrc = 'device'; } });
      var own = ownLive();
      kids = kids.filter(function (k) { return k.week || has(k.off) || has(k.sum) || own.some(function (o) { return o.w.some(function (n) { return sameName(n, k.name); }); }); });
      if (kids.some(function (k) { return k.weekSrc === 'device'; })) src.week = 'device'; else if (kids.some(function (k) { return k.week; })) src.week = 'profile';
      kids.forEach(function (k, i) { k.label = k.name || (kids.length > 1 ? 'Child ' + (i + 1) : ''); k.key = (k.name || 'child' + (i + 1)).toLowerCase().replace(/[^a-z0-9]+/g, '-'); });
      // events from listings this family put on its calendar, and the event follows with their automatic ticks (step B3)
      var evs = ((profile && profile.events) || []).filter(function (e) { return e.on && e.d >= today0; });
      return { kids: kids, src: src, own: own, evs: evs, evf: (profile && profile.eventFollows) || [] };
    };
    // every day of the week that has something: the after-school picks, then anything of your own that repeats
    var allWeekLines = function (k, shortNames, noOwn) {
      var lines = k.week ? weekLines(k, shortNames) : [], by = {};
      lines.forEach(function (l) { by[l.id] = l; });
      (noOwn ? [] : ownWeekly(k)).forEach(function (o) {
        var id = ownDayId(o), day = DAYS.concat(WKDAYS).filter(function (x) { return x[0] === id; })[0];
        if (!by[id]) { by[id] = { id: id, day: shortNames ? day[2] : day[1], names: [] }; lines.push(by[id]); }
        by[id].names.push(o.t);
      });
      var order = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
      return lines.sort(function (a, b) { return order.indexOf(a.id) - order.indexOf(b.id); });
    };
    var hasWeekCard = function (k) { return !!k.week || ownWeekly(k).length > 0; };
    // a week's picks as names: [{ day: 'Monday', names: ['Chess club (beginners)'] }]
    var weekLines = function (k, shortNames) {
      var out = [];
      var name = function (e, withSchool) { var id = withSchool ? entryKey(e).split('.')[0] : entryKey(e), p = yd.programs[id], note = entryNote(e); return p ? p.n + (note ? ' (' + note + ')' : '') : ''; };
      DAYS.forEach(function (day) { var n = k.week.b.days[day[0]].map(function (e) { return name(e, true); }).filter(Boolean); if (n.length) out.push({ id: day[0], day: shortNames ? day[2] : day[1], names: n }); });
      WKDAYS.forEach(function (day) { var n = ((k.week.b.wk && k.week.b.wk[day[0]]) || []).map(function (e) { return name(e, false); }).filter(Boolean); if (n.length) out.push({ id: day[0], day: shortNames ? day[2] : day[1], names: n }); });
      return out;
    };
    // what kind of date it is, once the sign-up calendar names kinds (a date that opens sign-ups carries none)
    var regWord = function (s) { return { early: 'Price goes up', aid: 'Aid due', last: 'Last day' }[s.k] || 'Sign-ups'; };
    // every sign-up date posted by something a child is down for
    var signups = function () {
      var seen = {}, out = [];
      var add = function (kind, id, i) { var key = kind + ':' + id; if (!seen[key]) seen[key] = { kind: kind, id: id, who: [] }; if (seen[key].who.indexOf(i) < 0) seen[key].who.push(i); };
      model.kids.forEach(function (k, i) {
        if (k.week) { DAYS.forEach(function (day) { k.week.b.days[day[0]].forEach(function (e) { add('p', entryKey(e).split('.')[0], i); }); }); WKDAYS.forEach(function (day) { ((k.week.b.wk && k.week.b.wk[day[0]]) || []).forEach(function (e) { add('p', entryKey(e), i); }); }); }
        Object.keys(k.off).forEach(function (d) { if (!isOwn(k.off[d])) add('p', k.off[d], i); });
        Object.keys(k.sum).forEach(function (d) { k.sum[d].forEach(function (id) { add('c', id, i); }); });
      });
      Object.keys(seen).forEach(function (key) {
        var s = seen[key], from = s.kind === 'p' ? yd.programs[s.id] : S && S.camps[s.id];
        if (from) (from.dates || []).forEach(function (dt) { if (dt.date >= today0) out.push({ date: dt.date, label: String(dt.label).replace(/\.$/, ''), name: from.n, href: from.href, who: s.who, kind: s.kind, id: s.id, k: dt.k || '' }); });
      });
      return out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.name.localeCompare(b.name); });
    };
    var sumTicked = function (k, d, id) { return !!k.sumOk[d] && k.sumOk[d].indexOf(id) > -1; };   // a camp week ticked "signed up"
    // everything with a date, in order
    var agenda = function () {
      var out = [];
      offDays.forEach(function (d) { out.push({ t: 'off', d: d.d, day: d }); });
      sumWeeks.forEach(function (wk) { if (model.kids.some(function (k) { return k.sum[wk.d]; })) out.push({ t: 'week', d: wk.d, wk: wk, i: weekIndex(wk.d) }); });
      signups().forEach(function (s) { out.push({ t: 'reg', d: s.date, s: s }); });
      model.own.forEach(function (o) { if (o.r !== 'w') out.push({ t: 'own', d: o.d, o: o }); });
      model.evs.forEach(function (e) { out.push({ t: 'ev', d: e.d, e: e }); });
      if (yd.lastDay && yd.lastDay >= today0) out.push({ t: 'mark', d: yd.lastDay, title: 'Last day of school' });
      var order = { mark: 0, off: 1, own: 2, ev: 3, reg: 4, week: 5 };
      return out.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : order[a.t] - order[b.t]; });
    };

    // ----- the calendar file -----
    var optBox = { off: $y('year-o-off'), sum: $y('year-o-sum'), guide: $y('year-o-guide'), signup: $y('year-o-signup'), week: $y('year-o-week'), own: $y('year-o-own'), ev: $y('year-o-ev') };
    Object.keys(optBox).forEach(function (k) { if (!optBox[k]) delete optBox[k]; });
    var readOpts = function () { var o = {}; Object.keys(optBox).forEach(function (k) { o[k] = !!optBox[k].checked; }); return o; };
    var WD = { mon: ['MO', 1], tue: ['TU', 2], wed: ['WE', 3], thu: ['TH', 4], fri: ['FR', 5], sat: ['SA', 6], sun: ['SU', 0] };
    var events = function (o) {
      var out = [], many = model.kids.length > 1;
      model.kids.forEach(function (k) {
        var lead = k.label ? k.label + ': ' : '';
        if (o.off) Object.keys(k.off).sort().forEach(function (d) {
          var v = k.off[d], p = yd.programs[v];
          out.push({ uid: 'year-off-' + k.key + '-' + d, start: d, days: 1, title: lead + offLabel(v, k, d) + ' (no school)', text: ['No school: ' + offBy[d].name + '.', p && !postedOff(v, d) ? 'The program hasn’t posted this date. Ask if it’s open.' : ''].filter(Boolean).join('\n'), url: p ? p.url : yd.site + '/days-off/' });
        });
        if (o.sum) Object.keys(k.sum).sort().forEach(function (d) {
          var i = weekIndex(d);
          k.sum[d].forEach(function (id) {
            var c = S.camps[id];
            if (!c.x && !o.guide) return;   // last summer's weeks are a guide, not a date: left out unless asked for
            out.push({ uid: 'year-sum-' + k.key + '-' + d + '-' + id, start: d, days: 5, title: lead + sumName(id, k, d) + (c.x ? '' : ' (' + c.y + ' dates, as a guide)'), text: c.own ? '' : [c.h, c.w.indexOf(i) < 0 ? 'The camp hasn’t listed this week. Check with the camp.' : c.x ? '' : 'This is the week it ran in ' + c.y + '. Check the ' + S.year + ' dates with the camp.'].filter(Boolean).join('\n'), url: new URL(c.href, location.href).href });
          });
        });
        if (o.week && k.week && yd.lastDay && yd.lastDay >= today0) weekLines(k).forEach(function (line) {
          var wd = WD[line.id], start = today0;
          while (utc(start).getUTCDay() !== wd[1]) start = isoOf(utc(start, 1));
          if (start > yd.lastDay) return;
          out.push({ uid: 'year-week-' + k.key + '-' + line.id, start: start, days: 1, title: lead + line.names.join(' + '), text: 'After school, every ' + line.day + ' that school is open.',
            rule: 'FREQ=WEEKLY;BYDAY=' + wd[0] + ';UNTIL=' + yd.lastDay.replace(/-/g, '') + 'T235959Z', skip: offDays.filter(function (d) { return utc(d.d).getUTCDay() === wd[1] && d.d >= start; }).map(function (d) { return d.d; }) });
        });
      });
      if (o.own) model.own.forEach(function (x) {
        var lead = ownWho(x) ? ownWho(x) + ': ' : '';
        if (x.r !== 'w') { out.push({ uid: 'year-own-' + x.id, start: x.d, days: 1, title: lead + x.t, text: '' }); return; }
        var wd = WD[ownDayId(x)], start = x.d > today0 ? x.d : today0;
        while (utc(start).getUTCDay() !== wd[1]) start = isoOf(utc(start, 1));
        if (yd.lastDay && start > yd.lastDay) return;
        out.push({ uid: 'year-own-' + x.id, start: start, days: 1, title: lead + x.t, text: 'Every week while school is in.',
          rule: 'FREQ=WEEKLY;BYDAY=' + wd[0] + (yd.lastDay ? ';UNTIL=' + yd.lastDay.replace(/-/g, '') + 'T235959Z' : ''), skip: offDays.filter(function (d) { return utc(d.d).getUTCDay() === wd[1] && d.d >= start; }).map(function (d) { return d.d; }) });
      });
      // the event's own id, the same as the file on its page and "Subscribe on my phone" have, so a newer copy updates it
      if (o.ev) model.evs.forEach(function (e) { out.push({ uid: e.id, start: e.d, at: [e.us, e.ue], time: e.time, off: e.x, title: (e.x ? 'Cancelled: ' : '') + e.t, text: 'From ' + e.by + '. Check with the program before you go.', place: e.w, url: yd.site + '/' + e.u }); });
      if (o.signup) signups().forEach(function (s) {
        var who = many ? s.who.map(function (i) { return model.kids[i].label; }).filter(Boolean).join(', ') : '';
        out.push({ uid: 'year-reg-' + s.kind + '-' + s.id + '-' + s.label.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40), start: s.date, days: 1, title: regWord(s) + ': ' + s.name + ': ' + s.label, text: who ? 'For ' + who + '.' : '', url: new URL(s.href, location.href).href });
      });
      return out;
    };
    // What the last downloaded file held, kept on this device, so the page can say when the file has gone out of date.
    var lastFile = function () { try { var x = JSON.parse(store('pas-year-file') || 'null'); return x && x.sig && typeof x.sig === 'object' ? x : null; } catch (e) { return null; } };
    var sigOf = function (list) { var sig = {}; list.forEach(function (e) { sig[e.uid] = e.start + '|' + e.title + (e.time ? ', ' + e.time : ''); }); return sig; };
    var changes = function () {
      var last = lastFile(); if (!last) return null;
      var nowSig = sigOf(events(last.o || readOpts())), out = [];
      var when = function (iso) { return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? shortDay(iso) : ''; };
      Object.keys(nowSig).forEach(function (uid) {
        var a = last.sig[uid], b = nowSig[uid], bt = b.split('|');
        if (!a) out.push('New: ' + bt.slice(1).join('|') + ' (' + when(bt[0]) + ')');
        else if (a !== b) { var at2 = a.split('|'); out.push(at2[0] !== bt[0] ? 'Moved: ' + bt.slice(1).join('|') + ', from ' + when(at2[0]) + ' to ' + when(bt[0]) : 'Changed: ' + at2.slice(1).join('|') + ' is now ' + bt.slice(1).join('|') + ' (' + when(bt[0]) + ')'); }
      });
      Object.keys(last.sig).forEach(function (uid) { if (!nowSig[uid] && last.sig[uid].split('|')[0] >= today0) out.push('No longer planned: ' + last.sig[uid].split('|').slice(1).join('|') + ' (' + when(last.sig[uid].split('|')[0]) + ')'); });
      return { when: last.t, list: out };
    };
    var download = function () {
      var o = readOpts(), list = events(o);
      if (!list.length) { say('There’s nothing to put in the file yet. Tick something above, or add to a plan.'); return; }
      saveCalendar('school-year-' + String(yd.schoolYear).replace(/[^0-9]+/g, '-') + '.ics', list);
      store('pas-year-file', JSON.stringify({ t: today0, o: o, sig: sigOf(list) }));
      say('Saved a file with ' + list.length + (list.length === 1 ? ' entry' : ' entries') + '. Open it to add them to your calendar. If you’ve added an earlier copy, most calendar apps update those entries instead of doubling them.');
      drawChanged();
    };
    var drawChanged = function () {
      var box = $y('year-changed'), c = changes();
      box.textContent = ''; box.hidden = !c || !c.list.length;
      if (box.hidden) return;
      box.appendChild(el('b', null, (c.list.length === 1 ? '1 thing has' : c.list.length + ' things have') + ' changed since you downloaded the calendar file on ' + shortDay(c.when) + '.'));
      var ul = el('ul'); c.list.slice(0, 8).forEach(function (t) { ul.appendChild(el('li', null, t)); });
      if (c.list.length > 8) ul.appendChild(el('li', null, 'and ' + (c.list.length - 8) + ' more'));
      box.appendChild(ul);
      var again = el('button', 'btn', 'Download it again'); again.type = 'button'; again.addEventListener('click', download); box.appendChild(again);
    };

    // ----- the page -----
    var srcLine = function (label, state, href, empty, build2) {
      var li = el('li'); li.appendChild(el('b', null, label + ': '));
      var a = el('a', null, state === 'none' ? build2 : state === 'device' ? 'Open it to keep it in your profile' : 'Change it'); a.href = href;
      li.appendChild(document.createTextNode(state === 'profile' ? 'from your profile. ' : state === 'device' ? 'on this device only, so it won’t be here on your other devices. ' : empty + ' '));
      li.appendChild(a);
      return li;
    };
    var chip = function (k, text, cls, href) {
      var c = el('span', 'year-chip' + (cls ? ' ' + cls : ''));
      if (model.kids.length > 1) { var dot = el('i'); dot.style.background = INKS[model.kids.indexOf(k) % 6][1]; c.appendChild(dot); c.appendChild(el('b', null, k.label + ': ')); }
      if (href) { var a = el('a', null, text); a.href = href; c.appendChild(a); } else c.appendChild(document.createTextNode(text));
      return c;
    };
    var drawCard = function () { /* set below, once the canvas is ready */ };
    // ----- adding dates of your own: one at a time, or a list typed or pasted in -----
    var lastProfile = null, ownSel = [];   // ownSel: the first names a new date is for; none means everyone
    var refresh = function () { model = build(lastProfile); draw(); };
    var ownBox = $y('year-own'), ownStatus = $y('own-status');
    var ownSay = function (t) { if (ownStatus) ownStatus.textContent = t || ''; };
    var dayWord = function (o) { return DAYS.concat(WKDAYS).filter(function (x) { return x[0] === ownDayId(o); })[0][1]; };
    var ownNames = function () {   // every child with a name, from this device and from the profile
      var out = [];
      var add = function (n) { n = first(n); if (n && !out.some(function (x) { return sameName(x, n); })) out.push(n); };
      loadRosters().kids.forEach(function (k) { add(k.name); });
      if (model) model.kids.forEach(function (k) { add(k.name); });
      (loadRosters().own || []).forEach(function (o) { o.w.forEach(add); });
      return out.slice(0, MAX_KIDS);
    };
    var ownCheck = function (t, d, rep) {   // '' when it can go in, otherwise what is wrong with it
      t = String(t || '').replace(/\s+/g, ' ').replace(/^ | $/g, '');
      if (!t) return 'Say what it is, like “Picture day”.';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || isNaN(utc(d).getTime())) return 'Pick the day.';
      if (rep !== 'w' && d < today0) return 'That day has already passed.';
      if (rep === 'w' && yd.lastDay && (d > yd.lastDay || yd.lastDay < today0)) return 'School is out by then, so there are no weeks left for it to repeat in.';
      if ((loadRosters().own || []).length >= 200) return 'That’s as many as this page can keep. Remove some first.';
      return '';
    };
    var ownPut = function (t, d, rep) {
      var r = loadRosters(), id = '';
      do { id = Math.random().toString(36).replace(/[^a-z0-9]/g, '').slice(1, 9); } while (id.length < 4 || (r.own || []).some(function (o) { return o.id === id; }));
      r.own = cleanOwn((r.own || []).filter(function (o) { return o.r === 'w' || o.d >= today0; }).concat([{ id: id, t: t, d: d, r: rep === 'w' ? 'w' : '', w: ownSel.slice() }]));
    };
    // "10/14 Picture day", "Oct 14: picture day", "2026-10-14 picture day", "Wednesdays pretzel day", "every Wed pretzel day"
    var ownLine = function (line) {
      var m, y0 = +today0.slice(0, 4), iso = '', rep = '', rest = '';
      var mk = function (y, mo, da) { var d = new Date(Date.UTC(y, mo - 1, da, 12)); return d.getUTCMonth() === mo - 1 && d.getUTCDate() === da ? isoOf(d) : ''; };
      var soon = function (mo, da) { var a = mk(y0, mo, da); return a && a >= today0 ? a : mk(y0 + 1, mo, da); };   // no year given: the next time that date comes round
      line = String(line).replace(/^[\s\-*•·]+/, '').replace(/\s+/g, ' ');
      if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})\b[\s:,\-–—]*(.*)$/.exec(line))) { iso = mk(+m[1], +m[2], +m[3]); rest = m[4]; }
      else if ((m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?(?![\d\/])[\s:,\-–—]*(.*)$/.exec(line))) { iso = m[3] ? mk(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[1], +m[2]) : soon(+m[1], +m[2]); rest = m[4]; }
      else if ((m = /^(?:(?:mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)[a-z]*\.?,? )?(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.? (\d{1,2})(?:st|nd|rd|th)?(?:,? (\d{4}))?(?!\d)[\s:,\-–—]*(.*)$/i.exec(line))) {
        var mo = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(m[1].toLowerCase().slice(0, 3)) + 1;
        iso = m[3] ? mk(+m[3], mo, +m[2]) : soon(mo, +m[2]); rest = m[4];
      } else if ((m = /^(?:every |each )?(mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?[\s:,\-–—]+(.*)$/i.exec(line))) {
        var want = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(m[1].toLowerCase()), d = today0;
        while (utc(d).getUTCDay() !== want) d = isoOf(utc(d, 1));
        iso = d; rep = 'w'; rest = m[2];
      }
      rest = String(rest || '').replace(/\s+/g, ' ').replace(/^ | $/g, '').slice(0, 60);
      return iso && rest ? { t: rest, d: iso, r: rep } : null;
    };
    var drawOwn = function () {
      if (!ownBox) return;
      var whoBox = $y('own-who'), listEl = $y('own-list'), names = ownNames();
      ownSel = ownSel.filter(function (n) { return names.some(function (x) { return sameName(x, n); }); });
      whoBox.textContent = '';
      var pick = function (label, on, tap) { var b = el('button', 'kid', label); b.type = 'button'; b.setAttribute('aria-pressed', String(on)); b.addEventListener('click', tap); whoBox.appendChild(b); };
      pick('Everyone', !ownSel.length, function () { ownSel = []; drawOwn(); });
      names.forEach(function (n) {
        var on = ownSel.some(function (x) { return sameName(x, n); });
        pick(n, on, function () { ownSel = on ? ownSel.filter(function (x) { return !sameName(x, n); }) : ownSel.concat([n]); if (ownSel.length === names.length && names.length > 1) ownSel = []; drawOwn(); });
      });
      if (names.length < MAX_KIDS) {
        var more = el('button', 'clear', names.length ? 'Add another child' : 'Add a child’s name'); more.type = 'button';
        more.addEventListener('click', function () {
          var row = el('span', 'own-name'), inp = el('input'), ok = el('button', 'btn', 'Add');
          inp.type = 'text'; inp.maxLength = 20; inp.id = 'own-kid'; inp.setAttribute('aria-label', 'Child’s first name'); inp.placeholder = 'First name'; inp.autocomplete = 'off'; ok.type = 'button';
          var go = function () {
            var n = first(cleanName(inp.value));
            if (!n) { inp.focus(); return; }
            var r = loadRosters();
            if (!r.kids.some(function (k) { return sameName(first(k.name), n); })) {
              var spare = r.kids.filter(function (k) { return !k.name && !countPicks(k.now) && !countPicks(k.next) && !has(k.off || {}) && !(k.sum && has(k.sum.w || {})); })[0];
              if (spare) spare.name = n; else if (r.kids.length < MAX_KIDS) r.kids.push(newKid(n));
              saveRosters();
            }
            ownSel = [n]; ownSay(''); refresh();
          };
          ok.addEventListener('click', go);
          inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go(); } });
          row.appendChild(inp); row.appendChild(ok); whoBox.replaceChild(row, more); inp.focus();
        });
        whoBox.appendChild(more);
      }
      // what's already in
      listEl.textContent = '';
      var live = ownLive().slice().sort(function (a, b) { return a.r !== b.r ? (a.r === 'w' ? -1 : 1) : a.r === 'w' ? ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].indexOf(ownDayId(a)) - ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].indexOf(ownDayId(b)) : a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
      listEl.hidden = !live.length;
      live.forEach(function (o) {
        var li = el('li');
        li.appendChild(el('b', null, o.t));
        li.appendChild(el('span', 'hint', (o.r === 'w' ? 'Every ' + dayWord(o) : longDay(o.d)) + ' · ' + (ownWho(o) || 'Everyone')));
        var rm = el('button', 'clear', 'Remove'); rm.type = 'button'; rm.setAttribute('aria-label', 'Remove ' + o.t);
        rm.addEventListener('click', function () { var r = loadRosters(); r.own = (r.own || []).filter(function (x) { return x.id !== o.id; }); saveRosters(); ownSay('Removed: ' + o.t + '.'); refresh(); });
        li.appendChild(rm); listEl.appendChild(li);
      });
    };
    if (ownBox) {
      var ownWhat = $y('own-what'), ownWhen = $y('own-when'), ownRep = $y('own-rep'), ownDow = $y('own-dow'), ownLines = $y('own-lines');
      ownWhen.min = today0;
      // "One day" asks for a date; "Every week" asks only which day of the week
      var ownMode = function () { var w = ownRep.value === 'w' && !!ownDow; $y('own-when-field').hidden = w; if (ownDow) $y('own-dow-field').hidden = !w; };
      var nextOn = function (id) { var want = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(id), d = today0; if (want < 0) return ''; while (utc(d).getUTCDay() !== want) d = isoOf(utc(d, 1)); return d; };
      if (ownDow) { ownRep.addEventListener('change', ownMode); ownMode(); }
      $y('own-form').addEventListener('submit', function (e) {
        e.preventDefault();
        var weekly = ownRep.value === 'w' && !!ownDow;
        var t = ownWhat.value, rep = ownRep.value, d = weekly ? nextOn(ownDow.value) : ownWhen.value, bad = ownCheck(t, d, rep);
        if (bad) { ownSay(bad); (/day\.$|passed|School/.test(bad) ? (weekly ? ownDow : ownWhen) : ownWhat).focus(); return; }
        ownPut(t, d, rep); saveRosters();
        var made = loadRosters().own.slice(-1)[0];
        ownSay('Added: ' + made.t + ', ' + (rep === 'w' ? 'every ' + dayWord(made) : longDay(d)) + (ownSel.length ? ', for ' + ownSel.join(' and ') : '') + '. Add the next one, or scroll down to see it in the calendar.');
        ownWhat.value = ''; refresh(); ownWhat.focus();
      });
      $y('own-lines-add').addEventListener('click', function () {
        var left = [], n = 0;
        ownLines.value.split(/\r?\n/).forEach(function (raw) {
          if (!/\S/.test(raw)) return;
          var x = ownLine(raw);
          if (!x || ownCheck(x.t, x.d, x.r)) { left.push(raw); return; }
          ownPut(x.t, x.d, x.r); n++;
        });
        if (n) saveRosters();
        ownLines.value = left.join('\n');
        ownSay((n ? 'Added ' + n + (n === 1 ? ' date' : ' dates') + (ownSel.length ? ' for ' + ownSel.join(' and ') : '') + '. ' : '') + (left.length ? (left.length === 1 ? 'One line' : left.length + ' lines') + ' couldn’t be read and ' + (left.length === 1 ? 'is' : 'are') + ' still in the box. Start each with a date like 10/14 or Oct 14, or a weekday like Wednesdays.' : n ? '' : 'Type or paste a line for each date first.'));
        if (n) refresh();
      });
    }
    // one line of the plan: when, and what. The list is made of these, and so is a day picked on the calendar.
    var itemRow = function (it) {
      var m = model;
      var li = el('li', 'y-' + it.t), when = el('div', 'year-when'), what = el('div', 'year-what');
      if (it.t === 'off') {
        when.appendChild(el('b', null, longDay(it.d))); when.appendChild(el('span', 'hint', 'No school: ' + it.day.name));
        var open = 0;
        m.kids.forEach(function (k) {
          var v = k.off[it.d]; if (!v) { open++; return; }
          var ok = !!k.ok[it.d], c = chip(k, (ok ? '✓ ' : '') + offLabel(v, k, it.d) + (postedOff(v, it.d) ? '' : ' (date not posted, ask)'), ok ? 'ok' : !postedOff(v, it.d) ? 'ask' : !isOwn(v) ? 'need' : '', !isOwn(v) ? yd.programs[v].href : '');
          if (!isOwn(v)) c.appendChild(el('small', 'year-need', ok ? ' signed up' : ' still to sign up'));
          what.appendChild(c);
        });
        if (open) { var plan = el('a', 'year-todo', open === m.kids.length ? 'Nothing planned. Plan this day' : 'Plan it for the ' + (open === 1 ? 'other child' : 'others')); plan.href = yd.offPage + '#d-' + it.d; what.appendChild(plan); }
      } else if (it.t === 'week') {
        when.appendChild(el('b', null, it.wk.label)); when.appendChild(el('span', 'hint', 'Summer'));
        m.kids.forEach(function (k) { (k.sum[it.d] || []).forEach(function (id) {
          var c = S.camps[id], note = c.own ? '' : c.w.indexOf(it.i) < 0 ? ' (not a week it listed, ask)' : c.x ? '' : ' (' + c.y + ' dates, as a guide)';
          var ok = sumTicked(k, it.d, id), ch = chip(k, (ok ? '✓ ' : '') + sumName(id, k, it.d) + note, ok ? 'ok' : note ? 'ask' : c.own ? '' : 'need', c.href);
          if (!c.own) ch.appendChild(el('small', 'year-need', ok ? ' signed up' : ' still to sign up'));
          what.appendChild(ch);
        }); });
      } else if (it.t === 'reg') {
        when.appendChild(el('b', null, longDay(it.d))); when.appendChild(el('span', 'hint', regWord(it.s)));
        var a = el('a', null, it.s.name); a.href = it.s.href; what.appendChild(a); what.appendChild(document.createTextNode(': ' + it.s.label + '.'));
        if (m.kids.length > 1) what.appendChild(el('span', 'hint', ' For ' + it.s.who.map(function (i) { return m.kids[i].label; }).join(', ') + '.'));
      } else if (it.t === 'own') {
        when.appendChild(el('b', null, longDay(it.d))); when.appendChild(el('span', 'hint', 'Yours'));
        var mineKids = m.kids.filter(function (k) { return it.o.w.length && ownFor(it.o, k); });
        if (mineKids.length && m.kids.length > 1) mineKids.forEach(function (k) { what.appendChild(chip(k, it.o.t, 'own', '')); });
        else what.appendChild(el('span', 'year-chip own', (ownWho(it.o) && m.kids.length > 1 ? ownWho(it.o) + ': ' : '') + it.o.t));
      } else if (it.t === 'ev') {
        var e = it.e;
        when.appendChild(el('b', null, longDay(it.d))); when.appendChild(el('span', 'hint', 'Event, ' + e.time));
        var ea = el('a', e.x ? 'ev-struck' : null, e.t); ea.href = (yearEl.getAttribute('data-root') || '') + e.u; what.appendChild(ea);
        if (e.x) what.appendChild(el('span', 'pill ev-gone', 'Cancelled')); else if (e.ch) what.appendChild(el('span', 'pill ev-new', 'Changed'));
        what.appendChild(el('span', 'hint', 'From ' + e.by + (e.w ? '. ' + e.w : '') + (e.m && !e.x ? '. Its details may have changed: check with the program.' : '')));
        if (MK) {
          var off = el('button', 'clear', 'Take it off'); off.type = 'button'; off.setAttribute('aria-label', 'Take ' + e.t + ' off the calendar');
          off.addEventListener('click', function () {
            off.disabled = true;
            MK.event(e.id, false, true).then(function (d) { if (!d.ok) { off.disabled = false; off.textContent = d.message; return; } lastProfile.events = d.events || []; refresh(); });
          });
          what.appendChild(off);
        }
      } else { when.appendChild(el('b', null, longDay(it.d))); what.appendChild(document.createTextNode(it.title)); }
      li.appendChild(when); li.appendChild(what);
      return li;
    };
    // ----- "Events you follow" on the Add dates tab (step B3): each follow, and whether its events go on by themselves.
    // This page tells only the site; the email list hears nothing new, because what is followed doesn't change here. -----
    var drawEvf = function () {
      var box = $y('year-evf');
      if (!box) return;
      var ul = box.querySelector('ul'), none = $y('year-evf-none');
      ul.textContent = ''; none.hidden = model.evf.length > 0;
      model.evf.forEach(function (f) {
        var li = el('li'), l = el('label', 'g-check'), c = el('input'), said = el('span', 'hint');
        c.type = 'checkbox'; c.checked = !!f.auto; l.appendChild(c); l.appendChild(el('span', null, f.n)); li.appendChild(l); li.appendChild(said); ul.appendChild(li);
        c.addEventListener('change', function () {
          c.disabled = true; said.textContent = '';
          MK.api('follow', { key: f.k, on: true, auto: c.checked, mine: true }).then(function (d) {
            c.disabled = false;
            if (!d.ok) { c.checked = !c.checked; said.textContent = d.message; return; }
            f.auto = c.checked; if (d.events) lastProfile.events = d.events; refresh();
          });
        });
      });
    };
    // ----- the plan as a calendar: one month at a time. Tap a day and what's on it is listed underneath. -----
    // The page is tabs, like the planners: Calendar and List show the plan; Add dates and Share/Save are panes of their own.
    var calBox = $y('year-cal'), viewBtns = all(yearEl, '#year-views .vs'), panes = all(yearEl, '[data-year-pane]');
    var VIEWS = ['cal', 'list', 'own', 'share'], asked = (query().tab || location.hash.replace('#', '')), stored = store('pas-year-view');
    var view = VIEWS.indexOf(asked) > -1 ? asked : stored === 'list' ? 'list' : 'cal', calMonth = '', calDay = '', calBy = {}, calMonths = [];
    var showView = function () {
      if (!calBox && view === 'cal') view = 'list';
      viewBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-view') === view)); });
      var pane = view === 'own' || view === 'share' ? view : 'view', allOn = false;
      try { allOn = window.sessionStorage.getItem('pas-tabs') === 'all'; } catch (e) { /* no storage */ }   // the account pages' "show every tab" switch, for the tests
      panes.forEach(function (p) { p.hidden = !allOn && p.getAttribute('data-year-pane') !== pane; });
      if (calBox) calBox.hidden = view !== 'cal';
      $y('year-agenda').hidden = view !== 'list';
    };
    viewBtns.forEach(function (b) {
      b.addEventListener('click', function () { view = b.getAttribute('data-view'); if (view === 'cal' || view === 'list') store('pas-year-view', view); showView(); });
    });
    var kidInk = function (k) { return INKS[Math.max(0, model.kids.indexOf(k)) % 6]; };
    // what a day's square shows: short labels, one for each thing on it
    var dayMarks = function (iso) {
      var out = [], many = model.kids.length > 1;
      var kidMark = function (k, text, cls) { out.push({ cls: 'm-kid' + (cls ? ' ' + cls : ''), text: (many ? k.label + ': ' : '') + text, ink: kidInk(k) }); };
      (calBy[iso] || []).forEach(function (it) {
        if (it.t === 'off') {
          out.push({ cls: 'm-off', text: 'No school' });
          model.kids.forEach(function (k) { var v = k.off[iso]; if (v) kidMark(k, (k.ok[iso] ? '✓ ' : '') + shortOff(v, k, iso), (postedOff(v, iso) ? '' : 'm-ask') + (isOwn(v) ? '' : k.ok[iso] ? ' m-ok' : ' m-need')); else kidMark(k, 'Not planned', 'm-todo'); });
        } else if (it.t === 'week') {
          model.kids.forEach(function (k) { (k.sum[it.d] || []).forEach(function (id) { var ok = sumTicked(k, it.d, id); kidMark(k, (ok ? '✓ ' : '') + sumName(id, k, it.d), S.camps[id].own ? '' : ok ? 'm-ok' : 'm-need'); }); });
        } else if (it.t === 'reg') out.push({ cls: 'm-reg', text: regWord(it.s) + ': ' + it.s.name });
        else if (it.t === 'own') out.push({ cls: 'm-own', text: (ownWho(it.o) && many ? ownWho(it.o) + ': ' : '') + it.o.t });
        else if (it.t === 'ev') out.push({ cls: 'm-ev' + (it.e.x ? ' m-gone' : ''), text: (it.e.x ? 'Cancelled: ' : '') + it.e.t });
        else out.push({ cls: 'm-mark', text: it.title });
      });
      return out;
    };
    var fullDay = calFullDay;
    var drawCalDay = function () {
      var box = $y('year-cal-day');
      if (!box) return;
      box.textContent = '';
      calPick(calBox, calDay);
      var list = calBy[calDay] || [];
      if (!calDay || !list.length) { box.appendChild(el('p', 'hint', Object.keys(calBy).some(function (d) { return d.slice(0, 7) === calMonth; }) ? 'Tap a day to see what’s on it.' : 'Nothing is on the calendar this month.')); return; }
      box.appendChild(el('h4', null, fullDay(calDay)));
      var ul = el('ul', 'year-list');
      list.forEach(function (it) { ul.appendChild(itemRow(it)); });
      box.appendChild(ul);
    };
    var drawCalMonth = function () {
      calMonthView(calBox, {
        month: calMonth, months: calMonths, today: today0, caption: 'your plan', marks: dayMarks, off: function (iso) { return !!offBy[iso]; },
        onMonth: function (mk) { calMonth = mk; calDay = firstDayIn(mk); drawCalMonth(); },
        onDay: function (iso) { calDay = iso; drawCalDay(); }
      });
      // what the colours mean
      var key = el('p', 'cal-key');
      var sw = function (cls, text, ink) { var x = el('span', 'cal-sw'), dot = el('i', cls); if (ink) dot.style.setProperty('--mk', ink[1]); x.appendChild(dot); x.appendChild(document.createTextNode(text)); key.appendChild(x); };
      sw('k-off', 'No school');
      if (model.kids.length > 1) model.kids.forEach(function (k) { sw('k-kid', k.label, kidInk(k)); }); else if (model.kids.length) sw('k-kid', 'Where they’ll be', kidInk(model.kids[0]));
      sw('k-reg', 'Sign-ups'); sw('k-own', 'Yours'); if (model.evs.length) sw('k-ev', 'Events');
      calBox.appendChild(key);
      var detail = el('div', 'cal-detail'); detail.id = 'year-cal-day'; detail.setAttribute('aria-live', 'polite'); calBox.appendChild(detail);
      drawCalDay();
    };
    var firstDayIn = function (mk) { return Object.keys(calBy).filter(function (d) { return d.slice(0, 7) === mk && d >= today0; }).sort()[0] || ''; };
    var drawCal = function (items) {
      showView();
      if (!calBox) return;
      calBy = {};
      var put = function (d, x) { (calBy[d] = calBy[d] || []).push(x); };
      items.forEach(function (it) { if (it.t === 'week') { for (var n = 0; n < 5; n++) put(isoOf(utc(it.d, n)), it); } else put(it.d, it); });
      if (yd.lastDay) model.own.forEach(function (o) {   // a date of your own that comes every week: on each school day it falls on
        if (o.r !== 'w') return;
        for (var d = ownFrom(o), n = 0; d <= yd.lastDay && n < 400; d = isoOf(utc(d, 1)), n++) if (weeklyOn(o, d)) put(d, { t: 'own', d: d, o: o });
      });
      var keys = Object.keys(calBy).sort(), last = keys.length ? keys[keys.length - 1].slice(0, 7) : today0.slice(0, 7);
      calMonths = [];
      for (var cy = +today0.slice(0, 4), cm = +today0.slice(5, 7), g = 0; g < 36; g++) {
        var mk = cy + '-' + ('0' + cm).slice(-2);
        if (mk > last) break;
        calMonths.push(mk);
        if (++cm > 12) { cm = 1; cy++; }
      }
      if (!calMonths.length) calMonths = [today0.slice(0, 7)];
      if (calMonths.indexOf(calMonth) < 0) { var soon = keys.filter(function (d) { return d >= today0; })[0]; calMonth = soon ? soon.slice(0, 7) : calMonths[0]; calDay = ''; }
      if (!calDay || calDay.slice(0, 7) !== calMonth || !calBy[calDay]) calDay = firstDayIn(calMonth);
      drawCalMonth();
    };
    // The camp days and weeks still to sign up for are the To do page's; a tick made there shows here as a check mark.
    var draw = function () {
      var m = model, srcEl = $y('year-src');
      srcEl.textContent = '';
      srcEl.appendChild(srcLine('After-school week', m.src.week, yd.board, 'nothing yet.', 'Build a week'));
      srcEl.appendChild(srcLine('Days off', m.src.off, yd.offPage + '#plan', 'nothing planned yet.', 'Plan the days off'));
      if (S) srcEl.appendChild(srcLine('Summer', m.src.sum, yd.sumPage + '#plan', 'nothing planned yet.', 'Plan the summer'));
      drawOwn(); drawEvf();
      var none = !m.kids.length && !m.own.length && !m.evs.length, empty = $y('year-empty');
      empty.hidden = !none; $y('year-full').hidden = none; if ($y('year-full-share')) $y('year-full-share').hidden = none; empty.textContent = '';
      if (none) {   // nothing to draw: the page opens on Add dates, with the empty note on the Calendar tab for anyone who looks
        empty.appendChild(el('p', null, 'Nothing is planned yet, so there’s no calendar to show. Start with any of the three planners, or add a date of your own here, and it fills in by itself.'));
        $y('year-changed').hidden = true;
        if (view === 'cal' || view === 'list') view = 'own';
        showView(); return;
      }
      // every school week
      var wkBox = $y('year-week'); wkBox.textContent = '';
      var withWeek = m.kids.filter(hasWeekCard), family = m.kids.length ? [] : ownWeekly(null);
      if (withWeek.length || family.length) {
        wkBox.appendChild(el('h3', null, 'Every school week'));
        var grid = el('div', 'year-weeks');
        withWeek.forEach(function (k) {
          var card = el('div', 'year-wk');
          card.appendChild(el('h4', null, (k.label ? possessive(k.label) + ' week' : 'The week') + (k.week && k.week.which === 'next' ? ' (upcoming roster)' : '')));
          var dl = el('dl');
          allWeekLines(k).forEach(function (line) { dl.appendChild(el('dt', null, line.day)); dl.appendChild(el('dd', null, line.names.join(', '))); });
          card.appendChild(dl); grid.appendChild(card);
        });
        if (family.length) {   // nobody is named yet: the repeating dates stand by themselves
          var fam = el('div', 'year-wk'), fdl = el('dl');
          fam.appendChild(el('h4', null, 'Every week'));
          family.forEach(function (o) { fdl.appendChild(el('dt', null, DAYS.concat(WKDAYS).filter(function (x) { return x[0] === ownDayId(o); })[0][1])); fdl.appendChild(el('dd', null, o.t)); });
          fam.appendChild(fdl); grid.appendChild(fam);
        }
        wkBox.appendChild(grid);
      }
      // the dates, month by month: once as a list, once as a calendar
      var agBox = $y('year-agenda'); agBox.textContent = '';
      var items = agenda(), month = '', ul = null;
      items.forEach(function (it) {
        var mk = it.d.slice(0, 7);
        if (mk !== month) { month = mk; agBox.appendChild(el('h3', null, MONTHS[+mk.slice(5) - 1] + ' ' + mk.slice(0, 4))); ul = el('ul', 'year-list'); agBox.appendChild(ul); }
        ul.appendChild(itemRow(it));
      });
      drawCal(items);
      drawChanged();
      drawCard();
      if (window.pasJump) window.pasJump();
    };
    Object.keys(optBox).forEach(function (k) { optBox[k].addEventListener('change', function () { say(''); }); });
    $y('year-dl').addEventListener('click', download);
    $y('year-print').addEventListener('click', function () { window.print(); });

    // ----- the pictures: the school week on one card, then a calendar for each month that has something on it -----
    var cardBox = $y('year-card'), canvas = $y('year-canvas'), pagesEl = $y('year-pages'), titleBox = $y('year-title');
    var photoBox = $y('year-photo'), photoClear = $y('year-photo-clear'), cardStatus = $y('year-card-status');
    var fitText = function (ctx, text, max) { if (ctx.measureText(text).width <= max) return text; while (text.length > 1 && ctx.measureText(text + '…').width > max) text = text.slice(0, -1); return text.replace(/\s+$/, '') + '…'; };
    var rbox = function (ctx, x, y, w, h, rad) { rad = Math.min(rad, h / 2, w / 2); ctx.beginPath(); ctx.moveTo(x + rad, y); ctx.arcTo(x + w, y, x + w, y + h, rad); ctx.arcTo(x + w, y + h, x, y + h, rad); ctx.arcTo(x, y + h, x, y, rad); ctx.arcTo(x, y, x + w, y, rad); ctx.closePath(); };
    var defaultTitle = function () {
      var named = model.kids.filter(function (k) { return k.name; }).map(function (k) { return k.name; });
      if (named.length && named.length === model.kids.length && named.length <= 3) return (named.length === 1 ? possessive(named[0]) : named.length === 2 ? named[0] + ' and ' + possessive(named[1]) : named[0] + ', ' + named[1] + ' and ' + possessive(named[2])) + ' year';
      return 'Our year';
    };
    var rosters0 = loadRosters();
    var cardTitle = function () { return cleanName(rosters0.yearTitle) || defaultTitle(); };
    // The pictures can leave out the dates you added yourself (a tick box beside them, kept on this device).
    var picOwnBox = $y('year-pic-own'), picOwnRow = $y('year-pic-own-row');
    var picOwn = function () { return !picOwnBox || picOwnBox.checked; };
    if (picOwnBox) picOwnBox.checked = store('pas-year-pic-own') !== '0';
    // a weekly date of your own, on the school days it falls on: from now (or its first day) to the last day of school
    var ownFrom = function (o) { return o.d > today0 ? o.d : today0; };
    var weeklyOn = function (o, iso) { return ownDayId(o) === ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][utc(iso).getUTCDay()] && iso >= ownFrom(o) && (!yd.lastDay || iso <= yd.lastDay) && !offBy[iso]; };
    var monthsWith = function () {
      var seen = {}, out = [];
      var add = function (k) { if (!seen[k]) { seen[k] = 1; out.push({ k: k, y: +k.slice(0, 4), m: +k.slice(5) - 1 }); } };
      agenda().forEach(function (it) { if (it.t === 'ev' || (it.t === 'own' && !picOwn())) return; add(it.d.slice(0, 7)); if (it.t === 'week') add(isoOf(utc(it.d, 4)).slice(0, 7)); });
      if (picOwn() && yd.lastDay) model.own.forEach(function (o) {   // every month a weekly one still has a school day in
        if (o.r !== 'w' || ['sat', 'sun'].indexOf(ownDayId(o)) > -1) return;
        for (var d = ownFrom(o), n = 0; d <= yd.lastDay && n < 400; d = isoOf(utc(d, 1)), n++) if (weeklyOn(o, d)) add(d.slice(0, 7));
      });
      return out.sort(function (a, b) { return a.k < b.k ? -1 : 1; });
    };
    var paint = function (which) {
      var ctx = canvas.getContext('2d'), W = 1080, H = 1350, FOOT = 150, kids = model.kids, many = kids.length > 1;
      ctx.clearRect(0, 0, W, H);
      var sky = ctx.createLinearGradient(0, 0, 0, H - FOOT); sky.addColorStop(0, '#96C9FF'); sky.addColorStop(1, '#C3E1FF');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#0A3566'; ctx.fillRect(0, H - FOOT, W, FOOT);
      drawMark(ctx, 56, 44, 44, drawCard);
      ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
      // top right: the photo, or the sun
      var cx = 928, cy = 158, rad = 100;
      if (photo) {
        ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, rad, 0, 7); ctx.closePath(); ctx.clip();
        var pw = photo.naturalWidth || photo.width, ph = photo.naturalHeight || photo.height, side = Math.min(pw, ph);
        ctx.drawImage(photo, (pw - side) / 2, (ph - side) / 2, side, side, cx - rad, cy - rad, rad * 2, rad * 2);
        ctx.restore();
        ctx.lineWidth = 8; ctx.strokeStyle = YELLOW; ctx.beginPath(); ctx.arc(cx, cy, rad, 0, 7); ctx.stroke();
      } else {
        ctx.fillStyle = YELLOW; ctx.beginPath(); ctx.arc(cx, cy, 50, 0, 7); ctx.fill();
        ctx.strokeStyle = YELLOW; ctx.lineWidth = 9; ctx.lineCap = 'round';
        for (var a = 0; a < 12; a++) { var t = a * Math.PI / 6; ctx.beginPath(); ctx.moveTo(cx + Math.cos(t) * 68, cy + Math.sin(t) * 68); ctx.lineTo(cx + Math.cos(t) * 90, cy + Math.sin(t) * 90); ctx.stroke(); }
        ctx.lineCap = 'butt';
      }
      var textMax = 720, title = cardTitle(), size = 88;
      do { ctx.font = '850 ' + size + 'px ' + DISPLAY; size -= 4; } while (ctx.measureText(title).width > textMax && size > 44);
      ctx.fillStyle = NAVY; ctx.fillText(fitText(ctx, title, textMax), 56, 190);
      var sub = which === 'week' ? 'Every school week, ' + yd.schoolYear : MONTHS[which.m] + ' ' + which.y;
      ctx.font = '700 34px ' + BODY; ctx.fillStyle = '#1F3A60'; ctx.fillText(sub, 56, 244);
      if (many && which !== 'week') {
        var lx = 56 + ctx.measureText(sub).width + 34;
        ctx.font = '700 26px ' + BODY;
        kids.forEach(function (k, n) {
          var lab = fitText(ctx, k.label, 170), w = ctx.measureText(lab).width;
          if (lx + 30 + w > 56 + textMax) return;
          ctx.fillStyle = INKS[n % 6][1]; ctx.beginPath(); ctx.arc(lx + 10, 235, 10, 0, 7); ctx.fill();
          ctx.fillStyle = NAVY; ctx.fillText(lab, lx + 28, 244);
          lx += 28 + w + 26;
        });
      }
      var top = 290, bottom = H - FOOT - 28, X = 48, WIDE = 984, g = 8;
      if (which === 'week') {
        // a block for each child: their name, then a line for each day that has something
        var noOwn = !picOwn(), withWeek = kids.filter(noOwn ? function (k) { return !!k.week; } : hasWeekCard), gapB = 14, share = (bottom - top - gapB * (withWeek.length - 1)) / withWeek.length, yAt = top;
        var HEADH = withWeek.length > 3 ? 40 : 54;
        var want = withWeek.map(function (k) { return HEADH + allWeekLines(k, false, noOwn).length * 64 + 18; });
        var roomy = want.reduce(function (a, b) { return a + b; }, 0) + gapB * (withWeek.length - 1) <= bottom - top;   // everything fits at full size
        withWeek.forEach(function (k, bn) {
          var blockH = roomy ? want[bn] : share, y = yAt, lines = allWeekLines(k, false, noOwn), ink = INKS[kids.indexOf(k) % 6];
          yAt += blockH + gapB;
          ctx.fillStyle = '#FFFFFF'; rbox(ctx, X, y, WIDE, blockH, 18); ctx.fill();
          ctx.fillStyle = ink[1]; rbox(ctx, X, y, 14, blockH, 7); ctx.fill();
          ctx.fillStyle = NAVY; ctx.font = '800 ' + (HEADH > 50 ? 32 : 26) + 'px ' + DISPLAY;
          ctx.fillText(fitText(ctx, (k.label ? possessive(k.label) + ' week' : 'The week') + (k.week && k.week.which === 'next' ? ' (upcoming)' : ''), WIDE - 60), X + 34, y + HEADH - 12);
          var rowH = Math.min(64, (blockH - HEADH - 14) / Math.max(lines.length, 1)), fs = Math.max(15, Math.min(27, Math.floor(rowH * 0.5)));
          lines.forEach(function (line, ln) {
            var ry = y + HEADH + ln * rowH;
            ctx.fillStyle = ln % 2 ? '#F3F8FE' : '#E6F1FD'; rbox(ctx, X + 30, ry + 3, WIDE - 46, rowH - 6, 10); ctx.fill();
            ctx.fillStyle = '#1F3A60'; ctx.font = '800 ' + fs + 'px ' + DISPLAY; ctx.fillText(line.day.slice(0, 3).toUpperCase(), X + 46, ry + rowH / 2 + fs * 0.36);
            ctx.fillStyle = NAVY; ctx.font = '700 ' + fs + 'px ' + BODY; ctx.fillText(fitText(ctx, line.names.join('  +  '), WIDE - 190), X + 130, ry + rowH / 2 + fs * 0.36);
          });
        });
      } else {
        // a month: Monday to Friday across and a row a week. A day off is yellow with each child's plan; a camp week
        // is a bar for each child across the row; a sign-up date is a flag at the foot of its day.
        var firstD = new Date(Date.UTC(which.y, which.m, 1, 12)), start = utc(isoOf(firstD), -((firstD.getUTCDay() + 6) % 7)), rows = [];
        for (var wk = 0; wk < 6; wk++) { var mon = utc(isoOf(start), wk * 7), any = false; for (var q = 0; q < 5; q++) if (utc(isoOf(mon), q).getUTCMonth() === which.m) any = true; if (any) rows.push(mon); }
        var HEAD = 44, cellW = (WIDE - g * 4) / 5, rH = Math.min(214, (bottom - top - HEAD - g * (rows.length - 1)) / rows.length);
        var regs = {}; signups().forEach(function (s) { (regs[s.date] = regs[s.date] || []).push(s); });
        var ownBy = {}, ownEvery = [];
        if (picOwn()) model.own.forEach(function (o) { if (o.r !== 'w') (ownBy[o.d] = ownBy[o.d] || []).push(o); else ownEvery.push(o); });
        var ownOn = function (iso) { return (ownBy[iso] || []).concat(ownEvery.filter(function (o) { return weeklyOn(o, iso); })); };
        ctx.font = '800 24px ' + DISPLAY; ctx.fillStyle = '#1F3A60'; ctx.textAlign = 'center';
        ['MON', 'TUE', 'WED', 'THU', 'FRI'].forEach(function (d, c) { ctx.fillText(d, X + c * (cellW + g) + cellW / 2, top + 28); });
        ctx.textAlign = 'left';
        rows.forEach(function (mon, rn) {
          var y = top + HEAD + rn * (rH + g), monIso = isoOf(mon), wi = S ? weekIndex(monIso) : -1;
          var camp = wi > -1 ? kids.map(function (k, n) { return { n: n, k: k, ids: k.sum[monIso] || [] }; }).filter(function (b) { return b.ids.length; }) : [];
          for (var c = 0; c < 5; c++) {
            var dt = utc(monIso, c), iso = isoOf(dt), inMonth = dt.getUTCMonth() === which.m, x = X + c * (cellW + g), off = offBy[iso], flag = (regs[iso] || [])[0], last = iso === yd.lastDay;
            ctx.fillStyle = off ? YELLOW : camp.length ? (inMonth ? '#FFFFFF' : 'rgba(255,255,255,.45)') : inMonth ? 'rgba(255,255,255,.62)' : 'rgba(255,255,255,.3)'; rbox(ctx, x, y, cellW, rH, 14); ctx.fill();
            ctx.fillStyle = off ? '#2A2100' : inMonth ? (camp.length ? NAVY : '#3A5578') : '#7C93B1'; ctx.font = '800 26px ' + DISPLAY;
            ctx.fillText(String(dt.getUTCDate()), x + 12, y + 32);
            if (!inMonth || dt.getUTCDate() === 1) { ctx.font = '700 18px ' + BODY; ctx.fillText(MONTHS[dt.getUTCMonth()].slice(0, 3), x + 12 + (dt.getUTCDate() > 9 ? 38 : 22), y + 31); }
            // flags at the foot of the day: a sign-up date or the last day of school, then up to two dates of your own
            var feet = [];
            if (flag) feet.push(['Sign-ups: ' + flag.name, NAVY]); else if (last) feet.push(['Last day of school', NAVY]);
            var mine = ownOn(iso);   // one-day dates first, then the ones that come every week
            mine.slice(0, 2).forEach(function (o, on) { feet.push([on === 1 && mine.length > 2 ? '+ ' + (mine.length - 1) + ' more' : (many && ownWho(o) ? ownWho(o) + ': ' : '') + o.t, '#0E7C86']); });
            var foot = feet.length * 30;
            feet.forEach(function (ft, fn) {
              var fy = y + rH - 34 - (feet.length - 1 - fn) * 30;
              ctx.fillStyle = ft[1]; rbox(ctx, x + 8, fy, cellW - 16, 26, 8); ctx.fill();
              ctx.fillStyle = '#FFFFFF'; ctx.font = '700 15px ' + BODY; ctx.fillText(fitText(ctx, ft[0], cellW - 30), x + 15, fy + 18);
            });
            if (!off) continue;
            ctx.fillStyle = '#4A3B00'; ctx.font = '700 17px ' + BODY; ctx.fillText(fitText(ctx, off.name, cellW - 22), x + 12, y + 56);
            var bars = kids.map(function (k, n) { return { n: n, k: k, v: k.off[iso] }; }).filter(function (b) { return b.v; });
            if (!bars.length) { ctx.fillStyle = '#6B5800'; ctx.font = '400 18px ' + BODY; ctx.fillText('nothing yet', x + 12, y + 84); continue; }
            var room = rH - 72 - foot, bh = Math.min(38, (room - 4 * (bars.length - 1)) / bars.length), fsz = Math.max(12, Math.min(19, Math.floor(bh * 0.52)));
            bars.forEach(function (b, bn) {
              var by = y + 66 + bn * (bh + 4), fz = fsz, lab = shortOff(b.v, b.k, iso);
              ctx.fillStyle = '#FFFFFF'; rbox(ctx, x + 8, by, cellW - 16, bh, 9); ctx.fill();
              ctx.fillStyle = INKS[b.n % 6][1]; rbox(ctx, x + 8, by, 9, bh, 4); ctx.fill();
              do { ctx.font = '750 ' + fz + 'px ' + DISPLAY; fz--; } while (ctx.measureText(lab).width > cellW - 44 && fz >= 12);
              ctx.fillStyle = NAVY; ctx.fillText(fitText(ctx, lab, cellW - 44), x + 26, by + bh / 2 + fsz * 0.36);
            });
          }
          if (camp.length) {
            var room2 = rH - 86, bh2 = Math.min(50, (room2 - 6 * (camp.length - 1)) / camp.length), fs2 = Math.max(14, Math.min(26, Math.floor(bh2 * 0.56)));
            camp.forEach(function (b, bn) {
              var by = y + 44 + bn * (bh2 + 6), ink = INKS[b.n % 6], guide = b.ids.some(function (id) { return !S.camps[id].x; });
              ctx.fillStyle = ink[0]; rbox(ctx, X + 10, by, WIDE - 20, bh2, 12); ctx.fill();
              ctx.fillStyle = ink[1]; rbox(ctx, X + 10, by, 12, bh2, 6); ctx.fill();
              ctx.fillStyle = NAVY; ctx.font = '750 ' + fs2 + 'px ' + DISPLAY;
              ctx.fillText(fitText(ctx, (many && b.k.label ? b.k.label + ': ' : '') + b.ids.map(function (id) { return sumName(id, b.k, monIso); }).join(' + ') + (guide ? '  ·  last summer’s week, as a guide' : ''), WIDE - 64), X + 36, by + bh2 / 2 + fs2 * 0.36);
            });
          }
        });
      }
      ctx.fillStyle = YELLOW; ctx.font = '800 38px ' + DISPLAY; ctx.fillText('Plan your year', 56, H - FOOT + 64);
      ctx.fillStyle = '#FFFFFF'; ctx.font = '700 32px ' + BODY; ctx.fillText(String(yd.site || '').replace(/^https?:\/\//, '') || location.host, 56, H - FOOT + 110);
      ctx.fillStyle = '#CFE3FB'; ctx.font = '400 24px ' + BODY; ctx.textAlign = 'right'; ctx.fillText('Check dates with each program', W - 56, H - FOOT + 110); ctx.textAlign = 'left';
      yearSharer.stale();
    };
    var yearSharer = pictureSharer(canvas);
    var pageList = function () { return (model.kids.some(picOwn() ? hasWeekCard : function (k) { return !!k.week; }) ? [['week', 'School weeks', 'week']] : []).concat(monthsWith().map(function (o) { return [o.k, MONTHS[o.m], o]; })); };
    var current = function () { var list = pageList(), hit = null; list.forEach(function (p) { if (p[0] === page) hit = p; }); return hit || list[0]; };
    var slug = function () { return (cardTitle().toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'our-year'); };
    var fileName = function (p) { return slug() + '-' + (p[0] === 'week' ? 'school-weeks' : p[1].toLowerCase() + '-' + p[2].y) + '.png'; };
    if (cardBox && canvas && canvas.getContext && canvas.toBlob) {
      drawCard = function () {
        var list = pageList();
        cardBox.hidden = !list.length;
        if ($y('year-share')) $y('year-share').hidden = cardBox.hidden;
        if (!list.length) return;
        titleBox.placeholder = defaultTitle();
        if (picOwnRow) picOwnRow.hidden = !model.own.length;
        if (document.activeElement !== titleBox) titleBox.value = rosters0.yearTitle || '';
        pagesEl.textContent = '';
        list.forEach(function (p) {
          var b = el('button', 'kid', p[1]); b.type = 'button'; b.setAttribute('aria-pressed', String(p[0] === current()[0]));
          b.addEventListener('click', function () { page = p[0]; drawCard(); });
          pagesEl.appendChild(b);
        });
        paint(current()[2]);
      };
      var fileOf = function (p, done) { paint(p[2]); canvas.toBlob(function (blob) { done(blob, fileName(p)); }, 'image/png'); };
      var saveBlob = function (blob, name) { var a = el('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000); };
      if (picOwnBox) picOwnBox.addEventListener('change', function () { store('pas-year-pic-own', picOwnBox.checked ? '1' : '0'); cardStatus.textContent = picOwnBox.checked ? 'Your own dates are on the pictures.' : 'Your own dates are left off the pictures.'; drawCard(); });
      titleBox.addEventListener('input', function () { rosters0.yearTitle = titleBox.value.slice(0, 40); store('pas-rosters', JSON.stringify(rosters0)); paint(current()[2]); });
      photoBox.addEventListener('change', function () {
        var file = photoBox.files && photoBox.files[0];
        if (!file) return;
        var url = URL.createObjectURL(file), img = new Image();
        img.onload = function () { URL.revokeObjectURL(url); photo = img; photoClear.hidden = false; cardStatus.textContent = 'Photo added. It stays on this device.'; drawCard(); };
        img.onerror = function () { URL.revokeObjectURL(url); cardStatus.textContent = 'That file couldn’t be read as a picture. Try a JPG or PNG.'; };
        img.src = url;
      });
      photoClear.addEventListener('click', function () { photo = null; photoBox.value = ''; photoClear.hidden = true; cardStatus.textContent = 'Photo removed.'; drawCard(); });
      $y('year-pic-save').addEventListener('click', function () { fileOf(current(), function (blob, name) { saveBlob(blob, name); cardStatus.textContent = 'Saved as ' + name + '.'; }); });
      $y('year-pic-all').addEventListener('click', function () {
        var list = pageList(), n = 0;
        var next = function () {
          if (n >= list.length) { paint(current()[2]); cardStatus.textContent = 'Saved ' + list.length + ' pictures. If only one arrived, your browser asked whether to allow the rest.'; return; }
          fileOf(list[n], function (blob, name) { saveBlob(blob, name); n++; window.setTimeout(next, 350); });
        };
        next();
      });
      var picShare = $y('year-pic-share');
      if (navigator.share && navigator.canShare && window.File) {
        var probe = null;
        try { probe = new File([new Blob(['x'], { type: 'image/png' })], 'year.png', { type: 'image/png' }); } catch (e) { probe = null; }
        if (probe && navigator.canShare({ files: [probe] })) {
          picShare.hidden = false;
          picShare.addEventListener('click', function () { yearSharer.share(fileName(current()), cardTitle() + '.', function () { /* sent */ }, function () { cardStatus.textContent = 'Sharing didn’t open here. Use Save as image, then send the picture.'; }); });
        }
      }
      var picCopy = $y('year-pic-copy');
      if (canCopyPicture) {
        picCopy.hidden = false;
        picCopy.addEventListener('click', function () { copyCanvas(canvas, cardTitle(), function (ok) { cardStatus.textContent = ok ? 'Picture copied. Paste it into a message.' : 'Copying didn’t work in this browser. Use Save as image.'; }); });
      }
      $y('year-pic-print').addEventListener('click', function () {
        document.body.classList.add('print-card');
        var after = function () { document.body.classList.remove('print-card'); window.removeEventListener('afterprint', after); };
        window.addEventListener('afterprint', after);
        window.print();
      });
      if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('800 88px Figtree'), document.fonts.load('400 30px "Atkinson Hyperlegible"')]).then(function () { if (model && !cardBox.hidden) drawCard(); }, function () { /* system fonts will do */ });
    } else if (cardBox) cardBox.hidden = true;

    // groups.js calls this once it knows who is signed in. `profile` is null when the profile couldn't be read.
    var landed = false;
    window.pasYear = { show: function (profile) {
      lastProfile = profile; refresh();
      // a link to one part of the page (the account page's "Add your own dates") lands there once the page has drawn
      if (!landed && /^#year-[a-z]+$/.test(location.hash)) { var t = $y(location.hash.slice(1)); if (t && !t.closest('[hidden]') && t.scrollIntoView) t.scrollIntoView(); }
      landed = true;
    } };
  })();

  // ----- filters: one engine for every page that lists programs (school, A to Z, type, neighborhood) -----
  var fbar = document.querySelector('[data-filters]');
  if (fbar) {
    var fSchool = fbar.getAttribute('data-school') || '';
    var items = all(document, '[data-item]');
    var groups = all(document, '[data-group]');
    // Someone who saved their school sees the citywide lists narrowed to it, with one tap to widen them again.
    var mineF = fSchool || fbar.hasAttribute('data-noschool') ? null : mySchool();   // weekend classes go by neighborhood, never by school
    // The sign-up calendar mixes after-school programs with camps and classes, which belong to no school. There the saved
    // school narrows the list to what fits it (data-fit: each school's parts of the city): after-school programs that
    // work for the school, and camps, classes and day camps in its part of the city.
    var FIT = null; try { FIT = JSON.parse(fbar.getAttribute('data-fit') || 'null'); } catch (e) { FIT = null; }
    var WORKS = FIT ? 'Fits ' : 'Works for ';
    var servesSchool = function (id) { return FIT ? !!FIT[id] : items.some(function (it) { return (' ' + (it.getAttribute('data-schools') || '') + ' ').indexOf(' ' + id + ' ') > -1; }); };
    if (mineF && !servesSchool(mineF.id)) mineF = null;
    var schoolRowEl = null, fbtns = null, wireBtn = null;
    var schoolRow = function (m) {   // the School row in the filters: "Works for Nebinger" or "Any school"
      if (schoolRowEl) { schoolRowEl.parentNode.removeChild(schoolRowEl); if (fbtns) fbtns = fbtns.filter(function (b) { return b.getAttribute('data-f') !== 'school'; }); }
      var srow = el('div', 'frow'), srail = el('div', 'rail');
      srow.appendChild(el('span', 'flabel', 'School'));
      srail.setAttribute('role', 'group'); srail.setAttribute('aria-label', 'School');
      [[m.id, WORKS + m.name, m.name], ['ALL', FIT ? 'Everything' : 'Any school', FIT ? 'Everything' : 'Any school']].forEach(function (o) {
        var sb = el('button', 'tbtn', o[1]);
        sb.type = 'button'; sb.id = 'school-' + o[0]; sb.setAttribute('data-f', 'school'); sb.setAttribute('data-v', o[0]); sb.setAttribute('data-label', o[2]); sb.setAttribute('aria-pressed', 'false');
        srail.appendChild(sb);
        if (fbtns && wireBtn) { fbtns.push(sb); wireBtn(sb); }   // made after the page started: wired here
      });
      srow.appendChild(srail);
      var firstRow = fbar.querySelector('.frow');
      if (firstRow) fbar.insertBefore(srow, firstRow); else fbar.appendChild(srow);
      schoolRowEl = srow; mineF = m;
    };
    if (mineF) schoolRow(mineF);
    // Grades a signed-in parent keeps in their profile (the account pages copy them to this browser) become one more
    // choice on the grade row: programs that take any of their children's grades.
    var myGrades = [];
    try { myGrades = (JSON.parse(store('pas-my-grades') || '[]') || []).filter(function (g) { return typeof g === 'string' && !!document.getElementById('grade-' + g) && g !== 'ALL'; }).slice(0, 10); } catch (e) { myGrades = []; }
    var gradeAll = document.getElementById('grade-ALL');
    if (myGrades.length && gradeAll) {
      var mineBtn = el('button', 'gbtn mine');
      mineBtn.type = 'button'; mineBtn.id = 'grade-MINE';
      mineBtn.setAttribute('data-f', 'grade'); mineBtn.setAttribute('data-v', 'MINE'); mineBtn.setAttribute('aria-pressed', 'false');
      mineBtn.setAttribute('aria-label', (myGrades.length === 1 ? 'My child’s grade: ' : 'My children’s grades: ') + myGrades.join(', '));
      mineBtn.appendChild(el('span', 'g', myGrades.length === 1 ? 'My kid' : 'My kids'));
      mineBtn.appendChild(el('span', 'n', myGrades.join(', ')));
      gradeAll.parentNode.insertBefore(mineBtn, gradeAll.nextSibling);
    }
    var myAges = [];
    try { myAges = (JSON.parse(store('pas-my-ages') || '[]') || []).filter(function (a) { return typeof a === 'string' && !!document.getElementById('age-' + a) && a !== 'ALL'; }).slice(0, 10); } catch (e) { myAges = []; }
    var ageAll = document.getElementById('age-ALL');
    if (myAges.length && ageAll) {
      var mineA = el('button', 'gbtn mine');
      mineA.type = 'button'; mineA.id = 'age-MINE';
      mineA.setAttribute('data-f', 'age'); mineA.setAttribute('data-v', 'MINE'); mineA.setAttribute('aria-pressed', 'false');
      mineA.setAttribute('aria-label', (myAges.length === 1 ? 'My child’s age: ' : 'My children’s ages: ') + myAges.join(', '));
      mineA.appendChild(el('span', 'g', myAges.length === 1 ? 'My kid' : 'My kids'));
      mineA.appendChild(el('span', 'n', myAges.map(function (a) { return a === '14' ? '14+' : a; }).join(', ')));
      ageAll.parentNode.insertBefore(mineA, ageAll.nextSibling);
    }
    fbtns = all(document, '[data-f]');
    var focusEl = fbar.querySelector('[data-focus]'), focusMode = focusEl ? focusEl.getAttribute('data-focus') : '', focusPaint = null;
    // Neighborhoods picked on these lists: the last few, newest first, because the weekend list names its areas
    // differently from the day-camp lists, so each list starts from the newest one it has. "Everywhere" holds for that list.
    var hoodsSaved = function () { try { var a = JSON.parse(store('pas-my-hoods') || '[]'); return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string' && /^[a-z0-9-]{1,60}$/.test(x); }) : []; } catch (e) { return []; } };
    var keepHood = function (v) {
      if (focusMode !== 'hood') return;
      if (v === 'ALL') { store('pas-hood-wide:' + location.pathname, '1'); return; }
      var a = hoodsSaved().filter(function (x) { return x !== v; }); a.unshift(v);
      store('pas-my-hoods', JSON.stringify(a.slice(0, 4)));
      try { window.localStorage.removeItem('pas-hood-wide:' + location.pathname); } catch (e) { /* nothing saved */ }
    };
    var count = document.querySelector('#count'), clear = document.querySelector('#clear');
    var search = document.querySelector('#prog-search'), noMatch = document.querySelector('[data-nomatch]'), searchMore = document.querySelector('#search-more');
    var FILTERS = ['kind', 'ekind', 'when', 'dkind', 'plan', 'type', 'grade', 'age', 'rel', 'hood', 'cost', 'day', 'space', 'school'];   // space: says it has spots (a school's page, step C3); dkind: the kind of a sign-up date, plan: what is on the family's own plans (both on the sign-up calendar); ekind: the kind of an event, when: this weekend (both on the bulletin)
    // Once the filters have scrolled off the top, a slim bar takes their place: a search box, and a button back to them.
    var qbar = document.getElementById('quickbar'), quick = null;
    if (qbar) quick = { bar: qbar, search: document.getElementById('quick-search'), go: document.getElementById('quick-filters'), n: document.getElementById('quick-n'), count: document.getElementById('quick-count'), clear: document.getElementById('quick-clear'), status: qbar.querySelector('.quick-status') };
    var afterFilter = null;   // the map redraws when the filters change
    var monthPaint = null;    // and so does the bulletin's month
    // ----- the filters start folded away behind one button -----
    // They are many rows, and a lot to meet before the list itself. The button says what is inside, counts the
    // filters in use, and while it is shut each filter in use sits beside it as a chip that takes it off again, so
    // a list is never narrowed out of sight. Opening it lasts for the visit.
    var tog = document.getElementById('filters-toggle'), togN = document.getElementById('filters-n'), togHint = document.getElementById('filters-hint'), chips = document.getElementById('filters-chips'), pickerEl = document.querySelector('.picker');
    var isOpen = function () { return /(^| )open( |$)/.test(fbar.className); };
    var setOpen = function (open, from) {
      [fbar, pickerEl].forEach(function (x) { if (x) x.className = x.className.replace(/(^| )open(?= |$)/g, '').replace(/^ +| +$/g, '') + (open ? ' open' : ''); });
      if (tog) tog.setAttribute('aria-expanded', String(open));
      if (chips) chips.hidden = open || !chips.firstChild;
      try { if (open) window.sessionStorage.setItem('pas-filters-open', '1'); else window.sessionStorage.removeItem('pas-filters-open'); } catch (e) { /* private window */ }
      if (!open) return;
      var ev; try { ev = new Event('resize'); } catch (e) { ev = document.createEvent('Event'); ev.initEvent('resize', true, true); }
      window.dispatchEvent(ev);   // the rows that scroll sideways measure themselves now that they can be seen
      if (from) track({ event: 'pas_filter_open', school: fSchool, from: from });
    };
    if (!tog) setOpen(true);
    else {
      var inside = [];
      if (document.getElementById('grade-ALL')) inside.push('grade');
      if (document.getElementById('age-ALL')) inside.push('age');
      all(fbar, '.frow:not(.nearbar) .flabel').forEach(function (l) { inside.push(l.textContent.toLowerCase()); });
      var hasMap = !!document.getElementById('map-toggle'), hasNear = !!document.getElementById('near-me');
      if (togHint) togHint.textContent = (inside.length ? 'Narrow this list by ' + (inside.length > 1 ? inside.slice(0, -1).join(', ') + ' or ' + inside[inside.length - 1] : inside[0]) + '.' : '')
        + (hasNear ? ' Sort it by distance' + (hasMap ? ', or see it on a map.' : '.') : hasMap ? ' Or see it on a map.' : '');
      var wasOpen = false; try { wasOpen = window.sessionStorage.getItem('pas-filters-open') === '1'; } catch (e) { wasOpen = false; }
      var aimed = location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null;   // a link straight to one row, such as "Day of week" in the menu
      if (wasOpen || (aimed && (fbar.contains(aimed) || (pickerEl && pickerEl.contains(aimed))))) { setOpen(true); if (aimed && aimed.scrollIntoView && !wasOpen) aimed.scrollIntoView(); }
      tog.addEventListener('click', function () { setOpen(!isOpen(), 'bar'); });
    }
    // ----- nearest first, and the map -----
    // Each listing carries the points it is at (data-ll). Distances are worked out here, in the browser, from a saved
    // school or from where the person is; neither is sent anywhere. The map library and its pictures load only once
    // someone asks for the map.
    var nearEl = document.querySelector('[data-near]'), nearApi = null;
    if (nearEl) (function () {
      var statusEl = document.getElementById('near-status'), mapWrap = document.getElementById('near-map'), mapBox = document.getElementById('near-mapbox');
      var bSchool = document.getElementById('near-school'), bMe = document.getElementById('near-me'), bOff = document.getElementById('near-off'), bMap = document.getElementById('map-toggle');
      var schoolsLL = {}; try { schoolsLL = JSON.parse(nearEl.getAttribute('data-schools')) || {}; } catch (e) { schoolsLL = {}; }
      var num = function (s) { var p = String(s || '').split(','); var a = parseFloat(p[0]), b = parseFloat(p[1]); return isFinite(a) && isFinite(b) ? [a, b] : null; };
      var here = num(nearEl.getAttribute('data-here')), hereName = nearEl.getAttribute('data-here-name') || '';
      var ref = here ? { ll: here, label: hereName, kind: 'school' } : null;
      var places = function (it) { return String(it.getAttribute('data-ll') || '').split(';').map(num).filter(Boolean); };
      var miles = function (a, b) { var rad = function (x) { return x * Math.PI / 180; }, h = Math.pow(Math.sin(rad(b[0] - a[0]) / 2), 2) + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.pow(Math.sin(rad(b[1] - a[1]) / 2), 2); return 2 * 3958.8 * Math.asin(Math.sqrt(h)); };
      var milesTo = function (it) { var ps = places(it); return ref && ps.length ? Math.min.apply(null, ps.map(function (x) { return miles(ref.ll, x); })) : Infinity; };
      var short = function (m) { return m < 0.1 ? 'Under 0.1 mi' : (Math.round(m * 10) / 10).toFixed(1) + ' mi'; };
      items.forEach(function (it, i) { it._ord = i; });
      var firstGroup = groups.length ? groups[0] : null, groupHome = firstGroup ? firstGroup.parentNode : null, mark = null;
      if (firstGroup && groups.every(function (g) { return g.parentNode === groupHome; })) { mark = document.createComment('lists'); groupHome.insertBefore(mark, groups[groups.length - 1].nextSibling); }
      var say = function (t) { if (statusEl) statusEl.textContent = t || ''; };
      var order = function () {
        // the little distance label on each listing
        items.forEach(function (it) {
          var pill = it.querySelector('.mi-pill'), m = ref && !here ? milesTo(it) : Infinity;
          it._mi = ref ? milesTo(it) : Infinity;
          if (m === Infinity) { if (pill) { var box = pill.closest ? pill.closest('.mini-mi') : null; (box || pill).parentNode.removeChild(box || pill); } return; }
          if (!pill) {
            pill = el('span', 'pill mi-pill');
            var side = it.querySelector('.prow-side'), home = it.querySelector('.tally') || it.querySelector('.top');
            if (side) { var mi = el('span', 'mini mini-mi'); mi.appendChild(el('span', 'mini-l', 'From you')); var mv = el('span', 'mini-v'); mv.appendChild(pill); mi.appendChild(mv); side.insertBefore(mi, side.firstChild); }
            else if (home) home.appendChild(pill);
          }
          pill.textContent = short(m);
        });
        if (here) return;   // a school's page keeps its own order: on-site, pickup, nearby
        var by = ref ? function (a, b) { return (a._mi - b._mi) || (a._ord - b._ord); } : function (a, b) { return a._ord - b._ord; };
        var homes = [];
        items.forEach(function (it) { if (homes.indexOf(it.parentNode) < 0) homes.push(it.parentNode); });
        homes.forEach(function (home) { items.filter(function (it) { return it.parentNode === home; }).sort(by).forEach(function (it) { home.appendChild(it); }); });
        if (mark && !fbar.hasAttribute('data-keep-order')) {   // lists under headings (parts of the city): the one with the nearest place comes first
          var gs = groups.slice().map(function (g, i) { var best = Infinity; all(g, '[data-item]').forEach(function (it) { if (it._mi < best) best = it._mi; }); return { g: g, i: i, best: best }; });
          gs.sort(ref ? function (a, b) { return (a.best - b.best) || (a.i - b.i); } : function (a, b) { return a.i - b.i; });
          gs.forEach(function (x) { groupHome.insertBefore(x.g, mark); });
        }
      };
      var press = function () {
        if (bSchool) bSchool.setAttribute('aria-pressed', String(!!ref && ref.kind === 'school'));
        if (bMe) bMe.setAttribute('aria-pressed', String(!!ref && ref.kind === 'me'));
        if (bOff) bOff.hidden = !ref;
      };
      var setRef = function (r, note, quiet) {
        ref = r; order(); press();
        say(r ? (fbar.hasAttribute('data-keep-order') ? 'In order of day, and nearest to ' + r.label + ' first on each day. Distances are in a straight line.' : 'Nearest to ' + r.label + ' first. Distances are in a straight line.') + (note ? ' ' + note : '') : '');
        if (!quiet) track({ event: 'pas_near', from: r ? r.kind : 'off' });
        if (drawMap) drawMap();
        if (nearApi.onChange) nearApi.onChange(r);
      };
      nearApi = { set: setRef, ref: function () { return ref; }, me: bMe, school: null, onChange: null };   // the question at the top of the summer list uses these
      var saved = mySchool();
      if (bSchool && saved && schoolsLL[saved.id]) {
        bSchool.hidden = false; bSchool.textContent = 'From ' + saved.name; nearApi.school = bSchool;
        bSchool.addEventListener('click', function () { if (ref && ref.kind === 'school') setRef(null); else setRef({ ll: schoolsLL[saved.id], label: saved.name, kind: 'school' }); });
      }
      if (bMe) {
        if (!navigator.geolocation) bMe.hidden = true;
        bMe.addEventListener('click', function () {
          if (ref && ref.kind === 'me') { setRef(null); return; }
          say('Asking your browser where you are…');
          navigator.geolocation.getCurrentPosition(function (pos) {
            setRef({ ll: [pos.coords.latitude, pos.coords.longitude], label: 'where you are', kind: 'me' }, 'Your location stays in this browser.');
          }, function () { say('Your browser didn’t share a location. You can allow it in the browser’s settings' + (bSchool && !bSchool.hidden ? ', or measure from your school instead.' : '.')); }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 });
        });
      }
      if (bOff) bOff.addEventListener('click', function () { setRef(null); });
      // ----- the map -----
      var drawMap = null, map = null, layer = null, base = nearEl.getAttribute('data-leaflet');
      var startMap = function () {
        var L = window.L;
        map = L.map(mapBox, { scrollWheelZoom: false });
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
        layer = L.layerGroup().addTo(map);
        drawMap = function () {
          if (!map || mapWrap.hidden) return;
          layer.clearLayers();
          var pts = [];
          items.forEach(function (it) {
            if (it.hidden) return;
            var h = it.querySelector('h3'), name = h ? h.textContent : '';
            places(it).forEach(function (ll) {
              var box = el('div', 'map-pop'); box.appendChild(el('b', null, name));
              if (ref) box.appendChild(el('span', null, short(miles(ref.ll, ll)) + ' from ' + ref.label));
              if (it.id) { var a = el('a', null, 'See it in the list'); a.href = '#' + it.id; a.addEventListener('click', function () { map.closePopup(); }); box.appendChild(a); }
              L.circleMarker(ll, { radius: 9, color: '#0B2140', weight: 2, fillColor: '#F3C613', fillOpacity: 1 }).bindPopup(box).addTo(layer);
              pts.push(ll);
            });
          });
          if (ref) { L.circleMarker(ref.ll, { radius: 10, color: '#FFFFFF', weight: 3, fillColor: '#1763B8', fillOpacity: 1 }).bindTooltip(ref.kind === 'me' ? 'You are here' : ref.label, { permanent: true, direction: 'top', offset: [0, -8] }).addTo(layer); pts.push(ref.ll); }
          if (pts.length) map.fitBounds(L.latLngBounds(pts).pad(0.12), { maxZoom: 16 }); else map.setView([39.9526, -75.1652], 12);
        };
        drawMap();
      };
      if (bMap && base) bMap.addEventListener('click', function () {
        var open = mapWrap.hidden;
        mapWrap.hidden = !open; bMap.setAttribute('aria-expanded', String(open)); bMap.textContent = open ? 'Hide the map' : 'Show the map';
        if (!open) return;
        track({ event: 'pas_map_open' });
        if (map) { map.invalidateSize(); drawMap(); return; }
        if (window.L) { startMap(); return; }
        var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = base + 'leaflet.css'; document.head.appendChild(css);
        var js = document.createElement('script'); js.src = base + 'leaflet.js';
        js.onload = startMap; js.onerror = function () { say('The map didn’t load. Check your connection and try again.'); };
        document.head.appendChild(js);
      });
      afterFilter = function () { if (drawMap) drawMap(); };
      if (here) order();
    })();
    var blank = function () { return { kind: 'ALL', ekind: 'ALL', when: 'ALL', dkind: 'ALL', plan: 'ALL', type: 'ALL', grade: 'ALL', age: 'ALL', rel: 'ALL', hood: 'ALL', cost: 'ALL', day: 'ALL', space: 'ALL', school: 'ALL' }; };
    var state = blank();
    var terms = [];
    var findBtn = function (f, v) { for (var i = 0; i < fbtns.length; i++) if (fbtns[i].getAttribute('data-f') === f && fbtns[i].getAttribute('data-v') === v) return fbtns[i]; return null; };
    // Start from the page address (how the home page links in), then from the grade picked last time.
    var q0 = query(), nearAsked = '';   // nearAsked: the neighborhood a link asked to be closest to (?near=bella-vista, from its page)
    FILTERS.forEach(function (f) { if (q0[f] && findBtn(f, q0[f])) state[f] = q0[f]; });
    if (mineF && !q0.school) state.school = mineF.id;   // "school=all" in the address keeps the wide view
    // A list marked data-remember keeps the filters it names on this device (the sign-up calendar: kind, type, area).
    var KEEP = (fbar.getAttribute('data-remember') || '').split(' ').filter(function (f) { return FILTERS.indexOf(f) > -1; });
    var keepKey = function (f) { return 'pas-keep:' + location.pathname + ':' + f; };
    var keepIt = function (f, v) { if (KEEP.indexOf(f) > -1) store(keepKey(f), v); };
    KEEP.forEach(function (f) { if (!q0[f]) { var kv = store(keepKey(f)); if (kv && findBtn(f, kv)) state[f] = kv; } });
    var fitsSchool = function (it, id) {   // the sign-up calendar: what fits a school
      var f = FIT[id];
      if (!f) return true;
      return (it.getAttribute('data-kinds') || 'after') === 'after' ? inList(it, 'data-schools', id) : f.a.some(function (a) { return inList(it, 'data-hoods', a); });
    };
    if (!q0.grade) { var savedGrade = store('pas-grade'); if (savedGrade && findBtn('grade', savedGrade)) state.grade = savedGrade; }
    if (!q0.age) { var savedAge = store('pas-age'); if (savedAge && findBtn('age', savedAge)) state.age = savedAge; }
    var gradeName = function (g) { return g === 'PK' ? 'Pre-K' : g === 'K' ? 'kindergarten' : 'grade ' + g; };
    var gradeLabel = function (g) { return g !== 'MINE' ? gradeName(g) : myGrades.length === 1 ? gradeName(myGrades[0]) : myGrades.map(function (x) { return x === 'PK' ? 'Pre-K' : x; }).join(' or '); };
    var gradeFits = function (it) { return state.grade === 'MINE' ? myGrades.some(function (g) { return inList(it, 'data-grades', g); }) : inList(it, 'data-grades', state.grade); };
    var ageFits = function (it) { return state.age === 'MINE' ? myAges.some(function (a) { return inList(it, 'data-ages', a); }) : inList(it, 'data-ages', state.age); };
    var ageName = function (a) { return a === 'MINE' ? (myAges.length === 1 ? 'age ' + myAges[0] : 'ages ' + myAges.join(' or ')) : a === '14' ? 'ages 14 and up' : 'age ' + a; };
    var inList = function (el, attr, v) { return (' ' + (el.getAttribute(attr) || '') + ' ').indexOf(' ' + v + ' ') > -1; };
    var evNow = evToday(), evWeekend = (function () {   // the coming Saturday and Sunday, or what is left of this one
      var t = new Date(evNow + 'T12:00:00Z'), w = t.getUTCDay(), sat = w === 0 ? -1 : 6 - w;
      return [sat, sat + 1].map(function (n) { return new Date(t.getTime() + n * 864e5).toISOString().slice(0, 10); });
    })();
    var apply = function () {
      var total = 0, hiddenHits = 0;
      items.forEach(function (it) {
        var gs = it.getAttribute('data-grades') || '*', ages = it.getAttribute('data-ages') || '*', byAge = !gradeAll || (it.getAttribute('data-kinds') || 'after') !== 'after';   // after school goes by grade; classes and camps by age (and everything, on a list with no grade row)
        var ok = (byAge ? (state.age === 'ALL' || ages === '*' || ageFits(it)) : (state.grade === 'ALL' || gs === '*' || gradeFits(it)))
          && (state.kind === 'ALL' || inList(it, 'data-kinds', state.kind))
          && (state.dkind === 'ALL' || it.getAttribute('data-dkind') === state.dkind)
          && (state.ekind === 'ALL' || it.getAttribute('data-ekind') === state.ekind)
          && (!it.hasAttribute('data-edate') || (it.getAttribute('data-edate') >= evNow && (state.when === 'ALL' || evWeekend.indexOf(it.getAttribute('data-edate')) > -1)))   // an event: to come, and this weekend when that is picked
          && (state.plan === 'ALL' || inPlan(it, state.plan))
          && (state.space === 'ALL' || hasSpace(it))
          && (state.type === 'ALL' || inList(it, 'data-types', state.type))
          && (state.rel === 'ALL' || it.getAttribute('data-rel') === state.rel)
          && (state.hood === 'ALL' || inList(it, 'data-hoods', state.hood))
          && (state.cost === 'ALL' || inList(it, 'data-cost', state.cost))
          && (state.day === 'ALL' || ((it.getAttribute('data-days') || '*') === '*' && !/^s/.test(state.day)) || inList(it, 'data-days', state.day))   // days not published: a weekday program
          && (state.school === 'ALL' || (FIT ? fitsSchool(it, state.school) : inList(it, 'data-schools', state.school)));
        if (terms.length) {
          var hay = it.getAttribute('data-search') || '', hit = terms.every(function (w) { return w.test(hay); });
          if (hit && !ok) hiddenHits++;   // it matches the search, and a filter is hiding it
          ok = ok && hit;
        }
        it.hidden = !ok;
        if (ok) total++;
        // A school's clubs listing says which of its clubs fit the kind being looked at: "Music clubs here: Choir, Rock Band".
        var cm = it.querySelector('[data-club-match]');
        if (cm) {
          var fits = null;
          if (state.type !== 'ALL') { try { fits = JSON.parse(cm.getAttribute('data-club-match'))[state.type] || null; } catch (e) { fits = null; } }
          cm.hidden = !fits;
          cm.textContent = fits ? fits.label + ' clubs here: ' + fits.clubs.join(', ') : '';
        }
      });
      groups.forEach(function (g) {
        var n = all(g, '[data-item]').filter(function (it) { return !it.hidden; }).length;
        g.hidden = n === 0;
        var badge = g.querySelector('.n');
        if (badge) badge.textContent = n;
      });
      if (afterFilter) afterFilter();
      if (monthPaint) monthPaint();
      if (focusPaint) focusPaint();
      var bits = [];
      ['plan', 'space', 'kind', 'ekind', 'when', 'dkind', 'school', 'type', 'rel', 'hood', 'cost', 'day'].forEach(function (f) {
        var b = state[f] !== 'ALL' ? findBtn(f, state[f]) : null;
        if (b) bits.push(f === 'hood' ? 'in ' + b.getAttribute('data-label') : f === 'cost' || f === 'space' || f === 'kind' || f === 'ekind' || f === 'when' || f === 'dkind' || f === 'plan' ? b.getAttribute('data-label').toLowerCase() : f === 'day' ? 'on ' + DAY_FULL[state.day] + 's' : f === 'school' ? WORKS.toLowerCase() + b.getAttribute('data-label') : b.getAttribute('data-label'));
      });
      if (terms.length) bits.push('matching “' + search.value.trim() + '”');
      var what = (state.grade === 'ALL' ? '' : ' for ' + gradeLabel(state.grade)) + (state.age === 'ALL' ? '' : (state.grade === 'ALL' ? ' for ' : ' and ') + ageName(state.age)) + (bits.length ? ' (' + bits.join(', ') + ')' : '');
      var filtered = state.grade !== 'ALL' || state.age !== 'ALL' || bits.length > 0;
      var noun = fbar.getAttribute('data-noun') || 'program', nouns = fbar.getAttribute('data-nouns') || 'programs';   // the summer camp page counts camps
      count.textContent = total ? total + ' ' + (total === 1 ? noun : nouns) + (filtered ? what : fSchool ? ' for all grades' : '') : 'No ' + nouns + what + '. Try fewer filters.';
      clear.hidden = !filtered;
      var live = FILTERS.filter(function (f) { return state[f] !== 'ALL'; }).length;
      if (togN) { togN.textContent = live; togN.hidden = !live; }
      if (tog) tog.setAttribute('aria-label', 'Filters' + (live ? ', ' + live + ' in use' : ''));
      if (chips) {   // each filter in use, as a chip that takes it off
        chips.textContent = '';
        FILTERS.forEach(function (f) {
          if (state[f] === 'ALL') return;
          var fb = findBtn(f, state[f]), named = fb ? fb.getAttribute('data-label') || '' : '';
          var label = f === 'grade' ? (state.grade === 'MINE' ? (myGrades.length === 1 ? 'My kid’s grade' : 'My kids’ grades') : state.grade === 'PK' ? 'Pre-K' : state.grade === 'K' ? 'Kindergarten' : 'Grade ' + state.grade)
            : f === 'age' ? (state.age === 'MINE' ? (myAges.length === 1 ? 'My kid’s age' : 'My kids’ ages') : state.age === '14' ? 'Ages 14+' : 'Age ' + state.age)
            : f === 'day' ? DAY_FULL[state.day] + 's' : f === 'school' ? WORKS + named : named || state[f];
          var chip = el('button', 'fchip', label);
          chip.type = 'button'; chip.setAttribute('data-chip', f); chip.setAttribute('aria-label', 'Remove the filter: ' + label);
          chip.addEventListener('click', function () {
            state[f] = 'ALL';
            if (f === 'grade') store('pas-grade', 'ALL');
            if (f === 'age') store('pas-age', 'ALL');
            if (f === 'hood') keepHood('ALL');
            keepIt(f, 'ALL');
            apply();
            if (tog && tog.focus) tog.focus();
            track({ event: 'pas_filter', filter_type: NAMES[f], filter_value: 'ALL', school: fSchool });
          });
          chips.appendChild(chip);
        });
        chips.hidden = isOpen() || !chips.firstChild;
      }
      if (quick) {   // the slim bar says the same thing in less room
        quick.n.textContent = live; quick.n.hidden = !live;
        quick.count.textContent = filtered ? count.textContent : '';
        quick.clear.hidden = !filtered;
        quick.status.hidden = !filtered;
        if (quick.search && document.activeElement !== quick.search) quick.search.value = search ? search.value : '';
      }
      if (noMatch) noMatch.hidden = total > 0 || hiddenHits > 0;
      if (searchMore) {
        searchMore.textContent = '';
        searchMore.hidden = !hiddenHits;
        if (hiddenHits) {
          searchMore.appendChild(document.createTextNode((total ? hiddenHits + ' more ' + (hiddenHits === 1 ? 'matches' : 'match') : hiddenHits + (hiddenHits === 1 ? ' program matches' : ' programs match')) + ' “' + search.value.trim() + '” outside your filters. '));
          var showAll = el('button', 'clear', hiddenHits === 1 ? 'Show it' : 'Show them');
          showAll.type = 'button';
          showAll.addEventListener('click', function () { state = blank(); apply(); search.focus(); });
          searchMore.appendChild(showAll);
        }
      }
      fbtns.forEach(function (b) {
        var f = b.getAttribute('data-f'), v = b.getAttribute('data-v');
        b.setAttribute('aria-pressed', String(state[f] === v));
      });
      // keep the address in step, so a filtered list can be bookmarked or sent to someone
      if (window.history && history.replaceState) {
        var parts = [];
        FILTERS.forEach(function (f) { if (state[f] !== 'ALL') parts.push(f + '=' + encodeURIComponent(state[f])); });
        if (mineF && state.school === 'ALL') parts.push('school=all');
        if (nearAsked && nearApi && nearApi.ref() && nearApi.ref().asked) parts.push('near=' + encodeURIComponent(nearAsked));
        try { history.replaceState(null, '', location.pathname + (parts.length ? '?' + parts.join('&') : '') + location.hash); } catch (e) { /* file preview */ }
      }
      if (fitLine) paintFit();
      return total;
    };
    // The sign-up calendar says, above the list, what the saved school narrowed it to, with one tap to see everything
    // (and back). Each row also says how far it is from the school, in a straight line; the date order stays.
    var fitLine = FIT ? document.querySelector('[data-fit-line]') : null;
    // "On my plans": the listings on the family's own plans, asked of the server once a signed-in page loads
    // (GET plan_keys: listing keys only, by plan, never a child's name or a day). Matched here, in the browser.
    var PLANS = null, PLAN_WORDS = { any: 'On my plans', after: 'My after-school week', weekend: 'My weekend classes', off: 'My days off', summer: 'My summer' };
    var inPlan = function (it, which) {
      if (!PLANS) return true;
      var k = it.getAttribute('data-key') || '';
      return (which === 'any' ? ['after', 'weekend', 'off', 'summer'] : [which]).some(function (p) { return (PLANS[p] || []).indexOf(k) > -1; });
    };
    var planCount = function (which) { return items.filter(function (it) { return inPlan(it, which); }).length; };
    var paintFit = function () {
      var hasPlans = !!PLANS && ['after', 'weekend', 'off', 'summer'].some(function (p) { return (PLANS[p] || []).length; });
      if (!mineF && !hasPlans) { fitLine.hidden = true; return; }
      var byPlan = state.plan !== 'ALL', bySchool = !!mineF && state.school !== 'ALL', planN = hasPlans ? planCount('any') : 0;
      fitLine.textContent = ''; fitLine.hidden = false;
      var words = el('span', null);
      var link = function (label, go) { var b = el('button', 'clear', label); b.type = 'button'; b.addEventListener('click', go); fitLine.appendChild(b); };
      var pick = function (f, v) { return function () { state[f] = v; if (f === 'plan') { if (v !== 'ALL') state.school = 'ALL'; keepIt('plan', v); } apply(); track({ event: 'pas_filter', filter_type: NAMES[f], filter_value: v, school: fSchool }); }; };
      if (byPlan) words.appendChild(document.createTextNode('Showing the dates for what’s on your plans' + (state.plan !== 'any' ? ' (' + PLAN_WORDS[state.plan].toLowerCase() + ')' : '') + '. '));
      else if (bySchool) { words.appendChild(document.createTextNode('Showing what fits ')); words.appendChild(el('b', null, mineF.name)); words.appendChild(document.createTextNode(': its after-school programs, and camps and classes in ' + FIT[mineF.id].n + '. ')); }
      else words.appendChild(document.createTextNode('Showing every date, all over the city. '));
      if (hasPlans && !planN && !byPlan) words.appendChild(document.createTextNode('Nothing on your plans has a sign-up date ahead yet. '));
      fitLine.appendChild(words);
      if (byPlan) link('Show everything', function () { state.plan = 'ALL'; keepIt('plan', 'ALL'); state.school = 'ALL'; apply(); track({ event: 'pas_filter', filter_type: 'plan', filter_value: 'ALL', school: fSchool }); });
      else {
        if (bySchool) link('Show everything', pick('school', 'ALL'));
        else if (mineF) link('Just what fits ' + mineF.name, pick('school', mineF.id));
        if (planN) link('Just what’s on my plans (' + planN + ')', pick('plan', 'any'));
      }
    };
    // Signed in, the plans come in a moment after the page: a "Plans" row joins the filters, first, with a choice for
    // each plan the family has, and a plan chosen last time (or in the address) is put back.
    if (fitLine && window.pasMarks && store('pas-in') === '1') window.pasMarks.api('plan_keys').then(function (d) {
      if (!d || !d.ok || !d.plans) return;
      PLANS = d.plans;
      var have = ['after', 'weekend', 'off', 'summer'].filter(function (p) { return (PLANS[p] || []).length; });
      if (have.length) {
        var prow = el('div', 'frow'), prail = el('div', 'rail');
        prow.id = 'by-plan';
        prow.appendChild(el('span', 'flabel', 'Plans'));
        prail.setAttribute('role', 'group'); prail.setAttribute('aria-label', 'Your plans');
        [['ALL', 'Everything']].concat([['any', PLAN_WORDS.any]], have.length > 1 ? have.map(function (p) { return [p, PLAN_WORDS[p]]; }) : []).forEach(function (o) {
          var pb = el('button', 'tbtn', o[1] + (o[0] === 'ALL' ? '' : ' (' + planCount(o[0]) + ')'));
          pb.type = 'button'; pb.id = 'plan-' + o[0]; pb.setAttribute('data-f', 'plan'); pb.setAttribute('data-v', o[0]); pb.setAttribute('data-label', o[1]); pb.setAttribute('aria-pressed', 'false');
          prail.appendChild(pb); fbtns.push(pb); wireBtn(pb);
        });
        prow.appendChild(prail);
        var firstRow = fbar.querySelector('.frow');
        if (firstRow) fbar.insertBefore(prow, firstRow); else fbar.appendChild(prow);
        var want = q0.plan || store(keepKey('plan'));
        if (want && want !== 'ALL' && findBtn('plan', want)) { state.plan = want; state.school = 'ALL'; }
      }
      apply();
    });
    // "Has space" (step C3), on a school's page: a row that joins the filters once a program on the page has said, in the
    // last 30 days, that it has spots. It goes by the program's own word and nothing else. "?space=open" asks for it.
    var OPEN = [], hasSpace = function (it) { var m = it.querySelector('[data-space]'); return !!m && OPEN.indexOf(m.getAttribute('data-space')) > -1; };
    if (fbar.hasAttribute('data-has-space')) window.pasSpace = function (space) {
      OPEN = Object.keys(space).filter(function (k) { return space[k] && space[k].s === 'open'; });
      var n = items.filter(hasSpace).length;
      if (!n || document.getElementById('by-space')) return;
      var row = el('div', 'frow'), rail = el('div', 'rail');
      row.id = 'by-space'; row.appendChild(el('span', 'flabel', 'Space'));
      rail.setAttribute('role', 'group'); rail.setAttribute('aria-label', 'Space');
      [['ALL', 'Any'], ['open', 'Has space', n]].forEach(function (o) {
        var b = el('button', 'tbtn', o[1] + (o[2] ? ' (' + o[2] + ')' : ''));
        b.type = 'button'; b.id = 'space-' + o[0]; b.setAttribute('data-f', 'space'); b.setAttribute('data-v', o[0]); b.setAttribute('data-label', o[1]); b.setAttribute('aria-pressed', String(state.space === o[0]));
        rail.appendChild(b); fbtns.push(b); wireBtn(b);
      });
      row.appendChild(rail);
      var before = fbar.querySelector('.nearbar'); if (before) before.parentNode.insertBefore(row, before); else fbar.appendChild(row);
      if (q0.space === 'open') { state.space = 'open'; apply(); }
    };
    if (fitLine && mineF) (function () {
      var ll = null; try { ll = (JSON.parse(fbar.getAttribute('data-fit-ll') || '{}') || {})[mineF.id] || null; } catch (e) { ll = null; }
      if (!ll) return;
      var rad = function (x) { return x * Math.PI / 180; };
      var miles = function (a, b) { var h = Math.pow(Math.sin(rad(b[0] - a[0]) / 2), 2) + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.pow(Math.sin(rad(b[1] - a[1]) / 2), 2); return 2 * 3958.8 * Math.asin(Math.sqrt(h)); };
      items.forEach(function (it) {
        var spot = it.querySelector('[data-mi]');
        var pts = String(it.getAttribute('data-ll') || '').split(';').map(function (x) { var p = x.split(','); var a = parseFloat(p[0]), b = parseFloat(p[1]); return isFinite(a) && isFinite(b) ? [a, b] : null; }).filter(Boolean);
        if (!spot || !pts.length) return;
        var m = Math.min.apply(null, pts.map(function (x) { return miles(ll, x); }));
        spot.textContent = (m < 0.1 ? 'Next to ' : (Math.round(m * 10) / 10).toFixed(1) + ' mi from ') + mineF.name;
        spot.hidden = false;
      });
    })();
    var NAMES = { kind: 'kind', ekind: 'event_kind', when: 'when', dkind: 'date_kind', plan: 'plan', type: 'program_type', rel: 'relation', hood: 'neighborhood', grade: 'grade', age: 'age', cost: 'cost', day: 'day', space: 'space', school: 'school' };
    wireBtn = function (b) {
      if (b.tagName !== 'BUTTON') return;
      b.addEventListener('click', function () {
        var f = b.getAttribute('data-f'), v = b.getAttribute('data-v');
        state[f] = v;
        if (f === 'plan' && v !== 'ALL') state.school = 'ALL';   // the family's own plans reach past its school's part of the city
        if (f === 'grade') store('pas-grade', v);
        if (f === 'age') store('pas-age', v);
        if (f === 'hood') keepHood(v);   // a list that starts from your neighborhood remembers it
        keepIt(f, v);
        apply();
        track({ event: 'pas_filter', filter_type: NAMES[f], filter_value: v, school: fSchool });
      });
    };
    fbtns.forEach(wireBtn);
    clear.addEventListener('click', function () {
      state = blank();
      terms = []; if (search) search.value = '';
      store('pas-grade', 'ALL'); store('pas-age', 'ALL');
      if (state.hood === 'ALL') keepHood('ALL');
      KEEP.forEach(function (f) { keepIt(f, 'ALL'); });
      apply();
    });
    if (search) {
      var searchTimer = null, missTimer = null;
      // A search that finds nothing on this list, filters or not, may be a program the site is missing (step P9e). Once the
      // typing has stopped, the words, the kind of list and the school's page go to the site, which counts them: nothing
      // about who. This device sends the same words once, so a count is about people and not about one person's tries; it
      // remembers a number made from them, not the words. Only a list marked data-leads does this.
      var missed = function (settled) {
        clearTimeout(missTimer);
        var from = fbar.getAttribute('data-leads'), words = search.value.replace(/\s+/g, ' ').trim().toLowerCase();
        if (!from || words.length < 3 || !noMatch || noMatch.hidden) return;
        if (!settled) { missTimer = setTimeout(function () { missed(true); }, 3000); return; }
        if (!hitApi || !window.fetch || navigator.webdriver || store('pas-edit') === '1') return;   // as hit() leaves out
        var mark = 5381, sent = [];
        for (var i = 0; i < words.length; i++) mark = (mark * 33 + words.charCodeAt(i)) >>> 0;
        try { sent = JSON.parse(store('pas-miss') || '[]'); } catch (e) { sent = []; }
        if (!Array.isArray(sent)) sent = [];
        if (sent.indexOf(mark) > -1) return;
        store('pas-miss', JSON.stringify(sent.concat(mark).slice(-60)));
        try { window.fetch(hitApi + '?action=search_miss', { method: 'POST', credentials: 'same-origin', keepalive: true, headers: { 'Content-Type': 'application/json', 'X-PAS': '1' }, body: JSON.stringify({ q: words, l: from, s: fSchool || '' }) }).catch(function () { /* counting never gets in the way */ }); } catch (e) { /* nor here */ }
      };
      if (fbar.hasAttribute('data-leads')) {
        search.addEventListener('change', function () { missed(true); });   // Enter, or leaving the box
        window.addEventListener('pagehide', function () { if (document.activeElement === search) missed(true); });
      }
      search.addEventListener('input', function () {
        terms = search.value.toLowerCase().split(/\s+/).filter(Boolean).map(function (w) {
          return new RegExp('(^|[^a-z0-9-])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));   // match from the start of a word
        });
        var found = apply();
        clearTimeout(searchTimer);   // report the search once typing pauses, not on every key
        var term = search.value.trim().toLowerCase();
        if (term.length >= 3) searchTimer = setTimeout(function () { track({ event: 'pas_search', search_term: term, results: found, school: fSchool }); }, 1200);
        missed(false);
      });
    }
    if (quick) {
      var siteBar = document.querySelector('.sitebar'), filtersEnd = document.querySelector('.picker') || fbar, footer = document.querySelector('.foot');
      var under = function () { return siteBar ? Math.max(0, siteBar.getBoundingClientRect().bottom) : 0; };
      var calm = function () { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; };
      var placeBar = function () {
        var top = under();
        var past = filtersEnd.getBoundingClientRect().bottom < top + 2;                       // the filters are out of sight above
        var inList = !footer || footer.getBoundingClientRect().top > top + 180;                // and the list is still on screen
        var typing = document.activeElement === quick.search;
        // Never pulled away from someone typing in it, unless they have scrolled back up past the filters: then the bar
        // goes rather than sit stuck over the page. What they typed is in the real search box already; if that box is
        // on screen their cursor moves to it, otherwise it just lets go.
        if (typing && !past) {
          var sr = search ? search.getBoundingClientRect() : null;
          if (sr && sr.top >= top && sr.bottom <= window.innerHeight) { try { search.focus({ preventScroll: true }); } catch (e) { search.focus(); } }
          else quick.search.blur();
          typing = false;
        }
        quick.bar.hidden = !(typing || (past && inList));
        // a page with a jump strip keeps it in view under the slim bar: the strip moves down by the bar's height
        var jw = document.querySelector('.pagenav') || document.querySelector('.jump-wrap');
        if (jw) jw.style.top = quick.bar.hidden ? '' : 'calc(var(--bar-h, 64px) + ' + quick.bar.offsetHeight + 'px)';
      };
      var waiting = false;
      var onMove = function () { if (waiting) return; waiting = true; (window.requestAnimationFrame || window.setTimeout)(function () { waiting = false; placeBar(); }, 16); };
      window.addEventListener('scroll', onMove, { passive: true });
      window.addEventListener('resize', onMove);
      placeBar();
      quick.go.addEventListener('click', function () {
        if (!isOpen()) setOpen(true);
        var y = window.pageYOffset + fbar.getBoundingClientRect().top - under() - 14;
        if (window.scrollTo) { try { window.scrollTo({ top: y, behavior: calm() ? 'auto' : 'smooth' }); } catch (e) { window.scrollTo(0, y); } }
        var firstBtn = fbar.querySelector('button');
        if (firstBtn && firstBtn.focus) { try { firstBtn.focus({ preventScroll: true }); } catch (e) { /* older browsers scroll; fine */ } }
        track({ event: 'pas_filter_open', school: fSchool });
      });
      quick.clear.addEventListener('click', function () { clear.click(); });
      if (quick.search) quick.search.addEventListener('blur', function () { window.setTimeout(placeBar, 60); });
      if (quick.search && search) {
        quick.search.addEventListener('input', function () {
          search.value = quick.search.value;
          var ev; try { ev = new Event('input', { bubbles: true }); } catch (e) { ev = document.createEvent('Event'); ev.initEvent('input', true, true); }
          search.dispatchEvent(ev);
          // keep what was found under the bar, not above it or off the bottom
          var first = null;
          for (var i = 0; i < items.length; i++) if (!items[i].hidden) { first = items[i]; break; }
          if (first) {
            var r = first.getBoundingClientRect(), edge = quick.bar.getBoundingClientRect().bottom + 12;
            if (r.top < edge - 4 || r.top > window.innerHeight * 0.6) window.scrollTo(0, window.pageYOffset + r.top - edge);
          }
        });
      }
    }
    // ----- the one question that makes a long list yours (focusCard in build.mjs) -----
    // The after-school list asks for the school; the day-camp, day-off, weekend and summer lists for where you live (a ZIP
    // code, or where you are, or your school), and put the closest first without hiding the rest: unanswered it asks, answered it is one line
    // saying what the list shows, with a way to change it. Answers are kept on this device; a school also goes to the
    // profile for someone who keeps it there. The ZIP code never leaves the browser.
    if (focusEl) (function () {
      var ask = focusEl.querySelector('.focus-ask'), onLine = focusEl.querySelector('.focus-on'), nameEl = focusEl.querySelector('.focus-name');
      var pick = focusEl.querySelector('.focus-pick'), change = focusEl.querySelector('.focus-change'), wide = focusEl.querySelector('.focus-wide'), note = focusEl.querySelector('.focus-say');
      var asking = false;
      var show = function (name) {
        var answered = !!name && !asking;
        ask.hidden = answered; onLine.hidden = !answered;
        focusEl.className = focusEl.className.replace(/ answered\b/g, '') + (answered ? ' answered' : '');
        if (answered) nameEl.textContent = name;
      };
      var reopen = function () { asking = true; focusPaint(); var f = focusEl.querySelector('select, input'); if (f && f.focus) f.focus(); };
      if (change) change.addEventListener('click', reopen);
      if (focusMode === 'school') {
        focusPaint = function () { var b = state.school !== 'ALL' ? findBtn('school', state.school) : null; show(b ? b.getAttribute('data-label') : ''); };
        all(pick, 'option').forEach(function (o) { if (o.value && !servesSchool(o.value)) o.parentNode.removeChild(o); });   // only schools this list has something for
        var mine0 = mySchool(); if (mine0) pick.value = mine0.id;
        pick.addEventListener('change', function () {
          var id = pick.value; if (!id) return;
          var name = pick.options[pick.selectedIndex].text;
          keepSchool(id, name);
          schoolRow({ id: id, name: name });
          state.school = id; asking = false; apply();
          track({ event: 'pas_focus', focus: 'school', how: 'pick' });
        });
        wide.addEventListener('click', function () { state.school = 'ALL'; asking = false; apply(); track({ event: 'pas_focus', focus: 'school', how: 'wide' }); });
      } else if (focusMode === 'hood') {
        var hoodBtns = fbtns.filter(function (b) { return b.getAttribute('data-f') === 'hood' && b.getAttribute('data-v') !== 'ALL'; });
        if (!hoodBtns.length) { focusEl.hidden = true; return; }
        hoodBtns.forEach(function (b) { var o = el('option', null, b.textContent); o.value = b.getAttribute('data-v'); pick.appendChild(o); });
        if (!q0.hood && store('pas-hood-wide:' + location.pathname) !== '1') { var have = hoodsSaved().filter(function (x) { return findBtn('hood', x); }); if (have.length) state.hood = have[0]; }
        focusPaint = function () { var b = state.hood !== 'ALL' ? findBtn('hood', state.hood) : null; show(b ? b.getAttribute('data-label') : ''); if (b) pick.value = state.hood; };
        pick.addEventListener('change', function () {
          if (!pick.value) return;
          state.hood = pick.value; keepHood(pick.value); asking = false; apply();
          track({ event: 'pas_focus', focus: 'neighborhood', how: 'pick' });
        });
        wide.addEventListener('click', function () { state.hood = 'ALL'; keepHood('ALL'); asking = false; apply(); track({ event: 'pas_focus', focus: 'neighborhood', how: 'wide' }); });
      } else if (focusMode === 'near') {
        if (!nearApi) { focusEl.hidden = true; return; }
        var lists = placeLists(focusEl);
        var zipIn = focusEl.querySelector('.focus-zip'), form = focusEl.querySelector('form'), meGo = focusEl.querySelector('.focus-me'), schoolGo = focusEl.querySelector('.focus-school');
        var usePlace = function (p, quiet) {
          if (note) note.textContent = '';
          keepPlace(p); asking = false;
          nearApi.set({ ll: p.ll, label: p.label, kind: p.kind }, p.kind === 'zip' ? 'Measured from the middle of the ZIP code, which stays on this device.' : 'Measured from the middle of the neighborhood.', quiet);
        };
        placePicker(zipIn, lists, function (p) { usePlace(p); });
        focusPaint = function () { var r = nearApi.ref(); show(r ? r.label : ''); };
        nearApi.onChange = function () { asking = false; focusPaint(); };
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var p = placeFrom(lists, zipIn.value);
          if (p.error) { if (note) note.textContent = p.error; return; }
          usePlace(p);
        });
        if (meGo) { if (nearApi.me && !nearApi.me.hidden) meGo.addEventListener('click', function () { nearApi.me.click(); }); else meGo.hidden = true; }
        if (schoolGo) { if (nearApi.school) { schoolGo.hidden = false; schoolGo.textContent = nearApi.school.textContent; schoolGo.addEventListener('click', function () { nearApi.school.click(); }); } else schoolGo.hidden = true; }
        wide.addEventListener('click', function () { forgetPlace(); nearApi.set(null); });
        var saved = savedPlace(lists), hoodAsked = q0.near ? lists.hoods.filter(function (r) { return r[0] === q0.near; })[0] : null;
        if (hoodAsked) {   // a link from a neighborhood's page: closest to it first, and what is saved on this device stays as it is
          nearAsked = hoodAsked[0];
          nearApi.set({ ll: [hoodAsked[2], hoodAsked[3]], label: hoodAsked[1], kind: 'hood', asked: true }, 'Measured from the middle of the neighborhood.', true);
        } else if (saved) { zipIn.value = saved.text; usePlace(saved, true); }
      }
      focusEl.hidden = false;
    })();
    // ----- the bulletin's month (step B1) -----
    // The same events as the list under it, with the same filters, on the month view My kids' calendar uses. A day with
    // events opens that day in the list. A cancelled one stays off it.
    var monthBox = document.querySelector('[data-ev-month]');
    if (monthBox) (function () {
      var KIND = {}; fbtns.forEach(function (b) { if (b.getAttribute('data-f') === 'ekind') KIND[b.getAttribute('data-v')] = b.getAttribute('data-label'); });
      var on = function () { return items.filter(function (it) { return !it.hidden && !it.classList.contains('ev-off'); }); };
      var months = [], at = '', open = '';
      var paint = function () {
        var list = on(), by = {};
        list.forEach(function (it) { var d = it.getAttribute('data-edate'); (by[d] = by[d] || []).push(it); });
        months = []; for (var y = +evNow.slice(0, 4), m = +evNow.slice(5, 7), i = 0; i < 5; i++) { months.push(y + '-' + ('0' + m).slice(-2)); m++; if (m > 12) { m = 1; y++; } }
        if (!at) { var first = Object.keys(by).sort()[0]; at = first && months.indexOf(first.slice(0, 7)) > -1 ? first.slice(0, 7) : months[0]; }
        calMonthView(monthBox, { month: at, months: months, today: evNow, caption: 'events from kids’ programs', off: function () { return false; },
          marks: function (iso) { return (by[iso] || []).map(function (it) { var h = it.querySelector('h3'), t = h && h.firstChild ? h.firstChild.textContent.trim() : ''; return { cls: 'cal-ev ek-' + it.getAttribute('data-ekind'), text: t, say: t + (KIND[it.getAttribute('data-ekind')] ? ', ' + KIND[it.getAttribute('data-ekind')].toLowerCase() : '') }; }); },
          onMonth: function (m) { at = m; paint(); },
          onDay: function (iso) {
            open = iso; calPick(monthBox, iso);
            var t = document.getElementById('day-' + iso) || (by[iso] && by[iso][0]);
            if (t && t.scrollIntoView) t.scrollIntoView({ behavior: window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
          } });
        if (open) calPick(monthBox, open);
      };
      monthPaint = paint;
    })();
    window.pasEvents = function () { apply(); };   // the claimed request marks what changed: count and draw again
    apply();
    var pressedGrade = document.querySelector('.gbtn[aria-pressed="true"]');
    if (pressedGrade && pressedGrade.scrollIntoView && state.grade !== 'ALL') pressedGrade.scrollIntoView({ block: 'nearest', inline: 'center' });
  }

  // ----- school page: add to roster -----
  var page = document.querySelector('[data-school-page]');
  if (!page) return;
  var school = page.getAttribute('data-school-page');
  store('pas-school', school);
  all(document, '[data-my-school]').forEach(function (btn) {
    var id = btn.getAttribute('data-my-school'), name = btn.getAttribute('data-name'), note = document.querySelector('[data-my-school-note]');
    var panel = btn.closest ? btn.closest('[data-mine]') : null, head = panel ? panel.querySelector('[data-mine-h]') : null, offHead = head ? head.textContent : '';
    var paint = function () {
      var m = mySchool(), on = !!m && m.id === id;
      btn.setAttribute('aria-pressed', String(on));
      btn.textContent = on ? 'Saved as your school' : m ? 'Make ' + name + ' your school' : 'Save as my school';
      if (note) note.textContent = on ? 'Saved on this device. The home page, lists and your roster now start from ' + name + '. Tap again to undo.' : '';
      if (panel) panel.className = panel.className.replace(/ on\b/g, '') + (on ? ' on' : '');
      if (head) head.textContent = on ? head.getAttribute('data-on') || offHead : offHead;
    };
    btn.addEventListener('click', function () {
      var m = mySchool();
      var on = !(m && m.id === id);
      keepSchool(on ? id : '', name, function (inProfile) { if (inProfile && note && on) note.textContent = 'Saved on this device and in your profile. The home page, lists and your roster now start from ' + name + '. Tap again to undo.'; });
      paint();
    });
    paint();
  });

  // Add to roster: pick the days for a program, for one child, on their current or upcoming roster, with an optional class.
  var refreshers = [];
  all(page, '.prog').forEach(function (card) {
    var toggle = card.querySelector('[data-board-toggle]');
    var panel = card.querySelector('.days');
    if (!toggle || !panel) return;
    var kidRow = panel.querySelector('.kid-row');
    var key = card.id + '.' + school;
    var cardDays = card.getAttribute('data-days'), cardOfferDays = null;
    cardDays = cardDays && cardDays !== '*' ? cardDays.split(' ') : null;
    try { cardOfferDays = JSON.parse(card.getAttribute('data-offer-days') || 'null'); } catch (e) { cardOfferDays = null; }
    var warnLine = el('span', 'day-warn');
    warnLine.hidden = true;
    panel.appendChild(warnLine);
    var pending = '';   // a class chosen before any day is picked
    var currentClass = function (b) {   // null: not on the roster. false: different classes on different days.
      var found = null;
      for (var i = 0; i < DAYS.length; i++) {
        var at = findEntry(b.days[DAYS[i][0]], key);
        if (at < 0) continue;
        var n = entryNote(b.days[DAYS[i][0]][at]);
        if (found === null) found = n; else if (found !== n) return false;
      }
      return found;
    };
    var show = function () {
      var r = loadRosters(), kid = r.kids[r.kid], b = kid[r.active], on = [], onDays = [];
      all(panel, '.day').forEach(function (btn) {
        var has = findEntry(b.days[btn.getAttribute('data-day')], key) > -1;
        btn.setAttribute('aria-pressed', String(has));
        if (has) { on.push(btn.textContent); onDays.push(btn.getAttribute('data-day')); }
      });
      var cls = currentClass(b);
      var mixed = cls === false;
      if (cls === null) cls = pending;
      if (mixed) cls = '';
      var warn = dayWarning(cardDays, cardOfferDays, cls, onDays);   // a day picked that the listing doesn't show
      warnLine.textContent = warn; warnLine.hidden = !warn;
      all(panel, '.cl').forEach(function (c) { c.setAttribute('aria-pressed', String(c.getAttribute('data-class') === cls)); });
      all(panel, '.wb').forEach(function (w) { w.setAttribute('aria-pressed', String(w.getAttribute('data-board') === r.active)); });
      if (kidRow) {   // with more than one child, choose whose roster this goes on
        kidRow.textContent = '';
        kidRow.hidden = r.kids.length < 2;
        if (r.kids.length > 1) {
          kidRow.appendChild(el('span', 'hint', 'Whose roster?'));
          r.kids.forEach(function (k, i) {
            var btn = el('button', 'kd', kidLabel(k, i));
            btn.type = 'button';
            btn.setAttribute('data-kid', String(i));
            btn.setAttribute('aria-pressed', String(i === r.kid));
            kidRow.appendChild(btn);
          });
        }
      }
      var whose = r.kids.length > 1 ? possessive(kidLabel(kid, r.kid)) : kid.name ? possessive(kid.name) : 'your';
      if (!mayPlan()) { toggle.textContent = 'Add to roster'; toggle.className = 'btn needs-js'; return; }
      toggle.textContent = on.length
        ? 'On ' + whose + ' ' + (r.active === 'next' ? 'upcoming' : 'current') + ' roster: ' + on.join(', ') + (mixed ? ' (different classes)' : cls ? ' (' + cls + ')' : '')
        : r.kids.length > 1 ? 'Add to ' + whose + ' roster' : 'Add to roster';
      toggle.className = 'btn needs-js' + (on.length ? ' on' : '');
    };
    refreshers.push(show);
    toggle.addEventListener('click', function () {
      if (!mayPlan()) {   // the week builder needs an account: say so here, and remember what they meant to add
        var ask = card.querySelector('.acct-mini');
        if (!ask) {
          var boardLink = panel.querySelector('a[href*="board/"]'), bh = boardLink ? boardLink.getAttribute('href') : '../board/';
          var root = bh.replace(/board\/.*$/, ''), index = /index\.html$/.test(bh) ? 'index.html' : '';
          ask = el('div', 'acct-mini');
          ask.appendChild(el('p', null, 'Building a week needs a free account. There’s no password: we email you a code, or you use Google.'));
          var acts = el('div', 'actions'), mk = el('a', 'btn primary', 'Create a free account'), li = el('a', 'btn', 'Log in');
          mk.href = root + 'register/' + index + '?next=board'; li.href = root + 'account/' + index + '?next=board';
          var later = function () { try { wantLater(new URL(root + 'board/' + index, location.href).pathname, '?add=' + encodeURIComponent(card.id) + '&school=' + encodeURIComponent(school)); } catch (e) { /* an old browser: they land on the builder without it */ } };
          mk.addEventListener('click', later); li.addEventListener('click', later);
          acts.appendChild(mk); acts.appendChild(li); ask.appendChild(acts);
          panel.parentNode.insertBefore(ask, panel);
          track({ event: 'pas_account_ask', place: 'add_to_roster' });
        } else ask.hidden = !ask.hidden;
        toggle.setAttribute('aria-expanded', String(!ask.hidden));
        return;
      }
      panel.hidden = !panel.hidden;
      toggle.setAttribute('aria-expanded', String(!panel.hidden));
    });
    panel.addEventListener('click', function (e) {
      var target = e.target.closest ? e.target.closest('.day, .wb, .cl, .kd') : null;
      if (!target) return;
      var r = loadRosters(), b = activeBoard();
      if (target.className.indexOf('kd') > -1) {
        r.kid = Number(target.getAttribute('data-kid')) || 0;
        pending = '';
        saveRosters();
        refreshers.forEach(function (f) { f(); });
        var again = panel.querySelector('.kd[aria-pressed="true"]');   // the row was rebuilt: keep the keyboard where it was
        if (again) again.focus();
        return;
      }
      if (target.className.indexOf('wb') > -1) {
        r.active = target.getAttribute('data-board');
        saveRosters();
        refreshers.forEach(function (f) { f(); });
        return;
      }
      if (target.className.indexOf('cl') > -1) {   // set or clear the class on every day this program is on
        var had = currentClass(b);
        var chosen = target.getAttribute('data-class');
        pending = (had === null ? pending : had || '') === chosen ? '' : chosen;
        DAYS.forEach(function (d) { var at = findEntry(b.days[d[0]], key); if (at > -1) b.days[d[0]][at] = makeEntry(key, pending); });
        saveRosters();
        show();
        return;
      }
      var day = target.getAttribute('data-day'), i = findEntry(b.days[day], key);
      var full0 = DAYS.every(function (d) { return b.days[d[0]].length > 0; });
      if (i > -1) b.days[day].splice(i, 1);
      else {
        var cls = currentClass(b);
        b.days[day].push(makeEntry(key, cls === null ? pending : cls || ''));
        track({ event: 'pas_board_add', program_id: card.id, school: school, day: day, board: r.active === 'next' ? 'upcoming' : 'current', children: r.kids.length });
        hit('p:' + card.id, 'plan');
      }
      saveRosters();
      show();
      if (!full0 && DAYS.every(function (d) { return b.days[d[0]].length > 0; })) cheer('week', 'week-' + r.kid + '|' + r.active, 'You planned the whole week.');
    });
    show();
  });
})();
