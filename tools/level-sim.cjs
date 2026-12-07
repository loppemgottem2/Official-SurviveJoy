// Plays every level against random 6-unit teams and picks, for each level, a unique enemy team whose
// win rate fits a curve: easy near Home, about even in the middle, very hard by the castle.
const fs = require('fs');
const m = require(process.argv[2]); // bundled rpgmap (npx esbuild src/rpgmap.ts --bundle --format=cjs --outfile=/tmp/rpgmap.cjs)
// usage: node tools/level-sim.cjs /tmp/rpgmap.cjs src/levelTeams.ts   (unit stats below must match src/units.ts)
const OUT = process.argv[3];
const U = { // hp, atk, miss, crit, leth, armor, block, abilities
  peasant: [70, 10, 9, 5, 50, 0, 5, []], farmer: [75, 14, 5, 6, 60, 5, 10, ['piercing']], goblin: [80, 14, 5, 14, 85, 15, 0, ['piercing']],
  skeleton: [85, 12, 15, 8, 69, 25, 0, []], guard: [100, 20, 7, 17, 85, 15, 20, ['piercing']], archer: [80, 18, 12, 18, 50, 0, 0, ['piercing']],
  zombie: [120, 17, 15, 15, 55, 15, 0, ['lifesteal']], apprentice: [75, 15, 25, 5, 40, 0, 5, ['weaken', 'splash']],
  crossbowman: [85, 21, 5, 30, 75, 15, 5, ['piercing']], knight: [100, 25, 5, 20, 87, 40, 25, ['piercing']], werewolf: [130, 20, 6, 17, 70, 10, 5, []],
  wizard: [75, 18, 6, 15, 80, 5, 10, ['weaken', 'splash']], king: [115, 22, 3, 15, 86, 17, 20, ['rally', 'weaken', 'piercing']], angel: [115, 20, 3, 18, 75, 5, 25, ['blessed']],
};
const NAMES = Object.keys(U);
const POOL = { meadow: ['peasant', 'farmer'], farm: ['farmer', 'peasant', 'guard'], forest: ['werewolf', 'archer', 'peasant'], hills: ['goblin', 'archer'],
  church: ['apprentice', 'wizard', 'angel'], beach: ['skeleton', 'goblin', 'zombie'], cemetery: ['zombie', 'skeleton', 'werewolf', 'wizard'], castle: ['guard', 'knight', 'crossbowman', 'archer', 'king'] };

let seed = 12345; const R = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const ch = (p) => R() * 100 < p;
function mk(name, k) { const s = U[name]; const hp = Math.max(1, Math.round(s[0] * k)); return { n: name, s, max: hp, hp, atk: s[1], ab: s[7], weak: 0 }; } // scaling only adds health
function roll(a, t, rally, scale) {
  const pOn = a.ab.includes('piercing'), pierce = pOn && !t.ab.includes('blessed');
  if (ch(a.s[2])) return 0;
  let d = (a.atk * (1 + rally) - a.weak) * scale;
  const arm = Math.max(0, t.s[5] - (t.weak > 0 ? 5 : 0));
  if (!ch(a.s[4])) d *= 1 - (1 + R() * 69) / 100;
  if (pierce && arm <= 15) d *= 1.5;
  if (ch(a.s[3])) d *= 1.35 + R() * 0.65;
  d -= d * arm * (pierce ? 0.5 : 1) / 100;
  if (ch(t.s[6])) d /= 2;
  return Math.max(1, Math.round(d));
}
const alive = (l) => l.filter((f) => f.hp > 0);
const rallyOf = (l) => (l.some((f) => f.hp > 0 && f.ab.includes('rally')) ? 0.1 : 0);
function strike(a, t, side, other) {
  const targets = [t];
  if (a.ab.includes('splash')) { const al = alive(other), i = al.indexOf(t); for (const j of [i - 1, i + 1]) if (al[j]) targets.push(al[j]); }
  targets.forEach((x, idx) => {
    if (x.hp <= 0) return;
    const dmg = roll(a, x, rallyOf(side), idx ? 0.5 : 1); if (!dmg) return;
    const before = x.hp; x.hp = Math.max(0, x.hp - dmg); const dealt = before - x.hp;
    const blessed = x.ab.includes('blessed');
    if (a.ab.includes('lifesteal') && dealt > 0 && a.hp > 0 && !blessed) a.hp = Math.min(a.max, a.hp + Math.max(1, Math.round(dealt * 0.5)));
    if (!idx && a.ab.includes('weaken') && x.hp > 0 && !blessed) x.weak = Math.max(x.weak, Math.max(1, Math.round(a.atk * 0.5)));
  });
}
function fight(myNames, foe, k) {
  const me = myNames.map((n) => mk(n, 1)), en = foe.map((n) => mk(n, k));
  for (let round = 0; round < 80; round++) {
    for (const a of alive(me).sort((x, y) => y.atk - x.atk)) { // like Auto
      if (a.hp <= 0) continue; const left = alive(en); if (!left.length) return true;
      const ko = left.filter((f) => f.hp <= a.atk).sort((x, y) => y.atk - x.atk || x.hp - y.hp);
      strike(a, ko[0] ?? left.sort((x, y) => y.atk - x.atk || x.hp - y.hp)[0], me, en);
    }
    me.forEach((f) => { f.weak = 0; });
    if (!alive(en).length) return true;
    for (const a of alive(en)) { if (a.hp <= 0) continue; const t = alive(me); if (!t.length) return false; strike(a, t[Math.floor(R() * t.length)], en, me); }
    en.forEach((f) => { f.weak = 0; });
    if (!alive(me).length) return false;
  }
  return false;
}
const rteam = () => Array.from({ length: 6 }, () => NAMES[Math.floor(R() * NAMES.length)]);
const TEAMS = Array.from({ length: 4000 }, rteam); // the same random player teams for every test
function rate(foe, k, n) { let w = 0; for (let i = 0; i < n; i++) if (fight(TEAMS[(i * 7919) % TEAMS.length], foe, k)) w++; return w / n; }

const L = m.LEVELS, HOME = m.HOME, CASTLE = { x: 352, y: 128 };
const prog = L.map((l) => { const dh = Math.hypot(l.x - HOME.x, l.y - HOME.y), dc = Math.hypot(l.x - CASTLE.x, l.y - CASTLE.y); return dh / (dh + dc); });
const order = L.map((_, i) => i).sort((a, b) => prog[a] - prog[b]);
const tOf = []; order.forEach((i, r) => { tOf[i] = r / (L.length - 1); });
const target = (t) => 1 / (1 + Math.exp(9 * (t - 0.52))); // ~99% near Home, ~50% mid, ~1% at the castle
const key = (t) => [...t].sort().join(',');
const seen = new Set(), out = [];
const FINAL = ['knight', 'knight', 'knight', 'knight', 'king', 'angel']; // at the castle door
const last = L.findIndex((l) => l.name === 'Castle Door'); // the final level sits at the castle door
if (last < 0) throw new Error('no Castle Door level');
const kOf = (t) => +(1 + 0.25 * t).toFixed(3);
const kFinal = 1.05; // health boost is at most +5%
const finalW = rate(FINAL, kFinal, 1000);
out[last] = { units: FINAL, k: kFinal }; seen.add(key(FINAL));
const first0 = 0; out[first0] = { units: ['peasant'], k: 1, w: 1, want: 1 }; seen.add(key(['peasant'])); // Level 1: one Peasant
// special squads, placed along the way: 3 Farmers early, 4 Werewolves mid-map, 6 Zombies a bit further
const SPECIAL = [[0.15, ['farmer', 'farmer', 'farmer']], [0.45, ['werewolf', 'werewolf', 'werewolf', 'werewolf']], [0.6, ['zombie', 'zombie', 'zombie', 'zombie', 'zombie', 'zombie']]];
for (const [at, sq] of SPECIAL) {
  let bi = -1, bd = Infinity;
  for (let i = 0; i < L.length; i++) { if (out[i]) continue; const d = Math.abs(tOf[i] - at); if (d < bd) { bd = d; bi = i; } }
  const want = target(tOf[bi]); let k = 1, w = rate(sq, k, 400);
  if (want > 0.9) { k = 1; w = rate(sq, k, 400); } // early on: normal stats
  else while (w > want && k < 1.05) { k = +(k + 0.01).toFixed(2); w = rate(sq, k, 400); } // stronger stats until it fits its spot
  out[bi] = { units: sq, k, w, want }; seen.add(key(sq));
}
// a little randomness: about a third of levels are a bit easier or harder than where they sit
const jit = L.map((_, i) => { const h = Math.sin(i * 12.9898) * 43758.5453; const r = h - Math.floor(h); return r < 0.33 ? (r < 0.165 ? -1 : 1) * (0.5 + r * 3) : 0; });
const aim = (i) => { const t = tOf[i]; return 1 / (1 + Math.exp(9 * (t - 0.52) + jit[i])); };
for (let r = 0; r < order.length; r++) {
  if (out[order[r]]) continue; // fixed levels
  const i = order[r], t = tOf[i], lv = L[i], k = kOf(t), want = aim(i);
  // stronger units only further out: commons first, then uncommons, rares, and legendaries near the castle
  const TIER = [['peasant', 'farmer', 'goblin', 'skeleton'], ['guard', 'archer', 'zombie', 'apprentice'], ['crossbowman', 'knight', 'werewolf', 'wizard'], ['king', 'angel']];
  const open = TIER.slice(0, t < 0.1 ? 1 : t < 0.25 ? 2 : t < 0.45 ? 3 : 4).flat();
  const NAMESt = open;
  const pool0 = lv.theme === 'bridge' ? ['goblin', ...POOL[lv.area]] : POOL[lv.area];
  const pool = pool0.filter((u) => open.includes(u)).length ? pool0.filter((u) => open.includes(u)) : open;
  const pick = () => { const from = R() < 0.65 ? pool : NAMESt; return from[Math.floor(R() * from.length)]; };
  const cands = [];
  for (let c = 0; c < 700; c++) {
    const size = Math.max(1, Math.min(6, Math.round(1 + 5.4 * t + (R() - 0.5) * 2.6)));
    const team = [];
    if (R() < 0.22) { const u = pick(); for (let j = 0; j < size; j++) team.push(u); } else for (let j = 0; j < size; j++) team.push(pick());
    const kk = key(team); if (seen.has(kk) || cands.some((x) => x.kk === kk)) continue;
    const kc = +(1 + R() * 0.05 * Math.min(1, t * 1.6)).toFixed(2); // at most +5% health: the team itself makes it hard
    cands.push({ team, kk, k: kc, w: rate(team, kc, 50) });
  }
  cands.sort((a, b) => Math.abs(a.w - want) - Math.abs(b.w - want));
  const top = cands.slice(0, 6).map((c) => ({ ...c, w: rate(c.team, c.k, 500) })).sort((a, b) => Math.abs(a.w - want) - Math.abs(b.w - want));
  let best = top[0];
  // then keep swapping or adding units until the team fits its spot (the team does the work, not stats)
  const err = (w) => Math.abs(w - want);
  for (let step = 0; step < 160 && err(best.w) > 0.04; step++) {
    const team = [...best.team], r0 = R();
    if (best.w > want && team.length < 6 && r0 < 0.35) team.push(pick());
    else if (best.w < want && team.length > 1 && r0 < 0.35) team.splice(Math.floor(R() * team.length), 1);
    else team[Math.floor(R() * team.length)] = pick();
    const kk = key(team); if (seen.has(kk)) continue;
    const w = rate(team, best.k, 120);
    if (err(w) < err(best.w)) { const w2 = rate(team, best.k, 400); if (err(w2) < err(best.w)) best = { team, kk, k: best.k, w: w2 }; }
  }
  seen.add(best.kk); out[i] = { units: best.team, k: best.k, w: best.w, want };
}
out[last].w = rate(FINAL, kFinal, 1000); out[last].want = target(1);
// the castle door must be the hardest level: if anything else came out harder, make its team tougher
{
  const hardest = Math.min(...out.filter((_, i) => i !== last).map((o) => o.w));
  const ALLT = ['knight', 'king', 'angel', 'werewolf', 'crossbowman', 'guard', 'wizard', 'zombie'];
  let team = [...FINAL], w = out[last].w;
  for (let step = 0; step < 400 && w >= hardest; step++) {
    const t2 = [...team]; t2[Math.floor(R() * 6)] = ALLT[Math.floor(R() * ALLT.length)];
    if (seen.has(key(t2))) continue;
    const w2 = rate(t2, kFinal, 600); if (w2 < w) { team = t2; w = w2; }
  }
  out[last] = { units: team, k: kFinal, w, want: 0 };
  console.log('castle door', team.join(' '), 'wins', Math.round(w * 1000) / 10 + '%', 'hardest other', Math.round(hardest * 1000) / 10 + '%');
}
out[first0].w = rate(['peasant'], 1, 300);
const lines = L.map((l, i) => `  [${out[i].k}, ${out[i].units.map((u) => `'${u}'`).join(', ')}], // Lv ${l.id} ${l.area}: wins ${Math.round(out[i].w * 100)}% (aim ${Math.round(out[i].want * 100)}%)`);
fs.writeFileSync(OUT, `// Made by a battle simulator: each level was played against thousands of random 6-unit teams and given\n// a unique enemy team so it's easy near Home, about even mid-map and hardest by the castle.\n// [stat scale, ...enemy units] by level number (1-${L.length}).\nexport const LEVEL_TEAMS: [number, ...string[]][] = [\n${lines.join('\n')}\n];\n/** How often a random 6-unit team beat each level in the simulator (0-100), by level number. */\nexport const LEVEL_WIN: number[] = [${out.map((o) => Math.round(o.w * 100)).join(', ')}];\n`);
const byT = order.map((i) => [Math.round(tOf[i] * 100), L[i].id, L[i].area, Math.round(out[i].w * 100), Math.round(out[i].want * 100), out[i].units.join(' ')]);
for (const r of byT.filter((_, j) => j % 8 === 0 || j > byT.length - 4)) console.log(r.join('\t'));
console.log('unique', new Set(out.map((o) => key(o.units))).size, 'of', out.length, 'units used', new Set(out.flatMap((o) => o.units)).size);
