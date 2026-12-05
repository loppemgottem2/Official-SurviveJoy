// The RPG world map: 30 levels in 8 areas joined by branching roads, drawn as pixel art.
// Areas further from Home are harder, and each area's enemies fit the place.
import type { Theme } from './battle3d';

export const MW = 400, MH = 225; // map size in map pixels

type AreaId = 'meadow' | 'farm' | 'forest' | 'hills' | 'church' | 'beach' | 'cemetery' | 'castle';
interface Area { id: AreaId; name: string; cx: number; cy: number; theme: Theme; pool: string[]; boss?: string; }
const AREAS: Record<AreaId, Area> = {
  meadow: { id: 'meadow', name: 'Meadow', cx: 70, cy: 190, theme: 'meadow', pool: ['peasant', 'farmer'] },
  farm: { id: 'farm', name: 'Farmland', cx: 165, cy: 198, theme: 'farm', pool: ['farmer', 'peasant'], boss: 'guard' },
  forest: { id: 'forest', name: 'Wolf Forest', cx: 55, cy: 90, theme: 'forest', pool: ['werewolf', 'archer', 'peasant'] },
  hills: { id: 'hills', name: 'Goblin Hills', cx: 165, cy: 125, theme: 'goblin', pool: ['goblin', 'goblin', 'archer'] },
  church: { id: 'church', name: 'Old Church', cx: 150, cy: 45, theme: 'church', pool: ['apprentice', 'wizard', 'apprentice'], boss: 'angel' },
  beach: { id: 'beach', name: 'Shipwreck Beach', cx: 280, cy: 192, theme: 'beach', pool: ['skeleton', 'goblin', 'zombie'] },
  cemetery: { id: 'cemetery', name: 'Dark Cemetery', cx: 315, cy: 50, theme: 'woods', pool: ['zombie', 'skeleton', 'werewolf'], boss: 'wizard' },
  castle: { id: 'castle', name: 'Royal Castle', cx: 352, cy: 128, theme: 'castle', pool: ['guard', 'knight', 'archer'], boss: 'king' },
};

export interface MapNode { id: number; x: number; y: number; }
export interface Level extends MapNode { name: string; area: AreaId; theme: Theme; enemies: [string, number][]; reward: number; }
export const HOME: MapNode = { id: 0, x: 24, y: 204 };

// [x, y, area, name]
const SPOTS: [number, number, AreaId, string][] = [
  [52, 188, 'meadow', 'Daisy Field'], [84, 207, 'meadow', 'Windy Hill'], [72, 160, 'meadow', 'Flower Path'], [108, 183, 'meadow', 'Meadow Gate'],
  [138, 208, 'farm', 'Carrot Patch'], [166, 186, 'farm', 'Hay Barn'], [146, 160, 'farm', 'Old Mill'], [198, 206, 'farm', 'Farm Guard Post'],
  [42, 132, 'forest', 'Forest Edge'], [30, 92, 'forest', 'Mossy Trail'], [76, 108, 'forest', 'Howling Glade'], [60, 54, 'forest', 'Wolf Den'],
  [114, 132, 'hills', 'Rocky Pass'], [152, 116, 'hills', 'Goblin Camp'], [190, 142, 'hills', 'Troll Bridge'], [206, 104, 'hills', 'Goblin Fort'],
  [102, 30, 'church', 'Chapel Road'], [140, 74, 'church', 'Bell Tower'], [182, 46, 'church', 'Old Church'], [222, 70, 'church', 'Holy Garden'],
  [232, 198, 'beach', 'Sandy Shore'], [262, 176, 'beach', 'Palm Cove'], [292, 200, 'beach', 'Shipwreck'], [322, 178, 'beach', 'Pirate Rocks'],
  [256, 38, 'cemetery', 'Graveyard Gate'], [292, 66, 'cemetery', 'Crypt'], [334, 34, 'cemetery', 'Bone Hill'], [368, 64, 'cemetery', 'Haunted Tomb'],
  [326, 134, 'castle', 'Castle Walls'], [372, 146, 'castle', 'Throne Room'],
];

/** Enemies have the same health and damage as your units of the same kind, nudged a little by
 *  level (85% at level 1 up to 115% at level 30). Later levels mostly get harder by having more of them. */
export const LEVELS: Level[] = SPOTS.map(([x, y, area, name], i) => {
  const n = i + 1, a = AREAS[area];
  const count = n <= 4 ? 1 : n <= 9 ? 2 : n <= 15 ? 3 : n <= 21 ? 4 : n <= 26 ? 5 : 6;
  const k = +(0.85 + (0.3 * (n - 1)) / 29).toFixed(3);
  const enemies: [string, number][] = [];
  for (let j = 0; j < count; j++) enemies.push([a.pool[(n - 1 + j) % a.pool.length], k]);
  // the last level of an area has its boss
  const lastOfArea = !SPOTS[i + 1] || SPOTS[i + 1][2] !== area;
  if (lastOfArea && a.boss) enemies[0] = [a.boss, k];
  return { id: n, x, y, name, area, theme: n === 15 ? 'bridge' : a.theme, enemies, reward: 20 + n * 5 };
});

export const ROADS: [number, number][] = [
  [0, 1], [1, 2], [1, 3], [2, 4], [3, 4], [3, 9], [4, 5], [4, 13],
  [5, 6], [6, 7], [6, 8], [7, 13], [7, 14],
  [9, 10], [9, 11], [10, 12], [11, 12], [11, 13], [12, 17],
  [13, 14], [14, 15], [14, 16], [15, 16], [15, 22], [16, 18], [16, 20],
  [17, 18], [18, 19], [19, 20], [19, 25],
  [8, 21], [21, 22], [22, 23], [23, 24],
  [20, 25], [25, 26], [26, 27], [27, 28],
  [24, 29], [26, 29], [28, 30], [29, 30],
];

export const node = (id: number): MapNode => (id === 0 ? HOME : LEVELS[id - 1]);
export const areaName = (l: Level) => AREAS[l.area].name;
const neighbours = (id: number) => ROADS.filter((r) => r.includes(id)).map((r) => (r[0] === id ? r[1] : r[0]));
/** Level dots you can see: Home, beaten levels, and the levels right next to them. */
export function visible(won: number[]) {
  const v = new Set<number>([0]);
  for (const id of [0, ...won]) for (const n of neighbours(id)) v.add(n);
  return v;
}
export const isWon = (won: number[], id: number) => id === 0 || won.includes(id);

// ---------------- drawing ----------------
const hash = (x: number, y: number) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(x: number, y: number, s: number) {
  const fx = x / s, fy = y / s, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
  const a = hash(x0, y0), b = hash(x0 + 1, y0), c = hash(x0, y0 + 1), d = hash(x0 + 1, y0 + 1);
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

/** Which area a map pixel belongs to (nearest area centre, with wobbly borders). */
function areaAt(x: number, y: number): AreaId {
  let best: AreaId = 'meadow', bd = Infinity;
  const wx = x + (noise(x, y, 18) - 0.5) * 34, wy = y + (noise(x + 99, y, 18) - 0.5) * 34;
  for (const a of Object.values(AREAS)) { const d = Math.hypot(a.cx - wx, (a.cy - wy) * 1.15); if (d < bd) { bd = d; best = a.id; } }
  return best;
}
const GROUND: Record<AreaId, [RGB, RGB, RGB]> = {
  meadow: [hex('#68ba4a'), hex('#5cae42'), hex('#76c656')],
  farm: [hex('#7cbf4a'), hex('#70b242'), hex('#88c858')],
  forest: [hex('#3f8a36'), hex('#357a2e'), hex('#4a963e')],
  hills: [hex('#a8b456'), hex('#98a44c'), hex('#b4c062')],
  church: [hex('#7ccc68'), hex('#70c05c'), hex('#8ad674')],
  beach: [hex('#ecd79a'), hex('#e2cb8a'), hex('#f2e0aa')],
  cemetery: [hex('#4a4a5e'), hex('#3e3e52'), hex('#56566c')],
  castle: [hex('#8c9a70'), hex('#808e66'), hex('#98a67a')],
};

export function drawMap(cv: HTMLCanvasElement, won: number[]) {
  cv.width = MW; cv.height = MH;
  const g = cv.getContext('2d')!;
  const img = g.createImageData(MW, MH); const D = img.data;
  const put = (x: number, y: number, c: RGB) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= MW || y >= MH) return; const i = (y * MW + x) * 4; D[i] = c[0]; D[i + 1] = c[1]; D[i + 2] = c[2]; D[i + 3] = 255; };
  const rect = (x: number, y: number, w: number, h: number, c: RGB) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y + j, c); };
  const area = new Array<AreaId>(MW * MH);
  const busy = new Uint8Array(MW * MH); // roads, water, buildings: keep trees off them
  const mark = (x: number, y: number, r: number) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = Math.round(x + i), Y = Math.round(y + j); if (X >= 0 && Y >= 0 && X < MW && Y < MH) busy[Y * MW + X] = 1; } };

  // ground per area
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const a = areaAt(x, y); area[y * MW + x] = a;
    const n = noise(x, y, 9) * 0.7 + noise(x, y, 3) * 0.3, c = GROUND[a];
    let col = n > 0.6 ? c[1] : n < 0.36 ? c[2] : c[0];
    if (hash(x, y) > 0.94) col = [col[0] - 12, col[1] - 14, col[2] - 10];
    put(x, y, col);
  }
  // sea along the bottom-right corner, with wet sand and foam
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const shore = 214 - Math.max(0, x - 220) * 0.12 + Math.sin(x / 7) * 1.5;
    if (x > 210 && y > shore) { const d = y - shore; put(x, y, d < 1.5 ? hex('#ffffff') : d < 5 ? hex('#5cc6f0') : hex('#2f8fd8')); busy[y * MW + x] = 1; }
  }
  // river: from the top between forest and church, down past the goblin hills, ending in the sea
  const riverX = (y: number) => 92 + y * 0.55 + Math.sin(y / 14) * 9;
  for (let y = 0; y < 214; y++) {
    const cx = riverX(y);
    for (let dx = -4; dx <= 4; dx++) { const X = cx + dx; put(X, y, Math.abs(dx) > 3 ? hex('#d8c48a') : hash(Math.round(X), y) > 0.9 ? hex('#a8e4ff') : hex('#3a8de0')); mark(X, y, 0); }
  }
  // farm fields
  for (const [fx, fy, w, h] of [[150, 192, 26, 12], [178, 168, 22, 14], [120, 172, 16, 10]]) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { put(fx + i, fy + j, j % 3 === 0 ? hex('#8a5a30') : hex('#c8a44a')); mark(fx + i, fy + j, 0); }

  // roads (all of them), with planks where they cross water
  for (const [a, b] of ROADS) {
    const A = node(a), B = node(b), steps = Math.ceil(Math.hypot(B.x - A.x, B.y - A.y) * 1.5);
    const bend = (hash(a, b) - 0.5) * 10;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps, x = A.x + (B.x - A.x) * t + Math.sin(t * Math.PI) * bend, y = A.y + (B.y - A.y) * t - Math.sin(t * Math.PI) * bend * 0.4;
      const onWater = Math.abs(x - riverX(y)) < 4.5;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const edge = Math.max(Math.abs(dx), Math.abs(dy)) === 1 && (dx + dy) % 2 !== 0;
        put(x + dx, y + dy, onWater ? (edge ? hex('#6a4020') : hex('#b07a44')) : edge ? hex('#a87e50') : hex('#d6b278'));
      }
      mark(x, y, 2);
    }
  }
  for (const id of [0, ...LEVELS.map((l) => l.id)]) { const p = node(id); mark(p.x, p.y, 9); }

  // buildings
  const church = (x: number, y: number) => { // white church with a red roof, a steeple and a cross
    rect(x, y + 10, 22, 14, hex('#efe6d6')); rect(x, y + 23, 22, 1, hex('#b8ac98'));
    for (let i = 0; i < 6; i++) rect(x - 1 + i, y + 10 - i, 24 - i * 2, 1, hex('#b8323e'));
    rect(x + 8, y - 4, 6, 10, hex('#efe6d6')); rect(x + 7, y - 6, 8, 2, hex('#b8323e')); rect(x + 10, y - 12, 2, 6, hex('#ffd84a')); rect(x + 8, y - 10, 6, 2, hex('#ffd84a'));
    rect(x + 9, y + 16, 4, 8, hex('#6a4020')); rect(x + 3, y + 13, 3, 4, hex('#6ab8ff')); rect(x + 16, y + 13, 3, 4, hex('#ff8ac8'));
    for (let j = -14; j < 26; j++) for (let i = -3; i < 26; i++) mark(x + i, y + j, 0);
  };
  const castle = (x: number, y: number) => { // grey walls, battlements, two towers with blue roofs and flags, a gate
    rect(x, y + 8, 40, 20, hex('#9a9aaa')); for (let i = 0; i < 40; i += 4) rect(x + i, y + 6, 2, 2, hex('#9a9aaa'));
    for (let j = 0; j < 20; j += 4) for (let i = 0; i < 40; i += 6) rect(x + i + ((j / 4) % 2) * 3, y + 9 + j, 4, 1, hex('#848494'));
    for (const tx of [x - 4, x + 34]) { rect(tx, y, 10, 28, hex('#b0b0c0')); for (let i = 0; i < 6; i++) rect(tx - 1 + i, y - i, 12 - i * 2, 1, hex('#3a5ad8')); rect(tx + 4, y - 11, 1, 6, hex('#3a2a20')); rect(tx + 5, y - 11, 4, 3, hex('#ff4a5a')); rect(tx + 3, y + 10, 3, 4, hex('#2a2a3a')); }
    rect(x + 15, y + 16, 10, 12, hex('#4a3020')); rect(x + 16, y + 17, 8, 11, hex('#6a4a30')); for (let i = 0; i < 8; i += 2) rect(x + 16 + i, y + 17, 1, 11, hex('#3a2418'));
    for (let j = -12; j < 30; j++) for (let i = -6; i < 46; i++) mark(x + i, y + j, 0);
  };
  const barn = (x: number, y: number) => { rect(x, y + 5, 14, 10, hex('#c8323e')); for (let i = 0; i < 5; i++) rect(x - 1 + i, y + 5 - i, 16 - i * 2, 1, hex('#5a5a6e')); rect(x + 4, y + 9, 6, 6, hex('#ffffff')); rect(x + 5, y + 10, 4, 5, hex('#8a1f2a')); for (let j = -2; j < 16; j++) for (let i = -2; i < 16; i++) mark(x + i, y + j, 0); };
  const tent = (x: number, y: number, c: RGB) => { for (let i = 0; i < 6; i++) rect(x - i, y + i, i * 2 + 1, 1, c); rect(x, y + 3, 1, 3, hex('#2a1a10')); mark(x, y + 3, 4); };
  const grave = (x: number, y: number) => { rect(x, y, 3, 4, hex('#a0a0b4')); rect(x + 1, y - 1, 1, 1, hex('#a0a0b4')); rect(x, y + 4, 3, 1, hex('#2a2a3a')); mark(x + 1, y + 2, 2); };
  const boat = (x: number, y: number) => { rect(x, y, 16, 3, hex('#7a4a26')); rect(x + 2, y + 3, 12, 2, hex('#5a3418')); rect(x + 7, y - 10, 1, 10, hex('#5a3418')); rect(x + 8, y - 9, 6, 6, hex('#efe6d6')); };
  church(170, 14); castle(352, 98); barn(186, 150); barn(120, 152);
  boat(300, 210); boat(360, 206);
  for (const [x, y] of [[150, 118], [164, 132], [138, 110], [196, 122]] as const) tent(x, y, hash(x, y) > 0.5 ? hex('#5e7a30') : hex('#8a5a2a'));
  for (let i = 0; i < 46; i++) { const x = 250 + hash(i, 1) * 140, y = 14 + hash(i, 2) * 74; if (area[Math.round(y) * MW + Math.round(x)] === 'cemetery' && !busy[Math.round(y) * MW + Math.round(x)]) grave(x, y); }

  // scenery that fits each area: trees, pines, dead trees, palms, rocks, flowers
  for (let i = 0; i < 1400; i++) {
    const x = Math.floor(hash(i, 7) * MW), y = Math.floor(hash(i, 13) * MH);
    if (busy[y * MW + x]) continue;
    const a = area[y * MW + x], r = hash(i, 3);
    if (a === 'forest' || (a === 'meadow' && r > 0.85) || (a === 'church' && r > 0.8) || (a === 'castle' && r > 0.85)) {
      if (a === 'forest' && r > 0.5) { for (let j = 0; j < 6; j++) rect(x - Math.floor(j / 2), y - 6 + j, Math.floor(j / 2) * 2 + 1, 1, j % 2 ? hex('#1f5a24') : hex('#2a6e2c')); put(x, y, hex('#5a3418')); }
      else { for (let dy = -4; dy <= 0; dy++) for (let dx = -3; dx <= 3; dx++) if (Math.abs(dx) + Math.abs(dy + 2) <= 3) put(x + dx, y + dy, dy < -2 || dx < 0 ? hex('#3a9a3a') : hex('#2a7a2e')); put(x, y + 1, hex('#7a4a26')); }
      mark(x, y, 3);
    } else if (a === 'cemetery' && r > 0.6) {
      rect(x, y - 6, 1, 7, hex('#3a2e2a')); put(x + 1, y - 4, hex('#3a2e2a')); put(x + 2, y - 5, hex('#3a2e2a')); put(x - 1, y - 3, hex('#3a2e2a')); put(x - 2, y - 4, hex('#3a2e2a')); mark(x, y, 2);
    } else if (a === 'beach' && r > 0.7) {
      rect(x, y - 6, 1, 7, hex('#9a6a3a')); for (const [dx, dy] of [[-3, -7], [-2, -7], [-1, -7], [1, -7], [2, -7], [3, -7], [-3, -6], [3, -6], [0, -8], [-4, -5], [4, -5]]) put(x + dx, y + dy, hex('#2fa040')); mark(x, y, 3);
    } else if (a === 'hills' && r > 0.55) {
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, -1], [1, -1]]) put(x + dx, y + dy, dy < 0 ? hex('#b8b8c4') : hex('#8a8a9a')); mark(x, y, 2);
    } else if ((a === 'meadow' || a === 'church' || a === 'farm') && r > 0.4) {
      put(x, y, [hex('#ff6fb5'), hex('#ffd84a'), hex('#ffffff'), hex('#b98cff')][i % 4]);
    }
  }
  g.putImageData(img, 0, 0);

  // level dots: green = beaten (or Home), blue = not beaten yet; dots further away stay hidden
  for (const id of visible(won)) {
    const p = node(id), done = isWon(won, id);
    const fill = done ? '#3fc83a' : '#3a8dff', dark = done ? '#1d6e1a' : '#1b3a8f';
    for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
      const d = Math.hypot(dx + 0.5, dy + 0.5);
      if (d > 6) continue;
      g.fillStyle = d > 4.8 ? '#1a1030' : dy > 1 && d > 2.6 ? dark : fill;
      g.fillRect(p.x + dx, p.y + dy, 1, 1);
    }
    g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(p.x - 3, p.y - 3, 2, 2);
  }
}
