import * as THREE from 'three';

/** A box collider; `round` makes it a cylinder that fits inside the box (x/z); `hole` (a radius) makes
 *  that cylinder a ring you can stand inside, like the fountain's rim around its pool. `ledge`: only its top is
 *  solid (stand on it; walk or climb through it from the side or below), like tree tops and stall cloths. `climb`:
 *  push into it to climb up its side, like a tree trunk or a speaker. */
export interface AABB { min: THREE.Vector3; max: THREE.Vector3; round?: boolean; hole?: number; ledge?: boolean; climb?: boolean; }

type Block = { x: number; y: number; z: number; w: number; h: number; d: number; c: number };

function tileTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const cols = ['#d9cdb8', '#cbbda4'];
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    g.fillStyle = cols[(x + y) % 2]; g.fillRect(x * 16, y * 16, 16, 16);
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x * 16, y * 16, 16, 2);
    g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(x * 16, y * 16 + 15, 16, 1); g.fillRect(x * 16 + 15, y * 16, 1, 16);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function grassTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d')!;
  g.fillStyle = '#58a83c'; g.fillRect(0, 0, 32, 32);
  for (let i = 0; i < 90; i++) { g.fillStyle = Math.random() < 0.5 ? '#4c9733' : '#66b846'; g.fillRect((Math.random() * 32) | 0, (Math.random() * 32) | 0, 2, 2); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** The lobby portal: its glowing pink-to-purple swirl with four white arms, drawn as chunky pixel art
 *  with banded (muddy) shading like the little portal on the map. Redrawn in steps so it spins in pixels. */
const PORTAL_PX = 48;
const PORTAL_RAMP = ['#2b0d6b', '#3e1488', '#5a20b4', '#7a34d8', '#a24cff', '#c870f8', '#ffb3f0', '#ffd8f6', '#ffffff'];
const RAMP_RGB = PORTAL_RAMP.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
let portalPx: ImageData | undefined;
function drawLobbyPortal(g: CanvasRenderingContext2D, spin: number, frame: number, time: number) {
  const N = PORTAL_PX, c = (N - 1) / 2;
  // every pixel is written straight into one image and put on the canvas once (not ~2300 little fills a time)
  portalPx ??= g.createImageData(N, N); const px = portalPx.data;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (x - c) / c, dy = (y - c) / c, r = Math.hypot(dx, dy);
    let v = Math.pow(1 - Math.min(1, r), 0.65) * 6.4; // a big bright swirl: white middle, pink, purple, deep purple at the edge
    const ph = (((Math.atan2(dy, dx) - spin - r * 7.5) % Math.PI) + Math.PI) % Math.PI; // two long curving galaxy arms
    const arc = Math.min(ph, Math.PI - ph) * r * c; // distance to the nearest arm, in pixels
    const thin = Math.min(1, r / 0.35); // arms get thinner towards the middle so they swirl into a point instead of a block
    if (r < 1) v += arc < 1.3 * thin ? 2 : arc < 2.6 * thin ? 1 : 0;
    if (r < 1) v += 0.7 * Math.sin(r * 16 + time * 4); // soft rings that flow in towards the middle
    v = Math.min(v, 6.4 + (r < 0.07 ? 2 : r < 0.13 ? 1 : 0)); // only a tiny bright spot at the very centre
    const col = RAMP_RGB[Math.max(0, Math.min(PORTAL_RAMP.length - 1, Math.floor(v)))], o = (y * N + x) * 4;
    px[o] = col[0]; px[o + 1] = col[1]; px[o + 2] = col[2]; px[o + 3] = 255;
  }
  g.putImageData(portalPx, 0, 0);
  // a few soft lavender twinkles that pop up now and then and fade
  for (let i = 0; i < 5; i++) {
    const life = (frame + i * 11) % 37; // each twinkle shows for a few frames, then waits a while
    if (life > 3) continue;
    const seed = Math.floor((frame + i * 11) / 37) * 7 + i * 13, a = (seed * 2.399) % 6.283, rr = 0.35 + ((seed * 0.618) % 1) * 0.55;
    const sx = Math.round(c + Math.cos(a) * rr * c), sy = Math.round(c + Math.sin(a) * rr * c);
    g.fillStyle = life === 1 || life === 2 ? '#d6a8ff' : '#9a5ae8';
    g.fillRect(sx, sy, 1, 1);
    if (life === 1 || life === 2) { g.fillStyle = '#9a5ae8'; g.fillRect(sx - 1, sy, 1, 1); g.fillRect(sx + 1, sy, 1, 1); g.fillRect(sx, sy - 1, 1, 1); g.fillRect(sx, sy + 1, 1, 1); }
  }
}
function portalTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = PORTAL_PX;
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; // crisp pixels
  return { t, g: cv.getContext('2d')! };
}

export class World {
  scene = new THREE.Scene();
  colliders: AABB[] = [];
  ground: THREE.Object3D[] = [];
  portalPos = new THREE.Vector3(0, 0, -22);
  private blocks: Block[] = [];
  private updaters: ((t: number, dt: number) => void)[] = [];
  sun: THREE.DirectionalLight;
  hemi = new THREE.HemisphereLight('#dff3ff', '#7a6a4a', 1.4);
  /** Brightness setting above 100% turns the lights up. */
  setLightBoost(k: number) { this.hemi.intensity = 1.4 * k; this.sun.intensity = 2.2 * k; }

  constructor() {
    const s = this.scene;
    s.background = new THREE.Color('#8fd3ff');
    s.fog = new THREE.Fog('#bfe6ff', 55, 120);

    s.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#fff3dc', 2.2);
    this.sun.position.set(18, 30, 12);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    const sc = this.sun.shadow.camera; sc.left = -30; sc.right = 30; sc.top = 30; sc.bottom = -30; sc.far = 80;
    this.sun.shadow.bias = -0.0008;
    s.add(this.sun, this.sun.target);

    this.buildGround();
    this.buildFountain(0, 0);
    this.buildPortal();
    this.buildStall(-14, -8, 0.5 * Math.PI, 0xd9304a, 0xffffff);
    this.buildStall(14, -8, -0.5 * Math.PI, 0x3a6df0, 0xffffff);
    this.buildStall(-14, 8, 0.5 * Math.PI, 0xffd23c, 0xff6ad5);
    this.buildStall(14, 8, -0.5 * Math.PI, 0x58c23c, 0xffffff);
    this.buildFence();
    for (const [x, z] of [[-22, -20], [22, -20], [-22, 20], [22, 20], [-24, 0], [24, 0], [-8, 22], [8, 22]]) this.buildTree(x, z);
    for (const [x, z] of [[-7, -14], [7, -14], [-7, 14], [7, 14], [-18, 0], [18, 0]]) this.buildLamp(x, z);
    this.buildBench(-5, 9, 0); this.buildBench(5, 9, 0); this.buildBench(-9, 0, Math.PI / 2); this.buildBench(9, 0, Math.PI / 2);
    this.buildStage(0, 20);
    this.flushBlocks();
    this.buildWheel(-40, -32);
    this.buildClouds();
    this.buildBalloons();
    this.buildBunting();
    this.buildApple();
  }

  private box(x: number, y: number, z: number, w: number, h: number, d: number, c: number, solid: boolean | 'ledge' | 'climb' = false) {
    this.blocks.push({ x, y, z, w, h, d, c });
    if (solid) this.colliders.push({ min: new THREE.Vector3(x - w / 2, y - h / 2, z - d / 2), max: new THREE.Vector3(x + w / 2, y + h / 2, z + d / 2), ...(solid === 'ledge' ? { ledge: true } : solid === 'climb' ? { climb: true } : {}) });
  }

  private flushBlocks() {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshLambertMaterial();
    const mesh = new THREE.InstancedMesh(geo, mat, this.blocks.length);
    const m = new THREE.Matrix4(); const col = new THREE.Color();
    this.blocks.forEach((b, i) => {
      m.makeScale(b.w, b.h, b.d).setPosition(b.x, b.y, b.z);
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, col.set(b.c));
    });
    mesh.castShadow = true; mesh.receiveShadow = true;
    this.scene.add(mesh);
    this.ground.push(mesh);
  }

  private buildGround() {
    const grass = grassTexture(); grass.repeat.set(60, 60);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshLambertMaterial({ map: grass }));
    g.rotation.x = -Math.PI / 2; g.position.y = -0.08; g.receiveShadow = true;
    this.scene.add(g); this.ground.push(g);
    const tiles = tileTexture(); tiles.repeat.set(13, 13);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(52, 52), new THREE.MeshLambertMaterial({ map: tiles, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
    p.rotation.x = -Math.PI / 2; p.position.y = 0; p.receiveShadow = true;
    this.scene.add(p); this.ground.push(p);
    // path to portal
    const path = new THREE.Mesh(new THREE.PlaneGeometry(4, 18), new THREE.MeshLambertMaterial({ color: '#e8a5c8', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
    path.rotation.x = -Math.PI / 2; path.position.set(0, 0.005, -13); path.receiveShadow = true;
    this.scene.add(path);
  }

  private buildFountain(cx: number, cz: number) {
    const r = 4;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      this.box(cx + Math.cos(a) * r, 0.45, cz + Math.sin(a) * r, 1.6, 0.9, 1.6, 0x9aa7c7);
    }
    const R = r + 0.8; // round, like the fountain's rim
    // only the stone rim is solid: jump over it and you can wade around inside the pool
    this.colliders.push({ min: new THREE.Vector3(cx - R, 0, cz - R), max: new THREE.Vector3(cx + R, 0.9, cz + R), round: true, hole: r - 0.8 });
    this.box(cx, 1.2, cz, 1.2, 2.4, 1.2, 0xb7c3de, 'climb'); // climb the middle column...
    this.colliders.push({ min: new THREE.Vector3(cx - 0.6, 2.4, cz - 0.6), max: new THREE.Vector3(cx + 0.6, 2.65, cz + 0.6), climb: true }); // (up through the bowl's edge)
    this.box(cx, 2.5, cz, 2.4, 0.3, 2.4, 0x9aa7c7, 'ledge'); // ...onto the bowl
    this.box(cx, 3.0, cz, 0.6, 1, 0.6, 0xb7c3de, 'climb'); // and up onto the very top
    const water = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.3, r - 0.3, 0.1, 24), new THREE.MeshLambertMaterial({ color: '#4fc8ff', transparent: true, opacity: 0.85, emissive: '#1d6fa8' }));
    water.position.set(cx, 0.75, cz);
    this.scene.add(water);
    // water jets: animated little cubes
    const dropGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
    const dropMat = new THREE.MeshLambertMaterial({ color: '#bdf0ff', emissive: '#3aa8e0' });
    const drops = new THREE.InstancedMesh(dropGeo, dropMat, 40);
    this.scene.add(drops);
    const m = new THREE.Matrix4();
    this.updaters.push((t) => {
      for (let i = 0; i < 40; i++) {
        const p = ((t * 0.7 + i / 40) % 1);
        const a = i * 2.39;
        const rr = p * 2.6;
        const y = 3.5 + p * 3 - p * p * 5.4;
        m.makeTranslation(cx + Math.cos(a) * rr, Math.max(0.8, y), cz + Math.sin(a) * rr);
        drops.setMatrixAt(i, m);
      }
      drops.instanceMatrix.needsUpdate = true;
      water.material.emissiveIntensity = 0.8 + Math.sin(t * 3) * 0.2;
    });
  }

  private buildPortal() {
    const { x, z } = this.portalPos;
    const stone = 0x7d6aa8, trim = 0xffd23c;
    for (const sx of [-3, 3]) {
      this.box(x + sx, 3, z, 1.4, 6, 1.4, stone, true);
      this.box(x + sx, 0.3, z, 1.8, 0.6, 1.8, trim);
    }
    this.box(x, 6.4, z, 7.4, 1, 1.6, stone, true);
    this.box(x, 7.1, z, 4, 0.5, 1.2, trim);
    this.box(x, 7.7, z, 1, 1, 1, 0xff5fa8);
    const { t: tex, g: pg } = portalTexture();
    let frame = 0, next = 0;
    drawLobbyPortal(pg, 0, 0, 0);
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 5.8), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.92, side: THREE.DoubleSide }));
    disc.position.set(x, 3, z);
    this.scene.add(disc);
    const light = new THREE.PointLight('#c77dff', 25, 14, 1.6);
    light.position.set(x, 3, z + 1.5);
    this.scene.add(light);
    // sparkles
    const spk = new THREE.InstancedMesh(new THREE.BoxGeometry(0.15, 0.15, 0.15), new THREE.MeshBasicMaterial({ color: '#a868e8' }), 24);
    this.scene.add(spk);
    const m = new THREE.Matrix4();
    this.updaters.push((t) => {
      if (t >= next) { next = t + 0.05; frame++; drawLobbyPortal(pg, t * 1.2, frame, t); tex.needsUpdate = true; } // flows and swirls smoothly, in chunky pixels
      light.intensity = 22 + Math.sin(t * 4) * 6;
      for (let i = 0; i < 24; i++) {
        const p = (t * 0.4 + i / 24) % 1;
        const a = i * 1.7 + t;
        const on = Math.sin(t * 0.9 + i * 2.3) > 0.55; // each sparkle only shows now and then
        m.makeScale(on ? 1 : 0, on ? 1 : 0, on ? 1 : 0).setPosition(x + Math.cos(a) * (2.6 - p * 2), 0.5 + p * 5.5, z + 0.6 + Math.sin(a) * 0.4);
        spk.setMatrixAt(i, m);
      }
      spk.instanceMatrix.needsUpdate = true;
    });
  }

  private buildStall(x: number, z: number, rot: number, ca: number, cb: number) {
    const c = Math.cos(rot), s = Math.sin(rot);
    const P = (lx: number, lz: number): [number, number] => [x + lx * c + lz * s, z - lx * s + lz * c];
    const B = (lx: number, y: number, lz: number, w: number, h: number, d: number, col: number, solid: boolean | 'ledge' | 'climb' = false) => {
      const [wx, wz] = P(lx, lz);
      const swap = Math.abs(s) > 0.5;
      this.box(wx, y, wz, swap ? d : w, h, swap ? w : d, col, solid);
    };
    B(0, 0.6, 0, 5, 1.2, 1.6, 0x9b6a3c, true); // counter
    B(0, 1.25, 0, 5.2, 0.1, 1.8, 0xc58a52);
    for (const lx of [-2.4, 2.4]) for (const lz of [-0.7, -2.6]) B(lx, 1.8, lz, 0.25, 3.6, 0.25, 0xf2e6d0, 'climb'); // climb a post...
    for (const lx of [-2.4, 2.4]) for (const lz of [-0.7, -2.6]) { const [wx, wz] = P(lx, lz); this.colliders.push({ min: new THREE.Vector3(wx - 0.125, 3.6, wz - 0.125), max: new THREE.Vector3(wx + 0.125, 3.9, wz + 0.125), climb: true }); } // (up through the cloth)
    B(0, 1.8, -2.7, 5, 3.6, 0.2, 0xe6d7bb, true);
    for (let i = 0; i < 6; i++) B(-2.5 + 0.42 + i * 0.83, 3.75, -1.3, 0.83, 0.3, 3.6, i % 2 ? ca : cb, 'ledge'); // ...onto the striped cloth roof
    for (let i = 0; i < 6; i++) B(-2.5 + 0.42 + i * 0.83, 3.35, 0.55, 0.83, 0.5, 0.1, i % 2 ? cb : ca);
    // prizes on counter
    const prize = [0xff6ad5, 0x3a6df0, 0xffd23c, 0x58c23c];
    for (let i = 0; i < 4; i++) B(-1.8 + i * 1.2, 1.55, 0, 0.5, 0.5, 0.5, prize[i]);
  }

  private buildFence() {
    const L = 27;
    for (let i = -L; i <= L; i += 2) {
      for (const [x, z] of [[i, -L], [i, L], [-L, i], [L, i]]) {
        if (Math.abs(i) < 3 && z === L) continue;
        this.box(x, 0.6, z, 0.4, 1.2, 0.4, 0xffffff);
      }
    }
    for (const [x, z, w, d] of [[0, -L, 2 * L, 0.2], [-L, 0, 0.2, 2 * L], [L, 0, 0.2, 2 * L], [-15, L, 24, 0.2], [15, L, 24, 0.2]]) {
      this.box(x, 0.9, z, w, 0.2, d, 0xff7a8a);
      this.colliders.push({ min: new THREE.Vector3(x - w / 2 - 0.3, 0, z - d / 2 - 0.3), max: new THREE.Vector3(x + w / 2 + 0.3, 1.2, z + d / 2 + 0.3) });
    }
  }

  private buildTree(x: number, z: number) {
    this.box(x, 1.5, z, 0.8, 3, 0.8, 0x8b4a2b, 'climb'); // climb the trunk...
    this.colliders.push({ min: new THREE.Vector3(x - 0.4, 3, z - 0.4), max: new THREE.Vector3(x + 0.4, 6.1, z + 0.4), climb: true }); // ...on up through the leaves (inside them, out of sight)
    const greens = [0x3f9d3a, 0x58c23c, 0x4aae3d];
    this.box(x, 3.6, z, 3, 1.6, 3, greens[0], 'ledge'); // stand on any layer of leaves
    this.box(x, 4.8, z, 2.2, 1.2, 2.2, greens[1], 'ledge');
    this.box(x, 5.7, z, 1.2, 0.8, 1.2, greens[2], 'ledge');
  }

  private buildLamp(x: number, z: number) {
    this.box(x, 0.2, z, 0.7, 0.4, 0.7, 0x3b3b46, true);
    this.box(x, 2, z, 0.25, 3.6, 0.25, 0x3b3b46, true);
    this.box(x, 3.9, z, 0.6, 0.6, 0.6, 0xfff19a);
    this.box(x, 4.3, z, 0.8, 0.2, 0.8, 0x3b3b46);
  }

  private buildBench(x: number, z: number, rot: number) {
    const sw = Math.abs(Math.sin(rot)) > 0.5;
    const W = sw ? 0.8 : 2.4, D = sw ? 2.4 : 0.8;
    this.box(x, 0.55, z, W, 0.15, D, 0xc47a4a, true);
    this.box(x + (sw ? 0 : -1), 0.25, z + (sw ? -1 : 0), 0.2, 0.5, 0.2, 0x3b3b46);
    this.box(x + (sw ? 0 : 1), 0.25, z + (sw ? 1 : 0), 0.2, 0.5, 0.2, 0x3b3b46);
  }

  private buildStage(x: number, z: number) {
    this.box(x, 0.35, z, 10, 0.7, 4, 0x8a52e0, true);
    this.box(x, 0.75, z, 10.2, 0.1, 4.2, 0xffd23c);
    for (let i = 0; i < 5; i++) this.box(x - 4 + i * 2, 0.2, z - 2.3, 1.6, 0.4, 0.6, 0x6e6e7a, true);
    // speakers
    for (const sx of [-5.6, 5.6]) { this.box(x + sx, 1.4, z, 1.2, 2.8, 1.2, 0x2a1e3a, 'climb'); this.box(x + sx, 1.8, z - 0.61, 0.7, 0.7, 0.05, 0x6e6e7a); }
  }

  private buildWheel(x: number, z: number) {
    const grp = new THREE.Group();
    grp.position.set(x, 13, z);
    grp.rotation.y = 0.6;
    const spokeMat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    const wheel = new THREE.Group();
    for (let i = 0; i < 12; i++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.4, 22, 0.4), spokeMat);
      sp.rotation.z = (i / 12) * Math.PI; wheel.add(sp);
    }
    const rim = new THREE.Mesh(new THREE.TorusGeometry(11, 0.4, 4, 24), new THREE.MeshLambertMaterial({ color: '#ff6ad5' }));
    wheel.add(rim);
    const cars: THREE.Mesh[] = [];
    const carCols = ['#d9304a', '#ffd23c', '#3a6df0', '#58c23c', '#ff9e2c', '#8a52e0'];
    for (let i = 0; i < 12; i++) {
      const car = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.6, 1.8), new THREE.MeshLambertMaterial({ color: carCols[i % 6] }));
      cars.push(car); grp.add(car);
    }
    grp.add(wheel);
    for (const sx of [-6, 6]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.8, 15, 0.8), spokeMat);
      leg.position.set(sx * 0.5, -6.5, 1.2); leg.rotation.z = sx > 0 ? 0.35 : -0.35; grp.add(leg);
      const leg2 = leg.clone(); leg2.position.z = -1.2; grp.add(leg2);
    }
    this.scene.add(grp);
    this.updaters.push((t) => {
      const a = t * 0.12;
      wheel.rotation.z = a;
      cars.forEach((c, i) => { const th = a + (i / 12) * Math.PI * 2; c.position.set(Math.cos(th) * 11, Math.sin(th) * 11 - 1, 0); });
    });
  }

  private buildClouds() {
    const mat = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#bcd8ee' });
    const clouds: THREE.Group[] = [];
    for (let i = 0; i < 9; i++) {
      const g = new THREE.Group();
      const n = 3 + ((Math.random() * 3) | 0);
      for (let j = 0; j < n; j++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(4 + Math.random() * 4, 1.6 + Math.random(), 3 + Math.random() * 3), mat);
        m.position.set(j * 3 - n, Math.random(), Math.random() * 2);
        g.add(m);
      }
      g.position.set(-90 + Math.random() * 180, 28 + Math.random() * 12, -90 + Math.random() * 140);
      clouds.push(g); this.scene.add(g);
    }
    this.updaters.push((_t, dt) => clouds.forEach((c) => { c.position.x += dt * 1.2; if (c.position.x > 100) c.position.x = -100; }));
  }

  private buildBalloons() {
    const cols = ['#ff4d6d', '#ffd23c', '#4dabff', '#7be35a', '#c77dff', '#ff9e2c'];
    const items: { g: THREE.Group; base: number; ph: number }[] = [];
    const spots = [[-12, -3], [12, -3], [-12, 13], [12, 13], [-2.5, 18], [2.5, 18]];
    spots.forEach(([x, z], i) => {
      const g = new THREE.Group();
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.1, 0.9), new THREE.MeshLambertMaterial({ color: cols[i % cols.length], emissive: cols[i % cols.length], emissiveIntensity: 0.15 }));
      const str = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.5, 0.04), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      str.position.y = -1.8; g.add(b, str);
      g.position.set(x, 5, z); this.scene.add(g);
      items.push({ g, base: 5 + (i % 3) * 0.4, ph: i });
    });
    this.updaters.push((t) => items.forEach((it) => { it.g.position.y = it.base + Math.sin(t * 1.4 + it.ph) * 0.3; it.g.rotation.z = Math.sin(t + it.ph) * 0.12; }));
  }

  /** a red apple lying on the plaza floor */
  private buildApple() {
    const g = new THREE.Group(), lam = (c: number) => new THREE.MeshLambertMaterial({ color: c });
    const b = (w: number, h: number, d: number, x: number, y: number, z: number, c: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(c)); m.position.set(x, y, z); m.castShadow = true; g.add(m); };
    b(0.34, 0.3, 0.34, 0, 0.15, 0, 0xd8242c); b(0.26, 0.06, 0.26, 0, 0.31, 0, 0xb81c24); b(0.1, 0.1, 0.1, -0.08, 0.2, 0.17, 0xff6a6a); // the apple, a shine
    b(0.04, 0.12, 0.04, 0, 0.39, 0, 0x5a3412); b(0.12, 0.03, 0.07, 0.07, 0.42, 0, 0x3fa83a); // stem and leaf
    g.position.set(2.2, 0, 4.5); g.rotation.y = 0.5; this.scene.add(g);
  }

  private buildBunting() {
    // bright, unshaded flags so they never look dark
    const cols = [0xff5a72, 0xffe24d, 0x4fb0ff, 0x7aea55, 0xff8ae6, 0xffa94a];
    const flags = new THREE.InstancedMesh(new THREE.ConeGeometry(0.16, 0.34, 3), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 160);
    const stringMat = new THREE.LineBasicMaterial({ color: 0x111111 });
    const m = new THREE.Matrix4(); const q = new THREE.Quaternion(); const e = new THREE.Euler(); const col = new THREE.Color();
    let n = 0;
    const lamps = [[-7, -14], [7, -14], [7, 14], [-7, 14], [-7, -14]];
    for (let k = 0; k < 4; k++) {
      if (k === 2) continue; // skip the line behind the spawn point so it never blocks the camera
      const [ax, az] = lamps[k], [bx, bz] = lamps[k + 1];
      // thin black string the flags hang from, sagging between the lamps
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 40; i++) { const p = i / 40; pts.push(new THREE.Vector3(ax + (bx - ax) * p, 4.15 + 0.17 - Math.sin(p * Math.PI) * 0.5, az + (bz - az) * p)); }
      this.scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), stringMat));
      for (let i = 1; i < 40 && n < 160; i++) {
        const p = i / 40;
        const sag = Math.sin(p * Math.PI) * 0.5;
        e.set(Math.PI, Math.atan2(bx - ax, bz - az), 0); q.setFromEuler(e);
        m.compose(new THREE.Vector3(ax + (bx - ax) * p, 4.15 - sag, az + (bz - az) * p), q, new THREE.Vector3(1, 1, 1));
        flags.setMatrixAt(n, m); flags.setColorAt(n, col.set(cols[n % cols.length])); n++;
      }
    }
    flags.count = n;
    this.scene.add(flags);
  }

  update(t: number, dt: number) { for (const u of this.updaters) u(t, dt); }
}
