export type MapId =
  | 'iron_mesa'
  | 'frost_ridge'
  | 'obsidian_caldera'
  | 'verdant_ruins'
  | 'harbor_yard'
  | 'salt_flats'
  | 'sirocco_dunes'
  | 'lunar_basin';

export interface ArenaBox {
  id: string;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  kind: 'crate' | 'wall' | 'platform' | 'pillar' | 'tower' | 'ramp' | 'bunker';
  color?: number;
}

export interface ChestSpawn {
  id: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
}

export interface MapTheme {
  swatchHex: string;
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  sunDir: [number, number, number];
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rimColor: number;
  fogColor: number;
  fogDensity: number;
  groundTint: number;
  groundRoughness: number;
  laneColor: number;
  cliffTint: number;
  boulderTintHsl: [number, number, number];
  shrubColor: number;
  showShrubs: boolean;
  dustColor: number;
  concreteTint: number;
  accentColor: number;
}

export interface MapDefinition {
  id: MapId;
  name: string;
  subtitle: string;
  theme: MapTheme;
  boxes: ArenaBox[];
  chests: ChestSpawn[];
}

export const MAP_ARENA_HALF_SIZE = 46;

export const MAPS: Record<MapId, MapDefinition> = {
  iron_mesa: {
    id: 'iron_mesa',
    name: 'Iron Mesa',
    subtitle: 'Desert Canyon Outpost',
    theme: {
      swatchHex: '#d97706',
      skyTop: 0x2762a3,
      skyMid: 0x7ca7cc,
      skyHorizon: 0xe6be93,
      sunDir: [0.56, 0.42, -0.71],
      sunColor: 0xfff1d6,
      sunIntensity: 2.35,
      hemiSky: 0x9ac6ed,
      hemiGround: 0x8d6342,
      hemiIntensity: 0.92,
      rimColor: 0x88b4e6,
      fogColor: 0xe2bc92,
      fogDensity: 0.0085,
      groundTint: 0xffffff,
      groundRoughness: 0.94,
      laneColor: 0x5c5b57,
      cliffTint: 0xffffff,
      boulderTintHsl: [0.065, 0.34, 0.44],
      shrubColor: 0x6b7048,
      showShrubs: true,
      dustColor: 0xf6dfc0,
      concreteTint: 0xffffff,
      accentColor: 0xf59e0b,
    },
    boxes: [
      { id: 'pad_center', x: 0, y: 0, z: 0, w: 12, h: 0.45, d: 12, kind: 'platform', color: 0x6b7280 },
      { id: 'bunker_ne', x: 10.5, y: 0, z: -10.5, w: 4.6, h: 2.3, d: 1.5, kind: 'bunker' },
      { id: 'bunker_nw', x: -10.5, y: 0, z: -10.5, w: 4.6, h: 2.3, d: 1.5, kind: 'bunker' },
      { id: 'bunker_se', x: 10.5, y: 0, z: 10.5, w: 4.6, h: 2.3, d: 1.5, kind: 'bunker' },
      { id: 'bunker_sw', x: -10.5, y: 0, z: 10.5, w: 4.6, h: 2.3, d: 1.5, kind: 'bunker' },
      { id: 'crate_n1', x: -8, y: 0, z: -24, w: 7.4, h: 3.1, d: 3.0, kind: 'crate', color: 0xb45309 },
      { id: 'crate_n2', x: 7, y: 0, z: -25, w: 7.4, h: 3.1, d: 3.0, kind: 'crate', color: 0x334155 },
      { id: 'crate_n3', x: -8, y: 3.1, z: -24, w: 3.6, h: 2.8, d: 2.8, kind: 'crate', color: 0x92400e },
      { id: 'crate_s1', x: -7, y: 0, z: 24, w: 7.4, h: 3.1, d: 3.0, kind: 'crate', color: 0x1e3a5f },
      { id: 'crate_s2', x: 8, y: 0, z: 23, w: 7.4, h: 3.1, d: 3.0, kind: 'crate', color: 0x9a3412 },
      { id: 'wall_s_low', x: 0, y: 0, z: 18, w: 5.2, h: 1.5, d: 1.1, kind: 'wall' },
      { id: 'wall_n_low', x: 0, y: 0, z: -18, w: 5.2, h: 1.5, d: 1.1, kind: 'wall' },
      { id: 'pillar_e1', x: 24, y: 0, z: -8, w: 3.0, h: 6.8, d: 3.0, kind: 'tower' },
      { id: 'pillar_e2', x: 24, y: 0, z: 8, w: 3.0, h: 6.8, d: 3.0, kind: 'tower' },
      { id: 'crate_e_mid', x: 20, y: 0, z: 0, w: 2.8, h: 2.4, d: 5.6, kind: 'crate', color: 0x475569 },
      { id: 'wall_e_outer', x: 31, y: 0, z: -2, w: 1.8, h: 2.8, d: 10.5, kind: 'wall' },
      { id: 'pillar_w1', x: -24, y: 0, z: -9, w: 3.0, h: 6.8, d: 3.0, kind: 'tower' },
      { id: 'pillar_w2', x: -24, y: 0, z: 9, w: 3.0, h: 6.8, d: 3.0, kind: 'tower' },
      { id: 'crate_w_mid', x: -20, y: 0, z: 1, w: 2.8, h: 2.4, d: 5.6, kind: 'crate', color: 0x7c2d12 },
      { id: 'wall_w_outer', x: -31, y: 0, z: 3, w: 1.8, h: 2.8, d: 10.5, kind: 'wall' },
      { id: 'crate_ne', x: 28, y: 0, z: -24, w: 4.5, h: 2.5, d: 4.5, kind: 'crate', color: 0x475569 },
      { id: 'crate_nw', x: -28, y: 0, z: -24, w: 4.5, h: 2.5, d: 4.5, kind: 'crate', color: 0x92400e },
      { id: 'crate_se', x: 28, y: 0, z: 24, w: 4.5, h: 2.5, d: 4.5, kind: 'crate', color: 0x1e3a5f },
      { id: 'crate_sw', x: -28, y: 0, z: 24, w: 4.5, h: 2.5, d: 4.5, kind: 'crate', color: 0x475569 },
    ],
    chests: [
      { id: 'chest_center', x: 0, y: 0.45, z: 0, rotY: 0 },
      { id: 'chest_north', x: 0, y: 0, z: -28, rotY: 0 },
      { id: 'chest_south', x: 0, y: 0, z: 28, rotY: Math.PI },
      { id: 'chest_east', x: 26, y: 0, z: 0, rotY: -Math.PI / 2 },
      { id: 'chest_west', x: -26, y: 0, z: 0, rotY: Math.PI / 2 },
      { id: 'chest_ne', x: 20, y: 0, z: -22, rotY: -Math.PI / 4 },
      { id: 'chest_nw', x: -20, y: 0, z: -22, rotY: Math.PI / 4 },
      { id: 'chest_sw', x: -20, y: 0, z: 22, rotY: (3 * Math.PI) / 4 },
    ],
  },

  frost_ridge: {
    id: 'frost_ridge',
    name: 'Frost Ridge',
    subtitle: 'Alpine Research Base',
    theme: {
      swatchHex: '#38bdf8',
      skyTop: 0x1e4d7b,
      skyMid: 0x89bad9,
      skyHorizon: 0xdcebf7,
      sunDir: [-0.4, 0.55, -0.73],
      sunColor: 0xf4faff,
      sunIntensity: 2.15,
      hemiSky: 0xd0ecff,
      hemiGround: 0x70879d,
      hemiIntensity: 1.05,
      rimColor: 0x99d5ff,
      fogColor: 0xd3e4f2,
      fogDensity: 0.009,
      groundTint: 0xe6f2fa,
      groundRoughness: 0.85,
      laneColor: 0x526577,
      cliffTint: 0x8da4ba,
      boulderTintHsl: [0.58, 0.18, 0.62],
      shrubColor: 0x456b64,
      showShrubs: true,
      dustColor: 0xffffff,
      concreteTint: 0xbdd1e0,
      accentColor: 0x38bdf8,
    },
    boxes: [
      { id: 'fr_pad_w', x: -11, y: 0, z: 0, w: 9, h: 0.45, d: 9, kind: 'platform' },
      { id: 'fr_pad_e', x: 11, y: 0, z: 0, w: 9, h: 0.45, d: 9, kind: 'platform' },
      { id: 'fr_wall_mid', x: 0, y: 0, z: 0, w: 2.4, h: 3.6, d: 10.5, kind: 'wall' },
      { id: 'fr_tw_n', x: 0, y: 0, z: -18, w: 3.4, h: 7.4, d: 3.4, kind: 'tower' },
      { id: 'fr_tw_s', x: 0, y: 0, z: 18, w: 3.4, h: 7.4, d: 3.4, kind: 'tower' },
      { id: 'fr_cr_ne', x: 18, y: 0, z: -18, w: 7.2, h: 2.9, d: 3.0, kind: 'crate', color: 0x0284c7 },
      { id: 'fr_cr_nw', x: -18, y: 0, z: -18, w: 7.2, h: 2.9, d: 3.0, kind: 'crate', color: 0x334155 },
      { id: 'fr_cr_se', x: 18, y: 0, z: 18, w: 7.2, h: 2.9, d: 3.0, kind: 'crate', color: 0x334155 },
      { id: 'fr_cr_sw', x: -18, y: 0, z: 18, w: 7.2, h: 2.9, d: 3.0, kind: 'crate', color: 0x0369a1 },
      { id: 'fr_bk_e', x: 25, y: 0, z: 0, w: 2.0, h: 2.1, d: 7.5, kind: 'bunker' },
      { id: 'fr_bk_w', x: -25, y: 0, z: 0, w: 2.0, h: 2.1, d: 7.5, kind: 'bunker' },
      { id: 'fr_w_n', x: -14, y: 0, z: -27, w: 6.5, h: 1.9, d: 1.3, kind: 'bunker' },
      { id: 'fr_w_s', x: 14, y: 0, z: 27, w: 6.5, h: 1.9, d: 1.3, kind: 'bunker' },
      { id: 'fr_c_n2', x: 14, y: 0, z: -27, w: 4.5, h: 2.7, d: 4.5, kind: 'crate', color: 0x1e3a5f },
      { id: 'fr_c_s2', x: -14, y: 0, z: 27, w: 4.5, h: 2.7, d: 4.5, kind: 'crate', color: 0x1e3a5f },
    ],
    chests: [
      { id: 'fr_ch1', x: -11, y: 0.45, z: 0, rotY: Math.PI / 2 },
      { id: 'fr_ch2', x: 11, y: 0.45, z: 0, rotY: -Math.PI / 2 },
      { id: 'fr_ch3', x: 0, y: 0, z: -25, rotY: 0 },
      { id: 'fr_ch4', x: 0, y: 0, z: 25, rotY: Math.PI },
      { id: 'fr_ch5', x: 29, y: 0, z: -12, rotY: -Math.PI / 2 },
      { id: 'fr_ch6', x: -29, y: 0, z: 12, rotY: Math.PI / 2 },
      { id: 'fr_ch7', x: 22, y: 0, z: 26, rotY: -Math.PI / 4 },
      { id: 'fr_ch8', x: -22, y: 0, z: -26, rotY: Math.PI / 4 },
    ],
  },

  obsidian_caldera: {
    id: 'obsidian_caldera',
    name: 'Obsidian Caldera',
    subtitle: 'Volcanic Basalt Quarry',
    theme: {
      swatchHex: '#ef4444',
      skyTop: 0x221620,
      skyMid: 0x5f2d2a,
      skyHorizon: 0xd96b2b,
      sunDir: [0.32, 0.25, -0.91],
      sunColor: 0xffaa66,
      sunIntensity: 2.25,
      hemiSky: 0xd97d54,
      hemiGround: 0x261d1c,
      hemiIntensity: 0.85,
      rimColor: 0xff6b35,
      fogColor: 0x6b3226,
      fogDensity: 0.0115,
      groundTint: 0x47413f,
      groundRoughness: 0.96,
      laneColor: 0x2a2626,
      cliffTint: 0x3b3130,
      boulderTintHsl: [0.02, 0.14, 0.2],
      shrubColor: 0x3b3b3b,
      showShrubs: false,
      dustColor: 0xff8c42,
      concreteTint: 0x524c4b,
      accentColor: 0xf97316,
    },
    boxes: [
      { id: 'oc_pad', x: 0, y: 0, z: 0, w: 14, h: 0.5, d: 14, kind: 'platform' },
      { id: 'oc_tw1', x: -12, y: 0, z: -12, w: 3.4, h: 8.2, d: 3.4, kind: 'tower' },
      { id: 'oc_tw2', x: 12, y: 0, z: -12, w: 3.4, h: 8.2, d: 3.4, kind: 'tower' },
      { id: 'oc_tw3', x: -12, y: 0, z: 12, w: 3.4, h: 8.2, d: 3.4, kind: 'tower' },
      { id: 'oc_tw4', x: 12, y: 0, z: 12, w: 3.4, h: 8.2, d: 3.4, kind: 'tower' },
      { id: 'oc_b1', x: 0, y: 0, z: -22, w: 10, h: 2.4, d: 1.8, kind: 'bunker' },
      { id: 'oc_b2', x: 0, y: 0, z: 22, w: 10, h: 2.4, d: 1.8, kind: 'bunker' },
      { id: 'oc_b3', x: -22, y: 0, z: 0, w: 1.8, h: 2.4, d: 10, kind: 'bunker' },
      { id: 'oc_b4', x: 22, y: 0, z: 0, w: 1.8, h: 2.4, d: 10, kind: 'bunker' },
      { id: 'oc_c1', x: -26, y: 0, z: -20, w: 6, h: 3.2, d: 3.6, kind: 'crate', color: 0x7c2d12 },
      { id: 'oc_c2', x: 26, y: 0, z: -20, w: 6, h: 3.2, d: 3.6, kind: 'crate', color: 0x3f3f46 },
      { id: 'oc_c3', x: -26, y: 0, z: 20, w: 6, h: 3.2, d: 3.6, kind: 'crate', color: 0x3f3f46 },
      { id: 'oc_c4', x: 26, y: 0, z: 20, w: 6, h: 3.2, d: 3.6, kind: 'crate', color: 0x991b1b },
      { id: 'oc_mid', x: 0, y: 0.5, z: 0, w: 3.6, h: 2.2, d: 3.6, kind: 'wall' },
    ],
    chests: [
      { id: 'oc_ch1', x: 4.5, y: 0.5, z: 4.5, rotY: -Math.PI / 4 },
      { id: 'oc_ch2', x: -4.5, y: 0.5, z: -4.5, rotY: (3 * Math.PI) / 4 },
      { id: 'oc_ch3', x: 0, y: 0, z: -29, rotY: 0 },
      { id: 'oc_ch4', x: 0, y: 0, z: 29, rotY: Math.PI },
      { id: 'oc_ch5', x: 29, y: 0, z: 0, rotY: -Math.PI / 2 },
      { id: 'oc_ch6', x: -29, y: 0, z: 0, rotY: Math.PI / 2 },
      { id: 'oc_ch7', x: 24, y: 0, z: -27, rotY: 0 },
      { id: 'oc_ch8', x: -24, y: 0, z: 27, rotY: Math.PI },
    ],
  },

  verdant_ruins: {
    id: 'verdant_ruins',
    name: 'Verdant Ruins',
    subtitle: 'Overgrown Temple Basin',
    theme: {
      swatchHex: '#10b981',
      skyTop: 0x1e565e,
      skyMid: 0x6ea69c,
      skyHorizon: 0xd6e6c3,
      sunDir: [0.45, 0.62, -0.64],
      sunColor: 0xfff8dc,
      sunIntensity: 2.2,
      hemiSky: 0xaee6d4,
      hemiGround: 0x45593b,
      hemiIntensity: 1.0,
      rimColor: 0x7dd3fc,
      fogColor: 0xc2d9b8,
      fogDensity: 0.0095,
      groundTint: 0x6f8c5c,
      groundRoughness: 0.96,
      laneColor: 0x636657,
      cliffTint: 0x647858,
      boulderTintHsl: [0.27, 0.16, 0.34],
      shrubColor: 0x2f6b3c,
      showShrubs: true,
      dustColor: 0xe6f7c8,
      concreteTint: 0x9aa38e,
      accentColor: 0x10b981,
    },
    boxes: [
      { id: 'vr_pad', x: 0, y: 0, z: 0, w: 16, h: 0.45, d: 16, kind: 'platform' },
      { id: 'vr_p1', x: -6, y: 0.45, z: -6, w: 2.2, h: 4.8, d: 2.2, kind: 'wall' },
      { id: 'vr_p2', x: 6, y: 0.45, z: -6, w: 2.2, h: 4.8, d: 2.2, kind: 'wall' },
      { id: 'vr_p3', x: -6, y: 0.45, z: 6, w: 2.2, h: 4.8, d: 2.2, kind: 'wall' },
      { id: 'vr_p4', x: 6, y: 0.45, z: 6, w: 2.2, h: 4.8, d: 2.2, kind: 'wall' },
      { id: 'vr_tw_e', x: 26, y: 0, z: 0, w: 3.2, h: 6.4, d: 3.2, kind: 'tower' },
      { id: 'vr_tw_w', x: -26, y: 0, z: 0, w: 3.2, h: 6.4, d: 3.2, kind: 'tower' },
      { id: 'vr_w1', x: -16, y: 0, z: -14, w: 8.5, h: 2.6, d: 1.8, kind: 'wall' },
      { id: 'vr_w2', x: 16, y: 0, z: -14, w: 8.5, h: 2.6, d: 1.8, kind: 'wall' },
      { id: 'vr_w3', x: -16, y: 0, z: 14, w: 8.5, h: 2.6, d: 1.8, kind: 'wall' },
      { id: 'vr_w4', x: 16, y: 0, z: 14, w: 8.5, h: 2.6, d: 1.8, kind: 'wall' },
      { id: 'vr_bk_n', x: 0, y: 0, z: -26, w: 8.2, h: 2.1, d: 1.6, kind: 'bunker' },
      { id: 'vr_bk_s', x: 0, y: 0, z: 26, w: 8.2, h: 2.1, d: 1.6, kind: 'bunker' },
      { id: 'vr_c1', x: -26, y: 0, z: -22, w: 4.5, h: 2.8, d: 4.5, kind: 'crate', color: 0x3f6212 },
      { id: 'vr_c2', x: 26, y: 0, z: 22, w: 4.5, h: 2.8, d: 4.5, kind: 'crate', color: 0x3f6212 },
    ],
    chests: [
      { id: 'vr_ch1', x: 0, y: 0.45, z: 0, rotY: 0 },
      { id: 'vr_ch2', x: 0, y: 0, z: -20, rotY: 0 },
      { id: 'vr_ch3', x: 0, y: 0, z: 20, rotY: Math.PI },
      { id: 'vr_ch4', x: 20, y: 0, z: 0, rotY: -Math.PI / 2 },
      { id: 'vr_ch5', x: -20, y: 0, z: 0, rotY: Math.PI / 2 },
      { id: 'vr_ch6', x: 20, y: 0, z: -22, rotY: -Math.PI / 4 },
      { id: 'vr_ch7', x: -20, y: 0, z: 22, rotY: Math.PI / 4 },
      { id: 'vr_ch8', x: 20, y: 0, z: 22, rotY: (-3 * Math.PI) / 4 },
    ],
  },

  harbor_yard: {
    id: 'harbor_yard',
    name: 'Harbor Yard',
    subtitle: 'Dusk Container Docks',
    theme: {
      swatchHex: '#6366f1',
      skyTop: 0x18253d,
      skyMid: 0x3b4d70,
      skyHorizon: 0xd99b66,
      sunDir: [-0.72, 0.22, -0.66],
      sunColor: 0xffd09b,
      sunIntensity: 2.0,
      hemiSky: 0x7c93c4,
      hemiGround: 0x303640,
      hemiIntensity: 0.9,
      rimColor: 0x60a5fa,
      fogColor: 0x5c687e,
      fogDensity: 0.01,
      groundTint: 0x58606b,
      groundRoughness: 0.84,
      laneColor: 0x3a404a,
      cliffTint: 0x4b5563,
      boulderTintHsl: [0.6, 0.08, 0.3],
      shrubColor: 0x475569,
      showShrubs: false,
      dustColor: 0xdbeafe,
      concreteTint: 0x9ca3af,
      accentColor: 0x60a5fa,
    },
    boxes: [
      { id: 'hy_pad', x: 0, y: 0, z: 0, w: 10, h: 0.4, d: 10, kind: 'platform' },
      { id: 'hy_c1', x: -12, y: 0, z: -12, w: 8.5, h: 3.3, d: 3.2, kind: 'crate', color: 0x1d4ed8 },
      { id: 'hy_c2', x: 12, y: 0, z: -12, w: 8.5, h: 3.3, d: 3.2, kind: 'crate', color: 0xb91c1c },
      { id: 'hy_c3', x: -12, y: 0, z: 12, w: 8.5, h: 3.3, d: 3.2, kind: 'crate', color: 0xc2410c },
      { id: 'hy_c4', x: 12, y: 0, z: 12, w: 8.5, h: 3.3, d: 3.2, kind: 'crate', color: 0x0f766e },
      { id: 'hy_c5', x: -12, y: 3.3, z: -12, w: 4.5, h: 2.9, d: 3.0, kind: 'crate', color: 0xd97706 },
      { id: 'hy_c6', x: 12, y: 3.3, z: 12, w: 4.5, h: 2.9, d: 3.0, kind: 'crate', color: 0x334155 },
      { id: 'hy_c7', x: 0, y: 0, z: -24, w: 10, h: 3.3, d: 3.2, kind: 'crate', color: 0x334155 },
      { id: 'hy_c8', x: 0, y: 0, z: 24, w: 10, h: 3.3, d: 3.2, kind: 'crate', color: 0x1e3a8a },
      { id: 'hy_c9', x: -24, y: 0, z: 0, w: 3.2, h: 3.3, d: 10, kind: 'crate', color: 0x9a3412 },
      { id: 'hy_c10', x: 24, y: 0, z: 0, w: 3.2, h: 3.3, d: 10, kind: 'crate', color: 0x155e75 },
      { id: 'hy_tw1', x: -28, y: 0, z: -24, w: 3.2, h: 8.8, d: 3.2, kind: 'tower' },
      { id: 'hy_tw2', x: 28, y: 0, z: 24, w: 3.2, h: 8.8, d: 3.2, kind: 'tower' },
      { id: 'hy_tw3', x: 28, y: 0, z: -24, w: 3.2, h: 8.8, d: 3.2, kind: 'tower' },
      { id: 'hy_tw4', x: -28, y: 0, z: 24, w: 3.2, h: 8.8, d: 3.2, kind: 'tower' },
    ],
    chests: [
      { id: 'hy_ch1', x: 0, y: 0.4, z: 0, rotY: 0 },
      { id: 'hy_ch2', x: -12, y: 0, z: 0, rotY: Math.PI / 2 },
      { id: 'hy_ch3', x: 12, y: 0, z: 0, rotY: -Math.PI / 2 },
      { id: 'hy_ch4', x: 0, y: 0, z: -15, rotY: 0 },
      { id: 'hy_ch5', x: 0, y: 0, z: 15, rotY: Math.PI },
      { id: 'hy_ch6', x: 22, y: 0, z: -19, rotY: 0 },
      { id: 'hy_ch7', x: -22, y: 0, z: 19, rotY: Math.PI },
      { id: 'hy_ch8', x: -22, y: 0, z: -19, rotY: 0 },
    ],
  },

  salt_flats: {
    id: 'salt_flats',
    name: 'Salt Flats',
    subtitle: 'Long-Range Proving Ground',
    theme: {
      swatchHex: '#e2e8f0',
      skyTop: 0x3b82c4,
      skyMid: 0xa1ccf0,
      skyHorizon: 0xf7f2e8,
      sunDir: [0.3, 0.72, -0.62],
      sunColor: 0xffffff,
      sunIntensity: 2.35,
      hemiSky: 0xdbeafe,
      hemiGround: 0xcbd5e1,
      hemiIntensity: 1.05,
      rimColor: 0xffffff,
      fogColor: 0xebe6dc,
      fogDensity: 0.0068,
      groundTint: 0xf4f0e8,
      groundRoughness: 0.88,
      laneColor: 0x808791,
      cliffTint: 0xd6d3cd,
      boulderTintHsl: [0.1, 0.08, 0.78],
      shrubColor: 0x9ca38c,
      showShrubs: false,
      dustColor: 0xffffff,
      concreteTint: 0xd1d5db,
      accentColor: 0xeab308,
    },
    boxes: [
      { id: 'sf_pad', x: 0, y: 0, z: 0, w: 10, h: 0.5, d: 10, kind: 'platform' },
      { id: 'sf_ob', x: 0, y: 0.5, z: 0, w: 2.6, h: 9.5, d: 2.6, kind: 'tower' },
      { id: 'sf_b1', x: -12, y: 0, z: -8, w: 6.5, h: 1.5, d: 1.2, kind: 'bunker' },
      { id: 'sf_b2', x: 12, y: 0, z: -8, w: 6.5, h: 1.5, d: 1.2, kind: 'bunker' },
      { id: 'sf_b3', x: -12, y: 0, z: 8, w: 6.5, h: 1.5, d: 1.2, kind: 'bunker' },
      { id: 'sf_b4', x: 12, y: 0, z: 8, w: 6.5, h: 1.5, d: 1.2, kind: 'bunker' },
      { id: 'sf_b5', x: 0, y: 0, z: -22, w: 8.0, h: 1.5, d: 1.2, kind: 'bunker' },
      { id: 'sf_b6', x: 0, y: 0, z: 22, w: 8.0, h: 1.5, d: 1.2, kind: 'bunker' },
      { id: 'sf_c1', x: -24, y: 0, z: -20, w: 5.5, h: 2.2, d: 3.0, kind: 'crate', color: 0x64748b },
      { id: 'sf_c2', x: 24, y: 0, z: -20, w: 5.5, h: 2.2, d: 3.0, kind: 'crate', color: 0xea580c },
      { id: 'sf_c3', x: -24, y: 0, z: 20, w: 5.5, h: 2.2, d: 3.0, kind: 'crate', color: 0x0284c7 },
      { id: 'sf_c4', x: 24, y: 0, z: 20, w: 5.5, h: 2.2, d: 3.0, kind: 'crate', color: 0x64748b },
    ],
    chests: [
      { id: 'sf_ch1', x: 0, y: 0.5, z: 3.8, rotY: 0 },
      { id: 'sf_ch2', x: 0, y: 0.5, z: -3.8, rotY: Math.PI },
      { id: 'sf_ch3', x: 24, y: 0, z: 0, rotY: -Math.PI / 2 },
      { id: 'sf_ch4', x: -24, y: 0, z: 0, rotY: Math.PI / 2 },
      { id: 'sf_ch5', x: 16, y: 0, z: -25, rotY: 0 },
      { id: 'sf_ch6', x: -16, y: 0, z: -25, rotY: 0 },
      { id: 'sf_ch7', x: 16, y: 0, z: 25, rotY: Math.PI },
      { id: 'sf_ch8', x: -16, y: 0, z: 25, rotY: Math.PI },
    ],
  },

  sirocco_dunes: {
    id: 'sirocco_dunes',
    name: 'Sirocco Dunes',
    subtitle: 'Red Sand Citadel',
    theme: {
      swatchHex: '#ea580c',
      skyTop: 0x7a3418,
      skyMid: 0xc9703c,
      skyHorizon: 0xf2b579,
      sunDir: [-0.62, 0.3, -0.72],
      sunColor: 0xffd2a1,
      sunIntensity: 2.3,
      hemiSky: 0xf6c38e,
      hemiGround: 0x803d1f,
      hemiIntensity: 0.92,
      rimColor: 0xffaa66,
      fogColor: 0xd98f5b,
      fogDensity: 0.011,
      groundTint: 0xeb9b6c,
      groundRoughness: 0.95,
      laneColor: 0x7a4b32,
      cliffTint: 0xd97348,
      boulderTintHsl: [0.045, 0.55, 0.42],
      shrubColor: 0x785630,
      showShrubs: true,
      dustColor: 0xffd7ad,
      concreteTint: 0xc49576,
      accentColor: 0xf97316,
    },
    boxes: [
      { id: 'sd_pad', x: 0, y: 0, z: 0, w: 12, h: 0.45, d: 12, kind: 'platform' },
      { id: 'sd_w1', x: -9, y: 0, z: 0, w: 2.2, h: 3.4, d: 14, kind: 'wall' },
      { id: 'sd_w2', x: 9, y: 0, z: 0, w: 2.2, h: 3.4, d: 14, kind: 'wall' },
      { id: 'sd_tw1', x: 0, y: 0, z: -20, w: 4.0, h: 7.2, d: 4.0, kind: 'tower' },
      { id: 'sd_tw2', x: 0, y: 0, z: 20, w: 4.0, h: 7.2, d: 4.0, kind: 'tower' },
      { id: 'sd_bk_nw', x: -20, y: 0, z: -18, w: 8, h: 2.5, d: 1.8, kind: 'bunker' },
      { id: 'sd_bk_ne', x: 20, y: 0, z: -18, w: 8, h: 2.5, d: 1.8, kind: 'bunker' },
      { id: 'sd_bk_sw', x: -20, y: 0, z: 18, w: 8, h: 2.5, d: 1.8, kind: 'bunker' },
      { id: 'sd_bk_se', x: 20, y: 0, z: 18, w: 8, h: 2.5, d: 1.8, kind: 'bunker' },
      { id: 'sd_c1', x: -24, y: 0, z: 0, w: 3.6, h: 2.8, d: 6.5, kind: 'crate', color: 0x9a3412 },
      { id: 'sd_c2', x: 24, y: 0, z: 0, w: 3.6, h: 2.8, d: 6.5, kind: 'crate', color: 0x7c2d12 },
      { id: 'sd_w_n', x: 0, y: 0, z: -10, w: 5.5, h: 1.6, d: 1.2, kind: 'bunker' },
      { id: 'sd_w_s', x: 0, y: 0, z: 10, w: 5.5, h: 1.6, d: 1.2, kind: 'bunker' },
    ],
    chests: [
      { id: 'sd_ch1', x: 0, y: 0.45, z: 0, rotY: 0 },
      { id: 'sd_ch2', x: -17, y: 0, z: 0, rotY: Math.PI / 2 },
      { id: 'sd_ch3', x: 17, y: 0, z: 0, rotY: -Math.PI / 2 },
      { id: 'sd_ch4', x: 0, y: 0, z: -27, rotY: 0 },
      { id: 'sd_ch5', x: 0, y: 0, z: 27, rotY: Math.PI },
      { id: 'sd_ch6', x: 28, y: 0, z: -12, rotY: 0 },
      { id: 'sd_ch7', x: -28, y: 0, z: 12, rotY: Math.PI },
      { id: 'sd_ch8', x: 26, y: 0, z: 26, rotY: 0 },
    ],
  },

  lunar_basin: {
    id: 'lunar_basin',
    name: 'Lunar Basin',
    subtitle: 'Orbital Crater Station',
    theme: {
      swatchHex: '#a855f7',
      skyTop: 0x050712,
      skyMid: 0x0d152c,
      skyHorizon: 0x243456,
      sunDir: [0.68, 0.36, -0.64],
      sunColor: 0xeef4ff,
      sunIntensity: 2.55,
      hemiSky: 0x6b85b8,
      hemiGround: 0x2a2f3a,
      hemiIntensity: 0.72,
      rimColor: 0x93c5fd,
      fogColor: 0x1a243b,
      fogDensity: 0.0085,
      groundTint: 0x9ca3af,
      groundRoughness: 0.92,
      laneColor: 0x3b4252,
      cliffTint: 0x737b87,
      boulderTintHsl: [0.62, 0.05, 0.45],
      shrubColor: 0x475569,
      showShrubs: false,
      dustColor: 0xc4b5fd,
      concreteTint: 0xd1d5db,
      accentColor: 0xa855f7,
    },
    boxes: [
      { id: 'lb_pad', x: 0, y: 0, z: 0, w: 14, h: 0.5, d: 14, kind: 'platform' },
      { id: 'lb_b1', x: 0, y: 0.5, z: -5, w: 4.5, h: 1.8, d: 1.1, kind: 'bunker' },
      { id: 'lb_b2', x: 0, y: 0.5, z: 5, w: 4.5, h: 1.8, d: 1.1, kind: 'bunker' },
      { id: 'lb_tw1', x: 18, y: 0, z: 0, w: 3.6, h: 6.2, d: 3.6, kind: 'tower' },
      { id: 'lb_tw2', x: -18, y: 0, z: 0, w: 3.6, h: 6.2, d: 3.6, kind: 'tower' },
      { id: 'lb_tw3', x: 0, y: 0, z: -18, w: 3.6, h: 6.2, d: 3.6, kind: 'tower' },
      { id: 'lb_tw4', x: 0, y: 0, z: 18, w: 3.6, h: 6.2, d: 3.6, kind: 'tower' },
      { id: 'lb_c1', x: 18, y: 0, z: -18, w: 5.8, h: 2.6, d: 5.8, kind: 'crate', color: 0x334155 },
      { id: 'lb_c2', x: -18, y: 0, z: -18, w: 5.8, h: 2.6, d: 5.8, kind: 'crate', color: 0x4338ca },
      { id: 'lb_c3', x: 18, y: 0, z: 18, w: 5.8, h: 2.6, d: 5.8, kind: 'crate', color: 0x4338ca },
      { id: 'lb_c4', x: -18, y: 0, z: 18, w: 5.8, h: 2.6, d: 5.8, kind: 'crate', color: 0x334155 },
      { id: 'lb_w1', x: 29, y: 0, z: 0, w: 1.8, h: 2.8, d: 9.5, kind: 'wall' },
      { id: 'lb_w2', x: -29, y: 0, z: 0, w: 1.8, h: 2.8, d: 9.5, kind: 'wall' },
    ],
    chests: [
      { id: 'lb_ch1', x: 0, y: 0.5, z: 0, rotY: 0 },
      { id: 'lb_ch2', x: 11, y: 0, z: -11, rotY: -Math.PI / 4 },
      { id: 'lb_ch3', x: -11, y: 0, z: -11, rotY: Math.PI / 4 },
      { id: 'lb_ch4', x: 11, y: 0, z: 11, rotY: (-3 * Math.PI) / 4 },
      { id: 'lb_ch5', x: -11, y: 0, z: 11, rotY: (3 * Math.PI) / 4 },
      { id: 'lb_ch6', x: 0, y: 0, z: -27, rotY: 0 },
      { id: 'lb_ch7', x: 0, y: 0, z: 27, rotY: Math.PI },
      { id: 'lb_ch8', x: 25, y: 0, z: 10, rotY: -Math.PI / 2 },
    ],
  },
};

export const MAP_LIST: MapDefinition[] = Object.values(MAPS);

export function getMapDef(mapId?: string): MapDefinition {
  if (mapId && mapId in MAPS) {
    return MAPS[mapId as MapId];
  }
  return MAPS.iron_mesa;
}

export function groundHeightAtBoxes(boxes: ArenaBox[], x: number, z: number): number {
  let h = 0;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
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
  t: number;
  x: number;
  y: number;
  z: number;
}

export function raycastBoxes(
  boxes: ArenaBox[],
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

  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (b.kind === 'platform') continue;

    const minX = b.x - b.w * 0.5;
    const maxX = b.x + b.w * 0.5;
    const minY = b.y;
    const maxY = b.y + b.h;
    const minZ = b.z - b.d * 0.5;
    const maxZ = b.z + b.d * 0.5;

    let tmin = 0.0;
    let tmax = closestT;

    if (Math.abs(dx) < 1e-8) {
      if (ox < minX || ox > maxX) continue;
    } else {
      const invD = 1 / dx;
      let t1 = (minX - ox) * invD;
      let t2 = (maxX - ox) * invD;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (Math.abs(dy) < 1e-8) {
      if (oy < minY || oy > maxY) continue;
    } else {
      const invD = 1 / dy;
      let t1 = (minY - oy) * invD;
      let t2 = (maxY - oy) * invD;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (Math.abs(dz) < 1e-8) {
      if (oz < minZ || oz > maxZ) continue;
    } else {
      const invD = 1 / dz;
      let t1 = (minZ - oz) * invD;
      let t2 = (maxZ - oz) * invD;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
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
