// Keeps the game (and the Android app, which loads this website) on the newest version:
// at start and whenever you come back to the game, it checks the live page without using
// the phone's cache, and reloads if a newer version is out. Your save stays (it's on the phone).
import { rpgOpen } from './ui/rpg';

const current = () => document.querySelector<HTMLScriptElement>('script[type=module][src*="assets/index-"]')?.src.match(/assets\/index-[\w-]+\.js/)?.[0];

async function check(atStart: boolean) {
  const mine = current(); if (!mine || !navigator.onLine) return;
  try {
    const html = await (await fetch(`./?v=${Date.now()}`, { cache: 'no-store' })).text();
    const live = html.match(/assets\/index-[\w-]+\.js/)?.[0];
    if (!live || live === mine) return;
    if (!atStart && (rpgOpen() || document.querySelector('.modal-back'))) return; // don't interrupt a battle or open menu
    if (Date.now() - Number(sessionStorage.getItem('sj.upd') || 0) < 60000) return; // never loop
    sessionStorage.setItem('sj.upd', String(Date.now()));
    location.reload();
  } catch { /* offline: keep playing this version */ }
}

export function watchForUpdates() {
  check(true);
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (Date.now() - hiddenAt > 5000) check(false);
  });
}

/** Admin "Update": looks for a newer version right away, then reloads (skipping the phone's cache) so you rejoin on it. */
export async function updateNow(say: (m: string) => void) {
  say('Looking for a new version…');
  let found = false;
  try {
    const html = await (await fetch(`./?v=${Date.now()}`, { cache: 'no-store' })).text();
    const live = html.match(/assets\/index-[\w-]+\.js/)?.[0];
    found = !!live && live !== current();
  } catch { /* offline: just reload */ }
  say(found ? 'New version found! Updating…' : 'You have the newest version. Rejoining…');
  setTimeout(() => location.replace(`${location.pathname}?v=${Date.now()}`), 700);
}
