import React, { useRef, useState } from 'react';
import { soundFX } from '../audio/soundEffects';

interface VirtualJoystickProps {
  onChange: (x: number, y: number) => void;
  disabled?: boolean;
}

export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({ onChange, disabled }) => {
  const baseRef = useRef<HTMLDivElement>(null);
  const activePointerId = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const maxRadius = 38;

  const updateFromPointer = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);

    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }

    setKnobOffset({ x: dx, y: dy });

    // Smooth radial deadzone (4px) and normalize to -1..1 (invert Y so UP = +1 North, DOWN = -1 South)
    const clampedDist = Math.min(dist, maxRadius);
    const deadzone = 4;
    if (clampedDist < deadzone) {
      onChange(0, 0);
      return;
    }
    const scaled = (clampedDist - deadzone) / (maxRadius - deadzone);
    const nx = (dx / clampedDist) * scaled;
    const ny = -(dy / clampedDist) * scaled;
    onChange(nx, ny);
  };

  const resetStick = () => {
    activePointerId.current = null;
    setActive(false);
    setKnobOffset({ x: 0, y: 0 });
    onChange(0, 0);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.preventDefault();
    soundFX.unlock();
    if (activePointerId.current === null) {
      activePointerId.current = e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);
      setActive(true);
      updateFromPointer(e.clientX, e.clientY);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    resetStick();
  };

  return (
    <div className="flex flex-col items-center gap-1.5 select-none">
      <div
        ref={baseRef}
        role="slider"
        aria-label="Movement joystick"
        aria-valuetext={active ? 'Moving' : 'Idle'}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onLostPointerCapture={resetStick}
        className={`relative w-28 h-28 rounded-full touch-none flex items-center justify-center transition-colors duration-150 border ${
          active
            ? 'bg-slate-900/80 border-sky-400/70'
            : 'bg-slate-950/65 border-slate-600/50'
        }`}
      >
        {/* Subtle cardinal crosshairs */}
        <div className="pointer-events-none absolute inset-3 rounded-full border border-slate-700/45" />
        <div className="pointer-events-none absolute w-16 h-[1px] bg-slate-700/40" />
        <div className="pointer-events-none absolute h-16 w-[1px] bg-slate-700/40" />

        {/* Thumb puck */}
        <div
          style={{
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
          }}
          className={`pointer-events-none w-12 h-12 rounded-full border flex items-center justify-center transition-colors duration-100 ${
            active
              ? 'bg-sky-500/90 border-sky-200 shadow-lg shadow-sky-500/30'
              : 'bg-slate-700/90 border-slate-400/60'
          }`}
        >
          <div className="w-3.5 h-3.5 rounded-full bg-white/85" />
        </div>
      </div>
      <span className="text-[11px] font-medium tracking-wide text-slate-300/80">
        Move · Auto-Cover
      </span>
    </div>
  );
};
