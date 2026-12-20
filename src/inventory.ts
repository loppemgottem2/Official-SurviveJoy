import { ACC_BY_ID, Slot, PRESET_SKINS } from './items';
import { UNIT_BY_ID } from './units';
import { levelV4, levelV5, levelV6 } from './rpgmap';
import { decodeSkin, encodeSkin, Skin } from './skin';

export interface OwnedUnit { uid: string; type: string; /** your starting Peasant or Archer: can't be traded or crafted away */ starter?: boolean; /** a Shiny unit (Reflective card: +25 armor, can't be crafted) */ shiny?: boolean; }
export const TEAM_SIZE = 6;
export const MAX_SAME = 6; // at most this many of the same unit in the bag
export const SAVED_TEAMS = 10; // how many team layouts you can save
export interface OwnedSkin { uid: string; name: string; data: string; from?: string; price?: number; likes?: string[]; }
export const TRADES_A_DAY = 3;
const TRADE_KEY = 'sj.trades';
const ADMIN_LENT = 'sj.adminLent'; // admin "All boss items": the ones it lent (taken back when it's switched off)
const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD, local day
export const SELL_FEE = 0.1; // 10% of every sale is removed as a market fee
export const MIN_PRICE = 10, MAX_PRICE = 99999;

// Your save lives in this browser's storage, which stays the same when the game updates.
// Keep this key forever: changing it would make every player start over. A backup copy is
// written next to it, and anything a newer/older version doesn't recognise is kept, not deleted.
const KEY = 'sj.inv2', BACKUP = 'sj.inv2.bak', SAVE_VERSION = 3;
const newId = () => Math.random().toString(36).slice(2, 10);
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } };

export interface EncyTop { key: string; type: string; k: number; boss: number; lvl: number; nick: string; lv: number; kills: number; wins: number; /** times you knocked it out / beat its team */ pk?: number; pw?: number; }
export interface Ency { types: Record<string, { kills: number; wins: number; pk?: number; pw?: number }>; top: EncyTop[]; seeded?: number; /** the strongest enemies met in the secret levels (beyond the portal): their own list */ beyond?: EncyTop[]; /** every enemy met in the purple and dark purple levels: their own list (All Purple levels), not in the Top 50 */ purple?: EncyTop[]; /** the Top 50 was full at least once */ full?: boolean;
  /** Dangerous levels: per level id, times fought (f), lost (l), won (w) and your units knocked out there (d), until you first beat it; after that
   *  they're counted on their own (a), so replays when you're much stronger don't hide how hard it was */ hard?: Record<string, { f: number; l: number; d: number; w?: number; a?: { f: number; l: number; d: number; w: number } }>;
  /** Champions: per level id, its starred enemies (slot, unit kind, stars 1-3) */ champ?: Record<string, { s: number; t: string; n: number }[]>; }
/** a secret level (beyond the portal) */
export const isSecretLv = (lv: number) => lv >= 9000;
export const TOP_N = 50;

export class Inventory {
  playerId: string;
  coins = 0;
  gems = 0;
  /** Experience: your player level comes from this (see level / levelProgress). */
  xp = 0;
  /** Enemy Coins: only used (and seen) in Online RPG's Enemy Builder; -1 = never opened it (you get a starting gift) */
  enemyCoins = -1;
  skins: OwnedSkin[] = [];
  equipped = '';
  acc: string[] = [];
  accOn: Partial<Record<Slot, string>> = {};
  /** unit emotes won from bosses ('idle_zombie', ...) */
  emotes: string[] = [];
  /** boss levels whose secret rewards you already got */
  bossPrizes: number[] = [];
  /** where each accessory came from: the boss level that gave it (lv) or the Shop price paid (price), and when */
  accFrom: Record<string, { lv?: number; price?: number; at: number; /** a Jello/Reflective item: rolled in the Shop (tries = rolls it took, spent = coins those rolls cost) */ roll?: number; spent?: number }> = {};
  /** Encyclopedia: enemy unit kinds you've fought (kills = your units they knocked out, wins = fights their team won)
   *  and the strongest single enemies you've met (each one is a spot in a level: "lv:slot"). */
  ency: Ency = { types: {}, top: [] };
  units: OwnedUnit[] = [];
  /** Unit uids in your team (up to TEAM_SIZE). */
  team: string[] = [];
  /** saved team layouts (up to 10 slots; null = empty slot) */
  savedTeams: ({ name: string; team: string[] } | null)[] = [];
  /** Unit types you have owned at least once (shown in crate previews). */
  seen: string[] = [];
  onChange?: () => void;
  /** Saved things this version doesn't know (e.g. a unit from another version): kept so they come back. */
  private kept: { units: OwnedUnit[]; acc: string[]; skins: OwnedSkin[] } = { units: [], acc: [], skins: [] };

  constructor() {
    this.playerId = get('sj.uid') || newId() + newId();
    set('sj.uid', this.playerId);
    type Saved = Partial<Inventory> & { kept?: Inventory['kept']; lvIds?: number };
    const read = (k: string): Saved | null => { try { const d = JSON.parse(get(k) || 'null'); return d && Array.isArray(d.skins) && d.skins.length ? d : null; } catch { return null; } };
    const data = read(KEY) ?? read(BACKUP); // if the main save is ever damaged, use the backup
    if (data) {
      const k = data.kept;
      if (k) this.kept = { units: Array.isArray(k.units) ? k.units : [], acc: Array.isArray(k.acc) ? k.acc : [], skins: Array.isArray(k.skins) ? k.skins : [] };
      // bring back anything kept from before that this version now knows again
      data.units = [...(data.units || []), ...this.kept.units]; data.acc = [...(data.acc || []), ...this.kept.acc]; data.skins = [...(data.skins || []), ...this.kept.skins];
      // the Shell Warrior's reward used to be the Mystic Shell; it's the Crab Claw Hammer now
      if (data.acc.includes('mystic_shell')) {
        data.acc = [...new Set(data.acc.map((id) => (id === 'mystic_shell' ? 'w_claw_hammer' : id)))];
        if (data.accOn?.handL === 'mystic_shell') { delete data.accOn.handL; data.accOn.handR = 'w_claw_hammer'; }
      }
      this.kept = {
        units: data.units.filter((u) => !UNIT_BY_ID.has(u.type)),
        acc: data.acc.filter((id) => !ACC_BY_ID.has(id)),
        skins: data.skins.filter((s) => !decodeSkin(s.data)),
      };
      this.coins = Number(data.coins) || 0;
      this.gems = Number.isFinite(Number(data.gems)) && data.gems !== undefined ? Number(data.gems) : 15;
      this.xp = Math.max(0, Number(data.xp) || 0);
      this.skins = data.skins.filter((s) => decodeSkin(s.data));
      // upgrade skins saved in the old 8x8 format to the new pixel size
      for (const k of this.skins) if (!k.data.startsWith('h1')) k.data = encodeSkin(decodeSkin(k.data)!);
      this.equipped = data.equipped || '';
      this.acc = (data.acc || []).filter((id) => ACC_BY_ID.has(id));
      this.accOn = data.accOn || {};
      this.enemyCoins = typeof data.enemyCoins === 'number' && data.enemyCoins >= -1 ? Math.floor(data.enemyCoins) : -1;
      this.emotes = Array.isArray(data.emotes) ? data.emotes.filter((e) => typeof e === 'string') : [];
      this.bossPrizes = Array.isArray(data.bossPrizes) ? data.bossPrizes.filter((n) => typeof n === 'number') : [];
      this.accFrom = data.accFrom && typeof data.accFrom === 'object' ? data.accFrom : {};
      this.ency = data.ency && typeof data.ency === 'object' && data.ency.types && Array.isArray(data.ency.top) ? data.ency : { types: {}, top: [] };
      // enemies from the secret levels have their own list (Beyond the Portal), not the Top 50
      if (!Array.isArray(this.ency.beyond)) this.ency.beyond = [];
      if (this.ency.top.some((t) => isSecretLv(t.lv))) { this.ency.beyond.push(...this.ency.top.filter((t) => isSecretLv(t.lv))); this.ency.top = this.ency.top.filter((t) => !isSecretLv(t.lv)); this.ency.beyond.sort((a, b) => b.lvl - a.lvl).splice(TOP_N); }
      // level numbers saved before the levels in the gaps were added (131 levels): the same spots, new numbers
      if ((data.lvIds ?? 0) < 4) {
        this.bossPrizes = this.bossPrizes.map(levelV4).filter((n) => n > 0);
        for (const f of Object.values(this.accFrom)) if (f && f.lv) f.lv = levelV4(f.lv) || undefined;
        for (const t of this.ency.top) { t.lv = levelV4(t.lv); const [, slot] = String(t.key).split(':'); t.key = `${t.lv}:${slot}`; }
        this.ency.top = this.ency.top.filter((t) => t.lv > 0);
      }
      // level numbers saved before the newest batch of levels: the same spots, new numbers
      if ((data.lvIds ?? 0) < 5) {
        this.bossPrizes = this.bossPrizes.map(levelV5).filter((n) => n > 0);
        for (const f of Object.values(this.accFrom)) if (f && f.lv) f.lv = levelV5(f.lv) || undefined;
        for (const t of this.ency.top) { t.lv = levelV5(t.lv); const [, slot] = String(t.key).split(':'); t.key = `${t.lv}:${slot}`; }
        this.ency.top = this.ency.top.filter((t) => t.lv > 0);
      }
      // level numbers saved before the tents, barns and new boss levels: the level on the same spot now
      if ((data.lvIds ?? 0) < 6) {
        this.bossPrizes = this.bossPrizes.map(levelV6).filter((n) => n > 0);
        for (const f of Object.values(this.accFrom)) if (f && f.lv) f.lv = levelV6(f.lv) || undefined;
        for (const t of this.ency.top) { t.lv = levelV6(t.lv); const [, slot] = String(t.key).split(':'); t.key = `${t.lv}:${slot}`; }
        this.ency.top = this.ency.top.filter((t) => t.lv > 0);
      }
      this.seen = Array.isArray(data.seen) ? data.seen.filter((t) => UNIT_BY_ID.has(t)) : [];
      this.units = (data.units || []).filter((u) => UNIT_BY_ID.has(u.type));
      if (!Array.isArray(data.units)) this.units = [{ uid: newId(), type: 'peasant' }];
      // at most MAX_SAME of each unit: extras from before the limit are removed, keeping the ones in your team
      // first, then ones in a saved team, then the oldest
      {
        const inTeam = new Set<string>(Array.isArray(data.team) ? data.team : []);
        const inSaved = new Set<string>((Array.isArray(data.savedTeams) ? data.savedTeams : []).flatMap((t) => (t && Array.isArray(t.team) ? t.team : [])));
        const rank = (u: OwnedUnit) => (inTeam.has(u.uid) ? 0 : inSaved.has(u.uid) ? 1 : 2);
        const keep = new Set<string>(), byType = new Map<string, OwnedUnit[]>();
        for (const u of this.units) { if (!byType.has(u.type)) byType.set(u.type, []); byType.get(u.type)!.push(u); }
        for (const list of byType.values()) [...list].sort((x, y) => rank(x) - rank(y)).slice(0, MAX_SAME).forEach((u) => keep.add(u.uid));
        this.units = this.units.filter((u) => keep.has(u.uid));
      }
      this.savedTeams = Array.isArray(data.savedTeams) ? data.savedTeams.slice(0, SAVED_TEAMS).map((t) => (t && Array.isArray(t.team) ? { name: String(t.name || 'Team').slice(0, 20), team: t.team.filter((x) => typeof x === 'string').slice(0, TEAM_SIZE) } : null)) : [];
      this.team = Array.isArray(data.team) ? data.team.filter((id) => this.units.some((u) => u.uid === id)).slice(0, TEAM_SIZE) : this.units.slice(0, 1).map((u) => u.uid);
    }
    if (!this.skins.length) {
      // first run: everyone starts with the free Red Classic skin
      const red = PRESET_SKINS[0];
      this.skins.push({ uid: newId(), name: red.name, data: encodeSkin(red.make()), from: red.id });
      const old = get('sj.skin'); // keep a custom skin made before the Bag existed
      if (old && decodeSkin(old) && old !== this.skins[0].data) this.skins.push({ uid: newId(), name: 'My Outfit', data: encodeSkin(decodeSkin(old)!) });
      this.equipped = this.skins[this.skins.length - 1].uid;
      this.coins = 400 + (Number(get('sj.coins')) || 0); // a new player starts with 400 coins and 20 gems
      this.gems = 20;
      this.units = [{ uid: newId(), type: 'peasant', starter: true }, { uid: newId(), type: 'archer', starter: true }]; // and a Peasant and an Archer, both in the team (yours to keep)
      this.team = this.units.map((u) => u.uid);
    }
    for (const u of this.units) if (!this.seen.includes(u.type)) this.seen.push(u.type);
    // saves made before starters were marked: your first Peasant and first Archer are your starting ones
    if (!this.units.some((u) => u.starter)) for (const t of ['peasant', 'archer']) { const u = this.units.find((x) => x.type === t && !x.shiny); if (u) u.starter = true; }
    if (!this.skins.some((s) => s.uid === this.equipped)) this.equipped = this.skins[0].uid;
    this.save();
  }

  save() {
    const json = JSON.stringify({ v: SAVE_VERSION, savedAt: Date.now(), coins: this.coins, gems: this.gems, xp: this.xp, skins: this.skins, equipped: this.equipped, acc: this.acc, accOn: this.accOn, enemyCoins: this.enemyCoins, emotes: this.emotes, lvIds: 6, bossPrizes: this.bossPrizes, accFrom: this.accFrom, ency: this.ency, units: this.units, team: this.team, savedTeams: this.savedTeams, seen: this.seen, kept: this.kept });
    set(KEY, json); set(BACKUP, json);
    this.onChange?.();
  }

  get current(): OwnedSkin { return this.skins.find((s) => s.uid === this.equipped)!; }
  currentSkin(): Skin { return decodeSkin(this.current.data)!; }
  accIds(): string[] { return Object.values(this.accOn).filter((id): id is string => !!id && this.acc.includes(id)); }
  ownsCatalog(id: string) { return this.skins.some((s) => s.from === id); }

  spend(n: number) { if (this.coins < n) return false; this.coins -= n; this.save(); return true; }
  /** takes up to n coins (never below 0) */
  lose(n: number) { this.coins = Math.max(0, this.coins - n); this.save(); }
  earn(n: number) { this.coins += n; this.save(); }
  earnEnemy(n: number) { this.enemyCoins = Math.max(0, this.enemyCoins) + Math.max(0, Math.round(n)); this.save(); }
  spendEnemy(n: number) { if (this.enemyCoins < n) return false; this.enemyCoins -= n; this.save(); return true; }
  earnGems(n: number) { this.gems += n; this.save(); }
  spendGems(n: number) { if (this.gems < n) return false; this.gems -= n; this.save(); return true; }
  /** XP needed to go from level n to n+1: 100, 150, 200, ... */
  static need(n: number) { return 100 + 50 * (n - 1); }
  get level() { let n = 1, x = this.xp; while (x >= Inventory.need(n)) { x -= Inventory.need(n); n++; } return n; }
  /** 0..1 of the way to the next level */
  get levelProgress() { let n = 1, x = this.xp; while (x >= Inventory.need(n)) { x -= Inventory.need(n); n++; } return x / Inventory.need(n); }
  /** XP into the current level and XP that level needs in all. */
  get levelXp() { let n = 1, x = this.xp; while (x >= Inventory.need(n)) { x -= Inventory.need(n); n++; } return { have: x, need: Inventory.need(n) }; }
  /** Add XP; returns how many levels you went up (each level up also gives 20 coins and 2 gems). */
  addXp(n: number) { const before = this.level; this.xp += Math.max(0, Math.round(n)); const up = this.level - before; if (up > 0) { this.gems += 2 * up; this.coins += 20 * up; } this.save(); return up; }

  addSkin(name: string, data: string, from?: string) {
    const s: OwnedSkin = { uid: newId(), name: name.slice(0, 24), data, from };
    this.skins.push(s); this.save(); return s;
  }
  canDelete(uid: string) { return this.skins.length > 1 && !this.find(uid)?.price; }
  deleteSkin(uid: string) {
    if (!this.canDelete(uid)) return false;
    this.skins = this.skins.filter((s) => s.uid !== uid);
    if (this.equipped === uid) this.equipped = this.skins[0].uid;
    this.save(); return true;
  }
  find(uid: string) { return this.skins.find((s) => s.uid === uid); }
  equip(uid: string) { const s = this.find(uid); if (!s || s.price) return false; this.equipped = uid; this.save(); return true; }
  /** Saving an edited skin: once it's changed at all it's your own skin, no longer the Shop's (e.g. Red Classic),
   *  so the Shop sells you that one again and you can make as many skins as you like from it. */
  updateSkin(uid: string, skin: Skin) { const s = this.find(uid); if (s) { const d = encodeSkin(skin); if (d !== s.data) delete s.from; s.data = d; this.save(); } }

  // ---- selling ----
  canList(uid: string) { return this.skins.length > 1 && this.equipped !== uid; }
  list(uid: string, price: number) {
    const s = this.find(uid); if (!s || !this.canList(uid)) return false;
    s.price = Math.round(Math.min(MAX_PRICE, Math.max(MIN_PRICE, price))); s.likes = s.likes || []; this.save(); return true;
  }
  unlist(uid: string) { const s = this.find(uid); if (s) { delete s.price; this.save(); } }
  listings() { return this.skins.filter((s) => s.price).map((s) => ({ lid: s.uid, name: s.name, skin: s.data, price: s.price!, likes: s.likes?.length ?? 0 })); }
  /** toggles a like from another player; returns true if it changed */
  like(uid: string, fromPlayer: string, on: boolean) {
    const s = this.find(uid); if (!s || !s.price) return false;
    const l = s.likes || (s.likes = []); const i = l.indexOf(fromPlayer);
    if (on && i < 0) l.push(fromPlayer); else if (!on && i >= 0) l.splice(i, 1); else return false;
    this.save(); return true;
  }
  /** completes a sale; returns the sold skin or null */
  sell(uid: string, price: number) {
    const s = this.find(uid);
    if (!s || !s.price || s.price !== price || this.skins.length < 2) return null;
    this.skins = this.skins.filter((x) => x.uid !== uid);
    if (this.equipped === uid) this.equipped = this.skins[0].uid;
    this.coins += Math.floor(price * (1 - SELL_FEE));
    this.save(); return s;
  }

  // ---- accessories ----
  buyAcc(id: string, price: number) { if (this.acc.includes(id) || !this.spend(price)) return false; this.acc.push(id); this.accFrom[id] = { price, at: Date.now() }; this.save(); return true; }
  /** Trading: take an accessory or emote out of your bag (it's taken off first if you're wearing it). */
  removeAcc(id: string) {
    if (!this.acc.includes(id)) return false;
    this.acc = this.acc.filter((x) => x !== id);
    for (const k of Object.keys(this.accOn) as Slot[]) if (this.accOn[k] === id) delete this.accOn[k];
    delete this.accFrom[id]; this.legit('acc:' + id); this.save(); return true;
  }
  removeEmote(id: string) { if (!this.emotes.includes(id)) return false; this.legit('emote:' + id); this.emotes = this.emotes.filter((x) => x !== id); this.save(); return true; }
  /** Trading: you can make TRADES_A_DAY trades a day (counted per day on this device). */
  tradesLeft() {
    try { const d = JSON.parse(localStorage.getItem(TRADE_KEY) || 'null'); return d && d.day === today() ? Math.max(0, TRADES_A_DAY - d.n) : TRADES_A_DAY; } catch { return TRADES_A_DAY; }
  }
  useTrade() { const n = TRADES_A_DAY - this.tradesLeft() + 1; try { localStorage.setItem(TRADE_KEY, JSON.stringify({ day: today(), n })); } catch { /* */ } }
  grantEmote(id: string) { if (this.emotes.includes(id)) return this.legit('emote:' + id); this.emotes.push(id); this.save(); return true; }
  // ---- admin "All boss items": what it lent you (kept apart, so unchecking takes back only those) ----
  adminLent(): string[] { try { const v = JSON.parse(localStorage.getItem(ADMIN_LENT) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } }
  private setLent(v: string[]) { try { localStorage.setItem(ADMIN_LENT, JSON.stringify(v)); } catch { /* storage unavailable */ } }
  /** you just won (or traded for) something the admin tool had lent you: it's yours for real now */
  private legit(key: string) { const v = this.adminLent(); if (!v.includes(key)) return false; this.setLent(v.filter((x) => x !== key)); return true; }
  /** give every item in the list you don't have; remembers which ones it gave */
  adminLend(items: { kind: string; id: string }[]) {
    const lent = this.adminLent();
    for (const p of items) {
      if (p.kind === 'acc' && !this.acc.includes(p.id)) { this.acc.push(p.id); lent.push('acc:' + p.id); }
      else if (p.kind === 'emote' && !this.emotes.includes(p.id)) { this.emotes.push(p.id); lent.push('emote:' + p.id); }
    }
    this.setLent(lent); this.save();
  }
  /** take back only what adminLend gave (not anything you got yourself) */
  adminTakeBack() {
    for (const k of this.adminLent()) { const [kind, id] = [k.slice(0, k.indexOf(':')), k.slice(k.indexOf(':') + 1)]; if (kind === 'acc') this.removeAcc(id); else this.removeEmote(id); }
    this.setLent([]); this.save();
  }
  /** lv: the boss level that gave it */
  /** An enemy kind met in battle (shows up in the Encyclopedia). */
  /** Dangerous levels: count a fight (f), a loss (l) or one of your units knocked out (d) on a level */
  lvStat(id: number, k: 'f' | 'l' | 'd' | 'w', after = false, n = 1) {
    if (n <= 0) return;
    const h = (this.ency.hard ??= {}), r = (h[id] ??= { f: 0, l: 0, d: 0 });
    if (after) { const a = (r.a ??= { f: 0, l: 0, d: 0, w: 0 }); a[k] += n; } else r[k] = (r[k] ?? 0) + n;
    this.save();
  }
  /** Champions: the starred enemies on a level */
  /** (never on a level you haven't played yet) */
  champsOf(id: number) {
    const h = this.ency.hard?.[id]; let played = !!h && (h.f > 0 || h.l > 0 || (h.a?.f ?? 0) > 0);
    if (!played) { try { played = localStorage.getItem('sj.fought.' + id) === '1'; } catch { /* fine */ } }
    return played ? this.ency.champ?.[id] ?? [] : [];
  }
  /** You lost a level, and its enemy in this slot did the most damage (not a boss): it may earn a star (44%, at most
   *  two starred enemies a level) or, already starred, one more (5% for a 2nd, 1% for a 3rd). */
  /** you beat this level: its Battle Experienced enemies lose their stars */
  champClear(id: number) { if (this.ency.champ?.[id]?.length) { delete this.ency.champ[id]; this.save(); } }
  champWin(id: number, slot: number, type: string) {
    const all = (this.ency.champ ??= {}), list = (all[id] ??= []).filter((c) => c.t === type || c.s !== slot);
    all[id] = list;
    const c = list.find((x) => x.s === slot);
    if (!c) { if (list.length < 2 && Math.random() < 0.35) list.push({ s: slot, t: type, n: 1 }); }
    else if (c.n === 1 && Math.random() < 0.05) c.n = 2;
    else if (c.n === 2 && Math.random() < 0.01) c.n = 3;
    this.save();
  }
  meetType(type: string) { if (!this.ency.types[type]) { this.ency.types[type] = { kills: 0, wins: 0 }; this.save(); } }
  /** One of the strongest enemies met: kept if it's in the top 15 by its unit level. */
  meetTop(e: Omit<EncyTop, 'kills' | 'wins'>, purple = false) {
    // secret levels: Beyond the Portal; purple and dark purple levels: All Purple levels (every one of them kept)
    const list = isSecretLv(e.lv) ? (this.ency.beyond ??= []) : purple ? (this.ency.purple ??= []) : this.ency.top;
    const old = list.find((x) => x.key === e.key);
    if (old) { Object.assign(old, e); } else list.push({ ...e, kills: 0, wins: 0 });
    list.sort((a, b) => b.lvl - a.lvl); if (!purple) list.length = Math.min(list.length, TOP_N);
    if (this.ency.top.length >= TOP_N) this.ency.full = true;
    this.save();
  }
  /** every enemy in the Top 50 and in Beyond the Portal */
  private allTop() { return [...this.ency.top, ...(this.ency.beyond ?? []), ...(this.ency.purple ?? [])]; }
  /** moves purple levels' enemies out of the Top 50 into All Purple levels (they used to be in the Top 50) */
  splitPurple(isPurple: (lv: number) => boolean) {
    const out = this.ency.top.filter((t) => isPurple(t.lv)); if (!out.length) return;
    const p = (this.ency.purple ??= []);
    for (const t of out) if (!p.some((x) => x.key === t.key)) p.push(t);
    p.sort((a, b) => b.lvl - a.lvl); this.ency.top = this.ency.top.filter((t) => !isPurple(t.lv)); this.save();
  }
  /** An enemy knocked out one of your units. */
  encyKill(type: string, key: string) { this.meetType(type); this.ency.types[type].kills++; const t = this.allTop().find((x) => x.key === key); if (t) t.kills++; this.save(); }
  /** The enemy team beat you: every kind (once) and every top enemy in it gets a win. */
  encyWin(types: string[], keys: string[]) { for (const t of new Set(types)) { this.meetType(t); this.ency.types[t].wins++; } for (const t of this.allTop()) if (keys.includes(t.key)) t.wins++; this.save(); }
  /** You knocked out an enemy of this kind (and this top enemy, if it's one). */
  encyYouKill(type: string, key: string) { this.meetType(type); const s = this.ency.types[type]; s.pk = (s.pk ?? 0) + 1; const t = this.allTop().find((x) => x.key === key); if (t) t.pk = (t.pk ?? 0) + 1; this.save(); }
  /** You beat a team: every kind (once) and every top enemy in it counts a win for you. */
  encyYouWin(types: string[], keys: string[]) { for (const t of new Set(types)) { this.meetType(t); const s = this.ency.types[t]; s.pw = (s.pw ?? 0) + 1; } for (const t of this.allTop()) if (keys.includes(t.key)) t.pw = (t.pw ?? 0) + 1; this.save(); }
  /** a Jello/Reflective roll in the Shop that hit (tries: how many rolls it took) */
  rollAcc(id: string, tries: number, spent?: number) { if (this.acc.includes(id)) return false; this.acc.push(id); this.accFrom[id] = { roll: tries, spent, at: Date.now() }; this.save(); return true; }
  grantAcc(id: string, lv?: number) { if (this.acc.includes(id)) { if (!this.legit('acc:' + id)) return false; if (lv) this.accFrom[id] = { lv, at: Date.now() }; this.save(); return true; } this.acc.push(id); if (lv) this.accFrom[id] = { lv, at: Date.now() }; this.save(); return true; }
  takeOffAll() { this.accOn = {}; this.save(); }
  toggleAcc(id: string) {
    const a = ACC_BY_ID.get(id); if (!a || !this.acc.includes(id)) return;
    this.accOn[a.slot] = this.accOn[a.slot] === id ? undefined : id; this.save();
  }
  // ---- team units ----
  /** How many units of one type you have. */
  /** how many of a unit you have: normal cards and Reflective cards each have their own limit (MAX_SAME) */
  countUnit(type: string, shiny = false) { return this.units.filter((u) => u.type === type && !!u.shiny === shiny).length; }
  /** Adds a unit to the bag, unless you already have MAX_SAME of that type (then nothing is added and it returns null). */
  addUnit(type: string, shiny = false) {
    if (!this.seen.includes(type)) this.seen.push(type);
    if (this.countUnit(type, shiny) >= MAX_SAME) { this.save(); return null; }
    const u: OwnedUnit = shiny ? { uid: newId(), type, shiny: true } : { uid: newId(), type }; this.units.push(u); this.save(); return u;
  }
  /** your starting Peasant or Archer: can't be traded or crafted away */
  isStarter(uid: string) { return !!this.units.find((u) => u.uid === uid)?.starter; }
  removeUnits(uids: string[]) { this.units = this.units.filter((u) => !uids.includes(u.uid)); this.team = this.team.filter((id) => !uids.includes(id)); this.save(); }
  /** Save the current team into slot i (0-9). */
  saveTeam(i: number, name?: string) { if (i < 0 || i >= SAVED_TEAMS) return; while (this.savedTeams.length <= i) this.savedTeams.push(null); this.savedTeams[i] = { name: (name || this.savedTeams[i]?.name || `Team ${i + 1}`).slice(0, 20), team: [...this.team] }; this.save(); }
  /** Use the team saved in slot i; units you no longer have are left out. Returns how many were missing. */
  loadTeam(i: number) { const t = this.savedTeams[i]; if (!t) return 0; const have = t.team.filter((id) => this.units.some((u) => u.uid === id)); this.team = have.slice(0, TEAM_SIZE); this.save(); return t.team.length - have.length; }
  deleteTeam(i: number) { if (this.savedTeams[i]) { this.savedTeams[i] = null; this.save(); } }
  inTeam(uid: string) { return this.team.includes(uid); }
  addToTeam(uid: string) { if (this.team.length >= TEAM_SIZE || this.inTeam(uid) || !this.units.some((u) => u.uid === uid)) return false; this.team.push(uid); this.save(); return true; }
  removeFromTeam(uid: string) { this.team = this.team.filter((id) => id !== uid); this.save(); }
}
