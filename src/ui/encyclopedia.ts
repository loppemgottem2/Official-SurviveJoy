// Bag → Team → Encyclopedia: the enemies you've met. "Enemies" lists every enemy kind (a head picture, how many of
// your units it knocked out and how many fights its team won); kinds you haven't fought yet are a "?".
// "Top 30" lists the strongest single enemies you've met by their unit level, bosses included. Picking one shows
// it in 3D (drag to spin it).
import type { Inventory, EncyTop } from '../inventory';
import { TOP_N } from '../inventory';
import { UNITS, UNIT_BY_ID, UnitDef } from '../units';
import { encodeSkin } from '../skin';
import { thumbs } from '../thumbs';
import { Avatar } from '../avatar';
import * as THREE from 'three';
import { LEVELS, areaName, unitSize } from '../rpgmap';
import { teamPower } from '../teamSim';
import { nameUnits } from '../unitNames';
import { ICONS } from './icons';
import { loadWon } from './rpg';

/** Every unit kind that shows up as an enemy somewhere on the map, in unit order. */
export const ENEMY_KINDS: UnitDef[] = (() => { const s = new Set(LEVELS.flatMap((l) => l.enemies.map(([t]) => t))); return UNITS.filter((u) => s.has(u.id)); })();

/** Kinds you've fought (or whose levels you've beaten). */
export function discovered(inv: Inventory) {
  const won = new Set(loadWon()), d = new Set(Object.keys(inv.ency.types));
  for (const l of LEVELS) if (won.has(l.id)) for (const [t] of l.enemies) d.add(t);
  return d;
}

const head = (u: UnitDef) => thumbs.skin(encodeSkin(u.make()), u.acc, 128, true);
export const skinOf = (u: UnitDef) => encodeSkin(u.make());
export const kw = (kills: number, wins: number) => `<span class="ency-kw"><span title="Your units knocked out">${ICONS.skull}${kills}</span><span title="Fights won against you">${ICONS.star}${wins}</span></span>`;

/** Fills the Top 30 from levels you beat before the Encyclopedia existed (once; a bit at a time). */
let seeding: Promise<void> | null = null;
/** bumped when the list grew from 15 to 30, so it fills in again (kills and wins already counted are kept) */
export const SEED_V = 2;
export function seedTop(inv: Inventory): Promise<void> {
  if ((inv.ency.seeded ?? 0) >= SEED_V) return Promise.resolve();
  if (seeding) return seeding;
  const won = new Set(loadWon());
  type C = { key: string; type: string; k: number; boss: number; lv: number; nick: string };
  const byType = new Map<string, C[]>();
  for (const l of LEVELS) {
    if (!won.has(l.id)) continue;
    const nicks = nameUnits(l.enemies.map(([t], i) => ({ type: t, seed: l.id * 5 + i * 3 })));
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
      inv.ency.seeded = SEED_V; inv.save(); seeding = null; done();
    };
    setTimeout(next, 0);
  });
  return seeding;
}

export interface EncyCard { key: string; img?: () => string; html?: string; name: string; badge: string; rarity?: UnitDef['rarity']; select(): void; }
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
    return { key: 'e:' + u.id, img: () => head(u), name: u.name, rarity: u.rarity, badge: kw(st.kills, st.wins), select: () => {
      v.show3d(u);
      v.detail(u.name, u.rarity, kw(st.kills, st.wins), `<p class="ency-note"><b>${st.kills}</b> of your units knocked out · won <b>${st.wins}</b> fight${st.wins === 1 ? '' : 's'} against you<br>Found in ${where} level${where === 1 ? '' : 's'}</p>`);
    } };
  });
}

export function topCards(inv: Inventory, v: EncyView): EncyCard[] {
  const list = [...inv.ency.top].sort((a, b) => b.lvl - a.lvl);
  return Array.from({ length: TOP_N }, (_, i) => {
    const t: EncyTop | undefined = list[i], u = t && UNIT_BY_ID.get(t.type);
    if (!t || !u) return { key: 't:' + i, html: `<div class="ency-head"><span class="ency-rank">#${i + 1}</span></div><div class="ency-3d"><div class="ency-q">?</div></div>`, name: '???', badge: '', select: () => { v.mystery(); v.detail(`#${i + 1} ???`, undefined, 'Not met yet', '<p class="ency-note">Meet stronger enemies in levels to fill this spot.</p>'); } };
    const l = LEVELS.find((x) => x.id === t.lv);
    return { key: 't:' + i, html: `<div class="ency-head"><span class="ency-rank">#${i + 1}</span><span class="ency-lv">Unit Lv ${t.lvl}</span></div><div class="ency-3d" data-top="${t.key}"><canvas></canvas></div>`, name: `${u.name} ${t.nick}`, rarity: u.rarity, badge: kw(t.kills, t.wins), select: () => {
      v.show3d(u, unitSize(t.boss));
      v.detail(`#${i + 1} ${u.name} ${t.nick}`, u.rarity, `Unit Level <b>${t.lvl}</b>${t.boss > 1 ? ` · <span class="ency-boss">${ICONS.skull} BOSS x${+t.boss.toFixed(2)}</span>` : ''}`,
        `<p class="ency-note">${kw(t.kills, t.wins)}<br><b>${t.kills}</b> of your units knocked out · won <b>${t.wins}</b> fight${t.wins === 1 ? '' : 's'} against you<br>Level ${t.lv}${l ? ` · ${areaName(l)}` : ''}</p>`);
    } };
  });
}

/** The Top 30 cards each show their enemy as a live, turning 3D model, all drawn at one true scale: a normal unit
 *  fills its box, and a boss is really its size times bigger (1.4x-2.4x), in a taller box, standing on the
 *  same floor line as the cards next to it. One hidden 3D renderer draws each model and copies it into a small
 *  canvas inside its own card, so the models scroll with their cards exactly (no jitter). Stops once the cards are gone. */
export function liveTop(grid: HTMLElement, inv: Inventory) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setClearColor(0, 0);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a7aa8', 2.3));
  const dl = new THREE.DirectionalLight('#ffffff', 1.3); dl.position.set(2, 4, 5); scene.add(dl);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 80), TAN = Math.tan(THREE.MathUtils.degToRad(15));
  const NORMAL_H = 3.6; // world height a normal card's box shows (a 3.1 tall unit with a hat, and a little room)
  const slots = [...grid.querySelectorAll<HTMLElement>('.ency-3d[data-top]')].map((el, i) => {
    const t = inv.ency.top.find((x) => x.key === el.dataset.top)!, u = UNIT_BY_ID.get(t.type)!;
    const av = new Avatar(u.make()); av.shadow.visible = false; av.setAccessories(u.acc);
    const size = unitSize(t.boss);
    av.root.scale.setScalar(size); av.root.visible = false; scene.add(av.root);
    av.update(0.016, 0, true, 0); // a calm standing pose; only the turning moves
    return { el, cv: el.querySelector('canvas')!, av, size, spin: -0.5 + i * 0.4 };
  });
  // box heights: a boss's box is its size times a normal one's
  const layout = () => {
    // one grid column's width (read from the grid itself)
    const col = parseFloat(getComputedStyle(grid).gridTemplateColumns.split(' ')[0]) || 100;
    // a normal box is 3/4 of a column tall, so even a 2.4x boss is narrower than its column; it also stays small
    // enough that a 2.4x boss's box fits in the visible list
    const base = Math.max(36, Math.min(col * 0.75, grid.clientHeight * 0.27));
    for (const s of slots) s.el.style.height = `${Math.round(base * s.size)}px`;
    return base;
  };
  let base = layout(), alive = true, last = performance.now(), lastW = grid.clientWidth;
  const loop = () => {
    if (!alive) return;
    if (!grid.isConnected || !slots.length || !slots[0].el.isConnected) { stop(); return; }
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (grid.clientWidth !== lastW) { lastW = grid.clientWidth; base = layout(); }
    const g = grid.getBoundingClientRect(), pr = Math.min(2, devicePixelRatio);
    for (const s of slots) {
      const b = s.el.getBoundingClientRect();
      if (b.bottom < g.top || b.top > g.bottom || b.width < 4 || b.height < 4) continue; // scrolled out of sight
      const W = Math.round(b.width * pr), H = Math.round(b.height * pr);
      if (s.cv.width !== W || s.cv.height !== H) { s.cv.width = W; s.cv.height = H; }
      if (r.domElement.width < W || r.domElement.height < H) r.setSize(Math.max(W, r.domElement.width), Math.max(H, r.domElement.height), false);
      // the same world size per pixel in every box: a normal box shows NORMAL_H, a bigger box shows more
      const viewH = NORMAL_H * (b.height / base);
      cam.aspect = b.width / b.height; cam.updateProjectionMatrix();
      cam.position.set(0, viewH / 2, (viewH / 2) / TAN); cam.lookAt(0, viewH / 2, 0);
      s.spin += dt * 0.6; s.av.root.rotation.y = s.spin;
      r.setViewport(0, 0, W / r.getPixelRatio(), H / r.getPixelRatio()); r.setScissorTest(true); r.setScissor(0, 0, W, H);
      r.clear(); s.av.root.visible = true; r.render(scene, cam); s.av.root.visible = false;
      const ctx = s.cv.getContext('2d')!; ctx.clearRect(0, 0, W, H);
      ctx.drawImage(r.domElement, 0, r.domElement.height - H, W, H, 0, 0, W, H);
    }
    requestAnimationFrame(loop);
  };
  const stop = () => { alive = false; slots.forEach((s) => s.av.dispose()); r.dispose(); };
  requestAnimationFrame(loop);
  return stop;
}
