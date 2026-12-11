import * as THREE from 'three';
import { Avatar } from '../avatar';
import { ATLAS_W, ATLAS_H, FACE_LABELS, PALETTE, atlasPos, faceDims, PART_LABELS, Skin, fillFace, fillPart, idx, rgbOf, hexOf, customColor } from '../skin';
import { ICONS } from './icons';
import { el, $ } from './hud';
import type { Audio } from '../audio';

type Tool = 'pencil' | 'fill' | 'dropper' | 'noise';

const MAX_SIZE = 10;
const MIRROR_PART = [0, 1, 3, 2, 5, 4];
const MIRROR_FACE = [1, 0, 2, 3, 4, 5]; // right<->left

export function openSkinEditor(initial: Skin, audio: Audio, onSave: (s: Skin) => void, onClose?: () => void) {
  let skin = initial.slice();
  const history: Skin[] = [];
  let part = 0, face = 4, color = 12, tool: Tool = 'pencil', mirror = false, size = 1, noiseLv = 4;
  const hidden = new Set<number>(); // body parts hidden with the eye tool
  let stroke = new Set<string>();   // pixels already changed in this stroke (noise changes each pixel once)

  const root = el('div', 'editor');
  root.innerHTML = `
    <div class="ed-top"><h2>EDITOR</h2><div class="ed-actions">
      <button class="hb pill-btn ghost" data-a="cancel">Cancel</button>
      <button class="hb pill-btn" data-a="save">Save</button></div></div>
    <div class="ed-main">
      <div class="ed-preview"><canvas></canvas></div>
      <div class="ed-panel">
        <div class="tabs parts"></div>
        <div class="tabs faces"></div>
        <div class="ed-work">
          <div class="grid-wrap"><canvas class="grid"></canvas></div>
          <div class="tools"></div>
        </div>
        <div class="palette"></div>
      </div>
    </div>`;
  document.getElementById('ui')!.append(root);
  requestAnimationFrame(() => root.classList.add('open'));
  audio.setTrack('editor');

  // ---------- 3D preview ----------
  const pcan = $<HTMLCanvasElement>('.ed-preview canvas', root);
  const renderer = new THREE.WebGLRenderer({ canvas: pcan, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a7aa8', 2.2));
  const dl = new THREE.DirectionalLight('#ffffff', 1.4); dl.position.set(2, 4, 5); scene.add(dl);
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  // zoom: the camera looks straight at the model; pinch (or mouse wheel) moves it closer, toward the fingers
  const FAR = 6.2, NEAR = 1.3, HOME_X = 0, HOME_Y = 1.25;
  let camD = FAR, camX = HOME_X, camY = HOME_Y;
  const tanH = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
  const placeCam = () => {
    camD = Math.min(FAR, Math.max(NEAR, camD));
    const k = (FAR - camD) / (FAR - NEAR); // 0 zoomed out .. 1 zoomed in: the further in, the further you can look around
    camX = Math.min(HOME_X + 1.1 * k, Math.max(HOME_X - 1.1 * k, camX));
    camY = Math.min(HOME_Y + 1.3 * k, Math.max(HOME_Y - 1.2 * k, camY));
    cam.position.set(camX, camY, camD); cam.lookAt(camX, camY, 0);
  };
  placeCam();
  const zoomAt = (f: number, sx: number, sy: number) => {
    const r = pcan.getBoundingClientRect();
    const nx = ((sx - r.left) / r.width) * 2 - 1, ny = -((sy - r.top) / r.height) * 2 + 1;
    const wx = camX + nx * camD * tanH * cam.aspect, wy = camY + ny * camD * tanH; // point under the finger
    camD = Math.min(FAR, Math.max(NEAR, camD / f));
    camX = wx - nx * camD * tanH * cam.aspect; camY = wy - ny * camD * tanH; placeCam();
  };
  const panBy = (dx: number, dy: number) => {
    const r = pcan.getBoundingClientRect(), u = (2 * camD * tanH) / r.height;
    camX -= dx * u; camY += dy * u; placeCam();
  };
  const av = new Avatar(skin);
  av.shadow.visible = false;
  // the model turns around its middle: swipe left/right spins it, swipe up/down tips it over to see the top and bottom
  const CENTER_Y = 1.2;
  const pivot = new THREE.Group(); pivot.position.y = CENTER_Y; scene.add(pivot);
  const holder = new THREE.Group(); holder.position.y = -CENTER_Y; pivot.add(holder);
  holder.add(av.root);
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.1, 0.2, 32), new THREE.MeshLambertMaterial({ color: '#ffd23c' }));
  pedestal.position.y = -0.1; scene.add(pedestal); // the stand stays still; only the character turns
  let spin = 0.35, spinVel = 0, tilt = 0, tiltVel = 0, alive = true, last = performance.now();

  const resize = () => {
    const r = pcan.parentElement!.getBoundingClientRect();
    renderer.setSize(r.width, r.height, false);
    cam.aspect = r.width / Math.max(1, r.height); cam.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize); ro.observe(pcan.parentElement!);

  const loop = () => {
    if (!alive) return;
    const now = performance.now(); const dt = Math.min(0.05, (now - last) / 1000); last = now;
    spin += spinVel; spinVel *= 0.9;
    tilt = Math.min(1.57, Math.max(-1.57, tilt + tiltVel)); tiltVel *= 0.9;
    pivot.rotation.set(tilt, spin, 0); // spin first, then tip toward/away from you
    av.update(dt, 0, true, 0);
    renderer.render(scene, cam);
    requestAnimationFrame(loop);
  };
  loop();

  // paint on model / drag to rotate
  const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
  let dragging: 'spin' | 'paint' | null = null; let lastX = 0, lastY = 0; let strokeStarted = false;
  const hitModel = (e: PointerEvent) => {
    const r = pcan.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    const h = ray.intersectObjects(av.meshes.filter((m) => m.visible), false)[0];
    if (!h || !h.uv) return null;
    const ax = h.uv.x * ATLAS_W, ay = (1 - h.uv.y) * ATLAS_H;
    for (let p = 0; p < 6; p++) for (let f = 0; f < 6; f++) {
      const [fx, fy] = atlasPos(p, f), [w, hh] = faceDims(p, f);
      if (ax >= fx && ax < fx + w && ay >= fy && ay < fy + hh) return { p, f, x: Math.floor(ax - fx), y: Math.floor(ay - fy) };
    }
    return null;
  };
  const fingers = new Map<number, { x: number; y: number }>(); let pinchD = 0, pinchMid = { x: 0, y: 0 };
  pcan.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });
  pcan.addEventListener('pointerdown', (e) => {
    pcan.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size >= 2) { // second finger: zoom/move instead of painting or spinning
      if (dragging === 'paint' && strokeStarted) { const h = history.pop(); if (h) { skin = h; commit(); } }
      dragging = null; const [a, b] = [...fingers.values()];
      pinchD = Math.hypot(a.x - b.x, a.y - b.y); pinchMid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; return;
    }
    const hit = hitModel(e);
    if (hit) { dragging = 'paint'; strokeStarted = false; part = hit.p; face = hit.f; refreshTabs(); applyAt(hit.p, hit.f, hit.x, hit.y, !strokeStarted); strokeStarted = true; }
    else { dragging = 'spin'; lastX = e.clientX; lastY = e.clientY; spinVel = tiltVel = 0; }
  });
  pcan.addEventListener('pointermove', (e) => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size >= 2) {
      const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (pinchD > 0) zoomAt(d / pinchD, mid.x, mid.y);
      panBy(mid.x - pinchMid.x, mid.y - pinchMid.y);
      pinchD = d; pinchMid = mid; return;
    }
    if (dragging === 'spin') {
      const dx = e.clientX - lastX, dy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY;
      spinVel = dx * 0.004; spin += dx * 0.012;          // pull right: it turns to the right
      tiltVel = dy * 0.004; tilt += dy * 0.012;          // pull down: the top comes toward you
    }
    else if (dragging === 'paint' && (tool === 'pencil' || tool === 'noise')) { const h = hitModel(e); if (h) applyAt(h.p, h.f, h.x, h.y, false); }
  });
  const lift = (e: PointerEvent) => { fingers.delete(e.pointerId); if (fingers.size < 2) pinchD = 0; dragging = null; };
  pcan.addEventListener('pointerup', lift); pcan.addEventListener('pointercancel', lift);

  // ---------- 2D grid ----------
  const grid = $<HTMLCanvasElement>('.grid', root);
  const gctx = grid.getContext('2d')!;
  const drawGrid = () => {
    const [w, h] = faceDims(part, face);
    const CELL = Math.floor(320 / Math.max(w, h)); // canvas pixels per skin pixel (CSS scales it to fit)
    if (grid.width !== w * CELL || grid.height !== h * CELL) { grid.width = w * CELL; grid.height = h * CELL; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      gctx.fillStyle = hexOf(skin[idx(part, face, x, y)]);
      gctx.fillRect(x * CELL, y * CELL, CELL, CELL);
    }
    gctx.strokeStyle = 'rgba(0,0,0,0.14)'; gctx.lineWidth = 1;
    for (let i = 0; i <= w; i++) { gctx.beginPath(); gctx.moveTo(i * CELL + 0.5, 0); gctx.lineTo(i * CELL + 0.5, h * CELL); gctx.stroke(); }
    for (let i = 0; i <= h; i++) { gctx.beginPath(); gctx.moveTo(0, i * CELL + 0.5); gctx.lineTo(w * CELL, i * CELL + 0.5); gctx.stroke(); }
  };
  const gridCell = (e: PointerEvent) => {
    const r = grid.getBoundingClientRect(), [w, h] = faceDims(part, face);
    const x = Math.floor(((e.clientX - r.left) / r.width) * w), y = Math.floor(((e.clientY - r.top) / r.height) * h);
    return x >= 0 && y >= 0 && x < w && y < h ? { x, y } : null;
  };
  let gridDown = false;
  grid.addEventListener('pointerdown', (e) => { sizeBox.hidden = nzBox.hidden = true; grid.setPointerCapture(e.pointerId); gridDown = true; const c = gridCell(e); if (c) applyAt(part, face, c.x, c.y, true); });
  grid.addEventListener('pointermove', (e) => { if (!gridDown || (tool !== 'pencil' && tool !== 'noise')) return; const c = gridCell(e); if (c) applyAt(part, face, c.x, c.y, false); });
  grid.addEventListener('pointerup', () => { gridDown = false; });

  const pushHistory = () => { history.push(skin.slice()); if (history.length > 40) history.shift(); };
  const commit = () => { av.setSkin(skin); drawGrid(); };

  // noise: take the pixel's own colour and make it a little lighter, a little darker, or leave it.
  // Low strength = small, gentle changes on fewer pixels (smooth); high = big changes on most pixels (coarse).
  const noisy = (v: number) => {
    const t = noiseLv / MAX_SIZE;                 // 0.1 .. 1
    if (Math.random() > 0.35 + 0.55 * t) return v; // the rest stay the same
    const amt = (4 + 66 * t) * (0.35 + 0.65 * Math.random()) * (Math.random() < 0.5 ? -1 : 1);
    const [r, g, b] = rgbOf(v).map((c) => Math.round(Math.min(255, Math.max(0, c + amt))));
    return customColor(r, g, b);
  };
  function applyAt(p: number, f: number, x: number, y: number, newStroke: boolean) {
    if (tool === 'dropper') { color = skin[idx(p, f, x, y)]; refreshPalette(); setTool('pencil'); audio.play('click'); return; }
    if (newStroke) pushHistory();
    const mp = MIRROR_PART[p];
    if (tool === 'fill') {
      fillFace(skin, p, f, color);
      if (mirror && mp !== p) fillFace(skin, mp, MIRROR_FACE[f], color);
    } else {
      // a round brush `size` pixels across, kept inside this side of the part
      if (newStroke) stroke = new Set();
      const [w, h] = faceDims(p, f), o = (size - 1) / 2, lim = Math.max(0, (size / 2) ** 2 - 0.3);
      let changed = false;
      const put = (pp: number, ff: number, cx: number, cy: number) => {
        const key = pp + ',' + ff + ',' + cx + ',' + cy;
        if (stroke.has(key)) return; stroke.add(key);
        const k = idx(pp, ff, cx, cy), was = skin[k];
        const now = tool === 'noise' ? noisy(was) : color;
        if (now !== was) { skin[k] = now; changed = true; }
      };
      for (let a = 0; a < size; a++) for (let b = 0; b < size; b++) {
        const dx = a - o, dy = b - o;
        if (dx * dx + dy * dy > lim) continue;
        const cx = Math.round(x + dx - (size % 2 ? 0 : 0.5)), cy = Math.round(y + dy - (size % 2 ? 0 : 0.5));
        if (cx < 0 || cy < 0 || cx >= w || cy >= h) continue;
        put(p, f, cx, cy);
        if (mirror && mp !== p) {
          const mf = MIRROR_FACE[f];
          const flip = f === 4 || f === 5 || f === 2 || f === 3; // front/back/top/bottom mirror horizontally
          put(mp, mf, flip ? faceDims(mp, mf)[0] - 1 - cx : cx, cy);
        }
      }
      if (!changed) return;
    }
    audio.play('paint');
    commit();
  }

  // ---------- tabs ----------
  const partTabs = $('.parts', root), faceTabs = $('.faces', root);
  PART_LABELS.forEach((l, i) => { const b = el('button', 'tab', l); b.onclick = () => { part = i; audio.play('click'); refreshTabs(); }; partTabs.append(b); });
  FACE_LABELS.forEach((l, i) => { const b = el('button', 'tab small', l); b.onclick = () => { face = i; audio.play('click'); refreshTabs(); }; faceTabs.append(b); });
  function refreshEye() { toolBtns.eye?.classList.toggle('on', hidden.size > 0); }
  function refreshTabs() {
    [...partTabs.children].forEach((c, i) => c.classList.toggle('on', i === part));
    [...faceTabs.children].forEach((c, i) => c.classList.toggle('on', i === face));
    refreshEye();
    drawGrid();
  }

  // ---------- tools ----------
  const tools = $('.tools', root);
  const toolBtns: Record<string, HTMLElement> = {};
  const mk = (id: string, icon: string, title: string, fn: () => void) => {
    const b = el('button', 'hb tool', icon); b.title = title; b.onclick = () => { audio.play('click'); fn(); }; tools.append(b); toolBtns[id] = b; return b;
  };
  function setTool(t: Tool) { tool = t; for (const k of ['pencil', 'fill', 'dropper', 'noise']) toolBtns[k].classList.toggle('on', k === t); }
  mk('pencil', ICONS.pencil, 'Pencil', () => setTool('pencil'));
  mk('fill', ICONS.bucket, 'Fill face', () => setTool('fill'));
  mk('dropper', ICONS.dropper, 'Pick color', () => setTool('dropper'));
  mk('mirror', ICONS.mirror, 'Mirror left/right limbs', () => { mirror = !mirror; toolBtns.mirror.classList.toggle('on', mirror); });
  mk('part', '<b>ALL</b>', 'Fill whole part', () => { pushHistory(); fillPart(skin, part, color); if (mirror && MIRROR_PART[part] !== part) fillPart(skin, MIRROR_PART[part], color); commit(); });
  mk('undo', ICONS.undo, 'Undo', () => { const h = history.pop(); if (h) { skin = h; commit(); } else audio.play('error'); });
  mk('noise', ICONS.dice, 'Noise: makes pixels randomly a bit lighter, darker or the same', () => {
    if (tool === 'noise') nzBox.hidden = !nzBox.hidden; else { setTool('noise'); nzBox.hidden = false; }
    sizeBox.hidden = true;
  });
  // eye: hide the selected body part so the sides behind it are easy to paint (tap again to show it)
  const partMesh = (p: number) => av.meshes.find((m) => m.parent === [av.head, av.body, av.armL, av.armR, av.legL, av.legR][p]);
  // tap: hide the selected part. Tap again: every part shows again.
  mk('eye', ICONS.eye, 'Hide the selected body part (tap again to show all)', () => {
    if (hidden.size) hidden.clear(); else hidden.add(part);
    for (let p = 0; p < 6; p++) { const m = partMesh(p); if (m) m.visible = !hidden.has(p); }
    refreshEye();
  });
  // ruler: brush size, how many pixels across the round brush is
  const sizeBtn = mk('size', ICONS.ruler + '<i class="sz-n">1</i>', 'Brush size', () => { sizeBox.hidden = !sizeBox.hidden; nzBox.hidden = true; });
  const sizeBox = el('div', 'sz-box', `<span>Brush size</span><input type="range" min="1" max="${MAX_SIZE}" step="1" value="1"><b>1 px</b>`);
  sizeBox.hidden = true; $('.ed-work', root).append(sizeBox);
  const sizeIn = $<HTMLInputElement>('input', sizeBox);
  // noise strength slider (opens when you pick the noise tool; tap the dice again to hide it)
  const nzBox = el('div', 'sz-box', `<span>Noise strength</span><input type="range" min="1" max="${MAX_SIZE}" step="1" value="${noiseLv}"><b>${noiseLv}</b>`);
  nzBox.hidden = true; $('.ed-work', root).append(nzBox);
  const nzIn = $<HTMLInputElement>('input', nzBox);
  nzIn.oninput = () => { noiseLv = Number(nzIn.value); $('b', nzBox).textContent = String(noiseLv); };
  sizeIn.oninput = () => { size = Number(sizeIn.value); $('b', sizeBox).textContent = size + ' px'; $('.sz-n', sizeBtn).textContent = String(size); };
  toolBtns.mirror.classList.toggle('on', mirror);
  setTool('pencil');

  // palette
  const pal = $('.palette', root);
  PALETTE.forEach((c, i) => {
    const b = el('button', 'sw'); b.style.background = c;
    b.onclick = () => { color = i; if (tool === 'dropper') setTool('pencil'); refreshPalette(); audio.play('click'); };
    pal.append(b);
  });
  function refreshPalette() { [...pal.children].forEach((c, i) => c.classList.toggle('on', i === color)); }
  refreshPalette(); refreshTabs();

  const close = (save: boolean) => {
    if (save) onSave(skin); audio.play(save ? 'coin' : 'close'); audio.setTrack('lobby');
    alive = false; ro.disconnect();
    root.classList.remove('open');
    setTimeout(() => { root.remove(); av.dispose(); renderer.dispose(); renderer.forceContextLoss(); onClose?.(); }, 250);
  };
  $('[data-a=save]', root).onclick = () => close(true);
  $('[data-a=cancel]', root).onclick = () => close(false);
}
