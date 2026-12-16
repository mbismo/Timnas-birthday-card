/* Photos add-on.
   Owner/editors: up to 6 pictures of the birthday person (docs card/h1..h6), shown as a framed photo on screen and placeable on pages.
   Signers: up to 2 memory photos (doc photos/{uid}, fields m1, m2), placeable on pages as polaroids beside their note. */
(function () {
  var OK = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  var HERO_MAX = 6, MINE_MAX = 2;
  var $ = function (id) { return document.getElementById(id); };
  var css = document.createElement('style');
  css.textContent = [
    '#ph-frame{position:fixed;z-index:5;left:max(14px,env(safe-area-inset-left,0px));top:calc(env(safe-area-inset-top,0px) + 58px);background:#fbf6ea;padding:7px 7px 6px;border-radius:3px;box-shadow:0 10px 30px rgba(0,0,0,.55);transform:rotate(-4deg);width:118px;cursor:zoom-in}',
    '#ph-frame img{display:block;width:104px;height:118px;object-fit:cover;border-radius:2px;background:#ddd}',
    '#ph-frame span{display:block;font:400 17px/1.1 Caveat,"Patrick Hand",cursive;color:#2a2340;text-align:center;margin-top:5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '#ph-frame span:empty{display:none}',
    '#ph-frame i{position:absolute;right:-8px;top:-8px;background:var(--gold);color:#1b1630;font:600 11px/1 var(--ui);font-style:normal;border-radius:99px;padding:4px 7px;transform:rotate(4deg)}',
    '#ph-big{position:fixed;inset:0;z-index:28;background:rgba(6,5,12,.86);display:grid;place-items:center;padding:24px}',
    '#ph-big figure{margin:0;background:#fbf6ea;padding:12px 12px 10px;border-radius:4px;box-shadow:0 20px 70px rgba(0,0,0,.7);max-width:min(560px,92vw)}',
    '#ph-big img{display:block;max-width:100%;max-height:68vh;border-radius:2px;margin:auto}',
    '#ph-big figcaption{font:400 26px/1.2 Caveat,cursive;color:#2a2340;text-align:center;margin-top:8px}',
    '#ph-big figcaption:empty{display:none}',
    '#ph-big .nav{position:fixed;top:50%;transform:translateY(-50%);width:46px;height:46px;border-radius:50%;background:rgba(25,22,48,.85);border:1px solid var(--line);color:var(--cream);font-size:22px}',
    '#ph-big .x{position:fixed;top:calc(env(safe-area-inset-top,0px) + 14px);right:14px;width:42px;height:42px;border-radius:50%;background:rgba(25,22,48,.85);border:1px solid var(--line);color:var(--cream);font-size:20px}',
    '.ph-modal{position:fixed;inset:0;z-index:26;background:rgba(6,5,12,.6);display:grid;place-items:center;padding:16px;-webkit-user-select:text;user-select:text}',
    '.ph-modal section{width:min(500px,100%);max-height:100%;overflow:auto;background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:22px;box-sizing:border-box;box-shadow:0 20px 70px rgba(0,0,0,.7)}',
    '.ph-modal h2{font:400 24px/1.1 var(--display);color:var(--gold);letter-spacing:.05em;margin:0 0 6px}',
    '.ph-modal h3{font:600 12px/1 var(--ui);letter-spacing:.14em;text-transform:uppercase;color:var(--gold);margin:20px 0 8px}',
    '.ph-modal p{margin:0 0 10px;color:var(--muted);font-size:14px}',
    '.ph-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:8px}',
    '.ph-grid .t{position:relative;aspect-ratio:1;border-radius:10px;overflow:hidden;background:rgba(255,255,255,.06);border:1px solid var(--line)}',
    '.ph-grid .t img{width:100%;height:100%;object-fit:cover;display:block}',
    '.ph-grid .t b{position:absolute;left:5px;top:5px;background:var(--gold);color:#1b1630;font:600 10px/1 var(--ui);padding:3px 6px;border-radius:99px}',
    '.ph-grid .t button.rm{position:absolute;right:4px;top:4px;width:26px;height:26px;border-radius:50%;background:rgba(13,11,20,.8);color:#fff;font-size:15px;line-height:1}',
    '.ph-grid button.pick{padding:0;cursor:pointer}',
    '.ph-grid button.pick:hover{border-color:var(--gold)}',
    '.ph-grid label.add{display:grid;place-items:center;text-align:center;font-size:13px;cursor:pointer;border-style:dashed;color:var(--cream);padding:6px}',
    '.ph-grid label.add:hover{border-color:var(--gold)}',
    '.ph-modal .acts{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin-top:14px}',
    '.ph-modal .acts button{padding:8px 16px;border-radius:99px;border:1px solid var(--line);font-size:14px}',
    '.ph-modal .acts button.go{background:var(--cream);color:#1b1630;border-color:var(--cream)}',
    '.ph-modal input[type=text]{width:100%;box-sizing:border-box;margin-top:10px;padding:9px 12px;border-radius:10px;border:1px solid var(--line);background:rgba(0,0,0,.25);color:var(--cream);font:inherit}',
    '.ph-modal .msg{min-height:18px;font-size:13px;color:var(--gold);margin-top:8px}',
    '#bar #b-photo{display:inline-flex;align-items:center;gap:4px}',
    '#bar.readonly #b-photo,#bar.typing #b-photo{display:none}',
    '@media (max-width:560px){#ph-btn span,#bar #b-photo span{display:none}#ph-btn{padding:8px}#ph-frame{width:84px;padding:5px 5px 4px}#ph-frame img{width:74px;height:84px}#ph-frame span{font-size:14px}}'
  ].join('\n');
  document.head.appendChild(css);

  var st = { db: null, uid: null, canSign: false, canAdmin: false };
  var heroes = new Map();     // 'h1'.. -> {img, at}
  var caption = '';
  var mine = new Map();       // uid -> {m1, m2}
  var imgCache = new Map();   // dataURL -> Image

  function esc(t) { return String(t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function heroList() { return [...heroes.keys()].sort(function (a, b) { return heroes.get(a).at - heroes.get(b).at; }).map(function (k) { return { k: k, img: heroes.get(k).img }; }); }
  function mineList(uid) { var d = mine.get(uid) || {}; return ['m1', 'm2'].filter(function (k) { return d[k]; }).map(function (k) { return { k: k, img: d[k] }; }); }

  /* ---------- drawing photos on the pages (called by the card's renderer) ---------- */
  function srcFor(item) {
    var ref = item.p;
    if (/^h\d$/.test(ref)) { var h = heroes.get(ref); return h && h.img; }
    if (/^m\d$/.test(ref)) { var d = mine.get(item.u || st.uid); return d && d[ref]; }
    return null;
  }
  function getImg(src) {
    var im = imgCache.get(src);
    if (!im) {
      im = new Image();
      im.onload = function () { redraw(); };
      im.src = src;
      imgCache.set(src, im);
    }
    return im.complete && im.naturalWidth ? im : null;
  }
  var rdT = 0;
  function redraw() { clearTimeout(rdT); rdT = setTimeout(function () { window.__cardRedraw && window.__cardRedraw(); }, 60); }
  window.__drawPhoto = function (g, e) {
    var W = e._w, H = e._h, x0 = -W / 2, y0 = -H / 2, pw = W - 20, ph = H - 52;
    g.save();
    g.shadowColor = 'rgba(0,0,0,.28)'; g.shadowBlur = 10; g.shadowOffsetY = 4;
    g.fillStyle = '#fffdf7'; g.fillRect(x0, y0, W, H);
    g.shadowColor = 'transparent';
    g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 1; g.strokeRect(x0 + .5, y0 + .5, W - 1, H - 1);
    var src = srcFor(e), im = src && OK.test(src) ? getImg(src) : null;
    if (im) {
      var r = Math.max(pw / im.naturalWidth, ph / im.naturalHeight), sw = pw / r, sh = ph / r;
      g.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, x0 + 10, y0 + 10, pw, ph);
    } else {
      g.fillStyle = '#e7e1d3'; g.fillRect(x0 + 10, y0 + 10, pw, ph);
      g.fillStyle = '#9a927f'; g.font = '22px "Josefin Sans",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(src === undefined || src === null ? 'Photo removed' : 'Loading photo…', 0, y0 + 10 + ph / 2);
    }
    // two strips of tape
    g.fillStyle = 'rgba(240,226,180,.75)';
    g.save(); g.translate(x0 + 18, y0 + 2); g.rotate(-.5); g.fillRect(-28, -10, 56, 20); g.restore();
    g.save(); g.translate(x0 + W - 18, y0 + 2); g.rotate(.5); g.fillRect(-28, -10, 56, 20); g.restore();
    g.restore();
  };

  /* ---------- the framed photo on screen ---------- */
  var frame = document.createElement('div');
  frame.id = 'ph-frame'; frame.hidden = true; frame.setAttribute('role', 'button'); frame.tabIndex = 0;
  frame.setAttribute('aria-label', 'Photos of the birthday person, tap to see them');
  frame.innerHTML = '<img alt=""><span></span><i hidden></i>';
  document.body.appendChild(frame);
  var big = document.createElement('div');
  big.id = 'ph-big'; big.hidden = true; big.setAttribute('role', 'dialog'); big.setAttribute('aria-modal', 'true');
  big.innerHTML = '<button class="x" aria-label="Close">×</button><button class="nav" id="ph-prev" style="left:12px" aria-label="Previous photo">‹</button><figure><img alt="Photo of the birthday person"><figcaption></figcaption></figure><button class="nav" id="ph-next" style="right:12px" aria-label="Next photo">›</button>';
  document.body.appendChild(big);
  var bigI = 0;
  function showBig(i) {
    var L = heroList(); if (!L.length) { big.hidden = true; return; }
    bigI = (i + L.length) % L.length;
    big.querySelector('img').src = L[bigI].img;
    big.querySelector('figcaption').textContent = caption;
    $('ph-prev').hidden = $('ph-next').hidden = L.length < 2;
    big.hidden = false;
  }
  big.addEventListener('click', function (e) { if (e.target === big || e.target.classList.contains('x')) big.hidden = true; });
  $('ph-prev').onclick = function () { showBig(bigI - 1); };
  $('ph-next').onclick = function () { showBig(bigI + 1); };
  window.__photoBig = showBig;
  frame.addEventListener('click', function () { showBig(0); });
  frame.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showBig(0); } });
  function showFrame() {
    var L = heroList();
    frame.dataset.has = L.length ? '1' : '';
    if (L.length) {
      frame.querySelector('img').src = L[0].img;
      frame.querySelector('span').textContent = caption;
      var n = frame.querySelector('i'); n.hidden = L.length < 2; n.textContent = '+' + (L.length - 1);
    }
    syncFrame();
    if (window.__photo3dSet) window.__photo3dSet(L);
  }
  function busy() {
    var b = $('bar'), p = $('panel'), k = $('picker'), l = $('loading');
    return (b && !b.hidden) || (p && !p.hidden) || (k && !k.hidden) || (l && document.body.contains(l) && !l.classList.contains('gone'));
  }
  function syncFrame() { frame.hidden = !frame.dataset.has || busy() || !!window.__photo3d; }
  setInterval(syncFrame, 400);

  /* ---------- image shrinking ---------- */
  function shrink(file, max, limit) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        URL.revokeObjectURL(url);
        var w = im.naturalWidth, h = im.naturalHeight, k = Math.min(1, max / Math.max(w, h));
        var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
        var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(im, 0, 0, c.width, c.height);
        var q = .85, d = c.toDataURL('image/jpeg', q);
        while (d.length > limit && q > .35) { q -= .1; d = c.toDataURL('image/jpeg', q); }
        if (d.length > limit) { c.width = Math.round(c.width * .7); c.height = Math.round(c.height * .7); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); d = c.toDataURL('image/jpeg', .7); }
        res(d);
      };
      im.onerror = function () { URL.revokeObjectURL(url); rej(new Error('bad')); };
      im.src = url;
    });
  }
  function aspectOf(src) {
    return new Promise(function (res) { var im = new Image(); im.onload = function () { res(Math.min(2.5, Math.max(.4, im.naturalWidth / im.naturalHeight))); }; im.onerror = function () { res(1); }; im.src = src; });
  }

  /* ---------- manage photos dialog ---------- */
  var dlg = document.createElement('div');
  dlg.className = 'ph-modal'; dlg.id = 'ph-dlg'; dlg.hidden = true; dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true');
  dlg.innerHTML =
    '<section><h2>Photos</h2><p>All photos are optional. Everyone who can open this card can see them.</p>' +
    '<div id="ph-hero-box" hidden><h3>Pictures of the birthday person</h3><p>The first one is shown in the frame on screen; tap the frame to see them all. You can also place them on the card pages: Sign the card, then Photo.</p>' +
    '<div class="ph-grid" id="ph-hero-grid"></div>' +
    '<input type="text" id="ph-cap" maxlength="40" placeholder="Caption for the frame, e.g. Happy 7th, Amani!"></div>' +
    '<div id="ph-me-box" hidden><h3>Your memory photos</h3><p>A photo with or of the birthday person. To put it on the card, tap Sign the card, then Photo, and drag it beside your message.</p>' +
    '<div class="ph-grid" id="ph-me-grid"></div></div>' +
    '<div class="msg" id="ph-msg" role="status"></div>' +
    '<div class="acts"><button id="ph-close" class="go">Done</button></div></section>';
  document.body.appendChild(dlg);
  var msg = $('ph-msg');
  function say(t) { msg.textContent = t; }
  function fileInput(id, multiple) { return '<label class="t add">+ Add photo' + (multiple ? 's' : '') + '<input type="file" accept="image/*" id="' + id + '" hidden' + (multiple ? ' multiple' : '') + '></label>'; }
  function renderDlg() {
    var H = heroList(), hg = $('ph-hero-grid');
    hg.innerHTML = H.map(function (p, i) { return '<div class="t"><img alt="" data-src="' + i + '">' + (i ? '' : '<b>Frame</b>') + '<button class="rm" data-hrm="' + p.k + '" aria-label="Remove photo">×</button></div>'; }).join('') + (H.length < HERO_MAX ? fileInput('ph-hero-file', true) : '');
    hg.querySelectorAll('img').forEach(function (im) { im.src = H[+im.dataset.src].img; });
    var Mn = mineList(st.uid), mg = $('ph-me-grid');
    mg.innerHTML = Mn.map(function (p, i) { return '<div class="t"><img alt="" data-src="' + i + '"><button class="rm" data-mrm="' + p.k + '" aria-label="Remove photo">×</button></div>'; }).join('') + (Mn.length < MINE_MAX ? fileInput('ph-me-file', false) : '');
    mg.querySelectorAll('img').forEach(function (im) { im.src = Mn[+im.dataset.src].img; });
    var hf = $('ph-hero-file'); if (hf) hf.onchange = addHero;
    var mf = $('ph-me-file'); if (mf) mf.onchange = function (e) { addMine(e, null); };
  }
  function openDlg() {
    $('ph-hero-box').hidden = !st.canAdmin;
    $('ph-me-box').hidden = !st.canSign;
    $('ph-cap').value = caption;
    say(''); renderDlg(); dlg.hidden = false;
  }
  dlg.addEventListener('click', async function (e) {
    if (e.target === dlg || e.target.id === 'ph-close') { await saveCaption(); dlg.hidden = true; return; }
    var h = e.target.dataset && e.target.dataset.hrm, m = e.target.dataset && e.target.dataset.mrm;
    if (h) {
      say('Removing…');
      try { await st.db.doc('card/' + h).delete(); heroes.delete(h); renderDlg(); showFrame(); redraw(); say('Removed. Any copy placed on a page now shows as removed; delete it there with the bin.'); }
      catch (_) { say('Could not remove it. Try again.'); }
    } else if (m) {
      say('Removing…');
      try {
        var d = Object.assign({}, mine.get(st.uid) || {}); delete d[m];
        var ref = st.db.doc('photos/' + st.uid);
        if (d.m1 || d.m2) await ref.set(Object.assign({ at: Date.now() }, d.m1 ? { m1: d.m1 } : {}, d.m2 ? { m2: d.m2 } : {})); else await ref.delete();
        mine.set(st.uid, d); renderDlg(); redraw(); say('Removed.');
      } catch (_) { say('Could not remove it. Try again.'); }
    }
  });
  async function saveCaption() {
    if (!st.canAdmin) return;
    var c = $('ph-cap').value.trim().slice(0, 40);
    if (c === caption) return;
    try { await st.db.doc('card/caption').set({ text: c, at: Date.now() }); caption = c; showFrame(); } catch (_) {}
  }
  async function addHero(e) {
    var files = [...e.target.files]; e.target.value = '';
    for (var f of files) {
      var used = new Set(heroes.keys()), k = null;
      for (var i = 1; i <= HERO_MAX; i++) if (!used.has('h' + i)) { k = 'h' + i; break; }
      if (!k) { say('That is the limit of ' + HERO_MAX + ' photos. Remove one to add another.'); break; }
      say('Adding photo…');
      try {
        var d = await shrink(f, 1000, 230000), at = Date.now();
        await st.db.doc('card/' + k).set({ img: d, at: at });
        heroes.set(k, { img: d, at: at }); renderDlg(); showFrame(); say('Added.');
      } catch (_) { say('Could not add that photo. Try another picture.'); break; }
    }
  }
  async function addMine(e, after) {
    var f = e.target.files[0]; e.target.value = ''; if (!f) return null;
    var d0 = Object.assign({}, mine.get(st.uid) || {}), k = !d0.m1 ? 'm1' : !d0.m2 ? 'm2' : null;
    if (!k) { say('You can keep ' + MINE_MAX + ' memory photos. Remove one first.'); return null; }
    say('Adding photo…');
    try {
      var d = await shrink(f, 800, 160000);
      d0[k] = d;
      await st.db.doc('photos/' + st.uid).set(Object.assign({ at: Date.now() }, d0.m1 ? { m1: d0.m1 } : {}, d0.m2 ? { m2: d0.m2 } : {}));
      mine.set(st.uid, d0); renderDlg(); say('Added.');
      return k;
    } catch (_) { say('Could not save that photo. Try a smaller picture.'); return null; }
  }
  $('ph-btn').onclick = openDlg;

  /* ---------- "Photo" button while signing: choose a photo to place ---------- */
  var pick = document.createElement('div');
  pick.className = 'ph-modal'; pick.id = 'ph-pick'; pick.hidden = true; pick.setAttribute('role', 'dialog'); pick.setAttribute('aria-modal', 'true');
  pick.innerHTML = '<section><h2>Add a photo</h2><p>Pick a photo to place on this page. Then drag it where you like; corners resize it and the round handle turns it.</p>' +
    '<div id="ph-pick-mine-h"><h3>Your memory photos</h3><div class="ph-grid" id="ph-pick-mine"></div></div>' +
    '<div id="ph-pick-hero-h"><h3>Pictures of the birthday person</h3><div class="ph-grid" id="ph-pick-hero"></div></div>' +
    '<div class="msg" id="ph-pmsg" role="status"></div><div class="acts"><button id="ph-pclose">Cancel</button></div></section>';
  document.body.appendChild(pick);
  function renderPick() {
    var Mn = mineList(st.uid), H = st.canAdmin ? heroList() : [];
    var mg = $('ph-pick-mine');
    mg.innerHTML = Mn.map(function (p, i) { return '<button class="t pick" data-ref="' + esc(p.k) + '" aria-label="Place this photo"><img alt="" data-src="' + i + '"></button>'; }).join('') +
      (st.canSign && Mn.length < MINE_MAX ? '<label class="t add">+ Upload a photo<input type="file" accept="image/*" id="ph-pick-file" hidden></label>' : '');
    mg.querySelectorAll('img').forEach(function (im) { im.src = Mn[+im.dataset.src].img; });
    $('ph-pick-hero-h').hidden = !H.length;
    var hg = $('ph-pick-hero');
    hg.innerHTML = H.map(function (p, i) { return '<button class="t pick" data-ref="' + esc(p.k) + '" aria-label="Place this photo"><img alt="" data-src="' + i + '"></button>'; }).join('');
    hg.querySelectorAll('img').forEach(function (im) { im.src = H[+im.dataset.src].img; });
    var pf = $('ph-pick-file');
    if (pf) pf.onchange = async function (e) {
      var keep = msg; msg = $('ph-pmsg');
      var k = await addMine(e);
      msg = keep;
      if (k) place(k);
    };
  }
  async function place(ref) {
    var src = /^h/.test(ref) ? (heroes.get(ref) || {}).img : (mine.get(st.uid) || {})[ref];
    if (!src) return;
    var a = await aspectOf(src);
    pick.hidden = true;
    if (!(window.__cardAddPhoto && window.__cardAddPhoto(ref, a))) { /* card shows its own message */ }
  }
  pick.addEventListener('click', function (e) {
    if (e.target === pick || e.target.id === 'ph-pclose') { pick.hidden = true; return; }
    var b = e.target.closest && e.target.closest('button.pick');
    if (b) place(b.dataset.ref);
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#b-photo');
    if (!b) return;
    if (!st.db || !st.canSign) { $('ph-pmsg').textContent = ''; }
    $('ph-pmsg').textContent = st.db ? '' : 'Photos need you to be signed in to Claude.';
    renderPick(); pick.hidden = false;
  });
  addEventListener('keydown', function (e) { if (e.key === 'Escape') { dlg.hidden = true; big.hidden = true; pick.hidden = true; } });

  /* ---------- connect to the shared data ---------- */
  async function start() {
    var c = window.claude;
    if (!c || !c.use) return;
    var db = null, user = null;
    try { var r = await Promise.race([Promise.all([c.use('db'), c.use('user')]), new Promise(function (ok) { setTimeout(function () { ok([null, null]); }, 11000); })]); db = r[0]; user = r[1]; } catch (_) {}
    if (!db) return;
    st.db = db;
    db.collection('card').onSnapshot(function (s) {
      s.docChanges().forEach(function (ch) {
        var id = ch.doc.id, v = ch.type === 'removed' ? null : (ch.doc.data() || {});
        if (id === 'caption') caption = v && typeof v.text === 'string' ? v.text.slice(0, 40) : '';
        else if (/^h\d$/.test(id)) { if (v && typeof v.img === 'string' && OK.test(v.img)) heroes.set(id, { img: v.img, at: +v.at || 0 }); else heroes.delete(id); }
      });
      showFrame(); redraw();
    }, function () {});
    db.collection('photos').onSnapshot(function (s) {
      s.docChanges().forEach(function (ch) {
        var v = ch.type === 'removed' ? null : (ch.doc.data() || {}), d = {};
        if (v) ['m1', 'm2'].forEach(function (k) { if (typeof v[k] === 'string' && OK.test(v[k])) d[k] = v[k]; });
        if (d.m1 || d.m2) mine.set(ch.doc.id, d); else mine.delete(ch.doc.id);
      });
      redraw();
    }, function () {});
    if (!user) return;
    try {
      var a = await Promise.all([user.id(), user.can('data.write'), user.isOwner(), user.canEdit()]);
      st.uid = a[0];
      st.canAdmin = !!(a[2] || a[3]);
      st.canSign = !!(st.uid && (a[1] === true || st.canAdmin));
    } catch (_) {}
    $('ph-btn').hidden = !(st.canSign || st.canAdmin);
  }
  start();
})();
