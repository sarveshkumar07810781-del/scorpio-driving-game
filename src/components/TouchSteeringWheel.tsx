import React, { useRef } from 'react';

interface TouchSteeringWheelProps {
  /** Normalized visual angle -1..1 (synced with keyboard & simulator) */
  steeringAngle: number;
  /** Called with -1..1 while dragging, or null when released */
  onSteerChange: (value: number | null) => void;
  sizeClass?: string;
}

const MAX_DEG = 105;

export const TouchSteeringWheel: React.FC<TouchSteeringWheelProps> = ({
  steeringAngle,
  onSteerChange,
  sizeClass = 'w-32 h-32 sm:w-40 sm:h-40 md:w-44 md:h-44',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const activePointerId = useRef<number | null>(null);
  const startAngleDeg = useRef<number>(0);
  const startX = useRef<number>(0);
  const baseValue = useRef<number>(0);

  const getPointerAngle = (clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== null) return;
    e.preventDefault();
    activePointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    startAngleDeg.current = getPointerAngle(e.clientX, e.clientY);
    startX.current = e.clientX;
    baseValue.current = steeringAngle;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();

    // Blend circular angular drag with intuitive horizontal drag for thumb ease
    const currentDeg = getPointerAngle(e.clientX, e.clientY);
    let deltaDeg = currentDeg - startAngleDeg.current;
    if (deltaDeg > 180) deltaDeg -= 360;
    if (deltaDeg < -180) deltaDeg += 360;

    const dx = e.clientX - startX.current;
    const horizVal = baseValue.current + dx / 68;
    const angVal = baseValue.current + deltaDeg / 90;

    // Pick whichever gesture gives stronger intentional input
    const next =
      Math.abs(dx) > 12 && Math.abs(horizVal - baseValue.current) > Math.abs(angVal - baseValue.current) * 0.85
        ? horizVal
        : angVal;

    const clamped = Math.max(-1, Math.min(1, next));
    onSteerChange(clamped);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    activePointerId.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if already released
    }
    onSteerChange(null);
  };

  const rotDeg = steeringAngle * MAX_DEG;

  return (
    <div
      ref={containerRef}
      role="slider"
      aria-label="Steering Wheel"
      aria-valuemin={-100}
      aria-valuemax={100}
      aria-valuenow={Math.round(steeringAngle * 100)}
      tabIndex={-1}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`relative ${sizeClass} rounded-full cursor-grab active:cursor-grabbing touch-none select-none flex items-center justify-center`}
      style={{
        WebkitTapHighlightColor: 'transparent',
      }}
    >
      {/* Subtle dark ambient rim shadow behind wheel */}
      <div
        className="w-full h-full rounded-full transition-transform duration-[45ms] ease-out will-change-transform"
        style={{
          transform: `rotate(${rotDeg}deg)`,
          filter: 'drop-shadow(0 10px 18px rgba(0, 0, 0, 0.65))',
        }}
      >
        <svg viewBox="0 0 200 200" className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id="rimGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#3f4652" />
              <stop offset="30%" stopColor="#1b2028" />
              <stop offset="68%" stopColor="#11141a" />
              <stop offset="100%" stopColor="#2f3540" />
            </linearGradient>
            <linearGradient id="spokeGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#e2e8f0" />
              <stop offset="48%" stopColor="#94a3b8" />
              <stop offset="100%" stopColor="#475569" />
            </linearGradient>
            <radialGradient id="hubGrad" cx="42%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#343a46" />
              <stop offset="65%" stopColor="#191d24" />
              <stop offset="100%" stopColor="#0f1217" />
            </radialGradient>
          </defs>

          {/* Outer thick leather steering rim */}
          <circle
            cx="100"
            cy="100"
            r="80"
            fill="none"
            stroke="url(#rimGrad)"
            strokeWidth="22"
          />

          {/* Subtle rim inner highlight bevel */}
          <circle
            cx="100"
            cy="100"
            r="88"
            fill="none"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="1.2"
          />
          <circle
            cx="100"
            cy="100"
            r="70"
            fill="none"
            stroke="rgba(0,0,0,0.45)"
            strokeWidth="1.6"
          />

          {/* Stitched leather accent seam */}
          <circle
            cx="100"
            cy="100"
            r="74"
            fill="none"
            stroke="rgba(245,158,11,0.32)"
            strokeWidth="1"
            strokeDasharray="3 4"
          />

          {/* Red 12 o'clock motorsport center marker */}
          <path
            d="M 94 12 L 106 12 L 105 29 L 95 29 Z"
            fill="#ef4444"
          />
          <path
            d="M 95.5 12 L 104.5 12 L 104 29 L 96 29 Z"
            fill="none"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="0.8"
          />

          {/* Left brushed aluminum spoke */}
          <path
            d="M 28 91 L 78 93 L 78 112 L 30 110 Z"
            fill="url(#spokeGrad)"
            stroke="#1e293b"
            strokeWidth="1.2"
          />
          {/* Right brushed aluminum spoke */}
          <path
            d="M 172 91 L 122 93 L 122 112 L 170 110 Z"
            fill="url(#spokeGrad)"
            stroke="#1e293b"
            strokeWidth="1.2"
          />
          {/* Bottom brushed aluminum split spoke */}
          <path
            d="M 86 122 L 114 122 L 109 172 L 91 172 Z"
            fill="url(#spokeGrad)"
            stroke="#1e293b"
            strokeWidth="1.2"
          />
          <rect x="97" y="132" width="6" height="32" rx="3" fill="#0f172a" opacity="0.7" />

          {/* Perforated grip thumb bolsters (9 & 3 o'clock) */}
          <rect x="13" y="80" width="12" height="38" rx="6" fill="#232833" stroke="#0b0e14" strokeWidth="1" />
          <rect x="175" y="80" width="12" height="38" rx="6" fill="#232833" stroke="#0b0e14" strokeWidth="1" />

          {/* Center Airbag Boss Hub */}
          <circle
            cx="100"
            cy="104"
            r="32"
            fill="url(#hubGrad)"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="1.6"
          />
          {/* Subtle inner chrome crest ring */}
          <circle
            cx="100"
            cy="104"
            r="14"
            fill="none"
            stroke="#cbd5e1"
            strokeWidth="2.2"
          />
          {/* Minimalist apex chevron mark inside crest */}
          <path
            d="M 93 108 L 100 96 L 107 108"
            fill="none"
            stroke="#f59e0b"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
};
