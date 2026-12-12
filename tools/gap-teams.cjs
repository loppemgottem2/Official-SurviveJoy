// Picks the team of every level in the gaps: each has up to ten different candidate teams (made in src/rpgmap.ts,
// every unit with its own normal health). Each candidate is played in the battle simulator with the same three test
// teams as tools/level-est.cjs, and the one whose Estimated Level Difficulty is closest to the level's number is used
// (odd levels, like swarms and elites, a bit harder: 1.15x). No two levels ever get the same team.
// usage: node tools/gap-teams.cjs --write   (then run node tools/level-est.cjs --write)
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gapteams-'));
fs.writeFileSync(path.join(tmp, 'entry.ts'), `export { LEVELS, GAP_CANDS } from '${ROOT}/src/rpgmap';\nexport { makeSim, levelOf } from '${ROOT}/src/teamSim';\nexport { EST_CURVES, EST_TEAMS } from '${ROOT}/src/levelTeams';\n`);
execFileSync(path.join(ROOT, 'node_modules/.bin/esbuild'), [path.join(tmp, 'entry.ts'), '--bundle', '--platform=node', '--format=cjs', '--log-level=error', '--outfile=' + path.join(tmp, 'm.cjs')]);
const { LEVELS, GAP_CANDS, makeSim, levelOf, EST_CURVES, EST_TEAMS } = require(path.join(tmp, 'm.cjs'));
let seed = 1; const R = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const sim = makeSim(R);
const TESTS = [['peasant', 'archer'], EST_TEAMS[0], EST_TEAMS[1]];
const est = (team, id) => TESTS.reduce((s, t, i) => { seed = 5000 + id; return s + levelOf(EST_CURVES[i], sim.yardstick(t, team, 80, 12)); }, 0) / 3;
const keyOf = (t) => t.map(([u, , b]) => u + (b > 1 ? '*' + b : '')).sort().join(',');
const taken = new Set(LEVELS.filter((l) => !GAP_CANDS.has(`${l.x},${l.y}`)).map((l) => keyOf(l.enemies)));
const PICK = {};
for (const l of LEVELS) {
  const key = `${l.x},${l.y}`, c = GAP_CANDS.get(key); if (!c) continue;
  const target = l.id * (c.kind === 'normal' ? 1 : 1.15);
  const scored = c.teams.map((t, j) => ({ j, e: est(t, l.id) })).filter((s) => !taken.has(keyOf(c.teams[s.j]))).sort((a, b) => Math.abs(a.e - target) - Math.abs(b.e - target));
  const best = scored[0] ?? { j: 0, e: 0 };
  PICK[key] = best.j; taken.add(keyOf(c.teams[best.j]));
  console.log(`${l.id}\t${c.kind}\test ${best.e.toFixed(0)} (want ${target.toFixed(0)})\t${c.teams[best.j].map((x) => x[0]).join(' ')}`);
}
if (process.argv.includes('--write')) {
  const FILE = path.join(ROOT, 'src/levelTeams.ts');
  let src = fs.readFileSync(FILE, 'utf8').replace(/\n\/\*\*[^\n]*\*\/\nexport const GAP_PICK[^\n]*/g, '').trimEnd();
  src += `\n/** Which candidate team each level in the gaps uses (by its spot "x,y"), picked in the battle simulator so it plays like its number. Made by tools/gap-teams.cjs. */\nexport const GAP_PICK: Record<string, number> = ${JSON.stringify(PICK)};\n`;
  fs.writeFileSync(FILE, src);
}
fs.rmSync(tmp, { recursive: true, force: true });
