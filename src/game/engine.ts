import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  EMOTE_MAP,
  MAX_PLAYERS_PER_ROOM,
  PLAYER_COLORS,
  PLAYER_EYE_HEIGHT,
  RARITY_CONFIG,
  UPGRADE_DEFS,
  WEAPON_DEFS,
  buildWeaponInstance,
  getMapDef,
  type ClientMessage,
  type EmoteId,
  type GameMode,
  type KillFeedItem,
  type LootRoll,
  type MapId,
  type NetBot,
  type NetChest,
  type NetPlayer,
  type Rarity,
  type RoomSnapshot,
  type ServerMessage,
  type UpgradeId,
  type WeaponInstance,
} from '../shared/protocol';
import {
  buildArenaForMap,
  disposeArenaGroup,
  resolvePlayerCollisionsForMap,
} from './arena';
import { soundEngine } from './audio';
import { LocalRoomSim } from './localServer';
import {
  animateCharacterRig,
  createCharacterRig,
  createDroneRig,
  createLootChestModel,
  createWeaponViewmodel,
  type CharacterRig,
  type ChestVisual,
  type DroneRig,
} from './models';
import { createProceduralTextures, type ProceduralTexturePack } from './textures';

// Pre-allocated scratch math helpers (zero GC in render loop!)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _proj = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

export interface HudSnapshot {
  phase: 'lobby' | 'playing' | 'paused';
  connected: boolean;
  offline: boolean;
  roomCode: string;
  mode: GameMode;
  mapId: MapId;
  playerId: string | null;
  playerCount: number;
  maxPlayers: number;
  wave: number;
  timeRemaining: number;
  winner: string | null;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  armor: number;
  maxArmor: number;
  armorDR: number;
  alive: boolean;
  respawnTimer: number;
  kills: number;
  deaths: number;
  score: number;
  fps: number;
  pointerLocked: boolean;
  weapon: WeaponInstance;
  inventory: WeaponInstance[];
  activeSlot: number;
  reloading: boolean;
  reloadProgress: number;
  upgrades: Partial<Record<UpgradeId, number>>;
  nearbyChest: { id: string; rarity: Rarity } | null;
  activeEmote: EmoteId | null;
  feed: KillFeedItem[];
  scoreboard: Array<{ id: string; name: string; colorHex: string; kills: number; deaths: number; score: number }>;
  lootToast: { id: number; playerName: string; loot: LootRoll } | null;
  damageFlashSeq: number;
  errorMsg: string | null;
}

interface TracerFX {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface ParticleFX {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
}

interface RingFX {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface FloatDmg {
  x: number;
  y: number;
  z: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  big: boolean;
}

export class IronMesaEngine {
  private container: HTMLElement;
  private hudCanvas: HTMLCanvasElement;
  private hudCtx: CanvasRenderingContext2D;
  private onHudUpdate: (snap: HudSnapshot) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTexturePack;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private destroyed = false;

  private arenaGroup: THREE.Group | null = null;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private currentMapId: MapId = 'iron_mesa';
  private shootableStatics: THREE.Object3D[] = [];
  private radarDishes: THREE.Object3D[] = [];
  private dustPoints!: THREE.Points;
  private raycaster = new THREE.Raycaster();

  // First-person viewmodel
  private viewAnchor = new THREE.Group();
  private weaponPivot = new THREE.Group();
  private currentViewMesh: THREE.Group | null = null;
  private muzzleLight: THREE.PointLight;
  private muzzleSprite: THREE.Sprite;
  private muzzleLife = 0;

  // Local player character rig (shown when emoting in 3rd-person!)
  private localRig: CharacterRig;

  // Dynamic world entities
  private chests = new Map<string, { data: NetChest; visual: ChestVisual }>();
  private remotePlayers = new Map<string, { data: NetPlayer; rig: CharacterRig; targetPos: THREE.Vector3; targetYaw: number; targetPitch: number }>();
  private bots = new Map<string, { data: NetBot; rig: CharacterRig | DroneRig; kind: 'drone' | 'raider'; targetPos: THREE.Vector3; targetYaw: number }>();
  private dynamicHitboxes: THREE.Object3D[] = [];

  // VFX pools
  private tracers: TracerFX[] = [];
  private particles: ParticleFX[] = [];
  private rings: RingFX[] = [];
  private floatDmgs: FloatDmg[] = [];
  private hitmarkerLife = 0;
  private hitmarkerKilled = false;

  // Network (with automatic client-side fallback for static hosts like Netlify)
  private ws: WebSocket | null = null;
  private localSim: LocalRoomSim | null = null;
  private reconnectTimer = 0;
  private wsFallbackTimer = 0;
  private receivedWelcome = false;
  private isOffline = false;
  private shouldStayConnected = false;
  private desiredRoom = 'MESA';
  private desiredName = 'Ranger';
  private desiredMode: GameMode = 'coop';
  private desiredMapId: MapId = 'iron_mesa';
  private lastSnapshot: RoomSnapshot | null = null;
  private lastMoveSent = 0;

  // Local Player Physics & Gameplay State
  private phase: 'lobby' | 'playing' | 'paused' = 'lobby';
  private playerId: string | null = null;
  private playerSlot = 0;
  private playerPos = new THREE.Vector3(0, 0.45, 22);
  private playerVel = new THREE.Vector3();
  private yaw = 0;
  private pitch = 0;
  private onGround = true;
  private airJumpsRemaining = 0;
  private hp = 100;
  private maxHp = 100;
  private shield = 50;
  private maxShield = 50;
  private armor = 50;
  private maxArmor = 100;
  private armorDR = 35;
  private alive = true;
  private respawnTimer = 0;
  private kills = 0;
  private deaths = 0;
  private score = 0;
  private upgrades: Partial<Record<UpgradeId, number>> = {};

  private inventory: WeaponInstance[] = [buildWeaponInstance('carbine', 'common')];
  private activeSlot = 0;
  private fireCooldown = 0;
  private reloading = false;
  private reloadTimer = 0;
  private recoilPitch = 0;
  private recoilZ = 0;
  private spreadBloom = 0;
  private walkBob = 0;

  private activeEmote: EmoteId | null = null;
  private emoteUntilMs = 0;
  private emoteCamBlend = 0;

  private lootToast: { id: number; playerName: string; loot: LootRoll } | null = null;
  private lootToastCounter = 0;
  private damageFlashSeq = 0;
  private errorMsg: string | null = null;
  private pointerLocked = false;
  private draggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private firing = false;
  private keys = new Set<string>();
  private screenShake = 0;

  // Timing & FPS counter
  private lastTime = performance.now();
  private elapsedTime = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private currentFps = 60;
  private lastHudEmit = 0;

  constructor(
    container: HTMLElement,
    hudCanvas: HTMLCanvasElement,
    onHudUpdate: (snap: HudSnapshot) => void,
  ) {
    this.container = container;
    this.hudCanvas = hudCanvas;
    this.hudCtx = hudCanvas.getContext('2d')!;
    this.onHudUpdate = onHudUpdate;

    // Detect software WebGL strictly for rendering cost (never alters scene content)
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const gpu = String(probe.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.75));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // Resize 2D overlay canvas
    this.resizeHudCanvas();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xe6be93);
    this.scene.fog = new THREE.FogExp2(0xe2bc92, 0.0085);

    // Studio PBR environment reflection for metals, visors & weapon optics
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Balanced light rig themed dynamically per map (<= 1 shadow caster for crisp 60+ fps)
    this.hemiLight = new THREE.HemisphereLight(0x9ac6ed, 0x8d6342, 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.35);
    this.sunLight.position.set(42, 54, -48);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 165;
    const sd = 48;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);

    // Subtle cool rim fill from opposite side
    this.rimLight = new THREE.DirectionalLight(0x88b4e6, 0.55);
    this.rimLight.position.set(-40, 24, 38);
    this.scene.add(this.rimLight);

    this.camera = new THREE.PerspectiveCamera(74, w / h, 0.08, 340);
    this.scene.add(this.camera);

    // Textures & Initial Arena
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.loadMap('iron_mesa', true);

    // First-person viewmodel attached to camera
    this.viewAnchor.position.set(0.32, -0.27, -0.46);
    this.weaponPivot.add(this.viewAnchor);
    this.camera.add(this.weaponPivot);
    this.muzzleLight = new THREE.PointLight(0xffcb74, 0, 7, 2);
    this.muzzleLight.position.set(0, 0.04, -1.0);
    this.viewAnchor.add(this.muzzleLight);
    const spMat = new THREE.SpriteMaterial({
      map: this.textures.sparkSoft,
      color: 0xffd27a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.muzzleSprite = new THREE.Sprite(spMat);
    this.muzzleSprite.position.set(0, 0.04, -1.05);
    this.muzzleSprite.scale.set(0.38, 0.38, 1);
    this.viewAnchor.add(this.muzzleSprite);

    this.rebuildViewmodel();

    // Local character rig (visible during 3rd-person emote view!)
    const pCol = PLAYER_COLORS[0];
    this.localRig = createCharacterRig(pCol.num, pCol.visor, this.textures.shadowBlob, 'local', 'player');
    this.localRig.group.visible = false;
    this.scene.add(this.localRig.group);

    this.initFxPools();
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.emitHud(true);
    this.lastTime = performance.now();
    this.loop();
  }

  private initFxPools() {
    // 24 reusable bullet tracers
    const tracerGeo = new THREE.CylinderGeometry(0.025, 0.025, 1, 5);
    tracerGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 24; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffd27d,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(tracerGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.tracers.push({ mesh, mat, life: 0, maxLife: 0.14 });
    }

    // 48 reusable impact / emote / explosion particles
    const partGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    for (let i = 0; i < 48; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffb347,
        transparent: true,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(partGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({ mesh, mat, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.4, gravity: 18 });
    }

    // 8 reusable shockwave rings (explosions & emote bursts)
    const ringGeo = new THREE.RingGeometry(0.45, 0.72, 24);
    ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 8; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.rings.push({ mesh, mat, life: 0, maxLife: 0.45, maxScale: 6 });
    }
  }

  private spawnTracer(
    ox: number,
    oy: number,
    oz: number,
    hx: number,
    hy: number,
    hz: number,
    colorHex: number,
    thickness = 1.0,
  ) {
    const slot = this.tracers.find((t) => t.life <= 0) || this.tracers[0];
    _v1.set(ox, oy, oz);
    _v2.set(hx, hy, hz);
    const dist = Math.max(0.2, _v1.distanceTo(_v2));
    slot.mesh.position.copy(_v1).lerp(_v2, 0.5);
    slot.mesh.lookAt(_v2);
    slot.mesh.scale.set(thickness, thickness, dist);
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 0.9;
    slot.mesh.visible = true;
    slot.maxLife = thickness > 1.3 ? 0.2 : 0.11;
    slot.life = slot.maxLife;
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: number, count = 8, speed = 7) {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.life > 0) continue;
      p.mesh.position.set(x, y, z);
      p.mat.color.setHex(colorHex);
      p.mat.opacity = 1;
      p.vx = (Math.random() - 0.5) * speed * 1.8;
      p.vy = (0.35 + Math.random() * 0.9) * speed;
      p.vz = (Math.random() - 0.5) * speed * 1.8;
      p.gravity = 16;
      p.maxLife = 0.35 + Math.random() * 0.3;
      p.life = p.maxLife;
      p.mesh.scale.setScalar(0.6 + Math.random() * 0.8);
      p.mesh.visible = true;
      spawned++;
    }
  }

  private spawnRing(x: number, y: number, z: number, colorHex: number, maxScale = 6, dur = 0.42) {
    const r = this.rings.find((it) => it.life <= 0) || this.rings[0];
    r.mesh.position.set(x, y + 0.08, z);
    r.mesh.scale.setScalar(0.5);
    r.mat.color.setHex(colorHex);
    r.mat.opacity = 0.85;
    r.maxScale = maxScale;
    r.maxLife = dur;
    r.life = dur;
    r.mesh.visible = true;
  }

  private rebuildViewmodel() {
    if (this.currentViewMesh) {
      this.viewAnchor.remove(this.currentViewMesh);
      this.currentViewMesh = null;
    }
    const w = this.inventory[this.activeSlot];
    if (!w) return;
    this.currentViewMesh = createWeaponViewmodel(w.id, w.rarity);
    this.viewAnchor.add(this.currentViewMesh);
  }

  private clearChests() {
    for (const entry of this.chests.values()) {
      this.scene.remove(entry.visual.group);
    }
    this.chests.clear();
  }

  private seedPreviewChests(mapId: MapId) {
    this.clearChests();
    const mapDef = getMapDef(mapId);
    const previewRarities: Rarity[] = ['mythic', 'legendary', 'epic', 'rare', 'common', 'epic', 'rare', 'common'];
    mapDef.chests.forEach((sp, idx) => {
      const r = previewRarities[idx % previewRarities.length];
      const vis = createLootChestModel(r, this.textures.shadowBlob);
      vis.group.position.set(sp.x, sp.y, sp.z);
      vis.group.rotation.y = sp.rotY;
      this.scene.add(vis.group);
      this.chests.set(sp.id, {
        data: {
          id: sp.id,
          x: sp.x,
          y: sp.y,
          z: sp.z,
          rotY: sp.rotY,
          ready: true,
          respawnIn: 0,
          previewRarity: r,
          lastOpenedBy: null,
          lastOpenedAt: 0,
        },
        visual: vis,
      });
    });
  }

  private loadMap(mapId: MapId, seedPreview: boolean) {
    const validMapId = getMapDef(mapId).id;
    if (this.arenaGroup && this.currentMapId === validMapId) {
      if (seedPreview) this.seedPreviewChests(validMapId);
      return;
    }
    if (this.arenaGroup) {
      this.scene.remove(this.arenaGroup);
      disposeArenaGroup(this.arenaGroup);
      this.arenaGroup = null;
    }

    this.currentMapId = validMapId;
    const arena = buildArenaForMap(validMapId, this.textures);
    this.arenaGroup = arena.group;
    this.scene.add(arena.group);
    this.shootableStatics = arena.shootableMeshes;
    this.radarDishes = arena.radarDishes;
    this.dustPoints = arena.dustPoints;

    const { theme } = arena;
    this.scene.background = new THREE.Color(theme.skyHorizon);
    this.scene.fog = new THREE.FogExp2(theme.fogColor, theme.fogDensity);
    this.hemiLight.color.setHex(theme.hemiSky);
    this.hemiLight.groundColor.setHex(theme.hemiGround);
    this.hemiLight.intensity = theme.hemiIntensity;
    this.sunLight.color.setHex(theme.sunColor);
    this.sunLight.intensity = theme.sunIntensity;
    this.sunLight.position
      .set(theme.sunDir[0], theme.sunDir[1], theme.sunDir[2])
      .normalize()
      .multiplyScalar(78);
    this.rimLight.color.setHex(theme.rimColor);

    if (seedPreview) {
      this.seedPreviewChests(validMapId);
    } else {
      this.clearChests();
    }
  }

  // ---- Public API invoked from React ----

  public setPreviewMap(mapId: MapId) {
    this.desiredMapId = getMapDef(mapId).id;
    if (this.phase === 'lobby') {
      this.loadMap(this.desiredMapId, true);
      this.emitHud(true);
    }
  }

  public connectAndPlay(name: string, roomCode: string, mode: GameMode, mapId: MapId = 'iron_mesa') {
    soundEngine.unlock();
    this.desiredName = name.trim() || 'Ranger';
    this.desiredRoom = (roomCode || 'MESA').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'MESA';
    this.desiredMode = mode;
    this.desiredMapId = getMapDef(mapId).id;
    this.loadMap(this.desiredMapId, true);
    this.shouldStayConnected = true;
    this.errorMsg = null;
    this.phase = 'playing';

    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.stopLocalSim();
    clearTimeout(this.reconnectTimer);
    clearTimeout(this.wsFallbackTimer);
    this.receivedWelcome = false;
    this.isOffline = false;
    this.openSocket();
    this.requestPointerLock();
    this.emitHud(true);
  }

  public resumePlay() {
    soundEngine.unlock();
    this.phase = 'playing';
    this.requestPointerLock();
    this.emitHud(true);
  }

  public leaveToLobby() {
    this.shouldStayConnected = false;
    this.phase = 'lobby';
    this.firing = false;
    this.keys.clear();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    clearTimeout(this.reconnectTimer);
    clearTimeout(this.wsFallbackTimer);
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.stopLocalSim();
    this.receivedWelcome = false;
    this.isOffline = false;
    this.errorMsg = null;
    for (const entry of this.remotePlayers.values()) this.scene.remove(entry.rig.group);
    this.remotePlayers.clear();
    for (const entry of this.bots.values()) this.scene.remove(entry.rig.group);
    this.bots.clear();
    this.dynamicHitboxes.length = 0;
    this.lastSnapshot = null;
    this.playerId = null;
    this.seedPreviewChests(this.currentMapId);
    this.emitHud(true);
  }

  public requestPointerLock() {
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // Safe fallback inside restricted iframes — click-drag look still works!
    }
  }

  public triggerEmote(emoteId: EmoteId) {
    if (this.phase !== 'playing' || !this.alive) return;
    soundEngine.unlock();
    soundEngine.emote();
    const def = EMOTE_MAP[emoteId];
    if (!def) return;
    this.activeEmote = emoteId;
    this.emoteUntilMs = Date.now() + def.duration * 1000;
    this.spawnRing(this.playerPos.x, this.playerPos.y, this.playerPos.z, parseInt(def.color.slice(1), 16), 3.6, 0.55);
    this.spawnBurst(this.playerPos.x, this.playerPos.y + 1.5, this.playerPos.z, parseInt(def.color.slice(1), 16), 12, 5.5);
    this.send({ type: 'emote', emoteId });
    this.emitHud(true);
  }

  public switchSlot(idx: number) {
    if (idx < 0 || idx >= this.inventory.length || idx === this.activeSlot) return;
    this.activeSlot = idx;
    this.reloading = false;
    this.reloadTimer = 0;
    this.rebuildViewmodel();
    this.emitHud(true);
  }

  public restartMatch() {
    this.send({ type: 'restart' });
    this.inventory = [buildWeaponInstance('carbine', 'common')];
    this.activeSlot = 0;
    this.upgrades = {};
    this.rebuildViewmodel();
    this.emitHud(true);
  }

  public toggleMute(): boolean {
    soundEngine.muted = !soundEngine.muted;
    return soundEngine.muted;
  }

  // ---- WebSocket Multiplayer (with automatic Local Solo fallback) ----

  private stopLocalSim() {
    if (this.localSim) {
      this.localSim.stop();
      this.localSim = null;
    }
  }

  private startLocalSimulation() {
    if (this.destroyed || !this.shouldStayConnected || this.localSim) return;
    clearTimeout(this.wsFallbackTimer);
    clearTimeout(this.reconnectTimer);
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore close errors
      }
      this.ws = null;
    }
    this.isOffline = true;
    this.errorMsg = null;
    const sim = new LocalRoomSim(
      this.desiredName,
      this.desiredRoom,
      this.desiredMode,
      this.desiredMapId,
      (msg) => this.handleServerMessage(msg),
    );
    this.localSim = sim;
    sim.start();
    this.emitHud(true);
  }

  private openSocket() {
    if (this.localSim) return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      this.startLocalSimulation();
      return;
    }
    this.ws = ws;

    // If no WebSocket backend replies quickly (e.g. static hosting like Netlify),
    // seamlessly run the full game simulation locally in the browser.
    clearTimeout(this.wsFallbackTimer);
    if (!this.receivedWelcome) {
      this.wsFallbackTimer = window.setTimeout(() => {
        if (!this.receivedWelcome && this.shouldStayConnected && !this.destroyed) {
          this.startLocalSimulation();
        }
      }, 1500);
    }

    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.send({
        type: 'join',
        roomCode: this.desiredRoom,
        name: this.desiredName,
        mode: this.desiredMode,
        mapId: this.desiredMapId,
      });
    };

    ws.onmessage = (ev) => {
      if (this.ws !== ws) return;
      let msg: ServerMessage;
      try {
        msg = JSON.parse(String(ev.data)) as ServerMessage;
      } catch {
        return;
      }
      if (msg.type === 'welcome') {
        clearTimeout(this.wsFallbackTimer);
        this.receivedWelcome = true;
        this.isOffline = false;
      }
      this.handleServerMessage(msg);
    };

    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      if (!this.shouldStayConnected || this.destroyed) {
        this.emitHud(true);
        return;
      }
      if (!this.receivedWelcome) {
        this.startLocalSimulation();
        return;
      }
      this.emitHud(true);
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = window.setTimeout(() => this.openSocket(), 1800);
    };

    ws.onerror = () => {
      if (this.ws !== ws) return;
      if (!this.receivedWelcome) {
        this.startLocalSimulation();
        return;
      }
      this.errorMsg = 'Connection interrupted — retrying...';
      this.emitHud(true);
    };
  }

  private send(msg: ClientMessage) {
    if (this.localSim) {
      this.localSim.send(msg);
      return;
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  private handleServerMessage(msg: ServerMessage) {
    if (msg.type === 'error') {
      this.errorMsg = msg.message;
      this.emitHud(true);
      return;
    }

    if (msg.type === 'welcome') {
      this.playerId = msg.playerId;
      this.playerSlot = msg.slot;
      this.desiredRoom = msg.roomCode;
      this.desiredMode = msg.mode;
      this.desiredMapId = msg.mapId || this.desiredMapId;
      this.loadMap(this.desiredMapId, false);
      this.errorMsg = null;

      const me = msg.snapshot.players.find((p) => p.id === msg.playerId);
      if (me) {
        this.playerPos.set(me.x, me.y, me.z);
        this.yaw = me.yaw;
        this.pitch = me.pitch;
        const pCol = PLAYER_COLORS[me.slot % PLAYER_COLORS.length];
        this.localRig.hitFlashMat.color.setHex(pCol.num);
      }
      this.applySnapshot(msg.snapshot);
      this.emitHud(true);
      return;
    }

    if (msg.type === 'state') {
      this.applySnapshot(msg);
      return;
    }

    if (msg.type === 'shot') {
      const def = WEAPON_DEFS[msg.weaponId];
      const col = RARITY_CONFIG[msg.rarity].num;
      this.spawnTracer(
        msg.ox,
        msg.oy,
        msg.oz,
        msg.hitX,
        msg.hitY,
        msg.hitZ,
        msg.shooterId.startsWith('bot_') ? 0xff4d4d : col || def.tracerColor,
        msg.weaponId === 'railgun' ? 1.8 : 1.0,
      );
      this.spawnBurst(msg.hitX, msg.hitY, msg.hitZ, 0xffd18c, 4, 4.5);
      return;
    }

    if (msg.type === 'hit_confirm') {
      this.hitmarkerLife = 0.16;
      this.hitmarkerKilled = msg.killed;
      soundEngine.hit(msg.headshot, msg.killed);
      this.floatDmgs.push({
        x: msg.x + (Math.random() - 0.5) * 0.4,
        y: msg.y + 0.35,
        z: msg.z + (Math.random() - 0.5) * 0.4,
        text: msg.killed ? `${msg.damage}!` : `${msg.damage}`,
        color: msg.headshot ? '#f59e0b' : msg.killed ? '#4ade80' : '#f8fafc',
        life: 0.72,
        maxLife: 0.72,
        big: msg.headshot || msg.killed,
      });
      if (msg.killed) {
        this.spawnBurst(msg.x, msg.y, msg.z, 0xf59e0b, 14, 7.5);
        // Blitz Mag: instant magazine refill on kill!
        if ((this.upgrades.kill_reload || 0) > 0) {
          const curW = this.inventory[this.activeSlot];
          if (curW) {
            curW.ammo = curW.magSize;
            this.reloading = false;
            this.reloadTimer = 0;
            this.emitHud(true);
          }
        }
      }
      return;
    }

    if (msg.type === 'damaged') {
      soundEngine.damaged();
      this.damageFlashSeq += 1;
      this.screenShake = Math.min(0.28, this.screenShake + 0.12);
      this.emitHud(true);
      return;
    }

    if (msg.type === 'chest_opened') {
      const ch = this.chests.get(msg.chestId);
      if (ch) {
        const col = RARITY_CONFIG[msg.loot.rarity].num;
        this.spawnRing(ch.data.x, ch.data.y, ch.data.z, col, 5.2, 0.55);
        this.spawnBurst(ch.data.x, ch.data.y + 1.1, ch.data.z, col, 16, 7);
      }
      if (msg.playerId === this.playerId) {
        soundEngine.chestOpen(msg.loot.rarity);
        this.lootToastCounter += 1;
        this.lootToast = {
          id: this.lootToastCounter,
          playerName: msg.playerName,
          loot: msg.loot,
        };
        if (msg.loot.kind === 'weapon' && msg.loot.weaponId) {
          const inst = buildWeaponInstance(msg.loot.weaponId, msg.loot.rarity);
          // Apply mag upgrades
          const magStacks = this.upgrades.mag || 0;
          const extStacks = this.upgrades.extended_mag || 0;
          const magMult = 1 + magStacks * 0.25 + extStacks * 0.2;
          if (magMult > 1) {
            inst.magSize = Math.round(inst.magSize * magMult);
            inst.ammo = inst.magSize;
          }
          // Replace if same weapon type, or fill up to 5 slots
          const sameIdx = this.inventory.findIndex((w) => w.id === inst.id);
          if (sameIdx >= 0) {
            this.inventory[sameIdx] = inst;
            this.activeSlot = sameIdx;
          } else if (this.inventory.length < 5) {
            this.inventory.push(inst);
            this.activeSlot = this.inventory.length - 1;
          } else {
            this.inventory[this.activeSlot] = inst;
          }
          this.reloading = false;
          this.rebuildViewmodel();
        } else if (msg.loot.kind === 'upgrade' && msg.loot.upgradeId) {
          const uId = msg.loot.upgradeId;
          const uDef = UPGRADE_DEFS[uId];
          this.upgrades[uId] = Math.min(uDef.maxStacks, (this.upgrades[uId] || 0) + 1);
          if (uId === 'mag' || uId === 'extended_mag') {
            const mult = uId === 'mag' ? 1.25 : 1.2;
            this.inventory.forEach((w) => {
              w.magSize = Math.round(w.magSize * mult);
              w.ammo = w.magSize;
            });
          }
        }
        this.emitHud(true);
      }
      return;
    }

    if (msg.type === 'emote') {
      if (msg.playerId === this.playerId) {
        this.activeEmote = msg.emoteId;
        this.emoteUntilMs = msg.until;
      } else {
        const rp = this.remotePlayers.get(msg.playerId);
        if (rp) {
          const col = parseInt(EMOTE_MAP[msg.emoteId].color.slice(1), 16);
          this.spawnRing(rp.data.x, rp.data.y, rp.data.z, col, 3.2, 0.5);
        }
      }
    }
  }

  private applySnapshot(snap: RoomSnapshot) {
    if (snap.mapId && snap.mapId !== this.currentMapId) {
      this.loadMap(snap.mapId, false);
    }
    this.lastSnapshot = snap;

    // Update local stats from authoritative server
    const me = snap.players.find((p) => p.id === this.playerId);
    if (me) {
      const wasDead = !this.alive;
      this.hp = me.hp;
      this.maxHp = me.maxHp;
      this.shield = me.shield;
      this.maxShield = me.maxShield;
      this.armor = me.armor ?? 0;
      this.maxArmor = me.maxArmor ?? 100;
      this.armorDR = me.armorDR ?? 0;
      this.alive = me.alive;
      this.respawnTimer = me.respawnTimer;
      this.kills = me.kills;
      this.deaths = me.deaths;
      this.score = me.score;
      this.upgrades = me.upgrades || {};
      if (wasDead && me.alive) {
        this.playerPos.set(me.x, me.y, me.z);
        this.playerVel.set(0, 0, 0);
        const curW = this.inventory[this.activeSlot];
        if (curW) curW.ammo = curW.magSize;
      }
    }

    // Sync Remote Players (idempotent)
    const activePlayerIds = new Set<string>();
    for (const p of snap.players) {
      if (p.id === this.playerId) continue;
      activePlayerIds.add(p.id);
      let entry = this.remotePlayers.get(p.id);
      if (!entry) {
        const col = PLAYER_COLORS[p.slot % PLAYER_COLORS.length];
        const rig = createCharacterRig(col.num, col.visor, this.textures.shadowBlob, p.id, 'player');
        rig.group.position.set(p.x, p.y, p.z);
        this.scene.add(rig.group);
        entry = {
          data: p,
          rig,
          targetPos: new THREE.Vector3(p.x, p.y, p.z),
          targetYaw: p.yaw,
          targetPitch: p.pitch,
        };
        this.remotePlayers.set(p.id, entry);
      } else {
        entry.data = p;
        entry.targetPos.set(p.x, p.y, p.z);
        entry.targetYaw = p.yaw;
        entry.targetPitch = p.pitch;
      }
      entry.rig.group.visible = p.alive;
    }
    for (const [id, entry] of this.remotePlayers.entries()) {
      if (!activePlayerIds.has(id)) {
        this.scene.remove(entry.rig.group);
        this.remotePlayers.delete(id);
      }
    }

    // Sync Bots (idempotent)
    const activeBotIds = new Set<string>();
    for (const b of snap.bots) {
      activeBotIds.add(b.id);
      let entry = this.bots.get(b.id);
      if (!entry) {
        const rig =
          b.kind === 'drone'
            ? createDroneRig(b.id)
            : createCharacterRig(0x991b1b, 0xff4444, this.textures.shadowBlob, b.id, 'bot');
        rig.group.position.set(b.x, b.y, b.z);
        this.scene.add(rig.group);
        entry = {
          data: b,
          rig,
          kind: b.kind,
          targetPos: new THREE.Vector3(b.x, b.y, b.z),
          targetYaw: b.yaw,
        };
        this.bots.set(b.id, entry);
      } else {
        entry.data = b;
        entry.targetPos.set(b.x, b.y, b.z);
        entry.targetYaw = b.yaw;
      }
      entry.rig.group.visible = b.alive;
    }
    for (const [id, entry] of this.bots.entries()) {
      if (!activeBotIds.has(id)) {
        this.scene.remove(entry.rig.group);
        this.bots.delete(id);
      }
    }

    // Sync Chests (remove stale chests from previous map if needed)
    const activeChestIds = new Set<string>();
    for (const c of snap.chests) {
      activeChestIds.add(c.id);
      let entry = this.chests.get(c.id);
      if (!entry) {
        const visual = createLootChestModel(c.previewRarity, this.textures.shadowBlob);
        visual.group.position.set(c.x, c.y, c.z);
        visual.group.rotation.y = c.rotY;
        this.scene.add(visual.group);
        entry = { data: c, visual };
        this.chests.set(c.id, entry);
      } else {
        entry.data = c;
      }
      const rCol = RARITY_CONFIG[c.previewRarity].num;
      entry.visual.trimMat.color.setHex(rCol);
      entry.visual.trimMat.emissive.setHex(rCol);
      entry.visual.coreMat.color.setHex(rCol);
      entry.visual.coreMat.emissive.setHex(rCol);
      entry.visual.beaconMat.color.setHex(rCol);
    }
    for (const [id, entry] of this.chests.entries()) {
      if (!activeChestIds.has(id)) {
        this.scene.remove(entry.visual.group);
        this.chests.delete(id);
      }
    }

    // Rebuild fast hitbox list
    this.dynamicHitboxes.length = 0;
    for (const b of this.bots.values()) {
      if (!b.data.alive) continue;
      if (b.kind === 'drone') {
        this.dynamicHitboxes.push((b.rig as DroneRig).hitboxMesh);
      } else {
        const cr = b.rig as CharacterRig;
        this.dynamicHitboxes.push(cr.hitboxMesh, cr.headHitboxMesh);
      }
    }
    if (snap.mode === 'ffa') {
      for (const rp of this.remotePlayers.values()) {
        if (!rp.data.alive) continue;
        this.dynamicHitboxes.push(rp.rig.hitboxMesh, rp.rig.headHitboxMesh);
      }
    }
  }

  // ---- Combat & Interaction ----

  private getEffectiveFireInterval(w: WeaponInstance): number {
    const def = WEAPON_DEFS[w.id];
    const rateStacks = this.upgrades.firerate || 0;
    const triggerStacks = this.upgrades.auto_trigger || 0;
    const moveCdStacks = def.category === 'movement' ? this.upgrades.move_cooldown || 0 : 0;
    return w.fireInterval / (1 + rateStacks * 0.16 + triggerStacks * 0.1 + moveCdStacks * 0.22);
  }

  private getEffectiveDamage(w: WeaponInstance): number {
    const def = WEAPON_DEFS[w.id];
    const dmgStacks = this.upgrades.damage || 0;
    const hvStacks = this.upgrades.high_vel || 0;
    const heavyBonus = def.baseDamage >= 45 || def.splashRadius > 0 ? (this.upgrades.chain_dmg || 0) * 0.12 : 0;
    return Math.round(w.damage * (1 + dmgStacks * 0.2 + hvStacks * 0.08 + heavyBonus));
  }

  private getReloadDuration(w: WeaponInstance): number {
    const magStacks = this.upgrades.mag || 0;
    const reloadStacks = this.upgrades.reload || 0;
    const qhStacks = this.upgrades.quick_hands || 0;
    return w.reloadTime / (1 + magStacks * 0.12 + reloadStacks * 0.22 + qhStacks * 0.18);
  }

  private startReload() {
    const w = this.inventory[this.activeSlot];
    if (!w || this.reloading || w.ammo >= w.magSize) return;
    this.reloading = true;
    this.reloadTimer = this.getReloadDuration(w);
    soundEngine.reload();
    this.emitHud(true);
  }

  private findNearbyChest(): NetChest | null {
    let best: NetChest | null = null;
    let bestDist = 4.2 + (this.upgrades.magnet || 0) * 2.0;
    for (const entry of this.chests.values()) {
      if (!entry.data.ready) continue;
      const d = Math.hypot(entry.data.x - this.playerPos.x, entry.data.z - this.playerPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = entry.data;
      }
    }
    return best;
  }

  private tryOpenChest() {
    if (!this.alive || this.phase !== 'playing') return;
    const ch = this.findNearbyChest();
    if (!ch) return;
    this.send({ type: 'open_chest', chestId: ch.id });
  }

  private fireWeapon() {
    const w = this.inventory[this.activeSlot];
    if (!w || this.reloading || !this.alive || this.fireCooldown > 0) return;
    if (w.ammo <= 0) {
      this.startReload();
      return;
    }

    // Cancel emote immediately when firing
    if (this.activeEmote) {
      this.activeEmote = null;
      this.emoteUntilMs = 0;
    }

    const def = WEAPON_DEFS[w.id];
    const isFirstShot = w.ammo === w.magSize;
    // Smart Feed: chance not to consume ammo
    const refundChance = Math.min(0.65, (this.upgrades.ammo_refund || 0) * 0.2);
    if (refundChance <= 0 || Math.random() >= refundChance) {
      w.ammo -= 1;
    }

    const steadyStacks = this.upgrades.steady || 0;
    const hvStacks = this.upgrades.high_vel || 0;
    const tightStacks = this.upgrades.tight_spread || 0;
    const noBloomStacks = this.upgrades.no_bloom || 0;
    const stabilityMult = Math.max(0.22, 1 - steadyStacks * 0.25 - hvStacks * 0.1);
    const spreadMult = Math.max(0.2, 1 - tightStacks * 0.2 - steadyStacks * 0.15);
    const bloomMult = Math.max(0.15, 1 - noBloomStacks * 0.3);

    this.fireCooldown = this.getEffectiveFireInterval(w);
    this.recoilPitch += def.recoilKick * stabilityMult;
    this.recoilZ = Math.min(0.16, this.recoilZ + def.recoilKick * 2.2 * stabilityMult);
    this.spreadBloom = Math.min(0.055, this.spreadBloom + 0.011 * stabilityMult * bloomMult);
    this.muzzleLife = 0.06;
    this.screenShake = Math.min(0.2, this.screenShake + def.recoilKick * 0.65 * stabilityMult);

    soundEngine.shoot(w.id);

    // World origin for muzzle tracer
    this.muzzleSprite.getWorldPosition(_v1);
    const camPos = this.camera.position;
    const baseDmg = this.getEffectiveDamage(w);
    const firstShotMult = isFirstShot ? 1 + (this.upgrades.first_shot || 0) * 0.35 : 1;
    const splashStacks = this.upgrades.explosive || 0;
    const blastAreaMult = 1 + (this.upgrades.blast_radius || 0) * 0.25;
    const splashRadius = (def.splashRadius + (splashStacks > 0 ? 2.4 + splashStacks * 1.1 : 0)) * blastAreaMult;
    const pierceStacks =
      (this.upgrades.pierce || 0) +
      (w.id === 'railgun' || w.id === 'crossbow' || w.id === 'harpoon' || w.id === 'heavy_sniper' ? 1 : 0);
    const twinBonus = Math.random() < Math.min(0.6, (this.upgrades.twin_barrel || 0) * 0.12) ? 1 : 0;
    const extraProjectiles = (this.upgrades.multishot || 0) + twinBonus;
    const totalPellets = def.category === 'movement' ? 1 : def.pellets + extraProjectiles;
    const headMult = 1.45 + (this.upgrades.headshot || 0) * 0.25;
    const critChance = Math.min(0.65, (this.upgrades.crit_chance || 0) * 0.1);
    const critMult = 1.5 + (this.upgrades.crit_dmg || 0) * 0.3;
    const rangeTotal = def.range * (1 + (this.upgrades.range_boost || 0) * 0.2);
    const spreadTotal =
      (def.spread * spreadMult + this.spreadBloom) +
      (extraProjectiles > 0 && def.pellets === 1 ? 0.014 : 0);

    // Dedicated Movement Item Impulse / Grapple / Blink / Bounce / Jet Execution!
    if (def.category === 'movement' && def.movementKind) {
      const mPower = (def.movementPower || 20) * (1 + (this.upgrades.move_cooldown || 0) * 0.12);
      _euler.set(this.pitch, this.yaw, 0, 'YXZ');
      _fwd.set(0, 0, -1).applyEuler(_euler).normalize();
      this.raycaster.set(camPos, _fwd);
      this.raycaster.far = rangeTotal;
      const staticHits = this.raycaster.intersectObjects(this.shootableStatics, false);
      const hitDist = staticHits.length > 0 ? staticHits[0].distance : Math.min(28, rangeTotal);
      const hx = camPos.x + _fwd.x * hitDist;
      const hy = camPos.y + _fwd.y * hitDist;
      const hz = camPos.z + _fwd.z * hitDist;

      if (def.movementKind === 'grapple') {
        this.playerVel.x = _fwd.x * mPower;
        this.playerVel.y = Math.max(8.5, _fwd.y * mPower * 0.85 + 6.5);
        this.playerVel.z = _fwd.z * mPower;
        this.onGround = false;
        this.spawnRing(hx, hy, hz, def.tracerColor, 2.8, 0.45);
      } else if (def.movementKind === 'jet') {
        this.playerVel.x += _fwd.x * (mPower * 0.65);
        this.playerVel.y = Math.min(22, Math.max(this.playerVel.y + 7.5, mPower * 0.82));
        this.playerVel.z += _fwd.z * (mPower * 0.65);
        this.onGround = false;
        this.spawnRing(this.playerPos.x, this.playerPos.y, this.playerPos.z, def.tracerColor, 3.4, 0.35);
      } else if (def.movementKind === 'bounce') {
        this.playerVel.y = Math.max(18, mPower);
        this.playerVel.x += _fwd.x * 8.5;
        this.playerVel.z += _fwd.z * 8.5;
        this.onGround = false;
        this.spawnRing(this.playerPos.x, this.playerPos.y, this.playerPos.z, def.tracerColor, 4.6, 0.5);
      } else if (def.movementKind === 'blink') {
        const blinkDist = Math.min(hitDist - 1.2, mPower);
        if (blinkDist > 1.0) {
          this.playerPos.x += _fwd.x * blinkDist;
          this.playerPos.z += _fwd.z * blinkDist;
          this.playerPos.y = Math.max(this.playerPos.y, resolvePlayerCollisionsForMap(this.currentMapId, this.playerPos));
        }
        this.playerVel.x = _fwd.x * 12;
        this.playerVel.z = _fwd.z * 12;
        this.spawnRing(this.playerPos.x, this.playerPos.y, this.playerPos.z, def.tracerColor, 3.8, 0.4);
      } else if (def.movementKind === 'impulse' || def.movementKind === 'repulsor') {
        // Launch player opposite their aim direction (classic rocket-jump!)
        this.playerVel.x = -_fwd.x * (mPower * 0.92);
        this.playerVel.y = Math.max(10.5, -_fwd.y * mPower + 6.5);
        this.playerVel.z = -_fwd.z * (mPower * 0.92);
        this.onGround = false;
        this.spawnRing(hx, hy, hz, def.tracerColor, splashRadius * 1.1, 0.42);
      }

      this.spawnTracer(_v1.x, _v1.y, _v1.z, hx, hy, hz, def.tracerColor, 1.6);
      this.spawnBurst(hx, hy, hz, def.tracerColor, 10, 8);
      this.send({
        type: 'shoot',
        weaponId: w.id,
        ox: _v1.x,
        oy: _v1.y,
        oz: _v1.z,
        dx: _fwd.x,
        dy: _fwd.y,
        dz: _fwd.z,
        hitX: hx,
        hitY: hy,
        hitZ: hz,
        damage: baseDmg,
        splashRadius,
      });

      if (w.ammo <= 0) this.startReload();
      this.emitHud(true);
      return;
    }

    for (let p = 0; p < totalPellets; p++) {
      _euler.set(
        this.pitch + (Math.random() - 0.5) * spreadTotal,
        this.yaw + (Math.random() - 0.5) * spreadTotal,
        0,
        'YXZ',
      );
      _fwd.set(0, 0, -1).applyEuler(_euler).normalize();
      this.raycaster.set(camPos, _fwd);
      this.raycaster.far = rangeTotal;

      // Intersect statics & dynamics
      const staticHits = this.raycaster.intersectObjects(this.shootableStatics, false);
      const maxDist = staticHits.length > 0 ? staticHits[0].distance : rangeTotal;
      const dynHits = this.raycaster.intersectObjects(this.dynamicHitboxes, false);

      let hitPointX = camPos.x + _fwd.x * maxDist;
      let hitPointY = camPos.y + _fwd.y * maxDist;
      let hitPointZ = camPos.z + _fwd.z * maxDist;

      let sentHit = false;
      let pierced = 0;
      const seenIds = new Set<string>();

      for (let h = 0; h < dynHits.length; h++) {
        const hit = dynHits[h];
        if (hit.distance > maxDist) break;
        const { entityId, entityKind, headshot } = hit.object.userData as {
          entityId: string;
          entityKind: 'player' | 'bot';
          headshot: boolean;
        };
        if (seenIds.has(entityId)) continue;
        seenIds.add(entityId);

        hitPointX = hit.point.x;
        hitPointY = hit.point.y;
        hitPointZ = hit.point.z;

        let dmgMult = firstShotMult;
        if (headshot) dmgMult *= headMult;
        if (critChance > 0 && Math.random() < critChance) dmgMult *= critMult;
        if (entityKind === 'bot') dmgMult *= 1 + (this.upgrades.armor_shred || 0) * 0.15;
        if (hit.distance < 15) dmgMult *= 1 + (this.upgrades.close_quarters || 0) * 0.2;
        if (hit.distance > 25) dmgMult *= 1 + (this.upgrades.longshot || 0) * 0.22;

        // Executioner: bonus damage to low-HP enemies (<40%)
        const execStacks = this.upgrades.executioner || 0;
        if (execStacks > 0) {
          const targetHpRatio =
            entityKind === 'bot'
              ? (this.bots.get(entityId)?.data.hp ?? 1) / Math.max(1, this.bots.get(entityId)?.data.maxHp ?? 1)
              : (this.remotePlayers.get(entityId)?.data.hp ?? 1) / Math.max(1, this.remotePlayers.get(entityId)?.data.maxHp ?? 1);
          if (targetHpRatio < 0.4) dmgMult *= 1 + execStacks * 0.25;
        }

        const finalDmg = Math.round(baseDmg * dmgMult);
        this.send({
          type: 'shoot',
          weaponId: w.id,
          ox: _v1.x,
          oy: _v1.y,
          oz: _v1.z,
          dx: _fwd.x,
          dy: _fwd.y,
          dz: _fwd.z,
          hitTargetId: entityId,
          hitKind: entityKind,
          hitX: hitPointX,
          hitY: hitPointY,
          hitZ: hitPointZ,
          headshot,
          damage: finalDmg,
          splashRadius: p === 0 ? splashRadius : 0,
        });
        sentHit = true;
        this.spawnBurst(hitPointX, hitPointY, hitPointZ, headshot ? 0xf59e0b : 0xff7043, 6, 6);

        pierced++;
        if (pierced > pierceStacks) break;
      }

      if (!sentHit) {
        this.send({
          type: 'shoot',
          weaponId: w.id,
          ox: _v1.x,
          oy: _v1.y,
          oz: _v1.z,
          dx: _fwd.x,
          dy: _fwd.y,
          dz: _fwd.z,
          hitX: hitPointX,
          hitY: hitPointY,
          hitZ: hitPointZ,
          damage: Math.round(baseDmg * firstShotMult),
          splashRadius: p === 0 ? splashRadius : 0,
        });
        this.spawnBurst(hitPointX, hitPointY, hitPointZ, 0xe8d0a8, 4, 4.2);
      }

      this.spawnTracer(
        _v1.x,
        _v1.y,
        _v1.z,
        hitPointX,
        hitPointY,
        hitPointZ,
        def.tracerColor || RARITY_CONFIG[w.rarity].num,
        w.id === 'railgun' || w.id === 'heavy_sniper' || w.id === 'laser_rifle' ? 2.1 : 1.0,
      );

      if (splashRadius > 0.5 && p === 0) {
        soundEngine.explosion();
        this.spawnRing(hitPointX, hitPointY, hitPointZ, def.tracerColor || 0xf97316, splashRadius * 1.35, 0.45);
        this.spawnBurst(hitPointX, hitPointY, hitPointZ, def.tracerColor || 0xf97316, 16, 10);
      }
    }

    if (w.ammo <= 0) {
      this.startReload();
    }
    this.emitHud(true);
  }

  // ---- Input Binding ----

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.resizeHudCanvas();
  };

  private resizeHudCanvas() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.hudCanvas.width = Math.floor(w * dpr);
    this.hudCanvas.height = Math.floor(h * dpr);
    this.hudCanvas.style.width = `${w}px`;
    this.hudCanvas.style.height = `${h}px`;
    this.hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    if (!this.pointerLocked && this.phase === 'playing') {
      this.firing = false;
    }
    this.emitHud(true);
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;
    if (e.code === 'Space' || e.code === 'Tab') e.preventDefault();
    const isRepeat = this.keys.has(e.code);
    this.keys.add(e.code);

    if (this.phase !== 'playing') return;

    if (e.code === 'Space' && !isRepeat && !this.onGround && this.alive && this.airJumpsRemaining > 0) {
      const jumpMult = 1 + (this.upgrades.jump_boost || 0) * 0.18;
      this.playerVel.y = 8.4 * jumpMult;
      this.airJumpsRemaining -= 1;
      this.spawnRing(this.playerPos.x, this.playerPos.y, this.playerPos.z, 0x38bdf8, 2.2, 0.3);
    }

    if (e.code === 'KeyR') this.startReload();
    else if (e.code === 'KeyE') this.tryOpenChest();
    else if (e.code === 'KeyQ' || e.code === 'Tab') {
      if (this.inventory.length > 1) {
        this.switchSlot((this.activeSlot + 1) % this.inventory.length);
      }
    } else if (e.code === 'Digit1') this.triggerEmote('wave');
    else if (e.code === 'Digit2') this.triggerEmote('salute');
    else if (e.code === 'Digit3') this.triggerEmote('dance');
    else if (e.code === 'Digit4') this.triggerEmote('flex');
    else if (e.code === 'Digit5') this.triggerEmote('gg');
    else if (e.code === 'Digit6') this.triggerEmote('taunt');
    else if (e.code === 'Escape') {
      if (this.pointerLocked) document.exitPointerLock();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;
    const sens = 0.0022;
    if (this.pointerLocked) {
      this.yaw -= e.movementX * sens;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * sens, -1.32, 1.32);
    } else if (this.draggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.yaw -= dx * sens * 1.4;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens * 1.4, -1.32, 1.32);
    }
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;
    if ((e.target as HTMLElement) !== this.renderer.domElement) return;
    soundEngine.unlock();
    if (e.button === 0) {
      this.firing = true;
      if (!this.pointerLocked) {
        this.requestPointerLock();
        this.draggingLook = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
      this.fireWeapon();
    } else if (e.button === 2) {
      this.draggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  };

  private onMouseUp = () => {
    this.firing = false;
    this.draggingLook = false;
  };

  private onWheel = (e: WheelEvent) => {
    if (this.phase !== 'playing' || this.inventory.length <= 1) return;
    const dir = e.deltaY > 0 ? 1 : -1;
    const next = (this.activeSlot + dir + this.inventory.length) % this.inventory.length;
    this.switchSlot(next);
  };

  private onContextMenu = (e: MouseEvent) => {
    if (this.phase === 'playing') e.preventDefault();
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
  };

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
  }

  // ---- Main Simulation & Render Loop ----

  private scheduleNextFrame() {
    if (this.destroyed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.destroyed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(() => this.loop(), 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(() => this.loop());
    }
  }

  private loop() {
    if (this.destroyed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsedTime += dt;

    // FPS tracking
    this.fpsAccum += dt;
    this.fpsFrames += 1;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    this.updateAmbientScene(dt);
    this.updateLocalPlayer(dt, now);
    this.updateEntities(dt);
    this.updateFx(dt);

    this.renderer.render(this.scene, this.camera);
    this.drawHudCanvas(dt);

    if (now - this.lastHudEmit > 90) {
      this.emitHud(false);
    }

    this.scheduleNextFrame();
  }

  private updateAmbientScene(dt: number) {
    // Rotate watchtower radar dishes
    for (let i = 0; i < this.radarDishes.length; i++) {
      this.radarDishes[i].rotation.y += dt * (0.65 + (i % 2) * 0.25);
    }
    // Gentle desert dust drift
    this.dustPoints.rotation.y += dt * 0.015;

    // Animate RNG loot chests (hinged lid, floating crystal, beacon)
    for (const { data, visual } of this.chests.values()) {
      const targetOpen = data.ready ? 0 : 1;
      visual.openProgress = THREE.MathUtils.damp(visual.openProgress, targetOpen, 7, dt);
      visual.lidPivot.rotation.x = -visual.openProgress * 1.45;
      visual.beacon.visible = data.ready;
      visual.holoOrb.visible = data.ready;
      if (data.ready) {
        visual.holoOrb.rotation.y += dt * 1.8;
        visual.holoOrb.position.y = 1.55 + Math.sin(this.elapsedTime * 2.8 + data.x) * 0.16;
        visual.beaconMat.opacity = 0.11 + Math.sin(this.elapsedTime * 2.5 + data.z) * 0.04;
      }
    }
  }

  private updateLocalPlayer(dt: number, nowPerf: number) {
    const nowMs = Date.now();
    if (this.activeEmote && nowMs >= this.emoteUntilMs) {
      this.activeEmote = null;
    }

    if (this.phase === 'lobby') {
      // Majestic sunlit orbit camera over Iron Mesa outpost
      const a = this.elapsedTime * 0.16;
      this.camera.position.set(Math.cos(a) * 34, 15.5 + Math.sin(a * 0.7) * 2.2, Math.sin(a) * 34);
      this.camera.lookAt(0, 2.2, 0);
      this.weaponPivot.visible = false;
      this.localRig.group.visible = false;
      return;
    }

    // Arrow key camera fallback
    const turnSpeed = 2.0;
    if (this.keys.has('ArrowLeft')) this.yaw += turnSpeed * dt;
    if (this.keys.has('ArrowRight')) this.yaw -= turnSpeed * dt;
    if (this.keys.has('ArrowUp')) this.pitch = THREE.MathUtils.clamp(this.pitch + turnSpeed * 0.8 * dt, -1.3, 1.3);
    if (this.keys.has('ArrowDown')) this.pitch = THREE.MathUtils.clamp(this.pitch - turnSpeed * 0.8 * dt, -1.3, 1.3);

    // Movement input
    let ix = 0;
    let iz = 0;
    if (this.alive) {
      if (this.keys.has('KeyW')) iz += 1;
      if (this.keys.has('KeyS')) iz -= 1;
      if (this.keys.has('KeyA')) ix -= 1;
      if (this.keys.has('KeyD')) ix += 1;
    }

    const moving = ix !== 0 || iz !== 0;
    if (moving && this.activeEmote && nowMs > this.emoteUntilMs - EMOTE_MAP[this.activeEmote].duration * 1000 + 350) {
      // Allow moving to smoothly break out of emote!
      this.activeEmote = null;
      this.emoteUntilMs = 0;
    }

    // Weapon cooldown & reload
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.spreadBloom = THREE.MathUtils.damp(this.spreadBloom, 0, 8, dt);
    this.recoilPitch = THREE.MathUtils.damp(this.recoilPitch, 0, 12, dt);
    this.recoilZ = THREE.MathUtils.damp(this.recoilZ, 0, 14, dt);
    this.screenShake = THREE.MathUtils.damp(this.screenShake, 0, 12, dt);

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const w = this.inventory[this.activeSlot];
        if (w) w.ammo = w.magSize;
        this.reloading = false;
        this.emitHud(true);
      }
    } else if (this.firing && this.alive) {
      const w = this.inventory[this.activeSlot];
      if (w && WEAPON_DEFS[w.id].auto && this.fireCooldown <= 0) {
        this.fireWeapon();
      }
    }

    // Compute world velocity
    const speedStacks = this.upgrades.speed || 0;
    const slingStacks = this.upgrades.quick_swap || 0;
    const sprintStacks = this.upgrades.sprint_boost || 0;
    const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const baseSpeed = sprinting ? 13.8 * (1 + sprintStacks * 0.15) : 9.8;
    const moveSpeed = baseSpeed * (1 + speedStacks * 0.12 + slingStacks * 0.12);

    _fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    _v1.set(0, 0, 0);
    if (moving) {
      _v1.addScaledVector(_fwd, iz).addScaledVector(_right, ix).normalize().multiplyScalar(moveSpeed);
    }

    const airCtrlMult = 1 + (this.upgrades.air_control || 0) * 0.4;
    const accel = this.onGround ? 14 : 6 * airCtrlMult;
    this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, _v1.x, accel, dt);
    this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, _v1.z, accel, dt);

    // Jump & gravity (with Spring Servos, Feather Frame, and Air Thruster double jump!)
    const jumpMult = 1 + (this.upgrades.jump_boost || 0) * 0.18;
    const gravMult = Math.max(0.45, 1 - (this.upgrades.low_grav || 0) * 0.15);
    if (this.keys.has('Space') && this.onGround && this.alive) {
      this.playerVel.y = 8.4 * jumpMult;
      this.onGround = false;
    }
    this.playerVel.y -= 22.0 * gravMult * dt;

    this.playerPos.x += this.playerVel.x * dt;
    this.playerPos.z += this.playerVel.z * dt;
    this.playerPos.y += this.playerVel.y * dt;

    const floorY = resolvePlayerCollisionsForMap(this.currentMapId, this.playerPos);
    if (this.playerPos.y <= floorY) {
      this.playerPos.y = floorY;
      this.playerVel.y = 0;
      this.onGround = true;
      this.airJumpsRemaining = this.upgrades.double_jump || 0;
    }

    // Blend between 1st-person and 3rd-person emote camera!
    const targetEmoteCam = this.activeEmote ? 1 : 0;
    this.emoteCamBlend = THREE.MathUtils.damp(this.emoteCamBlend, targetEmoteCam, 8, dt);

    const speedHoriz = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (speedHoriz > 0.4 && this.onGround) {
      this.walkBob += dt * (speedHoriz * 1.15);
    }

    if (this.emoteCamBlend > 0.15) {
      this.weaponPivot.visible = false;
      this.localRig.group.visible = true;
      this.localRig.group.position.copy(this.playerPos);
      this.localRig.group.rotation.y = this.yaw + Math.PI;
      animateCharacterRig(this.localRig, dt, speedHoriz, this.pitch, this.activeEmote, this.elapsedTime);

      // Dramatic front-3/4 orbit so you see your own emote animation clearly!
      const orbAngle = this.yaw + Math.PI + Math.sin(this.elapsedTime * 0.8) * 0.35;
      _v2.set(
        this.playerPos.x + Math.sin(orbAngle) * 4.4,
        this.playerPos.y + 2.15,
        this.playerPos.z + Math.cos(orbAngle) * 4.4,
      );
      _v3.set(this.playerPos.x, this.playerPos.y + 1.32, this.playerPos.z);
      this.camera.position.lerp(_v2, Math.min(1, dt * 8));
      this.camera.lookAt(_v3);
    } else {
      this.weaponPivot.visible = this.alive;
      this.localRig.group.visible = false;

      const shakeX = (Math.random() - 0.5) * this.screenShake * 0.35;
      const shakeY = (Math.random() - 0.5) * this.screenShake * 0.35;
      this.camera.position.set(
        this.playerPos.x + shakeX,
        this.playerPos.y + PLAYER_EYE_HEIGHT + Math.sin(this.walkBob) * 0.032 + shakeY,
        this.playerPos.z,
      );
      _euler.set(this.pitch + this.recoilPitch, this.yaw, 0, 'YXZ');
      _quat.setFromEuler(_euler);
      this.camera.quaternion.copy(_quat);

      // Dynamic viewmodel sway, recoil, and reload drop
      const swayX = Math.cos(this.walkBob * 0.5) * 0.012 * Math.min(1, speedHoriz / 8);
      const swayY = Math.abs(Math.sin(this.walkBob * 0.5)) * 0.012 * Math.min(1, speedHoriz / 8);
      const reloadDrop = this.reloading ? -0.22 : 0;
      const reloadTilt = this.reloading ? -0.58 : 0;
      this.viewAnchor.position.set(0.32 + swayX, -0.27 - swayY + reloadDrop, -0.46 + this.recoilZ);
      this.viewAnchor.rotation.set(this.recoilPitch * 2.2 + reloadTilt, 0, this.reloading ? 0.25 : 0);
    }

    // Muzzle flash decay
    if (this.muzzleLife > 0) {
      this.muzzleLife -= dt;
      this.muzzleLight.intensity = 6.5;
      this.muzzleSprite.material.opacity = 0.92;
      this.muzzleSprite.material.rotation = Math.random() * Math.PI * 2;
    } else {
      this.muzzleLight.intensity = 0;
      this.muzzleSprite.material.opacity = 0;
    }

    // Send position update to server at ~20Hz
    if (nowPerf - this.lastMoveSent >= 48) {
      this.lastMoveSent = nowPerf;
      const curW = this.inventory[this.activeSlot] || buildWeaponInstance('carbine', 'common');
      this.send({
        type: 'move',
        x: this.playerPos.x,
        y: this.playerPos.y,
        z: this.playerPos.z,
        yaw: this.yaw,
        pitch: this.pitch,
        vx: this.playerVel.x,
        vz: this.playerVel.z,
        weaponId: curW.id,
        weaponRarity: curW.rarity,
      });
    }
  }

  private updateEntities(dt: number) {
    // Interpolate Remote Players smoothly
    for (const entry of this.remotePlayers.values()) {
      if (!entry.data.alive) continue;
      entry.rig.group.position.lerp(entry.targetPos, 1 - Math.exp(-14 * dt));
      entry.rig.group.rotation.y = entry.targetYaw + Math.PI;
      const spd = Math.hypot(entry.data.vx, entry.data.vz);
      animateCharacterRig(
        entry.rig,
        dt,
        spd,
        entry.targetPitch,
        entry.data.activeEmote,
        this.elapsedTime,
      );
    }

    // Interpolate Bots & Drones
    for (const entry of this.bots.values()) {
      if (!entry.data.alive) continue;
      entry.rig.group.position.lerp(entry.targetPos, 1 - Math.exp(-12 * dt));
      entry.rig.group.rotation.y = entry.targetYaw;
      if (entry.kind === 'drone') {
        (entry.rig as DroneRig).ringMesh.rotation.z += dt * 3.8;
      } else {
        animateCharacterRig(entry.rig as CharacterRig, dt, 4.2, 0, null, this.elapsedTime);
      }
    }
  }

  private updateFx(dt: number) {
    this.hitmarkerLife = Math.max(0, this.hitmarkerLife - dt);

    for (const t of this.tracers) {
      if (t.life > 0) {
        t.life -= dt;
        t.mat.opacity = Math.max(0, t.life / t.maxLife) * 0.9;
        if (t.life <= 0) t.mesh.visible = false;
      }
    }
    for (const p of this.particles) {
      if (p.life > 0) {
        p.life -= dt;
        p.vy -= p.gravity * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mat.opacity = Math.max(0, p.life / p.maxLife);
        if (p.life <= 0) p.mesh.visible = false;
      }
    }
    for (const r of this.rings) {
      if (r.life > 0) {
        r.life -= dt;
        const progress = 1 - r.life / r.maxLife;
        r.mesh.scale.setScalar(0.5 + progress * r.maxScale);
        r.mat.opacity = Math.max(0, (1 - progress) * 0.8);
        if (r.life <= 0) r.mesh.visible = false;
      }
    }
    for (let i = this.floatDmgs.length - 1; i >= 0; i--) {
      const f = this.floatDmgs[i];
      f.life -= dt;
      f.y += dt * 1.45;
      if (f.life <= 0) this.floatDmgs.splice(i, 1);
    }
  }

  // Ultra-fast 2D canvas HUD overlay for nameplates, health bars, damage numbers, crosshair & hitmarker
  private drawHudCanvas(_dt: number) {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const ctx = this.hudCtx;
    ctx.clearRect(0, 0, w, h);

    if (this.phase !== 'playing') return;

    const projectToScreen = (x: number, y: number, z: number): { sx: number; sy: number; ok: boolean } => {
      _proj.set(x, y, z).project(this.camera);
      const ok = _proj.z >= -1 && _proj.z <= 1;
      return {
        sx: (_proj.x * 0.5 + 0.5) * w,
        sy: (-_proj.y * 0.5 + 0.5) * h,
        ok,
      };
    };

    // World-projected Remote Player Nameplates & Emote Bubbles
    ctx.textAlign = 'center';
    for (const entry of this.remotePlayers.values()) {
      if (!entry.data.alive) continue;
      const p = entry.rig.group.position;
      const pt = projectToScreen(p.x, p.y + 2.38, p.z);
      if (!pt.ok || pt.sx < -40 || pt.sx > w + 40 || pt.sy < -40 || pt.sy > h + 40) continue;

      // Health bar
      const bw = 48;
      ctx.fillStyle = 'rgba(10,14,20,0.78)';
      ctx.fillRect(pt.sx - bw / 2, pt.sy - 6, bw, 5);
      ctx.fillStyle = entry.data.colorHex;
      ctx.fillRect(pt.sx - bw / 2, pt.sy - 6, bw * Math.max(0, entry.data.hp / entry.data.maxHp), 5);

      // Name label
      ctx.font = '600 12px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(entry.data.name, pt.sx, pt.sy - 11);

      // Active Emote Callout Bubble
      if (entry.data.activeEmote) {
        const em = EMOTE_MAP[entry.data.activeEmote];
        ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = 'rgba(12,16,22,0.88)';
        const tw = ctx.measureText(em.label).width + 18;
        ctx.fillRect(pt.sx - tw / 2, pt.sy - 46, tw, 22);
        ctx.strokeStyle = em.color;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(pt.sx - tw / 2, pt.sy - 46, tw, 22);
        ctx.fillStyle = em.color;
        ctx.fillText(em.label, pt.sx, pt.sy - 31);
      }
    }

    // World-projected Bot health bars
    for (const entry of this.bots.values()) {
      if (!entry.data.alive) continue;
      if (entry.data.hp >= entry.data.maxHp) continue;
      const p = entry.rig.group.position;
      const yOff = entry.kind === 'drone' ? 1.15 : 2.15;
      const pt = projectToScreen(p.x, p.y + yOff, p.z);
      if (!pt.ok) continue;
      const bw = 38;
      ctx.fillStyle = 'rgba(10,14,20,0.75)';
      ctx.fillRect(pt.sx - bw / 2, pt.sy, bw, 4);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(pt.sx - bw / 2, pt.sy, bw * Math.max(0, entry.data.hp / entry.data.maxHp), 4);
    }

    // World-projected Floating Damage Numbers
    for (const f of this.floatDmgs) {
      const pt = projectToScreen(f.x, f.y, f.z);
      if (!pt.ok) continue;
      const alpha = Math.max(0, f.life / f.maxLife);
      ctx.globalAlpha = alpha;
      ctx.font = f.big ? '700 18px "JetBrains Mono", monospace' : '600 14px "JetBrains Mono", monospace';
      ctx.fillStyle = '#090b0f';
      ctx.fillText(f.text, pt.sx + 1, pt.sy + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, pt.sx, pt.sy);
      ctx.globalAlpha = 1;
    }

    // Compact Top-Center Tactical Compass (shows unopened RNG chests & teammates)
    const compW = 240;
    const compX = w * 0.5 - compW * 0.5;
    const compY = 20;
    ctx.fillStyle = 'rgba(13, 17, 23, 0.72)';
    ctx.fillRect(compX, compY, compW, 20);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.strokeRect(compX, compY, compW, 20);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.65)';
    ctx.fillRect(w * 0.5 - 1, compY, 2, 20);

    const plotCompassPip = (tx: number, tz: number, color: string, size: number, label?: string) => {
      const dx = tx - this.playerPos.x;
      const dz = tz - this.playerPos.z;
      const angleToTarget = Math.atan2(-dx, -dz);
      let delta = angleToTarget - this.yaw;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      if (Math.abs(delta) > Math.PI * 0.52) return;
      const px = w * 0.5 - (delta / (Math.PI * 0.52)) * (compW * 0.46);
      ctx.fillStyle = color;
      ctx.fillRect(px - size * 0.5, compY + 10 - size * 0.5, size, size);
      if (label) {
        ctx.font = '700 9px "JetBrains Mono", monospace';
        ctx.fillText(label, px, compY + 31);
      }
    };

    for (const { data } of this.chests.values()) {
      if (!data.ready) continue;
      plotCompassPip(data.x, data.z, RARITY_CONFIG[data.previewRarity].hex, 6);
    }
    for (const entry of this.remotePlayers.values()) {
      if (!entry.data.alive) continue;
      plotCompassPip(entry.data.x, entry.data.z, entry.data.colorHex, 7);
    }

    // Minimal Tactical Crosshair (hidden during 3rd-person emote orbit)
    if (this.emoteCamBlend < 0.35 && this.alive) {
      const cx = w * 0.5;
      const cy = h * 0.5;
      const gap = 5 + this.spreadBloom * 220;
      const len = 7;

      ctx.strokeStyle = 'rgba(248, 250, 252, 0.92)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - gap - len, cy);
      ctx.lineTo(cx - gap, cy);
      ctx.moveTo(cx + gap, cy);
      ctx.lineTo(cx + gap + len, cy);
      ctx.moveTo(cx, cy - gap - len);
      ctx.lineTo(cx, cy - gap);
      ctx.moveTo(cx, cy + gap);
      ctx.lineTo(cx, cy + gap + len);
      ctx.stroke();

      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(cx - 1.5, cy - 1.5, 3, 3);

      // Hitmarker ticks
      if (this.hitmarkerLife > 0) {
        const a = Math.min(1, this.hitmarkerLife / 0.14);
        ctx.strokeStyle = this.hitmarkerKilled ? `rgba(74, 222, 128, ${a})` : `rgba(245, 158, 11, ${a})`;
        ctx.lineWidth = 2.2;
        const hmIn = 6;
        const hmOut = 14;
        ctx.beginPath();
        ctx.moveTo(cx - hmOut, cy - hmOut);
        ctx.lineTo(cx - hmIn, cy - hmIn);
        ctx.moveTo(cx + hmOut, cy - hmOut);
        ctx.lineTo(cx + hmIn, cy - hmIn);
        ctx.moveTo(cx - hmOut, cy + hmOut);
        ctx.lineTo(cx - hmIn, cy + hmIn);
        ctx.moveTo(cx + hmOut, cy + hmOut);
        ctx.lineTo(cx + hmIn, cy + hmIn);
        ctx.stroke();
      }
    }
  }

  private emitHud(force: boolean) {
    const now = performance.now();
    if (!force && now - this.lastHudEmit < 85) return;
    this.lastHudEmit = now;

    const snap = this.lastSnapshot;
    const near = this.phase === 'playing' ? this.findNearbyChest() : null;
    const curW = this.inventory[this.activeSlot] || buildWeaponInstance('carbine', 'common');
    const maxReload = this.getReloadDuration(curW);

    this.onHudUpdate({
      phase: this.phase,
      connected: this.isOffline || Boolean(this.ws && this.ws.readyState === WebSocket.OPEN),
      offline: this.isOffline,
      roomCode: snap?.roomCode || this.desiredRoom,
      mode: snap?.mode || this.desiredMode,
      mapId: snap?.mapId || this.currentMapId,
      playerId: this.playerId,
      playerCount: snap?.players.length || 1,
      maxPlayers: MAX_PLAYERS_PER_ROOM,
      wave: snap?.wave || 1,
      timeRemaining: snap?.timeRemaining || 240,
      winner: snap?.winner || null,
      hp: this.hp,
      maxHp: this.maxHp,
      shield: this.shield,
      maxShield: this.maxShield,
      armor: this.armor,
      maxArmor: this.maxArmor,
      armorDR: this.armorDR,
      alive: this.alive,
      respawnTimer: this.respawnTimer,
      kills: this.kills,
      deaths: this.deaths,
      score: this.score,
      fps: this.currentFps,
      pointerLocked: this.pointerLocked,
      weapon: { ...curW },
      inventory: this.inventory.map((i) => ({ ...i })),
      activeSlot: this.activeSlot,
      reloading: this.reloading,
      reloadProgress: this.reloading ? Math.min(1, 1 - this.reloadTimer / Math.max(0.1, maxReload)) : 0,
      upgrades: { ...this.upgrades },
      nearbyChest: near ? { id: near.id, rarity: near.previewRarity } : null,
      activeEmote: this.activeEmote,
      feed: snap?.feed || [],
      scoreboard: (snap?.players || [])
        .map((p) => ({
          id: p.id,
          name: p.name,
          colorHex: p.colorHex,
          kills: p.kills,
          deaths: p.deaths,
          score: p.score,
        }))
        .sort((a, b) => b.score - a.score),
      lootToast: this.lootToast,
      damageFlashSeq: this.damageFlashSeq,
      errorMsg: this.errorMsg,
    });
  }

  public dispose() {
    this.destroyed = true;
    this.shouldStayConnected = false;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    clearTimeout(this.reconnectTimer);
    clearTimeout(this.wsFallbackTimer);
    this.stopLocalSim();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('wheel', this.onWheel);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
