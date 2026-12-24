import React, { useState } from 'react';
import { RotateCcw, MessageCircle, Copy, Check } from 'lucide-react';
import type { HudSnapshot } from '../game/types';

interface GameOverModalProps {
  hud: HudSnapshot;
  onRestart: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({ hud, onRestart }) => {
  const [copied, setCopied] = useState(false);

  const shareText = `I just drove the Black Scorpio S11 (HR 26 DK 0011) for ${hud.distanceKm.toFixed(2)} km scoring ${hud.score.toLocaleString()} pts (top speed ${hud.topSpeedKmh} km/h)! Can you beat my drive? ${window.location.href}`;
  const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-label="Crash Summary"
    >
      <div className="w-full max-w-sm rounded-2xl bg-[#111620] border border-white/12 shadow-2xl overflow-hidden">
        <div className="px-6 pt-6 pb-4 text-center border-b border-white/10">
          <div className="font-display text-2xl font-bold text-white tracking-wide">
            Crash
          </div>
          <p className="text-xs text-slate-400 mt-1">
            {hud.crashReason || 'Traffic collision ended the run'}
          </p>
        </div>

        {/* Clean tabular run summary */}
        <div className="px-6 py-5 space-y-3">
          <div className="flex items-baseline justify-between">
            <span className="text-xs text-slate-400">Score</span>
            <span className="font-display text-3xl font-bold text-amber-400 tabular-nums">
              {hud.score.toLocaleString()}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 pt-3 border-t border-white/8 text-sm">
            <div className="flex justify-between items-baseline">
              <span className="text-xs text-slate-400">Distance</span>
              <span className="font-display font-semibold text-white tabular-nums">
                {hud.distanceKm.toFixed(2)} km
              </span>
            </div>
            <div className="flex justify-between items-baseline">
              <span className="text-xs text-slate-400">Best</span>
              <span className="font-display font-semibold text-slate-200 tabular-nums">
                {hud.bestScore.toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between items-baseline">
              <span className="text-xs text-slate-400">Top Speed</span>
              <span className="font-display font-semibold text-white tabular-nums">
                {hud.topSpeedKmh} km/h
              </span>
            </div>
            <div className="flex justify-between items-baseline">
              <span className="text-xs text-slate-400">Near Miss</span>
              <span className="font-display font-semibold text-emerald-400 tabular-nums">
                {hud.nearMisses}
              </span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="px-6 pb-6 space-y-2.5">
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-sm font-bold tracking-wide inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Drive Again
          </button>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            Challenge Friends on WhatsApp
          </a>

          <button
            type="button"
            onClick={handleCopy}
            className="w-full py-2 rounded-lg text-xs text-slate-400 hover:text-slate-200 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Challenge copied' : 'Copy score text'}
          </button>
        </div>
      </div>
    </div>
  );
};
