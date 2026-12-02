// SurviveJoy multiplayer lobby server.
// - WebSocket endpoint at /ws (JSON protocol)
// - Serves the built web client from ../dist if present
// Run: node server/index.js   (PORT env var, default 8080)
import { WebSocketServer } from 'ws';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = Number(process.env.PORT) || 8080;
const ROOM_SIZE = 40;
const TICK_MS = 66;
const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const SKIN_RE = /^[0-9a-v]{2304}$/;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };

const server = http.createServer((req, res) => {
  if (req.url === '/health') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ok: true, players: clients.size })); return; }
  let p = decodeURIComponent((req.url || '/').split('?')[0]);
  if (p === '/') p = '/index.html';
  const file = path.join(DIST, path.normalize(p));
  if (!file.startsWith(DIST)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end(fs.existsSync(DIST) ? 'Not found' : 'SurviveJoy server running. Build the client with `npm run build` to serve it here.'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8 * 1024 });
/** @type {Map<import('ws').WebSocket, any>} */
const clients = new Map();
const rooms = new Map(); // roomId -> Set<client>
let nextId = 1;

const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const num = (v, lim) => (Number.isFinite(v) ? Math.max(-lim, Math.min(lim, v)) : 0);

function pickRoom() {
  for (const [id, set] of rooms) if (set.size < ROOM_SIZE) return id;
  const id = 'r' + rooms.size; rooms.set(id, new Set()); return id;
}
function broadcast(room, msg, except) {
  const data = JSON.stringify(msg);
  for (const c of rooms.get(room) || []) if (c !== except && c.ws.readyState === 1) c.ws.send(data);
}
const pub = (c) => ({ id: c.id, name: c.name, skin: c.skin, x: c.x, y: c.y, z: c.z, ry: c.ry });

wss.on('connection', (ws) => {
  const c = { ws, id: String(nextId++), name: 'Guest', skin: '', x: 0, y: 0, z: 8, ry: 0, spd: 0, g: 1, room: null, alive: true, chatAt: 0, msgs: 0, dirty: false };
  clients.set(ws, c);
  ws.on('pong', () => { c.alive = true; });

  ws.on('message', (raw) => {
    if (++c.msgs > 60) return; // per-second flood guard (reset each second)
    let m; try { m = JSON.parse(raw.toString()); } catch { return; }
    if (!m || typeof m.t !== 'string') return;
    if (m.t === 'hello' && !c.room) {
      c.name = clean(m.name, 16) || 'Guest' + c.id;
      c.skin = SKIN_RE.test(m.skin) ? m.skin : '';
      c.x = num(m.x, 60); c.y = num(m.y, 50); c.z = num(m.z, 60); c.ry = num(m.ry, 10);
      c.room = pickRoom(); rooms.get(c.room).add(c);
      ws.send(JSON.stringify({ t: 'welcome', id: c.id, players: [...rooms.get(c.room)].filter((o) => o !== c).map(pub) }));
      broadcast(c.room, { t: 'join', p: pub(c) }, c);
      return;
    }
    if (!c.room) return;
    switch (m.t) {
      case 's': if (Array.isArray(m.p)) { [c.x, c.y, c.z, c.ry, c.spd, c.g] = [num(m.p[0], 60), num(m.p[1], 50), num(m.p[2], 60), num(m.p[3], 10), num(m.p[4], 1), m.p[5] ? 1 : 0]; c.dirty = true; } break;
      case 'chat': { const now = Date.now(); const msg = clean(m.m, 120); if (msg && now - c.chatAt > 700) { c.chatAt = now; broadcast(c.room, { t: 'chat', id: c.id, m: msg }); } break; }
      case 'emote': if (['wave', 'dance', 'cheer', 'clap'].includes(m.e)) broadcast(c.room, { t: 'emote', id: c.id, e: m.e }, c); break;
      case 'skin': if (SKIN_RE.test(m.skin)) { c.skin = m.skin; broadcast(c.room, { t: 'skin', id: c.id, skin: c.skin }, c); } break;
      case 'name': { const n = clean(m.name, 16); if (n) { c.name = n; broadcast(c.room, { t: 'name', id: c.id, name: n }, c); } break; }
    }
  });

  ws.on('close', () => {
    clients.delete(ws);
    if (c.room) { rooms.get(c.room).delete(c); broadcast(c.room, { t: 'leave', id: c.id }); }
  });
});

setInterval(() => {
  for (const [room, set] of rooms) {
    const s = [];
    for (const c of set) if (c.dirty) { s.push([c.id, c.x, c.y, c.z, c.ry, c.spd, c.g]); c.dirty = false; }
    if (s.length) broadcast(room, { t: 'snap', s });
  }
}, TICK_MS);
setInterval(() => { for (const c of clients.values()) c.msgs = 0; }, 1000);
setInterval(() => {
  for (const c of clients.values()) { if (!c.alive) { c.ws.terminate(); continue; } c.alive = false; c.ws.ping(); }
}, 15000);

server.listen(PORT, () => console.log(`SurviveJoy server on http://localhost:${PORT}  (ws path /ws)`));
