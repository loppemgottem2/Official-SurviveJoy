// Estimated Level Difficulty: plays every level in a battle simulator with the game's real unit stats, boss boosts,
// boss buffs, rally and the Poisonous Mystic Shell, and works out what level number each one really plays like.
//
// Three tests, with the same teams for every level:
//  - the starting team (one Peasant and one Archer)
//  - one random 6-unit team (any units)
//  - one random OP 6-unit team (rare and legendary units only)
// each played 400 times per level, so the luck of each battle evens out
// For each: how often it wins (sets the difficulty tag), and the yardstick: how much stronger (health and damage
// x k) those teams must be to win half the time. The yardstick keeps working past the point where a team always
// wins or always loses, so a level that needs teams 3x stronger than another really is that much harder.
// For each test the ordinary levels (no bosses) set a curve from yardstick to level number (smoothed so it only
// goes up); the Estimated Level Difficulty is the average of the three tests' level numbers.
//
// usage: node tools/level-est.cjs            (prints the results)
//        node tools/level-est.cjs --write    (also writes LEVEL_EST and LEVEL_DIFF into src/levelTeams.ts)
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lvest-'));
fs.writeFileSync(path.join(tmp, 'entry.ts'), `export { LEVELS, buffOf, bossStats, shellChance } from '${ROOT}/src/rpgmap';\nexport { UNITS } from '${ROOT}/src/units';\n`);
execFileSync(path.join(ROOT, 'node_modules/.bin/esbuild'), [path.join(tmp, 'entry.ts'), '--bundle', '--platform=node', '--format=cjs', '--log-level=error', '--outfile=' + path.join(tmp, 'm.cjs')]);
const { LEVELS, UNITS, buffOf, bossStats, shellChance } = require(path.join(tmp, 'm.cjs'));
const U = Object.fromEntries(UNITS.map((u) => [u.id, u]));
const NAMES = UNITS.map((u) => u.id);

let seed = 777; const R = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const ch = (p) => R() * 100 < p;

/** One fighter. k = health scale, boss = boss boost (1 = none), buff = boss buff it starts with, x = test-team scale */
function mk(id, k, boss, buff, x = 1) {
  const u = U[id], st = boss > 1 ? { ...u, ...bossStats(u, boss) } : u;
  const bm = Math.max(1, Math.round(u.hp * k * boss * x)), ba = u.atk * boss * x;
  const max = Math.max(1, Math.round(bm * (1 + buff)));
  return { st, ab: u.abilities, boss, buff, base: { max: bm, atk: ba }, max, hp: max, atk: ba * (1 + buff), weak: 0 };
}
const alive = (l) => l.filter((f) => f.hp > 0);
const rallyOf = (l) => (l.some((f) => f.hp > 0 && f.ab.includes('rally')) ? 0.1 : 0);
function roll(a, t, rally, scale) {
  const pOn = a.ab.includes('piercing'), pierce = pOn && !t.ab.includes('blessed');
  if (ch(a.st.miss)) return 0;
  let d = (a.atk * (1 + rally) - a.weak) * scale;
  const arm = Math.max(0, t.st.armor - (t.weak > 0 ? 5 : 0));
  if (!ch(a.st.leth)) d *= 1 - (1 + R() * 69) / 100;
  if (pierce && arm <= 15) d *= 1.5;
  if (ch(a.st.crit)) d *= 1.35 + R() * 0.65;
  d -= d * arm * (pierce ? 0.5 : 1) / 100;
  if (ch(t.st.block)) d /= 2;
  return Math.max(1, Math.round(d));
}
/** a boss fell: its side's buff drops to the strongest boss left (health keeps the same share of the bar) */
function rebuff(side) {
  const buff = Math.max(0, ...alive(side).map((f) => buffOf(f.boss)));
  for (const f of side) {
    if (f.boss > 1 || f.hp <= 0 || f.buff === buff) continue;
    const max = Math.max(1, Math.round(f.base.max * (1 + buff)));
    f.hp = Math.max(1, Math.round((f.hp * max) / f.max)); f.max = max; f.atk = f.base.atk * (1 + buff); f.buff = buff;
  }
}
function damage(x, dmg, side) { x.hp = Math.max(0, x.hp - dmg); if (x.hp <= 0 && x.boss > 1) rebuff(side); }
function strike(a, t, side, other) {
  if (a.ab.includes('mysticshell') && ch(shellChance(a.boss))) { damage(t, 1 + Math.floor(R() * 100), other); return; }
  const targets = [t];
  if (a.ab.includes('splash')) { const al = alive(other), i = al.indexOf(t); for (const j of [i - 1, i + 1]) if (al[j]) targets.push(al[j]); }
  targets.forEach((x, idx) => {
    if (x.hp <= 0) return;
    const dmg = roll(a, x, rallyOf(side), idx ? 0.5 : 1); if (!dmg) return;
    const before = x.hp; damage(x, dmg, other); const dealt = before - x.hp;
    const blessed = x.ab.includes('blessed');
    if (a.ab.includes('lifesteal') && dealt > 0 && a.hp > 0 && !blessed) a.hp = Math.min(a.max, a.hp + Math.max(1, Math.round(dealt)));
    if (!idx && a.ab.includes('weaken') && x.hp > 0 && !blessed) x.weak = Math.max(x.weak, Math.max(1, Math.round(a.atk * 0.5)));
  });
}
/** your team (played like Auto) against a level; x scales your team's health and damage */
function fight(myIds, level, x = 1) {
  const me = myIds.map((id) => mk(id, 1, 1, 0, x));
  const buff = Math.max(0, ...level.enemies.map((e) => buffOf(e[2])));
  const en = level.enemies.map(([id, k, b]) => mk(id, k, b, b > 1 ? 0 : buff));
  for (let round = 0; round < 80; round++) {
    for (const a of alive(me).sort((p, q) => q.atk - p.atk)) {
      if (a.hp <= 0) continue; const left = alive(en); if (!left.length) return true;
      const ko = left.filter((f) => f.hp <= a.atk).sort((p, q) => q.atk - p.atk || p.hp - q.hp);
      strike(a, ko[0] ?? left.sort((p, q) => q.atk - p.atk || p.hp - q.hp)[0], me, en);
    }
    me.forEach((f) => { f.weak = 0; });
    if (!alive(en).length) return true;
    for (const a of alive(en)) { if (a.hp <= 0) continue; const t = alive(me); if (!t.length) return false; strike(a, t[Math.floor(R() * t.length)], en, me); }
    en.forEach((f) => { f.weak = 0; });
    if (!alive(me).length) return false;
  }
  return false;
}

const N = 400;
const STARTER = ['peasant', 'archer'];
const STRONG = UNITS.filter((u) => u.rarity === 'rare' || u.rarity === 'legendary').map((u) => u.id);
// one random 6-unit team and one random OP 6-unit team (rare and legendary units only), the same for every level;
// each team plays every level N times so the luck of each battle evens out
const RANDOM_TEAM = Array.from({ length: 6 }, () => NAMES[Math.floor(R() * NAMES.length)]);
const OP_TEAM = Array.from({ length: 6 }, () => STRONG[Math.floor(R() * STRONG.length)]);
const RANDOM = Array(N).fill(RANDOM_TEAM), OP = Array(N).fill(OP_TEAM), STARTERS = Array(N).fill(STARTER);
console.log('random team:', RANDOM_TEAM.join(' '), '| OP team:', OP_TEAM.join(' '));
const winRate = (teams, l, x = 1) => { let w = 0; for (const t of teams) if (fight(t, l, x)) w++; return w / teams.length; };
/** log of how much stronger (health and damage x k) these teams must be to win half the time */
function yardstick(teams, l) {
  let lo = -6, hi = 14;
  for (let i = 0; i < 15; i++) { const mid = (lo + hi) / 2; if (winRate(teams, l, Math.exp(mid)) >= 0.5) hi = mid; else lo = mid; }
  return (lo + hi) / 2;
}
const TESTS = [['starter', STARTERS], ['random', RANDOM], ['op', OP]];

const rows = LEVELS.map((l) => {
  const r = { l };
  for (const [name, teams] of TESTS) { seed = 1000 + l.id; r[name] = winRate(teams, l); seed = 5000 + l.id; r['y_' + name] = yardstick(teams, l); }
  return r;
});

/** the curve from yardstick to level number, from the ordinary levels (no bosses): pool-adjacent-violators makes it
 *  only go up along the trail; past the Castle Door it carries on at the rate levels were getting harder near the end */
function estimator(key) {
  const blocks = [];
  for (const r of rows.filter((r) => !r.l.bosses)) {
    blocks.push({ v: r[key], w: 1, ids: [r.l.id] });
    while (blocks.length > 1 && blocks[blocks.length - 2].v >= blocks[blocks.length - 1].v) {
      const b = blocks.pop(), a = blocks[blocks.length - 1];
      a.v = (a.v * a.w + b.v * b.w) / (a.w + b.w); a.w += b.w; a.ids.push(...b.ids);
    }
  }
  const curve = blocks.map((b) => ({ x: b.ids.reduce((a, c) => a + c, 0) / b.ids.length, v: b.v }));
  const end = curve[curve.length - 1], ref = curve.find((c) => c.x >= end.x - 40) ?? curve[0];
  const slope = Math.max(0.005, (end.v - ref.v) / Math.max(1, end.x - ref.x));
  return (v) => {
    if (v <= curve[0].v) return Math.max(1, curve[0].x - (curve[0].v - v) / slope);
    if (v >= end.v) return end.x + (v - end.v) / slope;
    for (let j = 1; j < curve.length; j++) if (v <= curve[j].v) { const a = curve[j - 1], b = curve[j]; return a.x + ((v - a.v) / (b.v - a.v || 1)) * (b.x - a.x); }
    return end.x;
  };
}
const ests = TESTS.map(([name]) => { const f = estimator('y_' + name); return rows.map((r) => f(r['y_' + name])); });
// Estimated Level Difficulty: the average of what all three tests say
const est = rows.map((_, i) => Math.max(1, Math.round((ests[0][i] + ests[1][i] + ests[2][i]) / 3)));
est[est.length - 1] = Math.max(est[est.length - 1], LEVELS.length);

// difficulty tag, from all three win rates:
//  Easy:    the starting team wins most of the time (70%+)
//  Medium:  the starting team still wins sometimes (25%+), or the random team almost always wins (90%+)
//  Hard:    the random team wins at least half the time, or the OP team almost always wins (90%+)
//  Extreme: the random team usually loses and even the OP team can lose
const tagOf = (r) => (r.starter >= 0.7 ? 'Easy' : r.starter >= 0.25 || r.random >= 0.9 ? 'Medium' : r.random >= 0.5 || r.op >= 0.9 ? 'Hard' : 'Extreme');
const tags = rows.map(tagOf);

console.log('level\tstart%\trand6%\tOP%\tx start\tx rand\tx OP\test\ttag\tteam');
for (const [i, r] of rows.entries()) if (process.argv.includes('--all') || r.l.bosses || i % 10 === 0 || i > rows.length - 3)
  console.log(`${r.l.id}${r.l.bosses ? '*' : ''}\t${Math.round(r.starter * 100)}\t${Math.round(r.random * 100)}\t${Math.round(r.op * 100)}\t${Math.exp(r.y_starter).toFixed(1)}\t${Math.exp(r.y_random).toFixed(2)}\t${Math.exp(r.y_op).toFixed(2)}\t${est[i]}\t${tags[i]}\t${r.l.enemies.map((e) => e[0] + (e[2] > 1 ? `[x${e[2]}]` : '')).join(' ')}`);
console.log('tags:', ['Easy', 'Medium', 'Hard', 'Extreme'].map((t) => t + ' ' + tags.filter((x) => x === t).length).join(', '));
if (process.argv.includes('--write')) {
  const FILE = path.join(ROOT, 'src/levelTeams.ts');
  let src = fs.readFileSync(FILE, 'utf8').replace(/\n\/\*\*[^\n]*\*\/\nexport const LEVEL_(EST|DIFF|RAND6)[^\n]*/g, '').trimEnd();
  src += `\n/** Estimated Level Difficulty of every level (by level number), from a battle simulator: what level number it really plays like (the average of the starting-team, random-team and OP-team tests). Made by tools/level-est.cjs. */\nexport const LEVEL_EST: number[] = [${est.join(', ')}];`;
  src += `\n/** Difficulty tag of every level (by level number), from the same three tests. Made by tools/level-est.cjs. */\nexport const LEVEL_DIFF: ('Easy' | 'Medium' | 'Hard' | 'Extreme')[] = [${tags.map((t) => `'${t}'`).join(', ')}];`;
  src += `\n/** How often the random 6-unit test team wins each level (0-100), by level number. Made by tools/level-est.cjs. */\nexport const LEVEL_RAND6: number[] = [${rows.map((r) => Math.round(r.random * 100)).join(', ')}];\n`;
  fs.writeFileSync(FILE, src);
}
fs.rmSync(tmp, { recursive: true, force: true });
