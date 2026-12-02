// Touch + mouse + keyboard input: floating joystick (left side), drag to look,
// pinch / wheel to zoom, quick tap anywhere to walk to that point.
export class Input {
  move = { x: 0, y: 0 };          // joystick, -1..1 (y = forward)
  lookDX = 0; lookDY = 0;         // accumulated pixels this frame
  zoomDelta = 0;
  jumpPressed = false;
  onTap?: (clientX: number, clientY: number) => void;

  private keys = new Set<string>();
  private joyId: number | null = null;
  private joyOrigin = { x: 0, y: 0 };
  private looks = new Map<number, { x: number; y: number; sx: number; sy: number; t: number }>();
  private joyStart = { x: 0, y: 0, t: 0 };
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
    window.addEventListener('pointerup', this.up);
    window.addEventListener('pointercancel', this.up);
    el.addEventListener('wheel', (e) => { this.zoomDelta += e.deltaY * 0.01; e.preventDefault(); }, { passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      this.keys.add(e.code); if (e.code === 'Space') this.jumpPressed = true;
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  private showJoy(v: boolean, x = 0, y = 0) {
    this.joyBase.style.opacity = v ? '1' : '0';
    if (v) { this.joyBase.style.left = x + 'px'; this.joyBase.style.top = y + 'px'; }
    this.joyKnob.style.transform = 'translate(-50%,-50%)';
  }

  private down = (e: PointerEvent) => {
    const leftZone = e.clientX < window.innerWidth * 0.38 && e.pointerType !== 'mouse';
    if (leftZone && this.joyId === null) {
      this.joyId = e.pointerId;
      this.joyOrigin = { x: e.clientX, y: e.clientY };
      this.joyStart = { x: e.clientX, y: e.clientY, t: performance.now() };
      this.showJoy(true, e.clientX, e.clientY);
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
      const R = 55;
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
    const now = performance.now();
    if (e.pointerId === this.joyId) {
      this.joyId = null; this.move.x = this.move.y = 0; this.showJoy(false);
      if (now - this.joyStart.t < 250 && Math.hypot(e.clientX - this.joyStart.x, e.clientY - this.joyStart.y) < 10) this.onTap?.(e.clientX, e.clientY);
      return;
    }
    const l = this.looks.get(e.pointerId);
    if (!l) return;
    const wasSingle = this.looks.size === 1;
    this.looks.delete(e.pointerId);
    if (wasSingle && now - l.t < 300 && Math.hypot(e.clientX - l.sx, e.clientY - l.sy) < 10) this.onTap?.(e.clientX, e.clientY);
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
