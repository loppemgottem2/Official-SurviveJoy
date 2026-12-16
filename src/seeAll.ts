// Admin panel: "Reveal everything" shows every ??? (unit names, pictures, attributes, abilities, the Encyclopedia)
// as if you'd already found it. Only for the owner and admins, and only on this device.
import { myRole } from './admin';

const KEY = 'sj.seeAll';
export function seeAll(): boolean { try { return localStorage.getItem(KEY) === '1' && myRole() !== 'player'; } catch { return false; } }
export function setSeeAll(on: boolean) { try { localStorage.setItem(KEY, on ? '1' : ''); } catch { /* storage unavailable */ } }
