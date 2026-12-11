import type { StageConfig, StageId } from '../types/game';

export const STAGE_1: StageConfig = {
  id: 1,
  title: 'Warehouse Breach',
  subtitle: 'Sector 01 · Warm-Up',
  arenaTheme: 'warehouse',
  halfWidth: 6.2,
  southZ: 20.5,
  northZ: -40.0,
  playerSpawn: { x: 0, z: 16.5 },
  startPad: { x: 0, z: 17.0, radius: 2.1 },
  extractionPad: { x: 0, z: -36.2, radius: 2.35 },
  parSeconds: 32,
  rankThresholds: { S: 5400, A: 4200, B: 3000 },
  catwalks: [],
  coverBlocks: [
    { id: 'c_south_l', x: -2.0, z: 10.8, width: 2.5, depth: 0.95, height: 1.05, style: 'barrier' },
    { id: 'c_south_r', x: 2.3, z: 9.2, width: 2.2, depth: 0.95, height: 1.05, style: 'crate' },

    { id: 'c_mid1_l', x: -2.1, z: 4.5, width: 2.6, depth: 0.95, height: 1.08, style: 'barrier' },
    { id: 'c_mid1_r', x: 2.5, z: 2.4, width: 2.3, depth: 0.95, height: 1.08, style: 'crate' },

    { id: 'c_enemy_1', x: -2.0, z: -1.4, width: 2.6, depth: 0.95, height: 1.08, style: 'barrier', isEnemyCover: true },

    { id: 'c_mid2_c', x: -0.2, z: -7.5, width: 2.6, depth: 0.95, height: 1.08, style: 'crate' },
    { id: 'c_mid2_r', x: 2.5, z: -9.6, width: 2.5, depth: 0.95, height: 1.08, style: 'barrier' },
    { id: 'c_mid2_l', x: -3.5, z: -11.8, width: 2.1, depth: 0.95, height: 1.08, style: 'crate' },

    { id: 'c_enemy_2', x: 2.2, z: -15.2, width: 2.6, depth: 0.95, height: 1.08, style: 'barrier', isEnemyCover: true },

    { id: 'c_north_l', x: -2.3, z: -21.6, width: 2.6, depth: 0.95, height: 1.08, style: 'barrier' },
    { id: 'c_north_r', x: 2.3, z: -22.6, width: 2.5, depth: 0.95, height: 1.08, style: 'crate' },

    { id: 'c_enemy_3_l', x: -2.4, z: -28.2, width: 2.3, depth: 0.95, height: 1.12, style: 'barrier', isEnemyCover: true },
    { id: 'c_enemy_3_r', x: 2.4, z: -28.2, width: 2.3, depth: 0.95, height: 1.12, style: 'barrier', isEnemyCover: true },
  ],
  enemies: [
    {
      id: 's1_e1',
      name: 'Sentinel Alpha',
      role: 'standard',
      coverId: 'c_enemy_1',
      homeX: -2.0,
      homeZ: -2.9,
      peekOffsetX: 1.75,
      maxHp: 100,
      accentHex: 0xff3b30,
      cycleOffset: 0.3,
    },
    {
      id: 's1_e2',
      name: 'Sentinel Bravo',
      role: 'standard',
      coverId: 'c_enemy_2',
      homeX: 2.2,
      homeZ: -16.7,
      peekOffsetX: -1.75,
      maxHp: 120,
      accentHex: 0xff6b2b,
      cycleOffset: 1.15,
    },
    {
      id: 's1_e3',
      name: 'Sentinel Omega',
      role: 'flanker',
      coverId: 'c_enemy_3_l',
      altCoverId: 'c_enemy_3_r',
      homeX: -2.4,
      altHomeX: 2.4,
      homeZ: -29.8,
      peekOffsetX: 1.65,
      maxHp: 155,
      accentHex: 0xf43f5e,
      cycleOffset: 0.6,
    },
  ],
  barrels: [
    { id: 's1_b1', x: 0.25, z: -2.1 },
    { id: 's1_b2', x: 0.15, z: -15.9 },
  ],
  medkits: [{ id: 's1_m1', x: -3.5, z: -10.55, healAmount: 45 }],
  upgrades: [],
};

export const STAGE_2: StageConfig = {
  id: 2,
  title: 'Reactor Ambush',
  subtitle: 'Sector 02 · Flankers & Snipers',
  arenaTheme: 'reactor',
  halfWidth: 7.2,
  southZ: 20.5,
  northZ: -54.0,
  playerSpawn: { x: 0, z: 16.5 },
  startPad: { x: 0, z: 17.0, radius: 2.1 },
  extractionPad: { x: 0, z: -49.5, radius: 2.4 },
  parSeconds: 48,
  rankThresholds: { S: 7200, A: 5600, B: 4000 },
  catwalks: [
    { id: 'cw_left', x: -6.2, z: -18.0, y: 2.55, width: 2.3, length: 9.0 },
    { id: 'cw_right', x: 6.2, z: -36.0, y: 2.55, width: 2.3, length: 9.0 },
  ],
  coverBlocks: [
    // South entry: steel barrier + destructible wood crates
    { id: 's2_steel_1', x: -2.4, z: 10.6, width: 2.6, depth: 0.95, height: 1.12, style: 'barrier' },
    { id: 's2_wood_1', x: 2.2, z: 9.6, width: 2.1, depth: 0.95, height: 1.05, style: 'wood', destructible: true, maxHits: 3 },

    // Mid-south lane
    { id: 's2_wood_2', x: -0.2, z: 3.8, width: 2.2, depth: 0.95, height: 1.05, style: 'wood', destructible: true, maxHits: 3 },
    { id: 's2_steel_2', x: 3.1, z: 1.8, width: 2.5, depth: 0.95, height: 1.12, style: 'barrier' },
    { id: 's2_steel_3', x: -3.2, z: -3.2, width: 2.5, depth: 0.95, height: 1.12, style: 'barrier' },

    // Center reactor deck (Sniper 1 watches from left catwalk at z = -18)
    { id: 's2_wood_3', x: 1.2, z: -8.5, width: 2.2, depth: 0.95, height: 1.05, style: 'wood', destructible: true, maxHits: 3 },
    { id: 's2_steel_4', x: -2.4, z: -12.8, width: 2.7, depth: 0.95, height: 1.14, style: 'barrier' },
    { id: 's2_crate_1', x: 3.6, z: -14.8, width: 2.2, depth: 0.95, height: 1.1, style: 'crate' },

    // Mid-north lane (Rapid-Fire pickup sheltered behind s2_crate_1 / s2_steel_5)
    { id: 's2_steel_5', x: 0.0, z: -22.0, width: 2.7, depth: 0.95, height: 1.14, style: 'barrier' },
    { id: 's2_wood_4', x: -3.6, z: -24.0, width: 2.1, depth: 0.95, height: 1.05, style: 'wood', destructible: true, maxHits: 3 },

    // North sniper gauntlet (Sniper 2 on right catwalk at z = -36)
    { id: 's2_steel_6', x: 2.6, z: -29.5, width: 2.7, depth: 0.95, height: 1.14, style: 'barrier' },
    { id: 's2_wood_5', x: -1.8, z: -32.2, width: 2.2, depth: 0.95, height: 1.05, style: 'wood', destructible: true, maxHits: 3 },
    { id: 's2_steel_7', x: -2.5, z: -39.5, width: 2.7, depth: 0.95, height: 1.14, style: 'barrier' },
    { id: 's2_steel_8', x: 2.5, z: -41.5, width: 2.5, depth: 0.95, height: 1.14, style: 'barrier' },
  ],
  enemies: [
    // Rusher Bot 1: advances from cover to cover toward south/mid
    {
      id: 's2_rusher_1',
      name: 'Vanguard Rusher I',
      role: 'rusher',
      coverId: 's2_steel_3',
      homeX: -2.6,
      homeZ: -5.0,
      peekOffsetX: 1.4,
      maxHp: 135,
      accentHex: 0xf97316,
      cycleOffset: 0.2,
      advanceWaypointsZ: [-5.0, 0.2, 5.8],
    },
    // Sniper Bot 1: elevated left catwalk
    {
      id: 's2_sniper_1',
      name: 'Catwalk Sniper L',
      role: 'sniper',
      coverId: '',
      homeX: -5.9,
      homeY: 2.55,
      homeZ: -18.0,
      peekOffsetX: 0.45,
      maxHp: 110,
      accentHex: 0xff2a55,
      cycleOffset: 0.8,
    },
    // Rusher Bot 2: advances through north-mid reactor lane
    {
      id: 's2_rusher_2',
      name: 'Vanguard Rusher II',
      role: 'rusher',
      coverId: 's2_steel_6',
      homeX: 2.5,
      homeZ: -31.5,
      peekOffsetX: -1.4,
      maxHp: 145,
      accentHex: 0xf97316,
      cycleOffset: 0.5,
      advanceWaypointsZ: [-31.5, -24.5, -18.0],
    },
    // Sniper Bot 2: elevated right catwalk
    {
      id: 's2_sniper_2',
      name: 'Catwalk Sniper R',
      role: 'sniper',
      coverId: '',
      homeX: 5.9,
      homeY: 2.55,
      homeZ: -36.0,
      peekOffsetX: -0.45,
      maxHp: 120,
      accentHex: 0xff2a55,
      cycleOffset: 1.1,
    },
  ],
  barrels: [
    { id: 's2_b1', x: -0.2, z: -2.0 },
    { id: 's2_b2', x: 0.6, z: -27.5 },
  ],
  medkits: [{ id: 's2_m1', x: 3.6, z: -13.4, healAmount: 50 }],
  upgrades: [
    {
      id: 's2_upg_rapid',
      x: 0.0,
      z: -20.6,
      type: 'rapid',
      label: 'Rapid-Fire Overcharge',
    },
  ],
};

export const STAGE_3: StageConfig = {
  id: 3,
  title: 'Rooftop Helipad Showdown',
  subtitle: 'Sector 03 · Juggernaut Boss',
  arenaTheme: 'helipad',
  halfWidth: 9.2,
  southZ: 18.0,
  northZ: -32.0,
  playerSpawn: { x: 0, z: 14.5 },
  startPad: { x: 0, z: 14.8, radius: 2.2 },
  extractionPad: { x: 0, z: -27.2, radius: 2.6 },
  parSeconds: 60,
  rankThresholds: { S: 9500, A: 7600, B: 5600 },
  catwalks: [],
  coverBlocks: [
    // South helipad approach barriers
    { id: 's3_b1', x: -3.2, z: 8.8, width: 2.8, depth: 1.0, height: 1.15, style: 'barrier' },
    { id: 's3_b2', x: 3.2, z: 8.8, width: 2.8, depth: 1.0, height: 1.15, style: 'barrier' },

    // Mid-helipad octagonal ring cover
    { id: 's3_b3', x: -5.4, z: 0.8, width: 2.6, depth: 1.0, height: 1.15, style: 'crate' },
    { id: 's3_b4', x: 0.0, z: 2.2, width: 2.8, depth: 1.0, height: 1.15, style: 'barrier' },
    { id: 's3_b5', x: 5.4, z: 0.8, width: 2.6, depth: 1.0, height: 1.15, style: 'crate' },

    // North flank barriers
    { id: 's3_b6', x: -4.4, z: -7.8, width: 2.6, depth: 1.0, height: 1.15, style: 'barrier' },
    { id: 's3_b7', x: 4.4, z: -7.8, width: 2.6, depth: 1.0, height: 1.15, style: 'barrier' },

    // Destructible crates near flanks
    { id: 's3_w1', x: -6.8, z: -14.5, width: 2.1, depth: 0.95, height: 1.08, style: 'wood', destructible: true, maxHits: 3 },
    { id: 's3_w2', x: 6.8, z: -14.5, width: 2.1, depth: 0.95, height: 1.08, style: 'wood', destructible: true, maxHits: 3 },
  ],
  enemies: [
    {
      id: 's3_guard_l',
      name: 'Helipad Escort L',
      role: 'flanker',
      coverId: 's3_b6',
      altCoverId: 's3_b3',
      homeX: -4.4,
      altHomeX: -5.4,
      homeZ: -9.5,
      peekOffsetX: 1.5,
      maxHp: 130,
      accentHex: 0xff6b2b,
      cycleOffset: 0.25,
    },
    {
      id: 's3_guard_r',
      name: 'Helipad Escort R',
      role: 'flanker',
      coverId: 's3_b7',
      altCoverId: 's3_b5',
      homeX: 4.4,
      altHomeX: 5.4,
      homeZ: -9.5,
      peekOffsetX: -1.5,
      maxHp: 130,
      accentHex: 0xff6b2b,
      cycleOffset: 0.95,
    },
    {
      id: 's3_boss',
      name: 'AEGIS-IX Juggernaut',
      role: 'boss',
      coverId: '',
      homeX: 0.0,
      homeZ: -17.5,
      peekOffsetX: 3.4,
      maxHp: 620,
      accentHex: 0xf43f5e,
      cycleOffset: 0.4,
    },
  ],
  barrels: [
    { id: 's3_barrel_l', x: -3.1, z: -11.6 },
    { id: 's3_barrel_r', x: 3.1, z: -11.6 },
    { id: 's3_barrel_c', x: 0.0, z: -13.2 },
  ],
  medkits: [{ id: 's3_med1', x: -5.4, z: 2.1, healAmount: 55 }],
  upgrades: [
    {
      id: 's3_upg_spread',
      x: 5.4,
      z: 2.1,
      type: 'spread_pierce',
      label: 'Spread + Piercing Rounds',
    },
  ],
};

export const STAGES: Record<StageId, StageConfig> = {
  1: STAGE_1,
  2: STAGE_2,
  3: STAGE_3,
};
