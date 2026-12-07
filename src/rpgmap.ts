// The RPG world map: 90 levels in 8 areas joined by branching paths, drawn as pixel art.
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

// [x, y, area, name]: the hand-placed spots (kept), the generator adds more around them
const HAND: [number, number, AreaId, string][] = [
  [52, 188, 'meadow', 'Daisy Field'], [84, 207, 'meadow', 'Windy Hill'], [72, 160, 'meadow', 'Flower Path'], [108, 183, 'meadow', 'Meadow Gate'],
  [138, 208, 'farm', 'Carrot Patch'], [166, 186, 'farm', 'Hay Barn'], [146, 160, 'farm', 'Old Mill'], [198, 206, 'farm', 'Farm Guard Post'],
  [42, 132, 'forest', 'Forest Edge'], [30, 92, 'forest', 'Mossy Trail'], [76, 108, 'forest', 'Howling Glade'], [60, 54, 'forest', 'Wolf Den'],
  [114, 132, 'hills', 'Rocky Pass'], [152, 116, 'hills', 'Goblin Camp'], [190, 142, 'hills', 'Troll Bridge'], [206, 104, 'hills', 'Goblin Fort'],
  [102, 30, 'church', 'Chapel Road'], [140, 74, 'church', 'Bell Tower'], [182, 46, 'church', 'Old Church'], [222, 70, 'church', 'Holy Garden'],
  [232, 198, 'beach', 'Sandy Shore'], [262, 176, 'beach', 'Palm Cove'], [292, 200, 'beach', 'Shipwreck'], [322, 178, 'beach', 'Pirate Rocks'],
  [256, 38, 'cemetery', 'Graveyard Gate'], [292, 66, 'cemetery', 'Crypt'], [334, 34, 'cemetery', 'Bone Hill'], [368, 64, 'cemetery', 'Haunted Tomb'],
  [326, 134, 'castle', 'Castle Walls'], [372, 146, 'castle', 'Throne Room'],
];
/** The old 30-level roads (ids 0-30), used to join the areas the same way as before. */
const HAND_ROADS: [number, number][] = [
  [0, 1], [1, 2], [1, 3], [2, 4], [3, 4], [3, 9], [4, 5], [4, 13],
  [5, 6], [6, 7], [6, 8], [7, 13], [7, 14],
  [9, 10], [9, 11], [10, 12], [11, 12], [11, 13], [12, 17],
  [13, 14], [14, 15], [14, 16], [15, 16], [15, 22], [16, 18], [16, 20],
  [17, 18], [18, 19], [19, 20], [19, 25],
  [8, 21], [21, 22], [22, 23], [23, 24],
  [20, 25], [25, 26], [26, 27], [27, 28],
  [24, 29], [26, 29], [28, 30], [29, 30],
];
const ORDER: AreaId[] = ['meadow', 'farm', 'forest', 'hills', 'church', 'beach', 'cemetery', 'castle'];
/** New spot names per area. Names with "Bridge" or "Ford" go on the river (a bridge battle). */
const MORE: Record<AreaId, string[]> = {
  meadow: ['Clover Patch', 'Sunny Slope', 'Bluebell Hollow', 'Butterfly Glen', 'Grassy Knoll', 'Lark Meadow'],
  farm: ['Pumpkin Row', 'Wheat Field', 'Chicken Coop', 'Orchard Lane', 'Duck Pond', 'Scarecrow Hill', 'Mill Bridge', 'Silo Yard'],
  forest: ['Fern Hollow', 'Old Oak', 'Pine Ridge', 'Shadow Thicket', "Hunter's Camp", 'Mushroom Ring', 'Fallen Log', 'Moonlit Clearing'],
  hills: ['Pebble Path', 'Boulder Field', 'Sly Burrow', 'Lookout Rock', 'Muddy Ford', 'Rope Bridge', 'Spike Ridge', "Chieftain's Hut"],
  church: ['Prayer Steps', 'Candle Hall', "Monk's Well", 'Choir Lawn', "Saint's Bridge", 'Abbey Gate', 'Herb Garden', 'Stained Glass'],
  beach: ['Crab Bay', 'Driftwood Spit', 'Tide Pools', 'Seagull Point', 'Blue Lagoon', "Smugglers' Cave", 'Coral Reef', 'Lighthouse Rock'],
  cemetery: ['Crooked Path', 'Raven Tree', 'Tombstone Row', 'Misty Moor', "Gravedigger's Hut", 'Lantern Way', 'Old Mausoleum', 'Wailing Well'],
  castle: ['Outer Gate', 'Guard Tower', 'Royal Garden', 'Barracks', 'Knight Hall', 'Drawbridge'],
};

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
/** The river's middle at height y (it runs from the top down into the sea). */
export const riverX = (y: number) => 92 + y * 0.55 + Math.sin(y / 14) * 9;
const seaY = (x: number) => (x > 210 ? 214 - Math.max(0, x - 220) * 0.12 + Math.sin(x / 7) * 1.5 : Infinity);
/** Buildings and fields on the map: no level dot on top of them. */
const SOLID: [number, number, number, number][] = [[164, 0, 36, 42], [344, 84, 56, 46], [182, 146, 22, 22], [116, 148, 22, 22], [148, 190, 30, 16], [202, 168, 24, 16], [118, 170, 20, 14]];
const nearRiver = (x: number, y: number) => Math.abs(x - riverX(y)) < 9;

/** All 90 level spots: the hand-placed ones plus new ones that fit each area (bridges sit on the river). */
function makeSpots() {
  type Spot = { x: number; y: number; area: AreaId; name: string; hand: number; bridge: boolean };
  const all: Spot[] = HAND.map(([x, y, area, name], i) => { const bridge = name.includes('Bridge'); return { x: bridge ? Math.round(riverX(y)) : x, y, area, name, hand: i + 1, bridge }; }); // a bridge sits on the river
  const free = (x: number, y: number, gap: number) =>
    x > 8 && x < MW - 8 && y > 9 && y < MH - 12 && y < seaY(x) - 7 && Math.hypot(x - HOME.x, y - HOME.y) > 16 &&
    !SOLID.some(([bx, by, w, h]) => x > bx - 5 && x < bx + w + 5 && y > by - 5 && y < by + h + 5) &&
    all.every((p) => Math.hypot(p.x - x, p.y - y) >= gap);
  let seed = 1;
  const rnd = () => hash(seed++, 77);
  for (const area of ORDER) {
    for (const name of MORE[area]) {
      const bridge = /Bridge|Ford/.test(name) && name !== 'Drawbridge';
      let spot: Spot | null = null;
      if (bridge) { // somewhere on this area's stretch of river
        const ys: number[] = [];
        for (let y = 12; y < 206; y++) { const x = riverX(y); if (areaAt(x, y) === area && free(x, y, 14)) ys.push(y); }
        if (ys.length) { const y = ys[Math.floor(rnd() * ys.length)]; spot = { x: Math.round(riverX(y)), y, area, name, hand: 0, bridge: true }; }
      }
      for (let gap = 15; !spot && gap >= 9; gap--) {
        for (let t = 0; t < 400 && !spot; t++) {
          const x = Math.round(8 + rnd() * (MW - 16)), y = Math.round(9 + rnd() * (MH - 21));
          if (areaAt(x, y) === area && !nearRiver(x, y) && free(x, y, gap)) spot = { x, y, area, name, hand: 0, bridge: false };
        }
      }
      if (spot) all.push(spot);
    }
  }
  return all;
}

/** Numbers the spots area by area (in ORDER), each area as a trail starting where you walk in. */
function build() {
  const spots = makeSpots();
  const handId = new Map<number, number>(); // old level number -> new
  const order: typeof spots = [];
  for (const area of ORDER) {
    const mine = spots.filter((p) => p.area === area);
    // start at the hand-placed spot the old roads led into from an earlier area (or Home)
    const earlier = new Set(order.map((p) => p.hand).filter(Boolean)); earlier.add(0);
    const handHere = mine.filter((p) => p.hand).sort((a, b) => a.hand - b.hand);
    let cur = handHere.find((p) => HAND_ROADS.some(([a, b]) => (a === p.hand && earlier.has(b)) || (b === p.hand && earlier.has(a)))) ?? handHere[0] ?? mine[0];
    const left = new Set(mine);
    while (cur) {
      order.push(cur); left.delete(cur);
      let next: (typeof spots)[number] | undefined, bd = Infinity;
      for (const p of left) { const d = Math.hypot(p.x - cur.x, p.y - cur.y); if (d < bd) { bd = d; next = p; } }
      cur = next!;
    }
  }
  order.forEach((p, i) => { if (p.hand) handId.set(p.hand, i + 1); });
  const n = order.length;
  const pos = (id: number) => (id === 0 ? HOME : order[id - 1]);
  const len = (a: number, b: number) => Math.hypot(pos(a).x - pos(b).x, pos(a).y - pos(b).y);

  // ---- trails ----
  // 1) a backbone so every level can be reached: each level joins the closest earlier level in its area,
  //    and the areas join where the old roads joined them
  const roads: [number, number][] = [];
  const has = (a: number, b: number) => roads.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  const root = Array.from({ length: n + 1 }, (_, i) => i);
  const find = (x: number): number => (root[x] === x ? x : (root[x] = find(root[x])));
  const tree = (a: number, b: number) => { const A = find(a), B = find(b); if (A !== B) { root[A] = B; roads.push([a, b]); } };
  for (let i = 1; i < n; i++) {
    const L = order[i]; let best = -1, bd = L.area === 'meadow' ? len(0, i + 1) : Infinity; // meadow levels may join Home
    for (let j = 0; j < i; j++) { const d = len(j + 1, i + 1); if (order[j].area === L.area && d < bd) { bd = d; best = j; } }
    if (bd < Infinity) tree(best + 1, i + 1); // best -1 means Home (id 0)
  }
  for (const [a, b] of HAND_ROADS) {
    const A = a ? HAND[a - 1][2] : null, B = HAND[b - 1][2];
    if (A !== B) tree(a ? handId.get(a)! : 0, handId.get(b)!);
  }
  // 2) every two levels near each other are joined too (shortest first), unless the line would
  //    cross another trail or pass over another level's dot
  const cross = (a: number, b: number, c: number, d: number) => {
    if (a === c || a === d || b === c || b === d) return false;
    const P = pos(a), Q = pos(b), R = pos(c), S = pos(d);
    const o = (A: { x: number; y: number }, B: { x: number; y: number }, C: { x: number; y: number }) => Math.sign((B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x));
    return o(P, Q, R) !== o(P, Q, S) && o(R, S, P) !== o(R, S, Q);
  };
  const overDot = (a: number, b: number) => {
    const A = pos(a), B = pos(b), L2 = len(a, b) ** 2;
    for (let k = 0; k <= n; k++) {
      if (k === a || k === b) continue;
      const P = pos(k), t = Math.max(0, Math.min(1, ((P.x - A.x) * (B.x - A.x) + (P.y - A.y) * (B.y - A.y)) / L2));
      if (Math.hypot(A.x + (B.x - A.x) * t - P.x, A.y + (B.y - A.y) * t - P.y) < 6) return true;
    }
    return false;
  };
  const near: [number, number, number][] = [];
  for (let a = 0; a <= n; a++) for (let b = a + 1; b <= n; b++) { const d = len(a, b); if (d < 30) near.push([a, b, d]); }
  near.sort((x, y) => x[2] - y[2]);
  for (const [a, b] of near) if (!has(a, b) && !overDot(a, b) && !roads.some(([c, d]) => cross(a, b, c, d))) roads.push([a, b]);

  // ---- difficulty: how far you walk from Home to get there ----
  const far = new Array(n + 1).fill(Infinity); far[0] = 0;
  const todo = new Set(Array.from({ length: n + 1 }, (_, i) => i));
  while (todo.size) {
    let u = -1; for (const v of todo) if (u < 0 || far[v] < far[u]) u = v;
    todo.delete(u);
    for (const [a, b] of roads) if (a === u || b === u) { const v = a === u ? b : a; far[v] = Math.min(far[v], far[u] + len(a, b)); }
  }
  // ---- enemies ----
  // Levels get harder the further they are from Home, steeply: the closest is one Peasant, the furthest is
  // 2 Kings, 2 Angels and 2 Skeletons. Every level has its own team (no two the same), and a team can have
  // the same unit more than once (6 Peasants, 4 Skeletons...). Teams lean towards the area's own kind of units
  // but anything can show up, so every unit is met somewhere.
  const POWER: Record<string, number> = { // roughly health x attack / 100
    peasant: 7, farmer: 10, goblin: 11, skeleton: 10, apprentice: 11, wizard: 14, archer: 14, crossbowman: 16,
    zombie: 20, guard: 20, knight: 25, werewolf: 26, angel: 23, king: 25,
  };
  const ALL = Object.keys(POWER);
  const FINAL = ['king', 'king', 'angel', 'angel', 'skeleton', 'skeleton'];
  const top = FINAL.reduce((x, u) => x + POWER[u], 0);
  const rank = Array.from({ length: n }, (_, i) => i).sort((x, y) => far[x + 1] - far[y + 1]); // nearest first
  const tOf = new Array<number>(n);
  rank.forEach((i, r) => { tOf[i] = r / (n - 1); });
  const teams = new Array<string[]>(n);
  const seen = new Set<string>();
  const keyOf = (team: string[]) => [...team].sort().join(',');
  const lastI = rank[n - 1];
  teams[lastI] = FINAL; seen.add(keyOf(FINAL));
  for (let r = 0; r < n - 1; r++) {
    const i = rank[r], p = order[i], t = tOf[i];
    const budget = POWER.peasant * (top / POWER.peasant) ** (t ** 1.15); // grows steeply towards the end
    const home = p.bridge ? ['goblin', ...AREAS[p.area].pool] : AREAS[p.area].pool;
    let best: string[] = ['peasant'], bestScore = Infinity;
    for (let tries = 0; tries < 400; tries++) {
      const rnd = (j: number) => hash(i * 977 + tries * 13, j * 31 + 7);
      const size = Math.max(1, Math.min(6, Math.round(1 + 5 * t + (rnd(1) - 0.5) * 2.4)));
      const pick = (j: number) => { const from = rnd(j + 10) < 0.55 ? home : ALL; return from[Math.floor(rnd(j + 40) * from.length)]; };
      const team: string[] = [];
      if (rnd(2) < 0.22) { const u = pick(0); for (let j = 0; j < size; j++) team.push(u); } // a whole squad of one kind
      else for (let j = 0; j < size; j++) team.push(pick(j));
      if (seen.has(keyOf(team))) continue;
      const sum = team.reduce((x, u) => x + POWER[u], 0);
      const score = Math.abs(Math.log(sum / budget)) + rnd(3) * 0.08; // close to the budget, a little random
      if (score < bestScore) { bestScore = score; best = team; }
    }
    teams[i] = best; seen.add(keyOf(best));
  }
  const levels: Level[] = order.map((p, i) => {
    const a = AREAS[p.area], t = tOf[i];
    const k = +(0.9 + 0.3 * t).toFixed(3); // stats grow a bit too
    return { id: i + 1, x: p.x, y: p.y, name: p.name, area: p.area, theme: p.bridge ? 'bridge' : a.theme,
      enemies: teams[i].map((u) => [u, k] as [string, number]), reward: 20 + Math.round(t * 180) };
  });
  return { levels, roads, handId };
}

const BUILT = build();
export const LEVELS: Level[] = BUILT.levels;
export const ROADS: [number, number][] = BUILT.roads;
/** Map progress saved before there were 90 levels: the same spots, new numbers. */
export const upgradeWon = (old: number[]) => old.map((id) => BUILT.handId.get(id)).filter((id): id is number => !!id);

export const node = (id: number): MapNode => (id === 0 ? HOME : LEVELS[id - 1]);
export const areaName = (l: Level) => AREAS[l.area].name;
const neighbours = (id: number) => ROADS.filter((r) => r.includes(id)).map((r) => (r[0] === id ? r[1] : r[0]));
/** Level dots you can see: Home, beaten levels, and the levels right next to them. */
export function visible(won: number[]) {
  const v = new Set<number>([0]);
  for (const id of [0, ...won]) { v.add(id); for (const n of neighbours(id)) v.add(n); } // beaten levels always show
  return v;
}
export const isWon = (won: number[], id: number) => id === 0 || won.includes(id);

// ---------------- drawing ----------------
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
  for (let y = 0; y < 214; y++) {
    const cx = riverX(y);
    for (let dx = -4; dx <= 4; dx++) { const X = cx + dx; put(X, y, Math.abs(dx) > 3 ? hex('#d8c48a') : hash(Math.round(X), y) > 0.9 ? hex('#a8e4ff') : hex('#3a8de0')); mark(X, y, 0); }
  }
  // farm fields
  for (const [fx, fy, w, h] of [[150, 192, 26, 12], [204, 170, 20, 12], [120, 172, 16, 10]]) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { put(fx + i, fy + j, j % 3 === 0 ? hex('#8a5a30') : hex('#c8a44a')); mark(fx + i, fy + j, 0); }

  // a little wooden bridge across the river at every bridge level
  for (const l of LEVELS) if (l.theme === 'bridge') {
    for (let dx = -7; dx <= 7; dx++) for (let dy = -2; dy <= 2; dy++) put(l.x + dx, l.y + dy, Math.abs(dy) === 2 ? hex('#6a4020') : dx % 2 ? hex('#b07a44') : hex('#9a6636'));
    mark(l.x, l.y, 8);
  }
  for (const id of [0, ...LEVELS.map((l) => l.id)]) { const p = node(id); mark(p.x, p.y, 5); }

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
  for (const [x, y] of [[150, 118], [148, 134], [138, 110], [196, 122]] as const) tent(x, y, hash(x, y) > 0.5 ? hex('#5e7a30') : hex('#8a5a2a'));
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

  // level dots (small, so many fit): green = beaten (or Home), blue = not beaten yet; dots further away stay hidden
  for (const id of visible(won)) {
    const p = node(id), done = isWon(won, id);
    const fill = done ? '#3fc83a' : '#3a8dff', dark = done ? '#1d6e1a' : '#1b3a8f';
    for (let dy = -4; dy <= 3; dy++) for (let dx = -4; dx <= 3; dx++) {
      const d = Math.hypot(dx + 0.5, dy + 0.5);
      if (d > 4) continue;
      g.fillStyle = d > 3 ? '#1a1030' : dy > 0 && d > 1.8 ? dark : fill;
      g.fillRect(p.x + dx, p.y + dy, 1, 1);
    }
    g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(p.x - 2, p.y - 2, 1, 1);
  }
}
