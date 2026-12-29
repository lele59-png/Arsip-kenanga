import type { GameSettings, GraphicsPreset } from './types';

export const SETTINGS_STORAGE_KEY = 'arsip_kenanga_settings_v2';

export function detectAndroidVersion(): number | null {
  if (typeof navigator === 'undefined') return null;
  const match = /Android\s+(\d+(?:\.\d+)?)/i.exec(navigator.userAgent || '');
  if (!match) return null;
  const ver = parseFloat(match[1]);
  return Number.isFinite(ver) ? ver : null;
}

export function isLegacyLowEndDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const androidVer = detectAndroidVersion();
  // Android below 10 (API < 29: Android 5, 6, 7, 8, 9)
  if (androidVer !== null && androidVer < 10) return true;
  const nav = navigator as Navigator & { deviceMemory?: number };
  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 3) return true;
  if (typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4) {
    if (androidVer !== null) return true;
  }
  const chromeMatch = /Chrome\/(\d+)/i.exec(navigator.userAgent || '');
  if (androidVer !== null && chromeMatch && parseInt(chromeMatch[1], 10) < 88) {
    return true;
  }
  return false;
}

export const DEFAULT_SETTINGS: GameSettings = {
  graphicsPreset: 'MEDIUM',
  targetFps: 120,
  renderScale: 0.85,
  dustDensity: 0.4,
  scanlines: false,
  crtGlitch: false,
  windowBeams: true,
  showFps: false,
  speedrunTimer: true,
  weatherMode: 'storm',
  ambientPreset: 'classic',
};

export const LEGACY_ANDROID_SETTINGS: GameSettings = {
  graphicsPreset: 'LOW',
  targetFps: 120,
  renderScale: 0.65,
  dustDensity: 0.1,
  scanlines: false,
  crtGlitch: false,
  windowBeams: false,
  showFps: false,
  speedrunTimer: true,
  weatherMode: 'rain',
  ambientPreset: 'classic',
};

export const GRAPHICS_PRESETS: Record<
  GraphicsPreset,
  {
    label: string;
    desc: string;
    values: Pick<
      GameSettings,
      'renderScale' | 'dustDensity' | 'scanlines' | 'crtGlitch' | 'windowBeams'
    >;
  }
> = {
  LOW: {
    label: 'Ringan (Android <10)',
    desc: 'Paling lancar & bebas lag untuk Android lama (bawah Android 10) dan RAM kecil.',
    values: {
      renderScale: 0.65,
      dustDensity: 0.15,
      scanlines: false,
      crtGlitch: false,
      windowBeams: false,
    },
  },
  MEDIUM: {
    label: 'Sedang',
    desc: 'Keseimbangan mulus 120 FPS antara ketajaman piksel dan performa semua peranti.',
    values: {
      renderScale: 0.85,
      dustDensity: 0.5,
      scanlines: false,
      crtGlitch: false,
      windowBeams: true,
    },
  },
  HIGH: {
    label: 'Tinggi',
    desc: 'Visual horor penuh dengan glitch CRT, debu atmosfer, dan cahaya jendela.',
    values: {
      renderScale: 1.0,
      dustDensity: 1.0,
      scanlines: true,
      crtGlitch: true,
      windowBeams: true,
    },
  },
  ULTRA: {
    label: 'Ultra',
    desc: 'Detail piksel ekstra tajam & partikel debu lebih padat.',
    values: {
      renderScale: 1.25,
      dustDensity: 1.35,
      scanlines: true,
      crtGlitch: true,
      windowBeams: true,
    },
  },
};

export function loadSavedSettings(): GameSettings {
  const base = isLegacyLowEndDevice() ? LEGACY_ANDROID_SETTINGS : DEFAULT_SETTINGS;
  if (typeof window === 'undefined') return { ...base };
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...base };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const validPreset: GraphicsPreset =
      parsed.graphicsPreset === 'LOW' ||
      parsed.graphicsPreset === 'MEDIUM' ||
      parsed.graphicsPreset === 'HIGH' ||
      parsed.graphicsPreset === 'ULTRA'
        ? parsed.graphicsPreset
        : base.graphicsPreset;
    const validFps =
      parsed.targetFps === 30 ||
      parsed.targetFps === 60 ||
      parsed.targetFps === 90 ||
      parsed.targetFps === 120
        ? parsed.targetFps
        : base.targetFps;
    return {
      graphicsPreset: validPreset,
      targetFps: validFps,
      renderScale:
        typeof parsed.renderScale === 'number'
          ? Math.max(0.55, Math.min(1.25, parsed.renderScale))
          : base.renderScale,
      dustDensity:
        typeof parsed.dustDensity === 'number'
          ? Math.max(0, Math.min(1.4, parsed.dustDensity))
          : base.dustDensity,
      scanlines:
        typeof parsed.scanlines === 'boolean' ? parsed.scanlines : base.scanlines,
      crtGlitch:
        typeof parsed.crtGlitch === 'boolean' ? parsed.crtGlitch : base.crtGlitch,
      windowBeams:
        typeof parsed.windowBeams === 'boolean' ? parsed.windowBeams : base.windowBeams,
      showFps: typeof parsed.showFps === 'boolean' ? parsed.showFps : base.showFps,
      speedrunTimer:
        typeof parsed.speedrunTimer === 'boolean'
          ? parsed.speedrunTimer
          : base.speedrunTimer,
      weatherMode:
        parsed.weatherMode === 'storm' ||
        parsed.weatherMode === 'rain' ||
        parsed.weatherMode === 'calm'
          ? parsed.weatherMode
          : base.weatherMode,
      ambientPreset:
        parsed.ambientPreset === 'classic' ||
        parsed.ambientPreset === 'binaural' ||
        parsed.ambientPreset === 'whispers'
          ? parsed.ambientPreset
          : base.ambientPreset,
    };
  } catch {
    return { ...base };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}
