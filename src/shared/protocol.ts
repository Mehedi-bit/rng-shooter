import type { MapId } from './maps.ts';
export {
  MAPS,
  MAP_LIST,
  getMapDef,
  groundHeightAtBoxes,
  raycastBoxes,
  type MapDefinition,
  type MapId,
  type MapTheme,
} from './maps.ts';

export type GameMode = 'coop' | 'ffa';

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export type WeaponId =
  | 'carbine'
  | 'shotgun'
  | 'smg'
  | 'railgun'
  | 'launcher'
  | 'pistol'
  | 'burst'
  | 'lmg'
  | 'sniper'
  | 'auto_shotgun'
  | 'plasma'
  | 'minigun'
  | 'crossbow'
  | 'flak';

export type UpgradeId =
  | 'damage'
  | 'firerate'
  | 'mag'
  | 'pierce'
  | 'vamp'
  | 'speed'
  | 'armor'
  | 'explosive'
  | 'plating'
  | 'fortify'
  | 'headshot'
  | 'reload'
  | 'steady'
  | 'vitality'
  | 'scavenger'
  | 'multishot';

export type EmoteId = 'wave' | 'salute' | 'dance' | 'flex' | 'gg' | 'taunt';

export interface RarityConfig {
  id: Rarity;
  label: string;
  hex: string;
  num: number;
  weight: number;
  damageMult: number;
  fireRateMult: number;
  magMult: number;
  tier: number;
}

export const RARITY_CONFIG: Record<Rarity, RarityConfig> = {
  common: {
    id: 'common',
    label: 'Common',
    hex: '#94a3b8',
    num: 0x94a3b8,
    weight: 44,
    damageMult: 1.0,
    fireRateMult: 1.0,
    magMult: 1.0,
    tier: 1,
  },
  rare: {
    id: 'rare',
    label: 'Rare',
    hex: '#38bdf8',
    num: 0x38bdf8,
    weight: 30,
    damageMult: 1.24,
    fireRateMult: 1.12,
    magMult: 1.2,
    tier: 2,
  },
  epic: {
    id: 'epic',
    label: 'Epic',
    hex: '#c084fc',
    num: 0xc084fc,
    weight: 18,
    damageMult: 1.52,
    fireRateMult: 1.25,
    magMult: 1.4,
    tier: 3,
  },
  legendary: {
    id: 'legendary',
    label: 'Legendary',
    hex: '#f59e0b',
    num: 0xf59e0b,
    weight: 8,
    damageMult: 1.88,
    fireRateMult: 1.38,
    magMult: 1.6,
    tier: 4,
  },
};

export interface WeaponDef {
  id: WeaponId;
  name: string;
  shortDesc: string;
  baseDamage: number;
  fireInterval: number; // seconds
  magSize: number;
  reloadTime: number;
  pellets: number;
  spread: number; // radians
  range: number;
  projectileSpeed: number;
  splashRadius: number;
  auto: boolean;
  recoilKick: number;
  tracerColor: number;
  accentHex: string;
}

export const WEAPON_DEFS: Record<WeaponId, WeaponDef> = {
  carbine: {
    id: 'carbine',
    name: 'Kestrel Carbine',
    shortDesc: 'Balanced tactical rifle',
    baseDamage: 24,
    fireInterval: 0.145,
    magSize: 28,
    reloadTime: 1.35,
    pellets: 1,
    spread: 0.012,
    range: 140,
    projectileSpeed: 210,
    splashRadius: 0,
    auto: true,
    recoilKick: 0.022,
    tracerColor: 0xffd27d,
    accentHex: '#e2b15d',
  },
  shotgun: {
    id: 'shotgun',
    name: 'Breacher Scatter',
    shortDesc: 'Heavy 8-pellet close blast',
    baseDamage: 14,
    fireInterval: 0.62,
    magSize: 8,
    reloadTime: 1.55,
    pellets: 8,
    spread: 0.088,
    range: 46,
    projectileSpeed: 160,
    splashRadius: 0,
    auto: false,
    recoilKick: 0.068,
    tracerColor: 0xffa04a,
    accentHex: '#ea580c',
  },
  smg: {
    id: 'smg',
    name: 'Viper PDW',
    shortDesc: 'Rapid close-quarters shredder',
    baseDamage: 14,
    fireInterval: 0.072,
    magSize: 42,
    reloadTime: 1.15,
    pellets: 1,
    spread: 0.032,
    range: 92,
    projectileSpeed: 185,
    splashRadius: 0,
    auto: true,
    recoilKick: 0.014,
    tracerColor: 0x7dd3fc,
    accentHex: '#38bdf8',
  },
  railgun: {
    id: 'railgun',
    name: 'Helios Rail Lance',
    shortDesc: 'High-velocity piercing slug',
    baseDamage: 88,
    fireInterval: 0.78,
    magSize: 6,
    reloadTime: 1.65,
    pellets: 1,
    spread: 0.002,
    range: 190,
    projectileSpeed: 320,
    splashRadius: 0,
    auto: false,
    recoilKick: 0.055,
    tracerColor: 0x67e8f9,
    accentHex: '#22d3ee',
  },
  launcher: {
    id: 'launcher',
    name: 'Cinder Mortar',
    shortDesc: 'Rotary explosive shell drum',
    baseDamage: 74,
    fireInterval: 0.72,
    magSize: 6,
    reloadTime: 1.8,
    pellets: 1,
    spread: 0.016,
    range: 110,
    projectileSpeed: 68,
    splashRadius: 6.2,
    auto: false,
    recoilKick: 0.06,
    tracerColor: 0xfb923c,
    accentHex: '#f97316',
  },
  pistol: {
    id: 'pistol',
    name: 'Sidewinder .45',
    shortDesc: 'Crisp high-caliber sidearm',
    baseDamage: 32,
    fireInterval: 0.24,
    magSize: 14,
    reloadTime: 1.05,
    pellets: 1,
    spread: 0.009,
    range: 105,
    projectileSpeed: 220,
    splashRadius: 0,
    auto: false,
    recoilKick: 0.028,
    tracerColor: 0xfde68a,
    accentHex: '#facc15',
  },
  burst: {
    id: 'burst',
    name: 'Falcon Burst',
    shortDesc: '3-round precision rifle',
    baseDamage: 18,
    fireInterval: 0.34,
    magSize: 12,
    reloadTime: 1.35,
    pellets: 3,
    spread: 0.016,
    range: 145,
    projectileSpeed: 235,
    splashRadius: 0,
    auto: true,
    recoilKick: 0.026,
    tracerColor: 0x93c5fd,
    accentHex: '#60a5fa',
  },
  lmg: {
    id: 'lmg',
    name: 'Bastion LMG',
    shortDesc: 'Heavy 80-round suppressor',
    baseDamage: 19,
    fireInterval: 0.11,
    magSize: 80,
    reloadTime: 2.15,
    pellets: 1,
    spread: 0.028,
    range: 130,
    projectileSpeed: 205,
    splashRadius: 0,
    auto: true,
    recoilKick: 0.019,
    tracerColor: 0xfdba74,
    accentHex: '#f97316',
  },
  sniper: {
    id: 'sniper',
    name: 'Longshot DMR',
    shortDesc: 'High-impact canyon sniper',
    baseDamage: 112,
    fireInterval: 0.92,
    magSize: 5,
    reloadTime: 1.75,
    pellets: 1,
    spread: 0.001,
    range: 220,
    projectileSpeed: 340,
    splashRadius: 0,
    auto: false,
    recoilKick: 0.072,
    tracerColor: 0xfef08a,
    accentHex: '#eab308',
  },
  auto_shotgun: {
    id: 'auto_shotgun',
    name: 'Jackhammer Auto',
    shortDesc: 'Full-auto drum scattergun',
    baseDamage: 10,
    fireInterval: 0.28,
    magSize: 14,
    reloadTime: 1.65,
    pellets: 6,
    spread: 0.095,
    range: 40,
    projectileSpeed: 155,
    splashRadius: 0,
    auto: true,
    recoilKick: 0.044,
    tracerColor: 0xfca5a5,
    accentHex: '#ef4444',
  },
  plasma: {
    id: 'plasma',
    name: 'Arc Pulse Rifle',
    shortDesc: 'Energy carbine with splash',
    baseDamage: 28,
    fireInterval: 0.2,
    magSize: 26,
    reloadTime: 1.4,
    pellets: 1,
    spread: 0.014,
    range: 125,
    projectileSpeed: 170,
    splashRadius: 2.8,
    auto: true,
    recoilKick: 0.02,
    tracerColor: 0x38bdf8,
    accentHex: '#0ea5e9',
  },
  minigun: {
    id: 'minigun',
    name: 'Vulcan Rotary',
    shortDesc: 'Blistering 120-round barrel',
    baseDamage: 11,
    fireInterval: 0.052,
    magSize: 120,
    reloadTime: 2.45,
    pellets: 1,
    spread: 0.048,
    range: 110,
    projectileSpeed: 195,
    splashRadius: 0,
    auto: true,
    recoilKick: 0.011,
    tracerColor: 0xf59e0b,
    accentHex: '#d97706',
  },
  crossbow: {
    id: 'crossbow',
    name: 'Raptor Volt Bow',
    shortDesc: 'Silent piercing bolt launcher',
    baseDamage: 92,
    fireInterval: 0.68,
    magSize: 8,
    reloadTime: 1.25,
    pellets: 1,
    spread: 0.004,
    range: 165,
    projectileSpeed: 260,
    splashRadius: 0,
    auto: false,
    recoilKick: 0.032,
    tracerColor: 0x4ade80,
    accentHex: '#22c55e',
  },
  flak: {
    id: 'flak',
    name: 'Tempest Flak',
    shortDesc: 'Explosive airburst shrapnel',
    baseDamage: 22,
    fireInterval: 0.66,
    magSize: 8,
    reloadTime: 1.7,
    pellets: 4,
    spread: 0.068,
    range: 72,
    projectileSpeed: 120,
    splashRadius: 3.8,
    auto: false,
    recoilKick: 0.056,
    tracerColor: 0xc084fc,
    accentHex: '#a855f7',
  },
};

export interface WeaponInstance {
  id: WeaponId;
  rarity: Rarity;
  damage: number;
  fireInterval: number;
  magSize: number;
  reloadTime: number;
  ammo: number;
}

export function buildWeaponInstance(id: WeaponId, rarity: Rarity): WeaponInstance {
  const def = WEAPON_DEFS[id];
  const r = RARITY_CONFIG[rarity];
  const magSize = Math.max(4, Math.round(def.magSize * r.magMult));
  return {
    id,
    rarity,
    damage: Math.round(def.baseDamage * r.damageMult),
    fireInterval: Number((def.fireInterval / r.fireRateMult).toFixed(3)),
    magSize,
    reloadTime: Number((def.reloadTime / Math.sqrt(r.fireRateMult)).toFixed(2)),
    ammo: magSize,
  };
}

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  shortStat: string;
  maxStacks: number;
}

export const UPGRADE_DEFS: Record<UpgradeId, UpgradeDef> = {
  damage: { id: 'damage', name: 'Overclock Barrel', shortStat: '+20% Damage', maxStacks: 5 },
  firerate: { id: 'firerate', name: 'Rapid Receiver', shortStat: '+16% Fire Rate', maxStacks: 5 },
  mag: { id: 'mag', name: 'Drum Feed', shortStat: '+25% Mag & Reload', maxStacks: 4 },
  pierce: { id: 'pierce', name: 'Tungsten Core', shortStat: '+1 Pierce', maxStacks: 3 },
  vamp: { id: 'vamp', name: 'Siphon Plating', shortStat: '+14 HP on Kill', maxStacks: 4 },
  speed: { id: 'speed', name: 'Kinetic Greaves', shortStat: '+12% Move Speed', maxStacks: 4 },
  armor: { id: 'armor', name: 'Reactive Aegis', shortStat: '+35 Max Shield', maxStacks: 4 },
  explosive: { id: 'explosive', name: 'Thermal Shells', shortStat: '+Blast Splash', maxStacks: 3 },
  plating: { id: 'plating', name: 'Ceramic Plates', shortStat: '+40 Max Armor', maxStacks: 4 },
  fortify: { id: 'fortify', name: 'Titanium Weave', shortStat: '+8% Armor DR', maxStacks: 4 },
  headshot: { id: 'headshot', name: 'Smart Optic', shortStat: '+25% Headshot Dmg', maxStacks: 4 },
  reload: { id: 'reload', name: 'Quick Mag Well', shortStat: '+22% Reload Speed', maxStacks: 4 },
  steady: { id: 'steady', name: 'Gyro Stabilizer', shortStat: '-25% Recoil & Spread', maxStacks: 3 },
  vitality: { id: 'vitality', name: 'Exo-Frame', shortStat: '+30 Max HP & Heal', maxStacks: 4 },
  scavenger: { id: 'scavenger', name: 'Ammo Forge', shortStat: '+8 Armor on Kill', maxStacks: 4 },
  multishot: { id: 'multishot', name: 'Split Chamber', shortStat: '+1 Projectile', maxStacks: 2 },
};

export function computeArmorMitigation(
  armor: number,
  fortifyStacks = 0,
): number {
  if (armor <= 0) return 0;
  return Math.min(0.65, 0.35 + fortifyStacks * 0.08);
}

export interface EmoteDef {
  id: EmoteId;
  key: string;
  label: string;
  color: string;
  duration: number;
}

export const EMOTE_LIST: EmoteDef[] = [
  { id: 'wave', key: '1', label: 'Wave', color: '#38bdf8', duration: 2.6 },
  { id: 'salute', key: '2', label: 'Salute', color: '#e2e8f0', duration: 2.4 },
  { id: 'dance', key: '3', label: 'Dance', color: '#f59e0b', duration: 4.0 },
  { id: 'flex', key: '4', label: 'Flex', color: '#fb7185', duration: 2.8 },
  { id: 'gg', key: '5', label: 'GG', color: '#4ade80', duration: 2.8 },
  { id: 'taunt', key: '6', label: 'Bring It', color: '#c084fc', duration: 2.6 },
];

export const EMOTE_MAP: Record<EmoteId, EmoteDef> = Object.fromEntries(
  EMOTE_LIST.map((e) => [e.id, e]),
) as Record<EmoteId, EmoteDef>;

export const PLAYER_COLORS = [
  { name: 'Cobalt', hex: '#3b82f6', num: 0x3b82f6, visor: 0x93c5fd },
  { name: 'Coral', hex: '#ea580c', num: 0xea580c, visor: 0xfdba74 },
  { name: 'Teal', hex: '#0d9488', num: 0x0d9488, visor: 0x5eead4 },
  { name: 'Ochre', hex: '#d97706', num: 0xd97706, visor: 0xfde68a },
  { name: 'Emerald', hex: '#10b981', num: 0x10b981, visor: 0x6ee7b7 },
  { name: 'Rose', hex: '#e11d48', num: 0xe11d48, visor: 0xfda4af },
  { name: 'Indigo', hex: '#6366f1', num: 0x6366f1, visor: 0xa5b4fc },
  { name: 'Sky', hex: '#0284c7', num: 0x0284c7, visor: 0x7dd3fc },
];

export interface ArenaBox {
  id: string;
  x: number;
  y: number; // bottom Y
  z: number;
  w: number; // X width
  h: number; // Y height
  d: number; // Z depth
  kind: 'crate' | 'wall' | 'platform' | 'pillar' | 'tower' | 'ramp' | 'bunker';
  color?: number;
}

export const ARENA_HALF_SIZE = 46; // Playable canyon basin radius-ish
export const PLAYER_RADIUS = 0.58;
export const PLAYER_EYE_HEIGHT = 1.62;
export const MAX_PLAYERS_PER_ROOM = 25;

// Single source of truth for static geometry & server/client collision
export const ARENA_BOXES: ArenaBox[] = [
  // Center raised landing pad
  { id: 'pad_center', x: 0, y: 0, z: 0, w: 12, h: 0.45, d: 12, kind: 'platform', color: 0x6b7280 },
  // Four corner cover bunkers framing the pad
  { id: 'bunker_ne', x: 10.5, y: 0, z: -10.5, w: 4.6, h: 2.3, d: 1.5, kind: 'bunker' },
  { id: 'bunker_nw', x: -10.5, y: 0, z: -10.5, w: 4.6, h: 2.3, d: 1.5, kind: 'bunker' },
  { id: 'bunker_se', x: 10.5, y: 0, z: 10.5, w: 4.6, h: 2.3, d: 1.5, kind: 'bunker' },
  { id: 'bunker_sw', x: -10.5, y: 0, z: 10.5, w: 4.6, h: 2.3, d: 1.5, kind: 'bunker' },

  // North Shipping Container Yard
  { id: 'crate_n1', x: -8, y: 0, z: -24, w: 7.4, h: 3.1, d: 3.0, kind: 'crate', color: 0xb45309 },
  { id: 'crate_n2', x: 7, y: 0, z: -25, w: 7.4, h: 3.1, d: 3.0, kind: 'crate', color: 0x334155 },
  { id: 'crate_n3', x: -8, y: 3.1, z: -24, w: 3.6, h: 2.8, d: 2.8, kind: 'crate', color: 0x92400e },

  // South Outpost Barricades
  { id: 'crate_s1', x: -7, y: 0, z: 24, w: 7.4, h: 3.1, d: 3.0, kind: 'crate', color: 0x1e3a5f },
  { id: 'crate_s2', x: 8, y: 0, z: 23, w: 7.4, h: 3.1, d: 3.0, kind: 'crate', color: 0x9a3412 },
  { id: 'wall_s_low', x: 0, y: 0, z: 18, w: 5.2, h: 1.5, d: 1.1, kind: 'wall' },
  { id: 'wall_n_low', x: 0, y: 0, z: -18, w: 5.2, h: 1.5, d: 1.1, kind: 'wall' },

  // East Comms & Tower Flank
  { id: 'pillar_e1', x: 24, y: 0, z: -8, w: 3.0, h: 6.8, d: 3.0, kind: 'tower' },
  { id: 'pillar_e2', x: 24, y: 0, z: 8, w: 3.0, h: 6.8, d: 3.0, kind: 'tower' },
  { id: 'crate_e_mid', x: 20, y: 0, z: 0, w: 2.8, h: 2.4, d: 5.6, kind: 'crate', color: 0x475569 },
  { id: 'wall_e_outer', x: 31, y: 0, z: -2, w: 1.8, h: 2.8, d: 10.5, kind: 'wall' },

  // West Foundry Flank
  { id: 'pillar_w1', x: -24, y: 0, z: -9, w: 3.0, h: 6.8, d: 3.0, kind: 'tower' },
  { id: 'pillar_w2', x: -24, y: 0, z: 9, w: 3.0, h: 6.8, d: 3.0, kind: 'tower' },
  { id: 'crate_w_mid', x: -20, y: 0, z: 1, w: 2.8, h: 2.4, d: 5.6, kind: 'crate', color: 0x7c2d12 },
  { id: 'wall_w_outer', x: -31, y: 0, z: 3, w: 1.8, h: 2.8, d: 10.5, kind: 'wall' },

  // Outer tactical crates for long-angle cover
  { id: 'crate_ne', x: 28, y: 0, z: -24, w: 4.5, h: 2.5, d: 4.5, kind: 'crate', color: 0x475569 },
  { id: 'crate_nw', x: -28, y: 0, z: -24, w: 4.5, h: 2.5, d: 4.5, kind: 'crate', color: 0x92400e },
  { id: 'crate_se', x: 28, y: 0, z: 24, w: 4.5, h: 2.5, d: 4.5, kind: 'crate', color: 0x1e3a5f },
  { id: 'crate_sw', x: -28, y: 0, z: 24, w: 4.5, h: 2.5, d: 4.5, kind: 'crate', color: 0x475569 },
];

export interface ChestSpawn {
  id: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
}

export const CHEST_SPAWNS: ChestSpawn[] = [
  { id: 'chest_center', x: 0, y: 0.45, z: 0, rotY: 0 },
  { id: 'chest_north', x: 0, y: 0, z: -28, rotY: 0 },
  { id: 'chest_south', x: 0, y: 0, z: 28, rotY: Math.PI },
  { id: 'chest_east', x: 26, y: 0, z: 0, rotY: -Math.PI / 2 },
  { id: 'chest_west', x: -26, y: 0, z: 0, rotY: Math.PI / 2 },
  { id: 'chest_ne', x: 20, y: 0, z: -22, rotY: -Math.PI / 4 },
  { id: 'chest_nw', x: -20, y: 0, z: -22, rotY: Math.PI / 4 },
  { id: 'chest_sw', x: -20, y: 0, z: 22, rotY: (3 * Math.PI) / 4 },
];

export const PLAYER_SPAWNS: Array<{ x: number; z: number; yaw: number }> = Array.from(
  { length: MAX_PLAYERS_PER_ROOM },
  (_, i) => {
    const angle = (i / MAX_PLAYERS_PER_ROOM) * Math.PI * 2;
    const radius = i % 2 === 0 ? 41.5 : 43.2;
    const x = Number((Math.sin(angle) * radius).toFixed(2));
    const z = Number((Math.cos(angle) * radius).toFixed(2));
    // Face inward toward arena center (0, 0)
    const yaw = Math.atan2(x, z);
    return { x, z, yaw };
  },
);

export function groundHeightAt(x: number, z: number): number {
  let h = 0;
  for (let i = 0; i < ARENA_BOXES.length; i++) {
    const b = ARENA_BOXES[i];
    if (b.kind === 'platform') {
      if (Math.abs(x - b.x) <= b.w * 0.5 + 0.15 && Math.abs(z - b.z) <= b.d * 0.5 + 0.15) {
        h = Math.max(h, b.y + b.h);
      }
    }
  }
  return h;
}

export interface WallRayHit {
  hit: boolean;
  t: number; // 0..1 along segment
  x: number;
  y: number;
  z: number;
}

/**
 * Tests the 3D line segment (ox,oy,oz) -> (ex,ey,ez) against all solid cover boxes
 * (walls, bunkers, crates, towers). Returns the earliest intersection if blocked.
 */
export function raycastArenaWalls(
  ox: number,
  oy: number,
  oz: number,
  ex: number,
  ey: number,
  ez: number,
): WallRayHit {
  const dx = ex - ox;
  const dy = ey - oy;
  const dz = ez - oz;

  let closestT = 1.0;
  let hit = false;

  for (let i = 0; i < ARENA_BOXES.length; i++) {
    const b = ARENA_BOXES[i];
    if (b.kind === 'platform') continue;

    const minX = b.x - b.w * 0.5;
    const maxX = b.x + b.w * 0.5;
    const minY = b.y;
    const maxY = b.y + b.h;
    const minZ = b.z - b.d * 0.5;
    const maxZ = b.z + b.d * 0.5;

    let tmin = 0.0;
    let tmax = closestT;

    // X slab
    if (Math.abs(dx) < 1e-8) {
      if (ox < minX || ox > maxX) continue;
    } else {
      const invD = 1 / dx;
      let t1 = (minX - ox) * invD;
      let t2 = (maxX - ox) * invD;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    // Y slab
    if (Math.abs(dy) < 1e-8) {
      if (oy < minY || oy > maxY) continue;
    } else {
      const invD = 1 / dy;
      let t1 = (minY - oy) * invD;
      let t2 = (maxY - oy) * invD;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    // Z slab
    if (Math.abs(dz) < 1e-8) {
      if (oz < minZ || oz > maxZ) continue;
    } else {
      const invD = 1 / dz;
      let t1 = (minZ - oz) * invD;
      let t2 = (maxZ - oz) * invD;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (tmin >= 0 && tmin < closestT) {
      closestT = tmin;
      hit = true;
    }
  }

  return {
    hit,
    t: closestT,
    x: ox + dx * closestT,
    y: oy + dy * closestT,
    z: oz + dz * closestT,
  };
}

export function hasLineOfSight(
  ox: number,
  oy: number,
  oz: number,
  ex: number,
  ey: number,
  ez: number,
): boolean {
  return !raycastArenaWalls(ox, oy, oz, ex, ey, ez).hit;
}

export interface LootRoll {
  kind: 'weapon' | 'upgrade' | 'armor';
  rarity: Rarity;
  weaponId?: WeaponId;
  upgradeId?: UpgradeId;
  armorAmount?: number;
  title: string;
  subtitle: string;
}

export function rollRarity(luckBonus = 0): Rarity {
  const entries: Rarity[] = ['common', 'rare', 'epic', 'legendary'];
  const weights = entries.map((r) => {
    let w = RARITY_CONFIG[r].weight;
    if (r === 'rare') w += luckBonus * 8;
    if (r === 'epic') w += luckBonus * 10;
    if (r === 'legendary') w += luckBonus * 8;
    return w;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let pick = Math.random() * total;
  for (let i = 0; i < entries.length; i++) {
    pick -= weights[i];
    if (pick <= 0) return entries[i];
  }
  return 'common';
}

export function rollChestLoot(waveOrBonus = 0): LootRoll {
  const rarity = rollRarity(Math.min(1.4, waveOrBonus * 0.18));
  const roll = Math.random();
  if (roll < 0.46) {
    const allWeapons = Object.keys(WEAPON_DEFS) as WeaponId[];
    const highTier: WeaponId[] = ['railgun', 'launcher', 'sniper', 'minigun', 'auto_shotgun', 'plasma', 'flak', 'crossbow'];
    const pool = rarity === 'legendary' || rarity === 'epic' ? highTier : allWeapons;
    const weaponId = pool[Math.floor(Math.random() * pool.length)];
    const def = WEAPON_DEFS[weaponId];
    return {
      kind: 'weapon',
      rarity,
      weaponId,
      title: `${RARITY_CONFIG[rarity].label} ${def.name}`,
      subtitle: def.shortDesc,
    };
  }
  if (roll < 0.62) {
    const armorAmount =
      rarity === 'legendary' ? 120 : rarity === 'epic' ? 85 : rarity === 'rare' ? 60 : 40;
    return {
      kind: 'armor',
      rarity,
      armorAmount,
      title: `${RARITY_CONFIG[rarity].label} Armor Kit`,
      subtitle: `+${armorAmount} Armor & +20 HP`,
    };
  }
  const upgradeIds = Object.keys(UPGRADE_DEFS) as UpgradeId[];
  const upgradeId = upgradeIds[Math.floor(Math.random() * upgradeIds.length)];
  const def = UPGRADE_DEFS[upgradeId];
  return {
    kind: 'upgrade',
    rarity,
    upgradeId,
    title: def.name,
    subtitle: `${def.shortStat} · ${RARITY_CONFIG[rarity].label} Mod`,
  };
}

// Network State Shapes
export interface NetPlayer {
  id: string;
  slot: number;
  name: string;
  colorHex: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  vx: number;
  vz: number;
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
  weaponId: WeaponId;
  weaponRarity: Rarity;
  activeEmote: EmoteId | null;
  emoteUntil: number;
  upgrades: Partial<Record<UpgradeId, number>>;
}

export interface NetBot {
  id: string;
  kind: 'drone' | 'raider';
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  targetId: string | null;
}

export interface NetChest {
  id: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  ready: boolean;
  respawnIn: number;
  previewRarity: Rarity;
  lastOpenedBy: string | null;
  lastOpenedAt: number;
}

export interface KillFeedItem {
  id: string;
  killer: string;
  victim: string;
  weapon: string;
  colorHex: string;
  ts: number;
}

export interface RoomSnapshot {
  type: 'state';
  roomCode: string;
  mode: GameMode;
  mapId: MapId;
  wave: number;
  timeRemaining: number;
  serverTime: number;
  winner: string | null;
  players: NetPlayer[];
  bots: NetBot[];
  chests: NetChest[];
  feed: KillFeedItem[];
}

export type ServerMessage =
  | {
      type: 'welcome';
      playerId: string;
      roomCode: string;
      mode: GameMode;
      mapId: MapId;
      slot: number;
      snapshot: RoomSnapshot;
    }
  | { type: 'error'; message: string }
  | RoomSnapshot
  | {
      type: 'shot';
      shooterId: string;
      weaponId: WeaponId;
      rarity: Rarity;
      ox: number;
      oy: number;
      oz: number;
      dx: number;
      dy: number;
      dz: number;
      hitX: number;
      hitY: number;
      hitZ: number;
    }
  | {
      type: 'chest_opened';
      chestId: string;
      playerId: string;
      playerName: string;
      loot: LootRoll;
    }
  | {
      type: 'emote';
      playerId: string;
      emoteId: EmoteId;
      until: number;
    }
  | {
      type: 'hit_confirm';
      targetId: string;
      damage: number;
      killed: boolean;
      headshot: boolean;
      x: number;
      y: number;
      z: number;
    }
  | {
      type: 'damaged';
      amount: number;
      fromX: number;
      fromZ: number;
      killerName?: string;
    };

export type ClientMessage =
  | { type: 'join'; roomCode: string; name: string; mode?: GameMode; mapId?: MapId }
  | {
      type: 'move';
      x: number;
      y: number;
      z: number;
      yaw: number;
      pitch: number;
      vx: number;
      vz: number;
      weaponId: WeaponId;
      weaponRarity: Rarity;
    }
  | {
      type: 'shoot';
      weaponId: WeaponId;
      ox: number;
      oy: number;
      oz: number;
      dx: number;
      dy: number;
      dz: number;
      hitTargetId?: string;
      hitKind?: 'player' | 'bot';
      hitX: number;
      hitY: number;
      hitZ: number;
      headshot?: boolean;
      damage: number;
      splashRadius?: number;
    }
  | { type: 'open_chest'; chestId: string }
  | { type: 'emote'; emoteId: EmoteId }
  | { type: 'restart' };
