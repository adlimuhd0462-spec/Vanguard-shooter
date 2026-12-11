import React, { useRef, useState } from 'react';
import { Crosshair, RotateCw } from 'lucide-react';
import { soundFX } from '../audio/soundEffects';

interface FireButtonProps {
  onFireChange: (active: boolean) => void;
  onReload: () => void;
  lockedTargetName: string | null;
  ammo: number;
  maxAmmo: number;
  isReloading: boolean;
  reloadProgress: number;
  disabled?: boolean;
}

const RING_RADIUS = 48;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export const FireButton: React.FC<FireButtonProps> = ({
  onFireChange,
  onReload,
  lockedTargetName,
  ammo,
  maxAmmo,
  isReloading,
  reloadProgress,
  disabled,
}) => {
  const activePointerId = useRef<number | null>(null);
  const [pressed, setPressed] = useState(false);

  const releaseFire = () => {
    activePointerId.current = null;
    setPressed(false);
    onFireChange(false);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled) return;
    e.preventDefault();
    soundFX.unlock();
    if (activePointerId.current === null) {
      activePointerId.current = e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);
      setPressed(true);
      onFireChange(true);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    releaseFire();
  };

  const canManualReload = !disabled && !isReloading && ammo < maxAmmo;
  const lowAmmo = ammo <= 4 && ammo > 0;
  const dashOffset = RING_CIRCUMFERENCE * (1 - Math.max(0, Math.min(1, reloadProgress)));

  const segActiveColor = isReloading
    ? 'bg-cyan-400'
    : lowAmmo
      ? 'bg-amber-400'
      : 'bg-sky-400';

  const filledSegments = isReloading
    ? Math.round(reloadProgress * maxAmmo)
    : ammo;

  return (
    <div className="flex flex-col items-end gap-2 select-none">
      {/* 12-Round Magazine Bar & Infinite Reserve Counter */}
      <div className="w-[144px] px-2.5 py-1.5 rounded-lg bg-[#0a0f18]/92 border border-slate-700/80 flex flex-col gap-1">
        <div className="flex items-center justify-between text-[10px] leading-none">
          <span
            className={`font-bold tracking-wider uppercase ${
              isReloading
                ? 'text-cyan-300'
                : ammo === 0
                  ? 'text-rose-400'
                  : lowAmmo
                    ? 'text-amber-300'
                    : 'text-slate-300'
            }`}
          >
            {isReloading ? 'RELOADING...' : 'MAGAZINE'}
          </span>
          <span className="font-mono-num font-bold text-slate-100">
            {ammo}/{maxAmmo} <span className="text-sky-400">∞</span>
          </span>
        </div>

        <div className="grid grid-cols-12 gap-[2px] h-1.5">
          {Array.from({ length: maxAmmo }).map((_, idx) => {
            const active = idx < filledSegments;
            return (
              <span
                key={idx}
                className={`h-full rounded-[1px] transition-colors duration-75 ${
                  active ? segActiveColor : 'bg-slate-800'
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* Reload (R) Button + Primary FIRE Button with SVG Reload Ring */}
      <div className="flex items-end gap-2.5">
        <div className="flex flex-col items-center gap-1 pb-1">
          <button
            type="button"
            aria-label="Reload weapon"
            disabled={!canManualReload}
            onPointerDown={(e) => {
              if (!canManualReload) return;
              e.preventDefault();
              soundFX.unlock();
              onReload();
            }}
            onClick={(e) => {
              e.currentTarget.blur();
            }}
            className={`w-12 h-12 rounded-full touch-none border-2 flex flex-col items-center justify-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              isReloading
                ? 'bg-cyan-950/90 border-cyan-400 text-cyan-300 cursor-default'
                : canManualReload
                  ? 'bg-slate-900/90 border-cyan-400/80 text-cyan-200 hover:bg-slate-800 active:scale-95 cursor-pointer'
                  : 'bg-slate-900/55 border-slate-700/60 text-slate-500 cursor-default'
            }`}
          >
            <RotateCw
              className={`w-4 h-4 ${isReloading ? 'animate-spin' : ''}`}
              strokeWidth={2.3}
            />
            <span className="font-mono-num text-[9px] font-bold leading-none mt-0.5">
              R
            </span>
          </button>
          <span className="text-[10px] font-medium text-slate-400 leading-none">
            Reload
          </span>
        </div>

        <div className="flex flex-col items-center gap-1.5">
          <div className="relative w-24 h-24">
            {/* Crisp SVG 0.9s Reload Progress Ring */}
            {isReloading && (
              <svg
                viewBox="0 0 104 104"
                aria-hidden="true"
                className="pointer-events-none absolute -inset-1 w-[104px] h-[104px] -rotate-90 z-10"
              >
                <circle
                  cx="52"
                  cy="52"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="rgba(34, 211, 238, 0.22)"
                  strokeWidth="4.5"
                />
                <circle
                  cx="52"
                  cy="52"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  strokeDashoffset={dashOffset}
                />
              </svg>
            )}

            <button
              type="button"
              aria-label="Fire weapon"
              onPointerDown={handlePointerDown}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onLostPointerCapture={releaseFire}
              disabled={disabled}
              className={`relative w-24 h-24 rounded-full touch-none flex flex-col items-center justify-center gap-1 border-2 transition-transform duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 ${
                isReloading
                  ? 'bg-cyan-950/85 border-cyan-500/75 text-cyan-200'
                  : pressed
                    ? 'scale-95 bg-rose-600 border-rose-200 text-white shadow-lg shadow-rose-500/40'
                    : lockedTargetName
                      ? 'bg-rose-950/85 border-rose-400/85 text-rose-100 hover:bg-rose-900/90'
                      : 'bg-slate-900/80 border-slate-500/60 text-slate-100 hover:bg-slate-800/85'
              }`}
            >
              {isReloading ? (
                <>
                  <RotateCw className="w-6 h-6 animate-spin text-cyan-300" strokeWidth={2.2} />
                  <span className="font-mono-num text-[11px] font-bold tracking-wide text-cyan-200">
                    {Math.round(reloadProgress * 100)}%
                  </span>
                </>
              ) : (
                <>
                  <Crosshair className="w-7 h-7" strokeWidth={2.2} />
                  <span className="font-display text-sm font-bold tracking-wider">FIRE</span>
                </>
              )}
            </button>
          </div>

          <span
            className={`text-[11px] font-medium tracking-wide ${
              isReloading
                ? 'text-cyan-300 font-semibold'
                : 'text-slate-300/80'
            }`}
          >
            {isReloading
              ? 'RELOADING...'
              : lockedTargetName
                ? 'Target Locked'
                : 'Aim & Shoot'}
          </span>
        </div>
      </div>
    </div>
  );
};
