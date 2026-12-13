// One-time reset of every player's progress (Dec 2026): items, units, skins, coins, gems and map
// progress go back to a new player's start. Name, friends and settings are kept.
// Must be imported before anything else reads the save.
const WIPE = '1';
try {
  if (localStorage.getItem('sj.wipe') !== WIPE) {
    for (const k of ['sj.inv2', 'sj.inv2.bak', 'sj.rpg', 'sj.rpg.bak', 'sj.coins', 'sj.skin', 'sj.trades', 'sj.census', 'sj.dailyAt']) localStorage.removeItem(k);
    localStorage.setItem('sj.wipe', WIPE);
  }
} catch { /* storage unavailable */ }
export {};
