import * as THREE from 'three';
import { Avatar, bodyFrame, fitBody } from './avatar';
import { ACC_BY_ID } from './items';
import { decodeSkin, encodeSkin, Skin } from './skin';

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
  private big = new Map<number, THREE.WebGLRenderer>();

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

  private pending = new Map<string, Promise<string>>();
  /** Same picture as `skin`, but the slow part (packing it into a picture file) is done off to the side, so a popup
   *  full of new pictures opens without a freeze; the result is cached the same way. */
  skinAsync(data: string | Skin, acc: string[] = []): Promise<string> {
    const key = (typeof data === 'string' ? data : encodeSkin(data)) + '|' + acc.join(',');
    const hit = this.cache.get(key); if (hit) return Promise.resolve(hit);
    const p0 = this.pending.get(key); if (p0) return p0;
    const r = this.ensure(), sk = typeof data === 'string' ? decodeSkin(data) : data;
    if (!sk) return Promise.resolve('');
    if (!this.av) { this.av = new Avatar(sk); this.av.shadow.visible = false; this.scene.add(this.av.root); }
    this.av.root.visible = true;
    this.av.setSkin(sk); this.av.setAccessories(acc);
    this.av.root.rotation.y = -0.45;
    this.av.update(0.016, 0, true, 0);
    const tall = acc.some((a) => ACC_BY_ID.get(a)?.slot === 'head');
    this.cam.position.set(0, 1.4, tall ? 6.1 : 5.4); this.cam.lookAt(0, tall ? 1.38 : 1.22, 0);
    r.render(this.scene, this.cam);
    const p = new Promise<string>((res) => r.domElement.toBlob((b) => {
      const url = b ? URL.createObjectURL(b) : r.domElement.toDataURL('image/png');
      this.cache.set(key, url); this.pending.delete(key); res(url);
    }, 'image/png'));
    this.pending.set(key, p); return p;
  }

  /** Same picture as `skin`, but it gives the canvas it was drawn on (one per size, reused, so only one can be on
   *  screen at a time) instead of saving it as a PNG and copying it: both of those are slow and freeze whatever
   *  animation is playing. */
  skinCanvas(data: string | Skin, acc: string[] = [], size = 160) {
    // its own renderer at this size, so the small one never has to be resized (that's slow too)
    let r = this.big.get(size);
    if (!r) { r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(size, size, false); this.big.set(size, r); }
    const sk = typeof data === 'string' ? decodeSkin(data) : data;
    if (!sk) return r.domElement;
    if (!this.av) { this.av = new Avatar(sk); this.av.shadow.visible = false; this.scene.add(this.av.root); }
    this.av.root.visible = true;
    this.av.setSkin(sk); this.av.setAccessories(acc);
    this.av.root.rotation.y = -0.45;
    this.av.update(0.016, 0, true, 0);
    const tall = acc.some((a) => ACC_BY_ID.get(a)?.slot === 'head');
    this.cam.position.set(0, 1.4, tall ? 6.1 : 5.4); this.cam.lookAt(0, tall ? 1.38 : 1.22, 0);
    r.render(this.scene, this.cam);
    return r.domElement;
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

/** A live, slowly turning 3D preview drawn into a canvas element. */
export class Preview {
  canvas = document.createElement('canvas');
  private r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: devicePixelRatio < 2, alpha: true }); // (no edge smoothing on sharp phone screens: cooler, looks the same)
  private scene = stage();
  private cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  private av: Avatar | null = null;
  private acc: THREE.Group | null = null;
  paused = false; // skip rendering while hidden (e.g. a crate is shown instead)
  private alive = true; private last = performance.now(); private spin = -0.4;

  constructor() {
    this.r.setPixelRatio(Math.min(2, devicePixelRatio));
    // drag sideways to spin it yourself; it keeps turning slowly on its own when you let go
    // with the zoom buttons on (Encyclopedia), dragging up and down also moves the view up and down
    let dragX: number | null = null, dragY = 0, held = 0;
    this.canvas.style.touchAction = 'pan-y';
    // (Encyclopedia) two fingers pinch to zoom in and out
    const fingers = new Map<number, { x: number; y: number }>(); let pinchD = 0;
    const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    this.canvas.addEventListener('pointerdown', (e) => {
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      dragX = e.clientX; dragY = e.clientY; held = 1; this.canvas.setPointerCapture?.(e.pointerId);
      if (fingers.size === 2) pinchD = spread();
    });
    this.canvas.addEventListener('pointermove', (e) => {
      const f = fingers.get(e.pointerId); if (f) { f.x = e.clientX; f.y = e.clientY; }
      if (this.ctl && fingers.size >= 2) {
        const d = spread(); if (pinchD > 0 && d > 0) { this.zoom = Math.max(0.5, Math.min(3.5, this.zoom * (pinchD / d))); this.frame(); } pinchD = d; return;
      }
      if (dragX === null) return; this.spin += (e.clientX - dragX) * 0.015; dragX = e.clientX;
      if (this.ctl) { this.pan = Math.max(-2, Math.min(8, this.pan + ((e.clientY - dragY) * 0.012 * this.zoom))); dragY = e.clientY; this.frame(); }
    });
    this.canvas.addEventListener('wheel', (e) => { if (!this.ctl) return; e.preventDefault(); this.zoom = Math.max(0.5, Math.min(3.5, this.zoom * Math.exp(e.deltaY * 0.0015))); this.frame(); }, { passive: false });
    const up = (e: PointerEvent) => {
      fingers.delete(e.pointerId); pinchD = 0;
      const rest = [...fingers.values()][0];
      if (rest) { dragX = rest.x; dragY = rest.y; } else { dragX = null; held = 0; } // lifting one of two fingers: keep going with the other, no jump
    };
    this.canvas.addEventListener('pointerup', up); this.canvas.addEventListener('pointercancel', up);
    const loop = () => {
      if (!this.alive) return;
      if (this.paused) { this.last = performance.now(); requestAnimationFrame(loop); return; }
      const now = performance.now(); const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
      const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
      const pr = this.r.getPixelRatio();
      // re-fit when either side changes (a button appearing below can make the view shorter)
      if (w && h && (this.canvas.width !== Math.round(w * pr) || this.canvas.height !== Math.round(h * pr))) { this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.frame(); }
      if (!held) this.spin += dt * 0.8;
      if (this.av) { this.av.root.rotation.y = this.spin; this.av.update(dt, 0, true, 0); }
      if (this.acc) this.acc.rotation.y = this.spin;
      if (w && h) this.r.render(this.scene, this.cam); // (not while it's hidden)
      requestAnimationFrame(loop);
    };
    loop();
  }

  showSkin(data: string, acc: string[] = [], size?: number) {
    this.clearAcc();
    const sk = decodeSkin(data); if (!sk) return;
    if (!this.av) { this.av = new Avatar(sk); this.av.shadow.visible = false; this.scene.add(this.av.root); }
    this.av.root.visible = true; this.av.setSkin(sk); this.av.setAccessories(acc);
    this.tall = acc.some((a) => ACC_BY_ID.get(a)?.slot === 'head');
    this.size = size; this.av.root.scale.setScalar(size ?? 1);
    this.frame();
  }
  /** Zoom (camera distance: more = further out) and how far the view is moved up, from the zoom buttons. */
  private zoom = 1; private pan = 0; private ctl = false; private ctlBox: HTMLElement | null = null;
  /** Pinch to zoom and drag up/down to move the view: for big units whose heads go off the top. Off again with
   *  false (the view goes back to normal). */
  viewControls(on: boolean) {
    this.ctl = on; this.canvas.style.touchAction = on ? 'none' : 'pan-y';
    if (!on) { this.ctlBox?.remove(); this.ctlBox = null; this.zoom = 1; this.pan = 0; this.frame(); return; }
    // (no buttons any more: pinch with two fingers to zoom, drag up and down to move the view)
  }
  /** set: the camera stays put for every unit, framed on a normal-size unit, so a boss really looks bigger (its head can go past the top) */
  private size: number | undefined;

  /** Camera close enough that the character fills the view; backs off in narrow views so it still fits. */
  private tall = false;
  private frame() {
    if (!this.av || !this.av.root.visible) return;
    if (this.size !== undefined) { // fixed camera, feet at the bottom, top of the view exactly at a normal unit's head: a boss sticks out the top
      const f = fitBody(bodyFrame(this.av), Math.tan(THREE.MathUtils.degToRad(15))), d = f.d * Math.max(1, 0.8 / this.cam.aspect) * this.zoom;
      this.cam.position.set(0, f.y + this.pan, d); this.cam.lookAt(0, f.y + this.pan, 0); return;
    }
    const d = (this.tall ? 6.1 : 5.5) * Math.max(1, 0.8 / this.cam.aspect) * this.zoom;
    this.cam.position.set(0, 1.4 + this.pan, d); this.cam.lookAt(0, (this.tall ? 1.38 : 1.25) + this.pan, 0);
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
  // forceContextLoss frees the browser's 3D context now (phones only allow ~16; when they run out the oldest one,
  // the world view, goes blank and the whole screen shows the sky-blue page behind it)
  dispose() { this.alive = false; this.r.dispose(); this.r.forceContextLoss(); this.av?.dispose(); }
}
