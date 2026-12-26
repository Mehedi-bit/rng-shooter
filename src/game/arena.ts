import * as THREE from 'three';
import { PLAYER_RADIUS } from '../shared/protocol';
import {
  MAP_ARENA_HALF_SIZE,
  getMapDef,
  groundHeightAtBoxes,
  type MapId,
  type MapTheme,
} from '../shared/maps';
import type { ProceduralTexturePack } from './textures';

export interface ArenaBuildResult {
  group: THREE.Group;
  shootableMeshes: THREE.Object3D[];
  radarDishes: THREE.Object3D[];
  dustPoints: THREE.Points;
  theme: MapTheme;
}

export function buildArenaForMap(
  mapId: MapId,
  textures: ProceduralTexturePack,
): ArenaBuildResult {
  const mapDef = getMapDef(mapId);
  const { theme, boxes } = mapDef;
  const group = new THREE.Group();
  const shootableMeshes: THREE.Object3D[] = [];
  const radarDishes: THREE.Object3D[] = [];

  // Deterministic PRNG per map so each arena has its own consistent cliff/boulder layout
  let seed = 4201;
  for (let i = 0; i < mapDef.id.length; i++) {
    seed = (seed * 31 + mapDef.id.charCodeAt(i)) % 2147483647;
  }
  const rand = () => {
    seed = (seed * 48271) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // 1. Custom GLSL Sky Dome themed per map (plus starfield glints for orbital Lunar Basin)
  const isSpaceSky = theme.skyTop < 0x101020;
  const skyGeo = new THREE.SphereGeometry(280, 28, 18);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: new THREE.Color(theme.skyTop) },
      midColor: { value: new THREE.Color(theme.skyMid) },
      horizonColor: { value: new THREE.Color(theme.skyHorizon) },
      sunColor: { value: new THREE.Color(theme.sunColor) },
      sunDir: {
        value: new THREE.Vector3(theme.sunDir[0], theme.sunDir[1], theme.sunDir[2]).normalize(),
      },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunColor;
      uniform vec3 sunDir;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
        col = mix(col, topColor, smoothstep(0.22, 0.82, h));
        float sunDot = max(dot(dir, sunDir), 0.0);
        col += sunColor * pow(sunDot, 24.0) * 0.42;
        col += mix(sunColor, vec3(1.0), 0.5) * smoothstep(0.9965, 0.9992, sunDot) * 1.35;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyMesh);

  // Subtle starfield Points for dark orbital / dusk skies (single draw call)
  if (isSpaceSky) {
    const starCount = 320;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const u = rand();
      const v = rand();
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(Math.max(0.12, 1 - v * 0.88));
      const r = 240;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xe2e8f0,
      size: 1.5,
      transparent: true,
      opacity: 0.85,
      fog: false,
      depthWrite: false,
    });
    group.add(new THREE.Points(starGeo, starMat));
  }

  // 2. Expansive themed ground plane fading into fog
  const groundMat = new THREE.MeshStandardMaterial({
    color: theme.groundTint,
    map: textures.sandAlbedo,
    bumpMap: textures.sandBump,
    bumpScale: 0.08,
    roughness: theme.groundRoughness,
    metalness: 0.03,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(340, 340), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);
  shootableMeshes.push(ground);

  // 3. Tactical lanes radiating from center (offset y=0.025 to prevent Z-fighting)
  const laneMat = new THREE.MeshStandardMaterial({
    color: theme.laneColor,
    roughness: 0.88,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const laneNS = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 56), laneMat);
  laneNS.rotation.x = -Math.PI / 2;
  laneNS.position.y = 0.025;
  laneNS.receiveShadow = true;
  const laneEW = new THREE.Mesh(new THREE.PlaneGeometry(56, 5.6), laneMat);
  laneEW.rotation.x = -Math.PI / 2;
  laneEW.position.y = 0.026;
  laneEW.receiveShadow = true;
  group.add(laneNS, laneEW);

  // Shared materials for tactical arena structures
  const padMat = new THREE.MeshStandardMaterial({
    color: theme.concreteTint,
    map: textures.padAlbedo,
    roughness: 0.72,
    metalness: 0.14,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: theme.concreteTint,
    map: textures.concreteAlbedo,
    roughness: 0.82,
    metalness: 0.08,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x2a313b,
    metalness: 0.78,
    roughness: 0.34,
  });
  const brushedSteelMat = new THREE.MeshStandardMaterial({
    color: 0x8f98a3,
    metalness: 0.85,
    roughness: 0.24,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: theme.accentColor,
    emissive: theme.accentColor,
    emissiveIntensity: 0.78,
    roughness: 0.3,
  });

  // Shared crate material cache per color to minimize material allocations
  const crateMatCache = new Map<number, THREE.MeshStandardMaterial>();
  const getCrateMat = (colorHex: number) => {
    let m = crateMatCache.get(colorHex);
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color: colorHex,
        bumpMap: textures.crateBump,
        bumpScale: 0.08,
        roughness: 0.52,
        metalness: 0.48,
      });
      crateMatCache.set(colorHex, m);
    }
    return m;
  };

  // Shared hazard bollard geometries
  const postGeo = new THREE.CylinderGeometry(0.18, 0.24, 0.9, 8);
  const capGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.16, 8);

  // 4. Construct every box from mapDef.boxes with composite industrial detail
  for (const box of boxes) {
    const cx = box.x;
    const cy = box.y + box.h * 0.5;
    const cz = box.z;

    if (box.kind === 'platform') {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(box.w, box.h, box.d), padMat);
      pad.position.set(cx, cy, cz);
      pad.receiveShadow = true;
      pad.castShadow = false;
      group.add(pad);
      shootableMeshes.push(pad);

      // Corner hazard bollards around landing pad
      const offsets = [
        [-box.w / 2 + 0.45, -box.d / 2 + 0.45],
        [box.w / 2 - 0.45, -box.d / 2 + 0.45],
        [-box.w / 2 + 0.45, box.d / 2 - 0.45],
        [box.w / 2 - 0.45, box.d / 2 - 0.45],
      ];
      for (const [ox, oz] of offsets) {
        const post = new THREE.Mesh(postGeo, darkSteelMat);
        post.position.set(cx + ox, box.y + box.h + 0.45, cz + oz);
        post.castShadow = true;
        const cap = new THREE.Mesh(capGeo, accentMat);
        cap.position.set(cx + ox, box.y + box.h + 0.95, cz + oz);
        group.add(post, cap);
      }
    } else if (box.kind === 'crate') {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(box.w, box.h, box.d),
        getCrateMat(box.color || 0x475569),
      );
      mesh.position.set(cx, cy, cz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      shootableMeshes.push(mesh);

      const rimTop = new THREE.Mesh(
        new THREE.BoxGeometry(box.w + 0.12, 0.18, box.d + 0.12),
        darkSteelMat,
      );
      rimTop.position.set(cx, box.y + box.h - 0.06, cz);
      const rimBot = new THREE.Mesh(
        new THREE.BoxGeometry(box.w + 0.12, 0.18, box.d + 0.12),
        darkSteelMat,
      );
      rimBot.position.set(cx, box.y + 0.09, cz);
      group.add(rimTop, rimBot);
    } else if (box.kind === 'bunker' || box.kind === 'wall') {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(box.w, box.h, box.d), concreteMat);
      mesh.position.set(cx, cy, cz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      shootableMeshes.push(mesh);

      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(box.w + 0.24, 0.22, box.d + 0.24),
        darkSteelMat,
      );
      cap.position.set(cx, box.y + box.h + 0.06, cz);
      cap.castShadow = true;
      group.add(cap);
    } else if (box.kind === 'tower') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(box.w, box.h, box.d), concreteMat);
      base.position.set(cx, cy, cz);
      base.castShadow = true;
      base.receiveShadow = true;
      group.add(base);
      shootableMeshes.push(base);

      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(box.w + 1.5, 0.48, box.d + 1.5),
        darkSteelMat,
      );
      deck.position.set(cx, box.y + box.h + 0.24, cz);
      deck.castShadow = true;
      group.add(deck);

      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 3.2, 8), brushedSteelMat);
      mast.position.set(cx, box.y + box.h + 2.0, cz);
      group.add(mast);

      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), accentMat);
      beacon.position.set(cx, box.y + box.h + 3.65, cz);
      group.add(beacon);

      const dishPivot = new THREE.Group();
      dishPivot.position.set(cx, box.y + box.h + 2.8, cz);
      const dish = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 0.15, 0.35, 10),
        brushedSteelMat,
      );
      dish.rotation.z = Math.PI / 2 - 0.35;
      dish.position.x = 0.25;
      dishPivot.add(dish);
      group.add(dishPivot);
      radarDishes.push(dishPivot);
    }
  }

  // 5. Natural Tiered Perimeter Cliffs / Crater Rim / Ridge Walls
  const cliffMat = new THREE.MeshStandardMaterial({
    color: theme.cliffTint,
    map: textures.cliffAlbedo,
    roughness: 0.92,
    metalness: 0.03,
  });
  const cliffCount = 36;
  for (let i = 0; i < cliffCount; i++) {
    const angle = (i / cliffCount) * Math.PI * 2;
    const dist = MAP_ARENA_HALF_SIZE + 9 + rand() * 8;
    const w = 12 + rand() * 10;
    const h = (mapId === 'salt_flats' ? 6 : 11) + rand() * (mapId === 'salt_flats' ? 9 : 18);
    const geo = new THREE.CylinderGeometry(w * 0.48, w * 0.72, h, 7);
    const rock = new THREE.Mesh(geo, cliffMat);
    rock.position.set(Math.cos(angle) * dist, h * 0.5 - 1.2, Math.sin(angle) * dist);
    rock.rotation.y = rand() * Math.PI;
    rock.scale.set(1.0 + rand() * 0.35, 1, 0.75 + rand() * 0.35);
    rock.receiveShadow = true;
    rock.castShadow = i % 2 === 0;
    group.add(rock);
  }

  // Distant towering horizon formations for parallax
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2 + 0.14;
    const dist = 105 + rand() * 48;
    const h = (mapId === 'salt_flats' ? 14 : 28) + rand() * (mapId === 'salt_flats' ? 18 : 34);
    const r = 16 + rand() * 20;
    const mesa = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.65, r, h, 8), cliffMat);
    mesa.position.set(Math.cos(angle) * dist, h * 0.5 - 2, Math.sin(angle) * dist);
    mesa.rotation.y = rand() * Math.PI;
    group.add(mesa);
  }

  // 6. Instanced Perimeter Boulders (Single draw call!)
  const boulderGeo = new THREE.DodecahedronGeometry(1.0, 0);
  const boulderMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.04,
  });
  const boulderCount = 64;
  const boulders = new THREE.InstancedMesh(boulderGeo, boulderMat, boulderCount);
  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();
  const [bH, bS, bL] = theme.boulderTintHsl;
  for (let i = 0; i < boulderCount; i++) {
    const a = rand() * Math.PI * 2;
    const r = MAP_ARENA_HALF_SIZE - 4 + rand() * 14;
    const sx = 0.6 + rand() * 1.9;
    const sy = 0.45 + rand() * 1.1;
    const sz = 0.6 + rand() * 1.7;
    dummy.position.set(Math.cos(a) * r, sy * 0.4, Math.sin(a) * r);
    dummy.rotation.set(rand() * 1.2, rand() * Math.PI * 2, rand() * 1.2);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    boulders.setMatrixAt(i, dummy.matrix);
    colorTmp.setHSL(bH + (rand() - 0.5) * 0.03, bS, Math.max(0.1, Math.min(0.92, bL + (rand() - 0.5) * 0.14)));
    boulders.setColorAt(i, colorTmp);
  }
  boulders.instanceMatrix.needsUpdate = true;
  if (boulders.instanceColor) boulders.instanceColor.needsUpdate = true;
  boulders.computeBoundingSphere();
  boulders.receiveShadow = true;
  group.add(boulders);

  // 7. Instanced Biome Scrub / Foliage Tufts (when enabled for the map)
  if (theme.showShrubs) {
    const shrubGeo = new THREE.IcosahedronGeometry(0.55, 0);
    const shrubMat = new THREE.MeshStandardMaterial({
      color: theme.shrubColor,
      roughness: 0.92,
      metalness: 0.02,
    });
    const baseShrubHsl = { h: 0, s: 0, l: 0 };
    new THREE.Color(theme.shrubColor).getHSL(baseShrubHsl);
    const shrubCount = mapId === 'verdant_ruins' ? 96 : 72;
    const shrubs = new THREE.InstancedMesh(shrubGeo, shrubMat, shrubCount);
    for (let i = 0; i < shrubCount; i++) {
      const a = rand() * Math.PI * 2;
      const r = 14 + rand() * 34;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const s = (mapId === 'verdant_ruins' ? 0.6 : 0.45) + rand() * 0.65;
      dummy.position.set(x, 0.2 * s, z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(s * 1.25, s * 0.72, s * 1.25);
      dummy.updateMatrix();
      shrubs.setMatrixAt(i, dummy.matrix);
      colorTmp.setHSL(
        baseShrubHsl.h + (rand() - 0.5) * 0.05,
        Math.min(0.6, baseShrubHsl.s + (rand() - 0.5) * 0.08),
        Math.max(0.14, Math.min(0.75, baseShrubHsl.l + (rand() - 0.5) * 0.12)),
      );
      shrubs.setColorAt(i, colorTmp);
    }
    shrubs.instanceMatrix.needsUpdate = true;
    if (shrubs.instanceColor) shrubs.instanceColor.needsUpdate = true;
    shrubs.computeBoundingSphere();
    group.add(shrubs);
  }

  // 8. Atmospheric Biome Particles (dust / snow / embers / spores — single Points draw call)
  const dustCount = 260;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (rand() - 0.5) * 96;
    dustPositions[i * 3 + 1] = 0.6 + rand() * 14;
    dustPositions[i * 3 + 2] = (rand() - 0.5) * 96;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    color: theme.dustColor,
    size: mapId === 'frost_ridge' ? 0.3 : 0.22,
    map: textures.sparkSoft,
    transparent: true,
    opacity: mapId === 'obsidian_caldera' ? 0.62 : 0.44,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  group.add(dustPoints);

  return { group, shootableMeshes, radarDishes, dustPoints, theme };
}

export function disposeArenaGroup(group: THREE.Group) {
  const seenGeo = new Set<THREE.BufferGeometry>();
  const seenMat = new Set<THREE.Material>();
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh | THREE.Points;
    if (mesh.geometry && !seenGeo.has(mesh.geometry)) {
      seenGeo.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (!seenMat.has(m)) {
          seenMat.add(m);
          m.dispose();
        }
      }
    }
  });
}

// Fast horizontal AABB circle collision matching the active map's boxes
export function resolvePlayerCollisionsForMap(mapId: MapId, pos: THREE.Vector3): number {
  const boxes = getMapDef(mapId).boxes;
  const maxBound = MAP_ARENA_HALF_SIZE - 1.2;
  pos.x = Math.max(-maxBound, Math.min(maxBound, pos.x));
  pos.z = Math.max(-maxBound, Math.min(maxBound, pos.z));

  const floorY = groundHeightAtBoxes(boxes, pos.x, pos.z);
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (b.kind === 'platform') continue;
    if (pos.y >= b.y + b.h - 0.1) continue;

    const halfW = b.w * 0.5;
    const halfD = b.d * 0.5;
    const closestX = Math.max(b.x - halfW, Math.min(pos.x, b.x + halfW));
    const closestZ = Math.max(b.z - halfD, Math.min(pos.z, b.z + halfD));
    const dx = pos.x - closestX;
    const dz = pos.z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < PLAYER_RADIUS * PLAYER_RADIUS) {
      if (distSq > 0.00001) {
        const dist = Math.sqrt(distSq);
        const push = PLAYER_RADIUS - dist;
        pos.x += (dx / dist) * push;
        pos.z += (dz / dist) * push;
      } else {
        const penX = halfW + PLAYER_RADIUS - Math.abs(pos.x - b.x);
        const penZ = halfD + PLAYER_RADIUS - Math.abs(pos.z - b.z);
        if (penX < penZ) {
          pos.x += pos.x < b.x ? -penX : penX;
        } else {
          pos.z += pos.z < b.z ? -penZ : penZ;
        }
      }
    }
  }
  return floorY;
}
