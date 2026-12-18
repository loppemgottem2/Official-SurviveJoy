import { UNIT_BY_ID, type UnitDef } from '../units';
import { seeAll } from '../seeAll';
import { RARITY_COLOR } from '../items';
import { ICONS } from './icons';

export const ABILITY_NAME = { lifesteal: 'Lifesteal', rally: 'Rally', weaken: 'Weaken', blessed: 'Blessed', piercing: 'Piercing', splash: 'Splash', mysticshell: 'Mystic Shell', spiritual: 'Spiritual', ultrapiercing: 'Armor Piercing', brokenbone: 'Broken Bone', revival: 'Revival', forage: 'Forage', doubleweaken: 'Double Weaken', flurry: 'Flurry', lastdefense: 'Last Defense' } as const;
const STYLE_NAME = { punch: 'Punch', slash: 'Slash', stab: 'Stab', claw: 'Claw', bite: 'Bite', bone: 'Punch', arrow: 'Arrow (ranged)', bolt: 'Bolt (ranged)', magic: 'Magic (ranged)', holy: 'Holy (ranged)' } as const;

/** Attributes and abilities you know: those of a unit kind you've had yourself (with a value above 0 for an attribute).
 *  The rest show as ??? with no explanation. Health and damage are always known. */
export const ATTR_FIELD = { miss: 'miss', critical: 'crit', lethality: 'leth', armor: 'armor', blocking: 'block', dodging: 'dodge' } as const;
/** set once you've met an enemy team with Last Defense */
export const LD_SEEN = 'sj.ldSeen';
export function knownTraits(seen: string[]): Set<string> {
  if (seeAll()) seen = [...UNIT_BY_ID.keys()];
  const k = new Set<string>(['heart', 'sword']);
  // Last Defense (only enemies have it): explained once you've fought a team that had it
  try { if (localStorage.getItem(LD_SEEN) === '1') k.add('lastdefense'); } catch { /* fine */ }
  if (seeAll()) k.add('lastdefense');
  for (const id of seen) {
    const u = UNIT_BY_ID.get(id); if (!u) continue;
    for (const [ic, f] of Object.entries(ATTR_FIELD)) if (u[f] > 0) k.add(ic);
    for (const a of u.abilities) k.add(a);
  }
  return k;
}

/** Every attribute and ability of a unit as small icon chips (same icons as Bag → Team → Info). */
/** `known` (from knownTraits) hides the attributes and abilities you don't know yet as a black ? and ??? */
export function unitAttrs(u: UnitDef, known?: Set<string>) {
  const q = '<span class="ua unk"><span class="ua-q">?</span><b>???</b></span>';
  const chip = (ic: keyof typeof ICONS, v: string, title: string) => known && !known.has(ic) ? q : `<span class="ua ic-${ic}" title="${title}">${ICONS[ic]}<b>${v}</b></span>`;
  const attrs = [
    chip('miss', `${u.miss}%`, 'Miss'), chip('critical', `${u.crit}%`, 'Critical'), chip('lethality', `${u.leth}%`, 'Lethality'),
    chip('armor', `${u.armor}%`, 'Armor'), chip('blocking', `${u.block}%`, 'Blocking'), chip('dodging', `${u.dodge}%`, 'Dodging'),
  ].join('');
  const abil = u.abilities.map((a) => known && !known.has(a) ? q : `<span class="ua ab ic-${a}">${ICONS[a]}<b>${ABILITY_NAME[a]}</b></span>`).join('');
  return `<div class="unit-attrs">${attrs}</div><div class="unit-attrs">${abil}<span class="ua st">${ICONS.sword}<b>${STYLE_NAME[u.style]}</b></span></div>`;
}

const RAR_ORDER = { common: 0, uncommon: 1, rare: 2, legendary: 3 } as const;
const RAR_NAME = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', legendary: 'Legendary' } as const;
const STYLE_SHORT = { punch: 'Punch', slash: 'Slash', stab: 'Stab', claw: 'Claw', bite: 'Bite', bone: 'Punch', arrow: 'Arrow', bolt: 'Bolt', magic: 'Magic', holy: 'Holy' } as const;

/** Bag → Team → Stats: every unit's stats in one table, rarest last. `img` gives a picture of the unit (its head is shown). */
export function statsTable(units: UnitDef[], img: (u: UnitDef) => string) {
  const cols: [keyof typeof ICONS, string][] = [['heart', 'HP'], ['sword', 'ATK'], ['miss', 'Miss'], ['critical', 'Crit'], ['lethality', 'Leth'], ['armor', 'Armor'], ['blocking', 'Block'], ['dodging', 'Dodge']];
  const head = `<tr><th>Unit</th><th>Rarity</th>${cols.map(([ic, n]) => `<th><span class="st-h ic-${ic}">${ICONS[ic]}<b>${n}</b></span></th>`).join('')}<th><span class="st-h ic-type">${ICONS.sword}<b>Type</b></span></th><th><span class="st-h ic-abil">${ICONS.strong}<b>Abilities</b></span></th></tr>`;
  const list = [...units].sort((a, b) => RAR_ORDER[a.rarity] - RAR_ORDER[b.rarity]);
  const rows = list.map((u) => {
    const c = RARITY_COLOR[u.rarity];
    const v = (ic: string, x: string) => `<td class="st-v ic-${ic}">${x}</td>`;
    const ranged = ['arrow', 'bolt', 'magic', 'holy'].includes(u.style);
    const abil = u.abilities.length ? u.abilities.map((a) => `<span class="st-ab ic-${a}">${ICONS[a]}<b>${ABILITY_NAME[a]}</b></span>`).join('') : '<span class="st-none">–</span>';
    return `<tr style="--rar:${c}"><td><span class="st-unit"><span class="st-head" style="background-image:url(${img(u)})"></span><b>${u.name}</b></span></td>`
      + `<td><span class="st-rar">${RAR_NAME[u.rarity]}</span></td>`
      + v('heart', String(u.hp)) + v('sword', String(u.atk)) + v('miss', u.miss + '%') + v('critical', u.crit + '%') + v('lethality', u.leth + '%') + v('armor', u.armor + '%') + v('blocking', u.block + '%') + v('dodging', u.dodge + '%')
      + `<td class="st-type${ranged ? ' ranged' : ''}">${STYLE_SHORT[u.style]}</td><td><span class="st-abils">${abil}</span></td></tr>`;
  }).join('');
  return `<div class="stats-wrap"><table class="stats-table"><thead>${head}</thead><tbody>${rows}</tbody></table></div>`;
}
