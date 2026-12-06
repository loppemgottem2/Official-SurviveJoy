// 3D battle stage for RPG mode: the two teams stand facing each other in a place that
// matches the level on the map (meadow, farm, goblin camp, bridge, spooky woods).
import * as THREE from 'three';
import { Avatar } from './avatar';
import type { Skin } from './skin';
import { lightBoost, onBrightness } from './brightness';

export type Theme = 'meadow' | 'farm' | 'goblin' | 'bridge' | 'woods' | 'forest' | 'church' | 'beach' | 'castle';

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

export interface Unit3D { av: Avatar; home: THREE.Vector3; face: number; ring: THREE.Mesh; hit: THREE.Mesh; dead: boolean; }

export class BattleStage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
  readonly units: Unit3D[] = [];
  private anims: ((dt: number) => boolean)[] = [];
  private updaters: ((t: number) => void)[] = [];
  private clock = new THREE.Clock();
  /** 1 = normal, 2 = everything in the battle happens twice as fast */
  speed = 1;
  private raf = 0;
  onFrame?: () => void;

  constructor(private host: HTMLElement, theme: Theme) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    host.append(this.renderer.domElement);
    this.build(theme);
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
    for (const u of this.units) for (const y of [0, 3.1]) for (const dx of [-0.9, 0.9]) pts.push(new THREE.Vector3(u.home.x + dx, u.home.y + y, u.home.z + (y ? 0 : 1))); // feet include the ring in front
    if (!pts.length) pts.push(new THREE.Vector3(-3.6, 0, 0), new THREE.Vector3(3.6, 3, 0));
    const zMid = pts.reduce((a, p) => a + p.z, 0) / pts.length;
    for (let d = 6; d < 40; d += 0.25) {
      this.camera.position.set(0, 1 + d * 0.62, zMid + d * 0.8);
      this.camera.lookAt(0, 1.1, zMid - 0.3);
      this.camera.updateMatrixWorld();
      if (pts.every((p) => { const q = p.clone().project(this.camera); return Math.abs(q.x) < 0.9 && q.y < 0.72 && q.y > -0.88; })) break;
    }
    this.camera.updateProjectionMatrix();
  };

  /** side: -1 = your team (left), 1 = enemies (right); i = slot 0..5 */
  addUnit(skin: Skin, acc: string[], side: -1 | 1, i: number, n: number) {
    const av = new Avatar(skin);
    av.setAccessories(acc);
    const front = Math.min(3, n), row = Math.floor(i / 3), col = i % 3, inRow = row === 0 ? front : n - 3;
    const z = (col - (inRow - 1) / 2) * 2.5 - row * 1.6 + (n > 3 ? 0.4 : 0);
    const home = new THREE.Vector3(side * (2.8 + row * 3.4 + Math.abs(col - (inRow - 1) / 2) * 0.3), this.groundY, z);
    av.root.position.copy(home);
    const face = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    av.root.rotation.y = face;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.9, 32), new THREE.MeshBasicMaterial({ color: '#ffd84a', transparent: true, opacity: 0.95, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(home.x, this.groundY + 0.09, home.z); ring.renderOrder = 2;
    av.shadow.position.y = 0.07; // flat layers, bottom to top: ground 0, grass patches 0.02, paths/carpet 0.05, shadow 0.07, ring 0.09
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.8, 1.4), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 1.3; av.root.add(hit);
    this.scene.add(av.root, ring);
    const u: Unit3D = { av, home, face, ring, hit, dead: false };
    this.units.push(u);
    this.resize();
    return u;
  }

  /** Which unit is under the screen point (client coordinates), if any. */
  pick(x: number, y: number) {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), this.camera);
    const hits = ray.intersectObjects(this.units.filter((u) => !u.dead).map((u) => u.hit));
    return hits.length ? this.units.find((u) => u.hit === hits[0].object) : undefined;
  }

  /** Screen position (client px) of a point above a unit's head. */
  screen(u: Unit3D, h = 2.85) {
    const p = u.av.root.position.clone(); p.y += h;
    p.project(this.camera);
    const r = this.renderer.domElement.getBoundingClientRect();
    return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height };
  }

  /** Attacker runs up to the target, hits it, and runs back. `onHit` fires at the moment of impact. */
  attack(a: Unit3D, t: Unit3D, onHit: () => void, done: () => void) {
    const dir = new THREE.Vector3().subVectors(t.home, a.home); const dist = dir.length(); dir.normalize();
    const reach = a.home.clone().addScaledVector(dir, Math.max(0, dist - 1.3));
    let time = 0, hitDone = false;
    a.av.root.rotation.y = Math.atan2(dir.x, dir.z);
    this.anims.push((dt) => {
      time += dt;
      const T = 0.32, H = 0.18;
      let k: number;
      if (time < T) k = time / T;
      else if (time < T + H) { k = 1; if (!hitDone) { hitDone = true; onHit(); this.recoil(t, dir); a.av.armR.rotation.x = -2.2; } }
      else k = Math.max(0, 1 - (time - T - H) / T);
      const e = k * k * (3 - 2 * k);
      a.av.root.position.lerpVectors(a.home, reach, e);
      a.av.update(dt, time < T || time > T + H ? 1 : 0, true, 0);
      if (time >= T * 2 + H) { a.av.root.position.copy(a.home); a.av.root.rotation.y = a.face; done(); return false; }
      return true;
    });
  }

  private recoil(t: Unit3D, dir: THREE.Vector3) {
    let time = 0;
    const flash = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.3, depthWrite: false }));
    flash.position.copy(t.home).add(new THREE.Vector3(0, 1.3, 0)); this.scene.add(flash);
    this.anims.push((dt) => {
      time += dt;
      const k = Math.sin(Math.min(1, time / 0.3) * Math.PI);
      if (!t.dead) t.av.root.position.copy(t.home).addScaledVector(dir, k * 0.45).setY(t.home.y + k * 0.25);
      flash.scale.setScalar(1 + time * 3); (flash.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.3 - time);
      if (time > 0.3) { flash.removeFromParent(); flash.geometry.dispose(); (flash.material as THREE.Material).dispose(); return false; }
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

  private frame() {
    const dt = Math.min(this.clock.getDelta(), 0.05), t = this.clock.elapsedTime;
    // animations can start new ones (a hit starts the recoil/knockout), so keep those too
    const running = this.anims; this.anims = [];
    this.anims = running.filter((f) => f(dt * this.speed)).concat(this.anims); // attacks play faster at 2x
    for (const u of this.units) if (!u.dead && u.av.root.position.distanceTo(u.home) < 0.01) u.av.update(dt, 0, true, 0);
    for (const f of this.updaters) f(t);
    this.renderer.render(this.scene, this.camera);
    this.onFrame?.();
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.resize);
    for (const u of this.units) u.av.dispose();
    this.scene.traverse((o) => { if (o instanceof THREE.Mesh && o.geometry !== geo) o.geometry.dispose(); });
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
    const g = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), mat(c)); g.rotation.x = -Math.PI / 2; this.scene.add(g);
    for (let i = 0; i < 160; i++) this.box((rnd() - 0.5) * 60, 0.01, (rnd() - 0.5) * 40, 0.6 + rnd() * 1.2, 0.02, 0.6 + rnd(), spots);
  }

  private build(theme: Theme) {
    seed = { meadow: 11, farm: 22, goblin: 33, bridge: 44, woods: 55, forest: 66, church: 77, beach: 88, castle: 99 }[theme];
    const hemi = new THREE.HemisphereLight('#ffffff', '#6a7a50', theme === 'woods' ? 1.3 : 2.1);
    const sun = new THREE.DirectionalLight(theme === 'woods' ? '#c9b8ff' : '#fff3d6', theme === 'woods' ? 0.9 : 1.5); sun.position.set(-6, 12, 8);
    this.scene.add(hemi, sun);
    const h0 = hemi.intensity, s0 = sun.intensity;
    const boost = () => { hemi.intensity = h0 * lightBoost(); sun.intensity = s0 * lightBoost(); };
    boost(); onBrightness(boost);

    if (theme === 'meadow') {
      this.sky('#5fb6ff', '#cdeeff', '#cdeeff', 30, 80);
      this.ground('#5fb048', '#6cc152');
      for (let i = 0; i < 70; i++) { const x = (rnd() - 0.5) * 40, z = (rnd() - 0.5) * 22; if (Math.abs(z) < 4 && Math.abs(x) < 9) continue; this.box(x, 0.2, z, 0.25, 0.25, 0.25, ['#ff6fb5', '#ffd84a', '#ffffff', '#b98cff'][i % 4]); this.box(x, 0.06, z, 0.08, 0.2, 0.08, '#2f7d2b'); }
      this.around(26, 11, 22, (x, z) => this.tree(x, z));
      for (let i = 0; i < 4; i++) this.box(-20 + i * 13, 14 + rnd() * 3, -40, 6, 1.6, 3, '#ffffff'); // clouds
    } else if (theme === 'farm') {
      this.sky('#6cc0ff', '#e3f4ff', '#e3f4ff', 30, 80);
      this.ground('#62b24a', '#58a040');
      for (let r = 0; r < 7; r++) this.box(-4 + r * 2.2, 0.15, -14, 1.2, 0.3, 10, '#7a4a26'); // crop rows
      for (let r = 0; r < 7; r++) for (let k = 0; k < 6; k++) this.box(-4 + r * 2.2, 0.55, -18 + k * 1.6, 0.5, 0.6, 0.5, '#6cc152');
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
      this.sky('#78c4ff', '#f0f8ff', '#eaf4ff', 30, 80);
      this.ground('#7ccc68', '#70c05c');
      this.box(0, 0.025, -2, 4, 0.05, 30, '#d8ccb4'); // stone path to the door
      // the church: white walls, red roof, steeple with a golden cross, coloured windows
      this.box(0, 3, -13, 9, 6, 8, '#efe6d6');
      const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 6.6, 3.4, 4, 1), mat('#b8323e')); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 1.25); roof.position.set(0, 7.7, -13); this.scene.add(roof);
      this.box(0, 7, -8.6, 2.4, 9, 2.4, '#efe6d6');
      const spire = new THREE.Mesh(new THREE.ConeGeometry(1.9, 3.4, 4), mat('#b8323e')); spire.rotation.y = Math.PI / 4; spire.position.set(0, 13.2, -8.6); this.scene.add(spire);
      this.box(0, 16, -8.6, 0.3, 1.6, 0.3, '#ffd84a', '#a07a00'); this.box(0, 16.3, -8.6, 1, 0.3, 0.3, '#ffd84a', '#a07a00');
      this.box(0, 1.5, -8.95, 2, 3, 0.2, '#6a4020');
      for (const x of [-3, 3]) this.box(x, 3.5, -8.95, 1.2, 2, 0.15, x < 0 ? '#6ab8ff' : '#ff8ac8', x < 0 ? '#2a5a90' : '#90305a');
      for (const x of [-10, -7, 7, 10]) { this.box(x, 0.6, -8, 1, 1.2, 0.3, '#b0b0bc'); this.box(x, 1.25, -8, 0.6, 0.3, 0.3, '#b0b0bc'); }
      for (let i = 0; i < 40; i++) { const x = (rnd() - 0.5) * 30, z = (rnd() - 0.5) * 16; if (Math.abs(x) < 9 && Math.abs(z) < 5) continue; this.box(x, 0.12, z, 0.22, 0.22, 0.22, ['#ffffff', '#ffd84a', '#ff6fb5'][i % 3]); }
      this.around(16, 16, 26, (x, z) => this.tree(x, z));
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
