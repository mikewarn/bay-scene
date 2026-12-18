/* Burnout Badge Co. — Station 1: Bay 02's door opens onto the DNR armored truck (it took the ambulance's place), with bays 01 and 03 on either side.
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
  // (and since it now also watches the ambulance drive out the far door, a longer share again)
  window.__bbcBayShare = 1.6;
  window.__bbcBayEnd = "+=420%";

  { // The hero script lifts its code block to the very top of the page (so the station wall runs up behind the site
    // header), but only when the gap above the block is under one screen tall. Squarespace's phone layout puts the
    // block about 870-890 px down, more than a phone's screen, so on phones the lift was skipped and the page opened on
    // empty section background. Lift it here too, whatever the gap, each time ScrollTrigger re-measures (hooked in
    // after the hero script's own, so this one has the last word).
    const lift = () => {
      const box = hero.closest(".sqs-block-content"), sec = hero.closest(".page-section");
      if (!box || !sec) return;
      box.style.marginTop = "0px";
      const gap = box.getBoundingClientRect().top - sec.getBoundingClientRect().top;
      if (gap > 0 && gap < sec.offsetHeight) box.style.marginTop = -gap + "px";
    };
    let tries = 0;
    const hook = () => {
      const ST = window.ScrollTrigger;
      if (!ST || !ST.getAll().some((t) => t.trigger === hero)) { if (++tries < 150) setTimeout(hook, 100); return; }
      ST.addEventListener("refreshInit", lift);
      lift(); ST.refresh();
    };
    hook();
  }

  const HERE = (document.currentScript && document.currentScript.src) || "https://mikewarn.github.io/bay-scene/bay.js";
  const MODEL_URL = new URL("models/truck.glb", HERE).href;
  const LOD_URL = new URL("models/truck_lod.glb", HERE).href;   // the same rig, lighter, for the side bays
  // phones get their own copy: one merged mesh, small textures, no normal maps (the full one runs them out of memory)
  const MOBILE_URL = new URL("models/truck_mobile.glb", HERE).href;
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
  // Phones: every painted canvas is still drawn full size, but goes to the GPU no bigger than CAP px a side, and once a
  // texture is on the GPU its pixels in page memory are let go (phones count both; the full set, about 170 MB, all
  // going up at once as the door opened, is what crashed them). LIVE: textures that get redrawn, so keep their pixels.
  const CAP = mobile ? ((navigator.deviceMemory || 4) <= 2 ? 256 : 512) : 1e9, LIVE = new WeakSet(), warm = [];
  const fit = (c) => {
    if (!c || !c.width || Math.max(c.width, c.height) <= CAP) return c;
    const k = CAP / Math.max(c.width, c.height), s = mk(Math.max(1, Math.round(c.width * k)), Math.max(1, Math.round(c.height * k)));
    const x = s.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(c, 0, 0, s.width, s.height); return s;
  };
  const lean = (t) => {
    if (mobile && t && !t.onUpdate) {
      t.onUpdate = () => { const im = t.image; if (im && !LIVE.has(t) && (im.getContext || im.src || im.close)) t.image = { width: im.width, height: im.height }; };
      warm.push(t);   // and they're sent up a couple a frame from the start, not all at once when the door opens
    }
    return t;
  };
  const ctex = (c) => lean(new THREE.CanvasTexture(fit(c)));
  const loadScript = (src) => new Promise((res, rej) => { if (window.THREE) return res(); const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  // three's example loaders hang themselves on window.THREE and look it up again every time they run, but other blocks
  // on the page can load their own copy of three.js over ours (Main has one further down). So run the loader's code
  // with THREE bound to our copy rather than trusting the global; a plain <script> is the fallback if that's blocked.
  const loadExtra = (src, name) => (THREE[name] ? Promise.resolve() :
    fetch(src).then((r) => { if (!r.ok) throw new Error(r.status + " " + src); return r.text(); })
      .then((code) => { new Function("THREE", code)(THREE); if (!THREE[name]) throw new Error(name + " didn't register"); })
      .catch((e) => new Promise((res, rej) => {
        const s = document.createElement("script"); s.src = src; s.onerror = rej;
        s.onload = () => (THREE[name] ? res() : rej(e)); document.head.appendChild(s);
      })));

  let THREE, renderer, scene, camera, door, slats = [], lamps = [], drizzle = null, started = 0, reflRT = null, reflMat = null, mist = [], ground = [];
  // inside the bay: the high-bay lights, the key light on the rear doors, the ambulance's warning lights,
  // and where the camera ends up (filled in once the model has loaded)
  const inside = { tube: null, haze: null, key: null, bar: null, amb: null, rearZ: -5.5, logo: null, D: 15, W: 17.2, CH: 5.2 };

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
  // Covers the station front from x -XE..XE and y 0..10, with the three doorways left clear
  function stainCanvas() {
    const cw = 2048, c = mk(cw, 1024), x = c.getContext("2d");
    const X = (v) => (v + XE) / (2 * XE) * cw, Y = (v) => (10 - v) / 10 * 1024;
    const drip = (px, py, len, w, col, a) => { const g = x.createLinearGradient(0, py, 0, py + len); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(px - w / 2, py, w, len); };
    for (let i = 0; i < 130; i++) drip(rnd() * cw, 0, 80 + rnd() * 320, 4 + rnd() * 18, "28,24,20", 0.35 + rnd() * 0.25);
    [-1, 1].forEach((s) => { for (let i = 0; i < 9; i++) drip(X(s * (W / 2 + 0.75) - 0.16 + rnd() * 0.32), Y(H + 0.22), 60 + rnd() * 220, 2 + rnd() * 5, "88,52,24", 0.45); });
    for (let i = 0; i < 16; i++) drip(X(-1.9 + rnd() * 3.8), Y(H + 0.37), 8 + rnd() * 16, 2 + rnd() * 5, "60,40,22", 0.5);
    const g = x.createLinearGradient(0, Y(1.3), 0, Y(0)); g.addColorStop(0, "rgba(18,16,13,0)"); g.addColorStop(1, "rgba(18,16,13,.6)");
    x.fillStyle = g; x.fillRect(0, Y(1.3), cw, Y(0) - Y(1.3));
    BAYX.forEach((bc) => x.clearRect(X(bc - W / 2 - 0.15), Y(H + 0.14), X(bc + W / 2 + 0.15) - X(bc - W / 2 - 0.15), 1024));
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
  function doorCanvas(W, H, label) {
    const cw = 1400, ch = Math.round(cw * H / W), c = mk(cw, ch), x = c.getContext("2d");
    const g = x.createLinearGradient(0, 0, 0, ch); g.addColorStop(0, "#c9ccca"); g.addColorStop(1, "#a9adab");
    x.fillStyle = g; x.fillRect(0, 0, cw, ch);
    for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(60,55,45,${rnd() * 0.06})`; x.fillRect(rnd() * cw, rnd() * ch, 1 + rnd() * 3, 6 + rnd() * 40); }
    x.textAlign = "center"; x.textBaseline = "alphabetic";
    fitFont(x, label, 900, Math.round(ch * 0.42), FONT, cw * 0.8);
    x.fillStyle = "#a3242a"; x.fillText(label, cw / 2, ch * 0.6);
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
  // a box whose front (+z) face is painted and whose other five sides all share one material: regroup its faces so it
  // takes two draw calls rather than six (the roll-up door is fourteen of these)
  function frontOnly(g, m) {
    if (!Array.isArray(m) || m.length !== 6 || ![1, 2, 3, 5].every((i) => m[i] === m[0])) return [g, m];
    const a = g.index.array;
    g.setIndex([...a.slice(0, 24), ...a.slice(30, 36), ...a.slice(24, 30)]); g.clearGroups(); g.addGroup(0, 30, 0); g.addGroup(30, 6, 1);
    return [g, [m[0], m[4]]];
  }
  const W = 4.2, H = 3.6, N = 14, SH = H / N;
  // three bays side by side, 5 m apart: 01, 02 (yours, the one that opens) and 03. The ambulances in 01 and 03 sit a
  // touch off true, the way crews actually leave them
  const S = 5.0, BAYX = [-S, 0, S], XE = 12;
  const BAYS = [{ c: -S, dz: -0.35, yaw: 0.012, n: "01" }, { c: 0, dz: 0, yaw: 0, n: "02" }, { c: S, dz: 0.25, yaw: -0.008, n: "03" }];
  function build() {
    const tex = (c, srgb = true, rep) => { const t = ctex(c); if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; };
    const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.85, metalness: 0 }, o));
    const box = (w, h, d, m, x, y, z, par) => { const o = new THREE.Mesh(...frontOnly(new THREE.BoxGeometry(w, h, d), m)); o.position.set(x, y, z); (par || scene).add(o); return o; };
    const plane = (w, h, m, x, y, z, par) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); (par || scene).add(o); return o; };
    const shadowTex = tex(radial([[0, "rgba(0,0,0,.75)"], [0.6, "rgba(0,0,0,.35)"], [1, "rgba(0,0,0,0)"]]), false);

    // the station front: one wall with an opening for each bay. Its outline runs up and round each doorway, so the
    // jambs and heads come with it, and the block coursing (laid out in metres) runs on unbroken across the piers
    const wc = wallCanvas();
    const wr = (src) => { const t = ctex(src); if (src === wc) t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 3.2, 1 / 1.6); return t; };
    const outline = [new THREE.Vector2(-XE, 0)];
    BAYX.forEach((bc) => outline.push(new THREE.Vector2(bc - W / 2, 0), new THREE.Vector2(bc - W / 2, H), new THREE.Vector2(bc + W / 2, H), new THREE.Vector2(bc + W / 2, 0)));
    outline.push(new THREE.Vector2(XE, 0), new THREE.Vector2(XE, 10), new THREE.Vector2(-XE, 10));
    const front = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(outline), { depth: 0.5, bevelEnabled: false }),
      [std({ map: wr(wc), bumpMap: wr(wc.bump), bumpScale: 0.045, color: 0x6f6d6a, roughness: 0.95 }), std({ color: 0x2a2c30, roughness: 0.7 })]);
    front.position.z = -0.5; scene.add(front);
    // streaks and grime over the wall
    plane(2 * XE, 10, new THREE.MeshStandardMaterial({ map: tex(stainCanvas()), transparent: true, depthWrite: false, roughness: 0.95 }), 0, 5, 0.004);
    // the red band runs along the piers between the doors; each doorway gets its hazard-striped jambs and steel head
    const band = std({ color: 0x5a1015, roughness: 0.7 }), pe = W / 2 + 0.14;
    [[-XE, -S - pe], [-S + pe, -pe], [pe, S - pe], [S + pe, XE]].forEach(([a, b]) => box(b - a, 0.32, 0.02, band, (a + b) / 2, 1.05, 0.01));
    const hzM = std({ map: tex(hazardCanvas()), roughness: 0.7 }), lintel = std({ color: 0x2a2d31, roughness: 0.5, metalness: 0.6 });
    BAYX.forEach((bc) => {
      [-1, 1].forEach((s) => box(0.14, H, 0.08, hzM, bc + s * (W / 2 + 0.07), H / 2, 0.02));
      box(W + 0.28, 0.14, 0.1, lintel, bc, H + 0.07, 0.03);
    });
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
    [-S - W / 2 - 0.55, -W / 2 - 0.55, W / 2 + 0.55, S + W / 2 + 0.55].forEach((bx) => {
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
    // a stop line and KEEP CLEAR in front of each bay
    const stopLine = std({ color: 0xd7a90e, roughness: 0.6 }), kcM = new THREE.MeshStandardMaterial({ map: tex(stencilText("KEEP CLEAR", 1024, 256, "#e9e4d6", 210)), transparent: true, roughness: 0.8, depthWrite: false });
    BAYX.forEach((bc) => {
      plane(W + 0.6, 0.12, stopLine, bc, 0.004, 1.15).rotation.x = -Math.PI / 2;
      plane(2.8, 0.7, kcM, bc, 0.006, 2.1).rotation.x = -Math.PI / 2;
    });

    // conduit out to the wall packs, and a key box by the door
    const conduit = std({ color: 0x3b3e43, roughness: 0.5, metalness: 0.7 });
    [-1, 1].forEach((s) => { const cnd = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.4, 10), conduit); cnd.rotation.z = Math.PI / 2; cnd.position.set(s * (W / 2 + 0.93 + 1.7), H + 0.33, 0.04); scene.add(cnd); });
    box(0.26, 0.32, 0.12, std({ color: 0x7a1a1d, roughness: 0.45, metalness: 0.5 }), S / 2, 1.6, 0.06);
    box(0.07, 0.07, 0.02, std({ color: 0xc9a463, metalness: 1, roughness: 0.35 }), S / 2, 1.64, 0.13);
    // and on the other pier, the fire department connection: a brass siamese inlet with its two caps, stencilled
    const brass = std({ color: 0xb08d4a, metalness: 1, roughness: 0.35 });
    box(0.32, 0.12, 0.1, brass, -S / 2, 0.75, 0.06);
    [-0.08, 0.08].forEach((o) => { const cp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 14), brass); cp.rotation.x = Math.PI / 2; cp.position.set(-S / 2 + o, 0.73, 0.15); scene.add(cp); });
    plane(0.3, 0.1, new THREE.MeshStandardMaterial({ map: tex(stencilText("FDC", 256, 96, "#e9e4d6", 80)), transparent: true, roughness: 0.8, depthWrite: false }), -S / 2, 0.97, 0.012);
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
    const aoP = plane(2 * XE, 0.9, new THREE.MeshBasicMaterial({ map: tex(ao, false), transparent: true, depthWrite: false }), 0, 0.007, 0.45); aoP.rotation.x = -Math.PI / 2;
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
    const faceMat = std({ map: tex(doorCanvas(W, H, "BAY 02")), bumpMap: tex(slatBump(N), false), bumpScale: 0.03, roughness: 0.5, metalness: 0.35, envMapIntensity: 0.8 });
    const edgeMat = std({ color: 0x8d918f, roughness: 0.5, metalness: 0.5 });
    for (let i = 0; i < N; i++) {
      const g = new THREE.BoxGeometry(W - 0.02, SH * 0.98, 0.05), uv = g.attributes.uv, v0 = 1 - (i + 1) / N, v1 = 1 - i / N;
      for (let k = 16; k < 20; k++) uv.setY(k, v0 + uv.getY(k) * (v1 - v0));
      uv.needsUpdate = true;
      const s = new THREE.Mesh(...frontOnly(g, [edgeMat, edgeMat, edgeMat, edgeMat, faceMat, edgeMat]));
      s.position.set(0, H - SH * (i + 0.5), 0); door.add(s); slats.push(s);
    }
    box(W + 0.02, 0.07, 0.09, std({ color: 0x2b2e33, roughness: 0.4, metalness: 0.7 }), 0, 0.035, 0, door);
    box(0.36, 0.05, 0.06, std({ color: 0x1a1c20, roughness: 0.4, metalness: 0.8 }), 0.9, 0.5, 0.05, door);
    // the doors either side, bays 01 and 03, down
    BAYS.filter((b) => b.c).forEach((b) => {
      const fm = std({ map: tex(doorCanvas(W, H, `BAY ${b.n}`)), bumpMap: tex(slatBump(N), false), bumpScale: 0.03, roughness: 0.5, metalness: 0.35, envMapIntensity: 0.8 });
      box(W - 0.02, H, 0.05, [edgeMat, edgeMat, edgeMat, edgeMat, fm, edgeMat], b.c, H / 2, -0.14);
      box(W + 0.02, 0.07, 0.09, std({ color: 0x2b2e33, roughness: 0.4, metalness: 0.7 }), b.c, 0.035, -0.14);
      box(0.36, 0.05, 0.06, std({ color: 0x1a1c20, roughness: 0.4, metalness: 0.8 }), b.c + 0.9, 0.5, -0.09);
    });

    // night and the wall packs (no emergency lights out here: they're on the ambulance, inside)
    scene.add(new THREE.HemisphereLight(0x2c3a5a, 0x0a0b0d, 0.3));
    const key = new THREE.DirectionalLight(0xaebfe0, 0.2); key.position.set(3, 8, 10); scene.add(key);
  }

  /* ---------- inside the station ---------- */
  // painted textures for the bays: the sealed floor (and how glossy each bit of it is, for the reflections), the metal
  // deck overhead, the drive-out doors' inside face (vision panels lit from the street), and the signs and screens
  function floorCanvas(IW, L) {
    const cw = mobile ? 1024 : 2048, k = cw / 2048, c = mk(cw, cw), x = c.getContext("2d"), g = mk(cw / 2, cw / 2), y = g.getContext("2d");
    y.scale(0.5, 0.5);   // the gloss map is drawn at half size, in the same coordinates
    const X = (v) => (v / IW + 0.5) * cw, Z = (v) => cw * (1 + v / L), M = cw / IW;   // M: pixels per metre
    const blot = (ctx, px, py, r, col, a, sy = 1) => {
      const gr = ctx.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`);
      ctx.save(); ctx.translate(px, py); ctx.scale(1, sy); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.restore();
    };
    x.fillStyle = "#76787a"; x.fillRect(0, 0, cw, cw);
    y.fillStyle = "#7a7a7a"; y.fillRect(0, 0, cw, cw);
    for (let i = 0; i < 420; i++) {
      const v = (60 + rnd() * 120) | 0;
      blot(x, rnd() * cw, rnd() * cw, (0.3 + rnd() * 1.4) * M, `${v},${v},${v - 4}`, 0.07);
      blot(y, rnd() * cw, rnd() * cw, (0.4 + rnd() * 1.5) * M, rnd() < 0.5 ? "255,255,255" : "0,0,0", 0.08);
    }
    // the aggregate's speckle
    const nz = mk(256, 256), nx = nz.getContext("2d"), nd = nx.createImageData(256, 256);
    for (let i = 0; i < nd.data.length; i += 4) { const v = rnd() * 255; nd.data[i] = nd.data[i + 1] = nd.data[i + 2] = v; nd.data[i + 3] = rnd() < 0.4 ? 30 : 0; }
    nx.putImageData(nd, 0, 0); x.fillStyle = x.createPattern(nz, "repeat"); x.fillRect(0, 0, cw, cw);
    // saw-cut control joints
    const joint = (x0, y0, x1, y1) => {
      x.strokeStyle = "rgba(20,20,22,.7)"; x.lineWidth = Math.max(1.5, 3 * k); x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke();
      x.strokeStyle = "rgba(255,255,255,.08)"; x.lineWidth = 1; x.beginPath(); x.moveTo(x0 + 2 * k, y0 + 2 * k); x.lineTo(x1 + 2 * k, y1 + 2 * k); x.stroke();
    };
    [-8, -3.2, 3.2, 8].forEach((jx) => joint(X(jx), 0, X(jx), cw)); [-4, -8, -12].forEach((z) => joint(0, Z(z), cw, Z(z)));
    // grit tracked in by the doors, front and back
    [[Z(0), Z(-1.6)], [Z(-L), Z(-L + 1.4)]].forEach(([a, e]) => {
      const gr = x.createLinearGradient(0, a, 0, e); gr.addColorStop(0, "rgba(40,34,28,.35)"); gr.addColorStop(1, "rgba(40,34,28,0)");
      x.fillStyle = gr; x.fillRect(0, Math.min(a, e), cw, Math.abs(e - a));
    });
    BAYS.forEach((b) => {
      [-0.95, 0.95].forEach((tx) => {
        // tyre tracks: the rigs come in the front and go out the back
        for (let i = 0; i < 16; i++) {
          const px = X(b.c + tx + (rnd() - 0.5) * 0.34), w = (0.008 + rnd() * 0.035) * M;
          x.fillStyle = `rgba(18,16,14,${0.03 + rnd() * 0.07})`; x.fillRect(px - w / 2, 0, w, cw);
          y.fillStyle = "rgba(0,0,0,.05)"; y.fillRect(px - w / 2, 0, w, cw);
        }
        // wet tracks carried in off the apron: darker, and shiny
        const a = Z(0), e = Z(-3.4), hw = 0.16 * M;
        const gx = x.createLinearGradient(0, a, 0, e); gx.addColorStop(0, "rgba(30,32,36,.35)"); gx.addColorStop(1, "rgba(30,32,36,0)"); x.fillStyle = gx; x.fillRect(X(b.c + tx) - hw, e, hw * 2, a - e);
        const gy = y.createLinearGradient(0, a, 0, e); gy.addColorStop(0, "rgba(255,255,255,.55)"); gy.addColorStop(1, "rgba(255,255,255,0)"); y.fillStyle = gy; y.fillRect(X(b.c + tx) - hw, e, hw * 2, a - e);
      });
      // oil under the engine, and a few drips (oil is glossy)
      [[0.05, -11.3, 0.5], [0.35, -12.1, 0.24], [-0.3, -10.6, 0.18], [0.6, -7.4, 0.13]].forEach(([sx, sz, r]) => {
        for (let i = 0; i < 5; i++) {
          const px = X(b.c + sx) + (rnd() - 0.5) * r * M, py = Z(sz + b.dz) + (rnd() - 0.5) * r * M * 1.4, rr = r * M * (0.4 + rnd() * 0.7);
          blot(x, px, py, rr, "14,12,10", 0.45, 1.3); blot(y, px, py, rr, "255,255,255", 0.6, 1.3);
        }
      });
    });
    // water that's run off the rigs and pooled: barely darker, and mirror-shiny
    [[2.2, -5.7, 0.9], [-2.4, -9.2, 0.6], [5.6, -4.4, 0.7], [-4.7, -4.1, 0.5], [0.9, -3.3, 0.45]].forEach(([px, pz, r]) => {
      for (let i = 0; i < 4; i++) {
        const qx = X(px) + (rnd() - 0.5) * r * M, qy = Z(pz) + (rnd() - 0.5) * r * M, rr = r * M * (0.5 + rnd() * 0.6), sy = 0.6 + rnd() * 0.6;
        blot(x, qx, qy, rr, "40,44,50", 0.25, sy); blot(y, qx, qy, rr, "255,255,255", 0.85, sy);
      }
    });
    return { c, g };
  }
  function deckCanvas() {
    const c = mk(256, 256), x = c.getContext("2d");
    for (let i = 0; i < 8; i++) {
      const g = x.createLinearGradient(0, i * 32, 0, i * 32 + 32);
      g.addColorStop(0, "#1c1e22"); g.addColorStop(0.3, "#3a3e44"); g.addColorStop(0.7, "#30343a"); g.addColorStop(1, "#1a1c20");
      x.fillStyle = g; x.fillRect(0, i * 32, 256, 32);
    }
    grime(x, 256, 256, 40, "0,0,0", 12);
    return c;
  }
  function grateCanvas() {
    const c = mk(512, 64), x = c.getContext("2d");
    x.fillStyle = "#4a4d50"; x.fillRect(0, 0, 512, 64);
    x.fillStyle = "#070708"; for (let i = 6; i < 506; i += 12) x.fillRect(i, 10, 6, 44);
    grime(x, 512, 64, 40, "40,30,20", 6);
    return c;
  }
  // the drive-out doors from inside: off-white slats, a row of vision panels up high with the street's light and rain
  // on them (emissive), the hazard band and bottom seal, and wear
  function backDoorCanvas(W, H) {
    const cw = 1400, ch = Math.round(cw * H / W), c = mk(cw, ch), x = c.getContext("2d"), e = mk(cw, ch), y = e.getContext("2d");
    const g = x.createLinearGradient(0, 0, 0, ch); g.addColorStop(0, "#c3c6c4"); g.addColorStop(1, "#a2a6a4"); x.fillStyle = g; x.fillRect(0, 0, cw, ch);
    y.fillStyle = "#000"; y.fillRect(0, 0, cw, ch);
    for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(60,55,45,${rnd() * 0.06})`; x.fillRect(rnd() * cw, rnd() * ch, 1 + rnd() * 3, 6 + rnd() * 40); }
    const n = 7, ww = cw * 0.085, wh = ch * 0.045, gap = (cw - n * ww) / (n + 1), wy = ch * 0.085;
    for (let i = 0; i < n; i++) {
      const wx = gap + i * (ww + gap);
      x.fillStyle = "#7d817f"; x.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
      const gg = x.createLinearGradient(0, wy, 0, wy + wh); gg.addColorStop(0, "#334257"); gg.addColorStop(1, "#141b26"); x.fillStyle = gg; x.fillRect(wx, wy, ww, wh);
      const ge = y.createLinearGradient(0, wy, 0, wy + wh); ge.addColorStop(0, "#7d9cc8"); ge.addColorStop(1, "#2a3a55"); y.fillStyle = ge; y.fillRect(wx, wy, ww, wh);
      for (let k = 0; k < 14; k++) {
        const dx = wx + rnd() * ww, dy = wy + rnd() * wh * 0.8, len = 3 + rnd() * 10;
        y.fillStyle = "rgba(190,210,240,.5)"; y.fillRect(dx, dy, 1.5, len); x.fillStyle = "rgba(200,215,235,.25)"; x.fillRect(dx, dy, 1.5, len);
      }
    }
    const by = ch * 0.86, bh = ch * 0.06;
    x.save(); x.beginPath(); x.rect(0, by, cw, bh); x.clip(); x.fillStyle = "#e8b40c"; x.fillRect(0, by, cw, bh); x.fillStyle = "#16171a";
    for (let i = -2; i < 40; i++) { x.beginPath(); x.moveTo(i * 60, by + bh); x.lineTo(i * 60 + 30, by + bh); x.lineTo(i * 60 + 30 + bh, by); x.lineTo(i * 60 + bh, by); x.fill(); }
    x.restore();
    x.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 260; i++) { x.globalAlpha = 0.2 + rnd() * 0.5; x.fillRect(rnd() * cw, rnd() * ch * 0.85, 1 + rnd() * 6, 1 + rnd() * 2); }
    x.globalAlpha = 1; x.globalCompositeOperation = "destination-over"; x.fillStyle = "#b9bcba"; x.fillRect(0, 0, cw, ch);
    x.globalCompositeOperation = "source-over";
    x.fillStyle = "#1a1b1d"; x.fillRect(0, ch * 0.975, cw, ch * 0.025);
    const rg = x.createLinearGradient(0, ch * 0.82, 0, ch); rg.addColorStop(0, "rgba(90,52,24,0)"); rg.addColorStop(1, "rgba(90,52,24,.45)");
    x.fillStyle = rg; x.fillRect(0, ch * 0.82, cw, ch * 0.16);
    return { c, e };
  }
  function ribCanvas() {   // the exhaust hose's ribs
    const c = mk(64, 16), x = c.getContext("2d");
    for (let i = 0; i < 64; i += 8) { x.fillStyle = "#8f1d20"; x.fillRect(i, 0, 5, 16); x.fillStyle = "#3a0d0f"; x.fillRect(i + 5, 0, 3, 16); }
    return c;
  }
  function baySignCanvas(n) {   // the bay number hung over each bay, in the station sign's colours (it's lit from behind)
    const c = mk(512, 160), x = c.getContext("2d");
    x.fillStyle = "#10192c"; x.fillRect(0, 0, 512, 160);
    x.strokeStyle = "#c9a463"; x.lineWidth = 5; x.strokeRect(8, 8, 496, 144);
    x.textAlign = "center"; x.textBaseline = "middle";
    x.fillStyle = "#f2efe6"; fitFont(x, `BAY ${n}`, 900, 92, FONT, 440); x.fillText(`BAY ${n}`, 256, 70);
    x.font = `600 22px ${MONO}`; x.fillStyle = "#e05d5f"; x.fillText(`MEDIC ${+n}`, 256, 128);
    grime(x, 512, 160, 40, "0,0,0", 5);
    return c;
  }
  function statusCanvas() {   // the station's unit status board
    const c = mk(512, 300), x = c.getContext("2d");
    x.fillStyle = "#04080f"; x.fillRect(0, 0, 512, 300);
    x.fillStyle = "#0f2a4a"; x.fillRect(0, 0, 512, 46);
    x.textBaseline = "middle"; x.font = `600 20px ${MONO}`; x.fillStyle = "#cfe3ff"; x.fillText("DNR EMS · STATION 1 · UNIT STATUS", 16, 24);
    [["MEDIC 1", "IN QUARTERS", "#43d17a"], ["MEDIC 2", "IN QUARTERS", "#43d17a"], ["MEDIC 3", "IN QUARTERS", "#43d17a"], ["MEDIC 4", "ON SCENE", "#f2b705"], ["SUPV 1", "AVAILABLE", "#43d17a"]].forEach(([u, s, col], i) => {
      const ry = 76 + i * 40;
      if (i % 2) { x.fillStyle = "rgba(255,255,255,.05)"; x.fillRect(0, ry - 20, 512, 40); }
      x.font = `600 22px ${MONO}`; x.fillStyle = "#e8eef8"; x.fillText(u, 16, ry); x.fillStyle = col; x.fillText(s, 196, ry); x.fillRect(476, ry - 7, 14, 14);
    });
    x.font = `600 16px ${MONO}`; x.fillStyle = "#7f93b3"; x.fillText("RAIN · 46°F · WIND S 9 MPH", 16, 284);
    return c;
  }
  function clockDraw(c) {   // the bay clock keeps the visitor's own time
    const x = c.getContext("2d"), s = c.width, r = s / 2, d = new Date();
    x.clearRect(0, 0, s, s);
    x.fillStyle = "#f4f1e8"; x.beginPath(); x.arc(r, r, r - 4, 0, 7); x.fill();
    x.lineWidth = 8; x.strokeStyle = "#1b1c1f"; x.stroke();
    x.fillStyle = "#1b1c1f";
    for (let i = 0; i < 12; i++) { x.save(); x.translate(r, r); x.rotate(i * Math.PI / 6); x.fillRect(-3, -r + 14, 6, i % 3 ? 12 : 22); x.restore(); }
    const hand = (a, len, w) => { x.save(); x.translate(r, r); x.rotate(a); x.fillRect(-w / 2, -len, w, len + 10); x.restore(); };
    const m = d.getMinutes(), h = (d.getHours() % 12) + m / 60;
    hand(h * Math.PI / 6, r * 0.5, 9); hand(m * Math.PI / 30, r * 0.76, 6);
    x.fillStyle = "#b3262b"; x.beginPath(); x.arc(r, r, 6, 0, 7); x.fill();
  }
  function wetCanvas() {   // the yellow A-frame by the puddle
    const c = mk(256, 384), x = c.getContext("2d");
    x.fillStyle = "#f2c50f"; x.fillRect(0, 0, 256, 384);
    x.fillStyle = "#16171a"; x.strokeStyle = "#16171a"; x.textAlign = "center"; x.textBaseline = "middle";
    fitFont(x, "CAUTION", 900, 52, FONT, 220); x.fillText("CAUTION", 128, 52);
    x.lineWidth = 10; x.beginPath(); x.moveTo(128, 104); x.lineTo(210, 250); x.lineTo(46, 250); x.closePath(); x.stroke();
    x.beginPath(); x.arc(124, 158, 11, 0, 7); x.fill();
    x.lineWidth = 9; x.beginPath(); x.moveTo(120, 172); x.lineTo(106, 208); x.lineTo(132, 232); x.moveTo(106, 208); x.lineTo(84, 226); x.moveTo(120, 184); x.lineTo(150, 194); x.stroke();
    fitFont(x, "WET FLOOR", 900, 46, FONT, 220); x.fillText("WET FLOOR", 128, 304);
    return c;
  }
  function coneStripe() {   // a traffic cone's orange, with its reflective collars
    const c = mk(4, 64), x = c.getContext("2d");
    x.fillStyle = "#e0561b"; x.fillRect(0, 0, 4, 64);
    x.fillStyle = "#eef0f2"; x.fillRect(0, 14, 4, 8); x.fillRect(0, 28, 4, 6);
    return c;
  }

  // lots of small static pieces (beams, brackets, shelving...) are merged into one mesh per material, so the bays
  // cost a handful of draw calls rather than hundreds
  function makeKit() {
    const buckets = new Map(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S1 = new THREE.Vector3(1, 1, 1);
    const geo = (g0, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const g = g0.index ? g0.toNonIndexed() : g0; if (g !== g0) g0.dispose();
      g.applyMatrix4(M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S1));
      if (!buckets.has(mat)) buckets.set(mat, []);
      buckets.get(mat).push(g);
    };
    const flush = () => {
      for (const [mat, list] of buckets) {
        const n = list.reduce((s, g) => s + g.attributes.position.count, 0);
        const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
        let o = 0;
        for (const g of list) { const c = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2); o += c; g.dispose(); }
        const m = new THREE.BufferGeometry();
        m.setAttribute("position", new THREE.BufferAttribute(pos, 3)); m.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); m.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
        scene.add(new THREE.Mesh(m, mat));
      }
      buckets.clear();
    };
    return {
      geo, flush,
      box: (w, h, d, mat, x, y, z, rx, ry, rz) => geo(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz),
      cyl: (r, h, mat, x, y, z, rx, ry, rz, sg = 12) => geo(new THREE.CylinderGeometry(r, r, h, sg), mat, x, y, z, rx, ry, rz)
    };
  }

  // Station 1's apparatus floor: three drive-through bays side by side (01, 02 in the middle, 03), each with its
  // ambulance parked nose to its own drive-out door. Painted block walls over a dark dado; sealed concrete with the
  // rigs' tracks, oil and run-off; steel, metal deck, sprinkler pipes and LED high-bays overhead, and a big slow fan;
  // exhaust extraction and shore-power reels for each rig; a stretcher, cones, a wet-floor sign and an oxygen cart in
  // the aisles; and on the back wall the unit status board and a clock.
  function buildInside() {
    const tex = (c, srgb = true, rep) => { const t = ctex(c); if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; };
    const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.85, metalness: 0, envMapIntensity: 0.55 }, o));   // the night sky's reflections, turned down indoors
    const add = (m) => new THREE.MeshBasicMaterial(Object.assign({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }, m));
    const mesh = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); scene.add(o); return o; };
    const plane = (w, h, m, x, y, z) => mesh(new THREE.PlaneGeometry(w, h), m, x, y, z);
    const flat = (o) => { o.rotation.x = -Math.PI / 2; return o; };
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const { D, W: IW, CH } = inside, HW = IW / 2, z0 = -0.5, zb = z0 - D, zc = z0 - D / 2, L = D + 0.5, FY = CH - 1.15;
    const BW = 4.2, BH = 4.2;   // the drive-out doors
    const kit = makeKit(), before = new Set(scene.children);

    const steel = std({ color: 0x3a3f46, roughness: 0.55, metalness: 0.6 }), dk = std({ color: 0x15171a, roughness: 0.6, metalness: 0.5 });
    const galv = std({ color: 0x8a8f94, roughness: 0.45, metalness: 0.7 }), yel = std({ color: 0xd9ad12, roughness: 0.5 });
    const red = std({ color: 0x9b1e22, roughness: 0.45, metalness: 0.2 }), card = std({ color: 0x8a6a45, roughness: 0.9 });
    const navy = std({ color: 0x10192c, roughness: 0.6 }), rubber = std({ color: 0x121419, roughness: 0.5 }), orange = std({ color: 0xd8571a, roughness: 0.6 });

    // ---- the floor, and its reflections: the scene drawn upside down (shared with the wet apron outside), blurred a
    // little, strongest at a glancing angle and in the glossy bits (sealer, oil, run-off, the wet tracks by the doors)
    const fl = floorCanvas(IW, L), glossTex = tex(fl.g, false);
    flat(plane(IW, L, std({ map: tex(fl.c), roughness: 0.6, metalness: 0.05, envMapIntensity: 0.5 }), 0, 0.002, -L / 2));
    if (reflRT) {
      inside.refl = flat(plane(IW, L, new THREE.ShaderMaterial({
        uniforms: { tRefl: { value: reflRT.texture }, tMask: { value: glossTex }, uRes: reflMat.uniforms.uRes, uK: { value: mobile ? 0.3 : 0.45 } },
        vertexShader: "varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader: [
          "uniform sampler2D tRefl, tMask; uniform vec2 uRes; uniform float uK; varying vec2 vUv; varying vec3 vW;",
          "void main(){",
          "  vec2 uv = gl_FragCoord.xy / uRes, px = 2.0 / uRes;",
          "  vec3 c = texture2D(tRefl, uv).rgb * 0.4 + (texture2D(tRefl, uv + vec2(px.x, 0.0)).rgb + texture2D(tRefl, uv - vec2(px.x, 0.0)).rgb",
          "         + texture2D(tRefl, uv + vec2(0.0, px.y)).rgb + texture2D(tRefl, uv - vec2(0.0, px.y * 2.0)).rgb) * 0.15;",
          "  float g = texture2D(tMask, vUv).r;",
          "  float ndv = abs(normalize(cameraPosition - vW).y);",
          "  float fres = 0.35 + 0.65 * pow(1.0 - ndv, 2.0);",
          "  gl_FragColor = vec4(c * uK * fres * (0.35 + 1.1 * g), 1.0);",
          "}"].join("\n"),
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
      }), 0, 0.0035, -L / 2));
      inside.refl.renderOrder = 1;
    }
    // trench drains across the floor at both ends, the bay lines, a stop bar and the number painted in each bay
    const grate = std({ map: tex(grateCanvas(), true, [IW / 1.8, 1]), roughness: 0.45, metalness: 0.6 });
    [-1.2, zb + 1.1].forEach((dz) => flat(plane(IW, 0.3, grate, 0, 0.004, dz)));
    const lineM = std({ color: 0xd9ad12, roughness: 0.6 }), l0 = -2.6, l1 = zb + 1.5;
    [-HW + 1.15, -S / 2, S / 2, HW - 1.15].forEach((lx) => flat(plane(0.12, l0 - l1, lineM, lx, 0.005, (l0 + l1) / 2)));
    const stopM = std({ map: tex(hazardCanvas()), roughness: 0.7 });
    BAYS.forEach((b) => {
      flat(plane(0.3, 3.82, stopM, b.c, 0.006, inside.rearZ + b.dz + 1.15)).rotation.z = Math.PI / 2;
      flat(plane(2.4, 0.9, new THREE.MeshStandardMaterial({ map: tex(stencilText(`BAY ${b.n}`, 1024, 384, "#d9ad12", 300)), transparent: true, roughness: 0.8, depthWrite: false }), b.c, 0.006, -2.4));
    });

    // ---- walls: block at its real size, light grey paint over a dark grey dado with the red stripe. The block coursing
    // is laid out in metres, so every wall shares the one texture and the courses line up round the corners
    const wc = wallCanvas(), wMap = tex(wc, true), wBump = tex(wc.bump, false);
    [wMap, wBump].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; });
    const paint = (color) => std({ map: wMap, bumpMap: wBump, bumpScale: 0.035, color, roughness: 0.9 });
    const UP = paint(0x9d9b95), LO = paint(0x484c52), WS = 1.2;
    const face = (w, h, m, x, y, z, ry) => {
      const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / 1.6, (y - h / 2 + uv.getY(i) * h) / 0.8);
      const o = mesh(g, m, x, y, z); o.rotation.y = ry; return o;
    };
    [-1, 1].forEach((s) => {
      face(D, CH, UP, s * HW, CH / 2, zc, -s * Math.PI / 2);
      face(D, WS, LO, s * (HW - 0.005), WS / 2, zc, -s * Math.PI / 2);
      kit.box(0.012, 0.12, D, red, s * (HW - 0.006), WS + 0.06, zc);
    });
    // the far wall, with an opening behind bay 02's drive-out door (it's the one that goes up)
    const sw = HW - BW / 2, sxc = (HW + BW / 2) / 2;
    [-1, 1].forEach((s) => {
      face(sw, CH, UP, s * sxc, CH / 2, zb, 0);
      face(sw, WS, LO, s * sxc, WS / 2, zb + 0.005, 0);
      kit.box(sw, 0.12, 0.012, red, s * sxc, WS + 0.06, zb + 0.006);
    });
    face(BW, CH - BH, UP, 0, (CH + BH) / 2, zb, 0);
    // shade where the walls meet the floor
    const aoC = mk(8, 128), ax = aoC.getContext("2d"), ag = ax.createLinearGradient(0, 0, 0, 128);
    ag.addColorStop(0, "rgba(0,0,0,.6)"); ag.addColorStop(1, "rgba(0,0,0,0)"); ax.fillStyle = ag; ax.fillRect(0, 0, 8, 128);
    const aoM = new THREE.MeshBasicMaterial({ map: tex(aoC, false), transparent: true, depthWrite: false });
    [-1, 1].forEach((s) => { flat(plane(L, 0.8, aoM, s * (HW - 0.4), 0.007, -L / 2)).rotation.z = -s * Math.PI / 2; });   // dark edge toward the wall
    flat(plane(IW, 0.8, aoM, 0, 0.007, zb + 0.4));

    // ---- overhead: metal deck on deep steel beams, conduit, the sprinkler system (red mains over the aisles, branch
    // lines across, heads pointing down), and LED high-bays on rods that stutter on as the door opens
    const deck = plane(IW + 0.8, D, std({ map: tex(deckCanvas(), true, [IW / 4, D / 1.2]), roughness: 0.7, metalness: 0.4 }), 0, CH, zc); deck.rotation.x = Math.PI / 2;
    [0, 1, 2, 3, 4].map((i) => z0 - 1.5 - i * 3.1).forEach((bz) => {
      kit.box(IW, 0.025, 0.24, steel, 0, CH - 0.62, bz); kit.box(IW, 0.58, 0.016, steel, 0, CH - 0.32, bz); kit.box(IW, 0.025, 0.24, steel, 0, CH - 0.02, bz);
    });
    [-7.6, -4.4, -0.6, 0.62, 4.4, 7.6].forEach((cx) => kit.cyl(0.022, D, galv, cx, CH - 0.66, zc, Math.PI / 2, 0, 0, 8));
    const FZ = [-3.55, -6.65, -9.75, -12.85], railX = BAYS.map((b) => b.c - 1.95);
    [-S / 2, S / 2].forEach((mx) => kit.cyl(0.05, D, red, mx, CH - 0.78, zc, Math.PI / 2, 0, 0, 10));
    FZ.forEach((fz) => {
      kit.cyl(0.025, IW - 0.4, red, 0, CH - 0.74, fz, 0, 0, Math.PI / 2, 8);
      for (let hx = -HW + 1.2; hx < HW - 1; hx += 2.6) {
        if (![...railX, -S / 2, S / 2].every((v) => Math.abs(v - hx) > 0.3)) continue;
        kit.cyl(0.014, 0.08, galv, hx, CH - 0.8, fz, 0, 0, 0, 6); kit.cyl(0.032, 0.006, galv, hx, CH - 0.845, fz, 0, 0, 0, 10);
      }
    });
    const tube = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), haze = add({ map: tex(coneCanvas()), color: 0xffe9cf, opacity: 0 });
    inside.tube = tube; inside.haze = haze;
    for (const fz of FZ) for (const b of BAYS) for (const s of [-1, 1]) {
      const fx = b.c + s * 1.3;
      kit.box(0.3, 0.09, 1.5, galv, fx, FY, fz);
      [-0.55, 0.55].forEach((o) => kit.cyl(0.006, CH - FY - 0.05, dk, fx, (CH + FY) / 2, fz + o, 0, 0, 0, 6));
      kit.geo(new THREE.PlaneGeometry(0.22, 1.4), tube, fx, FY - 0.046, fz, Math.PI / 2);
      if (!b.c) kit.geo(new THREE.PlaneGeometry(1.7, FY - 0.1), haze, fx, (FY - 0.1) / 2, fz);   // haze only down the middle bay
    }
    // a big slow ceiling fan over bay 02
    const fanM = std({ color: 0x2a2e34, roughness: 0.45, metalness: 0.6 }), bladeM = std({ color: 0xb9bdc2, roughness: 0.4, metalness: 0.6 });
    kit.cyl(0.035, 0.24, fanM, 0, CH - 0.74, -8.2, 0, 0, 0, 8);
    const fan = new THREE.Group(); fan.position.set(0, CH - 0.85, -8.2); scene.add(fan);
    fan.add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.22, 20), fanM));
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3, bl = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.016, 0.2), bladeM);
      bl.rotation.order = "YXZ"; bl.rotation.set(0.14, -a, 0); bl.position.set(Math.cos(a) * 0.84, -0.05, Math.sin(a) * 0.84); fan.add(bl);
    }
    inside.fan = fan;

    // ---- each rig's services: the exhaust extraction rail with its hose looped down beside it, and the shore-power
    // reel with its coiled yellow cord; and each bay's number hung up front, lit from behind
    const hoseM = std({ map: tex(ribCanvas(), true, [70, 1]), roughness: 0.65 }), cordM = std({ color: 0xe0b40f, roughness: 0.5 }), reelM = std({ color: 0x2c4d78, roughness: 0.5, metalness: 0.4 });
    BAYS.forEach((b) => {
      const hx = b.c - 1.95, hz = b.dz;
      kit.box(0.1, 0.12, 10.5, steel, hx, CH - 0.86, -8.2);
      kit.box(0.16, 0.12, 0.2, dk, hx, CH - 0.98, -6.4 + hz);
      const hose = new THREE.CatmullRomCurve3([V3(hx, CH - 1.04, -6.4 + hz), V3(hx - 0.02, 3.5, -6.45 + hz), V3(hx - 0.11, 2.3, -6.6 + hz), V3(hx - 0.25, 1.6, -6.95 + hz), V3(hx - 0.35, 1.45, -7.35 + hz), V3(hx - 0.37, 1.62, -7.7 + hz), V3(hx - 0.35, 1.95, -7.85 + hz)]);
      mesh(new THREE.TubeGeometry(hose, 80, 0.075, 12), hoseM, 0, 0, 0);
      kit.cyl(0.09, 0.26, dk, hx - 0.35, 2.08, -7.88 + hz, -0.3, 0, 0, 14);
      const rx = b.c + 1.9, rz = -8.7 + hz;
      kit.box(0.4, 0.3, 0.3, reelM, rx, CH - 0.55, rz); kit.cyl(0.012, 0.4, dk, rx, CH - 0.2, rz, 0, 0, 0, 6);
      const top = V3(rx, CH - 0.72, rz), bot = V3(rx - 0.12, 1.55, rz - 0.1), coil = [];
      for (let i = 0; i <= 240; i++) {
        const k = i / 240, a = k * Math.PI * 2 * 26, r = 0.045 * Math.min(1, Math.min(k, 1 - k) * 12);
        coil.push(top.clone().lerp(bot, k).add(V3(Math.cos(a) * r, 0, Math.sin(a) * r)));
      }
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 480, 0.011, 6), cordM, 0, 0, 0);
      kit.box(0.07, 0.14, 0.07, dk, bot.x, 1.48, bot.z);
      const sc = baySignCanvas(b.n), sm = std({ map: tex(sc), emissive: 0xffffff, emissiveMap: tex(sc), emissiveIntensity: 0.35, roughness: 0.55, metalness: 0.2 });
      mesh(...frontOnly(new THREE.BoxGeometry(1.5, 0.45, 0.05), [navy, navy, navy, navy, sm, navy]), b.c, 4.08, -2.6);
      [-0.5, 0.5].forEach((o) => kit.cyl(0.006, CH - 4.3, dk, b.c + o, (CH + 4.3) / 2, -2.6, 0, 0, 0, 6));
    });

    // ---- the far wall: a drive-out door for each bay, closed, with its guides, coil hood, opener and chain, push
    // buttons, bollards, the street's light leaking under it, and a red drive-through signal on the hood
    const bd = backDoorCanvas(BW, BH);
    const bdMat = std({ map: tex(bd.c), bumpMap: tex(slatBump(N), false), bumpScale: 0.03, roughness: 0.5, metalness: 0.35, envMapIntensity: 0.8, emissive: 0xffffff, emissiveMap: tex(bd.e), emissiveIntensity: 2.2 });
    const leakM = add({ map: tex(radial([[0, "rgba(150,180,230,.7)"], [1, "rgba(150,180,230,0)"]])), opacity: 0.35 });
    const panelM = std({ color: 0x3b3e43, roughness: 0.5, metalness: 0.5 }), lit = new THREE.MeshBasicMaterial({ color: 0xff3030, toneMapped: false }), dimG = std({ color: 0x0f3a1c, roughness: 0.3 });
    const btn = [std({ color: 0x1f9d46, roughness: 0.4 }), std({ color: 0xc0262b, roughness: 0.4 }), std({ color: 0x111111, roughness: 0.4 })];
    const cap = () => new THREE.SphereGeometry(0.12, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    // bay 02's door, the light under it and its signal are its own, since that door goes up
    const own = (m, maps) => { const c = m.clone(); (maps || []).forEach((k) => { c[k] = lean(m[k].clone()); c[k].needsUpdate = true; }); return c; };
    const bd2 = own(bdMat, ["map", "bumpMap", "emissiveMap"]), leak2 = own(leakM), sigR = own(lit), sigG = new THREE.MeshBasicMaterial({ color: 0x0f3a1c, toneMapped: false });
    BAYS.forEach((b) => {
      const mine = b.c === 0;
      const dr = plane(BW, BH, mine ? bd2 : bdMat, b.c, BH / 2, zb + 0.1);
      flat(plane(BW, 0.9, mine ? leak2 : leakM, b.c, 0.008, zb + 0.4));
      if (mine) inside.out = { door: dr, mat: bd2, leak: leak2, sigR, sigG, BH, zb };
      [-1, 1].forEach((s) => {
        kit.box(0.14, BH + 0.65, 0.22, steel, b.c + s * (BW / 2 + 0.07), (BH + 0.65) / 2, zb + 0.11);
        kit.cyl(0.12, 1.1, yel, b.c + s * (BW / 2 + 0.22), 0.55, zb + 0.5, 0, 0, 0, 20);
        kit.geo(cap(), yel, b.c + s * (BW / 2 + 0.22), 1.1, zb + 0.5);
      });
      kit.box(BW + 0.5, 0.66, 0.66, galv, b.c, BH + 0.35, zb + 0.33);
      kit.box(0.28, 0.42, 0.38, dk, b.c + 2.5, BH + 0.3, zb + 0.3);
      kit.cyl(0.008, BH - 0.8, galv, b.c + 2.6, (BH + 0.1 + 0.9) / 2, zb + 0.34, 0, 0, 0, 6);
      kit.box(0.13, 0.26, 0.07, panelM, b.c - 2.55, 1.45, zb + 0.035);
      [1.52, 1.45, 1.38].forEach((y, i) => kit.cyl(0.022, 0.03, btn[i], b.c - 2.55, y, zb + 0.075, Math.PI / 2, 0, 0, 12));
      kit.box(0.16, 0.36, 0.1, dk, b.c + 1.7, BH + 0.35, zb + 0.71);
      kit.cyl(0.045, 0.02, mine ? sigR : lit, b.c + 1.7, BH + 0.43, zb + 0.77, Math.PI / 2, 0, 0, 14);
      kit.cyl(0.045, 0.02, mine ? sigG : dimG, b.c + 1.7, BH + 0.27, zb + 0.77, Math.PI / 2, 0, 0, 14);
    });
    // ---- out past bay 02's door: the wet apron behind the station, a streetlight, and across the street the dark
    // backs of buildings with a few windows lit (only ever seen through the doorway, once the door's up)
    const apron = flat(plane(16, 28, std({ color: 0x0b0d11, roughness: 0.3, metalness: 0, envMapIntensity: 0.2 }), 0, 0.002, zb - 14));
    apron.userData.outside = true;
    const lineY = std({ color: 0x8a7414, roughness: 0.5 });
    for (let z = zb - 2; z > zb - 27; z -= 3.2) flat(plane(0.12, 1.6, lineY, 0, 0.004, z));
    kit.cyl(0.07, 6.2, dk, 2.9, 3.1, zb - 8, 0, 0, 0, 10);
    kit.box(1.2, 0.08, 0.1, dk, 2.35, 6.15, zb - 8);
    plane(0.5, 0.12, new THREE.MeshBasicMaterial({ color: 0xdbe6ff, toneMapped: false }), 1.95, 6.09, zb - 8).rotation.x = Math.PI / 2;
    const halo = plane(3.2, 3.2, add({ map: tex(radial([[0, "rgba(200,215,255,.55)"], [1, "rgba(200,215,255,0)"]])), opacity: 0.6 }), 1.95, 5.9, zb - 7.9);
    const street = new THREE.SpotLight(0xc9d6ff, 0, 22, 0.75, 0.6, 1.4); street.position.set(1.95, 6, zb - 8); street.target.position.set(1.2, 0, zb - 9);
    scene.add(street, street.target);
    const bk = mk(1024, 512), bx = bk.getContext("2d");
    const sky = bx.createLinearGradient(0, 0, 0, 512); sky.addColorStop(0, "#05070d"); sky.addColorStop(0.55, "#141d31"); sky.addColorStop(0.85, "#2a3550"); sky.addColorStop(1, "#1c2436");
    bx.fillStyle = sky; bx.fillRect(0, 0, 1024, 512);
    for (let x = 0; x < 1024;) {
      const w = 90 + rnd() * 160, h = 150 + rnd() * 230; bx.fillStyle = `rgb(${3 + rnd() * 4},${4 + rnd() * 4},${7 + rnd() * 5})`; bx.fillRect(x, 512 - h, w, h);
      for (let wy = 512 - h + 18; wy < 470; wy += 30) for (let wx = x + 12; wx < x + w - 20; wx += 26) {
        if (rnd() < 0.16) { bx.fillStyle = rnd() < 0.7 ? "rgba(255,196,120,.85)" : "rgba(170,200,255,.7)"; bx.fillRect(wx, wy, 12, 15); }
      }
      x += w + 4;
    }
    plane(34, 13, new THREE.MeshBasicMaterial({ map: tex(bk), fog: false, color: 0xb0b8c8 }), 0, 6, zb - 27);
    inside.out = Object.assign(inside.out || {}, { street, halo });

    // the unit status board and its glow (left end of the far wall), the clock (right end), an extinguisher, heaters
    const endX = (HW + S + BW / 2 + 0.14) / 2;
    kit.box(1.16, 0.71, 0.05, dk, -endX, 3.55, zb + 0.03);
    plane(1.1, 0.645, new THREE.MeshBasicMaterial({ map: tex(statusCanvas()), toneMapped: false }), -endX, 3.55, zb + 0.056);
    plane(1.7, 1.1, add({ map: tex(radial([[0, "rgba(120,170,255,.4)"], [1, "rgba(120,170,255,0)"]])), opacity: 0.35 }), -endX, 3.55, zb + 0.06);
    const ck = mk(128, 128); clockDraw(ck);
    const ckT = tex(ck); LIVE.add(ckT); inside.clock = { c: ck, t: ckT, m: new Date().getMinutes() };
    kit.cyl(0.22, 0.05, dk, endX, 3.6, zb + 0.025, Math.PI / 2, 0, 0, 28);
    plane(0.4, 0.4, std({ map: ckT, transparent: true, roughness: 0.4 }), endX, 3.6, zb + 0.052);
    kit.cyl(0.085, 0.5, red, -HW + 0.35, 0.85, zb + 0.12, 0, 0, 0, 16); kit.cyl(0.04, 0.12, dk, -HW + 0.35, 1.16, zb + 0.12, 0, 0, 0, 10);
    const heater = std({ color: 0x8b8d84, roughness: 0.6, metalness: 0.4 });
    [-1, 1].forEach((s) => {
      kit.box(0.7, 0.55, 0.5, heater, s * (HW - 0.9), CH - 1.1, zb + 1.9);
      for (let i = 0; i < 6; i++) kit.box(0.6, 0.02, 0.06, dk, s * (HW - 0.9), CH - 1.3 + i * 0.07, zb + 2.17, -0.5);
      kit.cyl(0.012, 0.8, dk, s * (HW - 0.9), CH - 0.4, zb + 1.9, 0, 0, 0, 6);
    });
    // lockers down the left wall at the back, wire shelving with supplies on the right
    const lockerM = std({ color: 0x59636e, roughness: 0.5, metalness: 0.5 });
    for (let i = 0; i < 6; i++) {
      const lz = zb + 1.0 + i * 0.62;
      kit.box(0.5, 2.0, 0.6, lockerM, -HW + 0.25, 1.0, lz);
      kit.box(0.012, 0.45, 0.4, dk, -HW + 0.505, 1.62, lz);
      kit.box(0.02, 0.16, 0.03, galv, -HW + 0.51, 1.05, lz + 0.22);
    }
    const shx = HW - 0.25;
    [[-11.7, -0.2], [-11.7, 0.2], [-13.5, -0.2], [-13.5, 0.2]].forEach(([z, o]) => kit.box(0.025, 2.0, 0.025, galv, shx + o, 1.0, z));
    [0.15, 0.7, 1.25, 1.8].forEach((y, j) => {
      kit.box(0.45, 0.02, 1.8, galv, shx, y, -12.6);
      if (j < 3) for (let z = -13.35; z < -11.85;) { const w = 0.22 + rnd() * 0.25, h = 0.18 + rnd() * 0.3; kit.box(0.34 + rnd() * 0.06, h, w, card, shx, y + 0.01 + h / 2, z + w / 2); z += w + 0.04 + rnd() * 0.1; }
    });

    // ---- in the aisles: a stretcher by bay 02, a stack of cones, a wet-floor sign by the puddle with the mop bucket,
    // an oxygen cylinder cart and a biohazard bin
    const sx = -2.9, sz = -7.0;
    [-1, 1].forEach((s) => { kit.box(0.03, 0.03, 1.5, galv, sx + s * 0.22, 0.1, sz); kit.box(0.47, 0.03, 0.03, galv, sx, 0.1, sz + s * 0.72); });   // the base frame
    [-1, 1].forEach((s) => { kit.box(0.03, 0.03, 1.25, galv, sx + s * 0.22, 0.36, sz, 0.42); kit.box(0.03, 0.03, 1.25, galv, sx + s * 0.22, 0.36, sz, -0.42); });
    [[-0.22, -0.68], [0.22, -0.68], [-0.22, 0.68], [0.22, 0.68]].forEach(([ox, oz]) => kit.cyl(0.06, 0.04, dk, sx + ox, 0.06, sz + oz, 0, 0, Math.PI / 2, 12));
    kit.box(0.56, 0.04, 1.95, galv, sx, 0.63, sz);
    kit.box(0.54, 0.09, 1.25, rubber, sx, 0.695, sz + 0.33);
    kit.box(0.54, 0.09, 0.66, rubber, sx, 0.86, sz - 0.58, 0.55);
    [-1, 1].forEach((s) => kit.box(0.02, 0.05, 1.3, galv, sx + s * 0.29, 0.77, sz + 0.25));
    [-0.05, 0.4, 0.8].forEach((o) => kit.box(0.565, 0.012, 0.05, orange, sx, 0.745, sz + o));
    const coneM = std({ map: tex(coneStripe()), roughness: 0.6 });
    [[-2.55, -10.6, 3], [-2.15, -11.0, 1]].forEach(([px, pz, n]) => {
      for (let i = 0; i < n; i++) { kit.box(0.36, 0.035, 0.36, dk, px, 0.0175 + i * 0.1, pz); kit.geo(new THREE.ConeGeometry(0.15, 0.7, 16, 1, true), coneM, px, 0.385 + i * 0.1, pz); }
    });
    const wetM = std({ map: tex(wetCanvas()), roughness: 0.5, side: THREE.DoubleSide });
    [-1, 1].forEach((s) => kit.geo(new THREE.PlaneGeometry(0.3, 0.62), wetM, 2.35, 0.303, -5.0 + s * 0.065, -s * 0.21, 0, 0));
    kit.cyl(0.2, 0.32, yel, 2.85, 0.24, -5.45, 0, 0, 0, 18); kit.box(0.46, 0.05, 0.46, yel, 2.85, 0.05, -5.45);
    kit.cyl(0.012, 1.35, galv, 2.95, 0.78, -5.4, 0.25, 0, -0.18, 6);
    const o2 = std({ color: 0x1f6b3a, roughness: 0.35, metalness: 0.4 });
    kit.box(0.62, 0.04, 0.36, dk, 2.5, 0.12, -12.3);
    [-0.22, 0.22].forEach((ox) => kit.cyl(0.07, 0.04, dk, 2.5 + ox, 0.07, -12.3, 0, 0, Math.PI / 2, 12));
    [-0.29, 0.29].forEach((ox) => kit.box(0.04, 1.1, 0.04, dk, 2.5 + ox, 0.69, -12.45)); kit.box(0.62, 0.04, 0.04, dk, 2.5, 1.22, -12.45);
    [-0.2, -0.065, 0.065, 0.2].forEach((ox) => { kit.cyl(0.065, 1.0, o2, 2.5 + ox, 0.64, -12.28, 0, 0, 0, 14); kit.cyl(0.025, 0.12, galv, 2.5 + ox, 1.2, -12.28, 0, 0, 0, 8); });
    kit.box(0.46, 0.72, 0.46, red, 2.5, 0.36, -14.3); kit.box(0.5, 0.05, 0.5, dk, 2.5, 0.745, -14.3);

    kit.flush();

    // dust drifting in the light
    const DN = mobile ? 140 : 320, dp = new Float32Array(DN * 3);
    for (let i = 0; i < DN; i++) dp.set([(rnd() - 0.5) * 8, 0.3 + rnd() * (FY - 0.6), -1.2 - rnd() * 12.5], i * 3);
    const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(dp, 3));
    inside.dust = new THREE.Points(dg, new THREE.PointsMaterial({ size: 0.02, map: tex(radial([[0, "rgba(255,255,255,1)"], [1, "rgba(255,255,255,0)"]], 32)), color: 0xffeedd, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    inside.dust.userData.top = FY - 0.3;
    scene.add(inside.dust);

    // light: a key over bay 02's rear doors, high-bay pools down each bay, and a soft fill; inside, the night's blue
    // sky light gives way to the station's own
    const key = new THREE.SpotLight(0xffe7cc, 0, 14, 0.62, 0.7, 2);
    key.position.set(0, FY - 0.1, -1.6); key.target.position.set(0, 1.5, inside.rearZ); scene.add(key, key.target);
    const pool = new THREE.SpotLight(0xfff1de, 0, 12, 0.95, 0.8, 2);
    pool.position.set(0, FY - 0.1, -9.6); pool.target.position.set(0, 0, -9.8); scene.add(pool, pool.target);
    if (!mobile) [key, pool].forEach((l) => { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0005; l.shadow.radius = 3; });
    inside.sidePools = BAYS.filter((b) => b.c).map((b) => {
      const l = new THREE.SpotLight(0xfff1de, 0, 12, 0.95, 0.8, 2);
      l.position.set(b.c, FY - 0.1, -8.6 + b.dz); l.target.position.set(b.c, 0, -8.8 + b.dz); scene.add(l, l.target); return l;
    });
    const fill = new THREE.PointLight(0xd7e0f0, 0, 18, 2); fill.position.set(0, FY, zc); scene.add(fill);
    inside.key = key; inside.pool = pool; inside.fill = fill;
    inside.hemi = scene.children.find((o) => o.isHemisphereLight); inside.moon = scene.children.find((o) => o.isDirectionalLight);
    if (inside.hemi) { inside.hemiOut = inside.hemi.color.clone(); inside.hemiIn = new THREE.Color(0x3a3b3f); }

    // everything in here, so none of it is drawn while the door is shut
    inside.objs = scene.children.filter((o) => !before.has(o) && !o.isLight);
    inside.objs.forEach((o) => { o.userData.inside = true; });
    inside.shown = true;
  }

  // the model: Draco-compressed GLB, loaded with three's own r128 loaders (same version as the scene)
  let gltf = null;
  function loadAmbulance() {
    return loadExtra(EX + "loaders/GLTFLoader.js", "GLTFLoader")
      .then(() => loadExtra(EX + "loaders/DRACOLoader.js", "DRACOLoader"))
      .then(() => new Promise((res, rej) => {
        const dl = new THREE.DRACOLoader(); dl.setDecoderPath(EX + "libs/draco/gltf/");
        gltf = new THREE.GLTFLoader(); gltf.setDRACOLoader(dl);
        gltf.load(mobile ? MOBILE_URL : MODEL_URL, (g) => res(g.scene), undefined, rej);
      }))
      .catch((e) => { console.warn("[bbc bay] the ambulance didn't load:", e); if (gltf && gltf.dracoLoader) gltf.dracoLoader.dispose(); return null; });
  }
  function loadLod() {
    return new Promise((res, rej) => gltf.load(LOD_URL, (g) => res(g.scene), undefined, rej))
      .catch((e) => { console.warn("[bbc bay] the side bays' lighter model didn't load (they keep the full one):", e); return null; })
      .finally(() => gltf.dracoLoader && gltf.dracoLoader.dispose());
  }
  function placeAmbulance(root) {
    const V = () => new THREE.Vector3(), B = () => new THREE.Box3();
    const DECAL = /dnr_logo|Vinyl_DNR|Decal_/i;   // the decal materials (the lenses are see-through too, but aren't decals)
    // the DNR decals sit right on the bodywork: lift each one a hair off its panel so it always draws on top
    root.traverse((o) => {
      if (!o.isMesh || !DECAL.test(o.material.name || "") || !o.geometry.attributes.normal) return;
      const n = V().fromBufferAttribute(o.geometry.attributes.normal, 0).applyQuaternion(o.quaternion).normalize();
      o.position.addScaledVector(n, 0.0025);
    });
    root.rotation.y = -Math.PI / 2;                    // its rear (+X in Blender) turns to face the door
    root.updateMatrixWorld(true);
    let b = B().setFromObject(root);
    root.scale.setScalar(1);                           // the truck comes in at real size (metres)
    root.updateMatrixWorld(true);
    b = B().setFromObject(root);
    root.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, inside.rearZ - b.max.z);
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = !mobile;
      const m = o.material;
      if (m.map) m.map.anisotropy = 4;
      ["map", "normalMap", "roughnessMap", "metalnessMap", "emissiveMap", "aoMap", "alphaMap"].forEach((k) => lean(m[k]));
      m.envMapIntensity = 0.55;
      if (m.transparent) {   // decals and lenses: cut out rather than blended, so they sort cleanly; decals also pull forward
        m.transparent = false; m.depthWrite = true; m.alphaTest = 0.4;
        if (DECAL.test(m.name || "")) { m.polygonOffset = true; m.polygonOffsetFactor = -2; }
      }
    });
    scene.add(root);
    const logo = root.getObjectByName("DEC_DNR_Vinyl_Rear"), body = root.getObjectByName("BOX_Body_legacy") || root;
    const bb = B().setFromObject(body), lb = logo ? B().setFromObject(logo) : null;
    inside.logo = lb ? lb.getCenter(V()) : new THREE.Vector3(0, bb.min.y + (bb.max.y - bb.min.y) * 0.55, bb.max.z);
    // its warning lights, laid over the truck's own rear LED heads (LED_Rear_01..18): the top row is white, red, white,
    // red, white; each corner stack has a red warning light on top, then amber (turn) and white (reversing), which stay
    // dark; the small reds along the roof edge and the bars down low are markers and tail lights, on steady. Each flashes
    // in its own colour, and only once you're inside.
    const bs = bb.getSize(V()), cx = bb.min.x + 0.5 * bs.x;
    const lensC = mk(64, 48), lx = lensC.getContext("2d");
    lx.shadowColor = "#fff"; lx.shadowBlur = 7; lx.fillStyle = "#fff"; lx.fillRect(9, 8, 46, 32);
    const lensT = ctex(lensC), haloT = ctex(radial([[0, "rgba(255,255,255,1)"], [0.18, "rgba(255,255,255,.5)"], [1, "rgba(255,255,255,0)"]]));
    const lin = (h) => new THREE.Color(h).convertSRGBToLinear();   // colours are given as on screen
    // the lens face is painted over with its light (so a red stays red, not blown out to orange), the halo adds to the scene
    const glowOf = (Kind, map, color, face) => new Kind({ map, color: lin(color), transparent: true, depthWrite: false, blending: face ? THREE.NormalBlending : THREE.AdditiveBlending, opacity: 0, fog: false, toneMapped: false });
    const WHITE = 0xeef3ff, RED = 0xff2414, group = new THREE.Group(), lenses = [];
    let lz = bb.max.z;
    root.traverse((o) => {
      const mt = /^LED_Rear_(\d+)_(Red|White|Amber)$/.exec(o.name);
      if (!mt || mt[2] === "Amber") return;
      const lb2 = B().setFromObject(o), c2 = lb2.getCenter(V()), s2 = lb2.getSize(V()), n = +mt[1];
      // which flash: 0 left reds, 1 right reds, 2 whites, 3 steady (markers and tails)
      const g = n >= 12 ? 3 : mt[2] === "White" ? 2 : (c2.x < cx ? 0 : 1), color = mt[2] === "White" ? WHITE : RED;
      if (mt[2] === "White" && n > 5) return;      // the stacks' bottom whites are reversing lights
      const lens = new THREE.Mesh(new THREE.PlaneGeometry(s2.x * 1.1, s2.y * 1.1), glowOf(THREE.MeshBasicMaterial, lensT, color, true));
      lens.position.set(c2.x, c2.y, lb2.max.z + 0.006); group.add(lens); lz = Math.max(lz, lb2.max.z);
      let halo = null;
      if (g < 3) { halo = new THREE.Sprite(glowOf(THREE.SpriteMaterial, haloT, color)); halo.scale.setScalar(s2.x * 3.4); halo.position.set(c2.x, c2.y, lb2.max.z + 0.05); group.add(halo); }
      lenses.push({ lens, halo, g });
    });
    // and the light they throw: red from whichever side is flashing, white from the middle
    const ly = bb.min.y + 0.82 * bs.y, red = new THREE.PointLight(lin(RED), 0, 12, 2), white = new THREE.PointLight(lin(0xdfe7ff), 0, 12, 2);
    red.position.set(bb.min.x + 0.5 * bs.x, ly, lz + 0.6); white.position.set(bb.min.x + 0.5 * bs.x, ly, lz + 0.6); group.add(red, white);
    group.visible = false; scene.add(group);
    inside.bar = { group, lenses, red, white, xl: bb.min.x + 0.22 * bs.x, xr: bb.min.x + 0.78 * bs.x, on: false, at: 0 };
    const tag = (o) => { o.userData.inside = true; o.visible = inside.shown; inside.objs.push(o); };
    // a soft contact shadow under it (phones draw no real shadows)
    const all = B().setFromObject(root), sz = all.getSize(V()), c = all.getCenter(V());
    const sc = document.createElement("canvas"); sc.width = sc.height = 128; const sx = sc.getContext("2d"), sg = sx.createRadialGradient(64, 64, 10, 64, 64, 64);
    sg.addColorStop(0, "rgba(0,0,0,.8)"); sg.addColorStop(1, "rgba(0,0,0,0)"); sx.fillStyle = sg; sx.fillRect(0, 0, 128, 128);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(sz.x * 1.25, sz.z * 1.15), new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: ctex(sc), transparent: true, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.set(c.x, 0.008, c.z); scene.add(sh); ground.push(sh); tag(root); tag(sh);
    // bays 01 and 03: the same rig again (sharing its geometry and textures), parked a touch off true
    inside.ambs = [root];
    BAYS.filter((b) => b.c).forEach((b) => {
      const r = root.clone(); r.rotation.y += b.yaw; r.position.x += b.c; r.position.z += b.dz; scene.add(r); inside.ambs.push(r);
      const s2 = sh.clone(); s2.position.x += b.c; s2.position.z += b.dz; scene.add(s2); ground.push(s2);
      tag(r); tag(s2);
    });
    inside.amb = root; shadowDirty = true;
    // for driving out: where it's parked, and headlights out front (only on once it's rolling)
    const head = new THREE.SpotLight(0xfff1dc, 0, 26, 0.5, 0.5, 1.2);
    head.position.set(c.x, 0.9, all.min.z - 0.3); head.target.position.set(c.x, 0, all.min.z - 12); scene.add(head, head.target);
    inside.drive = { root, sh, z0: root.position.z, sz0: sh.position.z, head, hz: head.position.z, tz: head.target.position.z, d: 0 };
    // they're only ever seen from a distance, so once yours is in they swap to a lighter copy of its geometry (the same
    // parts on the same textures, with about a third of the triangles). If that doesn't come, they keep the full one
    // (phones skip this: their copy is already the light one)
    (mobile ? (gltf.dracoLoader && gltf.dracoLoader.dispose(), Promise.resolve(null)) : loadLod()).then((lod) => {
      if (!lod) return;
      const geo = {}; lod.traverse((o) => { if (o.isMesh) geo[o.name] = o.geometry; });
      inside.ambs.slice(1).forEach((r) => r.traverse((o) => { if (o.isMesh && geo[o.name] && !/logo|DNR|Decal/i.test(o.name)) o.geometry = geo[o.name]; }));
      shadowDirty = true;
    });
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
  // the warning lights' pattern, over 1.2 s: a triple flash on the left reds, a double on the whites, a triple on the
  // right reds, a double on the whites again
  const pulse = (c, at) => Math.min(1, at.reduce((s, a) => s + Math.max(0, 1 - Math.abs(c - a) / 0.03), 0));
  const FLASH = [[0.05, 0.13, 0.21], [0.65, 0.73, 0.81], [0.35, 0.43, 0.95, 1.03]];
  // where along the door's part of the scroll: the bolts let go, it rolls up (the bay's strip lights stutter on),
  // you walk in up to the ambulance's rear doors, hold on the DNR logo, then the bay dims back behind the logo
  // ... and then bay 02's far door rolls up, the signal goes green and the ambulance drives out into the night
  const P_UNLOCK = 0.025, P_UP0 = 0.04, P_UP1 = 0.31, P_LIT0 = 0.09, P_LIT1 = 0.2, P_IN0 = 0.23, P_IN1 = 0.6, P_HOLD = 0.69, DIM = 0.4;
  const P_OPEN0 = 0.67, P_OPEN1 = 0.79, P_DRV0 = 0.74, P_DRV1 = 0.95, P_DIM0 = 0.91, DRIVE = 26;
  let unlocked = false, clunkAt = -1, lastP = -1, lastNow = 0, seen = true, shadowDirty = true, tick = 0, clockAt = 0;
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
    for (let i = 0; i < 2 && warm.length; i++) renderer.initTexture(warm.shift());   // phones: textures up a couple a frame
    draw(now);
  }
  function draw(now) {
    const t = (now - started) / 1000, dt = Math.min(0.05, lastNow ? (now - lastNow) / 1000 : 0.016); lastNow = now;
    const p = clamp(bay.p || 0, 0, 1);
    // past the door the bay stays on behind the logo; once it's only a backdrop, phones draw it every other frame
    if (!seen) { lastP = p; return; }
    if (p >= 0.999 && mobile && (tick++ & 1)) return;
    resize();
    // the drive out: the far door goes up, then the rig pulls away (it picks up speed), its lights going
    const open = ease(seg(p, P_OPEN0, P_OPEN1)), go = seg(p, P_DRV0, P_DRV1), dz = DRIVE * go * go;
    // the bay's strip lights stutter on as the door comes up
    const lit = seg(p, P_LIT0, P_LIT1), on = lit >= 1 ? 1 : lit <= 0 ? 0 : (Math.sin(t * 53) * Math.sin(t * 19) > 0.1 ? lit : lit * 0.12);
    if (inside.key) {
      inside.tube.color.setScalar(0.08 + 0.92 * on); inside.haze.opacity = 0.05 * on;
      inside.key.intensity = 3.4 * on; inside.pool.intensity = 2.6 * on; inside.fill.intensity = 0.55 * on;
      inside.sidePools.forEach((l) => { l.intensity = 2.2 * on; });
      inside.fan.rotation.y += dt * 0.9;
      if (t - clockAt > 5) {   // the clock ticks over with the visitor's own time
        clockAt = t; const m = new Date().getMinutes();
        if (m !== inside.clock.m) { inside.clock.m = m; clockDraw(inside.clock.c); inside.clock.t.needsUpdate = true; }
      }
      inside.dust.material.opacity = 0.6 * on;
      const da = inside.dust.geometry.attributes.position.array, top = inside.dust.userData.top;
      for (let i = 0; i < da.length; i += 3) {
        da[i] += Math.cos(t * 0.3 + i) * 0.0004; da[i + 1] += 0.0012 + Math.sin(t * 0.5 + i * 1.3) * 0.0008;
        if (da[i + 1] > top) da[i + 1] = 0.3;
      }
      inside.dust.geometry.attributes.position.needsUpdate = true;
      // once you're in, the night's blue sky light gives way to the bay's own
      const inK = seg(p, 0.35, 0.58);
      if (inside.hemi) { inside.hemi.color.copy(inside.hemiOut).lerp(inside.hemiIn, inK); inside.hemi.intensity = lerp(0.3, 0.22, inK); }
      if (inside.moon) inside.moon.intensity = lerp(0.2, 0.04, inK);
    }
    if (inside.out && inside.out.door) {
      const o = inside.out, k = 1 - open;
      o.door.visible = k > 0.002; o.door.scale.y = Math.max(k, 0.002); o.door.position.y = o.BH - (o.BH * k) / 2;
      o.mat.map.repeat.y = k;   // the bottom of the door rises, the rest is wound up in the coil
      o.leak.opacity = 0.35 + 0.5 * open;
      o.sigR.color.setHex(open > 0.05 ? 0x2a0707 : 0xff3030); o.sigG.color.setHex(open > 0.05 ? 0x30ff70 : 0x0f3a1c);
      o.street.intensity = 3.2 * on; o.halo.material.opacity = 0.6 * on;
    }
    if (inside.drive && dz !== inside.drive.d) {
      const d = inside.drive; d.d = dz;
      d.root.position.z = d.z0 - dz; d.sh.position.z = d.sz0 - dz;
      d.head.position.z = d.hz - dz; d.head.target.position.z = d.tz - dz; d.head.target.updateMatrixWorld();
      shadowDirty = true;
    }
    if (inside.drive) inside.drive.head.intensity = 2.4 * Math.min(1, go * 6);
    // the right-hand wall pack is getting old: every so often it stutters
    for (const L of lamps) {
      if (L.flick && t > L.until + 4 && Math.random() < dt * 0.12) L.until = t + 0.5 + Math.random() * 0.5;
      const on = t < L.until ? (Math.sin(t * 61) * Math.sin(t * 23) > 0.15 ? 0.25 : 1) : 1;
      L.k += (on - L.k) * Math.min(1, dt * 30);
      L.spot.intensity = 2.4 * L.k; L.lens.emissiveIntensity = 1.6 * L.k; L.halo.material.opacity = 0.55 * L.k; L.wash.material.opacity = 0.35 * L.k;
    }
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
    // behind the shut door there's nothing to see, so the station's insides aren't drawn until it starts to lift
    const shown = up > 0;
    if (inside.objs && shown !== inside.shown) { inside.shown = shown; inside.objs.forEach((o) => { o.visible = shown; }); if (shown) shadowDirty = true; }
    if (drizzle) { // the drizzle falls, and wraps back to the top
      const a = drizzle.geometry.attributes.position.array, fall = dt * 7;
      for (let i = 0; i < a.length; i += 6) { a[i + 1] -= fall; a[i + 4] -= fall; if (a[i + 1] < 0) { a[i + 1] += 8; a[i + 4] += 8; } }
      drizzle.geometry.attributes.position.needsUpdate = true;
    }
    // the camera: a slow push as the door goes up, a walk through the doorway up to the ambulance's rear doors,
    // a last slow push onto the DNR logo, and then it just breathes while the logo and tagline play over it
    const walk = ease(seg(p, P_IN0, P_IN1)), hold = ease(seg(p, P_IN1, P_HOLD)), idle = seg(p, P_HOLD, 1);
    const E = endPose();
    const arc = (frame.portrait ? 0.55 : 1.0) * Math.sin(Math.PI * walk);
    camera.position.set(
      arc + Math.sin(t * 0.31) * 0.06 * idle,
      lerp(base.y, E.y, walk) + Math.sin(t * 0.23) * 0.03 * idle,
      lerp(base.z * (1.08 - 0.08 * seg(p, 0, P_IN0)), E.z - E.d * 0.08 * hold, walk));
    const watch = ease(seg(p, P_DRV0 - 0.02, P_DRV1));
    camera.position.z += 1.4 * watch; camera.position.y = lerp(camera.position.y, 1.85, watch);
    camera.lookAt(arc * 0.3, lerp(lerp(base.y - 0.05, E.ty, walk), 1.9, watch), lerp(lerp(-6, E.tz, walk), inside.out ? inside.out.zb - 6 : E.tz, watch));
    // bay 02's warning lights come on once you're through the door, and stay on from the hold through the drive out
    // (the camera eases back toward the doorway to watch it go); they only go off if you back out before then
    if (inside.bar) {
      const B = inside.bar, cz = camera.position.z, arrived = p >= P_IN1;
      if (!B.on && (cz < -0.6 || arrived)) { B.on = true; B.at = t; } else if (B.on && cz > -0.3 && !arrived) B.on = false;
      B.group.visible = B.on; B.group.position.z = -dz;
      if (B.on) {
        const c = (t - B.at) % 1.2, k = FLASH.map((at) => pulse(c, at)).concat(0.6);
        B.lenses.forEach((o) => { o.lens.material.opacity = k[o.g]; if (o.halo) o.halo.material.opacity = k[o.g] * 0.85; });
        B.red.intensity = 3 * Math.max(k[0], k[1]); B.red.position.x = k[0] >= k[1] ? B.xl : B.xr;
        B.white.intensity = 2.4 * k[2];
      }
    }
    for (const f of mist) f.material.map.offset.x += f.userData.drift * dt;
    // the reflections (wet apron outside, sealed floor inside): everything flipped under the ground, drawn at half
    // size, without the ground itself. Phones skip it once they're inside, and the bay floor goes matte instead.
    const doRefl = !!reflRT && (!mobile || camera.position.z > 0.3);
    if (inside.refl) inside.refl.visible = doRefl && inside.shown;
    if (doRefl) {
      const db = renderer.getDrawingBufferSize(reflMat.uniforms.uRes.value);
      const rw = Math.max(2, Math.round(db.x / 2)), rh = Math.max(2, Math.round(db.y / 2));
      if (reflRT.width !== rw || reflRT.height !== rh) reflRT.setSize(rw, rh);
      reflMat.uniforms.uTime.value = t;
      ground.forEach((o) => { o.visible = false; });
      if (mobile && inside.ambs) inside.ambs.forEach((a) => { a.visible = false; });   // phones leave the rigs out of the reflections
      scene.scale.y = -1;
      renderer.setRenderTarget(reflRT); renderer.setClearColor(0x05070c, 1); renderer.clear(); renderer.render(scene, camera);
      renderer.setRenderTarget(null); renderer.setClearColor(0x000000, 0);
      scene.scale.y = 1;
      ground.forEach((o) => { o.visible = !o.userData.inside || inside.shown; });
      if (mobile && inside.ambs) inside.ambs.forEach((a) => { a.visible = inside.shown; });
    }
    // shadows are only redrawn when something that casts one moves: the rigs arriving, and yours driving out
    if (renderer.shadowMap.enabled && shadowDirty) { renderer.shadowMap.needsUpdate = true; shadowDirty = false; }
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
    door.traverse((o) => { o.castShadow = false; });
    inside.fan.traverse((o) => { o.castShadow = false; });
    amb.then((root) => { if (root) placeAmbulance(root); });
    bay.debug = () => ({ THREE, scene, camera, inside, renderer, draw });   // for poking at it from the console (draw: one frame)
    started = performance.now();
    requestAnimationFrame(loop);
  }
  init();
})();
