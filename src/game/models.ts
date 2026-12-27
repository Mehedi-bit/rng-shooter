import * as THREE from 'three';
import { RARITY_CONFIG, type EmoteId, type Rarity, type WeaponId } from '../shared/protocol';

// Shared reusable PBR materials to minimize shader compilation & draw overhead
export function createWeaponViewmodel(weaponId: WeaponId, rarity: Rarity): THREE.Group {
  const root = new THREE.Group();
  const rColor = RARITY_CONFIG[rarity].num;

  const gunmetal = new THREE.MeshStandardMaterial({
    color: 0x262d36,
    metalness: 0.78,
    roughness: 0.34,
  });
  const brushedSteel = new THREE.MeshStandardMaterial({
    color: 0x8b95a1,
    metalness: 0.88,
    roughness: 0.22,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: 0x1e2024,
    metalness: 0.08,
    roughness: 0.86,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: rColor,
    metalness: 0.55,
    roughness: 0.28,
    emissive: rColor,
    emissiveIntensity:
      rarity === 'common'
        ? 0.12
        : rarity === 'rare'
          ? 0.35
          : rarity === 'epic'
            ? 0.55
            : rarity === 'legendary'
              ? 0.78
              : 1.05,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: rColor,
    transparent: true,
    opacity: 0.42,
    roughness: 0.05,
    metalness: 0.1,
    emissive: rColor,
    emissiveIntensity: 0.45,
  });

  if (weaponId === 'carbine') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.54), gunmetal);
    receiver.position.set(0, 0, -0.2);
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.092, 0.38), brushedSteel);
    shroud.position.set(0, 0.012, -0.58);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.42, 10), gunmetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.016, -0.78);
    const brake = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.022, 0.09, 8), brushedSteel);
    brake.rotation.x = Math.PI / 2;
    brake.position.set(0, 0.016, -0.98);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.018, 0.44), accentMat);
    rail.position.set(0, 0.072, -0.28);
    const opticFrame = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.058, 0.09), gunmetal);
    opticFrame.position.set(0, 0.105, -0.18);
    const opticLens = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.042), glassMat);
    opticLens.position.set(0, 0.106, -0.134);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.21, 0.095), gripMat);
    mag.position.set(0, -0.14, -0.28);
    mag.rotation.x = 0.2;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.16, 0.078), gripMat);
    grip.position.set(0, -0.11, -0.02);
    grip.rotation.x = -0.26;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.116, 0.024, 0.26), accentMat);
    stripe.position.set(0, 0.015, -0.22);
    root.add(receiver, shroud, barrel, brake, rail, opticFrame, opticLens, mag, grip, stripe);
  } else if (weaponId === 'shotgun') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.15, 0.44), gunmetal);
    receiver.position.set(0, 0, -0.18);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.68, 12), brushedSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.045, -0.62);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.56, 10), gunmetal);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, -0.015, -0.56);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.095, 0.22), gripMat);
    pump.position.set(0, -0.025, -0.52);
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.03, 0.42), accentMat);
    shield.position.set(0, 0.082, -0.5);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.17, 0.09), gripMat);
    grip.position.set(0, -0.12, 0.0);
    grip.rotation.x = -0.35;
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.034, 0.08, 10), accentMat);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, 0.045, -0.96);
    root.add(receiver, barrel, tube, pump, shield, grip, muzzle);
  } else if (weaponId === 'smg') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.145, 0.36), gunmetal);
    body.position.set(0, 0, -0.16);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 10), brushedSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.44);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.07, 14), gripMat);
    drum.rotation.x = Math.PI / 2;
    drum.position.set(0, -0.12, -0.22);
    const sideAccent = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.034, 0.24), accentMat);
    sideAccent.position.set(0, 0.032, -0.18);
    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.05, 0.075), gunmetal);
    optic.position.set(0, 0.096, -0.14);
    const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.042, 0.036), glassMat);
    lens.position.set(0, 0.096, -0.102);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.14, 0.07), gripMat);
    grip.position.set(0, -0.1, -0.02);
    grip.rotation.x = -0.22;
    root.add(body, barrel, drum, sideAccent, optic, lens, grip);
  } else if (weaponId === 'railgun') {
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.44), gunmetal);
    stock.position.set(0, 0, -0.16);
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.055, 0.78), brushedSteel);
    railL.position.set(-0.046, 0.015, -0.68);
    const railR = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.055, 0.78), brushedSteel);
    railR.position.set(0.046, 0.015, -0.68);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 0.74), accentMat);
    core.position.set(0, 0.015, -0.66);
    const coil1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.088, 0.042), gunmetal);
    coil1.position.set(0, 0.015, -0.45);
    const coil2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.088, 0.042), gunmetal);
    coil2.position.set(0, 0.015, -0.66);
    const coil3 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.088, 0.042), gunmetal);
    coil3.position.set(0, 0.015, -0.87);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.28, 12), gunmetal);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.115, -0.2);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.026, 12), glassMat);
    lens.position.set(0, 0.115, -0.058);
    root.add(stock, railL, railR, core, coil1, coil2, coil3, scope, lens);
  } else if (weaponId === 'launcher' || weaponId === 'flak') {
    // Rotary Launcher / Flak Cannon
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.42), gunmetal);
    frame.position.set(0, -0.02, -0.18);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.2, weaponId === 'flak' ? 12 : 8), brushedSteel);
    drum.rotation.x = Math.PI / 2;
    drum.position.set(0, 0.02, -0.26);
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(weaponId === 'flak' ? 0.072 : 0.055, 0.06, weaponId === 'flak' ? 0.56 : 0.46, 12),
      gunmetal,
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.04, -0.58);
    const muzzle = new THREE.Mesh(new THREE.TorusGeometry(weaponId === 'flak' ? 0.075 : 0.058, 0.015, 8, 14), accentMat);
    muzzle.position.set(0, 0.04, weaponId === 'flak' ? -0.86 : -0.81);
    const gauge = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.024, 0.18), accentMat);
    gauge.position.set(0, 0.12, -0.26);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.16, 0.08), gripMat);
    grip.position.set(0, -0.13, -0.02);
    grip.rotation.x = -0.26;
    root.add(frame, drum, barrel, muzzle, gauge, grip);
  } else if (weaponId === 'pistol') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.082, 0.36), brushedSteel);
    slide.position.set(0, 0.04, -0.22);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.048, 0.3), gunmetal);
    frame.position.set(0, -0.01, -0.19);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.12, 10), gunmetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.04, -0.43);
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.024, 0.04), accentMat);
    sight.position.set(0, 0.09, -0.34);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.18, 0.078), gripMat);
    grip.position.set(0, -0.1, -0.06);
    grip.rotation.x = -0.25;
    root.add(slide, frame, barrel, sight, grip);
  } else if (weaponId === 'burst') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.128, 0.56), gunmetal);
    body.position.set(0, 0, -0.24);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.52, 10), brushedSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.015, -0.74);
    const carry = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.052, 0.32), gunmetal);
    carry.position.set(0, 0.092, -0.24);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.026, 0.3), accentMat);
    stripe.position.set(0, 0.016, -0.28);
    const optic = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.16, 10), gunmetal);
    optic.rotation.x = Math.PI / 2;
    optic.position.set(0, 0.135, -0.22);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.021, 10), glassMat);
    lens.position.set(0, 0.135, -0.138);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.2, 0.088), gripMat);
    mag.position.set(0, -0.13, -0.32);
    mag.rotation.x = 0.22;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.15, 0.075), gripMat);
    grip.position.set(0, -0.11, -0.02);
    grip.rotation.x = -0.24;
    root.add(body, barrel, carry, stripe, optic, lens, mag, grip);
  } else if (weaponId === 'lmg') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.155, 0.62), gunmetal);
    body.position.set(0, 0, -0.26);
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.105, 0.42), brushedSteel);
    shroud.position.set(0, 0.02, -0.68);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.36, 10), gunmetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.98);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.12, 14), gripMat);
    drum.rotation.x = Math.PI / 2;
    drum.position.set(0, -0.15, -0.28);
    const accent = new THREE.Mesh(new THREE.BoxGeometry(0.142, 0.028, 0.38), accentMat);
    accent.position.set(0, 0.04, -0.32);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.16, 0.08), gripMat);
    grip.position.set(0, -0.12, -0.02);
    grip.rotation.x = -0.25;
    root.add(body, shroud, barrel, drum, accent, grip);
  } else if (weaponId === 'sniper') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.12, 0.64), gunmetal);
    chassis.position.set(0, -0.01, -0.26);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.96, 12), brushedSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.024, -0.92);
    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.026, 0.24, 10), gunmetal);
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(0, 0.024, -1.4);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.38, 12), gunmetal);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.115, -0.26);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.032, 12), glassMat);
    lens.position.set(0, 0.115, -0.068);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.02, 0.48), accentMat);
    rail.position.set(0, 0.058, -0.34);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.15, 0.078), gripMat);
    grip.position.set(0, -0.11, -0.02);
    grip.rotation.x = -0.24;
    root.add(chassis, barrel, suppressor, scope, lens, rail, grip);
  } else if (weaponId === 'auto_shotgun') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.155, 0.5), gunmetal);
    body.position.set(0, 0.01, -0.22);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.04, 0.54, 12), brushedSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.036, -0.66);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.1, 14), accentMat);
    drum.rotation.x = Math.PI / 2;
    drum.position.set(0, -0.12, -0.28);
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.42), accentMat);
    shroud.position.set(0, 0.095, -0.45);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.16, 0.085), gripMat);
    grip.position.set(0, -0.11, -0.02);
    grip.rotation.x = -0.28;
    root.add(body, barrel, drum, shroud, grip);
  } else if (weaponId === 'plasma') {
    const shell = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.138, 0.58), brushedSteel);
    shell.position.set(0, 0, -0.26);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.52, 12), accentMat);
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 0.016, -0.58);
    const muzzle = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.012, 8, 14), accentMat);
    muzzle.position.set(0, 0.016, -0.84);
    const finTop = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.038, 0.44), gunmetal);
    finTop.position.set(0, 0.092, -0.32);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.15, 0.08), gripMat);
    grip.position.set(0, -0.12, -0.02);
    grip.rotation.x = -0.24;
    root.add(shell, core, muzzle, finTop, grip);
  } else if (weaponId === 'minigun') {
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.135, 0.42, 12), gunmetal);
    housing.rotation.x = Math.PI / 2;
    housing.position.set(0, -0.04, -0.24);
    const offsets = [
      [0.042, 0.042],
      [-0.042, 0.042],
      [0.042, -0.042],
      [-0.042, -0.042],
      [0, 0.06],
      [0, -0.06],
    ];
    for (const [bx, by] of offsets) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.72, 6), brushedSteel);
      b.rotation.x = Math.PI / 2;
      b.position.set(bx, by - 0.04, -0.72);
      root.add(b);
    }
    const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.06, 12), accentMat);
    clamp.rotation.x = Math.PI / 2;
    clamp.position.set(0, -0.04, -0.92);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.2), gripMat);
    handle.position.set(0, 0.11, -0.22);
    root.add(housing, clamp, handle);
  } else if (weaponId === 'grapple') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.44), gunmetal);
    body.position.set(0, 0, -0.22);
    const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.12, 12), accentMat);
    spool.rotation.z = Math.PI / 2;
    spool.position.set(0, -0.04, -0.28);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.36, 8), brushedSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.03, -0.58);
    const prongGeo = new THREE.ConeGeometry(0.018, 0.16, 4);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const p = new THREE.Mesh(prongGeo, accentMat);
      p.position.set(Math.cos(a) * 0.048, 0.03 + Math.sin(a) * 0.048, -0.78);
      p.rotation.x = -Math.PI / 2;
      root.add(p);
    }
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.16, 0.08), gripMat);
    grip.position.set(0, -0.11, -0.02);
    grip.rotation.x = -0.24;
    root.add(body, spool, barrel, grip);
  } else if (weaponId === 'shock_bow' || weaponId === 'bounce_pad' || weaponId === 'repulsor') {
    const isBounce = weaponId === 'bounce_pad';
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.46), gunmetal);
    base.position.set(0, 0, -0.22);
    const emitter = new THREE.Mesh(
      new THREE.TorusGeometry(isBounce ? 0.09 : 0.078, 0.02, 8, 16),
      accentMat,
    );
    emitter.position.set(0, 0.02, -0.64);
    const emitter2 = new THREE.Mesh(
      new THREE.TorusGeometry(isBounce ? 0.06 : 0.052, 0.014, 8, 14),
      brushedSteel,
    );
    emitter2.position.set(0, 0.02, -0.5);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), glassMat);
    core.position.set(0, 0.02, -0.56);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.054, 0.36, 10), brushedSteel);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.02, -0.4);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.08), gripMat);
    grip.position.set(0, -0.12, -0.02);
    grip.rotation.x = -0.24;
    root.add(base, emitter, emitter2, core, tube, grip);
  } else if (weaponId === 'jet_pack') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.36), gunmetal);
    frame.position.set(0, -0.02, -0.24);
    const podGeo = new THREE.CylinderGeometry(0.05, 0.065, 0.42, 10);
    const podL = new THREE.Mesh(podGeo, brushedSteel);
    podL.rotation.x = Math.PI / 2;
    podL.position.set(-0.08, 0.02, -0.34);
    const podR = new THREE.Mesh(podGeo, brushedSteel);
    podR.rotation.x = Math.PI / 2;
    podR.position.set(0.08, 0.02, -0.34);
    const nozGeo = new THREE.ConeGeometry(0.058, 0.12, 10);
    const nozL = new THREE.Mesh(nozGeo, accentMat);
    nozL.rotation.x = Math.PI / 2;
    nozL.position.set(-0.08, 0.02, -0.58);
    const nozR = new THREE.Mesh(nozGeo, accentMat);
    nozR.rotation.x = Math.PI / 2;
    nozR.position.set(0.08, 0.02, -0.58);
    root.add(frame, podL, podR, nozL, nozR);
  } else if (weaponId === 'blink_blade') {
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.24, 10), gripMat);
    hilt.rotation.x = Math.PI / 2 - 0.35;
    hilt.position.set(0, -0.05, -0.1);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.06), brushedSteel);
    guard.position.set(0, 0.0, -0.2);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.06, 0.68), accentMat);
    blade.position.set(0, 0.06, -0.54);
    blade.rotation.x = 0.15;
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.02, 0.72), glassMat);
    edge.position.set(0, 0.09, -0.56);
    edge.rotation.x = 0.15;
    root.add(hilt, guard, blade, edge);
  } else if (weaponId === 'dual_smg') {
    for (const sx of [-0.14, 0.04]) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.3), gunmetal);
      body.position.set(sx, 0, -0.2);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.22, 8), brushedSteel);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(sx, 0.02, -0.44);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.17, 0.06), gripMat);
      mag.position.set(sx, -0.12, -0.22);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.024, 0.18), accentMat);
      stripe.position.set(sx, 0.028, -0.22);
      root.add(body, barrel, mag, stripe);
    }
  } else if (weaponId === 'deagle' || weaponId === 'revolver' || weaponId === 'plasma_pistol') {
    const isRev = weaponId === 'revolver';
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.095, 0.42), brushedSteel);
    slide.position.set(0, 0.045, -0.26);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.056, 0.34), gunmetal);
    frame.position.set(0, -0.01, -0.21);
    if (isRev) {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.11, 8), gunmetal);
      cyl.rotation.x = Math.PI / 2;
      cyl.position.set(0, 0.03, -0.22);
      root.add(cyl);
    }
    const muzzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.18, 10),
      weaponId === 'plasma_pistol' ? accentMat : gunmetal,
    );
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, 0.045, -0.52);
    const accent = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.022, 0.24), accentMat);
    accent.position.set(0, 0.048, -0.26);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.19, 0.085), gripMat);
    grip.position.set(0, -0.11, -0.05);
    grip.rotation.x = -0.26;
    root.add(slide, frame, muzzle, accent, grip);
  } else if (weaponId === 'double_barrel' || weaponId === 'sawed_off' || weaponId === 'flechette') {
    const len = weaponId === 'sawed_off' ? 0.42 : weaponId === 'double_barrel' ? 0.66 : 0.72;
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.36), gunmetal);
    receiver.position.set(0, 0, -0.16);
    for (const bx of [-0.036, 0.036]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, len, 10), brushedSteel);
      b.rotation.x = Math.PI / 2;
      b.position.set(bx, 0.04, -0.28 - len * 0.45);
      root.add(b);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.026, len * 0.7), accentMat);
    rail.position.set(0, 0.075, -0.28 - len * 0.35);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.17, 0.09), gripMat);
    grip.position.set(0, -0.12, 0);
    grip.rotation.x = -0.34;
    root.add(receiver, rail, grip);
  } else if (weaponId === 'rpg' || weaponId === 'cluster_launcher' || weaponId === 'grenade_pistol') {
    const isPocket = weaponId === 'grenade_pistol';
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(isPocket ? 0.052 : 0.068, isPocket ? 0.052 : 0.074, isPocket ? 0.42 : 0.96, 12),
      gunmetal,
    );
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.04, isPocket ? -0.38 : -0.52);
    const warhead = new THREE.Mesh(
      new THREE.ConeGeometry(isPocket ? 0.048 : 0.088, isPocket ? 0.14 : 0.28, 10),
      accentMat,
    );
    warhead.rotation.x = -Math.PI / 2;
    warhead.position.set(0, 0.04, isPocket ? -0.64 : -1.06);
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(isPocket ? 0.058 : 0.078, isPocket ? 0.058 : 0.078, 0.09, 12),
      brushedSteel,
    );
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.04, isPocket ? -0.42 : -0.72);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.17, 0.085), gripMat);
    grip.position.set(0, -0.12, -0.06);
    grip.rotation.x = -0.26;
    root.add(tube, warhead, band, grip);
  } else if (weaponId === 'heavy_sniper' || weaponId === 'bolt_sniper' || weaponId === 'marksman') {
    const isHeavy = weaponId === 'heavy_sniper';
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(isHeavy ? 0.115 : 0.095, 0.13, 0.68), gunmetal);
    chassis.position.set(0, -0.01, -0.28);
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(isHeavy ? 0.024 : 0.018, isHeavy ? 0.028 : 0.022, isHeavy ? 1.15 : 0.92, 12),
      brushedSteel,
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.025, isHeavy ? -1.0 : -0.88);
    const brake = new THREE.Mesh(new THREE.BoxGeometry(isHeavy ? 0.09 : 0.055, 0.046, 0.16), accentMat);
    brake.position.set(0, 0.025, isHeavy ? -1.56 : -1.34);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.4, 12), gunmetal);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.118, -0.28);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.032, 12), glassMat);
    lens.position.set(0, 0.118, -0.078);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.15, 0.08), gripMat);
    grip.position.set(0, -0.11, -0.02);
    grip.rotation.x = -0.24;
    root.add(chassis, barrel, brake, scope, lens, grip);
  } else if (
    weaponId === 'laser_rifle' ||
    weaponId === 'ion_cannon' ||
    weaponId === 'tesla' ||
    weaponId === 'cryo_rifle' ||
    weaponId === 'acid_sprayer' ||
    weaponId === 'gatling_laser'
  ) {
    const isHeavy = weaponId === 'ion_cannon' || weaponId === 'gatling_laser';
    const body = new THREE.Mesh(new THREE.BoxGeometry(isHeavy ? 0.15 : 0.112, isHeavy ? 0.155 : 0.132, 0.56), brushedSteel);
    body.position.set(0, 0, -0.26);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(isHeavy ? 0.048 : 0.03, isHeavy ? 0.048 : 0.03, 0.62, 12), accentMat);
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 0.02, -0.62);
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(isHeavy ? 0.072 : 0.048, 0.012, 8, 14), gunmetal);
      ring.position.set(0, 0.02, -0.45 - i * 0.18);
      root.add(ring);
    }
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.24, 10), glassMat);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(0, -0.11, -0.26);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.15, 0.08), gripMat);
    grip.position.set(0, -0.11, -0.02);
    grip.rotation.x = -0.24;
    root.add(body, core, tank, grip);
  } else if (weaponId === 'harpoon') {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.095, 0.78), gunmetal);
    rail.position.set(0, 0, -0.34);
    const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 1.05, 8), brushedSteel);
    spear.rotation.x = Math.PI / 2;
    spear.position.set(0, 0.06, -0.58);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.2, 6), accentMat);
    tip.rotation.x = -Math.PI / 2;
    tip.position.set(0, 0.06, -1.16);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.15, 0.08), gripMat);
    grip.position.set(0, -0.1, -0.04);
    grip.rotation.x = -0.24;
    root.add(rail, spear, tip, grip);
  } else if (weaponId === 'bullpup' || weaponId === 'battle_rifle' || weaponId === 'ak_rifle' || weaponId === 'silenced_smg') {
    const isSil = weaponId === 'silenced_smg';
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.132, isSil ? 0.42 : 0.56), gunmetal);
    receiver.position.set(0, 0, -0.22);
    const barrelLen = isSil ? 0.36 : weaponId === 'battle_rifle' ? 0.58 : 0.44;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(isSil ? 0.028 : 0.018, isSil ? 0.028 : 0.018, barrelLen, 10), isSil ? gripMat : brushedSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.018, -0.5 - barrelLen * 0.45);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.114, 0.028, 0.3), accentMat);
    stripe.position.set(0, 0.02, -0.24);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.22, 0.09), gripMat);
    mag.position.set(0, -0.13, weaponId === 'bullpup' ? -0.02 : -0.32);
    mag.rotation.x = weaponId === 'ak_rifle' ? 0.34 : 0.18;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.15, 0.078), gripMat);
    grip.position.set(0, -0.11, -0.02);
    grip.rotation.x = -0.24;
    root.add(receiver, barrel, stripe, mag, grip);
  } else {
    // Crossbow (Volt Bow)
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.74), gunmetal);
    rail.position.set(0, 0, -0.34);
    const limbL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.065), brushedSteel);
    limbL.position.set(-0.18, 0.015, -0.62);
    limbL.rotation.y = 0.28;
    const limbR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.065), brushedSteel);
    limbR.position.set(0.18, 0.015, -0.62);
    limbR.rotation.y = -0.28;
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 6), accentMat);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(0, 0.055, -0.48);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.15, 0.08), gripMat);
    grip.position.set(0, -0.1, -0.04);
    grip.rotation.x = -0.22;
    root.add(rail, limbL, limbR, bolt, grip);
  }

  return root;
}

export interface ChestVisual {
  group: THREE.Group;
  lidPivot: THREE.Group;
  beacon: THREE.Mesh;
  holoOrb: THREE.Mesh;
  trimMat: THREE.MeshStandardMaterial;
  coreMat: THREE.MeshStandardMaterial;
  beaconMat: THREE.MeshBasicMaterial;
  openProgress: number;
}

export function createLootChestModel(initialRarity: Rarity, shadowTex: THREE.Texture): ChestVisual {
  const group = new THREE.Group();
  const rColor = RARITY_CONFIG[initialRarity].num;

  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x2c333d,
    metalness: 0.65,
    roughness: 0.42,
  });
  const latchMat = new THREE.MeshStandardMaterial({
    color: 0xb98d4b,
    metalness: 0.88,
    roughness: 0.25,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: rColor,
    metalness: 0.5,
    roughness: 0.28,
    emissive: rColor,
    emissiveIntensity: 0.85,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: rColor,
    emissive: rColor,
    emissiveIntensity: 1.4,
    roughness: 0.15,
    metalness: 0.2,
  });

  // Pedestal base sitting flush at y=0
  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.14, 1.18), baseMat);
  pedestal.position.y = 0.07;
  pedestal.receiveShadow = true;

  // Armored chest body
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.62, 0.92), baseMat);
  body.position.y = 0.45;
  body.castShadow = true;
  body.receiveShadow = true;

  // Brass corner bands
  const bandL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.65, 0.98), latchMat);
  bandL.position.set(-0.52, 0.45, 0);
  const bandR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.65, 0.98), latchMat);
  bandR.position.set(0.52, 0.45, 0);

  // Rarity trim bar on front & back
  const trimFront = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.09, 0.04), trimMat);
  trimFront.position.set(0, 0.58, 0.46);
  const trimBack = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.09, 0.04), trimMat);
  trimBack.position.set(0, 0.58, -0.46);

  // Glowing inner tray
  const innerTray = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.1, 0.74), coreMat);
  innerTray.position.y = 0.73;

  // Hinged Lid Pivot at back top edge
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.76, -0.46);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.24, 0.96), baseMat);
  lid.position.set(0, 0.12, 0.46);
  lid.castShadow = true;
  const lidRidge = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.08, 0.58), latchMat);
  lidRidge.position.set(0, 0.26, 0.46);
  const lidClasp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.08), trimMat);
  lidClasp.position.set(0, 0.06, 0.95);
  lidPivot.add(lid, lidRidge, lidClasp);

  // Floating rarity crystal above chest
  const holoOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), coreMat);
  holoOrb.position.set(0, 1.55, 0);

  // Soft vertical beacon cone (additive, depthWrite off)
  const beaconMat = new THREE.MeshBasicMaterial({
    color: rColor,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.72, 11, 12, 1, true), beaconMat);
  beacon.position.y = 5.9;

  // Contact shadow grounding
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 1.9),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;

  group.add(shadow, pedestal, body, bandL, bandR, trimFront, trimBack, innerTray, lidPivot, holoOrb, beacon);

  return {
    group,
    lidPivot,
    beacon,
    holoOrb,
    trimMat,
    coreMat,
    beaconMat,
    openProgress: 0,
  };
}

export interface CharacterRig {
  group: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  weaponMount: THREE.Group;
  hitFlashMat: THREE.MeshStandardMaterial;
  hitboxMesh: THREE.Mesh;
  headHitboxMesh: THREE.Mesh;
  emoteRing: THREE.Mesh;
  emoteRingMat: THREE.MeshBasicMaterial;
  walkPhase: number;
}

export function createCharacterRig(
  armorColor: number,
  visorColor: number,
  shadowTex: THREE.Texture,
  entityId: string,
  entityKind: 'player' | 'bot',
): CharacterRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 0.92;
  group.add(body);

  const armorMat = new THREE.MeshStandardMaterial({
    color: armorColor,
    metalness: 0.42,
    roughness: 0.44,
  });
  const undersuitMat = new THREE.MeshStandardMaterial({
    color: 0x22272f,
    metalness: 0.15,
    roughness: 0.82,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    metalness: 0.82,
    roughness: 0.24,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: visorColor,
    emissive: visorColor,
    emissiveIntensity: 0.65,
    metalness: 0.9,
    roughness: 0.12,
  });

  // Torso chest plate + waist
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.64, 0.36), armorMat);
  torso.position.y = 0.18;
  torso.castShadow = true;
  const waist = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.22, 0.3), undersuitMat);
  waist.position.y = -0.18;
  const chestCore = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.08), trimMat);
  chestCore.position.set(0, 0.24, 0.19);
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.2), undersuitMat);
  backpack.position.set(0, 0.2, -0.24);
  const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.14, 8), visorMat);
  thruster.position.set(0, -0.02, -0.26);

  // Head + Visor
  const head = new THREE.Group();
  head.position.y = 0.66;
  const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.38), armorMat);
  helmet.castShadow = true;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.1), visorMat);
  visor.position.set(0, 0.02, 0.17);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.3), trimMat);
  fin.position.set(0, 0.2, -0.02);
  head.add(helmet, visor, fin);

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.42, 0.42, 0);
  const lPauldron = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.28), trimMat);
  const lArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.56, 0.18), undersuitMat);
  lArmMesh.position.y = -0.26;
  lArmMesh.castShadow = true;
  leftArm.add(lPauldron, lArmMesh);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.42, 0.42, 0);
  const rPauldron = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.28), trimMat);
  const rArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.56, 0.18), undersuitMat);
  rArmMesh.position.y = -0.26;
  rArmMesh.castShadow = true;
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0, -0.44, 0.2);
  const gunBody = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.58), trimMat);
  gunBody.position.z = 0.24;
  weaponMount.add(gunBody);
  rightArm.add(rPauldron, rArmMesh, weaponMount);

  // Legs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.17, -0.24, 0);
  const lLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.64, 0.23), armorMat);
  lLegMesh.position.y = -0.32;
  lLegMesh.castShadow = true;
  const lBoot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.3), undersuitMat);
  lBoot.position.set(0, -0.62, 0.04);
  leftLeg.add(lLegMesh, lBoot);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.17, -0.24, 0);
  const rLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.64, 0.23), armorMat);
  rLegMesh.position.y = -0.32;
  rLegMesh.castShadow = true;
  const rBoot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.3), undersuitMat);
  rBoot.position.set(0, -0.62, 0.04);
  rightLeg.add(rLegMesh, rBoot);

  body.add(torso, waist, chestCore, backpack, thruster, head, leftArm, rightArm, leftLeg, rightLeg);

  // Grounding contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 1.45),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  group.add(shadow);

  // Emote ground shockwave ring
  const emoteRingMat = new THREE.MeshBasicMaterial({
    color: visorColor,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const emoteRing = new THREE.Mesh(new THREE.RingGeometry(0.65, 0.92, 24), emoteRingMat);
  emoteRing.rotation.x = -Math.PI / 2;
  emoteRing.position.y = 0.08;
  group.add(emoteRing);

  // Dedicated invisible raycast hitboxes (fast collision!)
  const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitboxMesh = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.45, 0.85), hitboxMat);
  hitboxMesh.position.y = 0.82;
  hitboxMesh.userData = { entityId, entityKind, headshot: false };

  const headHitboxMesh = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.5, 0.54), hitboxMat);
  headHitboxMesh.position.y = 1.64;
  headHitboxMesh.userData = { entityId, entityKind, headshot: true };
  group.add(hitboxMesh, headHitboxMesh);

  return {
    group,
    body,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weaponMount,
    hitFlashMat: armorMat,
    hitboxMesh,
    headHitboxMesh,
    emoteRing,
    emoteRingMat,
    walkPhase: 0,
  };
}

export interface DroneRig {
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  hitboxMesh: THREE.Mesh;
  bodyMat: THREE.MeshStandardMaterial;
}

export function createDroneRig(entityId: string): DroneRig {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x2f3640,
    metalness: 0.78,
    roughness: 0.28,
  });
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    metalness: 0.45,
    roughness: 0.36,
  });
  const opticMat = new THREE.MeshStandardMaterial({
    color: 0xff4444,
    emissive: 0xff2222,
    emissiveIntensity: 1.5,
    roughness: 0.1,
  });

  const shell = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 1), hullMat);
  shell.scale.set(1.15, 0.72, 1.15);
  shell.castShadow = true;

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 0.22, 8), bodyMat);
  cap.position.y = 0.28;

  const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.06, 8, 20), hullMat);
  ringMesh.rotation.x = Math.PI / 2;

  const finL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.58, 0.32), bodyMat);
  finL.position.set(-0.78, 0.06, 0);
  const finR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.58, 0.32), bodyMat);
  finR.position.set(0.78, 0.06, 0);

  const coreMesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), opticMat);
  coreMesh.position.set(0, 0, 0.44);

  const hitboxMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.92, 8, 8),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitboxMesh.userData = { entityId, entityKind: 'bot', headshot: true };

  group.add(shell, cap, ringMesh, finL, finR, coreMesh, hitboxMesh);
  return { group, coreMesh, ringMesh, hitboxMesh, bodyMat };
}

// Expressive procedural animation for all 6 emotes + walk/idle
export function animateCharacterRig(
  rig: CharacterRig,
  dt: number,
  speed: number,
  pitch: number,
  activeEmote: EmoteId | null,
  elapsedTime: number,
) {
  if (activeEmote) {
    rig.emoteRingMat.opacity = 0.38 + Math.sin(elapsedTime * 8) * 0.2;
    const rs = 1.0 + ((elapsedTime * 1.4) % 1) * 0.85;
    rig.emoteRing.scale.set(rs, rs, 1);
  } else {
    rig.emoteRingMat.opacity = THREE.MathUtils.damp(rig.emoteRingMat.opacity, 0, 10, dt);
    rig.emoteRing.scale.set(1, 1, 1);
  }

  // Reset base pose targets gently
  rig.body.position.y = 0.92;
  rig.body.rotation.set(0, 0, 0);
  rig.head.rotation.set(pitch * 0.45, 0, 0);

  if (activeEmote === 'wave') {
    rig.emoteRingMat.color.setHex(0x38bdf8);
    rig.leftArm.rotation.set(0.15, 0, 0.12);
    rig.rightArm.rotation.set(0, 0, -2.55 + Math.sin(elapsedTime * 12) * 0.42);
    rig.head.rotation.z = Math.sin(elapsedTime * 6) * 0.12;
    rig.leftLeg.rotation.x = 0;
    rig.rightLeg.rotation.x = 0;
    rig.weaponMount.visible = false;
  } else if (activeEmote === 'salute') {
    rig.emoteRingMat.color.setHex(0xe2e8f0);
    rig.leftArm.rotation.set(0, 0, 0.08);
    rig.rightArm.rotation.set(-1.35, 0.35, -1.65);
    rig.body.rotation.x = -0.04;
    rig.leftLeg.rotation.x = 0;
    rig.rightLeg.rotation.x = 0;
    rig.weaponMount.visible = false;
  } else if (activeEmote === 'dance') {
    rig.emoteRingMat.color.setHex(0xf59e0b);
    const beat = elapsedTime * 10;
    rig.body.position.y = 0.92 + Math.abs(Math.sin(beat)) * 0.24;
    rig.body.rotation.z = Math.sin(beat * 0.5) * 0.16;
    rig.body.rotation.y = Math.sin(beat * 0.5) * 0.42;
    rig.leftArm.rotation.set(Math.sin(beat) * 0.9, 0, 0.8 + Math.cos(beat) * 0.7);
    rig.rightArm.rotation.set(-Math.sin(beat) * 0.9, 0, -0.8 - Math.cos(beat) * 0.7);
    rig.leftLeg.rotation.x = Math.sin(beat) * 0.45;
    rig.rightLeg.rotation.x = -Math.sin(beat) * 0.45;
    rig.head.rotation.y = -Math.sin(beat * 0.5) * 0.3;
    rig.weaponMount.visible = false;
  } else if (activeEmote === 'flex') {
    rig.emoteRingMat.color.setHex(0xfb7185);
    const pulse = Math.sin(elapsedTime * 8) * 0.14;
    rig.leftArm.rotation.set(-0.35, 0, 1.5 + pulse);
    rig.rightArm.rotation.set(-0.35, 0, -1.5 - pulse);
    rig.body.rotation.x = -0.14;
    rig.body.position.y = 0.96 + Math.abs(pulse) * 0.12;
    rig.leftLeg.rotation.z = -0.14;
    rig.rightLeg.rotation.z = 0.14;
    rig.weaponMount.visible = false;
  } else if (activeEmote === 'gg') {
    rig.emoteRingMat.color.setHex(0x4ade80);
    const hop = Math.abs(Math.sin(elapsedTime * 7.5));
    rig.body.position.y = 0.92 + hop * 0.5;
    rig.leftArm.rotation.set(-2.6, 0, 0.28 + Math.sin(elapsedTime * 10) * 0.2);
    rig.rightArm.rotation.set(-2.6, 0, -0.28 - Math.sin(elapsedTime * 10) * 0.2);
    rig.leftLeg.rotation.x = -hop * 0.35;
    rig.rightLeg.rotation.x = -hop * 0.35;
    rig.weaponMount.visible = false;
  } else if (activeEmote === 'taunt') {
    rig.emoteRingMat.color.setHex(0xc084fc);
    rig.leftArm.rotation.set(0.15, 0, 0.4);
    rig.rightArm.rotation.set(-1.35 + Math.sin(elapsedTime * 11) * 0.45, -0.25, -0.25);
    rig.body.rotation.y = 0.35;
    rig.head.rotation.z = -0.14;
    rig.leftLeg.rotation.x = 0.22;
    rig.rightLeg.rotation.x = -0.22;
    rig.weaponMount.visible = false;
  } else {
    rig.weaponMount.visible = true;
    rig.leftLeg.rotation.z = 0;
    rig.rightLeg.rotation.z = 0;
    if (speed > 0.35) {
      rig.walkPhase += dt * Math.min(13, 4 + speed * 0.75);
      const s = Math.sin(rig.walkPhase);
      rig.leftLeg.rotation.x = s * 0.65;
      rig.rightLeg.rotation.x = -s * 0.65;
      rig.leftArm.rotation.set(-s * 0.4, 0, 0.12);
      rig.rightArm.rotation.set(-1.35 + pitch * 0.8 + s * 0.08, 0, -0.08);
      rig.body.position.y = 0.92 + Math.abs(Math.cos(rig.walkPhase)) * 0.07;
    } else {
      const breath = Math.sin(elapsedTime * 2.4) * 0.03;
      rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 10, dt);
      rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 10, dt);
      rig.leftArm.rotation.set(breath, 0, 0.12);
      rig.rightArm.rotation.set(-1.35 + pitch * 0.8 + breath, 0, -0.08);
    }
  }
}
