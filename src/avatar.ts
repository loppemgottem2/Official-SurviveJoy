import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ATLAS_W, ATLAS_H, PART_DIMS, PX, Skin, atlasPos, faceDims, paintAtlas } from './skin';
import { ACC_BY_ID, Accessory } from './items';
import { Pose, emotePose } from './idle';
import type { Idle } from './units';

/** The four everyone has, plus unit emotes won from bosses: 'idle_<stance>' plays that unit's idle animation. */
export type Emote = 'wave' | 'dance' | 'cheer' | 'clap' | `idle_${Idle}`;

/** Box for body part p, PX-sized pixels on every face. Edges between two `outer` sides are
 *  cut off with a diagonal bevel; sides that touch another part (joints) keep sharp edges. */
function partGeo(p: number, outer: boolean[]) {
  const [wp, hp, dp] = PART_DIMS[p];
  const size = [wp * PX, hp * PX, dp * PX], half = size.map((v) => v / 2);
  // edges are cut off with a straight diagonal (a bevel): 2 pixels wide on the head, 1.5 on the rest
  const R = (p === 0 ? 2 : 1.5) * PX, STEPS = 1;
  const rr = outer.map((o) => (o ? R : 0)); // per side: +x, -x, +y, -y, +z, -z
  const lo = [-half[0] + rr[1], -half[1] + rr[3], -half[2] + rr[5]], hi = [half[0] - rr[0], half[1] - rr[2], half[2] - rr[4]];
  // same layout as THREE.BoxGeometry: [u axis, v axis, w axis, udir, vdir, w side]
  const planes: [number, number, number, number, number, number][] = [[2, 1, 0, -1, -1, 1], [2, 1, 0, 1, -1, -1], [0, 2, 1, 1, 1, 1], [0, 2, 1, 1, -1, -1], [0, 1, 2, 1, -1, 1], [0, 1, 2, -1, -1, -1]];
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], index: number[] = [];
  const eps = 0.02;
  planes.forEach(([u, v, w, udir, vdir, side], f) => {
    const [fw, fh] = faceDims(p, f), [ax, ay] = atlasPos(p, f);
    // sample points along an axis: the ends get extra points across the rounded band
    const fracs = (axis: number, dir: number) => {
      const L = size[axis], set = new Set<number>([0, 1]);
      for (let k = 1; k <= STEPS; k++) {
        if (rr[axis * 2 + 1]) set.add(((-half[axis] + (rr[axis * 2 + 1] * k) / STEPS) * dir + L / 2) / L);
        if (rr[axis * 2]) set.add(((half[axis] - (rr[axis * 2] * k) / STEPS) * dir + L / 2) / L);
      }
      return [...set].sort((x, y) => x - y);
    };
    const A = fracs(u, udir), B = fracs(v, vdir);
    const base = pos.length / 3, faceOuter = outer[w * 2 + (side > 0 ? 0 : 1)];
    for (const b of B) for (const a of A) {
      const P = [0, 0, 0];
      P[u] = (a * size[u] - half[u]) * udir; P[v] = (b * size[v] - half[v]) * vdir; P[w] = side * half[w];
      const inner = P.map((c, i) => Math.min(hi[i], Math.max(lo[i], c)));
      const d = P.map((c, i) => c - inner[i]); const len = Math.hypot(d[0], d[1], d[2]);
      // dividing by the sum of the offsets (not their length) puts every point on a flat diagonal cut
      const sum = Math.abs(d[0]) + Math.abs(d[1]) + Math.abs(d[2]);
      const Q = len > 1e-9 ? inner.map((c, i) => c + (d[i] / sum) * R) : P;
      const n = [0, 0, 0];
      if (faceOuter && len > 1e-9) d.forEach((c, i) => { n[i] = c / len; }); else n[w] = side;
      pos.push(...Q); nor.push(...n);
      uv.push((ax + eps + a * (fw - 2 * eps)) / ATLAS_W, 1 - (ay + eps + b * (fh - 2 * eps)) / ATLAS_H);
    }
    const gx = A.length;
    for (let iy = 0; iy < B.length - 1; iy++) for (let ix = 0; ix < gx - 1; ix++) {
      const i0 = base + ix + gx * iy, i1 = base + ix + gx * (iy + 1), i2 = base + ix + 1 + gx * (iy + 1), i3 = base + ix + 1 + gx * iy;
      index.push(i0, i1, i3, i1, i2, i3);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/** Pixel font for text in the 3D world (name tags and speech bubbles). */
export const WORLD_FONT = '"Tiny5", system-ui, sans-serif';

/** a Jello item: a spring (lean, squash, wobble) and its blocks' corners, which bend with it. The end that's attached
 *  to you stays put and the far end moves most, so it never slides off you or swings into you. */
interface Jelly { g: THREE.Group; ox: number; oz: number; oy: number; vx: number; vz: number; vy: number; ph: number; e: number;
  ax: number; ay: number; az: number; cx: number; cz: number; reach: number; /** toward the body (flat), to never bend into it */ nx: number; nz: number;
  /** wings flap, a cape swings out behind you, anything else wobbles (all only from how you move) */ kind: 'wing' | 'cape' | 'blob'; H: number;
  /** a cape's swing / wings' flap: a second spring (angle and its speed) */ sw: number; sv: number;
  /** a cape's sideways swing and its twist (each an angle and its speed) */ sl: number; slv: number; tw: number; twv: number;
  /** springs by size: big items flop slower and further, small ones are stiff and only jiggle a little */ K: number; D: number; G: number;
  /** head/face items: the head as a box in the item's space (center and half size), never bent into */ hb?: [number, number, number, number]; /** settled: nothing to redraw */ still: boolean;
  parts: { pos: THREE.BufferAttribute; base: Float32Array; P: Float32Array; inv: THREE.Matrix3 }[];
}
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
function makeLabel(text: string, color = '#ffffff') {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d')!;
  const font = `600 44px ${WORLD_FONT}`;
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width) + 40;
  c.width = w; c.height = 72;
  ctx.font = font;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineJoin = 'round';
  ctx.strokeText(text, w / 2, 38);
  ctx.fillStyle = color; ctx.fillText(text, w / 2, 38);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
  s.scale.set((w / 72) * 0.32, 0.32, 1);
  s.renderOrder = 10;
  return s;
}

function makeBubble(text: string) {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d')!;
  const font = `600 38px ${WORLD_FONT}`;
  ctx.font = font;
  const words = text.split(' '); const lines: string[] = []; let cur = '';
  for (const wd of words) { const t = cur ? cur + ' ' + wd : wd; if (ctx.measureText(t).width > 420 && cur) { lines.push(cur); cur = wd; } else cur = t; }
  if (cur) lines.push(cur);
  const shown = lines.slice(0, 3);
  const w = Math.min(460, Math.max(...shown.map((l) => ctx.measureText(l).width))) + 44;
  const h = shown.length * 46 + 40;
  c.width = w; c.height = h + 16;
  ctx.font = font;
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath(); ctx.roundRect(2, 2, w - 4, h - 4, 22); ctx.fill();
  ctx.beginPath(); ctx.moveTo(w / 2 - 14, h - 4); ctx.lineTo(w / 2, h + 14); ctx.lineTo(w / 2 + 14, h - 4); ctx.fill();
  ctx.fillStyle = '#2a1e3a'; ctx.textBaseline = 'top'; ctx.textAlign = 'center';
  shown.forEach((l, i) => ctx.fillText(l, w / 2, 22 + i * 46));
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
  const k = 0.0065;
  s.scale.set(c.width * k, c.height * k, 1);
  s.center.set(0.5, 0);
  s.renderOrder = 11;
  return s;
}

/** A unit at normal size: how tall it is (feet to the top of its head or hat), and how far its head (with what it
 *  wears) reaches toward a camera while it turns. Used to frame a camera exactly on a normal unit. */
export function bodyFrame(av: Avatar) {
  const sc = av.root.scale.y || 1;
  av.root.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(av.head), ry = av.root.position.y;
  const half = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2 / sc;
  return { top: (b.max.y - ry) / sc, r: half * Math.SQRT2 };
}
/** Camera distance and aim height that fit a normal unit's whole body exactly in a view of this vertical half-angle. */
export function fitBody(f: { top: number; r: number }, tanHalf: number) {
  return { y: f.top / 2, d: f.r + (f.top / 2) / tanHalf };
}

/** An item made of many little blocks that never move apart: blocks that look the same (same color, glow and
 *  shine) are joined into one shape, so a unit with a crown and a sword costs a few draws, not dozens. It looks
 *  exactly the same. See-through blocks are left as they are (they're drawn in order). */
function mergeParts(g: THREE.Group) {
  g.updateMatrixWorld(true);
  const inv = g.matrixWorld.clone().invert(), groups = new Map<string, { m: THREE.Material; geos: THREE.BufferGeometry[]; meshes: THREE.Mesh[] }>();
  g.traverse((o) => {
    const me = o as THREE.Mesh;
    if (!me.isMesh || Array.isArray(me.material) || (me as THREE.InstancedMesh).isInstancedMesh || me.userData.bubble) return;
    const m = me.material as THREE.MeshStandardMaterial;
    if (m.transparent || !me.visible) return;
    const gm = me.geometry;
    const key = [m.type, m.color?.getHexString(), m.emissive?.getHexString(), m.emissiveIntensity, m.metalness, m.roughness, m.map?.uuid, m.side, m.flatShading, me.castShadow, me.renderOrder, Object.keys(gm.attributes).sort().join(','), gm.index ? 1 : 0].join('|');
    const e = groups.get(key) ?? groups.set(key, { m, geos: [], meshes: [] }).get(key)!;
    e.geos.push(gm.clone().applyMatrix4(inv.clone().multiply(me.matrixWorld))); e.meshes.push(me);
  });
  for (const e of groups.values()) {
    if (e.meshes.length < 2) { e.geos[0].dispose(); continue; }
    const merged = mergeGeometries(e.geos); e.geos.forEach((x) => x.dispose());
    if (!merged) continue;
    for (const me of e.meshes) { me.removeFromParent(); me.geometry.dispose(); if (me.material !== e.m) (me.material as THREE.Material).dispose(); }
    const one = new THREE.Mesh(merged, e.m); one.castShadow = e.meshes[0].castShadow; one.renderOrder = e.meshes[0].renderOrder; g.add(one);
  }
}

/** the corners of a Jello item's blocks, in the item's own space, ready to be bent */
function jellyOf(g: THREE.Group, id: string, slot: string): Jelly {
  g.updateMatrix(); g.updateMatrixWorld(true);
  const gInv = g.matrixWorld.clone().invert(), parts: Jelly['parts'] = [], box = new THREE.Box3(), v = new THREE.Vector3();
  g.traverse((o) => {
    const me = o as THREE.Mesh; if (!me.isMesh) return;
    const pos = me.geometry.getAttribute('position') as THREE.BufferAttribute; if (!pos) return;
    const M = gInv.clone().multiply(me.matrixWorld), P = new Float32Array(pos.count * 3);
    for (let k = 0; k < pos.count; k++) { v.fromBufferAttribute(pos, k).applyMatrix4(M); P.set([v.x, v.y, v.z], k * 3); box.expandByPoint(v); }
    parts.push({ pos, base: Float32Array.from(pos.array as Float32Array), P, inv: new THREE.Matrix3().setFromMatrix4(M).invert() });
  });
  const kind = id.includes('wing') ? 'wing' : id.includes('cape') ? 'cape' : 'blob';
  // where it's attached: the point of the item nearest the body part it sits on (a cape: the top edge, at the shoulders)
  const at = new THREE.Vector3().applyMatrix4(g.matrix.clone().invert()); box.clampPoint(at, at);
  if (kind === 'cape') at.y = box.max.y;
  let reach = 0.2; for (const pt of parts) for (let k = 0; k < pt.P.length; k += 3) reach = Math.max(reach, Math.hypot(pt.P[k] - at.x, pt.P[k + 1] - at.y, pt.P[k + 2] - at.z));
  const c = box.getCenter(new THREE.Vector3()), o = new THREE.Vector3().applyMatrix4(g.matrix.clone().invert());
  let nx = o.x - c.x, nz = o.z - c.z; const nl = Math.hypot(nx, nz); if (nl > 0.15) { nx /= nl; nz /= nl; } else { nx = 0; nz = 0; }
  // bigger items (a backpack) flop more and slower than small ones (a mustache)
  const f = Math.max(0.45, Math.min(1.8, reach / 0.4));
  const hb: Jelly['hb'] = slot === 'head' || slot === 'face' ? [o.x, o.y + 0.44, o.z, 0.43] : undefined;
  return { g, nx, nz, kind, K: 55 / f, D: 3.2 / Math.sqrt(f), G: 1.5 * Math.sqrt(f), hb, H: Math.max(0.2, box.max.y - box.min.y), sw: 0, sv: 0, sl: 0, slv: 0, tw: 0, twv: 0, still: false, ox: 0, oz: 0, oy: 0, vx: 0, vz: 0, vy: 0, ph: Math.random() * 6, e: 0, ax: at.x, ay: at.y, az: at.z, cx: c.x, cz: c.z, reach, parts };
}

export class Avatar {
  root = new THREE.Group();
  inner = new THREE.Group();
  canvas = document.createElement('canvas');
  texture: THREE.CanvasTexture;
  material: THREE.MeshLambertMaterial;
  head = new THREE.Group(); body = new THREE.Group();
  armL = new THREE.Group(); armR = new THREE.Group();
  legL = new THREE.Group(); legR = new THREE.Group();
  meshes: THREE.Mesh[] = [];
  /** The body parts in skin order (head, body, arm 1, arm 2, leg 1, leg 2), for the skin editor. */
  parts: THREE.Group[] = [];
  label?: THREE.Sprite;
  bubble?: THREE.Sprite; bubbleT = 0;
  phase = 0; t = Math.random() * 10;
  emote: Emote | null = null; emoteT = 0; emoteAge = 0;
  squash = 0; wasGrounded = true;
  shadow: THREE.Mesh;
  private accs: { a: Accessory; g: THREE.Group }[] = [];
  accIds: string[] = [];
  /** Jello accessories: each sits in a pivot that a little spring tilts and squashes as you move (cheap: a few sums a frame) */
  private jelly: Jelly[] = [];
  /** halos: they hang in the air above your head, so they bob and drift and lag behind when you move */
  private floaty: { g: THREE.Group; x: number; y: number; z: number; vx: number; vy: number; vz: number; bx: number; by: number; bz: number; ph: number }[] = [];
  private lp = new THREE.Vector3(); private lv = new THREE.Vector3(); private lpOk = false; private lyaw = 0;
  /** Reflective accessories: their metal materials */
  private shinyMats: THREE.MeshStandardMaterial[] = [];
  /** what Reflective items mirror: in the lobby, a picture of the real world around you (see main.ts); elsewhere a painted sky */
  private env: THREE.Texture | null = null;
  setEnv(t: THREE.Texture | null) { this.env = t; for (const m of this.shinyMats) if (t) { m.envMap = t; m.needsUpdate = true; } }
  get hasShiny() { return this.shinyMats.length > 0; }
  /** the biggest Reflective item: where it is (its middle, in the item's own space), its slot, its size and how wide
   *  and flat it is (they shape the light it throws on the floor) */
  shinyMain: { g: THREE.Group; slot: string; mid: THREE.Vector3; size: number; wide: number } | null = null;
  /** the Reflective items' average color (the light they throw around), or null */
  shinyColor() {
    if (!this.shinyMats.length) return null;
    const c = new THREE.Color(0, 0, 0); for (const m of this.shinyMats) c.add(m.color);
    return c.multiplyScalar(1 / this.shinyMats.length);
  }

  constructor(skin: Skin, name?: string, nameColor?: string) {
    this.canvas.width = ATLAS_W; this.canvas.height = ATLAS_H;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.magFilter = THREE.NearestFilter;
    this.texture.minFilter = THREE.NearestFilter;
    this.texture.generateMipmaps = false;
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.material = new THREE.MeshLambertMaterial({ map: this.texture });
    this.setSkin(skin);

    const add = (grp: THREE.Group, geo: THREE.BufferGeometry, y: number) => {
      const m = new THREE.Mesh(geo, this.material);
      m.position.y = y; m.castShadow = true;
      grp.add(m); this.meshes.push(m);
    };
    // dims: chunky chibi proportions, feet at y=0. Every part uses the same pixel size (PX).
    // outer sides per part [+x, -x, +y, -y, +z, -z]: false = touches another part (stays sharp)
    const T = true, F = false;
    this.legL.position.set(-0.18, 0.72, 0); add(this.legL, partGeo(4, [F, T, F, T, T, T]), -0.36);
    this.legR.position.set(0.18, 0.72, 0); add(this.legR, partGeo(5, [T, F, F, T, T, T]), -0.36);
    this.body.position.set(0, 0.72, 0); add(this.body, partGeo(1, [T, T, F, F, T, T]), 0.4);
    this.armL.position.set(-0.52, 1.46, 0); add(this.armL, partGeo(2, [T, T, T, T, T, T]), -0.32);
    this.armR.position.set(0.52, 1.46, 0); add(this.armR, partGeo(3, [T, T, T, T, T, T]), -0.32);
    this.head.position.set(0, 0.8, 0); add(this.head, partGeo(0, [T, T, T, T, T, T]), 0.44);
    this.body.add(this.head);
    this.armL.position.y -= 0.72; this.armR.position.y -= 0.72;
    this.body.add(this.armL, this.armR);
    this.parts = [this.head, this.body, this.armL, this.armR, this.legL, this.legR];
    // units are right-handed: the arm on the model's own right side (the one at -x, as the model faces +z) is armR, the
    // weapon arm every animation swings. Arm side-swings (rotation.z) are mirrored for it, see mz().
    [this.armL, this.armR] = [this.armR, this.armL];
    this.inner.add(this.legL, this.legR, this.body);
    this.root.add(this.inner);

    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.5, 20),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false }),
    );
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.position.y = 0.02;
    this.root.add(this.shadow);

    if (name) this.setName(name, nameColor);
  }

  setSkin(s: Skin) {
    paintAtlas(this.canvas.getContext('2d')!, s);
    this.texture.needsUpdate = true;
  }

  setAccessories(ids: string[]) {
    for (const { g } of this.accs) { g.removeFromParent(); g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); if (!m.userData.bubble) (m.material as THREE.Material).dispose(); } }); } // (the bubbles all share one look)
    this.accs = []; this.accIds = []; this.jelly = []; this.floaty = []; this.shinyMats = []; this.shinyMain = null;
    for (const id of ids) {
      const a = ACC_BY_ID.get(id); if (!a) continue;
      const g = a.build();
      if (!a.animate && a.variant !== 'jello') mergeParts(g);
      if (a.slot === 'handR' || a.slot === 'handL') { g.position.x *= -1; g.scale.x *= -1; } // the arms swapped sides (right-handed units): mirror the held item so its outer side stays outside
      const parent = a.slot === 'back' ? this.body : a.slot === 'handR' ? this.armR : a.slot === 'handL' ? this.armL : this.head;
      parent.add(g);
      if (a.variant === 'jello') this.jelly.push(jellyOf(g, a.base ?? a.id, a.slot));
      if ((a.base ?? a.id).endsWith('halo')) this.floaty.push({ g, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, bx: g.position.x, by: g.position.y, bz: g.position.z, ph: Math.random() * 9 });
      if (a.variant === 'shiny') {
        g.updateMatrixWorld(true); const box = new THREE.Box3(); g.traverse((o) => { const me = o as THREE.Mesh; if (me.isMesh) { me.geometry.computeBoundingBox(); box.union(me.geometry.boundingBox!.clone().applyMatrix4(new THREE.Matrix4().copy(g.matrixWorld).invert().multiply(me.matrixWorld))); } });
        const sz = box.getSize(new THREE.Vector3()), size = sz.length();
        if (!this.shinyMain || size > this.shinyMain.size) this.shinyMain = { g, slot: a.slot, mid: box.getCenter(new THREE.Vector3()), size, wide: Math.max(sz.x, sz.z) / Math.max(0.05, Math.min(sz.x, sz.y, sz.z) + Math.max(sz.x, sz.z)) };
      }
      if (a.variant === 'shiny') g.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial; if ((o as THREE.Mesh).isMesh && m?.isMeshStandardMaterial) { this.shinyMats.push(m); if (this.env) m.envMap = this.env; } });
      this.accs.push({ a, g }); this.accIds.push(id);
    }
  }

  /** Jello physics: nothing moves on its own. When you speed up, stop, turn, jump or land, a Jello item leans the
   *  other way, squashes and wobbles back on its own springs until it settles, like real jello. Wings swing open and
   *  flap back as you move; a cape swings out behind you as you run and falls back (swinging past a little) when you
   *  stop. They turn on a hinge where they're attached, so they bend instead of stretching, and never into your body.
   *  Once it has all settled nothing is redrawn (no work at all while you stand still). */
  private wobble(dt: number) {
    if (dt <= 0) return;
    const p = this.root.position, st = Math.min(dt, 1 / 30), idt = 1 / Math.max(dt, 1 / 120);
    const vx = (p.x - this.lp.x) * idt, vy = (p.y - this.lp.y) * idt, vz = (p.z - this.lp.z) * idt;
    let ax = 0, ay = 0, az = 0;
    if (this.lpOk) { const c = (x: number) => Math.max(-60, Math.min(60, x)); ax = c((vx - this.lv.x) * idt); ay = c((vy - this.lv.y) * idt); az = c((vz - this.lv.z) * idt); }
    const had = this.lpOk, moved = this.lpOk ? Math.min(1, Math.hypot(vx, vz) / 5) : 0; // how fast you're going (0 standing, 1 running)
    this.lp.copy(p); this.lv.set(vx, vy, vz); this.lpOk = true;
    // into the avatar's own left/right and front/back, plus the walking bounce
    const ry = this.root.rotation.y + this.inner.rotation.y, c = Math.cos(ry), sn = Math.sin(ry);
    const lx = ax * c - az * sn, lz = ax * sn + az * c, ly = ay;
    // how fast you're turning (a cape lags behind and twists when you turn)
    let wy = 0; if (had) { const dy = ry - this.lyaw; wy = Math.max(-10, Math.min(10, Math.atan2(Math.sin(dy), Math.cos(dy)) * idt)); }
    this.lyaw = ry;
    // halos: a loose spring (they float), pushed the other way when you speed up, stop, turn, jump or land, plus
    // a slow drift around on their own, and they tilt as they swing
    for (const h of this.floaty) {
      h.vx += (-9 * h.x - 1.4 * h.vx - lx * 3.2) * st; h.x = Math.max(-0.35, Math.min(0.35, h.x + h.vx * st));
      h.vz += (-9 * h.z - 1.4 * h.vz - lz * 3.2) * st; h.z = Math.max(-0.35, Math.min(0.35, h.z + h.vz * st));
      h.vy += (-12 * h.y - 1.6 * h.vy - ly * 2.4) * st; h.y = Math.max(-0.2, Math.min(0.3, h.y + h.vy * st));
      const t = this.t + h.ph, dx = Math.sin(t * 1.3) * 0.05 + Math.sin(t * 0.47) * 0.03, dz = Math.cos(t * 1.1) * 0.05, dy = Math.sin(t * 2.1) * 0.05;
      h.g.position.set(h.bx + h.x + dx, h.by + h.y + dy, h.bz + h.z + dz);
      h.g.rotation.z = -(h.x + dx) * 0.9; h.g.rotation.x = (h.z + dz) * 0.9;
    }
    const d = new THREE.Vector3();
    for (const j of this.jelly) {
      const K = j.K, D = j.D, G = j.G;
      j.vx += (-K * j.ox - D * j.vx - lx * G) * st; j.ox = Math.max(-0.5, Math.min(0.5, j.ox + j.vx * st));
      j.vz += (-K * j.oz - D * j.vz - lz * G) * st; j.oz = Math.max(-0.5, Math.min(0.5, j.oz + j.vz * st));
      j.vy += (-K * j.oy - D * j.vy - ly * 0.8) * st; j.oy = Math.max(-0.35, Math.min(0.35, j.oy + j.vy * st));
      // the second spring: a cape swings out to an angle that grows with your speed (and pulls up when you brake);
      // wings open a little as you go and get flicked by jumps, landings and stops
      if (j.kind === 'cape') {
        const want = moved * 0.55 + Math.max(0, -j.oz) * 0.35; j.sv += (-14 * (j.sw - want) - 3.2 * j.sv) * st; j.sw = Math.max(-0.15, Math.min(0.75, j.sw + j.sv * st));
        // it swings side to side when you speed up sideways or curve around, and twists the other way when you turn
        j.slv += (-16 * j.sl - 2.6 * j.slv - lx * 0.12) * st; j.sl = Math.max(-0.6, Math.min(0.6, j.sl + j.slv * st));
        j.twv += (-12 * j.tw - 2.4 * j.twv - wy * 0.9) * st; j.tw = Math.max(-0.6, Math.min(0.6, j.tw + j.twv * st));
      }
      else if (j.kind === 'wing') { const want = moved * 0.35; j.sv += (-40 * (j.sw - want) - 3 * j.sv - ly * 1.2 + Math.abs(lz) * 0.5) * st; j.sw = Math.max(-0.25, Math.min(0.6, j.sw + j.sv * st)); }
      const calm = Math.abs(j.ox) + Math.abs(j.oz) + Math.abs(j.oy) + Math.abs(j.vx) + Math.abs(j.vz) + Math.abs(j.vy) + Math.abs(j.sv) + (j.kind === 'blob' ? 0 : Math.abs(j.sw)) + Math.abs(j.sl) + Math.abs(j.slv) + Math.abs(j.tw) + Math.abs(j.twv) < 0.002;
      if (calm && j.still) continue; // settled and already drawn that way
      j.still = calm;
      const R = j.reach, sq = j.oy, bx = j.ox * R * 0.4, bz = j.oz * R * 0.4, awx = -j.nx, awz = -j.nz; // (aw: away from the body)
      for (const pt of j.parts) {
        const P = pt.P, B = pt.base, arr = pt.pos.array as Float32Array, m = pt.inv.elements;
        for (let k = 0; k < P.length; k += 3) {
          const px = P[k], py = P[k + 1], pz = P[k + 2];
          if (j.kind === 'cape') {
            // hinged at the shoulders: each point turns about the top edge (more toward the bottom, so it curves)
            const down = Math.max(0, j.ay - py), w = Math.min(1, down / j.H), th = j.sw * (0.65 + 0.35 * w), out = down * Math.sin(th);
            const sa = j.sl * (0.6 + 0.4 * w), side = down * Math.sin(sa);
            d.set(awx * out + bx * w * w + side, down * (1 - Math.cos(th)) + down * (1 - Math.cos(sa)), awz * out + bz * w * w);
            if (j.tw) { // twist about the line down from where it's held (the bottom twists most)
              const tt = j.tw * w, qx = px + d.x - j.ax, qz = pz + d.z - j.az, s1 = Math.sin(tt), c1 = Math.cos(tt) - 1;
              d.x += qz * s1 + qx * c1; d.z += -qx * s1 + qz * c1;
            }
          } else {
            const w = Math.min(1, Math.hypot(px - j.ax, py - j.ay, pz - j.az) / R), w2 = w * w;
            const rx = px - j.cx, rz = pz - j.cz;
            d.set(bx * w2 - rx * sq * 0.4 * w, (py - j.ay) * sq * 0.45 * w, bz * w2 - rz * sq * 0.4 * w);
            if (j.kind === 'wing') {
              // each wing turns about where it meets your back: swings back and in a little (it doesn't get longer)
              const side = px - j.ax, a = Math.abs(side), out = a * Math.sin(j.sw);
              d.x += -Math.sign(side) * a * (1 - Math.cos(j.sw)); d.x += awx * out; d.z += awz * out;
            }
          }
          const inw = d.x * j.nx + d.z * j.nz; if (inw > 0) { d.x -= inw * j.nx; d.z -= inw * j.nz; } // never toward the body
          if (j.hb) { // never into the head (headphones, crowns, glasses, mustaches...): no moving in through the side it's on
            const [hx, hy, hz, hh] = j.hb, rx = px - hx, ry = py - hy, rz = pz - hz, ex = Math.abs(rx) - hh, ey = ry - hh, ez = Math.abs(rz) - hh;
            if (Math.max(ex, ey, ez) > -0.06) {
              if (ex >= ey && ex >= ez) { if (d.x * Math.sign(rx) < 0) d.x = 0; }
              else if (ey >= ez) { if (d.y < 0) d.y = 0; }
              else if (d.z * Math.sign(rz) < 0) d.z = 0;
            }
          }
          arr[k] = B[k] + m[0] * d.x + m[3] * d.y + m[6] * d.z;
          arr[k + 1] = B[k + 1] + m[1] * d.x + m[4] * d.y + m[7] * d.z;
          arr[k + 2] = B[k + 2] + m[2] * d.x + m[5] * d.y + m[8] * d.z;
        }
        pt.pos.needsUpdate = true;
      }
    }
  }

  /** The weapon/shield held in a hand, if any (battle animations turn its wrist). */
  held(slot: 'handR' | 'handL') { return this.accs.find((x) => x.a.slot === slot)?.g; }

  private nameText = ''; private nameColor?: string;
  /** Redraw the name tag (e.g. once the pixel font has loaded). */
  refreshName() { if (this.nameText) this.setName(this.nameText, this.nameColor); }
  setName(name: string, color?: string) {
    this.nameText = name; this.nameColor = color;
    if (this.label) { this.root.remove(this.label); this.label.material.map?.dispose(); this.label.material.dispose(); }
    this.label = makeLabel(name, color);
    this.label.position.y = 2.75;
    this.root.add(this.label);
  }

  say(text: string) {
    if (this.bubble) { this.root.remove(this.bubble); this.bubble.material.map?.dispose(); this.bubble.material.dispose(); }
    this.bubble = makeBubble(text);
    this.bubble.position.y = 2.95;
    this.root.add(this.bubble);
    this.bubbleT = 5;
  }

  /** The Shell Dance (idle_dance) keeps going until you move or do another emote, so its boss music can play out and loop. */
  playEmote(e: Emote) { this.emote = e; this.emoteAge = 0; this.emoteT = e === 'idle_dance' ? Infinity : e === 'dance' ? 4 : e.startsWith('idle_') ? 5 : 2.6; }
  private leaning = false;
  private unitWas = false;

  /** speed: 0..1 normalized, grounded, vy vertical velocity, groundY: world y of ground beneath */
  update(dt: number, speed: number, grounded: boolean, vy: number) {
    this.t += dt;
    for (const { a, g } of this.accs) a.animate?.(g, this.t);
    if (this.jelly.length || this.floaty.length) this.wobble(dt);
    if (speed > 0.15 || !grounded) this.emote = null;
    if (this.emote) { this.emoteT -= dt; this.emoteAge += dt; if (this.emoteT <= 0) this.emote = null; }

    if (grounded && !this.wasGrounded) this.squash = 1;
    this.wasGrounded = grounded;
    this.squash = Math.max(0, this.squash - dt * 5);

    this.phase += dt * (4 + speed * 8) * (speed > 0.05 ? 1 : 0);
    const s = Math.sin(this.phase);
    let unit: Pose | null = null;
    let aLx = 0, aRx = 0, aLz = 0, aRz = 0, lLx = 0, lRx = 0, bodyY = 0, bodyRy = 0, headRy = 0, headRx = 0, bodyRz = 0, bodyRx = 0;

    if (!grounded) {
      const up = THREE.MathUtils.clamp(vy / 8, -1, 1);
      // arms freeze in whatever position they were in when you left the ground
      aLx = this.armL.rotation.x; aRx = this.armR.rotation.x; aLz = -this.armL.rotation.z; aRz = -this.armR.rotation.z;
      lLx = -0.6; lRx = 0.25; headRx = -up * 0.15;
    } else if (speed > 0.05) {
      lLx = s * 0.85 * speed; lRx = -lLx;
      aLx = -s * 0.9 * speed; aRx = -aLx;
      bodyY = Math.abs(Math.cos(this.phase)) * 0.09 * speed;
      bodyRy = s * 0.08 * speed;
      headRx = 0.05 * speed;
    } else if (this.emote) {
      const et = this.t * 1;
      if (this.emote.startsWith('idle_')) { // a unit's own idle animation (won from a boss): exactly as in battles
        const wR = this.held('handR'), wL = this.held('handL');
        unit = emotePose(this.emote.slice(5) as Idle, this.t, (wR?.userData.rest as number) ?? 0, (wL?.userData.rest as number) ?? 0, this.emoteAge);
        aRx = unit.aRx; aRz = unit.aRz; aLx = unit.aLx; aLz = unit.aLz; bodyRz = unit.tilt; headRx = unit.headX; bodyRx = unit.lean;
        // what a unit standing in a battle also does on top of its stance: breathes and looks around
        bodyY = Math.sin(this.t * 2.2) * 0.015; headRy = Math.sin(this.t * 0.6) * 0.18;
      } else if (this.emote === 'wave') {
        aRz = 2.7 + Math.sin(et * 14) * 0.35; aRx = 0; headRy = Math.sin(et * 2) * 0.2;
      } else if (this.emote === 'cheer') {
        const b = Math.abs(Math.sin(et * 8));
        aLz = -2.6 - b * 0.3; aRz = -aLz; bodyY = b * 0.25; headRx = -0.25;
      } else if (this.emote === 'clap') {
        const c = Math.sin(et * 18);
        aLx = -1.3; aRx = -1.3; aLz = 0.35 + c * 0.25; aRz = -0.35 - c * 0.25; headRx = 0.1;
      } else {
        const d = Math.sin(et * 7);
        bodyRy = d * 0.45; bodyRz = d * 0.1; bodyY = Math.abs(Math.cos(et * 7)) * 0.12;
        aLz = -1.4 - d * 1.0; aRz = 1.4 - d * 1.0; aLx = -0.4; aRx = -0.4;
        lLx = d * 0.4; lRx = -d * 0.4; headRy = -d * 0.3;
      }
    } else {
      const b = Math.sin(this.t * 2.2);
      // standing: arms hang straight down and stay still
      bodyY = b * 0.015;
      headRy = Math.sin(this.t * 0.6) * 0.18; headRx = Math.sin(this.t * 0.9) * 0.04;
    }

    const k = 16;
    this.armL.rotation.x = damp(this.armL.rotation.x, aLx, k, dt);
    this.armR.rotation.x = damp(this.armR.rotation.x, aRx, k, dt);
    this.armL.rotation.z = damp(this.armL.rotation.z, -aLz, k, dt);
    this.armR.rotation.z = damp(this.armR.rotation.z, -aRz, k, dt);
    this.legL.rotation.x = damp(this.legL.rotation.x, lLx, k, dt);
    this.legR.rotation.x = damp(this.legR.rotation.x, lRx, k, dt);
    this.body.position.y = damp(this.body.position.y, 0.72 + bodyY, k, dt);
    this.body.rotation.y = damp(this.body.rotation.y, bodyRy, 10, dt);
    this.body.rotation.z = damp(this.body.rotation.z, bodyRz, 10, dt);
    // leaning forward only for unit emotes (battles pose the body themselves)
    if (bodyRx || this.leaning) { this.body.rotation.x = damp(this.body.rotation.x, bodyRx, 10, dt); this.leaning = !!bodyRx || Math.abs(this.body.rotation.x) > 0.002; }
    this.head.rotation.y = damp(this.head.rotation.y, headRy, 8, dt);
    this.head.rotation.x = damp(this.head.rotation.x, headRx, 8, dt);

    // unit emotes: the battle stance is set exactly (battles pose units without smoothing), after a quick blend in;
    // the whole unit lifts, legs and all, like in battles
    if (unit) {
      const w = Math.min(1, this.emoteAge / 0.2), mixTo = (o: THREE.Object3D, ax: 'x' | 'z', v: number) => { o.rotation[ax] += (v - o.rotation[ax]) * w; };
      mixTo(this.armR, 'x', unit.aRx); mixTo(this.armR, 'z', -unit.aRz); mixTo(this.armL, 'x', unit.aLx); mixTo(this.armL, 'z', -unit.aLz);
      mixTo(this.body, 'x', unit.lean); mixTo(this.body, 'z', unit.tilt); mixTo(this.head, 'x', unit.headX);
      this.inner.position.y += (unit.lift - this.inner.position.y) * w;
      const hR = this.held('handR'), hL = this.held('handL');
      if (hR) hR.rotation.x = unit.wR; if (hL) hL.rotation.x = unit.wL;
    } else if (this.unitWas) { // back to normal after a unit emote
      this.inner.position.y = damp(this.inner.position.y, 0, k, dt);
      for (const h of [this.held('handR'), this.held('handL')]) if (h) h.rotation.x = (h.userData.rest as number) ?? 0;
      if (this.inner.position.y < 0.0005) { this.inner.position.y = 0; this.unitWas = false; }
    }
    if (unit) this.unitWas = true;

    const sq = Math.sin(this.squash * Math.PI) * 0.18;
    this.inner.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.6);

    if (this.bubble) {
      this.bubbleT -= dt;
      const a = Math.min(1, this.bubbleT * 2);
      this.bubble.material.opacity = a;
      const pop = Math.min(1, (5 - this.bubbleT) * 6);
      this.bubble.scale.multiplyScalar(1); // keep
      this.bubble.position.y = 2.95 + (1 - pop) * -0.3;
      if (this.bubbleT <= 0) { this.root.remove(this.bubble); this.bubble.material.map?.dispose(); this.bubble.material.dispose(); this.bubble = undefined; }
    }
  }

  dispose() {
    this.root.removeFromParent();
    this.meshes.forEach((m) => m.geometry.dispose());
    this.material.dispose(); this.texture.dispose();
    this.label?.material.map?.dispose();
    this.bubble?.material.map?.dispose();
  }
}
