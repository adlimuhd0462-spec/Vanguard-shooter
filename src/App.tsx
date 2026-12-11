import { useCallback, useEffect, useRef, useState } from 'react';
import { soundFX } from './audio/soundEffects';
import { FireButton } from './components/FireButton';
import { GameHUD } from './components/GameHUD';
import { VirtualJoystick } from './components/VirtualJoystick';
import { TacticalGameEngine } from './game/TacticalGameEngine';
import type { HudSnapshot, StageId, StageScoreBreakdown } from './types/game';

const INITIAL_HUD: HudSnapshot = {
  stageId: 1,
  stageTitle: 'Warehouse Breach',
  phase: 'playing',
  playerHp: 100,
  playerMaxHp: 100,
  inCover: false,
  isFiring: false,
  lockedTargetName: null,
  enemiesAlive: 3,
  enemiesTotal: 3,
  extractionReady: false,
  elapsedSeconds: 0,
  score: 0,
  comboMultiplier: 1,
  comboProgress: 0,
  weaponUpgrade: 'none',
  bossHp: null,
  bossMaxHp: null,
  bossName: null,
  damageFlash: 0,
  healFlash: 0,
  shieldDeflectFlash: 0,
  upgradeFlash: 0,
  statusBanner: null,
  muted: false,
  shotsFired: 0,
  shotsHit: 0,
  ammo: 12,
  maxAmmo: 12,
  isReloading: false,
  reloadProgress: 0,
  stageResult: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<TacticalGameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [campaignResults, setCampaignResults] = useState<
    Partial<Record<StageId, StageScoreBreakdown>>
  >({});

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new TacticalGameEngine(
      mount,
      (snapshot) => {
        setHud(snapshot);
        if (snapshot.phase === 'won' && snapshot.stageResult) {
          const stageResult = snapshot.stageResult;
          setCampaignResults((prev) => {
            const existing = prev[stageResult.stageId];
            if (
              existing &&
              existing.totalScore === stageResult.totalScore &&
              existing.elapsedSeconds === stageResult.elapsedSeconds
            ) {
              return prev;
            }
            return {
              ...prev,
              [stageResult.stageId]: stageResult,
            };
          });
        }
      },
      1
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Desktop keyboard controls (WASD / Arrow Keys + Space to Fire)
  useEffect(() => {
    const pressed = new Set<string>();

    const syncKeys = () => {
      const engine = engineRef.current;
      if (!engine) return;

      let kx = 0;
      let ky = 0;
      if (pressed.has('KeyA') || pressed.has('ArrowLeft')) kx -= 1;
      if (pressed.has('KeyD') || pressed.has('ArrowRight')) kx += 1;
      if (pressed.has('KeyW') || pressed.has('ArrowUp')) ky += 1;
      if (pressed.has('KeyS') || pressed.has('ArrowDown')) ky -= 1;

      engine.setKeyInput(kx, ky);
      engine.setFireKey(pressed.has('Space'));
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyR' && !e.repeat) {
        e.preventDefault();
        soundFX.unlock();
        engineRef.current?.triggerReload();
        return;
      }
      if (
        [
          'KeyW',
          'KeyA',
          'KeyS',
          'KeyD',
          'ArrowUp',
          'ArrowDown',
          'ArrowLeft',
          'ArrowRight',
          'Space',
        ].includes(e.code)
      ) {
        e.preventDefault();
        soundFX.unlock();
        pressed.add(e.code);
        syncKeys();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (pressed.has(e.code)) {
        pressed.delete(e.code);
        syncKeys();
      }
    };

    const onBlur = () => {
      pressed.clear();
      syncKeys();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const handleJoystickChange = useCallback((x: number, y: number) => {
    engineRef.current?.setJoystickInput(x, y);
  }, []);

  const handleFireChange = useCallback((active: boolean) => {
    engineRef.current?.setFireTouch(active);
  }, []);

  const handleToggleMute = useCallback(() => {
    soundFX.unlock();
    const next = !soundFX.isMuted();
    soundFX.setMuted(next);
    setMuted(next);
    setHud((prev) => ({ ...prev, muted: next }));
  }, []);

  const handleRestart = useCallback(() => {
    soundFX.unlock();
    engineRef.current?.resetMission();
  }, []);

  const handleNextStage = useCallback(() => {
    soundFX.unlock();
    const nextId: StageId = hud.stageId === 1 ? 2 : 3;
    engineRef.current?.loadStage(nextId);
  }, [hud.stageId]);

  const handlePlayCampaignAgain = useCallback(() => {
    soundFX.unlock();
    setCampaignResults({});
    engineRef.current?.loadStage(1);
  }, []);

  const handleSelectStage = useCallback((stageId: StageId) => {
    soundFX.unlock();
    engineRef.current?.loadStage(stageId);
  }, []);

  const handleReload = useCallback(() => {
    soundFX.unlock();
    engineRef.current?.triggerReload();
  }, []);

  return (
    <main className="w-full h-[100dvh] bg-[#060910] flex items-center justify-center overflow-hidden">
      {/* Centered mobile game frame */}
      <div className="relative w-full max-w-[480px] h-[100dvh] sm:h-[min(100dvh,880px)] sm:rounded-3xl sm:border sm:border-slate-800/90 overflow-hidden bg-[#0c1322] shadow-2xl">
        {/* Isolated Three.js WebGL Mount */}
        <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

        {/* Tactical HUD & Win/Lose Overlays */}
        <GameHUD
          hud={{ ...hud, muted }}
          campaignResults={campaignResults}
          onToggleMute={handleToggleMute}
          onRestart={handleRestart}
          onNextStage={handleNextStage}
          onPlayCampaignAgain={handlePlayCampaignAgain}
          onSelectStage={handleSelectStage}
        />

        {/* Dual-Thumb Bottom Touch Controls */}
        {hud.phase === 'playing' && (
          <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-20 px-4 pb-6 pt-2 flex items-end justify-between">
            <div className="pointer-events-auto">
              <VirtualJoystick onChange={handleJoystickChange} />
            </div>
            <div className="pointer-events-auto">
              <FireButton
                onFireChange={handleFireChange}
                onReload={handleReload}
                lockedTargetName={hud.lockedTargetName}
                ammo={hud.ammo}
                maxAmmo={hud.maxAmmo}
                isReloading={hud.isReloading}
                reloadProgress={hud.reloadProgress}
              />
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
