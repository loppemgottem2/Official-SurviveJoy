// Trading with another player in your server: up to 5 things each (skins, accessories, emotes, team units,
// 1-200 coins, 1-20 gems), only with players within 10 levels of you, and 3 trades a day.
// It all goes over direct messages between the two players:
//   trq (request, with level and trades left) → tra (accepted) / trd (declined)
//   tro (my offer changed: both "Accept"s reset) · trok (I accept, with what I think the trade is) · trx (cancelled)
// When both have accepted the very same trade, each side hands over its own things and takes the other's.
import type { Inventory } from '../inventory';
import { MAX_SAME, TRADES_A_DAY } from '../inventory';
import type { Audio } from '../audio';
import { ACC_BY_ID } from '../items';
import { UNIT_BY_ID, shinyOf } from '../units';
import { UNIT_EMOTES } from '../prizes';
import { encodeSkin, decodeSkin } from '../skin';
import { thumbs } from '../thumbs';
import { accValue, emoteValue, skinValue, unitValue, toGems, GEM_COINS } from '../value';
import { ICONS } from './icons';
import { el, modal, $ } from './hud';

export interface TradeCtx {
  inv: Inventory; audio: Audio; toast(m: string): void;
  online(): { id: string; pid: string; name: string }[];
  dm(to: string, d: Record<string, unknown>): void;
  /** your look changed (a skin or accessory you wore was traded away) */
  applyLook(): void;
}

export const TRADE_SLOTS = 5, LEVEL_RANGE = 10, MAX_COINS = 200, MAX_GEMS = 20;
type Item =
  | { kind: 'skin'; name: string; data: string; from?: string; ref?: string }
  | { kind: 'acc'; id: string }
  | { kind: 'emote'; id: string }
  | { kind: 'unit'; type: string; shiny?: boolean; ref?: string }
  | { kind: 'coins'; n: number }
  | { kind: 'gems'; n: number };

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
/** what goes over the wire (no local ids) */
const wire = (list: Item[]) => list.map((x) => { const { ref: _r, ...rest } = x as Item & { ref?: string }; void _r; return rest; });
const sig = (give: Item[], get: Item[]) => JSON.stringify([wire(give), wire(get)]);

/** Checks an item that came from the other player: a known, sensible thing (anything else is dropped). */
function clean(x: unknown): Item | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  switch (o.kind) {
    case 'skin': return typeof o.data === 'string' && o.data.length < 100000 && decodeSkin(o.data) ? { kind: 'skin', name: String(o.name || 'Skin').slice(0, 24), data: o.data, ...(typeof o.from === 'string' ? { from: o.from } : {}) } : null;
    case 'acc': return typeof o.id === 'string' && ACC_BY_ID.has(o.id) ? { kind: 'acc', id: o.id } : null;
    case 'emote': return typeof o.id === 'string' && UNIT_EMOTES[o.id] ? { kind: 'emote', id: o.id } : null;
    case 'unit': return typeof o.type === 'string' && UNIT_BY_ID.has(o.type) ? { kind: 'unit', type: o.type, ...(o.shiny ? { shiny: true } : {}) } : null;
    case 'coins': { const n = Math.round(Number(o.n)); return n >= 1 && n <= MAX_COINS ? { kind: 'coins', n } : null; }
    case 'gems': { const n = Math.round(Number(o.n)); return n >= 1 && n <= MAX_GEMS ? { kind: 'gems', n } : null; }
  }
  return null;
}

const unitDef = (type: string, shiny?: boolean) => { const u = UNIT_BY_ID.get(type)!; return shiny ? shinyOf(u) : u; };
function look(x: Item) {
  switch (x.kind) {
    case 'skin': return { img: thumbs.skin(x.data), name: x.name, kind: 'Skin', value: skinValue(x) };
    case 'acc': { const a = ACC_BY_ID.get(x.id)!; return { img: thumbs.accessory(x.id), name: a.name, kind: 'Accessory', value: accValue(x.id) }; }
    case 'emote': { const e = UNIT_EMOTES[x.id], u = UNIT_BY_ID.get(e.unit)!; return { img: thumbs.skin(encodeSkin(u.make()), u.acc, 160, true), name: e.name, kind: 'Emote', value: emoteValue(x.id) }; }
    case 'unit': { const u = unitDef(x.type, x.shiny); return { img: thumbs.skin(encodeSkin(u.make()), u.acc, 160, true), name: u.name, kind: 'Unit', value: unitValue(u), shiny: !!x.shiny }; }
    case 'coins': return { img: '', name: `${x.n} coins`, kind: 'Coins', value: x.n, icon: '<span class="mini-coin big"></span>' };
    case 'gems': return { img: '', name: `${x.n} gems`, kind: 'Gems', value: x.n * GEM_COINS, icon: '<span class="mini-gem big"></span>' };
  }
}

// ---------------- state ----------------
let C: TradeCtx | null = null;
const levels = new Map<string, number>();     // other players' levels (asked for when the Trading menu opens)
const asked = new Set<string>();               // players you've sent a trade request to (waiting)
interface Session { peer: string; name: string; give: Item[]; get: Item[]; myOk: boolean; theirOk: boolean; done: boolean; }
let S: Session | null = null;
let redraw: (() => void) | null = null;
let closeWin: (() => void) | null = null;

export function initTrade(ctx: TradeCtx) { C = ctx; }
const nameOf = (id: string) => C?.online().find((o) => o.id === id)?.name ?? 'Player';
const inRange = (lvl: number | undefined) => lvl !== undefined && C !== null && Math.abs(lvl - C.inv.level) <= LEVEL_RANGE;

/** Direct messages about trading; returns true if it was one. */
export function handleTradeDm(from: string, d: Record<string, unknown>): boolean {
  if (!C || typeof d.k !== 'string' || !d.k.startsWith('tr') && d.k !== 'lvq' && d.k !== 'lv') return false;
  const ctx = C, inv = ctx.inv;
  switch (d.k) {
    case 'lvq': ctx.dm(from, { k: 'lv', lvl: inv.level }); return true;
    case 'lv': levels.set(from, Math.max(1, Math.round(Number(d.lvl)) || 1)); redraw?.(); return true;
    case 'trq': {
      const lvl = Math.round(Number(d.lvl)) || 1; levels.set(from, lvl);
      if (S) { ctx.dm(from, { k: 'trd', why: 'busy' }); return true; }
      if (!inRange(lvl)) { ctx.dm(from, { k: 'trd', why: 'level' }); return true; }
      if (inv.tradesLeft() <= 0) { ctx.dm(from, { k: 'trd', why: 'limit' }); return true; }
      invite(from, lvl); return true;
    }
    case 'tra': if (asked.delete(from) && !S) { start(from); ctx.audio.play('join'); } return true;
    case 'trd': {
      asked.delete(from); redraw?.();
      const why = d.why === 'level' ? 'You are not within 10 levels of each other' : d.why === 'limit' ? 'They have no trades left today' : d.why === 'busy' ? 'They are already trading' : 'They said no';
      ctx.audio.play('error'); ctx.toast(`${nameOf(from)} can’t trade: ${why}`); return true;
    }
    case 'tro': {
      if (!S || S.peer !== from || S.done) return true;
      S.get = (Array.isArray(d.items) ? d.items : []).map(clean).filter((x): x is Item => !!x).slice(0, TRADE_SLOTS);
      S.myOk = false; S.theirOk = false; redraw?.(); return true;
    }
    case 'trok': {
      if (!S || S.peer !== from || S.done) return true;
      // their accept counts only for the trade exactly as you see it (their give = your get)
      S.theirOk = !!d.ok && d.sig === sig(S.get, S.give);
      redraw?.(); maybeFinish(); return true;
    }
    case 'trx': if (S && S.peer === from && !S.done) { S = null; ctx.audio.play('close'); ctx.toast(`${nameOf(from)} cancelled the trade`); closeWin?.(); } return true;
  }
  return true;
}
/** A player left the server: their trade (or request) ends. */
export function tradePeerLeft(id: string) {
  asked.delete(id); levels.delete(id);
  if (S && S.peer === id && !S.done) { S = null; C?.toast('The other player left: trade cancelled'); closeWin?.(); }
}

// ---------------- the incoming request card ----------------
function invite(from: string, lvl: number) {
  const ctx = C!;
  const card = el('div', 'trade-invite', `<b>${esc(nameOf(from))}</b> (level ${lvl}) wants to trade!<div class="ti-btns"></div>`);
  const yes = el('button', 'hb pill-btn', 'Trade'), no = el('button', 'hb pill-btn ghost', 'No');
  const bye = () => { clearTimeout(t); card.remove(); };
  yes.onclick = () => { bye(); if (S) { ctx.dm(from, { k: 'trd', why: 'busy' }); return; } ctx.dm(from, { k: 'tra' }); start(from); };
  no.onclick = () => { bye(); ctx.dm(from, { k: 'trd' }); };
  const t = setTimeout(() => { card.remove(); ctx.dm(from, { k: 'trd' }); }, 30000);
  $('.ti-btns', card).append(yes, no);
  document.getElementById('ui')!.append(card);
  ctx.audio.play('pop');
}

// ---------------- the Trading menu: who you can trade with ----------------
export function openTrading() {
  const ctx = C; if (!ctx) return;
  if (S) { tradeWindow(); return; }
  const { body } = modal('TRADING', () => { redraw = null; }, 'trading');
  for (const o of ctx.online()) ctx.dm(o.id, { k: 'lvq' });
  const draw = () => {
    if (!body.isConnected) { redraw = null; return; }
    const lvl = ctx.inv.level, left = ctx.inv.tradesLeft(), on = ctx.online();
    body.innerHTML = `<p class="tr-help">Trade skins, accessories, emotes, team units, 1-${MAX_COINS} coins and 1-${MAX_GEMS} gems, up to ${TRADE_SLOTS} things each, with players in your server who are within ${LEVEL_RANGE} levels of you (you're level <b>${lvl}</b>: levels ${Math.max(1, lvl - LEVEL_RANGE)}-${lvl + LEVEL_RANGE}).</p>
      <p class="tr-left">Trades left today: <b>${left}/${TRADES_A_DAY}</b></p><div class="tr-list"></div>`;
    const list = $('.tr-list', body);
    if (!on.length) list.append(el('p', 'soc-empty', 'Nobody else is in your server right now. Join a server with friends (Settings) to trade!'));
    for (const o of on) {
      const pl = levels.get(o.id), ok = inRange(pl);
      const row = el('div', 'soc-row', `<div class="soc-name"><b>${esc(o.name)}</b><small>${pl === undefined ? 'Level …' : `Level ${pl}${ok ? '' : ' · not within 10 levels'}`}</small></div>`);
      const b = el('button', 'hb sbtn go tr-ask', asked.has(o.id) ? 'Asked…' : 'Trade') as HTMLButtonElement;
      b.disabled = !ok || left <= 0 || asked.has(o.id);
      b.onclick = () => {
        if (b.disabled) return;
        asked.add(o.id); ctx.audio.play('click'); ctx.dm(o.id, { k: 'trq', lvl: ctx.inv.level, left: ctx.inv.tradesLeft() });
        ctx.toast(`Trade request sent to ${o.name}`); draw();
        setTimeout(() => { if (asked.delete(o.id)) redraw?.(); }, 31000);
      };
      row.append(b); list.append(row);
    }
  };
  redraw = draw; draw();
  setTimeout(() => redraw === draw && draw(), 1200); // levels come back in a moment
}

// ---------------- a trade ----------------
function start(peer: string) {
  S = { peer, name: nameOf(peer), give: [], get: [], myOk: false, theirOk: false, done: false };
  document.querySelectorAll('.modal.trading').forEach((m) => (m.querySelector('.close') as HTMLElement | null)?.click());
  tradeWindow();
}
function sendOffer() { if (!S || !C) return; S.myOk = false; S.theirOk = false; C.dm(S.peer, { k: 'tro', items: wire(S.give) }); redraw?.(); }

/** What's wrong with taking `get` (things you couldn't hold), or '' if it's fine. */
function cantTake(inv: Inventory, get: Item[], give: Item[]) {
  for (const x of get) {
    if (x.kind === 'acc' && inv.acc.includes(x.id) && !give.some((g) => g.kind === 'acc' && g.id === x.id)) return `You already have ${ACC_BY_ID.get(x.id)!.name}`;
    if (x.kind === 'emote' && inv.emotes.includes(x.id) && !give.some((g) => g.kind === 'emote' && g.id === x.id)) return `You already have ${UNIT_EMOTES[x.id].name}`;
    if (x.kind === 'unit') {
      const same = (g: Item) => g.kind === 'unit' && g.type === x.type && !!g.shiny === !!x.shiny;
      const have = inv.countUnit(x.type, !!x.shiny) - give.filter(same).length + get.filter(same).length;
      if (have > MAX_SAME) return `You can only have ${MAX_SAME} of the same unit`;
    }
  }
  const coins = give.filter((g) => g.kind === 'coins').reduce((a, g) => a + (g as { n: number }).n, 0);
  const gems = give.filter((g) => g.kind === 'gems').reduce((a, g) => a + (g as { n: number }).n, 0);
  if (coins > inv.coins) return 'You don’t have that many coins';
  if (gems > inv.gems) return 'You don’t have that many gems';
  if (inv.tradesLeft() <= 0) return 'No trades left today';
  return '';
}

function maybeFinish() {
  if (!S || !C || S.done || !S.myOk || !S.theirOk) return;
  const ctx = C, inv = ctx.inv, s = S;
  if (cantTake(inv, s.get, s.give)) { s.myOk = false; redraw?.(); return; }
  s.done = true;
  // hand over yours
  for (const x of s.give) {
    if (x.kind === 'skin' && x.ref) inv.deleteSkin(x.ref);
    else if (x.kind === 'acc') inv.removeAcc(x.id);
    else if (x.kind === 'emote') inv.removeEmote(x.id);
    else if (x.kind === 'unit' && x.ref) inv.removeUnits([x.ref]);
    else if (x.kind === 'coins') inv.spend(x.n);
    else if (x.kind === 'gems') inv.spendGems(x.n);
  }
  // take theirs
  for (const x of s.get) {
    if (x.kind === 'skin') inv.addSkin(x.name, x.data, x.from);
    else if (x.kind === 'acc') inv.grantAcc(x.id);
    else if (x.kind === 'emote') inv.grantEmote(x.id);
    else if (x.kind === 'unit') inv.addUnit(x.type, !!x.shiny);
    else if (x.kind === 'coins') inv.earn(x.n);
    else if (x.kind === 'gems') inv.earnGems(x.n);
  }
  inv.useTrade(); ctx.applyLook(); ctx.audio.play('join');
  ctx.toast(`Trade with ${s.name} done! ${inv.tradesLeft()} trade${inv.tradesLeft() === 1 ? '' : 's'} left today.`);
  redraw?.();
}

function tradeWindow() {
  const ctx = C!; const inv = ctx.inv;
  const { body, close } = modal('TRADE', () => {
    redraw = null; closeWin = null;
    if (S && !S.done) { ctx.dm(S.peer, { k: 'trx' }); S = null; ctx.toast('Trade cancelled'); }
    else if (S?.done) S = null;
  }, 'trade');
  closeWin = close;
  let pick = 'Units';
  const slotsHtml = (list: Item[], mine: boolean) => {
    let h = '';
    for (let i = 0; i < TRADE_SLOTS; i++) {
      const x = list[i];
      if (!x) { h += '<div class="tr-slot empty"></div>'; continue; }
      const l = look(x);
      h += `<button class="tr-slot${'shiny' in l && l.shiny ? ' shiny' : ''}" data-i="${i}" ${mine ? '' : 'disabled'} title="${esc(l.name)}">${'icon' in l && l.icon ? l.icon : `<img alt="" src="${l.img}">`}<span>${esc(l.name)}</span></button>`;
    }
    return h;
  };
  const total = (list: Item[]) => list.reduce((a, x) => a + look(x).value, 0);
  const draw = () => {
    if (!S) { close(); return; }
    const s = S;
    const why = s.done ? '' : cantTake(inv, s.get, s.give);
    body.innerHTML = `<div class="tr-sides">
        <div class="tr-side me"><h4>You give <small>${s.myOk ? '<i class="tr-ok">✔ Accepted</i> ' : ''}${s.give.length}/${TRADE_SLOTS}</small></h4><div class="tr-slots">${slotsHtml(s.give, !s.done)}</div><p class="tr-val">Estimated Value: <b>${total(s.give).toLocaleString()}</b> coins · <b>${toGems(total(s.give))}</b> gems</p></div>
        <div class="tr-side them"><h4>${esc(s.name)} gives <small>${s.theirOk ? '<i class="tr-ok">✔ Accepted</i> ' : ''}${s.get.length}/${TRADE_SLOTS}</small></h4><div class="tr-slots">${slotsHtml(s.get, false)}</div><p class="tr-val">Estimated Value: <b>${total(s.get).toLocaleString()}</b> coins · <b>${toGems(total(s.get))}</b> gems</p></div>
      </div>
      ${s.done ? '<p class="tr-done">Trade complete! Everything is in your Bag.</p>' : `<div class="tr-btns"><button class="hb pill-btn tr-accept${s.myOk ? ' on' : ''}">${s.myOk ? 'Accepted ✔ (tap to undo)' : 'Accept trade'}</button><button class="hb pill-btn ghost tr-cancel">Cancel</button></div>${why ? `<p class="tr-why">${esc(why)}</p>` : '<p class="tr-note">Tap something you give to take it back. Both players must accept the same trade.</p>'}`}
      ${s.done ? '<div class="tr-btns"><button class="hb pill-btn tr-close">Close</button></div>' : '<div class="tr-pick"><div class="tr-tabs"></div><div class="tr-items"></div></div>'}`;
    if (s.done) { $('.tr-close', body).onclick = () => close(); return; }
    body.querySelectorAll<HTMLElement>('.tr-side.me .tr-slot[data-i]').forEach((b) => { b.onclick = () => { s.give.splice(Number(b.dataset.i), 1); ctx.audio.play('close'); sendOffer(); }; });
    const acc = $<HTMLButtonElement>('.tr-accept', body);
    acc.disabled = !!why || (!s.give.length && !s.get.length);
    acc.onclick = () => { if (acc.disabled) return; s.myOk = !s.myOk; ctx.audio.play('click'); ctx.dm(s.peer, { k: 'trok', ok: s.myOk, sig: sig(s.give, s.get) }); draw(); maybeFinish(); };
    $('.tr-cancel', body).onclick = () => close();
    // your things to add
    const tabs = $('.tr-tabs', body), items = $('.tr-items', body);
    for (const t of ['Units', 'Skins', 'Accessories', 'Emotes', 'Coins', 'Gems']) {
      const b = el('button', 'hb stab' + (t === pick ? ' on' : ''), t); b.onclick = () => { pick = t; ctx.audio.play('click'); draw(); }; tabs.append(b);
    }
    const full = s.give.length >= TRADE_SLOTS;
    const add = (x: Item) => { if (!S || S.give.length >= TRADE_SLOTS) { ctx.toast(`Up to ${TRADE_SLOTS} things`); return; } S.give.push(x); ctx.audio.play('pop'); sendOffer(); };
    const tile = (img: string, name: string, onTap: () => void, extra = '', cls = '') => { const b = el('button', 'tr-tile ' + cls, `<img alt="" src="${img}"><span>${esc(name)}</span>${extra}`); b.onclick = onTap; items.append(b); };
    const gave = (pred: (x: Item) => boolean) => s.give.some(pred);
    if (pick === 'Units') {
      for (const o of inv.units) {
        if (gave((x) => x.kind === 'unit' && x.ref === o.uid)) continue;
        if (o.starter) continue; // your starting Peasant and Archer are yours to keep
        const u = unitDef(o.type, o.shiny);
        tile(thumbs.skin(encodeSkin(u.make()), u.acc, 128, true), u.name, () => add({ kind: 'unit', type: o.type, ...(o.shiny ? { shiny: true } : {}), ref: o.uid }), inv.inTeam(o.uid) ? '<i>in team</i>' : '', o.shiny ? 'shiny' : '');
      }
    } else if (pick === 'Skins') {
      for (const k of inv.skins) {
        if (gave((x) => x.kind === 'skin' && x.ref === k.uid)) continue;
        const ok = inv.canList(k.uid) && !k.price && inv.skins.length - s.give.filter((x) => x.kind === 'skin').length > 1;
        tile(thumbs.skin(k.data), k.name, () => { if (!ok) { ctx.toast('You can’t trade your equipped skin, a skin on sale or your last skin'); return; } add({ kind: 'skin', name: k.name, data: k.data, ...(k.from ? { from: k.from } : {}), ref: k.uid }); }, ok ? '' : '<i>can’t trade</i>', ok ? '' : 'off');
      }
    } else if (pick === 'Accessories') {
      for (const id of inv.acc) {
        const a = ACC_BY_ID.get(id); if (!a || gave((x) => x.kind === 'acc' && x.id === id)) continue;
        tile(thumbs.accessory(id), a.name, () => add({ kind: 'acc', id }));
      }
    } else if (pick === 'Emotes') {
      for (const id of inv.emotes) {
        const e = UNIT_EMOTES[id]; if (!e || gave((x) => x.kind === 'emote' && x.id === id)) continue;
        const u = UNIT_BY_ID.get(e.unit)!;
        tile(thumbs.skin(encodeSkin(u.make()), u.acc, 128, true), e.name, () => add({ kind: 'emote', id }));
      }
      if (!inv.emotes.length) items.append(el('p', 'soc-empty', 'No emotes to trade (the free ones can’t be traded). Win them from bosses!'));
    } else {
      const coins = pick === 'Coins', max = coins ? Math.min(MAX_COINS, inv.coins) : Math.min(MAX_GEMS, inv.gems);
      const already = s.give.find((x) => x.kind === (coins ? 'coins' : 'gems'));
      const box = el('div', 'tr-amount', `<label>${coins ? 'Coins' : 'Gems'} (1-${coins ? MAX_COINS : MAX_GEMS}) <input type="number" inputmode="numeric" min="1" max="${max}" value="${Math.min(max, coins ? 50 : 5)}"></label>`);
      const b = el('button', 'hb sbtn go', already ? 'Change' : 'Add') as HTMLButtonElement;
      b.disabled = max < 1;
      b.onclick = () => {
        const n = Math.round(Math.min(max, Math.max(1, Number($<HTMLInputElement>('input', box).value) || 0)));
        if (already) { (already as { n: number }).n = n; ctx.audio.play('pop'); sendOffer(); }
        else add(coins ? { kind: 'coins', n } : { kind: 'gems', n });
      };
      box.append(b); items.append(box);
      if (max < 1) items.append(el('p', 'soc-empty', `You have no ${coins ? 'coins' : 'gems'} to trade.`));
    }
    if (full) items.querySelectorAll('button').forEach((b) => { if (!b.closest('.tr-amount')) (b as HTMLButtonElement).disabled = true; });
  };
  redraw = draw; draw();
}

export const tradeIcon = () => ICONS.trade;
