// tuvl privacy choices, notice version 1. One file, shared by the tuvl sites: change it in every copy.
//
//   <script src="consent.js" data-ga="G-XXXX" data-site="portal" data-notes="docs"></script>
//
// Google Analytics is not requested, and no analytics cookie exists, until the visitor accepts.
// Any element with data-privacy-choices opens the settings.
(function () {
  'use strict';
  var script = document.currentScript;
  var GA = script.getAttribute('data-ga') || '';
  var SITE = script.getAttribute('data-site') || '';
  var NOTES = (script.getAttribute('data-notes') || '').split(/\s+/);
  var POLICY = script.getAttribute('data-policy') || 'https://tuvl.io/privacy/';
  var KEY = 'tuvl.consent';
  var FLASH = 'tuvl.consent.flash';
  var VERSION = 1;
  var LIFETIME = 183 * 24 * 3600 * 1000; // six months, then the visitor is asked again
  var gpc = navigator.globalPrivacyControl === true;
  var memory = null; // used when storage is blocked
  var loaded = false;
  var listeners = [];
  var banner = null;
  var panel = null;

  function read() {
    var value = memory;
    try { value = JSON.parse(localStorage.getItem(KEY)) || memory; } catch (e) { /* blocked storage */ }
    if (!value || value.v !== VERSION || !(Date.now() - value.at < LIFETIME)) return null;
    return value;
  }
  function write(analytics) {
    memory = { v: VERSION, analytics: analytics, at: Date.now() };
    try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch (e) { /* kept for this page only */ }
  }
  function allowed() {
    var choice = read();
    return !gpc && !!choice && choice.analytics === true;
  }
  function state() {
    return { analytics: allowed(), decided: gpc || !!read() };
  }

  function removeAnalyticsCookies() {
    var parts = location.hostname.split('.');
    var domains = [''];
    for (var i = 0; i < parts.length - 1; i++) domains.push(parts.slice(i).join('.'), '.' + parts.slice(i).join('.'));
    document.cookie.split(';').forEach(function (pair) {
      var name = pair.split('=')[0].trim();
      if (!/^(_ga|_gid|_gat|_gcl)/.test(name)) return;
      domains.forEach(function (domain) {
        document.cookie = name + '=; Max-Age=0; path=/' + (domain ? '; domain=' + domain : '');
      });
    });
  }

  function loadAnalytics() {
    if (loaded || !GA || !allowed()) return;
    loaded = true;
    window['ga-disable-' + GA] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    var defaults = Object.assign({}, SITE ? { site_id: SITE } : {}, window.tuvlAnalyticsDefaults || {});
    window.gtag('set', defaults);
    // no advertising use: Google Signals and ad personalisation stay off
    window.gtag('config', GA, { allow_google_signals: false, allow_ad_personalization_signals: false });
    var tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA);
    document.head.appendChild(tag);
  }

  function notify() {
    return Promise.all(listeners.map(function (listener) {
      try { return Promise.resolve(listener(state())).catch(function () {}); } catch (e) { return Promise.resolve(); }
    }));
  }

  var OFF = 'Analytics is off. We have removed the analytics cookies and IDs that this site set in your browser. ' +
    'This does not erase information already collected; to ask for that, write to privacy@tuvl.io.';

  function choose(analytics) {
    var wasRunning = loaded;
    write(analytics && !gpc);
    close();
    if (allowed()) {
      loadAnalytics();
      notify();
      return;
    }
    if (GA) window['ga-disable-' + GA] = true;
    removeAnalyticsCookies();
    var done = notify();
    if (!wasRunning) { flash(OFF); return; }
    // the analytics script is already running in this page: reload so that it is gone
    try { sessionStorage.setItem(FLASH, '1'); } catch (e) { /* no message after the reload */ }
    Promise.race([done, new Promise(function (resolve) { setTimeout(resolve, 1500); })]).then(function () {
      removeAnalyticsCookies();
      location.reload();
    });
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (name) {
      if (name === 'text') node.textContent = attrs.text;
      else node.setAttribute(name, attrs[name]);
    });
    (children || []).forEach(function (child) { node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child); });
    return node;
  }
  function button(label, onClick, extra) {
    var node = el('button', { type: 'button', class: 'tc-btn' + (extra ? ' ' + extra : ''), text: label });
    node.addEventListener('click', onClick);
    return node;
  }
  function policyLink() {
    return el('a', { href: POLICY, text: 'Read our Privacy and Cookie Notice' });
  }

  var CSS =
    '.tc{--tc-bg:#fff;--tc-ink:#09090b;--tc-ink2:#3f3f46;--tc-line:#d4d4d8;--tc-link:#0e7490;--tc-btn:#0e7490;--tc-btnh:#155e75;' +
    'font:400 14px/1.55 Geist,ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--tc-ink);box-sizing:border-box;text-align:left;letter-spacing:normal}' +
    'html[data-theme=dark] .tc,html.dark .tc{--tc-bg:#111113;--tc-ink:#fafafa;--tc-ink2:#d4d4d8;--tc-line:#3f3f46;--tc-link:#67e8f9}' +
    '.tc *{box-sizing:border-box}' +
    '.tc a{color:var(--tc-link);text-decoration:underline}' +
    '.tc h2{margin:0 0 6px;font-size:16px;line-height:1.3;font-weight:650;color:var(--tc-ink);border:0;padding:0}' +
    '.tc h3{margin:14px 0 2px;font-size:14px;line-height:1.4;font-weight:650;color:var(--tc-ink);text-transform:none;letter-spacing:normal}' +
    '.tc p{margin:0 0 8px;color:var(--tc-ink2);font-size:14px;line-height:1.55;max-width:none}' +
    '.tc-banner{position:fixed;z-index:2147483000;left:12px;right:12px;bottom:12px;max-width:760px;margin:0 auto;padding:16px 18px;max-height:calc(100vh - 24px);overflow:auto;' +
    'background:var(--tc-bg);border:1px solid var(--tc-line);border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,.22)}' +
    '.tc-actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:10px}' +
    '.tc-btn{font-family:inherit;font-size:13.5px;font-weight:600;line-height:1.2;min-width:160px;min-height:40px;padding:10px 16px;border-radius:10px;border:1px solid var(--tc-btn);background:var(--tc-btn);color:#fff;cursor:pointer}' +
    '.tc-btn:hover{background:var(--tc-btnh)}' +
    '.tc-btn:disabled{opacity:.5;cursor:default}' +
    '.tc-btn.tc-text{min-width:0;background:transparent;border-color:transparent;color:var(--tc-link);text-decoration:underline;font-weight:500}' +
    '.tc-btn.tc-text:hover{background:transparent}' +
    '.tc :focus-visible{outline:2px solid var(--tc-link);outline-offset:2px}' +
    'dialog.tc{width:min(560px,calc(100vw - 24px));max-height:calc(100vh - 24px);padding:18px;background:var(--tc-bg);border:1px solid var(--tc-line);border-radius:14px}' +
    'dialog.tc::backdrop{background:rgba(0,0,0,.5)}' +
    '.tc-row{display:flex;gap:10px;align-items:flex-start;margin:6px 0 4px}' +
    '.tc-row input{width:18px;height:18px;margin:2px 0 0;flex:none;accent-color:var(--tc-btn)}' +
    '.tc-close{float:right;margin:-4px -4px 0 8px;min-width:36px;min-height:36px;border:0;background:transparent;color:var(--tc-ink2);font-size:20px;cursor:pointer}' +
    '.tc-flash{position:fixed;z-index:2147483000;left:12px;right:12px;bottom:12px;max-width:640px;margin:0 auto;padding:12px 16px;background:var(--tc-bg);border:1px solid var(--tc-line);border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,.22)}';

  function flash(message) {
    var note = el('div', { class: 'tc tc-flash', role: 'status' }, [el('p', { text: message }), button('Close', function () { note.remove(); }, 'tc-text')]);
    document.body.appendChild(note);
    setTimeout(function () { note.remove(); }, 12000);
  }

  function showBanner() {
    var first = 'We use storage that this site needs in order to work, such as remembering your light or dark theme. With your permission, ' +
      'we also use analytics cookies, including Google Analytics, to see which pages are read and how the site is used.';
    if (NOTES.indexOf('docs') !== -1) first += ' On the documentation, this includes the words you type into search.';
    if (NOTES.indexOf('try') !== -1) first += ' If you accept, we also give your browser a visitor ID so we can tell a returning visitor from a new one.';
    first += ' Analytics is off unless you accept it.';
    var second = el('p', {}, ['You can change your choice at any time under ', el('strong', { text: 'Privacy choices' }),
      ' at the bottom of the page. ', policyLink(), '.']);
    banner = el('section', { class: 'tc tc-banner', 'aria-label': 'Your privacy' }, [
      el('h2', { text: 'Your privacy' }), el('p', { text: first }), second,
      el('div', { class: 'tc-actions' }, [
        button('Reject analytics', function () { choose(false); }),
        button('Accept analytics', function () { choose(true); }),
        button('Choose settings', open, 'tc-text'),
      ]),
    ]);
    document.body.appendChild(banner);
  }

  function close() {
    if (banner) { banner.remove(); banner = null; }
    if (panel) {
      if (panel.open) panel.close();
      panel.remove();
      panel = null;
    }
  }

  function open() {
    if (panel) return;
    var toggle = el('input', { type: 'checkbox', id: 'tc-analytics', role: 'switch' });
    toggle.checked = allowed();
    toggle.disabled = gpc;
    var accept = button('Accept analytics', function () { choose(true); });
    accept.disabled = gpc;
    var save = button('Save my choice', function () { choose(toggle.checked); });
    var dismiss = el('button', { type: 'button', class: 'tc-close', 'aria-label': 'Close without changing' }, ['×']);
    var hadBanner = !!banner;
    dismiss.addEventListener('click', function () { panel.close(); });
    panel = el('dialog', { class: 'tc', 'aria-labelledby': 'tc-title' }, [
      dismiss,
      el('h2', { id: 'tc-title', text: 'Privacy choices' }),
      el('h3', { text: 'Necessary (always on)' }),
      el('p', { text: 'Needed for the site to work and to remember your choices. It includes your theme, this privacy choice and, on tuvl try, the session that runs your sandbox. It is not used for analytics or advertising.' }),
      el('h3', { text: 'Analytics (off by default)' }),
      el('div', { class: 'tc-row' }, [toggle, el('label', { for: 'tc-analytics', text: 'Allow analytics' })]),
      el('p', { text: 'Helps us understand which pages are read and what to improve. We use Google Analytics, provided by Google, which receives information such as the pages you view, what you click, your device and browser, and your approximate location. On the documentation it also receives your search words. On tuvl try it includes our visitor ID and how long you use a project.' }),
      gpc ? el('p', { role: 'note' }, [el('strong', { text: 'Your browser sends Global Privacy Control, so analytics is off.' })]) : el('span'),
      el('p', {}, [policyLink(), '.']),
      el('div', { class: 'tc-actions' }, [button('Reject analytics', function () { choose(false); }), save, accept]),
    ]);
    panel.addEventListener('close', function () {
      if (panel) { panel.remove(); panel = null; }
      if (hadBanner && !read() && !banner && !gpc) showBanner();
    });
    if (banner) { banner.remove(); banner = null; }
    document.body.appendChild(panel);
    panel.showModal();
  }

  window.tuvlConsent = {
    open: open,
    state: state,
    // calls the listener now, and again whenever the visitor changes the choice
    onChange: function (listener) {
      listeners.push(listener);
      listener(state());
    },
  };

  document.addEventListener('click', function (event) {
    var link = event.target.closest && event.target.closest('[data-privacy-choices]');
    if (link) { event.preventDefault(); open(); }
  });

  // nothing has been accepted: remove analytics cookies left from before, including any set before this banner existed
  if (!allowed()) removeAnalyticsCookies();

  function start() {
    document.head.appendChild(el('style', { 'data-tuvl-consent': '', text: CSS }));
    loadAnalytics(); // after the page's own scripts, so they can set window.tuvlAnalyticsDefaults
    if (!gpc && !read()) showBanner();
    try {
      if (sessionStorage.getItem(FLASH)) { sessionStorage.removeItem(FLASH); flash(OFF); }
    } catch (e) { /* nothing to show */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
