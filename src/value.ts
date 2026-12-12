// Estimated Value: what an item, emote, skin or unit is roughly worth, in coins and in gems. It comes from what it
// costs to get (shop price, or the crate price divided by the chance of pulling it), how rare it is and how hard it
// is to win (boss rewards: the later and harder the level that gives it, the more it's worth).
import { ACC_BY_ID, PRESET_SKINS, SPECIAL_SKINS, RARITIES } from './items';
import { CRATES, UNITS, UnitDef, crateUnits, SHINY_CHANCE } from './units';
import { LEVELS } from './rpgmap';
import { bossPrizes, emoteRarity } from './prizes';

/** About how many coins one gem is worth (a Legendary from the gem crate costs ~55x fewer gems than coins from the coin crate). */
export const GEM_COINS = 50;
/** How much a boss reward is worth per point of its Estimated Rarity. */
const PER_RARITY = 40;

/** Expected coins to pull this exact unit from the cheapest crate that has it. */
const crateCost = (u: UnitDef) => {
  let best = Infinity;
  for (const c of CRATES) {
    const pct = c.odds[u.rarity]; if (!pct) continue;
    const same = crateUnits(c).filter((x) => x.rarity === u.rarity).length;
    const p = (pct / 100) / Math.max(1, same);
    best = Math.min(best, (c.gems ? c.price * GEM_COINS : c.price) / p);
  }
  return Number.isFinite(best) ? best : 1000;
};
/** A unit's value; a Shiny one is 1000x rarer to pull, valued at 200x (it can't be crafted, but nobody pulls 1000). */
export function unitValue(u: UnitDef) {
  const base = crateCost(u) * (1 + 0.08 * RARITIES.indexOf(u.rarity));
  return Math.round(u.shiny ? base * Math.min(200, 1 / SHINY_CHANCE) : base);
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
