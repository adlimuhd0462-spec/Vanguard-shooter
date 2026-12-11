export type GamePhase = 'playing' | 'won' | 'lost';

export type StageId = 1 | 2 | 3;

export type RankGrade = 'S' | 'A' | 'B' | 'C';

export type WeaponUpgradeType = 'none' | 'rapid' | 'spread_pierce';

export type EnemyRole = 'standard' | 'flanker' | 'rusher' | 'sniper' | 'boss';

export interface StageRecord {
  bestTime: number;
  bestScore: number;
  bestRank: RankGrade;
}

export type StageRecordsMap = Partial<Record<StageId, StageRecord>>;

export interface StageScoreBreakdown {
  stageId: StageId;
  stageTitle: string;
  combatScore: number;
  timeBonus: number;
  healthBonus: number;
  accuracyBonus: number;
  totalScore: number;
  elapsedSeconds: number;
  accuracyPct: number;
  playerHp: number;
  rank: RankGrade;
  isNewBestScore: boolean;
  isNewBestTime: boolean;
  record: StageRecord;
}

export interface HudSnapshot {
  stageId: StageId;
  stageTitle: string;
  phase: GamePhase;
  playerHp: number;
  playerMaxHp: number;
  inCover: boolean;
  isFiring: boolean;
  lockedTargetName: string | null;
  enemiesAlive: number;
  enemiesTotal: number;
  extractionReady: boolean;
  elapsedSeconds: number;
  score: number;
  comboMultiplier: number;
  comboProgress: number; // 0..1 timer decay
  weaponUpgrade: WeaponUpgradeType;
  bossHp: number | null;
  bossMaxHp: number | null;
  bossName: string | null;
  damageFlash: number; // 0..1
  healFlash: number; // 0..1
  shieldDeflectFlash: number; // 0..1
  upgradeFlash: number; // 0..1
  statusBanner: string | null;
  muted: boolean;
  shotsFired: number;
  shotsHit: number;
  ammo: number;
  maxAmmo: number;
  isReloading: boolean;
  reloadProgress: number; // 0..1
  stageResult: StageScoreBreakdown | null;
}

export interface CoverBlockDef {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  style: 'barrier' | 'crate' | 'wood';
  isEnemyCover?: boolean;
  destructible?: boolean;
  maxHits?: number;
}

export interface CatwalkDef {
  id: string;
  x: number;
  z: number;
  y: number;
  width: number;
  length: number;
}

export interface EnemySpawnDef {
  id: string;
  name: string;
  role: EnemyRole;
  coverId: string;
  altCoverId?: string;
  homeX: number;
  altHomeX?: number;
  homeY?: number;
  homeZ: number;
  peekOffsetX: number;
  maxHp: number;
  accentHex: number;
  cycleOffset: number;
  advanceWaypointsZ?: number[];
}

export interface ExplosiveBarrelDef {
  id: string;
  x: number;
  z: number;
}

export interface MedkitDef {
  id: string;
  x: number;
  z: number;
  healAmount: number;
}

export interface WeaponUpgradePickupDef {
  id: string;
  x: number;
  z: number;
  type: Exclude<WeaponUpgradeType, 'none'>;
  label: string;
}

export interface StageConfig {
  id: StageId;
  title: string;
  subtitle: string;
  arenaTheme: 'warehouse' | 'reactor' | 'helipad';
  halfWidth: number;
  southZ: number;
  northZ: number;
  playerSpawn: { x: number; z: number };
  startPad: { x: number; z: number; radius: number };
  extractionPad: { x: number; z: number; radius: number };
  parSeconds: number;
  rankThresholds: { S: number; A: number; B: number };
  catwalks: CatwalkDef[];
  coverBlocks: CoverBlockDef[];
  enemies: EnemySpawnDef[];
  barrels: ExplosiveBarrelDef[];
  medkits: MedkitDef[];
  upgrades: WeaponUpgradePickupDef[];
}
