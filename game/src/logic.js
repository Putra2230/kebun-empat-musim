// Kebun Empat Musim — pure game logic (no DOM, no audio).
// Deterministic: every random event comes from a seeded mulberry32 RNG.
// Usable from the browser (ES module) and from Node (copy to .mjs for tests).

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SEASONS = [
  { id: 'spring', name: 'Semi', emoji: '🌸', rainChance: 0.35, soil: '#7a5230', grass: '#79c25f', sky: '#bfe8ff' },
  { id: 'summer', name: 'Panas', emoji: '☀️', rainChance: 0.15, soil: '#8a5a33', grass: '#5da83f', sky: '#a5dcff' },
  { id: 'autumn', name: 'Gugur', emoji: '🍂', rainChance: 0.3, soil: '#6f4a26', grass: '#c98f3d', sky: '#ffd9a0' },
  { id: 'winter', name: 'Dingin', emoji: '❄️', rainChance: 0.2, soil: '#5d4630', grass: '#dfe9e4', sky: '#dfeef7' },
];

export const SEASON_DAYS = 10;
export const TOTAL_DAYS = 40;
export const TARGET_COINS = 500;
export const BED_COUNT = 24;
export const BED_COLS = 6;

export const PLANTS = {
  carrot: { name: 'Wortel', emoji: '🥕', seedCost: 5, sell: 12, daysPerStage: 2, seasons: ['spring', 'summer', 'autumn'], unlockLevel: 1 },
  tomato: { name: 'Tomat', emoji: '🍅', seedCost: 8, sell: 20, daysPerStage: 2, seasons: ['spring', 'summer'], unlockLevel: 1 },
  corn: { name: 'Jagung', emoji: '🌽', seedCost: 12, sell: 30, daysPerStage: 3, seasons: ['summer'], unlockLevel: 2 },
  strawberry: { name: 'Stroberi', emoji: '🍓', seedCost: 15, sell: 38, daysPerStage: 3, seasons: ['spring', 'autumn'], unlockLevel: 3 },
  pumpkin: { name: 'Labu', emoji: '🎃', seedCost: 20, sell: 55, daysPerStage: 4, seasons: ['autumn'], unlockLevel: 4 },
};

export const PLANT_ORDER = ['carrot', 'tomato', 'corn', 'strawberry', 'pumpkin'];

// Stage 0..4: seed, sprout, young, growing, mature.
export function stageOf(plant) {
  const def = PLANTS[plant.type];
  return Math.min(4, Math.floor(plant.growth / def.daysPerStage));
}

export function isMature(plant) {
  return stageOf(plant) >= 4;
}

export function seasonOfDay(day) {
  return SEASONS[Math.min(3, Math.floor((day - 1) / SEASON_DAYS))];
}

export function xpToNextLevel(level) {
  return 20 + (level - 1) * 15;
}

export const MISSION_DEFS = [
  { id: 'plant5', desc: 'Tanam 5 tanaman', stat: 'planted', target: 5, reward: 10 },
  { id: 'water10', desc: 'Siram 10 tanaman', stat: 'watered', target: 10, reward: 10 },
  { id: 'harvest3carrot', desc: 'Panen 3 Wortel', stat: 'harvestCarrot', target: 3, reward: 15 },
  { id: 'coins100', desc: 'Capai 100 koin', stat: 'coins', target: 100, reward: 20 },
  { id: 'harvest10', desc: 'Panen 10 tanaman', stat: 'harvested', target: 10, reward: 25 },
  { id: 'level3', desc: 'Capai level 3', stat: 'level', target: 3, reward: 25 },
  { id: 'harvest2pumpkin', desc: 'Panen 2 Labu', stat: 'harvestPumpkin', target: 2, reward: 30 },
  { id: 'coins300', desc: 'Capai 300 koin', stat: 'coins', target: 300, reward: 40 },
  { id: 'harvest25', desc: 'Panen 25 tanaman', stat: 'harvested', target: 25, reward: 40 },
  { id: 'coins500', desc: 'Capai 500 koin — Master Gardener!', stat: 'coins', target: 500, reward: 50 },
];

export function newState(seed) {
  const rng = mulberry32(seed);
  const state = {
    seed,
    day: 1,
    coins: 30,
    xp: 0,
    level: 1,
    beds: Array.from({ length: BED_COUNT }, () => ({ tilled: false, plant: null, watered: false })),
    inventory: { carrot: 6, tomato: 3, corn: 0, strawberry: 0, pumpkin: 0 },
    missions: MISSION_DEFS.slice(0, 3).map((d) => ({ ...d, progress: 0, done: false })),
    missionQueue: 3,
    stats: { planted: 0, watered: 0, harvested: 0, earned: 0, harvestCarrot: 0, harvestPumpkin: 0 },
    log: ['Selamat datang di Kebun Empat Musim! Cangkul bed, tanam benih, siram tiap hari.'],
    won: false,
    over: false,
    rainToday: false,
    _rng: rng,
  };
  state.rainToday = rng() < seasonOfDay(1).rainChance;
  if (state.rainToday) state.log.push('🌧️ Hari ini hujan — semua tanaman tersiram gratis!');
  return state;
}

function pushLog(state, msg) {
  state.log.push(msg);
  if (state.log.length > 8) state.log.shift();
}

function gainXp(state, n) {
  state.xp += n;
  while (state.xp >= xpToNextLevel(state.level)) {
    state.xp -= xpToNextLevel(state.level);
    state.level += 1;
    state.coins += 15;
    pushLog(state, `🎉 Naik ke level ${state.level}! Bonus +15 koin.`);
    for (const id of PLANT_ORDER) {
      if (PLANTS[id].unlockLevel === state.level) {
        pushLog(state, `🌱 Benih baru terbuka: ${PLANTS[id].name} ${PLANTS[id].emoji}`);
      }
    }
  }
}

function statValue(state, stat) {
  if (stat === 'coins') return state.coins;
  if (stat === 'level') return state.level;
  return state.stats[stat] ?? 0;
}

function checkMissions(state) {
  let changed = true;
  while (changed) {
    changed = false;
    for (const m of state.missions) {
      if (m.done) continue;
      m.progress = Math.min(m.target, statValue(state, m.stat));
      if (m.progress >= m.target) {
        m.done = true;
        state.coins += m.reward;
        pushLog(state, `✅ Misi selesai: ${m.desc} — hadiah +${m.reward} koin!`);
        changed = true;
      }
    }
  }
  state.missions = state.missions.filter((m) => !m.done);
  while (state.missions.length < 3 && state.missionQueue < MISSION_DEFS.length) {
    const next = MISSION_DEFS[state.missionQueue];
    state.missionQueue += 1;
    state.missions.push({ ...next, progress: Math.min(next.target, statValue(state, next.stat)), done: false });
  }
  if (!state.won && state.coins >= TARGET_COINS) {
    state.won = true;
    pushLog(state, '🏆 500 koin! Kamu MASTER GARDENER! 👑');
  }
}

export function hoeBed(state, i) {
  const bed = state.beds[i];
  if (!bed || bed.tilled) return { ok: false, msg: 'Bed sudah dicangkul.' };
  if (bed.plant) return { ok: false, msg: 'Bed sudah ada tanaman.' };
  bed.tilled = true;
  gainXp(state, 1);
  pushLog(state, `⛏️ Bed ${i + 1} dicangkul, siap ditanam.`);
  return { ok: true, msg: 'Bed dicangkul.' };
}

export function plantSeed(state, i, type) {
  const bed = state.beds[i];
  const def = PLANTS[type];
  if (!bed || !def) return { ok: false, msg: 'Pilihan tidak valid.' };
  if (!bed.tilled) return { ok: false, msg: 'Cangkul dulu bed ini.' };
  if (bed.plant) return { ok: false, msg: 'Bed sudah ada tanaman.' };
  if (state.level < def.unlockLevel) return { ok: false, msg: `${def.name} terbuka di level ${def.unlockLevel}.` };
  if ((state.inventory[type] ?? 0) <= 0) return { ok: false, msg: `Benih ${def.name} habis — beli di toko.` };
  state.inventory[type] -= 1;
  bed.plant = { type, growth: 0 };
  bed.watered = false;
  state.stats.planted += 1;
  gainXp(state, 2);
  pushLog(state, `🌱 ${def.name} ditanam di bed ${i + 1}.`);
  checkMissions(state);
  return { ok: true, msg: `${def.name} ditanam.` };
}

export function waterBed(state, i) {
  const bed = state.beds[i];
  if (!bed || !bed.plant) return { ok: false, msg: 'Tidak ada tanaman di bed ini.' };
  if (isMature(bed.plant)) return { ok: false, msg: 'Tanaman sudah matang — panen saja!' };
  if (bed.watered) return { ok: false, msg: 'Bed ini sudah disiram hari ini.' };
  bed.watered = true;
  state.stats.watered += 1;
  gainXp(state, 1);
  pushLog(state, `💧 Bed ${i + 1} disiram.`);
  checkMissions(state);
  return { ok: true, msg: 'Disiram.' };
}

export function harvestBed(state, i) {
  const bed = state.beds[i];
  if (!bed || !bed.plant) return { ok: false, msg: 'Tidak ada tanaman di bed ini.' };
  if (!isMature(bed.plant)) return { ok: false, msg: 'Belum matang — tunggu sampai tahap 5.' };
  const def = PLANTS[bed.plant.type];
  state.coins += def.sell;
  state.stats.earned += def.sell;
  state.stats.harvested += 1;
  if (bed.plant.type === 'carrot') state.stats.harvestCarrot += 1;
  if (bed.plant.type === 'pumpkin') state.stats.harvestPumpkin += 1;
  bed.plant = null;
  bed.tilled = true;
  bed.watered = false;
  gainXp(state, 5);
  pushLog(state, `🧺 Panen ${def.name}! +${def.sell} koin.`);
  checkMissions(state);
  return { ok: true, msg: `Panen +${def.sell} koin.` };
}

export function buySeed(state, type, n = 1) {
  const def = PLANTS[type];
  if (!def) return { ok: false, msg: 'Benih tidak dikenal.' };
  if (state.level < def.unlockLevel) return { ok: false, msg: `${def.name} terbuka di level ${def.unlockLevel}.` };
  const cost = def.seedCost * n;
  if (state.coins < cost) return { ok: false, msg: `Koin kurang (butuh ${cost}).` };
  state.coins -= cost;
  state.inventory[type] = (state.inventory[type] ?? 0) + n;
  pushLog(state, `🛒 Beli ${n} benih ${def.name} — ${cost} koin.`);
  checkMissions(state);
  return { ok: true, msg: `Beli ${n} benih ${def.name}.` };
}

export function endDay(state) {
  if (state.over) return { ok: false, msg: 'Permainan sudah berakhir.' };
  const season = seasonOfDay(state.day);
  for (const bed of state.beds) {
    if (!bed.plant) continue;
    const watered = bed.watered || state.rainToday;
    if (watered) {
      const def = PLANTS[bed.plant.type];
      const preferred = def.seasons.includes(season.id);
      bed.plant.growth += preferred ? 2 : 1;
    }
    bed.watered = false;
  }
  state.day += 1;
  if (state.day > TOTAL_DAYS) {
    state.over = true;
    if (state.won) pushLog(state, '🏁 Musim berakhir — kamu Master Gardener! 👑');
    else pushLog(state, `🏁 40 hari berakhir. Koin ${state.coins}/${TARGET_COINS} — belum Master Gardener. Coba lagi!`);
    checkMissions(state);
    return { ok: true, msg: 'Hari terakhir.' };
  }
  const nextSeason = seasonOfDay(state.day);
  state.rainToday = state._rng() < nextSeason.rainChance;
  if (nextSeason.id !== season.id) {
    pushLog(state, `${nextSeason.emoji} Musim berganti: ${nextSeason.name}! Tanaman favorit musim ini tumbuh 2× lebih cepat.`);
  } else if (state.rainToday) {
    pushLog(state, '🌧️ Hari ini hujan — semua tanaman tersiram gratis!');
  } else {
    pushLog(state, `☀️ Hari ${state.day} — jangan lupa menyiram!`);
  }
  checkMissions(state);
  return { ok: true, msg: `Hari ${state.day}.` };
}

// Smart default action when the player clicks a bed without a specific tool.
export function smartAction(state, i, selectedSeed) {
  const bed = state.beds[i];
  if (!bed) return { ok: false, msg: '' };
  if (bed.plant) {
    if (isMature(bed.plant)) return harvestBed(state, i);
    return waterBed(state, i);
  }
  if (!bed.tilled) return hoeBed(state, i);
  if (selectedSeed) return plantSeed(state, i, selectedSeed);
  return { ok: false, msg: 'Pilih benih dulu di toko.' };
}
