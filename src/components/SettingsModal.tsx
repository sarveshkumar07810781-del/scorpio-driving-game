import React from 'react';
import { X, ArrowLeftRight, Volume2, VolumeX, RotateCcw } from 'lucide-react';
import type { SimSettings, TimeOfDay } from '../game/types';
import { isWheelOnRight } from '../game/types';

interface SettingsModalProps {
  open: boolean;
  settings: SimSettings;
  bestScore: number;
  onChange: (next: SimSettings) => void;
  onResetBestScore: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  bestScore,
  onChange,
  onResetBestScore,
  onClose,
}) => {
  if (!open) return null;

  const wheelRight = isWheelOnRight(settings);

  const update = (patch: Partial<SimSettings>) => {
    onChange({ ...settings, ...patch });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/72"
      role="dialog"
      aria-modal="true"
      aria-label="Driving Settings"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[#111620] border border-white/12 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-lg font-semibold text-white tracking-wide">
              Settings
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Game paused · Preferences saved automatically
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-9 h-9 rounded-lg border border-white/10 bg-white/5 hover:bg-white/12 text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-5 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* 1. Driver Seat / Steering Position */}
          <div>
            <div className="text-xs font-semibold text-slate-300 mb-2.5">
              Driver Seat / Steering Position
            </div>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-black/35 border border-white/8">
              <button
                type="button"
                onClick={() => update({ seatSide: 'rhd' })}
                className={`px-3 py-2.5 rounded-lg text-left transition-colors cursor-pointer ${
                  settings.seatSide === 'rhd'
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <div className="text-xs font-semibold whitespace-nowrap">Right-Hand Drive</div>
                <div
                  className={`text-[11px] mt-0.5 ${
                    settings.seatSide === 'rhd' ? 'text-slate-900/80' : 'text-slate-400'
                  }`}
                >
                  India / UK Style
                </div>
              </button>
              <button
                type="button"
                onClick={() => update({ seatSide: 'lhd' })}
                className={`px-3 py-2.5 rounded-lg text-left transition-colors cursor-pointer ${
                  settings.seatSide === 'lhd'
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <div className="text-xs font-semibold whitespace-nowrap">Left-Hand Drive</div>
                <div
                  className={`text-[11px] mt-0.5 ${
                    settings.seatSide === 'lhd' ? 'text-slate-900/80' : 'text-slate-400'
                  }`}
                >
                  US / Europe Style
                </div>
              </button>
            </div>
          </div>

          {/* 2. Independent Swap On-Screen Controls */}
          <div className="flex items-center justify-between gap-4 pt-1 border-t border-white/8">
            <div className="pt-3">
              <div className="text-sm font-medium text-slate-100">
                Swap On-Screen Controls
              </div>
              <div className="text-xs text-slate-400 mt-0.5 tabular-nums">
                Wheel: {wheelRight ? 'Bottom-Right' : 'Bottom-Left'} · Pedals:{' '}
                {wheelRight ? 'Bottom-Left' : 'Bottom-Right'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => update({ swapControls: !settings.swapControls })}
              className={`mt-3 shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                settings.swapControls
                  ? 'bg-amber-500/18 border-amber-400/60 text-amber-300'
                  : 'bg-white/6 border-white/12 text-slate-200 hover:bg-white/12'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              {settings.swapControls ? 'Swapped' : 'Swap'}
            </button>
          </div>

          {/* 3. Steering Sensitivity Slider */}
          <div className="pt-3 border-t border-white/8">
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="steer-sens" className="text-sm font-medium text-slate-100">
                Steering Sensitivity
              </label>
              <span className="font-display text-sm font-semibold text-amber-400 tabular-nums">
                {settings.steeringSensitivity.toFixed(1)}×
              </span>
            </div>
            <input
              id="steer-sens"
              type="range"
              min={0.5}
              max={1.8}
              step={0.1}
              value={settings.steeringSensitivity}
              onChange={(e) =>
                update({ steeringSensitivity: parseFloat(e.target.value) })
              }
              className="sim-slider"
            />
            <div className="flex justify-between text-[11px] text-slate-400 mt-1.5">
              <span>Smooth</span>
              <span>Balanced</span>
              <span>Sharp</span>
            </div>
          </div>

          {/* 4. Highway Lighting / Time of Day */}
          <div className="pt-3 border-t border-white/8">
            <div className="text-sm font-medium text-slate-100 mb-2">
              Highway Lighting
            </div>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-black/35 border border-white/8">
              {(['sunset', 'day', 'night'] as TimeOfDay[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => update({ timeOfDay: mode })}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer whitespace-nowrap ${
                    settings.timeOfDay === mode
                      ? 'bg-slate-200 text-slate-950'
                      : 'text-slate-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {/* 5. Audio & On-Screen Controls Visibility */}
          <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-white/8">
            <button
              type="button"
              onClick={() => update({ muted: !settings.muted })}
              className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                settings.muted
                  ? 'border-red-500/40 bg-red-500/12 text-red-300'
                  : 'border-white/12 bg-white/6 text-slate-100 hover:bg-white/12'
              }`}
            >
              {settings.muted ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
              {settings.muted ? 'Sound Off' : 'Sound On'}
            </button>

            <button
              type="button"
              onClick={() =>
                update({ showTouchControls: !settings.showTouchControls })
              }
              className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                settings.showTouchControls
                  ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                  : 'border-white/12 bg-white/6 text-slate-300 hover:bg-white/12'
              }`}
            >
              {settings.showTouchControls ? 'Wheel Visible' : 'Wheel Hidden'}
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-t border-white/10 bg-black/25">
          <button
            type="button"
            onClick={onResetBestScore}
            disabled={bestScore <= 0}
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Best ({bestScore.toLocaleString()})
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-sm font-bold tracking-wide transition-colors cursor-pointer whitespace-nowrap"
          >
            Resume Driving
          </button>
        </div>
      </div>
    </div>
  );
};
