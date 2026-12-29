import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures3d';
import type { PropKind } from './types';

export interface AnimatedPropRef {
  group: THREE.Group;
  kind: PropKind;
  pendulum?: THREE.Object3D;
  flame?: THREE.Object3D;
  flameLight?: THREE.PointLight;
  recordDisc?: THREE.Object3D;
  uvMat?: THREE.MeshBasicMaterial;
  haloMesh?: THREE.Mesh;
  embers?: THREE.Mesh[];
  floatTarget?: THREE.Object3D;
  baseY?: number;
}

export interface GhostModel3D {
  group: THREE.Group;
  body: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  head: THREE.Group;
  jaw?: THREE.Mesh;
  eyes: THREE.MeshBasicMaterial[];
  auraMat: THREE.MeshBasicMaterial;
  cloakMat: THREE.MeshStandardMaterial;
  ledger?: THREE.Group;
}

export interface MaterialLibrary {
  darkWood: THREE.MeshStandardMaterial;
  agedWood: THREE.MeshStandardMaterial;
  rustIron: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  agedCloth: THREE.MeshStandardMaterial;
  dirtyLinen: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  ivory: THREE.MeshStandardMaterial;
  ebony: THREE.MeshStandardMaterial;
  paper: THREE.MeshStandardMaterial;
  glassMirror: THREE.MeshStandardMaterial;
  wax: THREE.MeshStandardMaterial;
  shadowMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createMaterialLibrary(tex: ProceduralTextureSet): MaterialLibrary {
  const darkWood = new THREE.MeshStandardMaterial({
    color: 0x3b2619,
    roughness: 0.72,
    metalness: 0.08,
    bumpMap: tex.woodFloorBump,
    bumpScale: 0.04,
  });
  const agedWood = new THREE.MeshStandardMaterial({
    color: 0x5c3d29,
    roughness: 0.84,
    metalness: 0.05,
  });
  const rustIron = new THREE.MeshStandardMaterial({
    color: 0x363634,
    roughness: 0.56,
    metalness: 0.82,
    bumpMap: tex.stoneBump,
    bumpScale: 0.05,
  });
  const brass = new THREE.MeshStandardMaterial({
    color: 0xb88b48,
    roughness: 0.28,
    metalness: 0.92,
  });
  const agedCloth = new THREE.MeshStandardMaterial({
    color: 0x4b1d22,
    roughness: 0.94,
    metalness: 0.02,
  });
  const dirtyLinen = new THREE.MeshStandardMaterial({
    color: 0x99907f,
    roughness: 0.92,
    metalness: 0.0,
  });
  const stone = new THREE.MeshStandardMaterial({
    map: tex.stoneFloor,
    bumpMap: tex.stoneBump,
    bumpScale: 0.06,
    roughness: 0.88,
    metalness: 0.06,
  });
  const ivory = new THREE.MeshStandardMaterial({ color: 0xe3dac6, roughness: 0.35, metalness: 0.05 });
  const ebony = new THREE.MeshStandardMaterial({ color: 0x161414, roughness: 0.28, metalness: 0.15 });
  const paper = new THREE.MeshStandardMaterial({
    map: tex.paperTex,
    roughness: 0.94,
    metalness: 0.0,
  });
  const glassMirror = new THREE.MeshStandardMaterial({
    color: 0x8ea4ab,
    roughness: 0.12,
    metalness: 0.96,
  });
  const wax = new THREE.MeshStandardMaterial({ color: 0xcfc1a3, roughness: 0.65, metalness: 0.02 });
  const shadowMat = new THREE.MeshBasicMaterial({
    map: tex.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const all: THREE.Material[] = [
    darkWood,
    agedWood,
    rustIron,
    brass,
    agedCloth,
    dirtyLinen,
    stone,
    ivory,
    ebony,
    paper,
    glassMirror,
    wax,
    shadowMat,
  ];
  return {
    darkWood,
    agedWood,
    rustIron,
    brass,
    agedCloth,
    dirtyLinen,
    stone,
    ivory,
    ebony,
    paper,
    glassMirror,
    wax,
    shadowMat,
    dispose: () => all.forEach((m) => m.dispose()),
  };
}

function addContactShadow(group: THREE.Group, mats: MaterialLibrary, rx: number, rz: number): void {
  const s = new THREE.Mesh(new THREE.PlaneGeometry(rx, rz), mats.shadowMat);
  s.rotation.x = -Math.PI / 2;
  s.position.y = 0.008;
  s.userData.isFloorDecal = true;
  group.add(s);
}

function addFloorRing(group: THREE.Group, radius: number, color: number, opacity = 0.24): THREE.Mesh {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.78, radius, 20),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.01;
  ring.userData.isFloorDecal = true;
  group.add(ring);
  return ring;
}

function groundGroupToFloor(group: THREE.Group): void {
  group.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const temp = new THREE.Box3();
  let hasSolid = false;
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || mesh.userData.isFloorDecal) return;
    const mat = mesh.material as THREE.Material;
    if (mat && mat.depthWrite === false) return;
    temp.setFromObject(mesh);
    if (!temp.isEmpty()) {
      box.union(temp);
      hasSolid = true;
    }
  });
  if (!hasSolid) return;
  const shiftY = -box.min.y;
  if (Math.abs(shiftY) > 0.002 && Math.abs(shiftY) < 2.0) {
    for (const child of group.children) {
      if (child.userData.isFloorDecal || (child as THREE.PointLight).isPointLight) continue;
      child.position.y += shiftY;
    }
  }
}

function enableShadows(group: THREE.Group): void {
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
}

export function buildProp3D(
  kind: PropKind,
  mats: MaterialLibrary,
  tex: ProceduralTextureSet,
  wUnits: number,
  dUnits: number,
  allowPointLight: boolean,
): AnimatedPropRef {
  const g = new THREE.Group();
  const ref: AnimatedPropRef = { group: g, kind };

  switch (kind) {
    case 'clock': {
      addContactShadow(g, mats, 1.5, 1.3);
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.36, 0.72), mats.darkWood);
      plinth.position.y = 0.18;
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.55, 0.56), mats.darkWood);
      body.position.y = 1.13;
      const hood = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.68, 0.68), mats.darkWood);
      hood.position.y = 2.24;
      const crown = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.14, 0.78), mats.brass);
      crown.position.y = 2.65;
      const faceMat = new THREE.MeshStandardMaterial({
        map: tex.clockFace,
        emissive: 0x3b2c1a,
        emissiveIntensity: 0.45,
        roughness: 0.4,
      });
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.28, 24), faceMat);
      face.position.set(0, 2.24, 0.35);
      // Clock hands fixed at 03:15
      const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.15, 0.02), mats.ebony);
      hourHand.position.set(0.06, 2.24, 0.36);
      hourHand.rotation.z = -Math.PI / 2;
      const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.21, 0.02), new THREE.MeshStandardMaterial({ color: 0x7c2020, roughness: 0.4 }));
      minHand.position.set(0.09, 2.24, 0.365);
      minHand.rotation.z = -Math.PI / 2;
      // Glass window pane revealing pendulum
      const glass = new THREE.Mesh(
        new THREE.PlaneGeometry(0.42, 0.95),
        new THREE.MeshStandardMaterial({ color: 0x201c16, roughness: 0.1, metalness: 0.7, transparent: true, opacity: 0.52 }),
      );
      glass.position.set(0, 1.15, 0.29);
      const pendulum = new THREE.Group();
      pendulum.position.set(0, 1.56, 0.18);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.72, 6), mats.brass);
      rod.position.y = -0.36;
      const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 16), mats.brass);
      bob.rotation.x = Math.PI / 2;
      bob.position.y = -0.72;
      pendulum.add(rod, bob);
      ref.pendulum = pendulum;
      g.add(plinth, body, hood, crown, face, hourHand, minHand, glass, pendulum);
      enableShadows(g);
      break;
    }

    case 'piano': {
      addContactShadow(g, mats, 3.0, 1.8);
      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.38, 0.78), mats.ebony);
      cabinet.position.y = 0.69;
      const keyBed = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.18, 0.44), mats.ebony);
      keyBed.position.set(0, 0.78, 0.52);
      const lidTrim = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.08, 0.84), mats.brass);
      lidTrim.position.y = 1.4;
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 0.05), mats.darkWood);
      stand.position.set(0, 1.03, 0.4);
      stand.rotation.x = -0.25;
      // Alternating ivory / ebony keys
      for (let i = 0; i < 14; i++) {
        const x = -0.92 + i * 0.141;
        const wk = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.05, 0.28), mats.ivory);
        wk.position.set(x, 0.88, 0.54);
        g.add(wk);
        if (i % 7 !== 2 && i % 7 !== 6 && i < 13) {
          const bk = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.06, 0.17), mats.ebony);
          bk.position.set(x + 0.07, 0.915, 0.49);
          g.add(bk);
        }
      }
      // Piano stool
      const stoolTop = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.09, 0.44), mats.agedCloth);
      stoolTop.position.set(0, 0.52, 1.12);
      for (const sx of [-0.38, 0.38]) {
        for (const sz of [0.96, 1.28]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.5, 6), mats.ebony);
          leg.position.set(sx, 0.25, sz);
          g.add(leg);
        }
      }
      g.add(cabinet, keyBed, lidTrim, stand, stoolTop);
      enableShadows(g);
      break;
    }

    case 'bookshelf': {
      const bw = Math.max(1.4, wUnits * 0.94);
      addContactShadow(g, mats, bw + 0.4, 1.2);
      const back = new THREE.Mesh(new THREE.BoxGeometry(bw, 2.55, 0.08), mats.darkWood);
      back.position.set(0, 1.275, -0.32);
      const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.55, 0.72), mats.darkWood);
      sideL.position.set(-bw / 2 + 0.06, 1.275, 0);
      const sideR = sideL.clone();
      sideR.position.x = bw / 2 - 0.06;
      const top = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.14, 0.14, 0.8), mats.darkWood);
      top.position.y = 2.6;
      g.add(back, sideL, sideR, top);
      const bookColors = [0x4a1d1f, 0x263529, 0x3b2f20, 0x222938, 0x573b22];
      for (let s = 0; s < 4; s++) {
        const sy = 0.32 + s * 0.58;
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.12, 0.07, 0.66), mats.agedWood);
        shelf.position.y = sy;
        g.add(shelf);
        // Varied old books on shelf
        const bookCount = Math.floor((bw - 0.3) / 0.14);
        for (let b = 0; b < bookCount; b++) {
          if ((b + s * 3) % 7 === 0) continue;
          const bh = 0.28 + ((b * 17 + s * 13) % 10) * 0.018;
          const bm = new THREE.MeshStandardMaterial({
            color: bookColors[(b + s) % bookColors.length],
            roughness: 0.86,
            metalness: 0.04,
          });
          const book = new THREE.Mesh(new THREE.BoxGeometry(0.1, bh, 0.36), bm);
          const isTilted = (b + s) % 9 === 0;
          book.position.set(-bw / 2 + 0.24 + b * 0.13, sy + 0.035 + bh / 2 - (isTilted ? 0.01 : 0), -0.05);
          if (isTilted) book.rotation.z = 0.22;
          g.add(book);
        }
      }
      enableShadows(g);
      break;
    }

    case 'desk':
    case 'table': {
      const tw = Math.max(1.4, wUnits * 0.9);
      const td = Math.max(0.9, dUnits * 0.78);
      addContactShadow(g, mats, tw + 0.4, td + 0.4);
      const top = new THREE.Mesh(new THREE.BoxGeometry(tw, 0.1, td), mats.agedWood);
      top.position.y = 0.88;
      g.add(top);
      for (const lx of [-tw / 2 + 0.14, tw / 2 - 0.14]) {
        for (const lz of [-td / 2 + 0.14, td / 2 - 0.14]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.85, 0.11), mats.darkWood);
          leg.position.set(lx, 0.425, lz);
          g.add(leg);
        }
      }
      if (kind === 'desk') {
        const drawer = new THREE.Mesh(new THREE.BoxGeometry(tw * 0.42, 0.45, td * 0.82), mats.darkWood);
        drawer.position.set(tw * 0.25, 0.605, 0);
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), mats.brass);
        knob.position.set(tw * 0.25, 0.62, td * 0.44);
        const inkwell = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 8), mats.ebony);
        inkwell.position.set(-tw * 0.22, 0.98, 0.05);
        g.add(drawer, knob, inkwell);
      }
      enableShadows(g);
      break;
    }

    case 'bed': {
      addContactShadow(g, mats, 1.8, 2.7);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.18, 2.24), mats.rustIron);
      frame.position.y = 0.36;
      for (const lx of [-0.64, 0.64]) {
        for (const lz of [-1.04, 1.04]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.32, 8), mats.rustIron);
          leg.position.set(lx, 0.16, lz);
          g.add(leg);
        }
      }
      const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.28, 2.12), mats.dirtyLinen);
      mattress.position.y = 0.59;
      const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.16, 1.38), mats.agedCloth);
      blanket.position.set(0, 0.71, 0.34);
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 0.42), mats.dirtyLinen);
      pillow.position.set(0, 0.8, -0.78);
      pillow.rotation.x = 0.1;
      const headBoard = new THREE.Mesh(new THREE.BoxGeometry(1.44, 1.16, 0.08), mats.rustIron);
      headBoard.position.set(0, 0.58, -1.12);
      const footBoard = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.76, 0.08), mats.rustIron);
      footBoard.position.set(0, 0.38, 1.12);
      g.add(frame, mattress, blanket, pillow, headBoard, footBoard);
      enableShadows(g);
      break;
    }

    case 'safe': {
      addContactShadow(g, mats, 1.4, 1.4);
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.18, 0.92), mats.rustIron);
      body.position.y = 0.59;
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.94, 1.04, 0.08), mats.ebony);
      door.position.set(0, 0.59, 0.46);
      const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 18), mats.brass);
      dial.rotation.x = Math.PI / 2;
      dial.position.set(0, 0.66, 0.53);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.08), mats.brass);
      handle.position.set(0.24, 0.5, 0.53);
      g.add(body, door, dial, handle);
      enableShadows(g);
      break;
    }

    case 'breaker': {
      addContactShadow(g, mats, 1.3, 0.9);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.36, 0.42), mats.rustIron);
      box.position.y = 1.35;
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 3.65, 8), mats.rustIron);
      pipe.position.set(-0.28, 1.825, -0.14);
      const pipeR = pipe.clone();
      pipeR.position.x = 0.28;
      const warnStripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.84, 0.14, 0.03),
        new THREE.MeshStandardMaterial({ color: 0xc99628, roughness: 0.65 }),
      );
      warnStripe.position.set(0, 1.72, 0.22);
      const ledMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), ledMat);
      led.position.set(0.32, 1.5, 0.23);
      for (let i = 0; i < 4; i++) {
        const sw = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.2, 0.09), mats.ebony);
        sw.position.set(-0.27 + i * 0.18, 1.15, 0.23);
        g.add(sw);
      }
      g.add(box, pipe, pipeR, warnStripe, led);
      enableShadows(g);
      break;
    }

    case 'candle': {
      addContactShadow(g, mats, 0.9, 0.9);
      // Tall brass safe-zone lantern pedestal
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.14, 12), mats.rustIron);
      base.position.y = 0.07;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 1.1, 8), mats.brass);
      post.position.y = 0.62;
      const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.08, 12), mats.brass);
      dish.position.y = 1.18;
      const waxStick = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.36, 10), mats.wax);
      waxStick.position.y = 1.38;
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.065, 0.22, 8),
        new THREE.MeshBasicMaterial({ color: 0xffd078 }),
      );
      flame.position.y = 1.66;
      const halo = new THREE.Mesh(
        new THREE.CircleGeometry(1.15, 24),
        new THREE.MeshBasicMaterial({
          color: 0xffb347,
          transparent: true,
          opacity: 0.12,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        }),
      );
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.014;
      halo.userData.isFloorDecal = true;
      ref.flame = flame;
      ref.haloMesh = halo;
      if (allowPointLight) {
        const pl = new THREE.PointLight(0xff9f45, 2.8, 11, 1.8);
        pl.position.set(0, 1.75, 0);
        g.add(pl);
        ref.flameLight = pl;
      }
      g.add(base, post, dish, waxStick, flame, halo);
      break;
    }

    case 'fireplace': {
      addContactShadow(g, mats, 2.4, 1.4);
      const mantel = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.65, 0.8), mats.stone);
      mantel.position.y = 0.825;
      const hearth = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.82, 0.55), mats.ebony);
      hearth.position.set(0, 0.45, 0.16);
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.16, 0.96), mats.darkWood);
      shelf.position.y = 1.72;
      const coalBed = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.1, 0.48), mats.ebony);
      coalBed.position.set(0, 0.05, 0.34);
      g.add(coalBed);
      const emberMat = new THREE.MeshBasicMaterial({ color: 0xff5a22 });
      const embers: THREE.Mesh[] = [];
      for (let i = 0; i < 4; i++) {
        const e = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.3, 6), emberMat);
        e.position.set(-0.28 + i * 0.18, 0.24, 0.36);
        g.add(e);
        embers.push(e);
      }
      ref.embers = embers;
      if (allowPointLight) {
        const pl = new THREE.PointLight(0xff5a22, 3.2, 12, 1.7);
        pl.position.set(0, 0.85, 0.85);
        g.add(pl);
        ref.flameLight = pl;
      }
      g.add(mantel, hearth, shelf);
      enableShadows(g);
      break;
    }

    case 'portrait': {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.08, 1.38, 0.1), mats.brass);
      frame.position.set(0, 1.65, 0.05);
      const artMat = new THREE.MeshStandardMaterial({
        map: Math.random() > 0.5 ? tex.portraitA : tex.portraitB,
        roughness: 0.72,
      });
      const art = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 1.18), artMat);
      art.position.set(0, 1.65, 0.105);
      g.add(frame, art);
      break;
    }

    case 'mirror': {
      addContactShadow(g, mats, 1.4, 0.8);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.95, 0.12), mats.brass);
      frame.position.y = 1.25;
      const surface = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 1.74), mats.glassMirror);
      surface.position.set(0, 1.25, 0.07);
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.3, 0.36), mats.darkWood);
      base.position.y = 0.15;
      g.add(frame, surface, base);
      enableShadows(g);
      break;
    }

    case 'crate': {
      addContactShadow(g, mats, 1.35, 1.35);
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.0, 1.04), mats.agedWood);
      box.position.y = 0.5;
      const trim1 = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.1, 1.08), mats.darkWood);
      trim1.position.y = 0.96;
      const trim2 = trim1.clone();
      trim2.position.y = 0.05;
      const brace = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.09, 0.06), mats.darkWood);
      brace.position.set(0, 0.5, 0.52);
      brace.rotation.z = 0.78;
      g.add(box, trim1, trim2, brace);
      enableShadows(g);
      break;
    }

    case 'altar': {
      addContactShadow(g, mats, 3.2, 2.2);
      const step = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.22, 1.7), mats.stone);
      step.position.y = 0.11;
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.92, 1.2), mats.stone);
      plinth.position.y = 0.68;
      const cloth = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.22, 1.28), mats.agedCloth);
      cloth.position.y = 1.12;
      const sigil = new THREE.Mesh(
        new THREE.CircleGeometry(2.2, 32),
        new THREE.MeshBasicMaterial({
          map: tex.uvGlyph,
          color: 0xff5a66,
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        }),
      );
      sigil.rotation.x = -Math.PI / 2;
      sigil.position.y = 0.015;
      sigil.userData.isFloorDecal = true;
      for (const cx of [-0.82, 0.82]) {
        const cWax = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.28, 8), mats.wax);
        cWax.position.set(cx, 1.36, -0.2);
        const cFlame = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 6), new THREE.MeshBasicMaterial({ color: 0xff704d }));
        cFlame.position.set(cx, 1.56, -0.2);
        g.add(cWax, cFlame);
      }
      if (allowPointLight) {
        const pl = new THREE.PointLight(0xff4242, 3.0, 12, 1.6);
        pl.position.set(0, 1.9, 0.4);
        g.add(pl);
        ref.flameLight = pl;
      }
      ref.haloMesh = sigil;
      g.add(step, plinth, cloth, sigil);
      enableShadows(g);
      break;
    }

    case 'archive_cabinet': {
      const aw = Math.max(2.0, wUnits * 0.92);
      addContactShadow(g, mats, aw + 0.5, 1.4);
      const body = new THREE.Mesh(new THREE.BoxGeometry(aw, 2.1, 0.92), mats.rustIron);
      body.position.y = 1.05;
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 2; c++) {
          const drw = new THREE.Mesh(new THREE.BoxGeometry(aw * 0.44, 0.54, 0.06), mats.ebony);
          drw.position.set(c === 0 ? -aw * 0.24 : aw * 0.24, 0.42 + r * 0.62, 0.46);
          const hdl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.07), mats.brass);
          hdl.position.set(c === 0 ? -aw * 0.24 : aw * 0.24, 0.46 + r * 0.62, 0.5);
          g.add(drw, hdl);
        }
      }
      const padlock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.1), mats.brass);
      padlock.position.set(0, 1.24, 0.52);
      g.add(body, padlock);
      enableShadows(g);
      break;
    }

    case 'gramophone': {
      addContactShadow(g, mats, 1.2, 1.2);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.96, 0.82), mats.darkWood);
      base.position.y = 0.48;
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.24, 0.58), mats.agedWood);
      box.position.y = 1.08;
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 20), mats.ebony);
      disc.position.y = 1.215;
      const hornStem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 0.46, 8), mats.brass);
      hornStem.position.set(0, 1.44, -0.2);
      hornStem.rotation.x = 0.35;
      const hornBell = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.42, 16, 1, true), mats.brass);
      hornBell.position.set(0, 1.66, 0.02);
      hornBell.rotation.x = -Math.PI / 2 + 0.32;
      ref.recordDisc = disc;
      g.add(base, box, disc, hornStem, hornBell);
      enableShadows(g);
      break;
    }

    case 'bench':
    case 'chair': {
      const bw = kind === 'bench' ? 1.85 : 0.72;
      addContactShadow(g, mats, bw + 0.25, 0.85);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.09, 0.56), mats.agedWood);
      seat.position.y = 0.52;
      const back = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.58, 0.08), mats.darkWood);
      back.position.set(0, 0.84, -0.24);
      g.add(seat, back);
      for (const lx of [-bw / 2 + 0.1, bw / 2 - 0.1]) {
        for (const lz of [-0.2, 0.2]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.08), mats.darkWood);
          leg.position.set(lx, 0.25, lz);
          g.add(leg);
        }
      }
      enableShadows(g);
      break;
    }

    case 'stairs_up':
    case 'stairs_down': {
      addContactShadow(g, mats, 2.2, 2.2);
      const isUp = kind === 'stairs_up';
      const stepCount = 6;
      for (let i = 0; i < stepCount; i++) {
        const sh = isUp ? 0.18 + i * 0.24 : 0.18 + (stepCount - 1 - i) * 0.24;
        const step = new THREE.Mesh(new THREE.BoxGeometry(1.75, sh, 0.36), mats.agedWood);
        step.position.set(0, sh / 2, -0.9 + i * 0.36);
        g.add(step);
      }
      for (let rx of [-0.92, 0.92]) {
        const lowH = isUp ? 0.95 : 2.15;
        const highH = isUp ? 2.15 : 0.95;
        const postFront = new THREE.Mesh(new THREE.BoxGeometry(0.09, lowH, 0.09), mats.darkWood);
        postFront.position.set(rx, lowH * 0.5, -0.92);
        const postBack = new THREE.Mesh(new THREE.BoxGeometry(0.09, highH, 0.09), mats.darkWood);
        postBack.position.set(rx, highH * 0.5, 0.92);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 2.24), mats.darkWood);
        rail.position.set(rx, (lowH + highH) * 0.5, 0);
        rail.rotation.x = Math.atan2(lowH - highH, 1.84);
        g.add(postFront, postBack, rail);
      }
      const signMat = new THREE.MeshBasicMaterial({ color: isUp ? 0x8ceeff : 0xffd27d });
      const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.07, 0.12), signMat);
      glowStrip.position.set(0, isUp ? 1.48 : 0.26, 0);
      g.add(glowStrip);
      enableShadows(g);
      break;
    }

    case 'front_door': {
      // Positioned flush against the south masonry wall (local -z = south wall face after Math.PI rotation)
      const wallZ = -dUnits * 0.5 + 0.16;
      const doorW = Math.min(wUnits * 0.68, 3.5);
      const doorH = 3.05;
      const fullH = 3.65;

      // Full-height timber surround flush to ceiling and wall face
      const backing = new THREE.Mesh(
        new THREE.BoxGeometry(doorW + 0.52, fullH, 0.34),
        mats.darkWood,
      );
      backing.position.set(0, fullH * 0.5, wallZ);

      // Left & right pilaster jambs
      const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.24, doorH + 0.08, 0.42), mats.darkWood);
      jambL.position.set(-doorW * 0.5 - 0.1, (doorH + 0.08) * 0.5, wallZ + 0.04);
      const jambR = jambL.clone();
      jambR.position.x = doorW * 0.5 + 0.1;

      // Heavy lintel header
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.64, fullH - doorH + 0.04, 0.44), mats.darkWood);
      lintel.position.set(0, doorH + (fullH - doorH) * 0.5, wallZ + 0.05);

      // Double recessed wood panels
      const doorMat = new THREE.MeshStandardMaterial({ map: tex.doorWood, roughness: 0.78 });
      const panelL = new THREE.Mesh(new THREE.BoxGeometry(doorW * 0.49, doorH - 0.08, 0.16), doorMat);
      panelL.position.set(-doorW * 0.25, (doorH - 0.08) * 0.5, wallZ + 0.16);
      const panelR = panelL.clone();
      panelR.position.x = doorW * 0.25;

      // Floor threshold sill
      const sill = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.44, 0.06, 0.46), mats.rustIron);
      sill.position.set(0, 0.03, wallZ + 0.08);

      // Sealed iron chains & padlock mounted tightly against the door face
      const chain1 = new THREE.Mesh(new THREE.BoxGeometry(doorW * 0.92, 0.08, 0.08), mats.rustIron);
      chain1.position.set(0, 1.32, wallZ + 0.28);
      chain1.rotation.z = 0.22;
      const chain2 = chain1.clone();
      chain2.rotation.z = -0.22;
      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.12), mats.brass);
      lock.position.set(0, 1.28, wallZ + 0.34);

      g.add(backing, jambL, jambR, lintel, panelL, panelR, sill, chain1, chain2, lock);
      enableShadows(g);
      break;
    }

    case 'hatch': {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 1.7), mats.rustIron);
      rim.position.y = 0.07;
      const lid = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.1, 1.45), mats.darkWood);
      lid.position.y = 0.12;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 8, 16), mats.brass);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, 0.19, 0.45);
      g.add(rim, lid, ring);
      break;
    }

    case 'uv_stain': {
      const uvMat = new THREE.MeshBasicMaterial({
        map: tex.uvGlyph,
        color: 0xc27bff,
        transparent: true,
        opacity: 0.08,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const decal = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.55), uvMat);
      decal.rotation.x = -Math.PI / 2;
      decal.position.y = 0.014;
      decal.userData.isFloorDecal = true;
      ref.uvMat = uvMat;
      g.add(decal);
      break;
    }

    case 'paper': {
      // Grounded flat on the floor with its wax seal resting flush on top (zero levitation)
      addContactShadow(g, mats, 0.85, 0.72);
      const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 0.48), mats.paper);
      sheet.position.y = 0.015;
      sheet.rotation.y = 0.22;
      const seal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 0.02, 10),
        new THREE.MeshStandardMaterial({ color: 0x8f222a, roughness: 0.5 }),
      );
      seal.position.set(0.14, 0.04, 0.08);
      const glow = addFloorRing(g, 0.52, 0xffdf99, 0.26);
      ref.haloMesh = glow;
      g.add(sheet, seal);
      enableShadows(g);
      break;
    }

    case 'battery': {
      // Resting upright flat on the floor with cap welded onto top
      addContactShadow(g, mats, 0.62, 0.62);
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.36, 12),
        new THREE.MeshStandardMaterial({
          color: 0xd49a2a,
          roughness: 0.38,
          metalness: 0.65,
          emissive: 0x422f06,
          emissiveIntensity: 0.55,
        }),
      );
      cyl.position.y = 0.18;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.07, 10), mats.rustIron);
      cap.position.y = 0.395;
      ref.haloMesh = addFloorRing(g, 0.34, 0xf2c96b, 0.28);
      g.add(cyl, cap);
      enableShadows(g);
      break;
    }

    case 'pill': {
      // Resting upright flat on the floor with lid screwed flush on top
      addContactShadow(g, mats, 0.62, 0.62);
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.13, 0.13, 0.34, 12),
        new THREE.MeshStandardMaterial({
          color: 0x46c98e,
          roughness: 0.3,
          metalness: 0.1,
          emissive: 0x165e3d,
          emissiveIntensity: 0.6,
        }),
      );
      bottle.position.y = 0.17;
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.09, 12), mats.dirtyLinen);
      lid.position.y = 0.385;
      ref.haloMesh = addFloorRing(g, 0.34, 0x62f0aa, 0.28);
      g.add(bottle, lid);
      enableShadows(g);
      break;
    }

    case 'relic':
    case 'key': {
      // Grounded stone-and-velvet display pedestal seated flush on floor (zero mid-air floating)
      addContactShadow(g, mats, 1.05, 1.05);
      const pedBase = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.68), mats.stone);
      pedBase.position.y = 0.07;
      const pedCol = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.52, 12), mats.stone);
      pedCol.position.y = 0.4;
      const pedCap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.56), mats.darkWood);
      pedCap.position.y = 0.7;
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.46), mats.agedCloth);
      cushion.position.y = 0.775;
      g.add(pedBase, pedCol, pedCap, cushion);

      if (kind === 'key') {
        const keyMat = new THREE.MeshStandardMaterial({
          color: 0xf2c96b,
          roughness: 0.22,
          metalness: 0.9,
          emissive: 0x805612,
          emissiveIntensity: 0.65,
        });
        const bow = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 8, 16), keyMat);
        bow.rotation.x = Math.PI / 2;
        bow.position.set(-0.08, 0.83, 0);
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.04), keyMat);
        shaft.position.set(0.08, 0.825, 0);
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.08), keyMat);
        tooth.position.set(0.16, 0.825, 0.04);
        g.add(bow, shaft, tooth);
        ref.haloMesh = addFloorRing(g, 0.58, 0xf2c96b, 0.3);
      } else {
        // Bound antique diary/relic resting flat on the velvet cushion
        const cover = new THREE.Mesh(
          new THREE.BoxGeometry(0.36, 0.08, 0.42),
          new THREE.MeshStandardMaterial({
            color: 0x3b1f28,
            roughness: 0.55,
            metalness: 0.25,
            emissive: 0x264466,
            emissiveIntensity: 0.55,
          }),
        );
        cover.position.set(0, 0.85, 0);
        const pages = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.055, 0.39), mats.paper);
        pages.position.set(0.015, 0.85, 0);
        const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.08), mats.brass);
        clasp.position.set(0.18, 0.85, 0);
        g.add(cover, pages, clasp);
        ref.haloMesh = addFloorRing(g, 0.62, 0x9ad4ff, 0.32);
      }
      enableShadows(g);
      break;
    }

    case 'salt_line': {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 0.06, 0.22),
        new THREE.MeshStandardMaterial({ color: 0xe6e4dc, roughness: 0.95 }),
      );
      bar.position.y = 0.03;
      g.add(bar);
      break;
    }
  }

  // Automatic Box3 grounding guarantee for every floor-resting prop
  if (kind !== 'portrait' && kind !== 'uv_stain') {
    groundGroupToFloor(g);
  }

  return ref;
}

// === LEFT 4 DEAD-INSPIRED COMPOSITE 3D GHOST MODELS ===
export function buildGhost3D(variant: 'penjaga' | 'archivist' | 'shadow'): GhostModel3D {
  const isArchivist = variant === 'archivist';
  const isShadow = variant === 'shadow';
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const cloakColor = isShadow ? 0x09070a : isArchivist ? 0x16262e : 0x1c1415;
  const cloakMat = new THREE.MeshStandardMaterial({
    color: cloakColor,
    roughness: 0.92,
    metalness: 0.06,
    emissive: isShadow ? 0x260508 : isArchivist ? 0x113647 : 0x2e0b0d,
    emissiveIntensity: isShadow ? 0.55 : 0.4,
    transparent: true,
    opacity: isShadow ? 0.88 : 0.96,
  });

  const skinMat = new THREE.MeshStandardMaterial({
    color: isShadow ? 0x120a0d : isArchivist ? 0x8ea3ad : 0x998c84,
    roughness: 0.82,
    metalness: 0.04,
    emissive: isArchivist ? 0x0e2a36 : 0x210c0c,
    emissiveIntensity: 0.35,
  });

  // Tattered floating skirt/robe (layered cones for ragged L4D silhouette)
  const lowerRobe = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.62, 1.35, 9, 1, true), cloakMat);
  lowerRobe.position.y = 0.72;
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.26, 0.86, 8), cloakMat);
  torso.position.y = 1.62;
  const shroud = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.78, 8, 1, true), cloakMat);
  shroud.position.y = 2.18;
  body.add(lowerRobe, torso, shroud);

  // Head + gaunt face + screaming jaw
  const head = new THREE.Group();
  head.position.set(0, 2.26, 0.04);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), skinMat);
  skull.scale.set(0.88, 1.18, 0.92);
  head.add(skull);

  const eyeColor = isArchivist ? 0x7ef2ff : isShadow ? 0xff1e33 : 0xff453a;
  const eyeMatL = new THREE.MeshBasicMaterial({ color: eyeColor });
  const eyeMatR = new THREE.MeshBasicMaterial({ color: eyeColor });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), eyeMatL);
  eyeL.position.set(-0.088, 0.04, 0.19);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), eyeMatR);
  eyeR.position.set(0.088, 0.04, 0.19);
  head.add(eyeL, eyeR);

  const jawMat = new THREE.MeshBasicMaterial({ color: 0x0a0204 });
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), jawMat);
  jaw.scale.set(0.75, 1.35, 0.6);
  jaw.position.set(0, -0.14, 0.18);
  head.add(jaw);

  // Long dark matted hair curtains framing face (L4D Witch silhouette)
  for (const side of [-1, 1]) {
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.72, 0.28), cloakMat);
    hair.position.set(side * 0.2, -0.16, 0.02);
    hair.rotation.z = side * 0.12;
    head.add(hair);
  }
  body.add(head);

  // Elongated gaunt reaching arms with clawed hands
  const buildArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.42, 1.92, 0.06);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.66, 7), cloakMat);
    upper.position.set(0, -0.32, 0.06);
    upper.rotation.x = 0.28;
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.036, 0.68, 7), skinMat);
    fore.position.set(0, -0.78, 0.34);
    fore.rotation.x = 1.05;
    arm.add(upper, fore);
    // Claws
    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.22, 4), skinMat);
      claw.position.set(c * 0.035, -0.96, 0.72);
      claw.rotation.x = Math.PI / 2 - 0.15;
      arm.add(claw);
    }
    return arm;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  body.add(leftArm, rightArm);

  // Optional floating spectral ledger for Pengarsip Lantai 2
  let ledger: THREE.Group | undefined;
  if (isArchivist) {
    ledger = new THREE.Group();
    ledger.position.set(0.68, 1.55, 0.55);
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.36), new THREE.MeshStandardMaterial({ color: 0x1b3f4a, emissive: 0x1e6b80, emissiveIntensity: 0.9 }));
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.31), new THREE.MeshBasicMaterial({ color: 0xbaf5ff }));
    pages.position.y = 0.04;
    ledger.add(cover, pages);
    body.add(ledger);
  }

  // Spectral floor aura ring
  const auraMat = new THREE.MeshBasicMaterial({
    color: isArchivist ? 0x5de6ff : 0xff3347,
    transparent: true,
    opacity: isShadow ? 0.16 : 0.22,
    depthWrite: false,
  });
  const aura = new THREE.Mesh(new THREE.CircleGeometry(1.15, 24), auraMat);
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = 0.03;
  group.add(aura);

  return {
    group,
    body,
    leftArm,
    rightArm,
    head,
    jaw,
    eyes: [eyeMatL, eyeMatR],
    auraMat,
    cloakMat,
    ledger,
  };
}
