// Team units: collectible characters for the future RPG mode. Each has its own pixel skin,
// sometimes gear, and simple stats (health and attack).
import { Rarity, RARITIES } from './items';
import { Look, Skin, Legacy, makeLegacy as makeSkin, lidx as idx, lfillPart as fillPart, lfillFace as fillFace, LN as N, catalogSkin, rect, idx as hidx, rgbOf, customColor, faceDims } from './skin';

export type Ability = 'lifesteal' | 'rally' | 'weaken' | 'blessed' | 'piercing' | 'splash' | 'mysticshell' | 'spiritual' | 'ultrapiercing' | 'brokenbone' | 'revival' | 'forage' | 'doubleweaken' | 'flurry' | 'lastdefense';
/** How a unit attacks: melee styles run up and hit; arrow/magic/holy shoot from where they stand. */
export type AttackStyle = 'punch' | 'slash' | 'stab' | 'claw' | 'bite' | 'bone' | 'arrow' | 'bolt' | 'magic' | 'holy';
export const RANGED_STYLES: AttackStyle[] = ['arrow', 'bolt', 'magic', 'holy'];
/** Battle attributes, all percentages (see Bag → Team → Info). */
export interface UnitAttrs { miss: number; crit: number; leth: number; armor: number; block: number; /** % chance attacks on it miss (on top of the attacker's own miss) */ dodge: number; abilities: Ability[]; style: AttackStyle; }
export interface UnitDef extends UnitAttrs { /** a Shiny version (0.1% from crates): Reflective: +25 armor, can't be crafted */ shiny?: boolean; /** only fights against you; can't be had */ secret?: boolean; rig: Rig; id: string; name: string; rarity: Rarity; crate: 'yellow' | 'blue'; hp: number; atk: number; acc: string[]; make(): Skin; }

// Attributes per unit. Rarer units get better odds overall (less missing, more crits and lethality,
// more armor/blocking) and the abilities fit the character.
const ATTRS: Record<string, Omit<UnitAttrs, 'dodge'> & { dodge?: number }> = {
  // ---- common ----
  peasant:    { miss: 9, crit: 5,  leth: 50, armor: 0,  block: 5,  abilities: [], style: 'punch' },
  // the secret boss behind the portal (can't be had as a unit)
  nemesis:    { miss: 4, crit: 18, leth: 75, armor: 15, block: 15, dodge: 10, abilities: ['weaken', 'splash'], style: 'punch' },
  farmer:     { miss: 5, crit: 10, leth: 60, armor: 0,  block: 10,  abilities: ['piercing'], style: 'stab' },   // pitchfork
  goblin:     { miss: 5, crit: 14, leth: 75, armor: 15,  block: 0,  abilities: ['ultrapiercing'], style: 'slash' }, // sneaky dagger: wild but lucky; hits 2x vs 0-15% armor, 3x vs 16-50% (its own, not the ability)
  skeleton:   { miss: 0, crit: 8,  leth: 69, armor: 25, block: 0,  dodge: 10, abilities: ['brokenbone', 'revival'], style: 'bone' },        // bony, hard to hurt
  // ---- uncommon ----
  guard:      { miss: 2,  crit: 20,  leth: 75, armor: 15, block: 15, abilities: ['piercing'], style: 'stab' },  // spear, shield and armour
  archer:     { miss: 10, crit: 23, leth: 60, armor: 0,  block: 0,  dodge: 12, abilities: ['piercing'], style: 'arrow' },       // shoots from afar, aims for weak spots
  crossbowman: { miss: 2, crit: 30, leth: 90, armor: 15, block: 8,  abilities: ['ultrapiercing'], style: 'bolt' },  // crossbow: slow to load, hits hard and true
  zombie:     { miss: 10, crit: 15,  leth: 68, armor: 15, block: 0,  abilities: ['lifesteal'], style: 'bite' },
  apprentice: { miss: 7, crit: 5, leth: 50, armor: 0,  block: 30, abilities: ['weaken', 'splash'], style: 'magic' }, // hexes
  forager:    { miss: 5, crit: 4, leth: 45, armor: 0,  block: 5,  dodge: 20, abilities: ['forage'], style: 'punch' }, // a little weaker than a Peasant
  shellwarrior: { miss: 3, crit: 15, leth: 70, armor: 5, block: 38, dodge: 40, abilities: ['mysticshell', 'weaken', 'spiritual'], style: 'punch' }, // hits harder than a Peasant, with a little armour and good blocking
  scarecrow:  { miss: 8, crit: 8, leth: 55, armor: 5, block: 0, dodge: 0, abilities: ['weaken'], style: 'slash' }, // scary: weakens whoever it hits
  pirate:     { miss: 6, crit: 22, leth: 75, armor: 5, block: 10, abilities: ['piercing', 'flurry', 'spiritual'], style: 'slash' },          // cutlass: quick, lucky hits
  frogman:    { miss: 6, crit: 12, leth: 65, armor: 5, block: 5, dodge: 25, abilities: ['lifesteal'], style: 'stab' },  // slippery, drains with its trident
  // ---- rare ----
  knight:     { miss: 5,  crit: 20, leth: 80, armor: 40, block: 40, abilities: ['piercing'], style: 'slash' },
  werewolf:   { miss: 6,  crit: 17, leth: 90, armor: 10, block: 10, abilities: [], style: 'claw' },
  wizard:     { miss: 6,  crit: 20, leth: 70, armor: 5,  block: 15, dodge: 50, abilities: ['doubleweaken', 'splash'], style: 'magic' },
  // ---- legendary ----
  king:       { miss: 3,  crit: 15, leth: 70, armor: 17, block: 13, abilities: ['rally', 'piercing'], style: 'slash' },
  angel:      { miss: 3, crit: 20, leth: 65, armor: 20, block: 20, dodge: 30, abilities: ['blessed'], style: 'holy' },
};
/** How a unit stands around in battle. */
export type Idle = 'calm' | 'rest' | 'sentry' | 'archer' | 'crossbow' | 'knight' | 'king' | 'goblin' | 'skeleton' | 'zombie' | 'apprentice' | 'werewolf' | 'wizard' | 'angel' | 'forager' | 'dance';
/** The body motion of its attack. */
export type Move = 'jab' | 'chop' | 'stab' | 'thrust' | 'claw' | 'bite' | 'throw' | 'bow' | 'crossbow' | 'wand' | 'staff' | 'pray';
export interface Rig { weapons: string[]; idle: Idle; move: Move; }
// Who holds what (zombie, werewolf, skeleton and peasant fight bare-handed).
const RIGS: Record<string, Rig> = {
  peasant:    { weapons: [], idle: 'calm', move: 'jab' },
  farmer:     { weapons: ['w_pitchfork'], idle: 'rest', move: 'thrust' },
  goblin:     { weapons: ['w_dagger'], idle: 'goblin', move: 'stab' },
  skeleton:   { weapons: [], idle: 'skeleton', move: 'throw' },
  guard:      { weapons: ['w_spear', 'w_shield_guard'], idle: 'sentry', move: 'thrust' },
  archer:     { weapons: ['w_bow'], idle: 'archer', move: 'bow' },
  crossbowman: { weapons: ['w_crossbow'], idle: 'crossbow', move: 'crossbow' },
  zombie:     { weapons: [], idle: 'zombie', move: 'bite' },
  apprentice: { weapons: ['w_wand'], idle: 'apprentice', move: 'wand' },
  knight:     { weapons: ['w_sword', 'w_shield_knight'], idle: 'knight', move: 'chop' },
  werewolf:   { weapons: [], idle: 'werewolf', move: 'claw' },
  wizard:     { weapons: ['w_staff'], idle: 'wizard', move: 'staff' },
  king:       { weapons: ['w_royal'], idle: 'king', move: 'chop' },
  angel:      { weapons: ['w_holy_orb'], idle: 'angel', move: 'pray' },
  forager:    { weapons: ['w_basket'], idle: 'forager', move: 'jab' },
  shellwarrior: { weapons: ['w_claw_hammer'], idle: 'dance', move: 'chop' },
  scarecrow:  { weapons: ['w_sickle'], idle: 'calm', move: 'chop' },
  pirate:     { weapons: ['w_cutlass'], idle: 'sentry', move: 'chop' },
  frogman:    { weapons: ['w_trident'], idle: 'goblin', move: 'thrust' },
  nemesis:    { weapons: [], idle: 'calm', move: 'jab' },
};

const DEFAULT_ATTRS: UnitAttrs = { dodge: 0, miss: 10, crit: 5, leth: 25, armor: 0, block: 0, abilities: [], style: 'punch' };

// Palette keys for the pixel maps below ('.' keeps what is already there).
const K: Record<string, number> = {
  k: 0, d: 1, g: 2, l: 3, W: 4, w: 5, B: 6, b: 7, t: 8, s: 9, p: 10, R: 11, r: 12, n: 13, o: 14, y: 15, Y: 16,
  G: 17, e: 18, E: 19, T: 20, c: 21, C: 22, N: 23, u: 24, U: 25, V: 26, v: 27, L: 28, m: 29, h: 30, x: 31,
};
const FRONT = 4, BACK = 5, RIGHT = 0, LEFT = 1, TOP = 2;
function px(s: Legacy, part: number, face: number, rows: string[]) {
  rows.forEach((row, y) => { for (let x = 0; x < N; x++) { const ch = row[x]; if (ch && ch !== '.') s[idx(part, face, x, y)] = K[ch]; } });
}
function rows(s: Legacy, part: number, faces: number[], y0: number, y1: number, c: string) {
  for (const f of faces) for (let y = y0; y <= y1; y++) for (let x = 0; x < N; x++) s[idx(part, f, x, y)] = K[c];
}
const SIDES = [RIGHT, LEFT, FRONT, BACK];
const base = (l: Partial<Look>) => makeSkin({ skin: 9, hair: 7, shirt: 7, pants: 6, shoes: 6, eyes: 0, accent: 7, ...l });


// ---- full-resolution mouths (the old 8x8 ones scaled up into chunky squares) ----
type RGB3 = number[];
const at = (s: Skin, x: number, y: number) => s[hidx(0, 4, x, y)];
const put = (s: Skin, x: number, y: number, c: number) => { s[hidx(0, 4, x, y)] = c; };
const col = (c: RGB3) => customColor(...(c.map((v) => Math.max(0, Math.min(255, Math.round(v)))) as [number, number, number]));
const mixC = (a: number, b: RGB3, t: number) => { const A = rgbOf(a); return col(A.map((v, i) => v + (b[i] - v) * t)); };
/** Paint over the old mouth with the face's own colour (taken from the cheek under the eye). */
const clearMouth = (s: Skin, x0: number, y0: number, x1: number, y1: number) => { const f = at(s, 10, 13); rect(s, 0, 4, x0, y0, x1, y1, f); return f; };
const lipOf = (f: number) => { const [r, g, b] = rgbOf(f); return col([r * 0.5 + 45, g * 0.28, b * 0.3]); };
/** The original pink smile (same as the Knight and Angel), drawn at full resolution. */
function smile(s: Skin, _f: number) {
  rect(s, 0, 4, 8, 18, 13, 18, 13); put(s, 8, 17, 13); put(s, 13, 17, 13);
}
/** A calm straight mouth for the soldiers. */
function stern(s: Skin, f: number) {
  const L = lipOf(f), soft = mixC(f, rgbOf(L), 0.5), sh = mixC(f, [0, 0, 0], 0.12);
  put(s, 8, 18, soft); put(s, 13, 18, soft); for (let x = 9; x <= 12; x++) put(s, x, 18, L);
  for (let x = 10; x <= 11; x++) put(s, x, 19, sh);
}
/** A wide toothy goblin grin: a curved dark mouth with two little tusks poking up from the lower lip. */
function goblinGrin(s: Skin, f: number) {
  const dark = col([40, 20, 20]), in_ = col([110, 30, 35]), tusk = col([250, 245, 220]), tuskSh = col([200, 190, 160]), lip = mixC(f, [0, 0, 0], 0.3), soft = mixC(f, [0, 0, 0], 0.18);
  put(s, 4, 16, soft); put(s, 17, 16, soft); put(s, 5, 17, dark); put(s, 16, 17, dark);
  for (let x = 6; x <= 15; x++) put(s, x, 18, dark);
  for (let x = 8; x <= 13; x++) put(s, x, 19, in_); put(s, 7, 19, dark); put(s, 14, 19, dark);
  for (let x = 8; x <= 13; x++) put(s, x, 20, lip);
  put(s, 7, 17, tusk); put(s, 7, 16, tusk); put(s, 7, 18, tuskSh); put(s, 14, 17, tusk); put(s, 14, 16, tusk); put(s, 14, 18, tuskSh);
}
/** A crooked, groaning zombie mouth: lopsided, half open, one tooth. */
function zombieMouth(s: Skin, f: number) {
  const dark = col([30, 25, 25]), in_ = col([90, 25, 35]), tooth = col([225, 220, 180]), sh = mixC(f, [0, 0, 0], 0.25);
  put(s, 7, 17, dark); for (let x = 8; x <= 12; x++) put(s, x, 17, dark); put(s, 13, 16, dark); put(s, 14, 16, sh);
  put(s, 7, 18, dark); for (let x = 8; x <= 12; x++) put(s, x, 18, in_); put(s, 13, 18, dark); put(s, 13, 17, dark);
  put(s, 8, 19, dark); for (let x = 9; x <= 12; x++) put(s, x, 19, dark);
  put(s, 9, 18, tooth); put(s, 11, 18, mixC(in_, [0, 0, 0], 0.3));
  for (let x = 9; x <= 12; x++) put(s, x, 20, sh);
}
/** A rounded wolf snout: shaded muzzle, shiny black nose, a "w" mouth and two fangs. */
function wolfSnout(s: Skin) {
  const fur = at(s, 1, 9), muz = col([196, 122, 74]), muzSh = col([160, 95, 55]), muzHi = col([220, 150, 100]), nose = col([25, 18, 18]), nHi = col([120, 110, 110]), fang = col([250, 250, 240]);
  rect(s, 0, 4, 2, 15, 19, 21, fur);
  for (let y = 15; y <= 21; y++) { const w = y === 15 ? 2 : y === 16 ? 3 : 4; for (let x = 10 - w; x <= 11 + w; x++) put(s, x, y, y >= 20 ? muzSh : muz); }
  for (let x = 8; x <= 13; x++) put(s, x, 15, muzHi);
  for (let x = 9; x <= 12; x++) put(s, x, 15, nose); put(s, 10, 16, nose); put(s, 11, 16, nose); put(s, 9, 16, muzSh); put(s, 12, 16, muzSh); put(s, 10, 15, nHi);
  put(s, 10, 17, nose); put(s, 11, 17, nose);
  put(s, 9, 18, nose); put(s, 12, 18, nose); put(s, 8, 18, mixC(nose, [196, 122, 74], 0.4)); put(s, 13, 18, mixC(nose, [196, 122, 74], 0.4));
  put(s, 8, 19, fang); put(s, 13, 19, fang); put(s, 8, 20, mixC(muzSh, [255, 255, 255], 0.6)); put(s, 13, 20, mixC(muzSh, [255, 255, 255], 0.6));
}

/** Extra full-resolution touches drawn after the new eyes (head front is 22x22). */
const DETAIL: Record<string, (s: Skin) => void> = {
  // the King's exact face layout in the Wizard's own colours (lighter skin, dark eyebrows)
  wizard: (s) => { const k = UNIT_BY_ID.get('king')!.make(), map: Record<number, number> = { 9: 10, 8: 9, 3: 1 }; for (let y = 0; y < 22; y++) for (let x = 0; x < 22; x++) { const c = k[hidx(0, 4, x, y)]; put(s, x, y, map[c] ?? c); } },
  peasant: (s) => smile(s, clearMouth(s, 4, 16, 17, 21)),
  farmer: (s) => smile(s, clearMouth(s, 4, 16, 17, 21)),
  guard: (s) => smile(s, clearMouth(s, 4, 16, 17, 21)),
  archer: (s) => smile(s, clearMouth(s, 4, 16, 17, 21)),
  crossbowman: (s) => stern(s, clearMouth(s, 4, 16, 17, 21)),
  shellwarrior: (s) => stern(s, clearMouth(s, 6, 16, 15, 21)), // the Crossbowman's straight mouth
  // a sack-cloth head: woven burlap all round, little stitched X's on the cheeks, a stitched seam up the side
  scarecrow: (s) => {
    const f = at(s, 10, 13), bur = col([222, 186, 120]), weave = col([196, 158, 96]), st = col([110, 70, 36]);
    for (let fc = 0; fc < 6; fc++) for (let y = 0; y < 22; y++) for (let x = 0; x < 22; x++) if (s[hidx(0, fc, x, y)] === f) s[hidx(0, fc, x, y)] = (x % 3 === 0 && y % 2 === 0) || (y % 3 === 1 && x % 2 === 1) ? weave : bur;
    // round black button eyes with a little shine (the usual eyes painted over with burlap first)
    const btn = col([18, 16, 20]), shine = col([200, 170, 120]);
    for (const x0 of [4, 14]) {
      rect(s, 0, 4, x0 - 1, 8, x0 + 4, 15, bur);
      rect(s, 0, 4, x0, 11, x0 + 3, 12, btn); rect(s, 0, 4, x0 + 1, 10, x0 + 2, 13, btn); // a small round button
      put(s, x0 + 1, 11, shine); put(s, x0 + 2, 12, shine); // two thread holes
    }
    for (const fc of [0, 1]) for (let y = 4; y < 22; y += 2) s[hidx(0, fc, 11, y)] = st;
    smile(s, clearMouth(s, 6, 17, 15, 21));
    for (let x = 7; x <= 14; x += 2) put(s, x, 20, st); // stitches under the smile
  },
  // an old, angry sea dog: a weathered scowl under a full black beard (an accessory), a long dirty brown coat, filthy black trousers
  pirate: (s) => pirateLook(s),
  // a frog face: a wide happy smile, rosy cheeks, darker spots over the head
  frogman: (s) => {
    const f = clearMouth(s, 2, 16, 19, 21), dark = mixC(f, [20, 60, 20], 0.45), pink = col([255, 140, 160]);
    smile(s, f); // the same pink smile as everyone else
    put(s, 2, 15, pink); put(s, 3, 15, pink); put(s, 18, 15, pink); put(s, 19, 15, pink);
    // big round white eyes with black pupils, up on top of the head (the usual eyes painted over first)
    rect(s, 0, 4, 2, 7, 19, 15, f);
    const W = col([255, 255, 255]), k = col([20, 20, 20]);
    for (const x0 of [3, 13]) { rect(s, 0, 4, x0, 2, x0 + 2, 4, W); rect(s, 0, 4, x0 + 3, 2, x0 + 5, 4, k); } // a big white pixel, a big black one to its right
    for (let fc = 0; fc < 6; fc++) if (fc !== 4) for (const [x, y] of [[4, 4], [5, 4], [4, 5], [14, 7], [15, 7], [15, 8], [9, 14], [10, 14], [17, 16], [6, 18], [7, 18]]) s[hidx(0, fc, x, y)] = dark;
  },
  goblin: (s) => goblinGrin(s, clearMouth(s, 2, 16, 19, 21)),
  nemesis: (s) => nemesisLook(s),
  zombie: (s) => zombieMouth(s, clearMouth(s, 3, 16, 18, 21)),
  werewolf: (s) => wolfSnout(s),
  skeleton: (s) => {
    const k = K.k; rect(s, 0, 4, 6, 15, 15, 21, K.W); // clear the base mouth
    rect(s, 0, 4, 3, 9, 8, 15, k); rect(s, 0, 4, 13, 9, 18, 15, k); // eye sockets
    rect(s, 0, 4, 5, 11, 6, 12, K.W); rect(s, 0, 4, 15, 11, 16, 12, K.W); // glints
    rect(s, 0, 4, 10, 15, 11, 16, k); s[hidx(0, 4, 9, 16)] = k; s[hidx(0, 4, 12, 16)] = k; // nose
    rect(s, 0, 4, 6, 18, 15, 18, k); for (let x = 7; x <= 14; x += 2) rect(s, 0, 4, x, 19, x, 20, k); // teeth
  },
};

/** The Pirate: an old, mad face (heavy grey brows pulled down, small hard eyes, bags and wrinkles, a scowl), a long
 *  brown coat over a dirty shirt with patched, frayed sleeves to the wrist, and filthy ragged black trousers. */
function pirateLook(s: Skin) {
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const f = clearMouth(s, 2, 7, 19, 21), sh = mixC(f, [60, 30, 20], 0.3), deep = mixC(f, [40, 20, 10], 0.45);
  // grey hair coming down over the forehead (ragged at the bottom, a few darker and whiter strands), deep wrinkles under it
  const hair = col([30, 28, 30]), hairDk = col([14, 13, 14]), hairLt = col([60, 58, 60]); // black hair (grey areas added below)
  rect(s, 0, 4, 0, 0, 21, 5, hair); for (const x of [0, 1, 20, 21]) rect(s, 0, 4, x, 6, x, 9, hair);
  const fringe = [1, 0, 2, 1, 0, 1, 2, 0, 1, 0, 2, 1, 0, 1, 0, 2, 1, 0]; // how far each strand hangs below row 5
  for (let x = 2; x <= 19; x++) for (let y = 6; y < 6 + fringe[x - 2]; y++) put(s, x, y, hair);
  for (const x of [3, 6, 9, 13, 16, 19]) { put(s, x, 4, hairDk); put(s, x, 5, hairDk); } for (const x of [5, 11, 15]) put(s, x, 2, hairLt);
  for (let x = 5; x <= 16; x++) if (x % 4 !== 1 && fringe[x - 2] < 2) put(s, x, 7, sh); // a wrinkle just under the hair
  for (const [x, y] of [[4, 16], [17, 15], [7, 10]]) put(s, x, y, mixC(f, [90, 50, 30], 0.15)); // a few weathered spots
  // heavy grey brows slanting down to the nose (angry)
  const brow = col([34, 32, 34]), browDk = col([16, 15, 16]);
  for (let i = 0; i < 6; i++) { const y = 8 + (i >> 1); put(s, 3 + i, y, brow); put(s, 18 - i, y, brow); put(s, 3 + i, y + 1, browDk); put(s, 18 - i, y + 1, browDk); }
  put(s, 9, 11, browDk); put(s, 12, 11, browDk); put(s, 10, 9, sh); put(s, 11, 9, sh); // a furrow between them
  // grey areas in the black hair: whole patches (not dots) where he's greying, at the outer ends of the brows and the
  // temples, with soft ragged edges and a lighter grey in the middle of each patch
  {
    const g1 = col([150, 150, 154]), g2 = col([118, 118, 122]), g3 = col([84, 84, 88]);
    const greyAt = (v: number) => (v > 0.75 ? g1 : v > 0.45 ? g2 : g3);
    const blob = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => 1 - Math.hypot((x - cx) / rx, (y - cy) / ry);
    const jag = (x: number, y: number) => (Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1 - 0.5) * 0.35;
    const black = new Set([hair, hairDk, hairLt, brow, browDk]);
    // front: the brows' outer ends
    const [fw, fh] = faceDims(0, 4);
    for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
      const i = hidx(0, 4, x, y); if (!black.has(s[i])) continue;
      const v = Math.max(blob(x, y, 3.5, 9, 2.2, 1.6), blob(x, y, 18.5, 9, 2.2, 1.6)) + jag(x, y);
      if (v > 0.15) s[i] = greyAt(v);
    }
    // sides, back, top: black, with a grey area at each temple (front and lower part of the side) fading back
    const baseHair = s[hidx(0, 2, 0, 0)];
    for (const fc of [0, 1, 2, 5]) {
      const [w, h] = faceDims(0, fc);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = hidx(0, fc, x, y); if (s[i] !== baseHair) continue;
        const fx = fc === 0 ? x : w - 1 - x, v = fc < 2 ? blob(fx, y, 0, h * 0.7, w * 0.6, h * 0.45) + jag(x + fc * 9, y) : -1;
        s[i] = v > 0.15 ? greyAt(v) : (Math.abs(Math.sin(fc * 91.7 + x * 12.9898 + y * 78.233) * 43758.5453) % 1) > 0.8 ? hairDk : hair;
      }
    }
  }
  // patches of the hair as dark as his beard, here and there over the whole head (soft-edged areas, not dots)
  {
    const pitch = col([10, 9, 8]), dark = new Set([hair, hairDk, hairLt]);
    for (const fc of [0, 1, 2, 4, 5]) {
      const [w, h] = faceDims(0, fc);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = hidx(0, fc, x, y); if (!dark.has(s[i])) continue;
        const v = Math.sin(x * 0.55 + fc * 1.7) + Math.sin(y * 0.8 + x * 0.35 + fc) + (Math.abs(Math.sin(x * 12.9898 + y * 78.233 + fc) * 43758.5453) % 1 - 0.5) * 0.6;
        if (v > 0.7) s[i] = pitch;
      }
    }
  }
  // small hard eyes: a narrow slit of dirty white with a dark iris, no shine
  const wht = col([214, 206, 180]), iris = col([40, 30, 22]);
  for (const x0 of [4, 13]) { rect(s, 0, 4, x0, 12, x0 + 4, 12, wht); const ix = x0 < 10 ? x0 + 3 : x0 + 1; put(s, ix, 12, iris); put(s, ix + (x0 < 10 ? -1 : 1), 12, iris); rect(s, 0, 4, x0, 13, x0 + 4, 13, deep); }
  // bags under the eyes and crow's feet
  for (const x0 of [4, 13]) for (let x = x0; x <= x0 + 4; x++) put(s, x, 14, sh);
  for (const [x, y] of [[2, 11], [3, 12], [2, 13], [19, 11], [18, 12], [19, 13]]) put(s, x, y, sh);
  // a big weathered nose and a scowling mouth (mostly hidden by the beard)
  rect(s, 0, 4, 10, 13, 11, 16, mixC(f, [120, 40, 30], 0.18)); put(s, 9, 16, deep); put(s, 12, 16, deep);
  const lip = col([60, 22, 20]); for (let x = 8; x <= 13; x++) put(s, x, 18, lip); put(s, 7, 19, lip); put(s, 14, 19, lip);
  // ---- the long brown coat ----
  const coat = col([104, 64, 34]), coatDk = col([72, 42, 22]), coatLt = col([128, 84, 48]), dirt = col([62, 48, 32]), mud = col([86, 70, 44]);
  const shirt = col([196, 184, 150]), shirtDk = col([150, 136, 104]), patch = col([88, 76, 52]), stitch = col([170, 150, 110]);
  const grime = (p: number, fc: number, n: number, cs: number[]) => { const [w, h] = faceDims(p, fc); for (let i = 0; i < n; i++) s[hidx(p, fc, Math.floor(rnd() * w), Math.floor(rnd() * h))] = cs[Math.floor(rnd() * cs.length)]; };
  for (let fc = 0; fc < 6; fc++) {
    const [w, h] = faceDims(1, fc); rect(s, 1, fc, 0, 0, w - 1, h - 1, coat);
    if (fc !== 2 && fc !== 3) { for (let y = 0; y < h; y++) if (rnd() < 0.5) s[hidx(1, fc, Math.floor(rnd() * w), y)] = coatDk; grime(1, fc, 14, [dirt, mud, coatDk, coatLt]); }
  }
  const bput = (x: number, y: number, c: number) => { s[hidx(1, 4, x, y)] = c; }; // (on the coat's front, not the face)
  // front: open coat over a dirty shirt, wide lapels, a few brass buttons, a worn belt, a patch
  rect(s, 1, 4, 6, 0, 11, 19, shirt); for (let y = 0; y < 20; y += 3) bput(8 + (y % 2), y, shirtDk);
  grime(1, 4, 0, []); for (const [x, y] of [[7, 4], [10, 7], [8, 11], [9, 15], [7, 17]]) bput(x, y, dirt);
  for (let y = 0; y < 9; y++) { bput(5 - Math.min(2, y >> 2), y, coatDk); bput(12 + Math.min(2, y >> 2), y, coatDk); bput(6, y, coatLt); bput(11, y, coatLt); } // lapels
  const brass = col([176, 142, 60]); for (const y of [9, 12, 15]) { bput(4, y, brass); bput(13, y, brass); }
  rect(s, 1, 4, 0, 13, 17, 14, col([44, 30, 20])); bput(8, 13, brass); bput(9, 13, brass); bput(8, 14, brass); bput(9, 14, brass);
  rect(s, 1, 4, 14, 3, 16, 6, patch); for (const [x, y] of [[14, 3], [16, 3], [14, 6], [16, 6]]) bput(x, y, stitch);
  // ---- long coat sleeves down to the wrist, turned-back cuffs, frayed ----
  for (const p of [2, 3]) for (let fc = 0; fc < 6; fc++) {
    if (fc === 3) continue; // the hand's underside stays skin
    const [w, h] = faceDims(p, fc); if (fc === 2) { rect(s, p, fc, 0, 0, w - 1, h - 1, coat); continue; }
    rect(s, p, fc, 0, 0, w - 1, h - 5, coat); rect(s, p, fc, 0, h - 5, w - 1, h - 4, coatLt); // cuff
    for (let x = 0; x < w; x += 2) s[hidx(p, fc, x, h - 3)] = coatDk; // frayed edge over the hand
    for (let y = 0; y < h - 5; y++) if (rnd() < 0.45) s[hidx(p, fc, Math.floor(rnd() * w), y)] = coatDk;
    grime(p, fc, 6, [dirt, mud]);
  }
  rect(s, 3, 1, 2, 6, 5, 9, patch); // an elbow patch
  // ---- filthy ragged black trousers, the coat tails hanging over the top ----
  const blk = col([24, 22, 24]), blkLt = col([50, 46, 46]), blkMud = col([58, 48, 36]);
  for (const p of [4, 5]) for (let fc = 0; fc < 6; fc++) {
    if (fc === 3) continue;
    const [w, h] = faceDims(p, fc);
    if (fc === 2) { rect(s, p, fc, 0, 0, w - 1, h - 1, coat); continue; }
    rect(s, p, fc, 0, 0, w - 1, h - 4, blk);
    for (let y = 0; y < h - 4; y++) if (rnd() < 0.5) s[hidx(p, fc, Math.floor(rnd() * w), y)] = blkLt;
    grime(p, fc, 9, [blkMud, blkMud, mud]);
    for (let x = 0; x < w; x++) if (rnd() < 0.5) s[hidx(p, fc, x, h - 4)] = blkLt; // ragged hem over the boots
    // coat tails: long at the back and sides, open at the front middle
    const inner = (p === 4 && fc === 0) || (p === 5 && fc === 1); // the side between the legs
    const len = fc === 5 ? 9 : fc === 4 ? 6 : inner ? 0 : 8;
    for (let y = 0; y < len; y++) for (let x = 0; x < w; x++) {
      if (fc === 4 && ((p === 4 && x > w - 4) || (p === 5 && x < 3))) continue; // the coat is open down the front
      s[hidx(p, fc, x, y)] = y === len - 1 && (x + y) % 2 ? coatDk : rnd() < 0.15 ? dirt : coat;
    }
  }
  rect(s, 4, 4, 2, 11, 4, 13, patch); // a patch on one knee
}

/** The Portal Nemesis: an angry ashen peasant face (glowing red eyes under furious brows, a snarl), blood
 *  splattered on it, and little dark portals swirling all over the cloak. */
function nemesisLook(s: Skin) {
  const f = clearMouth(s, 2, 7, 19, 21), shade = mixC(f, [0, 0, 0], 0.35);
  // furious eyes: brows slanting down to the nose, glowing red slits
  const brow = col([20, 12, 24]), red = col([255, 40, 40]), glow = col([255, 150, 120]);
  for (let i = 0; i < 6; i++) { put(s, 3 + i, 8 + (i >> 1), brow); put(s, 18 - i, 8 + (i >> 1), brow); put(s, 3 + i, 9 + (i >> 1), brow); put(s, 18 - i, 9 + (i >> 1), brow); }
  for (const x0 of [4, 13]) { rect(s, 0, 4, x0, 12, x0 + 4, 13, red); put(s, x0 + (x0 < 10 ? 3 : 1), 12, glow); }
  for (let x = 4; x <= 17; x++) put(s, x, 14, shade);
  // a snarl: a downturned dark mouth with bared teeth
  const dark = col([25, 8, 12]), tooth = col([230, 225, 205]);
  for (let x = 7; x <= 14; x++) put(s, x, 17, dark); put(s, 6, 18, dark); put(s, 15, 18, dark); put(s, 5, 19, dark); put(s, 16, 19, dark);
  for (let x = 8; x <= 13; x += 2) put(s, x, 18, tooth); for (let x = 9; x <= 13; x += 2) put(s, x, 18, dark);
  // blood: splashes on the face and down the clothes
  const blood = col([140, 0, 12]), bloodDk = col([90, 0, 8]);
  for (const [x, y, c] of [[3, 16, blood], [4, 16, blood], [4, 17, bloodDk], [4, 18, blood], [17, 5, blood], [18, 5, bloodDk], [18, 6, blood], [12, 20, blood], [13, 20, bloodDk], [13, 21, blood], [10, 3, bloodDk]] as const) put(s, x, y, c);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) { const p = 1 + Math.floor(rnd() * 5), fc = [0, 1, 4, 5][Math.floor(rnd() * 4)], [w, h] = faceDims(p, fc), x = Math.floor(rnd() * w), y = Math.floor(rnd() * h); s[hidx(p, fc, x, y)] = rnd() < 0.5 ? blood : bloodDk; if (y + 1 < h) s[hidx(p, fc, x, y + 1)] = bloodDk; }
  // dark portals: a black heart, a purple swirl round it, a faint glow, dotted over every part
  const core = col([8, 0, 16]), ring = col([110, 30, 200]), ring2 = col([60, 10, 120]), spark = col([200, 120, 255]);
  for (let i = 0; i < 16; i++) {
    const p = Math.floor(rnd() * 6), fc = [0, 1, 4, 5, 2][Math.floor(rnd() * 5)], [w, h] = faceDims(p, fc);
    if (p === 0 && fc === 4) continue; // not over the face
    const cx = 1 + Math.floor(rnd() * Math.max(1, w - 3)), cy = 1 + Math.floor(rnd() * Math.max(1, h - 3));
    const at2 = (x: number, y: number, c: number) => { if (x >= 0 && y >= 0 && x < w && y < h) s[hidx(p, fc, x, y)] = c; };
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) at2(cx + dx, cy + dy, ring);
    for (const [dx, dy] of [[-1, -1], [1, 1]]) at2(cx + dx, cy + dy, ring2);
    at2(cx + 1, cy - 1, spark); at2(cx, cy, core);
  }
}

// make() here draws an old-style (legacy) skin; catalogSkin below turns each into a full skin.
export const UNITS: UnitDef[] = ([
  // ---------- yellow crate: the kingdom ----------
  { id: 'peasant', name: 'Peasant', rarity: 'common', crate: 'yellow', hp: 70, atk: 10, acc: [], make() {
    const s = base({ hair: 7, shirt: 7, pants: 6, shoes: 6, accent: 7 });
    px(s, 0, FRONT, ['bbbbbbbb', 'bbbbbbbb', 'b.bb.b.b', '........', '.w....w.', '.k....k.', '..t..t..', '...BB...']);
    rows(s, 1, SIDES, 5, 5, 't');
    px(s, 1, FRONT, ['........', '........', '.....t..', '..B.....', '........', '........', '........', '........']);
    px(s, 4, FRONT, ['........', '...t....', '........', '........', '........', '........', '........', '........']);
    return s; } },
  { id: 'farmer', name: 'Farmer', rarity: 'common', crate: 'yellow', hp: 75, atk: 14, acc: ['straw_hat'], make() {
    const s = base({ hair: 15, shirt: 24, pants: 24, shoes: 6, accent: 24 });
    px(s, 0, FRONT, ['yyyyyyyy', 'yyyyyyyy', 'y......y', '........', '.w....w.', '.k....k.', '..rrrr..', '........']);
    px(s, 1, FRONT, ['rrrrrrrr', 'ru....ur', 'ru....ur', 'uuuuuuuu', 'uu.yy.uu', 'uuuuuuuu', 'uuuuuuuu', 'NNNNNNNN']);
    for (const p of [2, 3]) { rows(s, p, SIDES, 0, 3, 'r'); px(s, p, FRONT, ['........', '.R..R...', '........', 'R..R....', '........', '........', '........', '........']); }
    return s; } },
  { id: 'guard', name: 'Castle Guard', rarity: 'uncommon', crate: 'yellow', hp: 78, atk: 20, acc: ['guard_helm'], make() {
    const s = base({ hair: 6, shirt: 12, pants: 1, shoes: 0, accent: 15 });
    px(s, 0, FRONT, ['........', '........', '........', '........', '.w....w.', '.u....u.', '..BBBB..', '..B..B..']);
    px(s, 1, FRONT, ['llllllll', 'lrrrrrrl', '.rryyrr.', '.ryyyyr.', '.rryyrr.', 'ddddoddd', '.rrrrrr.', 'dddddddd']);
    for (const p of [2, 3]) rows(s, p, SIDES, 0, 2, 'l');
    for (const p of [4, 5]) rows(s, p, SIDES, 5, 7, 'g');
    return s; } },
  { id: 'archer', name: 'Archer', rarity: 'uncommon', crate: 'yellow', hp: 75, atk: 18, acc: ['hood', 'quiver'], make() {
    const s = base({ hair: 15, shirt: 17, pants: 6, shoes: 6, accent: 17 });
    px(s, 0, FRONT, ['........', '........', '........', '........', '.w....w.', '.e....e.', '...BB...', '........']);
    px(s, 1, FRONT, ['GGGGGGGG', 'G.GGGGBG', 'GG.GGBGG', 'GGG.BGGG', 'GGGBGGGG', 'bbbbybbb', 'GGGGGGGG', 'BBBBBBBB']);
    for (const p of [2, 3]) { rows(s, p, SIDES, 0, 3, 'G'); rows(s, p, SIDES, 5, 6, 'b'); }
    for (const p of [4, 5]) rows(s, p, SIDES, 4, 7, 'b');
    return s; } },
  { id: 'crossbowman', name: 'Crossbowman', rarity: 'rare', crate: 'yellow', hp: 85, atk: 22, acc: ['guard_helm', 'quiver'], make() {
    // a castle guard dressed a little like an archer: steel helm and shoulders, green tunic, leather belt
    const s = base({ hair: 6, shirt: 17, pants: 6, shoes: 0, accent: 15 });
    px(s, 0, FRONT, ['........', '........', '........', '........', '.w....w.', '.e....e.', '..BBBB..', '........']);
    px(s, 1, FRONT, ['llllllll', 'lGGGGGBl', '.GGyyBG.', '.GyyBGG.', '.GGBGGG.', 'bbbbybbb', '.GGGGGG.', 'dddddddd']);
    for (const p of [2, 3]) { rows(s, p, SIDES, 0, 2, 'l'); rows(s, p, SIDES, 5, 6, 'b'); }
    for (const p of [4, 5]) rows(s, p, SIDES, 5, 7, 'b');
    return s; } },
  { id: 'knight', name: 'Knight', rarity: 'rare', crate: 'yellow', hp: 75, atk: 25, acc: ['knight_helm', 'cape'], make() {
    const s = base({ skin: 3, hair: 3, shirt: 3, pants: 2, shoes: 1, accent: 12 });
    px(s, 1, FRONT, ['dddddddd', 'llllllll', 'lllrrlll', 'lrrrrrrl', 'lllrrlll', 'lllrrlll', 'dddyyddd', 'gggggggg']);
    for (const p of [2, 3]) { fillPart(s, p, K.l); rows(s, p, SIDES, 0, 1, 'g'); rows(s, p, SIDES, 6, 7, 'd'); }
    for (const p of [4, 5]) { fillPart(s, p, K.g); rows(s, p, SIDES, 3, 3, 'l'); rows(s, p, SIDES, 6, 7, 'd'); }
    return s; } },
  { id: 'king', name: 'King', rarity: 'legendary', crate: 'yellow', hp: 75, atk: 20, acc: ['crown', 'cape'], make() {
    const s = base({ skin: 9, hair: 4, shirt: 11, pants: 11, shoes: 15, accent: 15 });
    px(s, 0, FRONT, ['WWWWWWWW', 'WWWWWWWW', 'W......W', '........', '.w....w.', '.u....u.', 'WWWnnWWW', '.WWWWWW.']);
    px(s, 0, LEFT, ['WWWWWWWW', 'WWWWWWWW', 'WWWWWWWW', 'WWWWWWWW', 'WWWW....', 'WWW.....', 'WWW.....', 'WW......']);
    px(s, 0, RIGHT, ['WWWWWWWW', 'WWWWWWWW', 'WWWWWWWW', 'WWWWWWWW', '....WWWW', '.....WWW', '.....WWW', '......WW']);
    px(s, 1, FRONT, ['wwwwwwww', 'wRRRRRRw', 'wRRyyRRw', 'wRyRRyRw', 'wRRyyRRw', 'yyyyyyyy', 'wRRRRRRw', 'wwwwwwww']);
    for (const p of [2, 3]) { fillPart(s, p, K.R); rows(s, p, SIDES, 5, 5, 'w'); rows(s, p, SIDES, 6, 7, 's'); fillFace(s, p, 3, K.s); }
    return s; } },
  { id: 'forager', name: 'Forager', rarity: 'uncommon', crate: 'yellow', hp: 65, atk: 8, acc: [], make() {
    // a woman with long brown hair in a mossy dress, a strap over her shoulder for the apple basket
    const s = base({ hair: 6, shirt: 17, pants: 7, shoes: 6, accent: 7 });
    px(s, 0, FRONT, ['BBBBBBBB', 'BBBBBBBB', 'BB....BB', 'B......B', 'Bw....wB', 'Bk....kB', 'B......B', 'B..pp..B']);
    rows(s, 0, [LEFT, RIGHT, BACK], 0, 7, 'B'); // long hair down the sides and back
    px(s, 1, FRONT, ['BGGGGGbB', 'BGGGGbbG', 'GGGGbbGG', 'GGGbbGGG', 'GGbbGGGG', 'bbbbtbbb', 'GGGGGGGG', 'GeGGGeGG']);
    rows(s, 1, [BACK], 0, 3, 'B'); // hair falling over the shoulders
    for (const p of [2, 3]) { rows(s, p, SIDES, 0, 3, 'G'); rows(s, p, SIDES, 4, 7, 's'); }
    for (const p of [4, 5]) { rows(s, p, SIDES, 0, 3, 'G'); rows(s, p, SIDES, 5, 7, 'B'); } // dress down to the knees
    return s; } },
  { id: 'shellwarrior', name: 'Shell Warrior', rarity: 'rare', crate: 'blue', hp: 78, atk: 13, acc: ['shell_band'], make() {
    // lives on the beach: mud-caked skin with white clay marks, a rock-and-mud chest piece and a shell necklace
    const s = base({ skin: 7, hair: 0, shirt: 6, pants: 6, shoes: 6, eyes: 0, accent: 4 });
    px(s, 0, FRONT, ['........', '........', '........', '........', '.w....w.', 'W......W', '.W.BB.W.', '........']);
    px(s, 1, FRONT, ['WnWtWnWt', '.W.n.W..', 'BBgBBBlB', 'BlgBBgBB', 'BBBBlBBB', 'bbbbbbbb', 'BgBBBBgB', 'b.b.b.b.']);
    for (const p of [2, 3]) { rows(s, p, SIDES, 2, 2, 'W'); rows(s, p, SIDES, 5, 5, 'b'); }
    for (const p of [4, 5]) { rows(s, p, SIDES, 0, 1, 'b'); rows(s, p, SIDES, 2, 5, 'B'); rows(s, p, SIDES, 3, 3, 'b'); }
    return s; } },
  { id: 'scarecrow', name: 'Scarecrow', rarity: 'legendary', crate: 'yellow', hp: 380, atk: 13, acc: ['straw_hat'], make() {
    // a friendly scarecrow: straw hair poking out under the hat, a patched brown shirt, straw at the cuffs
    const s = base({ hair: 15, shirt: 7, pants: 23, shoes: 6, accent: 15 });
    px(s, 0, FRONT, ['yyyyyyyy', 'yyyyyyyy', 'y.y..y.y', '........', '.w....w.', '.k....k.', '........', '........']);
    rows(s, 0, [LEFT, RIGHT, BACK], 4, 5, 'y');
    px(s, 1, FRONT, ['bbbbbbbb', 'bbRRbbbb', 'bbRRbbbb', 'bbbbbGGb', 'bbbbbGGb', 'kkkkkkkk', 'bbbbbbbb', 'bbbbbbbb']);
    for (const p of [2, 3]) { rows(s, p, SIDES, 0, 3, 'b'); rows(s, p, SIDES, 4, 4, 'y'); }
    return s; } },
  { id: 'pirate', name: 'Pirate', rarity: 'uncommon', crate: 'yellow', hp: 82, atk: 9, acc: ['pirate_hat', 'parrot', 'black_beard'], make() {
    // (the full-resolution look, coat, trousers and face, is drawn in pirateLook)
    const s = base({ skin: 8, hair: 2, shirt: 12, pants: 23, shoes: 0, accent: 15 });
    px(s, 0, FRONT, ['gggggggg', 'gggggggg', 'g......g', '........', '.w....w.', '.k....k.', '........', '........']);
    px(s, 1, FRONT, ['rrrrrrrr', 'wwwwwwww', 'rrrrrrrr', 'wwwwwwww', 'rrrrrrrr', 'kkkyykkk', 'NNNNNNNN', 'NNNNNNNN']);
    for (const p of [2, 3]) { rows(s, p, SIDES, 0, 0, 'r'); rows(s, p, SIDES, 1, 1, 'w'); rows(s, p, SIDES, 2, 2, 'r'); }
    return s; } },
  { id: 'frogman', name: 'Frogman', rarity: 'rare', crate: 'blue', hp: 90, atk: 16, acc: ['lily_pad'], make() {
    // a river frog-person: smooth green skin, two big friendly eyes, a pale green belly
    const s = base({ skin: 18, hair: 18, shirt: 18, pants: 17, shoes: 17, accent: 19 });
    px(s, 0, FRONT, ['eeeeeeee', 'eeeeeeee', 'eeeeeeee', '........', '.w....w.', '.k....k.', '........', '........']);
    rows(s, 0, [LEFT, RIGHT, BACK], 0, 7, 'e');
    px(s, 1, FRONT, ['eeeeeeee', 'eeEEEEee', 'eEEEEEEe', 'eEEEEEEe', 'eEEEEEEe', 'GGGGGGGG', 'eeeeeeee', 'eeeeeeee']);
    return s; } },
  // ---------- blue crate: mystic creatures ----------
  { id: 'goblin', name: 'Goblin', rarity: 'uncommon', crate: 'blue', hp: 80, atk: 14, acc: ['goblin_ears'], make() {
    const s = base({ skin: 18, hair: 17, shirt: 6, pants: 7, shoes: 6, accent: 6 });
    fillFace(s, 0, TOP, K.G);
    px(s, 0, FRONT, ['GGGGGGGG', 'G.GG.GGG', '........', '.kk..kk.', '.Yr..Yr.', '...ee...', '.wkkkkw.', '........']);
    px(s, 1, FRONT, ['BBBBBBBB', 'B.BBBB.B', 'BBBbBBBB', 'BBBBBBbB', 'B.BBBBBB', 'tttttttt', 'BBBB.BBB', 'B.B.B.B.']);
    return s; } },
  { id: 'skeleton', name: 'Skeleton', rarity: 'common', crate: 'blue', hp: 85, atk: 12, acc: [], make() {
    const s = base({ skin: 4, hair: 4, shirt: 0, pants: 0, shoes: 3, eyes: 0, accent: 0 });
    for (let p = 0; p < 6; p++) for (let f = 0; f < 6; f++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (s[idx(p, f, x, y)] === K.s) s[idx(p, f, x, y)] = K.W;
    px(s, 0, FRONT, ['WWWWWWWW', 'WWWWWWWW', 'WWWWWWWW', 'WWWWWWWW', 'WWWWWWWW', 'WWWWWWWW', 'WWWWWWWW', 'WWWWWWWW']);
    px(s, 1, FRONT, ['kkkkkkkk', 'kWWWWWWk', 'kkkWWkkk', 'kWWWWWWk', 'kkkWWkkk', 'kWWWWWWk', 'kkkWWkkk', 'kkkWWkkk']);
    for (const p of [2, 3, 4, 5]) { fillPart(s, p, K.W); for (const f of SIDES) for (let y = 0; y < N; y += 3) for (let x = 0; x < N; x++) s[idx(p, f, x, y)] = K.l; }
    return s; } },
  { id: 'zombie', name: 'Zombie', rarity: 'uncommon', crate: 'blue', hp: 120, atk: 19, acc: [], make() {
    const s = base({ skin: 19, hair: 17, shirt: 21, pants: 23, shoes: 1, eyes: 0, accent: 21 });
    for (let p = 0; p < 6; p++) for (let f = 0; f < 6; f++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (s[idx(p, f, x, y)] === K.s) s[idx(p, f, x, y)] = K.e;
    px(s, 0, FRONT, ['GGGGGGGG', 'GG.GGG.G', 'e.......', '........', '.kk..kk.', '.kr..kr.', '..kkkk..', '..k..k..']);
    px(s, 1, FRONT, ['cccccccc', 'cc.cccce', 'ccccc.ee', 'c.ccccce', 'ccccc.cc', 'NNNNNNNN', 'N.NNNNN.', 'NN.N.NNN']);
    for (const p of [2, 3]) rows(s, p, SIDES, 0, 1, 'c');
    return s; } },
  { id: 'apprentice', name: 'Apprentice', rarity: 'uncommon', crate: 'blue', hp: 75, atk: 15, acc: ['apprentice_hat'], make() {
    const s = base({ skin: 10, hair: 14, shirt: 27, pants: 27, shoes: 26, accent: 28 });
    px(s, 0, FRONT, ['oooooooo', 'oooooooo', 'o......o', '........', '.w....w.', '.v....v.', '...nn...', '........']);
    px(s, 1, FRONT, ['vvvLLvvv', 'vvvLLvvv', 'vvvyyvvv', 'vvvLLvvv', 'vvvLLvvv', 'yyyyyyyy', 'vvvLLvvv', 'vvvLLvvv']);
    for (const p of [2, 3]) { rows(s, p, SIDES, 0, 5, 'v'); rows(s, p, SIDES, 5, 5, 'L'); }
    for (const p of [4, 5]) rows(s, p, SIDES, 0, 5, 'v');
    return s; } },
  { id: 'werewolf', name: 'Werewolf', rarity: 'rare', crate: 'blue', hp: 250, atk: 20, acc: ['wolf_ears'], make() {
    const s = base({ skin: 6, hair: 6, shirt: 6, pants: 23, shoes: 6, eyes: 15, accent: 6 });
    for (const p of [0, 1, 2, 3]) fillPart(s, p, K.B);
    px(s, 0, FRONT, ['BBBBBBBB', 'BbBBBBbB', 'BBBBBBBB', 'ByyBByyB', 'BykBBkyB', 'BBttttBB', 'BBtkktBB', 'BwBttBwB']);
    px(s, 1, FRONT, ['BBBBBBBB', 'BbbbbbbB', 'BbbbbbbB', 'BBbbbbBB', 'BBBbbBBB', 'BBBBBBBB', 'NNNNNNNN', 'N.NNN.NN']);
    for (const p of [2, 3]) { px(s, p, FRONT, ['........', '........', '........', '........', '........', '........', '........', 'w.w.w...']); fillFace(s, p, 3, K.k); }
    for (const p of [4, 5]) { rows(s, p, SIDES, 0, 3, 'N'); rows(s, p, SIDES, 4, 5, 'B'); rows(s, p, SIDES, 6, 7, 'B'); px(s, p, FRONT, ['........', '........', '........', '........', 'N.N.N.N.', '........', '........', 'w.w.w...']); }
    return s; } },
  { id: 'wizard', name: 'Wizard', rarity: 'rare', crate: 'blue', hp: 85, atk: 18, acc: ['wizard_hat'], make() {
    const s = base({ skin: 10, hair: 4, shirt: 23, pants: 23, shoes: 26, accent: 15 });
    px(s, 0, FRONT, ['WWWWWWWW', 'W......W', 'W......W', '.dd..dd.', '.w....w.', '.u....u.', 'WWWWWWWW', '.WWWWWW.']);
    px(s, 1, FRONT, ['.WWWWWW.', 'NWWWWWWN', 'NNWWWWNN', 'NyNWWNNN', 'NNNWWNyN', 'yyyyyyyy', 'NNyNNNNN', 'NNNNNyNN']);
    for (const p of [2, 3]) { rows(s, p, SIDES, 0, 5, 'N'); rows(s, p, SIDES, 5, 5, 'y'); }
    for (const p of [4, 5]) { rows(s, p, SIDES, 0, 5, 'N'); px(s, p, FRONT, ['........', '..y.....', '........', '.....y..', '........', '........', '........', '........']); }
    return s; } },
  { id: 'angel', name: 'Angel', rarity: 'legendary', crate: 'blue', hp: 200, atk: 23, acc: ['halo', 'wings'], make() {
    const s = base({ skin: 10, hair: 15, shirt: 5, pants: 5, shoes: 15, eyes: 24, accent: 15 });
    px(s, 0, FRONT, ['yyyyyyyy', 'yYyyyyYy', 'y......y', '........', '.w....w.', '.u....u.', '...nn...', '........']);
    rows(s, 0, [LEFT, RIGHT, BACK], 4, 6, 'y');
    px(s, 1, FRONT, ['yyyyyyyy', 'wwwwwwww', 'wwwYYwww', 'wwYyyYww', 'wwwYYwww', 'yyyyyyyy', 'wwwwwwww', 'wwwwwwww']);
    for (const p of [2, 3]) { rows(s, p, SIDES, 0, 4, 'w'); rows(s, p, SIDES, 4, 4, 'y'); }
    for (const p of [4, 5]) rows(s, p, SIDES, 0, 5, 'w');
    return s; } },
] as unknown[]) as UnitDef[];
// units are drawn on the old 8x8 grid over a base look; show them as that look in full detail plus their painted parts
for (const u of UNITS) { Object.assign(u, { ...DEFAULT_ATTRS, ...ATTRS[u.id], dodge: ATTRS[u.id]?.dodge ?? 0 }); u.rig = RIGS[u.id] ?? { weapons: [], idle: 'calm', move: 'jab' }; u.acc = [...u.acc, ...u.rig.weapons]; }
for (const u of UNITS) u.make = catalogSkin(u.make.bind(u) as unknown as () => Legacy, false, DETAIL[u.id]);
/** Units that only ever fight against you (never in crates, the Bag, trading or the Encyclopedia lists): the
 *  Portal Nemesis, the boss of the secret level behind the portal. It looks like a Peasant gone dark: a hooded
 *  black cloak, ashen skin, an angry face, blood, and little dark portals all over it. */
export const SECRET_UNITS: UnitDef[] = ([
  { id: 'nemesis', name: 'Portal Nemesis', rarity: 'legendary', crate: 'yellow', hp: 160, atk: 26, acc: [], secret: true, make() {
    const s = base({ skin: 2, hair: 0, shirt: 31, pants: 31, shoes: 0, accent: 26 });
    // a hood over the head (open at the face), the cloak hanging over the body and arms
    px(s, 0, FRONT, ['xxxxxxxx', 'xxxxxxxx', 'xx....xx', 'x......x', 'x......x', 'x......x', 'x......x', 'xx....xx']);
    rows(s, 0, [LEFT, RIGHT, BACK], 0, 7, 'x'); rows(s, 0, [TOP], 0, 7, 'x');
    px(s, 1, FRONT, ['xxxkkxxx', 'xxxkkxxx', 'xxxkkxxx', 'xxkkkkxx', 'xxkkkkxx', 'VVVVVVVV', 'xxxkkxxx', 'xxkkkkxx']);
    rows(s, 1, [LEFT, RIGHT, BACK], 0, 7, 'x');
    for (const p of [2, 3]) { rows(s, p, SIDES, 0, 5, 'x'); rows(s, p, SIDES, 6, 7, 'd'); }
    for (const p of [4, 5]) rows(s, p, SIDES, 0, 7, 'k');
    return s; } },
] as unknown[]) as UnitDef[];
for (const u of SECRET_UNITS) { Object.assign(u, { ...DEFAULT_ATTRS, ...ATTRS[u.id], dodge: ATTRS[u.id]?.dodge ?? 0 }); u.rig = RIGS[u.id] ?? { weapons: [], idle: 'calm', move: 'jab' }; u.acc = [...u.acc, ...u.rig.weapons]; }
for (const u of SECRET_UNITS) u.make = catalogSkin(u.make.bind(u) as unknown as () => Legacy, false, DETAIL[u.id]);
export const UNIT_BY_ID = new Map([...UNITS, ...SECRET_UNITS].map((u) => [u.id, u]));

// ---------- crates ----------
/** odds are the chances shown to players; rarities left out can't drop from that crate. */
export interface Crate { id: 'yellow' | 'blue' | 'purple'; name: string; price: number; gems?: boolean; color: string; dark: string; odds: Partial<Record<Rarity, number>>; } // gems: the price is in gems, not coins
export const CRATES: Crate[] = [
  { id: 'blue', name: 'Common Crate', price: 1000, color: '#3a8dff', dark: '#1b3a8f', odds: { common: 90, uncommon: 10 } },
  { id: 'yellow', name: 'Rare Crate', price: 5000, color: '#ffc21c', dark: '#b57a00', odds: { common: 49, uncommon: 45, rare: 5, legendary: 1 } },
  { id: 'purple', name: 'Legendary Crate', price: 500, gems: true, color: '#a64dff', dark: '#5a1a9e', odds: { uncommon: 60, rare: 30, legendary: 10 } },
];

/** Every unit that can come out of a crate, rarest last. */
export function crateUnits(c: Crate): UnitDef[] {
  return RARITIES.filter((r) => c.odds[r]).flatMap((r) => UNITS.filter((u) => u.rarity === r));
}

export function rollCrate(c: Crate): UnitDef {
  const total = RARITIES.reduce((a, r) => a + (c.odds[r] ?? 0), 0);
  let x = Math.random() * total; let rar: Rarity = 'common';
  for (const r of RARITIES) { x -= c.odds[r] ?? 0; if (x < 0) { rar = r; break; } }
  const pool = UNITS.filter((u) => u.rarity === rar);
  return pool[Math.floor(Math.random() * pool.length)];
}

/** Combining 4 units of one rarity gives a random unit of the next rarity. */
export function nextRarity(r: Rarity): Rarity | null { const i = RARITIES.indexOf(r); return i >= 0 && i < RARITIES.length - 1 ? RARITIES[i + 1] : null; }
export function rollCombine(r: Rarity): UnitDef | null {
  const n = nextRarity(r); if (!n) return null;
  const pool = UNITS.filter((u) => u.rarity === n);
  return pool[Math.floor(Math.random() * pool.length)];
}

/** Shiny units: the rare (0.1% from any crate) reflective version of a unit, with 5% more armor. One copy per kind,
 *  so the same Shiny kind is always the same object (cards group them together). */
export const SHINY_CHANCE = 0.001, SHINY_ARMOR = 25;
const SHINY = new Map<string, UnitDef>();
export function shinyOf(u: UnitDef): UnitDef {
  let s = SHINY.get(u.id);
  if (!s) { s = { ...u, name: 'Reflective ' + u.name, armor: Math.min(100, u.armor + SHINY_ARMOR), shiny: true }; SHINY.set(u.id, s); }
  return s;
}
/** The unit an owned unit is (its Shiny version if it's shiny). */
export const defOf = (o: { type: string; shiny?: boolean }) => { const u = UNIT_BY_ID.get(o.type); return u && o.shiny ? shinyOf(u) : u; };
