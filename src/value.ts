// Estimated Value: what an item, emote, skin or unit is roughly worth, in coins and in gems. It comes from what it
// costs to get (shop price, or the crate price divided by the chance of pulling it), how rare it is and how hard it
// is to win (boss rewards: the later and harder the level that gives it, the more it's worth).
import { ACC_BY_ID, PRESET_SKINS, SPECIAL_SKINS, RARITIES } from './items';
import { CRATES, UNITS, UnitDef, crateUnits } from './units';
import { LEVELS, teamPower } from './rpgmap';
import { bossPrizes, emoteRarity } from './prizes';

/** About how many coins one gem is worth (a Legendary from the gem crate costs ~55x fewer gems than coins from the coin crate). */
export const GEM_COINS = 50;
/** How much a boss reward is worth per point of its Estimated Rarity. */
const PER_RARITY = 40;

/** Chance (0-1) that one crate gives this exact unit kind. */
const pullChance = (c: (typeof CRATES)[number], u: UnitDef) => {
  const pct = c.odds[u.rarity]; if (!pct) return 0;
  return (pct / 100) / Math.max(1, crateUnits(c).filter((x) => x.rarity === u.rarity).length);
};
const coinPrice = (c: (typeof CRATES)[number]) => (c.gems ? c.price * GEM_COINS : c.price);
/** Expected coins spent opening crates until this exact kind shows up (the cheapest crate that has it). */
const pullCost = (u: UnitDef) => Math.min(...CRATES.map((c) => { const p = pullChance(c, u); return p ? coinPrice(c) / p : Infinity; }));
/** Expected cost to craft it instead: 4 units one rarity lower, and the craft picks a random kind of the new rarity. */
const craftCost = (u: UnitDef): number => {
  const i = RARITIES.indexOf(u.rarity); if (i <= 0 || u.rarity === 'legendary') return Infinity;
  const lower = UNITS.filter((x) => x.rarity === RARITIES[i - 1] && !x.shiny);
  const kinds = UNITS.filter((x) => x.rarity === u.rarity && !x.shiny).length;
  return (4 * lower.reduce((a, x) => a + acquireCost(x), 0) / Math.max(1, lower.length)) * kinds;
};
const acquireCost = (u: UnitDef): number => Math.min(pullCost(u), craftCost(u));
/** How strong one of it is (health x damage, armor/block/crits/misses counted) next to the others of its rarity. */
const strength = (u: UnitDef) => {
  const one = (x: UnitDef) => teamPower([[x.id, 1, 1]]);
  const same = UNITS.filter((x) => x.rarity === u.rarity && !x.shiny);
  const avg = same.reduce((a, x) => a + Math.log(one(x)), 0) / same.length;
  return Math.min(1.35, Math.max(0.75, Math.exp(0.35 * (Math.log(one(u)) - avg))));
};
/** A unit you'd pull while opening crates for something else: you only pay for a share of each crate, so a unit is
 *  worth about this fraction of what it takes to hunt it down (a crate's units then add up to about its price). */
const RESALE = 0.12;
/** Shiny: 1000x rarer to pull, but you can't craft or plan for one, so it's valued at this many normal copies. */
const SHINY_MULT = 40;
/** A unit's value: what it costs to get this exact kind (crate odds x how many units share its rarity x crate price,
 *  or crafting it if that's cheaper), scaled to a resale share, then nudged by how strong it is for its rarity. */
export function unitValue(u: UnitDef) {
  const base = acquireCost(u) * RESALE * strength(u);
  const v = u.shiny ? base * SHINY_MULT : base;
  return Math.round(v / (v >= 1000 ? 50 : 5)) * (v >= 1000 ? 50 : 5);
}

/** The boss level that gives a reward (accessory or emote) as a secret boss prize. */
const prizeLevel = (kind: 'acc' | 'emote', id: string) => LEVELS.find((l) => l.bosses && bossPrizes(l).some((p) => p.kind === kind && p.id === id));
const levelRarity = (l: { id: number; est: number }) => Math.round(0.8 * l.id + 0.6 * l.est);

/** An accessory: its Shop price; a boss-only one is worth its boss level's rarity (the bonus prize of very hard levels counts as a Shop item). */
export function accValue(id: string) {
  const a = ACC_BY_ID.get(id); if (!a) return 0;
  const l = prizeLevel('acc', id);
  if (a.unitOnly || !a.price) return l ? levelRarity(l) * PER_RARITY : 500;
  return l ? Math.max(a.price, Math.round(levelRarity(l) * PER_RARITY * 0.6)) : a.price;
}
/** An emote: the free ones are worth nothing; a boss emote is worth its Estimated Rarity. */
export function emoteValue(id: string) { const r = emoteRarity(id); return r <= 1 ? 0 : r * PER_RARITY; }
/** A skin: a Shop skin is worth its price; a home-made one a base amount plus a bit for every like it got. */
export function skinValue(k: { from?: string; likes?: string[] }) {
  const p = [...PRESET_SKINS, ...SPECIAL_SKINS].find((x) => x.id === k.from);
  if (p) return p.price ?? 0;
  return 150 + 25 * (k.likes?.length ?? 0);
}

export const toGems = (coins: number) => Math.round(coins / GEM_COINS);
/** The blue "Estimated Value" line shown under an item's name. */
export const valueLine = (coins: number) =>
  `<div class="est-val">Estimated Value: <b>${coins.toLocaleString()}</b> coins · <b>${toGems(coins).toLocaleString()}</b> gems</div>`;

/** Every unit kind's value (for tests and tables). */
export const unitValues = () => UNITS.map((u) => [u.id, unitValue(u)] as const);
