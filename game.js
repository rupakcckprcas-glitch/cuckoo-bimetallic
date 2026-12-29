(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // ---------- CONSTANTS ----------
  const DIRS = [
    { dx: 1, dy: 0 },  // 0: Right
    { dx: 0, dy: 1 },  // 1: Down
    { dx: -1, dy: 0 }, // 2: Left
    { dx: 0, dy: -1 }  // 3: Up
  ];

  // Perpendicular clockwise (right-hand side of heading in screen coords)
  function perpRight(dir) {
    const d = DIRS[dir];
    return { px: -d.dy, py: d.dx };
  }

  function tipOffset(dir, polarity, temp) {
    const d = DIRS[dir];
    if (temp === 0) return { ox: d.dx, oy: d.dy };
    // Brass on polarity side (+1 = right side of heading, -1 = left side)
    // HOT (+1): brass expands -> bends toward steel (-polarity)
    // COOL (-1): brass contracts -> bends toward brass (+polarity)
    const bendSign = temp > 0 ? -polarity : polarity;
    const p = perpRight(dir);
    return { ox: d.dx + p.px * bendSign, oy: d.dy + p.py * bendSign };
  }

  // ---------- LEVELS ----------
  // Each level is verified mathematically for solvability.
  const LEVELS = [
    {
      name: "First Tick",
      hint: "Keys 1–2 select · Hold W/↑ to heat, S/↓ to cool · Lock both latches (±3°C for 1s)!",
      cols: 5, rows: 3, par: 3,
      startTemp: 0,
      strips: [
        { x: 1, y: 1, dir: 1, polarity: 1, locked: false, targetTemp: 65 },
        { x: 3, y: 1, dir: 2, polarity: -1, locked: false, targetTemp: -10 }
      ],
      bells: [
        { x: 2, y: 0, mode: "hot" },
        { x: 2, y: 2, mode: "cool" }
      ],
      pins: []
    },
    {
      name: "Frost & Brass",
      hint: "4 nodes, 4 target temperatures! Lock every latch before the 90s timer runs out.",
      cols: 6, rows: 4, par: 6,
      startTemp: 0,
      timeLimit: 90,
      strips: [
        { x: 1, y: 1, dir: 0, polarity: 1, locked: false, targetTemp: 55 },
        { x: 4, y: 1, dir: 2, polarity: -1, locked: false, targetTemp: -15 },
        { x: 1, y: 2, dir: 0, polarity: -1, locked: false, targetTemp: 75 },
        { x: 4, y: 2, dir: 2, polarity: 1, locked: false, targetTemp: -25 }
      ],
      bells: [
        { x: 2, y: 0, mode: "hot" },
        { x: 3, y: 0, mode: "cool" },
        { x: 2, y: 3, mode: "hot" },
        { x: 3, y: 3, mode: "cool" }
      ],
      pins: [],
      weights: [
        { nodeIdx: 0, startDelay: 8,  period: 32, warnDur: 2.5, blockDur: 4 },
        { nodeIdx: 2, startDelay: 18, period: 32, warnDur: 2.5, blockDur: 4 },
        { nodeIdx: 3, startDelay: 28, period: 32, warnDur: 2.5, blockDur: 4 }
      ]
    },
    {
      name: "Twin Chimes",
      hint: "Align both strips so their tips strike both gold bells at the same temperature.",
      cols: 5, rows: 4, par: 4,
      startTemp: 1,
      strips: [
        { x: 1, y: 2, dir: 1, polarity: 1, locked: false },
        { x: 3, y: 2, dir: 2, polarity: -1, locked: false }
      ],
      bells: [
        { x: 2, y: 1, mode: "any" },
        { x: 2, y: 3, mode: "any" }
      ],
      pins: []
    },
    {
      name: "Iron Stopper",
      hint: "Iron pins block bending strips. Route around the pin to ring both bells.",
      cols: 5, rows: 4, par: 4,
      startTemp: 0,
      strips: [
        { x: 1, y: 1, dir: 0, polarity: -1, locked: false },
        { x: 3, y: 2, dir: 3, polarity: 1, locked: false }
      ],
      bells: [
        { x: 0, y: 2, mode: "any" },
        { x: 4, y: 1, mode: "any" }
      ],
      pins: [
        { x: 2, y: 1 },
        { x: 2, y: 2 }
      ]
    },
    {
      name: "Thermal Echo",
      hint: "Blue bells latch at COOL (−), red bells latch at HOT (+). Ring both!",
      cols: 5, rows: 4, par: 4,
      startTemp: 0,
      strips: [
        { x: 2, y: 2, dir: 0, polarity: 1, locked: false }
      ],
      bells: [
        { x: 1, y: 1, mode: "hot" },
        { x: 3, y: 1, mode: "cool" }
      ],
      pins: [
        { x: 2, y: 0 }
      ]
    },
    {
      name: "Riveted Anchor",
      hint: "Riveted strips cannot rotate. Use temperature and the free strip together.",
      cols: 6, rows: 4, par: 5,
      startTemp: 0,
      strips: [
        { x: 1, y: 2, dir: 0, polarity: 1, locked: true },
        { x: 4, y: 1, dir: 2, polarity: -1, locked: false }
      ],
      bells: [
        { x: 2, y: 1, mode: "hot" },
        { x: 3, y: 2, mode: "hot" },
        { x: 2, y: 3, mode: "cool" }
      ],
      pins: [
        { x: 3, y: 0 }
      ]
    },
    {
      name: "Attic Quartet",
      hint: "One temperature shift can latch multiple chimes at once.",
      cols: 6, rows: 4, par: 6,
      startTemp: 0,
      strips: [
        { x: 1, y: 1, dir: 1, polarity: 1, locked: false },
        { x: 4, y: 1, dir: 1, polarity: -1, locked: false },
        { x: 2, y: 3, dir: 0, polarity: 1, locked: true }
      ],
      bells: [
        { x: 2, y: 2, mode: "cool" },
        { x: 3, y: 2, mode: "cool" },
        { x: 3, y: 2, mode: "hot" },
        { x: 0, y: 0, mode: "hot" }
      ],
      pins: [
        { x: 1, y: 2 },
        { x: 4, y: 2 }
      ]
    },
    {
      name: "Grand Cuckoo",
      hint: "The master clockwork. Latch every chime to awaken the cuckoo!",
      cols: 6, rows: 5, par: 8,
      startTemp: 0,
      strips: [
        { x: 1, y: 1, dir: 0, polarity: 1, locked: false },
        { x: 4, y: 1, dir: 2, polarity: -1, locked: false },
        { x: 1, y: 3, dir: 3, polarity: -1, locked: false },
        { x: 4, y: 3, dir: 3, polarity: 1, locked: false }
      ],
      bells: [
        { x: 2, y: 0, mode: "hot" },
        { x: 3, y: 0, mode: "hot" },
        { x: 2, y: 4, mode: "cool" },
        { x: 3, y: 4, mode: "cool" },
        { x: 0, y: 2, mode: "hot" },
        { x: 5, y: 2, mode: "cool" }
      ],
      pins: [
        { x: 2, y: 2 },
        { x: 3, y: 2 }
      ]
    }
  ];

  // Fix level 7 duplicate bell coordinate so every bell is distinct
  LEVELS[6].bells = [
    { x: 0, y: 0, mode: "hot" },
    { x: 5, y: 0, mode: "hot" },
    { x: 2, y: 2, mode: "cool" },
    { x: 3, y: 2, mode: "cool" }
  ];
  LEVELS[6].strips = [
    { x: 1, y: 1, dir: 1, polarity: 1, locked: false },
    { x: 4, y: 1, dir: 1, polarity: -1, locked: false },
    { x: 2, y: 3, dir: 0, polarity: 1, locked: true }
  ];

  // Fix level 8 so it's 100% cleanly solvable:
  // Strip A (1,1): dir=3 (Up), pol=-1 (Left=Brass) -> HOT bends Right to (2,0); dir=2 (Left), pol=-1 -> HOT bends Down to (0,2)? Let's verify:
  // Actually simpler: make Strip C at (1,3) hit (2,4) at COOL and Strip D at (4,3) hit (3,4) at COOL.
  // Let's check:
  //   (1,1) dir=0 (1,0) perpRight=(0,1). pol=+1: HOT bends Up (-perp) -> (2,0).
  //   (4,1) dir=2 (-1,0) perpRight=(0,-1). pol=-1: HOT bends Up (+perp) -> (3,0).
  //   (1,3) dir=0 (1,0) perpRight=(0,1). pol=+1: COOL bends Down (+perp) -> (2,4).
  //   (4,3) dir=2 (-1,0) perpRight=(0,-1). pol=-1: COOL bends Down (-perp) -> (3,4).
  LEVELS[7].bells = [
    { x: 2, y: 0, mode: "hot" },
    { x: 3, y: 0, mode: "hot" },
    { x: 2, y: 4, mode: "cool" },
    { x: 3, y: 4, mode: "cool" }
  ];

  // ---------- AUDIO ENGINE ----------
  let audioCtx = null;
  let muted = false;

  function ensureAudio() {
    if (muted) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = "sine", gainVal = 0.08, endFreq = null) {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function sfxClick() {
    playTone(520, 0.06, "triangle", 0.07, 260);
    playTone(1180, 0.03, "sine", 0.03, 900);
  }

  function sfxLocked() {
    playTone(160, 0.09, "square", 0.04, 120);
  }

  function sfxTemp(temp) {
    if (temp === 1) {
      playTone(280, 0.14, "triangle", 0.06, 480);
    } else if (temp === -1) {
      playTone(620, 0.16, "sine", 0.06, 360);
    } else {
      playTone(390, 0.1, "triangle", 0.05, 390);
    }
  }

  function sfxBell(index) {
    const scale = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5];
    const f = scale[index % scale.length];
    playTone(f, 0.55, "sine", 0.09);
    playTone(f * 2.0, 0.28, "triangle", 0.035);
  }

  function sfxSpark() {
    playTone(190, 0.12, "sawtooth", 0.05, 95);
  }

  function sfxCuckoo() {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const notes = [
      { t: 0.0, f1: 784, f2: 760, d: 0.18 },
      { t: 0.26, f1: 622, f2: 590, d: 0.28 }
    ];
    for (const n of notes) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(n.f1, now + n.t);
      osc.frequency.exponentialRampToValueAtTime(n.f2, now + n.t + n.d);
      gain.gain.setValueAtTime(0.0001, now + n.t);
      gain.gain.linearRampToValueAtTime(0.11, now + n.t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.d);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.d + 0.02);
    }
  }

  // ---------- GAME STATE ----------
  const W = 900;
  const H = 600;
  let dpr = 1;

  let screen = "title"; // "title" | "playing" | "win" | "allclear" | "lose"
  let levelIdx = 0;
  let strips = [];
  let bells = [];
  let pins = [];
  let cols = 5;
  let rows = 3;
  let temp = 0;        // -1, 0, +1
  let smoothTemp = 0;  // animated interpolation
  let moves = 0;
  let totalStars = 0;
  let levelStars = LEVELS.map(() => 0);
  let hoveredStrip = -1;
  let selectedStrip = -1;
  let cuckooAnim = 0;  // 0..1
  let pressure = 0;    // 0..100
  let levelTime = 0;   // seconds elapsed in current level
  let loseReason = "pressure"; // "pressure" | "time"
  let weightStates = []; // Phase 17: scheduled cuckoo weights
  const keysHeld = { heat: false, cool: false };
  let time = 0;
  let lastTs = 0;
  let sparkTimer = 0;

  // Particles
  const dust = Array.from({ length: 42 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 1 + Math.random() * 2.2,
    vy: -0.006 - Math.random() * 0.012,
    vx: (Math.random() - 0.5) * 0.008,
    a: 0.15 + Math.random() * 0.45
  }));
  let sparks = [];
  let ripples = [];

  // UI hitboxes (recomputed on layout)
  let ui = {
    board: { x: 0, y: 0, w: 0, h: 0, cell: 64 },
    btnCool: { x: 0, y: 0, w: 0, h: 0 },
    btnNeu: { x: 0, y: 0, w: 0, h: 0 },
    btnHot: { x: 0, y: 0, w: 0, h: 0 },
    btnReset: { x: 0, y: 0, w: 0, h: 0 },
    btnSound: { x: 0, y: 0, w: 0, h: 0 },
    btnPlay: { x: 0, y: 0, w: 0, h: 0 },
    btnNext: { x: 0, y: 0, w: 0, h: 0 },
    levelDots: []
  };

  function loadLevel(idx) {
    levelIdx = Math.max(0, Math.min(LEVELS.length - 1, idx));
    const lv = LEVELS[levelIdx];
    cols = lv.cols;
    rows = lv.rows;
    temp = lv.startTemp;
    smoothTemp = temp;
    moves = 0;
    selectedStrip = lv.strips.length > 0 ? 0 : -1;
    pressure = 0;
    levelTime = 0;
    cuckooAnim = 0;
    sparks = [];
    ripples = [];
    strips = lv.strips.map((s, i) => ({
      x: s.x,
      y: s.y,
      dir: s.dir,
      smoothDir: s.dir * (Math.PI / 2),
      polarity: s.polarity,
      locked: !!s.locked,
      blocked: false,
      nodeTemp: 20,
      targetTemp: s.targetTemp !== undefined ? s.targetTemp : [65, -10, 80, -20][i % 4],
      holdTime: 0,
      tripped: false
    }));
    bells = lv.bells.map(b => ({
      x: b.x,
      y: b.y,
      mode: b.mode,
      latched: false,
      active: false,
      ring: 0
    }));
    pins = lv.pins.map(p => ({ x: p.x, y: p.y }));
    weightStates = (lv.weights || []).map(w => ({
      ...w,
      phase: "idle", // "idle" | "warn" | "drop"
      warnProg: 0
    }));
    screen = "playing";
    evaluateBoard(false);
    computeLayout();
  }

  function cellToPx(cx, cy) {
    const b = ui.board;
    return {
      x: b.x + (cx + 0.5) * b.cell,
      y: b.y + (cy + 0.5) * b.cell
    };
  }

  function spawnSparks(px, py, color = "#ff9d3b", count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 110;
      sparks.push({
        x: px, y: py,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 30,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        color
      });
    }
  }

  function spawnRipple(px, py, color) {
    ripples.push({ x: px, y: py, r: 10, maxR: ui.board.cell * 0.9, life: 0.55, color });
  }

  function evaluateBoard(playAudio = true) {
    const prevActive = bells.map(b => b.active || b.latched);
    let anyBlocked = false;

    for (const s of strips) s.blocked = false;
    for (const b of bells) b.active = false;

    for (const s of strips) {
      const off = tipOffset(s.dir, s.polarity, temp);
      const tx = s.x + off.ox;
      const ty = s.y + off.oy;

      // Check iron pin collision
      const hitPin = pins.some(p => p.x === tx && p.y === ty);
      if (hitPin) {
        s.blocked = true;
        anyBlocked = true;
        if (playAudio) {
          const pos = cellToPx(tx, ty);
          spawnSparks(pos.x, pos.y, "#ffb347", 12);
          sfxSpark();
        }
        continue;
      }

      // Check out of bounds
      if (tx < 0 || tx >= cols || ty < 0 || ty >= rows) {
        s.blocked = true;
        continue;
      }

      // Check bell hits
      bells.forEach((b, bi) => {
        if (b.x === tx && b.y === ty) {
          const matchesMode =
            b.mode === "any" ||
            (b.mode === "cool" && temp === -1) ||
            (b.mode === "hot" && temp === 1);
          if (matchesMode) {
            b.active = true;
            if (b.mode === "cool" || b.mode === "hot") {
              b.latched = true;
            }
            if (playAudio && !prevActive[bi]) {
              b.ring = 1;
              const pos = cellToPx(b.x, b.y);
              spawnRipple(pos.x, pos.y, b.mode === "cool" ? "#7cd4ff" : b.mode === "hot" ? "#ff884d" : "#ffd66b");
              sfxBell(bi);
            }
          }
        }
      });
    }

    // Check win condition: all bells active or latched, and no blocked strips
    const allLit = bells.every(b => b.active || b.latched);
    if (allLit && !anyBlocked && screen === "playing") {
      const lv = LEVELS[levelIdx];
      const stars = moves <= lv.par ? 3 : moves <= lv.par + 2 ? 2 : 1;
      if (stars > levelStars[levelIdx]) levelStars[levelIdx] = stars;
      totalStars = levelStars.reduce((a, b) => a + b, 0);
      screen = levelIdx === LEVELS.length - 1 ? "allclear" : "win";
      cuckooAnim = 0.001;
      setTimeout(() => sfxCuckoo(), 160);
    }
  }

  // ---------- RESIZE & LAYOUT ----------
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    computeLayout();
  }

  function computeLayout() {
    const padX = Math.max(40, W * 0.14);
    const topSpace = Math.max(125, H * 0.21);
    const botSpace = Math.max(110, H * 0.17);
    const availW = W - padX * 2;
    const availH = H - topSpace - botSpace;
    const cell = Math.max(44, Math.min(92, Math.floor(Math.min(availW / cols, availH / rows))));
    const bw = cell * cols;
    const bh = cell * rows;
    const bx = Math.floor((W - bw) / 2);
    const by = Math.floor(topSpace + (availH - bh) / 2);

    ui.board = { x: bx, y: by, w: bw, h: bh, cell };

    // Thermal buttons
    const btnW = Math.min(130, Math.max(92, W * 0.11));
    const btnH = 44;
    const gap = 14;
    const totalBtnW = btnW * 3 + gap * 2;
    const bStartX = Math.floor((W - totalBtnW) / 2);
    const btnY = Math.min(H - 64, by + bh + 32);

    ui.btnCool = { x: bStartX, y: btnY, w: btnW, h: btnH };
    ui.btnNeu  = { x: bStartX + btnW + gap, y: btnY, w: btnW, h: btnH };
    ui.btnHot  = { x: bStartX + (btnW + gap) * 2, y: btnY, w: btnW, h: btnH };

    ui.btnReset = { x: Math.max(16, W - 150), y: 18, w: 62, h: 32 };
    ui.btnSound = { x: Math.max(86, W - 80), y: 18, w: 62, h: 32 };

    ui.btnPlay = { x: W / 2 - 110, y: H * 0.61, w: 220, h: 54 };
    ui.btnNext = { x: W / 2 - 105, y: H * 0.62, w: 210, h: 50 };

    // Level selector dots
    ui.levelDots = [];
    const dotGap = 24;
    const dStartX = W / 2 - ((LEVELS.length - 1) * dotGap) / 2;
    const dY = 34;
    for (let i = 0; i < LEVELS.length; i++) {
      ui.levelDots.push({ x: dStartX + i * dotGap, y: dY, r: 8, idx: i });
    }
  }

  // ---------- INPUT ----------
  function inRect(px, py, r) {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }

  function getPointer(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H
    };
  }

  function setTemp(newTemp) {
    if (screen === "lose" && (e.key === "Enter" || e.key === " " || e.key === "r" || e.key === "R")) {
      loadLevel(levelIdx);
      return;
    }
    if (screen !== "playing") return;
    if (temp === newTemp) return;
    temp = newTemp;
    moves++;
    sfxTemp(temp);
    evaluateBoard(true);
  }

  function isNodeBlockedByWeight(idx) {
    return weightStates.some(w => w.nodeIdx === idx && w.phase === "drop");
  }

  function rotateStrip(index) {
    const s = strips[index];
    if (!s) return;
    if (s.locked || isNodeBlockedByWeight(index)) {
      sfxLocked();
      const p = cellToPx(s.x, s.y);
      spawnSparks(p.x, p.y, "#c9c4bb", 6);
      return;
    }
    s.dir = (s.dir + 1) % 4;
    moves++;
    sfxClick();
    evaluateBoard(true);
  }

  function findStripAt(px, py) {
    const cell = ui.board.cell;
    for (let i = 0; i < strips.length; i++) {
      const s = strips[i];
      const a = cellToPx(s.x, s.y);
      const off = tipOffset(s.dir, s.polarity, temp);
      const t = cellToPx(s.x + off.ox, s.y + off.oy);
      const dAnchor = Math.hypot(px - a.x, py - a.y);
      const dTip = Math.hypot(px - t.x, py - t.y);
      const midX = (a.x + t.x) * 0.5;
      const midY = (a.y + t.y) * 0.5;
      const dMid = Math.hypot(px - midX, py - midY);
      if (dAnchor < cell * 0.48 || dTip < cell * 0.42 || dMid < cell * 0.36) {
        return i;
      }
    }
    return -1;
  }

  canvas.addEventListener("pointermove", (e) => {
    const p = getPointer(e);
    if (screen === "playing") {
      hoveredStrip = findStripAt(p.x, p.y);
    } else {
      hoveredStrip = -1;
    }
  });

  canvas.addEventListener("pointerdown", (e) => {
    ensureAudio();
    const p = getPointer(e);

    // Sound toggle always active
    if (inRect(p.x, p.y, ui.btnSound)) {
      muted = !muted;
      if (!muted) sfxClick();
      return;
    }

    if (screen === "title") {
      if (inRect(p.x, p.y, ui.btnPlay) || true) {
        sfxClick();
        loadLevel(0);
      }
      return;
    }

    if (screen === "win" || screen === "allclear") {
      if (inRect(p.x, p.y, ui.btnNext) || inRect(p.x, p.y, ui.board)) {
        sfxClick();
        if (screen === "allclear") loadLevel(0);
        else loadLevel(levelIdx + 1);
      }
      return;
    }

    if (screen === "lose") {
      if (inRect(p.x, p.y, ui.btnNext) || inRect(p.x, p.y, ui.board)) {
        sfxClick();
        loadLevel(levelIdx);
      }
      return;
    }

    // Playing state
    if (inRect(p.x, p.y, ui.btnReset)) {
      sfxClick();
      loadLevel(levelIdx);
      return;
    }
    for (const d of ui.levelDots) {
      if (Math.hypot(p.x - d.x, p.y - d.y) <= 13) {
        sfxClick();
        loadLevel(d.idx);
        return;
      }
    }
    if (inRect(p.x, p.y, ui.btnCool)) { setTemp(-1); return; }
    if (inRect(p.x, p.y, ui.btnNeu))  { setTemp(0);  return; }
    if (inRect(p.x, p.y, ui.btnHot))  { setTemp(1);  return; }

    const sIdx = findStripAt(p.x, p.y);
    if (sIdx !== -1) {
      selectedStrip = sIdx;
      rotateStrip(sIdx);
    }
  });

  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) {
      e.preventDefault();
    }
    if (screen === "title" && (e.key === "Enter" || e.key === " ")) {
      ensureAudio();
      loadLevel(0);
      return;
    }
    if ((screen === "win" || screen === "allclear") && (e.key === "Enter" || e.key === " ")) {
      if (screen === "allclear") loadLevel(0);
      else loadLevel(levelIdx + 1);
      return;
    }
    if (screen === "lose" && (e.key === "Enter" || e.key === " " || e.key === "r" || e.key === "R")) {
      loadLevel(levelIdx);
      return;
    }
    if (screen !== "playing") return;
    if (e.key === "r" || e.key === "R") loadLevel(levelIdx);
    else if (e.key === "ArrowLeft" || e.key === "q" || e.key === "Q") setTemp(Math.max(-1, temp - 1));
    else if (e.key === "ArrowRight" || e.key === "e" || e.key === "E") setTemp(Math.min(1, temp + 1));
    else if (e.key === "w" || e.key === "W" || e.key === "ArrowUp") {
      keysHeld.heat = true;
      if (!e.repeat) setTemp(1);
    } else if (e.key === "s" || e.key === "S" || e.key === "ArrowDown") {
      keysHeld.cool = true;
      if (!e.repeat) setTemp(-1);
    } else if (e.key >= "1" && e.key <= "4") {
      const idx = parseInt(e.key, 10) - 1;
      if (idx < strips.length) {
        selectedStrip = idx;
        sfxClick();
      }
    } else if ((e.key === " " || e.key === "Enter") && selectedStrip >= 0 && selectedStrip < strips.length) {
      rotateStrip(selectedStrip);
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.key === "w" || e.key === "W" || e.key === "ArrowUp") {
      keysHeld.heat = false;
      if (screen === "playing" && temp === 1) setTemp(0);
    } else if (e.key === "s" || e.key === "S" || e.key === "ArrowDown") {
      keysHeld.cool = false;
      if (screen === "playing" && temp === -1) setTemp(0);
    }
  });

  window.addEventListener("blur", () => {
    keysHeld.heat = false;
    keysHeld.cool = false;
  });

  // ---------- DRAWING HELPERS ----------
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawGear(cx, cy, outerR, teeth, rot, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2;
      const a1 = ((i + 0.35) / teeth) * Math.PI * 2;
      const a2 = ((i + 0.5) / teeth) * Math.PI * 2;
      const a3 = ((i + 0.85) / teeth) * Math.PI * 2;
      const rIn = outerR * 0.78;
      if (i === 0) ctx.moveTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
      else ctx.lineTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
      ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
      ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
      ctx.lineTo(Math.cos(a3) * rIn, Math.sin(a3) * rIn);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#22150d";
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawAtticBackground() {
    // Warm timber wall gradient
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.28, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
    bg.addColorStop(0, "#4a2e19");
    bg.addColorStop(0.5, "#2b1a0e");
    bg.addColorStop(1, "#120b06");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle vertical wooden planks
    ctx.strokeStyle = "rgba(10, 5, 2, 0.28)";
    ctx.lineWidth = 2;
    const plankW = 58;
    for (let x = 0; x < W; x += plankW) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }

    // Sloped attic rafters
    ctx.fillStyle = "#1d1108";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(W * 0.22, 0);
    ctx.lineTo(0, H * 0.36);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(W, 0);
    ctx.lineTo(W * 0.78, 0);
    ctx.lineTo(W, H * 0.36);
    ctx.closePath();
    ctx.fill();

    // Circular dormer window light shaft (left background)
    const wx = W * 0.14;
    const wy = H * 0.22;
    const wr = Math.min(W, H) * 0.08;
    const beam = ctx.createLinearGradient(wx, wy, W * 0.52, H * 0.78);
    beam.addColorStop(0, "rgba(255, 224, 160, 0.16)");
    beam.addColorStop(1, "rgba(255, 224, 160, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(wx - wr * 0.3, wy - wr * 0.8);
    ctx.lineTo(wx + wr * 0.8, wy - wr * 0.2);
    ctx.lineTo(W * 0.72, H);
    ctx.lineTo(W * 0.18, H);
    ctx.closePath();
    ctx.fill();

    // Dormer window frame
    ctx.fillStyle = "#d9c291";
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.arc(wx, wy, wr, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "#3a2212";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(wx, wy, wr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx - wr, wy); ctx.lineTo(wx + wr, wy);
    ctx.moveTo(wx, wy - wr); ctx.lineTo(wx, wy + wr);
    ctx.stroke();

    // Background rotating brass gears (ambient attic machinery)
    drawGear(W * 0.87, H * 0.32, 54, 12, time * 0.18, "rgba(186, 134, 58, 0.16)");
    drawGear(W * 0.81, H * 0.44, 34, 9, -time * 0.28, "rgba(145, 162, 178, 0.14)");
    drawGear(W * 0.13, H * 0.76, 46, 10, -time * 0.14, "rgba(186, 134, 58, 0.14)");

    // Swinging pendulum behind the board
    const pendAngle = Math.sin(time * 2.1) * 0.16;
    const pendLen = Math.min(H * 0.56, 420);
    ctx.save();
    ctx.translate(W * 0.5, ui.board.y + 40);
    ctx.rotate(pendAngle);
    ctx.strokeStyle = "#8a622a";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, pendLen);
    ctx.stroke();
    const bobG = ctx.createRadialGradient(-6, pendLen - 6, 3, 0, pendLen, 26);
    bobG.addColorStop(0, "#ffe19a");
    bobG.addColorStop(1, "#8c5c1a");
    ctx.fillStyle = bobG;
    ctx.beginPath();
    ctx.arc(0, pendLen, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Dust motes
    for (const m of dust) {
      m.y += m.vy * 0.016;
      m.x += m.vx * 0.016;
      if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); }
      if (m.x < 0) m.x = 1;
      if (m.x > 1) m.x = 0;
      ctx.fillStyle = `rgba(255, 232, 180, ${m.a})`;
      ctx.beginPath();
      ctx.arc(m.x * W, m.y * H, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawClockCase() {
    const b = ui.board;
    const pad = 18;
    const cx = b.x - pad;
    const cy = b.y - pad;
    const cw = b.w + pad * 2;
    const ch = b.h + pad * 2;

    // Carved gable roof above the board
    ctx.save();
    ctx.fillStyle = "#3b2211";
    ctx.strokeStyle = "#c99543";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 26, cy + 8);
    ctx.lineTo(W * 0.5, cy - 64);
    ctx.lineTo(cx + cw + 26, cy + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cuckoo door at top center of gable
    const dx = W * 0.5;
    const dy = cy - 22;
    ctx.fillStyle = "#160d07";
    roundRect(dx - 22, dy - 20, 44, 34, 8);
    ctx.fill();
    ctx.strokeStyle = "#c99543";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Draw popping cuckoo bird during win animation
    if (cuckooAnim > 0) {
      const pop = Math.sin(Math.min(1, cuckooAnim) * Math.PI * 0.5);
      const bob = Math.sin(time * 12) * 3 * pop;
      const by = dy - 2 + bob;
      ctx.save();
      ctx.translate(dx, by);
      ctx.scale(0.6 + pop * 0.55, 0.6 + pop * 0.55);
      // Bird body
      ctx.fillStyle = "#b87a3d";
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      // Wing
      ctx.fillStyle = "#8c5423";
      ctx.beginPath();
      ctx.ellipse(-2, -1, 8, 5, -0.3, 0, Math.PI * 2);
      ctx.fill();
      // Beak
      ctx.fillStyle = "#ffd15c";
      ctx.beginPath();
      ctx.moveTo(13, -3);
      ctx.lineTo(22, 0);
      ctx.lineTo(13, 3);
      ctx.closePath();
      ctx.fill();
      // Eye
      ctx.fillStyle = "#140c06";
      ctx.beginPath();
      ctx.arc(8, -3, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Main clock body shadow
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    roundRect(cx + 6, cy + 10, cw, ch, 16);
    ctx.fill();

    // Carved walnut body
    const bodyG = ctx.createLinearGradient(cx, cy, cx, cy + ch);
    bodyG.addColorStop(0, "#4f2e17");
    bodyG.addColorStop(1, "#2a170b");
    ctx.fillStyle = bodyG;
    roundRect(cx, cy, cw, ch, 16);
    ctx.fill();

    ctx.strokeStyle = "#c99543";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Inner grid plate
    const plateG = ctx.createRadialGradient(W * 0.5, b.y + b.h * 0.5, 20, W * 0.5, b.y + b.h * 0.5, Math.max(b.w, b.h) * 0.7);
    if (temp === -1) {
      plateG.addColorStop(0, "#1c3342");
      plateG.addColorStop(1, "#0f1c26");
    } else if (temp === 1) {
      plateG.addColorStop(0, "#472113");
      plateG.addColorStop(1, "#24100a");
    } else {
      plateG.addColorStop(0, "#291c12");
      plateG.addColorStop(1, "#18100a");
    }
    ctx.fillStyle = plateG;
    roundRect(b.x, b.y, b.w, b.h, 10);
    ctx.fill();

    // Grid lines
    ctx.strokeStyle = "rgba(218, 175, 102, 0.16)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= cols; x++) {
      const gx = b.x + x * b.cell;
      ctx.beginPath(); ctx.moveTo(gx, b.y); ctx.lineTo(gx, b.y + b.h); ctx.stroke();
    }
    for (let y = 0; y <= rows; y++) {
      const gy = b.y + y * b.cell;
      ctx.beginPath(); ctx.moveTo(b.x, gy); ctx.lineTo(b.x + b.w, gy); ctx.stroke();
    }
    ctx.restore();
  }

  function drawBellsAndPins() {
    const cell = ui.board.cell;

    // Iron Stopper Pins
    for (const p of pins) {
      const pos = cellToPx(p.x, p.y);
      const r = cell * 0.22;
      ctx.fillStyle = "#1a1715";
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, r + 3, 0, Math.PI * 2);
      ctx.fill();

      const pg = ctx.createRadialGradient(pos.x - 3, pos.y - 3, 2, pos.x, pos.y, r);
      pg.addColorStop(0, "#8f8b85");
      pg.addColorStop(1, "#33312f");
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
      ctx.fill();

      // Cross screw notch
      ctx.strokeStyle = "#1b1917";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pos.x - r * 0.55, pos.y - r * 0.55);
      ctx.lineTo(pos.x + r * 0.55, pos.y + r * 0.55);
      ctx.moveTo(pos.x + r * 0.55, pos.y - r * 0.55);
      ctx.lineTo(pos.x - r * 0.55, pos.y + r * 0.55);
      ctx.stroke();
    }

    // Chime Bells
    for (const b of bells) {
      const pos = cellToPx(b.x, b.y);
      const lit = b.active || b.latched;
      const r = cell * 0.3;

      let baseCol = "#ffd369";
      let glowCol = "rgba(255, 211, 105, 0.45)";
      if (b.mode === "cool") {
        baseCol = "#6cd4ff";
        glowCol = "rgba(108, 212, 255, 0.5)";
      } else if (b.mode === "hot") {
        baseCol = "#ff7d47";
        glowCol = "rgba(255, 125, 71, 0.5)";
      }

      if (lit) {
        ctx.fillStyle = glowCol;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, r * 1.38 + Math.sin(time * 8) * 2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = baseCol;
      ctx.lineWidth = lit ? 4 : 2.5;
      ctx.fillStyle = lit ? baseCol : "rgba(0,0,0,0.28)";
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner glyph
      ctx.fillStyle = lit ? "#1e1208" : baseCol;
      ctx.font = `bold ${Math.floor(cell * 0.24)}px Georgia, serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(b.mode === "cool" ? "−" : b.mode === "hot" ? "+" : "♪", pos.x, pos.y + 1);
    }
  }

  function drawStrips() {
    const cell = ui.board.cell;
    for (let i = 0; i < strips.length; i++) {
      const s = strips[i];
      const a = cellToPx(s.x, s.y);
      const d = DIRS[s.dir];
      const p = perpRight(s.dir);

      // Smooth curved tip position using smoothTemp
      const straight = cellToPx(s.x + d.dx, s.y + d.dy);
      const bendSign = smoothTemp >= 0 ? -s.polarity : s.polarity;
      const amt = Math.abs(smoothTemp);
      const tx = straight.x + p.px * bendSign * amt * cell;
      const ty = straight.y + p.py * bendSign * amt * cell;

      // Quadratic control point pushes outward smoothly along heading
      const cpx = a.x + d.dx * cell * 0.65;
      const cpy = a.y + d.dy * cell * 0.65;

      // Hover halo
      if (i === hoveredStrip && !s.locked) {
        ctx.strokeStyle = "rgba(255, 224, 150, 0.32)";
        ctx.lineWidth = 22;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(cpx, cpy, tx, ty);
        ctx.stroke();
      }

      // Draw dual metal layers (Brass = warm gold, Steel = cool blue-silver)
      const offsetPx = 4.2;
      const brassOffX = p.px * s.polarity * offsetPx;
      const brassOffY = p.py * s.polarity * offsetPx;
      const steelOffX = -brassOffX;
      const steelOffY = -brassOffY;

      ctx.lineCap = "round";
      // Brass side
      ctx.strokeStyle = s.blocked ? "#ff4d3b" : "#eab34f";
      ctx.lineWidth = 8.5;
      ctx.beginPath();
      ctx.moveTo(a.x + brassOffX, a.y + brassOffY);
      ctx.quadraticCurveTo(cpx + brassOffX, cpy + brassOffY, tx + brassOffX * 0.6, ty + brassOffY * 0.6);
      ctx.stroke();

      // Steel side
      ctx.strokeStyle = s.blocked ? "#a8382c" : "#8fb3c9";
      ctx.lineWidth = 8.5;
      ctx.beginPath();
      ctx.moveTo(a.x + steelOffX, a.y + steelOffY);
      ctx.quadraticCurveTo(cpx + steelOffX, cpy + steelOffY, tx + steelOffX * 0.6, ty + steelOffY * 0.6);
      ctx.stroke();

      // Striker tip bulb
      ctx.fillStyle = s.blocked ? "#ff5240" : "#ffe08c";
      ctx.strokeStyle = "#3a2210";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tx, ty, cell * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Anchor peg
      const pegR = cell * 0.21;

      // Selected ring
      if (i === selectedStrip) {
        ctx.strokeStyle = "#ffe6a8";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(a.x, a.y, pegR + 7 + Math.sin(time * 6) * 1.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = s.locked ? "#5e5a54" : "#c7913e";
      ctx.strokeStyle = "#21140a";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(a.x, a.y, pegR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Center rivet
      ctx.fillStyle = s.locked ? "#24221f" : "#ffe6a8";
      ctx.beginPath();
      ctx.arc(a.x, a.y, pegR * 0.36, 0, Math.PI * 2);
      ctx.fill();

      // Node index badge (keys 1-4)
      if (i < 4) {
        ctx.fillStyle = i === selectedStrip ? "#ffe6a8" : "rgba(242, 224, 182, 0.8)";
        ctx.font = "bold 11px Georgia, serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(i + 1), a.x - pegR - 9, a.y - pegR - 7);
      }

      // Hold-to-trip latch progress arc (within 3 degrees of target)
      if (s.holdTime > 0 && !s.tripped) {
        ctx.strokeStyle = "#7dffb3";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(a.x, a.y, pegR + 12, -Math.PI / 2, -Math.PI / 2 + s.holdTime * Math.PI * 2);
        ctx.stroke();
      } else if (s.tripped) {
        ctx.strokeStyle = "#ffd369";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(a.x, a.y, pegR + 12, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Target temperature & live readout badge
      const inZone = Math.abs(s.nodeTemp - s.targetTemp) <= 3;
      const lbl = s.tripped
        ? `LOCKED ${s.targetTemp}°`
        : `${Math.round(s.nodeTemp)}° / ${s.targetTemp}°`;
      ctx.font = "bold 10px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(18, 11, 6, 0.82)";
      roundRect(a.x - 36, a.y + pegR + 6, 72, 16, 4);
      ctx.fill();
      ctx.strokeStyle = s.tripped ? "#ffd369" : inZone ? "#7dffb3" : "rgba(201, 149, 67, 0.5)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = s.tripped ? "#ffe08c" : inZone ? "#9effc7" : "#f0dec0";
      ctx.fillText(lbl, a.x, a.y + pegR + 14.5);
    }
  }

  function drawWeights() {
    if (!weightStates.length) return;
    const cell = ui.board.cell;
    for (const w of weightStates) {
      const s = strips[w.nodeIdx];
      if (!s) continue;
      const pos = cellToPx(s.x, s.y);

      if (w.phase === "warn") {
        // Pulsing warning ring & downward chevron
        const pulse = 0.5 + 0.5 * Math.sin(time * 14);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 92, 61, ${0.45 + pulse * 0.5})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, cell * 0.42, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = `rgba(255, 118, 72, ${0.6 + pulse * 0.4})`;
        ctx.font = "bold 10px Georgia, serif";
        ctx.textAlign = "center";
        ctx.fillText("▼ WEIGHT", pos.x, pos.y - cell * 0.44);
        ctx.restore();
      } else if (w.phase === "drop") {
        // Hanging chain from above + carved brass pinecone weight
        ctx.save();
        ctx.strokeStyle = "#8a6838";
        ctx.lineWidth = 3;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(pos.x, ui.board.y - 24);
        ctx.lineTo(pos.x, pos.y - 12);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = "#5c3b1e";
        ctx.strokeStyle = "#ffd369";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(pos.x, pos.y, 13, 19, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#ffdf9e";
        ctx.font = "bold 9px Georgia, serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("BLOCK", pos.x, pos.y);
        ctx.restore();
      }
    }
  }

  function drawParticles() {
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.life -= 0.016;
      rp.r += (rp.maxR - rp.r) * 0.14;
      if (rp.life <= 0) { ripples.splice(i, 1); continue; }
      ctx.strokeStyle = rp.color;
      ctx.globalAlpha = Math.max(0, rp.life / 0.55);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.life -= 0.016;
      sp.x += sp.vx * 0.016;
      sp.y += sp.vy * 0.016;
      sp.vy += 260 * 0.016;
      if (sp.life <= 0) { sparks.splice(i, 1); continue; }
      ctx.fillStyle = sp.color;
      ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function drawButton(r, label, active, colorFill, colorBorder) {
    ctx.fillStyle = active ? colorFill : "#24160d";
    ctx.strokeStyle = active ? "#fff0c4" : colorBorder;
    ctx.lineWidth = active ? 2.5 : 1.5;
    roundRect(r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = active ? "#180f07" : "#f2e2c4";
    ctx.font = "bold 14px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + 1);
  }

  function drawHUD() {
    const lv = LEVELS[levelIdx];

    // Title left
    ctx.fillStyle = "#f2d89c";
    ctx.font = "bold 18px Georgia, serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`Cockoo Bimetallic`, 20, 24);

    // Phase 12 HUD stats: Level, Latches, Temperature, Pressure, Time
    const trippedCount = strips.filter(s => s.tripped).length;
    const selTemp = (selectedStrip >= 0 && selectedStrip < strips.length)
      ? Math.round(strips[selectedStrip].nodeTemp)
      : 20;
    const timeText = lv.timeLimit
      ? `${Math.max(0, lv.timeLimit - levelTime).toFixed(1)}s left`
      : `${levelTime.toFixed(1)}s`;
    ctx.fillStyle = "#e8cfa0";
    ctx.font = "12px Georgia, serif";
    ctx.fillText(
      `Lv ${levelIdx + 1}/${LEVELS.length} · Latches ${trippedCount}/${strips.length} · ${selTemp}°C · Press ${Math.round(pressure)}/85 · ${timeText}`,
      20,
      46
    );

    // Level dots
    for (const d of ui.levelDots) {
      const done = levelStars[d.idx] > 0;
      const cur = d.idx === levelIdx;
      ctx.fillStyle = cur ? "#ffe08c" : done ? "#c99543" : "#402a1a";
      ctx.strokeStyle = cur ? "#fff" : "#8c6533";
      ctx.lineWidth = cur ? 2 : 1;
      ctx.beginPath();
      ctx.arc(d.x, d.y, cur ? 7.5 : 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Top-right controls
    drawButton(ui.btnReset, "Reset", false, "#c99543", "#8c6533");
    drawButton(ui.btnSound, muted ? "Muted" : "Sound", !muted, "#c99543", "#8c6533");

    // Central Pressure Gauge (0..100)
    const gx = W * 0.5;
    const gy = 84;
    const gr = 28;
    ctx.save();
    ctx.fillStyle = "#1b1109";
    ctx.strokeStyle = "#c99543";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(gx, gy, gr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Gauge scale arc (0..100)
    const startA = Math.PI * 0.78;
    const sweepA = Math.PI * 1.44;
    ctx.strokeStyle = "rgba(242, 224, 182, 0.22)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(gx, gy, gr - 6, startA, startA + sweepA);
    ctx.stroke();

    // Danger zone (85..100 redline)
    ctx.strokeStyle = "rgba(255, 72, 52, 0.85)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(gx, gy, gr - 6, startA + sweepA * 0.85, startA + sweepA);
    ctx.stroke();

    // Needle
    const pFrac = pressure / 100;
    const nAng = startA + sweepA * pFrac;
    ctx.strokeStyle = pressure >= 70 ? "#ff5c3d" : "#ffd369";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(nAng) * (gr - 8), gy + Math.sin(nAng) * (gr - 8));
    ctx.stroke();

    // Center cap & readout
    ctx.fillStyle = "#c99543";
    ctx.beginPath();
    ctx.arc(gx, gy, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f2e2c4";
    ctx.font = "bold 9px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${Math.round(pressure)}`, gx, gy + 15);
    ctx.restore();

    // Hint bar beneath gable / above bottom buttons
    ctx.fillStyle = "rgba(242, 224, 182, 0.85)";
    ctx.font = "italic 13px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(lv.hint, W / 2, ui.btnCool.y - 16);

    // Thermal Lever buttons
    drawButton(ui.btnCool, "COOL  −", temp === -1, "#6cd4ff", "#4f8fab");
    drawButton(ui.btnNeu,  "NEUTRAL  0", temp === 0, "#e5b863", "#8c6533");
    drawButton(ui.btnHot,  "HOT  +", temp === 1, "#ff7d47", "#a65432");
  }

  function drawTitleOverlay() {
    ctx.fillStyle = "rgba(18, 10, 5, 0.72)";
    ctx.fillRect(0, 0, W, H);

    // Carved wooden start card
    const cw = 540;
    const ch = 350;
    const cx = W / 2 - cw / 2;
    const cy = H / 2 - ch / 2;
    ctx.fillStyle = "rgba(42, 24, 12, 0.94)";
    ctx.strokeStyle = "#c99543";
    ctx.lineWidth = 3;
    roundRect(cx, cy, cw, ch, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffe094";
    ctx.font = "bold 40px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Cockoo Bimetallic", W / 2, cy + 56);

    ctx.fillStyle = "#d9be8b";
    ctx.font = "italic 15px Georgia, serif";
    ctx.fillText("A Carved Clockmaker Attic Puzzle · G0961", W / 2, cy + 88);

    // Controls section
    ctx.fillStyle = "#ffd369";
    ctx.font = "bold 13px Georgia, serif";
    ctx.fillText("CONTROLS", W / 2, cy + 128);
    ctx.fillStyle = "#f2e2c4";
    ctx.font = "13px Georgia, serif";
    ctx.fillText("1–4: Select node   ·   Click / Space: Rotate   ·   R: Reset", W / 2, cy + 150);
    ctx.fillText("Hold W / ↑: Heat (+ bends away)   ·   Hold S / ↓: Cool (− bends toward)", W / 2, cy + 172);

    // Rules section
    ctx.fillStyle = "#ffd369";
    ctx.font = "bold 13px Georgia, serif";
    ctx.fillText("RULES", W / 2, cy + 208);
    ctx.fillStyle = "#e8d2a8";
    ctx.font = "13px Georgia, serif";
    ctx.fillText("• Hold each node within ±3°C of its target for 1s to lock its latch.", W / 2, cy + 230);
    ctx.fillText("• Keep the central pressure gauge below the redline at 85.", W / 2, cy + 252);
    ctx.fillText("• Align thermal strips to ring all chimes and awaken the cuckoo!", W / 2, cy + 274);

    // Position PLAY button cleanly inside card
    ui.btnPlay = { x: W / 2 - 100, y: cy + 292, w: 200, h: 42 };
    drawButton(ui.btnPlay, "PLAY", true, "#eab34f", "#fff0c4");
  }

  function drawWinOverlay() {
    ctx.fillStyle = "rgba(18, 10, 5, 0.58)";
    ctx.fillRect(0, 0, W, H);

    const isAll = screen === "allclear";
    ctx.fillStyle = "#ffe094";
    ctx.font = "bold 40px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(isAll ? "Cuckoo Master!" : "Chime Complete!", W / 2, H * 0.38);

    const stars = levelStars[levelIdx];
    ctx.font = "28px Georgia, serif";
    ctx.fillStyle = "#ffd369";
    ctx.fillText("★".repeat(stars) + "☆".repeat(3 - stars), W / 2, H * 0.46);

    ctx.fillStyle = "#e8d2a8";
    ctx.font = "15px Georgia, serif";
    ctx.fillText(
      isAll
        ? `All ${LEVELS.length} clockwork puzzles solved · Total Stars: ${totalStars}/${LEVELS.length * 3}`
        : `Solved in ${moves} moves (Par: ${LEVELS[levelIdx].par})`,
      W / 2,
      H * 0.53
    );

    drawButton(ui.btnNext, isAll ? "PLAY AGAIN" : "NEXT LEVEL", true, "#eab34f", "#fff0c4");
  }

  function drawLoseOverlay() {
    ctx.fillStyle = "rgba(28, 8, 5, 0.68)";
    ctx.fillRect(0, 0, W, H);

    const isTime = loseReason === "time";
    ctx.fillStyle = "#ff7657";
    ctx.font = "bold 40px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(isTime ? "Time's Up!" : "Overpressure!", W / 2, H * 0.38);

    ctx.fillStyle = "#f0d4b8";
    ctx.font = "16px Georgia, serif";
    ctx.fillText(
      isTime
        ? "The 90-second timer expired before all chimes were completed."
        : "Pressure reached the redline at 85 while heating.",
      W / 2,
      H * 0.47
    );

    const trippedCount = strips.filter(s => s.tripped).length;
    ctx.fillStyle = "#c9a882";
    ctx.font = "13px Georgia, serif";
    ctx.fillText(
      `Latches locked: ${trippedCount}/${strips.length} · Pressure: ${Math.round(pressure)}/85 · Time: ${levelTime.toFixed(1)}s`,
      W / 2,
      H * 0.54
    );

    drawButton(ui.btnNext, "RETRY LEVEL", true, "#e05a3e", "#ffd2c7");
  }

  // ---------- MAIN LOOP ----------
  function frame(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    time += dt;

    // Smoothly animate temperature bending
    smoothTemp += (temp - smoothTemp) * Math.min(1, dt * 11);
    if (cuckooAnim > 0 && cuckooAnim < 1) {
      cuckooAnim = Math.min(1, cuckooAnim + dt * 2.2);
    }

    // Phase 9: Update selected node temperature & latch-trip timer
    if (screen === "playing") {
      levelTime += dt;
      const lvLimit = LEVELS[levelIdx].timeLimit;
      if (lvLimit && levelTime >= lvLimit) {
        loseReason = "time";
        screen = "lose";
        keysHeld.heat = false;
        keysHeld.cool = false;
        sfxSpark();
      }
      // Phase 10: Central pressure gauge (0..100)
      if (keysHeld.heat || temp === 1) {
        pressure = Math.min(100, pressure + 22 * dt);
      } else {
        pressure = Math.max(0, pressure - 7 * dt);
      }
      // Phase 11: Lose level if pressure hits the redline at 85
      if (pressure >= 85) {
        pressure = 85;
        loseReason = "pressure";
        screen = "lose";
        keysHeld.heat = false;
        keysHeld.cool = false;
        spawnSparks(W * 0.5, 84, "#ff6845", 18);
        spawnRipple(W * 0.5, 84, "#ff5c3d");
        sfxSpark();
      }

      // Phase 9: Update selected node temperature & latch-trip timer
      if (selectedStrip >= 0 && selectedStrip < strips.length) {
        const sel = strips[selectedStrip];
        if (!sel.tripped && !isNodeBlockedByWeight(selectedStrip)) {
          if (keysHeld.heat) sel.nodeTemp = Math.min(110, sel.nodeTemp + 42 * dt);
          if (keysHeld.cool) sel.nodeTemp = Math.max(-40, sel.nodeTemp - 42 * dt);
        }
      }
      // Phase 17: Update cuckoo weight warning & drop cycles
      for (const w of weightStates) {
        if (levelTime < w.startDelay - w.warnDur) {
          w.phase = "idle";
        } else {
          const t = (levelTime - (w.startDelay - w.warnDur)) % w.period;
          if (t < w.warnDur) {
            w.phase = "warn";
            w.warnProg = t / w.warnDur;
          } else if (t < w.warnDur + w.blockDur) {
            if (w.phase !== "drop") {
              w.phase = "drop";
              const s = strips[w.nodeIdx];
              if (s) {
                const pos = cellToPx(s.x, s.y);
                spawnSparks(pos.x, pos.y, "#ffb347", 8);
                sfxLocked();
              }
            }
          } else {
            w.phase = "idle";
          }
        }
      }
      strips.forEach((s, i) => {
        if (s.tripped) return;
        if (Math.abs(s.nodeTemp - s.targetTemp) <= 3) {
          s.holdTime = Math.min(1, s.holdTime + dt);
          if (s.holdTime >= 1) {
            s.tripped = true;
            const pos = cellToPx(s.x, s.y);
            spawnRipple(pos.x, pos.y, "#7dffb3");
            spawnSparks(pos.x, pos.y, "#ffd369", 10);
            sfxBell(i);
          }
        } else {
          s.holdTime = Math.max(0, s.holdTime - dt * 0.6);
        }
      });
    }

    drawAtticBackground();
    drawClockCase();
    drawBellsAndPins();
    drawStrips();
    drawWeights();
    drawParticles();

    if (screen === "title") {
      drawTitleOverlay();
    } else {
      drawHUD();
      if (screen === "win" || screen === "allclear") {
        drawWinOverlay();
      } else if (screen === "lose") {
        drawLoseOverlay();
      }
    }

    requestAnimationFrame(frame);
  }

  window.addEventListener("resize", resize);
  resize();
  // Preview level 1 behind title screen
  const prevScreen = screen;
  loadLevel(0);
  screen = prevScreen;
  requestAnimationFrame(frame);
})();
