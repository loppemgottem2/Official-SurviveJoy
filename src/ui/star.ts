// The player's level star (top left of the lobby). It looks a little better every level, and changes a lot every
// 10 levels: each group of 10 has its own colours (bronze, silver, gold, emerald, sapphire, amethyst, ruby, diamond,
// rainbow, cosmic, then obsidian, inferno, frost, toxic, solar, nebula, void, celestial, mythic, eternal), and inside a group it gains, in order: a shine, a second outline, rays, sparkles, a glowing ring.

interface Tier { name: string; bg: [string, string]; star: [string, string]; edge: string; ring: string;
  /** star points (5 by default) */ n?: number; /** a rainbow star */ rainbow?: boolean; /** little stars in the background */ dots?: string;
  /** flames around the edge */ flames?: string; /** a crown on top */ crown?: boolean; /** rays always shown */ sun?: boolean; /** a rainbow background */ rbg?: boolean; }
export const STAR_TIERS: Tier[] = [
  { name: 'Bronze', bg: ['#f0b070', '#a8602a'], star: ['#ffe3b8', '#d08a48'], edge: '#7a4418', ring: '#ffcf96' },
  { name: 'Silver', bg: ['#e8edf4', '#8a97a8'], star: ['#ffffff', '#c3ccd8'], edge: '#5b6676', ring: '#ffffff' },
  { name: 'Gold', bg: ['#ffe066', '#ff9e2c'], star: ['#fffbe0', '#ffd23c'], edge: '#c56a00', ring: '#fff3a0' },
  { name: 'Emerald', bg: ['#7cf0a8', '#14955a'], star: ['#eafff2', '#58e090'], edge: '#0b5a35', ring: '#b8ffd4' },
  { name: 'Sapphire', bg: ['#7cc4ff', '#1a5fd6'], star: ['#eef7ff', '#6ab4ff'], edge: '#0d347a', ring: '#bfe2ff' },
  { name: 'Amethyst', bg: ['#d29cff', '#7024c4'], star: ['#f8edff', '#c084ff'], edge: '#40106e', ring: '#ebcfff' },
  { name: 'Ruby', bg: ['#ff8a8a', '#c4122a'], star: ['#fff0f0', '#ff6070'], edge: '#6e0716', ring: '#ffc4c4' },
  { name: 'Diamond', bg: ['#e6fbff', '#6fd0e8'], star: ['#ffffff', '#bdf4ff'], edge: '#2a7d94', ring: '#ffffff' },
  { name: 'Rainbow', bg: ['#ff7ad9', '#5a7cff'], star: ['#ffffff', '#ffe066'], edge: '#3a1a7a', ring: '#ffffff', rainbow: true },
  { name: 'Cosmic', bg: ['#3a2a7a', '#0a0620'], star: ['#ffffff', '#ffd84a'], edge: '#ffd84a', ring: '#c8b8ff', dots: '#ffffff' },
  // after Cosmic (levels 101-200): each with something of its own (more points, flames, crowns...)
  { name: 'Obsidian', bg: ['#3a3a44', '#08080c'], star: ['#5a5a66', '#16161c'], edge: '#ff3a3a', ring: '#ff6a5a', n: 6 },
  { name: 'Inferno', bg: ['#ffb02a', '#a01806'], star: ['#fff6c0', '#ff6a1a'], edge: '#5a0a00', ring: '#ffe066', flames: '#ff7a1a' },
  { name: 'Frost', bg: ['#e8fbff', '#4aa8d8'], star: ['#ffffff', '#a8e8ff'], edge: '#1a5a8a', ring: '#ffffff', n: 6, dots: '#ffffff' },
  { name: 'Toxic', bg: ['#b8ff4a', '#1a6a0a'], star: ['#f4ffd0', '#7aff2a'], edge: '#0a3a04', ring: '#e8ff8a', flames: '#9aff3a' },
  { name: 'Solar', bg: ['#fff27a', '#ff8a0a'], star: ['#ffffff', '#ffe02a'], edge: '#a04a00', ring: '#fff6b0', n: 8, sun: true },
  { name: 'Nebula', bg: ['#ff6ad0', '#2a0a6a'], star: ['#ffffff', '#ffb0f0'], edge: '#5a0a6a', ring: '#ffc8f4', dots: '#ffe6ff', n: 6 },
  { name: 'Void', bg: ['#1a0a2a', '#000000'], star: ['#2a0a4a', '#000000'], edge: '#c05aff', ring: '#c05aff', dots: '#c05aff', flames: '#7a2aff' },
  { name: 'Celestial', bg: ['#ffffff', '#c8b0ff'], star: ['#fffbe0', '#ffd84a'], edge: '#8a6a00', ring: '#ffffff', n: 8, sun: true, crown: true },
  { name: 'Mythic', bg: ['#ff4a5a', '#3a0010'], star: ['#fff4c0', '#ffc02a'], edge: '#5a2a00', ring: '#ffd84a', n: 7, crown: true, flames: '#ffd84a' },
  { name: 'Eternal', bg: ['#ff7ad9', '#5a7cff'], star: ['#ffffff', '#ffe066'], edge: '#ffffff', ring: '#ffffff', n: 8, rainbow: true, rbg: true, dots: '#ffffff', crown: true, sun: true },
];

/** Which group of 10 a level is in (0 = levels 1-10), and how far into it (0-9). */
export const starTier = (level: number) => Math.min(STAR_TIERS.length - 1, Math.floor((Math.max(1, level) - 1) / 10));
const starStep = (level: number) => (level > STAR_TIERS.length * 10 ? 9 : (Math.max(1, level) - 1) % 10);

export const MAX_STAR_LEVEL = STAR_TIERS.length * 10;
const pts = (cx: number, cy: number, r1: number, r2: number, n = 5) =>
  Array.from({ length: n * 2 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / n, r = i % 2 ? r2 : r1; return `${(cx + Math.cos(a) * r).toFixed(2)},${(cy + Math.sin(a) * r).toFixed(2)}`; }).join(' ');

/** The star badge for a level, as an SVG (fills its box). */
export function starSvg(level: number) {
  const t = starTier(level), s = starStep(level), T = STAR_TIERS[t], id = 'st' + level;
  const big = 15 + s * 0.45; // grows a little every level
  let out = `<svg class="star-badge" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><defs>`
    + `<radialGradient id="${id}b" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="${T.bg[0]}"/><stop offset="1" stop-color="${T.bg[1]}"/></radialGradient>`
    + `<linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${T.star[0]}"/><stop offset="1" stop-color="${T.star[1]}"/></linearGradient>`
    + (T.rainbow || T.rbg ? `<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5a5a"/><stop offset=".25" stop-color="#ffd84a"/><stop offset=".5" stop-color="#5aff8a"/><stop offset=".75" stop-color="#5ab4ff"/><stop offset="1" stop-color="#c45aff"/></linearGradient>` : '')
    + `</defs>`;
  const n = T.n ?? 5;
  out += `<circle cx="20" cy="20" r="19" fill="${T.rbg ? `url(#${id}r)` : `url(#${id}b)`}"/>`;
  if (T.rbg) out += `<circle cx="20" cy="20" r="19" fill="url(#${id}b)" opacity=".45"/>`;
  if (T.dots) for (let i = 0; i < 14; i++) out += `<circle cx="${(6 + ((i * 37) % 28)).toFixed(1)}" cy="${(6 + ((i * 53) % 28)).toFixed(1)}" r="${i % 3 ? 0.5 : 0.9}" fill="${T.dots}" opacity=".8"/>`; // stars in space
  if (T.flames) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, c = Math.cos(a), si = Math.sin(a), px = -si, py = c; // little flames licking in from the edge
    out += `<polygon points="${(20 + c * 19 + px * 2.2).toFixed(2)},${(20 + si * 19 + py * 2.2).toFixed(2)} ${(20 + c * 19 - px * 2.2).toFixed(2)},${(20 + si * 19 - py * 2.2).toFixed(2)} ${(20 + c * (i % 2 ? 13 : 14.5)).toFixed(2)},${(20 + si * (i % 2 ? 13 : 14.5)).toFixed(2)}" fill="${T.flames}" opacity=".85"/>`; }
  if (s >= 9) out += `<circle cx="20" cy="20" r="17.5" fill="none" stroke="${T.ring}" stroke-width="1.4" opacity=".9"/>`; // glowing ring
  if (s >= 5 || T.sun) out += `<polygon points="${pts(20, 20.5, big + 3.5, big * 0.62, n * 2)}" fill="${T.ring}" opacity="${s >= 7 || T.sun ? 0.55 : 0.35}"/>`; // rays behind
  out += `<polygon points="${pts(20, 21, big, big * (n > 5 ? 0.55 : 0.45), n)}" fill="${T.rainbow ? `url(#${id}r)` : `url(#${id}s)`}" stroke="${T.edge}" stroke-width="1.6" stroke-linejoin="round"/>`;
  if (s >= 3) out += `<polygon points="${pts(20, 21, big - 3, (big - 3) * (n > 5 ? 0.55 : 0.45), n)}" fill="none" stroke="${T.ring}" stroke-width=".8" stroke-linejoin="round" opacity=".9"/>`; // second outline
  if (s >= 1) out += `<polygon points="${pts(18.6, 18.5, big * 0.32, big * 0.14)}" fill="#fff" opacity=".7"/>`; // shine
  if (s >= 7) for (const [x, y] of [[7, 9], [33, 10], [32, 31]]) out += `<polygon points="${pts(x, y, 2.6, 0.9, 4)}" fill="#fff"/>`; // sparkles
  if (T.crown) out += `<polygon points="13,7.5 15,2.5 17.5,6 20,1 22.5,6 25,2.5 27,7.5" fill="#ffd84a" stroke="#7a4a00" stroke-width=".7" stroke-linejoin="round"/><circle cx="20" cy="4.2" r=".9" fill="#ff3a5a"/>`; // a little crown on top
  if (t >= 2) out += `<circle cx="20" cy="20" r="19" fill="none" stroke="${T.edge}" stroke-width="${Math.min(3, 0.6 + t * 0.15)}" opacity=".5"/>`;
  return out + '</svg>';
}
