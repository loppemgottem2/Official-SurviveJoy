// Bag → Team → Encyclopedia: the enemies you've met. "Enemies" lists every enemy kind (a head picture, how many of
// your units it knocked out and how many fights its team won); kinds you haven't fought yet are a "?".
// "Top 50" lists the strongest single enemies you've met by their unit level, bosses included. Picking one shows
// it in 3D (drag to spin it).
import type { Inventory, EncyTop } from '../inventory';
import { seeAll } from '../seeAll';
import { TOP_N } from '../inventory';
import { UNITS, UNIT_BY_ID, UnitDef } from '../units';
import { encodeSkin } from '../skin';
import { thumbs } from '../thumbs';
import { Avatar, bodyFrame, fitBody } from '../avatar';
import * as THREE from 'three';
import { LEVELS, levelSize, secretLevel } from '../rpgmap';
import { teamPower } from '../teamSim';
import { enemyName } from '../unitNames';
import { ICONS } from './icons';
import { loadWon } from './rpg';

/** Every unit kind that shows up as an enemy somewhere on the map, in unit order. */
export const ENEMY_KINDS: UnitDef[] = (() => { const s = new Set(LEVELS.flatMap((l) => l.enemies.map(([t]) => t))); return UNITS.filter((u) => s.has(u.id)); })();

/** Kinds you've fought (or whose levels you've beaten). */
export function discovered(inv: Inventory) {
  const won = new Set(loadWon()), d = new Set(Object.keys(inv.ency.types));
  for (const l of LEVELS) if (won.has(l.id)) for (const [t] of l.enemies) d.add(t);
  if (seeAll()) for (const k of UNIT_BY_ID.keys()) d.add(k); // admin panel: reveal everything
  return d;
}

/** The Encyclopedia's parts unlock as you play (all open with Reveal everything):
 *  Enemies once you've found every enemy kind, Top 50 once its 50 spots were full, and the Bag's Boss items once
 *  you've beaten 5 different kinds of boss. */
export const enemiesFound = (inv: Inventory) => { const d = discovered(inv); return ENEMY_KINDS.filter((u) => d.has(u.id)).length; };
export const bossKindsBeaten = () => { const won = new Set(loadWon()), s = new Set<string>(); for (const l of LEVELS) if (won.has(l.id)) for (const [t, , b] of l.enemies) if (b > 1) s.add(t); return s.size; };
export const BOSS_ITEMS_AT = 5;

/** Estimated Rarity: a number for how rare an enemy is to meet. It goes up the fewer times the kind shows up on the
 *  map, the later it first shows up, the tougher it is (health x attack) next to the other enemy kinds, and with the
 *  kind's own tier; a boss is rarer the bigger its boost, and a stronger copy (higher health scale) a bit rarer too. */
const RAR_TIER: Record<UnitDef['rarity'], number> = { common: 1, uncommon: 2, rare: 3, legendary: 4 };
const TYPE_RAR = (() => {
  const count = new Map<string, number>(), first = new Map<string, number>();
  for (const l of LEVELS) for (const [t] of l.enemies) { count.set(t, (count.get(t) ?? 0) + 1); if (!first.has(t)) first.set(t, l.id); }
  const maxC = Math.max(1, ...count.values()), maxLv = Math.max(1, ...LEVELS.map((l) => l.id));
  const maxS = Math.max(1, ...ENEMY_KINDS.map((u) => u.hp * u.atk));
  const m = new Map<string, number>();
  for (const u of ENEMY_KINDS) {
    const seen = 1 - Math.log(1 + (count.get(u.id) ?? 0)) / Math.log(1 + maxC); // 0 = everywhere, 1 = almost never
    m.set(u.id, 25 * RAR_TIER[u.rarity] + 70 * seen + 70 * ((first.get(u.id) ?? maxLv) / maxLv) + 50 * ((u.hp * u.atk) / maxS));
  }
  return m;
})();
export const estRarity = (type: string, boss = 1, k = 1) =>
  Math.max(1, Math.round((TYPE_RAR.get(type) ?? 50) * (1 + 0.6 * Math.log2(Math.max(1, boss))) + 15 * Math.log10(Math.max(1, k))));
const rarLine = (n: number) => `<div class="ency-rar">Estimated Rarity: <b>${n}</b></div>`;

const head = (u: UnitDef) => thumbs.skin(encodeSkin(u.make()), u.acc, 128, true);
export const skinOf = (u: UnitDef) => encodeSkin(u.make());
/** your record against it, on its card under its record against you (lime green) */
const youKw = (pk = 0, pw = 0) => `<span class="ency-kw ency-youkw"><span title="You knocked it out">${ICONS.skull}<b>${pk}</b></span><span title="Fights you won against it">${ICONS.star}<b>${pw}</b></span></span>`;
export const kw = (kills: number, wins: number) => `<span class="ency-kw"><span title="Your units knocked out">${ICONS.skull}${kills}</span><span title="Fights won against you">${ICONS.star}${wins}</span></span>`;

/** How often you knocked it out and beat its team. */
const youLine = (pk = 0, pw = 0, one = false) => `<span class="ency-you">You knocked ${one ? 'it' : 'them'} out <b>${pk}</b> time${pk === 1 ? '' : 's'} · you won <b>${pw}</b> fight${pw === 1 ? '' : 's'} against ${one ? 'it' : 'them'}</span>`;

/** Fills the Top 50 from levels you beat before the Encyclopedia existed (once; a bit at a time). */
let seeding: Promise<void> | null = null;
/** bumped when the list grew (15 → 30 → 50), so it fills in again (kills and wins already counted are kept) */
export const SEED_V = 3;
export function seedTop(inv: Inventory): Promise<void> {
  if ((inv.ency.seeded ?? 0) >= SEED_V) return Promise.resolve();
  if (seeding) return seeding;
  const won = new Set(loadWon());
  type C = { key: string; type: string; k: number; boss: number; lv: number; nick: string };
  const byType = new Map<string, C[]>();
  for (const l of LEVELS) {
    if (!won.has(l.id)) continue;
    const nicks = l.enemies.map(([t], i) => enemyName(LEVELS, l.id, i, t));
    l.enemies.forEach(([t, k, b], i) => { const c = { key: `${l.id}:${i}`, type: t, k, boss: b, lv: l.id, nick: nicks[i] }; (byType.get(t) ?? byType.set(t, []).get(t)!).push(c); });
  }
  // the same kind only gets stronger with more health scale and a bigger boss boost, so only its strongest few can make it
  const cands = [...byType.values()].flatMap((list) => list.sort((a, b) => b.k * b.boss - a.k * a.boss).slice(0, TOP_N));
  seeding = new Promise((done) => {
    let i = 0;
    const next = () => {
      const end = performance.now() + 12;
      while (i < cands.length && performance.now() < end) { const c = cands[i++]; inv.ency.top.push({ ...c, lvl: teamPower([[c.type, c.k, c.boss]]), kills: 0, wins: 0 }); }
      if (i < cands.length) { setTimeout(next, 0); return; }
      const seen = new Set<string>();
      inv.ency.top = inv.ency.top.sort((a, b) => b.lvl - a.lvl).filter((x) => (seen.has(x.key) ? false : (seen.add(x.key), true))).slice(0, TOP_N);
      if (inv.ency.top.length >= TOP_N) inv.ency.full = true;
      inv.ency.seeded = SEED_V; inv.save(); seeding = null; done();
    };
    setTimeout(next, 0);
  });
  return seeding;
}

export interface EncyCard { key: string; img?: () => string; html?: string; name: string; badge: string; rarity?: UnitDef['rarity']; cls?: string; select(): void; tap?(): void; /** only a tap on the card's corner triangle */ flip?(): void; }
/** Top 50 cards you've turned over (this session): only those show their unit, so the list opens without drawing
 *  50 models at once. */
export const revealed = new Set<string>();
const MEDAL = ['gold', 'silver', 'bronze'];
export interface EncyView {
  show3d(u: UnitDef, size?: number): void; mystery(): void;
  detail(name: string, rarity: UnitDef['rarity'] | undefined, status: string, extra?: string): void;
}

export function enemyCards(inv: Inventory, v: EncyView): EncyCard[] {
  const found = discovered(inv);
  return ENEMY_KINDS.map((u) => {
    if (!found.has(u.id)) return { key: 'e:' + u.id, html: '<div class="ency-q">?</div>', name: '???', badge: '', select: () => { v.mystery(); v.detail('???', undefined, 'Not discovered yet', '<p class="ency-note">Fight it in a level to add it here.</p>'); } };
    const st = inv.ency.types[u.id] ?? { kills: 0, wins: 0 };
    const where = LEVELS.filter((l) => l.enemies.some(([t]) => t === u.id)).length;
    return { key: 'e:' + u.id, img: () => head(u), name: u.name, badge: kw(st.kills, st.wins) + youKw(st.pk, st.pw), select: () => {
      v.show3d(u);
      v.detail(u.name, undefined, kw(st.kills, st.wins) + youKw(st.pk, st.pw), `${rarLine(estRarity(u.id))}<p class="ency-note"><b>${st.kills}</b> of your units knocked out · won <b>${st.wins}</b> fight${st.wins === 1 ? '' : 's'} against you<br>${youLine(st.pk, st.pw)}<br>Found in ${where} level${where === 1 ? '' : 's'}</p>`);
    } };
  });
}

/** the purple and dark purple levels (their enemies are in All Purple levels, not the Top 50) */
const PURPLE_LVS = new Set(LEVELS.filter((l) => l.kind === 'purple' || l.kind === 'dark').map((l) => l.id));
export const isPurpleLv = (lv: number) => PURPLE_LVS.has(lv);
/** which list: the Top 50, Beyond the Portal (enemies from the secret levels) or All Purple levels (every enemy met in a purple level) */
export function topCards(inv: Inventory, v: EncyView, which: 'top' | 'beyond' | 'purple' = 'top'): EncyCard[] {
  const list = [...(which === 'beyond' ? inv.ency.beyond ?? [] : which === 'purple' ? inv.ency.purple ?? [] : inv.ency.top)].sort((a, b) => b.lvl - a.lvl);
  return Array.from({ length: which === 'purple' ? list.length : TOP_N }, (_, i) => {
    const t: EncyTop | undefined = list[i], u = t && UNIT_BY_ID.get(t.type);
    if (!t || !u) return { key: 't:' + i, html: `<div class="ency-head"><span class="ency-rank">#${i + 1}</span></div><div class="ency-3d"><div class="ency-q">?</div></div>`, name: '???', badge: '', select: () => { v.mystery(); v.detail(`#${i + 1} ???`, undefined, 'Not met yet', '<p class="ency-note">Meet stronger enemies in levels to fill this spot.</p>'); } };
    const l = LEVELS.find((x) => x.id === t.lv) ?? secretLevel(t.lv), open = revealed.has(t.key), name = `${u.name} ${t.nick}`;
    const show = () => {
      v.show3d(u, levelSize(t.lvl));
      v.detail(`#${i + 1} ${name}`, undefined, `Unit Level <b>${t.lvl}</b>${t.boss > 1 ? ` · <span class="ency-boss">${ICONS.skull} BOSS x${+t.boss.toFixed(2)}</span>` : ''}`,
        `${rarLine(estRarity(t.type, t.boss, t.k))}<p class="ency-note">${kw(t.kills, t.wins)} ${youKw(t.pk, t.pw)}<br><b>${t.kills}</b> of your units knocked out · won <b>${t.wins}</b> fight${t.wins === 1 ? '' : 's'} against you<br>${youLine(t.pk, t.pw, true)}<br>${l?.secret ? 'Secret level' : `Level ${t.lv}`}${l ? ` · ${l.name}` : ''}</p>`);
    };
    return { key: 't:' + i, cls: (open ? 'flipped' : 'face-down') + (i < 3 ? ' medal-' + MEDAL[i] : ''),
      html: `<div class="ency-head"><span class="ency-rank">#${i + 1}</span><span class="ency-lv">${open ? `Unit Lv ${t.lvl}` : ''}</span></div><div class="ency-3d" data-top="${t.key}"><canvas></canvas><div class="ency-back">?</div></div><span class="ency-flip" title="Flip"></span>`,
      name: open ? name : '???', badge: open ? kw(t.kills, t.wins) + youKw(t.pk, t.pw) : '',
      select: () => { if (revealed.has(t.key)) show(); else { v.mystery(); v.detail(`#${i + 1} ???`, undefined, 'Face down', '<p class="ency-note">Tap the triangle in the card’s bottom right corner to flip it over and see this enemy.</p>'); } },
      flip: () => {
        const box = document.querySelector<HTMLElement>(`.ency-3d[data-top="${CSS.escape(t.key)}"]`), card = box?.closest('.scard');
        if (revealed.has(t.key)) { // tap a turned card again to turn it back face down (and stop drawing its 3D model)
          revealed.delete(t.key);
          if (card) {
            card.classList.remove('flipped'); card.classList.add('face-down', 'flipping'); setTimeout(() => card.classList.remove('flipping'), 500);
            card.querySelector('.sc-name')!.textContent = '???'; card.querySelector('.sc-badge')!.innerHTML = ''; card.querySelector('.ency-lv')!.textContent = '';
          }
          v.mystery(); v.detail(`#${i + 1} ???`, undefined, 'Face down', '<p class="ency-note">Tap the triangle in the card’s bottom right corner to flip it over and see this enemy.</p>');
          return;
        }
        revealed.add(t.key);
        if (card) {
          card.classList.remove('face-down'); card.classList.add('flipped', 'flipping'); setTimeout(() => card.classList.remove('flipping'), 500);
          card.querySelector('.sc-name')!.textContent = name; card.querySelector('.sc-badge')!.innerHTML = kw(t.kills, t.wins) + youKw(t.pk, t.pw);
          card.querySelector('.ency-lv')!.textContent = `Unit Lv ${t.lvl}`;
        }
        show();
      } };
  });
}

/** The Top 30 cards each show their enemy as a live, turning 3D model, all seen by the same camera framed on a
 *  normal-size unit, so a boss is really its size times bigger (1.2x-1.6x) and may stick out past the top. All of them turn together at one angle.
 *  Kept light: cards that look the same (same kind, same size) share one model, each such model is drawn once a
 *  frame (30 times a second) into one shared picture, that picture is read back once, and every visible card copies
 *  its part from it. Only cards on screen are drawn. Stops once the cards are gone. */
export function liveTop(grid: HTMLElement, inv: Inventory) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setClearColor(0, 0); r.setPixelRatio(1);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a7aa8', 2.3));
  const dl = new THREE.DirectionalLight('#ffffff', 1.3); dl.position.set(2, 4, 5); scene.add(dl);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 80), TAN = Math.tan(THREE.MathUtils.degToRad(15));
  // one camera for every box: exactly fits a typical one of these units at normal size (feet to the top of its head
  // or hat; the middle value over the cards, so one unusually tall hat doesn't leave empty room above everyone)
  const PR = Math.min(1.5, devicePixelRatio || 1);
  type Group = { av: Avatar; size: number; W: number; H: number; x: number; y: number; on: boolean };
  const groups = new Map<string, Group>();
  // a model is only made the first time its card is turned over and on screen (cards that look the same share one)
  const groupOf = (t: EncyTop) => {
    const u = UNIT_BY_ID.get(t.type)!, size = levelSize(t.lvl), gk = `${t.type}|${size.toFixed(3)}`;
    let g = groups.get(gk);
    if (!g) {
      const av = new Avatar(u.make()); av.shadow.visible = false; av.setAccessories(u.acc);
      av.root.scale.setScalar(size); av.root.visible = false; scene.add(av.root);
      av.update(0.016, 0, true, 0); // a calm standing pose; only the turning moves
      g = { av, size, W: 0, H: 0, x: 0, y: 0, on: false }; groups.set(gk, g);
    }
    return g;
  };
  const slots = [...grid.querySelectorAll<HTMLElement>('.ency-3d[data-top]')].map((el) => {
    const t = [...inv.ency.top, ...(inv.ency.beyond ?? []), ...(inv.ency.purple ?? [])].find((x) => x.key === el.dataset.top)!;
    const cv = el.querySelector('canvas')!;
    return { el, t, cv, ctx: cv.getContext('2d', { willReadFrequently: true })!, g: null as Group | null, vis: false };
  });
  // one camera for every box, framed on a normal-size Knight (helmet and all), so a boss is really bigger
  const FIT = (() => { const ref = new Avatar(UNIT_BY_ID.get('knight')!.make()); ref.setAccessories(UNIT_BY_ID.get('knight')!.acc); ref.update(0.016, 0, true, 0); const f = fitBody(bodyFrame(ref), TAN); ref.dispose(); return f; })();
  // one CPU-side copy of the shared picture: a single read back from the 3D view per frame, then cheap copies
  const atlas = document.createElement('canvas'), actx = atlas.getContext('2d', { willReadFrequently: true })!;
  // every box is the same height
  let base = 0, bw = 0;
  const layout = () => {
    // one grid column's width (read from the grid itself)
    const col = parseFloat(getComputedStyle(grid).gridTemplateColumns.split(' ')[0]) || 100;
    // a normal box is 3/4 of a column tall, and it stays small
    // enough that a few rows fit in the visible list
    base = Math.max(36, Math.min(col * 0.75, grid.clientHeight * 0.27));
    for (const s of slots) s.el.style.height = `${Math.round(base)}px`;
    bw = slots[0]?.el.clientWidth ?? 0;
    for (const s of slots) {
      const W = Math.max(1, Math.round(bw * PR)), H = Math.max(1, Math.round(base * PR));
      if (s.cv.width !== W || s.cv.height !== H) { s.cv.width = W; s.cv.height = H; }
    }
    for (const g of groups.values()) { g.W = Math.max(1, Math.round(bw * PR)); g.H = Math.max(1, Math.round(base * PR)); }
  };
  layout();
  const ro = new ResizeObserver(() => layout()); ro.observe(grid);
  const io = new IntersectionObserver((es) => { for (const e of es) { const s = slots.find((x) => x.el === e.target); if (s) s.vis = e.isIntersecting; } }, { rootMargin: '60px' });
  slots.forEach((s) => io.observe(s.el));
  let alive = true, last = performance.now(), spin = -0.5, acc = 0;
  const loop = (now: number) => {
    if (!alive) return;
    if (!grid.isConnected || !slots.length || !slots[0].el.isConnected) { revealed.clear(); stop(); return; } // left the Top 50: every card is face down again
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000); last = now; spin += dt * 0.6; acc += dt;
    if (acc < 1 / 31) return; // 30 frames a second is plenty for a slow turn
    acc = 0;
    // pack the models that are on screen into rows of the shared picture
    for (const g of groups.values()) g.on = false;
    let made = 0;
    for (const s of slots) if (s.vis && revealed.has(s.t.key)) { // (the same cards that show face up: turned over by you, so a long list never draws every model)
      if (!s.g) { if (made >= 3) continue; made++; s.g = groupOf(s.t); s.g.W = s.cv.width; s.g.H = s.cv.height; } // (a few new models a frame: building all 50 at once froze the page)
      s.g.on = true;
    }
    const MAXW = 2048; let x = 0, y = 0, rowH = 0, aw = 0;
    for (const g of groups.values()) {
      if (!g.on) continue;
      if (x + g.W > MAXW && x > 0) { x = 0; y += rowH; rowH = 0; }
      g.x = x; g.y = y; x += g.W; rowH = Math.max(rowH, g.H); aw = Math.max(aw, x);
    }
    const ah = y + rowH;
    if (!aw || !ah) return;
    if (r.domElement.width < aw || r.domElement.height < ah) r.setSize(Math.max(aw, r.domElement.width), Math.max(ah, r.domElement.height), false);
    const RH = r.domElement.height;
    r.setScissorTest(false); r.clear();
    r.setScissorTest(true);
    for (const g of groups.values()) {
      if (!g.on) continue;
      // every box uses the same camera, framed on a normal-size unit, so a bigger boss really looks bigger
      // (its head can go past the top of the box)
      cam.aspect = g.W / g.H; cam.updateProjectionMatrix();
      cam.position.set(0, FIT.y, FIT.d); cam.lookAt(0, FIT.y, 0);
      g.av.root.rotation.y = spin; // every model turns together
      const gy = RH - g.y - g.H; // WebGL counts rows from the bottom
      r.setViewport(g.x, gy, g.W, g.H); r.setScissor(g.x, gy, g.W, g.H);
      g.av.root.visible = true; r.render(scene, cam); g.av.root.visible = false;
    }
    r.setScissorTest(false);
    if (atlas.width < aw || atlas.height < ah) { atlas.width = Math.max(aw, atlas.width); atlas.height = Math.max(ah, atlas.height); }
    actx.clearRect(0, 0, aw, ah);
    actx.drawImage(r.domElement, 0, 0, aw, ah, 0, 0, aw, ah);
    for (const s of slots) {
      if (!s.vis || !s.g || !s.g.on) continue;
      const g = s.g;
      s.ctx.clearRect(0, 0, g.W, g.H);
      s.ctx.drawImage(atlas, g.x, g.y, g.W, g.H, 0, 0, g.W, g.H);
    }
  };
  const stop = () => {
    if (!alive) return;
    alive = false; ro.disconnect(); io.disconnect();
    groups.forEach((g) => g.av.dispose()); r.dispose(); r.forceContextLoss();
  };
  requestAnimationFrame(loop);
  return stop;
}
