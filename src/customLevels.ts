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
import { UNIT_BY_ID, Ability } from './units';
import { ABILITY_NAME } from './ui/unitStats';
import { teamPower } from './teamSim';
import { levelRecords, onRecords } from './admin';

/** New levels are numbered from here (far past the map's own levels, so new map levels never collide). */
export const CUSTOM_BASE = 5001;
/** The most enemies a level can have, and the biggest strength / boss boost the editor allows. */
export const MAX_FOES = 30, MAX_K = 1e6, MAX_BOSS = 1e6;

export type LvStat = 'both' | 'hp' | 'atk';
export const ABILITIES = Object.keys(ABILITY_NAME) as Ability[];
/** A level as the editor saves it. */
export interface LevelData {
  /** name */ n: string;
  /** enemies: [unit type, strength x (health), boss x (1: not a boss), name, level x, what the level x multiplies,
   *  effects added, effects taken off] */ e: [string, number, number, string, number?, LvStat?, string[]?, string[]?][];
  /** coins and gems for beating it */ r: number; g: number;
  /** XP for beating it the first time (replays give a fifth); unset: worked out from how hard it is */ xp?: number;
  /** a purple or dark purple level */ kd?: 'purple' | 'dark';
  /** extra trails from this level to these levels */ ln?: number[];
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
    const abl = (a: unknown) => (Array.isArray(a) ? [...new Set(a.map(String).filter((x) => (ABILITIES as string[]).includes(x)))] : []);
    const e = o.e.filter((f) => Array.isArray(f) && UNIT_BY_ID.has(String(f[0]))).slice(0, MAX_FOES)
      .map((f) => [String(f[0]), num(f[1], 0.01, MAX_K, 1), num(f[2], 1, MAX_BOSS, 1), String(f[3] ?? '').slice(0, 30), num(f[4], 1e-6, MAX_K, 1),
        f[5] === 'hp' || f[5] === 'atk' ? f[5] : 'both', abl(f[6]), abl(f[7])] as LevelData['e'][number]);
    if (!e.length) return null;
    return {
      n: String(o.n ?? 'Custom Level').slice(0, 40) || 'Custom Level', e,
      r: Math.round(num(o.r, 0, 1e9, 0)), g: Math.round(num(o.g, 0, 1e7, 0)),
      th: THEMES.includes(o.th as Theme) ? o.th : undefined,
      xp: o.xp === undefined || o.xp === null || (o.xp as unknown) === '' ? undefined : Math.round(num(o.xp, 0, 1e9, 0)),
      kd: o.kd === 'purple' || o.kd === 'dark' ? o.kd : undefined,
      ln: Array.isArray(o.ln) ? [...new Set(o.ln.map(Number).filter((x) => Number.isInteger(x) && x >= 0 && x < 9000))].slice(0, 12) : undefined,
      x: o.x === undefined ? undefined : num(o.x, 2, MW - 2, MW / 2), y: o.y === undefined ? undefined : num(o.y, 2, MH - 2, MH / 2),
    };
  } catch { return null; }
}
/** The editor's view of a level that's on the map now. */
export function dataOf(l: Level): LevelData {
  const rec = levelRecords().get(l.id), saved = rec ? parseLevel(rec) : null;
  return { n: l.name, e: l.enemies.map(([t, k, b], i) => [t, k, b, l.names?.[i] ?? '', l.lvx?.[i] ?? 1, l.lvs?.[i] ?? 'both', l.fx?.[i]?.add ?? [], l.fx?.[i]?.rm ?? []]), r: l.reward, g: l.gems, th: l.theme,
    xp: l.xp, kd: l.kind === 'purple' || l.kind === 'dark' ? l.kind : undefined, ln: saved?.ln, ...(l.added ? { x: l.x, y: l.y } : {}) };
}
/** The map's own level numbers (anything else is a level made in the editor). */
const BASE_IDS = new Set(LEVELS.map((l) => l.id));
export const isMapLevel = (id: number) => BASE_IDS.has(id) || id >= 9000;
/** A free number for a new level: the one asked for, or the next one up that nothing uses. */
export function freeId(want: number, self?: number) {
  const recs = levelRecords(); let id = Math.max(1, Math.min(8999, Math.round(want) || 1));
  while (id < 8999 && id !== self && (isMapLevel(id) || recs.has(id))) id++;
  return id;
}

const ORIG = new Map<number, Level>();
const added = new Set<number>(); // new levels on the map now
const diffOf = (bosses: number, est: number): Difficulty => (bosses ? 'Extreme' : est < 60 ? 'Easy' : est < 450 ? 'Medium' : 'Hard');
/** how much a level x adds to an enemy's power: health and damage, about its square; one of them, about itself */
export const lvPower = (lx: number, st: LvStat = 'both') => (st === 'both' ? lx ** 2 : lx);
function fill(l: Level, d: LevelData) {
  l.name = d.n; l.enemies = d.e.map(([t, k, b]) => [t, k, b] as Foe);
  l.names = d.e.some((f) => f[3]) ? d.e.map((f) => f[3]) : undefined;
  l.lvx = d.e.some((f) => (f[4] ?? 1) !== 1) ? d.e.map((f) => f[4] ?? 1) : undefined;
  l.lvs = l.lvx ? d.e.map((f) => f[5] ?? 'both') : undefined;
  l.fx = d.e.some((f) => f[6]?.length || f[7]?.length) ? d.e.map((f) => ({ add: f[6] ?? [], rm: f[7] ?? [] })) : undefined;
  l.reward = d.r; l.gems = d.g; if (d.th) l.theme = d.th;
  l.xp = d.xp; if (d.kd) l.kind = d.kd; else if (l.kind === 'purple' || l.kind === 'dark') l.kind = ORIG.get(l.id)?.kind;
  l.bosses = l.enemies.filter((f) => f[2] > 1).length;
  l.est = teamPower(l.enemies.map(([t, k, b], i) => [t, k * lvPower(l.lvx?.[i] ?? 1, l.lvs?.[i]), b] as Foe));
  l.difficulty = l.kind === 'purple' || l.kind === 'dark' ? 'Extreme' : diffOf(l.bosses, l.est);
  l.custom = true;
}
/** The Level Editor's map view: lays the level being edited (its unsaved trails, and itself if it's new) over the map
 *  for a look; the function it gives back takes all of that off again. */
export function peekLevel(l: Level, ln: number[], isNew: boolean): () => void {
  const roads: [number, number][] = [], hidden: [number, number][] = [];
  let pushed = false;
  if (isNew && !LEVELS.some((o) => o.id === l.id)) {
    LEVELS.push(l); pushed = true;
    let near = 0, best = Math.hypot(l.x - 20, l.y - 202);
    for (const o of LEVELS) { if (o.inside || o === l) continue; const dd = Math.hypot(o.x - l.x, o.y - l.y); if (dd < best) { best = dd; near = o.id; } }
    const r: [number, number] = [near, l.id]; ROADS.push(r); roads.push(r);
  }
  // its saved extra trails that were taken off (not ticked now) hide for the look
  for (const r of linked) if ((r[0] === l.id && !ln.includes(r[1])) || (r[1] === l.id && !ln.includes(r[0]))) { const i = ROADS.indexOf(r); if (i >= 0) { ROADS.splice(i, 1); hidden.push(r); } }
  for (const to of ln) if (to !== l.id && (to === 0 || LEVELS.some((o) => o.id === to)) && !ROADS.some(([a, b]) => (a === l.id && b === to) || (a === to && b === l.id))) { const r: [number, number] = [l.id, to]; ROADS.push(r); roads.push(r); }
  return () => {
    for (const r of roads) { const i = ROADS.indexOf(r); if (i >= 0) ROADS.splice(i, 1); }
    ROADS.push(...hidden);
    if (pushed) { const i = LEVELS.indexOf(l); if (i >= 0) LEVELS.splice(i, 1); }
  };
}
/** A copy of a level as the editor has it now (to show it, as it would look in a battle): nothing on the map changes */
export function levelOf(d: LevelData, id: number, base: Level | null): Level {
  const area = base?.area ?? areaAt(d.x ?? MW / 2, d.y ?? MH / 2);
  const l: Level = base ? { ...base } : { id, x: d.x ?? MW / 2, y: d.y ?? MH / 2, name: /^Level \d+$/.test(d.n.trim()) ? 'Custom Level' : d.n, area, theme: d.th ?? AREA_THEME[area], enemies: [], reward: 0, gems: 0, difficulty: 'Medium', est: 0, bosses: 0, added: true };
  l.name = d.n; l.enemies = d.e.map(([t, k, b]) => [t, k, b] as Foe);
  l.names = d.e.some((f) => f[3]) ? d.e.map((f) => f[3]) : undefined;
  l.lvx = d.e.some((f) => (f[4] ?? 1) !== 1) ? d.e.map((f) => f[4] ?? 1) : undefined;
  l.lvs = l.lvx ? d.e.map((f) => f[5] ?? 'both') : undefined;
  l.fx = d.e.some((f) => f[6]?.length || f[7]?.length) ? d.e.map((f) => ({ add: f[6] ?? [], rm: f[7] ?? [] })) : undefined;
  if (d.th) l.theme = d.th;
  l.kind = d.kd ?? (base?.kind === 'purple' || base?.kind === 'dark' ? undefined : base?.kind);
  l.bosses = l.enemies.filter((f) => f[2] > 1).length; l.custom = true;
  return l;
}
const linked: [number, number][] = []; // the extra trails laid now
/** Lays every shared level record over the map (and takes back the ones that were removed). */
export function applyCustomLevels() {
  const recs = levelRecords();
  // changed map levels
  // take off the extra trails, then lay them again at the end
  for (const r of linked) { const i = ROADS.indexOf(r); if (i >= 0) ROADS.splice(i, 1); }
  linked.length = 0;
  for (const l of LEVELS) {
    if (!BASE_IDS.has(l.id)) continue;
    const d = recs.has(l.id) ? parseLevel(recs.get(l.id)!) : null;
    if (d) { if (!ORIG.has(l.id)) ORIG.set(l.id, { ...l, enemies: l.enemies.map((e) => [...e] as Foe) }); fill(l, d); }
    else if (ORIG.has(l.id)) { const o = ORIG.get(l.id)!; Object.assign(l, o); delete l.custom; delete l.lvx; delete l.lvs; delete l.fx; delete l.xp; if (!o.kind) delete l.kind; if (!o.names) delete l.names; ORIG.delete(l.id); }
  }
  // new levels: take them all off, then put back the ones there are now (in number order)
  if (added.size) {
    for (let i = LEVELS.length - 1; i >= 0; i--) if (added.has(LEVELS[i].id)) LEVELS.splice(i, 1);
    for (let i = ROADS.length - 1; i >= 0; i--) if (added.has(ROADS[i][0]) || added.has(ROADS[i][1])) ROADS.splice(i, 1);
    added.clear();
  }
  for (const id of [...recs.keys()].filter((id) => !isMapLevel(id)).sort((a, b) => a - b)) {
    const d = parseLevel(recs.get(id)!); if (!d || d.x === undefined || d.y === undefined) continue;
    const area = areaAt(d.x, d.y);
    const l: Level = { id, x: d.x, y: d.y, name: /^Level \d+$/.test(d.n.trim()) ? 'Custom Level' : d.n, area, theme: d.th ?? AREA_THEME[area], enemies: [], reward: 0, gems: 0, difficulty: 'Medium', est: 0, bosses: 0, added: true };
    fill(l, d);
    // a trail to the nearest level already on the map (or the portal)
    let near = 0, best = Math.hypot(l.x - 20, l.y - 202);
    for (const o of LEVELS) { if (o.inside) continue; const dd = Math.hypot(o.x - l.x, o.y - l.y); if (dd < best) { best = dd; near = o.id; } }
    LEVELS.push(l); ROADS.push([near, id]); added.add(id);
  }
  // the extra trails the editor joined (any level to any other)
  for (const [id, j] of recs) {
    const d = parseLevel(j); if (!d?.ln) continue;
    if (!LEVELS.some((l) => l.id === id)) continue;
    for (const to of d.ln) if (to !== id && (to === 0 || LEVELS.some((l) => l.id === to)) && !ROADS.some(([a, b]) => (a === id && b === to) || (a === to && b === id))) { const r: [number, number] = [id, to]; ROADS.push(r); linked.push(r); }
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
// (the whole of each level: a change deep inside one, same length and same start, still counts)
const key = () => [...levelRecords()].map(([id, j]) => id + ':' + j).join('|');
onRecords((fresh) => {
  if (!fresh.some((r) => r.k === 'level')) return;
  const k = key(); if (k === lastKey) return; lastKey = k;
  applyCustomLevels(); onChange?.();
});
