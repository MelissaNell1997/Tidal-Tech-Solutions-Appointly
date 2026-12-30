/* Tidal Tech Solutions – app access check.
   Add to a client app once:  <script src="https://appointly.tidaltech.co.za/licence.js" data-key="CLIENT_KEY"></script>
   The switch lives in Tidal Tech's Office Buddy (client page → App access). */
(function () {
  var me = document.currentScript, key = me && me.getAttribute('data-key');
  if (!key) return;
  var API = 'https://gitptdhmojjoiednwglw.supabase.co/rest/v1/rpc/tt_licence_status';
  var AK = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdpdHB0ZGhtb2pqb2llZG53Z2x3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzczNzQ1OTYsImV4cCI6MjA5Mjk1MDU5Nn0.PO-ODy7AkmtgWZYRi9NDJqcqoIuOJa6cjHPawUIuhSc';
  var CK = 'tt_access_' + key, EMB = 'https://appointly.tidaltech.co.za/assets/tidaltech-emblem.png?v=2';
  var guard = null;

  function css() {
    if (document.getElementById('tt-lock-css')) return;
    var s = document.createElement('style'); s.id = 'tt-lock-css';
    s.textContent = '#tt-lock{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:24px;background:radial-gradient(circle at 50% 0,#2a1405 0,#0b0b0b 55%);color:#fff;font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;text-align:center}'
      + '#tt-lock,#tt-lock *{font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;box-sizing:border-box;letter-spacing:normal}'
      + '#tt-lock .c{max-width:440px;width:100%;background:#141414;border:1px solid #2a2a2a;border-radius:20px;padding:34px 26px;box-shadow:0 30px 80px -20px rgba(0,0,0,.8);position:relative;overflow:hidden}'
      + '#tt-lock .c:before{content:"";position:absolute;left:0;right:0;top:0;height:4px;background:linear-gradient(90deg,#e85d04,#f5a623,#f5c842,#00c9b1,#00b4d8)}'
      + '#tt-lock img{width:84px;height:84px;border-radius:50%;display:block;margin:0 auto 18px}'
      + '#tt-lock h1{font-size:22px;margin:0 0 10px;font-weight:800}#tt-lock p{color:#bbb;font-size:15px;line-height:1.55;margin:0 0 14px}'
      + '#tt-lock .m{background:#1e1e1e;border-radius:12px;padding:12px 14px;color:#ffc98f;font-size:14px}'
      + '#tt-lock a{display:block;text-decoration:none;font-weight:700;border-radius:999px;padding:13px 16px;margin-top:10px;font-size:15px}'
      + '#tt-lock .wa{background:#25d366;color:#04210f}#tt-lock .ph{background:#222;color:#fff;border:1px solid #333}'
      + '#tt-lock small{display:block;color:#777;font-size:12px;margin-top:18px}';
    (document.head || document.documentElement).appendChild(s);
  }
  function lock(msg) {
    if (!document.body) { document.addEventListener('DOMContentLoaded', function () { lock(msg); }); return; }
    css();
    var el = document.getElementById('tt-lock');
    if (!el) {
      el = document.createElement('div'); el.id = 'tt-lock'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true');
      el.innerHTML = '<div class="c"><img src="' + EMB + '" alt="Tidal Tech Solutions"><h1>Account paused</h1>'
        + '<p>This account has been paused because of an outstanding payment. Access is restored within one business day once payment is received.</p>'
        + '<div class="m" id="tt-lock-msg" hidden></div>'
        + '<a class="wa" href="https://wa.me/27815189577?text=' + encodeURIComponent('Hi Melissa, my account is paused. I would like to settle my account.') + '" target="_blank" rel="noopener">WhatsApp Tidal Tech Solutions</a>'
        + '<a class="ph" href="tel:+27815189577">Call 081 518 9577</a>'
        + '<small>Tidal Tech Solutions · melissa@tidaltech.co.za</small></div>';
      document.body.appendChild(el);
    }
    var m = document.getElementById('tt-lock-msg');
    if (m) { m.textContent = msg || ''; m.hidden = !msg; }
    Array.prototype.forEach.call(document.body.children, function (x) { if (x !== el && x.tagName !== 'SCRIPT' && x.tagName !== 'STYLE') x.setAttribute('inert', ''); });
    document.documentElement.style.overflow = 'hidden';
    if (!guard && window.MutationObserver) {
      guard = new MutationObserver(function () { if (!document.getElementById('tt-lock')) lock(msg); });
      guard.observe(document.body, { childList: true });
    }
  }
  function unlock() {
    if (guard) { guard.disconnect(); guard = null; }
    var el = document.getElementById('tt-lock'); if (el) el.remove();
    if (document.body) Array.prototype.forEach.call(document.body.querySelectorAll('[inert]'), function (x) { x.removeAttribute('inert'); });
    document.documentElement.style.overflow = '';
  }
  function apply(st) { if (st && st.status === 'frozen') lock(st.message); else unlock(); }

  try { apply(JSON.parse(localStorage.getItem(CK) || 'null')); } catch (e) {}

  function check() {
    fetch(API, { method: 'POST', cache: 'no-store', headers: { apikey: AK, Authorization: 'Bearer ' + AK, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_key: key }) })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (st) {
        if (!st || st.status === 'unknown') return;           // can't tell: keep the app working
        try { localStorage.setItem(CK, JSON.stringify(st)); } catch (e) {}
        apply(st);
      })
      .catch(function () {});                                 // offline / our server down: keep the app working
  }
  check();
  setInterval(check, 5 * 60 * 1000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) check(); });
})();
