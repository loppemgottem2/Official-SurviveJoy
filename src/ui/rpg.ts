// RPG mode: a 2D pixel map of levels (see rpgmap.ts; you only see the level dots next to ones you've beaten)
// and turn-based battles between your team and the enemy's team.
import { Inventory } from '../inventory';
import { UNIT_BY_ID, UnitDef, Ability, defOf, defOf as unitOfSpec } from '../units';
import { encodeSkin } from '../skin';
import { teamPowerAsync, teamPower, SimTeam } from '../teamSim';
import { nameUnits, enemyName } from '../unitNames';
import { bossPrizes, extraPrize, Prize, NEMESIS_PRIZE, NEMESIS_ITEMS } from '../prizes';
import { VARIANT_ACCS, VARIANT_BOSS_CHANCE, AccVariant } from '../items';
import { prizeReveal, prizeCard } from './store';
import { thumbs } from '../thumbs';
import type { Audio, SfxName } from '../audio';
import { ICONS } from './icons';
import { unitAttrs, ABILITY_NAME, knownTraits, LD_SEEN } from './unitStats';
import * as THREE from 'three';
import { BattleStage, Unit3D, HitKind } from '../battle3d';
import { drawPortalPixels } from '../portalArt';
import { type Foe, SECRET_LEVELS, MAP_TREES, MW, MH, LEVELS, levelById, editAll, churchZone, areaName, cropOf, SECRET1, SECRET2, secretLevel, rollSecret1, ROADS, Level, node, visible, drawMap, upgradeWon, renumberWon, v4Won, v5Won, v6Won, drawDots, ghostRoad, buffOf, foeBuff, bossStats, bossAbilities, shellChance, CHAMP, levelSize, RALLY, LAST_DEFENSE, FLURRY_HITS, BONE_CHANCE, BONES_PER_HIT, REVIVE_ROUNDS, MAX_REVIVES } from '../rpgmap';
import { el, $, modal } from './hud';
import { openLevelEditor, EditorLook } from './levelEditor';
import { withEdits } from '../unitEdits';
import { onCustomLevels, CUSTOM_BASE } from '../customLevels';
import { seeAll } from '../seeAll';
import { openOnline, onlineBack, onlineClosed, TROPHY } from './online';

export interface RpgCtx { inv: Inventory; audio: Audio; onClose(): void; /** opens Bag → Team on top */ openTeam(): void; /** opens the Shop on top */ openShop(): void; }

const KEY = 'sj.rpg';
// map progress (with a backup copy, like the rest of your save)
export function loadWon(): number[] {
  for (const k of [KEY, KEY + '.bak']) {
    try {
      const d = JSON.parse(localStorage.getItem(k) || 'null');
      if (d && Array.isArray(d.won)) {
        if (d.v === 6) return d.won;
        if (d.v === 5) { const won = v6Won(d.won); saveWon(won); return won; } // saved before the tents, barns and new boss levels: same spots, new numbers
        if (d.v === 4) { const won = v6Won(v5Won(d.won)); saveWon(won); return won; } // saved before the newest levels: same spots, new numbers
        if (d.v === 3) { const won = v6Won(v5Won(v4Won(d.won))); saveWon(won); return won; } // saved before the levels in the gaps: same spots, new numbers
        if (d.v === 2) { const won = v6Won(v5Won(v4Won(renumberWon(d.won)))); saveWon(won); return won; } // numbered before the portal trail: same spots, new numbers
        const won = v6Won(v5Won(v4Won(renumberWon(upgradeWon(d.won))))); saveWon(won); return won; // saved with the old 30-level map: same spots, new numbers
      }
    } catch { /* try the backup */ }
  }
  return [];
}
/** the secret levels you've beaten (1: behind the portal, 2: the Portal Nemesis) */
const SECRET_KEY = 'sj.secret';
function loadSecret(): number[] { try { const v = JSON.parse(localStorage.getItem(SECRET_KEY) || '[]'); return Array.isArray(v) ? v.filter((x) => x === 1 || x === 2) : []; } catch { return []; } }
function saveSecret(n: number) { const v = loadSecret(); if (!v.includes(n)) v.push(n); try { localStorage.setItem(SECRET_KEY, JSON.stringify(v)); } catch { /* storage unavailable */ } }
/** beaten for real (not just shown as beaten by Reveal everything) */
const beatenReal = (l: Level) => (l.secret ? loadSecret().includes(l.secret) : loadWon().includes(l.id));
const beaten = (l: Level) => seeAll() || (l.secret ? loadSecret().includes(l.secret) : loadWon().includes(l.id));
/** Admin "Reveal everything": the map shows as if every level were beaten (your real progress is untouched, and
 *  comes back as soon as it's switched off); fights there give no coins, gems, XP or items. */
/** the last level you fought (left, lost or won), for the map's eye view */
const LAST_KEY = 'sj.lastFought';
const saveLast = (id: number, how: 'Left' | 'Won' | 'Lost') => { try { localStorage.setItem(LAST_KEY, JSON.stringify({ id, how })); } catch { /* fine */ } };
const loadLast = (): { id: number; how: string } | null => { try { const v = JSON.parse(localStorage.getItem(LAST_KEY) ?? 'null'); return v && typeof v.id === 'number' ? v : null; } catch { return null; } };
const mapWon = () => (seeAll() ? LEVELS.map((l) => l.id) : loadWon());
/** Champions (stars 1-3): [armor, damage] added */
const CHAMP_STAR = '<svg class="champ-star" viewBox="0 0 9 9" shape-rendering="crispEdges"><path fill="currentColor" d="M4 0h1v2h1v1h3v1H8v1H7v1h1v3H7V8H6V7H3v1H2v1H1V6h1V5H1V4H0V3h3V2h1z"/></svg>';
const lvTitle = (l: Level) => (l.secret === 1 ? 'Secret Level' : l.secret === 2 ? 'Secret Boss Level' : l.added ? 'Custom Level' : `Level ${l.id}`);
/** Levels that a win just opened on the map: they show light blue the next time you see the map (until you open
 *  a level or go to another screen), so you can tell which ones are new. */
let freshLevels = new Set<number>();
const newlyOpen = (won: number[], id: number) => { const before = visible(won), after = visible([...won, id]); return new Set([...after].filter((x) => x > 0 && !before.has(x))); };
function saveWon(won: number[]) { try { const j = JSON.stringify({ v: 6, won }); localStorage.setItem(KEY, j); localStorage.setItem(KEY + '.bak', j); } catch { /* storage unavailable */ } }

// ---------------- battle shop ----------------
type Guard = 'dodge' | 'crit' | 'boss';
/** What the battle shop sells: protection for one of your units until your next turn. Each can be bought twice a battle. */
const GUARDS: { id: Guard; name: string; price: number; color: string; desc: string }[] = [
  { id: 'dodge', name: 'Non-boss Guard', price: 1500, color: '#8fd8ff', desc: 'One unit dodges every hit from non-boss enemies (critical hits too) for one turn.' },
  { id: 'crit', name: 'Boss Guard', price: 2500, color: '#4f8fff', desc: 'One unit stops every boss hit for one turn, except boss critical hits. Non-boss enemies still hurt it.' },
  { id: 'boss', name: 'Boss Guard+', price: 5000, color: '#1c3fc4', desc: 'One unit dodges every attack, from bosses and everyone else, for one turn.' },
];
const GUARD_USES = 2;
/** The map's background jobs (see warmThumbs): what's left to do, when the finger was last on the screen, and whether it's running. */
const warm = { jobs: [] as (() => unknown)[], quietAt: 0, running: false };
/** Crazy Goblin: chance per battle that one enemy goblin goes crazy, and the health it gains */
const CRAZY_CHANCE = 0.1, CRAZY_HP = 300;
/** what a Crazy Goblin drops when it's knocked out */
const CRAZY_COINS = 100, CRAZY_GEMS = 10;
/** coins an enemy at a higher level drops (level 20: 14 coins) */
const levelCoins = (level: number) => Math.max(1, Math.round(level * 0.7));
/** what a multiplied enemy drops: more the bigger its multiplier (both health and damage: the most) */
const dropText = (d: { coins: number; gems: number; xp: number }) => [`${d.coins} coins`, d.gems && `${d.gems} gem${d.gems === 1 ? '' : 's'}`, d.xp && `${d.xp} XP`].filter(Boolean).join(', ');
const levelDrop = (r: LevelRoll) => { const k = r.stat === 'both' ? 1.5 : 1; return { coins: Math.round(levelCoins(r.level) * k), gems: Math.floor((r.level * k) / 8), xp: Math.round(r.level * k) }; };

// ---------------- the overlay ----------------
let open: HTMLElement | null = null;
let stopBattle: (() => void) | null = null;
/** true while a battle is being fought (not won or lost yet): leaving then costs LEAVE_COST coins */
let fighting: (() => boolean) | null = null;
/** an Online RPG fight about to start (picked up by startBattle), and how to give up the one being fought */
let pendingOnline: OnlineFight | null = null, onlineQuit: (() => void) | null = null;
/** an Online RPG fight is on screen (its X never goes to the map: the match screen comes back when it ends) */
let onlineFight = false;
/** a PvP fight: every unit at its normal size (x1), like a player's team */
let plainSizes = false, onlineLeaves = false;
/** opens the Online RPG page (set while the RPG screen is open) */
let goOnline: (() => void) | null = null;
/** Online RPG: every level on the map (not the secret ones) beaten */
export const onlineUnlocked = () => seeAll() || (() => { const w = new Set(loadWon()); return LEVELS.every((l) => l.secret || l.id <= 0 || w.has(l.id)); })();
/** true while a fight is going on (an Online RPG invite is turned down then) */
export const rpgFighting = () => !!fighting?.();
/** shows the Online RPG page (the RPG screen must be open) */
export function showOnlinePage() { goOnline?.(); }
export interface OnlineFight { title: string; home?: boolean; onEnd(win: boolean): void; onKo?(mineLeft: number, foesLeft: number): void;
  /** the left team, if it isn't yours (an offline bot's team fighting the enemies you built) */ team?: FoeSpec[];
  /** you only watch: both sides are played by the computer */ watch?: boolean;
  /** leaving the fight (instead of losing the round) */ onQuit?(): void;
  /** PvP: the other team is a player's (every unit x1 size, no rarity info) */ plain?: boolean; }
/** an enemy in an Online RPG fight: a unit kind (s: its Shiny version), boss boost, level multiplier, added effects */
export interface FoeSpec { t: string; s?: boolean; boss?: number; lvx?: number; add?: string[]; /** the level multiplier's stat */ st?: 'both' | 'hp' | 'atk'; /** Battle Experienced stars (0-3) */ stars?: number; /** Last Defense (the whole team) */ ld?: boolean }
const LEAVE_COST = 50;
/** what leaving the fight being fought costs: 50, or more when it has a special enemy (the highest counts): a
 *  Crazy Goblin 150 (Battle Experienced enemies: just the usual 50) */
let leaveCost = LEAVE_COST;
/** set while a fight with a Crazy Goblin goes on: closing the game then costs 150 coins (taken the next time it opens) */
const QUIT_KEY = 'sj.quitFight';
const setQuit = (n: number | null) => { try { if (n === null) localStorage.removeItem(QUIT_KEY); else localStorage.setItem(QUIT_KEY, String(n)); } catch { /* fine */ } };
/** The game was closed in the middle of a fight last time: take the coins leaving would have cost. Returns them (0: none). */
export function chargeQuitFight(inv: Inventory) {
  let n = 0; try { n = Math.max(0, Math.round(Number(localStorage.getItem(QUIT_KEY)) || 0)); } catch { /* fine */ }
  setQuit(null); if (n > 0) inv.lose(n); return n;
}

/** The Level Editor (owner and admins): every level shows on the map; tapping one edits it, tapping an empty spot makes a new one. */
export function setLevelEdit(on: boolean) { editAll.on = on; refreshMap?.(); }
export function redrawMap() { refreshMap?.(); }
let refreshMap: (() => void) | null = null;
export function openRpg(ctx: RpgCtx) {
  if (open) return;
  const ov = el('div', 'rpg');
  open = ov; document.body.classList.add('rpg-on');
  document.getElementById('ui')!.append(ov);
  // your coins and gems, next to the X on the map and in battles
  const money = el('div', 'store-coins rpg-money');
  // on the map it's small, see-through and in the corner, with your player level next to it
  const showMoney = () => { money.innerHTML = `${money.classList.contains('onmap') ? `<span class="rpg-plv">Lv ${ctx.inv.level}</span>` : ''}<span class="mini-coin"></span><b class="fitn">${ctx.inv.coins.toLocaleString()}</b> &nbsp;<span class="mini-gem"></span><b class="fitn">${ctx.inv.gems.toLocaleString()}</b>`; requestAnimationFrame(fitMoney); };
  // in battle the box keeps the same size however many digits you have: the numbers shrink to fit instead
  const fitMoney = () => {
    const ns = [...money.querySelectorAll<HTMLElement>('.fitn')]; ns.forEach((n) => { n.style.fontSize = ''; });
    if (money.classList.contains('onmap') || !money.isConnected) return;
    const cs = getComputedStyle(money), room = money.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), r = document.createRange();
    for (let i = 0; i < 6; i++) {
      r.selectNodeContents(money); const over = r.getBoundingClientRect().width - room; if (over <= 0.5) break;
      const w = ns.reduce((a, n) => a + n.getBoundingClientRect().width, 0); if (!w) break;
      const k = Math.max(0.3, (w - over - 1) / w); ns.forEach((n) => { n.style.fontSize = `${parseFloat(getComputedStyle(n).fontSize) * k}px`; });
    }
  };
  const prevChange = ctx.inv.onChange;
  ctx.inv.onChange = () => { prevChange?.(); showMoney(); };
  const close = () => { onlineClosed(); goOnline = null; refreshMap = null; editAll.on = false; editAll.peek = false; onCustomLevels(() => {}); stopBattle?.(); ctx.inv.onChange = prevChange; ctx.audio.setTrack('lobby'); ov.remove(); open = null; document.body.classList.remove('rpg-on'); window.removeEventListener('resize', fit); ctx.onClose(); };
  let fit = () => {};
  let lastLevel = 0, lastLvl: Level | undefined; // (the level being fought, for Retry)
  // the map is drawn again when the shared Level Editor levels change, or the editor is turned on or off
  refreshMap = () => { if (ov.querySelector('.rpg-map') && !ov.querySelector('.rpg-sheet-back')) showMap(); };
  onCustomLevels(() => refreshMap?.());
  showMap();
  goOnline = () => showOnline();

  // ---- Online RPG (see online.ts): its pages, and fights against another player's team or a player's enemies ----
  function showOnline() {
    openOnline({
      inv: ctx.inv, audio: ctx.audio, overlay: ov,
      page: (cls) => { ctx.audio.setTrack('map'); return shell('rpg-online ' + cls); }, // (no battle music left playing on the match screens)
      map: () => showMap(),
      team: () => myTeam(),
      arenas: () => LEVELS.filter((x) => x.id > 0 && !x.secret && !x.added && !x.inside),
      fight: (arena, specs, o) => {
        const list: Foe[] = specs.map((x) => [x.t, 1, x.boss ?? 1]);
        const buff = Math.max(0, ...list.map(foeBuff));
        const foes = specs.map((x) => {
          const b = x.boss ?? 1, f = fighter(defOf({ type: x.t, shiny: x.s })!, 1, 'foe', b, b > 1 ? 0 : buff);
          if (x.lvx && x.lvx !== 1) levelUp(f, { d: x.lvx > 1 ? 1 : -1, level: x.lvx, mult: x.lvx, stat: x.st ?? 'both', fixed: true });
          if (x.add?.length) f.u = { ...f.u, abilities: [...new Set([...f.u.abilities, ...(x.add as Ability[])])] };
          if (x.ld) f.u = { ...f.u, abilities: [...new Set([...f.u.abilities, 'lastdefense' as Ability])] }; // Last Defense, set by the builder
          if (o.home) { f.max += 5; f.hp += 5; f.base.max += 5; } // Enemy Builder: home ground (every enemy lives around this place)
          if (x.stars && x.stars > 0) { const n = Math.min(3, Math.round(x.stars)), [arm, dmg] = CHAMP[n - 1]; f.stars = n; f.u = { ...f.u, armor: Math.min(95, f.u.armor + arm), dodge: f.u.dodge + 15 * n }; f.atk += dmg; f.base.atk += dmg; } // Battle Experienced, set by the builder
          return f;
        });
        const names = nameUnits(specs.map((x, i) => ({ type: x.t, seed: i * 5 + 1 })));
        const l = { ...arena, enemies: list, custom: true, online: true, names, secret: undefined, kind: undefined, bosses: list.some((f) => f[2] > 1) ? 1 : 0, lvx: undefined, lvs: undefined, fx: undefined, place: undefined } as Level;
        pendingOnline = o; battle(l, foes);
      },
    });
  }

  function shell(cls: string) {
    stopBattle?.();
    window.removeEventListener('resize', fit); fit = () => {}; // the old page's resize handler would keep that whole page in memory
    ov.innerHTML = '';
    const x = el('button', 'hb rpg-x', ICONS.close);
    // in a battle the X goes back to the map; on the map it leaves
    x.onclick = () => {
      ctx.audio.play('close');
      if (cls === 'rpg-map') { close(); return; }
      if (cls.startsWith('rpg-online') && onlineBack()) return; // (in a match: asks first)
      if (!fighting?.()) { if (onlineQuit) { onlineQuit(); return; } if (onlineFight) return; showMap(lastLevel); return; } // (an online fight that just ended: its result shows in a moment)
      if (onlineQuit) { // an Online RPG fight: leaving gives up this round (no coins lost)
        const q = onlineQuit, { body, close: shut, card } = modal('GIVE UP?', undefined, 'small leave-ask');
        (card.parentElement as HTMLElement).style.zIndex = '80';
        body.innerHTML = onlineLeaves ? '<p class="leave-q">Leave the match?<br>You get nothing for it.</p>' : '<p class="leave-q">Leave this fight?<br>You lose this round.</p>';
        const row = el('div', 'leave-row'), stay = el('button', 'hb pill-btn leave-stay', 'Stay'), go = el('button', 'hb pill-btn leave-go', onlineLeaves ? 'Leave' : 'Give up');
        stay.onclick = () => { ctx.audio.play('click'); shut(); }; go.onclick = () => { shut(); ctx.audio.play('error'); q(); };
        row.append(stay, go); body.append(row); return;
      }
      // leaving in the middle of a fight costs coins: ask first
      const { body, close: shut, card } = modal('LEAVE?', undefined, 'small leave-ask');
      (card.parentElement as HTMLElement).style.zIndex = '80'; // above the battle
      body.innerHTML = `<p class="leave-q">Do you wanna leave or retry?<br>You’ll lose <b>${leaveCost}</b> coins either way.</p>`;
      const row = el('div', 'leave-row');
      const stay = el('button', 'hb pill-btn leave-stay', 'Stay'), again = el('button', 'hb pill-btn leave-retry', 'Retry'), go = el('button', 'hb pill-btn leave-go', 'Leave');
      stay.onclick = () => { ctx.audio.play('click'); shut(); };
      go.onclick = () => { shut(); if (!fighting?.()) { showMap(lastLevel); return; } ctx.inv.lose(leaveCost); setQuit(null); ctx.audio.play('error'); showMap(lastLevel); };
      again.onclick = () => {
        shut(); const l = lastLvl;
        if (fighting?.()) { ctx.inv.lose(leaveCost); setQuit(null); }
        if (!l || !myTeam().length) { showMap(lastLevel); return; }
        ctx.audio.play('join'); battle(l);
      };
      row.append(stay, again, go); body.append(row);
    };
    const page = el('div', 'rpg-page ' + cls);
    money.classList.toggle('onmap', cls === 'rpg-map'); showMoney(); ov.append(page, money, x);
    if (cls !== 'rpg-map') ov.classList.remove('rpg-clean');
    return page;
  }

  // ---- map ----
  /** A unit's picture for the level popup (cached: the same kind is only ever drawn once). */
  // 160px: the popup shows them at most 72px wide, and it's the size the Bag already draws (same cached pictures),
  // drawn without resizing the picture renderer (resizing it is slow)
  function unitThumb(u: UnitDef) { return thumbs.skin(encodeSkin(u.make()), u.acc); }
  /** your team's pictures are drawn while the map sits idle, so tapping a level opens its popup at once */
  function warmTeamPics() {
    const list = myTeam().map((x) => UNIT_BY_ID.get(x.id)).filter((u): u is UnitDef => !!u);
    const idle = (f: () => void) => ('requestIdleCallback' in window ? (window as unknown as { requestIdleCallback: (f: () => void, o: { timeout: number }) => void }).requestIdleCallback(f, { timeout: 1500 }) : setTimeout(f, 200));
    const next = (i: number) => { if (i < list.length) idle(() => { void thumbs.skinAsync(encodeSkin(list[i].make()), list[i].acc).then(() => next(i + 1)); }); };
    next(0);
  }
  /** Gets the level popup's slow parts ready in the background while the map is open, so tapping a level shows it
   *  straight away: every kind of unit's picture, each kind's Unit Level, and your team's Team Level (both are
   *  battle simulations, saved once worked out). Only while the finger is off the screen (never while scrolling the
   *  map) and no popup or battle is open, one job at a time with a pause in between. */
  function warmThumbs() {
    const kinds = [...UNIT_BY_ID.values()].filter((u) => !u.shiny), team = myTeam();
    warm.jobs = [
      ...(team.length ? [() => teamPowerAsync(team.map((u) => [u.id, 1, 1]))] : []),
      ...kinds.map((u) => () => { unitThumb(u); }),
      ...team.map((u) => () => { unitThumb(u); return teamPowerAsync([[u.id, 1, 1]]); }),
      ...kinds.map((u) => () => teamPowerAsync([[u.id, 1, 1]])),
    ];
    warm.quietAt = performance.now() + 1500;
    if (warm.running) return; warm.running = true;
    const touched = () => { warm.quietAt = Math.max(warm.quietAt, performance.now() + 1200); };
    window.addEventListener('pointerdown', touched, { passive: true, capture: true });
    window.addEventListener('pointermove', touched, { passive: true, capture: true });
    const step = () => {
      if (!warm.jobs.length || !document.querySelector('.rpg-map')) {
        warm.running = false; window.removeEventListener('pointerdown', touched, true); window.removeEventListener('pointermove', touched, true); return;
      }
      const free = !document.querySelector('.rpg-sheet-back') && performance.now() > warm.quietAt;
      if (free) { void Promise.resolve(warm.jobs.shift()!()).then(() => setTimeout(step, 700)); return; } // (simulations run in the background)
      setTimeout(step, 400); // gaps so the phone idles between jobs
    };
    setTimeout(step, 400);
  }
  function showMap(focus = 0) {
    warmTeamPics();
    warmThumbs();
    ctx.audio.setTrack('map');
    const page = shell('rpg-map');
    const won = mapWon(), reveal = seeAll();
    const world = el('div', 'rpg-world');
    const cv = el('canvas'); drawMap(cv, won); world.append(cv);
    const vis = visible(won);
    // thin white lines show which levels lead to which (only between dots you can see); they stop at each dot's edge
    // (trails into a building or over one are see-through and blink)
    const lines = ROADS.filter(([a, b]) => vis.has(a) && vis.has(b)).map(([a, b]) => {
      const A = node(a), B = node(b), d = Math.hypot(B.x - A.x, B.y - A.y);
      const ra = (a === 0 ? 7.5 : 2.2) / d, rb = (b === 0 ? 7.5 : 2.2) / d; // each end stops at its own dot's edge (the portal is a bit bigger)
      if (ra + rb >= 1) return '';
      return { ghost: ghostRoad(a, b), seg: [A.x + (B.x - A.x) * ra, A.y + (B.y - A.y) * ra, B.x - (B.x - A.x) * rb, B.y - (B.y - A.y) * rb] };
    }).filter((x) => !!x) as { ghost: boolean; seg: number[] }[];
    // The trails and level numbers are drawn on screen-sized canvases over the map, redrawn (only what's on screen)
    // whenever the map moves or zooms. They used to be map-sized pictures that got re-made at every zoom, which was
    // slow and made them flicker off and on while zooming fast. The blinking ones have their own canvas that blinks
    // as a whole. (Under the dots: the trails; over them: the numbers.)
    const linesCv = el('canvas', 'rpg-links rpg-scv') as HTMLCanvasElement, linesGhostCv = el('canvas', 'rpg-links rpg-scv rpg-ghostc') as HTMLCanvasElement;
    const numsCv = el('canvas', 'rpg-lvnums rpg-scv') as HTMLCanvasElement, numsGhostCv = el('canvas', 'rpg-lvnums rpg-scv rpg-ghostc') as HTMLCanvasElement;
    const segs = lines.filter((x) => !x.ghost).map((x) => x.seg), ghostSegs = lines.filter((x) => x.ghost).map((x) => x.seg);
    const world2 = el('div', 'rpg-world'); // the dots and everything over them (the map picture stays under the trails)

    // levels the last win just opened are light blue (this time only: they're back to normal once you open a level
    // or come back to the map from another screen): the dot itself turns light blue (a boss level: light red)
    const fresh = new Set([...freshLevels].filter((id) => vis.has(id) && !won.includes(id))); freshLevels = new Set();
    const dots = el('canvas', 'rpg-dots') as HTMLCanvasElement; drawDots(dots, won, false, fresh); world2.append(dots);
    const ghosts = el('canvas', 'rpg-dots ghost') as HTMLCanvasElement; drawDots(ghosts, won, true, fresh); world2.append(ghosts);
    // the level you tapped glows with a white ring (under the numbers); it fades a second after you close the level
    const NS = 'http://www.w3.org/2000/svg';
    if (reveal) { // the secret levels show as grey dots (a single tap opens them)
      const sec = document.createElementNS(NS, 'svg'); sec.setAttribute('class', 'rpg-nums rpg-secretdots'); sec.setAttribute('viewBox', `0 0 ${MW} ${MH}`);
      sec.innerHTML = [SECRET1, SECRET2].map((id) => { const p = node(id); return `<circle cx="${p.x}" cy="${p.y}" r="1.9" fill="#1a1030"/><circle cx="${p.x}" cy="${p.y}" r="1.3" fill="#9a9aa4"/>`; }).join('');
      world2.append(sec);
    }
    const unfresh = () => { if (!fresh.size) return; fresh.clear(); drawDots(dots, won, false); drawDots(ghosts, won, true); };
    const marks = document.createElementNS(NS, 'svg'); marks.setAttribute('class', 'rpg-nums'); marks.setAttribute('viewBox', `0 0 ${MW} ${MH}`); world2.append(marks);
    // a tiny white level number in the middle of every dot you can see (smaller for longer numbers)
    // the dot is drawn centred on the level's point; digits stand on the baseline and are ~0.72em tall, so drop the baseline by half that
    type Num = { n: string; x: number; y: number; fs: number };
    const numOf = (id: number): Num => { const p = node(id), n = levelById(id)?.added ? '' : String(id), // Level Editor levels: no number (they're "Custom Level")
      fs = n.length === 1 ? 0.85 : n.length === 2 ? 0.72 : 0.56; return { n, x: p.x, y: p.y + fs * 0.36, fs }; };
    const numIds = [...vis].filter((id) => id > 0);
    const nums = numIds.filter((id) => !levelById(id).inside).map(numOf), ghostNums = numIds.filter((id) => levelById(id).inside).map(numOf);
    let markOff = 0;
    const markLevel = (id: number) => {
      clearTimeout(markOff); marks.innerHTML = '';
      const p = node(id), l = levelById(id), done = won.includes(id), boss = l.bosses > 0;
      const glow = l.kind === 'purple' ? (done ? '#d8a8ff' : '#a080ff') : l.kind === 'dark' ? (done ? '#a874f0' : '#5a40b0') : boss ? (done ? '#f0e070' : '#f07070') : done ? '#80e070' : '#80aef0';
      marks.setAttribute('class', 'rpg-nums rpg-marks' + (l.inside ? ' rpg-ghostl' : ''));
      marks.innerHTML = `<g class="rpg-mark" style="--glow:${glow}"><circle cx="${p.x}" cy="${p.y}" r="2.05" fill="${glow}" opacity=".32"/><circle cx="${p.x}" cy="${p.y}" r="2.7" fill="none" stroke="#fff" stroke-width=".38" opacity=".9"/></g>`;
      // stays while the level is open, then fades out one second after it's closed
      const sheetBack = ov.querySelector('.rpg-sheet-back');
      const watch = () => {
        if (!marks.isConnected) return;
        if (sheetBack?.isConnected) { markOff = window.setTimeout(watch, 200); return; }
        markOff = window.setTimeout(() => { const g = marks.firstElementChild as SVGElement | null; if (g) { g.classList.add('off'); markOff = window.setTimeout(() => { marks.innerHTML = ''; }, 400); } }, 1000);
      };
      watch();
    };
    // a small "i" next to each beaten boss level: tap it to see what you got there (coins, gems, XP and any boss items)
    // (they sit in their own layer over the map and are moved, never scaled, with it: the same size at any zoom)
    const pins = el('div', 'rpg-pins'), pinList: [HTMLElement, number, number][] = [];
    for (const l of LEVELS) {
      if (!l.bosses || !won.includes(l.id)) continue;
      const got = prizesGot(l);
      const b = el('button', 'rpg-prize-i', 'i');
      b.onpointerdown = (e) => e.stopPropagation();
      b.onclick = (e) => { e.stopPropagation(); ctx.audio.play('click'); showPrizes(l, got); };
      pins.append(b); pinList.push([b, l.x + 2.6, l.y - 2.6]);
    }
    // Online RPG: a bigger light grey dot with a trophy, next to the portal (no trail to it), glowing a little.
    // Locked until every level on the map is beaten. (The glow is a still shadow: nothing animates, nothing to redraw.)
    {
      const on = onlineUnlocked(), b = el('button', 'rpg-online-dot' + (on ? '' : ' locked'), TROPHY);
      b.setAttribute('aria-label', 'Online RPG');
      b.onpointerdown = (e) => e.stopPropagation();
      b.onclick = (e) => {
        e.stopPropagation(); ctx.audio.play(on ? 'open' : 'error');
        if (on) { showOnline(); return; }
        const back = el('div', 'rpg-sheet-back'), sh = el('div', 'rpg-sheet rpg-online-lock', `<h2>${TROPHY} ???</h2><p>Unlock it by: <b>???</b></p>`);
        const ok = el('button', 'hb pill-btn', 'OK'); ok.onclick = () => { ctx.audio.play('click'); back.remove(); };
        back.onclick = (ev) => { if (ev.target === back) back.remove(); };
        sh.append(ok); back.append(sh); ov.append(back);
      };
      // it floats just above the top of the tree nearest the portal (its bottom edge on the treetop)
      const p0 = node(0), tree = [...MAP_TREES].filter(([x, y]) => Math.hypot(x - p0.x, y - p0.y) > 8).sort((a, c) => Math.hypot(a[0] - p0.x, a[1] - p0.y) - Math.hypot(c[0] - p0.x, c[1] - p0.y))[0] ?? [p0.x + 12, p0.y + 1];
      pins.append(b); pinList.push([b, tree[0], tree[1]]);
    }
    // the portal: a pixel-art purple spiral, redrawn a few times a second so it spins in chunky pixels.
    // A bright core, two swirling arms shaded through a purple ramp, a lit rim and twinkling sparkles.
    const PW = 19, PH = 23;
    const portal = el('canvas', 'rpg-portal') as HTMLCanvasElement; portal.width = PW; portal.height = PH;
    portal.style.left = `${node(0).x}px`; portal.style.top = `${node(0).y}px`; world2.append(portal);
    const portalHi = el('canvas', 'rpg-portal hi') as HTMLCanvasElement; portalHi.width = PW; portalHi.height = PH;
    portalHi.style.left = portal.style.left; portalHi.style.top = portal.style.top; world2.append(portalHi);
    const pg = portal.getContext('2d')!, pgHi = portalHi.getContext('2d')!;
    let spin = 0, frame = 0, shown = false;
    const drawPortal = () => {
      if (portal.isConnected) shown = true; else if (shown) return; // stop once the map is closed
      drawPortalPixels(pg, PW, PH, spin, frame); pgHi.clearRect(0, 0, PW, PH); pgHi.drawImage(portal, 0, 0);
      spin += 0.45; frame++; setTimeout(drawPortal, 100);
    };
    drawPortal();
    page.append(world, linesCv, linesGhostCv, world2, numsCv, numsGhostCv, pins);
    // the eye button under the X: hides the trail lines, level numbers, the info buttons, your coins, gems and level
    // (just the map's picture and its dots), tap again to bring them back. Remembered.
    const eye = el('button', 'hb rpg-eye', '<svg viewBox="0 0 12 12" shape-rendering="crispEdges"><path fill="currentColor" d="M4 3h4v1H4zM2 4h2v1H2zM8 4h2v1H8zM1 5h1v2H1zM10 5h1v2h-1zM2 7h2v1H2zM8 7h2v1H8zM4 8h4v1H4zM5 5h2v2H5z"/></svg>');
    const clean = (on: boolean) => { ov.classList.toggle('rpg-clean', on); eye.classList.toggle('on', on); try { localStorage.setItem('sj.mapClean', on ? '1' : ''); } catch { /* fine */ } };
    eye.onclick = () => { ctx.audio.play('click'); clean(!ov.classList.contains('rpg-clean')); };
    try { clean(localStorage.getItem('sj.mapClean') === '1'); } catch { clean(false); }
    ov.append(eye);
    // the magnifying glass under the eye: type a level's number to open that level's info (and play it); only levels
    // you've unlocked or can see on the map can be found
    const find = el('button', 'hb rpg-find', '<svg viewBox="0 0 12 12" shape-rendering="crispEdges"><path fill="currentColor" d="M3 1h4v1H3zM2 2h1v1H2zM7 2h1v1H7zM1 3h1v4H1zM8 3h1v4H8zM2 7h1v1H2zM7 7h1v1H7zM3 8h4v1H3zM8 8h1v1H8zM9 9h1v1H9zM10 10h1v1h-1z"/></svg>');
    find.onclick = () => {
      ctx.audio.play('open');
      const back = el('div', 'rpg-sheet-back'), sh = el('div', 'rpg-sheet rpg-findbox', '<h3>Find a level</h3>');
      const form = el('form', 'rpg-findrow') as HTMLFormElement, inp = el('input', 'rpg-findin') as HTMLInputElement, go = el('button', 'hb pill-btn', 'Go');
      inp.type = 'number'; inp.inputMode = 'numeric'; inp.min = '1'; inp.placeholder = 'Level number';
      const msg = el('p', 'rpg-findmsg', editAll.on ? 'Type a level number to edit that level.' : 'Only levels you have unlocked or can see on the map.');
      form.append(inp, go);
      form.onsubmit = (e) => {
        e.preventDefault();
        const n = Math.round(Number(inp.value)), lv = n > 0 ? levelById(n) : undefined;
        if (editAll.on) { // Level Editor: the number opens that level for editing
          if (!lv || lv.secret) { ctx.audio.play('error'); msg.textContent = n > 0 ? `There's no Level ${n}.` : 'Type a level number.'; msg.classList.add('bad'); return; }
          back.remove(); ctx.audio.play('click'); markLevel(lv.id); openLevelEditor(ctx.audio, lv, undefined, editorLook); return;
        }
        if (!lv || lv.secret || lv.added && !vis.has(n)) { ctx.audio.play('error'); msg.textContent = n > 0 ? `There's no Level ${n}.` : 'Type a level number.'; msg.classList.add('bad'); return; }
        if (!vis.has(n) && !reveal) { ctx.audio.play('error'); msg.textContent = `You haven't unlocked or seen Level ${n} yet.`; msg.classList.add('bad'); return; }
        back.remove(); ctx.audio.play('click'); unfresh(); showLevel(lv); markLevel(lv.id);
      };
      const x = el('button', 'hb close rpg-sheet-x', ICONS.close); x.onclick = () => { ctx.audio.play('close'); back.remove(); };
      sh.append(form, msg, x); back.append(sh); back.onclick = (e) => { if (e.target === back) back.remove(); };
      back.onpointerdown = (e) => e.stopPropagation();
      ov.append(back); setTimeout(() => inp.focus(), 50);
    };
    find.onpointerdown = (e) => e.stopPropagation();
    ov.append(find);
    // the level you last left, lost or won, top left (eye on or off); tap it for that level's info
    {
      const last = loadLast(), ll = last && (secretLevel(last.id) ?? levelById(last.id));
      if (last && ll) {
        const lb = el('button', 'hb rpg-lastlv', `<small>${last.how}</small><b>${ll.secret ? ll.name : lvTitle(ll)}</b>`);
        lb.onpointerdown = (e) => e.stopPropagation();
        lb.onclick = (e) => { e.stopPropagation(); if (ll.secret) { openSecret(ll.id); return; } ctx.audio.play('click'); unfresh(); showLevel(ll); markLevel(ll.id); };
        ov.append(lb);
      }
    }
    if (editAll.on) {
      const bar = el('div', 'rpg-editbar', '<b>LEVEL EDITOR</b><span>Tap a level to edit it, or an empty spot for a new one</span>');
      const done = el('button', 'hb pill-btn', 'Done'); done.onclick = () => { ctx.audio.play('click'); setLevelEdit(false); };
      bar.append(done); ov.append(bar);
      // the glowing blue ?: rings round the levels you can see (have unlocked) in normal play, to find your way
      const mineBtn = el('button', 'hb rpg-mine' + (editAll.mine ? ' on' : ''), '?');
      mineBtn.onpointerdown = (e) => e.stopPropagation();
      mineBtn.onclick = (e) => { e.stopPropagation(); ctx.audio.play('click'); editAll.mine = !editAll.mine; mineBtn.classList.toggle('on', editAll.mine); redraw(); };
      ov.append(mineBtn);
    }
    const mineSet = editAll.on ? (() => { editAll.on = false; const v = visible(loadWon()); editAll.on = true; return v; })() : null; // (what you really have, not Reveal everything)

    // swipe to pan, pinch (or mouse wheel) to zoom; never past the map's edges.
    // Fully zoomed out shows the whole map. A quick tap on a dot opens that level.
    let s = 1, px = 0, py = 0, sMin = 1, sMax = 8, lastS = 0, sharpT = 0;
    for (const w of [world, world2]) { w.style.width = `${MW}px`; w.style.height = `${MH}px`; }
    // draw the trails and numbers that are on screen, at most once a frame, at the screen's own sharpness
    let drawQ = 0, cvW = 0, cvH = 0, dpr = 1;
    const drawOver = () => {
      drawQ = 0;
      const W = page.clientWidth, H = page.clientHeight; dpr = window.devicePixelRatio || 1;
      if (W !== cvW || H !== cvH || linesCv.width !== Math.round(W * dpr)) {
        cvW = W; cvH = H;
        for (const c of [linesCv, linesGhostCv, numsCv, numsGhostCv]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      }
      const x0 = -px / s - 3, y0 = -py / s - 3, x1 = (W - px) / s + 3, y1 = (H - py) / s + 3; // what part of the map is on screen
      const trails = (c: HTMLCanvasElement, list: number[][]) => {
        const g = c.getContext('2d')!; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
        g.setTransform(dpr, 0, 0, dpr, 0, 0); g.beginPath();
        for (const [ax, ay, bx, by] of list) {
          if (Math.max(ax, bx) < x0 || Math.min(ax, bx) > x1 || Math.max(ay, by) < y0 || Math.min(ay, by) > y1) continue;
          g.moveTo(px + ax * s, py + ay * s); g.lineTo(px + bx * s, py + by * s);
        }
        g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.5; g.stroke(); // 1.5px wide at any zoom
      };
      trails(linesCv, segs); trails(linesGhostCv, ghostSegs);
      const numbers = (c: HTMLCanvasElement, list: Num[]) => {
        const g = c.getContext('2d')!; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
        g.setTransform(dpr, 0, 0, dpr, 0, 0); g.textAlign = 'center'; g.fillStyle = '#fff'; g.strokeStyle = 'rgba(20,10,40,.55)'; g.lineJoin = 'round';
        let fsNow = -1;
        for (const t of list) {
          if (t.x < x0 || t.x > x1 || t.y < y0 || t.y > y1) continue;
          if (t.fs !== fsNow) { fsNow = t.fs; g.font = `700 ${t.fs * s}px Arial, Helvetica, sans-serif`; g.lineWidth = 0.14 * s; }
          const X = px + t.x * s, Y = py + t.y * s;
          g.strokeText(t.n, X, Y); g.fillText(t.n, X, Y); // outline under the white, like before
        }
      };
      numbers(numsCv, nums); numbers(numsGhostCv, ghostNums);
      if (mineSet && editAll.mine) { // Level Editor's ?: a bluish-white ring round each level you can see in normal play
        const g = numsCv.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0);
        const r = Math.max(7, 2.7 * s); g.lineWidth = Math.max(2, 0.5 * s); g.strokeStyle = 'rgba(190,235,255,.95)'; g.shadowColor = '#4ac8ff'; g.shadowBlur = 6;
        g.beginPath();
        for (const id of mineSet) { const p = node(id); if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) continue; const X = px + p.x * s, Y = py + p.y * s; g.moveTo(X + r, Y); g.arc(X, Y, r, 0, Math.PI * 2); }
        g.stroke(); g.shadowBlur = 0;
      }
    };
    const redraw = () => { if (!drawQ) drawQ = requestAnimationFrame(drawOver); };
    const apply = () => {
      const W = page.clientWidth, H = page.clientHeight;
      s = Math.min(sMax, Math.max(sMin, s));
      px = Math.min(0, Math.max(W - MW * s, px)); py = Math.min(0, Math.max(H - MH * s, py));
      if (MW * s < W) px = (W - MW * s) / 2; if (MH * s < H) py = (H - MH * s) / 2;
      world.style.transform = world2.style.transform = `translate(${px}px, ${py}px) scale(${s})`; // one cheap GPU move, no re-layout
      redraw();
      for (const [b, x, y] of pinList) b.style.transform = `translate(${(px + x * s).toFixed(1)}px, ${(py + y * s).toFixed(1)}px)`;
      if (s !== lastS) {
        // while zooming the map just scales as one picture (smooth, nothing redrawn); once the zoom settles the
        // trail lines get their thin width back and the map is redrawn sharp at the new size. Changing the line
        // width on every step made the trails redraw (flicker in) all through a pinch.
        const first = !lastS; lastS = s;
        const settle = () => {
          world2.style.willChange = 'auto'; requestAnimationFrame(() => requestAnimationFrame(() => { world2.style.willChange = ''; }));
        };
        clearTimeout(sharpT); if (first) settle(); else sharpT = window.setTimeout(settle, 220);
      }
    };
    const zoomAt = (k: number, cx: number, cy: number) => {
      const r = page.getBoundingClientRect(), x = cx - r.left, y = cy - r.top;
      const ns = Math.min(sMax, Math.max(sMin, s * k)); const f = ns / s;
      px = x - (x - px) * f; py = y - (y - py) * f; s = ns; apply();
    };
    fit = () => {
      const H = page.clientHeight, W = page.clientWidth;
      sMin = Math.min(W / MW, H / MH); sMax = Math.max(W / MW, H / MH) * 12; // zoom in far enough to read the level numbers
      s = Math.max(H / 110, W / MW, 2);
      const f = node(focus) ?? node(0); // (a new level from the Level Editor is gone once you go back to it: the map centres on home)
      px = W / 2 - f.x * s; py = H / 2 - f.y * s; apply();
    };
    window.addEventListener('resize', fit); fit();
    page.onwheel = (e) => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); };
    const pts = new Map<number, { x: number; y: number }>();
    let pinch = 0;
    let drag: { id: number; x: number; y: number; sx: number; sy: number; t: number; moved: number } | null = null;
    page.onpointerdown = (e) => {
      if (e.isPrimary) { pts.clear(); pinch = 0; } // a new gesture: forget fingers whose release we missed
      page.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); if (drag) drag.moved = 99; }
      else { drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: 0 }; dragged = false; }
    };
    page.onpointermove = (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size >= 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        dragged = true; if (pinch > 0) zoomAt(d / pinch, (a.x + b.x) / 2, (a.y + b.y) / 2);
        pinch = d; return;
      }
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      drag.moved += Math.abs(dx) + Math.abs(dy); if (drag.moved >= 60) dragged = true; px += dx; py += dy; apply();
    };
    page.onpointercancel = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; drag = null; };
    // open the level nearest to where the finger touched (anywhere on the dot or its label counts)
    const openAt = (x: number, y: number) => {
      if (ov.querySelector('.rpg-sheet-back') || editAll.peek) return; // a level is already open (or the Level Editor is only showing the map)
      const r = page.getBoundingClientRect(), mx = (x - r.left - px) / s, my = (y - r.top - py) / s;
      let hit = -1, best = Infinity;
      for (const id of vis) {
        const p = node(id), d = Math.hypot(p.x - mx, p.y - my) * s; // distance on screen
        if (d < (editAll.on ? Math.max(18, 2.6 * s) : Math.max(40, 6 * s)) && d < best) { best = d; hit = id; } // the Level Editor needs a closer tap (an empty spot makes a new level)
      }
      // the secret levels: nothing to see, but a double tap just behind the portal opens the first, and
      // a double tap just below that one opens the Portal Nemesis
      const now = performance.now(), dt = now - lastTap.t, same = Math.hypot(x - lastTap.x, y - lastTap.y) < 40;
      if (dt < 80 && same) return; // the same tap again (the finger lifting and the phone's own click both call this)
      lastTap = { t: now, x, y };
      const near = (id: number, r: number) => { const p = node(id); return Math.hypot(p.x - mx, p.y - my) * s < Math.max(r, 3 * s); };
      // (the Portal Nemesis doesn't need the first one beaten; a tap between the two opens the closer one)
      const dist = (id: number) => { const p = node(id); return Math.hypot(p.x - mx, p.y - my); };
      if (reveal && !editAll.on && hit < 0 && (near(SECRET1, 30) || near(SECRET2, 30))) { lastTap.t = 0; openSecret(dist(SECRET2) < dist(SECRET1) ? SECRET2 : SECRET1); return; } // Reveal everything: the grey dots open with one tap
      // one tap right on a hidden dot opens it (not the portal, and not a tap closer to the portal)
      const onDot = (id: number) => near(id, 16) && dist(id) < dist(0) && dist(id) <= dist(id === SECRET1 ? SECRET2 : SECRET1);
      if (!editAll.on && hit <= 0 && onDot(SECRET2)) { lastTap.t = 0; openSecret(SECRET2); return; }
      if (!editAll.on && hit <= 0 && onDot(SECRET1)) { lastTap.t = 0; openSecret(SECRET1); return; }
      if (editAll.on) { // Level Editor: change the level you tapped, or make a new one where you tapped
        if (dt < 80 && same) return;
        ctx.audio.play('click'); if (hit > 0) markLevel(hit);
        openLevelEditor(ctx.audio, hit > 0 ? levelById(hit) : null, hit > 0 ? undefined : { x: mx, y: my }, editorLook);
        return;
      }
      if (hit > 0) { ctx.audio.play('click'); unfresh(); showLevel(levelById(hit)); markLevel(hit); } // (tapping the portal does nothing)
    };
    let lastTap = { t: 0, x: 0, y: 0 };
    const openSecret = (id: number) => {
      ctx.audio.play('open'); unfresh();
      showLevel(id === SECRET1 ? rollSecret1() : secretLevel(id)!); // a new random team every time for the first
    };
    // backup: the phone's own "tap" (click) also opens a level, in case the finger moved a bit too much above
    page.onclick = (e) => { if (!dragged) openAt(e.clientX, e.clientY); };
    let dragged = false;
    page.onpointerup = (e) => {
      pts.delete(e.pointerId); if (pts.size < 2) pinch = 0;
      if (!drag || e.pointerId !== drag.id) return;
      // a tap = the finger barely moved (phones jitter a little, so allow some wiggle)
      const tap = drag.moved < 60 && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 30 && performance.now() - drag.t < 1500; drag = null;
      if (tap) openAt(e.clientX, e.clientY);
    };
  }

  /** What a beaten boss level gave you: its boss gear and emotes you own, and the extra accessory it gave (saved with the level). */
  function prizesGot(l: Level): Prize[] {
    const out: Prize[] = [];
    for (const p of bossPrizes(l)) if (p.kind === 'acc' ? ctx.inv.acc.includes(p.id) && (!ctx.inv.accFrom[p.id]?.lv || ctx.inv.accFrom[p.id].lv === l.id) : ctx.inv.emotes.includes(p.id)) out.push(p);
    for (const [id, f] of Object.entries(ctx.inv.accFrom)) if (f?.lv === l.id && ctx.inv.acc.includes(id) && !out.some((p) => p.id === id)) out.push({ kind: 'acc', id });
    return out;
  }
  function showPrizes(l: Level, got: Prize[]) {
    if (ov.querySelector('.rpg-sheet-back')) return;
    const back = el('div', 'rpg-sheet-back'), sheet = el('div', 'rpg-sheet rpg-prizes');
    sheet.innerHTML = `<h2>${lvTitle(l)} rewards</h2><p class="rpg-area">${l.name} · what you got for beating it</p>
      <p class="rpg-reward"><span class="mini-coin"></span>+${l.reward.toLocaleString()} coins${l.gems ? ` · <span class="mini-gem"></span>+${l.gems} gems` : ''} · +${xpFor(l, true).toLocaleString()} XP</p>
      ${got.length ? `<div class="rp-list">${got.map(prizeCard).map((c) => `<div class="rp-item"><img alt="" src="${c.img}"><b>${c.name}</b><small>${c.kind}</small></div>`).join('')}</div>` : '<p class="rpg-area">No boss items from this one.</p>'}`;
    const x = el('button', 'hb close rpg-sheet-x', ICONS.close); x.onclick = () => { ctx.audio.play('close'); back.remove(); }; sheet.append(x);
    back.append(sheet); ov.append(back);
  }

  /** Champions: an enemy that beat you on this level before comes back starred, with more armor (and damage) */
  function champsIn(l: Level, foes: Fighter[]) {
    for (const c of ctx.inv.champsOf(l.id)) {
      const f = foes[c.s]; if (!f || f.u.id !== c.t || f.boss > 1) continue;
      const [arm, dmg] = CHAMP[c.n - 1];
      f.stars = c.n; f.u = { ...f.u, armor: Math.min(95, f.u.armor + arm), dodge: f.u.dodge + 15 * c.n }; // +15 dodge a star
      f.atk += dmg; f.base.atk += dmg;
    }
  }

  // ---- level info ----
  function showLevel(l: Level) {
    const won = beaten(l);
    const back = el('div', 'rpg-sheet-back');
    const sheet = el('div', 'rpg-sheet lvl');
    const body = el('div', 'rpg-body'); // the part that scrolls
    const foes = foesOf(l, true); // enemies that roll a different level show it here, and fight at that level
    const mine = myTeam().map((u) => fighter(u, 1, 'me'));
    nameAll(mine, foes, l);
    champsIn(l, foes); // Battle Experienced enemies show their stars (and stronger numbers) here too
    // both teams side by side in one strip that scrolls sideways: yours, then the enemies. Each team is stacked two
    // high (6 units = 3 columns of 2; an odd one out sits in the middle of its column). Every card is the same size,
    // picture on the left. A boss shows its boosted health and damage and a BOSS tag; the units it buffs show their
    // buffed numbers in white.
    // an enemy unit you've never had yourself stays a mystery: a black silhouette with a white "?", no name, no abilities
    // an enemy kind you've already met in a level (won or not) shows its picture, but its name stays ??? until you've had one,
    // and attributes and abilities none of your units have ever had show as ???
    const kt = knownTraits(ctx.inv.seen);
    // a secret level's boss stays a mystery here (name and picture) until you've fought that level once, won or lost
    const hid = (f: Fighter) => !!l.secret && f.boss > 1 && !seeAll() && (() => { try { return localStorage.getItem('sj.fought.' + l.id) !== '1'; } catch { return true; } })();
    const kn = (f: Fighter) => !hid(f) && known(f), lk = (f: Fighter) => !hid(f) && looks(f);
    const card = (f: Fighter) => `<div class="rpg-mini ${f.side}${f.boss > 1 ? ' boss' : ''}${f.buff ? ' buffed' : ''}${lk(f) ? '' : ' unknown'}">${lk(f) ? `<img alt="" class="rpg-pic">` : `<span class="rpg-shade"><img alt="" class="rpg-pic"><i>?</i></span>`}<div class="rpg-mi"><b>${kn(f) ? `${f.u.name} <i class="nick">${f.nick}</i>` : '???'}</b><small>❤ ${f.max} · ⚔ ${f.atk}${f.boss > 1 ? ` · x${f.boss}` : f.buff ? ` · ${ICONS.strong}+${Math.round(f.buff * 100)}%` : ''}</small><small class="rpg-ulv">Unit Level <b>…</b>${f.lvl ? ` <i class="rpg-lvx ${f.lvl.d > 0 ? 'up' : 'down'}">x${fmtMult(f.lvl.mult)} ${LV_SHORT[f.lvl.stat]}</i>` : ''}</small>${lk(f) ? unitAttrs(f.u, kt) : ''}</div>${f.boss > 1 ? `<em class="boss-tag">${SKULL}BOSS</em>` : ''}${f.stars ? `<em class="champ-tag n${f.stars}" title="Battle Experienced">${CHAMP_STAR.repeat(f.stars)}</em>` : ''}</div>`;
    body.innerHTML = `<h2>${lvTitle(l)}${l.kind === 'purple' ? ' <span class="rpg-kind purple">Purple Level</span>' : l.kind === 'dark' ? ' <span class="rpg-kind dark">Dark Purple Boss Level</span>' : ''}</h2><p class="rpg-area"><span class="rpg-lname">${l.name}</span> · ${diffTag(l)} · <span class="rpg-est">Estimated Level Difficulty: <b>Level ${l.est}</b></span></p>
      <div class="rpg-sides">
        <section class="rpg-lvside me"><h3 class="rpg-sec me">Your Team${mine.length ? ' <span class="rpg-power me">· Team Level <b>…</b></span>' : ''}</h3>
          <div class="rpg-grid">${mine.length ? mine.map(card).join('') : '<p class="rpg-warn">Your team is empty. Add units in Bag → Essentials.</p>'}</div></section>
        <section class="rpg-lvside foe"><h3 class="rpg-sec foe">Enemy Team <span class="rpg-power foe">· Team Level <b>${l.est}</b></span></h3>
          <div class="rpg-grid">${foes.map(card).join('')}</div></section>
      </div>`;
    // Estimated Team Level of your team: scored like a level (the enemy team's is its Estimated Level Difficulty),
    // worked out just after the sheet shows so it opens at once
    if (mine.length) void teamPowerAsync(myTeam().map((u) => [u.id, 1, 1])).then((p) => { const b = body.querySelector('.rpg-power.me b'); if (b) b.textContent = String(p); }); // (worked out in the background: no freeze)
    // each unit's own Estimated Level (as if it were a level with just that unit, boss boost included), one at a
    // time with a break in between so the sheet stays smooth while they're worked out
    const cards = [...mine, ...foes], ulv = [...body.querySelectorAll('.rpg-ulv b')];
    // pictures: the ones already drawn go in now, any new ones one per frame right after the popup shows
    const pics = [...body.querySelectorAll<HTMLImageElement>('img.rpg-pic')];
    const fillPic = (i: number) => { if (i >= cards.length || !back.isConnected) return; const u = cards[i].u; void thumbs.skinAsync(encodeSkin(u.make()), u.acc).then((url) => { pics[i].src = url; }); requestAnimationFrame(() => fillPic(i + 1)); };
    requestAnimationFrame(() => fillPic(0));
    const nextUnit = async (i: number) => { // (worked out in the background, one after another: no freeze)
      if (i >= cards.length || !back.isConnected) return;
      const f = cards[i]; f.ulv = await teamPowerAsync([[f.u.id, f.k, f.boss]]);
      // a boss: its level before its boss boost, then after it (Level 50 → 1,000)
      const base = f.boss > 1 ? await teamPowerAsync([[f.u.id, f.k, 1]]) : 0;
      if (!back.isConnected) return;
      ulv[i].textContent = (base ? `${base.toLocaleString()} → ` : '') + (shownLv(f) ?? f.ulv).toLocaleString();
      fitCard(ulv[i].closest('.rpg-mini') as HTMLElement);
      void nextUnit(i + 1);
    };
    setTimeout(() => void nextUnit(0), 30);
    // enemies at another level than normal change how hard the level really is: work it out again with them
    if (foes.some((f) => (f.lvl && !l.custom) || f.stars)) setTimeout(async () => {
      if (!back.isConnected) return;
      const est = await estWithAsync(l, foes), b = body.querySelector('.rpg-est b'); if (!b || est === l.est) return;
      b.innerHTML = `Level ${est.toLocaleString()}`; b.closest('.rpg-est')!.insertAdjacentHTML('beforeend', ` <small class="rpg-estx">(with ${foes.some((f) => f.lvl && !l.custom) ? 'multiplied' : 'Battle Experienced'} enemies)</small>`);
      const d = body.querySelector('.rpg-diff'); if (d) d.outerHTML = diffTag({ ...l, est });
    }, 60 * (foes.length + mine.length + 2));
    // long names / many abilities (an Apprentice) never get cut off: a card's text shrinks until it all fits
    const fitAll = () => fitCards([...body.querySelectorAll<HTMLElement>('.rpg-mini')]);
    requestAnimationFrame(fitAll); document.fonts?.ready.then(() => { if (back.isConnected) fitAll(); });
    // the reward line and the buttons stay pinned at the bottom centre while the enemy list scrolls
    const foot = el('div', 'rpg-foot');
    foot.innerHTML = seeAll() ? '<p class="rpg-reward">Reveal everything is on: no rewards</p>' : `<p class="rpg-reward">${won ? 'Beaten! Fight again for' : 'Win to get'} <span class="mini-coin"></span>${won ? Math.ceil(l.reward / 6) : l.reward}${!won && l.gems ? ` · <span class="mini-gem"></span>${l.gems}` : ''} · <span class="rpg-xp">+${xpFor(l, !won).toLocaleString()} XP</span></p>`;
    const team = myTeam();
    const go = el('button', 'hb pill-btn', 'Fight!');
    const cancel = el('button', 'hb rpg-ghost', 'Back');
    if (!team.length) go.disabled = true;
    go.onclick = () => { ctx.audio.play('join'); battle(l, foes); };
    cancel.onclick = () => { ctx.audio.play('close'); back.remove(); };
    // only the red X or Back closes it, not a tap outside
    const x = el('button', 'hb close rpg-sheet-x', ICONS.close); x.onclick = () => { ctx.audio.play('close'); back.remove(); }; sheet.append(x);
    const row = el('div', 'rpg-row'); row.append(cancel, go); foot.append(row);
    // a scroll bar that is always shown (phones hide their own), so players can tell there's more below
    const bar = el('div', 'rpg-bar'), thumb = el('i'); bar.append(thumb);
    const fitBar = () => {
      if (!bar.isConnected) return;
      const H = body.clientHeight, S = body.scrollHeight;
      const top = 50, T = Math.max(0, H - top - 6); // starts below the red X
      bar.style.top = `${body.offsetTop + top}px`; bar.style.height = `${T}px`;
      bar.style.display = S > H + 2 ? '' : 'none';
      const th = Math.max(24, (T * H) / S);
      thumb.style.height = `${th}px`; thumb.style.transform = `translateY(${((T - th) * body.scrollTop) / Math.max(1, S - H)}px)`;
    };
    body.addEventListener('scroll', fitBar, { passive: true });
    body.querySelectorAll('img').forEach((im) => im.addEventListener('load', fitBar));
    new ResizeObserver(fitBar).observe(body);
    sheet.prepend(body); sheet.append(foot, bar); requestAnimationFrame(fitBar);
    // On a touch screen the tap that opened this also sends a click right after, landing on the popup:
    // ignore taps for a moment so it doesn't close itself (or press a button) straight away.
    back.style.pointerEvents = 'none'; setTimeout(() => { back.style.pointerEvents = ''; }, 400);
    back.append(sheet); ov.append(back);
  }

  /** Shrinks a level-popup unit card's text (name, stats, abilities) just enough that none of it is cut off. */
  function fitCard(c: HTMLElement | null) { if (c) fitCards([c]); }
  /** fitCard for many cards at once: all the resets first, then all the measuring, then all the shrinking, so the
   *  page is laid out once instead of once per card (that made the popup stutter as it opened). */
  function fitCards(cards: HTMLElement[]) {
    const list = cards.map((c) => ({ c, mi: c.querySelector<HTMLElement>('.rpg-mi') })).filter((x): x is { c: HTMLElement; mi: HTMLElement } => !!x.mi);
    for (const { mi } of list) mi.style.zoom = '';
    const zs = list.map(({ c, mi }) => {
      const cs = getComputedStyle(c), availH = c.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      const availW = mi.clientWidth, needH = mi.scrollHeight;
      const needW = Math.max(availW, ...[...mi.querySelectorAll<HTMLElement>(':scope > *, .unit-attrs')].map((e) => e.scrollWidth));
      return Math.min(1, availH / Math.max(1, needH), availW / Math.max(1, needW));
    });
    list.forEach(({ mi }, i) => { if (zs[i] < 0.995) mi.style.zoom = String(Math.max(0.5, zs[i] * 0.98)); });
  }

  function myTeam(): UnitDef[] {
    return ctx.inv.team.map((uid) => ctx.inv.units.find((u) => u.uid === uid)).filter(Boolean).map((u) => defOf(u!)!).filter(Boolean).map(withEdits); // (admin: your own health and damage)
  }

  // ---- battle ----
  /** The enemy team of a level: bosses boosted, everyone else buffed by the strongest boss (buffs don't stack). */
  /** what a Pirate shouts as it attacks (with its own growl) */
  const PIRATE_CRIES = ['ARRRR!', 'YO HO HO!', 'HAR HAR HAR!', 'PLUNDER THEM!', 'NO MERCY!', 'WALK THE PLANK!', 'SHIVER ME TIMBERS!'];
  /** Enemies in a special place (a barn, tent, church, castle, a crop field, the river, the sea, a sea rock, a ship
   *  or on a bridge) have Last Defense: +25% dodge for their whole team. */
  const lastStand = (l: Level) => !l.secret && !(l as Level & { online?: boolean }).online && (!!l.place || l.theme === 'bridge');
  function foesOf(l: Level, roll = false) {
    const buff = Math.max(0, ...l.enemies.map(foeBuff));
    return l.enemies.map(([t, k, b, nb], i) => {
      const f = fighter(UNIT_BY_ID.get(t)!, k, 'foe', b, b > 1 ? 0 : buff); f.nb = !!nb;
      const lx = l.lvx?.[i] ?? 1;
      if (lx !== 1) levelUp(f, { d: lx > 1 ? 1 : -1, level: lx, mult: lx, stat: l.lvs?.[i] ?? 'both', fixed: true }); // set in the Level Editor
      // a normal enemy's different level is worked out once per spot (the same every time you open the level, and the
      // same for everyone); the secret levels' enemies roll a new one every time. (Level Editor levels stay exactly as made.)
      else if (roll && !l.custom && b <= 1) levelUp(f, l.secret ? rollLevel(1) : rollLevel(l.id / LEVELS.length, seeded(l.id * 131 + i * 7919 + 17 + ROLL_SALT))); // in a battle, normal enemies (not bosses) can turn up at a higher or lower level
      const fx = l.fx?.[i]; // Level Editor: effects added to or taken off this enemy
      if (fx && (fx.add.length || fx.rm.length)) f.u = { ...f.u, abilities: [...new Set([...f.u.abilities.filter((a) => !fx.rm.includes(a)), ...(fx.add as Ability[])])] };
      if (lastStand(l)) f.u = { ...f.u, abilities: [...f.u.abilities, 'lastdefense'] }; // they defend their own place
      return f;
    });
  }
  /** The Level Editor shows the level being edited the way a battle would: your team, and its enemies at their battle size */
  const ulvCache = new Map<string, number>();
  const editorLook: EditorLook = {
    team: () => myTeam(),
    foes: (l: Level) => foesOf(l).map((f) => {
      const k = `${f.u.id}|${f.k}|${f.boss}`; let ulv = ulvCache.get(k);
      if (ulv === undefined) { ulv = teamPower([[f.u.id, f.k, f.boss]]); ulvCache.set(k, ulv); }
      const m = f.lvl?.mult ?? 1;
      return { u: f.u, size: levelSize(ulv * m, m) * (f.boss > 1 ? 1 : 1 + Math.min(0.1, Math.max(0, f.buff) * 0.1)), hp: f.max, atk: f.atk, ulv: Math.max(1, Math.round(ulv * m)), boss: f.boss, buff: f.buff, mult: m, stat: f.lvl?.stat ?? 'both' };
    }),
    teamLevel: () => { const t = myTeam(); return t.length ? teamPowerAsync(t.map((u) => [u.id, 1, 1])) : Promise.resolve(0); },
    mapView: (on, focus) => { editAll.peek = on; showMap(focus); },
  };
  /** Gives an enemy a different level: its health, its damage or both are multiplied by the level's multiplier. */
  function levelUp(f: Fighter, r: LevelRoll | null) {
    if (!r) return;
    f.lvl = r;
    if (r.stat !== 'atk') { f.base.max = Math.max(1, Math.round(f.base.max * r.mult)); f.max = Math.max(1, Math.round(f.max * r.mult)); f.hp = f.max; }
    if (r.stat !== 'hp') { f.base.atk = Math.max(1, Math.round(f.base.atk * r.mult)); f.atk = Math.max(1, Math.round(f.atk * r.mult)); }
  }
  interface Fighter { u: UnitDef; side: 'me' | 'foe'; max: number; hp: number; atk: number; used: boolean;
    /** boss multiplier (1 = not a boss); buff = the boss buff this unit has right now (0.5 = +50%); base = health and damage without the buff */
    /** its own first name in this fight (Steve) */ nick: string; /** an enemy's spot: "level:slot" (Encyclopedia) */ key?: string;
    /** health scale of its level */ k: number; boss: number; /** a boss that doesn't buff its team */ nb?: boolean; buff: number; base: { max: number; atk: number }; /** % taken off this unit's attacks until the end of its next turn (weaken, 1-50) */ weak: number; img: string;
    /** Revival: times revived, and the turn number it comes back on while knocked out */ revivals: number; reviveAt?: number; card?: HTMLElement; u3?: Unit3D;
    /** battle shop protection for this turn */ guard?: Guard; /** a different level than normal (normal enemies only) */ lvl?: LevelRoll; /** its Unit Level (as in the level popup), once worked out */ ulv?: number; /** its coin drop was given (once a battle) */ dropped?: boolean; /** a Crazy Goblin: moves about weirdly, +300 health */ crazy?: boolean;
    /** damage it has done to the other team this fight */ dmg?: number; /** Champion stars (1-3): it beat you here before */ stars?: number; }
  // an enemy unit you've never had yourself stays a mystery: its name shows as "???" (in battle the model still shows)
  /** An enemy that rolled a different level grows with it (x2: 1.18x tall, x8: 1.54x, up to 2.2x) or shrinks (x1/2: 0.85x, down to 0.6x). */
  /** a unit's size: its Unit Level decides it, its level multiplier bumps it a little (levelSize in rpgmap). Until its
   *  Unit Level is worked out it stands at what the multiplier alone gives, then grows to its size. */
  const sizeOf = (f: Fighter, _side?: Fighter[]) => f.side === 'me' || plainSizes ? 1 : levelSize((f.ulv ?? 1) * (f.lvl?.mult ?? 1), f.lvl?.mult ?? 1) * (f.boss > 1 ? 1 : 1 + Math.min(0.1, Math.max(0, f.buff) * 0.1)); // a boss buff: at most +10%
  /** The level shown above an enemy: its Unit Level, times its level multiplier if it rolled a different level. */
  const shownLv = (f: Fighter) => (f.ulv ? Math.max(1, Math.round(f.ulv * (f.lvl?.mult ?? 1))) : undefined);
  function showLv(f: Fighter) {
    const e = f.card?.querySelector('.rpg-lv'), n = shownLv(f); if (!e || !n) return;
    e.innerHTML = `Lv ${n.toLocaleString()}${f.lvl ? ` <i>x${fmtMult(f.lvl.mult)} ${LV_SHORT[f.lvl.stat]}</i>` : ''}`;
  }
  const known = (f: Fighter) => f.side === 'me' || !!f.u.secret || ctx.inv.seen.includes(f.u.id) || seeAll();
  const nameOf = (f: Fighter) => (known(f) ? f.u.name : '???');
  /** you've had this kind, or met it in a level: its picture shows (not a black ? silhouette) */
  const looks = (f: Fighter) => known(f) || !!ctx.inv.ency.types[f.u.id];
  /** Gives everyone in a fight a first name: your units by their team spot (the same in every fight), the enemies by
   *  the level and their spot in it. */
  const nameAll = (mine: Fighter[], foes: Fighter[], l: Level) => {
    const names = nameUnits(mine.map((f, i) => ({ type: f.u.id, seed: i * 3 })));
    mine.forEach((f, i) => { f.nick = names[i]; });
    foes.forEach((f, i) => { f.nick = l.names?.[i] || enemyName(LEVELS, l.id, i, f.u.id); }); // no two enemies in the game share a name
  };
  function fighter(u0: UnitDef, k: number, side: 'me' | 'foe', boss = 1, buff = 0): Fighter {
    const u: UnitDef = boss > 1 ? { ...u0, ...bossStats(u0, boss), abilities: bossAbilities(u0.abilities) } : u0; // a boss's good stats go up too; no lifesteal
    // level scaling only adds health; a boss gets its health and damage boosted (every other stat stays the same)
    const bm = Math.max(1, Math.round(u.hp * k * boss)), ba = Math.round(u.atk * boss);
    const max = Math.max(1, Math.round(bm * (1 + buff))), atk = Math.round(ba * (1 + buff));
    // the picture (level popup only) is drawn the first time it's asked for, so making fighters costs nothing
    let img = '';
    return { u, side, max, hp: max, atk, k, nick: '', boss, buff, base: { max: bm, atk: ba }, used: false, weak: 0, revivals: 0, get img() { return img || (img = unitThumb(u)); } };
  }

  /** Starts a fight. Every unit's level is worked out first in the background (a Web Worker), so going into a level
   *  with lots of numbers to work out never freezes the screen; a small "Loading…" shows meanwhile. */
  let starting = 0;
  function battle(l: Level, rolled?: Fighter[]) {
    const foes = rolled ?? foesOf(l, true);
    const teams = [...myTeam().map((u) => fighter(u, 1, 'me')), ...foes].filter((f) => !f.ulv).map((f): SimTeam => [[f.u.id, f.k, f.boss]]);
    const job = ++starting;
    let shown: HTMLElement | null = null;
    const t = setTimeout(() => { shown = el('div', 'rpg-loading', 'Loading…'); ov.append(shown); }, 120);
    Promise.all(teams.map((x) => teamPowerAsync(x))).then(() => {
      clearTimeout(t); (shown as HTMLElement | null)?.remove();
      if (job !== starting || !open) return; // tapped something else meanwhile
      startBattle(l, foes);
    });
  }
  function startBattle(l: Level, rolled: Fighter[]) {
    const online = pendingOnline; pendingOnline = null;
    plainSizes = !!online?.plain;
    if (lastStand(l)) try { localStorage.setItem(LD_SEEN, '1'); } catch { /* fine */ } // Last Defense: explained in Info from now on
    if (l.secret && !online) try { localStorage.setItem(PLAYED_SECRET, '1'); } catch { /* fine */ } // shows Beyond the Portal in the Encyclopedia
    const purpleLv = !online && (l.kind === 'purple' || l.kind === 'dark');
    if (purpleLv) try { localStorage.setItem(PLAYED_PURPLE, '1'); } catch { /* fine */ } // shows All Purple levels in the Encyclopedia
    lastLevel = l.id; lastLvl = l;
    if (!online) saveLast(l.id, 'Left'); // the map's eye shows it (until the battle ends: then Won or Lost)
    ctx.audio.setTrack(l.bosses ? 'boss' : 'battle'); // boss levels get their own doomy theme
    const page = shell('rpg-battle');
    const mine = online?.team ? online.team.map((x) => fighter(unitOfSpec({ type: x.t, shiny: x.s })!, 1, 'me')) : myTeam().map((u) => fighter(u, 1, 'me'));
    const foes = rolled;
    nameAll(mine, foes, l);
    // Encyclopedia: every enemy kind here is now discovered; each enemy's unit level is worked out a bit later
    // (one per frame, so the fight starts smoothly) for the top 15 strongest enemies list
    foes.forEach((f, i) => { f.key = `${l.id}:${i}`; ctx.inv.meetType(f.u.id); });
    const wonBefore = beatenReal(l);
    let kos = 0;
    if (!online) {
      // Champions: an enemy that beat you here before may come back starred, with more armor (and damage)
      champsIn(l, foes);
    }
    // every unit's level is known before it's placed, so it starts the battle at its final size (the camera fits them)
    for (const f of [...mine, ...foes]) if (!f.ulv) f.ulv = teamPower([[f.u.id, f.k, f.boss]]);
    foes.forEach((f, i) => setTimeout(() => {
      const lvl = f.ulv!; showLv(f); // its level, above its health bar
      if (!online) ctx.inv.meetTop({ key: f.key!, type: f.u.id, k: f.k, boss: f.boss, lvl: shownLv(f) ?? lvl, nick: f.nick, lv: l.id }, purpleLv); // its real level (boss boost and level multiplier included)
    }, 150 + i * 40));
    /** an enemy knocked out one of your units */
    const ko = (a: Fighter, t: Fighter) => {
      if (online) return;
      if (a.side === 'foe' && t.side === 'me' && a.key) ctx.inv.encyKill(a.u.id, a.key);
      if (a.side === 'me' && t.side === 'foe' && t.key) { const k = t.key; setTimeout(() => ctx.inv.encyYouKill(t.u.id, k), 450); } // (saved a moment later: not in the frame it falls)
    };
    const view = el('div', 'rpg-3d');
    const tags = el('div', 'rpg-tags');
    const banner = el('div', 'rpg-banner');
    /** Keeps the line at the bottom from going under the Auto / speed buttons: centred when it fits, slid left
     *  as far as it needs when it's long (and onto two lines if it's wider than the space left of them). */
    const fitBanner = () => {
      if (!banner.isConnected) return;
      banner.style.transform = ''; banner.style.maxWidth = ''; banner.classList.remove('wrap');
      const stop = ctl.getBoundingClientRect().left - 8, left = page.getBoundingClientRect().left + 8;
      banner.style.maxWidth = `${Math.max(80, stop - left)}px`;
      if (banner.scrollWidth > banner.clientWidth + 1) banner.classList.add('wrap'); // still too long: two lines
      const over = banner.getBoundingClientRect().right - stop;
      if (over > 0) banner.style.transform = `translateX(calc(-50% - ${over}px))`;
    };
    window.addEventListener('resize', () => requestAnimationFrame(fitBanner));
    page.append(view, tags, banner);
    const stage = new BattleStage(view, l.theme, l.id, cropOf(l), l.inside || l.place === 'ship' || l.secret ? undefined : l.name, l.theme === 'church' && !l.secret ? churchZone(l) : undefined); // indoors, on the ship and in secret levels: no outdoor props
    let autoTimer = 0;
    stopBattle = () => { setQuit(null); clearTimeout(autoTimer); infoBox?.remove(); stage.dispose(); stage.units.length = 0; stopBattle = null; fighting = null; onlineQuit = null; onlineFight = false; };
    onlineQuit = online ? () => { if (turn === 'over') return; turn = 'over'; onlineQuit = null; if (online.onQuit) online.onQuit(); else online.onEnd(false); } : null;
    onlineFight = !!online; onlineLeaves = !!online?.onQuit;
    fighting = () => turn !== 'over';
    /** leaving costs more with a special enemy in the fight (the highest counts) */
    const priceLeave = () => {
      leaveCost = foes.some((f) => f.crazy) ? 150 : LEAVE_COST; // (Battle Experienced units: just the usual 50)
      if (!online) setQuit(foes.some((f) => f.crazy) ? 150 : null); // closing the game mid-fight only costs with a Crazy Goblin in it
    };
    priceLeave();
    stage.onSfx = (n) => ctx.audio.play(n);
    // Auto: picks your best attacker and the best enemy to hit, every turn, until you pause it.
    // Speed: everything (attacks, waits, enemy turns) happens 1x to 10x as fast. The speed button shows the speed;
    // each tap goes up one (after 10x it goes back to 1x). The speed you pick is remembered for your next battles.
    // Auto starts off in every battle.
    let auto = !!online?.watch, speed = online?.watch ? 1 : SPEEDS.includes(savedSpeed()) ? savedSpeed() : 1; stage.speed = speed; // (watching your built enemies fight: starts at 1x)
    const wait = (fn: () => void, ms: number) => setTimeout(fn, ms / speed);
    const ctl = el('div', 'rpg-ctl');
    const autoBtn = el('button', 'hb rpg-auto'), speedBtn = el('button', 'hb rpg-fast rpg-speed');
    const menu = el('div', 'rpg-speed-menu open');
    // the "i" button (top of the menu): question marks over every unit; tap one to see everything about that unit
    const infoBtn = el('button', 'hb rpg-fast rpg-info-btn', '<b>i</b>');
    infoBtn.onclick = () => { ctx.audio.play('click'); const on = !tags.classList.contains('info'); tags.classList.toggle('info', on); infoBtn.classList.toggle('on', on); lvTop.classList.toggle('on', on); if (on) placeTop(); if (!on) infoBox?.remove(); };
    // with "i" on, the top of the screen says which level this is: its number, where it is, how hard it is
    const lvTop = el('div', 'rpg-lvtop', online ? `<b>${online.title}</b> · ${l.name}` : `<b>${lvTitle(l)}</b> · ${l.name}${areaName(l) === l.name ? '' : `, ${areaName(l)}`} · ${diffTag(l)} · Estimated Level Difficulty: <b class="lt-est">Level ${l.est.toLocaleString()}</b>`);
    // the small + in its corner: your own team's level (worked out the first time it's opened, in the background)
    const lvPlus = el('button', 'rpg-lvplus', '+'), teamLv = el('div', 'rpg-lvteam', 'Your Team Level: <b>…</b>');
    let teamP: Promise<number> | null = null, myPow = 0;
    if (!online && mine.length) { teamP = teamPowerAsync(mine.map((f) => [f.u.id, f.k, f.boss])); void teamP.then((p) => { myPow = p; }); } // (also for losing coins on a defeat)
    // the enemy team's Estimated Level Difficulty with its multiplied (or divided) enemies counted, like the level's info shows
    let foeEst = 0;
    const reEst = () => { if (!online) void estWithAsync(l, foes).then((e) => { foeEst = e; const b = lvTop.querySelector('.lt-est'); if (b && (e !== l.est || foes.some((f) => f.crazy)) && !l.custom) b.textContent = `Level ${e.toLocaleString()}`; }); }; // (the top bar shows it too)
    reEst();
    lvPlus.onclick = (e) => {
      e.stopPropagation(); ctx.audio.play('click');
      const on = !teamLv.classList.contains('on'); teamLv.classList.toggle('on', on); lvPlus.textContent = on ? '−' : '+';
      if (on) { teamP ??= teamPowerAsync(mine.map((f) => [f.u.id, f.k, f.boss])); void teamP.then((p) => { $('b', teamLv).textContent = p.toLocaleString(); placeTop(); }); }
      placeTop();
    };
    lvTop.append(teamLv, lvPlus);
    ov.append(lvTop);
    /** The level bar sits top left, beside the coins (and Withdraw); with too little room there, it goes just under them. */
    const placeTop = () => {
      if (!lvTop.classList.contains('on')) return;
      const O = ov.getBoundingClientRect();
      const right = Math.min(...[...ov.querySelectorAll('.rpg-money, .rpg-withdraw, .rpg-x')].map((e) => e.getBoundingClientRect().left).filter((x) => x > O.left), O.right);
      const room = right - O.left - 18, below = room < 170;
      lvTop.classList.toggle('below', below);
      lvTop.style.maxWidth = below ? '' : `${Math.round(room)}px`;
    };
    // your own camera: the camera button lets you turn it all the way around the fight (drag), up and down (never
    // under the floor) and zoom (pinch or mouse wheel); press it again to lock the camera where it is. The other
    // button puts it back to the usual view every battle starts with.
    let camOn = false;
    const camBtn = el('button', 'hb rpg-fast rpg-cam-btn', '<svg viewBox="0 0 12 12" shape-rendering="crispEdges"><path fill="currentColor" d="M4 2h4v1h3v7H1V3h3zM2 4v5h8V4zM5 5h2v1h1v2H7v1H5V8H4V6h1z"/></svg>');
    const camReset = el('button', 'hb rpg-fast rpg-cam-reset', `<small class="cr-t">Camera</small>${ICONS.undo}<small class="cr-b">Reverse</small>`);
    camBtn.onclick = () => {
      ctx.audio.play('click'); camOn = !camOn; camBtn.classList.toggle('on', camOn); view.classList.toggle('cam', camOn);
      // the first time: the rest of the world around the fight is built, with the levels near this one out in the distance
      if (camOn && !l.inside && !l.secret && l.place !== 'ship') {
        const me = node(l.id);
        const same = (x: typeof l) => x.theme === l.theme || (x.theme === 'riverisle' && l.theme === 'stream') || (x.theme === 'stream' && l.theme === 'riverisle');
        const near = LEVELS.filter((x) => x.id !== l.id && same(x) && !x.secret && !x.inside && x.place !== 'ship' && x.id > 0).map((x) => ({ x, d: Math.hypot(x.x - me.x, x.y - me.y) }))
          .sort((a, b) => a.d - b.d).slice(0, 24).map(({ x }) => ({ id: x.id, theme: x.theme, name: x.name, crop: cropOf(x), zone: x.theme === 'church' ? churchZone(x) : undefined, dx: x.x - me.x, dz: x.y - me.y }));
        stage.extendWorld(near, { theme: l.theme, name: l.name, crop: cropOf(l), zone: l.theme === 'church' ? churchZone(l) : undefined });
        if ((import.meta as unknown as { env: { DEV: boolean } }).env.DEV) (window as unknown as { __near: unknown; __stage: unknown }).__near = near, (window as unknown as { __stage: unknown }).__stage = stage; // (tests only)
      }
    };
    camReset.onclick = () => { ctx.audio.play('click'); stage.resetCam(); };
    menu.append(camReset, camBtn, infoBtn);
    const showCtl = () => {
      autoBtn.innerHTML = (auto ? ICONS.pause : ICONS.auto) + `<span>${auto ? 'Pause' : 'Auto'}</span>`;
      autoBtn.classList.toggle('on', auto);
      speedBtn.textContent = speed + 'x'; speedBtn.classList.toggle('on', speed !== 1);
    };
    autoBtn.onclick = () => { if (online?.watch) return; auto = !auto; picked = null; ctx.audio.play('click'); showCtl(); paint(); autoSoon(); };
    speedBtn.onclick = () => setSpeed(speed >= SPEEDS[SPEEDS.length - 1] ? SPEEDS[0] : speed + 1);
    // the small minus between Auto and the speed: one speed slower (from 1x it goes round to the fastest)
    const slowBtn = el('button', 'hb rpg-slower', '−');
    slowBtn.onclick = () => setSpeed(speed <= SPEEDS[0] ? SPEEDS[SPEEDS.length - 1] : speed - 1);
    const setSpeed = (n: number) => {
      speed = n; stage.speed = speed; ctx.audio.play('click'); showCtl();
      try { localStorage.setItem(SPEED_KEY, String(n)); } catch { /* */ }
    };
    const speeds = el('div', 'rpg-speeds'); speeds.append(menu, speedBtn);
    // the battle shop: one-turn protection for one of your units (bought with coins, twice each a battle)
    let guardPick: Guard | null = null;
    const guardUsed: Record<Guard, number> = { dodge: 0, crit: 0, boss: 0 };
    const setGuard = (f: Fighter, g: Guard | undefined) => { f.guard = g; stage.guard(f.u3!, g ? GUARDS.find((x) => x.id === g)!.color : null); };
    const shopBtn = el('button', 'hb rpg-bshop-btn', `${ICONS.blocking}<span>Shop</span>`);
    shopBtn.onclick = () => {
      ctx.audio.play('open');
      if (auto) { auto = false; showCtl(); }
      const back = el('div', 'rpg-sheet-back'), sh = el('div', 'rpg-bshop');
      sh.innerHTML = `<h3>${ICONS.blocking} Battle Shop</h3><p class="bs-coins">Coins: <b>${ctx.inv.coins}</b></p>`;
      const shut = () => back.remove();
      for (const g of GUARDS) {
        const left = GUARD_USES - guardUsed[g.id];
        const row = el('div', 'bs-row', `<span class="bs-dot" style="--c:${g.color}"></span><div><b>${g.name}</b><p>${g.desc}</p><i>${left}/${GUARD_USES} left this battle</i></div>`);
        const buy = el('button', 'hb pill-btn bs-buy', `${g.price.toLocaleString()} coins`) as HTMLButtonElement;
        const can = left > 0 && ctx.inv.coins >= g.price && turn === 'me' && !busy && !!alive(mine).length;
        buy.disabled = !can;
        // say why you can't buy it (all used this battle, or not enough coins)
        const why = left <= 0 ? 'All used this battle (back to 2 next battle)' : ctx.inv.coins < g.price ? `Not enough coins (you have ${ctx.inv.coins.toLocaleString()})` : '';
        if (why) row.querySelector('div')!.insertAdjacentHTML('beforeend', `<em class="bs-why">${why}</em>`);
        buy.onclick = () => { if (!can) return; ctx.audio.play('click'); guardPick = g.id; picked = null; shut(); paint(); };
        row.append(buy); sh.append(row);
      }
      if (turn !== 'me' || busy) sh.insertAdjacentHTML('beforeend', '<p class="bs-note">You can buy on your turn.</p>');
      // the red X (top right, stays put while the list scrolls), like every other window
      const x = el('button', 'hb close rpg-sheet-x bs-x', ICONS.close); x.onclick = () => { ctx.audio.play('close'); guardPick = null; shut(); paint(); };
      const box = el('div', 'rpg-bshop-box'); box.append(sh, x); back.append(box); page.append(back);
    };
    // the battle shop only shows once you've beaten at least one boss level
    const wonIds = new Set(mapWon());
    const beatBoss = LEVELS.some((x) => wonIds.has(x.id) && x.enemies.some(([, , b]) => b > 1));
    if (online?.watch) ctl.append(slowBtn, speeds); else { if (beatBoss) ctl.append(shopBtn); ctl.append(autoBtn, slowBtn, speeds); } // (only watching: no Auto or Shop)
    page.append(ctl); showCtl();
    // the banner (bottom left) says who is attacking who right now
    let acting: [Fighter, Fighter] | null = null;
    const nm = (f: Fighter) => `<b class="${f.side}">${nameOf(f)}${known(f) ? ` <i class="nick">${f.nick}</i>` : ''}</b>`;
    let turn: 'me' | 'foe' | 'over' = 'me';
    let picked: Fighter | null = null;
    let busy = false;
    let queued: Fighter | null = null; // an enemy tapped while an attack was still playing
    let queuedWho: Fighter | null = null; // and the unit of yours picked for it then (kept apart, so one tap can't overwrite the other)

    const place = (list: Fighter[], side: -1 | 1) => list.forEach((f, i) => {
      f.u3 = stage.addUnit(f.u.make(), f.u.acc, side, i, list.length, f.u.rig, sizeOf(f, list)); f.u3.boss = f.boss > 1; // (Level 42's high-level forager made the camera back off as if it were a boss)
      if (f.stars) stage.medals(f.u3, f.stars); // Champions: gold medals on its chest
      if (f.u.shiny) stage.shiny(f.u3);
      const tag = el('button', 'rpg-tag ' + f.side + (f.boss > 1 ? ' boss' : ''), `<div class="rpg-fx"><span class="rpg-weak">${ICONS.weaken}</span><span class="rpg-strong">${ICONS.strong}</span><span class="rpg-buff">${ICONS.strong}</span>${f.boss > 1 ? `<span class="rpg-skull">${SKULL}</span>` : ''}${f.stars ? `<span class="rpg-champ n${f.stars}">${CHAMP_STAR.repeat(f.stars)}</span>` : ''}<span class="rpg-q"><svg class="q-ic" viewBox="0 0 5 7" shape-rendering="crispEdges"><path fill="currentColor" d="M1 0h3v1H1zM0 1h1v1H0zM4 1h1v2H4zM3 3h1v1H3zM2 4h1v1H2zM2 6h1v1H2z"/></svg></span></div><div class="rpg-hp"><i></i></div>${f.side === 'foe' ? `<span class="rpg-lv${f.lvl ? (f.lvl.d > 0 ? ' up' : ' down') : ''}"></span>` : ''}`);
      f.card = tag; tags.append(tag); showLv(f);
      // tap the skull above a boss to learn what it does
      const info = (sel: string, text: () => string) => { const e = tag.querySelector(sel) as HTMLElement | null; if (e) e.onclick = (ev) => {
        ev.stopPropagation();
        // a boss's skull over another unit's circle: outside "i" mode, a tap there is a tap on that unit (not the boss info)
        if (sel === '.rpg-skull' && !tags.classList.contains('info') && !camOn) { const g = pickAt(ev.clientX, ev.clientY); if (g) { tap(g, false, performance.now()); return; } }
        ctx.audio.play('click'); explain(tag, text());
      }; };
      info('.rpg-skull', () => bossText(f));
      info('.rpg-q', () => unitInfo(f));
    });
    // a small box with what an ability does; tap it (or wait) to close it
    let infoBox: HTMLElement | null = null;
    function explain(tag: HTMLElement, html: string) {
      infoBox?.remove();
      const box = el('div', 'rpg-info', html); infoBox = box;
      const x = el('button', 'hb close rpg-info-x', ICONS.close); x.onclick = (ev) => { ev.stopPropagation(); ctx.audio.play('close'); box.remove(); }; box.append(x);
      // on top of everything in the battle (the coins and gems, the X, the buttons), always fully on screen
      box.classList.add('top'); ov.append(box);
      const T = ov.getBoundingClientRect(), W = T.width, H = T.height, pad = 8;
      const right = W - pad;
      box.style.maxWidth = `${Math.max(160, Math.min(320, right - pad))}px`;
      box.style.maxHeight = `${H - pad * 2}px`; box.style.overflowY = 'auto';
      const r = tag.getBoundingClientRect(), cx = r.left - T.left + r.width / 2, bw = box.offsetWidth, bh = box.offsetHeight;
      box.style.left = `${Math.max(pad, Math.min(cx - bw / 2, right - bw))}px`;
      box.style.top = `${Math.max(pad, Math.min(r.top - T.top - bh - 30, H - bh - pad))}px`;
    }
    /** Everything about one unit right now (the "i" button): health, damage, stats, abilities, boss, buffs, weaken, guard… */
    /** one attribute or ability in the info boxes, with its icon and the same colour as in Info and Stats (??? if
     *  none of your units have ever had it) */
    const trait = (kt: Set<string>, k: keyof typeof ICONS, text: string) => kt.has(k) ? `<span class="tc ic-${k}" data-tr="${k}">${ICONS[k]}${text}</span>` : '<span class="tc unk">???</span>';
    function unitInfo(f: Fighter) {
      const side = f.side === 'me' ? 'Your unit' : 'Enemy';
      const kt = knownTraits(ctx.inv.seen);
      const rally = rallyBonus(f.side), dodge = f.u.dodge + 20 * f.revivals + defOf(f.side);
      const line = (cls: string, title: string, text: string) => `<br><b class="${cls}">${title}</b>${text}`;
      let h = `<b class="t-unit">${nameOf(f)}${known(f) && f.nick ? ` <i class="nick">${f.nick}</i>` : ''}</b>${side}${f.u.shiny ? ' · <b>Reflective</b>' : ''}${known(f) ? ` · ${f.u.rarity[0].toUpperCase() + f.u.rarity.slice(1)}` : ''}`
        + `<br>${trait(kt, 'heart', ` <b>${Math.max(0, f.hp)}</b> / ${f.max} health`)} · ${trait(kt, 'sword', ` <b>${Math.round(f.atk * (1 + rally) * (1 - f.weak / 100))}</b> damage`)}`
        + `<br>${([['miss', 'Miss', f.u.miss], ['critical', 'Crit', f.u.crit], ['lethality', 'Lethality', f.u.leth], ['armor', 'Armor', f.u.armor], ['blocking', 'Block', f.u.block], ['dodging', 'Dodge', dodge]] as const).map(([k, n, v]) => trait(kt, k, ` ${n} ${v}%`)).join(' · ')}`
        + (f.u.abilities.length ? `<br>Abilities: ${f.u.abilities.map((a) => trait(kt, a, ' ' + ABILITY_NAME[a])).join(', ')}` : '')
        + `<br>Size <b>${sizeOf(f).toFixed(2)}x</b>`;
      if (f.boss > 1) h += line('t-boss', `${SKULL} Boss x${f.boss}`, ` health and damage${f.nb ? ' · fights alone (no buff)' : ` · buffs its team +${Math.round(buffOf(f.boss) * 100)}%`}`);
      if (f.stars) { const [arm, dmg] = CHAMP[f.stars - 1]; h += line('t-champ', `${CHAMP_STAR.repeat(f.stars)} Battle Experienced`, ` it beat you here before and came back stronger: +${arm} armor${dmg ? ` · +${dmg} damage` : ''} · +${15 * f.stars} dodge`); }
      if (f.buff > 0) h += line('t-buff', `${ICONS.strong} Buffed +${Math.round(f.buff * 100)}%`, ' health and damage from its boss');
      if (rally) h += line('t-rally', `${ICONS.strong} Rallied +${Math.round(rally * 100)}%`, ' damage while its King lives');
      if (f.weak > 0) h += line('t-weak', `${ICONS.weaken} Weakened ${f.weak}%`, ` less damage until the end of its next turn`);
      if (f.guard) { const g = GUARDS.find((x) => x.id === f.guard)!; h += line('t-guard', `${ICONS.blocking} ${g.name}`, ` until your next turn. ${g.desc.replace('One unit', 'This unit').replace(' for one turn', '')}`); }
      if (f.revivals) h += line('t-buff', `Revived ${f.revivals}x`, ` (+${20 * f.revivals}% dodge)`);
      if (f.crazy) h += line('t-weak', 'Crazy Goblin', ` +${CRAZY_HP} health · drops ${CRAZY_COINS} coins and ${CRAZY_GEMS} gems`);
      // its Unit Level, always (bosses too; worked out now if it isn't yet), and its level multiplier if it has one
      if (!f.ulv) f.ulv = teamPower([[f.u.id, f.k, f.boss]]);
      if (f.lvl) h += line(f.lvl.d > 0 ? 't-lvup' : 't-lvdown', `${f.lvl.d > 0 ? 'Multiplied' : 'Divided'} · Unit Level ${(shownLv(f) ?? f.lvl.level).toLocaleString()}`, ` instead of ${f.ulv.toLocaleString()} · x${fmtMult(f.lvl.mult)} ${LV_STAT[f.lvl.stat]}${f.lvl.d > 0 && !f.lvl.fixed ? ` · drops ${dropText(levelDrop(f.lvl))}` : ''}`);
      else h += line('t-ulv', `Unit Level ${f.ulv.toLocaleString()}`, '');
      if (f.side === 'me' && f.hp > 0) h += `<br>${f.used ? 'Already attacked this turn' : 'Ready to attack'}`;
      // an enemy: how rare it is, and the chance of it turning up like this (as a percentage and as 1 in N)
      if (f.side === 'foe' && online) h += `<br>${f.hp > 0 ? 'Ready to fight' : 'Knocked out'}`; // another player's (or bot's) unit: no rarity
      else if (f.side === 'foe') {
        // two parts: how often this kind of enemy is in the game at all (out of every enemy on every level), times
        // the chance of it being like this one (its level multiplier, a Crazy Goblin, Battle Experienced stars)
        const p = (f.lvl?.fixed ? unitShare('', 0, 1) : unitShare(f.u.id, f.k, f.boss)) * appearChance(f, l.secret ? 1 : l.id / LEVELS.length, foes.filter((x) => x.u.id === 'goblin').length) * starChance(f.stars ?? 0, (ctx.inv.ency.hard?.[l.id]?.l ?? 0) + (ctx.inv.ency.hard?.[l.id]?.a?.l ?? 0));
        h += `<br><b class="t-rar">Estimated Rarity ${rarityOf(p).toLocaleString()}</b> · Chance of appearing: <b>${fmtPct(p)}</b> chance · <b>1 in ${fmtOneIn(p)}</b>`
          + `<br><small>That means: out of every ${fmtOneIn(p)} enemy units you face across all levels (any kind of unit), about 1 is a ${f.u.name} exactly like this one${f.boss > 1 ? ' (a boss with the same boost)' : ''}${f.lvl ? ', with this level multiplier' : ''}${f.stars ? `, with ${f.stars} Battle Experienced star${f.stars === 1 ? '' : 's'}` : ''}. Other ${f.u.name}s that aren't like this one don't count.</small>`;
      }
      return h;
    }
        function bossText(f: Fighter) {
      const pct = Math.round(buffOf(f.boss) * 100);
      const kt = knownTraits(ctx.inv.seen);
      return `<b class="t-boss">${SKULL} ${known(f) ? `BOSS · ${f.u.name}` : '??? BOSS'}</b>A bigger ${nameOf(f)} with <b>x${f.boss}</b> health and damage (❤ ${f.max} · ⚔ ${f.atk}) and slightly better good stats: ${trait(kt, 'critical', ` crit ${f.u.crit}%`)}, ${trait(kt, 'lethality', ` lethality ${f.u.leth}%`)}, ${trait(kt, 'armor', ` armor ${f.u.armor}%`)}, ${trait(kt, 'blocking', ` block ${f.u.block}%`)}.`
        + (f.u.abilities.includes('mysticshell') && !kt.has('mysticshell') ? '<br><b class="t-shell">???</b>' : f.u.abilities.includes('mysticshell') ? `<br><b class="t-shell">${ICONS.mysticshell} Poisonous Mystic Shell ${shellChance(f.boss)}%</b>Each attack has a ${shellChance(f.boss)}% chance to throw its mystic shell: it always hits for 1-100 damage.` : '')
        + (f.nb ? `<br><b class="t-buff">No buff</b>This boss fights alone: it doesn't buff the rest of its team.` : `<br><b class="t-buff">${ICONS.strong} Buff +${pct}%</b>While it's alive, the rest of its team gets <b>+${pct}%</b> health and damage (9% of the boss's boost). Buffs don't stack: only the strongest living boss counts. It does stack with Rally. When it falls, the buff ends.`)
        + (f.weak > 0 ? `<br><b class="t-weak">${ICONS.weaken} Weakened ${f.weak}%</b>It does ${f.weak}% less damage until the end of its next turn.` : '')
        + `<br><b class="t-ulv">Unit Level ${(f.ulv || (f.ulv = teamPower([[f.u.id, f.k, f.boss]]))).toLocaleString()}</b>`;
    }
    place(mine, -1); place(foes, 1);
    if (l.secret === 2 && !online && foes.length === 6) { stage.alignRows(foes.slice(0, 3).map((f) => f.u3!), foes.slice(3).map((f) => f.u3!)); stage.resize(); } // the Portal Nemesis: peasants lined up with the back row
    // the Portal Nemesis level: its last peasant stands right on the boss's left
      // Crazy Goblin: 10% of battles, one enemy goblin goes crazy: it twitches and wobbles about and has 300 more health
    const gobs = foes.filter((f) => f.u.id === 'goblin' && f.boss <= 1);
    const crazyChance = (() => { try { const v = Number(localStorage.getItem('sj.crazy')); return v > 0 ? v : CRAZY_CHANCE; } catch { return CRAZY_CHANCE; } })();
    if (!online && gobs.length && Math.random() < crazyChance) {
      const g = gobs[Math.floor(Math.random() * gobs.length)];
      g.crazy = true; g.base.max += CRAZY_HP; g.max += CRAZY_HP; g.hp = g.max; priceLeave();
      stage.crazy(g.u3!);
      pop(g, `${ICONS.ultrapiercing}CRAZY GOBLIN! +${CRAZY_HP} HP`, 'crazy', -1.4, 900);
      reEst(); // its extra health makes the level harder: the difficulty (and what losing costs) counts it
    }
    // name + health tags float above each unit
    // each tag's size, with what sits above it (?, skull, rally/buff arrows), measured now and then (not every frame)
    const tagBox = new Map<HTMLElement, [number, number, number]>(); let measureIn = 0;
    stage.onFrame = () => {
      const W = tags.clientWidth, H = tags.clientHeight, PAD = 4;
      if (--measureIn <= 0) {
        measureIn = 5; tagBox.clear();
        for (const f of [...mine, ...foes]) {
          const c = f.card!, fx = c.querySelector('.rpg-fx') as HTMLElement | null, lv = c.querySelector('.rpg-lv') as HTMLElement | null;
          tagBox.set(c, [c.offsetWidth, c.offsetHeight + Math.max(0, (fx?.offsetHeight ?? 0) - 8), Math.max(0, (lv?.offsetHeight ?? 0) - 3)]);
        }
      }
      for (const f of [...mine, ...foes]) {
        let { x, y } = stage.screen(f.u3!);
        // never off the screen: a big unit's (or one at the edge) tag, ?, skull and arrows come down / in until they all fit
        const b = tagBox.get(f.card!);
        if (b && W > 0) {
          const [w, above, below] = b;
          x = Math.min(Math.max(x, PAD + w / 2), W - PAD - w / 2);
          y = Math.min(Math.max(y, PAD + above), H - PAD - below);
        }
        const tf = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`, zi = String(100 + Math.round(f.u3!.home.z * 10)); // nearer units' tags on top
        if (f.card!.dataset.tf !== tf) { f.card!.dataset.tf = tf; f.card!.style.transform = tf; } // (only when it moved: less work for the phone)
        if (f.card!.style.zIndex !== zi) f.card!.style.zIndex = zi;
      }
    };
    // tap a unit in the 3D view
    // every finger's own press (a second finger or the palm touching no longer cancels the first finger's tap)
    const downs = new Map<number, { x: number; y: number; t: number }>();
    const fingers = new Map<number, { x: number; y: number }>();
    // taps are read from the whole battle screen, not just the 3D view, so nothing lying over a unit's circle
    // (a health bar, a popup, an invisible edge of some box) can swallow one; only real buttons and open boxes keep theirs
    const own = (e: PointerEvent) => !(e.target as Element | null)?.closest?.('button, a, input, select, .rpg-info, .rpg-sheet-back, .rpg-sheet');
    function pickAt(x: number, y: number) {
      const all = [...mine, ...foes], of = (u: Unit3D) => all.find((v) => v.u3 === u);
      const foeOk = (u: Unit3D) => { const v = of(u); return !!v && v.side === 'foe' && v.hp > 0; };
      const meOk = (u: Unit3D) => { const v = of(u); return !!v && v.side === 'me' && v.hp > 0 && (!!guardPick || !v.used); };
      const u = turn !== 'me' ? stage.pick(x, y)
        : guardPick ? stage.pick(x, y, meOk)
        : (picked || busy ? stage.pick(x, y, foeOk) : undefined) ?? stage.pick(x, y, (v) => foeOk(v) || meOk(v));
      return u && of(u);
    }
    page.onpointerdown = (e) => {
      if (!own(e)) return;
      downs.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now() });
      if (camOn) { fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { page.setPointerCapture(e.pointerId); } catch { /* fine */ } }
    };
    page.onpointermove = (e) => {
      const was = fingers.get(e.pointerId); if (!camOn || !was) return;
      const pts = [...fingers.values()], d0 = pts.length === 2 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0;
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.size === 1) stage.orbit(-(e.clientX - was.x) * 0.008, -(e.clientY - was.y) * 0.008);
      else if (fingers.size === 2 && d0 > 0) { const q = [...fingers.values()]; stage.orbit(0, 0, d0 / Math.max(1, Math.hypot(q[0].x - q[1].x, q[0].y - q[1].y))); }
    };
    const lift = (e: PointerEvent) => { fingers.delete(e.pointerId); if (e.type === 'pointercancel') downs.delete(e.pointerId); };
    page.onpointercancel = lift;
    view.onwheel = (e) => { if (!camOn) return; e.preventDefault(); stage.orbit(0, 0, Math.exp(e.deltaY * 0.0012)); };
    page.onpointerup = (e) => {
      lift(e);
      if (camOn) return; // while moving the camera, taps don't pick units
      // one press is one tap: a second "lift" for the same press (some phones send two) is ignored
      const down = downs.get(e.pointerId); if (!down) return; downs.delete(e.pointerId); const pressed = down.t;
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 24) return; // (a finger drifts a little on a tap)
      // only units this tap could act on can be tapped (a used or knocked-out teammate in front of an enemy
      // doesn't swallow the tap); with an attacker picked, enemies come first
      const f = pickAt(e.clientX, e.clientY);
      if (f) tap(f, false, pressed);
    };

    const RING = { ready: '#ffd84a', picked: '#ffffff', used: '#6a6a7a', target: '#ff4d5e', idle: '#ff4d5e' };
    function paint() {
      for (const f of [...mine, ...foes]) {
        const c = f.card!;
        ($('i', c) as HTMLElement).style.width = `${(f.hp / f.max) * 100}%`;
        const ready = turn === 'me' && f.side === 'me' && f.hp > 0 && !f.used && !busy;
        c.classList.toggle('dead', f.hp <= 0);
        c.classList.toggle('ready', ready);
        c.classList.toggle('used', f.side === 'me' && f.used && f.hp > 0);
        c.classList.toggle('picked', f === picked);
        c.classList.toggle('weak', f.weak > 0 && f.hp > 0);
        c.classList.toggle('strong', f.hp > 0 && [...mine, ...foes].some((r) => r.side === f.side && r.hp > 0 && r.u.abilities.includes('rally'))); // rally: yellow up arrows
        c.classList.toggle('buffed', f.hp > 0 && f.buff > 0); // a boss's buff: white up arrows (on top of rally)
        const ring = f.u3!.ring, m = ring.material as THREE.MeshBasicMaterial;
        m.color.set(f === picked ? RING.picked : f.side === 'foe' ? RING.target : ready ? RING.ready : RING.used);
        ring.visible = f.hp > 0 && (f.side === 'foe' ? turn === 'me' : true);
      }
      if (auto && turn === 'me' && !busy) autoSoon();
      banner.className = 'rpg-banner ' + turn;
      banner.innerHTML = auto && turn !== 'over' ? 'Auto mode' : acting && turn !== 'over' ? `${nm(acting[0])} attacking ${nm(acting[1])}` : turn === 'me' ? guardPick ? `Tap one of your units to give it <b>${GUARDS.find((g) => g.id === guardPick)!.name}</b>` : (picked ? `${nm(picked)}: tap an enemy to hit!` : 'Your turn · tap a teammate, then an enemy') : turn === 'foe' ? 'Enemy turn…' : '';
      fitBanner();
    }
    paint();

    const alive = (list: Fighter[]) => list.filter((f) => f.hp > 0);
    let busyAt = 0; // when the attack now playing started
    function tap(f: Fighter, byAuto = false, pressed = Infinity) {
      if (guardPick) { // the battle shop: put the bought protection on one of your units
        if (f.side !== 'me' || f.hp <= 0 || turn !== 'me' || busy) return;
        const g = GUARDS.find((x) => x.id === guardPick)!;
        if (f.guard) { ctx.audio.play('error'); pop(f, 'ALREADY GUARDED', 'miss'); return; }
        if (!ctx.inv.spend(g.price)) { ctx.audio.play('error'); guardPick = null; paint(); return; }
        guardUsed[g.id]++; guardPick = null; setGuard(f, g.id); ctx.audio.play('bless');
        pop(f, `${ICONS.blocking}${g.name.toUpperCase()}`, 'guard', -1.4); paint(); showCtl();
        return;
      }
      if (busy && turn === 'me' && !byAuto && f.hp > 0) { if (pressed >= busyAt) { if (f.side === 'me') { if (!f.used) queuedWho = queuedWho === f ? null : f; } else queued = f; } return; } // (only a new press, made after the attack began: never the press that started it) // an attack is still playing: do this tap right after it
      if (turn !== 'me' || busy || f.hp <= 0) return;
      if (auto && !byAuto) return; // auto is playing: pause it to take over
      if (f.side === 'me') { if (!f.used) { picked = picked === f ? null : f; ctx.audio.play('click'); paint(); } return; }
      const who = picked ?? alive(mine).find((m) => !m.used);
      if (!who) return;
      picked = null; who.used = true; busy = true; const at = busyAt = performance.now(); paint();
      let fin = false;
      const done = () => {
        if (fin) return; fin = true;
        busy = false; acting = null;
        if (!alive(foes).length) return end(true);
        if (alive(mine).every((m) => m.used)) { queued = queuedWho = null; turn = 'foe'; for (const m of mine) m.weak = 0; paint(); wait(enemyTurn, 500); } else {
          const q = queued, w = queuedWho; queued = queuedWho = null;
          if (w && w.hp > 0 && !w.used) picked = w; // the unit you picked while the last attack played
          paint(); if (q && q.hp > 0) tap(q); // exactly the enemy you tapped (never the one just attacked again)
        }
      };
      hit(who, f, done);
      // safety net: an attack that never reports back can't lock your taps for the rest of the battle
      setTimeout(() => { if (busy && busyAt === at && turn === 'me') done(); }, 15000);
    }

    // the auto player's choice: your strongest unit that hasn't attacked yet; it hits an enemy it can
    // knock out (the most dangerous such one), otherwise the most dangerous enemy left, weakest first on ties.
    function autoMove() {
      if (!auto || turn !== 'me' || busy) return;
      const who = alive(mine).filter((m) => !m.used).sort((a, b) => b.atk - a.atk)[0];
      const left = alive(foes);
      if (!who || !left.length) return;
      const ko = left.filter((f) => f.hp <= who.atk).sort((a, b) => b.atk - a.atk || a.hp - b.hp);
      const target = ko[0] ?? left.sort((a, b) => b.atk - a.atk || a.hp - b.hp)[0];
      picked = who; tap(target, true);
    }
    function autoSoon() { clearTimeout(autoTimer); if (auto && turn === 'me' && !busy) autoTimer = window.setTimeout(autoMove, 450 / speed); }

    // ---- the attack math (see Bag → Team → Info) ----
    // rally doesn't stack: +25% while at least one rallying unit on that side is still alive
    /** Last Defense: +25% dodge for every unit on a team while one of them with it is still standing (doesn't stack) */
    const defOf = (side: Fighter['side']) => [...mine, ...foes].some((f) => f.side === side && f.hp > 0 && f.u.abilities.includes('lastdefense')) ? LAST_DEFENSE : 0;
    const rallyBonus = (side: Fighter['side']) => [...mine, ...foes].some((f) => f.side === side && f.hp > 0 && f.u.abilities.includes('rally')) ? RALLY : 0;
    const chance = (pct: number) => Math.random() * 100 < pct;
    const has = (f: Fighter, ab: Ability) => f.u.abilities.includes(ab);
    /** armor right now: weakened units have 5% less */
    const armOf = (t: Fighter) => Math.max(0, t.u.armor - (t.weak > 0 ? 5 : 0));
    /** The Goblin (its own, not an ability) hits a lightly armored unit twice (0-15% armor) and a medium armored one three times (16-50%). */
    const hitsOf = (a: Fighter, t: Fighter) => {
      if (has(a, 'flurry')) return FLURRY_HITS; // Flurry: always 4 quick hits
      if (a.u.id !== 'goblin') return 1;
      const arm = armOf(t); return arm >= 16 && arm <= 50 ? 3 : arm <= 15 ? 2 : 1;
    };
    function roll(a: Fighter, t: Fighter, scale = 1) {
      // piercing (weapons and arrows) cuts through armor, unless the target is Blessed; Armor Piercing cuts through more
      const blessed = has(t, 'blessed'), pOn = has(a, 'piercing'), uOn = has(a, 'ultrapiercing');
      const pierce = pOn && !blessed, ultra = uOn && !blessed;
      const resist = (pOn || uOn) && blessed;
      const no = { dmg: 0, armor: 0, blocked: 0, pierced: false, ultra: false, soft: false, resist: false, spirit: false, spiritBoss: false, guard: '', dodged: false };
      const crit = chance(a.u.crit); // rolled first: the Boss Guard lets boss critical hits through
      const guarded = t.guard === 'dodge' && a.boss <= 1 ? 'NON-BOSS GUARD' : t.guard === 'crit' && a.boss > 1 && !crit ? 'BOSS GUARD' : t.guard === 'boss' ? 'BOSS GUARD+' : '';
      if (guarded) return { kind: 'miss' as HitKind, ...no, guard: guarded };
      // a miss (the attacker's miss chance) or a dodge (the target's dodging, +20% for each time a Skeleton revived); they add up
      const mr = Math.random() * 100, missP = a.u.miss;
      if (mr < missP) return { kind: 'miss' as HitKind, ...no };
      if (mr < missP + t.u.dodge + 20 * t.revivals + defOf(t.side)) return { kind: 'miss' as HitKind, ...no, dodged: true };
      let d = a.atk * (1 + rallyBonus(a.side)) * (1 - a.weak / 100) * scale; // rally boost (stacks on a boss buff, already in atk), weaken: 1-50% less (splash: half)
      const arm = armOf(t);
      if (!chance(a.u.leth)) d *= 1 - (1 + Math.random() * 69) / 100;  // not lethal: 1-70% weaker hit
      const soft = (pierce && arm <= 15) || (ultra && arm <= 50);
      if (soft) d *= ultra ? 1.7 : 1.5;                                 // piercing vs 0-15% armor: +50%; armor piercing vs 0-50% armor: +70%
      const spirit = has(t, 'spiritual') && (a.u.id === 'knight' || a.u.id === 'crossbowman');
      if (spirit) d *= 0.5;                                             // Spiritual: knights and crossbowmen only do half damage
      const spiritBoss = has(t, 'spiritual') && a.boss > 1;
      if (spiritBoss) d *= 0.8;                                         // Spiritual: bosses do 20% less damage to it
      if (blessed && a.boss > 1) d *= 0.85;                             // Blessed: bosses do 15% less damage to it
      if (crit) d *= 1.35 + Math.random() * 0.65;                       // critical: 35-100% more
      const armor = d * arm * (ultra ? 0.3 : pierce ? 0.5 : 1) / 100; d -= armor; // armor soaks a share (half as much vs piercing, 30% vs armor piercing)
      const block = chance(t.u.block); let blocked = 0;
      if (block) { blocked = d / 2; d -= blocked; }                     // block: half doesn't hurt
      const kind: HitKind = crit ? 'crit' : block ? 'block' : 'hit';
      return { kind, dmg: Math.max(1, Math.round(d)), armor: Math.round(armor), blocked: Math.round(blocked), pierced: pierce || ultra, ultra, soft, resist, spirit, spiritBoss, guard: '' };
    }

    // floating text over a unit; `row` stacks several lines (damage, then labels below it)
    function pop(f: Fighter, html: string, cls: string, row = 0, delay = 0, onTap?: () => void) {
      setTimeout(() => {
        if (!stage.units.length) return;
        const p = stage.screen(f.u3!, 1.9);
        const d = el('div', 'rpg-pop ' + cls, html);
        tags.append(d);
        // keep it on screen: longer/bigger popups are pushed in from the edges (they grow up to ~1.5x
        // while animating and float upward, so leave room for that too)
        const W = tags.clientWidth, H = tags.clientHeight, grow = /big|crit/.test(cls) ? 1.5 : 1.2, pad = 8;
        const half = (d.offsetWidth * grow) / 2, hh = d.offsetHeight * grow;
        const x = Math.min(Math.max(p.x, half + pad), W - half - pad);
        const y = Math.min(Math.max(p.y + row * 22, hh * 1.9 + pad), H - hh / 2 - pad);
        d.style.left = `${half * 2 + pad * 2 > W ? W / 2 : x}px`; d.style.top = `${y}px`;
        if (onTap) { d.style.pointerEvents = 'auto'; d.style.cursor = 'pointer'; d.onclick = (ev) => { ev.stopPropagation(); ctx.audio.play('click'); onTap(); }; }
        // tappable ones stay up longer; Broken Bone stays 5 seconds, the Poisonous Mystic Shell 3.3 seconds
        setTimeout(() => d.remove(), /\bbone\b|bone-label/.test(cls) ? 5000 : /\bshell\b|shell-label/.test(cls) ? 3300 : onTap ? 2600 : 1300);
      }, delay / speed);
    }
    const sfx = (n: SfxName, delay = 0) => { if (delay) setTimeout(() => ctx.audio.play(n), delay / speed); else ctx.audio.play(n); };

    function hit(a: Fighter, t: Fighter, done: () => void) {
      acting = [a, t]; paint();
      // Forage: a hurt Forager first runs off for a mushroom or some wood and heals back to full, then attacks
      if (has(a, 'forage') && a.hp > 0 && a.hp < a.max) {
        stage.forage(a.u3!, () => {
          const gain = a.max - a.hp; a.hp = a.max;
          pop(a, `${ICONS.forage}FORAGED`, 'forage', -1.4, 0); pop(a, `+${gain}`, 'heal'); paint();
        }, () => { if (turn === 'over' || !stage.units.length) { acting = null; done(); return; } strike(a, t, done); });
        return;
      }
      strike(a, t, done);
    }
    function strike(a: Fighter, t: Fighter, done: () => void) {
      let over = false; const then = () => { if (over) return; over = true; acting = null; done(); }; // (the turn goes on once, however the attack ends)
      if (has(a, 'mysticshell') && chance(shellChance(a.boss))) { // Poisonous Mystic Shell: always hits, 1-100 damage
        const dmg = 1 + Math.floor(Math.random() * 100);
        stage.shellThrow(a.u3!, t.u3!, () => {
          pop(t, `${ICONS.mysticshell}MYSTIC SHELL`, 'shell-label', -2.6);
          pop(t, `-${dmg}`, 'dmg big shell');
          a.dmg = (a.dmg ?? 0) + Math.min(t.hp, dmg);
          t.hp = Math.max(0, t.hp - dmg);
          if (t.hp <= 0) kill(a, t, 1);
          paint();
        }, then);
        return;
      }
      if (a.u.id === 'pirate') { // a battle cry every time a Pirate swings (just the words, no sound)
        const cry = PIRATE_CRIES[Math.floor(Math.random() * PIRATE_CRIES.length)];
        pop(a, cry, 'pirate-cry', -2.6, 0);
      }
      const hits = hitsOf(a, t);                       // Goblin: 1-3 hits
      const r = roll(a, t);
      const near = has(a, 'splash') ? around(t) : [];  // picked before the hit lands
      const behind = a.u.style === 'holy' ? behindOf(a, t) : undefined; // the Angel's shot goes on to the unit behind
      // the turn goes on once the attack's animation and every extra hit have finished
      let pending = 0, animDone = false;
      const finish = () => { if (animDone && pending === 0) then(); };
      stage.attack(a.u3!, t.u3!, a.u.style, r.kind, () => {
        land(a, t, r, false);
        if (has(a, 'brokenbone') && r.kind !== 'miss') for (let b = 0; b < BONES_PER_HIT; b++) if (chance(boneChance())) brokenBone(a, t); // every bone rolls on its own
        for (const n of near) {                         // splash: half damage, its own rolls, no weaken
          if (n.hp <= 0) continue;
          const rn = roll(a, n, 0.5);
          stage.splashHit(a.u3!, n.u3!, a.u.style, rn.kind);
          if (rn.kind !== 'miss') pop(n, 'SPLASH', 'splash', -1.4, 0);
          land(a, n, rn, true);
        }
        for (let k = 1; k < hits; k++) {                // Goblin/Flurry: the extra hits, each with its own roll
          pending++;
          wait(() => {
            if (t.hp > 0 && turn !== 'over' && stage.units.length) {
              const rk = roll(a, t);
              stage.splashHit(a.u3!, t.u3!, a.u.style, rk.kind);
              pop(t, has(a, 'flurry') ? `${ICONS.flurry}FLURRY x${k + 1}` : `GOBLIN HIT x${k + 1}`, 'pierce', -1.4, 0);
              land(a, t, rk, true);
              paint();
            }
            pending--; finish();
          }, 280 * k);
        }
        if (behind) {
          pending++;
          const rb = roll(a, behind);
          stage.passThrough(t.u3!, behind.u3!, rb.kind, () => {
            if (behind.hp > 0 && turn !== 'over') { pop(behind, `${ICONS.blessed}PASS THROUGH`, 'blessed', -1.4, 0); land(a, behind, rb, true); paint(); }
            pending--; finish();
          });
        }
        paint();
      }, () => { animDone = true; finish(); });
    }

    /** Enemies standing right next to t (front-row neighbours and the one just behind or in front). Spiritual units
     *  can't be splashed. */
    function around(t: Fighter) {
      return [...mine, ...foes].filter((f) => f !== t && f.side === t.side && f.hp > 0 && !has(f, 'spiritual') && f.u3!.home.distanceTo(t.u3!.home) < 3.7);
    }
    /** The unit standing behind t as seen from a (straight behind, or diagonally if a shot it diagonally). */
    function behindOf(a: Fighter, t: Fighter) {
      const d = t.u3!.home.clone().sub(a.u3!.home).setY(0).normalize();
      let best: Fighter | undefined, bd = Infinity;
      for (const f of alive(t.side === 'me' ? mine : foes)) {
        if (f === t) continue;
        const v = f.u3!.home.clone().sub(t.u3!.home).setY(0), along = v.dot(d);
        if (along < 0.5 || along > 6.5) continue;
        const perp = v.addScaledVector(d, -along).length();
        if (perp > 1.7) continue;
        if (along + perp * 2 < bd) { bd = along + perp * 2; best = f; }
      }
      return best;
    }

    /** Broken Bone: a black bone flies out of the hit. The first unit it touches (either team, even the Skeleton's
     *  own) takes 1000 damage. */
    const boneChance = () => { try { const v = Number(localStorage.getItem('sj.boneChance')); return v > 0 ? v : BONE_CHANCE; } catch { return BONE_CHANCE; } };
    function brokenBone(a: Fighter, t: Fighter) {
      pop(t, `${ICONS.brokenbone}BROKEN BONE!`, 'bone-label', -2.6, 0);
      stage.blackBone(t.u3!, (u) => {
        const f = [...mine, ...foes].find((x) => x.u3 === u);
        if (!f || f.hp <= 0 || turn === 'over') return;
        f.hp = Math.max(0, f.hp - 1000);
        sfx('crit'); pop(f, `${ICONS.brokenbone}BROKEN BONE`, 'bone-label', -2.6, 0); pop(f, '-1000', 'dmg big bone');
        if (f.hp <= 0) kill(a, f, 1);
        paint(); checkEnd();
      });
    }
    /** a side was wiped out outside of a normal attack (a black bone): the battle ends */
    function checkEnd() {
      if (turn === 'over') return;
      if (!alive(foes).length) end(true); else if (!alive(mine).length) end(false);
    }

    // Withdraw (top right, next to your coins): once you've knocked out at least 2 enemies, or your team is clearly
    // about to lose, you can leave the battle: you get nothing and lose nothing
    const downed = new Set<Fighter>();
    const withdraw = el('button', 'hb rpg-withdraw', 'Withdraw');
    withdraw.onclick = () => {
      if (turn === 'over' || (downed.size < 2 && !losing())) return;
      turn = 'over'; ctx.audio.play('close'); showMap(l.id);
    };
    /** clearly about to lose: hurt already, and at this rate their team knocks yours out at least 3x faster than yours does theirs */
    const losing = () => {
      const up = (list: Fighter[]) => list.filter((f) => f.hp > 0);
      const me = up(mine), them = up(foes); if (!me.length || !them.length) return false;
      const sum = (list: Fighter[], k: (f: Fighter) => number) => list.reduce((a, f) => a + k(f), 0);
      const myHp = sum(me, (f) => f.hp), myAtk = sum(me, (f) => f.atk), foeHp = sum(them, (f) => f.hp), foeAtk = sum(them, (f) => f.atk);
      if (myHp >= sum(mine, (f) => f.max)) return false; // nobody's been hurt yet
      return foeHp / Math.max(1, myAtk) > 3 * (myHp / Math.max(1, foeAtk));
    };
    const showWithdraw = () => {
      if ((downed.size < 2 && !losing()) || turn === 'over' || withdraw.isConnected) return;
      ov.append(withdraw);
      const O = ov.getBoundingClientRect(), M = money.getBoundingClientRect();
      withdraw.style.right = `${Math.round(O.right - M.left + 8)}px`;
      placeTop();
    };
    if (!online) { const wt = setInterval(() => { if (turn === 'over' || !lvTop.isConnected) { clearInterval(wt); return; } showWithdraw(); }, 500); } // (checks if you're clearly losing)
    /** coins (and gems) an enemy drops when it's knocked out: a Crazy Goblin 100 coins and 10 gems, an enemy at a
     *  higher level than normal more coins the higher it is (level 20: 14 coins) */
    function drop(t: Fighter, row: number) {
      if (t.dropped) return;
      // a multiplied enemy (higher level) drops more the more it's multiplied: coins, then gems and XP too
      const up = t.lvl && t.lvl.d > 0 && !t.lvl.fixed ? levelDrop(t.lvl) : { coins: 0, gems: 0, xp: 0 };
      const coins = (t.crazy ? CRAZY_COINS : 0) + up.coins, gems = (t.crazy ? CRAZY_GEMS : 0) + up.gems, xp = up.xp;
      if (!coins && !gems && !xp) return;
      // the coins are saved a moment later, not in the same frame the unit starts falling (saving is slow on phones)
      t.dropped = true; if (!seeAll()) setTimeout(() => { ctx.inv.earn(coins); if (gems) ctx.inv.earnGems(gems); if (xp) ctx.inv.addXp(xp); }, 300);
      sfx('coin', 200);
      pop(t, `<span class="mini-coin"></span>+${coins}${gems ? ` <span class="mini-gem"></span>+${gems}` : ''}${xp ? ` +${xp} XP` : ''}`, 'drop', row + 1, 350);
    }
    /** t was knocked out (by a, if anyone). */
    function kill(a: Fighter | null, t: Fighter, row: number) {
      stage.die(t.u3!); sfx('ko', 120); if (a) ko(a, t);
      if (t.side === 'foe' && !online) { downed.add(t); showWithdraw(); drop(t, row); }
      if (t.side === 'me' && !online) kos++; // Dangerous levels: units lost here (counted when the fight ends: leaving doesn't count)
      online?.onKo?.(alive(mine).length, alive(foes).length);
      if (has(t, 'rally') && !rallyBonus(t.side)) pop(t, `${ICONS.rally}RALLY ENDS`, 'rally-end', row, 300); // only when the last rallier falls
      if (t.boss > 1) rebuff(t);
      t.weak = 0;
      if (has(t, 'revival') && t.revivals < MAX_REVIVES) t.reviveAt = roundNo + REVIVE_ROUNDS; // on the 3rd new round, up to 3 times a battle
    }

    /** A full round (your turn, then the enemy's) ended. Revival: knocked-out Skeletons whose time has come get back
     *  up with full health, a little more light blue and glowing each time, and attacks on them miss 10% more (stacks). */
    let roundNo = 0;
    function roundEnded() {
      roundNo++;
      for (const f of [...mine, ...foes]) {
        if (f.hp > 0 || f.reviveAt === undefined || roundNo < f.reviveAt) continue;
        f.reviveAt = undefined; f.revivals++;
        f.hp = f.max; f.weak = 0; f.used = false;
        stage.revive(f.u3!, f.revivals); sfx('heal'); sfx('bless', 150);
        if (f.boss > 1) rebuff(f);
      }
    }

    /** One hit landing on t: damage, popups and the attacker's abilities. */
    function land(a: Fighter, t: Fighter, r: ReturnType<typeof roll>, splash: boolean) {
      if (r.kind === 'miss') { sfx(r.guard ? 'bless' : 'miss'); pop(t, r.guard ? `${ICONS.blocking}${r.guard}` : r.dodged ? 'DODGE' : 'MISS', r.guard ? 'guard' : r.dodged ? 'miss dodge' : 'miss'); return; }
      if (t.hp <= 0) return;
      const before = t.hp;
      t.hp = Math.max(0, t.hp - r.dmg);
      const dealt = before - t.hp;
      a.dmg = (a.dmg ?? 0) + dealt; // (Champions: who did the most damage)
      let row = 1;
      if (r.kind === 'crit') {
        sfx('crit');
        pop(t, `<span class="crit-word">CRITICAL!</span>`, 'crit-label', -2.6);
        pop(t, `-${r.dmg}`, 'dmg big');
      } else pop(t, `-${r.dmg}`, 'dmg');
      if (r.blocked) { sfx('block', 60); pop(t, `${ICONS.blocking}BLOCK ${r.blocked}`, 'block', row++, 80); }
      if (r.armor) { if (!r.blocked) sfx('armor', 60); pop(t, `${ICONS.armor}ARMOR ${r.armor}`, 'armor', row++, 140); }
      const blessed = has(t, 'blessed'), spiritual = has(t, 'spiritual');
      let shielded = false, spirit = r.spirit || r.spiritBoss;
      if (has(a, 'lifesteal') && dealt > 0 && a.hp > 0 && blessed) shielded = true;
      else if (has(a, 'lifesteal') && dealt > 0 && a.hp > 0) {
        const heal = Math.min(a.max - a.hp, Math.max(1, Math.round(dealt)));
        if (heal > 0) {
          a.hp += heal; stage.healFx(a.u3!); sfx('heal', 150);
          pop(a, `+${heal}`, 'heal', 0, 150);
        }
      }
      if ((has(a, 'weaken') || has(a, 'doubleweaken')) && t.hp > 0 && !splash) {
        if (blessed) shielded = true;
        else if (spiritual) spirit = true;           // Spiritual: can't be weakened
        else {
          // Weaken: 1-50% less damage and 5% less armor until the end of its next turn. Doesn't stack: a stronger
          // weaken replaces a weaker one, a weaker one changes nothing.
          const w = has(a, 'doubleweaken') ? 40 + Math.floor(Math.random() * 21) : 1 + Math.floor(Math.random() * 50); // Double Weaken: 40-60%
          stage.weakenFx(t.u3!); sfx('weaken', 200);
          if (w > t.weak) { t.weak = w; pop(t, `${ICONS.weaken}WEAKENED -${w}% · ARMOR -5%`, 'weak', row++, 220); }
          else pop(t, `${ICONS.weaken}WEAKEN -${w}% · STILL -${t.weak}%`, 'weak', row++, 220);
        }
      }
      if (r.resist) shielded = true;
      if (r.pierced) { sfx('pierce', 40); pop(t, r.ultra ? `${ICONS.ultrapiercing}ARMOR PIERCE${r.soft ? ' +70%' : ''}` : `${ICONS.piercing}PIERCE${r.soft ? ' +50%' : ''}`, 'pierce', row++, 60); }
      if (shielded) { stage.blessFx(t.u3!); sfx('bless', 200); pop(t, `${ICONS.blessed}BLESSED`, 'blessed', row++, 220); }
      if (spirit) { stage.blessFx(t.u3!); pop(t, `${ICONS.spiritual}SPIRITUAL${r.spirit ? ' ½' : r.spiritBoss ? ' -20%' : ''}`, 'spirit', row++, 240); }
      if (t.hp <= 0) kill(a, t, row++);
    }

    /** A boss fell: its team's buff drops to the strongest boss still standing (or ends). Health shrinks with it,
     *  keeping the same share of the bar. */
    function rebuff(dead: Fighter) {
      const side = dead.side === 'me' ? mine : foes;
      const buff = Math.max(0, ...alive(side).map((f) => (f.nb ? 0 : buffOf(f.boss))));
      let changed = false;
      for (const f of side) {
        if (f.boss > 1 || f.hp <= 0 || f.buff === buff) continue;
        const max = Math.max(1, Math.round(f.base.max * (1 + buff)));
        f.hp = Math.max(1, Math.round((f.hp * max) / f.max)); f.max = max; f.atk = Math.round(f.base.atk * (1 + buff)); f.buff = buff; changed = true;
        if (f.u3) stage.resizeUnit(f.u3, sizeOf(f, side)); // buffed units shrink back to normal when the buff ends
      }
      if (changed) pop(dead, buff ? `${ICONS.strong}BUFF +${Math.round(buff * 100)}%` : `${ICONS.strong}BUFF ENDS`, 'buff-end', 3, 380);
    }

    // a boss's buff shines at the start: white arrows on everyone it buffs
    setTimeout(() => {
      for (const side of [mine, foes]) {
        const b = side.filter((f) => f.boss > 1 && !f.nb).sort((a, c) => c.boss - a.boss)[0];
        if (!b || !side.some((f) => f.buff > 0)) continue;
        for (const f of side) if (f.buff > 0) stage.buffFx(f.u3!);
        pop(b, `${ICONS.strong}BOSS BUFF +${Math.round(buffOf(b.boss) * 100)}%`, 'buff', 1.2);
      }
    }, 900);

    // ralliers cheer at the start of the battle
    setTimeout(() => {
      let any = false;
      const shown = new Set<Fighter['side']>();
      for (const f of [...mine, ...foes]) if (f.u.abilities.includes('rally')) { any = true; stage.rallyFx(f.u3!); if (!shown.has(f.side)) { shown.add(f.side); pop(f, `${ICONS.rally}RALLY +25%`, 'rally', 0, 0); } } // +25% per team, not per rallier
      if (any) sfx('rally');
      // Last Defense: shown once over each team that defends its place, like the rally news
      const ld = new Set<Fighter['side']>();
      for (const f of [...mine, ...foes]) if (f.u.abilities.includes('lastdefense') && !ld.has(f.side)) { ld.add(f.side); pop(f, `${ICONS.lastdefense}LAST DEFENSE +${LAST_DEFENSE}% DODGE`, 'rally lastdef', any ? -1.4 : 0, 0); }
      // Battle Experienced: each starred unit shows its stars, after the Last Defense news if there was one
      [...mine, ...foes].filter((f) => f.stars).forEach((f, i) => pop(f, `${CHAMP_STAR.repeat(f.stars!)} BATTLE EXPERIENCED`, 'rally champ', (any ? -1.4 : 0) - (i % 2) * 1.6, ((ld.size ? 1300 : 0) + i * 1300) * speed)); // one after another (real seconds, whatever the battle speed)
    }, 500);

    function enemyTurn() {
      const queue = alive(foes);
      const step = () => {
        if (turn === 'over') return;
        const f = queue.shift();
        if (!f) { turn = 'me'; for (const m of mine) { m.used = false; setGuard(m, undefined); } for (const e of foes) e.weak = 0; roundEnded(); paint(); return; }
        if (f.hp <= 0) return step();
        const targets = alive(mine);
        // online the other team plays like a player: it finishes off a unit it can knock out (the strongest such one),
        // otherwise it goes after your weakest unit; on the map, enemies pick who to hit at random
        const pickT = () => {
          if (!online) return targets[Math.floor(Math.random() * targets.length)];
          const ko = targets.filter((t) => t.hp <= f.atk).sort((a, b) => b.atk - a.atk || a.hp - b.hp);
          return ko[0] ?? [...targets].sort((a, b) => a.hp - b.hp || b.atk - a.atk)[0];
        };
        hit(f, pickT(), () => {
          if (!alive(mine).length) return end(false);
          wait(step, 250);
        });
      };
      step();
    }

    function end(win: boolean) {
      if (turn === 'over') return;
      turn = 'over'; paint(); setQuit(null);
      if (online) { onlineQuit = null; setTimeout(() => { ctx.audio.jingle((online.watch ? !win : win) ? 'win' : 'lose'); online.onEnd(win); }, 900); return; } // (watching: your enemies are the right side) // Online RPG: the match screen takes over
      saveLast(l.id, win ? 'Won' : 'Lost');
      // Dangerous levels: a fight only counts once it's won or lost (going in and leaving doesn't)
      ctx.inv.lvStat(l.id, 'f', wonBefore); ctx.inv.lvStat(l.id, 'd', wonBefore, kos);
      if (win) ctx.inv.lvStat(l.id, 'w', wonBefore); // Dangerous levels: wins here too
      if (win) ctx.inv.champClear(l.id); // beating a level takes the stars off its Battle Experienced enemies
      const won = loadWon(); const first = win && !beaten(l);
      // the Portal Nemesis: once you've fought it (won or lost) its name and info aren't ??? any more
      if (foes.some((f) => f.u.secret) && !ctx.inv.seen.includes('nemesis')) { ctx.inv.seen.push('nemesis'); ctx.inv.save(); }
      // losing still gives 3 coins, and a 2% chance of 1 gem
      const reveal = seeAll(); // Reveal everything: no coins, gems, XP or items, and your progress isn't changed
      // enemies at a lower level than normal (divided) make a win worth less (the higher ones drop their own coins)
      const weaker = rewardScale(foes);
      const coins = reveal ? 0 : win ? Math.max(1, Math.round((first ? l.reward : Math.ceil(l.reward / 6)) * weaker)) : 3; // replays: a sixth
      const gems = reveal ? 0 : win ? Math.round((first ? l.gems : 0) * weaker) : Math.random() < (wonBefore ? 0.01 : 0.02) ? 1 : 0; // a loss on a level you've beaten: 1% for a gem
      if (!win) {
        ctx.inv.lvStat(l.id, 'l', wonBefore);
        // Champions: the enemy (not a boss) that did the most damage to your team may earn a star
        const top = foes.filter((f) => f.boss <= 1 && (f.dmg ?? 0) > 0).sort((a, b) => b.dmg! - a.dmg!)[0];
        if (top) ctx.inv.champWin(l.id, foes.indexOf(top), top.u.id);
      }
      if (!win) ctx.inv.encyWin(foes.map((f) => f.u.id), foes.map((f) => f.key!)); else ctx.inv.encyYouWin(foes.map((f) => f.u.id), foes.map((f) => f.key!));
      try { localStorage.setItem('sj.fought.' + l.id, '1'); } catch { /* fine */ } // a secret level's boss isn't ??? in its level info any more
      if (win && !reveal) { if (first && l.secret) saveSecret(l.secret); else if (first) { freshLevels = newlyOpen(won, l.id); saveWon([...won, l.id]); } }
      // secret boss rewards: the boss's gear and emotes (plus one extra accessory on very hard boss levels), once per
      // boss level; anything you already own isn't given again
      let prizes: Prize[] = [];
      if (win && !reveal && l.bosses && !l.secret && !ctx.inv.bossPrizes.includes(l.id)) {
        const extra = extraPrize(l, ctx.inv.acc);
        prizes = [...bossPrizes(l), ...(extra ? [extra] : [])].filter((p) => (p.kind === 'acc' ? ctx.inv.grantAcc(p.id, l.id) : ctx.inv.grantEmote(p.id)));
        ctx.inv.bossPrizes.push(l.id); ctx.inv.save();
      }
      // the Portal Nemesis drops its Portal Aura the first time you beat it
      if (win && !reveal && l.secret === 2 && ctx.inv.grantAcc(NEMESIS_PRIZE.id)) prizes.push(NEMESIS_PRIZE);
      if (win && !reveal && l.secret === 2) for (const p of NEMESIS_ITEMS) if (ctx.inv.grantAcc(p.id)) prizes.push(p); // and every black and purple item
      // very rarely a boss also drops a Jello (or rarer, Reflective) version of a random Shop accessory
      if (first && l.bosses && Math.random() < (Number(localStorage.getItem('sj.varDrop')) || VARIANT_BOSS_CHANCE)) {
        const v: AccVariant = Math.random() < 2 / 3 ? 'jello' : 'shiny';
        const pool = VARIANT_ACCS.filter((a) => a.variant === v && (a.copy ?? 1) === 1 && !ctx.inv.acc.includes(a.id));
        const pick = pool[Math.floor(Math.random() * pool.length)];
        if (pick && ctx.inv.grantAcc(pick.id, l.secret ? undefined : l.id)) prizes.push({ kind: 'acc', id: pick.id });
      }
      // losing can cost coins: a 35% chance of 10-40; lost to a team with a lower Estimated Level than your own
      // team: a 60% chance of more, the bigger the gap the more (up to x4, 25-75 coins before that)
      let lost = 0, weakerFoe = false;
      if (!win && !reveal) {
        // compared with the Estimated Level Difficulty including multiplied enemies (not the level's plain number)
        weakerFoe = myPow > 0 && foeEst > 0 && foeEst < myPow;
        if (weakerFoe) { if (Math.random() < 0.6) lost = Math.round((25 + Math.random() * 50) * Math.min(4, myPow / Math.max(1, foeEst))); }
        else if (Math.random() < 0.25) {
          lost = 5 + Math.floor(Math.random() * 16);
          // lost to a team above your own team's level: less, the higher it is (half at 2x your level, a quarter at 4x...)
          if (myPow > 0 && foeEst > myPow) lost = Math.max(1, Math.round(lost * myPow / foeEst));
        }
      }
      // player XP: more for harder levels, less for replays, a little even for losing
      const xp = reveal ? 0 : win ? Math.max(1, Math.round(xpFor(l, first) * weaker)) : 2;
      setTimeout(() => {
        ctx.audio.jingle(win ? 'win' : 'lose');
        const back = el('div', 'rpg-sheet-back');
        const sheet = el('div', 'rpg-sheet rpg-result ' + (win ? 'win' : 'lose'));
        const rewardBtn = `<p class="rpg-reward rpg-got"><span><span class="mini-coin"></span>+${coins} coins${gems ? ` · <span class="mini-gem"></span>+${gems} gem${gems === 1 ? '' : 's'}` : ''} · +${xp} XP</span>${win && weaker < 1 ? '<small class="rc-less">Less: some enemies were at a lower level</small>' : ''}</p>`;
        sheet.innerHTML = win
          ? reveal ? '<h2>Victory!</h2><p class="rpg-reward">Reveal everything is on: no rewards</p>' : `<h2>Victory!</h2>${rewardBtn}${first ? (l.secret === 1 ? '<p>Something stirs just below, behind the portal…</p>' : l.secret === 2 ? '<p>You beat the Portal Nemesis!</p>' : '<p>New levels revealed on the map!</p>') : ''}`
          : reveal ? '<h2>Defeated</h2><p>Your team was knocked out. Try again!</p>' : `<h2>Defeated</h2><p>Your team was knocked out. Try again!</p>${rewardBtn}${lost ? `<p class="rpg-coinloss"><span class="mini-coin"></span>−${lost} coins lost</p>` : ''}`;
        // the coins, gems and XP are yours as soon as this screen shows
        const got = sheet.querySelector<HTMLElement>('.rpg-got');
        if (got) {
          ctx.inv.earn(coins); if (gems) ctx.inv.earnGems(gems);
          if (lost) ctx.inv.lose(lost);
          const ups = xp ? ctx.inv.addXp(xp) : 0;
          ctx.audio.play('coin');
          if (ups > 0) got.insertAdjacentHTML('afterend', `<p class="rpg-lvup">Level up! You're now Lv ${ctx.inv.level} · +${20 * ups} coins · +${2 * ups} gems</p>`);
        }
        if (prizes.length) setTimeout(() => prizeReveal(ctx.audio, prizes), 900); // shows over the victory screen
        const row = el('div', 'rpg-row');
        const map = el('button', 'hb ' + (win ? 'pill-btn' : 'rpg-ghost'), 'Map');
        map.onclick = () => { ctx.audio.play('click'); showMap(l.id); };
        const team = () => { const b = el('button', 'hb pill-btn rpg-team', 'Team'); b.onclick = () => { ctx.audio.play('open'); ctx.openTeam(); }; return b; };
        const shop = () => { const b = el('button', 'hb pill-btn rpg-shopb', 'Shop'); b.onclick = () => { ctx.audio.play('open'); ctx.openShop(); }; return b; };
        // a win: Team on the left of Map, Shop on its right; a loss: Map, Try again, Team, Shop
        if (win) {
          const again = el('button', 'hb pill-btn rpg-retry', 'Retry'); again.onclick = () => { if (!myTeam().length) { ctx.audio.play('error'); return; } ctx.audio.play('join'); battle(l); };
          // Next: straight into the next level you can play but haven't beaten (no trip to the map)
          const nextLevel = () => {
            const w = loadWon(), vis = visible(w);
            const open = LEVELS.filter((x) => x.id > 0 && vis.has(x.id) && !w.includes(x.id) && !x.secret).sort((a, b) => a.id - b.id);
            return open.find((x) => x.id > l.id) ?? open[0];
          };
          const next = el('button', 'hb pill-btn rpg-next', 'Next');
          next.onclick = () => { const n = nextLevel(); if (!n) { ctx.audio.play('error'); showMap(l.id); return; } if (!myTeam().length) { ctx.audio.play('error'); return; } ctx.audio.play('join'); battle(n); };
          row.append(team(), map, shop(), again, next); // Retry: right of Shop; Next: right of Retry
        } else row.append(map);
        if (!win) {
          const again = el('button', 'hb pill-btn', 'Try again'); again.onclick = () => { if (!myTeam().length) { ctx.audio.play('error'); return; } ctx.audio.play('join'); battle(l); }; row.append(again);
          // change your team, then come back here to try again
          row.append(team(), shop());
        }
        // a plain green square in the top right corner: a win takes you to the map, a loss tries again
        const quick = el('button', 'hb rpg-quickretry'); quick.setAttribute('aria-label', win ? 'Map' : 'Try again');
        quick.onclick = win ? () => { ctx.audio.play('click'); showMap(l.id); } : () => { if (!myTeam().length) { ctx.audio.play('error'); return; } ctx.audio.play('join'); battle(l); };
        sheet.append(row, quick); back.append(sheet); ov.append(back);
      }, 700);
    }
  }
}

/** Encyclopedia, Dangerous levels: the 100 levels that hurt you most (each time you lost there counts as much as 10 of
 *  your units knocked out there), #1 the most dangerous, with each level's info. */
export function hardestPage(inv: Inventory) {
  const stats = inv.ency.hard ?? {};
  const rows = Object.entries(stats).map(([id, st]) => ({ l: levelById(+id) ?? secretLevel(+id), st })).filter((r): r is { l: Level; st: { f: number; l: number; d: number; w?: number; a?: { f: number; l: number; d: number; w: number } } } => !!r.l && r.st.l + r.st.d > 0)
    .sort((a, b) => b.st.l * 10 + b.st.d - (a.st.l * 10 + a.st.d) || b.st.l - a.st.l || b.l.est - a.l.est).slice(0, 100);
  if (!rows.length) return '<div class="stats-locked">Levels where you lose or have units knocked out show up here, the most dangerous first.</div>';
  const foes = (l: Level) => { const m = new Map<string, number>(); for (const [t, , b] of l.enemies) { const k = (UNIT_BY_ID.get(t)?.name ?? '???') + (b > 1 ? ` (Boss x${b})` : ''); m.set(k, (m.get(k) ?? 0) + 1); } return [...m].map(([n, c]) => (c > 1 ? `${n} x${c}` : n)).join(', '); };
  const champs = (l: Level) => { const c = inv.champsOf(l.id); return c.length ? ` · Battle Experienced: ${c.map((x) => `${UNIT_BY_ID.get(x.t)?.name ?? '???'} ${CHAMP_STAR.repeat(x.n)}`).join(', ')}` : ''; };
  return `<div class="hard-list">${rows.map(({ l, st }, i) => `<div class="hard-row${i < 3 ? ' top' + (i + 1) : ''}"><b class="hard-n">#${i + 1}</b><div class="hard-i">`
    + `<b>${lvTitle(l)}</b> · ${l.name}${areaName(l) === l.name ? '' : `, ${areaName(l)}`} · ${diffTag(l)}`
    + `<br>Estimated Level Difficulty: <b>Level ${l.est.toLocaleString()}</b>${l.bosses ? ` · ${SKULL}${l.bosses} boss${l.bosses > 1 ? 'es' : ''}` : ''} · Reward ${l.reward.toLocaleString()} coins${l.gems ? `, ${l.gems} gems` : ''}`
    + `<br><small>Enemies (${l.enemies.length}): ${foes(l)}${champs(l)}</small>`
    + `<br><span class="hard-st">${(st.w ?? 0) > 0 ? '<b class="hard-lock">Until you first beat it (locked):</b> ' : ''}Fought <b>${st.f}</b> · Lost <b class="lost">${st.l}</b> time${st.l === 1 ? '' : 's'} · <span class="won">Won <b>${st.w ?? 0}</b> time${(st.w ?? 0) === 1 ? '' : 's'}</span> · Your units knocked out: <b class="dead">${st.d}</b></span>`
    // after you first beat it: counted on their own, behind the + on the right
    + `<details class="hard-after"><summary title="After your first win">+</summary><span class="hard-st"><b>After your first win:</b> Fought <b>${st.a?.f ?? 0}</b> · Lost <b class="lost">${st.a?.l ?? 0}</b> · <span class="won">Won <b>${st.a?.w ?? 0}</b></span> · Your units knocked out: <b class="dead">${st.a?.d ?? 0}</b></span></details></div></div>`).join('')}</div>`;
}

export const rpgOpen = () => !!open;
/** set once you've played a secret level (beyond the portal) */
export const PLAYED_SECRET = 'sj.playedSecret';
/** played a purple (or dark purple) level: shows All Purple levels in the Encyclopedia */
export const PLAYED_PURPLE = 'sj.playedPurple';
/** A level's difficulty name: very high Estimated Level Difficulties get their own (1,001-5,000 Insane, purple; over 5,000 Deranged). */
const diffName = (l: Level) => (l.est > 5000 ? 'Deranged' : l.est > 1000 ? 'Insane' : l.difficulty);
const diffTag = (l: Level) => `<b class="rpg-diff ${diffName(l).toLowerCase()}">${diffName(l)}</b>`;
/** Player XP for winning a level: more for later levels, much less for a replay (the secret levels count as far past the last level). */
export function xpFor(l: Level, first: boolean) {
  if (l.xp !== undefined) return first ? l.xp : Math.max(l.xp ? 1 : 0, Math.round(l.xp / 10)); // set in the Level Editor
  const xid = l.secret ? (l.secret === 1 ? 1000 : 3000) : l.added || l.id >= CUSTOM_BASE ? Math.min(3000, Math.max(1, l.est)) : l.id; // a Level Editor level: by its estimated level
  return first ? 20 + 4 * xid : 2 + Math.round(0.4 * xid); // replays: about half what they were
}

/** Battle speeds, and the one you picked last (kept between battles). */
const SPEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], SPEED_KEY = 'sj.speed';

// ---- enemy levels ----
// Every normal enemy has its usual level. Now and then one turns up at another level, up to 1000 levels away: the
// further away, the rarer, exponentially. How far along the map the level is (t: 0 = the first level, 1 = the last)
// makes it both more common and bigger: on the first levels 6% of enemies roll and each extra level away keeps 30% of the
// odds; on the last levels 35% roll and each extra level away takes 10% off the
// odds, so 10, 20, even 50+ levels away turn up now and then. A higher level multiplies its health, its damage or both
// (3 levels up: x4); a lower one divides them (1 down: x1/2, 2 down: x1/3...).
const LEVEL_RANGE = 1000;
export interface LevelRoll { /** levels added (+) or taken away (-) */ d: number; level: number; mult: number; stat: 'hp' | 'atk' | 'both'; /** set in the Level Editor: no coin drop */ fixed?: boolean; }
/** the chance an enemy rolls, and how much each extra level away keeps of the odds, at map progress t (0-1) */
// rises very slowly at first, faster near the end of the map
/** How often a normal enemy turns up multiplied (or divided), by how far along the map its level is (t: 0 at the
 *  start, 1 at the far end): exponentially rarer near the start (0.3% there, 3% halfway, 30% at the end). How big the
 *  multiplier is: x1.1, x1.2 ... in steps of 0.1, each bigger one rarer; near the start mostly x1.1-x1.8, far away
 *  often x2-x10 or more. */
export const levelOdds = (t: number) => { const x = Math.min(1, Math.max(0, t)); return { chance: 0.3 * 100 ** (x - 1), scale: 0.4 + 3 * x ** 2.5 }; };
/** the chance a rolled multiplier comes out as exactly g (x1.1, x1.2 ...: rounded to 0.1) */
const multChance = (g: number, scale: number) => { const a = g <= 1.1001 ? 0 : g - 1.05, b = g - 0.95; return Math.exp(-a / scale) - Math.exp(-b / scale); };
/** A random number maker that always gives the same numbers for the same seed. */
/** changed to re-roll every level's multiplied enemies (2.1.5: re-rolled with the new, much rarer early odds) */
const ROLL_SALT = 2150;
export const __seeded = (seed: number) => seeded(seed + ROLL_SALT);
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
/** The chance an enemy turns up just like this in its spot: a boss or a Level Editor unit is always there; a normal
 *  one is at its usual level unless it rolls another; a rolled level is rarer the further away it is (and which of
 *  health, damage or both it multiplies is one of three); a Crazy Goblin is 10% a battle, shared by the goblins. */
/** Out of every enemy on every level (secret ones too), the share that is this unit at this level (same kind and same
 *  unit level; a boss counts only with the same boost). Counted once. */
let shares: Map<string, number> | null = null;
/** strength in bands (each band twice the last): a peasant with a bit more or less health (x0.7-x1.4) is still a plain peasant */
const kBand = (k: number) => Math.round(Math.log2(Math.max(1e-9, k)));
function unitShare(id: string, k: number, boss: number) {
  if (!shares) {
    shares = new Map(); let all = 0;
    for (const l of [...LEVELS, ...SECRET_LEVELS]) for (const [t, kk, b] of l.enemies) { const key = `${t}|${kBand(kk)}|${b > 1 ? b : 1}`; shares.set(key, (shares.get(key) ?? 0) + 1); all++; }
    for (const [key, n] of shares) shares.set(key, n / Math.max(1, all));
    shares.set('', 1 / Math.max(1, all)); // (one that's on no level, from the Level Editor: as rare as a single one)
  }
  return shares.get(`${id}|${kBand(k)}|${boss > 1 ? boss : 1}`) ?? shares.get('')!;
}
/** Battle Experienced: stars stay with an enemy on its level and build up each time you lose there (the enemy that
 *  hurt you most: 10% for its 1st star, then 5% a loss for the 2nd, 1% a loss for the 3rd). So the chance of an enemy
 *  having n stars: every star makes it rarer (x10 for the 1st, x20 more for the 2nd, x100 more for the 3rd). */
function starChance(n: number, _losses: number) {
  // each star makes it rarer, however often you've lost there: the 1st star is a 10% chance, the 2nd 5%, the 3rd 1%
  const k = [0.1, 0.05, 0.01]; let p = 1;
  for (let i = 0; i < Math.min(3, n); i++) p *= k[i];
  return p;
}
/** Estimated Rarity from the chance of meeting it: a plain common enemy (about 1 in 15) is ~47, 1 in 1,000 is 120 */
const rarityOf = (p: number) => Math.max(1, Math.round(40 * Math.log10(1 / Math.max(1e-300, p))));
function appearChance(f: { boss: number; lvl?: LevelRoll; crazy?: boolean }, t: number, goblins: number) {
  if (f.boss > 1 || f.lvl?.fixed) return 1;
  const o = levelOdds(t);
  let p = 1 - o.chance;
  if (f.lvl) { const g = f.lvl.mult >= 1 ? f.lvl.mult : 1 / f.lvl.mult; p = o.chance * multChance(Math.round(g * 10) / 10, o.scale) * 0.5 / 3; }
  if (f.crazy) p *= CRAZY_CHANCE / Math.max(1, goblins);
  return p;
}
/** The Estimated Level Difficulty with the enemies' rolled levels: the level's estimate plus how many levels stronger
 *  (or weaker) the rolled team scores than the normal one (a health or damage multiplier counts as that much more
 *  health, both as both). Worked out in the background (no freeze). */
async function estWithAsync(l: Level, foes: { u: UnitDef; k: number; boss: number; lvl?: LevelRoll; stars?: number; crazy?: boolean; max?: number }[]) {
  const base = foes.map((f) => [f.u.id, f.k, f.boss] as Foe);
  const adj = foes.map((f) => [f.u.id, f.k * (!f.lvl ? 1 : f.lvl.stat === 'both' ? f.lvl.mult ** 2 : f.lvl.mult) * (f.crazy && f.max ? f.max / Math.max(1, f.max - CRAZY_HP) : 1), f.boss, 0, f.stars ?? 0] as Foe); // a Crazy Goblin's +300 health counts too // Battle Experienced stars count too
  const [a, b] = await Promise.all([teamPowerAsync(base), teamPowerAsync(adj)]);
  return a > 0 ? Math.max(1, Math.round(l.est + (b - a))) : l.est;
}
/** % with enough decimals to show small chances (0.001%) */
const fmtPct = (p: number) => { const v = p * 100; if (v >= 10) return `${Math.round(v)}%`; if (v >= 1) return `${+v.toFixed(1)}%`; const d = Math.min(12, Math.max(2, 1 - Math.floor(Math.log10(v)))); return `${+v.toFixed(d)}%`; };
/** "1 in N" */
const fmtOneIn = (p: number) => { const n = 1 / Math.max(1e-300, p); return n < 10 ? String(+n.toFixed(1)) : n < 1e15 ? Math.round(n).toLocaleString() : n.toExponential(2); };
/** How much a win is worth with these enemies (1 = full): every enemy at a lower level than normal (divided) takes
 *  its share off, the weaker the more (both health and damage divided counts fully, only one of them half). */
function rewardScale(foes: { lvl?: LevelRoll; boss: number }[]) {
  if (!foes.length) return 1;
  const share = foes.map((f) => (!f.lvl || f.lvl.d >= 0 || f.lvl.fixed ? 1 : f.lvl.stat === 'both' ? f.lvl.mult : Math.sqrt(f.lvl.mult)));
  return Math.max(0.2, share.reduce((a, b) => a + b, 0) / foes.length);
}
export function rollLevel(t = 0, rand = Math.random): LevelRoll | null {
  const o = levelOdds(t);
  const chance = (() => { try { const v = Number(localStorage.getItem('sj.lvChance')); return v > 0 ? v : o.chance; } catch { return o.chance; } })(); // testing hook, like sj.crazy
  if (rand() >= chance) return null;
  // how much: 1.1, 1.2, 1.3 ... (steps of 0.1), each step rarer (an exponential spread, wider far along the map)
  const g = Math.min(LEVEL_RANGE, Math.max(1.1, Math.round((1 - Math.log(1 - rand()) * o.scale) * 10) / 10));
  const up = rand() < 0.5, x = rand();
  return { d: up ? +(g - 1).toFixed(1) : -(+(g - 1).toFixed(1)), level: up ? g : 1 / g, mult: up ? g : 1 / g, stat: x < 1 / 3 ? 'hp' : x < 2 / 3 ? 'atk' : 'both' };
}
const LV_STAT = { hp: 'health', atk: 'damage', both: 'health & damage' } as const;
const LV_SHORT = { hp: 'HP', atk: 'DMG', both: 'HP+DMG' } as const;
/** x3, x1.2, x1/2, x1/1.5… */
const fmtMult = (m: number) => (m >= 1 ? String(+m.toFixed(2)) : `1/${+(1 / m).toFixed(2)}`);
const savedSpeed = () => { try { return Number(localStorage.getItem(SPEED_KEY)) || 1; } catch { return 1; } };

/** A small pixel skull (bosses). */
const SKULL = `<span class="skull">${ICONS.skull}</span>`;
