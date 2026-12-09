// Plays every level against random 6-unit teams and picks, for each level, a unique enemy team whose
// win rate fits a curve: easy near Home, about even in the middle, very hard by the castle.
const fs = require('fs');
const m = require(process.argv[2]); // bundled rpgmap (npx esbuild src/rpgmap.ts --bundle --format=cjs --outfile=/tmp/rpgmap.cjs)
// usage: node tools/level-sim.cjs /tmp/rpgmap.cjs src/levelTeams.ts   (unit stats below must match src/units.ts)
const OUT = process.argv[3];
const U = { // hp, atk, miss, crit, leth, armor, block, abilities
  peasant: [70,  10,  9,  5,  50,  0,  5,  []], farmer: [75,  14,  5,  10,  60,  0,  10,  ['piercing']], guard: [78,  20,  2,  20,  75,  15,  15,  ['piercing']],
  archer: [75,  18,  12,  18,  60,  0,  0,  ['piercing']], crossbowman: [85,  22,  2,  30,  90,  15,  8,  ['piercing']], knight: [75,  25,  5,  20,  80,  40,  40,  ['piercing']],
  king: [75,  20,  3,  15,  70,  17,  13,  ['rally',  'piercing']], forager: [65,  8,  10,  4,  45,  0,  5,  []], shellwarrior: [78,  13,  3,  15,  70,  5,  38,  ['mysticshell']],
  goblin: [80,  14,  5,  14,  75,  15,  0,  ['piercing']], skeleton: [85,  12,  10,  8,  69,  25,  0,  []], zombie: [120,  19,  10,  15,  68,  15,  0,  ['lifesteal']],
  apprentice: [75,  15,  25,  5,  50,  0,  10,  ['weaken',  'splash']], werewolf: [130,  20,  6,  17,  90,  10,  10,  []], wizard: [75,  18,  6,  15,  70,  5,  15,  ['weaken',  'splash']],
  angel: [120,  23,  3,  18,  65,  20,  17,  ['blessed']],
};
const NAMES = Object.keys(U);
// Units that fit each area of the map (repeats = more likely). The core units make up most of a team;
// the extras are the odd surprise (at most CAP of them in one team), so every team still fits its area.
const POOL = {
  meadow: ['peasant', 'peasant', 'farmer', 'farmer'], // Peasants, then Farmers
  farm: ['farmer', 'farmer', 'farmer', 'peasant', 'peasant', 'archer', 'forager'], // barns and fields: farm folk and foragers
  forest: ['werewolf', 'werewolf', 'archer', 'archer', 'peasant', 'goblin', 'forager', 'forager'],
  hills: ['goblin', 'goblin', 'goblin', 'archer', 'archer', 'skeleton'],
  church: ['apprentice', 'apprentice', 'wizard', 'wizard', 'angel', 'peasant'],
  beach: ['shellwarrior', 'shellwarrior', 'shellwarrior', 'zombie', 'zombie', 'skeleton', 'skeleton', 'peasant'], // Shell Warriors live here
  cemetery: ['skeleton', 'skeleton', 'zombie', 'zombie', 'werewolf'],
  castle: ['guard', 'guard', 'knight', 'knight', 'crossbowman', 'crossbowman', 'archer', 'king', 'angel'],
};
const EXTRA = { meadow: ['goblin'], farm: ['werewolf'], forest: ['crossbowman'], hills: ['werewolf'], church: ['king'],
  beach: ['crossbowman', 'goblin', 'forager'], cemetery: ['wizard', 'apprentice', 'knight'], castle: [] }; // wolves raid the farm, a pirate on the beach, magic or a cursed knight in the graves
const CAP = { meadow: 1, farm: 2, forest: 1, hills: 2, church: 1, beach: 1, cemetery: 1, castle: 0 };
// strong units only show up once you're far enough along the trail (0 = portal, 1 = Castle Door)
const GATE = { farmer: 0.04, goblin: 0.06, archer: 0.1, skeleton: 0.18, apprentice: 0.25, zombie: 0.3, werewolf: 0.32, guard: 0.35, wizard: 0.4,
  crossbowman: 0.45, knight: 0.55, angel: 0.7, king: 0.75 }; // the first levels are Peasants, then Farmers join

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
  if (a.ab.includes('mysticshell') && ch(0.001)) { t.hp = Math.max(0, t.hp - (1 + Math.floor(R() * 1000))); return; } // Poisonous Mystic Shell: 0.001%, 1-1000 damage
  const targets = [t];
  if (a.ab.includes('splash')) { const al = alive(other), i = al.indexOf(t); for (const j of [i - 1, i + 1]) if (al[j]) targets.push(al[j]); }
  targets.forEach((x, idx) => {
    if (x.hp <= 0) return;
    const dmg = roll(a, x, rallyOf(side), idx ? 0.5 : 1); if (!dmg) return;
    const before = x.hp; x.hp = Math.max(0, x.hp - dmg); const dealt = before - x.hp;
    const blessed = x.ab.includes('blessed');
    if (a.ab.includes('lifesteal') && dealt > 0 && a.hp > 0 && !blessed) a.hp = Math.min(a.max, a.hp + Math.max(1, Math.round(dealt)));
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
// The test teams are what a player might have at that point on the trail: commons and uncommons near the
// portal, rares coming in mid-way, legendaries only near the castle. Same random numbers for every test.
const TIERS = [['peasant', 'farmer', 'goblin', 'skeleton', 'forager', 'shellwarrior'], ['guard', 'archer', 'zombie', 'apprentice'], ['crossbowman', 'knight', 'werewolf', 'wizard'], ['king', 'angel']];
const SEEDS = Array.from({ length: 4000 }, () => Array.from({ length: 6 }, () => [R(), R()]));
let CUR_T = 0; // where on the trail the level being tested sits (0 = portal, 1 = Castle Door)
const playerSize = (t) => 1 + t * 22; // how many units a player likely has by then
function teamAt(i, t) {
  // a real player starts with one Peasant and buys more from crates: ~2 units by Level 10, 3-4 by Level 30, 6 by mid-trail
  const size = Math.max(1, Math.min(6, Math.round(playerSize(t) + (SEEDS[i][0][0] - 0.5) * 1.6)));
  const w = [1, Math.min(1, 0.3 + t * 1.6), Math.min(0.7, Math.max(0, (t - 0.3) * 1.4)), Math.min(0.3, Math.max(0, (t - 0.65) * 0.9))]; // rares and legendaries come slowly (crates)
  const tot = w.reduce((a, b) => a + b, 0);
  return SEEDS[i].slice(0, size).map(([a, b], j) => { if (j === 0 && t < 0.2) return 'peasant'; let x = a * tot, k = 0; while (x >= w[k]) { x -= w[k]; k++; } return TIERS[k][Math.floor(b * TIERS[k].length)]; });
}
function rate(foe, k, n) { let w = 0; for (let i = 0; i < n; i++) if (fight(teamAt((i * 7919) % SEEDS.length, CUR_T), foe, k)) w++; return w / n; }

const L = m.LEVELS; // already numbered along the trail from the portal (Level 1) to the Castle Door
const n = L.length;
const order = L.map((_, i) => i);
const tOf = L.map((_, i) => i / (n - 1));
// slow, then steeper: about half the trail Easy, a long Medium stretch, then Hard and a few Extreme by the castle
const target = (t) => 1 / (1 + Math.exp(7 * (t - 0.66)));
const key = (t) => [...t].sort().join(',');
const seen = new Set(), out = [];
const FINAL = ['knight', 'knight', 'knight', 'knight', 'king', 'angel']; // at the castle door
const last = L.findIndex((l) => l.name === 'Castle Door');
if (last !== n - 1) throw new Error('Castle Door must be the last level');
const kFinal = 1; // no boost: enemies have the same stats as your units
out[last] = { units: FINAL, k: kFinal }; seen.add(key(FINAL));
// the first levels step up one small bit at a time (you start with a single Peasant)
const START = [['peasant'], ['peasant'], ['peasant', 'peasant'], ['farmer'], ['peasant', 'peasant', 'peasant'], ['peasant', 'farmer'], ['farmer', 'farmer'],
  ['peasant', 'peasant', 'farmer'], ['peasant', 'peasant', 'peasant', 'peasant']];
START.forEach((u, i) => { CUR_T = tOf[i]; out[i] = { units: u, k: 1, w: rate(u, 1, 400), want: target(tOf[i]) }; seen.add(key(u)); }); // (a second single Peasant on purpose)
// special squads, each where it fits: 3 Farmers on the farm, 4 Werewolves in the forest, 6 Zombies on the beach or in the cemetery
const SPECIAL = [[0.12, ['farm'], ['farmer', 'farmer', 'farmer']], [0.4, ['forest'], ['werewolf', 'werewolf', 'werewolf', 'werewolf']],
  [0.62, ['cemetery', 'beach'], ['zombie', 'zombie', 'zombie', 'zombie', 'zombie', 'zombie']]];
for (const [at, areas, sq] of SPECIAL) {
  let bi = -1, bd = Infinity;
  for (let i = 1; i < n - 1; i++) { if (out[i] || !areas.includes(L[i].area)) continue; const d = Math.abs(tOf[i] - at); if (d < bd) { bd = d; bi = i; } }
  if (bi < 0) continue;
  CUR_T = tOf[bi];
  out[bi] = { units: sq, k: 1, w: rate(sq, 1, 400), want: target(tOf[bi]) }; seen.add(key(sq));
}
// a little randomness: about a quarter of levels are a bit easier or harder than where they sit
const jit = L.map((_, i) => { const h = Math.sin(i * 12.9898) * 43758.5453; const r = h - Math.floor(h); return r < 0.25 ? (r < 0.125 ? -1 : 1) * (0.3 + r * 2.4) : 0; });
const aim = (i) => 1 / (1 + Math.exp(7 * (tOf[i] - 0.66) + jit[i]));
for (const i of order) {
  if (out[i]) continue; // fixed levels
  const t = tOf[i], lv = L[i], want = aim(i); CUR_T = t;
  const maxSize = Math.max(1, Math.min(6, Math.floor(playerSize(t)))); // never more enemies than you'd likely have
  const pool0 = lv.theme === 'bridge' ? ['goblin', ...POOL[lv.area]] : POOL[lv.area];
  let pool = pool0.filter((u) => t >= (GATE[u] ?? 0));
  if (!pool.length) pool = ['peasant'];
  const extra = EXTRA[lv.area].filter((u) => t >= (GATE[u] ?? 0)), cap = CAP[lv.area] && CAP[lv.area] + (t > 0.6 ? 1 : 0) + (t > 0.8 ? 1 : 0); // a few more surprises further along
  const pick = () => (extra.length && R() < 0.18 ? extra[Math.floor(R() * extra.length)] : pool[Math.floor(R() * pool.length)]);
  const fits = (team) => team.filter((u) => extra.includes(u) && !pool.includes(u)).length <= cap;
  const cands = [];
  for (let c = 0; c < 700; c++) {
    const size = Math.max(1, Math.min(maxSize, Math.round(1 + 6.5 * Math.pow(t, 0.7) + (R() - 0.5) * 2.4))); // full teams of 6 from about mid-trail
    const team = [];
    if (R() < 0.22) { const u = pick(); for (let j = 0; j < size; j++) team.push(u); } else for (let j = 0; j < size; j++) team.push(pick());
    const kk = key(team); if (!fits(team) || seen.has(kk) || cands.some((x) => x.kk === kk)) continue;
    cands.push({ team, kk, k: 1, w: rate(team, 1, 50) });
  }
  cands.sort((a, b) => Math.abs(a.w - want) - Math.abs(b.w - want));
  const top = cands.slice(0, 6).map((c) => ({ ...c, w: rate(c.team, c.k, 500) })).sort((a, b) => Math.abs(a.w - want) - Math.abs(b.w - want));
  let best = top[0];
  if (!best) { // every small team that fits here is used already: early on, a level may repeat one (better than an unbeatable stack)
    for (let c = 0; c < 200; c++) {
      const size = 1 + Math.floor(R() * maxSize), team = Array.from({ length: size }, pick);
      if (!fits(team) || cands.some((x) => x.kk === key(team))) continue;
      cands.push({ team, kk: key(team), k: 1, w: rate(team, 1, 300) });
    }
    cands.sort((a, b) => Math.abs(a.w - want) - Math.abs(b.w - want)); best = cands[0];
  }
  // then keep swapping or adding units (from this area only) until the team fits its spot
  const err = (w) => Math.abs(w - want);
  for (let step = 0; step < 160 && err(best.w) > 0.04; step++) {
    const team = [...best.team], r0 = R();
    if (best.w > want && team.length < maxSize && r0 < 0.6) team.push(pick()); // too easy: more units first
    else if (best.w < want && team.length > 1 && r0 < 0.35) team.splice(Math.floor(R() * team.length), 1);
    else team[Math.floor(R() * team.length)] = pick();
    const kk = key(team); if (!fits(team) || seen.has(kk)) continue;
    const w = rate(team, 1, 120);
    if (err(w) < err(best.w)) { const w2 = rate(team, 1, 400); if (err(w2) < err(best.w)) best = { team, kk, k: 1, w: w2 }; }
  }
  seen.add(best.kk); out[i] = { units: best.team, k: 1, w: best.w, want };
}
CUR_T = 1; out[last].w = rate(FINAL, kFinal, 1000); out[last].want = target(1);
// the castle door must be the hardest level: if anything else came out harder, make its team tougher
{
  const hardest = Math.min(...out.filter((_, i) => i !== last).map((o) => o.w));
  const ALLT = ['knight', 'king', 'angel', 'crossbowman', 'guard'];
  let team = [...FINAL], w = out[last].w;
  for (let step = 0; step < 400 && w >= hardest; step++) {
    const t2 = [...team]; t2[Math.floor(R() * 6)] = ALLT[Math.floor(R() * ALLT.length)];
    if (seen.has(key(t2))) continue;
    const w2 = rate(t2, kFinal, 600); if (w2 < w) { team = t2; w = w2; }
  }
  out[last] = { units: team, k: kFinal, w, want: 0 };
  console.log('castle door', team.join(' '), 'wins', Math.round(w * 1000) / 10 + '%', 'hardest other', Math.round(hardest * 1000) / 10 + '%');
}
const lines = L.map((l, i) => `  [${out[i].k}, ${out[i].units.map((u) => `'${u}'`).join(', ')}], // Lv ${l.id} ${l.area}: wins ${Math.round(out[i].w * 100)}% (aim ${Math.round(out[i].want * 100)}%)`);
fs.writeFileSync(OUT, `// Made by a battle simulator: each level was played against thousands of random 6-unit teams and given\n// a unique enemy team made of units that fit its area: easy near the portal, getting harder along the trail,\n// hardest by the castle.\n// [stat scale, ...enemy units] by level number (1-${L.length}).\nexport const LEVEL_TEAMS: [number, ...string[]][] = [\n${lines.join('\n')}\n];\n// difficulty tags: run node tools/level-rate.cjs --write after this\nexport const LEVEL_START: number[] = [];\nexport const LEVEL_RANDOM: number[] = [];\n`);
const byT = order.map((i) => [L[i].id, L[i].area, Math.round(out[i].w * 100), Math.round(out[i].want * 100), out[i].units.join(' ')]);
for (const r of byT.filter((_, j) => j % 5 === 0 || j > byT.length - 4)) console.log(r.join('\t'));
console.log('unique', new Set(out.map((o) => key(o.units))).size, 'of', out.length, 'units used', new Set(out.flatMap((o) => o.units)).size);
