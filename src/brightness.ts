// Brightness setting (30%..100%): darkens everything drawn in 3D or on the RPG map, not the buttons.
const KEY = 'sj.bright';
let value = 1;
try { const v = Number(localStorage.getItem(KEY)); if (v >= 0.3 && v <= 1) value = v; } catch { /* storage unavailable */ }

function apply() {
  const r = document.documentElement;
  r.style.setProperty('--bright', String(value));
  r.classList.toggle('dimmed', value < 0.999); // no filter at all at 100%, so it costs nothing
}
apply();

export const getBrightness = () => value;
export function setBrightness(v: number) {
  value = Math.min(1, Math.max(0.3, v));
  try { localStorage.setItem(KEY, String(value)); } catch { /* storage unavailable */ }
  apply();
}
