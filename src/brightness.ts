// Screen settings, both covering everything on screen (buttons and windows included):
//  - Brightness (30%..100%): a see-through dark layer.
//  - Blue light (0%..100%): 100% looks normal; lower removes blue and warms the colours (a warm
//    orange layer blended with "multiply").
const KEY = 'sj.bright', BLUE = 'sj.blue';
// One-time reset: everyone starts back at 100% (no dark or warm layer at all).
try { if (localStorage.getItem('sj.screenReset') !== '1') { localStorage.removeItem(KEY); localStorage.removeItem(BLUE); localStorage.setItem('sj.screenReset', '1'); } } catch { /* storage unavailable */ }
const read = (k: string, min: number, def: number) => { try { const v = localStorage.getItem(k); const n = Number(v); return v !== null && n >= min && n <= 1 ? n : def; } catch { return def; } };
let value = read(KEY, 0.3, 1);
let blue = read(BLUE, 0, 1);

function apply() {
  const r = document.documentElement;
  r.style.setProperty('--bright', String(value));
  r.style.setProperty('--warm', String(1 - blue));
  r.classList.toggle('dimmed', value < 0.999); // nothing drawn at the defaults, so it costs nothing
  r.classList.toggle('warmed', blue < 0.999);
}
apply();

export const getBrightness = () => value;
export function setBrightness(v: number) {
  value = Math.min(1, Math.max(0.3, v));
  try { localStorage.setItem(KEY, String(value)); } catch { /* storage unavailable */ }
  apply();
}
export const getBlueLight = () => blue;
export function setBlueLight(v: number) {
  blue = Math.min(1, Math.max(0, v));
  try { localStorage.setItem(BLUE, String(blue)); } catch { /* storage unavailable */ }
  apply();
}
