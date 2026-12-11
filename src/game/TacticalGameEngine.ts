import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundFX } from '../audio/soundEffects';
import type {
  CoverBlockDef,
  EnemyRole,
  GamePhase,
  HudSnapshot,
  StageConfig,
  StageId,
  StageScoreBreakdown,
  WeaponUpgradeType,
} from '../types/game';
import { computeStageBreakdown } from '../utils/rankings';
import {
  type AmmoCellVisualRefs,
  type ArenaVisualRefs,
  type BarrelVisualRefs,
  buildAmmoCellModel,
  buildBossMechModel,
  buildCoverBlockModel,
  buildExplosiveBarrelModel,
  buildMedkitModel,
  buildOperativeModel,
  buildStageArena,
  buildWeaponUpgradeModel,
  type CharacterRig,
  type CoverVisualRef,
  type MedkitVisualRefs,
  type UpgradeVisualRefs,
} from './models';
import { STAGES } from './stages';
import {
  createContactShadowTexture,
  createHazardStripeTexture,
  createMetallicFloorTexture,
} from './textures';

type EnemyAIState =
  | 'cover'
  | 'peeking'
  | 'telegraph'
  | 'firing'
  | 'reposition'
  | 'boss_slam_telegraph'
  | 'dead';

interface CoverEntity {
  def: CoverBlockDef;
  visual: CoverVisualRef;
  hitsRemaining: number;
  destroyed: boolean;
}

interface EnemyEntity {
  id: string;
  name: string;
  role: EnemyRole;
  rig: CharacterRig;
  coverId: string;
  altCoverId?: string;
  homeX: number;
  altHomeX?: number;
  homeY: number;
  homeZ: number;
  peekOffsetX: number;
  activeSide: 'primary' | 'alt';
  hasTakenDamage: boolean;
  advanceWaypointsZ?: number[];
  waypointIndex: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  alive: boolean;
  hp: number;
  maxHp: number;
  crouchFactor: number;
  aiState: EnemyAIState;
  stateTimer: number;
  shotsRemaining: number;
  burstTimer: number;
  hitFlashTimer: number;
  deathAnimTimer: number;
  telegraphLine: THREE.Mesh;
  telegraphMat: THREE.MeshBasicMaterial;
  telegraphLineAlt?: THREE.Mesh;
  aimTargetX: number;
  aimTargetY: number;
  aimTargetZ: number;
  bossCycleCount: number;
}

interface BarrelEntity {
  id: string;
  x: number;
  z: number;
  exploded: boolean;
  refs: BarrelVisualRefs;
}

interface MedkitEntity {
  id: string;
  x: number;
  z: number;
  healAmount: number;
  collected: boolean;
  refs: MedkitVisualRefs;
}

interface UpgradeEntity {
  id: string;
  x: number;
  z: number;
  type: Exclude<WeaponUpgradeType, 'none'>;
  label: string;
  collected: boolean;
  refs: UpgradeVisualRefs;
}

interface AmmoCellEntity {
  id: string;
  x: number;
  z: number;
  collected: boolean;
  refs: AmmoCellVisualRefs;
}

interface ExplosionWave {
  mesh: THREE.Mesh;
  age: number;
  duration: number;
  maxScale: number;
}

interface Projectile {
  fromPlayer: boolean;
  piercing: boolean;
  hitEnemyIds: Set<string>;
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  damage: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rotVx: number;
  rotVy: number;
  life: number;
  maxLife: number;
  gravity: number;
  isConfetti: boolean;
}

type LockTarget =
  | { kind: 'enemy'; enemy: EnemyEntity; hasClearLos: boolean }
  | { kind: 'barrel'; barrel: BarrelEntity; hasClearLos: boolean }
  | { kind: 'none' };

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3Dir = new THREE.Vector3();
const _vec3YAxis = new THREE.Vector3(0, 1, 0);
const _quatA = new THREE.Quaternion();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function segmentIntersectsAABB(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  box: CoverBlockDef,
  padding = 0.05
): boolean {
  const minX = box.x - box.width / 2 - padding;
  const maxX = box.x + box.width / 2 + padding;
  const minZ = box.z - box.depth / 2 - padding;
  const maxZ = box.z + box.depth / 2 + padding;

  const dx = x2 - x1;
  const dz = z2 - z1;

  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) < 1e-6) {
    if (x1 < minX || x1 > maxX) return false;
  } else {
    const invD = 1 / dx;
    let t1 = (minX - x1) * invD;
    let t2 = (maxX - x1) * invD;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  if (Math.abs(dz) < 1e-6) {
    if (z1 < minZ || z1 > maxZ) return false;
  } else {
    const invD = 1 / dz;
    let t1 = (minZ - z1) * invD;
    let t2 = (maxZ - z1) * invD;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  return true;
}

function closestSegmentParam2D(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): { t: number; distSq: number } {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 1e-8) {
    const dx = px - ax;
    const dz = pz - az;
    return { t: 0, distSq: dx * dx + dz * dz };
  }
  const t = THREE.MathUtils.clamp(((px - ax) * abx + (pz - az) * abz) / lenSq, 0, 1);
  const cx = ax + abx * t;
  const cz = az + abz * t;
  const dx = px - cx;
  const dz = pz - cz;
  return { t, distSq: dx * dx + dz * dz };
}

export class TacticalGameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private dirLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;

  private stageGroup = new THREE.Group();
  private arenaRefs: ArenaVisualRefs | null = null;
  private currentStageConfig: StageConfig = STAGES[1];

  private floorMap: THREE.Texture;
  private floorRough: THREE.Texture;
  private hazardTex: THREE.Texture;
  private shadowTex: THREE.Texture;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  // Input state
  private joystickInput = { x: 0, y: 0 };
  private keyInput = { x: 0, y: 0 };
  private fireTouchHeld = false;
  private fireKeyHeld = false;

  // Game state
  private phase: GamePhase = 'playing';
  private timeScale = 1.0;
  private elapsedSeconds = 0;
  private lastHudPush = 0;
  private score = 0;
  private comboStreak = 0;
  private comboTimer = 0;
  private readonly comboMaxDuration = 5.5;
  private stageResult: StageScoreBreakdown | null = null;

  // Player state
  private playerRig: CharacterRig;
  private playerX = 0;
  private playerZ = 16.5;
  private playerYaw = Math.PI;
  private playerHp = 100;
  private readonly playerMaxHp = 100;
  private weaponUpgrade: WeaponUpgradeType = 'none';
  private ammoInMag = 12;
  private readonly maxMagSize = 12;
  private isReloading = false;
  private reloadTimer = 0;
  private readonly reloadDuration = 0.9;
  private crouchFactor = 0;
  private inCover = false;
  private walkCycle = 0;
  private fireCooldown = 0;
  private recoilAmount = 0;
  private muzzleFlashTimer = 0;
  private damageFlash = 0;
  private healFlash = 0;
  private shieldDeflectFlash = 0;
  private upgradeFlash = 0;
  private statusBanner: string | null = null;
  private statusBannerTimer = 0;
  private cameraShake = 0;
  private knockbackVelZ = 0;
  private knockbackAngle = 0;
  private victoryOrbitAngle = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private extractionUnlockedAnnounced = false;

  // Laser sight
  private playerLaserMesh: THREE.Mesh;
  private playerLaserMat: THREE.MeshBasicMaterial;
  private playerLaserDot: THREE.Mesh;

  // Non-aliased scratch vectors for barrel spawn & projectile aiming
  private readonly _muzzleWorld = new THREE.Vector3();
  private readonly _aimWorld = new THREE.Vector3();
  private readonly _shotDir = new THREE.Vector3();
  private readonly _boltDir = new THREE.Vector3();

  // Stage entities
  private covers: CoverEntity[] = [];
  private enemies: EnemyEntity[] = [];
  private barrels: BarrelEntity[] = [];
  private medkits: MedkitEntity[] = [];
  private upgrades: UpgradeEntity[] = [];
  private ammoCells: AmmoCellEntity[] = [];
  private explosionWaves: ExplosionWave[] = [];
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];

  // Shared geometries & materials
  private playerBoltGeo = new THREE.CapsuleGeometry(0.065, 0.42, 4, 8);
  private playerBoltMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  private rapidBoltMat = new THREE.MeshBasicMaterial({ color: 0xc084fc });
  private pierceBoltMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  private enemyBoltGeo = new THREE.SphereGeometry(0.13, 10, 10);
  private enemyBoltMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  private sniperBoltMat = new THREE.MeshBasicMaterial({ color: 0xff1f5a });
  private shockwaveBoltMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  private sparkGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
  private blastWaveGeo = new THREE.SphereGeometry(1, 20, 16);
  private confettiGeo = new THREE.PlaneGeometry(0.16, 0.1);

  private resizeObserver: ResizeObserver;
  private envMap: THREE.Texture | null = null;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    initialStage: StageId = 1
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 480);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c1322);
    this.scene.fog = new THREE.FogExp2(0x0c1322, 0.0155);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envMap = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    this.scene.environment = this.envMap;
    roomEnv.dispose();
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(55, width / height, 0.1, 180);

    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.9);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xfff4e6, 2.0);
    this.dirLight.position.set(9, 18, 12);
    this.dirLight.castShadow = !this.isSoftwareGl;
    this.dirLight.shadow.mapSize.width = 2048;
    this.dirLight.shadow.mapSize.height = 2048;
    this.dirLight.shadow.camera.near = 1;
    this.dirLight.shadow.camera.far = 75;
    this.dirLight.shadow.camera.left = -14;
    this.dirLight.shadow.camera.right = 14;
    this.dirLight.shadow.camera.top = 26;
    this.dirLight.shadow.camera.bottom = -26;
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.02;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    this.rimLight = new THREE.DirectionalLight(0xfbbf24, 0.85);
    this.rimLight.position.set(-8, 10, -24);
    this.scene.add(this.rimLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const floorTexs = createMetallicFloorTexture(maxAniso);
    this.floorMap = floorTexs.map;
    this.floorRough = floorTexs.roughnessMap;
    this.hazardTex = createHazardStripeTexture(maxAniso);
    this.shadowTex = createContactShadowTexture();

    this.scene.add(this.stageGroup);

    // Persistent player rig
    this.playerRig = buildOperativeModel(this.shadowTex, false, 0x38bdf8, 'standard');
    this.scene.add(this.playerRig.root);

    // Player laser sight
    const laserGeo = new THREE.CylinderGeometry(0.018, 0.018, 1, 6);
    laserGeo.rotateX(Math.PI / 2);
    laserGeo.translate(0, 0, 0.5);
    this.playerLaserMat = new THREE.MeshBasicMaterial({
      color: 0xff2a2a,
      transparent: true,
      opacity: 0.88,
    });
    this.playerLaserMesh = new THREE.Mesh(laserGeo, this.playerLaserMat);
    this.playerLaserMesh.visible = false;
    this.scene.add(this.playerLaserMesh);

    this.playerLaserDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff4444 })
    );
    this.playerLaserDot.visible = false;
    this.scene.add(this.playerLaserDot);

    this.loadStage(initialStage);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.clock.start();
    this.scheduleNextFrame();
  }

  private clearStageObjects(): void {
    for (const p of this.projectiles) {
      this.scene.remove(p.mesh);
    }
    this.projectiles = [];

    for (const pt of this.particles) {
      this.scene.remove(pt.mesh);
      (pt.mesh.material as THREE.Material).dispose();
    }
    this.particles = [];

    for (const w of this.explosionWaves) {
      this.scene.remove(w.mesh);
      (w.mesh.material as THREE.Material).dispose();
    }
    this.explosionWaves = [];

    // Dispose stageGroup meshes/materials safely
    while (this.stageGroup.children.length > 0) {
      const child = this.stageGroup.children[0];
      this.stageGroup.remove(child);
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
    }

    this.covers = [];
    this.enemies = [];
    this.barrels = [];
    this.medkits = [];
    this.upgrades = [];
    this.ammoCells = [];
    this.arenaRefs = null;
  }

  public loadStage(stageId: StageId): void {
    this.clearStageObjects();

    const config = STAGES[stageId];
    this.currentStageConfig = config;

    // Atmosphere & lighting per stage theme
    if (config.arenaTheme === 'warehouse') {
      this.scene.background = new THREE.Color(0x0c1322);
      this.scene.fog = new THREE.FogExp2(0x0c1322, 0.0155);
      this.dirLight.intensity = 2.0;
      this.hemiLight.intensity = 0.9;
      this.rimLight.color.setHex(0xfbbf24);
    } else if (config.arenaTheme === 'reactor') {
      this.scene.background = new THREE.Color(0x0c141d);
      this.scene.fog = new THREE.FogExp2(0x0c141d, 0.0145);
      this.dirLight.intensity = 1.95;
      this.hemiLight.intensity = 0.85;
      this.rimLight.color.setHex(0xf59e0b);
    } else {
      // Nocturnal Helipad Showdown
      this.scene.background = new THREE.Color(0x060a14);
      this.scene.fog = new THREE.FogExp2(0x060a14, 0.013);
      this.dirLight.intensity = 1.65;
      this.hemiLight.intensity = 0.72;
      this.rimLight.color.setHex(0x38bdf8);
    }

    // Build Arena
    this.arenaRefs = buildStageArena(
      config,
      this.floorMap,
      this.floorRough,
      this.hazardTex
    );
    this.stageGroup.add(this.arenaRefs.group);

    // Build Cover Blocks
    for (const def of config.coverBlocks) {
      const visual = buildCoverBlockModel(def, this.hazardTex);
      this.stageGroup.add(visual.group);
      this.covers.push({
        def,
        visual,
        hitsRemaining: def.maxHits ?? 999,
        destroyed: false,
      });
    }

    // Build Enemies
    const teleGeo = new THREE.CylinderGeometry(0.016, 0.016, 1, 6);
    teleGeo.rotateX(Math.PI / 2);
    teleGeo.translate(0, 0, 0.5);

    for (const def of config.enemies) {
      const rig =
        def.role === 'boss'
          ? buildBossMechModel(this.shadowTex)
          : buildOperativeModel(this.shadowTex, true, def.accentHex, def.role);

      const startY = def.homeY ?? 0;
      rig.root.position.set(def.homeX, startY, def.homeZ);
      rig.root.rotation.y = 0;
      this.stageGroup.add(rig.root);

      const telegraphMat = new THREE.MeshBasicMaterial({
        color: def.role === 'sniper' ? 0xff1e56 : 0xff3b30,
        transparent: true,
        opacity: 0.78,
      });
      const telegraphLine = new THREE.Mesh(teleGeo, telegraphMat);
      telegraphLine.visible = false;
      this.stageGroup.add(telegraphLine);

      let telegraphLineAlt: THREE.Mesh | undefined;
      if (def.role === 'boss') {
        telegraphLineAlt = new THREE.Mesh(teleGeo, telegraphMat);
        telegraphLineAlt.visible = false;
        this.stageGroup.add(telegraphLineAlt);
      }

      this.enemies.push({
        id: def.id,
        name: def.name,
        role: def.role,
        rig,
        coverId: def.coverId,
        altCoverId: def.altCoverId,
        homeX: def.homeX,
        altHomeX: def.altHomeX,
        homeY: startY,
        homeZ: def.homeZ,
        peekOffsetX: def.peekOffsetX,
        activeSide: 'primary',
        hasTakenDamage: false,
        advanceWaypointsZ: def.advanceWaypointsZ,
        waypointIndex: 0,
        x: def.homeX,
        y: startY,
        z: def.homeZ,
        yaw: 0,
        alive: true,
        hp: def.maxHp,
        maxHp: def.maxHp,
        crouchFactor: def.role === 'sniper' || def.role === 'boss' ? 0 : 1,
        aiState: def.role === 'boss' ? 'peeking' : 'cover',
        stateTimer: 0.9 + def.cycleOffset,
        shotsRemaining: 0,
        burstTimer: 0,
        hitFlashTimer: 0,
        deathAnimTimer: 0,
        telegraphLine,
        telegraphMat,
        telegraphLineAlt,
        aimTargetX: 0,
        aimTargetY: 1.05,
        aimTargetZ: 0,
        bossCycleCount: 0,
      });
    }

    // Build Explosive Barrels
    for (const def of config.barrels) {
      const refs = buildExplosiveBarrelModel(this.shadowTex, this.hazardTex);
      refs.root.position.set(def.x, 0, def.z);
      this.stageGroup.add(refs.root);
      this.barrels.push({
        id: def.id,
        x: def.x,
        z: def.z,
        exploded: false,
        refs,
      });
    }

    // Build Medkits
    for (const def of config.medkits) {
      const refs = buildMedkitModel(this.shadowTex);
      refs.root.position.set(def.x, 0, def.z);
      this.stageGroup.add(refs.root);
      this.medkits.push({
        id: def.id,
        x: def.x,
        z: def.z,
        healAmount: def.healAmount,
        collected: false,
        refs,
      });
    }

    // Build Weapon Upgrade Pickups
    for (const def of config.upgrades) {
      const refs = buildWeaponUpgradeModel(this.shadowTex, def.type);
      refs.root.position.set(def.x, 0, def.z);
      this.stageGroup.add(refs.root);
      this.upgrades.push({
        id: def.id,
        x: def.x,
        z: def.z,
        type: def.type,
        label: def.label,
        collected: false,
        refs,
      });
    }

    // Reset player & competitive state
    this.phase = 'playing';
    this.timeScale = 1.0;
    this.elapsedSeconds = 0;
    this.score = 0;
    this.comboStreak = 0;
    this.comboTimer = 0;
    this.stageResult = null;
    this.weaponUpgrade = 'none';
    this.ammoInMag = this.maxMagSize;
    this.isReloading = false;
    this.reloadTimer = 0;

    this.playerX = config.playerSpawn.x;
    this.playerZ = config.playerSpawn.z;
    this.playerYaw = Math.PI;
    this.playerHp = this.playerMaxHp;
    this.crouchFactor = 0;
    this.inCover = false;
    this.walkCycle = 0;
    this.fireCooldown = 0;
    this.recoilAmount = 0;
    this.muzzleFlashTimer = 0;
    this.damageFlash = 0;
    this.healFlash = 0;
    this.shieldDeflectFlash = 0;
    this.upgradeFlash = 0;
    this.statusBanner = null;
    this.statusBannerTimer = 0;
    this.cameraShake = 0;
    this.knockbackVelZ = 0;
    this.knockbackAngle = 0;
    this.victoryOrbitAngle = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.extractionUnlockedAnnounced = false;

    this.playerRig.root.position.set(this.playerX, 0, this.playerZ);
    this.playerRig.root.rotation.set(0, this.playerYaw, 0);
    this.playerRig.pelvis.position.y = 0.78;
    this.playerRig.upperBody.rotation.set(0, 0, 0);
    this.playerRig.leftLeg.rotation.set(0, 0, 0);
    this.playerRig.rightLeg.rotation.set(0, 0, 0);
    (this.playerRig.muzzleFlash.material as THREE.MeshBasicMaterial).color.setHex(0x38bdf8);
    this.playerLaserMesh.visible = false;
    this.playerLaserDot.visible = false;

    this.camera.position.set(0, 9.0, this.playerZ + 9.4);
    this.camera.lookAt(0, 1.0, this.playerZ - 5.2);

    this.pushHud(true);
  }

  public resetMission(): void {
    this.loadStage(this.currentStageConfig.id);
  }

  public setJoystickInput(x: number, y: number): void {
    this.joystickInput.x = x;
    this.joystickInput.y = y;
  }

  public setKeyInput(x: number, y: number): void {
    this.keyInput.x = x;
    this.keyInput.y = y;
  }

  public setFireTouch(active: boolean): void {
    this.fireTouchHeld = active;
  }

  public setFireKey(active: boolean): void {
    this.fireKeyHeld = active;
  }

  public triggerReload(): void {
    if (this.phase !== 'playing') return;
    this.startReload();
  }

  private startReload(): void {
    if (this.isReloading || this.ammoInMag >= this.maxMagSize) return;
    this.isReloading = true;
    this.reloadTimer = 0;
    soundFX.playReloadStart();
    this.pushHud(true);
  }

  private isFiringHeld(): boolean {
    return (this.fireTouchHeld || this.fireKeyHeld) && this.phase === 'playing';
  }

  private getComboMultiplier(): number {
    if (this.comboStreak >= 10) return 4;
    if (this.comboStreak >= 6) return 3;
    if (this.comboStreak >= 3) return 2;
    return 1;
  }

  private addComboAndScore(basePoints: number, streakGain = 1): void {
    if (streakGain > 0) {
      this.comboStreak += streakGain;
      this.comboTimer = this.comboMaxDuration;
    }
    const mult = this.getComboMultiplier();
    this.score += Math.round(basePoints * mult);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 480);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    gl.flush();
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const poll = () => {
      if (this.disposed) {
        gl.deleteSync(sync);
        return;
      }
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;

    const rawDt = Math.min(this.clock.getDelta(), 0.08);
    const dt = rawDt * this.timeScale;

    this.update(dt, rawDt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.scheduleNextFrame();
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private resolveCollisions(nx: number, nz: number, radius = 0.44): { x: number; z: number } {
    const cfg = this.currentStageConfig;
    let x = THREE.MathUtils.clamp(nx, -cfg.halfWidth + radius, cfg.halfWidth - radius);
    let z = THREE.MathUtils.clamp(nz, cfg.northZ + radius, cfg.southZ - radius);

    for (let pass = 0; pass < 2; pass++) {
      for (const cov of this.covers) {
        if (cov.destroyed) continue;
        const block = cov.def;
        const halfW = block.width / 2;
        const halfD = block.depth / 2;
        const closestX = THREE.MathUtils.clamp(x, block.x - halfW, block.x + halfW);
        const closestZ = THREE.MathUtils.clamp(z, block.z - halfD, block.z + halfD);

        const dx = x - closestX;
        const dz = z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const push = radius - dist;
            x += (dx / dist) * push;
            z += (dz / dist) * push;
          } else {
            const penLeft = Math.abs(x - (block.x - halfW));
            const penRight = Math.abs(block.x + halfW - x);
            const penTop = Math.abs(z - (block.z - halfD));
            const penBot = Math.abs(block.z + halfD - z);
            const minPen = Math.min(penLeft, penRight, penTop, penBot);
            if (minPen === penLeft) x = block.x - halfW - radius;
            else if (minPen === penRight) x = block.x + halfW + radius;
            else if (minPen === penTop) z = block.z - halfD - radius;
            else z = block.z + halfD + radius;
          }
        }
      }

      for (const barrel of this.barrels) {
        if (barrel.exploded) continue;
        const minDist = radius + 0.38;
        const dx = x - barrel.x;
        const dz = z - barrel.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const push = minDist - dist;
            x += (dx / dist) * push;
            z += (dz / dist) * push;
          }
        }
      }

      x = THREE.MathUtils.clamp(x, -cfg.halfWidth + radius, cfg.halfWidth - radius);
      z = THREE.MathUtils.clamp(z, cfg.northZ + radius, cfg.southZ - radius);
    }

    return { x, z };
  }

  private checkNearCover(): CoverEntity | null {
    const coverMargin = 0.96;
    let best: CoverEntity | null = null;
    let bestDist = Infinity;

    for (const cov of this.covers) {
      if (cov.destroyed) continue;
      const block = cov.def;
      const halfW = block.width / 2;
      const halfD = block.depth / 2;
      const closestX = THREE.MathUtils.clamp(this.playerX, block.x - halfW, block.x + halfW);
      const closestZ = THREE.MathUtils.clamp(this.playerZ, block.z - halfD, block.z + halfD);
      const dx = this.playerX - closestX;
      const dz = this.playerZ - closestZ;
      const dist = Math.sqrt(dx * dx + dz * dz);

      if (dist <= coverMargin && dist < bestDist) {
        bestDist = dist;
        best = cov;
      }
    }
    return best;
  }

  private hasLineOfSight(
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    ignoreBlockId?: string
  ): boolean {
    for (const cov of this.covers) {
      if (cov.destroyed) continue;
      if (ignoreBlockId && cov.def.id === ignoreBlockId) continue;
      if (segmentIntersectsAABB(x1, z1, x2, z2, cov.def, 0.04)) {
        return false;
      }
    }
    return true;
  }

  private findAutoAimTarget(): LockTarget {
    let bestVisibleEnemy: EnemyEntity | null = null;
    let bestVisibleDist = Infinity;

    let nearestAliveEnemy: EnemyEntity | null = null;
    let nearestDist = Infinity;

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive || e.hp <= 0 || e.aiState === 'dead') continue;

      const dx = e.x - this.playerX;
      const dz = e.z - this.playerZ;
      const dist = Math.sqrt(dx * dx + dz * dz);

      if (dist < nearestDist) {
        nearestDist = dist;
        nearestAliveEnemy = e;
      }

      if (dist <= 38) {
        const activeCoverId =
          e.activeSide === 'primary' ? e.coverId : e.altCoverId ?? e.coverId;
        const ignoreOwnCover =
          e.role === 'sniper' ||
          e.role === 'boss' ||
          e.crouchFactor < 0.45 ||
          e.aiState === 'reposition'
            ? activeCoverId
            : undefined;
        // High-ground snipers sit above floor cover!
        const los =
          e.role === 'sniper'
            ? true
            : this.hasLineOfSight(this.playerX, this.playerZ, e.x, e.z, ignoreOwnCover);
        if (los && dist < bestVisibleDist) {
          bestVisibleDist = dist;
          bestVisibleEnemy = e;
        }
      }
    }

    let bestBarrel: BarrelEntity | null = null;
    let bestBarrelDist = Infinity;
    for (const barrel of this.barrels) {
      if (barrel.exploded) continue;
      const bDist = Math.hypot(barrel.x - this.playerX, barrel.z - this.playerZ);
      if (bDist > 28) continue;
      if (!this.hasLineOfSight(this.playerX, this.playerZ, barrel.x, barrel.z)) continue;

      const nearAliveEnemy = this.enemies.some(
        (e) =>
          e.alive &&
          e.hp > 0 &&
          e.aiState !== 'dead' &&
          Math.hypot(e.x - barrel.x, e.z - barrel.z) <= 4.6
      );
      if (nearAliveEnemy && bDist < bestBarrelDist) {
        bestBarrelDist = bDist;
        bestBarrel = barrel;
      }
    }

    if (bestBarrel && (!bestVisibleEnemy || bestBarrelDist < bestVisibleDist + 1.4)) {
      return { kind: 'barrel', barrel: bestBarrel, hasClearLos: true };
    }
    if (bestVisibleEnemy) {
      return { kind: 'enemy', enemy: bestVisibleEnemy, hasClearLos: true };
    }
    if (nearestAliveEnemy && nearestDist <= 38) {
      return { kind: 'enemy', enemy: nearestAliveEnemy, hasClearLos: false };
    }
    return { kind: 'none' };
  }

  private update(dt: number, rawDt: number): void {
    this.damageFlash = Math.max(0, this.damageFlash - rawDt * 3.2);
    this.healFlash = Math.max(0, this.healFlash - rawDt * 2.4);
    this.shieldDeflectFlash = Math.max(0, this.shieldDeflectFlash - rawDt * 4.0);
    this.upgradeFlash = Math.max(0, this.upgradeFlash - rawDt * 2.4);
    this.cameraShake = Math.max(0, this.cameraShake - rawDt * 4.6);

    if (this.statusBannerTimer > 0) {
      this.statusBannerTimer -= rawDt;
      if (this.statusBannerTimer <= 0) {
        this.statusBanner = null;
      }
    }

    if (this.phase === 'playing' && this.comboStreak > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboStreak = 0;
        this.comboTimer = 0;
      }
    }

    // Animate Stage 3 rooftop spotlights
    if (this.arenaRefs && this.arenaRefs.spotlights.length > 0) {
      this.arenaRefs.spotlights.forEach((head, idx) => {
        head.rotation.y = Math.sin(this.elapsedSeconds * 0.8 + idx * 1.4) * 0.35;
      });
    }

    let moveX = this.joystickInput.x + this.keyInput.x;
    let moveY = this.joystickInput.y + this.keyInput.y;
    const moveMag = Math.sqrt(moveX * moveX + moveY * moveY);
    if (moveMag > 1) {
      moveX /= moveMag;
      moveY /= moveMag;
    }

    const firing = this.isFiringHeld();
    const lockTarget = this.findAutoAimTarget();

    if (this.phase === 'playing') {
      this.elapsedSeconds += dt;

      // 1. Player Movement
      const playerSpeed = 5.75;
      const isMoving = moveMag > 0.08;
      if (isMoving) {
        const stepX = moveX * playerSpeed * dt;
        const stepZ = -moveY * playerSpeed * dt;
        const resolved = this.resolveCollisions(
          this.playerX + stepX,
          this.playerZ + stepZ,
          0.44
        );
        this.playerX = resolved.x;
        this.playerZ = resolved.z;
        this.walkCycle += dt * 12.0 * Math.min(moveMag, 1);
      }

      // 2. Auto-Cover
      const nearCover = this.checkNearCover();
      const shouldBeInCover = Boolean(nearCover && !isMoving && !firing);

      if (shouldBeInCover !== this.inCover) {
        this.inCover = shouldBeInCover;
        soundFX.playCoverToggle(shouldBeInCover);
      }

      if (shouldBeInCover && this.ammoInMag < this.maxMagSize && !this.isReloading) {
        this.startReload();
      }

      if (this.isReloading) {
        this.reloadTimer += dt;
        if (this.reloadTimer >= this.reloadDuration) {
          this.isReloading = false;
          this.reloadTimer = 0;
          this.ammoInMag = this.maxMagSize;
          soundFX.playReloadComplete();
        }
      }

      this.crouchFactor = THREE.MathUtils.damp(
        this.crouchFactor,
        this.inCover ? 1 : 0,
        isMoving || firing ? 18 : 14,
        dt
      );

      // 3. Player Facing & Aiming
      let targetYaw = this.playerYaw;
      if (firing && lockTarget.kind === 'enemy') {
        targetYaw = Math.atan2(
          lockTarget.enemy.x - this.playerX,
          lockTarget.enemy.z - this.playerZ
        );
      } else if (firing && lockTarget.kind === 'barrel') {
        targetYaw = Math.atan2(
          lockTarget.barrel.x - this.playerX,
          lockTarget.barrel.z - this.playerZ
        );
      } else if (firing) {
        targetYaw = Math.PI;
      } else if (isMoving) {
        targetYaw = Math.atan2(moveX, -moveY);
      } else if (this.inCover) {
        targetYaw = Math.PI;
      }

      let angleDiff = targetYaw - this.playerYaw;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
      this.playerYaw += angleDiff * (1 - Math.exp(-16 * dt));

      this.playerRig.root.position.set(this.playerX, 0, this.playerZ);
      this.playerRig.root.rotation.y = this.playerYaw;

      const stride = isMoving ? Math.sin(this.walkCycle) * 0.55 : 0;
      this.playerRig.pelvis.position.y =
        THREE.MathUtils.lerp(0.78, 0.46, this.crouchFactor) +
        (isMoving ? Math.abs(Math.cos(this.walkCycle)) * 0.035 : 0);
      this.playerRig.upperBody.rotation.x = THREE.MathUtils.lerp(
        firing ? 0.04 : 0.08,
        0.34,
        this.crouchFactor
      );

      this.playerRig.leftLeg.rotation.x = THREE.MathUtils.lerp(
        stride,
        -0.55,
        this.crouchFactor
      );
      this.playerRig.rightLeg.rotation.x = THREE.MathUtils.lerp(
        -stride,
        0.55,
        this.crouchFactor
      );

      this.recoilAmount = Math.max(0, this.recoilAmount - dt * 8.5);
      this.playerRig.rightArm.rotation.x = this.isReloading
        ? -0.45
        : firing
          ? -0.18 - this.recoilAmount * 0.28
          : 0.05;
      this.playerRig.leftArm.rotation.x = this.isReloading
        ? -0.52
        : firing
          ? -0.15
          : stride * 0.4;
      this.playerRig.weapon.position.z = 0.36 - this.recoilAmount * 0.1;

      if (this.muzzleFlashTimer > 0) {
        this.muzzleFlashTimer -= dt;
        this.playerRig.muzzleFlash.visible = this.muzzleFlashTimer > 0;
        this.playerRig.muzzleFlash.scale.setScalar(0.75 + Math.random() * 0.55);
      } else {
        this.playerRig.muzzleFlash.visible = false;
      }

      if (this.playerRig.coverShieldRing) {
        const ringMat = this.playerRig.coverShieldRing.material as THREE.MeshBasicMaterial;
        ringMat.opacity = this.crouchFactor * 0.55 + this.shieldDeflectFlash * 0.45;
        this.playerRig.coverShieldRing.scale.setScalar(
          1 + Math.sin(this.elapsedSeconds * 5) * 0.035
        );
      }

      // 4. Red 3D Laser Sight & Shooting
      this.playerRig.root.updateMatrixWorld(true);
      this.playerRig.muzzleAnchor.getWorldPosition(this._muzzleWorld);

      if (firing) {
        this.playerLaserMesh.visible = true;
        this.playerLaserDot.visible = true;

        if (lockTarget.kind === 'enemy' && lockTarget.enemy.alive && lockTarget.enemy.hp > 0) {
          const e = lockTarget.enemy;
          const aimY =
            e.role === 'boss'
              ? 1.75
              : e.y + THREE.MathUtils.lerp(1.18, 0.72, e.crouchFactor);
          this._aimWorld.set(e.x, aimY, e.z);
          this.playerLaserMat.opacity = this.isReloading
            ? 0.22
            : lockTarget.hasClearLos
              ? 0.92
              : 0.38;
        } else if (lockTarget.kind === 'barrel' && !lockTarget.barrel.exploded) {
          this._aimWorld.set(lockTarget.barrel.x, 0.65, lockTarget.barrel.z);
          this.playerLaserMat.opacity = this.isReloading ? 0.22 : 0.95;
        } else {
          this._aimWorld.set(
            this._muzzleWorld.x + Math.sin(this.playerYaw) * 20,
            this._muzzleWorld.y,
            this._muzzleWorld.z + Math.cos(this.playerYaw) * 20
          );
          this.playerLaserMat.opacity = this.isReloading ? 0.18 : 0.5;
        }

        const laserDist = this._muzzleWorld.distanceTo(this._aimWorld);
        this.playerLaserMesh.position.copy(this._muzzleWorld);
        this.playerLaserMesh.lookAt(this._aimWorld);
        this.playerLaserMesh.scale.set(1, 1, Math.max(0.1, laserDist));
        this.playerLaserDot.position.copy(this._aimWorld);

        if (!this.isReloading && this.ammoInMag > 0) {
          const cadence = this.weaponUpgrade === 'rapid' ? 0.095 : 0.165;
          this.fireCooldown -= dt;
          if (this.fireCooldown <= 0) {
            this.fireCooldown = cadence;
            this.firePlayerVolley();
          }
        } else if (this.ammoInMag <= 0 && !this.isReloading) {
          this.startReload();
        }
      } else {
        this.playerLaserMesh.visible = false;
        this.playerLaserDot.visible = false;
        this.fireCooldown = Math.min(this.fireCooldown, 0.04);
      }

      // 5. Update Barrels, Medkits & Upgrades
      this.updatePickupsAndBarrels(dt);

      // 6. Update Enemies
      this.updateEnemies(dt);

      // 7. Check Extraction Pad
      const enemiesAlive = this.enemies.filter(
        (e) => e.alive && e.hp > 0 && e.aiState !== 'dead'
      ).length;
      const extractionReady = enemiesAlive === 0;

      if (extractionReady && !this.extractionUnlockedAnnounced) {
        this.extractionUnlockedAnnounced = true;
        soundFX.playExtractionUnlocked();
      }

      if (extractionReady && this.arenaRefs) {
        const pulse = 0.5 + 0.5 * Math.sin(this.elapsedSeconds * 5.2);
        this.arenaRefs.extractionRingMat.emissiveIntensity = 1.6 + pulse * 1.4;
        this.arenaRefs.extractionBeaconMat.opacity = 0.18 + pulse * 0.14;
        for (const mat of this.arenaRefs.extractionPylons) {
          mat.emissiveIntensity = 1.5 + pulse * 1.2;
        }

        const ext = this.currentStageConfig.extractionPad;
        const dx = this.playerX - ext.x;
        const dz = this.playerZ - ext.z;
        if (dx * dx + dz * dz <= (ext.radius - 0.25) ** 2) {
          this.triggerVictory();
        }
      }
    } else if (this.phase === 'won') {
      this.playerLaserMesh.visible = false;
      this.playerLaserDot.visible = false;
      this.playerRig.muzzleFlash.visible = false;
      this.crouchFactor = THREE.MathUtils.damp(this.crouchFactor, 0, 8, rawDt);
      this.playerRig.pelvis.position.y = 0.78;
      this.playerRig.upperBody.rotation.x = 0;
      this.playerRig.leftLeg.rotation.x = 0;
      this.playerRig.rightLeg.rotation.x = 0;
      this.victoryOrbitAngle += rawDt * 0.75;
    } else if (this.phase === 'lost') {
      this.playerLaserMesh.visible = false;
      this.playerLaserDot.visible = false;
      this.playerRig.muzzleFlash.visible = false;
      const cfg = this.currentStageConfig;
      this.playerZ = THREE.MathUtils.clamp(
        this.playerZ + this.knockbackVelZ * dt,
        cfg.northZ + 1,
        cfg.southZ - 1
      );
      this.knockbackVelZ = THREE.MathUtils.damp(this.knockbackVelZ, 0, 4.5, dt);
      this.knockbackAngle = THREE.MathUtils.damp(
        this.knockbackAngle,
        -Math.PI / 2.15,
        7.5,
        dt
      );
      this.playerRig.root.position.set(this.playerX, 0.12, this.playerZ);
      this.playerRig.root.rotation.x = this.knockbackAngle;
    }

    this.updateProjectiles(dt);
    this.updateExplosionWaves(dt);
    this.updateParticles(dt);

    this.dirLight.position.set(9, 18, this.playerZ + 10);
    this.dirLight.target.position.set(0, 0, this.playerZ - 6);
    this.dirLight.target.updateMatrixWorld();

    this.updateCamera(rawDt);

    if (this.elapsedSeconds - this.lastHudPush > 0.05 || this.phase !== 'playing') {
      this.lastHudPush = this.elapsedSeconds;
      this.pushHud(false);
    }
  }

  private updatePickupsAndBarrels(dt: number): void {
    const pulse = 0.5 + 0.5 * Math.sin(this.elapsedSeconds * 5.0);
    for (const barrel of this.barrels) {
      if (barrel.exploded) continue;
      barrel.refs.beaconMat.emissiveIntensity = 1.6 + pulse * 1.4;
    }

    for (const med of this.medkits) {
      if (med.collected) continue;
      med.refs.caseGroup.position.y = 0.68 + Math.sin(this.elapsedSeconds * 3.2) * 0.12;
      med.refs.caseGroup.rotation.y += dt * 1.8;
      med.refs.crossMat.emissiveIntensity = 1.8 + pulse * 0.9;

      const dist = Math.hypot(this.playerX - med.x, this.playerZ - med.z);
      if (dist <= 1.25 && this.playerHp < this.playerMaxHp) {
        med.collected = true;
        med.refs.root.visible = false;
        const prevHp = this.playerHp;
        this.playerHp = Math.min(this.playerMaxHp, this.playerHp + med.healAmount);
        const healed = this.playerHp - prevHp;
        this.healFlash = 1.0;
        this.statusBanner = `Medkit +${healed} HP`;
        this.statusBannerTimer = 2.2;
        this.spawnSparks(med.x, 0.75, med.z, 0x10b981, 14);
        soundFX.playMedkitPickup();
      }
    }

    for (const upg of this.upgrades) {
      if (upg.collected) continue;
      upg.refs.coreGroup.position.y = 0.76 + Math.sin(this.elapsedSeconds * 3.8) * 0.14;
      upg.refs.coreGroup.rotation.y += dt * 2.2;
      upg.refs.glowMat.emissiveIntensity = 1.9 + pulse * 1.1;

      const dist = Math.hypot(this.playerX - upg.x, this.playerZ - upg.z);
      if (dist <= 1.3) {
        upg.collected = true;
        upg.refs.root.visible = false;
        this.weaponUpgrade = upg.type;
        this.upgradeFlash = 1.0;
        this.statusBanner = upg.label;
        this.statusBannerTimer = 2.6;
        const flashHex = upg.type === 'rapid' ? 0xc084fc : 0xfbbf24;
        (this.playerRig.muzzleFlash.material as THREE.MeshBasicMaterial).color.setHex(flashHex);
        this.spawnSparks(upg.x, 0.85, upg.z, flashHex, 18);
        this.addComboAndScore(200, 1);
        soundFX.playUpgradePickup();
      }
    }

    for (const cell of this.ammoCells) {
      if (cell.collected) continue;
      cell.refs.cellGroup.position.y = 0.58 + Math.sin(this.elapsedSeconds * 4.2) * 0.11;
      cell.refs.cellGroup.rotation.y += dt * 2.5;
      cell.refs.coreMat.emissiveIntensity = 1.9 + pulse * 1.1;

      const dist = Math.hypot(this.playerX - cell.x, this.playerZ - cell.z);
      if (dist <= 1.35) {
        cell.collected = true;
        cell.refs.root.visible = false;
        this.ammoInMag = this.maxMagSize;
        this.isReloading = false;
        this.reloadTimer = 0;
        this.score += 100;
        this.upgradeFlash = Math.max(this.upgradeFlash, 0.65);
        this.statusBanner = 'Energy Cell · Mag Full +100';
        this.statusBannerTimer = 2.0;
        this.spawnSparks(cell.x, 0.7, cell.z, 0x38bdf8, 14);
        soundFX.playAmmoPickup();
      }
    }
  }

  private detonateBarrel(barrel: BarrelEntity): void {
    if (barrel.exploded) return;
    barrel.exploded = true;
    barrel.refs.root.visible = false;

    const waveMat = new THREE.MeshBasicMaterial({
      color: 0xff6b1a,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    const waveMesh = new THREE.Mesh(this.blastWaveGeo, waveMat);
    waveMesh.position.set(barrel.x, 0.7, barrel.z);
    waveMesh.scale.setScalar(0.5);
    this.stageGroup.add(waveMesh);
    this.explosionWaves.push({ mesh: waveMesh, age: 0, duration: 0.34, maxScale: 4.5 });

    this.spawnExplosionParticles(barrel.x, 0.75, barrel.z);
    this.cameraShake = Math.max(this.cameraShake, 0.74);
    soundFX.playBarrelExplosion();

    // Barrel detonation boosts combo streak + score!
    this.addComboAndScore(250, 2);

    const blastRadius = 4.6;
    for (const e of this.enemies) {
      if (!e.alive || e.hp <= 0 || e.aiState === 'dead') continue;
      const dist = Math.hypot(e.x - barrel.x, e.z - barrel.z);
      if (dist <= blastRadius) {
        const dmg = dist < 2.6 ? 95 : 70;
        this.applyEnemyDamage(e, dmg);
      }
    }

    if (this.phase === 'playing') {
      const pDist = Math.hypot(this.playerX - barrel.x, this.playerZ - barrel.z);
      if (pDist <= 2.8 && !this.inCover) {
        this.applyPlayerDamage(20);
      }
    }
  }

  private applyEnemyDamage(e: EnemyEntity, damage: number): void {
    if (!e.alive || e.hp <= 0 || e.aiState === 'dead') return;

    const finalDmg =
      e.role === 'rusher' && e.crouchFactor > 0.3 ? Math.round(damage * 0.75) : damage;
    e.hp = Math.max(0, e.hp - finalDmg);
    e.hitFlashTimer = 0.08;
    e.hasTakenDamage = true;

    if (e.rig.hpBarFill) {
      const ratio = e.hp / e.maxHp;
      e.rig.hpBarFill.scale.x = Math.max(0.001, ratio);
      if (ratio < 0.35) {
        (e.rig.hpBarFill.material as THREE.MeshBasicMaterial).color.setHex(0xf97316);
      }
    }

    if (e.hp <= 0) {
      e.alive = false;
      e.hp = 0;
      e.aiState = 'dead';
      e.telegraphLine.visible = false;
      if (e.telegraphLineAlt) e.telegraphLineAlt.visible = false;
      if (e.rig.bossSlamRing) e.rig.bossSlamRing.visible = false;
      e.rig.visorMat.emissiveIntensity = 0.05;
      e.rig.coreMat.emissiveIntensity = 0.05;
      e.rig.armorMat.emissive.setHex(0x000000);
      e.rig.plateTrimMat.emissive.setHex(0x000000);
      if (e.rig.hpBarGroup) e.rig.hpBarGroup.visible = false;
      this.spawnSparks(e.x, e.y + 1.0, e.z, 0xff5722, e.role === 'boss' ? 36 : 18);
      soundFX.playEnemyDestroyed(e.role === 'boss');
      this.cameraShake = Math.max(this.cameraShake, e.role === 'boss' ? 0.8 : 0.38);
      this.addComboAndScore(e.role === 'boss' ? 1200 : 300, 1);
      this.spawnAmmoCellDrop(e);
      this.pushHud(true);
    } else {
      soundFX.playEnemyHit();
      this.addComboAndScore(25, 1);
    }
  }

  private spawnAmmoCellDrop(e: EnemyEntity): void {
    const cfg = this.currentStageConfig;
    const dropX = THREE.MathUtils.clamp(e.x, -cfg.halfWidth + 1.15, cfg.halfWidth - 1.15);
    const dropZ = THREE.MathUtils.clamp(e.z, cfg.northZ + 1.5, cfg.southZ - 1.5);
    const refs = buildAmmoCellModel(this.shadowTex);
    refs.root.position.set(dropX, 0, dropZ);
    this.stageGroup.add(refs.root);
    this.ammoCells.push({
      id: `ammo_${e.id}_${Math.round(this.elapsedSeconds * 100)}`,
      x: dropX,
      z: dropZ,
      collected: false,
      refs,
    });
  }

  private applyPlayerDamage(damage: number): void {
    this.playerHp = Math.max(0, this.playerHp - damage);
    this.damageFlash = 1.0;
    this.cameraShake = Math.max(this.cameraShake, 0.48);
    // Reset tactical combo on taking HP damage
    this.comboStreak = 0;
    this.comboTimer = 0;
    soundFX.playPlayerHit();

    if (this.playerHp <= 0) {
      this.triggerDefeat();
    }
  }

  private firePlayerVolley(): void {
    this.playerRig.root.updateMatrixWorld(true);
    this.playerRig.muzzleAnchor.getWorldPosition(this._muzzleWorld);

    // Dynamically retarget nearest living enemy (or barrel) on every shot
    const target = this.findAutoAimTarget();
    if (target.kind === 'enemy' && target.enemy.alive && target.enemy.hp > 0) {
      const e = target.enemy;
      const aimY =
        e.role === 'boss'
          ? 1.75
          : e.y + THREE.MathUtils.lerp(1.18, 0.72, e.crouchFactor);
      this._aimWorld.set(e.x, aimY, e.z);
    } else if (target.kind === 'barrel' && !target.barrel.exploded) {
      this._aimWorld.set(target.barrel.x, 0.65, target.barrel.z);
    } else {
      this._aimWorld.set(
        this._muzzleWorld.x + Math.sin(this.playerYaw) * 20,
        this._muzzleWorld.y,
        this._muzzleWorld.z + Math.cos(this.playerYaw) * 20
      );
    }

    this._shotDir.copy(this._aimWorld).sub(this._muzzleWorld);
    if (this._shotDir.lengthSq() < 1e-6) {
      this._shotDir.set(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));
    }
    this._shotDir.normalize();

    const speed = this.weaponUpgrade === 'rapid' ? 40 : 34;
    const isSpread = this.weaponUpgrade === 'spread_pierce';
    const angles = isSpread ? [-0.15, 0, 0.15] : [0];

    const boltMat =
      this.weaponUpgrade === 'rapid'
        ? this.rapidBoltMat
        : isSpread
          ? this.pierceBoltMat
          : this.playerBoltMat;

    for (const ang of angles) {
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const dx = this._shotDir.x * cos - this._shotDir.z * sin;
      const dz = this._shotDir.x * sin + this._shotDir.z * cos;
      const dy = this._shotDir.y;

      this._boltDir.set(dx, dy, dz).normalize();
      const bolt = new THREE.Mesh(this.playerBoltGeo, boltMat);
      bolt.position.copy(this._muzzleWorld);
      _quatA.setFromUnitVectors(_vec3YAxis, this._boltDir);
      bolt.quaternion.copy(_quatA);
      this.scene.add(bolt);

      this.projectiles.push({
        fromPlayer: true,
        piercing: isSpread,
        hitEnemyIds: new Set<string>(),
        mesh: bolt,
        x: this._muzzleWorld.x,
        y: this._muzzleWorld.y,
        z: this._muzzleWorld.z,
        vx: this._boltDir.x * speed,
        vy: this._boltDir.y * speed,
        vz: this._boltDir.z * speed,
        life: 1.8,
        damage: isSpread ? 24 : 22,
      });
    }

    this.recoilAmount = 1.0;
    this.muzzleFlashTimer = 0.055;
    this.cameraShake = Math.max(this.cameraShake, 0.095);
    this.shotsFired += 1;
    this.ammoInMag = Math.max(0, this.ammoInMag - 1);
    soundFX.playPlayerShot(this.weaponUpgrade !== 'none');

    if (this.ammoInMag === 0) {
      this.startReload();
    }
  }

  private updateEnemies(dt: number): void {
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];

      if (!e.alive || e.hp <= 0 || e.aiState === 'dead') {
        e.alive = false;
        e.aiState = 'dead';
        e.telegraphLine.visible = false;
        if (e.telegraphLineAlt) e.telegraphLineAlt.visible = false;
        if (e.rig.bossSlamRing) e.rig.bossSlamRing.visible = false;
        e.rig.muzzleFlash.visible = false;
        e.deathAnimTimer = Math.min(1, e.deathAnimTimer + dt * 3.0);
        e.rig.root.rotation.x = THREE.MathUtils.lerp(0, -Math.PI / 2, e.deathAnimTimer);
        e.rig.root.position.y = e.homeY + THREE.MathUtils.lerp(0, 0.25, e.deathAnimTimer);
        continue;
      }

      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer -= dt;
        const flashOn = e.hitFlashTimer > 0;
        e.rig.armorMat.emissive.setHex(flashOn ? 0xffffff : 0x000000);
        e.rig.armorMat.emissiveIntensity = flashOn ? 1.65 : 0;
        e.rig.plateTrimMat.emissive.setHex(flashOn ? 0xffffff : 0x000000);
        e.rig.plateTrimMat.emissiveIntensity = flashOn ? 1.65 : 0;
      }

      const distToPlayer = Math.hypot(this.playerX - e.x, this.playerZ - e.z);
      const engageRange = e.role === 'sniper' || e.role === 'boss' ? 34 : 24.5;
      const engaged = distToPlayer < engageRange;

      const currentHomeX =
        e.activeSide === 'primary' ? e.homeX : e.altHomeX ?? e.homeX;
      const currentPeekDir = e.activeSide === 'primary' ? e.peekOffsetX : -e.peekOffsetX;

      if (e.role === 'boss') {
        this.updateBossAI(e, dt, engaged);
      } else if (e.role === 'sniper') {
        this.updateSniperAI(e, dt, engaged);
      } else if (e.role === 'rusher') {
        this.updateRusherAI(e, dt, engaged);
      } else {
        // Standard or Flanker bot
        if (!engaged) {
          e.crouchFactor = THREE.MathUtils.damp(e.crouchFactor, 1, 8, dt);
          e.telegraphLine.visible = false;
        } else {
          e.stateTimer -= dt;

          if (e.aiState === 'cover') {
            e.crouchFactor = THREE.MathUtils.damp(e.crouchFactor, 1, 10, dt);
            e.x = THREE.MathUtils.damp(e.x, currentHomeX, 8, dt);
            e.telegraphLine.visible = false;

            if (e.role === 'flanker' && e.hasTakenDamage && e.stateTimer < 0.75) {
              e.activeSide = e.activeSide === 'primary' ? 'alt' : 'primary';
              e.aiState = 'reposition';
              e.stateTimer = 1.15;
            } else if (e.stateTimer <= 0) {
              e.aiState = 'peeking';
              e.stateTimer = 0.42;
            }
          } else if (e.aiState === 'reposition') {
            const targetHomeX =
              e.activeSide === 'primary' ? e.homeX : e.altHomeX ?? e.homeX;
            e.crouchFactor = THREE.MathUtils.damp(e.crouchFactor, 0.2, 12, dt);
            e.telegraphLine.visible = false;
            const dx = targetHomeX - e.x;
            if (Math.abs(dx) <= 0.14 || e.stateTimer <= 0) {
              e.x = targetHomeX;
              e.aiState = 'peeking';
              e.stateTimer = 0.34;
            } else {
              e.x += Math.sign(dx) * Math.min(Math.abs(dx), 5.8 * dt);
            }
          } else if (e.aiState === 'peeking') {
            e.crouchFactor = THREE.MathUtils.damp(e.crouchFactor, 0, 10, dt);
            e.x = THREE.MathUtils.damp(e.x, currentHomeX + currentPeekDir, 7.5, dt);
            e.telegraphLine.visible = false;
            if (e.stateTimer <= 0) {
              e.aiState = 'telegraph';
              e.stateTimer = e.role === 'flanker' && e.hasTakenDamage ? 0.68 : 0.85;
              e.aimTargetX = this.playerX;
              e.aimTargetY = 1.05;
              e.aimTargetZ = this.playerZ;
              soundFX.playEnemyTelegraph(false);
            }
          } else if (e.aiState === 'telegraph') {
            e.crouchFactor = THREE.MathUtils.damp(e.crouchFactor, 0, 12, dt);
            e.x = THREE.MathUtils.damp(e.x, currentHomeX + currentPeekDir, 8, dt);
            if (e.stateTimer > 0.25) {
              e.aimTargetX = THREE.MathUtils.damp(e.aimTargetX, this.playerX, 5, dt);
              e.aimTargetZ = THREE.MathUtils.damp(e.aimTargetZ, this.playerZ, 5, dt);
            }
            this.aimTelegraphLine(e.rig.muzzleAnchor, e.telegraphLine, e.telegraphMat, e.aimTargetX, e.aimTargetY, e.aimTargetZ, e.stateTimer);

            if (e.stateTimer <= 0) {
              e.aiState = 'firing';
              e.shotsRemaining = e.role === 'flanker' && e.hasTakenDamage ? 4 : 3;
              e.burstTimer = 0;
              e.telegraphLine.visible = false;
            }
          } else if (e.aiState === 'firing') {
            e.telegraphLine.visible = false;
            e.burstTimer -= dt;
            if (e.burstTimer <= 0 && e.shotsRemaining > 0) {
              e.shotsRemaining -= 1;
              e.burstTimer = 0.19;
              this.fireEnemyBolt(e, 13.8, 18, false);
            }
            if (e.shotsRemaining <= 0 && e.burstTimer <= 0) {
              if (e.role === 'flanker' && e.hasTakenDamage) {
                e.activeSide = e.activeSide === 'primary' ? 'alt' : 'primary';
                e.aiState = 'reposition';
                e.stateTimer = 1.25;
              } else {
                e.aiState = 'cover';
                e.stateTimer = 1.35;
              }
            }
          }
        }
      }

      const desiredYaw = Math.atan2(this.playerX - e.x, this.playerZ - e.z);
      let dYaw = desiredYaw - e.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      e.yaw += dYaw * (1 - Math.exp(-10 * dt));

      const isMovingAI = e.aiState === 'reposition';
      const legStride = isMovingAI ? Math.sin(this.elapsedSeconds * 13) * 0.45 : 0;

      e.rig.root.position.set(e.x, e.y, e.z);
      e.rig.root.rotation.y = e.yaw;

      if (e.role === 'boss') {
        const isSlamCharge = e.aiState === 'boss_slam_telegraph';
        e.rig.leftArm.rotation.x = isSlamCharge ? -2.1 : -0.15;
        e.rig.rightArm.rotation.x = isSlamCharge ? -2.1 : -0.15;
        e.rig.leftLeg.rotation.x = legStride * 0.7;
        e.rig.rightLeg.rotation.x = -legStride * 0.7;
      } else {
        e.rig.pelvis.position.y = THREE.MathUtils.lerp(0.78, 0.46, e.crouchFactor);
        e.rig.upperBody.rotation.x = THREE.MathUtils.lerp(0.04, 0.34, e.crouchFactor);
        e.rig.leftLeg.rotation.x = isMovingAI
          ? legStride
          : THREE.MathUtils.lerp(0, -0.55, e.crouchFactor);
        e.rig.rightLeg.rotation.x = isMovingAI
          ? -legStride
          : THREE.MathUtils.lerp(0, 0.55, e.crouchFactor);
      }

      if (e.rig.hpBarGroup) {
        const baseBarY = e.role === 'boss' ? 3.15 : 2.08;
        e.rig.hpBarGroup.position.y =
          e.role === 'boss' ? baseBarY : THREE.MathUtils.lerp(baseBarY, 1.55, e.crouchFactor);
        e.rig.hpBarGroup.quaternion.copy(this.camera.quaternion);
        e.rig.hpBarGroup.rotateY(-e.yaw);
      }
    }
  }

  private updateRusherAI(e: EnemyEntity, dt: number, engaged: boolean): void {
    if (!engaged) {
      e.crouchFactor = THREE.MathUtils.damp(e.crouchFactor, 0.6, 8, dt);
      e.telegraphLine.visible = false;
      return;
    }

    e.stateTimer -= dt;
    const waypoints = e.advanceWaypointsZ ?? [e.homeZ];
    const targetZ = waypoints[Math.min(e.waypointIndex, waypoints.length - 1)];

    if (e.aiState === 'cover') {
      e.crouchFactor = THREE.MathUtils.damp(e.crouchFactor, 0.65, 10, dt);
      e.telegraphLine.visible = false;
      if (e.stateTimer <= 0) {
        // Advance forward to next cover waypoint if not already at closest
        if (e.waypointIndex < waypoints.length - 1 && e.z < this.playerZ - 5.5) {
          e.waypointIndex += 1;
          e.aiState = 'reposition';
          e.stateTimer = 1.4;
        } else {
          e.aiState = 'peeking';
          e.stateTimer = 0.35;
        }
      }
    } else if (e.aiState === 'reposition') {
      e.crouchFactor = THREE.MathUtils.damp(e.crouchFactor, 0.1, 12, dt);
      e.telegraphLine.visible = false;
      const nextZ = waypoints[e.waypointIndex];
      const dz = nextZ - e.z;
      const dx = Math.sin(this.elapsedSeconds * 2.5) * 0.6;
      e.z += Math.sign(dz) * Math.min(Math.abs(dz), 4.2 * dt);
      e.x = THREE.MathUtils.damp(e.x, e.homeX + dx, 4, dt);

      if (Math.abs(dz) <= 0.2 || e.stateTimer <= 0) {
        e.aiState = 'telegraph';
        e.stateTimer = 0.72;
        e.aimTargetX = this.playerX;
        e.aimTargetY = 1.05;
        e.aimTargetZ = this.playerZ;
        soundFX.playEnemyTelegraph(false);
      }
    } else if (e.aiState === 'peeking') {
      e.crouchFactor = THREE.MathUtils.damp(e.crouchFactor, 0, 10, dt);
      e.telegraphLine.visible = false;
      if (e.stateTimer <= 0) {
        e.aiState = 'telegraph';
        e.stateTimer = 0.72;
        e.aimTargetX = this.playerX;
        e.aimTargetY = 1.05;
        e.aimTargetZ = this.playerZ;
        soundFX.playEnemyTelegraph(false);
      }
    } else if (e.aiState === 'telegraph') {
      e.crouchFactor = THREE.MathUtils.damp(e.crouchFactor, 0, 12, dt);
      if (e.stateTimer > 0.2) {
        e.aimTargetX = THREE.MathUtils.damp(e.aimTargetX, this.playerX, 5.5, dt);
        e.aimTargetZ = THREE.MathUtils.damp(e.aimTargetZ, this.playerZ, 5.5, dt);
      }
      this.aimTelegraphLine(e.rig.muzzleAnchor, e.telegraphLine, e.telegraphMat, e.aimTargetX, e.aimTargetY, e.aimTargetZ, e.stateTimer);
      if (e.stateTimer <= 0) {
        e.aiState = 'firing';
        e.shotsRemaining = 3;
        e.burstTimer = 0;
        e.telegraphLine.visible = false;
      }
    } else if (e.aiState === 'firing') {
      e.telegraphLine.visible = false;
      e.burstTimer -= dt;
      if (e.burstTimer <= 0 && e.shotsRemaining > 0) {
        e.shotsRemaining -= 1;
        e.burstTimer = 0.16;
        this.fireEnemyBolt(e, 14.8, 18, false);
      }
      if (e.shotsRemaining <= 0 && e.burstTimer <= 0) {
        e.aiState = 'cover';
        e.stateTimer = targetZ ? 1.1 : 1.1;
      }
    }
  }

  private updateSniperAI(e: EnemyEntity, dt: number, engaged: boolean): void {
    e.crouchFactor = 0;
    if (!engaged) {
      e.telegraphLine.visible = false;
      return;
    }

    e.stateTimer -= dt;
    if (e.aiState === 'cover' || e.aiState === 'peeking') {
      e.telegraphLine.visible = false;
      if (e.stateTimer <= 0) {
        e.aiState = 'telegraph';
        e.stateTimer = 1.25; // Long red laser telegraph so player can duck behind steel cover!
        e.aimTargetX = this.playerX;
        e.aimTargetY = 1.0;
        e.aimTargetZ = this.playerZ;
        soundFX.playEnemyTelegraph(true);
      }
    } else if (e.aiState === 'telegraph') {
      if (e.stateTimer > 0.35) {
        e.aimTargetX = THREE.MathUtils.damp(e.aimTargetX, this.playerX, 6, dt);
        e.aimTargetZ = THREE.MathUtils.damp(e.aimTargetZ, this.playerZ, 6, dt);
      }
      this.aimTelegraphLine(e.rig.muzzleAnchor, e.telegraphLine, e.telegraphMat, e.aimTargetX, e.aimTargetY, e.aimTargetZ, e.stateTimer);

      if (e.stateTimer <= 0) {
        e.telegraphLine.visible = false;
        this.fireEnemyBolt(e, 26.0, 38, true);
        e.aiState = 'cover';
        e.stateTimer = 1.85;
      }
    }
  }

  private updateBossAI(e: EnemyEntity, dt: number, engaged: boolean): void {
    e.crouchFactor = 0;
    if (!engaged) {
      e.telegraphLine.visible = false;
      if (e.telegraphLineAlt) e.telegraphLineAlt.visible = false;
      if (e.rig.bossSlamRing) e.rig.bossSlamRing.visible = false;
      return;
    }

    e.stateTimer -= dt;

    if (e.aiState === 'peeking' || e.aiState === 'cover' || e.aiState === 'reposition') {
      e.telegraphLine.visible = false;
      if (e.telegraphLineAlt) e.telegraphLineAlt.visible = false;
      if (e.rig.bossSlamRing) e.rig.bossSlamRing.visible = false;

      // Patrol laterally across helipad
      const targetX = Math.sin(this.elapsedSeconds * 1.1) * e.peekOffsetX;
      e.x = THREE.MathUtils.damp(e.x, targetX, 3.2, dt);

      if (e.stateTimer <= 0) {
        e.bossCycleCount += 1;
        if (e.bossCycleCount % 2 === 0) {
          // Ground-Slam / Shockwave Burst telegraph!
          e.aiState = 'boss_slam_telegraph';
          e.stateTimer = 1.15;
          soundFX.playEnemyTelegraph(true);
        } else {
          e.aiState = 'telegraph';
          e.stateTimer = 0.85;
          e.aimTargetX = this.playerX;
          e.aimTargetY = 1.0;
          e.aimTargetZ = this.playerZ;
          soundFX.playEnemyTelegraph(false);
        }
      }
    } else if (e.aiState === 'telegraph') {
      if (e.stateTimer > 0.25) {
        e.aimTargetX = THREE.MathUtils.damp(e.aimTargetX, this.playerX, 5, dt);
        e.aimTargetZ = THREE.MathUtils.damp(e.aimTargetZ, this.playerZ, 5, dt);
      }
      this.aimTelegraphLine(e.rig.muzzleAnchor, e.telegraphLine, e.telegraphMat, e.aimTargetX, e.aimTargetY, e.aimTargetZ, e.stateTimer);
      if (e.rig.muzzleAnchorAlt && e.telegraphLineAlt) {
        this.aimTelegraphLine(e.rig.muzzleAnchorAlt, e.telegraphLineAlt, e.telegraphMat, e.aimTargetX, e.aimTargetY, e.aimTargetZ, e.stateTimer);
      }

      if (e.stateTimer <= 0) {
        e.aiState = 'firing';
        e.shotsRemaining = 4;
        e.burstTimer = 0;
        e.telegraphLine.visible = false;
        if (e.telegraphLineAlt) e.telegraphLineAlt.visible = false;
      }
    } else if (e.aiState === 'firing') {
      e.burstTimer -= dt;
      if (e.burstTimer <= 0 && e.shotsRemaining > 0) {
        e.shotsRemaining -= 1;
        e.burstTimer = 0.22;
        const useAlt = e.shotsRemaining % 2 === 1 && e.rig.muzzleAnchorAlt;
        this.fireEnemyBolt(e, 15.2, 20, false, useAlt ? e.rig.muzzleAnchorAlt : e.rig.muzzleAnchor);
      }
      if (e.shotsRemaining <= 0 && e.burstTimer <= 0) {
        e.aiState = 'reposition';
        e.stateTimer = 1.1;
      }
    } else if (e.aiState === 'boss_slam_telegraph') {
      if (e.rig.bossSlamRing) {
        e.rig.bossSlamRing.visible = true;
        const t = 1 - Math.max(0, e.stateTimer) / 1.15;
        e.rig.bossSlamRing.scale.setScalar(1.0 + t * 4.5);
        (e.rig.bossSlamRing.material as THREE.MeshBasicMaterial).opacity = 0.35 + t * 0.55;
      }

      if (e.stateTimer <= 0) {
        if (e.rig.bossSlamRing) e.rig.bossSlamRing.visible = false;
        this.triggerBossGroundSlam(e);
        e.aiState = 'reposition';
        e.stateTimer = 1.45;
      }
    }
  }

  private triggerBossGroundSlam(e: EnemyEntity): void {
    soundFX.playBossGroundSlam();
    this.cameraShake = Math.max(this.cameraShake, 0.78);

    const waveMat = new THREE.MeshBasicMaterial({
      color: 0xff3b30,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    });
    const waveMesh = new THREE.Mesh(this.blastWaveGeo, waveMat);
    waveMesh.position.set(e.x, 0.2, e.z);
    waveMesh.scale.set(0.5, 0.15, 0.5);
    this.stageGroup.add(waveMesh);
    this.explosionWaves.push({ mesh: waveMesh, age: 0, duration: 0.45, maxScale: 6.5 });

    // Radial burst of 8 shockwave energy bolts toward player hemisphere
    const count = 8;
    const speed = 11.5;
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI * 0.45 + (i / (count - 1)) * Math.PI * 0.9;
      const vx = Math.sin(angle) * speed;
      const vz = Math.cos(angle) * speed;

      const bolt = new THREE.Mesh(this.enemyBoltGeo, this.shockwaveBoltMat);
      bolt.scale.setScalar(1.25);
      bolt.position.set(e.x, 0.68, e.z + 0.6);
      this.scene.add(bolt);

      this.projectiles.push({
        fromPlayer: false,
        piercing: false,
        hitEnemyIds: new Set<string>(),
        mesh: bolt,
        x: e.x,
        y: 0.68,
        z: e.z + 0.6,
        vx,
        vy: 0,
        vz,
        life: 3.2,
        damage: 22,
      });
    }
  }

  private aimTelegraphLine(
    muzzle: THREE.Object3D,
    line: THREE.Mesh,
    mat: THREE.MeshBasicMaterial,
    tx: number,
    ty: number,
    tz: number,
    timer: number
  ): void {
    muzzle.parent?.parent?.updateMatrixWorld(true);
    muzzle.getWorldPosition(_vec3A);
    _vec3B.set(tx, ty, tz);
    const len = _vec3A.distanceTo(_vec3B);

    line.visible = true;
    line.position.copy(_vec3A);
    line.lookAt(_vec3B);
    line.scale.set(1, 1, Math.max(0.1, len));
    mat.opacity = 0.48 + Math.abs(Math.sin(timer * 26)) * 0.5;
  }

  private fireEnemyBolt(
    e: EnemyEntity,
    speed: number,
    damage: number,
    isSniper: boolean,
    muzzleOverride?: THREE.Object3D
  ): void {
    e.rig.root.updateMatrixWorld(true);
    (muzzleOverride ?? e.rig.muzzleAnchor).getWorldPosition(_vec3A);
    _vec3B.set(e.aimTargetX, e.aimTargetY, e.aimTargetZ);

    const dir = _vec3Dir.copy(_vec3B).sub(_vec3A).normalize();

    const bolt = new THREE.Mesh(
      this.enemyBoltGeo,
      isSniper ? this.sniperBoltMat : this.enemyBoltMat
    );
    if (isSniper) bolt.scale.setScalar(1.15);
    bolt.position.copy(_vec3A);
    this.scene.add(bolt);

    this.projectiles.push({
      fromPlayer: false,
      piercing: false,
      hitEnemyIds: new Set<string>(),
      mesh: bolt,
      x: _vec3A.x,
      y: _vec3A.y,
      z: _vec3A.z,
      vx: dir.x * speed,
      vy: dir.y * speed * (e.role === 'sniper' ? 1.0 : 0.25),
      vz: dir.z * speed,
      life: 2.8,
      damage,
    });

    soundFX.playEnemyShot(isSniper);
  }

  private updateProjectiles(dt: number): void {
    const cfg = this.currentStageConfig;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const prevX = p.x;
      const prevY = p.y;
      const prevZ = p.z;

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.life -= dt;
      p.mesh.position.set(p.x, p.y, p.z);

      let remove =
        p.life <= 0 ||
        Math.abs(p.x) > cfg.halfWidth + 0.5 ||
        p.z > cfg.southZ + 1 ||
        p.z < cfg.northZ - 1;

      // Check collision against intact Cover Blocks (including destructible wood crates!)
      if (!remove) {
        for (const cov of this.covers) {
          if (cov.destroyed) continue;
          const coverTopY = cov.def.destructible
            ? cov.def.height + 0.24
            : p.fromPlayer
              ? cov.def.height + 0.08
              : cov.def.height + 0.35;
          if (prevY > coverTopY && p.y > coverTopY) continue;

          if (segmentIntersectsAABB(prevX, prevZ, p.x, p.z, cov.def, 0.08)) {
            if (cov.def.destructible) {
              cov.hitsRemaining -= 1;
              this.spawnSparks(p.x, Math.min(p.y, cov.def.height), p.z, 0xd97706, 9);
              if (cov.visual.woodMat) {
                cov.visual.woodMat.color.multiplyScalar(0.76);
              }
              if (cov.hitsRemaining <= 0) {
                cov.destroyed = true;
                cov.visual.group.visible = false;
                this.spawnSparks(cov.def.x, 0.55, cov.def.z, 0xb45309, 18);
                soundFX.playCrateShatter();
                if (p.fromPlayer) this.addComboAndScore(40, 0);
              } else {
                soundFX.playCoverDeflect();
              }
              if (!p.piercing) {
                remove = true;
              }
            } else {
              this.spawnCoverSparks(p.x, Math.min(p.y, cov.def.height), p.z);
              if (!p.fromPlayer) {
                soundFX.playCoverDeflect();
                if (this.inCover) {
                  this.shieldDeflectFlash = 1.0;
                }
              }
              remove = true;
            }
            if (remove) break;
          }
        }
      }

      // Check collision against Explosive Red Barrels (segment check prevents tunneling)
      if (!remove && p.fromPlayer) {
        for (const barrel of this.barrels) {
          if (barrel.exploded) continue;
          const hit = closestSegmentParam2D(barrel.x, barrel.z, prevX, prevZ, p.x, p.z);
          if (hit.distSq <= 0.62 * 0.62) {
            this.shotsHit += 1;
            this.detonateBarrel(barrel);
            remove = true;
            break;
          }
        }
      }

      // Check collision against Active, Living Enemies only (segment check prevents tunneling)
      if (!remove && p.fromPlayer) {
        for (const e of this.enemies) {
          if (!e.alive || e.hp <= 0 || e.aiState === 'dead' || p.hitEnemyIds.has(e.id)) {
            continue;
          }
          const hitRadius = e.role === 'boss' ? 1.08 : 0.72;
          const hit = closestSegmentParam2D(e.x, e.z, prevX, prevZ, p.x, p.z);
          const hitY = THREE.MathUtils.lerp(prevY, p.y, hit.t);
          const dy = Math.abs(hitY - (e.y + (e.role === 'boss' ? 1.55 : 1.05)));
          if (hit.distSq <= hitRadius * hitRadius && dy <= (e.role === 'boss' ? 1.8 : 1.35)) {
            p.hitEnemyIds.add(e.id);
            this.shotsHit += 1;
            const hitX = THREE.MathUtils.lerp(prevX, p.x, hit.t);
            const hitZ = THREE.MathUtils.lerp(prevZ, p.z, hit.t);
            this.spawnSparks(hitX, hitY, hitZ, 0x38bdf8, 8);
            this.applyEnemyDamage(e, p.damage);
            if (!p.piercing) {
              remove = true;
              break;
            }
          }
        }
      }

      // Check collision against Player
      if (!remove && !p.fromPlayer && this.phase === 'playing') {
        const hit = closestSegmentParam2D(this.playerX, this.playerZ, prevX, prevZ, p.x, p.z);
        if (hit.distSq <= 0.56 * 0.56) {
          if (this.inCover) {
            this.spawnCoverSparks(p.x, 0.85, p.z);
            this.shieldDeflectFlash = 1.0;
            soundFX.playCoverDeflect();
          } else {
            this.spawnSparks(p.x, p.y, p.z, 0xff3b30, 10);
            this.applyPlayerDamage(p.damage);
          }
          remove = true;
        }
      }

      if (remove) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private spawnCoverSparks(x: number, y: number, z: number): void {
    const colors = [0xfef08a, 0xfbbf24, 0xe2e8f0];
    for (let i = 0; i < 11; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length],
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.scale.setScalar(0.85);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const speed = 3.0 + Math.random() * 5.2;
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * speed,
        vy: 2.0 + Math.random() * 4.5,
        vz: Math.sin(angle) * speed,
        rotVx: (Math.random() - 0.5) * 16,
        rotVy: (Math.random() - 0.5) * 16,
        life: 0.25 + Math.random() * 0.2,
        maxLife: 0.45,
        gravity: 16,
        isConfetti: false,
      });
    }
  }

  private spawnExplosionParticles(x: number, y: number, z: number): void {
    const palette = [0xff4500, 0xfbbf24, 0xef4444, 0xf97316, 0xfef08a];
    for (let i = 0; i < 32; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: palette[i % palette.length],
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.scale.setScalar(1.4 + Math.random() * 1.1);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const speed = 3.2 + Math.random() * 7.8;
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * speed,
        vy: 2.5 + Math.random() * 7.2,
        vz: Math.sin(angle) * speed,
        rotVx: (Math.random() - 0.5) * 18,
        rotVy: (Math.random() - 0.5) * 18,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        gravity: 13,
        isConfetti: false,
      });
    }
  }

  private spawnSparks(x: number, y: number, z: number, colorHex: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const speed = 2.2 + Math.random() * 4.5;
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * speed,
        vy: 1.5 + Math.random() * 4.0,
        vz: Math.sin(angle) * speed,
        rotVx: (Math.random() - 0.5) * 12,
        rotVy: (Math.random() - 0.5) * 12,
        life: 0.32 + Math.random() * 0.25,
        maxLife: 0.55,
        gravity: 14,
        isConfetti: false,
      });
    }
  }

  private updateExplosionWaves(dt: number): void {
    for (let i = this.explosionWaves.length - 1; i >= 0; i--) {
      const w = this.explosionWaves[i];
      w.age += dt;
      const t = Math.min(1, w.age / w.duration);
      const scale = THREE.MathUtils.lerp(0.6, w.maxScale, 1 - Math.pow(1 - t, 2));
      w.mesh.scale.set(scale, scale * (w.maxScale > 5 ? 0.25 : 1), scale);
      const mat = w.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.85 * (1 - t);
      if (w.age >= w.duration) {
        this.scene.remove(w.mesh);
        mat.dispose();
        this.explosionWaves.splice(i, 1);
      }
    }
  }

  private spawnConfetti(): void {
    const ext = this.currentStageConfig.extractionPad;
    const palette = [0xfbbf24, 0x38bdf8, 0x10b981, 0xf43f5e, 0xa855f7];
    for (let i = 0; i < 85; i++) {
      const color = palette[i % palette.length];
      const mat = new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.confettiGeo, mat);
      mesh.position.set(
        ext.x + (Math.random() - 0.5) * 2.4,
        0.8 + Math.random() * 1.4,
        ext.z + (Math.random() - 0.5) * 2.4
      );
      this.scene.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const speed = 1.6 + Math.random() * 4.2;
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * speed,
        vy: 4.5 + Math.random() * 5.5,
        vz: Math.sin(angle) * speed,
        rotVx: (Math.random() - 0.5) * 14,
        rotVy: (Math.random() - 0.5) * 14,
        life: 3.5 + Math.random() * 1.5,
        maxLife: 5.0,
        gravity: 3.2,
        isConfetti: true,
      });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.vy -= pt.gravity * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      pt.mesh.rotation.x += pt.rotVx * dt;
      pt.mesh.rotation.y += pt.rotVy * dt;

      if (pt.isConfetti && pt.mesh.position.y < 0.05) {
        pt.mesh.position.y = 0.05;
        pt.vy = 0;
        pt.vx *= 0.88;
        pt.vz *= 0.88;
        pt.rotVx = 0;
        pt.rotVy = 0;
      }

      pt.life -= dt;
      const mat = pt.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = THREE.MathUtils.clamp(pt.life / (pt.isConfetti ? 1.0 : pt.maxLife), 0, 1);

      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        mat.dispose();
        this.particles.splice(i, 1);
      }
    }
  }

  private triggerVictory(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'won';
    this.timeScale = 0.35;
    this.spawnConfetti();
    soundFX.playVictory();

    const cfg = this.currentStageConfig;
    this.stageResult = computeStageBreakdown({
      stageId: cfg.id,
      stageTitle: cfg.title,
      parSeconds: cfg.parSeconds,
      rankThresholds: cfg.rankThresholds,
      combatScore: this.score,
      elapsedSeconds: this.elapsedSeconds,
      playerHp: Math.ceil(this.playerHp),
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
    });

    this.pushHud(true);
  }

  private triggerDefeat(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'lost';
    this.timeScale = 0.25;
    this.knockbackVelZ = 7.5;
    soundFX.playDefeat();
    this.pushHud(true);
  }

  private updateCamera(rawDt: number): void {
    if (this.phase === 'won') {
      const radius = 6.2;
      const targetX = this.playerX + Math.sin(this.victoryOrbitAngle) * radius;
      const targetZ = this.playerZ + Math.cos(this.victoryOrbitAngle) * radius;
      const targetY = 4.2;

      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetX, 3.5, rawDt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetY, 3.5, rawDt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetZ, 3.5, rawDt);
      this.camera.lookAt(this.playerX, 1.1, this.playerZ);
      return;
    }

    if (this.phase === 'lost') {
      const targetX = this.playerX + 1.8;
      const targetY = 5.4;
      const targetZ = this.playerZ + 7.2;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetX, 4, rawDt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetY, 4, rawDt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetZ, 4, rawDt);
      this.camera.lookAt(this.playerX, 0.5, this.playerZ);
      return;
    }

    const firing = this.isFiringHeld();
    const coverDropY = this.crouchFactor * 1.15;
    const coverForwardZ = this.crouchFactor * 0.9;
    const firingZoomZ = firing ? 0.65 : 0;
    const isBossArena = this.currentStageConfig.arenaTheme === 'helipad';

    const shakeX = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake * 0.55 : 0;
    const shakeY = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake * 0.42 : 0;

    const desiredCamX = this.playerX * (isBossArena ? 0.52 : 0.58) + shakeX;
    const desiredCamY = (isBossArena ? 9.6 : 8.9) - coverDropY + shakeY;
    const desiredCamZ = this.playerZ + (isBossArena ? 10.2 : 9.2) - coverForwardZ - firingZoomZ;

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, desiredCamX, 6.5, rawDt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, desiredCamY, 6.5, rawDt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, desiredCamZ, 6.5, rawDt);

    const lookAheadZ = this.playerZ - (isBossArena ? 6.4 : 5.2) - (firing ? 1.5 : 0);
    this.camera.lookAt(this.playerX * 0.45, 0.9, lookAheadZ);
  }

  private pushHud(force: boolean, lockTarget?: LockTarget): void {
    if (this.disposed && !force) return;
    const enemiesAlive = this.enemies.filter(
      (e) => e.alive && e.hp > 0 && e.aiState !== 'dead'
    ).length;
    const target = lockTarget ?? this.findAutoAimTarget();

    let lockedTargetName: string | null = null;
    if (target.kind === 'enemy' && target.enemy.alive && target.enemy.hp > 0) {
      lockedTargetName = target.enemy.name;
    } else if (target.kind === 'barrel' && !target.barrel.exploded) {
      lockedTargetName = 'Fuel Barrel';
    }

    const boss = this.enemies.find((e) => e.role === 'boss');
    const bossAlive = Boolean(boss && boss.alive && boss.hp > 0 && boss.aiState !== 'dead');

    this.onHudUpdate({
      stageId: this.currentStageConfig.id,
      stageTitle: this.currentStageConfig.title,
      phase: this.phase,
      playerHp: Math.ceil(this.playerHp),
      playerMaxHp: this.playerMaxHp,
      inCover: this.inCover,
      isFiring: this.isFiringHeld(),
      lockedTargetName,
      enemiesAlive,
      enemiesTotal: this.enemies.length,
      extractionReady: enemiesAlive === 0,
      elapsedSeconds: this.elapsedSeconds,
      score: this.score,
      comboMultiplier: this.getComboMultiplier(),
      comboProgress:
        this.comboStreak > 0 ? Math.max(0, this.comboTimer / this.comboMaxDuration) : 0,
      weaponUpgrade: this.weaponUpgrade,
      bossHp: bossAlive && boss ? Math.ceil(boss.hp) : null,
      bossMaxHp: bossAlive && boss ? boss.maxHp : null,
      bossName: bossAlive && boss ? boss.name : null,
      damageFlash: this.damageFlash,
      healFlash: this.healFlash,
      shieldDeflectFlash: this.shieldDeflectFlash,
      upgradeFlash: this.upgradeFlash,
      statusBanner: this.statusBanner,
      muted: soundFX.isMuted(),
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      ammo: this.ammoInMag,
      maxAmmo: this.maxMagSize,
      isReloading: this.isReloading,
      reloadProgress: this.isReloading
        ? Math.min(1, this.reloadTimer / this.reloadDuration)
        : 0,
      stageResult: this.stageResult,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.clearStageObjects();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });

    this.floorMap.dispose();
    this.floorRough.dispose();
    this.hazardTex.dispose();
    this.shadowTex.dispose();
    this.envMap?.dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
