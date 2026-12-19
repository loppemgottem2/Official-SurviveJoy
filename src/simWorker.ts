// Works out team levels (teamPower: many simulated fights) off the main thread, so the game never freezes while
// a level's info is being filled in.
import { teamPower, type SimTeam } from './teamSim';
self.onmessage = (e: MessageEvent<{ id: number; team: SimTeam }>) => {
  const { id, team } = e.data;
  let p = 0; try { p = teamPower(team); } catch { p = 0; }
  (self as unknown as Worker).postMessage({ id, p });
};
