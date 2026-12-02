import * as THREE from 'three';
import './style.css';
import { World } from './world';
import { Avatar, Emote } from './avatar';
import { PlayerBody } from './player';
import { Input } from './input';
import { Audio } from './audio';
import { Net, PlayerInfo, Snap } from './net';
import { Hud, modal, el, $ } from './ui/hud';
import { ICONS } from './ui/icons';
import { openSkinEditor } from './ui/skinEditor';
import { Skin, decodeSkin, encodeSkin, loadSkin, randomSkin, saveSkin } from './skin';

// ---------- persistent profile ----------
const store = {
  get: (k: string, d: string) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* */ } },
};
let myName = store.get('sj.name', 'Player' + Math.floor(100 + Math.random() * 900));
let mySkin: Skin = loadSkin();
let coins = Number(store.get('sj.coins', '1200')) || 1200;
let shadows = store.get('sj.shadows', '1') === '1';

// ---------- renderer / scene ----------
const canvas = $<HTMLCanvasElement>('#game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = shadows;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 300);
const world = new World();
const scene = world.scene;
const audio = new Audio();

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < h ? 72 : 60;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize); resize();

// ---------- local player ----------
const me = new Avatar(mySkin, myName, '#ffe066');
scene.add(me.root);
const body = new PlayerBody(world.colliders);
body.onJump = () => audio.play('jump');
body.onLand = () => audio.play('land');

// ---------- camera orbit ----------
let camYaw = 0, camPitch = 0.38, camDist = 8.5;
const camTarget = new THREE.Vector3();

// ---------- tap-to-move marker ----------
const marker = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.55, 24), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false }));
marker.rotation.x = -Math.PI / 2; marker.visible = false; scene.add(marker);
let markerT = 0;

// ---------- coins (little collectibles around the plaza) ----------
const coinGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.1, 16);
coinGeo.rotateX(Math.PI / 2);
const coinMat = new THREE.MeshLambertMaterial({ color: '#ffcc33', emissive: '#a06a00', emissiveIntensity: 0.5 });
const coinsObjs: { m: THREE.Mesh; respawn: number }[] = [];
for (let i = 0; i < 14; i++) {
  const m = new THREE.Mesh(coinGeo, coinMat);
  const a = (i / 14) * Math.PI * 2, r = 8 + (i % 3) * 4;
  m.position.set(Math.cos(a) * r, 1, Math.sin(a) * r);
  m.castShadow = true; scene.add(m); coinsObjs.push({ m, respawn: 0 });
}

// ---------- remote players & NPCs ----------
interface Remote { av: Avatar; target: THREE.Vector3; ry: number; spd: number; g: boolean; vy: number; lastY: number; }
const remotes = new Map<string, Remote>();
const remoteNames = new Map<string, string>();
function addRemote(p: PlayerInfo) {
  removeRemote(p.id);
  remoteNames.set(p.id, p.name);
  const av = new Avatar(decodeSkin(p.skin) ?? randomSkin(), p.name);
  av.root.position.set(p.x, p.y, p.z); av.root.rotation.y = p.ry;
  scene.add(av.root);
  remotes.set(p.id, { av, target: new THREE.Vector3(p.x, p.y, p.z), ry: p.ry, spd: 0, g: true, vy: 0, lastY: p.y });
}
function removeRemote(id: string) { const r = remotes.get(id); if (r) { r.av.dispose(); remotes.delete(id); } }

const NPC_NAMES = ['Pixel', 'Bloop', 'Taffy', 'Jinx', 'Mochi', 'Rocket'];
const NPC_LINES = ['Nice outfit!', 'Anyone wanna race to the fountain?', 'The portal looks so cool', 'hi hi!', 'Ferris wheel is huge', 'gg', 'Check out my skin :)', 'Let\'s dance!'];
interface Npc { av: Avatar; body: PlayerBody; wait: number; }
const npcs: Npc[] = [];
function spawnNpcs() {
  if (npcs.length) return;
  NPC_NAMES.forEach((n, i) => {
    const av = new Avatar(randomSkin(), n, '#bde0ff');
    const b = new PlayerBody(world.colliders);
    b.pos.set(Math.cos(i) * 12, 0, Math.sin(i) * 12);
    scene.add(av.root);
    npcs.push({ av, body: b, wait: Math.random() * 3 });
  });
}
function clearNpcs() { npcs.forEach((n) => n.av.dispose()); npcs.length = 0; }
function updateNpcs(dt: number) {
  for (const n of npcs) {
    if (!n.body.target) {
      n.wait -= dt;
      if (n.wait <= 0) {
        const r = Math.random();
        if (r < 0.2) { n.av.playEmote((['wave', 'dance', 'cheer', 'clap'] as Emote[])[(Math.random() * 4) | 0]); n.wait = 3; }
        else if (r < 0.3) { n.av.say(NPC_LINES[(Math.random() * NPC_LINES.length) | 0]); n.wait = 2; }
        else { n.body.target = new THREE.Vector3(-22 + Math.random() * 44, 0, -20 + Math.random() * 40); n.wait = 1 + Math.random() * 4; }
      }
    }
    const wish = new THREE.Vector2();
    n.body.update(dt, wish, Math.random() < 0.002);
    n.av.root.position.copy(n.body.pos); n.av.root.rotation.y = n.body.yaw;
    n.av.update(dt, n.body.speed01 * 0.8, n.body.grounded, n.body.vel.y);
  }
}

// ---------- HUD ----------
const hud = new Hud({ click: () => audio.play('click'), menu: (id) => openMenu(id), jump: () => { jumpQueued = true; } }, myName);
let jumpQueued = false;
let chatLog: HTMLElement | null = null;
const chatHistory: { n: string; m: string; mine: boolean }[] = [];

function addChat(name: string, m: string, mine = false) {
  chatHistory.push({ n: name, m, mine }); if (chatHistory.length > 50) chatHistory.shift();
  if (chatLog) renderChatLog();
}
function renderChatLog() {
  if (!chatLog) return;
  chatLog.innerHTML = '';
  for (const c of chatHistory) { const row = el('div', 'msg' + (c.mine ? ' mine' : '')); const b = el('b'); b.textContent = c.n + ': '; row.append(b, document.createTextNode(c.m)); chatLog.append(row); }
  chatLog.scrollTop = chatLog.scrollHeight;
}

function doEmote(e: Emote) { me.playEmote(e); net.send({ t: 'emote', e }); }

function openMenu(id: string) {
  audio.play('open');
  switch (id) {
    case 'wardrobe':
      hud.setVisible(false);
      openSkinEditor(mySkin, audio, (s) => {
        mySkin = s; saveSkin(s); me.setSkin(s); net.send({ t: 'skin', skin: encodeSkin(s) });
        hud.toast('Outfit saved!'); me.playEmote('cheer');
      });
      // HUD returns when editor closes
      const obs = new MutationObserver(() => { if (!document.querySelector('.editor')) { hud.setVisible(true); obs.disconnect(); } });
      obs.observe(document.getElementById('ui')!, { childList: true });
      break;
    case 'emotes': {
      const { body: b, close } = modal('EMOTES', undefined, 'small');
      const grid = el('div', 'emote-grid');
      ([['wave', '👋', 'Wave'], ['dance', '🕺', 'Dance'], ['cheer', '🙌', 'Cheer'], ['clap', '👏', 'Clap']] as const).forEach(([e, ic, l]) => {
        const btn = el('button', 'hb emote', `<i>${ic}</i><span>${l}</span>`);
        btn.onclick = () => { audio.play('pop'); doEmote(e); close(); };
        grid.append(btn);
      });
      b.append(grid);
      break;
    }
    case 'chat': {
      const { body: b } = modal('CHAT', () => { chatLog = null; }, 'chat');
      chatLog = el('div', 'chat-log'); b.append(chatLog); renderChatLog();
      const form = el('form', 'chat-form', `<input maxlength="120" placeholder="Say something…" enterkeyhint="send"><button class="hb send">${ICONS.send}</button>`);
      const input = $<HTMLInputElement>('input', form);
      const quick = el('div', 'quick');
      ['Hi!', 'GG', 'Nice skin!', 'Follow me', 'LOL'].forEach((q) => { const qb = el('button', 'chip', q); qb.type = 'button'; qb.onclick = () => sendChat(q); quick.append(qb); });
      form.onsubmit = (e) => { e.preventDefault(); sendChat(input.value); input.value = ''; };
      b.append(quick, form);
      setTimeout(() => input.focus(), 250);
      break;
    }
    case 'settings': {
      const { body: b } = modal('SETTINGS', undefined, 'small');
      b.innerHTML = `
        <label class="field"><span>Name</span><input class="f-name" maxlength="16"></label>
        <label class="field"><span>Server</span><input class="f-srv" placeholder="ws://192.168.1.10:8080/ws" autocapitalize="off" spellcheck="false"></label>
        <div class="row"><button class="hb pill-btn f-connect">Connect</button><button class="hb pill-btn ghost f-off">Go offline</button></div>
        <div class="toggles"><label><input type="checkbox" class="f-music"> Music</label><label><input type="checkbox" class="f-sfx"> Sound FX</label><label><input type="checkbox" class="f-shadow"> Shadows</label></div>
        <p class="muted">Controls: left thumb = joystick · swipe right side = look · pinch = zoom · tap the ground = walk there.</p>`;
      const fn = $<HTMLInputElement>('.f-name', b), fs = $<HTMLInputElement>('.f-srv', b);
      fn.value = myName; fs.value = Net.defaultUrl();
      fn.onchange = () => {
        const n = fn.value.replace(/[<>]/g, '').trim().slice(0, 16); if (!n) return;
        myName = n; store.set('sj.name', n); me.setName(n, '#ffe066'); hud.setName(n); net.send({ t: 'name', name: n });
      };
      $('.f-connect', b).onclick = () => { store.set('sj.server', fs.value.trim()); net.connect(fs.value.trim()); hud.toast('Connecting…'); };
      $('.f-off', b).onclick = () => { store.set('sj.server', ''); fs.value = ''; net.connect(''); };
      const fm = $<HTMLInputElement>('.f-music', b), fx = $<HTMLInputElement>('.f-sfx', b), fsh = $<HTMLInputElement>('.f-shadow', b);
      fm.checked = audio.musicOn; fx.checked = audio.sfxOn; fsh.checked = shadows;
      fm.onchange = () => audio.setMusic(fm.checked);
      fx.onchange = () => audio.setSfx(fx.checked);
      fsh.onchange = () => {
        shadows = fsh.checked; store.set('sj.shadows', shadows ? '1' : '0');
        renderer.shadowMap.enabled = shadows;
        scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) m.needsUpdate = true; });
      };
      break;
    }
    case 'play':
      hud.toast('Head through the portal! Mini-games are coming soon.');
      body.target = new THREE.Vector3(world.portalPos.x, 0, world.portalPos.z + 3);
      showMarker(body.target);
      break;
    default: {
      const titles: Record<string, string> = { friends: 'FRIENDS', bag: 'BAG', shop: 'SHOP', mail: 'MAIL', daily: 'DAILY GIFT', ranks: 'RANKINGS', events: 'EVENTS', quests: 'QUESTS' };
      const { body: b } = modal(titles[id] ?? id.toUpperCase(), undefined, 'small');
      if (id === 'daily') {
        const claimed = store.get('sj.daily', '') === new Date().toDateString();
        b.innerHTML = `<div class="soon"><div class="big">🎁</div><p>${claimed ? 'Come back tomorrow for another gift!' : 'Your daily gift is ready!'}</p></div>`;
        if (!claimed) {
          const c = el('button', 'hb pill-btn', 'Claim 100 coins');
          c.onclick = () => { store.set('sj.daily', new Date().toDateString()); addCoins(100); c.remove(); $('p', b).textContent = 'Claimed! See you tomorrow.'; };
          b.append(c);
        }
      } else if (id === 'friends') {
        const names = [...remotes.keys()].map((k) => remoteNames.get(k) ?? 'Player');
        b.innerHTML = `<div class="soon"><div class="big">🤝</div><p></p></div>`;
        $('p', b).textContent = net.online ? (names.length ? `In this lobby: ${names.join(', ')}` : 'Nobody else here yet — invite a friend!') : 'Connect to a server in Settings to play with friends.';
      } else {
        b.innerHTML = `<div class="soon"><div class="big">🚧</div><p>Coming soon!</p></div>`;
      }
    }
  }
}

function sendChat(text: string) {
  const m = text.trim().slice(0, 120); if (!m) return;
  if (net.online) net.send({ t: 'chat', m });
  else { me.say(m); addChat(myName, m, true); }
  audio.play('pop');
}

function addCoins(n: number) { coins += n; store.set('sj.coins', String(coins)); hud.bumpCoins(coins); audio.play('coin'); }
hud.bumpCoins(coins);

// ---------- networking ----------
const net = new Net({
  welcome(_id, players) { remotes.forEach((_, id) => removeRemote(id)); players.forEach(addRemote); clearNpcs(); audio.play('join'); hud.toast('Connected to lobby!'); },
  join(p) { addRemote(p); addChat('★', `${p.name} joined`); audio.play('pop'); },
  leave(id) { if (remotes.has(id)) addChat('★', `${remoteNames.get(id) ?? 'A player'} left`); removeRemote(id); remoteNames.delete(id); },
  snap(s: Snap[]) {
    for (const [id, x, y, z, ry, spd, g] of s) {
      if (id === net.myId) continue;
      const r = remotes.get(id); if (!r) continue;
      r.target.set(x, y, z); r.ry = ry; r.spd = spd; r.g = !!g;
    }
  },
  chat(id, m) {
    if (id === net.myId) { me.say(m); addChat(myName, m, true); return; }
    const r = remotes.get(id); if (r) { r.av.say(m); addChat(remoteNames.get(id) ?? 'Player', m); }
  },
  emote(id, e) { remotes.get(id)?.av.playEmote(e as Emote); },
  skin(id, s) { const sk = decodeSkin(s); if (sk) remotes.get(id)?.av.setSkin(sk); },
  name(id, n) { remoteNames.set(id, n); remotes.get(id)?.av.setName(n); },
  status(on, count) { hud.setOnline(on, count); if (!on) { remotes.forEach((_, id) => removeRemote(id)); spawnNpcs(); } },
}, () => ({ name: myName, skin: encodeSkin(mySkin), x: body.pos.x, y: body.pos.y, z: body.pos.z, ry: body.yaw }));

// ---------- input ----------
const input = new Input(canvas);
const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
function showMarker(p: THREE.Vector3) { marker.position.set(p.x, p.y + 0.05, p.z); marker.visible = true; markerT = 0; }
input.onTap = (x, y) => {
  ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(world.ground, false)[0];
  if (!hit || hit.point.distanceTo(body.pos) > 45) return;
  // only walk to roughly horizontal surfaces
  if (hit.face && hit.face.normal.y < 0.5) return;
  body.target = hit.point.clone();
  showMarker(hit.point);
  audio.play('click');
};

// ---------- loading / start ----------
const loader = $('#loader');
function start() {
  audio.start();
  loader.classList.add('gone');
  setTimeout(() => loader.remove(), 600);
  hud.setVisible(true);
  net.connect(Net.defaultUrl());
  if (!net.ws) spawnNpcs();
  setTimeout(() => hud.toast('Welcome to the plaza! Tap the ground to walk.'), 700);
}
setTimeout(() => {
  loader.classList.add('ready');
  loader.addEventListener('pointerup', start, { once: true });
}, 900);
hud.setVisible(false);

// ---------- main loop ----------
const clock = new THREE.Clock();
const fwd = new THREE.Vector3(), right = new THREE.Vector3(), wish = new THREE.Vector2();
let portalCooldown = 0;

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  // camera controls
  camYaw -= input.lookDX * 0.006;
  camPitch = THREE.MathUtils.clamp(camPitch + input.lookDY * 0.005, -0.15, 1.25);
  camDist = THREE.MathUtils.clamp(camDist + input.zoomDelta, 3.5, 16);

  // movement relative to camera
  const ax = input.axis();
  fwd.set(-Math.sin(camYaw), 0, -Math.cos(camYaw));
  right.set(-fwd.z, 0, fwd.x);
  wish.set(fwd.x * ax.y + right.x * ax.x, fwd.z * ax.y + right.z * ax.x);
  const jump = input.jumpPressed || jumpQueued; jumpQueued = false;
  const hadTarget = !!body.target;
  body.update(dt, wish, jump);
  if (hadTarget && !body.target) marker.visible = false;

  me.root.position.copy(body.pos);
  me.root.rotation.y = body.yaw;
  me.update(dt, body.speed01, body.grounded, body.vel.y);
  net.state(body.pos.x, body.pos.y, body.pos.z, body.yaw, body.speed01, body.grounded);

  // remotes: smooth interpolation toward latest snapshot
  for (const r of remotes.values()) {
    const p = r.av.root.position;
    const k = 1 - Math.exp(-12 * dt);
    if (p.distanceTo(r.target) > 8) p.copy(r.target); else p.lerp(r.target, k);
    let d = r.ry - r.av.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    r.av.root.rotation.y += d * k;
    r.vy = (p.y - r.lastY) / Math.max(dt, 1e-3); r.lastY = p.y;
    r.av.update(dt, r.spd, r.g, r.vy);
  }
  updateNpcs(dt);

  // marker anim
  if (marker.visible) {
    markerT += dt;
    const s = 1 + Math.sin(markerT * 8) * 0.15;
    marker.scale.set(s, s, s);
    (marker.material as THREE.MeshBasicMaterial).opacity = 0.6 + Math.sin(markerT * 8) * 0.3;
  }

  // coins
  for (const c of coinsObjs) {
    if (c.respawn > 0) { c.respawn -= dt; c.m.visible = c.respawn <= 0; continue; }
    c.m.rotation.y = t * 3; c.m.position.y = 1 + Math.sin(t * 2 + c.m.position.x) * 0.15;
    if (c.m.position.distanceTo(new THREE.Vector3(body.pos.x, body.pos.y + 1, body.pos.z)) < 1.1) { c.m.visible = false; c.respawn = 20; addCoins(5); }
  }

  // portal proximity
  portalCooldown -= dt;
  if (portalCooldown <= 0 && Math.hypot(body.pos.x - world.portalPos.x, body.pos.z - world.portalPos.z) < 2.2) {
    portalCooldown = 4; audio.play('join'); hud.toast('✨ Mini-game portal: opening soon!'); me.playEmote('cheer');
  }

  world.update(t, dt);
  world.sun.position.set(body.pos.x + 18, 30, body.pos.z + 12);
  world.sun.target.position.set(body.pos.x, 0, body.pos.z);

  // camera follow
  camTarget.lerp(new THREE.Vector3(body.pos.x, body.pos.y + 1.7, body.pos.z), 1 - Math.exp(-10 * dt));
  const cp = Math.cos(camPitch);
  camera.position.set(
    camTarget.x + Math.sin(camYaw) * cp * camDist,
    Math.max(0.4, camTarget.y + Math.sin(camPitch) * camDist),
    camTarget.z + Math.cos(camYaw) * cp * camDist,
  );
  camera.lookAt(camTarget);

  renderer.render(scene, camera);
  input.endFrame();
  requestAnimationFrame(frame);
}
camTarget.set(body.pos.x, 1.7, body.pos.z);
frame();
