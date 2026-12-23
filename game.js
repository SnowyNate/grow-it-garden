/* =====================================================================
   GROW IT! GARDEN — Hydroponics Simulator (game.js)
   Features:
   - Live Midday Shop (0.25x slow-mo timer + +25% to 2x dynamic markup)
   - 1-day quota leniency per run with auto-paid missed-quota debt
   - Smooth scrolling status ticker + mobile tabbed bottom nav
   - No emergency refills (shop-only resupply)
   - Secret Admin Test Console (click top-left lemon icon 3x, then hold)
   ===================================================================== */

(() => {
  'use strict';

  /* -------------------------------------------------------------------
     CONSTANTS & GAME DATA
     ------------------------------------------------------------------- */
  const DAY_DURATION = 60; // seconds per day
  const MIDDAY_SLOW_SCALE = 0.25; // shop slow-mo multiplier
  const STORAGE_KEY = 'growItGardenBest_v2';
  const LIGHT_NAMES = ['Low', 'Med', 'High'];
  const LIGHT_CLASSES = ['light-low', 'light-med', 'light-high'];

  const CROPS = {
    lettuce: {
      id: 'lettuce',
      name: 'Lettuce',
      key: '1',
      swatch: '#8ed968',
      accent: '#59a637',
      seedPrice: 4,
      seedPack: 4,
      payout: 14,
      growTime: 22,
      boltTime: 15,
      ph: [5.5, 6.5],
      ec: [0.8, 1.4],
      light: 0, // Low
      boltsFastInHigh: true,
      note: 'Bolts fast in High light!'
    },
    spinach: {
      id: 'spinach',
      name: 'Spinach',
      key: '2',
      swatch: '#3b8c52',
      accent: '#235e33',
      seedPrice: 5,
      seedPack: 4,
      payout: 18,
      growTime: 26,
      boltTime: 14,
      ph: [6.0, 7.0],
      ec: [1.5, 2.2],
      light: 1, // Med
      boltsFastInHigh: true,
      note: 'Bolts fast in High light!'
    },
    basil: {
      id: 'basil',
      name: 'Basil',
      key: '3',
      swatch: '#62bd4c',
      accent: '#398026',
      seedPrice: 7,
      seedPack: 3,
      payout: 24,
      growTime: 28,
      boltTime: 18,
      ph: [5.5, 6.5],
      ec: [1.0, 1.6],
      light: 2, // High
      boltsFastInHigh: false,
      note: 'Loves bright LEDs.'
    },
    strawberry: {
      id: 'strawberry',
      name: 'Strawberry',
      key: '4',
      swatch: '#e34e49',
      accent: '#9c2420',
      seedPrice: 10,
      seedPack: 3,
      payout: 34,
      growTime: 34,
      boltTime: 16,
      ph: [5.5, 6.2],
      ec: [1.4, 2.0],
      light: 2, // High
      boltsFastInHigh: false,
      note: 'Sweet high-margin berries.'
    },
    pepper: {
      id: 'pepper',
      name: 'Pepper',
      key: '5',
      swatch: '#f29a2e',
      accent: '#b55e12',
      seedPrice: 12,
      seedPack: 2,
      payout: 42,
      growTime: 38,
      boltTime: 18,
      ph: [6.0, 6.5],
      ec: [2.0, 2.8],
      light: 2, // High
      boltsFastInHigh: false,
      note: 'Heavy feeder, top payout.'
    }
  };
  const CROP_ORDER = ['lettuce', 'spinach', 'basil', 'strawberry', 'pepper'];

  const BAYS_DEF = {
    tabletop: {
      id: 'tabletop',
      name: 'Tabletop',
      trait: '4 slots • Steady',
      unlockCost: 0,
      slots: 4,
      growthMult: 1.0,
      payoutMult: 1.0,
      driftMult: 0.85,
      clogWeight: 0.6,
      desc: 'Forgiving starter hydro bench.'
    },
    dwc: {
      id: 'dwc',
      name: 'DWC Bay',
      trait: '4 slots • +20% spd',
      unlockCost: 90,
      slots: 4,
      growthMult: 1.2,
      payoutMult: 1.0,
      driftMult: 1.0,
      clogWeight: 0.9,
      desc: 'Deep water culture with air stones. Roots grow 20% faster.'
    },
    nft: {
      id: 'nft',
      name: 'NFT Bay',
      trait: '5 slots • +10% spd',
      unlockCost: 150,
      slots: 5,
      growthMult: 1.1,
      payoutMult: 1.0,
      driftMult: 1.18,
      clogWeight: 1.35,
      desc: '5-pot angled channel. High yield, slight drift & clog risk.'
    },
    wall: {
      id: 'wall',
      name: 'Wall Garden',
      trait: '6 slots • +15% $',
      unlockCost: 240,
      slots: 6,
      growthMult: 1.05,
      payoutMult: 1.15,
      driftMult: 1.05,
      clogWeight: 1.1,
      desc: '6-slot vertical tower. Harvests sell for +15%!'
    }
  };
  const BAY_ORDER = ['tabletop', 'dwc', 'nft', 'wall'];

  const SUPPLIES_DEF = [
    { id: 'phDown',    name: 'pH Down',       color: '#a369d6', pack: 5, basePrice: 6,  desc: 'Lowers bay pH by 0.5 per dose.' },
    { id: 'phUp',      name: 'pH Up',         color: '#d97ba8', pack: 5, basePrice: 6,  desc: 'Raises bay pH by 0.5 per dose.' },
    { id: 'water',     name: 'Fresh Water',   color: '#58b6e0', pack: 5, basePrice: 5,  desc: 'Dilutes EC by 0.4 per pour.' },
    { id: 'nutrients', name: 'Nutrients A+B', color: '#e8a838', pack: 5, basePrice: 8,  desc: 'Raises EC by 0.4 per scoop.' },
    { id: 'h2o2',      name: 'H₂O₂ Tonic',    color: '#70e0b8', pack: 3, basePrice: 10, desc: 'Cures Root Rot or clears Algae instantly.' }
  ];

  const UPGRADES_DEF = [
    { id: 'battery', name: 'Backup Battery',  max: 1, basePrice: 85,  step: 0,  desc: 'Keeps bays powered during Wall Breaker outages.' },
    { id: 'dosing',  name: 'Auto-Doser',      max: 2, basePrice: 110, step: 75, desc: 'Slows pH & EC drift by 30% per level.' },
    { id: 'leds',    name: 'Full-Spec LEDs',  max: 2, basePrice: 95,  step: 65, desc: 'Boosts crop growth speed by +18% per level.' },
    { id: 'market',  name: 'Farmers Market',  max: 2, basePrice: 120, step: 80, desc: 'Increases all harvest payouts by +15% per level.' },
    { id: 'uv',      name: 'UV Sterilizer',   max: 2, basePrice: 105, step: 70, desc: 'Reduces hazard spawn rate by 35% per level.' }
  ];

  /* -------------------------------------------------------------------
     AUDIO (tiny cozy Web Audio synth)
     ------------------------------------------------------------------- */
  let audioCtx = null;
  function ensureAudio() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      } catch (_) {}
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  function playTone(freq, dur = 0.08, type = 'square', gainVal = 0.045, slideTo = null) {
    if (state.muted || !audioCtx) return;
    try {
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    } catch (_) {}
  }

  const sfx = {
    click:   () => playTone(520, 0.04, 'triangle', 0.04, 620),
    plant:   () => playTone(320, 0.07, 'triangle', 0.05, 480),
    dose:    () => playTone(440, 0.09, 'sine', 0.045, 360),
    harvest: () => {
      playTone(523, 0.07, 'triangle', 0.06);
      setTimeout(() => playTone(659, 0.08, 'triangle', 0.06), 60);
      setTimeout(() => playTone(784, 0.12, 'triangle', 0.055), 120);
    },
    buy:     () => {
      playTone(587, 0.06, 'square', 0.035);
      setTimeout(() => playTone(880, 0.1, 'triangle', 0.05), 55);
    },
    hazard:  () => playTone(210, 0.22, 'sawtooth', 0.04, 130),
    fix:     () => {
      playTone(392, 0.06, 'triangle', 0.05);
      setTimeout(() => playTone(587, 0.1, 'triangle', 0.05), 65);
    },
    dayWin:  () => {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => playTone(f, 0.13, 'triangle', 0.055), i * 85));
    },
    grace:   () => {
      [392, 349, 311, 349].forEach((f, i) => setTimeout(() => playTone(f, 0.14, 'sawtooth', 0.03), i * 110));
    },
    lose:    () => {
      [330, 294, 247, 196].forEach((f, i) => setTimeout(() => playTone(f, 0.22, 'sawtooth', 0.035), i * 140));
    },
    admin:   () => {
      [440, 554, 659, 880].forEach((f, i) => setTimeout(() => playTone(f, 0.08, 'square', 0.03), i * 45));
    }
  };

  /* -------------------------------------------------------------------
     STATE
     ------------------------------------------------------------------- */
  let state = createInitialState(true, false, false);
  let bestStats = loadBest();
  let shopTab = 'supplies';
  let adminOpen = false;
  let lastFrameTs = 0;
  let animClock = 0;
  let uiTickAccum = 0;
  let lastTickerMsg = '';
  let bayDomMap = {}; // bayId -> cached DOM references

  function createEmptySlot() {
    return {
      cropId: null,
      progress: 0,      // 0..1 (1 = ripe)
      boltTimer: 0,     // seconds past ripe before overgrown/dead
      stage: 'empty',   // empty | seed | seedling | growing | ripe | overgrown | dead
      health: 100       // 0..100
    };
  }

  function createBay(def) {
    const slots = Array.from({ length: def.slots }, () => createEmptySlot());
    return {
      id: def.id,
      unlocked: def.id === 'tabletop',
      ph: 6.0,
      ec: 1.2,
      light: 0, // 0 Low, 1 Med, 2 High
      algae: false,
      scrubHits: 0,
      rootRot: false,
      clogged: false,
      flushHits: 0,
      slots
    };
  }

  function getQuotaForDay(day) {
    const d = Math.max(1, day);
    return 45 + 30 * (d - 1) + 5 * (d - 1) * (d - 2);
  }

  function createInitialState(challengesEnabled, proMode, muted) {
    const bays = {};
    for (const id of BAY_ORDER) bays[id] = createBay(BAYS_DEF[id]);
    return {
      mode: 'title', // title | playing | shop-live | shop-between | paused | gameover
      day: 1,
      timeLeft: DAY_DURATION,
      freezeTime: false,
      cash: 20,
      dayRevenue: 0,
      dayQuota: getQuotaForDay(1),
      dayDebtStart: 0,    // missed quota carried into current day
      quotaDebt: 0,       // remaining unpaid portion of dayDebtStart
      leniencyLeft: 1,    // 1-day leniency per run
      lastDayResult: null,
      totalHarvests: 0,
      totalRevenue: 0,
      challengesEnabled,
      proMode,
      muted,
      powerOn: true,
      hazardCooldown: 14,
      selectedSeed: 'lettuce',
      selectedBay: 'tabletop',
      supplies: {
        phDown: 6,
        phUp: 6,
        water: 6,
        nutrients: 6,
        h2o2: 2
      },
      seeds: {
        lettuce: 6,
        spinach: 2,
        basil: 0,
        strawberry: 0,
        pepper: 0
      },
      upgrades: {
        battery: 0,
        dosing: 0,
        leds: 0,
        market: 0,
        uv: 0
      },
      bays
    };
  }

  function loadBest() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          bestDay: Number(parsed.bestDay) || 0,
          bestHarvests: Number(parsed.bestHarvests) || 0,
          bestRevenue: Number(parsed.bestRevenue) || 0
        };
      }
    } catch (_) {}
    return { bestDay: 0, bestHarvests: 0, bestRevenue: 0 };
  }

  function saveBest() {
    const survived = Math.max(0, state.mode === 'gameover' ? state.day - 1 : state.day);
    let changed = false;
    if (survived > bestStats.bestDay) { bestStats.bestDay = survived; changed = true; }
    if (state.totalHarvests > bestStats.bestHarvests) { bestStats.bestHarvests = state.totalHarvests; changed = true; }
    if (state.totalRevenue > bestStats.bestRevenue) { bestStats.bestRevenue = state.totalRevenue; changed = true; }
    if (changed) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(bestStats)); } catch (_) {}
    }
    updateBestDisplay();
  }

  /* -------------------------------------------------------------------
     DOM HELPERS
     ------------------------------------------------------------------- */
  const $ = (id) => document.getElementById(id);

  function fmtMoney(n) {
    return `$${Math.max(0, Math.round(n))}`;
  }

  function fmtClock(sec) {
    const clamped = Math.max(0, Math.ceil(sec));
    const m = Math.floor(clamped / 60);
    const s = clamped % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  /* Markup multiplier: +25% on Day 1 scaling smoothly to 2.0x on Day 7+ */
  function getMiddayMarkupMultiplier() {
    return Math.min(2.0, 1.25 + Math.max(0, state.day - 1) * 0.125);
  }

  function isLiveShop() {
    return state.mode === 'shop-live';
  }

  function getEffectivePrice(basePrice) {
    if (isLiveShop()) {
      return Math.ceil(basePrice * getMiddayMarkupMultiplier());
    }
    return basePrice;
  }

  function getMarkupPercentText() {
    const pct = Math.round((getMiddayMarkupMultiplier() - 1) * 100);
    return `+${pct}%`;
  }

  function getSlotPositions(bayId) {
    if (bayId === 'nft') {
      return [
        { x: 0.12, y: 0.45, w: 0.15, h: 0.46 },
        { x: 0.29, y: 0.48, w: 0.15, h: 0.46 },
        { x: 0.46, y: 0.51, w: 0.15, h: 0.46 },
        { x: 0.63, y: 0.54, w: 0.15, h: 0.46 },
        { x: 0.80, y: 0.57, w: 0.15, h: 0.46 }
      ];
    }
    if (bayId === 'wall') {
      return [
        { x: 0.22, y: 0.34, w: 0.20, h: 0.38 },
        { x: 0.50, y: 0.34, w: 0.20, h: 0.38 },
        { x: 0.78, y: 0.34, w: 0.20, h: 0.38 },
        { x: 0.22, y: 0.74, w: 0.20, h: 0.38 },
        { x: 0.50, y: 0.74, w: 0.20, h: 0.38 },
        { x: 0.78, y: 0.74, w: 0.20, h: 0.38 }
      ];
    }
    // tabletop & dwc (4 slots)
    return [
      { x: 0.16, y: 0.56, w: 0.19, h: 0.54 },
      { x: 0.39, y: 0.56, w: 0.19, h: 0.54 },
      { x: 0.62, y: 0.56, w: 0.19, h: 0.54 },
      { x: 0.84, y: 0.56, w: 0.19, h: 0.54 }
    ];
  }

  /* Floating text popups */
  function spawnPopup(text, clientX, clientY, variant = '') {
    const layer = $('popup-layer');
    if (!layer) return;
    const el = document.createElement('div');
    el.className = `float-pop ${variant}`.trim();
    el.textContent = text;
    el.style.left = `${clientX}px`;
    el.style.top = `${clientY}px`;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }

  function spawnPopupAtEl(text, el, variant = '') {
    if (!el) return;
    const r = el.getBoundingClientRect();
    spawnPopup(text, r.left + r.width / 2, r.top + r.height * 0.3, variant);
  }

  /* Smooth scrolling ticker */
  function setTicker(message, forceRestart = false) {
    const el = $('ticker-text');
    const vp = $('ticker-viewport');
    if (!el || !vp) return;
    if (!forceRestart && message === lastTickerMsg) return;
    lastTickerMsg = message;
    el.classList.remove('scrolling');
    el.textContent = message;
    requestAnimationFrame(() => updateTickerScroll());
  }

  function updateTickerScroll() {
    const el = $('ticker-text');
    const vp = $('ticker-viewport');
    if (!el || !vp) return;
    el.classList.remove('scrolling');
    el.style.removeProperty('--ticker-shift');
    el.style.removeProperty('--ticker-dur');

    const overflow = el.scrollWidth - vp.clientWidth;
    if (overflow > 6) {
      const shift = -(overflow + 24);
      const dur = Math.max(7.5, overflow / 46 + 4.5);
      el.style.setProperty('--ticker-shift', `${shift}px`);
      el.style.setProperty('--ticker-dur', `${dur.toFixed(2)}s`);
      void el.offsetWidth; // trigger clean restart
      el.classList.add('scrolling');
    }
  }

  /* -------------------------------------------------------------------
     SIMULATION LOGIC
     ------------------------------------------------------------------- */
  function updateDebtFromRevenue() {
    if (state.dayDebtStart <= 0) {
      state.quotaDebt = 0;
      return 0;
    }
    const prevDebt = state.quotaDebt;
    const excess = Math.max(0, state.dayRevenue - state.dayQuota);
    const paid = Math.min(state.dayDebtStart, excess);
    state.quotaDebt = Math.max(0, state.dayDebtStart - paid);
    return Math.max(0, prevDebt - state.quotaDebt);
  }

  function isBayPowered() {
    return state.powerOn || state.upgrades.battery > 0;
  }

  function getBayIdealRanges(bay) {
    const active = bay.slots.filter((s) => s.cropId && s.stage !== 'dead');
    if (active.length === 0) {
      return { phMin: 5.5, phMax: 6.5, phConflict: false, ecMin: 1.0, ecMax: 1.8, ecConflict: false };
    }
    let loPh = -Infinity, hiPh = Infinity, rawLoPh = Infinity, rawHiPh = -Infinity;
    let loEc = -Infinity, hiEc = Infinity, rawLoEc = Infinity, rawHiEc = -Infinity;
    for (const s of active) {
      const c = CROPS[s.cropId];
      loPh = Math.max(loPh, c.ph[0]);
      hiPh = Math.min(hiPh, c.ph[1]);
      rawLoPh = Math.min(rawLoPh, c.ph[0]);
      rawHiPh = Math.max(rawHiPh, c.ph[1]);

      loEc = Math.max(loEc, c.ec[0]);
      hiEc = Math.min(hiEc, c.ec[1]);
      rawLoEc = Math.min(rawLoEc, c.ec[0]);
      rawHiEc = Math.max(rawHiEc, c.ec[1]);
    }
    return {
      phMin: loPh <= hiPh ? loPh : rawLoPh,
      phMax: loPh <= hiPh ? hiPh : rawHiPh,
      phConflict: loPh > hiPh,
      ecMin: loEc <= hiEc ? loEc : rawLoEc,
      ecMax: loEc <= hiEc ? hiEc : rawHiEc,
      ecConflict: loEc > hiEc
    };
  }

  function isCropInRange(bay, crop) {
    const phOk = bay.ph >= crop.ph[0] - 0.05 && bay.ph <= crop.ph[1] + 0.05;
    const ecOk = bay.ec >= crop.ec[0] - 0.05 && bay.ec <= crop.ec[1] + 0.05;
    const lightOk = bay.light === crop.light;
    return { phOk, ecOk, lightOk };
  }

  function stepSimulation(dt) {
    // Advance day timer (unless frozen via Admin)
    if (!state.freezeTime) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        endDay();
        return;
      }
    }

    const powered = isBayPowered();
    const dosingFactor = Math.max(0.35, 1 - state.upgrades.dosing * 0.30);
    const ledBoost = 1 + state.upgrades.leds * 0.18;

    // Update each unlocked bay
    for (const id of BAY_ORDER) {
      const bay = state.bays[id];
      if (!bay.unlocked) continue;
      const def = BAYS_DEF[id];
      const activeCount = bay.slots.filter((s) => s.cropId && s.stage !== 'dead').length;

      // Gentle pH & EC drift proportional to active plants
      if (activeCount > 0) {
        const driftScale = def.driftMult * dosingFactor * (0.6 + activeCount * 0.12);
        bay.ph += (0.011 + (bay.algae ? 0.018 : 0)) * driftScale * dt;
        bay.ec -= (0.016 + (bay.clogged ? 0.018 : 0)) * driftScale * dt;
        bay.ph = Math.max(4.0, Math.min(8.0, bay.ph));
        bay.ec = Math.max(0.2, Math.min(3.6, bay.ec));
      }

      // Advance crop slots
      for (const slot of bay.slots) {
        if (!slot.cropId || slot.stage === 'dead') continue;
        const crop = CROPS[slot.cropId];
        const { phOk, ecOk, lightOk } = isCropInRange(bay, crop);

        if (slot.stage === 'ripe' || slot.stage === 'overgrown') {
          let boltRate = 1.0;
          if (crop.boltsFastInHigh && bay.light === 2) boltRate *= 1.85;
          if (bay.rootRot) boltRate *= 1.4;
          if (!powered) boltRate *= 1.25;
          slot.boltTimer += dt * boltRate;

          if (slot.stage === 'ripe' && slot.boltTimer >= crop.boltTime) {
            slot.stage = 'overgrown';
            setTicker(`${crop.name} in ${def.name} bolted! Harvest soon for 40% salvage.`);
          } else if (slot.stage === 'overgrown' && slot.boltTimer >= crop.boltTime * 2.05) {
            slot.stage = 'dead';
            slot.health = 0;
            setTicker(`${crop.name} in ${def.name} withered! Click slot to clear.`);
          }
          continue;
        }

        // Growing phase
        let speed = def.growthMult * ledBoost;
        speed *= phOk ? 1.12 : 0.62;
        speed *= ecOk ? 1.12 : 0.62;
        speed *= lightOk ? 1.12 : (bay.light > crop.light ? 1.04 : 0.78);
        if (!powered) speed *= 0.25;
        if (bay.algae) speed *= 0.68;
        if (bay.clogged) speed *= 0.45;
        if (bay.rootRot) speed *= 0.35;

        slot.progress += (dt * speed) / crop.growTime;

        // Health changes
        let hpDelta = (phOk && ecOk && !bay.rootRot && !bay.algae && powered) ? 2.8 : 0;
        if (!phOk) hpDelta -= 2.2;
        if (!ecOk) hpDelta -= 2.2;
        if (bay.rootRot) hpDelta -= 6.5;
        if (bay.algae) hpDelta -= 2.4;
        if (bay.clogged) hpDelta -= 3.2;
        if (!powered) hpDelta -= 2.8;
        slot.health = Math.max(0, Math.min(100, slot.health + hpDelta * dt));

        if (slot.health <= 0) {
          slot.stage = 'dead';
          setTicker(`${crop.name} in ${def.name} died! Clear the pot to replant.`);
        } else if (slot.progress >= 1) {
          slot.progress = 1;
          slot.stage = 'ripe';
          slot.boltTimer = 0;
        } else if (slot.progress >= 0.62) {
          slot.stage = 'growing';
        } else if (slot.progress >= 0.26) {
          slot.stage = 'seedling';
        } else {
          slot.stage = 'seed';
        }
      }
    }

    // Random Challenges
    if (state.challengesEnabled) {
      const uvFactor = Math.max(0.25, 1 - state.upgrades.uv * 0.35);
      state.hazardCooldown -= dt * (0.9 + Math.min(0.8, (state.day - 1) * 0.1));
      if (state.hazardCooldown <= 0) {
        triggerRandomHazard();
        const baseCd = Math.max(10, 21 - state.day * 1.4);
        state.hazardCooldown = (baseCd + Math.random() * 8) / uvFactor;
      }
    }
  }

  function triggerRandomHazard() {
    const unlocked = BAY_ORDER.filter((id) => state.bays[id].unlocked);
    const hasPlants = unlocked.some((id) => state.bays[id].slots.some((s) => s.cropId && s.stage !== 'dead'));
    if (!hasPlants && state.day === 1) return;

    const roll = Math.random();
    if (roll < 0.18 && state.powerOn) {
      triggerHazard('outage');
      return;
    }
    const targetId = unlocked[Math.floor(Math.random() * unlocked.length)];
    if (roll < 0.48) triggerHazard('algae', targetId);
    else if (roll < 0.72) triggerHazard('rootRot', targetId);
    else triggerHazard('clog', targetId);
  }

  function triggerHazard(type, targetBayId = 'random') {
    if (type === 'outage') {
      state.powerOn = false;
      sfx.hazard();
      if (state.upgrades.battery > 0) {
        setTicker('⚡ Power outage! Backup Battery is holding — flip the Wall Breaker when ready.');
      } else {
        setTicker('⚡ POWER OUTAGE! Flip the Wall Breaker ON (or press B) immediately!');
      }
      updateBreakerUI();
      return true;
    }

    const unlocked = BAY_ORDER.filter((id) => state.bays[id].unlocked);
    if (unlocked.length === 0) return false;
    const bayId = (targetBayId === 'random' || !state.bays[targetBayId]?.unlocked)
      ? unlocked[Math.floor(Math.random() * unlocked.length)]
      : targetBayId;
    const bay = state.bays[bayId];
    const def = BAYS_DEF[bayId];

    if (type === 'algae') {
      bay.algae = true;
      bay.scrubHits = 0;
      sfx.hazard();
      setTicker(`🌿 Algae bloom in ${def.name}! Use H₂O₂ Tonic or click SCRUB 4×!`);
    } else if (type === 'rootRot') {
      bay.rootRot = true;
      sfx.hazard();
      setTicker(`🦠 Root Rot detected in ${def.name}! Treat with H₂O₂ Tonic right away!`);
    } else if (type === 'clog') {
      bay.clogged = true;
      bay.flushHits = 0;
      sfx.hazard();
      setTicker(`🔧 Pump clogged in ${def.name}! Click FLUSH (or the red wrench) 3×!`);
    }
    updateBayUI(bayId);
    return true;
  }

  /* -------------------------------------------------------------------
     PLAYER ACTIONS
     ------------------------------------------------------------------- */
  function adjustBay(bayId, action, btnEl) {
    ensureAudio();
    const bay = state.bays[bayId];
    if (!bay || !bay.unlocked || state.mode !== 'playing') return;

    if (action === 'phDown') {
      if (state.supplies.phDown <= 0) { setTicker('Out of pH Down! Open 🛒 SHOP to buy more.'); return; }
      state.supplies.phDown--;
      bay.ph = Math.max(4.0, +(bay.ph - 0.5).toFixed(2));
      sfx.dose();
      spawnPopupAtEl('pH −0.5', btnEl, 'good');
    } else if (action === 'phUp') {
      if (state.supplies.phUp <= 0) { setTicker('Out of pH Up! Open 🛒 SHOP to buy more.'); return; }
      state.supplies.phUp--;
      bay.ph = Math.min(8.0, +(bay.ph + 0.5).toFixed(2));
      sfx.dose();
      spawnPopupAtEl('pH +0.5', btnEl, 'good');
    } else if (action === 'ecDown') {
      if (state.supplies.water <= 0) { setTicker('Out of Fresh Water! Open 🛒 SHOP to buy more.'); return; }
      state.supplies.water--;
      bay.ec = Math.max(0.2, +(bay.ec - 0.4).toFixed(2));
      sfx.dose();
      spawnPopupAtEl('EC −0.4', btnEl, 'good');
    } else if (action === 'ecUp') {
      if (state.supplies.nutrients <= 0) { setTicker('Out of Nutrients A+B! Open 🛒 SHOP to buy more.'); return; }
      state.supplies.nutrients--;
      bay.ec = Math.min(3.6, +(bay.ec + 0.4).toFixed(2));
      sfx.dose();
      spawnPopupAtEl('EC +0.4', btnEl, 'good');
    } else if (action === 'h2o2') {
      if (state.supplies.h2o2 <= 0) { setTicker('Out of H₂O₂ Tonic! Open 🛒 SHOP to buy more.'); return; }
      if (!bay.rootRot && !bay.algae) {
        setTicker(`${BAYS_DEF[bayId].name} is healthy — save your H₂O₂ Tonic for Algae or Root Rot!`);
        return;
      }
      state.supplies.h2o2--;
      const fixed = [];
      if (bay.rootRot) { bay.rootRot = false; fixed.push('Root Rot'); }
      if (bay.algae) { bay.algae = false; bay.scrubHits = 0; fixed.push('Algae'); }
      sfx.fix();
      spawnPopupAtEl(`CURED ${fixed.join('+')}`, btnEl, 'good');
      setTicker(`H₂O₂ cleared ${fixed.join(' & ')} in ${BAYS_DEF[bayId].name}!`);
    } else if (action === 'light') {
      bay.light = (bay.light + 1) % 3;
      sfx.click();
      spawnPopupAtEl(`☀ ${LIGHT_NAMES[bay.light]}`, btnEl);
    } else if (action === 'scrub') {
      if (!bay.algae) return;
      bay.scrubHits++;
      sfx.click();
      if (bay.scrubHits >= 4) {
        bay.algae = false;
        bay.scrubHits = 0;
        sfx.fix();
        spawnPopupAtEl('SCRUBBED!', btnEl, 'good');
        setTicker(`Algae scrubbed clean in ${BAYS_DEF[bayId].name}!`);
      } else {
        spawnPopupAtEl(`Scrub ${bay.scrubHits}/4`, btnEl);
      }
    } else if (action === 'flush') {
      if (!bay.clogged) return;
      bay.flushHits++;
      sfx.click();
      if (bay.flushHits >= 3) {
        bay.clogged = false;
        bay.flushHits = 0;
        sfx.fix();
        spawnPopupAtEl('UNCLOGGED!', btnEl, 'good');
        setTicker(`Pump unclogged in ${BAYS_DEF[bayId].name}!`);
      } else {
        spawnPopupAtEl(`Flush ${bay.flushHits}/3`, btnEl);
      }
    }

    selectBay(bayId);
    renderSupplies();
    updateBayUI(bayId);
  }

  function handleSlotClick(bayId, slotIdx, slotEl) {
    ensureAudio();
    if (state.mode !== 'playing') return;
    selectBay(bayId);
    const bay = state.bays[bayId];
    if (!bay || !bay.unlocked) return;
    const slot = bay.slots[slotIdx];
    const def = BAYS_DEF[bayId];

    // Empty -> Plant selected seed
    if (!slot.cropId) {
      const seedId = state.selectedSeed;
      if ((state.seeds[seedId] || 0) <= 0) {
        setTicker(`No ${CROPS[seedId].name} seeds left! Open 🛒 SHOP (or press S) to restock.`);
        spawnPopupAtEl('NO SEEDS', slotEl, 'bad');
        return;
      }
      state.seeds[seedId]--;
      slot.cropId = seedId;
      slot.progress = 0.04;
      slot.boltTimer = 0;
      slot.stage = 'seed';
      slot.health = 100;
      sfx.plant();
      spawnPopupAtEl(`+ ${CROPS[seedId].name}`, slotEl, 'good');
      setTicker(`Planted ${CROPS[seedId].name} in ${def.name}.`);
      renderSeeds();
      updateBayUI(bayId);
      return;
    }

    // Dead -> Clear pot
    if (slot.stage === 'dead') {
      const oldName = CROPS[slot.cropId].name;
      bay.slots[slotIdx] = createEmptySlot();
      sfx.click();
      spawnPopupAtEl('CLEARED', slotEl);
      setTicker(`Cleared dead ${oldName} from ${def.name}.`);
      updateBayUI(bayId);
      return;
    }

    // Ripe / Overgrown -> Harvest!
    if (slot.stage === 'ripe' || slot.stage === 'overgrown') {
      const crop = CROPS[slot.cropId];
      const marketMult = 1 + state.upgrades.market * 0.15;
      const salvageMult = slot.stage === 'overgrown' ? 0.4 : 1.0;
      const hpBonus = slot.stage === 'ripe' && slot.health >= 85 ? 1.1 : 1.0;
      const payout = Math.max(1, Math.round(crop.payout * def.payoutMult * marketMult * salvageMult * hpBonus));

      state.cash += payout;
      state.dayRevenue += payout;
      state.totalRevenue += payout;
      state.totalHarvests++;

      const paidDebt = updateDebtFromRevenue();

      bay.slots[slotIdx] = createEmptySlot();
      sfx.harvest();

      if (paidDebt > 0) {
        spawnPopupAtEl(`+$${payout} (DEBT −$${paidDebt})`, slotEl, 'gold');
        if (state.quotaDebt === 0) {
          setTicker(`Harvested ${crop.name} for +$${payout}! Missed-quota DEBT fully paid off! ✓`);
        } else {
          setTicker(`Harvested ${crop.name} for +$${payout} — excess auto-paid $${paidDebt} toward DEBT ($${state.quotaDebt} left).`);
        }
      } else if (slot.stage === 'overgrown') {
        spawnPopupAtEl(`+$${payout} (40%)`, slotEl, 'bad');
        setTicker(`Salvaged bolted ${crop.name} for +$${payout}. Harvest ripe crops sooner for full pay!`);
      } else {
        spawnPopupAtEl(`+$${payout}`, slotEl, 'gold');
        setTicker(`Harvested ${crop.name} for +$${payout}!`);
      }

      saveBest();
      updateHUD();
      updateBayUI(bayId);
      return;
    }

    // Growing crop info toast
    const crop = CROPS[slot.cropId];
    const pct = Math.round(slot.progress * 100);
    const { phOk, ecOk, lightOk } = isCropInRange(bay, crop);
    const issues = [];
    if (!phOk) issues.push('pH');
    if (!ecOk) issues.push('EC');
    if (!lightOk) issues.push('Light');
    if (bay.rootRot) issues.push('Root Rot');
    if (bay.algae) issues.push('Algae');
    if (bay.clogged) issues.push('Clog');
    if (issues.length) {
      setTicker(`${crop.name} (${pct}% • HP ${Math.round(slot.health)}%) — check: ${issues.join(', ')}.`);
    } else {
      setTicker(`${crop.name} thriving in ${def.name} (${pct}% • HP ${Math.round(slot.health)}%).`);
    }
  }

  function flipBreaker() {
    ensureAudio();
    if (state.mode !== 'playing' && state.mode !== 'shop-live') return;
    if (state.powerOn) {
      // Allow toggling playfully or leave ON when stable
      state.powerOn = false;
      sfx.click();
      setTicker('Breaker flipped OFF — flip it back ON to keep lamps & pumps running!');
    } else {
      state.powerOn = true;
      sfx.fix();
      setTicker('⚡ Power restored! Grow lights and pumps are humming again.');
    }
    updateBreakerUI();
  }

  function selectBay(bayId) {
    if (!state.bays[bayId] || !state.bays[bayId].unlocked) return;
    if (state.selectedBay !== bayId) {
      state.selectedBay = bayId;
      for (const id of BAY_ORDER) {
        bayDomMap[id]?.card?.classList.toggle('selected-bay', id === bayId);
      }
      renderGuide();
    }
  }

  function selectSeed(seedId) {
    if (!CROPS[seedId]) return;
    state.selectedSeed = seedId;
    sfx.click();
    renderSeeds();
    if (window.innerWidth <= 820) {
      setTicker(`Selected ${CROPS[seedId].name} (${state.seeds[seedId] || 0}) — switch to BAYS to plant!`);
    }
  }

  /* -------------------------------------------------------------------
     DAY FLOW & SHOP
     ------------------------------------------------------------------- */
  function startNewGame() {
    ensureAudio();
    sfx.click();
    const keepChall = state.challengesEnabled;
    const keepPro = state.proMode;
    const keepMuted = state.muted;

    state = createInitialState(keepChall, keepPro, keepMuted);
    state.mode = 'playing';

    hideAllModals();
    setMobileTab('bays');
    buildBayCards();
    renderSupplies();
    renderSeeds();
    renderGuide();
    updateBreakerUI();
    updateHUD();
    setBodyState('state-playing');
    setTicker(`Day 1 started! Quota: $${state.dayQuota}. You have 1-day GRACE leniency this run. Click an empty pot to plant!`);
  }

  function startNextDay() {
    ensureAudio();
    sfx.click();
    state.day++;
    state.dayQuota = getQuotaForDay(state.day);
    state.dayRevenue = 0;
    state.dayDebtStart = state.quotaDebt;
    state.timeLeft = DAY_DURATION;
    state.powerOn = true;
    state.hazardCooldown = Math.max(9, 17 - state.day * 0.9);
    state.mode = 'playing';

    hideAllModals();
    setBodyState('state-playing');
    renderSupplies();
    renderSeeds();
    renderGuide();
    updateBreakerUI();
    updateHUD();
    for (const id of BAY_ORDER) updateBayUI(id);

    if (state.dayDebtStart > 0) {
      setTicker(`Day ${state.day} started! Quota $${state.dayQuota} + DEBT $${state.dayDebtStart} = $${state.dayQuota + state.dayDebtStart} target. Excess auto-pays debt!`);
    } else {
      setTicker(`Day ${state.day} started! Quota: $${state.dayQuota}. Midday shop markup today is ${getMarkupPercentText()}.`);
    }
  }

  function endDay() {
    const required = state.dayQuota + state.dayDebtStart;
    const shortfall = Math.max(0, required - state.dayRevenue);

    if (shortfall === 0) {
      // Day cleared!
      const surplus = state.dayRevenue - required;
      const bonus = 10 + Math.round(surplus * 0.35);
      state.cash += bonus;
      state.quotaDebt = 0;
      state.dayDebtStart = 0;
      state.lastDayResult = {
        type: 'cleared',
        day: state.day,
        revenue: state.dayRevenue,
        required,
        bonus,
        shortfall: 0
      };
      sfx.dayWin();
      saveBest();
      openBetweenDayShop();
      setTicker(`Day ${state.day} cleared! Surplus bonus +$${bonus}. Normal 1× prices in the shop!`);
    } else if (state.leniencyLeft > 0) {
      // Consume 1-day leniency & carry missed quota forward as debt
      state.leniencyLeft = 0;
      state.quotaDebt = shortfall;
      state.dayDebtStart = 0; // will load into Day+1
      state.lastDayResult = {
        type: 'grace',
        day: state.day,
        revenue: state.dayRevenue,
        required,
        bonus: 0,
        shortfall
      };
      sfx.grace();
      saveBest();
      openBetweenDayShop();
      setTicker(`GRACE DAY USED! Short $${shortfall} — carried into Day ${state.day + 1} as DEBT. No leniency left!`);
    } else {
      // Game Over!
      state.mode = 'gameover';
      hideAllModals();
      setBodyState('state-gameover');
      sfx.lose();
      saveBest();

      const reason = state.dayDebtStart > 0
        ? `Short $${shortfall} of Day ${state.day}'s $${state.dayQuota} quota + $${state.dayDebtStart} carried debt ($${required} total).`
        : `You earned $${state.dayRevenue} out of Day ${state.day}'s $${required} quota ($${shortfall} short) with no leniency remaining.`;

      $('gameover-reason').textContent = reason;
      $('go-days').textContent = String(Math.max(0, state.day - 1));
      $('go-harvests').textContent = String(state.totalHarvests);
      $('go-revenue').textContent = fmtMoney(state.totalRevenue);
      $('go-best').textContent = `Day ${bestStats.bestDay}`;
      $('modal-gameover').classList.remove('hidden');
      setTicker(`Season ended on Day ${state.day}. Personal best: Day ${bestStats.bestDay}.`);
    }
  }

  function openMiddayShop() {
    ensureAudio();
    if (state.mode === 'shop-live') {
      closeMiddayShop();
      return;
    }
    if (state.mode !== 'playing') return;
    state.mode = 'shop-live';
    sfx.click();

    const modal = $('modal-shop');
    modal.classList.add('shop-live');
    modal.classList.remove('hidden');
    setBodyState('state-shop');

    $('btn-close-shop').classList.remove('hidden');
    $('btn-resume-day').classList.remove('hidden');
    $('btn-next-day').classList.add('hidden');
    $('shop-markup-banner').classList.remove('hidden');
    $('shop-next-banner').classList.add('hidden');

    renderShopHeader();
    renderShopItems();
    setTicker(`Midday Shop open (0.25× slow-mo, ${getMarkupPercentText()} markup). Timer is still ticking!`);
  }

  function closeMiddayShop() {
    if (state.mode !== 'shop-live') return;
    state.mode = 'playing';
    sfx.click();
    const modal = $('modal-shop');
    modal.classList.remove('shop-live');
    modal.classList.add('hidden');
    setBodyState('state-playing');
    setTicker(`Back in the greenhouse! ${fmtClock(state.timeLeft)} left on Day ${state.day}.`);
  }

  function openBetweenDayShop() {
    state.mode = 'shop-between';
    const modal = $('modal-shop');
    modal.classList.remove('shop-live');
    modal.classList.remove('hidden');
    setBodyState('state-shop');

    $('btn-close-shop').classList.add('hidden');
    $('btn-resume-day').classList.add('hidden');
    $('btn-next-day').classList.remove('hidden');
    $('btn-next-day').textContent = `START DAY ${state.day + 1} ▶`;
    $('shop-markup-banner').classList.add('hidden');
    $('shop-next-banner').classList.remove('hidden');

    renderShopHeader();
    renderShopItems();
  }

  function renderShopHeader() {
    $('shop-cash').textContent = fmtMoney(state.cash);
    if (isLiveShop()) {
      $('shop-title').textContent = `MIDDAY SHOP — DAY ${state.day}`;
      $('shop-summary').textContent = `Live greenhouse open • Quota ${fmtMoney(state.dayRevenue)} / ${fmtMoney(state.dayQuota)}${state.quotaDebt > 0 ? ` (+$${state.quotaDebt} debt)` : ''}`;
      $('shop-markup-pct').textContent = getMarkupPercentText();
      $('shop-live-clock').textContent = fmtClock(state.timeLeft);
    } else {
      const res = state.lastDayResult || { type: 'cleared', day: state.day, revenue: state.dayRevenue, required: state.dayQuota, bonus: 0, shortfall: 0 };
      const nextDay = state.day + 1;
      const nextQuota = getQuotaForDay(nextDay);
      const nextBanner = $('shop-next-banner');

      if (res.type === 'grace') {
        $('shop-title').textContent = `GRACE DAY USED!`;
        $('shop-summary').textContent = `Revenue ${fmtMoney(res.revenue)} / ${fmtMoney(res.required)} • Short ${fmtMoney(res.shortfall)} carried as DEBT`;
        nextBanner.classList.add('debt-banner');
        $('shop-next-day').textContent = `Day ${nextDay}`;
        $('shop-next-quota').textContent = `${fmtMoney(nextQuota)} + ${fmtMoney(state.quotaDebt)} Debt = ${fmtMoney(nextQuota + state.quotaDebt)}`;
        $('shop-leniency-note').textContent = '(No leniency left — excess revenue auto-pays debt!)';
      } else {
        $('shop-title').textContent = `DAY ${res.day} CLEARED!`;
        $('shop-summary').textContent = `Revenue ${fmtMoney(res.revenue)} / ${fmtMoney(res.required)} • Bonus +${fmtMoney(res.bonus)}`;
        nextBanner.classList.remove('debt-banner');
        $('shop-next-day').textContent = `Day ${nextDay}`;
        $('shop-next-quota').textContent = fmtMoney(nextQuota);
        $('shop-leniency-note').textContent = state.leniencyLeft > 0
          ? '(Live plants carry over • Grace 1 intact)'
          : '(Live plants carry over • Grace used!)';
      }
    }
  }

  function renderShopItems() {
    document.querySelectorAll('.shop-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === shopTab);
    });

    const container = $('shop-content');
    container.innerHTML = '';
    const live = isLiveShop();

    const makeCard = ({ name, tag, desc, basePrice, disabled, btnText, onBuy }) => {
      const price = getEffectivePrice(basePrice);
      const canAfford = !disabled && state.cash >= price;
      const el = document.createElement('div');
      el.className = 'shop-item';

      const priceHtml = (live && price !== basePrice)
        ? `<div class="shop-price-wrap"><span class="shop-price marked-up">${fmtMoney(price)}</span><span class="shop-base-price">${fmtMoney(basePrice)}</span></div>`
        : `<div class="shop-price-wrap"><span class="shop-price">${fmtMoney(price)}</span></div>`;

      el.innerHTML = `
        <div>
          <div class="shop-item-top">
            <div class="shop-item-name">${name}</div>
            <span class="shop-item-tag">${tag}</span>
          </div>
          <div class="shop-item-desc">${desc}</div>
        </div>
        <div class="shop-item-foot">
          ${priceHtml}
          <button class="px-btn btn-green btn-sm" ${canAfford ? '' : 'disabled'}>${btnText}</button>
        </div>
      `;
      const btn = el.querySelector('button');
      if (btn) {
        btn.addEventListener('click', () => {
          ensureAudio();
          if (disabled || state.cash < price) return;
          onBuy(price);
          sfx.buy();
          renderShopHeader();
          renderShopItems();
          renderSupplies();
          renderSeeds();
          updateHUD();
        });
      }
      container.appendChild(el);
    };

    if (shopTab === 'supplies') {
      for (const sup of SUPPLIES_DEF) {
        makeCard({
          name: sup.name,
          tag: `OWN: ${state.supplies[sup.id]}`,
          desc: sup.desc,
          basePrice: sup.basePrice,
          disabled: false,
          btnText: `+${sup.pack} BUY`,
          onBuy: (price) => {
            state.cash -= price;
            state.supplies[sup.id] += sup.pack;
            setTicker(`Bought ${sup.pack}× ${sup.name} for ${fmtMoney(price)}.`);
          }
        });
      }
    } else if (shopTab === 'seeds') {
      for (const id of CROP_ORDER) {
        const c = CROPS[id];
        const rangeInfo = state.proMode
          ? `${c.note} (Check REF ↗ for pH/EC)`
          : `pH ${c.ph[0]}–${c.ph[1]} • EC ${c.ec[0]}–${c.ec[1]} • ${LIGHT_NAMES[c.light]} • Pays $${c.payout}`;
        makeCard({
          name: `${c.name} Seeds`,
          tag: `OWN: ${state.seeds[id]}`,
          desc: rangeInfo,
          basePrice: c.seedPrice,
          disabled: false,
          btnText: `+${c.seedPack} BUY`,
          onBuy: (price) => {
            state.cash -= price;
            state.seeds[id] += c.seedPack;
            state.selectedSeed = id;
            setTicker(`Bought ${c.seedPack}× ${c.name} seeds for ${fmtMoney(price)}.`);
          }
        });
      }
    } else if (shopTab === 'systems') {
      for (const id of BAY_ORDER) {
        const def = BAYS_DEF[id];
        const unlocked = state.bays[id].unlocked;
        makeCard({
          name: def.name,
          tag: unlocked ? 'OWNED' : `${def.slots} SLOTS`,
          desc: def.desc,
          basePrice: def.unlockCost,
          disabled: unlocked,
          btnText: unlocked ? 'UNLOCKED' : 'UNLOCK',
          onBuy: (price) => {
            state.cash -= price;
            state.bays[id].unlocked = true;
            buildBayCards();
            updateHUD();
            setTicker(`Unlocked ${def.name}! ${def.slots} new hydroponic slots ready.`);
          }
        });
      }
    } else if (shopTab === 'upgrades') {
      for (const up of UPGRADES_DEF) {
        const lvl = state.upgrades[up.id];
        const maxed = lvl >= up.max;
        const basePrice = up.basePrice + lvl * up.step;
        makeCard({
          name: up.name,
          tag: `LV ${lvl}/${up.max}`,
          desc: up.desc,
          basePrice,
          disabled: maxed,
          btnText: maxed ? 'MAXED' : 'UPGRADE',
          onBuy: (price) => {
            state.cash -= price;
            state.upgrades[up.id]++;
            updateBreakerUI();
            setTicker(`Upgraded ${up.name} to Lv ${state.upgrades[up.id]}!`);
          }
        });
      }
    }
  }

  /* -------------------------------------------------------------------
     UI RENDERERS
     ------------------------------------------------------------------- */
  function setBodyState(stateClass) {
    document.body.classList.remove('state-title', 'state-playing', 'state-shop', 'state-paused', 'state-gameover');
    document.body.classList.add(stateClass);
  }

  function setMobileTab(tab) {
    const valid = ['bays', 'supplies', 'seeds', 'guide'];
    if (!valid.includes(tab)) tab = 'bays';
    for (const t of valid) document.body.classList.remove(`mobile-tab-${t}`);
    document.body.classList.add(`mobile-tab-${tab}`);
    document.querySelectorAll('.mobile-nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
  }

  function hideAllModals() {
    ['modal-title', 'modal-pause', 'modal-shop', 'modal-gameover', 'modal-help'].forEach((id) => {
      const el = $(id);
      if (el) {
        el.classList.add('hidden');
        el.classList.remove('shop-live');
      }
    });
  }

  function updateBestDisplay() {
    $('hud-best').textContent = `Day ${bestStats.bestDay}`;
    const strip = $('title-highscore');
    if (strip) {
      strip.textContent = bestStats.bestDay > 0
        ? `Best Run: Day ${bestStats.bestDay} • ${bestStats.bestHarvests} harvests • ${fmtMoney(bestStats.bestRevenue)} earned`
        : 'No runs yet — start growing to set your record!';
    }
  }

  function updateHUD() {
    $('hud-day').textContent = `DAY ${state.day}`;
    $('hud-clock').textContent = fmtClock(state.timeLeft);
    $('hud-day-progress').style.width = `${Math.max(0, Math.min(100, (state.timeLeft / DAY_DURATION) * 100))}%`;
    $('hud-cash').textContent = fmtMoney(state.cash);
    $('hud-harvests').textContent = String(state.totalHarvests);

    // Sun warmth glow shifts gently as day progresses
    const sun = $('hud-sun');
    if (sun) {
      const ratio = state.timeLeft / DAY_DURATION;
      sun.style.background = ratio < 0.2 ? '#ff8b4a' : (ratio < 0.45 ? '#ffc145' : '#ffe066');
    }

    // Quota + Debt + Leniency
    const required = state.dayQuota + state.dayDebtStart;
    const pct = required > 0 ? Math.min(100, (state.dayRevenue / required) * 100) : 100;
    const met = state.dayRevenue >= required;
    const fill = $('hud-quota-fill');
    fill.style.width = `${pct}%`;
    fill.classList.toggle('met', met);
    fill.classList.toggle('debt', !met && state.quotaDebt > 0);

    $('hud-quota-text').textContent = state.dayDebtStart > 0
      ? `${fmtMoney(state.dayRevenue)} / ${fmtMoney(state.dayQuota)}+${fmtMoney(state.dayDebtStart)}`
      : `${fmtMoney(state.dayRevenue)} / ${fmtMoney(state.dayQuota)}`;

    $('hud-quota-status').classList.toggle('hidden', !met);
    const debtBadge = $('hud-debt-badge');
    if (state.quotaDebt > 0) {
      debtBadge.textContent = `DEBT ${fmtMoney(state.quotaDebt)}`;
      debtBadge.classList.remove('hidden');
    } else {
      debtBadge.classList.add('hidden');
    }

    const gracePill = $('hud-leniency-pill');
    gracePill.textContent = `GRACE ${state.leniencyLeft}`;
    gracePill.classList.toggle('used', state.leniencyLeft <= 0);

    // Mode pills & buttons
    $('pill-challenges').classList.toggle('hidden', !state.challengesEnabled);
    $('pill-pro').classList.toggle('hidden', !state.proMode);
    $('hud-ref-btn').classList.toggle('pro-glow', state.proMode);
    $('btn-mute').textContent = state.muted ? '🔇' : '🔊';
    $('btn-pause').textContent = state.mode === 'paused' ? '▶' : '⏸';
    $('btn-open-shop').disabled = state.mode !== 'playing' && state.mode !== 'shop-live';

    if (isLiveShop()) {
      $('shop-live-clock').textContent = fmtClock(state.timeLeft);
      $('shop-cash').textContent = fmtMoney(state.cash);
    }

    // Sync Admin mode button labels if open
    if (adminOpen) syncAdminButtons();
  }

  function updateBreakerUI() {
    const panel = $('breaker-panel');
    const led = $('breaker-led');
    const sw = $('btn-breaker');
    const txt = $('breaker-state-text');
    const desc = $('breaker-status-desc');
    const bat = $('battery-badge');
    const overlay = $('outage-overlay');

    const isOut = !state.powerOn;
    panel.classList.toggle('outage', isOut);
    overlay.classList.toggle('hidden', !isOut || state.mode === 'title' || state.mode === 'gameover');
    led.className = `led ${isOut ? 'led-red' : 'led-green'}`;
    sw.className = `breaker-switch ${isOut ? 'off' : 'on'}`;
    txt.textContent = isOut ? 'OFF' : 'ON';
    bat.classList.toggle('hidden', state.upgrades.battery <= 0);

    if (isOut) {
      desc.textContent = state.upgrades.battery > 0 ? 'Backup holding!' : 'OUTAGE! Flip ON';
    } else {
      desc.textContent = 'Power stable';
    }
  }

  function renderSupplies() {
    const list = $('supply-list');
    list.innerHTML = '';
    for (const sup of SUPPLIES_DEF) {
      const qty = state.supplies[sup.id] || 0;
      const row = document.createElement('div');
      row.className = `supply-row ${qty === 0 ? 'empty' : (qty <= 2 ? 'low' : '')}`;
      row.innerHTML = `
        <span class="supply-left">
          <span class="supply-dot" style="background:${sup.color}"></span>
          <span>${sup.name}</span>
        </span>
        <span class="supply-right">
          <span class="supply-count">×${qty}</span>
        </span>
      `;
      list.appendChild(row);
    }
  }

  function renderSeeds() {
    const list = $('seed-list');
    list.innerHTML = '';
    for (const id of CROP_ORDER) {
      const c = CROPS[id];
      const qty = state.seeds[id] || 0;
      const btn = document.createElement('button');
      btn.className = `seed-btn ${state.selectedSeed === id ? 'active' : ''} ${qty === 0 ? 'zero' : ''}`;
      btn.innerHTML = `
        <span class="seed-left">
          <span class="seed-swatch" style="background:${c.swatch}"></span>
          <span>${c.name}</span>
          <span class="seed-key">[${c.key}]</span>
        </span>
        <span class="seed-qty">×${qty}</span>
      `;
      btn.addEventListener('click', () => selectSeed(id));
      list.appendChild(btn);
    }
  }

  function renderGuide() {
    const titleEl = $('guide-title');
    const body = $('guide-body');
    if (state.proMode) {
      titleEl.textContent = 'PRO MODE';
      body.innerHTML = `
        <div class="guide-pro-box">
          <strong>Optimal ranges hidden!</strong>
          <span>Check your hydroponics sheet for crop pH, EC, light &amp; bolting rules.</span>
          <a href="reference.html" target="_blank" rel="noopener" class="px-btn btn-amber btn-sm">OPEN REF SHEET ↗</a>
        </div>
      `;
      return;
    }

    const bay = state.bays[state.selectedBay] || state.bays.tabletop;
    const def = BAYS_DEF[bay.id];
    titleEl.textContent = `${def.name.toUpperCase()} GUIDE`;

    const seen = new Set();
    const lines = [];
    for (const s of bay.slots) {
      if (s.cropId && s.stage !== 'dead' && !seen.has(s.cropId)) {
        seen.add(s.cropId);
        const c = CROPS[s.cropId];
        lines.push(`
          <div class="guide-crop-head">${c.name.toUpperCase()} ($${c.payout})</div>
          <div class="guide-kv"><span>pH ${c.ph[0]}–${c.ph[1]}</span><span>EC ${c.ec[0]}–${c.ec[1]}</span><span>☀ ${LIGHT_NAMES[c.light]}</span></div>
        `);
      }
    }
    if (lines.length === 0) {
      const c = CROPS[state.selectedSeed];
      lines.push(`
        <div class="guide-crop-head">SEED: ${c.name.toUpperCase()}</div>
        <div class="guide-kv"><span>pH ${c.ph[0]}–${c.ph[1]}</span><span>EC ${c.ec[0]}–${c.ec[1]}</span></div>
        <div class="guide-kv"><span>Light: ${LIGHT_NAMES[c.light]}</span><span>Pays $${c.payout}</span></div>
        <div style="font-size:15px;color:#5f4733;padding-top:2px;">${c.note}</div>
      `);
    }
    body.innerHTML = lines.join('');
  }

  /* Build 2x2 Bay Cards once (or on bay unlock / reset) */
  function buildBayCards() {
    const grid = $('bay-grid');
    grid.innerHTML = '';
    bayDomMap = {};

    for (const id of BAY_ORDER) {
      const def = BAYS_DEF[id];
      const bay = state.bays[id];
      const card = document.createElement('div');
      card.className = `bay-card ${bay.unlocked ? '' : 'locked'} ${state.selectedBay === id ? 'selected-bay' : ''}`;
      card.dataset.bayId = id;

      if (!bay.unlocked) {
        card.innerHTML = `
          <div class="bay-header">
            <div class="bay-title-wrap">
              <span class="bay-name">${def.name}</span>
              <span class="bay-trait">${def.trait}</span>
            </div>
          </div>
          <div class="locked-body">
            <div class="locked-crate"></div>
            <div class="locked-title">${def.name.toUpperCase()}</div>
            <div class="locked-info">${def.desc}</div>
            <div class="locked-cost">UNLOCK: ${fmtMoney(def.unlockCost)}</div>
            <button class="px-btn btn-amber btn-sm">🛒 OPEN SHOP</button>
          </div>
        `;
        card.querySelector('button').addEventListener('click', () => {
          shopTab = 'systems';
          if (state.mode === 'playing') openMiddayShop();
        });
        grid.appendChild(card);
        bayDomMap[id] = { card, locked: true };
        continue;
      }

      card.innerHTML = `
        <div class="bay-header">
          <div class="bay-title-wrap">
            <span class="bay-name">${def.name}</span>
            <span class="bay-trait">${def.trait}</span>
          </div>
          <span class="bay-badge-ok" data-role="badge">OK</span>
        </div>
        <div class="bay-scene">
          <canvas class="bay-canvas" width="320" height="148"></canvas>
          <div class="slot-overlay"></div>
          <button class="pump-hotspot hidden" data-role="hotspot">🔧 FLUSH</button>
        </div>
        <div class="bay-dock">
          <div class="gauge-row">
            <div class="gauge-box">
              <div class="gauge-head">
                <span class="gauge-name">pH</span>
                <span class="gauge-val" data-role="ph-val">6.0</span>
              </div>
              <div class="gauge-bar">
                <div class="gauge-optimal" data-role="ph-opt"></div>
                <div class="gauge-conflict hidden" data-role="ph-conf"></div>
                <div class="gauge-marker" data-role="ph-mark"></div>
              </div>
            </div>
            <div class="gauge-box">
              <div class="gauge-head">
                <span class="gauge-name">EC</span>
                <span class="gauge-val" data-role="ec-val">1.2</span>
              </div>
              <div class="gauge-bar">
                <div class="gauge-optimal" data-role="ec-opt"></div>
                <div class="gauge-conflict hidden" data-role="ec-conf"></div>
                <div class="gauge-marker" data-role="ec-mark"></div>
              </div>
            </div>
          </div>
          <div class="dock-btns">
            <button class="dock-btn ph" data-act="phDown" title="pH Down (−0.5)">pH−</button>
            <button class="dock-btn ph" data-act="phUp" title="pH Up (+0.5)">pH+</button>
            <button class="dock-btn ec" data-act="ecDown" title="Fresh Water (EC −0.4)">EC−</button>
            <button class="dock-btn ec" data-act="ecUp" title="Nutrients A+B (EC +0.4)">EC+</button>
            <button class="dock-btn h2o2" data-act="h2o2" title="H₂O₂ Tonic (cure Algae / Root Rot)">H₂O₂</button>
            <button class="dock-btn light-low" data-act="light" title="Cycle LED intensity">☀Low</button>
            <button class="dock-btn scrub hidden" data-act="scrub">SCRUB 0/4</button>
            <button class="dock-btn flush hidden" data-act="flush">FLUSH 0/3</button>
          </div>
        </div>
      `;

      const overlay = card.querySelector('.slot-overlay');
      const positions = getSlotPositions(id);
      const slotEls = [];
      positions.forEach((pos, idx) => {
        const hit = document.createElement('button');
        hit.className = 'slot-hit';
        hit.style.left = `${(pos.x - pos.w / 2) * 100}%`;
        hit.style.top = `${(pos.y - pos.h * 0.62) * 100}%`;
        hit.style.width = `${pos.w * 100}%`;
        hit.style.height = `${pos.h * 100}%`;
        const tag = document.createElement('span');
        tag.className = 'slot-tag';
        hit.appendChild(tag);
        hit.addEventListener('click', () => handleSlotClick(id, idx, hit));
        overlay.appendChild(hit);
        slotEls.push({ hit, tag });
      });

      const dockBtns = {};
      card.querySelectorAll('.dock-btn').forEach((btn) => {
        const act = btn.dataset.act;
        dockBtns[act] = btn;
        btn.addEventListener('click', () => adjustBay(id, act, btn));
      });

      const hotspot = card.querySelector('[data-role="hotspot"]');
      hotspot.addEventListener('click', () => adjustBay(id, 'flush', hotspot));

      card.addEventListener('pointerdown', () => selectBay(id));

      grid.appendChild(card);
      bayDomMap[id] = {
        card,
        locked: false,
        canvas: card.querySelector('.bay-canvas'),
        ctx: card.querySelector('.bay-canvas').getContext('2d'),
        badge: card.querySelector('[data-role="badge"]'),
        hotspot,
        phVal: card.querySelector('[data-role="ph-val"]'),
        phOpt: card.querySelector('[data-role="ph-opt"]'),
        phConf: card.querySelector('[data-role="ph-conf"]'),
        phMark: card.querySelector('[data-role="ph-mark"]'),
        ecVal: card.querySelector('[data-role="ec-val"]'),
        ecOpt: card.querySelector('[data-role="ec-opt"]'),
        ecConf: card.querySelector('[data-role="ec-conf"]'),
        ecMark: card.querySelector('[data-role="ec-mark"]'),
        dockBtns,
        slotEls
      };
      updateBayUI(id);
    }
  }

  function updateBayUI(bayId) {
    const dom = bayDomMap[bayId];
    if (!dom || dom.locked) return;
    const bay = state.bays[bayId];
    const hasHazard = bay.algae || bay.rootRot || bay.clogged;

    dom.card.classList.toggle('hazard-alert', hasHazard);
    if (bay.rootRot) {
      dom.badge.className = 'bay-badge-hazard';
      dom.badge.textContent = 'ROOT ROT!';
    } else if (bay.algae) {
      dom.badge.className = 'bay-badge-hazard';
      dom.badge.textContent = 'ALGAE!';
    } else if (bay.clogged) {
      dom.badge.className = 'bay-badge-hazard';
      dom.badge.textContent = 'CLOGGED!';
    } else if (!isBayPowered()) {
      dom.badge.className = 'bay-badge-hazard';
      dom.badge.textContent = 'NO POWER';
    } else {
      dom.badge.className = 'bay-badge-ok';
      dom.badge.textContent = 'HEALTHY';
    }

    // Gauges (pH: 4.0..8.0, EC: 0.2..3.6)
    const ranges = getBayIdealRanges(bay);
    const phPct = ((bay.ph - 4.0) / 4.0) * 100;
    const ecPct = ((bay.ec - 0.2) / 3.4) * 100;

    dom.phVal.textContent = bay.ph.toFixed(1);
    dom.ecVal.textContent = bay.ec.toFixed(1);
    dom.phMark.style.left = `${Math.max(2, Math.min(98, phPct))}%`;
    dom.ecMark.style.left = `${Math.max(2, Math.min(98, ecPct))}%`;

    const phBad = bay.ph < ranges.phMin - 0.05 || bay.ph > ranges.phMax + 0.05;
    const ecBad = bay.ec < ranges.ecMin - 0.05 || bay.ec > ranges.ecMax + 0.05;

    if (state.proMode) {
      dom.phOpt.classList.add('hidden');
      dom.phConf.classList.add('hidden');
      dom.ecOpt.classList.add('hidden');
      dom.ecConf.classList.add('hidden');
      dom.phVal.className = 'gauge-val';
      dom.ecVal.className = 'gauge-val';
      dom.phMark.classList.remove('danger');
      dom.ecMark.classList.remove('danger');
    } else {
      dom.phVal.className = `gauge-val ${phBad ? 'bad' : 'good'}`;
      dom.ecVal.className = `gauge-val ${ecBad ? 'bad' : 'good'}`;
      dom.phMark.classList.toggle('danger', phBad);
      dom.ecMark.classList.toggle('danger', ecBad);

      const pL = ((ranges.phMin - 4.0) / 4.0) * 100;
      const pW = ((ranges.phMax - ranges.phMin) / 4.0) * 100;
      dom.phOpt.classList.toggle('hidden', ranges.phConflict);
      dom.phConf.classList.toggle('hidden', !ranges.phConflict);
      dom.phOpt.style.left = `${pL}%`;
      dom.phOpt.style.width = `${pW}%`;
      dom.phConf.style.left = `${pL}%`;
      dom.phConf.style.width = `${pW}%`;

      const eL = ((ranges.ecMin - 0.2) / 3.4) * 100;
      const eW = ((ranges.ecMax - ranges.ecMin) / 3.4) * 100;
      dom.ecOpt.classList.toggle('hidden', ranges.ecConflict);
      dom.ecConf.classList.toggle('hidden', !ranges.ecConflict);
      dom.ecOpt.style.left = `${eL}%`;
      dom.ecOpt.style.width = `${eW}%`;
      dom.ecConf.style.left = `${eL}%`;
      dom.ecConf.style.width = `${eW}%`;
    }

    // Dock buttons
    const lb = dom.dockBtns.light;
    lb.className = `dock-btn ${LIGHT_CLASSES[bay.light]}`;
    lb.textContent = `☀${LIGHT_NAMES[bay.light]}`;

    dom.dockBtns.phDown.disabled = state.supplies.phDown <= 0;
    dom.dockBtns.phUp.disabled = state.supplies.phUp <= 0;
    dom.dockBtns.ecDown.disabled = state.supplies.water <= 0;
    dom.dockBtns.ecUp.disabled = state.supplies.nutrients <= 0;
    dom.dockBtns.h2o2.disabled = state.supplies.h2o2 <= 0;

    dom.dockBtns.h2o2.classList.toggle('need-fix', (bay.rootRot || bay.algae) && state.supplies.h2o2 > 0);
    dom.dockBtns.phDown.classList.toggle('need-fix', !state.proMode && bay.ph > ranges.phMax + 0.05);
    dom.dockBtns.phUp.classList.toggle('need-fix', !state.proMode && bay.ph < ranges.phMin - 0.05);
    dom.dockBtns.ecDown.classList.toggle('need-fix', !state.proMode && bay.ec > ranges.ecMax + 0.05);
    dom.dockBtns.ecUp.classList.toggle('need-fix', !state.proMode && bay.ec < ranges.ecMin - 0.05);

    dom.dockBtns.scrub.classList.toggle('hidden', !bay.algae);
    dom.dockBtns.scrub.textContent = `SCRUB ${bay.scrubHits}/4`;
    dom.dockBtns.flush.classList.toggle('hidden', !bay.clogged);
    dom.dockBtns.flush.textContent = `FLUSH ${bay.flushHits}/3`;
    dom.hotspot.classList.toggle('hidden', !bay.clogged);
    dom.hotspot.textContent = `🔧 FLUSH ${bay.flushHits}/3`;

    // Slot tags
    bay.slots.forEach((slot, i) => {
      const { hit, tag } = dom.slotEls[i];
      hit.classList.toggle('empty-hint', !slot.cropId);
      if (!slot.cropId) {
        tag.className = 'slot-tag';
        tag.textContent = '+ PLANT';
      } else if (slot.stage === 'ripe') {
        tag.className = 'slot-tag ripe';
        tag.textContent = '★ PICK!';
      } else if (slot.stage === 'overgrown') {
        tag.className = 'slot-tag overgrown';
        tag.textContent = '! BOLT';
      } else if (slot.stage === 'dead') {
        tag.className = 'slot-tag dead';
        tag.textContent = '✕ CLEAR';
      } else if (slot.health < 45) {
        tag.className = 'slot-tag warn';
        tag.textContent = `${Math.round(slot.progress * 100)}% !`;
      } else {
        tag.className = 'slot-tag';
        tag.textContent = `${Math.round(slot.progress * 100)}%`;
      }
    });

    if (bayId === state.selectedBay) renderGuide();
  }

  /* -------------------------------------------------------------------
     PIXEL-ART CANVAS RENDERER
     ------------------------------------------------------------------- */
  function drawBayScene(bayId, t) {
    const dom = bayDomMap[bayId];
    if (!dom || dom.locked || !dom.ctx) return;
    const ctx = dom.ctx;
    const W = dom.canvas.width;
    const H = dom.canvas.height;
    const bay = state.bays[bayId];
    const powered = isBayPowered();

    // Backdrop greenhouse pane
    const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
    skyGrad.addColorStop(0, powered ? '#d7f0dd' : '#586d78');
    skyGrad.addColorStop(1, powered ? '#a7cfa9' : '#35434c');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle glass mullions
    ctx.fillStyle = 'rgba(72, 95, 76, 0.16)';
    ctx.fillRect(W * 0.33, 0, 4, H);
    ctx.fillRect(W * 0.66, 0, 4, H);
    ctx.fillRect(0, H * 0.38, W, 3);

    // Overhead LED Light Strip
    if (bayId !== 'wall') {
      const lampColors = ['#e8dfb5', '#ffe17a', '#ffbe4f'];
      ctx.fillStyle = '#3b2c22';
      ctx.fillRect(24, 6, W - 48, 8);
      ctx.fillStyle = powered ? lampColors[bay.light] : '#4a4742';
      ctx.fillRect(30, 11, W - 60, 4);
      if (powered) {
        const coneAlpha = [0.08, 0.16, 0.27][bay.light];
        ctx.fillStyle = `rgba(255, 236, 150, ${coneAlpha})`;
        ctx.beginPath();
        ctx.moveTo(30, 15);
        ctx.lineTo(W - 30, 15);
        ctx.lineTo(W - 6, H - 14);
        ctx.lineTo(6, H - 14);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Water color (affected by Algae / Root Rot)
    const waterColor = bay.algae ? '#5a9442' : (bay.rootRot ? '#6e523a' : '#3fa5cc');
    const waterTop = bay.algae ? '#88c456' : (bay.rootRot ? '#8f7254' : '#7ad6f2');
    const positions = getSlotPositions(bayId);

    // Bay-specific tank/frame geometry
    if (bayId === 'tabletop') {
      // Wooden bench legs
      ctx.fillStyle = '#6c4228';
      ctx.fillRect(24, 118, 12, 30);
      ctx.fillRect(W - 36, 118, 12, 30);
      // Tabletop reservoir
      ctx.fillStyle = '#f2ede0';
      ctx.fillRect(16, 94, W - 32, 26);
      ctx.fillStyle = '#3b2618';
      ctx.strokeStyle = '#3b2618';
      ctx.lineWidth = 3;
      ctx.strokeRect(16, 94, W - 32, 26);
      // Water window
      ctx.fillStyle = waterColor;
      ctx.fillRect(24, 102, W - 48, 12);
      ctx.fillStyle = waterTop;
      ctx.fillRect(24, 102, W - 48, 3);
      // Wooden rim
      ctx.fillStyle = '#8b5734';
      ctx.fillRect(10, 118, W - 20, 8);
    } else if (bayId === 'dwc') {
      // Deep water culture clear tub
      ctx.fillStyle = '#3a342e';
      ctx.fillRect(14, 92, W - 28, 44);
      ctx.fillStyle = waterColor;
      ctx.fillRect(18, 96, W - 36, 36);
      ctx.fillStyle = waterTop;
      ctx.fillRect(18, 96, W - 36, 4);
      // Air stone bubbles
      ctx.fillStyle = 'rgba(235, 252, 255, 0.72)';
      for (let i = 0; i < 10; i++) {
        const bx = 36 + i * 26 + Math.sin(t * 2 + i) * 3;
        const by = 128 - ((t * 26 + i * 11) % 30);
        ctx.fillRect(bx, by, 3, 3);
      }
      // Raft lid
      ctx.fillStyle = '#f0ebe0';
      ctx.fillRect(12, 86, W - 24, 10);
      ctx.strokeStyle = '#3b2618';
      ctx.lineWidth = 2;
      ctx.strokeRect(12, 86, W - 24, 10);
    } else if (bayId === 'nft') {
      // Sloped white PVC channel
      ctx.fillStyle = '#5c4b3b';
      ctx.fillRect(16, 86, 10, 56);
      ctx.fillRect(W - 26, 104, 10, 38);
      ctx.beginPath();
      ctx.moveTo(12, 68);
      ctx.lineTo(W - 12, 88);
      ctx.lineTo(W - 12, 106);
      ctx.lineTo(12, 86);
      ctx.closePath();
      ctx.fillStyle = '#f3f1ea';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#3a2b1d';
      ctx.stroke();
      // Flowing nutrient strip
      ctx.beginPath();
      ctx.moveTo(14, 78);
      ctx.lineTo(W - 14, 98);
      ctx.lineTo(W - 14, 104);
      ctx.lineTo(14, 84);
      ctx.closePath();
      ctx.fillStyle = waterColor;
      ctx.fill();
      // Little flowing shimmer dots
      ctx.fillStyle = waterTop;
      for (let i = 0; i < 7; i++) {
        const f = ((t * 0.45 + i / 7) % 1);
        ctx.fillRect(18 + f * (W - 44), 79 + f * 20, 6, 2);
      }
    } else if (bayId === 'wall') {
      // Vertical rack frame
      ctx.fillStyle = '#4e392a';
      ctx.fillRect(28, 10, 8, H - 18);
      ctx.fillRect(W - 36, 10, 8, H - 18);
      // Two horizontal planter troughs
      for (const ry of [56, 114]) {
        ctx.fillStyle = powered ? '#ffe07a' : '#4a4742';
        ctx.fillRect(36, ry - 44, W - 72, 3);
        ctx.fillStyle = '#ece6d9';
        ctx.fillRect(30, ry, W - 60, 14);
        ctx.fillStyle = waterColor;
        ctx.fillRect(34, ry + 5, W - 68, 5);
        ctx.strokeStyle = '#332215';
        ctx.lineWidth = 2;
        ctx.strokeRect(30, ry, W - 60, 14);
      }
    }

    // Draw pots, roots, and pixel-art crops
    positions.forEach((pos, idx) => {
      const slot = bay.slots[idx];
      const cx = Math.round(pos.x * W);
      const potY = bayId === 'wall'
        ? (idx < 3 ? 56 : 114)
        : (bayId === 'nft' ? Math.round(68 + pos.x * 20) : (bayId === 'dwc' ? 86 : 94));

      // Submerged roots (visible on DWC)
      if (bayId === 'dwc' && slot.cropId && slot.stage !== 'empty') {
        ctx.fillStyle = bay.rootRot ? '#573620' : '#f7f2e1';
        const rLen = 8 + Math.min(24, Math.round(slot.progress * 22));
        for (let r = -6; r <= 6; r += 4) {
          ctx.fillRect(cx + r + Math.sin(t * 2 + r) * 1.2, potY + 10, 2, rLen);
        }
      }

      // Black net cup pot
      ctx.fillStyle = '#2d2926';
      ctx.fillRect(cx - 12, potY - 2, 24, 10);
      ctx.fillStyle = '#47423e';
      ctx.fillRect(cx - 14, potY - 4, 28, 4);

      if (slot.cropId) drawCropSprite(ctx, cx, potY - 4, slot, t, idx);
    });

    // Algae surface blobs
    if (bay.algae) {
      ctx.fillStyle = 'rgba(84, 168, 42, 0.55)';
      for (let i = 0; i < 6; i++) {
        const ax = 28 + ((i * 53 + t * 8) % (W - 56));
        const ay = bayId === 'wall' ? (i % 2 === 0 ? 60 : 118) : 98;
        ctx.fillRect(ax, ay, 14, 5);
      }
    }

    // Power outage dim veil
    if (!powered) {
      ctx.fillStyle = 'rgba(18, 28, 52, 0.34)';
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawCropSprite(ctx, cx, baseY, slot, t, seedOffset) {
    const crop = CROPS[slot.cropId];
    const sway = Math.round(Math.sin(t * 2.2 + seedOffset * 1.4) * 1.2);

    if (slot.stage === 'dead') {
      ctx.fillStyle = '#6e5238';
      ctx.fillRect(cx - 8, baseY - 6, 16, 6);
      ctx.fillStyle = '#4d3724';
      ctx.fillRect(cx - 3, baseY - 12, 6, 6);
      return;
    }

    if (slot.stage === 'seed') {
      ctx.fillStyle = '#d9b56c';
      ctx.fillRect(cx - 3, baseY - 4, 3, 3);
      ctx.fillRect(cx + 2, baseY - 5, 3, 3);
      return;
    }

    if (slot.stage === 'seedling') {
      ctx.fillStyle = '#5da83d';
      ctx.fillRect(cx - 1, baseY - 11, 3, 11);
      ctx.fillStyle = crop.swatch;
      ctx.fillRect(cx - 7 + sway, baseY - 13, 6, 4);
      ctx.fillRect(cx + 2 + sway, baseY - 13, 6, 4);
      return;
    }

    const scale = slot.stage === 'growing' ? 0.78 : (slot.stage === 'overgrown' ? 1.18 : 1.0);
    const leafCol = slot.stage === 'overgrown' ? '#c9b33e' : crop.swatch;
    const darkCol = slot.stage === 'overgrown' ? '#8c761f' : crop.accent;
    const h = Math.round(24 * scale);

    // Stem / body
    ctx.fillStyle = darkCol;
    ctx.fillRect(cx - 2, baseY - Math.round(h * 0.7), 5, Math.round(h * 0.7));

    // Canopy
    ctx.fillStyle = darkCol;
    ctx.fillRect(cx - Math.round(13 * scale) + sway, baseY - h, Math.round(26 * scale), Math.round(15 * scale));
    ctx.fillStyle = leafCol;
    ctx.fillRect(cx - Math.round(11 * scale) + sway, baseY - h - 4, Math.round(22 * scale), Math.round(14 * scale));
    ctx.fillStyle = '#c8f29e';
    ctx.fillRect(cx - 6 + sway, baseY - h - 2, 5, 3);

    // Crop-specific fruit / flower flair when ripe or overgrown
    if (slot.stage === 'ripe' || slot.stage === 'overgrown') {
      if (slot.cropId === 'strawberry') {
        ctx.fillStyle = '#e83e3a';
        ctx.fillRect(cx - 8 + sway, baseY - 12, 5, 6);
        ctx.fillRect(cx + 4 + sway, baseY - 10, 5, 6);
        ctx.fillRect(cx - 1 + sway, baseY - 18, 5, 6);
      } else if (slot.cropId === 'pepper') {
        ctx.fillStyle = '#ff9d26';
        ctx.fillRect(cx - 9 + sway, baseY - 14, 6, 8);
        ctx.fillRect(cx + 3 + sway, baseY - 12, 6, 8);
      }
      if (slot.stage === 'overgrown') {
        // Tall bolt stalk
        ctx.fillStyle = '#ffe159';
        ctx.fillRect(cx - 1 + sway, baseY - h - 18, 3, 15);
        ctx.fillRect(cx - 4 + sway, baseY - h - 22, 9, 5);
      } else if (Math.sin(t * 7 + seedOffset) > 0.15) {
        // Sparkle pixels on ripe harvestable crop!
        ctx.fillStyle = '#fff9c4';
        ctx.fillRect(cx - 12, baseY - h - 8, 3, 3);
        ctx.fillRect(cx + 10, baseY - h - 3, 3, 3);
        ctx.fillRect(cx, baseY - h - 12, 3, 3);
      }
    }
  }

  function drawTitleArt() {
    const c = $('title-art');
    if (!c) return;
    const ctx = c.getContext('2d');
    const W = c.width, H = c.height;
    ctx.clearRect(0, 0, W, H);
    // Wooden frame
    ctx.fillStyle = '#73482b';
    ctx.fillRect(0, 38, W, 14);
    ctx.fillStyle = '#472b19';
    ctx.fillRect(0, 37, W, 2);
    // White hydro trough
    ctx.fillStyle = '#f2ebda';
    ctx.fillRect(14, 28, W - 28, 12);
    ctx.fillStyle = '#41a6cc';
    ctx.fillRect(18, 32, W - 36, 5);
    ctx.fillStyle = '#8be0f7';
    ctx.fillRect(18, 32, W - 36, 2);
    // Overhead LED bar
    ctx.fillStyle = '#3b2c22';
    ctx.fillRect(22, 2, W - 44, 4);
    ctx.fillStyle = '#ffe378';
    ctx.fillRect(26, 6, W - 52, 2);
    ctx.fillStyle = 'rgba(255, 240, 155, 0.22)';
    ctx.fillRect(26, 8, W - 52, 20);
    // 4 cute crops
    const colors = ['#8ed968', '#3b8c52', '#e34e49', '#f29a2e'];
    [32, 64, 96, 128].forEach((x, i) => {
      ctx.fillStyle = '#2d2926';
      ctx.fillRect(x - 6, 26, 12, 4);
      ctx.fillStyle = '#4f9937';
      ctx.fillRect(x - 7, 16, 14, 10);
      ctx.fillStyle = colors[i];
      ctx.fillRect(x - 5, 13, 10, 8);
      ctx.fillStyle = '#d4f7b0';
      ctx.fillRect(x - 3, 14, 3, 2);
    });
  }

  /* -------------------------------------------------------------------
     SECRET ADMIN PANEL (3× click green lemon icon + hold)
     ------------------------------------------------------------------- */
  let adminTapCount = 0;
  let adminLastTap = 0;
  let adminHoldTimer = null;

  function setupAdminTrigger() {
    const leaf = $('brand-leaf');
    if (!leaf) return;

    const clearHold = () => {
      if (adminHoldTimer) {
        clearTimeout(adminHoldTimer);
        adminHoldTimer = null;
      }
      leaf.classList.remove('holding');
    };

    leaf.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      ensureAudio();
      const now = Date.now();
      if (now - adminLastTap > 1600) {
        adminTapCount = 0;
      }
      if (adminTapCount >= 3) {
        // 3 clicks completed — hold to unlock Admin Console!
        leaf.classList.add('holding');
        adminHoldTimer = setTimeout(() => {
          clearHold();
          adminTapCount = 0;
          openAdminPanel();
        }, 650);
      } else {
        leaf.dataset.downAt = String(now);
      }
    });

    leaf.addEventListener('pointerup', () => {
      const now = Date.now();
      if (adminHoldTimer) {
        // Released too early before completing hold
        clearHold();
        adminTapCount = 0;
        return;
      }
      const downAt = Number(leaf.dataset.downAt || 0);
      if (downAt && now - downAt < 500) {
        adminTapCount++;
        adminLastTap = now;
      }
      delete leaf.dataset.downAt;
    });

    leaf.addEventListener('pointerleave', clearHold);
    leaf.addEventListener('pointercancel', clearHold);
  }

  function adminLog(msg) {
    const el = $('admin-status');
    if (el) el.textContent = msg;
  }

  function syncAdminButtons() {
    $('admin-day-input').value = String(state.day);
    $('admin-freeze-time').textContent = `FREEZE: ${state.freezeTime ? 'ON' : 'OFF'}`;
    $('admin-toggle-chall').textContent = `CHALL: ${state.challengesEnabled ? 'ON' : 'OFF'}`;
    $('admin-toggle-pro').textContent = `PRO: ${state.proMode ? 'ON' : 'OFF'}`;
  }

  function openAdminPanel() {
    adminOpen = true;
    sfx.admin();
    syncAdminButtons();
    adminLog('Admin Test Console active — simulation paused while open.');
    $('modal-admin').classList.remove('hidden');
  }

  function closeAdminPanel() {
    adminOpen = false;
    $('modal-admin').classList.add('hidden');
    if (state.mode === 'shop-live' || state.mode === 'shop-between') {
      renderShopHeader();
      renderShopItems();
    }
    updateHUD();
  }

  function bindAdminControls() {
    $('btn-close-admin').addEventListener('click', closeAdminPanel);

    const getCashAmt = () => Math.max(0, Math.round(Number($('admin-cash-input').value) || 0));

    $('admin-add-cash').addEventListener('click', () => {
      const amt = getCashAmt();
      state.cash += amt;
      updateHUD();
      if (!$('modal-shop').classList.contains('hidden')) { renderShopHeader(); renderShopItems(); }
      adminLog(`Added +${fmtMoney(amt)} → Cash is now ${fmtMoney(state.cash)}.`);
    });

    $('admin-set-cash').addEventListener('click', () => {
      const amt = getCashAmt();
      state.cash = amt;
      updateHUD();
      if (!$('modal-shop').classList.contains('hidden')) { renderShopHeader(); renderShopItems(); }
      adminLog(`Set cash to ${fmtMoney(state.cash)}.`);
    });

    document.querySelectorAll('[data-admin-cash]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const amt = Number(btn.dataset.adminCash) || 0;
        state.cash += amt;
        updateHUD();
        if (!$('modal-shop').classList.contains('hidden')) { renderShopHeader(); renderShopItems(); }
        adminLog(`Added +${fmtMoney(amt)} → Cash is now ${fmtMoney(state.cash)}.`);
      });
    });

    $('admin-meet-quota').addEventListener('click', () => {
      state.dayRevenue = Math.max(state.dayRevenue, state.dayQuota + state.dayDebtStart);
      state.quotaDebt = 0;
      updateHUD();
      adminLog(`Quota filled! Revenue is now ${fmtMoney(state.dayRevenue)}.`);
    });

    $('admin-clear-debt').addEventListener('click', () => {
      state.dayDebtStart = 0;
      state.quotaDebt = 0;
      updateHUD();
      adminLog('Cleared all carried missed-quota DEBT.');
    });

    $('admin-reset-leniency').addEventListener('click', () => {
      state.leniencyLeft = 1;
      updateHUD();
      adminLog('Reset 1-day GRACE leniency back to 1.');
    });

    $('admin-set-day').addEventListener('click', () => {
      const d = Math.max(1, Math.floor(Number($('admin-day-input').value) || 1));
      state.day = d;
      state.dayQuota = getQuotaForDay(d);
      updateHUD();
      if (!$('modal-shop').classList.contains('hidden')) { renderShopHeader(); renderShopItems(); }
      adminLog(`Jumped to Day ${d} (Quota ${fmtMoney(state.dayQuota)}, Midday markup ${getMarkupPercentText()}).`);
    });

    $('admin-time-plus').addEventListener('click', () => {
      state.timeLeft = Math.min(300, state.timeLeft + 15);
      updateHUD();
      adminLog(`Added +15s → Clock: ${fmtClock(state.timeLeft)}.`);
    });

    $('admin-time-minus').addEventListener('click', () => {
      state.timeLeft = Math.max(1, state.timeLeft - 15);
      updateHUD();
      adminLog(`Subtracted −15s → Clock: ${fmtClock(state.timeLeft)}.`);
    });

    $('admin-freeze-time').addEventListener('click', () => {
      state.freezeTime = !state.freezeTime;
      syncAdminButtons();
      adminLog(`Day timer freeze ${state.freezeTime ? 'ENABLED' : 'DISABLED'}.`);
    });

    $('admin-end-day').addEventListener('click', () => {
      closeAdminPanel();
      if (state.mode === 'playing' || state.mode === 'shop-live') {
        state.timeLeft = 0;
        endDay();
      }
    });

    $('admin-toggle-chall').addEventListener('click', () => {
      state.challengesEnabled = !state.challengesEnabled;
      syncTitleToggles();
      syncAdminButtons();
      updateHUD();
      adminLog(`Random Challenges ${state.challengesEnabled ? 'ON' : 'OFF'}.`);
    });

    $('admin-toggle-pro').addEventListener('click', () => {
      state.proMode = !state.proMode;
      syncTitleToggles();
      syncAdminButtons();
      renderGuide();
      for (const id of BAY_ORDER) updateBayUI(id);
      updateHUD();
      adminLog(`Pro Mode ${state.proMode ? 'ON' : 'OFF'}.`);
    });

    $('admin-restock-supplies').addEventListener('click', () => {
      for (const sup of SUPPLIES_DEF) state.supplies[sup.id] += 10;
      renderSupplies();
      for (const id of BAY_ORDER) updateBayUI(id);
      adminLog('Added +10 to all supplies!');
    });

    $('admin-restock-seeds').addEventListener('click', () => {
      for (const id of CROP_ORDER) state.seeds[id] += 10;
      renderSeeds();
      adminLog('Added +10 to all seed packs!');
    });

    $('admin-unlock-bays').addEventListener('click', () => {
      for (const id of BAY_ORDER) state.bays[id].unlocked = true;
      buildBayCards();
      adminLog('Unlocked all 4 hydroponic bays!');
    });

    $('admin-max-upgrades').addEventListener('click', () => {
      for (const up of UPGRADES_DEF) state.upgrades[up.id] = up.max;
      updateBreakerUI();
      if (!$('modal-shop').classList.contains('hidden')) renderShopItems();
      adminLog('Maxed out all equipment upgrades!');
    });

    $('admin-ripen-all').addEventListener('click', () => {
      let count = 0;
      for (const id of BAY_ORDER) {
        const bay = state.bays[id];
        if (!bay.unlocked) continue;
        for (const s of bay.slots) {
          if (s.cropId && s.stage !== 'dead') {
            s.progress = 1;
            s.stage = 'ripe';
            s.boltTimer = 0;
            count++;
          }
        }
        updateBayUI(id);
      }
      adminLog(`Instantly ripened ${count} planted crop(s)!`);
    });

    $('admin-heal-all').addEventListener('click', () => {
      let count = 0;
      for (const id of BAY_ORDER) {
        const bay = state.bays[id];
        if (!bay.unlocked) continue;
        for (const s of bay.slots) {
          if (s.cropId && s.stage !== 'dead') { s.health = 100; count++; }
        }
        updateBayUI(id);
      }
      adminLog(`Restored HP to 100% on ${count} crop(s)!`);
    });

    $('admin-stabilize-bays').addEventListener('click', () => {
      for (const id of BAY_ORDER) {
        const bay = state.bays[id];
        bay.ph = 6.0;
        bay.ec = 1.5;
        updateBayUI(id);
      }
      adminLog('Set all bays to pH 6.0 / EC 1.5.');
    });

    $('admin-clear-dead').addEventListener('click', () => {
      let cleared = 0;
      for (const id of BAY_ORDER) {
        const bay = state.bays[id];
        bay.slots.forEach((s, i) => {
          if (s.stage === 'dead') { bay.slots[i] = createEmptySlot(); cleared++; }
        });
        updateBayUI(id);
      }
      adminLog(`Cleared ${cleared} dead pot(s).`);
    });

    const getBayTarget = () => $('admin-bay-select').value;
    $('admin-trig-algae').addEventListener('click', () => {
      triggerHazard('algae', getBayTarget());
      adminLog(`Triggered Algae bloom (${getBayTarget()}).`);
    });
    $('admin-trig-rot').addEventListener('click', () => {
      triggerHazard('rootRot', getBayTarget());
      adminLog(`Triggered Root Rot (${getBayTarget()}).`);
    });
    $('admin-trig-clog').addEventListener('click', () => {
      triggerHazard('clog', getBayTarget());
      adminLog(`Triggered Clogged Pump (${getBayTarget()}).`);
    });
    $('admin-trig-outage').addEventListener('click', () => {
      triggerHazard('outage');
      adminLog('Triggered Power Outage!');
    });
    $('admin-restore-power').addEventListener('click', () => {
      state.powerOn = true;
      updateBreakerUI();
      adminLog('Power restored (breaker ON).');
    });
    $('admin-clear-hazards').addEventListener('click', () => {
      state.powerOn = true;
      for (const id of BAY_ORDER) {
        const bay = state.bays[id];
        bay.algae = false;
        bay.scrubHits = 0;
        bay.rootRot = false;
        bay.clogged = false;
        bay.flushHits = 0;
        updateBayUI(id);
      }
      updateBreakerUI();
      adminLog('Cleared all hazards & restored power!');
    });
  }

  /* -------------------------------------------------------------------
     EVENT LISTENERS & MAIN LOOP
     ------------------------------------------------------------------- */
  function syncTitleToggles() {
    const ch = $('toggle-challenges');
    ch.dataset.state = state.challengesEnabled ? 'on' : 'off';
    ch.className = `px-toggle ${state.challengesEnabled ? 'on' : 'off'}`;
    ch.textContent = state.challengesEnabled ? 'ON' : 'OFF';

    const pr = $('toggle-pro');
    pr.dataset.state = state.proMode ? 'on' : 'off';
    pr.className = `px-toggle ${state.proMode ? 'on' : 'off'}`;
    pr.textContent = state.proMode ? 'ON' : 'OFF';
  }

  function togglePause() {
    ensureAudio();
    if (state.mode === 'playing') {
      state.mode = 'paused';
      $('modal-pause').classList.remove('hidden');
      setBodyState('state-paused');
      updateHUD();
    } else if (state.mode === 'paused') {
      state.mode = 'playing';
      $('modal-pause').classList.add('hidden');
      setBodyState('state-playing');
      updateHUD();
    }
  }

  function bindGlobalEvents() {
    // Title screen toggles & start
    $('toggle-challenges').addEventListener('click', () => {
      ensureAudio(); sfx.click();
      state.challengesEnabled = !state.challengesEnabled;
      syncTitleToggles();
    });
    $('toggle-pro').addEventListener('click', () => {
      ensureAudio(); sfx.click();
      state.proMode = !state.proMode;
      syncTitleToggles();
    });
    $('btn-start').addEventListener('click', startNewGame);

    // HUD controls
    $('btn-open-shop').addEventListener('click', openMiddayShop);
    $('btn-close-shop').addEventListener('click', closeMiddayShop);
    $('btn-resume-day').addEventListener('click', closeMiddayShop);
    $('btn-next-day').addEventListener('click', startNextDay);

    $('btn-mute').addEventListener('click', () => {
      ensureAudio();
      state.muted = !state.muted;
      updateHUD();
    });
    $('btn-pause').addEventListener('click', togglePause);
    $('btn-resume').addEventListener('click', togglePause);
    $('btn-restart-pause').addEventListener('click', startNewGame);

    $('btn-breaker').addEventListener('click', flipBreaker);

    // Help modal
    const openHelp = () => { ensureAudio(); sfx.click(); $('modal-help').classList.remove('hidden'); };
    const closeHelp = () => $('modal-help').classList.add('hidden');
    $('btn-help-hud').addEventListener('click', openHelp);
    $('btn-help-title').addEventListener('click', openHelp);
    $('btn-close-help').addEventListener('click', closeHelp);
    $('btn-close-help-2').addEventListener('click', closeHelp);

    // Game Over modal
    $('btn-retry').addEventListener('click', startNewGame);
    $('btn-to-title').addEventListener('click', () => {
      hideAllModals();
      state.mode = 'title';
      setBodyState('state-title');
      $('modal-title').classList.remove('hidden');
      updateHUD();
    });

    // Shop tabs
    document.querySelectorAll('.shop-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        ensureAudio(); sfx.click();
        shopTab = btn.dataset.tab;
        renderShopItems();
      });
    });

    // Mobile bottom navigation bar
    document.querySelectorAll('.mobile-nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        ensureAudio(); sfx.click();
        setMobileTab(btn.dataset.tab);
      });
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      const key = e.key.toLowerCase();
      if (key === 'escape') {
        if (adminOpen) closeAdminPanel();
        else if (!$('modal-help').classList.contains('hidden')) closeHelp();
        else if (state.mode === 'shop-live') closeMiddayShop();
        return;
      }
      if (key === 'm') {
        state.muted = !state.muted;
        updateHUD();
      } else if (key === 'p') {
        togglePause();
      } else if (key === 'b' && (state.mode === 'playing' || state.mode === 'shop-live')) {
        flipBreaker();
      } else if (key === 's' && (state.mode === 'playing' || state.mode === 'shop-live')) {
        openMiddayShop();
      } else if (['1', '2', '3', '4', '5'].includes(key)) {
        selectSeed(CROP_ORDER[Number(key) - 1]);
      }
    });

    // Recompute ticker scroll smoothly on resize / rotate
    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(updateTickerScroll, 120);
    });

    setupAdminTrigger();
    bindAdminControls();
  }

  function gameLoop(ts) {
    if (!lastFrameTs) lastFrameTs = ts;
    const rawDt = Math.min(0.1, (ts - lastFrameTs) / 1000);
    lastFrameTs = ts;
    animClock += rawDt;

    if (!adminOpen) {
      if (state.mode === 'playing') {
        stepSimulation(rawDt);
      } else if (state.mode === 'shop-live') {
        stepSimulation(rawDt * MIDDAY_SLOW_SCALE);
      }
    }

    // Smooth 10Hz UI sync (HUD, gauges, slot tags) + live canvas animations
    uiTickAccum += rawDt;
    if (uiTickAccum >= 0.1) {
      uiTickAccum = 0;
      if (state.mode === 'playing' || state.mode === 'shop-live') {
        updateHUD();
        for (const id of BAY_ORDER) updateBayUI(id);
      }
    }

    for (const id of BAY_ORDER) {
      if (state.bays[id]?.unlocked) drawBayScene(id, animClock);
    }

    requestAnimationFrame(gameLoop);
  }

  /* -------------------------------------------------------------------
     BOOT
     ------------------------------------------------------------------- */
  function init() {
    drawTitleArt();
    syncTitleToggles();
    buildBayCards();
    renderSupplies();
    renderSeeds();
    renderGuide();
    updateBreakerUI();
    updateBestDisplay();
    updateHUD();
    bindGlobalEvents();
    setTicker('Welcome to Grow It! Garden! Click START DAY 1 to begin growing.');
    requestAnimationFrame(gameLoop);
  }

  init();
})();