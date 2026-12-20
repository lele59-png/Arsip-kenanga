import { HorrorAudio } from './audio';
import { drawDoor, drawGhost, drawPlayer, drawProp, drawTile } from './pixelSprites';
import { DEFAULT_SETTINGS, loadSavedSettings } from './settings';
import type {
  DialogMessage,
  DifficultyMode,
  Direction,
  DoorDef,
  FlashlightMode,
  FloatingCallout,
  GameScreen,
  GameSettings,
  GhostEntity,
  HudSnapshot,
  InteractableObj,
  Particle,
  PuzzleId,
  TileType,
  WhisperMessage,
} from './types';
import {
  ARCHIVIST_WAYPOINTS,
  ARCHIVIST_WHISPERS,
  CLUES,
  createInitialDoors,
  createInitialInteractables,
  createInitialMap,
  EVIDENCE_LINKS,
  GHOST_WAYPOINTS,
  ITEMS,
  LOW_SANITY_WHISPERS,
  MAP_H,
  MAP_W,
  ROOMS,
  TILE_SIZE,
} from './worldData';

const BEST_TIME_KEY = 'arsip_kenanga_best_time';
const CHECKPOINT_KEY = 'arsip_kenanga_checkpoint_v1';

interface Floor2Checkpoint {
  savedAt: string;
  difficulty: DifficultyMode;
  elapsedSeconds: number;
  sanity: number;
  battery: number;
  items: Record<string, number>;
  cluesFound: string[];
  deductionsFound: string[];
  solvedPuzzles: PuzzleId[];
  visitedRooms: string[];
  archiveUnlocked: boolean;
  archiveReadIds: string[];
  hintsRemaining: number;
  unlockedDoorIds: string[];
  remainingPropIds: string[];
}

export class ArsipKenangaEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private bufferCanvas: HTMLCanvasElement;
  private bufferCtx: CanvasRenderingContext2D;
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private glitchCanvas: HTMLCanvasElement;
  private glitchCtx: CanvasRenderingContext2D;
  private glitchOutData: ImageData | null = null;
  private reducedMotion = false;

  private audio = new HorrorAudio();
  private rafId: number | null = null;
  private lastTs = 0;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private hudThrottleTimer = 0;

  // Screen & logical pixel sizing
  private pixelScale = 3;
  private viewW = 360;
  private viewH = 210;

  // Game state
  private screen: GameScreen = 'TITLE';
  private difficulty: DifficultyMode = 'GHOST';
  private map: TileType[][] = createInitialMap();
  private doors: DoorDef[] = createInitialDoors();
  private props: InteractableObj[] = createInitialInteractables();
  private time = 0;
  private elapsedSeconds = 0;
  private hitstopTimer = 0;
  private bestTimeSeconds: number | null = null;
  private tutorialFlags = {
    moved: false,
    usedUV: false,
    foundClue: false,
    linkedDeduction: false,
  };
  private hintsRemaining = -1; // -1 = unlimited (Ghost mode)

  // Player
  private player = {
    x: 17.5 * TILE_SIZE,
    y: 13.5 * TILE_SIZE,
    dir: 'up' as Direction,
    angle: -Math.PI / 2,
    walkAnim: 0,
    walkFrame: 0,
    sanity: 100,
    battery: 100,
    stamina: 100,
    flashlight: 'NORMAL' as FlashlightMode,
    emfActive: true,
    emfLevel: 1,
    hitFlash: 0,
    invulnTimer: 0,
    flashCooldown: 0,
    flashBurstAlpha: 0,
    inSafeZone: false,
    roomId: 'foyer',
    roomName: 'Serambi Utama',
  };

  // Investigation progression
  private cluesFound = new Set<string>();
  private deductionsFound = new Set<string>();
  private items: Record<string, number> = {
    pill: 1,
    battery: 1,
  };
  private solvedPuzzles = new Set<PuzzleId>();
  private visitedRooms = new Set<string>(['foyer']);
  private activePuzzle: PuzzleId | null = null;
  private archiveUnlocked = false;
  private archiveReadIds = new Set<string>();
  private currentFloor: 1 | 2 = 1;
  private floorFadeAlpha = 0;

  // Graphics & FPS pacing settings (defaults to 90 FPS locked cap)
  private settings: GameSettings = { ...DEFAULT_SETTINGS };
  private measuredFps = 90;
  private fpsFrameCount = 0;
  private fpsAccumMs = 0;
  private lastRenderTs = 0;

  // Checkpoint & Jumpscare state
  private hasCheckpoint = false;
  private checkpointLabel: string | null = null;
  private checkpointBannerTimer = 0;
  private jumpscareAlpha = 0;
  private corridorScareTimer = 18;

  // UI feedback
  private dialog: DialogMessage | null = null;
  private dialogTimer = 0;
  private whispers: WhisperMessage[] = [];
  private whisperTimer = 5;
  private whisperIdCounter = 1;
  private gameOverReason = '';

  // Camera
  private camX = 17.5 * TILE_SIZE;
  private camY = 13.5 * TILE_SIZE;
  private shakeMag = 0;

  // Ghost entity & hallucination double
  private ghost: GhostEntity = {
    x: 9.5 * TILE_SIZE,
    y: 13.5 * TILE_SIZE,
    vx: 0,
    vy: 0,
    state: 'PATROL',
    stateTimer: 4,
    waypointIdx: 0,
    alpha: 0.72,
    facing: 'right',
    animTime: 0,
    windupRatio: 0,
  };

  private fakeGhost: { active: boolean; x: number; y: number; life: number } = {
    active: false,
    x: 0,
    y: 0,
    life: 0,
  };

  // Second Ghost variant: Pengarsip Tanpa Wajah (random patrol across Lantai 2 corridor & archive)
  private archivist: GhostEntity = {
    x: 42.5 * TILE_SIZE,
    y: 14.5 * TILE_SIZE,
    vx: 0,
    vy: 0,
    state: 'PATROL',
    stateTimer: 3,
    waypointIdx: 0,
    alpha: 0.78,
    facing: 'down',
    animTime: 2.1,
    windupRatio: 0,
    variant: 'archivist',
  };
  private archivistPauseTimer = 0;
  private archivistFear = 0; // 0..1 proximity dread aura
  private archivistStingerCooldown = 0;
  private archivistWhisperCooldown = 2;

  // Dynamic low-battery flashlight flicker state
  private batteryFlickerFactor = 1;
  private batteryFlickerTimer = 0.2;
  private sputterAudioCooldown = 0;

  private particles: Particle[] = [];
  private callouts: FloatingCallout[] = [];
  private calloutIdCounter = 1;
  private uvReveals = new Map<string, number>();

  // Input states
  private keys = new Set<string>();
  private joyVec = { x: 0, y: 0 };
  private touchSprint = false;

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;

    this.bufferCanvas = document.createElement('canvas');
    const bCtx = this.bufferCanvas.getContext('2d', { alpha: false });
    if (!bCtx) throw new Error('Buffer 2D context unavailable');
    this.bufferCtx = bCtx;

    this.lightCanvas = document.createElement('canvas');
    const lCtx = this.lightCanvas.getContext('2d');
    if (!lCtx) throw new Error('Light 2D context unavailable');
    this.lightCtx = lCtx;

    this.glitchCanvas = document.createElement('canvas');
    const gCtx = this.glitchCanvas.getContext('2d', { alpha: false });
    if (!gCtx) throw new Error('Glitch 2D context unavailable');
    this.glitchCtx = gCtx;

    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    this.onHudUpdate = onHudUpdate;

    try {
      const savedBest = localStorage.getItem(BEST_TIME_KEY);
      if (savedBest) this.bestTimeSeconds = Number(savedBest);
    } catch {
      // ignore
    }

    this.settings = loadSavedSettings();
    this.measuredFps = this.settings.targetFps;
    this.refreshCheckpointMeta();

    this.seedDustMotes();
    this.resize();
    this.attachEvents();
    this.emitHud();
  }

  private seedDustMotes(): void {
    this.particles = [];
    // 56 ambient dust motes across Lantai 1
    for (let i = 0; i < 56; i++) {
      this.particles.push({
        x: Math.random() * 36 * TILE_SIZE,
        y: Math.random() * MAP_H * TILE_SIZE,
        vx: (Math.random() - 0.5) * 4.5,
        vy: -1.2 - Math.random() * 2.8,
        life: Math.random() * 10,
        maxLife: 8 + Math.random() * 7,
        size: Math.random() < 0.22 ? 2 : 1,
        color: '#e6d8be',
        kind: 'dust',
      });
    }
    // 32 denser dust motes specifically inside dusty Ruang & Lorong Arsip Lantai 2
    for (let i = 0; i < 32; i++) {
      this.particles.push({
        x: (38 + Math.random() * 9.5) * TILE_SIZE,
        y: (3 + Math.random() * 16.5) * TILE_SIZE,
        vx: (Math.random() - 0.5) * 5,
        vy: -1.4 - Math.random() * 2.4,
        life: Math.random() * 10,
        maxLife: 7 + Math.random() * 6,
        size: Math.random() < 0.28 ? 2 : 1,
        color: i % 3 === 0 ? '#cfe4ea' : '#e6d9c2',
        kind: 'dust',
      });
    }
  }

  private handleResize = (): void => {
    this.resize();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(k)) {
      e.preventDefault();
    }
    if (this.screen === 'TITLE' && (k === 'enter' || k === ' ')) {
      this.startGame();
      return;
    }
    if (k === 'escape') {
      if (this.screen === 'PUZZLE' || this.screen === 'JOURNAL' || this.screen === 'LAYOUT_EDIT') {
        this.resumeGame();
      } else if (this.screen === 'PLAYING') {
        this.setScreen('PAUSED');
      } else if (this.screen === 'PAUSED') {
        this.resumeGame();
      }
      return;
    }
    if (this.screen !== 'PLAYING') return;

    this.keys.add(k);
    if (!e.repeat) {
      if (k === 'e' || k === ' ') this.triggerInteract();
      else if (k === 'f') this.cycleFlashlight();
      else if (k === 'q') this.toggleEmf();
      else if (k === 'j' || k === 'tab') this.openJournal();
      else if (k === 'r') this.useQuickItem();
      else if (k === 'v') this.triggerStunFlash();
      else if (k === 'h') this.requestHint();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.key.toLowerCase());
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.joyVec.x = 0;
    this.joyVec.y = 0;
    this.touchSprint = false;
  };

  private attachEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  public destroy(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
  }

  public applySettings(next: GameSettings): void {
    const scaleChanged = Math.abs(next.renderScale - this.settings.renderScale) > 0.001;
    this.settings = { ...next };
    this.audio.setAmbientPreset(next.ambientPreset);
    if (scaleChanged) {
      this.resize();
    }
    this.lastRenderTs = performance.now();
    this.emitHud();
  }

  public resize(): void {
    const isPortrait = window.innerHeight > window.innerWidth;
    const w = Math.max(320, isPortrait ? window.innerHeight : window.innerWidth);
    const h = Math.max(240, isPortrait ? window.innerWidth : window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;

    // Choose crisp pixel scale adjusted by user Graphics renderScale setting
    const baseScale = w >= 1200 ? 4 : w >= 720 ? 3.5 : 2.6;
    const scaleFactor = Math.max(0.65, Math.min(1.25, this.settings.renderScale));
    this.pixelScale = baseScale / scaleFactor;
    this.viewW = Math.max(180, Math.round(w / this.pixelScale));
    this.viewH = Math.max(135, Math.round(h / this.pixelScale));

    this.bufferCanvas.width = this.viewW;
    this.bufferCanvas.height = this.viewH;
    this.lightCanvas.width = this.viewW;
    this.lightCanvas.height = this.viewH;
    this.glitchCanvas.width = this.viewW;
    this.glitchCanvas.height = this.viewH;
    this.glitchOutData = this.glitchCtx.createImageData(this.viewW, this.viewH);

    this.ctx.imageSmoothingEnabled = false;
    this.bufferCtx.imageSmoothingEnabled = false;
    this.lightCtx.imageSmoothingEnabled = false;
    this.glitchCtx.imageSmoothingEnabled = false;
  }

  public start(): void {
    const startNow = performance.now();
    this.lastTs = startNow;
    this.lastRenderTs = startNow;

    const tick = (ts: number) => {
      const targetIntervalMs = 1000 / Math.max(30, this.settings.targetFps);
      const elapsedSinceRender = ts - this.lastRenderTs;

      // Keep frame pacing stable right around targetFps (default 90 FPS).
      // 1.5ms tolerance prevents micro-jitter from halving frame rate on 90/120Hz panels.
      if (elapsedSinceRender >= targetIntervalMs - 1.5) {
        const rawDt = (ts - this.lastTs) / 1000;
        this.lastTs = ts;
        this.lastRenderTs = ts - Math.min(targetIntervalMs, elapsedSinceRender % targetIntervalMs);
        const dt = Math.min(Math.max(rawDt, 0), 0.05);

        this.update(dt);
        this.render();

        this.fpsFrameCount++;
        this.fpsAccumMs += elapsedSinceRender;
        if (this.fpsAccumMs >= 500) {
          this.measuredFps = Math.min(
            this.settings.targetFps,
            Math.max(1, Math.round((this.fpsFrameCount * 1000) / this.fpsAccumMs)),
          );
          this.fpsFrameCount = 0;
          this.fpsAccumMs = 0;
          if (this.settings.showFps || this.screen === 'PAUSED' || this.screen === 'TITLE') {
            this.emitHud();
          }
        }
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  // === PUBLIC CONTROLS API (Called by UI / Touch Controls) ===

  public setJoystick(x: number, y: number): void {
    const mag = Math.hypot(x, y);
    if (mag > 1) {
      this.joyVec.x = x / mag;
      this.joyVec.y = y / mag;
    } else {
      this.joyVec.x = x;
      this.joyVec.y = y;
    }
  }

  public setTouchSprint(active: boolean): void {
    this.touchSprint = active;
  }

  public setDifficulty(mode: DifficultyMode): void {
    this.audio.unlock();
    this.audio.playClick(mode === 'GHOST' ? 680 : mode === 'EASY' ? 540 : 400);
    this.difficulty = mode;
    if (mode === 'GHOST') {
      this.player.sanity = 100;
      this.player.battery = 100;
      this.ghost.state = 'PATROL';
      this.fakeGhost.active = false;
      this.hintsRemaining = -1;
    } else if (this.hintsRemaining < 0) {
      this.hintsRemaining = mode === 'EASY' ? 5 : 2;
    } else if (mode === 'NORMAL' && this.hintsRemaining > 2) {
      this.hintsRemaining = 2;
    }
    this.emitHud();
  }

  public startGame(overrideDifficulty?: DifficultyMode): void {
    if (overrideDifficulty) this.difficulty = overrideDifficulty;
    this.audio.unlock();
    this.audio.playBellToll();
    this.resetWorld();
    this.screen = 'PLAYING';
    if (this.difficulty === 'GHOST') {
      this.showDialog(
        'Mode Ghost · Tutorial',
        'Mode jelajah aman aktif: Arwah tidak akan menyerang, Saniti & Baterai tak terbatas. Ikuti panah emas & daftar tutorial di layar!',
        'sanity',
        6.5,
      );
    } else if (this.difficulty === 'EASY') {
      this.showDialog(
        'Mode Mudah',
        'Bekal ekstra tersedia dan pergerakan arwah lebih lambat. Gunakan senter UV [F] dan pantau EMF [Q] untuk memecahkan kasus.',
        'clue',
        6,
      );
    } else {
      this.showDialog(
        'Investigator',
        'Aku tiba di Panti Asuhan Kenanga. Pintu utama terkunci rantai. Periksa Buku Tamu, gunakan senter UV [F] untuk membaca jejak tersembunyi, dan pantau EMF [Q].',
        'clue',
        6.5,
      );
    }
    this.emitHud();
  }

  private refreshCheckpointMeta(): void {
    try {
      const raw = localStorage.getItem(CHECKPOINT_KEY);
      if (!raw) {
        this.hasCheckpoint = false;
        this.checkpointLabel = null;
        return;
      }
      const data = JSON.parse(raw) as Partial<Floor2Checkpoint>;
      if (typeof data.elapsedSeconds === 'number' && data.savedAt) {
        const modeTxt =
          data.difficulty === 'GHOST' ? 'Ghost' : data.difficulty === 'EASY' ? 'Mudah' : 'Normal';
        this.hasCheckpoint = true;
        this.checkpointLabel = `Lt. 2 · ${modeTxt} · ${data.savedAt}`;
      } else {
        this.hasCheckpoint = false;
        this.checkpointLabel = null;
      }
    } catch {
      this.hasCheckpoint = false;
      this.checkpointLabel = null;
    }
  }

  private saveFloor2Checkpoint(): void {
    try {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const cp: Floor2Checkpoint = {
        savedAt: `${hh}:${mm}`,
        difficulty: this.difficulty,
        elapsedSeconds: Math.floor(this.elapsedSeconds),
        sanity: Math.max(55, Math.round(this.player.sanity)),
        battery: Math.max(50, Math.round(this.player.battery)),
        items: { ...this.items },
        cluesFound: Array.from(this.cluesFound),
        deductionsFound: Array.from(this.deductionsFound),
        solvedPuzzles: Array.from(this.solvedPuzzles),
        visitedRooms: Array.from(this.visitedRooms),
        archiveUnlocked: this.archiveUnlocked,
        archiveReadIds: Array.from(this.archiveReadIds),
        hintsRemaining: this.hintsRemaining,
        unlockedDoorIds: this.doors.filter((d) => !d.locked).map((d) => d.id),
        remainingPropIds: this.props.map((p) => p.id),
      };
      localStorage.setItem(CHECKPOINT_KEY, JSON.stringify(cp));
      this.checkpointBannerTimer = 3.6;
      this.refreshCheckpointMeta();
      this.audio.playHintChime();
      this.spawnCallout(this.player.x, this.player.y - 28, 'CHECKPOINT TERSIMPAN', '#87e0b6');
    } catch {
      // ignore storage quota errors
    }
  }

  public loadCheckpoint(): boolean {
    try {
      const raw = localStorage.getItem(CHECKPOINT_KEY);
      if (!raw) return false;
      const cp = JSON.parse(raw) as Floor2Checkpoint;
      this.audio.unlock();
      this.difficulty = cp.difficulty;
      this.resetWorld();

      this.elapsedSeconds = cp.elapsedSeconds ?? 0;
      this.cluesFound = new Set(cp.cluesFound ?? []);
      this.deductionsFound = new Set(cp.deductionsFound ?? []);
      this.solvedPuzzles = new Set(cp.solvedPuzzles ?? []);
      this.visitedRooms = new Set([...(cp.visitedRooms ?? []), 'hall_f2']);
      this.archiveUnlocked = Boolean(cp.archiveUnlocked);
      this.archiveReadIds = new Set(cp.archiveReadIds ?? []);
      this.items = { ...(cp.items ?? { pill: 1, battery: 1 }) };
      this.hintsRemaining =
        typeof cp.hintsRemaining === 'number'
          ? cp.hintsRemaining
          : this.difficulty === 'GHOST'
            ? -1
            : this.difficulty === 'EASY'
              ? 5
              : 2;

      const unlockedSet = new Set(cp.unlockedDoorIds ?? []);
      for (const d of this.doors) {
        if (unlockedSet.has(d.id)) d.locked = false;
      }
      if (Array.isArray(cp.remainingPropIds) && cp.remainingPropIds.length > 0) {
        const keep = new Set(cp.remainingPropIds);
        this.props = this.props.filter((p) => keep.has(p.id) || p.kind === 'stairs_up' || p.kind === 'stairs_down');
      }

      // Restore player cleanly on Lorong Arsip Lantai 2 landing
      this.currentFloor = 2;
      this.floorFadeAlpha = 0.9;
      this.player.x = 42.5 * TILE_SIZE;
      this.player.y = 17.0 * TILE_SIZE;
      this.player.dir = 'up';
      this.player.angle = -Math.PI / 2;
      this.player.sanity = Math.max(55, Math.min(100, cp.sanity ?? 75));
      this.player.battery = Math.max(50, Math.min(100, cp.battery ?? 75));
      this.player.invulnTimer = 2.5;
      this.player.roomId = 'hall_f2';
      this.player.roomName = 'Lorong Arsip Lantai 2';
      this.camX = this.player.x;
      this.camY = this.player.y;

      // Place Archivist safely away on north wing on respawn
      this.archivist.x = 42.5 * TILE_SIZE;
      this.archivist.y = 8.5 * TILE_SIZE;
      this.archivist.state = 'PATROL';
      this.archivistFear = 0;
      this.jumpscareAlpha = 0;
      this.corridorScareTimer = 20;

      this.screen = 'PLAYING';
      this.audio.playHintChime();
      this.showDialog(
        'Checkpoint Lantai 2',
        `Progres dipulihkan (${cp.savedAt}). Kau kembali di Lorong Arsip Lantai 2 dengan seluruh bukti & relik tersimpan.`,
        'sanity',
        5.5,
      );
      this.emitHud();
      return true;
    } catch {
      return false;
    }
  }

  public clearCheckpoint(): void {
    try {
      localStorage.removeItem(CHECKPOINT_KEY);
    } catch {
      // ignore
    }
    this.hasCheckpoint = false;
    this.checkpointLabel = null;
  }

  private resetWorld(): void {
    this.map = createInitialMap();
    this.doors = createInitialDoors();
    this.props = createInitialInteractables();
    this.cluesFound.clear();
    this.deductionsFound.clear();
    this.solvedPuzzles.clear();
    this.visitedRooms = new Set(['foyer']);
    this.archiveUnlocked = false;
    this.archiveReadIds.clear();
    this.currentFloor = 1;
    this.floorFadeAlpha = 0;
    this.items =
      this.difficulty === 'GHOST'
        ? { pill: 3, battery: 3 }
        : this.difficulty === 'EASY'
          ? { pill: 2, battery: 2 }
          : { pill: 1, battery: 1 };
    this.tutorialFlags = {
      moved: false,
      usedUV: false,
      foundClue: false,
      linkedDeduction: false,
    };
    this.hintsRemaining = this.difficulty === 'GHOST' ? -1 : this.difficulty === 'EASY' ? 5 : 2;
    this.activePuzzle = null;
    this.elapsedSeconds = 0;
    this.whispers = [];
    this.whisperTimer = 6;
    this.uvReveals.clear();
    this.callouts = [];
    this.gameOverReason = '';
    this.dialog = null;
    this.shakeMag = 0;
    this.hitstopTimer = 0;
    this.jumpscareAlpha = 0;
    this.corridorScareTimer = 18;

    this.player = {
      x: 17.5 * TILE_SIZE,
      y: 13.5 * TILE_SIZE,
      dir: 'up',
      angle: -Math.PI / 2,
      walkAnim: 0,
      walkFrame: 0,
      sanity: 100,
      battery: 100,
      stamina: 100,
      flashlight: 'NORMAL',
      emfActive: true,
      emfLevel: 1,
      hitFlash: 0,
      invulnTimer: 0,
      flashCooldown: 0,
      flashBurstAlpha: 0,
      inSafeZone: false,
      roomId: 'foyer',
      roomName: 'Serambi Utama',
    };

    this.camX = this.player.x;
    this.camY = this.player.y;

    this.ghost = {
      x: 9.5 * TILE_SIZE,
      y: 13.5 * TILE_SIZE,
      vx: 0,
      vy: 0,
      state: 'PATROL',
      stateTimer: 5,
      waypointIdx: 0,
      alpha: 0.72,
      facing: 'right',
      animTime: 0,
      windupRatio: 0,
    };
    this.fakeGhost.active = false;
    this.archivist = {
      x: 42.5 * TILE_SIZE,
      y: 14.5 * TILE_SIZE,
      vx: 0,
      vy: 0,
      state: 'PATROL',
      stateTimer: 3,
      waypointIdx: Math.floor(Math.random() * ARCHIVIST_WAYPOINTS.length),
      alpha: 0.78,
      facing: 'down',
      animTime: 2.1,
      windupRatio: 0,
      variant: 'archivist',
    };
    this.archivistPauseTimer = 0;
    this.archivistFear = 0;
    this.archivistStingerCooldown = 0;
    this.archivistWhisperCooldown = 2;
    this.batteryFlickerFactor = 1;
    this.batteryFlickerTimer = 0.2;
    this.sputterAudioCooldown = 0;
    this.keys.clear();
    this.joyVec.x = 0;
    this.joyVec.y = 0;
    this.touchSprint = false;
  }

  public setScreen(next: GameScreen): void {
    this.audio.unlock();
    this.screen = next;
    this.keys.clear();
    this.touchSprint = false;
    this.emitHud();
  }

  public resumeGame(): void {
    this.audio.unlock();
    this.audio.playClick(540);
    this.activePuzzle = null;
    this.screen = 'PLAYING';
    this.emitHud();
  }

  public openJournal(): void {
    if (this.screen !== 'PLAYING' && this.screen !== 'PAUSED') return;
    this.audio.unlock();
    this.audio.playClick(460);
    this.screen = 'JOURNAL';
    this.emitHud();
  }

  public openLayoutEditor(): void {
    this.audio.unlock();
    this.audio.playClick(520);
    this.screen = 'LAYOUT_EDIT';
    this.emitHud();
  }

  public toggleMute(): void {
    this.audio.toggleMute();
    this.emitHud();
  }

  public cycleFlashlight(): void {
    if (this.screen !== 'PLAYING') return;
    this.audio.unlock();
    if (this.player.battery <= 0.5 && this.player.flashlight === 'OFF') {
      this.showDialog('Senter', 'Daya baterai habis! Gunakan Baterai Cadangan [R] atau cari di ruangan.', 'danger', 3.5);
      this.audio.playClick(200);
      return;
    }
    if (this.player.flashlight === 'OFF') this.player.flashlight = 'NORMAL';
    else if (this.player.flashlight === 'NORMAL') this.player.flashlight = 'UV';
    else this.player.flashlight = 'OFF';
    this.audio.playFlashlight(this.player.flashlight);
    this.emitHud();
  }

  public toggleEmf(): void {
    if (this.screen !== 'PLAYING') return;
    this.audio.unlock();
    this.player.emfActive = !this.player.emfActive;
    this.audio.playClick(this.player.emfActive ? 780 : 340);
    this.spawnCallout(
      this.player.x,
      this.player.y - 16,
      this.player.emfActive ? 'EMF AKTIF' : 'EMF MATI',
      this.player.emfActive ? '#7be3b0' : '#8a8594',
    );
    this.emitHud();
  }

  public triggerStunFlash(): void {
    if (this.screen !== 'PLAYING') return;
    this.audio.unlock();
    if (this.player.flashCooldown > 0) {
      this.audio.playClick(220);
      return;
    }
    if (this.player.battery < 16) {
      this.showDialog('Flash UV', 'Daya baterai tidak cukup (butuh minimal 16%).', 'danger', 3);
      this.audio.playClick(200);
      return;
    }
    if (this.difficulty !== 'GHOST') {
      this.player.battery = Math.max(0, this.player.battery - (this.difficulty === 'EASY' ? 11 : 18));
    }
    this.player.flashCooldown = this.difficulty === 'GHOST' ? 3.0 : this.difficulty === 'EASY' ? 4.8 : 6.5;
    this.player.flashBurstAlpha = 1.0;
    this.audio.playStunFlash();
    this.shakeMag = Math.max(this.shakeMag, 4.5);

    // Burst sparks around player
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 28 + Math.random() * 65;
      this.particles.push({
        x: this.player.x,
        y: this.player.y - 4,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.2,
        size: 2,
        color: i % 2 === 0 ? '#f0e6ff' : '#b284ff',
        kind: 'spark',
      });
    }

    // Dismiss hallucination ghost
    if (this.fakeGhost.active) {
      this.fakeGhost.active = false;
      this.spawnCallout(this.fakeGhost.x, this.fakeGhost.y - 10, 'HALUSINASI!', '#c7a4ff');
    }

    // Check if real ghost or Lantai 2 Archivist is within flash radius (110 px)
    const dist = Math.hypot(this.ghost.x - this.player.x, this.ghost.y - this.player.y);
    const archDist =
      this.currentFloor === 2
        ? Math.hypot(this.archivist.x - this.player.x, this.archivist.y - this.player.y)
        : 999;

    if (dist < 110) {
      this.ghost.state = 'STUNNED';
      this.ghost.stateTimer = this.difficulty === 'EASY' ? 6.4 : 4.6;
      this.hitstopTimer = 0.065;
      this.player.sanity = Math.min(100, this.player.sanity + 6);
      this.spawnCallout(this.ghost.x, this.ghost.y - 18, 'TERKEJUT!', '#e7d6ff');
      this.showDialog('Flash UV', 'Kilatan ultraviolet memukul mundur Penjaga Kenanga! Cepat cari perlindungan.', 'uv', 3.5);
    } else if (archDist < 115) {
      this.archivist.state = 'STUNNED';
      this.archivist.stateTimer = this.difficulty === 'EASY' ? 6.8 : 5.0;
      this.archivistFear = 0.1;
      const dx = this.archivist.x - this.player.x;
      const dy = this.archivist.y - this.player.y;
      const d = Math.hypot(dx, dy) || 1;
      this.archivist.x = Math.max(38.5 * TILE_SIZE, Math.min(46.8 * TILE_SIZE, this.archivist.x + (dx / d) * 34));
      this.archivist.y = Math.max(4 * TILE_SIZE, Math.min(18 * TILE_SIZE, this.archivist.y + (dy / d) * 34));
      this.hitstopTimer = 0.065;
      this.player.sanity = Math.min(100, this.player.sanity + 6);
      this.spawnCallout(this.archivist.x, this.archivist.y - 20, 'TERUSIR!', '#8ceeff');
      this.showDialog('Flash UV', 'Cahaya ungu membubarkan kabut tinta Pengarsip Tanpa Wajah!', 'uv', 3.5);
    } else {
      this.spawnCallout(this.player.x, this.player.y - 18, 'FLASH!', '#d6b8ff');
    }
    this.emitHud();
  }

  public playStoryChime(): void {
    this.audio.playStoryChime();
  }

  public useQuickItem(): void {
    if (this.screen !== 'PLAYING' && this.screen !== 'JOURNAL') return;
    this.audio.unlock();
    // Smart selection: prioritize battery if battery < 35 and player has battery, else pill if sanity < 85
    if (this.player.battery < 35 && (this.items.battery ?? 0) > 0) {
      this.consumeItem('battery');
    } else if (this.player.sanity < 92 && (this.items.pill ?? 0) > 0) {
      this.consumeItem('pill');
    } else if ((this.items.battery ?? 0) > 0 && this.player.battery < 85) {
      this.consumeItem('battery');
    } else if ((this.items.pill ?? 0) > 0) {
      this.consumeItem('pill');
    } else if ((this.items.battery ?? 0) > 0) {
      this.consumeItem('battery');
    } else {
      this.showDialog('Tas', 'Tidak ada Pil Penenang atau Baterai Cadangan tersisa.', 'normal', 2.5);
      this.audio.playClick(220);
    }
  }

  public consumeItem(itemId: 'pill' | 'battery'): void {
    if ((this.items[itemId] ?? 0) <= 0) return;
    this.audio.unlock();
    this.items[itemId] -= 1;
    if (this.items[itemId] <= 0) delete this.items[itemId];

    if (itemId === 'pill') {
      this.player.sanity = Math.min(100, this.player.sanity + 42);
      this.audio.playHeal();
      this.spawnCallout(this.player.x, this.player.y - 16, '+42 SANITI', '#6be0ad');
      this.showDialog('Pil Penenang', 'Detak jantungmu melambat. Pandangan kembali jernih.', 'sanity', 3);
    } else {
      this.player.battery = Math.min(100, this.player.battery + 55);
      if (this.player.flashlight === 'OFF') this.player.flashlight = 'NORMAL';
      this.audio.playClueFound();
      this.spawnCallout(this.player.x, this.player.y - 16, '+55% BATERAI', '#ffd984');
      this.showDialog('Baterai Cadangan', 'Daya senter dan lampu UV kembali penuh.', 'normal', 3);
    }
    this.emitHud();
  }

  public tryLinkClues(clueA: string, clueB: string): { ok: boolean; title?: string; insight?: string } {
    this.audio.unlock();
    const match = EVIDENCE_LINKS.find(
      (link) =>
        (link.clueA === clueA && link.clueB === clueB) ||
        (link.clueA === clueB && link.clueB === clueA),
    );
    if (!match) {
      this.audio.playClick(210);
      return { ok: false };
    }
    if (this.deductionsFound.has(match.id)) {
      return { ok: true, title: match.title, insight: match.insight };
    }
    this.deductionsFound.add(match.id);
    this.player.sanity = Math.min(100, this.player.sanity + 8);
    this.audio.playDeduction();
    this.spawnCallout(this.player.x, this.player.y - 18, 'DEDUKSI BARU!', '#ffd984');
    this.emitHud();
    return { ok: true, title: match.title, insight: match.insight };
  }

  public completePuzzle(puzzleId: PuzzleId): void {
    if (this.solvedPuzzles.has(puzzleId)) {
      this.resumeGame();
      return;
    }
    this.solvedPuzzles.add(puzzleId);
    this.activePuzzle = null;
    this.screen = 'PLAYING';
    this.audio.playDeduction();
    this.player.sanity = Math.min(100, this.player.sanity + 12);
    if (this.difficulty === 'EASY' && this.hintsRemaining >= 0) {
      this.hintsRemaining = Math.min(7, this.hintsRemaining + 1);
    }
    this.shakeMag = 3;

    if (puzzleId === 'clock') {
      this.items.key_music = (this.items.key_music ?? 0) + 1;
      this.cluesFound.add('pesan_jam');
      this.showDialog(
        'Jam Bandul Antik',
        'Terdengar bunyi klik nyaring! Rongga jam terbuka: kau menemukan Kunci Ruang Musik dan catatan angka kedua brankas (7).',
        'clue',
        6.5,
      );
      this.spawnCallout(this.player.x, this.player.y - 18, '+KUNCI MUSIK', '#ffd984');
    } else if (puzzleId === 'piano') {
      this.items.fuse = (this.items.fuse ?? 0) + 1;
      this.items.relic_locket = (this.items.relic_locket ?? 0) + 1;
      this.showDialog(
        'Piano Antik',
        'Kompartemen bawah tuts terbuka perlahan! Kau memperoleh Sikring Listrik 9V dan Relik 1/3: Liontin Perak.',
        'clue',
        6.5,
      );
      this.spawnCallout(this.player.x, this.player.y - 18, '+LIONTIN & SIKRING', '#ffd984');
    } else if (puzzleId === 'breaker') {
      this.ghost.state = 'STUNNED';
      this.ghost.stateTimer = 5;
      this.showDialog(
        'Panel Listrik 9V',
        'Arus 9 Volt stabil! Lampu lorong sedikit menyala dan segel elektronik Ruang Bawah Tanah terbuka.',
        'clue',
        6,
      );
      this.spawnCallout(this.player.x, this.player.y - 18, 'LISTRIK 9V AKTIF', '#6be0ad');
    } else if (puzzleId === 'safe') {
      this.items.key_basement = (this.items.key_basement ?? 0) + 1;
      this.items.relic_incense = (this.items.relic_incense ?? 0) + 1;
      this.items.pill = (this.items.pill ?? 0) + 1;
      this.showDialog(
        'Brankas Kepala Panti',
        'Pintu besi terbuka! Kau mendapatkan Kunci Bawah Tanah, Relik 2/3: Kemenyan Putih, dan 1 Pil Penenang.',
        'clue',
        6.5,
      );
      this.spawnCallout(this.player.x, this.player.y - 18, '+KUNCI BAWAH TANAH', '#ffd984');
    } else if (puzzleId === 'archive_lock') {
      this.archiveUnlocked = true;
      this.player.sanity = Math.min(100, this.player.sanity + 15);
      this.items.pill = (this.items.pill ?? 0) + 1;
      this.audio.playStampThud();
      this.audio.playPaperSinge();
      window.setTimeout(() => this.audio.playPenScratch(), 240);
      this.showDialog(
        'Lemari Arsip Terbuka',
        'Gembok 1207 terlepas! 5 bundel Catatan Harian Arsip kini bisa dibaca di Jurnal [J] → tab Catatan Arsip (+15 Saniti & 1 Pil).',
        'clue',
        7,
      );
      this.spawnCallout(this.player.x, this.player.y - 18, 'ARSIP TERBUKA!', '#ffd984');
    } else if (puzzleId === 'ritual') {
      // VICTORY!
      this.audio.playBellToll();
      if (this.bestTimeSeconds === null || this.elapsedSeconds < this.bestTimeSeconds) {
        this.bestTimeSeconds = Math.floor(this.elapsedSeconds);
        try {
          localStorage.setItem(BEST_TIME_KEY, String(this.bestTimeSeconds));
        } catch {
          // ignore
        }
      }
      this.clearCheckpoint();
      this.screen = 'VICTORY';
    }

    this.emitHud();
  }

  public triggerInteract(): void {
    if (this.screen !== 'PLAYING') return;
    this.audio.unlock();

    // 1. Check nearby locked door first
    const door = this.findNearbyDoor();
    if (door) {
      const hasItem = !door.requiredItem || (this.items[door.requiredItem] ?? 0) > 0;
      const hasPuzzle = !door.requiredPuzzle || this.solvedPuzzles.has(door.requiredPuzzle);
      if (hasItem && hasPuzzle) {
        // Unlock matching twin doors (basement double door)
        const groupPrefix = door.id.startsWith('door_basement') ? 'door_basement' : door.id;
        this.doors.forEach((d) => {
          if (d.id.startsWith(groupPrefix)) {
            d.locked = false;
            this.map[d.ty][d.tx] = 8;
          }
        });
        this.audio.playDoorUnlock();
        this.spawnCallout(door.tx * TILE_SIZE + 8, door.ty * TILE_SIZE, 'TERBUKA!', '#6be0ad');
        this.showDialog(door.label, 'Kunci berputar dengan berat. Pintu akhirnya terbuka.', 'clue', 4);
      } else {
        this.audio.playClick(200);
        this.showDialog(door.label, door.roomHint, 'danger', 4.5);
      }
      this.emitHud();
      return;
    }

    // 2. Check nearby interactable prop
    const target = this.findNearbyProp();
    if (!target) {
      this.audio.playClick(300);
      return;
    }

    // Staircase floor transitions (Lantai 1 <-> Lorong & Ruang Arsip Lantai 2)
    if (target.kind === 'stairs_up') {
      this.audio.playDoorCreak();
      this.floorFadeAlpha = 1.0;
      this.currentFloor = 2;
      this.player.x = 42.5 * TILE_SIZE;
      this.player.y = 17.0 * TILE_SIZE;
      this.player.dir = 'up';
      this.player.angle = -Math.PI / 2;
      this.camX = this.player.x;
      this.camY = this.player.y;
      this.visitedRooms.add('hall_f2');
      // Place Archivist safely away on north end when player arrives
      if (Math.hypot(this.archivist.x - this.player.x, this.archivist.y - this.player.y) < 60) {
        this.archivist.x = 42.5 * TILE_SIZE;
        this.archivist.y = 8.5 * TILE_SIZE;
      }
      this.showDialog(
        'Lorong Arsip Lantai 2',
        'Udara membeku dan debu melayang pekat. Sosok tanpa wajah berkeliaran di lorong ini — susuri ke utara menuju Ruang Arsip.',
        'danger',
        5.8,
      );
      this.spawnCallout(this.player.x, this.player.y - 16, 'LANTAI 2', '#9eeaff');
      this.saveFloor2Checkpoint();
      this.emitHud();
      return;
    }
    if (target.kind === 'stairs_down') {
      this.audio.playDoorCreak();
      this.floorFadeAlpha = 1.0;
      this.currentFloor = 1;
      this.player.x = 2.3 * TILE_SIZE;
      this.player.y = 8.4 * TILE_SIZE;
      this.player.dir = 'right';
      this.player.angle = 0;
      this.camX = this.player.x;
      this.camY = this.player.y;
      this.showDialog('Perpustakaan & Arsip', 'Kau kembali menuruni tangga kayu menuju Lantai 1.', 'normal', 3.5);
      this.spawnCallout(this.player.x, this.player.y - 16, 'LANTAI 1', '#d9cfc5');
      this.emitHud();
      return;
    }

    // Pickup item
    if (target.itemId) {
      const def = ITEMS[target.itemId];
      this.items[target.itemId] = (this.items[target.itemId] ?? 0) + 1;
      if (target.oneShot) target.activated = true;
      this.audio.playClueFound();
      this.spawnCallout(target.tx * TILE_SIZE + 8, target.ty * TILE_SIZE, `+${def?.name ?? target.itemId}`, '#ffd984');
      this.showDialog(target.label, target.examineText ?? `Kau memperoleh ${def?.name}.`, 'clue', 4.5);
      this.emitHud();
      return;
    }

    // Discover clue
    if (target.clueId && !this.cluesFound.has(target.clueId)) {
      const clue = CLUES[target.clueId];
      this.cluesFound.add(target.clueId);
      this.audio.playClueFound();
      this.player.sanity = Math.min(100, this.player.sanity + 4);
      this.spawnCallout(target.tx * TILE_SIZE + 8, target.ty * TILE_SIZE, 'BUKTI BARU!', '#b88cff');
      this.showDialog(
        clue.title,
        `${target.examineText ?? clue.summary} — Tercatat di Jurnal [J].`,
        target.requiresUV ? 'uv' : 'clue',
        5.5,
      );
      this.emitHud();
      return;
    }

    // Open puzzle
    if (target.puzzleId) {
      if (this.solvedPuzzles.has(target.puzzleId)) {
        this.showDialog(target.label, 'Teka-teki ini sudah selesai.', 'normal', 2.5);
        this.audio.playClick(450);
        return;
      }
      if (target.puzzleId === 'breaker' && (this.items.fuse ?? 0) <= 0) {
        this.audio.playClick(200);
        this.showDialog(
          'Panel Listrik 9V',
          'Sikring utama hilang! Cari Sikring Listrik di kompartemen Piano Antik (Ruang Musik).',
          'danger',
          4.5,
        );
        return;
      }
      if (target.puzzleId === 'ritual') {
        const hasAllRelics =
          (this.items.relic_locket ?? 0) > 0 &&
          (this.items.relic_incense ?? 0) > 0 &&
          (this.items.relic_diary ?? 0) > 0;
        if (!hasAllRelics) {
          this.audio.playClick(200);
          const count =
            ((this.items.relic_locket ?? 0) > 0 ? 1 : 0) +
            ((this.items.relic_incense ?? 0) > 0 ? 1 : 0) +
            ((this.items.relic_diary ?? 0) > 0 ? 1 : 0);
          this.showDialog(
            'Altar Pengusiran',
            `Tiga relik diperlukan (${count}/3). Kumpulkan Liontin Perak (Ruang Musik), Kemenyan Putih (Brankas Arsip), dan Buku Harian Asli (Bawah Tanah).`,
            'danger',
            5.5,
          );
          return;
        }
      }
      this.audio.playClick(580);
      this.activePuzzle = target.puzzleId;
      this.screen = 'PUZZLE';
      this.emitHud();
      return;
    }

    // Flavor examine text (sanity-sensitive!)
    const useLow = this.player.sanity < 42 && target.lowSanityText;
    this.audio.playClick(useLow ? 260 : 420);
    if (useLow) {
      this.player.sanity = Math.max(0, this.player.sanity - 3);
      this.showDialog(target.label, target.lowSanityText!, 'sanity', 4);
    } else if (target.examineText) {
      this.showDialog(target.label, target.examineText, target.safeZone ? 'sanity' : 'normal', 4);
    }
    this.emitHud();
  }

  public dismissDialog(): void {
    this.dialog = null;
    this.emitHud();
  }

  public playPianoNote(freq: number): void {
    this.audio.playPianoNote(freq);
  }

  public playUiClick(pitch = 620): void {
    this.audio.playClick(pitch);
  }

  public playPageFlip(): void {
    this.audio.playPageFlip();
  }

  public playStampThud(): void {
    this.audio.playStampThud();
  }

  public playPenScratch(): void {
    this.audio.playPenScratch();
  }

  public playPaperSinge(): void {
    this.audio.playPaperSinge();
  }

  public playEvp(trackId: string): void {
    this.audio.unlock();
    // Synthesize procedural EVP ghostly frequency chime
    const freqs = trackId === 'evp_4' ? [523, 659, 783, 1046] : trackId === 'evp_3' ? [220, 277, 330, 440] : [440, 523, 392, 330];
    freqs.forEach((f, idx) => {
      window.setTimeout(() => {
        this.audio.playPianoNote(f);
      }, idx * 180);
    });
    this.audio.playWhisper();
  }

  public stopAudio(): void {
    // Audio stops naturally via timeout or mute
  }

  public markArchiveRead(entryId: string): void {
    if (!this.archiveUnlocked) return;
    if (!this.archiveReadIds.has(entryId)) {
      this.archiveReadIds.add(entryId);
      this.emitHud();
    }
  }

  public requestHint(puzzleOverride?: PuzzleId | null): string | null {
    this.audio.unlock();
    if (this.difficulty !== 'GHOST' && this.hintsRemaining <= 0) {
      this.audio.playClick(200);
      const emptyMsg = 'Kuota petunjuk habis di mode ini. Periksa kembali Jurnal [J] dan lampu UV [F].';
      if (this.screen === 'PLAYING') {
        this.showDialog('Petunjuk', emptyMsg, 'danger', 4);
        this.emitHud();
      }
      return emptyMsg;
    }

    if (this.difficulty !== 'GHOST') {
      this.hintsRemaining = Math.max(0, this.hintsRemaining - 1);
    }
    this.audio.playHintChime();

    const target = puzzleOverride ?? this.activePuzzle;
    const msg = this.buildModeHintText(target);
    if (this.screen === 'PLAYING') {
      this.spawnCallout(this.player.x, this.player.y - 18, 'PETUNJUK', '#ffd984');
      this.showDialog(
        this.difficulty === 'GHOST'
          ? 'Petunjuk · Ghost'
          : this.difficulty === 'EASY'
            ? `Petunjuk · Mudah (sisa ${this.hintsRemaining})`
            : `Petunjuk · Normal (sisa ${this.hintsRemaining})`,
        msg,
        'clue',
        6.5,
      );
    }
    this.emitHud();
    return msg;
  }

  private buildModeHintText(puzzleId?: PuzzleId | null): string {
    const mode = this.difficulty;
    if (puzzleId === 'clock') {
      if (mode === 'GHOST') return 'Setel Jam Bandul tepat ke pukul 03:15 (3 klik Jam dari 12, 1 klik Menit), lalu tekan Putar Kunci.';
      if (mode === 'EASY') return 'Gabungkan waktu dari Buku Tamu (03:__) dengan kapur UV di lantai dekat jam (__:15).';
      return 'Perhatikan kapan kebakaran terjadi di halaman terakhir Buku Tamu dan apa yang disembunyikan tinta ungu.';
    }
    if (puzzleId === 'piano') {
      if (mode === 'GHOST') return 'Tekan tuts piano berurutan: RE (D) → FA (F) → LA (A) → MI (E).';
      if (mode === 'EASY') return 'Nada pertama RE dan nada ketiga LA. Sorot dinding Ruang Musik dengan UV [F] untuk dua nada lainnya.';
      return 'Empat nada pengantar tidur: dua di rak perpustakaan, dua lagi berpendar di dinding ruang lagu.';
    }
    if (puzzleId === 'breaker') {
      if (mode === 'GHOST') return 'Nyalakan saklar A (2V), B (3V), dan C (4V) agar tepat 9V. Pastikan saklar D (5V) tetap OFF.';
      if (mode === 'EASY') return 'Cari kombinasi tiga saklar yang berjumlah tepat 9 Volt dan hindari saklar yang memicu korsleting.';
      return 'Skema teknisi ada di asrama, peringatan bahaya tersembunyi di bawah sinar UV di samping panel.';
    }
    if (puzzleId === 'safe') {
      if (mode === 'GHOST') return 'Masukkan kombinasi 4 digit brankas: 4 - 7 - 2 - 9.';
      if (mode === 'EASY') return 'Kamar terkunci (4), catatan jam (7), lukisan Lorong Timur UV (2), dan catatan Gudang Listrik UV (9).';
      return 'Empat angka tersebar: ranjang #4, isi jam bandul, bingkai lukisan timur (UV), serta dinding panel listrik (UV).';
    }
    if (puzzleId === 'archive_lock') {
      if (mode === 'GHOST') return 'Masukkan sandi Lemari Arsip Lantai 2: 1 - 2 - 0 - 7 (malam 12 Juli & 07 anak hilang).';
      if (mode === 'EASY') return 'Gabungkan angka tinta UV di lantai kiri (12__) dengan Buku Registrasi di sisi kanan (__07).';
      return 'Dua angka menyala di bawah cahaya ungu lantai atas, dua lagi tertulis di buku pemindahan juli 1987.';
    }
    if (puzzleId === 'ritual') {
      if (mode === 'GHOST') return 'Sejajarkan segel: UTARA = API · TIMUR = AIR · SELATAN = TANAH · BARAT = ANGIN.';
      if (mode === 'EASY') return 'Ikuti Gambar Krayon Anak dari Kamar Asrama: Api di atas, Air di kanan, Tanah di bawah, Angin di kiri.';
      return 'Krayon seorang anak kecil di asrama menyimpan arah mata angin keempat elemen.';
    }

    // Contextual Floor 2 hint while player is inside Ruang Arsip Lantai 2
    if (this.currentFloor === 2 && !this.archiveUnlocked) {
      if (!this.cluesFound.has('jejak_uv_arsip_lt2')) {
        return mode === 'GHOST'
          ? 'Nyalakan Lampu UV [F] dan sorot lantai kiri bawah (dekat meja sortir) untuk menemukan angka 12.'
          : mode === 'EASY'
            ? 'Gunakan senter UV [F] di lantai sebelah kiri Ruang Arsip untuk membaca dua digit pertama gembok.'
            : 'Sebagian kode lemari besi Lantai 2 tersembunyi di bawah cahaya ungu pada lantai berdebu.';
      }
      if (!this.cluesFound.has('buku_registrasi_lt2')) {
        return mode === 'GHOST'
          ? 'Ambil Buku Registrasi Pemindahan di sisi kanan ruangan untuk melihat dua digit akhir (07).'
          : 'Periksa catatan kertas di sisi kanan Ruang Arsip untuk melengkapi sandi lemari besi.';
      }
      return mode === 'GHOST'
        ? 'Periksa Lemari Arsip Terkunci di tengah atas dan masukkan sandi 1-2-0-7.'
        : 'Kedua petunjuk Lantai 2 sudah lengkap. Buka Lemari Arsip Besi menggunakan gabungan angka tersebut.';
    }

    // Exploration hints based on progression
    if (!this.solvedPuzzles.has('clock')) {
      if (!this.cluesFound.has('buku_tamu')) {
        return mode === 'GHOST'
          ? 'Berjalanlah ke meja resepsionis di kiri atas Serambi Utama lalu tekan [E] untuk membaca Buku Tamu.'
          : mode === 'EASY'
            ? 'Periksa meja resepsionis di sisi barat Serambi Utama untuk petunjuk pertama.'
            : 'Mulai penyelidikanmu dari catatan pengunjung di Serambi Utama.';
      }
      if (!this.cluesFound.has('jejak_uv_serambi')) {
        return mode === 'GHOST'
          ? 'Tekan [F] sampai mode UV aktif, lalu arahkan senter ke lantai di sebelah kanan Jam Bandul dan tekan [E].'
          : mode === 'EASY'
            ? 'Gunakan senter UV [F] di sekitar lantai dekat Jam Bandul untuk mengungkap angka menit.'
            : 'Tidak semua tulisan terlihat oleh cahaya biasa. Coba spektrum ungu di dekat jam.';
      }
      return mode === 'GHOST'
        ? 'Bukti lengkap! Periksa Jam Bandul Antik di Serambi Utama dan setel ke 03:15.'
        : mode === 'EASY'
          ? 'Kau sudah punya cukup bukti. Hubungkan di Jurnal [J] lalu pecahkan Jam Bandul.'
          : 'Kembalikan jarum jam antik itu ke waktu berhentinya.';
    }

    if (!this.solvedPuzzles.has('piano')) {
      const musicLocked = this.doors.some((d) => d.id === 'door_music' && d.locked);
      if (musicLocked) {
        return mode === 'GHOST'
          ? 'Bawa Kunci Ruang Musik ke pintu atas Lorong Timur untuk membuka Ruang Musik Tua.'
          : 'Gunakan kunci kuningan dari jam bandul di pintu sayap timur atas.';
      }
      if (!this.cluesFound.has('partitur_uv')) {
        return mode === 'GHOST'
          ? 'Di Ruang Musik Tua, nyalakan UV [F] dan sorot dinding kiri atas di dekat piano untuk menemukan urutan nada.'
          : 'Cahaya UV akan memperlihatkan coretan urutan nada di dinding Ruang Musik.';
      }
      return mode === 'GHOST'
        ? 'Periksa Piano Antik dan mainkan: RE → FA → LA → MI.'
        : 'Mainkan empat nada yang kau temukan pada tuts Piano Antik.';
    }

    if (!this.solvedPuzzles.has('breaker')) {
      return mode === 'GHOST'
        ? 'Menuju Gudang Panel Listrik (Tenggara). Pasang sikring dari piano ke Panel Listrik 9V lalu aktifkan A+B+C.'
        : mode === 'EASY'
          ? 'Pasang Sikring Listrik di Gudang Tenggara dan susun arus tepat 9 Volt.'
          : 'Panel listrik di sayap tenggara membutuhkan daya stabil tanpa memicu korsleting.';
    }

    if (!this.solvedPuzzles.has('safe')) {
      return mode === 'GHOST'
        ? 'Pergi ke Brankas Kepala Panti di Perpustakaan (barat laut) dan masukkan sandi 4-7-2-9.'
        : mode === 'EASY'
          ? 'Kumpulkan 4 angka brankas dari Asrama, Jam, Lukisan Timur (UV), dan Gudang (UV), lalu buka brankas Perpustakaan.'
          : 'Sandi brankas di arsip barat laut dirangkai dari empat kenangan pahit gedung ini.';
    }

    if ((this.items.relic_diary ?? 0) <= 0) {
      return mode === 'GHOST'
        ? 'Buka Gerbang Bawah Tanah di utara Serambi Utama, lalu ambil Buku Harian Asli di sisi kiri Altar.'
        : 'Gunakan Kunci Bawah Tanah di tangga utara untuk mengambil relik terakhir.';
    }

    return mode === 'GHOST'
      ? 'Periksa Altar Pengusiran dan sejajarkan: Atas=API · Kanan=AIR · Bawah=TANAH · Kiri=ANGIN.'
      : 'Bawa ketiga relik ke Altar Bawah Tanah dan atur keempat segel elemen sesuai gambar krayon anak.';
  }

  public getRoomName(tx: number, ty: number): { id: string; name: string; ambient: number } {
    for (const r of ROOMS) {
      if (tx >= r.x1 && tx <= r.x2 && ty >= r.y1 && ty <= r.y2) {
        return { id: r.id, name: r.name, ambient: r.ambientLight };
      }
    }
    return { id: 'corridor', name: 'Lorong Gelap', ambient: 0.12 };
  }

  // === UPDATE LOOP ===

  private update(dt: number): void {
    this.time += dt;

    if (this.screen === 'TITLE') {
      // Atmospheric slow live-world pan across the foyer & corridors
      this.camX = 17.5 * TILE_SIZE + Math.sin(this.time * 0.28) * 44;
      this.camY = 12.6 * TILE_SIZE + Math.cos(this.time * 0.22) * 18;
      this.updateParticles(dt);
      this.audio.updateAmbience(dt, false, 80, 0, false, 999, false, false, false);
      return;
    }

    if (this.screen !== 'PLAYING') {
      if (this.jumpscareAlpha > 0) {
        this.jumpscareAlpha = Math.max(0, this.jumpscareAlpha - dt * 1.45);
        this.emitHud();
      }
      this.audio.updateAmbience(dt, false, this.player.sanity, 0, false, 999, false, false, false);
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    this.elapsedSeconds += dt;
    if (this.dialogTimer > 0) {
      this.dialogTimer -= dt;
      if (this.dialogTimer <= 0) this.dialog = null;
    }
    if (this.player.hitFlash > 0) this.player.hitFlash -= dt;
    if (this.player.invulnTimer > 0) this.player.invulnTimer -= dt;
    if (this.player.flashCooldown > 0) this.player.flashCooldown = Math.max(0, this.player.flashCooldown - dt);
    if (this.player.flashBurstAlpha > 0) this.player.flashBurstAlpha = Math.max(0, this.player.flashBurstAlpha - dt * 2.5);
    if (this.floorFadeAlpha > 0) this.floorFadeAlpha = Math.max(0, this.floorFadeAlpha - dt * 2.2);
    if (this.shakeMag > 0) this.shakeMag = Math.max(0, this.shakeMag - dt * 11);
    if (this.checkpointBannerTimer > 0) {
      this.checkpointBannerTimer = Math.max(0, this.checkpointBannerTimer - dt);
    }
    if (this.jumpscareAlpha > 0) {
      this.jumpscareAlpha = Math.max(0, this.jumpscareAlpha - dt * 1.95);
    }

    // 1. Movement input (keyboard + joystick merged seamlessly)
    let mx = this.joyVec.x;
    let my = this.joyVec.y;
    if (this.keys.has('w') || this.keys.has('arrowup')) my -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) my += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) mx -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) mx += 1;

    const mag = Math.hypot(mx, my);
    const isMoving = mag > 0.14;
    if (mag > 1) {
      mx /= mag;
      my /= mag;
    }

    const wantSprint = this.touchSprint || this.keys.has('shift');
    const isSprinting = isMoving && wantSprint && this.player.stamina > 6;

    // Slight sanity-induced dread wobble below 18% sanity + cold slow from Lantai 2 Archivist fear
    const dreadSpeedFactor = this.player.sanity < 18 ? 0.88 + Math.sin(this.time * 6) * 0.1 : 1.0;
    const archSlow = this.difficulty !== 'GHOST' && this.archivistFear > 0.25 ? 1 - this.archivistFear * 0.2 : 1.0;
    const speed = (isSprinting ? 78 : 50) * dreadSpeedFactor * archSlow;

    if (isMoving) {
      const nextX = this.player.x + mx * speed * dt;
      const nextY = this.player.y + my * speed * dt;

      if (!this.isBlocked(nextX, this.player.y)) this.player.x = nextX;
      if (!this.isBlocked(this.player.x, nextY)) this.player.y = nextY;

      this.player.angle = Math.atan2(my, mx);
      if (Math.abs(mx) > Math.abs(my)) {
        this.player.dir = mx > 0 ? 'right' : 'left';
      } else {
        this.player.dir = my > 0 ? 'down' : 'up';
      }

      this.player.walkAnim += dt * (isSprinting ? 11 : 7);
      this.player.walkFrame = Math.floor(this.player.walkAnim) % 4;

      // Emit water droplets / splashes when walking through wet basement or lantai 2 archive corridor puddles
      const inWetArea =
        this.player.roomId === 'basement' ||
        this.player.roomId === 'hall_f2' ||
        (this.currentFloor === 2 && Math.random() < 0.25);
      if (inWetArea && Math.random() < dt * 14) {
        this.particles.push({
          x: this.player.x + (Math.random() - 0.5) * 10,
          y: this.player.y + 6 + (Math.random() - 0.5) * 4,
          vx: (Math.random() - 0.5) * 14,
          vy: -12 - Math.random() * 16,
          life: 0,
          maxLife: 0.35 + Math.random() * 0.3,
          size: 1,
          color: Math.random() < 0.4 ? '#8cd8e8' : '#528ba6',
          kind: 'water',
        });
      }
    } else {
      this.player.walkFrame = 0;
    }

    // Stamina drain/regen
    if (isSprinting) {
      this.player.stamina = Math.max(0, this.player.stamina - dt * 26);
    } else {
      this.player.stamina = Math.min(100, this.player.stamina + dt * (isMoving ? 10 : 20));
    }

    // Current room tracking
    const ptx = Math.floor(this.player.x / TILE_SIZE);
    const pty = Math.floor(this.player.y / TILE_SIZE);
    const roomInfo = this.getRoomName(ptx, pty);
    this.player.roomId = roomInfo.id;
    this.player.roomName = roomInfo.name;
    this.visitedRooms.add(roomInfo.id);

    // Check safe zone (candle / oil lamp / fireplace)
    let inSafe = false;
    for (const obj of this.props) {
      if (obj.safeZone) {
        const d = Math.hypot(this.player.x - (obj.tx + 0.5) * TILE_SIZE, this.player.y - (obj.ty + 0.5) * TILE_SIZE);
        if (d < 44) {
          inSafe = true;
          break;
        }
      }
    }
    this.player.inSafeZone = inSafe;

    // Track tutorial milestones
    if (isMoving) this.tutorialFlags.moved = true;
    if (this.player.flashlight === 'UV') this.tutorialFlags.usedUV = true;
    if (this.cluesFound.size > 0) this.tutorialFlags.foundClue = true;
    if (this.deductionsFound.size > 0) this.tutorialFlags.linkedDeduction = true;

    // 2. Battery drain (infinite in Ghost mode, slower in Easy)
    if (this.difficulty === 'GHOST') {
      this.player.battery = 100;
    } else {
      const drainScale = this.difficulty === 'EASY' ? 0.48 : 1.0;
      if (this.player.flashlight === 'NORMAL') {
        this.player.battery = Math.max(0, this.player.battery - dt * 0.65 * drainScale);
      } else if (this.player.flashlight === 'UV') {
        this.player.battery = Math.max(0, this.player.battery - dt * 1.65 * drainScale);
      }
      if (this.player.battery <= 0.1 && this.player.flashlight !== 'OFF') {
        this.player.flashlight = 'OFF';
        this.audio.playClick(180);
        this.showDialog('Senter', 'Baterai habis! Ruangan menjadi sangat gelap dan menguras Saniti.', 'danger', 4);
      }
    }

    // 3. Sanity System (safe in Ghost mode, gentler in Easy)
    const rawGhostDist = Math.hypot(this.ghost.x - this.player.x, this.ghost.y - this.player.y);
    const ghostDist = this.currentFloor === 1 ? rawGhostDist : 999;
    if (this.difficulty === 'GHOST') {
      this.player.sanity = Math.min(100, this.player.sanity + dt * 10);
    } else {
      let sanityDelta = 0;
      const sanityScale = this.difficulty === 'EASY' ? 0.45 : 1.0;
      if (inSafe) {
        sanityDelta += this.difficulty === 'EASY' ? 8.5 : 5.8;
      } else {
        if (this.player.flashlight === 'OFF') sanityDelta -= 2.4 * sanityScale;
        else if (this.player.flashlight === 'NORMAL') sanityDelta -= 0.35 * sanityScale;
        else sanityDelta -= 0.55 * sanityScale;

        if (this.player.roomId === 'basement') sanityDelta -= 1.05 * sanityScale;
        if (this.solvedPuzzles.has('breaker')) sanityDelta += 0.25;
        if (ghostDist < 90) sanityDelta -= (1 - ghostDist / 90) * 5.2 * sanityScale;
        if (isSprinting && ghostDist < 120) sanityDelta -= 0.6 * sanityScale;
      }

      this.player.sanity = Math.max(0, Math.min(100, this.player.sanity + sanityDelta * dt));
      if (this.player.sanity <= 0) {
        this.triggerGameOver('Pikiranmu pecah ditelan bisikan dan kegelapan Panti Asuhan Kenanga.', 'sanity');
        return;
      }

      // Dynamic sudden dark-corridor jumpscare in Easy & Normal modes
      const inDarkCorridor =
        !inSafe &&
        (this.player.roomId === 'foyer' ||
          this.player.roomId === 'hall_f2' ||
          this.player.roomId === 'basement' ||
          this.player.roomId === 'archive_f2' ||
          this.player.roomId === 'storage');
      const lightLow =
        this.player.flashlight === 'OFF' ||
        this.player.battery < 18 ||
        this.player.sanity < 28;
      if (inDarkCorridor && lightLow) {
        this.corridorScareTimer -= dt;
        if (this.corridorScareTimer <= 0) {
          const isNormal = this.difficulty === 'NORMAL';
          this.corridorScareTimer = (isNormal ? 22 : 30) + Math.random() * 14;
          const intensity = isNormal ? 0.92 : 0.65;
          this.audio.playJumpscare('corridor', intensity);
          this.jumpscareAlpha = isNormal ? 0.68 : 0.48;
          this.shakeMag = Math.max(this.shakeMag, isNormal ? 7.5 : 5.0);
          const jolt = isNormal ? 5 : 3;
          this.player.sanity = Math.max(0, this.player.sanity - jolt);
          this.spawnCallout(this.player.x, this.player.y - 20, `TERKEJUT! -${jolt} SANITI`, '#ff7d87');
          if (this.player.sanity <= 0) {
            this.triggerGameOver(
              'Kejutan mengerikan di koridor gelap merenggut sisa kewarasanmu.',
              'sanity',
            );
            return;
          }
        }
      } else {
        this.corridorScareTimer = Math.max(this.corridorScareTimer, 8);
      }
    }

    // 4. Low-Sanity Whispers & Hallucinations
    if (this.player.sanity < 62 && !inSafe) {
      this.whisperTimer -= dt;
      if (this.whisperTimer <= 0) {
        const panic = (62 - this.player.sanity) / 62;
        this.whisperTimer = Math.max(3.6, 12 - panic * 7.5);
        this.audio.playWhisper();
        const text = LOW_SANITY_WHISPERS[Math.floor(Math.random() * LOW_SANITY_WHISPERS.length)];
        const msg: WhisperMessage = {
          id: this.whisperIdCounter++,
          text,
          distorted: this.player.sanity < 32,
          xPct: 16 + Math.random() * 68,
          yPct: 18 + Math.random() * 52,
        };
        this.whispers = [...this.whispers.slice(-2), msg];
        setTimeout(() => {
          this.whispers = this.whispers.filter((w) => w.id !== msg.id);
        }, 3200);
      }
    }

    // Spawn hallucination ghost double when sanity < 30%
    if (this.player.sanity < 30 && !this.fakeGhost.active && !inSafe && Math.random() < dt * 0.22) {
      const a = Math.random() * Math.PI * 2;
      this.fakeGhost = {
        active: true,
        x: this.player.x + Math.cos(a) * 68,
        y: this.player.y + Math.sin(a) * 56,
        life: 2.2,
      };
      this.audio.playWhisper();
    }
    if (this.fakeGhost.active) {
      this.fakeGhost.life -= dt;
      const dx = this.player.x - this.fakeGhost.x;
      const dy = this.player.y - this.fakeGhost.y;
      const d = Math.hypot(dx, dy) || 1;
      this.fakeGhost.x += (dx / d) * 38 * dt;
      this.fakeGhost.y += (dy / d) * 38 * dt;
      if (this.fakeGhost.life <= 0 || d < 18) {
        this.fakeGhost.active = false;
      }
    }

    // 5. Update UV Reveals
    for (const obj of this.props) {
      if (!obj.requiresUV) continue;
      const ox = (obj.tx + 0.5) * TILE_SIZE;
      const oy = (obj.ty + 0.5) * TILE_SIZE;
      const inCone = this.player.flashlight === 'UV' && this.isPointInFlashlight(ox, oy, 108, 0.72);
      const cur = this.uvReveals.get(obj.id) ?? 0;
      const next = inCone ? Math.min(1, cur + dt * 3.5) : Math.max(0, cur - dt * 1.4);
      this.uvReveals.set(obj.id, next);
      if (inCone && Math.random() < dt * 8) {
        this.particles.push({
          x: ox + (Math.random() - 0.5) * 10,
          y: oy + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 6,
          vy: -6 - Math.random() * 6,
          life: 0,
          maxLife: 0.7,
          size: 1,
          color: '#cfa6ff',
          kind: 'uv',
        });
      }
    }

    // 6. EMF Meter Calculation (detects undiscovered clues, unsolved puzzles & both ghosts!)
    let bestEmf = 0;
    if (ghostDist < 140) {
      bestEmf = Math.max(bestEmf, ghostDist < 55 ? 5 : ghostDist < 95 ? 4 : 3);
    }
    const archDistEmf =
      this.currentFloor === 2
        ? Math.hypot(this.archivist.x - this.player.x, this.archivist.y - this.player.y)
        : 999;
    if (archDistEmf < 130) {
      bestEmf = Math.max(bestEmf, archDistEmf < 52 ? 5 : archDistEmf < 88 ? 4 : 3);
    }
    for (const obj of this.props) {
      if (obj.oneShot && obj.activated) continue;
      if (obj.clueId && this.cluesFound.has(obj.clueId)) continue;
      if (obj.puzzleId && this.solvedPuzzles.has(obj.puzzleId)) continue;
      if (!obj.emfStrength) continue;
      const d = Math.hypot(this.player.x - (obj.tx + 0.5) * TILE_SIZE, this.player.y - (obj.ty + 0.5) * TILE_SIZE);
      if (d < 85) {
        const proximityFactor = 1 - d / 85;
        const val = Math.ceil(obj.emfStrength * proximityFactor + (d < 34 ? 1 : 0));
        bestEmf = Math.max(bestEmf, Math.min(5, val));
      }
    }
    this.player.emfLevel = this.player.emfActive ? Math.max(1, bestEmf) : 0;

    // 7. Update Low-Battery Flashlight Flicker & Both Ghost AIs
    this.updateBatteryFlicker(dt);
    this.updateGhost(dt, ghostDist, isSprinting, inSafe);
    this.updateArchivist(dt, inSafe);

    // 8. Smooth Camera with subtle dread sway
    const sway = this.player.sanity < 40 ? Math.sin(this.time * 1.9) * ((40 - this.player.sanity) * 0.08) : 0;
    const camLerp = 1 - Math.exp(-8.5 * dt);
    this.camX += (this.player.x + sway - this.camX) * camLerp;
    this.camY += (this.player.y - this.camY) * camLerp;

    // 9. Particles & callouts
    this.updateParticles(dt);
    this.updateCallouts(dt);

    // 10. Audio ambience sync
    const tileHere = this.map[pty]?.[ptx] ?? 1;
    const isStone = tileHere === 4 || tileHere === 10 || tileHere === 11;
    this.audio.updateAmbience(
      dt,
      true,
      this.player.sanity,
      this.player.emfLevel,
      this.player.emfActive,
      ghostDist,
      isMoving,
      isSprinting,
      isStone,
    );

    // Throttled HUD updates to React (never every frame unless needed)
    this.hudThrottleTimer += dt;
    if (this.hudThrottleTimer >= 0.08) {
      this.hudThrottleTimer = 0;
      this.emitHud();
    }
  }

  private updateGhost(dt: number, distToPlayer: number, playerSprinting: boolean, playerInSafe: boolean): void {
    const g = this.ghost;
    g.animTime += dt;

    // Ghost Mode (Tutorial): completely passive atmospheric shadow
    if (this.difficulty === 'GHOST') {
      g.windupRatio = 0;
      g.state = 'PATROL';
      g.alpha = 0.38 + Math.sin(this.time * 2.2) * 0.1;
      const wp = GHOST_WAYPOINTS[g.waypointIdx % GHOST_WAYPOINTS.length];
      const dx = wp.x - g.x;
      const dy = wp.y - g.y;
      const d = Math.hypot(dx, dy);
      if (d < 6) {
        g.waypointIdx = (g.waypointIdx + 1) % GHOST_WAYPOINTS.length;
      } else {
        const spd = 16;
        g.x += (dx / d) * spd * dt;
        g.y += (dy / d) * spd * dt;
      }
      return;
    }

    // Ghost aggression scales with difficulty, low sanity, and number of puzzles solved
    const modeSpeed = this.difficulty === 'EASY' ? 0.68 : 1.0;
    const modeDetect = this.difficulty === 'EASY' ? 0.72 : 1.0;
    const hitDamage = this.difficulty === 'EASY' ? 15 : 28;
    const difficultyScale = 1 + this.solvedPuzzles.size * 0.14 + (100 - this.player.sanity) * 0.004;
    const detectRange = (playerSprinting ? 128 : 88) * (this.player.sanity < 40 ? 1.25 : 1.0) * modeDetect;

    if (g.state === 'STUNNED') {
      g.stateTimer -= dt;
      g.alpha = 0.48 + Math.sin(this.time * 18) * 0.18;
      if (g.stateTimer <= 0) {
        g.state = 'PATROL';
        g.alpha = 0.72;
      }
      return;
    }

    if (g.state === 'PATROL') {
      g.windupRatio = 0;
      g.alpha = 0.62 + Math.sin(this.time * 2.8) * 0.14;
      const wp = GHOST_WAYPOINTS[g.waypointIdx % GHOST_WAYPOINTS.length];
      const dx = wp.x - g.x;
      const dy = wp.y - g.y;
      const d = Math.hypot(dx, dy);
      if (d < 6) {
        g.waypointIdx = (g.waypointIdx + 1) % GHOST_WAYPOINTS.length;
      } else {
        const spd = 24 * difficultyScale * modeSpeed;
        g.x += (dx / d) * spd * dt;
        g.y += (dy / d) * spd * dt;
      }

      if (distToPlayer < detectRange && !playerInSafe) {
        g.state = 'WINDUP';
        g.stateTimer = this.difficulty === 'EASY' ? 1.15 : 0.85;
        this.audio.playGhostStinger();
        this.shakeMag = Math.max(this.shakeMag, 2.8);
      }
    } else if (g.state === 'WINDUP') {
      const windupDur = this.difficulty === 'EASY' ? 1.15 : 0.85;
      g.stateTimer -= dt;
      g.windupRatio = 1 - Math.max(0, g.stateTimer / windupDur);
      g.alpha = 0.92;
      if (playerInSafe) {
        g.state = 'PATROL';
        g.windupRatio = 0;
      } else if (g.stateTimer <= 0) {
        g.state = 'CHASE';
        g.stateTimer = this.difficulty === 'EASY' ? 4.8 : 6.5;
      }
    } else if (g.state === 'CHASE') {
      g.windupRatio = 0;
      g.alpha = 0.88 + Math.sin(this.time * 14) * 0.1;
      g.stateTimer -= dt;

      if (playerInSafe) {
        const dx = g.x - this.player.x;
        const dy = g.y - this.player.y;
        const d = Math.hypot(dx, dy) || 1;
        g.x += (dx / d) * 32 * dt;
        g.y += (dy / d) * 32 * dt;
        if (d > 82 || g.stateTimer <= 2) {
          g.state = 'PATROL';
        }
        return;
      }

      const dx = this.player.x - g.x;
      const dy = this.player.y - g.y;
      const d = Math.hypot(dx, dy) || 1;
      const chaseSpeed = Math.min(54, 34 * difficultyScale) * modeSpeed;
      g.x += (dx / d) * chaseSpeed * dt;
      g.y += (dy / d) * chaseSpeed * dt;

      // Hit player!
      if (d < 13 && this.player.invulnTimer <= 0) {
        this.player.sanity = Math.max(0, this.player.sanity - hitDamage);
        this.player.hitFlash = 0.45;
        this.player.invulnTimer = this.difficulty === 'EASY' ? 3.4 : 2.6;
        this.hitstopTimer = 0.08;
        this.shakeMag = 8.5;
        this.jumpscareAlpha = this.difficulty === 'NORMAL' ? 0.9 : 0.68;
        this.audio.playJumpscare('caught', this.difficulty === 'NORMAL' ? 1.0 : 0.72);
        this.spawnCallout(this.player.x, this.player.y - 18, `-${hitDamage} SANITI`, '#ff5463');

        // Push ghost back slightly to avoid stunlock
        g.state = 'STUNNED';
        g.stateTimer = this.difficulty === 'EASY' ? 4.4 : 3.2;
        g.x -= (dx / d) * 42;
        g.y -= (dy / d) * 42;

        if (this.player.sanity <= 0) {
          this.triggerGameOver('Penjaga Kenanga merenggut kesadaranmu di dalam kegelapan.', 'caught');
        } else {
          this.showDialog('BAHAYA!', 'Sosok itu menyentuhmu! Gunakan Flash UV [V] atau lari ke dekat cahaya lilin!', 'danger', 3.5);
        }
      }

      if (g.stateTimer <= 0 || distToPlayer > 175) {
        g.state = 'PATROL';
      }
    }
  }

  private updateBatteryFlicker(dt: number): void {
    this.sputterAudioCooldown = Math.max(0, this.sputterAudioCooldown - dt);
    if (this.player.flashlight === 'OFF' || this.player.battery > 32) {
      this.batteryFlickerFactor = 1.0;
      this.batteryFlickerTimer = 0.15;
      return;
    }

    this.batteryFlickerTimer -= dt;
    if (this.batteryFlickerTimer <= 0) {
      // Progressive instability as battery drops from 32% down to 0%
      const lowRatio = (32 - this.player.battery) / 32; // 0..1
      const roll = Math.random();
      if (this.player.battery < 10 && roll < 0.24) {
        // Brief dead-out blackout sputtering
        this.batteryFlickerFactor = 0.08;
        this.batteryFlickerTimer = 0.06 + Math.random() * 0.11;
        if (this.sputterAudioCooldown <= 0) {
          this.audio.playFlashlightSputter();
          this.sputterAudioCooldown = 0.55;
        }
      } else if (roll < 0.14 + lowRatio * 0.36) {
        // Dim brownout dip
        this.batteryFlickerFactor = 0.32 + Math.random() * (0.45 - lowRatio * 0.22);
        this.batteryFlickerTimer = 0.05 + Math.random() * 0.09;
        if (lowRatio > 0.45 && this.sputterAudioCooldown <= 0) {
          this.audio.playFlashlightSputter();
          this.sputterAudioCooldown = 0.9;
        }
      } else {
        // Slightly weaker baseline beam proportional to remaining charge
        this.batteryFlickerFactor = 0.72 + (1 - lowRatio) * 0.28;
        this.batteryFlickerTimer = 0.12 + (1 - lowRatio) * 0.32;
      }
    }
  }

  private updateArchivist(dt: number, playerInSafe: boolean): void {
    const a = this.archivist;
    a.animTime += dt;
    this.archivistStingerCooldown = Math.max(0, this.archivistStingerCooldown - dt);
    this.archivistWhisperCooldown = Math.max(0, this.archivistWhisperCooldown - dt);

    // Emit trailing cold ink/ash ectoplasm particles while drifting
    if (Math.random() < dt * 7) {
      this.particles.push({
        x: a.x + (Math.random() - 0.5) * 10,
        y: a.y - 4 + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 5,
        vy: -5 - Math.random() * 6,
        life: 0,
        maxLife: 0.9 + Math.random() * 0.5,
        size: 1,
        color: Math.random() < 0.5 ? '#7ae4ff' : '#355c6e',
        kind: 'ecto',
      });
    }

    if (a.state === 'STUNNED') {
      a.stateTimer -= dt;
      a.alpha = 0.4 + Math.sin(this.time * 18) * 0.2;
      this.archivistFear = Math.max(0, this.archivistFear - dt * 1.4);
      if (a.stateTimer <= 0) {
        a.state = 'PATROL';
        a.alpha = 0.78;
      }
      return;
    }

    // Randomized patrol across Lantai 2 corridor & archive room
    if (this.archivistPauseTimer > 0) {
      this.archivistPauseTimer -= dt;
      a.alpha = 0.62 + Math.sin(this.time * 4.5) * 0.18;
    } else {
      const wp = ARCHIVIST_WAYPOINTS[a.waypointIdx % ARCHIVIST_WAYPOINTS.length];
      const dx = wp.x - a.x;
      const dy = wp.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d < 6) {
        // Choose a DIFFERENT random waypoint next!
        let nextIdx = Math.floor(Math.random() * ARCHIVIST_WAYPOINTS.length);
        if (nextIdx === a.waypointIdx) nextIdx = (nextIdx + 1) % ARCHIVIST_WAYPOINTS.length;
        a.waypointIdx = nextIdx;
        this.archivistPauseTimer = 0.8 + Math.random() * 1.6;
      } else {
        const patrolSpd = this.difficulty === 'GHOST' ? 18 : this.difficulty === 'EASY' ? 23 : 29;
        // Slight eerie sideways float sway while patrolling
        const wobble = Math.sin(this.time * 3.1) * 5;
        a.x += ((dx / d) * patrolSpd + (-dy / d) * wobble * 0.25) * dt;
        a.y += ((dy / d) * patrolSpd + (dx / d) * wobble * 0.25) * dt;
      }
    }

    // Special proximity fear effect ONLY when player is on Lantai 2
    if (this.currentFloor !== 2) {
      this.archivistFear = Math.max(0, this.archivistFear - dt * 2.5);
      a.state = 'PATROL';
      return;
    }

    const dist = Math.hypot(a.x - this.player.x, a.y - this.player.y);
    const fearRadius = 112;
    const rawFear = dist < fearRadius ? Math.max(0, Math.min(1, 1 - dist / fearRadius)) : 0;
    const targetFear = playerInSafe ? rawFear * 0.22 : rawFear;
    this.archivistFear += (targetFear - this.archivistFear) * Math.min(1, dt * 4.5);

    if (rawFear > 0.25 && !playerInSafe && this.difficulty !== 'GHOST') {
      a.state = rawFear > 0.58 ? 'CHASE' : 'WINDUP';
      a.windupRatio = rawFear;
      a.alpha = 0.86 + Math.sin(this.time * 12) * 0.1;

      // Drifts gently toward player when very close inside Lantai 2 corridor
      if (rawFear > 0.48 && dist > 16) {
        const dx = this.player.x - a.x;
        const dy = this.player.y - a.y;
        const creepSpd = this.difficulty === 'EASY' ? 16 : 24;
        a.x += (dx / dist) * creepSpd * dt;
        a.y += (dy / dist) * creepSpd * dt;
      }

      // First-approach icy dread stinger + subtle camera jolt
      if (this.archivistStingerCooldown <= 0) {
        this.audio.playArchivistDread();
        this.shakeMag = Math.max(this.shakeMag, 3.2);
        this.archivistStingerCooldown = 7.5;
      }

      // Special proximity fear sanity drain (even without touching!)
      const dreadDrain = (this.difficulty === 'EASY' ? 3.2 : 5.8) * rawFear;
      this.player.sanity = Math.max(0, this.player.sanity - dreadDrain * dt);

      // Unique Archivist corridor whisper
      if (this.archivistWhisperCooldown <= 0) {
        this.archivistWhisperCooldown = 5.2 + Math.random() * 2.5;
        const text = ARCHIVIST_WHISPERS[Math.floor(Math.random() * ARCHIVIST_WHISPERS.length)];
        const msg: WhisperMessage = {
          id: this.whisperIdCounter++,
          text,
          distorted: rawFear > 0.55,
          xPct: 22 + Math.random() * 56,
          yPct: 20 + Math.random() * 44,
        };
        this.whispers = [...this.whispers.slice(-2), msg];
        setTimeout(() => {
          this.whispers = this.whispers.filter((w) => w.id !== msg.id);
        }, 3200);
      }

      if (this.player.sanity <= 0) {
        this.triggerGameOver(
          'Rasa takut membekukan dari Pengarsip Tanpa Wajah merenggut kesadaranmu di Lantai 2.',
          'caught',
        );
      }
    } else {
      a.state = 'PATROL';
      a.windupRatio = 0;
    }
  }

  private triggerGameOver(reason: string, kind: 'caught' | 'sanity' = 'sanity'): void {
    this.gameOverReason = reason;
    this.screen = 'GAME_OVER';
    if (this.difficulty !== 'GHOST') {
      const intensity = this.difficulty === 'NORMAL' ? 1.0 : 0.72;
      this.jumpscareAlpha = this.difficulty === 'NORMAL' ? 1.0 : 0.78;
      this.shakeMag = this.difficulty === 'NORMAL' ? 10 : 6.5;
      this.audio.playJumpscare(kind, intensity);
    } else {
      this.audio.playGhostStinger();
    }
    this.emitHud();
  }

  private updateParticles(dt: number): void {
    // Emit candle embers near visible candles
    if (Math.random() < dt * 12) {
      for (const obj of this.props) {
        if ((obj.kind === 'candle' || obj.kind === 'fireplace') && Math.random() < 0.25) {
          this.particles.push({
            x: (obj.tx + 0.5) * TILE_SIZE + (Math.random() - 0.5) * 6,
            y: obj.ty * TILE_SIZE + (obj.kind === 'fireplace' ? 8 : 2),
            vx: (Math.random() - 0.5) * 5,
            vy: -10 - Math.random() * 8,
            life: 0,
            maxLife: 0.9 + Math.random() * 0.6,
            size: 1,
            color: Math.random() < 0.5 ? '#ffca6b' : '#f2873d',
            kind: 'ember',
          });
        }
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.kind === 'dust') {
        // Gentle sinusoidal swaying float for realistic suspended dust motes
        p.x += (p.vx + Math.sin(this.time * 0.9 + p.life * 1.4) * 3.2) * dt;
        p.y += (p.vy + Math.cos(this.time * 0.7 + p.life) * 1.0) * dt;
        if (p.life >= p.maxLife) {
          p.life = 0;
          if (this.currentFloor === 2) {
            p.x = (38 + Math.random() * 9.5) * TILE_SIZE;
            p.y = (3 + Math.random() * 16.5) * TILE_SIZE;
          } else {
            p.x = Math.random() * 36 * TILE_SIZE;
            p.y = Math.random() * MAP_H * TILE_SIZE;
          }
        }
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'water') {
          p.vy += 48 * dt; // gravity pull on splash droplets
        }
        if (p.life >= p.maxLife) {
          this.particles.splice(i, 1);
        }
      }
    }
  }

  private updateCallouts(dt: number): void {
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life += dt;
      c.y -= 16 * dt;
      if (c.life >= c.maxLife) this.callouts.splice(i, 1);
    }
  }

  private spawnCallout(x: number, y: number, text: string, color: string): void {
    this.callouts.push({
      id: this.calloutIdCounter++,
      x,
      y,
      text,
      color,
      life: 0,
      maxLife: 1.25,
    });
  }

  private showDialog(
    speaker: string,
    text: string,
    accent: DialogMessage['accent'] = 'normal',
    duration = 4.2,
  ): void {
    this.dialog = { speaker, text, accent };
    this.dialogTimer = duration;
  }

  private isBlocked(px: number, py: number): boolean {
    const r = 4.5;
    const pts = [
      [px - r, py - 2],
      [px + r, py - 2],
      [px - r, py + r],
      [px + r, py + r],
    ];
    for (const [cx, cy] of pts) {
      const tx = Math.floor(cx / TILE_SIZE);
      const ty = Math.floor(cy / TILE_SIZE);
      if (tx < 0 || tx >= MAP_W || ty < 0 || ty >= MAP_H) return true;
      const t = this.map[ty][tx];
      if (t === 0 || t === 5 || t === 6 || t === 7 || t === 9) return true;
      for (const obj of this.props) {
        if (!obj.solid) continue;
        if (obj.oneShot && obj.activated) continue;
        const ox1 = obj.tx * TILE_SIZE;
        const oy1 = obj.ty * TILE_SIZE + 2;
        const ox2 = ox1 + (obj.w ?? 1) * TILE_SIZE;
        const oy2 = oy1 + (obj.h ?? 1) * TILE_SIZE - 2;
        if (cx > ox1 && cx < ox2 && cy > oy1 && cy < oy2) return true;
      }
    }
    return false;
  }

  private findNearbyDoor(): DoorDef | null {
    for (const d of this.doors) {
      if (!d.locked) continue;
      const cx = (d.tx + 0.5) * TILE_SIZE;
      const cy = (d.ty + 0.5) * TILE_SIZE;
      if (Math.hypot(this.player.x - cx, this.player.y - cy) < 25) return d;
    }
    return null;
  }

  private findNearbyProp(): InteractableObj | null {
    let best: InteractableObj | null = null;
    let bestDist = 27;
    for (const obj of this.props) {
      if (obj.oneShot && obj.activated) continue;
      // Hidden UV clues require UV beam or being right on top while UV is ON
      if (obj.requiresUV && (this.uvReveals.get(obj.id) ?? 0) < 0.25) continue;
      const cx = (obj.tx + (obj.w ?? 1) * 0.5) * TILE_SIZE;
      const cy = (obj.ty + (obj.h ?? 1) * 0.5) * TILE_SIZE;
      const d = Math.hypot(this.player.x - cx, this.player.y - cy);
      if (d < bestDist) {
        bestDist = d;
        best = obj;
      }
    }
    return best;
  }

  private isPointInFlashlight(px: number, py: number, maxRange: number, halfAngle: number): boolean {
    const dx = px - this.player.x;
    const dy = py - this.player.y;
    const d = Math.hypot(dx, dy);
    if (d > maxRange) return false;
    if (d < 16) return true;
    const a = Math.atan2(dy, dx);
    let diff = a - this.player.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return Math.abs(diff) <= halfAngle;
  }

  // === RENDER PIPELINE ===

  private render(): void {
    const bctx = this.bufferCtx;
    const vw = this.viewW;
    const vh = this.viewH;

    // Camera shake
    const sx = this.shakeMag > 0 ? Math.round((Math.random() - 0.5) * this.shakeMag * 2) : 0;
    const sy = this.shakeMag > 0 ? Math.round((Math.random() - 0.5) * this.shakeMag * 2) : 0;
    const ox = Math.round(this.camX - vw / 2) + sx;
    const oy = Math.round(this.camY - vh / 2) + sy;

    bctx.fillStyle = '#07060a';
    bctx.fillRect(0, 0, vw, vh);

    bctx.save();
    bctx.translate(-ox, -oy);

    // 1. Visible Tilemap
    const startX = Math.max(0, Math.floor(ox / TILE_SIZE) - 1);
    const endX = Math.min(MAP_W - 1, Math.ceil((ox + vw) / TILE_SIZE) + 1);
    const startY = Math.max(0, Math.floor(oy / TILE_SIZE) - 1);
    const endY = Math.min(MAP_H - 1, Math.ceil((oy + vh) / TILE_SIZE) + 1);

    for (let y = startY; y <= endY; y++) {
      for (let x = startX; x <= endX; x++) {
        drawTile(bctx, this.map[y][x], x, y, this.time);
      }
    }

    // 2. Doors
    for (const d of this.doors) {
      drawDoor(bctx, d, !d.locked);
    }

    // 3. Floor decals (UV stains, papers, items)
    for (const obj of this.props) {
      if (obj.solid) continue;
      drawProp(
        bctx,
        obj,
        this.time,
        this.uvReveals.get(obj.id) ?? 0,
        obj.puzzleId ? this.solvedPuzzles.has(obj.puzzleId) : false,
      );
    }

    // 4. Y-sorted solid props + Player + Ghost
    const drawList: Array<{ y: number; fn: () => void }> = [];

    for (const obj of this.props) {
      if (!obj.solid) continue;
      const sortY = (obj.ty + 0.9) * TILE_SIZE;
      drawList.push({
        y: sortY,
        fn: () =>
          drawProp(
            bctx,
            obj,
            this.time,
            this.uvReveals.get(obj.id) ?? 0,
            obj.puzzleId ? this.solvedPuzzles.has(obj.puzzleId) : false,
          ),
      });
    }

    if (this.screen !== 'TITLE') {
      drawList.push({
        y: this.player.y,
        fn: () =>
          drawPlayer(
            bctx,
            this.player.x,
            this.player.y,
            this.player.dir,
            this.player.walkFrame,
            this.player.flashlight,
            this.player.hitFlash > 0,
          ),
      });
    }

    drawList.push({
      y: this.ghost.y,
      fn: () => drawGhost(bctx, this.ghost, this.time, false),
    });

    if (this.currentFloor === 2) {
      drawList.push({
        y: this.archivist.y,
        fn: () => drawGhost(bctx, this.archivist, this.time, false),
      });
    }

    if (this.fakeGhost.active) {
      drawList.push({
        y: this.fakeGhost.y,
        fn: () =>
          drawGhost(
            bctx,
            {
              ...this.ghost,
              x: this.fakeGhost.x,
              y: this.fakeGhost.y,
              state: 'PATROL',
            },
            this.time,
            true,
          ),
      });
    }

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.fn();

    // 5. Particles (non-dust embers/sparks/ecto/water below lighting)
    for (const p of this.particles) {
      if (p.kind === 'dust') continue;
      if (p.x < ox - 10 || p.x > ox + vw + 10 || p.y < oy - 10 || p.y > oy + vh + 10) continue;
      const fade = Math.max(0, 1 - p.life / p.maxLife);
      bctx.fillStyle = p.color;
      bctx.globalAlpha = p.kind === 'water' ? Math.min(1, fade * 1.4) : fade;
      bctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    bctx.globalAlpha = 1;

    bctx.restore();

    // 6. Dynamic Darkness & Flashlight Lighting Layer
    this.renderLighting(ox, oy);

    // 7. World-space Floating Callouts (crisp above darkness!)
    bctx.save();
    bctx.translate(-ox, -oy);
    bctx.font = 'bold 6px "Silkscreen", monospace';
    bctx.textAlign = 'center';
    for (const c of this.callouts) {
      const a = Math.max(0, 1 - c.life / c.maxLife);
      bctx.globalAlpha = a;
      bctx.fillStyle = '#07060a';
      bctx.fillText(c.text, Math.round(c.x) + 1, Math.round(c.y) + 1);
      bctx.fillStyle = c.color;
      bctx.fillText(c.text, Math.round(c.x), Math.round(c.y));
    }
    bctx.globalAlpha = 1;

    // 8. Highlight ring around active nearby interactable
    if (this.screen === 'PLAYING') {
      const target = this.findNearbyProp();
      const door = this.findNearbyDoor();
      if (door) {
        const px = door.tx * TILE_SIZE;
        const py = door.ty * TILE_SIZE;
        const pulse = Math.sin(this.time * 8) > 0 ? '#ffd984' : '#c99342';
        bctx.strokeStyle = pulse;
        bctx.lineWidth = 1;
        bctx.strokeRect(px + 1, py + 1, 14, 14);
      } else if (target) {
        const px = target.tx * TILE_SIZE;
        const py = target.ty * TILE_SIZE;
        const pw = (target.w ?? 1) * TILE_SIZE;
        const pulse = Math.sin(this.time * 8) > 0 ? (target.requiresUV ? '#d0a8ff' : '#ffd984') : '#8f6c45';
        bctx.strokeStyle = pulse;
        bctx.lineWidth = 1;
        bctx.strokeRect(px - 1, py - 1, pw + 2, 18);
      }

      // Objective guide arrow in Ghost (Tutorial) & Easy modes
      if (this.difficulty === 'GHOST' || this.difficulty === 'EASY') {
        const guide = this.getObjectiveTargetPos();
        if (guide) {
          const dx = guide.x - this.player.x;
          const dy = guide.y - this.player.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 28) {
            const ang = Math.atan2(dy, dx);
            const r = 18 + Math.sin(this.time * 6) * 1.5;
            const ax = this.player.x + Math.cos(ang) * r;
            const ay = this.player.y - 2 + Math.sin(ang) * r;
            bctx.save();
            bctx.translate(ax, ay);
            bctx.rotate(ang);
            bctx.globalAlpha = this.difficulty === 'GHOST' ? 0.92 : 0.58;
            bctx.fillStyle = this.difficulty === 'GHOST' ? '#87e0b6' : '#ffd984';
            bctx.beginPath();
            bctx.moveTo(4, 0);
            bctx.lineTo(-2, -3);
            bctx.lineTo(-1, 0);
            bctx.lineTo(-2, 3);
            bctx.closePath();
            bctx.fill();
            bctx.restore();
          }
        }
      }
    }
    bctx.restore();

    // 9. UV Flash Burst overlay
    if (this.player.flashBurstAlpha > 0) {
      bctx.fillStyle = `rgba(218, 195, 255, ${(this.player.flashBurstAlpha * 0.65).toFixed(2)})`;
      bctx.fillRect(0, 0, vw, vh);
    }

    // 10. Low-sanity horizontal glitch slice (mild between 20–40%)
    if (
      this.screen === 'PLAYING' &&
      this.player.sanity < 40 &&
      this.player.sanity >= 20 &&
      Math.random() < (40 - this.player.sanity) * 0.01
    ) {
      const sliceY = Math.floor(Math.random() * vh);
      const sliceH = 3 + Math.floor(Math.random() * 6);
      const shift = Math.round((Math.random() - 0.5) * 8);
      bctx.drawImage(this.bufferCanvas, 0, sliceY, vw, sliceH, shift, sliceY, vw, sliceH);
    }

    // 11. Critical sanity (<20%): Progressive CRT glitch distortion + RGB chromatic aberration (if enabled in Settings)
    if (this.settings.crtGlitch && this.screen === 'PLAYING' && this.player.sanity < 20) {
      this.renderCriticalCrtGlitch(vw, vh);
    } else {
      // Blit crisp low-res buffer onto full-screen canvas
      this.ctx.imageSmoothingEnabled = false;
      this.ctx.drawImage(this.bufferCanvas, 0, 0, vw, vh, 0, 0, this.canvas.width, this.canvas.height);
    }

    // 12. Smooth stair transition fade between Lantai 1 & Lantai 2
    if (this.floorFadeAlpha > 0.01) {
      this.ctx.fillStyle = `rgba(7, 5, 10, ${Math.min(1, this.floorFadeAlpha).toFixed(3)})`;
      this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  private renderCriticalCrtGlitch(vw: number, vh: number): void {
    // Intensity ramps smoothly from 0 (at 20% sanity) to 1 (at 0% sanity)
    const intensity = Math.max(0, Math.min(1, (20 - this.player.sanity) / 20));
    const motionScale = this.reducedMotion ? 0.35 : 1.0;
    const pulse = 0.72 + 0.28 * Math.sin(this.time * (8 + intensity * 12));
    const spike = !this.reducedMotion && Math.random() < 0.08 + intensity * 0.24 ? 1.8 : 1.0;

    // Step A: Apply horizontal CRT tear bands onto buffer before RGB split
    const tearBands = this.reducedMotion ? 1 : Math.floor(1 + intensity * 4.5);
    if (Math.random() < 0.35 + intensity * 0.65) {
      for (let i = 0; i < tearBands; i++) {
        const sy = Math.floor(Math.random() * vh);
        const sh = 2 + Math.floor(Math.random() * (4 + intensity * 9));
        const shift = Math.round((Math.random() - 0.5) * (6 + intensity * 18) * motionScale);
        this.bufferCtx.drawImage(this.bufferCanvas, 0, sy, vw, sh, shift, sy, vw, sh);
      }
    }

    // Step B: True pixel-level RGB Chromatic Aberration (Red shifts left, Blue shifts right)
    const baseShift = Math.max(1, Math.round((1 + intensity * 3.8) * pulse * spike * motionScale));
    const srcImg = this.bufferCtx.getImageData(0, 0, vw, vh);
    const src = srcImg.data;
    if (!this.glitchOutData || this.glitchOutData.width !== vw || this.glitchOutData.height !== vh) {
      this.glitchOutData = this.glitchCtx.createImageData(vw, vh);
    }
    const dst = this.glitchOutData.data;

    const waveAmp = (0.4 + intensity * 1.8) * motionScale;
    const waveFreq = 0.14 + intensity * 0.08;
    const phase = this.time * (14 + intensity * 16);

    for (let y = 0; y < vh; y++) {
      // Subtle per-scanline chromatic wobble simulating unstable CRT horizontal sync
      const rowJitter = Math.round(Math.sin(y * waveFreq + phase) * waveAmp);
      const rOff = baseShift + rowJitter;
      const bOff = -baseShift + rowJitter;
      const rowStart = y * vw;

      for (let x = 0; x < vw; x++) {
        const i = (rowStart + x) * 4;
        const rx = Math.max(0, Math.min(vw - 1, x + rOff));
        const bx = Math.max(0, Math.min(vw - 1, x + bOff));
        const ri = (rowStart + rx) * 4;
        const bi = (rowStart + bx) * 4;

        dst[i] = src[ri]; // shifted Red
        dst[i + 1] = src[i + 1]; // centered Green
        dst[i + 2] = src[bi + 2]; // shifted Blue
        dst[i + 3] = 255;
      }
    }
    this.glitchCtx.putImageData(this.glitchOutData, 0, 0);

    // Step C: Rolling CRT tracking bar & faint horizontal interference lines
    const barY = Math.floor(((this.time * (32 + intensity * 56)) % (vh + 26)) - 13);
    const barH = 6 + Math.floor(intensity * 10);
    this.glitchCtx.fillStyle = `rgba(255, 220, 235, ${(0.04 + intensity * 0.09).toFixed(3)})`;
    this.glitchCtx.fillRect(0, barY, vw, barH);

    // Periodic static snow / color sync flicker stripes
    if (!this.reducedMotion && Math.random() < 0.25 + intensity * 0.55) {
      const snowCount = Math.floor(3 + intensity * 12);
      for (let s = 0; s < snowCount; s++) {
        const sx = Math.floor(Math.random() * vw);
        const sy = Math.floor(Math.random() * vh);
        const sw = 8 + Math.floor(Math.random() * (24 + intensity * 38));
        this.glitchCtx.fillStyle =
          s % 3 === 0
            ? `rgba(255, 70, 100, ${(0.1 + intensity * 0.2).toFixed(2)})`
            : s % 3 === 1
              ? `rgba(80, 235, 255, ${(0.08 + intensity * 0.16).toFixed(2)})`
              : `rgba(255, 255, 255, ${(0.12 + intensity * 0.2).toFixed(2)})`;
        this.glitchCtx.fillRect(sx, sy, sw, 1);
      }
    }

    // Subtle darkened alternate CRT scanline grid intensifying near 0% sanity
    this.glitchCtx.fillStyle = `rgba(6, 2, 10, ${(0.08 + intensity * 0.2).toFixed(3)})`;
    for (let y = 0; y < vh; y += 2) {
      this.glitchCtx.fillRect(0, y, vw, 1);
    }

    // Blit processed CRT glitch frame onto full-screen canvas with micro horizontal sync shake
    const syncShake =
      !this.reducedMotion && Math.random() < intensity * 0.35
        ? Math.round((Math.random() - 0.5) * intensity * 10)
        : 0;
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.fillStyle = '#050208';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.drawImage(
      this.glitchCanvas,
      0,
      0,
      vw,
      vh,
      syncShake,
      0,
      this.canvas.width,
      this.canvas.height,
    );
  }

  private renderLighting(ox: number, oy: number): void {
    const lctx = this.lightCtx;
    const vw = this.viewW;
    const vh = this.viewH;

    const breakerBonus = this.solvedPuzzles.has('breaker') ? 0.14 : 0;
    const modeLight = this.difficulty === 'GHOST' ? 0.16 : this.difficulty === 'EASY' ? 0.08 : 0;
    const baseDark = this.screen === 'TITLE' ? 0.62 : Math.min(0.92, Math.max(0.46, 0.85 - breakerBonus - modeLight));

    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, vw, vh);
    lctx.fillStyle = `rgba(8, 6, 15, ${baseDark.toFixed(2)})`;
    lctx.fillRect(0, 0, vw, vh);

    lctx.globalCompositeOperation = 'destination-out';

    const punchRadial = (wx: number, wy: number, r: number, strength = 1) => {
      const sx = wx - ox;
      const sy = wy - oy;
      if (sx < -r || sx > vw + r || sy < -r || sy > vh + r) return;
      const g = lctx.createRadialGradient(sx, sy, r * 0.12, sx, sy, r);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(0.65, `rgba(0,0,0,${strength * 0.55})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(sx, sy, r, 0, Math.PI * 2);
      lctx.fill();
    };

    // Punch warm candlelight pools
    for (const obj of this.props) {
      if (obj.kind === 'candle') {
        const fl = Math.sin(this.time * 10 + obj.tx) * 3;
        punchRadial((obj.tx + 0.5) * TILE_SIZE, obj.ty * TILE_SIZE + 4, 48 + fl, 1);
      } else if (obj.kind === 'fireplace') {
        const fl = Math.sin(this.time * 8) * 4;
        punchRadial((obj.tx + 0.5) * TILE_SIZE, obj.ty * TILE_SIZE + 8, 68 + fl, 1);
      } else if (obj.kind === 'altar') {
        punchRadial((obj.tx + 1) * TILE_SIZE, obj.ty * TILE_SIZE + 6, 56, 0.85);
      }
    }

    // Punch moonlight window glows (toggleable in Settings)
    if (this.settings.windowBeams) {
      const windows = [
        [14, 9], [21, 9], [4, 1], [8, 1], [27, 1], [31, 1], [3, 14],
        [40, 2], [45, 2], [39, 12], [46, 12],
      ];
      for (const [wx, wy] of windows) {
        punchRadial((wx + 0.5) * TILE_SIZE, (wy + 1.2) * TILE_SIZE, 38, 0.42);
      }
    }

    // Dynamic battery flicker + low sanity flicker multiplier
    const sanityDip = this.player.sanity < 38 && Math.random() < 0.08 ? 0.55 : 1.0;
    const beamFlicker =
      this.player.flashlight === 'OFF' ? 0 : this.batteryFlickerFactor * sanityDip;

    // Punch player aura & directional flashlight cone
    if (this.screen !== 'TITLE') {
      punchRadial(this.player.x, this.player.y - 2, 26, 0.85);

      if (this.player.flashlight !== 'OFF' && beamFlicker > 0.05) {
        const range = (this.player.flashlight === 'UV' ? 105 : 96) * Math.max(0.28, beamFlicker);
        const spread = (this.player.flashlight === 'UV' ? 0.58 : 0.48) * (beamFlicker < 0.45 ? 0.82 : 1.0);
        const sx = this.player.x - ox;
        const sy = this.player.y - 3 - oy;

        const g = lctx.createRadialGradient(sx, sy, 6, sx, sy, range);
        g.addColorStop(0, `rgba(0,0,0,${Math.min(1, 0.35 + beamFlicker * 0.65).toFixed(2)})`);
        g.addColorStop(0.7, `rgba(0,0,0,${(beamFlicker * 0.88).toFixed(2)})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = g;
        lctx.beginPath();
        lctx.moveTo(sx, sy);
        lctx.arc(sx, sy, range, this.player.angle - spread, this.player.angle + spread);
        lctx.closePath();
        lctx.fill();
      }
    } else {
      // Title screen eerie soft foyer illumination
      punchRadial(17.5 * TILE_SIZE, 12.5 * TILE_SIZE, 80, 0.72);
    }

    this.bufferCtx.drawImage(this.lightCanvas, 0, 0);

    // Subtle colored beam tint (amber for normal, ultraviolet for UV, dimmed when battery flickers)
    if (this.screen !== 'TITLE' && this.player.flashlight !== 'OFF' && beamFlicker > 0.08) {
      const bctx = this.bufferCtx;
      const sx = this.player.x - ox;
      const sy = this.player.y - 3 - oy;
      const range = (this.player.flashlight === 'UV' ? 102 : 90) * Math.max(0.3, beamFlicker);
      const spread = (this.player.flashlight === 'UV' ? 0.56 : 0.46) * (beamFlicker < 0.45 ? 0.82 : 1.0);
      const g = bctx.createRadialGradient(sx, sy, 4, sx, sy, range);
      if (this.player.flashlight === 'UV') {
        g.addColorStop(0, `rgba(165, 110, 255, ${(0.24 * beamFlicker).toFixed(3)})`);
        g.addColorStop(0.7, `rgba(130, 82, 240, ${(0.1 * beamFlicker).toFixed(3)})`);
        g.addColorStop(1, 'rgba(120, 70, 220, 0)');
      } else {
        // Warmer amber-orange shift when battery is dying
        const dying = this.player.battery < 22;
        g.addColorStop(
          0,
          dying
            ? `rgba(255, 178, 92, ${(0.19 * beamFlicker).toFixed(3)})`
            : `rgba(255, 214, 140, ${(0.18 * beamFlicker).toFixed(3)})`,
        );
        g.addColorStop(0.7, `rgba(255, 182, 95, ${(0.06 * beamFlicker).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255, 182, 95, 0)');
      }
      bctx.fillStyle = g;
      bctx.beginPath();
      bctx.moveTo(sx, sy);
      bctx.arc(sx, sy, range, this.player.angle - spread, this.player.angle + spread);
      bctx.closePath();
      bctx.fill();
    }

    // Floating dust motes rendered AFTER darkness so they sparkle softly inside flashlight/UV beams & air!
    const bctx = this.bufferCtx;
    if (this.settings.dustDensity > 0.01) {
      bctx.save();
      bctx.translate(-ox, -oy);
      const dustLimit = Math.floor(88 * this.settings.dustDensity);
      let dustDrawn = 0;
      for (const p of this.particles) {
        if (p.kind !== 'dust') continue;
        if (dustDrawn >= dustLimit) break;
        dustDrawn++;
        if (p.x < ox - 6 || p.x > ox + vw + 6 || p.y < oy - 6 || p.y > oy + vh + 6) continue;
        const inBeam =
          this.screen !== 'TITLE' &&
          this.player.flashlight !== 'OFF' &&
          beamFlicker > 0.2 &&
          this.isPointInFlashlight(p.x, p.y, 102 * beamFlicker, 0.56);
        const twinkle = 0.6 + 0.4 * Math.sin(this.time * 3.5 + p.life * 2.2);
        if (inBeam) {
          bctx.fillStyle = this.player.flashlight === 'UV' ? '#dcc4ff' : '#ffe8ba';
          bctx.globalAlpha = 0.55 * beamFlicker * twinkle;
        } else {
          bctx.fillStyle = p.color;
          bctx.globalAlpha = (this.currentFloor === 2 ? 0.28 : 0.16) * twinkle;
        }
        bctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      }
      bctx.restore();
      bctx.globalAlpha = 1;
    }

    // Cold spectral teal-violet dread veil when Pengarsip Tanpa Wajah nears player on Lantai 2
    if (this.screen === 'PLAYING' && this.archivistFear > 0.04) {
      const pulse = 0.8 + Math.sin(this.time * 7.5) * 0.2;
      this.bufferCtx.fillStyle = `rgba(28, 72, 98, ${(this.archivistFear * 0.28 * pulse).toFixed(3)})`;
      this.bufferCtx.fillRect(0, 0, vw, vh);
    }

    // Subtle low-sanity red edge pulse baked onto buffer
    if (this.screen === 'PLAYING' && this.player.sanity < 45) {
      const intensity = ((45 - this.player.sanity) / 45) * (0.14 + Math.sin(this.time * 4.5) * 0.06);
      this.bufferCtx.fillStyle = `rgba(110, 16, 36, ${Math.max(0, intensity).toFixed(3)})`;
      this.bufferCtx.fillRect(0, 0, vw, vh);
    }
  }

  private getObjectiveText(): string {
    if (!this.solvedPuzzles.has('clock')) {
      return 'Pecahkan teka-teki Jam Bandul di Serambi Utama (gunakan UV)';
    }
    if (!this.solvedPuzzles.has('piano')) {
      return 'Buka Ruang Musik Timur & mainkan melodi rahasia di Piano';
    }
    if (!this.solvedPuzzles.has('breaker')) {
      return 'Aktifkan Panel Listrik 9V di Gudang Tenggara (A+B+C)';
    }
    if (!this.solvedPuzzles.has('safe')) {
      return 'Buka Brankas Kepala Panti di Perpustakaan (sandi 4 digit)';
    }
    const hasDiary = (this.items.relic_diary ?? 0) > 0;
    if (!hasDiary) {
      return 'Masuki Ruang Bawah Tanah Utara & ambil Buku Harian Asli';
    }
    return 'Lakukan Ritual Pengusiran di Altar Bawah Tanah';
  }

  private getObjectiveTargetPos(): { x: number; y: number } | null {
    if (!this.solvedPuzzles.has('clock')) {
      if (!this.cluesFound.has('buku_tamu')) return { x: 13.5 * TILE_SIZE, y: 11.5 * TILE_SIZE };
      if (!this.cluesFound.has('jejak_uv_serambi')) return { x: 20.5 * TILE_SIZE, y: 11.5 * TILE_SIZE };
      return { x: 19.5 * TILE_SIZE, y: 10.5 * TILE_SIZE };
    }
    if (!this.solvedPuzzles.has('piano')) {
      const musicDoor = this.doors.find((d) => d.id === 'door_music' && d.locked);
      if (musicDoor) return { x: (musicDoor.tx + 0.5) * TILE_SIZE, y: (musicDoor.ty + 0.5) * TILE_SIZE };
      if (!this.cluesFound.has('partitur_uv')) return { x: 27.5 * TILE_SIZE, y: 2.5 * TILE_SIZE };
      return { x: 30 * TILE_SIZE, y: 4.5 * TILE_SIZE };
    }
    if (!this.solvedPuzzles.has('breaker')) {
      return { x: 32.5 * TILE_SIZE, y: 16.5 * TILE_SIZE };
    }
    if (!this.solvedPuzzles.has('safe')) {
      return { x: 2.5 * TILE_SIZE, y: 5.5 * TILE_SIZE };
    }
    if ((this.items.relic_diary ?? 0) <= 0) {
      return { x: 14.5 * TILE_SIZE, y: 4.5 * TILE_SIZE };
    }
    return { x: 18 * TILE_SIZE, y: 4.5 * TILE_SIZE };
  }

  private emitHud(): void {
    const door = this.findNearbyDoor();
    const prop = this.findNearbyProp();
    const ghostAlert: HudSnapshot['ghostAlert'] =
      this.difficulty === 'GHOST'
        ? 'AMAN'
        : this.ghost.state === 'STUNNED'
          ? 'TERKEJUT'
          : this.ghost.state === 'CHASE' || this.ghost.state === 'WINDUP'
            ? 'DIBURU'
            : Math.hypot(this.ghost.x - this.player.x, this.ghost.y - this.player.y) < 120
              ? 'WASPADA'
              : 'AMAN';

    const tutorialSteps = [
      { id: 'move', label: 'Gerakkan Joystick / WASD', done: this.tutorialFlags.moved },
      { id: 'uv', label: 'Nyalakan Lampu UV [F]', done: this.tutorialFlags.usedUV },
      { id: 'clue', label: 'Temukan 1 Bukti [E]', done: this.tutorialFlags.foundClue },
      { id: 'link', label: 'Hubungkan Bukti di Jurnal [J]', done: this.tutorialFlags.linkedDeduction },
    ];

    this.onHudUpdate({
      screen: this.screen,
      sanity: Math.round(this.player.sanity),
      battery: Math.round(this.player.battery),
      stamina: Math.round(this.player.stamina),
      emfLevel: this.player.emfLevel,
      emfActive: this.player.emfActive,
      flashlight: this.player.flashlight,
      roomName: this.player.roomName,
      inSafeZone: this.player.inSafeZone,
      ghostAlert,
      promptLabel: door ? `Buka ${door.label}` : prop ? `Periksa ${prop.label}` : null,
      promptRequiresUV: Boolean(!door && prop?.requiresUV),
      cluesFound: Array.from(this.cluesFound),
      deductionsFound: Array.from(this.deductionsFound),
      items: { ...this.items },
      solvedPuzzles: Array.from(this.solvedPuzzles),
      visitedRooms: Array.from(this.visitedRooms),
      activePuzzle: this.activePuzzle,
      dialog: this.dialog,
      whispers: this.whispers,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      flashCooldown: this.player.flashCooldown,
      pillCount: this.items.pill ?? 0,
      batteryPackCount: this.items.battery ?? 0,
      objectiveText: this.getObjectiveText(),
      gameOverReason: this.gameOverReason,
      muted: this.audio.isMuted(),
      hallucinationIntensity: this.difficulty === 'GHOST' ? 0 : Math.max(0, (60 - this.player.sanity) / 60),
      bestTimeSeconds: this.bestTimeSeconds,
      difficulty: this.difficulty,
      tutorialSteps,
      hintsRemaining: this.hintsRemaining,
      archiveUnlocked: this.archiveUnlocked,
      archiveReadIds: Array.from(this.archiveReadIds),
      currentFloor: this.currentFloor,
      archivistFear: this.archivistFear,
      fps: this.measuredFps,
      hasCheckpoint: this.hasCheckpoint,
      checkpointLabel: this.checkpointLabel,
      checkpointBanner: this.checkpointBannerTimer > 0,
      jumpscareAlpha: this.jumpscareAlpha,
    });
  }
}
