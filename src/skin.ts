// Skin = 6 body parts x 6 box faces x 8x8 palette-indexed pixels.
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
export const N = 8;
export const ATLAS = N * 6; // 48x48
export const SKIN_LEN = 6 * 6 * N * N;

export type Skin = Uint8Array;

export const idx = (p: number, f: number, x: number, y: number) => ((p * 6 + f) * N + y) * N + x;

export function encodeSkin(s: Skin): string {
  let out = '';
  for (let i = 0; i < s.length; i++) out += CHARS[s[i] & 31];
  return out;
}

export function decodeSkin(str: string | undefined | null): Skin | null {
  if (!str || str.length !== SKIN_LEN || !/^[0-9a-v]+$/.test(str)) return null;
  const s = new Uint8Array(SKIN_LEN);
  for (let i = 0; i < SKIN_LEN; i++) s[i] = CHARS.indexOf(str[i]);
  return s;
}

export function fillFace(s: Skin, p: number, f: number, c: number) {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) s[idx(p, f, x, y)] = c;
}
export function fillPart(s: Skin, p: number, c: number) {
  for (let f = 0; f < 6; f++) fillFace(s, p, f, c);
}
function rows(s: Skin, p: number, f: number, y0: number, y1: number, c: number) {
  for (let y = y0; y <= y1; y++) for (let x = 0; x < N; x++) s[idx(p, f, x, y)] = c;
}

export interface Look { skin: number; hair: number; shirt: number; pants: number; shoes: number; eyes: number; accent: number; }

export function makeSkin(l: Look): Skin {
  const s = new Uint8Array(SKIN_LEN);
  // head
  fillPart(s, 0, l.skin);
  fillFace(s, 0, 2, l.hair);
  fillFace(s, 0, 5, l.hair);
  rows(s, 0, 0, 0, 3, l.hair); rows(s, 0, 1, 0, 3, l.hair);
  rows(s, 0, 4, 0, 1, l.hair);
  s[idx(0, 4, 0, 2)] = l.hair; s[idx(0, 4, 7, 2)] = l.hair; s[idx(0, 4, 0, 3)] = l.hair; s[idx(0, 4, 7, 3)] = l.hair;
  for (const ex of [2, 5]) { s[idx(0, 4, ex, 4)] = 5; s[idx(0, 4, ex, 5)] = l.eyes; }
  s[idx(0, 4, 3, 6)] = 13; s[idx(0, 4, 4, 6)] = 13;
  // body
  fillPart(s, 1, l.shirt);
  rows(s, 1, 4, 7, 7, l.pants); rows(s, 1, 5, 7, 7, l.pants); rows(s, 1, 0, 7, 7, l.pants); rows(s, 1, 1, 7, 7, l.pants);
  for (let y = 2; y <= 4; y++) for (let x = 3; x <= 4; x++) s[idx(1, 4, x, y)] = l.accent;
  s[idx(1, 4, 2, 3)] = l.accent; s[idx(1, 4, 5, 3)] = l.accent;
  // arms
  for (const p of [2, 3]) {
    fillPart(s, p, l.skin);
    for (const f of [0, 1, 4, 5]) rows(s, p, f, 0, 2, l.shirt);
    fillFace(s, p, 2, l.shirt);
  }
  // legs
  for (const p of [4, 5]) {
    fillPart(s, p, l.pants);
    for (const f of [0, 1, 4, 5]) rows(s, p, f, 6, 7, l.shoes);
    fillFace(s, p, 3, l.shoes);
  }
  return s;
}

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
export function randomSkin(): Skin {
  return makeSkin({
    skin: pick([8, 9, 10, 7, 6]), hair: pick([0, 6, 7, 15, 12, 27, 24, 1, 30]),
    shirt: pick([12, 14, 15, 18, 21, 24, 27, 30, 5, 23]), pants: pick([23, 1, 2, 20, 26, 6, 31]),
    shoes: pick([0, 5, 12, 1]), eyes: pick([0, 23, 17, 6]), accent: pick([5, 15, 16, 22, 13]),
  });
}

export const PRESETS: Look[] = [
  { skin: 9, hair: 7, shirt: 12, pants: 23, shoes: 0, eyes: 0, accent: 15 },
  { skin: 10, hair: 15, shirt: 21, pants: 1, shoes: 5, eyes: 23, accent: 5 },
  { skin: 7, hair: 0, shirt: 15, pants: 26, shoes: 12, eyes: 0, accent: 12 },
  { skin: 9, hair: 30, shirt: 27, pants: 31, shoes: 5, eyes: 17, accent: 16 },
];

export function paintAtlas(ctx: CanvasRenderingContext2D, s: Skin) {
  const img = ctx.createImageData(ATLAS, ATLAS);
  const rgb = PALETTE.map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
  for (let p = 0; p < 6; p++) for (let f = 0; f < 6; f++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const c = rgb[s[idx(p, f, x, y)]];
    const o = ((p * N + y) * ATLAS + f * N + x) * 4;
    img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

const KEY = 'sj.skin';
export function loadSkin(): Skin {
  try { const s = decodeSkin(localStorage.getItem(KEY)); if (s) return s; } catch { /* ignore */ }
  return makeSkin(PRESETS[0]);
}
export function saveSkin(s: Skin) { try { localStorage.setItem(KEY, encodeSkin(s)); } catch { /* ignore */ } }
