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
//        add --cached to reuse the last run's battle results (only the curve is worked out again)
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lvest-'));
fs.writeFileSync(path.join(tmp, 'entry.ts'), `export { LEVELS } from '${ROOT}/src/rpgmap';\nexport { UNITS } from '${ROOT}/src/units';\nexport { makeSim } from '${ROOT}/src/teamSim';\n`);
execFileSync(path.join(ROOT, 'node_modules/.bin/esbuild'), [path.join(tmp, 'entry.ts'), '--bundle', '--platform=node', '--format=cjs', '--log-level=error', '--outfile=' + path.join(tmp, 'm.cjs')]);
const { LEVELS, UNITS, makeSim } = require(path.join(tmp, 'm.cjs'));
const U = Object.fromEntries(UNITS.map((u) => [u.id, u]));
const NAMES = UNITS.map((u) => u.id);

let seed = 777; const R = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const sim = makeSim(R); // the same battle simulator the game uses (src/teamSim.ts)

const N = 400;
const STARTER = ['peasant', 'archer'];
const STRONG = UNITS.filter((u) => u.rarity === 'rare' || u.rarity === 'legendary').map((u) => u.id);
// one random 6-unit team and one random OP 6-unit team (rare and legendary units only), the same for every level;
// each team plays every level N times so the luck of each battle evens out
const RANDOM_TEAM = Array.from({ length: 6 }, () => NAMES[Math.floor(R() * NAMES.length)]);
const OP_TEAM = Array.from({ length: 6 }, () => STRONG[Math.floor(R() * STRONG.length)]);
console.log('random team:', RANDOM_TEAM.join(' '), '| OP team:', OP_TEAM.join(' '));
const TESTS = [['starter', STARTER], ['random', RANDOM_TEAM], ['op', OP_TEAM]];

const CACHE = path.join(os.tmpdir(), 'lvest-rows.json');
const cached = process.argv.includes('--cached') && fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : null;
const rows = cached ? cached.map((r, i) => ({ ...r, l: LEVELS[i] })) : LEVELS.map((l) => {
  const r = { l };
  for (const [name, team] of TESTS) { seed = 1000 + l.id; r[name] = sim.winRate(team, l.enemies, N); seed = 5000 + l.id; r['y_' + name] = sim.yardstick(team, l.enemies, N); }
  return r;
});
if (!cached) fs.writeFileSync(CACHE, JSON.stringify(rows.map(({ l, ...r }) => r)));

/** the curve from yardstick to level number, from the ordinary levels (no bosses), by rank: the levels sorted by how
 *  strong they are are matched to the level numbers in order, so a level stronger than 40% of the ordinary levels
 *  plays like the level 40% of the way along the trail (lightly smoothed). Unlike following the trail order, one strong
 *  early level can't flatten long stretches of the curve, and the weakest and strongest levels aren't pulled toward the
 *  middle. Past the strongest ordinary level it carries on at the rate strength was rising near the end. */
const CURVES = [];
function estimator(key) {
  const base = rows.filter((r) => !r.l.bosses), vs = base.map((r) => r[key]).sort((a, b) => a - b), xs = base.map((r) => r.l.id).sort((a, b) => a - b);
  const G = 3, raw = [];
  for (let i = 0; i < vs.length; i += G) { const v = vs.slice(i, i + G), x = xs.slice(i, i + G); raw.push({ v: v.reduce((a, c) => a + c, 0) / v.length, x: x.reduce((a, c) => a + c, 0) / x.length }); }
  const curve = raw.filter((c, i) => i === 0 || c.v > raw[i - 1].v + 1e-6);
  const end = curve[curve.length - 1], ref = curve.find((c) => c.x >= end.x - 60) ?? curve[0];
  const slope = Math.max(0.002, (end.v - ref.v) / Math.max(1, end.x - ref.x));
  CURVES.push({ x: curve.map((c) => +c.x.toFixed(2)), v: curve.map((c) => +c.v.toFixed(4)), slope: +slope.toFixed(5) });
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
  let src = fs.readFileSync(FILE, 'utf8').replace(/\n\/\*\*[^\n]*\*\/\nexport const (LEVEL_(EST|DIFF|RAND6)|EST_CURVES|EST_TEAMS)[^\n]*/g, '').trimEnd();
  src += `\n/** Estimated Level Difficulty of every level (by level number), from a battle simulator: what level number it really plays like (the average of the starting-team, random-team and OP-team tests). Made by tools/level-est.cjs. */\nexport const LEVEL_EST: number[] = [${est.join(', ')}];`;
  src += `\n/** Difficulty tag of every level (by level number), from the same three tests. Made by tools/level-est.cjs. */\nexport const LEVEL_DIFF: ('Easy' | 'Medium' | 'Hard' | 'Extreme')[] = [${tags.map((t) => `'${t}'`).join(', ')}];`;
  src += `\n/** How often the random 6-unit test team wins each level (0-100), by level number. Made by tools/level-est.cjs. */\nexport const LEVEL_RAND6: number[] = [${rows.map((r) => Math.round(r.random * 100)).join(', ')}];\n`;
  src += `/** The random and OP 6-unit test teams. Made by tools/level-est.cjs. */\nexport const EST_TEAMS: string[][] = ${JSON.stringify([RANDOM_TEAM, OP_TEAM])};\n`;
  src += `/** Each test's curve from yardstick to level number (starting team, random team, OP team), for the Estimated Team Power. Made by tools/level-est.cjs. */\nexport const EST_CURVES: { x: number[]; v: number[]; slope: number }[] = ${JSON.stringify(CURVES)};\n`;
  fs.writeFileSync(FILE, src);
}
fs.rmSync(tmp, { recursive: true, force: true });
