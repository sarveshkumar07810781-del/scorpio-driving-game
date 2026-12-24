/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Megaphone, Play, Settings, Volume2, VolumeX } from 'lucide-react';
import { GameOverModal } from './components/GameOverModal';
import { Pedals } from './components/Pedals';
import { SettingsModal } from './components/SettingsModal';
import { TouchSteeringWheel } from './components/TouchSteeringWheel';
import { DrivingSimulator } from './game/simulator';
import type { HudSnapshot, SimSettings } from './game/types';
import {
  isWheelOnRight,
  loadBestScore,
  loadSettings,
  saveSettings,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  speedKmh: 94,
  rpm: 0.32,
  gear: 3,
  distanceKm: 0,
  score: 0,
  bestScore: loadBestScore(),
  topSpeedKmh: 0,
  nearMisses: 0,
  steeringAngle: 0,
  gasPressed: false,
  brakePressed: false,
  cameraMode: 'cockpit',
  phase: 'title',
  crashReason: '',
  lastNearMiss: null,
  scrapeFlash: 0,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const simRef = useRef<DrivingSimulator | null>(null);
  const settingsOpenRef = useRef(false);

  const [settings, setSettings] = useState<SimSettings>(() => loadSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [webglError, setWebglError] = useState<string | null>(null);

  settingsOpenRef.current = settingsOpen;

  const toggleSettings = useCallback(() => {
    setSettingsOpen((prev) => {
      const next = !prev;
      const sim = simRef.current;
      if (sim) {
        if (next) sim.pauseGame();
        else sim.resumeGame();
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    try {
      const sim = new DrivingSimulator({
        container,
        initialSettings: loadSettings(),
        onHudUpdate: (snapshot) => setHud(snapshot),
        onToggleSettings: toggleSettings,
      });
      simRef.current = sim;
    } catch {
      setWebglError('WebGL is unavailable in this browser.');
    }

    return () => {
      simRef.current?.dispose();
      simRef.current = null;
    };
  }, [toggleSettings]);

  const handleSettingsChange = useCallback((next: SimSettings) => {
    setSettings(next);
    saveSettings(next);
    simRef.current?.updateSettings(next);
  }, []);

  const handleStart = () => {
    setSettingsOpen(false);
    simRef.current?.startGame();
  };

  const handleRestart = () => {
    setSettingsOpen(false);
    simRef.current?.restartGame();
  };

  const handleToggleCamera = () => {
    simRef.current?.toggleCameraMode();
  };

  const handleToggleMute = () => {
    handleSettingsChange({ ...settings, muted: !settings.muted });
  };

  const handleResetBestScore = () => {
    simRef.current?.clearBestScore();
  };

  const wheelRight = isWheelOnRight(settings);
  const showControls =
    settings.showTouchControls &&
    (hud.phase === 'playing' || hud.phase === 'paused');

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0b0e14] text-slate-100">
      {/* Isolated Full-Viewport WebGL Canvas Container */}
      <div
        ref={mountRef}
        className="fixed inset-0 w-full h-full z-0"
        aria-label="3D Highway Driving Viewport"
      />

      {/* Fallback if WebGL unavailable */}
      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0e14] p-6 text-center">
          <div className="max-w-sm">
            <h1 className="font-display text-2xl font-bold text-white">
              Apex Drive 3D
            </h1>
            <p className="text-sm text-slate-400 mt-2">{webglError}</p>
          </div>
        </div>
      )}

      {/* Subtle Red Edge Scrape Vignette */}
      {hud.scrapeFlash > 0.04 && (
        <div
          className="fixed inset-0 z-10 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 80px rgba(239, 68, 68, ${Math.min(0.65, hud.scrapeFlash * 0.65)})`,
          }}
        />
      )}

      {/* Top HUD Bar (compact single row, zero center occlusion) */}
      <header className="fixed top-0 inset-x-0 z-20 flex items-start justify-between gap-3 px-3 sm:px-5 safe-top pointer-events-none">
        {/* Top-Left: Clean Speed / Distance / Score Telemetry (unboxed tabular numerals) */}
        <div className="pointer-events-auto">
          {hud.phase !== 'title' ? (
            <div className="rounded-xl bg-[#0b0e14]/82 border border-white/12 px-3.5 py-2 shadow-lg">
              <div className="flex items-baseline gap-2">
                <span className="font-display text-2xl sm:text-3xl font-bold text-white leading-none tabular-nums">
                  {hud.speedKmh}
                </span>
                <span className="font-display text-[11px] font-semibold text-amber-400 tracking-wide">
                  KM/H
                </span>
                <span className="text-slate-600 text-xs" aria-hidden="true">
                  ·
                </span>
                <span className="font-display text-sm font-semibold text-sky-400 tabular-nums">
                  D{hud.gear}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-300 mt-1 tabular-nums whitespace-nowrap">
                <span>{hud.distanceKm.toFixed(2)} km</span>
                <span className="text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span className="text-amber-300 font-semibold">
                  {hud.score.toLocaleString()} pts
                </span>
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-[#0b0e14]/78 border border-white/10 px-3.5 py-2">
              <div className="font-display text-sm font-bold tracking-wide text-white whitespace-nowrap">
                Scorpio S11 · 3D
              </div>
              <div className="text-[11px] text-slate-300 whitespace-nowrap tabular-nums">
                HR 26 DK 0011 · {settings.seatSide === 'rhd' ? 'RHD' : 'LHD'} · Best{' '}
                <span className="text-amber-300">{hud.bestScore.toLocaleString()}</span>
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: Functional Controls (Camera View, Horn, Audio, Settings) */}
        <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto shrink-0">
          <button
            type="button"
            onClick={handleToggleCamera}
            aria-label="Toggle camera view"
            className="h-10 px-2.5 sm:px-3.5 rounded-xl bg-[#0b0e14]/84 hover:bg-[#161d29] border border-white/14 text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5 shadow-lg transition-colors cursor-pointer whitespace-nowrap"
            title="Camera View (C)"
          >
            <Camera className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="hidden sm:inline">
              {hud.cameraMode === 'cockpit' ? 'Cockpit (C)' : 'Chase (C)'}
            </span>
            <span className="sm:hidden">
              {hud.cameraMode === 'cockpit' ? 'Cam' : 'Chase'}
            </span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              simRef.current?.setHorn(true);
            }}
            onPointerUp={(e) => {
              e.preventDefault();
              try {
                e.currentTarget.releasePointerCapture(e.pointerId);
              } catch {
                // Ignore
              }
              simRef.current?.setHorn(false);
            }}
            onPointerCancel={() => simRef.current?.setHorn(false)}
            onLostPointerCapture={() => simRef.current?.setHorn(false)}
            aria-label="Dual-tone SUV horn"
            className="h-10 px-2.5 sm:px-3 rounded-xl bg-[#0b0e14]/84 hover:bg-[#161d29] active:bg-amber-500 active:text-slate-950 border border-white/14 text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5 shadow-lg transition-colors cursor-pointer whitespace-nowrap touch-none"
            title="Hold to honk Horn (H)"
          >
            <Megaphone className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="hidden md:inline">Horn</span>
          </button>

          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={settings.muted ? 'Unmute sound' : 'Mute sound'}
            className="h-10 w-10 rounded-xl bg-[#0b0e14]/84 hover:bg-[#161d29] border border-white/14 text-slate-100 inline-flex items-center justify-center shadow-lg transition-colors cursor-pointer shrink-0"
            title={settings.muted ? 'Unmute' : 'Mute'}
          >
            {settings.muted ? (
              <VolumeX className="w-4 h-4 text-red-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-slate-200" />
            )}
          </button>

          <button
            type="button"
            onClick={toggleSettings}
            aria-label="Open settings"
            className="h-10 px-3 rounded-xl bg-[#0b0e14]/84 hover:bg-[#161d29] border border-white/14 text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5 shadow-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="Settings (Esc)"
          >
            <Settings className="w-4 h-4 text-slate-200 shrink-0" />
            <span className="hidden md:inline">Settings</span>
          </button>
        </div>
      </header>

      {/* Near Miss Bonus Callout (non-obstructive upper center) */}
      {hud.phase === 'playing' && hud.lastNearMiss && (
        <div
          key={hud.lastNearMiss.id}
          className="fixed top-20 left-1/2 z-20 pointer-events-none animate-sim-pop whitespace-nowrap"
        >
          <span className="font-display text-sm sm:text-base font-bold text-amber-300 drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)] tabular-nums">
            +{hud.lastNearMiss.bonus} Near Miss · {hud.lastNearMiss.speedKmh} km/h
          </span>
        </div>
      )}

      {/* Title Screen Overlay (leaves the live 3D sunset cockpit fully visible!) */}
      {hud.phase === 'title' && !settingsOpen && (
        <div className="fixed inset-x-0 bottom-10 sm:bottom-14 z-20 flex flex-col items-center px-4 pointer-events-none">
          <div className="pointer-events-auto flex flex-col items-center gap-3 text-center">
            <h1
              className="font-display text-4xl sm:text-5xl font-bold text-white tracking-tight"
              style={{
                textShadow: '0 4px 24px rgba(0, 0, 0, 0.85)',
              }}
            >
              Scorpio S11 Drive
            </h1>
            <button
              type="button"
              onClick={handleStart}
              className="px-8 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-display text-base font-bold tracking-wide inline-flex items-center gap-2 shadow-[0_12px_32px_rgba(245,158,11,0.42)] transition-all cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              Drive Scorpio S11
            </button>
            <p
              className="text-xs text-slate-200/90"
              style={{ textShadow: '0 2px 10px rgba(0,0,0,0.9)' }}
            >
              Drag wheel or A/D to steer · W/S or pedals for gas &amp; brake · C camera · H horn
            </p>
          </div>
        </div>
      )}

      {/* Interactive On-Screen Steering Wheel & Pedals (Respects RHD/LHD + Independent Swap!) */}
      {showControls && (
        <div className="fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-3 sm:px-6 safe-bottom pointer-events-none">
          {wheelRight ? (
            <>
              <div className="pointer-events-auto">
                <Pedals
                  gasPressed={hud.gasPressed}
                  brakePressed={hud.brakePressed}
                  onGasChange={(a) => simRef.current?.setTouchGas(a)}
                  onBrakeChange={(a) => simRef.current?.setTouchBrake(a)}
                  onHornChange={(a) => simRef.current?.setHorn(a)}
                />
              </div>
              <div className="pointer-events-auto">
                <TouchSteeringWheel
                  steeringAngle={hud.steeringAngle}
                  onSteerChange={(v) => simRef.current?.setTouchSteer(v)}
                />
              </div>
            </>
          ) : (
            <>
              <div className="pointer-events-auto">
                <TouchSteeringWheel
                  steeringAngle={hud.steeringAngle}
                  onSteerChange={(v) => simRef.current?.setTouchSteer(v)}
                />
              </div>
              <div className="pointer-events-auto">
                <Pedals
                  gasPressed={hud.gasPressed}
                  brakePressed={hud.brakePressed}
                  onGasChange={(a) => simRef.current?.setTouchGas(a)}
                  onBrakeChange={(a) => simRef.current?.setTouchBrake(a)}
                  onHornChange={(a) => simRef.current?.setHorn(a)}
                  alignRight
                />
              </div>
            </>
          )}
        </div>
      )}

      {/* Settings Modal (pauses simulation while open) */}
      <SettingsModal
        open={settingsOpen}
        settings={settings}
        bestScore={hud.bestScore}
        onChange={handleSettingsChange}
        onResetBestScore={handleResetBestScore}
        onClose={toggleSettings}
      />

      {/* Game Over Modal with WhatsApp Friend Challenge */}
      {hud.phase === 'gameover' && !settingsOpen && (
        <GameOverModal hud={hud} onRestart={handleRestart} />
      )}
    </div>
  );
}
