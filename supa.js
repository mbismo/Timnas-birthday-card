/* Replaces Claude's shared storage with Supabase so the card works for anyone with the link.
   Guests: a random id + secret kept in this browser; they give a name before signing.
   Owner: opens the card once with #owner=KEY; the key is then kept in this browser. */
(function () {
  var URL_ = 'https://rmtrywqhybgudvwhdyyw.supabase.co';
  var KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJtdHJ5d3FoeWJndWR2d2hkeXl3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc0NDEwODksImV4cCI6MjExMzAxNzA4OX0.JUjTLj4op1zeU7bsmOb1IqaJQp0C6XQj5Gjl1CE9J1c';
  var H = { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' };
  var LS = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (_) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }
  };
  function rnd(n) { var a = new Uint8Array(n), s = 'abcdefghijklmnopqrstuvwxyz0123456789', o = ''; crypto.getRandomValues(a); for (var i = 0; i < n; i++) o += s[a[i] % 36]; return o; }

  // owner key from the link
  // Powers come only from the link being used right now; nothing is remembered between visits.
  try { localStorage.removeItem('card.owner'); localStorage.removeItem('card.view'); } catch (_) {}
  var m = location.hash.match(/owner=([A-Za-z0-9]{16,64})/);
  var vm = location.hash.match(/view=([A-Za-z0-9]{16,64})/);
  var ownerKey = m ? m[1] : null;
  var viewKey = vm ? vm[1] : null;
  var startHash = location.hash;
  addEventListener('hashchange', function () { if (location.hash !== startHash) location.reload(); });
  var me = LS.get('card.me');
  if (!me || !/^[a-z0-9]{8,32}$/.test(me.id || '') || !me.secret) { me = { id: rnd(16), secret: rnd(32), name: '', joined: false }; LS.set('card.me', me); }

  async function rpc(fn, body) {
    var r = await fetch(URL_ + '/rest/v1/rpc/' + fn, { method: 'POST', headers: H, body: JSON.stringify(body) });
    if (!r.ok) { var e = new Error('rpc ' + fn + ' ' + r.status); e.code = r.status === 401 || r.status === 403 ? 'permission_denied' : 'unavailable'; throw e; }
    return r.json();
  }
  function creds(o) { o.p_id = me.id; o.p_secret = me.secret; o.p_owner = ownerKey || null; o.p_view = viewKey || null; return o; }

  var isOwner = false;
  var ownerCheck = ownerKey ? rpc('am_owner', { p_owner: ownerKey }).then(function (v) { isOwner = v === true; return isOwner; }).catch(function () { return false; }) : Promise.resolve(false);
  var mode = rpc('my_access', { p_owner: ownerKey || null, p_view: viewKey || null }).catch(function () { return 'guest'; });
  var allView = false, readOnly = false;
  mode.then(function (md) {
    allView = md !== 'guest';
    readOnly = md === 'viewer';
    if (readOnly) { var st = document.createElement('style'); st.textContent = '#notice,#how,#ph-btn{display:none!important}'; document.head.appendChild(st); }
    subs.forEach(function (x) { if (x.c === 'notes') { x.sent.clear(); poll(x); } });
    if (md === 'guest') return;
    function put() {
      var b = document.createElement('div');
      b.id = 'mode-badge';
      b.textContent = md === 'owner' ? 'Organiser view' : 'Birthday view: all messages';
      b.style.cssText = 'position:fixed;z-index:9;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 12px);background:#e9c46a;color:#1b1630;font:600 12px/1 "Josefin Sans",sans-serif;letter-spacing:.08em;text-transform:uppercase;padding:7px 12px;border-radius:99px;box-shadow:0 4px 16px rgba(0,0,0,.4);pointer-events:none';
      document.body.appendChild(b);
    }
    document.body ? put() : addEventListener('DOMContentLoaded', put);
  });

  /* ---------- name prompt ---------- */
  var css = document.createElement('style');
  css.textContent = '#nm{position:fixed;inset:0;z-index:40;background:rgba(6,5,12,.65);display:grid;place-items:center;padding:16px}' +
    '#nm form{width:min(420px,100%);background:var(--panel,#191630);border:1px solid var(--line,#3a3566);border-radius:18px;padding:22px;box-sizing:border-box;box-shadow:0 20px 70px rgba(0,0,0,.7);color:var(--cream,#f6ead0)}' +
    '#nm h2{font:400 24px/1.1 var(--display,serif);color:var(--gold,#e9c46a);letter-spacing:.05em;margin:0 0 8px}' +
    '#nm p{margin:0 0 12px;color:var(--muted,#b9b2d6);font-size:14px}' +
    '#nm input{width:100%;box-sizing:border-box;padding:11px 12px;border-radius:10px;border:1px solid var(--line,#3a3566);background:rgba(0,0,0,.25);color:inherit;font:inherit;font-size:16px;-webkit-user-select:text;user-select:text}' +
    '#nm .a{display:flex;gap:8px;justify-content:flex-end;margin-top:14px}#nm button{padding:9px 16px;border-radius:99px;border:1px solid var(--line,#3a3566)}#nm button.go{background:var(--cream,#f6ead0);color:#1b1630}' +
    '#nm .e{color:var(--gold,#e9c46a);font-size:13px;min-height:16px;margin-top:8px}';
  document.head.appendChild(css);
  var asking = null;
  function askName() {
    if (asking) return asking;
    asking = new Promise(function (done) {
      var d = document.createElement('div'); d.id = 'nm';
      d.innerHTML = '<form><h2>Who is signing?</h2><p>Your name shows when someone points at your message. This browser remembers you, so you can come back and edit it.</p><input id="nm-i" maxlength="60" autocomplete="name" placeholder="Your name" required><div class="e" id="nm-e"></div><div class="a"><button type="button" id="nm-x">Cancel</button><button class="go" type="submit">Continue</button></div></form>';
      document.body.appendChild(d);
      var i = d.querySelector('#nm-i'); i.value = me.name || ''; setTimeout(function () { i.focus(); }, 50);
      d.querySelector('#nm-x').onclick = function () { d.remove(); asking = null; done(false); };
      d.querySelector('form').onsubmit = async function (e) {
        e.preventDefault();
        var n = i.value.trim(); if (!n) return;
        d.querySelector('#nm-e').textContent = 'Saving…';
        try {
          var ok = await rpc('join_card', { p_id: me.id, p_secret: me.secret, p_name: n });
          if (!ok) throw 0;
          me.name = n; me.joined = true; LS.set('card.me', me); names.set(me.id, n);
          d.remove(); asking = null; done(true);
        } catch (_) { d.querySelector('#nm-e').textContent = 'Could not save your name. Check your connection and try again.'; }
      };
    });
    return asking;
  }
  async function ensureJoined() { if (me.joined) return true; return askName(); }
  // ask for the name when someone starts signing
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#b-sign');
    if (!b || me.joined || readOnly) return;
    e.stopImmediatePropagation(); e.preventDefault();
    askName().then(function (ok) { if (ok) b.click(); });
  }, true);

  /* ---------- db ---------- */
  var subs = [];
  function snapDoc(path, data) {
    var id = path.split('/')[1];
    return { id: id, exists: data != null, metadata: { fromCache: false, hasPendingWrites: false }, data: function () { return data == null ? undefined : JSON.parse(JSON.stringify(data)); } };
  }
  function doc(path) {
    return {
      id: path.split('/')[1],
      get: async function () { var r = await rpc('get_docs', creds({ p_paths: [path] })); return snapDoc(path, r[0] ? r[0].data : null); },
      set: async function (data) {
        if ((await mode) === 'viewer') { var ev = new Error('read only'); ev.code = 'permission_denied'; throw ev; }
        if (/^(notes|photos)\//.test(path) && !(await ensureJoined())) { var e0 = new Error('not signed'); e0.code = 'unauthenticated'; throw e0; }
        var ok = await rpc('put_doc', { p_path: path, p_data: prepareWrite(path, data), p_id: me.id, p_secret: me.secret, p_owner: ownerKey || null });
        if (ok !== true) { var e = new Error('not allowed'); e.code = 'permission_denied'; throw e; }
        poke();
      },
      delete: async function () {
        var ok = await rpc('del_doc', { p_path: path, p_id: me.id, p_secret: me.secret, p_owner: ownerKey || null });
        if (ok !== true) { var e = new Error('not allowed'); e.code = 'permission_denied'; throw e; }
        poke();
      }
    };
  }
  function collection(c) {
    return {
      doc: function (id) { return doc(c + '/' + id); },
      onSnapshot: function (cb, err) {
        var s = { c: c, cb: cb, err: err, known: new Map(), raw: new Map(), sent: new Map(), first: true, dead: false };
        subs.push(s); poll(s);
        return function () { s.dead = true; };
      }
    };
  }
  async function poll(s) {
    if (s.dead || s.busy) return;
    s.busy = true;
    try {
      var list = await rpc('list_docs', creds({ p_coll: s.c }));
      var seen = new Set(), changed = [], changes = [];
      list.forEach(function (r) { seen.add(r.path); if (s.known.get(r.path) !== r.updated_at) changed.push(r.path); });
      for (var i = 0; i < changed.length; i += 20) {
        var part = changed.slice(i, i + 20);
        var rows = await rpc('get_docs', creds({ p_paths: part }));
        rows.forEach(function (r) { s.raw.set(r.path, r.data); s.known.set(r.path, r.updated_at); });
      }
      s.known.forEach(function (_, p) { if (!seen.has(p)) { s.known.delete(p); s.raw.delete(p); } });
      if (s.c === 'notes') computePages(s);
      s.raw.forEach(function (d, p) {
        var out = s.c === 'notes' ? shiftItems(d, pageOff.get(p.split('/')[1]) || 0) : d;
        var js = JSON.stringify(out);
        if (s.sent.get(p) !== js) { changes.push({ type: s.sent.has(p) ? 'modified' : 'added', doc: snapDoc(p, out) }); s.sent.set(p, js); }
      });
      s.sent.forEach(function (_, p) { if (!s.raw.has(p)) { s.sent.delete(p); changes.push({ type: 'removed', doc: snapDoc(p, null) }); } });
      if (changes.length || s.first) {
        s.first = false;
        var docs = changes.filter(function (x) { return x.type !== 'removed'; }).map(function (x) { return x.doc; });
        s.cb({ metadata: { fromCache: false, hasPendingWrites: false }, size: docs.length, empty: !docs.length, docs: docs, forEach: function (f) { docs.forEach(f); }, docChanges: function () { return changes; } });
      }
      s.fails = 0;
    } catch (e) {
      s.fails = (s.fails || 0) + 1;
      if (s.first && s.fails === 3 && s.err) s.err(e);
    }
    s.busy = false;
  }
  // Each signer's notes start on their own page 1. When someone sees everyone's notes,
  // signers are laid out one after another (in the order they first signed), each on their own pages.
  var pageOff = new Map(), totalPages = 0;
  function pagesOf(d) { var n = 0; ((d && d.items) || []).forEach(function (it) { n = Math.max(n, (it.g | 0) + 1); }); return Math.max(1, n); }
  var pageList = [];
  function computePages(s) {
    pageOff.clear(); totalPages = 0; pageList = [];
    if (!allView) return;
    var list = [];
    s.raw.forEach(function (d, p) { if (d && d.items && d.items.length) list.push({ id: p.split('/')[1], c: +d.c || +d.at || 0, d: d }); });
    list.sort(function (a, b) { return a.c - b.c || (a.id < b.id ? -1 : 1); });
    list.forEach(function (e) { var n = pagesOf(e.d); pageOff.set(e.id, totalPages); pageList.push({ id: e.id, from: totalPages, n: n }); totalPages += n; });
    var need = list.map(function (e) { return e.id; }).filter(function (x) { return !names.has(x); });
    if (need.length) user.profiles(need).catch(function () {});
  }
  function shiftItems(d, off) {
    if (!off || !d || !Array.isArray(d.items)) return d;
    var o = JSON.parse(JSON.stringify(d));
    o.items.forEach(function (it) { it.g = Math.max(0, (it.g | 0) + off); });
    return o;
  }
  function notesSub() { for (var i = 0; i < subs.length; i++) if (subs[i].c === 'notes') return subs[i]; return null; }
  function prepareWrite(path, data) {
    if (!/^notes\//.test(path) || !data || typeof data !== 'object') return data;
    var id = path.split('/')[1], ns = notesSub(), raw = ns && ns.raw.get(path);
    var o = JSON.parse(JSON.stringify(data));
    o.c = (raw && raw.c) || Date.now();
    if (allView && Array.isArray(o.items)) {
      var off = pageOff.has(id) ? pageOff.get(id) : (id === me.id ? totalPages : 0);
      o.items.forEach(function (it) { it.g = Math.max(0, (it.g | 0) - off); });
    }
    return o;
  }
  window.__pageLabel = function (page, total) {
    if (!allView) return null;
    for (var i = 0; i < pageList.length; i++) {
      var e = pageList[i];
      if (page >= e.from && page < e.from + e.n) {
        var nm = names.get(e.id) || 'a guest';
        return 'From ' + nm + (e.n > 1 ? ' (' + (page - e.from + 1) + '/' + e.n + ')' : '') + ' \u00b7 ' + (page + 1) + ' of ' + total;
      }
    }
    return 'Page ' + (page + 1) + ' of ' + total;
  };
  var pokeT = 0;
  function poke() { clearTimeout(pokeT); pokeT = setTimeout(function () { subs.forEach(poll); }, 250); }
  setInterval(function () { if (!document.hidden) subs.forEach(poll); }, 5000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) subs.forEach(poll); });

  var db = Object.freeze({ doc: doc, collection: collection });

  /* ---------- user ---------- */
  var names = new Map();
  var user = Object.freeze({
    id: async function () { return me.id; },
    can: async function () { return (await mode) !== 'viewer'; },
    isOwner: async function () { return ownerCheck; },
    canEdit: async function () { return ownerCheck; },
    profiles: async function (ids) {
      var out = {}, need = ids.filter(function (x) { return !names.has(x); });
      if (need.length) {
        try { (await rpc('signer_names', creds({ p_ids: need }))).forEach(function (r) { names.set(r.id, r.name); }); } catch (_) {}
      }
      ids.forEach(function (x) { out[x] = { name: names.get(x) || '' }; });
      return out;
    }
  });
  if (me.name) names.set(me.id, me.name);

  window.claude = Object.freeze({ use: async function (n) { return n === 'db' ? db : n === 'user' ? user : null; } });
})();
