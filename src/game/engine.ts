import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { HorrorAudio } from './audio';
import { recordSpeedrun } from './leaderboard';
import {
  buildGhost3D,
  buildProp3D,
  createMaterialLibrary,
  type AnimatedPropRef,
  type GhostModel3D,
  type MaterialLibrary,
} from './models3d';
import { DEFAULT_SETTINGS, isLegacyLowEndDevice, loadSavedSettings } from './settings';
import { createProceduralTextures, type ProceduralTextureSet } from './textures3d';
import type {
  DialogMessage,
  DifficultyMode,
  Direction,
  DoorDef,
  FlashlightMode,
  GameMode,
  GameScreen,
  GameSettings,
  GhostEntity,
  HudSnapshot,
  InteractableObj,
  PuzzleId,
  TileType,
  WhisperMessage,
} from './types';
import {
  GAME_MODE_TOTAL_PUZZLES,
  HYBRID_MODE_TOTAL_PUZZLES,
  REAL_LIFE_PUZZLES,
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
const GAME_MODE_KEY = 'arsip_kenanga_gamemode_v1';

function loadSavedGameMode(): GameMode {
  try {
    const raw = localStorage.getItem(GAME_MODE_KEY);
    if (raw === 'GAME' || raw === 'HYBRID') return raw;
  } catch {
    // ignore
  }
  return 'HYBRID';
}

// 1 game tile = 2.6 meters in 3D world space (spacious claustrophobic L4D corridor feel)
const CELL = 2.6;
const WALL_H = 3.65;
const EYE_H = 1.62;
const TO_3D = CELL / TILE_SIZE;

// Pre-allocated GC-free math helpers
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _dirVec = new THREE.Vector3();

const HORROR_POST_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uDistortion: { value: 0 },
    uRedFlash: { value: 0 },
    uWhiteFlash: { value: 0 },
    uJumpscare: { value: 0 },
    uGrain: { value: 0.055 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uDistortion;
    uniform float uRedFlash;
    uniform float uWhiteFlash;
    uniform float uJumpscare;
    uniform float uGrain;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 uv = vUv;
      vec2 centered = uv - 0.5;
      float dist = length(centered);

      // Subtle barrel warp escalating at critical sanity / jumpscare
      float warpAmt = (uDistortion * 0.16 + uJumpscare * 0.28);
      uv += centered * (dist * dist) * warpAmt;

      // Intense horizontal glitch tearing slices when sanity < 30% or jumpscare active
      float sliceBand = floor(uv.y * 28.0 + uTime * 19.0);
      float sliceNoise = rand(vec2(sliceBand, floor(uTime * 16.0)));
      float tearChance = 0.90 - uDistortion * 0.28 - uJumpscare * 0.44;
      if (sliceNoise > tearChance && (uDistortion > 0.08 || uJumpscare > 0.04)) {
        uv.x += (rand(vec2(sliceBand, uTime)) - 0.5) * (0.045 * uDistortion + 0.095 * uJumpscare);
      }

      // Clamp uv cleanly
      uv = clamp(uv, 0.002, 0.998);

      // Chromatic aberration RGB split
      float ca = 0.0018 + uDistortion * 0.014 + uJumpscare * 0.026;
      float r = texture2D(tDiffuse, clamp(uv + vec2(ca, 0.0), 0.0, 1.0)).r;
      float g = texture2D(tDiffuse, uv).g;
      float b = texture2D(tDiffuse, clamp(uv - vec2(ca, 0.0), 0.0, 1.0)).b;
      vec3 col = vec3(r, g, b);

      // Left 4 Dead gritty desaturated sickly film color grade
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(luma), col, 0.72 - uDistortion * 0.22);
      col *= vec3(0.95, 1.02, 0.94);

      // Contrast punch
      col = smoothstep(0.02, 0.96, col);

      // Dramatic pulsing crimson edge vignette during critical sanity / jumpscare
      float vig = smoothstep(0.32, 0.88, dist);
      vec3 vigColor = mix(vec3(0.02, 0.03, 0.03), vec3(0.55, 0.03, 0.06), clamp(uDistortion * 0.9 + uJumpscare, 0.0, 1.0));
      col = mix(col, vigColor, vig * (0.58 + uDistortion * 0.35 + uJumpscare * 0.32));

      // Red lightning flash wash
      col = mix(col, vec3(0.98, 0.10, 0.14), clamp(uRedFlash * 0.72, 0.0, 0.82));

      // Polaroid / UV Stun white-violet flash
      col = mix(col, vec3(0.94, 0.93, 1.0), clamp(uWhiteFlash, 0.0, 0.92));

      // Animated film grain static (stronger at low sanity!)
      float grain = (rand(uv * vec2(640.0, 360.0) + fract(uTime * 11.3)) - 0.5) * (uGrain + uDistortion * 0.14 + uJumpscare * 0.18);
      col += grain;

      // Subtle scanlines
      col -= sin(uv.y * 540.0) * (0.015 + uJumpscare * 0.04);

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};

interface Floor2Checkpoint {
  savedAt: string;
  difficulty: DifficultyMode;
  gameMode?: GameMode;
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
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private audio = new HorrorAudio();

  // Three.js core
  private isSoftwareGl = false;
  private isLegacyLowEnd = false;
  private isMobile = false;
  private fastMobileMode = false;
  private drsScale = 1.0;
  private drsAccumTime = 0;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private postPass: ShaderPass | null = null;
  private tex!: ProceduralTextureSet;
  private mats!: MaterialLibrary;
  private pmremGenerator: THREE.PMREMGenerator | null = null;
  private roomLightPool: THREE.PointLight[] = [];
  private roomFixtureMeta: Array<{ x: number; z: number; color: number; intensity: number; phase: number; broken: boolean }> = [];

  // Dynamic 3D scene groups & meshes
  private worldGroup = new THREE.Group();
  private doorMeshes = new Map<
    string,
    {
      group: THREE.Group;
      hinge: THREE.Group;
      openTarget: number;
      currentOpen: number;
      swingSign: number;
      swingAngle: number;
    }
  >();
  private propRefs = new Map<string, { obj: InteractableObj; anim: AnimatedPropRef }>();
  private windowMats: THREE.MeshBasicMaterial[] = [];
  private ceilingLights: Array<{ light: THREE.PointLight; baseIntensity: number; bulbMat: THREE.MeshBasicMaterial; phase: number; broken: boolean }> = [];
  private dustPoints: THREE.Points | null = null;
  private rainGroup: THREE.Group | null = null;
  private rainSheets: THREE.LineSegments[] = [];
  private lastRainSpeed = 0;

  // 3D Ending Cutscene rigs (reuses existing WebGL context — zero extra overhead)
  private endingGroup = new THREE.Group();
  private victoryRig = new THREE.Group();
  private defeatRig = new THREE.Group();
  private sealRings: THREE.Mesh[] = [];
  private sealGhost: GhostModel3D | null = null;
  private soulGhost: GhostModel3D | null = null;
  private soulOrbs: THREE.Mesh[] = [];

  // Player Lights (L4D tactical flashlight + UV blacklight)
  private flashlight: THREE.SpotLight;
  private flashlightTarget = new THREE.Object3D();
  private flashlightFill: THREE.PointLight;
  private jumpscareLight: THREE.PointLight;
  private hemiLight: THREE.HemisphereLight;
  private lightningDirLight: THREE.DirectionalLight;
  private redStormLight: THREE.PointLight;

  // 3D Ghost models
  private ghostModel: GhostModel3D;
  private archivistModel: GhostModel3D;
  private shadowModel: GhostModel3D;
  private lungeGhostModel: GhostModel3D;

  // Loop & lifecycle
  private rafId = 0;
  private timerId = 0;
  private disposed = false;
  private lastTs = 0;
  private hudThrottleTimer = 0;
  private measuredFps = 60;
  private fpsFrameCount = 0;
  private fpsAccumMs = 0;
  private time = 0;
  private elapsedSeconds = 0;

  // Game state
  private screen: GameScreen = 'TITLE';
  private difficulty: DifficultyMode = 'GHOST';
  private gameMode: GameMode = loadSavedGameMode();
  private map: TileType[][] = createInitialMap();
  private doors: DoorDef[] = createInitialDoors();
  private props: InteractableObj[] = this.getFilteredInteractables();
  private bestTimeSeconds: number | null = null;
  private tutorialFlags = {
    moved: false,
    usedUV: false,
    foundClue: false,
    linkedDeduction: false,
  };
  private hintsRemaining = -1;

  // Player state (x, y in original 2D pixel coords for 100% compatibility with worldData waypoints!)
  private player = {
    x: 17.5 * TILE_SIZE,
    y: 13.5 * TILE_SIZE,
    yaw: 0, // 0 = facing -Z (North / up)
    pitch: -0.02,
    dir: 'up' as Direction,
    sanity: 100,
    battery: 100,
    stamina: 100,
    flashlight: 'NORMAL' as FlashlightMode,
    emfActive: true,
    emfLevel: 1,
    invulnTimer: 0,
    flashCooldown: 0,
    flashBurstAlpha: 0,
    inSafeZone: false,
    roomId: 'foyer',
    roomName: 'Serambi Utama',
    bobPhase: 0,
  };

  // Progression
  private cluesFound = new Set<string>();
  private deductionsFound = new Set<string>();
  private items: Record<string, number> = { pill: 1, battery: 1 };
  private solvedPuzzles = new Set<PuzzleId>();
  private visitedRooms = new Set<string>(['foyer']);
  private activePuzzle: PuzzleId | null = null;
  private archiveUnlocked = false;
  private archiveReadIds = new Set<string>();
  private polaroidCount = 4;
  private polaroidScore = 0;
  private currentFloor: 1 | 2 = 1;
  private settings: GameSettings = { ...DEFAULT_SETTINGS };

  // Checkpoint, Lightning & Dramatic Jumpscare state
  private hasCheckpoint = false;
  private checkpointLabel: string | null = null;
  private checkpointBannerTimer = 0;
  private jumpscareAlpha = 0;
  private jumpscareTimer = 0;
  private redLightningAlpha = 0;
  private redLightningTimer = 0;
  private stormLightningAlpha = 0;
  private stormLightningTimer = 7.5;
  private corridorScareTimer = 17;
  private sanityTerrorTimer = 6.5;
  private sanityDistortion = 0;
  private shakeMag = 0;
  private whiteFlashAlpha = 0;
  private faintCount = 0;
  private readonly maxFaints = 5;
  private faintPhase: 'none' | 'blackout' | 'waking' = 'none';
  private faintTimer = 0;
  private faintProgress = 0;
  private endingTime = 0;
  private endingBeat = 0;
  private lastWinColorHash = -1;
  private doorAnimActive = false;
  private doorAnimTimer = 0;
  private doorAnimDuration = 0.6;
  private doorAnimFromX = 0;
  private doorAnimFromY = 0;
  private doorAnimToX = 0;
  private doorAnimToY = 0;
  private doorAnimFade = 0;
  private doorAnimCooldown = 0;
  private lastDoorTileKey = '';
  private lastFrameRenderTs = 0;

  // UI feedback
  private dialog: DialogMessage | null = null;
  private dialogTimer = 0;
  private whispers: WhisperMessage[] = [];
  private whisperTimer = 4.5;
  private whisperIdCounter = 1;
  private gameOverReason = '';

  // Ghosts
  private ghost: GhostEntity = {
    x: 10.5 * TILE_SIZE,
    y: 13.5 * TILE_SIZE,
    vx: 0,
    vy: 0,
    state: 'PATROL',
    stateTimer: 0,
    waypointIdx: 0,
    alpha: 0.9,
    facing: 'right',
    animTime: 0,
    windupRatio: 0,
  };
  private archivist: GhostEntity = {
    x: 42.5 * TILE_SIZE,
    y: 8.5 * TILE_SIZE,
    vx: 0,
    vy: 0,
    state: 'PATROL',
    stateTimer: 0,
    waypointIdx: 0,
    alpha: 0.92,
    facing: 'down',
    animTime: 0,
    windupRatio: 0,
    variant: 'archivist',
  };
  private archivistFear = 0;
  private archivistStingerCooldown = 0;
  private archivistWhisperCooldown = 2.5;
  private archivistPauseTimer = 0;
  private ghostRoamX = 12 * TILE_SIZE;
  private ghostRoamY = 12 * TILE_SIZE;
  private ghostRoamTimer = 0;
  private ghostChaseMemory = 0;
  private ghostLastSeenX = 12 * TILE_SIZE;
  private ghostLastSeenY = 12 * TILE_SIZE;
  private archivistRoamX = 42.5 * TILE_SIZE;
  private archivistRoamY = 10 * TILE_SIZE;
  private archivistRoamTimer = 0;
  private archivistChaseMemory = 0;
  private archivistLastSeenX = 42.5 * TILE_SIZE;
  private archivistLastSeenY = 10 * TILE_SIZE;
  private shadowActive = false;
  private shadowTimer = 0;
  private shadowX = 0;
  private shadowZ = 0;

  // Input state
  private keys = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private touchSprint = false;
  private pointerLocked = false;
  private lookDragging = false;
  private lookPointerId: number | null = null;
  private lastLookX = 0;
  private lastLookY = 0;
  private isLandscapeRotated = false;
  private reducedMotion = false;

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.canvas = canvas;
    this.onHudUpdate = onHudUpdate;

    // Detect software WebGL by GPU renderer string (never UA)
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    this.isLegacyLowEnd = isLegacyLowEndDevice();
    this.isMobile =
      typeof window !== 'undefined' &&
      (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') ||
        window.matchMedia?.('(pointer: coarse)').matches ||
        navigator.maxTouchPoints > 0);
    this.settings = loadSavedSettings();
    const fastMode =
      this.isSoftwareGl ||
      this.isLegacyLowEnd ||
      this.settings.graphicsPreset === 'LOW' ||
      (this.isMobile && this.settings.graphicsPreset !== 'ULTRA');
    this.fastMobileMode = fastMode;
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('perf-lite', fastMode);
    }
    try {
      const saved = localStorage.getItem(BEST_TIME_KEY);
      if (saved) this.bestTimeSeconds = Number(saved);
    } catch {
      // ignore
    }
    this.loadCheckpointMeta();

    // Renderer tuned for silky zero-lag 120 FPS on ALL phones, Android devices, and desktop GPUs
    const isHighQuality =
      !this.isSoftwareGl &&
      !this.isLegacyLowEnd &&
      !this.isMobile &&
      (this.settings.graphicsPreset === 'HIGH' || this.settings.graphicsPreset === 'ULTRA');
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: isHighQuality,
      powerPreference: 'high-performance',
      precision: fastMode ? 'mediump' : 'highp',
      stencil: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = fastMode ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = fastMode ? 1.05 : 1.18;
    const capDpr = this.isSoftwareGl
      ? 1
      : this.settings.graphicsPreset === 'LOW' || this.isLegacyLowEnd
        ? 0.72
        : this.isMobile
          ? this.settings.graphicsPreset === 'ULTRA'
            ? 1.25
            : this.settings.graphicsPreset === 'HIGH'
              ? 0.95
              : 0.82
          : this.settings.graphicsPreset === 'ULTRA'
            ? 1.5
            : this.settings.graphicsPreset === 'HIGH'
              ? 1.2
              : 0.95;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, capDpr));
    this.renderer.shadowMap.enabled = isHighQuality;
    this.renderer.shadowMap.type = THREE.BasicShadowMap;
    this.renderer.setClearColor(0x070a09, 1);

    // Scene + L4D sickly dark green-slate atmospheric fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070a09);
    this.scene.fog = new THREE.FogExp2(0x090d0b, fastMode ? 0.072 : 0.068);

    // Studio PBR environment reflection (desktop HIGH/ULTRA only — skipped on ALL mobile to eliminate cubemap lag!)
    if (!fastMode) {
      this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    }

    // Perspective camera (First-Person survival horror lens)
    this.camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.1, fastMode ? 62 : 110);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // Procedural textures & materials (anisotropy capped to 1 on fast/mobile mode)
    const maxAniso = fastMode ? 1 : this.renderer.capabilities.getMaxAnisotropy();
    this.tex = createProceduralTextures(maxAniso);
    this.mats = createMaterialLibrary(this.tex);

    // Warm/cool contrast base lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x526b78, 0x2c221a, fastMode ? 0.92 : 0.52);
    this.scene.add(this.hemiLight);

    this.lightningDirLight = new THREE.DirectionalLight(0x9bd2ff, 0.25);
    this.lightningDirLight.position.set(14, 24, -18);
    this.scene.add(this.lightningDirLight);

    this.redStormLight = new THREE.PointLight(0xff1826, 0, 26, 1.4);
    this.scene.add(this.redStormLight);

    // Player tactical flashlight (mounted to camera with smooth cone; shadows desktop HIGH/ULTRA only)
    this.flashlight = new THREE.SpotLight(0xffecc9, 44, 30, Math.PI / 5.2, 0.56, 1.25);
    this.flashlight.position.set(0.18, -0.14, -0.05);
    this.flashlight.castShadow = isHighQuality;
    this.flashlight.shadow.mapSize.set(512, 512);
    this.flashlight.shadow.bias = -0.0005;
    this.flashlight.shadow.normalBias = 0.025;
    this.flashlightTarget.position.set(0, -0.06, -6);
    this.camera.add(this.flashlight);
    this.camera.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    // Soft close fill so nearby walls/props are legible even in tight corners
    this.flashlightFill = new THREE.PointLight(0xffdfb0, 1.65, 9, 1.8);
    this.flashlightFill.position.set(0, -0.05, 0.1);
    this.camera.add(this.flashlightFill);

    // Jumpscare close crimson strobe light
    this.jumpscareLight = new THREE.PointLight(0xff1824, 0, 8, 1.4);
    this.jumpscareLight.position.set(0, -0.05, -0.45);
    this.camera.add(this.jumpscareLight);

    // Build 3D ghost models
    this.ghostModel = buildGhost3D('penjaga');
    this.archivistModel = buildGhost3D('archivist');
    this.shadowModel = buildGhost3D('shadow');
    this.shadowModel.group.visible = false;
    this.lungeGhostModel = buildGhost3D('penjaga');
    this.lungeGhostModel.group.visible = false;
    this.lungeGhostModel.group.position.set(0, -1.92, -1.08);
    this.lungeGhostModel.group.rotation.y = Math.PI;
    this.camera.add(this.lungeGhostModel.group);

    this.scene.add(this.worldGroup);
    this.scene.add(this.ghostModel.group);
    this.scene.add(this.archivistModel.group);
    this.scene.add(this.shadowModel.group);

    // Build 3D environment from worldData map + lightweight ending cutscene rigs
    this.buildWorld3D();
    this.buildAtmosphericParticles();
    this.buildWindowRain();
    this.buildEndingCutsceneRigs();
    this.endingGroup.visible = false;
    this.scene.add(this.endingGroup);

    // Post-processing pipeline (desktop HIGH/ULTRA only — completely skipped on mobile/Android for zero lag!)
    if (!fastMode) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.postPass = new ShaderPass(HORROR_POST_SHADER);
      this.composer.addPass(this.postPass);
    }

    // Pre-warm shaders on GPU
    if (isHighQuality) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Attach listeners
    this.bindEvents();
    this.resize();
    this.emitHud();
  }

  // === WORLD BUILDER (exact 1:1 mapping of worldData.ts into 3D Left 4 Dead architecture) ===
  private buildWorld3D(): void {
    // Clear previous world
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.doorMeshes.clear();
    this.propRefs.clear();
    this.windowMats = [];
    this.ceilingLights = [];

    const isWalkable = (tx: number, ty: number) => {
      if (tx < 0 || tx >= MAP_W || ty < 0 || ty >= MAP_H) return false;
      const t = this.map[ty][tx];
      return t === 1 || t === 2 || t === 3 || t === 4 || t === 7 || t === 8 || t === 10 || t === 11;
    };

    // Use lightweight MeshLambertMaterial on mobile / low-end GPUs (3x-5x faster fragment shader, full dynamic lighting!)
    const useFastMats = this.fastMobileMode;
    const makeSurfaceMat = (
      map: THREE.Texture,
      bumpMap?: THREE.Texture,
      bumpScale = 0.05,
      roughnessMap?: THREE.Texture,
      roughness = 0.85,
      metalness = 0.05,
      color?: number,
    ): THREE.Material => {
      if (useFastMats) {
        return new THREE.MeshLambertMaterial({ map, color: color ?? 0xffffff });
      }
      return new THREE.MeshStandardMaterial({
        map,
        bumpMap,
        bumpScale,
        roughnessMap,
        roughness,
        metalness,
        color: color ?? 0xffffff,
      });
    };

    const floorMats: Record<number, THREE.Material> = {
      1: makeSurfaceMat(this.tex.woodFloor, this.tex.woodFloorBump, 0.04, this.tex.woodFloorRough, 0.72, 0.08),
      2: makeSurfaceMat(this.tex.hallWood, this.tex.woodFloorBump, 0.045, this.tex.woodFloorRough, 0.68, 0.1),
      3: makeSurfaceMat(this.tex.rugCrimson, undefined, 0, undefined, 0.94, 0.02),
      4: makeSurfaceMat(this.tex.stoneFloor, this.tex.stoneBump, 0.06, undefined, 0.66, 0.14),
      10: makeSurfaceMat(this.tex.stoneFloor, this.tex.stoneBump, 0.08, undefined, 0.62, 0.15, 0x878d8a),
      11: makeSurfaceMat(this.tex.chalkFloor, this.tex.stoneBump, 0.05, undefined, 0.78, 0.08),
    };

    const ceilingMat = makeSurfaceMat(this.tex.ceilingGrime, undefined, 0, undefined, 0.95, 0.0);
    const wallMat = makeSurfaceMat(this.tex.wallpaper, this.tex.wallpaperBump, 0.05, undefined, 0.9, 0.02);
    const brickMat = makeSurfaceMat(this.tex.brickWall, this.tex.stoneBump, 0.06, undefined, 0.88, 0.05);
    const pillarMat = useFastMats
      ? new THREE.MeshLambertMaterial({ color: 0x261d17 })
      : new THREE.MeshStandardMaterial({
          color: 0x261d17,
          roughness: 0.78,
          metalness: 0.08,
        });

    const floorGeo = new THREE.PlaneGeometry(CELL, CELL);
    const ceilGeo = new THREE.PlaneGeometry(CELL, CELL);
    const wallGeo = new THREE.BoxGeometry(CELL, WALL_H, CELL);
    const trimGeo = new THREE.BoxGeometry(CELL + 0.04, 0.18, CELL + 0.04);

    // Group floor tiles by material with InstancedMesh for silky-smooth draw calls!
    const tileBuckets = new Map<number, THREE.Vector3[]>();
    const ceilPositions: THREE.Vector3[] = [];
    const wallPositions: THREE.Vector3[] = [];
    const brickPositions: THREE.Vector3[] = [];

    for (let ty = 0; ty < MAP_H; ty++) {
      for (let tx = 0; tx < MAP_W; tx++) {
        const t = this.map[ty][tx];
        const wx = (tx + 0.5) * CELL;
        const wz = (ty + 0.5) * CELL;

        if (isWalkable(tx, ty)) {
          const floorKey = t === 7 || t === 8 ? 2 : t;
          if (!tileBuckets.has(floorKey)) tileBuckets.set(floorKey, []);
          tileBuckets.get(floorKey)!.push(new THREE.Vector3(wx, 0, wz));
          ceilPositions.push(new THREE.Vector3(wx, WALL_H, wz));
        } else if (t === 5 || t === 6 || t === 9) {
          // Only instantiate walls adjacent to walkable tiles to save tons of geometry!
          let adj = false;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (isWalkable(tx + dx, ty + dy)) adj = true;
            }
          }
          if (!adj) continue;

          if (t === 9) {
            // Rain-lashed stormy window wall!
            const wMat = new THREE.MeshBasicMaterial({ map: this.tex.windowRain, color: 0x7ea2bf });
            this.windowMats.push(wMat);
            const winMesh = new THREE.Mesh(new THREE.BoxGeometry(CELL, WALL_H * 0.68, CELL), wMat);
            winMesh.position.set(wx, WALL_H * 0.56, wz);
            this.worldGroup.add(winMesh);

            const sill = new THREE.Mesh(new THREE.BoxGeometry(CELL, WALL_H * 0.24, CELL), wallMat);
            sill.position.set(wx, WALL_H * 0.12, wz);
            const lintel = new THREE.Mesh(new THREE.BoxGeometry(CELL, WALL_H * 0.12, CELL), pillarMat);
            lintel.position.set(wx, WALL_H * 0.94, wz);
            this.worldGroup.add(sill, lintel);
          } else {
            const isBasement = tx >= 11 && tx <= 24 && ty <= 8;
            if (isBasement) brickPositions.push(new THREE.Vector3(wx, WALL_H / 2, wz));
            else wallPositions.push(new THREE.Vector3(wx, WALL_H / 2, wz));
          }
        }
      }
    }

    const dummy = new THREE.Object3D();

    const highShadow =
      !this.isSoftwareGl &&
      !this.isLegacyLowEnd &&
      (this.settings.graphicsPreset === 'HIGH' || this.settings.graphicsPreset === 'ULTRA');

    tileBuckets.forEach((positions, key) => {
      const mat = floorMats[key] ?? floorMats[1];
      const inst = new THREE.InstancedMesh(floorGeo, mat, positions.length);
      inst.receiveShadow = highShadow;
      inst.matrixAutoUpdate = false;
      positions.forEach((p, i) => {
        dummy.position.copy(p);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.updateMatrix();
      inst.computeBoundingSphere();
      this.worldGroup.add(inst);
    });

    if (ceilPositions.length > 0) {
      const cInst = new THREE.InstancedMesh(ceilGeo, ceilingMat, ceilPositions.length);
      cInst.matrixAutoUpdate = false;
      ceilPositions.forEach((p, i) => {
        dummy.position.copy(p);
        dummy.rotation.set(Math.PI / 2, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        cInst.setMatrixAt(i, dummy.matrix);
      });
      cInst.instanceMatrix.needsUpdate = true;
      cInst.updateMatrix();
      cInst.computeBoundingSphere();
      this.worldGroup.add(cInst);
    }

    const addWallInstanced = (positions: THREE.Vector3[], mat: THREE.Material) => {
      if (positions.length === 0) return;
      const inst = new THREE.InstancedMesh(wallGeo, mat, positions.length);
      inst.castShadow = highShadow;
      inst.receiveShadow = highShadow;
      inst.matrixAutoUpdate = false;
      const crownInst = new THREE.InstancedMesh(trimGeo, pillarMat, positions.length);
      crownInst.matrixAutoUpdate = false;
      positions.forEach((p, i) => {
        dummy.position.copy(p);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
        dummy.position.set(p.x, WALL_H - 0.09, p.z);
        dummy.updateMatrix();
        crownInst.setMatrixAt(i, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      crownInst.instanceMatrix.needsUpdate = true;
      inst.updateMatrix();
      crownInst.updateMatrix();
      inst.computeBoundingSphere();
      crownInst.computeBoundingSphere();
      this.worldGroup.add(inst, crownInst);
    };
    addWallInstanced(wallPositions, wallMat);
    addWallInstanced(brickPositions, brickMat);

    // Overhead flickering L4D tungsten/fluorescent ceiling fixtures in key rooms
    const fixtureRooms = [
      { id: 'foyer', cx: 17.5, cz: 13.0, color: 0xffd19c, intensity: 9.5 },
      { id: 'library', cx: 5.5, cz: 6.0, color: 0xffe0b2, intensity: 6.5 },
      { id: 'music', cx: 29.5, cz: 6.0, color: 0xc9deeb, intensity: 6.2 },
      { id: 'dorm', cx: 5.5, cz: 19.0, color: 0xc4d8d2, intensity: 4.8 },
      { id: 'utility', cx: 29.5, cz: 19.0, color: 0x9bd1c5, intensity: 5.2 },
      { id: 'basement', cx: 17.5, cz: 4.5, color: 0xff705a, intensity: 7.0 },
      { id: 'archive_f2', cx: 42.5, cz: 7.0, color: 0x9ee0f0, intensity: 6.8 },
      { id: 'hall_f2', cx: 42.5, cz: 16.0, color: 0x82b8cc, intensity: 4.5 },
    ];
    const lowEndBuild = this.fastMobileMode;
    this.ceilingLights = [];
    this.roomLightPool = [];
    this.roomFixtureMeta = [];
    fixtureRooms.forEach((f, idx) => {
      const fx = f.cx * CELL;
      const fz = f.cz * CELL;
      const canopy = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.34, 0.14, lowEndBuild ? 6 : 12),
        this.mats.rustIron,
      );
      canopy.position.set(fx, WALL_H - 0.07, fz);
      canopy.matrixAutoUpdate = false;
      canopy.updateMatrix();
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.44, lowEndBuild ? 4 : 6), this.mats.ebony);
      cord.position.set(fx, WALL_H - 0.34, fz);
      cord.matrixAutoUpdate = false;
      cord.updateMatrix();
      const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.08, lowEndBuild ? 6 : 8), this.mats.rustIron);
      socket.position.set(fx, WALL_H - 0.52, fz);
      socket.matrixAutoUpdate = false;
      socket.updateMatrix();
      const bulbMat = new THREE.MeshBasicMaterial({ color: f.color });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, lowEndBuild ? 6 : 10, lowEndBuild ? 6 : 10), bulbMat);
      bulb.position.set(fx, WALL_H - 0.62, fz);
      bulb.matrixAutoUpdate = false;
      bulb.updateMatrix();
      this.worldGroup.add(canopy, cord, socket, bulb);

      const broken = idx === 3 || idx === 4 || idx === 7;
      this.roomFixtureMeta.push({ x: fx, z: fz, color: f.color, intensity: f.intensity, phase: idx * 1.7, broken });
      if (!lowEndBuild) {
        const pl = new THREE.PointLight(f.color, f.intensity, 18, 1.5);
        pl.position.set(fx, WALL_H - 0.72, fz);
        this.worldGroup.add(pl);
        this.ceilingLights.push({
          light: pl,
          baseIntensity: f.intensity,
          bulbMat,
          phase: idx * 1.7,
          broken,
        });
      }
    });
    if (lowEndBuild) {
      // 2-slot reusable PointLight pool slashes Android < 10 fragment shader lights from 14 to 2!
      for (let i = 0; i < 2; i++) {
        const pooled = new THREE.PointLight(0xffd19c, 6.5, 20, 1.4);
        pooled.position.set(17.5 * CELL, WALL_H - 0.72, 13.0 * CELL);
        this.worldGroup.add(pooled);
        this.roomLightPool.push(pooled);
      }
    }

    // Wall-flush Hinged 3D Doors with full-depth wall headers, side jambs & thresholds
    const DOOR_H = WALL_H * 0.84;
    const HEADER_H = WALL_H - DOOR_H;
    const frameDepth = CELL * 0.92;
    const woodFrameMat = new THREE.MeshStandardMaterial({
      color: 0x261a14,
      roughness: 0.78,
      metalness: 0.08,
    });
    const ironFrameMat = new THREE.MeshStandardMaterial({
      color: 0x212428,
      roughness: 0.52,
      metalness: 0.78,
    });
    const headerGeo = new THREE.BoxGeometry(CELL + 0.04, HEADER_H + 0.04, CELL);
    const jambGeo = new THREE.BoxGeometry(0.16, DOOR_H, frameDepth);
    const casingTopGeo = new THREE.BoxGeometry(CELL + 0.06, 0.16, frameDepth + 0.12);
    const sillGeo = new THREE.BoxGeometry(CELL + 0.04, 0.045, frameDepth + 0.06);

    const isWallAt = (x: number, y: number) => {
      const t = this.map[y]?.[x];
      return t === 5 || t === 6 || t === 9;
    };

    for (const d of this.doors) {
      const group = new THREE.Group();
      const wx = (d.tx + 0.5) * CELL;
      const wz = (d.ty + 0.5) * CELL;
      group.position.set(wx, 0, wz);

      const isIron = d.id.startsWith('door_basement');
      const isDoubleLeft = d.id === 'door_basement_1';
      const isDoubleRight = d.id === 'door_basement_2';
      const headerMat = isIron ? brickMat : wallMat;
      const trimMat = isIron ? ironFrameMat : woodFrameMat;

      // Full-depth overhead wall lintel closing the gap cleanly up to the ceiling
      const header = new THREE.Mesh(headerGeo, headerMat);
      header.position.set(0, DOOR_H + HEADER_H * 0.5, 0);
      header.receiveShadow = !lowEndBuild;
      const casingTop = new THREE.Mesh(casingTopGeo, trimMat);
      casingTop.position.set(0, DOOR_H + 0.06, 0);
      const sill = new THREE.Mesh(sillGeo, isIron ? ironFrameMat : this.mats.darkWood);
      sill.position.set(0, 0.022, 0);
      group.add(header, casingTop, sill);

      // Flush side jambs anchored straight into the flanking walls (no center post on double basement gate!)
      if (!isDoubleRight) {
        const jambL = new THREE.Mesh(jambGeo, trimMat);
        jambL.position.set(-CELL * 0.5 + 0.06, DOOR_H * 0.5, 0);
        group.add(jambL);
      }
      if (!isDoubleLeft) {
        const jambR = new THREE.Mesh(jambGeo, trimMat);
        jambR.position.set(CELL * 0.5 - 0.06, DOOR_H * 0.5, 0);
        group.add(jambR);
      }

      // Hinged door leaf fitted tightly inside the frame
      const dMat = new THREE.MeshStandardMaterial({
        map: isIron ? this.tex.doorIron : this.tex.doorWood,
        roughness: isIron ? 0.58 : 0.78,
        metalness: isIron ? 0.75 : 0.08,
      });
      const leafW = isDoubleLeft || isDoubleRight ? CELL * 0.94 : CELL - 0.24;
      const hinge = new THREE.Group();
      const hingeOnRight = isDoubleRight;
      hinge.position.set(hingeOnRight ? CELL * 0.5 - 0.1 : -CELL * 0.5 + 0.1, 0, 0);

      const leafOffsetX = hingeOnRight ? -leafW * 0.5 : leafW * 0.5;
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, DOOR_H - 0.04, 0.18), dMat);
      leaf.position.set(leafOffsetX, (DOOR_H - 0.04) * 0.5 + 0.02, 0);
      leaf.castShadow = !lowEndBuild;
      leaf.receiveShadow = !lowEndBuild;

      // Iron hinge straps mounted where leaf meets jamb
      const strapGeo = new THREE.BoxGeometry(0.24, 0.06, 0.21);
      const strapX = hingeOnRight ? -0.1 : 0.1;
      const strapTop = new THREE.Mesh(strapGeo, ironFrameMat);
      strapTop.position.set(strapX, DOOR_H * 0.72, 0);
      const strapBot = strapTop.clone();
      strapBot.position.y = DOOR_H * 0.24;

      // Double-sided brass handle + lock escutcheon plate
      const handleX = hingeOnRight ? -leafW * 0.84 : leafW * 0.84;
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.26, 0.22), this.mats.brass);
      plate.position.set(handleX, 1.12, 0);
      const handle = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), this.mats.brass);
      handle.position.set(handleX, 1.15, 0.14);
      const handleBack = handle.clone();
      handleBack.position.z = -0.14;

      hinge.add(leaf, strapTop, strapBot, plate, handle, handleBack);
      group.add(hinge);
      if (!d.horizontal) group.rotation.y = Math.PI / 2;

      group.matrixAutoUpdate = false;
      group.updateMatrix();
      this.worldGroup.add(group);
      this.doorMeshes.set(d.id, {
        group,
        hinge,
        openTarget: d.locked ? 0 : 1,
        currentOpen: d.locked ? 0 : 1,
        swingSign: hingeOnRight ? 1 : -1,
        swingAngle: Math.PI * 0.58,
      });
    }

    // Wall-flush architectural arch frames on open doorway passages (map tile === 8)
    const doorCoords = new Set(this.doors.map((d) => `${d.tx},${d.ty}`));
    for (let ty = 1; ty < MAP_H - 1; ty++) {
      for (let tx = 1; tx < MAP_W - 1; tx++) {
        if (this.map[ty][tx] !== 8 || doorCoords.has(`${tx},${ty}`)) continue;
        const wallLR = isWallAt(tx - 1, ty) || isWallAt(tx + 1, ty);
        const wallTB = isWallAt(tx, ty - 1) || isWallAt(tx, ty + 1);
        if (!wallLR && !wallTB) continue;

        const arch = new THREE.Group();
        arch.position.set((tx + 0.5) * CELL, 0, (ty + 0.5) * CELL);
        const horiz = wallLR;
        if (!horiz) arch.rotation.y = Math.PI / 2;

        const archHeader = new THREE.Mesh(headerGeo, wallMat);
        archHeader.position.set(0, DOOR_H + HEADER_H * 0.5, 0);
        const archTop = new THREE.Mesh(casingTopGeo, woodFrameMat);
        archTop.position.set(0, DOOR_H + 0.06, 0);
        const archSill = new THREE.Mesh(sillGeo, this.mats.darkWood);
        archSill.position.set(0, 0.02, 0);
        arch.add(archHeader, archTop, archSill);

        if ((horiz && isWallAt(tx - 1, ty)) || (!horiz && isWallAt(tx, ty - 1))) {
          const jL = new THREE.Mesh(jambGeo, woodFrameMat);
          jL.position.set(-CELL * 0.5 + 0.06, DOOR_H * 0.5, 0);
          arch.add(jL);
        }
        if ((horiz && isWallAt(tx + 1, ty)) || (!horiz && isWallAt(tx, ty + 1))) {
          const jR = new THREE.Mesh(jambGeo, woodFrameMat);
          jR.position.set(CELL * 0.5 - 0.06, DOOR_H * 0.5, 0);
          arch.add(jR);
        }
        arch.matrixAutoUpdate = false;
        arch.updateMatrix();
        this.worldGroup.add(arch);
      }
    }

    // All composite 3D interactable props
    let dynamicPointLights = 0;
    const maxPropLights = lowEndBuild ? 0 : 6;
    for (const obj of this.props) {
      const allowPl = (obj.kind === 'candle' || obj.kind === 'fireplace' || obj.kind === 'altar') && dynamicPointLights < maxPropLights;
      if (allowPl) dynamicPointLights++;

      const w = obj.w ?? 1;
      const h = obj.h ?? 1;
      const anim = buildProp3D(obj.kind, this.mats, this.tex, w * CELL, h * CELL, allowPl);
      const wx = (obj.tx + w * 0.5) * CELL;
      const wz = (obj.ty + h * 0.5) * CELL;
      anim.group.position.set(wx, 0, wz);
      if (obj.activated) anim.group.visible = false;

      // Snap wall-mounted & wall-backed props flush against the nearest solid wall
      const wallBackDepth: Partial<Record<typeof obj.kind, number>> = {
        portrait: 0.0,
        breaker: 0.21,
        clock: 0.39,
        bookshelf: 0.4,
        fireplace: 0.48,
        archive_cabinet: 0.46,
      };
      if (obj.kind === 'front_door') {
        anim.group.rotation.y = Math.PI;
      } else if (obj.kind in wallBackDepth) {
        const backDist = CELL * 0.5 - (wallBackDepth[obj.kind] ?? 0.35);
        const wallN = isWallAt(obj.tx, obj.ty - 1);
        const wallS = isWallAt(obj.tx, obj.ty + h);
        const wallW = isWallAt(obj.tx - 1, obj.ty);
        const wallE = isWallAt(obj.tx + w, obj.ty);
        if (wallN) {
          anim.group.rotation.y = 0;
          anim.group.position.z = wz - backDist;
        } else if (wallS) {
          anim.group.rotation.y = Math.PI;
          anim.group.position.z = wz + backDist;
        } else if (wallW) {
          anim.group.rotation.y = Math.PI / 2;
          anim.group.position.x = wx - backDist;
        } else if (wallE) {
          anim.group.rotation.y = -Math.PI / 2;
          anim.group.position.x = wx + backDist;
        }
      }

      this.worldGroup.add(anim.group);
      this.propRefs.set(obj.id, { obj, anim });
    }
  }

  private buildAtmosphericParticles(): void {
    // Floating dust motes — animated via mesh offset (zero per-frame GPU upload!)
    const lowEndBuild = this.fastMobileMode;
    const baseDust = lowEndBuild ? 24 : 120;
    const count = Math.max(12, Math.floor(baseDust * Math.max(0.2, this.settings.dustDensity)));
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = Math.random() * MAP_W * CELL;
      pos[i * 3 + 1] = 0.25 + Math.random() * (WALL_H - 0.5);
      pos[i * 3 + 2] = Math.random() * MAP_H * CELL;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xd4cfc0,
      size: 0.085,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(geo, mat);
    this.scene.add(this.dustPoints);
  }

  private buildWindowRain(): void {
    if (this.rainGroup) {
      this.scene.remove(this.rainGroup);
    }
    this.rainGroup = new THREE.Group();
    this.rainSheets = [];

    // Shared geometry for falling rain streaks outside window tiles (lean on all mobile devices)
    const lowEndRain = this.fastMobileMode;
    const streaksPerWindow = lowEndRain ? 6 : 18;
    const verts = new Float32Array(streaksPerWindow * 2 * 3);
    for (let i = 0; i < streaksPerWindow; i++) {
      const rx = (Math.random() - 0.5) * CELL * 0.92;
      const ry = Math.random() * WALL_H * 1.4;
      const rz = (Math.random() - 0.5) * 0.35;
      verts[i * 6] = rx;
      verts[i * 6 + 1] = ry;
      verts[i * 6 + 2] = rz;
      verts[i * 6 + 3] = rx - 0.06;
      verts[i * 6 + 4] = ry - 0.42;
      verts[i * 6 + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0x9ec8eb,
      transparent: true,
      opacity: 0.55,
    });

    for (let ty = 0; ty < MAP_H; ty++) {
      for (let tx = 0; tx < MAP_W; tx++) {
        if (this.map[ty][tx] !== 9) continue;
        const sheet = new THREE.LineSegments(rainGeo, rainMat);
        sheet.position.set((tx + 0.5) * CELL, 0, (ty + 0.5) * CELL);
        this.rainGroup.add(sheet);
        this.rainSheets.push(sheet);
      }
    }
    this.scene.add(this.rainGroup);
  }

  private buildEndingCutsceneRigs(): void {
    // 1) VICTORY 3D RIG: Golden-cyan sealing altar cage binding the dissolving ghost
    this.victoryRig.clear();
    const vFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(7, 7, 0.25, 24),
      new THREE.MeshStandardMaterial({ color: 0x161c1d, roughness: 0.72, metalness: 0.2 }),
    );
    vFloor.position.y = -0.12;
    this.victoryRig.add(vFloor);

    const vPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.45, 7, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x7be0ff,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    vPillar.position.y = 3.2;
    this.victoryRig.add(vPillar);

    this.sealRings = [];
    const ringColors = [0xffd27a, 0x78e8ff, 0xffd27a];
    ringColors.forEach((c, i) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.35 + i * 0.42, 0.055, 10, 32),
        new THREE.MeshBasicMaterial({ color: c }),
      );
      ring.position.y = 1.6 + i * 0.5;
      ring.rotation.x = i === 1 ? Math.PI / 2 : 0.4;
      this.sealRings.push(ring);
      this.victoryRig.add(ring);
    });

    this.sealGhost = buildGhost3D('penjaga');
    this.sealGhost.group.position.set(0, 0, 0);
    this.victoryRig.add(this.sealGhost.group);

    const vLight = new THREE.PointLight(0xffdca0, 12, 18, 1.4);
    vLight.position.set(0, 4.2, 1.5);
    this.victoryRig.add(vLight);
    const vRim = new THREE.PointLight(0x66dcff, 10, 16, 1.4);
    vRim.position.set(0, 1.8, -2.5);
    this.victoryRig.add(vRim);

    // 2) DEFEAT 3D RIG: Fallen lens looking up as towering ghost siphons player's sanity
    this.defeatRig.clear();
    const dFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(7, 7, 0.25, 20),
      new THREE.MeshStandardMaterial({ color: 0x100709, roughness: 0.9, metalness: 0.1 }),
    );
    dFloor.position.y = -0.12;
    this.defeatRig.add(dFloor);

    this.soulGhost = buildGhost3D('penjaga');
    this.soulGhost.group.scale.set(1.22, 1.28, 1.22);
    this.soulGhost.group.position.set(0, 0, -1.8);
    this.defeatRig.add(this.soulGhost.group);

    this.soulOrbs = [];
    for (let i = 0; i < 14; i++) {
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 8, 8),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xff2842 : 0xb36bff }),
      );
      this.soulOrbs.push(orb);
      this.defeatRig.add(orb);
    }

    const dLight = new THREE.PointLight(0xff1a2e, 14, 16, 1.4);
    dLight.position.set(0, 2.5, -0.2);
    this.defeatRig.add(dLight);

    this.endingGroup.add(this.victoryRig, this.defeatRig);
  }

  // === EVENTS & INPUT ===
  private onKeyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      e.preventDefault();
    }
    this.keys.add(k);
    if (e.repeat) return;

    if (this.screen === 'PLAYING') {
      if (k === 'e') this.triggerInteract();
      else if (k === 'f') this.cycleFlashlight();
      else if (k === 'j') this.openJournal();
      else if (k === 'r') this.useQuickItem();
      else if (k === ' ') this.triggerStunFlash();
      else if (k === 'c' || k === 'p') this.takePolaroid();
      else if (k === 'h') this.requestHint();
      else if (k === 'm') this.toggleEmf();
      else if (k === 'escape') this.setScreen('PAUSED');
    } else if (this.screen === 'JOURNAL' && (k === 'j' || k === 'escape')) {
      this.resumeGame();
    } else if (this.screen === 'PUZZLE' && k === 'escape') {
      this.resumeGame();
    } else if (this.screen === 'PAUSED' && k === 'escape') {
      this.resumeGame();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase());
  };

  private onPointerDown = (e: PointerEvent) => {
    this.audio.unlock();
    if (this.screen !== 'PLAYING') return;
    if (e.button === 0 || e.pointerType === 'touch') {
      e.preventDefault();
      this.lookDragging = true;
      this.lookPointerId = e.pointerId;
      this.lastLookX = e.clientX;
      this.lastLookY = e.clientY;
      // Lock pointer stream to canvas so fast swipes on Android never stall or drop
      if (e.pointerType === 'touch') {
        try {
          this.canvas.setPointerCapture?.(e.pointerId);
        } catch {
          // ignore
        }
      }
      // Optional PointerLock on desktop click for true FPS mouse look
      if (e.pointerType === 'mouse' && !this.pointerLocked && typeof this.canvas.requestPointerLock === 'function') {
        try {
          const maybePromise = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
          if (maybePromise && typeof maybePromise.catch === 'function') maybePromise.catch(() => {});
        } catch {
          // Safe drag fallback inside restricted iframes
        }
      }
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.screen !== 'PLAYING') return;
    if (this.pointerLocked) {
      this.player.yaw -= e.movementX * 0.0024;
      this.player.pitch = THREE.MathUtils.clamp(this.player.pitch - e.movementY * 0.0022, -0.82, 0.82);
      return;
    }
    if (this.lookDragging && this.lookPointerId === e.pointerId) {
      // Process coalesced sub-frame touch samples for instant 1:1 120Hz/240Hz touchscreen tracking
      const samples = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : null;
      const list = samples && samples.length > 0 ? samples : [e];
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        const rawDx = s.clientX - this.lastLookX;
        const rawDy = s.clientY - this.lastLookY;
        this.lastLookX = s.clientX;
        this.lastLookY = s.clientY;
        // When stage is CSS-rotated +90deg clockwise on a portrait phone, unrotate touch deltas by -90deg
        const dx = this.isLandscapeRotated ? rawDy : rawDx;
        const dy = this.isLandscapeRotated ? -rawDx : rawDy;
        this.player.yaw -= dx * 0.0056;
        this.player.pitch = THREE.MathUtils.clamp(this.player.pitch - dy * 0.0044, -0.82, 0.82);
      }
      // Instant zero-lag camera rotation sync (never wait for next update tick!)
      if (this.faintPhase === 'none') {
        this.camera.rotation.y = this.player.yaw;
        this.camera.rotation.x = this.player.pitch;
      }
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (this.lookPointerId === e.pointerId) {
      this.lookDragging = false;
      this.lookPointerId = null;
      try {
        if (this.canvas.hasPointerCapture?.(e.pointerId)) {
          this.canvas.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
    }
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.canvas;
    this.emitHud();
  };

  private onWebGLContextLost = (e: Event) => {
    e.preventDefault();
  };

  private onWindowResize = () => {
    this.resize();
  };

  private onOrientationChange = () => {
    setTimeout(this.onWindowResize, 50);
    setTimeout(this.onWindowResize, 200);
    setTimeout(this.onWindowResize, 500);
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onWindowResize);
    window.addEventListener('orientationchange', this.onOrientationChange);
    if (typeof window !== 'undefined' && window.visualViewport) {
      window.visualViewport.addEventListener('resize', this.onWindowResize);
    }
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    this.canvas.addEventListener('webglcontextlost', this.onWebGLContextLost);
  }

  public destroy(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.timerId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onWindowResize);
    window.removeEventListener('orientationchange', this.onOrientationChange);
    if (typeof window !== 'undefined' && window.visualViewport) {
      window.visualViewport.removeEventListener('resize', this.onWindowResize);
    }
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.canvas.removeEventListener('webglcontextlost', this.onWebGLContextLost);
    this.tex.dispose();
    this.mats.dispose();
    this.pmremGenerator?.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
  }

  public applySettings(next: GameSettings): void {
    this.settings = { ...next };
    this.audio.setAmbientPreset(next.ambientPreset);
    const fastMode =
      this.isSoftwareGl ||
      this.isLegacyLowEnd ||
      next.graphicsPreset === 'LOW' ||
      (this.isMobile && next.graphicsPreset !== 'ULTRA');
    this.fastMobileMode = fastMode;
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('perf-lite', fastMode);
    }
    const isHigh =
      !this.isSoftwareGl &&
      !this.isLegacyLowEnd &&
      !this.isMobile &&
      (next.graphicsPreset === 'HIGH' || next.graphicsPreset === 'ULTRA');
    this.renderer.shadowMap.enabled = isHigh;
    this.flashlight.castShadow = isHigh;
    this.drsScale = 1.0;
    this.applyDifficultyAtmosphere();
    this.resize();
  }

  public setLandscapeRotated(rotated: boolean): void {
    this.isLandscapeRotated = rotated;
  }

  public resize = (explicitW?: number, explicitH?: number): void => {
    const parent = this.canvas.parentElement;
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    const fallbackW =
      typeof window !== 'undefined'
        ? Math.max(window.innerWidth, window.innerHeight, vv?.width ?? 0, vv?.height ?? 0)
        : 1280;
    const fallbackH =
      typeof window !== 'undefined'
        ? Math.min(
            window.innerWidth || Infinity,
            window.innerHeight || Infinity,
            vv?.width || Infinity,
            vv?.height || Infinity,
          )
        : 720;

    // Always use untransformed layout dimensions (clientWidth/clientHeight) so a 90deg CSS rotation never swaps width/height
    const rawW =
      typeof explicitW === 'number' && explicitW > 0
        ? explicitW
        : parent && parent.clientWidth > 0
          ? parent.clientWidth
          : fallbackW;
    const rawH =
      typeof explicitH === 'number' && explicitH > 0
        ? explicitH
        : parent && parent.clientHeight > 0
          ? parent.clientHeight
          : Number.isFinite(fallbackH) && fallbackH > 0
            ? fallbackH
            : 720;

    // Guarantee landscape aspect internally with zero empty edges
    const w = Math.max(320, Math.round(rawW));
    const h = Math.max(200, Math.round(rawH));

    const aspect = w / h;
    this.camera.aspect = aspect;

    // Hor+ adaptive FOV across all landscape screen shapes (4:3 tablets, foldables, 16:9, 20:9, 21:9 phones)
    if (aspect < 1.55) {
      const targetHFov = (98 * Math.PI) / 180;
      const vFov = 2 * Math.atan(Math.tan(targetHFov / 2) / Math.max(0.9, aspect));
      this.camera.fov = Math.min(88, Math.max(72, (vFov * 180) / Math.PI));
    } else if (aspect > 2.05) {
      this.camera.fov = 68;
    } else {
      this.camera.fov = 72;
    }
    this.camera.updateProjectionMatrix();

    const capDpr = this.isSoftwareGl
      ? 1
      : this.settings.graphicsPreset === 'LOW' || this.isLegacyLowEnd
        ? 0.72
        : this.isMobile
          ? this.settings.graphicsPreset === 'ULTRA'
            ? 1.25
            : this.settings.graphicsPreset === 'HIGH'
              ? 0.95
              : 0.82
          : this.settings.graphicsPreset === 'ULTRA'
            ? 1.5
            : this.settings.graphicsPreset === 'HIGH'
              ? 1.2
              : 0.95;
    const dpr = Math.max(
      0.5,
      Math.min(
        capDpr,
        (window.devicePixelRatio || 1) *
          Math.min(1.15, Math.max(0.55, this.settings.renderScale)) *
          this.drsScale,
      ),
    );
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.composer?.setPixelRatio(dpr);
    this.composer?.setSize(w, h);
  };

  public start(): void {
    this.lastTs = performance.now();
    this.scheduleNextFrame();
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.timerId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.timerId = window.setTimeout(() => this.loop(performance.now()), 80);
        }
      };
      this.timerId = window.setTimeout(poll, 5);
    } else {
      this.rafId = requestAnimationFrame((ts) => this.loop(ts));
    }
  }

  private loop(ts: number): void {
    if (this.disposed) return;

    // Optional frame pacing cap when user explicitly selects 30/60/90 FPS; 120 FPS runs straight at native rAF
    if (!this.isSoftwareGl && this.settings.targetFps < 120) {
      const minFrameMs = 1000 / this.settings.targetFps - 1.2;
      if (ts - this.lastFrameRenderTs < minFrameMs) {
        this.scheduleNextFrame();
        return;
      }
      this.lastFrameRenderTs = ts;
    } else {
      this.lastFrameRenderTs = ts;
    }

    const rawDt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    const dt = Math.min(0.04, Math.max(0.001, rawDt));

    this.fpsFrameCount++;
    this.fpsAccumMs += rawDt * 1000;
    if (this.fpsAccumMs >= 450) {
      this.measuredFps = Math.round((this.fpsFrameCount * 1000) / this.fpsAccumMs);
      this.fpsFrameCount = 0;
      this.fpsAccumMs = 0;
    }

    // Fast Adaptive Dynamic Resolution Scaling (DRS) keeps all phones & Android devices silky & lag-free
    if (!this.isSoftwareGl && this.screen === 'PLAYING') {
      this.drsAccumTime += dt;
      if (this.drsAccumTime >= 1.2) {
        this.drsAccumTime = 0;
        const lowFloor = this.measuredFps < 46;
        const highFloor = this.measuredFps >= 56;
        if (lowFloor && this.drsScale > 0.55) {
          this.drsScale = Math.max(0.55, this.drsScale - 0.08);
          this.resize();
        } else if (highFloor && this.drsScale < 1.0) {
          this.drsScale = Math.min(1.0, this.drsScale + 0.04);
          this.resize();
        }
      }
    }

    this.update(dt);
    this.render();
    this.scheduleNextFrame();
  }

  // === PUBLIC API (100% compatible with App.tsx) ===
  public setJoystick(x: number, y: number): void {
    this.joyX = Math.max(-1, Math.min(1, x));
    this.joyY = Math.max(-1, Math.min(1, y));
    if (Math.hypot(x, y) > 0.2) this.tutorialFlags.moved = true;
  }

  public setTouchSprint(active: boolean): void {
    this.touchSprint = active;
  }

  public setDifficulty(mode: DifficultyMode): void {
    this.difficulty = mode;
    if (mode === 'GHOST') this.hintsRemaining = -1;
    else if (mode === 'EASY') this.hintsRemaining = 5;
    else if (mode === 'NORMAL') this.hintsRemaining = 2;
    else if (mode === 'HARD') this.hintsRemaining = 1;
    else this.hintsRemaining = 0;
    this.applyDifficultyAtmosphere();
    this.emitHud();
  }

  private getFilteredInteractables(): InteractableObj[] {
    const all = createInitialInteractables();
    if (this.gameMode === 'GAME') {
      return all.filter((obj) => !obj.puzzleId || !REAL_LIFE_PUZZLES.includes(obj.puzzleId));
    }
    return all;
  }

  public setGameMode(mode: GameMode): void {
    this.gameMode = mode;
    try {
      localStorage.setItem(GAME_MODE_KEY, mode);
    } catch {
      // ignore
    }
    this.props = this.getFilteredInteractables();
    if (this.screen === 'TITLE') {
      this.buildWorld3D();
    }
    this.emitHud();
  }

  private applyDifficultyAtmosphere(): void {
    const isNightmare = this.difficulty === 'NIGHTMARE';
    // Keep the original dark gritty horror mood completely preserved for Nightmare mode
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(isNightmare ? 0x090d0b : 0x0d1211);
      this.scene.fog.density = isNightmare ? 0.068 : 0.048;
    }
    this.scene.background = new THREE.Color(isNightmare ? 0x070a09 : 0x0a0f0e);
    this.hemiLight.intensity = isNightmare ? 0.52 : 0.72;
    this.renderer.toneMappingExposure = isNightmare ? 1.18 : 1.28;
  }

  public startGame(overrideDifficulty?: DifficultyMode): void {
    this.audio.unlock();
    if (overrideDifficulty) this.setDifficulty(overrideDifficulty);
    else this.setDifficulty(this.difficulty);

    this.map = createInitialMap();
    this.doors = createInitialDoors();
    this.props = this.getFilteredInteractables();
    this.cluesFound.clear();
    this.deductionsFound.clear();
    this.solvedPuzzles.clear();
    this.visitedRooms = new Set(['foyer']);
    this.archiveUnlocked = false;
    this.archiveReadIds.clear();
    this.currentFloor = 1;
    this.elapsedSeconds = 0;
    this.polaroidCount = this.difficulty === 'EASY' ? 6 : 4;
    this.polaroidScore = 0;
    this.items =
      this.difficulty === 'GHOST'
        ? { pill: 5, battery: 5 }
        : this.difficulty === 'EASY'
          ? { pill: 3, battery: 3 }
          : { pill: 1, battery: 1 };

    this.player = {
      x: 17.5 * TILE_SIZE,
      y: 13.5 * TILE_SIZE,
      yaw: 0,
      pitch: -0.02,
      dir: 'up',
      sanity: 100,
      battery: 100,
      stamina: 100,
      flashlight: 'NORMAL',
      emfActive: true,
      emfLevel: 1,
      invulnTimer: 2,
      flashCooldown: 0,
      flashBurstAlpha: 0,
      inSafeZone: false,
      roomId: 'foyer',
      roomName: 'Serambi Utama',
      bobPhase: 0,
    };

    this.ghost = {
      x: 10.5 * TILE_SIZE,
      y: 13.5 * TILE_SIZE,
      vx: 0,
      vy: 0,
      state: 'PATROL',
      stateTimer: 0,
      waypointIdx: 0,
      alpha: 0.9,
      facing: 'right',
      animTime: 0,
      windupRatio: 0,
    };
    this.archivist = {
      x: 42.5 * TILE_SIZE,
      y: 8.5 * TILE_SIZE,
      vx: 0,
      vy: 0,
      state: 'PATROL',
      stateTimer: 0,
      waypointIdx: 0,
      alpha: 0.92,
      facing: 'down',
      animTime: 0,
      windupRatio: 0,
      variant: 'archivist',
    };
    this.jumpscareAlpha = 0;
    this.jumpscareTimer = 0;
    this.redLightningAlpha = 0;
    this.sanityDistortion = 0;
    this.faintCount = 0;
    this.faintPhase = 'none';
    this.faintTimer = 0;
    this.faintProgress = 0;
    this.endingBeat = 0;
    this.endingTime = 0;
    this.worldGroup.visible = true;
    this.endingGroup.visible = false;
    this.whispers = [];
    this.dialog = null;
    this.shadowActive = false;

    this.buildWorld3D();
    this.buildWindowRain();
    this.screen = 'PLAYING';
    this.showDialog(
      'Serambi Utama (3D)',
      'Klik/geser layar untuk menoleh · WASD/Joystick bergerak · [F] Senter UV · [E] Periksa · [C] Foto Polaroid.',
      'normal',
      6,
    );
    this.emitHud();
  }

  private loadCheckpointMeta(): void {
    try {
      const raw = localStorage.getItem(CHECKPOINT_KEY);
      if (!raw) return;
      const cp = JSON.parse(raw) as Floor2Checkpoint;
      this.hasCheckpoint = Boolean(cp?.savedAt);
      this.checkpointLabel = cp?.savedAt ?? 'Lantai 2';
    } catch {
      this.hasCheckpoint = false;
    }
  }

  private saveFloor2Checkpoint(): void {
    try {
      const remainingPropIds = this.props.filter((p) => !p.activated).map((p) => p.id);
      const unlockedDoorIds = this.doors.filter((d) => !d.locked).map((d) => d.id);
      const cp: Floor2Checkpoint = {
        savedAt: 'Lantai 2',
        difficulty: this.difficulty,
        gameMode: this.gameMode,
        elapsedSeconds: this.elapsedSeconds,
        sanity: Math.max(55, this.player.sanity),
        battery: Math.max(50, this.player.battery),
        items: { ...this.items },
        cluesFound: Array.from(this.cluesFound),
        deductionsFound: Array.from(this.deductionsFound),
        solvedPuzzles: Array.from(this.solvedPuzzles),
        visitedRooms: Array.from(this.visitedRooms),
        archiveUnlocked: this.archiveUnlocked,
        archiveReadIds: Array.from(this.archiveReadIds),
        hintsRemaining: this.hintsRemaining,
        unlockedDoorIds,
        remainingPropIds,
      };
      localStorage.setItem(CHECKPOINT_KEY, JSON.stringify(cp));
      this.hasCheckpoint = true;
      this.checkpointLabel = cp.savedAt;
      this.checkpointBannerTimer = 3.6;
    } catch {
      // ignore
    }
  }

  public loadCheckpoint(): boolean {
    try {
      const raw = localStorage.getItem(CHECKPOINT_KEY);
      if (!raw) return false;
      const cp = JSON.parse(raw) as Floor2Checkpoint;
      if (cp.gameMode === 'GAME' || cp.gameMode === 'HYBRID') {
        this.gameMode = cp.gameMode;
      }
      this.startGame(cp.difficulty);
      this.elapsedSeconds = cp.elapsedSeconds ?? 0;
      this.player.sanity = cp.sanity ?? 80;
      this.player.battery = cp.battery ?? 80;
      this.items = cp.items ?? { pill: 1, battery: 1 };
      this.cluesFound = new Set(cp.cluesFound ?? []);
      this.deductionsFound = new Set(cp.deductionsFound ?? []);
      this.solvedPuzzles = new Set(cp.solvedPuzzles ?? []);
      this.visitedRooms = new Set(cp.visitedRooms ?? ['foyer', 'hall_f2']);
      this.archiveUnlocked = Boolean(cp.archiveUnlocked);
      this.archiveReadIds = new Set(cp.archiveReadIds ?? []);
      this.hintsRemaining = cp.hintsRemaining ?? this.hintsRemaining;
      for (const d of this.doors) {
        if (cp.unlockedDoorIds?.includes(d.id)) {
          d.locked = false;
          this.map[d.ty][d.tx] = 8;
        }
      }
      const keep = new Set(cp.remainingPropIds ?? []);
      for (const p of this.props) {
        if (p.oneShot && !keep.has(p.id)) p.activated = true;
      }
      this.currentFloor = 2;
      this.player.x = 42.5 * TILE_SIZE;
      this.player.y = 17.0 * TILE_SIZE;
      this.player.yaw = 0;
      this.buildWorld3D();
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

  public setScreen(next: GameScreen): void {
    this.screen = next;
    if (next !== 'PLAYING' && document.pointerLockElement === this.canvas) {
      document.exitPointerLock?.();
    }
    if (next === 'TITLE') {
      this.activePuzzle = null;
      this.jumpscareAlpha = 0;
      this.jumpscareTimer = 0;
      this.redLightningAlpha = 0;
      this.redLightningTimer = 0;
      this.whiteFlashAlpha = 0;
      this.sanityDistortion = 0;
      this.shakeMag = 0;
      this.dialog = null;
      this.whispers = [];
      this.lungeGhostModel.group.visible = false;
      this.jumpscareLight.intensity = 0;
      this.redStormLight.intensity = 0;
      this.faintPhase = 'none';
      this.faintTimer = 0;
      this.faintProgress = 0;
      this.worldGroup.visible = true;
      this.endingGroup.visible = false;
    }
    this.emitHud();
  }

  public resumeGame(): void {
    this.activePuzzle = null;
    this.screen = 'PLAYING';
    this.emitHud();
  }

  public openJournal(): void {
    this.audio.unlock();
    this.audio.playPageFlip();
    this.screen = 'JOURNAL';
    if (document.pointerLockElement === this.canvas) document.exitPointerLock?.();
    this.emitHud();
  }

  public openLayoutEditor(): void {
    this.screen = 'LAYOUT_EDIT';
    if (document.pointerLockElement === this.canvas) document.exitPointerLock?.();
    this.emitHud();
  }

  public toggleMute(): void {
    this.audio.toggleMute();
    this.emitHud();
  }

  public cycleFlashlight(): void {
    this.audio.unlock();
    if (this.player.battery <= 0 && this.difficulty !== 'GHOST') {
      this.player.flashlight = 'OFF';
      this.audio.playClick(200);
      this.showDialog('Senter', 'Baterai habis! Tekan [R] atau tombol Item untuk mengganti baterai.', 'danger', 3);
      this.emitHud();
      return;
    }
    const order: FlashlightMode[] = ['NORMAL', 'UV', 'OFF'];
    const idx = order.indexOf(this.player.flashlight);
    this.player.flashlight = order[(idx + 1) % order.length];
    if (this.player.flashlight === 'UV') this.tutorialFlags.usedUV = true;
    this.audio.playFlashlight(this.player.flashlight);
    this.emitHud();
  }

  public toggleEmf(): void {
    this.player.emfActive = !this.player.emfActive;
    this.audio.playClick(this.player.emfActive ? 740 : 320);
    this.emitHud();
  }

  public triggerStunFlash(): void {
    if (this.screen !== 'PLAYING') return;
    this.audio.unlock();
    if (this.player.flashCooldown > 0) return;
    if (this.player.battery < 16 && this.difficulty !== 'GHOST') {
      this.showDialog('Flash UV', 'Baterai tidak cukup untuk memicu kilatan Flash UV (butuh 16%).', 'danger', 2.5);
      return;
    }
    if (this.difficulty !== 'GHOST') this.player.battery = Math.max(0, this.player.battery - 16);
    this.player.flashCooldown = 6.5;
    this.whiteFlashAlpha = 0.85;
    this.shakeMag = 0.3;
    this.audio.playStunFlash();
    this.shadowActive = false;

    const gDist = Math.hypot(this.ghost.x - this.player.x, this.ghost.y - this.player.y);
    if (this.currentFloor === 1 && gDist < 140) {
      this.ghost.state = 'STUNNED';
      this.ghost.stateTimer = this.difficulty === 'EASY' ? 6.5 : 4.5;
      this.showDialog('Flash UV', 'Kilatan ultraviolet memukul mundur Penjaga Kenanga!', 'uv', 3);
    }
    const aDist = Math.hypot(this.archivist.x - this.player.x, this.archivist.y - this.player.y);
    if (this.currentFloor === 2 && aDist < 140) {
      this.archivist.state = 'STUNNED';
      this.archivist.stateTimer = 5.5;
      this.archivistFear = 0.1;
      this.showDialog('Flash UV', 'Sang Pengarsip menjerit dan terlempar mundur ke ujung lorong!', 'uv', 3);
    }
    this.emitHud();
  }

  public takePolaroid(): void {
    if (this.screen !== 'PLAYING') return;
    this.audio.unlock();
    if (this.polaroidCount <= 0) {
      this.showDialog('Kamera Polaroid', 'Film Polaroid habis! Cari persediaan di lantai 2 atau lemari arsip.', 'danger', 3);
      this.audio.playClick(200);
      return;
    }
    this.polaroidCount -= 1;
    this.audio.playPolaroidClick();
    this.whiteFlashAlpha = 0.96;
    this.shakeMag = 0.14;

    const targetGhost = this.currentFloor === 2 ? this.archivist : this.ghost;
    const dx = (targetGhost.x - this.player.x) * TO_3D;
    const dz = (targetGhost.y - this.player.y) * TO_3D;
    const dist3d = Math.hypot(dx, dz);

    // Check if ghost is reasonably in front of camera lens
    this.camera.getWorldDirection(_dirVec);
    _dirVec.y = 0;
    _dirVec.normalize();
    const dot = dist3d > 0.01 ? (dx * _dirVec.x + dz * _dirVec.z) / dist3d : 1;

    if (dist3d < 22 && dot > 0.35) {
      const firstCapture = !this.cluesFound.has('foto_polaroid_spektral');
      const bonus = firstCapture ? 500 : 250;
      this.polaroidScore += bonus;
      this.player.sanity = Math.min(100, this.player.sanity + 22);
      if (firstCapture) this.cluesFound.add('foto_polaroid_spektral');
      this.audio.playClueFound();
      this.showDialog(
        `Polaroid Spektral (+${bonus} Skor)`,
        `Penampakan terekam jelas! Saniti pulih +22.${firstCapture ? ' Bukti rahasia "Foto Spektral Polaroid" ditambahkan ke Jurnal!' : ''}`,
        'clue',
        5,
      );
      if (targetGhost.state !== 'STUNNED') {
        targetGhost.state = 'STUNNED';
        targetGhost.stateTimer = 2.6;
      }
    } else if (this.shadowActive && Math.hypot(this.shadowX - this.camera.position.x, this.shadowZ - this.camera.position.z) < 16) {
      this.polaroidScore += 150;
      this.shadowActive = false;
      this.audio.playClueFound();
      this.showDialog('Polaroid (+150 Skor)', 'Kilat polaroid membuyarkan bayangan halusinasi!', 'uv', 3.5);
    } else {
      this.showDialog('Kamera Polaroid', 'Kilat kamera menyala, namun tak ada arwah di dalam bingkai lensa.', 'normal', 3);
    }
    this.emitHud();
  }

  public useQuickItem(): void {
    if (this.screen !== 'PLAYING' && this.screen !== 'JOURNAL') return;
    if (this.player.battery < 35 && (this.items.battery ?? 0) > 0) this.consumeItem('battery');
    else if (this.player.sanity < 90 && (this.items.pill ?? 0) > 0) this.consumeItem('pill');
    else if ((this.items.pill ?? 0) > 0) this.consumeItem('pill');
    else if ((this.items.battery ?? 0) > 0) this.consumeItem('battery');
    else {
      this.showDialog('Tas', 'Tidak ada Pil Penenang atau Baterai Cadangan tersisa.', 'normal', 2.5);
      this.audio.playClick(220);
    }
  }

  public consumeItem(itemId: 'pill' | 'battery'): void {
    if ((this.items[itemId] ?? 0) <= 0) return;
    this.items[itemId] -= 1;
    if (this.items[itemId] <= 0) delete this.items[itemId];
    if (itemId === 'pill') {
      this.player.sanity = Math.min(100, this.player.sanity + 45);
      this.audio.playHeal();
      this.showDialog('Pil Penenang', 'Detak jantungmu melambat. Distorsi menghilang sementara (+45 Saniti).', 'sanity', 3.2);
    } else {
      this.player.battery = Math.min(100, this.player.battery + 60);
      if (this.player.flashlight === 'OFF') this.player.flashlight = 'NORMAL';
      this.audio.playClueFound();
      this.showDialog('Baterai Cadangan', 'Daya senter taktis dan lampu UV terisi (+60%).', 'normal', 3);
    }
    this.emitHud();
  }

  public tryLinkClues(clueA: string, clueB: string): { ok: boolean; title?: string; insight?: string } {
    const match = EVIDENCE_LINKS.find(
      (link) =>
        (link.clueA === clueA && link.clueB === clueB) ||
        (link.clueA === clueB && link.clueB === clueA),
    );
    if (!match) {
      this.audio.playClick(210);
      return { ok: false };
    }
    if (!this.deductionsFound.has(match.id)) {
      this.deductionsFound.add(match.id);
      this.tutorialFlags.linkedDeduction = true;
      this.audio.playDeduction();
      this.player.sanity = Math.min(100, this.player.sanity + 8);
      this.emitHud();
    }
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
    this.player.sanity = Math.min(100, this.player.sanity + 14);
    if (this.difficulty === 'EASY' && this.hintsRemaining >= 0) {
      this.hintsRemaining = Math.min(7, this.hintsRemaining + 1);
    }
    this.shakeMag = 0.25;

    if (puzzleId === 'clock') {
      this.items.key_music = (this.items.key_music ?? 0) + 1;
      this.cluesFound.add('pesan_jam');
      this.showDialog('Jam Bandul Antik', 'Rongga jam terbuka! Kau memperoleh Kunci Ruang Musik & angka brankas (7).', 'clue', 6);
    } else if (puzzleId === 'piano') {
      this.items.fuse = (this.items.fuse ?? 0) + 1;
      this.items.relic_locket = (this.items.relic_locket ?? 0) + 1;
      this.showDialog('Piano Antik', 'Kompartemen rahasia terbuka! Kau memperoleh Sikring 9V dan Relik 1/3: Liontin Perak.', 'clue', 6);
    } else if (puzzleId === 'breaker') {
      this.ghost.state = 'STUNNED';
      this.ghost.stateTimer = 5;
      this.showDialog('Panel Listrik 9V', 'Arus 9V stabil! Segel elektronik Gerbang Bawah Tanah terbuka.', 'clue', 5.5);
    } else if (puzzleId === 'safe') {
      this.items.key_basement = (this.items.key_basement ?? 0) + 1;
      this.items.relic_incense = (this.items.relic_incense ?? 0) + 1;
      this.items.pill = (this.items.pill ?? 0) + 1;
      this.showDialog('Brankas Kepala Panti', 'Kau memperoleh Kunci Bawah Tanah, Relik 2/3: Kemenyan Putih, dan 1 Pil Penenang.', 'clue', 6);
    } else if (puzzleId === 'archive_lock') {
      this.archiveUnlocked = true;
      this.polaroidCount += 2;
      this.player.sanity = Math.min(100, this.player.sanity + 15);
      this.audio.playStampThud();
      this.showDialog('Lemari Arsip Terbuka', '5 bundel Catatan Harian terbuka di Jurnal! (+2 Film Polaroid & +15 Saniti).', 'clue', 6.5);
    } else if (puzzleId === 'nurse_quiz') {
      this.items.pill = (this.items.pill ?? 0) + 2;
      this.polaroidScore += 200;
      this.showDialog('Catatan Perawat Dewi', 'Jawaban tepat! Kau mendapat 2 Pil Penenang dan +200 Skor.', 'clue', 5);
    } else if (puzzleId === 'cryptogram') {
      this.polaroidScore += 300;
      this.polaroidCount += 2;
      this.showDialog('Kriptogram Arsip', 'Pesan rahasia terpecahkan! +300 Skor & +2 Film Polaroid.', 'clue', 5);
    } else if (puzzleId === 'realtime_clock') {
      this.cluesFound.add('nota_masa_nyata');
      this.polaroidScore += 250;
      this.player.sanity = Math.min(100, this.player.sanity + 15);
      this.audio.playBellToll();
      this.showDialog('Penambat Masa Nyata Aktif!', 'Jam hidup selaras dengan masa dunia sebenar! (+250 Skor & +15 Saniti).', 'clue', 6);
    } else if (puzzleId === 'calendar_lock') {
      this.cluesFound.add('nota_masa_nyata');
      this.items.battery = (this.items.battery ?? 0) + 1;
      this.items.pill = (this.items.pill ?? 0) + 1;
      this.polaroidCount += 2;
      this.polaroidScore += 300;
      this.showDialog('Penambat Tarikh Aktif!', 'Kalendar 1987 dipatahkan ke hari ini! (+1 Baterai, +1 Pil, +2 Polaroid, +300 Skor).', 'clue', 6);
    } else if (puzzleId === 'rotary_phone') {
      this.cluesFound.add('rakaman_telefon');
      this.items.pill = (this.items.pill ?? 0) + 1;
      this.items.battery = (this.items.battery ?? 0) + 1;
      this.polaroidScore += 300;
      this.showDialog('Telefon Dail Tersambung', 'Rakaman kecemasan 1987 terbuka! (+1 Pil, +1 Baterai, +300 Skor).', 'clue', 5.5);
    } else if (puzzleId === 'radio_tuner') {
      this.cluesFound.add('siaran_radio');
      this.polaroidCount += 2;
      this.player.sanity = Math.min(100, this.player.sanity + 20);
      this.polaroidScore += 350;
      this.showDialog('Siaran Radio Dirakam', 'Gelombang masa lalu & masa kini terungkap! (+2 Polaroid, +20 Saniti, +350 Skor).', 'clue', 5.5);
    } else if (puzzleId === 'medicine_mix') {
      this.cluesFound.add('nota_dos_selamat');
      this.items.pill = (this.items.pill ?? 0) + 2;
      this.player.sanity = Math.min(100, this.player.sanity + 25);
      this.polaroidScore += 300;
      this.showDialog('Dos Farmasi Selamat', 'Bancuhan herba tepat & selamat! (+2 Pil Penenang, +25 Saniti, +300 Skor).', 'clue', 5.5);
    } else if (puzzleId === 'compass_sundial') {
      this.items.battery = (this.items.battery ?? 0) + 1;
      this.polaroidCount += 2;
      this.polaroidScore += 350;
      this.showDialog('Kompas Langit Sejajar', 'Arah matahari/bintang dunia sebenar tepat! (+1 Baterai, +2 Polaroid, +350 Skor).', 'clue', 5.5);
    } else if (puzzleId === 'ritual') {
      this.audio.playBellToll();
      const timeMs = Math.round(this.elapsedSeconds * 1000);
      recordSpeedrun({
        timeMs,
        difficulty: this.difficulty,
        faints: this.faintCount,
        cluesFound: this.cluesFound.size,
        polaroidScore: this.polaroidScore,
      });
      if (this.bestTimeSeconds === null || this.elapsedSeconds < this.bestTimeSeconds) {
        this.bestTimeSeconds = Math.floor(this.elapsedSeconds);
        try {
          localStorage.setItem(BEST_TIME_KEY, String(this.bestTimeSeconds));
        } catch {
          // ignore
        }
      }
      this.clearCheckpoint();
      this.startVictoryCutscene();
    }
    this.emitHud();
  }

  public startVictoryCutscene(): void {
    this.endingTime = 0;
    this.endingBeat = 0;
    this.faintPhase = 'none';
    this.jumpscareAlpha = 0;
    this.redLightningAlpha = 0;
    this.sanityDistortion = 0;
    this.lungeGhostModel.group.visible = false;
    this.worldGroup.visible = false;
    this.ghostModel.group.visible = false;
    this.archivistModel.group.visible = false;
    this.shadowModel.group.visible = false;
    this.endingGroup.visible = true;
    this.victoryRig.visible = true;
    this.defeatRig.visible = false;
    if (document.pointerLockElement === this.canvas) document.exitPointerLock?.();
    this.screen = 'VICTORY_3D';
    this.emitHud();
  }

  public startDefeatCutscene(reason: string): void {
    this.gameOverReason = reason;
    this.endingTime = 0;
    this.endingBeat = 0;
    this.faintPhase = 'none';
    this.lungeGhostModel.group.visible = false;
    this.worldGroup.visible = false;
    this.ghostModel.group.visible = false;
    this.archivistModel.group.visible = false;
    this.shadowModel.group.visible = false;
    this.endingGroup.visible = true;
    this.victoryRig.visible = false;
    this.defeatRig.visible = true;
    this.audio.playJumpscare('caught', 1.0);
    if (document.pointerLockElement === this.canvas) document.exitPointerLock?.();
    this.screen = 'DEFEAT_3D';
    this.emitHud();
  }

  public setEndingBeat(beat: number): void {
    this.endingBeat = Math.max(0, Math.min(3, beat));
    this.emitHud();
  }

  public setWeatherMode(mode: GameSettings['weatherMode']): void {
    this.settings.weatherMode = mode;
    this.emitHud();
  }

  public triggerInteract(): void {
    if (this.screen !== 'PLAYING') return;
    this.audio.unlock();

    const door = this.findNearbyDoor(true);
    if (door) {
      if (!door.locked) {
        this.startDoorTransition(door.tx, door.ty, door.horizontal, 0.56);
        this.emitHud();
        return;
      }
      const hasItem = !door.requiredItem || (this.items[door.requiredItem] ?? 0) > 0;
      const hasPuzzle = !door.requiredPuzzle || this.solvedPuzzles.has(door.requiredPuzzle);
      if (hasItem && hasPuzzle) {
        const prefix = door.id.startsWith('door_basement') ? 'door_basement' : door.id;
        this.doors.forEach((d) => {
          if (d.id.startsWith(prefix)) {
            d.locked = false;
            this.map[d.ty][d.tx] = 8;
            const dm = this.doorMeshes.get(d.id);
            if (dm) dm.openTarget = 1;
          }
        });
        this.audio.playDoorUnlock();
        this.showDialog(door.label, 'Kunci berputar dengan bunyi besi berat. Melangkah masuk...', 'clue', 3.6);
        this.startDoorTransition(door.tx, door.ty, door.horizontal, 0.68);
      } else {
        this.audio.playClick(200);
        this.showDialog(door.label, door.roomHint, 'danger', 4.5);
      }
      this.emitHud();
      return;
    }

    const target = this.findNearbyProp();
    if (!target) {
      this.audio.playClick(300);
      return;
    }

    if (target.kind === 'stairs_up') {
      this.audio.playDoorCreak();
      this.currentFloor = 2;
      this.player.x = 42.5 * TILE_SIZE;
      this.player.y = 17.0 * TILE_SIZE;
      this.player.yaw = 0;
      this.visitedRooms.add('hall_f2');
      this.showDialog('Lorong Arsip Lantai 2', 'Udara membeku dan hujan menghantam jendela. Waspadai Pengarsip Tanpa Wajah!', 'danger', 5.5);
      this.saveFloor2Checkpoint();
      this.emitHud();
      return;
    }
    if (target.kind === 'stairs_down') {
      this.audio.playDoorCreak();
      this.currentFloor = 1;
      this.player.x = 2.3 * TILE_SIZE;
      this.player.y = 8.4 * TILE_SIZE;
      this.player.yaw = -Math.PI / 2;
      this.showDialog('Perpustakaan Lantai 1', 'Kau kembali menuruni tangga kayu menuju Lantai 1.', 'normal', 3.5);
      this.emitHud();
      return;
    }

    if (target.itemId) {
      const def = ITEMS[target.itemId];
      this.items[target.itemId] = (this.items[target.itemId] ?? 0) + 1;
      if (target.oneShot) {
        target.activated = true;
        const pr = this.propRefs.get(target.id);
        if (pr) pr.anim.group.visible = false;
      }
      this.audio.playClueFound();
      this.showDialog(target.label, target.examineText ?? `Kau memperoleh ${def?.name}.`, 'clue', 4.5);
      this.emitHud();
      return;
    }

    if (target.clueId && !this.cluesFound.has(target.clueId)) {
      const clue = CLUES[target.clueId];
      this.cluesFound.add(target.clueId);
      this.tutorialFlags.foundClue = true;
      this.audio.playClueFound();
      this.player.sanity = Math.min(100, this.player.sanity + 5);
      this.showDialog(clue.title, `${target.examineText ?? clue.summary} — Tercatat di Jurnal [J].`, target.requiresUV ? 'uv' : 'clue', 5.5);
      this.emitHud();
      return;
    }

    if (target.puzzleId) {
      if (this.solvedPuzzles.has(target.puzzleId)) {
        this.showDialog(target.label, 'Teka-teki ini sudah selesai.', 'normal', 2.5);
        return;
      }
      if (target.puzzleId === 'breaker' && (this.items.fuse ?? 0) <= 0) {
        this.showDialog('Panel Listrik 9V', 'Sikring hilang! Cari Sikring Listrik di dalam Piano Antik (Ruang Musik).', 'danger', 4.5);
        return;
      }
      if (target.puzzleId === 'ritual') {
        const hasRelics = (this.items.relic_locket ?? 0) > 0 && (this.items.relic_incense ?? 0) > 0 && (this.items.relic_diary ?? 0) > 0;
        if (!hasRelics) {
          this.showDialog('Altar Pengusiran', 'Kumpulkan 3 relik dulu: Liontin Perak, Kemenyan Putih, dan Buku Harian Asli.', 'danger', 5);
          return;
        }
        if (this.gameMode === 'HYBRID') {
          const hasTimeAnchor = this.solvedPuzzles.has('realtime_clock') && this.solvedPuzzles.has('calendar_lock');
          if (!hasTimeAnchor) {
            this.showDialog(
              'Altar Pengusiran Terkunci Gelung 1987',
              'Selesaikan Penambat Realiti dulu: Jam Hidup Masa Nyata (Serambi) & Kalendar Meja Abadi (Perpustakaan) menggunakan masa & tarikh sebenar hari ini!',
              'danger',
              6,
            );
            return;
          }
        }
      }
      this.audio.playClick(580);
      this.activePuzzle = target.puzzleId;
      this.screen = 'PUZZLE';
      if (document.pointerLockElement === this.canvas) document.exitPointerLock?.();
      this.emitHud();
      return;
    }

    const useLow = this.player.sanity < 42 && target.lowSanityText;
    this.audio.playClick(useLow ? 260 : 420);
    this.showDialog(target.label, (useLow ? target.lowSanityText : target.examineText) ?? 'Tidak ada hal mencurigakan.', useLow ? 'sanity' : 'normal', 4);
    this.emitHud();
  }

  // Trigger dramatic RED LIGHTNING JUMPSCARE sequence
  public triggerRedJumpscare(kind: 'caught' | 'sanity' | 'corridor', intensity = 1): void {
    this.jumpscareAlpha = Math.max(this.jumpscareAlpha, Math.min(1, intensity));
    this.jumpscareTimer = kind === 'caught' ? 1.15 : 0.72;
    this.redLightningAlpha = 1.0;
    this.redLightningTimer = kind === 'caught' ? 1.35 : 0.9;
    this.shakeMag = Math.max(this.shakeMag, kind === 'caught' ? 0.65 : 0.42);
    this.audio.playJumpscare(kind, intensity);
  }

  private showDialog(
    speaker: string,
    text: string,
    accent: DialogMessage['accent'] = 'normal',
    duration = 4,
  ): void {
    this.dialog = { speaker, text, accent };
    this.dialogTimer = duration;
  }

  public dismissDialog(): void {
    this.dialog = null;
    this.emitHud();
  }
  public playPianoNote(freq: number): void { this.audio.playPianoNote(freq); }
  public playUiClick(pitch = 620): void { this.audio.playClick(pitch); }
  public playPageFlip(): void { this.audio.playPageFlip(); }
  public playStampThud(): void { this.audio.playStampThud(); }
  public playPenScratch(): void { this.audio.playPenScratch(); }
  public playPaperSinge(): void { this.audio.playPaperSinge(); }
  public playStoryChime(): void { this.audio.playStoryChime(); }
  public playEvp(trackId: string): void {
    this.audio.unlock();
    const freqs = trackId === 'evp_4' ? [523, 659, 783, 1046] : [440, 523, 392, 330];
    freqs.forEach((f, idx) => window.setTimeout(() => this.audio.playPianoNote(f), idx * 180));
    this.audio.playWhisper();
  }
  public stopAudio(): void {}
  public markArchiveRead(entryId: string): void {
    if (this.archiveUnlocked && !this.archiveReadIds.has(entryId)) {
      this.archiveReadIds.add(entryId);
      this.emitHud();
    }
  }

  public requestHint(puzzleOverride?: PuzzleId | null): string | null {
    this.audio.unlock();
    if (this.difficulty !== 'GHOST' && this.hintsRemaining <= 0) {
      const empty = 'Kuota petunjuk habis. Periksa Jurnal [J] dan senter UV [F].';
      if (this.screen === 'PLAYING') this.showDialog('Petunjuk', empty, 'danger', 4);
      this.emitHud();
      return empty;
    }
    if (this.difficulty !== 'GHOST') this.hintsRemaining = Math.max(0, this.hintsRemaining - 1);
    this.audio.playHintChime();
    const id = puzzleOverride ?? this.activePuzzle;
    const msg =
      id === 'clock'
        ? 'Lokasi: Serambi Utama (Tengah). Sorot lantai berdarah tepat di depan Jam Bandul dengan Lampu UV [F] — jam tertulis pukul 03:15.'
        : id === 'piano'
          ? 'Lokasi: Ruang Musik (Timur Laut). Cek partitur tua di atas meja dekat Piano Antik & dinding UV: urutan tuts RE (D) → FA (F) → LA (A) → MI (E).'
          : id === 'breaker'
            ? 'Lokasi: Ambil Sikring di dalam Piano Antik (Ruang Musik), lalu ke Gudang Tenggara → Panel Listrik 9V. Aktifkan saklar A(2V)+B(3V)+C(4V) = 9V.'
            : id === 'safe'
              ? 'Lokasi: Perpustakaan (Barat Laut) → Brankas Kepala Panti. Angka tersimpan di Buku Tamu (Serambi), Jam Bandul (03:15→7), Asrama & Arsip: 4 - 7 - 2 - 9.'
              : id === 'archive_lock'
                ? 'Lokasi: Lantai 2 (naik tangga di Perpustakaan Barat) → Lemari Arsip Besi. Kode tanggal kebakaran tersimpan pada noda UV di lorong Lt.2: 1 - 2 - 0 - 7.'
                : id === 'nurse_quiz'
                  ? 'Lokasi: Kuis Perawat Dewi — guna logik keselamatan kebakaran (merangkak rendah), nombor GSM 112, pukul 03:15, dan bulan sebenar hari ini.'
                  : id === 'cryptogram'
                    ? 'Lokasi: Kriptogram Bawah Tanah — anjak Caesar (-3) supaya NHQDQJD menjadi KENANGA.'
                    : id === 'realtime_clock'
                      ? 'Jam Hidup (Serambi): Tetapkan jam & minit tepat sama seperti masa sebenar di telefon/jam tangan anda sekarang.'
                      : id === 'calendar_lock'
                        ? 'Kalendar Abadi (Perpustakaan): Tetapkan Hari, Tarikh, Bulan & Tahun HARI INI di dunia sebenar.'
                        : id === 'rotary_phone'
                          ? 'Telefon Dail (Serambi): Dail bomba (994/999/112), kemudian 0315, kemudian tarikh hari ini format DDMM.'
                          : id === 'radio_tuner'
                            ? 'Radio Analog (Asrama): AM 870 kHz → FM 103.5 MHz → FM (88 + jam sekarang).1 MHz.'
                            : id === 'medicine_mix'
                              ? 'Kotak Ubat (Arsip Lt.2): Pilih Madu + Garam + Kayu Putih, air 100 ml, suhu 40°C. Jangan campur peluntur!'
                              : id === 'compass_sundial'
                                ? 'Kompas Langit (Lorong Lt.2): Pagi=Timur, Tengah Hari=Utara/Selatan, Petang=Barat, Malam=Utara.'
                                : id === 'ritual'
                                  ? 'Lokasi: Bawah Tanah Utara → Altar Pengusiran. Posisi elemen tersimpan pada tulisan UV dinding ritual: Atas=API · Kanan=AIR · Bawah=TANAH · Kiri=ANGIN.'
                      : !this.solvedPuzzles.has('clock')
                        ? 'Menuju Jam Bandul di Serambi Utama (tengah ruangan). Nyalakan Senter UV [F] lalu periksa noda lantai & Buku Tamu di meja resepsionis (03:15).'
                        : !this.solvedPuzzles.has('piano')
                          ? 'Gunakan Kunci Musik untuk masuk Ruang Musik (Timur Laut). Jawaban melodi tersimpan di lembaran partitur dekat Piano Antik: D-F-A-E.'
                          : !this.solvedPuzzles.has('breaker')
                            ? 'Bawa Sikring dari Piano Antik ke Panel Listrik 9V di Gudang Tenggara (A+B+C = 9V).'
                            : !this.solvedPuzzles.has('safe')
                              ? 'Buka Brankas Kepala Panti di Perpustakaan Barat Laut menggunakan sandi 4-7-2-9 untuk mengambil Kemenyan Putih.'
                              : 'Bawa 3 Relik (Liontin Perak di Ruang Musik, Kemenyan Putih di Perpustakaan, Buku Harian Asli di Lantai 2) ke Altar Bawah Tanah Utara!';
    if (this.screen === 'PLAYING') this.showDialog('Lokasi Petunjuk & Jawaban', msg, 'clue', 7.5);
    this.emitHud();
    return msg;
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

    // 3D VICTORY / DEFEAT ENDING CUTSCENES
    if (this.screen === 'VICTORY_3D') {
      this.endingTime += dt;
      this.endingBeat = Math.min(3, Math.floor(this.endingTime / 5.5));
      const ang = this.endingTime * 0.42;
      this.camera.position.set(Math.sin(ang) * 5.2, 2.35 + Math.sin(this.endingTime * 0.6) * 0.25, Math.cos(ang) * 5.2);
      this.camera.lookAt(0, 1.65, 0);
      this.sealRings.forEach((r, idx) => {
        r.rotation.y += dt * (idx % 2 === 0 ? 1.1 : -1.4);
        r.rotation.x += dt * 0.45 * (idx + 1);
      });
      if (this.sealGhost) {
        const shrink = Math.max(0.25, 1 - Math.min(1, this.endingTime / 14) * 0.72);
        this.sealGhost.group.scale.setScalar(shrink);
        this.sealGhost.group.position.y = 0.2 + Math.sin(this.endingTime * 3) * 0.14;
        this.sealGhost.group.rotation.y += dt * 1.8;
        this.sealGhost.cloakMat.opacity = Math.max(0.18, shrink);
      }
      this.flashlight.intensity = 0;
      this.redStormLight.intensity = 0;
      this.jumpscareLight.intensity = 0;
      this.hudThrottleTimer += dt;
      if (this.hudThrottleTimer >= 0.2) {
        this.hudThrottleTimer = 0;
        this.emitHud();
      }
      return;
    }

    if (this.screen === 'DEFEAT_3D') {
      this.endingTime += dt;
      this.endingBeat = Math.min(3, Math.floor(this.endingTime / 5.2));
      const lean = Math.min(1, this.endingTime / 10);
      this.camera.position.set(Math.sin(this.endingTime * 1.2) * 0.18, 0.48, 1.85 - lean * 0.35);
      this.camera.lookAt(0, 1.65 - lean * 0.3, -1.8);
      if (this.soulGhost) {
        this.soulGhost.group.position.z = -1.9 + lean * 0.95;
        this.soulGhost.leftArm.rotation.x = -0.9 + Math.sin(this.endingTime * 4) * 0.18;
        this.soulGhost.rightArm.rotation.x = -0.9 - Math.sin(this.endingTime * 4) * 0.18;
      }
      this.soulOrbs.forEach((orb, idx) => {
        const p = (this.endingTime * 0.7 + idx / this.soulOrbs.length) % 1;
        const spread = (1 - p) * 1.3;
        const swirl = this.endingTime * 2.8 + idx * 1.1;
        orb.position.set(
          Math.cos(swirl) * spread,
          0.55 + p * 1.15 + Math.sin(swirl * 2) * 0.12,
          1.4 - p * 3.1,
        );
        orb.scale.setScalar(0.5 + (1 - p) * 0.8);
      });
      this.redLightningAlpha = 0.25 + (Math.sin(this.endingTime * 18) > 0.65 ? 0.6 : 0);
      this.flashlight.intensity = 2;
      this.hudThrottleTimer += dt;
      if (this.hudThrottleTimer >= 0.2) {
        this.hudThrottleTimer = 0;
        this.emitHud();
      }
      return;
    }

    // Animate only nearby props (big CPU savings!)
    this.propRefs.forEach(({ obj, anim }) => {
      const distSq =
        ((obj.tx + 0.5) * TILE_SIZE - this.player.x) ** 2 +
        ((obj.ty + 0.5) * TILE_SIZE - this.player.y) ** 2;
      if (distSq > 165 * 165) return;
      if (anim.pendulum) anim.pendulum.rotation.z = Math.sin(this.time * 2.1) * 0.24;
      if (anim.flame) {
        const flick = 0.9 + Math.sin(this.time * 14 + obj.tx) * 0.14;
        anim.flame.scale.set(flick, 0.85 + Math.sin(this.time * 19) * 0.22, flick);
      }
      if (anim.flameLight) {
        anim.flameLight.intensity = 2.6 + Math.sin(this.time * 13 + obj.ty) * 0.55;
      }
      if (anim.recordDisc) anim.recordDisc.rotation.y += dt * 1.4;
      if (anim.embers) {
        anim.embers.forEach((em, idx) => {
          em.scale.y = 0.65 + Math.abs(Math.sin(this.time * 9 + idx * 1.3)) * 0.7;
        });
      }
      if (anim.haloMesh && (obj.kind === 'paper' || obj.kind === 'battery' || obj.kind === 'pill' || obj.kind === 'relic' || obj.kind === 'key')) {
        const mat = anim.haloMesh.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.2 + Math.sin(this.time * 3.0 + obj.tx) * 0.08;
      }
      if (anim.uvMat) {
        const uvBoost = this.player.flashlight === 'UV' && distSq < 120 * 120 ? 0.92 : 0.06;
        anim.uvMat.opacity = THREE.MathUtils.damp(anim.uvMat.opacity, uvBoost, 6, dt);
      }
    });

    // Smoothly swing hinged doors open/closed (eased rotation per door hinge direction)
    this.doorMeshes.forEach((dm) => {
      if (Math.abs(dm.currentOpen - dm.openTarget) < 0.002) return;
      dm.currentOpen = THREE.MathUtils.damp(dm.currentOpen, dm.openTarget, 6.2, dt);
      const eased = 1 - Math.pow(1 - dm.currentOpen, 3);
      dm.hinge.rotation.y = dm.swingSign * eased * dm.swingAngle;
    });

    // Flickering overhead L4D fluorescent lights
    for (const cl of this.ceilingLights) {
      let mult = 1;
      if (cl.broken) {
        const n = Math.sin(this.time * 17 + cl.phase) * Math.sin(this.time * 43 + cl.phase);
        mult = n > 0.65 ? 0.12 : n < -0.55 ? 0.35 : 1.0;
      } else {
        mult = 0.92 + Math.sin(this.time * 6 + cl.phase) * 0.08;
      }
      if (this.redLightningAlpha > 0.25) mult *= 0.25;
      cl.light.intensity = cl.baseIntensity * mult;
    }

    // External Weather outside windows (storm / rain / calm)
    const wm = this.settings.weatherMode ?? 'storm';
    if (this.rainGroup) {
      const showRain = wm !== 'calm';
      this.rainGroup.visible = showRain;
      if (showRain) {
        const fallSpeed = wm === 'storm' ? 9.5 : 5.2;
        this.lastRainSpeed = fallSpeed;
        const offset = (this.time * fallSpeed) % (WALL_H * 0.9);
        this.rainGroup.position.y = -offset;
      }
    }
    void this.lastRainSpeed;

    if (wm === 'storm') {
      this.stormLightningTimer -= dt;
      if (this.stormLightningTimer <= 0) {
        this.stormLightningTimer = 5.5 + Math.random() * 7.5;
        this.stormLightningAlpha = 1.0;
        if (this.screen === 'PLAYING') this.audio.playThunder();
      }
      this.stormLightningAlpha = Math.max(0, this.stormLightningAlpha - dt * 2.1);
    } else if (wm === 'rain') {
      this.stormLightningTimer -= dt;
      if (this.stormLightningTimer <= 0) {
        this.stormLightningTimer = 15 + Math.random() * 14;
        this.stormLightningAlpha = 0.45;
      }
      this.stormLightningAlpha = Math.max(0, this.stormLightningAlpha - dt * 1.4);
    } else {
      this.stormLightningAlpha = 0;
    }

    const stormPulse = this.stormLightningAlpha > 0.35 ? Math.sin(this.time * 58) * 0.3 + 0.7 : 0;
    const baseR = wm === 'calm' ? 0.5 : 0.42;
    const baseG = wm === 'calm' ? 0.62 : 0.58;
    const baseB = wm === 'calm' ? 0.8 : 0.72;
    const winR = Math.min(1, baseR + stormPulse * 0.55 + this.redLightningAlpha * 0.55);
    const winG = Math.max(0.05, baseG + stormPulse * 0.4 - this.redLightningAlpha * 0.48);
    const winB = Math.max(0.05, baseB + stormPulse * 0.28 - this.redLightningAlpha * 0.62);
    const colorHash =
      ((Math.round(winR * 25) & 0xff) << 16) |
      ((Math.round(winG * 25) & 0xff) << 8) |
      (Math.round(winB * 25) & 0xff);
    if (colorHash !== this.lastWinColorHash) {
      this.lastWinColorHash = colorHash;
      this.windowMats.forEach((m) => m.color.setRGB(winR, winG, winB));
    }
    this.lightningDirLight.intensity = (wm === 'calm' ? 0.45 : 0.22) + this.stormLightningAlpha * 3.0;

    // Gentle floating dust motes (whole mesh sway — zero per-frame GPU upload!)
    if (this.dustPoints) {
      this.dustPoints.position.y = Math.sin(this.time * 0.45) * 0.12;
      this.dustPoints.position.x = Math.cos(this.time * 0.32) * 0.08;
    }

    // Ambient sweeping camera on TITLE screen (Left 4 Dead foyer cinematic!)
    if (this.screen === 'TITLE') {
      const fx = 17.5 * CELL + Math.sin(this.time * 0.24) * 3.8;
      const fz = 14.8 * CELL + Math.cos(this.time * 0.19) * 1.4;
      this.camera.position.set(fx, 1.9, fz);
      this.camera.rotation.set(-0.04, Math.sin(this.time * 0.18) * 0.45, 0);
      this.flashlight.intensity = 28;
      this.flashlight.color.setHex(0xffe7bf);
      this.updateGhostModels(dt);
      return;
    }

    if (this.screen !== 'PLAYING') {
      this.updatePostUniforms(dt);
      return;
    }

    this.elapsedSeconds += dt;
    this.player.invulnTimer = Math.max(0, this.player.invulnTimer - dt);
    this.player.flashCooldown = Math.max(0, this.player.flashCooldown - dt);
    this.whiteFlashAlpha = Math.max(0, this.whiteFlashAlpha - dt * 2.8);
    this.checkpointBannerTimer = Math.max(0, this.checkpointBannerTimer - dt);
    this.shakeMag = Math.max(0, this.shakeMag - dt * 1.9);

    if (this.dialogTimer > 0) {
      this.dialogTimer -= dt;
      if (this.dialogTimer <= 0) this.dialog = null;
    }

    // Handle 3-second faint blackout + wake-up animation!
    if (this.faintPhase === 'blackout') {
      this.faintTimer -= dt;
      this.faintProgress = Math.min(1, 1 - this.faintTimer / 3.0);
      const dropY = THREE.MathUtils.lerp(EYE_H, 0.36, Math.min(1, this.faintProgress * 2.2));
      this.camera.position.set(this.player.x * TO_3D, dropY, this.player.y * TO_3D);
      this.camera.rotation.set(-0.45 * Math.min(1, this.faintProgress * 2), this.player.yaw, 0.38 * Math.min(1, this.faintProgress * 2));
      this.jumpscareTimer = Math.max(0, this.jumpscareTimer - dt);
      this.jumpscareAlpha = Math.max(0, this.jumpscareTimer / 0.95);
      this.redLightningTimer = Math.max(0, this.redLightningTimer - dt);
      this.redLightningAlpha = Math.max(0, this.redLightningTimer / 0.9);
      this.lungeGhostModel.group.visible = this.jumpscareAlpha > 0.12 && !this.reducedMotion;
      if (this.faintTimer <= 0) {
        this.faintPhase = 'waking';
        this.faintTimer = 1.8;
        this.faintProgress = 0;
        this.player.invulnTimer = 3.6;
        this.showDialog(
          `Tersadar (Pingsan ${this.faintCount}/${this.maxFaints})`,
          this.faintCount === 4
            ? 'Pandanganmu kabur! Sekali lagi pingsan, arwah akan mengambil kewarasanmu!'
            : 'Kau tersadar dari lantai yang dingin... Cepat menjauh atau gunakan Flash UV [SPACE]!',
          'danger',
          4.2,
        );
      }
      this.hudThrottleTimer += dt;
      if (this.hudThrottleTimer >= 0.08) {
        this.hudThrottleTimer = 0;
        this.emitHud();
      }
      return;
    }

    if (this.faintPhase === 'waking') {
      this.faintTimer -= dt;
      this.faintProgress = Math.min(1, 1 - this.faintTimer / 1.8);
      const ease = 1 - (1 - this.faintProgress) * (1 - this.faintProgress);
      const riseY = THREE.MathUtils.lerp(0.36, EYE_H, ease);
      const swayRoll = Math.sin(this.faintProgress * Math.PI * 2) * 0.16 * (1 - this.faintProgress);
      this.camera.position.set(this.player.x * TO_3D, riseY, this.player.y * TO_3D);
      this.camera.rotation.set(THREE.MathUtils.lerp(-0.4, this.player.pitch, ease), this.player.yaw, swayRoll);
      this.lungeGhostModel.group.visible = false;
      if (this.faintTimer <= 0) {
        this.faintPhase = 'none';
        this.faintProgress = 0;
      }
      this.hudThrottleTimer += dt;
      if (this.hudThrottleTimer >= 0.08) {
        this.hudThrottleTimer = 0;
        this.emitHud();
      }
      return;
    }

    // Smooth doorway enter/exit walk-through transition animation
    this.doorAnimCooldown = Math.max(0, this.doorAnimCooldown - dt);
    if (this.doorAnimActive) {
      this.doorAnimTimer += dt;
      const t = Math.min(1, this.doorAnimTimer / this.doorAnimDuration);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      this.player.x = THREE.MathUtils.lerp(this.doorAnimFromX, this.doorAnimToX, ease);
      this.player.y = THREE.MathUtils.lerp(this.doorAnimFromY, this.doorAnimToY, ease);
      this.player.bobPhase += dt * 11.5;
      // Soft dark threshold dip at midpoint (peaks at t=0.5 as player passes through doorway frame)
      this.doorAnimFade = Math.sin(t * Math.PI) * 0.42;
      if (t >= 1) {
        this.doorAnimActive = false;
        this.doorAnimFade = 0;
      }
    } else {
      this.doorAnimFade = Math.max(0, this.doorAnimFade - dt * 3.0);
    }

    // === PLAYER FIRST-PERSON MOVEMENT ===
    let fwd = 0;
    let strafe = 0;
    if (!this.doorAnimActive) {
      if (this.keys.has('w') || this.keys.has('arrowup')) fwd += 1;
      if (this.keys.has('s') || this.keys.has('arrowdown')) fwd -= 1;
      if (this.keys.has('d') || this.keys.has('arrowright')) strafe += 1;
      if (this.keys.has('a') || this.keys.has('arrowleft')) strafe -= 1;
      if (Math.abs(this.joyY) > 0.05) fwd -= this.joyY;
      if (Math.abs(this.joyX) > 0.05) strafe += this.joyX;
    }

    const moveLen = Math.hypot(fwd, strafe);
    const moving = moveLen > 0.05 || this.doorAnimActive;
    if (moving && !this.doorAnimActive) this.tutorialFlags.moved = true;

    const wantSprint = !this.doorAnimActive && (this.keys.has('shift') || this.touchSprint) && moving && this.player.stamina > 4;
    if (wantSprint && this.difficulty !== 'GHOST') this.player.stamina = Math.max(0, this.player.stamina - 22 * dt);
    else this.player.stamina = Math.min(100, this.player.stamina + 16 * dt);

    const archSlow = this.difficulty !== 'GHOST' && this.archivistFear > 0.25 ? 1 - this.archivistFear * 0.2 : 1;
    const baseSpeed = (wantSprint ? 76 : 48) * archSlow; // in 2D tile-pixels/sec
    if (moveLen > 0.05) {
      const nf = fwd / Math.max(1, moveLen);
      const ns = strafe / Math.max(1, moveLen);
      const sinY = Math.sin(this.player.yaw);
      const cosY = Math.cos(this.player.yaw);
      const vx = (-sinY * nf + cosY * ns) * baseSpeed * dt;
      const vy = (-cosY * nf - sinY * ns) * baseSpeed * dt;
      this.tryMovePlayer(vx, vy);
      this.player.bobPhase += dt * (wantSprint ? 13 : 8.5);
      // Random creaky wood floorboard sound on wooden tiles
      const tx = Math.floor(this.player.x / TILE_SIZE);
      const ty = Math.floor(this.player.y / TILE_SIZE);
      const tile = this.map[ty]?.[tx];
      if ((tile === 1 || tile === 2) && Math.random() < dt * (wantSprint ? 0.55 : 0.28)) {
        this.audio.playCreakyWood();
      }
    }

    // Room & safe zone check + automatic doorway enter/exit transition on open door tiles
    const ptx = Math.floor(this.player.x / TILE_SIZE);
    const pty = Math.floor(this.player.y / TILE_SIZE);
    if (!this.doorAnimActive && this.doorAnimCooldown <= 0 && this.map[pty]?.[ptx] === 8) {
      const key = `${ptx},${pty}`;
      if (key !== this.lastDoorTileKey) {
        this.lastDoorTileKey = key;
        const wallLR = this.map[pty]?.[ptx - 1] === 5 || this.map[pty]?.[ptx + 1] === 5;
        this.doorAnimCooldown = 1.6;
        this.doorAnimFade = 0.28;
        this.audio.playDoorCreak();
        // Gentle step-through camera breath while preserving full player control
        if (wallLR) {
          this.player.bobPhase += 0.9;
        }
      }
    } else if (this.map[pty]?.[ptx] !== 8) {
      this.lastDoorTileKey = '';
    }
    const room = this.getRoomName(ptx, pty);
    this.player.roomId = room.id;
    this.player.roomName = room.name;
    this.visitedRooms.add(room.id);
    this.player.inSafeZone = this.props.some(
      (p) => p.safeZone && Math.hypot((p.tx + 0.5) * TILE_SIZE - this.player.x, (p.ty + 0.5) * TILE_SIZE - this.player.y) < 34,
    );

    // Battery & Sanity drain
    const drainMult =
      this.difficulty === 'GHOST'
        ? 0
        : this.difficulty === 'EASY'
          ? 0.65
          : this.difficulty === 'NORMAL'
            ? 1.0
            : this.difficulty === 'HARD'
              ? 1.38
              : 1.85;

    if (this.player.flashlight !== 'OFF' && this.difficulty !== 'GHOST') {
      const rate = this.player.flashlight === 'UV' ? 1.55 : 0.72;
      this.player.battery = Math.max(0, this.player.battery - rate * drainMult * dt);
      if (this.player.battery <= 0) this.player.flashlight = 'OFF';
    }

    const gDist = this.currentFloor === 1 ? Math.hypot(this.ghost.x - this.player.x, this.ghost.y - this.player.y) : 999;
    let sDelta = 0;
    if (this.player.inSafeZone) sDelta += 4.2;
    else if (this.difficulty !== 'GHOST') {
      sDelta -= (this.player.flashlight === 'OFF' ? 2.4 : 0.55) * drainMult;
      if (gDist < 95) sDelta -= (1 - gDist / 95) * 6.5 * drainMult;
    }
    if (this.difficulty !== 'GHOST') {
      this.player.sanity = THREE.MathUtils.clamp(this.player.sanity + sDelta * dt, 0, 100);
      if (this.player.sanity <= 0) {
        this.startDefeatCutscene('Kewarasanmu habis total dan diserap oleh Arsip Kenanga.');
        return;
      }
    }

    // Flashlight visual properties
    if (this.player.flashlight === 'OFF') {
      this.flashlight.intensity = 0;
      this.flashlightFill.intensity = 0.25;
    } else if (this.player.flashlight === 'UV') {
      this.flashlight.color.setHex(0xb37aff);
      this.flashlight.intensity = 42;
      this.flashlightFill.color.setHex(0x8844ff);
      this.flashlightFill.intensity = 1.9;
    } else {
      const flicker = this.player.battery < 18 && Math.sin(this.time * 32) > 0.6 ? 0.28 : 1;
      this.flashlight.color.setHex(0xffe8bf);
      this.flashlight.intensity = 46 * flicker;
      this.flashlightFill.color.setHex(0xffdfb0);
      this.flashlightFill.intensity = 1.65 * flicker;
    }

    // Critical sanity intense distortion + periodic dramatic RED LIGHTNING flashes!
    const targetDist = this.difficulty === 'GHOST' ? 0 : Math.max(0, (38 - this.player.sanity) / 38);
    this.sanityDistortion = THREE.MathUtils.damp(this.sanityDistortion, Math.max(targetDist, this.jumpscareAlpha * 0.95), 4.2, dt);

    if (this.difficulty !== 'GHOST' && this.player.sanity < 32) {
      this.sanityTerrorTimer -= dt;
      if (this.sanityTerrorTimer <= 0) {
        this.sanityTerrorTimer = 4.2 + Math.random() * 4.5;
        this.triggerRedJumpscare('sanity', 0.85);
        this.spawnHallucinationShadow();
      }
    } else if (this.difficulty !== 'GHOST' && this.player.sanity < 62) {
      this.corridorScareTimer -= dt;
      if (this.corridorScareTimer <= 0) {
        this.corridorScareTimer = 16 + Math.random() * 14;
        this.triggerRedJumpscare('corridor', 0.62);
        this.spawnHallucinationShadow();
      }
    }

    // Jumpscare decay & red lightning strobe
    if (this.jumpscareTimer > 0) {
      this.jumpscareTimer -= dt;
      this.jumpscareAlpha = Math.max(0, this.jumpscareTimer / 0.95);
    } else {
      this.jumpscareAlpha = Math.max(0, this.jumpscareAlpha - dt * 2.5);
    }
    if (this.redLightningTimer > 0) {
      this.redLightningTimer -= dt;
      const strobe = Math.sin(this.time * 58) > -0.15 ? 1 : 0.25;
      this.redLightningAlpha = Math.min(1, (this.redLightningTimer / 0.9) * strobe);
    } else {
      this.redLightningAlpha = Math.max(0, this.redLightningAlpha - dt * 3.0);
    }

    // Low sanity whispers
    if (this.player.sanity < 52) {
      this.whisperTimer -= dt;
      if (this.whisperTimer <= 0) {
        this.whisperTimer = 3.2 + Math.random() * 3.5;
        const pool = this.currentFloor === 2 ? ARCHIVIST_WHISPERS : LOW_SANITY_WHISPERS;
        const w: WhisperMessage = {
          id: this.whisperIdCounter++,
          text: pool[Math.floor(Math.random() * pool.length)],
          distorted: this.player.sanity < 26,
          xPct: 18 + Math.random() * 64,
          yPct: 24 + Math.random() * 44,
        };
        this.whispers = [...this.whispers.slice(-3), w];
        this.audio.playWhisper();
      }
    }

    // EMF calculation
    let bestEmf = 1;
    if (gDist < 150) bestEmf = Math.max(bestEmf, gDist < 55 ? 5 : gDist < 95 ? 4 : 3);
    if (this.currentFloor === 2) {
      const aDist = Math.hypot(this.archivist.x - this.player.x, this.archivist.y - this.player.y);
      if (aDist < 150) bestEmf = Math.max(bestEmf, aDist < 55 ? 5 : aDist < 95 ? 4 : 3);
    }
    for (const p of this.props) {
      if (p.activated) continue;
      if (p.clueId && this.cluesFound.has(p.clueId)) continue;
      const d = Math.hypot((p.tx + 0.5) * TILE_SIZE - this.player.x, (p.ty + 0.5) * TILE_SIZE - this.player.y);
      if (d < 68 && p.emfStrength) bestEmf = Math.max(bestEmf, p.emfStrength);
    }
    this.player.emfLevel = bestEmf;

    // Update Ghost AI
    this.updateGhostAI(dt, gDist);
    this.updateArchivistAI(dt);
    this.updateGhostModels(dt);

    // Shadow hallucination timer
    if (this.shadowActive) {
      this.shadowTimer -= dt;
      this.shadowModel.group.visible = true;
      this.shadowModel.group.position.set(this.shadowX, 0, this.shadowZ);
      this.shadowModel.group.lookAt(this.camera.position.x, 0, this.camera.position.z);
      if (this.shadowTimer <= 0) {
        this.shadowActive = false;
        this.shadowModel.group.visible = false;
      }
    }

    // Position 3D First-Person camera with head-bob, Dutch angle tilt, shake & FOV rush
    const bobY = moving && !this.reducedMotion ? Math.sin(this.player.bobPhase) * 0.065 : 0;
    const shakeX = !this.reducedMotion ? (Math.random() - 0.5) * this.shakeMag : 0;
    const shakeY = !this.reducedMotion ? (Math.random() - 0.5) * this.shakeMag : 0;
    this.camera.position.set(
      this.player.x * TO_3D + shakeX,
      EYE_H + bobY + shakeY,
      this.player.y * TO_3D,
    );
    const dutchRoll =
      this.jumpscareAlpha > 0.05
        ? Math.sin(this.time * 42) * 0.16 * this.jumpscareAlpha
        : this.sanityDistortion > 0.1
          ? Math.sin(this.time * 2.4) * 0.048 * this.sanityDistortion
          : 0;
    this.camera.rotation.set(this.player.pitch, this.player.yaw, dutchRoll);

    const targetFov = this.doorAnimFade > 0.08 ? 63.5 : wantSprint ? 75 : this.jumpscareAlpha > 0.08 ? 56 : 68;
    if (Math.abs(this.camera.fov - targetFov) > 0.08) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7.5, dt);
      this.camera.updateProjectionMatrix();
    }

    // Lunge jumpscare 3D ghost right into camera lens!
    const showLunge = this.jumpscareAlpha > 0.08 && !this.reducedMotion;
    this.lungeGhostModel.group.visible = showLunge;
    if (showLunge) {
      const jitterX = (Math.random() - 0.5) * 0.14;
      const jitterY = (Math.random() - 0.5) * 0.1;
      this.lungeGhostModel.group.position.set(jitterX, -1.96 + jitterY, -0.92 + (1 - this.jumpscareAlpha) * -0.45);
      if (this.lungeGhostModel.jaw) {
        this.lungeGhostModel.jaw.scale.y = 1.45 + Math.abs(Math.sin(this.time * 48)) * 1.1;
      }
      this.lungeGhostModel.leftArm.rotation.x = -0.8 + Math.sin(this.time * 36) * 0.35;
      this.lungeGhostModel.rightArm.rotation.x = -0.8 - Math.sin(this.time * 36) * 0.35;
    }

    this.jumpscareLight.intensity = this.redLightningAlpha * 14 + this.jumpscareAlpha * 8;
    this.redStormLight.position.copy(this.camera.position);
    this.redStormLight.intensity = this.redLightningAlpha * 18;

    // Update Web Audio ambience
    const pTile = this.map[pty]?.[ptx];
    this.audio.updateAmbience(
      dt,
      true,
      this.player.sanity,
      this.player.emfLevel,
      this.player.emfActive,
      gDist,
      moving,
      wantSprint,
      pTile === 4 || pTile === 10 || pTile === 11,
    );

    this.updatePostUniforms(dt);

    // Update 2-slot pooled ceiling lights on low-end / Android (ZERO heap allocations per frame!)
    if (this.roomLightPool.length > 0 && this.roomFixtureMeta.length > 0) {
      const pxw = (this.player.x / TILE_SIZE) * CELL;
      const pzw = (this.player.y / TILE_SIZE) * CELL;
      let d0 = Infinity;
      let d1 = Infinity;
      let i0 = -1;
      let i1 = -1;
      for (let i = 0; i < this.roomFixtureMeta.length; i++) {
        const m = this.roomFixtureMeta[i];
        const d = (m.x - pxw) * (m.x - pxw) + (m.z - pzw) * (m.z - pzw);
        if (d < d0) {
          d1 = d0;
          i1 = i0;
          d0 = d;
          i0 = i;
        } else if (d < d1) {
          d1 = d;
          i1 = i;
        }
      }
      const picks = [i0, i1];
      for (let i = 0; i < this.roomLightPool.length; i++) {
        const pick = this.roomFixtureMeta[picks[i]];
        if (!pick) continue;
        const pl = this.roomLightPool[i];
        pl.position.set(pick.x, WALL_H - 0.72, pick.z);
        pl.color.setHex(pick.color);
        const flicker = pick.broken ? (Math.sin(this.time * 11 + pick.phase) > 0.2 ? 0.85 : 0.25) : 1.0;
        pl.intensity = pick.intensity * flicker;
      }
    }

    this.hudThrottleTimer += dt;
    const hudInterval = this.fastMobileMode ? 0.14 : 0.085;
    if (this.hudThrottleTimer >= hudInterval) {
      this.hudThrottleTimer = 0;
      this.emitHud();
    }
  }

  private updatePostUniforms(_dt: number): void {
    if (!this.postPass) return;
    this.postPass.uniforms.uTime.value = this.time;
    this.postPass.uniforms.uDistortion.value = this.sanityDistortion;
    this.postPass.uniforms.uRedFlash.value = this.redLightningAlpha;
    this.postPass.uniforms.uWhiteFlash.value = this.whiteFlashAlpha;
    this.postPass.uniforms.uJumpscare.value = this.jumpscareAlpha;
  }

  private spawnHallucinationShadow(): void {
    this.camera.getWorldDirection(_dirVec);
    _dirVec.y = 0;
    _dirVec.normalize();
    this.shadowX = this.camera.position.x + _dirVec.x * 7.5;
    this.shadowZ = this.camera.position.z + _dirVec.z * 7.5;
    this.shadowActive = true;
    this.shadowTimer = 1.65;
  }

  private tryMovePlayer(dx: number, dy: number): void {
    const r = 4.2;
    if (!this.collides(this.player.x + dx, this.player.y, r)) this.player.x += dx;
    if (!this.collides(this.player.x, this.player.y + dy, r)) this.player.y += dy;
  }

  private collides(px: number, py: number, r: number): boolean {
    const corners = [
      [px - r, py - r],
      [px + r, py - r],
      [px - r, py + r],
      [px + r, py + r],
    ];
    for (const [cx, cy] of corners) {
      const tx = Math.floor(cx / TILE_SIZE);
      const ty = Math.floor(cy / TILE_SIZE);
      if (tx < 0 || tx >= MAP_W || ty < 0 || ty >= MAP_H) return true;
      const t = this.map[ty][tx];
      if (t === 0 || t === 5 || t === 6 || t === 7 || t === 9) return true;
    }
    return false;
  }

  private isWallTileAt(tx: number, ty: number): boolean {
    const t = this.map[ty]?.[tx];
    return t === undefined || t === 0 || t === 5 || t === 6 || t === 9;
  }

  private hasGhostLineOfSight(gx: number, gy: number, px: number, py: number, maxDist: number): boolean {
    const dist = Math.hypot(px - gx, py - gy);
    if (dist > maxDist) return false;
    // If phasing right out of the wall very close to player, ghost senses them immediately
    if (dist < 42) return true;
    const steps = Math.min(18, Math.max(4, Math.ceil(dist / 10)));
    for (let i = 1; i < steps; i++) {
      const f = i / steps;
      const sx = gx + (px - gx) * f;
      const sy = gy + (py - gy) * f;
      if (this.isWallTileAt(Math.floor(sx / TILE_SIZE), Math.floor(sy / TILE_SIZE))) {
        return false;
      }
    }
    return true;
  }

  private pickRandomGhostRoam(floor: 1 | 2): { x: number; y: number } {
    if (floor === 2) {
      return {
        x: (38 + Math.random() * 9) * TILE_SIZE,
        y: (3 + Math.random() * 16) * TILE_SIZE,
      };
    }
    return {
      x: (2 + Math.random() * 31) * TILE_SIZE,
      y: (2 + Math.random() * 21) * TILE_SIZE,
    };
  }

  private updateGhostAI(dt: number, gDist: number): void {
    const g = this.ghost;
    g.animTime += dt;
    if (this.difficulty === 'GHOST') {
      g.state = 'PATROL';
      this.ghostChaseMemory = 0;
    }
    if (g.state === 'STUNNED') {
      g.stateTimer -= dt;
      if (g.stateTimer <= 0) g.state = 'PATROL';
      return;
    }

    const speedMult =
      this.difficulty === 'GHOST' ? 0.55 : this.difficulty === 'EASY' ? 0.72 : this.difficulty === 'NORMAL' ? 1.0 : this.difficulty === 'HARD' ? 1.25 : 1.5;

    // Ghost only locks onto player when it actually SEES the player (line-of-sight!)
    const seesPlayer =
      this.currentFloor === 1 &&
      this.difficulty !== 'GHOST' &&
      !this.player.inSafeZone &&
      this.hasGhostLineOfSight(g.x, g.y, this.player.x, this.player.y, 165);

    if (seesPlayer) {
      g.state = 'CHASE';
      this.ghostChaseMemory = 2.8;
      this.ghostLastSeenX = this.player.x;
      this.ghostLastSeenY = this.player.y;
    } else if (this.ghostChaseMemory > 0 && this.currentFloor === 1 && !this.player.inSafeZone && this.difficulty !== 'GHOST') {
      this.ghostChaseMemory -= dt;
      g.state = 'CHASE';
    } else {
      g.state = 'PATROL';
      this.ghostChaseMemory = 0;
    }

    if (g.state === 'CHASE') {
      // Phases smoothly straight through walls toward player / last-seen spot!
      const tx = seesPlayer ? this.player.x : this.ghostLastSeenX;
      const ty = seesPlayer ? this.player.y : this.ghostLastSeenY;
      const dx = tx - g.x;
      const dy = ty - g.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      const spd = 33 * speedMult;
      g.x += (dx / d) * spd * dt;
      g.y += (dy / d) * spd * dt;

      if (gDist < 16 && this.player.invulnTimer <= 0 && this.faintPhase === 'none') {
        const dmg = this.difficulty === 'EASY' ? 16 : this.difficulty === 'NORMAL' ? 22 : 30;
        this.player.sanity = Math.max(12, this.player.sanity - dmg);
        g.state = 'STUNNED';
        g.stateTimer = 4.5;
        this.ghostChaseMemory = 0;
        this.triggerFaint('penjaga', g);
      }
    } else {
      // Random wall-phasing wandering across Floor 1
      this.ghostRoamTimer -= dt;
      const dx = this.ghostRoamX - g.x;
      const dy = this.ghostRoamY - g.y;
      const d = Math.hypot(dx, dy);
      if (d < 12 || this.ghostRoamTimer <= 0) {
        const next = this.pickRandomGhostRoam(1);
        this.ghostRoamX = next.x;
        this.ghostRoamY = next.y;
        this.ghostRoamTimer = 4.0 + Math.random() * 5.0;
      } else {
        const spd = 21 * speedMult;
        // Subtle spectral side-sway so movement feels organic & ghostly
        const sway = Math.sin(this.time * 1.4 + g.animTime) * 0.25;
        const nx = dx / d;
        const ny = dy / d;
        g.x += (nx - ny * sway) * spd * dt;
        g.y += (ny + nx * sway) * spd * dt;
      }
    }
  }

  private triggerFaint(attacker: 'penjaga' | 'archivist', entity: GhostEntity): void {
    this.faintCount += 1;
    this.triggerRedJumpscare('caught', 1.0);
    // Push attacker safely away so player doesn't get insta-hit on wake-up
    const dx = entity.x - this.player.x;
    const dy = entity.y - this.player.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    entity.x += (dx / len) * 90;
    entity.y += (dy / len) * 90;

    if (this.faintCount >= this.maxFaints) {
      this.startDefeatCutscene(
        attacker === 'archivist'
          ? 'Kau pingsan 5 kali di lorong Lantai 2. Pengarsip Tanpa Wajah merenggut kewarasanmu.'
          : 'Kau pingsan 5 kali ditelan teror. Penjaga Kenanga mengambil seluruh kewarasanmu.',
      );
      return;
    }
    this.faintPhase = 'blackout';
    this.faintTimer = 3.0;
    this.faintProgress = 0;
    this.player.invulnTimer = 5.5;
    this.emitHud();
  }

  private updateArchivistAI(dt: number): void {
    const a = this.archivist;
    a.animTime += dt;
    this.archivistStingerCooldown = Math.max(0, this.archivistStingerCooldown - dt);
    this.archivistWhisperCooldown = Math.max(0, this.archivistWhisperCooldown - dt);

    if (a.state === 'STUNNED') {
      a.stateTimer -= dt;
      if (a.stateTimer <= 0) a.state = 'PATROL';
      return;
    }

    const dist = Math.hypot(a.x - this.player.x, a.y - this.player.y);
    const seesPlayer =
      this.currentFloor === 2 &&
      this.difficulty !== 'GHOST' &&
      !this.player.inSafeZone &&
      this.hasGhostLineOfSight(a.x, a.y, this.player.x, this.player.y, 150);

    if (seesPlayer) {
      a.state = 'CHASE';
      this.archivistChaseMemory = 2.6;
      this.archivistLastSeenX = this.player.x;
      this.archivistLastSeenY = this.player.y;
    } else if (this.archivistChaseMemory > 0 && this.currentFloor === 2 && !this.player.inSafeZone && this.difficulty !== 'GHOST') {
      this.archivistChaseMemory -= dt;
      a.state = 'CHASE';
    } else {
      a.state = 'PATROL';
      this.archivistChaseMemory = 0;
    }

    if (a.state === 'CHASE') {
      const tx = seesPlayer ? this.player.x : this.archivistLastSeenX;
      const ty = seesPlayer ? this.player.y : this.archivistLastSeenY;
      const dx = tx - a.x;
      const dy = ty - a.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      const spd = 29;
      a.x += (dx / d) * spd * dt;
      a.y += (dy / d) * spd * dt;
    } else if (this.archivistPauseTimer > 0) {
      this.archivistPauseTimer -= dt;
    } else {
      this.archivistRoamTimer -= dt;
      const dx = this.archivistRoamX - a.x;
      const dy = this.archivistRoamY - a.y;
      const d = Math.hypot(dx, dy);
      if (d < 10 || this.archivistRoamTimer <= 0) {
        const next = this.pickRandomGhostRoam(2);
        this.archivistRoamX = next.x;
        this.archivistRoamY = next.y;
        this.archivistRoamTimer = 3.5 + Math.random() * 4.5;
        this.archivistPauseTimer = 0.5 + Math.random() * 1.1;
      } else {
        const spd = 20;
        a.x += (dx / d) * spd * dt;
        a.y += (dy / d) * spd * dt;
      }
    }

    if (this.currentFloor !== 2) {
      this.archivistFear = Math.max(0, this.archivistFear - dt * 1.4);
      return;
    }

    const targetFear = dist < 115 && !this.player.inSafeZone ? Math.max(0, 1 - dist / 115) : 0;
    this.archivistFear = THREE.MathUtils.damp(this.archivistFear, targetFear, 4, dt);
    if (targetFear > 0.55 && this.archivistStingerCooldown <= 0 && this.difficulty !== 'GHOST') {
      this.audio.playArchivistDread();
      this.triggerRedJumpscare('corridor', 0.55);
      this.archivistStingerCooldown = 8;
    }
    if (
      dist < 15 &&
      this.difficulty !== 'GHOST' &&
      this.player.invulnTimer <= 0 &&
      !this.player.inSafeZone &&
      this.faintPhase === 'none'
    ) {
      this.player.sanity = Math.max(12, this.player.sanity - 22);
      a.state = 'STUNNED';
      a.stateTimer = 4.5;
      this.archivistChaseMemory = 0;
      this.triggerFaint('archivist', a);
    }
  }

  private updateGhostModels(_dt: number): void {
    const animateG = (m: GhostModel3D, g: GhostEntity) => {
      m.group.position.set(g.x * TO_3D, 0, g.y * TO_3D);
      m.group.lookAt(this.camera.position.x, 0, this.camera.position.z);
      m.body.scale.y = 1 + Math.sin(this.time * 2.4 + g.animTime) * 0.025;
      m.leftArm.rotation.x = Math.sin(this.time * 2.8) * 0.22;
      m.rightArm.rotation.x = -Math.sin(this.time * 2.8) * 0.22;
      if (m.ledger) {
        m.ledger.position.y = 1.55 + Math.sin(this.time * 3.1) * 0.12;
        m.ledger.rotation.y += 0.02;
      }
      const stunned = g.state === 'STUNNED';
      const insideWall = this.isWallTileAt(Math.floor(g.x / TILE_SIZE), Math.floor(g.y / TILE_SIZE));
      // Spectral translucent phase shimmer whenever ghost drifts right through a solid wall!
      m.cloakMat.opacity = stunned
        ? 0.35 + Math.sin(this.time * 24) * 0.2
        : insideWall
          ? 0.44 + Math.sin(this.time * 8) * 0.1
          : 0.92;
      m.eyes.forEach((em) => em.color.setHex(g.state === 'CHASE' ? 0xff172a : g.variant === 'archivist' ? 0x7ef2ff : 0xff453a));
    };
    this.ghostModel.group.visible = this.currentFloor === 1;
    this.archivistModel.group.visible = this.currentFloor === 2;
    animateG(this.ghostModel, this.ghost);
    animateG(this.archivistModel, this.archivist);
  }

  private startDoorTransition(tx: number, ty: number, horizontal: boolean, duration = 0.6): void {
    const cx = (tx + 0.5) * TILE_SIZE;
    const cy = (ty + 0.5) * TILE_SIZE;
    const push = TILE_SIZE * 1.15;
    this.doorAnimFromX = this.player.x;
    this.doorAnimFromY = this.player.y;
    if (horizontal) {
      const dirY = this.player.y >= cy ? -1 : 1;
      this.doorAnimToX = cx;
      this.doorAnimToY = cy + dirY * push;
    } else {
      const dirX = this.player.x >= cx ? -1 : 1;
      this.doorAnimToX = cx + dirX * push;
      this.doorAnimToY = cy;
    }
    this.doorAnimDuration = duration;
    this.doorAnimTimer = 0;
    this.doorAnimActive = true;
    this.doorAnimCooldown = duration + 1.2;
    this.lastDoorTileKey = `${tx},${ty}`;
    this.audio.playDoorCreak();
  }

  private findNearbyDoor(includeOpen = false): DoorDef | null {
    for (const d of this.doors) {
      if (!includeOpen && !d.locked) continue;
      const dist = Math.hypot((d.tx + 0.5) * TILE_SIZE - this.player.x, (d.ty + 0.5) * TILE_SIZE - this.player.y);
      if (dist < (d.locked ? 32 : 28)) return d;
    }
    return null;
  }

  private findNearbyProp(): InteractableObj | null {
    let best: InteractableObj | null = null;
    let bestD = 30;
    for (const p of this.props) {
      if (p.activated) continue;
      if (p.requiresUV && this.player.flashlight !== 'UV') continue;
      const w = p.w ?? 1;
      const h = p.h ?? 1;
      const dist = Math.hypot((p.tx + w * 0.5) * TILE_SIZE - this.player.x, (p.ty + h * 0.5) * TILE_SIZE - this.player.y);
      if (dist < bestD) {
        bestD = dist;
        best = p;
      }
    }
    return best;
  }

  private getObjectiveText(): string {
    if (!this.solvedPuzzles.has('clock')) return 'Periksa Jam Bandul di Serambi Utama dengan Lampu UV [F]';
    if (this.gameMode === 'HYBRID' && !this.solvedPuzzles.has('realtime_clock')) {
      return 'Selaraskan Jam Hidup (Serambi) dengan MASA SEBENAR sekarang';
    }
    if (!this.solvedPuzzles.has('piano')) return 'Buka Ruang Musik & pecahkan melodi Piano Antik';
    if (!this.solvedPuzzles.has('breaker')) return 'Pasang sikring di Panel Listrik 9V (Gudang Tenggara)';
    if (!this.solvedPuzzles.has('safe')) return 'Pecahkan sandi Brankas Kepala Panti di Perpustakaan';
    if (this.gameMode === 'HYBRID' && !this.solvedPuzzles.has('calendar_lock')) {
      return 'Setel Kalendar Abadi (Perpustakaan) ke TARIKH HARI INI';
    }
    return 'Bawa 3 Relik ke Altar Bawah Tanah Utara & lakukan ritual!';
  }

  private render(): void {
    if (this.screen === 'PLAYING' && this.faintPhase === 'none') {
      this.camera.rotation.y = this.player.yaw;
      this.camera.rotation.x = this.player.pitch;
    }
    const useComposer =
      Boolean(this.composer) &&
      !this.fastMobileMode &&
      (this.settings.graphicsPreset === 'HIGH' || this.settings.graphicsPreset === 'ULTRA') &&
      this.screen !== 'VICTORY_3D' &&
      this.screen !== 'DEFEAT_3D';
    if (useComposer && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private emitHud(): void {
    const door = this.findNearbyDoor(true);
    const prop = door ? null : this.findNearbyProp();
    const gDist = this.currentFloor === 1 ? Math.hypot(this.ghost.x - this.player.x, this.ghost.y - this.player.y) : 999;
    const ghostAlert: HudSnapshot['ghostAlert'] =
      this.difficulty === 'GHOST'
        ? 'AMAN'
        : this.ghost.state === 'STUNNED'
          ? 'TERKEJUT'
          : this.ghost.state === 'CHASE'
            ? 'DIBURU'
            : gDist < 120
              ? 'WASPADA'
              : 'AMAN';

    const activeGhost = this.currentFloor === 2 ? this.archivist : this.ghost;
    const activeGhostDist = Math.hypot(activeGhost.x - this.player.x, activeGhost.y - this.player.y);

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
      promptLabel: door
        ? door.locked
          ? `Buka ${door.label}`
          : `Masuk ${door.label}`
        : prop
          ? `Periksa ${prop.label}`
          : null,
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
      elapsedMs: Math.round(this.elapsedSeconds * 1000),
      flashCooldown: this.player.flashCooldown,
      pillCount: this.items.pill ?? 0,
      batteryPackCount: this.items.battery ?? 0,
      polaroidCount: this.polaroidCount,
      polaroidScore: this.polaroidScore,
      faintCount: this.faintCount,
      maxFaints: this.maxFaints,
      faintPhase: this.faintPhase,
      faintProgress: this.faintProgress,
      endingBeat: this.endingBeat,
      weatherMode: this.settings.weatherMode ?? 'storm',
      objectiveText: this.getObjectiveText(),
      gameOverReason: this.gameOverReason,
      muted: this.audio.isMuted(),
      hallucinationIntensity: this.sanityDistortion,
      bestTimeSeconds: this.bestTimeSeconds,
      difficulty: this.difficulty,
      gameMode: this.gameMode,
      totalPuzzles:
        this.gameMode === 'GAME' ? GAME_MODE_TOTAL_PUZZLES : HYBRID_MODE_TOTAL_PUZZLES,
      tutorialSteps: [
        { id: 'move', label: 'Gerak WASD / Joystick & Geser Layar', done: this.tutorialFlags.moved },
        { id: 'uv', label: 'Nyalakan Lampu UV [F]', done: this.tutorialFlags.usedUV },
        { id: 'clue', label: 'Temukan 1 Bukti [E]', done: this.tutorialFlags.foundClue },
        { id: 'link', label: 'Hubungkan Bukti di Jurnal [J]', done: this.tutorialFlags.linkedDeduction },
      ],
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
      redLightningAlpha: this.redLightningAlpha,
      sanityDistortion: this.sanityDistortion,
      doorTransitionAlpha: this.doorAnimFade,
      pointerLocked: this.pointerLocked,
      minimap: {
        px: this.player.x / TILE_SIZE,
        py: this.player.y / TILE_SIZE,
        yaw: this.player.yaw,
        floor: this.currentFloor,
        ghostX: activeGhost.x / TILE_SIZE,
        ghostY: activeGhost.y / TILE_SIZE,
        ghostNear: activeGhostDist < 150,
      },
    });
  }
}

// Keep unused pre-allocated vector refs cleanly referenced
void _vecA;
void _vecB;
