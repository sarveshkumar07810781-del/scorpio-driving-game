import * as THREE from 'three';
import type { RadarTrafficBlip, TimeOfDay } from './types';
import { ROAD } from './types';

function configureColorTexture(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

/** Razor-sharp White Indian HSRP License Plate (blue IND band + bold registration text) */
export function createIndianPlateTexture(
  plateText: string,
  maxAniso: number,
  isCommercial = false
): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // White private HSRP or yellow commercial truck plate
  ctx.fillStyle = isCommercial ? '#f5c518' : '#f4f6f8';
  ctx.fillRect(0, 0, w, h);

  // Subtle metallic bevel border
  ctx.strokeStyle = '#181c24';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  // Blue IND strip on left (HSRP standard)
  ctx.fillStyle = '#0f3f8c';
  ctx.fillRect(8, 8, 56, h - 16);

  // Tiny Ashoka-like silver hologram circle
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(36, 40, 12, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('IND', 36, 86);

  // Bold HSRP registration characters
  ctx.fillStyle = '#0b0d12';
  ctx.font = '700 58px "Oxanium", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(plateText, 282, 67);

  // Subtle screw rivets
  ctx.fillStyle = '#64748b';
  ctx.beginPath();
  ctx.arc(84, 24, 5, 0, Math.PI * 2);
  ctx.arc(w - 26, 24, 5, 0, Math.PI * 2);
  ctx.fill();

  return configureColorTexture(canvas, maxAniso, 1, 1);
}

/** Colorful Indian Highway Cargo Truck painted side & rear artwork */
export function createIndianTruckArtTexture(
  paletteIndex: number,
  isRear: boolean,
  maxAniso: number
): THREE.CanvasTexture {
  const w = 512;
  const h = 320;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const palettes = [
    { base: '#d97706', band1: '#b91c1c', band2: '#fde047', accent: '#1d4ed8' }, // Saffron/Red/Yellow
    { base: '#0f766e', band1: '#f59e0b', band2: '#facc15', accent: '#be123c' }, // Emerald/Gold/Rose
    { base: '#1e40af', band1: '#f97316', band2: '#fef08a', accent: '#15803d' }, // Royal Blue/Orange
  ];
  const p = palettes[paletteIndex % palettes.length];

  // Painted wooden/metal cargo base
  ctx.fillStyle = p.base;
  ctx.fillRect(0, 0, w, h);

  // Horizontal wood plank ribbing lines
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 3;
  for (let y = 32; y < h; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Ornate painted decorative header & lower bands
  ctx.fillStyle = p.band1;
  ctx.fillRect(0, 0, w, 54);
  ctx.fillStyle = p.accent;
  ctx.fillRect(0, h - 68, w, 68);

  // Decorative diamond motifs
  ctx.fillStyle = p.band2;
  for (let x = 24; x < w; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 12);
    ctx.lineTo(x + 14, 27);
    ctx.lineTo(x, 42);
    ctx.lineTo(x - 14, 27);
    ctx.closePath();
    ctx.fill();
  }

  // Center banner text
  ctx.fillStyle = '#fffbeb';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (isRear) {
    // Classic Indian highway truck rear painting
    ctx.fillStyle = p.band2;
    ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('ALL INDIA PERMIT', w / 2, 28);

    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(58, 92, w - 116, 124);
    ctx.strokeStyle = p.band1;
    ctx.lineWidth = 6;
    ctx.strokeRect(58, 92, w - 116, 124);

    ctx.fillStyle = '#991b1b';
    ctx.font = '700 44px "Oxanium", sans-serif';
    ctx.fillText('HORN OK PLEASE', w / 2, 138);
    ctx.fillStyle = '#1e3a8a';
    ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('USE DIPPER AT NIGHT', w / 2, 184);

    // Reflective red/white highway hazard stripe band
    for (let x = 0; x < w; x += 48) {
      ctx.fillStyle = (x / 48) % 2 === 0 ? '#ef4444' : '#f8fafc';
      ctx.fillRect(x, h - 28, 48, 20);
    }
  } else {
    ctx.fillStyle = p.band2;
    ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('GOODS CARRIER · ALL INDIA PERMIT', w / 2, 28);

    ctx.fillStyle = '#fef9c3';
    ctx.font = '700 46px "Oxanium", sans-serif';
    ctx.fillText('PUBLIC CARRIER', w / 2, 152);

    ctx.fillStyle = '#ffffff';
    ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('HIGHWAY LOGISTICS', w / 2, 202);

    // Yellow/white reflective strip along lower side rail
    for (let x = 0; x < w; x += 48) {
      ctx.fillStyle = (x / 48) % 2 === 0 ? '#facc15' : '#ffffff';
      ctx.fillRect(x, h - 24, 34, 12);
    }
  }

  return configureColorTexture(canvas, maxAniso, 1, 1);
}

/** Full 3-lane highway + shoulders asphalt texture (tile covers 14m x 20m) */
export function createAsphaltTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = 512;
  rCanvas.height = 512;
  const rCtx = rCanvas.getContext('2d')!;

  ctx.fillStyle = '#2d3138';
  ctx.fillRect(0, 0, w, h);

  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, 512, 512);

  const shoulderPx = (1.3 / ROAD.TOTAL_WIDTH) * w;
  ctx.fillStyle = '#383b42';
  ctx.fillRect(0, 0, shoulderPx, h);
  ctx.fillRect(w - shoulderPx, 0, shoulderPx, h);

  // Subtle tire wear tracks down each lane
  for (let i = 0; i < 3; i++) {
    const laneCenterX = ((ROAD.LANE_CENTERS[i] + ROAD.TOTAL_WIDTH / 2) / ROAD.TOTAL_WIDTH) * w;
    for (const offset of [-0.72, 0.72]) {
      const tx = laneCenterX + (offset / ROAD.TOTAL_WIDTH) * w;
      const grad = ctx.createLinearGradient(tx - 38, 0, tx + 38, 0);
      grad.addColorStop(0, 'rgba(18, 20, 24, 0)');
      grad.addColorStop(0.5, 'rgba(15, 17, 21, 0.34)');
      grad.addColorStop(1, 'rgba(18, 20, 24, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(tx - 38, 0, 76, h);

      const rtx = tx * 0.5;
      const rGrad = rCtx.createLinearGradient(rtx - 18, 0, rtx + 18, 0);
      rGrad.addColorStop(0, 'rgba(145,145,145,0)');
      rGrad.addColorStop(0.5, 'rgba(115,115,115,0.65)');
      rGrad.addColorStop(1, 'rgba(145,145,145,0)');
      rCtx.fillStyle = rGrad;
      rCtx.fillRect(rtx - 18, 0, 36, 512);
    }
  }

  for (let i = 0; i < 24000; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const bright = Math.random() > 0.5 ? 255 : 0;
    const alpha = 0.025 + Math.random() * 0.05;
    const s = 1 + Math.random() * 2.1;
    ctx.fillStyle = `rgba(${bright},${bright},${bright},${alpha})`;
    ctx.fillRect(x, y, s, s);
  }

  // Rumble strips
  ctx.fillStyle = 'rgba(20, 22, 26, 0.45)';
  for (let y = 0; y < h; y += 32) {
    ctx.fillRect(shoulderPx - 18, y, 12, 12);
    ctx.fillRect(w - shoulderPx + 6, y, 12, 12);
  }

  // Yellow inner edge / White outer edge (Indian NH Expressway style)
  const leftEdge = ((-5.7 + ROAD.TOTAL_WIDTH / 2) / ROAD.TOTAL_WIDTH) * w;
  const rightEdge = ((5.7 + ROAD.TOTAL_WIDTH / 2) / ROAD.TOTAL_WIDTH) * w;
  ctx.fillStyle = '#eab308';
  ctx.fillRect(leftEdge - 6, 0, 12, h);
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(rightEdge - 6, 0, 12, h);

  // Dashed lane divider lines
  ctx.fillStyle = '#eef2f6';
  for (const xWorld of [-1.9, 1.9]) {
    const lx = ((xWorld + ROAD.TOTAL_WIDTH / 2) / ROAD.TOTAL_WIDTH) * w;
    ctx.fillRect(lx - 5, 90, 10, 210);
    ctx.fillRect(lx - 5, 600, 10, 210);
  }

  // Cat-eye reflectors
  ctx.fillStyle = '#f8fbff';
  for (const xWorld of [-1.9, 1.9]) {
    const lx = ((xWorld + ROAD.TOTAL_WIDTH / 2) / ROAD.TOTAL_WIDTH) * w;
    ctx.fillRect(lx - 4, 420, 8, 14);
    ctx.fillRect(lx - 4, 930, 8, 14);
  }

  const map = configureColorTexture(canvas, maxAniso, 1, ROAD.SEGMENT_LENGTH / 20);
  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.ClampToEdgeWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(1, ROAD.SEGMENT_LENGTH / 20);
  roughnessMap.anisotropy = Math.min(4, maxAniso);
  roughnessMap.needsUpdate = true;

  return { map, roughnessMap };
}

export function createGrassTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3b4e32';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const tone = Math.random();
    if (tone < 0.35) ctx.fillStyle = 'rgba(72, 92, 52, 0.38)';
    else if (tone < 0.7) ctx.fillStyle = 'rgba(42, 58, 35, 0.4)';
    else ctx.fillStyle = 'rgba(112, 102, 68, 0.3)';
    ctx.fillRect(x, y, 2 + Math.random() * 4, 2 + Math.random() * 4);
  }

  return configureColorTexture(canvas, maxAniso, 4, 8);
}

export function createBarrierTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Classic Indian highway black & white/yellow painted jersey curb!
  for (let x = 0; x < 512; x += 64) {
    ctx.fillStyle = (x / 64) % 2 === 0 ? '#eab308' : '#262930';
    ctx.fillRect(x, 0, 64, 40);
  }

  const g = ctx.createLinearGradient(0, 40, 0, 128);
  g.addColorStop(0, '#9ba1a8');
  g.addColorStop(0.65, '#828890');
  g.addColorStop(1, '#585d63');
  ctx.fillStyle = g;
  ctx.fillRect(0, 40, 512, 88);

  for (let i = 0; i < 2000; i++) {
    const bright = Math.random() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${bright},${bright},${bright},0.04)`;
    ctx.fillRect(Math.random() * 512, Math.random() * 128, 2, 2);
  }

  return configureColorTexture(canvas, maxAniso, 6, 1);
}

export function createLeatherTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#14171d';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 5500; i++) {
    const v = Math.random() > 0.5 ? 34 : 10;
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 4},0.38)`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }
  return configureColorTexture(canvas, maxAniso, 4, 2);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.46)');
  grad.addColorStop(0.85, 'rgba(0, 0, 0, 0.14)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createBuildingTextures(
  style: 0 | 1 | 2,
  maxAniso: number
): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const eCanvas = document.createElement('canvas');
  eCanvas.width = w;
  eCanvas.height = h;
  const eCtx = eCanvas.getContext('2d')!;

  const bases = ['#2d3a4b', '#52575e', '#464147'];
  const mullions = ['#1c2430', '#383d44', '#2e2b2f'];
  ctx.fillStyle = bases[style];
  ctx.fillRect(0, 0, w, h);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);

  const cols = style === 0 ? 6 : style === 1 ? 5 : 4;
  const rows = style === 0 ? 22 : style === 1 ? 16 : 14;
  const cw = w / cols;
  const ch = h / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const px = c * cw + 5;
      const py = r * ch + 5;
      const pw = cw - 10;
      const ph = ch - 9;

      const litSeed = Math.random();
      if (style === 0) {
        ctx.fillStyle = litSeed > 0.72 ? '#7ea2bf' : '#435c75';
      } else if (style === 1) {
        ctx.fillStyle = litSeed > 0.65 ? '#8f9fb0' : '#3a4654';
      } else {
        ctx.fillStyle = litSeed > 0.68 ? '#9c968b' : '#3d3f47';
      }
      ctx.fillRect(px, py, pw, ph);

      ctx.fillStyle = mullions[style];
      ctx.fillRect(px, py + ph - 2, pw, 2);

      if (litSeed > 0.62) {
        const warm = Math.random() > 0.35;
        eCtx.fillStyle = warm ? '#ffcf86' : '#cbe5ff';
        eCtx.globalAlpha = 0.55 + Math.random() * 0.45;
        eCtx.fillRect(px + 1, py + 1, pw - 2, ph - 2);
        eCtx.globalAlpha = 1;
      }
    }
  }

  ctx.fillStyle = '#1b2028';
  ctx.fillRect(0, h - 28, w, 28);
  eCtx.fillStyle = '#ffd59a';
  eCtx.fillRect(14, h - 22, w - 28, 14);

  const map = configureColorTexture(canvas, maxAniso, 1, 1);
  const emissiveMap = configureColorTexture(eCanvas, maxAniso, 1, 1);
  return { map, emissiveMap };
}

export function createGantrySignTexture(
  title: string,
  subtitle: string,
  maxAniso: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f5c3a';
  ctx.fillRect(0, 0, 1024, 256);

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 996, 228);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 60px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 512, 92);

  ctx.fillStyle = '#fde68a';
  ctx.font = '600 34px "Oxanium", sans-serif';
  ctx.fillText(subtitle, 512, 166);

  ctx.fillStyle = '#ffffff';
  for (const ax of [190, 512, 834]) {
    ctx.beginPath();
    ctx.moveTo(ax - 16, 198);
    ctx.lineTo(ax + 16, 198);
    ctx.lineTo(ax, 226);
    ctx.closePath();
    ctx.fill();
  }

  return configureColorTexture(canvas, maxAniso, 1, 1);
}

/** Scorpio S11 Digital Instrument Cluster (Diesel RPM ×1000 up to 5, KM/H, D1–D6) */
export class LiveDashboardCanvas {
  public readonly canvas: HTMLCanvasElement;
  public readonly texture: THREE.CanvasTexture;
  private ctx: CanvasRenderingContext2D;

  constructor(maxAniso: number) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 224;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = Math.min(8, maxAniso);
    this.update(0, 0.16, 1, 0, false, false);
  }

  public update(
    speedKmh: number,
    rpm: number,
    gear: number,
    distanceKm: number,
    braking: boolean,
    hornActive: boolean
  ): void {
    const ctx = this.ctx;
    const w = 512;
    const h = 224;

    const bgGrad = ctx.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, 290);
    bgGrad.addColorStop(0, '#141923');
    bgGrad.addColorStop(1, '#050608');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Top thin red Scorpio motorsport trim line
    ctx.fillStyle = 'rgba(239, 68, 68, 0.72)';
    ctx.fillRect(36, 12, w - 72, 2);

    // Diesel RPM sweeping arc (0 – 5000 RPM)
    const rpmCx = 122;
    const rpmCy = 124;
    const rpmR = 76;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.beginPath();
    ctx.arc(rpmCx, rpmCy, rpmR, Math.PI * 0.78, Math.PI * 2.15);
    ctx.stroke();

    const rpmEnd = Math.PI * 0.78 + Math.min(1, rpm) * (Math.PI * 1.37);
    ctx.strokeStyle = rpm > 0.82 ? '#ef4444' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(rpmCx, rpmCy, rpmR, Math.PI * 0.78, rpmEnd);
    ctx.stroke();

    const dieselRpmK = (rpm * 4.8).toFixed(1);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 28px "Oxanium", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(dieselRpmK, rpmCx, rpmCy - 4);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('mHAWK RPM', rpmCx, rpmCy + 20);

    // Center Digital Speedometer
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 84px "Oxanium", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.round(speedKmh)).padStart(3, '0'), 284, 106);

    ctx.fillStyle = '#f87171';
    ctx.font = '600 18px "Oxanium", sans-serif';
    ctx.fillText('KM/H', 284, 156);

    // Right Gear box
    ctx.fillStyle = '#141a24';
    ctx.fillRect(398, 56, 76, 86);
    ctx.strokeStyle = braking ? '#ef4444' : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(398, 56, 76, 86);

    ctx.fillStyle = braking ? '#f87171' : '#f8fafc';
    ctx.font = '700 44px "Oxanium", monospace';
    ctx.fillText(`D${gear}`, 436, 98);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('S11 AT', 436, 128);

    // Bottom odometer bar
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(36, 184, w - 72, 1);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 15px "Oxanium", monospace';
    ctx.fillText(`ODO ${distanceKm.toFixed(2)} KM · HR26`, 42, 204);

    if (braking) {
      ctx.fillStyle = '#ef4444';
      ctx.textAlign = 'right';
      ctx.fillText('BRAKE', w - 42, 204);
    } else if (hornActive) {
      ctx.fillStyle = '#fbbf24';
      ctx.textAlign = 'right';
      ctx.fillText('HORN', w - 42, 204);
    } else {
      ctx.fillStyle = '#34d399';
      ctx.textAlign = 'right';
      ctx.fillText('ABS OK', w - 42, 204);
    }

    this.texture.needsUpdate = true;
  }
}

/** Scorpio S11 Center Infotainment Display with live highway traffic radar */
export class LiveInfotainmentCanvas {
  public readonly canvas: HTMLCanvasElement;
  public readonly texture: THREE.CanvasTexture;
  private ctx: CanvasRenderingContext2D;

  constructor(maxAniso: number) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 384;
    this.canvas.height = 224;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = Math.min(4, maxAniso);
    this.update(0, 0, [], 0);
  }

  public update(
    playerX: number,
    speedKmh: number,
    blips: RadarTrafficBlip[],
    distanceKm: number
  ): void {
    const ctx = this.ctx;
    const w = 384;
    const h = 224;

    ctx.fillStyle = '#0a0d13';
    ctx.fillRect(0, 0, w, h);

    const mapX = 18;
    const mapY = 38;
    const mapW = 160;
    const mapH = 168;
    ctx.fillStyle = '#121926';
    ctx.fillRect(mapX, mapY, mapW, mapH);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(mapX + mapW * 0.33, mapY);
    ctx.lineTo(mapX + mapW * 0.33, mapY + mapH);
    ctx.moveTo(mapX + mapW * 0.66, mapY);
    ctx.lineTo(mapX + mapW * 0.66, mapY + mapH);
    ctx.stroke();
    ctx.setLineDash([]);

    const toScreenX = (worldX: number) => mapX + ((worldX + 6) / 12) * mapW;
    const py = mapY + mapH - 28;
    ctx.fillStyle = '#f87171';
    ctx.fillRect(toScreenX(playerX) - 7, py - 12, 14, 24);

    for (const b of blips) {
      if (b.dz > 18 || b.dz < -115) continue;
      const worldX = playerX + b.dx;
      const bx = toScreenX(worldX);
      const by = py + (b.dz / 115) * (mapH - 36);
      if (by < mapY + 4 || by > mapY + mapH - 4) continue;
      ctx.fillStyle = b.braking ? '#ef4444' : '#f59e0b';
      ctx.fillRect(bx - 6, by - 9, 12, 18);
    }

    ctx.fillStyle = '#151c28';
    ctx.fillRect(0, 0, w, 28);
    ctx.fillStyle = '#ef4444';
    ctx.font = '700 13px "Oxanium", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('SCORPIO S11', 18, 14);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('NH-48 LIVE', w - 18, 14);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748b';
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('SPEED', 202, 62);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 38px "Oxanium", monospace';
    ctx.fillText(`${Math.round(speedKmh)}`, 202, 92);
    ctx.font = '600 14px "Oxanium", sans-serif';
    ctx.fillStyle = '#ef4444';
    ctx.fillText('KM/H', 284, 96);

    ctx.fillStyle = '#64748b';
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('DISTANCE', 202, 134);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 22px "Oxanium", monospace';
    ctx.fillText(`${distanceKm.toFixed(2)} km`, 202, 160);

    ctx.fillStyle = '#34d399';
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('HR 26 DK 0011', 202, 194);

    this.texture.needsUpdate = true;
  }
}

/** Crisp perspective live rear-view / side-mirror canvas renderer */
export class LiveMirrorCanvas {
  public readonly canvas: HTMLCanvasElement;
  public readonly texture: THREE.CanvasTexture;
  private ctx: CanvasRenderingContext2D;
  private laneFilter: 'center' | 'left' | 'right';

  constructor(maxAniso: number, width: number, height: number, laneFilter: 'center' | 'left' | 'right') {
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = this.canvas.getContext('2d')!;
    this.laneFilter = laneFilter;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = Math.min(4, maxAniso);
  }

  public update(
    timeOfDay: TimeOfDay,
    roadScroll: number,
    playerX: number,
    blips: RadarTrafficBlip[]
  ): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const horizonY = h * 0.44;

    const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    if (timeOfDay === 'day') {
      sky.addColorStop(0, '#4f86c6');
      sky.addColorStop(1, '#c6def5');
    } else if (timeOfDay === 'night') {
      sky.addColorStop(0, '#0a1224');
      sky.addColorStop(1, '#1e2c4a');
    } else {
      sky.addColorStop(0, '#3d5885');
      sky.addColorStop(0.65, '#c97c63');
      sky.addColorStop(1, '#f4b276');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = timeOfDay === 'night' ? '#161a22' : '#30343b';
    ctx.fillRect(0, horizonY, w, h - horizonY);

    const vpX =
      this.laneFilter === 'left'
        ? w * 0.72
        : this.laneFilter === 'right'
        ? w * 0.28
        : w * 0.5 - playerX * 3.5;

    ctx.strokeStyle = timeOfDay === 'night' ? '#707b8c' : '#cbd5e1';
    ctx.lineWidth = 2;
    const laneOffsetWorld =
      this.laneFilter === 'left' ? 3.8 : this.laneFilter === 'right' ? -3.8 : 0;

    for (const edgeX of [-5.7, -1.9, 1.9, 5.7]) {
      const rx = edgeX - playerX + laneOffsetWorld * 0.5;
      const bottomX = vpX - rx * (w * 0.08);
      ctx.beginPath();
      ctx.moveTo(vpX, horizonY);
      ctx.lineTo(bottomX, h);
      ctx.stroke();
    }

    const dashPhase = ((roadScroll * 0.14) % 1 + 1) % 1;
    ctx.fillStyle = timeOfDay === 'night' ? '#475569' : '#94a3b8';
    for (let i = 0; i < 4; i++) {
      const t = (i + dashPhase) / 4;
      const p = t * t;
      const y = horizonY + p * (h - horizonY);
      const dw = 2 + p * 6;
      const dh = 1 + p * 8;
      ctx.fillRect(vpX - dw / 2, y, dw, dh);
    }

    const behind = blips
      .filter((b) => {
        if (b.dz <= 2 || b.dz > 90) return false;
        if (this.laneFilter === 'left') return b.dx < -1.0;
        if (this.laneFilter === 'right') return b.dx > 1.0;
        return true;
      })
      .sort((a, b) => b.dz - a.dz);

    for (const b of behind) {
      const distNorm = Math.max(0.08, Math.min(1, 1 - b.dz / 90));
      const persp = distNorm * distNorm;
      const cy = horizonY + persp * (h - horizonY) * 0.85;
      const cx = vpX - b.dx * (0.04 + persp * 0.13) * w;
      const cw = 8 + persp * (this.laneFilter === 'center' ? 46 : 38);
      const ch = cw * (b.type === 'truck' ? 0.98 : b.type === 'suv' ? 0.72 : 0.56);

      ctx.fillStyle = b.color;
      ctx.fillRect(cx - cw / 2, cy - ch, cw, ch);

      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(cx - cw * 0.4, cy - ch * 0.88, cw * 0.8, ch * 0.36);

      ctx.fillStyle = timeOfDay === 'night' ? '#fff7d6' : '#fef08a';
      const hl = Math.max(2, cw * 0.14);
      ctx.fillRect(cx - cw * 0.42, cy - ch * 0.32, hl, hl * 0.65);
      ctx.fillRect(cx + cw * 0.42 - hl, cy - ch * 0.32, hl, hl * 0.65);
    }

    const sheen = ctx.createLinearGradient(0, 0, w, h);
    sheen.addColorStop(0, 'rgba(255,255,255,0.14)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0.0)');
    sheen.addColorStop(1, 'rgba(255,255,255,0.08)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);

    this.texture.needsUpdate = true;
  }
}
