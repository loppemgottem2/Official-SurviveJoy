// The battle simulator behind the Estimated Level Difficulty and the Estimated Team Power: the game's real unit
// stats, boss boosts, boss buffs, rally and the Poisonous Mystic Shell, played like Auto. Used by
// tools/level-est.cjs for every level, and in the game to score any team (yours or the enemy's) as if it were a level.
import { UNITS, SECRET_UNITS } from './units';
import { foeBuff, type Foe, CHAMP, buffOf, bossStats, bossAbilities, shellChance, RALLY, REVIVE_ROUNDS, MAX_REVIVES } from './rpgmap';
import { EST_CURVES, EST_TEAMS } from './levelTeams';

/** A team to test: [unit, health scale, boss boost (1 = not a boss)] */
export type SimTeam = Foe[];
const U = new Map([...UNITS, ...SECRET_UNITS].map((u) => [u.id, u]));

interface F { id: string; st: { miss: number; crit: number; leth: number; armor: number; block: number; dodge: number }; ab: string[]; boss: number; nb?: boolean; reviveAt?: number; revivals?: number; buff: number; base: { max: number; atk: number }; max: number; hp: number; atk: number; weak: number; }

/** A simulator using the random number source R (0..1) */
export function makeSim(R: () => number) {
  const ch = (p: number) => R() * 100 < p;
  /** One fighter. k = health scale, boss = boss boost (1 = none), buff = boss buff it starts with, x = test-team scale */
  function mk(id: string, k: number, boss: number, buff: number, x = 1, nb = false, stars = 0): F {
    const u = U.get(id)!, st0 = boss > 1 ? { ...u, ...bossStats(u, boss) } : u;
    const [carm, cdmg] = stars > 0 ? CHAMP[Math.min(3, stars) - 1] : [0, 0]; // Battle Experienced: more armor, dodge and damage
    const st = stars > 0 ? { ...st0, armor: Math.min(95, st0.armor + carm), dodge: st0.dodge + 15 * stars } : st0;
    const bm = Math.max(1, Math.round(u.hp * k * boss * x)), ba = (u.atk + cdmg) * boss * x;
    const max = Math.max(1, Math.round(bm * (1 + buff)));
    return { id, st: { ...st }, ab: boss > 1 ? bossAbilities(u.abilities) : u.abilities, boss, nb, buff, base: { max: bm, atk: ba }, max, hp: max, atk: ba * (1 + buff), weak: 0 };
  }
  const alive = (l: F[]) => l.filter((f) => f.hp > 0);
  const rallyOf = (l: F[]) => (l.some((f) => f.hp > 0 && f.ab.includes('rally')) ? RALLY : 0);
  const armOf = (t: F) => Math.max(0, t.st.armor - (t.weak > 0 ? 5 : 0));
  function roll(a: F, t: F, rally: number, scale: number) {
    const blessed = t.ab.includes('blessed');
    const pierce = a.ab.includes('piercing') && !blessed, ultra = a.ab.includes('ultrapiercing') && !blessed;
    if (ch(Math.min(100, a.st.miss + t.st.dodge + 20 * (t.revivals ?? 0)))) return 0;
    let d = a.atk * (1 + rally) * (1 - a.weak / 100) * scale;
    const arm = armOf(t);
    if (!ch(a.st.leth)) d *= 1 - (1 + R() * 69) / 100;
    if (pierce && arm <= 15) d *= 1.5;
    if (ultra && arm <= 50) d *= 1.7;
    if (t.ab.includes('spiritual') && (a.id === 'knight' || a.id === 'crossbowman')) d *= 0.5;
    if (t.ab.includes('spiritual') && a.boss > 1) d *= 0.8;
    if (blessed && a.boss > 1) d *= 0.85;
    if (ch(a.st.crit)) d *= 1.35 + R() * 0.65;
    d -= d * arm * (ultra ? 0.3 : pierce ? 0.5 : 1) / 100;
    if (ch(t.st.block)) d /= 2;
    return Math.max(1, Math.round(d));
  }
  /** a boss fell: its side's buff drops to the strongest boss left (health keeps the same share of the bar) */
  function rebuff(side: F[]) {
    const buff = Math.max(0, ...alive(side).map((f) => (f.nb ? 0 : buffOf(f.boss))));
    for (const f of side) {
      if (f.boss > 1 || f.hp <= 0 || f.buff === buff) continue;
      const max = Math.max(1, Math.round(f.base.max * (1 + buff)));
      f.hp = Math.max(1, Math.round((f.hp * max) / f.max)); f.max = max; f.atk = f.base.atk * (1 + buff); f.buff = buff;
    }
  }
  let roundNo = 0;
  function damage(x: F, dmg: number, side: F[]) {
    x.hp = Math.max(0, x.hp - dmg);
    if (x.hp <= 0) { if (x.boss > 1) rebuff(side); x.weak = 0; if (x.ab.includes('revival') && (x.revivals ?? 0) < MAX_REVIVES) x.reviveAt = roundNo + REVIVE_ROUNDS; }
  }
  /** a full round ended: Skeletons whose time has come get back up (full health; hits on them miss 10% more each time) */
  function roundEnded(all: F[][]) {
    roundNo++;
    for (const side of all) for (const f of side) if (f.hp <= 0 && f.reviveAt !== undefined && roundNo >= f.reviveAt) {
      f.reviveAt = undefined; f.revivals = (f.revivals ?? 0) + 1; f.hp = f.max; if (f.boss > 1) rebuff(side);
    }
  }
  function strike(a: F, t: F, side: F[], other: F[]) {
    if (a.ab.includes('forage') && a.hp < a.max) a.hp = a.max; // a hurt Forager heals to full first
    if (a.ab.includes('mysticshell') && ch(shellChance(a.boss))) { damage(t, 1 + Math.floor(R() * 100), other); return; }
    const targets = [t];
    if (a.ab.includes('splash')) { const al = alive(other), i = al.indexOf(t); for (const j of [i - 1, i + 1]) if (al[j] && !al[j].ab.includes('spiritual')) targets.push(al[j]); }
    let hits = 1;
    if (a.ab.includes('flurry')) hits = 4;
    else if (a.id === 'goblin') { const arm = armOf(t); hits = arm >= 16 && arm <= 50 ? 3 : arm <= 15 ? 2 : 1; } // the Goblin's own quick stabs
    for (let h = 1; h < hits; h++) targets.push(t);
    if (a.id === 'angel') { const b = other[other.indexOf(t) + 3]; if (b && b.hp > 0) targets.push(b); } // the Angel's shot goes on to the one behind
    targets.forEach((x, idx) => {
      if (x.hp <= 0) return;
      const main = idx === 0, splashed = !main && x !== t && idx <= 2 && a.ab.includes('splash');
      const dmg = roll(a, x, rallyOf(side), splashed ? 0.5 : 1); if (!dmg) return;
      const before = x.hp; damage(x, dmg, other); const dealt = before - x.hp;
      const blessed = x.ab.includes('blessed');
      if (a.ab.includes('lifesteal') && dealt > 0 && a.hp > 0 && !blessed) a.hp = Math.min(a.max, a.hp + Math.max(1, Math.round(dealt)));
      if (main && (a.ab.includes('weaken') || a.ab.includes('doubleweaken')) && x.hp > 0 && !blessed && !x.ab.includes('spiritual')) x.weak = Math.max(x.weak, a.ab.includes('doubleweaken') ? 40 + Math.floor(R() * 21) : 1 + Math.floor(R() * 50));
    });
  }
  /** a test team (played like Auto) against a team; x scales the test team's health and damage */
  function fight(myIds: string[], enemies: SimTeam, x = 1) {
    roundNo = 0;
    const me = myIds.map((id) => mk(id, 1, 1, 0, x));
    const buff = Math.max(0, ...enemies.map(foeBuff));
    const en = enemies.map(([id, k, b, nb, stars]) => mk(id, k, b, b > 1 ? 0 : buff, 1, !!nb, stars ?? 0));
    for (let round = 0; round < 80; round++) {
      for (const a of alive(me).sort((p, q) => q.atk - p.atk)) {
        if (a.hp <= 0) continue; const left = alive(en); if (!left.length) return true;
        const ko = left.filter((f) => f.hp <= a.atk).sort((p, q) => q.atk - p.atk || p.hp - q.hp);
        strike(a, ko[0] ?? left.sort((p, q) => q.atk - p.atk || p.hp - q.hp)[0], me, en);
      }
      me.forEach((f) => { f.weak = 0; });
      if (!alive(en).length) return true;
      for (const a of alive(en)) { if (a.hp <= 0) continue; const t = alive(me); if (!t.length) return false; strike(a, t[Math.floor(R() * t.length)], en, me); }
      en.forEach((f) => { f.weak = 0; }); roundEnded([me, en]);
      if (!alive(me).length) return false;
    }
    return false;
  }
  const winRate = (team: string[], enemies: SimTeam, n: number, x = 1) => { let w = 0; for (let i = 0; i < n; i++) if (fight(team, enemies, x)) w++; return w / n; };
  /** log of how much stronger (health and damage x k) the test team must be to win half the time */
  function yardstick(team: string[], enemies: SimTeam, n: number, steps = 15) {
    let lo = -6, hi = 14;
    // no top: a team so strong it still wins at the old ceiling keeps being tested higher (its level isn't capped)
    for (let k = 0; k < 20 && winRate(team, enemies, n, Math.exp(hi)) < 0.5; k++) { lo = hi; hi += 10; }
    for (let i = 0; i < steps; i++) { const mid = (lo + hi) / 2; if (winRate(team, enemies, n, Math.exp(mid)) >= 0.5) hi = mid; else lo = mid; }
    return (lo + hi) / 2;
  }
  return { fight, winRate, yardstick };
}

/** yardstick -> level number, from one test's curve (made by tools/level-est.cjs from the ordinary levels) */
export function levelOf(c: { x: number[]; v: number[]; slope: number }, v: number) {
  const n = c.x.length, end = n - 1;
  if (v <= c.v[0]) return Math.max(1, c.x[0] - (c.v[0] - v) / c.slope);
  if (v >= c.v[end]) return c.x[end] + (v - c.v[end]) / c.slope;
  for (let j = 1; j < n; j++) if (v <= c.v[j]) return c.x[j - 1] + ((v - c.v[j - 1]) / (c.v[j] - c.v[j - 1] || 1)) * (c.x[j] - c.x[j - 1]);
  return c.x[end];
}

const cache = new Map<string, number>();
/** Estimated Team Power: the level number this team would have if it were a level, scored by the same three tests as
 *  the Estimated Level Difficulty (the starting Peasant + Archer, the random 6-unit team, the OP 6-unit team), the
 *  average of the three. A quicker version (fewer battles per step), always the same for the same team. */
export function teamPower(enemies: SimTeam): number {
  if (!enemies.length || EST_CURVES.length !== 3) return 0;
  const key = enemies.map((e) => e.join(':')).join(',');
  const hit = cache.get(key); if (hit !== undefined) return hit;
  let seed = 4242; for (const ch of key) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const sim = makeSim(() => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; });
  const tests = [['peasant', 'archer'], EST_TEAMS[0], EST_TEAMS[1]];
  const p = Math.max(1, Math.round(tests.reduce((s, t, i) => s + levelOf(EST_CURVES[i], sim.yardstick(t, enemies, 60, 12)), 0) / 3));
  cache.set(key, p); return p;
}

// ---- the same, worked out in the background (a Web Worker) so the screen never freezes ----
let worker: Worker | null | undefined;
let nextJob = 1;
const jobs = new Map<number, (p: number) => void>();
/** teamPower, worked out off the main thread (falls back to working it out here if workers aren't available). */
export function teamPowerAsync(enemies: SimTeam): Promise<number> {
  const key = enemies.map((e) => e.join(':')).join(',');
  const hit = cache.get(key); if (hit !== undefined) return Promise.resolve(hit);
  if (worker === undefined) {
    try {
      worker = new Worker(new URL('./simWorker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<{ id: number; p: number }>) => { const f = jobs.get(e.data.id); jobs.delete(e.data.id); f?.(e.data.p); };
      worker.onerror = () => { worker = null; for (const f of jobs.values()) f(-1); jobs.clear(); };
    } catch { worker = null; }
  }
  if (!worker) return new Promise((res) => setTimeout(() => res(teamPower(enemies)), 0));
  const id = nextJob++;
  return new Promise((res) => {
    jobs.set(id, (p) => { if (p < 0) { res(teamPower(enemies)); return; } cache.set(key, p); res(p); });
    worker!.postMessage({ id, team: enemies });
  });
}
