// Friends, friend requests and private messages ("mail").
// Everything goes peer-to-peer through the server you're in, so you can reach players who are
// in your server now. Mail to a friend who isn't here waits and is delivered when you meet again.
const store = {
  get: (k: string, d: string) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* */ } },
};

export interface Friend { pid: string; name: string; }
export interface Mail { id: string; pid: string; name: string; text: string; at: number; mine: boolean; read: boolean; }
interface Data { friends: Friend[]; incoming: Friend[]; outgoing: string[]; mail: Mail[]; outbox: { id: string; pid: string; text: string }[]; }
export interface Online { id: string; pid: string; name: string; /** their Player ID and role (shown on their card) */ vid?: string; role?: 'owner' | 'admin' | 'player'; }

const KEY = 'sj.social';
const MAX_MAIL = 300;
const newId = () => Math.random().toString(36).slice(2, 10);

export class Social {
  d: Data;
  onChange?: () => void;
  constructor(
    private me: () => { pid: string; name: string },
    private online: () => Online[],
    private dm: (netId: string, d: Record<string, unknown>) => void,
    private notify: (m: string) => void,
  ) {
    let d: Partial<Data> = {};
    try { d = JSON.parse(store.get(KEY, '{}')); } catch { d = {}; }
    this.d = { friends: d.friends ?? [], incoming: d.incoming ?? [], outgoing: d.outgoing ?? [], mail: d.mail ?? [], outbox: d.outbox ?? [] };
  }
  private save() { store.set(KEY, JSON.stringify(this.d)); this.onChange?.(); }

  isFriend(pid: string) { return this.d.friends.some((f) => f.pid === pid); }
  requested(pid: string) { return this.d.outgoing.includes(pid); }
  hasIncoming(pid: string) { return this.d.incoming.some((f) => f.pid === pid); }
  netId(pid: string) { return this.online().find((o) => o.pid === pid)?.id; }
  nameOf(pid: string) { return this.online().find((o) => o.pid === pid)?.name ?? this.d.friends.find((f) => f.pid === pid)?.name ?? this.d.mail.find((m) => m.pid === pid)?.name ?? 'Player'; }

  // ---- friends ----
  request(pid: string) {
    const id = this.netId(pid); if (!id || this.isFriend(pid)) return false;
    if (this.hasIncoming(pid)) { this.accept(pid); return true; }
    if (!this.requested(pid)) this.d.outgoing.push(pid);
    this.dm(id, { k: 'freq', ...this.me() }); this.save(); return true;
  }
  accept(pid: string) {
    const f = this.d.incoming.find((x) => x.pid === pid); if (!f) return;
    this.d.incoming = this.d.incoming.filter((x) => x.pid !== pid);
    this.addFriend(f);
    const id = this.netId(pid); if (id) this.dm(id, { k: 'facc', ...this.me() });
    this.save();
  }
  decline(pid: string) { this.d.incoming = this.d.incoming.filter((x) => x.pid !== pid); this.save(); }
  unfriend(pid: string) { this.d.friends = this.d.friends.filter((x) => x.pid !== pid); this.save(); const id = this.netId(pid); if (id) this.dm(id, { k: 'funf', ...this.me() }); }
  private addFriend(f: Friend) { if (!this.isFriend(f.pid)) this.d.friends.push({ pid: f.pid, name: f.name }); this.d.outgoing = this.d.outgoing.filter((p) => p !== f.pid); }

  // ---- mail ----
  send(pid: string, text: string) {
    text = text.trim().slice(0, 300); if (!text) return;
    const m: Mail = { id: newId(), pid, name: this.nameOf(pid), text, at: Date.now(), mine: true, read: true };
    this.d.mail.push(m); this.d.mail = this.d.mail.slice(-MAX_MAIL);
    const id = this.netId(pid);
    if (id) this.dm(id, { k: 'mail', mid: m.id, text, ...this.me() }); else this.d.outbox.push({ id: m.id, pid, text });
    this.save();
  }
  thread(pid: string) { return this.d.mail.filter((m) => m.pid === pid); }
  markRead(pid: string) { let ch = false; for (const m of this.d.mail) if (m.pid === pid && !m.read) { m.read = true; ch = true; } if (ch) this.save(); }
  pending(pid: string) { return this.d.outbox.some((o) => o.pid === pid); }
  /** Conversations, newest first. */
  threads() {
    const by = new Map<string, Mail>();
    for (const m of this.d.mail) by.set(m.pid, m);
    return [...by.values()].sort((a, b) => b.at - a.at).map((last) => ({ pid: last.pid, name: this.nameOf(last.pid), last, unread: this.d.mail.filter((m) => m.pid === last.pid && !m.read).length }));
  }

  /** A player arrived in your server: deliver waiting mail and refresh names. */
  met(o: Online) {
    let ch = false;
    for (const f of this.d.friends) if (f.pid === o.pid && f.name !== o.name) { f.name = o.name; ch = true; }
    const out = this.d.outbox.filter((x) => x.pid === o.pid);
    if (out.length) { for (const x of out) this.dm(o.id, { k: 'mail', mid: x.id, text: x.text, ...this.me() }); this.d.outbox = this.d.outbox.filter((x) => x.pid !== o.pid); ch = true; }
    if (ch) this.save();
  }

  /** Handle a social DM; returns false if it wasn't one. */
  handle(from: string, d: Record<string, unknown>) {
    const pid = String(d.pid ?? ''), name = String(d.name ?? 'Player').slice(0, 16);
    if (!pid) return false;
    switch (d.k) {
      case 'freq':
        if (this.isFriend(pid)) { this.dm(from, { k: 'facc', ...this.me() }); return true; }
        if (this.requested(pid)) { this.addFriend({ pid, name }); this.dm(from, { k: 'facc', ...this.me() }); this.notify(`You and ${name} are now friends!`); this.save(); return true; }
        if (!this.hasIncoming(pid)) { this.d.incoming.push({ pid, name }); this.notify(`${name} sent you a friend request`); this.save(); }
        return true;
      case 'facc':
        if (!this.isFriend(pid) && this.requested(pid)) { this.addFriend({ pid, name }); this.notify(`${name} accepted your friend request!`); this.save(); }
        return true;
      case 'funf': this.d.friends = this.d.friends.filter((x) => x.pid !== pid); this.save(); return true;
      case 'mail': {
        const mid = String(d.mid ?? ''); if (!mid || this.d.mail.some((m) => m.id === mid)) return true;
        this.d.mail.push({ id: mid, pid, name, text: String(d.text ?? '').slice(0, 300), at: Date.now(), mine: false, read: false });
        this.d.mail = this.d.mail.slice(-MAX_MAIL);
        this.notify(`New message from ${name}`); this.save(); return true;
      }
    }
    return false;
  }
}
