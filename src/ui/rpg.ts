// RPG mode: a 2D pixel map of levels (you only see the levels next to ones you've beaten)
// and turn-based battles between your team and the enemy's team.
import { Inventory } from '../inventory';
import { UNIT_BY_ID, UnitDef } from '../units';
import { encodeSkin } from '../skin';
import { thumbs } from '../thumbs';
import type { Audio } from '../audio';
import { ICONS } from './icons';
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

export function openRpg(ctx: RpgCtx) {
  if (open) return;
  const ov = el('div', 'rpg');
  open = ov;
  document.getElementById('ui')!.append(ov);
  const close = () => { ov.remove(); open = null; window.removeEventListener('resize', fit); ctx.onClose(); };
  let fit = () => {};
  showMap();

  function shell(cls: string) {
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
    const hint = el('div', 'rpg-hint', 'Swipe to look around · Tap a blue level to fight');
    page.append(world, hint);

    // pan by swiping; a quick tap on a dot opens that level
    let s = 1, px = 0, py = 0;
    const clamp = () => {
      const W = page.clientWidth, H = page.clientHeight;
      px = Math.min(0, Math.max(W - MW * s, px)); py = Math.min(0, Math.max(H - MH * s, py));
      if (MW * s < W) px = (W - MW * s) / 2; if (MH * s < H) py = (H - MH * s) / 2;
      world.style.transform = `translate(${px}px, ${py}px)`;
    };
    fit = () => {
      const H = page.clientHeight, W = page.clientWidth;
      s = Math.max(H / 110, W / MW, 2);
      world.style.width = `${MW * s}px`; world.style.height = `${MH * s}px`;
      const f = node(focus);
      px = W / 2 - f.x * s; py = H / 2 - f.y * s; clamp();
    };
    window.addEventListener('resize', fit); fit();
    let drag: { id: number; x: number; y: number; moved: number } | null = null;
    page.onpointerdown = (e) => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 }; page.setPointerCapture(e.pointerId); };
    page.onpointermove = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      drag.moved += Math.abs(dx) + Math.abs(dy); px += dx; py += dy; clamp();
    };
    page.onpointerup = (e) => {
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
  interface Fighter { u: UnitDef; side: 'me' | 'foe'; max: number; hp: number; atk: number; used: boolean; img: string; card?: HTMLElement; }
  function fighter(u: UnitDef, k: number, side: 'me' | 'foe'): Fighter {
    const max = Math.max(1, Math.round(u.hp * k)), atk = Math.max(1, Math.round(u.atk * k));
    return { u, side, max, hp: max, atk, used: false, img: thumbs.skin(encodeSkin(u.make()), u.acc, 320) };
  }

  function battle(l: Level) {
    const page = shell('rpg-battle');
    const mine = myTeam().map((u) => fighter(u, 1, 'me'));
    const foes = l.enemies.map(([t, k]) => fighter(UNIT_BY_ID.get(t)!, k, 'foe'));
    const banner = el('div', 'rpg-banner');
    const field = el('div', 'rpg-field');
    const left = el('div', 'rpg-side me'), right = el('div', 'rpg-side foe');
    const vs = el('div', 'rpg-vs', 'VS');
    field.append(left, vs, right);
    page.append(el('div', 'rpg-title', `Level ${l.id} · ${l.name}`), banner, field);
    let turn: 'me' | 'foe' | 'over' = 'me';
    let picked: Fighter | null = null;

    const make = (f: Fighter, side: HTMLElement) => {
      const c = el('button', 'rpg-card');
      c.innerHTML = `<img alt="" src="${f.img}"><b>${f.u.name}</b><div class="rpg-hp"><i></i><span></span></div><small>⚔ ${f.atk}</small>`;
      f.card = c; side.append(c);
      c.onclick = () => tap(f);
    };
    mine.forEach((f) => make(f, left)); foes.forEach((f) => make(f, right));
    // fewer units = bigger cards (up to 3 per row, 2 rows)
    for (const [side, n] of [[left, mine.length], [right, foes.length]] as const) {
      const cols = Math.min(3, n), rows = Math.ceil(n / 3);
      side.style.gridTemplateColumns = `repeat(${cols}, auto)`;
      side.style.setProperty('--cw', `min(${rows > 1 ? 23 : 40}vh, ${rows > 1 ? 13 : 15}vw, calc((44vw - 70px) / ${cols}), 200px)`);
    }

    function paint() {
      for (const f of [...mine, ...foes]) {
        const c = f.card!;
        ($('i', c) as HTMLElement).style.width = `${(f.hp / f.max) * 100}%`;
        $('span', c).textContent = `${f.hp}/${f.max}`;
        c.classList.toggle('dead', f.hp <= 0);
        c.classList.toggle('ready', turn === 'me' && f.side === 'me' && f.hp > 0 && !f.used);
        c.classList.toggle('used', f.side === 'me' && f.used && f.hp > 0);
        c.classList.toggle('picked', f === picked);
        c.classList.toggle('target', turn === 'me' && f.side === 'foe' && f.hp > 0);
      }
      banner.className = 'rpg-banner ' + turn;
      banner.textContent = turn === 'me' ? (picked ? `${picked.u.name}: tap an enemy to hit!` : 'Your turn · tap a teammate, then an enemy') : turn === 'foe' ? 'Enemy turn…' : '';
    }
    paint();

    const alive = (list: Fighter[]) => list.filter((f) => f.hp > 0);
    function tap(f: Fighter) {
      if (turn !== 'me' || f.hp <= 0) return;
      if (f.side === 'me') { if (!f.used) { picked = picked === f ? null : f; ctx.audio.play('click'); paint(); } return; }
      const who = picked ?? alive(mine).find((m) => !m.used);
      if (!who) return;
      picked = null;
      hit(who, f);
      who.used = true;
      if (!alive(foes).length) return end(true);
      if (alive(mine).every((m) => m.used)) { turn = 'foe'; paint(); setTimeout(enemyTurn, 700); } else paint();
    }

    function hit(a: Fighter, t: Fighter) {
      t.hp = Math.max(0, t.hp - a.atk);
      ctx.audio.play('land');
      const ac = a.card!, tc = t.card!;
      ac.classList.remove('lunge-r', 'lunge-l'); void ac.offsetWidth; ac.classList.add(a.side === 'me' ? 'lunge-r' : 'lunge-l');
      tc.classList.remove('hurt'); void tc.offsetWidth; tc.classList.add('hurt');
      const pop = el('div', 'rpg-dmg', `-${a.atk}`); tc.append(pop); setTimeout(() => pop.remove(), 900);
      paint();
    }

    function enemyTurn() {
      const queue = alive(foes);
      const step = () => {
        if (turn === 'over') return;
        const f = queue.shift();
        if (!f) { turn = 'me'; for (const m of mine) m.used = false; paint(); return; }
        if (f.hp > 0) {
          const targets = alive(mine);
          hit(f, targets[Math.floor(Math.random() * targets.length)]); // enemies pick who to hit at random
          if (!alive(mine).length) return end(false);
        }
        setTimeout(step, 650);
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
