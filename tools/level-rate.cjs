// Re-checks how hard every level is, without changing any enemy team. Each level in src/levelTeams.ts is played
// against (1) the starting team, one Peasant and one Archer, and (2) thousands of random 6-unit teams made of
// any units. The battle rules and unit stats come from tools/level-sim.cjs.
// usage: node tools/level-rate.cjs            (prints both win rates per level)
//        node tools/level-rate.cjs --write    (also writes LEVEL_WIN and the comments in src/levelTeams.ts)
const fs = require('fs'), path = require('path');
const simSrc = fs.readFileSync(path.join(__dirname, 'level-sim.cjs'), 'utf8');
const engine = simSrc.slice(simSrc.indexOf('const U = {'), simSrc.indexOf('// The test teams'));
const { U, fight, R } = new Function(engine.replace('const OUT = process.argv[3];', '') + '\nreturn { U, fight, R };')();
const FILE = path.join(__dirname, '../src/levelTeams.ts');
let src = fs.readFileSync(FILE, 'utf8');
const lines = src.split('\n');
const rows = lines.map((l, i) => [l, i]).filter(([l]) => /^\s*\[\d/.test(l) && l.includes('// Lv'));
const NAMES = Object.keys(U);
const STARTER = ['peasant', 'archer'];
const N = 3000;
const RANDOM = Array.from({ length: N }, () => Array.from({ length: 6 }, () => NAMES[Math.floor(R() * NAMES.length)]));
const out = rows.map(([l, i]) => {
  const arr = JSON.parse(l.slice(0, l.indexOf('//')).trim().replace(/,$/, '').replace(/'/g, '"'));
  const [k, ...foe] = arr;
  let s = 0, r = 0;
  for (let j = 0; j < N; j++) { if (fight(STARTER, foe, k)) s++; if (fight(RANDOM[j], foe, k)) r++; }
  return { i, l, foe, starter: Math.round(s / N * 100), random: Math.round(r / N * 100) };
});
for (const [n, o] of out.entries()) console.log(`${n + 1}\t${o.starter}\t${o.random}\t${o.foe.join(' ')}`);
if (process.argv.includes('--write')) {
  for (const o of out) lines[o.i] = o.l.replace(/\/\/ Lv (\d+) (\w+):.*/, `// Lv $1 $2: starting team wins ${o.starter}%, random 6 units win ${o.random}%`);
  src = lines.join('\n').replace(/\n\/\*\*[^\n]*\*\/\nexport const LEVEL_WIN[^\n]*/, '').replace(/\n\/\*\*[^\n]*\*\/\nexport const LEVEL_(START|RANDOM)[^\n]*/g, '').trimEnd()
    + `\n/** How often the starting team (one Peasant, one Archer) wins each level (0-100), by level number. Made by tools/level-rate.cjs. */\nexport const LEVEL_START: number[] = [${out.map((o) => o.starter).join(', ')}];`
    + `\n/** How often a random 6-unit team (any units) wins each level (0-100), by level number. */\nexport const LEVEL_RANDOM: number[] = [${out.map((o) => o.random).join(', ')}];\n`;
  fs.writeFileSync(FILE, src);
}
