import * as THREE from 'three';
import { Look, PRESETS, Skin, Legacy, makeSkin, makeLegacy, lidx as idx, LN as N, catalogSkin, catalogHD, idx as hidx, faceDims } from './skin';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'legendary';
export type Slot = 'head' | 'face' | 'back';
export const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'legendary'];
export const RARITY_COLOR: Record<Rarity, string> = { common: '#3fb43a', uncommon: '#3a8dff', rare: '#a84dff', legendary: '#ffb21c' };

// ---------------- accessories ----------------
export interface Accessory {
  id: string; name: string; slot: Slot; price: number; unitOnly?: boolean;
  build(): THREE.Group; animate?(g: THREE.Group, t: number): void;
}
const mat = (c: string, e = 0) => new THREE.MeshLambertMaterial({ color: c, emissive: e ? c : '#000000', emissiveIntensity: e });
function bx(g: THREE.Group, w: number, h: number, d: number, x: number, y: number, z: number, c: string, e = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c, e)); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m;
}
// Head group origin sits at the neck; the head cube spans y 0..0.86, x/z -0.43..0.43.
// Back items attach to the body group (torso spans y 0..0.78, back face at z -0.22).
export const ACCESSORIES: Accessory[] = [
  { id: 'party_hat', name: 'Party Hat', slot: 'head', price: 150, build() {
    const g = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.62, 4), mat('#ff5fa8')); cone.rotation.y = Math.PI / 4; cone.position.y = 1.17; g.add(cone);
    bx(g, 0.5, 0.08, 0.5, 0, 0.92, 0, '#ffd23c'); bx(g, 0.16, 0.16, 0.16, 0, 1.52, 0, '#ffffff'); return g; } },
  { id: 'beanie', name: 'Cozy Beanie', slot: 'head', price: 120, build() {
    const g = new THREE.Group(); bx(g, 0.94, 0.32, 0.94, 0, 0.78, 0, '#1f9ea8'); bx(g, 0.96, 0.1, 0.96, 0, 0.64, 0, '#0f4c5c'); bx(g, 0.22, 0.22, 0.22, 0, 1.03, 0, '#ffffff'); return g; } },
  { id: 'cat_ears', name: 'Cat Ears', slot: 'head', price: 180, build() {
    const g = new THREE.Group();
    for (const s of [-1, 1]) { bx(g, 0.24, 0.26, 0.12, s * 0.26, 0.98, 0, '#3b3b46'); bx(g, 0.12, 0.14, 0.13, s * 0.26, 0.97, 0.01, '#ff7a8a'); }
    return g; } },
  { id: 'top_hat', name: 'Top Hat', slot: 'head', price: 350, build() {
    const g = new THREE.Group(); bx(g, 1.16, 0.06, 1.16, 0, 0.89, 0, '#2a1e3a'); bx(g, 0.72, 0.62, 0.72, 0, 1.22, 0, '#2a1e3a'); bx(g, 0.74, 0.12, 0.74, 0, 0.98, 0, '#d9304a'); return g; } },
  { id: 'headphones', name: 'Beat Phones', slot: 'head', price: 300, build() {
    const g = new THREE.Group(); bx(g, 1.02, 0.1, 0.16, 0, 0.92, 0, '#3b3b46');
    for (const s of [-1, 1]) { bx(g, 0.08, 0.5, 0.12, s * 0.48, 0.68, 0, '#3b3b46'); bx(g, 0.14, 0.32, 0.32, s * 0.5, 0.42, 0, '#ff9e2c'); }
    return g; } },
  { id: 'crown', name: 'Royal Crown', slot: 'head', price: 900, build() {
    const g = new THREE.Group(); const c = '#ffd23c';
    bx(g, 0.9, 0.16, 0.08, 0, 0.94, 0.41, c); bx(g, 0.9, 0.16, 0.08, 0, 0.94, -0.41, c); bx(g, 0.08, 0.16, 0.9, 0.41, 0.94, 0, c); bx(g, 0.08, 0.16, 0.9, -0.41, 0.94, 0, c);
    for (const [x, z] of [[-0.41, 0.41], [0.41, 0.41], [-0.41, -0.41], [0.41, -0.41], [0, 0.41], [0, -0.41]]) bx(g, 0.1, 0.18, 0.1, x, 1.1, z, c);
    bx(g, 0.14, 0.12, 0.04, 0, 0.94, 0.46, '#d9304a', 0.4); return g; } },
  { id: 'sunglasses', name: 'Cool Shades', slot: 'face', price: 140, build() {
    const g = new THREE.Group(); bx(g, 0.88, 0.06, 0.04, 0, 0.47, 0.45, '#111'); for (const s of [-1, 1]) bx(g, 0.3, 0.18, 0.04, s * 0.2, 0.39, 0.46, '#111'); return g; } },
  { id: 'mustache', name: 'Fancy Mustache', slot: 'face', price: 100, build() {
    const g = new THREE.Group(); bx(g, 0.34, 0.08, 0.04, 0, 0.21, 0.45, '#5a2e1c'); for (const s of [-1, 1]) bx(g, 0.1, 0.08, 0.04, s * 0.2, 0.17, 0.45, '#5a2e1c'); return g; } },
  { id: 'backpack', name: 'Adventure Pack', slot: 'back', price: 200, build() {
    const g = new THREE.Group(); bx(g, 0.58, 0.58, 0.24, 0, 0.42, -0.34, '#c47a4a'); bx(g, 0.5, 0.16, 0.06, 0, 0.32, -0.48, '#8b4a2b'); return g; } },
  { id: 'cape', name: 'Hero Cape', slot: 'back', price: 400, build() {
    const g = new THREE.Group(); const m = bx(g, 0.74, 1.05, 0.05, 0, 0.22, -0.26, '#d9304a'); m.rotation.x = 0.12; return g; },
    animate(g, t) { g.children[0].rotation.x = 0.12 + Math.sin(t * 3) * 0.05; } },
  // formerly crate items, now sold in the Shop
  { id: 'bunny_ears', name: 'Bunny Ears', slot: 'head', price: 450, build() {
    const g = new THREE.Group(); for (const s of [-1, 1]) { bx(g, 0.18, 0.56, 0.1, s * 0.2, 1.14, 0, '#ffffff'); bx(g, 0.08, 0.42, 0.11, s * 0.2, 1.13, 0.01, '#ffb3d0'); } return g; } },
  { id: 'star_glasses', name: 'Star Specs', slot: 'face', price: 450, build() {
    const g = new THREE.Group(); bx(g, 0.86, 0.05, 0.04, 0, 0.47, 0.45, '#ffd23c');
    for (const s of [-1, 1]) { const m = bx(g, 0.26, 0.26, 0.04, s * 0.21, 0.4, 0.46, '#ff5fa8', 0.3); m.rotation.z = Math.PI / 4; }
    return g; } },
  { id: 'wings', name: 'Angel Wings', slot: 'back', price: 1000, build() {
    const g = new THREE.Group();
    for (const s of [-1, 1]) { const w = new THREE.Group(); w.position.set(s * 0.12, 0.55, -0.26); bx(w, 0.7, 0.5, 0.05, s * 0.36, 0.05, 0, '#ffffff', 0.2); bx(w, 0.45, 0.25, 0.05, s * 0.5, -0.3, 0, '#e8f4ff', 0.2); w.userData.side = s; g.add(w); }
    return g; },
    animate(g, t) { for (const w of g.children) w.rotation.y = (w.userData.side as number) * (0.5 + Math.sin(t * 4) * 0.25); } },
  { id: 'halo', name: 'Golden Halo', slot: 'head', price: 2000, build() {
    const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.06, 6, 20), mat('#ffd23c', 0.8)); m.rotation.x = Math.PI / 2; m.position.y = 1.15; g.add(m); return g; },
    animate(g, t) { g.children[0].position.y = 1.15 + Math.sin(t * 2.5) * 0.05; g.children[0].rotation.z = t; } },
  // gear worn only by team units
  { id: 'straw_hat', name: 'Straw Hat', slot: 'head', price: 0, unitOnly: true, build() {
    const g = new THREE.Group(); bx(g, 1.3, 0.06, 1.3, 0, 0.88, 0, '#e8c35a'); bx(g, 0.8, 0.3, 0.8, 0, 1.05, 0, '#e8c35a'); bx(g, 0.82, 0.08, 0.82, 0, 0.94, 0, '#c47a4a'); return g; } },
  { id: 'guard_helm', name: 'Guard Helmet', slot: 'head', price: 0, unitOnly: true, build() {
    const g = new THREE.Group(); bx(g, 0.96, 0.36, 0.96, 0, 0.74, 0, '#a8a8b4'); bx(g, 1.1, 0.06, 1.1, 0, 0.6, 0, '#6e6e7a'); bx(g, 0.1, 0.22, 0.1, 0, 1.0, 0, '#d9304a'); return g; } },
  { id: 'hood', name: 'Ranger Hood', slot: 'head', price: 0, unitOnly: true, build() {
    const g = new THREE.Group(); const c = '#2f7d32';
    bx(g, 0.96, 0.18, 0.96, 0, 0.89, 0, c); bx(g, 0.08, 0.8, 0.96, 0.47, 0.5, 0, c); bx(g, 0.08, 0.8, 0.96, -0.47, 0.5, 0, c); bx(g, 0.96, 0.8, 0.08, 0, 0.5, -0.47, c);
    const tip = bx(g, 0.3, 0.3, 0.3, 0, 0.75, -0.6, c); tip.rotation.x = 0.5; return g; } },
  { id: 'quiver', name: 'Quiver', slot: 'back', price: 0, unitOnly: true, build() {
    const g = new THREE.Group(); const q = bx(g, 0.24, 0.7, 0.24, 0.15, 0.45, -0.34, '#8b4a2b'); q.rotation.z = -0.35;
    for (const dx of [-0.05, 0.05]) { const a = bx(g, 0.04, 0.3, 0.04, 0.3 + dx, 0.95, -0.34, '#e4e4ec'); a.rotation.z = -0.35; }
    return g; } },
  { id: 'knight_helm', name: 'Knight Helm', slot: 'head', price: 0, unitOnly: true, build() {
    const g = new THREE.Group(); const c = '#c8ccd8';
    bx(g, 0.96, 0.96, 0.96, 0, 0.43, 0, c); bx(g, 0.7, 0.08, 0.02, 0, 0.45, 0.49, '#2a1e3a'); bx(g, 0.06, 0.4, 0.02, 0, 0.25, 0.49, '#2a1e3a');
    bx(g, 0.12, 0.3, 0.6, 0, 1.05, -0.05, '#3a6df0'); return g; } },
  { id: 'wizard_hat', name: 'Wizard Hat', slot: 'head', price: 0, unitOnly: true, build() {
    const g = new THREE.Group(); bx(g, 1.2, 0.06, 1.2, 0, 0.88, 0, '#1b3a8f');
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.0, 4), mat('#1b3a8f')); c.rotation.y = Math.PI / 4; c.position.set(0, 1.4, -0.05); c.rotation.x = -0.15; g.add(c);
    bx(g, 0.12, 0.12, 0.04, 0.15, 1.15, 0.3, '#ffd23c', 0.5); bx(g, 0.08, 0.08, 0.04, -0.12, 1.4, 0.2, '#ffd23c', 0.5); return g; } },
  { id: 'apprentice_hat', name: 'Apprentice Hat', slot: 'head', price: 0, unitOnly: true, build() {
    const g = new THREE.Group(); bx(g, 1.0, 0.05, 1.0, 0, 0.88, 0, '#8a52e0');
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.7, 4), mat('#8a52e0')); c.rotation.y = Math.PI / 4; c.position.y = 1.24; g.add(c); return g; } },
  { id: 'wolf_ears', name: 'Wolf Ears', slot: 'head', price: 0, unitOnly: true, build() {
    const g = new THREE.Group(); for (const s of [-1, 1]) { bx(g, 0.22, 0.3, 0.14, s * 0.27, 1.0, -0.1, '#5a2e1c'); bx(g, 0.1, 0.16, 0.15, s * 0.27, 0.98, -0.09, '#c47a4a'); } return g; } },
  { id: 'goblin_ears', name: 'Goblin Ears', slot: 'head', price: 0, unitOnly: true, build() {
    const g = new THREE.Group(); for (const s of [-1, 1]) { const e = bx(g, 0.34, 0.14, 0.08, s * 0.58, 0.55, 0, '#58c23c'); e.rotation.z = s * 0.35; } return g; } },
];
export const ACC_BY_ID = new Map(ACCESSORIES.map((a) => [a.id, a]));

// ---------------- skins ----------------
function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function seededLook(seed: number): Look {
  const r = rng(seed); const p = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  return { skin: p([8, 9, 10, 7, 6]), hair: p([0, 6, 7, 15, 12, 27, 24, 1, 30]), shirt: p([12, 14, 15, 18, 21, 24, 27, 30, 5, 23]),
    pants: p([23, 1, 2, 20, 26, 6, 31]), shoes: p([0, 5, 12, 1]), eyes: p([0, 23, 17, 6]), accent: p([5, 15, 16, 22, 13]) };
}

export interface CatalogSkin { id: string; name: string; price: number; rarity: Rarity; make(): Skin; }

export const NPC_NAMES = ['Pixel', 'Bloop', 'Taffy', 'Jinx', 'Mochi', 'Rocket'];
const lookSkin = (l: Look) => catalogSkin(() => makeLegacy(l));
export const PRESET_SKINS: CatalogSkin[] = [
  { id: 'p_red', name: 'Red Classic', price: 0, rarity: 'common', make: lookSkin(PRESETS[0]) },
  { id: 'p_sky', name: 'Sky Racer', price: 0, rarity: 'common', make: lookSkin(PRESETS[1]) },
  { id: 'p_sun', name: 'Sunny', price: 0, rarity: 'common', make: lookSkin(PRESETS[2]) },
  { id: 'p_neon', name: 'Neon Pop', price: 0, rarity: 'common', make: lookSkin(PRESETS[3]) },
  ...NPC_NAMES.map((n, i) => ({ id: 'p_npc' + i, name: n + ' Style', price: 0, rarity: 'common' as Rarity, make: lookSkin(seededLook(1000 + i * 77)) })),
];

function patterned(base: Look, paint: (s: Legacy) => void) { const s = makeLegacy(base); paint(s); return s; }
const ZEBRA: Look = { skin: 9, hair: 0, shirt: 5, pants: 5, shoes: 0, eyes: 0, accent: 0 };
const GALAXY: Look = { skin: 28, hair: 26, shirt: 31, pants: 31, shoes: 26, eyes: 5, accent: 30 };
/** Special skins sold in the Shop (they used to come from crates). */
export const SPECIAL_SKINS: CatalogSkin[] = [
  { id: 'c_zebra', name: 'Zebra Suit', price: 500, rarity: 'uncommon', make: catalogHD(() => patterned(ZEBRA, (s) => {
    for (const p of [1, 2, 3, 4, 5]) for (let f = 0; f < 6; f++) for (let y = 0; y < N; y += 3) for (let x = 0; x < N; x++) if (p === 1 || y > 2) s[idx(p, f, x, y)] = 0;
  }), () => {
    // full-resolution stripes: 2 black rows every 5, skipping the sleeves and shoes
    const s = makeSkin(ZEBRA);
    for (const p of [1, 2, 3, 4, 5]) for (let f = 0; f < 6; f++) { const [w, h] = faceDims(p, f); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (y % 5 < 2 && (p !== 2 && p !== 3 || y > 7) && (p < 4 || y < 13)) s[hidx(p, f, x, y)] = 0; }
    return s;
  }) },
  { id: 'c_robot', name: 'Robo Suit', price: 500, rarity: 'uncommon', make: catalogSkin(() => patterned({ skin: 3, hair: 2, shirt: 2, pants: 1, shoes: 1, eyes: 22, accent: 22 }, (s) => {
    for (let x = 1; x < 7; x++) s[idx(0, 4, x, 4)] = 22; s[idx(0, 4, 3, 6)] = 1; s[idx(0, 4, 4, 6)] = 1;
    for (let y = 1; y < 7; y++) { s[idx(1, 4, 1, y)] = 3; s[idx(1, 4, 6, y)] = 3; }
  }), true, (s) => { for (let y = 15; y < 22; y++) for (let x = 0; x < 22; x++) if (s[hidx(0, 4, x, y)] === 13) s[hidx(0, 4, x, y)] = 3; }) },
  { id: 'c_galaxy', name: 'Galaxy Walker', price: 1100, rarity: 'rare', make: catalogHD(() => patterned(GALAXY, (s) => {
    const r = rng(42); for (const p of [1, 2, 3, 4, 5]) for (let f = 0; f < 6; f++) for (let i = 0; i < 6; i++) s[idx(p, f, Math.floor(r() * N), Math.floor(r() * N))] = [5, 16, 28, 22][Math.floor(r() * 4)];
  }), () => {
    // more, smaller stars at full resolution
    const s = makeSkin(GALAXY); const r = rng(42);
    for (const p of [1, 2, 3, 4, 5]) for (let f = 0; f < 6; f++) { const [w, h] = faceDims(p, f); for (let i = 0; i < (w * h) / 9; i++) s[hidx(p, f, Math.floor(r() * w), Math.floor(r() * h))] = [5, 16, 28, 22, 31][Math.floor(r() * 5)]; }
    return s;
  }) },
];

export const SKIN_BY_ID = new Map([...PRESET_SKINS, ...SPECIAL_SKINS].map((s) => [s.id, s]));
