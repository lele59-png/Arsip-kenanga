import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Camera,
  Eye,
  Flashlight,
  Move,
  Pill,
  Radio,
  RotateCcw,
  Save,
  Sparkles,
  Wind,
  Zap,
} from 'lucide-react';
import type { ControlId, ControlItemConfig, ControlLayoutMap, HudSnapshot } from '../game/types';

export const CONTROL_STORAGE_KEY = 'arsip_kenanga_controls_v1';

export const DEFAULT_CONTROL_LAYOUT: ControlLayoutMap = {
  joystick: { id: 'joystick', label: 'Joystick', xPct: 12, yPct: 78, scale: 1.0, opacity: 0.78 },
  interact: { id: 'interact', label: 'Periksa', xPct: 88, yPct: 78, scale: 1.05, opacity: 0.85 },
  light: { id: 'light', label: 'Senter / UV', xPct: 76, yPct: 84, scale: 0.95, opacity: 0.82 },
  flash: { id: 'flash', label: 'Flash UV', xPct: 88, yPct: 61, scale: 0.92, opacity: 0.82 },
  sprint: { id: 'sprint', label: 'Lari', xPct: 76, yPct: 67, scale: 0.92, opacity: 0.8 },
  emf: { id: 'emf', label: 'EMF', xPct: 65, yPct: 84, scale: 0.86, opacity: 0.78 },
  item: { id: 'item', label: 'Item', xPct: 65, yPct: 67, scale: 0.86, opacity: 0.78 },
  journal: { id: 'journal', label: 'Jurnal', xPct: 88, yPct: 45, scale: 0.86, opacity: 0.78 },
  polaroid: { id: 'polaroid', label: 'Kamera Polaroid', xPct: 65, yPct: 53, scale: 0.86, opacity: 0.78 },
};

export const LEFT_HANDED_LAYOUT: ControlLayoutMap = {
  joystick: { id: 'joystick', label: 'Joystick', xPct: 88, yPct: 78, scale: 1.0, opacity: 0.78 },
  interact: { id: 'interact', label: 'Periksa', xPct: 12, yPct: 78, scale: 1.05, opacity: 0.85 },
  light: { id: 'light', label: 'Senter / UV', xPct: 24, yPct: 84, scale: 0.95, opacity: 0.82 },
  flash: { id: 'flash', label: 'Flash UV', xPct: 12, yPct: 61, scale: 0.92, opacity: 0.82 },
  sprint: { id: 'sprint', label: 'Lari', xPct: 24, yPct: 67, scale: 0.92, opacity: 0.8 },
  emf: { id: 'emf', label: 'EMF', xPct: 35, yPct: 84, scale: 0.86, opacity: 0.78 },
  item: { id: 'item', label: 'Item', xPct: 35, yPct: 67, scale: 0.86, opacity: 0.78 },
  journal: { id: 'journal', label: 'Jurnal', xPct: 12, yPct: 45, scale: 0.86, opacity: 0.78 },
  polaroid: { id: 'polaroid', label: 'Kamera Polaroid', xPct: 35, yPct: 53, scale: 0.86, opacity: 0.78 },
};

export const COMPACT_LAYOUT: ControlLayoutMap = {
  joystick: { id: 'joystick', label: 'Joystick', xPct: 10, yPct: 81, scale: 0.84, opacity: 0.68 },
  interact: { id: 'interact', label: 'Periksa', xPct: 90, yPct: 82, scale: 0.9, opacity: 0.76 },
  light: { id: 'light', label: 'Senter / UV', xPct: 80, yPct: 86, scale: 0.8, opacity: 0.72 },
  flash: { id: 'flash', label: 'Flash UV', xPct: 91, yPct: 68, scale: 0.78, opacity: 0.72 },
  sprint: { id: 'sprint', label: 'Lari', xPct: 80, yPct: 72, scale: 0.78, opacity: 0.72 },
  emf: { id: 'emf', label: 'EMF', xPct: 70, yPct: 86, scale: 0.74, opacity: 0.68 },
  item: { id: 'item', label: 'Item', xPct: 70, yPct: 72, scale: 0.74, opacity: 0.68 },
  journal: { id: 'journal', label: 'Jurnal', xPct: 91, yPct: 54, scale: 0.74, opacity: 0.68 },
  polaroid: { id: 'polaroid', label: 'Kamera Polaroid', xPct: 70, yPct: 58, scale: 0.74, opacity: 0.68 },
};

export function loadSavedLayout(): ControlLayoutMap {
  try {
    const raw = localStorage.getItem(CONTROL_STORAGE_KEY);
    if (!raw) return DEFAULT_CONTROL_LAYOUT;
    const parsed = JSON.parse(raw) as Partial<ControlLayoutMap>;
    const merged: ControlLayoutMap = { ...DEFAULT_CONTROL_LAYOUT };
    (Object.keys(DEFAULT_CONTROL_LAYOUT) as ControlId[]).forEach((id) => {
      const p = parsed[id];
      if (p && typeof p.xPct === 'number' && typeof p.yPct === 'number') {
        merged[id] = {
          id,
          label: DEFAULT_CONTROL_LAYOUT[id].label,
          xPct: Math.min(96, Math.max(4, p.xPct)),
          yPct: Math.min(94, Math.max(12, p.yPct)),
          scale: Math.min(1.4, Math.max(0.7, p.scale ?? 1)),
          opacity: Math.min(1, Math.max(0.3, p.opacity ?? 0.8)),
        };
      }
    });
    return merged;
  } catch {
    return DEFAULT_CONTROL_LAYOUT;
  }
}

interface ControlHUDProps {
  hud: HudSnapshot;
  editing: boolean;
  layout: ControlLayoutMap;
  onChangeLayout: (next: ControlLayoutMap) => void;
  onSaveAndClose: () => void;
  onJoystick: (x: number, y: number) => void;
  onInteract: () => void;
  onCycleLight: () => void;
  onToggleEmf: () => void;
  onSprintChange: (active: boolean) => void;
  onOpenJournal: () => void;
  onUseItem: () => void;
  onStunFlash: () => void;
  onTakePolaroid: () => void;
  landscapeRotated?: boolean;
  stageW?: number;
  stageH?: number;
}

export function ControlHUD({
  hud,
  editing,
  layout,
  onChangeLayout,
  onSaveAndClose,
  onJoystick,
  onInteract,
  onCycleLight,
  onToggleEmf,
  onSprintChange,
  onOpenJournal,
  onUseItem,
  onStunFlash,
  onTakePolaroid,
  landscapeRotated = false,
  stageW,
  stageH,
}: ControlHUDProps) {
  const [selectedId, setSelectedId] = useState<ControlId>('joystick');
  const knobRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const joyCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const shellCacheRef = useRef<{
    ox: number;
    oy: number;
    sw: number;
    sh: number;
    localW: number;
    localH: number;
  } | null>(null);
  const dragState = useRef<{ id: ControlId; pointerId: number } | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const captureShellMetrics = () => {
    const stageEl = rootRef.current?.parentElement ?? null;
    const shellEl = stageEl?.parentElement ?? null;
    const shellRect = shellEl?.getBoundingClientRect();
    const sw = shellRect && shellRect.width > 0 ? shellRect.width : window.innerWidth || 1280;
    const sh = shellRect && shellRect.height > 0 ? shellRect.height : window.innerHeight || 720;
    const ox = shellRect ? shellRect.left : 0;
    const oy = shellRect ? shellRect.top : 0;
    const localW = stageW && stageW > 0 ? stageW : landscapeRotated ? sh : sw;
    const localH = stageH && stageH > 0 ? stageH : landscapeRotated ? sw : sh;
    const m = { ox, oy, sw, sh, localW, localH };
    shellCacheRef.current = m;
    return m;
  };

  const toLocalPoint = (clientX: number, clientY: number, forceMeasure = false) => {
    const m = !forceMeasure && shellCacheRef.current ? shellCacheRef.current : captureShellMetrics();
    const px = clientX - m.ox;
    const py = clientY - m.oy;

    if (landscapeRotated) {
      const cx = px - m.sw / 2;
      const cy = py - m.sh / 2;
      return {
        x: cy + m.localW / 2,
        y: -cx + m.localH / 2,
        stageW: m.localW,
        stageH: m.localH,
      };
    }

    return {
      x: px + (m.localW - m.sw) / 2,
      y: py + (m.localH - m.sh) / 2,
      stageW: m.localW,
      stageH: m.localH,
    };
  };

  const setKnobTransform = (x: number, y: number) => {
    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    }
  };

  // Stop joystick motion if screen leaves PLAYING
  useEffect(() => {
    if (editing) {
      onJoystick(0, 0);
      setKnobTransform(0, 0);
      onSprintChange(false);
    }
  }, [editing, onJoystick, onSprintChange]);

  const handleEditPointerDown = (id: ControlId, e: React.PointerEvent) => {
    if (!editing) return;
    e.preventDefault();
    e.stopPropagation();
    captureShellMetrics();
    setSelectedId(id);
    dragState.current = { id, pointerId: e.pointerId };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleEditPointerMove = (e: React.PointerEvent) => {
    if (!editing || !dragState.current || dragState.current.pointerId !== e.pointerId) return;
    const pt = toLocalPoint(e.clientX, e.clientY);
    const xPct = Math.min(95, Math.max(5, (pt.x / pt.stageW) * 100));
    const yPct = Math.min(93, Math.max(12, (pt.y / pt.stageH) * 100));
    const id = dragState.current.id;
    onChangeLayout({
      ...layout,
      [id]: {
        ...layout[id],
        xPct: Number(xPct.toFixed(1)),
        yPct: Number(yPct.toFixed(1)),
      },
    });
  };

  const handleEditPointerUp = (e: React.PointerEvent) => {
    if (dragState.current && dragState.current.pointerId === e.pointerId) {
      dragState.current = null;
    }
  };

  // Zero-re-render, zero-reflow Virtual Joystick tracking (direct GPU transform!)
  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (editing) {
      handleEditPointerDown('joystick', e);
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    captureShellMetrics();
    const rect = e.currentTarget.getBoundingClientRect();
    const center = toLocalPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    joyCenter.current = { x: center.x, y: center.y };
    joyPointerId.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    updateJoyFromPoint(e.clientX, e.clientY);
  };

  const updateJoyFromPoint = (clientX: number, clientY: number) => {
    const pt = toLocalPoint(clientX, clientY);
    const scale = layout.joystick.scale;
    const maxR = 36 * scale;
    const dx = pt.x - joyCenter.current.x;
    const dy = pt.y - joyCenter.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const ox = Math.cos(angle) * clamped;
    const oy = Math.sin(angle) * clamped;
    setKnobTransform(ox / scale, oy / scale);
    const norm = dist < 2.5 ? 0 : clamped / maxR;
    onJoystick(Math.cos(angle) * norm, Math.sin(angle) * norm);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (editing) {
      handleEditPointerMove(e);
      return;
    }
    if (joyPointerId.current !== e.pointerId) return;
    updateJoyFromPoint(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (editing) {
      handleEditPointerUp(e);
      return;
    }
    if (joyPointerId.current === e.pointerId) {
      joyPointerId.current = null;
      setKnobTransform(0, 0);
      onJoystick(0, 0);
    }
  };

  const wrapStyle = (cfg: ControlItemConfig): React.CSSProperties => ({
    position: 'absolute',
    left: `clamp(36px, ${cfg.xPct}%, calc(100% - 36px))`,
    top: `clamp(36px, ${cfg.yPct}%, calc(100% - 36px))`,
    transform: `translate(-50%, -50%) scale(${cfg.scale})`,
    opacity: editing ? Math.max(0.85, cfg.opacity) : cfg.opacity,
    zIndex: editing ? 60 : 30,
    touchAction: 'none',
    pointerEvents: 'auto',
  });

  const selectedCfg = layout[selectedId];
  const flashReady = hud.flashCooldown <= 0;
  const totalConsumables = hud.pillCount + hud.batteryPackCount;

  const isSelectedClass = (id: ControlId) =>
    editing
      ? selectedId === id
        ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-[#09080c] cursor-grab active:cursor-grabbing'
        : 'ring-1 ring-dashed ring-[#8a7ca0]/70 cursor-grab'
      : '';

  return (
    <div ref={rootRef} className="absolute inset-0 pointer-events-none">
      {/* Subtle snap grid during Layout Editor Mode */}
      {editing && (
        <div
          className="absolute inset-0 z-50 pointer-events-none"
          style={{
            backgroundColor: 'rgba(6, 5, 10, 0.56)',
            backgroundImage:
              'linear-gradient(to right, rgba(217,160,91,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(217,160,91,0.14) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
      )}

      {/* Editor Floating Toolbar */}
      {editing && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[70] pointer-events-auto w-[min(94%,680px)] pixel-panel-warm px-4 py-3 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Move className="w-4 h-4 text-[#d9a05b]" />
              <span className="font-pixel text-xs text-[#f2e8d5] tracking-wide">
                ATUR POSISI KONTROL
              </span>
              <span className="text-[11px] text-[#b4a79e] hidden sm:inline">
                · Seret joystick atau tombol ke posisi nyaman
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onChangeLayout({ ...DEFAULT_CONTROL_LAYOUT })}
                className="px-2 py-1 text-[11px] font-medium bg-[#221d24] hover:bg-[#312933] border border-[#564959] text-[#dfd5c8] cursor-pointer"
              >
                Default
              </button>
              <button
                type="button"
                onClick={() => onChangeLayout({ ...LEFT_HANDED_LAYOUT })}
                className="px-2 py-1 text-[11px] font-medium bg-[#221d24] hover:bg-[#312933] border border-[#564959] text-[#dfd5c8] cursor-pointer"
              >
                Kidal
              </button>
              <button
                type="button"
                onClick={() => onChangeLayout({ ...COMPACT_LAYOUT })}
                className="px-2 py-1 text-[11px] font-medium bg-[#221d24] hover:bg-[#312933] border border-[#564959] text-[#dfd5c8] cursor-pointer"
              >
                Ringkas
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#3b3035]">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span className="text-[#d9a05b] font-semibold min-w-[78px]">{selectedCfg.label}</span>
              <label className="flex items-center gap-2 text-[#ccc1b8]">
                <span className="text-[11px]">Ukuran</span>
                <input
                  type="range"
                  min={0.7}
                  max={1.4}
                  step={0.05}
                  value={selectedCfg.scale}
                  onChange={(e) =>
                    onChangeLayout({
                      ...layout,
                      [selectedId]: { ...selectedCfg, scale: Number(e.target.value) },
                    })
                  }
                  className="pixel-range w-24"
                />
                <span className="font-mono-hud text-[11px] w-8">{selectedCfg.scale.toFixed(1)}x</span>
              </label>

              <label className="flex items-center gap-2 text-[#ccc1b8]">
                <span className="text-[11px]">Opasitas</span>
                <input
                  type="range"
                  min={0.3}
                  max={1}
                  step={0.05}
                  value={selectedCfg.opacity}
                  onChange={(e) =>
                    onChangeLayout({
                      ...layout,
                      [selectedId]: { ...selectedCfg, opacity: Number(e.target.value) },
                    })
                  }
                  className="pixel-range w-20"
                />
                <span className="font-mono-hud text-[11px] w-9">
                  {Math.round(selectedCfg.opacity * 100)}%
                </span>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onChangeLayout({ ...DEFAULT_CONTROL_LAYOUT })}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs bg-[#261f24] hover:bg-[#382d35] border border-[#594b54] text-[#e0d7cc] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
              <button
                type="button"
                onClick={onSaveAndClose}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#b87b39] hover:bg-[#cf8e46] border border-[#f2c485] text-[#110c08] cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === 1. VIRTUAL JOYSTICK === */}
      <div
        style={wrapStyle(layout.joystick)}
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyUp}
        onPointerCancel={handleJoyUp}
        className={`w-28 h-28 rounded-full flex items-center justify-center bg-[#120f17]/75 border-2 border-[#6e5e78] shadow-[inset_0_0_0_2px_#0a080d] ${isSelectedClass('joystick')}`}
        aria-label="Joystick Gerak"
      >
        {/* Crosshair pixel ticks */}
        <div className="absolute top-2 w-1.5 h-1.5 bg-[#917ea0]/70" />
        <div className="absolute bottom-2 w-1.5 h-1.5 bg-[#917ea0]/70" />
        <div className="absolute left-2 w-1.5 h-1.5 bg-[#917ea0]/70" />
        <div className="absolute right-2 w-1.5 h-1.5 bg-[#917ea0]/70" />
        {/* Thumb knob (GPU-composited direct transform — zero React lag!) */}
        <div
          ref={knobRef}
          style={{ transform: 'translate3d(0px, 0px, 0)', willChange: 'transform' }}
          className="w-12 h-12 rounded-full bg-[#362b3d] border-2 border-[#c7a169] shadow-[inset_0_2px_0_rgba(255,255,255,0.22),0_4px_10px_rgba(0,0,0,0.65)] flex items-center justify-center pointer-events-none"
        >
          <div className="w-3.5 h-3.5 rounded-full bg-[#d9a05b]/80" />
        </div>
        {editing && (
          <span className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] font-pixel text-[#ffd984] bg-[#0b090e] px-1">
            JOYSTICK
          </span>
        )}
      </div>

      {/* === 2. INTERACT (PERIKSA) === */}
      <button
        type="button"
        style={wrapStyle(layout.interact)}
        onPointerDown={(e) => {
          if (editing) handleEditPointerDown('interact', e);
          else {
            e.preventDefault();
            onInteract();
          }
        }}
        onPointerMove={handleEditPointerMove}
        onPointerUp={handleEditPointerUp}
        className={`w-[70px] h-[70px] rounded-full flex flex-col items-center justify-center gap-0.5 pixel-btn cursor-pointer ${
          hud.promptLabel
            ? hud.promptRequiresUV
              ? 'bg-[#3d2561]/95 border-[#cfa6ff] text-[#f2e8ff]'
              : 'bg-[#7d5222]/95 border-[#ffd984] text-[#fff4d8]'
            : 'bg-[#1a1521]/85 border-[#6d5f78] text-[#dfd6cc]'
        } ${isSelectedClass('interact')}`}
        aria-label="Periksa Objek"
      >
        <Eye className="w-5 h-5" />
        <span className="font-pixel text-[9px] leading-none">PERIKSA</span>
      </button>

      {/* === 3. FLASHLIGHT / UV CYCLE === */}
      <button
        type="button"
        style={wrapStyle(layout.light)}
        onPointerDown={(e) => {
          if (editing) handleEditPointerDown('light', e);
          else {
            e.preventDefault();
            onCycleLight();
          }
        }}
        onPointerMove={handleEditPointerMove}
        onPointerUp={handleEditPointerUp}
        className={`w-[58px] h-[58px] rounded-full flex flex-col items-center justify-center gap-0.5 pixel-btn cursor-pointer ${
          hud.flashlight === 'UV'
            ? 'bg-[#3e226b]/90 border-[#b98cff] text-[#e9d8ff]'
            : hud.flashlight === 'NORMAL'
              ? 'bg-[#5c431f]/90 border-[#e8bc72] text-[#fff0cf]'
              : 'bg-[#16131c]/85 border-[#4d4457] text-[#9c92a6]'
        } ${isSelectedClass('light')}`}
        aria-label="Mode Senter dan UV"
      >
        <Flashlight className="w-4 h-4" />
        <span className="font-pixel text-[8px] leading-none">
          {hud.flashlight === 'UV' ? 'UV ON' : hud.flashlight === 'NORMAL' ? 'SENTER' : 'MATI'}
        </span>
      </button>

      {/* === 4. UV STUN FLASH === */}
      <button
        type="button"
        style={wrapStyle(layout.flash)}
        onPointerDown={(e) => {
          if (editing) handleEditPointerDown('flash', e);
          else {
            e.preventDefault();
            onStunFlash();
          }
        }}
        onPointerMove={handleEditPointerMove}
        onPointerUp={handleEditPointerUp}
        className={`w-[58px] h-[58px] rounded-full flex flex-col items-center justify-center gap-0.5 pixel-btn cursor-pointer ${
          flashReady && hud.battery >= 16
            ? 'bg-[#362052]/90 border-[#c99eff] text-[#f0e3ff]'
            : 'bg-[#191520]/85 border-[#4a4154] text-[#8d8299]'
        } ${isSelectedClass('flash')}`}
        aria-label="Kilatan Flash UV"
      >
        <Zap className="w-4 h-4" />
        <span className="font-pixel text-[8px] leading-none">
          {flashReady ? 'FLASH' : `${Math.ceil(hud.flashCooldown)}s`}
        </span>
      </button>

      {/* === 5. SPRINT (HOLD) === */}
      <button
        type="button"
        style={wrapStyle(layout.sprint)}
        onPointerDown={(e) => {
          if (editing) handleEditPointerDown('sprint', e);
          else {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            onSprintChange(true);
          }
        }}
        onPointerMove={handleEditPointerMove}
        onPointerUp={(e) => {
          if (editing) handleEditPointerUp(e);
          else onSprintChange(false);
        }}
        onPointerCancel={() => onSprintChange(false)}
        className={`w-[58px] h-[58px] rounded-full flex flex-col items-center justify-center gap-0.5 pixel-btn cursor-pointer bg-[#1a1a24]/85 border-[#656f8a] text-[#d6dff2] active:bg-[#31405e] ${isSelectedClass('sprint')}`}
        aria-label="Tahan untuk Lari"
      >
        <Wind className="w-4 h-4" />
        <span className="font-pixel text-[8px] leading-none">LARI</span>
      </button>

      {/* === 6. EMF DETECTOR === */}
      <button
        type="button"
        style={wrapStyle(layout.emf)}
        onPointerDown={(e) => {
          if (editing) handleEditPointerDown('emf', e);
          else {
            e.preventDefault();
            onToggleEmf();
          }
        }}
        onPointerMove={handleEditPointerMove}
        onPointerUp={handleEditPointerUp}
        className={`w-[52px] h-[52px] rounded-full flex flex-col items-center justify-center gap-0.5 pixel-btn cursor-pointer ${
          hud.emfActive
            ? hud.emfLevel >= 4
              ? 'bg-[#5c1e26]/90 border-[#ff707c] text-[#ffe3e6]'
              : 'bg-[#1a332d]/90 border-[#69d1a3] text-[#d8faea]'
            : 'bg-[#15121a]/80 border-[#4a4154] text-[#8a8294]'
        } ${isSelectedClass('emf')}`}
        aria-label="Saklar Detektor EMF"
      >
        <Radio className="w-3.5 h-3.5" />
        <span className="font-pixel text-[8px] leading-none">
          {hud.emfActive ? `EMF ${hud.emfLevel}` : 'EMF OFF'}
        </span>
      </button>

      {/* === 7. QUICK ITEM (PILL / BATTERY) === */}
      <button
        type="button"
        style={wrapStyle(layout.item)}
        onPointerDown={(e) => {
          if (editing) handleEditPointerDown('item', e);
          else {
            e.preventDefault();
            onUseItem();
          }
        }}
        onPointerMove={handleEditPointerMove}
        onPointerUp={handleEditPointerUp}
        className={`w-[52px] h-[52px] rounded-full flex flex-col items-center justify-center gap-0.5 pixel-btn cursor-pointer ${
          totalConsumables > 0
            ? 'bg-[#213326]/90 border-[#77c993] text-[#e0fae9]'
            : 'bg-[#17131c]/80 border-[#484052] text-[#7c7485]'
        } ${isSelectedClass('item')}`}
        aria-label="Gunakan Item Cepat"
      >
        <Pill className="w-3.5 h-3.5" />
        <span className="font-pixel text-[8px] leading-none">ITEM {totalConsumables}</span>
      </button>

      {/* === 8. JOURNAL / EVIDENCE BOARD === */}
      <button
        type="button"
        style={wrapStyle(layout.journal)}
        onPointerDown={(e) => {
          if (editing) handleEditPointerDown('journal', e);
          else {
            e.preventDefault();
            onOpenJournal();
          }
        }}
        onPointerMove={handleEditPointerMove}
        onPointerUp={handleEditPointerUp}
        className={`w-[54px] h-[54px] rounded-full flex flex-col items-center justify-center gap-0.5 pixel-btn cursor-pointer bg-[#2b2024]/90 border-[#c9966b] text-[#f5e3d0] ${isSelectedClass('journal')}`}
        aria-label="Buka Jurnal Bukti"
      >
        <BookOpen className="w-4 h-4" />
        <span className="font-pixel text-[8px] leading-none flex items-center gap-0.5">
          <Sparkles className="w-2.5 h-2.5 hidden" />
          {hud.cluesFound.length}
        </span>
      </button>

      {/* === 9. POLAROID CAMERA === */}
      <button
        type="button"
        style={wrapStyle(layout.polaroid)}
        onPointerDown={(e) => {
          if (editing) handleEditPointerDown('polaroid', e);
          else {
            e.preventDefault();
            onTakePolaroid();
          }
        }}
        onPointerMove={handleEditPointerMove}
        onPointerUp={handleEditPointerUp}
        className={`w-[54px] h-[54px] rounded-full flex flex-col items-center justify-center gap-0.5 pixel-btn cursor-pointer ${
          hud.polaroidCount > 0
            ? 'bg-[#3b223d]/90 border-[#dfa6ff] text-[#f7e6ff]'
            : 'bg-[#17131c]/80 border-[#484052] text-[#7c7485]'
        } ${isSelectedClass('polaroid')}`}
        aria-label="Kamera Polaroid"
      >
        <Camera className="w-4 h-4" />
        <span className="font-pixel text-[8px] leading-none">FOTO {hud.polaroidCount}</span>
      </button>
    </div>
  );
}
