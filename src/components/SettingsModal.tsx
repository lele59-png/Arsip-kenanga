import { CloudLightning, CloudRain, Gauge, Home, Moon, Pause, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { DEFAULT_SETTINGS, GRAPHICS_PRESETS, isLegacyLowEndDevice } from '../game/settings';
import type { GameSettings, GraphicsPreset, TargetFpsOption, WeatherMode } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  currentFps: number;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
  inGame?: boolean;
  onRestart?: () => void;
  onMainMenu?: () => void;
}

const FPS_OPTIONS: TargetFpsOption[] = [30, 60, 90, 120];
const PRESET_ORDER: GraphicsPreset[] = ['LOW', 'MEDIUM', 'HIGH', 'ULTRA'];

export function SettingsModal({
  settings,
  currentFps,
  onChange,
  onClose,
  inGame = false,
  onRestart,
  onMainMenu,
}: SettingsModalProps) {
  const applyPreset = (preset: GraphicsPreset) => {
    onChange({
      ...settings,
      graphicsPreset: preset,
      ...GRAPHICS_PRESETS[preset].values,
    });
  };

  const setField = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    onChange({
      ...settings,
      [key]: value,
    });
  };

  const fpsColor =
    currentFps >= settings.targetFps * 0.85
      ? 'text-[#87e0b6]'
      : currentFps >= settings.targetFps * 0.55
        ? 'text-[#ffd275]'
        : 'text-[#ff7d87]';

  return (
    <div
      className="absolute inset-0 z-[55] flex items-center justify-center p-3 sm:p-5 bg-black/82 animate-backdrop-in safe-p-screen"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl max-h-[92%] pixel-panel flex flex-col overflow-hidden text-[#ece6dc]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#3a3140] bg-[#16121b]">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#d9a05b]" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-pixel text-sm text-[#f0cfa0]">PENGATURAN GRAFIK & FPS</h2>
                {inGame && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#362229] border border-[#e06573] font-pixel text-[9px] text-[#ffdbe0]">
                    <Pause className="w-2.5 h-2.5" />
                    DIJEDA
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#9e94a8]">
                {inGame
                  ? 'Permainan dijeda saat menu pengaturan dibuka.'
                  : 'Atur kualitas visual & kunci frame rate tetap stabil di target pilihan.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center bg-[#231d29] hover:bg-[#342b3d] border border-[#5a4d66] cursor-pointer"
            aria-label="Tutup Pengaturan"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
          {/* FPS Limiter Section */}
          <div className="p-3 bg-[#15111a] border border-[#3d3347] flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Gauge className="w-4 h-4 text-[#87e0b6]" />
                <span className="font-pixel text-[11px] text-[#f2e8da]">TARGET FPS</span>
              </div>
              <span className="font-mono-hud text-[11px] text-[#aba0b5]">
                Aktif: <strong className={fpsColor}>{currentFps} FPS</strong> / Kunci{' '}
                <strong className="text-[#ffd984]">{settings.targetFps} FPS</strong>
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {FPS_OPTIONS.map((fps) => {
                const active = settings.targetFps === fps;
                return (
                  <button
                    key={fps}
                    type="button"
                    onClick={() => setField('targetFps', fps)}
                    className={`py-2 text-xs font-mono-hud font-bold border cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#214234] border-[#78d9ab] text-[#dcfff0]'
                        : 'bg-[#1b1622] border-[#3d3347] text-[#a99eb3] hover:text-[#ece6dc]'
                    }`}
                  >
                    {fps} FPS
                    {fps === 120 && (
                      <span className="block text-[9px] font-sans font-normal text-[#87e0b6]">
                        Optimal
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] text-[#9b90a6]">
              {isLegacyLowEndDevice()
                ? 'Peranti Android lama / RAM rendah dikesan — mod Ringan 120 FPS adaptif & DRS pintar diaktifkan supaya tetap lancar tanpa lag.'
                : 'Standard permainan ditetapkan pada 120 FPS lancar. Skala resolusi adaptif (DRS) menjaga kestabilan di semua telefon & Android.'}
            </p>
          </div>

          {/* Graphics Presets */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-pixel text-[11px] text-[#f0cfa0]">PRESET GRAFIK</span>
              <span className="text-[10px] text-[#9e94a8] text-right">
                {GRAPHICS_PRESETS[settings.graphicsPreset].desc}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {PRESET_ORDER.map((preset) => {
                const active = settings.graphicsPreset === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className={`py-2 text-xs font-medium border cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#3d2b1f] border-[#e3b354] text-[#ffe9bd]'
                        : 'bg-[#17131d] border-[#3b3145] text-[#afa3ba] hover:text-[#ece6dc]'
                    }`}
                  >
                    {GRAPHICS_PRESETS[preset].label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Fine Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="p-3 bg-[#15111a] border border-[#362c40] flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#dfd6e6]">Skala Resolusi Piksel</span>
                <span className="font-mono-hud text-[#ffd984]">
                  {Math.round(settings.renderScale * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.55}
                max={1.25}
                step={0.05}
                value={settings.renderScale}
                onChange={(e) => setField('renderScale', Number(e.target.value))}
                className="pixel-range w-full"
              />
            </label>

            <label className="p-3 bg-[#15111a] border border-[#362c40] flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#dfd6e6]">Kepadatan Partikel Debu</span>
                <span className="font-mono-hud text-[#ffd984]">
                  {Math.round(settings.dustDensity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1.4}
                step={0.1}
                value={settings.dustDensity}
                onChange={(e) => setField('dustDensity', Number(e.target.value))}
                className="pixel-range w-full"
              />
            </label>
          </div>

          {/* Visual Effect Toggles */}
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { key: 'scanlines', label: 'Garis CRT (Scanlines)' },
                { key: 'crtGlitch', label: 'Glitch & Aberrasi Kritis' },
                { key: 'windowBeams', label: 'Sinar Bulan Jendela' },
                { key: 'showFps', label: 'Tampilkan FPS di Layar' },
                { key: 'speedrunTimer', label: 'Timer Speedrun' },
              ] as const
            ).map((item) => {
              const on = settings[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setField(item.key, !on)}
                  className={`flex items-center justify-between gap-2 px-3 py-2 text-[11px] border cursor-pointer transition-colors ${
                    on
                      ? 'bg-[#251f2d] border-[#c89a4a] text-[#fff0d4]'
                      : 'bg-[#141118] border-[#322a3a] text-[#8d8299]'
                  }`}
                >
                  <span className="text-left">{item.label}</span>
                  <span
                    className={`font-pixel text-[9px] px-1.5 py-0.5 ${
                      on ? 'bg-[#2a5440] text-[#b8ffe0]' : 'bg-[#26202e] text-[#8a7e96]'
                    }`}
                  >
                    {on ? 'ON' : 'OFF'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* External Weather Outside Windows */}
          <div className="p-3 bg-[#15111a] border border-[#3d3347] flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-pixel text-[11px] text-[#b8e4ff]">CUACA LUAR JENDELA</span>
              <span className="text-[10px] text-[#9e94a8]">Hujan & petir atmosferik</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'storm', label: 'Badai Petir', desc: 'Hujan deras & kilat', Icon: CloudLightning },
                  { id: 'rain', label: 'Hujan Deras', desc: 'Rintik lebat & redup', Icon: CloudRain },
                  { id: 'calm', label: 'Malam Tenang', desc: 'Cahaya bulan sunyi', Icon: Moon },
                ] as Array<{ id: WeatherMode; label: string; desc: string; Icon: typeof CloudLightning }>
              ).map(({ id, label, desc, Icon }) => {
                const active = settings.weatherMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setField('weatherMode', id)}
                    className={`p-2 text-left border cursor-pointer transition-colors flex flex-col gap-0.5 ${
                      active
                        ? 'bg-[#183042] border-[#6bb8e8] text-[#e0f4ff]'
                        : 'bg-[#18141f] border-[#3b3047] text-[#a99eb3] hover:text-[#ece6dc]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                      <Icon className="w-3.5 h-3.5" />
                      <span>{label}</span>
                    </div>
                    <span className="text-[9px] text-[#8e9ab0]">{desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Audio Horror Preset Selector */}
          <div className="p-3 bg-[#15111a] border border-[#3d3347] flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-pixel text-[11px] text-[#f2e8da]">PRESET AUDIO HOROR</span>
              <span className="text-[10px] text-[#9e94a8]">Binaural & Bisikan Atmosfer</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'classic', label: 'Klasik Eerie', desc: 'Dengungan rendah horor konvensional' },
                  { id: 'binaural', label: 'Binaural Drone', desc: 'Frekuensi entrainment θ 40Hz' },
                  { id: 'whispers', label: 'Bisikan Ethereal', desc: 'Harmonik bisikan latar belakang' },
                ] as const
              ).map((preset) => {
                const active = settings.ambientPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setField('ambientPreset', preset.id)}
                    className={`p-2 text-left border cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#3b2732] border-[#e36573] text-[#ffdbe0]'
                        : 'bg-[#18141f] border-[#3b3047] text-[#a99eb3] hover:text-[#ece6dc]'
                    }`}
                  >
                    <div className="text-[11px] font-semibold">{preset.label}</div>
                    <div className="text-[9px] text-[#8e8299] mt-0.5 line-clamp-1">{preset.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-t border-[#3a3140] bg-[#16121b]">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChange({ ...DEFAULT_SETTINGS })}
              className="flex items-center gap-1.5 px-2.5 py-2 text-[11px] text-[#cfc4d6] hover:text-white bg-[#211b29] border border-[#4a3f57] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Default
            </button>
            {inGame && onRestart && (
              <button
                type="button"
                onClick={onRestart}
                className="flex items-center gap-1.5 px-3 py-2 text-[11px] font-medium text-[#ffccd2] hover:text-white bg-[#33171e] hover:bg-[#472029] border border-[#a84252] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restart
              </button>
            )}
            {inGame && onMainMenu && (
              <button
                type="button"
                onClick={onMainMenu}
                className="flex items-center gap-1.5 px-3 py-2 text-[11px] font-medium text-[#f0e4d4] hover:text-white bg-[#1e1826] hover:bg-[#2c2338] border border-[#5f4f6e] cursor-pointer"
              >
                <Home className="w-3.5 h-3.5 text-[#d9a05b]" />
                Main Menu
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold pixel-btn bg-[#b87b39] hover:bg-[#cf8e46] border-[#f2c485] text-[#140d08] cursor-pointer"
          >
            {inGame ? 'Simpan & Kembali' : 'Simpan & Tutup'}
          </button>
        </div>
      </div>
    </div>
  );
}
