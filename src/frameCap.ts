// Battery saver: caps how many pictures a second the WHOLE game draws (lobby, map, shop, battles, previews).
// Every animation in the game asks the browser for its next frame through requestAnimationFrame; with a cap on,
// those requests are only answered on every 2nd/4th screen refresh (whatever keeps it at or under the cap), so a
// 120 Hz phone draws 60 or 30 pictures a second instead of 120. Things still move at the same speed (every
// animation uses the real time passed), just in slightly bigger steps. Off: as many as the screen shows.
const KEY = 'sj.frameCap';
let cap = 0;
try { cap = Number(localStorage.getItem(KEY)) || 0; } catch { /* storage unavailable */ }
export const getFrameCap = () => cap;
export function setFrameCap(v: number) { cap = v === 30 || v === 60 ? v : 0; try { localStorage.setItem(KEY, String(cap)); } catch { /* */ } }

const native = window.requestAnimationFrame.bind(window), nativeCancel = window.cancelAnimationFrame.bind(window);
let queue = new Map<number, FrameRequestCallback>(), nextId = 1, pumping = false, last = 0;
function pump(ts: number) {
  // too soon after the last drawn frame: wait for the next screen refresh (4 ms of slack for uneven refreshes)
  if (cap && last && ts - last < 1000 / cap - 4) { native(pump); return; }
  last = ts; pumping = false;
  const q = queue; queue = new Map();
  for (const cb of q.values()) { try { cb(ts); } catch (e) { setTimeout(() => { throw e; }); } }
}
window.requestAnimationFrame = (cb: FrameRequestCallback) => {
  if (!cap && !queue.size) return native(cb);
  const id = -(nextId++); queue.set(id, cb);
  if (!pumping) { pumping = true; native(pump); }
  return id;
};
window.cancelAnimationFrame = (id: number) => { if (id < 0) queue.delete(id); else nativeCancel(id); };
export {};
