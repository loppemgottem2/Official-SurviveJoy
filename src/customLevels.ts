// Levels the owner (and admins) made or changed in the Level Editor, shared with every player.
//
// There's no server: each level is a small signed record (see admin.ts, kind 'level') that spreads from game to game
// with the kick/ban records, and is kept on every device. When the records change, they're laid over the map here:
//  - a record for a normal level number (1-621) changes that level (its name, enemies, rewards...); the original
//    is kept so an empty record puts it back
//  - a record numbered from CUSTOM_BASE up is a new level, placed wherever its maker put it on the map and joined
//    by a trail to the level nearest to it
import { LEVELS, ROADS, MW, MH, areaAt, Level, Foe, Difficulty, AreaId } from './rpgmap';
import type { Theme } from './battle3d';
import { UNIT_BY_ID } from './units';
import { teamPower } from './teamSim';
import { levelRecords, onRecords } from './admin';

/** New levels are numbered from here (far past the map's own levels, so new map levels never collide). */
export const CUSTOM_BASE = 5001;
/** The most enemies a level can have, and the biggest strength / boss boost the editor allows. */
export const MAX_FOES = 30, MAX_K = 1e6, MAX_BOSS = 1e6;

/** A level as the editor saves it. */
export interface LevelData {
  /** name */ n: string;
  /** enemies: [unit type, strength x (health), boss x (1: not a boss), name, level x (health and damage)] */ e: [string, number, number, string, number?][];
  /** coins and gems for beating it */ r: number; g: number;
  /** the look of the battlefield */ th?: Theme;
  /** where it is on the map (new levels only) */ x?: number; y?: number;
}
export const THEMES: Theme[] = ['meadow', 'farm', 'forest', 'woods', 'goblin', 'bog', 'stream', 'bridge', 'church', 'chapel', 'beach', 'island', 'riverisle', 'rocks', 'boat', 'ship', 'barn', 'tent', 'castle', 'castlefield'];
const AREA_THEME: Record<AreaId, Theme> = { meadow: 'meadow', farm: 'farm', forest: 'forest', hills: 'goblin', church: 'church', beach: 'beach', cemetery: 'woods', castle: 'castle' };

const num = (v: unknown, lo: number, hi: number, d: number) => { const x = Number(v); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };
/** Reads a saved level, keeping only what makes sense (anyone could have sent it). */
export function parseLevel(json: string): LevelData | null {
  try {
    const o = JSON.parse(json) as Partial<LevelData>;
    if (!o || typeof o !== 'object' || !Array.isArray(o.e)) return null;
    const e = o.e.filter((f) => Array.isArray(f) && UNIT_BY_ID.has(String(f[0]))).slice(0, MAX_FOES)
      .map((f) => [String(f[0]), num(f[1], 0.01, MAX_K, 1), num(f[2], 1, MAX_BOSS, 1), String(f[3] ?? '').slice(0, 30), num(f[4], 0.01, MAX_K, 1)] as [string, number, number, string, number]);
    if (!e.length) return null;
    return {
      n: String(o.n ?? 'Custom Level').slice(0, 40) || 'Custom Level', e,
      r: Math.round(num(o.r, 0, 1e9, 0)), g: Math.round(num(o.g, 0, 1e7, 0)),
      th: THEMES.includes(o.th as Theme) ? o.th : undefined,
      x: o.x === undefined ? undefined : num(o.x, 2, MW - 2, MW / 2), y: o.y === undefined ? undefined : num(o.y, 2, MH - 2, MH / 2),
    };
  } catch { return null; }
}
/** The editor's view of a level that's on the map now. */
export function dataOf(l: Level): LevelData {
  return { n: l.name, e: l.enemies.map(([t, k, b], i) => [t, k, b, l.names?.[i] ?? '', l.lvx?.[i] ?? 1]), r: l.reward, g: l.gems, th: l.theme, ...(l.id >= CUSTOM_BASE ? { x: l.x, y: l.y } : {}) };
}

const ORIG = new Map<number, Level>();
const added = new Set<number>(); // new levels on the map now
const diffOf = (bosses: number, est: number): Difficulty => (bosses ? 'Extreme' : est < 60 ? 'Easy' : est < 450 ? 'Medium' : 'Hard');
function fill(l: Level, d: LevelData) {
  l.name = d.n; l.enemies = d.e.map(([t, k, b]) => [t, k, b] as Foe);
  l.names = d.e.some((f) => f[3]) ? d.e.map((f) => f[3]) : undefined;
  l.lvx = d.e.some((f) => (f[4] ?? 1) !== 1) ? d.e.map((f) => f[4] ?? 1) : undefined;
  l.reward = d.r; l.gems = d.g; if (d.th) l.theme = d.th;
  l.bosses = l.enemies.filter((f) => f[2] > 1).length;
  l.est = teamPower(l.enemies.map(([t, k, b], i) => [t, k * (l.lvx?.[i] ?? 1) ** 2, b] as Foe)); // a level x boosts health and damage: about its square in power
  l.difficulty = diffOf(l.bosses, l.est);
  l.custom = true;
}
/** Lays every shared level record over the map (and takes back the ones that were removed). */
export function applyCustomLevels() {
  const recs = levelRecords();
  // changed map levels
  for (const l of LEVELS) {
    if (l.id >= CUSTOM_BASE) continue;
    const d = recs.has(l.id) ? parseLevel(recs.get(l.id)!) : null;
    if (d) { if (!ORIG.has(l.id)) ORIG.set(l.id, { ...l, enemies: l.enemies.map((e) => [...e] as Foe) }); fill(l, d); }
    else if (ORIG.has(l.id)) { Object.assign(l, ORIG.get(l.id)!); delete l.custom; delete l.lvx; if (!ORIG.get(l.id)!.names) delete l.names; ORIG.delete(l.id); }
  }
  // new levels: take them all off, then put back the ones there are now (in number order)
  if (added.size) {
    for (let i = LEVELS.length - 1; i >= 0; i--) if (added.has(LEVELS[i].id)) LEVELS.splice(i, 1);
    for (let i = ROADS.length - 1; i >= 0; i--) if (added.has(ROADS[i][0]) || added.has(ROADS[i][1])) ROADS.splice(i, 1);
    added.clear();
  }
  for (const id of [...recs.keys()].filter((id) => id >= CUSTOM_BASE).sort((a, b) => a - b)) {
    const d = parseLevel(recs.get(id)!); if (!d || d.x === undefined || d.y === undefined) continue;
    const area = areaAt(d.x, d.y);
    const l: Level = { id, x: d.x, y: d.y, name: d.n, area, theme: d.th ?? AREA_THEME[area], enemies: [], reward: 0, gems: 0, difficulty: 'Medium', est: 0, bosses: 0 };
    fill(l, d);
    // a trail to the nearest level already on the map (or the portal)
    let near = 0, best = Math.hypot(l.x - 20, l.y - 202);
    for (const o of LEVELS) { if (o.inside) continue; const dd = Math.hypot(o.x - l.x, o.y - l.y); if (dd < best) { best = dd; near = o.id; } }
    LEVELS.push(l); ROADS.push([near, id]); added.add(id);
  }
}
/** The next free number for a new level. */
export function nextCustomId() {
  let id = CUSTOM_BASE; for (const k of levelRecords().keys()) if (k >= id) id = k + 1;
  return id;
}

let onChange: (() => void) | null = null;
/** Called (once) whenever the shared levels change, e.g. to redraw the map. */
export function onCustomLevels(f: () => void) { onChange = f; }
let lastKey = '';
const key = () => [...levelRecords()].map(([id, j]) => id + ':' + j.length + ':' + j.slice(0, 40)).join('|');
onRecords((fresh) => {
  if (!fresh.some((r) => r.k === 'level')) return;
  const k = key(); if (k === lastKey) return; lastKey = k;
  applyCustomLevels(); onChange?.();
});
