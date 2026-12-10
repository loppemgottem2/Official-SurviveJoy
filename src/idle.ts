// Each unit's idle stance (used in battles, and as emotes in the lobby).
import type { Idle } from './units';

export interface Pose { aRx: number; aRz: number; aLx: number; aLz: number; wR: number; wL: number; lean: number; tilt: number; headX: number; lift: number; }

/** The pose of an idle stance at time t (rR / rL: how a held weapon rests in each hand). */
export function idlePose(kind: Idle, t: number, rR: number, rL: number): Pose {
  const b = Math.sin(t * 2.2), b2 = Math.sin(t * 1.3);
  const p: Pose = { aRx: 0, aRz: 0, aLx: 0, aLz: 0, wR: rR, wL: rL, lean: 0, tilt: 0, headX: 0, lift: 0 };
  switch (kind) {
    case 'calm': // shifts his weight, fists loosely up
      p.aRx = -0.25 + b * 0.05; p.aLx = -0.2 - b * 0.05; p.tilt = b2 * 0.04; break;
    case 'rest': // leans on the pitchfork
      p.aRx = -0.3; p.tilt = -0.06 + b2 * 0.02; p.headX = b * 0.04; p.aLx = 0.05; break;
    case 'sentry': // stands to attention behind the shield
      p.aRx = -0.25; p.aLx = -0.35; p.headX = -0.04; p.lift = Math.max(0, b) * 0.01; break;
    case 'archer': // bow held low and ready, sways
      p.aLx = -0.45; p.wL = rL + 0.35; p.aRx = -0.15; p.tilt = b2 * 0.05; break;
    case 'crossbow': // holds the crossbow in front of his chest like a gun, both hands on it, aiming
      p.aLx = -1.4 + b2 * 0.03; p.aLz = 0.42; p.wL = 0; p.aRx = -1.25 + b2 * 0.03; p.aRz = -0.32; p.headX = 0.05; p.tilt = b2 * 0.02; break;
    case 'knight': // sword up, shield forward, light bounce
      p.aRx = -0.55 + b * 0.04; p.aLx = -0.6; p.wR = rR - 0.15; p.lift = Math.abs(Math.sin(t * 3)) * 0.03; break;
    case 'king': // proud: chest out, sword resting, looks around
      p.aRx = -0.4; p.aLz = -0.18; p.aLx = -0.1; p.lean = -0.08; p.headX = -0.1 + b2 * 0.04; break;
    case 'goblin': // just stands hunched over, dagger held still, breathing slowly
      p.lean = 0.28 + b2 * 0.015; p.headX = -0.2; p.aRx = -0.7; p.wR = rR; p.aLx = -0.5; p.aLz = -0.3; break;
    case 'skeleton': { // a slow, bony little dance: rocks side to side, arms swaying with the beat
      const r = Math.sin(t * 1.8), up = Math.abs(Math.cos(t * 1.8));
      p.tilt = r * 0.14; p.lift = up * 0.06; p.headX = -0.05;
      p.aRz = 0.35 + r * 0.25; p.aLz = -0.35 + r * 0.25; p.aRx = -0.3 - up * 0.2; p.aLx = -0.3 - (1 - up) * 0.2;
      break;
    }
    case 'zombie': // arms out front, shambling sway
      p.aRx = -1.45 + b * 0.08; p.aLx = -1.4 - b * 0.08; p.tilt = Math.sin(t * 1.4) * 0.1; p.lean = 0.12; p.headX = 0.15 + b2 * 0.08; break;
    case 'apprentice': // waves the wand about
      p.aRx = -0.75 + Math.sin(t * 3) * 0.2; p.aRz = Math.sin(t * 2.3) * 0.15; p.wR = rR + Math.sin(t * 5) * 0.35; p.headX = b * 0.05; break;
    case 'werewolf': // hunched, claws raised, heavy breathing
      p.lean = 0.3 + b * 0.04; p.headX = -0.25; p.aRx = -0.75 + b * 0.08; p.aLx = -0.75 + b * 0.08; p.aRz = 0.28; p.aLz = -0.28; break;
    case 'wizard': // staff planted, free hand hovering
      p.aRx = -0.35; p.aLx = -0.95 + b * 0.1; p.aLz = -0.15; p.lift = b2 * 0.02; break;
    case 'forager': // stands easy with the basket, glancing down at the apples
      p.aRx = -0.2 + b * 0.04; p.aLx = -0.05; p.aLz = -0.12; p.tilt = b2 * 0.03; p.headX = 0.12 + b2 * 0.04; break;
    case 'dance': { // a lively stomping dance: bounces, sways and throws one arm up then the other
      const k = t * 3.2, up = Math.abs(Math.sin(k)), side = Math.sin(k);
      p.lift = up * 0.14; p.lean = 0.1 + up * 0.06; p.tilt = side * 0.12; p.headX = -0.08 + up * 0.1;
      p.aRz = 0.45 + side * 0.3; p.aLz = -0.45 + side * 0.3;
      p.aRx = -0.5 - Math.max(0, side) * 1.1; p.aLx = -0.5 - Math.max(0, -side) * 1.1; p.wR = rR + side * 0.3;
      break;
    }
    case 'angel': // floats, arms open
      p.lift = 0.28 + Math.sin(t * 2) * 0.1; p.aRz = 0.35 + b * 0.06; p.aLz = -0.35 - b * 0.06; p.headX = -0.06; break;
  }
  return p;
}
