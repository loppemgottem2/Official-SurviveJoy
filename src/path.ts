import * as THREE from 'three';
import type { AABB } from './world';
import { RADIUS, HEIGHT, STEP } from './player';

// Grid A* over the plaza's colliders, used to walk the player somewhere on its own (e.g. to the portal).
const CELL = 0.5, MIN = -60, SIZE = 240; // covers -60..60 in x and z
let blocked: Uint8Array | null = null;

function build(colliders: AABB[]) {
  const g = new Uint8Array(SIZE * SIZE);
  const pad = RADIUS + 0.15;
  for (const b of colliders) {
    if (b.ledge || b.max.y <= STEP || b.min.y >= HEIGHT) continue; // can step over it or walk under it
    const x0 = Math.max(0, Math.floor((b.min.x - pad - MIN) / CELL)), x1 = Math.min(SIZE - 1, Math.floor((b.max.x + pad - MIN) / CELL));
    const z0 = Math.max(0, Math.floor((b.min.z - pad - MIN) / CELL)), z1 = Math.min(SIZE - 1, Math.floor((b.max.z + pad - MIN) / CELL));
    const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, rr = (b.max.x - b.min.x) / 2 + pad;
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const d = Math.hypot(centre(x) - cx, centre(z) - cz);
      if (!b.round || (d < rr + CELL * 0.5 && (!b.hole || d > b.hole - pad - CELL * 0.5))) g[z * SIZE + x] = 1;
    }
  }
  return g;
}
const cellOf = (v: number) => THREE.MathUtils.clamp(Math.floor((v - MIN) / CELL), 0, SIZE - 1);
const centre = (c: number) => MIN + (c + 0.5) * CELL;

/** Nearest free cell to (cx, cz), searching outwards. */
function free(g: Uint8Array, cx: number, cz: number) {
  for (let r = 0; r < 20; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
    const x = cx + dx, z = cz + dz;
    if (x >= 0 && z >= 0 && x < SIZE && z < SIZE && !g[z * SIZE + x]) return z * SIZE + x;
  }
  return cz * SIZE + cx;
}

/** Straight walk between two cells is clear? */
function sight(g: Uint8Array, a: number, b: number) {
  const ax = a % SIZE, az = (a / SIZE) | 0, bx = b % SIZE, bz = (b / SIZE) | 0;
  const n = Math.max(Math.abs(bx - ax), Math.abs(bz - az)) * 2;
  for (let i = 1; i < n; i++) {
    const x = Math.round(ax + ((bx - ax) * i) / n), z = Math.round(az + ((bz - az) * i) / n);
    if (g[z * SIZE + x]) return false;
  }
  return true;
}

/** Waypoints from `from` to `to` around obstacles (empty if there's no way). */
export function findPath(colliders: AABB[], from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3[] {
  blocked ??= build(colliders);
  const g = blocked;
  const start = free(g, cellOf(from.x), cellOf(from.z)), goal = free(g, cellOf(to.x), cellOf(to.z));
  const cost = new Float32Array(SIZE * SIZE).fill(Infinity), prev = new Int32Array(SIZE * SIZE).fill(-1);
  const open: number[] = [start], score = new Float32Array(SIZE * SIZE).fill(Infinity);
  const h = (i: number) => Math.hypot((i % SIZE) - (goal % SIZE), ((i / SIZE) | 0) - ((goal / SIZE) | 0));
  cost[start] = 0; score[start] = h(start);
  const closed = new Uint8Array(SIZE * SIZE);
  while (open.length) {
    let bi = 0; for (let i = 1; i < open.length; i++) if (score[open[i]] < score[open[bi]]) bi = i;
    const cur = open[bi]; open[bi] = open[open.length - 1]; open.pop();
    if (cur === goal) break;
    if (closed[cur]) continue; closed[cur] = 1;
    const cx = cur % SIZE, cz = (cur / SIZE) | 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue;
      const x = cx + dx, z = cz + dz; if (x < 0 || z < 0 || x >= SIZE || z >= SIZE) continue;
      const n = z * SIZE + x; if (g[n] || closed[n]) continue;
      if (dx && dz && (g[cz * SIZE + x] || g[z * SIZE + cx])) continue; // no corner cutting
      const c = cost[cur] + (dx && dz ? Math.SQRT2 : 1);
      if (c < cost[n]) { cost[n] = c; prev[n] = cur; score[n] = c + h(n); open.push(n); }
    }
  }
  if (prev[goal] < 0 && goal !== start) return [];
  const cells: number[] = []; for (let c = goal; c >= 0; c = prev[c]) { cells.push(c); if (c === start) break; }
  cells.reverse();
  // keep only the turns we need (string pulling)
  const keep: number[] = [];
  let anchor = cells[0];
  for (let i = 2; i < cells.length; i++) if (!sight(g, anchor, cells[i])) { anchor = cells[i - 1]; keep.push(anchor); }
  const pts = keep.map((c) => new THREE.Vector3(centre(c % SIZE), 0, centre((c / SIZE) | 0)));
  pts.push(to.clone());
  return pts;
}
