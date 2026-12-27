// The RPG world map: 90 levels in 8 areas joined by branching paths, drawn as pixel art.
// Areas further from Home are harder, and each area's enemies fit the place.
import type { Theme, Crop } from './battle3d';
import { SPECIAL, SpecialKind } from './specialLevels';
import { LEVEL_TEAMS, GAP_PICK, LEVEL_EST, LEVEL_DIFF, LEVEL_RAND6 } from './levelTeams';
import { UNIT_BY_ID } from './units';
import { SPOTS_V5 } from './levelSpotsV5';

export const MW = 400, MH = 225; // map size in map pixels

export type AreaId = 'meadow' | 'farm' | 'forest' | 'hills' | 'church' | 'beach' | 'cemetery' | 'castle';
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
export type Difficulty = 'Easy' | 'Medium' | 'Hard' | 'Extreme';
/** enemies: [unit, health scale, boss multiplier (1 = not a boss)]. est: the Estimated Level Difficulty (what level number
 *  it really plays like). bosses: how many bosses it has. */
/** Where a level from the newest batch sits when it isn't on plain ground (inside a building, on the water...). */
export type Place = 'church' | 'castle' | 'barn' | 'field' | 'river' | 'sea' | 'rock' | 'ship' | 'tent';
export interface Level extends MapNode { /** a secret level (1: behind the portal, 2: the Portal Nemesis) and its place's name */ secret?: 1 | 2; loc?: string; name: string; area: AreaId; theme: Theme; enemies: Foe[]; reward: number; gems: number; difficulty: Difficulty; est: number; bosses: number; /** an extra level off the trail: purple (no bosses, harder than boss levels), dark purple (a boss, harder still) or the little boat */ kind?: SpecialKind;
  /** its number before the newest batch of levels (keeps each boss's prizes the same) */ v4?: number; /** made or changed in the Level Editor; its enemies' own names */ custom?: boolean; names?: string[]; /** Level Editor: each enemy's level multiplier, and what it multiplies (health and damage, or one of them) */ lvx?: number[]; lvs?: ('hp' | 'atk' | 'both')[]; /** Level Editor: effects added to / taken off each enemy */ fx?: { add: string[]; rm: string[] }[]; /** Level Editor: XP for beating it the first time */ xp?: number; /** made in the Level Editor (a new level, not one of the map's own) */ added?: boolean; place?: Place; /** inside a building: drawn see-through and blinking */ inside?: boolean; }

/** A boss's good stats go up only a little (never its miss chance): critical, lethality, armor and blocking get
 *  at most +10 (percentage points), more for a bigger boss (x6, the biggest boost, gets the full +10; x3 about +6). */
export function bossStats(u: { crit: number; leth: number; armor: number; block: number }, boss: number) {
  const add = boss > 1 ? Math.round(10 * Math.min(1, Math.log(boss) / Math.log(6))) : 0, up = (v: number) => Math.min(100, v + add);
  return { crit: up(u.crit), leth: up(u.leth), armor: up(u.armor), block: up(u.block) };
}
/** A boss's abilities: the same as the unit's, except bosses never lifesteal (healing back its huge hits made a
 *  Zombie boss nearly impossible to beat). */
export const bossAbilities = <A extends string>(abilities: A[]) => abilities.filter((a) => a !== 'lifesteal');
/** Chance (%) of a Shell Warrior throwing its Poisonous Mystic Shell: 0.001%, and far more for a boss, growing with its
 *  boost up to 35% at x6, the biggest boost (x3 boss: 18%). */
export const shellChance = (boss: number) => (boss > 1 ? Math.min(35, Math.round((35 / 6) * boss)) : 0.001);

/** Rally: +25% damage for the whole team while a rallying unit is alive (doesn't stack). */
export const RALLY = 0.25;
/** Last Defense: +25% dodge for a team defending its own place */
export const LAST_DEFENSE = 25;
/** Flurry (Pirate): hits this many times per attack, each with its own roll */
export const FLURRY_HITS = 4;
/** Broken Bone: % chance EACH bone a Skeleton's hit throws out is a black bone (1000 damage to whoever it touches,
 *  either team). A hit throws out BONES_PER_HIT bones. */
export const BONE_CHANCE = 0.2;
export const BONES_PER_HIT = 7;
/** Revival: a knocked-out Skeleton comes back on this many-th new full round (your turn + the enemy's) after it falls. */
export const REVIVE_ROUNDS = 3;
/** Revival: the most times one Skeleton can come back in a battle. */
export const MAX_REVIVES = 3;
/** A boss's buff for the rest of its team: 9% of the boss's own boost (a x90 boss, +8900%, gives +801% health and damage). */
export const buffOf = (boss: number) => (boss - 1) * 0.09;
/** A boss's boost from a dice roll u (0-1): x1.5 up to x10, each step up exponentially rarer (x3 or more about 1 in 3,
 *  x6 or more about 1 in 30, x10 about 1 in 400). A strong unit (Rare or Legendary, e.g. a Knight) only gets a big boost
 *  when it fights alone: with teammates it stops at x4. A lone boss's roll starts at `from` = x3 instead. */
export const BOSS_MAX = 10;
export function bossRoll(u: number, unit: string, alone: boolean, from = 1.5) {
  const strong = ['rare', 'legendary'].includes(UNIT_BY_ID.get(unit)?.rarity ?? '');
  const cap = strong && !alone ? 4 : BOSS_MAX;
  const m = Math.min(cap, from - Math.log(1 - Math.min(u, 0.999999)) / 0.75);
  return m >= BOSS_MAX - 0.05 ? BOSS_MAX : Math.round(m * 10) / 10;
}
/** An enemy: [unit, health scale, boss boost (1 = not a boss), 1 if this boss doesn't buff its team]. Only half the bosses buff. */
export type Foe = [string, number, number, number?, number?];
/** Battle Experienced: armor and damage each star count (1-3) adds (and +15 dodge a star) */
export const CHAMP: [number, number][] = [[50, 0], [50, 10], [60, 30]];
/** the buff an enemy gives the rest of its team (0 for a boss that doesn't buff, or a normal unit) */
export const foeBuff = (e: Foe) => (e[3] ? 0 : buffOf(e[2]));
/** How big a unit stands, from one rule: how many times stronger it is than a plain unit of its kind. Its health
 *  multiplier and damage multiplier (boss boost and level roll together) are averaged (geometric mean), and every
 *  doubling of that adds the same amount of size: +15% per doubling up, -18% per halving down, from 0.6x to 2.6x.
 *  So x2 = 1.15x, x6 = 1.39x, x31 = 1.74x, x80 = 1.95x, the Portal Nemesis's x10,000 = 2.6x; x1/2 = 0.82x.
 *  A boss is always at least 1.15x so it stands out. A boss buff only adds a little on top (at most +15%). */
export const SIZE_MIN = 0.6, SIZE_UP = 0.15, SIZE_DOWN = 0.18;
/** How big a unit stands in battle: its Unit Level decides it, and its level multiplier bumps it a little.
 *  Up to Unit Level 10 everyone is normal size; then +40% for every 10x more levels (Lv 100 = 1.4x,
 *  Lv 1,000 = 1.8x); past Lv 1,000 it grows much faster, +100% per 10x (Lv 4,500 = 2.7x, Lv 10,000 = 3.2x).
 *  A level multiplier adds +6% per doubling (x31 = +30%) or takes 8% off per halving (x1/13 = -30%).
 *  Always between 0.6x and 3.5x. */
export function levelSize(level: number, mult = 1) {
  const x = level > 10 ? Math.log10(level / 10) : 0;
  let s = 1 + 0.37 * x + 0.93 * Math.max(0, x - 2); // growth a little less (x0.81) // much faster past Lv 1,000 (the earlier "a bit smaller overall" cut undone)
  s *= mult >= 1 ? 1 + 0.07 * Math.log2(mult) : 1 + 0.08 * Math.log2(mult);
  return Math.max(SIZE_MIN, s); // no top size: higher levels keep growing
}
export function powerSize(hpMult: number, atkMult: number, boss = false, buff = 0) {
  const m = Math.sqrt(Math.max(1e-9, hpMult * atkMult)), d = Math.log2(m);
  let s = d >= 0 ? 1 + SIZE_UP * d : 1 + SIZE_DOWN * d;
  if (boss) s = Math.max(1.15, s);
  s *= 1 + Math.min(0.15, Math.max(0, buff) * 0.2);
  return Math.max(SIZE_MIN, s); // no top size
}
/** a unit's size from its boss boost alone (no level roll), e.g. for the Encyclopedia */
export const unitSize = (boss: number, buff = 0) => powerSize(boss, boss, boss > 1, buff);

/** How strong an enemy team is: its total health (armor and block count as extra health) times its total
 *  damage per turn (misses, lethality and crits counted in). Bosses are boosted, and their buff (the biggest
 *  one, they don't stack) and rally boost everyone else. Two teams with the same number fight about evenly. */
export function teamPower(enemies: Foe[]) {
  const us = enemies.map(([t, k, b]) => ({ u: UNIT_BY_ID.get(t)!, k, b })).filter((x) => x.u);
  const buff = Math.max(0, ...enemies.map(foeBuff));
  const rally = us.some((x) => x.u.abilities.includes('rally')) ? 1 + RALLY : 1;
  let hp = 0, dmg = 0;
  for (const { u, k, b } of us) {
    const m = b > 1 ? b : 1 + buff;
    hp += (u.hp * k * m) / (1 - u.armor / 100) / (1 - u.block / 200);
    dmg += u.atk * m * rally * (1 - u.miss / 100) * (u.leth / 100 + (1 - u.leth / 100) * 0.65) * (1 + (u.crit / 100) * 0.675) * (u.abilities.includes('splash') ? 1.5 : 1);
  }
  return hp * dmg;
}
export const HOME: MapNode = { id: 0, x: 20, y: 202 }; // the glowing portal where the trail starts
const OLD_HOME = { x: 24, y: 204 }; // where the dots were spaced around (keeps every level on its spot)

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
/** 20 more spots added later. They come after the first 90 (as levels 91-110), so saved progress keeps its numbers. */
const EXTRA: [AreaId, string][] = [
  ['meadow', 'Honeybee Hill'], ['farm', 'Goat Pen'], ['farm', 'Hayloft'], ['forest', 'Bramble Path'], ['forest', 'Owl Hollow'],
  ['hills', 'Cave Mouth'], ['hills', 'Goblin Market'], ['church', 'Bell Rope Yard'], ['church', 'Pilgrim Path'],
  ['beach', 'Shell Beach'], ['beach', 'Broken Pier'], ['beach', 'Sunken Rowboat'], ['cemetery', 'Bat Cave'], ['cemetery', 'Skull Gate'],
  ['cemetery', 'Ghost Chapel'], ['castle', 'Armory'], ['castle', 'Moat Bank'], ['castle', 'Royal Stables'], ['castle', 'Watch Wall'], ['castle', 'King\'s Road'],
  // and 20 more (levels 111-130)
  ['meadow', 'Poppy Field'], ['meadow', 'Rabbit Warren'], ['farm', 'Cider Press'], ['farm', 'Turnip Field'], ['forest', 'Wolf Tracks'],
  ['forest', 'Birch Grove'], ['hills', 'Goblin Lookout'], ['hills', 'Stone Arch'], ['church', 'Graveled Path'], ['church', 'Old Belfry'],
  ['beach', 'Pirate Camp'], ['beach', 'Message Bottle'], ['cemetery', 'Bone Pit'], ['cemetery', 'Cursed Oak'], ['cemetery', 'Coffin Cart'],
  ['castle', 'Throne Hall'], ['castle', 'Royal Kitchens'], ['castle', 'Training Yard'], ['castle', 'Gatehouse'], ['castle', 'Tower Top'],
];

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
export function areaAt(x: number, y: number): AreaId {
  let best: AreaId = 'meadow', bd = Infinity;
  const wx = x + (noise(x, y, 18) - 0.5) * 34, wy = y + (noise(x + 99, y, 18) - 0.5) * 34;
  for (const a of Object.values(AREAS)) { const d = Math.hypot(a.cx - wx, (a.cy - wy) * 1.15); if (d < bd) { bd = d; best = a.id; } }
  return best;
}
/** The river's middle at height y (it runs from the top down into the sea). */
export const riverX = (y: number) => 92 + y * 0.55 + Math.sin(y / 14) * 9;
export const seaY = (x: number) => (x > 210 ? 214 - Math.max(0, x - 220) * 0.12 + Math.sin(x / 7) * 1.5 : Infinity);
/** Buildings and fields on the map: no level dot on top of them. */
const SOLID: [number, number, number, number][] = [[164, 0, 36, 42], [344, 84, 56, 46], [182, 146, 22, 22], [116, 148, 22, 22], [148, 190, 30, 16], [202, 168, 24, 16], [118, 170, 20, 14]];
/** The buildings themselves (church, castle, barns): trails over them are drawn see-through. */
const SOLID2: [number, number, number, number][] = [[168, 4, 26, 34], [346, 92, 52, 34], [185, 148, 16, 17], [119, 150, 16, 17]];
const nearRiver = (x: number, y: number) => Math.abs(x - riverX(y)) < 9;
export const TENTS: [number, number][] = [[150, 118], [148, 134], [138, 110], [196, 122]];
/** Everything a link line must not cross: buildings, fields and tents. */
const STRUCT: [number, number, number, number][] = [...SOLID, ...TENTS.map(([x, y]) => [x - 7, y - 2, 14, 10] as [number, number, number, number])];
/** Same, but tents only block their real drawn size (used for the extra trails, step 5). */
const STRUCT2: [number, number, number, number][] = [...SOLID, ...TENTS.map(([x, y]) => [x - 4, y + 2, 8, 3] as [number, number, number, number])];
const blocked = (A: { x: number; y: number }, B: { x: number; y: number }, S = STRUCT) => {
  const steps = Math.ceil(Math.hypot(B.x - A.x, B.y - A.y));
  for (let i = 0; i <= steps; i++) {
    if (S !== STRUCT && (i < 5 || i > steps - 5)) continue; // right under a dot: the dot covers it
    const x = A.x + ((B.x - A.x) * i) / steps, y = A.y + ((B.y - A.y) * i) / steps;
    if (S.some(([bx, by, w, h]) => x > bx - 1 && x < bx + w + 1 && y > by - 1 && y < by + h + 1)) return true;
  }
  return false;
};

/** All 90 level spots: the hand-placed ones plus new ones that fit each area (bridges sit on the river). */
function makeSpots() {
  type Spot = { x: number; y: number; area: AreaId; name: string; hand: number; bridge: boolean; fixed?: boolean };
  const all: Spot[] = HAND.map(([x, y, area, name], i) => { const bridge = name.includes('Bridge'); return { x: bridge ? Math.round(riverX(y)) : x, y, area, name, hand: i + 1, bridge }; }); // a bridge sits on the river
  const free = (x: number, y: number, gap: number) =>
    x > 8 && x < MW - 8 && y > 9 && y < MH - 12 && y < seaY(x) - 7 && Math.hypot(x - OLD_HOME.x, y - OLD_HOME.y) > 16 &&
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
  const first = all.length; // the extra spots come last and keep out of the way of the others
  for (const [area, name] of EXTRA) {
    let spot: Spot | null = null;
    for (let gap = 14; !spot && gap >= 8; gap--) {
      for (let t = 0; t < 600 && !spot; t++) {
        const x = Math.round(8 + rnd() * (MW - 16)), y = Math.round(9 + rnd() * (MH - 21));
        if (areaAt(x, y) === area && !nearRiver(x, y) && free(x, y, gap)) spot = { x, y, area, name, hand: 0, bridge: false };
      }
    }
    if (spot) all.push(spot);
  }
  all.push({ x: 372, y: 137, area: 'castle', name: 'Castle Door', hand: 0, bridge: false, fixed: true }); // the last level, right at the castle door
  // spread the dots out so they look tidy: each one is gently pushed away from dots that are too close,
  // staying in its own area, off the river, out of buildings and the sea (bridge levels stay on their bridge)
  const ok = (x: number, y: number, area: AreaId) =>
    x > 8 && x < MW - 8 && y > 9 && y < MH - 12 && y < seaY(x) - 7 && Math.hypot(x - OLD_HOME.x, y - OLD_HOME.y) > 14 &&
    areaAt(x, y) === area && !nearRiver(x, y) && !SOLID.some(([bx, by, w, h]) => x > bx - 5 && x < bx + w + 5 && y > by - 5 && y < by + h + 5);
  const D = 24;
  for (let it = 0; it < 80; it++) {
    for (const p of all) {
      if (p.bridge || p.fixed) continue;
      let fx = 0, fy = 0;
      for (const q of all) {
        if (q === p) continue;
        const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy) || 0.01;
        if (d < D) { fx += (dx / d) * (D - d); fy += (dy / d) * (D - d); }
      }
      const hx = p.x - OLD_HOME.x, hy = p.y - OLD_HOME.y, hd = Math.hypot(hx, hy) || 0.01;
      if (hd < D) { fx += (hx / hd) * (D - hd); fy += (hy / hd) * (D - hd); }
      const len = Math.hypot(fx, fy); if (len < 0.01) continue;
      const step = Math.min(1.5, len * 0.12), nx = p.x + (fx / len) * step, ny = p.y + (fy / len) * step;
      if (ok(nx, ny, p.area)) { p.x = nx; p.y = ny; }
      else if (ok(nx, p.y, p.area)) p.x = nx;
      else if (ok(p.x, ny, p.area)) p.y = ny;
    }
  }
  for (const p of all) { p.x = Math.round(p.x); p.y = Math.round(p.y); }
  return { all, first };
}


/** Rewards for beating a level the first time, from how hard it really is: its Estimated Level Difficulty (est) and
 *  its difficulty tag. Coins: +2.5 a level of estimated difficulty (62 at Level 1, ~390 at Level 131), times the tag's
 *  bonus, rounded to 5. Gems: only for levels near Extreme or harder: Extreme levels, and Hard levels the random
 *  test team loses more often than it wins (Hard+). They grow with the estimated difficulty (Hard+ ~10 around
 *  Level 125, Extreme ~45 around Level 250). Easy, Medium and the easier Hard levels give none. */
const DIFF_BONUS: Record<Difficulty, number> = { Easy: 1, Medium: 1.25, Hard: 1.6, Extreme: 2 };
const GEM_BONUS: Record<Difficulty, number> = { Easy: 0, Medium: 0, Hard: 2, Extreme: 5 };
/** Super-hard levels (estimated past the Castle Door, Level 131) pay extra on top: +1% coins and gems for every
 *  estimated level past 131, and another +2% for every one past 200 (e.g. Level 181: +50%, Level 231: x2.6,
 *  Level 250: x3.2, Level 300: x4.7). */
const superBonus = (est: number) => 1 + Math.max(0, est - 131) / 100 + Math.max(0, est - 200) / 50;
const COIN_RATE = 0.7; // RPG pays 30% less than it used to
const coinsFor = (est: number, d: Difficulty) => Math.round((60 + 2.5 * est) * DIFF_BONUS[d] * superBonus(est) * COIN_RATE / 5) * 5;
const gemsFor = (est: number, d: Difficulty, hardPlus: boolean) => (d === 'Hard' && !hardPlus ? 0 : Math.round(GEM_BONUS[d] * (1 + est / 30) * superBonus(est)));

/** Numbers the spots area by area (in ORDER), each area as a trail starting where you walk in. */
function build() {
  const { all: spots, first } = makeSpots();
  const extras = spots.slice(first);
  const handId = new Map<number, number>(); // old level number -> new
  let order: typeof spots = [];
  for (const area of ORDER) {
    const mine = spots.slice(0, first).filter((p) => p.area === area);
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
  order.push(...extras); // levels 91-110
  order.forEach((p, i) => { if (p.hand) handId.set(p.hand, i + 1); });
  const n = order.length;
  const skel = order[9]; skel.x = 36; skel.y = 212; // the portal took its spot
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
    const L = order[i]; let best = -1, bd = L.area === 'meadow' && !blocked(HOME, L) ? len(0, i + 1) : Infinity; // meadow levels may join Home
    for (let j = 0; j < i; j++) { const d = len(j + 1, i + 1); if (order[j].area === L.area && d < bd && !blocked(order[j], L)) { bd = d; best = j; } } // never across a building
    if (bd < Infinity) tree(best + 1, i + 1); // best -1 means Home (id 0)
  }
  for (const [a, b] of HAND_ROADS) {
    const A = a ? HAND[a - 1][2] : null, B = HAND[b - 1][2];
    const x = a ? handId.get(a)! : 0, y = handId.get(b)!;
    if (A !== B && len(x, y) < 34 && !blocked(pos(x), pos(y))) tree(x, y); // long jumps are left out; step 3 joins by the nearest link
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
  for (const [a, b] of near) if (!has(a, b) && !overDot(a, b) && !blocked(pos(a), pos(b)) && !roads.some(([c, d]) => cross(a, b, c, d))) roads.push([a, b]);
  // 3) anything still cut off joins the rest by its shortest clear link
  for (;;) {
    const grp = Array.from({ length: n + 1 }, (_, i) => i);
    const g = (x: number): number => (grp[x] === x ? x : (grp[x] = g(grp[x])));
    for (const [a, b] of roads) grp[g(a)] = g(b);
    if (new Set(Array.from({ length: n + 1 }, (_, i) => g(i))).size === 1) break;
    let pick: [number, number] | null = null, pd = Infinity;
    for (let a = 0; a <= n; a++) for (let b = a + 1; b <= n; b++) {
      if (g(a) === g(b)) continue;
      const d = len(a, b) + (blocked(pos(a), pos(b)) ? 1000 : 0) + (overDot(a, b) ? 200 : 0);
      if (d < pd) { pd = d; pick = [a, b]; }
    }
    roads.push(pick!);
  }

  // ---- numbers ----
  // Renumber every level as one trail from the portal to the Castle Door: fewer steps along the trails
  // from the portal = lower number (ties: closer to the portal, then further from the castle).
  const hops = new Array<number>(n + 1).fill(Infinity); hops[0] = 0;
  for (const q = [0]; q.length;) { const a = q.shift()!; for (const [x, y] of roads) { const b = x === a ? y : y === a ? x : -1; if (b >= 0 && hops[b] === Infinity) { hops[b] = hops[a] + 1; q.push(b); } } }
  const progOf = (p: { x: number; y: number }) => { const dh = Math.hypot(p.x - HOME.x, p.y - HOME.y), dc = Math.hypot(p.x - CASTLE.x, p.y - CASTLE.y); return dh / (dh + dc); };
  const ids = Array.from({ length: n }, (_, i) => i + 1).sort((a, b) => (order[a - 1].fixed ? 1 : 0) - (order[b - 1].fixed ? 1 : 0) || hops[a] - hops[b] || progOf(order[a - 1]) - progOf(order[b - 1]));
  const newOf = new Array<number>(n + 1); newOf[0] = 0; ids.forEach((old, r) => { newOf[old] = r + 1; });
  order = ids.map((old) => order[old - 1]);
  // each level's team was made for its number along the trail (tools/level-sim.cjs)
  const team2 = order.map((_, i) => LEVEL_TEAMS[i] ?? [1, 'peasant']);
  for (const r of roads) { r[0] = newOf[r[0]]; r[1] = newOf[r[1]]; }
  for (const [k, v] of handId) handId.set(k, newOf[v]);

  // 4) the farm sits right beside the meadow, so join them directly (the backbone only reached the farm
  //    through the hills): a few short clear links. Added after numbering so every level keeps its number.
  {
    const P = (id: number): { x: number; y: number } => (id === 0 ? HOME : order[id - 1]);
    const X = (a: number, b: number, c: number, d: number) => {
      if (a === c || a === d || b === c || b === d) return false;
      const o = (A: { x: number; y: number }, B: { x: number; y: number }, C: { x: number; y: number }) => Math.sign((B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x));
      return o(P(a), P(b), P(c)) !== o(P(a), P(b), P(d)) && o(P(c), P(d), P(a)) !== o(P(c), P(d), P(b));
    };
    const over = (a: number, b: number) => order.some((q, i) => {
      const k = i + 1; if (k === a || k === b) return false;
      const A = P(a), B = P(b), L2 = (B.x - A.x) ** 2 + (B.y - A.y) ** 2, t = Math.max(0, Math.min(1, ((q.x - A.x) * (B.x - A.x) + (q.y - A.y) * (B.y - A.y)) / L2));
      return Math.hypot(A.x + (B.x - A.x) * t - q.x, A.y + (B.y - A.y) * t - q.y) < 6;
    });
    const pairs: [number, number, number][] = [];
    order.forEach((f, i) => { if (f.area !== 'farm') return; order.forEach((o, j) => {
      if (o.area !== 'meadow' && o.area !== 'forest') return;
      const d = Math.hypot(f.x - o.x, f.y - o.y); if (d < 40) pairs.push([j + 1, i + 1, d]);
    }); });
    pairs.sort((a, b) => a[2] - b[2]);
    let added = 0;
    for (const [a, b] of pairs) {
      if (added >= 3) break;
      if (roads.some(([c, d]) => (c === a && d === b) || (c === b && d === a) || X(a, b, c, d)) || over(a, b) || blocked(P(a), P(b))) continue;
      roads.push([a, b]); added++;
    }
    // 5) more trails: join any two dots up to 45 apart when the line is fully clear: no other trail crossed,
    //    no dot or building in the way, the river only crossed at a bridge, and not hugging another trail
    const wet = (a: number, b: number) => {
      // any point of the line over the water counts, except right at a bridge dot it starts or ends on
      const A = P(a), B = P(b), ba = a > 0 && order[a - 1].bridge, bb = b > 0 && order[b - 1].bridge;
      const steps = Math.ceil(Math.hypot(B.x - A.x, B.y - A.y) * 2);
      for (let i = 0; i <= steps; i++) {
        const x = A.x + ((B.x - A.x) * i) / steps, y = A.y + ((B.y - A.y) * i) / steps;
        if ((ba && Math.hypot(x - A.x, y - A.y) < 8) || (bb && Math.hypot(x - B.x, y - B.y) < 8)) continue;
        if (y < 214 && Math.abs(x - riverX(y)) < 4.5) return true; // 4.5 = the water's edge
      }
      return false;
    };
    const ang = (o: number, a: number, b: number) => {
      const O = P(o), A = P(a), B = P(b), u = Math.atan2(A.y - O.y, A.x - O.x), v = Math.atan2(B.y - O.y, B.x - O.x);
      const d = Math.abs(u - v) % (2 * Math.PI); return Math.min(d, 2 * Math.PI - d);
    };
    const tight = (a: number, b: number) => roads.some(([c, d]) =>
      (c === a && ang(a, b, d) < 0.45) || (d === a && ang(a, b, c) < 0.45) || (c === b && ang(b, a, d) < 0.45) || (d === b && ang(b, a, c) < 0.45));
    // Level 74 sat boxed in by a barn, a field and the river (only trails across the water reached it): move it just below the field
    { const q = order[73]; if (q && q.x === 197 && q.y === 173) { q.x = 211; q.y = 189; } }
    // older trails that cross the river away from a bridge go (the extra trails below join those dots up again)
    for (let i = roads.length - 1; i >= 0; i--) if (wet(roads[i][0], roads[i][1])) roads.splice(i, 1);
    const more: [number, number, number][] = [];
    for (let a = 0; a <= n; a++) for (let b = a + 1; b <= n; b++) { const d = Math.hypot(P(a).x - P(b).x, P(a).y - P(b).y); if (d < 45) more.push([a, b, d]); }
    more.sort((x, y) => x[2] - y[2]);
    for (const [a, b] of more) {
      if (roads.some(([c, d]) => (c === a && d === b) || (c === b && d === a) || X(a, b, c, d))) continue;
      if (over(a, b) || blocked(P(a), P(b), STRUCT2) || wet(a, b) || tight(a, b)) continue;
      roads.push([a, b]);
    }
  }

  // ---- enemies ----
  // The first 131 levels' teams come from LEVEL_TEAMS (made by tools/level-sim.cjs, which plays every level against
  // thousands of random 6-unit teams), by their number along the first trail: easy near Home, hardest by the castle.
  const n0 = n;
  let levels: Level[] = order.map((p, i) => {
    const a = AREAS[p.area], [k, ...units] = team2[i];
    return { id: i + 1, x: p.x, y: p.y, name: p.name, area: p.area, theme: p.bridge ? 'bridge' : a.theme,
      enemies: units.map((u) => [u, k, 1] as Foe), reward: 0, gems: 0, difficulty: 'Medium' as Difficulty, est: i + 1, bosses: 0 };
  });
  placeBosses(levels, roads);
  // ---- 6) more levels in the gaps between the first 131 (with new kinds: lone bosses, odd teams, a boss of every unit) ----
  addGapLevels(levels, roads);
  // ---- final numbers: every level numbered again along the trails from the portal, the Castle Door last ----
  let N = levels.length;
  const hop2 = new Array<number>(N + 1).fill(Infinity); hop2[0] = 0;
  for (const q = [0]; q.length;) { const a = q.shift()!; for (const [x, y] of roads) { const b = x === a ? y : y === a ? x : -1; if (b >= 0 && hop2[b] === Infinity) { hop2[b] = hop2[a] + 1; q.push(b); } } }
  const prog2 = (l: Level) => { const dh = Math.hypot(l.x - HOME.x, l.y - HOME.y), dc = Math.hypot(l.x - CASTLE.x, l.y - CASTLE.y); return dh / (dh + dc); };
  const sorted = Array.from({ length: N }, (_, i) => i + 1).sort((a, b) => (a === 1 ? 0 : 1) - (b === 1 ? 0 : 1) || (a === n0 ? 1 : 0) - (b === n0 ? 1 : 0) || hop2[a] - hop2[b] || prog2(levels[a - 1]) - prog2(levels[b - 1]));
  const fin = new Array<number>(N + 1); fin[0] = 0; sorted.forEach((old, r) => { fin[old] = r + 1; });
  for (const r of roads) { r[0] = fin[r[0]]; r[1] = fin[r[1]]; }
  levels = sorted.map((old, r) => ({ ...levels[old - 1], id: r + 1 }));
  // only half the bosses buff their team (every other boss level along the trail)
  let bi = 0; for (const l of levels) if (l.bosses) { if (bi++ % 2 === 1) for (const e of l.enemies) if (e[2] > 1) e[3] = 1; }
  // ---- 7) the newest levels: more dots along the trails, and levels inside the buildings, on the fields, in the river,
  //    out at sea, on sea rocks and on the pirate ship; then every level is numbered along the trails once more ----
  for (const l of levels) l.v4 = l.id;
  addMoreLevels(levels, roads);
  const fin5 = new Array<number>(levels.length + 1); fin5[0] = 0;
  {
    const M = levels.length, door = N;
    const hop = new Array<number>(M + 1).fill(Infinity); hop[0] = 0;
    for (const q = [0]; q.length;) { const a = q.shift()!; for (const [x, y] of roads) { const b = x === a ? y : y === a ? x : -1; if (b >= 0 && hop[b] === Infinity) { hop[b] = hop[a] + 1; q.push(b); } } }
    const order = Array.from({ length: M }, (_, i) => i + 1).sort((a, b) => (a === 1 ? 0 : 1) - (b === 1 ? 0 : 1) || (a === door ? 1 : 0) - (b === door ? 1 : 0) || hop[a] - hop[b] || prog2(levels[a - 1]) - prog2(levels[b - 1]));
    order.forEach((old, r) => { fin5[old] = r + 1; });
    for (const r of roads) { r[0] = fin5[r[0]]; r[1] = fin5[r[1]]; }
    levels = order.map((old, r) => ({ ...levels[old - 1], id: r + 1 }));
    N = M;
  }
  // no skeletons in the early levels far from the cemetery (meadow, forest, hills before level 200): each becomes an
  // early unit of its own area instead (same stat scale)
  {
    const EARLY: Partial<Record<AreaId, string[]>> = { meadow: ['peasant', 'farmer'], farm: ['farmer', 'peasant'], forest: ['archer', 'peasant', 'forager'], hills: ['goblin', 'archer'] };
    for (const l of levels) {
      const pool = EARLY[l.area as AreaId]; if (l.id >= 200 || !pool) continue;
      // (and no Scarecrow in the meadow: with its 350 health it's far too tough for the first levels)
      l.enemies = l.enemies.map((e, i) => (e[0] === 'skeleton' || (e[0] === 'scarecrow' && l.area === 'meadow') ? [pool[(l.id + i) % pool.length], ...e.slice(1)] : e) as typeof e);
    }
  }
  // Estimated Level Difficulty: the level number a team this strong would normally have. The ordinary levels
  // (no bosses) set the curve: their strength, smoothed so it only goes up along the trail. A level stronger
  // than its number gets a higher estimate (a weaker one a lower one); bosses push it far past the Castle Door.
  {
    const lp = levels.map((l) => Math.log(teamPower(l.enemies)));
    const base = levels.filter((l) => !l.bosses);
    // pool-adjacent-violators: the closest curve that never goes down
    const blocks: { v: number; w: number; ids: number[] }[] = [];
    for (const l of base) {
      blocks.push({ v: lp[l.id - 1], w: 1, ids: [l.id] });
      while (blocks.length > 1 && blocks[blocks.length - 2].v >= blocks[blocks.length - 1].v) {
        const b = blocks.pop()!, a = blocks[blocks.length - 1];
        a.v = (a.v * a.w + b.v * b.w) / (a.w + b.w); a.w += b.w; a.ids.push(...b.ids);
      }
    }
    const curve = blocks.map((b) => ({ x: b.ids.reduce((a, c) => a + c, 0) / b.ids.length, v: b.v }));
    const end = curve[curve.length - 1], ref = curve.find((c) => c.x >= end.x - 30) ?? curve[0];
    const slope = Math.max(0.004, (end.v - ref.v) / Math.max(1, end.x - ref.x)); // how much stronger each level gets near the castle
    const estOf = (v: number) => {
      if (v <= curve[0].v) return 1;
      if (v >= end.v) return end.x + (v - end.v) / slope;
      for (let j = 1; j < curve.length; j++) if (v <= curve[j].v) { const a = curve[j - 1], b = curve[j]; return a.x + ((v - a.v) / (b.v - a.v)) * (b.x - a.x); }
      return end.x;
    };
    const sim = LEVEL_EST.length >= N; // the battle simulator's estimate (tools/level-est.cjs) when it's there; this quick guess otherwise
    for (const l of levels) {
      l.est = sim ? LEVEL_EST[l.id - 1] : Math.max(1, Math.round(estOf(lp[l.id - 1])));
      l.difficulty = LEVEL_DIFF.length >= N ? LEVEL_DIFF[l.id - 1] : l.bosses ? 'Extreme' : l.id < N * 0.1 ? 'Easy' : l.id < N * 0.75 ? 'Medium' : 'Hard';
    }
    levels[N - 1].est = Math.max(levels[N - 1].est, N);
  }
  for (const l of levels) { l.reward = coinsFor(l.est * EST_TO_OLD(N), l.difficulty); l.gems = gemsFor(l.est * EST_TO_OLD(N), l.difficulty, LEVEL_RAND6.length >= N && LEVEL_RAND6[l.id - 1] < 50); }
  levels[N - 1].gems = Math.max(40, levels[N - 1].gems); // the Castle Door always gives at least 40 gems
  // the last level sits up on the Battlements, through the Castle Door: levels 543 and 600 swap spots (each keeps its team)
  {
    const A = levels[542], B = levels[levels.length - 1];
    if (A?.name === 'Battlements' && B?.name === 'Castle Door') {
      for (const k of ['x', 'y', 'name', 'area', 'theme', 'place', 'inside'] as const) [(A as any)[k], (B as any)[k]] = [(B as any)[k], (A as any)[k]];
      for (const r of roads) for (const j of [0, 1]) r[j] = r[j] === A.id ? B.id : r[j] === B.id ? A.id : r[j];
    }
  }
  // dots too close together are easy to mis-tap: nudge any two (both outside, or both inside a building) that are
  // closer than MIN_GAP apart until they aren't (each moves only a little, so the map looks the same)
  {
    const MIN_GAP = 7.5, nudged = new Set<Level>();
    for (let it = 0; it < 30; it++) {
      let moved = false;
      for (let i = 0; i < levels.length; i++) for (let j = i + 1; j < levels.length; j++) {
        const a = levels[i], b = levels[j];
        if (!!a.inside !== !!b.inside) continue;
        const dx = b.x - a.x, dy = b.y - a.y; if (Math.abs(dx) >= MIN_GAP || Math.abs(dy) >= MIN_GAP) continue;
        const d = Math.hypot(dx, dy) || 0.01; if (d >= MIN_GAP) continue;
        const push = (MIN_GAP - d) / 2 + 0.01, ux = dx / d, uy = dy / d;
        a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push; moved = true; nudged.add(a); nudged.add(b);
      }
      if (!moved) break;
    }
    // snap nudged dots back onto the dot canvas's pixel grid (half units) or they draw blurry and see-through
    for (const l of nudged) { l.x = Math.round(l.x * 2) / 2; l.y = Math.round(l.y * 2) / 2; }
  }
  return { levels, roads, handId, newOf, fin, fin5 };
}
/** Rewards were set for a 131-level trail: an estimate on the longer trail counts as the same share of the way. */
const EST_TO_OLD = (n: number) => 131 / n;

// ---------------- the levels in the gaps ----------------
/** Units that fit each area (repeats = more likely). */
const POOL: Record<AreaId, string[]> = {
  meadow: ['peasant', 'peasant', 'farmer', 'farmer', 'forager'],
  farm: ['farmer', 'farmer', 'farmer', 'peasant', 'archer', 'forager', 'guard'],
  forest: ['werewolf', 'werewolf', 'archer', 'archer', 'forager', 'forager', 'goblin'],
  hills: ['goblin', 'goblin', 'goblin', 'archer', 'skeleton', 'crossbowman'],
  church: ['apprentice', 'apprentice', 'wizard', 'wizard', 'angel', 'peasant'],
  beach: ['shellwarrior', 'shellwarrior', 'shellwarrior', 'zombie', 'skeleton', 'goblin'],
  cemetery: ['skeleton', 'skeleton', 'zombie', 'zombie', 'werewolf', 'wizard'],
  castle: ['guard', 'guard', 'knight', 'knight', 'crossbowman', 'crossbowman', 'archer', 'king', 'angel'],
};
const ALL_UNITS = ['peasant', 'farmer', 'forager', 'goblin', 'archer', 'skeleton', 'apprentice', 'zombie', 'werewolf', 'guard', 'wizard', 'shellwarrior', 'crossbowman', 'knight', 'angel', 'king'];
/** How far along the trail (0 = portal, 1 = Castle Door) a unit starts showing up in an ordinary team. */
const GATE: Record<string, number> = { scarecrow: 0.04, frogman: 0.2, pirate: 0.27, farmer: 0.03, forager: 0.15, goblin: 0.06, archer: 0.1, skeleton: 0.16, apprentice: 0.22, zombie: 0.26,
  shellwarrior: 0.28, werewolf: 0.3, guard: 0.33, wizard: 0.38, crossbowman: 0.43, knight: 0.52, angel: 0.65, king: 0.72 };
/** Where each unit's boss lives. */
const HOME_OF: Record<string, AreaId> = { peasant: 'meadow', farmer: 'farm', forager: 'forest', goblin: 'hills', archer: 'forest', skeleton: 'cemetery',
  apprentice: 'church', zombie: 'beach', werewolf: 'forest', guard: 'castle', wizard: 'church', shellwarrior: 'beach', crossbowman: 'hills', knight: 'castle', angel: 'church', king: 'castle' };
const GAP_NAMES: Record<AreaId, string[]> = {
  meadow: ['Dandelion Dell', 'Sheep Hill', 'Cricket Lawn', 'Mossy Stile', 'Primrose Way', 'Foxglove Bank', 'Picnic Rock', 'Windmill Rise', 'Brook Meadow', 'Hedgehog Hedge'],
  farm: ['Barley Row', 'Cow Pasture', 'Berry Patch', 'Tractor Ruts', 'Pig Sty', 'Fence Corner', 'Corn Maze', 'Haystack Hill', 'Water Trough', 'Seed Shed'],
  forest: ['Toadstool Hollow', 'Thorn Gully', 'Badger Sett', 'Woodcutter Stump', 'Elder Glade', 'Hollow Tree', 'Fog Hollow', 'Acorn Path', 'Ivy Gate', 'Root Cellar'],
  hills: ['Rubble Heap', 'Goblin Kiln', 'Crag Steps', 'Windy Ledge', 'Cave Shelf', 'Scree Slope', 'Totem Rock', 'Goblin Pit', 'Bent Pine', 'Echo Gorge'],
  church: ['Cloister Walk', 'Relic Room', 'Bell Cellar', 'Vestry Door', 'Holy Spring', 'Sermon Stone', 'Lily Pond', 'Scroll Library', 'Rose Window', 'Shrine Path'],
  beach: ['Kelp Flats', 'Barnacle Rock', 'Sand Dunes', 'Anchor Point', 'Starfish Shoal', 'Tar Barrels', 'Gull Nest', 'Wreck Hull', 'Salty Steps', 'Pearl Cove'],
  cemetery: ['Rotten Gate', 'Bone Yard', 'Moth Lantern', 'Sunken Grave', 'Hollow Crypt', 'Weeping Statue', 'Spider Hollow', 'Fog Graves', 'Ghoul Lane', 'Black Pond'],
  castle: ['Banner Hall', 'Siege Yard', 'Arrow Slit', 'Treasure Room', 'Kennel', 'Chapel Royal', 'Smithy', 'Rampart Walk', 'Postern Gate', 'Hall of Shields'],
};
const CASTLE = { x: 352, y: 128 };

/** Adds about 180 levels along the trails between the first ones (the trails become longer chains of levels),
 *  each with its own team: ordinary ones with 1-6 units that fit the
 *  area (sometimes a unit from somewhere else, like Wizards in the cemetery), odd ones (a swarm of one unit, a
 *  couple of tough elites, a team of glass cannons), lone bosses with no other units, and a boss of every unit. */
function addGapLevels(levels: Level[], roads: [number, number][]) {
  const n0 = levels.length;
  const P = (id: number): { x: number; y: number } => (id === 0 ? HOME : levels[id - 1]);
  let seed = 9001; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const segD = (q: { x: number; y: number }, A: { x: number; y: number }, B: { x: number; y: number }) => {
    const L2 = (B.x - A.x) ** 2 + (B.y - A.y) ** 2 || 1, t = Math.max(0, Math.min(1, ((q.x - A.x) * (B.x - A.x) + (q.y - A.y) * (B.y - A.y)) / L2));
    return Math.hypot(A.x + (B.x - A.x) * t - q.x, A.y + (B.y - A.y) * t - q.y);
  };
  // 1) new levels ON the trails: the longest stretch between two dots gets another dot, again and again, each
  //    stretch's dots spread evenly along it, so the trails become longer chains of levels (no dead ends: every new
  //    level sits between two others). Never on the water, a building or the portal, never too close to another dot.
  const GAP = 6.5;
  const okDot = (q: { x: number; y: number }) => q.x > 6 && q.x < MW - 6 && q.y > 6 && q.y < MH - 8 && q.y < seaY(q.x) - 4 &&
    !(q.y < 214 && Math.abs(q.x - riverX(q.y)) < 5.5) && Math.hypot(q.x - HOME.x, q.y - HOME.y) > 9 &&
    !SOLID.some(([bx, by, w, h]) => q.x > bx - 2 && q.x < bx + w + 2 && q.y > by - 2 && q.y < by + h + 2);
  type Seg = { a: number; b: number; len: number; k: number; pts: { x: number; y: number }[]; dead?: boolean };
  const segs: Seg[] = roads.map(([a, b]) => ({ a, b, len: Math.hypot(P(a).x - P(b).x, P(a).y - P(b).y), k: 0, pts: [] }));
  const ptsOf = (s: Seg, k: number) => Array.from({ length: k }, (_, i) => ({ x: Math.round(P(s.a).x + ((P(s.b).x - P(s.a).x) * (i + 1)) / (k + 1)), y: Math.round(P(s.a).y + ((P(s.b).y - P(s.a).y) * (i + 1)) / (k + 1)) }));
  const room = (s: Seg, cand: { x: number; y: number }[]) => cand.every((q) => okDot(q) &&
    levels.every((l) => l.id === s.a || l.id === s.b || Math.hypot(l.x - q.x, l.y - q.y) >= GAP) &&
    segs.every((o) => o === s || o.pts.every((p) => Math.hypot(p.x - q.x, p.y - q.y) >= GAP)));
  for (let added = 0; added < 180;) {
    const order2 = segs.filter((s) => !s.dead && s.len / (s.k + 2) >= GAP).sort((x, y) => y.len / (y.k + 2) - x.len / (x.k + 2));
    let done = false;
    for (const s of order2) {
      const cand = ptsOf(s, s.k + 1);
      if (room(s, cand)) { s.k++; s.pts = cand; added++; done = true; break; }
      s.dead = true; // no room for one more here
    }
    if (!done) break;
  }
  const used: Record<AreaId, number> = { meadow: 0, farm: 0, forest: 0, hills: 0, church: 0, beach: 0, cemetery: 0, castle: 0 };
  const chained: [number, number][] = [];
  /** a new dot whose spot falls in an area neither end of its trail is in (e.g. a "castle" dot out in the hills):
   *  it's shown and fought in the area of the nearer end instead (applied after the teams are picked) */
  const reArea = new Map<Level, AreaId>();
  for (const s of segs) {
    if (!s.k) { chained.push([s.a, s.b]); continue; }
    let prev = s.a;
    for (const q of s.pts) {
      const area = areaAt(q.x, q.y), nm = GAP_NAMES[area], r = Math.floor(used[area] / nm.length);
      const name = nm[used[area]++ % nm.length] + ['', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X'][Math.min(9, r)];
      levels.push({ id: levels.length + 1, x: q.x, y: q.y, name, area, theme: AREAS[area].theme, enemies: [], reward: 0, gems: 0, difficulty: 'Medium', est: 0, bosses: 0 });
      const ends = [s.a, s.b].map((e) => (e ? levels[e - 1] : { ...HOME, area: 'meadow' as AreaId }));
      if (!ends.some((e) => e.area === area)) reArea.set(levels[levels.length - 1], ends.sort((e1, e2) => Math.hypot(e1.x - q.x, e1.y - q.y) - Math.hypot(e2.x - q.x, e2.y - q.y))[0].area);
      chained.push([prev, levels.length]); prev = levels.length;
    }
    chained.push([prev, s.b]);
  }
  roads.length = 0; roads.push(...chained);
  // helpers for any extra trail (a way round a boss level): fully clear lines only
  const X = (a: number, b: number, c: number, d: number) => {
    if (a === c || a === d || b === c || b === d) return false;
    const o = (A: { x: number; y: number }, B: { x: number; y: number }, C: { x: number; y: number }) => Math.sign((B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x));
    return o(P(a), P(b), P(c)) !== o(P(a), P(b), P(d)) && o(P(c), P(d), P(a)) !== o(P(c), P(d), P(b));
  };
  const over = (a: number, b: number) => levels.some((q) => q.id !== a && q.id !== b && segD(q, P(a), P(b)) < 4.5) || (a !== 0 && b !== 0 && segD(HOME, P(a), P(b)) < 8);
  const wet = (a: number, b: number) => {
    const A = P(a), B = P(b), ba = a > 0 && levels[a - 1].theme === 'bridge', bb = b > 0 && levels[b - 1].theme === 'bridge';
    const steps = Math.ceil(Math.hypot(B.x - A.x, B.y - A.y) * 2);
    for (let i = 0; i <= steps; i++) {
      const x = A.x + ((B.x - A.x) * i) / steps, y = A.y + ((B.y - A.y) * i) / steps;
      if ((ba && Math.hypot(x - A.x, y - A.y) < 8) || (bb && Math.hypot(x - B.x, y - B.y) < 8)) continue;
      if (y < 214 && Math.abs(x - riverX(y)) < 4.5) return true;
    }
    return false;
  };
  const has = (a: number, b: number) => roads.some(([c, d]) => (c === a && d === b) || (c === b && d === a));
  const fits = (a: number, b: number) => !has(a, b) && !roads.some(([c, d]) => X(a, b, c, d)) && !over(a, b) && !blocked(P(a), P(b), STRUCT2) && !wet(a, b);
  // 3) teams. How strong an ordinary level is at each point between the portal and the castle, from the first levels
  const progOf = (p: { x: number; y: number }) => { const dh = Math.hypot(p.x - HOME.x, p.y - HOME.y), dc = Math.hypot(p.x - CASTLE.x, p.y - CASTLE.y); return dh / (dh + dc); };
  const ref = levels.slice(0, n0).filter((l) => !l.bosses).map((l) => ({ p: progOf(l), v: Math.log(teamPower(l.enemies)) })).sort((a, b) => a.p - b.p);
  const want = (p: number) => { // the average strength of the first levels close to this point
    let s = 0, w = 0;
    for (const r of ref) { const k = Math.exp(-(((r.p - p) / 0.06) ** 2)); s += r.v * k; w += k; }
    return w ? s / w : ref[0].v;
  };
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const unitFor = (area: AreaId, p: number) => {
    if (p < 0.12) { const easy = POOL[area].filter((u) => (GATE[u] ?? 0) <= p && u !== 'forager'); if (easy.length) return pick(easy); return pick(['peasant', 'farmer']); } // near the portal: only the weakest units
    if (rnd() < 0.15) { const away = ALL_UNITS.filter((u) => (GATE[u] ?? 0) <= p + 0.05 && !POOL[area].includes(u)); if (away.length) return pick(away); } // a visitor from elsewhere
    const here = POOL[area].filter((u) => (GATE[u] ?? 0) <= p + 0.05);
    return here.length ? pick(here) : pick(['peasant', 'farmer'].filter((u) => (GATE[u] ?? 0) <= p + 0.05));
  };
  const SIZES = [1, 1, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 6, 6, 6, 6];
  // a boss of every unit: each new boss level is the unit's own home area if there's a spot there
  const newIds = levels.slice(n0).map((l) => l.id);
  const reach = (ids: Set<number>) => { // how many levels can be reached from the portal without beating a boss
    const seen = new Set([0]), q = [0];
    while (q.length) { const a = q.shift()!; for (const [x, y] of roads) { const b = x === a ? y : y === a ? x : -1; if (b >= 0 && !seen.has(b)) { seen.add(b); if (!ids.has(b)) q.push(b); } } }
    return seen.size;
  };
  const bossIds = new Set(levels.filter((l) => l.bosses).map((l) => l.id));
  const blocks = (ids: Set<number>) => reach(ids) < reach(bossIds); // a new boss level must never cut other levels off
  const bossOf = new Map<number, string>();
  for (const type of ALL_UNITS) {
    const spots = newIds.filter((id) => !bossOf.has(id) && progOf(levels[id - 1]) > 0.08 && ![...bossOf.keys()].some((b) => Math.hypot(levels[b - 1].x - levels[id - 1].x, levels[b - 1].y - levels[id - 1].y) < 20))
      .sort((a, b) => (levels[a - 1].area === HOME_OF[type] ? 0 : 1) - (levels[b - 1].area === HOME_OF[type] ? 0 : 1) || Math.abs(progOf(levels[a - 1]) - (GATE[type] ?? 0.1)) - Math.abs(progOf(levels[b - 1]) - (GATE[type] ?? 0.1)));
    const id = spots.find((s) => !blocks(new Set([...bossIds, s])));
    if (id) { bossOf.set(id, type); bossIds.add(id); }
  }
  // a level only reachable through a boss level gets a way round it (bosses are optional)
  for (let tries = 0; tries < 10; tries++) {
    const seen = new Set([0]), q = [0];
    while (q.length) { const a = q.shift()!; for (const [x, y] of roads) { const b = x === a ? y : y === a ? x : -1; if (b >= 0 && !seen.has(b)) { seen.add(b); if (!bossIds.has(b)) q.push(b); } } }
    const shut = levels.filter((l) => !seen.has(l.id) && !bossIds.has(l.id));
    if (!shut.length) break;
    let added = false;
    for (const l of shut) {
      const opts = [0, ...levels.map((o) => o.id)].filter((o) => seen.has(o) && !bossIds.has(o)).map((o) => [o, Math.hypot(P(o).x - l.x, P(o).y - l.y)] as [number, number]).filter((o) => o[1] < 55).sort((x, y) => x[1] - y[1]);
      const ok = opts.find(([o]) => fits(o, l.id));
      if (ok) { roads.push([ok[0], l.id]); added = true; break; }
    }
    if (!added) break;
  }
  // every team is different: no level is a copy of another (same units, same bosses, in any order)
  const keyOf = (t: Foe[]) => t.map(([u, , b]) => u + (b > 1 ? '*' + b : '')).sort().join(',');
  const taken = new Set(levels.slice(0, n0).map((l) => keyOf(l.enemies)));
  const fresh = (make: () => Foe[]) => { for (let i = 0; i < 60; i++) { const t = make(); if (!taken.has(keyOf(t))) return t; } return null; };
  let bossNo = 0;
  for (const id of newIds) {
    const l = levels[id - 1], p = progOf(l), target = want(p);
    seed = (Math.floor(hash(l.x * 31 + 7, l.y * 17 + 3) * 4294967296) ^ 0x5bd1e995) >>> 0; // its own dice: changing one level never changes another
    const btype = bossOf.get(id);
    if (btype) { // every unit keeps its own health; only the boss gets its boss boost
      const lone = bossNo++ % 2 === 0;
      const t = fresh(() => {
        rnd(); // (the old boost roll: kept so every team stays the same)
        const u = hash(l.x * 13 + 1, l.y * 29 + 5); // the boost's own dice, fixed for this level
        if (lone) return [[btype, 1, bossRoll(u, btype, true, 3)]]; // a lone boss, no other units: x3 and up (x6+ about 1 in 10), the only kind a strong unit gets big boosts as
        const size = 3 + Math.floor(rnd() * 4), own = rnd() < 0.5; // a boss with a team: its own kind or the area's units
        const rest: Foe[] = Array.from({ length: size - 1 }, () => [own ? btype : unitFor(l.area, Math.max(p, 0.3)), 1, 1]);
        const slot = size >= 6 ? 4 : size >= 4 ? 3 : 1; // the boss stands in the back row's middle
        return [...rest.slice(0, slot), [btype, 1, bossRoll(u, btype, false)], ...rest.slice(slot)];
      })!;
      l.enemies = t; l.bosses = 1; taken.add(keyOf(t)); continue;
    }
    // ten different candidate teams; the one closest in strength to the levels around it is used (picked in the
    // battle simulator by tools/gap-teams.cjs, a quick guess until then)
    const kind = rnd(), weird = kind < 0.08 && p > 0.15 ? 'swarm' : kind < 0.15 && p > 0.2 && p < 0.45 ? 'elite' : kind < 0.21 && p > 0.3 ? 'odd' : 'normal';
    const make = (): Foe[] => {
      if (weird === 'swarm') { const u = unitFor(l.area, p); return Array.from({ length: 4 + Math.floor(rnd() * 3) }, () => [u, 1, 1]); } // a swarm of one unit
      if (weird === 'elite') { const strong = ALL_UNITS.filter((u) => (GATE[u] ?? 0) <= p + 0.25 && (GATE[u] ?? 0) >= 0.25); return Array.from({ length: 2 + Math.floor(rnd() * 2) }, () => [pick(strong), 1, 1] as Foe); } // two or three strong units
      if (weird === 'odd') return Array.from({ length: 3 + Math.floor(rnd() * 4) }, () => [pick(ALL_UNITS.filter((u) => (GATE[u] ?? 0) <= p + 0.1)), 1, 1]); // units from all over
      if (p < 0.2) { // near the portal: one to three units, mostly weak ones (a lone Goblin or Skeleton is still easy)
        const near = ['peasant', 'farmer', 'archer', 'peasant', 'farmer', 'archer', 'goblin', 'skeleton', 'apprentice', 'zombie'];
        return Array.from({ length: pick([1, 1, 2, 2, 2, 3]) }, () => [pick(near), 1, 1] as Foe);
      }
      const size = Math.min(pick(SIZES), p < 0.1 ? 4 : p < 0.18 ? 4 : p < 0.25 ? 5 : 6); // small teams near the portal // an ordinary level: 1-6 units that (mostly) fit the area
      return Array.from({ length: size }, () => [unitFor(l.area, p), 1, 1]);
    };
    const teams: Foe[][] = [];
    for (let c = 0; c < 40 && teams.length < 10; c++) { const t = fresh(make); if (t && !teams.some((x) => keyOf(x) === keyOf(t))) teams.push(t); }
    if (!teams.length) { // every small team was taken: a bigger team of weak units
      const weak = p < 0.12 ? ['peasant', 'farmer', 'archer'] : ALL_UNITS.filter((u) => (GATE[u] ?? 0) <= p);
      for (let n = 2; n <= 6 && !teams.length; n++) { const t = fresh(() => Array.from({ length: n }, () => [pick(weak), 1, 1] as Foe)); if (t) teams.push(t); }
    }
    const key = `${l.x},${l.y}`, want2 = target + (weird === 'normal' ? 0 : Math.log(1.3));
    let i = GAP_PICK[key] ?? -1;
    if (!(i >= 0 && i < teams.length) || taken.has(keyOf(teams[i]))) {
      i = teams.map((t, j) => [Math.abs(Math.log(teamPower(t)) - want2), j]).filter(([, j]) => !taken.has(keyOf(teams[j]))).sort((a, b) => a[0] - b[0])[0]?.[1] ?? 0;
    }
    l.enemies = teams[i]; taken.add(keyOf(teams[i]));
    GAP_CANDS.set(key, { kind: weird, teams });
  }
  // the levels right by the portal stay easy: small teams of the weakest units (each still different)
  const EASY = [['zombie'], ['apprentice'], ['peasant', 'skeleton'], ['archer', 'skeleton'], ['goblin', 'farmer'], ['apprentice', 'peasant'], ['zombie', 'peasant'], ['goblin', 'archer'], ['apprentice', 'farmer']]; // one or two weak units (no Foragers: one heals to full every turn)
  for (const l of levels.slice(n0).filter((x) => !x.bosses && progOf(x) < 0.08).sort((a, b) => progOf(a) - progOf(b))) {
    const t = EASY.map((e) => e.map((u) => [u, 1, 1] as Foe)).find((e) => !taken.has(keyOf(e)));
    if (!t) break;
    taken.delete(keyOf(l.enemies)); l.enemies = t; taken.add(keyOf(t)); GAP_CANDS.delete(`${l.x},${l.y}`);
  }
  for (const [l, area] of reArea) {
    const nm = GAP_NAMES[area], r = Math.floor(used[area] / nm.length);
    l.name = nm[used[area]++ % nm.length] + ['', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X'][Math.min(9, r)];
    l.area = area; l.theme = AREAS[area].theme;
  }
}
/** The candidate teams of each level in the gaps (by its spot "x,y"), for tools/gap-teams.cjs. */
export const GAP_CANDS = new Map<string, { kind: string; teams: Foe[][] }>();

/** The pirate ship out at sea (hull left edge, waterline) and the rocks sticking out of the sea. */
export const SHIP = { x: 320, y: 214 };
export const ROCKS: [number, number][] = [[238, 219], [272, 221], [368, 220], [390, 217]];
/** Fresh names that fit each area (no water or sea words), for levels whose old name didn't fit their spot. */
const FIT_NAMES: Record<AreaId, string[]> = {
  meadow: ['Buttercup Lane', 'Hedgehog Hedge', 'Kite Hill', 'Lavender Lane', 'Sunflower Bend', 'Haystack Hill', 'Butterfly Glade', 'Thistle Patch', 'Robin Hedge', 'Skylark Rise', 'Ladybird Lawn', 'Clover Patch'],
  forest: ['Acorn Glade', 'Squirrel Run', 'Birch Grove', 'Mushroom Ring', 'Woodpecker Trail', 'Deer Path', 'Shady Grove', 'Bracken Bend', 'Pinecone Path', 'Antler Glade'],
  farm: ['Goose Green', 'Pig Sty', 'Tractor Track', 'Apple Cart', 'Sheaf Yard', 'Plough Lane', 'Henhouse Yard', 'Milk Churn Lane', 'Hay Wagon', 'Muddy Boots Lane'],
  hills: ['Grumble Gulch', 'Slingshot Ridge', 'Snarl Rock', 'Grubby Gap', 'Rusty Spear Pass', 'Goblin Steps', 'Gnasher Rock', 'Muck Hollow', 'Stinky Ledge', 'Warpaint Rock'],
  church: ['Lantern Walk', 'Quiet Garden', 'Choir Steps', "Hermit's Path", 'Bell Garden', 'Novice Walk', 'Candle Hill', 'Psalter Path', 'Incense Lane', 'Blessed Steps'],
  beach: ['Hot Sand Path', 'Coconut Grove', 'Palm Shade', 'Sun-Baked Dunes', 'Bleached Bones', 'Beach Hut Row', 'Sandcastle Hill', 'Cactus Dune', 'Old Rum Cache', 'Sandy Hollow', 'Treasure Map Dune', 'Sun Path', 'Pirate Lookout', 'Palm Grove', 'Warm Sands', 'Dusty Dune', 'Sea Breeze Hill', 'Sandy Crossroads', 'Buried Chest', 'Coconut Hill', 'Parrot Perch', 'Sunburn Ridge', 'Cutlass Dune', 'Peg Leg Path', 'Sandy Steps', 'Desert Palm', 'Sun Dial Dune', 'Rum Barrel Hill', 'Bandana Dune', 'Golden Sands'],
  cemetery: ['Haunted Hollow', 'Cracked Tomb', 'Raven Roost', 'Lost Souls Lane', 'Candle Graves', 'Creaky Gate', 'Skull Pile', 'Wraith Walk', 'Shadow Grave', 'Howling Crypt', 'Withered Grove', 'Gloom Path'],
  castle: ['Royal Orchard', "Herald's Path", 'Jousting Field', "Squire's Yard", 'Banner Gate', 'Watchtower Road', 'Crown Path', 'Shield Wall', "Archer's Walk", 'Noble Lane'],
};

/** The newest levels: their spots, where they are, their names. */
const MORE_SPOTS: [number, number, Place, string][] = [
  [175, 31, 'church', 'Church Pews'], [186, 31, 'church', 'Altar'], [180, 21, 'church', 'Bell Loft'],
  [352, 108, 'castle', 'West Tower'], [391, 108, 'castle', 'East Tower'], [362, 113, 'castle', 'Great Hall'], [381, 113, 'castle', 'Royal Vault'], [372, 104, 'castle', 'Battlements'],
  [189, 160, 'barn', 'Red Barn Floor'], [196, 160, 'barn', 'Horse Stalls'], [123, 162, 'barn', 'Milking Shed'], [130, 162, 'barn', 'Dusty Hayloft'],
  ...TENTS.map(([x, y], i) => [x, y + 3, 'tent', ["Warlord's Tent", 'Stolen Loot Tent', 'Smelly Goblin Bunks', "Witch Doctor's Tent"][i]] as [number, number, Place, string]),
  [155, 198, 'field', 'Potato Patch'], [163, 198, 'field', 'Beanstalk Rows'], [171, 198, 'field', 'Muddy Furrows'],
  [209, 176, 'field', 'Cabbage Field'], [219, 176, 'field', 'Onion Patch'], [124, 177, 'field', 'Golden Wheat'], [132, 177, 'field', 'Beetroot Rows'],
  [SHIP.x + 8, SHIP.y - 3, 'ship', 'Gangplank'], [SHIP.x + 18, SHIP.y - 3, 'ship', 'Main Deck'], [SHIP.x + 28, SHIP.y - 3, 'ship', 'Cannon Deck'],
  ...ROCKS.map(([x, y], i) => [x, y - 2, 'rock', ['Seal Rock', 'Skull Rock', 'Gull Rock', 'Lonely Rock'][i]] as [number, number, Place, string]),
];
const PLACE_POOL: Record<Place, string[]> = {
  church: ['apprentice', 'apprentice', 'wizard', 'wizard', 'angel'], castle: ['guard', 'guard', 'knight', 'crossbowman', 'king'],
  barn: ['farmer', 'scarecrow', 'peasant', 'forager', 'farmer'], field: ['scarecrow', 'scarecrow', 'scarecrow', 'farmer'],
  river: ['frogman', 'frogman', 'frogman', 'shellwarrior', 'goblin'], sea: ['pirate', 'frogman', 'shellwarrior', 'pirate'],
  rock: ['pirate', 'shellwarrior', 'frogman'], ship: ['pirate', 'pirate', 'pirate', 'skeleton', 'zombie'], tent: ['goblin', 'goblin', 'goblin', 'archer', 'goblin'],
};
const PLACE_THEME: Record<Place, Theme> = { church: 'chapel', castle: 'castle', barn: 'barn', field: 'farm', river: 'riverisle', sea: 'island', rock: 'rocks', ship: 'ship', tent: 'tent' };
/** The new units join the areas they live in (only for the newest levels, so older teams stay the same). */
const MORE_POOL: Partial<Record<AreaId, string[]>> = { farm: ['scarecrow', 'scarecrow'], meadow: ['scarecrow'], beach: ['pirate', 'pirate'], forest: ['frogman'], hills: ['frogman'] };

/** The newest batch of levels: dots in the buildings (castle, church, barns), on the farm fields, along the river,
 *  out at sea, on sea rocks and on the pirate ship, plus more dots squeezed into the longer stretches of trail.
 *  Each joins the nearest trails; each gets its own team about as strong as the levels around it. */
function addMoreLevels(levels: Level[], roads: [number, number][]) {
  const n0 = levels.length;
  const P = (id: number): { x: number; y: number } => (id === 0 ? HOME : levels[id - 1]);
  const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
  const X = (a: number, b: number, c: number, d: number) => {
    if (a === c || a === d || b === c || b === d) return false;
    const o = (A: { x: number; y: number }, B: { x: number; y: number }, C: { x: number; y: number }) => Math.sign((B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x));
    return o(P(a), P(b), P(c)) !== o(P(a), P(b), P(d)) && o(P(c), P(d), P(a)) !== o(P(c), P(d), P(b));
  };
  const add = (x: number, y: number, name: string, place?: Place) => {
    const area = areaAt(x, y);
    levels.push({ id: levels.length + 1, x, y, name, area, theme: place ? PLACE_THEME[place] : AREAS[area].theme, enemies: [], reward: 0, gems: 0, difficulty: 'Medium', est: 0, bosses: 0, place, inside: place === 'church' || place === 'castle' || place === 'barn' || place === 'tent' });
    return levels.length;
  };
  // 1) the special spots, the river and the sea
  const special: number[] = [];
  for (const [x, y, place, name] of MORE_SPOTS) special.push(add(x, y, name, place));
  const RIVER_NAMES = ['Reed Islet', 'Frog Isle', 'Willow Islet', 'Otter Island', 'Lily Isle', 'Kingfisher Islet', 'Mossy Islet', 'Duckling Isle', 'Cattail Islet', 'Pebble Isle', 'Heron Islet', 'Minnow Isle', 'Beaver Islet', 'Turtle Isle', 'Dragonfly Islet', 'Snail Isle'];
  const river: number[] = [];
  for (let y = 12; y < 206; y++) {
    const x = Math.round(riverX(y));
    if (levels.some((l) => dist(l, { x, y }) < 8)) continue;
    if (river.length && dist(P(river[river.length - 1]), { x, y }) < 11) continue;
    river.push(add(x, y, RIVER_NAMES[river.length % RIVER_NAMES.length] + (river.length >= RIVER_NAMES.length ? ' II' : ''), 'river'));
  }
  const SEA_NAMES = ['Coconut Isle', 'Tiny Atoll', 'Shark Fin Isle', 'Castaway Cay', 'Lonely Palm', 'Treasure Isle', 'Pearl Atoll', 'Crab Islet', 'Sunset Isle', 'Mermaid Isle', 'Gull Islet', 'Driftwood Isle'];
  const sea: number[] = [];
  for (let x = 222; x < 396; x += 10) {
    const y = 220 + Math.round(Math.sin(x / 13) * 1.5);
    if (y < seaY(x) + 4 || levels.some((l) => dist(l, { x, y }) < 7) || (x > SHIP.x - 4 && x < SHIP.x + 40)) continue;
    sea.push(add(x, y, SEA_NAMES[sea.length % SEA_NAMES.length], 'sea'));
  }
  // joining them up: chains along the river and the sea, the rooms of a building one to the next, and each one to
  // the closest dots around it (a clear line if there is one)
  const has = (a: number, b: number) => roads.some(([c, d]) => (c === a && d === b) || (c === b && d === a));
  const link = (a: number, b: number) => { if (a !== b && !has(a, b)) roads.push([a, b]); };
  const nearest = (id: number, ok: (o: Level) => boolean, k: number, max: number) => {
    const c = levels.filter((o) => o.id !== id && ok(o) && dist(o, P(id)) < max).sort((p, q) => dist(p, P(id)) - dist(q, P(id)));
    const clear = c.filter((o) => !roads.some(([e, f]) => X(id, o.id, e, f)));
    return [...clear, ...c.filter((o) => !clear.includes(o))].slice(0, k).map((o) => o.id);
  };
  for (let i = 1; i < river.length; i++) if (dist(P(river[i]), P(river[i - 1])) < 26) link(river[i - 1], river[i]);
  const water = [...sea, ...special.filter((id) => levels[id - 1].place === 'rock' || levels[id - 1].place === 'ship')].sort((a, b) => P(a).x - P(b).x);
  for (let i = 1; i < water.length; i++) if (dist(P(water[i]), P(water[i - 1])) < 30) link(water[i - 1], water[i]);
  const ground = (o: Level) => o.id <= n0;
  for (const id of river) { // a dot on each bank
    const rx = riverX(P(id).y);
    for (const side of [-1, 1]) for (const o of nearest(id, (o) => ground(o) && Math.sign(o.x - rx) === side, 1, 26)) link(id, o);
  }
  for (const id of water) for (const o of nearest(id, (o) => ground(o) && o.y < seaY(o.x), 1, 30)) link(id, o); // to the beach
  const byPlace = new Map<string, number[]>();
  for (const id of special) { const l = levels[id - 1]; if (l.place === 'rock' || l.place === 'ship') continue; const k = l.place + ':' + Math.round(l.x / 40); byPlace.set(k, [...(byPlace.get(k) ?? []), id]); }
  for (const ids of byPlace.values()) {
    for (let i = 1; i < ids.length; i++) link(ids[i - 1], ids[i]);
    for (const o of nearest(ids[0], ground, 2, 40)) link(ids[0], o); // the first room joins the trails outside
    if (ids.length > 2) for (const o of nearest(ids[ids.length - 1], ground, 1, 40)) link(ids[ids.length - 1], o);
  }
  // 2) more dots along the longer stretches of trail (between two plain dots), evenly spread
  const GAP = 4.6;
  const free = (q: { x: number; y: number }) => q.x > 6 && q.x < MW - 6 && q.y > 6 && q.y < MH - 8 && q.y < seaY(q.x) - 4 &&
    !(q.y < 214 && Math.abs(q.x - riverX(q.y)) < 5.5) && dist(q, HOME) > 9 && !SOLID.some(([bx, by, w, h]) => q.x > bx - 2 && q.x < bx + w + 2 && q.y > by - 2 && q.y < by + h + 2) &&
    levels.every((l) => dist(l, q) >= GAP);
  const TRAIL_NAMES: Record<AreaId, string[]> = {
    meadow: ['Grass Path', 'Daisy Step', 'Clover Bend', 'Sunny Path', 'Bee Path'], farm: ['Cart Track', 'Fence Path', 'Hay Path', 'Furrow Walk', 'Gate Path'],
    forest: ['Leafy Path', 'Root Path', 'Pine Path', 'Fern Step', 'Moss Path'], hills: ['Rocky Step', 'Goat Track', 'Crag Path', 'Pebble Step', 'Ridge Path'],
    church: ['Pilgrim Step', 'Candle Path', 'Psalm Path', 'Prayer Path', 'Hymn Walk'], beach: ['Sandy Step', 'Shell Path', 'Dune Path', 'Driftwood Step', 'Surf Path'],
    cemetery: ['Grave Path', 'Bone Step', 'Fog Path', 'Crow Path', 'Ghost Walk'], castle: ['Royal Step', 'Banner Path', 'Guard Path', 'Wall Walk', 'Tower Path'],
  };
  const tn: Record<string, number> = {};
  const old = roads.filter(([a, b]) => a <= n0 && b <= n0);
  for (const r of old) {
    const [a, b] = r, A = P(a), B = P(b), L = dist(A, B), k = Math.floor(L / 8) - 1;
    if (k < 1 || blocked(A, B, SOLID2)) continue;
    const pts = Array.from({ length: k }, (_, i) => ({ x: Math.round(A.x + ((B.x - A.x) * (i + 1)) / (k + 1)), y: Math.round(A.y + ((B.y - A.y) * (i + 1)) / (k + 1)) }));
    if (!pts.every(free)) continue;
    const ids = pts.map((q) => { const area = areaAt(q.x, q.y), nm = TRAIL_NAMES[area], c = tn[area] = (tn[area] ?? 0) + 1; return add(q.x, q.y, nm[(c - 1) % nm.length] + ' ' + Math.ceil(c / nm.length)); });
    const i = roads.indexOf(r); roads.splice(i, 1);
    [a, ...ids, b].forEach((id, j, all) => { if (j) roads.push([all[j - 1], id]); });
  }
  // 3) teams: about as strong as the plain levels joined to it, from units that live there (each team different)
  const keyOf = (t: Foe[]) => t.map(([u, , b]) => u + (b > 1 ? '*' + b : '')).sort().join(',');
  const taken = new Set(levels.slice(0, n0).map((l) => keyOf(l.enemies)));
  const lp = (l: Level) => Math.log(teamPower(l.enemies));
  const progOf = (p: { x: number; y: number }) => { const dh = dist(p, HOME), dc = dist(p, CASTLE); return dh / (dh + dc); };
  const fresh = levels.slice(n0);
  for (let pass = 0; pass < 4; pass++) for (const l of fresh) { // newest levels next to each other: done once their neighbours have teams
    if (l.enemies.length) continue;
    const nb = roads.filter((r) => r.includes(l.id)).map((r) => (r[0] === l.id ? r[1] : r[0])).filter((o) => o > 0 && !levels[o - 1].bosses && levels[o - 1].enemies.length);
    if (!nb.length && pass < 3) continue;
    const target = nb.length ? nb.reduce((s, o) => s + lp(levels[o - 1]), 0) / nb.length : Math.log(teamPower([['peasant', 1, 1], ['peasant', 1, 1]]));
    let seed = (Math.floor(hash(l.x * 41 + 9, l.y * 23 + 1) * 4294967296) ^ 0x2545f491) >>> 0;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const p = progOf(l), pool0 = l.place ? PLACE_POOL[l.place] : [...POOL[l.area], ...(MORE_POOL[l.area] ?? [])];
    const pool = pool0.filter((u) => (GATE[u] ?? 0) <= p + 0.12);
    const use = pool.length ? pool : [pool0.slice().sort((a, b) => (GATE[a] ?? 0) - (GATE[b] ?? 0))[0]];
    let best: Foe[] | null = null, bd = Infinity;
    for (let c = 0; c < 60; c++) {
      const t: Foe[] = Array.from({ length: 1 + Math.floor(rnd() * 6) }, () => [use[Math.floor(rnd() * use.length)], 1, 1]);
      if (taken.has(keyOf(t)) || t.filter((e) => e[0] === 'scarecrow').length > 1) continue; // Scarecrows are rare: one at most
      const d = Math.abs(Math.log(teamPower(t)) - target); if (d < bd) { bd = d; best = t; }
    }
    if (!best) { const u2 = use.filter((u) => u !== 'scarecrow'); const v = u2.length ? u2 : ['farmer']; for (let n = 2; n <= 6 && !best; n++) for (let o = 0; o < v.length && !best; o++) { const t: Foe[] = Array.from({ length: n }, (_, i) => [i ? v[(i + o) % v.length] : use[0], 1, 1]); if (!taken.has(keyOf(t))) best = t; }
      if (!best) best = Array.from({ length: 6 }, (_, i) => [i ? v[i % v.length] : use[0], 1, 1] as Foe); } // never more than 6 units
    l.enemies = best; taken.add(keyOf(best));
  }
  // 4) 30 of the newest levels get a boss: one of their own units, picked at random (but always the same), boosted
  //    like any boss (x1.5-x10, big ones rare). Never one that would block the way to other levels.
  const bossIds = new Set(levels.filter((l) => l.bosses).map((l) => l.id));
  const open = (ids: Set<number>) => {
    const seen = new Set([0]), q = [0];
    while (q.length) { const a = q.shift()!; for (const [x, y] of roads) { const b = x === a ? y : y === a ? x : -1; if (b >= 0 && !seen.has(b)) { seen.add(b); if (!ids.has(b)) q.push(b); } } }
    return seen.size;
  };
  const reach0 = open(new Set(bossIds)); // levels you can walk to without beating any boss first
  const pickable = fresh.filter((l) => progOf(l) > 0.1).sort((a, b) => hash(a.x * 7 + 3, a.y * 11 + 5) - hash(b.x * 7 + 3, b.y * 11 + 5));
  let made = 0;
  for (const l of pickable) {
    if (made >= 30) break;
    if ([...bossIds].some((b) => dist(levels[b - 1], l) < 12) || open(new Set([...bossIds, l.id])) < reach0) continue;
    const u = hash(l.x * 13 + 7, l.y * 5 + 2), i = Math.floor(hash(l.x + 99, l.y + 7) * l.enemies.length), type = l.enemies[i][0];
    const boss: Foe = [type, 1, bossRoll(u, type, l.enemies.length === 1, l.enemies.length === 1 ? 3 : 1.5)];
    if (made % 2) boss[3] = 1; // only half the bosses buff their team
    const rest = l.enemies.filter((_, j) => j !== i), m = l.enemies.length, slot = m >= 6 ? 4 : m >= 4 ? 3 : m === 3 ? 1 : 0;
    l.enemies = [...rest.slice(0, slot), boss, ...rest.slice(slot)]; l.bosses = 1;
    bossIds.add(l.id); made++;
  }
  // 5) every level's name must fit where its dot really is: no pond, brook or spring where the map has no water,
  //    no bay, surf or shoal far from the sea, and no name from another part of the map. Those get a new name that fits.
  const WATER = /Pond|Lake|Lily|Brook|Spring|Stream|Creek|Pool|Marsh|Reed|Waterfall|Rapids|Otter|Kingfisher|Duck|Frog|Bank\b|Fishing/;
  const SEA = /Shore|Bay|Cove|Lagoon|Shoal|Wreck|Surf|Kelp|Starfish|Pearl|Barnacle|Anchor|Lighthouse|Tide|Pier|Seagull|Gull\b|Gull |Crab|Rowboat|Driftwood|Salty|Harbou?r|Dock/;
  const seaGap = (x: number, y: number) => (x < 205 ? 99 : Math.max(0, seaY(x) - y));
  const wet = (x: number, y: number) => (y < 216 && Math.abs(x - riverX(y)) < 14) || seaGap(x, y) < 12;
  const taken2 = new Set(levels.map((l) => l.name.replace(/ (II|III|IV|V|VI|VII|VIII|IX|X|\d+)$/, '')));
  const fresh2 = (a: AreaId) => { const n = FIT_NAMES[a].find((x) => !taken2.has(x)) ?? FIT_NAMES[a][0] + ' ' + (taken2.size % 7 + 2); taken2.add(n); return n; };
  for (const l of levels) {
    if (l.place || l.id === levels.length || l.theme === 'bridge') continue;
    const real = areaAt(l.x, l.y);
    const wrong = real !== l.area || (WATER.test(l.name) && !wet(l.x, l.y)) || (SEA.test(l.name) && seaGap(l.x, l.y) > 25);
    if (!wrong) continue;
    l.name = fresh2(real); l.area = real; l.theme = AREAS[real].theme;
  }
  // levels in the castle's area but outside its walls fight on the castle fields (the castle far behind), not in its yard
  for (const l of levels) if (!l.place && l.theme === 'castle' && l.id !== levels.length) l.theme = 'castlefield';
  // castle field levels with names from inside the castle (halls, towers, walls) get outdoor names
  const FIELD_NAMES = ['Castle Meadow', "Knight's Field", "Squire's Lawn", 'Crown Field', "Herald's Lawn", 'Pennant Field', 'Lance Field', 'Royal Pasture', 'Grey Field', 'Watch Hill', 'Tourney Green', 'Shield Hill', 'Misty Field', 'Hoofprint Lane', 'Banner Hill', 'Stone Cross Field'];
  let fi = 0;
  for (const l of levels) {
    if (l.theme !== 'castlefield' || l.id === levels.length) continue;
    const m = /^(Wall Walk|Tower Path) (\d+)$/.exec(l.name);
    if (m) l.name = (m[1] === 'Wall Walk' ? 'Castle Lane ' : 'Field Track ') + m[2];
    else if (/Wall|Tower|Throne|Hall|Armory|Treasure|Kitchen|Rampart|Arrow Slit|Battlement|Vault|Moat/.test(l.name)) l.name = FIELD_NAMES[fi++ % FIELD_NAMES.length];
  }
  // the King only ever stands inside the castle (its courtyard levels); anywhere else a Knight takes his place
  for (const l of levels) if (l.theme !== 'castle') for (const e of l.enemies) if (e[0] === 'king') e[0] = 'knight';
  // 6) a Scarecrow always stands in the middle of the front row (or in front, with 1-2 units); a boss keeps its spot
  for (const l of levels) {
    const i = l.enemies.findIndex((e) => e[0] === 'scarecrow' && e[2] <= 1); if (i < 0) continue;
    let to = l.enemies.length >= 3 ? 1 : 0; if (l.enemies[to][2] > 1) to = to ? 0 : 1;
    if (to !== i && to < l.enemies.length && l.enemies[to][2] <= 1) [l.enemies[i], l.enemies[to]] = [l.enemies[to], l.enemies[i]];
  }
}
/** Boss levels: one at a landmark in every area of the map and one on a bridge, plus two rare levels with two
 *  bosses. A boss is one of the level's own units, 1.2x-1.6x as big, with its health and damage boosted by a random
 *  x1.5 to x6 (purely random). Only levels with 3+ enemies. */
function placeBosses(levels: Level[], roads: [number, number][]) {
  const n = levels.length;
  /** true if every level can still be reached from the portal without beating a boss (bosses are optional) */
  const open = (bossIds: Set<number>) => {
    const seen = new Set([0]), q = [0];
    while (q.length) { const a = q.shift()!; for (const [x, y] of roads) { const b = x === a ? y : y === a ? x : -1; if (b >= 0 && !seen.has(b)) { seen.add(b); if (!bossIds.has(b)) q.push(b); } } }
    return seen.size === n + 1;
  };
  // where, landmark x/y, how many bosses, minions (the rest of the team is the boss's own kind), a set boss unit
  const SPOTS: [AreaId | 'bridge' | 'random' | 'door', number, number, number, boolean, string?][] = [
    ['door', 0, 0, 1, true, 'knight'], // the Castle Door, the last level: a boss Knight and 5 Knights
    ['meadow', HOME.x, HOME.y, 1, true, 'peasant'], // a Peasant boss close to the portal
    ['farm', 186, 156, 1, true], ['forest', 55, 90, 1, false], ['hills', 150, 124, 1, true], ['church', 182, 30, 1, false],
    ['beach', 292, 200, 1, true], ['beach', 262, 176, 1, true, 'shellwarrior'], ['cemetery', 315, 50, 2, false], ['castle', 352, 110, 2, false],
    ['bridge', 0, 0, 1, true, 'goblin'], ['random', 0, 0, 1, true]];
  const used = new Set<number>();
  for (const [where, x, y, count, minions, forced] of SPOTS) {
    const ok = where === 'door' ? [levels[n - 1]] : levels.filter((l) => l.id > (where === 'meadow' ? 3 : 10) && l.id < n && !used.has(l.id) && l.enemies.length >= 3 && [...used].every((u) => Math.abs(u - l.id) > 2)
      && (where === 'random' ? l.id > 35 && l.theme !== 'bridge' && [...used].every((u) => Math.abs(u - l.id) > 4)
        : where === 'bridge' ? l.theme === 'bridge' && l.enemies.some((e) => e[0] === 'goblin') : l.area === where && l.theme !== 'bridge')
      && open(new Set([...used, l.id]))); // never block the way to other levels
    if (!ok.length) continue;
    // the bridge boss is a Goblin on a goblin bridge, mid-trail; one more lands on a random (but always the same) level; the others at their landmark
    const l = where === 'random' ? ok[Math.floor(Math.abs((Math.sin(4242.17) * 43758.5453) % 1) * ok.length)]
      : ok.sort((a, b) => (where === 'bridge' ? Math.abs(a.id - n * 0.55) - Math.abs(b.id - n * 0.55) : Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y)))[0];
    used.add(l.id);
    // which units become bosses: picked by the level number, so it's always the same ones
    const idx = l.enemies.map((_, i) => i).sort((a, b) => ((a * 7 + l.id * 13) % 11) - ((b * 7 + l.id * 13) % 11)).slice(0, count);
    // health and damage boost: random but fixed for that level, x1.5-x10 (big ones rare; with teammates, strong units
    // stop at x4); the Shell Warrior boss always gets x5
    const r = (Math.sin(l.id * 57.131 + 3.3) * 31987.211) % 1, rr = Math.abs(r);
    const roll = (type: string) => (forced === 'shellwarrior' ? 5 : bossRoll(rr, type, false));
    const mult = roll(forced ?? l.enemies[idx[0]][0]);
    if (minions) {
      // a boss with its minions: the boss and a bigger team of normal units of the same kind (e.g. a boss Knight and 5 Knights)
      const t = l.id / n, [type0, k] = l.enemies[idx[0]], type = forced ?? type0, size = t > 0.45 ? 6 : Math.min(6, l.enemies.length + 2);
      l.enemies = [[type, k, mult], ...Array.from({ length: size - 1 }, () => [type, k, 1] as Foe)];
    } else for (const i of idx) l.enemies[i][2] = roll(l.enemies[i][0]);
    l.bosses = count;
    // bosses stand in the back row, in its middle whenever it has one (4 units: slot 3 alone; 6 units: slot 4)
    const m = l.enemies.length, slots = m >= 6 ? [4, 3, 5] : m === 5 ? [3, 4] : m === 4 ? [3, 1] : m === 3 ? [1, 0] : [0, 1];
    const bosses = l.enemies.filter((e) => e[2] > 1), rest = l.enemies.filter((e) => e[2] <= 1), out: Foe[] = new Array(m);
    bosses.forEach((e, j) => { out[slots[j]] = e; });
    for (let i = 0; i < m; i++) if (!out[i]) out[i] = rest.shift()!;
    l.enemies = out;
  }
}

const BUILT = build();
// the river levels: every one is fought standing in the flowing river itself (no islands)
for (const l of BUILT.levels) if (l.place === 'river') l.theme = 'stream';
// the swamp (standing in murky water among lily pads, mushrooms and cattails): now some of the levels in the
// top-left forest, about one in three, always the same ones
for (const l of BUILT.levels) if (!l.place && !l.kind && l.area === 'forest' && l.theme === 'forest' && l.x < 110 && l.y < 140 && (l.id * 7) % 3 === 0) l.theme = 'bog';
{ // and they're named like swamps
  const SWAMP_NAMES = ['Murky Swamp', 'Cattail Marsh', 'Bog Hollow', 'Frog Mire', 'Toadstool Bog', 'Lily Swamp', 'Mossy Marsh', 'Sunken Hollow',
    'Willow Swamp', 'Muddy Fen', 'Gloomwater Bog', 'Reed Marsh', 'Mire Path', 'Fogwater Swamp', 'Leech Bog', 'Bogroot Hollow',
    'Stillwater Fen', 'Swampy Glade', 'Mushroom Mire', 'Slime Marsh', 'Croaking Bog', 'Deep Swamp'];
  BUILT.levels.filter((l) => l.theme === 'bog' && !l.place && l.area === 'forest').forEach((l, i) => { l.name = SWAMP_NAMES[i % SWAMP_NAMES.length] + (i >= SWAMP_NAMES.length ? ' II' : ''); });
}
// The enemies in a level aren't all the same level: each normal enemy's health scale is spread out at random (fixed
// for that level and spot, about 0.6x-1.65x), keeping the team's total health the same, so its Estimated Level holds.
for (const l of BUILT.levels) {
  const idx = l.enemies.map((_, i) => i).filter((i) => l.enemies[i][2] <= 1);
  if (idx.length < 2) continue;
  const f = idx.map((i) => Math.exp(0.5 * (2 * hash(l.id * 31 + i * 7, i * 13 + l.id * 3) - 1)));
  const hp = idx.map((i) => (UNIT_BY_ID.get(l.enemies[i][0])?.hp ?? 1) * l.enemies[i][1]);
  const sc = hp.reduce((a, b) => a + b, 0) / hp.reduce((a, h, j) => a + h * f[j], 0);
  idx.forEach((i, j) => { const e = l.enemies[i]; l.enemies[i] = [e[0], Math.max(0.01, Math.round(e[1] * f[j] * sc * 100) / 100), ...e.slice(2)] as Foe; });
}
// the extra levels, numbered after the whole trail (so every other level keeps its number), each joined to its level
{
  const N = BUILT.levels.length, bonus = { purple: 1.5, dark: 2, boat: 1 };
  SPECIAL.forEach((sp, i) => {
    const id = N + 1 + i, bosses = sp.enemies.filter((e) => e[2] > 1).length;
    const l: Level = { id, x: sp.x, y: sp.y, name: sp.name, area: sp.area, theme: sp.theme, enemies: sp.enemies.map((e) => [...e] as Foe), est: LEVEL_EST[id - 1] ?? sp.est, bosses, kind: sp.kind,
      difficulty: sp.kind === 'boat' ? 'Hard' : 'Extreme', reward: 0, gems: 0, ...(sp.kind === 'boat' ? { place: 'ship' as Place, loc: 'The Little Boat' } : {}) };
    l.reward = Math.round(coinsFor(l.est * EST_TO_OLD(N), l.difficulty) * bonus[sp.kind] / 5) * 5;
    l.gems = Math.round(gemsFor(l.est * EST_TO_OLD(N), l.difficulty, true) * bonus[sp.kind]);
    BUILT.levels.push(l); BUILT.roads.push([sp.link, id]);
  });
}
// the levels around the old church are out in its fields (only the church's own rooms are inside): each gets an
// outdoor name that fits the misty, firefly-lit church fields
{
  const NAMES = ['Church Fields', 'Firefly Meadow', 'Glowing Glade', 'Moonlit Field', 'Lantern Lane', 'Starlit Path', 'Misty Pasture', 'Whispering Field',
    'Candlelight Meadow', 'Pilgrim Path', 'Old Stone Cross', 'Holy Spring Field', 'Nightbloom Field', 'Twilight Field', 'Gravestone Green', 'Abbey Fields',
    'Bellsong Meadow', 'Wisp Field', 'Silver Dew Lawn', 'Moth Glade', 'Shimmer Field', 'Glowworm Bank', 'Psalm Meadow', 'Chapel Green',
    'Sacred Grove', 'Monks\' Orchard', 'Lavender Field', 'Dusk Meadow', 'Stone Circle', 'Halo Hill', 'Quiet Pasture', 'Angel\'s Rest',
    'Mossy Crosses', 'Prayer Field', 'Evensong Lawn', 'Cobbled Path', 'Glimmer Meadow', 'Hushed Field', 'Saint\'s Path', 'Owl Light Field',
    'Dewdrop Meadow', 'Willowisp Hollow', 'Rosary Field', 'Bluebell Hollow', 'Lantern Rest', 'Silent Pasture', 'Weeping Stone', 'Star Moss Glade',
    'Pale Moon Lawn', 'Thistle Field', 'Bramble Cross', 'Gloaming Field', 'Hallowed Path', 'Firefly Hollow', 'Sanctuary Meadow', 'Vesper Field',
    'Elder Grove', 'Clover Prayer Lawn', 'Wishing Spring', 'Candle Moss Bank', 'Moonflower Field', 'Quiet Stones'];
  let i = 0;
  for (const l of BUILT.levels) {
    if (l.area !== 'church' || l.theme !== 'church' || l.place || l.kind) continue;
    const n = NAMES[i % NAMES.length], r = Math.floor(i / NAMES.length); i++;
    l.name = r ? `${n} ${['', 'II', 'III'][r] ?? r + 1}` : n;
  }
}
// the last level (600) sits inside the castle walls, in the middle just above the gate, not up on the wall top
export const LAST_LEVEL = BUILT.levels.length - SPECIAL.length;
{ const l = BUILT.levels[LAST_LEVEL - 1]; if (l.name === 'Battlements') { l.x = 372; l.y = 118; } }
// the pirate ship's three levels, made harder and more cunning (worked out with the battle simulator): the Gangplank
// has a boss Pirate Captain with its crew, the Main Deck a Shell Warrior and a Wizard weakening your team while Pirates
// hit 4 times and a Skeleton keeps coming back, the Cannon Deck tough Zombies in front and two Crossbowmen behind
{
  const SHIP_TEAMS: Record<string, { est: number; enemies: Foe[] }> = {
  'Gangplank': { est: 688, enemies: [["zombie", 0.95, 1], ["pirate", 0.95, 1], ["zombie", 0.95, 1], ["skeleton", 0.95, 1], ["pirate", 0.95, 5, 1], ["pirate", 0.95, 1]] as Foe[] },
  'Main Deck': { est: 543, enemies: [["shellwarrior", 1.21, 1], ["pirate", 1.21, 1], ["skeleton", 1.21, 1], ["pirate", 1.21, 1], ["wizard", 1.21, 1], ["pirate", 1.21, 1]] as Foe[] },
  'Cannon Deck': { est: 577, enemies: [["zombie", 1.32, 1], ["skeleton", 1.32, 1], ["pirate", 1.32, 1], ["crossbowman", 1.32, 1], ["pirate", 1.32, 1], ["crossbowman", 1.32, 1]] as Foe[] },
  };
  const N = LAST_LEVEL;
  for (const l of BUILT.levels) {
    const t = l.place === 'ship' && !l.kind ? SHIP_TEAMS[l.name] : undefined; if (!t) continue;
    l.enemies = t.enemies.map((e) => [...e] as Foe); l.est = LEVEL_EST[l.id - 1] ?? t.est; l.bosses = l.enemies.filter((e) => e[2] > 1).length;
    l.difficulty = l.bosses ? 'Extreme' : 'Hard';
    l.reward = coinsFor(l.est * EST_TO_OLD(N), l.difficulty); l.gems = gemsFor(l.est * EST_TO_OLD(N), l.difficulty, true);
  }
}
// boss levels give more coins
for (const l of BUILT.levels) if (l.bosses) l.reward = Math.round((l.reward * 1.6) / 5) * 5;
// level 2 stood next to the portal and level 1 behind it: swap their spots (and trails) so 1 comes first
{
  const a = BUILT.levels.find((l) => l.id === 1), b = BUILT.levels.find((l) => l.id === 2);
  if (a && b) {
    [a.x, b.x] = [b.x, a.x]; [a.y, b.y] = [b.y, a.y]; [a.name, b.name] = [b.name, a.name];
    BUILT.roads = BUILT.roads.map(([p, q]) => [p === 1 ? 2 : p === 2 ? 1 : p, q === 1 ? 2 : q === 2 ? 1 : q] as [number, number]);
  }
  // the first dots sat on (or inside) the portal: move them a little further out around it
  const moveTo: Record<number, [number, number]> = { 1: [34, 209], 2: [40, 216], 3: [5, 197], 4: [36, 196], 7: [23, 184] };
  for (const l of BUILT.levels) { const m = moveTo[l.id]; if (m) [l.x, l.y] = m; }
}
export const LEVELS: Level[] = BUILT.levels;
export const ROADS: [number, number][] = BUILT.roads;
/** Map progress saved before there were 90 levels: the same spots, new numbers. */
export const upgradeWon = (old: number[]) => old.map((id) => BUILT.handId.get(id)).filter((id): id is number => !!id);
/** Map progress saved before the levels were numbered along the trail: the same spots, new numbers. */
export const renumberWon = (old: number[]) => old.map((id) => BUILT.newOf[id]).filter((id): id is number => !!id);
/** A level number from before the levels in the gaps were added (131 levels) -> its number now (same spot). */
export const levelV4 = (old: number) => BUILT.fin[old] ?? 0;
/** A level number from before the newest batch of levels -> its number now (same spot). */
export const levelV5 = (old: number) => BUILT.fin5[old] ?? 0;
export const v5Won = (old: number[]) => old.map(levelV5).filter((id) => id > 0);
/** A level number on the 594-level map (save version 5) -> the level on the same spot now (0 if that spot is gone). */
const SPOT_NOW = new Map(BUILT.levels.map((l) => [l.x * 1000 + l.y, l.id]));
export const levelV6 = (old: number) => {
  const k = SPOTS_V5[old - 1]; if (k === undefined) return 0;
  const at = SPOT_NOW.get(k); if (at) return at;
  const x = Math.floor(k / 1000), y = k % 1000; // a dot that moved (the barns got new dots): the nearest one now
  const near = BUILT.levels.filter((l) => Math.hypot(l.x - x, l.y - y) < 8).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
  return near?.id ?? 0;
};
export const v6Won = (old: number[]) => old.map(levelV6).filter((id) => id > 0);
/** How many levels there were before the newest batch. */
export const LEVELS_V4 = BUILT.fin5.length - 1 - BUILT.levels.filter((l) => !l.v4).length;
/** Trails that go into a building, or pass over one: drawn see-through and blinking. */
export const ghostRoad = (a: number, b: number) => {
  const A = node(a), B = node(b);
  return (a > 0 && !!levelById(a).inside) || (b > 0 && !!levelById(b).inside) || blocked(A, B, SOLID2);
};
/** Map progress saved with 131 levels: the same spots, new numbers. */
export const v4Won = (old: number[]) => old.map(levelV4).filter((id) => id > 0);

// ---------------- the secret levels ----------------
// Two levels nobody can see, behind the portal. Double tap just behind the portal for the first; beat it, and a
// double tap just below that one opens the second: the Portal Nemesis in the Hidden Tumor.
export const SECRET1 = 9001, SECRET2 = 9002;
/** Random level-1000 teams for the first secret level (one is picked each time you open it): higher-level units,
 *  big bosses, whole teams of bosses, or a mix. Each worked out with the battle simulator to come to about 1000. */
export const SECRET1_TEAMS: Foe[][] = [
  [['zombie', 154, 1], ['scarecrow', 154, 1], ['pirate', 154, 1], ['wizard', 154, 1]],
  [['farmer', 1, 79.3], ['frogman', 1, 1]],
  [['knight', 1, 11.8, 1], ['peasant', 1, 11.8, 1], ['angel', 1, 11.8, 1], ['wizard', 1, 11.8, 1]],
  [['crossbowman', 1, 2.7], ['guard', 175, 1], ['frogman', 175, 1], ['shellwarrior', 175, 1], ['pirate', 175, 1], ['pirate', 175, 1]],
  [['zombie', 59.9, 1], ['scarecrow', 59.9, 1], ['skeleton', 59.9, 1], ['archer', 59.9, 1]],
  [['knight', 1, 35.9], ['zombie', 1, 1], ['zombie', 1, 1], ['farmer', 1, 1]],
  [['wizard', 1, 3.81], ['knight', 478, 1], ['apprentice', 478, 1]],
  [['guard', 1, 30.6, 1], ['wizard', 1, 30.6, 1]],
  [['frogman', 120, 1], ['shellwarrior', 120, 1], ['angel', 120, 1]],
  [['pirate', 1, 4.15], ['skeleton', 328, 1], ['king', 328, 1], ['apprentice', 328, 1]],
  [['guard', 1, 49.3], ['peasant', 1, 1], ['pirate', 1, 1]],
  [['frogman', 136, 1], ['goblin', 136, 1], ['skeleton', 136, 1], ['peasant', 136, 1]],
];
/** each team's real Estimated Level Difficulty (worked out with the battle simulator, same order as the teams) */
const SECRET1_EST = [1014, 974, 996, 1008, 817, 980, 1000, 1013, 975, 980, 985, 978];
/** The Portal Nemesis's boss boost: past about level 3,000 the Estimated Level scale stops growing (whatever the
 *  boost, it wins in one hit), so the level is labelled 10,000 and the boss gets x10,000 health and damage */
export const NEMESIS_BOOST = 10000;
const P1: Foe = ['peasant', 1, 1];
export const SECRET_LEVELS: Level[] = [
  { id: SECRET1, x: 12, y: 211, name: 'Beyond the Portal', loc: 'Behind the Portal', secret: 1, area: 'meadow', theme: 'chapel', enemies: SECRET1_TEAMS[0], reward: 2000, gems: 80, difficulty: 'Extreme', est: SECRET1_EST[0], bosses: 0 },
  { id: SECRET2, x: 12, y: 216.5, name: 'Hidden Tumor', loc: 'Hidden Tumor', secret: 2, area: 'meadow', theme: 'castle', enemies: [P1, P1, P1, P1, ['nemesis', 1, NEMESIS_BOOST, 1], P1], reward: 10000, gems: 300, difficulty: 'Extreme', est: 2067, bosses: 1 }, // (its real Estimated Level Difficulty, from the battle simulator)
];
/** A new random team for the first secret level. */
export function rollSecret1() { const l = SECRET_LEVELS[0], i = Math.floor(Math.random() * SECRET1_TEAMS.length); l.enemies = SECRET1_TEAMS[i].map((e) => [...e] as Foe); l.est = SECRET1_EST[i]; l.bosses = l.enemies.filter((e) => e[2] > 1).length; return l; }
export const secretLevel = (id: number) => SECRET_LEVELS.find((l) => l.id === id);

/** The level with this number (map levels sit at their number; Level Editor ones are at the end). */
export const levelById = (id: number): Level => (LEVELS[id - 1]?.id === id ? LEVELS[id - 1] : LEVELS.find((l) => l.id === id)!);
export const node = (id: number): MapNode => (id === 0 ? HOME : secretLevel(id) ?? levelById(id));
/** What the level popup says the level is in: the building or spot for special levels, else the map area
 *  (the castle's area outside its walls is the Castle Fields). */
const PLACE_AREA: Record<Place, string> = { church: 'Old Church', castle: 'Royal Castle', barn: 'Farm Barn', field: 'Farm Fields', river: 'River Island', sea: 'Ocean Island', rock: 'Sea Rocks', ship: 'Pirate Ship', tent: 'Goblin Camp' };
/** A farm field level's crop, from its name (Golden Wheat: wheat...); none for other levels. */
export const cropOf = (l: Level): Crop | undefined => {
  if (l.place !== 'field') return undefined;
  const n = l.name.toLowerCase();
  return n.includes('wheat') ? 'wheat' : n.includes('beet') ? 'beet' : n.includes('potato') ? 'potato' : n.includes('bean') ? 'bean' : n.includes('cabbage') ? 'cabbage' : n.includes('onion') ? 'onion' : 'mud';
};
/** A church-fields level's spot: next to the Dark Cemetery (dim, at dusk), right by the old church, out in the
 *  middle fields, or very far from both (the last three in daytime). */
export type ChurchZone = 'dusk' | 'near' | 'mid' | 'far';
export function churchZone(l: { x: number; y: number }): ChurchZone {
  const d = (ls: Level[]) => Math.min(Infinity, ...ls.map((o) => Math.hypot(o.x - l.x, o.y - l.y)));
  const toCem = d(LEVELS.filter((o) => o.area === 'cemetery')), toChurch = d(LEVELS.filter((o) => o.place === 'church'));
  return toCem < 40 ? 'dusk' : toChurch < 30 ? 'near' : toCem >= 110 ? 'far' : 'mid';
}
export const areaName = (l: Level) => l.loc ?? (l.place ? PLACE_AREA[l.place] : l.theme === 'castlefield' ? 'Castle Fields' : AREAS[l.area].name);
const neighbours = (id: number) => ROADS.filter((r) => r.includes(id)).map((r) => (r[0] === id ? r[1] : r[0]));
/** Level dots you can see: Home, beaten levels, and the levels right next to them. */
/** The Level Editor shows every level on the map. */
export const editAll = { on: false, /** the editor is showing the map (taps on it don't open levels) */ peek: false, /** the ? button: rings round the levels you can see in normal play */ mine: false };
export function visible(won: number[]) {
  if (editAll.on) return new Set<number>([0, ...LEVELS.map((l) => l.id)]);
  const v = new Set<number>([0]);
  for (const id of [0, ...won]) { v.add(id); for (const n of neighbours(id)) v.add(n); } // beaten levels always show
  // never get stuck: the next level along the trail (the lowest number you haven't beaten) is always open,
  // even if none of its trails touch a level you've beaten
  const next = LEVELS.find((l) => !won.includes(l.id)); if (next) v.add(next.id);
  // the last level only opens once every level next to it is beaten
  if (!won.includes(LAST_LEVEL) && neighbours(LAST_LEVEL).some((n) => n > 0 && !won.includes(n))) v.delete(LAST_LEVEL);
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

/** the tops of the trees drawn on the map (filled in by drawMap): where the Online RPG dot can sit */
export const MAP_TREES: [number, number][] = [];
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
  // each bit of field grows the crop of the field level nearest to it (Golden Wheat: wheat, Beetroot Rows: beetroots...)
  const fieldLv = LEVELS.filter((l) => l.place === 'field');
  const CROP_PX: Record<Crop, [string, string]> = { wheat: ['#e0b84a', '#f5d77a'], beet: ['#3f8f3a', '#9a1f52'], potato: ['#5fa040', '#7ab850'], bean: ['#2f8a3a', '#7ad04a'], mud: ['#5a3a22', '#4a2e1a'], cabbage: ['#8ad05a', '#b8ec8a'], onion: ['#e8e4d0', '#5fb04a'] };
  for (const [fx, fy, w, h] of [[150, 192, 26, 12], [204, 170, 20, 12], [120, 172, 16, 10]]) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const X = fx + i, Y = fy + j;
    const near = fieldLv.reduce((b, l) => (Math.hypot(l.x - X, l.y - Y) < Math.hypot(b.x - X, b.y - Y) ? l : b), fieldLv[0]);
    const [a, b] = CROP_PX[(near && cropOf(near)) || 'wheat'];
    put(X, Y, j % 3 === 0 ? hex('#8a5a30') : hex((i + j) % 2 ? a : b)); mark(X, Y, 0);
  }

  // a little wooden bridge across the river at every bridge level
  for (const l of LEVELS) if (l.theme === 'bridge' && !l.place) {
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
  boat(300, 210);
  // the pirate ship: a dark hull with a gold stripe, two masts with black sails and a skull flag
  { const { x, y } = SHIP;
    for (let i = 0; i < 38; i++) { const d = i < 3 ? 3 - i : i > 34 ? i - 34 : 0; rect(x + i, y - 4 + d, 1, 8 - d, i % 5 === 0 ? hex('#3a2010') : hex('#4a2a16')); }
    rect(x + 1, y - 2, 36, 1, hex('#d9b23a')); rect(x + 2, y - 5, 34, 1, hex('#6a4020'));
    for (const mx of [x + 13, x + 25]) { rect(mx, y - 19, 1, 14, hex('#3a2010')); rect(mx - 4, y - 17, 9, 7, hex('#22222a')); rect(mx - 3, y - 16, 7, 5, hex('#2e2e38')); }
    rect(x + 12, y - 15, 3, 2, hex('#ffffff')); put(x + 12, y - 13, hex('#ffffff')); put(x + 14, y - 13, hex('#ffffff')); // skull on the sail
    rect(x + 25, y - 22, 4, 2, hex('#111111')); put(x + 26, y - 22, hex('#ffffff'));
    for (let j = -22; j < 5; j++) for (let i = -1; i < 40; i++) mark(x + i, y + j, 0); }
  // rocks sticking out of the sea, a level on each
  for (const [x, y] of ROCKS) { for (let j = -3; j <= 2; j++) for (let i = -4; i <= 4; i++) if (Math.hypot(i, j * 1.4) < 4.4) put(x + i, y + j, j < -1 ? hex('#a8a8b4') : j < 1 ? hex('#8a8a9a') : hex('#6e6e7a')); rect(x - 5, y + 2, 11, 1, hex('#ffffff')); }
  for (const [x, y] of TENTS) tent(x, y, hash(x, y) > 0.5 ? hex('#5e7a30') : hex('#8a5a2a'));
  for (let i = 0; i < 46; i++) { const x = 250 + hash(i, 1) * 140, y = 14 + hash(i, 2) * 74; if (area[Math.round(y) * MW + Math.round(x)] === 'cemetery' && !busy[Math.round(y) * MW + Math.round(x)]) grave(x, y); }

  // scenery that fits each area: trees, pines, dead trees, palms, rocks, flowers
  MAP_TREES.length = 0;
  for (let i = 0; i < 1400; i++) {
    const x = Math.floor(hash(i, 7) * MW), y = Math.floor(hash(i, 13) * MH);
    if (busy[y * MW + x]) continue;
    const a = area[y * MW + x], r = hash(i, 3);
    if (a === 'forest' || (a === 'meadow' && r > 0.85) || (a === 'church' && r > 0.8) || (a === 'castle' && r > 0.85)) {
      if (a === 'forest' && r > 0.5) { for (let j = 0; j < 6; j++) rect(x - Math.floor(j / 2), y - 6 + j, Math.floor(j / 2) * 2 + 1, 1, j % 2 ? hex('#1f5a24') : hex('#2a6e2c')); put(x, y, hex('#5a3418')); }
      else { for (let dy = -4; dy <= 0; dy++) for (let dx = -3; dx <= 3; dx++) if (Math.abs(dx) + Math.abs(dy + 2) <= 3) put(x + dx, y + dy, dy < -2 || dx < 0 ? hex('#3a9a3a') : hex('#2a7a2e')); put(x, y + 1, hex('#7a4a26')); }
      MAP_TREES.push([x + 0.5, a === 'forest' && r > 0.5 ? y - 6 : y - 5]);
      mark(x, y, 3);
    } else if (a === 'cemetery' && r > 0.6) {
      rect(x, y - 6, 1, 7, hex('#3a2e2a')); put(x + 1, y - 4, hex('#3a2e2a')); put(x + 2, y - 5, hex('#3a2e2a')); put(x - 1, y - 3, hex('#3a2e2a')); put(x - 2, y - 4, hex('#3a2e2a')); mark(x, y, 2);
    } else if (a === 'beach' && r > 0.7) {
      MAP_TREES.push([x + 0.5, y - 8]);
      rect(x, y - 6, 1, 7, hex('#9a6a3a')); for (const [dx, dy] of [[-3, -7], [-2, -7], [-1, -7], [1, -7], [2, -7], [3, -7], [-3, -6], [3, -6], [0, -8], [-4, -5], [4, -5]]) put(x + dx, y + dy, hex('#2fa040')); mark(x, y, 3);
    } else if (a === 'hills' && r > 0.55) {
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, -1], [1, -1]]) put(x + dx, y + dy, dy < 0 ? hex('#b8b8c4') : hex('#8a8a9a')); mark(x, y, 2);
    } else if ((a === 'meadow' || a === 'church' || a === 'farm') && r > 0.4) {
      put(x, y, [hex('#ff6fb5'), hex('#ffd84a'), hex('#ffffff'), hex('#b98cff')][i % 4]);
    }
  }
  g.putImageData(img, 0, 0);

  // level dots (small, so many fit): green = beaten (or Home), blue = not beaten yet; dots further away stay hidden
  // the portal where the trail starts: a purple oval ring (the spinning spiral is drawn over it)
  for (let dy = -7; dy <= 7; dy++) for (let dx = -5; dx <= 5; dx++) {
    const e = Math.hypot(dx / 5.2, dy / 7.2);
    if (e > 1) continue;
    g.fillStyle = e > 0.8 ? (dx < 0 ? '#c88cff' : '#7a3ad8') : '#2a0a5a'; // the spiral spins on top of this
    g.fillRect(HOME.x + dx, HOME.y + dy, 1, 1);
  }
}

/** The level dots, drawn at twice the map's resolution so they can be smaller: green = beaten, blue = playable; boss
 *  levels bright red, bright yellow once beaten. `inside`: only the dots inside buildings (shown see-through and
 *  blinking), otherwise all the others. Dots further away stay hidden. */
/** `fresh`: levels the last win just opened, drawn light blue (a boss level: light red) instead of their usual colour */
export function drawDots(cv: HTMLCanvasElement, won: number[], inside: boolean, fresh?: Set<number>) {
  const S = 2; cv.width = MW * S; cv.height = MH * S;
  const g = cv.getContext('2d')!;
  for (const id of visible(won)) {
    if (id === 0 || !!levelById(id).inside !== inside) continue;
    const p = node(id), done = isWon(won, id), l = levelById(id), boss = l.bosses > 0;
    // purple levels turn a lighter purple once beaten, dark purple ones too (the same purple, darker)
    const [fill, dark] = l.kind === 'purple' ? (done ? ['#c47aff', '#8a40d8'] : ['#7a3cf0', '#4418a8'])
      : l.kind === 'dark' ? (done ? ['#8236d8', '#4e1694'] : ['#2c1070', '#140640'])
      : l.added ? (done ? ['#ffb35c', '#c4681a'] : ['#ff7a1a', '#a8420a']) // Custom Levels (made in the Level Editor): orange, lighter once beaten
      : fresh?.has(id) ? (boss && !l.kind ? ['#ff9a9a', '#c85a5a'] : ['#00f0ff', '#0096b4'])
      : [boss ? (done ? '#ffe83a' : '#ff2a2a') : done ? '#3fc83a' : '#3a8dff', boss ? (done ? '#d6a800' : '#a80e0e') : done ? '#1d6e1a' : '#1b3a8f'];
    const cx = Math.round(p.x * S), cy = Math.round(p.y * S); // on whole pixels, or the dot comes out blurred
    for (let dy = -4; dy <= 3; dy++) for (let dx = -4; dx <= 3; dx++) {
      const d = Math.hypot(dx + 0.5, dy + 0.5);
      if (d > 3.9) continue;
      g.fillStyle = d > 2.6 ? '#1a1030' : dy >= 0 ? dark : fill;
      g.fillRect(cx + dx, cy + dy, 1, 1);
    }
    g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(cx - 2, cy - 2, 1, 1);
  }
}
