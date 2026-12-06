// Skins: every body part uses the same small square pixel (PX world units), so a head is
// 22x22 pixels per side and an arm 8 pixels wide. Each part is a box; each of its 6 faces
// is a grid of palette-indexed pixels.
//
// Older skins used 8x8 pixels on every face no matter how big the part was ("legacy" below).
// They still load: each old pixel is scaled up, and built-in skins swap to redrawn, more
// detailed versions.
export const PALETTE = [
  '#000000', '#3b3b46', '#6e6e7a', '#a8a8b4', '#e4e4ec', '#ffffff', '#5a2e1c', '#8b4a2b',
  '#c47a4a', '#f2c29a', '#ffe0c4', '#7a1d2e', '#d9304a', '#ff7a8a', '#ff9e2c', '#ffd23c',
  '#fff19a', '#2f7d32', '#58c23c', '#a6ec6a', '#0f4c5c', '#1f9ea8', '#6fe3e8', '#1b3a8f',
  '#3a6df0', '#8fb6ff', '#4a2a8c', '#8a52e0', '#c9a2ff', '#b03ab8', '#ff6ad5', '#2a1e3a',
];
const CHARS = '0123456789abcdefghijklmnopqrstuv';

export const PARTS = ['head', 'body', 'armL', 'armR', 'legL', 'legR'] as const;
export const PART_LABELS = ['Head', 'Body', 'L Arm', 'R Arm', 'L Leg', 'R Leg'];
// Order matches THREE.BoxGeometry face groups: +x, -x, +y, -y, +z, -z
export const FACES = ['right', 'left', 'top', 'bottom', 'front', 'back'] as const;
export const FACE_LABELS = ['Right', 'Left', 'Top', 'Bottom', 'Front', 'Back'];

/** Size of one skin pixel in world units. */
export const PX = 0.04;
/** Box size of each part in pixels: [width (x), height (y), depth (z)]. */
export const PART_DIMS: [number, number, number][] = [[22, 22, 22], [18, 20, 11], [8, 19, 8], [8, 19, 8], [9, 18, 10], [9, 18, 10]];

/** Width/height in pixels of face f of part p (same axes as BoxGeometry's UVs). */
export function faceDims(p: number, f: number): [number, number] {
  const [w, h, d] = PART_DIMS[p];
  return f < 2 ? [d, h] : f < 4 ? [w, d] : [w, h];
}
// data offsets and atlas placement (each part is one row of its 6 faces)
const OFF: number[][] = [], AT: [number, number][][] = [];
let len = 0, aw = 0, ah = 0;
for (let p = 0; p < 6; p++) {
  OFF.push([]); AT.push([]);
  let x = 0, rowH = 0;
  for (let f = 0; f < 6; f++) {
    const [fw, fh] = faceDims(p, f);
    OFF[p].push(len); len += fw * fh;
    AT[p].push([x, ah]); x += fw; rowH = Math.max(rowH, fh);
  }
  aw = Math.max(aw, x); ah += rowH;
}
export const SKIN_LEN = len;
export const ATLAS_W = aw, ATLAS_H = ah;
/** Top-left of face f of part p in the texture atlas, in pixels. */
export const atlasPos = (p: number, f: number) => AT[p][f];

/** Pixels: 0..31 = a palette colour; CUSTOM | 0xRRGGBB = any other colour (made by the shading tools). */
export type Skin = Uint32Array;
export const CUSTOM = 0x1000000;
const PAL_RGB = PALETTE.map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
export const rgbOf = (v: number): number[] => (v < 32 ? PAL_RGB[v] ?? PAL_RGB[0] : [(v >> 16) & 255, (v >> 8) & 255, v & 255]);
export const hexOf = (v: number) => '#' + rgbOf(v).map((c) => c.toString(16).padStart(2, '0')).join('');
export const customColor = (r: number, g: number, b: number) => CUSTOM | (r << 16) | (g << 8) | b;
export const idx = (p: number, f: number, x: number, y: number) => OFF[p][f] + y * faceDims(p, f)[0] + x;

export function fillFace(s: Skin, p: number, f: number, c: number) { const [w, h] = faceDims(p, f); s.fill(c, OFF[p][f], OFF[p][f] + w * h); }
export function fillPart(s: Skin, p: number, c: number) { for (let f = 0; f < 6; f++) fillFace(s, p, f, c); }
export function rect(s: Skin, p: number, f: number, x0: number, y0: number, x1: number, y1: number, c: number) {
  const [w, h] = faceDims(p, f);
  for (let y = Math.max(0, y0); y <= Math.min(h - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(w - 1, x1); x++) s[idx(p, f, x, y)] = c;
}

// ---------- encoding: "h1" + runs of (color char + run length - 1 in base 26 using A-Z) ----------
// "h3" is the same, but a colour can also be "#rrggbb" (any colour, not just the palette).
export function encodeSkin(s: Skin): string {
  let out = s.some((v) => v >= 32) ? 'h3' : 'h1';
  for (let i = 0; i < s.length;) {
    let j = i + 1; while (j < s.length && s[j] === s[i]) j++;
    out += s[i] < 32 ? CHARS[s[i]] : '#' + (s[i] & 0xffffff).toString(16).padStart(6, '0');
    let n = j - i - 1, code = '';
    while (n > 0) { code = String.fromCharCode(65 + (n % 26)) + code; n = Math.floor(n / 26); }
    out += code; i = j;
  }
  return out;
}

export function decodeSkin(str: string | undefined | null): Skin | null {
  if (!str) return null;
  if (str.length === LEGACY_LEN && /^[0-9a-v]+$/.test(str)) return fromLegacyString(str);
  if (!(str.startsWith('h1') || str.startsWith('h3')) || str.length > 120000) return null;
  const s = new Uint32Array(SKIN_LEN); let o = 0;
  for (let i = 2; i < str.length;) {
    let c: number;
    if (str[i] === '#') { const hx = str.slice(i + 1, i + 7); if (!/^[0-9a-f]{6}$/.test(hx)) return null; c = CUSTOM | parseInt(hx, 16); i += 7; }
    else { c = CHARS.indexOf(str[i++]); if (c < 0) return null; }
    let n = 0; while (i < str.length && str[i] >= 'A' && str[i] <= 'Z') n = n * 26 + (str.charCodeAt(i++) - 65);
    if (o + n + 1 > SKIN_LEN) return null;
    s.fill(c, o, o + n + 1); o += n + 1;
  }
  return o === SKIN_LEN ? s : null;
}
/** Encoded skins in either format look valid (cheap check for network data). */
export const SKIN_STR_RE = /^(?:[0-9a-v]{2304}|h1[0-9a-vA-Z]{1,20000}|h3[0-9a-vA-Z#]{1,120000})$/;

// ---------- the look generator (detailed, uses the full pixel resolution) ----------
export interface Look { skin: number; hair: number; shirt: number; pants: number; shoes: number; eyes: number; accent: number; }
const DARK: Record<number, number> = {}; // a darker palette color for soles, belts, shading
[[5, 3], [4, 3], [3, 2], [2, 1], [1, 0], [0, 1], [10, 9], [9, 8], [8, 7], [7, 6], [6, 0], [13, 12], [12, 11], [11, 0], [14, 7], [15, 14], [16, 15],
  [19, 18], [18, 17], [17, 20], [22, 21], [21, 20], [20, 0], [25, 24], [24, 23], [23, 31], [28, 27], [27, 26], [26, 31], [30, 29], [29, 26], [31, 0]]
  .forEach(([a, b]) => { DARK[a] = b; });
const dark = (c: number) => DARK[c] ?? c;

/** Eyebrows plus eyes (white + iris with a shine) on the head's front. */
function drawEyes(s: Skin, brow: number, iris: number, white = 5) {
  rect(s, 0, 4, 4, 9, 7, 9, brow); rect(s, 0, 4, 14, 9, 17, 9, brow);
  for (const ex of [4, 14]) {
    rect(s, 0, 4, ex, 11, ex + 3, 14, white);
    rect(s, 0, 4, ex + 1, 11, ex + 3, 14, iris);
    s[idx(0, 4, ex + 2, 12)] = 5;
  }
}

export function makeSkin(l: Look): Skin {
  const s = new Uint32Array(SKIN_LEN);
  const H = 0, B = 1, RIGHT = 0, LEFT = 1, TOP = 2, BOT = 3, FRONT = 4, BACK = 5;
  // ----- head (22x22 per side) -----
  fillPart(s, H, l.skin);
  fillFace(s, H, TOP, l.hair); fillFace(s, H, BACK, l.hair);
  rect(s, H, BACK, 0, 19, 21, 21, l.skin); rect(s, H, BACK, 2, 18, 19, 18, l.skin); // neck under the hair
  // sides: hair on top, longer towards the back (+x face: x=0 is the front; -x face: x=0 is the back)
  rect(s, H, RIGHT, 0, 0, 21, 8, l.hair); rect(s, H, RIGHT, 9, 9, 21, 15, l.hair); rect(s, H, RIGHT, 14, 16, 21, 17, l.hair);
  rect(s, H, LEFT, 0, 0, 21, 8, l.hair); rect(s, H, LEFT, 0, 9, 12, 15, l.hair); rect(s, H, LEFT, 0, 16, 7, 17, l.hair);
  rect(s, H, RIGHT, 3, 9, 4, 12, l.hair); rect(s, H, LEFT, 17, 9, 18, 12, l.hair); // sideburns
  // front: hair line with a jagged fringe
  rect(s, H, FRONT, 0, 0, 21, 4, l.hair);
  for (let x = 0; x < 22; x++) { if (x % 5 !== 4) s[idx(H, FRONT, x, 5)] = l.hair; if (x % 5 === 0 || x % 5 === 1) s[idx(H, FRONT, x, 6)] = l.hair; }
  rect(s, H, FRONT, 0, 5, 1, 11, l.hair); rect(s, H, FRONT, 20, 5, 21, 11, l.hair);
  // eyebrows, eyes (white + iris with a shine), mouth
  drawEyes(s, dark(l.hair), l.eyes);
  rect(s, H, FRONT, 10, 15, 11, 15, dark(l.skin)); // nose
  rect(s, H, FRONT, 8, 18, 13, 18, 13); s[idx(H, FRONT, 8, 17)] = 13; s[idx(H, FRONT, 13, 17)] = 13;
  // ----- body (18 wide, 20 tall, 11 deep) -----
  fillPart(s, B, l.shirt);
  for (const f of [RIGHT, LEFT, FRONT, BACK]) { const w = faceDims(B, f)[0]; rect(s, B, f, 0, 17, w - 1, 17, dark(l.pants)); rect(s, B, f, 0, 18, w - 1, 19, l.pants); }
  rect(s, B, FRONT, 8, 17, 9, 17, 15); // belt buckle
  rect(s, B, FRONT, 6, 0, 11, 0, l.skin); rect(s, B, FRONT, 7, 1, 10, 1, l.skin); rect(s, B, FRONT, 8, 2, 9, 2, l.skin); // collar
  rect(s, B, FRONT, 7, 4, 10, 12, l.accent); rect(s, B, FRONT, 5, 7, 12, 9, l.accent); // emblem
  rect(s, B, FRONT, 0, 15, 17, 16, dark(l.shirt)); rect(s, B, BACK, 0, 15, 17, 16, dark(l.shirt)); // shirt hem
  fillFace(s, B, BOT, l.pants);
  // ----- arms (8x19x8) -----
  for (const p of [2, 3]) {
    fillPart(s, p, l.skin);
    for (const f of [RIGHT, LEFT, FRONT, BACK]) { rect(s, p, f, 0, 0, 7, 6, l.shirt); rect(s, p, f, 0, 7, 7, 7, dark(l.shirt)); }
    fillFace(s, p, TOP, l.shirt);
  }
  // ----- legs (9x18x10) -----
  for (const p of [4, 5]) {
    fillPart(s, p, l.pants);
    for (const f of [RIGHT, LEFT, FRONT, BACK]) { const w = faceDims(p, f)[0]; rect(s, p, f, 0, 13, w - 1, 16, l.shoes); rect(s, p, f, 0, 17, w - 1, 17, dark(l.shoes)); }
    rect(s, p, FRONT, 3, 13, 5, 13, l.shoes === 5 ? 3 : 5); // laces
    fillFace(s, p, BOT, dark(l.shoes));
  }
  return s;
}

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
export function randomSkin(): Skin { return makeSkin(randomLook()); }
export function randomLook(): Look {
  return {
    skin: pick([8, 9, 10, 7, 6]), hair: pick([0, 6, 7, 15, 12, 27, 24, 1, 30]),
    shirt: pick([12, 14, 15, 18, 21, 24, 27, 30, 5, 23]), pants: pick([23, 1, 2, 20, 26, 6, 31]),
    shoes: pick([0, 5, 12, 1]), eyes: pick([0, 23, 17, 6]), accent: pick([5, 15, 16, 22, 13]),
  };
}

export const PRESETS: Look[] = [
  { skin: 9, hair: 7, shirt: 12, pants: 23, shoes: 0, eyes: 0, accent: 15 },
  { skin: 10, hair: 15, shirt: 21, pants: 1, shoes: 5, eyes: 23, accent: 5 },
  { skin: 7, hair: 0, shirt: 15, pants: 26, shoes: 12, eyes: 0, accent: 12 },
  { skin: 9, hair: 30, shirt: 27, pants: 31, shoes: 5, eyes: 17, accent: 16 },
];

export function paintAtlas(ctx: CanvasRenderingContext2D, s: Skin) {
  const img = ctx.createImageData(ATLAS_W, ATLAS_H);
  for (let p = 0; p < 6; p++) for (let f = 0; f < 6; f++) {
    const [w, h] = faceDims(p, f), [ax, ay] = AT[p][f];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = rgbOf(s[OFF[p][f] + y * w + x]);
      const o = ((ay + y) * ATLAS_W + ax + x) * 4;
      img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

// ======================= legacy 8x8 skins =======================
// Kept so old saved skins load, and so built-in skins drawn on the 8x8 grid can be overlaid
// on the detailed look they started from.
export const LN = 8;
const LEGACY_LEN = 6 * 6 * LN * LN;
export type Legacy = Uint8Array;
export const lidx = (p: number, f: number, x: number, y: number) => ((p * 6 + f) * LN + y) * LN + x;
export function lfillFace(s: Legacy, p: number, f: number, c: number) { for (let y = 0; y < LN; y++) for (let x = 0; x < LN; x++) s[lidx(p, f, x, y)] = c; }
export function lfillPart(s: Legacy, p: number, c: number) { for (let f = 0; f < 6; f++) lfillFace(s, p, f, c); }
function lrows(s: Legacy, p: number, f: number, y0: number, y1: number, c: number) { for (let y = y0; y <= y1; y++) for (let x = 0; x < LN; x++) s[lidx(p, f, x, y)] = c; }

let lastLook: Look | null = null;
/** The old 8x8 version of makeSkin (built-in skins paint on top of it). */
export function makeLegacy(l: Look): Legacy {
  lastLook = l;
  const s = new Uint8Array(LEGACY_LEN);
  lfillPart(s, 0, l.skin); lfillFace(s, 0, 2, l.hair); lfillFace(s, 0, 5, l.hair);
  lrows(s, 0, 0, 0, 3, l.hair); lrows(s, 0, 1, 0, 3, l.hair); lrows(s, 0, 4, 0, 1, l.hair);
  s[lidx(0, 4, 0, 2)] = l.hair; s[lidx(0, 4, 7, 2)] = l.hair; s[lidx(0, 4, 0, 3)] = l.hair; s[lidx(0, 4, 7, 3)] = l.hair;
  for (const ex of [2, 5]) { s[lidx(0, 4, ex, 4)] = 5; s[lidx(0, 4, ex, 5)] = l.eyes; }
  s[lidx(0, 4, 3, 6)] = 13; s[lidx(0, 4, 4, 6)] = 13;
  lfillPart(s, 1, l.shirt);
  lrows(s, 1, 4, 7, 7, l.pants); lrows(s, 1, 5, 7, 7, l.pants); lrows(s, 1, 0, 7, 7, l.pants); lrows(s, 1, 1, 7, 7, l.pants);
  for (let y = 2; y <= 4; y++) for (let x = 3; x <= 4; x++) s[lidx(1, 4, x, y)] = l.accent;
  s[lidx(1, 4, 2, 3)] = l.accent; s[lidx(1, 4, 5, 3)] = l.accent;
  for (const p of [2, 3]) { lfillPart(s, p, l.skin); for (const f of [0, 1, 4, 5]) lrows(s, p, f, 0, 2, l.shirt); lfillFace(s, p, 2, l.shirt); }
  for (const p of [4, 5]) { lfillPart(s, p, l.pants); for (const f of [0, 1, 4, 5]) lrows(s, p, f, 6, 7, l.shoes); lfillFace(s, p, 3, l.shoes); }
  return s;
}

/** Scale an 8x8-per-face skin up to the new pixel size. If `look` is given, start from the
 *  detailed version of that look and only copy the cells the old skin painted differently. */
export function fromLegacy(old: Legacy, look: Look | null = null, keepFace = false): Skin {
  const base = look ? makeLegacy(look) : null;
  // Built-in skins: drop the old 8x8 eyes (a light square over a dark one) and draw the new eyes instead.
  let iris = -1, white = 5, brow = 0;
  if (look && !keepFace) {
    old = old.slice();
    const count = new Map<number, number>();
    for (let y = 2; y < LN; y++) for (let x = 0; x < LN; x++) { const c = old[lidx(0, 4, x, y)]; count.set(c, (count.get(c) ?? 0) + 1); }
    const face = [...count].sort((a, b) => b[1] - a[1])[0][0];
    // keep each skin's own eye colors: top cell = eye white, bottom cell = iris, row above = eyebrow
    const at = (x: number, y: number) => old[lidx(0, 4, x, y)];
    white = at(1, 4) !== face ? at(1, 4) : 5;
    iris = at(1, 5) !== face && at(1, 5) !== white ? at(1, 5) : at(2, 4) !== face && at(2, 4) !== white ? at(2, 4) : at(2, 5) !== face && at(2, 5) !== white ? at(2, 5) : look.eyes;
    if (iris === white) iris = look.eyes === white ? 0 : look.eyes;
    const b = at(1, 3);
    brow = b !== face && b !== white ? b : dark(look.hair);
    for (let y = 3; y <= 5; y++) for (const x of [1, 2, 5, 6]) old[lidx(0, 4, x, y)] = face;
  }
  const s = look ? makeSkin(look) : new Uint32Array(SKIN_LEN);
  for (let p = 0; p < 6; p++) for (let f = 0; f < 6; f++) {
    const [w, h] = faceDims(p, f);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const li = lidx(p, f, Math.floor((x * LN) / w), Math.floor((y * LN) / h));
      if (!base || old[li] !== base[li]) s[idx(p, f, x, y)] = old[li];
    }
  }
  if (iris >= 0) drawEyes(s, brow, iris, white);
  return s;
}

const legacyEncode = (s: Legacy) => Array.from(s, (c) => CHARS[c & 31]).join('');
/** Built-in skins by their old encoding, so owned copies upgrade to the detailed version. */
const KNOWN = new Map<string, () => Skin>();
function fromLegacyString(str: string): Skin {
  const known = KNOWN.get(str); if (known) return known();
  const s = new Uint8Array(LEGACY_LEN);
  for (let i = 0; i < LEGACY_LEN; i++) s[i] = CHARS.indexOf(str[i]);
  return fromLegacy(s);
}
/** Wrap a built-in skin drawn on the old 8x8 grid: it becomes the detailed look it was based
 *  on plus its own painted details, scaled up. Old saved copies of it upgrade too. */
export function catalogSkin(drawLegacy: () => Legacy, keepFace = false, detail?: (s: Skin) => void): () => Skin {
  let cache: Skin | null = null;
  const make = () => {
    if (!cache) { lastLook = null; const old = drawLegacy(); cache = fromLegacy(old, lastLook, keepFace); detail?.(cache); }
    return cache.slice();
  };
  try { lastLook = null; KNOWN.set(legacyEncode(drawLegacy()), make); } catch { /* ignore */ }
  return make;
}
/** A built-in skin redrawn at full resolution; `drawLegacy` is its old 8x8 version, so saved copies upgrade. */
export function catalogHD(drawLegacy: () => Legacy, makeHD: () => Skin): () => Skin {
  try { KNOWN.set(legacyEncode(drawLegacy()), makeHD); } catch { /* ignore */ }
  return makeHD;
}
