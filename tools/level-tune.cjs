// Tunes every ordinary level (no bosses) so it plays like its number on the trail: plays it in the battle simulator
// with the same three test teams as tools/level-est.cjs, and if its Estimated Level Difficulty is far off its number,
// scales its enemies' health (LEVEL_K in src/levelTeams.ts, by level number) until it fits. Boss levels are left alone.
// usage: node tools/level-tune.cjs --write   (then run node tools/level-est.cjs --write)
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lvtune-'));
fs.writeFileSync(path.join(tmp, 'entry.ts'), `export { LEVELS } from '${ROOT}/src/rpgmap';\nexport { makeSim, levelOf } from '${ROOT}/src/teamSim';\nexport { EST_CURVES, EST_TEAMS, LEVEL_K } from '${ROOT}/src/levelTeams';\n`);
execFileSync(path.join(ROOT, 'node_modules/.bin/esbuild'), [path.join(tmp, 'entry.ts'), '--bundle', '--platform=node', '--format=cjs', '--log-level=error', '--outfile=' + path.join(tmp, 'm.cjs')]);
const { LEVELS, makeSim, levelOf, EST_CURVES, EST_TEAMS, LEVEL_K } = require(path.join(tmp, 'm.cjs'));
let seed = 1; const R = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const sim = makeSim(R);
const TESTS = [['peasant', 'archer'], EST_TEAMS[0], EST_TEAMS[1]];
const estOf = (l, m) => {
  const en = l.enemies.map(([u, k, b, nb]) => [u, k * m, b, nb]);
  return TESTS.reduce((s, t, i) => { seed = 5000 + l.id; return s + levelOf(EST_CURVES[i], sim.yardstick(t, en, 150, 13)); }, 0) / 3;
};
const K = LEVELS.map((l, i) => (LEVEL_K && LEVEL_K.length === LEVELS.length ? LEVEL_K[i] : 1));
for (const l of LEVELS) {
  if (l.bosses) continue;
  const lo = l.id * 0.75 - 4, hi = l.id * 1.15 + 12, e = estOf(l, 1);
  if (e >= lo && e <= hi) continue;
  const target = l.id; let a = Math.log(0.08), b = Math.log(8); // multiplier on the health it has now
  for (let i = 0; i < 10; i++) { const mid = (a + b) / 2; if (estOf(l, Math.exp(mid)) > target) b = mid; else a = mid; }
  const m = Math.exp((a + b) / 2);
  K[l.id - 1] = +(K[l.id - 1] * m).toFixed(3);
  console.log(`${l.id}\test ${e.toFixed(0)} -> ${estOf(l, m).toFixed(0)}\tx${m.toFixed(2)}\t${l.enemies.map((x) => x[0]).join(' ')}`);
}
if (process.argv.includes('--write')) {
  const FILE = path.join(ROOT, 'src/levelTeams.ts');
  let src = fs.readFileSync(FILE, 'utf8').replace(/\n\/\*\*[^\n]*\*\/\nexport const LEVEL_K[^\n]*/g, '').trimEnd();
  src += `\n/** Health scale on top of each level's team (by level number), so ordinary levels play like their number. Made by tools/level-tune.cjs. */\nexport const LEVEL_K: number[] = [${K.join(', ')}];\n`;
  fs.writeFileSync(FILE, src);
}
fs.rmSync(tmp, { recursive: true, force: true });
