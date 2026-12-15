// Estimated Value: what an item, emote, skin or unit is roughly worth, in coins and in gems. It comes from what it
// costs to get (shop price, or the crate price divided by the chance of pulling it), how rare it is and how hard it
// is to win (boss rewards: the later and harder the level that gives it, the more it's worth).
import { ACC_BY_ID, PRESET_SKINS, SPECIAL_SKINS, RARITIES, VARIANT_ROLL_COST, VARIANT_CHANCE, BOSS_BONUS, DARK_ITEMS } from './items';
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
  // boss-only odd items: the bonus prize of very hard boss levels, and the Portal Nemesis's aura
  if (id === 'portal_aura') return 250000;
  if (BOSS_BONUS.some((b) => b.id === id)) return 25000;
  if (DARK_ITEMS.some((b) => b.id === id)) return 90000;
  // a Jello or Reflective version: what it costs on average to roll one in the Shop, and at least 2x (Jello) or 4x (Reflective) the plain one
  if (a.variant && a.base) return Math.max(Math.round(VARIANT_ROLL_COST / VARIANT_CHANCE[a.variant]), (a.variant === 'shiny' ? 4 : 2) * (ACC_BY_ID.get(a.base)?.price ?? 0));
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

// ---------------- Estimated Rarity (skins, accessories, emotes) ----------------
// How rare something is: a base from how hard it is to get (Shop price, or the boss level that gives it), then
// moved up or down by how many of the players you've met own it too (nobody else: rarer; everybody: less rare).
// Players' collections are remembered on this device (the last 300 met) as they join your server.
type Own = { acc: string[]; emotes: string[]; skins: string[]; at: number };
const CENSUS_KEY = 'sj.census';
let census: Record<string, Own> | null = null;
const loadCensus = () => { if (census) return census; try { census = JSON.parse(localStorage.getItem(CENSUS_KEY) || '{}') || {}; } catch { census = {}; } return census!; };
/** Remember what another player owns (from their hello when they join). */
export function notePlayer(pid: string, own: Partial<Own> | undefined) {
  if (!pid || !own) return;
  const c = loadCensus();
  const list = (a: unknown) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string').slice(0, 300) : []);
  c[pid] = { acc: list(own.acc), emotes: list(own.emotes), skins: list(own.skins), at: Date.now() };
  const ids = Object.keys(c); if (ids.length > 300) ids.sort((a, b) => c[a].at - c[b].at).slice(0, ids.length - 300).forEach((k) => delete c[k]);
  try { localStorage.setItem(CENSUS_KEY, JSON.stringify(c)); } catch { /* storage full */ }
}
/** How many of the players you've met own it, out of how many. */
const owners = (kind: 'acc' | 'emotes' | 'skins', id: string) => { const c = Object.values(loadCensus()); return { n: c.filter((o) => o[kind].includes(id)).length, of: c.length }; };
/** Base x a factor from 0.5 (everyone you've met has it) to 1.5 (nobody else does); it counts for more the more players you've met. */
const adjust = (base: number, o: { n: number; of: number }) => {
  if (!o.of) return Math.max(1, Math.round(base));
  const w = o.of / (o.of + 5);
  return Math.max(1, Math.round(base * (1 + w * (0.5 - o.n / o.of))));
};
export interface RarityInfo { n: number; owners: number; of: number }
export function accRarity(id: string): RarityInfo {
  const a = ACC_BY_ID.get(id), l = prizeLevel('acc', id);
  const base = !a ? 1 : a.variant || BOSS_BONUS.some((b) => b.id === id) || DARK_ITEMS.some((b) => b.id === id) ? accValue(id) / 40 : l ? levelRarity(l) + (a.price ? a.price / 60 : 0) : Math.max(1, a.price / 40);
  const o = owners('acc', id); return { n: adjust(base, o), owners: o.n, of: o.of };
}
export function emoteRarityInfo(id: string): RarityInfo {
  const base = emoteRarity(id), o = owners('emotes', id);
  return { n: base <= 1 ? 1 : adjust(base, o), owners: o.n, of: o.of };
}
/** A Shop skin: from its price; one you made: only you have it (a bit rarer the more likes it got). */
export function skinRarity(k: { from?: string; likes?: string[] }): RarityInfo {
  const p = [...PRESET_SKINS, ...SPECIAL_SKINS].find((x) => x.id === k.from);
  if (!p) return { n: 60 + 3 * (k.likes?.length ?? 0), owners: 0, of: 0 };
  const o = owners('skins', p.id); return { n: adjust(Math.max(1, (p.price ?? 0) / 40), o), owners: o.n, of: o.of };
}
/** The "Estimated Rarity" line (under the value line). */
export const rarityLine = (r: RarityInfo) =>
  `<div class="est-rar">Estimated Rarity: <b>${r.n.toLocaleString()}</b>${r.of ? ` <small>${r.owners} of ${r.of} player${r.of === 1 ? '' : 's'} you've met own${r.of === 1 && r.owners === 1 ? 's' : ''} it</small>` : ''}</div>`;
