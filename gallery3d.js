/* Cinematic 3D gallery: the birthday photos rest on the table around the closed card,
   lift off as it opens, and orbit the theatre as lit polaroids. Driven by the card's own open progress. */
(function () {
  var tries = 0;
  function boot() {
    var c = window.__card;
    if (!c || !c.scene || !c.THREE || !c.on || document.body.classList.contains('flat')) {
      if (++tries < 120 && !document.body.classList.contains('flat')) setTimeout(boot, 250);
      return;
    }
    start(c);
  }
  function start(c) {
    var T = c.THREE, scene = c.scene, cam = c.camera;
    var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var root = new T.Group(); root.name = 'photo-gallery'; scene.add(root);
    var items = [];
    var qA2 = new T.Quaternion();

    var W = 2.15, H = 2.6, PH = 1.9, PAD = (W - PH) / 2;
    var paperGeo = new T.BoxGeometry(W, H, 0.035);
    var photoGeo = new T.PlaneGeometry(PH, PH);
    var paperMat = new T.MeshStandardMaterial({ color: 0xfbf6ea, roughness: 0.85, metalness: 0 });

    // resting spots on the table around the closed card (x, z, turn)
    var REST = [[-6.3, -1.6, 0.28], [6.35, 1.0, -0.22], [-6.1, 1.9, -0.18], [6.2, -2.2, 0.3], [-3.2, 4.9, 0.12], [3.4, 5.0, -0.1]];

    function makeItem(src, i) {
      var g = new T.Group();
      var paper = new T.Mesh(paperGeo, paperMat); paper.castShadow = true; paper.receiveShadow = true; g.add(paper);
      var tex = new T.Texture();
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = 4;
      var mat = new T.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0, color: 0xffffff });
      var ph = new T.Mesh(photoGeo, mat);
      ph.position.set(0, H / 2 - PAD - PH / 2, 0.019);
      g.add(ph);
      var back = new T.Mesh(photoGeo, paperMat); back.rotation.y = Math.PI; back.position.z = -0.019; g.add(back);
      var im = new Image();
      im.onload = function () {
        var a = im.naturalWidth / im.naturalHeight;
        tex.image = im;
        if (a > 1) { tex.repeat.set(1 / a, 1); tex.offset.set((1 - 1 / a) / 2, 0); }
        else { tex.repeat.set(1, a); tex.offset.set(0, (1 - a) / 2 + (1 - a) * 0.15); }
        tex.needsUpdate = true;
      };
      im.src = src;
      g.visible = false;
      root.add(g);
      var it = { g: g, tex: tex, mat: mat, i: i, seed: Math.random() * 10 };
      c.addClick && c.addClick(g, function () { window.__photoBig && window.__photoBig(i); }, function (st) { return st.p > 0.02 && !(st.sign > 0); });
      return it;
    }
    function clear() {
      items.forEach(function (it) { root.remove(it.g); it.tex.dispose(); it.mat.dispose(); });
      items = [];
    }
    window.__photo3dSet = function (list) {
      clear();
      (list || []).slice(0, 6).forEach(function (p, i) { items.push(makeItem(p.img, i)); });
      window.__photo3d = items.length > 0;
    };
    window.__photo3d = false;
    if (window.__photo3dPending) { window.__photo3dSet(window.__photo3dPending); window.__photo3dPending = null; }

    // helpers
    var v = new T.Vector3(), qA = new T.Quaternion(), qB = new T.Quaternion(), e = new T.Euler(), m4 = new T.Matrix4(), up = new T.Vector3(0, 1, 0);
    function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
    function smooth(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
    function backOut(x) { x = clamp(x, 0, 1); var s = 1.4; x -= 1; return x * x * ((s + 1) * x + s) + 1; }

    var CX = 0, CZ = -1.6, RX = 7.0, RZ = 3.9, CY = 8.1;
    c.on('frame', function (dt, st) {
      var n = items.length; if (!n) return;
      var p = st.p, t = st.t, inSign = st.sign > 0.5;
      root.visible = !inSign;
      var spin = reduced ? 0 : t * (Math.PI * 2 / 48);
      for (var k = 0; k < n; k++) {
        var it = items[k], g = it.g;
        g.visible = true;
        // resting pose on the table
        var r = REST[k % REST.length];
        var rx = r[0], rz = r[1];
        // orbit pose
        var th = spin + k * (Math.PI * 2 / n) + 0.35;
        var ox = CX + Math.sin(th) * RX, oz = CZ + Math.cos(th) * RZ;
        var oy = CY + Math.cos(th) * 0.9 + (reduced ? 0 : Math.sin(t * 0.9 + it.seed) * 0.28) + (n > 3 ? (k % 2 ? -0.55 : 0.35) : 0);
        // progress of this photo's flight (staggered within the opening)
        var s0 = 0.38 + k * 0.055, f = clamp((p - s0) / 0.32, 0, 1);
        var fp = backOut(f), fl = smooth(f);
        g.position.set(
          rx + (ox - rx) * fp,
          0.03 + (oy - 0.03) * fp + Math.sin(Math.PI * fl) * 2.2,
          rz + (oz - rz) * fp
        );
        // resting rotation: lying flat, turned a little
        e.set(-Math.PI / 2, 0, r[2]); qA.setFromEuler(e);
        // flying rotation: face the camera, with a gentle flutter
        v.set(cam.position.x, g.position.y + (cam.position.y - g.position.y) * 0.35, cam.position.z);
        m4.lookAt(v, g.position, up); qB.setFromRotationMatrix(m4);
        if (!reduced) { e.set(Math.sin(t * 1.3 + it.seed) * 0.06, Math.sin(t * 0.7 + it.seed) * 0.12, Math.sin(t * 1.1 + it.seed * 2) * 0.07); qA2.setFromEuler(e); qB.multiply(qA2); }
        // a full spin while flying up
        if (f > 0 && f < 1 && !reduced) { e.set(0, (1 - fl) * Math.PI * 2, 0); qA2.setFromEuler(e); qB.multiply(qA2); }
        g.quaternion.copy(qA).slerp(qB, fl);
        var sc = 0.62 + 0.38 * fl; g.scale.setScalar(sc);
      }
    });
  }
  // photos.js may report photos before the 3D card exists
  window.__photo3dSet = function (list) { window.__photo3dPending = list; };
  boot();
})();
