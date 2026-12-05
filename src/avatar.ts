import * as THREE from 'three';
import { ATLAS, N, Skin, paintAtlas } from './skin';
import { ACC_BY_ID, Accessory } from './items';

export type Emote = 'wave' | 'dance' | 'cheer' | 'clap';

function partGeo(w: number, h: number, d: number, part: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const e = 0.02;
  for (let i = 0; i < uv.count; i++) {
    const f = Math.floor(i / 4);
    const u = uv.getX(i), v = uv.getY(i);
    const px = f * N + (u === 0 ? e : N - e);
    const py = part * N + (v === 1 ? e : N - e);
    uv.setXY(i, px / ATLAS, 1 - py / ATLAS);
  }
  return g;
}

/** Pixel font for text in the 3D world (name tags and speech bubbles). */
export const WORLD_FONT = '"Pixelify Sans", "Trebuchet MS", system-ui, sans-serif';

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
  label?: THREE.Sprite;
  bubble?: THREE.Sprite; bubbleT = 0;
  phase = 0; t = Math.random() * 10;
  emote: Emote | null = null; emoteT = 0;
  squash = 0; wasGrounded = true;
  shadow: THREE.Mesh;
  private accs: { a: Accessory; g: THREE.Group }[] = [];
  accIds: string[] = [];

  constructor(skin: Skin, name?: string, nameColor?: string) {
    this.canvas.width = this.canvas.height = ATLAS;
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
    // dims: chunky chibi proportions, feet at y=0
    this.legL.position.set(-0.19, 0.72, 0); add(this.legL, partGeo(0.37, 0.72, 0.4, 4), -0.36);
    this.legR.position.set(0.19, 0.72, 0); add(this.legR, partGeo(0.37, 0.72, 0.4, 5), -0.36);
    this.body.position.set(0, 0.72, 0); add(this.body, partGeo(0.76, 0.78, 0.44, 1), 0.39);
    this.armL.position.set(-0.55, 1.42, 0); add(this.armL, partGeo(0.32, 0.76, 0.34, 2), -0.32);
    this.armR.position.set(0.55, 1.42, 0); add(this.armR, partGeo(0.32, 0.76, 0.34, 3), -0.32);
    this.head.position.set(0, 0.78, 0); add(this.head, partGeo(0.86, 0.86, 0.86, 0), 0.43);
    this.body.add(this.head);
    this.armL.position.y -= 0.72; this.armR.position.y -= 0.72;
    this.body.add(this.armL, this.armR);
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
    for (const { g } of this.accs) { g.removeFromParent(); g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); }
    this.accs = []; this.accIds = [];
    for (const id of ids) {
      const a = ACC_BY_ID.get(id); if (!a) continue;
      const g = a.build();
      (a.slot === 'back' ? this.body : this.head).add(g);
      this.accs.push({ a, g }); this.accIds.push(id);
    }
  }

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

  playEmote(e: Emote) { this.emote = e; this.emoteT = e === 'dance' ? 4 : 2.6; }

  /** speed: 0..1 normalized, grounded, vy vertical velocity, groundY: world y of ground beneath */
  update(dt: number, speed: number, grounded: boolean, vy: number) {
    this.t += dt;
    for (const { a, g } of this.accs) a.animate?.(g, this.t);
    if (speed > 0.15 || !grounded) this.emote = null;
    if (this.emote) { this.emoteT -= dt; if (this.emoteT <= 0) this.emote = null; }

    if (grounded && !this.wasGrounded) this.squash = 1;
    this.wasGrounded = grounded;
    this.squash = Math.max(0, this.squash - dt * 5);

    this.phase += dt * (4 + speed * 8) * (speed > 0.05 ? 1 : 0);
    const s = Math.sin(this.phase);
    let aLx = 0, aRx = 0, aLz = 0.06, aRz = -0.06, lLx = 0, lRx = 0, bodyY = 0, bodyRy = 0, headRy = 0, headRx = 0, bodyRz = 0;

    if (!grounded) {
      const up = THREE.MathUtils.clamp(vy / 8, -1, 1);
      // arms freeze in whatever position they were in when you left the ground
      aLx = this.armL.rotation.x; aRx = this.armR.rotation.x; aLz = this.armL.rotation.z; aRz = this.armR.rotation.z;
      lLx = -0.6; lRx = 0.25; headRx = -up * 0.15;
    } else if (speed > 0.05) {
      lLx = s * 0.85 * speed; lRx = -lLx;
      aLx = -s * 0.9 * speed; aRx = -aLx;
      bodyY = Math.abs(Math.cos(this.phase)) * 0.09 * speed;
      bodyRy = s * 0.08 * speed;
      headRx = 0.05 * speed;
    } else if (this.emote) {
      const et = this.t * 1;
      if (this.emote === 'wave') {
        aRz = -2.7 + Math.sin(et * 14) * 0.35; aRx = 0; headRy = Math.sin(et * 2) * 0.2;
      } else if (this.emote === 'cheer') {
        const b = Math.abs(Math.sin(et * 8));
        aLz = 2.6 + b * 0.3; aRz = -aLz; bodyY = b * 0.25; headRx = -0.25;
      } else if (this.emote === 'clap') {
        const c = Math.sin(et * 18);
        aLx = -1.3; aRx = -1.3; aLz = -0.35 - c * 0.25; aRz = 0.35 + c * 0.25; headRx = 0.1;
      } else {
        const d = Math.sin(et * 7);
        bodyRy = d * 0.45; bodyRz = d * 0.1; bodyY = Math.abs(Math.cos(et * 7)) * 0.12;
        aLz = 1.4 + d * 1.0; aRz = -1.4 + d * 1.0; aLx = -0.4; aRx = -0.4;
        lLx = d * 0.4; lRx = -d * 0.4; headRy = -d * 0.3;
      }
    } else {
      const b = Math.sin(this.t * 2.2);
      // arms breathe outward from the resting spot and back, never inward past it
      aLz = 0.06 + (1 - Math.cos(this.t * 2.2)) * 0.045; aRz = -aLz; bodyY = b * 0.015;
      headRy = Math.sin(this.t * 0.6) * 0.18; headRx = Math.sin(this.t * 0.9) * 0.04;
    }

    const k = 16;
    this.armL.rotation.x = damp(this.armL.rotation.x, aLx, k, dt);
    this.armR.rotation.x = damp(this.armR.rotation.x, aRx, k, dt);
    this.armL.rotation.z = damp(this.armL.rotation.z, aLz, k, dt);
    this.armR.rotation.z = damp(this.armR.rotation.z, aRz, k, dt);
    this.legL.rotation.x = damp(this.legL.rotation.x, lLx, k, dt);
    this.legR.rotation.x = damp(this.legR.rotation.x, lRx, k, dt);
    this.body.position.y = damp(this.body.position.y, 0.72 + bodyY, k, dt);
    this.body.rotation.y = damp(this.body.rotation.y, bodyRy, 10, dt);
    this.body.rotation.z = damp(this.body.rotation.z, bodyRz, 10, dt);
    this.head.rotation.y = damp(this.head.rotation.y, headRy, 8, dt);
    this.head.rotation.x = damp(this.head.rotation.x, headRx, 8, dt);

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
