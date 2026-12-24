import React from 'react';
import { Volume2 } from 'lucide-react';

interface PedalsProps {
  gasPressed: boolean;
  brakePressed: boolean;
  onGasChange: (active: boolean) => void;
  onBrakeChange: (active: boolean) => void;
  onHornChange: (active: boolean) => void;
  /** Flip order subtly so Gas sits toward outer edge or ergonomic thumb reach */
  alignRight?: boolean;
}

export const Pedals: React.FC<PedalsProps> = ({
  gasPressed,
  brakePressed,
  onGasChange,
  onBrakeChange,
  onHornChange,
  alignRight = false,
}) => {
  const bindHold = (onChange: (active: boolean) => void) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      onChange(true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      onChange(false);
    },
    onPointerCancel: () => onChange(false),
    onLostPointerCapture: () => onChange(false),
  });

  const brakeEl = (
    <button
      type="button"
      aria-label="Brake pedal"
      {...bindHold(onBrakeChange)}
      className={`relative w-[68px] h-[84px] sm:w-[78px] sm:h-[96px] rounded-xl border transition-transform duration-100 touch-none flex flex-col items-center justify-between py-2.5 px-2 cursor-pointer ${
        brakePressed
          ? 'translate-y-1.5 scale-[0.95] border-red-500/80 bg-[#2a1216] shadow-[0_0_24px_rgba(239,68,68,0.45)]'
          : 'border-white/20 bg-[#1a1f28]/90 shadow-[0_8px_18px_rgba(0,0,0,0.65)] hover:border-white/35'
      }`}
      style={{ WebkitTapHighlightColor: 'transparent' }}
    >
      {/* Brushed metal horizontal grip slats */}
      <div className="w-full flex flex-col gap-1.5 mt-0.5">
        <span className={`block h-1.5 rounded-full ${brakePressed ? 'bg-red-400/80' : 'bg-slate-400/55'}`} />
        <span className={`block h-1.5 rounded-full ${brakePressed ? 'bg-red-400/80' : 'bg-slate-400/55'}`} />
        <span className={`block h-1.5 rounded-full ${brakePressed ? 'bg-red-400/80' : 'bg-slate-400/55'}`} />
      </div>
      <span
        className={`font-display text-[11px] font-semibold tracking-wider ${
          brakePressed ? 'text-red-300' : 'text-slate-200'
        }`}
      >
        BRAKE
      </span>
    </button>
  );

  const gasEl = (
    <button
      type="button"
      aria-label="Gas accelerator pedal"
      {...bindHold(onGasChange)}
      className={`relative w-[62px] h-[112px] sm:w-[72px] sm:h-[126px] rounded-xl border transition-transform duration-100 touch-none flex flex-col items-center justify-between py-2.5 px-2 cursor-pointer ${
        gasPressed
          ? 'translate-y-2 scale-[0.95] border-amber-400/90 bg-[#241c0d] shadow-[0_0_24px_rgba(245,158,11,0.45)]'
          : 'border-white/20 bg-[#1a1f28]/90 shadow-[0_8px_18px_rgba(0,0,0,0.65)] hover:border-white/35'
      }`}
      style={{ WebkitTapHighlightColor: 'transparent' }}
    >
      {/* Tall slotted accelerator tread */}
      <div className="w-full flex flex-col gap-2 mt-1">
        <span className={`block h-1.5 rounded-full ${gasPressed ? 'bg-amber-400/90' : 'bg-slate-400/55'}`} />
        <span className={`block h-1.5 rounded-full ${gasPressed ? 'bg-amber-400/90' : 'bg-slate-400/55'}`} />
        <span className={`block h-1.5 rounded-full ${gasPressed ? 'bg-amber-400/90' : 'bg-slate-400/55'}`} />
        <span className={`block h-1.5 rounded-full ${gasPressed ? 'bg-amber-400/90' : 'bg-slate-400/55'}`} />
        <span className={`block h-1.5 rounded-full ${gasPressed ? 'bg-amber-400/90' : 'bg-slate-400/55'}`} />
      </div>
      <span
        className={`font-display text-[11px] font-semibold tracking-wider ${
          gasPressed ? 'text-amber-300' : 'text-slate-200'
        }`}
      >
        GAS
      </span>
    </button>
  );

  return (
    <div
      className={`flex items-end gap-2.5 sm:gap-3.5 ${alignRight ? 'flex-row-reverse' : 'flex-row'}`}
    >
      {brakeEl}
      {gasEl}
      <button
        type="button"
        aria-label="Honk horn"
        {...bindHold(onHornChange)}
        className="w-11 h-11 sm:w-12 sm:h-12 mb-1 rounded-full border border-white/20 bg-[#141922]/90 hover:bg-[#1e2634] active:scale-95 active:border-amber-400/80 active:text-amber-300 text-slate-200 flex items-center justify-center shadow-[0_6px_14px_rgba(0,0,0,0.55)] transition-transform cursor-pointer touch-none"
        title="Horn (H)"
      >
        <Volume2 className="w-5 h-5" />
      </button>
    </div>
  );
};
