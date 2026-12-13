// The player's level star (top left of the lobby). It looks a little better every level, and changes a lot every
// 10 levels: each group of 10 has its own colours (bronze, silver, gold, emerald, sapphire, amethyst, ruby, diamond,
// rainbow, cosmic), and inside a group it gains, in order: a shine, a second outline, rays, sparkles, a glowing ring.

interface Tier { name: string; bg: [string, string]; star: [string, string]; edge: string; ring: string; }
export const STAR_TIERS: Tier[] = [
  { name: 'Bronze', bg: ['#f0b070', '#a8602a'], star: ['#ffe3b8', '#d08a48'], edge: '#7a4418', ring: '#ffcf96' },
  { name: 'Silver', bg: ['#e8edf4', '#8a97a8'], star: ['#ffffff', '#c3ccd8'], edge: '#5b6676', ring: '#ffffff' },
  { name: 'Gold', bg: ['#ffe066', '#ff9e2c'], star: ['#fffbe0', '#ffd23c'], edge: '#c56a00', ring: '#fff3a0' },
  { name: 'Emerald', bg: ['#7cf0a8', '#14955a'], star: ['#eafff2', '#58e090'], edge: '#0b5a35', ring: '#b8ffd4' },
  { name: 'Sapphire', bg: ['#7cc4ff', '#1a5fd6'], star: ['#eef7ff', '#6ab4ff'], edge: '#0d347a', ring: '#bfe2ff' },
  { name: 'Amethyst', bg: ['#d29cff', '#7024c4'], star: ['#f8edff', '#c084ff'], edge: '#40106e', ring: '#ebcfff' },
  { name: 'Ruby', bg: ['#ff8a8a', '#c4122a'], star: ['#fff0f0', '#ff6070'], edge: '#6e0716', ring: '#ffc4c4' },
  { name: 'Diamond', bg: ['#e6fbff', '#6fd0e8'], star: ['#ffffff', '#bdf4ff'], edge: '#2a7d94', ring: '#ffffff' },
  { name: 'Rainbow', bg: ['#ff7ad9', '#5a7cff'], star: ['#ffffff', '#ffe066'], edge: '#3a1a7a', ring: '#ffffff' },
  { name: 'Cosmic', bg: ['#3a2a7a', '#0a0620'], star: ['#ffffff', '#ffd84a'], edge: '#ffd84a', ring: '#c8b8ff' },
];

/** Which group of 10 a level is in (0 = levels 1-10), and how far into it (0-9). */
export const starTier = (level: number) => Math.min(STAR_TIERS.length - 1, Math.floor((Math.max(1, level) - 1) / 10));
const starStep = (level: number) => (level > STAR_TIERS.length * 10 ? 9 : (Math.max(1, level) - 1) % 10);

const pts = (cx: number, cy: number, r1: number, r2: number, n = 5) =>
  Array.from({ length: n * 2 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / n, r = i % 2 ? r2 : r1; return `${(cx + Math.cos(a) * r).toFixed(2)},${(cy + Math.sin(a) * r).toFixed(2)}`; }).join(' ');

/** The star badge for a level, as an SVG (fills its box). */
export function starSvg(level: number) {
  const t = starTier(level), s = starStep(level), T = STAR_TIERS[t], id = 'st' + level;
  const big = 15 + s * 0.45; // grows a little every level
  let out = `<svg class="star-badge" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><defs>`
    + `<radialGradient id="${id}b" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="${T.bg[0]}"/><stop offset="1" stop-color="${T.bg[1]}"/></radialGradient>`
    + `<linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${T.star[0]}"/><stop offset="1" stop-color="${T.star[1]}"/></linearGradient>`
    + (t === 8 ? `<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5a5a"/><stop offset=".25" stop-color="#ffd84a"/><stop offset=".5" stop-color="#5aff8a"/><stop offset=".75" stop-color="#5ab4ff"/><stop offset="1" stop-color="#c45aff"/></linearGradient>` : '')
    + `</defs>`;
  out += `<circle cx="20" cy="20" r="19" fill="url(#${id}b)"/>`;
  if (t === 9) for (let i = 0; i < 14; i++) out += `<circle cx="${(6 + ((i * 37) % 28)).toFixed(1)}" cy="${(6 + ((i * 53) % 28)).toFixed(1)}" r="${i % 3 ? 0.5 : 0.9}" fill="#fff" opacity=".8"/>`; // stars in space
  if (s >= 9) out += `<circle cx="20" cy="20" r="17.5" fill="none" stroke="${T.ring}" stroke-width="1.4" opacity=".9"/>`; // glowing ring
  if (s >= 5) out += `<polygon points="${pts(20, 20.5, big + 3.5, big * 0.62, 10)}" fill="${T.ring}" opacity="${s >= 7 ? 0.55 : 0.35}"/>`; // rays behind
  out += `<polygon points="${pts(20, 21, big, big * 0.45)}" fill="${t === 8 ? `url(#${id}r)` : `url(#${id}s)`}" stroke="${T.edge}" stroke-width="1.6" stroke-linejoin="round"/>`;
  if (s >= 3) out += `<polygon points="${pts(20, 21, big - 3, (big - 3) * 0.45)}" fill="none" stroke="${T.ring}" stroke-width=".8" stroke-linejoin="round" opacity=".9"/>`; // second outline
  if (s >= 1) out += `<polygon points="${pts(18.6, 18.5, big * 0.32, big * 0.14)}" fill="#fff" opacity=".7"/>`; // shine
  if (s >= 7) for (const [x, y] of [[7, 9], [33, 10], [32, 31]]) out += `<polygon points="${pts(x, y, 2.6, 0.9, 4)}" fill="#fff"/>`; // sparkles
  if (t >= 2) out += `<circle cx="20" cy="20" r="19" fill="none" stroke="${T.edge}" stroke-width="${0.6 + t * 0.15}" opacity=".5"/>`;
  return out + '</svg>';
}
