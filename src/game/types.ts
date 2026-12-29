export type GameScreen =
  | 'TITLE'
  | 'PLAYING'
  | 'PAUSED'
  | 'PUZZLE'
  | 'JOURNAL'
  | 'LAYOUT_EDIT'
  | 'VICTORY'
  | 'VICTORY_3D'
  | 'DEFEAT_3D'
  | 'GAME_OVER';

export type WeatherMode = 'storm' | 'rain' | 'calm';

export interface SpeedrunRecord {
  id: string;
  timeMs: number;
  difficulty: DifficultyMode;
  faints: number;
  cluesFound: number;
  polaroidScore: number;
  date: string;
}

export type FlashlightMode = 'OFF' | 'NORMAL' | 'UV';

export type DifficultyMode = 'GHOST' | 'EASY' | 'NORMAL' | 'HARD' | 'NIGHTMARE';

export type GameMode = 'GAME' | 'HYBRID';

export type StorySceneId =
  | 'intro'
  | 'arsip_1'
  | 'arsip_2'
  | 'arsip_3'
  | 'arsip_4'
  | 'arsip_5';

export type Direction = 'down' | 'up' | 'left' | 'right';

export type TileType =
  | 0 // void / exterior wall shadow
  | 1 // wood floor
  | 2 // hallway worn wood
  | 3 // carpet / rug red
  | 4 // stone tile (utility / basement)
  | 5 // wall top / masonry
  | 6 // wall front face (wallpaper)
  | 7 // door closed (locked/interactable)
  | 8 // door open
  | 9 // window wall
  | 10 // basement stone cracked
  | 11; // ritual chalk floor

export interface RoomDef {
  id: string;
  name: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  ambientLight: number;
}

export type PropKind =
  | 'clock'
  | 'piano'
  | 'bookshelf'
  | 'desk'
  | 'bed'
  | 'portrait'
  | 'safe'
  | 'breaker'
  | 'candle'
  | 'fireplace'
  | 'mirror'
  | 'crate'
  | 'altar'
  | 'table'
  | 'bench'
  | 'hatch'
  | 'front_door'
  | 'uv_stain'
  | 'paper'
  | 'battery'
  | 'pill'
  | 'relic'
  | 'key'
  | 'salt_line'
  | 'chair'
  | 'gramophone'
  | 'stairs_up'
  | 'stairs_down'
  | 'archive_cabinet';

export type PuzzleId =
  | 'clock'
  | 'piano'
  | 'breaker'
  | 'safe'
  | 'ritual'
  | 'archive_lock'
  | 'nurse_quiz'
  | 'cryptogram'
  | 'realtime_clock'
  | 'calendar_lock'
  | 'rotary_phone'
  | 'radio_tuner'
  | 'medicine_mix'
  | 'compass_sundial';

export const REAL_LIFE_PUZZLES: readonly PuzzleId[] = [
  'realtime_clock',
  'calendar_lock',
  'rotary_phone',
  'radio_tuner',
  'medicine_mix',
  'compass_sundial',
];

export const GAME_MODE_TOTAL_PUZZLES = 8;
export const HYBRID_MODE_TOTAL_PUZZLES = 14;
export const TOTAL_PUZZLES = HYBRID_MODE_TOTAL_PUZZLES;

export interface ArchiveDiaryDef {
  id: string;
  number: string;
  date: string;
  author: string;
  title: string;
  excerpt: string;
  body: string;
  marginalia?: string;
}

export interface ClueDef {
  id: string;
  title: string;
  room: string;
  category: 'Dokumen' | 'UV' | 'Artefak' | 'Kesaksian';
  summary: string;
  detail: string;
  uvBonus?: string;
  requiresUV?: boolean;
  codeHint?: string;
}

export interface EvidenceLinkDef {
  id: string;
  clueA: string;
  clueB: string;
  title: string;
  insight: string;
  puzzleTarget: PuzzleId;
}

export interface ItemDef {
  id: string;
  name: string;
  description: string;
  kind: 'key' | 'relic' | 'consumable' | 'part';
  usable?: 'pill' | 'battery';
}

export interface InteractableObj {
  id: string;
  tx: number; // tile x
  ty: number; // tile y
  w?: number; // tile width
  h?: number; // tile height
  solid: boolean;
  kind: PropKind;
  label: string;
  requiresUV?: boolean; // hidden unless UV beam hits it (or still faintly hinted by EMF)
  clueId?: string;
  itemId?: string;
  puzzleId?: PuzzleId;
  doorId?: string;
  safeZone?: boolean;
  examineText?: string;
  lowSanityText?: string;
  emfStrength?: number; // 1..5
  oneShot?: boolean;
  activated?: boolean;
}

export interface DoorDef {
  id: string;
  tx: number;
  ty: number;
  horizontal: boolean;
  label: string;
  locked: boolean;
  requiredItem?: string;
  requiredPuzzle?: PuzzleId;
  roomHint: string;
}

export interface WhisperMessage {
  id: number;
  text: string;
  distorted: boolean;
  xPct: number;
  yPct: number;
}

export interface DialogMessage {
  speaker: string;
  text: string;
  accent?: 'normal' | 'uv' | 'danger' | 'clue' | 'sanity';
}

export interface GhostEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  state: 'DORMANT' | 'PATROL' | 'WINDUP' | 'CHASE' | 'STUNNED';
  stateTimer: number;
  waypointIdx: number;
  alpha: number;
  facing: Direction;
  animTime: number;
  windupRatio: number;
  variant?: 'penjaga' | 'archivist';
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'dust' | 'ember' | 'uv' | 'ecto' | 'spark' | 'water';
}

export interface FloatingCallout {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface ControlItemConfig {
  id: ControlId;
  label: string;
  xPct: number; // percentage from left (0..100)
  yPct: number; // percentage from top (0..100)
  scale: number; // 0.7..1.4
  opacity: number; // 0.3..1.0
}

export type ControlId =
  | 'joystick'
  | 'interact'
  | 'light'
  | 'emf'
  | 'sprint'
  | 'journal'
  | 'item'
  | 'flash'
  | 'polaroid';

export type ControlLayoutMap = Record<ControlId, ControlItemConfig>;

export interface HudSnapshot {
  screen: GameScreen;
  sanity: number;
  battery: number;
  stamina: number;
  emfLevel: number;
  emfActive: boolean;
  flashlight: FlashlightMode;
  roomName: string;
  inSafeZone: boolean;
  ghostAlert: 'AMAN' | 'WASPADA' | 'DIBURU' | 'TERKEJUT';
  promptLabel: string | null;
  promptRequiresUV: boolean;
  cluesFound: string[];
  deductionsFound: string[];
  items: Record<string, number>;
  solvedPuzzles: PuzzleId[];
  visitedRooms: string[];
  activePuzzle: PuzzleId | null;
  dialog: DialogMessage | null;
  whispers: WhisperMessage[];
  elapsedSeconds: number;
  elapsedMs: number;
  flashCooldown: number;
  pillCount: number;
  batteryPackCount: number;
  polaroidCount: number;
  faintCount: number;
  maxFaints: number;
  faintPhase: 'none' | 'blackout' | 'waking';
  faintProgress: number;
  endingBeat: number;
  weatherMode: WeatherMode;
  objectiveText: string;
  gameOverReason: string;
  muted: boolean;
  hallucinationIntensity: number;
  bestTimeSeconds: number | null;
  difficulty: DifficultyMode;
  gameMode: GameMode;
  totalPuzzles: number;
  tutorialSteps: Array<{ id: string; label: string; done: boolean }>;
  hintsRemaining: number; // -1 = unlimited (Ghost mode)
  archiveUnlocked: boolean;
  archiveReadIds: string[];
  currentFloor: 1 | 2;
  archivistFear: number; // 0..1 proximity fear aura from Lorong Lantai 2 ghost variant
  fps: number;
  hasCheckpoint: boolean;
  checkpointLabel: string | null;
  checkpointBanner: boolean;
  jumpscareAlpha: number;
  redLightningAlpha: number;
  sanityDistortion: number;
  doorTransitionAlpha: number;
  polaroidScore: number;
  pointerLocked: boolean;
  minimap: {
    px: number;
    py: number;
    yaw: number;
    floor: 1 | 2;
    ghostX: number;
    ghostY: number;
    ghostNear: boolean;
  };
}

export type GraphicsPreset = 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA';
export type TargetFpsOption = 30 | 60 | 90 | 120;

export interface GameSettings {
  graphicsPreset: GraphicsPreset;
  targetFps: TargetFpsOption;
  renderScale: number; // 0.65..1.25 pixel buffer sharpness multiplier
  dustDensity: number; // 0..1.4 multiplier for ambient dust particles
  scanlines: boolean;
  crtGlitch: boolean;
  windowBeams: boolean;
  showFps: boolean;
  speedrunTimer: boolean;
  weatherMode: WeatherMode;
  ambientPreset: 'classic' | 'binaural' | 'whispers';
}

