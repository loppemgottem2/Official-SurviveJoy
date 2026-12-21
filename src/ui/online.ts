// Online RPG (the trophy dot next to the portal; unlocked once every level on the map is beaten).
// Two ways to play with another player in your server, within 100 levels of you:
//  - PvP: each of you fights the other's team (their units, played by the computer), two rounds. You're paid for
//    each round you win, more for a higher level opponent.
//  - Enemy Builder: one player builds the enemies (in the real level, with Enemy Coins: bosses, effects, higher
//    levels and rarer units cost more), the other waits, then fights them. If the enemies win, the builder gets coins
//    and Enemy Coins back (less if they took long to build); if they lose, the fighter gets coins and the builder nothing.
//    Building too long ends the match.
// It all goes over direct messages between the two players (kinds starting "orp"):
//   orpq/orpi (who can play) · orpinv (invite) → orpacc / orpdec · orprnd (a PvP round's result) · orpquit (left)
//   orplay (the builder's enemies) · orpko (the fight so far) · orpend (the fight's result) · orptime (too slow)
import type { Inventory } from '../inventory';
import type { Audio } from '../audio';
import type { Level } from '../rpgmap';
import { cropOf, churchZone, LEVELS } from '../rpgmap';
import { unitAttrs } from './unitStats';
import type { FoeSpec, OnlineFight } from './rpg';
import { UNITS, UNIT_BY_ID, UnitDef, defOf } from '../units';
import { ABILITY_NAME } from './unitStats';
import { teamPowerAsync } from '../teamSim';
import { BattleStage } from '../battle3d';
import { thumbs } from '../thumbs';
import { encodeSkin } from '../skin';
import { el, modal } from './hud';
import { ICONS } from './icons';

/** a little pixel trophy */
export const TROPHY = '<svg class="trophy" viewBox="0 0 12 12" shape-rendering="crispEdges"><path fill="#ffd84a" d="M3 1h6v5H8v1H7v2H5V7H4V6H3zM1 2h2v1H2v1h1v1H1zM9 2h2v3H9V4h1V3H9zM4 9h4v1H4z"/><path fill="#fff6b0" d="M4 2h1v3H4z"/><path fill="#c08a10" d="M3 10h6v1H3z"/></svg>';
/** the green, gross-looking Enemy Coin */
export const ECOIN = '<span class="e-coin"></span>';

export interface OnlineCtx {
  inv: Inventory; audio: Audio; toast(m: string): void;
  online(): { id: string; name: string }[];
  dm(to: string, d: Record<string, unknown>): void;
  /** Online RPG is unlocked (every level beaten) */
  unlocked(): boolean;
  /** in a fight right now (invites are turned down) */
  busy(): boolean;
  /** opens the RPG screen (if it isn't open) on the Online RPG page */
  enter(): void;
}
export interface OnlineHost {
  inv: Inventory; audio: Audio; overlay: HTMLElement;
  page(cls: string): HTMLElement;
  map(): void;
  team(): UnitDef[];
  arenas(): Level[];
  fight(arena: Level, foes: FoeSpec[], o: OnlineFight): void;
}

const LEVEL_RANGE = 100, INVITE_SECS = 20, MAX_ENEMIES = 6, START_ECOINS = 250;
/** building: full reward up to BUILD_FULL seconds, then less and less; at BUILD_MAX the match ends */
const BUILD_FULL = 100, BUILD_MAX = 160;
/** the boss boost and the level multiplier go from x1 to x100 */
const MAX_MULT = 100;
const clampMult = (v: unknown) => Math.max(1, Math.min(MAX_MULT, Math.round(Number(v) * 10) / 10 || 1)); // (x1.5 and such too)
const RARITY_COST: Record<string, number> = { common: 10, uncommon: 20, rare: 40, legendary: 80 };
const MAX_FX = 4, LD_COST = 42;
/** what each effect costs: the better it is, the more */
const FX_COST: Record<string, number> = { lifesteal: 90, rally: 70, weaken: 50, blessed: 60, piercing: 40, splash: 70, mysticshell: 30, spiritual: 60, ultrapiercing: 70, brokenbone: 40, revival: 120, forage: 60, doubleweaken: 90, flurry: 110 };
const fxCost = (a: string) => FX_COST[a] ?? 60;
/** some units cost a bit more than their rarity says */
const UNIT_EXTRA: Record<string, number> = { pirate: 15, forager: 15, skeleton: 15, goblin: 15, farmer: 5 };
const FX = Object.keys(ABILITY_NAME).filter((a) => a !== 'lastdefense') as (keyof typeof ABILITY_NAME)[];
/** what one enemy costs in Enemy Coins: its rarity, times its boss boost and its level, plus each effect */
/** what one enemy costs in Enemy Coins: its rarity, times its boss boost and its level (less if the level only
 *  multiplies health or only damage), times its Battle Experienced stars, plus each effect and Last Defense */
export const specCost = (s: FoeSpec) => Math.round(((RARITY_COST[UNIT_BY_ID.get(s.t)?.rarity ?? 'common'] ?? 10) + (UNIT_EXTRA[s.t] ?? 0)) * (s.boss ?? 1) * (s.lvx ?? 1) ** 0.875 * ((s.lvx ?? 1) > 1 && s.st && s.st !== 'both' ? 0.6 : 1) * (1 + 0.3 * (s.stars ?? 0))
  + (s.add ?? []).reduce((a, x) => a + fxCost(x), 0) + (s.ld ? LD_COST : 0));
/** for the strength sum: the level multiplier on both stats counts squared, on one stat once */
const simOf = (l: FoeSpec[]) => l.map((s): [string, number, number, number, number] => [s.t, (s.lvx ?? 1) ** (s.st && s.st !== 'both' ? 1 : 2), s.boss ?? 1, 0, s.stars ?? 0]);
/** how fair a win was (Enemy Builder): a weaker, cheaper team that still wins earns more; one far stronger than the
 *  fighter's team, or that cost a lot, earns less, and a big overkill even loses Enemy Coins. r = strength compared to
 *  theirs, c = coins spent compared to what their team is worth. 1 = normal, up to 2, down to -1. */
export const fairK = (pow: number, theirPow: number, cost: number) => {
  if (!theirPow) return 1;
  const r = pow / theirPow, c = cost / (theirPow * 4 + 40);
  return Math.round(Math.max(0.1, Math.min(2, 2.5 - 0.9 * r - 0.6 * c)) * 100) / 100; // (far too strong: just a small reward)
};
/** Home ground: every enemy is a kind that lives in this place's part of the map (it's on that area's levels): the
 *  whole enemy team gets +5 health */
const HOME_HP = 5;
const homeOf = (arena: Level, list: FoeSpec[]) => {
  if (!list.length) return false;
  const kinds = new Set<string>(); for (const l of LEVELS) if (l.area === arena.area && !l.secret && l.id > 0) for (const [t] of l.enemies) kinds.add(t);
  return list.every((x) => kinds.has(x.t));
};
const timeK = (secs: number) => (secs <= BUILD_FULL ? 1 : Math.max(0.4, 1 - (0.6 * (secs - BUILD_FULL)) / (BUILD_MAX - BUILD_FULL)));
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const mmss = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
const BUILDABLE = () => UNITS.filter((u) => !u.secret);
/** Online RPG pays less than it used to, and a match against an offline bot pays half of one against a real player */
const ONLINE_K = 0.6, BOT_K = 0.5;
const payK = (m: Match) => ONLINE_K * (isBot(m.peer) ? BOT_K : 1);

/** a unit spec from a message, checked (build: only what the Enemy Builder can make; otherwise a player's own unit) */
function okSpec(x: unknown, build: boolean): FoeSpec | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>, u = UNIT_BY_ID.get(String(o.t));
  if (!u || u.secret) return null;
  if (!build) return { t: u.id, s: o.s === true };
  const boss = clampMult(o.boss), lvx = clampMult(o.lvx), st = o.st === 'hp' || o.st === 'atk' ? o.st : 'both', stars = 0, ld = o.ld === true;
  const add = Array.isArray(o.add) ? [...new Set(o.add.map(String).filter((a) => (FX as string[]).includes(a)))].slice(0, MAX_FX) : [];
  return { t: u.id, boss, lvx, add, st, stars, ld };
}
const okList = (x: unknown, build: boolean) => (Array.isArray(x) ? x.slice(0, MAX_ENEMIES).map((y) => okSpec(y, build)).filter((y): y is FoeSpec => !!y) : []);

type Mode = 'pvp' | 'build' | 'fight';
interface Match {
  id: string; mode: 'pvp' | 'build'; /** what I do */ role: 'pvp' | 'builder' | 'fighter';
  peer: string; name: string; lvl: number; arena: number; at: number; done: boolean;
  /** the other player's team (PvP, or the fighter's team the builder builds against) */ them: FoeSpec[];
  round: number; mine: (boolean | undefined)[]; theirs: (boolean | undefined)[];
  /** builder: my enemies, what they cost, their strength, how long I took */ layout: FoeSpec[]; cost: number; power: number; secs: number; /** the fighter's team strength */ theirPow?: number;
  /** the fight so far (builder watching): fighter's units left, enemies left */ prog?: [number, number];
  /** Team Levels (strength of the units alone): mine and theirs (PvP) */ myLv?: number; themLv?: number;
}
let C: OnlineCtx | null = null, H: OnlineHost | null = null, M: Match | null = null;
let outgoing: { id: string; to: string; mode: Mode; timer: number } | null = null;
let tick = 0; // the one timer of the page on screen
let cleanup: (() => void) | null = null; // what the page on screen must let go of (the builder's 3D view)
const peers = new Map<string, { lvl: number; unl: boolean; busy: boolean; team: number }>();
let redraw: (() => void) | null = null;

export function initOnline(c: OnlineCtx) { C = c; }
const myTeamSpecs = (): FoeSpec[] => C!.inv.team.map((uid) => C!.inv.units.find((u) => u.uid === uid)).filter(Boolean).map((u) => ({ t: u!.type, s: !!u!.shiny }));
const busyNow = () => !!M || !!outgoing || C!.busy();
const nameOf = (id: string) => C?.online().find((o) => o.id === id)?.name ?? 'Player';
const send = (d: Record<string, unknown>) => { if (!M) return; if (isBot(M.peer)) botHears({ ...d, id: M.id }); else C?.dm(M.peer, { ...d, id: M.id }); };
const stopTick = () => { clearInterval(tick); tick = 0; const f = cleanup; cleanup = null; f?.(); };

/** Direct messages about Online RPG; returns true if it was one. */
export function handleOnlineDm(from: string, d: Record<string, unknown>): boolean {
  if (!C || typeof d.k !== 'string' || !d.k.startsWith('orp')) return false;
  const inv = C.inv, mine = M && M.peer === from && M.id === d.id;
  switch (d.k) {
    case 'orpq': C.dm(from, { k: 'orpi', lvl: inv.level, unl: C.unlocked(), busy: busyNow(), team: inv.team.length }); break;
    case 'orpi': peers.set(from, { lvl: Math.max(1, Math.round(Number(d.lvl)) || 1), unl: d.unl === true, busy: d.busy === true, team: Number(d.team) || 0 }); redraw?.(); break;
    case 'orpinv': invited(from, d); break;
    case 'orpdec': if (outgoing && outgoing.id === d.id) { clearTimeout(outgoing.timer); outgoing = null; C.audio.play('error'); C.toast(`${nameOf(from)} ${d.why === 'busy' ? 'is busy right now' : d.why === 'team' ? "has no team to fight with" : d.why === 'locked' ? "hasn't unlocked Online RPG" : d.why === 'range' ? 'is too far from your level' : 'said no'}`); redraw?.(); } break;
    case 'orpacc': {
      if (!outgoing || outgoing.id !== d.id || outgoing.to !== from) break;
      clearTimeout(outgoing.timer); const mode = outgoing.mode; outgoing = null;
      const lvl = Math.max(1, Math.round(Number(d.lvl)) || 1);
      M = newMatch(String(d.id), mode === 'pvp' ? 'pvp' : 'build', mode === 'pvp' ? 'pvp' : mode === 'build' ? 'builder' : 'fighter', from, lvl, Number(d.arena) || 0, okList(d.team, false));
      if (C.busy() || !H) { C.dm(from, { k: 'orpquit', id: M.id }); M = null; break; } // (started a fight meanwhile)
      C.audio.play('join'); begin(); break;
    }
    case 'orpquit': if (mine && !M!.done) theyLeft(); break;
    case 'orprnd': if (mine && M!.mode === 'pvp') { const r = Number(d.round); if (r === 0 || r === 1) { M!.theirs[r] = d.win === true; if (!pvpBusy) pvpStep(); } } break;
    case 'orplay': if (mine && M!.role === 'fighter' && !M!.layout.length && !M!.done) { const l = okList(d.foes, true); if (l.length) { M!.layout = l; M!.secs = Number(d.secs) || 0; M!.arena = Number(d.arena) || M!.arena; fightLayout(); } } break;
    case 'orpko': if (mine && M!.role === 'builder') { M!.prog = [Number(d.m) || 0, Number(d.f) || 0]; redraw?.(); } break;
    case 'orpend': if (mine && M!.role === 'builder' && !M!.done) buildResult(d.win !== true); break;
    case 'orptime': if (mine && M!.role === 'fighter' && !M!.done) tooSlow(); break;
  }
  return true;
}
/** a player left your server */
export function onlinePeerLeft(id: string) {
  peers.delete(id); redraw?.();
  if (outgoing?.to === id) { clearTimeout(outgoing.timer); outgoing = null; redraw?.(); }
  if (M && M.peer === id && !M.done) theyLeft();
}
/** the RPG screen was closed: leaving any match */
export function onlineClosed() {
  botStop(); stopTick(); pvpBusy = false; redraw = null; H = null;
  if (M && !M.done) send({ k: 'orpquit' });
  M = null;
  if (outgoing) { clearTimeout(outgoing.timer); outgoing = null; }
}
/** the X on an Online RPG page: in a match, asks before leaving it (true = handled) */
export function onlineBack(): boolean {
  if (!H) return false;
  if (!M || M.done) { M = null; stopTick(); redraw = null; H.map(); return true; }
  const h = H, { body, close, card } = modal('LEAVE MATCH?', undefined, 'small leave-ask');
  (card.parentElement as HTMLElement).style.zIndex = '80';
  body.innerHTML = `<p class="leave-q">Leave the match with <b>${esc(M.name)}</b>?<br>You get nothing for it.</p>`;
  const row = el('div', 'leave-row'), stay = el('button', 'hb pill-btn leave-stay', 'Stay'), go = el('button', 'hb pill-btn leave-go', 'Leave');
  stay.onclick = () => { h.audio.play('click'); close(); };
  go.onclick = () => { close(); h.audio.play('close'); if (M && !M.done) send({ k: 'orpquit' }); botStop(); M = null; stopTick(); hub(); };
  row.append(stay, go); body.append(row);
  return true;
}

function newMatch(id: string, mode: 'pvp' | 'build', role: Match['role'], peer: string, lvl: number, arena: number, them: FoeSpec[]): Match {
  pvpBusy = false; // (a countdown from a match you left must never block the new one: that left it stuck on "Starting…")
  return { id, mode, role, peer, name: nameOf(peer), lvl, arena, at: Date.now(), done: false, them, round: 0, mine: [], theirs: [], layout: [], cost: 0, power: 0, secs: 0 };
}

// ---------------- offline opponents (bots) ----------------
// A bot plays the other side of a match on this device: it answers exactly like another player's game would (through
// handleOnlineDm), so every mode works the same. Its team is picked to be about as strong as yours.
const BOT = 'bot:';
const isBot = (id: string) => id.startsWith(BOT);
const BOT_NAMES = ['Rusty Bot', 'Captain Clank', 'Sir Bolts', 'Gearbeard', 'Tin Tactician', 'Old Sprocket'];
let botTeam: FoeSpec[] = [], botPow = 1, myPowNow = 1, botTimers: number[] = [];
const botLater = (fn: () => void, ms: number) => { botTimers.push(window.setTimeout(fn, ms)); };
const botStop = () => { botTimers.forEach(clearTimeout); botTimers = []; };
/** the bot's answer arrives as if from the other player */
const botSays = (d: Record<string, unknown>) => { if (M && isBot(M.peer)) handleOnlineDm(M.peer, { ...d, id: M.id }); };
/** a chance to win from two strengths (the stronger side usually, not always, wins) */
const winChance = (a: number, b: number) => { const x = Math.max(1, a) ** 1.5, y = Math.max(1, b) ** 1.5; return x / (x + y); };
/** A random team about as strong as `target` (a few tries, the closest kept); `boss`: it may have a boss. */
async function botMake(target: number, size: number, boss: boolean, fewer = false): Promise<{ team: FoeSpec[]; pow: number }> {
  const pool = BUILDABLE(); let best: { team: FoeSpec[]; pow: number } | null = null;
  const goal = target * (0.85 + Math.random() * 0.3);
  // PvP: mostly as many units as your team; sometimes fewer (even just 1), sometimes more (even the most there can be)
  const r = Math.random(), more = Math.max(0, MAX_ENEMIES - size);
  const pvpN = r < 0.65 || (r >= 0.85 && !more) ? size : r < 0.8 ? Math.max(1, size - 1 - Math.floor(Math.random() * Math.max(1, size - 1))) : r < 0.85 ? 1 : Math.random() < 0.4 ? MAX_ENEMIES : size + 1 + Math.floor(Math.random() * more);
  for (let i = 0; i < 10; i++) {
    const n = Math.max(1, Math.min(MAX_ENEMIES, fewer ? pvpN : size + (Math.random() < 0.3 ? 1 : 0) - (Math.random() < 0.3 ? 1 : 0)));
    const team: FoeSpec[] = Array.from({ length: n }, () => ({ t: pool[Math.floor(Math.random() * pool.length)].id }));
    // (a PvP bot's team is like a player's: plain units at their normal level; only a bot that builds enemies adds bosses and levels)
    if (boss && Math.random() < 0.4) team[0].boss = 2 + Math.floor(Math.random() * 2);
    if (boss && Math.random() < 0.3) team[team.length - 1].lvx = 2;
    const pow = await teamPowerAsync(simOf(team));
    if (!best || Math.abs(Math.log(pow / goal)) < Math.abs(Math.log(best.pow / goal))) best = { team, pow };
  }
  return best!;
}
/** what the bot does with a message from you */
function botHears(d: Record<string, unknown>) {
  const m = M; if (!m || !isBot(m.peer)) return;
  if (d.k === 'orpquit' || d.k === 'orpend') { botStop(); return; }
  if (d.k === 'orplay') { // you built its enemies: it fights them for real, and you watch (its team on the left, your enemies on the right)
    const foes = okList(d.foes, true), arena = Number(d.arena) || m.arena;
    botLater(() => {
      if (M !== m || m.done || !H) return;
      H.fight(arenaOf(arena), foes, {
        title: `${esc(m.name)} vs your enemies`, team: botTeam, watch: true, home: homeOf(arenaOf(arena), foes),
        onKo: (a, b) => { m.prog = [a, b]; },
        onEnd: (win) => { if (M === m && !m.done) buildResult(!win); },
        onQuit: () => { if (M !== m) return; m.done = true; botStop(); M = null; hub(); },
      });
    }, 700);
  }
}
/** PvP: the bot plays its own round (against your team) and says how it went, a little later */
function botRound(r: number) { botLater(() => botSays({ k: 'orprnd', round: r, win: Math.random() < winChance(botPow, myPowNow) }), 7000 + Math.random() * 9000); }
/** Starts a match against a bot (no invite needed). */
async function vsBot(mode: Mode) {
  const c = C!, h = H!; if (busyNow()) { if (!M) hub(mode); return; }
  botStop();
  const mine = myTeamSpecs(); myPowNow = mine.length ? await teamPowerAsync(simOf(mine)) : 1;
  const lvl = Math.max(1, c.inv.level + Math.round((Math.random() - 0.5) * 20));
  const id = 'b' + Math.random().toString(36).slice(2, 9), arenas = h.arenas(), arena = arenas[Math.floor(Math.random() * arenas.length)]?.id ?? 1;
  const peer = BOT + id, name = BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)];
  const made = await botMake(myPowNow, Math.max(1, mine.length || 3), mode === 'fight', mode === 'pvp');
  botTeam = made.team; botPow = made.pow;
  if (busyNow() || !H) { if (H && !M) hub(mode); return; }
  const role: Match['role'] = mode === 'pvp' ? 'pvp' : mode === 'build' ? 'builder' : 'fighter';
  M = newMatch(id, mode === 'pvp' ? 'pvp' : 'build', role, peer, lvl, arena, mode === 'fight' ? [] : botTeam);
  M.name = name + ' (offline)';
  c.audio.play('join');
  if (mode === 'pvp') { botRound(0); botRound(1); }
  if (mode === 'fight') { const secs = 2 + Math.floor(Math.random() * 6); botLater(() => botSays({ k: 'orplay', foes: botTeam, secs, arena }), 900 + Math.random() * 900); } // (a bot builds almost at once)
  begin();
}

// ---------------- invites ----------------
function invited(from: string, d: Record<string, unknown>) {
  const c = C!, id = String(d.id), lvl = Math.max(1, Math.round(Number(d.lvl)) || 1);
  const theirRole = String(d.role), mode: Mode = theirRole === 'pvp' ? 'pvp' : theirRole === 'builder' ? 'fight' : 'build'; // (what I'd do)
  const no = (why: string) => c.dm(from, { k: 'orpdec', id, why });
  if (busyNow()) return no('busy');
  if (!c.unlocked()) return no('locked');
  if (Math.abs(lvl - c.inv.level) > LEVEL_RANGE) return no('range');
  if (mode !== 'build' && !c.inv.team.length) return no('team');
  const them = okList(d.team, false), arena = Number(d.arena) || 0;
  const what = mode === 'pvp' ? 'a PvP battle (2 rounds)' : mode === 'fight' ? 'fight the enemies they build' : 'build enemies for them to fight';
  const { body, close, card } = modal('ONLINE RPG', () => { clearTimeout(t); if (!answered) no('no'); }, 'small online-ask');
  (card.parentElement as HTMLElement).style.zIndex = '90';
  body.innerHTML = `<p class="leave-q">${TROPHY}<br><b>${esc(nameOf(from))}</b> (Lv ${lvl}) wants you to <b>${what}</b>!</p>`;
  let answered = false;
  const row = el('div', 'leave-row'), nope = el('button', 'hb pill-btn leave-go', 'No thanks'), yes = el('button', 'hb pill-btn leave-stay online-yes', 'Play!');
  nope.onclick = () => { c.audio.play('click'); close(); };
  yes.onclick = () => {
    answered = true; close();
    if (busyNow()) { no('busy'); return; }
    M = newMatch(id, mode === 'pvp' ? 'pvp' : 'build', mode === 'pvp' ? 'pvp' : mode === 'build' ? 'builder' : 'fighter', from, lvl, arena, them);
    c.dm(from, { k: 'orpacc', id, lvl: c.inv.level, arena, team: mode === 'build' ? [] : myTeamSpecs() });
    c.audio.play('join'); c.enter(); // the RPG screen opens on the match (see openOnline)
  };
  row.append(nope, yes); body.append(row);
  const t = setTimeout(() => { if (!answered) close(); }, INVITE_SECS * 1000);
  c.audio.play('pop');
}

// ---------------- pages ----------------
/** The Online RPG page (or the match you're in). */
export function openOnline(h: OnlineHost) {
  H = h;
  if (h.inv.enemyCoins < 0) { h.inv.enemyCoins = START_ECOINS; h.inv.save(); } // a starting gift, to build your first enemies
  if (M && !M.done) begin(); else { M = null; hub(); }
}

function hub(mode: Mode | null = null) {
  const h = H!, c = C!; stopTick(); pvpBusy = false;
  const page = h.page('rpg-online-hub');
  const box = el('div', 'on-box');
  box.innerHTML = `<h2 class="on-title">${TROPHY} Online RPG</h2>
    <p class="on-ecoins">${ECOIN}<b>${Math.max(0, h.inv.enemyCoins).toLocaleString()}</b> Total enemy coins <small>(for building enemies)</small></p>`;
  const modes = el('div', 'on-modes');
  const card = (m: Mode, title: string, text: string, icon: string) => {
    const b = el('button', 'on-mode' + (m === mode ? ' on' : ''), `<span class="on-ic">${icon}</span><b>${title}</b><small>${text}</small>`);
    b.onclick = () => { h.audio.play('click'); hub(m); };
    modes.append(b);
  };
  card('pvp', 'PvP Battle', "Fight another player's team. 2 rounds: you're paid for each round you win.", ICONS.sword);
  card('build', 'Build Enemies', 'You make the enemies in a real level. If they win, you get coins and Enemy Coins!', ICONS.skull);
  card('fight', 'Fight a Builder', "Another player builds enemies for you. Beat them for coins!", ICONS.strong);
  box.append(modes);
  const list = el('div', 'on-list');
  box.append(list); page.append(box);
  if (!mode) { list.innerHTML = '<p class="on-hint">Pick a way to play, then pick a player in your server.</p>'; redraw = null; return; }
  // play against an offline bot instead (always there, even with nobody else online)
  const bots = el('div', 'on-list on-bots', `<div class="on-lhead"><b>Offline players</b><small>a bot about as strong as your team</small></div>`);
  const brow = el('div', 'on-row', `<span class="on-name"><b>Bot</b><i>offline</i></span>`), bb = el('button', 'hb pill-btn on-inv on-bot', 'Play') as HTMLButtonElement;
  bb.disabled = mode !== 'build' && !h.team().length;
  bb.onclick = () => { if (bb.disabled || busyNow()) return; h.audio.play('click'); bb.disabled = true; bb.textContent = 'Starting…'; void vsBot(mode); };
  brow.append(bb); bots.append(brow); box.insertBefore(bots, list);
  const ask = () => { for (const p of c.online()) c.dm(p.id, { k: 'orpq' }); };
  redraw = () => {
    if (!list.isConnected) { redraw = null; return; }
    const ps = c.online();
    list.innerHTML = `<div class="on-lhead"><b>Players in your server</b><small>within ${LEVEL_RANGE} levels of you (Lv ${c.inv.level})</small></div>`;
    if (mode !== 'build' && !h.team().length) list.insertAdjacentHTML('beforeend', '<p class="on-hint warn">Add units to your team first (Bag → Essentials).</p>');
    if (!ps.length) { list.insertAdjacentHTML('beforeend', '<p class="on-hint">Nobody else is in your server right now.</p>'); return; }
    for (const p of ps) {
      const i = peers.get(p.id);
      const why = !i ? 'Checking…' : !i.unl ? 'Not unlocked' : Math.abs(i.lvl - c.inv.level) > LEVEL_RANGE ? 'Too far in level' : i.busy ? 'Busy' : '';
      const theyFight = mode === 'pvp' || mode === 'build';
      const why2 = why || (i && theyFight && !i.team ? 'No team' : '');
      const row = el('div', 'on-row', `<span class="on-name"><b>${esc(p.name)}</b>${i ? `<i>Lv ${i.lvl}</i>` : ''}</span>`);
      const b = el('button', 'hb pill-btn on-inv', outgoing?.to === p.id ? 'Waiting…' : why2 || 'Invite') as HTMLButtonElement;
      b.disabled = !!why2 || !!outgoing || (mode !== 'build' && !h.team().length);
      b.onclick = () => {
        if (b.disabled) return;
        h.audio.play('click');
        const id = Math.random().toString(36).slice(2, 10), arenas = h.arenas(), arena = arenas[Math.floor(Math.random() * arenas.length)]?.id ?? 1;
        const role = mode === 'pvp' ? 'pvp' : mode === 'build' ? 'builder' : 'fighter';
        c.dm(p.id, { k: 'orpinv', id, role, lvl: c.inv.level, arena, team: role === 'builder' ? [] : myTeamSpecs() });
        outgoing = { id, to: p.id, mode, timer: window.setTimeout(() => { if (outgoing?.id === id) { outgoing = null; c.toast(`${p.name} didn't answer`); redraw?.(); } }, (INVITE_SECS + 2) * 1000) };
        redraw?.();
      };
      row.append(b); list.append(row);
    }
  };
  const refresh = el('button', 'hb pill-btn on-refresh', 'Refresh'); refresh.onclick = () => { h.audio.play('click'); peers.clear(); ask(); redraw?.(); };
  box.append(refresh);
  ask(); redraw();
}

/** the match starts (or you came back to it) */
function begin() {
  if (!H || !M) return;
  const m = M;
  if (m.mode === 'pvp' && m.themLv === undefined) { // Team Levels: what each team's units are worth, nothing added (two Peasants = two Peasants)
    m.themLv = 0;
    void Promise.all([teamPowerAsync(simOf(myTeamSpecs().map((x) => ({ t: x.t })))), teamPowerAsync(simOf(m.them.map((x) => ({ t: x.t }))))]).then(([a, b]) => { m.myLv = a; m.themLv = b; redraw?.(); const e = document.querySelector('.on-tlv'); if (e) e.innerHTML = tlv(m); });
  }
  if (M.role === 'pvp') pvpStep();
  else if (M.role === 'builder') { if (M.layout.length) watch(); else builder(); }
  else if (M.layout.length) fightLayout(); else waiting();
}
const tlv = (m: Match) => `Your Team Level <b>${m.myLv ? m.myLv.toLocaleString() : '…'}</b> · Their Team Level <b>${m.themLv ? m.themLv.toLocaleString() : '…'}</b>`;
const arenaOf = (id: number) => H!.arenas().find((l) => l.id === id) ?? H!.arenas()[0];

/** a simple page with a title, some lines and buttons */
function info(cls: string, html: string, buttons: [string, string, () => void][] = []) {
  const page = H!.page(cls), box = el('div', 'on-box on-info', html), row = el('div', 'rpg-row');
  for (const [label, bc, fn] of buttons) { const b = el('button', 'hb pill-btn ' + bc, label); b.onclick = () => { H!.audio.play('click'); fn(); }; row.append(b); }
  if (buttons.length) box.append(row);
  page.append(box); return box;
}
const backToHub = (): [string, string, () => void] => ['Online RPG', '', () => { M = null; hub(); }];
const teamStrip = (l: FoeSpec[]) => `<div class="on-team">${l.map((s) => { const u = defOf({ type: s.t, shiny: s.s }); return u ? `<img src="${thumbs.skin(encodeSkin(u.make()), u.acc)}" alt="">` : ''; }).join('')}</div>`;

// ---------------- PvP ----------------
/** a round's countdown or fight is on screen (a message from the other player mustn't restart it) */
let pvpBusy = false;
function pvpStep() {
  const m = M; if (!m || !H || m.done) return;
  const r = m.round;
  if (m.mine[r] === undefined) {
    // start (or restart after coming back) this round: a short countdown, then fight their team
    if (pvpBusy) return;
    stopTick(); pvpBusy = true;
    let n = 3;
    const box = info('rpg-online-wait', `<h2>Round ${r + 1} of 2</h2><p>vs <b>${esc(m.name)}</b></p><p class="on-tlv">${tlv(m)}</p>${teamStrip(m.them)}<p class="on-big">${n}</p>`);
    tick = window.setInterval(() => {
      n--; const b = box.querySelector('.on-big'); if (b) b.textContent = n > 0 ? String(n) : 'FIGHT!';
      if (n <= 0) { stopTick(); if (M === m && !m.done) fightPvp(); else pvpBusy = false; }
    }, 900);
    return;
  }
  if (m.theirs[r] === undefined) { info('rpg-online-wait', `<h2>Round ${r + 1}: ${m.mine[r] ? 'you won!' : 'you lost'}</h2><p>Waiting for <b>${esc(m.name)}</b> to finish their round…</p><div class="on-dots"><i></i><i></i><i></i></div>`); return; }
  if (r === 0) { m.round = 1; pvpStep(); return; }
  pvpResult();
}
function fightPvp() {
  const m = M!; if (!m.them.length) { pvpBusy = false; m.mine[m.round] = true; send({ k: 'orprnd', round: m.round, win: true }); pvpStep(); return; }
  H!.fight(arenaOf(m.arena), m.them, {
    title: `PvP vs ${esc(m.name)} · Round ${m.round + 1}/2`, plain: true,
    onQuit: () => { pvpBusy = false; if (M !== m) return; if (!m.done) send({ k: 'orpquit' }); m.done = true; botStop(); M = null; hub(); }, // leaving: out of the whole match
    onEnd: (win) => { pvpBusy = false; if (M !== m) return; m.mine[m.round] = win; send({ k: 'orprnd', round: m.round, win }); pvpStep(); },
  });
}
function pvpResult() {
  const m = M!, h = H!; if (m.done) return; m.done = true;
  const won = m.mine.filter(Boolean).length, lost = m.theirs.filter(Boolean).length;
  const tl = m.themLv || 1, k = payK(m), coins = Math.round(won * (40 + Math.min(1500, tl * 0.6)) * k), gems = Math.round(won * Math.min(6, 1 + Math.floor(tl / 120)) * k), xp = Math.round(won * (15 + Math.min(300, tl / 3)) * k);
  if (coins) h.inv.earn(coins); if (gems) h.inv.earnGems(gems); const ups = xp ? h.inv.addXp(xp) : 0;
  h.audio.play(won ? 'coin' : 'error');
  const head = won > lost ? 'You win the match!' : won < lost ? `${esc(m.name)} wins the match` : "It's a draw!";
  info('rpg-online-result ' + (won > lost ? 'win' : won < lost ? 'lose' : ''), `<h2>${head}</h2>
    <p>You won <b>${won}</b> of 2 rounds · ${esc(m.name)} won <b>${lost}</b></p>
    ${won ? `<p class="rpg-reward"><span class="mini-coin"></span>+${coins.toLocaleString()} coins · <span class="mini-gem"></span>+${gems} gems · +${xp} XP</p><small>(more for a stronger team: Team Level ${tl.toLocaleString()}${isBot(m.peer) ? ' · half reward against an offline bot' : ''})</small>` : '<p>No rounds won: no reward this time.</p>'}
    ${ups > 0 ? `<p class="rpg-lvup">Level up! You're now Lv ${h.inv.level}</p>` : ''}`, [backToHub(), ['Map', 'rpg-ghost', () => { M = null; h.map(); }]]);
}

// ---------------- Enemy Builder: the fighter's side ----------------
function waiting() {
  const m = M!, h = H!; stopTick();
  const box = info('rpg-online-wait', `<h2>${esc(m.name)} is building your enemies…</h2>
    <p>You can't see them until the fight starts!</p><div class="on-dots"><i></i><i></i><i></i></div>
    <div class="on-timer"><i></i></div><p class="on-time"></p><p>Your team:</p>${teamStrip(myTeamSpecs())}`);
  const bar = box.querySelector<HTMLElement>('.on-timer i')!, txt = box.querySelector<HTMLElement>('.on-time')!;
  const upd = () => {
    if (!box.isConnected) { stopTick(); return; }
    const s = (Date.now() - m.at) / 1000;
    bar.style.transform = `scaleX(${Math.max(0, 1 - s / BUILD_MAX)})`; bar.parentElement!.classList.toggle('late', s > BUILD_FULL);
    txt.textContent = s > BUILD_FULL ? `They're taking long… the match ends in ${mmss(BUILD_MAX - s)}` : `Time left to build: ${mmss(BUILD_MAX - s)}`;
    if (s > BUILD_MAX + 5) tooSlow(); // (their "time's up" may never come if they left)
  };
  upd(); tick = window.setInterval(upd, 1000);
  void h;
}
function fightLayout() {
  const m = M!; stopTick();
  void teamPowerAsync(simOf(m.layout)).then((p) => { m.power = p; });
  H!.fight(arenaOf(m.arena), m.layout, {
    title: `${esc(m.name)}'s enemies`, home: homeOf(arenaOf(m.arena), m.layout),
    onKo: (a, b) => send({ k: 'orpko', m: a, f: b }),
    onEnd: (win) => {
      if (M !== m || m.done) return; m.done = true; send({ k: 'orpend', win });
      const h = H!;
      if (!win) { h.audio.play('error'); info('rpg-online-result lose', `<h2>Defeated!</h2><p><b>${esc(m.name)}</b>'s enemies won. They get the reward this time.</p>`, [backToHub(), ['Map', 'rpg-ghost', () => { M = null; h.map(); }]]); return; }
      const p = m.power || 1, k = payK(m), coins = Math.round((40 + Math.min(1800, p * 0.5)) * k), gems = Math.round(Math.min(12, 1 + Math.floor(p / 80)) * k), xp = Math.round((20 + Math.min(300, p / 4)) * k);
      h.inv.earn(coins); h.inv.earnGems(gems); const ups = h.inv.addXp(xp); h.audio.play('coin');
      info('rpg-online-result win', `<h2>Victory!</h2><p>You beat <b>${esc(m.name)}</b>'s enemies (strength: Level ${p.toLocaleString()}).</p>${isBot(m.peer) ? '<small>(half reward against an offline bot)</small>' : ''}
        <p class="rpg-reward"><span class="mini-coin"></span>+${coins.toLocaleString()} coins · <span class="mini-gem"></span>+${gems} gems · +${xp} XP</p>${ups > 0 ? `<p class="rpg-lvup">Level up! You're now Lv ${h.inv.level}</p>` : ''}`, [backToHub(), ['Map', 'rpg-ghost', () => { M = null; h.map(); }]]);
    },
  });
}
function tooSlow() {
  const m = M; if (!m || m.done || !H) return; m.done = true; stopTick();
  const h = H; h.inv.earn(15); h.audio.play('coin');
  info('rpg-online-result', `<h2>Time's up!</h2><p><b>${esc(m.name)}</b> took too long to build. The match is over.</p><p class="rpg-reward"><span class="mini-coin"></span>+15 coins for waiting</p>`, [backToHub(), ['Map', 'rpg-ghost', () => { M = null; h.map(); }]]);
}
function theyLeft() {
  const m = M!; if (!H) { M = null; return; }
  if (m.role === 'pvp') { // they gave up: their rounds left count as lost; you still play yours
    for (const r of [0, 1]) if (m.theirs[r] === undefined) m.theirs[r] = false;
    C?.toast(`${m.name} left the match`); if (!pvpBusy) pvpStep(); return;
  }
  if (m.role === 'fighter' && m.layout.length) return; // already fighting their enemies: finish the fight
  if (m.role === 'builder' && m.layout.length) { buildResult(false); return; } // the fighter gave up: your enemies win
  m.done = true; stopTick(); C?.audio.play('error');
  info('rpg-online-result', `<h2>Match over</h2><p><b>${esc(m.name)}</b> left the match.</p>`, [backToHub()]);
}

// ---------------- Enemy Builder: the builder's side ----------------
function builder() {
  const m = M!, h = H!; stopTick();
  const page = h.page('rpg-online-build');
  const arenas = h.arenas();
  let arena = arenaOf(m.arena), sel = Math.min(0, m.layout.length - 1);
  const layout: FoeSpec[] = m.layout.length ? m.layout : [];
  let maxPow = 0, pow = 0, powJob = 0;
  // the real level, with their team on the left and your enemies on the right
  const view = el('div', 'rpg-3d on-view');
  page.append(view);
  // zoom in and out (+ / −, or pinch), and drag to turn the camera, to see their team clearly
  const zoom = el('div', 'on-zoom'), zin = el('button', 'hb on-zbtn', '+'), zout = el('button', 'hb on-zbtn', '−'), zre = el('button', 'hb on-zbtn on-zre', '⟲');
  zin.onclick = () => { h.audio.play('click'); orbit(0, 0, 0.8); }; zout.onclick = () => { h.audio.play('click'); orbit(0, 0, 1.25); };
  zre.onclick = () => { h.audio.play('click'); stage?.resetCam(); labels(); };
  // i: every unit on the field (their team and your enemies), with all its info
  const zinfo = el('button', 'hb on-zbtn on-zinfo', 'i');
  zinfo.onclick = () => { h.audio.play('open'); unitsInfo(); };
  zoom.append(zin, zout, zre, zinfo); page.append(zoom);
  const fingers = new Map<number, { x: number; y: number }>();
  view.onpointerdown = (e) => { fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { view.setPointerCapture(e.pointerId); } catch { /* fine */ } };
  view.onpointermove = (e) => {
    const was = fingers.get(e.pointerId); if (!was || !stage) return;
    const pts = [...fingers.values()], d0 = pts.length === 2 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 1) orbit(-(e.clientX - was.x) * 0.008, -(e.clientY - was.y) * 0.008);
    else if (fingers.size === 2 && d0 > 0) { const q = [...fingers.values()]; orbit(0, 0, d0 / Math.max(1, Math.hypot(q[0].x - q[1].x, q[0].y - q[1].y))); }
  };
  view.onpointerup = view.onpointercancel = (e) => { fingers.delete(e.pointerId); };
  view.onwheel = (e) => { e.preventDefault(); orbit(0, 0, Math.exp(e.deltaY * 0.0012)); };
  let stage: BattleStage | null = null;
  const theirs = m.them.map((s) => defOf({ type: s.t, shiny: s.s })).filter((u): u is UnitDef => !!u);
  const makeStage = () => {
    stage?.dispose(); view.innerHTML = '';
    stage = new BattleStage(view, arena.theme, arena.id, cropOf(arena), arena.inside || arena.place === 'ship' ? undefined : arena.name, arena.theme === 'church' ? churchZone(arena) : undefined);
    placeAll();
  };
  // names over each side: the other player's team, and yours (the enemies you build)
  const lblThem = el('div', 'on-tlbl them', `${esc(m.name)}'s team<small>Opponent</small>`), lblMe = el('div', 'on-tlbl me', 'Your team<small>Enemy team</small>');
  page.append(lblThem, lblMe);
  function labels() {
    const st = stage; if (!st || !view.isConnected) return;
    const vr = view.getBoundingClientRect(), us = st.units;
    const put = (lbl: HTMLElement, list: typeof us) => {
      if (!list.length) { lbl.style.display = 'none'; return; }
      let x = 0, y = Infinity; for (const u of list) { const q = st.screen(u, 3.1); x += q.x; y = Math.min(y, q.y); }
      x /= list.length;
      lbl.style.display = x < vr.left || x > vr.right || y > vr.bottom - 10 ? 'none' : '';
      const hw = lbl.offsetWidth / 2 + 4; // (kept fully on screen)
       lbl.style.left = `${Math.min(vr.right - hw, Math.max(vr.left + hw, x))}px`; lbl.style.top = `${Math.max(vr.top + 4, y - 4)}px`;
    };
    put(lblThem, us.slice(0, theirs.length)); put(lblMe, us.slice(theirs.length));
  }
  const orbit = (a: number, b: number, z = 1) => { stage?.orbit(a, b, z); labels(); };
  let placeQ = 0;
  const placeAll = () => {
    clearTimeout(placeQ);
    placeQ = window.setTimeout(() => {
      if (!stage) return; stage.clearUnits();
      theirs.forEach((u, i) => { const x = stage!.addUnit(u.make(), u.acc, -1, i, theirs.length, u.rig); if (u.shiny) stage!.shiny(x); (x.ring.material as unknown as { color: { set(c: string): void } }).color.set('#ff4d5e'); x.ring.visible = true; }); // the other player's team: red circles
      layout.forEach((s, i) => { const u = UNIT_BY_ID.get(s.t)!; const x = stage!.addUnit(u.make(), u.acc, 1, i, layout.length, u.rig, (s.boss ?? 1) > 1 ? 1.4 : (s.lvx ?? 1) > 1 ? 1 + Math.min(0.4, (s.lvx ?? 1) * 0.04) : 1); x.ring.visible = i === sel; });
      requestAnimationFrame(labels); setTimeout(labels, 400); setTimeout(labels, 1200); // (again once the camera has framed the units)
    }, 120);
  };
  // the panel under the view
  const top = el('div', 'on-btop'), timer = el('div', 'on-timer', '<i></i>'), panel = el('div', 'on-panel');
  page.append(panel);
  void teamPowerAsync(simOf(m.them.map((s) => ({ t: s.t })))).then((p) => { m.theirPow = p; maxPow = Math.round(Math.max(p * 2, p + 20)); draw(); });
  const total = () => layout.reduce((a, s) => a + specCost(s), 0);
  const recalc = () => {
    const job = ++powJob;
    if (!layout.length) { pow = 0; draw(); return; }
    void teamPowerAsync(simOf(layout)).then((p) => { if (job === powJob) { pow = p; draw(); } });
  };
  const draw = () => {
    if (!panel.isConnected) return;
    const cost = total(), have = Math.max(0, h.inv.enemyCoins), tooStrong = maxPow > 0 && pow > maxPow;
    top.innerHTML = `<span class="on-ecoins">Total enemy coins ${ECOIN}<b>${have.toLocaleString()}</b></span><span>Cost: <b class="on-cost ${cost > have ? 'bad' : ''}">${cost.toLocaleString()}</b></span>
      ${pow && m.theirPow ? (() => { const f = fairK(pow, m.theirPow, cost); return `<span class="on-fair ${f < 0 ? 'bad' : f < 1 ? 'meh' : 'good'}" title="Win reward">Win reward x${f}</span>`; })() : ''}
      ${homeOf(arena, layout) ? `<span class="on-home" title="Every enemy lives around this place">Home ground: +${HOME_HP} health each</span>` : ''}
      <span class="on-pow">Strength <b class="${tooStrong ? 'bad' : ''}">${pow ? pow.toLocaleString() : '-'}</b> / ${maxPow ? maxPow.toLocaleString() : '…'}<i style="--p:${maxPow ? Math.min(1, pow / maxPow) : 0}" class="${tooStrong ? 'bad' : ''}"></i></span>`;
    panel.innerHTML = '';
    panel.append(timer, top); // (under the 3D view, so nothing covers their units)
    // the place: ◀ name ▶, or tap the name for a list of every place
    const place = el('div', 'on-place');
    const prev = el('button', 'hb on-arrow', '◀'), next = el('button', 'hb on-arrow', '▶');
    const go = (d: number) => { h.audio.play('click'); const i = arenas.indexOf(arena); arena = arenas[(i + d + arenas.length) % arenas.length]; m.arena = arena.id; makeStage(); draw(); };
    prev.onclick = () => go(-1); next.onclick = () => go(1);
    const name = el('button', 'on-pname', `Place: <b>${esc(arena.name)}</b> <span class="on-plist">☰</span>`);
    name.onclick = () => { h.audio.play('open'); places(); };
    place.append(prev, name, next);
    panel.append(place);
    // Last Defense for your whole team (+dodge while they defend their place)
    const lastOn = layout.length > 0 && layout.every((x) => x.ld);
    const lsBtn = el('button', 'on-chip on-ls' + (lastOn ? ' on' : ''), `${ICONS.lastdefense ?? ''} Last Stand (whole team) · ${ECOIN}${LD_COST} each`);
    lsBtn.onclick = () => { if (!layout.length) { h.audio.play('error'); return; } h.audio.play('click'); for (const x of layout) x.ld = !lastOn; changed(); };
    panel.append(lsBtn);
    // your enemies (tap one to change it), and + to add one
    const slots = el('div', 'on-slots');
    layout.forEach((s, i) => {
      const u = UNIT_BY_ID.get(s.t)!;
      const b = el('button', 'on-slot' + (i === sel ? ' on' : '') + ((s.boss ?? 1) > 1 ? ' boss' : ''), `<img src="${thumbs.skin(encodeSkin(u.make()), u.acc)}" alt=""><i>${specCost(s)}</i>${(s.lvx ?? 1) > 1 ? `<em>x${s.lvx}</em>` : ''}${(s.boss ?? 1) > 1 ? `<span class="on-skull">${ICONS.skull}</span>` : ''}`);
      // tap an enemy to pick it; tap the picked one again to take it off
      b.onclick = () => { if (i === sel) { h.audio.play('close'); layout.splice(i, 1); sel = Math.min(sel, layout.length - 1); changed(); return; } h.audio.play('click'); sel = i; placeAll(); draw(); };
      slots.append(b);
    });
    if (layout.length < MAX_ENEMIES) { const add = el('button', 'on-slot on-add', '<b>+</b><small>Add</small>'); add.onclick = () => { h.audio.play('open'); picker(); }; slots.append(add); }
    panel.append(slots);
    // the enemy you picked: boss, level and effects
    const s = layout[sel];
    if (s) {
      const u = UNIT_BY_ID.get(s.t)!, ed = el('div', 'on-edit');
      ed.innerHTML = `<div class="on-ehead"><b>${esc(u.name)}</b> <small>${u.hp} HP · ${u.atk} dmg</small></div>`;
      // like the Level Editor's enemy editor: the unit (Change), its level (x1 to x100, typed or ÷2 / ×2), what the
      // level multiplies, boss on or off with its boost, and effects (each with its price)
      const chip = (text: string, on: boolean, fn: () => void) => { const b = el('button', 'on-chip' + (on ? ' on' : ''), text); b.onclick = () => { h.audio.play('click'); fn(); }; return b; };
      const opt = (label: string, ...kids: HTMLElement[]) => { const r = el('div', 'on-opt le-opt', `<span>${label}</span>`); r.append(...kids); return r; };
      const numBox = (cur: number, set: (v: number) => void) => {
        const inp = el('input', 'le-num') as HTMLInputElement; inp.type = 'text'; inp.inputMode = 'decimal'; inp.autocomplete = 'off'; inp.value = String(cur);
        const put = (v: number) => { set(clampMult(v)); changed(); };
        inp.onchange = () => put(Number(inp.value) || cur);
        inp.oninput = () => { const v = Number(inp.value); if (inp.value.trim() && Number.isFinite(v) && v > 0) { set(clampMult(v)); top.querySelector('.on-cost')!.textContent = total().toLocaleString(); } }; // (only the cost while typing)
        const less = chip('÷2', false, () => put((Number(inp.value) || cur) / 2)), more = chip('×2', false, () => put((Number(inp.value) || cur) * 2));
        less.classList.add('on-step'); more.classList.add('on-step');
        return [less, inp, more];
      };
      ed.innerHTML = '';
      const kind = el('button', 'on-chip le-kind', `<img src="${thumbs.skin(encodeSkin(u.make()), u.acc)}" alt=""> ${esc(u.name)} <small>${u.hp} HP · ${u.atk} dmg</small> · Change`);
      kind.onclick = () => { h.audio.play('open'); picker(sel); };
      ed.append(kind);
      ed.append(opt('Level', el('i', 'le-x1', 'x'), ...numBox(s.lvx ?? 1, (v) => { s.lvx = v; })));
      if ((s.lvx ?? 1) > 1) ed.append(opt('Affects', ...(['both', 'hp', 'atk'] as const).map((v) => chip(v === 'both' ? 'Both' : v === 'hp' ? 'Health' : 'Damage', (s.st ?? 'both') === v, () => { s.st = v; changed(); }))));
      ed.append(opt('Boss', chip((s.boss ?? 1) > 1 ? 'Boss' : 'Not a boss', (s.boss ?? 1) > 1, () => { s.boss = (s.boss ?? 1) > 1 ? 1 : 2; changed(); }), ...((s.boss ?? 1) > 1 ? [el('i', 'le-x1', 'boost x'), ...numBox(s.boss ?? 1, (v) => { s.boss = Math.max(2, v); })] : [])));
      const fx = el('div', 'on-opt on-fx', `<span>Effects</span>`);
      for (const a of FX) {
        if (u.abilities.includes(a as never)) continue; // it has it already
        const on = !!s.add?.includes(a);
        const b = el('button', 'on-chip' + (on ? ' on' : ''), `${ABILITY_NAME[a]} <i class="on-fxc">${ECOIN}${fxCost(a)}</i>`);
        b.onclick = () => { h.audio.play('click'); const l = s.add ?? (s.add = []); if (on) l.splice(l.indexOf(a), 1); else if (l.length < MAX_FX) l.push(a); else { h.audio.play('error'); return; } changed(); };
        fx.append(b);
      }
      ed.append(fx, el('p', 'on-hint', 'Tap the picked enemy again to take it off.'));
      panel.append(ed);
    } else panel.append(el('p', 'on-hint', 'Tap <b>+</b> to add enemies. Bosses, effects, higher levels and rarer units cost more Enemy Coins.'));
    const why = !layout.length ? 'Add an enemy' : cost > have ? 'Not enough Enemy Coins' : !maxPow || powJob && !pow ? 'Working out strength…' : '';
    if (tooStrong) panel.append(el('p', 'on-hint on-strong', 'Stronger than their team: you can still play, but you get less reward.'));
    const ready = el('button', 'hb pill-btn on-ready', why || `Ready! (${cost.toLocaleString()} ${ECOIN})`) as HTMLButtonElement;
    ready.disabled = !!why;
    ready.onclick = () => {
      if (ready.disabled || !M || M !== m || m.done) return;
      const secs = (Date.now() - m.at) / 1000;
      if (secs > BUILD_MAX || !h.inv.spendEnemy(cost)) { h.audio.play('error'); return; }
      h.audio.play('join');
      m.layout = layout.map((x) => ({ t: x.t, boss: x.boss ?? 1, lvx: x.lvx ?? 1, add: [...(x.add ?? [])], st: x.st ?? 'both', stars: x.stars ?? 0, ld: !!x.ld })); m.cost = cost; m.power = pow; m.secs = secs;
      send({ k: 'orplay', foes: m.layout, arena: arena.id, secs: Math.round(secs) });
      watch();
    };
    panel.append(ready);
  };
  const changed = () => { placeAll(); recalc(); draw(); };
  /** every place in a list: tap one to build there */
  function places() {
    const back = el('div', 'rpg-sheet-back'), sh = el('div', 'rpg-sheet on-pick on-places', '<h3>Pick a place</h3>');
    const list = el('div', 'on-plist-rows');
    for (const a of arenas) {
      const b = el('button', 'on-prow' + (a === arena ? ' on' : ''), `<b>${esc(a.name)}</b><small>Level ${a.id}</small>`);
      b.onclick = () => { h.audio.play('click'); back.remove(); if (a !== arena) { arena = a; m.arena = a.id; makeStage(); draw(); } };
      list.append(b);
    }
    const x = el('button', 'hb close rpg-sheet-x', ICONS.close); x.onclick = () => { h.audio.play('close'); back.remove(); };
    sh.append(list, x); back.append(sh); back.onclick = (e) => { if (e.target === back) back.remove(); }; page.append(back);
    requestAnimationFrame(() => list.querySelector('.on')?.scrollIntoView({ block: 'center' }));
  }
  function unitsInfo() {
    const back = el('div', 'rpg-sheet-back'), sh = el('div', 'rpg-sheet on-pick on-uinfo', '<h3>Every unit here</h3>');
    const row = (u: UnitDef, extra: string) => `<div class="on-urow"><img src="${thumbs.skin(encodeSkin(u.make()), u.acc)}" alt=""><div><b>${esc(u.name)}</b> <small>${extra}</small><br>❤ ${u.hp} health · ⚔ ${u.atk} damage${unitAttrs(u)}</div></div>`;
    const home = homeOf(arena, layout);
    const list = el('div', 'on-ulist', `<p class="on-usec">${esc(m.name)}'s team (opponent)</p>${theirs.map((u) => row(u, u.shiny ? 'Reflective' : '')).join('')}
      <p class="on-usec">Your enemies</p>${layout.length ? layout.map((x) => { const u = UNIT_BY_ID.get(x.t)!; return row(u, [(x.boss ?? 1) > 1 ? `Boss x${x.boss}` : '', (x.lvx ?? 1) > 1 ? `Level x${x.lvx} ${x.st === 'hp' ? 'health' : x.st === 'atk' ? 'damage' : 'both'}` : '', x.add?.length ? '+ ' + x.add.map((a) => ABILITY_NAME[a as keyof typeof ABILITY_NAME]).join(', ') : '', x.ld ? 'Last Stand' : '', home ? `+${HOME_HP} health (home ground)` : ''].filter(Boolean).join(' · ')); }).join('') : '<p>None yet.</p>'}
      <p class="on-hint">Tap an attribute or ability to see what it does.</p>`);
    const x = el('button', 'hb close rpg-sheet-x', ICONS.close); x.onclick = () => { h.audio.play('close'); back.remove(); };
    sh.append(list, x); back.append(sh); back.onclick = (e) => { if (e.target === back) back.remove(); }; page.append(back);
  }
  function picker(slot = -1) {
    const back = el('div', 'rpg-sheet-back'), sh = el('div', 'rpg-sheet on-pick', `<h3>${slot < 0 ? 'Add an enemy' : 'Change to'}</h3>`);
    const grid = el('div', 'on-grid');
    for (const u of BUILDABLE()) {
      const b = el('button', 'on-unit', `<img src="${thumbs.skin(encodeSkin(u.make()), u.acc)}" alt=""><b>${esc(u.name)}</b><i>${ECOIN}${specCost({ t: u.id })}</i>`);
      b.onclick = () => {
        h.audio.play('pop'); back.remove();
        if (slot >= 0 && layout[slot]) { const x = layout[slot]; x.t = u.id; x.add = (x.add ?? []).filter((a) => !u.abilities.includes(a as never)); } // (effects it now has itself are dropped)
        else { layout.push({ t: u.id, boss: 1, lvx: 1, add: [], ld: layout.length > 0 && layout.every((x) => x.ld) }); sel = layout.length - 1; }
        changed();
      };
      grid.append(b);
    }
    const x = el('button', 'hb close rpg-sheet-x', ICONS.close); x.onclick = () => { h.audio.play('close'); back.remove(); };
    sh.append(grid, x); back.append(sh); back.onclick = (e) => { if (e.target === back) back.remove(); }; page.append(back);
  }
  // the build timer: full reward until BUILD_FULL, less after, the match ends at BUILD_MAX
  const bar = timer.querySelector('i') as HTMLElement;
  const upd = () => {
    if (!timer.isConnected) { stopTick(); return; }
    const s = (Date.now() - m.at) / 1000;
    bar.style.transform = `scaleX(${Math.max(0, 1 - s / BUILD_MAX)})`; timer.classList.toggle('late', s > BUILD_FULL);
    timer.dataset.t = s > BUILD_FULL ? `Hurry! Less reward now · ends in ${mmss(BUILD_MAX - s)}` : `Build time ${mmss(BUILD_FULL - s)} (full reward)`;
    if (s > BUILD_MAX && !m.done) { m.done = true; stopTick(); send({ k: 'orptime' }); h.audio.play('error'); info('rpg-online-result lose', `<h2>Time's up!</h2><p>You took too long to build. The match is over.</p>`, [backToHub()]); }
  };
  makeStage(); recalc(); draw(); upd(); tick = window.setInterval(upd, 1000);
  cleanup = () => { clearTimeout(placeQ); stage?.dispose(); stage = null; };
}
/** the builder watches how the fight goes */
function watch() {
  const m = M!; stopTick();
  const box = info('rpg-online-wait', `<h2>${esc(m.name)} is fighting your enemies!</h2><div class="on-prog"></div>${teamStrip(m.layout)}<div class="on-dots"><i></i><i></i><i></i></div>`);
  redraw = () => {
    const p = box.querySelector('.on-prog'); if (!p || !box.isConnected) { redraw = null; return; }
    const [a, b] = m.prog ?? [m.them.length, m.layout.length];
    p.innerHTML = `<p>Their units left: <b>${a}</b> / ${m.them.length}</p><p>Your enemies left: <b>${b}</b> / ${m.layout.length}</p>`;
  };
  redraw();
}
/** the builder's result: enemiesWon = their team was knocked out */
function buildResult(enemiesWon: boolean) {
  const m = M!; if (m.done) return; m.done = true; redraw = null;
  const h = H; if (!h) return;
  if (!enemiesWon) { h.audio.play('error'); info('rpg-online-result lose', `<h2>Your enemies lost</h2><p><b>${esc(m.name)}</b> beat them. No reward this time.</p>`, [backToHub(), ['Map', 'rpg-ghost', () => { M = null; h.map(); }]]); return; }
  // Enemy Coins back: what you spent plus a profit that the fairness of the win (and your build time) scales; an
  // overkill win makes that profit negative (you get back less than you spent, or lose more)
  const k = timeK(m.secs), f = fairK(m.power, m.theirPow ?? 0, m.cost);
  const net = Math.round((0.6 * m.cost + 30) * f * (f > 0 ? k : 1)), coins = Math.round((40 + Math.min(2000, m.power * 0.5)) * k * Math.max(0, Math.min(1.5, f)) * payK(m));
  const xp = Math.round(15 * k), back = m.cost + net;
  if (back > 0) h.inv.earnEnemy(back); else h.inv.enemyCoins = Math.max(0, h.inv.enemyCoins + back);
  if (coins) h.inv.earn(coins); const ups = h.inv.addXp(xp); if (!isBot(m.peer)) h.audio.jingle('win'); h.audio.play('coin');
  if (net > 0) setTimeout(() => h.audio.play('growl'), 350); // Enemy Coins won: an evil growl (and the coin bumps up, see .on-bump) // your enemies won (watching a bot's fight, its victory tune already played): a victory, whatever the coins
  const why = f >= 1.3 ? 'Bonus: a fair team (weaker or cheaper than theirs) still won!' : f < 0.5 ? 'Much less: your team was far too strong or cost too much for their team.' : f < 1 ? 'Less: your team was a lot stronger or cost more than needed.' : '';
  info('rpg-online-result win', `<h2>Your enemies won!</h2><p>They knocked out <b>${esc(m.name)}</b>'s team.</p>
    <p class="rpg-reward"><span class="mini-coin"></span>+${coins.toLocaleString()} coins · ${net > 0 ? ECOIN.replace('e-coin', 'e-coin on-bump') : ECOIN}<b class="${net < 0 ? 'on-neg' : ''}">${net < 0 ? '−' : '+'}${Math.abs(net).toLocaleString()}</b> Enemy Coins · +${xp} XP</p>
    <small>Reward x${f} (strength ${m.power.toLocaleString()} vs their ${(m.theirPow ?? 0).toLocaleString()}, ${m.cost.toLocaleString()} Enemy Coins spent)</small>
    ${why ? `<small class="rc-less">${why}</small>` : ''}
    ${k < 1 ? `<small class="rc-less">Less: you took ${mmss(m.secs)} to build</small>` : ''}${ups > 0 ? `<p class="rpg-lvup">Level up! You're now Lv ${h.inv.level}</p>` : ''}`, [backToHub(), ['Map', 'rpg-ghost', () => { M = null; h.map(); }]]);
}
/** (for tests: the context the game set up) */
export const onlineCtx = () => C;
