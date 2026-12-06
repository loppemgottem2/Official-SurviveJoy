// Screen settings, both covering everything on screen (buttons and windows included):
//  - Brightness (30%..150%): below 100% a see-through dark layer; above 100% the 3D lights and the
//    RPG map get brighter (lightBoost).
//  - Blue light (0%..100%): 100% looks normal; lower removes blue and warms the colours (a warm
//    orange layer blended with "multiply").
const KEY = 'sj.bright', BLUE = 'sj.blue';
// Defaults: 20% less light, 30% warmer. One-time reset so everyone starts on these defaults.
export const DEF_BRIGHT = 0.8, DEF_BLUE = 0.7;
try { if (localStorage.getItem('sj.screenReset') !== '2') { localStorage.removeItem(KEY); localStorage.removeItem(BLUE); localStorage.setItem('sj.screenReset', '2'); } } catch { /* storage unavailable */ }
const read = (k: string, min: number, def: number) => { try { const v = localStorage.getItem(k); const n = Number(v); return v !== null && n >= min && n <= 1 ? n : def; } catch { return def; } };
let value = (() => { try { const r = localStorage.getItem(KEY), v = Number(r); return r !== null && v >= 0.3 && v <= 1 ? v : DEF_BRIGHT; } catch { return DEF_BRIGHT; } })();
const listeners: (() => void)[] = [];
/** How much to turn up the lights (1 = normal, up to 1.5). */
export const lightBoost = () => Math.max(1, value);
/** Calls f when the brightness changes. Returns a function that stops it (so a closed screen can be freed). */
export const onBrightness = (f: () => void) => { listeners.push(f); return () => { const i = listeners.indexOf(f); if (i >= 0) listeners.splice(i, 1); }; };
let blue = read(BLUE, 0, DEF_BLUE);

function apply() {
  const r = document.documentElement;
  r.style.setProperty('--bright', String(value));
  r.style.setProperty('--warm', String(1 - blue));
  r.style.setProperty('--boost', String(Math.max(1, value)));
  r.classList.toggle('boosted', value > 1.001);
  r.classList.toggle('dimmed', value < 0.999); // nothing drawn at the defaults, so it costs nothing
  r.classList.toggle('warmed', blue < 0.999);
}
apply();

export const getBrightness = () => value;
export function setBrightness(v: number) {
  value = Math.min(1, Math.max(0.3, v));
  try { localStorage.setItem(KEY, String(value)); } catch { /* storage unavailable */ }
  apply();
  for (const f of listeners) f();
}
export const getBlueLight = () => blue;
export function setBlueLight(v: number) {
  blue = Math.min(1, Math.max(0, v));
  try { localStorage.setItem(BLUE, String(blue)); } catch { /* storage unavailable */ }
  apply();
}
