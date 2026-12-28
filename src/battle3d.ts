import { addDecor } from './decor';
// 3D battle stage for RPG mode: the two teams stand facing each other in a place that
// matches the level on the map (meadow, farm, goblin camp, bridge, spooky woods).
import { idlePose, attackPose, STRIKE } from './idle';
import { mysticShellMesh } from './items';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Avatar } from './avatar';
import type { Skin } from './skin';
import { lightBoost, onBrightness } from './brightness';
import type { SfxName } from './audio';
import type { AttackStyle, Move, Rig } from './units';
import { BONES_PER_HIT } from './rpgmap';

export type HitKind = 'hit' | 'miss' | 'crit' | 'block';

// ---- poses ----
// Arm x: 0 = hanging, -1.57 = pointing forward, -3 = straight up. Arm z: + swings the right arm out / left arm in.
// wR/wL turn the wrist of whatever the hand holds. lean tips the body forward, lift raises the whole unit.
/** Battle tempo at 1x (2x is double this): a bit slower than real time so every move is easy to follow. */
const TEMPO = 1;
/** Hit effects (slashes, bites, sparks…) stay this many times longer, so you can see them. */
const FX_LIFE = 3;
const RANGED: AttackStyle[] = ['arrow', 'bolt', 'magic', 'holy'];
const IMPACT_SFX: Record<AttackStyle, SfxName> = { punch: 'punch', slash: 'slash', stab: 'stab', claw: 'claw', bite: 'bite', bone: 'bone', arrow: 'arrow', bolt: 'bolt', magic: 'magic', holy: 'holy' };

// ---- pixel-art particle textures (white, tinted per use) ----
type FxTex = 'spike' | 'arc' | 'claw' | 'teeth' | 'star' | 'ring' | 'spark' | 'orb' | 'bone' | 'streak' | 'plus' | 'shield';
const texCache = new Map<FxTex, THREE.Texture>();
function fxTex(kind: FxTex) {
  let t = texCache.get(kind);
  if (t) return t;
  const N = 32, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d')!;
  const px = (x: number, y: number, a = 1) => { g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(x, y, 1, 1); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const cx = x + 0.5 - 16, cy = y + 0.5 - 16, r = Math.hypot(cx, cy);
    switch (kind) {
      case 'arc': { // crescent swipe, thick in the middle, thin at the tips
        const r2 = Math.hypot(cx - 5, cy + 3);
        if (r < 15 && r2 > 13 && cx > -14) px(x, y, r2 > 15 ? 1 : 0.9);
        break;
      }
      case 'claw': // three parallel diagonal slashes, tapered
        for (const o of [-8, 0, 8]) { const d = Math.abs(cx + cy - o * 1.4) / 1.41, along = (cx - cy) / 1.41; const w = 2.2 * (1 - Math.abs(along) / 15); if (d < w && Math.abs(along) < 14) px(x, y, d < w - 1 ? 1 : 0.9); }
        break;
      case 'teeth': // a row of fangs pointing down, in the top half
        if (y >= 9 && y < 12 && x > 2 && x < 29) px(x, y);
        else if (y >= 12 && y < 18) { const k = ((x - 3) % 6 + 6) % 6, w = 2.5 - (y - 12) * 0.45; if (x > 2 && x < 29 && Math.abs(k - 2.5) < w) px(x, y); }
        break;
      case 'star': { // 4-point burst with diagonal rays
        const a = Math.abs(cx), b = Math.abs(cy);
        if ((a < 2 && b < 15 - a * 4) || (b < 2 && a < 15 - b * 4) || (Math.abs(a - b) < 1.2 && r < 9) || r < 3.5) px(x, y, r < 6 ? 1 : 0.85);
        break;
      }
      case 'spike': { // a long point aimed right, thick at the back
        const w = (16 - cx) / 32 * 7; if (cx > -15 && Math.abs(cy) < w) px(x, y, Math.abs(cy) < w - 1.5 ? 1 : 0.9); break;
      }
      case 'ring': if (r > 12.5 && r < 15.5) px(x, y, r > 14.5 ? 0.9 : 1); break;
      case 'orb': if (r < 15) px(x, y, r < 6 ? 1 : r < 10 ? 0.7 : 0.3); break;
      case 'spark': if (Math.abs(cx) < 9 && Math.abs(cy) < 9) px(x, y); break;
      case 'plus': if ((Math.abs(cx) < 4 && Math.abs(cy) < 12) || (Math.abs(cy) < 4 && Math.abs(cx) < 12)) px(x, y); break;
      case 'streak': if (Math.abs(cy) < 2 && Math.abs(cx) < 15) px(x, y, 1 - Math.abs(cx) / 18); break;
      case 'bone': if ((Math.abs(cy) < 2.5 && Math.abs(cx) < 9) || Math.hypot(Math.abs(cx) - 10, Math.abs(cy) - 3) < 3.5) px(x, y); break;
      case 'shield': { const top = cy < 0 ? 13 : 13 - cy * 0.9; if (Math.abs(cx) < top && cy > -13 && cy < 14) px(x, y, Math.abs(cx) > top - 2.5 || cy < -10.5 ? 1 : 0.35); break; }
    }
  }
  t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(kind, t);
  return t;
}

/** The crops on the farm fields (each field level is one of them). */
export type Crop = 'wheat' | 'beet' | 'potato' | 'bean' | 'mud' | 'cabbage' | 'onion';
const CROPS: Record<Crop, { soil: string; soil2: string; path: string; plant: string; top: string; h: number; w: number; tw: number }> = {
  wheat: { soil: '#b8963e', soil2: '#a08030', path: '#c8a85a', plant: '#e0b84a', top: '#f5d77a', h: 1.3, w: 0.22, tw: 0.3 },
  beet: { soil: '#6a4020', soil2: '#583418', path: '#7a5030', plant: '#3f8f3a', top: '#9a1f52', h: 0.5, w: 0.5, tw: 0.32 },
  potato: { soil: '#7a5230', soil2: '#684428', path: '#8a6240', plant: '#5fa040', top: '#f4f0d8', h: 0.55, w: 0.7, tw: 0.15 },
  bean: { soil: '#6a4a2a', soil2: '#5a3e22', path: '#7a5a3a', plant: '#3f9a3a', top: '#7ad04a', h: 2.2, w: 0.18, tw: 0.4 },
  mud: { soil: '#5a3a22', soil2: '#4a2e1a', path: '#6a4a2e', plant: '#4a2e1a', top: '#3a2414', h: 0, w: 0, tw: 0 },
  cabbage: { soil: '#6a4a2a', soil2: '#5a3e22', path: '#7a5a3a', plant: '#5aa83a', top: '#a8e07a', h: 0.3, w: 0.3, tw: 0.65 },
  onion: { soil: '#7a5a3a', soil2: '#684a2e', path: '#8a6a4a', plant: '#5fb04a', top: '#f0ece0', h: 0.9, w: 0.12, tw: 0.36 },
};
export type Theme = 'boat' | 'bog' | 'stream' | 'meadow' | 'farm' | 'goblin' | 'bridge' | 'woods' | 'forest' | 'church' | 'beach' | 'castle' | 'barn' | 'chapel' | 'tent' | 'rocks' | 'island' | 'riverisle' | 'ship' | 'castlefield';

const mats = new Map<string, THREE.MeshLambertMaterial>();
const mat = (c: string, emissive?: string) => {
  const k = c + (emissive ?? '');
  let m = mats.get(k);
  if (!m) { m = new THREE.MeshLambertMaterial({ color: c, ...(emissive ? { emissive, emissiveIntensity: 0.8 } : {}) }); mats.set(k, m); }
  return m;
};
const geo = new THREE.BoxGeometry(1, 1, 1);
// deterministic random so every visit to a level looks the same
let seed = 1;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

export interface Unit3D { av: Avatar; home: THREE.Vector3; face: number; ring: THREE.Mesh; hit: THREE.Mesh; dead: boolean; rig: Rig; seed: number; /** 1 = normal, 1.4 = a boss */ size: number; /** a boss (set by the RPG): framed as one; a big unit that isn't a boss (a high unit level) isn't */ boss?: boolean;
  /** current attack: `at` = seconds since the strike began (negative while running up) */
  act?: { move: Move; at: number };
  /** a blue circle around its floor circle: bought protection from the battle shop */ guardRing?: THREE.Mesh;
  /** a Crazy Goblin: twitches, wobbles and jitters about */ crazy?: boolean; }

/** "Level 42" floating over a nearby level (a little sign that always faces you) */
function levelSign(id: number) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(20,10,40,.75)'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#fff'; g.font = 'bold 40px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`Level ${id}`, 128, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, fog: false })); sp.scale.set(6, 1.5, 1); return sp;
}

export class BattleStage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
  readonly units: Unit3D[] = [];
  private anims: ((dt: number) => boolean)[] = [];
  private updaters: ((t: number) => void)[] = [];
  private clock = new THREE.Clock();
  /** How effects made right now play: attack hits linger and follow the battle tempo; ability
   *  effects (heal, weaken, rally, blessed) play at their usual length and real-time speed. */
  private fx = { life: 1, rate: 1 / TEMPO };
  private asAttack(f: () => void) { const o = this.fx; this.fx = { life: FX_LIFE, rate: 1 }; try { f(); } finally { this.fx = o; } }
  /** 1 = normal, 2 = everything in the battle happens twice as fast */
  speed = 1;
  private raf = 0;
  onFrame?: () => void;

  private variant = 0;
  /** a farm field level's crop (wheat, beetroot...): the fight happens out in that crop field */
  private crop?: Crop;
  /** what grows in a plain farm's rows, from the level's name (Pumpkin Row: pumpkins...) */
  private rowCrop = '';
  /** a farm level named after its animals (Goat Pen, Cow Pasture...): an open grass pen instead of crop rows */
  private pasture = false;
  /** the level's name (lower case), for scenery that goes with it */
  private lname = '';
  private levelId = 0;
  private groundCol = '#5fb048';
  private extended = false;
  /** church fields: how close to the cemetery or the church (sets the time of day and the layout) */
  private zone: 'dusk' | 'near' | 'mid' | 'far' = 'dusk';
  constructor(private host: HTMLElement, theme: Theme, levelId = 0, crop?: Crop, decorName?: string, zone?: 'dusk' | 'near' | 'mid' | 'far') {
    if (zone) this.zone = zone;
    this.crop = crop; this.lname = (decorName ?? '').toLowerCase();
    this.pasture = /cow|goat|sheep|pig|chicken|coop|goose|duck|horse|\bpen\b|pasture|sty|stable|paddock/i.test(decorName ?? '');
    this.rowCrop = (decorName?.toLowerCase().match(/pumpkin|carrot|turnip|berr|cabbage|lettuce|corn|squash/) ?? [''])[0];
    this.variant = levelId % 3; // some themes look a little different from level to level
    this.levelId = levelId;
    this.renderer = new THREE.WebGLRenderer({ antialias: window.devicePixelRatio < 2 }); // (no edge smoothing on sharp phone screens: cooler, looks the same)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    host.append(this.renderer.domElement);
    this.build(theme);
    // the level's name brings its own props (Cow Pasture: cows, Windmill Rise: a windmill...)
    // a farm already has its own fence: no extra "Fence" prop through the crops and barn
    if (decorName) this.decor(theme, decorName);
    this.resize();
    window.addEventListener('resize', this.resize);
    const loop = () => { this.raf = requestAnimationFrame(loop); this.frame(); };
    loop();
  }

  resize = () => {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // close to the action, a little above and looking down: move back only until every unit
    // (head to feet) fits on screen
    this.camera.updateProjectionMatrix();
    const pts: THREE.Vector3[] = [];
    // framed exactly as before units got their boss/buff sizes: a boss counts as 1.4x, everyone else as 1x
    const fit = (_u: Unit3D) => 1; // everyone framed at normal size: only a unit big enough to go off the screen moves the camera (below)
    for (const u of this.units) for (const y of [0, 3.1 * fit(u)]) for (const dx of [-0.9 * fit(u), 0.9 * fit(u)]) pts.push(new THREE.Vector3(u.home.x + dx, u.home.y + y, u.home.z + (y ? 0 : fit(u)))); // feet include the ring in front
    // a boss bigger than that: back off just enough to see its health bar and the icons stacked above it (~70px)
    const bars = this.units.filter((u) => u.size > 1.2).map((u) => new THREE.Vector3(u.home.x, u.home.y + 2.85 * u.size, u.home.z));
    const barTop = 1 - 34 / Math.max(1, h / 2); // the bar and the skull just above it
    if (!pts.length) pts.push(new THREE.Vector3(-3.6, 0, 0), new THREE.Vector3(3.6, 3, 0));
    const zMid = pts.reduce((a, p) => a + p.z, 0) / pts.length;
    const xs = pts.map((p) => p.x), xMid = (Math.min(...xs) + Math.max(...xs)) / 2;
    // high up and set back from the middle of the fight, looking down at it; it moves in as close as it
    // can while every unit (head to feet) still fits, so small fights get a tighter view than 6 vs 6
    // with a big boss the view first pans up (keeping everyone's feet in), and only backs off if that isn't enough
    const fits = (lift: number, low: number) => {
      this.camera.updateMatrixWorld();
      return pts.every((p) => { const q = p.clone().project(this.camera); return Math.abs(q.x) < 0.92 && q.y < 0.7 && q.y > low; })
        && bars.every((p) => p.clone().project(this.camera).y < barTop) && lift >= 0;
    };
    let L = 0;
    search: for (let d = 3; d < 40; d += 0.2) {
      for (let lift = 0; lift <= (bars.length ? 3 : 0); lift += 0.1) {
        this.camera.position.set(xMid, 1 + d * 0.78 + lift, zMid + d * 0.8);
        this.camera.lookAt(xMid, 0.9 + lift, zMid - 0.4);
        L = lift;
        if (fits(lift, bars.length ? -0.9 : -0.86)) break search;
      }
    }
    // the usual view, as a spot on a half sphere around the middle of the fight (for the player's own camera)
    this.camTarget.set(xMid, 0.9 + L, zMid - 0.4);
    const sp = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.camTarget));
    this.camDef = { theta: sp.theta, phi: sp.phi, r: sp.radius };
    this.placeCam();
    this.camera.updateProjectionMatrix();
  };

  /** The player's own camera (the camera button in a battle): where it sits on a half sphere around the middle of
   *  the fight. null = the usual view, the same one every battle starts with. */
  userCam: { theta: number; phi: number; r: number } | null = null;
  private camTarget = new THREE.Vector3();
  private camDef = { theta: 0, phi: 1, r: 10 };
  private placeCam() {
    const c = this.userCam; if (!c) return;
    this.camera.position.setFromSpherical(new THREE.Spherical(c.r, c.phi, c.theta)).add(this.camTarget);
    this.camera.lookAt(this.camTarget); this.camera.updateMatrixWorld(); this.rectCache = undefined;
  }
  /** turn the camera around the fight (all the way round), up and down (never under the floor), and zoom in/out */
  orbit(dTheta: number, dPhi: number, zoom = 1) {
    const c = this.userCam ?? { ...this.camDef };
    c.theta += dTheta;
    c.r = Math.min(60, Math.max(3, c.r * zoom));
    const minY = this.groundY + 0.4; // stays above the floor: half a sphere
    const maxPhi = Math.acos(Math.min(1, Math.max(-1, (minY - this.camTarget.y) / c.r)));
    c.phi = Math.min(maxPhi, Math.max(0.05, c.phi + dPhi));
    this.userCam = c; this.placeCam();
  }
  /** Your own camera was turned on: the rest of the world around the fight is built (only now, never before: normal
   *  battles stay exactly as light as they were). The place you're in carries on all round: the levels near this one
   *  that are the same kind of place (another bit of the same marsh, the same river, the same farmland...) are each
   *  really built next to it, every one in its own square, with its own named props and its "Level N" sign, so the
   *  water, ground and scenery run on with no edge. Back to the usual view (Reverse), and it's all hidden again. */
  extendWorld(near: { id: number; theme: Theme; name?: string; crop?: Crop; zone?: 'dusk' | 'near' | 'mid' | 'far'; dx: number; dz: number }[], self: { theme: Theme; name?: string; crop?: Crop; zone?: 'dusk' | 'near' | 'mid' | 'far' }) {
    if (this.extended) { this.showWorld(true); return; } this.extended = true;
    const C = 100, H = C / 2, R = 2, grp = new THREE.Group(), was = this.scene.children.length;
    // the 8 squares round this one; the nearest levels of the same kind go in the square on their side of the map
    const cells: { x: number; z: number; n?: (typeof near)[number] }[] = [];
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) if (i || j) cells.push({ x: i * C, z: j * C });
    cells.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)); // the nearest levels go in the squares next to this one
    for (const n of near) {
      const a = Math.atan2(n.dz, n.dx); let best: (typeof cells)[number] | undefined, bd = 9;
      const ring = Math.min(...cells.filter((c) => !c.n).map((c) => Math.max(Math.abs(c.x), Math.abs(c.z))));
      for (const c of cells) { if (c.n || Math.max(Math.abs(c.x), Math.abs(c.z)) !== ring) continue; let d = Math.abs(Math.atan2(c.z, c.x) - a); d = Math.min(d, Math.PI * 2 - d); if (d < bd) { bd = d; best = c; } }
      if (best) best.n = n;
    }
    this.renderer.localClippingEnabled = true;
    const cut = (x: number, z: number) => ([[1, 0, 0, H - x], [-1, 0, 0, H + x], [0, 0, 1, H - z], [0, 0, -1, H + z]] as const).map(([a, b2, c, d]) => new THREE.Plane(new THREE.Vector3(a, b2, c), d));
    const same = new Map<string, THREE.Material>();
    const keep = { variant: this.variant, levelId: this.levelId, lname: this.lname, crop: this.crop, rowCrop: this.rowCrop, pasture: this.pasture, zone: this.zone, groundY: this.groundY, groundCol: this.groundCol, offBright: this.offBright, bg: this.scene.background, fog: this.scene.fog, seed };
    for (const c of cells) {
      const n = c.n ?? { id: -1, ...self }, before = this.scene.children.length;
      this.variant = Math.abs(n.id) % 3; this.levelId = n.id; this.lname = (n.name ?? '').toLowerCase(); this.crop = n.crop; this.zone = n.zone ?? 'dusk';
      this.pasture = /cow|goat|sheep|pig|chicken|coop|goose|duck|horse|\bpen\b|pasture|sty|stable|paddock/i.test(n.name ?? '');
      this.rowCrop = (n.name?.toLowerCase().match(/pumpkin|carrot|turnip|berr|cabbage|lettuce|corn|squash/) ?? [''])[0];
      this.seedBump = 7 + (n.id > 0 ? n.id * 13 : Math.round((c.x + 3 * c.z) / 40) + 50); // (not the very same trees and stones as here)
      this.build(n.theme);
      if (n.name) this.decor(n.theme, n.name);
      this.offBright?.(); // (its own lights go: this fight's light falls on it)
      const place = new THREE.Group(); place.position.set(c.x, 0, c.z);
      for (const o of this.scene.children.slice(before)) { if ((o as THREE.Light).isLight) { o.removeFromParent(); continue; } place.add(o); }
      this.scene.add(place);
      this.trimTo(place, c.x, c.z, H, cut(c.x, c.z), same);
      if (c.n) { const sign = levelSign(c.n.id); sign.position.set(c.x, 10, c.z); this.scene.add(sign); }
    }
    this.seedBump = 0;
    Object.assign(this, { variant: keep.variant, levelId: keep.levelId, lname: keep.lname, crop: keep.crop, rowCrop: keep.rowCrop, pasture: keep.pasture, zone: keep.zone, groundY: keep.groundY, groundCol: keep.groundCol, offBright: keep.offBright });
    this.scene.background = keep.bg; this.scene.fog = keep.fog; seed = keep.seed;
    // join the new still scenery into a few shapes (like the rest), so it costs little to draw; what moves (windmill
    // sails, water...) is found by playing the animations and left as it is
    const fresh: THREE.Mesh[] = [];
    for (const top of this.scene.children.slice(was)) top.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !Array.isArray(m.material) && !(m.material as THREE.Material).transparent && !(m as THREE.InstancedMesh).isInstancedMesh) fresh.push(m); });
    const snap = () => { this.scene.updateMatrixWorld(true); return fresh.map((m) => m.matrixWorld.elements.join(',') + (m.visible ? 1 : 0)); };
    const s1 = snap(); for (const f of this.updaters) f(2.3); const s2 = snap(); for (const f of this.updaters) f(5.1); const s3 = snap();
    const groups = new Map<string, THREE.BufferGeometry[]>(), mats = new Map<string, THREE.Material>();
    fresh.forEach((m, i) => {
      if (s1[i] !== s2[i] || s1[i] !== s3[i]) return;
      const mm = m.material as THREE.Material, key = mm.uuid + '|' + Object.keys(m.geometry.attributes).sort().join(',') + '|' + (m.geometry.index ? 1 : 0);
      (groups.get(key) ?? groups.set(key, []).get(key)!).push(m.geometry.clone().applyMatrix4(m.matrixWorld)); mats.set(key, mm); m.removeFromParent();
    });
    for (const [key, geos] of groups) { const g = geos.length > 1 ? mergeGeometries(geos) : geos[0]; if (geos.length > 1) geos.forEach((x) => x.dispose()); if (g) { const mesh = new THREE.Mesh(g, mats.get(key)!); mesh.matrixAutoUpdate = false; grp.add(mesh); } }
    for (const o of this.scene.children.slice(was)) grp.add(o);
    // past the last squares the land fades into the haze all the way to the horizon (no edge to see)
    if (this.scene.fog instanceof THREE.Fog) {
      const sh = new THREE.Shape([new THREE.Vector2(-2000, -2000), new THREE.Vector2(2000, -2000), new THREE.Vector2(2000, 2000), new THREE.Vector2(-2000, 2000)]);
      sh.holes.push(new THREE.Path([new THREE.Vector2(-250, -250), new THREE.Vector2(-250, 250), new THREE.Vector2(250, 250), new THREE.Vector2(250, -250)]));
      const haze = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: this.scene.fog.color })); haze.rotation.x = -Math.PI / 2; haze.position.y = -0.3; grp.add(haze);
    }
    this.scene.add(grp); this.world = grp; this.scene.updateMatrixWorld(true);
    this.homeCut = cut(0, 0);
    this.fog0 = this.scene.fog instanceof THREE.Fog ? [this.scene.fog.near, this.scene.fog.far] : undefined;
    this.showWorld(true);
  }
  /** Cut a built level down to its square: what's outside goes, ground, water and long banks are cut to the square's
   *  edges (so every square is the same kind of thing as the rest, and the lot can be joined into a few shapes),
   *  and the same-looking materials are shared. Anything that can't be cut that way is clipped by its material. */
  private trimTo(place: THREE.Object3D, cx: number, cz: number, H: number, planes: THREE.Plane[], same: Map<string, THREE.Material>) {
    place.updateMatrixWorld(true);
    const box = new THREE.Box3(), list: THREE.Mesh[] = [];
    place.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !Array.isArray(m.material)) list.push(m); });
    for (const m of list) {
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      box.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld);
      const x0 = Math.max(box.min.x, cx - H), x1 = Math.min(box.max.x, cx + H), z0 = Math.max(box.min.z, cz - H), z1 = Math.min(box.max.z, cz + H);
      const mm = m.material as THREE.MeshLambertMaterial;
      if (x0 >= x1 || z0 >= z1) { m.removeFromParent(); continue; } // all outside
      const inside = box.min.x >= cx - H && box.max.x <= cx + H && box.min.z >= cz - H && box.max.z <= cz + H;
      if (!inside) {
        const w = box.max.x - box.min.x, d = box.max.z - box.min.z, local = m.parent === place;
        if (w < H / 2 && d < H / 2) { const mx = (box.min.x + box.max.x) / 2, mz = (box.min.z + box.max.z) / 2; if (Math.abs(mx - cx) > H || Math.abs(mz - cz) > H) { m.removeFromParent(); continue; } }
        else if (local && box.max.y - box.min.y < 0.02 && (m.geometry as THREE.PlaneGeometry).type === 'PlaneGeometry') { m.geometry = new THREE.PlaneGeometry(x1 - x0, z1 - z0); m.rotation.set(-Math.PI / 2, 0, 0); m.scale.set(1, 1, 1); m.position.x = (x0 + x1) / 2 - cx; m.position.z = (z0 + z1) / 2 - cz; }
        else if (local && m.geometry === geo && !m.rotation.x && !m.rotation.y && !m.rotation.z) { m.scale.x = x1 - x0; m.scale.z = z1 - z0; m.position.x = (x0 + x1) / 2 - cx; m.position.z = (z0 + z1) / 2 - cz; }
        else { const k = mm.clone(); k.clippingPlanes = planes; m.material = k; continue; }
      }
      // the same look, the same material (so it all joins up)
      if (!mm.map && !mm.clippingPlanes?.length) {
        const key = [mm.type, mm.color?.getHexString(), mm.emissive?.getHexString(), mm.emissiveIntensity, mm.opacity, mm.transparent, mm.depthWrite, mm.side, mm.fog].join('|');
        const k = same.get(key); if (k) m.material = k; else same.set(key, mm);
      }
    }
  }
  private seedBump = 0;
  private homeCut: THREE.Plane[] = [];
  private homeMats = new Map<THREE.Mesh, THREE.Material>();
  private world?: THREE.Group;
  private fog0?: [number, number];
  /** the wider world on (camera button) or off (back to the usual view): off, the battle looks just as it always did.
   *  On, this level's own scenery is cut to its square too, so it meets the squares round it with no overlap. */
  showWorld(on: boolean) {
    if (!this.world) return;
    this.world.visible = on;
    if (on) {
      const unitParts = new Set<THREE.Object3D>();
      for (const u of this.units) { u.av.root.traverse((o) => unitParts.add(o)); unitParts.add(u.ring); }
      const cl = new Map<THREE.Material, THREE.Material>();
      for (const top of this.scene.children) {
        if (top === this.world) continue;
        top.traverse((o) => {
          const m = o as THREE.Mesh; if (!m.isMesh || Array.isArray(m.material) || unitParts.has(m) || this.homeMats.has(m)) return;
          const mm = m.material as THREE.Material; let k = cl.get(mm); if (!k) { k = mm.clone(); k.clippingPlanes = this.homeCut; cl.set(mm, k); }
          this.homeMats.set(m, mm); m.material = k;
        });
      }
    } else { for (const [m, mm] of this.homeMats) m.material = mm; this.homeMats.clear(); }
    if (this.scene.fog instanceof THREE.Fog && this.fog0) { this.scene.fog.near = on ? Math.max(this.fog0[0], 45) : this.fog0[0]; this.scene.fog.far = on ? 235 : this.fog0[1]; } // (a long, gentle fade into the haze) }
    this.camera.far = on ? 2000 : 200; this.camera.updateProjectionMatrix();
  }
  private decor(theme: Theme, decorName: string) {
    addDecor({ box: (...a) => this.box(...a), add: (o) => this.scene.add(o), upd: (f) => this.updaters.push(f), rnd, tree: (x, z, l, d, sc) => this.tree(x, z, l, d, sc), scene: this.scene }, theme === 'farm' ? (this.rowCrop ? decorName.replace(new RegExp(this.rowCrop + '\\w*', 'i'), '') : decorName).replace(/fence|stile/gi, '') : decorName, theme === 'beach' || theme === 'island' || theme === 'rocks', theme);
  }
  /** back to the usual view */
  resetCam() { this.userCam = null; this.showWorld(false); this.resize(); }

  /** side: -1 = your team (left), 1 = enemies (right); i = slot 0..5 */
  addUnit(skin: Skin, acc: string[], side: -1 | 1, i: number, n: number, rig: Rig = { weapons: [], idle: 'calm', move: 'jab' }, size = 1) {
    const av = new Avatar(skin);
    av.setAccessories(acc);
    // rows of 3 going back; a big Level Editor team (more than 2 rows) packs its rows closer so it still fits
    const row = Math.floor(i / 3), col = i % 3, inRow = Math.min(3, n - row * 3), rows = Math.ceil(n / 3);
    const gap = rows <= 2 ? 3.4 : Math.max(1.5, 6.8 / (rows - 1)), zStep = rows <= 2 ? 1.6 : 0.5;
    const z = (col - (inRow - 1) / 2) * 2.5 - row * zStep + (n > 3 ? 0.4 : 0);
    const home = new THREE.Vector3(side * (2.8 + row * gap + Math.abs(col - (inRow - 1) / 2) * 0.3), this.groundY, z);
    av.root.position.copy(home); av.root.scale.setScalar(size); // bosses (1.4x-2.4x) and buffed units are bigger, circle included
    const face = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    av.root.rotation.y = face;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.9, 32), new THREE.MeshBasicMaterial({ color: '#ffd84a', transparent: true, opacity: 0.95, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(home.x, this.groundY + 0.09, home.z); ring.renderOrder = 2; ring.scale.setScalar(size);
    av.shadow.position.y = 0.07; // flat layers, bottom to top: ground 0, grass patches 0.02, paths/carpet 0.05, shadow 0.07, ring 0.09
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.8, 1.4), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 1.3; av.root.add(hit);
    this.scene.add(av.root, ring);
    const u: Unit3D = { av, home, face, ring, hit, dead: false, rig, seed: Math.random() * 10, size };
    this.units.push(u);
    this.spread();
    this.resize();
    return u;
  }

  /** Takes every unit off the field (the Online RPG enemy builder places them again after each change). */
  clearUnits() {
    for (const u of this.units) { this.scene.remove(u.av.root, u.ring); u.av.dispose(); u.ring.geometry.dispose(); (u.ring.material as THREE.Material).dispose(); u.hit.geometry.dispose(); }
    this.units.length = 0; this.resize();
  }

  /** Lines a front row of 3 up with the back row of 3 behind it: the back row made even around its middle unit (the
   *  same gap on both sides), and each front unit straight in front of the back unit behind it, all in one line. */
  alignRows(front: Unit3D[], back: Unit3D[]) {
    if (front.length !== 3 || back.length !== 3) return;
    const mid = back[1].home, gap = Math.max(Math.abs(back[0].home.z - mid.z), Math.abs(back[2].home.z - mid.z));
    const bx = Math.max(back[0].home.x * Math.sign(mid.x), back[2].home.x * Math.sign(mid.x)) * Math.sign(mid.x);
    back[0].home.z = mid.z - gap; back[2].home.z = mid.z + gap; back[0].home.x = back[2].home.x = bx;
    const fx = front[1].home.x;
    front.forEach((u, i) => { u.home.x = fx; u.home.z = back[i].home.z; });
    this.spread();
  }

  /** Moves units apart so no two circles overlap: the smaller unit makes room for the bigger one (equal sizes share it). */
  private spread() {
    const R = 0.9, GAP = 0.15;
    for (let pass = 0; pass < 30; pass++) {
      let moved = false;
      for (let a = 0; a < this.units.length; a++) for (let b = a + 1; b < this.units.length; b++) {
        const A = this.units[a], B = this.units[b];
        let dx = B.home.x - A.home.x, dz = B.home.z - A.home.z, d = Math.hypot(dx, dz);
        const need = R * (A.size + B.size) + GAP;
        if (d >= need - 1e-3) continue;
        if (d < 1e-4) { dx = 0; dz = 1; d = 1; }
        const push = need - d, nx = dx / d, nz = dz / d;
        const big = Math.abs(A.size - B.size) < 0.05 ? 0.5 : A.size > B.size ? 1 : 0; // share of the push the other one takes
        B.home.x += nx * push * big; B.home.z += nz * push * big;
        A.home.x -= nx * push * (1 - big); A.home.z -= nz * push * (1 - big);
        moved = true;
      }
      if (!moved) break;
    }
    for (const u of this.units) { u.av.root.position.x = u.home.x; u.av.root.position.z = u.home.z; u.ring.position.x = u.home.x; u.ring.position.z = u.home.z; }
  }

  /** Champions: n gold medals on a unit's chest (a coloured ribbon over each), and at three stars a shiny gold star
   *  beside them that slowly turns and glints. */
  medals(u: Unit3D, n: number) {
    const g = new THREE.Group(), gold = mat('#ffc83a', '#6a4800'), front = 0.222; g.name = 'medals'; // the body's front face (it faces +z)
    const ribbons = ['#d8283a', '#2a5ad8', '#2aa84a'];
    for (let i = 0; i < n; i++) {
      const x = 0.07 + i * 0.12; // on the unit's left side of the chest
      const r = new THREE.Mesh(geo, mat(ribbons[i])); r.scale.set(0.07, 0.1, 0.016); r.position.set(x, 0.66, front + 0.008);
      const m = new THREE.Mesh(geo, gold); m.scale.set(0.09, 0.09, 0.03); m.position.set(x, 0.56, front + 0.015);
      const c = new THREE.Mesh(geo, mat('#fff1a8', '#a07a00')); c.scale.set(0.04, 0.04, 0.034); c.position.copy(m.position);
      g.add(r, m, c);
    }
    if (n >= 3) {
      const sh = new THREE.Shape();
      for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? 0.045 : 0.1; if (i) sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      const star = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false }), new THREE.MeshLambertMaterial({ color: '#ffe066', emissive: '#ffb800', emissiveIntensity: 0.9 }));
      star.position.set(-0.13, 0.6, front + 0.01);
      star.onBeforeRender = () => { const t = performance.now() / 1000; star.rotation.y = Math.sin(t * 1.6) * 0.6; (star.material as THREE.MeshLambertMaterial).emissiveIntensity = 0.7 + 0.5 * Math.max(0, Math.sin(t * 3.1)); };
      g.add(star);
    }
    u.av.body.add(g);
  }

  /** Grows or shrinks a unit (model, circle and tap area) smoothly to a new size, e.g. when a boss's buff starts or ends. */
  resizeUnit(u: Unit3D, size: number, ms = 600) {
    const from = u.size, t0 = performance.now();
    const step = () => {
      if (!this.units.includes(u)) return;
      const k = Math.min(1, (performance.now() - t0) / ms), e = k * k * (3 - 2 * k);
      u.size = from + (size - from) * e;
      u.av.root.scale.setScalar(u.size); u.ring.scale.setScalar(u.size); u.guardRing?.scale.setScalar(u.size);
      if (k < 1) requestAnimationFrame(step);
    };
    if (Math.abs(size - from) > 0.001) requestAnimationFrame(step);
  }

  /** Which unit is under the screen point (client coordinates), if any. A tap counts on whatever unit is drawn there
   *  (its body or its ring, the nearest one), or else on a unit's floor circle (a bit past its edge, the nearest circle
   *  wins), or else anywhere close to a unit on screen, so a tap on or near the unit you mean never misses. */
  /** The unit whose floor circle is under the finger: only the circle (and a little past its edge) and the inside of it count (not the unit's
   *  body). Where circles overlap, the one whose middle is nearest wins. `want`: only units a tap would do something
   *  to. One ray and a few sums: no meshes are tested, so it costs nothing. */
  pick(x: number, y: number, want?: (u: Unit3D) => boolean) {
    const live = this.units.filter((u) => !u.dead && u.ring.visible && (!want || want(u)));
    if (!live.length) return undefined;
    const r = this.rectCache ??= this.renderer.domElement.getBoundingClientRect();
    const ray = this.pickRay ??= new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), this.camera);
    const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(this.groundY + 0.09)), at = new THREE.Vector3();
    if (!ray.ray.intersectPlane(floor, at)) return undefined;
    let best: Unit3D | undefined, bd = Infinity;
    for (const u of live) {
      const d = Math.hypot(at.x - u.ring.position.x, at.z - u.ring.position.z) / u.size;
      if (d <= 1.05 && d < bd) { bd = d; best = u; } // the circle's outer edge is 0.9: a little past it still counts
    }
    return best;
  }
  private pickRay?: THREE.Raycaster;

  /** Screen position (client px) of a point above a unit's head. */
  screen(u: Unit3D, h = 2.85) {
    const p = u.av.root.position.clone(); p.y += h * u.size;
    p.project(this.camera);
    // measured once per drawn frame: measuring again after each tag moved made the phone re-lay-out the page for every unit
    const r = this.rectCache ??= this.renderer.domElement.getBoundingClientRect();
    return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height };
  }

  /** Fired for every battle sound the stage makes (set by the battle screen). */
  onSfx?: (name: SfxName) => void;

  /**
   * One attack. Melee styles run up and strike; ranged styles (arrow, magic, holy) stay home and fire a
   * projectile. `hit` decides the look: a miss makes the target dodge, a crit adds a boom and camera shake,
   * a block flashes a shield. `onHit` fires at the moment of impact.
   */
  attack(a: Unit3D, t: Unit3D, style: AttackStyle, hit: HitKind, onHit: () => void, done: () => void) {
    const dir = new THREE.Vector3().subVectors(t.home, a.home); const dist = dir.length(); dir.normalize();
    a.av.root.rotation.y = Math.atan2(dir.x, dir.z);
    const impact = () => {
      this.onSfx?.(IMPACT_SFX[style]);
      this.impactFx(t, style, hit, dir);
      if (hit === 'miss') this.dodge(t, dir); else this.recoil(t, dir, hit === 'crit' ? 1.6 : hit === 'block' ? 0.5 : 1);
      onHit();
    };
    if (RANGED.includes(style)) { this.shoot(a, t, style, hit, dir, dist, impact, done); return; }
    const reach = a.home.clone().addScaledVector(dir, Math.max(0, dist - 1.3));
    const move = a.rig.move;
    let time = 0, hitDone = false;
    a.act = { move, at: -1 };
    // run up (T) → wind up and strike (impact at STRIKE) → hold (S) → run back (T)
    const T = 0.32, S = 0.95; // the hold lets you see the swing land and its effect
    this.anims.push((dt) => {
      time += dt;
      let k: number;
      if (time < T) k = time / T;
      else if (time < T + S) { k = 1; a.act!.at = time - T; if (!hitDone && a.act!.at >= STRIKE) { hitDone = true; impact(); } }
      else { k = Math.max(0, 1 - (time - T - S) / T); a.act!.at = time - T; }
      const e = k * k * (3 - 2 * k);
      a.av.root.position.lerpVectors(a.home, reach, e);
      a.av.update(dt, time < T || time > T + S ? 1 : 0, true, 0);
      if (time >= T * 2 + S) { a.av.root.position.copy(a.home); a.av.root.rotation.y = a.face; a.act = undefined; done(); return false; }
      return true;
    });
  }

  /** Ranged attack: raise the arm, fire, the shot flies to the target (and past it on a miss). */
  private shoot(a: Unit3D, t: Unit3D, style: AttackStyle, hit: HitKind, dir: THREE.Vector3, dist: number, impact: () => void, done: () => void) {
    a.act = { move: a.rig.move, at: 0 };
    const from = a.home.clone().addScaledVector(dir, 0.7).setY(a.home.y + 1.55);
    const to = t.home.clone().setY(t.home.y + 1.35);
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    if (hit === 'miss') to.addScaledVector(side, 0.9).y += 0.5;
    const bolt = style === 'bolt', pointy = style === 'arrow' || bolt; // crossbow bolts fly faster and flatter
    const fly = dist / (bolt ? 24 : style === 'arrow' ? 16 : 11);
    let shot: THREE.Object3D;
    if (bolt) {
      shot = new THREE.Group();
      const shaft = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#5a3a1e' })); shaft.scale.set(0.08, 0.08, 0.55);
      const tip = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#b9c0cc' })); tip.scale.set(0.15, 0.15, 0.16); tip.position.z = 0.32; tip.rotation.z = Math.PI / 4;
      const fl = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#c8202e' })); fl.scale.set(0.02, 0.16, 0.14); fl.position.z = -0.22;
      const fl2 = fl.clone(); fl2.rotation.z = Math.PI / 2;
      shot.add(shaft, tip, fl, fl2);
    } else if (style === 'arrow') {
      shot = new THREE.Group();
      const shaft = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#8a5a2b' })); shaft.scale.set(0.06, 0.06, 0.9);
      const tip = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#d9dde3' })); tip.scale.set(0.13, 0.13, 0.16); tip.position.z = 0.5; tip.rotation.z = Math.PI / 4;
      const fl = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#f4f1ea' })); fl.scale.set(0.02, 0.2, 0.2); fl.position.z = -0.4;
      const fl2 = fl.clone(); fl2.rotation.z = Math.PI / 2;
      shot.add(shaft, tip, fl, fl2);
    } else {
      shot = this.sprite('orb', style === 'holy' ? '#ffe680' : '#c48bff', 0.75);
    }
    shot.position.copy(from); shot.visible = false; // hidden until it's fired (never flashes at the middle)
    this.scene.add(shot);
    const pos = new THREE.Vector3(), prev = from.clone();
    const drop = () => { if (!shot.parent) return; shot.removeFromParent(); shot.traverse((o) => { const mm = (o as THREE.Mesh).material as THREE.Material | undefined; mm?.dispose(); }); };
    let time = 0, fired = false, landed = false, trail = 0;
    this.anims.push((dt) => {
      time += dt;
      const W = STRIKE; // wind-up
      if (a.act) a.act.at = time;
      if (time < W) return true;
      if (!fired) { fired = true; shot.visible = true; this.onSfx?.(bolt ? 'crossbow' : style === 'arrow' ? 'shoot' : 'cast'); this.asAttack(() => this.burst(from, pointy ? '#ffffff' : style === 'holy' ? '#fff2a8' : '#d9b3ff', 6, 2.5, 0.25)); }
      const k = (time - W) / fly;
      const kk = landed ? k : Math.min(1, k);
      pos.lerpVectors(from, to, kk); pos.y += Math.sin(Math.min(1, kk) * Math.PI) * (bolt ? dist * 0.015 : style === 'arrow' ? dist * 0.06 : 0.25);
      if (landed) pos.addScaledVector(dir, (k - 1) * 4);
      shot.position.copy(pos);
      if (pointy) shot.lookAt(pos.clone().add(pos.clone().sub(prev)));
      else { shot.scale.setScalar(0.75 + Math.sin(time * 40) * 0.08); trail -= dt; if (trail <= 0) { trail = 0.02; this.asAttack(() => this.spark(pos, style === 'holy' ? '#fff6c4' : '#e2c6ff', 0.6, 0.35)); } }
      prev.copy(pos);
      if (!landed && k >= 1) {
        landed = true; impact();
        if (hit !== 'miss') drop();
      }
      if (landed && (hit !== 'miss' || k > 1.5)) {
        drop();
        if (time > W + fly + 0.6) { a.act = undefined; a.av.root.rotation.y = a.face; done(); return false; }
      }
      return true;
    });
  }

  /** The hit effect at the target, different for every attack style. */
  private impactFx(t: Unit3D, style: AttackStyle, hit: HitKind, dir: THREE.Vector3) { this.asAttack(() => this.impactFxNow(t, style, hit, dir)); }
  private impactFxNow(t: Unit3D, style: AttackStyle, hit: HitKind, dir: THREE.Vector3) {
    const at = t.home.clone().setY(t.home.y + 1.35).addScaledVector(dir, -0.35);
    at.z += 0.3;
    const miss = hit === 'miss', crit = hit === 'crit';
    const s = crit ? 1.35 : 1, op = miss ? 0.75 : 1;
    const flip = dir.x < 0 ? -1 : 1;
    switch (style) {
      case 'slash':
        this.swipe('arc', at, 2.2 * s, flip * 0.5, flip * -2.2, op);
        break;
      case 'stab': // a straight white thrust line through the target and a small burst
        this.swipe('spike', at, 2.4 * s, flip > 0 ? 0 : Math.PI, 0, op);
        this.swipe('star', at.clone().addScaledVector(dir, 0.3), 0.9 * s, 0, 0.4, op, 0.04);
        break;
      case 'claw':
        this.swipe('claw', at, 2.1 * s, flip * 0.3, flip * -0.4, op, 0.04);
        break;
      case 'bite': {
        const top = this.sprite('teeth', '#ffffff', 1.4 * s), bot = this.sprite('teeth', '#ffffff', 1.4 * s);
        (bot.material as THREE.SpriteMaterial).rotation = Math.PI;
        let tm = 0;
        top.position.copy(at).y += 0.55; bot.position.copy(at).y -= 0.55; // in place before the first frame is drawn
        this.particles(top, bot);
        this.anims.push((dt) => {
          tm += dt; const k = Math.min(1, tm / 0.12), f = Math.max(0, 1 - (tm - 0.2 * FX_LIFE) / (0.2 * FX_LIFE));
          top.position.copy(at).y += 0.55 * (1 - k); bot.position.copy(at).y -= 0.55 * (1 - k);
          (top.material as THREE.SpriteMaterial).opacity = (bot.material as THREE.SpriteMaterial).opacity = f * op;
          if (tm > 0.4 * FX_LIFE) { top.removeFromParent(); bot.removeFromParent(); top.material.dispose(); bot.material.dispose(); return false; }
          return true;
        });
        if (!miss) this.burst(at, '#9be36b', 5, 2, 0.4); // zombie slime
        break;
      }
      case 'punch':
        this.swipe('star', at, 1.4 * s, 0, 0.6, op);
        this.ringFx(at, '#ffffff', 1.3 * s, op);
        break;
      case 'bone':
        this.swipe('arc', at, 1.6 * s, flip * 0.4, flip * -1.8, op * 0.8);
        if (!miss) for (let i = 0; i < BONES_PER_HIT; i++) { // bones burst out far, bounce and tumble on the ground, and lie there a while before fading
          const ang = Math.random() * Math.PI * 2, sp = 6 + Math.random() * 6;
          this.bone3d(at, new THREE.Vector3(Math.cos(ang) * sp, 2.5 + Math.random() * 3, Math.sin(ang) * sp * 0.7), t.home.y);
        }
        break;
      case 'arrow':
        this.swipe('star', at, 1.0 * s, 0, 0.3, op);
        break;
      case 'bolt':
        this.swipe('star', at, 1.2 * s, 0, 0.3, op);
        this.ringFx(at, '#ffffff', 0.9 * s, op * 0.7);
        break;
      case 'magic':
        this.ringFx(at, '#c48bff', 1.8 * s, op);
        this.swipe('star', at, 1.4 * s, 0, 1.5, op, 0, '#e8d4ff');
        this.burst(at, '#b67dff', miss ? 4 : 12, 3.5, 0.55);
        break;
      case 'holy':
        this.ringFx(at, '#ffe680', 2 * s, op);
        this.swipe('star', at, 1.7 * s, 0, 0.8, op, 0, '#fff6c4');
        this.burst(at, '#ffe680', miss ? 4 : 12, 3, 0.6, -2);
        break;
    }
    if (miss) {
      // whoosh lines where the target used to be
      for (let i = 0; i < 3; i++) this.spark(at.clone().add(new THREE.Vector3(0, (i - 1) * 0.4, 0)), '#ffffff', 0.9, 0.3, 'streak', 0, new THREE.Vector3(-dir.x * 4, 0, 0));
    } else if (crit) {
      // BOOM: shockwave rings, a big star, red and yellow embers, and the camera shakes
      this.ringFx(at, '#ffd84a', 3.2, 1);
      this.ringFx(at, '#ff4b2b', 2.4, 1, 0.08);
      this.swipe('star', at, 3, 0, 1.2, 1, 0, '#ffe066');
      this.burst(at, '#ff4b2b', 14, 6, 0.7);
      this.burst(at, '#ffd84a', 14, 5, 0.6);
      this.shake = 0.4;
    } else if (hit === 'block') {
      this.swipe('shield', at.clone().addScaledVector(dir, -0.25), 1.5, 0, 0, 0.9, 0, '#9fd8ff');
      this.burst(at, '#cfeaff', 6, 3, 0.3);
    } else {
      this.burst(at, '#ffffff', 5, 2.5, 0.3);
    }
  }

  /** Splash: a unit next to the main target is caught in the blast (its own hit, miss or block). */
  splashHit(a: Unit3D, t: Unit3D, style: AttackStyle, hit: HitKind) {
    const dir = new THREE.Vector3().subVectors(t.home, a.home).setY(0).normalize();
    this.impactFx(t, style, hit, dir);
    if (hit === 'miss') this.dodge(t, dir); else this.recoil(t, dir, hit === 'crit' ? 1.6 : hit === 'block' ? 0.5 : 1);
  }

  /** The Angel's holy shot keeps going through its target into the unit behind it (onHit when it gets there). */
  passThrough(t: Unit3D, n: Unit3D, hit: HitKind, onHit: () => void) {
    const from = t.home.clone().setY(t.home.y + 1.35 * t.size), to = n.home.clone().setY(n.home.y + 1.35 * n.size);
    const dir = new THREE.Vector3().subVectors(n.home, t.home).setY(0).normalize();
    if (hit === 'miss') to.addScaledVector(new THREE.Vector3(-dir.z, 0, dir.x), 0.9).y += 0.5;
    const shot = this.sprite('orb', '#ffe680', 0.65); shot.position.copy(from); this.scene.add(shot);
    const fly = Math.max(0.12, from.distanceTo(to) / 11);
    let time = 0, landed = false, trail = 0;
    this.anims.push((dt) => {
      time += dt; const k = time / fly;
      shot.position.lerpVectors(from, to, Math.min(1, k));
      trail -= dt; if (trail <= 0) { trail = 0.02; this.asAttack(() => this.spark(shot.position, '#fff6c4', 0.5, 0.3)); }
      if (!landed && k >= 1) {
        landed = true; shot.removeFromParent(); (shot.material as THREE.Material).dispose();
        this.onSfx?.('holy'); this.impactFx(n, 'holy', hit, dir);
        if (hit === 'miss') this.dodge(n, dir); else this.recoil(n, dir, hit === 'crit' ? 1.6 : hit === 'block' ? 0.5 : 1);
        onHit(); return false;
      }
      return true;
    });
  }

  /** Lifesteal: green sparkles rise around a unit. */
  healFx(u: Unit3D) {
    const at = u.home.clone().setY(u.home.y + 0.6);
    for (let i = 0; i < 12; i++) {
      const p = at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.2, Math.random() * 1.2, (Math.random() - 0.5) * 1.2));
      this.spark(p, i % 3 ? '#57e36b' : '#c8ffb0', 0.35, 0.9, 'plus', 0, new THREE.Vector3(0, 1.6 + Math.random(), 0));
    }
  }

  /** Weaken: purple wisps sink down over a unit. */
  weakenFx(u: Unit3D) {
    const at = u.home.clone().setY(u.home.y + 2.4);
    this.ringFx(at.clone().setY(u.home.y + 1.3), '#9b5cff', 1.6, 0.8);
    for (let i = 0; i < 12; i++) {
      const p = at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.2, Math.random() * 0.4, (Math.random() - 0.5) * 1.2));
      this.spark(p, i % 2 ? '#9b5cff' : '#5c2aa8', 0.4, 0.9, 'spark', 0, new THREE.Vector3(0, -1.8 - Math.random(), 0));
    }
  }

  /** Blessed: a white-gold shield ring and rising light when lifesteal or weaken is shrugged off. */
  blessFx(u: Unit3D) {
    const at = u.home.clone().setY(u.home.y + 1.3);
    this.swipe('shield', at.clone().setZ(at.z + 0.4), 1.6, 0, 0, 0.9, 0, '#fff6c4');
    this.ringFx(at, '#fff2a8', 2.2, 0.9);
    this.burst(at, '#ffffff', 10, 2.5, 0.8, -3);
  }

  /** Poisonous Mystic Shell: the Shell Warrior hurls its glowing shell in a high spinning arc; it bursts in poison green. */
  shellThrow(a: Unit3D, t: Unit3D, onHit: () => void, done: () => void) {
    const dir = new THREE.Vector3().subVectors(t.home, a.home); const dist = dir.length(); dir.normalize();
    a.av.root.rotation.y = Math.atan2(dir.x, dir.z);
    a.act = { move: a.rig.move, at: 0 };
    const from = a.home.clone().addScaledVector(dir, 0.6).setY(a.home.y + 1.8 * a.size), to = t.home.clone().setY(t.home.y + 1.3 * t.size);
    const shell = this.sprite('orb', '#7dff9a', 0.9 * a.size); shell.position.copy(from); shell.visible = false; this.scene.add(shell);
    const glow = this.sprite('ring', '#c86bff', 1.2 * a.size); shell.add(glow); glow.scale.setScalar(1.4);
    this.onSfx?.('magic');
    let time = 0, landed = false; const fly = 0.55 + dist * 0.04, W = STRIKE;
    this.anims.push((dt) => {
      time += dt; if (a.act) a.act.at = time;
      if (time < W) return true;
      shell.visible = true;
      const k = Math.min(1, (time - W) / fly);
      if (!landed) { // in flight: a high spinning arc with a sparkly trail
        shell.position.lerpVectors(from, to, k); shell.position.y += Math.sin(k * Math.PI) * (1.5 + dist * 0.12);
        (shell.material as THREE.SpriteMaterial).rotation += dt * 14;
        if (Math.random() < 0.6) this.asAttack(() => this.spark(shell.position, Math.random() < 0.5 ? '#7dff9a' : '#c86bff', 0.5, 0.4));
      }
      if (!landed && k >= 1) {
        landed = true;
        // the shell lands and stays on the ground for the rest of the battle: a poison-green scallop seashell (a fan of
        // ridged ribs from a hinge with two little ears), lying in front of the unit and opening toward the camera
        shell.removeFromParent();
        const g = mysticShellMesh(); // the Poisonous Mystic Shell the Shell Warrior throws
        g.scale.setScalar(1.4);
        g.position.copy(t.home).addScaledVector(dir, -0.7 * t.size).add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 0, 0.6 * t.size)).setY(t.home.y + 0.02);
        g.rotation.y = (Math.random() - 0.5) * 0.8; // hinge at the back, fan opening toward the camera
        this.scene.add(g);
        this.asAttack(() => { this.burst(to, '#7dff9a', 22, 5, 0.7, 3); this.burst(to, '#c86bff', 14, 4, 0.6, 3); this.ringFx(to, '#7dff9a', 3, 1); this.ringFx(to, '#c86bff', 2.2, 0.8, 0.15); });
        this.shake = 0.5; this.onSfx?.('crit');
        this.recoil(t, dir, 1.8); onHit();
      }
      if (landed && time > W + fly + 0.7) { a.act = undefined; a.av.root.rotation.y = a.face; done(); return false; }
      return true;
    });
  }
  /** Buff (from a boss): light white sparks and rings rise from a unit. */
  buffFx(u: Unit3D) {
    const at = u.home.clone().setY(u.home.y + 1.3 * u.size);
    this.ringFx(at, '#f4f8ff', 2 * u.size, 0.9); this.ringFx(at, '#f4f8ff', 2 * u.size, 0.6, 0.5);
    for (let i = 0; i < 8; i++) this.spark(at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.2, (Math.random() - 0.5), (Math.random() - 0.5) * 1.2)), '#ffffff', 0.5, 0.9, 'spark', 0, new THREE.Vector3(0, 2.5 + Math.random() * 1.5, 0)); // white sparks float straight up
  }
  /** Rally: golden sparks burst up from a unit. */
  rallyFx(u: Unit3D) {
    const at = u.home.clone().setY(u.home.y + 1.3);
    this.ringFx(at, '#ffd84a', 2, 0.9); this.ringFx(at, '#ffd84a', 2, 0.7, 0.45); this.ringFx(at, '#ffd84a', 2, 0.5, 0.9); // rally glow lingers
    this.burst(at, '#ffd84a', 14, 3, 1.6, -3);
  }

  /** Target hops sideways out of the way and back. */
  private dodge(t: Unit3D, dir: THREE.Vector3) {
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    let time = 0;
    this.anims.push((dt) => {
      time += dt;
      const k = Math.sin(Math.min(1, time / 0.4) * Math.PI);
      if (!t.dead) t.av.root.position.copy(t.home).addScaledVector(side, -k * 0.9).setY(t.home.y + k * 0.35);
      return time < 0.4;
    });
  }

  private recoil(t: Unit3D, dir: THREE.Vector3, power = 1) {
    let time = 0;
    this.anims.push((dt) => {
      time += dt;
      const k = Math.sin(Math.min(1, time / 0.3) * Math.PI) * power;
      if (!t.dead) t.av.root.position.copy(t.home).addScaledVector(dir, k * 0.45).setY(t.home.y + k * 0.25);
      return time <= 0.3;
    });
  }

  // ---------------- poses: idle stances and attack moves ----------------
  private pose(u: Unit3D, t: number) {
    const av = u.av, wR = av.held('handR'), wL = av.held('handL');
    const restR = (wR?.userData.rest as number) ?? 0, restL = (wL?.userData.rest as number) ?? 0;
    let p = idlePose(u.rig.idle, t + u.seed, restR, restL);
    const act = u.act;
    if (act && act.at < 0) {
      // running up: keep the run cycle's arms, just hold the weapon ready and lean in
      av.body.rotation.x = 0.15; av.inner.position.y = p.lift;
      if (wR) wR.rotation.x = restR; if (wL) wL.rotation.x = restL;
      return;
    }
    if (act) {
      p = attackPose(p, act.move, act.at);
    }
    av.armR.rotation.x = p.aRx; av.armR.rotation.z = -p.aRz; // arms are mirrored (right-handed), see Avatar
    av.armL.rotation.x = p.aLx; av.armL.rotation.z = -p.aLz;
    av.body.rotation.x = p.lean; av.body.rotation.z = p.tilt;
    av.head.rotation.x = p.headX;
    av.inner.position.y = p.lift;
    if (wR) wR.rotation.x = p.wR; if (wL) wL.rotation.x = p.wL;
    if (u.crazy && !u.dead) { // jittery, wobbly, never still: hops, twists and head shakes on uneven rhythms
      const s = t + u.seed;
      av.inner.position.x = Math.sin(s * 2.3) * 0.28 + Math.sin(s * 19.1) * 0.06;
      av.inner.position.z = Math.cos(s * 1.7) * 0.3 + Math.sin(s * 15.3) * 0.05;
      av.inner.position.y = p.lift + Math.max(0, Math.sin(s * 9.4)) * 0.22;
      av.body.rotation.z = p.tilt + Math.sin(s * 11.2) * 0.35;
      av.body.rotation.y = Math.sin(s * 3.1) * 0.6 + (Math.sin(s * 23) > 0.92 ? 0.8 : 0);
      av.head.rotation.z = Math.sin(s * 17.5) * 0.45;
      av.armR.rotation.x += Math.sin(s * 13.3) * 0.9; av.armL.rotation.x += Math.cos(s * 12.1) * 0.9;
    }
  }

  // ---------------- particles ----------------
  private shake = 0;

  private sprite(kind: FxTex, color: string, size: number) {
    const m = new THREE.SpriteMaterial({ map: fxTex(kind), color, transparent: true, depthTest: false, depthWrite: false });
    const sp = new THREE.Sprite(m); sp.scale.setScalar(size); sp.renderOrder = 10;
    return sp;
  }
  private particles(...o: THREE.Object3D[]) { this.scene.add(...o); }

  /** A big flat shape (swipe arc, claw marks, star) that pops in, turns a little and fades. */
  private swipe(kind: FxTex, at: THREE.Vector3, size: number, rot: number, spin: number, op = 1, delay = 0, color = '#ffffff') {
    const sp = this.sprite(kind, color, size * 0.6); sp.position.copy(at);
    const m = sp.material as THREE.SpriteMaterial; m.rotation = rot; m.opacity = 0;
    this.particles(sp);
    let time = -delay; const L = this.fx.life, R = this.fx.rate, solid = L > 1;
    this.anims.push((dt) => {
      time += dt * R; if (time < 0) return true;
      const k = Math.min(1, time / 0.1);
      sp.scale.setScalar(size * (0.6 + 0.4 * k + time * 0.4 / L));
      m.rotation = rot + spin * Math.min(time, 0.15);
      const hold = solid ? 0.18 * L : 0.12, fade = solid ? 0.42 * L : 0.25; // attack hits fade out slowly
      m.opacity = op * (time < hold ? 1 : Math.max(0, 1 - (time - hold) / fade));
      if (time > hold + fade) { sp.removeFromParent(); m.dispose(); return false; }
      return true;
    });
  }

  private ringFx(at: THREE.Vector3, color: string, size: number, op = 1, delay = 0) {
    const sp = this.sprite('ring', color, 0.2); sp.position.copy(at);
    const m = sp.material as THREE.SpriteMaterial; m.opacity = 0;
    this.particles(sp);
    let time = -delay; const L = this.fx.life, R = this.fx.rate;
    this.anims.push((dt) => {
      time += dt * R; if (time < 0) return true;
      const k = Math.min(1, time / (L > 1 ? 0.5 * L : 0.35));
      sp.scale.setScalar(size * (0.2 + 0.8 * Math.sqrt(k)));
      m.opacity = op * (L > 1 ? 1 - k * k : 1 - k);
      if (k >= 1) { sp.removeFromParent(); m.dispose(); return false; }
      return true;
    });
  }

  /** n pixel sparks flying out in all directions. gravity < 0 floats them up. */
  private burst(at: THREE.Vector3, color: string, n: number, speed: number, life: number, gravity = 9) {
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.5 + Math.random() * 0.7));
      this.spark(at, color, 0.18 + Math.random() * 0.12, life * (0.7 + Math.random() * 0.5), 'spark', gravity, v);
    }
  }

  private spark(at: THREE.Vector3, color: string, size: number, life: number, kind: FxTex = 'spark', gravity = 0, vel?: THREE.Vector3, floor?: number) {
    const sp = this.sprite(kind, color, size); sp.position.copy(at);
    const m = sp.material as THREE.SpriteMaterial;
    const v = vel ? vel.clone() : new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * 3, (Math.random() - 0.5) * 3);
    if (kind === 'streak') m.rotation = 0;
    if (kind === 'bone') m.rotation = Math.random() * 6;
    const spin = kind === 'bone' ? (Math.random() - 0.5) * 20 : 0;
    this.particles(sp);
    const L = this.fx.life, R = this.fx.rate; let time = 0; life *= L; const slow = kind === 'bone' ? 1 : L; v.multiplyScalar(1 / Math.sqrt(slow)); // linger longer, drift a little slower (bones keep their real fall)
    this.anims.push((d) => {
      const dt = d * R; time += dt;
      v.y -= gravity * dt / slow;
      sp.position.addScaledVector(v, dt);
      if (floor !== undefined && sp.position.y < floor) {
        sp.position.y = floor;
        if (kind === 'bone' && v.y < -2) { v.y = -v.y * 0.4; v.x *= 0.7; v.z *= 0.7; } // bones bounce, losing speed each time
        else v.set(0, 0, 0); // landed: lie on the ground
      }
      if (v.lengthSq() > 0) m.rotation += spin * dt;
      m.opacity = L > 1 ? Math.min(1, Math.max(0, (1 - time / life) / 0.55)) : Math.max(0, 1 - time / life); // attack sparks stay solid, then fade
      if (time >= life) { sp.removeFromParent(); m.dispose(); return false; }
      return true;
    });
  }

  /** The bones a Skeleton's hit throws out: real little 3D bones (a shaft with knobbly ends) that fall, bounce off
   *  the ground, knock against the units and each other, slide to a stop lying flat, then fade. Worked out in small
   *  steps, so they behave the same at any game speed (no endless spinning when sped up). */
  private bones: { g: THREE.Group; v: THREE.Vector3; rest: boolean }[] = [];
  private bone3d(at: THREE.Vector3, vel: THREE.Vector3, ground: number) {
    const m = new THREE.MeshLambertMaterial({ color: '#c9c1a8', transparent: true }); // a dull, old-bone colour (not glowing white)
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(geo, m); shaft.scale.set(0.09, 0.09, 0.5); g.add(shaft);
    for (const z of [-0.25, 0.25]) for (const x of [-0.055, 0.055]) { const k = new THREE.Mesh(geo, m); k.scale.set(0.1, 0.11, 0.11); k.position.set(x, 0, z); g.add(k); }
    g.position.copy(at); g.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    this.scene.add(g);
    const b = { g, v: vel.clone(), rest: false }; this.bones.push(b);
    const spin = new THREE.Vector3((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12);
    const floor = ground + 0.06, G = 16, R = this.fx.rate, life = 2.6 * this.fx.life;
    let time = 0;
    const step = (dt: number) => {
      const p = g.position, v = b.v;
      if (!b.rest) {
        v.y -= G * dt; p.addScaledVector(v, dt);
        g.rotation.x += spin.x * dt; g.rotation.y += spin.y * dt; g.rotation.z += spin.z * dt;
        if (p.y < floor) {
          p.y = floor;
          if (v.y < -2.5) { v.y = -v.y * 0.35; v.x *= 0.6; v.z *= 0.6; spin.multiplyScalar(0.5); } // a bounce: loses most of its speed
          else { v.y = 0; v.x *= Math.max(0, 1 - 6 * dt); v.z *= Math.max(0, 1 - 6 * dt); spin.multiplyScalar(Math.max(0, 1 - 8 * dt)); } // sliding on the ground
        }
        // knock against the units (their bodies are upright posts): pushed out and bounced off
        for (const u of this.units) {
          if (u.dead) continue;
          const q = u.av.root.position, r = 0.45 * u.size + 0.15, dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz);
          if (d < r && d > 1e-4 && p.y < q.y + 2.3 * u.size) {
            const nx = dx / d, nz = dz / d; p.x = q.x + nx * r; p.z = q.z + nz * r;
            const vn = v.x * nx + v.z * nz; if (vn < 0) { v.x -= 1.5 * vn * nx; v.z -= 1.5 * vn * nz; spin.y += vn * 3; }
          }
        }
        // and against each other
        for (const o of this.bones) {
          if (o === b) continue;
          const q = o.g.position, dx = p.x - q.x, dy = p.y - q.y, dz = p.z - q.z, d = Math.hypot(dx, dy, dz), r = 0.3;
          if (d < r && d > 1e-4) { const k = (r - d) / d / 2; p.x += dx * k; p.z += dz * k; if (!o.rest) { q.x -= dx * k; q.z -= dz * k; } v.x += dx * 2; v.z += dz * 2; }
        }
        if (p.y <= floor + 0.001 && v.lengthSq() < 0.04) b.rest = true; // stopped
      } else { // lying still: settle flat on the ground (its long side down)
        const e = Math.min(1, 10 * dt);
        g.rotation.x += (Math.round(g.rotation.x / Math.PI) * Math.PI - g.rotation.x) * e;
        g.rotation.z += (Math.round(g.rotation.z / Math.PI) * Math.PI - g.rotation.z) * e;
        g.position.y += (floor - g.position.y) * e;
      }
    };
    this.anims.push((d) => {
      const dt = d * R; time += dt;
      for (let n = Math.max(1, Math.ceil(dt / 0.016)), i = 0; i < n; i++) step(dt / n); // small steps, whatever the speed
      m.opacity = Math.min(1, Math.max(0, (1 - time / life) / 0.35));
      if (time >= life) { g.removeFromParent(); m.dispose(); this.bones.splice(this.bones.indexOf(b), 1); return false; }
      return true;
    });
  }

  /** Broken Bone: a black bone flies out of the hit, tumbling and bouncing along the ground. For its first 0.4 s it can't
   *  hurt anyone; after that the first unit (either team) whose body it touches is hit (onTouch) and the bone is gone.
   *  If it touches no one it lies still and fades. */
  blackBone(at: Unit3D, onTouch: (u: Unit3D) => void) {
    const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: '#111116', emissive: '#1a0a2a' });
    const shaft = new THREE.Mesh(geo, m); shaft.scale.set(0.16, 0.16, 0.9); g.add(shaft);
    for (const z of [-0.45, 0.45]) for (const x of [-0.1, 0.1]) { const k = new THREE.Mesh(geo, m); k.scale.set(0.18, 0.2, 0.2); k.position.set(x, 0, z); g.add(k); }
    g.position.copy(at.home).setY(at.home.y + 1.3 * at.size);
    this.scene.add(g);
    const ang = Math.random() * Math.PI * 2, spd = 5 + Math.random() * 4;
    const v = new THREE.Vector3(Math.cos(ang) * spd, 4 + Math.random() * 3, Math.sin(ang) * spd * 0.8);
    const spin = new THREE.Vector3((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16);
    const floor = this.groundY + 0.12;
    this.onSfx?.('bone');
    let time = 0, still = 0, gone = false;
    const end = () => { gone = true; g.removeFromParent(); m.dispose(); };
    this.anims.push((dt) => {
      if (gone) return false;
      time += dt;
      v.y -= 14 * dt; g.position.addScaledVector(v, dt);
      g.rotation.x += spin.x * dt; g.rotation.y += spin.y * dt; g.rotation.z += spin.z * dt;
      if (g.position.y < floor) {
        g.position.y = floor;
        if (v.y < -2) { v.y = -v.y * 0.45; v.x *= 0.7; v.z *= 0.7; spin.multiplyScalar(0.6); } // bounce
        else { v.y = 0; v.x *= 1 - Math.min(1, 4 * dt); v.z *= 1 - Math.min(1, 4 * dt); spin.multiplyScalar(1 - Math.min(1, 5 * dt)); } // slide and stop
      }
      if (time > 0.4) { // the first 0.4 s it can't hurt anyone
        for (const u of this.units) {
          if (u.dead) continue;
          const p = u.av.root.position, r = 0.55 * u.size;
          if (Math.hypot(g.position.x - p.x, g.position.z - p.z) < r && g.position.y < p.y + 2.5 * u.size && g.position.y > p.y - 0.2) {
            this.asAttack(() => { this.burst(g.position, '#2a1a3a', 16, 5, 0.6); this.ringFx(g.position.clone(), '#6a2aa8', 2.4, 1); });
            this.shake = 0.5; end(); onTouch(u); return false;
          }
        }
      }
      if (v.lengthSq() < 0.01 && g.position.y <= floor + 0.001) still += dt;
      if (still > 3 || time > 12) { end(); return false; } // touched no one: it lies there a moment, then is gone
      return true;
    });
  }

  /** Revival: a knocked-out unit rises back out of the ground, a little more light blue and glowing each time (level). */
  revive(u: Unit3D, level: number) {
    u.dead = false; u.av.root.visible = true;
    u.av.root.rotation.set(0, u.face, 0);
    const k = Math.min(1, level * 0.18);
    u.av.material.color.set('#ffffff').lerp(new THREE.Color('#9fdcff'), k);
    u.av.material.emissive.set('#5ec8ff'); u.av.material.emissiveIntensity = Math.min(0.9, level * 0.22);
    let glow = u.av.root.getObjectByName('revive-glow') as THREE.Sprite | undefined;
    if (!glow) { glow = this.sprite('orb', '#8fdcff', 1); glow.name = 'revive-glow'; (glow.material as THREE.SpriteMaterial).depthTest = true; glow.renderOrder = 1; glow.position.y = 1.3; u.av.root.add(glow); }
    glow.scale.setScalar(2.4 + level * 0.4); (glow.material as THREE.SpriteMaterial).opacity = Math.min(0.75, 0.18 * level);
    const at = u.home.clone().setY(u.home.y + 1.3 * u.size);
    this.ringFx(at, '#9fdcff', 3 * u.size, 1); this.ringFx(at, '#ffffff', 2.2 * u.size, 0.8, 0.3);
    this.burst(at, '#9fdcff', 18, 3, 1.2, -3);
    let time = 0;
    this.anims.push((dt) => {
      time += dt; const e = Math.min(1, time / 0.8);
      u.av.root.position.copy(u.home).setY(u.home.y - (1 - e * e * (3 - 2 * e)) * 2.2);
      return e < 1;
    });
  }

  /** Shiny unit: a glossy, reflective body (mirror-like room reflections over its skin) that glints now and then. */
  private env?: THREE.Texture;
  shiny(u: Unit3D) {
    if (!this.env) { const pm = new THREE.PMREMGenerator(this.renderer); this.env = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); }
    const old = u.av.material;
    const m = new THREE.MeshStandardMaterial({ map: old.map, metalness: 0.65, roughness: 0.12, envMap: this.env, envMapIntensity: 1.6, emissive: '#1a2a36' });
    u.av.root.traverse((o) => { const me = o as THREE.Mesh; if (me.isMesh && me.material === old) me.material = m; });
    u.av.material = m as unknown as THREE.MeshLambertMaterial; old.dispose(); // (same color/emissive fields: revives still tint it)
    let next = 0.4;
    this.anims.push((dt) => {
      if (!this.units.includes(u)) return false;
      next -= dt;
      if (next <= 0 && !u.dead) { // a glint: a little white star somewhere on its body
        next = 0.5 + Math.random() * 0.9;
        const at = u.av.root.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.9, (0.6 + Math.random() * 1.9) * u.size, (Math.random() - 0.5) * 0.9));
        this.spark(at, '#ffffff', 0.55, 0.45);
      }
      return true;
    });
  }

  /** Makes a unit crazy: it twitches, wobbles and jitters around its spot from now on (with a burst of purple sparks). */
  crazy(u: Unit3D) {
    u.crazy = true;
    const at = u.home.clone().setY(u.home.y + 1.3 * u.size);
    this.burst(at, '#c86bff', 16, 3, 0.9, -2); this.ringFx(at, '#c86bff', 2.4 * u.size, 0.9);
  }

  /** Shows (color) or removes (null) the blue circle around a unit's floor circle. */
  guard(u: Unit3D, color: string | null) {
    if (!color) { if (u.guardRing) { u.guardRing.removeFromParent(); u.guardRing.geometry.dispose(); (u.guardRing.material as THREE.Material).dispose(); u.guardRing = undefined; } return; }
    if (!u.guardRing) {
      const r = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.16, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false }));
      r.rotation.x = -Math.PI / 2; r.position.set(u.home.x, this.groundY + 0.09, u.home.z); r.renderOrder = 2; r.scale.setScalar(u.size);
      this.scene.add(r); u.guardRing = r;
      const at = u.home.clone().setY(u.home.y + 1.2 * u.size); this.ringFx(at, color, 2.4 * u.size, 0.9); this.burst(at, color, 10, 2, 0.7, -2);
    }
    (u.guardRing.material as THREE.MeshBasicMaterial).color.set(color);
  }

  /** Forage: the unit runs off behind its line, finds a mushroom or a piece of wood on the ground, picks it up and
   *  eats it (healing at that moment), then runs back home. */
  forage(u: Unit3D, onHeal: () => void, done: () => void) {
    const back = new THREE.Vector3(u.home.x < 0 ? -1 : 1, 0, (Math.random() - 0.5) * 0.8).normalize();
    const spot = u.home.clone().addScaledVector(back, 2.4 * u.size);
    const item = new THREE.Group();
    const mats: THREE.Material[] = [];
    const box = (c: string, sx: number, sy: number, sz: number, x: number, y: number, z: number) => {
      const m = new THREE.MeshLambertMaterial({ color: c }); mats.push(m);
      const b = new THREE.Mesh(geo, m); b.scale.set(sx, sy, sz); b.position.set(x, y, z); item.add(b); return b;
    };
    if (Math.random() < 0.6) { // a red spotted mushroom
      box('#f3ead6', 0.16, 0.26, 0.16, 0, 0.13, 0); box('#d8352a', 0.44, 0.16, 0.44, 0, 0.32, 0);
      box('#ffffff', 0.08, 0.04, 0.08, 0.1, 0.41, 0.08); box('#ffffff', 0.08, 0.04, 0.08, -0.12, 0.41, -0.05);
    } else { // a piece of wood
      const log = box('#8a5a2b', 0.62, 0.18, 0.18, 0, 0.09, 0); log.rotation.y = Math.random() * Math.PI;
    }
    item.position.copy(spot).setY(this.groundY + 0.02); item.scale.setScalar(0.01);
    this.scene.add(item);
    const T = 0.45, PICK = 0.6, EAT = 0.45;
    let time = 0, healed = false;
    u.av.root.rotation.y = Math.atan2(back.x, back.z);
    this.anims.push((dt) => {
      time += dt;
      if (!this.units.includes(u)) { item.removeFromParent(); mats.forEach((m) => m.dispose()); return false; }
      item.scale.setScalar(Math.min(1, time / 0.25));
      if (time < T) { // run out
        const k = time / T, e = k * k * (3 - 2 * k); u.av.root.position.lerpVectors(u.home, spot, e * 0.82); u.av.update(dt, 1, true, 0);
      } else if (time < T + PICK) { // crouch and pick it up
        const k = (time - T) / PICK; u.av.update(dt, 0, true, 0);
        u.av.root.position.y = u.home.y - Math.sin(k * Math.PI) * 0.25;
        if (k > 0.5) item.position.lerpVectors(spot.clone().setY(this.groundY + 0.02), u.av.root.position.clone().setY(u.home.y + 1.4 * u.size), (k - 0.5) * 2);
      } else if (time < T + PICK + EAT) { // eat it: it shrinks away, green sparkles
        const k = (time - T - PICK) / EAT; item.scale.setScalar(Math.max(0.01, 1 - k)); u.av.update(dt, 0, true, 0);
        if (!healed) {
          healed = true; this.onSfx?.('heal');
          const at = u.av.root.position.clone().setY(u.home.y + 1.3 * u.size);
          this.burst(at, '#7dff8a', 14, 2.5, 0.9, -2); this.ringFx(at, '#7dff8a', 2.2 * u.size, 0.9);
          onHeal();
        }
      } else { // run back
        item.removeFromParent();
        const k = Math.min(1, (time - T - PICK - EAT) / T), e = k * k * (3 - 2 * k);
        u.av.root.rotation.y = Math.atan2(-back.x, -back.z);
        u.av.root.position.lerpVectors(spot.clone().lerp(u.home, 0.18), u.home, e); u.av.update(dt, 1, true, 0);
        if (k >= 1) { u.av.root.position.copy(u.home); u.av.root.rotation.y = u.face; mats.forEach((m) => m.dispose()); done(); return false; }
      }
      return true;
    });
  }

  /** Knocked out: tips over backwards and sinks into the ground. */
  die(u: Unit3D) {
    u.dead = true; u.ring.visible = false;
    let time = 0;
    const back = u.face; u.av.root.rotation.y = back;
    this.anims.push((dt) => {
      time += dt;
      u.av.root.rotation.z = (u.home.x < 0 ? 1 : -1) * Math.min(1, time / 0.4) * (Math.PI / 2) * 0.95;
      if (time > 0.9) u.av.root.position.y = u.home.y - (time - 0.9) * 1.2;
      if (time > 2) { u.av.root.visible = false; return false; }
      return true;
    });
  }

  private lastDraw = 0;
  private rectCache?: DOMRect;
  private warmed = false;
  /** Compile every effect's shader and upload its texture up front, so the first hit / death doesn't stutter. */
  private warm() {
    this.warmed = true;
    this.mergeStill();
    const kinds: FxTex[] = ['spike', 'arc', 'claw', 'teeth', 'star', 'ring', 'spark', 'orb', 'bone', 'streak', 'plus', 'shield'];
    const tmp: THREE.Object3D[] = kinds.map((k) => { const sp = this.sprite(k, '#ffffff', 0.001); sp.position.set(0, -50, 0); return sp; });
    // one of each kind of material the effects make (sprites, plain and see-through meshes, fading bones)
    for (const m of [new THREE.MeshBasicMaterial({ color: '#ffffff' }), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true }),
      new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true }), new THREE.MeshLambertMaterial({ color: '#ffffff' })]) {
      const mesh = new THREE.Mesh(geo, m); mesh.position.set(0, -50, 0); mesh.scale.setScalar(0.001); tmp.push(mesh);
    }
    this.scene.add(...tmp);
    try { this.renderer.compile(this.scene, this.camera); for (const k of kinds) this.renderer.initTexture(fxTex(k)); } catch { /* not critical */ }
    // keep these materials (not drawn) until the battle ends: three.js throws a shader away as soon as the last
    // material using it is gone, so every hit's sparks used to compile their shader all over again (the lag spikes)
    for (const o of tmp) { o.removeFromParent(); this.keepers.push((o as THREE.Mesh).material as THREE.Material); }
  }
  private keepers: THREE.Material[] = [];
  /** Scenery that never moves (ground, trees, rocks, fences, houses...) is joined into one shape per material, so
   *  it costs the phone a handful of draws a frame instead of a couple of hundred. It looks exactly the same.
   *  What moves is found by playing the scenery's animations once and seeing what changed; that, the units, and
   *  anything see-through (drawn in order) are left as they are. */
  private mergeStill() {
    const unitParts = new Set<THREE.Object3D>();
    for (const u of this.units) { u.av.root.traverse((o) => unitParts.add(o)); unitParts.add(u.ring); }
    const list: THREE.Mesh[] = [];
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || unitParts.has(m) || (m as THREE.InstancedMesh).isInstancedMesh || Array.isArray(m.material) || (m.material as THREE.Material).transparent || !m.visible) return;
      list.push(m);
    });
    const snap = () => { this.scene.updateMatrixWorld(true); return list.map((m) => [...m.matrixWorld.elements, m.visible ? 1 : 0].join(',') + (m.material as THREE.Material).uuid); };
    const a = snap(); for (const f of this.updaters) f(1.37); const b = snap(); for (const f of this.updaters) f(4.91); const c = snap();
    const groups = new Map<string, THREE.BufferGeometry[]>(), matOf = new Map<string, THREE.Material>();
    list.forEach((m, i) => {
      if (a[i] !== b[i] || a[i] !== c[i]) return; // it moves (or blinks): keep it
      let p: THREE.Object3D | null = m; while (p && p.visible) p = p.parent; if (p) return; // hidden somewhere above
      const g = m.geometry, key = (m.material as THREE.Material).uuid + '|' + Object.keys(g.attributes).sort().join(',') + '|' + (g.index ? 1 : 0) + '|' + m.renderOrder + '|' + (m.receiveShadow ? 1 : 0);
      const geo2 = g.clone().applyMatrix4(m.matrixWorld);
      (groups.get(key) ?? groups.set(key, []).get(key)!).push(geo2); matOf.set(key, m.material as THREE.Material);
      m.removeFromParent(); if (g !== geo) g.dispose();
    });
    for (const [key, geos] of groups) {
      const merged = geos.length > 1 ? mergeGeometries(geos) : geos[0];
      if (geos.length > 1) geos.forEach((x) => x.dispose());
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, matOf.get(key)!); mesh.matrixAutoUpdate = false; mesh.renderOrder = +key.split('|')[3]; this.scene.add(mesh);
    }
    this.scene.updateMatrixWorld(true);
  }
  private frame() {
    // while attacks are moving, draw only as many frames a second as the Settings say (fewer = less lag); the
    // moves still take the same time, they just jump in bigger steps
    const fps = getAtkFps(), now = performance.now();
    if (!this.warmed) this.warm();
    // only throttle while someone is actually lunging/shooting (not while a unit falls or sparks fade), so deaths
    // and the idle units around them stay smooth
    if (fps < 60 && this.units.some((u) => u.act) && now - this.lastDraw < 1000 / fps - 2) return;
    this.lastDraw = now; this.rectCache = undefined;
    const dt = Math.min(this.clock.getDelta(), Math.max(0.05, 1.5 / fps)), t = this.clock.elapsedTime;
    // animations can start new ones (a hit starts the recoil/knockout), so keep those too
    const running = this.anims; this.anims = [];
    this.anims = running.filter((f) => f(dt * this.speed * TEMPO)).concat(this.anims); // attacks play faster at 2x
    for (const u of this.units) if (!u.dead && u.av.root.position.distanceTo(u.home) < 0.01) u.av.update(dt, 0, true, 0);
    for (const u of this.units) if (!u.dead) this.pose(u, t);
    for (const f of this.updaters) f(t);
    const cam = this.camera.position, base = cam.clone();
    if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * this.speed); const k = this.shake * 0.5; cam.x += (Math.random() - 0.5) * k; cam.y += (Math.random() - 0.5) * k; }
    this.renderer.render(this.scene, this.camera);
    cam.copy(base);
    this.onFrame?.();
  }

  private offBright?: () => void;
  dispose() {
    cancelAnimationFrame(this.raf);
    this.offBright?.(); this.onFrame = undefined; this.onSfx = undefined;
    window.removeEventListener('resize', this.resize);
    for (const u of this.units) u.av.dispose();
    for (const m of this.keepers) m.dispose(); this.keepers = [];
    this.env?.dispose(); this.env = undefined;
    this.anims = [];
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh && o.geometry !== geo) o.geometry.dispose();
      if (o instanceof THREE.Sprite) (o.material as THREE.Material).dispose();
    });
    this.scene.clear();
    // shared materials, textures and the box shape are reused by the next battle's renderer; let go of this
    // renderer's hold on them (they re-upload when used again), or every finished battle stays in memory
    for (const m of mats.values()) m.dispose();
    for (const t of texCache.values()) t.dispose();
    geo.dispose();
    new THREE.Sprite().geometry.dispose(); // three.js shares one shape between all sprites
    this.renderer.dispose(); this.renderer.forceContextLoss(); this.renderer.domElement.remove();
  }

  // ---------------- scenery ----------------
  private groundY = 0;
  private box(x: number, y: number, z: number, w: number, h: number, d: number, c: string, emissive?: string) {
    const m = new THREE.Mesh(geo, mat(c, emissive)); m.position.set(x, y, z); m.scale.set(w, h, d); this.scene.add(m); return m;
  }
  /** Spots around the arena, kept clear of the middle and of the camera's view of it. */
  private around(n: number, rMin: number, rMax: number, fn: (x: number, z: number, i: number) => void) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, r = rMin + rnd() * (rMax - rMin);
      const x = Math.cos(a) * r * 1.3, z = Math.sin(a) * r;
      if (z > 4 && Math.abs(x) < 16) continue; // don't block the camera
      fn(x, z, i);
    }
  }
  private tree(x: number, z: number, leaves = '#3f9a3a', dark = '#2f7d2b', s = 1) {
    this.box(x, 1 * s, z, 0.6 * s, 2 * s, 0.6 * s, '#7a4a26');
    this.box(x, 2.6 * s, z, 2.4 * s, 1.6 * s, 2.4 * s, leaves);
    this.box(x, 3.7 * s, z, 1.5 * s, 1 * s, 1.5 * s, dark);
  }
  private sky(top: string, bottom: string, fog: string, near: number, far: number) {
    const c = document.createElement('canvas'); c.width = 2; c.height = 256;
    const g = c.getContext('2d')!; const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, top); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, 2, 256);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = tex;
    this.scene.fog = new THREE.Fog(fog, near, far);
  }
  private ground(c: string, spots: string) {
    this.groundCol = c;
    const g = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), mat(c)); g.rotation.x = -Math.PI / 2; this.scene.add(g);
    for (let i = 0; i < 160; i++) this.box((rnd() - 0.5) * 60, 0.01, (rnd() - 0.5) * 40, 0.6 + rnd() * 1.2, 0.02, 0.6 + rnd(), spots);
  }

  /** A farm field level: rows of its crop all around and behind the fight, on tilled soil. */
  private cropField(crop: Crop) {
    const C = CROPS[crop];
    this.sky('#6cc0ff', '#e3f4ff', '#e3f4ff', 30, 80);
    this.ground(C.soil, C.soil2);
    // the whole ground is the field: rows of crops run left to right everywhere, also right where the units stand
    // (they fight in the crops). Near the fight and in front of the camera tall crops come up to about the waist so
    // nobody is hidden. Drawn as 3 instanced meshes (furrows, stalks, tops) so it stays light on phones.
    const parts: Record<'soil' | 'plant' | 'top' | 'spud' | 'dirt' | 'leaf' | 'stem' | 'eye', number[][]> = { soil: [], plant: [], top: [], spud: [], dirt: [], leaf: [], stem: [], eye: [] };
    const tall = C.h > 0.6, step = crop === 'cabbage' ? 1.25 : crop === 'wheat' ? 0.55 : 0.9, row = crop === 'wheat' ? 0.9 : 1.5;
    for (let z = -30; z <= 14; z += row) {
      parts.soil.push([0, 0.06, z, 64, 0.12, row * 0.45]); // the ridge each row grows on
      for (let x = -32; x <= 32; x += step) {
        const near = Math.abs(z) < 6 && Math.abs(x) < 15, front = z > 5;
        const px = x + (rnd() - 0.5) * step * 0.4, pz = z + (rnd() - 0.5) * 0.15, j = rnd();
        if (front && Math.abs(x) < 14 && j < 0.35) continue; // a thinner foreground, so the view stays open
        if (crop === 'mud') { if (j < 0.2) parts.top.push([px, 0.03, pz + row / 2, 1, 0.04, 0.6]); continue; }
        const k = tall && (near || front) ? 0.45 : 1, h = C.h * k * (0.8 + j * 0.4);
        if (crop === 'potato') { // a real potato plant: a low bushy mound of oval leaflets on short stems, white flowers on some
          const sc = 0.85 + j * 0.35;
          parts.plant.push([px, 0.1 + 0.14 * sc, pz, 0.46 * sc, 0.28 * sc, 0.4 * sc]); // the dense dark heart of the bush
          for (let n = 0; n < 3; n++) { const a = rnd() * Math.PI * 2; parts.stem.push([px + Math.cos(a) * 0.08, 0.1 + 0.24 * sc, pz + Math.sin(a) * 0.08, 0.05, 0.48 * sc, 0.05, a]); }
          for (let n = 0; n < 6; n++) { // leaflets fanning out all round, some higher, some drooping lower at the edge
            const a = (n / 6) * Math.PI * 2 + rnd() * 0.6, r = (0.16 + rnd() * 0.14) * sc, y = 0.1 + (0.3 + rnd() * 0.24) * sc;
            parts.leaf.push([px + Math.cos(a) * r, y, pz + Math.sin(a) * r, 0.3 * sc, 0.045, 0.16 * sc, -a]);
          }
          parts.plant.push([px, 0.1 + 0.52 * sc, pz, 0.22 * sc, 0.06, 0.2 * sc, rnd() * 3]); // a little crown of leaves on top
          if (j > 0.62) for (let n = 0; n < 3; n++) { const fx = px + (rnd() - 0.5) * 0.24, fz = pz + (rnd() - 0.5) * 0.24, fy = 0.1 + 0.62 * sc + rnd() * 0.05; parts.top.push([fx, fy, fz, 0.09, 0.05, 0.09, rnd()]); parts.eye.push([fx, fy + 0.03, fz, 0.035, 0.03, 0.035]); }
          if (j > 0.78) for (let n = 1 + Math.floor(rnd() * 3); n > 0; n--) { // fully grown potatoes dug up beside some plants
            const sz = 0.22 + rnd() * 0.14, sx = px + (rnd() - 0.5) * 0.9, sz2 = pz + 0.35 + rnd() * 0.3, ry = rnd() * 3, w = sz * 1.25, hh = sz * 0.75;
            const v = Math.abs(Math.sin(sx * 12.9898 + sz2 * 78.233) * 43758.5453) % 1; // (its own look, without changing the rest of the field)
            if (v < 0.35) { // half buried: sunk to its middle, with a little ring of loose soil round it
              parts.spud.push([sx, 0, sz2, w, hh, sz, ry]);
              parts.dirt.push([sx, 0.02, sz2, w * 1.35, 0.05, sz * 1.35, ry]);
            } else {
              const y = 0.12 + sz * 0.35;
              parts.spud.push([sx, y, sz2, w, hh, sz, ry]);
              if (v < 0.7) { // still dirty: little dots of soil stuck on its top and sides
                const c = Math.cos(ry), s2 = Math.sin(ry), dot = Math.max(0.035, sz * 0.16);
                for (let n = 0; n < 6; n++) {
                  const q = (t: number) => Math.abs(Math.sin(sx * (31.7 + n * 7.3) + sz2 * (17.1 + t) + n * 3.9) * 24634.6345) % 1;
                  const lx = (q(1) - 0.5) * w * 0.8, lz = (q(2) - 0.5) * sz * 0.8, top = q(3) < 0.6; // on top, or on a side
                  const ly = top ? hh / 2 : (q(4) - 0.3) * hh * 0.6, ez = top ? lz : (q(5) < 0.5 ? -1 : 1) * sz / 2;
                  parts.dirt.push([sx + c * lx + s2 * ez, y + ly, sz2 - s2 * lx + c * ez, dot, dot, dot, ry]);
                }
              }
            }
          }
          continue;
        }
        parts.plant.push([px, h / 2 + 0.1, pz, C.w, h, C.w]);
        if (C.top) parts.top.push([px, h + 0.1 + C.tw / 2 - 0.05, pz, C.tw, crop === 'wheat' ? C.tw * 1.6 : C.tw, C.tw]);
      }
    }
    const o = new THREE.Object3D();
    const potato = crop === 'potato';
    for (const [k, c] of [['soil', C.soil2], ['plant', potato ? '#3f7a2e' : C.plant], ['top', C.top], ['spud', '#c89a58'], ['dirt', '#6e4a2c'], ['leaf', '#5fa040'], ['stem', '#4a8a34'], ['eye', '#f2c832']] as const) {
      const list = parts[k]; if (!list.length) continue;
      const im = new THREE.InstancedMesh(geo, mat(c), list.length);
      list.forEach(([x, y, z, w, h, d, ry], i) => { o.position.set(x, y, z); o.rotation.set(0, ry ?? 0, 0); o.scale.set(w, h, d); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
      this.scene.add(im);
    }
    this.around(6, 30, 36, (x, z) => this.tree(x, z));
  }

  /** Skull Rock: a huge skull-shaped crag rising out of the sea behind the fight, with dark eye sockets that glow faintly. */

  /** A river bog: everyone stands ankle deep in murky water, with muddy soil patches, lily pads (some with flowers),
   *  mushrooms on the mud and clumps of cattails all around, willow-ish trees behind. */
  private bog() {
    this.sky('#8ac8d8', '#dcecd0', '#c8dcc0', 26, 80);
    const mud = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), mat('#5a4a30')); mud.rotation.x = -Math.PI / 2; mud.position.y = -0.25; this.scene.add(mud);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshLambertMaterial({ color: '#4a8a7a', emissive: '#103a30', emissiveIntensity: 0.3, transparent: true, opacity: 0.62, depthWrite: false }));
    water.rotation.x = -Math.PI / 2; water.position.y = 0.4; water.renderOrder = 1; this.scene.add(water); // the units' feet are under it
    this.updaters.push((t) => { water.position.y = 0.4 + Math.sin(t * 1.2) * 0.015; });
    // soil patches sticking out of the water, mushrooms on some
    for (let i = 0; i < 26; i++) {
      const x = (rnd() - 0.5) * 50, z = -4 - rnd() * 24 + (i % 4 === 0 ? 14 : 0); if (Math.abs(x) < 12 && z > -6 && z < 5) continue;
      const w = 1.2 + rnd() * 2.2, d = 0.9 + rnd() * 1.6; this.box(x, 0.25, z, w, 0.56, d, rnd() > 0.5 ? '#6a5030' : '#7a5a36'); this.box(x, 0.54, z, w * 0.8, 0.04, d * 0.7, '#4f8a3a');
      if (rnd() < 0.55) for (let k = 0; k < 1 + Math.floor(rnd() * 3); k++) {
        const mx = x + (rnd() - 0.5) * w * 0.6, mz = z + (rnd() - 0.5) * d * 0.5, sc = 0.6 + rnd() * 0.7, cap = ['#c8323e', '#a8703a', '#e8d8b0'][Math.floor(rnd() * 3)];
        this.box(mx, 0.42 * sc + 0.46, mz, 0.12 * sc, 0.4 * sc, 0.12 * sc, '#f0e8d8'); this.box(mx, 0.66 * sc + 0.46, mz, 0.42 * sc, 0.14 * sc, 0.42 * sc, cap);
        if (cap === '#c8323e') this.box(mx + 0.08 * sc, 0.74 * sc + 0.46, mz, 0.08 * sc, 0.03, 0.08 * sc, '#ffffff');
      }
    }
    // lily pads floating on the water (a notch cut out), some with a pink flower
    for (let i = 0; i < 34; i++) {
      const x = (rnd() - 0.5) * 44, z = (rnd() - 0.5) * 30; if (Math.abs(x) < 12 && Math.abs(z) < 5) continue;
      const r = 0.4 + rnd() * 0.5, pad = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.04, 14, 1, false, 0.5, Math.PI * 2 - 0.6), mat(rnd() > 0.5 ? '#3a9a3a' : '#4aac44'));
      pad.position.set(x, 0.43, z); pad.rotation.y = rnd() * 6; this.scene.add(pad);
      if (rnd() < 0.3) { this.box(x, 0.52, z, 0.26, 0.14, 0.26, '#ff8ac8'); this.box(x, 0.58, z, 0.1, 0.06, 0.1, '#ffe27a'); }
    }
    // cattails: tall stalks with a brown top, in clumps
    for (let c = 0; c < 16; c++) {
      const cx = (rnd() - 0.5) * 50, cz = -5 - rnd() * 20 + (c % 3 === 0 ? 13 : 0); if (Math.abs(cx) < 12 && cz > -6 && cz < 5) continue;
      for (let k = 0; k < 5; k++) { const x = cx + (rnd() - 0.5) * 1.4, z = cz + (rnd() - 0.5) * 1, h = 1.4 + rnd() * 1.2; this.box(x, h / 2, z, 0.08, h, 0.08, '#5a8a2a'); this.box(x, h + 0.2, z, 0.16, 0.42, 0.16, '#6a4020'); this.box(x + 0.15, h * 0.6, z, 0.3, 0.05, 0.08, '#6a9a3a'); }
    }
    for (const [x, z, sc] of [[-16, -12, 1.1], [15, -14, 1.2], [-28, -20, 1.4], [26, -22, 1.3], [0, -26, 1.2]] as const) { // drooping willows
      this.box(x, 1.4 * sc, z, 0.7 * sc, 2.8 * sc, 0.7 * sc, '#6a4a2a'); this.box(x, 3.2 * sc, z, 3.4 * sc, 1.2 * sc, 3.4 * sc, '#5a9a4a');
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; this.box(x + Math.cos(a) * 1.5 * sc, 2 * sc, z + Math.sin(a) * 1.5 * sc, 0.3 * sc, 2 * sc, 0.3 * sc, '#6aaa52'); }
    }
    const fly = this.box(4, 1.6, -3, 0.08, 0.08, 0.08, '#ffffa0', '#ffff60'); this.updaters.push((t) => { fly.position.set(4 + Math.sin(t * 0.7) * 6, 1.4 + Math.sin(t * 2.3) * 0.4, -4 + Math.cos(t * 0.9) * 2); }); // a firefly
  }
  /** A flowing river: everyone stands knee deep in the stream itself, the water rushing past them (streaks of foam
   *  sliding along the surface), rocks with white water around them, a pebbly riverbed, grassy banks and trees behind. */
  private stream() {
    this.sky('#5ab4ff', '#e0f4ff', '#d8eef8', 30, 90);
    // the riverbed under the water (pebbles), then clear moving water over the units' feet
    const bed = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), mat('#6a7a6a')); bed.rotation.x = -Math.PI / 2; bed.position.y = -0.35; this.scene.add(bed);
    for (let i = 0; i < 90; i++) this.box((rnd() - 0.5) * 60, -0.3, (rnd() - 0.5) * 40, 0.2 + rnd() * 0.5, 0.08, 0.2 + rnd() * 0.4, ['#8a8a7a', '#a8a090', '#5a6a5a', '#7a7466'][i % 4]);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: '#3a8de0', emissive: '#103a70', emissiveIntensity: 0.35, transparent: true, opacity: 0.72, depthWrite: false }));
    water.rotation.x = -Math.PI / 2; water.position.y = 0.4; water.renderOrder = 1; this.scene.add(water); // up the units' legs
    // foam streaks flowing left to right, faster in the middle of the current
    const streaks: { m: THREE.Mesh; v: number }[] = [];
    for (let i = 0; i < 70; i++) {
      const z = -26 + rnd() * 40, m = this.box((rnd() - 0.5) * 80, 0.42, z, 1 + rnd() * 2.5, 0.02, 0.12, rnd() > 0.5 ? '#e8f6ff' : '#9ad0ff'); m.renderOrder = 2;
      streaks.push({ m, v: 3 + rnd() * 3 });
    }
    let last = 0;
    this.updaters.push((t) => { const dt = Math.min(0.1, t - last); last = t; for (const s of streaks) { s.m.position.x += s.v * dt; if (s.m.position.x > 40) s.m.position.x -= 80; } water.position.y = 0.4 + Math.sin(t * 2) * 0.015; });
    // rocks in the current with white water around them
    for (let i = 0; i < 12; i++) {
      const x = (rnd() - 0.5) * 50, z = rnd() > 0.35 ? -8 - rnd() * 14 : 8 + rnd() * 5, h = 0.5 + rnd() * 1.2;
      const r = this.box(x, h / 2 - 0.3, z, 1 + rnd() * 1.4, h, 0.9 + rnd(), rnd() > 0.5 ? '#7a7a86' : '#8c8c98'); r.rotation.y = rnd() * 3;
      const foam = this.box(x - 0.9, 0.43, z, 0.6, 0.05, 1.4, '#ffffff'); this.updaters.push((t) => { foam.scale.x = 0.6 + Math.sin(t * 6 + i) * 0.25; });
    }
    // banks and trees far behind
    const bank = new THREE.Mesh(new THREE.PlaneGeometry(400, 60), mat('#5fb048')); bank.rotation.x = -Math.PI / 2; bank.position.set(0, 0.55, -58); this.scene.add(bank);
    this.box(0, 0.25, -28.5, 400, 0.7, 0.8, '#c9b07a');
    this.around(30, 30, 44, (x, z) => { if (z < -30) this.tree(x, z); });
    for (const [x, z] of [[-13, -2.5], [13.5, -1.8]]) for (let k = 0; k < 4; k++) { const xx = x + (rnd() - 0.5) * 1.5, h = 1 + rnd(); this.box(xx, h / 2, z + (rnd() - 0.5), 0.08, h, 0.08, '#5a8a2a'); this.box(xx, h + 0.15, z, 0.14, 0.34, 0.14, '#6a4020'); } // a few reeds on the bar
  }

  private build(theme: Theme) {
    theme = (theme === 'riverisle' ? 'stream' : theme) as Theme; // every river level is fought standing in the flowing river (Level Editor ones too)
    seed = { meadow: 11, farm: 22, goblin: 33, bridge: 44, woods: 55, forest: 66, church: 77, beach: 88, castle: 99, barn: 101, chapel: 111, tent: 121, rocks: 131, island: 141, riverisle: 151, ship: 161, castlefield: 171, bog: 181, stream: 191, boat: 201 }[theme] + this.seedBump;
    const dusk = theme === 'church' && this.zone === 'dusk'; // the church fields next to the cemetery are at dusk (the fireflies' glow shows); the rest are in daytime
    const hemi = new THREE.HemisphereLight(dusk ? '#d8c8ff' : '#ffffff', dusk ? '#4a3a6a' : '#6a7a50', theme === 'woods' ? 1.3 : dusk ? 1.75 : 2.1);
    const sun = new THREE.DirectionalLight(theme === 'woods' || dusk ? '#c9b8ff' : '#fff3d6', theme === 'woods' ? 0.9 : dusk ? 1.0 : 1.5); sun.position.set(-6, 12, 8);
    this.scene.add(hemi, sun);
    const h0 = hemi.intensity, s0 = sun.intensity;
    const boost = () => { hemi.intensity = h0 * lightBoost(); sun.intensity = s0 * lightBoost(); };
    boost(); this.offBright = onBrightness(boost);

    if (theme === 'bog') this.bog();
    else if (theme === 'stream') this.stream();
    else if (theme === 'meadow') {
      this.sky('#5fb6ff', '#cdeeff', '#cdeeff', 30, 80);
      this.ground('#5fb048', '#6cc152');
      // about a third of the meadows are plain grass, without the coloured flowers (unless the name says flowers)
      const flowers = /daisy|flower|poppy|blossom|bloom|clover|bluebell|buttercup|lavender|rose|primrose|dandelion/.test(this.lname) || (this.levelId * 7 + 3) % 3 !== 0;
      if (flowers) for (let i = 0; i < 70; i++) { const x = (rnd() - 0.5) * 40, z = (rnd() - 0.5) * 22; if (Math.abs(z) < 4 && Math.abs(x) < 9) continue; this.box(x, 0.2, z, 0.25, 0.25, 0.25, ['#ff6fb5', '#ffd84a', '#ffffff', '#b98cff'][i % 4]); this.box(x, 0.06, z, 0.08, 0.2, 0.08, '#2f7d2b'); }
      this.around(26, 11, 22, (x, z) => this.tree(x, z));
    } else if (theme === 'farm' && this.crop) {
      this.cropField(this.crop);
    } else if (theme === 'farm') {
      this.sky('#6cc0ff', '#e3f4ff', '#e3f4ff', 30, 80);
      this.ground('#62b24a', '#58a040');
      if (this.pasture && !this.rowCrop) { // an animal pen: trampled patches and a feeding trough, the animals roam it
        for (const [x, z, w, d] of [[2, -11, 5, 3], [-3, -15, 4, 2.5], [7, -16, 3, 2]]) this.box(x, 0.02, z, w, 0.04, d, '#8a7a4a');
        this.box(11, 0.35, -8, 2.6, 0.5, 0.8, '#8a5a2a'); this.box(11, 0.58, -8, 2.3, 0.06, 0.55, '#d8c070'); this.box(-11, 0.4, -8, 1.2, 0.8, 1.2, '#9aa0aa'); this.box(-11, 0.78, -8, 1, 0.04, 1, '#4a8ad0');
      } else {
      for (let r = 0; r < 7; r++) this.box(-4 + r * 2.2, 0.15, -14, 1.2, 0.3, 10, '#7a4a26'); // crop rows
      // what grows in the rows comes from the level's name: neat spacing, nothing inside anything else
      const rc = this.rowCrop;
      for (let r = 0; r < 7; r++) for (let k = 0; k < 6; k++) {
        const x = -4 + r * 2.2, z = -18 + k * 1.6, j = rnd();
        if (rc === 'pumpkin' || rc === 'squash') { const s = 0.6 + j * 0.35; this.box(x, 0.3 + s * 0.4, z, s, s * 0.8, s, rc === 'squash' ? '#e8c84a' : j > 0.5 ? '#ff8a1c' : '#f07a14'); this.box(x, 0.35 + s * 0.85, z, 0.08, 0.2, 0.08, '#3f6a2a'); this.box(x + 0.35, 0.33, z + 0.5, 0.12, 0.04, 0.7, '#3f8a2a'); }
        else if (rc === 'carrot') { this.box(x, 0.4, z, 0.3, 0.2, 0.3, '#ff8a1c'); for (const d of [-0.12, 0, 0.12]) this.box(x + d, 0.75, z, 0.08, 0.5, 0.08, '#4aac44'); }
        else if (rc === 'turnip') { this.box(x, 0.42, z, 0.4, 0.3, 0.4, '#e8d8f0'); this.box(x, 0.48, z, 0.42, 0.12, 0.42, '#a85ab0'); this.box(x, 0.8, z, 0.3, 0.4, 0.1, '#4aac44'); }
        else if (rc === 'berr') { this.box(x, 0.75, z, 0.9, 0.9, 0.9, '#3f8a3a'); for (let b = 0; b < 4; b++) this.box(x + (rnd() - 0.5) * 0.8, 0.5 + rnd() * 0.6, z + 0.46, 0.12, 0.12, 0.05, '#5a3aa8'); }
        else if (rc === 'cabbage' || rc === 'lettuce') this.box(x, 0.55, z, 0.75, 0.55, 0.75, rc === 'cabbage' ? '#a8e07a' : '#7ad04a');
        else if (rc === 'corn') { this.box(x, 1.3, z, 0.15, 2.3, 0.15, '#6cc152'); this.box(x + 0.12, 1.5, z, 0.16, 0.5, 0.16, '#f2d04a'); }
        else this.box(x, 0.55, z, 0.5, 0.6, 0.5, '#6cc152');
      }
      }
      // barn
      this.box(-15, 2.5, -12, 7, 5, 6, '#c8323e'); this.box(-15, 1.6, -8.95, 2.6, 3.2, 0.1, '#ffffff'); this.box(-15, 1.6, -8.9, 2.2, 2.8, 0.1, '#8a1f2a');
      const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 4.4, 2.6, 4, 1), mat('#5a5a6e')); roof.rotation.y = Math.PI / 4; roof.scale.set(1.15, 1, 0.98); roof.position.set(-15, 6.3, -12); this.scene.add(roof);
      // fence along the back
      for (let x = -22; x <= 22; x += 2) this.box(x, 0.6, -6.5, 0.25, 1.2, 0.25, '#c8945a');
      this.box(0, 0.85, -6.5, 44, 0.18, 0.12, '#c8945a'); this.box(0, 0.45, -6.5, 44, 0.18, 0.12, '#c8945a');
      for (const [x, z] of [[9, -4.5], [11, -3.6], [-10, 5], [14, 3]]) { this.box(x, 0.55, z, 1.6, 1.1, 1.1, '#f2c84a'); this.box(x, 0.55, z, 1.65, 0.2, 1.15, '#c99a2a'); }
      this.around(14, 16, 26, (x, z) => this.tree(x, z));
    } else if (theme === 'goblin') {
      this.sky('#7fb0e0', '#e0e8d0', '#d8dcc0', 24, 70);
      this.ground('#6f8a3a', '#5e7a30');
      this.box(0, 0.025, 0, 60, 0.05, 5.5, '#a07a4a'); // dirt path
      for (const [x, z, c] of [[-8, -9, '#5e7a30'], [6, -10, '#8a5a2a'], [15, -6, '#5e7a30']] as const) {
        const tent = new THREE.Mesh(new THREE.ConeGeometry(2.4, 3.2, 4), mat(c)); tent.position.set(x, 1.6, z); tent.rotation.y = Math.PI / 4; this.scene.add(tent);
        this.box(x, 0.8, z + 1.75, 0.9, 1.4, 0.05, '#2a1a10');
      }
      // campfire
      this.box(-1, 0.15, -7, 1.6, 0.3, 0.4, '#6a4020'); this.box(-1, 0.15, -7, 0.4, 0.3, 1.6, '#6a4020');
      const fire = this.box(-1, 0.6, -7, 0.6, 0.8, 0.6, '#ff8a2a', '#ff5a00');
      this.updaters.push((t) => { fire.scale.y = 0.8 + Math.sin(t * 12) * 0.2; });
      this.around(24, 6, 22, (x, z) => { if (Math.abs(z) > 4) { if (rnd() > 0.5) this.box(x, 0.4, z, 0.9 + rnd(), 0.8, 0.9, '#8f8f9e'); else this.tree(x, z, '#4a7a2a', '#3a6420', 0.9); } });
    } else if (theme === 'bridge') {
      this.sky('#6cb8ff', '#d8f0ff', '#d8f0ff', 30, 80);
      this.groundY = 0;
      const water = new THREE.Mesh(new THREE.PlaneGeometry(200, 26), new THREE.MeshLambertMaterial({ color: '#3a8de0', emissive: '#103a70', emissiveIntensity: 0.4 }));
      water.rotation.x = -Math.PI / 2; water.position.y = -1.6; this.scene.add(water);
      for (const s of [-1, 1]) { const bank = new THREE.Mesh(new THREE.PlaneGeometry(200, 90), mat('#5fb048')); bank.rotation.x = -Math.PI / 2; bank.position.set(0, -0.2, s * 58); this.scene.add(bank); this.box(0, -0.9, s * 13.2, 200, 1.4, 0.6, '#c9b07a'); }
      // the bridge: planks, beams and rails
      for (let x = -14; x <= 14; x += 1) this.box(x, -0.15, 0, 0.92, 0.3, 7.5, x % 2 ? '#b07a44' : '#9a6a3a');
      for (const z of [-3.9, 3.9]) { this.box(0, 0.9, z, 29, 0.2, 0.2, '#7a4a26'); for (let x = -14; x <= 14; x += 3.5) this.box(x, 0.45, z, 0.3, 1.2, 0.3, '#7a4a26'); }
      for (let x = -12; x <= 12; x += 6) this.box(x, -1.2, 0, 0.6, 2, 0.6, '#6a4020');
      for (let i = 0; i < 8; i++) this.box((rnd() - 0.5) * 24, 0.06, (rnd() - 0.5) * 6, 0.5, 0.12, 0.14, '#efe8d8'); // bones
      this.around(24, 18, 30, (x, z) => { if (Math.abs(z) > 15) this.tree(x, z); });
      this.updaters.push((t) => { water.position.y = -1.6 + Math.sin(t) * 0.05; });
    } else if (theme === 'forest') {
      this.sky('#5aa0d8', '#bfe0c8', '#9cc8a8', 16, 50);
      this.ground('#3f8a36', '#357a2e');
      const pine = (x: number, z: number, h: number) => {
        this.box(x, h * 0.25, z, 0.6, h * 0.5, 0.6, '#5a3418');
        for (let k = 0; k < 3; k++) this.box(x, h * (0.45 + k * 0.2), z, (2.6 - k * 0.7) * h / 4, h * 0.22, (2.6 - k * 0.7) * h / 4, k % 2 ? '#2a6e2c' : '#1f5a24');
      };
      this.around(60, 12, 28, (x, z) => { if (rnd() > 0.35) pine(x, z, 4 + rnd() * 3); else this.tree(x, z, '#3a8a36', '#2a6e2c', 1.1); });
      for (let i = 0; i < 18; i++) { const x = (rnd() - 0.5) * 26, z = -4 - rnd() * 8; this.box(x, 0.15, z, 0.14, 0.3, 0.14, '#efe6d6'); this.box(x, 0.36, z, 0.45, 0.16, 0.45, '#e83a3a'); }
      for (let i = 0; i < 6; i++) this.box((rnd() - 0.5) * 20, 0.2, -5 - rnd() * 6, 2.2, 0.4, 0.5, '#6a4a2a'); // fallen logs
    } else if (theme === 'church') {
      // the fields around the old church, at dusk, with bright fireflies that light up the ground around them. What
      // else is there comes from the level's name, so no two look alike: a paved stone path only on "... Path"
      // levels, the church behind only on the one that names the chapel, standing stones, crosses, lanterns, a
      // spring, an orchard, mist, glowing flowers... and many are just an open field.
      const n = this.lname, v = this.variant, has = (re: RegExp) => re.test(n), zone = this.zone, night = zone === 'dusk';
      if (night) { // next to the cemetery: dim, at dusk
        const grass = [['#4e8a5a', '#447e50'], ['#5a8a4e', '#4e7e44'], ['#4a7e66', '#40725a']][v];
        this.sky(['#3a2a6a', '#2a2a5a', '#4a2a5a'][v], ['#c89ad8', '#a8b0e0', '#e0a0c0'][v], ['#8a78b0', '#7a80aa', '#a07898'][v], 24, 70);
        this.ground(grass[0], grass[1]);
        for (let i = 0; i < 60; i++) this.box((rnd() - 0.5) * 50, 0.02, (rnd() - 0.5) * 26, 0.8 + rnd() * 1.4, 0.02, 0.6 + rnd(), rnd() > 0.5 ? '#5a9a64' : '#3e7448'); // patchy grass
        // the edge of the cemetery: a few bare dead trees and old graves at the back
        for (const x of [-15, 11, 19]) { const h = 2.6 + rnd(); this.box(x, h / 2, -10 - rnd() * 3, 0.35, h, 0.35, '#4a3a34'); const b = this.box(x + 0.6, h * 0.8, -10.5, 1.4, 0.18, 0.18, '#4a3a34'); b.rotation.z = 0.6; }
        for (let i = 0; i < 5; i++) { const g = this.box(-10 + i * 5 + rnd() * 2, 0.45, -12 - rnd() * 2, 0.8, 0.9, 0.22, '#7a7884'); g.rotation.z = (rnd() - 0.5) * 0.3; }
      } else { // daytime: bright sky, fresh green grass
        const grass = zone === 'near' ? ['#6cbc58', '#62b04e'] : zone === 'far' ? ['#70c456', '#64b84a'] : ['#66b652', '#5caa48'];
        this.sky(['#5fb6ff', '#6ac0ff', '#58aef8'][v], '#d8f0ff', '#d0ecff', 30, 85);
        this.ground(grass[0], grass[1]);
        for (let i = 0; i < 60; i++) this.box((rnd() - 0.5) * 50, 0.02, (rnd() - 0.5) * 26, 0.8 + rnd() * 1.4, 0.02, 0.6 + rnd(), rnd() > 0.5 ? '#78c862' : '#5aa848'); // patchy grass
        if (zone === 'near') { // right by the old church: its tidy gardens, low stone walls, trimmed hedges, flower beds and a bench
          for (const sd of [-1, 1]) for (let x = 4; x < 22; x += 1.2) this.box(sd * x, 0.35, -8.5 + (rnd() - 0.5) * 0.1, 1.15, 0.7, 0.7, rnd() > 0.5 ? '#a8a49a' : '#98948a');
          for (const x of [-18, -12, 12, 18]) { this.box(x, 0.6, 6.5, 2.4, 1.2, 1.2, '#3e8a3a'); this.box(x, 1.25, 6.5, 2.2, 0.1, 1, '#4a9a44'); }
          for (const [x, z] of [[-9, -6], [9, -6]]) { this.box(x, 0.12, z, 4, 0.24, 1.4, '#6a4a2a'); for (let k = 0; k < 10; k++) this.box(x - 1.7 + (k % 5) * 0.85, 0.34, z - 0.35 + Math.floor(k / 5) * 0.7, 0.3, 0.3, 0.3, ['#ff6fb5', '#ffd84a', '#ffffff', '#ff8a4a', '#b98cff'][k % 5]); }
          this.box(0, 0.45, -7.4, 2.6, 0.12, 0.7, '#8a5a30'); this.box(0, 0.8, -7.75, 2.6, 0.6, 0.1, '#8a5a30'); for (const x of [-1.1, 1.1]) this.box(x, 0.2, -7.4, 0.12, 0.4, 0.6, '#5a3a1c');
        } else if (zone === 'mid') { // out in the fields between: a wooden fence along the back, wildflowers, bushes and a haystack or two
          for (let x = -24; x <= 24; x += 2.2) { this.box(x, 0.55, -8.2, 0.16, 1.1, 0.16, '#8a6236'); }
          for (const y of [0.4, 0.85]) this.box(0, y, -8.2, 48, 0.1, 0.08, '#9a7040');
          for (let i = 0; i < 70; i++) { const x = (rnd() - 0.5) * 42, z = (rnd() - 0.5) * 20; if (Math.abs(z) < 3.5 && Math.abs(x) < 9) continue; this.box(x, 0.16, z, 0.2, 0.2, 0.2, ['#ffffff', '#ffd84a', '#ff9ad0', '#9ac8ff'][i % 4]); this.box(x, 0.05, z, 0.06, 0.16, 0.06, '#3a8a32'); }
          for (const [x, z] of [[-16, -4], [15, -5], [-19, 5], [18, 6]]) this.box(x, 0.55, z, 1.6, 1.1, 1.4, '#3f8a3a');
          for (const x of v ? [-12, 13] : [12]) { const hay = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.4, 12), mat('#e0c060')); hay.rotation.z = Math.PI / 2; hay.position.set(x, 0.9, -11); this.scene.add(hay); }
        } else { // very far from the church: rolling green hills, a pond and more trees
          for (let i = 0; i < 5; i++) { const hill = new THREE.Mesh(new THREE.SphereGeometry(9 + rnd() * 5, 16, 10), mat(i % 2 ? '#5aaa46' : '#64b44e')); hill.scale.y = 0.35; hill.position.set(-30 + i * 15 + rnd() * 4, -1.5, -26 - rnd() * 6); this.scene.add(hill); }
          const pond = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.04, 20), new THREE.MeshLambertMaterial({ color: '#4aa0e0', emissive: '#1a4a80', emissiveIntensity: 0.25 }));
          pond.scale.set(3.6, 1, 1.8); pond.position.set(v === 1 ? 12 : -12, 0.04, -6.5); this.scene.add(pond);
          for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; this.box(pond.position.x + Math.cos(a) * 3.7, 0.25, -6.5 + Math.sin(a) * 1.9, 0.12, 0.5, 0.12, '#4a8a2a'); } // reeds
          this.around(12, 12, 20, (x, z) => this.tree(x, z, '#3f9a3a', '#2f7d2b', 1.1));
          for (let i = 0; i < 40; i++) { const x = (rnd() - 0.5) * 40, z = (rnd() - 0.5) * 20; if (Math.abs(z) < 3.5 && Math.abs(x) < 9) continue; this.box(x, 0.14, z, 0.18, 0.18, 0.18, ['#ffd84a', '#ffffff'][i % 2]); }
        }
      }
      for (let i = 0; i < 40; i++) { const x = (rnd() - 0.5) * 36, z = (rnd() - 0.5) * 18; this.box(x, 0.15, z, 0.08, 0.3, 0.08, '#3a6a40'); } // tufts
      if (has(/path/)) { // a paved path: worn grey cobbles across the field
        for (let x = -24; x < 24; x += 0.9) for (let z = -1.3; z < 1.3; z += 0.9) if (rnd() > 0.08) this.box(x + rnd() * 0.08, 0.025, z + rnd() * 0.08, 0.8, 0.05, 0.8, ['#9a96a4', '#8a8696', '#a8a4b0'][Math.floor(rnd() * 3)]);
      } else if (has(/road|way|lane/)) { // a dirt track
        this.box(0, 0.02, 0.3, 50, 0.02, 2.4, '#6a5a44'); for (const z of [-0.4, 1]) this.box(0, 0.035, z, 50, 0.02, 0.25, '#5a4a36');
      }
      if (has(/chapel/)) { // the old church, behind the field: white walls, red roof, a steeple with a golden cross, warm lit windows
        const cz = -22, k = 0.75;
        this.box(0, 3 * k, cz, 9 * k, 6 * k, 8 * k, '#e4dccc');
        const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 6.6 * k, 3.4 * k, 4, 1), mat('#9a2a36')); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 1.25); roof.position.set(0, 7.7 * k, cz); this.scene.add(roof);
        this.box(0, 7 * k, cz + 4.4 * k, 2.4 * k, 9 * k, 2.4 * k, '#e4dccc');
        const spire = new THREE.Mesh(new THREE.ConeGeometry(1.9 * k, 3.4 * k, 4), mat('#9a2a36')); spire.rotation.y = Math.PI / 4; spire.position.set(0, 13.2 * k, cz + 4.4 * k); this.scene.add(spire);
        this.box(0, 16 * k, cz + 4.4 * k, 0.3, 1.6 * k, 0.3, '#ffd84a', '#c09000'); this.box(0, 16.3 * k, cz + 4.4 * k, 1, 0.3, 0.3, '#ffd84a', '#c09000');
        this.box(0, 1.5 * k, cz + 5.65 * k, 2 * k, 3 * k, 0.2, '#5a3418');
        for (const x of [-3, 3]) this.box(x * k, 3.5 * k, cz + 4.05 * k, 1.2 * k, 2 * k, 0.15, '#ffd87a', '#ffb030');
        for (let z = -15; z < -1.3; z += 0.9) this.box(0, 0.025, z, 1.6, 0.05, 0.8, rnd() > 0.5 ? '#9a96a4' : '#8a8696'); // the walk up to its door
      }
      if (has(/cross|grave|rest|abbey/)) { // old stone crosses and gravestones, leaning, mossy
        for (let i = 0; i < 9; i++) { const x = (rnd() - 0.5) * 32, z = -5 - rnd() * 7; const c = rnd() > 0.5;
          const g = this.box(x, c ? 0.8 : 0.5, z, c ? 0.3 : 0.9, c ? 1.6 : 1, c ? 0.3 : 0.25, '#a8a4b0'); g.rotation.z = (rnd() - 0.5) * 0.25;
          if (c) this.box(x, 1.2, z, 1, 0.28, 0.3, '#a8a4b0'); this.box(x, 0.05, z + 0.1, 0.9, 0.1, 0.5, '#5a8a4a'); }
      }
      if (has(/stone|circle|halo|hill/)) { // a ring of tall standing stones on the field
        for (let i = 0; i < 9; i++) { const a = Math.PI * (0.08 + (i / 8) * 0.84), h = 1.8 + rnd() * 1.4; const st = this.box(-Math.cos(a) * 12, h / 2, -5 - Math.sin(a) * 5, 1, h, 0.7, '#8a8a9a'); st.rotation.y = a; if (i % 3 === 1) this.box(-Math.cos(a) * 12, h + 0.15, -5 - Math.sin(a) * 5, 0.3, 0.3, 0.3, '#c8a8ff', '#8a4aff'); } // an arc of standing stones behind, some with a glowing rune
      }
      if (has(/lantern|candle|evensong|bell/)) { // lanterns on posts around the field
        for (let x = -20; x <= 20; x += 6.5) if (Math.abs(x) > 3) for (const z of [-3.6, 4.6]) { this.box(x, 0.9, z, 0.18, 1.8, 0.18, '#3a2a20'); this.box(x, 1.95, z, 0.45, 0.5, 0.45, '#ffe08a', '#ffb030'); }
      }
      if (has(/spring|dew|bank/)) { // a little glowing spring
        const w = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.04, 18), new THREE.MeshLambertMaterial({ color: '#7ab8e0', emissive: '#3a6aa0', emissiveIntensity: 0.6 }));
        w.scale.set(4, 1, 2); w.position.set(-9, 0.04, -7); this.scene.add(w);
        for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; this.box(-9 + Math.cos(a) * 4.1, 0.15, -7 + Math.sin(a) * 2.1, 0.6, 0.3, 0.5, '#8a8a96'); }
      }
      if (has(/grove|orchard|glade|moth|sacred/)) { // a ring of old trees close around
        this.around(10, 11, 16, (x, z) => { if (z < 0 || Math.abs(x) > 12) this.tree(x, z, v ? '#5a8a5a' : '#3a6e5a', '#2a5446', 1.2); });
      }
      if (has(/mist|whisper|wisp|twilight|dusk|moonlit|silver/)) { // low drifting mist
        const fogM = new THREE.MeshBasicMaterial({ color: '#d8ccf0', transparent: true, opacity: 0.18, depthWrite: false });
        for (let i = 0; i < 8; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(14, 4), fogM); f.rotation.x = -Math.PI / 2; f.position.set((rnd() - 0.5) * 36, 0.3 + rnd() * 0.3, (rnd() - 0.5) * 16); this.scene.add(f); const ph = rnd() * 6; this.updaters.push((t) => { f.position.x += Math.sin(t * 0.3 + ph) * 0.004; }); }
      }
      if (has(/meadow|field|lawn|green|lavender|nightbloom|pasture|shimmer|glow/) || v === 0) { // glowing flowers in the grass
        const cols = has(/lavender/) ? [['#b48aff', '#5a3a9a']] : [['#c9a8ff', '#5a3a9a'], ['#9ad8ff', '#2a6a9a'], ['#ffffff', '#8a8a9a'], ['#ffb8e8', '#9a3a7a']];
        for (let i = 0; i < 80; i++) { const x = (rnd() - 0.5) * 40, z = (rnd() - 0.5) * 20; if (Math.abs(z) < 2 && has(/path|road|way|lane/)) continue; const c = cols[i % cols.length]; this.box(x, 0.06, z, 0.06, 0.18, 0.06, '#2f6a36'); this.box(x, 0.2, z, 0.2, 0.2, 0.2, c[0], c[1]); }
      }
      if (has(/psalm|prayer|angel/)) { // a stone angel statue
        this.box(9, 0.4, -7, 1.4, 0.8, 1.4, '#8a8a96'); this.box(9, 1.5, -7, 0.7, 1.4, 0.5, '#b8b4c0'); this.box(9, 2.45, -7, 0.5, 0.5, 0.5, '#b8b4c0');
        for (const sd of [-1, 1]) { const w = this.box(9 + sd * 0.6, 1.8, -7.2, 0.8, 1.1, 0.12, '#c8c4d0'); w.rotation.y = sd * 0.5; }
      }
      this.around(18, 16, 28, (x, z) => (night ? this.tree(x, z, '#3a6e5a', '#2a5446', 1) : this.tree(x, z)));
      // fireflies (only at dusk, next to the cemetery): bright little glows that drift and blink; a few carry a real light that lights the ground under them
      if (night) {
      const flies: { sp: THREE.Sprite; x: number; y: number; z: number; ph: number; light?: THREE.PointLight }[] = [];
      for (let i = 0; i < 34; i++) {
        const sp = this.sprite('orb', i % 3 ? '#fff27a' : '#c8ff8a', 0.42); (sp.material as THREE.SpriteMaterial).depthTest = true; sp.renderOrder = 2;
        const f = { sp, x: (rnd() - 0.5) * 34, y: 0.6 + rnd() * 2.6, z: (rnd() - 0.5) * 16 - 2, ph: rnd() * 10 } as (typeof flies)[number];
        if (i < 3) { f.light = new THREE.PointLight('#ffe680', 2.2, 7, 1.6); this.scene.add(f.light); }
        this.scene.add(sp); flies.push(f);
      }
      this.updaters.push((t) => {
        for (const f of flies) {
          const x = f.x + Math.sin(t * 0.5 + f.ph) * 1.6, y = f.y + Math.sin(t * 1.3 + f.ph * 2) * 0.35, z = f.z + Math.cos(t * 0.4 + f.ph) * 1.2;
          f.sp.position.set(x, y, z);
          const glow = 0.55 + 0.45 * Math.max(0, Math.sin(t * 2.2 + f.ph * 3)); // blinking
          (f.sp.material as THREE.SpriteMaterial).opacity = glow; f.sp.scale.setScalar(0.3 + glow * 0.22);
          if (f.light) { f.light.position.set(x, y, z); f.light.intensity = 2.2 * glow; }
        }
      });
      }
    } else if (theme === 'beach') {
      this.sky('#4ab0ff', '#d8f4ff', '#d8f4ff', 30, 90);
      const sand = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), mat('#ecd79a')); sand.rotation.x = -Math.PI / 2; this.scene.add(sand);
      for (let i = 0; i < 90; i++) this.box((rnd() - 0.5) * 50, 0.01, (rnd() - 0.5) * 30, 0.5 + rnd(), 0.02, 0.5 + rnd(), '#e2cb8a');
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(200, 80), new THREE.MeshLambertMaterial({ color: '#2f9ae0', emissive: '#0a3a70', emissiveIntensity: 0.3 }));
      sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.06, -48); this.scene.add(sea);
      const foam = this.box(0, 0.08, -8.2, 200, 0.05, 0.8, '#ffffff');
      this.updaters.push((t) => { foam.position.z = -8.2 + Math.sin(t * 1.2) * 0.5; sea.position.y = 0.06 + Math.sin(t) * 0.03; });
      const palm = (x: number, z: number) => {
        for (let k = 0; k < 6; k++) this.box(x + k * 0.12, 0.4 + k * 0.8, z, 0.45, 0.8, 0.45, k % 2 ? '#9a6a3a' : '#b07a44');
        const top = new THREE.Vector3(x + 0.7, 5, z);
        for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; const leaf = this.box(top.x + Math.cos(a) * 1.1, top.y - 0.2, top.z + Math.sin(a) * 1.1, 2.4, 0.15, 0.6, '#2fa040'); leaf.rotation.y = -a; leaf.rotation.z = 0.3; }
        this.box(top.x, top.y - 0.4, top.z, 0.4, 0.4, 0.4, '#6a4a2a');
      };
      for (const [x, z] of [[-11, -5], [-14, 2], [12, -4], [15, 3], [-7, -7], [8, -7]]) palm(x, z);
      // shipwreck: a broken hull and a mast
      this.box(6, 0.8, -12, 7, 1.6, 3, '#6a4020'); this.box(6, 1.8, -12, 6, 0.4, 2.6, '#7a4a26'); const mast = this.box(7, 3.5, -12, 0.3, 5, 0.3, '#5a3418'); mast.rotation.z = 0.35;
      for (const [x, z] of [[-4, -6], [10, 5], [-12, 6]]) { this.box(x, 0.4, z, 0.9, 0.8, 0.9, '#a0703a'); this.box(x, 0.4, z, 0.95, 0.15, 0.95, '#6a4020'); }
      for (let i = 0; i < 10; i++) this.box((rnd() - 0.5) * 24, 0.05, (rnd() - 0.5) * 10, 0.35, 0.1, 0.35, ['#ff8a6a', '#ffe0f0', '#ffffff'][i % 3]); // shells
    } else if (theme === 'castle') {
      this.sky('#6aa8e8', '#e0ecff', '#dfe8f4', 30, 80);
      const yard = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), mat('#8c8c98')); yard.rotation.x = -Math.PI / 2; this.scene.add(yard);
      for (let x = -20; x < 20; x += 1.5) for (let z = -12; z < 10; z += 1.5) if (rnd() > 0.45) this.box(x + rnd() * 0.15, 0.01, z + rnd() * 0.15, 1.3, 0.02, 1.3, rnd() > 0.5 ? '#9a9aa6' : '#80808c');
      this.box(0, 0.025, 0, 3.2, 0.05, 24, '#a82a3a'); // royal carpet
      // walls with battlements, towers, banners, a throne
      this.box(0, 3, -12, 40, 6, 1.5, '#9a9aaa');
      for (let x = -19; x <= 19; x += 2) this.box(x, 6.4, -12, 1, 0.8, 1.5, '#9a9aaa');
      for (const x of [-16, 16]) {
        const tw = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 10, 10), mat('#b0b0c0')); tw.position.set(x, 5, -12); this.scene.add(tw);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(2.8, 3.2, 10), mat('#3a5ad8')); cone.position.set(x, 11.6, -12); this.scene.add(cone);
        this.box(x, 14, -12, 0.15, 1.6, 0.15, '#3a2a20'); const flag = this.box(x + 0.6, 14.4, -12, 1.1, 0.7, 0.05, '#ff4a5a');
        this.updaters.push((t) => { flag.rotation.y = Math.sin(t * 3 + x) * 0.3; });
      }
      for (const x of [-8, -3, 3, 8]) { this.box(x, 3.4, -11.2, 1.6, 3.4, 0.1, '#a82a3a'); this.box(x, 3.6, -11.15, 0.6, 0.6, 0.05, '#ffd84a'); }
      this.box(0, 0.6, -10, 3, 1.2, 2, '#7a5a3a'); this.box(0, 1.8, -10.7, 2.4, 2.6, 0.5, '#ffd84a', '#806000'); this.box(0, 1.3, -10, 2, 0.3, 1.4, '#a82a3a'); // throne
      for (const x of [-6, 6]) { this.box(x, 1.2, -6, 0.8, 2.4, 0.8, '#7a7a8a'); this.box(x, 2.6, -6, 0.5, 0.5, 0.5, '#ff8a2a', '#ff5a00'); }
    } else if (theme === 'castlefield') {
      // the fields around the castle: dark grey-green grass like on the map, trees, the castle far away behind.
      // Each level is one of three: a grassy field, a damp one (puddles, darker grass) or a muddy one.
      const v = this.variant, damp = v === 1, muddy = v === 2;
      this.sky(damp ? '#8a9aa8' : '#9ab0c8', damp ? '#c8d0d4' : '#dde4e8', damp ? '#b4bcc0' : '#c4ccd0', 26, damp ? 62 : 72);
      this.ground(damp ? '#7e8c70' : '#8a9878', damp ? '#748266' : '#96a484');
      for (let i = 0; i < 70; i++) this.box((rnd() - 0.5) * 50, 0.02, (rnd() - 0.5) * 26, 0.8 + rnd() * 1.4, 0.02, 0.6 + rnd(), rnd() > 0.5 ? '#9eac8e' : '#7c8a6c'); // patchy grass
      for (let i = 0; i < 50; i++) { const x = (rnd() - 0.5) * 36, z = (rnd() - 0.5) * 18; this.box(x, 0.15, z, 0.08, 0.3, 0.08, '#6a7a4e'); } // tufts
      if (muddy) {
        for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.04, 12), mat(i % 2 ? '#5a4632' : '#4e3c2a')); m.scale.set(1 + rnd() * 2.2, 1, 0.6 + rnd() * 1.2); m.position.set((rnd() - 0.5) * 30, 0.03, (rnd() - 0.5) * 14); this.scene.add(m); }
        this.box(0, 0.035, 0.5, 34, 0.02, 2.6, '#5a4632'); // a muddy cart track
        for (const z of [-0.2, 1.2]) this.box(0, 0.05, z, 34, 0.02, 0.3, '#463626'); // wheel ruts
      }
      if (damp) {
        const pud = new THREE.MeshLambertMaterial({ color: '#7a92a8', emissive: '#2a3a4a', emissiveIntensity: 0.3 });
        for (let i = 0; i < 12; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.03, 14), pud); p.scale.set(0.8 + rnd() * 1.6, 1, 0.5 + rnd()); p.position.set((rnd() - 0.5) * 30, 0.03, (rnd() - 0.5) * 14); this.scene.add(p); }
      } else for (let i = 0; i < 4; i++) this.box(-24 + i * 16, 15 + rnd() * 2, -40, 7, 1.6, 3, '#ffffff');
      // the castle far away: walls with battlements, two towers with blue roofs and flags
      const cz = -17, cs = 0.85;
      this.box(0, 3 * cs, cz, 22 * cs, 6 * cs, 2, '#9a9aaa');
      for (let x = -10; x <= 10; x += 2) this.box(x * cs, 6.4 * cs, cz, 1 * cs, 0.8 * cs, 2, '#9a9aaa');
      this.box(0, 1.6 * cs, cz + 1.05, 3 * cs, 3.2 * cs, 0.1, '#4a3020');
      for (const x of [-12, 12]) {
        const tw = new THREE.Mesh(new THREE.CylinderGeometry(1.8 * cs, 2 * cs, 10 * cs, 10), mat('#b0b0c0')); tw.position.set(x * cs, 5 * cs, cz); this.scene.add(tw);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(2.4 * cs, 3 * cs, 10), mat('#3a5ad8')); cone.position.set(x * cs, 11.5 * cs, cz); this.scene.add(cone);
        this.box(x * cs, 13.8 * cs, cz, 0.15, 1.6 * cs, 0.15, '#3a2a20'); const flag = this.box(x * cs + 1, 14.2 * cs, cz, 1.6, 1, 0.05, '#ff4a5a');
        this.updaters.push((t) => { flag.rotation.y = Math.sin(t * 3 + x) * 0.3; });
      }
      const keep = this.box(0, 9 * cs, cz - 3, 8 * cs, 8 * cs, 6, '#a4a4b4'); keep.castShadow = false;
      for (let x = -3; x <= 3; x += 2) this.box(x * cs, 13.4 * cs, cz - 3, 1 * cs, 0.8 * cs, 6, '#a4a4b4');
      // trees around the field, a fence, a cart, hay
      this.around(22, 14, 28, (x, z) => { if (z > -11 || Math.abs(x) > 15) this.tree(x, z, damp ? '#3a7a3a' : '#4a8a3a', damp ? '#2a5e2c' : '#3a6e2e', 1); });
      for (let x = -20; x <= 20; x += 2.2) this.box(x, 0.55, -8.5, 0.22, 1.1, 0.22, '#6a5038');
      this.box(0, 0.8, -8.5, 41, 0.14, 0.1, '#6a5038'); this.box(0, 0.4, -8.5, 41, 0.14, 0.1, '#6a5038');
      this.box(14, 0.7, -6, 3, 0.6, 1.6, '#7a4a26'); for (const dx of [-1.1, 1.1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.15, 10), mat('#4a3020')); w.rotation.x = Math.PI / 2; w.position.set(14 + dx, 0.5, -5.1); this.scene.add(w); }
      if (!damp) for (const [x, z] of [[-14, -6], [-12.6, -6.4]]) { this.box(x, 0.5, z, 1.4, 1, 1, '#c9a84a'); this.box(x, 0.5, z, 1.45, 0.18, 1.05, '#a08030'); }
      for (let i = 0; i < 6; i++) this.box((rnd() - 0.5) * 28, 0.2, -4 - rnd() * 4, 0.6, 0.4, 0.5, '#8a8a96'); // stones
    } else if (theme === 'barn' || theme === 'chapel' || theme === 'tent') {
      // indoors: a floor, a back wall and two side walls (the camera looks in through the open front)
      const indoor = { barn: ['#4a3420', '#a0703a', '#8a5a2a', '#9a2a30', 40, 90], chapel: ['#3a3a4a', '#b8b0a0', '#a8a090', '#e8e0d0', 40, 90], tent: ['#4a3818', '#8a6a3a', '#7a5a2a', '#b08a50', 40, 90] }[theme] as [string, string, string, string, number, number];
      this.sky(indoor[0], indoor[0], indoor[0], indoor[4], indoor[5]);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), mat(indoor[1])); floor.rotation.x = -Math.PI / 2; this.scene.add(floor);
      if (theme === 'barn') {
        for (let x = -22; x <= 22; x += 1.4) this.box(x, 0.01, -2, 1.3, 0.02, 30, rnd() > 0.5 ? '#a0703a' : '#8f6232'); // floor boards
        for (let x = -22; x <= 22; x += 1.2) this.box(x, 5, -12, 1.15, 10, 0.4, rnd() > 0.5 ? '#9a2a30' : '#8a2228'); // red plank wall
        for (const s of [-1, 1]) for (let z = -12; z <= 8; z += 1.2) this.box(s * 21, 5, z, 0.4, 10, 1.15, rnd() > 0.5 ? '#9a2a30' : '#8a2228');
        for (const y of [3.4, 7]) this.box(0, y, -11.7, 44, 0.4, 0.3, '#5a3418'); // cross beams
        for (const x of [-12, 12]) this.box(x, 5, -11, 0.6, 10, 0.6, '#5a3418');
        this.box(0, 8.6, -6, 44, 0.5, 0.5, '#5a3418'); // roof beam
        // hay bales, hay piles, stalls, a lantern, a pitchfork
        for (const [x, z] of [[-13, -8], [-11.4, -8], [-12.2, -8.6], [13, -9], [14.6, -8], [-16, 2], [16, 3]]) { this.box(x, 0.55, z, 1.6, 1.1, 1.1, '#f2c84a'); this.box(x, 0.55, z, 1.65, 0.2, 1.15, '#c99a2a'); }
        this.box(-12.2, 1.65, -8.3, 1.6, 1.1, 1.1, '#f2c84a');
        for (let i = 0; i < 30; i++) this.box((rnd() - 0.5) * 34, 0.04, -4 - rnd() * 7, 0.6, 0.06, 0.2, '#e8c050'); // loose straw
        for (const x of [-6, -2, 2, 6]) { this.box(x, 0.8, -10, 0.25, 1.6, 3.6, '#7a4a26'); this.box(x + 2, 1.2, -8.3, 4, 0.2, 0.2, '#7a4a26'); }
        this.box(0, 6.6, -6, 0.05, 1.6, 0.05, '#3a2a20'); const lamp = this.box(0, 5.6, -6, 0.5, 0.6, 0.5, '#ffcc66', '#ff9a20');
        const glow = new THREE.PointLight('#ffb050', 2.5, 18); glow.position.set(0, 5, -5); this.scene.add(glow);
        this.updaters.push((t) => { glow.intensity = 2.3 + Math.sin(t * 7) * 0.2; lamp.rotation.z = Math.sin(t * 1.5) * 0.08; });
        const fork = this.box(17, 1.4, -10.5, 0.12, 2.8, 0.12, '#8a5a2a'); fork.rotation.z = 0.25;
      } else if (theme === 'chapel') {
        for (let x = -22; x < 22; x += 1.5) for (let z = -12; z < 10; z += 1.5) this.box(x, 0.01, z, 1.42, 0.02, 1.42, (Math.round(x / 1.5) + Math.round(z / 1.5)) % 2 ? '#bcb4a4' : '#a8a090');
        this.box(0, 0.025, -1, 3, 0.05, 22, '#a82a3a'); // aisle carpet
        this.box(0, 6, -12, 44, 12, 0.6, '#e8e0d0'); for (const s of [-1, 1]) this.box(s * 21, 6, -2, 0.6, 12, 22, '#ddd4c2');
        // stained glass windows, each a little grid of colours
        const glass = ['#ff5a6a', '#5ab0ff', '#ffd84a', '#6ad070', '#c87aff'];
        for (const wx of [-12, -6, 6, 12]) { this.box(wx, 5.5, -11.65, 2.4, 4.4, 0.1, '#5a4a3a'); for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) { const c = glass[(i + j + wx) & 3 ? (i * 2 + j) % 5 : 2]; this.box(wx - 0.75 + i * 0.75, 3.8 + j * 0.85, -11.6, 0.65, 0.75, 0.05, c, c); } this.box(wx, 8, -11.62, 1.6, 0.6, 0.05, '#ffd84a', '#a07a00'); }
        for (const s of [-1, 1]) for (const z of [-7, -1, 5]) { this.box(s * 20.6, 5.5, z, 0.1, 3.4, 1.6, '#5a4a3a'); this.box(s * 20.55, 5.5, z, 0.05, 3, 1.3, glass[(z + 7 + (s > 0 ? 2 : 0)) % 5], glass[(z + 7 + (s > 0 ? 2 : 0)) % 5]); }
        // altar, golden cross, candles
        this.box(0, 0.25, -9.5, 8, 0.5, 4, '#bcb4a4'); this.box(0, 1.1, -10, 4, 1.2, 1.4, '#efe6d6'); this.box(0, 1.75, -10, 4.2, 0.1, 1.5, '#a82a3a');
        this.box(0, 4.2, -11.4, 0.4, 3.6, 0.3, '#ffd84a', '#a07a00'); this.box(0, 5, -11.4, 2, 0.4, 0.3, '#ffd84a', '#a07a00');
        const flames: THREE.Mesh[] = [];
        for (const x of [-1.6, -0.8, 0.8, 1.6]) { this.box(x, 2.1, -10, 0.15, 0.6, 0.15, '#fff6e0'); flames.push(this.box(x, 2.5, -10, 0.12, 0.22, 0.12, '#ffcc44', '#ff9a00')); }
        for (const s of [-1, 1]) for (const z of [-8, -6]) { this.box(s * 16, 0.6, z, 0.3, 1.2, 0.3, '#c8a050'); flames.push(this.box(s * 16, 1.4, z, 0.2, 0.35, 0.2, '#ffcc44', '#ff9a00')); }
        this.updaters.push((t) => flames.forEach((f, i) => { f.scale.y = 0.8 + Math.sin(t * 11 + i) * 0.25; }));
        // pews along the sides, out of the fight
        for (const s of [-1, 1]) for (const z of [-6.5, -4, -1.5, 1, 3.5]) { this.box(s * 16.5, 0.45, z, 5, 0.15, 1.1, '#7a4a26'); this.box(s * 16.5, 0.9, z - 0.5, 5, 0.9, 0.15, '#6a4020'); for (const e of [-2.4, 2.4]) this.box(s * 16.5 + e, 0.4, z, 0.15, 0.8, 1.1, '#6a4020'); }
        for (const s of [-1, 1]) this.box(s * 13, 6, -11, 1.2, 12, 1.2, '#cfc6b4'); // pillars
      } else {
        for (let i = 0; i < 60; i++) this.box((rnd() - 0.5) * 40, 0.01, (rnd() - 0.5) * 22, 0.6 + rnd(), 0.02, 0.6 + rnd(), '#7a5a2a'); // dirt
        // canvas walls that slope inward, with poles and stripes
        const wall = (x: number, z: number, w: number, ry: number) => { const p = this.box(x, 5, z, w, 12, 0.3, '#b08a50'); p.rotation.set(0, ry, 0); p.rotateX(0.22); for (let k = -2; k <= 2; k++) { const st = this.box(0, 0, 0, w * 0.06, 11.8, 0.05, '#8a3a2a'); st.position.set(k * w * 0.2, 0, 0.18); p.add(st); } };
        wall(0, -12, 46, 0); wall(-20, -2, 24, Math.PI / 2); wall(20, -2, 24, -Math.PI / 2);
        for (const x of [-14, 0, 14]) this.box(x, 5, -10.5, 0.4, 10, 0.4, '#5a3418');
        // rugs, loot, a cooking fire, goblin junk
        for (const [x, z, c] of [[-8, -3, '#a82a3a'], [8, -2, '#3a6a9a'], [0, 1, '#7a3a7a']] as const) { this.box(x, 0.03, z, 5, 0.04, 3, c); this.box(x, 0.04, z, 4.2, 0.04, 2.2, '#d8a840'); this.box(x, 0.05, z, 3.4, 0.04, 1.4, c); }
        for (const [x, z] of [[-14, -8], [14, -8.5], [-16, -5]]) { this.box(x, 0.5, z, 1.4, 1, 1, '#7a4a26'); this.box(x, 1.02, z, 1.45, 0.08, 1.05, '#c8a050'); this.box(x, 1.2, z, 1, 0.3, 0.7, '#ffd84a', '#806000'); }
        for (let i = 0; i < 16; i++) this.box(-14 + (rnd() - 0.5) * 4, 0.1, -6 + rnd() * 2, 0.3, 0.12, 0.3, '#ffd84a', '#806000'); // spilled coins
        this.box(0, 0.15, -8, 1.6, 0.3, 0.4, '#6a4020'); this.box(0, 0.15, -8, 0.4, 0.3, 1.6, '#6a4020');
        for (const x of [-0.8, 0.8]) this.box(x, 1, -8, 0.15, 2, 0.15, '#3a2a20'); this.box(0, 2, -8, 1.8, 0.12, 0.12, '#3a2a20'); this.box(0, 1.3, -8, 0.8, 0.7, 0.8, '#3a3a40');
        const fire = this.box(0, 0.6, -8, 0.6, 0.7, 0.6, '#ff8a2a', '#ff5a00');
        const glow = new THREE.PointLight('#ff8a30', 3, 16); glow.position.set(0, 2, -6); this.scene.add(glow);
        this.updaters.push((t) => { fire.scale.y = 0.8 + Math.sin(t * 12) * 0.2; glow.intensity = 2.8 + Math.sin(t * 9) * 0.3; });
        for (const [x, z] of [[10, -9], [-6, -9.5]]) { this.box(x, 0.6, z, 0.25, 1.2, 0.25, '#efe8d8'); this.box(x, 1.4, z, 0.6, 0.5, 0.5, '#efe8d8'); this.box(x - 0.13, 1.45, z + 0.26, 0.12, 0.12, 0.02, '#1a1a1a'); this.box(x + 0.13, 1.45, z + 0.26, 0.12, 0.12, 0.02, '#1a1a1a'); } // skulls on poles
        for (const [x, z] of [[-17, 3], [17, 2], [12, -6]]) { this.box(x, 0.3, z, 2, 0.6, 1.4, '#6a7a3a'); this.box(x, 0.65, z - 0.4, 0.8, 0.3, 0.5, '#e8dcc0'); } // goblin beds
      }
    } else if (theme === 'island' || theme === 'riverisle' || theme === 'rocks' || theme === 'ship' || theme === 'boat') {
      const river = theme === 'riverisle';
      this.sky('#4ab0ff', river ? '#e0f4ff' : '#d8f4ff', river ? '#d8eef8' : '#cfeeff', 34, 100);
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: river ? '#3a8de0' : '#1f86d8', emissive: river ? '#103a70' : '#06306a', emissiveIntensity: 0.35 }));
      sea.rotation.x = -Math.PI / 2; sea.position.y = -0.35; this.scene.add(sea);
      const sparkles: THREE.Mesh[] = [];
      for (let i = 0; i < 40; i++) { const x = (rnd() - 0.5) * 80, z = -12 - rnd() * 40; sparkles.push(this.box(x, -0.3, z, 1.2 + rnd(), 0.03, 0.15, '#cfeaff')); }
      this.updaters.push((t) => { sea.position.y = -0.35 + Math.sin(t) * 0.04; sparkles.forEach((s, i) => { s.position.x += Math.sin(t * 0.7 + i) * 0.004; }); });
      const palm = (x: number, z: number, s = 1) => {
        for (let k = 0; k < 6; k++) this.box(x + k * 0.12 * s, (0.4 + k * 0.8) * s, z, 0.45 * s, 0.8 * s, 0.45 * s, k % 2 ? '#9a6a3a' : '#b07a44');
        const top = new THREE.Vector3(x + 0.7 * s, 5 * s, z);
        for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; const leaf = this.box(top.x + Math.cos(a) * 1.1 * s, top.y - 0.2, top.z + Math.sin(a) * 1.1 * s, 2.4 * s, 0.15, 0.6 * s, '#2fa040'); leaf.rotation.y = -a; leaf.rotation.z = 0.3; }
        this.box(top.x, top.y - 0.4 * s, top.z, 0.4 * s, 0.4 * s, 0.4 * s, '#6a4a2a');
      };
      // a little flat blob of land made of rounded slabs
      const islet = (rx: number, rz: number, top: string, side: string, rim: string) => {
        const g = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.08, 0.5, 40), mat(side)); g.scale.set(rx + 0.8, 1, rz + 0.8); g.position.y = -0.3; this.scene.add(g);
        const r = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.1, 40), mat(rim)); r.scale.set(rx + 0.5, 1, rz + 0.5); r.position.y = -0.04; this.scene.add(r);
        const t = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.1, 40), mat(top)); t.scale.set(rx, 1, rz); t.position.y = -0.03; this.scene.add(t);
        const foam = new THREE.Mesh(new THREE.RingGeometry(1, 1.06, 48), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 })); foam.rotation.x = -Math.PI / 2; foam.scale.set(rx + 1.1, rz + 1.1, 1); foam.position.y = -0.28; this.scene.add(foam);
        this.updaters.push((tt) => { const k = 1 + Math.sin(tt * 1.3) * 0.02; foam.scale.set((rx + 1.1) * k, (rz + 1.1) * k, 1); });
      };
      if (theme === 'island') {
        islet(15, 6.5, '#ecd79a', '#c9b070', '#f4e4b0');
        for (let i = 0; i < 40; i++) { const a = rnd() * Math.PI * 2, r = rnd(); this.box(Math.cos(a) * r * 13, 0.03, Math.sin(a) * r * 5.5, 0.6 + rnd(), 0.02, 0.5 + rnd(), '#e2cb8a'); }
        palm(-12.5, -3.2); palm(13, -2.6, 0.85); palm(-1, -5.2, 0.7);
        for (const [x, z] of [[-9, 4], [9, -4.5]]) { this.box(x, 0.35, z, 0.9, 0.7, 0.9, '#a0703a'); this.box(x, 0.35, z, 0.95, 0.15, 0.95, '#6a4020'); }
        for (let i = 0; i < 10; i++) this.box((rnd() - 0.5) * 22, 0.05, (rnd() - 0.5) * 8, 0.35, 0.1, 0.35, ['#ff8a6a', '#ffe0f0', '#ffffff'][i % 3]);
        for (const [x, z, s] of [[-40, -45, 6], [30, -55, 9]]) { this.box(x, 0, z, s * 2, 0.6, s, '#ecd79a'); palm(x, z, 0.8); } // far-away islands
      } else if (theme === 'riverisle') {
        islet(14.5, 6, '#6cc152', '#7a5a3a', '#d8c890');
        for (let i = 0; i < 50; i++) { const a = rnd() * Math.PI * 2, r = rnd(); this.box(Math.cos(a) * r * 13, 0.03, Math.sin(a) * r * 5, 0.5 + rnd(), 0.02, 0.5 + rnd(), '#5fb048'); }
        this.tree(-13, -2.5, '#3f9a3a', '#2f7d2b', 0.9); this.tree(13.2, -2, '#3f9a3a', '#2f7d2b', 0.75);
        for (let i = 0; i < 12; i++) { const x = (rnd() - 0.5) * 24, z = (rnd() - 0.5) * 8; if (Math.abs(z) < 3.5) continue; this.box(x, 0.4, z, 0.1, 0.8, 0.1, '#5a8a2a'); this.box(x, 0.85, z, 0.16, 0.35, 0.16, '#6a4020'); } // cattails
        for (const [x, z] of [[-6, 5.6], [7, 5.8], [15, 3]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.05, 12), mat('#3a9a3a')); p.position.set(x, -0.28, z + 2.5); this.scene.add(p); } // lily pads
        // river banks far behind and in front, with trees
        for (const s of [-1, 1]) { const bank = new THREE.Mesh(new THREE.PlaneGeometry(400, 60), mat('#5fb048')); bank.rotation.x = -Math.PI / 2; bank.position.set(0, -0.1, s * 50 + (s < 0 ? -2 : 6)); this.scene.add(bank); this.box(0, -0.25, s * 20 + (s < 0 ? -2 : 6), 400, 0.3, 0.8, '#c9b07a'); }
        this.around(30, 24, 40, (x, z) => { if (z < -22) this.tree(x, z); });
        const boat = this.box(-20, -0.15, 3, 3, 0.4, 1.2, '#8a5a2a'); this.updaters.push((t) => { boat.rotation.z = Math.sin(t * 1.4) * 0.05; });
      } else if (theme === 'rocks') {
        // a rough grey rock in the sea: flat-ish top made of stone slabs, jagged rocks around the edge
        islet(14, 6, '#8c8c98', '#6a6a78', '#7a7a86');
        for (let i = 0; i < 50; i++) { const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()); this.box(Math.cos(a) * r * 12.5, 0.03 + rnd() * 0.05, Math.sin(a) * r * 5, 0.8 + rnd() * 1.4, 0.08, 0.7 + rnd(), rnd() > 0.5 ? '#9a9aa6' : '#80808c'); }
        // low, wide rocks along the edge (no tall pillars)
        for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2 + rnd() * 0.1, x = Math.cos(a) * 15, z = Math.sin(a) * 6.5; if (z > 3.5 && Math.abs(x) < 10) continue; const h = 0.35 + rnd() * 0.45; const r = this.box(x, h / 2 - 0.15, z, 1.6 + rnd() * 1.2, h, 1.3 + rnd(), rnd() > 0.5 ? '#7a7a86' : '#6a6a78'); r.rotation.y = rnd() * 3; }
        for (const [x, z, h] of [[-26, -14, 6], [22, -18, 8], [5, -30, 4]]) { const r = new THREE.Mesh(new THREE.ConeGeometry(h * 0.6, h, 6), mat('#7a7a86')); r.position.set(x, h / 2 - 0.4, z); this.scene.add(r); } // sea stacks
        for (let i = 0; i < 14; i++) this.box((rnd() - 0.5) * 24, 0.08, (rnd() - 0.5) * 9, 0.6, 0.06, 0.6, '#3a6a3a'); // seaweed
        for (let i = 0; i < 8; i++) { const x = (rnd() - 0.5) * 22, z = (rnd() - 0.5) * 8; this.box(x, 0.12, z, 0.4, 0.15, 0.4, i % 2 ? '#2a2a3a' : '#e86a4a'); } // mussels and crabs
        const gull = this.box(0, 9, -10, 1.4, 0.12, 0.3, '#ffffff'); this.updaters.push((t) => { gull.position.set(Math.sin(t * 0.4) * 14, 9 + Math.sin(t * 2) * 0.3, -10 + Math.cos(t * 0.4) * 4); gull.rotation.y = -t * 0.4; });
      } else if (theme === 'boat') {
        // a small wooden sailing boat out on the open sea: just big enough for both teams, bow to the right
        this.groundY = 0;
        const hull = '#7a4a26', dark = '#5a3418', plank = ['#a8763e', '#966834'];
        this.box(-1, -0.9, -0.5, 20, 1.8, 9.4, hull); this.box(-1, -1.9, -0.5, 18, 0.6, 7.6, dark); // the hull
        const bow = new THREE.Mesh(new THREE.CylinderGeometry(4.7, 4.7, 1.8, 3), mat(hull)); bow.rotation.y = Math.PI / 6 + Math.PI / 2; bow.scale.set(1, 1, 1); bow.position.set(10.2, -0.9, -0.5); this.scene.add(bow);
        for (let z = -4.6; z <= 3.8; z += 0.95) this.box(-1, 0.01, z, 20, 0.04, 0.88, plank[Math.round(z * 2) % 2 ? 0 : 1]); // deck planks
        for (const z of [-5.1, 4.1]) this.box(-1, 0.35, z, 20, 0.5, 0.25, dark); // low gunwales
        this.box(-11, 0.35, -0.5, 0.25, 0.5, 9.4, dark);
        for (const [x, z] of [[-6, -5.4], [-1, -5.4], [4, -5.4], [-6, 4.4], [-1, 4.4], [4, 4.4]]) { const o = this.box(x, 0.3, z + (z < 0 ? -1.2 : 1.2), 0.18, 0.12, 3, '#c89a5a'); o.rotation.x = z < 0 ? -0.25 : 0.25; } // oars
        this.box(-1, 4.5, -4.6, 0.4, 9, 0.4, dark); this.box(-1, 7.6, -4.6, 7, 0.2, 0.2, dark); // the mast and boom
        const sail = this.box(-1, 5.2, -4.3, 6.4, 5, 0.08, '#f2ead6'); this.box(-1, 5.2, -4.25, 6.4, 0.5, 0.05, '#d84a3a');
        this.updaters.push((t) => { sail.scale.z = 1 + Math.sin(t * 1.6) * 0.8; });
        this.box(-1, 9.3, -4.6, 1.2, 0.6, 0.05, '#d84a3a'); // pennant
        for (const [x, z] of [[-9.5, -3.6], [-8.6, -3.6]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.9, 10), mat('#8a5a2a')); b.position.set(x, 0.45, z); this.scene.add(b); } // barrels
        const rope = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.15, 6, 12), mat('#c8a46a')); rope.rotation.x = Math.PI / 2; rope.position.set(7.5, 0.12, -3.6); this.scene.add(rope);
        // the pirate ship far off, and waves
        this.box(-22, 1.5, -44, 20, 3, 5, '#3a2210'); this.box(-22, 9, -44, 0.6, 14, 0.6, '#2a1a0a'); this.box(-22, 9, -43.6, 7, 6, 0.1, '#1a1a1a');
        const waves: THREE.Mesh[] = [];
        for (let i = 0; i < 18; i++) waves.push(this.box((rnd() - 0.5) * 60, -0.28, -9 - rnd() * 30, 2 + rnd() * 2, 0.06, 0.25, '#e8f4ff'));
        this.updaters.push((t) => waves.forEach((w, i) => { w.position.x += 0.01; if (w.position.x > 30) w.position.x = -30; w.scale.x = 0.8 + Math.sin(t * 2 + i) * 0.2; }));
      } else {
        // pirate ship deck: planks, rails, two masts with sails, cannons, the wheel, barrels
        this.groundY = 0;
        this.box(0, -1.4, -1, 36, 2.8, 15, '#5a3418'); // hull
        this.box(0, -2.6, -1, 33, 0.6, 13, '#3a2210');
        for (let z = -8; z <= 6; z += 1) this.box(0, 0.01, z, 35, 0.04, 0.92, z % 2 ? '#a0703a' : '#8f6232');
        for (const z of [-8.3, 6.2]) { this.box(0, 0.6, z, 35, 0.2, 0.3, '#6a4020'); for (let x = -17; x <= 17; x += 2) this.box(x, 0.3, z, 0.25, 0.6, 0.25, '#6a4020'); }
        this.box(-17.8, 0.6, -1, 0.3, 1.2, 14.6, '#6a4020'); this.box(17.8, 1.4, -1, 0.3, 2.8, 14.6, '#6a4020');
        this.box(16.5, 0.7, -1, 3, 1.4, 14.6, '#7a4a26'); // raised back deck
        const sails: THREE.Mesh[] = [];
        for (const [x, h] of [[-9, 13], [4, 15]] as const) {
          this.box(x, h / 2, -6.5, 0.6, h, 0.6, '#5a3418');
          for (const [y, w] of [[h * 0.45, 8], [h * 0.78, 6]]) { this.box(x, y + 1.6, -6.5, w + 0.6, 0.25, 0.25, '#5a3418'); const s = this.box(x, y, -6.2, w, 3, 0.1, '#efe6d0'); sails.push(s); }
          this.box(x, h + 0.6, -6.5, 1.4, 0.9, 0.05, '#1a1a1a'); this.box(x, h + 0.6, -6.47, 0.4, 0.4, 0.05, '#ffffff'); // jolly roger
        }
        this.updaters.push((t) => sails.forEach((s, i) => { s.scale.z = 1 + Math.sin(t * 2 + i) * 0.6; s.position.z = -6.2 + 0.3 + Math.sin(t * 2 + i) * 0.1; }));
        for (const x of [-13, -4, 9]) { this.box(x, 0.45, -7.6, 1, 0.5, 1, '#3a2210'); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 1.8, 10), mat('#2a2a30')); c.rotation.x = Math.PI / 2; c.position.set(x, 0.85, -8.3); this.scene.add(c); }
        this.box(16.5, 2.4, -1, 0.3, 2, 0.3, '#5a3418'); const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.1, 6, 12), mat('#8a5a2a')); wheel.position.set(16.2, 3, -1); wheel.rotation.y = Math.PI / 2; this.scene.add(wheel);
        this.updaters.push((t) => { wheel.rotation.x = Math.sin(t * 0.8) * 0.4; });
        for (const [x, z] of [[-16, -6.6], [-16, -5.3], [-14.8, -6.6], [12.5, 4.8], [-15, 4.6]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.5, 1.2, 10), mat('#8a5a2a')); b.position.set(x, 0.6, z); this.scene.add(b); this.box(x, 0.6, z, 1.15, 0.12, 1.15, '#3a3a40'); }
        for (let i = 0; i < 4; i++) this.box(-6 + i * 4, 0.05, 4.4 + (i % 2) * 0.6, 1.4, 0.06, 0.4, '#c8b080'); // coiled rope
        for (const [x, z] of [[-40, -40], [45, -60]]) { this.box(x, 0, z, 10, 0.6, 5, '#ecd79a'); palm(x, z, 0.9); } // islands far away
      }
    } else {
      this.sky('#2a2050', '#7a6a9a', '#5a4e78', 14, 46);
      this.ground('#3f5a34', '#34502c');
      this.around(34, 9, 24, (x, z) => {
        if (rnd() > 0.4) { // dead tree
          this.box(x, 1.8, z, 0.6, 3.6, 0.6, '#4a3a30');
          this.box(x + 0.7, 2.8, z, 1.4, 0.25, 0.25, '#4a3a30'); this.box(x - 0.6, 2.2, z, 1.2, 0.25, 0.25, '#4a3a30');
        } else this.tree(x, z, '#2a4a2a', '#1f3a20', 1.1);
      });
      for (const [x, z] of [[-9, -6], [-6, -8], [8, -7], [11, -5], [2, -9]]) { this.box(x, 0.7, z, 1, 1.4, 0.3, '#8a8a99'); this.box(x, 1.4, z, 0.7, 0.3, 0.3, '#8a8a99'); }
      for (let i = 0; i < 14; i++) { const x = (rnd() - 0.5) * 30, z = -5 - rnd() * 10; this.box(x, 0.15, z, 0.12, 0.3, 0.12, '#e8e0d0'); this.box(x, 0.35, z, 0.4, 0.15, 0.4, '#b04aff', '#5a1a90'); }
      const moon = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#fff6c8', fog: false })); moon.position.set(-14, 16, -40); moon.scale.set(4, 4, 0.5); this.scene.add(moon);
    }
  }
}

/** Settings → Attack frames: how many frames a second the battle draws while attacks are moving (10 to 60). */
const ATK_FPS_KEY = 'sj.atkFps';
let atkFps = (() => { try { const v = Number(localStorage.getItem(ATK_FPS_KEY)); return v >= 10 && v <= 60 ? v : 60; } catch { return 60; } })();
export const getAtkFps = () => atkFps;
export function setAtkFps(v: number) { atkFps = Math.max(10, Math.min(60, Math.round(v))); try { localStorage.setItem(ATK_FPS_KEY, String(atkFps)); } catch { /* */ } }
