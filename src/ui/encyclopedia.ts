// Bag → Team → Encyclopedia: the enemies you've met. "Enemies" lists every enemy kind (a head picture, how many of
// your units it knocked out and how many fights its team won); kinds you haven't fought yet are a "?".
// "Top 15" lists the strongest single enemies you've met by their unit level, bosses included. Picking one shows
// it in 3D (drag to spin it).
import type { Inventory, EncyTop } from '../inventory';
import { TOP_N } from '../inventory';
import { UNITS, UNIT_BY_ID, UnitDef } from '../units';
import { encodeSkin } from '../skin';
import { thumbs } from '../thumbs';
import { LEVELS, areaName } from '../rpgmap';
import { teamPower } from '../teamSim';
import { nameUnits } from '../unitNames';
import { ICONS } from './icons';
import { loadWon } from './rpg';

/** Every unit kind that shows up as an enemy somewhere on the map, in unit order. */
export const ENEMY_KINDS: UnitDef[] = (() => { const s = new Set(LEVELS.flatMap((l) => l.enemies.map(([t]) => t))); return UNITS.filter((u) => s.has(u.id)); })();

/** Kinds you've fought (or whose levels you've beaten). */
export function discovered(inv: Inventory) {
  const won = new Set(loadWon()), d = new Set(Object.keys(inv.ency.types));
  for (const l of LEVELS) if (won.has(l.id)) for (const [t] of l.enemies) d.add(t);
  return d;
}

const head = (u: UnitDef) => thumbs.skin(encodeSkin(u.make()), u.acc, 128, true);
export const skinOf = (u: UnitDef) => encodeSkin(u.make());
export const kw = (kills: number, wins: number) => `<span class="ency-kw"><span title="Your units knocked out">${ICONS.skull}${kills}</span><span title="Fights won against you">${ICONS.star}${wins}</span></span>`;

/** Fills the Top 15 from levels you beat before the Encyclopedia existed (once; a bit at a time). */
let seeding: Promise<void> | null = null;
export function seedTop(inv: Inventory): Promise<void> {
  if (inv.ency.seeded) return Promise.resolve();
  if (seeding) return seeding;
  const won = new Set(loadWon());
  type C = { key: string; type: string; k: number; boss: number; lv: number; nick: string };
  const byType = new Map<string, C[]>();
  for (const l of LEVELS) {
    if (!won.has(l.id)) continue;
    const nicks = nameUnits(l.enemies.map(([t], i) => ({ type: t, seed: l.id * 5 + i * 3 })));
    l.enemies.forEach(([t, k, b], i) => { const c = { key: `${l.id}:${i}`, type: t, k, boss: b, lv: l.id, nick: nicks[i] }; (byType.get(t) ?? byType.set(t, []).get(t)!).push(c); });
  }
  // the same kind only gets stronger with more health scale and a bigger boss boost, so only its strongest few can make it
  const cands = [...byType.values()].flatMap((list) => list.sort((a, b) => b.k * b.boss - a.k * a.boss).slice(0, TOP_N));
  seeding = new Promise((done) => {
    let i = 0;
    const next = () => {
      const end = performance.now() + 12;
      while (i < cands.length && performance.now() < end) { const c = cands[i++]; inv.ency.top.push({ ...c, lvl: teamPower([[c.type, c.k, c.boss]]), kills: 0, wins: 0 }); }
      if (i < cands.length) { setTimeout(next, 0); return; }
      const seen = new Set<string>();
      inv.ency.top = inv.ency.top.sort((a, b) => b.lvl - a.lvl).filter((x) => (seen.has(x.key) ? false : (seen.add(x.key), true))).slice(0, TOP_N);
      inv.ency.seeded = 1; inv.save(); seeding = null; done();
    };
    setTimeout(next, 0);
  });
  return seeding;
}

export interface EncyCard { key: string; img?: () => string; html?: string; name: string; badge: string; rarity?: UnitDef['rarity']; select(): void; }
export interface EncyView {
  show3d(u: UnitDef): void; mystery(): void;
  detail(name: string, rarity: UnitDef['rarity'] | undefined, status: string, extra?: string): void;
}

export function enemyCards(inv: Inventory, v: EncyView): EncyCard[] {
  const found = discovered(inv);
  return ENEMY_KINDS.map((u) => {
    if (!found.has(u.id)) return { key: 'e:' + u.id, html: '<div class="ency-q">?</div>', name: '???', badge: '', select: () => { v.mystery(); v.detail('???', undefined, 'Not discovered yet', '<p class="ency-note">Fight it in a level to add it here.</p>'); } };
    const st = inv.ency.types[u.id] ?? { kills: 0, wins: 0 };
    const where = LEVELS.filter((l) => l.enemies.some(([t]) => t === u.id)).length;
    return { key: 'e:' + u.id, img: () => head(u), name: u.name, rarity: u.rarity, badge: kw(st.kills, st.wins), select: () => {
      v.show3d(u);
      v.detail(u.name, u.rarity, kw(st.kills, st.wins), `<p class="ency-note"><b>${st.kills}</b> of your units knocked out · won <b>${st.wins}</b> fight${st.wins === 1 ? '' : 's'} against you<br>Found in ${where} level${where === 1 ? '' : 's'}</p>`);
    } };
  });
}

export function topCards(inv: Inventory, v: EncyView): EncyCard[] {
  const list = [...inv.ency.top].sort((a, b) => b.lvl - a.lvl);
  return Array.from({ length: TOP_N }, (_, i) => {
    const t: EncyTop | undefined = list[i], u = t && UNIT_BY_ID.get(t.type);
    if (!t || !u) return { key: 't:' + i, html: `<div class="ency-q">?</div><span class="ency-rank">#${i + 1}</span>`, name: '???', badge: '', select: () => { v.mystery(); v.detail(`#${i + 1} ???`, undefined, 'Not met yet', '<p class="ency-note">Meet stronger enemies in levels to fill this spot.</p>'); } };
    const l = LEVELS.find((x) => x.id === t.lv);
    return { key: 't:' + i, html: `<img alt="" src="${head(u)}"><span class="ency-rank">#${i + 1}</span>`, name: `${u.name} ${t.nick}`, rarity: u.rarity, badge: `Unit Lv ${t.lvl}`, select: () => {
      v.show3d(u);
      v.detail(`#${i + 1} ${u.name} ${t.nick}`, u.rarity, `Unit Level <b>${t.lvl}</b>${t.boss > 1 ? ` · <span class="ency-boss">${ICONS.skull} BOSS x${+t.boss.toFixed(2)}</span>` : ''}`,
        `<p class="ency-note">${kw(t.kills, t.wins)}<br><b>${t.kills}</b> of your units knocked out · won <b>${t.wins}</b> fight${t.wins === 1 ? '' : 's'} against you<br>Level ${t.lv}${l ? ` · ${areaName(l)}` : ''}</p>`);
    } };
  });
}
