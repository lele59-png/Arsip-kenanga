import type { GameSettings, GraphicsPreset } from './types';

export const SETTINGS_STORAGE_KEY = 'arsip_kenanga_settings_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  graphicsPreset: 'MEDIUM',
  targetFps: 120,
  renderScale: 0.85,
  dustDensity: 0.55,
  scanlines: false,
  crtGlitch: false,
  windowBeams: true,
  showFps: false,
  speedrunTimer: true,
  weatherMode: 'storm',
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
    label: 'Rendah',
    desc: 'Paling ringan & hemat baterai untuk perangkat spesifikasi rendah.',
    values: {
      renderScale: 0.7,
      dustDensity: 0.25,
      scanlines: false,
      crtGlitch: false,
      windowBeams: false,
    },
  },
  MEDIUM: {
    label: 'Sedang',
    desc: 'Keseimbangan mulus antara ketajaman piksel dan performa 90 FPS.',
    values: {
      renderScale: 0.85,
      dustDensity: 0.6,
      scanlines: true,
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
  if (typeof window === 'undefined') return { ...DEFAULT_SETTINGS };
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const validPreset: GraphicsPreset =
      parsed.graphicsPreset === 'LOW' ||
      parsed.graphicsPreset === 'MEDIUM' ||
      parsed.graphicsPreset === 'HIGH' ||
      parsed.graphicsPreset === 'ULTRA'
        ? parsed.graphicsPreset
        : DEFAULT_SETTINGS.graphicsPreset;
    const validFps =
      parsed.targetFps === 30 ||
      parsed.targetFps === 60 ||
      parsed.targetFps === 90 ||
      parsed.targetFps === 120
        ? parsed.targetFps
        : DEFAULT_SETTINGS.targetFps;
    return {
      graphicsPreset: validPreset,
      targetFps: validFps,
      renderScale:
        typeof parsed.renderScale === 'number'
          ? Math.max(0.65, Math.min(1.25, parsed.renderScale))
          : DEFAULT_SETTINGS.renderScale,
      dustDensity:
        typeof parsed.dustDensity === 'number'
          ? Math.max(0, Math.min(1.4, parsed.dustDensity))
          : DEFAULT_SETTINGS.dustDensity,
      scanlines:
        typeof parsed.scanlines === 'boolean' ? parsed.scanlines : DEFAULT_SETTINGS.scanlines,
      crtGlitch:
        typeof parsed.crtGlitch === 'boolean' ? parsed.crtGlitch : DEFAULT_SETTINGS.crtGlitch,
      windowBeams:
        typeof parsed.windowBeams === 'boolean' ? parsed.windowBeams : DEFAULT_SETTINGS.windowBeams,
      showFps: typeof parsed.showFps === 'boolean' ? parsed.showFps : DEFAULT_SETTINGS.showFps,
      speedrunTimer:
        typeof parsed.speedrunTimer === 'boolean'
          ? parsed.speedrunTimer
          : DEFAULT_SETTINGS.speedrunTimer,
      weatherMode:
        parsed.weatherMode === 'storm' ||
        parsed.weatherMode === 'rain' ||
        parsed.weatherMode === 'calm'
          ? parsed.weatherMode
          : DEFAULT_SETTINGS.weatherMode,
      ambientPreset:
        parsed.ambientPreset === 'classic' ||
        parsed.ambientPreset === 'binaural' ||
        parsed.ambientPreset === 'whispers'
          ? parsed.ambientPreset
          : DEFAULT_SETTINGS.ambientPreset,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}
