// Peer-to-peer multiplayer over WebRTC (PeerJS).
// - Each server is one player's game acting as host. Its PeerJS id is PREFIX + "srv-" + a 5-character code,
//   which the PeerJS signaling server keeps unique.
// - A shared "directory" peer (claimed by whichever player finds it missing) collects heartbeats from every host,
//   so new players can join the fullest server (random pick on a tie).
// - Everyone sends heartbeats to their host; the host relays messages and sends position snapshots.
import Peer, { DataConnection, PeerOptions } from 'peerjs';
import { myPlace } from './place';

export interface Listing { lid: string; name: string; skin: string; price: number; likes: number; }
export interface PlayerInfo { id: string; pid: string; name: string; skin: string; x: number; y: number; z: number; ry: number; acc: string[]; team: string; market: Listing[]; }
export type Snap = [id: string, x: number, y: number, z: number, ry: number, spd: number, g: number];
export interface ServerInfo { code: string; players: number; place: string; }
export type NetState = 'offline' | 'connecting' | 'online';

export interface NetEvents {
  welcome(id: string): void;
  join(p: PlayerInfo): void;
  leave(id: string): void;
  snap(s: Snap[]): void;
  chat(id: string, m: string): void;
  emote(id: string, e: string): void;
  skin(id: string, skin: string): void;
  name(id: string, name: string): void;
  acc(id: string, acc: string[]): void;
  team(id: string, team: string): void;
  market(id: string, items: Listing[]): void;
  dm(from: string, d: Record<string, unknown>): void;
  status(s: NetState): void;
}
export interface Hello { pid: string; name: string; skin: string; x: number; y: number; z: number; ry: number; acc: string[]; team: string; market: Listing[]; }

const PREFIX = 'survivejoy-v1-';
const DIR_ID = PREFIX + 'directory';
const srvId = (code: string) => PREFIX + 'srv-' + code;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_PLAYERS = 20;
const newCode = () => Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function peerOptions(): PeerOptions {
  // ?peer=host:port lets you point the game at your own PeerJS signaling server
  const custom = new URLSearchParams(location.search).get('peer');
  const base: PeerOptions = { debug: 0, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] } };
  if (custom) { const [host, port] = custom.split(':'); return { ...base, host, port: Number(port) || 443, path: '/', secure: location.protocol === 'https:' && !/^(localhost|127\.)/.test(host) }; }
  return base;
}

/** Opens a Peer; resolves null if the id is taken or the signaling server can't be reached. */
function openPeer(id?: string, timeout = 10000): Promise<Peer | null> {
  return new Promise((res) => {
    const p = id ? new Peer(id, peerOptions()) : new Peer(peerOptions());
    const t = setTimeout(() => { p.destroy(); res(null); }, timeout);
    p.once('open', () => { clearTimeout(t); res(p); });
    p.once('error', () => { clearTimeout(t); p.destroy(); res(null); });
  });
}

/** Connects to a peer id; resolves null if it doesn't exist or doesn't open in time. */
function dial(from: Peer, to: string, timeout = 6000): Promise<DataConnection | null> {
  return new Promise((res) => {
    let done = false;
    const c = from.connect(to, { serialization: 'json', reliable: true });
    const finish = (v: DataConnection | null) => { if (done) return; done = true; clearTimeout(t); from.off('error', onErr); if (!v) c.close(); res(v); };
    const onErr = (e: { type: string; message?: string }) => { if (e.type === 'peer-unavailable' && (e.message || '').includes(to)) finish(null); };
    const t = setTimeout(() => finish(null), timeout);
    from.on('error', onErr);
    c.once('open', () => finish(c));
  });
}

// ---------------- directory (runs in whichever player claimed it) ----------------
class Directory {
  private servers = new Map<string, ServerInfo & { at: number }>();
  constructor(public peer: Peer) {
    peer.on('connection', (c) => {
      c.on('data', (raw) => {
        const m = raw as Record<string, unknown>;
        if (m.t === 'hb' && typeof m.code === 'string' && /^[A-Z0-9]{5}$/.test(m.code)) {
          this.set(m.code, Math.max(0, Math.min(99, Number(m.players) || 0)), String(m.place || '').slice(0, 40));
          c.send({ t: 'ok' });
        } else if (m.t === 'bye' && typeof m.code === 'string') this.servers.delete(m.code);
        else if (m.t === 'list') c.send({ t: 'servers', list: this.list() });
      });
    });
    peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
  }
  set(code: string, players: number, place: string) { this.servers.set(code, { code, players, place, at: Date.now() }); }
  list(): ServerInfo[] {
    const now = Date.now(); const out: ServerInfo[] = [];
    for (const [k, s] of this.servers) { if (now - s.at > 12000) this.servers.delete(k); else out.push({ code: s.code, players: s.players, place: s.place }); }
    return out;
  }
}

// ---------------- host room (runs in the hosting player's game) ----------------
interface Client { id: string; conn: DataConnection | null; info: PlayerInfo | null; spd: number; g: number; dirty: boolean; seen: number; msgs: number; chatAt: number; }
const clean = (s: unknown, n: number) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const num = (v: unknown, lim: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-lim, Math.min(lim, v)) : 0);
const SKIN_RE = /^[0-9a-v]{2304}$/;
const accList = (a: unknown) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string' && /^[a-z_]{1,20}$/.test(x)).slice(0, 3) : []);
const market = (a: unknown): Listing[] => (Array.isArray(a) ? a.slice(0, 6).filter((l) => l && SKIN_RE.test(l.skin) && typeof l.lid === 'string').map((l) => ({
  lid: clean(l.lid, 16), name: clean(l.name, 24) || 'Skin', skin: l.skin, price: Math.round(Math.max(10, Math.min(99999, Number(l.price) || 10))), likes: Math.max(0, Math.min(9999, Number(l.likes) || 0)),
})) : []);

class HostRoom {
  clients = new Map<string, Client>();
  private nextId = 2;
  private timers: number[] = [];
  constructor(public peer: Peer, public code: string, private local: (m: Record<string, unknown>) => void) {
    this.clients.set('1', { id: '1', conn: null, info: null, spd: 0, g: 1, dirty: false, seen: Date.now(), msgs: 0, chatAt: 0 });
    peer.on('connection', (conn) => {
      if (this.clients.size >= MAX_PLAYERS) { conn.on('open', () => { conn.send({ t: 'full' }); setTimeout(() => conn.close(), 500); }); return; }
      const c: Client = { id: String(this.nextId++), conn, info: null, spd: 0, g: 1, dirty: false, seen: Date.now(), msgs: 0, chatAt: 0 };
      this.clients.set(c.id, c);
      conn.on('data', (d) => this.handle(c, d as Record<string, unknown>));
      conn.on('close', () => this.drop(c));
      conn.on('error', () => this.drop(c));
    });
    peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
    this.timers.push(window.setInterval(() => this.tick(), 66));
    this.timers.push(window.setInterval(() => {
      const now = Date.now();
      for (const c of this.clients.values()) { c.msgs = 0; if (c.conn && now - c.seen > 10000) this.drop(c); }
      this.broadcast({ t: 'ping' });
    }, 1000));
  }
  get count() { return [...this.clients.values()].filter((c) => c.info).length; }
  private sendTo(c: Client, m: Record<string, unknown>) { if (c.conn) { if (c.conn.open) c.conn.send(m); } else this.local(m); }
  broadcast(m: Record<string, unknown>, except?: Client) { for (const c of this.clients.values()) if (c !== except && c.info) this.sendTo(c, m); }
  private drop(c: Client) {
    if (!this.clients.has(c.id)) return;
    this.clients.delete(c.id); c.conn?.close();
    if (c.info) this.broadcast({ t: 'leave', id: c.id });
  }
  handleLocal(m: Record<string, unknown>) { this.handle(this.clients.get('1')!, m); }
  private handle(c: Client, m: Record<string, unknown>) {
    c.seen = Date.now();
    if (!m || typeof m.t !== 'string' || ++c.msgs > 80) return;
    if (m.t === 'hello' && !c.info) {
      c.info = { id: c.id, pid: clean(m.pid, 24), name: clean(m.name, 16) || 'Guest' + c.id, skin: SKIN_RE.test(String(m.skin)) ? String(m.skin) : '',
        x: num(m.x, 60), y: num(m.y, 50), z: num(m.z, 60), ry: num(m.ry, 10), acc: accList(m.acc), team: clean(m.team, 6).toUpperCase(), market: market(m.market) };
      this.sendTo(c, { t: 'welcome', id: c.id, code: this.code });
      for (const o of this.clients.values()) if (o !== c && o.info) this.sendTo(c, { t: 'join', p: o.info });
      this.broadcast({ t: 'join', p: c.info }, c);
      return;
    }
    const i = c.info; if (!i) return;
    switch (m.t) {
      case 's': if (Array.isArray(m.p)) { const p = m.p as number[]; i.x = num(p[0], 60); i.y = num(p[1], 50); i.z = num(p[2], 60); i.ry = num(p[3], 10); c.spd = num(p[4], 1); c.g = p[5] ? 1 : 0; c.dirty = true; } break;
      case 'chat': { const now = Date.now(); const msg = clean(m.m, 120); if (msg && now - c.chatAt > 600) { c.chatAt = now; this.broadcast({ t: 'chat', id: c.id, m: msg }); } break; }
      case 'emote': if (['wave', 'dance', 'cheer', 'clap'].includes(String(m.e))) this.broadcast({ t: 'emote', id: c.id, e: m.e }, c); break;
      case 'skin': if (SKIN_RE.test(String(m.skin))) { i.skin = String(m.skin); this.broadcast({ t: 'skin', id: c.id, skin: i.skin }, c); } break;
      case 'name': { const n = clean(m.name, 16); if (n) { i.name = n; this.broadcast({ t: 'name', id: c.id, name: n }, c); } break; }
      case 'acc': i.acc = accList(m.acc); this.broadcast({ t: 'acc', id: c.id, acc: i.acc }, c); break;
      case 'team': i.team = clean(m.team, 6).toUpperCase(); this.broadcast({ t: 'team', id: c.id, team: i.team }); break;
      case 'market': i.market = market(m.items); this.broadcast({ t: 'market', id: c.id, items: i.market }); break;
      case 'dm': { const to = this.clients.get(String(m.to)); if (to?.info && m.d && typeof m.d === 'object' && JSON.stringify(m.d).length < 4000) this.sendTo(to, { t: 'dm', from: c.id, d: m.d }); break; }
    }
  }
  private tick() {
    const s: Snap[] = [];
    for (const c of this.clients.values()) if (c.dirty && c.info) { s.push([c.id, c.info.x, c.info.y, c.info.z, c.info.ry, c.spd, c.g]); c.dirty = false; }
    if (s.length) this.broadcast({ t: 'snap', s });
  }
  close() { this.timers.forEach(clearInterval); for (const c of this.clients.values()) c.conn?.close(); this.peer.destroy(); }
}

// ---------------- the client every player runs ----------------
export class Net {
  state: NetState = 'offline';
  myId = '';
  code = '';
  place = '';
  isHost = false;
  players = 1;
  private me: Peer | null = null;
  private host: DataConnection | null = null;
  private room: HostRoom | null = null;
  private dir: Directory | null = null;
  private dirConn: DataConnection | null = null;
  private dirSeen = 0;
  private lastHostMsg = 0;
  private sendTimer = 0;
  private gen = 0;
  private timers: number[] = [];
  private wanted = false;

  constructor(private ev: NetEvents, private hello: () => Hello) {
    window.addEventListener('pagehide', () => this.offline());
  }

  get online() { return this.state === 'online'; }

  private setState(s: NetState) { this.state = s; this.ev.status(s); }

  /** Finds the fullest server and joins it, or hosts a new one. */
  async start() {
    this.wanted = true;
    const gen = ++this.gen;
    this.teardown(); this.setState('connecting');
    const me = this.me ?? await openPeer();
    if (gen !== this.gen) { if (me && me !== this.me) me.destroy(); return; }
    if (!me) { this.setState('offline'); this.retryLater(gen); return; }
    this.me = me;
    me.on('disconnected', () => { if (!me.destroyed) me.reconnect(); });
    const list = (await this.listServers()).filter((s) => s.players < MAX_PLAYERS);
    if (gen !== this.gen) return;
    const most = Math.max(0, ...list.map((s) => s.players));
    const best = list.filter((s) => s.players === most).sort(() => Math.random() - 0.5);
    for (const s of best) { if (await this.joinCode(s.code, gen)) return; if (gen !== this.gen) return; }
    await this.hostNew(gen);
  }

  /** Returns a live link to the directory, dropping one that stopped answering. */
  private async dirLink(timeout = 5000): Promise<DataConnection | null> {
    if (this.dirConn && (!this.dirConn.open || Date.now() - this.dirSeen > 9000)) { this.dirConn.close(); this.dirConn = null; }
    if (this.dirConn || !this.me) return this.dirConn;
    const c = await dial(this.me, DIR_ID, timeout);
    if (!c) return null;
    this.dirConn = c; this.dirSeen = Date.now();
    c.on('data', () => { this.dirSeen = Date.now(); });
    c.on('close', () => { if (this.dirConn === c) this.dirConn = null; });
    return c;
  }

  /** Lists live servers from the directory, claiming the directory if nobody has it. */
  async listServers(): Promise<ServerInfo[]> {
    if (this.dir) return this.dir.list();
    if (!this.me) return [];
    for (let attempt = 0; attempt < 2; attempt++) {
      const c = await this.dirLink();
      if (c) {
        const list = await new Promise<ServerInfo[] | null>((res) => {
          const t = setTimeout(() => { c.off('data', on); res(null); }, 4000);
          const on = (d: unknown) => { const m = d as { t: string; list: ServerInfo[] }; if (m.t === 'servers') { clearTimeout(t); c.off('data', on); res(Array.isArray(m.list) ? m.list : []); } };
          c.on('data', on); c.send({ t: 'list' });
        });
        if (list) return list;
        c.close(); this.dirConn = null; // directory stopped answering: replace it
        continue;
      }
      if (await this.claimDirectory()) return this.dir!.list();
      await wait(300 + Math.random() * 700);
    }
    return [];
  }

  private async claimDirectory() {
    const p = await openPeer(DIR_ID, 6000);
    if (!p) return false;
    this.dir = new Directory(p); return true;
  }

  /** Joins a server by its 5-character code. */
  async joinCode(code: string, gen = ++this.gen): Promise<boolean> {
    code = code.toUpperCase().trim();
    if (!/^[A-Z0-9]{5}$/.test(code)) return false;
    this.wanted = true;
    if (gen === this.gen && (this.room || this.host)) this.teardown();
    this.setState('connecting');
    if (!this.me) { this.me = await openPeer(); if (!this.me) { this.setState('offline'); return false; } }
    const c = await dial(this.me, srvId(code));
    if (!c || gen !== this.gen) { c?.close(); if (gen === this.gen && !this.host && !this.room) this.setState('offline'); return false; }
    const ok = await new Promise<boolean>((res) => {
      const t = setTimeout(() => res(false), 5000);
      c.on('data', (d) => {
        const m = d as Record<string, unknown>;
        if (m.t === 'full') { clearTimeout(t); res(false); return; }
        if (m.t === 'welcome') { clearTimeout(t); res(true); }
        this.lastHostMsg = Date.now();
        this.dispatch(m);
      });
      c.send({ t: 'hello', ...this.hello() });
    });
    if (!ok || gen !== this.gen) { c.close(); return false; }
    this.host = c; this.code = code; this.isHost = false;
    c.on('close', () => this.lost(c));
    this.timers.push(window.setInterval(() => {
      if (Date.now() - this.lastHostMsg > 8000) this.lost(c);
      else this.send({ t: 'hb' });
    }, 2000));
    return true;
  }

  /** Hosts a brand-new server with a fresh unique code. */
  async hostNew(gen = ++this.gen) {
    this.wanted = true;
    if (this.room || this.host) this.teardown();
    this.setState('connecting');
    for (let i = 0; i < 6 && gen === this.gen; i++) {
      const code = newCode();
      const p = await openPeer(srvId(code), 8000);
      if (!p) continue; // code taken (or no signaling) — try another
      if (gen !== this.gen) { p.destroy(); return; }
      this.room = new HostRoom(p, code, (m) => this.dispatch(m));
      this.code = code; this.isHost = true; this.place = myPlace();
      this.room.handleLocal({ t: 'hello', ...this.hello() });
      this.heartbeat();
      this.timers.push(window.setInterval(() => this.heartbeat(), 4000));
      this.timers.push(window.setInterval(() => this.maybeMerge(gen), 10000));
      return;
    }
    if (gen === this.gen) { this.setState('offline'); this.retryLater(gen); }
  }

  private async heartbeat(): Promise<void> {
    if (!this.room || !this.me) return;
    const msg = { t: 'hb', code: this.code, players: this.room.count, place: this.place };
    this.players = this.room.count;
    if (this.dir) { this.dir.set(this.code, msg.players, msg.place); return; }
    const c = await this.dirLink(4000);
    if (!c) { if (await this.claimDirectory()) return this.heartbeat(); return; }
    c.send(msg);
  }

  /** A host that is alone moves to a busier server, so players gather in one place. */
  private async maybeMerge(gen: number) {
    if (!this.room || this.room.count > 1 || gen !== this.gen) return;
    const list = (await this.listServers()).filter((s) => s.code !== this.code && s.players < MAX_PLAYERS);
    const better = list.filter((s) => s.players > 1 || (s.players === 1 && s.code < this.code)).sort((a, b) => b.players - a.players)[0];
    if (!better || gen !== this.gen || !this.room || this.room.count > 1) return;
    const myGen = ++this.gen;
    this.teardown();
    if (!(await this.joinCode(better.code, myGen)) && myGen === this.gen) await this.hostNew(myGen);
  }

  private lost(c: DataConnection) {
    if (this.host !== c) return;
    this.host = null; this.timers.forEach(clearInterval); this.timers = [];
    this.setState('connecting');
    const gen = this.gen;
    setTimeout(() => { if (gen === this.gen && this.wanted) this.start(); }, 500 + Math.random() * 1500);
  }

  private retryLater(gen: number) { setTimeout(() => { if (gen === this.gen && this.wanted && this.state === 'offline') this.start(); }, 15000); }

  private dispatch(m: Record<string, unknown>) {
    switch (m.t) {
      case 'welcome': this.myId = String(m.id); this.code = String(m.code); this.players = 1; this.setState('online'); this.ev.welcome(this.myId); break;
      case 'join': this.players++; this.ev.join(m.p as PlayerInfo); break;
      case 'leave': this.players = Math.max(1, this.players - 1); this.ev.leave(String(m.id)); break;
      case 'snap': this.ev.snap(m.s as Snap[]); break;
      case 'chat': this.ev.chat(String(m.id), String(m.m)); break;
      case 'emote': this.ev.emote(String(m.id), String(m.e)); break;
      case 'skin': this.ev.skin(String(m.id), String(m.skin)); break;
      case 'name': this.ev.name(String(m.id), String(m.name)); break;
      case 'acc': this.ev.acc(String(m.id), m.acc as string[]); break;
      case 'team': this.ev.team(String(m.id), String(m.team)); break;
      case 'market': this.ev.market(String(m.id), m.items as Listing[]); break;
      case 'dm': this.ev.dm(String(m.from), m.d as Record<string, unknown>); break;
    }
  }

  send(o: Record<string, unknown>) {
    if (this.room) this.room.handleLocal(o);
    else if (this.host?.open) this.host.send(o);
  }
  dm(to: string, d: Record<string, unknown>) { this.send({ t: 'dm', to, d }); }

  /** throttled position update (~15Hz) */
  pose(x: number, y: number, z: number, ry: number, spd: number, g: boolean) {
    const now = performance.now();
    if (now - this.sendTimer < 66) return;
    this.sendTimer = now;
    this.send({ t: 's', p: [+x.toFixed(2), +y.toFixed(2), +z.toFixed(2), +ry.toFixed(2), +spd.toFixed(2), g ? 1 : 0] });
  }

  private teardown() {
    this.timers.forEach(clearInterval); this.timers = [];
    if (this.room) { if (this.dirConn?.open) this.dirConn.send({ t: 'bye', code: this.room.code }); this.room.close(); this.room = null; }
    if (this.host) { const h = this.host; this.host = null; h.close(); }
    this.isHost = false; this.code = ''; this.players = 1;
  }

  /** Leaves online play completely. */
  offline() {
    this.wanted = false; this.gen++;
    this.teardown();
    this.dir?.peer.destroy(); this.dir = null;
    this.dirConn?.close(); this.dirConn = null;
    this.me?.destroy(); this.me = null;
    this.setState('offline');
  }
}
