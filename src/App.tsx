import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Film,
  Home,
  Lightbulb,
  Monitor,
  Move,
  Pause,
  Play,
  RotateCcw,
  Save,
  Settings,
  Timer,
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
import { LeaderboardModal } from './components/LeaderboardModal';
import { PuzzleModal } from './components/PuzzleModals';
import { SettingsModal } from './components/SettingsModal';
import { StoryCutsceneModal } from './components/StoryCutsceneModal';
import { ArsipKenangaEngine } from './game/engine';
import { formatSpeedrun } from './game/leaderboard';
import { loadSavedSettings, saveSettings } from './game/settings';
import type {
  ControlLayoutMap,
  DifficultyMode,
  GameMode,
  GameSettings,
  HudSnapshot,
  PuzzleId,
  StorySceneId,
} from './game/types';
import { HYBRID_MODE_TOTAL_PUZZLES } from './game/types';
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
  elapsedMs: 0,
  flashCooldown: 0,
  pillCount: 1,
  batteryPackCount: 1,
  polaroidCount: 3,
  faintCount: 0,
  maxFaints: 5,
  faintPhase: 'none',
  faintProgress: 0,
  endingBeat: 0,
  weatherMode: 'storm',
  objectiveText: 'Pecahkan teka-teki Jam Bandul di Serambi Utama (gunakan UV)',
  gameOverReason: '',
  muted: false,
  hallucinationIntensity: 0,
  bestTimeSeconds: null,
  difficulty: 'GHOST',
  gameMode: 'HYBRID',
  totalPuzzles: HYBRID_MODE_TOTAL_PUZZLES,
  hintsRemaining: -1,
  archiveUnlocked: false,
  archiveReadIds: [],
  currentFloor: 1,
  archivistFear: 0,
  fps: 120,
  hasCheckpoint: false,
  checkpointLabel: null,
  checkpointBanner: false,
  jumpscareAlpha: 0,
  redLightningAlpha: 0,
  sanityDistortion: 0,
  doorTransitionAlpha: 0,
  polaroidScore: 0,
  pointerLocked: false,
  minimap: {
    px: 17.5,
    py: 13.5,
    yaw: 0,
    floor: 1,
    ghostX: 10.5,
    ghostY: 13.5,
    ghostNear: false,
  },
  tutorialSteps: [
    { id: 'move', label: 'Gerak WASD / Joystick & Geser Layar', done: false },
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

const GAME_MODE_META: Record<GameMode, { label: string; badge: string; desc: string }> = {
  GAME: {
    label: 'Mod Permainan',
    badge: '8 Teka-Teki',
    desc: 'Fokus penuh pada cerita & teka-teki seram Panti Asuhan Kenanga (tanpa masa/tarikh nyata).',
  },
  HYBRID: {
    label: 'Mod Campuran',
    badge: '14 Teka-Teki',
    desc: 'Gabungan permainan + teka-teki dunia sebenar, masa nyata, tarikh hari ini & objek real-life.',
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
  const shellRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ArsipKenangaEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [layout, setLayout] = useState<ControlLayoutMap>(() => loadSavedLayout());
  const [stageSize, setStageSize] = useState<{ w: number; h: number; rotated: boolean }>(() => {
    if (typeof window === 'undefined') return { w: 1280, h: 720, rotated: false };
    const winW = window.innerWidth;
    const winH = window.innerHeight;
    const rotated = winH > winW;
    return {
      w: Math.ceil(rotated ? winH + 4 : winW + 2),
      h: Math.ceil(rotated ? winW + 4 : winH + 2),
      rotated,
    };
  });
  const [showTutorialCard, setShowTutorialCard] = useState(true);
  const [activeStory, setActiveStory] = useState<StorySceneId | null>(null);
  const [introPlayed, setIntroPlayed] = useState(false);
  const [storyStartsGame, setStoryStartsGame] = useState(false);
  const [settings, setSettings] = useState<GameSettings>(() => loadSavedSettings());
  const [showSettings, setShowSettings] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);

  const measureStage = useCallback(() => {
    const shell = shellRef.current;
    const rect = shell?.getBoundingClientRect();
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    const shellW = rect && rect.width > 0 ? rect.width : 0;
    const shellH = rect && rect.height > 0 ? rect.height : 0;
    const winW = typeof window !== 'undefined' ? window.innerWidth : 0;
    const winH = typeof window !== 'undefined' ? window.innerHeight : 0;
    const vvW = vv && vv.width > 0 ? vv.width : 0;
    const vvH = vv && vv.height > 0 ? vv.height : 0;
    const rawW = Math.max(shellW, winW, vvW) || 1280;
    const rawH = Math.max(shellH, winH, vvH) || 720;
    const rotated = rawH > rawW;
    // Add a tiny bleed (+4px rotated, +2px normal) so subpixel rounding never leaves an unfilled edge sliver
    const w = Math.ceil(rotated ? rawH + 4 : rawW + 2);
    const h = Math.ceil(rotated ? rawW + 4 : rawH + 2);
    return { w, h, rotated };
  }, []);

  // Auto-request landscape lock & full viewport on touch devices without needing a manual button
  const autoLockLandscape = useCallback(() => {
    try {
      const orient = screen.orientation as unknown as { lock?: (mode: string) => Promise<void> };
      orient?.lock?.('landscape')?.catch(() => {});
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const syncOrientation = () => {
      const next = measureStage();
      setStageSize((prev) =>
        prev.w === next.w && prev.h === next.h && prev.rotated === next.rotated ? prev : next,
      );
      engineRef.current?.setLandscapeRotated(next.rotated);
      engineRef.current?.resize(next.w, next.h);
      requestAnimationFrame(() => {
        const after = measureStage();
        engineRef.current?.setLandscapeRotated(after.rotated);
        engineRef.current?.resize(after.w, after.h);
      });
    };

    syncOrientation();

    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', syncOrientation);
    window.visualViewport?.addEventListener('resize', syncOrientation);
    window.visualViewport?.addEventListener('scroll', syncOrientation);
    document.addEventListener('fullscreenchange', syncOrientation);
    document.addEventListener('webkitfullscreenchange', syncOrientation);
    const orient = screen.orientation as ScreenOrientation | undefined;
    orient?.addEventListener?.('change', syncOrientation);

    const shell = shellRef.current;
    let ro: ResizeObserver | null = null;
    if (shell && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(syncOrientation);
      ro.observe(shell);
    }

    const t1 = setTimeout(syncOrientation, 60);
    const t2 = setTimeout(syncOrientation, 220);
    const t3 = setTimeout(syncOrientation, 480);

    return () => {
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('orientationchange', syncOrientation);
      window.visualViewport?.removeEventListener('resize', syncOrientation);
      window.visualViewport?.removeEventListener('scroll', syncOrientation);
      document.removeEventListener('fullscreenchange', syncOrientation);
      document.removeEventListener('webkitfullscreenchange', syncOrientation);
      orient?.removeEventListener?.('change', syncOrientation);
      ro?.disconnect();
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [measureStage]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new ArsipKenangaEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    const initial = measureStage();
    engine.setLandscapeRotated(initial.rotated);
    engine.resize(initial.w, initial.h);
    engine.start();

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [measureStage]);

  const tryLockLandscape = useCallback(() => {
    try {
      const isTouch =
        typeof window !== 'undefined' &&
        (window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0);
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      const root = document.documentElement as HTMLElement & {
        requestFullscreen?: (opts?: { navigationUI?: 'hide' | 'show' | 'auto' }) => Promise<void>;
        webkitRequestFullscreen?: () => Promise<void>;
      };

      if (isTouch && !document.fullscreenElement && !doc.webkitFullscreenElement) {
        const fsReq = root.requestFullscreen
          ? root.requestFullscreen({ navigationUI: 'hide' })
          : root.webkitRequestFullscreen?.();
        if (fsReq && typeof fsReq.then === 'function') {
          fsReq.then(autoLockLandscape).catch(autoLockLandscape);
          return;
        }
      }
      autoLockLandscape();
    } catch {
      // ignore
    }
  }, [autoLockLandscape]);

  useEffect(() => {
    const onFirstTouch = () => {
      tryLockLandscape();
    };
    window.addEventListener('pointerdown', onFirstTouch, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstTouch);
    };
  }, [tryLockLandscape]);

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
    <div ref={shellRef} className="landscape-shell">
      <div
        className={`landscape-stage ${
          stageSize.rotated ? 'landscape-stage--rotated' : 'landscape-stage--normal'
        } text-[#ece6dc]`}
        style={{
          width: `${stageSize.w}px`,
          height: `${stageSize.h}px`,
        }}
      >
        {/* Isolated Full-Viewport 3D WebGL Canvas */}
        <canvas
          ref={canvasRef}
          style={{ touchAction: 'none' }}
          className={`absolute inset-0 block w-full h-full ${hud.screen === 'PLAYING' ? 'cursor-crosshair' : ''} ${
            hud.screen === 'PLAYING' && (hud.jumpscareAlpha > 0.12 || hud.sanityDistortion > 0.55)
              ? 'animate-sanity-shake'
              : ''
          }`}
          aria-label="Dunia 3D Arsip Kenanga"
        />

      {/* Subtle L4D-style Center First-Person Crosshair */}
      {hud.screen === 'PLAYING' && (
        <div className="absolute inset-0 z-10 pointer-events-none flex items-center justify-center">
          <div className="relative w-5 h-5 flex items-center justify-center opacity-70">
            <span
              className={`w-1 h-1 rounded-full ${
                hud.ghostAlert === 'DIBURU'
                  ? 'bg-[#ff4d5c]'
                  : hud.flashlight === 'UV'
                    ? 'bg-[#c596ff]'
                    : 'bg-[#f4e8d3]'
              }`}
            />
            <span className="absolute top-0 left-1/2 -translate-x-1/2 w-[1px] h-1.5 bg-[#f4e8d3]/45" />
            <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[1px] h-1.5 bg-[#f4e8d3]/45" />
            <span className="absolute left-0 top-1/2 -translate-y-1/2 h-[1px] w-1.5 bg-[#f4e8d3]/45" />
            <span className="absolute right-0 top-1/2 -translate-y-1/2 h-[1px] w-1.5 bg-[#f4e8d3]/45" />
          </div>
        </div>
      )}

      {/* Subtle CRT Scanlines overlay (toggleable in Settings) */}
      {settings.scanlines && (
        <div className="scanlines absolute inset-0 z-10 pointer-events-none" />
      )}

      {/* Sanity Atmospheric Vignette (Darkens & pulses crimson as sanity hits critical levels) */}
      {hud.screen === 'PLAYING' && (
        <div
          className={`absolute inset-0 z-10 pointer-events-none transition-opacity duration-200 ${
            hud.sanity < 30 ? 'animate-crimson-pulse' : ''
          }`}
          style={{
            background:
              hud.sanity < 35
                ? 'radial-gradient(circle at center, rgba(0,0,0,0) 20%, rgba(92,6,18,0.68) 68%, rgba(28,0,6,0.95) 100%)'
                : 'radial-gradient(circle at center, rgba(0,0,0,0) 48%, rgba(5,4,10,0.68) 100%)',
            opacity: Math.max(0.42, 1 - hud.sanity / 128),
          }}
        />
      )}

      {/* Smooth Enter/Exit Doorway Shadow Vignette (zero backdrop-blur for 120 FPS!) */}
      {hud.screen === 'PLAYING' && hud.doorTransitionAlpha > 0.01 && (
        <div
          className="absolute inset-0 z-[52] pointer-events-none"
          style={{
            opacity: Math.min(1, hud.doorTransitionAlpha * 1.35),
            background:
              'radial-gradient(circle at center, rgba(4,3,7,0.18) 28%, rgba(4,3,7,0.92) 96%)',
          }}
          aria-hidden="true"
        />
      )}

      {/* Intense Screen Glitch Tear Bars during critical sanity or jumpscare */}
      {hud.screen === 'PLAYING' && (hud.sanityDistortion > 0.14 || hud.jumpscareAlpha > 0.04) && (
        <div
          className="absolute inset-0 z-[54] pointer-events-none overflow-hidden"
          style={{ opacity: Math.min(1, Math.max(hud.sanityDistortion, hud.jumpscareAlpha)) }}
          aria-hidden="true"
        >
          <div className="absolute top-[14%] inset-x-0 h-[3px] bg-[#ff263d]/75 animate-glitch-tear shadow-[0_0_12px_#ff182e]" />
          <div className="absolute top-[31%] inset-x-0 h-[6px] bg-[#160205]/80 border-y border-[#ff3850]/80 animate-glitch-tear" />
          <div className="absolute top-[49%] inset-x-0 h-[2px] bg-[#45f0ff]/45 animate-glitch-tear" />
          <div className="absolute top-[68%] inset-x-0 h-[5px] bg-[#ff142c]/65 animate-glitch-tear shadow-[0_0_14px_#ff142c]" />
          <div className="absolute top-[84%] inset-x-0 h-[3px] bg-[#ffccd2]/45 animate-glitch-tear" />
        </div>
      )}

      {/* Archivist Ghost Proximity Cold Dread Vignette (Lantai 2) */}
      {hud.screen === 'PLAYING' && hud.archivistFear > 0.08 && (
        <>
          <div
            className="absolute inset-0 z-15 pointer-events-none transition-opacity duration-200"
            style={{
              background:
                'radial-gradient(circle at center, rgba(0,0,0,0) 26%, rgba(16,44,62,0.72) 72%, rgba(28,14,54,0.9) 100%)',
              opacity: Math.min(0.92, hud.archivistFear * 0.95),
            }}
          />
          {hud.archivistFear > 0.45 && (
            <div className="absolute top-[86px] left-1/2 -translate-x-1/2 z-25 pointer-events-none px-3 py-1 bg-[#0c1d2b]/90 border border-[#6bd4e8] font-pixel text-[10px] tracking-wider text-[#b8f3ff] animate-jitter whitespace-nowrap">
              TEROR PENGARSIP
            </div>
          )}
        </>
      )}

      {/* Dramatic Red Lightning Flash Overlay (strikes on jumpscare & critical sanity terror) */}
      {(hud.redLightningAlpha > 0.05 || hud.jumpscareAlpha > 0.04) && (
        <div
          className="absolute inset-0 z-[57] pointer-events-none animate-red-lightning"
          style={{
            opacity: Math.min(1, Math.max(hud.redLightningAlpha, hud.jumpscareAlpha * 0.9)),
            background:
              'radial-gradient(circle at center, rgba(255,46,66,0.42) 0%, rgba(145,8,20,0.68) 65%, rgba(12,0,4,0.92) 100%)',
          }}
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 1200 700"
            preserveAspectRatio="none"
            className="w-full h-full"
          >
            {/* Primary Left-Center Jagged Red Lightning Bolt */}
            <path
              d="M210 0 L265 110 L195 160 L290 295 L220 355 L340 520 L285 570 L390 700"
              fill="none"
              stroke="#ff1a2f"
              strokeWidth="14"
              opacity="0.72"
            />
            <path
              d="M210 0 L265 110 L195 160 L290 295 L220 355 L340 520 L285 570 L390 700"
              fill="none"
              stroke="#ffccd2"
              strokeWidth="3.5"
            />
            {/* Branch off primary bolt */}
            <path
              d="M290 295 L385 335 L350 405 L445 470"
              fill="none"
              stroke="#ff2940"
              strokeWidth="6"
              opacity="0.82"
            />
            {/* Secondary Right Jagged Crimson Bolt */}
            <path
              d="M975 0 L915 125 L985 180 L860 325 L930 390 L805 565 L860 620 L785 700"
              fill="none"
              stroke="#ff1228"
              strokeWidth="12"
              opacity="0.76"
            />
            <path
              d="M975 0 L915 125 L985 180 L860 325 L930 390 L805 565 L860 620 L785 700"
              fill="none"
              stroke="#ffe0e4"
              strokeWidth="3"
            />
            {/* Horizontal sky-arc fracture */}
            <path
              d="M0 190 L165 215 L290 295 L480 250 L620 295 L860 325 L1060 280 L1200 315"
              fill="none"
              stroke="#ff263d"
              strokeWidth="4"
              opacity="0.55"
            />
          </svg>
        </div>
      )}

      {/* Dynamic Spectral Jumpscare Silhouette Flash (pairs with 3D camera lunge) */}
      {hud.jumpscareAlpha > 0.04 && (
        <div
          className="absolute inset-0 z-[58] pointer-events-none flex items-center justify-center"
          style={{
            opacity: Math.min(0.92, hud.jumpscareAlpha),
          }}
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 120 120"
            className="w-[min(62%,320px)] h-auto drop-shadow-[0_0_28px_rgba(255,20,40,0.95)] animate-sanity-shake"
          >
            <path
              d="M32 114 L36 34 Q60 6 84 34 L88 114 L72 96 L60 112 L48 96 Z"
              fill="#070102"
              stroke="#ff1f38"
              strokeWidth="2.5"
              opacity="0.72"
            />
            <rect x="43" y="40" width="11" height="24" fill="#ff243c" />
            <rect x="66" y="40" width="11" height="24" fill="#ff243c" />
            <rect x="46" y="46" width="5" height="8" fill="#ffe6ea" />
            <rect x="69" y="46" width="5" height="8" fill="#ffe6ea" />
            <ellipse cx="60" cy="80" rx="11" ry="18" fill="#140104" stroke="#ff3d52" strokeWidth="1.8" />
          </svg>
        </div>
      )}

      {/* Auto-Saved Lantai 2 Checkpoint Banner */}
      {hud.screen === 'PLAYING' && hud.checkpointBanner && (
        <div className="absolute top-[104px] left-1/2 -translate-x-1/2 z-30 pointer-events-none flex items-center gap-2 px-4 py-1.5 bg-[#0e2119]/95 border-2 border-[#78d9ab] text-[#dcfff0] shadow-lg animate-story-fade whitespace-nowrap">
          <Save className="w-3.5 h-3.5 text-[#87e0b6]" />
          <span className="font-pixel text-[10px] tracking-wider">CHECKPOINT LANTAI 2 TERSIMPAN</span>
        </div>
      )}

      {/* 3-Second Faint (Pingsan) Blackout & Wake-Up Eyelid Animation */}
      {hud.screen === 'PLAYING' && hud.faintPhase !== 'none' && (() => {
        const isBlackout = hud.faintPhase === 'blackout';
        const opacity = isBlackout
          ? Math.min(1, hud.faintProgress * 2.2)
          : Math.max(0, 1 - hud.faintProgress);
        const lidHeight = isBlackout
          ? Math.min(52, hud.faintProgress * 120)
          : Math.max(0, (1 - hud.faintProgress) * 52);
        return (
          <div className="absolute inset-0 z-[59] pointer-events-none flex items-center justify-center">
            <div
              className="absolute inset-0 bg-[#050204] transition-opacity duration-75"
              style={{ opacity: opacity * 0.96 }}
            />
            {/* Closing / opening upper & lower eyelids */}
            <div
              className="absolute inset-x-0 top-0 bg-black"
              style={{ height: `${lidHeight}%` }}
            />
            <div
              className="absolute inset-x-0 bottom-0 bg-black"
              style={{ height: `${lidHeight}%` }}
            />
            {isBlackout && hud.faintProgress > 0.18 && (
              <div className="relative z-10 text-center flex flex-col items-center gap-2 px-4 animate-story-fade">
                <p className="font-pixel text-base sm:text-xl tracking-widest text-[#ff5468]">
                  KAU PINGSAN
                </p>
                <p className="font-mono-hud text-xs text-[#ffd2d8]">
                  KESEMPATAN TERSISA: {Math.max(0, hud.maxFaints - hud.faintCount)} / {hud.maxFaints}
                </p>
                <p className="text-[11px] text-[#aba0a8]">
                  {hud.faintCount === 4
                    ? 'Peringatan terakhir — pingsan sekali lagi berarti kewarasanmu diambil!'
                    : 'Tersadar kembali dalam sekejap...'}
                </p>
              </div>
            )}
          </div>
        );
      })()}

      {/* Drifting Low-Sanity Whispers */}
      {hud.screen === 'PLAYING' &&
        hud.whispers.map((w) => (
          <div
            key={w.id}
            style={{ left: `${w.xPct}%`, top: `${w.yPct}%` }}
            className={`absolute z-20 -translate-x-1/2 pointer-events-none animate-whisper font-pixel text-[11px] sm:text-xs whitespace-nowrap ${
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
        <div
          className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-gradient-to-b from-[#07060a]/75 via-[#07060a]/35 to-[#07060a]/88 overflow-y-auto safe-p-screen"
        >
          <div className="flex flex-col items-center text-center max-w-2xl w-full">
            <p className="text-[10px] sm:text-xs tracking-[0.22em] text-[#cfa775] font-medium mb-1 sm:mb-2">
              Investigasi Paranormal · Panti Asuhan 1987
            </p>

            {/* Bespoke Inline SVG Title Lockup */}
            <svg
              viewBox="0 0 420 96"
              className="title-logo-svg w-[min(78%,410px)] h-auto mb-1.5 sm:mb-2.5 drop-shadow-[0_6px_18px_rgba(0,0,0,0.9)]"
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

            <p className="hidden sm:block text-[11px] sm:text-xs text-[#cfc5b8] leading-snug mb-2.5 sm:mb-4 max-w-md">
              Investigasi horor survival orang pertama 3D di Panti Asuhan Kenanga. Gunakan senter taktis,
              lampu UV, kamera Polaroid, dan detektor EMF sebelum kegelapan menelan kewarasanmu.
            </p>

            {/* Two Game Modes Selector: Pure Game vs Mixed Real-Life/Real-Time */}
            <div className="flex flex-col items-center gap-1 mb-2 sm:mb-2.5 w-full max-w-lg">
              <div className="grid grid-cols-2 gap-1.5 w-full p-1 bg-[#14101a]/92 border border-[#45394f]">
                {(['GAME', 'HYBRID'] as GameMode[]).map((gm) => {
                  const active = hud.gameMode === gm;
                  return (
                    <button
                      key={gm}
                      type="button"
                      onClick={() => engineRef.current?.setGameMode(gm)}
                      className={`px-2.5 py-1.5 text-left cursor-pointer transition-colors border ${
                        active
                          ? gm === 'GAME'
                            ? 'bg-[#362028] border-[#e08b63] text-[#ffebd9]'
                            : 'bg-[#1a2f3b] border-[#6bd4e8] text-[#dffaff]'
                          : 'bg-transparent border-transparent text-[#afa3ba] hover:text-[#ece6dc]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-pixel text-[10px] sm:text-[11px] truncate">
                          {GAME_MODE_META[gm].label}
                        </span>
                        <span className="font-mono-hud text-[9px] opacity-85 shrink-0">
                          {GAME_MODE_META[gm].badge}
                        </span>
                      </div>
                      <p className="text-[9px] sm:text-[10px] opacity-80 leading-tight mt-0.5 line-clamp-1">
                        {gm === 'GAME' ? 'Cerita & seram tulen' : 'Permainan + real-life & masa nyata'}
                      </p>
                    </button>
                  );
                })}
              </div>
              <p className="text-[10px] sm:text-[11px] text-[#c7bdd0] text-center leading-tight">
                {GAME_MODE_META[hud.gameMode].desc}
              </p>
            </div>

            {/* Difficulty / Tutorial Mode Selector */}
            <div className="flex flex-col items-center gap-1 sm:gap-1.5 mb-2.5 sm:mb-4 w-full max-w-lg">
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
                onClick={() => setShowLeaderboard(true)}
                className="flex items-center gap-1.5 px-3 py-1 text-[11px] text-[#a6f2d0] hover:text-white bg-[#122620] hover:bg-[#1a382f] border border-[#5cb58d] cursor-pointer transition-colors"
              >
                <Timer className="w-3.5 h-3.5" />
                Papan Peringkat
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
              Klik/Geser Menoleh · WASD/Joystick · E Periksa · F Senter/UV · C Foto Polaroid · Space Flash UV · J Jurnal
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
        <div
          className="absolute inset-x-0 top-0 z-25 pointer-events-none flex items-start justify-between gap-2 safe-p-hud"
        >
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

            {/* Live Speedrun Timer & Faint Counter */}
            {(settings.speedrunTimer || hud.faintCount > 0) && (
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#2d2536] font-mono-hud text-[10px]">
                {settings.speedrunTimer && (
                  <span className="flex items-center gap-1 text-[#9be8c5]">
                    <Timer className="w-3 h-3" />
                    {formatSpeedrun(hud.elapsedMs)}
                  </span>
                )}
                {hud.faintCount > 0 && (
                  <span className={`font-pixel text-[9px] ${hud.faintCount >= 4 ? 'text-[#ff4d5c] animate-jitter' : 'text-[#f2c46d]'}`}>
                    PINGSAN {hud.faintCount}/{hud.maxFaints}
                  </span>
                )}
              </div>
            )}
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
                {hud.difficulty === 'GHOST'
                  ? 'Ghost'
                  : hud.difficulty === 'EASY'
                    ? 'Mudah'
                    : hud.difficulty === 'NORMAL'
                      ? 'Normal'
                      : hud.difficulty === 'HARD'
                        ? 'Sulit'
                        : 'Nightmare'}
              </span>
              {hud.polaroidScore > 0 && (
                <>
                  <span className="text-[#6d6278]">·</span>
                  <span className="font-mono-hud text-[10px] text-[#87e0b6] whitespace-nowrap">
                    SKOR {hud.polaroidScore}
                  </span>
                </>
              )}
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
              onClick={() => handleChangeSettings({ ...settings, scanlines: !settings.scanlines })}
              className={`flex items-center gap-1 h-9 px-2 border-2 text-[10px] font-pixel cursor-pointer transition-colors ${
                settings.scanlines
                  ? 'bg-[#2a1d36]/92 border-[#b48cff] text-[#efe0ff]'
                  : 'bg-[#15111b]/90 hover:bg-[#261f30] border-[#594b63] text-[#c7d4d9]'
              }`}
              title={settings.scanlines ? 'Matikan Filter CRT (Tampilan Jernih)' : 'Aktifkan Filter CRT Retro'}
              aria-label="Sakelar Filter CRT Scanlines"
              aria-pressed={settings.scanlines}
            >
              <Monitor className={`w-3.5 h-3.5 ${settings.scanlines ? 'text-[#c9a8ff]' : 'text-[#87e0b6]'}`} />
              <span className="hidden sm:inline">CRT</span>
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
              onClick={() => {
                engineRef.current?.setScreen('PAUSED');
                setShowSettings(true);
              }}
              className="w-9 h-9 flex items-center justify-center bg-[#15111b]/90 hover:bg-[#261f30] border-2 border-[#594b63] text-[#ede3d5] cursor-pointer"
              title="Jeda & Pengaturan Grafik"
              aria-label="Jeda dan Pengaturan"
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

      {/* Compact Top-Right Corner Radar Minimap (unobtrusive, tracks player yaw & ghost proximity) */}
      {hud.screen === 'PLAYING' && (() => {
        const isF2 = hud.minimap.floor === 2;
        const minX = isF2 ? 34 : 0;
        const spanX = isF2 ? 18 : 35;
        const spanY = 26;
        const px = ((hud.minimap.px - minX) / spanX) * 86;
        const py = (hud.minimap.py / spanY) * 58;
        const gx = ((hud.minimap.ghostX - minX) / spanX) * 86;
        const gy = (hud.minimap.ghostY / spanY) * 58;
        const angleDeg = (-hud.minimap.yaw * 180) / Math.PI;
        return (
          <div className="absolute top-[58px] right-3 z-20 pointer-events-none hidden sm:flex flex-col items-end gap-0.5" style={{ right: 'max(12px, var(--safe-right))' }}>
            <div className="bg-[#0a0c0c]/88 border border-[#3a3c42] p-1 shadow-md">
              <svg viewBox="0 0 86 58" className="w-[86px] h-[58px] block" aria-hidden="true">
                <rect x="0" y="0" width="86" height="58" fill="#0d1110" />
                <line x1="0" y1="29" x2="86" y2="29" stroke="#1f2c27" strokeWidth="0.6" />
                <line x1="43" y1="0" x2="43" y2="58" stroke="#1f2c27" strokeWidth="0.6" />
                {hud.emfActive && hud.minimap.ghostNear && (
                  <circle
                    cx={Math.max(4, Math.min(82, gx))}
                    cy={Math.max(4, Math.min(54, gy))}
                    r="4.2"
                    fill="#ff2e45"
                    opacity="0.82"
                    className="animate-crimson-pulse"
                  />
                )}
                <g transform={`translate(${Math.max(5, Math.min(81, px))}, ${Math.max(5, Math.min(53, py))}) rotate(${angleDeg})`}>
                  <polygon points="0,-5 3.6,4 0,2 -3.6,4" fill="#87e0b6" stroke="#08120e" strokeWidth="0.6" />
                </g>
              </svg>
            </div>
            <span className="font-mono-hud text-[9px] text-[#9fb3ab] bg-[#0a0c0c]/80 px-1.5 py-0.5 border border-[#2c3330]">
              LT.{hud.minimap.floor}{hud.polaroidScore > 0 ? ` · ${hud.polaroidScore}` : ''}
            </span>
          </div>
        );
      })()}

      {/* Compact Ghost Mode Tutorial Checklist */}
      {hud.screen === 'PLAYING' && hud.difficulty === 'GHOST' && (
        <div className="absolute top-[84px] left-3 z-25 pointer-events-auto max-w-[235px]" style={{ left: 'max(12px, var(--safe-left))' }}>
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
        <div className="md:hidden absolute top-[78px] left-3 z-20 pointer-events-none text-[10px] text-[#d9cfc5] bg-[#0e0b12]/75 px-2 py-0.5 border border-[#3a3042]" style={{ left: 'max(12px, var(--safe-left))' }}>
          {hud.roomName} (Lt.{hud.currentFloor}) · {hud.inSafeZone ? 'ZONA AMAN' : hud.ghostAlert}
        </div>
      )}

      {/* Interaction Context Prompt */}
      {hud.screen === 'PLAYING' && hud.promptLabel && !hud.dialog && (
        <div className="absolute bottom-[24%] left-1/2 -translate-x-1/2 z-20 pointer-events-none">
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
          className={`absolute bottom-4 left-1/2 -translate-x-1/2 z-35 w-[min(92%,520px)] text-left px-4 py-3 border-2 shadow-xl cursor-pointer ${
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
          onTakePolaroid={() => engineRef.current?.takePolaroid()}
          landscapeRotated={stageSize.rotated}
          stageW={stageSize.w}
          stageH={stageSize.h}
        />
      )}

      {/* =================================================================== */}
      {/* PUZZLE MODALS                                                       */}
      {/* =================================================================== */}
      {hud.screen === 'PUZZLE' && hud.activePuzzle && (
        <PuzzleModal
          puzzleId={hud.activePuzzle}
          gameMode={hud.gameMode}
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
        <div
          className="absolute inset-0 z-50 flex items-center justify-center bg-black/78 overflow-y-auto safe-p-screen"
        >
          <div className="w-full max-w-lg max-h-[94%] overflow-y-auto pixel-panel p-4 sm:p-5 flex flex-col gap-2.5 text-center">
            <div>
              <h2 className="font-pixel text-base sm:text-lg text-[#f0cfa0]">GAME DIJEDA</h2>
              <p className="text-[10px] text-[#87d9eb] font-medium mt-0.5">
                {GAME_MODE_META[hud.gameMode].label} ({GAME_MODE_META[hud.gameMode].badge})
              </p>
              <p className="text-[11px] text-[#aba0b5]">
                {hud.roomName} · {hud.solvedPuzzles.length}/{hud.totalPuzzles} Teka-Teki · {hud.cluesFound.length}/{Object.keys(CLUES).length} Bukti · {formatTime(hud.elapsedSeconds)}
              </p>
            </div>
            {/* Switch difficulty on the fly */}
            <div className="flex flex-wrap items-center justify-center gap-1">
              {(['GHOST', 'EASY', 'NORMAL', 'HARD', 'NIGHTMARE'] as DifficultyMode[]).map((mode) => {
                const active = hud.difficulty === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => engineRef.current?.setDifficulty(mode)}
                    className={`px-2 py-1 text-[10px] sm:text-[11px] font-medium border cursor-pointer ${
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
            {/* Primary Resume CTA */}
            <button
              type="button"
              onClick={() => engineRef.current?.resumeGame()}
              className="flex items-center justify-center gap-2 py-2.5 text-xs font-bold pixel-btn bg-[#b87b39] hover:bg-[#cf8e46] border-[#f2c485] text-[#140d08] cursor-pointer"
            >
              <Play className="w-4 h-4" />
              Lanjutkan Permainan
            </button>
            {/* Compact 2-column menu options so everything fits in mobile landscape */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                className="flex items-center justify-center gap-1.5 py-2 px-2 text-[11px] font-medium pixel-btn bg-[#1c2126] hover:bg-[#283138] border-[#5f828a] text-[#e3f4f7] cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5 text-[#87e0b6] shrink-0" />
                <span className="truncate">Pengaturan ({settings.targetFps} FPS)</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.openLayoutEditor()}
                className="flex items-center justify-center gap-1.5 py-2 px-2 text-[11px] font-medium pixel-btn bg-[#241c2b] hover:bg-[#33283d] text-[#f0e6d8] cursor-pointer"
              >
                <Move className="w-3.5 h-3.5 text-[#d9a05b] shrink-0" />
                <span className="truncate">Atur Kontrol</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.openJournal()}
                className="flex items-center justify-center gap-1.5 py-2 px-2 text-[11px] font-medium pixel-btn bg-[#1f1924] hover:bg-[#2d2436] text-[#f0e6d8] cursor-pointer"
              >
                Jurnal Bukti
              </button>
              <button
                type="button"
                onClick={() => setShowAchievements(true)}
                className="flex items-center justify-center gap-1.5 py-2 px-2 text-[11px] font-medium pixel-btn bg-[#292015] hover:bg-[#3d2f1f] border-[#c89a4a] text-[#ffd984] cursor-pointer"
              >
                <Trophy className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Pencapaian</span>
              </button>
              <button
                type="button"
                onClick={handleReplayIntro}
                className="col-span-2 flex items-center justify-center gap-1.5 py-2 px-2 text-[11px] text-[#cfa775] bg-[#1a1521] hover:bg-[#282033] border border-[#4f3e59] cursor-pointer"
              >
                <Film className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Putar Intro</span>
              </button>
            </div>
            {hud.hasCheckpoint && (
              <button
                type="button"
                onClick={() => engineRef.current?.loadCheckpoint()}
                className="flex items-center justify-center gap-2 py-2 text-[11px] font-medium text-[#dcfff0] bg-[#163327] hover:bg-[#1f4737] border border-[#5cb58d] cursor-pointer"
              >
                <Save className="w-3.5 h-3.5 text-[#87e0b6]" />
                Muat Checkpoint ({hud.checkpointLabel ?? 'Lantai 2'})
              </button>
            )}
            {/* Prominent Restart & Main Menu row */}
            <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-[#32293b]">
              <button
                type="button"
                onClick={() => engineRef.current?.startGame()}
                className="flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold text-[#ffd1d6] hover:text-white bg-[#33161d] hover:bg-[#471f29] border-2 border-[#a84252] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restart
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.setScreen('TITLE')}
                className="flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold text-[#f0e4d4] hover:text-white bg-[#1a1521] hover:bg-[#282033] border-2 border-[#594b63] cursor-pointer"
              >
                <Home className="w-3.5 h-3.5 text-[#d9a05b]" />
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* VICTORY MODAL                                                       */}
      {/* =================================================================== */}
      {hud.screen === 'VICTORY' && (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center bg-black/82 overflow-y-auto safe-p-screen"
        >
          <div className="w-full max-w-md pixel-panel-warm p-6 text-center flex flex-col gap-4">
            <p className="text-[11px] tracking-[0.2em] text-[#87e0b6]">KASUS SELESAI</p>
            <h2 className="font-pixel text-xl text-[#ffd984]">ARWAH TERSEGEL</h2>
            <p className="text-xs sm:text-sm text-[#d6ccc0] leading-relaxed">
              Dengan Liontin Perak, Kemenyan Putih, dan Buku Harian Asli, segel elemen berhasil mengikat
              Penjaga Kenanga. Rantai di pintu utama terlepas — fajar akhirnya menyingsing di Panti Asuhan Kenanga.
            </p>
            <div className="grid grid-cols-4 gap-2 py-3 border-y border-[#3e3236] font-mono-hud text-xs">
              <div>
                <div className="text-[#9e918a] text-[10px]">WAKTU</div>
                <div className="text-[#ffd984] font-bold">{formatTime(hud.elapsedSeconds)}</div>
              </div>
              <div>
                <div className="text-[#9e918a] text-[10px]">PUZZLE</div>
                <div className="text-[#87e0b6] font-bold">
                  {hud.solvedPuzzles.length}/{hud.totalPuzzles}
                </div>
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
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => engineRef.current?.startGame()}
                className="flex items-center justify-center gap-2 py-3 font-pixel text-xs bg-[#b87b39] hover:bg-[#cf8e46] border-2 border-[#f5cb90] text-[#140d08] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                BERMAIN KEMBALI
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.setScreen('TITLE')}
                className="flex items-center justify-center gap-2 py-2.5 font-pixel text-[11px] bg-[#1a1521] hover:bg-[#282033] border-2 border-[#594b63] text-[#efe4d4] cursor-pointer"
              >
                <Home className="w-4 h-4 text-[#d9a05b]" />
                KEMBALI KE MENU UTAMA
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* GAME OVER MODAL                                                     */}
      {/* =================================================================== */}
      {hud.screen === 'GAME_OVER' && (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center bg-[#0d0407]/88 overflow-y-auto safe-p-screen"
        >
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
                onClick={() => engineRef.current?.startGame()}
                className="flex items-center justify-center gap-2 py-3 font-pixel text-xs bg-[#a63747] hover:bg-[#c24255] border-2 border-[#ff9ea8] text-[#fff4f5] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {hud.hasCheckpoint ? 'MULAI DARI AWAL' : 'BERMAIN KEMBALI'}
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.setScreen('TITLE')}
                className="flex items-center justify-center gap-2 py-2.5 font-pixel text-[11px] bg-[#1a1521] hover:bg-[#282033] border-2 border-[#594b63] text-[#efe4d4] cursor-pointer"
              >
                <Home className="w-4 h-4 text-[#d9a05b]" />
                KEMBALI KE MENU UTAMA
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
          inGame={hud.screen !== 'TITLE'}
          onRestart={() => {
            setShowSettings(false);
            engineRef.current?.startGame();
          }}
          onMainMenu={() => {
            setShowSettings(false);
            engineRef.current?.setScreen('TITLE');
          }}
        />
      )}

      {/* =================================================================== */}
      {/* 3D VICTORY ENDING STORY CUTSCENE                                    */}
      {/* =================================================================== */}
      {hud.screen === 'VICTORY_3D' && (() => {
        const beats = [
          {
            title: 'BAB I · LINGKARAN CAHAYA TERAKHIR',
            text: 'Ketiga relik — Liontin Perak, Kemenyan Putih, dan Buku Harian Asli — berpijar serentak di atas Altar Bawah Tanah. Cincin segel kuno mengurung arwah Penjaga Kenanga dalam pusaran emas dan biru fajar.',
          },
          {
            title: 'BAB II · JERITAN YANG MEREDA',
            text: 'Badai di luar jendela perlahan berhenti. Bayangan gelap yang selama 39 tahun menghantui lorong panti akhirnya retak, melepaskan gema tangisan anak-anak yang lama terkurung di dalam arsip.',
          },
          {
            title: 'BAB III · KEADILAN UNTUK KENANGA',
            text: 'Sebelum sirna menjadi abu cahaya, wujud asli sang arwah menunduk tenang — bukan lagi monster penuh amarah, melainkan jiwa yang akhirnya mendapat pengakuan atas kebakaran tahun 1987.',
          },
          {
            title: 'EPILOG · FAJAR DI PANTI ASUHAN',
            text: 'Rantai pintu utama terlepas dengan sendirinya. Cahaya matahari pertama menyentuh Serambi Utama, dan kasus Arsip Kenanga akhirnya resmi ditutup selamanya.',
          },
        ];
        const current = beats[Math.min(beats.length - 1, hud.endingBeat)];
        return (
          <div
            className="absolute inset-x-0 bottom-0 z-[56] pt-4 sm:pt-6 bg-gradient-to-t from-[#050809]/96 via-[#050809]/82 to-transparent flex flex-col items-center gap-3 text-center safe-p-bottom"
          >
            <div className="max-w-xl flex flex-col gap-1.5">
              <p className="font-pixel text-[10px] tracking-[0.22em] text-[#87e0b6]">
                {current.title}
              </p>
              <h2 className="font-pixel text-lg sm:text-xl text-[#ffd984]">
                HANTU BERHASIL TERSEGEL
              </h2>
              <p className="text-xs sm:text-sm text-[#e6dfd5] leading-relaxed">
                {current.text}
              </p>
              <div className="flex items-center justify-center gap-4 pt-1 font-mono-hud text-[11px] text-[#c7d9d0]">
                <span>Waktu: {formatSpeedrun(hud.elapsedMs)}</span>
                <span>Pingsan: {hud.faintCount}/{hud.maxFaints}</span>
                <span>Bukti: {hud.cluesFound.length}/{Object.keys(CLUES).length}</span>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {beats.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => engineRef.current?.setEndingBeat(i)}
                  className={`h-1.5 transition-all cursor-pointer ${
                    i === hud.endingBeat ? 'w-7 bg-[#ffd984]' : 'w-2.5 bg-[#5c6466]'
                  }`}
                  aria-label={`Babak ${i + 1}`}
                />
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => engineRef.current?.startGame()}
                className="flex items-center gap-1.5 px-5 py-2.5 font-pixel text-[11px] bg-[#b87b39] hover:bg-[#cf8e46] border-2 border-[#f5cb90] text-[#140d08] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                BERMAIN KEMBALI
              </button>
              <button
                type="button"
                onClick={() => setShowLeaderboard(true)}
                className="flex items-center gap-1.5 px-4 py-2.5 font-pixel text-[11px] bg-[#163327] hover:bg-[#1f4737] border-2 border-[#78d9ab] text-[#dcfff0] cursor-pointer"
              >
                <Timer className="w-3.5 h-3.5" />
                PAPAN PERINGKAT
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.setScreen('TITLE')}
                className="flex items-center gap-1.5 px-4 py-2.5 font-pixel text-[11px] bg-[#1a1521] hover:bg-[#282033] border-2 border-[#594b63] text-[#efe4d4] cursor-pointer"
              >
                <Home className="w-3.5 h-3.5 text-[#d9a05b]" />
                MENU UTAMA
              </button>
            </div>
          </div>
        );
      })()}

      {/* =================================================================== */}
      {/* 3D DEFEAT ENDING STORY CUTSCENE (5x Faints / Zero Sanity)           */}
      {/* =================================================================== */}
      {hud.screen === 'DEFEAT_3D' && (() => {
        const beats = [
          {
            title: 'BAB I · TUBUH YANG TAK LAGI KUAT',
            text: hud.gameOverReason || 'Setelah lima kali jatuh tak sadarkan diri, lantai dingin Panti Asuhan Kenanga terasa seperti dasar jurang tanpa akhir.',
          },
          {
            title: 'BAB II · CAHAYA SENTER PADAM',
            text: 'Baterai terakhir meletup redup. Di atasmu, sosok tinggi Penjaga Kenanga membungkuk perlahan, membuka rahangnya dalam kilatan petir merah.',
          },
          {
            title: 'BAB III · KEWARASAN DIRENGGUT',
            text: 'Butiran cahaya merah dan ungu mulai tertarik keluar dari pandanganmu — seluruh ingatan, keberanian, dan kewarasanmu dihisap ke dalam dada arwah tersebut.',
          },
          {
            title: 'EPILOG · ARSIP BARU DITULIS',
            text: 'Keesokan malamnya, sebuah nama baru muncul di Buku Tamu Serambi Utama. Investigasimu gagal — dan kini giliranmu yang menjaga lorong gelap Arsip Kenanga.',
          },
        ];
        const current = beats[Math.min(beats.length - 1, hud.endingBeat)];
        return (
          <div
            className="absolute inset-x-0 bottom-0 z-[56] pt-4 sm:pt-6 bg-gradient-to-t from-[#0b0204]/98 via-[#0b0204]/86 to-transparent flex flex-col items-center gap-3 text-center safe-p-bottom"
          >
            <div className="max-w-xl flex flex-col gap-1.5">
              <p className="font-pixel text-[10px] tracking-[0.22em] text-[#ff7382]">
                {current.title}
              </p>
              <h2 className="font-pixel text-lg sm:text-xl text-[#ff4d5c]">
                KEWARASAN DIAMBIL ARWAH
              </h2>
              <p className="text-xs sm:text-sm text-[#f0d8db] leading-relaxed">
                {current.text}
              </p>
              <div className="flex items-center justify-center gap-4 pt-1 font-mono-hud text-[11px] text-[#e0b8be]">
                <span>Waktu: {formatSpeedrun(hud.elapsedMs)}</span>
                <span>Pingsan: {hud.faintCount}/{hud.maxFaints}</span>
                <span>Bukti: {hud.cluesFound.length}/{Object.keys(CLUES).length}</span>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {beats.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => engineRef.current?.setEndingBeat(i)}
                  className={`h-1.5 transition-all cursor-pointer ${
                    i === hud.endingBeat ? 'w-7 bg-[#ff4d5c]' : 'w-2.5 bg-[#5c363b]'
                  }`}
                  aria-label={`Babak ${i + 1}`}
                />
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {hud.hasCheckpoint && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.loadCheckpoint()}
                  className="flex items-center gap-1.5 px-4 py-2.5 font-pixel text-[11px] bg-[#1f4d3a] hover:bg-[#2a664d] border-2 border-[#78d9ab] text-[#e6fff4] cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5 text-[#87e0b6]" />
                  CHECKPOINT LT.2
                </button>
              )}
              <button
                type="button"
                onClick={() => engineRef.current?.startGame()}
                className="flex items-center gap-1.5 px-5 py-2.5 font-pixel text-[11px] bg-[#a63747] hover:bg-[#c24255] border-2 border-[#ff9ea8] text-[#fff4f5] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                BERMAIN KEMBALI
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.setScreen('TITLE')}
                className="flex items-center gap-1.5 px-4 py-2.5 font-pixel text-[11px] bg-[#1a1521] hover:bg-[#282033] border-2 border-[#594b63] text-[#efe4d4] cursor-pointer"
              >
                <Home className="w-3.5 h-3.5 text-[#d9a05b]" />
                MENU UTAMA
              </button>
            </div>
          </div>
        );
      })()}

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

      {/* =================================================================== */}
      {/* SPEEDRUN LEADERBOARD MODAL                                          */}
      {/* =================================================================== */}
      {showLeaderboard && (
        <LeaderboardModal onClose={() => setShowLeaderboard(false)} />
      )}
      </div>
    </div>
  );
}
