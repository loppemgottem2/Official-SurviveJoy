import * as THREE from 'three';
import type { AABB } from './world';

export const RADIUS = 0.4, HEIGHT = 2.3, SPEED = 6.5, JUMP = 9, GRAVITY = 26, STEP = 0.55, CLIMB = 4.5;

export class PlayerBody {
  pos = new THREE.Vector3(0, 0, 8);
  vel = new THREE.Vector3();
  yaw = Math.PI;          // facing direction (radians, 0 = +z)
  grounded = true;
  speed01 = 0;
  target: THREE.Vector3 | null = null;
  /** hop over things (like the fountain rim) that block a walk to `target` */
  hop = false;
  private stuck = 0;
  /** the top of what you're climbing, while climbing */
  private climbTop: number | null = null;
  onJump?: () => void;
  onLand?: () => void;

  constructor(private colliders: AABB[]) {}

  /** wish: world-space horizontal direction with magnitude 0..1 */
  update(dt: number, wish: THREE.Vector2, jump: boolean) {
    if (wish.lengthSq() > 0.01) this.target = null;
    if (this.target) {
      const dx = this.target.x - this.pos.x, dz = this.target.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.25) { this.target = null; }
      else wish.set(dx / d, dz / d).multiplyScalar(Math.min(1, d / 0.6));
    }

    const accel = this.grounded ? 14 : 5;
    const tx = wish.x * SPEED, tz = wish.y * SPEED;
    this.vel.x += (tx - this.vel.x) * Math.min(1, accel * dt);
    this.vel.z += (tz - this.vel.z) * Math.min(1, accel * dt);

    if (jump && this.grounded) { this.vel.y = JUMP; this.grounded = false; this.onJump?.(); }
    this.vel.y -= GRAVITY * dt;
    // climbing: push into a tree trunk, a speaker, a stall post or the fountain's middle and you climb up it; at the
    // top a little hop puts you up onto what's there (the leaves, the cloth roof, the fountain's bowl)
    const wlen = wish.length();
    let on: AABB | undefined;
    if (wlen > 0.3) {
      const probe = this.pos.clone(); probe.x += (wish.x / wlen) * 0.12; probe.z += (wish.y / wlen) * 0.12;
      on = this.colliders.find((b) => b.climb && this.overlaps(b, probe));
    }
    if (on) { this.vel.y = CLIMB; this.grounded = false; this.climbTop = on.max.y; }
    else if (this.climbTop !== null) { if (this.pos.y >= this.climbTop - 0.05) { this.vel.y = Math.max(this.vel.y, 3); this.vel.x *= 0.3; this.vel.z *= 0.3; } this.climbTop = null; } // a small hop over the top edge, not flying on past it

    const before = this.pos.clone();
    this.moveAxis('x', this.vel.x * dt);
    this.moveAxis('z', this.vel.z * dt);
    this.moveY(this.vel.y * dt);

    // face the way you're pushing (not the way a wall slides you), so walking into a wall keeps you facing it
    const wl = wish.length(), hs = Math.hypot(this.vel.x, this.vel.z);
    if (wl > 0.1 || (this.target && hs > 0.3)) { // letting go: no turning (a slide along a wall doesn't twist you)
      const want = wl > 0.1 ? Math.atan2(wish.x, wish.y) : Math.atan2(this.vel.x, this.vel.z);
      let d = want - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += d * Math.min(1, dt * 14); this.yaw = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw));
    }
    const moved = Math.hypot(this.pos.x - before.x, this.pos.z - before.z) / Math.max(dt, 1e-4);
    this.speed01 = Math.min(1, Math.max(moved / SPEED, this.grounded ? wl : 0)); // still walks on the spot against a wall

    if (this.target) {
      this.stuck = moved < 0.6 ? this.stuck + dt : 0;
      if (this.hop && this.stuck > 0.15 && this.grounded) { this.vel.y = JUMP; this.grounded = false; this.onJump?.(); } // blocked: jump over it
      if (this.stuck > (this.hop ? 1.5 : 0.6)) { this.target = null; this.stuck = 0; }
    }
    // invisible box around the lobby: you stay on the tiled plaza (it's 52 wide, so ±26) and never reach the grass
    const B = 26 - RADIUS;
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, -B, B);
    this.pos.z = THREE.MathUtils.clamp(this.pos.z, -B, B);
  }

  private overlaps(b: AABB, p: THREE.Vector3) {
    if (b.round) {
      const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, r = (b.max.x - b.min.x) / 2;
      const d = Math.hypot(p.x - cx, p.z - cz);
      return d < r + RADIUS && (!b.hole || d > b.hole - RADIUS) && p.y + HEIGHT > b.min.y && p.y < b.max.y - 0.001;
    }
    return p.x + RADIUS > b.min.x && p.x - RADIUS < b.max.x &&
      p.z + RADIUS > b.min.z && p.z - RADIUS < b.max.z &&
      p.y + HEIGHT > b.min.y && p.y < b.max.y - 0.001;
  }

  private moveAxis(axis: 'x' | 'z', d: number) {
    if (d === 0) return;
    this.pos[axis] += d;
    for (const b of this.colliders) {
      if (b.ledge || !this.overlaps(b, this.pos)) continue;
      const rise = b.max.y - this.pos.y;
      if (rise <= STEP && this.grounded) {
        // step up if space above is clear
        const up = this.pos.clone(); up.y = b.max.y;
        if (!this.colliders.some((o) => o !== b && !o.ledge && this.overlaps(o, up))) { this.pos.y = b.max.y; continue; }
      }
      if (b.round) {
        // push straight out from the centre so the player slides around the curve
        const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, outer = (b.max.x - b.min.x) / 2;
        const dx = this.pos.x - cx, dz = this.pos.z - cz, l = Math.hypot(dx, dz) || 1;
        // a ring: push back to whichever side (outside or inside the pool) the player is closer to
        const r = b.hole && l < (outer + b.hole) / 2 ? b.hole - RADIUS - 1e-3 : outer + RADIUS + 1e-3;
        this.pos.x = cx + (dx / l) * r; this.pos.z = cz + (dz / l) * r;
        continue;
      }
      if (d > 0) this.pos[axis] = (axis === 'x' ? b.min.x : b.min.z) - RADIUS - 1e-4;
      else this.pos[axis] = (axis === 'x' ? b.max.x : b.max.z) + RADIUS + 1e-4;
      this.vel[axis] = 0;
    }
  }

  private moveY(d: number) {
    const wasGrounded = this.grounded;
    this.pos.y += d;
    this.grounded = false;
    if (this.pos.y <= 0) { this.pos.y = 0; this.vel.y = 0; this.grounded = true; }
    for (const b of this.colliders) {
      if (!this.overlaps(b, this.pos)) continue;
      if (b.ledge && (d > 0 || this.pos.y - d < b.max.y - 1e-3)) continue; // a ledge only catches you landing on its top
      if (d <= 0) { this.pos.y = b.max.y; this.vel.y = 0; this.grounded = true; }
      else { this.pos.y = b.min.y - HEIGHT - 1e-4; this.vel.y = 0; }
    }
    // stay glued when walking down small steps
    if (!this.grounded && wasGrounded && this.vel.y <= 0) {
      const probe = this.pos.clone(); probe.y -= STEP;
      let top = 0;
      for (const b of this.colliders) if (this.overlaps(b, probe) && (!b.ledge || this.pos.y >= b.max.y - 1e-3)) top = Math.max(top, b.max.y);
      if (this.pos.y - top <= STEP) { this.pos.y = top; this.vel.y = 0; this.grounded = true; }
    }
    if (this.grounded && !wasGrounded) this.onLand?.();
  }
}
