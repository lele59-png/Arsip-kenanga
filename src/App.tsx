import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Film,
  Lightbulb,
  Move,
  Pause,
  Play,
  RotateCcw,
  Save,
  Settings,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AchievementsModal } from './components/AchievementsModal';
import {
  CONTROL_STORAGE_KEY,
  ControlHUD,
  loadSavedLayout,
} from './components/ControlHUD';
import { JournalModal } from './components/JournalModal';
import { PuzzleModal } from './components/PuzzleModals';
import { SettingsModal } from './components/SettingsModal';
import { StoryCutsceneModal } from './components/StoryCutsceneModal';
import { ArsipKenangaEngine } from './game/engine';
import { loadSavedSettings, saveSettings } from './game/settings';
import type {
  ControlLayoutMap,
  DifficultyMode,
  GameSettings,
  HudSnapshot,
  PuzzleId,
  StorySceneId,
} from './game/types';
import { CLUES, EVIDENCE_LINKS } from './game/worldData';

const INITIAL_HUD: HudSnapshot = {
  screen: 'TITLE',
  sanity: 100,
  battery: 100,
  stamina: 100,
  emfLevel: 1,
  emfActive: true,
  flashlight: 'NORMAL',
  roomName: 'Serambi Utama',
  inSafeZone: false,
  ghostAlert: 'AMAN',
  promptLabel: null,
  promptRequiresUV: false,
  cluesFound: [],
  deductionsFound: [],
  items: { pill: 1, battery: 1 },
  solvedPuzzles: [],
  visitedRooms: ['foyer'],
  activePuzzle: null,
  dialog: null,
  whispers: [],
  elapsedSeconds: 0,
  flashCooldown: 0,
  pillCount: 1,
  batteryPackCount: 1,
  objectiveText: 'Pecahkan teka-teki Jam Bandul di Serambi Utama (gunakan UV)',
  gameOverReason: '',
  muted: false,
  hallucinationIntensity: 0,
  bestTimeSeconds: null,
  difficulty: 'GHOST',
  hintsRemaining: -1,
  archiveUnlocked: false,
  archiveReadIds: [],
  currentFloor: 1,
  archivistFear: 0,
  fps: 90,
  hasCheckpoint: false,
  checkpointLabel: null,
  checkpointBanner: false,
  jumpscareAlpha: 0,
  tutorialSteps: [
    { id: 'move', label: 'Gerakkan Joystick / WASD', done: false },
    { id: 'uv', label: 'Nyalakan Lampu UV [F]', done: false },
    { id: 'clue', label: 'Temukan 1 Bukti [E]', done: false },
    { id: 'link', label: 'Hubungkan Bukti di Jurnal [J]', done: false },
  ],
};

const DIFFICULTY_META: Record<DifficultyMode, { label: string; desc: string }> = {
  GHOST: {
    label: 'Ghost (Tutorial)',
    desc: 'Arwah tidak menyerang · Saniti & baterai tak terbatas · Hint ∞ (langsung) & tutorial.',
  },
  EASY: {
    label: 'Mudah',
    desc: 'Arwah lebih lambat · Bekal ekstra · 5 Hint (+1 tiap teka-teki selesai) & penunjuk halus.',
  },
  NORMAL: {
    label: 'Normal',
    desc: 'Investigasi horor penuh · 2 Hint samar · Tanpa penunjuk arah otomatis.',
  },
  HARD: {
    label: 'Sulit (Hard)',
    desc: 'Arwah agresif & cepat · Saniti cepat turun · 1 Hint samar · Tanpa ampun.',
  },
  NIGHTMARE: {
    label: 'Nightmare (Ekstrem)',
    desc: 'Kegelapan total · Arwah mengejar tanpa henti · Saniti kritis · Tanpa hint.',
  },
};

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function getSanityLabel(val: number): { text: string; color: string; bar: string } {
  if (val >= 70) return { text: 'TENANG', color: 'text-[#87e0b6]', bar: 'bg-[#57c292]' };
  if (val >= 40) return { text: 'GELISAH', color: 'text-[#f2c879]', bar: 'bg-[#d9a04e]' };
  if (val >= 15) return { text: 'PANIK', color: 'text-[#f58a67]', bar: 'bg-[#db6440]' };
  return { text: 'KRITIS', color: 'text-[#ff6b78]', bar: 'bg-[#d93646]' };
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ArsipKenangaEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [layout, setLayout] = useState<ControlLayoutMap>(() => loadSavedLayout());
  const [stageSize, setStageSize] = useState<{ w: number; h: number; portrait: boolean }>(() => {
    if (typeof window === 'undefined') return { w: 1280, h: 720, portrait: false };
    const portrait = window.innerHeight > window.innerWidth;
    return {
      w: portrait ? window.innerHeight : window.innerWidth,
      h: portrait ? window.innerWidth : window.innerHeight,
      portrait,
    };
  });
  const [showTutorialCard, setShowTutorialCard] = useState(true);
  const [activeStory, setActiveStory] = useState<StorySceneId | null>(null);
  const [introPlayed, setIntroPlayed] = useState(false);
  const [storyStartsGame, setStoryStartsGame] = useState(false);
  const [settings, setSettings] = useState<GameSettings>(() => loadSavedSettings());
  const [showSettings, setShowSettings] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);

  useEffect(() => {
    const syncOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth;
      setStageSize({
        w: portrait ? window.innerHeight : window.innerWidth,
        h: portrait ? window.innerWidth : window.innerHeight,
        portrait,
      });
    };
    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', syncOrientation);
    return () => {
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('orientationchange', syncOrientation);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new ArsipKenangaEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    engine.start();

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const tryLockLandscape = useCallback(() => {
    try {
      const orient = screen.orientation as unknown as { lock?: (mode: string) => Promise<void> };
      if (orient && typeof orient.lock === 'function') {
        orient.lock('landscape').catch(() => {
          // Browsers without fullscreen/permission ignore orientation lock gracefully
        });
      }
    } catch {
      // ignore
    }
  }, []);

  const handleStartGame = useCallback(() => {
    tryLockLandscape();
    if (!introPlayed) {
      setIntroPlayed(true);
      setStoryStartsGame(true);
      setActiveStory('intro');
      return;
    }
    engineRef.current?.startGame();
  }, [tryLockLandscape, introPlayed]);

  const handleReplayIntro = useCallback(() => {
    tryLockLandscape();
    setStoryStartsGame(false);
    setActiveStory('intro');
  }, [tryLockLandscape]);

  const handleStoryDone = useCallback(() => {
    const shouldStart = storyStartsGame;
    setActiveStory(null);
    setStoryStartsGame(false);
    if (shouldStart) {
      engineRef.current?.startGame();
    }
  }, [storyStartsGame]);

  const handleChangeSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.applySettings(next);
  }, []);

  const handleChangeLayout = useCallback((next: ControlLayoutMap) => {
    setLayout(next);
    try {
      localStorage.setItem(CONTROL_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }, []);

  const handleSaveLayoutAndClose = useCallback(() => {
    try {
      localStorage.setItem(CONTROL_STORAGE_KEY, JSON.stringify(layout));
    } catch {
      // ignore
    }
    engineRef.current?.resumeGame();
  }, [layout]);

  const handleJoystick = useCallback((x: number, y: number) => {
    engineRef.current?.setJoystick(x, y);
  }, []);

  const handleSprintChange = useCallback((active: boolean) => {
    engineRef.current?.setTouchSprint(active);
  }, []);

  const handleSolvePuzzle = useCallback((id: PuzzleId) => {
    engineRef.current?.completePuzzle(id);
  }, []);

  const sanityMeta = getSanityLabel(hud.sanity);
  const showControls = hud.screen === 'PLAYING' || hud.screen === 'LAYOUT_EDIT';

  return (
    <div
      className={
        stageSize.portrait
          ? 'fixed top-1/2 left-1/2 overflow-hidden bg-[#07060a] text-[#ece6dc]'
          : 'fixed inset-0 w-full h-full overflow-hidden bg-[#07060a] text-[#ece6dc]'
      }
      style={
        stageSize.portrait
          ? {
              width: `${stageSize.w}px`,
              height: `${stageSize.h}px`,
              transform: 'translate(-50%, -50%) rotate(90deg)',
              transformOrigin: 'center center',
            }
          : undefined
      }
    >
      {/* Isolated Full-Viewport Pixel Canvas */}
      <canvas
        ref={canvasRef}
        className="pixel-canvas block w-full h-full"
        aria-label="Dunia Game Arsip Kenanga"
      />

      {/* Subtle CRT Scanlines overlay (toggleable in Settings) */}
      {settings.scanlines && (
        <div className="scanlines fixed inset-0 z-10 pointer-events-none" />
      )}

      {/* Sanity Atmospheric Vignette (Darkens & pulses as sanity drops) */}
      {hud.screen === 'PLAYING' && (
        <div
          className="fixed inset-0 z-10 pointer-events-none transition-opacity duration-300"
          style={{
            background:
              hud.sanity < 40
                ? 'radial-gradient(circle at center, rgba(0,0,0,0) 28%, rgba(42,8,18,0.88) 100%)'
                : 'radial-gradient(circle at center, rgba(0,0,0,0) 48%, rgba(5,4,10,0.68) 100%)',
            opacity: Math.max(0.45, 1 - hud.sanity / 135),
          }}
        />
      )}

      {/* Archivist Ghost Proximity Cold Dread Vignette (Lantai 2) */}
      {hud.screen === 'PLAYING' && hud.archivistFear > 0.08 && (
        <>
          <div
            className="fixed inset-0 z-15 pointer-events-none transition-opacity duration-200"
            style={{
              background:
                'radial-gradient(circle at center, rgba(0,0,0,0) 26%, rgba(16,44,62,0.72) 72%, rgba(28,14,54,0.9) 100%)',
              opacity: Math.min(0.92, hud.archivistFear * 0.95),
            }}
          />
          {hud.archivistFear > 0.45 && (
            <div className="fixed top-[86px] left-1/2 -translate-x-1/2 z-25 pointer-events-none px-3 py-1 bg-[#0c1d2b]/90 border border-[#6bd4e8] font-pixel text-[10px] tracking-wider text-[#b8f3ff] animate-jitter whitespace-nowrap">
              TEROR PENGARSIP
            </div>
          )}
        </>
      )}

      {/* Dynamic Jumpscare Flash Overlay (Easy & Normal modes) */}
      {hud.jumpscareAlpha > 0.04 && (
        <div
          className="fixed inset-0 z-[58] pointer-events-none flex items-center justify-center"
          style={{
            opacity: Math.min(1, hud.jumpscareAlpha),
            background:
              'radial-gradient(circle at center, rgba(220,24,48,0.48) 0%, rgba(28,4,10,0.88) 68%, rgba(4,0,2,0.96) 100%)',
          }}
        >
          <svg
            viewBox="0 0 120 120"
            className="w-[min(56%,260px)] h-auto opacity-85"
            aria-hidden="true"
          >
            <path
              d="M34 112 L38 38 Q60 10 82 38 L86 112 L72 98 L60 112 L48 98 Z"
              fill="#0a0305"
              stroke="#ff3d52"
              strokeWidth="2"
            />
            <rect x="44" y="42" width="10" height="22" fill="#ff3d52" />
            <rect x="66" y="42" width="10" height="22" fill="#ff3d52" />
            <ellipse cx="60" cy="78" rx="9" ry="15" fill="#1b0308" stroke="#ff5c6e" strokeWidth="1.5" />
          </svg>
        </div>
      )}

      {/* Auto-Saved Lantai 2 Checkpoint Banner */}
      {hud.screen === 'PLAYING' && hud.checkpointBanner && (
        <div className="fixed top-[104px] left-1/2 -translate-x-1/2 z-30 pointer-events-none flex items-center gap-2 px-4 py-1.5 bg-[#0e2119]/95 border-2 border-[#78d9ab] text-[#dcfff0] shadow-lg animate-story-fade whitespace-nowrap">
          <Save className="w-3.5 h-3.5 text-[#87e0b6]" />
          <span className="font-pixel text-[10px] tracking-wider">CHECKPOINT LANTAI 2 TERSIMPAN</span>
        </div>
      )}

      {/* Drifting Low-Sanity Whispers */}
      {hud.screen === 'PLAYING' &&
        hud.whispers.map((w) => (
          <div
            key={w.id}
            style={{ left: `${w.xPct}%`, top: `${w.yPct}%` }}
            className={`fixed z-20 -translate-x-1/2 pointer-events-none animate-whisper font-pixel text-[11px] sm:text-xs whitespace-nowrap ${
              w.distorted ? 'text-[#ff7585] animate-jitter' : 'text-[#cbb8e6]/80'
            }`}
          >
            {w.text}
          </div>
        ))}

      {/* =================================================================== */}
      {/* TITLE SCREEN — Live-world foyer backdrop + SVG lockup + Start CTA   */}
      {/* =================================================================== */}
      {hud.screen === 'TITLE' && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center p-6 bg-gradient-to-b from-[#07060a]/75 via-[#07060a]/35 to-[#07060a]/88">
          <div className="flex flex-col items-center text-center max-w-xl">
            <p className="text-xs tracking-[0.22em] text-[#cfa775] font-medium mb-3">
              Investigasi Paranormal · Panti Asuhan 1987
            </p>

            {/* Bespoke Inline SVG Title Lockup */}
            <svg
              viewBox="0 0 420 96"
              className="w-[min(86%,440px)] h-auto mb-3 drop-shadow-[0_6px_18px_rgba(0,0,0,0.9)]"
              role="img"
              aria-label="Arsip Kenanga"
            >
              <defs>
                <linearGradient id="akGold" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#fff0cc" />
                  <stop offset="55%" stopColor="#d9a05b" />
                  <stop offset="100%" stopColor="#94592c" />
                </linearGradient>
              </defs>
              {/* Decorative pixel key/candle emblem line */}
              <rect x="34" y="10" width="352" height="2" fill="#5e4332" />
              <rect x="206" y="6" width="8" height="10" fill="#d9a05b" />
              <text
                x="210"
                y="62"
                textAnchor="middle"
                fill="url(#akGold)"
                stroke="#140c0a"
                strokeWidth="4"
                paintOrder="stroke fill"
                style={{ fontFamily: '"Silkscreen", monospace', fontSize: '36px', letterSpacing: '3px' }}
              >
                ARSIP KENANGA
              </text>
              <rect x="64" y="78" width="292" height="2" fill="#5e4332" />
              <rect x="202" y="75" width="16" height="8" fill="#802a38" />
            </svg>

            <p className="text-xs sm:text-sm text-[#cfc5b8] leading-relaxed mb-5 max-w-md">
              Selidiki kebakaran misterius di Panti Asuhan Kenanga. Gunakan senter UV, detektor EMF,
              dan hubungkan setiap bukti sebelum kewarasanmu habis ditelan arwah.
            </p>

            {/* Difficulty / Tutorial Mode Selector */}
            <div className="flex flex-col items-center gap-2 mb-5 w-full max-w-lg">
              <div className="flex flex-wrap items-center justify-center gap-1 p-1 bg-[#14101a]/90 border border-[#45394f]">
                {(['GHOST', 'EASY', 'NORMAL', 'HARD', 'NIGHTMARE'] as DifficultyMode[]).map((mode) => {
                  const active = hud.difficulty === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => engineRef.current?.setDifficulty(mode)}
                      className={`px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        active
                          ? mode === 'GHOST'
                            ? 'bg-[#214536] text-[#c8ffea] border border-[#72d9ad]'
                            : mode === 'EASY'
                              ? 'bg-[#4f3a1c] text-[#ffe9bd] border border-[#e3b354]'
                              : mode === 'NORMAL'
                                ? 'bg-[#4d1e27] text-[#ffdbe0] border border-[#e06573]'
                                : mode === 'HARD'
                                  ? 'bg-[#5c2319] text-[#ffc4bd] border border-[#ff6b5c]'
                                  : 'bg-[#3d164d] text-[#f2ccff] border border-[#d275ff]'
                          : 'text-[#afa3ba] hover:text-[#ece6dc] border border-transparent'
                      }`}
                    >
                      {mode === 'GHOST' ? 'Ghost' : mode === 'EASY' ? 'Mudah' : mode === 'NORMAL' ? 'Normal' : mode === 'HARD' ? 'Sulit' : 'Nightmare'}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-[#bdb0c4] min-h-[16px] text-center">
                {DIFFICULTY_META[hud.difficulty].desc}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-2">
              <button
                type="button"
                onClick={handleStartGame}
                className="px-8 py-3 font-pixel text-sm tracking-wider bg-[#b87b39] hover:bg-[#cf8e46] border-2 border-[#f5cb90] text-[#140d08] shadow-[0_6px_24px_rgba(184,123,57,0.35)] cursor-pointer transition-transform active:scale-95"
              >
                MULAI INVESTIGASI
              </button>
              {hud.hasCheckpoint && (
                <button
                  type="button"
                  onClick={() => {
                    tryLockLandscape();
                    engineRef.current?.loadCheckpoint();
                  }}
                  className="flex items-center gap-1.5 px-4 py-3 text-xs font-bold pixel-btn bg-[#193b2d] hover:bg-[#23523f] border-[#78d9ab] text-[#dcfff0] cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5 text-[#87e0b6]" />
                  <span>
                    Lanjutkan {hud.checkpointLabel ?? 'Lt. 2'}
                  </span>
                </button>
              )}
            </div>
            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setShowAchievements(true)}
                className="flex items-center gap-1.5 px-3 py-1 text-[11px] text-[#ffd984] hover:text-[#fff0b3] bg-[#292015] hover:bg-[#3d2f1f] border border-[#c89a4a] cursor-pointer transition-colors"
              >
                <Trophy className="w-3.5 h-3.5" />
                Pencapaian Paranormal
              </button>
              <button
                type="button"
                onClick={handleReplayIntro}
                className="flex items-center gap-1.5 px-3 py-1 text-[11px] text-[#cfa775] hover:text-[#ffe8bd] bg-[#14101a]/75 hover:bg-[#211a2b] border border-[#4a3c54] cursor-pointer transition-colors"
              >
                <Film className="w-3.5 h-3.5" />
                Putar Intro Cerita
              </button>
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                className="flex items-center gap-1.5 px-3 py-1 text-[11px] text-[#c7d4d9] hover:text-white bg-[#14101a]/75 hover:bg-[#211a2b] border border-[#4a3c54] cursor-pointer transition-colors"
              >
                <Settings className="w-3.5 h-3.5 text-[#87e0b6]" />
                Grafik & {settings.targetFps} FPS
              </button>
            </div>

            <p className="mt-4 text-[11px] text-[#a397a8] tracking-wide">
              Orientasi Landskap · WASD / Joystick · E Periksa · F Senter UV · J Jurnal · H Hint
            </p>
            {hud.bestTimeSeconds !== null && (
              <p className="mt-1.5 font-mono-hud text-[11px] text-[#c7a169]">
                Rekor Tercepat: {formatTime(hud.bestTimeSeconds)}
              </p>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* ACTIVE PLAY PERIMETER HUD (Low-occlusion, zero backdrop-blur)       */}
      {/* =================================================================== */}
      {hud.screen === 'PLAYING' && (
        <div className="fixed inset-x-0 top-0 z-25 pointer-events-none px-3 pt-3 flex items-start justify-between gap-2">
          {/* Top-Left: Sanity, Battery & EMF Cluster */}
          <div className="bg-[#0e0b12]/88 border-2 border-[#3c3345] px-3 py-2 flex flex-col gap-1.5 min-w-[152px] sm:min-w-[186px]">
            {/* Sanity Meter */}
            <div className={`flex flex-col gap-0.5 ${hud.sanity < 25 ? 'animate-glitch-pulse' : ''}`}>
              <div className="flex items-center justify-between text-[10px] gap-2">
                <span className={`font-pixel ${sanityMeta.color} ${hud.sanity < 25 ? 'animate-jitter text-[#ff4d5c]' : ''}`}>
                  SANITI · {sanityMeta.text}
                </span>
                <span className="font-mono-hud font-bold text-[#f2e8da]">{hud.sanity}%</span>
              </div>
              <div className={`w-full h-2 bg-[#1e1824] border ${hud.sanity < 25 ? 'border-[#ff4d5c]' : 'border-[#3d3345]'} overflow-hidden`}>
                <div
                  className={`h-full transition-all duration-150 ${hud.sanity < 25 ? 'bg-[#ff4d5c]' : sanityMeta.bar}`}
                  style={{ width: `${hud.sanity}%` }}
                />
              </div>
            </div>

            {/* Battery + EMF Row */}
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <div className={`flex-1 flex flex-col gap-0.5 ${hud.battery < 20 ? 'animate-glitch-pulse' : ''}`}>
                <div className="flex items-center justify-between text-[9px] text-[#bcb2c7]">
                  <span className={hud.battery < 20 ? 'text-[#ff7326] font-bold' : ''}>
                    {hud.flashlight === 'UV' ? 'UV' : hud.flashlight === 'NORMAL' ? 'SENTER' : 'MATI'}
                  </span>
                  <span className="font-mono-hud">{hud.battery}%</span>
                </div>
                <div className={`w-full h-1.5 bg-[#1e1824] border ${hud.battery < 20 ? 'border-[#ff7326]' : 'border-[#3d3345]'}`}>
                  <div
                    className={`h-full ${hud.battery < 20 ? 'bg-[#ff7326]' : hud.flashlight === 'UV' ? 'bg-[#a978ff]' : 'bg-[#e3b354]'}`}
                    style={{ width: `${hud.battery}%` }}
                  />
                </div>
              </div>

              {/* 5-bar EMF Indicator */}
              <div className="flex items-end gap-0.5 h-5 pl-1.5 border-l border-[#332a3d]">
                {[1, 2, 3, 4, 5].map((lvl) => {
                  const active = hud.emfActive && hud.emfLevel >= lvl;
                  const c =
                    lvl >= 5
                      ? 'bg-[#ff4d5c]'
                      : lvl === 4
                        ? 'bg-[#ff944d]'
                        : lvl === 3
                          ? 'bg-[#ffd257]'
                          : 'bg-[#64d19f]';
                  return (
                    <span
                      key={lvl}
                      className={`w-1.5 ${active ? c : 'bg-[#2a2333]'}`}
                      style={{ height: `${lvl * 3 + 3}px` }}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          {/* Top-Center: Room Name & Ghost State */}
          <div className="hidden md:flex flex-col items-center gap-0.5 bg-[#0e0b12]/80 border border-[#3a3042] px-3.5 py-1.5 text-center max-w-[340px]">
            <div className="flex items-center gap-2 text-[11px]">
              <span className="font-semibold text-[#f0e4d0] whitespace-nowrap">
                {hud.roomName} · Lt.{hud.currentFloor}
              </span>
              <span className="text-[#6d6278]">·</span>
              <span
                className={`font-pixel text-[10px] whitespace-nowrap ${
                  hud.ghostAlert === 'DIBURU'
                    ? 'text-[#ff6473]'
                    : hud.ghostAlert === 'WASPADA'
                      ? 'text-[#f2c46d]'
                      : hud.ghostAlert === 'TERKEJUT'
                        ? 'text-[#d0a8ff]'
                        : hud.inSafeZone
                          ? 'text-[#87e0b6]'
                          : 'text-[#b3a8bf]'
                }`}
              >
                {hud.inSafeZone ? 'ZONA AMAN' : hud.ghostAlert}
              </span>
              <span className="text-[#6d6278]">·</span>
              <span className="text-[10px] text-[#c7a169] whitespace-nowrap">
                {hud.difficulty === 'GHOST' ? 'Ghost' : hud.difficulty === 'EASY' ? 'Mudah' : 'Normal'}
              </span>
            </div>
            <p className="text-[10px] text-[#aba0b5] truncate max-w-[310px]">
              {hud.objectiveText}
            </p>
          </div>

          {/* Top-Right: Functional Utility Buttons (Hint, Layout Editor, Mute, Pause) */}
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => engineRef.current?.requestHint()}
              className={`flex items-center gap-1.5 h-9 px-2.5 border-2 text-[11px] font-medium cursor-pointer transition-colors ${
                hud.hintsRemaining === 0
                  ? 'bg-[#1a151e]/85 border-[#453a4d] text-[#8f8499]'
                  : 'bg-[#211a12]/90 hover:bg-[#332717] border-[#a87c3b] text-[#ffe8bd]'
              }`}
              title="Tampilkan Petunjuk Mode Ini [H]"
              aria-label="Minta Petunjuk"
            >
              <Lightbulb
                className={`w-3.5 h-3.5 ${hud.hintsRemaining === 0 ? 'text-[#73687d]' : 'text-[#ffd06b]'}`}
              />
              <span className="hidden sm:inline whitespace-nowrap">Hint</span>
              <span className="font-mono-hud text-[10px] font-bold">
                {hud.hintsRemaining < 0 ? '∞' : hud.hintsRemaining}
              </span>
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.openLayoutEditor()}
              className="flex items-center gap-1.5 h-9 px-2.5 bg-[#15111b]/90 hover:bg-[#261f30] border-2 border-[#594b63] text-[11px] font-medium text-[#ede3d5] cursor-pointer"
              title="Atur Posisi Joystick & Tombol"
            >
              <Move className="w-3.5 h-3.5 text-[#d9a05b]" />
              <span className="hidden sm:inline whitespace-nowrap">Atur Kontrol</span>
            </button>
            {settings.showFps && (
              <span className="hidden sm:flex items-center h-9 px-2 bg-[#0e0b12]/88 border-2 border-[#3c3345] font-mono-hud text-[10px] font-bold text-[#87e0b6]">
                {hud.fps} FPS
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="w-9 h-9 flex items-center justify-center bg-[#15111b]/90 hover:bg-[#261f30] border-2 border-[#594b63] text-[#ede3d5] cursor-pointer"
              title="Pengaturan Grafik & FPS"
              aria-label="Pengaturan Grafik dan FPS"
            >
              <Settings className="w-4 h-4 text-[#d9a05b]" />
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.toggleMute()}
              className="w-9 h-9 flex items-center justify-center bg-[#15111b]/90 hover:bg-[#261f30] border-2 border-[#594b63] text-[#ede3d5] cursor-pointer"
              aria-label={hud.muted ? 'Nyalakan Suara' : 'Matikan Suara'}
            >
              {hud.muted ? <VolumeX className="w-4 h-4 text-[#f0757e]" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.setScreen('PAUSED')}
              className="w-9 h-9 flex items-center justify-center bg-[#15111b]/90 hover:bg-[#261f30] border-2 border-[#594b63] text-[#ede3d5] cursor-pointer"
              aria-label="Jeda Game"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Compact Ghost Mode Tutorial Checklist */}
      {hud.screen === 'PLAYING' && hud.difficulty === 'GHOST' && (
        <div className="fixed top-[84px] left-3 z-25 pointer-events-auto max-w-[235px]">
          {showTutorialCard ? (
            <div className="bg-[#0e1714]/90 border border-[#56a885] px-2.5 py-2 text-[10px] text-[#dffaf0] flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#2b4d3f]">
                <span className="font-pixel text-[9px] text-[#87e0b6]">TUTORIAL GHOST</span>
                <button
                  type="button"
                  onClick={() => setShowTutorialCard(false)}
                  className="text-[10px] text-[#9bd4bc] hover:text-white cursor-pointer"
                >
                  Tutup
                </button>
              </div>
              {hud.tutorialSteps.map((st) => (
                <div
                  key={st.id}
                  className={`flex items-center gap-1.5 ${st.done ? 'text-[#7ab39b] line-through' : 'text-[#e8fff5]'}`}
                >
                  <span className="w-3 h-3 flex items-center justify-center border border-[#56a885] shrink-0">
                    {st.done && <Check className="w-2.5 h-2.5 text-[#87e0b6]" />}
                  </span>
                  <span>{st.label}</span>
                </div>
              ))}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowTutorialCard(true)}
              className="bg-[#0e1714]/90 border border-[#56a885] px-2.5 py-1 font-pixel text-[9px] text-[#87e0b6] cursor-pointer"
            >
              TUTORIAL ({hud.tutorialSteps.filter((s) => s.done).length}/4)
            </button>
          )}
        </div>
      )}

      {/* Compact mobile room strip */}
      {hud.screen === 'PLAYING' && hud.difficulty !== 'GHOST' && (
        <div className="md:hidden fixed top-[78px] left-3 z-20 pointer-events-none text-[10px] text-[#d9cfc5] bg-[#0e0b12]/75 px-2 py-0.5 border border-[#3a3042]">
          {hud.roomName} (Lt.{hud.currentFloor}) · {hud.inSafeZone ? 'ZONA AMAN' : hud.ghostAlert}
        </div>
      )}

      {/* Interaction Context Prompt */}
      {hud.screen === 'PLAYING' && hud.promptLabel && !hud.dialog && (
        <div className="fixed bottom-[24%] left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div
            className={`px-3 py-1.5 font-pixel text-[10px] sm:text-xs border-2 whitespace-nowrap ${
              hud.promptRequiresUV
                ? 'bg-[#2a1942]/92 border-[#cfa6ff] text-[#f2e8ff]'
                : 'bg-[#171217]/92 border-[#d9a05b] text-[#ffe9bf]'
            }`}
          >
            [E] {hud.promptLabel}
          </div>
        </div>
      )}

      {/* Atmospheric Dialog / Clue Discovery Box */}
      {hud.screen === 'PLAYING' && hud.dialog && (
        <button
          type="button"
          onClick={() => engineRef.current?.dismissDialog()}
          className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-35 w-[min(92%,520px)] text-left px-4 py-3 border-2 shadow-xl cursor-pointer ${
            hud.dialog.accent === 'uv'
              ? 'bg-[#1c132b]/95 border-[#a878ff] text-[#f0e6ff]'
              : hud.dialog.accent === 'danger'
                ? 'bg-[#2b1218]/95 border-[#e85d6b] text-[#ffe6e8]'
                : hud.dialog.accent === 'sanity'
                  ? 'bg-[#13261f]/95 border-[#64d19f] text-[#e6fff3]'
                  : 'bg-[#141016]/95 border-[#c89a4a] text-[#f2e8da]'
          }`}
        >
          <div className="font-pixel text-[10px] opacity-85 mb-0.5">{hud.dialog.speaker}</div>
          <p className="text-xs sm:text-[13px] leading-snug">{hud.dialog.text}</p>
        </button>
      )}

      {/* =================================================================== */}
      {/* ADJUSTABLE VIRTUAL JOYSTICK & ACTION BUTTONS                        */}
      {/* =================================================================== */}
      {showControls && (
        <ControlHUD
          hud={hud}
          editing={hud.screen === 'LAYOUT_EDIT'}
          layout={layout}
          onChangeLayout={handleChangeLayout}
          onSaveAndClose={handleSaveLayoutAndClose}
          onJoystick={handleJoystick}
          onInteract={() => engineRef.current?.triggerInteract()}
          onCycleLight={() => engineRef.current?.cycleFlashlight()}
          onToggleEmf={() => engineRef.current?.toggleEmf()}
          onSprintChange={handleSprintChange}
          onOpenJournal={() => engineRef.current?.openJournal()}
          onUseItem={() => engineRef.current?.useQuickItem()}
          onStunFlash={() => engineRef.current?.triggerStunFlash()}
          landscapeRotated={stageSize.portrait}
        />
      )}

      {/* =================================================================== */}
      {/* PUZZLE MODALS                                                       */}
      {/* =================================================================== */}
      {hud.screen === 'PUZZLE' && hud.activePuzzle && (
        <PuzzleModal
          puzzleId={hud.activePuzzle}
          cluesFound={hud.cluesFound}
          hintsRemaining={hud.hintsRemaining}
          onRequestHint={(id) => engineRef.current?.requestHint(id) ?? null}
          onSolve={handleSolvePuzzle}
          onClose={() => engineRef.current?.resumeGame()}
          onPlayNote={(freq) => engineRef.current?.playPianoNote(freq)}
          onUiClick={(p) => engineRef.current?.playUiClick(p)}
        />
      )}

      {/* =================================================================== */}
      {/* INVESTIGATION JOURNAL MODAL                                         */}
      {/* =================================================================== */}
      {hud.screen === 'JOURNAL' && (
        <JournalModal
          hud={hud}
          onClose={() => engineRef.current?.resumeGame()}
          onTryLink={(a, b) =>
            engineRef.current?.tryLinkClues(a, b) ?? { ok: false }
          }
          onConsumeItem={(id) => engineRef.current?.consumeItem(id)}
          onPageFlip={() => engineRef.current?.playPageFlip()}
          onStamp={() => engineRef.current?.playStampThud()}
          onPenScratch={() => engineRef.current?.playPenScratch()}
          onPaperSinge={() => engineRef.current?.playPaperSinge()}
          onReadArchive={(id) => engineRef.current?.markArchiveRead(id)}
          onPlayEvp={(trackId) => engineRef.current?.playEvp(trackId)}
          onStopAudio={() => engineRef.current?.stopAudio()}
          onPlayStory={(sceneId) => {
            setStoryStartsGame(false);
            setActiveStory(sceneId);
          }}
        />
      )}

      {/* =================================================================== */}
      {/* PAUSE MODAL                                                         */}
      {/* =================================================================== */}
      {hud.screen === 'PAUSED' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <div className="w-full max-w-sm pixel-panel p-6 flex flex-col gap-3 text-center">
            <h2 className="font-pixel text-lg text-[#f0cfa0]">JEDA INVESTIGASI</h2>
            <p className="text-xs text-[#aba0b5]">
              {hud.roomName} · {hud.cluesFound.length}/{Object.keys(CLUES).length} Bukti · {formatTime(hud.elapsedSeconds)}
            </p>
            {/* Switch difficulty on the fly */}
            <div className="flex flex-wrap items-center justify-center gap-1 py-1">
              {(['GHOST', 'EASY', 'NORMAL', 'HARD', 'NIGHTMARE'] as DifficultyMode[]).map((mode) => {
                const active = hud.difficulty === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => engineRef.current?.setDifficulty(mode)}
                    className={`px-2.5 py-1 text-[11px] font-medium border cursor-pointer ${
                      active
                        ? 'bg-[#3b2e33] border-[#d9a05b] text-[#ffe8bd]'
                        : 'bg-[#17131c] border-[#3d3347] text-[#a398ad]'
                    }`}
                  >
                    {mode === 'GHOST' ? 'Ghost' : mode === 'EASY' ? 'Mudah' : mode === 'NORMAL' ? 'Normal' : mode === 'HARD' ? 'Sulit' : 'Nightmare'}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => engineRef.current?.resumeGame()}
              className="flex items-center justify-center gap-2 py-2.5 text-xs font-bold pixel-btn bg-[#b87b39] hover:bg-[#cf8e46] border-[#f2c485] text-[#140d08] cursor-pointer"
            >
              <Play className="w-4 h-4" />
              Lanjutkan
            </button>
            <button
              type="button"
              onClick={() => setShowAchievements(true)}
              className="flex items-center justify-center gap-2 py-2.5 text-xs font-medium pixel-btn bg-[#292015] hover:bg-[#3d2f1f] border-[#c89a4a] text-[#ffd984] cursor-pointer"
            >
              <Trophy className="w-4 h-4" />
              Pencapaian Paranormal
            </button>
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="flex items-center justify-center gap-2 py-2.5 text-xs font-medium pixel-btn bg-[#1c2126] hover:bg-[#283138] border-[#5f828a] text-[#e3f4f7] cursor-pointer"
            >
              <Settings className="w-4 h-4 text-[#87e0b6]" />
              Pengaturan Grafik & FPS ({settings.targetFps})
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.openLayoutEditor()}
              className="flex items-center justify-center gap-2 py-2.5 text-xs font-medium pixel-btn bg-[#241c2b] hover:bg-[#33283d] text-[#f0e6d8] cursor-pointer"
            >
              <Move className="w-4 h-4 text-[#d9a05b]" />
              Atur Posisi Joystick & Tombol
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.openJournal()}
              className="py-2.5 text-xs font-medium pixel-btn bg-[#1f1924] hover:bg-[#2d2436] text-[#f0e6d8] cursor-pointer"
            >
              Buka Jurnal Bukti
            </button>
            <button
              type="button"
              onClick={handleReplayIntro}
              className="flex items-center justify-center gap-2 py-2 text-xs text-[#cfa775] bg-[#1a1521] hover:bg-[#282033] border border-[#4f3e59] cursor-pointer"
            >
              <Film className="w-3.5 h-3.5" />
              Putar Ulang Intro
            </button>
            {hud.hasCheckpoint && (
              <button
                type="button"
                onClick={() => engineRef.current?.loadCheckpoint()}
                className="flex items-center justify-center gap-2 py-2 text-xs font-medium text-[#dcfff0] bg-[#163327] hover:bg-[#1f4737] border border-[#5cb58d] cursor-pointer"
              >
                <Save className="w-3.5 h-3.5 text-[#87e0b6]" />
                Muat Checkpoint ({hud.checkpointLabel ?? 'Lantai 2'})
              </button>
            )}
            <button
              type="button"
              onClick={() => engineRef.current?.startGame()}
              className="flex items-center justify-center gap-2 py-2 text-xs text-[#e0939b] bg-[#241419] hover:bg-[#361c24] border border-[#6e343e] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Mulai Ulang
            </button>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* VICTORY MODAL                                                       */}
      {/* =================================================================== */}
      {hud.screen === 'VICTORY' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/82">
          <div className="w-full max-w-md pixel-panel-warm p-6 text-center flex flex-col gap-4">
            <p className="text-[11px] tracking-[0.2em] text-[#87e0b6]">KASUS SELESAI</p>
            <h2 className="font-pixel text-xl text-[#ffd984]">ARWAH TERSEGEL</h2>
            <p className="text-xs sm:text-sm text-[#d6ccc0] leading-relaxed">
              Dengan Liontin Perak, Kemenyan Putih, dan Buku Harian Asli, segel elemen berhasil mengikat
              Penjaga Kenanga. Rantai di pintu utama terlepas — fajar akhirnya menyingsing di Panti Asuhan Kenanga.
            </p>
            <div className="grid grid-cols-3 gap-2 py-3 border-y border-[#3e3236] font-mono-hud text-xs">
              <div>
                <div className="text-[#9e918a] text-[10px]">WAKTU</div>
                <div className="text-[#ffd984] font-bold">{formatTime(hud.elapsedSeconds)}</div>
              </div>
              <div>
                <div className="text-[#9e918a] text-[10px]">BUKTI</div>
                <div className="text-[#e8e0d5] font-bold">
                  {hud.cluesFound.length}/{Object.keys(CLUES).length}
                </div>
              </div>
              <div>
                <div className="text-[#9e918a] text-[10px]">DEDUKSI</div>
                <div className="text-[#c9a8ff] font-bold">
                  {hud.deductionsFound.length}/{EVIDENCE_LINKS.length}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => engineRef.current?.startGame()}
              className="py-3 font-pixel text-xs bg-[#b87b39] hover:bg-[#cf8e46] border-2 border-[#f5cb90] text-[#140d08] cursor-pointer"
            >
              MAIN LAGI
            </button>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* GAME OVER MODAL                                                     */}
      {/* =================================================================== */}
      {hud.screen === 'GAME_OVER' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0d0407]/88">
          <div className="w-full max-w-md pixel-panel p-6 border-[#8c2d3a] text-center flex flex-col gap-4">
            <h2 className="font-pixel text-xl text-[#ff6473]">INVESTIGASI GAGAL</h2>
            <p className="text-xs sm:text-sm text-[#e0cfd2] leading-relaxed">
              {hud.gameOverReason}
            </p>
            <div className="flex items-center justify-center gap-6 py-2 border-y border-[#4a262e] font-mono-hud text-xs text-[#cbbbc0]">
              <span>Waktu: {formatTime(hud.elapsedSeconds)}</span>
              <span>Bukti: {hud.cluesFound.length}/{Object.keys(CLUES).length}</span>
            </div>
            <div className="flex flex-col gap-2">
              {hud.hasCheckpoint && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.loadCheckpoint()}
                  className="flex items-center justify-center gap-2 py-3 font-pixel text-xs bg-[#1f4d3a] hover:bg-[#2a664d] border-2 border-[#78d9ab] text-[#e6fff4] cursor-pointer"
                >
                  <Save className="w-4 h-4 text-[#87e0b6]" />
                  LANJUTKAN CHECKPOINT ({hud.checkpointLabel ?? 'LT. 2'})
                </button>
              )}
              <button
                type="button"
                onClick={handleStartGame}
                className="py-3 font-pixel text-xs bg-[#a63747] hover:bg-[#c24255] border-2 border-[#ff9ea8] text-[#fff4f5] cursor-pointer"
              >
                {hud.hasCheckpoint ? 'MULAI DARI AWAL' : 'COBA LAGI'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STORY CUTSCENE MODAL (Intro & Arsip Kenanga Diary Animations)       */}
      {/* =================================================================== */}
      {activeStory && (
        <StoryCutsceneModal
          sceneId={activeStory}
          onChime={() => engineRef.current?.playStoryChime()}
          onDone={handleStoryDone}
        />
      )}

      {/* =================================================================== */}
      {/* GRAPHICS & 90 FPS SETTINGS MODAL                                    */}
      {/* =================================================================== */}
      {showSettings && (
        <SettingsModal
          settings={settings}
          currentFps={hud.fps}
          onChange={handleChangeSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* =================================================================== */}
      {/* ACHIEVEMENTS / TROPHY MODAL                                         */}
      {/* =================================================================== */}
      {showAchievements && (
        <AchievementsModal
          hud={hud}
          onClose={() => setShowAchievements(false)}
          onPageFlip={() => engineRef.current?.playPageFlip()}
        />
      )}
    </div>
  );
}
