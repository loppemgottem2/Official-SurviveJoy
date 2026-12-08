import * as THREE from 'three';
import { Avatar } from './avatar';
import { ACC_BY_ID } from './items';
import { decodeSkin, encodeSkin, Skin } from './skin';
import { UNITS, type UnitDef } from './units';
import { ACCESSORIES } from './items';

function stage() {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a7aa8', 2.3));
  const d = new THREE.DirectionalLight('#ffffff', 1.3); d.position.set(2, 4, 5); scene.add(d);
  return scene;
}

/** Renders small still 3D images of skins and accessories, cached. */
class Thumbs {
  private r: THREE.WebGLRenderer | null = null;
  private scene = stage();
  private cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  private av: Avatar | null = null;
  private cache = new Map<string, string>();

  private ensure() {
    if (this.r) return this.r;
    this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.r.setSize(160, 160, false);
    return this.r;
  }

  skin(data: string | Skin, acc: string[] = [], size = 160, head = false) {
    const key = (typeof data === 'string' ? data : encodeSkin(data)) + '|' + acc.join(',') + (size !== 160 ? '|' + size : '') + (head ? '|head' : '');
    const hit = this.cache.get(key); if (hit) return hit;
    const r = this.ensure();
    const sk = typeof data === 'string' ? decodeSkin(data) : data;
    if (!sk) return '';
    if (!this.av) { this.av = new Avatar(sk); this.av.shadow.visible = false; this.scene.add(this.av.root); }
    this.av.root.visible = true;
    this.av.setSkin(sk); this.av.setAccessories(acc);
    this.av.root.rotation.y = -0.45;
    this.av.update(0.016, 0, true, 0);
    const tall = acc.some((a) => ACC_BY_ID.get(a)?.slot === 'head');
    if (head) { this.cam.position.set(0, 1.9, tall ? 3.4 : 2.7); this.cam.lookAt(0, tall ? 1.95 : 1.8, 0); } // just the head, whole
    else { this.cam.position.set(0, 1.4, tall ? 6.1 : 5.4); this.cam.lookAt(0, tall ? 1.38 : 1.22, 0); }
    if (size !== 160) r.setSize(size, size, false);
    r.render(this.scene, this.cam);
    const url = r.domElement.toDataURL('image/png');
    if (size !== 160) r.setSize(160, 160, false);
    this.cache.set(key, url); return url;
  }

  // ---- lazy pictures: a page opens at once with see-through placeholders, the pictures are drawn one
  // per frame and swapped in, so opening a page full of units never freezes the game or its music ----
  private queue: { tok: string; run: () => string }[] = [];
  private tokens = new Map<string, string>();
  private busy = false;
  private static BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  /** Like skin(), but never blocks: returns the picture if it's ready, otherwise a placeholder that fills in soon. */
  skinLater(data: string, acc: string[] = [], size = 160, head = false) {
    const key = data + '|' + acc.join(',') + (size !== 160 ? '|' + size : '') + (head ? '|head' : '');
    return this.cache.get(key) ?? this.later(key, () => this.skin(data, acc, size, head));
  }
  /** Like accessory(), but never blocks. */
  accessoryLater(id: string) { return this.cache.get('acc:' + id) ?? this.later('acc:' + id, () => this.accessory(id)); }
  private later(key: string, run: () => string) {
    let tok = this.tokens.get(key);
    if (!tok) { tok = 't' + this.tokens.size; this.tokens.set(key, tok); this.queue.push({ tok, run }); this.pump(); }
    return `${Thumbs.BLANK}#${tok}`;
  }
  private pump() {
    if (this.busy) return; this.busy = true;
    const step = () => {
      const job = this.queue.shift(); if (!job) { this.busy = false; return; }
      const url = job.run(); const mark = `#${job.tok}`;
      // swap the placeholder wherever it was used: <img src> or a CSS background
      document.querySelectorAll<HTMLImageElement>(`img[src$="${mark}"]`).forEach((im) => { im.src = url; });
      document.querySelectorAll<HTMLElement>(`[style*="${mark})"]`).forEach((e) => { e.style.backgroundImage = `url(${url})`; });
      this.tokens.delete([...this.tokens].find(([, t]) => t === job.tok)?.[0] ?? '');
      setTimeout(step, 16);
    };
    setTimeout(step, 0);
  }
  /** Draw pictures ahead of time while the game is idle, so pages open with them ready. */
  warm(jobs: (() => unknown)[]) {
    const idle = (fn: () => void) => ('requestIdleCallback' in window ? (window as any).requestIdleCallback(fn, { timeout: 2000 }) : setTimeout(fn, 200));
    // one picture at a time with a gap between, so it never adds up to a stutter while you play
    const next = () => { const j = jobs.shift(); if (!j) return; j(); setTimeout(() => idle(next), 250); };
    idle(next);
  }

  accessory(id: string) {
    const key = 'acc:' + id; const hit = this.cache.get(key); if (hit) return hit;
    const a = ACC_BY_ID.get(id); if (!a) return '';
    const r = this.ensure();
    if (this.av) this.av.root.visible = false;
    const g = a.build(); g.rotation.y = -0.5; this.scene.add(g);
    const box = new THREE.Box3().setFromObject(g); const c = box.getCenter(new THREE.Vector3()); const size = box.getSize(new THREE.Vector3()).length();
    this.cam.position.set(c.x, c.y + size * 0.35, c.z + size * 2.1); this.cam.lookAt(c);
    r.render(this.scene, this.cam);
    const url = r.domElement.toDataURL('image/png');
    g.removeFromParent();
    this.cache.set(key, url); return url;
  }
}
export const thumbs = new Thumbs();

const skinOf = new Map<string, string>();
/** A unit's skin, encoded once (making it is slow-ish and it never changes). */
export const unitSkin = (u: UnitDef) => { let d = skinOf.get(u.id); if (!d) skinOf.set(u.id, (d = encodeSkin(u.make()))); return d; };

/** While the game sits idle after starting, get the Bag/Shop's 3D view and every unit and accessory picture ready. */
export function warmThumbs() {
  thumbs.warm([
    ...UNITS.flatMap((u) => [() => thumbs.skin(unitSkin(u), u.acc), () => thumbs.skin(unitSkin(u), u.acc, 128, true)]),
    ...ACCESSORIES.filter((a) => !a.unitOnly).map((a) => () => thumbs.accessory(a.id)),
    () => Preview.warm(), // the biggest step, last
  ]);
}

/** A live, slowly turning 3D preview drawn into a canvas element. */
export class Preview {
  canvas = document.createElement('canvas');
  private r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true });
  private scene = stage();
  private cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  private av: Avatar | null = null;
  private acc: THREE.Group | null = null;
  paused = false; // skip rendering while hidden (e.g. a crate is shown instead)
  private alive = true; private last = performance.now(); private spin = -0.4;

  constructor() {
    this.r.setPixelRatio(Math.min(2, devicePixelRatio));
    const loop = () => {
      if (!this.alive) return;
      if (this.paused) { this.last = performance.now(); requestAnimationFrame(loop); return; }
      const now = performance.now(); const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
      const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
      const pr = this.r.getPixelRatio();
      // re-fit when either side changes (a button appearing below can make the view shorter)
      if (w && h && (this.canvas.width !== Math.round(w * pr) || this.canvas.height !== Math.round(h * pr))) { this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.frame(); }
      this.spin += dt * 0.8;
      if (this.av) { this.av.root.rotation.y = this.spin; this.av.update(dt, 0, true, 0); }
      if (this.acc) this.acc.rotation.y = this.spin;
      this.r.render(this.scene, this.cam);
      requestAnimationFrame(loop);
    };
    loop();
  }

  showSkin(data: string, acc: string[] = []) {
    this.clearAcc();
    const sk = decodeSkin(data); if (!sk) return;
    if (!this.av) { this.av = new Avatar(sk); this.av.shadow.visible = false; this.scene.add(this.av.root); }
    this.av.root.visible = true; this.av.setSkin(sk); this.av.setAccessories(acc);
    this.tall = acc.some((a) => ACC_BY_ID.get(a)?.slot === 'head');
    this.frame();
  }

  /** Camera close enough that the character fills the view; backs off in narrow views so it still fits. */
  private tall = false;
  private frame() {
    if (!this.av || !this.av.root.visible) return;
    const d = (this.tall ? 6.1 : 5.5) * Math.max(1, 0.8 / this.cam.aspect);
    this.cam.position.set(0, 1.4, d); this.cam.lookAt(0, this.tall ? 1.38 : 1.25, 0);
  }

  showAccessory(id: string) {
    this.clearAcc(); if (this.av) this.av.root.visible = false;
    const a = ACC_BY_ID.get(id); if (!a) return;
    const outer = new THREE.Group(); const g = a.build(); outer.add(g); this.scene.add(outer); this.acc = outer;
    const box = new THREE.Box3().setFromObject(g); const c = box.getCenter(new THREE.Vector3()); g.position.sub(c);
    const size = box.getSize(new THREE.Vector3()).length();
    this.cam.position.set(0, size * 0.35, size * 2.1); this.cam.lookAt(0, 0, 0);
  }

  private clearAcc() { if (this.acc) { this.acc.removeFromParent(); this.acc = null; } }
  dispose() { this.alive = false; this.r.dispose(); this.av?.dispose(); }

  private static one: Preview | null = null;
  /** The shared preview: made once, then reused (making a new 3D view each time causes a freeze). */
  static shared() { const p = (Preview.one ??= new Preview()); p.paused = false; return p; }
  /** Make the shared preview ahead of time (does nothing if it already exists, e.g. the Bag is open). */
  static warm() { if (!Preview.one) { Preview.one = new Preview(); Preview.one.paused = true; } }
  /** Done with the shared preview for now: stop drawing it (it is kept for next time). */
  release() { this.paused = true; this.clearAcc(); this.canvas.remove(); }
}
