(function () {
  const DATA = window.PORTFOLIO_DATA;
  let currentLang = localStorage.getItem("hl_lang") || "zh";
  let currentTheme = localStorage.getItem("hl_theme") || "dark";
  let currentFilter = "all";
  let weatherMode = "snow_sakura"; // "snow_sakura" | "gale" | "sakura"
  let activeShotIdx = 0;
  let activeLabIdx = 0;
  let labSliderValue = 78;

  document.documentElement.setAttribute("data-theme", currentTheme);

  function showToast(msg) {
    const el = document.getElementById("toast-notice");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(window.__hlToast);
    window.__hlToast = setTimeout(() => el.classList.remove("show"), 2600);
  }

  function copyText(text, msg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(msg));
    } else {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      showToast(msg);
    }
  }

  /* =========================================================================
     1. UNIFIED FULL-VIEWPORT 3D CHINESE SUMI-INK & SAKURA WORLD ENGINE
        (Museum Plates · Ink Mountains · Waterfall 瀑布 · Mirror Lake 湖 ·
         Flocking Cranes 飞鸟 · Wood-Pines 木松 · Sakura 樱花 · Squirrels 松鼠 ·
         Polar Bears 北极熊 · Real Physical Accumulating Snowbank 真实积雪)
     ========================================================================= */

  const SNOW_COLS = 200;
  const snowBank = new Float32Array(SNOW_COLS);
  const snowSpray = [];
  const snowLanterns = [];
  const inkBlooms = [];
  const lakeRipples = [];
  const cardSnowLevels = new Map();

  function resetSnowBank() {
    for (let i = 0; i < SNOW_COLS; i++) {
      const u = i / (SNOW_COLS - 1);
      snowBank[i] =
        24 +
        Math.sin(u * Math.PI * 3.2 + 0.4) * 7 +
        Math.cos(u * Math.PI * 7.5) * 3.5;
    }
    snowLanterns.length = 0;
  }
  resetSnowBank();

  function initSumiInkWorld() {
    const canvas = document.getElementById("world-canvas");
    const fgCanvas = document.getElementById("fg-snow-canvas");
    const hitZone = document.getElementById("snow-hit-zone");
    if (!canvas) return;
    const bgCtx = canvas.getContext("2d");
    const fgCtx = fgCanvas ? fgCanvas.getContext("2d") : bgCtx;
    let ctx = bgCtx;
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let W = window.innerWidth;
    let H = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let time = 0;

    function resize() {
      W = window.innerWidth;
      H = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (fgCanvas && fgCtx !== bgCtx) {
        fgCanvas.width = W * dpr;
        fgCanvas.height = H * dpr;
        fgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    }
    window.addEventListener("resize", resize);
    resize();

    /* --- Preload Curated Open-Access Museum Masterpiece Scroll Backdrops --- */
    const museumImgs = {};
    ["fankuan", "mayuan", "sakura", "cranes"].forEach((k) => {
      const im = new Image();
      im.src = `assets/museum/${k}.jpg`;
      im.onload = () => {
        museumImgs[k] = im;
      };
    });

    /* --- 7 Cinematic Camera Keyframes (视角机位转换 — Sea of Memory style) --- */
    const CAMERA_SHOTS = [
      { x: 185, y: -65, z: 0, yaw: 0.11, pitch: -0.04, zoom: 1.0, leftPine: 0.38, rightSakura: 1.05, museum: "fankuan" },
      { x: -240, y: -95, z: 320, yaw: -0.16, pitch: 0.05, zoom: 1.24, leftPine: 1.18, rightSakura: 0.72, museum: "sakura" },
      { x: 145, y: -25, z: 640, yaw: 0.09, pitch: -0.07, zoom: 1.12, leftPine: 0.5, rightSakura: 0.85, museum: "mayuan" },
      { x: 35, y: 48, z: 980, yaw: -0.05, pitch: 0.03, zoom: 1.2, leftPine: 0.42, rightSakura: 0.55, museum: "mayuan" },
      { x: -130, y: -15, z: 1320, yaw: 0.08, pitch: 0.01, zoom: 1.3, leftPine: 0.96, rightSakura: 0.96, museum: "cranes" },
      { x: 165, y: -125, z: 1620, yaw: -0.1, pitch: 0.09, zoom: 0.95, leftPine: 0.38, rightSakura: 0.9, museum: "sakura" },
      { x: 0, y: 65, z: 1900, yaw: 0.0, pitch: -0.03, zoom: 1.15, leftPine: 0.85, rightSakura: 0.85, museum: "fankuan" }
    ];

    const cam = { ...CAMERA_SHOTS[0] };
    const pointer = { x: W * 0.5, y: H * 0.5, nx: 0, ny: 0, vx: 0, vy: 0, lastX: W * 0.5, lastY: H * 0.5 };

    /* --- 3D Valley Pine Grove --- */
    const worldPines = [];
    for (let i = 0; i < 26; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const worldX = side * (300 + (i * 97) % 660) + Math.sin(i * 2.3) * 110;
      const worldZ = 220 + i * 108;
      const treeH = 90 + (i * 37) % 110;
      worldPines.push({ worldX, worldZ, treeH, seed: i * 1.7 });
    }

    /* --- Flocking Sumi-Ink Cranes (水墨飞鹤 / 归林飞鸟) --- */
    const birds = [];
    for (let i = 0; i < 8; i++) {
      birds.push({
        x: W * (0.58 + i * 0.048) + (Math.random() - 0.5) * 30,
        y: H * (0.16 + Math.abs(i - 3.5) * 0.024) + (Math.random() - 0.5) * 18,
        vx: -0.62 - Math.random() * 0.25,
        vy: (Math.random() - 0.5) * 0.14,
        wingPhase: i * 0.85,
        wingSpeed: 0.095 + Math.random() * 0.02,
        scale: 0.65 + (i % 3) * 0.18,
        excited: 0
      });
    }

    /* --- Cascading Waterfall Filaments & Plunge Mist (悬崖飞瀑) --- */
    const waterfallDrops = [];
    for (let i = 0; i < 42; i++) {
      waterfallDrops.push({
        u: Math.random(), // 0..1 down the cliff
        xOff: (Math.random() - 0.5) * 26,
        speed: 0.008 + Math.random() * 0.011,
        len: 14 + Math.random() * 24,
        alpha: 0.18 + Math.random() * 0.34
      });
    }
    let waterfallSurge = 0;

    /* --- Floating Tumbling Sakura Petals (飘落樱瓣) --- */
    const sakuraPetals = [];
    for (let i = 0; i < 42; i++) {
      sakuraPetals.push({
        x: Math.random() * W,
        y: Math.random() * H,
        vx: -0.35 - Math.random() * 0.55,
        vy: 0.45 + Math.random() * 0.65,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.035,
        flip: Math.random() * Math.PI * 2,
        vFlip: 0.03 + Math.random() * 0.04,
        size: 3.6 + Math.random() * 3.4,
        alpha: 0.48 + Math.random() * 0.42
      });
    }

    /* --- Mid-Ground Ridge Polar Bear Pair --- */
    const ridgeMama = { worldX: 310, worldZ: 1180, dir: -1, phase: 0 };
    const ridgeCub = { worldX: 385, worldZ: 1200, dir: -1, phase: 1.7 };

    /* --- Lakeside Pavilion & Wine Drinkers (湖心雪亭 · 温酒对酌) + Ink Skiff (一叶扁舟) --- */
    const pavilion = {
      screenX: W * 0.695,
      screenY: H * 0.71,
      toastTimer: 60, // starts with a gentle toast!
      steams: []
    };
    const lakeBoat = {
      x: W * 0.86,
      dir: -1,
      targetX: null,
      oarPhase: 0,
      bobPhase: 0
    };

    /* --- Foreground Snowbank Wildlife --- */
    const fgBear = { x: W * 0.72, dir: -1, phase: 0, targetX: null, pauseTimer: 0, digTimer: 0, headLift: 0, breaths: [] };
    const fgCub = { x: W * 0.8, dir: -1, phase: 1.9, headLift: 0 };
    const fgSquirrel = { x: W * 0.16, dir: 1, targetX: null, hopPhase: 0, nibbleTimer: 80, tailExcited: 0 };

    /* --- Margin Overhanging Pine (Left) & Blossoming Sakura-Pine (Right) --- */
    const canopyState = {
      leftBounce: 0, leftVel: 0, rightBounce: 0, rightVel: 0,
      squirrelPerch: 0, leapT: 1, fromX: 102, fromY: 182, toX: 102, toY: 182, facing: 1
    };

    function shakeMarginBranch(isLeft) {
      if (isLeft) {
        canopyState.leftVel = 4.5;
        if (canopyState.leapT >= 1) {
          canopyState.fromX = canopyState.squirrelPerch === 0 ? 102 : 186;
          canopyState.fromY = canopyState.squirrelPerch === 0 ? 182 : 166;
          canopyState.squirrelPerch = canopyState.squirrelPerch === 0 ? 1 : 0;
          canopyState.toX = canopyState.squirrelPerch === 0 ? 102 : 186;
          canopyState.toY = canopyState.squirrelPerch === 0 ? 182 : 166;
          canopyState.facing = canopyState.toX >= canopyState.fromX ? 1 : -1;
          canopyState.leapT = 0;
        }
        for (let i = 0; i < 24; i++) {
          snowSpray.push({
            x: 30 + Math.random() * 190, y: 125 + Math.random() * 80,
            vx: (Math.random() - 0.5) * 1.4, vy: 0.5 + Math.random() * 1.4,
            r: 1.2 + Math.random() * 2.0, alpha: 0.88, deposits: true
          });
        }
      } else {
        canopyState.rightVel = 4.6;
        // Shake loose a shower of sakura petals + snow!
        for (let i = 0; i < 18; i++) {
          snowSpray.push({
            x: W - 220 + Math.random() * 200, y: 105 + Math.random() * 85,
            vx: -0.6 - Math.random() * 1.4, vy: 0.4 + Math.random() * 1.1,
            r: 3.5 + Math.random() * 2.6, alpha: 0.9, isPetal: true, rot: Math.random() * Math.PI, deposits: false
          });
        }
      }
    }

    function getSnowHeightAtX(px) {
      const clamped = Math.max(0, Math.min(W - 1, px));
      const fIdx = (clamped / Math.max(1, W - 1)) * (SNOW_COLS - 1);
      const i0 = Math.floor(fIdx);
      const i1 = Math.min(SNOW_COLS - 1, i0 + 1);
      const frac = fIdx - i0;
      return snowBank[i0] * (1 - frac) + snowBank[i1] * frac;
    }

    function addSnowAtX(px, delta, radiusCols) {
      const center = Math.round((Math.max(0, Math.min(W, px)) / Math.max(1, W)) * (SNOW_COLS - 1));
      const rad = radiusCols || 3;
      for (let d = -rad; d <= rad; d++) {
        const idx = center + d;
        if (idx >= 0 && idx < SNOW_COLS) {
          const wgt = Math.cos((d / (rad + 1)) * (Math.PI * 0.5));
          snowBank[idx] = Math.min(102, Math.max(8, snowBank[idx] + delta * wgt));
        }
      }
    }

    /* --- Snowbank Mouse Plowing & Click Lanterns --- */
    if (hitZone) {
      let lastPlowX = null;
      hitZone.addEventListener("mousemove", (e) => {
        const mx = e.clientX;
        const my = e.clientY;
        const surfY = H - getSnowHeightAtX(mx);
        if (my >= surfY - 26) {
          const vx = lastPlowX !== null ? mx - lastPlowX : pointer.vx;
          if (Math.abs(vx) > 1.2) {
            addSnowAtX(mx, -2.4, 3);
            addSnowAtX(mx + (vx > 0 ? 26 : -26), 1.5, 4);
            const cnt = Math.min(10, Math.ceil(Math.abs(vx) * 0.45));
            for (let k = 0; k < cnt; k++) {
              snowSpray.push({
                x: mx + (Math.random() - 0.5) * 14, y: surfY + 2,
                vx: vx * (0.12 + Math.random() * 0.16) + (Math.random() - 0.5) * 1.6,
                vy: -1.6 - Math.random() * 2.8, r: 1.1 + Math.random() * 2.1, alpha: 0.9, deposits: true
              });
            }
          }
          lastPlowX = mx;
        } else {
          lastPlowX = null;
        }
      });
      hitZone.addEventListener("mouseleave", () => (lastPlowX = null));
      hitZone.addEventListener("click", (e) => {
        const mx = e.clientX;
        addSnowAtX(mx, 9.5, 5);
        snowLanterns.push({ x: mx, born: time, hasCone: true });
        if (snowLanterns.length > 7) snowLanterns.shift();

        fgBear.targetX = Math.max(90, Math.min(W - 90, mx + (fgBear.x >= mx ? 46 : -46)));
        fgSquirrel.targetX = Math.max(40, Math.min(W - 40, mx - (fgBear.x >= mx ? 34 : -34)));
        fgSquirrel.tailExcited = 1.0;

        const sy = H - getSnowHeightAtX(mx);
        for (let i = 0; i < 20; i++) {
          const ang = -Math.PI * (0.12 + 0.76 * Math.random());
          const spd = 1.2 + Math.random() * 2.6;
          snowSpray.push({
            x: mx, y: sy, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
            r: 1.3 + Math.random() * 2.2, alpha: 0.92, deposits: true
          });
        }
      });
    }

    /* --- Global Pointer: Parallax, Pine/Sakura Shake, Bird Flocking & Lake Ripples --- */
    window.addEventListener("mousemove", (e) => {
      pointer.vx = Math.max(-22, Math.min(22, e.clientX - pointer.lastX));
      pointer.vy = Math.max(-22, Math.min(22, e.clientY - pointer.lastY));
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.lastX = e.clientX;
      pointer.lastY = e.clientY;
      pointer.nx = (e.clientX / Math.max(1, W) - 0.5) * 2;
      pointer.ny = (e.clientY / Math.max(1, H) - 0.5) * 2;

      if (e.clientX < 185 && e.clientY > 85 && e.clientY < 290 && Math.abs(canopyState.leftVel) < 0.7) {
        if (Math.abs(pointer.vx) + Math.abs(pointer.vy) > 8) shakeMarginBranch(true);
      } else if (e.clientX > W - 210 && e.clientY > 75 && e.clientY < 280 && Math.abs(canopyState.rightVel) < 0.7) {
        if (Math.abs(pointer.vx) + Math.abs(pointer.vy) > 8) shakeMarginBranch(false);
      }

      // Gently scatter cranes if cursor glides close to them
      birds.forEach((b) => {
        const d = Math.hypot(b.x - e.clientX, b.y - e.clientY);
        if (d < 95) {
          b.excited = 1.0;
          b.vy += (b.y < e.clientY ? -0.25 : 0.25);
        }
      });

      // Subtle mirror lake ripples when moving over the lower-mid water surface
      if (e.clientY > H * 0.68 && e.clientY < H - 85 && Math.random() < 0.14) {
        lakeRipples.push({ x: e.clientX, y: e.clientY, r: 4, alpha: 0.36 });
      }
    });

    window.addEventListener("click", (e) => {
      if (e.target.closest("#snow-hit-zone, a, button, .work-folio, .modal-sheet, .major-lab, .cert-frame, .paper-thumb-card")) return;

      inkBlooms.push({ x: e.clientX, y: e.clientY, r: 4, alpha: 0.34 });
      if (e.clientX < 240 && e.clientY < 320) shakeMarginBranch(true);
      if (e.clientX > W - 260 && e.clientY < 300) shakeMarginBranch(false);

      // Click in lake band -> concentric water ripple, pavilion toast, or steer skiff!
      if (e.clientY > H * 0.56 && e.clientY < H - 70) {
        if (Math.abs(e.clientX - pavilion.screenX) < 78 && Math.abs(e.clientY - (pavilion.screenY - 26)) < 72) {
          // Click on the lakeside pavilion -> scholars raise cups in a warm toast & stoke the wine brazier!
          pavilion.toastTimer = 150;
          lakeRipples.push({ x: pavilion.screenX, y: pavilion.screenY + 8, r: 10, alpha: 0.72 });
        } else {
          lakeRipples.push({ x: e.clientX, y: Math.max(H * 0.71, e.clientY), r: 6, alpha: 0.68 });
          waterfallSurge = 1.0;
          lakeBoat.targetX = Math.max(W * 0.12, Math.min(W * 0.94, e.clientX));
        }
      } else {
        // Click in sky -> startle ink cranes into a graceful wheeling arc + bloom sakura & snow!
        birds.forEach((b) => {
          b.excited = 1.0;
          b.vy -= 0.45 + Math.random() * 0.4;
        });
      }

      for (let i = 0; i < 14; i++) {
        const a = (Math.PI * 2 * i) / 14 + Math.random() * 0.3;
        const sp = 0.6 + Math.random() * 1.8;
        snowSpray.push({
          x: e.clientX, y: e.clientY, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.4,
          r: i % 3 === 0 ? 4.0 : 1.7 + Math.random() * 2.0,
          alpha: 0.85, isPetal: i % 3 === 0, dendritic: i % 3 === 1, rot: Math.random() * Math.PI, deposits: false
        });
      }
    });

    /* --- Card Ledge Snow Brush-Off --- */
    function setupCardSnowLedges() {
      document.querySelectorAll("[data-snow-card]").forEach((card) => {
        if (!cardSnowLevels.has(card)) cardSnowLevels.set(card, 3.2);
        card.addEventListener("mouseenter", () => {
          const lvl = cardSnowLevels.get(card) || 3;
          if (lvl <= 2.2) return;
          cardSnowLevels.set(card, 1.4);
          card.style.setProperty("--ledge-snow", "1.4px");
          const rect = card.getBoundingClientRect();
          if (rect.top > -40 && rect.top < H - 40) {
            for (let i = 0; i < 20; i++) {
              snowSpray.push({
                x: rect.left + 16 + Math.random() * Math.max(40, rect.width - 32),
                y: Math.max(10, rect.top),
                vx: (Math.random() - 0.5) * 1.3, vy: 0.4 + Math.random() * 1.4,
                r: 1.2 + Math.random() * 2.0, alpha: 0.85, deposits: true
              });
            }
          }
        });
      });
    }
    setTimeout(setupCardSnowLedges, 120);

    /* --- Falling Snowflakes Pool --- */
    const flakes = [];
    const counts = prefersReduced ? [40, 20, 6] : [120, 74, 16];
    function createFlake(layer, randomY) {
      const isFar = layer === 0, isMid = layer === 1;
      return {
        layer,
        x: Math.random() * W,
        y: randomY ? Math.random() * H : -18 - Math.random() * 45,
        r: isFar ? 0.8 + Math.random() * 1.2 : isMid ? 2.1 + Math.random() * 2.5 : 5.2 + Math.random() * 4.4,
        vy: isFar ? 0.34 + Math.random() * 0.42 : isMid ? 0.7 + Math.random() * 0.72 : 1.1 + Math.random() * 0.82,
        vx: (Math.random() - 0.5) * 0.45,
        swayAmp: isFar ? 0.3 : isMid ? 0.75 : 1.05,
        swayFreq: 0.7 + Math.random() * 1.1,
        phase: Math.random() * Math.PI * 2,
        alpha: isFar ? 0.2 + Math.random() * 0.24 : isMid ? 0.4 + Math.random() * 0.42 : 0.08 + Math.random() * 0.11,
        dendritic: isMid && Math.random() < 0.48,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.018,
        pushX: 0, pushY: 0
      };
    }
    counts.forEach((cnt, l) => {
      for (let i = 0; i < cnt; i++) flakes.push(createFlake(l, true));
    });

    /* --- Artistic Primitives --- */

    function drawSakuraPetal(x, y, size, rot, flip, alpha, isLight) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(1, Math.max(0.28, Math.abs(Math.cos(flip))));
      ctx.beginPath();
      // Classic notched cherry blossom petal silhouette
      ctx.moveTo(0, -size);
      ctx.bezierCurveTo(size * 0.9, -size * 0.8, size * 0.85, size * 0.45, 0, size);
      ctx.bezierCurveTo(-size * 0.85, size * 0.45, -size * 0.9, -size * 0.8, 0, -size);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, -size, 0, size);
      if (isLight) {
        grad.addColorStop(0, `rgba(218, 128, 146, ${alpha})`);
        grad.addColorStop(1, `rgba(246, 206, 214, ${alpha * 0.92})`);
      } else {
        grad.addColorStop(0, `rgba(244, 198, 208, ${alpha})`);
        grad.addColorStop(1, `rgba(222, 146, 164, ${alpha * 0.82})`);
      }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
    }

    function drawSakuraFlowerCluster(cx, cy, scale, isLight) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      const offsets = [
        { dx: 0, dy: 0, s: 1.0 },
        { dx: -11, dy: -6, s: 0.78 },
        { dx: 10, dy: -5, s: 0.84 },
        { dx: -5, dy: 8, s: 0.7 }
      ];
      offsets.forEach((o) => {
        ctx.save();
        ctx.translate(o.dx, o.dy);
        for (let p = 0; p < 5; p++) {
          ctx.save();
          ctx.rotate((Math.PI * 2 * p) / 5 + o.dx * 0.1);
          ctx.beginPath();
          ctx.ellipse(0, -5.2 * o.s, 2.8 * o.s, 4.6 * o.s, 0, 0, Math.PI * 2);
          ctx.fillStyle = isLight ? "rgba(232, 162, 178, 0.88)" : "rgba(246, 214, 222, 0.84)";
          ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = isLight ? "#b83b2d" : "#d96c62";
        ctx.beginPath();
        ctx.arc(0, 0, 1.8 * o.s, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      ctx.restore();
    }

    function drawInkCrane(b, isLight) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(b.scale * (b.vx < 0 ? 1 : -1), b.scale);

      const flap = Math.sin(b.wingPhase);
      const inkBody = isLight ? "rgba(28, 28, 27, 0.78)" : "rgba(236, 232, 222, 0.76)";
      const wingTip = isLight ? "rgba(20, 20, 20, 0.9)" : "rgba(184, 59, 45, 0.68)";

      ctx.strokeStyle = inkBody;
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";

      // Slender extended crane neck & trailing legs
      ctx.beginPath();
      ctx.moveTo(-14, 1);
      ctx.quadraticCurveTo(-4, -1, 13, 2);
      ctx.stroke();

      // Tiny red crown dot (丹顶鹤)
      ctx.fillStyle = "rgba(184, 59, 45, 0.85)";
      ctx.beginPath();
      ctx.arc(-12.5, 0.2, 1.3, 0, Math.PI * 2);
      ctx.fill();

      // Near & far articulated ink wings
      const wy = -10 * flap;
      ctx.beginPath();
      ctx.moveTo(-2, 0);
      ctx.quadraticCurveTo(2, wy - 4, 10, wy);
      ctx.strokeStyle = inkBody;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-1, 0);
      ctx.quadraticCurveTo(-5, wy * 0.85 - 5, -11, wy * 0.75);
      ctx.strokeStyle = wingTip;
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.restore();
    }

    function drawDendriticCrystal(x, y, r, rot, strokeStr) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.strokeStyle = strokeStr;
      ctx.lineWidth = Math.max(0.65, r * 0.17);
      ctx.lineCap = "round";
      ctx.beginPath();
      const L = r * 1.62;
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 3) * k;
        const ca = Math.cos(a), sa = Math.sin(a);
        ctx.moveTo(0, 0);
        ctx.lineTo(ca * L, sa * L);
        if (r >= 2.2) {
          for (let b = 0; b < 2; b++) {
            const dist = L * (b === 0 ? 0.5 : 0.78);
            const sub = L * (b === 0 ? 0.35 : 0.22);
            const bx = ca * dist, by = sa * dist;
            ctx.moveTo(bx, by);
            ctx.lineTo(bx + Math.cos(a + Math.PI / 3) * sub, by + Math.sin(a + Math.PI / 3) * sub);
            ctx.moveTo(bx, by);
            ctx.lineTo(bx + Math.cos(a - Math.PI / 3) * sub, by + Math.sin(a - Math.PI / 3) * sub);
          }
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    function project3D(wx, wy, wz, effCam) {
      const relZ = wz - effCam.z;
      const wrappedZ = ((relZ % 2900) + 2900) % 2900 + 110;
      const fov = 720 * effCam.zoom;
      const scale = fov / wrappedZ;
      const relX = wx - effCam.x - wrappedZ * Math.tan(effCam.yaw) * 0.55;
      const relY = wy - effCam.y + wrappedZ * Math.tan(effCam.pitch) * 0.45;
      return { sx: W * 0.5 + relX * scale, sy: H * 0.54 + relY * scale, scale, depth: wrappedZ };
    }

    function drawMuseumWashBackdrop(effCam, isLight) {
      const key = CAMERA_SHOTS[activeShotIdx] ? CAMERA_SHOTS[activeShotIdx].museum : "fankuan";
      const img = museumImgs[key] || museumImgs.fankuan;
      if (!img) return;
      ctx.save();
      // Subtle classical silk-scroll wash integrated softly into the atmospheric sky/mountains
      ctx.globalAlpha = isLight ? 0.14 : 0.1;
      const imgRatio = img.width / Math.max(1, img.height);
      const drawW = W * 1.15;
      const drawH = Math.max(H * 1.15, drawW / imgRatio);
      const ox = -W * 0.075 - effCam.yaw * 180;
      const oy = -H * 0.06 + effCam.pitch * 120;
      ctx.drawImage(img, ox, oy, drawW, drawH);
      ctx.restore();
    }

    function drawSumiMountainLayer(layerIdx, depthZ, effCam, isLight) {
      const fov = 720 * effCam.zoom;
      const pScale = fov / depthZ;
      const horizonY = H * (0.34 + layerIdx * 0.088) - effCam.y * pScale * 0.62 + effCam.pitch * 300;
      const panX = effCam.x * pScale * 0.72 + effCam.yaw * 400 * (1 - layerIdx * 0.16);

      ctx.save();
      ctx.beginPath();
      const crestPts = [];
      for (let sx = -20; sx <= W + 20; sx += 14) {
        const wx = (sx + panX) * (0.0022 + layerIdx * 0.0007);
        const ridge =
          Math.sin(wx * 1.7 + layerIdx * 2.1) * (66 - layerIdx * 9) +
          Math.cos(wx * 3.6 - layerIdx * 1.4) * (32 - layerIdx * 4) +
          Math.abs(Math.sin(wx * 0.85 + layerIdx)) * -46;
        const y = horizonY + ridge * effCam.zoom * 0.84;
        crestPts.push({ x: sx, y });
        if (sx === -20) ctx.moveTo(sx, y);
        else ctx.lineTo(sx, y);
      }

      const baseFadeY = horizonY + 210 * effCam.zoom;
      ctx.lineTo(W + 20, baseFadeY);
      ctx.lineTo(-20, baseFadeY);
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, horizonY - 105, 0, baseFadeY);
      if (isLight) {
        const aTop = 0.16 + layerIdx * 0.08;
        grad.addColorStop(0, `rgba(28, 30, 31, ${aTop})`);
        grad.addColorStop(0.54, `rgba(65, 68, 66, ${aTop * 0.46})`);
        grad.addColorStop(1, "rgba(241, 236, 225, 0)");
      } else {
        const lum = 22 + layerIdx * 8;
        const aTop = 0.4 + layerIdx * 0.12;
        grad.addColorStop(0, `rgba(${lum + 14}, ${lum + 18}, ${lum + 24}, ${aTop})`);
        grad.addColorStop(0.58, `rgba(${lum}, ${lum + 3}, ${lum + 7}, ${aTop * 0.44})`);
        grad.addColorStop(1, "rgba(12, 14, 16, 0)");
      }
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      crestPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = isLight ? `rgba(32,30,27,${0.18 + layerIdx * 0.07})` : `rgba(226,232,238,${0.14 + layerIdx * 0.06})`;
      ctx.lineWidth = 1.1;
      ctx.stroke();

      const mistY = horizonY + 72 + Math.sin(time * 0.35 + layerIdx) * 7;
      const mistGrad = ctx.createLinearGradient(0, mistY - 36, 0, mistY + 42);
      const mistRgb = isLight ? "244, 240, 231" : "18, 22, 27";
      mistGrad.addColorStop(0, `rgba(${mistRgb}, 0)`);
      mistGrad.addColorStop(0.5, `rgba(${mistRgb}, ${isLight ? 0.54 : 0.4})`);
      mistGrad.addColorStop(1, `rgba(${mistRgb}, 0)`);
      ctx.fillStyle = mistGrad;
      ctx.fillRect(0, mistY - 36, W, 78);
      ctx.restore();
    }

    /* --- Fan Kuan-Inspired Cascading Silk Waterfall (悬崖飞瀑) --- */
    function drawInkWaterfall(effCam, lakeY, isLight) {
      waterfallSurge *= 0.96;
      const wfX = W * 0.81 - effCam.yaw * 320 - effCam.x * 0.16;
      const wfTopY = H * 0.39 + effCam.pitch * 240;
      const wfBottomY = Math.max(wfTopY + 90, lakeY + 4);
      const wfH = wfBottomY - wfTopY;
      if (wfX < -80 || wfX > W + 80) return;

      ctx.save();
      // Main luminous silver-silk cascade veil
      const silkGrad = ctx.createLinearGradient(wfX, wfTopY, wfX, wfBottomY);
      if (isLight) {
        silkGrad.addColorStop(0, "rgba(255, 255, 255, 0.72)");
        silkGrad.addColorStop(0.75, "rgba(246, 244, 238, 0.52)");
        silkGrad.addColorStop(1, "rgba(255, 255, 255, 0.12)");
      } else {
        silkGrad.addColorStop(0, "rgba(220, 230, 240, 0.24)");
        silkGrad.addColorStop(0.7, "rgba(195, 212, 226, 0.18)");
        silkGrad.addColorStop(1, "rgba(230, 240, 248, 0.04)");
      }
      ctx.fillStyle = silkGrad;
      ctx.beginPath();
      ctx.moveTo(wfX - 9, wfTopY);
      ctx.lineTo(wfX + 9, wfTopY);
      ctx.lineTo(wfX + 18, wfBottomY);
      ctx.lineTo(wfX - 18, wfBottomY);
      ctx.closePath();
      ctx.fill();

      // Animated falling water filaments
      const speedMul = 1 + waterfallSurge * 1.4;
      waterfallDrops.forEach((d) => {
        d.u = (d.u + d.speed * speedMul) % 1;
        const dy = wfTopY + d.u * wfH;
        const dx = wfX + d.xOff * (0.45 + d.u * 0.65);
        ctx.strokeStyle = isLight
          ? `rgba(255, 255, 255, ${d.alpha * 1.3})`
          : `rgba(232, 240, 248, ${d.alpha})`;
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.moveTo(dx, dy);
        ctx.lineTo(dx, Math.min(wfBottomY, dy + d.len));
        ctx.stroke();
      });

      // Rising misty plunge-pool spray where waterfall meets the mirror lake
      for (let m = 0; m < 4; m++) {
        const mx = wfX + Math.sin(time * 1.3 + m * 1.8) * 18;
        const my = wfBottomY - 6 + Math.cos(time + m) * 5;
        const mr = (22 + m * 8) * (1 + waterfallSurge * 0.4);
        const mg = ctx.createRadialGradient(mx, my, 2, mx, my, mr);
        const mRgb = isLight ? "255, 254, 250" : "220, 232, 242";
        mg.addColorStop(0, `rgba(${mRgb}, ${isLight ? 0.42 : 0.16})`);
        mg.addColorStop(1, `rgba(${mRgb}, 0)`);
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    /* --- Reflective Mirror Lake (寒江镜湖) with Moon/Waterfall Shimmer & Interactive Ripples --- */
    function drawMirrorLake(lakeY, moonX, effCam, isLight) {
      ctx.save();
      const lakeH = Math.max(60, H - lakeY);
      const waterGrad = ctx.createLinearGradient(0, lakeY, 0, H);
      if (isLight) {
        waterGrad.addColorStop(0, "rgba(182, 196, 204, 0.28)");
        waterGrad.addColorStop(0.55, "rgba(155, 174, 184, 0.36)");
        waterGrad.addColorStop(1, "rgba(220, 224, 224, 0.18)");
      } else {
        waterGrad.addColorStop(0, "rgba(22, 30, 38, 0.46)");
        waterGrad.addColorStop(0.5, "rgba(16, 24, 33, 0.62)");
        waterGrad.addColorStop(1, "rgba(12, 14, 18, 0.3)");
      }
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, lakeY, W, lakeH);

      // Fine horizon shoreline shimmer
      ctx.strokeStyle = isLight ? "rgba(90, 112, 124, 0.3)" : "rgba(195, 212, 226, 0.22)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, lakeY);
      ctx.lineTo(W, lakeY);
      ctx.stroke();

      // Horizontal undulating moonlight & waterfall reflections across the lake
      for (let r = 0; r < 11; r++) {
        const ry = lakeY + 8 + r * 9.5;
        if (ry > H - 20) break;
        const rw = (36 - r * 2.2) + Math.sin(time * 2.2 + r * 1.3) * 8;
        const rx = moonX + Math.sin(time * 1.4 + r * 0.9) * 6;
        ctx.strokeStyle = isLight
          ? `rgba(184, 59, 45, ${0.18 - r * 0.013})`
          : `rgba(236, 226, 206, ${0.24 - r * 0.018})`;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(rx - rw, ry);
        ctx.lineTo(rx + rw, ry);
        ctx.stroke();
      }

      // Interactive expanding concentric water ripples (湖面水纹)
      for (let k = lakeRipples.length - 1; k >= 0; k--) {
        const rp = lakeRipples[k];
        rp.r += 0.95;
        rp.alpha *= 0.972;
        if (rp.alpha < 0.015) {
          lakeRipples.splice(k, 1);
          continue;
        }
        ctx.strokeStyle = isLight
          ? `rgba(73, 96, 110, ${rp.alpha})`
          : `rgba(210, 224, 236, ${rp.alpha})`;
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rp.r * 1.8, rp.r * 0.36, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }


    /* --- Lakeside Snow Pavilion with Two Scholars Drinking Warm Wine (张岱《湖心亭看雪》意象) --- */
    function drawLakePavilion(effCam, lakeY, isLight) {
      const px = W * 0.695 - effCam.yaw * 240 - effCam.x * 0.1;
      const py = lakeY + 12;
      pavilion.screenX = px;
      pavilion.screenY = py;
      if (px < -120 || px > W + 120) return;

      if (pavilion.toastTimer > 0) pavilion.toastTimer--;
      // Periodic natural sipping/toasting cycle + immediate toast on click
      const toastWave =
        pavilion.toastTimer > 0
          ? Math.min(1, Math.sin((pavilion.toastTimer / 150) * Math.PI) * 1.4)
          : Math.max(0, Math.sin(time * 0.85) - 0.35) / 0.65;

      const flicker = 0.84 + 0.16 * Math.sin(time * 6.5) + (pavilion.toastTimer > 0 ? 0.18 : 0);

      ctx.save();
      ctx.translate(px, py);

      // 1. Soft Inverted Water Reflection of Pavilion & Warm Wine Hearth below
      ctx.save();
      const reflGlow = ctx.createRadialGradient(0, 22, 2, 0, 24, 42);
      reflGlow.addColorStop(0, `rgba(246, 178, 86, ${(isLight ? 0.22 : 0.32) * flicker})`);
      reflGlow.addColorStop(1, "rgba(246, 178, 86, 0)");
      ctx.fillStyle = reflGlow;
      ctx.beginPath();
      ctx.ellipse(0, 22, 42, 16, 0, 0, Math.PI * 2);
      ctx.fill();

      for (let r = 0; r < 5; r++) {
        const ry = 10 + r * 6.5;
        const rw = 26 - r * 3.5 + Math.sin(time * 2.5 + r) * 3;
        ctx.strokeStyle = isLight
          ? `rgba(169, 50, 38, ${0.18 - r * 0.03})`
          : `rgba(245, 190, 108, ${0.26 - r * 0.04})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-rw, ry);
        ctx.lineTo(rw, ry);
        ctx.stroke();
      }
      ctx.restore();

      // 2. Misty Snow-Dusted Rocky Islet & Wooden Stilts
      ctx.beginPath();
      ctx.moveTo(-46, 6);
      ctx.quadraticCurveTo(-30, -4, 0, -3);
      ctx.quadraticCurveTo(32, -4, 48, 6);
      ctx.quadraticCurveTo(0, 10, -46, 6);
      ctx.closePath();
      ctx.fillStyle = isLight ? "rgba(48, 46, 43, 0.78)" : "rgba(26, 30, 36, 0.92)";
      ctx.fill();

      // Thin snow ridge on the islet bank
      ctx.beginPath();
      ctx.moveTo(-42, 4);
      ctx.quadraticCurveTo(0, -4, 44, 4);
      ctx.strokeStyle = isLight ? "rgba(255,255,255,0.9)" : "rgba(232,238,244,0.68)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Wooden deck platform
      ctx.fillStyle = isLight ? "#3a2d22" : "#241d17";
      ctx.fillRect(-35, -7, 70, 5);
      ctx.strokeStyle = isLight ? "rgba(125,98,55,0.6)" : "rgba(200,176,138,0.45)";
      ctx.lineWidth = 0.8;
      ctx.strokeRect(-35, -7, 70, 5);

      // 3. Warm Amber Charcoal Wine Brazier Glow Illuminating Pavilion Interior
      const hearthGlow = ctx.createRadialGradient(0, -18, 2, 0, -20, 48);
      hearthGlow.addColorStop(0, `rgba(252, 188, 92, ${(isLight ? 0.35 : 0.46) * flicker})`);
      hearthGlow.addColorStop(0.55, `rgba(218, 118, 56, ${(isLight ? 0.14 : 0.18) * flicker})`);
      hearthGlow.addColorStop(1, "rgba(218, 118, 56, 0)");
      ctx.fillStyle = hearthGlow;
      ctx.beginPath();
      ctx.arc(0, -20, 48, 0, Math.PI * 2);
      ctx.fill();

      // 4. Pavilion Lacquered Cinnabar Columns & Wooden Balustrades (美人靠栏杆)
      const colColor = isLight ? "#8d2f24" : "#9c392d";
      [-28, -14, 14, 28].forEach((cx) => {
        ctx.fillStyle = colColor;
        ctx.fillRect(cx - 1.4, -40, 2.8, 33);
      });
      // Low lakeside railing
      ctx.strokeStyle = isLight ? "rgba(130, 52, 38, 0.72)" : "rgba(184, 78, 62, 0.7)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-32, -14);
      ctx.lineTo(-15, -14);
      ctx.moveTo(15, -14);
      ctx.lineTo(32, -14);
      ctx.stroke();

      // 5. Low Wine Table (案几), Boiling Wine Pot (温酒炉) & Two Seated Drinking Scholars (亭中对酌)
      const scholarInk = isLight ? "#1b1917" : "#151210";
      const robeRim = isLight ? "rgba(120, 88, 52, 0.65)" : "rgba(240, 208, 152, 0.68)";

      // Low table & glowing charcoal brazier
      ctx.fillStyle = "#2d2118";
      ctx.fillRect(-9, -14, 18, 2.5);
      ctx.fillRect(-7, -11.5, 1.5, 4.5);
      ctx.fillRect(5.5, -11.5, 1.5, 4.5);

      // Little bronze wine pot (执壶) on the table
      ctx.fillStyle = "#c8a060";
      ctx.beginPath();
      ctx.arc(0, -16.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 198, 92, ${0.9 * flicker})`;
      ctx.beginPath();
      ctx.arc(0, -11.5, 2.0, 0, Math.PI * 2); // glowing brazier ember under table
      ctx.fill();

      // Left Seated Scholar (raises wine cup toward moon/snow!)
      ctx.save();
      ctx.translate(-16, -7);
      // Flowing wide-sleeved robe
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.quadraticCurveTo(-5, -12, -1, -15);
      ctx.quadraticCurveTo(4, -12, 5, 0);
      ctx.closePath();
      ctx.fillStyle = scholarInk;
      ctx.fill();
      ctx.strokeStyle = robeRim;
      ctx.lineWidth = 0.7;
      ctx.stroke();
      // Scholar head & topknot (发髻)
      ctx.beginPath();
      ctx.arc(-0.5, -18.5, 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-1.6, -21.8, 1.4, 0, Math.PI * 2);
      ctx.fill();
      // Articulated Drinking Arm holding tiny jade/amber wine cup (举杯饮酒!)
      const cupLift = toastWave * 6.5;
      const cupX = 5.5 - toastWave * 1.4;
      const cupY = -11 - cupLift;
      ctx.strokeStyle = robeRim;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(1, -12);
      ctx.quadraticCurveTo(4.5, -9 - cupLift * 0.4, cupX, cupY);
      ctx.stroke();
      // Tiny glowing wine cup
      ctx.fillStyle = "#f4d28c";
      ctx.beginPath();
      ctx.arc(cupX + 0.8, cupY - 0.8, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Right Seated Companion Scholar (pouring / returning toast)
      ctx.save();
      ctx.translate(16, -7);
      ctx.scale(-1, 1);
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.quadraticCurveTo(-5, -11.5, -1, -14.5);
      ctx.quadraticCurveTo(4, -11.5, 5, 0);
      ctx.closePath();
      ctx.fillStyle = scholarInk;
      ctx.fill();
      ctx.strokeStyle = robeRim;
      ctx.lineWidth = 0.7;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-0.5, -18.0, 3.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-1.4, -21.2, 1.3, 0, Math.PI * 2);
      ctx.fill();
      const cupLift2 = toastWave * 5.2;
      ctx.strokeStyle = robeRim;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(1, -11.5);
      ctx.quadraticCurveTo(4.5, -9 - cupLift2 * 0.4, 5.2 - toastWave * 1.0, -11 - cupLift2);
      ctx.stroke();
      ctx.fillStyle = "#f4d28c";
      ctx.beginPath();
      ctx.arc(6.0 - toastWave * 1.0, -11.8 - cupLift2, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Rising warm wine steam wisps (温酒寒烟)
      if (Math.random() < (pavilion.toastTimer > 0 ? 0.25 : 0.08)) {
        pavilion.steams.push({ x: (Math.random() - 0.5) * 6, y: -19, vy: -0.25 - Math.random() * 0.2, r: 1.5, alpha: 0.42 });
      }
      for (let s = pavilion.steams.length - 1; s >= 0; s--) {
        const st = pavilion.steams[s];
        st.y += st.vy;
        st.x += Math.sin(time * 2 + s) * 0.14;
        st.r += 0.04;
        st.alpha -= 0.0055;
        if (st.alpha <= 0) {
          pavilion.steams.splice(s, 1);
          continue;
        }
        ctx.fillStyle = isLight ? `rgba(160, 145, 125, ${st.alpha})` : `rgba(246, 232, 206, ${st.alpha})`;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 6. Double-Tiered Song-Style Sweeping Upturned Roofs with Thick Snow (飞檐雪顶)
      const roofFill = isLight ? "#242220" : "#181a1e";
      const roofStroke = isLight ? "rgba(70,60,48,0.8)" : "rgba(200,176,138,0.52)";
      const snowRoof = isLight ? "rgba(255,255,255,0.96)" : "rgba(238,242,248,0.88)";

      // Lower sweeping eaves
      ctx.beginPath();
      ctx.moveTo(-45, -39);
      ctx.quadraticCurveTo(-22, -41, 0, -54);
      ctx.quadraticCurveTo(22, -41, 45, -39);
      ctx.quadraticCurveTo(22, -36, 0, -37);
      ctx.quadraticCurveTo(-22, -36, -45, -39);
      ctx.closePath();
      ctx.fillStyle = roofFill;
      ctx.fill();
      ctx.strokeStyle = roofStroke;
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // Snow draped atop lower eaves
      ctx.beginPath();
      ctx.moveTo(-43, -40);
      ctx.quadraticCurveTo(-21, -43, 0, -55);
      ctx.quadraticCurveTo(21, -43, 43, -40);
      ctx.strokeStyle = snowRoof;
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.stroke();

      // Upper peaked pavilion roof & finial spire (攒尖顶宝珠)
      ctx.beginPath();
      ctx.moveTo(-29, -52);
      ctx.quadraticCurveTo(-12, -56, 0, -72);
      ctx.quadraticCurveTo(12, -56, 29, -52);
      ctx.closePath();
      ctx.fillStyle = roofFill;
      ctx.fill();
      ctx.strokeStyle = roofStroke;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-27, -53);
      ctx.quadraticCurveTo(-11, -58, 0, -73);
      ctx.quadraticCurveTo(11, -58, 27, -53);
      ctx.strokeStyle = snowRoof;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Finial bead atop roof peak
      ctx.fillStyle = "#c8b08a";
      ctx.beginPath();
      ctx.arc(0, -75, 2.0, 0, Math.PI * 2);
      ctx.fill();

      // Tiny hanging red lantern under right eave
      ctx.fillStyle = `rgba(218, 72, 54, ${0.9 * flicker})`;
      ctx.beginPath();
      ctx.ellipse(34, -33, 2.4, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    /* --- Solitary Ink Skiff with Bamboo Canopy, Bow Lantern & Oarsman (寒江一叶扁舟) --- */
    function drawLakeBoat(lakeY, isLight) {
      lakeBoat.bobPhase += 0.032;
      lakeBoat.oarPhase += 0.042;

      if (lakeBoat.targetX !== null) {
        const diff = lakeBoat.targetX - lakeBoat.x;
        if (Math.abs(diff) > 8) {
          lakeBoat.dir = diff > 0 ? 1 : -1;
          lakeBoat.x += lakeBoat.dir * 0.72;
          lakeBoat.oarPhase += 0.035;
        } else {
          lakeBoat.targetX = null;
        }
      } else {
        lakeBoat.x += lakeBoat.dir * 0.22;
        if (lakeBoat.x < W * 0.62) lakeBoat.dir = 1;
        if (lakeBoat.x > W * 0.93) lakeBoat.dir = -1;
      }

      const bx = lakeBoat.x;
      const by = lakeY + 34 + Math.sin(lakeBoat.bobPhase) * 2.2;
      const tilt = Math.cos(lakeBoat.bobPhase) * 0.035;

      // Spawn subtle real lake ripple each time the oar dips into the water!
      if (Math.abs(Math.sin(lakeBoat.oarPhase) - 0.95) < 0.025 && Math.random() < 0.35) {
        lakeRipples.push({ x: bx - lakeBoat.dir * 16, y: by + 5, r: 4, alpha: 0.42 });
      }

      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(tilt);
      ctx.scale(lakeBoat.dir, 1);

      // Soft boat & bow-lantern water reflection
      const lGlow = ctx.createRadialGradient(26, 6, 1, 26, 8, 22);
      lGlow.addColorStop(0, "rgba(250, 192, 96, 0.36)");
      lGlow.addColorStop(1, "rgba(250, 192, 96, 0)");
      ctx.fillStyle = lGlow;
      ctx.beginPath();
      ctx.ellipse(26, 8, 22, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Slender curved wooden skiff hull (扁舟船身)
      ctx.beginPath();
      ctx.moveTo(-30, -5);
      ctx.quadraticCurveTo(-18, 6, 0, 6);
      ctx.quadraticCurveTo(20, 6, 33, -7);
      ctx.quadraticCurveTo(18, 0, 0, 0);
      ctx.quadraticCurveTo(-16, 0, -30, -5);
      ctx.closePath();
      ctx.fillStyle = isLight ? "#221e1a" : "#1b1917";
      ctx.fill();
      ctx.strokeStyle = isLight ? "rgba(70,58,44,0.75)" : "rgba(200,176,138,0.52)";
      ctx.lineWidth = 0.95;
      ctx.stroke();

      // Woven bamboo awning / Wupeng canopy (乌篷) dusted with winter snow
      ctx.beginPath();
      ctx.moveTo(-10, -1);
      ctx.quadraticCurveTo(2, -16, 15, -1);
      ctx.closePath();
      ctx.fillStyle = isLight ? "#362f28" : "#262320";
      ctx.fill();
      ctx.strokeStyle = isLight ? "rgba(255,255,255,0.9)" : "rgba(235,240,246,0.78)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-8, -3);
      ctx.quadraticCurveTo(2, -16, 13, -3);
      ctx.stroke();

      // Solitary Boatman in Conical Bamboo Hat & Straw Cape (蓑笠舟客) at stern
      ctx.fillStyle = isLight ? "#1b1917" : "#ece7dc";
      ctx.beginPath();
      ctx.moveTo(-21, -2);
      ctx.quadraticCurveTo(-18, -13, -14, -2);
      ctx.closePath();
      ctx.fill();
      // Conical bamboo hat (斗笠) with snow rim
      ctx.beginPath();
      ctx.moveTo(-24, -12.5);
      ctx.lineTo(-17.5, -17.5);
      ctx.lineTo(-11, -12.5);
      ctx.closePath();
      ctx.fillStyle = isLight ? "#3a3127" : "#c8b08a";
      ctx.fill();
      ctx.strokeStyle = "rgba(244,247,250,0.85)";
      ctx.lineWidth = 1.0;
      ctx.stroke();

      // Articulated Rowing Oar dipping gently into lake
      const oarSwing = Math.sin(lakeBoat.oarPhase) * 6.5;
      ctx.strokeStyle = isLight ? "rgba(55,44,32,0.85)" : "rgba(200,176,138,0.78)";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-16, -8);
      ctx.lineTo(-18 + oarSwing, 9);
      ctx.stroke();

      // Tiny Warm Glowing Bow Lantern hanging on prow stick (船头暖灯)
      ctx.strokeStyle = "rgba(200,176,138,0.65)";
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(27, -4);
      ctx.lineTo(29, -14);
      ctx.lineTo(25, -14);
      ctx.stroke();
      ctx.fillStyle = "rgba(255, 200, 96, 0.95)";
      ctx.beginPath();
      ctx.arc(25, -11.5, 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    function drawSumiPine(x, baseY, height, sway, alpha, isLight) {
      if (height < 8 || x < -140 || x > W + 140) return;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      const trunkStroke = isLight ? "rgba(44, 36, 26, 0.72)" : "rgba(150, 132, 104, 0.44)";
      const inkDark = isLight ? "rgba(28, 38, 35, 0.78)" : "rgba(18, 24, 29, 0.92)";
      const inkMid = isLight ? "rgba(58, 70, 66, 0.45)" : "rgba(46, 56, 65, 0.55)";
      const snowRim = isLight ? "rgba(255, 254, 250, 0.88)" : "rgba(226, 233, 241, 0.44)";

      const topX = x + sway * height * 0.16;
      const topY = baseY - height;
      ctx.strokeStyle = trunkStroke;
      ctx.lineWidth = Math.max(1.1, height * 0.032);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.bezierCurveTo(x - height * 0.02, baseY - height * 0.35, x + sway * height * 0.08, baseY - height * 0.68, topX, topY + height * 0.08);
      ctx.stroke();

      const tiers = 6;
      for (let i = 0; i < tiers; i++) {
        const f = i / (tiers - 1);
        const asym = Math.sin(i * 2.4 + x * 0.02) * 0.12;
        const ty = baseY - height * (0.18 + f * 0.76);
        const cx = x + sway * height * (0.04 + f * 0.13) + asym * height * 0.08;
        const hwL = height * (0.33 * (1 - f * 0.64)) * (1 - asym);
        const hwR = height * (0.33 * (1 - f * 0.64)) * (1 + asym);
        const th = height * (0.17 * (1 - f * 0.38));

        const bGrad = ctx.createLinearGradient(cx, ty - th, cx, ty + th * 0.45);
        bGrad.addColorStop(0, inkMid);
        bGrad.addColorStop(0.55, inkDark);
        bGrad.addColorStop(1, "rgba(0,0,0,0)");

        ctx.beginPath();
        ctx.moveTo(cx, ty - th * 0.85);
        ctx.bezierCurveTo(cx - hwL * 0.45, ty - th * 0.55, cx - hwL * 0.85, ty - th * 0.1, cx - hwL, ty + th * 0.22);
        ctx.quadraticCurveTo(cx - hwL * 0.45, ty + th * 0.36, cx, ty + th * 0.12);
        ctx.quadraticCurveTo(cx + hwR * 0.45, ty + th * 0.36, cx + hwR, ty + th * 0.22);
        ctx.bezierCurveTo(cx + hwR * 0.85, ty - th * 0.1, cx + hwR * 0.45, ty - th * 0.55, cx, ty - th * 0.85);
        ctx.closePath();
        ctx.fillStyle = bGrad;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(cx - hwL * 0.84, ty + th * 0.08);
        ctx.quadraticCurveTo(cx - hwL * 0.42, ty - th * 0.52, cx, ty - th * 0.82);
        ctx.quadraticCurveTo(cx + hwR * 0.42, ty - th * 0.52, cx + hwR * 0.84, ty + th * 0.08);
        ctx.strokeStyle = snowRim;
        ctx.lineWidth = Math.max(1.1, height * 0.022);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawInkNeedleFan(cx, cy, rad, isLight) {
      const stroke = isLight ? "rgba(28, 38, 34, 0.78)" : "rgba(186, 202, 210, 0.48)";
      ctx.save();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.0;
      for (let side = -1; side <= 1; side += 2) {
        const ox = cx + side * rad * 0.3, oy = cy + 3;
        ctx.beginPath();
        for (let k = 0; k < 9; k++) {
          const a = -Math.PI * 0.92 + (Math.PI * 0.84 * k) / 8;
          ctx.moveTo(ox, oy);
          ctx.lineTo(ox + Math.cos(a) * rad, oy + Math.sin(a) * rad);
        }
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.ellipse(cx, cy - rad * 0.42, rad * 0.82, rad * 0.24, 0, Math.PI, 0);
      ctx.fillStyle = isLight ? "rgba(255,255,255,0.95)" : "rgba(238,242,247,0.86)";
      ctx.fill();
      ctx.restore();
    }

    function drawPineCone(cx, cy, scale, isLight) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.fillStyle = isLight ? "#75572e" : "#be9f6c";
      ctx.strokeStyle = isLight ? "rgba(32,24,14,0.7)" : "rgba(25,20,14,0.8)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.ellipse(0, 5, 4.2, 6.2, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    function drawPolarBear(x, y, scale, dir, walkPhase, headLift, isDigging, isLight) {
      if (x < -120 || x > W + 120) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(dir * scale, scale);
      const bodyFill = isLight ? "#fdfbf6" : "#ece8de";
      const farLegFill = isLight ? "#d6cfc1" : "#a9a397";
      const stroke = isLight ? "rgba(38, 35, 30, 0.68)" : "rgba(200, 176, 138, 0.64)";
      const noseCol = "#181715";

      function leg(hx, hy, pOff, isFront, fill) {
        const s = Math.sin(walkPhase + pOff);
        const lift = Math.max(0, -Math.cos(walkPhase + pOff)) * 3.5;
        const digKick = isDigging && isFront ? Math.sin(time * 18 + pOff) * 3.8 : 0;
        const fx = hx + s * 5.0 + digKick;
        const fy = -lift - (isDigging && isFront ? Math.abs(digKick) * 0.5 : 0);
        const kx = hx + s * 2.1, ky = (hy + fy) * 0.52;
        ctx.beginPath();
        ctx.moveTo(hx - 3.5, hy);
        ctx.quadraticCurveTo(kx - 3.1, ky, fx - 2.9, fy);
        ctx.lineTo(fx + 3.7, fy);
        ctx.quadraticCurveTo(fx + 3.4, fy - 2.3, kx + 2.9, ky);
        ctx.quadraticCurveTo(hx + 3.6, hy + 2, hx + 3.3, hy);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 0.85;
        ctx.stroke();
      }

      leg(-13, -11, Math.PI, false, farLegFill);
      leg(11, -11, Math.PI * 1.5, true, farLegFill);

      const bob = Math.sin(walkPhase * 2) * 0.6;
      ctx.save();
      ctx.translate(0, bob);

      const hAng = isDigging ? 0.36 : -headLift * 0.34;
      const ch = Math.cos(hAng), sh = Math.sin(hAng);
      const rPt = (px, py) => [16.5 + (px - 16.5) * ch - (py + 21.5) * sh, -21.5 + (px - 16.5) * sh + (py + 21.5) * ch];
      const [earX, earY] = rPt(21.5, -28.2);
      const [browX, browY] = rPt(26.5, -27.2);
      const [snoutX, snoutY] = rPt(32.5, -24.0);
      const [jawX, jawY] = rPt(30.2, -20.2);
      const [throatX, throatY] = rPt(21.0, -17.0);
      const [eyeX, eyeY] = rPt(26.2, -25.0);

      ctx.beginPath();
      ctx.moveTo(-21, -15);
      ctx.quadraticCurveTo(-24, -18, -21.5, -22);
      ctx.bezierCurveTo(-15, -28.5, -3, -27.5, 5, -28.8);
      ctx.quadraticCurveTo(11, -29.8, 16.5, -26.5);
      ctx.quadraticCurveTo(19, -28, earX, earY);
      ctx.quadraticCurveTo(browX, browY, snoutX, snoutY);
      ctx.quadraticCurveTo(snoutX + 0.4, jawY, jawX, jawY);
      ctx.quadraticCurveTo(25, throatY, throatX, throatY);
      ctx.quadraticCurveTo(15, -11.5, 8, -11.2);
      ctx.quadraticCurveTo(-3, -10.5, -13, -11.8);
      ctx.quadraticCurveTo(-19, -12.5, -21, -15);
      ctx.closePath();
      ctx.fillStyle = bodyFill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.0;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(earX - 0.6, earY + 0.4, 2.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-21.8, -19.2, 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = noseCol;
      ctx.beginPath();
      ctx.arc(eyeX, eyeY, 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(snoutX - 0.4, snoutY + 0.5, 1.25, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      leg(-13, -11, 0, false, bodyFill);
      leg(11, -11, Math.PI * 0.5, true, bodyFill);
      ctx.restore();
    }

    function drawSquirrel(sx, sy, scale, facing, isLeaping, tailWave, isLight) {
      if (sx < -80 || sx > W + 80) return;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(facing * scale, scale);
      const fur = isLight ? "#7a5833" : "#d4bb91";
      const chest = isLight ? "#e5dccb" : "#f2ede2";
      const stroke = isLight ? "rgba(34, 25, 15, 0.76)" : "rgba(255, 248, 236, 0.56)";

      const tw = Math.sin(tailWave) * 3.6;
      ctx.beginPath();
      ctx.moveTo(-6, -2);
      ctx.bezierCurveTo(-22, -4 + tw, -26, -24 + tw, -11, -30 + tw * 0.7);
      ctx.bezierCurveTo(-3, -33 + tw * 0.5, 1, -25, -4, -18);
      ctx.bezierCurveTo(-9, -12, -8, -5, -4, -2);
      ctx.closePath();
      ctx.fillStyle = fur;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 0.9;
      ctx.stroke();

      ctx.save();
      if (isLeaping) ctx.rotate(-0.22);
      ctx.beginPath();
      ctx.ellipse(-1, -7.5, 8.0, 6.0, isLeaping ? -0.15 : 0.35, 0, Math.PI * 2);
      ctx.fillStyle = fur;
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(3.5, -6.5, 3.1, 4.3, 0.2, -0.7, 0.9);
      ctx.fillStyle = chest;
      ctx.fill();

      const nib = isLeaping ? 0 : Math.sin(time * 15) * 0.45;
      ctx.beginPath();
      ctx.ellipse(7.2, -13.2 + nib * 0.4, 4.7, 3.9, -0.12, 0, Math.PI * 2);
      ctx.fillStyle = fur;
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(4.2, -16.2);
      ctx.lineTo(3.4, -21.6);
      ctx.lineTo(6.4, -16.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#141311";
      ctx.beginPath();
      ctx.arc(8.5, -13.8 + nib * 0.4, 1.1, 0, Math.PI * 2);
      ctx.fill();

      if (!isLeaping) {
        ctx.fillStyle = isLight ? "#694c24" : "#c6a168";
        ctx.beginPath();
        ctx.ellipse(10.8, -9.8 + nib, 2.1, 2.6, 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.restore();
    }

    function drawViewportMarginFlora(effCam, isLight) {
      canopyState.leftVel = (canopyState.leftVel - 0.14 * canopyState.leftBounce) * 0.88;
      canopyState.leftBounce += canopyState.leftVel;
      canopyState.rightVel = (canopyState.rightVel - 0.14 * canopyState.rightBounce) * 0.88;
      canopyState.rightBounce += canopyState.rightVel;

      const barkFill = isLight ? "#2a241d" : "#1a1917";
      const barkEdge = isLight ? "rgba(85, 65, 38, 0.72)" : "rgba(200, 176, 138, 0.48)";

      // Left Margin Ancient Ink Pine + Leaping Canopy Squirrel
      const lScale = effCam.leftPine;
      if (lScale > 0.2) {
        ctx.save();
        const lY = 175 - effCam.pitch * 180 + (lScale - 1) * 24;
        const sway = canopyState.leftBounce + Math.sin(time * 1.05) * 1.8;
        ctx.translate(0, lY);
        ctx.scale(lScale, lScale);

        ctx.beginPath();
        ctx.moveTo(-8, -14);
        ctx.bezierCurveTo(68, -18 + sway * 0.4, 148, 12 + sway * 0.8, 232, -4 + sway * 1.2);
        ctx.lineTo(232, 2 + sway * 1.2);
        ctx.bezierCurveTo(148, 20 + sway * 0.8, 68, -7 + sway * 0.4, -8, 4);
        ctx.closePath();
        ctx.fillStyle = barkFill;
        ctx.fill();
        ctx.strokeStyle = barkEdge;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.bezierCurveTo(68, -21 + sway * 0.4, 148, 8 + sway * 0.8, 226, -6 + sway * 1.2);
        ctx.bezierCurveTo(148, 13 + sway * 0.8, 68, -14 + sway * 0.4, 0, -9);
        ctx.closePath();
        ctx.fillStyle = isLight ? "rgba(255,255,255,0.95)" : "rgba(238,242,247,0.86)";
        ctx.fill();

        drawInkNeedleFan(58, -12 + sway * 0.35, 22, isLight);
        drawInkNeedleFan(142, 10 + sway * 0.78, 24, isLight);
        drawInkNeedleFan(224, -4 + sway * 1.18, 25, isLight);
        drawPineCone(74, -5 + sway * 0.4, 0.95, isLight);

        let sx, sy, leaping = false;
        if (canopyState.leapT < 1) {
          leaping = true;
          canopyState.leapT = Math.min(1, canopyState.leapT + 0.034);
          const u = canopyState.leapT;
          const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
          sx = canopyState.fromX + (canopyState.toX - canopyState.fromX) * ease;
          sy = (canopyState.fromY - 175) + (canopyState.toY - canopyState.fromY) * ease - Math.sin(u * Math.PI) * 26 + sway * 0.8;
        } else {
          sx = canopyState.squirrelPerch === 0 ? 102 : 186;
          sy = (canopyState.squirrelPerch === 0 ? 2 : -3) + sway * 0.85;
        }
        drawSquirrel(sx, sy, 0.92, canopyState.facing, leaping, time * 3.1, isLight);
        ctx.restore();
      }

      // Right Margin Overhanging Blossoming Sakura-Ink Branch (水墨樱枝)
      const rScale = effCam.rightSakura;
      if (rScale > 0.2 && W > 760) {
        ctx.save();
        const rY = 142 + effCam.pitch * 150;
        const rSway = canopyState.rightBounce + Math.cos(time * 0.95) * 1.8;
        ctx.translate(W, rY);
        ctx.scale(-rScale, rScale);

        ctx.beginPath();
        ctx.moveTo(-8, -10);
        ctx.bezierCurveTo(75, -16 + rSway * 0.4, 165, 16 + rSway * 0.8, 258, -4 + rSway * 1.2);
        ctx.lineTo(258, 1 + rSway * 1.2);
        ctx.bezierCurveTo(165, 22 + rSway * 0.8, 75, -6 + rSway * 0.4, -8, 4);
        ctx.closePath();
        ctx.fillStyle = barkFill;
        ctx.fill();
        ctx.strokeStyle = barkEdge;
        ctx.lineWidth = 1;
        ctx.stroke();

        // Blossom clusters along the right overarching branch
        drawSakuraFlowerCluster(62, -12 + rSway * 0.35, 1.05, isLight);
        drawSakuraFlowerCluster(134, 6 + rSway * 0.72, 1.15, isLight);
        drawSakuraFlowerCluster(198, 11 + rSway * 0.95, 1.0, isLight);
        drawSakuraFlowerCluster(248, -4 + rSway * 1.18, 1.12, isLight);
        ctx.restore();
      }
    }

    function computeTargetCamera() {
      const sections = Array.from(document.querySelectorAll("[data-cam-idx]"));
      if (!sections.length) return CAMERA_SHOTS[0];
      const viewMid = window.scrollY + H * 0.42;
      let i0 = 0;
      for (let i = 0; i < sections.length; i++) {
        if (viewMid >= sections[i].offsetTop) i0 = i;
      }
      const i1 = Math.min(sections.length - 1, i0 + 1);
      if (activeShotIdx !== i0) {
        activeShotIdx = i0;
        updateCameraHudActive(i0);
      }
      if (i0 === i1) return CAMERA_SHOTS[i0];
      const top0 = sections[i0].offsetTop + sections[i0].offsetHeight * 0.25;
      const top1 = sections[i1].offsetTop + sections[i1].offsetHeight * 0.15;
      const t = Math.max(0, Math.min(1, (viewMid - top0) / Math.max(1, top1 - top0)));
      const s = t * t * (3 - 2 * t);
      const A = CAMERA_SHOTS[i0], B = CAMERA_SHOTS[i1];
      return {
        x: A.x + (B.x - A.x) * s, y: A.y + (B.y - A.y) * s, z: A.z + (B.z - A.z) * s,
        yaw: A.yaw + (B.yaw - A.yaw) * s, pitch: A.pitch + (B.pitch - A.pitch) * s, zoom: A.zoom + (B.zoom - A.zoom) * s,
        leftPine: A.leftPine + (B.leftPine - A.leftPine) * s, rightSakura: A.rightSakura + (B.rightSakura - A.rightSakura) * s
      };
    }

    let globalWind = 0.2;

    function renderWorld() {
      ctx = bgCtx;
      bgCtx.clearRect(0, 0, W, H);
      if (fgCtx !== bgCtx) fgCtx.clearRect(0, 0, W, H);
      time += 0.016;
      const isLight = currentTheme === "light";

      const targetCam = computeTargetCamera();
      const lerp = 0.055;
      ["x", "y", "z", "yaw", "pitch", "zoom", "leftPine", "rightSakura"].forEach((k) => {
        cam[k] += (targetCam[k] - cam[k]) * lerp;
      });

      const effCam = {
        x: cam.x + pointer.nx * 36, y: cam.y + pointer.ny * 22, z: cam.z,
        yaw: cam.yaw + pointer.nx * 0.035, pitch: cam.pitch - pointer.ny * 0.025, zoom: cam.zoom,
        leftPine: cam.leftPine, rightSakura: cam.rightSakura
      };

      // 1. Subtle Museum Masterpiece Silk-Scroll Wash
      drawMuseumWashBackdrop(effCam, isLight);

      // 2. Winter Moon / Cinnabar Sun
      const moonX = W * 0.72 - effCam.yaw * 460;
      const moonY = H * 0.19 + effCam.pitch * 360;
      const moonGlow = ctx.createRadialGradient(moonX, moonY, 6, moonX, moonY, 82);
      moonGlow.addColorStop(0, isLight ? "rgba(184, 59, 45, 0.16)" : "rgba(238, 233, 222, 0.16)");
      moonGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = moonGlow;
      ctx.beginPath();
      ctx.arc(moonX, moonY, 82, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(moonX, moonY, 23 * effCam.zoom, 0, Math.PI * 2);
      ctx.strokeStyle = isLight ? "rgba(169, 50, 38, 0.42)" : "rgba(200, 176, 138, 0.42)";
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // 3. Flocking Sumi-Ink Cranes (水墨飞鹤)
      birds.forEach((b) => {
        b.excited *= 0.96;
        b.wingPhase += b.wingSpeed * (1 + b.excited * 1.4);
        b.x += b.vx * (1 + b.excited * 0.9);
        b.y += b.vy + Math.sin(time * 1.3 + b.wingPhase * 0.2) * 0.16;
        b.vy *= 0.985;
        if (b.x < -60) {
          b.x = W + 50;
          b.y = H * (0.14 + Math.random() * 0.22);
        }
        if (b.y < 60) b.vy += 0.05;
        if (b.y > H * 0.45) b.vy -= 0.05;
        drawInkCrane(b, isLight);
      });

      // 4. Layered Sumi-Ink Mountains, Cascading Waterfall & Reflective Mirror Lake
      drawSumiMountainLayer(0, 2600, effCam, isLight);
      drawSumiMountainLayer(1, 1950, effCam, isLight);
      drawSumiMountainLayer(2, 1420, effCam, isLight);

      const lakeY = H * 0.71 + effCam.pitch * 120;
      drawInkWaterfall(effCam, lakeY, isLight);
      drawMirrorLake(lakeY, moonX, effCam, isLight);
      drawLakePavilion(effCam, lakeY, isLight);
      drawLakeBoat(lakeY, isLight);
      drawSumiMountainLayer(3, 980, effCam, isLight);

      // 5. 3D Valley Wood-Pines & Mid-Ground Polar Bear Mother & Cub
      const windSway = Math.sin(time * 0.85) * (weatherMode === "gale" ? 0.28 : 0.1) + (weatherMode === "gale" ? 0.22 : 0.04);
      worldPines
        .map((pn) => ({ pn, ...project3D(pn.worldX, 175, pn.worldZ, effCam) }))
        .sort((a, b) => b.depth - a.depth)
        .forEach((item) => {
          if (item.depth < 140 || item.depth > 2850) return;
          const fogAlpha = Math.min(0.86, Math.max(0.12, 1 - item.depth / 2850));
          drawSumiPine(item.sx, item.sy, item.pn.treeH * item.scale * 1.32, windSway + Math.sin(time + item.pn.seed) * 0.04, fogAlpha, isLight);
        });

      ridgeMama.worldX += ridgeMama.dir * 0.28;
      ridgeMama.phase += 0.045;
      if (ridgeMama.worldX < -420) ridgeMama.dir = 1;
      if (ridgeMama.worldX > 480) ridgeMama.dir = -1;
      ridgeCub.worldX += (ridgeMama.worldX - ridgeMama.dir * 75 - ridgeCub.worldX) * 0.04;
      ridgeCub.dir = ridgeMama.dir;
      ridgeCub.phase += 0.062;

      const pCub = project3D(ridgeCub.worldX, 172, ridgeCub.worldZ, effCam);
      const pMama = project3D(ridgeMama.worldX, 172, ridgeMama.worldZ, effCam);
      if (pCub.depth > 220 && pCub.depth < 2400) drawPolarBear(pCub.sx, pCub.sy, pCub.scale * 0.95, ridgeCub.dir, ridgeCub.phase, 0, false, isLight);
      if (pMama.depth > 220 && pMama.depth < 2400) drawPolarBear(pMama.sx, pMama.sy, pMama.scale * 1.48, ridgeMama.dir, ridgeMama.phase, 0, false, isLight);

      // 6. Margin Overhanging Ancient Pine (Left) & Blossoming Sakura Branch (Right)
      drawViewportMarginFlora(effCam, isLight);

      // 7. Wet Sumi-Ink Click Blooms
      for (let b = inkBlooms.length - 1; b >= 0; b--) {
        const bl = inkBlooms[b];
        bl.r += 1.35;
        bl.alpha *= 0.965;
        if (bl.alpha < 0.01) {
          inkBlooms.splice(b, 1);
          continue;
        }
        ctx.strokeStyle = isLight ? `rgba(35,33,30,${bl.alpha})` : `rgba(200,176,138,${bl.alpha})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(bl.x, bl.y, bl.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 8. Snowflakes & Tumbling Sakura Petals
      const galeMul = weatherMode === "gale" ? 1.85 : 1.0;
      const targetWind = (weatherMode === "gale" ? 0.95 : 0.22) + Math.sin(time * 0.3) * 0.25 + pointer.vx * 0.025;
      globalWind += (targetWind - globalWind) * 0.03;
      pointer.vx *= 0.92;
      pointer.vy *= 0.92;

      const snowRgb = isLight ? "105, 118, 132" : "240, 244, 249";
      const snowAlphaScale = weatherMode === "sakura" ? 0.32 : 1.0;
      const activePetalCount = weatherMode === "sakura" ? sakuraPetals.length : weatherMode === "gale" ? 12 : 24;

      if (Math.random() < 0.08) {
        cardSnowLevels.forEach((val, card) => {
          const next = Math.min(9.5, val + (weatherMode === "gale" ? 0.14 : 0.05));
          cardSnowLevels.set(card, next);
          card.style.setProperty("--ledge-snow", `${next.toFixed(1)}px`);
        });
      }

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        if (!prefersReduced) {
          const dx = f.x - pointer.x, dy = f.y - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 16900 && d2 > 1) {
            const d = Math.sqrt(d2), force = (1 - d / 130) * 0.58;
            f.pushX += (dx / d) * force + pointer.vx * 0.03;
            f.pushY += (dy / d) * force * 0.55;
          }
          f.pushX *= 0.94;
          f.pushY *= 0.94;
          const sway = Math.sin(time * f.swayFreq + f.phase) * f.swayAmp;
          f.x += (f.vx + sway * 0.45 + globalWind * (0.42 + f.layer * 0.35)) * galeMul + f.pushX;
          f.y += f.vy * galeMul + f.pushY;
          f.rot += f.vRot * galeMul;
          if (f.x > W + 20) f.x = -18;
          if (f.x < -20) f.x = W + 18;
          if (f.y >= H - getSnowHeightAtX(f.x)) {
            if (weatherMode !== "sakura") addSnowAtX(f.x, f.layer === 1 ? 0.2 : 0.1, 3);
            f.y = -14 - Math.random() * 24;
            f.x = Math.random() * W;
          }
        }
        const a = f.alpha * snowAlphaScale;
        if (f.dendritic) drawDendriticCrystal(f.x, f.y, f.r, f.rot, `rgba(${snowRgb}, ${a})`);
        else {
          ctx.fillStyle = `rgba(${snowRgb}, ${a})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Render tumbling Sakura Petals
      for (let i = 0; i < activePetalCount; i++) {
        const p = sakuraPetals[i];
        if (!prefersReduced) {
          const dx = p.x - pointer.x, dy = p.y - pointer.y;
          if (dx * dx + dy * dy < 14400) {
            p.x += (dx / Math.max(10, Math.hypot(dx, dy))) * 1.4;
          }
          p.x += p.vx + Math.sin(time * 1.2 + i) * 0.4 + globalWind * 0.45;
          p.y += p.vy;
          p.rot += p.vRot;
          p.flip += p.vFlip;
          if (p.y > H + 12 || p.x < -20) {
            p.y = -14 - Math.random() * 40;
            p.x = W * 0.25 + Math.random() * W * 0.85;
          }
        }
        drawSakuraPetal(p.x, p.y, p.size, p.rot, p.flip, p.alpha, isLight);
      }

      // 9. True Foreground Canvas (#fg-snow-canvas): Physical Snowbank, Lanterns, Polar Bears, Squirrel & Spray!
      ctx = fgCtx;
      for (let i = 1; i < SNOW_COLS - 1; i++) {
        snowBank[i] += ((snowBank[i - 1] + snowBank[i + 1]) * 0.5 - snowBank[i]) * 0.045;
      }

      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let i = 0; i < SNOW_COLS; i++) {
        ctx.lineTo((i / (SNOW_COLS - 1)) * W, H - snowBank[i] * 1.14 - Math.sin(i * 0.15) * 3);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fillStyle = isLight ? "rgba(216, 210, 198, 0.7)" : "rgba(28, 33, 40, 0.72)";
      ctx.fill();

      // Update Foreground Polar Bear & Cub
      if (fgBear.targetX !== null) {
        const diff = fgBear.targetX - fgBear.x;
        if (Math.abs(diff) > 6) {
          fgBear.dir = diff > 0 ? 1 : -1;
          fgBear.x += fgBear.dir * 1.45;
          fgBear.phase += 0.11;
          fgBear.headLift += (0.2 - fgBear.headLift) * 0.1;
        } else {
          fgBear.targetX = null;
          fgBear.digTimer = 75;
          fgBear.pauseTimer = 140;
        }
      } else if (fgBear.pauseTimer > 0) {
        fgBear.pauseTimer--;
        if (fgBear.digTimer > 0) {
          fgBear.digTimer--;
          if (fgBear.digTimer % 7 === 0) {
            const snoutX = fgBear.x + fgBear.dir * 26;
            addSnowAtX(snoutX, -0.5, 2);
            snowSpray.push({
              x: snoutX, y: H - getSnowHeightAtX(snoutX),
              vx: -fgBear.dir * (0.8 + Math.random() * 1.4), vy: -1.5 - Math.random() * 1.8,
              r: 1.4, alpha: 0.88, deposits: true
            });
          }
        } else {
          fgBear.headLift += (0.95 - fgBear.headLift) * 0.07;
          if (fgBear.pauseTimer % 42 === 30) {
            fgBear.breaths.push({ x: fgBear.x + fgBear.dir * 28, y: H - getSnowHeightAtX(fgBear.x) - 24, vx: fgBear.dir * 0.35, vy: -0.4, r: 1.8, alpha: 0.58 });
          }
        }
      } else {
        fgBear.headLift += (0 - fgBear.headLift) * 0.08;
        fgBear.x += fgBear.dir * 0.38;
        fgBear.phase += 0.052;
        if (fgBear.x < 110) fgBear.dir = 1;
        if (fgBear.x > W - 110) fgBear.dir = -1;
        if (Math.floor(fgBear.phase * 10) % 31 === 0) addSnowAtX(fgBear.x, -0.25, 1);
      }

      const desiredCubX = fgBear.x - fgBear.dir * 64;
      fgCub.x += (desiredCubX - fgCub.x) * 0.04;
      fgCub.dir = fgBear.dir;
      if (Math.abs(desiredCubX - fgCub.x) > 4) fgCub.phase += 0.075;

      drawPolarBear(fgCub.x, H - getSnowHeightAtX(fgCub.x) + 4, 0.58, fgCub.dir, fgCub.phase, fgBear.headLift * 0.7, false, isLight);
      drawPolarBear(fgBear.x, H - getSnowHeightAtX(fgBear.x) + 5, 0.94, fgBear.dir, fgBear.phase, fgBear.headLift, fgBear.digTimer > 0, isLight);

      for (let b = fgBear.breaths.length - 1; b >= 0; b--) {
        const br = fgBear.breaths[b];
        br.x += br.vx + globalWind * 0.4;
        br.y += br.vy;
        br.r += 0.07;
        br.alpha -= 0.01;
        if (br.alpha <= 0) { fgBear.breaths.splice(b, 1); continue; }
        ctx.fillStyle = isLight ? `rgba(125,98,55,${br.alpha * 0.55})` : `rgba(242,246,250,${br.alpha})`;
        ctx.beginPath();
        ctx.arc(br.x, br.y, br.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Foreground Squirrel
      fgSquirrel.tailExcited *= 0.95;
      let sqHopLift = 0, sqLeaping = false;
      if (fgSquirrel.targetX !== null) {
        const dSq = fgSquirrel.targetX - fgSquirrel.x;
        if (Math.abs(dSq) > 5) {
          sqLeaping = true;
          fgSquirrel.dir = dSq > 0 ? 1 : -1;
          fgSquirrel.x += fgSquirrel.dir * 2.1;
          fgSquirrel.hopPhase += 0.22;
          sqHopLift = Math.abs(Math.sin(fgSquirrel.hopPhase)) * 12;
        } else {
          fgSquirrel.targetX = null;
          fgSquirrel.nibbleTimer = 140;
        }
      } else if (fgSquirrel.nibbleTimer > 0) fgSquirrel.nibbleTimer--;
      else fgSquirrel.targetX = Math.max(55, Math.min(W * 0.48, fgSquirrel.x + (Math.random() - 0.48) * 140));

      drawSquirrel(fgSquirrel.x, H - getSnowHeightAtX(fgSquirrel.x) - sqHopLift + 3, 0.78, fgSquirrel.dir, sqLeaping, time * (3 + fgSquirrel.tailExcited * 8), isLight);

      // Glowing Snow-Lanterns
      snowLanterns.forEach((lt) => {
        const ly = H - getSnowHeightAtX(lt.x) + 2;
        const fl = 0.82 + 0.18 * Math.sin(time * 7 + lt.born * 5);
        const glow = ctx.createRadialGradient(lt.x, ly - 7, 1, lt.x, ly - 7, 26);
        glow.addColorStop(0, `rgba(245, 188, 96, ${0.46 * fl})`);
        glow.addColorStop(1, "rgba(245, 188, 96, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(lt.x, ly - 7, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(lt.x, ly - 4, 8.5, Math.PI, 0);
        ctx.closePath();
        ctx.fillStyle = isLight ? "#ffffff" : "rgba(242,245,250,0.92)";
        ctx.fill();
        ctx.fillStyle = `rgba(252,196,92,${0.92 * fl})`;
        ctx.beginPath();
        ctx.arc(lt.x, ly - 5.5, 2.5, 0, Math.PI * 2);
        ctx.fill();
        if (lt.hasCone) drawPineCone(lt.x + 13, ly - 7, 0.72, isLight);
      });

      // Foreground Snowbank Surface
      const bankGrad = ctx.createLinearGradient(0, H - 95, 0, H);
      if (isLight) {
        bankGrad.addColorStop(0, "rgba(255, 255, 253, 0.96)");
        bankGrad.addColorStop(1, "rgba(232, 227, 216, 0.98)");
      } else {
        bankGrad.addColorStop(0, "rgba(232, 237, 244, 0.88)");
        bankGrad.addColorStop(0.35, "rgba(184, 195, 208, 0.85)");
        bankGrad.addColorStop(1, "rgba(22, 27, 34, 0.96)");
      }
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let i = 0; i < SNOW_COLS; i++) ctx.lineTo((i / (SNOW_COLS - 1)) * W, H - snowBank[i]);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fillStyle = bankGrad;
      ctx.fill();

      ctx.beginPath();
      for (let i = 0; i < SNOW_COLS; i++) {
        const sx = (i / (SNOW_COLS - 1)) * W, sy = H - snowBank[i];
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.strokeStyle = isLight ? "rgba(125,98,55,0.35)" : "rgba(255,255,255,0.75)";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Spray Particles (Snow + Shaken Sakura Petals)
      for (let s = snowSpray.length - 1; s >= 0; s--) {
        const sp = snowSpray[s];
        sp.x += sp.vx + globalWind * 0.25;
        sp.y += sp.vy;
        sp.vy += sp.isPetal ? 0.025 : 0.085;
        sp.vx *= 0.985;
        sp.alpha -= 0.011;
        if (sp.deposits && sp.vy > 0 && sp.y >= H - getSnowHeightAtX(sp.x)) {
          addSnowAtX(sp.x, 0.18, 2);
          snowSpray.splice(s, 1);
          continue;
        }
        if (sp.alpha <= 0 || sp.y > H + 10) {
          snowSpray.splice(s, 1);
          continue;
        }
        if (sp.isPetal) drawSakuraPetal(sp.x, sp.y, sp.r, (sp.rot || 0) + time * 2, time * 3, sp.alpha, isLight);
        else if (sp.dendritic) drawDendriticCrystal(sp.x, sp.y, sp.r, sp.rot || 0, `rgba(${snowRgb}, ${sp.alpha})`);
        else {
          ctx.fillStyle = isLight ? `rgba(110,122,136,${sp.alpha})` : `rgba(248,250,253,${sp.alpha})`;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (!prefersReduced) requestAnimationFrame(renderWorld);
    }
    renderWorld();
  }

  /* =========================================================================
     2. INTERACTIVE MAJOR VISUALIZATION LABORATORY (#major-lab-canvas)
        4 Live Interactive Simulations Matching Hengyan's Core Disciplines
     ========================================================================= */
  function initMajorLab() {
    const canvas = document.getElementById("major-lab-canvas");
    const slider = document.getElementById("lab-slider");
    if (!canvas || !slider) return;
    const ctx = canvas.getContext("2d");
    let lt = 0;

    function resizeLab() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(300, rect.width) * dpr;
      canvas.height = 230 * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    window.addEventListener("resize", resizeLab);
    setTimeout(resizeLab, 80);

    function drawLabFrame() {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(300, rect.width);
      const h = 230;
      ctx.clearRect(0, 0, w, h);
      lt += 0.03;

      const isLight = currentTheme === "light";
      const ink = isLight ? "#1a1917" : "#eee9de";
      const muted = isLight ? "rgba(26,25,23,0.45)" : "rgba(238,233,222,0.45)";
      const bronze = isLight ? "#8a6b3d" : "#c8b08a";
      const red = "#b83b2d";
      const frost = isLight ? "#49606e" : "#93b3c4";

      const v = Number(slider.value);
      const metricPill = document.getElementById("lab-metric-pill");

      if (activeLabIdx === 0) {
        // LAB 1: Generative RecSys OneRec Session Attention & Recall@20 Lift
        const align = v / 100;
        const seqNodes = ["Item t-3", "Item t-2", "Item t-1", "Session", "OneRec"];
        const startX = 46, gap = (w - 92) / (seqNodes.length - 1);
        const midY = 74;

        // Draw curved attention arcs from history -> OneRec token
        for (let i = 0; i < 3; i++) {
          const x0 = startX + i * gap;
          const x1 = startX + 4 * gap;
          const attn = 0.22 + (i === 2 ? 0.55 : i === 1 ? 0.25 : 0.12) * align;
          ctx.beginPath();
          ctx.moveTo(x0, midY - 12);
          ctx.quadraticCurveTo((x0 + x1) * 0.5, 16 - i * 4, x1, midY - 12);
          ctx.strokeStyle = i === 2 ? red : bronze;
          ctx.globalAlpha = 0.25 + attn * 0.7;
          ctx.lineWidth = 1 + attn * 2.8;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        seqNodes.forEach((lbl, i) => {
          const x = startX + i * gap;
          ctx.beginPath();
          ctx.arc(x, midY, i === 4 ? 13 : 9, 0, Math.PI * 2);
          ctx.fillStyle = i === 4 ? red : i === 3 ? bronze : "transparent";
          ctx.fill();
          ctx.strokeStyle = i >= 3 ? ink : bronze;
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.fillStyle = muted;
          ctx.font = "10px monospace";
          ctx.textAlign = "center";
          ctx.fillText(lbl, x, midY + 26);
        });

        // Bottom live Recall@20 bar comparison (Cascaded vs. OneRec)
        const baseRecall = 0.412;
        const liftPct = (3.5 + align * 10.9).toFixed(1);
        const onerecRecall = baseRecall * (1 + Number(liftPct) / 100);
        const barY = 148, barMaxW = w - 150;

        ctx.textAlign = "left";
        ctx.fillStyle = muted;
        ctx.fillText("Cascaded Baseline", 24, barY - 6);
        ctx.fillStyle = frost;
        ctx.fillRect(24, barY, barMaxW * 0.68, 12);

        ctx.fillStyle = ink;
        ctx.fillText(`OneRec Generative (+${liftPct}% Recall@20)`, 24, barY + 34);
        ctx.fillStyle = red;
        ctx.fillRect(24, barY + 40, barMaxW * Math.min(0.98, 0.68 * (1 + Number(liftPct) / 100)), 14);

        if (metricPill) {
          metricPill.textContent = `Recall@20: ${baseRecall.toFixed(3)} → ${onerecRecall.toFixed(3)} (+${liftPct}% | Shopee Bench: +12.0%)`;
        }
      } else if (activeLabIdx === 1) {
        // LAB 2: Causal Symlet-4 Wavelet Decomposition (D1, D2, D3) & Tail Warning
        const stress = v / 100;
        const bands = [
          { name: "D1 High-Freq", y: 52, freq: 0.14, amp: 14 * (0.4 + stress * 0.7), col: frost },
          { name: "D2 Mid Spillover", y: 116, freq: 0.055, amp: 18 * (0.3 + stress * 0.9), col: bronze },
          { name: "D3 Tail Risk", y: 180, freq: 0.022, amp: 20 * stress, col: red }
        ];
        // Draw strict causal boundary vertical line (zero look-ahead)
        const cutX = w * 0.78;
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = red;
        ctx.beginPath();
        ctx.moveTo(cutX, 16);
        ctx.lineTo(cutX, h - 16);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = red;
        ctx.font = "10px monospace";
        ctx.fillText("t (Causal Lock)", cutX - 88, 22);

        bands.forEach((b, idx) => {
          ctx.fillStyle = muted;
          ctx.fillText(b.name, 14, b.y - 16);
          ctx.beginPath();
          for (let x = 14; x <= cutX; x += 3) {
            const shockEnv = Math.exp(-Math.pow((x - cutX * 0.76) / 68, 2)) * stress;
            const y = b.y + Math.sin(x * b.freq + lt * (1.2 - idx * 0.3)) * b.amp * (0.45 + shockEnv * 1.15);
            if (x === 14) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = b.col;
          ctx.lineWidth = idx === 2 ? 1.8 : 1.25;
          ctx.stroke();
        });

        const prAuc = (0.478 + stress * 0.115).toFixed(3);
        const alertOn = stress > 0.58;
        if (metricPill) {
          metricPill.textContent = `PR-AUC: ${prAuc} | CW=4.83 (p<0.001) | ${alertOn ? "TAIL WARNING TRIGGERED" : "Normal Volatility Regime"}`;
        }
      } else if (activeLabIdx === 2) {
        // LAB 3: Earth-Moon Hybrid MILP Pareto Frontier (α)
        const alpha = v / 100;
        const padL = 48, padB = 34, padT = 26, padR = 26;
        const pw = w - padL - padR, ph = h - padT - padB;

        ctx.strokeStyle = muted;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padL, padT);
        ctx.lineTo(padL, h - padB);
        ctx.lineTo(w - padR, h - padB);
        ctx.stroke();

        ctx.fillStyle = muted;
        ctx.font = "10px monospace";
        ctx.fillText("Cost ($T)", 6, padT + 8);
        ctx.fillText("Completion Horizon (Years)", w * 0.45, h - 8);

        // Plot Pareto frontier curve
        ctx.beginPath();
        for (let k = 0; k <= 50; k++) {
          const a = k / 50;
          const yrs = 138 + a * 82;
          const cost = 21 + Math.pow(1 - a, 1.8) * 18;
          const px = padL + ((yrs - 130) / 100) * pw;
          const py = h - padB - ((cost - 18) / 24) * ph;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = bronze;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Highlight optimal α* = 0.92 & current slider α
        const curYrs = 138 + alpha * 82;
        const curCost = 21 + Math.pow(1 - alpha, 1.8) * 18;
        const cx = padL + ((curYrs - 130) / 100) * pw;
        const cy = h - padB - ((curCost - 18) / 24) * ph;
        ctx.fillStyle = red;
        ctx.beginPath();
        ctx.arc(cx, cy, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = ink;
        ctx.fillText(`α=${alpha.toFixed(2)}`, Math.min(w - 65, cx + 8), cy - 6);

        if (metricPill) {
          metricPill.textContent = `α = ${alpha.toFixed(2)} · Est. Cost: $${curCost.toFixed(1)}T · Horizon: ${Math.round(curYrs)} yrs (MCM Optimal α* = 0.92)`;
        }
      } else {
        // LAB 4: MATLAB Butterworth Bilinear IIR Low-Pass Filter & Voice Spectrum
        const fp = v; // 600..3200 Hz
        const padL = 42, padB = 28, padT = 22, padR = 20;
        const pw = w - padL - padR, ph = h - padT - padB;

        ctx.strokeStyle = muted;
        ctx.beginPath();
        ctx.moveTo(padL, padT);
        ctx.lineTo(padL, h - padB);
        ctx.lineTo(w - padR, h - padB);
        ctx.stroke();

        // Draw simulated original vs. filtered voice FFT spectrum bars
        const numBins = 44;
        for (let i = 0; i < numBins; i++) {
          const freq = (i / numBins) * 4000;
          const rawMag = Math.exp(-Math.pow((freq - 420) / 600, 2)) * 0.72 + Math.exp(-Math.pow((freq - 1750) / 520, 2)) * 0.45 + 0.08 * Math.abs(Math.sin(i * 1.9 + lt));
          const butterH = 1 / Math.sqrt(1 + Math.pow(freq / Math.max(200, fp), 10));
          const bx = padL + (i / numBins) * pw;
          const bw = pw / numBins - 2;

          ctx.fillStyle = isLight ? "rgba(73,96,110,0.22)" : "rgba(147,179,196,0.22)";
          ctx.fillRect(bx, h - padB - rawMag * ph, bw, rawMag * ph);

          ctx.fillStyle = bronze;
          ctx.fillRect(bx, h - padB - rawMag * butterH * ph, bw, rawMag * butterH * ph);
        }

        // Overlay Butterworth |H(e^jω)| magnitude curve
        ctx.beginPath();
        for (let k = 0; k <= 80; k++) {
          const freq = (k / 80) * 4000;
          const mag = 1 / Math.sqrt(1 + Math.pow(freq / Math.max(200, fp), 10));
          const px = padL + (k / 80) * pw;
          const py = h - padB - mag * ph * 0.92;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = red;
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = muted;
        ctx.font = "10px monospace";
        ctx.fillText("0 Hz", padL, h - 8);
        ctx.fillText(`Fp=${fp}Hz`, padL + (fp / 4000) * pw - 20, padT + 10);
        ctx.fillText("4000 Hz (Nyquist)", w - 118, h - 8);

        if (metricPill) {
          metricPill.textContent = `Butterworth IIR (S→Z Bilinear) · Fp = ${fp} Hz · Stopband Rs = 60 dB · fs = 8000 Hz`;
        }
      }

      requestAnimationFrame(drawLabFrame);
    }

    slider.addEventListener("input", () => {
      labSliderValue = Number(slider.value);
      const d = DATA[currentLang];
      const spec = d.about.labs[activeLabIdx];
      document.getElementById("lab-slider-val").textContent = `${labSliderValue}${spec.unit}`;
    });

    requestAnimationFrame(drawLabFrame);
  }

  function renderMajorLabUI(d) {
    const labs = d.about.labs;
    if (!labs) return;
    document.getElementById("lab-heading").textContent = d.about.labHeading;
    const tabsEl = document.getElementById("lab-tabs");
    tabsEl.innerHTML = labs
      .map((l, idx) => `<button class="lab-tab-btn ${idx === activeLabIdx ? "active" : ""}" data-lab-idx="${idx}">${l.tab}</button>`)
      .join("");

    tabsEl.querySelectorAll(".lab-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => selectMajorLab(Number(btn.getAttribute("data-lab-idx"))));
    });

    const spec = labs[activeLabIdx];
    document.getElementById("lab-title").textContent = spec.title;
    document.getElementById("lab-caption").textContent = spec.caption;
    document.getElementById("lab-slider-name").textContent = spec.sliderLabel;
    const slider = document.getElementById("lab-slider");
    slider.min = spec.min;
    slider.max = spec.max;
    slider.value = spec.val;
    labSliderValue = spec.val;
    document.getElementById("lab-slider-val").textContent = `${spec.val}${spec.unit}`;

    document.querySelectorAll(".coord-row").forEach((row, idx) => {
      row.classList.toggle("active", idx === activeLabIdx);
    });
  }

  function selectMajorLab(idx) {
    activeLabIdx = idx;
    renderMajorLabUI(DATA[currentLang]);
  }

  /* =========================================================
     3. CAMERA HUD, REAL FIGURE LIGHTBOX & EDITORIAL RENDERING
     ========================================================= */
  function updateCameraHudActive(idx) {
    document.querySelectorAll(".cam-node").forEach((btn, i) => {
      btn.classList.toggle("active", i === idx);
    });
  }

  function renderCameraHud(d) {
    const hud = document.getElementById("camera-hud");
    if (!hud || !d.cameraShots) return;
    hud.innerHTML = d.cameraShots
      .map(
        (s, i) => `
      <button class="cam-node ${i === activeShotIdx ? "active" : ""}" data-target="${s.target}" aria-label="${s.label}">
        <span class="cam-node-label">${s.label}</span>
        <span class="cam-node-dot"></span>
      </button>
    `
      )
      .join("");

    hud.querySelectorAll(".cam-node").forEach((btn) => {
      btn.addEventListener("click", () => {
        const el = document.querySelector(btn.getAttribute("data-target"));
        if (el) el.scrollIntoView({ behavior: "smooth" });
      });
    });

    document.querySelectorAll("[data-shot-tag]").forEach((el) => {
      const idx = Number(el.getAttribute("data-shot-tag"));
      if (d.cameraShots[idx]) el.textContent = d.cameraShots[idx].tag;
    });
  }

  function openModal(kickerText, bodyHtml) {
    const backdrop = document.getElementById("modal-backdrop");
    const kicker = document.getElementById("modal-kicker");
    const body = document.getElementById("modal-body");
    if (!backdrop || !body) return;
    if (kicker) kicker.textContent = kickerText;
    body.innerHTML = bodyHtml;
    backdrop.classList.add("open");
    document.body.style.overflow = "hidden";
  }

  function openImageLightbox(src, title) {
    openModal(
      "ARCHIVAL PLATE · 原件影印审阅",
      `<h3 class="manuscript-title" style="font-size:1.2rem;margin-bottom:14px;">${title}</h3>
       <img src="${src}" alt="${title}" class="paper-facsimile" style="max-height:70vh;" />`
    );
  }

  function closeModal() {
    const backdrop = document.getElementById("modal-backdrop");
    if (!backdrop) return;
    backdrop.classList.remove("open");
    document.body.style.overflow = "";
  }

  function openWorkModal(id) {
    const d = DATA[currentLang];
    const item = d.projects.items.find((x) => x.id === id);
    if (!item) return;

    const galleryHtml =
      item.gallery && item.gallery.length
        ? `
      <div class="modal-subhead">EMPIRICAL FIGURES · 项目原始实证图表（点击放大）</div>
      <div class="modal-figures-grid">
        ${item.gallery
          .map(
            (g) => `
          <div class="modal-figure-card" data-zoom-src="${g.img}" data-zoom-title="${g.cap}">
            <img src="${g.img}" alt="${g.cap}" loading="lazy" />
            <div class="plate-micro-caption">${g.cap}</div>
          </div>
        `
          )
          .join("")}
      </div>
    `
        : "";

    const html = `
      <div style="font-family:var(--font-mono);font-size:0.74rem;color:var(--ink-muted);margin-bottom:8px;">${item.date}</div>
      <h2 class="manuscript-title" style="margin-bottom:8px;">${item.title}</h2>
      <p style="font-family:var(--font-display);font-style:italic;color:var(--accent-bronze);margin-bottom:18px;">${item.role}</p>
      <p class="manuscript-narrative" style="margin-bottom:10px;">${item.essay}</p>

      ${galleryHtml}

      <div class="modal-subhead">${item.archTitle}</div>
      <div class="modal-stages">
        ${item.stages
          .map(
            (s) => `
          <div class="modal-stage">
            <div class="modal-stage-num">${s.num}</div>
            <div class="modal-stage-title">${s.title}</div>
            <div class="modal-stage-desc">${s.desc}</div>
          </div>
        `
          )
          .join("")}
      </div>

      <div class="modal-subhead">${item.specTitle}</div>
      <pre class="archival-pre">${item.spec}</pre>
    `;
    openModal(item.index, html);

    document.querySelectorAll(".modal-figure-card").forEach((c) => {
      c.addEventListener("click", () => {
        openImageLightbox(c.getAttribute("data-zoom-src"), c.getAttribute("data-zoom-title"));
      });
    });
  }

  function openPaperModal() {
    const d = DATA[currentLang];
    const p = d.publications.paper;
    const html = `
      <h2 class="manuscript-title">${p.title}</h2>
      <p class="manuscript-sub">${p.sub}</p>
      <p class="manuscript-authors">${p.authorsHtml}</p>
      <p class="manuscript-narrative">${p.narrative}</p>
      <div class="modal-subhead">${p.modalSubhead}</div>
      <div class="modal-stages">
        ${p.modalStages
          .map(
            (s) => `
          <div class="modal-stage">
            <div class="modal-stage-num">${s.num}</div>
            <div class="modal-stage-title">${s.title}</div>
            <div class="modal-stage-desc">${s.desc}</div>
          </div>
        `
          )
          .join("")}
      </div>
      <div class="modal-subhead">BIBTEX CITATION</div>
      <pre class="archival-pre">${DATA.bibtex}</pre>
      <div class="modal-subhead">PUBLISHED FACSIMILE · RISKS 2026, 14(6), 129</div>
      <img src="assets/paper-risks.jpg" alt="Risks 2026 Published First Page" class="paper-facsimile" loading="lazy" />
    `;
    openModal(p.modalKicker, html);
  }

  function renderWorks(d) {
    const filterEl = document.getElementById("archive-filters");
    const galleryEl = document.getElementById("works-gallery");
    if (!filterEl || !galleryEl) return;

    filterEl.innerHTML = d.projects.filters
      .map((f) => `<button class="archive-tab ${currentFilter === f.id ? "active" : ""}" data-filter="${f.id}">${f.label}</button>`)
      .join("");

    filterEl.querySelectorAll(".archive-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        currentFilter = btn.getAttribute("data-filter");
        renderWorks(DATA[currentLang]);
      });
    });

    const visible = d.projects.items.filter((it) => currentFilter === "all" || it.category === currentFilter);

    galleryEl.innerHTML = visible
      .map((wItem) => {
        const isWide = wItem.wide && currentFilter === "all";
        const visualBlock = wItem.plateImg
          ? `<div class="work-real-plate">
               <img src="${wItem.plateImg}" alt="${wItem.title}" loading="lazy" />
               <div class="plate-micro-caption">${wItem.plateCaption || ""}</div>
             </div>`
          : `<div class="work-diagram">${DATA.projectVisuals[wItem.visual] || ""}</div>`;

        if (isWide) {
          return `
            <article class="work-folio folio-wide" data-work-id="${wItem.id}" tabindex="0" role="button">
              <div>
                <div class="work-index-row"><span>${wItem.index}</span><span>${wItem.date}</span></div>
                <h3 class="work-title">${wItem.title}</h3>
                <p class="work-essay">${wItem.essay}</p>
                <div class="work-colophon">
                  <span>${wItem.colophon}</span>
                  <span class="work-read-more">${d.projects.readMore}</span>
                </div>
              </div>
              ${visualBlock}
            </article>
          `;
        }
        return `
          <article class="work-folio" data-work-id="${wItem.id}" tabindex="0" role="button">
            <div>
              <div class="work-index-row"><span>${wItem.index}</span><span>${wItem.date}</span></div>
              ${visualBlock}
              <h3 class="work-title">${wItem.title}</h3>
              <p class="work-essay">${wItem.essay}</p>
            </div>
            <div class="work-colophon">
              <span>${wItem.colophon}</span>
              <span class="work-read-more">${d.projects.readMore}</span>
            </div>
          </article>
        `;
      })
      .join("");

    galleryEl.querySelectorAll(".work-folio").forEach((card) => {
      const handler = () => openWorkModal(card.getAttribute("data-work-id"));
      card.addEventListener("click", handler);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handler();
        }
      });
    });
  }

  function renderPage() {
    const d = DATA[currentLang];
    document.documentElement.lang = currentLang === "zh" ? "zh-CN" : "en";

    document.getElementById("lang-switch").textContent = currentLang === "zh" ? "EN" : "中文";
    document.getElementById("theme-switch").textContent = currentTheme === "dark" ? d.nav.themeDay : d.nav.themeNight;

    const weatherLabels =
      currentLang === "zh"
        ? { snow_sakura: "雪樱", gale: "风雪", sakura: "落樱" }
        : { snow_sakura: "Snow·Sakura", gale: "Gale", sakura: "Sakura" };
    document.getElementById("snow-switch").textContent = weatherLabels[weatherMode];

    if (d.snowHud) {
      document.getElementById("snow-hint-text").textContent = d.snowHud.hint;
      document.getElementById("snow-sweep-btn").textContent = d.snowHud.sweep;
    }

    renderCameraHud(d);

    document.querySelectorAll("[data-nav]").forEach((a) => {
      const k = a.getAttribute("data-nav");
      if (d.nav[k]) a.textContent = d.nav[k];
    });

    // Hero
    document.getElementById("hero-folio").textContent = d.hero.folio;
    document.getElementById("hero-name-cn").textContent = d.hero.nameCn;
    document.getElementById("hero-name-en").textContent = d.hero.nameEn;
    document.getElementById("hero-epigraph").textContent = d.hero.epigraph;
    document.getElementById("hero-prose").textContent = d.hero.prose;
    document.getElementById("hero-cta-primary").textContent = d.hero.ctaPrimary;
    document.getElementById("hero-cta-secondary").textContent = d.hero.ctaSecondary;
    document.getElementById("hero-figures").innerHTML = d.hero.figures
      .map((f) => `<div><div class="figure-num">${f.num}<em>${f.unit}</em></div><div class="figure-caption">${f.cap}</div></div>`)
      .join("");

    // Chapter I + Interactive Major Coordinates linked to Lab
    document.getElementById("about-num").textContent = d.about.numeral;
    document.getElementById("about-title").textContent = d.about.title;
    document.getElementById("about-lead").textContent = d.about.lead;
    document.getElementById("about-essay").innerHTML = d.about.paragraphs.map((p) => `<p>${p}</p>`).join("");
    document.getElementById("about-coords").innerHTML = d.about.coordinates
      .map(
        (c, idx) => `
      <div class="coord-row ${idx === activeLabIdx ? "active" : ""}" data-coord-idx="${idx}" title="点击切换下方交互实验台">
        <div class="coord-roman">${c.roman}</div>
        <div>
          <div class="coord-title">${c.title}</div>
          <div class="coord-desc">${c.desc}</div>
        </div>
        <div class="coord-arrow">→</div>
      </div>
    `
      )
      .join("");

    document.querySelectorAll(".coord-row").forEach((row) => {
      row.addEventListener("click", () => {
        selectMajorLab(Number(row.getAttribute("data-coord-idx")));
        const labEl = document.getElementById("major-lab");
        if (labEl) labEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
    });

    renderMajorLabUI(d);

    document.getElementById("ledger-course-lbl").textContent = d.about.ledgerCourseLabel;
    document.getElementById("ledger-course-note").textContent = d.about.ledgerCourseNote;
    document.getElementById("score-ledger").innerHTML = d.about.courses
      .map((c) => `<div class="score-line"><span>${c.name}</span><span class="val">${c.val}</span></div>`)
      .join("");

    document.getElementById("ledger-lang-lbl").textContent = d.about.ledgerLangLabel;
    document.getElementById("tri-lang-row").innerHTML = d.about.langs
      .map((l) => `<div class="tri-lang-cell"><div class="tri-lang-title">${l.title}</div><div class="tri-lang-sub">${l.sub}</div></div>`)
      .join("");

    document.getElementById("ledger-tech-lbl").textContent = d.about.ledgerTechLabel;
    document.getElementById("tech-lexicon").innerHTML = d.about.techs.map((t) => `<span>${t}</span>`).join("");

    document.getElementById("ledger-life-lbl").textContent = d.about.ledgerLifeLabel;
    document.getElementById("ledger-life-note").textContent = d.about.lifeNote;
    document.getElementById("life-lexicon").innerHTML = d.about.interests.map((i) => `<span>${i}</span>`).join("");

    // Chapter II: Publications with Inline Real Published First Page Facsimile
    document.getElementById("pub-num").textContent = d.publications.numeral;
    document.getElementById("pub-title").textContent = d.publications.title;
    document.getElementById("pub-lead").textContent = d.publications.lead;

    const p = d.publications.paper;
    const pat = d.publications.patent;
    document.getElementById("writings-stack").innerHTML = `
      <article class="manuscript-card">
        <div class="paper-split">
          <div>
            <div class="manuscript-meta">${p.meta.map((m) => `<span>${m}</span>`).join("<span>/</span>")}</div>
            <h3 class="manuscript-title">${p.title}</h3>
            <div class="manuscript-sub">${p.sub}</div>
            <div class="manuscript-authors">${p.authorsHtml}</div>
            <p class="manuscript-narrative">${p.narrative}</p>
            <div class="manuscript-evidence">
              ${p.evidence.map((ev) => `<div><div class="evidence-val">${ev.val}</div><div class="evidence-lbl">${ev.lbl}</div></div>`).join("")}
            </div>
            <div class="manuscript-links">
              <button class="editorial-btn" id="btn-open-paper">${p.btnModal}</button>
              <a class="editorial-link" href="https://doi.org/10.3390/risks14060129" target="_blank" rel="noopener noreferrer">${p.btnDoi} ↗</a>
              <a class="editorial-link" href="https://github.com/lawhayee-bit/volatility-wavelet-spillover" target="_blank" rel="noopener noreferrer">GitHub Code ↗</a>
              <button class="editorial-link" id="btn-copy-bib">${p.btnBib}</button>
            </div>
          </div>
          <div class="paper-thumb-card" id="paper-inline-thumb" title="点击审阅论文详情与原件影印">
            <img src="assets/paper-risks.jpg" alt="Risks 2026 First Page" loading="lazy" />
            <div class="plate-micro-caption">Risks 2026, 14(6), 129 · Published First Page</div>
          </div>
        </div>
      </article>

      <article class="manuscript-card">
        <div class="manuscript-meta">${pat.meta.map((m) => `<span>${m}</span>`).join("<span>/</span>")}</div>
        <h3 class="manuscript-title">${pat.title}</h3>
        <div class="manuscript-sub">${pat.sub}</div>
        <p class="manuscript-narrative" style="margin-bottom:0;">${pat.narrative}</p>
      </article>
    `;

    document.getElementById("btn-open-paper").addEventListener("click", openPaperModal);
    document.getElementById("paper-inline-thumb").addEventListener("click", openPaperModal);
    document.getElementById("btn-copy-bib").addEventListener("click", () => copyText(DATA.bibtex, d.contact.bibCopiedToast));

    // Chapter III
    document.getElementById("proj-num").textContent = d.projects.numeral;
    document.getElementById("proj-title").textContent = d.projects.title;
    document.getElementById("proj-lead").textContent = d.projects.lead;
    renderWorks(d);

    // Chapter IV
    document.getElementById("exp-num").textContent = d.experience.numeral;
    document.getElementById("exp-title").textContent = d.experience.title;
    document.getElementById("exp-lead").textContent = d.experience.lead;
    document.getElementById("work-heading").textContent = d.experience.workTitle;
    document.getElementById("edu-heading").textContent = d.experience.eduTitle;

    const renderChronicle = (arr) =>
      arr
        .map(
          (e) => `
        <div class="chronicle-entry">
          <div class="chronicle-top"><h3 class="chronicle-place">${e.place}</h3><span class="chronicle-time">${e.time}</span></div>
          <div class="chronicle-role">${e.role}</div>
          <ul class="chronicle-notes">${e.notes.map((n) => `<li>${n}</li>`).join("")}</ul>
        </div>
      `
        )
        .join("");
    document.getElementById("work-chronicle").innerHTML = renderChronicle(d.experience.work);
    document.getElementById("edu-chronicle").innerHTML = renderChronicle(d.experience.edu);

    // Chapter V + Official Archival Certificates Strip
    document.getElementById("honors-num").textContent = d.honors.numeral;
    document.getElementById("honors-title").textContent = d.honors.title;
    document.getElementById("honors-lead").textContent = d.honors.lead;
    document.getElementById("distinctions-table").innerHTML = d.honors.list
      .map(
        (hItem) => `
      <div class="distinction-row">
        <span class="dist-year">${hItem.year}</span>
        <span class="dist-scope">${hItem.scope}</span>
        <span class="dist-name">${hItem.name}</span>
        <span class="dist-grantor">${hItem.grantor}</span>
      </div>
    `
      )
      .join("");

    if (d.honors.certificates) {
      document.getElementById("certs-heading").textContent = d.honors.certsHeading;
      const cGrid = document.getElementById("certs-grid");
      cGrid.innerHTML = d.honors.certificates
        .map(
          (c) => `
        <div class="cert-frame" data-cert-src="${c.img}" data-cert-title="${c.title}">
          <img src="${c.img}" alt="${c.title}" loading="lazy" />
          <div class="cert-caption">${c.title}</div>
        </div>
      `
        )
        .join("");
      cGrid.querySelectorAll(".cert-frame").forEach((cf) => {
        cf.addEventListener("click", () => openImageLightbox(cf.getAttribute("data-cert-src"), cf.getAttribute("data-cert-title")));
      });
    }

    // Chapter VI
    document.getElementById("contact-num").textContent = d.contact.numeral;
    document.getElementById("contact-title").textContent = d.contact.title;
    document.getElementById("contact-essay").textContent = d.contact.essay;
    document.getElementById("btn-mail-text").textContent = d.contact.btnMail;
    document.getElementById("btn-print-text").textContent = d.contact.btnPrint;
    document.getElementById("ch-email-lbl").textContent = d.contact.chEmailLbl;
    document.getElementById("ch-github-lbl").textContent = d.contact.chGithubLbl;
    document.getElementById("ch-paper-lbl").textContent = d.contact.chPaperLbl;
    document.getElementById("colophon-left").textContent = d.contact.colophonLeft;
    document.getElementById("colophon-right").textContent = d.contact.colophonRight;
  }

  function initScrollAndReveal() {
    const line = document.getElementById("reading-line");
    const chapters = document.querySelectorAll("section[id]");
    const links = document.querySelectorAll(".nav-index a");

    window.addEventListener(
      "scroll",
      () => {
        const y = window.scrollY;
        const max = document.documentElement.scrollHeight - window.innerHeight;
        if (line && max > 0) line.style.width = `${Math.min((y / max) * 100, 100)}%`;
        let cur = "";
        chapters.forEach((sec) => {
          if (y >= sec.offsetTop - 200) cur = sec.getAttribute("id");
        });
        links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${cur}`));
      },
      { passive: true }
    );

    const reveals = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
      reveals.forEach((r) => r.classList.add("visible"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add("visible");
            io.unobserve(en.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    reveals.forEach((r) => io.observe(r));
  }

  document.addEventListener("DOMContentLoaded", () => {
    renderPage();
    initSumiInkWorld();
    initMajorLab();
    initScrollAndReveal();

    document.getElementById("snow-sweep-btn").addEventListener("click", () => {
      for (let i = 0; i < 45; i++) {
        snowSpray.push({
          x: Math.random() * window.innerWidth, y: window.innerHeight - 28,
          vx: (Math.random() - 0.5) * 3, vy: -1.8 - Math.random() * 3.2,
          r: 1.4 + Math.random() * 2.2, alpha: 0.88, deposits: false
        });
      }
      resetSnowBank();
    });

    // Cycle 3 poetic atmosphere modes: 雪樱同舞 -> 风雪 -> 满庭落樱
    document.getElementById("snow-switch").addEventListener("click", () => {
      const order = ["snow_sakura", "gale", "sakura"];
      weatherMode = order[(order.indexOf(weatherMode) + 1) % order.length];
      renderPage();
    });

    document.getElementById("lang-switch").addEventListener("click", () => {
      currentLang = currentLang === "zh" ? "en" : "zh";
      localStorage.setItem("hl_lang", currentLang);
      renderPage();
    });

    document.getElementById("theme-switch").addEventListener("click", () => {
      currentTheme = currentTheme === "dark" ? "light" : "dark";
      localStorage.setItem("hl_theme", currentTheme);
      document.documentElement.setAttribute("data-theme", currentTheme);
      renderPage();
    });

    const mobBtn = document.getElementById("mobile-toggle");
    const navIdx = document.getElementById("nav-index");
    mobBtn.addEventListener("click", () => navIdx.classList.toggle("open"));
    navIdx.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => navIdx.classList.remove("open")));

    document.getElementById("copy-email-row").addEventListener("click", (e) => {
      e.preventDefault();
      copyText("hengyan@shu.edu.cn", DATA[currentLang].contact.copiedToast);
    });

    document.getElementById("btn-print").addEventListener("click", () => window.print());
    document.getElementById("modal-close-btn").addEventListener("click", closeModal);
    document.getElementById("modal-backdrop").addEventListener("click", (e) => {
      if (e.target.id === "modal-backdrop") closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeModal();
    });
  });
})();
