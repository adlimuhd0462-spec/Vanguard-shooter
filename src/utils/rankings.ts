import type {
  RankGrade,
  StageId,
  StageRecord,
  StageRecordsMap,
  StageScoreBreakdown,
} from '../types/game';

const STORAGE_KEY = 'vanguard_tactical_records_v1';

const RANK_ORDER: Record<RankGrade, number> = {
  S: 4,
  A: 3,
  B: 2,
  C: 1,
};

export function formatSpeedrunTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe * 10) % 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function loadStageRecords(): StageRecordsMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as StageRecordsMap;
  } catch {
    return {};
  }
}

export function saveStageRecords(records: StageRecordsMap): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors
  }
}

export function computeStageBreakdown(params: {
  stageId: StageId;
  stageTitle: string;
  parSeconds: number;
  rankThresholds: { S: number; A: number; B: number };
  combatScore: number;
  elapsedSeconds: number;
  playerHp: number;
  shotsFired: number;
  shotsHit: number;
}): StageScoreBreakdown {
  const {
    stageId,
    stageTitle,
    parSeconds,
    rankThresholds,
    combatScore,
    elapsedSeconds,
    playerHp,
    shotsFired,
    shotsHit,
  } = params;

  const accuracyPct =
    shotsFired > 0 ? Math.min(100, Math.round((shotsHit / shotsFired) * 100)) : 0;

  // Faster than par time earns strong speedrun bonus
  const timeDelta = Math.max(0, parSeconds * 1.65 - elapsedSeconds);
  const timeBonus = Math.round(timeDelta * 36);
  const healthBonus = Math.max(0, Math.round(playerHp * 14));
  const accuracyBonus = Math.round(accuracyPct * 12);

  const totalScore = combatScore + timeBonus + healthBonus + accuracyBonus;

  let rank: RankGrade = 'C';
  if (totalScore >= rankThresholds.S) rank = 'S';
  else if (totalScore >= rankThresholds.A) rank = 'A';
  else if (totalScore >= rankThresholds.B) rank = 'B';

  const records = loadStageRecords();
  const prev = records[stageId];

  const isNewBestScore = !prev || totalScore > prev.bestScore;
  const isNewBestTime = !prev || elapsedSeconds < prev.bestTime;

  const updatedRecord: StageRecord = {
    bestScore: prev ? Math.max(prev.bestScore, totalScore) : totalScore,
    bestTime: prev ? Math.min(prev.bestTime, elapsedSeconds) : elapsedSeconds,
    bestRank:
      prev && RANK_ORDER[prev.bestRank] > RANK_ORDER[rank] ? prev.bestRank : rank,
  };

  records[stageId] = updatedRecord;
  saveStageRecords(records);

  return {
    stageId,
    stageTitle,
    combatScore,
    timeBonus,
    healthBonus,
    accuracyBonus,
    totalScore,
    elapsedSeconds,
    accuracyPct,
    playerHp,
    rank,
    isNewBestScore,
    isNewBestTime,
    record: updatedRecord,
  };
}

export function computeCampaignOverallRank(stages: StageScoreBreakdown[]): RankGrade {
  if (stages.length === 0) return 'C';
  const avg =
    stages.reduce((acc, s) => acc + RANK_ORDER[s.rank], 0) / stages.length;
  if (avg >= 3.6) return 'S';
  if (avg >= 2.75) return 'A';
  if (avg >= 1.8) return 'B';
  return 'C';
}
