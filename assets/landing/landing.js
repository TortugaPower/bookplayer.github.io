/* BookPlayer landing: the platform and GitHub menus, and the "Now playing" chapter bar. */
(function () {
  'use strict';

  // Desktop download. It redirects to the right file by user agent, so it's the button's link on Mac and
  // Linux until a platform is picked in the menu. Empty brings back the "Coming soon" button.
  var DESKTOP_URL = 'https://download.bookplayer.app/desktop';
  // Where each platform's download is, once it's picked in the menu. Windows is through the Microsoft
  // Store, so the button always links there for Windows, picked or not. `mode=direct` opens the Store app
  // on Windows; without the app, or on another computer, it's the Store's web page.
  var DESKTOP_FILES = {
    mac: DESKTOP_URL + '/BookPlayer.dmg',
    windows: 'https://apps.microsoft.com/detail/9nqjvd09jmps?mode=direct',
    linux: DESKTOP_URL + '/BookPlayer.AppImage'
  };
  // Platforms not released yet: the button shows "Coming soon" and doesn't link anywhere.
  // Remove one from here once its build is out.
  var COMING_SOON = {};

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var narrow = window.matchMedia('(max-width: 699.98px)');

  /* ---------- Desktop download ---------- */
  if (DESKTOP_URL) {
    var main = document.getElementById('desktop-download');
    var link = document.createElement('a');
    link.className = main.className;
    link.id = main.id;
    link.href = DESKTOP_URL;
    while (main.firstChild) link.appendChild(main.firstChild);
    main.replaceWith(link);

    // The phone hero says which computers have it. Plain text, not a link: on a phone, the download
    // address sends visitors to the app stores.
    document.getElementById('desktop-soon').innerHTML = '<b>Mac, Windows and Linux</b> on your computer';
  }

  /* ---------- Dropdowns: the platform menu and the GitHub menu ---------- */
  // Opens and closes `list` from `toggle`. Clicking outside `box`, Escape, or tabbing out of `box` closes it,
  // so an open menu never sits over the links after it. Returns the setter.
  function dropdown(box, toggle, list) {
    function set(open) {
      list.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
    }
    toggle.addEventListener('click', function () { set(list.hidden); });
    document.addEventListener('click', function (e) {
      if (!list.hidden && !box.contains(e.target)) set(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !list.hidden) { set(false); toggle.focus(); }
    });
    box.addEventListener('focusout', function (e) {
      if (!list.hidden && e.relatedTarget && !box.contains(e.relatedTarget)) set(false);
    });
    return set;
  }

  /* ---------- GitHub menu: one entry per app repository ---------- */
  var gh = document.querySelector('.gh-menu');
  dropdown(gh, gh.querySelector('.nav-gh'), gh.querySelector('.gh-list'));

  /* ---------- Platform menu: the computer you're on first ---------- */
  var split = document.querySelector('[data-platforms]');
  var toggle = split.querySelector('.split-toggle');
  var menu = split.querySelector('.platforms');
  var label = split.querySelector('[data-platform-label]');
  var picks = menu.querySelectorAll('[data-platform]');
  var download = document.getElementById('desktop-download');
  var soonPill = download.querySelector('.soon');

  function detectPlatform() {
    var ua = navigator.userAgent || '';
    if (/Windows/i.test(ua)) return 'windows';
    if (/Linux/i.test(ua) && !/Android/i.test(ua)) return 'linux';
    return 'mac';
  }

  // `picked` is true when the visitor chose it in the menu; then the button links to that platform's file.
  function setPlatform(id, picked) {
    picks.forEach(function (b) {
      var on = b.getAttribute('data-platform') === id;
      if (on) { b.setAttribute('aria-current', 'true'); label.textContent = b.firstElementChild.textContent; }
      else b.removeAttribute('aria-current');
    });
    if (DESKTOP_URL) {
      var soon = !!COMING_SOON[id];
      if (soon) {
        // No href, so it isn't a link; tabindex and role keep it reachable and announced as unavailable.
        download.removeAttribute('href');
        download.setAttribute('aria-disabled', 'true');
        download.setAttribute('role', 'link');
        download.tabIndex = 0;
      } else {
        download.href = picked || id === 'windows' ? DESKTOP_FILES[id] : DESKTOP_URL;
        // The Store is a web page, so it opens in a new tab and this one stays open. The files
        // download from this tab, which doesn't leave the page.
        if (id === 'windows') { download.target = '_blank'; download.rel = 'noopener'; }
        else { download.removeAttribute('target'); download.removeAttribute('rel'); }
        download.removeAttribute('aria-disabled');
        download.removeAttribute('role');
        download.removeAttribute('tabindex');
      }
      soonPill.hidden = !soon;
    }
  }

  var setMenu = dropdown(split, toggle, menu);
  setPlatform(detectPlatform());
  picks.forEach(function (b) {
    b.addEventListener('click', function () {
      setPlatform(b.getAttribute('data-platform'), true);
      setMenu(false);
      toggle.focus();
    });
  });

  /* ---------- Now playing ---------- */
  var ids = ['features', 'collection', 'community', 'support'];
  var titles = ['A wonderful player for your audiobooks', 'Your listening experience', 'Manage your collection', 'Community', 'Support'];
  var sections = ids.map(function (id) { return document.getElementById(id); });
  var bar = document.querySelector('.np');
  var num = bar.querySelector('.np-num');
  var name = bar.querySelector('.np-name');
  var pct = bar.querySelector('.np-pct');
  var fill = bar.querySelector('.np-fill');
  var track = bar.querySelector('.np-track');
  var marks = ids.map(function () {
    var m = document.createElement('span');
    m.className = 'np-mark';
    m.setAttribute('aria-hidden', 'true');
    track.appendChild(m);
    return m;
  });
  var chapter = -1;
  var frame = 0;

  /** Where each chapter starts, from the top of the page. */
  function starts() {
    var y = window.pageYOffset;
    return sections.map(function (s) { return s.getBoundingClientRect().top + y; });
  }

  function render() {
    frame = 0;
    var y = window.pageYOffset;
    var h = window.innerHeight;
    var max = root.scrollHeight - h;
    var progress = max > 0 ? Math.min(Math.max(y / max, 0), 1) : 0;
    var tops = starts();
    // A chapter starts once its top passes the middle of the window.
    var current = 0;
    tops.forEach(function (top, i) { if (top - h / 2 <= y) current = i + 1; });

    fill.style.width = (progress * 100).toFixed(2) + '%';
    pct.textContent = Math.round(progress * 100) + '%';
    // Each mark sits where its chapter starts (top at mid-window), so the fill reaches it as the label changes.
    marks.forEach(function (m, i) {
      var at = max > 0 ? Math.min(Math.max((tops[i] - h / 2) / max, 0), 1) : 0;
      m.style.left = (at * 100).toFixed(2) + '%';
    });
    var text = current === 0 ? 'Prologue' : (narrow.matches ? 'Ch. ' : 'Chapter ') + current;
    if (current !== chapter || num.textContent !== text) {
      chapter = current;
      num.textContent = text;
      name.textContent = titles[current];
      bar.classList.toggle('is-on', current >= 1);
    }
  }

  function schedule() { if (!frame) frame = requestAnimationFrame(render); }

  function go(step) {
    var target = Math.max(0, Math.min(ids.length, Math.max(chapter, 0) + step));
    var top = [0].concat(starts())[target];
    // Next on the last chapter goes to the end of the page, not back up to where that chapter starts.
    if (step > 0 && target === chapter) top = root.scrollHeight - window.innerHeight;
    window.scrollTo({ top: top, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  }

  // Browsers only scroll a focused link into view when it's off-screen, so one that lands
  // behind the fixed bar while tabbing stays hidden. Scroll until it clears the bar; the
  // timeout lets the browser's own focus scroll start first, so this one wins.
  document.addEventListener('focusin', function (e) {
    if (!bar.classList.contains('is-on') || bar.contains(e.target)) return;
    var need = e.target.getBoundingClientRect().bottom + window.pageYOffset - bar.getBoundingClientRect().top + 16;
    setTimeout(function () { if (window.pageYOffset < need) window.scrollTo({ top: need }); }, 0);
  });

  bar.querySelector('.np-prev').addEventListener('click', function () { go(-1); });
  bar.querySelector('.np-next').addEventListener('click', function () { go(1); });
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  window.addEventListener('load', schedule);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
  render();
})();
