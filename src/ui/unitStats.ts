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
/** what each attribute and ability does (Bag → Info, and tapping one in a unit's info) */
export const TRAIT_ATTRS: [string, string, string][] = [
    ['heart', 'Health', 'Health value of unit.'],
    ['sword', 'Damage', 'Damage value of unit.'],
    ['miss', 'Miss', 'Percentage chance of attacks missing which causes 0 damage.'],
    ['critical', 'Critical', 'Percentage chance of a critical attack which does 35-100% more damage than their original damage value.'],
    ['lethality', 'Lethality', 'Percentage chance of damage value staying the same without a random 1-70% damage value reduction in attacks.'],
    ['armor', 'Armor', 'Percentage of damage reduced.'],
    ['blocking', 'Blocking', 'Percentage chance that half of incoming damage doesn\'t reduce your health.'],
    ['dodging', 'Dodging', 'Like Miss but in reverse: percentage chance that attacks on this unit miss. It adds to the attacker\'s own miss chance.']
];
export const TRAIT_ABILS: [string, string, string][] = [
    ['lifesteal', 'Lifesteal', 'Attacks heal all of the damage dealt. Bosses don’t have it.'],
    ['rally', 'Rally', 'Increases every team units damage by 25% until the rallying unit dies they stop rallying. Doesn\'t stack: more rallying units still give 25%.'],
    ['weaken', 'Weaken', 'Reduces an attacked units damage by 1-50% (random) and its armor by 5% until the end of its next turn. Doesn\'t stack: a stronger weaken replaces a weaker one.'],
    ['splash', 'Splash', 'Attacks also hit the units around the attacked unit for half damage. Each splash hit can still miss, be blocked or soaked by armor. Only the attacked unit is weakened.'],
    ['ultrapiercing', 'Armor Piercing', 'Reduces armor effectiveness by 70% and increases own damage by 70% if the attacked unit has 0-50% armor. Doesn\'t stack with Piercing. (Goblins also hit twice if the attacked unit has 0-15% armor and three times if it has 16-50% armor.)'],
    ['piercing', 'Piercing', 'Reduces armor effectiveness by 50% and increases own damage by 50% if the attacked unit has 0-15% armor.'],
    ['blessed', 'Blessed', 'Immune to Lifesteal, Weaken, Piercing and Armor Piercing abilities. Bosses deal 15% less damage to it. The Angel\'s holy shots also go through the attacked unit and hit the unit behind it (or diagonally behind it).'],
    ['spiritual', 'Spiritual', 'Weaken and Splash don\'t work against this unit, and Knights and Crossbowmen only do half damage to it. Bosses do 20% less damage to it.'],
    ['brokenbone', 'Broken Bone', 'Each of the 7 bones a hit throws out has a 0.20% chance to be a black bone. The first unit it touches after 0.4 seconds, on either team (even its own teammates), takes 1000 damage, then the bone is gone.'],
    ['doubleweaken', 'Double Weaken', 'A much stronger Weaken: reduces an attacked units damage by 40-60% (random) and its armor by 5% until the end of its next turn. Doesn\'t stack: a stronger weaken replaces a weaker one.'],
    ['flurry', 'Flurry', 'Every attack is 4 quick hits in a row, each with its own miss, critical, block and armor rolls.'],
    ['lastdefense', 'Last Defense', 'Enemies defending a special place (inside a barn, tent, church or castle, in a crop field, on a bridge, in the river, at sea, on a sea rock or a ship) get +25% dodge for their whole team. Doesn\'t stack.'],
    ['forage', 'Forage', 'Before it attacks, if it has lost any health, it always runs off to find a mushroom or some wood first and heals back to full health. With full health it just attacks.'],
    ['revival', 'Revival', 'Comes back from the dead with full health on the 3rd new round after being knocked out (a round is your turn plus the enemy turn; up to 3 times a battle), a little more light blue and glowing each time. Each revival gives it +20% Dodging (it stacks).'],
    ['mysticshell', 'Poisonous Mystic Shell', '0.001% chance to throw its poisonous mystic shell instead of attacking: it always hits and does 1-100 damage at random, through armor and blocking. A boss Shell Warrior throws it far more often (4% per x of its boost, up to 35%). The shell stays on the ground.']
];
const TRAIT_TEXT = new Map([...TRAIT_ATTRS, ...TRAIT_ABILS].map(([k, n, d]) => [k, [n, d] as const]));
// tap an attribute or ability in a unit's info: what it does shows just under it; a tap anywhere else (or on it
// again) takes it away
let tipOf: Element | null = null, tipEl: HTMLElement | null = null;
const dropTip = () => { tipEl?.remove(); tipEl = null; tipOf = null; };
if (typeof document !== 'undefined') document.addEventListener('click', (e) => {
  const t = (e.target as HTMLElement | null)?.closest?.('[data-tr]');
  if (!t || t === tipOf) { dropTip(); return; }
  const info = TRAIT_TEXT.get((t as HTMLElement).dataset.tr!); dropTip(); if (!info) return;
  tipOf = t; tipEl = document.createElement('div'); tipEl.className = 'trait-tip'; tipEl.innerHTML = `<b>${info[0]}</b> ${info[1]}`;
  document.body.append(tipEl);
  const r = t.getBoundingClientRect(), w = Math.min(280, window.innerWidth - 16);
  tipEl.style.width = w + 'px'; tipEl.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
  const h = tipEl.offsetHeight; tipEl.style.top = (r.bottom + 6 + h > window.innerHeight - 8 ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
}, true);
// (and when the info it belongs to is gone)
if (typeof window !== 'undefined') setInterval(() => { if (tipOf && !tipOf.isConnected) dropTip(); }, 400);
export function unitAttrs(u: UnitDef, known?: Set<string>) {
  const q = '<span class="ua unk"><span class="ua-q">?</span><b>???</b></span>';
  const chip = (ic: keyof typeof ICONS, v: string, title: string) => known && !known.has(ic) ? q : `<span class="ua ic-${ic}" data-tr="${ic}" title="${title}">${ICONS[ic]}<b>${v}</b></span>`;
  const attrs = [
    chip('miss', `${u.miss}%`, 'Miss'), chip('critical', `${u.crit}%`, 'Critical'), chip('lethality', `${u.leth}%`, 'Lethality'),
    chip('armor', `${u.armor}%`, 'Armor'), chip('blocking', `${u.block}%`, 'Blocking'), chip('dodging', `${u.dodge}%`, 'Dodging'),
  ].join('');
  const abil = u.abilities.map((a) => known && !known.has(a) ? q : `<span class="ua ab ic-${a}" data-tr="${a}">${ICONS[a]}<b>${ABILITY_NAME[a]}</b></span>`).join('');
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
