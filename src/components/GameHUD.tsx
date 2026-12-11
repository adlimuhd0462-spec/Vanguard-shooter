import React from 'react';
import {
  ArrowRight,
  Crosshair,
  Flag,
  Heart,
  RotateCcw,
  Shield,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type {
  HudSnapshot,
  RankGrade,
  StageId,
  StageScoreBreakdown,
} from '../types/game';
import {
  computeCampaignOverallRank,
  formatSpeedrunTime,
  loadStageRecords,
} from '../utils/rankings';

interface GameHUDProps {
  hud: HudSnapshot;
  campaignResults: Partial<Record<StageId, StageScoreBreakdown>>;
  onToggleMute: () => void;
  onRestart: () => void;
  onNextStage: () => void;
  onPlayCampaignAgain: () => void;
  onSelectStage: (stageId: StageId) => void;
}

const RANK_STYLE: Record<RankGrade, { badge: string; label: string }> = {
  S: {
    badge: 'bg-amber-400 text-slate-950 border-amber-200',
    label: 'S-RANK',
  },
  A: {
    badge: 'bg-emerald-400 text-slate-950 border-emerald-200',
    label: 'A-RANK',
  },
  B: {
    badge: 'bg-sky-400 text-slate-950 border-sky-200',
    label: 'B-RANK',
  },
  C: {
    badge: 'bg-slate-400 text-slate-950 border-slate-200',
    label: 'C-RANK',
  },
};

const STAGE_LABELS: Record<StageId, string> = {
  1: 'Warehouse Breach',
  2: 'Reactor Ambush',
  3: 'Rooftop Helipad',
};

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  campaignResults,
  onToggleMute,
  onRestart,
  onNextStage,
  onPlayCampaignAgain,
  onSelectStage,
}) => {
  const hpPercent = Math.max(0, Math.min(100, (hud.playerHp / hud.playerMaxHp) * 100));
  const hpBarColor =
    hpPercent > 50
      ? 'bg-emerald-400'
      : hpPercent > 25
        ? 'bg-amber-400'
        : 'bg-rose-500';

  const result = hud.stageResult;
  const isFinalStage = hud.stageId === 3;

  // Build 3-row campaign leaderboard summary for Stage 3 completion
  const buildCampaignRows = () => {
    const savedRecords = loadStageRecords();
    const stageIds: StageId[] = [1, 2, 3];
    const runBreakdowns: StageScoreBreakdown[] = [];

    const rows = stageIds.map((id) => {
      const live = campaignResults[id] ?? (result && result.stageId === id ? result : undefined);
      const saved = savedRecords[id];
      if (live) {
        runBreakdowns.push(live);
      }
      return {
        id,
        title: STAGE_LABELS[id],
        rank: live?.rank ?? saved?.bestRank ?? 'C',
        time: live?.elapsedSeconds ?? saved?.bestTime ?? 0,
        score: live?.totalScore ?? saved?.bestScore ?? 0,
        bestScore: saved?.bestScore ?? live?.totalScore ?? 0,
        bestTime: saved?.bestTime ?? live?.elapsedSeconds ?? 0,
        hasData: Boolean(live || saved),
      };
    });

    const overallRank = computeCampaignOverallRank(runBreakdowns);
    const totalCampaignScore = rows.reduce((sum, r) => sum + r.score, 0);
    const totalCampaignTime = rows.reduce((sum, r) => sum + r.time, 0);

    return { rows, overallRank, totalCampaignScore, totalCampaignTime };
  };

  const bossSegments = 5;
  const bossPercent =
    hud.bossHp !== null && hud.bossMaxHp && hud.bossMaxHp > 0
      ? Math.max(0, Math.min(1, hud.bossHp / hud.bossMaxHp))
      : 0;

  return (
    <>
      {/* Screen-edge combat feedback overlays */}
      {hud.damageFlash > 0.02 && (
        <div
          aria-hidden="true"
          style={{ opacity: Math.min(0.7, hud.damageFlash * 0.7) }}
          className="pointer-events-none absolute inset-0 z-10 border-[10px] border-rose-500/80 bg-rose-900/20"
        />
      )}
      {hud.healFlash > 0.02 && (
        <div
          aria-hidden="true"
          style={{ opacity: Math.min(0.55, hud.healFlash * 0.55) }}
          className="pointer-events-none absolute inset-0 z-10 border-[8px] border-emerald-400/80 bg-emerald-900/15"
        />
      )}
      {hud.shieldDeflectFlash > 0.02 && (
        <div
          aria-hidden="true"
          style={{ opacity: Math.min(0.45, hud.shieldDeflectFlash * 0.45) }}
          className="pointer-events-none absolute inset-0 z-10 border-4 border-sky-400/75"
        />
      )}
      {hud.upgradeFlash > 0.02 && (
        <div
          aria-hidden="true"
          style={{ opacity: Math.min(0.55, hud.upgradeFlash * 0.55) }}
          className="pointer-events-none absolute inset-0 z-10 border-[7px] border-cyan-300/80 bg-cyan-900/15"
        />
      )}

      {/* Top Tactical HUD Bar */}
      <header className="pointer-events-none absolute top-0 left-0 right-0 z-20 p-3 flex flex-col gap-1.5">
        <div className="pointer-events-auto flex flex-col gap-2 px-3 py-2.5 rounded-xl bg-[#0a0f18]/92 border border-slate-700/75">
          {/* Row 1: Stage Title + Speedrun Timer + Score + Combo */}
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-800/90">
            <div className="min-w-0">
              <div className="font-display text-xs font-bold tracking-wide text-slate-100 truncate">
                Stage {hud.stageId}/3 · {hud.stageTitle}
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <div className="text-right">
                <div className="font-mono-num text-xs font-bold text-slate-100 leading-none">
                  {formatSpeedrunTime(hud.elapsedSeconds)}
                </div>
              </div>

              <div className="h-3.5 w-px bg-slate-700" />

              <div className="text-right">
                <div className="font-mono-num text-xs font-bold text-amber-300 leading-none">
                  {hud.score.toLocaleString()}
                </div>
              </div>

              <div className="flex flex-col items-end min-w-[34px]">
                <span
                  className={`font-mono-num text-xs font-extrabold leading-none ${
                    hud.comboMultiplier >= 3
                      ? 'text-amber-300'
                      : hud.comboMultiplier >= 2
                        ? 'text-cyan-300'
                        : 'text-slate-400'
                  }`}
                >
                  {hud.comboMultiplier}x
                </span>
                <div className="w-8 h-1 mt-0.5 bg-slate-800 rounded-sm overflow-hidden">
                  <div
                    style={{ width: `${Math.round(hud.comboProgress * 100)}%` }}
                    className={`h-full transition-all duration-100 ${
                      hud.comboMultiplier >= 3 ? 'bg-amber-400' : 'bg-cyan-400'
                    }`}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Row 2: Player HP, Active Weapon Upgrade, Enemies Left & Mute */}
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex flex-col gap-1 min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-num text-[11px] font-semibold text-slate-200 whitespace-nowrap">
                  {hud.playerHp}/{hud.playerMaxHp} HP
                </span>
                {hud.weaponUpgrade !== 'none' && (
                  <span
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wide uppercase whitespace-nowrap ${
                      hud.weaponUpgrade === 'rapid'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-400/50'
                        : 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
                    }`}
                  >
                    {hud.weaponUpgrade === 'rapid' ? (
                      <>
                        <Zap className="w-3 h-3" />
                        <span>Rapid-Fire</span>
                      </>
                    ) : (
                      <>
                        <Crosshair className="w-3 h-3" />
                        <span>Spread + Pierce</span>
                      </>
                    )}
                  </span>
                )}
              </div>
              <div className="w-full h-2 rounded-sm bg-slate-800 overflow-hidden">
                <div
                  style={{ width: `${hpPercent}%` }}
                  className={`h-full transition-all duration-150 ${hpBarColor}`}
                />
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 pl-2 border-l border-slate-800">
              <div className="flex flex-col items-end">
                <span className="text-[10px] font-medium text-slate-400 leading-none">
                  Hostiles
                </span>
                <div className="flex items-center gap-1 mt-1">
                  {Array.from({ length: hud.enemiesTotal }).map((_, idx) => {
                    const active = idx < hud.enemiesAlive;
                    return (
                      <span
                        key={idx}
                        className={`w-2.5 h-2.5 rotate-45 border transition-colors ${
                          active
                            ? 'bg-rose-500 border-rose-300'
                            : 'bg-slate-800 border-slate-600'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                className="w-9 h-9 rounded-lg bg-slate-800/90 hover:bg-slate-700/90 border border-slate-600/60 flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
              >
                {hud.muted ? (
                  <VolumeX className="w-4 h-4 text-slate-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-sky-300" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Multi-segment Boss Health Bar (Stage 3) */}
        {hud.phase === 'playing' && hud.bossHp !== null && hud.bossMaxHp !== null && (
          <div className="pointer-events-none px-3 py-2 rounded-xl bg-[#160a10]/92 border border-rose-500/60 flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="font-display tracking-wide text-rose-200 uppercase">
                {hud.bossName ?? 'Juggernaut Boss'}
              </span>
              <span className="font-mono-num text-rose-300">
                {hud.bossHp}/{hud.bossMaxHp}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1 h-2">
              {Array.from({ length: bossSegments }).map((_, idx) => {
                const segMin = idx / bossSegments;
                const segMax = (idx + 1) / bossSegments;
                const segFill = Math.max(
                  0,
                  Math.min(1, (bossPercent - segMin) / (segMax - segMin))
                );
                return (
                  <div
                    key={idx}
                    className="h-full bg-slate-900 rounded-xs overflow-hidden border border-rose-950"
                  >
                    <div
                      style={{ width: `${Math.round(segFill * 100)}%` }}
                      className="h-full bg-rose-500 transition-all duration-100"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Contextual Tactical State Indicator */}
        {hud.phase === 'playing' &&
          (hud.inCover || hud.extractionReady || hud.statusBanner) && (
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {hud.inCover && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#082f49]/92 border border-sky-400/70 text-sky-100 text-xs font-semibold">
                  <Shield className="w-3.5 h-3.5 text-sky-300" />
                  <span>In Cover · Shots Blocked</span>
                </div>
              )}
              {hud.statusBanner && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#064e3b]/92 border border-emerald-400/75 text-emerald-100 text-xs font-semibold">
                  <Heart className="w-3.5 h-3.5 text-emerald-300" />
                  <span>{hud.statusBanner}</span>
                </div>
              )}
              {hud.extractionReady && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#451a03]/92 border border-amber-400/80 text-amber-100 text-xs font-semibold">
                  <Flag className="w-3.5 h-3.5 text-amber-300" />
                  <span>Reach Gold Extraction Pad</span>
                </div>
              )}
            </div>
          )}
      </header>

      {/* Subtle desktop keyboard shortcut hint */}
      {hud.phase === 'playing' && (
        <div className="pointer-events-none hidden sm:flex absolute bottom-3 left-1/2 -translate-x-1/2 z-10 text-[11px] text-slate-400/85 whitespace-nowrap">
          WASD to Move · Space to Fire · R to Reload
        </div>
      )}

      {/* Stage 1 & 2 Cleared Overlay */}
      {hud.phase === 'won' && result && !isFinalStage && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-5 bg-slate-950/75">
          <div className="w-full max-w-[360px] rounded-2xl bg-[#0b111d] border border-amber-400/50 p-5 flex flex-col items-center text-center shadow-2xl">
            <div className="flex items-center justify-center gap-3 mb-2">
              <div
                className={`w-14 h-14 rounded-xl border-2 flex items-center justify-center font-display text-3xl font-extrabold shadow-lg ${
                  RANK_STYLE[result.rank].badge
                }`}
              >
                {result.rank}
              </div>
              <div className="text-left">
                <div className="text-[11px] font-bold tracking-wider uppercase text-amber-300">
                  {RANK_STYLE[result.rank].label}
                  {(result.isNewBestScore || result.isNewBestTime) && (
                    <span className="ml-2 text-emerald-300">· NEW BEST!</span>
                  )}
                </div>
                <h2 className="font-display text-xl font-bold text-white leading-tight">
                  Stage {result.stageId} Cleared!
                </h2>
                <p className="text-xs text-slate-400">{result.stageTitle}</p>
              </div>
            </div>

            {/* Score Breakdown */}
            <div className="w-full rounded-xl bg-slate-900/90 border border-slate-800 p-3 mt-3 text-xs space-y-1.5">
              <div className="flex justify-between text-slate-300">
                <span>Combat Score</span>
                <span className="font-mono-num font-semibold text-white">
                  {result.combatScore.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Time Bonus ({formatSpeedrunTime(result.elapsedSeconds)})</span>
                <span className="font-mono-num font-semibold text-cyan-300">
                  +{result.timeBonus.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Health Bonus ({result.playerHp} HP)</span>
                <span className="font-mono-num font-semibold text-emerald-300">
                  +{result.healthBonus.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Accuracy Bonus ({result.accuracyPct}%)</span>
                <span className="font-mono-num font-semibold text-sky-300">
                  +{result.accuracyBonus.toLocaleString()}
                </span>
              </div>
              <div className="pt-1.5 border-t border-slate-800 flex justify-between text-sm font-bold">
                <span className="text-white">Final Score</span>
                <span className="font-mono-num text-amber-300">
                  {result.totalScore.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Personal Best Record */}
            <div className="w-full grid grid-cols-2 gap-2 mt-2.5 py-2 px-3 rounded-lg bg-slate-900/60 border border-slate-800/80 text-[11px]">
              <div className="text-left">
                <span className="text-slate-400 block">Personal Best Time</span>
                <span className="font-mono-num font-bold text-slate-100">
                  {formatSpeedrunTime(result.record.bestTime)}
                </span>
              </div>
              <div className="text-right">
                <span className="text-slate-400 block">Personal Best Score</span>
                <span className="font-mono-num font-bold text-amber-200">
                  {result.record.bestScore.toLocaleString()} ({result.record.bestRank})
                </span>
              </div>
            </div>

            {/* Next Stage & Replay CTAs */}
            <div className="w-full flex flex-col gap-2 mt-4">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onNextStage();
                }}
                className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <span>Next Stage</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRestart();
                }}
                className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Replay Stage {result.stageId}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stage 3 Cleared: Campaign Complete Leaderboard Summary */}
      {hud.phase === 'won' && result && isFinalStage && (() => {
        const campaign = buildCampaignRows();
        return (
          <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/80">
            <div className="w-full max-w-[380px] rounded-2xl bg-[#0b111d] border border-amber-400/55 p-5 flex flex-col items-center text-center shadow-2xl">
              <div className="flex items-center gap-3 mb-2">
                <div
                  className={`w-14 h-14 rounded-xl border-2 flex items-center justify-center font-display text-3xl font-extrabold shadow-lg ${
                    RANK_STYLE[campaign.overallRank].badge
                  }`}
                >
                  {campaign.overallRank}
                </div>
                <div className="text-left">
                  <div className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    <Trophy className="w-3.5 h-3.5" />
                    <span>Campaign Complete · Final Rank</span>
                  </div>
                  <h2 className="font-display text-xl font-bold text-white leading-tight">
                    Vanguard Operation Cleared
                  </h2>
                  <p className="font-mono-num text-xs text-slate-300 mt-0.5">
                    Total: {campaign.totalCampaignScore.toLocaleString()} pts ·{' '}
                    {formatSpeedrunTime(campaign.totalCampaignTime)}
                  </p>
                </div>
              </div>

              {/* Stage-by-Stage Leaderboard Table */}
              <div className="w-full rounded-xl bg-slate-900/95 border border-slate-800 overflow-hidden mt-3">
                <div className="grid grid-cols-12 px-3 py-1.5 bg-slate-800/70 text-[10px] font-bold uppercase tracking-wider text-slate-400 text-left">
                  <div className="col-span-5">Stage</div>
                  <div className="col-span-2 text-center">Rank</div>
                  <div className="col-span-2 text-right">Time</div>
                  <div className="col-span-3 text-right">Score</div>
                </div>
                <div className="divide-y divide-slate-800/80">
                  {campaign.rows.map((row) => (
                    <div
                      key={row.id}
                      className="grid grid-cols-12 items-center px-3 py-2 text-xs text-left"
                    >
                      <div className="col-span-5 pr-1">
                        <div className="font-semibold text-slate-100 truncate">
                          {row.id}. {row.title}
                        </div>
                        {row.hasData && (
                          <div className="font-mono-num text-[10px] text-slate-400">
                            Best {row.bestScore.toLocaleString()} ·{' '}
                            {formatSpeedrunTime(row.bestTime)}
                          </div>
                        )}
                      </div>
                      <div className="col-span-2 flex justify-center">
                        <span
                          className={`w-6 h-6 rounded border flex items-center justify-center font-display text-xs font-extrabold ${
                            RANK_STYLE[row.rank].badge
                          }`}
                        >
                          {row.rank}
                        </span>
                      </div>
                      <div className="col-span-2 text-right font-mono-num text-[11px] text-cyan-200">
                        {row.hasData ? formatSpeedrunTime(row.time) : '--'}
                      </div>
                      <div className="col-span-3 text-right font-mono-num font-bold text-amber-300">
                        {row.hasData ? row.score.toLocaleString() : '--'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Actions */}
              <div className="w-full flex flex-col gap-2 mt-4">
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onPlayCampaignAgain();
                  }}
                  className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Play Campaign Again</span>
                </button>

                <div className="grid grid-cols-3 gap-1.5">
                  {([1, 2, 3] as StageId[]).map((sid) => (
                    <button
                      key={sid}
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onSelectStage(sid);
                      }}
                      className="min-h-[36px] px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition-colors cursor-pointer"
                    >
                      Stage {sid}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Mission Failed Overlay */}
      {hud.phase === 'lost' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-6 bg-slate-950/75">
          <div className="w-full max-w-[330px] rounded-2xl bg-[#0b111d] border border-rose-500/50 p-6 flex flex-col items-center text-center shadow-2xl">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Stage {hud.stageId} · {hud.stageTitle}
            </div>
            <h2 className="font-display text-2xl font-bold text-rose-400 tracking-tight mt-0.5">
              Mission Failed
            </h2>
            <p className="text-sm text-slate-300 mt-1.5">
              Operative downed in action. Stop behind steel barriers to auto-crouch and block incoming fire.
            </p>

            <div className="w-full grid grid-cols-2 gap-2 mt-4 py-2 px-3 rounded-lg bg-slate-900/80 border border-slate-800 text-xs">
              <div>
                <span className="text-slate-400 block text-[10px]">Time</span>
                <span className="font-mono-num font-bold text-slate-100">
                  {formatSpeedrunTime(hud.elapsedSeconds)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">Score</span>
                <span className="font-mono-num font-bold text-amber-300">
                  {hud.score.toLocaleString()}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="mt-5 w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 active:scale-[0.98] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Retry Stage {hud.stageId}</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};
