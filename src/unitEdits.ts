// Admin panel → "Edit my units' health and damage": once it's on, each kind of unit you own can be given any health
// and damage (Bag → Essentials → Team, under the unit). The numbers are kept on this device and used in your battles
// while the option stays on.
import type { UnitDef } from './units';

const ON = 'sj.unitEdit', KEY = 'sj.unitStats';
type Edit = { hp?: number; atk?: number };
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } };
export const unitEditOn = () => get(ON) === '1';
export const setUnitEditOn = (v: boolean) => set(ON, v ? '1' : '0');
const keyOf = (u: UnitDef) => u.id + (u.shiny ? ':shiny' : '');
function all(): Record<string, Edit> { try { const o = JSON.parse(get(KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } }
export const editOf = (u: UnitDef): Edit => all()[keyOf(u)] ?? {};
/** set (or with undefined, put back) this kind's health and damage */
export function setEdit(u: UnitDef, e: Edit | undefined) {
  const a = all(), k = keyOf(u);
  if (!e || (e.hp === undefined && e.atk === undefined)) delete a[k]; else a[k] = e;
  set(KEY, JSON.stringify(a));
}
/** the unit with your own health and damage (only while the option is on) */
export function withEdits(u: UnitDef): UnitDef {
  if (!unitEditOn()) return u;
  const e = all()[keyOf(u)]; if (!e) return u;
  return { ...u, hp: e.hp ?? u.hp, atk: e.atk ?? u.atk };
}
