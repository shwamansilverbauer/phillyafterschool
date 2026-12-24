// The share kit (step P9b; docs/pages.md, "The share kit"): "Send to other parents at your school" on every school's
// page and on its share page, the messages there to copy, the half-page flyer, and the question asked once after a school is saved and
// once after a plan is finished. Loaded only by the pages that have one of those, and only while "shareKit" is on
// (kitScript() in build.mjs), after site.js, which says when a school was saved ("pas-school") or Eddie came out
// ("pas-cheer"). What is sent is the message and a school's public address, tagged with how it was shared and the
// school's id: never a plan, a name or anything else about a parent or a child.
(function () {
  'use strict';
  var me = document.currentScript, SITE = (me && me.getAttribute('data-site')) || '', MSG = (me && me.getAttribute('data-msg')) || '';
  if (!SITE) return;
  // The button's words and the link's, as they read now on /edit/ (KIT_SEND, KIT_MORE in build.mjs), and where this copy
  // of the site starts, for the link to a school's share page.
  var SEND = me.getAttribute('data-send'), MORE = me.getAttribute('data-more'), ROOT = me.src.replace(/assets\/share-kit\.js.*$/, ''), END = me.getAttribute('data-end') || '';
  var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  var all = function (sel, root) { return [].slice.call((root || document).querySelectorAll(sel)); };
  var read = function (k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } };
  var keep = function (k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* storage blocked: it may ask again */ } };
  // Which way it was shared and where the button was: never the school, and nothing about who.
  var heard = function (method, place) { (window.dataLayer = window.dataLayer || []).push({ event: 'pas_share', method: method, place: place }); };

  // ----- sending and copying -----
  var linkOf = function (id) { return SITE + '/' + id + '/?utm_source=group&utm_campaign=' + id; };
  var wordsOf = function (name) { return MSG.replace(/\{school\}/g, name); };
  // done(true) once the text is on the clipboard, done(false) when this browser won't have it.
  var copy = function (text, done) {
    var old = function () {
      var ta = el('textarea'), ok = false, was = document.activeElement;
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta); if (was && was.focus) was.focus();
      done(ok);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, old); else old();
  };
  // The phone's own share sheet, with the words and the link apart so a chat app draws the link's picture. Where there
  // is none (most computers), or it won't open, the words and the link are copied.
  var send = function (id, name, place, say) {
    var words = wordsOf(name), url = linkOf(id), text = words ? words + ' ' + url : url;
    var paste = function () {
      copy(text, function (ok) {
        if (ok) heard('copy', place);
        say(ok ? 'Copied. Paste it into a message to other parents.' : 'This browser wouldn’t copy it. Here it is to copy by hand: ' + text);
      });
    };
    if (!navigator.share) { paste(); return; }
    var sheet; try { sheet = navigator.share(words ? { text: words, url: url } : { url: url }); } catch (e) { paste(); return; }
    sheet.then(function () { heard('sheet', place); say('Sent. Thank you for passing it on.'); }, function (e) { if (!e || e.name !== 'AbortError') paste(); });   // closed without sending: nothing to say
  };
  // The line a button's answer goes in: the nearest one after it in its own box.
  var sayNear = function (btn) {
    var box = btn.closest('.kit-ask, .kit-card, .kit-after, section, .hero'), p = box && box.querySelector('[data-kit-say]');
    return function (text) { if (p) p.textContent = text; };
  };
  var sendButton = function (id, name, place, cls, say) {
    var b = el('button', cls, SEND); b.type = 'button';
    b.addEventListener('click', function () { send(id, name, place, say); });
    return b;
  };
  // "or get materials to share", after the button: the school's share page, with the flyer and the messages to paste.
  var moreLink = function (id) { var a = el('a', null, MORE); a.href = ROOT + id + '/share/' + END; return a; };
  all('[data-kit-send]').forEach(function (b) {
    b.addEventListener('click', function () { send(b.getAttribute('data-school'), b.getAttribute('data-name'), b.getAttribute('data-kit-send'), sayNear(b)); });
  });
  // A message on the share page: what is copied is what is shown, a paragraph at a time.
  all('[data-kit-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var card = b.closest('.kit-card'), msg = card.querySelector('[data-kit-msg]'), say = sayNear(b);
      copy(all('p', msg).map(function (p) { return p.textContent.replace(/\s+/g, ' ').trim(); }).filter(Boolean).join('\n\n'), function (ok) {
        if (ok) { heard('copy_' + b.getAttribute('data-kit-copy'), 'kit'); say('Copied. Paste it where you want it.'); return; }
        var r = document.createRange(), s = window.getSelection(); r.selectNodeContents(msg); s.removeAllRanges(); s.addRange(r);
        say('This browser wouldn’t copy it. The message is selected: copy it from the box.');
      });
    });
  });

  // ----- the two questions -----
  // Right after a school is saved: one line in the box that saved it, there until the page is left or the school is
  // taken off again. Nothing is asked of a parent whose school was saved before they came.
  document.addEventListener('pas-school', function (e) {
    all('.kit-after').forEach(function (x) { x.parentNode.removeChild(x); });
    var s = e.detail; if (!s || !s.id || !s.name) return;
    var host = document.querySelector('[data-mine]');
    if (host) { var b = host.querySelector('[data-my-school]'); if (!b || b.getAttribute('data-my-school') !== s.id) host = null; }
    if (!host) host = document.querySelector('.focus[data-focus="school"], #board-focus');
    if (!host) return;
    var box = el('div', 'kit-after'), line = el('p', null, 'Know another ' + s.name + ' parent?'), said = el('p', 'hint'); said.setAttribute('data-kit-say', ''); said.setAttribute('aria-live', 'polite');
    box.appendChild(line); box.appendChild(sendButton(s.id, s.name, 'saved', 'btn', function (t) { said.textContent = t; })); box.appendChild(moreLink(s.id)); box.appendChild(said);
    host.appendChild(box);
  });
  // After a plan is finished (a week, a month or the year of days off, the summer), once Eddie has gone: a small card
  // along the bottom, for a family with a school saved. Once a visit, and never again on this device after "No thanks"
  // or once it has been sent, or the share page opened, from here. It waits for the home-screen card, so there is never one on top of the other.
  var asked = false;
  var mySchool = function () { try { var m = JSON.parse(read('pas-my-school') || 'null'); return m && /^[a-z0-9-]+$/.test(m.id || '') && typeof m.name === 'string' ? { id: m.id, name: m.name.slice(0, 60) } : null; } catch (e) { return null; } };
  document.addEventListener('pas-cheer', function () {
    var s = mySchool();
    if (asked || !s || read('pas-kit') === 'off') return;
    asked = true;
    var show = function () {
      var card = el('aside', 'homecard kit-plan'), inner = el('div', 'homecard-in'), words = el('div', 'homecard-words'), h = el('p', 'homecard-h', 'Know another ' + s.name + ' parent with a year to plan?');
      card.id = 'kit-plan'; h.id = 'kit-plan-h'; card.setAttribute('aria-labelledby', h.id);
      words.appendChild(h);
      words.appendChild(el('p', 'homecard-p', 'Send them ' + s.name + '’s page. Only the page is sent, nothing from your plan.'));
      var acts = el('p', 'homecard-acts'), said = el('p', 'homecard-p'); said.setAttribute('aria-live', 'polite');
      var close = function () { if (card.parentNode) card.parentNode.removeChild(card); };
      acts.appendChild(sendButton(s.id, s.name, 'planned', 'btn primary', function (t) { said.textContent = t; keep('pas-kit', 'off'); }));
      var more = moreLink(s.id); more.addEventListener('click', function () { keep('pas-kit', 'off'); }); acts.appendChild(more);
      var no = el('button', 'clear', 'No thanks'); no.type = 'button'; no.addEventListener('click', function () { keep('pas-kit', 'off'); close(); }); acts.appendChild(no);
      words.appendChild(acts); words.appendChild(said); inner.appendChild(words);
      var x = el('button', 'homecard-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.addEventListener('click', close); inner.appendChild(x);
      card.appendChild(inner); document.body.appendChild(card);
    };
    var wait = window.setInterval(function () {
      if (document.querySelector('.cheer') || document.getElementById('homecard')) return;
      window.clearInterval(wait); show();
    }, 400);
  });

  // ----- the share page: the flyer, and the link's picture -----
  var kit = document.querySelector('[data-kit-page]');
  if (!kit) return;
  // The link's picture is drawn when the site publishes. A copy without it (staging, a build on a desk) leaves the part out.
  var part = kit.querySelector('[data-kit-picture]'), pic = part && part.querySelector('img');
  if (pic) {
    var noPic = function () { part.hidden = true; };
    if (pic.complete && !pic.naturalWidth && pic.currentSrc) noPic(); else pic.addEventListener('error', noPic);
    pic.loading = 'eager';
    var save = part.querySelector('a[download]'); if (save) save.addEventListener('click', function () { heard('picture', 'kit'); });
  }
  // The flyer: half a letter page (5.5 by 8.5 inches at 300 dots an inch), drawn here like the premium listing's
  // (flyer() in groups.js) with the site's own code maker (assets/qr.js), and a letter sheet on its side with two.
  var W = 1650, H = 2550, slot = kit.querySelector('[data-kit-flyer]'), one = null;
  var buttons = all('[data-kit-save]', kit), flyerSay = sayNear(buttons[0]), id = kit.getAttribute('data-school'), name = kit.getAttribute('data-name');
  var draw = function (rows, logo) {
    var cv = el('canvas', 'kit-flyer-pic'), x = cv.getContext('2d');
    cv.width = W; cv.height = H; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'A flyer for ' + name + ' parents, with a code that opens ' + name + '’s page');
    var TITLE = '"Luckiest Guy","Arial Black",Impact,sans-serif', NAME = '"Figtree","Arial Black",Arial,sans-serif', BODY = '"Atkinson Hyperlegible","Segoe UI",system-ui,sans-serif', NAVY = '#0B2140';
    var lines = function (text, max) { var out = [], line = ''; text.split(/ +/).forEach(function (w) { var t = line ? line + ' ' + w : w; if (line && x.measureText(t).width > max) { out.push(line); line = w; } else line = t; }); if (line) out.push(line); return out; };
    // text set as large as fits in `most` lines `max` wide, its lines about as long as each other; gives the lines and the size
    var fit = function (text, font, size, min, max, most) { for (;;) { x.font = font.replace('SIZE', size); var l = lines(text, max); if (size <= min || (l.length <= most && l.every(function (t) { return x.measureText(t).width <= max; }))) { for (var w = max - 20; w > 200; w -= 20) { var b = lines(text, w); if (b.length > l.length || b.some(function (t) { return x.measureText(t).width > w; })) break; l = b; } return { l: l, size: size }; } size -= 4; } };
    x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#96C9FF'; x.fillRect(0, 0, W, 990);
    var lh = 220, lw = logo ? Math.round(logo.naturalWidth * lh / logo.naturalHeight) : 0;
    x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = NAVY;
    if (logo) x.drawImage(logo, Math.round((W - lw) / 2), 85, lw, lh);
    else { x.font = '800 100px ' + NAME; x.fillText('Philly After School', W / 2, 230); }
    var head = fit(kit.getAttribute('data-head').toUpperCase().replace(/WHAT NOW/, 'WHAT\u00a0NOW'), '400 SIZEpx ' + TITLE, 168, 84, W - 220, 3), step = Math.round(head.size * 1.04);
    var y = 375 + Math.round((555 - step * head.l.length) / 2) + Math.round(head.size * .84);
    head.l.forEach(function (t, i) { x.fillText(t, W / 2, y + i * step); });
    var line = fit(kit.getAttribute('data-line'), '400 SIZEpx ' + BODY, 62, 42, W - 260, 3), down = Math.round(line.size * 1.3);
    line.l.forEach(function (t, i) { x.fillText(t, W / 2, 1185 - Math.round((line.l.length - 1) * down / 2) + Math.round(line.size * .35) + i * down); });   // centered between the sky and the code
    // the code, on white with room around it
    var n = rows.length, cell = Math.floor(670 / n), size = cell * n, qx = Math.round((W - size) / 2), box = size + cell * 8, qy = 1350 + cell * 4;
    x.strokeStyle = '#F3C613'; x.lineWidth = 16; x.strokeRect(qx - cell * 4, qy - cell * 4, box, box);
    x.fillStyle = '#000000';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (rows[r].charAt(c) === '1') x.fillRect(qx + c * cell, qy + r * cell, cell, cell);
    // the foot: what to do, the address for anyone typing it, and whose it is
    x.fillStyle = '#0A3566'; x.fillRect(0, H - 240, W, 240);
    x.fillStyle = NAVY;
    var ask = 'Point your phone’s camera at the code'; fit(ask, '800 SIZEpx ' + NAME, 62, 40, W - 200, 1); x.fillText(ask, W / 2, Math.round((1350 + box + H - 240) / 2) + 22);
    x.fillStyle = '#FFFFFF'; fit(SITE.replace(/^https?:\/\//, '') + '/' + id, '700 SIZEpx ' + BODY, 72, 36, W - 160, 1); x.fillText(SITE.replace(/^https?:\/\//, '') + '/' + id, W / 2, H - 135);
    x.fillStyle = '#CFE3FB'; x.font = '400 40px ' + BODY; x.fillText('Free for families. Run by two Philly parents, not by the School District.', W / 2, H - 58);
    return cv;
  };
  var sheet = function () {   // letter, on its side: two flyers and a faint line to cut along
    var cv = el('canvas'), x = cv.getContext('2d'); cv.width = W * 2; cv.height = H;
    x.drawImage(one, 0, 0); x.drawImage(one, W, 0);
    x.strokeStyle = '#9AA9BD'; x.lineWidth = 3; x.setLineDash([24, 24]); x.beginPath(); x.moveTo(W, 0); x.lineTo(W, H); x.stroke();
    return cv;
  };
  var fail = function () { flyerSay('The flyer couldn’t be drawn here. Reload the page, or try another browser.'); };
  buttons.forEach(function (b) {
    b.addEventListener('click', function () {
      var two = b.getAttribute('data-kit-save') === 'two';
      if (!one) return;
      try {
        (two ? sheet() : one).toBlob(function (blob) {
          if (!blob) { fail(); return; }
          var a = el('a'); a.href = URL.createObjectURL(blob); a.download = id + (two ? '-flyers-two-to-a-sheet.png' : '-flyer.png');
          document.body.appendChild(a); a.click(); document.body.removeChild(a); window.setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
          heard(two ? 'flyer_sheet' : 'flyer', 'kit');
          flyerSay(two ? 'Saved. Print it on letter paper turned sideways, then cut down the middle.' : 'Saved. It’s half a letter page.');
        }, 'image/png');
      } catch (e) { fail(); }
    });
  });
  var ready = function () {
    var rows = window.pasQR ? window.pasQR(kit.getAttribute('data-code')) : null; if (!rows) { fail(); return; }
    var go = function (logo) { try { one = draw(rows, logo); slot.textContent = ''; slot.appendChild(one); buttons.forEach(function (b) { b.disabled = false; }); } catch (e) { fail(); } };
    // the three typefaces first: a canvas drawn before they arrive keeps the wrong ones
    var faces = document.fonts && document.fonts.load ? Promise.all(['400 90px "Luckiest Guy"', '800 60px "Figtree"', '400 60px "Atkinson Hyperlegible"', '700 60px "Atkinson Hyperlegible"'].map(function (f) { return document.fonts.load(f); })) : Promise.resolve();
    var logo = new Image(), then = function (l) { faces.then(function () { go(l); }, function () { go(l); }); };
    logo.onload = function () { then(logo); }; logo.onerror = function () { then(null); }; logo.src = kit.getAttribute('data-logo');
  };
  var sc = document.createElement('script'); sc.src = kit.getAttribute('data-qr'); sc.onload = ready; sc.onerror = fail; document.head.appendChild(sc);
})();
