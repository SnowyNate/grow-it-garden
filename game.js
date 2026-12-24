/* =====================================================================
   GROW IT! GARDEN — Hydroponics Simulator (game.js)
   Features:
   - Animated sparkling title screen pixel diorama (240x72)
   - Exponential daily quotas + heavy-feeder EC drain scaling
   - Rotating daily Market Demand, Oversupply Saturation & Chef's Orders
   - Auto-save & resume run via localStorage (+ live ● SAVED indicator)
   - Midday Live Shop (0.25x slow-mo timer + +25% to 2x dynamic markup)
   - 1-day quota leniency per run with auto-paid missed-quota debt
   - Smooth scrolling ticker + mobile tabbed bottom nav
   - Rich Web Audio SFX pack (pours, fizz, wrench, chimes, order fanfare)
   - Secret Admin Test Console (click top-left lemon icon 3x, then hold)
   ===================================================================== */

(() => {
  'use strict';

  /* -------------------------------------------------------------------
     CONSTANTS & GAME DATA
     ------------------------------------------------------------------- */
  const DAY_DURATION = 60; // seconds per day
  const MIDDAY_SLOW_SCALE = 0.25; // shop slow-mo multiplier
  const BEST_STORAGE_KEY = 'growItGardenBest_v2';
  const SAVE_STORAGE_KEY = 'growItGardenSave_v3';
  const SAVE_VERSION = 3;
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
      ecDrain: 0.78,
      boltsFastInHigh: true,
      note: 'Light feeder. Bolts fast in High light!'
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
      ecDrain: 1.12,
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
      ecDrain: 1.0,
      boltsFastInHigh: false,
      note: 'Loves bright LEDs & steady pH.'
    },
    strawberry: {
      id: 'strawberry',
      name: 'Strawberry',
      key: '4',
      swatch: '#e34e49',
      accent: '#9c2420',
      seedPrice: 10,
      seedPack: 3,
      payout: 32,
      growTime: 34,
      boltTime: 16,
      ph: [5.5, 6.2],
      ec: [1.4, 2.0],
      light: 2, // High
      ecDrain: 1.45,
      boltsFastInHigh: false,
      note: 'Sweet high-margin berries. Moderate drain.'
    },
    pepper: {
      id: 'pepper',
      name: 'Pepper',
      key: '5',
      swatch: '#f29a2e',
      accent: '#b55e12',
      seedPrice: 12,
      seedPack: 2,
      payout: 38,
      growTime: 38,
      boltTime: 18,
      ph: [6.0, 6.5],
      ec: [2.0, 2.8],
      light: 2, // High
      ecDrain: 2.05,
      boltsFastInHigh: false,
      note: 'Heavy feeder — drains EC fast!'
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
    { id: 'dosing',  name: 'Auto-Doser',      max: 2, basePrice: 115, step: 80, desc: 'Slows pH & EC drift by 30% per level.' },
    { id: 'leds',    name: 'Full-Spec LEDs',  max: 2, basePrice: 100, step: 75, desc: 'Boosts crop growth speed by +18% per level.' },
    { id: 'market',  name: 'Farmers Market',  max: 2, basePrice: 130, step: 95, desc: 'Increases all harvest payouts by +15% per level.' },
    { id: 'uv',      name: 'UV Sterilizer',   max: 2, basePrice: 110, step: 75, desc: 'Reduces hazard spawn rate by 35% per level.' }
  ];

  /* -------------------------------------------------------------------
     AUDIO (Rich Cozy Web Audio Synth)
     ------------------------------------------------------------------- */
  let audioCtx = null;
  let noiseBuf = null;
  let lastRipeChimeTs = 0;
  let lastUrgentSecond = -1;

  function ensureAudio() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      } catch (_) {}
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    if (audioCtx && !noiseBuf) {
      try {
        const len = Math.floor(audioCtx.sampleRate * 0.45);
        noiseBuf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      } catch (_) {}
    }
  }

  function playTone(freq, dur = 0.08, type = 'square', gainVal = 0.045, slideTo = null, delay = 0) {
    if (state.muted || !audioCtx) return;
    try {
      const start = audioCtx.currentTime + delay;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), start + dur);
      gain.gain.setValueAtTime(gainVal, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.015);
    } catch (_) {}
  }

  function playNoise(dur = 0.12, filterType = 'bandpass', freqStart = 900, freqEnd = 450, gainVal = 0.05, q = 1.5, delay = 0) {
    if (state.muted || !audioCtx || !noiseBuf) return;
    try {
      const start = audioCtx.currentTime + delay;
      const src = audioCtx.createBufferSource();
      src.buffer = noiseBuf;
      const filter = audioCtx.createBiquadFilter();
      filter.type = filterType;
      filter.Q.setValueAtTime(q, start);
      filter.frequency.setValueAtTime(freqStart, start);
      if (freqEnd !== null) filter.frequency.exponentialRampToValueAtTime(Math.max(80, freqEnd), start + dur);
      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(gainVal, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      src.start(start);
      src.stop(start + dur + 0.02);
    } catch (_) {}
  }

  const sfx = {
    click:   () => playTone(520, 0.04, 'triangle', 0.038, 630),
    plant:   () => {
      playNoise(0.055, 'lowpass', 650, 260, 0.045, 0.9);
      playTone(300, 0.08, 'triangle', 0.05, 510, 0.02);
    },
    phDose:  (isUp) => {
      playTone(isUp ? 480 : 410, 0.075, 'sine', 0.05, isUp ? 690 : 270);
      playTone(isUp ? 740 : 320, 0.05, 'triangle', 0.03, null, 0.055);
    },
    waterPour: () => {
      playNoise(0.18, 'bandpass', 1100, 420, 0.075, 1.1);
      playTone(280, 0.09, 'sine', 0.025, 420, 0.05);
    },
    nutrientDose: () => {
      playTone(330, 0.06, 'sine', 0.045, 440);
      playTone(460, 0.07, 'sine', 0.045, 590, 0.06);
    },
    h2o2Fizz: () => {
      playNoise(0.28, 'highpass', 2400, 4600, 0.06, 0.8);
      playTone(660, 0.08, 'triangle', 0.04, 990, 0.07);
      playTone(990, 0.11, 'triangle', 0.04, 1320, 0.15);
    },
    lightSwitch: (level) => {
      const f = [360, 480, 640][level] || 480;
      playTone(f * 0.7, 0.03, 'square', 0.025);
      playTone(f, 0.08, 'triangle', 0.04, f * 1.22, 0.025);
    },
    scrub: () => {
      playNoise(0.08, 'bandpass', 1900, 950, 0.07, 1.8);
      playTone(260, 0.04, 'triangle', 0.025, 340);
    },
    wrench: () => {
      playTone(760, 0.05, 'square', 0.025, 620);
      playTone(1180, 0.08, 'triangle', 0.04, 880, 0.01);
    },
    breakerOff: () => {
      playTone(220, 0.14, 'sawtooth', 0.045, 65);
      playNoise(0.07, 'lowpass', 700, 200, 0.06);
    },
    breakerOn: () => {
      playNoise(0.05, 'bandpass', 1200, 600, 0.05);
      playTone(190, 0.14, 'triangle', 0.05, 520, 0.025);
      playTone(520, 0.1, 'sine', 0.035, 660, 0.1);
    },
    harvest: () => {
      playTone(523, 0.07, 'triangle', 0.06);
      playTone(659, 0.08, 'triangle', 0.06, null, 0.055);
      playTone(784, 0.13, 'triangle', 0.055, null, 0.11);
    },
    ripeChime: () => {
      const now = performance.now();
      if (now - lastRipeChimeTs < 450) return;
      lastRipeChimeTs = now;
      playTone(880, 0.09, 'sine', 0.028);
      playTone(1318, 0.12, 'sine', 0.024, null, 0.06);
    },
    orderComplete: () => {
      [523, 659, 784, 1046, 1318].forEach((f, i) => {
        playTone(f, 0.14, 'triangle', 0.055, null, i * 0.06);
      });
    },
    marketBell: () => {
      playTone(1046, 0.22, 'sine', 0.045);
      playTone(2092, 0.14, 'sine', 0.018);
      playTone(1318, 0.26, 'sine', 0.04, null, 0.09);
    },
    buy: () => {
      playTone(587, 0.06, 'square', 0.032);
      playTone(880, 0.11, 'triangle', 0.048, null, 0.055);
      playTone(1174, 0.09, 'sine', 0.03, null, 0.11);
    },
    hazard: () => {
      playTone(210, 0.14, 'sawtooth', 0.038, 135);
      playTone(195, 0.18, 'sawtooth', 0.038, 115, 0.17);
    },
    fix: () => {
      playTone(392, 0.06, 'triangle', 0.05);
      playTone(523, 0.07, 'triangle', 0.05, null, 0.055);
      playTone(659, 0.11, 'triangle', 0.055, null, 0.11);
    },
    dayWin: () => {
      [523, 659, 784, 1046].forEach((f, i) => playTone(f, 0.14, 'triangle', 0.055, null, i * 0.085));
    },
    grace: () => {
      [392, 349, 311, 349].forEach((f, i) => playTone(f, 0.15, 'sawtooth', 0.03, null, i * 0.105));
    },
    lose: () => {
      [330, 294, 247, 196].forEach((f, i) => playTone(f, 0.22, 'sawtooth', 0.035, null, i * 0.14));
    },
    tickUrgent: (sec) => {
      playTone(sec <= 3 ? 980 : 760, 0.035, 'square', 0.022);
    },
    admin: () => {
      [440, 554, 659, 880].forEach((f, i) => playTone(f, 0.08, 'square', 0.028, null, i * 0.045));
    }
  };

  /* -------------------------------------------------------------------
     STATE & PERSISTENCE
     ------------------------------------------------------------------- */
  let state = createInitialState(true, false, false);
  let bestStats = loadBest();
  let shopTab = 'supplies';
  let adminOpen = false;
  let lastFrameTs = 0;
  let animClock = 0;
  let uiTickAccum = 0;
  let autoSaveAccum = 0;
  let savePulseTimer = null;
  let lastTickerMsg = '';
  let bayDomMap = {}; // bayId -> cached DOM references

  // Title screen pollen motes (pre-seeded for cozy drifting animation)
  const TITLE_POLLEN = Array.from({ length: 16 }, (_, i) => ({
    x: ((i * 19.3) % 232) + 4,
    y: (i * 13.7) % 68,
    speed: 4 + (i % 5) * 1.4,
    drift: 0.8 + (i % 4) * 0.4,
    phase: i * 0.9
  }));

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

  /* Exponential daily quotas: $50, $75, $115, $170, $260, $395, $595, $895... */
  function getQuotaForDay(day) {
    const d = Math.max(1, day);
    return Math.round((50 * Math.pow(1.51, d - 1)) / 5) * 5;
  }

  function createDefaultMarket() {
    return { lettuce: 1.0, spinach: 1.0, basil: 1.0, strawberry: 1.0, pepper: 1.0 };
  }

  function createDefaultCounts() {
    return { lettuce: 0, spinach: 0, basil: 0, strawberry: 0, pepper: 0 };
  }

  function createInitialState(challengesEnabled, proMode, muted) {
    const bays = {};
    for (const id of BAY_ORDER) bays[id] = createBay(BAYS_DEF[id]);
    const st = {
      mode: 'title', // title | playing | shop-live | shop-between | paused | gameover
      day: 1,
      timeLeft: DAY_DURATION,
      freezeTime: false,
      cash: 20,
      dayRevenue: 0,
      dayQuota: getQuotaForDay(1),
      dayDebtStart: 0,
      quotaDebt: 0,
      leniencyLeft: 1,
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
      market: createDefaultMarket(),
      lastHotCrop: null,
      saturation: createDefaultCounts(),
      harvestedToday: createDefaultCounts(),
      chefOrder: { items: [], bonus: 20, claimed: false },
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
    return st;
  }

  /* -------------------------------------------------------------------
     MARKET DEMAND, SATURATION & CHEF'S ORDER
     ------------------------------------------------------------------- */
  function rollMarketDemand(isDayStart = true) {
    const next = createDefaultMarket();
    let hot, up, low;

    if (state.day === 1 && isDayStart) {
      // Friendly Day 1 board featuring starter seeds, hinting at pepper slumps
      const starters = ['lettuce', 'spinach'];
      hot = starters[Math.floor(Math.random() * starters.length)];
      up = starters.find((c) => c !== hot);
      low = Math.random() < 0.5 ? 'pepper' : 'strawberry';
    } else {
      const pool = CROP_ORDER.filter((c) => c !== state.lastHotCrop);
      hot = pool[Math.floor(Math.random() * pool.length)];

      const upPool = CROP_ORDER.filter((c) => c !== hot);
      up = upPool[Math.floor(Math.random() * upPool.length)];

      // Slightly bias LOW toward heavily saturated crops or Pepper/Strawberry
      const lowPool = CROP_ORDER.filter((c) => c !== hot && c !== up);
      low = lowPool[Math.floor(Math.random() * lowPool.length)];
    }

    next[hot] = 1.6;
    next[up] = 1.25;
    next[low] = 0.65;
    state.market = next;
    state.lastHotCrop = hot;
  }

  function decaySaturationForNewDay() {
    for (const id of CROP_ORDER) {
      const sold = state.harvestedToday[id] || 0;
      const cur = state.saturation[id] || 0;
      if (sold === 0) {
        // Giving a crop a rest clears oversupply fast!
        state.saturation[id] = Math.max(0, cur - 3);
      } else if (sold <= 2) {
        state.saturation[id] = Math.max(0, cur - 1);
      }
      // If sold 3+ in one day, oversupply persists into the next day!
      state.harvestedToday[id] = 0;
    }
  }

  function generateChefOrder() {
    const items = [];
    if (state.day === 1) {
      items.push({ cropId: 'lettuce', need: 1, got: 0 });
      items.push({ cropId: 'spinach', need: 1, got: 0 });
    } else {
      const numCrops = state.day >= 4 ? 3 : 2;
      const qtyBase = state.day >= 6 ? 2 : 1;
      // Shuffle crops with mild preference away from saturated ones
      const shuffled = [...CROP_ORDER].sort(() => Math.random() - 0.5);
      // Day 2 keeps at least 1 affordable crop in the order
      const pick = state.day === 2
        ? ['lettuce', shuffled.find((c) => c !== 'lettuce' && c !== 'pepper') || 'basil']
        : shuffled.slice(0, numCrops);

      for (const cropId of pick) {
        const extra = (state.day >= 3 && state.day < 6 && cropId === 'lettuce') ? 1 : 0;
        items.push({ cropId, need: qtyBase + extra, got: 0 });
      }
    }
    const bonus = Math.max(15, Math.round((state.dayQuota * 0.34) / 5) * 5);
    state.chefOrder = { items, bonus, claimed: false };
  }

  function getSaturationMult(satCount) {
    if (satCount <= 1) return 1.0;
    return Math.max(0.28, Math.pow(0.84, satCount - 1));
  }

  function getCropMarketInfo(cropId) {
    const marketMult = state.market?.[cropId] ?? 1.0;
    const satCount = state.saturation?.[cropId] ?? 0;
    const satMult = getSaturationMult(satCount);
    const mult = Math.max(0.25, Math.min(1.85, marketMult * satMult));

    let status = 'norm';
    let label = `${mult.toFixed(2)}×`;
    let shortTag = `${mult.toFixed(1)}×`;

    if (satCount >= 2 && (satMult <= 0.72 || mult < 0.92)) {
      status = 'sat';
      label = `SAT ${mult.toFixed(2)}×`;
      shortTag = `↓${mult.toFixed(1)}×`;
    } else if (mult >= 1.4) {
      status = 'hot';
      label = `HOT ${mult.toFixed(2)}×`;
      shortTag = `🔥${mult.toFixed(1)}×`;
    } else if (mult >= 1.15) {
      status = 'up';
      label = `UP ${mult.toFixed(2)}×`;
      shortTag = `▲${mult.toFixed(1)}×`;
    } else if (mult <= 0.75) {
      status = 'low';
      label = `LOW ${mult.toFixed(2)}×`;
      shortTag = `▼${mult.toFixed(1)}×`;
    }

    return { mult, marketMult, satMult, satCount, status, label, shortTag };
  }

  function advanceChefOrder(cropId, slotEl) {
    const order = state.chefOrder;
    if (!order || order.claimed || !order.items.length) return;

    let progressed = false;
    for (const item of order.items) {
      if (item.cropId === cropId && item.got < item.need) {
        item.got++;
        progressed = true;
        break;
      }
    }
    if (!progressed) return;

    const allDone = order.items.every((it) => it.got >= it.need);
    if (allDone && !order.claimed) {
      order.claimed = true;
      const bonus = order.bonus;
      state.cash += bonus;
      state.dayRevenue += bonus;
      state.totalRevenue += bonus;
      updateDebtFromRevenue();
      sfx.orderComplete();
      if (slotEl) {
        const r = slotEl.getBoundingClientRect();
        spawnPopup(`CHEF ORDER +$${bonus}!`, r.left + r.width / 2, Math.max(60, r.top - 16), 'bonus');
      }
      setTicker(`👨‍🍳 Chef's Order complete! Instant bonus +$${bonus} added to cash & quota!`);
    }
    renderMarketBar();
  }

  /* -------------------------------------------------------------------
     LOCAL STORAGE: BEST STATS & AUTO-SAVE RUN
     ------------------------------------------------------------------- */
  function loadBest() {
    try {
      const raw = localStorage.getItem(BEST_STORAGE_KEY);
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
      try { localStorage.setItem(BEST_STORAGE_KEY, JSON.stringify(bestStats)); } catch (_) {}
    }
    updateBestDisplay();
  }

  function flashSaveIndicator(mode = 'saved') {
    const el = $('save-indicator');
    if (!el) return;
    if (savePulseTimer) clearTimeout(savePulseTimer);
    if (mode === 'saving') {
      el.textContent = '● SAVING';
      el.classList.remove('saved-pulse');
      el.classList.add('saving');
    } else if (mode === 'off') {
      el.textContent = '○ NO SAVE';
      el.classList.remove('saved-pulse', 'saving');
    } else {
      el.textContent = '● SAVED';
      el.classList.remove('saving');
      el.classList.add('saved-pulse');
      savePulseTimer = setTimeout(() => {
        el.classList.remove('saved-pulse');
      }, 900);
    }
  }

  function saveRun(silent = false) {
    if (!['playing', 'shop-live', 'shop-between', 'paused'].includes(state.mode)) return false;
    try {
      const payload = {
        version: SAVE_VERSION,
        savedAt: Date.now(),
        state
      };
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
      if (!silent) flashSaveIndicator('saved');
      return true;
    } catch (_) {
      return false;
    }
  }

  function clearSavedRun() {
    try { localStorage.removeItem(SAVE_STORAGE_KEY); } catch (_) {}
    flashSaveIndicator('off');
    updateTitleSaveBox();
  }

  function loadSavedRunRaw() {
    try {
      const raw = localStorage.getItem(SAVE_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.state || typeof parsed.state.day !== 'number') return null;
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function hydrateSavedState(saved) {
    const base = createInitialState(
      saved.challengesEnabled !== undefined ? !!saved.challengesEnabled : true,
      !!saved.proMode,
      !!saved.muted
    );
    const merged = {
      ...base,
      ...saved,
      market: { ...base.market, ...(saved.market || {}) },
      saturation: { ...base.saturation, ...(saved.saturation || {}) },
      harvestedToday: { ...base.harvestedToday, ...(saved.harvestedToday || {}) },
      supplies: { ...base.supplies, ...(saved.supplies || {}) },
      seeds: { ...base.seeds, ...(saved.seeds || {}) },
      upgrades: { ...base.upgrades, ...(saved.upgrades || {}) },
      chefOrder: (saved.chefOrder && Array.isArray(saved.chefOrder.items))
        ? saved.chefOrder
        : { items: [], bonus: Math.max(15, Math.round((getQuotaForDay(saved.day || 1) * 0.34) / 5) * 5), claimed: false }
    };
    // Ensure every bay & slot matches current definitions
    merged.bays = {};
    for (const id of BAY_ORDER) {
      const def = BAYS_DEF[id];
      const sb = saved.bays?.[id];
      const bay = createBay(def);
      if (sb) {
        bay.unlocked = id === 'tabletop' ? true : !!sb.unlocked;
        bay.ph = typeof sb.ph === 'number' ? sb.ph : 6.0;
        bay.ec = typeof sb.ec === 'number' ? sb.ec : 1.2;
        bay.light = Number.isInteger(sb.light) ? Math.max(0, Math.min(2, sb.light)) : 0;
        bay.algae = !!sb.algae;
        bay.scrubHits = Number(sb.scrubHits) || 0;
        bay.rootRot = !!sb.rootRot;
        bay.clogged = !!sb.clogged;
        bay.flushHits = Number(sb.flushHits) || 0;
        bay.slots = Array.from({ length: def.slots }, (_, idx) => {
          const ss = sb.slots?.[idx];
          if (!ss || !ss.cropId || !CROPS[ss.cropId]) return createEmptySlot();
          return {
            cropId: ss.cropId,
            progress: Math.max(0, Math.min(1, Number(ss.progress) || 0)),
            boltTimer: Math.max(0, Number(ss.boltTimer) || 0),
            stage: ss.stage || 'seed',
            health: Math.max(0, Math.min(100, Number(ss.health) || 100))
          };
        });
      }
      merged.bays[id] = bay;
    }
    if (!merged.bays[merged.selectedBay]?.unlocked) merged.selectedBay = 'tabletop';
    if (!CROPS[merged.selectedSeed]) merged.selectedSeed = 'lettuce';
    if (!merged.dayQuota || merged.dayQuota < 20) merged.dayQuota = getQuotaForDay(merged.day);
    return merged;
  }

  function updateTitleSaveBox() {
    const box = $('title-save-box');
    const meta = $('title-save-meta');
    if (!box || !meta) return;
    const raw = loadSavedRunRaw();
    if (!raw) {
      box.classList.add('hidden');
      return;
    }
    const s = raw.state;
    const timeStr = s.mode === 'shop-between' ? 'Between Days' : fmtClock(s.timeLeft ?? DAY_DURATION);
    meta.textContent = `Day ${s.day} • ${fmtMoney(s.cash)} • ${s.totalHarvests || 0} Harvests • ${timeStr}`;
    box.classList.remove('hidden');
  }

  function continueSavedRun() {
    ensureAudio();
    const raw = loadSavedRunRaw();
    if (!raw) return;
    sfx.click();
    state = hydrateSavedState(raw.state);
    if (!state.chefOrder?.items?.length) generateChefOrder();

    lastUrgentSecond = -1;
    hideAllModals();
    setMobileTab('bays');
    buildBayCards();
    renderSupplies();
    renderSeeds();
    renderMarketBar();
    renderGuide();
    updateBreakerUI();
    syncTitleToggles();
    updateHUD();
    flashSaveIndicator('saved');

    if (state.mode === 'shop-between') {
      openBetweenDayShop();
      setTicker(`Welcome back! Ready to start Day ${state.day + 1}?`);
    } else if (state.mode === 'shop-live') {
      state.mode = 'playing';
      openMiddayShop();
      setTicker(`Resumed Day ${state.day} inside the Midday Shop (${fmtClock(state.timeLeft)} left).`);
    } else {
      state.mode = 'playing';
      setBodyState('state-playing');
      setTicker(`Welcome back to Day ${state.day}! ${fmtClock(state.timeLeft)} left — Quota ${fmtMoney(state.dayQuota)}.`);
    }
  }

  function saveAndQuitToTitle() {
    ensureAudio();
    sfx.click();
    saveRun(false);
    hideAllModals();
    state.mode = 'title';
    setBodyState('state-title');
    $('modal-title').classList.remove('hidden');
    syncTitleToggles();
    updateTitleSaveBox();
    updateBestDisplay();
    updateHUD();
    setTicker('Run saved! Click CONTINUE anytime to jump right back in.');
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
    setTimeout(() => el.remove(), 1120);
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
      void el.offsetWidth;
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
    if (!state.freezeTime) {
      state.timeLeft -= dt;
      const ceilSec = Math.ceil(state.timeLeft);
      if (ceilSec <= 10 && ceilSec >= 1 && ceilSec !== lastUrgentSecond) {
        lastUrgentSecond = ceilSec;
        sfx.tickUrgent(ceilSec);
      }
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        endDay();
        return;
      }
    }

    const powered = isBayPowered();
    const dosingFactor = Math.max(0.35, 1 - state.upgrades.dosing * 0.30);
    const ledBoost = 1 + state.upgrades.leds * 0.18;
    const dayDriftScale = 1 + Math.min(1.3, Math.max(0, state.day - 1) * 0.14);

    for (const id of BAY_ORDER) {
      const bay = state.bays[id];
      if (!bay.unlocked) continue;
      const def = BAYS_DEF[id];
      const activeSlots = bay.slots.filter((s) => s.cropId && s.stage !== 'dead');

      // Weighted pH & EC drift — heavy feeders (Peppers/Strawberries) drain EC faster!
      if (activeSlots.length > 0) {
        const ecLoad = activeSlots.reduce((sum, s) => sum + (CROPS[s.cropId]?.ecDrain || 1.0), 0);
        const driftScale = def.driftMult * dosingFactor * dayDriftScale;
        bay.ph += (0.011 + activeSlots.length * 0.002 + (bay.algae ? 0.022 : 0)) * driftScale * dt;
        bay.ec -= (0.007 + ecLoad * 0.0085 + (bay.clogged ? 0.022 : 0)) * driftScale * dt;
        bay.ph = Math.max(4.0, Math.min(8.0, bay.ph));
        bay.ec = Math.max(0.2, Math.min(3.6, bay.ec));
      }

      for (const slot of bay.slots) {
        if (!slot.cropId || slot.stage === 'dead') continue;
        const crop = CROPS[slot.cropId];
        const { phOk, ecOk, lightOk } = isCropInRange(bay, crop);

        if (slot.stage === 'ripe' || slot.stage === 'overgrown') {
          let boltRate = 1.0;
          if (crop.boltsFastInHigh && bay.light === 2) boltRate *= 1.9;
          if (bay.rootRot) boltRate *= 1.45;
          if (!powered) boltRate *= 1.3;
          slot.boltTimer += dt * boltRate;

          if (slot.stage === 'ripe' && slot.boltTimer >= crop.boltTime) {
            slot.stage = 'overgrown';
            setTicker(`${crop.name} in ${def.name} bolted! Harvest soon for 40% salvage.`);
          } else if (slot.stage === 'overgrown' && slot.boltTimer >= crop.boltTime * 2.0) {
            slot.stage = 'dead';
            slot.health = 0;
            setTicker(`${crop.name} in ${def.name} withered! Click slot to clear.`);
          }
          continue;
        }

        let speed = def.growthMult * ledBoost;
        speed *= phOk ? 1.12 : 0.60;
        speed *= ecOk ? 1.12 : 0.58;
        speed *= lightOk ? 1.12 : (bay.light > crop.light ? 1.03 : 0.76);
        if (!powered) speed *= 0.22;
        if (bay.algae) speed *= 0.65;
        if (bay.clogged) speed *= 0.42;
        if (bay.rootRot) speed *= 0.32;

        slot.progress += (dt * speed) / crop.growTime;

        let hpDelta = (phOk && ecOk && !bay.rootRot && !bay.algae && powered) ? 2.6 : 0;
        if (!phOk) hpDelta -= 2.4;
        if (!ecOk) hpDelta -= 2.4;
        if (bay.rootRot) hpDelta -= 7.0;
        if (bay.algae) hpDelta -= 2.6;
        if (bay.clogged) hpDelta -= 3.5;
        if (!powered) hpDelta -= 3.0;
        slot.health = Math.max(0, Math.min(100, slot.health + hpDelta * dt));

        if (slot.health <= 0) {
          slot.stage = 'dead';
          setTicker(`${crop.name} in ${def.name} died! Clear the pot to replant.`);
        } else if (slot.progress >= 1) {
          slot.progress = 1;
          slot.stage = 'ripe';
          slot.boltTimer = 0;
          sfx.ripeChime();
        } else if (slot.progress >= 0.62) {
          slot.stage = 'growing';
        } else if (slot.progress >= 0.26) {
          slot.stage = 'seedling';
        } else {
          slot.stage = 'seed';
        }
      }
    }

    // Random Challenges — escalates steadily each day
    if (state.challengesEnabled) {
      const uvFactor = Math.max(0.25, 1 - state.upgrades.uv * 0.35);
      state.hazardCooldown -= dt * (0.95 + Math.min(1.25, (state.day - 1) * 0.14));
      if (state.hazardCooldown <= 0) {
        triggerRandomHazard();
        const baseCd = Math.max(7.5, 19.5 - state.day * 1.45);
        state.hazardCooldown = (baseCd + Math.random() * 6.5) / uvFactor;
      }
    }

    // Periodic background auto-save every 5 seconds
    autoSaveAccum += dt;
    if (autoSaveAccum >= 5.0) {
      autoSaveAccum = 0;
      saveRun(true);
    }
  }

  function triggerRandomHazard() {
    const unlocked = BAY_ORDER.filter((id) => state.bays[id].unlocked);
    const hasPlants = unlocked.some((id) => state.bays[id].slots.some((s) => s.cropId && s.stage !== 'dead'));
    if (!hasPlants && state.day === 1) return;

    const roll = Math.random();
    if (roll < 0.19 && state.powerOn) {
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
      sfx.breakerOff();
      sfx.hazard();
      if (state.upgrades.battery > 0) {
        setTicker('⚡ Power outage! Backup Battery is holding — flip the Wall Breaker when ready.');
      } else {
        setTicker('⚡ POWER OUTAGE! Flip the Wall Breaker ON (or press B) immediately!');
      }
      updateBreakerUI();
      saveRun(true);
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
    saveRun(true);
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
      sfx.phDose(false);
      spawnPopupAtEl('pH −0.5', btnEl, 'good');
    } else if (action === 'phUp') {
      if (state.supplies.phUp <= 0) { setTicker('Out of pH Up! Open 🛒 SHOP to buy more.'); return; }
      state.supplies.phUp--;
      bay.ph = Math.min(8.0, +(bay.ph + 0.5).toFixed(2));
      sfx.phDose(true);
      spawnPopupAtEl('pH +0.5', btnEl, 'good');
    } else if (action === 'ecDown') {
      if (state.supplies.water <= 0) { setTicker('Out of Fresh Water! Open 🛒 SHOP to buy more.'); return; }
      state.supplies.water--;
      bay.ec = Math.max(0.2, +(bay.ec - 0.4).toFixed(2));
      sfx.waterPour();
      spawnPopupAtEl('EC −0.4', btnEl, 'good');
    } else if (action === 'ecUp') {
      if (state.supplies.nutrients <= 0) { setTicker('Out of Nutrients A+B! Open 🛒 SHOP to buy more.'); return; }
      state.supplies.nutrients--;
      bay.ec = Math.min(3.6, +(bay.ec + 0.4).toFixed(2));
      sfx.nutrientDose();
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
      sfx.h2o2Fizz();
      spawnPopupAtEl(`CURED ${fixed.join('+')}`, btnEl, 'good');
      setTicker(`H₂O₂ fizzed away ${fixed.join(' & ')} in ${BAYS_DEF[bayId].name}!`);
    } else if (action === 'light') {
      bay.light = (bay.light + 1) % 3;
      sfx.lightSwitch(bay.light);
      spawnPopupAtEl(`☀ ${LIGHT_NAMES[bay.light]}`, btnEl);
    } else if (action === 'scrub') {
      if (!bay.algae) return;
      bay.scrubHits++;
      if (bay.scrubHits >= 4) {
        bay.algae = false;
        bay.scrubHits = 0;
        sfx.fix();
        spawnPopupAtEl('SCRUBBED!', btnEl, 'good');
        setTicker(`Algae scrubbed clean in ${BAYS_DEF[bayId].name}!`);
      } else {
        sfx.scrub();
        spawnPopupAtEl(`Scrub ${bay.scrubHits}/4`, btnEl);
      }
    } else if (action === 'flush') {
      if (!bay.clogged) return;
      bay.flushHits++;
      if (bay.flushHits >= 3) {
        bay.clogged = false;
        bay.flushHits = 0;
        sfx.fix();
        spawnPopupAtEl('UNCLOGGED!', btnEl, 'good');
        setTicker(`Pump unclogged in ${BAYS_DEF[bayId].name}!`);
      } else {
        sfx.wrench();
        spawnPopupAtEl(`Flush ${bay.flushHits}/3`, btnEl);
      }
    }

    selectBay(bayId);
    renderSupplies();
    updateBayUI(bayId);
    saveRun(true);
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
      saveRun(true);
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
      saveRun(true);
      return;
    }

    // Ripe / Overgrown -> Harvest!
    if (slot.stage === 'ripe' || slot.stage === 'overgrown') {
      const crop = CROPS[slot.cropId];
      const info = getCropMarketInfo(crop.id);
      const upgradeMarketMult = 1 + state.upgrades.market * 0.15;
      const wasOvergrown = slot.stage === 'overgrown';
      const salvageMult = wasOvergrown ? 0.4 : 1.0;
      const hpBonus = !wasOvergrown && slot.health >= 85 ? 1.1 : 1.0;

      const payout = Math.max(
        1,
        Math.round(crop.payout * def.payoutMult * upgradeMarketMult * salvageMult * hpBonus * info.mult)
      );

      state.cash += payout;
      state.dayRevenue += payout;
      state.totalRevenue += payout;
      state.totalHarvests++;

      // Track oversupply saturation AFTER calculating this harvest's payout
      state.saturation[crop.id] = Math.min(10, (state.saturation[crop.id] || 0) + 1);
      state.harvestedToday[crop.id] = (state.harvestedToday[crop.id] || 0) + 1;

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
      } else if (wasOvergrown) {
        spawnPopupAtEl(`+$${payout} (40%)`, slotEl, 'bad');
        setTicker(`Salvaged bolted ${crop.name} for +$${payout}. Harvest ripe crops sooner for full pay!`);
      } else if (info.status === 'hot') {
        spawnPopupAtEl(`+$${payout} 🔥HOT!`, slotEl, 'gold');
        setTicker(`Hot demand! Sold ${crop.name} for +$${payout} (${info.mult.toFixed(2)}× market).`);
      } else if (info.status === 'sat') {
        spawnPopupAtEl(`+$${payout} ↓SAT`, slotEl, 'bad');
        setTicker(`${crop.name} oversupplied (+$${payout}, ${info.mult.toFixed(2)}×). Switch crops so price recovers!`);
      } else {
        spawnPopupAtEl(`+$${payout}`, slotEl, 'gold');
        setTicker(`Harvested ${crop.name} for +$${payout} (${info.mult.toFixed(2)}×).`);
      }

      // Check Chef's Order bonus progression
      advanceChefOrder(crop.id, slotEl);

      saveBest();
      renderMarketBar();
      renderSeeds();
      updateHUD();
      updateBayUI(bayId);
      saveRun(false);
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
      state.powerOn = false;
      sfx.breakerOff();
      setTicker('Breaker flipped OFF — flip it back ON to keep lamps & pumps running!');
    } else {
      state.powerOn = true;
      sfx.breakerOn();
      setTicker('⚡ Power restored! Grow lights and pumps are humming again.');
    }
    updateBreakerUI();
    saveRun(true);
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
    renderGuide();
    if (window.innerWidth <= 820) {
      setTicker(`Selected ${CROPS[seedId].name} (${state.seeds[seedId] || 0}) — switch to BAYS to plant!`);
    }
  }

  /* -------------------------------------------------------------------
     DAY FLOW & SHOP
     ------------------------------------------------------------------- */
  function startNewGame() {
    ensureAudio();
    sfx.marketBell();
    const keepChall = state.challengesEnabled;
    const keepPro = state.proMode;
    const keepMuted = state.muted;

    state = createInitialState(keepChall, keepPro, keepMuted);
    state.mode = 'playing';
    rollMarketDemand(true);
    generateChefOrder();
    lastUrgentSecond = -1;
    autoSaveAccum = 0;

    hideAllModals();
    setMobileTab('bays');
    buildBayCards();
    renderSupplies();
    renderSeeds();
    renderMarketBar();
    renderGuide();
    updateBreakerUI();
    updateHUD();
    setBodyState('state-playing');
    saveRun(false);
    setTicker(`Day 1 started! Quota: $${state.dayQuota}. Check the Market Board for HOT crops & Chef's Order!`);
  }

  function startNextDay() {
    ensureAudio();
    sfx.marketBell();
    state.day++;
    state.dayQuota = getQuotaForDay(state.day);
    state.dayRevenue = 0;
    state.dayDebtStart = state.quotaDebt;
    state.timeLeft = DAY_DURATION;
    state.powerOn = true;
    state.hazardCooldown = Math.max(7.5, 16 - state.day * 0.95);
    state.mode = 'playing';
    lastUrgentSecond = -1;
    autoSaveAccum = 0;

    decaySaturationForNewDay();
    rollMarketDemand(true);
    generateChefOrder();

    hideAllModals();
    setBodyState('state-playing');
    renderSupplies();
    renderSeeds();
    renderMarketBar();
    renderGuide();
    updateBreakerUI();
    updateHUD();
    for (const id of BAY_ORDER) updateBayUI(id);
    saveRun(false);

    const hotName = CROPS[state.lastHotCrop]?.name || 'Greens';
    if (state.dayDebtStart > 0) {
      setTicker(`Day ${state.day}! Target $${state.dayQuota} + DEBT $${state.dayDebtStart} = $${state.dayQuota + state.dayDebtStart}. 🔥 HOT today: ${hotName}!`);
    } else {
      setTicker(`Day ${state.day}! Quota: $${state.dayQuota} • 🔥 HOT today: ${hotName} • Midday markup: ${getMarkupPercentText()}.`);
    }
  }

  function endDay() {
    const required = state.dayQuota + state.dayDebtStart;
    const shortfall = Math.max(0, required - state.dayRevenue);

    if (shortfall === 0) {
      const surplus = state.dayRevenue - required;
      const bonus = 10 + Math.round(surplus * 0.32);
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
      saveRun(false);
      setTicker(`Day ${state.day} cleared! Surplus bonus +$${bonus}. Normal 1× prices in the shop!`);
    } else if (state.leniencyLeft > 0) {
      state.leniencyLeft = 0;
      state.quotaDebt = shortfall;
      state.dayDebtStart = 0;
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
      saveRun(false);
      setTicker(`GRACE DAY USED! Short $${shortfall} — carried into Day ${state.day + 1} as DEBT. No leniency left!`);
    } else {
      state.mode = 'gameover';
      hideAllModals();
      setBodyState('state-gameover');
      sfx.lose();
      saveBest();
      clearSavedRun();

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
        $('shop-title').textContent = 'GRACE DAY USED!';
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

    const makeCard = ({ name, tag, badgeHtml, desc, basePrice, disabled, btnText, onBuy }) => {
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
            <div>
              <div class="shop-item-name">${name}</div>
              ${badgeHtml || ''}
            </div>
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
          saveRun(false);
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
        const info = getCropMarketInfo(id);
        const estPay = Math.max(1, Math.round(c.payout * info.mult));
        const badgeHtml = info.status !== 'norm'
          ? `<span class="shop-demand ${info.status}">${info.label}</span>`
          : '';
        const rangeInfo = state.proMode
          ? `${c.note} Est. sale ~$${estPay} (Ref ↗ for pH/EC)`
          : `pH ${c.ph[0]}–${c.ph[1]} • EC ${c.ec[0]}–${c.ec[1]} • ${LIGHT_NAMES[c.light]} • ~$${estPay}`;
        makeCard({
          name: `${c.name} Seeds`,
          tag: `OWN: ${state.seeds[id]}`,
          badgeHtml,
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

  function renderMarketBar() {
    const chipsWrap = $('market-chips');
    const orderPill = $('chef-order-pill');
    if (!chipsWrap || !orderPill) return;

    chipsWrap.innerHTML = '';
    for (const id of CROP_ORDER) {
      const c = CROPS[id];
      const info = getCropMarketInfo(id);
      const est = Math.max(1, Math.round(c.payout * info.mult));
      const chip = document.createElement('span');
      chip.className = `market-chip ${info.status !== 'norm' ? info.status : ''}`.trim();
      chip.title = `${c.name}: Base $${c.payout} • Demand ${info.marketMult.toFixed(2)}× • Oversupply ${info.satMult.toFixed(2)}× (${info.satCount} sold) → ~$${est}`;
      chip.innerHTML = `<span class="mc-dot" style="background:${c.swatch}"></span><span>${c.name.slice(0, 5)}</span><span class="mc-mult">${info.shortTag}</span>`;
      chipsWrap.appendChild(chip);
    }

    const order = state.chefOrder;
    if (!order || !order.items || order.items.length === 0) {
      orderPill.innerHTML = '<span class="chef-label">CHEF</span><span>—</span>';
      orderPill.classList.remove('done');
      return;
    }

    if (order.claimed) {
      orderPill.classList.add('done');
      orderPill.innerHTML = `<span class="chef-label">CHEF</span><span>✓ ORDER COMPLETE</span><span class="order-bonus">+${fmtMoney(order.bonus)}</span>`;
    } else {
      orderPill.classList.remove('done');
      const itemsHtml = order.items.map((it) => {
        const c = CROPS[it.cropId];
        const met = it.got >= it.need;
        return `<span class="order-item ${met ? 'met' : ''}">${it.got}/${it.need} ${c.name.slice(0, 6)}</span>`;
      }).join('');
      orderPill.innerHTML = `<span class="chef-label">CHEF</span>${itemsHtml}<span class="order-bonus">+${fmtMoney(order.bonus)}</span>`;
    }
  }

  function updateHUD() {
    $('hud-day').textContent = `DAY ${state.day}`;
    $('hud-clock').textContent = fmtClock(state.timeLeft);
    const isUrgent = state.timeLeft <= 10 && (state.mode === 'playing' || state.mode === 'shop-live');
    $('hud-clock').classList.toggle('urgent', isUrgent);
    $('hud-day-progress').style.width = `${Math.max(0, Math.min(100, (state.timeLeft / DAY_DURATION) * 100))}%`;
    $('hud-day-progress').classList.toggle('urgent', isUrgent);
    $('hud-cash').textContent = fmtMoney(state.cash);
    $('hud-harvests').textContent = String(state.totalHarvests);

    const sun = $('hud-sun');
    if (sun) {
      const ratio = state.timeLeft / DAY_DURATION;
      sun.style.background = ratio < 0.2 ? '#ff8b4a' : (ratio < 0.45 ? '#ffc145' : '#ffe066');
    }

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
      const info = getCropMarketInfo(id);
      const multCls = info.status !== 'norm' ? `seed-mult ${info.status}` : 'seed-mult';
      const btn = document.createElement('button');
      btn.className = `seed-btn ${state.selectedSeed === id ? 'active' : ''} ${qty === 0 ? 'zero' : ''}`;
      btn.innerHTML = `
        <span class="seed-left">
          <span class="seed-swatch" style="background:${c.swatch}"></span>
          <span>${c.name}</span>
          <span class="seed-key">[${c.key}]</span>
        </span>
        <span class="seed-right">
          <span class="${multCls}">${info.shortTag}</span>
          <span class="seed-qty">×${qty}</span>
        </span>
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
        const info = getCropMarketInfo(s.cropId);
        const est = Math.max(1, Math.round(c.payout * info.mult));
        lines.push(`
          <div class="guide-crop-head">${c.name.toUpperCase()} (~$${est})</div>
          <div class="guide-kv"><span>pH ${c.ph[0]}–${c.ph[1]}</span><span>EC ${c.ec[0]}–${c.ec[1]}</span><span>☀ ${LIGHT_NAMES[c.light]}</span></div>
        `);
      }
    }
    if (lines.length === 0) {
      const c = CROPS[state.selectedSeed];
      const info = getCropMarketInfo(state.selectedSeed);
      const est = Math.max(1, Math.round(c.payout * info.mult));
      lines.push(`
        <div class="guide-crop-head">SEED: ${c.name.toUpperCase()} (${info.label})</div>
        <div class="guide-kv"><span>pH ${c.ph[0]}–${c.ph[1]}</span><span>EC ${c.ec[0]}–${c.ec[1]}</span></div>
        <div class="guide-kv"><span>Light: ${LIGHT_NAMES[c.light]}</span><span>Est. ~$${est}</span></div>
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
     PIXEL-ART CANVAS RENDERER (Bays + Animated Sparkling Title)
     ------------------------------------------------------------------- */
  function drawPixelSparkle(ctx, x, y, phase, color = '#fffce0') {
    const wave = Math.sin(phase);
    if (wave < 0.05) return;
    ctx.fillStyle = color;
    if (wave > 0.68) {
      // Bright 5x5 cross sparkle
      ctx.fillRect(Math.round(x), Math.round(y - 2), 1, 5);
      ctx.fillRect(Math.round(x - 2), Math.round(y), 5, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    } else if (wave > 0.35) {
      // Medium 3x3 cross sparkle
      ctx.fillRect(Math.round(x), Math.round(y - 1), 1, 3);
      ctx.fillRect(Math.round(x - 1), Math.round(y), 3, 1);
    } else {
      // Tiny twinkle glint
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  }

  function drawBayScene(bayId, t) {
    const dom = bayDomMap[bayId];
    if (!dom || dom.locked || !dom.ctx) return;
    const ctx = dom.ctx;
    const W = dom.canvas.width;
    const H = dom.canvas.height;
    const bay = state.bays[bayId];
    const powered = isBayPowered();

    const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
    skyGrad.addColorStop(0, powered ? '#d7f0dd' : '#586d78');
    skyGrad.addColorStop(1, powered ? '#a7cfa9' : '#35434c');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(72, 95, 76, 0.16)';
    ctx.fillRect(W * 0.33, 0, 4, H);
    ctx.fillRect(W * 0.66, 0, 4, H);
    ctx.fillRect(0, H * 0.38, W, 3);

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

    const waterColor = bay.algae ? '#5a9442' : (bay.rootRot ? '#6e523a' : '#3fa5cc');
    const waterTop = bay.algae ? '#88c456' : (bay.rootRot ? '#8f7254' : '#7ad6f2');
    const positions = getSlotPositions(bayId);

    if (bayId === 'tabletop') {
      ctx.fillStyle = '#6c4228';
      ctx.fillRect(24, 118, 12, 30);
      ctx.fillRect(W - 36, 118, 12, 30);
      ctx.fillStyle = '#f2ede0';
      ctx.fillRect(16, 94, W - 32, 26);
      ctx.strokeStyle = '#3b2618';
      ctx.lineWidth = 3;
      ctx.strokeRect(16, 94, W - 32, 26);
      ctx.fillStyle = waterColor;
      ctx.fillRect(24, 102, W - 48, 12);
      ctx.fillStyle = waterTop;
      ctx.fillRect(24, 102, W - 48, 3);
      ctx.fillStyle = '#8b5734';
      ctx.fillRect(10, 118, W - 20, 8);
    } else if (bayId === 'dwc') {
      ctx.fillStyle = '#3a342e';
      ctx.fillRect(14, 92, W - 28, 44);
      ctx.fillStyle = waterColor;
      ctx.fillRect(18, 96, W - 36, 36);
      ctx.fillStyle = waterTop;
      ctx.fillRect(18, 96, W - 36, 4);
      ctx.fillStyle = 'rgba(235, 252, 255, 0.72)';
      for (let i = 0; i < 10; i++) {
        const bx = 36 + i * 26 + Math.sin(t * 2 + i) * 3;
        const by = 128 - ((t * 26 + i * 11) % 30);
        ctx.fillRect(bx, by, 3, 3);
      }
      ctx.fillStyle = '#f0ebe0';
      ctx.fillRect(12, 86, W - 24, 10);
      ctx.strokeStyle = '#3b2618';
      ctx.lineWidth = 2;
      ctx.strokeRect(12, 86, W - 24, 10);
    } else if (bayId === 'nft') {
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
      ctx.beginPath();
      ctx.moveTo(14, 78);
      ctx.lineTo(W - 14, 98);
      ctx.lineTo(W - 14, 104);
      ctx.lineTo(14, 84);
      ctx.closePath();
      ctx.fillStyle = waterColor;
      ctx.fill();
      ctx.fillStyle = waterTop;
      for (let i = 0; i < 7; i++) {
        const f = (t * 0.45 + i / 7) % 1;
        ctx.fillRect(18 + f * (W - 44), 79 + f * 20, 6, 2);
      }
    } else if (bayId === 'wall') {
      ctx.fillStyle = '#4e392a';
      ctx.fillRect(28, 10, 8, H - 18);
      ctx.fillRect(W - 36, 10, 8, H - 18);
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

    positions.forEach((pos, idx) => {
      const slot = bay.slots[idx];
      const cx = Math.round(pos.x * W);
      const potY = bayId === 'wall'
        ? (idx < 3 ? 56 : 114)
        : (bayId === 'nft' ? Math.round(68 + pos.x * 20) : (bayId === 'dwc' ? 86 : 94));

      if (bayId === 'dwc' && slot.cropId && slot.stage !== 'empty') {
        ctx.fillStyle = bay.rootRot ? '#573620' : '#f7f2e1';
        const rLen = 8 + Math.min(24, Math.round(slot.progress * 22));
        for (let r = -6; r <= 6; r += 4) {
          ctx.fillRect(cx + r + Math.sin(t * 2 + r) * 1.2, potY + 10, 2, rLen);
        }
      }

      ctx.fillStyle = '#2d2926';
      ctx.fillRect(cx - 12, potY - 2, 24, 10);
      ctx.fillStyle = '#47423e';
      ctx.fillRect(cx - 14, potY - 4, 28, 4);

      if (slot.cropId) drawCropSprite(ctx, cx, potY - 4, slot, t, idx);
    });

    if (bay.algae) {
      ctx.fillStyle = 'rgba(84, 168, 42, 0.55)';
      for (let i = 0; i < 6; i++) {
        const ax = 28 + ((i * 53 + t * 8) % (W - 56));
        const ay = bayId === 'wall' ? (i % 2 === 0 ? 60 : 118) : 98;
        ctx.fillRect(ax, ay, 14, 5);
      }
    }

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

    ctx.fillStyle = darkCol;
    ctx.fillRect(cx - 2, baseY - Math.round(h * 0.7), 5, Math.round(h * 0.7));

    ctx.fillStyle = darkCol;
    ctx.fillRect(cx - Math.round(13 * scale) + sway, baseY - h, Math.round(26 * scale), Math.round(15 * scale));
    ctx.fillStyle = leafCol;
    ctx.fillRect(cx - Math.round(11 * scale) + sway, baseY - h - 4, Math.round(22 * scale), Math.round(14 * scale));
    ctx.fillStyle = '#c8f29e';
    ctx.fillRect(cx - 6 + sway, baseY - h - 2, 5, 3);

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
        ctx.fillStyle = '#ffe159';
        ctx.fillRect(cx - 1 + sway, baseY - h - 18, 3, 15);
        ctx.fillRect(cx - 4 + sway, baseY - h - 22, 9, 5);
      } else {
        drawPixelSparkle(ctx, cx - 12, baseY - h - 6, t * 5.2 + seedOffset * 1.7);
        drawPixelSparkle(ctx, cx + 12, baseY - h - 2, t * 4.4 + seedOffset * 2.9 + 1.2);
        drawPixelSparkle(ctx, cx + 1, baseY - h - 12, t * 6.0 + seedOffset * 0.9 + 2.4);
      }
    }
  }

  /* Animated Sparkling Title Screen Diorama (240x72) */
  function drawTitleArt(t) {
    const c = $('title-art');
    if (!c) return;
    const ctx = c.getContext('2d');
    const W = c.width; // 240
    const H = c.height; // 72

    // Sunlit glasshouse gradient sky
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#c8f0d8');
    bg.addColorStop(0.65, '#9ed1b0');
    bg.addColorStop(1, '#79a88b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle glasshouse window mullions
    ctx.fillStyle = 'rgba(56, 88, 66, 0.22)';
    ctx.fillRect(59, 0, 2, H);
    ctx.fillRect(119, 0, 2, H);
    ctx.fillRect(179, 0, 2, H);
    ctx.fillRect(0, 24, W, 2);

    // Shifting diagonal sunbeams
    const beamOffset = Math.sin(t * 0.55) * 8;
    ctx.fillStyle = 'rgba(255, 250, 200, 0.24)';
    ctx.beginPath();
    ctx.moveTo(22 + beamOffset, 0);
    ctx.lineTo(66 + beamOffset, 0);
    ctx.lineTo(40 + beamOffset, H);
    ctx.lineTo(-4 + beamOffset, H);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(132 - beamOffset * 0.6, 0);
    ctx.lineTo(176 - beamOffset * 0.6, 0);
    ctx.lineTo(148 - beamOffset * 0.6, H);
    ctx.lineTo(104 - beamOffset * 0.6, H);
    ctx.closePath();
    ctx.fill();

    // Cozy swaying hanging vines in corners
    const vineSway = Math.round(Math.sin(t * 1.4) * 1.2);
    ctx.fillStyle = '#3b6e34';
    ctx.fillRect(8, 0, 2, 12);
    ctx.fillRect(8 + vineSway, 12, 2, 10);
    ctx.fillStyle = '#5da14e';
    ctx.fillRect(5, 7, 4, 3);
    ctx.fillRect(10 + vineSway, 14, 4, 3);
    ctx.fillRect(6 + vineSway, 19, 3, 3);

    ctx.fillStyle = '#3b6e34';
    ctx.fillRect(228, 0, 2, 14);
    ctx.fillRect(228 - vineSway, 14, 2, 9);
    ctx.fillStyle = '#5da14e';
    ctx.fillRect(224, 9, 4, 3);
    ctx.fillRect(230 - vineSway, 16, 4, 3);
    ctx.fillRect(226 - vineSway, 21, 3, 3);

    // Overhead LED grow light bar + pulsing warm cone
    const pulse = 0.16 + Math.sin(t * 2.2) * 0.04;
    ctx.fillStyle = `rgba(255, 240, 148, ${pulse.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(30, 8);
    ctx.lineTo(210, 8);
    ctx.lineTo(234, 52);
    ctx.lineTo(6, 52);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#382619';
    ctx.fillRect(26, 2, 188, 5);
    ctx.fillStyle = '#ffe97a';
    ctx.fillRect(30, 6, 180, 2);

    // Wooden bench top & frame
    ctx.fillStyle = '#472a18';
    ctx.fillRect(0, 56, W, 16);
    ctx.fillStyle = '#855331';
    ctx.fillRect(0, 57, W, 11);
    ctx.fillStyle = '#a36b43';
    ctx.fillRect(0, 57, W, 2);

    // White hydroponic reservoir trough
    ctx.fillStyle = '#2d1c11';
    ctx.fillRect(14, 44, 212, 15);
    ctx.fillStyle = '#f4eee0';
    ctx.fillRect(16, 45, 208, 12);

    // Animated nutrient water window + bubbles
    ctx.fillStyle = '#359ec4';
    ctx.fillRect(20, 49, 200, 6);
    ctx.fillStyle = '#84e3f7';
    for (let sx = 0; sx < 10; sx++) {
      const wx = 22 + ((sx * 22 + t * 18) % 192);
      ctx.fillRect(Math.round(wx), 49, 8, 2);
    }
    ctx.fillStyle = 'rgba(235, 253, 255, 0.85)';
    for (let b = 0; b < 9; b++) {
      const bx = 28 + b * 22 + Math.sin(t * 2.5 + b) * 2;
      const by = 54 - ((t * 11 + b * 5) % 5);
      ctx.fillRect(Math.round(bx), Math.round(by), 1, 1);
    }

    // 5 lush animated sparkling pixel vegetables
    const crops = [
      { x: 36,  id: 'lettuce',    swatch: '#8ed968', accent: '#4d962f' },
      { x: 78,  id: 'spinach',    swatch: '#419e5a', accent: '#235e33' },
      { x: 120, id: 'basil',      swatch: '#6bd151', accent: '#367c24' },
      { x: 162, id: 'strawberry', swatch: '#5aa843', accent: '#2e6b20' },
      { x: 204, id: 'pepper',     swatch: '#57a841', accent: '#2b661d' }
    ];

    crops.forEach((v, i) => {
      const bob = Math.round(Math.sin(t * 2.6 + i * 1.1) * 0.8);
      const sway = Math.round(Math.sin(t * 1.9 + i * 1.5) * 0.9);
      const px = v.x;

      // Net cup pot
      ctx.fillStyle = '#2d2825';
      ctx.fillRect(px - 9, 43, 18, 4);
      ctx.fillStyle = '#4f4944';
      ctx.fillRect(px - 10, 41, 20, 3);

      // Foliage silhouette
      const base = 41 + bob;
      ctx.fillStyle = v.accent;
      ctx.fillRect(px - 10 + sway, base - 13, 20, 12);
      ctx.fillStyle = v.swatch;
      ctx.fillRect(px - 8 + sway, base - 16, 16, 11);
      ctx.fillRect(px - 12 + sway, base - 10, 24, 6);
      // Leaf highlight
      ctx.fillStyle = '#d3f7a6';
      ctx.fillRect(px - 5 + sway, base - 14, 4, 2);
      ctx.fillRect(px + 2 + sway, base - 11, 3, 2);

      // Unique ripe crop touches
      if (v.id === 'lettuce') {
        ctx.fillStyle = '#c4f584';
        ctx.fillRect(px - 4 + sway, base - 17, 8, 3);
      } else if (v.id === 'spinach') {
        ctx.fillStyle = '#2e7540';
        ctx.fillRect(px - 11 + sway, base - 15, 5, 5);
        ctx.fillRect(px + 7 + sway, base - 14, 5, 5);
      } else if (v.id === 'basil') {
        ctx.fillStyle = '#9ef078';
        ctx.fillRect(px - 3 + sway, base - 20, 6, 4);
        ctx.fillStyle = '#6bd151';
        ctx.fillRect(px - 7 + sway, base - 18, 4, 3);
        ctx.fillRect(px + 3 + sway, base - 18, 4, 3);
      } else if (v.id === 'strawberry') {
        ctx.fillStyle = '#ed403c';
        ctx.fillRect(px - 7 + sway, base - 10, 4, 5);
        ctx.fillRect(px + 3 + sway, base - 8, 4, 5);
        ctx.fillRect(px - 1 + sway, base - 14, 4, 5);
        ctx.fillStyle = '#ffd1cd';
        ctx.fillRect(px - 6 + sway, base - 9, 1, 1);
        ctx.fillRect(px + 4 + sway, base - 7, 1, 1);
      } else if (v.id === 'pepper') {
        ctx.fillStyle = '#ff9824';
        ctx.fillRect(px - 8 + sway, base - 12, 5, 7);
        ctx.fillRect(px + 3 + sway, base - 11, 5, 7);
        ctx.fillStyle = '#ffe275';
        ctx.fillRect(px - 7 + sway, base - 11, 1, 3);
        ctx.fillRect(px + 4 + sway, base - 10, 1, 3);
      }

      // Staggered sparkling stars twinkling above & around every veggie!
      drawPixelSparkle(ctx, px - 10, base - 19, t * 4.8 + i * 1.4, '#fffce0');
      drawPixelSparkle(ctx, px + 11, base - 14, t * 3.9 + i * 2.1 + 1.1, '#ffe97a');
      drawPixelSparkle(ctx, px + 1,  base - 23, t * 5.6 + i * 0.9 + 2.5, '#ffffff');
    });

    // Floating golden sunlit pollen motes
    for (const m of TITLE_POLLEN) {
      const y = (H - ((m.y + t * m.speed) % H));
      const x = m.x + Math.sin(t * m.drift + m.phase) * 4;
      const a = 0.35 + 0.45 * Math.sin(t * 2.8 + m.phase);
      ctx.fillStyle = `rgba(255, 248, 185, ${a.toFixed(2)})`;
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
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
    renderMarketBar();
    renderSeeds();
    updateHUD();
    saveRun(true);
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
      generateChefOrder();
      renderMarketBar();
      updateHUD();
      if (!$('modal-shop').classList.contains('hidden')) { renderShopHeader(); renderShopItems(); }
      adminLog(`Jumped to Day ${d} (Quota ${fmtMoney(state.dayQuota)}, Midday markup ${getMarkupPercentText()}).`);
    });

    $('admin-time-plus').addEventListener('click', () => {
      state.timeLeft = Math.min(300, state.timeLeft + 15);
      lastUrgentSecond = -1;
      updateHUD();
      adminLog(`Added +15s → Clock: ${fmtClock(state.timeLeft)}.`);
    });

    $('admin-time-minus').addEventListener('click', () => {
      state.timeLeft = Math.max(1, state.timeLeft - 15);
      lastUrgentSecond = -1;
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

    $('admin-clear-save').addEventListener('click', () => {
      clearSavedRun();
      adminLog('Cleared auto-saved run from localStorage.');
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
      sfx.ripeChime();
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

    $('admin-cycle-market').addEventListener('click', () => {
      rollMarketDemand(false);
      sfx.marketBell();
      renderMarketBar();
      renderSeeds();
      if (!$('modal-shop').classList.contains('hidden')) renderShopItems();
      adminLog(`Rerolled Market Demand — HOT crop: ${CROPS[state.lastHotCrop].name}!`);
    });

    $('admin-reset-saturation').addEventListener('click', () => {
      state.saturation = createDefaultCounts();
      state.harvestedToday = createDefaultCounts();
      renderMarketBar();
      renderSeeds();
      if (!$('modal-shop').classList.contains('hidden')) renderShopItems();
      adminLog('Reset oversupply saturation on all crops to 0.');
    });

    $('admin-complete-order').addEventListener('click', () => {
      if (!state.chefOrder?.items?.length) generateChefOrder();
      for (const it of state.chefOrder.items) it.got = it.need;
      if (!state.chefOrder.claimed) {
        state.chefOrder.claimed = true;
        state.cash += state.chefOrder.bonus;
        state.dayRevenue += state.chefOrder.bonus;
        state.totalRevenue += state.chefOrder.bonus;
        updateDebtFromRevenue();
        sfx.orderComplete();
        adminLog(`Completed Chef's Order! Awarded +${fmtMoney(state.chefOrder.bonus)}.`);
      } else {
        adminLog('Chef\'s Order already completed for today.');
      }
      renderMarketBar();
      updateHUD();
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
      sfx.breakerOn();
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
      saveRun(false);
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
    // Title screen toggles, start & auto-save resume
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
    $('btn-continue-save').addEventListener('click', continueSavedRun);
    $('btn-delete-save').addEventListener('click', () => {
      ensureAudio(); sfx.click();
      clearSavedRun();
      setTicker('Deleted saved run.');
    });

    // HUD controls
    $('btn-open-shop').addEventListener('click', openMiddayShop);
    $('btn-close-shop').addEventListener('click', closeMiddayShop);
    $('btn-resume-day').addEventListener('click', closeMiddayShop);
    $('btn-next-day').addEventListener('click', startNextDay);

    $('btn-mute').addEventListener('click', () => {
      ensureAudio();
      state.muted = !state.muted;
      updateHUD();
      saveRun(true);
    });
    $('btn-pause').addEventListener('click', togglePause);
    $('btn-resume').addEventListener('click', togglePause);
    $('btn-save-quit').addEventListener('click', saveAndQuitToTitle);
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
      updateTitleSaveBox();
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
        saveRun(true);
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

    // Save automatically on tab switch / mobile background / close
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) saveRun(true);
    });
    window.addEventListener('pagehide', () => saveRun(true));
    window.addEventListener('beforeunload', () => saveRun(true));

    // Recompute ticker scroll cleanly on resize / rotate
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

    // Animate title screen sparkling diorama continuously while visible
    if (!$('modal-title')?.classList.contains('hidden')) {
      drawTitleArt(animClock);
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
    rollMarketDemand(true);
    generateChefOrder();
    drawTitleArt(0);
    syncTitleToggles();
    buildBayCards();
    renderSupplies();
    renderSeeds();
    renderMarketBar();
    renderGuide();
    updateBreakerUI();
    updateBestDisplay();
    updateTitleSaveBox();
    flashSaveIndicator(loadSavedRunRaw() ? 'saved' : 'off');
    updateHUD();
    bindGlobalEvents();
    setTicker('Welcome to Grow It! Garden! Watch the Market Board & click START DAY 1 to begin.');
    requestAnimationFrame(gameLoop);
  }

  init();
})();