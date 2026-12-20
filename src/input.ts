// Touch + mouse + keyboard input: fixed joystick (bottom left), drag to look,
// pinch / wheel to zoom.
export class Input {
  /** Quick tap (not a drag) outside the joystick. */
  onTap?: (clientX: number, clientY: number) => void;
  move = { x: 0, y: 0 };          // joystick, -1..1 (y = forward)
  lookDX = 0; lookDY = 0;         // accumulated pixels this frame
  zoomDelta = 0;
  jumpPressed = false;

  private keys = new Set<string>();
  private joyId: number | null = null;
  private joyOrigin = { x: 0, y: 0 };
  private looks = new Map<number, { x: number; y: number; sx: number; sy: number; t: number }>();
  private pinchDist = 0;
  private joyBase: HTMLElement; private joyKnob: HTMLElement;

  constructor(el: HTMLElement) {
    this.joyBase = document.createElement('div'); this.joyBase.className = 'joy-base';
    this.joyKnob = document.createElement('div'); this.joyKnob.className = 'joy-knob';
    this.joyBase.appendChild(this.joyKnob);
    document.getElementById('hud')!.appendChild(this.joyBase);
    this.showJoy(false);

    el.addEventListener('pointerdown', this.down);
    window.addEventListener('pointermove', this.moveH);
    // (caught before anything else on the page can stop them, so a lifted finger is never left behind)
    window.addEventListener('pointerup', this.up, true);
    window.addEventListener('pointercancel', this.up, true);
    el.addEventListener('wheel', (e) => { this.zoomDelta += e.deltaY * 0.01; e.preventDefault(); }, { passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      this.keys.add(e.code); if (e.code === 'Space') this.jumpPressed = true;
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  /** The joystick always sits in the same spot (bottom left); only the knob moves. */
  private showJoy(active: boolean) {
    this.joyBase.classList.toggle('active', active);
    this.joyKnob.style.transform = 'translate(-50%,-50%)';
  }

  private down = (e: PointerEvent) => {
    // the first finger down: no other finger is on the screen, so anything still tracked was lifted where we didn't
    // hear it. A left-over finger made every swipe count as a pinch (no turning) until the phone reused its id.
    if (e.isPrimary) { this.looks.clear(); if (this.joyId !== null && this.joyId !== e.pointerId) { this.joyId = null; this.move.x = this.move.y = 0; this.showJoy(false); } }
    const r = this.joyBase.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const onStick = Math.hypot(e.clientX - cx, e.clientY - cy) < r.width * 0.8;
    if (onStick && this.joyId === null) {
      this.joyId = e.pointerId;
      this.joyOrigin = { x: cx, y: cy };
      this.showJoy(true);
      this.moveH(e);
    } else {
      this.looks.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() });
      if (this.looks.size === 2) this.pinchDist = this.pinchSpan();
    }
  };

  private pinchSpan() {
    const p = [...this.looks.values()];
    return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
  }

  private moveH = (e: PointerEvent) => {
    if (e.pointerId === this.joyId) {
      const R = this.joyBase.clientWidth * 0.42;
      let dx = e.clientX - this.joyOrigin.x, dy = e.clientY - this.joyOrigin.y;
      const d = Math.hypot(dx, dy);
      if (d > R) { dx *= R / d; dy *= R / d; }
      this.move.x = dx / R; this.move.y = -dy / R;
      this.joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      return;
    }
    const l = this.looks.get(e.pointerId);
    if (!l) return;
    if (this.looks.size >= 2) {
      l.x = e.clientX; l.y = e.clientY;
      const span = this.pinchSpan();
      this.zoomDelta -= (span - this.pinchDist) * 0.03;
      this.pinchDist = span;
      return;
    }
    if (e.pointerType === 'mouse' && e.buttons === 0) return;
    this.lookDX += e.clientX - l.x; this.lookDY += e.clientY - l.y;
    l.x = e.clientX; l.y = e.clientY;
  };

  private up = (e: PointerEvent) => {
    if (e.pointerId === this.joyId) {
      this.joyId = null; this.move.x = this.move.y = 0; this.showJoy(false);
      return;
    }
    const l = this.looks.get(e.pointerId);
    if (l && this.looks.size === 1 && performance.now() - l.t < 300 && Math.hypot(e.clientX - l.sx, e.clientY - l.sy) < 10) this.onTap?.(e.clientX, e.clientY);
    this.looks.delete(e.pointerId);
  };

  /** Keyboard + joystick combined vector */
  axis() {
    let x = this.move.x, y = this.move.y;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    return { x, y };
  }

  endFrame() { this.lookDX = this.lookDY = 0; this.zoomDelta = 0; this.jumpPressed = false; }
}
