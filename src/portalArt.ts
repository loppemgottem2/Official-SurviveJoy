// The purple pixel-art spiral portal, drawn one pixel at a time so it stays chunky when scaled up.
// Used by the 2D map's portal and the big portal in the lobby, so both look the same.
const RAMP = ['#160430', '#3c0c96', '#6a1ef0', '#9c4aff', '#cc7cff', '#f4b8ff', '#ffffff'];

/** Draws one frame on a canvas `w`×`h` pixels (oval portal in the middle). `halo` adds soft glow pixels around it. */
export function drawPortalPixels(g: CanvasRenderingContext2D, w: number, h: number, spin: number, frame: number, halo = true) {
  const cx = (w - 1) / 2, cy = (h - 1) / 2, rx = halo ? cx / 1.2 - 1.1 : cx - 0.6, ry = halo ? cy / 1.2 - 0.77 : cy - 0.6;
  g.clearRect(0, 0, w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (x - cx) / rx, dy = (y - cy) / ry, r = Math.hypot(dx, dy);
    if (r > 1.2) continue;
    if (r > 1) { if (halo) { g.fillStyle = r < 1.1 ? 'rgba(200,110,255,.55)' : 'rgba(200,110,255,.25)'; g.fillRect(x, y, 1, 1); } continue; } // pixel halo
    let c: string;
    if (r > 0.9) c = '#3a0a78'; // outline
    else if (r > 0.76) c = dx + dy < -0.3 ? '#ffd6ff' : dx + dy < 0.4 ? '#e08cff' : '#9a44ff'; // bright rim lit from the top left
    else {
      const arm = 0.5 + 0.5 * Math.cos(2 * (Math.atan2(dy, dx) + spin - r * 7)); // two spiral arms
      const v = arm * (1.1 - r * 0.45) + Math.pow(1 - r, 3) * 1.2; // brighter towards the core
      c = RAMP[Math.max(0, Math.min(RAMP.length - 1, Math.floor(v * 5.2)))];
    }
    g.fillStyle = c; g.fillRect(x, y, 1, 1);
  }
  // sparkles that twinkle around the edge
  const n = Math.max(4, Math.round(w / 5)); // more sparkles on a bigger portal
  for (let i = 0; i < n; i++) {
    const t = frame * 0.9 + i * 2.7, ph = (frame + i * 3) % 8;
    if (ph > 3) continue;
    const ang = t * 0.6 + i * (6.28 / n), k = halo ? 1.25 : 0.82;
    const sx = Math.round(cx + Math.cos(ang) * rx * k), sy = Math.round(cy + Math.sin(ang) * ry * k);
    g.fillStyle = ph === 1 ? '#ffffff' : '#e8c8ff'; g.fillRect(sx, sy, 1, 1);
    if (ph === 1) { g.fillStyle = 'rgba(232,200,255,.8)'; g.fillRect(sx - 1, sy, 1, 1); g.fillRect(sx + 1, sy, 1, 1); g.fillRect(sx, sy - 1, 1, 1); g.fillRect(sx, sy + 1, 1, 1); }
  }
}
