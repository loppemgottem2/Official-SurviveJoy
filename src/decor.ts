// Level-name scenery: a level called "Cow Pasture" gets cows in the background, "Windmill Rise" a turning windmill,
// "Bat Cave" bats flapping about, and so on. Each word in a level's name that we know adds its own little voxel props
// behind and beside the fight, so levels of the same area don't all look the same.
import * as THREE from 'three';

export interface DecorKit {
  box(x: number, y: number, z: number, w: number, h: number, d: number, c: string, emissive?: string): THREE.Mesh;
  add(o: THREE.Object3D): void;
  /** runs every frame with the time in seconds */
  upd(fn: (t: number) => void): void;
  rnd(): number;
  tree(x: number, z: number, leaves?: string, dark?: string, s?: number): void;
  scene: THREE.Scene;
}

type Prop = (k: DecorKit, x: number, z: number, i: number) => void;

// ---- animals ----
const quad = (k: DecorKit, x: number, z: number, body: string, head: string, leg: string, s = 1, spots?: string, face = 1) => {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = face * (0.6 + k.rnd() * 0.8); k.add(g);
  const b = (bx: number, by: number, bz: number, w: number, h: number, d: number, c: string) => { const m = k.box(0, 0, 0, w * s, h * s, d * s, c); m.position.set(bx * s, by * s, bz * s); k.scene.remove(m); g.add(m); return m; };
  b(0, 0.9, 0, 0.8, 0.6, 1.4, body);
  if (spots) { b(0.2, 1.05, 0.2, 0.82, 0.3, 0.4, spots); b(-0.15, 0.85, -0.35, 0.82, 0.3, 0.35, spots); }
  const h = b(0, 1.2, 0.85, 0.5, 0.5, 0.5, head);
  for (const [lx, lz] of [[-0.28, 0.5], [0.28, 0.5], [-0.28, -0.5], [0.28, -0.5]]) b(lx, 0.3, lz, 0.18, 0.6, 0.18, leg);
  const t0 = k.rnd() * 6; k.upd((t) => { h.rotation.x = Math.max(0, Math.sin(t * 0.7 + t0)) * 0.5; }); // grazing
  return { g, b };
};
const cow: Prop = (k, x, z) => { const { b } = quad(k, x, z, '#f4f0e8', '#f4f0e8', '#3a3030', 1, '#2a2424'); b(0, 1.2, 1.12, 0.3, 0.2, 0.06, '#ffb0b8'); b(-0.3, 1.5, 0.85, 0.08, 0.16, 0.08, '#e8e0c8'); b(0.3, 1.5, 0.85, 0.08, 0.16, 0.08, '#e8e0c8'); };
const sheep: Prop = (k, x, z) => { const { b } = quad(k, x, z, '#f4f4f0', '#3a3030', '#3a3030', 0.75); b(0, 1.25, 0, 0.9, 0.3, 1.2, '#ffffff'); };
const goat: Prop = (k, x, z) => { const { b } = quad(k, x, z, '#d8ccb8', '#d8ccb8', '#6a5a4a', 0.7); b(-0.12, 1.55, 0.8, 0.08, 0.3, 0.08, '#8a7a6a'); b(0.12, 1.55, 0.8, 0.08, 0.3, 0.08, '#8a7a6a'); b(0, 0.85, 1.05, 0.1, 0.2, 0.1, '#ffffff'); };
const horse: Prop = (k, x, z) => { const { b } = quad(k, x, z, '#8a5a32', '#8a5a32', '#5a3a1e', 1.15); b(0, 1.5, 0.6, 0.12, 0.5, 0.5, '#3a2414'); b(0, 1.05, -0.78, 0.1, 0.5, 0.12, '#3a2414'); };
const pig: Prop = (k, x, z) => { const { b } = quad(k, x, z, '#ffb0b8', '#ffb0b8', '#e890a0', 0.6); b(0, 1.15, 1.12, 0.26, 0.2, 0.08, '#e88090'); };
const wolf: Prop = (k, x, z) => { const { b } = quad(k, x, z, '#7a7a86', '#7a7a86', '#5a5a66', 0.85); b(-0.15, 1.55, 0.8, 0.1, 0.2, 0.1, '#5a5a66'); b(0.15, 1.55, 0.8, 0.1, 0.2, 0.1, '#5a5a66'); b(0, 1, -0.85, 0.16, 0.16, 0.5, '#6a6a76'); };
const dog: Prop = (k, x, z) => { const { b } = quad(k, x, z, '#c8945a', '#c8945a', '#8a5a2a', 0.55); b(0, 1.05, -0.85, 0.12, 0.12, 0.4, '#c8945a'); };
const badger: Prop = (k, x, z) => { const { b } = quad(k, x, z, '#5a5a62', '#f0f0f0', '#2a2a30', 0.5); b(0, 1.22, 1.1, 0.16, 0.5, 0.1, '#1a1a20'); };
const small = (k: DecorKit, x: number, z: number, c: string, s: number, extra?: (b: (x: number, y: number, z: number, w: number, h: number, d: number, c: string) => void) => void, hop = 0) => {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = k.rnd() * 6; k.add(g);
  const b = (bx: number, by: number, bz: number, w: number, h: number, d: number, cc: string) => { const m = k.box(0, 0, 0, w * s, h * s, d * s, cc); m.position.set(bx * s, by * s, bz * s); k.scene.remove(m); g.add(m); };
  b(0, 0.3, 0, 0.5, 0.4, 0.7, c); b(0, 0.55, 0.35, 0.36, 0.34, 0.34, c); extra?.(b);
  if (hop) { const t0 = k.rnd() * 5; k.upd((t) => { g.position.y = Math.max(0, Math.sin(t * hop + t0)) * 0.3; }); }
};
const rabbit: Prop = (k, x, z) => small(k, x, z, '#e8dcc8', 0.6, (b) => { b(-0.08, 0.95, 0.35, 0.08, 0.36, 0.06, '#e8dcc8'); b(0.08, 0.95, 0.35, 0.08, 0.36, 0.06, '#e8dcc8'); b(0, 0.32, -0.38, 0.16, 0.16, 0.12, '#ffffff'); }, 3);
const hedgehog: Prop = (k, x, z) => small(k, x, z, '#6a4a2a', 0.6, (b) => { for (let i = 0; i < 5; i++) b(-0.2 + i * 0.1, 0.58, -0.1 + (i % 2) * 0.1, 0.06, 0.2, 0.06, '#3a2a1a'); b(0, 0.5, 0.55, 0.08, 0.08, 0.08, '#1a1a1a'); });
const squirrel: Prop = (k, x, z) => small(k, x, z, '#c86a2a', 0.45, (b) => { b(0, 0.8, -0.45, 0.3, 0.8, 0.2, '#d87a3a'); b(0, 0.9, 0.25, 0.4, 0.4, 0.3, '#f0b070'); }, 4);
const otter: Prop = (k, x, z) => small(k, x, z, '#6a4a2a', 0.7, (b) => { b(0, 0.15, -0.55, 0.16, 0.1, 0.5, '#5a3a1e'); b(0, 0.6, 0.55, 0.16, 0.08, 0.06, '#f0e0c8'); });
const bird = (k: DecorKit, x: number, y: number, z: number, c: string, beak: string, s = 1, fly = false) => {
  const g = new THREE.Group(); g.position.set(x, y, z); k.add(g);
  const add = (m: THREE.Mesh) => { k.scene.remove(m); g.add(m); return m; };
  add(k.box(0, 0.2 * s, 0, 0.3 * s, 0.26 * s, 0.44 * s, c)); add(k.box(0, 0.42 * s, 0.18 * s, 0.22 * s, 0.22 * s, 0.22 * s, c)); add(k.box(0, 0.4 * s, 0.34 * s, 0.08 * s, 0.06 * s, 0.12 * s, beak));
  const wl = add(k.box(-0.2 * s, 0.26 * s, 0, 0.3 * s, 0.05 * s, 0.3 * s, c)), wr = add(k.box(0.2 * s, 0.26 * s, 0, 0.3 * s, 0.05 * s, 0.3 * s, c));
  const t0 = k.rnd() * 6, r = 3 + k.rnd() * 4;
  if (fly) k.upd((t) => { const a = t * 0.5 + t0; g.position.set(x + Math.cos(a) * r, Math.max(2, y + Math.sin(t * 1.3 + t0) * 0.6), z + Math.sin(a) * r * 0.5); g.rotation.y = -a; wl.rotation.z = Math.sin(t * 14) * 0.7; wr.rotation.z = -Math.sin(t * 14) * 0.7; });
  return g;
};
const chicken: Prop = (k, x, z) => { const g = bird(k, x, 0, z, '#ffffff', '#ffb02a', 1.3); const red = k.box(0, 0, 0, 0.08, 0.12, 0.12, '#e8303a'); k.scene.remove(red); red.position.set(0, 0.85, 0.25); g.add(red); const t0 = k.rnd() * 5; k.upd((t) => { g.rotation.x = Math.max(0, Math.sin(t * 2 + t0)) * 0.5; }); };
const goose: Prop = (k, x, z) => { const g = bird(k, x, 0, z, '#f4f4f0', '#ff9a2a', 1.6); g.rotation.y = k.rnd() * 6; };
const crow: Prop = (k, x, z, i) => { bird(k, x, i % 2 ? 3.2 + k.rnd() * 1.5 : 0, z, '#1a1a22', '#3a3a40', 1.1, i % 2 === 1); }; // every other crow circles high up, the rest stand on the ground
const gull: Prop = (k, x, z) => { bird(k, x, 4 + k.rnd() * 2, z, '#f4f4f8', '#ffb02a', 1.2, true); };
const parrot: Prop = (k, x, z) => { k.box(x, 1, z, 0.12, 2, 0.12, '#8a5a2a'); k.box(x, 2, z, 0.8, 0.1, 0.1, '#8a5a2a'); bird(k, x, 2.05, z, '#e8303a', '#ffd23c', 1.3); };
const owl: Prop = (k, x, z) => { k.box(x, 0.5, z, 1.2, 1, 1.2, '#6a4a2a'); const g = bird(k, x, 1, z, '#8a6a4a', '#ffb02a', 1.8); const e = (dx: number) => { const m = k.box(0, 0, 0, 0.1, 0.1, 0.04, '#ffe27a', '#ffd23c'); k.scene.remove(m); m.position.set(dx, 0.85, 0.52); g.add(m); }; e(-0.1); e(0.1); g.rotation.y = 0.3; };
const heron: Prop = (k, x, z) => { k.box(x, 0.7, z, 0.06, 1.4, 0.06, '#e8c86a'); k.box(x, 1.6, z, 0.36, 0.5, 0.7, '#c8d0dc'); k.box(x, 2.15, z + 0.25, 0.1, 0.6, 0.1, '#c8d0dc'); k.box(x, 2.45, z + 0.35, 0.2, 0.18, 0.24, '#e8ecf0'); k.box(x, 2.45, z + 0.6, 0.06, 0.06, 0.4, '#ffb02a'); };
const bats: Prop = (k, x, z) => { for (let i = 0; i < 4; i++) bird(k, x + i, 3 + k.rnd() * 2, z, '#2a1a30', '#2a1a30', 0.8, true); };
const butterflies: Prop = (k, x, z) => { for (let i = 0; i < 4; i++) { const c = ['#ff8ac8', '#ffd23c', '#8ac8ff', '#ffffff'][i]; const m = k.box(x, 1, z, 0.22, 0.02, 0.14, c); const t0 = k.rnd() * 6; k.upd((t) => { m.position.set(x + Math.sin(t * 0.8 + t0) * 2.5, 1 + Math.sin(t * 2.2 + t0) * 0.5, z + Math.cos(t * 0.6 + t0) * 1.5); m.scale.x = 0.4 + Math.abs(Math.sin(t * 12 + t0)); }); } };
const bees: Prop = (k, x, z) => { k.box(x, 1, z, 0.1, 2, 0.1, '#6a4a2a'); k.box(x, 2.2, z, 0.8, 0.9, 0.8, '#e8b84a'); k.box(x, 2.2, z, 0.84, 0.1, 0.84, '#a8782a'); k.box(x, 2.45, z, 0.84, 0.1, 0.84, '#a8782a'); k.box(x, 2.05, z + 0.42, 0.16, 0.16, 0.04, '#2a1a10');
  for (let i = 0; i < 5; i++) { const m = k.box(x, 2, z, 0.1, 0.08, 0.1, '#ffd23c'); const t0 = k.rnd() * 6; k.upd((t) => { m.position.set(x + Math.sin(t * 3 + t0) * 1.2, 2 + Math.sin(t * 5 + t0) * 0.5, z + Math.cos(t * 2.5 + t0) * 1.2); }); } };
const crab: Prop = (k, x, z) => { const m = k.box(x, 0.15, z, 0.6, 0.25, 0.4, '#e8503a'); const a = k.box(x - 0.4, 0.2, z + 0.2, 0.2, 0.15, 0.15, '#e8503a'), b = k.box(x + 0.4, 0.2, z + 0.2, 0.2, 0.15, 0.15, '#e8503a'); const t0 = k.rnd() * 5; k.upd((t) => { const dx = Math.sin(t * 0.8 + t0) * 1.5; m.position.x = x + dx; a.position.x = x - 0.4 + dx; b.position.x = x + 0.4 + dx; }); };
const seal: Prop = (k, x, z) => { k.box(x, 0.35, z, 0.7, 0.6, 1.4, '#7a7a86'); k.box(x, 0.8, z + 0.6, 0.5, 0.5, 0.5, '#7a7a86'); k.box(x, 0.8, z + 0.88, 0.2, 0.12, 0.08, '#2a2a30'); };
const shark: Prop = (k, x, z) => { const f = k.box(x, 0.2, z, 0.12, 0.9, 0.7, '#5a6a7a'); f.rotation.x = -0.3; const t0 = k.rnd() * 6; k.upd((t) => { f.position.x = x + Math.sin(t * 0.5 + t0) * 8; f.position.z = z + Math.cos(t * 0.5 + t0) * 3; }); };
const fish: Prop = (k, x, z) => { const m = k.box(x, -0.1, z, 0.4, 0.2, 0.1, '#e8a03a'); const t0 = k.rnd() * 6; k.upd((t) => { const p = (t * 0.7 + t0) % 2; m.position.set(x + p * 2, -0.2 + Math.sin(p * Math.PI) * 1.2, z); m.rotation.z = Math.cos(p * Math.PI) * 0.8; }); };
const frog: Prop = (k, x, z) => small(k, x, z, '#4aac44', 0.5, (b) => { b(-0.12, 0.8, 0.45, 0.12, 0.12, 0.12, '#ffffff'); b(0.12, 0.8, 0.45, 0.12, 0.12, 0.12, '#ffffff'); }, 2.5);

// ---- things ----
const windmill: Prop = (k, x, z) => {
  for (let i = 0; i < 6; i++) k.box(x, 0.6 + i * 1.1, z, 2.6 - i * 0.22, 1.1, 2.6 - i * 0.22, i % 2 ? '#e8dcc8' : '#d8ccb8');
  k.box(x, 7.1, z, 1.4, 0.8, 1.6, '#a8503a'); k.box(x, 2, z + 1.31, 0.7, 1.2, 0.05, '#6a4020');
  const hub = new THREE.Group(); hub.position.set(x, 6.8, z + 1); k.add(hub);
  for (let i = 0; i < 4; i++) { const arm = new THREE.Group(); arm.rotation.z = (i * Math.PI) / 2; hub.add(arm); const m = k.box(0, 2, 0, 0.5, 3.8, 0.08, '#f4ecd8'); k.scene.remove(m); arm.add(m); const s = k.box(0, 2, 0, 0.08, 3.8, 0.1, '#6a4020'); k.scene.remove(s); arm.add(s); }
  k.upd((t) => { hub.rotation.z = t * 0.8; });
};
const hay: Prop = (k, x, z) => { const s = 0.8 + k.rnd() * 0.5; k.box(x, 0.55 * s, z, 1.6 * s, 1.1 * s, 1.1 * s, '#f2c84a'); k.box(x, 0.55 * s, z, 1.65 * s, 0.2 * s, 1.15 * s, '#c99a2a'); k.box(x, 1.3 * s, z, 1.2 * s, 0.4 * s, 0.9 * s, '#e8b83a'); };
const picnic: Prop = (k, x, z) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) k.box(x - 0.9 + i * 0.6, 0.02, z - 0.9 + j * 0.6, 0.6, 0.02, 0.6, (i + j) % 2 ? '#e8303a' : '#ffffff'); k.box(x + 0.5, 0.3, z, 0.7, 0.45, 0.45, '#b07a44'); k.box(x + 0.5, 0.62, z, 0.08, 0.3, 0.5, '#8a5a2a'); k.box(x - 0.4, 0.1, z + 0.3, 0.3, 0.15, 0.3, '#e8a03a'); };
const kite: Prop = (k, x, z) => { const m = k.box(x, 6, z, 1, 1.3, 0.05, '#ff5fa8'); m.rotation.z = 0.78; const tail = k.box(x, 5, z, 0.08, 1.4, 0.05, '#ffd23c'); k.upd((t) => { m.position.set(x + Math.sin(t * 0.6) * 1.2, 6 + Math.sin(t * 1.1) * 0.6, z); tail.position.set(m.position.x + Math.sin(t * 3) * 0.1, m.position.y - 1.2, z); }); };
const FLOWER: [RegExp, string[]][] = [[/daisy/, ['#ffffff', '#ffffff']], [/poppy/, ['#e8303a', '#ff5a4a']], [/bluebell/, ['#5a7aff', '#7a8aff']], [/lavender/, ['#a87ae8', '#b88af0']], [/dandelion|buttercup|sunflower|primrose/, ['#ffd23c', '#ffe27a']], [/clover/, ['#ffb0d8', '#ffffff']], [/rose/, ['#e8304a', '#ff8ab0']]];
const flowers = (cols: string[], tall = false): Prop => (k, x, z) => { for (let i = 0; i < 14; i++) { const fx = x + (k.rnd() - 0.5) * 4, fz = z + (k.rnd() - 0.5) * 3, h = tall ? 1.6 + k.rnd() : 0.3 + k.rnd() * 0.2; k.box(fx, h / 2, fz, 0.06, h, 0.06, '#3f8a2a'); k.box(fx, h + 0.05, fz, tall ? 0.6 : 0.26, tall ? 0.15 : 0.18, tall ? 0.6 : 0.26, cols[i % cols.length]); if (tall) k.box(fx, h + 0.1, fz, 0.25, 0.08, 0.25, '#6a4020'); } };
const fence: Prop = (k, x, z) => { for (let i = 0; i < 6; i++) k.box(x - 5 + i * 2, 0.6, z, 0.25, 1.2, 0.25, '#c8945a'); k.box(x, 0.85, z, 10.2, 0.16, 0.1, '#c8945a'); k.box(x, 0.45, z, 10.2, 0.16, 0.1, '#c8945a'); };
const cart: Prop = (k, x, z) => { k.box(x, 0.9, z, 2.2, 0.6, 1.3, '#9a6a3a'); for (const dx of [-0.7, 0.7]) for (const dz of [-0.7, 0.7]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.12, 10), new THREE.MeshLambertMaterial({ color: '#5a3a1e' })); w.rotation.x = Math.PI / 2; w.position.set(x + dx, 0.45, z + dz); k.add(w); } k.box(x + 1.7, 0.7, z, 1.6, 0.1, 0.1, '#7a4a26'); };
const silo: Prop = (k, x, z) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 6, 12), new THREE.MeshLambertMaterial({ color: '#c8c8d0' })); c.position.set(x, 3, z); k.add(c); const d = new THREE.Mesh(new THREE.SphereGeometry(1.3, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#a8503a' })); d.position.set(x, 6, z); k.add(d); };
const barrels: Prop = (k, x, z) => { for (const [dx, dz, y] of [[0, 0, 0], [0.9, 0.1, 0], [0.45, 0.05, 1]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.95, 10), new THREE.MeshLambertMaterial({ color: '#8a5a2a' })); b.position.set(x + dx, 0.48 + y * 0.95, z + dz); k.add(b); k.box(x + dx, 0.3 + y * 0.95, z + dz, 0.86, 0.06, 0.86, '#4a4a52'); k.box(x + dx, 0.7 + y * 0.95, z + dz, 0.86, 0.06, 0.86, '#4a4a52'); } };
const pumpkins: Prop = (k, x, z) => { // a neat row on a strip of soil, each with its own space, joined by a vine
  k.box(x, 0.03, z, 6.4, 0.06, 1.2, '#6a4424'); k.box(x, 0.08, z - 0.35, 6.2, 0.05, 0.08, '#3f8a2a');
  for (let i = 0; i < 5; i++) { const s = 0.6 + k.rnd() * 0.3, px = x - 2.6 + i * 1.3; k.box(px, s * 0.4 + 0.06, z, s, s * 0.8, s, i % 2 ? '#ff8a1c' : '#f07a14'); k.box(px - s * 0.2, s * 0.4 + 0.06, z + s * 0.5, 0.06, s * 0.7, 0.02, '#d86a10'); k.box(px + s * 0.2, s * 0.4 + 0.06, z + s * 0.5, 0.06, s * 0.7, 0.02, '#d86a10'); k.box(px, s * 0.85 + 0.06, z, 0.08, 0.2, 0.08, '#3f6a2a'); k.box(px + 0.3, 0.1, z - 0.3, 0.4, 0.04, 0.3, '#4aac44'); }
};
const bushes = (berry: string | null): Prop => (k, x, z) => { for (let i = 0; i < 4; i++) { const bx = x + i * 1.3 - 2, s = 0.9 + k.rnd() * 0.5; k.box(bx, s / 2, z, s, s, s, berry ? '#3f8a3a' : '#4a5a2a'); if (berry) for (let j = 0; j < 4; j++) k.box(bx + (k.rnd() - 0.5) * s, s * (0.3 + k.rnd() * 0.6), z + s / 2, 0.12, 0.12, 0.06, berry); else for (let j = 0; j < 3; j++) k.box(bx + (k.rnd() - 0.5) * s, s * (0.3 + k.rnd() * 0.6), z + s / 2, 0.04, 0.2, 0.2, '#c8b8a0'); } };
const crops = (top: string, leaf = '#4aac44'): Prop => (k, x, z) => { k.box(x, 0.05, z, 4, 0.1, 2.4, '#7a5230'); for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { k.box(x - 1.6 + i * 0.65, 0.25, z - 0.8 + j * 0.8, 0.14, 0.3, 0.14, leaf); k.box(x - 1.6 + i * 0.65, 0.1, z - 0.8 + j * 0.8 + 0.1, 0.22, 0.16, 0.22, top); } };
const well: Prop = (k, x, z) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1, 10), new THREE.MeshLambertMaterial({ color: '#9a9aa6' })); w.position.set(x, 0.5, z); k.add(w); k.box(x, 0.98, z, 1.4, 0.04, 1.4, '#2a4a7a'); for (const s of [-1, 1]) k.box(x + s * 0.8, 1.6, z, 0.12, 1.3, 0.12, '#7a4a26'); k.box(x, 2.3, z, 2.2, 0.3, 1.4, '#a8503a'); k.box(x, 1.9, z, 1.6, 0.08, 0.08, '#7a4a26'); k.box(x, 1.4, z, 0.3, 0.3, 0.3, '#8a5a2a'); };
const bell: Prop = (k, x, z) => { for (const s of [-1, 1]) k.box(x + s * 1, 1.8, z, 0.25, 3.6, 0.25, '#7a4a26'); k.box(x, 3.6, z, 2.4, 0.25, 0.3, '#7a4a26'); const g = new THREE.Group(); g.position.set(x, 3.5, z); k.add(g); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.6, 0.9, 10), new THREE.MeshLambertMaterial({ color: '#d8a83a' })); b.position.y = -0.5; g.add(b); k.upd((t) => { g.rotation.z = Math.sin(t * 2) * 0.35; }); };
const lanterns: Prop = (k, x, z) => { for (let i = 0; i < 3; i++) { const lx = x + i * 2 - 2; k.box(lx, 1.1, z, 0.12, 2.2, 0.12, '#3a3a40'); const l = k.box(lx, 2.3, z, 0.4, 0.5, 0.4, '#ffd27a', '#ffb02a'); const t0 = k.rnd() * 6; k.upd((t) => { (l.material as THREE.MeshLambertMaterial).emissiveIntensity = 0.7 + Math.sin(t * 6 + t0) * 0.3; }); } };
const candles: Prop = (k, x, z) => { for (let i = 0; i < 7; i++) { const cx = x + (k.rnd() - 0.5) * 3, cz = z + (k.rnd() - 0.5) * 2, h = 0.3 + k.rnd() * 0.5; k.box(cx, h / 2, cz, 0.14, h, 0.14, '#f4f0e0'); const f = k.box(cx, h + 0.1, cz, 0.08, 0.14, 0.08, '#ffb02a', '#ff8a00'); const t0 = k.rnd() * 6; k.upd((t) => { f.scale.y = 0.8 + Math.sin(t * 14 + t0) * 0.3; }); } };
const statue: Prop = (k, x, z) => { k.box(x, 0.4, z, 1.4, 0.8, 1.4, '#a0a0aa'); k.box(x, 1.5, z, 0.7, 1.4, 0.5, '#b8b8c0'); k.box(x, 2.45, z, 0.5, 0.5, 0.5, '#b8b8c0'); for (const s of [-1, 1]) k.box(x + s * 0.5, 1.7, z + 0.1, 0.2, 0.9, 0.2, '#b8b8c0'); k.box(x - 0.1, 2.35, z + 0.26, 0.06, 0.3, 0.02, '#6a8ac8'); };
const tombs: Prop = (k, x, z) => { for (let i = 0; i < 5; i++) { const tx = x + i * 1.4 - 2.8, tz = z + (k.rnd() - 0.5), h = 0.8 + k.rnd() * 0.5; const t = k.box(tx, h / 2, tz, 0.7, h, 0.2, '#8a8a96'); t.rotation.z = (k.rnd() - 0.5) * 0.3; k.box(tx, 0.05, tz + 0.7, 0.6, 0.1, 1.1, '#5a4a30'); } };
const coffin: Prop = (k, x, z) => { const c = k.box(x, 0.3, z, 0.9, 0.5, 2, '#4a3020'); c.rotation.y = 0.4; const l = k.box(x + 0.3, 0.6, z + 0.2, 0.9, 0.1, 2, '#5a3a26'); l.rotation.set(0, 0.6, 0.3); };
const mausoleum: Prop = (k, x, z) => { k.box(x, 1.5, z, 4, 3, 3, '#9a9aa6'); k.box(x, 3.2, z, 4.4, 0.4, 3.4, '#8a8a96'); for (let i = 0; i < 3; i++) k.box(x, 3.6 + i * 0.3, z, 3.4 - i * 1.2, 0.3, 2.8, '#8a8a96'); k.box(x, 1, z + 1.51, 1.2, 2, 0.05, '#2a2a30'); for (const s of [-1, 1]) k.box(x + s * 1.4, 1.5, z + 1.6, 0.4, 3, 0.4, '#b0b0bc'); };
const bones: Prop = (k, x, z) => { k.box(x, 0.25, z, 0.5, 0.45, 0.5, '#f0ead8'); k.box(x - 0.1, 0.3, z + 0.26, 0.1, 0.1, 0.02, '#1a1a1a'); k.box(x + 0.1, 0.3, z + 0.26, 0.1, 0.1, 0.02, '#1a1a1a'); for (let i = 0; i < 5; i++) { const b = k.box(x + (k.rnd() - 0.5) * 3, 0.06, z + (k.rnd() - 0.5) * 2, 0.8, 0.1, 0.12, '#e8e0cc'); b.rotation.y = k.rnd() * 3; } };
const web: Prop = (k, x, z) => { const g = new THREE.Group(); g.position.set(x, 2.5, z); k.add(g); for (let i = 0; i < 4; i++) { const m = k.box(0, 0, 0, 3, 0.03, 0.03, '#e8e8f0'); k.scene.remove(m); m.rotation.z = (i * Math.PI) / 4; g.add(m); } for (const r of [0.5, 1, 1.4]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.02, 3, 8), new THREE.MeshBasicMaterial({ color: '#e8e8f0' })); g.add(ring); } const sp = k.box(x, 2.2, z, 0.3, 0.3, 0.2, '#1a1a1a'); k.upd((t) => { sp.position.y = 2 + Math.sin(t * 0.8) * 0.6; }); };
const ghost: Prop = (k, x, z) => { const g = k.box(x, 2, z, 0.9, 1.3, 0.6, '#e8f0ff', '#8090b0'); (g.material as THREE.MeshLambertMaterial).transparent = true; (g.material as THREE.MeshLambertMaterial).opacity = 0.55; const t0 = k.rnd() * 6; k.upd((t) => { g.position.set(x + Math.sin(t * 0.4 + t0) * 3, 2 + Math.sin(t * 1.5 + t0) * 0.4, z); }); };
const camp: Prop = (k, x, z) => { const tent = new THREE.Mesh(new THREE.ConeGeometry(1.8, 2.4, 4), new THREE.MeshLambertMaterial({ color: '#8a6a3a' })); tent.position.set(x, 1.2, z); tent.rotation.y = Math.PI / 4; k.add(tent); k.box(x + 2.4, 0.15, z + 1, 1.2, 0.3, 0.3, '#6a4020'); k.box(x + 2.4, 0.15, z + 1, 0.3, 0.3, 1.2, '#6a4020'); const f = k.box(x + 2.4, 0.55, z + 1, 0.5, 0.7, 0.5, '#ff8a2a', '#ff5a00'); k.upd((t) => { f.scale.y = 0.8 + Math.sin(t * 12) * 0.2; }); };
const log: Prop = (k, x, z) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 4, 10), new THREE.MeshLambertMaterial({ color: '#7a4a26' })); l.rotation.z = Math.PI / 2; l.rotation.y = 0.3; l.position.set(x, 0.5, z); k.add(l); k.box(x + 1, 1.05, z, 0.4, 0.2, 0.4, '#4f8a3a'); };
const stump: Prop = (k, x, z) => { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 0.8, 10), new THREE.MeshLambertMaterial({ color: '#7a4a26' })); s.position.set(x, 0.4, z); k.add(s); k.box(x, 0.81, z, 1.2, 0.02, 1.2, '#d8b888'); const axe = k.box(x + 0.2, 1.2, z, 0.08, 0.9, 0.08, '#8a5a2a'); axe.rotation.z = 0.4; k.box(x + 0.02, 0.92, z, 0.1, 0.25, 0.4, '#9a9aa6'); for (let i = 0; i < 4; i++) k.box(x + 1.5 + i * 0.5, 0.2 + (i % 2) * 0.4, z + 0.8, 0.4, 0.4, 1.2, '#9a6a3a'); };
const shrooms: Prop = (k, x, z) => { for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, mx = x + Math.cos(a) * 1.6, mz = z + Math.sin(a) * 1.2, s = 0.6 + k.rnd() * 0.5; k.box(mx, 0.25 * s, mz, 0.14 * s, 0.5 * s, 0.14 * s, '#f0e8d8'); k.box(mx, 0.55 * s, mz, 0.5 * s, 0.18 * s, 0.5 * s, i % 3 ? '#c8323e' : '#a8703a'); k.box(mx + 0.1 * s, 0.65 * s, mz, 0.08, 0.03, 0.08, '#ffffff'); } };
const birch: Prop = (k, x, z) => { for (let i = 0; i < 3; i++) { const bx = x + i * 1.8 - 1.8; k.box(bx, 2, bx === x ? z - 1 : z, 0.4, 4, 0.4, '#f0f0ea'); for (let j = 0; j < 4; j++) k.box(bx, 0.6 + j * 0.9, z, 0.42, 0.1, 0.2, '#2a2a2a'); k.box(bx, 4.4, z, 1.8, 1.4, 1.8, '#9ad04a'); } };
const pines: Prop = (k, x, z) => { for (let i = 0; i < 3; i++) { const px = x + i * 2.4 - 2.4, s = 0.8 + k.rnd() * 0.5; k.box(px, 0.6 * s, z, 0.4 * s, 1.2 * s, 0.4 * s, '#6a4020'); for (let j = 0; j < 3; j++) k.box(px, (1.4 + j * 1) * s, z, (2.4 - j * 0.7) * s, 1 * s, (2.4 - j * 0.7) * s, '#2a6a3a'); } };
const oak: Prop = (k, x, z) => k.tree(x, z, '#4a9a3a', '#3a7a2a', 1.7);
const ferns: Prop = (k, x, z) => { for (let i = 0; i < 8; i++) { const fx = x + (k.rnd() - 0.5) * 4, fz = z + (k.rnd() - 0.5) * 2; for (let j = 0; j < 4; j++) { const f = k.box(fx, 0.4, fz, 0.15, 0.05, 1, '#3f9a3a'); f.rotation.set(-0.5, (j * Math.PI) / 2, 0); } } };
const boulders: Prop = (k, x, z) => { for (let i = 0; i < 4; i++) { const s = 0.7 + k.rnd() * 1.4; const r = k.box(x + (k.rnd() - 0.5) * 5, s / 2 - 0.1, z + (k.rnd() - 0.5) * 2, s * 1.2, s, s, k.rnd() > 0.5 ? '#8c8c98' : '#7a7a86'); r.rotation.y = k.rnd() * 3; } };
const arch: Prop = (k, x, z) => { for (const s of [-1, 1]) k.box(x + s * 1.6, 1.8, z, 1, 3.6, 1, '#8c8c98'); k.box(x, 3.9, z, 4.4, 0.9, 1.1, '#9a9aa6'); };
const totem: Prop = (k, x, z) => { const C = ['#c8503a', '#3a8a6a', '#e8b83a', '#6a4aa8']; for (let i = 0; i < 4; i++) { k.box(x, 0.5 + i, z, 1, 1, 1, C[i]); k.box(x - 0.2, 0.6 + i, z + 0.51, 0.18, 0.18, 0.02, '#1a1a1a'); k.box(x + 0.2, 0.6 + i, z + 0.51, 0.18, 0.18, 0.02, '#1a1a1a'); } k.box(x, 4, z, 2.4, 0.2, 0.5, '#c8503a'); };
const kiln: Prop = (k, x, z) => { const d = new THREE.Mesh(new THREE.SphereGeometry(1.4, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#a8603a' })); d.position.set(x, 0, z); k.add(d); k.box(x, 0.4, z + 1.3, 0.6, 0.6, 0.2, '#ff8a2a', '#ff5a00'); k.box(x, 1.8, z, 0.4, 1, 0.4, '#7a4a30'); };
const slingshot: Prop = (k, x, z) => { k.box(x, 0.8, z, 0.2, 1.6, 0.2, '#7a4a26'); for (const s of [-1, 1]) { const a = k.box(x + s * 0.3, 1.9, z, 0.16, 0.8, 0.16, '#7a4a26'); a.rotation.z = -s * 0.4; } k.box(x, 2.1, z, 0.7, 0.04, 0.04, '#c8a878'); };
const cave: Prop = (k, x, z) => { k.box(x, 2, z, 7, 4, 2, '#7a7a86'); k.box(x, 1.3, z + 1.01, 2.4, 2.6, 0.05, '#1a1a20'); k.box(x, 4.2, z, 5, 1, 1.8, '#6a6a76'); };
const sandcastle: Prop = (k, x, z) => { k.box(x, 0.4, z, 2, 0.8, 1.4, '#e8d08a'); for (const [dx, dz] of [[-0.8, -0.5], [0.8, -0.5], [-0.8, 0.5], [0.8, 0.5]]) k.box(x + dx, 1, z + dz, 0.5, 0.6, 0.5, '#e8d08a'); k.box(x, 1.3, z, 0.6, 1, 0.6, '#ecd79a'); k.box(x, 2.1, z, 0.04, 0.6, 0.04, '#6a4020'); k.box(x + 0.2, 2.25, z, 0.35, 0.22, 0.02, '#e8303a'); };
const chest: Prop = (k, x, z) => { k.box(x, 0.35, z, 1.2, 0.7, 0.8, '#8a5a2a'); const lid = k.box(x, 0.85, z - 0.3, 1.24, 0.12, 0.84, '#7a4a20'); lid.rotation.x = -0.7; k.box(x, 0.72, z, 1.1, 0.12, 0.7, '#ffd23c', '#ffb000'); k.box(x, 0.4, z + 0.41, 0.2, 0.2, 0.04, '#d8b04a'); for (let i = 0; i < 4; i++) k.box(x + 0.9 + i * 0.25, 0.04, z + 0.5, 0.2, 0.06, 0.2, '#ffd23c'); };
const bottle: Prop = (k, x, z) => { const b = k.box(x, 0.18, z, 0.3, 0.3, 0.7, '#6ab88a'); b.material = new THREE.MeshLambertMaterial({ color: '#6ab88a', transparent: true, opacity: 0.7 }); k.box(x, 0.18, z + 0.45, 0.14, 0.14, 0.2, '#8a5a2a'); k.box(x, 0.18, z, 0.16, 0.16, 0.4, '#f4ecd8'); };
const rowboat: Prop = (k, x, z) => { const b = k.box(x, 0.3, z, 3, 0.6, 1.3, '#8a5a2a'); b.rotation.set(0.15, 0.4, 0.2); k.box(x, 0.65, z, 2.6, 0.1, 1.1, '#6a4020'); const o = k.box(x + 1, 0.5, z + 1, 2.4, 0.08, 0.2, '#b07a44'); o.rotation.y = 0.8; };
const anchor: Prop = (k, x, z) => { k.box(x, 1.2, z, 0.2, 2.2, 0.2, '#5a5a66'); k.box(x, 2.2, z, 0.8, 0.15, 0.15, '#5a5a66'); k.box(x, 0.2, z, 1.6, 0.2, 0.2, '#5a5a66'); for (const s of [-1, 1]) k.box(x + s * 0.8, 0.45, z, 0.2, 0.5, 0.2, '#5a5a66'); const r = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.06, 4, 8), new THREE.MeshLambertMaterial({ color: '#5a5a66' })); r.position.set(x, 2.55, z); k.add(r); };
const cactus: Prop = (k, x, z) => { k.box(x, 1.2, z, 0.6, 2.4, 0.6, '#3f8a3a'); for (const s of [-1, 1]) { k.box(x + s * 0.6, 1.3, z, 0.6, 0.3, 0.3, '#3f8a3a'); k.box(x + s * 0.8, 1.8, z, 0.3, 0.9, 0.3, '#3f8a3a'); } k.box(x, 2.5, z, 0.3, 0.2, 0.3, '#ff8ac8'); };
const hut: Prop = (k, x, z) => { k.box(x, 1, z, 3, 2, 2.4, '#c8a46a'); const r = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.6, 4), new THREE.MeshLambertMaterial({ color: '#d8b86a' })); r.rotation.y = Math.PI / 4; r.position.set(x, 2.8, z); k.add(r); k.box(x, 0.8, z + 1.21, 0.8, 1.6, 0.05, '#6a4020'); };
const coral: Prop = (k, x, z) => { const C = ['#ff7a8a', '#ffa05a', '#c87aff', '#ff5aa8']; for (let i = 0; i < 6; i++) { const cx = x + (k.rnd() - 0.5) * 4, h = 0.6 + k.rnd(); k.box(cx, h / 2, z + (k.rnd() - 0.5) * 2, 0.2, h, 0.2, C[i % 4]); k.box(cx + 0.2, h * 0.7, z, 0.3, 0.15, 0.15, C[i % 4]); } };
const shells: Prop = (k, x, z) => { for (let i = 0; i < 8; i++) k.box(x + (k.rnd() - 0.5) * 5, 0.06, z + (k.rnd() - 0.5) * 3, 0.3, 0.12, 0.25, ['#ffe0f0', '#ffd8b0', '#ffffff'][i % 3]); };
const driftwood: Prop = (k, x, z) => { for (let i = 0; i < 3; i++) { const b = k.box(x + i * 0.8, 0.12, z + i * 0.3, 2.5, 0.22, 0.25, '#c8b89a'); b.rotation.y = k.rnd() * 2; } };
const pools: Prop = (k, x, z) => { for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.8 + k.rnd() * 0.5, 0.8, 0.04, 12), new THREE.MeshLambertMaterial({ color: '#4ab0e0', emissive: '#105070' })); p.position.set(x + i * 2 - 2, 0.03, z + (k.rnd() - 0.5) * 2); k.add(p); k.box(p.position.x + 0.2, 0.08, p.position.z, 0.3, 0.1, 0.2, '#ff8a3a'); } };
const kelp: Prop = (k, x, z) => { for (let i = 0; i < 6; i++) { const kx = x + i * 0.7 - 2, h = 1 + k.rnd() * 1.5; const m = k.box(kx, h / 2, z + (k.rnd() - 0.5), 0.2, h, 0.08, '#3a7a3a'); const t0 = k.rnd() * 6; k.upd((t) => { m.rotation.z = Math.sin(t * 1.5 + t0) * 0.15; }); } };
const palms: Prop = (k, x, z) => { for (let n = 0; n < 2; n++) { const px = x + n * 3; for (let i = 0; i < 6; i++) k.box(px + i * 0.12, 0.4 + i * 0.8, z, 0.45, 0.8, 0.45, i % 2 ? '#9a6a3a' : '#b07a44'); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2, l = k.box(px + 0.7 + Math.cos(a) * 1.1, 4.8, z + Math.sin(a) * 1.1, 2.4, 0.15, 0.6, '#2fa040'); l.rotation.set(0, -a, 0.3); } for (let i = 0; i < 3; i++) k.box(px + 0.5 + i * 0.25, 4.5, z + 0.2, 0.3, 0.3, 0.3, '#6a4a2a'); } };
const dunes: Prop = (k, x, z) => { for (let i = 0; i < 3; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(3 + k.rnd() * 2, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#e8d08a' })); d.scale.y = 0.35; d.position.set(x + i * 6 - 6, 0, z - 3); k.add(d); } };
const banners: Prop = (k, x, z) => { for (let i = 0; i < 3; i++) { const bx = x + i * 2.2 - 2.2, c = ['#3a5ad8', '#e8303a', '#ffd23c'][i]; k.box(bx, 1.8, z, 0.12, 3.6, 0.12, '#7a4a26'); const f = k.box(bx + 0.5, 3.2, z, 0.9, 0.6, 0.04, c); const t0 = k.rnd() * 6; k.upd((t) => { f.rotation.y = Math.sin(t * 3 + t0) * 0.3; }); } };
const tourney: Prop = (k, x, z) => { k.box(x, 0.6, z, 9, 0.12, 0.12, '#e8303a'); for (let i = 0; i < 5; i++) k.box(x - 4 + i * 2, 0.4, z, 0.15, 0.8, 0.15, '#f4f0e0'); const l = k.box(x + 2, 1.4, z - 1, 0.12, 0.12, 3.5, '#e8d8b0'); l.rotation.x = 0.3; k.box(x - 3, 0.5, z - 1.4, 0.8, 1, 0.1, '#3a5ad8'); };
const targets: Prop = (k, x, z) => { for (let i = 0; i < 3; i++) { const tx = x + i * 2.4 - 2.4; k.box(tx, 0.7, z, 0.12, 1.4, 0.12, '#7a4a26'); for (const [r, c] of [[0.7, '#f4f0e0'], [0.5, '#e8303a'], [0.3, '#f4f0e0'], [0.12, '#e8303a']] as const) { const d = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.06, 12), new THREE.MeshLambertMaterial({ color: c })); d.rotation.x = Math.PI / 2; d.position.set(tx, 1.6, z + 0.1 + (0.7 - r) * 0.04); k.add(d); } } };
const kennel: Prop = (k, x, z) => { k.box(x, 0.6, z, 1.6, 1.2, 1.4, '#a8603a'); const r = new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.8, 4), new THREE.MeshLambertMaterial({ color: '#7a3a2a' })); r.rotation.y = Math.PI / 4; r.position.set(x, 1.6, z); k.add(r); k.box(x, 0.45, z + 0.71, 0.6, 0.7, 0.05, '#2a1a10'); dog(k, x + 2, z + 0.6, 0); };
const smithy: Prop = (k, x, z) => { k.box(x, 0.4, z, 0.5, 0.8, 0.5, '#5a5a66'); k.box(x, 0.9, z, 1.2, 0.3, 0.5, '#4a4a52'); k.box(x + 2, 0.7, z, 1.4, 1.4, 1.2, '#7a6a6a'); const f = k.box(x + 2, 1, z + 0.61, 0.6, 0.5, 0.05, '#ff8a2a', '#ff5a00'); k.upd((t) => { (f.material as THREE.MeshLambertMaterial).emissiveIntensity = 0.8 + Math.sin(t * 9) * 0.2; }); const h = k.box(x + 0.2, 1.15, z, 0.1, 0.1, 0.5, '#7a4a26'); h.rotation.y = 0.5; };
const catapult: Prop = (k, x, z) => { k.box(x, 0.4, z, 2.4, 0.3, 1.4, '#7a4a26'); for (const s of [-1, 1]) k.box(x, 1, z + s * 0.6, 0.3, 1.2, 0.2, '#7a4a26'); const arm = k.box(x - 0.3, 1.4, z, 2.8, 0.2, 0.2, '#8a5a2a'); arm.rotation.z = 0.6; k.box(x - 1.3, 2.2, z, 0.5, 0.3, 0.5, '#5a3a1e'); k.box(x - 1.3, 2.45, z, 0.4, 0.4, 0.4, '#8c8c98'); };
const shields: Prop = (k, x, z) => { k.box(x, 1, z, 3, 0.12, 0.12, '#7a4a26'); for (const s of [-1, 1]) k.box(x + s * 1.4, 0.6, z, 0.12, 1.2, 0.12, '#7a4a26'); for (let i = 0; i < 3; i++) { k.box(x - 1 + i, 1.1, z + 0.12, 0.7, 0.9, 0.08, ['#3a5ad8', '#e8303a', '#e6e8ee'][i]); k.box(x - 1 + i, 1.1, z + 0.17, 0.15, 0.6, 0.02, '#ffd23c'); } };
const orchard: Prop = (k, x, z) => { for (let i = 0; i < 3; i++) { const tx = x + i * 3 - 3; k.tree(tx, z, '#4aac44', '#3a8a34', 0.9); for (let j = 0; j < 5; j++) k.box(tx + (k.rnd() - 0.5) * 2, 2.2 + k.rnd() * 1.2, z + 1.1, 0.22, 0.22, 0.22, '#e8303a'); } };
const tower: Prop = (k, x, z) => { for (const [dx, dz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) k.box(x + dx, 2.5, z + dz, 0.25, 5, 0.25, '#7a4a26'); k.box(x, 5, z, 2.4, 0.2, 2.4, '#8a5a2a'); k.box(x, 5.6, z, 2.4, 0.9, 0.1, '#8a5a2a'); const r = new THREE.Mesh(new THREE.ConeGeometry(1.9, 1.2, 4), new THREE.MeshLambertMaterial({ color: '#a8503a' })); r.rotation.y = Math.PI / 4; r.position.set(x, 6.8, z); k.add(r); };
const stone: Prop = (k, x, z) => { k.box(x, 1.3, z, 1.2, 2.6, 0.7, '#8c8c98'); k.box(x, 2.7, z, 1, 0.3, 0.6, '#7a7a86'); k.box(x, 1.5, z + 0.36, 0.4, 0.6, 0.02, '#c8b8ff', '#8a6aff'); };
const herbs: Prop = (k, x, z) => { for (let i = 0; i < 5; i++) { const px = x + i * 0.9 - 1.8; k.box(px, 0.25, z, 0.6, 0.5, 0.6, '#b8603a'); k.box(px, 0.65, z, 0.5, 0.35, 0.5, ['#4aac44', '#6ac04a', '#3f8a3a', '#a87ae8', '#4aac44'][i]); } };
const books: Prop = (k, x, z) => { k.box(x, 1.2, z, 2.4, 2.4, 0.6, '#6a4020'); for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) k.box(x - 1 + i * 0.3, 0.5 + r * 0.75, z + 0.25, 0.22, 0.55, 0.2, ['#c83a3a', '#3a6ac8', '#3a9a5a', '#d8a83a'][(i + r) % 4]); };
const moon: Prop = (k) => { const m = new THREE.Mesh(new THREE.SphereGeometry(3, 12, 8), new THREE.MeshBasicMaterial({ color: '#f4f0d0' })); m.position.set(-18, 22, -60); k.add(m); };
const sun: Prop = (k) => { const m = new THREE.Mesh(new THREE.SphereGeometry(4, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff2a0' })); m.position.set(20, 26, -70); k.add(m); };
const fog: Prop = (k) => { const f = k.scene.fog as THREE.Fog | null; if (f) { f.near *= 0.55; f.far *= 0.6; } };
const flags: Prop = (k, x, z) => { for (let i = 0; i < 2; i++) { k.box(x + i * 5, 2, z, 0.12, 4, 0.12, '#e8e8f0'); const f = k.box(x + i * 5 + 0.6, 3.7, z, 1.2, 0.5, 0.04, '#ff5a4a'); k.upd((t) => { f.scale.x = 0.8 + Math.sin(t * 6 + i) * 0.2; f.rotation.y = Math.sin(t * 5 + i) * 0.4; }); } };
const lark: Prop = (k, x, z) => { for (let i = 0; i < 3; i++) bird(k, x + i, 4 + i, z, '#a8885a', '#6a4a2a', 0.8, true); };
const crickets: Prop = (k, x, z) => { for (let i = 0; i < 4; i++) { const c = k.box(x + i, 0.1, z, 0.2, 0.1, 0.3, '#5a8a2a'); const t0 = k.rnd() * 6; k.upd((t) => { c.position.y = 0.1 + Math.max(0, Math.sin(t * 3 + t0)) * 0.5; }); } };
const ivy: Prop = (k, x, z) => { k.box(x, 1.5, z, 5, 3, 0.5, '#8c8c98'); for (let i = 0; i < 16; i++) k.box(x + (k.rnd() - 0.5) * 4.8, 0.3 + k.rnd() * 2.6, z + 0.27, 0.4, 0.4, 0.05, k.rnd() > 0.5 ? '#3f8a3a' : '#2f6a2a'); };
const moss: Prop = (k, x, z) => { for (let i = 0; i < 5; i++) { const s = 0.6 + k.rnd(); k.box(x + (k.rnd() - 0.5) * 4, s * 0.3, z + (k.rnd() - 0.5) * 2, s * 1.5, s * 0.6, s, '#5a9a3a'); } };
/** A gate that fits where it is (set from the level's place and name): a wooden farm gate on meadows and farms, mossy
 *  stone posts with ivy in the woods, black iron railings in graveyards, a pointed stone arch with doors at a church,
 *  a stone gatehouse with towers and a portcullis at the castle. Walls or fences run off both sides so it isn't left alone. */
let gateStyle: 'wood' | 'ivy' | 'iron' | 'church' | 'castle' = 'wood';
const gate: Prop = (k, x, z) => {
  const B = (bx: number, by: number, bz: number, w: number, h: number, d: number, c: string) => k.box(x + bx, by, z + bz, w, h, d, c);
  if (gateStyle === 'castle') {
    const st = '#8c8c98', dk = '#6e6e7a';
    B(0, 3.6, 0, 4.4, 1.4, 1.6, st); // the wall over the opening
    for (const sx of [-1, 1]) { // two square towers with battlements
      B(sx * 3.2, 2.9, 0, 2, 5.8, 2, st); for (const bx of [-0.7, 0.7]) for (const bz of [-0.7, 0.7]) B(sx * 3.2 + bx, 6.1, bz, 0.5, 0.6, 0.5, dk);
      B(sx * 3.2, 3.4, 1.01, 0.3, 0.8, 0.02, '#2a2a34'); // arrow slit
      B(sx * 7.2, 1.8, 0, 6, 3.6, 1.2, st); for (let i = 0; i < 4; i++) B(sx * (4.9 + i * 1.5), 3.9, 0, 0.6, 0.6, 1.2, dk); // walls off to the sides
    }
    for (let i = 0; i < 3; i++) B(-1.5 + i * 1.5, 4.6, 0, 0.6, 0.6, 1.6, dk);
    B(0, 1.45, -0.3, 2.4, 2.9, 0.1, '#1e1a16'); // dark passage
    for (let i = 0; i < 5; i++) B(-1 + i * 0.5, 1.9, 0.5, 0.1, 2.2, 0.1, '#3a3a42'); // portcullis, half raised
    for (let i = 0; i < 3; i++) B(0, 1.1 + i * 0.7, 0.5, 2.4, 0.1, 0.1, '#3a3a42');
    for (const sx of [-1, 1]) { B(sx * 3.2, 6.9, 0, 0.08, 1.2, 0.08, '#5a3a1e'); const f = B(sx * 3.2 + 0.4, 7.2, 0, 0.7, 0.45, 0.04, '#2a5ad8'); const t0 = sx; k.upd((t) => { f.rotation.y = Math.sin(t * 2 + t0) * 0.3; }); }
    return;
  }
  if (gateStyle === 'church') {
    const st = '#c8c0b0', dk = '#a8a090';
    for (const sx of [-1, 1]) { B(sx * 1.7, 1.8, 0, 0.9, 3.6, 0.9, st); B(sx * 1.7, 3.7, 0, 1.05, 0.2, 1.05, dk); B(sx * 1.4, 4.1, 0, 0.7, 0.6, 0.9, st); B(sx * 0.8, 4.6, 0, 0.7, 0.5, 0.9, st); }
    B(0, 5, 0, 0.9, 0.5, 0.9, st); B(0, 5.6, 0, 0.12, 0.8, 0.12, '#e8d070'); B(0, 5.75, 0, 0.5, 0.12, 0.12, '#e8d070'); // pointed top and a little cross
    for (const sx of [-1, 1]) { const d = B(sx * 0.62, 1.7, 0.1, 1.22, 3.4, 0.14, '#6a4020'); d.rotation.y = sx * 0.5; B(sx * 0.62, 1.7, 0.2, 0.08, 3.2, 0.04, '#4a2a14'); }
    for (const sx of [-1, 1]) B(sx * 5.3, 0.9, 0, 6.4, 1.8, 0.7, dk); // low stone wall off to the sides
    return;
  }
  if (gateStyle === 'iron') {
    const st = '#9a9aa4', ir = '#141418';
    for (const sx of [-1, 1]) { B(sx * 1.8, 1.6, 0, 0.7, 3.2, 0.7, st); B(sx * 1.8, 3.3, 0, 0.9, 0.25, 0.9, '#55555e'); B(sx * 1.8, 3.65, 0, 0.45, 0.45, 0.45, '#e8e0cc'); B(sx * 1.8, 3.65, 0.23, 0.3, 0.1, 0.02, ir); } // skulls on the posts
    for (const sx of [-1, 1]) { // two iron gate leaves, one hanging open
      const g = new THREE.Group(); g.position.set(x + sx * 1.45, 0, z); g.rotation.y = sx > 0 ? -0.7 : 0.15; k.add(g);
      const b = (bx: number, by: number, w: number, h: number) => { const m = k.box(0, 0, 0, w, h, 0.08, ir); m.position.set(bx, by, 0); k.scene.remove(m); g.add(m); };
      for (let i = 0; i < 5; i++) { b(-sx * (0.15 + i * 0.28), 1.4, 0.07, 2.6); b(-sx * (0.15 + i * 0.28), 2.8, 0.14, 0.2); }
      b(-sx * 0.7, 0.4, 1.4, 0.08); b(-sx * 0.7, 2.3, 1.4, 0.08);
    }
    B(0, 3.4, 0, 3.6, 0.1, 0.1, ir); B(0, 3.75, 0, 0.1, 0.6, 0.1, ir); // iron arch bar
    for (const sx of [-1, 1]) for (let i = 0; i < 9; i++) { B(sx * (2.6 + i * 0.5), 1, 0, 0.07, 2, 0.07, ir); B(sx * (2.6 + i * 0.5), 2.05, 0, 0.12, 0.16, 0.12, ir); } // railings
    for (const sx of [-1, 1]) for (const y of [0.3, 1.7]) B(sx * 4.6, y, 0, 4.2, 0.07, 0.07, ir);
    return;
  }
  // wooden farm gate (meadow, farm, woods): two thick posts, a five-bar gate with a cross brace, swung half open
  const wd = gateStyle === 'ivy' ? '#6a4a2a' : '#c8945a', post = gateStyle === 'ivy' ? '#8c8c80' : '#8a5a2a';
  for (const sx of [-1, 1]) { B(sx * 1.7, 1, 0, 0.42, 2, 0.42, post); B(sx * 1.7, 2.05, 0, 0.5, 0.12, 0.5, gateStyle === 'ivy' ? '#7a7a6e' : '#6a4020'); }
  const g = new THREE.Group(); g.position.set(x - 1.5, 0, z); g.rotation.y = -0.55; k.add(g);
  const b = (bx: number, by: number, w: number, h: number, rz = 0) => { const m = k.box(0, 0, 0, w, h, 0.1, wd); m.position.set(bx, by, 0); m.rotation.z = rz; k.scene.remove(m); g.add(m); };
  for (let i = 0; i < 5; i++) b(1.5, 0.35 + i * 0.3, 3, 0.12);
  b(0.08, 0.95, 0.16, 1.4); b(2.92, 0.95, 0.16, 1.4); b(1.5, 0.95, 3.2, 0.12, 0.4); // ends and the brace
  for (const sx of [-1, 1]) { for (let i = 0; i < 4; i++) B(sx * (3.6 + i * 1.9), 0.6, 0, 0.22, 1.2, 0.22, wd); for (const y of [0.45, 0.9]) B(sx * 6.45, y, 0, 6.2, 0.14, 0.1, wd); } // fences off both sides
  if (gateStyle === 'ivy') for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) B(sx * 1.7 + (k.rnd() - 0.5) * 0.5, 0.3 + k.rnd() * 1.8, 0.22, 0.25, 0.25, 0.05, i % 2 ? '#3a7a2a' : '#2a5a20'); // ivy up the posts
};
const hollowTree: Prop = (k, x, z) => { k.box(x, 2, z, 2, 4, 2, '#6a4a2a'); k.box(x, 1, z + 1.01, 0.9, 1.4, 0.05, '#1a1208'); k.box(x, 4.6, z, 3.4, 1.8, 3.4, '#3f8a3a'); for (const s of [-1, 1]) { const r = k.box(x + s * 1.2, 0.2, z + 0.4, 1.2, 0.4, 0.4, '#5a3a1e'); r.rotation.y = s * 0.4; } };
const thorn: Prop = bushes(null);
const coconuts: Prop = (k, x, z) => { for (let i = 0; i < 5; i++) k.box(x + (k.rnd() - 0.5) * 3, 0.2, z + (k.rnd() - 0.5) * 2, 0.4, 0.4, 0.4, '#6a4a2a'); };
const xmark: Prop = (k, x, z) => { for (const r of [0.78, -0.78]) { const m = k.box(x, 0.03, z, 1.6, 0.03, 0.3, '#c8303a'); m.rotation.y = r; } k.box(x + 1.2, 0.5, z, 0.12, 1.2, 0.5, '#8a6a3a'); };
const crates: Prop = (k, x, z) => { for (const [dx, y, dz] of [[0, 0, 0], [1.1, 0, 0.2], [0.5, 1, 0.1]]) { k.box(x + dx, 0.5 + y, z + dz, 1, 1, 1, '#a8783a'); k.box(x + dx, 0.5 + y, z + dz + 0.51, 0.9, 0.12, 0.02, '#6a4020'); } };
const moths: Prop = (k, x, z) => { lanterns(k, x, z, 0); for (let i = 0; i < 4; i++) { const m = k.box(x, 2.3, z, 0.12, 0.02, 0.1, '#e8dcc8'); const t0 = k.rnd() * 6; k.upd((t) => { m.position.set(x - 2 + (i % 3) * 2 + Math.sin(t * 5 + t0) * 0.4, 2.3 + Math.cos(t * 4 + t0) * 0.3, z + Math.sin(t * 3 + t0) * 0.4); }); } };

/** Words in level names -> the props they bring (with how many). The first ones found are used (up to 3 kinds). */
const RULES: [RegExp, Prop, number][] = [
  [/cow|pasture/, cow, 2], [/sheep/, sheep, 3], [/goat/, goat, 2], [/chicken|coop/, chicken, 4], [/goose|duck/, goose, 3], [/horse|stable|hoof|stall/, horse, 2], [/pig|sty/, pig, 2],
  [/rabbit|warren/, rabbit, 3], [/hedgehog/, hedgehog, 2], [/squirrel|acorn/, squirrel, 2], [/badger/, badger, 2], [/wolf|howl/, wolf, 2], [/otter|beaver/, otter, 2], [/frog|toad(?!stool)/, frog, 3], [/minnow|fish/, fish, 3],
  [/crow|raven/, crow, 4], [/gull/, gull, 3], [/parrot/, parrot, 1], [/owl/, owl, 1], [/heron|kingfisher/, heron, 1], [/bat/, bats, 1], [/butterfl/, butterflies, 1], [/bee|honey/, bees, 1], [/lark/, lark, 1], [/cricket/, crickets, 1],
  [/crab/, crab, 3], [/seal/, seal, 2], [/shark/, shark, 2], [/spider/, web, 1], [/ghost|wail|haunt|souls/, ghost, 2], [/moth/, moths, 1],
  [/windmill|\bmill\b/, windmill, 1], [/hay/, hay, 3], [/picnic/, picnic, 1], [/kite/, kite, 1],
  [/daisy|poppy|bluebell|lavender|dandelion|buttercup|primrose|clover|rose\b|flower/, flowers([]), 2], [/sunflower/, flowers(['#ffd23c'], true), 1],
  [/fence|stile/, fence, 1], [/gate|door/, gate, 1], [/cart/, cart, 1], [/silo/, silo, 1], [/cider|barrel|tar\b|rum/, barrels, 2], [/pumpkin/, pumpkins, 1],
  [/berry/, bushes('#5a3aa8'), 1], [/bramble|thorn|hedge/, thorn, 1], [/carrot/, crops('#ff8a1c'), 1], [/turnip/, crops('#e8d8f0'), 1], [/barley|grain/, crops('#e0b84a', '#c8a43a'), 1],
  [/well\b/, well, 1], [/bell|belfry/, bell, 1], [/lantern|light/, lanterns, 1], [/candle/, candles, 1], [/statue|weeping/, statue, 1], [/tomb|grave|crypt|coffin/, tombs, 1], [/coffin/, coffin, 1], [/mausoleum/, mausoleum, 1],
  [/bone|skull/, bones, 2], [/camp|hunter/, camp, 1], [/log\b/, log, 1], [/stump|woodcutter/, stump, 1], [/mushroom|toadstool/, shrooms, 1], [/birch/, birch, 1], [/pine/, pines, 1], [/oak/, oak, 1], [/fern/, ferns, 1],
  [/ivy/, ivy, 1], [/moss/, moss, 1], [/hollow tree|root/, hollowTree, 1], [/boulder|rubble|crag|scree|pebble|rocky/, boulders, 1], [/arch/, arch, 1], [/totem/, totem, 1], [/kiln/, kiln, 1], [/slingshot/, slingshot, 1], [/cave/, cave, 1],
  [/lookout|watch/, tower, 1], [/sandcastle/, sandcastle, 1], [/chest|treasure|loot|cache/, chest, 1], [/buried|map/, xmark, 1], [/bottle/, bottle, 1], [/rowboat|shipwreck|sunken/, rowboat, 1], [/anchor/, anchor, 1],
  [/cactus/, cactus, 2], [/hut/, hut, 1], [/coral|reef/, coral, 1], [/shell/, shells, 1], [/driftwood/, driftwood, 1], [/tide/, pools, 1], [/kelp/, kelp, 1], [/palm/, palms, 1], [/coconut/, coconuts, 1], [/dune/, dunes, 1], [/smuggler/, crates, 1],
  [/banner|pennant|herald/, banners, 1], [/lance|tourney|joust|knight's field/, tourney, 1], [/training|archer/, targets, 1], [/kennel/, kennel, 1], [/smithy|forge/, smithy, 1], [/siege/, catapult, 1], [/shield/, shields, 1], [/orchard/, orchard, 1],
  [/herb/, herbs, 1], [/library|scroll/, books, 1], [/stone|shrine|sermon/, stone, 1], [/moon/, moon, 1], [/sun/, sun, 1], [/fog|misty|mist/, fog, 1], [/windy|breeze|kite hill/, flags, 1],
];

/** Background spots for props: behind the fight and off to its sides, never in front of the camera. */
const SPOTS: [number, number][] = [[-4.5, -11], [4.5, -11.5], [0, -14], [-7, -14.5], [7, -15], [-2.5, -17.5], [3, -18], [-9, -10], [9, -10], [-6, -19], [6, -19.5]];

/** Adds the scenery the level's name asks for. Returns the words it matched (for testing). */
/** On a beach, island or sea rock the water starts just behind the fight: land things stand on the sand beside it. */
const SHORE_SPOTS: [number, number][] = [[-7.5, -5.5], [7.5, -6], [-10.5, -3.5], [10.5, -4], [-5, -6.5], [5, -6.8], [-13, -1], [13, -1.5]];
/** the things that belong out in the water */
const IN_WATER = new Set<Prop>([shark, fish, rowboat, kelp, coral, gull, bats, lark, butterflies, kite, moon, sun, fog]);

export function addDecor(k: DecorKit, name: string, shore = false, theme = ''): number {
  const n = name.toLowerCase(); let spot = 0, land = 0, kinds = 0;
  gateStyle = /grave|skull|rotten|creaky|crypt|bone|ghoul|tomb/.test(n) ? 'iron' : theme === 'castle' || theme === 'castlefield' || /gatehouse|postern|outer gate|banner gate/.test(n) ? 'castle'
    : theme === 'church' || theme === 'chapel' || /abbey/.test(n) ? 'church' : theme === 'forest' || theme === 'woods' || /ivy/.test(n) ? 'ivy' : 'wood';
  for (const [re, prop, count] of RULES) {
    if (!re.test(n) || kinds >= 3) continue;
    kinds++;
    let p = prop;
    if (re.source.startsWith('daisy')) { const f = FLOWER.find(([r]) => r.test(n)); p = flowers(f ? f[1] : ['#ff8ac8', '#ffd23c', '#ffffff', '#a87ae8']); }
    const onShore = shore && !IN_WATER.has(prop);
    for (let i = 0; i < count; i++) {
      if (p === gate) { p(k, 0, gateStyle === 'iron' ? -8.5 : -12.5, i); continue; } // (in the graveyard's fog it comes closer) // the gate: right behind the middle of the fight, facing you
      const [x, z] = onShore ? SHORE_SPOTS[land++ % SHORE_SPOTS.length] : SPOTS[spot++ % SPOTS.length];
      p(k, x + (k.rnd() - 0.5) * (onShore ? 0.6 : 1.5), z + (k.rnd() - 0.5) * (onShore ? 0.4 : 1), i);
    }
  }
  return kinds;
}
