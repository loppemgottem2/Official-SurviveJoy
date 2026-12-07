import type { UnitDef } from '../units';
import { ICONS } from './icons';

const ABILITY_NAME = { lifesteal: 'Lifesteal', rally: 'Rally', weaken: 'Weaken', blessed: 'Blessed', piercing: 'Piercing', splash: 'Splash' } as const;
const STYLE_NAME = { punch: 'Punch', slash: 'Slash', stab: 'Stab', claw: 'Claw', bite: 'Bite', bone: 'Bone', arrow: 'Arrow (ranged)', bolt: 'Bolt (ranged)', magic: 'Magic (ranged)', holy: 'Holy (ranged)' } as const;

/** Every attribute and ability of a unit as small icon chips (same icons as Bag → Team → Info). */
export function unitAttrs(u: UnitDef) {
  const chip = (ic: keyof typeof ICONS, v: string, title: string) => `<span class="ua ic-${ic}" title="${title}">${ICONS[ic]}<b>${v}</b></span>`;
  const attrs = [
    chip('miss', `${u.miss}%`, 'Miss'), chip('critical', `${u.crit}%`, 'Critical'), chip('lethality', `${u.leth}%`, 'Lethality'),
    chip('armor', `${u.armor}%`, 'Armor'), chip('blocking', `${u.block}%`, 'Blocking'),
  ].join('');
  const abil = u.abilities.map((a) => `<span class="ua ab ic-${a}">${ICONS[a]}<b>${ABILITY_NAME[a]}</b></span>`).join('');
  return `<div class="unit-attrs">${attrs}</div><div class="unit-attrs">${abil}<span class="ua st">${ICONS.sword}<b>${STYLE_NAME[u.style]}</b></span></div>`;
}
