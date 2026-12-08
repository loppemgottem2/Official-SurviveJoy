// Team units: collectible characters for the future RPG mode. Each has its own pixel skin,
// sometimes gear, and simple stats (health and attack).
import { Rarity, RARITIES } from './items';
import { Look, Skin, Legacy, makeLegacy as makeSkin, lidx as idx, lfillPart as fillPart, lfillFace as fillFace, LN as N, catalogSkin, rect, idx as hidx } from './skin';

export type Ability = 'lifesteal' | 'rally' | 'weaken' | 'blessed' | 'piercing' | 'splash';
/** How a unit attacks: melee styles run up and hit; arrow/magic/holy shoot from where they stand. */
export type AttackStyle = 'punch' | 'slash' | 'stab' | 'claw' | 'bite' | 'bone' | 'arrow' | 'bolt' | 'magic' | 'holy';
export const RANGED_STYLES: AttackStyle[] = ['arrow', 'bolt', 'magic', 'holy'];
/** Battle attributes, all percentages (see Bag → Team → Info). */
export interface UnitAttrs { miss: number; crit: number; leth: number; armor: number; block: number; abilities: Ability[]; style: AttackStyle; }
export interface UnitDef extends UnitAttrs { rig: Rig; id: string; name: string; rarity: Rarity; crate: 'yellow' | 'blue'; hp: number; atk: number; acc: string[]; make(): Skin; }

// Attributes per unit. Rarer units get better odds overall (less missing, more crits and lethality,
// more armor/blocking) and the abilities fit the character.
const ATTRS: Record<string, UnitAttrs> = {
  // ---- common ----
  peasant:    { miss: 9, crit: 5,  leth: 50, armor: 0,  block: 5,  abilities: [], style: 'punch' },
  farmer:     { miss: 5, crit: 6,  leth: 60, armor: 0,  block: 10,  abilities: ['piercing'], style: 'stab' },   // pitchfork
  goblin:     { miss: 5, crit: 14, leth: 85, armor: 15,  block: 0,  abilities: ['piercing'], style: 'slash' }, // sneaky dagger: wild but lucky
  skeleton:   { miss: 10, crit: 8,  leth: 69, armor: 25, block: 0,  abilities: [], style: 'bone' },        // bony, hard to hurt
  // ---- uncommon ----
  guard:      { miss: 2,  crit: 17,  leth: 85, armor: 15, block: 15, abilities: ['piercing'], style: 'stab' },  // spear, shield and armour
  archer:     { miss: 12, crit: 18, leth: 50, armor: 0,  block: 0,  abilities: ['piercing'], style: 'arrow' },       // shoots from afar, aims for weak spots
  crossbowman: { miss: 2, crit: 30, leth: 95, armor: 15, block: 5,  abilities: ['piercing'], style: 'bolt' },  // crossbow: slow to load, hits hard and true
  zombie:     { miss: 10, crit: 15,  leth: 55, armor: 15, block: 0,  abilities: ['lifesteal'], style: 'bite' },
  apprentice: { miss: 25, crit: 5, leth: 50, armor: 0,  block: 5,  abilities: ['weaken', 'splash'], style: 'magic' }, // hexes
  forager:    { miss: 10, crit: 4, leth: 45, armor: 0,  block: 5,  abilities: [], style: 'punch' }, // a little weaker than a Peasant
  shellwarrior: { miss: 9, crit: 5, leth: 70, armor: 5, block: 20,  abilities: [], style: 'punch' }, // hits harder than a Peasant, with a little armour and good blocking
  // ---- rare ----
  knight:     { miss: 5,  crit: 20, leth: 87, armor: 40, block: 7, abilities: ['piercing'], style: 'slash' },
  werewolf:   { miss: 6,  crit: 17, leth: 70, armor: 10, block: 5,  abilities: [], style: 'claw' },
  wizard:     { miss: 6,  crit: 15, leth: 80, armor: 5,  block: 15, abilities: ['weaken', 'splash'], style: 'magic' },
  // ---- legendary ----
  king:       { miss: 3,  crit: 15, leth: 86, armor: 17, block: 13, abilities: ['rally', 'weaken', 'piercing'], style: 'slash' },
  angel:      { miss: 3,  crit: 18, leth: 75, armor: 5, block: 17, abilities: ['blessed'], style: 'holy' },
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
};

const DEFAULT_ATTRS: UnitAttrs = { miss: 10, crit: 5, leth: 25, armor: 0, block: 0, abilities: [], style: 'punch' };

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

/** Extra full-resolution touches drawn after the new eyes (head front is 22x22). */
const DETAIL: Record<string, (s: Skin) => void> = {
  skeleton: (s) => {
    const k = K.k; rect(s, 0, 4, 6, 15, 15, 21, K.W); // clear the base mouth
    rect(s, 0, 4, 3, 9, 8, 15, k); rect(s, 0, 4, 13, 9, 18, 15, k); // eye sockets
    rect(s, 0, 4, 5, 11, 6, 12, K.W); rect(s, 0, 4, 15, 11, 16, 12, K.W); // glints
    rect(s, 0, 4, 10, 15, 11, 16, k); s[hidx(0, 4, 9, 16)] = k; s[hidx(0, 4, 12, 16)] = k; // nose
    rect(s, 0, 4, 6, 18, 15, 18, k); for (let x = 7; x <= 14; x += 2) rect(s, 0, 4, x, 19, x, 20, k); // teeth
  },
};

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
  { id: 'king', name: 'King', rarity: 'legendary', crate: 'yellow', hp: 75, atk: 22, acc: ['crown', 'cape'], make() {
    const s = base({ skin: 9, hair: 4, shirt: 11, pants: 11, shoes: 15, accent: 15 });
    px(s, 0, FRONT, ['WWWWWWWW', 'WWWWWWWW', 'W......W', '........', '.w....w.', '.u....u.', 'WWWnnWWW', '.WWWWWW.']);
    px(s, 0, LEFT, ['WWWWWWWW', 'WWWWWWWW', 'WWWWWWWW', 'WWWWWWWW', 'WWWW....', 'WWW.....', 'WWW.....', 'WW......']);
    px(s, 0, RIGHT, ['WWWWWWWW', 'WWWWWWWW', 'WWWWWWWW', 'WWWWWWWW', '....WWWW', '.....WWW', '.....WWW', '......WW']);
    px(s, 1, FRONT, ['wwwwwwww', 'wRRRRRRw', 'wRRyyRRw', 'wRyRRyRw', 'wRRyyRRw', 'yyyyyyyy', 'wRRRRRRw', 'wwwwwwww']);
    for (const p of [2, 3]) { fillPart(s, p, K.R); rows(s, p, SIDES, 5, 5, 'w'); rows(s, p, SIDES, 6, 7, 's'); fillFace(s, p, 3, K.s); }
    return s; } },
  { id: 'forager', name: 'Forager', rarity: 'common', crate: 'yellow', hp: 65, atk: 8, acc: [], make() {
    // a woman with long brown hair in a mossy dress, a strap over her shoulder for the apple basket
    const s = base({ hair: 6, shirt: 17, pants: 7, shoes: 6, accent: 7 });
    px(s, 0, FRONT, ['BBBBBBBB', 'BBBBBBBB', 'BB....BB', 'B......B', 'Bw....wB', 'Bk....kB', 'B......B', 'B..pp..B']);
    rows(s, 0, [LEFT, RIGHT, BACK], 0, 7, 'B'); // long hair down the sides and back
    px(s, 1, FRONT, ['BGGGGGbB', 'BGGGGbbG', 'GGGGbbGG', 'GGGbbGGG', 'GGbbGGGG', 'bbbbtbbb', 'GGGGGGGG', 'GeGGGeGG']);
    rows(s, 1, [BACK], 0, 3, 'B'); // hair falling over the shoulders
    for (const p of [2, 3]) { rows(s, p, SIDES, 0, 3, 'G'); rows(s, p, SIDES, 4, 7, 's'); }
    for (const p of [4, 5]) { rows(s, p, SIDES, 0, 3, 'G'); rows(s, p, SIDES, 5, 7, 'B'); } // dress down to the knees
    return s; } },
  { id: 'shellwarrior', name: 'Shell Warrior', rarity: 'common', crate: 'blue', hp: 78, atk: 13, acc: ['shell_band'], make() {
    // lives on the beach: mud-caked skin with white clay marks, a rock-and-mud chest piece and a shell necklace
    const s = base({ skin: 7, hair: 0, shirt: 6, pants: 6, shoes: 6, eyes: 0, accent: 4 });
    px(s, 0, FRONT, ['........', '........', '........', '........', '.w....w.', 'W......W', '.W.BB.W.', '........']);
    px(s, 1, FRONT, ['WnWtWnWt', '.W.n.W..', 'BBgBBBlB', 'BlgBBgBB', 'BBBBlBBB', 'bbbbbbbb', 'BgBBBBgB', 'b.b.b.b.']);
    for (const p of [2, 3]) { rows(s, p, SIDES, 2, 2, 'W'); rows(s, p, SIDES, 5, 5, 'b'); }
    for (const p of [4, 5]) { rows(s, p, SIDES, 0, 1, 'b'); rows(s, p, SIDES, 2, 5, 'B'); rows(s, p, SIDES, 3, 3, 'b'); }
    return s; } },
  // ---------- blue crate: mystic creatures ----------
  { id: 'goblin', name: 'Goblin', rarity: 'common', crate: 'blue', hp: 80, atk: 14, acc: ['goblin_ears'], make() {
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
  { id: 'zombie', name: 'Zombie', rarity: 'uncommon', crate: 'blue', hp: 120, atk: 17, acc: [], make() {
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
  { id: 'werewolf', name: 'Werewolf', rarity: 'rare', crate: 'blue', hp: 130, atk: 20, acc: ['wolf_ears'], make() {
    const s = base({ skin: 6, hair: 6, shirt: 6, pants: 23, shoes: 6, eyes: 15, accent: 6 });
    for (const p of [0, 1, 2, 3]) fillPart(s, p, K.B);
    px(s, 0, FRONT, ['BBBBBBBB', 'BbBBBBbB', 'BBBBBBBB', 'ByyBByyB', 'BykBBkyB', 'BBttttBB', 'BBtkktBB', 'BwBttBwB']);
    px(s, 1, FRONT, ['BBBBBBBB', 'BbbbbbbB', 'BbbbbbbB', 'BBbbbbBB', 'BBBbbBBB', 'BBBBBBBB', 'NNNNNNNN', 'N.NNN.NN']);
    for (const p of [2, 3]) { px(s, p, FRONT, ['........', '........', '........', '........', '........', '........', '........', 'w.w.w...']); fillFace(s, p, 3, K.k); }
    for (const p of [4, 5]) { rows(s, p, SIDES, 0, 3, 'N'); rows(s, p, SIDES, 4, 5, 'B'); rows(s, p, SIDES, 6, 7, 'B'); px(s, p, FRONT, ['........', '........', '........', '........', 'N.N.N.N.', '........', '........', 'w.w.w...']); }
    return s; } },
  { id: 'wizard', name: 'Wizard', rarity: 'rare', crate: 'blue', hp: 75, atk: 18, acc: ['wizard_hat'], make() {
    const s = base({ skin: 10, hair: 4, shirt: 23, pants: 23, shoes: 26, accent: 15 });
    px(s, 0, FRONT, ['WWWWWWWW', 'W......W', 'W......W', '.dd..dd.', '.w....w.', '.u....u.', 'WWWWWWWW', '.WWWWWW.']);
    px(s, 1, FRONT, ['.WWWWWW.', 'NWWWWWWN', 'NNWWWWNN', 'NyNWWNNN', 'NNNWWNyN', 'yyyyyyyy', 'NNyNNNNN', 'NNNNNyNN']);
    for (const p of [2, 3]) { rows(s, p, SIDES, 0, 5, 'N'); rows(s, p, SIDES, 5, 5, 'y'); }
    for (const p of [4, 5]) { rows(s, p, SIDES, 0, 5, 'N'); px(s, p, FRONT, ['........', '..y.....', '........', '.....y..', '........', '........', '........', '........']); }
    return s; } },
  { id: 'angel', name: 'Angel', rarity: 'legendary', crate: 'blue', hp: 100, atk: 20, acc: ['halo', 'wings'], make() {
    const s = base({ skin: 10, hair: 15, shirt: 5, pants: 5, shoes: 15, eyes: 24, accent: 15 });
    px(s, 0, FRONT, ['yyyyyyyy', 'yYyyyyYy', 'y......y', '........', '.w....w.', '.u....u.', '...nn...', '........']);
    rows(s, 0, [LEFT, RIGHT, BACK], 4, 6, 'y');
    px(s, 1, FRONT, ['yyyyyyyy', 'wwwwwwww', 'wwwYYwww', 'wwYyyYww', 'wwwYYwww', 'yyyyyyyy', 'wwwwwwww', 'wwwwwwww']);
    for (const p of [2, 3]) { rows(s, p, SIDES, 0, 4, 'w'); rows(s, p, SIDES, 4, 4, 'y'); }
    for (const p of [4, 5]) rows(s, p, SIDES, 0, 5, 'w');
    return s; } },
] as unknown[]) as UnitDef[];
// units are drawn on the old 8x8 grid over a base look; show them as that look in full detail plus their painted parts
for (const u of UNITS) { Object.assign(u, { ...DEFAULT_ATTRS, ...ATTRS[u.id] }); u.rig = RIGS[u.id] ?? { weapons: [], idle: 'calm', move: 'jab' }; u.acc = [...u.acc, ...u.rig.weapons]; }
for (const u of UNITS) u.make = catalogSkin(u.make.bind(u) as unknown as () => Legacy, false, DETAIL[u.id]);
export const UNIT_BY_ID = new Map(UNITS.map((u) => [u.id, u]));

// ---------- crates ----------
/** odds are the chances shown to players; rarities left out can't drop from that crate. */
export interface Crate { id: 'yellow' | 'blue' | 'purple'; name: string; price: number; gems?: boolean; color: string; dark: string; odds: Partial<Record<Rarity, number>>; } // gems: the price is in gems, not coins
export const CRATES: Crate[] = [
  { id: 'blue', name: 'Common Crate', price: 150, color: '#3a8dff', dark: '#1b3a8f', odds: { common: 70, uncommon: 30 } },
  { id: 'yellow', name: 'Rare Crate', price: 300, color: '#ffc21c', dark: '#b57a00', odds: { common: 1, uncommon: 51, rare: 40, legendary: 8 } },
  { id: 'purple', name: 'Legendary Crate', price: 40, gems: true, color: '#a64dff', dark: '#5a1a9e', odds: { uncommon: 1, rare: 20, legendary: 80 } },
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
