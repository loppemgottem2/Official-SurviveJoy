import { eternalSvg } from './starEternal';
// The player's level star (top left of the lobby). It looks a little better every level, and changes a lot every
// 10 levels: each group of 10 has its own colours (bronze, silver, gold, emerald, sapphire, amethyst, ruby, diamond,
// rainbow, cosmic, then obsidian, inferno, frost, toxic, solar, nebula, void, celestial, mythic, starlight, then 80 more, then eternal at the top), and inside a group it gains, in order: a shine, a second outline, rays, sparkles, a glowing ring.

interface Tier { name: string; bg: [string, string]; star: [string, string]; edge: string; ring: string;
  /** star points (5 by default) */ n?: number; /** a rainbow star */ rainbow?: boolean; /** little stars in the background */ dots?: string;
  /** flames around the edge */ flames?: string; /** a crown on top */ crown?: boolean; /** rays always shown */ sun?: boolean; /** a rainbow background */ rbg?: boolean;
  /** little dots circling the star */ orbit?: boolean; /** the Cosmic star (drawn as it was at Lv 100) */ cosmic?: boolean;
  /** higher tiers: a second hue for the background, spinning dashed rings, a gem in the middle, wings, a halo */ bg2?: string; rings?: number; core?: string; wings?: string; halo?: string; /** a second, turned star behind */ twin?: boolean; /** a cut-gem rim */ gem?: boolean; }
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
  { name: 'Cosmic', bg: ['#3a2a7a', '#0a0620'], star: ['#ffffff', '#ffd84a'], edge: '#ffd84a', ring: '#c8b8ff', dots: '#ffffff', cosmic: true }, // (Lv 100: exactly the original, see cosmicSvg)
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
  { name: 'Starlight', bg: ['#ffd27a', '#3a1a7a'], star: ['#ffffff', '#ffe9a0'], edge: '#3a1a7a', ring: '#fff3c0', sun: true, crown: true, n: 8 }, // (Eternal moved to the very top, Lv 991+)
  ...moreTiers(),
  // the very top (Lv 991-1000, and Lv 1,000 and up): Eternal, the old Lv 200 star (Lv 1,000+ is drawn exactly as it was, see eternalSvg)
  { name: 'Eternal', bg: ['#ff7ad9', '#5a7cff'], star: ['#ffffff', '#ffe066'], edge: '#ffffff', ring: '#ffffff', n: 8, rainbow: true, rbg: true, dots: '#ffffff', crown: true, sun: true },
];

/** Levels 201-1000: 80 more groups of 10, each its own colour and look; the further up, the more they wear
 *  (more points, flames, orbiting dots, a twin star behind, a gem rim, crowns, then rainbows). */
function moreTiers(): Tier[] {
  // [name, hue, dark?] : dark ones have a dark star with a glowing edge
  const L: [string, number, boolean?][] = [
    ['Coral', 8], ['Jade', 150], ['Amber', 38], ['Topaz', 48], ['Onyx', 260, true], ['Pearl', 300], ['Garnet', 345], ['Opal', 190], ['Quartz', 330], ['Aurora', 165],
    ['Thunder', 55], ['Tidal', 200], ['Volcanic', 12, true], ['Glacier', 195], ['Storm', 230, true], ['Blossom', 320], ['Shadow', 270, true], ['Radiant', 45], ['Phantom', 250, true], ['Prism', 280],
    ['Lunar', 220], ['Stellar', 50], ['Comet', 185], ['Meteor', 20], ['Galaxy', 265, true], ['Quasar', 175], ['Pulsar', 300], ['Supernova', 30], ['Starforge', 15], ['Astral', 240],
    ['Dragon', 0], ['Phoenix', 25], ['Griffin', 40], ['Kraken', 205, true], ['Hydra', 130], ['Titan', 35], ['Leviathan', 215, true], ['Chimera', 290], ['Wyvern', 110], ['Behemoth', 5, true],
    ['Crystal', 185], ['Royal', 255], ['Imperial', 350], ['Sovereign', 45], ['Monarch', 280], ['Regal', 210], ['Majestic', 320], ['Exalted', 55], ['Glorious', 35], ['Supreme', 0],
    ['Arcane', 275], ['Mystic', 300], ['Runic', 190], ['Enchanted', 160], ['Ethereal', 210], ['Spectral', 180, true], ['Starfire', 20], ['Sorcerer', 260, true], ['Oracle', 50], ['Sage', 120],
    ['Primal', 90], ['Ancient', 35, true], ['Elder', 140], ['Timeless', 200], ['Infinite', 285], ['Boundless', 170], ['Omega', 350, true], ['Alpha', 210], ['Zenith', 45], ['Apex', 10],
    ['Heavenly', 205], ['Divine', 50], ['Seraphic', 320], ['Holy', 160], ['Sacred', 30], ['Almighty', 350], ['Ascendant', 270], ['Transcendent', 190], ['Legendary', 40], ['Ultimate', 300],
  ];
  const h = (hue: number, sat: number, l: number) => `hsl(${hue} ${sat}% ${l}%)`;
  const L2 = L.slice(0, L.length - 1); // (the last slot is Cosmic now)
  return L2.map(([name, hue, dark], i): Tier => {
    const g = Math.floor(i / 10), k = i % 10; // g 0-7: which hundred (201-300 ... 901-1000)
    const t: Tier = dark
      ? { name, bg: [h(hue, 45, 22), h(hue, 60, 5)], star: [h(hue, 35, 30), h(hue, 50, 8)], edge: h(hue, 100, 65), ring: h(hue, 100, 70) }
      : { name, bg: [h(hue, 85, 72), h(hue, 75, 30)], star: [h(hue, 100, 97), h(hue, 95, 70)], edge: h(hue, 80, 20), ring: h(hue, 100, 86) };
    t.n = [5, 6, 7, 8, 6, 9, 7, 10, 8, 12][(k + g) % 10];
    if ((i + g) % 3 === 0) t.dots = dark ? t.ring : '#ffffff';
    if (g >= 1 && i % 4 === 1) t.flames = h((hue + 25) % 360, 100, 60);
    if (g >= 2 && i % 2 === 0) t.orbit = true;
    if (g >= 3 && i % 3 === 1) t.twin = true;
    if (g >= 4 && k >= 5) t.gem = true;
    if (g >= 5 || k === 9) t.crown = true;
    if (g >= 4 && k % 4 === 2) t.sun = true;
    if (k === 9) t.rainbow = true; // the last group of every hundred: a rainbow star
    // no two alike: every one gets its own second colour for the background, and the higher they go the more they
    // wear (spinning rings, a gem in the middle, a halo, then wings)
    const hue2 = (hue + 25 + ((i * 53) % 150)) % 360;
    t.bg2 = dark ? h(hue2, 70, 14) : h(hue2, 80, 34);
    if (g >= 1) t.rings = 1 + Math.floor(g / 2) + (k % 2);
    if (g >= 3 && k % 3 !== 0) t.core = h((hue + 180) % 360, 100, 70);
    if (g >= 4 && k % 2 === 1) t.halo = h(hue2, 100, 80);
    if (g >= 6 && k % 3 !== 2) t.wings = dark ? h(hue, 90, 60) : '#ffffff';
    return t;
  });
}

/** Which group of 10 a level is in (0 = levels 1-10), and how far into it (0-9). */
export const starTier = (level: number) => Math.min(STAR_TIERS.length - 1, Math.floor((Math.max(1, level) - 1) / 10));
const starStep = (level: number) => (level > STAR_TIERS.length * 10 ? 9 : (Math.max(1, level) - 1) % 10);

export const MAX_STAR_LEVEL = STAR_TIERS.length * 10;
const pts = (cx: number, cy: number, r1: number, r2: number, n = 5) =>
  Array.from({ length: n * 2 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / n, r = i % 2 ? r2 : r1; return `${(cx + Math.cos(a) * r).toFixed(2)},${(cy + Math.sin(a) * r).toFixed(2)}`; }).join(' ');

/** The star badge for a level, as an SVG (fills its box). */
/** Lv 100: exactly the original Lv 100 Cosmic star from the first star update (deep
 *  space with little stars, a gold-edged star with its rays, shine, sparkles, second outline and glowing ring). */
function cosmicSvg(level: number) {
  const id = 'st' + level, big = 15 + 9 * 0.45, edge = '#ffd84a', ring = '#c8b8ff';
  let out = `<svg class="star-badge" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><defs>`
    + `<radialGradient id="${id}b" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#3a2a7a"/><stop offset="1" stop-color="#0a0620"/></radialGradient>`
    + `<linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#ffd84a"/></linearGradient></defs>`;
  out += `<circle cx="20" cy="20" r="19" fill="url(#${id}b)"/>`;
  for (let i = 0; i < 14; i++) out += `<circle cx="${(6 + ((i * 37) % 28)).toFixed(1)}" cy="${(6 + ((i * 53) % 28)).toFixed(1)}" r="${i % 3 ? 0.5 : 0.9}" fill="#fff" opacity=".8"/>`;
  out += `<circle cx="20" cy="20" r="17.5" fill="none" stroke="${ring}" stroke-width="1.4" opacity=".9"/>`;
  out += `<polygon points="${pts(20, 20.5, big + 3.5, big * 0.62, 10)}" fill="${ring}" opacity="0.55"/>`;
  out += `<polygon points="${pts(20, 21, big, big * 0.45)}" fill="url(#${id}s)" stroke="${edge}" stroke-width="1.6" stroke-linejoin="round"/>`;
  out += `<polygon points="${pts(20, 21, big - 3, (big - 3) * 0.45)}" fill="none" stroke="${ring}" stroke-width=".8" stroke-linejoin="round" opacity=".9"/>`;
  out += `<polygon points="${pts(18.6, 18.5, big * 0.32, big * 0.14)}" fill="#fff" opacity=".7"/>`;
  for (const [x, y] of [[7, 9], [33, 10], [32, 31]]) out += `<polygon points="${pts(x, y, 2.6, 0.9, 4)}" fill="#fff"/>`;
  out += `<circle cx="20" cy="20" r="19" fill="none" stroke="${edge}" stroke-width="${0.6 + 9 * 0.15}" opacity=".5"/>`;
  return out + '</svg>';
}
export function starSvg(level: number) {
  if (level >= 1000) return eternalSvg(level); // Lv 1,000 to 2,000 and up: the original Lv 200 Eternal star
  if (level === 100) return cosmicSvg(level);
  const t = starTier(level), s = starStep(level), T = STAR_TIERS[t], id = 'st' + level;
  const big = 15 + s * 0.45; // grows a little every level
  let out = `<svg class="star-badge" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><defs>`
    + `<radialGradient id="${id}b" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="${T.bg[0]}"/>${T.bg2 ? `<stop offset=".6" stop-color="${T.bg[1]}"/><stop offset="1" stop-color="${T.bg2}"/>` : `<stop offset="1" stop-color="${T.bg[1]}"/>`}</radialGradient>`
    + `<linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${T.star[0]}"/><stop offset="1" stop-color="${T.star[1]}"/></linearGradient>`
    + (T.rainbow || T.rbg ? `<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5a5a"/><stop offset=".25" stop-color="#ffd84a"/><stop offset=".5" stop-color="#5aff8a"/><stop offset=".75" stop-color="#5ab4ff"/><stop offset="1" stop-color="#c45aff"/></linearGradient>` : '')
    + `</defs>`;
  const n = T.n ?? 5;
  out += `<circle cx="20" cy="20" r="19" fill="${T.rbg ? `url(#${id}r)` : `url(#${id}b)`}"/>`;
  if (T.rbg) out += `<circle cx="20" cy="20" r="19" fill="url(#${id}b)" opacity=".45"/>`;
  if (T.dots) for (let i = 0; i < 14; i++) out += `<circle cx="${(6 + ((i * 37) % 28)).toFixed(1)}" cy="${(6 + ((i * 53) % 28)).toFixed(1)}" r="${i % 3 ? 0.5 : 0.9}" fill="${T.dots}" opacity=".8"/>`; // stars in space
  if (T.flames) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, c = Math.cos(a), si = Math.sin(a), px = -si, py = c; // little flames licking in from the edge
    out += `<polygon points="${(20 + c * 19 + px * 2.2).toFixed(2)},${(20 + si * 19 + py * 2.2).toFixed(2)} ${(20 + c * 19 - px * 2.2).toFixed(2)},${(20 + si * 19 - py * 2.2).toFixed(2)} ${(20 + c * (i % 2 ? 13 : 14.5)).toFixed(2)},${(20 + si * (i % 2 ? 13 : 14.5)).toFixed(2)}" fill="${T.flames}" opacity=".85"/>`; }
  if (T.gem) out += `<polygon points="${Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; return `${(20 + Math.cos(a) * 18.6).toFixed(2)},${(20 + Math.sin(a) * 18.6).toFixed(2)}`; }).join(' ')}" fill="none" stroke="${T.ring}" stroke-width="1.2" opacity=".8"/>`; // cut-gem rim
  if (T.rings) for (let r = 0; r < T.rings; r++) out += `<circle cx="20" cy="20" r="${(18.2 - r * 1.6).toFixed(1)}" fill="none" stroke="${r % 2 ? T.edge : T.ring}" stroke-width=".7" stroke-dasharray="${1.5 + r} ${1 + r * 0.7}" opacity=".75" transform="rotate(${r * 23} 20 20)"/>`; // dashed rings
  if (T.wings) for (const sx of [-1, 1]) out += `<path d="M${20 + sx * 7} 20 Q${20 + sx * 15} 9 ${20 + sx * 18.5} 13 Q${20 + sx * 14} 15 ${20 + sx * 17.5} 18 Q${20 + sx * 13} 19.5 ${20 + sx * 16} 23 Q${20 + sx * 11} 23 ${20 + sx * 7} 22Z" fill="${T.wings}" stroke="${T.edge}" stroke-width=".5" opacity=".9"/>`; // wings
  if (T.halo) out += `<ellipse cx="20" cy="6.5" rx="7" ry="1.8" fill="none" stroke="${T.halo}" stroke-width="1.2"/>`; // a halo
  if (T.orbit) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; out += `<circle cx="${(20 + Math.cos(a) * 15.8).toFixed(2)}" cy="${(20 + Math.sin(a) * 15.8).toFixed(2)}" r="${i % 2 ? 0.9 : 1.4}" fill="${T.ring}"/>`; } // dots circling it
  if (s >= 9) out += `<circle cx="20" cy="20" r="17.5" fill="none" stroke="${T.ring}" stroke-width="1.4" opacity=".9"/>`; // glowing ring
  if (s >= 5 || T.sun) out += `<polygon points="${pts(20, 20.5, big + 3.5, big * 0.62, n * 2)}" fill="${T.ring}" opacity="${s >= 7 || T.sun ? 0.55 : 0.35}"/>`; // rays behind
  if (T.twin) out += `<polygon points="${pts(20, 21, big * 0.95, big * 0.5, n)}" transform="rotate(${180 / n} 20 21)" fill="${T.edge}" opacity=".55"/>`; // a turned star behind
  out += `<polygon points="${pts(20, 21, big, big * (n > 5 ? 0.55 : 0.45), n)}" fill="${T.rainbow ? `url(#${id}r)` : `url(#${id}s)`}" stroke="${T.edge}" stroke-width="1.6" stroke-linejoin="round"/>`;
  if (T.core) out += `<polygon points="20,${(21 - big * 0.28).toFixed(2)} ${(20 + big * 0.2).toFixed(2)},21 20,${(21 + big * 0.28).toFixed(2)} ${(20 - big * 0.2).toFixed(2)},21" fill="${T.core}" stroke="${T.edge}" stroke-width=".5"/>`; // a gem in the middle
  if (s >= 3) out += `<polygon points="${pts(20, 21, big - 3, (big - 3) * (n > 5 ? 0.55 : 0.45), n)}" fill="none" stroke="${T.ring}" stroke-width=".8" stroke-linejoin="round" opacity=".9"/>`; // second outline
  if (s >= 1) out += `<polygon points="${pts(18.6, 18.5, big * 0.32, big * 0.14)}" fill="#fff" opacity=".7"/>`; // shine
  if (s >= 7) for (const [x, y] of [[7, 9], [33, 10], [32, 31]]) out += `<polygon points="${pts(x, y, 2.6, 0.9, 4)}" fill="#fff"/>`; // sparkles
  if (T.crown) out += `<polygon points="13,7.5 15,2.5 17.5,6 20,1 22.5,6 25,2.5 27,7.5" fill="#ffd84a" stroke="#7a4a00" stroke-width=".7" stroke-linejoin="round"/><circle cx="20" cy="4.2" r=".9" fill="#ff3a5a"/>`; // a little crown on top
  const tt = T.cosmic ? 9 : t; // (Cosmic looks as it did at Lv 100)
  if (tt >= 2) out += `<circle cx="20" cy="20" r="19" fill="none" stroke="${T.edge}" stroke-width="${Math.min(3, 0.6 + tt * 0.15)}" opacity=".5"/>`;
  return out + '</svg>';
}
