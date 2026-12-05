// Lightweight WebSocket client. Protocol is JSON; see server/index.js.
export interface PlayerInfo { id: string; name: string; skin: string; x: number; y: number; z: number; ry: number; }
export type Snap = [id: string, x: number, y: number, z: number, ry: number, spd: number, g: number];

export interface NetEvents {
  welcome(id: string, players: PlayerInfo[]): void;
  join(p: PlayerInfo): void;
  leave(id: string): void;
  snap(s: Snap[]): void;
  chat(id: string, m: string): void;
  emote(id: string, e: string): void;
  skin(id: string, skin: string): void;
  name(id: string, name: string): void;
  status(online: boolean, count: number): void;
}

export class Net {
  ws: WebSocket | null = null;
  myId = '';
  online = false;
  count = 1;
  private retry = 0; private retryTimer = 0; private sendTimer = 0;
  private wantUrl = '';

  constructor(private ev: NetEvents, private hello: () => { name: string; skin: string; x: number; y: number; z: number; ry: number }) {}

  static defaultUrl() {
    try { const s = localStorage.getItem('sj.server'); if (s !== null) return s; } catch { /* */ }
    if (import.meta.env.VITE_OFFLINE) return '';
    const { protocol, host } = location;
    if ((protocol === 'http:' || protocol === 'https:') && host && !/^localhost$|capacitor|^$/.test(location.hostname)) {
      return `${protocol === 'https:' ? 'wss' : 'ws'}://${host}/ws`;
    }
    if (location.hostname === 'localhost' && location.port) return `ws://${host}/ws`;
    return '';
  }

  connect(url: string) {
    this.disconnect();
    this.wantUrl = url;
    if (!url) { this.ev.status(false, 1); return; }
    let ws: WebSocket;
    try { ws = new WebSocket(url); } catch { this.scheduleRetry(); return; }
    this.ws = ws;
    ws.onopen = () => { this.retry = 0; ws.send(JSON.stringify({ t: 'hello', ...this.hello() })); };
    ws.onmessage = (e) => {
      let m: Record<string, unknown>;
      try { m = JSON.parse(e.data as string); } catch { return; }
      switch (m.t) {
        case 'welcome': this.myId = m.id as string; this.online = true; this.count = (m.players as PlayerInfo[]).length + 1;
          this.ev.welcome(this.myId, m.players as PlayerInfo[]); this.ev.status(true, this.count); break;
        case 'join': this.count++; this.ev.join(m.p as PlayerInfo); this.ev.status(true, this.count); break;
        case 'leave': this.count = Math.max(1, this.count - 1); this.ev.leave(m.id as string); this.ev.status(true, this.count); break;
        case 'snap': this.ev.snap(m.s as Snap[]); break;
        case 'chat': this.ev.chat(m.id as string, m.m as string); break;
        case 'emote': this.ev.emote(m.id as string, m.e as string); break;
        case 'skin': this.ev.skin(m.id as string, m.skin as string); break;
        case 'name': this.ev.name(m.id as string, m.name as string); break;
      }
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null; this.online = false; this.ev.status(false, 1); this.scheduleRetry();
    };
    ws.onerror = () => ws.close();
  }

  private scheduleRetry() {
    if (!this.wantUrl) return;
    const delay = Math.min(15000, 1000 * 2 ** this.retry++);
    this.retryTimer = window.setTimeout(() => this.connect(this.wantUrl), delay);
  }

  disconnect() {
    clearTimeout(this.retryTimer);
    const ws = this.ws; this.ws = null; this.online = false;
    if (ws) { ws.onclose = null; ws.close(); }
  }

  send(o: object) { if (this.ws && this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(o)); }

  /** throttled state send (~15Hz) */
  state(x: number, y: number, z: number, ry: number, spd: number, g: boolean) {
    const now = performance.now();
    if (now - this.sendTimer < 66) return;
    this.sendTimer = now;
    this.send({ t: 's', p: [+x.toFixed(2), +y.toFixed(2), +z.toFixed(2), +ry.toFixed(2), +spd.toFixed(2), g ? 1 : 0] });
  }
}
