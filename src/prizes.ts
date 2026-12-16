// Secret boss rewards: beating a boss level the first time can give the boss's own gear (hats, ears, the
// weapon it holds) and its idle animation as an emote. Very hard boss levels also give one extra accessory.
import { LEVELS, Level, LEVELS_V4 } from './rpgmap';
import { BOSS_BONUS, DARK_ITEMS } from './items';

/** Unit emotes you can win: the emote id ('idle_<stance>'), its name and the unit whose animation it is. */
export const UNIT_EMOTES: Record<string, { name: string; unit: string }> = {
  idle_dance: { name: 'Shell Warrior Dance', unit: 'shellwarrior' },
  idle_goblin: { name: 'Goblin Crouch', unit: 'goblin' },
  idle_zombie: { name: 'Zombie Shamble', unit: 'zombie' },
  idle_crossbow: { name: 'Crossbow Aim', unit: 'crossbowman' },
  idle_archer: { name: 'Archer Ready', unit: 'archer' },
  idle_apprentice: { name: 'Wand Wave', unit: 'apprentice' },
  idle_knight: { name: 'Knight Guard', unit: 'knight' },
};

export type Prize = { kind: 'acc' | 'emote'; id: string };
const acc = (id: string): Prize => ({ kind: 'acc', id });
const emote = (id: string): Prize => ({ kind: 'emote', id });

/** What each boss gives, by the boss's unit. The 1st boss level of that unit gives the 1st list, the 2nd the 2nd. */
const BY_BOSS: Record<string, Prize[][]> = {
  shellwarrior: [[], [acc('shell_band'), acc('w_claw_hammer'), emote('idle_dance')]], // the 2nd one (level 352) gives them, not 340
  goblin: [[acc('goblin_ears'), acc('w_dagger')], [emote('idle_goblin')]],
  zombie: [[emote('idle_zombie')]],
  crossbowman: [[acc('guard_helm')], [acc('w_crossbow'), acc('quiver'), emote('idle_crossbow')]],
  archer: [[acc('hood'), acc('w_bow')], [acc('quiver'), emote('idle_archer')]],
  apprentice: [[acc('apprentice_hat'), acc('w_wand'), emote('idle_apprentice')]],
  knight: [[acc('knight_helm'), acc('w_sword'), acc('w_shield_knight'), emote('idle_knight')]],
};
/** Set prizes for one level, whatever its boss: level 510 (the Angel boss) gives the Angel's Holy Orb. */
const BY_LEVEL: Record<number, Prize[]> = { 481: [acc('black_beard')], 510: [acc('w_holy_orb')] }; // 481 Gangplank: the last boss Pirate
/** Boss levels estimated at least this hard are "very hard": they also give one extra accessory (140 on the old
 *  131-level trail; the same share of the way on the longer one). */
export const VERY_HARD = Math.round((140 * LEVELS_V4) / 131);

export const bossUnit = (l: Level) => l.enemies.find((e) => e[2] > 1)?.[0] ?? '';
/** The boss's own gear and emotes for this level (empty for bosses with nothing to give, like the Peasant). */
export function bossPrizes(l: Level): Prize[] {
  if (!l.bosses) return [];
  if (l.kind === 'dark') return []; // the black and purple items (Void, Shadow, Amethyst, Eclipse, Abyss...) only come from the Portal Nemesis now
  if (BY_LEVEL[l.id] && !l.kind) return BY_LEVEL[l.id];
  const type = bossUnit(l);
  const k = LEVELS.filter((x) => x.bosses && (x.v4 ?? 1e5 + x.id) < (l.v4 ?? 1e5 + l.id) && bossUnit(x) === type).length;
  return BY_BOSS[type]?.[k] ?? [];
}

/** The boss unit kind whose boss levels give this prize. */
export const prizeBoss = (kind: Prize['kind'], id: string) => Object.keys(BY_BOSS).find((t) => BY_BOSS[t].some((ps) => ps.some((p) => p.kind === kind && p.id === id)))
  ?? Object.entries(BY_LEVEL).map(([lv, ps]) => (ps.some((p) => p.kind === kind && p.id === id) ? bossUnit(LEVELS[+lv - 1]) : '')).find((t) => t);
/** The odd boss-only items (a rubber duck, a rusty crown...) very hard boss levels give one of: never Shop items. */
const BONUS_POOL = BOSS_BONUS.filter((a) => a.id !== 'portal_aura');
/** What the Portal Nemesis drops the first time you beat it. */
export const NEMESIS_PRIZE: Prize = { kind: 'acc', id: 'portal_aura' };
/** the Portal Nemesis also drops the Thorn Crown (no other boss gives it) */
export const NEMESIS_CROWN: Prize = { kind: 'acc', id: 'thorn_crown' };
/** every black and purple item: only the Portal Nemesis drops them (any you don't have yet, each time you beat it) */
export const NEMESIS_ITEMS: Prize[] = DARK_ITEMS.map((a) => acc(a.id));
/** Every boss item there is (each boss's gear and emotes, the bonus items, the Portal Aura), for the Bag's Boss items page. */
export function allBossItems(): Prize[] {
  const seen = new Set<string>(), out: Prize[] = [];
  const add = (p: Prize) => { const k = p.kind + ':' + p.id; if (!seen.has(k)) { seen.add(k); out.push(p); } };
  for (const lists of Object.values(BY_BOSS)) for (const ps of lists) ps.forEach(add);
  for (const ps of Object.values(BY_LEVEL)) ps.forEach(add);
  BONUS_POOL.forEach((a) => add(acc(a.id))); DARK_ITEMS.forEach((a) => add(acc(a.id))); add(NEMESIS_PRIZE);
  return out;
}
/** One extra boss-only item you don't have yet, for a very hard boss level (always the same pick per level until you own it). */
export function extraPrize(l: Level, owned: string[]): Prize | null {
  if (!l.bosses || l.est < VERY_HARD) return null;
  const pool = BONUS_POOL.filter((a) => !owned.includes(a.id));
  return pool.length ? acc(pool[((l.v4 ?? l.id) * 7) % pool.length].id) : null;
}

/** Estimated Rarity of an emote: the free ones are 1; a boss emote goes up with the level number that gives it and
 *  that level's Estimated Level Difficulty (later and harder = rarer). */
export const emoteRarity = (id: string): number => {
  for (const l of LEVELS) if (l.bosses && bossPrizes(l).some((p) => p.kind === 'emote' && p.id === id)) return Math.round(0.8 * l.id + 0.6 * l.est);
  return 1;
};
