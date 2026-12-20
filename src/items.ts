import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Look, PRESETS, Skin, Legacy, makeSkin, makeLegacy, lidx as idx, LN as N, catalogSkin, catalogHD, idx as hidx, faceDims } from './skin';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'legendary';
/** handR / handL: held in the right / left hand (team unit weapons and shields). */
export type Slot = 'head' | 'face' | 'back' | 'handR' | 'handL';
export const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'legendary'];
export const RARITY_COLOR: Record<Rarity, string> = { common: '#3fb43a', uncommon: '#3a8dff', rare: '#a84dff', legendary: '#ffb21c' };

// ---------------- accessories ----------------
export interface Accessory {
  id: string; name: string; slot: Slot; price: number; unitOnly?: boolean;
  /** a Jello (see-through) or Reflective version of a Shop accessory (base) */ variant?: AccVariant; base?: string; /** which copy (1-10) of a Jello/Reflective item */ copy?: number;
  build(): THREE.Group; animate?(g: THREE.Group, t: number): void;
}
const mat = (c: string, e = 0) => new THREE.MeshLambertMaterial({ color: c, emissive: e ? c : '#000000', emissiveIntensity: e });
function bx(g: THREE.Group, w: number, h: number, d: number, x: number, y: number, z: number, c: string, e = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c, e)); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m;
}
// Glasses arms: run from the frame back along both sides of the head and hook down behind the ears.
// They sit flat against the head (its sides are at x = ±0.44) and join the frame at the corners.
function glassArms(g: THREE.Group, c: string, y: number) {
  for (const sd of [-1, 1]) {
    bx(g, 0.03, 0.05, 0.47, sd * 0.455, y, 0.235, c);        // arm, front corner to behind the ear
    bx(g, 0.03, 0.12, 0.04, sd * 0.455, y - 0.06, 0.02, c);  // hooks down behind the ear
  }
}
// Head group origin sits at the neck; the head cube spans y 0..0.86, x/z -0.43..0.43.
// Back items attach to the body group (torso spans y 0..0.78, back face at z -0.22).
export const ACCESSORIES: Accessory[] = [
  { id: 'party_hat', name: 'Party Hat', slot: 'head', price: 2070, build() {
    const g = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.62, 4), mat('#ff5fa8')); cone.rotation.y = Math.PI / 4; cone.position.y = 1.17; g.add(cone);
    bx(g, 0.5, 0.08, 0.5, 0, 0.92, 0, '#ffd23c'); bx(g, 0.16, 0.16, 0.16, 0, 1.52, 0, '#ffffff'); return g; } },
  { id: 'beanie', name: 'Cozy Beanie', slot: 'head', price: 1710, build() {
    const g = new THREE.Group(); bx(g, 0.94, 0.32, 0.94, 0, 0.78, 0, '#1f9ea8'); bx(g, 0.96, 0.1, 0.96, 0, 0.64, 0, '#0f4c5c'); bx(g, 0.22, 0.22, 0.22, 0, 1.03, 0, '#ffffff'); return g; } },
  { id: 'cat_ears', name: 'Cat Ears', slot: 'head', price: 2520, build() {
    const g = new THREE.Group();
    for (const sd of [-1, 1]) { // stepped pixel triangles with pink insides
      const x = sd * 0.25;
      bx(g, 0.28, 0.1, 0.12, x, 0.92, 0, '#3b3b46'); bx(g, 0.2, 0.1, 0.12, x, 1.02, 0, '#3b3b46'); bx(g, 0.1, 0.1, 0.12, x, 1.12, 0, '#3b3b46');
      bx(g, 0.14, 0.1, 0.02, x, 0.95, 0.065, '#ff7a8a'); bx(g, 0.06, 0.08, 0.02, x, 1.04, 0.065, '#ff7a8a');
    }
    return g; } },
  { id: 'top_hat', name: 'Top Hat', slot: 'head', price: 4920, build() {
    const g = new THREE.Group(); bx(g, 1.16, 0.06, 1.16, 0, 0.89, 0, '#2a1e3a'); bx(g, 0.72, 0.62, 0.72, 0, 1.22, 0, '#2a1e3a'); bx(g, 0.74, 0.12, 0.74, 0, 0.98, 0, '#d9304a'); return g; } },
  { id: 'headphones', name: 'Beat Phones', slot: 'head', price: 4260, build() {
    const g = new THREE.Group(), c = '#3b3b46';
    bx(g, 0.8, 0.08, 0.16, 0, 0.94, 0, c); // band over the top
    for (const sd of [-1, 1]) {
      bx(g, 0.08, 0.1, 0.16, sd * 0.44, 0.9, 0, c); bx(g, 0.06, 0.42, 0.1, sd * 0.48, 0.66, 0, c);
      bx(g, 0.1, 0.32, 0.32, sd * 0.5, 0.42, 0, '#ff9e2c');      // ear cup
      bx(g, 0.04, 0.22, 0.22, sd * 0.57, 0.42, 0, '#ffd23c');    // cap
      bx(g, 0.03, 0.26, 0.26, sd * 0.455, 0.42, 0, '#2a1e3a');   // soft cushion
    }
    return g; } },
  { id: 'crown', name: 'Royal Crown', slot: 'head', price: 30000, build() {
    const g = new THREE.Group(); const c = '#ffd23c';
    bx(g, 0.9, 0.16, 0.08, 0, 0.94, 0.41, c); bx(g, 0.9, 0.16, 0.08, 0, 0.94, -0.41, c); bx(g, 0.08, 0.16, 0.9, 0.41, 0.94, 0, c); bx(g, 0.08, 0.16, 0.9, -0.41, 0.94, 0, c);
    for (const [x, z] of [[-0.41, 0.41], [0.41, 0.41], [-0.41, -0.41], [0.41, -0.41], [0, 0.41], [0, -0.41]]) bx(g, 0.1, 0.18, 0.1, x, 1.1, z, c);
    bx(g, 0.14, 0.12, 0.04, 0, 0.94, 0.46, '#d9304a', 0.4); return g; } },
  { id: 'sunglasses', name: 'Cool Shades', slot: 'face', price: 2040, build() {
    const g = new THREE.Group(), f = '#111118';
    bx(g, 0.94, 0.06, 0.03, 0, 0.47, 0.455, f); // top of the frame, right across to the arms
    for (const sd of [-1, 1]) {
      bx(g, 0.32, 0.2, 0.03, sd * 0.21, 0.37, 0.455, '#1d1d2a'); // dark lens
      bx(g, 0.32, 0.03, 0.03, sd * 0.21, 0.26, 0.455, f);        // bottom rim
    }
    bx(g, 0.1, 0.04, 0.03, 0, 0.42, 0.455, f); // bridge
    glassArms(g, f, 0.47); return g; } },
  { id: 'mustache', name: 'Fancy Mustache', slot: 'face', price: 1380, build() {
    const g = new THREE.Group(), c = '#5a2e1c';
    bx(g, 0.3, 0.08, 0.04, 0, 0.21, 0.455, c);
    for (const sd of [-1, 1]) { bx(g, 0.1, 0.08, 0.04, sd * 0.19, 0.18, 0.455, c); bx(g, 0.06, 0.1, 0.04, sd * 0.26, 0.22, 0.455, c); } // curled ends
    return g; } },
  { id: 'backpack', name: 'Adventure Pack', slot: 'back', price: 2820, build() {
    const g = new THREE.Group();
    bx(g, 0.58, 0.6, 0.24, 0, 0.42, -0.34, '#c47a4a');           // bag
    bx(g, 0.6, 0.2, 0.26, 0, 0.66, -0.34, '#8b4a2b');            // top flap
    bx(g, 0.1, 0.08, 0.04, 0, 0.56, -0.47, '#ffd23c');           // buckle
    bx(g, 0.4, 0.2, 0.06, 0, 0.26, -0.48, '#8b4a2b');            // front pocket
    for (const sd of [-1, 1]) { bx(g, 0.08, 0.1, 0.5, sd * 0.2, 0.74, -0.04, '#5a2e1c'); bx(g, 0.08, 0.6, 0.03, sd * 0.2, 0.46, 0.235, '#5a2e1c'); } // shoulder straps
    return g; } },
  { id: 'cape', name: 'Hero Cape', slot: 'back', price: 5670, build() {
    const g = new THREE.Group(); const m = bx(g, 0.74, 1.05, 0.05, 0, 0.22, -0.26, '#d9304a'); m.rotation.x = 0.12; return g; },
    animate(g, t) { g.children[0].rotation.x = 0.12 + Math.sin(t * 3) * 0.05; } },
  // formerly crate items, now sold in the Shop
  { id: 'bunny_ears', name: 'Bunny Ears', slot: 'head', price: 6300, build() {
    const g = new THREE.Group(); for (const s of [-1, 1]) { bx(g, 0.18, 0.56, 0.1, s * 0.2, 1.14, 0, '#ffffff'); bx(g, 0.08, 0.42, 0.11, s * 0.2, 1.13, 0.01, '#ffb3d0'); } return g; } },
  { id: 'star_glasses', name: 'Star Specs', slot: 'face', price: 6300, build() {
    const g = new THREE.Group(), gold = '#ffd23c';
    bx(g, 0.94, 0.05, 0.03, 0, 0.47, 0.455, gold);
    for (const sd of [-1, 1]) { // a chunky pixel star on each eye
      const x = sd * 0.21, y = 0.37, z = 0.46;
      bx(g, 0.3, 0.1, 0.03, x, y + 0.01, z, '#ff5fa8', 0.3); bx(g, 0.1, 0.3, 0.03, x, y, z, '#ff5fa8', 0.3);
      bx(g, 0.2, 0.18, 0.03, x, y - 0.02, z, '#ff5fa8', 0.3);
      for (const dx of [-1, 1]) bx(g, 0.07, 0.08, 0.03, x + dx * 0.08, y - 0.13, z, '#ff5fa8', 0.3);
      bx(g, 0.06, 0.06, 0.035, x - 0.05, y + 0.05, z + 0.01, '#ffd0e6', 0.4);
    }
    glassArms(g, gold, 0.47); return g; } },
  { id: 'wings', name: 'Angel Wings', slot: 'back', price: 14160, build() {
    // same shape as always (a big upper panel and a smaller lower one), now with feather detail
    const g = new THREE.Group(), W = '#ffffff', LINE = '#dce9f5', TIP = '#cfe6ff';
    for (const sd of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(sd * 0.12, 0.55, -0.26);
      bx(w, 0.7, 0.5, 0.05, sd * 0.36, 0.05, 0, W, 0.2);          // upper panel
      bx(w, 0.45, 0.25, 0.05, sd * 0.5, -0.3, 0, '#f4f9ff', 0.2); // lower panel
      bx(w, 0.74, 0.07, 0.07, sd * 0.37, 0.29, 0, W, 0.25);       // rounded top edge
      for (let k = 0; k < 5; k++) bx(w, 0.02, 0.4, 0.06, sd * (0.1 + k * 0.13), 0.04, 0, LINE, 0.15); // feather lines
      for (let k = 0; k < 3; k++) bx(w, 0.02, 0.22, 0.06, sd * (0.34 + k * 0.13), -0.3, 0, LINE, 0.15);
      bx(w, 0.27, 0.06, 0.055, sd * 0.145, -0.17, 0, TIP, 0.2);   // pale blue feather tips along the bottoms
      bx(w, 0.45, 0.06, 0.055, sd * 0.5, -0.4, 0, TIP, 0.2);
      for (let k = 0; k < 4; k++) bx(w, 0.07, 0.05, 0.05, sd * (0.33 + k * 0.12), -0.45, 0, TIP, 0.2); // scalloped ends
      w.userData.side = sd; g.add(w);
    }
    return g; },
    animate(g, t) { for (const w of g.children) w.rotation.y = (w.userData.side as number) * (0.5 + Math.sin(t * 4) * 0.25); } },
  { id: 'halo', name: 'Golden Halo', slot: 'head', price: 28350, build() {
    const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.06, 6, 20), mat('#ffd23c', 0.8)); m.rotation.x = Math.PI / 2; m.position.y = 1.15; g.add(m); return g; },
    animate(g, t) { g.children[0].position.y = 1.15 + Math.sin(t * 2.5) * 0.05; g.children[0].rotation.z = t; } },
  // gear worn only by team units
  { id: 'straw_hat', name: 'Straw Hat', slot: 'head', price: 0, unitOnly: true, build() {
    const g = new THREE.Group(); bx(g, 1.3, 0.06, 1.3, 0, 0.88, 0, '#e8c35a'); bx(g, 0.8, 0.3, 0.8, 0, 1.05, 0, '#e8c35a'); bx(g, 0.82, 0.08, 0.82, 0, 0.94, 0, '#c47a4a'); return g; } },
  { id: 'pirate_hat', name: 'Pirate Hat', slot: 'head', price: 0, unitOnly: true, build() {
    // a black tricorn with gold trim and a little white skull at the front
    const g = new THREE.Group(); bx(g, 1.24, 0.08, 1.04, 0, 0.9, 0, '#1a1a22'); bx(g, 1.26, 0.04, 1.06, 0, 0.95, 0, '#d9b23a');
    bx(g, 0.86, 0.36, 0.84, 0, 1.12, 0, '#1a1a22'); bx(g, 1.2, 0.18, 0.08, 0, 1.0, 0.5, '#1a1a22');
    bx(g, 0.2, 0.16, 0.04, 0, 1.12, 0.55, '#ffffff'); bx(g, 0.05, 0.05, 0.02, -0.05, 1.13, 0.575, '#000000'); bx(g, 0.05, 0.05, 0.02, 0.05, 1.13, 0.575, '#000000');
    return g; } },
  { id: 'lily_pad', name: 'Lily Pad', slot: 'head', price: 0, unitOnly: true, build() {
    // a round lily pad worn like a cap, with its notch and a pink water lily on top
    const g = new THREE.Group();
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; if (i === 2) continue; const w = bx(g, 0.34, 0.05 + (i % 3) * 0.006, 0.34, Math.cos(a) * 0.32, 0.9, Math.sin(a) * 0.32, i % 2 ? '#3f9a3a' : '#4aac44'); w.rotation.y = -a; }
    bx(g, 0.5, 0.078, 0.5, 0, 0.9, 0, '#4aac44'); // a hair taller than the leaf pieces so their tops never overlap (no flicker)
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; const p = bx(g, 0.12, 0.08, 0.2, Math.cos(a) * 0.1 + 0.1, 0.98, Math.sin(a) * 0.1 - 0.05, '#ff9ec4'); p.rotation.y = -a; p.rotation.z = 0.4; }
    bx(g, 0.08, 0.08, 0.08, 0.1, 1.02, -0.05, '#ffe066');
    return g; } },
  { id: 'parrot', name: 'Parrot', slot: 'back', price: 0, unitOnly: true, build() {
    // a little red parrot perched on the right shoulder: yellow beak, blue and green wing tips, long tail
    const g = new THREE.Group(), b = new THREE.Group(); b.position.set(0.46, 0.84, 0.02); g.add(b);
    bx(b, 0.2, 0.26, 0.2, 0, 0.13, 0, '#e8343a'); bx(b, 0.2, 0.18, 0.2, 0, 0.34, 0.02, '#e8343a');
    bx(b, 0.08, 0.08, 0.1, 0, 0.32, 0.15, '#ffd23c'); bx(b, 0.05, 0.05, 0.06, 0, 0.28, 0.17, '#2a1e1e');
    for (const sx of [-1, 1]) { bx(b, 0.03, 0.05, 0.05, sx * 0.1, 0.37, 0.06, '#ffffff'); bx(b, 0.03, 0.03, 0.03, sx * 0.11, 0.37, 0.07, '#000000'); bx(b, 0.04, 0.2, 0.16, sx * 0.11, 0.13, -0.02, '#2f7de0'); bx(b, 0.04, 0.06, 0.1, sx * 0.11, 0.02, -0.05, '#3ac84a'); }
    bx(b, 0.12, 0.05, 0.3, 0, 0.02, -0.2, '#2f7de0').rotation.x = -0.5; bx(b, 0.08, 0.04, 0.16, 0, -0.06, -0.36, '#ffd23c').rotation.x = -0.6;
    return g; },
    animate(g, t) { const b = g.children[0]; b.rotation.y = Math.sin(t * 1.3) * 0.3; b.children[1].rotation.x = Math.max(0, Math.sin(t * 5)) * 0.2; } },
  { id: 'shell_band', name: 'Shell Crown', slot: 'head', price: 0, unitOnly: true, build() {
    // a mud headband covered in sea shells, with a big fan shell standing up at the front
    const g = new THREE.Group(); bx(g, 1.02, 0.16, 1.02, 0, 0.66, 0, '#6a4a2a');
    const C = ['#ffe0d0', '#ffb8c8', '#fff1dc', '#f4c89a'];
    // a scallop: fan of ridges standing up (each ridge a hair thinner than the middle one, so overlaps never flicker)
    const shell = (x: number, z: number, ry: number, k: number, c: string) => {
      const s = new THREE.Group(); s.position.set(x, 0.78, z); s.rotation.y = ry; g.add(s);
      for (let i = -2; i <= 2; i++) { const r = bx(s, 0.07 * k, 0.3 * k * (1 - Math.abs(i) * 0.12), 0.05 - Math.abs(i) * 0.005, i * 0.065 * k, 0.1 * k, 0, i % 2 ? c : '#e09a8a'); r.rotation.z = -i * 0.22; }
      bx(s, 0.12 * k, 0.07 * k, 0.06, 0, -0.06 * k, 0, '#c8786a');
    };
    shell(0, 0.535, 0, 1.6, '#ffb8c8'); // big front shell (a hair in front of the small ones beside it: no flicker)
    for (const [x, z, ry, i] of [[-0.36, 0.52, 0, 0], [0.36, 0.52, 0, 2], [0.52, 0.15, Math.PI / 2, 1], [0.52, -0.3, Math.PI / 2, 3], [-0.52, 0.15, -Math.PI / 2, 2], [-0.52, -0.3, -Math.PI / 2, 0], [-0.25, -0.52, Math.PI, 1], [0.25, -0.52, Math.PI, 3]]) shell(x, z, ry, 1, C[i]);
    for (const [x, z] of [[-0.18, 0.53], [0.18, 0.53], [0.53, -0.08], [-0.53, -0.08], [0, -0.53]]) bx(g, 0.1, 0.1, 0.08, x, 0.62, z, '#d8d0e8'); // little snail shells
    return g; } },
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
  { id: 'black_beard', name: 'Black Beard', slot: 'face', price: 0, unitOnly: true, build() {
    // a full, bushy black beard: thick moustache, cheeks, jaw and sideburns all covered, and a broad, squared-off
    // bulk hanging below the chin (no point, no ties). A few grey hairs and ragged strands make it look old and unkempt.
    // Thin blocks on the 0.04 pixel grid.
    const g = new THREE.Group(), c = '#0a0908', c2 = '#1c1a18', grey = '#5a5856';
    bx(g, 0.88, 0.32, 0.04, 0, 0.12, 0.455, c);                                  // one solid piece under it all, so the moustache, cheeks and chin are joined (no skin between)
    bx(g, 0.40, 0.06, 0.04, 0, 0.23, 0.46, c);                                   // thick moustache
    for (const sd of [-1, 1]) {
      bx(g, 0.10, 0.14, 0.04, sd * 0.19, 0.15, 0.46, c);                         // moustache running down beside the mouth
      bx(g, 0.24, 0.26, 0.04, sd * 0.32, 0.15, 0.46, c);                         // full cheeks and jaw, front
      bx(g, 0.08, 0.24, 0.10, sd * 0.40, 0.14, 0.40, c);                         // round the corner of the jaw
      bx(g, 0.04, 0.28, 0.36, sd * 0.46, 0.14, 0.22, c);                         // along the jaw on the side
      bx(g, 0.04, 0.18, 0.12, sd * 0.46, 0.34, 0.10, c);                         // sideburn up to the ear
    }
    bx(g, 0.30, 0.12, 0.04, 0, 0.05, 0.46, c);                                   // chin under the mouth
    bx(g, 0.16, 0.03, 0.02, 0, 0.16, 0.485, c2);                                 // the mouth, a dark line in the beard
    bx(g, 0.88, 0.04, 0.40, 0, -0.02, 0.24, c);                                  // under the chin
    // the broad hanging part: wide and square, only a little narrower at the bottom, thick from the front
    bx(g, 0.84, 0.10, 0.12, 0, -0.08, 0.40, c);
    bx(g, 0.76, 0.10, 0.12, 0, -0.18, 0.40, c);
    bx(g, 0.68, 0.08, 0.11, 0, -0.27, 0.40, c);
    for (const [x, w, h] of [[-0.30, 0.04, 0.06], [-0.18, 0.04, 0.04], [-0.06, 0.04, 0.07], [0.08, 0.04, 0.05], [0.20, 0.04, 0.06], [0.30, 0.04, 0.03]]) bx(g, w, h, 0.06, x, -0.31 - h / 2, 0.42, c); // ragged strands along the bottom
    for (const [x, y] of [[-0.22, -0.10], [0.14, -0.20], [-0.06, -0.26], [0.30, 0.10], [-0.32, 0.18], [0.24, -0.06]]) bx(g, 0.04, 0.06, 0.02, x, y, y < 0 ? 0.465 : 0.485, grey); // grey hairs
    for (const [x, y] of [[0.0, -0.14], [-0.14, -0.04], [0.26, -0.22], [-0.28, -0.20]]) bx(g, 0.06, 0.04, 0.02, x, y, y < 0 ? 0.465 : 0.485, c2); // texture
    return g; } },
  { id: 'goblin_ears', name: 'Goblin Ears', slot: 'head', price: 0, unitOnly: true, build() {
    // long pointy ears at eye level on the sides of the head, tilted up and back
    const g = new THREE.Group();
    for (const sd of [-1, 1]) {
      const e = new THREE.Group(); e.position.set(sd * 0.44, 0.42, -0.04); e.rotation.set(0, sd * -0.35, sd * 0.4);
      bx(e, 0.16, 0.2, 0.08, sd * 0.07, 0, 0, '#58c23c');      // base against the head
      bx(e, 0.14, 0.13, 0.07, sd * 0.2, 0.01, 0, '#58c23c');   // middle
      bx(e, 0.12, 0.07, 0.06, sd * 0.32, 0.02, 0, '#58c23c');  // pointy tip
      bx(e, 0.18, 0.08, 0.02, sd * 0.13, 0, 0.04, '#2f7d32');  // inner ear shadow
      g.add(e);
    }
    return g; } },
];
/** The Poisonous Mystic Shell: a rounded poison-green scallop seashell, lying flat (dome up, the fan opening toward
 *  +z, hinge with two little wings at the back). The thrown shell in battles and the Mystic Shell hand item. */
export function mysticShellMesh() {
  // a rounded scallop seashell: a low dome, wide at the front and narrowing to the hinge at the back, with soft
  // rounded ridges that make a gently wavy edge; lighter on top, deeper green at the edge, two little ears at the hinge
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(0.42, 88, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute, cols: number[] = [];
  const top = new THREE.Color('#c4ffd2'), edge = new THREE.Color('#3fc46a'), groove = new THREE.Color('#1f7a3a'), cc = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), ang = Math.atan2(x, z), h = y / 0.42; // ang 0 = front (toward the camera)
    const fan = 0.3 + 0.7 * Math.pow((Math.cos(ang) + 1) / 2, 1.2);            // a fan: wide at the front, narrow at the hinge
    const wave = Math.cos(ang * 11), rib = Math.sign(wave) * Math.pow(Math.abs(wave), 0.6); // rounded ribs with grooves between
    const ridge = 1 + 0.08 * rib * (1 - h);
    pos.setXYZ(i, x * fan * ridge, y * 0.38 + 0.03 * rib * (1 - h * 0.5) - 0.035 * (1 - h), z * fan * ridge + 0.12); // the rim dips just below the middle so the two halves meet with no gaps
    cc.copy(edge).lerp(top, Math.min(1, h + 0.1)).lerp(groove, Math.max(0, -rib) * 0.55); cols.push(cc.r, cc.g, cc.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); geo.computeVertexNormals();
  g.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#0f3a1e' })));
  // the ears at the hinge: a flat wing on each side, joined onto the back of the shell, in the shell's own green
  const hingeCol = new THREE.Color('#3fc46a').lerp(new THREE.Color('#c4ffd2'), 0.35);
  for (const sx of [-1, 1]) { // two wings at the hinge, one each side, about half of each inside the shell
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: hingeCol, emissive: '#0f3a1e' }));
    ear.scale.set(1.25, 0.45, 0.9); ear.position.set(sx * 0.1, 0, 0.035); g.add(ear); // thin, mostly tucked into the shell
  }
  // the bottom half: the same as the top, flipped upside down and much flatter, so the shell is closed all round
  const FLAT = 0.4;
  for (const half of [...g.children]) { const m = half.clone(); m.scale.y *= -FLAT; m.position.y *= -FLAT; g.add(m); }
  return g;
}
// ---- weapons and shields held by team units ----
// Built in the arm's space with the grip in the fist (arm hangs along -y, +z is forward). `rest` is the
// wrist angle when standing; battle animations turn the wrist (group.rotation.x) from there.
function held(rest: number, x = 0, y = -0.62) { const g = new THREE.Group(); g.position.set(x, y, 0); g.rotation.x = rest; g.userData.rest = rest; return g; }
const WOOD = '#7a4a26', DARKWOOD = '#4a2c16', STEEL = '#d5dae3', STEELD = '#9aa2b0', GOLD = '#f2c230';
const WEAPONS: Accessory[] = [
  { id: 'w_sword', name: 'Knight Sword', slot: 'handR', price: 0, unitOnly: true, build() {
    const g = held(-0.8);
    bx(g, 0.09, 0.09, 0.36, 0, 0, 0, '#5a3a22'); bx(g, 0.13, 0.13, 0.09, 0, 0, -0.22, STEELD);
    bx(g, 0.09, 0.4, 0.09, 0, 0, 0.23, STEELD);
    bx(g, 0.05, 0.13, 0.8, 0, 0, 0.67, STEEL); bx(g, 0.06, 0.04, 0.8, 0, 0, 0.67, '#f4f6fa'); bx(g, 0.05, 0.07, 0.09, 0, 0, 1.11, STEEL);
    return g; } },
  { id: 'w_royal', name: 'Royal Sword', slot: 'handR', price: 0, unitOnly: true, build() {
    const g = held(-0.8);
    bx(g, 0.09, 0.09, 0.36, 0, 0, 0, '#7a1020'); bx(g, 0.14, 0.14, 0.1, 0, 0, -0.23, GOLD);
    bx(g, 0.1, 0.48, 0.1, 0, 0, 0.24, GOLD); bx(g, 0.12, 0.09, 0.09, 0, 0, 0.24, '#e0245e', 0.5);
    bx(g, 0.05, 0.15, 0.86, 0, 0, 0.72, STEEL); bx(g, 0.06, 0.04, 0.86, 0, 0, 0.72, GOLD); bx(g, 0.05, 0.08, 0.1, 0, 0, 1.19, STEEL);
    return g; } },
  { id: 'w_dagger', name: 'Goblin Dagger', slot: 'handR', price: 0, unitOnly: true, build() {
    const g = held(-0.6);
    bx(g, 0.08, 0.08, 0.34, 0, 0, 0, '#3e5a22'); bx(g, 0.08, 0.26, 0.07, 0, 0, 0.21, '#6b6b5a');
    bx(g, 0.04, 0.11, 0.42, 0, 0, 0.45, '#c4c4b0'); bx(g, 0.04, 0.05, 0.1, 0, 0, 0.7, '#c4c4b0');
    return g; } },
  { id: 'w_spear', name: 'Guard Spear', slot: 'handR', price: 0, unitOnly: true, build() {
    const g = held(-1.25);
    bx(g, 0.07, 0.07, 2.2, 0, 0, 0.3, WOOD);
    bx(g, 0.11, 0.11, 0.1, 0, 0, 1.42, STEELD); bx(g, 0.18, 0.05, 0.26, 0, 0, 1.58, STEEL); bx(g, 0.08, 0.05, 0.14, 0, 0, 1.76, STEEL);
    bx(g, 0.1, 0.1, 0.08, 0, 0, -0.8, STEELD);
    return g; } },
  { id: 'w_pitchfork', name: 'Pitchfork', slot: 'handR', price: 0, unitOnly: true, build() {
    const g = held(-1.2);
    bx(g, 0.07, 0.07, 2.0, 0, 0, 0.25, '#a8743a');
    bx(g, 0.42, 0.06, 0.06, 0, 0, 1.25, '#8e949e');
    for (const x of [-0.18, 0, 0.18]) bx(g, 0.05, 0.05, 0.36, x, 0, 1.45, '#c2c7d0');
    return g; } },
  { id: 'w_trident', name: 'Frog Trident', slot: 'handR', price: 0, unitOnly: true, build() {
    // a river-reed shaft with a green-bronze three-pronged head
    const g = held(-1.2);
    bx(g, 0.07, 0.07, 2.0, 0, 0, 0.25, '#6a8a4a');
    bx(g, 0.46, 0.07, 0.07, 0, 0, 1.25, '#4a8a6a');
    for (const x of [-0.2, 0, 0.2]) { bx(g, 0.06, 0.06, x ? 0.34 : 0.42, x, 0, x ? 1.43 : 1.47, '#5ab08a'); bx(g, 0.1, 0.04, 0.08, x, 0, x ? 1.6 : 1.68, '#8ad8b0'); }
    return g; } },
  { id: 'w_cutlass', name: 'Cutlass', slot: 'handR', price: 0, unitOnly: true, build() {
    // a pirate cutlass: a black grip wrapped in gold, a gold pommel, a gold cross-guard with a knuckle bow curving
    // round the hand, and a broad steel blade that curves smoothly back to its point, its edge catching the light
    const g = held(-0.8), DARKGOLD = '#c8901e';
    bx(g, 0.09, 0.09, 0.3, 0, 0, 0, '#2a1a10'); for (const z of [-0.09, 0, 0.09]) bx(g, 0.1, 0.1, 0.025, 0, 0, z, GOLD); // grip
    bx(g, 0.14, 0.14, 0.09, 0, 0, -0.19, GOLD); bx(g, 0.08, 0.08, 0.04, 0, 0, -0.25, DARKGOLD); // pommel
    bx(g, 0.11, 0.34, 0.07, 0, -0.03, 0.18, GOLD); bx(g, 0.12, 0.07, 0.09, 0, 0.15, 0.2, DARKGOLD); // cross-guard, curled tip at the back
    bx(g, 0.06, 0.06, 0.36, 0, -0.17, 0, GOLD); bx(g, 0.06, 0.05, 0.06, 0, -0.13, -0.18, GOLD); // knuckle bow down to the pommel
    const N = 28;
    for (let i = 0; i < N; i++) {
      const t = (i + 0.5) / N, w = t > 0.6 ? 0.16 - ((t - 0.6) / 0.4) * 0.13 : 0.17 - 0.02 * t, sg = new THREE.Group();
      sg.position.set(0, 0.22 * t * t, 0.24 + t * 0.86); sg.rotation.x = -Math.atan((0.44 * t) / 0.86); g.add(sg);
      bx(sg, 0.04, w, 0.045, 0, -(0.17 - w) / 2, 0, STEEL); bx(sg, 0.045, 0.03, 0.045, 0, -0.17 / 2 + 0.01, 0, '#f6f8fc'); if (w > 0.06) bx(sg, 0.045, 0.025, 0.045, 0, -0.17 / 2 + w - 0.015, 0, STEELD); // the back tapers in to meet the edge at the point
    }
    return g; } },
  { id: 'w_sickle', name: 'Rusty Sickle', slot: 'handR', price: 0, unitOnly: true, build() {
    // a short wooden handle with a hooked, rusty blade: a smooth C-shaped arc that starts at the top of the handle,
    // curves up and over, and ends in a point. Each piece lies along the curve (rotation.x turns its length onto it).
    const g = held(-0.8);
    bx(g, 0.09, 0.09, 0.5, 0, 0, 0.05, '#a8743a'); bx(g, 0.11, 0.11, 0.06, 0, 0, 0.31, '#5a4a40'); // handle and its collar
    const r = 0.22, cy = -0.22, cz = 0.42, n = 9;
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1)) * Math.PI * 1.1, w = 0.09 - i * 0.006;
      bx(g, 0.035, w, 0.12, 0, cy + Math.cos(a) * r, cz + Math.sin(a) * r, i % 3 === 1 ? '#9a6a4a' : '#b8a8a0').rotation.x = a;
    }
    return g; } },
  { id: 'w_staff', name: 'Wizard Staff', slot: 'handR', price: 0, unitOnly: true, build() {
    const g = held(-1.15);
    bx(g, 0.08, 0.08, 2.1, 0, 0, 0.45, DARKWOOD);
    for (const [x, y] of [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]]) bx(g, 0.05, 0.05, 0.24, x, y, 1.5, DARKWOOD);
    const orb = new THREE.Group(); orb.position.z = 1.68; g.add(orb);
    bx(orb, 0.26, 0.26, 0.26, 0, 0, 0, '#b67dff', 0.9); bx(orb, 0.13, 0.13, 0.13, 0, 0, 0, '#f2e4ff', 1);
    return g; },
    animate(g, t) { const o = g.children[g.children.length - 1]; o.rotation.z = t * 1.5; o.rotation.x = t; } },
  { id: 'w_wand', name: 'Wand', slot: 'handR', price: 0, unitOnly: true, build() {
    const g = held(-0.7);
    bx(g, 0.05, 0.05, 0.72, 0, 0, 0.2, '#5a3a22'); bx(g, 0.07, 0.07, 0.1, 0, 0, 0.5, '#c9a24a');
    const st = new THREE.Group(); st.position.z = 0.64; g.add(st);
    bx(st, 0.22, 0.06, 0.06, 0, 0, 0, '#ffe066', 0.9); bx(st, 0.06, 0.22, 0.06, 0, 0, 0, '#ffe066', 0.9); bx(st, 0.08, 0.08, 0.08, 0, 0, 0, '#fffbe0', 1);
    return g; },
    animate(g, t) { g.children[g.children.length - 1].rotation.z = t * 3; } },
  { id: 'w_holy_orb', name: 'Holy Orb', slot: 'handR', price: 0, unitOnly: true, build() {
    // a glowing orb floating just in front of the open hand, with a little ring around it
    const g = held(0);
    const orb = new THREE.Group(); orb.position.set(0, -0.08, 0.36); g.add(orb);
    bx(orb, 0.28, 0.28, 0.28, 0, 0, 0, '#ffe680', 0.9); bx(orb, 0.16, 0.16, 0.16, 0, 0, 0, '#fffbe6', 1);
    const ring = new THREE.Group(); orb.add(ring);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; bx(ring, 0.06, 0.06, 0.06, Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3, '#fff2a8', 0.8); }
    return g; },
    animate(g, t) { const o = g.children[0]; o.position.y = -0.08 + Math.sin(t * 3) * 0.04; o.children[2].rotation.y = t * 2; o.rotation.y = t * 0.7; } },
  { id: 'w_bow', name: 'Bow', slot: 'handR', price: 0, unitOnly: true, build() {
    const g = held(-1.4);
    // curved limbs bend back toward the string (+y); the grip sits in the fist
    for (let i = -5; i <= 5; i++) { const k = i / 5; bx(g, 0.07, 0.08, 0.14, 0, 0.2 * k * k, i * 0.12, Math.abs(i) <= 1 ? '#3a2412' : WOOD).rotation.x = -k * 0.55; }
    bx(g, 0.02, 0.02, 1.24, 0, 0.21, 0, '#f2efe6');
    return g; } },
  { id: 'w_crossbow', name: 'Crossbow', slot: 'handR', price: 0, unitOnly: true, build() {
    // a cross shape: a long stock pointing forward (-y) with a wide steel bow across its front (x); +z is up
    const g = held(-1.4);
    bx(g, 0.12, 1.1, 0.13, 0, -0.18, 0, WOOD); bx(g, 0.14, 0.26, 0.18, 0, 0.42, -0.03, DARKWOOD); // stock and shoulder butt
    for (let i = -5; i <= 5; i++) { const k = i / 5; bx(g, 0.14, 0.09, 0.09, i * 0.13, -0.66 + 0.14 * k * k, 0.02, STEELD); } // wide steel bow across the front
    bx(g, 0.16, 0.1, 0.12, -0.7, -0.52, 0.02, STEEL); bx(g, 0.16, 0.1, 0.12, 0.7, -0.52, 0.02, STEEL); // bow tips
    bx(g, 1.36, 0.025, 0.025, 0, -0.5, 0.04, '#f2efe6'); // string
    bx(g, 0.05, 0.6, 0.05, 0, -0.42, 0.11, '#5a3a1e'); bx(g, 0.08, 0.09, 0.08, 0, -0.76, 0.11, STEEL); bx(g, 0.12, 0.07, 0.02, 0, -0.16, 0.11, '#c8202e'); // loaded bolt
    bx(g, 0.05, 0.07, 0.16, 0, 0.1, -0.13, STEELD); // trigger
    bx(g, 0.18, 0.05, 0.05, 0.12, 0.16, 0.08, STEELD); bx(g, 0.08, 0.08, 0.08, 0.23, 0.16, 0.08, STEEL); // bolt-action lever with a knob
    return g; } },
  { id: 'w_basket', name: 'Apple Basket', slot: 'handL', price: 0, unitOnly: true, build() {
    // a wicker basket hanging from the hand by its handle, full of red apples
    const g = held(0, 0, -0.66);
    bx(g, 0.05, 0.3, 0.05, 0, 0.0, -0.2, '#a8743a'); bx(g, 0.05, 0.3, 0.05, 0, 0.0, 0.2, '#a8743a'); bx(g, 0.05, 0.05, 0.45, 0, 0.14, 0, '#a8743a'); // handle
    bx(g, 0.44, 0.3, 0.52, 0, -0.3, 0, '#b8823e'); bx(g, 0.46, 0.06, 0.54, 0, -0.17, 0, '#8a5a26'); bx(g, 0.46, 0.05, 0.54, 0, -0.33, 0, '#8a5a26'); // wicker
    for (const [x, z] of [[-0.1, -0.12], [0.1, 0.02], [-0.08, 0.15], [0.09, -0.16], [0, 0]]) { bx(g, 0.15, 0.15, 0.15, x, -0.1, z, '#d9302e'); bx(g, 0.03, 0.06, 0.03, x, 0.0, z, '#4a2c16'); }
    bx(g, 0.06, 0.03, 0.08, 0.04, 0.0, 0.05, '#58c23c');
    return g; } },
  { id: 'w_claw_hammer', name: 'Crab Claw Hammer', slot: 'handR', price: 0, unitOnly: true, build() {
    // a driftwood stick lashed to a big crab claw
    const g = held(-0.9);
    bx(g, 0.08, 0.08, 1.0, 0, 0, 0.3, '#9a7a52'); bx(g, 0.1, 0.1, 0.08, 0, 0, 0.62, '#5a3418'); bx(g, 0.1, 0.1, 0.08, 0, 0, 0.72, '#5a3418');
    bx(g, 0.22, 0.34, 0.3, 0, 0, 0.9, '#e0542e'); bx(g, 0.18, 0.3, 0.1, 0, 0, 1.07, '#f07a4a'); // claw, standing straight
    bx(g, 0.1, 0.08, 0.3, 0, 0.1, 1.2, '#e0542e'); bx(g, 0.08, 0.07, 0.22, 0, -0.1, 1.16, '#c8402a'); // pincers, top and bottom
    bx(g, 0.06, 0.06, 0.06, 0, 0.1, 1.36, '#fff1dc'); bx(g, 0.05, 0.05, 0.05, 0, -0.1, 1.28, '#fff1dc');
    return g; } },
  { id: 'w_shield_guard', name: 'Guard Shield', slot: 'handL', price: 0, unitOnly: true, build() {
    const g = held(0, -0.21, -0.36);
    bx(g, 0.06, 0.66, 0.52, 0, 0, 0, '#2f5fb0'); bx(g, 0.07, 0.7, 0.06, 0, 0, 0.27, '#d9b23a'); bx(g, 0.07, 0.7, 0.06, 0, 0, -0.27, '#d9b23a');
    bx(g, 0.076, 0.06, 0.56, 0, 0.34, 0, '#d9b23a'); bx(g, 0.08, 0.14, 0.14, -0.01, 0.05, 0, '#ffd84a');
    return g; } },
  { id: 'w_shield_knight', name: 'Knight Shield', slot: 'handL', price: 0, unitOnly: true, build() {
    const g = held(0, -0.21, -0.36);
    bx(g, 0.06, 0.56, 0.56, 0, 0.06, 0, '#e6e8ee'); bx(g, 0.054, 0.2, 0.36, 0, -0.3, 0, '#e6e8ee'); bx(g, 0.048, 0.12, 0.16, 0, -0.44, 0, '#e6e8ee');
    // the red cross sticks out at the front only; its back stays inside the plate, and the two bars differ a hair (no flicker)
    bx(g, 0.066, 0.62, 0.12, -0.008, -0.05, 0, '#c8202e'); bx(g, 0.07, 0.12, 0.44, -0.012, 0.12, 0, '#c8202e');
    return g; } },
];
ACCESSORIES.push(...WEAPONS);

// ---- boss-only bonus items ----
// The extra item very hard boss levels give: odd things you can't buy (a rubber duck, rusty and broken versions of
// Shop items, seaweed, a trash can...). The Portal Nemesis drops its own Portal Aura.
export const BOSS_BONUS: Accessory[] = [
  { id: 'rubber_duck', name: 'Rubber Duck', slot: 'head', price: 0, unitOnly: true, build() {
    const g = new THREE.Group(), Y = '#ffd23c';
    bx(g, 0.46, 0.3, 0.56, 0, 1.02, -0.04, Y); bx(g, 0.2, 0.14, 0.14, 0, 1.12, -0.32, Y); // body and its tail
    bx(g, 0.3, 0.28, 0.28, 0, 1.3, 0.12, Y);                                             // head
    bx(g, 0.18, 0.07, 0.14, 0, 1.26, 0.32, '#ff8a1c');                                   // beak
    for (const sd of [-1, 1]) bx(g, 0.05, 0.06, 0.03, sd * 0.08, 1.36, 0.27, '#111118'); // eyes
    return g; },
    animate(g, t) { g.rotation.z = Math.sin(t * 2) * 0.06; } },
  { id: 'rusty_crown', name: 'Rusty Crown', slot: 'head', price: 0, unitOnly: true, build() {
    const g = new THREE.Group(), c = '#9a5a2a', r = '#6a3a1c';
    bx(g, 0.9, 0.16, 0.08, 0, 0.94, 0.41, c); bx(g, 0.9, 0.16, 0.08, 0, 0.94, -0.41, r); bx(g, 0.08, 0.16, 0.9, 0.41, 0.94, 0, c); bx(g, 0.08, 0.16, 0.9, -0.41, 0.94, 0, r);
    for (const [x, z, h] of [[-0.41, 0.41, 0.18], [0.41, 0.41, 0.1], [-0.41, -0.41, 0.18], [0, 0.41, 0.18], [0, -0.41, 0.08]]) bx(g, 0.1, h, 0.1, x, 1.02 + h / 2, z, c); // a spike snapped off, two bent short
    for (const [x, y, z] of [[0.2, 0.92, 0.455], [-0.3, 0.97, 0.455], [0.455, 0.92, -0.2]]) bx(g, 0.1, 0.08, 0.02, x, y, z, '#4a7a5a'); // green rust spots
    bx(g, 0.14, 0.12, 0.04, 0, 0.94, 0.46, '#5a3a3a'); // the jewel fell out
    g.rotation.z = 0.1; return g; } },
  { id: 'broken_top_hat', name: 'Broken Top Hat', slot: 'head', price: 0, unitOnly: true, build() {
    const g = new THREE.Group(), c = '#3a3040';
    bx(g, 1.16, 0.06, 1.16, 0, 0.89, 0, c); bx(g, 0.72, 0.36, 0.72, 0, 1.1, 0, c);
    const top = bx(g, 0.72, 0.3, 0.72, 0.06, 1.4, 0.02, c); top.rotation.z = 0.28; // squashed and folded over
    bx(g, 0.74, 0.1, 0.74, 0, 0.97, 0, '#7a5a4a');                                // faded band
    bx(g, 0.14, 0.14, 0.02, -0.16, 1.12, 0.365, '#111118');                      // a hole
    bx(g, 0.2, 0.16, 0.02, 0.18, 1.06, 0.37, '#8a6a3a');                         // a patch
    return g; } },
  { id: 'seaweed', name: 'Seaweed Wig', slot: 'head', price: 0, unitOnly: true, build() {
    const g = new THREE.Group(), G = ['#2f8a4a', '#3fa85a', '#256a3a'];
    bx(g, 0.94, 0.1, 0.94, 0, 0.9, 0, G[0]);
    let k = 0;
    for (const [x, z] of [[-0.44, 0.3], [-0.44, -0.1], [-0.44, -0.4], [0.44, 0.3], [0.44, -0.1], [0.44, -0.4], [-0.2, -0.44], [0.1, -0.44], [0.35, -0.44], [-0.3, 0.44], [0.3, 0.44]]) {
      const h = 0.3 + ((k * 37) % 5) * 0.08; bx(g, 0.1, h, 0.1, x, 0.9 - h / 2, z, G[k++ % 3]);
    }
    for (let i = 0; i < 4; i++) bx(g, 0.1, 0.16, 0.1, -0.3 + i * 0.2, 1.0, 0.1 - i * 0.1, G[i % 3]); // floppy bits on top
    return g; } },
  { id: 'trash_hat', name: 'Trash Can Hat', slot: 'head', price: 0, unitOnly: true, build() {
    const g = new THREE.Group(), M = '#9aa3ad';
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.38, 0.56, 10), mat(M)); can.position.y = 1.14; g.add(can);
    for (const y of [0.98, 1.14, 1.3]) { const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.04, 10), mat('#7a838d')); ring.position.y = y; g.add(ring); }
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.06, 10), mat('#b8c0c8')); lid.position.set(0.12, 1.5, 0); lid.rotation.z = -0.4; g.add(lid);
    bx(g, 0.04, 0.24, 0.02, -0.1, 1.5, 0.1, '#f4f0d8'); bx(g, 0.18, 0.03, 0.02, -0.1, 1.55, 0.1, '#f4f0d8'); // a fish bone sticking out
    bx(g, 0.2, 0.14, 0.12, 0.1, 1.46, -0.12, '#6a9a3a'); // a banana peel
    return g; } },
  { id: 'cracked_shades', name: 'Cracked Shades', slot: 'face', price: 0, unitOnly: true, build() {
    const g = new THREE.Group(), f = '#2a2a30';
    bx(g, 0.94, 0.06, 0.03, 0, 0.47, 0.455, f);
    for (const sd of [-1, 1]) { bx(g, 0.32, 0.2, 0.03, sd * 0.21, 0.37, 0.455, '#2d2d3a'); bx(g, 0.32, 0.03, 0.03, sd * 0.21, 0.26, 0.455, f); }
    bx(g, 0.1, 0.04, 0.03, 0, 0.42, 0.455, f);
    for (const [x, y, w, h] of [[0.16, 0.42, 0.02, 0.1], [0.2, 0.36, 0.1, 0.02], [0.25, 0.31, 0.02, 0.08], [0.13, 0.33, 0.06, 0.02]]) bx(g, w, h, 0.035, x, y, 0.46, '#e8eef4'); // the crack
    glassArms(g, f, 0.47); g.rotation.z = -0.06; return g; } },
  { id: 'bucket_hat', name: 'Old Bucket', slot: 'head', price: 0, unitOnly: true, build() {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.5, 0.6, 8), mat('#8a949e')); b.position.y = 1.12; g.add(b);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.05, 8), mat('#6a747e')); rim.position.y = 0.84; g.add(rim);
    bx(g, 0.04, 0.04, 0.9, 0.52, 0.8, 0, '#5a646e'); // the handle hanging down
    bx(g, 0.16, 0.12, 0.02, 0.1, 1.1, 0.43, '#9a5a2a'); bx(g, 0.1, 0.1, 0.02, -0.2, 1.24, 0.38, '#9a5a2a'); // rust
    return g; } },
  { id: 'tattered_cape', name: 'Tattered Cape', slot: 'back', price: 0, unitOnly: true, build() {
    const g = new THREE.Group(), c = '#6a4a5a', w = new THREE.Group(); w.position.set(0, 0.74, -0.26); w.rotation.x = 0.12; g.add(w);
    bx(w, 0.74, 0.7, 0.05, 0, -0.35, 0, c);
    [0.32, 0.18, 0.4, 0.12, 0.28].forEach((h, i) => bx(w, 0.148, h, 0.05, -0.296 + i * 0.148, -0.7 - h / 2, 0, c)); // ragged bottom
    bx(w, 0.1, 0.1, 0.06, 0.18, -0.3, 0, '#2a1a20'); bx(w, 0.08, 0.12, 0.06, -0.2, -0.5, 0, '#2a1a20'); // holes
    return g; },
    animate(g, t) { g.children[0].rotation.x = 0.12 + Math.sin(t * 3) * 0.06; } },
  { id: 'patched_sack', name: 'Patched Sack', slot: 'back', price: 0, unitOnly: true, build() {
    const g = new THREE.Group();
    bx(g, 0.56, 0.62, 0.3, 0, 0.42, -0.37, '#b8925a'); bx(g, 0.3, 0.14, 0.2, 0, 0.8, -0.37, '#a07a42'); // the sack, tied at the top
    bx(g, 0.18, 0.18, 0.02, -0.12, 0.3, -0.525, '#5a8acd'); bx(g, 0.14, 0.12, 0.02, 0.15, 0.55, -0.525, '#cd5a5a'); // patches
    for (const sd of [-1, 1]) bx(g, 0.06, 0.62, 0.03, sd * 0.2, 0.46, 0.235, '#6a4a2a'); // rope straps
    return g; } },
  { id: 'portal_aura', name: 'Portal Aura', slot: 'back', price: 0, unitOnly: true, build() {
    // two rings of glowing purple portal bits circling the wearer
    const g = new THREE.Group();
    for (const [y, r, n, tilt] of [[0.35, 0.72, 12, 0.25], [0.9, 0.6, 10, -0.3]] as const) {
      const ring = new THREE.Group(); ring.position.y = y; ring.rotation.x = tilt;
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, c = ['#b84dff', '#6a1fb0', '#ff7aff'][i % 3]; bx(ring, 0.1, 0.1, 0.1, Math.cos(a) * r, 0, Math.sin(a) * r, c, 0.9); }
      g.add(ring);
    }
    return g; },
    animate(g, t) { g.children[0].rotation.y = t * 1.6; g.children[1].rotation.y = -t * 2.2; g.children[1].position.y = 0.9 + Math.sin(t * 2) * 0.08; } },
];
ACCESSORIES.push(...BOSS_BONUS);

// ---- dark purple boss items ----
// Each dark purple boss level gives its own one-of-a-kind item, fancier than the other boss items: glowing purple
// shadow gear.
export const DARK_ITEMS: Accessory[] = [
  { id: 'void_crown', name: 'Void Crown', slot: 'head', price: 0, unitOnly: true, build() {
    const g = new THREE.Group(), c = '#2a0a4a', e = '#b84dff';
    bx(g, 0.92, 0.18, 0.92, 0, 0.95, 0, c);
    for (const [x, z] of [[-0.38, 0.38], [0, 0.42], [0.38, 0.38], [-0.38, -0.38], [0.38, -0.38], [0, -0.42]]) bx(g, 0.12, 0.34, 0.12, x, 1.18, z, c);
    for (const [x, z] of [[-0.38, 0.38], [0, 0.42], [0.38, 0.38]]) bx(g, 0.08, 0.08, 0.08, x, 1.38, z, e, 0.9); // glowing tips
    bx(g, 0.18, 0.14, 0.04, 0, 0.96, 0.47, '#ff7aff', 0.9); // a void gem
    return g; },
    animate(g, t) { g.position.y = Math.sin(t * 2) * 0.03; } },
  { id: 'shadow_cape', name: 'Shadow Cape', slot: 'back', price: 0, unitOnly: true, build() {
    const g = new THREE.Group(), w = new THREE.Group(); w.position.set(0, 0.74, -0.26); w.rotation.x = 0.12; g.add(w);
    bx(w, 0.8, 1.2, 0.05, 0, -0.6, 0, '#1a0a2a');
    for (let i = 0; i < 5; i++) bx(w, 0.12, 0.12, 0.06, -0.3 + i * 0.15, -1.1 + (i % 2) * 0.1, 0, '#8a2ad0', 0.8); // purple sparks along the hem
    bx(w, 0.8, 0.08, 0.06, 0, -0.02, 0, '#b84dff', 0.6);
    return g; },
    animate(g, t) { g.children[0].rotation.x = 0.12 + Math.sin(t * 2.4) * 0.08; } },
  { id: 'amethyst_halo', name: 'Amethyst Halo', slot: 'head', price: 0, unitOnly: true, build() {
    const g = new THREE.Group(), ring = new THREE.Group(); ring.position.y = 1.32; g.add(ring);
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; bx(ring, 0.12, 0.08, 0.12, Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42, i % 2 ? '#9a4ae0' : '#d8a8ff', 0.7); }
    return g; },
    animate(g, t) { g.children[0].rotation.y = t * 1.2; g.children[0].position.y = 1.32 + Math.sin(t * 2) * 0.05; } },
  { id: 'nightshade_mask', name: 'Nightshade Mask', slot: 'face', price: 0, unitOnly: true, build() {
    const g = new THREE.Group(), c = '#2a1040';
    bx(g, 0.94, 0.36, 0.04, 0, 0.36, 0.46, c);
    for (const sd of [-1, 1]) { bx(g, 0.2, 0.1, 0.05, sd * 0.2, 0.4, 0.47, '#ff3aff', 0.9); bx(g, 0.08, 0.2, 0.05, sd * 0.42, 0.56, 0.46, c); } // glowing eyes and little horns
    bx(g, 0.5, 0.04, 0.05, 0, 0.22, 0.47, '#8a2ad0');
    return g; } },
  { id: 'eclipse_wings', name: 'Eclipse Wings', slot: 'back', price: 0, unitOnly: true, build() {
    const g = new THREE.Group();
    for (const sd of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(sd * 0.2, 0.7, -0.3); g.add(w);
      for (let i = 0; i < 4; i++) bx(w, 0.5 - i * 0.08, 0.14, 0.05, sd * (0.3 + i * 0.12), 0.25 - i * 0.18, 0, i % 2 ? '#3a1060' : '#1a0a2a');
      bx(w, 0.1, 0.1, 0.06, sd * 0.62, 0.32, 0, '#ffb84a', 0.9); // a ring of light at the tip
    }
    return g; },
    animate(g, t) { const f = Math.sin(t * 3) * 0.25; g.children[0].rotation.y = f; g.children[1].rotation.y = -f; } },
  // (the dark purple levels in the meadow, the forest, the beach and the castle fields)
  { id: 'thorn_crown', name: 'Thorn Crown', slot: 'head', price: 0, unitOnly: true, build() {
    // a ring of dark twisted vines with thorns and little glowing violet flowers
    const g = new THREE.Group(), ring = new THREE.Group(); ring.position.y = 1.0; g.add(ring);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = 0.5; bx(ring, 0.14, 0.12, 0.14, Math.cos(a) * r, (i % 2) * 0.05, Math.sin(a) * r, '#2a1a24');
      if (i % 2) bx(ring, 0.05, 0.16, 0.05, Math.cos(a) * (r + 0.08), 0.12, Math.sin(a) * (r + 0.08), '#1a0e16'); } // thorns
    for (const a of [0.5, 2.2, 3.9, 5.4]) bx(ring, 0.1, 0.1, 0.1, Math.cos(a) * 0.52, 0.1, Math.sin(a) * 0.52, '#c86aff', 0.9); // flowers
    return g; },
    animate(g, t) { g.children[0].rotation.y = Math.sin(t) * 0.08; } },
  { id: 'shadow_antlers', name: 'Shadow Antlers', slot: 'head', price: 0, unitOnly: true, build() {
    // tall dark antlers with glowing violet tips
    const g = new THREE.Group();
    for (const sd of [-1, 1]) {
      const a = new THREE.Group(); a.position.set(sd * 0.28, 1.0, 0); a.rotation.z = -sd * 0.35; g.add(a);
      bx(a, 0.09, 0.6, 0.09, 0, 0.3, 0, '#24182e');
      for (const [y, l] of [[0.25, 0.22], [0.45, 0.18]]) { const b = bx(a, l, 0.07, 0.07, sd * l / 2, y, 0, '#24182e'); b.rotation.z = sd * 0.5; }
      bx(a, 0.1, 0.1, 0.1, 0, 0.64, 0, '#b84dff', 0.9);
      for (const [y, l] of [[0.25, 0.22], [0.45, 0.18]]) bx(a, 0.07, 0.07, 0.07, sd * l, y + l * 0.45, 0, '#b84dff', 0.9);
    }
    return g; },
    animate(g, t) { for (const c of g.children) c.position.y = 1.0 + Math.sin(t * 2) * 0.015; } },
  { id: 'abyss_trident', name: 'Abyss Trident', slot: 'handR', price: 0, unitOnly: true, build() {
    // a long black trident from the deep, its three prongs glowing violet
    const g = held(-0.8);
    bx(g, 0.08, 0.08, 1.5, 0, 0, 0.35, '#1a1426');
    bx(g, 0.36, 0.08, 0.08, 0, 0, 1.06, '#2a1a3a');
    for (const x of [-0.16, 0, 0.16]) { bx(g, 0.07, 0.07, x ? 0.3 : 0.38, x, 0, 1.24 + (x ? 0 : 0.04), '#2a1a3a'); bx(g, 0.08, 0.08, 0.1, x, 0, 1.42 + (x ? 0 : 0.06), '#c86aff', 0.95); }
    bx(g, 0.12, 0.12, 0.12, 0, 0, -0.42, '#8a2ad0', 0.7); // a gem at the butt
    return g; } },
  { id: 'dusk_blade', name: 'Dusk Blade', slot: 'handR', price: 0, unitOnly: true, build() {
    // a dark knight's sword with a glowing violet edge and a winged guard
    const g = held(-0.8);
    bx(g, 0.09, 0.09, 0.36, 0, 0, 0, '#2a1a2a'); bx(g, 0.14, 0.14, 0.1, 0, 0, -0.22, '#b84dff', 0.8);
    for (const sd of [-1, 1]) { const w = bx(g, 0.07, 0.3, 0.1, 0, sd * 0.2, 0.23, '#1a1220'); w.rotation.x = sd * 0.4; }
    bx(g, 0.05, 0.15, 0.85, 0, 0, 0.7, '#20182a'); bx(g, 0.055, 0.04, 0.85, 0, 0.07, 0.7, '#d08aff', 0.9); bx(g, 0.05, 0.08, 0.1, 0, 0, 1.17, '#20182a');
    return g; } },
];
ACCESSORIES.push(...DARK_ITEMS);

// ---- Jello and Reflective accessories ----
// Every Shop accessory also comes in a Jello version (see-through and glossy, like jelly) and a Reflective version
// (mirror-shiny). They're their own items: a rare boss drop, or a lucky roll in the Shop (100 coins a try).
export type AccVariant = 'jello' | 'shiny';
export const VARIANT_NAME: Record<AccVariant, string> = { jello: 'Jello', shiny: 'Reflective' };
/** a Shop roll (250 coins and a bit more for pricier accessories): the chance of each version */
export const VARIANT_ROLL_COST = 250, VARIANT_CHANCE: Record<AccVariant, number> = { jello: 0.01, shiny: 0.005 };
/** you can have up to this many Jello and this many Reflective copies of each accessory (each Jello one a slightly different color) */
export const VARIANT_MAX = 10;
/** what one roll for this accessory's Jello/Reflective versions costs: 250, plus 2% of the accessory's price (rounded to 5) */
export const rollCost = (price: number) => VARIANT_ROLL_COST + Math.round((price * 0.02) / 5) * 5;
/** beating a boss level for the first time: the chance it also drops a Jello or Reflective accessory */
export const VARIANT_BOSS_CHANCE = 0.01;
/** copy 1 keeps the old id (saves stay valid); copies 2-10 get a number on the end */
export const variantId = (id: string, v: AccVariant, n = 1) => `${id}__${v}${n > 1 ? n : ''}`;
/** a Jello copy's color: the same color, its hue nudged a little (and a touch lighter or darker) for each copy */
const JELLO_SHIFT = [0, 0.035, -0.035, 0.07, -0.07, 0.05, -0.05, 0.09, -0.09, 0.02];
const JELLO_LIGHT = [0, 0.05, -0.05, -0.03, 0.04, 0.08, -0.07, 0.02, -0.02, 0.1];
let envTex: THREE.Texture | null = null;
/** a little painted sky (bright top, blue middle, a light band at the horizon, dark ground) that Reflective items mirror */
function reflectEnv() {
  if (envTex) return envTex;
  const c = document.createElement('canvas'); c.width = 64; c.height = 32;
  const g = c.getContext('2d')!, gr = g.createLinearGradient(0, 0, 0, 32);
  // an outdoor scene like the game's: a bright sun-lit sky, a pale horizon, green grass and brown earth below
  // (only used where there's no real surroundings to mirror: item pictures and battles; the lobby mirrors the real world)
  gr.addColorStop(0, '#eaf6ff'); gr.addColorStop(0.3, '#8cc8f4'); gr.addColorStop(0.48, '#e8f2f8'); gr.addColorStop(0.52, '#6a9a4a'); gr.addColorStop(0.75, '#4a7a34'); gr.addColorStop(1, '#5a4430');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 32);
  g.fillStyle = '#fffbe8'; g.beginPath(); g.arc(18, 6, 2.5, 0, Math.PI * 2); g.fill(); // the sun
  g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(34, 8, 9, 2); g.fillRect(48, 5, 7, 2); // clouds
  envTex = new THREE.CanvasTexture(c); envTex.mapping = THREE.EquirectangularReflectionMapping; envTex.colorSpace = THREE.SRGBColorSpace;
  return envTex;
}
function variantMat(m: THREE.Material, v: AccVariant, n = 1) {
  const c = ((m as THREE.MeshLambertMaterial).color ?? new THREE.Color('#cccccc')).clone();
  if (v === 'jello' && n > 1) c.offsetHSL(JELLO_SHIFT[(n - 1) % 10], 0, JELLO_LIGHT[(n - 1) % 10]);
  // Reflective: real polished metal in the item's color. It mirrors what's around it (in the lobby, the actual world
  // around you; see Avatar.setEnv), tinted by its color, and the reflection changes as you look at it from other angles
  // (edges mirror more, like real metal), with a sharp highlight where the sun hits it.
  if (v === 'shiny') return new THREE.MeshStandardMaterial({ color: c.clone().lerp(new THREE.Color('#ffffff'), 0.15), metalness: 1, roughness: 0.12, envMap: reflectEnv(), envMapIntensity: 1.25 });
  // Jello: bright, glowing and only a little see-through
  // (dark colors are lifted, so even a black Jello item glows like a lit-up gummy)
  const hsl = { h: 0, s: 0, l: 0 }; c.getHSL(hsl); c.setHSL(hsl.h, Math.min(1, hsl.s * 1.1 + 0.05), Math.min(0.8, Math.max(0.38, hsl.l) + 0.06));
  return new THREE.MeshPhongMaterial({ color: c, transparent: true, opacity: 0.85, depthWrite: false, specular: '#ffffff', shininess: 140, emissive: c.clone().multiplyScalar(0.6) });
}
/** Jello blocks get a few more corners along each side, so they can bend and bulge into other shapes (see Avatar) */
function jellyGeo(me: THREE.Mesh, soft: boolean, bubbles = true) {
  const gm = me.geometry as THREE.BoxGeometry;
  if (gm.type !== 'BoxGeometry') return;
  const { width: w, height: h, depth: d } = gm.parameters, seg = (x: number, most = 4) => Math.max(1, Math.min(most, Math.round(x / 0.12)));
  me.geometry = new THREE.BoxGeometry(w, h, d, seg(w, soft ? 6 : 4), seg(h, soft ? 10 : 4), seg(d)); gm.dispose(); // (a cape gets many more, to flow)
  // a few little air bubbles trapped inside (more in bigger blocks), set in the jello: they bend and swing with it
  // (see Avatar). All of a block's bubbles are one shape, so they cost one draw, not one each.
  const n = Math.min(3, Math.floor((w * h * d) / 0.004));
  if (!bubbles || n < 1 || Math.min(w, h, d) < 0.04) return; // (Bunny Ears: none)
  bubbleMat ??= bubbleLook();
  let seed = Math.round((w * 997 + h * 613 + d * 271) * 1000) % 2147483647 || 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < n; k++) {
    const rr = Math.min(0.03, Math.min(w, h, d) * 0.3) * (0.5 + rnd() * 0.6), b = new THREE.IcosahedronGeometry(rr, 1);
    b.translate((rnd() - 0.5) * (w - rr * 2) * 0.85, (rnd() - 0.5) * (h - rr * 2) * 0.85, (rnd() - 0.5) * Math.max(0, d - rr * 2) * 0.6);
    parts.push(b);
  }
  const bub = new THREE.Mesh(mergeGeometries(parts), bubbleMat); parts.forEach((x) => x.dispose());
  bub.userData.bubble = true; bub.renderOrder = 1; me.add(bub);
}
let bubbleMat: THREE.Material | undefined;
/** a real air bubble in jello: clear in the middle (you see the jello through it), a thin slightly dark edge where you
 *  look across its surface (light bends away there), and a tiny glint of light near the top */
function bubbleLook() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vN; varying vec3 vV;
      void main() {
        float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        float rim = pow(f, 2.0);
        float glint = pow(max(0.0, dot(normalize(vN), normalize(vec3(-0.4, 0.7, 0.6)))), 40.0);
        gl_FragColor = vec4(mix(vec3(0.03, 0.025, 0.04), vec3(1.0), glint * 0.8), clamp(0.08 + rim * 0.75 + glint * 0.7, 0.0, 0.88));
      }`,
  });
}
/** a Jello copy's name says its color ("Jello Lime Crown"): worked out from the accessory's main color (the color
 *  covering the most of it), nudged the way each copy is, then brightened the way Jello is. Two copies that come out
 *  the same color get "Light"/"Dark", and only if that still matches, a number. Worked out once, when first needed. */
const jelloNameCache = new Map<string, string[]>();
const HUES: [number, string][] = [[8, 'Red'], [18, 'Tomato'], [32, 'Orange'], [44, 'Amber'], [62, 'Yellow'], [85, 'Lime'], [140, 'Green'], [160, 'Mint'], [178, 'Teal'], [195, 'Cyan'], [212, 'Sky Blue'], [238, 'Blue'], [255, 'Indigo'], [272, 'Violet'], [290, 'Purple'], [315, 'Magenta'], [340, 'Pink'], [352, 'Rose'], [361, 'Red']];
function colorName(h: number, s: number, l: number) {
  if (s < 0.16) return l > 0.72 ? 'White' : l > 0.55 ? 'Silver' : 'Grey';
  const d = h * 360; return HUES.find(([to]) => d < to)![1];
}
function jelloNames(a: Accessory) {
  const got = jelloNameCache.get(a.id); if (got) return got;
  // the main color: add up how much of the item each color covers (by the size of its blocks)
  const by = new Map<number, number>(), g = a.build(), box = new THREE.Box3(), sz = new THREE.Vector3();
  g.traverse((o) => {
    const me = o as THREE.Mesh, c = (me.material as THREE.MeshLambertMaterial | undefined)?.color; if (!me.isMesh || !c) return;
    me.geometry.computeBoundingBox(); box.copy(me.geometry.boundingBox!).getSize(sz);
    by.set(c.getHex(), (by.get(c.getHex()) ?? 0) + Math.max(sz.x, 0.01) * Math.max(sz.y, 0.01) * Math.max(sz.z, 0.01));
  });
  g.traverse((o) => { const me = o as THREE.Mesh; if (me.isMesh) { me.geometry.dispose(); (me.material as THREE.Material).dispose(); } });
  const main = [...by].sort((x, y) => y[1] - x[1])[0]?.[0] ?? 0xcccccc;
  const cols = Array.from({ length: VARIANT_MAX }, (_, i) => {
    const c = new THREE.Color(main); if (i > 0) c.offsetHSL(JELLO_SHIFT[i % 10], 0, JELLO_LIGHT[i % 10]);
    const hsl = { h: 0, s: 0, l: 0 }; c.getHSL(hsl); // (as variantMat brightens Jello)
    const s = Math.min(1, hsl.s * 1.1 + 0.05), l = Math.min(0.8, Math.max(0.38, hsl.l) + 0.06);
    return { name: colorName(hsl.h, s, l), l };
  });
  const names = cols.map((c) => c.name);
  for (const nm of new Set(names)) {
    const same = cols.map((c, i) => ({ ...c, i })).filter((c) => c.name === nm).sort((x, y) => x.l - y.l);
    // darkest to lightest: "Deep", "Dark", plain, "Light", "Pale" (when they really are lighter, one after the other)
    const words = [[], [''], ['Dark ', 'Light '], ['Dark ', '', 'Light '], ['Deep ', 'Dark ', 'Light ', 'Pale '], ['Deep ', 'Dark ', '', 'Light ', 'Pale ']][same.length];
    if (same.length === 1) continue;
    if (words && same.every((c, k) => k === 0 || c.l - same[k - 1].l > 0.01)) same.forEach((c, k) => { names[c.i] = words[k] + nm; });
    else same.forEach((c, k) => { names[c.i] = `${nm} #${k + 1}`; });
  }
  const out = names.map((nm) => `Jello ${nm} ${a.name}`);
  jelloNameCache.set(a.id, out); return out;
}
export const VARIANT_ACCS: Accessory[] = ACCESSORIES.filter((a) => !a.unitOnly && a.price > 0).flatMap((a) => (['jello', 'shiny'] as AccVariant[]).flatMap((v) =>
  Array.from({ length: VARIANT_MAX }, (_, i) => i + 1).map((n) => ({
    id: variantId(a.id, v, n), get name() { return v === 'jello' ? jelloNames(a)[n - 1] : `${VARIANT_NAME[v]} ${a.name}`; }, slot: a.slot, price: 0, unitOnly: true, variant: v, base: a.id, copy: n, animate: v === 'jello' ? undefined : a.animate, // (Jello items only move with you: see Avatar)
    build() { const g = a.build(); g.traverse((o) => { const me = o as THREE.Mesh; if (me.isMesh && !me.userData.bubble) { const old = me.material as THREE.Material; me.material = variantMat(old, v, n); old.dispose(); if (v === 'jello') jellyGeo(me, a.id.includes('cape'), a.id !== 'bunny_ears'); } }); return g; },
  }))));
ACCESSORIES.push(...VARIANT_ACCS);

export const ACC_BY_ID = new Map(ACCESSORIES.map((a) => [a.id, a]));

// ---------------- skins ----------------
function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function seededLook(seed: number): Look {
  const r = rng(seed); const p = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  return { skin: p([8, 9, 10, 7, 6]), hair: p([0, 6, 7, 15, 12, 27, 24, 1, 30]), shirt: p([12, 14, 15, 18, 21, 24, 27, 30, 5, 23]),
    pants: p([23, 1, 2, 20, 26, 6, 31]), shoes: p([0, 5, 12, 1]), eyes: p([0, 23, 17, 6]), accent: p([5, 15, 16, 22, 13]) };
}

export interface CatalogSkin { id: string; name: string; price: number; rarity: Rarity; make(): Skin; }

// names of the shop's "… Style" skins
export const STYLE_NAMES = ['Pixel', 'Bloop', 'Taffy', 'Jinx', 'Mochi', 'Rocket'];
const lookSkin = (l: Look) => catalogSkin(() => makeLegacy(l));
export const PRESET_SKINS: CatalogSkin[] = [
  { id: 'p_red', name: 'Red Classic', price: 300, rarity: 'common', make: lookSkin(PRESETS[0]) },
  { id: 'p_sky', name: 'Sky Racer', price: 350, rarity: 'common', make: lookSkin(PRESETS[1]) },
  { id: 'p_sun', name: 'Sunny', price: 400, rarity: 'common', make: lookSkin(PRESETS[2]) },
  { id: 'p_neon', name: 'Neon Pop', price: 450, rarity: 'common', make: lookSkin(PRESETS[3]) },
  ...STYLE_NAMES.map((n, i) => ({ id: 'p_npc' + i, name: n + ' Style', price: 500 + 100 * i, rarity: 'common' as Rarity, make: lookSkin(seededLook(1000 + i * 77)) })),
];

function patterned(base: Look, paint: (s: Legacy) => void) { const s = makeLegacy(base); paint(s); return s; }
const ZEBRA: Look = { skin: 9, hair: 0, shirt: 5, pants: 5, shoes: 0, eyes: 0, accent: 0 };
const GALAXY: Look = { skin: 28, hair: 26, shirt: 31, pants: 31, shoes: 26, eyes: 5, accent: 30 };
/** Special skins sold in the Shop (they used to come from crates). */
export const SPECIAL_SKINS: CatalogSkin[] = [
  { id: 'c_zebra', name: 'Zebra Suit', price: 1500, rarity: 'uncommon', make: catalogHD(() => patterned(ZEBRA, (s) => {
    for (const p of [1, 2, 3, 4, 5]) for (let f = 0; f < 6; f++) for (let y = 0; y < N; y += 3) for (let x = 0; x < N; x++) if (p === 1 || y > 2) s[idx(p, f, x, y)] = 0;
  }), () => {
    // full-resolution stripes: 2 black rows every 5, skipping the sleeves and shoes
    const s = makeSkin(ZEBRA);
    for (const p of [1, 2, 3, 4, 5]) for (let f = 0; f < 6; f++) { const [w, h] = faceDims(p, f); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (y % 5 < 2 && (p !== 2 && p !== 3 || y > 7) && (p < 4 || y < 13)) s[hidx(p, f, x, y)] = 0; }
    return s;
  }) },
  { id: 'c_robot', name: 'Robo Suit', price: 2200, rarity: 'uncommon', make: catalogSkin(() => patterned({ skin: 3, hair: 2, shirt: 2, pants: 1, shoes: 1, eyes: 22, accent: 22 }, (s) => {
    for (let x = 1; x < 7; x++) s[idx(0, 4, x, 4)] = 22; s[idx(0, 4, 3, 6)] = 1; s[idx(0, 4, 4, 6)] = 1;
    for (let y = 1; y < 7; y++) { s[idx(1, 4, 1, y)] = 3; s[idx(1, 4, 6, y)] = 3; }
  }), true, (s) => { for (let y = 15; y < 22; y++) for (let x = 0; x < 22; x++) if (s[hidx(0, 4, x, y)] === 13) s[hidx(0, 4, x, y)] = 3; }) },
  { id: 'c_galaxy', name: 'Galaxy Walker', price: 3500, rarity: 'rare', make: catalogHD(() => patterned(GALAXY, (s) => {
    const r = rng(42); for (const p of [1, 2, 3, 4, 5]) for (let f = 0; f < 6; f++) for (let i = 0; i < 6; i++) s[idx(p, f, Math.floor(r() * N), Math.floor(r() * N))] = [5, 16, 28, 22][Math.floor(r() * 4)];
  }), () => {
    // more, smaller stars at full resolution
    const s = makeSkin(GALAXY); const r = rng(42);
    for (const p of [1, 2, 3, 4, 5]) for (let f = 0; f < 6; f++) { const [w, h] = faceDims(p, f); for (let i = 0; i < (w * h) / 9; i++) s[hidx(p, f, Math.floor(r() * w), Math.floor(r() * h))] = [5, 16, 28, 22, 31][Math.floor(r() * 5)]; }
    return s;
  }) },
];

export const SKIN_BY_ID = new Map([...PRESET_SKINS, ...SPECIAL_SKINS].map((s) => [s.id, s]));
