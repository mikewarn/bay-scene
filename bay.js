/* Burnout Badge Co. — Bay 01, with the DNR ambulance parked inside.
   Load this with a plain <script src> placed right after the hero's </section>, ahead of the inline bay door script:
   it builds the bay first, and the inline one then sees .bbc-bay already there and stands down (so if this file
   ever fails to load, the original door still works). */
(() => {
  "use strict";
  const hero = document.getElementById("bbc-scroll-craft-1");
  if (!hero || hero.querySelector(".bbc-bay")) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !window.WebGLRenderingContext) return;
  window.__bbcBayOK = true;                       // the hero's scroll timeline makes room for the door
  const bay = window.__bbcBay = window.__bbcBay || { p: 0 };
  // the door now also walks you up to the ambulance, so it takes a longer share of the pinned scroll
  // (read by the hero script: DOOR = window.__bbcBayShare, end = window.__bbcBayEnd)
  window.__bbcBayShare = 1.25;
  window.__bbcBayEnd = "+=365%";

  const HERE = (document.currentScript && document.currentScript.src) || "https://mikewarn.github.io/bay-scene/bay.js";
  const MODEL_URL = new URL("models/ambulance.glb", HERE).href;
  const EX = "https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/";

  { // once you're inside, the bay stays on as a dimmed backdrop behind the logo and tagline
    const st = document.createElement("style");
    st.textContent = "#bbc-scroll-craft-1 .bbc-bay.bg{z-index:1}";
    document.head.appendChild(st);
  }

  const wrap = document.createElement("div");
  wrap.className = "bbc-bay"; wrap.setAttribute("aria-hidden", "true");
  wrap.innerHTML = '<canvas></canvas><div class="bbc-bay-cue">Scroll to open<i></i></div>';
  hero.appendChild(wrap);
  const cv = wrap.querySelector("canvas"), cue = wrap.querySelector(".bbc-bay-cue");
  { // film grain for the scene
    const g = document.createElement("canvas"); g.width = g.height = 160; const gx = g.getContext("2d"), id = gx.createImageData(160, 160);
    for (let i = 0; i < id.data.length; i += 4) { const v = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
    gx.putImageData(id, 0, 0); wrap.style.setProperty("--bbc-grain", `url(${g.toDataURL()})`);
  }
  // if the door can't be drawn, it gets out of the way (the hero then just waits a moment longer on its first scroll)
  const fail = () => { window.__bbcBayOK = false; wrap.remove(); };

  const THREE_URL = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";
  const FONT = '"Big Shoulders Stencil Display", Impact, "Arial Narrow", sans-serif';
  const MONO = '"IBM Plex Mono", ui-monospace, monospace';
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const mobile = matchMedia("(max-width: 760px), (pointer: coarse)").matches;
  const buzz = (p) => { try { if (!fine && navigator.vibrate) navigator.vibrate(p); } catch (e) { void e; } };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const seg = (x, a, b) => clamp((x - a) / (b - a), 0, 1);
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const lerp = (a, b, k) => a + (b - a) * k;
  const rnd = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  const mk = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const loadScript = (src) => new Promise((res, rej) => { if (window.THREE) return res(); const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  const loadExtra = (src, ready) => new Promise((res, rej) => { if (ready()) return res(); const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });

  let THREE, renderer, scene, camera, door, slats = [], lamps = [], lights = {}, glowR, glowB, drizzle = null, started = 0, reflRT = null, reflMat = null, mist = [], ground = [];
  // inside the bay: the ceiling strips, the key light on the rear doors, the ambulance's own strobe glows,
  // and where the camera ends up (filled in once the model has loaded)
  const inside = { strips: [], cones: [], key: null, glows: [], amb: null, rearZ: -5.5, logo: null, corners: null, D: 15, W: 7.2, CH: 4.6 };

  /* ---------- painted textures ---------- */
  function fitFont(x, text, weight, size, fam, maxW) {
    x.font = `${weight} ${size}px ${fam}`;
    const w = x.measureText(text).width;
    if (w > maxW) x.font = `${weight} ${Math.floor(size * maxW / w)}px ${fam}`;
  }
  function grime(x, w, h, n, col, rMax) { for (let i = 0; i < n; i++) { x.fillStyle = `rgba(${col},${0.03 + rnd() * 0.08})`; x.beginPath(); x.arc(rnd() * w, rnd() * h, 2 + rnd() * rMax, 0, 7); x.fill(); } }
  // the painted block wall, and a matching bump map so the mortar joints sit back and the faces are pitted
  function wallCanvas() {
    const c = mk(1024, 512), x = c.getContext("2d"), b = mk(1024, 512), y = b.getContext("2d");
    x.fillStyle = "#5c5a56"; x.fillRect(0, 0, 1024, 512);
    y.fillStyle = "#1c1c1c"; y.fillRect(0, 0, 1024, 512);
    const bw = 256, bh = 128;
    for (let r = 0; r < 4; r++) for (let i = -1; i < 5; i++) {
      const l = i * bw + (r % 2) * bw / 2, t = r * bh, v = 102 + rnd() * 18;
      x.fillStyle = `rgb(${v},${v - 2},${v - 6})`; x.fillRect(l + 4, t + 4, bw - 8, bh - 8);
      const g = y.createLinearGradient(0, t, 0, t + bh); g.addColorStop(0, "#8a8a8a"); g.addColorStop(0.1, "#cfcfcf"); g.addColorStop(0.9, "#c6c6c6"); g.addColorStop(1, "#7c7c7c");
      y.fillStyle = g; y.fillRect(l + 4, t + 4, bw - 8, bh - 8);
      for (let k = 0; k < 80; k++) { const px = l + rnd() * bw, py = t + rnd() * bh, s = 1 + rnd() * 3; x.fillStyle = `rgba(0,0,0,${rnd() * 0.12})`; x.fillRect(px, py, s, s); y.fillStyle = `rgba(0,0,0,${0.25 + rnd() * 0.4})`; y.fillRect(px, py, s, s); }
      if (rnd() < 0.3) { const cx = l + (rnd() < 0.5 ? 5 : bw - 20), cy = t + (rnd() < 0.5 ? 5 : bh - 15); x.fillStyle = "rgba(72,70,66,.85)"; x.fillRect(cx, cy, 15, 10); y.fillStyle = "#3a3a3a"; y.fillRect(cx, cy, 15, 10); }
    }
    grime(x, 1024, 512, 140, "30,26,22", 10);
    c.bump = b;
    return c;
  }
  // water and rust streaks: down from the roofline, under the wall packs and the sign; grime rising from the ground.
  // Covers the wall from x -5..5 and y 0..10, with the doorway left clear
  function stainCanvas() {
    const c = mk(1024, 1024), x = c.getContext("2d");
    const X = (v) => (v + 5) / 10 * 1024, Y = (v) => (10 - v) / 10 * 1024;
    const drip = (px, py, len, w, col, a) => { const g = x.createLinearGradient(0, py, 0, py + len); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(px - w / 2, py, w, len); };
    for (let i = 0; i < 60; i++) drip(rnd() * 1024, 0, 80 + rnd() * 320, 4 + rnd() * 18, "28,24,20", 0.35 + rnd() * 0.25);
    [-1, 1].forEach((s) => { for (let i = 0; i < 9; i++) drip(X(s * (W / 2 + 0.75) - 0.16 + rnd() * 0.32), Y(H + 0.22), 60 + rnd() * 220, 2 + rnd() * 5, "88,52,24", 0.45); });
    for (let i = 0; i < 16; i++) drip(X(-1.9 + rnd() * 3.8), Y(H + 0.37), 8 + rnd() * 16, 2 + rnd() * 5, "60,40,22", 0.5);
    const g = x.createLinearGradient(0, Y(1.3), 0, Y(0)); g.addColorStop(0, "rgba(18,16,13,0)"); g.addColorStop(1, "rgba(18,16,13,.6)");
    x.fillStyle = g; x.fillRect(0, Y(1.3), 1024, Y(0) - Y(1.3));
    x.clearRect(X(-W / 2 - 0.15), Y(H + 0.14), X(W / 2 + 0.15) - X(-W / 2 - 0.15), 1024);
    return c;
  }
  // a wall pack's prismatic lens: warm, with horizontal prism lines, darker at the edges, a little grime and a few bugs
  // (glow = the brightness map for the light it gives off)
  function lensCanvas(glow) {
    const c = mk(256, 128), x = c.getContext("2d"), g = x.createRadialGradient(128, 64, 10, 128, 64, 150);
    g.addColorStop(0, glow ? "#ffffff" : "#fff3e0"); g.addColorStop(1, glow ? "#5a4a3a" : "#b8a690");
    x.fillStyle = g; x.fillRect(0, 0, 256, 128);
    for (let yy = 0; yy < 128; yy += 4) { x.fillStyle = `rgba(0,0,0,${glow ? 0.18 : 0.1})`; x.fillRect(0, yy, 256, 1); x.fillStyle = "rgba(255,255,255,.18)"; x.fillRect(0, yy + 2, 256, 1); }
    const r = (() => { let s = 31; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
    for (let i = 0; i < 9; i++) { x.fillStyle = `rgba(20,14,8,${0.5 + r() * 0.4})`; x.beginPath(); x.ellipse(r() * 256, 70 + r() * 55, 2 + r() * 4, 1 + r() * 2, r() * 3, 0, 7); x.fill(); }
    const d = x.createLinearGradient(0, 70, 0, 128); d.addColorStop(0, "rgba(60,45,30,0)"); d.addColorStop(1, "rgba(60,45,30,.45)"); x.fillStyle = d; x.fillRect(0, 70, 256, 58);
    return c;
  }
  // a soft trapezoid of light under a lamp
  function coneCanvas() {
    const c = mk(256, 512), x = c.getContext("2d");
    for (let yy = 0; yy < 512; yy++) {
      const k = yy / 512, half = 18 + k * 110, a = 0.9 * Math.pow(1 - k, 1.6);
      const g = x.createLinearGradient(128 - half, 0, 128 + half, 0);
      g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.5, `rgba(255,255,255,${a})`); g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g; x.fillRect(128 - half, yy, half * 2, 1);
    }
    return c;
  }
  function concreteCanvas() {
    const c = mk(1024, 1024), x = c.getContext("2d");
    x.fillStyle = "#3b3c3d"; x.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 9000; i++) { const v = rnd() * 255 | 0; x.fillStyle = `rgba(${v},${v},${v},0.05)`; x.fillRect(rnd() * 1024, rnd() * 1024, 2, 2); }
    grime(x, 1024, 1024, 90, "15,13,10", 40);
    x.strokeStyle = "rgba(0,0,0,.45)"; x.lineWidth = 4;
    [0, 512].forEach((p) => { x.beginPath(); x.moveTo(p, 0); x.lineTo(p, 1024); x.stroke(); x.beginPath(); x.moveTo(0, p); x.lineTo(1024, p); x.stroke(); });
    return c;
  }
  function puddleCanvas() {
    const c = mk(512, 512), x = c.getContext("2d");
    x.fillStyle = "#d8d8d8"; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9; i++) {
      const px = rnd() * 512, py = rnd() * 512, r = 14 + rnd() * 40, g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, "rgba(120,120,120,.9)"); g.addColorStop(0.7, "rgba(150,150,150,.5)"); g.addColorStop(1, "rgba(216,216,216,0)");
      x.fillStyle = g; x.beginPath(); x.ellipse(px, py, r * 1.4, r * 0.8, rnd() * 3, 0, 7); x.fill();
    }
    return c;
  }
  function radial(stops, size = 256) { const c = mk(size, size), x = c.getContext("2d"), g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2); stops.forEach((s) => g.addColorStop(s[0], s[1])); x.fillStyle = g; x.fillRect(0, 0, size, size); return c; }
  // the door: off-white steel with a big stencilled bay number, and wear
  function doorCanvas(W, H) {
    const cw = 1400, ch = Math.round(cw * H / W), c = mk(cw, ch), x = c.getContext("2d");
    const g = x.createLinearGradient(0, 0, 0, ch); g.addColorStop(0, "#c9ccca"); g.addColorStop(1, "#a9adab");
    x.fillStyle = g; x.fillRect(0, 0, cw, ch);
    for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(60,55,45,${rnd() * 0.06})`; x.fillRect(rnd() * cw, rnd() * ch, 1 + rnd() * 3, 6 + rnd() * 40); }
    x.textAlign = "center"; x.textBaseline = "alphabetic";
    fitFont(x, "BAY 01", 900, Math.round(ch * 0.42), FONT, cw * 0.8);
    x.fillStyle = "#a3242a"; x.fillText("BAY 01", cw / 2, ch * 0.6);
    fitFont(x, "KEEP CLEAR · EMERGENCY ACCESS", 900, Math.round(ch * 0.075), FONT, cw * 0.7);
    x.fillStyle = "#14223d"; x.fillText("KEEP CLEAR · EMERGENCY ACCESS", cw / 2, ch * 0.74);
    // a hazard band along the bottom
    const by = ch * 0.86, bh = ch * 0.06;
    x.save(); x.beginPath(); x.rect(0, by, cw, bh); x.clip(); x.fillStyle = "#e8b40c"; x.fillRect(0, by, cw, bh); x.fillStyle = "#16171a";
    for (let i = -2; i < 40; i++) { x.beginPath(); x.moveTo(i * 60, by + bh); x.lineTo(i * 60 + 30, by + bh); x.lineTo(i * 60 + 30 + bh, by); x.lineTo(i * 60 + bh, by); x.fill(); }
    x.restore();
    // wear: scuffs knocked out of the paint, rust at the bottom
    x.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 260; i++) { x.globalAlpha = 0.2 + rnd() * 0.5; x.fillRect(rnd() * cw, rnd() * ch * 0.85, 1 + rnd() * 6, 1 + rnd() * 2); }
    x.globalAlpha = 1; x.globalCompositeOperation = "destination-over"; x.fillStyle = "#b9bcba"; x.fillRect(0, 0, cw, ch);
    x.globalCompositeOperation = "source-over";
    const rg = x.createLinearGradient(0, ch * 0.82, 0, ch); rg.addColorStop(0, "rgba(90,52,24,0)"); rg.addColorStop(1, "rgba(90,52,24,.5)");
    x.fillStyle = rg; x.fillRect(0, ch * 0.82, cw, ch * 0.18);
    for (let i = 0; i < 30; i++) { const px = rnd() * cw, len = 20 + rnd() * 120, dg = x.createLinearGradient(0, ch - len, 0, ch); dg.addColorStop(0, "rgba(110,60,25,0)"); dg.addColorStop(1, "rgba(110,60,25,.5)"); x.fillStyle = dg; x.fillRect(px, ch - len, 2 + rnd() * 4, len); }
    return c;
  }
  function slatBump(n) {
    const c = mk(8, 64 * n), x = c.getContext("2d");
    for (let i = 0; i < n; i++) { const g = x.createLinearGradient(0, i * 64, 0, i * 64 + 64); g.addColorStop(0, "#202020"); g.addColorStop(0.12, "#d0d0d0"); g.addColorStop(0.5, "#9a9a9a"); g.addColorStop(0.86, "#e0e0e0"); g.addColorStop(1, "#101010"); x.fillStyle = g; x.fillRect(0, i * 64, 8, 64); }
    return c;
  }
  function signCanvas() {
    const c = mk(1024, 200), x = c.getContext("2d");
    x.fillStyle = "#10192c"; x.fillRect(0, 0, 1024, 200);
    x.strokeStyle = "#c9a463"; x.lineWidth = 6; x.strokeRect(12, 12, 1000, 176);
    x.fillStyle = "#f2efe6"; x.textAlign = "center"; x.textBaseline = "middle";
    fitFont(x, "BURNOUT BADGE CO.", 900, 108, FONT, 940); x.fillText("BURNOUT BADGE CO.", 512, 92);
    x.font = `600 24px ${MONO}`; x.fillStyle = "#e05d5f"; x.fillText("EST. 2023", 512, 160);
    x.fillRect(512 - 150, 159, 70, 2); x.fillRect(512 + 80, 159, 70, 2);   // a short rule either side
    grime(x, 1024, 200, 80, "0,0,0", 6);
    return c;
  }
  function stencilText(text, w, h, color, size) {
    const c = mk(w, h), x = c.getContext("2d");
    x.fillStyle = color; x.textAlign = "center"; x.textBaseline = "middle"; fitFont(x, text, 900, size, FONT, w * 0.94); x.fillText(text, w / 2, h / 2);
    x.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 500; i++) { x.globalAlpha = rnd() * 0.8; x.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 4, 1 + rnd() * 2); }
    return c;
  }
  function hazardCanvas() {
    const c = mk(64, 512), x = c.getContext("2d");
    x.fillStyle = "#f2b705"; x.fillRect(0, 0, 64, 512); x.fillStyle = "#151515";
    for (let i = -2; i < 12; i++) { x.beginPath(); x.moveTo(0, i * 56); x.lineTo(64, i * 56 - 40); x.lineTo(64, i * 56 - 12); x.lineTo(0, i * 56 + 28); x.fill(); }
    grime(x, 64, 512, 60, "20,15,10", 6);
    return c;
  }

  /* ---------- the station front ---------- */
  const W = 4.2, H = 3.6, N = 14, SH = H / N;
  function build() {
    const tex = (c, srgb = true, rep) => { const t = new THREE.CanvasTexture(c); if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; };
    const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.85, metalness: 0 }, o));
    const box = (w, h, d, m, x, y, z, par) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); (par || scene).add(o); return o; };
    const plane = (w, h, m, x, y, z, par) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); (par || scene).add(o); return o; };
    const shadowTex = tex(radial([[0, "rgba(0,0,0,.75)"], [0.6, "rgba(0,0,0,.35)"], [1, "rgba(0,0,0,0)"]]), false);

    const wc = wallCanvas(), wallTex = tex(wc), wallBump = tex(wc.bump, false);
    const wallMat = (w, h) => {
      const rep = (src) => { const t = src.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / 3.2, h / 1.6); return t; };
      return std({ map: rep(wallTex), bumpMap: rep(wallBump), bumpScale: 0.045, color: 0x6f6d6a, roughness: 0.95 });
    };
    const side = 9 - W / 2;
    box(side, 10, 0.5, wallMat(side, 10), -(W / 2 + side / 2), 5, -0.25);
    box(side, 10, 0.5, wallMat(side, 10), (W / 2 + side / 2), 5, -0.25);
    box(W, 10 - H, 0.5, wallMat(W, 10 - H), 0, H + (10 - H) / 2, -0.25);
    // the jambs' inner faces, so the opening has depth as you walk through
    const jamb = std({ color: 0x2a2c30, roughness: 0.7 });
    box(0.02, H, 0.5, jamb, -W / 2 + 0.01, H / 2, -0.25); box(0.02, H, 0.5, jamb, W / 2 - 0.01, H / 2, -0.25); box(W, 0.02, 0.5, jamb, 0, H - 0.01, -0.25);
    // streaks and grime over the wall
    plane(10, 10, new THREE.MeshStandardMaterial({ map: tex(stainCanvas()), transparent: true, depthWrite: false, roughness: 0.95 }), 0, 5, 0.004);
    const band = std({ color: 0x5a1015, roughness: 0.7 });
    box(side, 0.32, 0.02, band, -(W / 2 + side / 2), 1.05, 0.01); box(side, 0.32, 0.02, band, (W / 2 + side / 2), 1.05, 0.01);
    const hz = tex(hazardCanvas());
    box(0.14, H, 0.08, std({ map: hz, roughness: 0.7 }), -W / 2 - 0.07, H / 2, 0.02);
    box(0.14, H, 0.08, std({ map: hz, roughness: 0.7 }), W / 2 + 0.07, H / 2, 0.02);
    box(W + 0.28, 0.14, 0.1, std({ color: 0x2a2d31, roughness: 0.5, metalness: 0.6 }), 0, H + 0.07, 0.03);
    const navy = std({ color: 0x0d1424 });
    box(3.9, 0.76, 0.08, [navy, navy, navy, navy, std({ map: tex(signCanvas()), roughness: 0.55, metalness: 0.2 }), navy], 0, H + 0.75, 0.05);
    [-1, 1].forEach((s) => {
      // an LED wall pack: mounting plate, a tapered die-cast body with cooling fins, a photocell on top, and a prismatic
      // lens (with a little road grime and a few bugs in it) set in a bezel; the conduit comes in at the side
      const fx = new THREE.Group(); fx.position.set(s * (W / 2 + 0.75), H + 0.35, 0); scene.add(fx);
      const body = std({ color: 0x2b2824, roughness: 0.55, metalness: 0.6 }), dk = std({ color: 0x121314, roughness: 0.6, metalness: 0.5 });
      box(0.44, 0.34, 0.03, body, 0, 0, 0.015, fx);
      [[-0.18, 0.13], [0.18, 0.13], [-0.18, -0.13], [0.18, -0.13]].forEach(([bx, by]) => { const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 8), dk); sc.rotation.x = Math.PI / 2; sc.position.set(bx, by, 0.034); fx.add(sc); });
      const hg = new THREE.BoxGeometry(0.38, 0.26, 0.24), hp = hg.attributes.position;
      for (let k = 0; k < hp.count; k++) if (hp.getY(k) > 0 && hp.getZ(k) > 0) hp.setY(k, hp.getY(k) - 0.07);   // the top slopes down to the front
      hp.needsUpdate = true; hg.computeVertexNormals();
      const hs = new THREE.Mesh(hg, body); hs.position.set(0, 0, 0.15); fx.add(hs);
      for (let k = 0; k < 7; k++) { const fin = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.028, 0.2), body); fin.rotation.x = 0.284; fin.position.set(-0.15 + k * 0.05, 0.108, 0.15); fx.add(fin); }
      const pc = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.022, 14), dk); pc.position.set(0.12 * s, 0.135, 0.07); fx.add(pc);
      box(0.33, 0.165, 0.012, dk, 0, -0.045, 0.268, fx);
      const lensMat = std({ map: tex(lensCanvas()), emissive: 0xffd9a8, emissiveMap: tex(lensCanvas(true)), emissiveIntensity: 1.6, roughness: 0.25, metalness: 0 });
      plane(0.3, 0.135, lensMat, 0, -0.045, 0.275, fx);
      const under = plane(0.3, 0.17, lensMat, 0, -0.131, 0.15, fx); under.rotation.x = Math.PI / 2;
      const fit = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.07, 12), dk); fit.rotation.z = Math.PI / 2; fit.position.set(s * 0.245, -0.02, 0.04); fx.add(fit);
      // warm light washing down the wall under it
      const wash = plane(1.7, 2.4, new THREE.MeshBasicMaterial({ map: tex(radial([[0, "rgba(255,210,150,.55)"], [1, "rgba(255,190,120,0)"]])), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0.35 }), s * (W / 2 + 0.75), H - 0.35, 0.012);
      wash.scale.y = 1;
      const l = new THREE.SpotLight(0xffc98a, 2.4, 10, 1.05, 0.65, 2); l.position.set(s * (W / 2 + 0.75), H + 0.2, 0.36);
      l.target.position.set(s * (W / 2 + 0.75), 0, 1.6); scene.add(l, l.target);
      if (!mobile) { l.castShadow = true; l.shadow.mapSize.set(512, 512); l.shadow.bias = -0.0006; l.shadow.radius = 3; }
      const halo = plane(1.3, 1.3, new THREE.MeshBasicMaterial({ map: tex(radial([[0, "rgba(255,220,170,.9)"], [0.15, "rgba(255,200,140,.35)"], [1, "rgba(255,180,120,0)"]])), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0.55 }), s * (W / 2 + 0.75), H + 0.3, 0.3);
      halo.renderOrder = 2;
      lamps.push({ spot: l, halo, lens: lensMat, wash, flick: s > 0, k: 1, until: 0 });
    });
    const yel = std({ color: 0xe8b40c, roughness: 0.45, metalness: 0.1 }), refl = std({ color: 0xdedede, roughness: 0.25, metalness: 0.4 });
    [-1, 1].forEach((s) => {
      const bx = s * (W / 2 + 0.55);
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.1, 24), yel); b.position.set(bx, 0.55, 0.6); scene.add(b);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.12, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), yel); cap.position.set(bx, 1.1, 0.6); scene.add(cap);
      [0.78, 0.9].forEach((y) => { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.123, 0.123, 0.06, 24, 1, true), refl); r.position.set(bx, y, 0.6); scene.add(r); });
      const sh = plane(0.7, 0.7, new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: shadowTex, transparent: true, depthWrite: false }), bx, 0.005, 0.6); sh.rotation.x = -Math.PI / 2;
    });
    // the apron out front (it stops at the door: beyond it the hero shows through)
    const puddles = tex(puddleCanvas(), false, [5, 3]);
    const apron = plane(30, 14, std({ map: tex(concreteCanvas(), true, [3, 2]), roughnessMap: puddles, roughness: 1, metalness: 0.1, envMapIntensity: 0.6 }), 0, 0, 7);
    // real reflections on the wet apron: the scene drawn upside down (each frame, into reflRT) and laid over the ground,
    // strongest in the puddles, rippling with the rain
    reflRT = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: true });
    reflMat = new THREE.ShaderMaterial({
      uniforms: { tRefl: { value: reflRT.texture }, tMask: { value: puddles }, uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: [
        "uniform sampler2D tRefl, tMask; uniform vec2 uRes; uniform float uTime; varying vec2 vUv;",
        "void main(){",
        "  float wet = smoothstep(0.25, 0.75, 1.0 - texture2D(tMask, vUv * vec2(5.0, 3.0)).r);",
        "  float k = 0.16 + 0.84 * wet;",
        "  vec2 rip = vec2(sin(vUv.y * 900.0 + uTime * 6.0) + sin(vUv.x * 700.0 - uTime * 4.0), cos(vUv.x * 800.0 + uTime * 5.0)) * 0.0014 * (0.35 + wet);",
        "  vec3 c = texture2D(tRefl, gl_FragCoord.xy / uRes + rip).rgb;",
        "  float fade = smoothstep(0.0, 0.08, vUv.y);",
        "  gl_FragColor = vec4(c * k * 0.95 * fade, 1.0);",
        "}"].join("\n"),
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const wetRefl = plane(30, 14, reflMat, 0, 0.003, 7); wetRefl.rotation.x = -Math.PI / 2; wetRefl.renderOrder = 1;
    apron.rotation.x = -Math.PI / 2;
    const line = plane(W + 0.6, 0.12, std({ color: 0xd7a90e, roughness: 0.6 }), 0, 0.004, 1.15); line.rotation.x = -Math.PI / 2;
    const kc = plane(2.8, 0.7, new THREE.MeshStandardMaterial({ map: tex(stencilText("KEEP CLEAR", 1024, 256, "#e9e4d6", 210)), transparent: true, roughness: 0.8, depthWrite: false }), 0, 0.006, 2.1);
    kc.rotation.x = -Math.PI / 2;

    // conduit out to the wall packs, and a key box by the door
    const conduit = std({ color: 0x3b3e43, roughness: 0.5, metalness: 0.7 });
    [-1, 1].forEach((s) => { const cnd = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.4, 10), conduit); cnd.rotation.z = Math.PI / 2; cnd.position.set(s * (W / 2 + 0.93 + 1.7), H + 0.33, 0.04); scene.add(cnd); });
    box(0.26, 0.32, 0.12, std({ color: 0x7a1a1d, roughness: 0.45, metalness: 0.5 }), W / 2 + 0.62, 1.6, 0.06);
    box(0.07, 0.07, 0.02, std({ color: 0xc9a463, metalness: 1, roughness: 0.35 }), W / 2 + 0.62, 1.64, 0.13);
    // light falling from the wall packs, and its reflection on the wet apron
    const coneTex = tex(coneCanvas());
    const add = (m) => new THREE.MeshBasicMaterial(Object.assign({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }, m));
    const streak = tex(radial([[0, "rgba(255,255,255,.9)"], [0.35, "rgba(255,255,255,.35)"], [1, "rgba(255,255,255,0)"]]));
    [-1, 1].forEach((s) => {
      const lx = s * (W / 2 + 0.75);
      plane(2.4, 3.4, add({ map: coneTex, color: 0xffcf96, opacity: 0.16 }), lx, H + 0.2 - 1.7, 0.5);
      const rf = plane(0.55, 4.2, add({ map: streak, color: 0xffc27a, opacity: 0.14 }), lx, 0.009, 2.3); rf.rotation.x = -Math.PI / 2;
    });
    const df = plane(W * 0.9, 1.6, add({ map: streak, color: 0x9fb3d0, opacity: 0.1 }), 0, 0.009, 0.9); df.rotation.x = -Math.PI / 2;
    // where the wall meets the ground
    const ao = mk(8, 128), ax = ao.getContext("2d"), ag = ax.createLinearGradient(0, 0, 0, 128); ag.addColorStop(0, "rgba(0,0,0,.7)"); ag.addColorStop(1, "rgba(0,0,0,0)"); ax.fillStyle = ag; ax.fillRect(0, 0, 8, 128);
    const aoP = plane(18, 0.9, new THREE.MeshBasicMaterial({ map: tex(ao, false), transparent: true, depthWrite: false }), 0, 0.007, 0.45); aoP.rotation.x = -Math.PI / 2;
    // low fog drifting over the apron
    const fogC = mk(512, 128), fx = fogC.getContext("2d");
    for (let i = 0; i < 26; i++) { const px = rnd() * 512, py = 40 + rnd() * 50, r = 30 + rnd() * 60, g = fx.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, "rgba(255,255,255,.5)"); g.addColorStop(1, "rgba(255,255,255,0)"); fx.fillStyle = g; fx.beginPath(); fx.ellipse(px, py, r * 1.8, r * 0.5, 0, 0, 7); fx.fill(); }
    for (let i = 0; i < 3; i++) {
      const ft = tex(fogC); ft.wrapS = THREE.RepeatWrapping; ft.offset.x = rnd();
      const f = plane(14, 1.6, new THREE.MeshBasicMaterial({ map: ft, color: 0x9aa8bf, transparent: true, depthWrite: false, opacity: 0.09, fog: false }), 0, 0.55 + i * 0.12, 1.4 + i * 1.3);
      f.userData.drift = 0.012 + i * 0.006; mist.push(f);
    }
    // a light drizzle
    const DN = 520, dp = new Float32Array(DN * 6);
    for (let i = 0; i < DN; i++) { const px = -7 + rnd() * 14, py = rnd() * 8, pz = 0.4 + rnd() * 6; dp.set([px, py, pz, px + 0.015, py + 0.2, pz], i * 6); }
    const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(dp, 3));
    drizzle = new THREE.LineSegments(dg, new THREE.LineBasicMaterial({ color: 0xaab9d0, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    scene.add(drizzle);

    // the door
    door = new THREE.Group(); door.position.set(0, 0, -0.14); scene.add(door);
    const faceMat = std({ map: tex(doorCanvas(W, H)), bumpMap: tex(slatBump(N), false), bumpScale: 0.03, roughness: 0.5, metalness: 0.35, envMapIntensity: 0.8 });
    const edgeMat = std({ color: 0x8d918f, roughness: 0.5, metalness: 0.5 });
    for (let i = 0; i < N; i++) {
      const g = new THREE.BoxGeometry(W - 0.02, SH * 0.98, 0.05), uv = g.attributes.uv, v0 = 1 - (i + 1) / N, v1 = 1 - i / N;
      for (let k = 16; k < 20; k++) uv.setY(k, v0 + uv.getY(k) * (v1 - v0));
      uv.needsUpdate = true;
      const s = new THREE.Mesh(g, [edgeMat, edgeMat, edgeMat, edgeMat, faceMat, edgeMat]);
      s.position.set(0, H - SH * (i + 0.5), 0); door.add(s); slats.push(s);
    }
    box(W + 0.02, 0.07, 0.09, std({ color: 0x2b2e33, roughness: 0.4, metalness: 0.7 }), 0, 0.035, 0, door);
    box(0.36, 0.05, 0.06, std({ color: 0x1a1c20, roughness: 0.4, metalness: 0.8 }), 0.9, 0.5, 0.05, door);

    // night, wall packs, and the strobes off to each side
    scene.add(new THREE.HemisphereLight(0x2c3a5a, 0x0a0b0d, 0.3));
    const key = new THREE.DirectionalLight(0xaebfe0, 0.2); key.position.set(3, 8, 10); scene.add(key);
    lights.red = new THREE.PointLight(0xff2a2a, 0, 13, 2); lights.red.position.set(-4.6, 0.9, 3.6); scene.add(lights.red);
    lights.blue = new THREE.PointLight(0x2f5bff, 0, 13, 2); lights.blue.position.set(4.6, 0.9, 3.6); scene.add(lights.blue);
    const glow = (c) => new THREE.MeshBasicMaterial({ map: tex(radial([[0, c], [1, "rgba(0,0,0,0)"]])), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
    glowR = plane(9, 9, glow("rgba(255,40,40,.55)"), -5.5, 0.01, 4.5); glowR.rotation.x = -Math.PI / 2;
    glowB = plane(9, 9, glow("rgba(60,100,255,.55)"), 5.5, 0.01, 4.5); glowB.rotation.x = -Math.PI / 2;
  }

  /* ---------- inside the bay ---------- */
  // painted block walls, a sealed concrete floor with the bay's lines, strip lights overhead, lockers down one side,
  // and the ambulance parked nose-in, its rear doors (and the DNR logo) facing you as you come through the doorway
  function buildInside() {
    const tex = (c, srgb = true, rep) => { const t = new THREE.CanvasTexture(c); if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; };
    const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.85, metalness: 0 }, o));
    const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); scene.add(o); return o; };
    const plane = (w, h, m, x, y, z) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); scene.add(o); return o; };
    const flat = (o) => { o.rotation.x = -Math.PI / 2; return o; };
    const { D, W: IW, CH } = inside, z0 = -0.5, zb = z0 - D, zc = z0 - D / 2;

    const wc = wallCanvas();
    const wallMat = (w, h, color) => {
      const rep = (c, srgb) => tex(c, srgb, [w / 3.2, h / 1.6]);
      return std({ map: rep(wc, true), bumpMap: rep(wc.bump, false), bumpScale: 0.04, color, roughness: 0.92 });
    };
    // floor (it runs out under the doorway to meet the apron), walls, back wall, ceiling
    flat(plane(IW, D + 0.5, std({ map: tex(concreteCanvas(), true, [IW / 4, (D + 0.5) / 4]), color: 0x8d8f92, roughness: 0.75, metalness: 0.05 }), 0, 0.002, -(D + 0.5) / 2));
    [-1, 1].forEach((s) => box(0.4, CH, D, wallMat(D, CH, 0x8c8a85), s * (IW / 2 + 0.2), CH / 2, zc));
    box(IW, CH, 0.4, wallMat(IW, CH, 0x8c8a85), 0, CH / 2, zb - 0.2);
    box(IW + 0.8, 0.2, D, std({ color: 0x14171c, roughness: 0.9 }), 0, CH + 0.1, zc);
    // the red band carries on round the inside walls
    const band = std({ color: 0x5a1015, roughness: 0.7 });
    [-1, 1].forEach((s) => box(0.02, 0.32, D, band, s * (IW / 2 - 0.01), 1.05, zc));
    box(IW, 0.32, 0.02, band, 0, 1.05, zb + 0.01);

    // the bay's lines: yellow either side, a hazard stop bar, and the bay number by the door
    const yel = std({ color: 0xd9ad12, roughness: 0.6 });
    [-1, 1].forEach((s) => flat(plane(0.12, D - 2.6, yel, s * 1.85, 0.004, z0 - 1.4 - (D - 2.6) / 2)));
    const stop = flat(plane(0.3, 3.82, std({ map: tex(hazardCanvas()), roughness: 0.7 }), 0, 0.005, inside.rearZ + 1.15)); stop.rotation.z = Math.PI / 2;
    flat(plane(2.4, 0.9, new THREE.MeshStandardMaterial({ map: tex(stencilText("BAY 01", 1024, 384, "#d9ad12", 300)), transparent: true, roughness: 0.8, depthWrite: false }), 0, 0.006, -1.7));

    // lockers down the left wall, a hose reel and an extinguisher cabinet on the right
    const steel = std({ color: 0x2a3446, roughness: 0.55, metalness: 0.55 }), dk = std({ color: 0x0f1114, roughness: 0.6, metalness: 0.5 });
    for (let i = 0; i < 6; i++) {
      const lz = zb + 2.2 + i * 0.62;
      box(0.5, 2.0, 0.6, steel, -IW / 2 + 0.25, 1.0, lz);
      box(0.02, 0.5, 0.36, dk, -IW / 2 + 0.51, 1.55, lz);   // vents
    }
    const red = std({ color: 0x8e1b1f, roughness: 0.45, metalness: 0.3 });
    box(0.3, 0.9, 0.7, red, IW / 2 - 0.15, 1.35, zb + 4.5);
    const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.25, 24), red); reel.rotation.z = Math.PI / 2; reel.position.set(IW / 2 - 0.13, 1.6, zb + 7); scene.add(reel);
    const hose = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.07, 10, 28), std({ color: 0xc9b58a, roughness: 0.8 })); hose.rotation.y = Math.PI / 2; hose.position.copy(reel.position).add(new THREE.Vector3(-0.08, 0, 0)); scene.add(hose);

    // strip lights overhead (they flicker on as the door goes up), with a faint haze under each
    const add = (m) => new THREE.MeshBasicMaterial(Object.assign({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }, m));
    const coneTex = tex(coneCanvas());
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
      const lz = z0 - 2 - i * 3.8, lx = s * 1.5;
      box(0.26, 0.09, 1.7, dk, lx, CH - 0.05, lz);
      const tube = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
      const t = flat(plane(0.18, 1.6, tube, lx, CH - 0.1, lz)); t.rotation.x = Math.PI / 2;
      inside.strips.push(tube);
      const c = plane(1.6, 3.4, add({ map: coneTex, color: 0xdfe8ff, opacity: 0 }), lx, CH - 1.8, lz);
      inside.cones.push(c.material);
    }
    // a key light over the rear doors, and a cool fill for the rest of the bay
    const key = new THREE.SpotLight(0xfff0dc, 0, 13, 0.62, 0.7, 2);
    key.position.set(0, CH - 0.2, -1.0); key.target.position.set(0, 1.5, inside.rearZ); scene.add(key, key.target);
    if (!mobile) { key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0005; key.shadow.radius = 3; }
    const fill = new THREE.PointLight(0xc9d6f2, 0, 16, 2); fill.position.set(0, CH - 0.4, zc); scene.add(fill);
    inside.key = key; inside.fill = fill;

    // the ambulance's light bar: its glow (the red and blue strobes move onto it once you're inside)
    const sprite = (c) => new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(radial([[0, c], [0.25, c.replace(/[\d.]+\)$/, ".35)")], [1, "rgba(0,0,0,0)"]])), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false }));
    inside.glows = [sprite("rgba(255,50,50,.95)"), sprite("rgba(70,110,255,.95)")];
    inside.glows.forEach((g) => { g.scale.set(1.3, 1.3, 1); g.visible = false; scene.add(g); });
    lights.red.userData.p0 = lights.red.position.clone(); lights.blue.userData.p0 = lights.blue.position.clone();
  }

  // the model: Draco-compressed GLB, loaded with three's own r128 loaders (same version as the scene)
  function loadAmbulance() {
    return loadExtra(EX + "loaders/GLTFLoader.js", () => THREE.GLTFLoader)
      .then(() => loadExtra(EX + "loaders/DRACOLoader.js", () => THREE.DRACOLoader))
      .then(() => new Promise((res, rej) => {
        const dl = new THREE.DRACOLoader(); dl.setDecoderPath(EX + "libs/draco/gltf/");
        const gl = new THREE.GLTFLoader(); gl.setDRACOLoader(dl);
        gl.load(MODEL_URL, (g) => { dl.dispose(); res(g.scene); }, undefined, rej);
      }))
      .catch((e) => { console.warn("[bbc bay] the ambulance didn't load:", e); return null; });
  }
  function placeAmbulance(root) {
    const V = () => new THREE.Vector3(), B = () => new THREE.Box3();
    // the DNR decals sit right on the bodywork: lift each one a hair off its panel so it always draws on top
    root.traverse((o) => {
      if (!o.isMesh || !/dnr_logo/i.test(o.material.name || "") || !o.geometry.attributes.normal) return;
      const n = V().fromBufferAttribute(o.geometry.attributes.normal, 0).applyQuaternion(o.quaternion).normalize();
      o.position.addScaledVector(n, 0.0025);
    });
    root.rotation.y = -Math.PI / 2;                    // its rear (+X in Blender) turns to face the door
    root.updateMatrixWorld(true);
    let b = B().setFromObject(root);
    root.scale.setScalar(2.85 / b.getSize(V()).y);     // about 2.85 m to the top of the light bar
    root.updateMatrixWorld(true);
    b = B().setFromObject(root);
    root.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, inside.rearZ - b.max.z);
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = !mobile;
      const m = o.material;
      if (m.map) m.map.anisotropy = 4;
      m.envMapIntensity = 0.55;
      if (m.transparent) { m.transparent = false; m.depthWrite = true; m.alphaTest = 0.4; m.polygonOffset = true; m.polygonOffsetFactor = -2; }   // the DNR decals
    });
    scene.add(root);
    const logo = root.getObjectByName("v2_logo_rear"), body = root.getObjectByName("v2_box") || root;
    const bb = B().setFromObject(body), lb = logo ? B().setFromObject(logo) : null;
    inside.logo = lb ? lb.getCenter(V()) : new THREE.Vector3(0, bb.min.y + (bb.max.y - bb.min.y) * 0.55, bb.max.z);
    // the light bar's corners, up on the rear of the box
    inside.corners = [-1, 1].map((s) => new THREE.Vector3(s < 0 ? bb.min.x + 0.18 : bb.max.x - 0.18, bb.max.y - 0.12, bb.max.z + 0.06));
    inside.glows.forEach((g, i) => { g.position.copy(inside.corners[i]); g.visible = true; });
    // a soft contact shadow under it (phones draw no real shadows)
    const all = B().setFromObject(root), sz = all.getSize(V()), c = all.getCenter(V());
    const sc = document.createElement("canvas"); sc.width = sc.height = 128; const sx = sc.getContext("2d"), sg = sx.createRadialGradient(64, 64, 10, 64, 64, 64);
    sg.addColorStop(0, "rgba(0,0,0,.8)"); sg.addColorStop(1, "rgba(0,0,0,0)"); sx.fillStyle = sg; sx.fillRect(0, 0, 128, 128);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(sz.x * 1.25, sz.z * 1.15), new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.set(c.x, 0.008, c.z); scene.add(sh);
    inside.amb = root; shadowDirty = true;
  }

  /* ---------- framing: the door and its sign fill the screen ---------- */
  // (the hero can start below the site header, so the door is framed in the part of it that's on screen)
  let VW = 0, VH = 0, VV = 0, VO = 0; const base = { z: 9, y: 2.3, fov: 40 }, frame = { aspect: 1.6, portrait: false };
  function resize() {
    const w = hero.clientWidth, h = hero.clientHeight;
    // the part of the hero on screen, less the site header laid over its top
    const top = hero.getBoundingClientRect().top, hd = document.getElementById("header");
    const shown = clamp(innerHeight - Math.max(0, top), Math.min(h, 240), h);
    const inset = hd ? clamp(hd.getBoundingClientRect().bottom - Math.max(0, top), 0, shown * 0.35) : 0;
    const vis = Math.round(shown - inset), off = Math.round(h / 2 - (inset + vis / 2));
    if (!w || !h || (w === VW && h === VH && vis === VV && off === VO)) return;
    if (w !== VW || h !== VH) renderer.setSize(w, h, false);
    VW = w; VH = h; VV = vis; VO = off;
    cue.style.bottom = (h - shown + 22) + "px";          // the hint sits at the bottom of what you can see
    const aspect = w / vis, portrait = aspect < 0.9;
    frame.aspect = aspect; frame.portrait = portrait;
    base.fov = portrait ? 50 : 40;
    const t = Math.tan((base.fov * Math.PI) / 360);
    const needW = portrait ? 6.9 : 6.6, needH = portrait ? 6.4 : 5.6;   // phones: wide enough for both bollards
    base.z = Math.max(needW / 2 / (t * aspect), needH / 2 / t);
    base.y = portrait ? 2.25 : 2.35;
    // a taller lens for the whole hero, shifted so the framed part sits in the visible part
    const fullFov = 2 * Math.atan(t * h / vis) * 180 / Math.PI;
    camera.fov = fullFov; camera.aspect = w / h;
    camera.setViewOffset(w, h, 0, off, w, h);
  }

  /* ---------- the show: strobes keep time, the door follows the scroll ---------- */
  const strobe = (t, ph) => { const c = (((t + ph) % 0.9) + 0.9) % 0.9; const f = (a) => Math.max(0, 1 - Math.abs(c - a) / 0.03); return Math.min(1, f(0.05) + f(0.15) + f(0.25)); };
  // where along the door's part of the scroll: the bolts let go, it rolls up (the bay's strip lights stutter on),
  // you walk in up to the ambulance's rear doors, hold on the DNR logo, then the bay dims back behind the logo
  const P_UNLOCK = 0.03, P_UP0 = 0.05, P_UP1 = 0.4, P_LIT0 = 0.12, P_LIT1 = 0.26, P_IN0 = 0.3, P_IN1 = 0.8, P_HOLD = 0.93, P_DIM0 = 0.88, DIM = 0.4;
  let unlocked = false, clunkAt = -1, lastP = -1, lastNow = 0, seen = true, shadowDirty = true, shadowP = -1, tick = 0;
  // where the camera ends up: square on to the rear doors, far enough back for the logo (and on a phone, its width)
  function endPose() {
    const L = inside.logo || { x: 0, y: 1.7, z: inside.rearZ };
    const t = Math.tan((base.fov * Math.PI) / 360);
    const needW = frame.portrait ? 2.1 : 3.4, needH = 2.4;
    const d = Math.min(Math.max(needW / 2 / (t * frame.aspect), needH / 2 / t), -0.6 - L.z);   // never back out past the doorway
    return { y: L.y + 0.12, z: L.z + d, ty: L.y, tz: L.z, d };
  }
  if (window.IntersectionObserver) new IntersectionObserver((e) => { seen = e[0].isIntersecting; }).observe(hero);

  function loop(now) {
    requestAnimationFrame(loop);
    const t = (now - started) / 1000, dt = Math.min(0.05, lastNow ? (now - lastNow) / 1000 : 0.016); lastNow = now;
    const p = clamp(bay.p || 0, 0, 1);
    // past the door the bay stays on behind the logo; once it's only a backdrop, phones draw it every other frame
    if (!seen) { lastP = p; return; }
    if (p >= 0.999 && mobile && (tick++ & 1)) return;
    resize();
    const r = strobe(t, 0), b = strobe(t, 0.45);
    // the strobes start out off to each side of the apron; once you're inside they're the ambulance's light bar
    const ins = inside.corners ? seg(p, 0.5, 0.72) : 0;
    lights.red.intensity = lerp(3.2, 2.6, ins) * r; lights.blue.intensity = lerp(3.8, 3.0, ins) * b;
    if (inside.corners) {
      lights.red.position.lerpVectors(lights.red.userData.p0, inside.corners[0], ins).z += 0.5 * ins;
      lights.blue.position.lerpVectors(lights.blue.userData.p0, inside.corners[1], ins).z += 0.5 * ins;
      inside.glows[0].material.opacity = r * 0.95; inside.glows[1].material.opacity = b * 0.95;
    }
    // the bay's strip lights stutter on as the door comes up
    const lit = seg(p, P_LIT0, P_LIT1), on = lit >= 1 ? 1 : lit <= 0 ? 0 : (Math.sin(t * 53) * Math.sin(t * 19) > 0.1 ? lit : lit * 0.12);
    inside.strips.forEach((m) => m.color.setScalar(0.08 + 0.92 * on));
    inside.cones.forEach((m) => { m.opacity = 0.05 * on; });
    if (inside.key) { inside.key.intensity = 3.2 * on; inside.fill.intensity = 0.9 * on; }
    // the right-hand wall pack is getting old: every so often it stutters
    for (const L of lamps) {
      if (L.flick && t > L.until + 4 && Math.random() < dt * 0.12) L.until = t + 0.5 + Math.random() * 0.5;
      const on = t < L.until ? (Math.sin(t * 61) * Math.sin(t * 23) > 0.15 ? 0.25 : 1) : 1;
      L.k += (on - L.k) * Math.min(1, dt * 30);
      L.spot.intensity = 2.4 * L.k; L.lens.emissiveIntensity = 1.6 * L.k; L.halo.material.opacity = 0.55 * L.k; L.wash.material.opacity = 0.35 * L.k;
    }
    glowR.material.opacity = r * 0.9; glowB.material.opacity = b * 0.9;
    // a clunk as the bolts let go (and again each time you come back down to it)
    if (!unlocked && p > P_UNLOCK) { unlocked = true; clunkAt = t; buzz(18); }
    if (unlocked && p < P_UNLOCK * 0.5) unlocked = false;
    const ct = t - clunkAt, clunk = clunkAt >= 0 && ct < 0.3 ? Math.sin((ct / 0.3) * Math.PI) * 0.03 : 0;
    const up = ease(seg(p, P_UP0, P_UP1));
    const speed = lastP < 0 ? 0 : Math.abs(p - lastP) / dt; lastP = p;
    const rattle = Math.min(1, speed * 3) * (up > 0 && up < 1 ? 1 : 0);
    door.position.y = up * (H + 0.3) - clunk;
    slats.forEach((s, i) => { s.position.z = Math.sin(t * 40 + i * 1.7) * 0.004 * rattle; s.rotation.x = Math.sin(t * 31 + i) * 0.01 * rattle; });
    door.visible = up < 0.999;
    if (drizzle) { // the drizzle falls, and wraps back to the top
      const a = drizzle.geometry.attributes.position.array, fall = dt * 7;
      for (let i = 0; i < a.length; i += 6) { a[i + 1] -= fall; a[i + 4] -= fall; if (a[i + 1] < 0) { a[i + 1] += 8; a[i + 4] += 8; } }
      drizzle.geometry.attributes.position.needsUpdate = true;
    }
    // the camera: a slow push as the door goes up, a walk through the doorway up to the ambulance's rear doors,
    // a last slow push onto the DNR logo, and then it just breathes while the logo and tagline play over it
    const walk = ease(seg(p, P_IN0, P_IN1)), hold = ease(seg(p, P_IN1, P_HOLD)), idle = seg(p, P_HOLD, 1);
    const E = endPose();
    camera.position.set(
      Math.sin(t * 0.31) * 0.06 * idle,
      lerp(base.y, E.y, walk) + Math.sin(t * 0.23) * 0.03 * idle,
      lerp(base.z * (1.08 - 0.08 * seg(p, 0, P_IN0)), E.z - E.d * 0.08 * hold, walk));
    camera.lookAt(0, lerp(base.y - 0.05, E.ty, walk), lerp(-6, E.tz, walk));
    for (const f of mist) f.material.map.offset.x += f.userData.drift * dt;
    if (reflRT && camera.position.z > 0.3) { // the reflection (only while the apron's in view): everything flipped under the ground, drawn at half size, without the ground itself
      const db = renderer.getDrawingBufferSize(reflMat.uniforms.uRes.value);
      const rw = Math.max(2, Math.round(db.x / 2)), rh = Math.max(2, Math.round(db.y / 2));
      if (reflRT.width !== rw || reflRT.height !== rh) reflRT.setSize(rw, rh);
      reflMat.uniforms.uTime.value = t;
      ground.forEach((o) => { o.visible = false; });
      scene.scale.y = -1;
      renderer.setRenderTarget(reflRT); renderer.setClearColor(0x05070c, 1); renderer.clear(); renderer.render(scene, camera);
      renderer.setRenderTarget(null); renderer.setClearColor(0x000000, 0);
      scene.scale.y = 1;
      ground.forEach((o) => { o.visible = true; });
    }
    // shadows only need redrawing when something that casts them moves (the door), or the ambulance arrives
    if (renderer.shadowMap.enabled && (shadowDirty || Math.abs(p - shadowP) > 1e-4)) { renderer.shadowMap.needsUpdate = true; shadowDirty = false; shadowP = p; }
    renderer.render(scene, camera);
    wrap.style.opacity = String(lerp(1, DIM, seg(p, P_DIM0, 1)));
    wrap.classList.toggle("bg", p >= P_DIM0 + 0.03);
    cue.style.opacity = String(1 - seg(p, 0.01, 0.08));
    if (!wrap.classList.contains("live")) wrap.classList.add("live");
  }

  async function init() {
    try { await loadScript(THREE_URL); } catch (e) { fail(); return; }
    THREE = window.THREE;
    try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: !mobile, alpha: true, powerPreference: "high-performance" }); }
    catch (e) { fail(); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    renderer.setClearColor(0x000000, 0);
    if (!mobile) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; }
    scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x070a12, 16, 44);
    camera = new THREE.PerspectiveCamera(40, 1, 0.05, 120);
    const env = new THREE.Scene(); env.background = new THREE.Color(0x06080d);
    const panel = (c, k, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
    panel("#ffd9a8", 1.6, 6, 2, 0, 6, 4); panel("#7d9bd6", 0.8, 5, 5, 7, 1, 2); panel("#e05d5f", 0.8, 5, 5, -7, 1, 2);
    scene.environment = new THREE.PMREMGenerator(renderer).fromScene(env, 0.04).texture;
    const amb = loadAmbulance();   // starts downloading now; it's parked once the bay is built
    if (document.fonts && document.fonts.load) await Promise.race([document.fonts.load('900 100px "Big Shoulders Stencil Display"'), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
    build();
    buildInside();
    scene.traverse((o) => {
      if (!o.isMesh) return;
      const flat = Math.abs(o.rotation.x + Math.PI / 2) < 1e-3 && o.position.y < 0.05;
      if (flat || o.material === reflMat) ground.push(o);
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      if (ms.every((mt) => mt.isMeshStandardMaterial && !mt.transparent)) { o.castShadow = !flat; o.receiveShadow = true; }
    });
    amb.then((root) => { if (root) placeAmbulance(root); });
    bay.debug = () => ({ THREE, scene, camera, inside, renderer });   // for poking at it from the console
    started = performance.now();
    requestAnimationFrame(loop);
  }
  init();
})();
