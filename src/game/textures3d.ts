import * as THREE from 'three';

export interface ProceduralTextureSet {
  woodFloor: THREE.CanvasTexture;
  woodFloorBump: THREE.CanvasTexture;
  woodFloorRough: THREE.CanvasTexture;
  hallWood: THREE.CanvasTexture;
  rugCrimson: THREE.CanvasTexture;
  stoneFloor: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  wallpaper: THREE.CanvasTexture;
  wallpaperBump: THREE.CanvasTexture;
  ceilingGrime: THREE.CanvasTexture;
  brickWall: THREE.CanvasTexture;
  chalkFloor: THREE.CanvasTexture;
  doorWood: THREE.CanvasTexture;
  doorIron: THREE.CanvasTexture;
  clockFace: THREE.CanvasTexture;
  portraitA: THREE.CanvasTexture;
  portraitB: THREE.CanvasTexture;
  windowRain: THREE.CanvasTexture;
  uvGlyph: THREE.CanvasTexture;
  paperTex: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function drawGrimeOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number, alpha = 0.28): void {
  for (let i = 0; i < 42; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 10 + rand() * 52;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const dark = rand() > 0.22;
    g.addColorStop(0, dark ? `rgba(10, 12, 9, ${alpha * (0.4 + rand() * 0.6)})` : `rgba(68, 72, 52, ${alpha * 0.35})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const all: THREE.CanvasTexture[] = [];
  const reg = (t: THREE.CanvasTexture) => {
    all.push(t);
    return t;
  };
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Damp aged wood floorboards (albedo + bump + roughness)
  const [wfC, wf] = makeCanvas(256, 256);
  const [wfbC, wfb] = makeCanvas(256, 256);
  const [wfrC, wfr] = makeCanvas(256, 256);
  const rw = seededRand(1987);
  wf.fillStyle = '#33261d';
  wf.fillRect(0, 0, 256, 256);
  wfb.fillStyle = '#808080';
  wfb.fillRect(0, 0, 256, 256);
  wfr.fillStyle = '#c8c8c8';
  wfr.fillRect(0, 0, 256, 256);
  const planks = 6;
  const ph = 256 / planks;
  for (let p = 0; p < planks; p++) {
    const y0 = p * ph;
    const tone = Math.floor((rw() - 0.5) * 20);
    wf.fillStyle = `rgb(${54 + tone}, ${38 + Math.floor(tone * 0.7)}, ${27 + Math.floor(tone * 0.5)})`;
    wf.fillRect(0, y0 + 2, 256, ph - 3);
    // Plank joint
    const jointX = Math.floor(rw() * 200) + 28;
    wf.fillStyle = '#140f0b';
    wf.fillRect(0, y0, 256, 2.5);
    wf.fillRect(jointX, y0, 2, ph);
    wfb.fillStyle = '#202020';
    wfb.fillRect(0, y0, 256, 3);
    wfb.fillRect(jointX, y0, 2, ph);
    // Wood grain streaks
    for (let s = 0; s < 26; s++) {
      const sy = y0 + 3 + rw() * (ph - 6);
      wf.fillStyle = rw() > 0.5 ? 'rgba(20,12,8,0.34)' : 'rgba(92,68,48,0.18)';
      wf.fillRect(0, sy, 256, 1 + rw() * 1.5);
      wfb.fillStyle = rw() > 0.5 ? 'rgba(105,105,105,0.4)' : 'rgba(155,155,155,0.35)';
      wfb.fillRect(0, sy, 256, 1);
    }
    // Nail heads
    wf.fillStyle = '#1c1816';
    wf.fillRect(jointX - 6, y0 + 7, 2.5, 2.5);
    wf.fillRect(jointX - 6, y0 + ph - 9, 2.5, 2.5);
    wf.fillRect(jointX + 5, y0 + 7, 2.5, 2.5);
    wf.fillRect(jointX + 5, y0 + ph - 9, 2.5, 2.5);
  }
  // Damp puddle roughness patches (L4D wet-floor specular glint!)
  for (let i = 0; i < 6; i++) {
    const px = rw() * 256;
    const py = rw() * 256;
    const pr = 22 + rw() * 44;
    const gr = wfr.createRadialGradient(px, py, 2, px, py, pr);
    gr.addColorStop(0, 'rgba(42,42,42,0.85)');
    gr.addColorStop(1, 'rgba(200,200,200,0)');
    wfr.fillStyle = gr;
    wfr.beginPath();
    wfr.arc(px, py, pr, 0, Math.PI * 2);
    wfr.fill();
  }
  drawGrimeOverlay(wf, 256, 256, rw, 0.34);

  const woodFloor = reg(finalizeTex(wfC, true, aniso));
  const woodFloorBump = reg(finalizeTex(wfbC, false, aniso));
  const woodFloorRough = reg(finalizeTex(wfrC, false, aniso));

  // 2. Worn hallway wood (cooler desaturated green-grey grime)
  const [hwC, hw] = makeCanvas(256, 256);
  const rh = seededRand(404);
  hw.drawImage(wfC, 0, 0);
  hw.fillStyle = 'rgba(20, 28, 22, 0.34)';
  hw.fillRect(0, 0, 256, 256);
  drawGrimeOverlay(hw, 256, 256, rh, 0.36);
  // Subtle scuff/blood smear hints
  for (let i = 0; i < 10; i++) {
    hw.fillStyle = `rgba(38, 14, 14, ${0.12 + rh() * 0.14})`;
    hw.fillRect(rh() * 220, rh() * 240, 18 + rh() * 34, 2 + rh() * 4);
  }
  const hallWood = reg(finalizeTex(hwC, true, aniso));

  // 3. Faded crimson orphanage runner rug
  const [rgC, rg] = makeCanvas(256, 256);
  const rrg = seededRand(912);
  rg.fillStyle = '#471a1f';
  rg.fillRect(0, 0, 256, 256);
  rg.strokeStyle = '#735334';
  rg.lineWidth = 10;
  rg.strokeRect(14, 14, 228, 228);
  rg.strokeStyle = '#2b0d11';
  rg.lineWidth = 4;
  rg.strokeRect(30, 30, 196, 196);
  // Woven diamond motif
  rg.strokeStyle = 'rgba(130, 92, 54, 0.45)';
  rg.lineWidth = 3;
  for (let y = 52; y < 220; y += 44) {
    for (let x = 52; x < 220; x += 44) {
      rg.beginPath();
      rg.moveTo(x, y - 16);
      rg.lineTo(x + 16, y);
      rg.lineTo(x, y + 16);
      rg.lineTo(x - 16, y);
      rg.closePath();
      rg.stroke();
    }
  }
  // Fabric weave grain
  for (let i = 0; i < 256; i += 3) {
    rg.fillStyle = 'rgba(0,0,0,0.12)';
    rg.fillRect(0, i, 256, 1);
    rg.fillRect(i, 0, 1, 256);
  }
  drawGrimeOverlay(rg, 256, 256, rrg, 0.36);
  const rugCrimson = reg(finalizeTex(rgC, true, aniso));

  // 4. Cracked damp basement concrete / stone tile
  const [stC, st] = makeCanvas(256, 256);
  const [stbC, stb] = makeCanvas(256, 256);
  const rst = seededRand(777);
  st.fillStyle = '#2a2e2c';
  st.fillRect(0, 0, 256, 256);
  stb.fillStyle = '#909090';
  stb.fillRect(0, 0, 256, 256);
  const grid = 4;
  const gs = 256 / grid;
  for (let gy = 0; gy < grid; gy++) {
    for (let gx = 0; gx < grid; gx++) {
      const v = Math.floor((rst() - 0.5) * 18);
      st.fillStyle = `rgb(${44 + v}, ${48 + v}, ${44 + v})`;
      st.fillRect(gx * gs + 2, gy * gs + 2, gs - 4, gs - 4);
      // Cracks
      if (rst() > 0.4) {
        st.strokeStyle = 'rgba(12,14,12,0.75)';
        st.lineWidth = 1.5;
        st.beginPath();
        let cx = gx * gs + 8 + rst() * (gs - 16);
        let cy = gy * gs + 8 + rst() * (gs - 16);
        st.moveTo(cx, cy);
        for (let k = 0; k < 4; k++) {
          cx += (rst() - 0.5) * 24;
          cy += (rst() - 0.5) * 24;
          st.lineTo(cx, cy);
        }
        st.stroke();
        stb.strokeStyle = '#181818';
        stb.lineWidth = 2;
        stb.stroke();
      }
    }
  }
  drawGrimeOverlay(st, 256, 256, rst, 0.4);
  const stoneFloor = reg(finalizeTex(stC, true, aniso));
  const stoneBump = reg(finalizeTex(stbC, false, aniso));

  // 5. Peeling L4D-style institutional wallpaper + damp wainscot
  const [wpC, wp] = makeCanvas(256, 256);
  const [wpbC, wpb] = makeCanvas(256, 256);
  const rwp = seededRand(315);
  wp.fillStyle = '#47453a';
  wp.fillRect(0, 0, 256, 256);
  wpb.fillStyle = '#808080';
  wpb.fillRect(0, 0, 256, 256);
  // Vertical faded damask stripes
  for (let x = 0; x < 256; x += 24) {
    wp.fillStyle = 'rgba(92, 88, 70, 0.36)';
    wp.fillRect(x, 0, 8, 178);
    wp.fillStyle = 'rgba(30, 32, 24, 0.25)';
    wp.fillRect(x + 12, 0, 2, 178);
  }
  // Peeling patches revealing dark plaster underneath
  for (let i = 0; i < 8; i++) {
    const px = rwp() * 220;
    const py = rwp() * 145;
    const pw = 18 + rwp() * 36;
    const ph2 = 20 + rwp() * 48;
    wp.fillStyle = '#292622';
    wp.beginPath();
    wp.moveTo(px, py);
    wp.lineTo(px + pw, py + rwp() * 8);
    wp.lineTo(px + pw - rwp() * 10, py + ph2);
    wp.lineTo(px + rwp() * 10, py + ph2 - rwp() * 6);
    wp.closePath();
    wp.fill();
    wp.strokeStyle = '#6e6854';
    wp.lineWidth = 2;
    wp.stroke();
    wpb.fillStyle = '#383838';
    wpb.fill();
  }
  // Damp mold streaks dripping from ceiling
  for (let i = 0; i < 16; i++) {
    const sx = rwp() * 256;
    const len = 35 + rwp() * 120;
    const grad = wp.createLinearGradient(0, 0, 0, len);
    grad.addColorStop(0, 'rgba(12, 16, 11, 0.65)');
    grad.addColorStop(1, 'rgba(12, 16, 11, 0)');
    wp.fillStyle = grad;
    wp.fillRect(sx, 0, 4 + rwp() * 10, len);
  }
  // Dark wood wainscot baseboard (bottom 30%)
  wp.fillStyle = '#2b2019';
  wp.fillRect(0, 176, 256, 80);
  wp.fillStyle = '#3f3026';
  wp.fillRect(0, 174, 256, 7);
  for (let x = 0; x < 256; x += 32) {
    wp.fillStyle = '#1b140f';
    wp.fillRect(x, 182, 2, 74);
    wp.strokeStyle = 'rgba(72,56,42,0.45)';
    wp.strokeRect(x + 5, 188, 22, 54);
  }
  drawGrimeOverlay(wp, 256, 256, rwp, 0.28);
  const wallpaper = reg(finalizeTex(wpC, true, aniso));
  const wallpaperBump = reg(finalizeTex(wpbC, false, aniso));

  // 6. Grimy plaster ceiling tiles
  const [ceC, ce] = makeCanvas(256, 256);
  const rce = seededRand(515);
  ce.fillStyle = '#2d2c28';
  ce.fillRect(0, 0, 256, 256);
  ce.strokeStyle = '#1a1916';
  ce.lineWidth = 4;
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      ce.strokeRect(x, y, 64, 64);
      if (rce() > 0.65) {
        ce.fillStyle = 'rgba(18, 20, 14, 0.45)';
        ce.fillRect(x + 3, y + 3, 58, 58);
      }
    }
  }
  drawGrimeOverlay(ce, 256, 256, rce, 0.44);
  const ceilingGrime = reg(finalizeTex(ceC, true, aniso));

  // 7. Basement grime masonry brick
  const [brC, br] = makeCanvas(256, 256);
  const rbr = seededRand(666);
  br.fillStyle = '#1f211e';
  br.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const off = (row % 2) * 32;
    for (let col = -1; col < 5; col++) {
      const shade = 42 + Math.floor(rbr() * 24);
      br.fillStyle = `rgb(${shade}, ${shade - 2}, ${shade - 5})`;
      br.fillRect(col * 64 + off + 2, row * 32 + 2, 60, 28);
    }
  }
  drawGrimeOverlay(br, 256, 256, rbr, 0.42);
  const brickWall = reg(finalizeTex(brC, true, aniso));

  // 8. Ritual chalk floor sigil
  const [chC, ch] = makeCanvas(256, 256);
  ch.drawImage(stC, 0, 0);
  ch.strokeStyle = 'rgba(225, 212, 196, 0.72)';
  ch.lineWidth = 3;
  ch.beginPath();
  ch.arc(128, 128, 96, 0, Math.PI * 2);
  ch.stroke();
  ch.strokeStyle = 'rgba(186, 56, 68, 0.65)';
  ch.lineWidth = 2;
  ch.beginPath();
  ch.arc(128, 128, 72, 0, Math.PI * 2);
  ch.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ch.beginPath();
    ch.moveTo(128 + Math.cos(a) * 26, 128 + Math.sin(a) * 26);
    ch.lineTo(128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96);
    ch.stroke();
  }
  const chalkFloor = reg(finalizeTex(chC, true, aniso));

  // 9. Worn mahogany paneled door
  const [dwC, dw] = makeCanvas(256, 256);
  const rdw = seededRand(121);
  dw.fillStyle = '#3d2518';
  dw.fillRect(0, 0, 256, 256);
  dw.strokeStyle = '#1f120b';
  dw.lineWidth = 8;
  dw.strokeRect(24, 18, 208, 98);
  dw.strokeRect(24, 134, 208, 102);
  dw.strokeStyle = '#5c3926';
  dw.lineWidth = 3;
  dw.strokeRect(32, 26, 192, 82);
  dw.strokeRect(32, 142, 192, 86);
  drawGrimeOverlay(dw, 256, 256, rdw, 0.35);
  const doorWood = reg(finalizeTex(dwC, true, aniso));

  // 10. Rusty iron basement gate door
  const [diC, di] = makeCanvas(256, 256);
  const rdi = seededRand(888);
  di.fillStyle = '#262928';
  di.fillRect(0, 0, 256, 256);
  for (let x = 24; x < 256; x += 32) {
    di.fillStyle = '#151717';
    di.fillRect(x, 0, 12, 256);
  }
  for (let i = 0; i < 36; i++) {
    di.fillStyle = `rgba(110, 48, 24, ${0.18 + rdi() * 0.32})`;
    di.beginPath();
    di.arc(rdi() * 256, rdi() * 256, 4 + rdi() * 18, 0, Math.PI * 2);
    di.fill();
  }
  const doorIron = reg(finalizeTex(diC, true, aniso));

  // 11. Antique clock face (03:15)
  const [cfC, cf] = makeCanvas(256, 256);
  cf.fillStyle = '#e0d3b6';
  cf.fillRect(0, 0, 256, 256);
  const cfg = cf.createRadialGradient(128, 128, 20, 128, 128, 124);
  cfg.addColorStop(0, 'rgba(235,222,190,0)');
  cfg.addColorStop(1, 'rgba(62,42,24,0.55)');
  cf.fillStyle = cfg;
  cf.fillRect(0, 0, 256, 256);
  cf.strokeStyle = '#291c12';
  cf.lineWidth = 6;
  cf.beginPath();
  cf.arc(128, 128, 114, 0, Math.PI * 2);
  cf.stroke();
  cf.fillStyle = '#1f150d';
  cf.font = 'bold 24px Georgia, serif';
  cf.textAlign = 'center';
  cf.textBaseline = 'middle';
  const romans = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6 - Math.PI / 2;
    cf.fillText(romans[i], 128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
  }
  const clockFace = reg(finalizeTex(cfC, true, aniso));

  // 12. Eerie sepia portraits
  const makePortrait = (seed: number, scratched: boolean) => {
    const [pC, p] = makeCanvas(128, 160);
    const rp = seededRand(seed);
    p.fillStyle = '#1d1815';
    p.fillRect(0, 0, 128, 160);
    const vg = p.createRadialGradient(64, 68, 12, 64, 80, 90);
    vg.addColorStop(0, '#5a4d3f');
    vg.addColorStop(1, '#120f0d');
    p.fillStyle = vg;
    p.fillRect(0, 0, 128, 160);
    // Shoulders
    p.fillStyle = '#1b1716';
    p.beginPath();
    p.ellipse(64, 152, 42, 46, 0, Math.PI, 0);
    p.fill();
    // Face silhouette
    p.fillStyle = '#998772';
    p.beginPath();
    p.ellipse(64, 68, 22, 28, 0, 0, Math.PI * 2);
    p.fill();
    // Hollow dark eyes
    p.fillStyle = '#120b0c';
    p.beginPath();
    p.ellipse(55, 64, 4.5, 6, 0, 0, Math.PI * 2);
    p.ellipse(73, 64, 4.5, 6, 0, 0, Math.PI * 2);
    p.fill();
    if (scratched) {
      p.strokeStyle = 'rgba(18, 8, 10, 0.92)';
      p.lineWidth = 4;
      for (let i = 0; i < 6; i++) {
        p.beginPath();
        p.moveTo(42 + rp() * 14, 44 + i * 8);
        p.lineTo(86 - rp() * 10, 52 + i * 7);
        p.stroke();
      }
    }
    drawGrimeOverlay(p, 128, 160, rp, 0.35);
    return reg(finalizeTex(pC, true, aniso));
  };
  const portraitA = makePortrait(201, false);
  const portraitB = makePortrait(202, true);

  // 13. Stormy rain-lashed window pane
  const [wnC, wn] = makeCanvas(256, 256);
  const wg = wn.createLinearGradient(0, 0, 0, 256);
  wg.addColorStop(0, '#0c1824');
  wg.addColorStop(0.6, '#182b3a');
  wg.addColorStop(1, '#091018');
  wn.fillStyle = wg;
  wn.fillRect(0, 0, 256, 256);
  const rwn = seededRand(505);
  for (let i = 0; i < 95; i++) {
    const rx = rwn() * 256;
    const ry = rwn() * 256;
    wn.strokeStyle = `rgba(170, 210, 240, ${0.15 + rwn() * 0.35})`;
    wn.lineWidth = 1 + rwn() * 1.4;
    wn.beginPath();
    wn.moveTo(rx, ry);
    wn.lineTo(rx - 4, ry + 18 + rwn() * 28);
    wn.stroke();
  }
  // Wooden window mullions
  wn.fillStyle = '#181311';
  wn.fillRect(0, 0, 14, 256);
  wn.fillRect(242, 0, 14, 256);
  wn.fillRect(0, 0, 256, 14);
  wn.fillRect(0, 242, 256, 14);
  wn.fillRect(122, 0, 12, 256);
  wn.fillRect(0, 122, 256, 12);
  const windowRain = reg(finalizeTex(wnC, true, aniso));

  // 14. UV luminous cryptic chalk mark
  const [uvC, uv] = makeCanvas(256, 256);
  uv.clearRect(0, 0, 256, 256);
  const uvg = uv.createRadialGradient(128, 128, 10, 128, 128, 118);
  uvg.addColorStop(0, 'rgba(196, 128, 255, 0.95)');
  uvg.addColorStop(0.55, 'rgba(128, 52, 255, 0.45)');
  uvg.addColorStop(1, 'rgba(80, 20, 180, 0)');
  uv.fillStyle = uvg;
  uv.fillRect(0, 0, 256, 256);
  uv.strokeStyle = '#efe0ff';
  uv.lineWidth = 8;
  uv.beginPath();
  uv.arc(128, 128, 62, 0, Math.PI * 2);
  uv.stroke();
  uv.beginPath();
  uv.moveTo(86, 128);
  uv.lineTo(170, 128);
  uv.moveTo(128, 86);
  uv.lineTo(128, 170);
  uv.stroke();
  const uvGlyph = reg(finalizeTex(uvC, true, aniso));

  // 15. Aged document paper texture
  const [paC, pa] = makeCanvas(128, 128);
  pa.fillStyle = '#c9b897';
  pa.fillRect(0, 0, 128, 128);
  pa.fillStyle = 'rgba(42, 28, 18, 0.72)';
  for (let y = 18; y < 110; y += 10) {
    pa.fillRect(14, y, 60 + Math.sin(y) * 28, 3);
  }
  const rpa = seededRand(99);
  drawGrimeOverlay(pa, 128, 128, rpa, 0.25);
  const paperTex = reg(finalizeTex(paC, true, aniso));

  // 16. Soft radial contact shadow
  const [csC, cs] = makeCanvas(128, 128);
  const csg = cs.createRadialGradient(64, 64, 8, 64, 64, 60);
  csg.addColorStop(0, 'rgba(0,0,0,0.68)');
  csg.addColorStop(0.6, 'rgba(0,0,0,0.28)');
  csg.addColorStop(1, 'rgba(0,0,0,0)');
  cs.fillStyle = csg;
  cs.fillRect(0, 0, 128, 128);
  const contactShadow = reg(finalizeTex(csC, true, 1));

  return {
    woodFloor,
    woodFloorBump,
    woodFloorRough,
    hallWood,
    rugCrimson,
    stoneFloor,
    stoneBump,
    wallpaper,
    wallpaperBump,
    ceilingGrime,
    brickWall,
    chalkFloor,
    doorWood,
    doorIron,
    clockFace,
    portraitA,
    portraitB,
    windowRain,
    uvGlyph,
    paperTex,
    contactShadow,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
