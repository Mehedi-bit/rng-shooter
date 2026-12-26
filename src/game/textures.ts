import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, anisotropy || 4);
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTexturePack {
  sandAlbedo: THREE.CanvasTexture;
  sandBump: THREE.CanvasTexture;
  padAlbedo: THREE.CanvasTexture;
  crateBump: THREE.CanvasTexture;
  cliffAlbedo: THREE.CanvasTexture;
  concreteAlbedo: THREE.CanvasTexture;
  shadowBlob: THREE.CanvasTexture;
  sparkSoft: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTexturePack {
  // 1. Desert sandstone floor albedo + subtle wind ripples
  const [sandC, sctx] = makeCanvas(512, 512);
  sctx.fillStyle = '#c89d72';
  sctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin((y / 512) * Math.PI * 16) * 0.5 + 0.5;
    const alpha = 0.04 + wave * 0.06;
    sctx.fillStyle = wave > 0.5 ? `rgba(232,199,156,${alpha})` : `rgba(148,104,68,${alpha})`;
    sctx.fillRect(0, y, 512, 2);
  }
  // Organic sand grain & pebbles
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 4200; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 0.6 + rand() * 2.2;
    sctx.fillStyle = rand() > 0.5 ? 'rgba(242,218,184,0.22)' : 'rgba(116,78,48,0.22)';
    sctx.fillRect(x, y, r, r);
  }
  // Subtle dusty grid seams for scale readability
  sctx.strokeStyle = 'rgba(120,82,52,0.14)';
  sctx.lineWidth = 2;
  sctx.strokeRect(0, 0, 512, 512);

  // Sand bump
  const [sbC, sbctx] = makeCanvas(256, 256);
  sbctx.fillStyle = '#808080';
  sbctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const w = Math.floor(110 + Math.sin((y / 256) * Math.PI * 16) * 28);
    sbctx.fillStyle = `rgb(${w},${w},${w})`;
    sbctx.fillRect(0, y, 256, 2);
  }

  // 2. Center landing pad concrete
  const [padC, pctx] = makeCanvas(512, 512);
  pctx.fillStyle = '#474e57';
  pctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2800; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    pctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    pctx.fillRect(x, y, 2, 2);
  }
  // Panel grid
  pctx.strokeStyle = 'rgba(20,24,30,0.55)';
  pctx.lineWidth = 4;
  for (let i = 0; i <= 512; i += 128) {
    pctx.beginPath();
    pctx.moveTo(i, 0);
    pctx.lineTo(i, 512);
    pctx.stroke();
    pctx.beginPath();
    pctx.moveTo(0, i);
    pctx.lineTo(512, i);
    pctx.stroke();
  }
  // Hazard border
  pctx.strokeStyle = '#d97706';
  pctx.lineWidth = 14;
  pctx.strokeRect(20, 20, 472, 472);
  pctx.strokeStyle = 'rgba(245,158,11,0.55)';
  pctx.lineWidth = 6;
  pctx.beginPath();
  pctx.arc(256, 256, 172, 0, Math.PI * 2);
  pctx.stroke();
  pctx.beginPath();
  pctx.arc(256, 256, 118, 0, Math.PI * 2);
  pctx.setLineDash([18, 12]);
  pctx.stroke();
  pctx.setLineDash([]);

  // 3. Corrugated shipping container bump
  const [crateC, cctx] = makeCanvas(256, 256);
  cctx.fillStyle = '#787878';
  cctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    cctx.fillStyle = '#a8a8a8';
    cctx.fillRect(x + 2, 14, 7, 228);
    cctx.fillStyle = '#4f4f4f';
    cctx.fillRect(x + 9, 14, 5, 228);
  }
  // Frame rim
  cctx.strokeStyle = '#c8c8c8';
  cctx.lineWidth = 12;
  cctx.strokeRect(6, 6, 244, 244);

  // 4. Layered Canyon Cliff Strata
  const [cliffC, clctx] = makeCanvas(512, 512);
  const strataColors = ['#a6623e', '#945232', '#be7c52', '#82462a', '#c98a5f', '#7a3f26'];
  let sy = 0;
  while (sy < 512) {
    const bandH = 12 + Math.floor(rand() * 36);
    clctx.fillStyle = strataColors[Math.floor(rand() * strataColors.length)];
    clctx.fillRect(0, sy, 512, bandH);
    clctx.fillStyle = 'rgba(0,0,0,0.12)';
    clctx.fillRect(0, sy + bandH - 2, 512, 2);
    sy += bandH;
  }
  for (let i = 0; i < 2000; i++) {
    clctx.fillStyle = rand() > 0.5 ? 'rgba(255,220,180,0.08)' : 'rgba(40,18,10,0.12)';
    clctx.fillRect(rand() * 512, rand() * 512, 10 + rand() * 24, 2 + rand() * 3);
  }

  // 5. Industrial concrete wall/bunker
  const [concC, cnctx] = makeCanvas(256, 256);
  cnctx.fillStyle = '#737982';
  cnctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    cnctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
    cnctx.fillRect(rand() * 256, rand() * 256, 3, 3);
  }
  cnctx.strokeStyle = 'rgba(30,36,42,0.45)';
  cnctx.lineWidth = 3;
  cnctx.strokeRect(4, 4, 248, 120);
  cnctx.strokeRect(4, 132, 248, 120);
  // Subtle amber safety stripe near bottom
  cnctx.fillStyle = '#d97706';
  cnctx.fillRect(0, 224, 256, 12);

  // 6. Soft radial contact shadow
  const [shC, shctx] = makeCanvas(128, 128);
  const grad = shctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(28, 18, 10, 0.55)');
  grad.addColorStop(0.55, 'rgba(28, 18, 10, 0.22)');
  grad.addColorStop(1, 'rgba(28, 18, 10, 0)');
  shctx.fillStyle = grad;
  shctx.fillRect(0, 0, 128, 128);

  // 7. Soft glow spark texture
  const [spC, spctx] = makeCanvas(64, 64);
  const sgrad = spctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  sgrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  sgrad.addColorStop(0.35, 'rgba(255, 220, 140, 0.7)');
  sgrad.addColorStop(1, 'rgba(255, 180, 60, 0)');
  spctx.fillStyle = sgrad;
  spctx.fillRect(0, 0, 64, 64);

  const sandAlbedo = finalizeTexture(sandC, 22, 22, maxAnisotropy, true);
  const sandBump = finalizeTexture(sbC, 22, 22, maxAnisotropy, false);
  const padAlbedo = finalizeTexture(padC, 1, 1, maxAnisotropy, true);
  const crateBump = finalizeTexture(crateC, 2, 1, maxAnisotropy, false);
  const cliffAlbedo = finalizeTexture(cliffC, 4, 2, maxAnisotropy, true);
  const concreteAlbedo = finalizeTexture(concC, 1, 1, maxAnisotropy, true);

  const shadowBlob = new THREE.CanvasTexture(shC);
  shadowBlob.colorSpace = THREE.SRGBColorSpace;
  const sparkSoft = new THREE.CanvasTexture(spC);
  sparkSoft.colorSpace = THREE.SRGBColorSpace;

  return {
    sandAlbedo,
    sandBump,
    padAlbedo,
    crateBump,
    cliffAlbedo,
    concreteAlbedo,
    shadowBlob,
    sparkSoft,
    dispose() {
      sandAlbedo.dispose();
      sandBump.dispose();
      padAlbedo.dispose();
      crateBump.dispose();
      cliffAlbedo.dispose();
      concreteAlbedo.dispose();
      shadowBlob.dispose();
      sparkSoft.dispose();
    },
  };
}
