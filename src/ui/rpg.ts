// RPG mode: a 2D pixel map of levels (you only see the levels next to ones you've beaten)
// and turn-based battles between your team and the enemy's team.
import { Inventory } from '../inventory';
import { UNIT_BY_ID, UnitDef } from '../units';
import { encodeSkin } from '../skin';
import { thumbs } from '../thumbs';
import type { Audio } from '../audio';
import { ICONS } from './icons';
import * as THREE from 'three';
import { BattleStage, Theme, Unit3D } from '../battle3d';
import { el, $ } from './hud';

export interface RpgCtx { inv: Inventory; audio: Audio; onClose(): void; }

// ---------------- map + levels ----------------
const MW = 320, MH = 180; // map size in map pixels
interface Level { id: number; name: string; x: number; y: number; enemies: [string, number][]; reward: number; }
const HOME = { id: 0, x: 44, y: 122 };
/** Enemy teams are scaled-down units so the first levels stay easy (you may only have one Peasant). */
const LEVELS: Level[] = [
  { id: 1, name: 'Sunny Meadow', x: 88, y: 100, enemies: [['peasant', 0.4]], reward: 25 },
  { id: 2, name: 'Old Farm', x: 128, y: 136, enemies: [['farmer', 0.4], ['peasant', 0.3]], reward: 30 },
  { id: 3, name: 'Goblin Path', x: 122, y: 62, enemies: [['goblin', 0.5]], reward: 35 },
  { id: 4, name: 'Bone Bridge', x: 178, y: 98, enemies: [['skeleton', 0.45], ['goblin', 0.35]], reward: 45 },
  { id: 5, name: 'Zombie Woods', x: 234, y: 70, enemies: [['zombie', 0.35], ['skeleton', 0.35]], reward: 60 },
];
/** The 3D place each level's battle happens in. */
const THEMES: Theme[] = ['meadow', 'farm', 'goblin', 'bridge', 'woods'];
const ROADS: [number, number][] = [[0, 1], [1, 2], [1, 3], [2, 4], [3, 4], [4, 5]];
const node = (id: number) => (id === 0 ? HOME : LEVELS[id - 1]);

const KEY = 'sj.rpg';
function loadWon(): number[] { try { const d = JSON.parse(localStorage.getItem(KEY) || '{}'); return Array.isArray(d.won) ? d.won : []; } catch { return []; } }
function saveWon(won: number[]) { try { localStorage.setItem(KEY, JSON.stringify({ won })); } catch { /* storage unavailable */ } }

const isWon = (won: number[], id: number) => id === 0 || won.includes(id);
const neighbours = (id: number) => ROADS.filter((r) => r.includes(id)).map((r) => (r[0] === id ? r[1] : r[0]));
/** Beaten levels plus the levels right next to them. */
function visible(won: number[]) {
  const v = new Set<number>([0]);
  for (const id of [0, ...won]) for (const n of neighbours(id)) v.add(n);
  return v;
}

// tiny deterministic noise for the terrain
const hash = (x: number, y: number) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(x: number, y: number, s: number) {
  const fx = x / s, fy = y / s, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
  const a = hash(x0, y0), b = hash(x0 + 1, y0), c = hash(x0, y0 + 1), d = hash(x0 + 1, y0 + 1);
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function drawMap(cv: HTMLCanvasElement, won: number[]) {
  cv.width = MW; cv.height = MH;
  const g = cv.getContext('2d')!;
  const img = g.createImageData(MW, MH); const D = img.data;
  const put = (x: number, y: number, c: number[]) => { if (x < 0 || y < 0 || x >= MW || y >= MH) return; const i = (y * MW + x) * 4; D[i] = c[0]; D[i + 1] = c[1]; D[i + 2] = c[2]; D[i + 3] = 255; };
  const vis = visible(won);
  // terrain: grass with darker patches, a winding river, sand banks
  const riverY = (x: number) => 30 + Math.sin(x / 26) * 10 + x * 0.02;
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const n = noise(x, y, 14) * 0.7 + noise(x, y, 5) * 0.3;
    let c = n > 0.62 ? [74, 150, 58] : n > 0.38 ? [92, 172, 66] : [104, 186, 74];
    if (hash(x, y) > 0.93) c = [c[0] - 14, c[1] - 18, c[2] - 10];
    const rd = Math.abs(y - riverY(x) - (x > 150 ? (x - 150) * 0.55 : 0));
    if (rd < 4) c = rd < 3 ? (hash(x, y) > 0.9 ? [150, 220, 255] : [70, 150, 230]) : [222, 200, 140];
    put(x, y, c);
  }
  // trees and rocks scattered away from levels and roads
  const nearNode = (x: number, y: number, r: number) => [HOME, ...LEVELS].some((p) => Math.hypot(p.x - x, p.y - y) < r);
  for (let i = 0; i < 260; i++) {
    const x = Math.floor(hash(i, 7) * MW), y = Math.floor(hash(i, 13) * MH);
    if (nearNode(x, y, 14) || Math.abs(y - riverY(x) - (x > 150 ? (x - 150) * 0.55 : 0)) < 7) continue;
    if (hash(i, 3) > 0.25) { // tree
      for (let dy = -4; dy <= 0; dy++) for (let dx = -3; dx <= 3; dx++) if (Math.abs(dx) + Math.abs(dy + 2) <= 3) put(x + dx, y + dy, dy < -2 || dx < 0 ? [38, 110, 44] : [28, 88, 36]);
      put(x, y + 1, [110, 70, 40]); put(x, y + 2, [90, 56, 30]);
    } else { // rock
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, -1], [1, -1]]) put(x + dx, y + dy, dy < 0 ? [176, 176, 186] : [130, 130, 144]);
    }
  }
  // roads between levels you can see (2px wide, with a darker edge)
  for (const [a, b] of ROADS) {
    if (!vis.has(a) || !vis.has(b)) continue;
    const A = node(a), B = node(b), steps = Math.ceil(Math.hypot(B.x - A.x, B.y - A.y));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps, x = Math.round(A.x + (B.x - A.x) * t + Math.sin(t * Math.PI) * 6), y = Math.round(A.y + (B.y - A.y) * t);
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) put(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) === 2 ? [150, 112, 70] : [214, 178, 120]);
    }
  }
  // fog over everything far from what you can see
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    let d = 1e9; for (const id of vis) { const p = node(id); d = Math.min(d, Math.hypot(p.x - x, p.y - y)); }
    const f = Math.min(1, Math.max(0, (d - 34) / 30));
    if (f > 0) { const i = (y * MW + x) * 4, k = (hash(x >> 2, y >> 2) > 0.5 ? 0.06 : 0) + f * 0.82; D[i] += (230 - D[i]) * k; D[i + 1] += (232 - D[i + 1]) * k; D[i + 2] += (240 - D[i + 2]) * k; }
  }
  g.putImageData(img, 0, 0);
  // level dots: green = beaten (or home), blue = not conquered yet
  for (const id of vis) {
    const p = node(id), done = isWon(won, id);
    const fill = done ? '#3fc83a' : '#3a8dff', dark = done ? '#1d6e1a' : '#1b3a8f';
    // a round pixel dot: dark outline, coloured fill, darker bottom, little shine
    for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) {
      const d = Math.hypot(dx + 0.5, dy + 0.5);
      if (d > 7) continue;
      g.fillStyle = d > 5.8 ? '#1a1030' : dy > 2 && d > 3.2 ? dark : fill;
      g.fillRect(p.x + dx, p.y + dy, 1, 1);
    }
    g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(p.x - 3, p.y - 4, 2, 2); g.fillRect(p.x - 4, p.y - 2, 1, 1);
  }
}

// ---------------- the overlay ----------------
let open: HTMLElement | null = null;
let stopBattle: (() => void) | null = null;

export function openRpg(ctx: RpgCtx) {
  if (open) return;
  const ov = el('div', 'rpg');
  open = ov;
  document.getElementById('ui')!.append(ov);
  const close = () => { stopBattle?.(); ov.remove(); open = null; window.removeEventListener('resize', fit); ctx.onClose(); };
  let fit = () => {};
  showMap();

  function shell(cls: string) {
    stopBattle?.();
    ov.innerHTML = '';
    const x = el('button', 'hb rpg-x', ICONS.close); x.onclick = () => { ctx.audio.play('close'); close(); };
    const page = el('div', 'rpg-page ' + cls);
    ov.append(page, x);
    return page;
  }

  // ---- map ----
  function showMap(focus = 0) {
    const page = shell('rpg-map');
    const won = loadWon();
    const world = el('div', 'rpg-world');
    const cv = el('canvas'); drawMap(cv, won); world.append(cv);
    const vis = visible(won);
    for (const id of vis) {
      const p = node(id);
      const b = el('button', 'rpg-node' + (isWon(won, id) ? ' won' : ' open'), `<span>${id === 0 ? 'Home' : 'Lv ' + id}</span>`);
      b.style.left = `${(p.x / MW) * 100}%`; b.style.top = `${(p.y / MH) * 100}%`;
      b.dataset.id = String(id);
      world.append(b);
    }
    const hint = el('div', 'rpg-hint', 'Swipe to look around · Pinch to zoom · Tap a blue level to fight');
    page.append(world, hint);

    // swipe to pan, pinch (or mouse wheel) to zoom; never past the map's edges.
    // Fully zoomed out shows the whole map. A quick tap on a dot opens that level.
    let s = 1, px = 0, py = 0, sMin = 1, sMax = 8;
    const apply = () => {
      const W = page.clientWidth, H = page.clientHeight;
      s = Math.min(sMax, Math.max(sMin, s));
      world.style.width = `${MW * s}px`; world.style.height = `${MH * s}px`;
      px = Math.min(0, Math.max(W - MW * s, px)); py = Math.min(0, Math.max(H - MH * s, py));
      if (MW * s < W) px = (W - MW * s) / 2; if (MH * s < H) py = (H - MH * s) / 2;
      world.style.transform = `translate(${px}px, ${py}px)`;
    };
    const zoomAt = (k: number, cx: number, cy: number) => {
      const r = page.getBoundingClientRect(), x = cx - r.left, y = cy - r.top;
      const ns = Math.min(sMax, Math.max(sMin, s * k)); const f = ns / s;
      px = x - (x - px) * f; py = y - (y - py) * f; s = ns; apply();
    };
    fit = () => {
      const H = page.clientHeight, W = page.clientWidth;
      sMin = Math.min(W / MW, H / MH); sMax = Math.max(W / MW, H / MH) * 4;
      s = Math.max(H / 110, W / MW, 2);
      const f = node(focus);
      px = W / 2 - f.x * s; py = H / 2 - f.y * s; apply();
    };
    window.addEventListener('resize', fit); fit();
    page.onwheel = (e) => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); };
    const pts = new Map<number, { x: number; y: number }>();
    let pinch = 0;
    let drag: { id: number; x: number; y: number; moved: number } | null = null;
    page.onpointerdown = (e) => {
      page.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); if (drag) drag.moved = 99; }
      else drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
    };
    page.onpointermove = (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size >= 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch > 0) zoomAt(d / pinch, (a.x + b.x) / 2, (a.y + b.y) / 2);
        pinch = d; return;
      }
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      drag.moved += Math.abs(dx) + Math.abs(dy); px += dx; py += dy; apply();
    };
    page.onpointercancel = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; drag = null; };
    page.onpointerup = (e) => {
      pts.delete(e.pointerId); if (pts.size < 2) pinch = 0;
      if (!drag || e.pointerId !== drag.id) return;
      const tap = drag.moved < 10; drag = null;
      if (!tap) return;
      // nearest dot within reach of the finger (dots are small, so be generous)
      let hit: HTMLElement | undefined, best = Infinity;
      for (const n of world.querySelectorAll<HTMLElement>('.rpg-node')) {
        const r = n.getBoundingClientRect(), d = Math.hypot(r.left + r.width / 2 - e.clientX, r.top + r.height / 2 - e.clientY);
        if (d < Math.max(36, r.width) && d < best) { best = d; hit = n; }
      }
      if (hit) { const id = Number(hit.dataset.id); if (id > 0) { ctx.audio.play('click'); showLevel(LEVELS[id - 1]); } else ctx.audio.play('pop'); }
    };
  }

  // ---- level info ----
  function showLevel(l: Level) {
    const won = loadWon().includes(l.id);
    const back = el('div', 'rpg-sheet-back');
    const sheet = el('div', 'rpg-sheet');
    const foes = l.enemies.map(([t, k]) => fighter(UNIT_BY_ID.get(t)!, k, 'foe'));
    sheet.innerHTML = `<h2>Level ${l.id} · ${l.name}</h2>
      <div class="rpg-foes">${foes.map((f) => `<div class="rpg-mini"><img alt="" src="${f.img}"><b>${f.u.name}</b><small>❤ ${f.max} · ⚔ ${f.atk}</small></div>`).join('')}</div>
      <p>${won ? 'Beaten! Fight again for' : 'Win to get'} <span class="mini-coin"></span>${won ? Math.ceil(l.reward / 4) : l.reward}</p>`;
    const team = myTeam();
    const go = el('button', 'hb pill-btn', 'Fight!');
    const cancel = el('button', 'hb rpg-ghost', 'Back');
    if (!team.length) { go.disabled = true; sheet.append(el('p', 'rpg-warn', 'Your team is empty. Add units in Bag → Team.')); }
    go.onclick = () => { ctx.audio.play('join'); battle(l); };
    cancel.onclick = () => { ctx.audio.play('close'); back.remove(); };
    back.onclick = (e) => { if (e.target === back) back.remove(); };
    const row = el('div', 'rpg-row'); row.append(cancel, go); sheet.append(row);
    back.append(sheet); ov.append(back);
  }

  function myTeam(): UnitDef[] {
    return ctx.inv.team.map((uid) => ctx.inv.units.find((u) => u.uid === uid)).filter(Boolean).map((u) => UNIT_BY_ID.get(u!.type)!).filter(Boolean);
  }

  // ---- battle ----
  interface Fighter { u: UnitDef; side: 'me' | 'foe'; max: number; hp: number; atk: number; used: boolean; img: string; card?: HTMLElement; u3?: Unit3D; }
  function fighter(u: UnitDef, k: number, side: 'me' | 'foe'): Fighter {
    const max = Math.max(1, Math.round(u.hp * k)), atk = Math.max(1, Math.round(u.atk * k));
    return { u, side, max, hp: max, atk, used: false, img: thumbs.skin(encodeSkin(u.make()), u.acc, 320) };
  }

  function battle(l: Level) {
    const page = shell('rpg-battle');
    const mine = myTeam().map((u) => fighter(u, 1, 'me'));
    const foes = l.enemies.map(([t, k]) => fighter(UNIT_BY_ID.get(t)!, k, 'foe'));
    const view = el('div', 'rpg-3d');
    const tags = el('div', 'rpg-tags');
    const banner = el('div', 'rpg-banner');
    page.append(view, tags, el('div', 'rpg-title', `Level ${l.id} · ${l.name}`), banner);
    const stage = new BattleStage(view, THEMES[l.id - 1]);
    stopBattle = () => { stage.dispose(); stopBattle = null; };
    let turn: 'me' | 'foe' | 'over' = 'me';
    let picked: Fighter | null = null;
    let busy = false;

    const place = (list: Fighter[], side: -1 | 1) => list.forEach((f, i) => {
      f.u3 = stage.addUnit(f.u.make(), f.u.acc, side, i, list.length);
      const tag = el('button', 'rpg-tag ' + f.side, '<div class="rpg-hp"><i></i></div>');
      tag.onclick = () => tap(f);
      f.card = tag; tags.append(tag);
    });
    place(mine, -1); place(foes, 1);
    // name + health tags float above each unit
    stage.onFrame = () => {
      for (const f of [...mine, ...foes]) {
        const p = stage.screen(f.u3!);
        f.card!.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
        f.card!.style.zIndex = String(100 + Math.round(f.u3!.home.z * 10)); // nearer units' tags on top
      }
    };
    // tap a unit in the 3D view
    let down = { x: 0, y: 0 };
    view.onpointerdown = (e) => { down = { x: e.clientX, y: e.clientY }; };
    view.onpointerup = (e) => {
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12) return;
      const u = stage.pick(e.clientX, e.clientY);
      const f = [...mine, ...foes].find((x) => x.u3 === u);
      if (f) tap(f);
    };

    const RING = { ready: '#ffd84a', picked: '#ffffff', used: '#6a6a7a', target: '#ff4d5e', idle: '#ff4d5e' };
    function paint() {
      for (const f of [...mine, ...foes]) {
        const c = f.card!;
        ($('i', c) as HTMLElement).style.width = `${(f.hp / f.max) * 100}%`;
        const ready = turn === 'me' && f.side === 'me' && f.hp > 0 && !f.used && !busy;
        c.classList.toggle('dead', f.hp <= 0);
        c.classList.toggle('ready', ready);
        c.classList.toggle('used', f.side === 'me' && f.used && f.hp > 0);
        c.classList.toggle('picked', f === picked);
        const ring = f.u3!.ring, m = ring.material as THREE.MeshBasicMaterial;
        m.color.set(f === picked ? RING.picked : f.side === 'foe' ? RING.target : ready ? RING.ready : RING.used);
        ring.visible = f.hp > 0 && (f.side === 'foe' ? turn === 'me' : true);
      }
      banner.className = 'rpg-banner ' + turn;
      banner.textContent = turn === 'me' ? (picked ? `${picked.u.name}: tap an enemy to hit!` : 'Your turn · tap a teammate, then an enemy') : turn === 'foe' ? 'Enemy turn…' : '';
    }
    paint();

    const alive = (list: Fighter[]) => list.filter((f) => f.hp > 0);
    function tap(f: Fighter) {
      if (turn !== 'me' || busy || f.hp <= 0) return;
      if (f.side === 'me') { if (!f.used) { picked = picked === f ? null : f; ctx.audio.play('click'); paint(); } return; }
      const who = picked ?? alive(mine).find((m) => !m.used);
      if (!who) return;
      picked = null; who.used = true; busy = true; paint();
      hit(who, f, () => {
        busy = false;
        if (!alive(foes).length) return end(true);
        if (alive(mine).every((m) => m.used)) { turn = 'foe'; paint(); setTimeout(enemyTurn, 500); } else paint();
      });
    }

    function hit(a: Fighter, t: Fighter, then: () => void) {
      stage.attack(a.u3!, t.u3!, () => {
        t.hp = Math.max(0, t.hp - a.atk);
        ctx.audio.play('land');
        const p = stage.screen(t.u3!, 1.8);
        const pop = el('div', 'rpg-dmg', `-${a.atk}`); pop.style.left = `${p.x}px`; pop.style.top = `${p.y}px`;
        tags.append(pop); setTimeout(() => pop.remove(), 1000);
        if (t.hp <= 0) stage.die(t.u3!);
        paint();
      }, then);
    }

    function enemyTurn() {
      const queue = alive(foes);
      const step = () => {
        if (turn === 'over') return;
        const f = queue.shift();
        if (!f) { turn = 'me'; for (const m of mine) m.used = false; paint(); return; }
        if (f.hp <= 0) return step();
        const targets = alive(mine);
        hit(f, targets[Math.floor(Math.random() * targets.length)], () => { // enemies pick who to hit at random
          if (!alive(mine).length) return end(false);
          setTimeout(step, 250);
        });
      };
      step();
    }

    function end(win: boolean) {
      turn = 'over'; paint();
      const won = loadWon(); const first = win && !won.includes(l.id);
      const coins = win ? (first ? l.reward : Math.ceil(l.reward / 4)) : 0;
      if (win) { ctx.inv.earn(coins); if (first) saveWon([...won, l.id]); }
      setTimeout(() => {
        ctx.audio.play(win ? 'coin' : 'error');
        const back = el('div', 'rpg-sheet-back');
        const sheet = el('div', 'rpg-sheet rpg-result ' + (win ? 'win' : 'lose'));
        sheet.innerHTML = win
          ? `<h2>Victory!</h2><p class="rpg-reward"><span class="mini-coin"></span>+${coins} coins</p>${first ? '<p>New levels revealed on the map!</p>' : ''}`
          : `<h2>Defeated</h2><p>Your team was knocked out. Try again!</p>`;
        const row = el('div', 'rpg-row');
        const map = el('button', 'hb ' + (win ? 'pill-btn' : 'rpg-ghost'), 'Map');
        map.onclick = () => { ctx.audio.play('click'); showMap(l.id); };
        row.append(map);
        if (!win) { const again = el('button', 'hb pill-btn', 'Try again'); again.onclick = () => { ctx.audio.play('join'); battle(l); }; row.append(again); }
        sheet.append(row); back.append(sheet); ov.append(back);
      }, 700);
    }
  }
}

export const rpgOpen = () => !!open;
