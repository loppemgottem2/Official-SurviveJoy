// Save backups: everything the game keeps in this browser (all "sj." keys: coins, gems, level,
// skins, items, units, team, map progress, name, settings…) packed into one code / file that you
// can keep and load again later, even after clearing your browser data or on another device.
const PREFIX = 'SJSAVE1:';
const SKIP = new Set(['sj.reload']); // short-lived, not part of your progress

const toB64 = (s: string) => { const b = new TextEncoder().encode(s); let bin = ''; for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(bin); };
const fromB64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));

/** A save code holding all of this player's data. */
export function exportSave(): string {
  const data: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!;
    if (k.startsWith('sj.') && !SKIP.has(k)) data[k] = localStorage.getItem(k) ?? '';
  }
  return PREFIX + toB64(JSON.stringify({ at: Date.now(), data }));
}

/** Reads a save code (or a save file's text). Returns null if it isn't a valid SurviveJoy save. */
export function readSave(text: string): { at: number; data: Record<string, string> } | null {
  const t = text.trim().replace(/\s+/g, '');
  if (!t.startsWith(PREFIX)) return null;
  try {
    const d = JSON.parse(fromB64(t.slice(PREFIX.length)));
    if (!d || typeof d.data !== 'object' || !d.data['sj.inv2']) return null;
    for (const [k, v] of Object.entries(d.data)) if (!k.startsWith('sj.') || typeof v !== 'string') return null;
    return d;
  } catch { return null; }
}

/** Replaces this browser's game data with the save's. */
export function applySave(save: { data: Record<string, string> }) {
  const old: string[] = [];
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.startsWith('sj.') && !SKIP.has(k)) old.push(k); }
  for (const k of old) localStorage.removeItem(k);
  for (const [k, v] of Object.entries(save.data)) localStorage.setItem(k, v);
}
