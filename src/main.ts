import './wipe';
import { getFrameCap, setFrameCap } from './frameCap'; // (first: every animation loop goes through it)
import { getAtkFps, setAtkFps } from './battle3d';
import { getBrightness, setBrightness, getBlueLight, setBlueLight, lightBoost, onBrightness, DEF_BRIGHT, DEF_BLUE } from './brightness';
import { openRpg, rpgOpen, setLevelEdit, redrawMap, onlineUnlocked, rpgFighting, showOnlinePage, chargeQuitFight } from './ui/rpg';
import { initOnline, handleOnlineDm, onlinePeerLeft } from './ui/online';
import './customLevels';
import { seeAll, setSeeAll } from './seeAll';
import { unitEditOn, setUnitEditOn } from './unitEdits';
import * as THREE from 'three';
import { findPath } from './path';
import './style.css';
import '@fontsource/pixelify-sans/600.css';
import { Social, Online } from './social';
import { openFriends, openMail, showPlayerCard, socialChanged, closePlayerCard, SocialCtx } from './ui/social';
import { initTrade, openTrading, handleTradeDm, tradePeerLeft } from './ui/trade';
import { World } from './world';
import { Avatar, Emote, WORLD_FONT } from './avatar';
import { PlayerBody, RADIUS } from './player';
import { Input } from './input';
import { Audio } from './audio';
import { Net, PlayerInfo, Snap, Listing, ServerInfo, MAX_PLAYERS } from './net';
import { Hud, modal, el, $ } from './ui/hud';
import { openSkinEditor } from './ui/skinEditor';
import { exportSave, readSave, applySave } from './backup';
import { ChatBox } from './ui/chat';
import { openBag, openShop, Seller, StoreCtx } from './ui/store';
import { openBuy } from './ui/buy';
import { starSvg, starTier, STAR_TIERS, MAX_STAR_LEVEL } from './ui/star';
import { Inventory } from './inventory';
import { decodeSkin, encodeSkin, randomSkin } from './skin';
import { thumbs } from './thumbs';
import { UNIT_BY_ID } from './units';
import { UNIT_EMOTES, allBossItems } from './prizes';
import { emoteValue, toGems, notePlayer, emoteRarityInfo, exchangeRate, GEM_COINS } from './value';
import { myPlace } from './place';
import { watchForUpdates, updateNow } from './update';
import { myId, myRole, roleOf, command, claimOwner, identityReady, onRecords, fmtTime, ModKind } from './admin';

// ---------- persistent profile ----------
const store = {
  get: (k: string, d: string) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* */ } },
};
let myName = store.get('sj.name', 'Player' + Math.floor(100 + Math.random() * 900));
const inv = new Inventory();
let shadows = store.get('sj.shadows', '1') === '1';

// ---------- renderer / scene ----------
const canvas = $<HTMLCanvasElement>('#game');
// Phones with sharp screens (2x or more) don't need edge smoothing (MSAA): at that size the edges already look smooth,
// and skipping it saves a lot of the graphics chip's work every frame, so the phone stays cooler. (Same size, same fps.)
const renderer = new THREE.WebGLRenderer({ canvas, antialias: window.devicePixelRatio < 2, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = shadows;
renderer.shadowMap.type = THREE.PCFShadowMap; // (the soft kind samples the shadow many more times per pixel: hot on phones, looks almost the same)
renderer.shadowMap.autoUpdate = false; // the shadows are redrawn every other frame (see frame()): half the extra 3D pass, same fps
let shadowTick = 0;
// if the phone drops the world's 3D context (too many 3D views open at once), let it come back instead of leaving
// the sky-blue page showing through a blank canvas
canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 260);
const world = new World();
world.setLightBoost(lightBoost()); onBrightness(() => world.setLightBoost(lightBoost()));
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
// Reflective items mirror the real world around them: a small 360° picture of the lobby, taken where you stand about
// once a second (only while someone here wears one), is what their metal reflects. Your Reflective items also throw
// their tinted light onto the ground and things near you (one small light, made the first time you wear one).
const envRT = new THREE.WebGLCubeRenderTarget(64);
const envCam = new THREE.CubeCamera(0.3, 80, envRT);
envCam.coordinateSystem = renderer.coordinateSystem; envCam.updateCoordinateSystem();
let envWait = 0, envFace = 0, envAt = new THREE.Vector3(1e9, 0, 0), reflLight: THREE.SpotLight | null = null, reflShade = 1, reflShadeT = 0, reflK = 0;
const rP = new THREE.Vector3(), rN = new THREE.Vector3(), rS = new THREE.Vector3(), rR = new THREE.Vector3();
const me = new Avatar(inv.currentSkin(), myName, '#ffe066');
me.setEnv(envRT.texture);
me.setAccessories(inv.accIds());
scene.add(me.root);
const body = new PlayerBody(world.colliders);
body.hop = true; // the walk to the portal hops over the fountain rim
body.onJump = () => audio.play('jump');
body.onLand = () => audio.play('land');

// ---------- camera orbit ----------
let camYaw = 0, camPitch = 0.38, camDist = 8.5;
const camTarget = new THREE.Vector3();

let path: THREE.Vector3[] = []; // waypoints left on the walk to the portal


// ---------- remote players ----------
/** target: its last reported spot; vel: how fast it was moving between its last two reports (to see where it is now) */
interface Remote { av: Avatar; info: PlayerInfo; target: THREE.Vector3; ry: number; spd: number; g: boolean; vy: number; lastY: number; vel: THREE.Vector3; at: number; }
const remotes = new Map<string, Remote>();
function addRemote(p: PlayerInfo) {
  removeRemote(p.id);
  const av = new Avatar(decodeSkin(p.skin) ?? randomSkin(), p.name);
  av.setEnv(envRT.texture);
  av.setAccessories(p.acc || []);
  av.root.position.set(p.x, p.y, p.z); av.root.rotation.y = p.ry;
  scene.add(av.root);
  remotes.set(p.id, { av, info: { ...p, acc: p.acc || [], market: p.market || [] }, target: new THREE.Vector3(p.x, p.y, p.z), ry: p.ry, spd: 0, g: true, vy: 0, lastY: p.y, vel: new THREE.Vector3(), at: performance.now() });
}
function removeRemote(id: string) { const r = remotes.get(id); if (r) { r.av.dispose(); remotes.delete(id); } tradePeerLeft(id); onlinePeerLeft(id); }
function clearRemotes() { [...remotes.keys()].forEach(removeRemote); }

// ---------- friends + private messages ----------
const onlinePlayers = (): Online[] => [...remotes.entries()].map(([id, r]) => ({ id, pid: r.info.pid, name: r.info.name }));
const social = new Social(() => ({ pid: inv.playerId, name: myName }), onlinePlayers, (id, d) => net.dm(id, d), (m) => { hud.toast(m); audio.play('pop'); });
social.onChange = socialChanged;
const socialCtx: SocialCtx = { social, online: onlinePlayers, audio, toast: (m) => hud.toast(m) };
initTrade({ inv, audio, toast: (m) => hud.toast(m), online: onlinePlayers, dm: (id, d) => net.dm(id, d), applyLook: () => applyLook() });
// closed the game in the middle of an RPG fight with a Crazy Goblin last time: that cost 150 coins
{ const n = chargeQuitFight(inv); if (n) setTimeout(() => hud.toast(`-${n} coins`), 1500); }
initOnline({ inv, audio, toast: (m) => hud.toast(m), online: onlinePlayers, dm: (id, d) => net.dm(id, d), unlocked: onlineUnlocked, busy: rpgFighting, enter: () => { if (!rpgOpen()) enterRpg(); showOnlinePage(); } });

// ---------- HUD ----------
const hud = new Hud({ click: () => audio.play('click'), menu: (id) => openMenu(id), jump: () => { jumpQueued = true; } }, myName);
inv.onChange = () => { hud.bumpCoins(inv.coins); hud.setStats(inv.level, inv.levelProgress, inv.gems); };
hud.setStats(inv.level, inv.levelProgress, inv.gems);
// ask the browser to keep this game's saved data (so it isn't cleared to free up space)
try { navigator.storage?.persist?.(); } catch { /* not supported */ }
let jumpQueued = false;
const chat = new ChatBox(hud.root, (t) => sendChat(t));
function addChat(name: string, m: string, mine = false) { chat.add(name, m, mine, name === '★'); }

function doEmote(e: Emote) { me.playEmote(e); net.send({ t: 'emote', e }); }

function openMenu(id: string) {
  audio.play('open');
  switch (id) {
    case 'admin': openAdmin(); break;
    case 'bag': openBag(storeCtx); break;
    case 'shop': openShop(storeCtx); break;
    case 'buy': openBuy(audio, (m) => hud.toast(m)); break;
    case 'rate': {
      // tap your coins or gems: what one is worth in the other, from the game's base rate and what players you've met have
      const r = exchangeRate(), { body: b } = modal('COINS & GEMS', undefined, 'small rate-modal');
      b.innerHTML = `<div class="rate-row"><span class="coin"></span><b>1 coin</b> = <b>${(1 / r.rate).toFixed(3)}</b> gems</div>
        <div class="rate-row"><span class="gem"></span><b>1 gem</b> = <b>${r.rate.toLocaleString()}</b> coins</div>
        <p class="rate-note">Exchange rate: <b>1 gem : ${r.rate.toLocaleString()} coins</b> (base ${GEM_COINS}).<br>${r.of ? `Also estimated from how many coins and gems the ${r.of} player${r.of === 1 ? '' : 's'} you've met have (${r.observed ? '1 : ' + r.observed.toLocaleString() : 'no gems yet'}).` : 'Meet players in a server and this also counts how many coins and gems they have.'}</p>
        <p class="rate-note">You have ${inv.coins.toLocaleString()} coins (≈ ${Math.round(inv.coins / r.rate).toLocaleString()} gems) and ${inv.gems.toLocaleString()} gems (≈ ${(inv.gems * r.rate).toLocaleString()} coins).</p>`;
      break;
    }
    case 'xp': {
      const lv = inv.level, { have, need } = inv.levelXp, nextBig = Math.min(MAX_STAR_LEVEL - 9, Math.floor((lv - 1) / 10) * 10 + 11);
      const T = STAR_TIERS[starTier(lv)];
      const { body: b } = modal('LEVEL ' + lv, undefined, 'small xp-modal');
      b.innerHTML = `<div class="xp-star">${starSvg(lv)}</div><p class="xp-tier">${T.name} Star</p>
        <div class="xp-bar"><i style="width:${Math.round((have / need) * 100)}%"></i><span>${have.toLocaleString()} / ${need.toLocaleString()} XP</span></div>
        <p class="xp-need"><b>${(need - have).toLocaleString()} XP</b> to level ${lv + 1} · every level up gives 20 coins and 2 gems</p>
        <p class="xp-total">Total XP: ${inv.xp.toLocaleString()}</p>
        ${lv < MAX_STAR_LEVEL - 9 ? `<div class="xp-next"><div class="xp-mini">${starSvg(lv + 1)}<small>Lv ${lv + 1}</small></div><div class="xp-mini">${starSvg(nextBig)}<small>Lv ${nextBig} · ${STAR_TIERS[starTier(nextBig)].name}</small></div></div>` : ''}`;
      break;
    }
    case 'emotes': {
      const { body: b, close } = modal('EMOTES', undefined, 'small');
      const grid = el('div', 'emote-grid');
      ([['wave', '👋', 'Wave'], ['dance', '🕺', 'Dance'], ['cheer', '🙌', 'Cheer'], ['clap', '👏', 'Clap']] as const).forEach(([e, ic, l]) => {
        const btn = el('button', 'hb emote', `<i>${ic}</i><span>${l}</span><em class="emote-rar">Estimated Rarity: <b>${emoteRarityInfo(e).n.toLocaleString()}</b></em><em class="emote-val">Estimated Value: <b>0</b></em>`);
        btn.onclick = () => { audio.play('pop'); doEmote(e); close(); };
        grid.append(btn);
      });
      // unit emotes won from bosses: the unit's own idle animation
      for (const id of inv.emotes) {
        const info = UNIT_EMOTES[id], u = info && UNIT_BY_ID.get(info.unit); if (!u) continue;
        const btn = el('button', 'hb emote unit-emote', `<img alt="" src="${thumbs.skin(encodeSkin(u.make()), u.acc, 160, true)}"><span>${info.name}</span><em class="emote-rar">Estimated Rarity: <b>${emoteRarityInfo(id).n.toLocaleString()}</b></em><em class="emote-val">Estimated Value: <b>${emoteValue(id).toLocaleString()}</b> coins · <b>${toGems(emoteValue(id))}</b> gems</em>`);
        btn.onclick = () => { audio.play('pop'); doEmote(id as Emote); close(); };
        grid.append(btn);
      }
      b.append(grid);
      break;
    }
    case 'chat':
      chat.toggle();
      break;
    case 'settings': openSettings(); break;
    case 'play':
      if (!inv.team.length) { hud.toast('Add at least one unit to your team (Bag → Essentials) to play'); audio.play('error'); break; }
      // tapped again while it's red (on your way): fast travel, straight to the map
      if (rocketArmed && !rpgOpen()) { armRocket(false); path = []; body.target = null; enterRpg(); break; }
      armRocket(true);
      // walk on our own to the middle of the portal, around the fountain and anything else in the way
    {
      const goal = new THREE.Vector3(world.portalPos.x, 0, world.portalPos.z);
      // standing on the fountain's rim or wading in its pool: first walk (and hop) straight out over the rim
      const ring = world.colliders.find((b) => b.hole);
      let from = body.pos, out: THREE.Vector3 | null = null;
      if (ring) {
        const cx = (ring.min.x + ring.max.x) / 2, cz = (ring.min.z + ring.max.z) / 2, outer = (ring.max.x - ring.min.x) / 2;
        const dx = body.pos.x - cx, dz = body.pos.z - cz, l = Math.hypot(dx, dz);
        if (l < outer + RADIUS) {
          const ux = l > 0.01 ? dx / l : goal.x - cx, uz = l > 0.01 ? dz / l : goal.z - cz, ul = Math.hypot(ux, uz) || 1;
          out = new THREE.Vector3(cx + (ux / ul) * (outer + RADIUS + 0.7), 0, cz + (uz / ul) * (outer + RADIUS + 0.7)); from = out;
        }
      }
      path = findPath(world.colliders, from, goal);
      if (out) path.unshift(out);
      body.target = path.shift() ?? null;
    }
      break;
    case 'friends': openFriends(socialCtx); break;
    case 'mail': openMail(socialCtx); break;
    case 'trade': openTrading(); break;
    default: {
      const titles: Record<string, string> = { friends: 'FRIENDS', mail: 'MAIL', daily: 'DAILY GIFT' };
      const { body: b } = modal(titles[id] ?? id.toUpperCase(), undefined, 'small');
      if (id === 'daily') {
        const ready = dailyLeft() <= 0;
        b.innerHTML = `<div class="soon"><div class="big">🎁</div><p>${ready ? 'Your daily gift is ready!' : `Next gift in ${fmtLeft(dailyLeft())}`}</p></div>`;
        if (ready) {
          const c = el('button', 'hb pill-btn', 'Claim 350 coins + 15 gems');
          c.onclick = () => { if (dailyLeft() > 0) return; store.set('sj.dailyAt', String(Date.now())); addCoins(350); inv.earnGems(15); c.remove(); $('p', b).textContent = 'Claimed! Your next gift is in 24 hours.'; refreshDaily(); };
          b.append(c);
        }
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

// ---------- daily gift: once every 24 hours; the gift button hides until it's ready again ----------
const DAY = 24 * 60 * 60 * 1000;
function dailyLeft() {
  // first time playing: no gift today; the first one is ready from tomorrow (local midnight)
  if (!store.get('sj.dailyAt', '')) { const m = new Date(); m.setHours(24, 0, 0, 0); store.set('sj.dailyAt', String(m.getTime() - DAY)); }
  const at = Number(store.get('sj.dailyAt', '0')) || 0; return Math.max(0, at + DAY - Date.now()); }
function fmtLeft(ms: number) { const h = Math.floor(ms / 3600000), m = Math.ceil((ms % 3600000) / 60000); return h ? `${h}h ${m}m` : `${m}m`; }
function refreshDaily() { const b = document.querySelector<HTMLElement>('[data-id=daily]'); if (b) b.style.display = dailyLeft() > 0 ? 'none' : ''; }
refreshDaily(); setInterval(refreshDaily, 30000);

function addCoins(n: number) { inv.earn(n); audio.play('coin'); }
hud.bumpCoins(inv.coins);

// ---------- look, editor, bag & shop ----------
function applyLook() {
  me.setSkin(inv.currentSkin()); me.setAccessories(inv.accIds());
  net.send({ t: 'skin', skin: inv.current.data }); net.send({ t: 'acc', acc: inv.accIds() });
}
function editSkin(uid: string) {
  const k = inv.find(uid); if (!k) return;
  hud.setVisible(false);
  openSkinEditor(decodeSkin(k.data)!, audio, (sk) => {
    inv.updateSkin(uid, sk);
    if (inv.equipped === uid) { applyLook(); me.playEmote('cheer'); }
    hud.toast('Skin saved!');
  }, () => { hud.setVisible(true); openBag(storeCtx); });
}
const likedKey = (pid: string, lid: string) => pid + ':' + lid;
const liked = new Set<string>(JSON.parse(store.get('sj.liked', '[]')) as string[]);
const pendingBuys = new Map<string, Listing>();
const storeCtx: StoreCtx = {
  inv, audio, toast: (m) => hud.toast(m), applyLook, editSkin,
  online: () => net.online,
  sellers: (): Seller[] => [...remotes.values()].filter((r) => r.info.market.length).map((r) => ({ id: r.info.id, pid: r.info.pid, name: r.info.name, items: r.info.market })),
  buy(seller, l) {
    if (inv.coins < l.price) { audio.play('error'); hud.toast('Not enough coins'); return; }
    pendingBuys.set(seller.id + ':' + l.lid, l);
    net.dm(seller.id, { k: 'buy', lid: l.lid, price: l.price });
    hud.toast('Buying…');
  },
  like(seller, l, on) {
    const key = likedKey(seller.pid, l.lid);
    if (on) liked.add(key); else liked.delete(key);
    store.set('sj.liked', JSON.stringify([...liked].slice(-500)));
    net.dm(seller.id, { k: 'like', lid: l.lid, on, pid: inv.playerId });
  },
  liked: (seller, l) => liked.has(likedKey(seller.pid, l.lid)),
  publishMarket: () => net.send({ t: 'market', items: inv.listings() }),
};

function handleDm(from: string, d: Record<string, unknown>) {
  if (handleTradeDm(from, d)) return;
  if (handleOnlineDm(from, d)) return;
  if (social.handle(from, d)) return;
  const r = remotes.get(from);
  if (d.k === 'buy' && typeof d.lid === 'string') {
    const sold = inv.sell(d.lid, Number(d.price));
    if (sold) {
      net.dm(from, { k: 'sold', lid: d.lid, price: sold.price, name: sold.name, skin: sold.data });
      net.send({ t: 'market', items: inv.listings() }); applyLook();
      audio.play('coin'); hud.toast(`${r?.info.name ?? 'Someone'} bought ${sold.name}! +${Math.floor((sold.price ?? 0) * 0.9)} coins`);
    } else net.dm(from, { k: 'fail', lid: d.lid });
  } else if (d.k === 'sold' && typeof d.lid === 'string') {
    const key = from + ':' + d.lid; const l = pendingBuys.get(key); pendingBuys.delete(key);
    const skin = String(d.skin);
    if (l && decodeSkin(skin) && inv.spend(Number(d.price))) { inv.addSkin(String(d.name), skin); audio.play('join'); hud.toast(`You bought ${String(d.name)}! It's in your Bag.`); }
  } else if (d.k === 'fail') { audio.play('error'); hud.toast('That skin is no longer for sale'); }
  else if (d.k === 'like' && typeof d.lid === 'string' && typeof d.pid === 'string') {
    if (inv.like(d.lid, d.pid.slice(0, 24), !!d.on)) net.send({ t: 'market', items: inv.listings() });
  }
}

// ---------- settings (incl. servers) ----------
function openSettings() {
  const { body: b } = modal('SETTINGS', undefined, 'small');
  b.innerHTML = `
    <label class="field"><span>Name</span><input class="f-name" id="f-name" maxlength="16"></label>
    <p class="xp-id set-id"></p>
    <div class="srv-card"><div class="srv-head"><b>Server</b><span class="srv-state"></span></div>
      <div class="srv-info"></div>
      <div class="row"><input class="f-code" id="f-code" maxlength="5" placeholder="CODE" autocapitalize="characters" spellcheck="false"><button class="hb pill-btn f-join">Join code</button></div>
      <div class="row"><button class="hb pill-btn f-new">New server</button><button class="hb pill-btn ghost f-list">Server list</button><button class="hb pill-btn ghost f-off">Offline</button></div>
      <ul class="srv-list"></ul></div>
    <div class="toggles"><label><input type="checkbox" class="f-music" id="f-music"> Music</label><label><input type="checkbox" class="f-sfx" id="f-sfx"> Sound FX</label><label><input type="checkbox" class="f-shadow" id="f-shadow"> Shadows</label></div>
    <label class="field bright"><span>Music</span><input type="range" class="f-mvol" id="f-mvol" min="0" max="200" step="5"><b class="f-mvol-v"></b></label>
    <label class="field bright"><span>SFX</span><input type="range" class="f-svol" id="f-svol" min="0" max="200" step="5"><b class="f-svol-v"></b></label>
    <label class="field bright"><span>Brightness</span><input type="range" class="f-bright" id="f-bright" min="30" max="100" step="5"><b class="f-bright-v"></b></label>
    <label class="field warmth"><span>Blue light</span><input type="range" class="f-blue" id="f-blue" min="0" max="100" step="5"><b class="f-blue-v"></b></label>
    <label class="field bright"><span>Attack frames</span><input type="range" class="f-afps" id="f-afps" min="10" max="60" step="5"><b class="f-afps-v"></b></label>
    <p class="muted">Attack frames: only in RPG battles, and only while a unit is attacking (lunging, swinging, shooting). It sets how many pictures a second are drawn during the attack: lower it if attacks lag on your device. The attack still takes the same time, it just moves in bigger steps. Nothing else in the game changes (for that, use Battery saver).</p>
    <label class="field bright"><span>Battery saver</span><select class="f-cap" id="f-cap"><option value="0">Off</option><option value="60">60 fps</option><option value="30">30 fps</option></select></label>
    <p class="muted">Battery saver: limits how many pictures a second the whole game draws: the lobby, the map, the shop and battles. Fast screen devices, like phones with fast screens (90 or 120 Hz), otherwise draw up to 120 a second. At 60 or 30 your device does less work, so it stays cooler and the battery lasts longer. Everything still moves at the same speed, just a little less smoothly (30 is the coolest, but looks choppier). Off: as many as your screen can show.</p>
    <button class="hb pill-btn purple f-reset">Reset to default</button>
    <div class="srv-card save-card"><div class="srv-head"><b>Save data</b></div>
      <p class="muted">Save makes a backup file and code of everything: coins, gems, level, skins, items, units, team, map progress and name. If your data is ever cleared, Load save brings it all back.</p>
      <div class="row"><button class="hb pill-btn f-save">Save</button><button class="hb pill-btn ghost f-load">Load save</button></div>
      <div class="save-load" hidden><textarea class="f-savecode" rows="3" placeholder="Paste your save code here"></textarea>
        <div class="row"><button class="hb pill-btn f-restore">Restore</button><button class="hb pill-btn ghost f-file">Choose save file</button><input type="file" class="f-filein" accept=".txt,text/plain" hidden></div></div></div>
    <div class="srv-card save-card"><div class="srv-head"><b>Save Code: Game Uninstall Data Saver</b></div>
      <p class="muted">Before you delete the game or app, tap Copy save code and keep it somewhere safe (like your notes). After installing again, paste it below and tap Restore to get everything back.</p>
      <div class="row"><button class="hb pill-btn f-sc-copy">Copy save code</button></div>
      <div class="save-load"><textarea class="f-sc-code" rows="3" placeholder="Your save code shows here. Or paste one to restore"></textarea>
        <div class="row"><button class="hb pill-btn f-sc-restore">Restore</button></div></div></div>
    <p class="muted">Controls: left thumb = joystick · swipe right side = look · pinch = zoom · Play = walk to the portal.</p>`;
  // save backups
  $('.f-save', b).onclick = async () => {
    const code = exportSave();
    try { // a file to keep...
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([code], { type: 'text/plain' }));
      a.download = `SurviveJoy-save-${new Date().toISOString().slice(0, 10)}.txt`; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch { /* downloads not allowed */ }
    let copied = false; try { await navigator.clipboard.writeText(code); copied = true; } catch { /* clipboard not allowed */ }
    audio.play('coin'); hud.toast(copied ? 'Saved! Backup file downloaded and save code copied' : 'Saved! Backup file downloaded');
  };
  const loadBox = $('.save-load', b), codeIn = $<HTMLTextAreaElement>('.f-savecode', b), fileIn = $<HTMLInputElement>('.f-filein', b);
  $('.f-load', b).onclick = () => { loadBox.hidden = !loadBox.hidden; audio.play('click'); };
  const restore = (text: string) => {
    const sv = readSave(text);
    if (!sv) { audio.play('error'); hud.toast('That isn’t a SurviveJoy save'); return; }
    if (!confirm(`Load the save from ${new Date(sv.at).toLocaleString()}? It replaces your current progress.`)) return;
    applySave(sv); location.reload();
  };
  $('.f-restore', b).onclick = () => restore(codeIn.value);
  $('.f-file', b).onclick = () => fileIn.click();
  fileIn.onchange = async () => { const f = fileIn.files?.[0]; if (f) restore(await f.text()); fileIn.value = ''; };
  // save code (to bring your data back after deleting and reinstalling)
  const scIn = $<HTMLTextAreaElement>('.f-sc-code', b);
  $('.f-sc-copy', b).onclick = async () => {
    scIn.value = exportSave(); scIn.focus(); scIn.select();
    let copied = false; try { await navigator.clipboard.writeText(scIn.value); copied = true; } catch { try { copied = document.execCommand('copy'); } catch { /* not allowed */ } }
    audio.play('coin'); hud.toast(copied ? 'Save code copied! Keep it somewhere safe' : 'Save code ready: hold on it to copy it');
  };
  $('.f-sc-restore', b).onclick = () => restore(scIn.value);
  const fn = $<HTMLInputElement>('.f-name', b);
  fn.value = myName;
  // your Player ID (so admins can find you); tapping it 5 times lets the owner enter the owner key on this device
  const idp = b.querySelector('.set-id') as HTMLElement;
  idp.innerHTML = `Player ID: <b>${myId() || '…'}</b>${myRole() !== 'player' ? ` · ${myRole() === 'owner' ? 'Owner' : 'Admin'}` : ''}`;
  let taps = 0;
  idp.onclick = () => {
    if (++taps < 5) return; taps = 0;
    const k = prompt('Owner key');
    if (k) void claimOwner(k).then((ok) => { hud.toast(ok ? 'Owner key accepted. Your Player ID is now 1.' : 'That isn’t the owner key.'); audio.play(ok ? 'coin' : 'error'); if (ok) { refreshAdmin(); idp.innerHTML = 'Player ID: <b>1</b> · Owner'; if (net.online) net.start(); } });
  };
  fn.onchange = () => {
    const n = fn.value.replace(/[<>]/g, '').trim().slice(0, 16); if (!n) return;
    myName = n; store.set('sj.name', n); me.setName(n, '#ffe066'); hud.setName(n); net.send({ t: 'name', name: n });
  };
  const info = $('.srv-info', b), stateEl = $('.srv-state', b), listEl = $('.srv-list', b);
  const showInfo = () => {
    if (!b.isConnected) return;
    stateEl.textContent = net.state === 'online' ? 'Online' : net.state === 'connecting' ? 'Connecting…' : 'Offline';
    stateEl.className = 'srv-state ' + net.state;
    info.innerHTML = net.online
      ? `<div><span>Code</span><b class="code">${net.code}</b></div><div><span>Location</span><b>${net.isHost ? myPlace() : (serverPlace || 'Checking…')}</b></div><div><span>Players</span><b>${remotes.size + 1}</b></div><div><span>Host</span><b>${net.isHost ? 'You' : 'Another player'}</b></div>`
      : `<p class="muted">${net.state === 'connecting' ? 'Finding the busiest server…' : 'Playing offline. Join a server to play online.'}</p>`;
  };
  showInfo(); const iv = setInterval(() => { if (!b.isConnected) clearInterval(iv); else showInfo(); }, 1000);
  const fc = $<HTMLInputElement>('.f-code', b);
  $('.f-join', b).onclick = async () => {
    const code = fc.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 5) { hud.toast('Server codes are 5 letters or digits'); return; }
    hud.toast('Joining ' + code + '…');
    store.set('sj.offline', '');
    if (!(await net.joinCode(code))) { hud.toast(`Couldn't join ${code}. Check the code or try another server.`); if (!net.online) net.start(); }
  };
  $('.f-new', b).onclick = () => { store.set('sj.offline', ''); hud.toast('Starting a new server…'); net.hostNew(); };
  $('.f-off', b).onclick = () => { net.offline(); store.set('sj.offline', '1'); };
  $('.f-list', b).onclick = async () => {
    listEl.innerHTML = '<li class="muted">Looking for servers…</li>';
    const list = await net.listServers();
    listEl.innerHTML = '';
    if (!list.length) { listEl.innerHTML = '<li class="muted">No servers found. Start one with New server!</li>'; return; }
    for (const sv of list.sort((x, y) => y.players - x.players)) {
      const li = el('li');
      li.innerHTML = `<b class="code"></b><span></span><button class="hb pill-btn">Join</button>`;
      $('b', li).textContent = sv.code; $('span', li).textContent = `${sv.players} player${sv.players === 1 ? '' : 's'} · ${sv.place || 'Unknown'}`;
      const btn = $('button', li);
      if (sv.code === net.code) { btn.textContent = 'Here'; (btn as HTMLButtonElement).disabled = true; }
      btn.onclick = async () => { store.set('sj.offline', ''); hud.toast('Joining ' + sv.code + '…'); if (!(await net.joinCode(sv.code))) { hud.toast('That server is full or gone'); if (!net.online) net.start(); } };
      listEl.append(li);
    }
  };
  const fb = $<HTMLInputElement>('.f-bright', b), fbv = $('.f-bright-v', b);
  fb.value = String(Math.round(getBrightness() * 100)); fbv.textContent = fb.value + '%';
  fb.oninput = () => { setBrightness(Number(fb.value) / 100); fbv.textContent = fb.value + '%'; };
  // volume sliders: 100% = how loud it was before the sliders
  for (const [cls, get, set] of [['f-mvol', () => audio.musicVol, (v: number) => audio.setMusicVol(v)], ['f-svol', () => audio.sfxVol, (v: number) => audio.setSfxVol(v)]] as const) {
    const r = $<HTMLInputElement>('.' + cls, b), rv = $('.' + cls + '-v', b);
    r.value = String(Math.round(get() * 100)); rv.textContent = r.value + '%';
    r.oninput = () => { set(Number(r.value) / 100); rv.textContent = r.value + '%'; audio.volTick(cls === 'f-mvol' ? 'music' : 'sfx'); };
  }
  const fa = $<HTMLInputElement>('.f-afps', b), fav = $('.f-afps-v', b);
  fa.value = String(getAtkFps()); fav.textContent = fa.value + ' fps';
  fa.oninput = () => { setAtkFps(Number(fa.value)); fav.textContent = fa.value + ' fps'; };
  const fcap = $<HTMLSelectElement>('.f-cap', b);
  fcap.value = String(getFrameCap()); fcap.onchange = () => setFrameCap(Number(fcap.value));
  const fw = $<HTMLInputElement>('.f-blue', b), fwv = $('.f-blue-v', b);
  fw.value = String(Math.round(getBlueLight() * 100)); fwv.textContent = fw.value + '%';
  fw.oninput = () => { setBlueLight(Number(fw.value) / 100); fwv.textContent = fw.value + '%'; }; // lower = warmer
  const fm = $<HTMLInputElement>('.f-music', b), fx = $<HTMLInputElement>('.f-sfx', b), fsh = $<HTMLInputElement>('.f-shadow', b);
  fm.checked = audio.musicOn; fx.checked = audio.sfxOn; fsh.checked = shadows;
  fm.onchange = () => audio.setMusic(fm.checked);
  fx.onchange = () => audio.setSfx(fx.checked);
  fsh.onchange = () => {
    shadows = fsh.checked; store.set('sj.shadows', shadows ? '1' : '0');
    renderer.shadowMap.enabled = shadows;
    scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) m.needsUpdate = true; });
  };
  // Reset to default: every setting above back to how a new game starts (your name and server stay)
  $('.f-reset', b).onclick = () => {
    audio.setMusic(true); audio.setSfx(true); audio.setMusicVol(1); audio.setSfxVol(1);
    setBrightness(DEF_BRIGHT); setBlueLight(DEF_BLUE); setAtkFps(60); fa.value = '60'; fav.textContent = '60 fps'; setFrameCap(0); fcap.value = '0';
    if (!fsh.checked) { fsh.checked = true; fsh.onchange!(new Event('change')); }
    fm.checked = fx.checked = true;
    for (const [cls, v] of [['f-mvol', audio.musicVol], ['f-svol', audio.sfxVol], ['f-bright', getBrightness()], ['f-blue', getBlueLight()]] as const) {
      const r = $<HTMLInputElement>('.' + cls, b); r.value = String(Math.round(v * 100)); $('.' + cls + '-v', b).textContent = r.value + '%';
    }
    audio.play('pop'); hud.toast('Settings reset to default');
  };
}
let serverPlace = '';
async function refreshServerPlace() {
  serverPlace = '';
  if (!net.online || net.isHost) return;
  const sv = (await net.listServers()).find((x: ServerInfo) => x.code === net.code);
  serverPlace = sv?.place || 'Unknown';
}

// ---------- networking ----------
const nameOf = (id: string) => remotes.get(id)?.info.name ?? 'Player';
const net = new Net({
  welcome() { clearRemotes(); audio.play('join'); hud.toast(`Joined server ${net.code}`, 5200); refreshServerPlace(); },
  join(p) { notePlayer(p.pid, p.own); addRemote(p); social.met({ id: p.id, pid: p.pid, name: p.name }); addChat('★', `${p.name} joined`); audio.play('pop'); },
  leave(id) { if (remotes.has(id)) addChat('★', `${nameOf(id)} left`); removeRemote(id); },
  snap(s: Snap[]) {
    for (const [id, x, y, z, ry, spd, g] of s) {
      if (id === net.myId) continue;
      const r = remotes.get(id); if (!r) continue;
      const now = performance.now(), gap = (now - r.at) / 1000;
      if (spd <= 0.01 || gap > 0.5 || gap < 0.02) r.vel.set(0, 0, 0); // standing still, or too long/short between reports to trust
      else r.vel.set((x - r.target.x) / gap, (y - r.target.y) / gap, (z - r.target.z) / gap).clampLength(0, 20);
      r.target.set(x, y, z); r.at = now; r.ry = ry; r.spd = spd; r.g = !!g;
    }
  },
  chat(id, m) {
    if (id === net.myId) { me.say(m); addChat(myName, m, true); return; }
    const r = remotes.get(id); if (r) { r.av.say(m); addChat(r.info.name, m); }
  },
  emote(id, e) { remotes.get(id)?.av.playEmote(e as Emote); },
  skin(id, s) { const r = remotes.get(id); const sk = decodeSkin(s); if (r && sk) { r.info.skin = s; r.av.setSkin(sk); } },
  name(id, n) { const r = remotes.get(id); if (r) { r.info.name = n; r.av.setName(n); } },
  acc(id, a) { const r = remotes.get(id); if (r) { r.info.acc = a; r.av.setAccessories(a); } },
  market(id, items) { const r = remotes.get(id); if (r) r.info.market = items; },
  dm: handleDm,
  status(st) { if (st !== 'online') clearRemotes(); },
  blocked({ kind, left }, retry) {
    clearRemotes();
    const perm = left === Infinity, wait = fmtTime(left);
    // tried to join while still kicked or banned: it just fails and says why
    const text = retry
      ? (kind === 'banned' ? `Failed: you were banned${perm ? ' permanently' : `. You can play online again in ${wait}`}.` : `Failed: you need to wait ${wait} before you can join again.`)
      : kind === 'banned'
        ? (perm ? 'You were banned from playing online permanently by an admin.' : `You were banned from playing online for ${wait} by an admin.`)
        : (left > 0 ? `You were kicked from the server for ${wait} by an admin. You can join again in ${wait}.` : 'You were kicked from the server by an admin. You can join again right away.');
    const { body: b } = modal(retry ? 'FAILED' : kind === 'banned' ? 'BANNED' : 'KICKED', undefined, 'small');
    b.innerHTML = `<p class="blocked-msg">${text}</p>`;
    audio.play('error');
  },
}, () => ({ pid: inv.playerId, name: myName, skin: inv.current.data, x: body.pos.x, y: body.pos.y, z: body.pos.z, ry: Math.atan2(Math.sin(body.yaw), Math.cos(body.yaw)), acc: inv.accIds(), market: inv.listings(), own: { acc: inv.acc, emotes: inv.emotes, skins: inv.skins.map((k) => k.from ?? '').filter(Boolean), units: [...new Set(inv.units.map((u) => (u.shiny ? 'shiny_' : '') + u.type))], coins: inv.coins, gems: inv.gems } }));

// test hooks, only with a local signaling server (?peer=host:port)
if (new URLSearchParams(location.search).has('peer')) Object.assign(window, { __net: net, __remotes: remotes });

// ---------- input ----------
const input = new Input(canvas);

// tap another player to add them as a friend or message them
const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
input.onTap = (x, y) => {
  closePlayerCard();
  if (!remotes.size) return;
  ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects([...remotes.values()].map((r) => r.av.inner), true);
  if (!hits.length) return;
  for (const [id, r] of remotes) {
    let o: THREE.Object3D | null = hits[0].object;
    while (o && o !== r.av.root) o = o.parent;
    if (o) { audio.play('click'); showPlayerCard(socialCtx, { id, pid: r.info.pid, name: r.info.name, vid: r.info.vid, role: r.info.vid ? roleOf(r.info.vid) : undefined }, x, y); return; }
  }
};

// redraw name tags once the pixel font is ready
document.fonts?.load(`600 44px ${WORLD_FONT}`).then(() => {
  me.refreshName(); remotes.forEach((r) => r.av.refreshName());
}).catch(() => { /* keep the fallback font */ });

// ---------- loading / start ----------
const loader = $('#loader');
function start() {
  audio.start();
  loader.classList.add('gone');
  setTimeout(() => loader.remove(), 600);
  hud.setVisible(true);
  if (store.get('sj.offline', '') !== '1') net.start();
  played = true;
  setTimeout(() => hud.toast('Welcome to the plaza!', 5200), 700);
}

// ---------- rejoining: never stuck on "Connecting…", never alone while others play in another server ----------
// Checked every few seconds. If the game has been trying to connect for a while (only while you're free to walk
// around), a purple "Rejoining" screen shows and you're put in the busiest live server.
// Whenever you're the only real player in your server (just you) and any other server has a
// player, you move there at once, even if that player is busy in the map or a battle, and every time a new
// server shows up. If you're free to walk around the "Rejoining" screen shows; if you're busy (map, battle,
// a menu) you're moved quietly in the background so nothing gets interrupted. When two servers each have one
// player, only one of them moves (the one with the higher code), so they meet instead of swapping places; if it
// hasn't come after ~12s (phone locked, app in the background), the other one goes to it instead.
const failedJoin = new Map<string, number>(); // servers we couldn't get into: skipped for a minute
const waitingFor = new Map<string, number>(); // one-player servers we're waiting on to come to us
let played = false, rejoining = false, checking = false, notOnlineSince = 0, fails = 0, nextTry = 0;
const freeToMove = () => played && !rpgOpen() && !document.querySelector('.modal-back') && !hud.root.classList.contains('hidden') && !chat.open;
// leaving the app mid-move (home button, switching apps) cuts the move off; it's picked up again on return
let interrupted = false;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function rejoin(code?: string, quiet = false) {
  if (Date.now() < net.blockedUntil) return; // still kicked or banned: don't keep trying (joining by hand says why it fails)
  rejoining = true;
  const scr = quiet ? null : el('div', 'rejoin', '<b>Rejoining</b>'); if (scr) document.body.append(scr);
  const t0 = Date.now();
  for (let attempt = 0; attempt < 4; attempt++) {
    while (document.hidden) await sleep(300); // wait until you're back in the app
    interrupted = false;
    try {
      if (!code || !(await net.joinCode(code))) await net.start();
      // up to 15s of time actually spent in the app (time away doesn't count); if you left mid-move, start over on return
      for (let waited = 0; !net.online && waited < 15000 && !(interrupted && !document.hidden); waited += document.hidden ? 0 : 300) await sleep(300);
    } catch { /* tried again below or by the next check */ }
    if (net.online || !interrupted) break;
  }
  if (code && net.code !== code) failedJoin.set(code, Date.now());
  if (scr) {
    await sleep(Math.max(0, 900 - (Date.now() - t0))); // long enough to read
    scr.classList.add('gone'); setTimeout(() => scr.remove(), 400);
  }
  // if it didn't work (no internet, servers down), wait longer before showing it again: 20s, 40s, 80s, then every 2 minutes
  if (net.online) fails = 0; else { fails++; nextTry = Date.now() + Math.min(120000, 10000 * 2 ** fails); }
  rejoining = false; notOnlineSince = 0;
}
const away = () => { if (rejoining) interrupted = true; };
window.addEventListener('pagehide', away);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { away(); return; }
  // back in the app: if the connection was dropped while away, reconnect right away (no waiting)
  setTimeout(() => {
    if (!played || rejoining || net.online || document.hidden || store.get('sj.offline', '') === '1') return;
    fails = 0; nextTry = 0; rejoin(undefined, !freeToMove());
  }, 1500);
});
window.addEventListener('pageshow', (e) => { if (e.persisted && played && !rejoining && !net.online && store.get('sj.offline', '') !== '1') rejoin(undefined, !freeToMove()); });
setInterval(async () => {
  if (!played || rejoining || checking || store.get('sj.offline', '') === '1') return; // you chose to play offline
  if (net.online) notOnlineSince = 0; else if (!notOnlineSince) notOnlineSince = Date.now();
  if (!net.online) { if (freeToMove() && Date.now() - notOnlineSince > 10000 && Date.now() >= nextTry && navigator.onLine !== false) rejoin(); return; }
  if (remotes.size > 0) return; // other real players are here
  checking = true;
  const list = await net.listServers().catch(() => [] as ServerInfo[]);
  checking = false;
  // any server with a real player: the busiest first; two one-player servers: only the higher code moves
  // if the one that should move doesn't come within ~12s (its phone is locked, the app is in the background, an old
  // version...), go to it instead
  const now = Date.now();
  for (const c of [...waitingFor.keys()]) if (!list.some((s) => s.code === c)) waitingFor.delete(c);
  const lone = (s: ServerInfo) => { if (s.code < net.code) return true; if (!waitingFor.has(s.code)) waitingFor.set(s.code, now); return now - waitingFor.get(s.code)! > 12000; };
  const other = list.filter((s) => s.code !== net.code && s.players < MAX_PLAYERS && !(Date.now() - (failedJoin.get(s.code) || 0) < 60000) && (s.players > 1 || (s.players === 1 && lone(s))))
    .sort((a, b) => b.players - a.players)[0];
  if (other && net.online && remotes.size === 0 && !rejoining) rejoin(other.code, !freeToMove());
}, 4000);
setTimeout(() => {
  loader.classList.add('ready');
  loader.addEventListener('pointerup', start, { once: true });
  // the game used to register an install helper; remove it from phones that still have it
  navigator.serviceWorker?.getRegistrations?.().then((rs) => rs.forEach((r) => r.unregister())).catch(() => { /* */ });
}, 900);
hud.setVisible(false);

// The rocket button: the first tap walks you to the portal and turns it red; a second tap while it's red takes you
// straight to the map. It goes back to normal once you're not on your way any more. (Only a class switched when it
// changes: nothing is redrawn every frame.)
let rocketArmed = false;
function armRocket(on: boolean) {
  if (rocketArmed === on) return; rocketArmed = on;
  document.querySelector('[data-id=play]')?.classList.toggle('armed', on);
}

// ---------- main loop ----------
const clock = new THREE.Clock();
const fwd = new THREE.Vector3(), right = new THREE.Vector3(), wish = new THREE.Vector2();
let portalCooldown = 0;

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  // the map/battle or the Bag/Shop covers the lobby: nothing of it is drawn, so its looks (clouds, floating things, other players' limbs) can wait
  const unseen = rpgOpen() || !!document.querySelector(".modal-back:not(.closing) .modal.store, #ui > .editor.open"); // (the skin editor covers the whole screen too)

  // camera controls
  camYaw -= input.lookDX * 0.006;
  camPitch = THREE.MathUtils.clamp(camPitch + input.lookDY * 0.005, -0.15, 1.25);
  camDist = THREE.MathUtils.clamp(camDist + input.zoomDelta, 3.5, 16);
  // a bad camera value (NaN) renders nothing but the sky colour, so reset it if one ever slips in
  if (!Number.isFinite(camYaw)) camYaw = 0;
  if (!Number.isFinite(camPitch)) camPitch = 0.38;
  if (!Number.isFinite(camDist)) camDist = 8.5;

  // movement relative to camera
  const ax = rpgOpen() ? { x: 0, y: 0 } : input.axis();
  fwd.set(-Math.sin(camYaw), 0, -Math.cos(camYaw));
  right.set(-fwd.z, 0, fwd.x);
  wish.set(fwd.x * ax.y + right.x * ax.x, fwd.z * ax.y + right.z * ax.x);
  const jump = !rpgOpen() && (input.jumpPressed || jumpQueued); jumpQueued = false;
  if (wish.lengthSq() > 0.01) path = []; // moving yourself cancels the walk to the portal
  else if (!body.target && path.length) body.target = path.shift()!;
  body.update(dt, wish, jump);
  if (rocketArmed && (rpgOpen() || (!path.length && !body.target))) armRocket(false); // arrived, walked off on your own, or the map opened

  me.root.position.copy(body.pos);
  me.root.rotation.y = body.yaw;
  me.update(dt, body.speed01, body.grounded, body.vel.y);
  net.pose(body.pos.x, body.pos.y, body.pos.z, body.yaw, body.speed01, body.grounded);

  // remotes: follow where each one is now (its last report moved on by its speed, for at most a quarter second),
  // closely and smoothly. A few sums per player a frame: no extra work for the phone.
  const nowMs = performance.now();
  for (const r of remotes.values()) {
    const p = r.av.root.position;
    const k = 1 - Math.exp(-20 * dt), ahead = Math.min(0.25, (nowMs - r.at) / 1000);
    const tx = r.target.x + r.vel.x * ahead, ty = r.target.y + (r.g ? 0 : r.vel.y * ahead), tz = r.target.z + r.vel.z * ahead;
    if (Math.hypot(p.x - tx, p.y - ty, p.z - tz) > 8) p.set(tx, ty, tz);
    else { p.x += (tx - p.x) * k; p.y += (ty - p.y) * k; p.z += (tz - p.z) * k; }
    let d = r.ry - r.av.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    r.av.root.rotation.y += d * k;
    r.vy = (p.y - r.lastY) / Math.max(dt, 1e-3); r.lastY = p.y;
    if (!unseen) r.av.update(dt, r.spd, r.g, r.vy);
  }

  // the Shell Dance plays boss music from the dancer: twice the old medium volume right next to them, fading out by ~32 steps away
  {
    let near = Infinity;
    if (me.emote === 'idle_dance' && me.root.visible) near = 0;
    for (const r of remotes.values()) if (r.av.emote === 'idle_dance') near = Math.min(near, r.av.root.position.distanceTo(body.pos));
    const DANCE_VOL = 0.9, FULL = 5, GONE = 32; // on the SFX channel (about 1.9x the music channel), so this is ~40% louder than before
    audio.setDanceMusic(rpgOpen() ? 0 : DANCE_VOL * Math.max(0, Math.min(1, 1 - (near - FULL) / (GONE - FULL))));
  }

  // portal proximity
  portalCooldown -= dt;
  if (portalCooldown <= 0 && !rpgOpen() && Math.hypot(body.pos.x - world.portalPos.x, body.pos.z - world.portalPos.z) < 2.2) {
    portalCooldown = 4;
    if (!inv.team.length) { hud.toast('Add at least one unit to your team (Bag → Essentials) to enter'); audio.play('error'); }
    else {
    enterRpg();
    }
  }

  if (!unseen) world.update(t, dt);
  world.sun.position.set(body.pos.x + 18, 30, body.pos.z + 12);
  world.sun.target.position.set(body.pos.x, 0, body.pos.z);

  // camera follow
  camTarget.lerp(new THREE.Vector3(body.pos.x, body.pos.y + 1.7, body.pos.z), 1 - Math.exp(-10 * dt));
  if (!Number.isFinite(camTarget.x + camTarget.y + camTarget.z)) camTarget.set(body.pos.x, body.pos.y + 1.7, body.pos.z);
  const cp = Math.cos(camPitch);
  camera.position.set(
    camTarget.x + Math.sin(camYaw) * cp * camDist,
    Math.max(0.4, camTarget.y + Math.sin(camPitch) * camDist),
    camTarget.z + Math.cos(camYaw) * cp * camDist,
  );
  camera.lookAt(camTarget);

  // the Bag/Shop covers the whole screen: skip drawing the world behind it so its 3D previews stay smooth
  // skip drawing the world only while a full-screen menu is really open (not while one is closing)
  if (!unseen) { if ((shadowTick++ & 1) === 0) renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); }
  if (!unseen) reflections(dt);
  input.endFrame();
  requestAnimationFrame(frame);
}
/** Reflective items: refresh what they mirror (about once a second) and move your light with you. */
function reflections(dt: number) {
  const mine = me.root.visible ? me.shinyColor() : null;
  // the light is only in the world while you wear something Reflective: every lit pixel on screen pays for each light
  if (me.hasShiny && !reflLight) { reflLight = new THREE.SpotLight('#ffffff', 0, 4, 0.5, 0.75, 1.6); scene.add(reflLight, reflLight.target); }
  else if (!me.hasShiny && reflLight) { scene.remove(reflLight, reflLight.target); reflLight.dispose(); reflLight = null; }
  const main = me.shinyMain;
  if (reflLight && main) {
    // sunlight bouncing off your biggest Reflective item onto the floor: it lands where the sun's light would really
    // bounce off that item's face (front of a hat, back of a cape, the side of a sword...), as wide as the item, as
    // bright as the item is big, dimmer when the sun hits it side-on, and barely there in the shade
    main.g.localToWorld(rP.copy(main.mid));
    const fx = Math.sin(body.yaw), fz = Math.cos(body.yaw);
    if (main.slot === 'back') rN.set(-fx, -0.15, -fz);
    else if (main.slot === 'face') rN.set(fx, -0.25, fz);
    else if (main.slot === 'handR' || main.slot === 'handL') { const sd = main.slot === 'handR' ? -1 : 1; rN.set(fz * sd + fx * 0.4, -0.3, -fx * sd + fz * 0.4); }
    else rN.set(fx, 0.35, fz); // on your head: its front, tipped up a little
    rN.normalize();
    rS.copy(world.sun.position).sub(world.sun.target.position).normalize(); // toward the sun
    const face = rN.dot(rS); // 1: the sun shines straight onto it
    rR.copy(rS).negate().addScaledVector(rN, 2 * Math.max(0, face)); // the bounced light's direction
    if (rR.y > -0.2) { rR.y = -0.2; } rR.normalize();
    // shade: is something solid between the item and the sun? (checked 5 times a second, fades in and out)
    reflShadeT -= dt;
    if (reflShadeT <= 0) {
      reflShadeT = 0.2; let lit = 1;
      for (const b of world.colliders) {
        let t0 = 0, t1 = 60; const o = [rP.x, rP.y, rP.z], dd = [rS.x, rS.y, rS.z], mn = [b.min.x, b.min.y, b.min.z], mx = [b.max.x, b.max.y, b.max.z];
        for (let k = 0; k < 3 && t0 <= t1; k++) { if (Math.abs(dd[k]) < 1e-6) { if (o[k] < mn[k] || o[k] > mx[k]) t0 = 2; continue; } let a = (mn[k] - o[k]) / dd[k], c = (mx[k] - o[k]) / dd[k]; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); }
        if (t0 <= t1 && t1 > 0.05) { lit = 0.12; break; }
      }
      reflShade = lit;
    }
    reflK += (reflShade - reflK) * (1 - Math.exp(-6 * dt));
    const sunK = Math.min(1.2, world.sun.intensity / 2.2), sizeK = Math.max(0.25, Math.min(1, main.size / 0.9));
    const col = mine ? mine.clone().multiplyScalar(1 / Math.max(0.05, mine.r, mine.g, mine.b)).lerp(new THREE.Color('#fff6e0'), 0.35) : new THREE.Color('#fff6e0');
    reflLight.color.copy(col);
    reflLight.intensity = me.root.visible ? 1.3 * sizeK * (0.2 + 0.8 * Math.max(0, face)) * sunK * reflK : 0;
    reflLight.angle = 0.18 + 0.42 * sizeK * (0.6 + 0.6 * main.wide); reflLight.distance = 2.5 + 2.5 * sizeK;
    reflLight.position.copy(rP); reflLight.target.position.copy(rP).addScaledVector(rR, 2); reflLight.target.updateMatrixWorld();
  }
  let any = !!mine; if (!any) for (const r of remotes.values()) if (r.av.hasShiny) { any = true; break; }
  if (!any) return;
  envWait -= dt; if (envWait > 0) return;
  // only taken again once you've moved a bit (or every 10 seconds, for things moving around you): standing still it
  // costs nothing, and the picture of the world around you doesn't change anyway
  if (envFace === 0 && envAt.distanceTo(body.pos) < 0.8 && envWait > -10) return;
  // taken from about head height where you stand (you're hidden for it, so you don't mirror your own insides); one
  // side of the 360° picture per frame (6 frames), so it never makes one frame slow
  if (envFace === 0) { envAt.copy(body.pos); envCam.position.set(body.pos.x, body.pos.y + 1.5, body.pos.z); envCam.updateMatrixWorld(true); }
  const was = me.root.visible; me.root.visible = false;
  const cur = renderer.getRenderTarget();
  renderer.setRenderTarget(envRT, envFace); renderer.render(scene, envCam.children[envFace] as THREE.Camera);
  renderer.setRenderTarget(cur); me.root.visible = was;
  if (++envFace === 6) { envFace = 0; envRT.texture.needsPMREMUpdate = true; envWait = 0.5; }
}
camTarget.set(body.pos.x, 1.7, body.pos.z);
frame();
watchForUpdates();


// ---------- admin panel (owner and admins only) ----------
function refreshAdmin() { hud.showAdmin(myRole() !== 'player'); }
void identityReady().then(refreshAdmin);
onRecords(() => refreshAdmin());
/** the time boxes in the admin panel (a month is 30 days, a year 365) */
const AD_UNITS: [string, number][] = [['years', 365 * 86_400_000], ['months', 30 * 86_400_000], ['weeks', 7 * 86_400_000], ['days', 86_400_000], ['hours', 3_600_000], ['minutes', 60_000], ['seconds', 1000]];
/** Into the RPG map (through the portal, or the admin panel's Level Editor). */
function enterRpg() {
    audio.play('join'); path = []; body.target = null;
    me.root.visible = false; // you vanish into the portal while the RPG is open
    openRpg({ inv, audio, openTeam: () => {
      openBag(storeCtx, 'Essentials');
      const m = [...document.querySelectorAll<HTMLElement>('.modal-back')].pop(); if (m) m.style.zIndex = '70'; // over the RPG
    }, openShop: () => {
      openShop(storeCtx);
      const m = [...document.querySelectorAll<HTMLElement>('.modal-back')].pop(); if (m) m.style.zIndex = '70'; // over the RPG
    }, onClose: () => {
      body.pos.set(world.portalPos.x, 0, world.portalPos.z + 4); body.vel.set(0, 0, 0); body.yaw = 0;
      me.root.visible = true; portalCooldown = 1.5;
    } });
}
function openAdmin() {
  if (myRole() === 'player') { refreshAdmin(); return; }
  const owner = myRole() === 'owner';
  const { body: b, close } = modal('ADMIN PANEL', undefined, 'small admin-modal');
  b.innerHTML = `<p class="ad-me">You: <b>${myId()}</b> · ${owner ? 'Owner' : 'Admin'}</p>
    <div class="ad-row"><input class="ad-id" placeholder="Player ID" maxlength="8" autocomplete="off" spellcheck="false"></div>
    <p class="ad-sec">Time (optional - only works for Kick and Ban)</p>
    <div class="ad-time">${AD_UNITS.map(([n]) => `<label><input class="ad-t" data-u="${n}" type="number" inputmode="numeric" min="0" placeholder="0"><span>${n}</span></label>`).join('')}</div>
    <label class="ad-perm"><input type="checkbox" class="ad-permbox"> Permanent ban</label>
    <div class="ad-btns"><button class="hb pill-btn ad-kick">Kick</button><button class="hb pill-btn ad-ban">Ban</button><button class="hb pill-btn ad-unban">Unban</button></div>
    ${owner ? '<p class="ad-sec">Admins</p><div class="ad-btns"><button class="hb pill-btn ad-give">Give admin</button><button class="hb pill-btn ad-take">Remove admin</button></div>' : ''}
    <p class="ad-sec">Tools</p>
    <label class="ad-perm"><input type="checkbox" class="ad-seeall"${seeAll() ? ' checked' : ''}> Reveal everything (no ??? anywhere, reveals all levels)</label>
    <label class="ad-perm"><input type="checkbox" class="ad-allboss"${inv.adminLent().length ? ' checked' : ''}> All boss items (unchecking takes back only the ones you didn't win yourself)</label>
    <label class="ad-perm"><input type="checkbox" class="ad-unitedit"${unitEditOn() ? ' checked' : ''}> Edit my units' health and damage (Bag → Essentials → Team: tap a unit)</label>
    <div class="ad-give3">${(['Coins', 'Gems', 'XP', 'Lv'] as const).map((n) => `<label><span>${n}</span><input class="ad-amt" data-k="${n}" type="number" inputmode="numeric" min="0" placeholder="0"></label>`).join('')}</div>
    <div class="ad-give2"><button class="hb pill-btn ad-giveme">Give to me</button><button class="hb pill-btn ad-setme">Set mine to this</button></div>
    <button class="hb pill-btn ad-leveled">Level Editor</button>
    <div class="ad-give2"><button class="hb pill-btn ad-update">Update</button><button class="hb pill-btn ad-reset">Reset my data</button></div>
    <p class="ad-msg"></p>
    <p class="ad-note">Tap a player to see their Player ID. No time: a kick just sends them out of the server (they can rejoin right away) and a ban is permanent. Permanent bans can still be unbanned. Nobody can kick or ban the owner${owner ? '' : ', and banning another admin only kicks them'}.</p>`;
  const input = b.querySelector('.ad-id') as HTMLInputElement, msg = b.querySelector('.ad-msg') as HTMLElement;
  const tIns = [...b.querySelectorAll<HTMLInputElement>('.ad-t')], perm = b.querySelector('.ad-permbox') as HTMLInputElement;
  perm.onchange = () => tIns.forEach((i) => { i.disabled = perm.checked; });
  const run = (k: Exclude<ModKind, 'level'>) => {
    const id = input.value.trim().toUpperCase();
    if (!id) { msg.textContent = 'Type a Player ID first.'; audio.play('error'); return; }
    // optional time: empty = a plain kick / a permanent ban
    let d: number | undefined;
    if (k === 'kick' || k === 'ban') {
      if (perm.checked) { if (k === 'kick') { msg.textContent = 'A kick can’t be permanent. Use Ban for that.'; audio.play('error'); return; } }
      else {
        let total = 0;
        for (const i of tIns) {
          if (!i.value.trim()) continue;
          const n = Number(i.value);
          if (!(n >= 0) || !Number.isFinite(n)) { msg.textContent = 'Times can’t be below 0.'; audio.play('error'); return; }
          total += n * AD_UNITS.find(([u]) => u === i.dataset.u)![1];
        }
        if (total > 0) d = total;
      }
    }
    void command(k, id, d).then((r) => { msg.textContent = r.msg; audio.play(r.ok ? 'coin' : 'error'); });
  };
  const on = (sel: string, k: Exclude<ModKind, 'level'>) => { const e = b.querySelector(sel) as HTMLElement | null; if (e) e.onclick = () => run(k); };
  (b.querySelector('.ad-unitedit') as HTMLInputElement).onchange = (e) => { const on = (e.target as HTMLInputElement).checked; setUnitEditOn(on); audio.play('click'); msg.textContent = on ? 'Unlocked: Bag → Essentials → Team, tap a unit to set its health and damage.' : 'Your units use their normal health and damage again.'; };
  (b.querySelector('.ad-seeall') as HTMLInputElement).onchange = (e) => { setSeeAll((e.target as HTMLInputElement).checked); audio.play('click'); msg.textContent = seeAll() ? 'Everything is revealed.' : 'Back to normal.'; redrawMap(); };
  (b.querySelector('.ad-allboss') as HTMLInputElement).onchange = (e) => {
    if (myRole() === 'player') return;
    audio.play('click');
    if ((e.target as HTMLInputElement).checked) { const n = inv.adminLent().length; inv.adminLend(allBossItems()); msg.textContent = `Gave you ${inv.adminLent().length - n} boss items.`; }
    else { const n = inv.adminLent().length; inv.adminTakeBack(); applyLook(); msg.textContent = `Took back ${n} boss items (the ones you won yourself stay).`; }
  };
  (b.querySelector('.ad-giveme') as HTMLElement).onclick = () => {
    const amt = (k: string) => Math.min(1e12, Math.max(0, Math.round(Number(b.querySelector<HTMLInputElement>(`.ad-amt[data-k="${k}"]`)!.value) || 0)));
    const c = amt('Coins'), g = amt('Gems'), x = amt('XP'), lv = Math.min(5000, amt('Lv'));
    if (!c && !g && !x && !lv) { msg.textContent = 'Type an amount first.'; audio.play('error'); return; }
    if (myRole() === 'player') return;
    if (c) inv.earn(c); if (g) inv.earnGems(g);
    if (lv) inv.addXp(xpToLevel(inv.level + lv) - inv.xp); // up that many levels (to the start of the new level)
    if (x) inv.addXp(x);
    msg.textContent = `Given: ${[c && `${c.toLocaleString()} coins`, g && `${g.toLocaleString()} gems`, x && `${x.toLocaleString()} XP`, lv && `${lv.toLocaleString()} Lv (now level ${inv.level})`].filter(Boolean).join(', ')}.`; audio.play('coin');
    b.querySelectorAll<HTMLInputElement>('.ad-amt').forEach((i) => { i.value = ''; });
  };
  /** total XP at the start of a player level */
const xpToLevel = (n: number) => { let t = 0; for (let k = 1; k < n; k++) t += Inventory.need(k); return t; };
  // Set: your coins/gems/XP become exactly what's typed (an empty box leaves that one as it is; XP 0 = level 1)
  (b.querySelector('.ad-setme') as HTMLElement).onclick = () => {
    const val = (k: string) => { const v = b.querySelector<HTMLInputElement>(`.ad-amt[data-k="${k}"]`)!.value.trim(); return v === '' ? undefined : Math.min(1e12, Math.max(0, Math.round(Number(v) || 0))); };
    const c = val('Coins'), g = val('Gems'), x = val('XP'), lvIn = val('Lv'), lv = lvIn === undefined ? undefined : Math.min(5000, Math.max(1, lvIn));
    if (c === undefined && g === undefined && x === undefined && lv === undefined) { msg.textContent = 'Type coins, gems, XP or Lv first.'; audio.play('error'); return; }
    if (myRole() === 'player') return;
    if (c !== undefined) inv.coins = c; if (g !== undefined) inv.gems = g;
    // Lv: you're exactly that level (XP typed too is added on top, within it); XP alone sets your total XP
    if (lv !== undefined) inv.xp = xpToLevel(lv) + (x ?? 0); else if (x !== undefined) inv.xp = x;
    inv.save();
    msg.textContent = `Set: ${[c !== undefined && `${c.toLocaleString()} coins`, g !== undefined && `${g.toLocaleString()} gems`, x !== undefined && `${x.toLocaleString()} XP (level ${inv.level})`].filter(Boolean).join(', ')}.`; audio.play('coin');
    b.querySelectorAll<HTMLInputElement>('.ad-amt').forEach((i) => { i.value = ''; });
  };
  (b.querySelector('.ad-update') as HTMLElement).onclick = () => { audio.play('click'); updateNow((m) => { msg.textContent = m; }); };
  // Reset my data: coins, gems, XP, units, items, skins, map progress… back to a new player's. Your account stays:
  // your Player ID, admin key, name, friends and settings are kept.
  (b.querySelector('.ad-reset') as HTMLElement).onclick = () => {
    if (myRole() === 'player') return;
    if (!confirm('Reset all your data (coins, gems, level, units, items, skins, map progress)? Your account (Player ID, name, friends, settings) stays. This can\'t be undone.')) return;
    const KEEP = new Set(['sj.uid', 'sj.key', 'sj.name', 'sj.wipe', 'sj.offline', 'sj.social', 'sj.mods', 'sj.seeAll', 'sj.sfxVol', 'sj.musicVol', 'sj.sfx', 'sj.music', 'sj.bright', 'sj.blue', 'sj.atkFps', 'sj.shadows', 'sj.speed', 'sj.volReset', 'sj.screenReset', 'sj.mapClean']);
    inv.save = () => {}; // nothing may write the old data back before the reload
    const gone: string[] = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.startsWith('sj.') && !KEEP.has(k)) gone.push(k); }
    for (const k of gone) localStorage.removeItem(k);
    msg.textContent = 'Your data was reset. Rejoining…';
    setTimeout(() => location.replace(`${location.pathname}?v=${Date.now()}`), 600);
  };
  (b.querySelector('.ad-leveled') as HTMLElement).onclick = () => {
    if (myRole() === 'player') return;
    close(); setLevelEdit(true);
    if (!rpgOpen()) enterRpg();
  };
  on('.ad-kick', 'kick'); on('.ad-ban', 'ban'); on('.ad-unban', 'unban'); on('.ad-give', 'admin'); on('.ad-take', 'unadmin');
}
