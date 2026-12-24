export type SeatSide = 'rhd' | 'lhd';
export type CameraMode = 'cockpit' | 'chase';
export type TimeOfDay = 'sunset' | 'day' | 'night';
export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export interface SimSettings {
  seatSide: SeatSide;
  /** Independent toggle to flip touch Steering Wheel vs Pedals across screen sides */
  swapControls: boolean;
  /** 0.5 – 1.8 multiplier for steering response */
  steeringSensitivity: number;
  timeOfDay: TimeOfDay;
  muted: boolean;
  /** Show on-screen steering wheel & pedals (enabled by default for touch & mouse) */
  showTouchControls: boolean;
}

export interface HudSnapshot {
  speedKmh: number;
  rpm: number; // 0..1 normalized (0.12 idle .. 1.0 redline)
  gear: number; // 1..6
  distanceKm: number;
  score: number;
  bestScore: number;
  topSpeedKmh: number;
  nearMisses: number;
  steeringAngle: number; // -1..1 normalized
  gasPressed: boolean;
  brakePressed: boolean;
  cameraMode: CameraMode;
  phase: GamePhase;
  crashReason: string;
  lastNearMiss: { id: number; bonus: number; speedKmh: number } | null;
  scrapeFlash: number; // 0..1
}

export interface RadarTrafficBlip {
  dx: number; // lateral relative to player (meters)
  dz: number; // forward/back relative to player (negative = ahead)
  length: number;
  type: TrafficType;
  color: string;
  braking: boolean;
}

export type TrafficType = 'sedan' | 'suv' | 'hatchback' | 'truck';

export const ROAD = {
  LANE_WIDTH: 3.45,
  LANE_COUNT: 6,
  LANE_CENTERS: [-8.625, -5.175, -1.725, 1.725, 5.175, 8.625] as const,
  TOTAL_WIDTH: 23.8, // 6 * 3.45m + 1.55m paved shoulders on each side
  HALF_PLAYABLE: 9.85, // max player center x before scraping concrete divider
  BARRIER_X: 11.95,
  SEGMENT_LENGTH: 60,
  SEGMENT_COUNT: 6, // 360m total endless recycling expressway
  MAX_SPEED_MS: 63, // ~226.8 km/h
} as const;

export const DEFAULT_SETTINGS: SimSettings = {
  seatSide: 'rhd',
  swapControls: false,
  steeringSensitivity: 1.0,
  timeOfDay: 'sunset',
  muted: false,
  showTouchControls: true,
};

const SETTINGS_KEY = 'apex_drive_3d_settings_v1';
const BEST_SCORE_KEY = 'apex_drive_3d_best_score_v1';

export function loadSettings(): SimSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<SimSettings>;
    return {
      seatSide: parsed.seatSide === 'lhd' ? 'lhd' : 'rhd',
      swapControls: Boolean(parsed.swapControls),
      steeringSensitivity:
        typeof parsed.steeringSensitivity === 'number' &&
        Number.isFinite(parsed.steeringSensitivity)
          ? Math.min(1.8, Math.max(0.5, parsed.steeringSensitivity))
          : 1.0,
      timeOfDay:
        parsed.timeOfDay === 'day' || parsed.timeOfDay === 'night'
          ? parsed.timeOfDay
          : 'sunset',
      muted: Boolean(parsed.muted),
      showTouchControls:
        typeof parsed.showTouchControls === 'boolean'
          ? parsed.showTouchControls
          : true,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: SimSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function loadBestScore(): number {
  try {
    const raw = localStorage.getItem(BEST_SCORE_KEY);
    const num = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(num) && num > 0 ? num : 0;
  } catch {
    return 0;
  }
}

export function saveBestScore(score: number): void {
  try {
    localStorage.setItem(BEST_SCORE_KEY, String(Math.floor(score)));
  } catch {
    // Ignore storage errors
  }
}

/** Determine whether the on-screen steering wheel sits on the right side */
export function isWheelOnRight(settings: SimSettings): boolean {
  const naturalRight = settings.seatSide === 'rhd';
  return settings.swapControls ? !naturalRight : naturalRight;
}
