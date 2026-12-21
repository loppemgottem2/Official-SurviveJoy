// Player IDs, the owner, admins, kicks and bans — with no server.
//
// Every player's game makes its own secret key (ECDSA P-256) the first time it runs. Your Player ID is worked out
// from your key's public half, so nobody can use your ID without your key: when you join a server you sign a
// short message with it and the host checks the signature.
//
// The owner is whoever holds the owner key: only its public half is written here, so the game can recognise the
// owner's signature but can't make one. The owner's Player ID is always 1.
//
// Kicks, bans, unbans and admin grants are small signed records. They spread from game to game (to your host,
// from hosts to the server list and back out to every other server) and are kept on every device, and each game
// checks every signature itself, so nobody can fake one. Hosts refuse banned players and drop kicked ones.
//
// The rules (checked by every game when it reads the records, not just by the panel):
//  - the owner can kick, ban and unban anyone, and give or take away admin
//  - an admin can kick and ban players; an admin who bans another admin only kicks them
//  - nobody can kick or ban the owner
//  - an admin can't undo a ban the owner made
//  - a kick can last a while (then you can't rejoin until it's over) or, with no time, just sends you out of the
//    server and you can come back right away; a ban can last a while or forever (a permanent ban can still be undone)
export const OWNER_PUB = 'BNrnONii98BCBksV_e0j0kM9VTZUb-L_hWzmG6Pb_PsnSYqh5m3F8mhJtcGULrwhHo9DsU69_1oxMeOKgPexYcY';
export const OWNER_ID = '1';
/** a kick with no time only counts for this long after it's made (long enough to send the player out) */
const FRESH_KICK_MS = 30_000;
/** the longest time a kick or ban can be given for (100 years) */
const MAX_D = 100 * 365 * 86_400_000;

export type ModKind = 'ban' | 'unban' | 'kick' | 'admin' | 'unadmin' | 'level';
/** `d`: how long a kick or ban lasts in ms (none: a kick only sends you out, a ban is permanent) */
export interface ModRec { k: ModKind; to: string; t: number; by: string; s: string; d?: number; /** a 'level' record: the level's data (JSON; '' puts the level back as it was / removes it) */ L?: string; }
/** Why you can't play online: `left` is how many ms are left (Infinity: a permanent ban; 0: a kick you can come straight back from). */
export interface Block { kind: 'banned' | 'kicked'; left: number; }
export type Role = 'owner' | 'admin' | 'player';

const KEY = 'sj.key', RECS = 'sj.mods', MAX_RECS = 600, MAX_LEVEL_JSON = 12_000;
const subtle = () => globalThis.crypto?.subtle;
const ALG = { name: 'ECDSA', namedCurve: 'P-256' } as const, SIG = { name: 'ECDSA', hash: 'SHA-256' } as const;
const enc = new TextEncoder();
const b64 = (b: ArrayBuffer | Uint8Array) => { const u = b instanceof Uint8Array ? b : new Uint8Array(b); let s = ''; for (const x of u) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = (s: string) => { const t = s.replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(t + '='.repeat((4 - (t.length % 4)) % 4)), (c) => c.charCodeAt(0)); };
const ID_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } };

/** A Player ID from a public key: 1 for the owner, otherwise 8 letters and digits. */
const idCache = new Map<string, string>();
export async function idOf(pub: string): Promise<string> {
  if (pub === OWNER_PUB) return OWNER_ID;
  const hit = idCache.get(pub); if (hit) return hit;
  const h = new Uint8Array(await subtle()!.digest('SHA-256', unb64(pub)));
  const id = Array.from(h.slice(0, 8), (x) => ID_CHARS[x % 32]).join('');
  idCache.set(pub, id); return id;
}
const pubKeys = new Map<string, Promise<CryptoKey | null>>();
function pubKey(pub: string) {
  let p = pubKeys.get(pub);
  if (!p) { p = subtle()!.importKey('raw', unb64(pub), ALG, false, ['verify']).catch(() => null); pubKeys.set(pub, p); }
  return p;
}
async function verify(pub: string, text: string, sig: string) {
  try { const k = await pubKey(pub); return !!k && await subtle()!.verify(SIG, k, unb64(sig), enc.encode(text)); } catch { return false; }
}

// ---------- your own key ----------
let priv: CryptoKey | null = null;
let myPub = '';
let myIdV = '';
const ready = (async () => {
  if (!subtle()) return;
  try {
    let jwk: JsonWebKey | null = null;
    try { jwk = JSON.parse(get(KEY) || 'null'); } catch { /* make a new one */ }
    if (!jwk?.d) {
      const kp = await subtle()!.generateKey(ALG, true, ['sign', 'verify']);
      jwk = await subtle()!.exportKey('jwk', kp.privateKey); set(KEY, JSON.stringify(jwk));
    }
    await useKey(jwk);
  } catch { /* no crypto: no Player ID, can't join servers that check */ }
})();
async function useKey(jwk: JsonWebKey) {
  const k = await subtle()!.importKey('jwk', jwk, ALG, true, ['sign']);
  const pub = await subtle()!.importKey('jwk', { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y }, ALG, true, ['verify']);
  priv = k; myPub = b64(await subtle()!.exportKey('raw', pub)); myIdV = await idOf(myPub);
}
export const identityReady = () => ready;
export const myId = () => myIdV;
export const myRole = (): Role => roleOf(myIdV);

/** Use the owner key on this device (it's checked against the owner's public key). Returns false if it's wrong. */
export async function claimOwner(code: string): Promise<boolean> {
  try {
    const t = code.trim().replace(/^SJOWNER:/, '');
    const jwk = JSON.parse(new TextDecoder().decode(unb64(t))) as JsonWebKey;
    const pub = await subtle()!.importKey('jwk', { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y }, ALG, true, ['verify']);
    if (b64(await subtle()!.exportKey('raw', pub)) !== OWNER_PUB) return false;
    await useKey(jwk); set(KEY, JSON.stringify(jwk)); changed([]); return true;
  } catch { return false; }
}

async function sign(text: string) { return b64(await subtle()!.sign(SIG, priv!, enc.encode(text))); }
/** Proof that you hold your key, for the server with this code (only good for a minute). */
export async function helloProof(code: string): Promise<{ key: string; ts: number; sig: string } | null> {
  await ready; if (!priv) return null;
  const ts = Date.now(); return { key: myPub, ts, sig: await sign(`sjhello|${code}|${ts}`) };
}
/** The Player ID a hello proves, or '' if it doesn't check out. */
export async function checkHello(m: Record<string, unknown>, code: string): Promise<string> {
  if (!subtle()) return '';
  const key = String(m.key ?? ''), ts = Number(m.ts), sig = String(m.sig ?? '');
  if (!key || !sig || !(Math.abs(Date.now() - ts) < 120_000)) return '';
  return (await verify(key, `sjhello|${code}|${ts}`, sig)) ? idOf(key) : '';
}

// ---------- the records ----------
const recs = new Map<string, ModRec & { byId: string }>();
const recKey = (r: ModRec) => `${r.k}|${r.to}|${r.t}|${r.s.slice(0, 16)}`;
const sigText = (r: ModRec) => `sjmod|${r.k}|${r.to}|${r.t}` + (r.d ? `|${r.d}` : '') + (r.k === 'level' ? `|${r.L ?? ''}` : '');
const pick = ({ k, to, t, by, s, d, L }: ModRec): ModRec => (k === 'level' ? { k, to, t, by, s, L: L ?? '' } : d ? { k, to, t, by, s, d } : { k, to, t, by, s });
const okRec = (r: unknown): r is ModRec => {
  const x = r as ModRec;
  if (x && x.d !== undefined && !(Number.isInteger(x.d) && x.d > 0 && x.d <= MAX_D)) return false;
  if (x && x.k === 'level') return typeof x.to === 'string' && /^L\d{1,6}$/.test(x.to) && typeof x.L === 'string' && x.L.length <= MAX_LEVEL_JSON
    && Number.isFinite(x.t) && typeof x.by === 'string' && x.by.length < 120 && typeof x.s === 'string' && x.s.length < 120;
  return !!x && ['ban', 'unban', 'kick', 'admin', 'unadmin'].includes(x.k) && typeof x.to === 'string' && /^(1|[A-Z2-9]{8})$/.test(x.to)
    && Number.isFinite(x.t) && typeof x.by === 'string' && x.by.length < 120 && typeof x.s === 'string' && x.s.length < 120;
};
const listeners: ((fresh: ModRec[], mine: boolean) => void)[] = [];
export function onRecords(f: (fresh: ModRec[], mine: boolean) => void) { listeners.push(f); }
function changed(fresh: ModRec[], mine = false) { listeners.forEach((f) => f(fresh, mine)); }
function save() {
  // old kicks don't matter any more; keep the newest records if there are too many
  const now = Date.now();
  for (const [k, r] of recs) if (r.k === 'kick' && now > r.t + (r.d ?? 0) + 600_000) recs.delete(k);
  // a level only needs its newest record (from someone allowed to make levels)
  for (const [k, r] of recs) if (r.k === 'level' && (roleOf(r.byId) === 'player' || newerLevel(r))) recs.delete(k);
  const all = [...recs.values()].filter((r) => r.k !== 'level').sort((a, b) => a.t - b.t); // levels are never trimmed
  while (all.length > MAX_RECS) recs.delete(recKey(all.shift()!));
  set(RECS, JSON.stringify([...recs.values()].map(pick)));
}
/** Adds records after checking each signature; tells the listeners about the new ones. */
export async function addRecords(list: unknown, mine = false): Promise<ModRec[]> {
  if (!Array.isArray(list) || !subtle()) return [];
  const fresh: ModRec[] = [];
  for (const r of list.slice(0, MAX_RECS)) {
    if (!okRec(r) || recs.has(recKey(r)) || r.t > Date.now() + 120_000 || (r.k === 'level' && newerLevel(r))) continue;
    const rec = pick(r);
    if (!(await verify(rec.by, sigText(rec), rec.s))) continue;
    recs.set(recKey(rec), { ...rec, byId: await idOf(r.by) }); fresh.push(rec);
    if (rec.k === 'level') for (const [k, x] of recs) if (x.k === 'level' && x.to === rec.to && x.t < rec.t && roleOf(x.byId) !== 'player') recs.delete(k); // older saves of this level: not needed any more
  }
  if (fresh.length) { save(); changed(fresh, mine); }
  return fresh;
}
/** Every record worth passing on (recent kicks, bans, unbans, admin changes). */
export function allRecords(): ModRec[] { return [...recs.values()].map(pick); }
/** A short fingerprint of the records you have, to tell when two games know different ones. */
export function recordsHash() { let h = recs.size; for (const k of recs.keys()) for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) | 0; return String(h); }
// records saved on this device
void ready.then(async () => { try { await addRecords(JSON.parse(get(RECS) || '[]')); } catch { /* none */ } });

/** A newer record for the same level exists (from the owner or an admin). */
function newerLevel(r: ModRec) { for (const x of recs.values()) if (x.k === 'level' && x.to === r.to && x.t > r.t && roleOf(x.byId) !== 'player') return true; return false; }
/** The shared levels the owner and admins made or changed: level number → its data ('' = put back / removed). */
export function levelRecords(): Map<number, string> {
  const m = new Map<number, { t: number; L: string }>();
  for (const r of recs.values()) {
    if (r.k !== 'level' || roleOf(r.byId) === 'player') continue;
    const id = +r.to.slice(1), o = m.get(id);
    if (!o || r.t > o.t) m.set(id, { t: r.t, L: r.L ?? '' });
  }
  return new Map([...m].map(([id, v]) => [id, v.L]));
}
/** Saves a level for everyone (owner and admins): its data as JSON, or '' to put it back as it was / remove it. */
export async function publishLevel(id: number, json: string): Promise<{ ok: boolean; msg: string }> {
  await ready;
  if (myRole() === 'player' || !priv) return { ok: false, msg: 'Only the owner and admins can do that.' };
  if (json.length > MAX_LEVEL_JSON) return { ok: false, msg: 'That level is too big.' };
  const rec: ModRec = { k: 'level', to: 'L' + id, t: Date.now(), by: myPub, s: '', L: json };
  rec.s = await sign(sigText(rec));
  await addRecords([rec], true);
  return { ok: true, msg: json ? 'Saved for everyone!' : 'Put back for everyone.' };
}

const forId = (id: string, kinds: ModKind[]) => [...recs.values()].filter((r) => r.to === id && kinds.includes(r.k)).sort((a, b) => a.t - b.t);
export function roleOf(id: string): Role {
  if (!id) return 'player';
  if (id === OWNER_ID) return 'owner';
  let admin = false;
  for (const r of forId(id, ['admin', 'unadmin'])) if (r.byId === OWNER_ID) admin = r.k === 'admin';
  return admin ? 'admin' : 'player';
}
/** When this player's ban ends (Infinity: permanent), or 0 if they aren't banned. */
function banUntil(id: string): number {
  if (!id || id === OWNER_ID) return 0;
  let until = 0, byOwner = false;
  for (const r of forId(id, ['ban', 'unban'])) {
    const by = roleOf(r.byId);
    if (r.k === 'ban') {
      const end = r.d ? r.t + r.d : Infinity;
      if (by === 'owner') { until = end; byOwner = true; }
      else if (by === 'admin' && roleOf(id) === 'player' && !(byOwner && until > Date.now())) until = end; // an admin banning an admin only kicks them
    } else if (by === 'owner') { until = 0; byOwner = false; }
    else if (by === 'admin' && !byOwner) until = 0;
  }
  return until > Date.now() ? until : 0;
}
export const isBanned = (id: string) => banUntil(id) > 0;
/** Kicks (and an admin banning an admin) that count against this player now: a kick with a time until it ends,
 *  one without a time only while it's new (in `fresh`, the records just received, or made in the last few seconds). */
function kickUntil(id: string, fresh: ModRec[] = []): number {
  if (!id || id === OWNER_ID) return 0;
  const now = Date.now(), isNew = new Set(fresh.map(recKey));
  let until = 0;
  for (const r of forId(id, ['kick', 'ban'])) {
    const by = roleOf(r.byId); if (by === 'player') continue;
    if (!(r.k === 'kick' || (by === 'admin' && roleOf(id) === 'admin'))) continue;
    if (r.d && r.t + r.d > now) until = Math.max(until, r.t + r.d);
    else if (isNew.has(recKey(r)) && now - r.t < FRESH_KICK_MS) until = Math.max(until, now);
  }
  return until;
}
/** Whether this player may play online right now (banned / kicked, and for how much longer). */
export function blockOf(id: string, fresh: ModRec[] = []): Block | null {
  const now = Date.now(), b = banUntil(id);
  if (b) return { kind: 'banned', left: b === Infinity ? Infinity : b - now };
  const k = kickUntil(id, fresh);
  return k ? { kind: 'kicked', left: Math.max(0, k - now) } : null;
}
/** "5 minutes", "2 hours", "1 day"... */
export function fmtTime(ms: number): string {
  if (ms === Infinity) return 'forever';
  // the two biggest parts: "1 year 2 months", "3 days 4 hours", "45 seconds"
  const U: [string, number][] = [['year', 365 * 86_400], ['month', 30 * 86_400], ['week', 7 * 86_400], ['day', 86_400], ['hour', 3600], ['minute', 60], ['second', 1]];
  let sec = Math.max(1, Math.ceil(ms / 1000));
  const parts: string[] = [];
  for (const [u, n] of U) {
    if (sec < n) { if (parts.length) break; continue; }
    const c = Math.floor(sec / n); sec -= c * n;
    parts.push(`${c} ${u}${c === 1 ? '' : 's'}`);
    if (parts.length === 2 || !sec) break;
  }
  return parts.join(' ');
}

/** The panel's buttons: what you're allowed to do, and the signed record for it. Returns a message to show. */
export async function command(k: Exclude<ModKind, 'level'>, to: string, d?: number): Promise<{ ok: boolean; msg: string }> {
  await ready;
  to = to.trim().toUpperCase();
  const me = myRole();
  if (me === 'player' || !priv) return { ok: false, msg: 'Only the owner and admins can do that.' };
  if (!/^(1|[A-Z2-9]{8})$/.test(to)) return { ok: false, msg: 'That isn’t a Player ID (8 letters and numbers).' };
  if (to === myIdV) return { ok: false, msg: 'That’s your own Player ID.' };
  if (to === OWNER_ID) return { ok: false, msg: 'Nobody can kick or ban the owner.' };
  if ((k === 'admin' || k === 'unadmin') && me !== 'owner') return { ok: false, msg: 'Only the owner can give or take away admin.' };
  const target = roleOf(to);
  if (k === 'admin' && target === 'admin') return { ok: false, msg: `${to} is already an admin.` };
  if (k === 'unadmin' && target !== 'admin') return { ok: false, msg: `${to} isn’t an admin.` };
  if (k === 'unban' && !isBanned(to)) return { ok: false, msg: `${to} isn’t banned.` };
  if (k === 'unban' && me === 'admin' && forId(to, ['ban', 'unban']).some((r) => r.k === 'ban' && r.byId === OWNER_ID)) return { ok: false, msg: 'Only the owner can undo the owner’s ban.' };
  d = (k === 'ban' || k === 'kick') && d && d > 0 ? Math.min(MAX_D, Math.round(d)) : undefined;
  const t = Date.now();
  const rec: ModRec = d ? { k, to, t, by: myPub, s: '', d } : { k, to, t, by: myPub, s: '' };
  rec.s = await sign(sigText(rec));
  await addRecords([rec], true);
  const asKick = k === 'ban' && me === 'admin' && target === 'admin';
  const forT = d ? ` for ${fmtTime(d)}` : '';
  return { ok: true, msg: asKick ? `${to} is an admin, so they were kicked${forT} instead of banned.`
    : { ban: `${to} is banned${d ? forT : ' permanently'}.`, unban: `${to} is unbanned.`, kick: `${to} was kicked${forT}.`, admin: `${to} is now an admin.`, unadmin: `${to} is no longer an admin.` }[k] };
}
