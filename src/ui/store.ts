import { ACCESSORIES, ACC_BY_ID, PRESET_SKINS, RARITY_COLOR, Rarity, SPECIAL_SKINS, VARIANT_CHANCE, VARIANT_MAX, rollCost, variantId, AccVariant, DARK_ITEMS } from '../items';
import { seeAll } from '../seeAll';
import { Inventory, TEAM_SIZE, SAVED_TEAMS, MAX_SAME, MIN_PRICE, MAX_PRICE, SELL_FEE } from '../inventory';
import { valueLine, unitValue, accValue, skinValue, rarityLine, accRarity, skinRarity } from '../value';
import { CRATES, Crate, crateUnits, UnitDef, UNITS, UNIT_BY_ID, nextRarity, rollCombine, rollCrate, defOf, shinyOf, SHINY_CHANCE, SHINY_ARMOR } from '../units';
/** 0.1% Shiny chance per crate (sj.shiny in storage overrides it, for testing) */
const shinyChance = () => { try { const v = Number(localStorage.getItem('sj.shiny')); return v > 0 ? v : SHINY_CHANCE; } catch { return SHINY_CHANCE; } };
import { encodeSkin } from '../skin';
import { Preview, thumbs } from '../thumbs';
import type { Listing } from '../net';
import type { Audio } from '../audio';
import { unitAttrs, statsTable, knownTraits } from './unitStats';
import { unitEditOn, withEdits, setEdit } from '../unitEdits';
import { ICONS } from './icons';
import { el, modal, $ } from './hud';
import type { Prize } from '../prizes';
import { UNIT_EMOTES, bossPrizes, bossUnit, prizeBoss, allBossItems } from '../prizes';
import { LEVELS, Level } from '../rpgmap';
import { teamPower } from '../teamSim';
import { enemyCards, topCards, seedTop, liveTop, SEED_V, EncyView, ENEMY_KINDS, enemiesFound, bossKindsBeaten, BOSS_ITEMS_AT, isPurpleLv } from './encyclopedia';
import { PLAYED_SECRET, PLAYED_PURPLE, hardestPage } from './rpg';
import { TOP_N } from '../inventory';

export interface Seller { id: string; pid: string; name: string; items: Listing[]; }
export interface StoreCtx {
  inv: Inventory; audio: Audio;
  toast(m: string): void;
  applyLook(): void;                 // equipped skin/accessories changed
  editSkin(uid: string): void;       // open the editor for one of your skins
  online(): boolean;
  sellers(): Seller[];               // other players in your server with skins on sale
  buy(seller: Seller, l: Listing): void;
  like(seller: Seller, l: Listing, on: boolean): void;
  liked(seller: Seller, l: Listing): boolean;
  publishMarket(): void;             // your listings changed
}

const coin = (n: number) => `<span class="mini-coin"></span>${n.toLocaleString()}`;
const gem = (n: number) => `<span class="mini-gem"></span>${n.toLocaleString()}`;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const RAR_LABEL: Record<Rarity, string> = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', legendary: 'Legendary' };
const rarTag = (r: Rarity) => `<span class="rar" style="--rar:${RARITY_COLOR[r]}">${RAR_LABEL[r]}</span>`;
const stats = (u: UnitDef) => `<span class="stat hp">${ICONS.heart}${u.hp}</span><span class="stat atk">${ICONS.sword}${u.atk}</span>`;
const unitImg = (u: UnitDef) => thumbs.skin(encodeSkin(u.make()), u.acc);
/** A wooden crate with colored panels, metal bands and a padlock with a keyhole. */
const bands = '<i class="cr-band t"></i><i class="cr-band b"></i>';
/** A solid box made of 6 faces (sizes in cqw of the crate), centred on x/y, rotated around Z. Faces overlap a hair so no seams show. */
function box(cls: string, x: number, y: number, w: number, h: number, d: number, rot = 0, front = '') {
  const e = 0.12, f = (t: string, fw: number, fh: number, l: number, tp: number, tr: string, inner = '') =>
    `<i class="bf ${t}" style="left:${l - e}cqw;top:${tp - e}cqw;width:${fw + 2 * e}cqw;height:${fh + 2 * e}cqw;transform:${tr}">${inner}</i>`;
  return `<i class="bx ${cls}" style="left:${x - w / 2}cqw;top:${y - h / 2}cqw;width:${w}cqw;height:${h}cqw;transform:rotateZ(${rot}deg)">`
    + f('fr', w, h, 0, 0, `translateZ(${d / 2}cqw)`, front)
    + f('bk', w, h, 0, 0, `rotateY(180deg) translateZ(${d / 2}cqw)`)
    + f('tp', w, d, 0, (h - d) / 2, `rotateX(90deg) translateZ(${h / 2}cqw)`)
    + f('bt', w, d, 0, (h - d) / 2, `rotateX(-90deg) translateZ(${h / 2}cqw)`)
    + f('lf', d, h, (w - d) / 2, 0, `rotateY(-90deg) translateZ(${w / 2}cqw)`)
    + f('rt', d, h, (w - d) / 2, 0, `rotateY(90deg) translateZ(${w / 2}cqw)`) + '</i>';
}
/** A round tube (6-sided prism; few faces so a spinning crate stays light) of length len along X, centred on x/y, then rotated around Z. */
function tube(x: number, y: number, len: number, thick: number, rot: number) {
  const sides = 6, R = thick / 2, w = 2 * R * Math.tan(Math.PI / sides) + 0.08;
  let faces = '';
  for (let k = 0; k < sides; k++) {
    const ang = (k / sides) * 360, rad = (ang * Math.PI) / 180;
    // light from above and the front: faces pointing up/forward are brighter
    const lum = Math.round(120 + 105 * Math.max(0, 0.55 * Math.cos(rad) + 0.6 * Math.sin(rad) + 0.25));
    faces += `<i class="bf" style="left:0;top:${-w / 2}cqw;width:${len}cqw;height:${w}cqw;background:rgb(${lum},${lum},${Math.min(255, lum + 14)});transform:rotateX(${ang}deg) translateZ(${R}cqw)"></i>`;
  }
  return `<i class="bx" style="left:${x - len / 2}cqw;top:${y}cqw;width:${len}cqw;height:0;transform:rotateZ(${rot}deg)">${faces}</i>`;
}
/** Padlock: a gold body with a keyhole and a round tube shackle (two legs and a bent arc). */
const LOCK = (() => {
  const t = 2.8, r = 4.9, cx = 9, cy = -2.4, n = 7, seg = 2 * r * Math.sin(Math.PI / n / 2) + t * 0.5;
  let shackle = tube(cx - r, cy + 1.8, 3.8, t, 90) + tube(cx + r, cy + 1.8, 3.8, t, 90);
  for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI; shackle += tube(cx + r * Math.cos(a), cy - r * Math.sin(a), seg, t, 90 - (a * 180) / Math.PI); }
  return `<i class="lock3d">${shackle}${box('lkb', 9, 7.5, 18, 15, 7, 0, '<b></b>')}</i>`;
})();
/** A 3D wooden crate with colored panels, metal bands and a 3D padlock with a keyhole. */
export const crateHtml = (c: Crate) => `<div class="crate3d" style="--cc:${c.color};--cd:${c.dark}"><div class="cube">
  <i class="crate f-front">${bands}${LOCK}</i><i class="crate f-back">${bands}</i><i class="crate f-right">${bands}</i>
  <i class="crate f-left">${bands}</i><i class="crate f-top"></i><i class="crate f-bottom"></i></div></div>`;

interface Card { /** extra classes for the card */ cls?: string; /** a Shiny unit: shimmering edges */ shiny?: boolean; key: string; wide?: boolean; img?: string | (() => string); html?: string; name: string; badge: string; count?: number; rarity?: Rarity; hot?: boolean; picked?: boolean; select(): void; tap?(): void; /** only a tap on the corner triangle (.ency-flip) */ flip?(): void; dbl?(): void; }

/** Shared layout: tab rows on top, a grid of cards on the left and a details panel on the right. */
function shell(title: string, ctx: StoreCtx) {
  const preview = new Preview();
  const { body, card, close } = modal(title, () => { preview.dispose(); ctx.inv.onChange = prevChange; }, 'store');
  const coins = el('div', 'store-coins'); card.querySelector('.modal-head')!.insertBefore(coins, card.querySelector('.close'));
  const tabsRow = el('div', 'store-tabs'); card.querySelector('.modal-head h2')!.after(tabsRow);
  const prevChange = ctx.inv.onChange;
  const showCoins = () => { coins.innerHTML = `${coin(ctx.inv.coins)} &nbsp;${gem(ctx.inv.gems)}`; };
  ctx.inv.onChange = () => { prevChange?.(); showCoins(); };
  showCoins();
  body.innerHTML = `<div class="store-sub"></div><div class="store-main"><div class="store-left"><div class="store-extra"></div><div class="store-grid"></div></div><div class="store-detail"><div class="sd-view"><div class="sd-crate"></div></div><div class="sd-info"></div></div></div>`;
  const view = $('.sd-view', body); view.prepend(preview.canvas);
  const grid = $('.store-grid', body), info = $('.sd-info', body), detail = $('.store-detail', body), crateView = $('.sd-crate', body);
  let selected = ''; let lastTap = { key: '', t: 0 };
  // the details never push the Buy / Equip / Open buttons out of view or squash them: the 3D view gives up room
  // first (CSS), then the text shrinks until everything fits (the buttons keep their size)
  let fitQueued = false;
  const fitInfo = () => {
    fitQueued = false;
    if (!detail.isConnected) return;
    let k = 1; info.style.setProperty('--fs', '1');
    while (detail.scrollHeight > detail.clientHeight + 1 && k > 0.62) { k -= 0.06; info.style.setProperty('--fs', String(k)); }
  };
  const queueFit = () => { if (!fitQueued) { fitQueued = true; requestAnimationFrame(fitInfo); } };
  new MutationObserver(queueFit).observe(info, { childList: true, subtree: true, characterData: true });
  new ResizeObserver(queueFit).observe(detail);

  const tabs = (row: HTMLElement, names: string[], cur: string, on: (n: string) => void) => {
    row.innerHTML = '';
    for (const n of names) { const b = el('button', 'stab' + (n === cur ? ' on' : ''), n); b.onclick = () => { ctx.audio.play('click'); on(n); }; row.append(b); }
    // on a narrow screen the row scrolls: keep the open tab in view
    requestAnimationFrame(() => { const on = row.querySelector<HTMLElement>('.stab.on'); if (on && row.scrollWidth > row.clientWidth) row.scrollLeft = Math.max(0, on.offsetLeft - row.offsetLeft - (row.clientWidth - on.offsetWidth) / 2); });
  };
  /** A plain scrollable page in place of the cards and details (e.g. Team → Info). */
  const page = (html: string) => { body.classList.add('page-mode'); grid.innerHTML = `<div class="info-page">${html}</div>`; };
  // card pictures are only made once the card is scrolled near the screen (less work when a list is long)
  let lazy: IntersectionObserver | null = null;
  const fill = (cards: Card[], empty: string) => {
    body.classList.remove('page-mode');
    lazy?.disconnect(); lazy = null;
    grid.innerHTML = '';
    if (!cards.length) { grid.innerHTML = `<div class="store-empty">${empty}</div>`; detail.classList.add('blank'); info.innerHTML = ''; return; }
    detail.classList.remove('blank');
    if (!cards.some((c) => c.key === selected)) selected = cards[0].key;
    for (const c of cards) {
      const d = el('button', 'scard' + (c.wide ? ' wide' : '') + (c.hot ? ' hot' : '') + (c.key === selected ? ' on' : '') + (c.picked ? ' picked' : '') + (c.shiny ? ' shiny' : '') + (c.cls ? ' ' + c.cls : ''));
      if (c.rarity) d.style.setProperty('--rar', RARITY_COLOR[c.rarity]);
      d.innerHTML = (c.html ?? (typeof c.img === 'function' ? '<img alt="">' : `<img alt="" src="${c.img}">`)) + `<span class="sc-name">${esc(c.name)}</span><span class="sc-badge">${c.badge}</span>` + (c.count !== undefined ? `<span class="sc-count">${c.count}</span>` : '') + (c.shiny ? `<span class="sc-refl">+${SHINY_ARMOR} armor</span>` : '');
      if (!c.html && typeof c.img === 'function') {
        const pic = c.img, img = d.querySelector('img')!, show = () => { if (!img.src) img.src = pic(); };
        if (typeof IntersectionObserver === 'undefined') show();
        else {
          lazy ??= new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { lazy?.unobserve(e.target); (e.target as HTMLElement & { show?: () => void }).show?.(); } }), { rootMargin: '150px' });
          (img as HTMLImageElement & { show?: () => void }).show = show; lazy.observe(img);
        }
      }
      d.onclick = (e) => {
        // a card with dbl: one tap just shows it, a quick second tap on the same card does the action
        const now = performance.now(), twice = !!c.dbl && lastTap.key === c.key && now - lastTap.t < 400;
        lastTap = twice ? { key: '', t: 0 } : { key: c.key, t: now };
        if (twice) { c.dbl!(); return; }
        ctx.audio.play('click'); selected = c.key; grid.querySelectorAll('.scard').forEach((x) => x.classList.remove('on')); d.classList.add('on'); c.select(); c.tap?.();
        if (c.flip && (e.target as Element).closest('.ency-flip')) c.flip();
      };
      grid.append(d);
    }
    cards.find((c) => c.key === selected)!.select();
  };
  const detailHtml = (name: string, rarity: Rarity | undefined, status: string, extra = '') => {
    info.innerHTML = `<div class="sd-title"><h3>${esc(name)}</h3>${rarity ? rarTag(rarity) : ''}</div><div class="sd-status">${status}</div>${extra}<div class="sd-actions"></div>`;
    return $('.sd-actions', info);
  };
  const action = (row: HTMLElement, html: string, cls: string, fn: () => void, disabled = false, title = '') => {
    const b = el('button', 'hb sbtn ' + cls, html); b.disabled = disabled; if (title) b.title = title;
    b.onclick = () => { if (!b.disabled) { ctx.audio.play('click'); fn(); } }; row.append(b); return b;
  };
  /** Show a crate in the detail view instead of the 3D preview. */
  const showCrate = (c: Crate | null) => { view.classList.toggle('crate-mode', !!c); preview.paused = !!c; crateView.innerHTML = c ? crateHtml(c) : ''; };
  /** A big "?" instead of the 3D preview (something not discovered yet). */
  const showMystery = () => { view.classList.add('crate-mode'); preview.paused = true; crateView.innerHTML = '<div class="ency-q big">?</div>'; };
  return { body, close, preview, tabs, fill, page, detailHtml, action, showCrate, showMystery, top: tabsRow, sub: $('.store-sub', body), extra: $('.store-extra', body), setSel: (k: string) => { selected = k; } };
}

/** A Jello/Reflective win: a special line under the toast that stays 5 seconds (more rolls don't knock it off). */
let wowEl: HTMLElement | null = null, wowTimer = 0;
function specialText(html: string, v: AccVariant) {
  if (!wowEl) wowEl = el('div', 'roll-wow');
  wowEl.className = 'roll-wow ' + v; wowEl.innerHTML = html;
  document.getElementById('ui')!.append(wowEl);
  clearTimeout(wowTimer); wowTimer = window.setTimeout(() => wowEl?.remove(), 5000);
}
/** Spin roll: a strip of what you could get (nothing, Jello, Reflective) slides sideways under a pointer and stops on
 *  what you got. One CSS transform on one strip (no per-frame work, so it stays cool). Skip ends it right away. */
function spinRoll(ctx: StoreCtx, baseId: string, got: AccVariant | null, done: () => void) {
  const N = 44, L = 36, STEP = 104;
  const pics = { none: thumbs.accessory(baseId), jello: thumbs.accessory(variantId(baseId, 'jello')), shiny: thumbs.accessory(variantId(baseId, 'shiny')) };
  // what slides past is random every time (no pattern, and nothing placed next to where it stops on purpose)
  const kinds: (keyof typeof pics)[] = Array.from({ length: N }, () => { const x = Math.random(); return x < 0.1 ? 'shiny' : x < 0.28 ? 'jello' : 'none'; });
  kinds[L] = got ?? 'none';
  const label = { none: 'Nothing', jello: 'Jello', shiny: 'Reflective' };
  const ov = el('div', 'spin-roll');
  ov.innerHTML = `<div class="sr-box"><h3>Spin roll</h3><div class="sr-win"><div class="sr-strip">${kinds.map((k) => `<div class="sr-t ${k}"><img alt="" src="${pics[k]}"><b>${label[k]}</b></div>`).join('')}</div><i class="sr-ptr"></i></div>
    <p class="sr-res"></p><button class="hb pill-btn sr-skip">Skip</button></div>`;
  document.getElementById('ui')!.append(ov);
  const strip = $('.sr-strip', ov), win = $('.sr-win', ov), btn = $('.sr-skip', ov) as HTMLButtonElement;
  let ended = false, closed = false;
  const close = () => { if (closed) return; closed = true; ov.remove(); done(); };
  const land = () => {
    if (ended) return; ended = true;
    $('.sr-res', ov).innerHTML = got ? `<b class="v-${got}">${label[got]}!</b>` : 'Nothing this time';
    strip.children[L]?.classList.add('hit'); btn.textContent = 'OK';
    setTimeout(close, got ? 1600 : 900);
  };
  btn.onclick = () => { ctx.audio.play('click'); close(); };
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const x = win.clientWidth / 2 - (L * STEP + STEP / 2) + (Math.random() - 0.5) * 60;
    strip.style.transform = `translateX(${x}px)`;
  }));
  strip.addEventListener('transitionend', land, { once: true });
  setTimeout(land, 5200); // in case the transition never fires
}

/** "Very fast roll" / "Very quick open": hold the button down and it goes again every 0.1 seconds until you let go
 *  (or can't any more: `tick` returns false). The first press asks if you're sure, so it's never pressed by accident.
 *  `end` runs once you let go. */
/** the one item/crate you said yes for: asked again for any other one, or after you leave the screen */
let holdOk: string | null = null;
function holdRepeat(b: HTMLButtonElement, kind: string, what: string, tick: () => boolean, end: () => void) {
  if (holdOk !== kind) holdOk = null; // another item or crate: ask again
  b.onclick = null;
  let timer = 0, on = false;
  const stop = () => {
    if (!on) return; on = false; clearInterval(timer); b.classList.remove('held');
    window.removeEventListener('pointerup', stop); window.removeEventListener('pointercancel', stop); window.removeEventListener('blur', stop);
    end();
  };
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  b.onpointerdown = (e) => {
    e.preventDefault();
    if (b.disabled || on) return;
    if (holdOk !== kind) { // the first press: are you sure?
      const ask = el('div', 'hold-ask'); ask.innerHTML = `<div class="hold-box"><p>Are you sure you want to do this?</p><small>Hold the button down to ${what} every 0.1 seconds (it costs the same each time). Let go to stop.</small><div class="hold-row"><button class="hb pill-btn hold-no">No</button><button class="hb pill-btn hold-yes">Yes</button></div></div>`;
      document.getElementById('ui')!.append(ask);
      $('.hold-no', ask).onclick = () => ask.remove();
      $('.hold-yes', ask).onclick = () => { holdOk = kind; ask.remove(); };
      return;
    }
    on = true; b.classList.add('held');
    window.addEventListener('pointerup', stop); window.addEventListener('pointercancel', stop); window.addEventListener('blur', stop);
    if (!tick()) { stop(); return; }
    timer = window.setInterval(() => { if (!on) return; if (!tick()) stop(); }, 100);
  };
}

/** Big reveal overlay used by crates and the combiner. */
/** The line shown when you already have the most of a unit, so the new one wasn't added. */
const full = (u: UnitDef) => `You already have ${MAX_SAME} ${esc(u.name)} units, the most you can have, so this one wasn’t added to your bag.`;
function reveal(ctx: StoreCtx, u: UnitDef | null, crate: Crate | null, line: string, after: () => void, quick = false) {
  const ov = el('div', 'crate-open' + (crate ? '' : ' no-crate') + (quick ? ' quick' : ''));
  ov.innerHTML = `${crate ? `<div class="co-crate">${crateHtml(crate)}</div>` : '<div class="co-crate co-merge"><i></i><i></i><i></i><i></i></div>'}
    ${u ? `<div class="co-reward${u.shiny ? ' shiny' : ''}" style="--rar:${RARITY_COLOR[u.rarity]}"><div class="co-pic"><div class="co-rays"></div><img alt=""></div>
    <div class="co-info">${rarTag(u.rarity)}${u.shiny ? '<b class="co-shiny">✦ REFLECTIVE! ✦ +${SHINY_ARMOR} armor · can’t be crafted</b>' : ''}<h3>${esc(u.name)}</h3><div class="co-stats">${stats(u)}</div>${unitAttrs(u)}<p>${line}</p><button class="hb pill-btn">Awesome!</button></div></div>`
    : `<div class="co-reward co-nothing"><div class="co-info"><h3>Nothing</h3><p>${line}</p><button class="hb pill-btn">OK</button></div></div>`}`;
  document.getElementById('ui')!.append(ov);
  // make the unit's picture once the crate is on screen and shaking, so opening it doesn't freeze
  const img = u && $('.co-pic img', ov);
  if (u && img) requestAnimationFrame(() => requestAnimationFrame(() => {
    if (ov.isConnected) img.replaceWith(thumbs.skinCanvas(encodeSkin(u.make()), u.acc, 640));
  }));
  const show = () => { ov.classList.add('reveal'); ctx.audio.play(!u ? 'error' : u.shiny || u.rarity === 'legendary' || u.rarity === 'rare' ? 'join' : 'coin'); };
  if (quick) requestAnimationFrame(() => requestAnimationFrame(show)); // Quick open: no shaking, straight to what you got
  else {
    let shakes = 0;
    const rattle = setInterval(() => { ctx.audio.play('click'); if (++shakes > 6) clearInterval(rattle); }, 180);
    setTimeout(show, 1400);
  }
  $('button', ov).onclick = () => { ov.classList.add('bye'); setTimeout(() => ov.remove(), 250); after(); };
}

/** Secret boss rewards: a shiny reveal (bright yellow-white rays) with every prize won, over the victory screen. */
/** A boss prize's picture, name and kind (accessory and its slot, or emote). */
/** The unit kinds you've had (every kind with the admin panel's Reveal everything). */
const seenOf = (inv: { seen: string[] }) => (seeAll() ? [...UNIT_BY_ID.keys()] : inv.seen);
export function prizeCard(p: Prize) {
  const SLOT: Record<string, string> = { head: 'Head', face: 'Face', back: 'Back', handR: 'Right hand', handL: 'Left hand' };
  if (p.kind === 'acc') { const a = ACC_BY_ID.get(p.id)!; return { img: thumbs.accessory(p.id), name: a.name, kind: `Accessory · ${SLOT[a.slot] ?? a.slot}` }; }
  const e = UNIT_EMOTES[p.id], u = UNIT_BY_ID.get(e.unit)!;
  return { img: thumbs.skin(encodeSkin(u.make()), u.acc, 320), name: e.name, kind: 'Emote' };
}
export function prizeReveal(audio: Audio, prizes: Prize[], after: () => void = () => { /* */ }) {
  const card = prizeCard;
  const ov = el('div', 'prize-open');
  ov.innerHTML = `<div class="pz-flash"></div><h2>Secret Boss Reward!</h2>
    <div class="pz-list">${prizes.map(card).map((c, i) => `<div class="pz-item" style="--d:${0.35 + i * 0.25}s"><div class="pz-pic"><div class="pz-rays"></div><img alt="" src="${c.img}"></div><b>${esc(c.name)}</b><small>${c.kind}</small></div>`).join('')}</div>
    <p>${prizes.length > 1 ? 'They are' : 'It’s'} in your Bag${prizes.some((p) => p.kind === 'emote') ? ' (emotes: in the Emotes menu)' : ''}.</p><button class="hb pill-btn">Awesome!</button>`;
  document.body.append(ov);
  audio.play('prize');
  $('button', ov).onclick = () => { audio.play('click'); ov.classList.add('bye'); setTimeout(() => ov.remove(), 250); after(); };
}

/** how many different levels you've fought on (a fight that was won or lost) */
const DANGER_AT = 30;
function foughtLevels(inv: Inventory) {
  const ids = new Set<string>();
  for (const [id, h] of Object.entries(inv.ency.hard ?? {})) if (h.f > 0 || h.l > 0 || (h.w ?? 0) > 0 || (h.a?.f ?? 0) > 0) ids.add(id);
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith('sj.fought.')) ids.add(k.slice(10)); } } catch { /* fine */ }
  return ids.size;
}
// ======================= BAG =======================
/** a part of the Bag that isn't unlocked yet: what it takes, and how far along you are */
const locked = (what: string, have: number, need: number) => `<div class="stats-locked"><b>🔒 Locked</b><br>${what}<br><span class="lock-prog">${Math.min(have, need)} / ${need}</span></div>`;
/** Bag → Essentials → Tips */
const TIPS = `<h3 class="info-h">Tips</h3><div class="tip">The higher the level number/how far away a level is due to level numbering, the more chance of health/damage multiplied units, multiplied units are already supposed to be exponentially rarer the higher the multiplication in general.</div>`;
export function openBag(ctx: StoreCtx, startTab = 'Skins') {
  const inv = ctx.inv;
  const s = shell('BAG', ctx);
  let tab = startTab, teamTab = 'Team';
  const render = () => {
    const bossOk = bossKindsBeaten() >= BOSS_ITEMS_AT || seeAll(); // Boss items: only shown once you've beaten 5 different bosses
    if (!bossOk && tab === 'Boss items') tab = 'Skins';
    s.tabs(s.top, ['Skins', 'Accessories', ...(bossOk ? ['Boss items'] : []), 'Essentials'], tab, (t) => { tab = t; s.setSel(''); render(); });
    s.sub.innerHTML = ''; s.extra.innerHTML = ''; s.showCrate(null); s.preview.viewControls(false); s.preview.canvas.parentElement!.querySelector('.sd-off')?.remove();
    if (tab === 'Skins') skins(); else if (tab === 'Accessories') accs(); else if (tab === 'Boss items') { const n = bossKindsBeaten(); if (n >= BOSS_ITEMS_AT || seeAll()) bossItems(); else s.page(locked(`Beat ${BOSS_ITEMS_AT} different bosses to unlock Boss items.`, n, BOSS_ITEMS_AT)); }
    else { s.tabs(s.sub, ['Team', 'Craft', 'Info', 'Stats', 'Encyclopedia', 'Tips'], teamTab, (t) => { teamTab = t; picks = []; s.setSel(''); render(); }); teamTab === 'Team' ? team() : teamTab === 'Craft' ? combiner() : teamTab === 'Encyclopedia' ? ency() : teamTab === 'Tips' ? s.page(TIPS) : teamTab === 'Stats' ? (UNITS.every((u) => seenOf(inv).includes(u.id)) ? s.page(statsTable(UNITS, (u) => thumbs.skin(encodeSkin(u.make()), u.acc, 128, true))) : s.page('<div class="stats-locked">Unlock every unit atleast once before to view.</div>')) : info(); }
  };

  // Boss items: everything bosses can give (their gear and emotes, the odd bonus items, the Portal Aura); the ones
  // you haven't won yet are a "?"
  const bossItems = () => {
    const all = allBossItems(), have = (p: Prize) => (p.kind === 'acc' ? inv.acc.includes(p.id) : inv.emotes.includes(p.id));
    const hint = (p: Prize) => {
      if (p.id === 'portal_aura' || DARK_ITEMS.some((a) => a.id === p.id)) return seenOf(inv).includes('nemesis') ? 'Beat the Portal Nemesis, the secret boss far behind the portal.' : 'Beat a ??? boss.'; // its name and where it is: only once you've found it
      const t = prizeBoss(p.kind, p.id), u = t ? UNIT_BY_ID.get(t) : undefined;
      return u ? `Beat a ${seenOf(inv).includes(u.id) ? u.name : '???'} boss on the map.` : 'A bonus item from beating a very hard boss level.';
    };
    s.extra.innerHTML = `<div class="ro-head">Boss items <span>${all.filter(have).length}/${all.length} found</span></div>`;
    // the ones you've found come first
    s.fill([...all.filter(have), ...all.filter((p) => !have(p))].map((p) => {
      const got = have(p), c = prizeCard(p);
      return got || seeAll() // Reveal everything: items you haven't found show too (still marked Not found)
        ? { key: 'b:' + p.id, img: c.img, name: c.name, badge: !got ? 'Not found' : p.kind === 'emote' ? 'Emote' : 'Owned', select: () => {
            if (p.kind === 'acc') s.preview.showSkin(inv.current.data, [...inv.accIds().filter((x) => ACC_BY_ID.get(x)!.slot !== ACC_BY_ID.get(p.id)!.slot), p.id]); else s.showMystery();
            s.detailHtml(c.name, undefined, c.kind, p.kind === 'acc' ? accOrigin(p.id) + valueLine(accValue(p.id)) : '');
          } }
        : { key: 'b:' + p.id, html: '<div class="ency-3d"><div class="ency-q">?</div></div>', name: '???', badge: 'Not found', select: () => { s.showMystery(); s.detailHtml('???', undefined, 'Not found yet', `<p class="ency-note">${hint(p)}</p>`); } };
    }), '');
  };

  // what the symbols on units mean
  // an attribute or ability none of your units have ever had stays a mystery: a black ? square, ??? and no text
  let knownT = new Set<string>();
  const infoRows = (rows: [string, string, string][]) => rows.map(([icon, label, text]) => knownT.has(icon)
    ? `<div class="info-row"><span class="info-ic ic-${icon}">${ICONS[icon as keyof typeof ICONS]}</span><div><b>${label}</b><p>${text}</p></div></div>`
    : `<div class="info-row unknown"><span class="info-ic info-q">?</span><div><b>???</b><p></p></div></div>`).join('');
  const info = () => (knownT = knownTraits(inv.seen), s.page(`<h3 class="info-h">Unit Attributes</h3>` + infoRows([
    ['heart', 'Health', 'Health value of unit.'],
    ['sword', 'Damage', 'Damage value of unit.'],
    ['miss', 'Miss', 'Percentage chance of attacks missing which causes 0 damage.'],
    ['critical', 'Critical', 'Percentage chance of a critical attack which does 35-100% more damage than their original damage value.'],
    ['lethality', 'Lethality', 'Percentage chance of damage value staying the same without a random 1-70% damage value reduction in attacks.'],
    ['armor', 'Armor', 'Percentage of damage reduced.'],
    ['blocking', 'Blocking', 'Percentage chance that half of incoming damage doesn\'t reduce your health.'],
    ['dodging', 'Dodging', 'Like Miss but in reverse: percentage chance that attacks on this unit miss. It adds to the attacker\'s own miss chance.'],
  ]) + `<h3 class="info-h">Unit Abilities</h3>` + infoRows([
    ['lifesteal', 'Lifesteal', 'Attacks heal all of the damage dealt. Bosses don’t have it.'],
    ['rally', 'Rally', 'Increases every team units damage by 25% until the rallying unit dies they stop rallying. Doesn\'t stack: more rallying units still give 25%.'],
    ['weaken', 'Weaken', 'Reduces an attacked units damage by 1-50% (random) and its armor by 5% until the end of its next turn. Doesn\'t stack: a stronger weaken replaces a weaker one.'],
    ['splash', 'Splash', 'Attacks also hit the units around the attacked unit for half damage. Each splash hit can still miss, be blocked or soaked by armor. Only the attacked unit is weakened.'],
    ['ultrapiercing', 'Armor Piercing', 'Reduces armor effectiveness by 70% and increases own damage by 70% if the attacked unit has 0-50% armor. Doesn\'t stack with Piercing. (Goblins also hit twice if the attacked unit has 0-15% armor and three times if it has 16-50% armor.)'],
    ['piercing', 'Piercing', 'Reduces armor effectiveness by 50% and increases own damage by 50% if the attacked unit has 0-15% armor.'],
    ['blessed', 'Blessed', 'Immune to Lifesteal, Weaken, Piercing and Armor Piercing abilities. Bosses deal 15% less damage to it. The Angel\'s holy shots also go through the attacked unit and hit the unit behind it (or diagonally behind it).'],
    ['spiritual', 'Spiritual', 'Weaken and Splash don\'t work against this unit, and Knights and Crossbowmen only do half damage to it. Bosses do 20% less damage to it.'],
    ['brokenbone', 'Broken Bone', 'Each of the 7 bones a hit throws out has a 0.20% chance to be a black bone. The first unit it touches after 0.4 seconds, on either team (even its own teammates), takes 1000 damage, then the bone is gone.'],
    ['doubleweaken', 'Double Weaken', 'A much stronger Weaken: reduces an attacked units damage by 40-60% (random) and its armor by 5% until the end of its next turn. Doesn\'t stack: a stronger weaken replaces a weaker one.'],
    ['flurry', 'Flurry', 'Every attack is 4 quick hits in a row, each with its own miss, critical, block and armor rolls.'],
    ['lastdefense', 'Last Defense', 'Enemies defending a special place (inside a barn, tent, church or castle, in a crop field, on a bridge, in the river, at sea, on a sea rock or a ship) get +25% dodge for their whole team. Doesn\'t stack.'],
    ['forage', 'Forage', 'Before it attacks, if it has lost any health, it always runs off to find a mushroom or some wood first and heals back to full health. With full health it just attacks.'],
    ['revival', 'Revival', 'Comes back from the dead with full health on the 3rd new round after being knocked out (a round is your turn plus the enemy turn; up to 3 times a battle), a little more light blue and glowing each time. Each revival gives it +20% Dodging (it stacks).'],
    ['mysticshell', 'Poisonous Mystic Shell', '0.001% chance to throw its poisonous mystic shell instead of attacking: it always hits and does 1-100 damage at random, through armor and blocking. A boss Shell Warrior throws it far more often (4% per x of its boost, up to 35%). The shell stays on the ground.'],
  ])));

  const skins = () => s.fill(inv.skins.map((k) => ({
    key: k.uid, img: () => thumbs.skin(k.data), name: k.name,
    badge: k.price ? `${ICONS.tag} ${k.price}` : inv.equipped === k.uid ? 'Equipped' : 'Owned',
    select: () => skinDetail(k.uid),
  })), 'No skins');

  const skinDetail = (uid: string, selling = false, confirmDelete = false) => {
    const k = inv.find(uid); if (!k) return render();
    s.preview.showSkin(k.data, inv.equipped === uid ? inv.accIds() : []);
    const status = k.price ? `On sale for ${coin(k.price)} · ${ICONS.heart}<b>${k.likes?.length ?? 0}</b>` : inv.equipped === uid ? 'Equipped' : 'Owned';
    const row = s.detailHtml(k.name, undefined, status, valueLine(skinValue(k)) + rarityLine(skinRarity(k)));
    if (selling) {
      const box = el('div', 'sell-box', `<label>Price <input id="sell-price" type="number" inputmode="numeric" min="${MIN_PRICE}" max="${MAX_PRICE}" value="100"></label><div class="sell-net"></div>`);
      row.before(box);
      const inp = $<HTMLInputElement>('input', box), net = $('.sell-net', box);
      const upd = () => { const p = Math.round(Math.min(MAX_PRICE, Math.max(MIN_PRICE, Number(inp.value) || 0))); net.innerHTML = `You get ${coin(Math.floor(p * (1 - SELL_FEE)))} after the ${Math.round(SELL_FEE * 100)}% fee`; };
      inp.oninput = upd; upd();
      s.action(row, 'Put on sale', 'go', () => { if (inv.list(uid, Number(inp.value))) { ctx.publishMarket(); ctx.toast(ctx.online() ? 'Your skin is on sale in the Shop!' : 'On sale! Players in your server will see it.'); } skins(); });
      s.action(row, 'Cancel', 'ghost', () => skinDetail(uid));
      return;
    }
    if (k.price) { s.action(row, 'Stop selling', 'ghost', () => { inv.unlist(uid); ctx.publishMarket(); skins(); }); return; }
    if (inv.equipped !== uid) s.action(row, 'Equip', 'go', () => { inv.equip(uid); ctx.applyLook(); ctx.audio.play('pop'); skins(); });
    s.action(row, ICONS.pencil, 'icon', () => { s.close(); ctx.editSkin(uid); }, false, 'Edit in the Editor');
    s.action(row, ICONS.tag, 'icon', () => skinDetail(uid, true), !inv.canList(uid), inv.canList(uid) ? 'Sell' : 'You can’t sell your equipped skin or your last skin');
    s.action(row, confirmDelete ? 'Delete?' : ICONS.trash, 'icon danger' + (confirmDelete ? ' wide' : ''), () => {
      if (!confirmDelete) return skinDetail(uid, false, true);
      if (inv.deleteSkin(uid)) { ctx.applyLook(); ctx.audio.play('close'); ctx.toast('Skin deleted'); s.setSel(''); skins(); }
    }, !inv.canDelete(uid), inv.canDelete(uid) ? 'Delete' : 'You can’t delete your last skin');
  };

  /** Where an accessory came from: the boss and level that gave it (and that level's info), or the Shop and what it
   *  cost. Accessories won or bought before this was kept are worked out from your boss wins, or the Shop. */
  const accOrigin = (id: string) => {
    const a = ACC_BY_ID.get(id)!, from = inv.accFrom[id];
    const when = from?.at ? ` on ${new Date(from.at).toLocaleDateString()}` : '';
    if (id === 'portal_aura' || (DARK_ITEMS.some((a) => a.id === id) && !inv.accFrom[id]?.lv)) return `<div class="acc-from"><b>Dropped by the Portal Nemesis${when}</b><span>For beating the Hidden Tumor, the secret boss level far behind the portal</span></div>`;
    if (from?.roll) return `<div class="acc-from"><b>Rolled in the Shop${when}</b><span>Lucky roll! It took <b>${from.roll}</b> tr${from.roll === 1 ? 'y' : 'ies'} (${coin(from.spent ?? from.roll * 100)})</span></div>`;
    let lvId = from?.lv;
    if (!lvId && from?.price === undefined) {
      // a boss level you beat that gives it; else one you beat with that boss (the map's levels were renumbered); else the level that gives it now
      const gives = (l: Level) => bossPrizes(l).some((p) => p.kind === 'acc' && p.id === id), type = prizeBoss('acc', id);
      lvId = (LEVELS.find((l) => inv.bossPrizes.includes(l.id) && gives(l))
        ?? (type ? LEVELS.find((l) => inv.bossPrizes.includes(l.id) && l.bosses && bossUnit(l) === type) : undefined)
        ?? LEVELS.find(gives))?.id;
    }
    const l = lvId ? LEVELS.find((x) => x.id === lvId) : undefined;
    if (l) {
      const b = l.enemies.filter((e) => e[2] > 1), u = UNIT_BY_ID.get(b[0]?.[0] ?? '');
      const extra = !bossPrizes(l).some((p) => p.id === id); // the extra accessory very hard boss levels give
      return `<div class="acc-from"><b>Won from a boss${when}</b>
        <span>Boss: <b>${u ? esc(u.name) : '?'}</b>${b.length > 1 ? ` ×${b.length}` : ''} (x${b[0]?.[2] ?? 1} health and damage)</span>
        <span>Level <b>${l.id}</b> · ${esc(l.name)}</span>
        <span>Difficulty: <b>${l.difficulty}</b> · Estimated Level <b>${l.est}</b> · ${l.enemies.length} enemies</span>
        <span>Boss's estimated level: <b>${u ? teamPower([[u.id, b[0][1], b[0][2]]]) : '?'}</b></span>
        ${extra ? '<span>The bonus accessory for beating a very hard boss level</span>' : ''}</div>`;
    }
    if (from?.price !== undefined) return `<div class="acc-from"><b>Bought in the Shop${when}</b><span>Price paid: ${coin(from.price)}</span></div>`;
    if (!a.unitOnly) return `<div class="acc-from"><b>From the Shop</b><span>Shop price: ${coin(a.price)}</span></div>`;
    return '';
  };
  const accs = () => {
    // Reflective copies of one accessory all look the same, so they stack into one card (×count), like unit cards
    const groups = new Map<string, string[]>();
    for (const id of inv.acc.filter((x) => ACC_BY_ID.has(x)).sort((x, y) => ACC_BY_ID.get(x)!.price - ACC_BY_ID.get(y)!.price)) {
      const a = ACC_BY_ID.get(id)!, k = a.variant === 'shiny' ? 'shiny:' + a.base : id;
      groups.set(k, [...(groups.get(k) ?? []), id]);
    }
    offAll();
    s.fill([...groups].map(([key, ids]) => {
      const worn = ids.find((x) => inv.accOn[ACC_BY_ID.get(x)!.slot] === x), id = worn ?? ids[0], a = ACC_BY_ID.get(id)!, n = ids.length;
      return { key, img: () => thumbs.accessory(id), name: n > 1 ? `${a.name} ×${n}` : a.name, badge: worn ? 'Equipped' : n > 1 ? `Owned ×${n}` : 'Owned', select: () => {
        const on = !!worn;
        s.preview.showSkin(inv.current.data, [...inv.accIds().filter((x) => ACC_BY_ID.get(x)!.slot !== a.slot), id]);
        const row = s.detailHtml(a.name, undefined, `${on ? 'Equipped' : 'Owned'}${n > 1 ? ` · you have ${n} (up to ${VARIANT_MAX})` : ''} · ${({ head: 'Head', face: 'Face', back: 'Back', handR: 'Right hand', handL: 'Left hand' } as Record<string, string>)[a.slot] ?? a.slot} slot`, valueLine(accValue(id)) + rarityLine(accRarity(id)) + accOrigin(id));
        s.action(row, on ? 'Take off' : 'Equip', on ? 'ghost' : 'go', () => { inv.toggleAcc(id); ctx.applyLook(); ctx.audio.play('pop'); accs(); });
      } };
    }), 'No accessories yet.<br>Buy some in the Shop!');
  };
  /** a "Take off all" button on the spinning character (Bag → Accessories), while anything is worn */
  const offAll = () => {
    const view = s.preview.canvas.parentElement!; view.querySelector('.sd-off')?.remove();
    if (tab !== 'Accessories' || !inv.accIds().length) return;
    const b = document.createElement('button'); b.className = 'sd-off'; b.textContent = 'Take off all';
    b.onclick = () => { inv.takeOffAll(); ctx.applyLook(); ctx.audio.play('pop'); s.preview.showSkin(inv.current.data, []); accs(); };
    view.append(b);
  };

  const unitCard = (uid: string, u: UnitDef, extra: Partial<Card> = {}): Card => ({
    key: uid, img: () => unitImg(u), name: u.name, rarity: u.rarity, badge: stats(u), shiny: u.shiny, ...extra,
    select: () => {
      s.preview.showSkin(encodeSkin(u.make()), u.acc);
      const e = unitEditOn() ? withEdits(u) : u;
      const row = s.detailHtml(u.name, u.rarity, `<span class="stats-line">${stats(e)}</span>${unitAttrs(u)}`, valueLine(unitValue(u)));
      if (!unitEditOn()) return;
      // admin: give this kind of unit any health and damage (used in your battles while the option is on)
      row.insertAdjacentHTML('beforebegin', `<div class="ue-box"><b>Your ${esc(u.name)} units</b><label>Health<input class="ue-hp" type="number" inputmode="numeric" min="1" value="${e.hp}"></label><label>Damage<input class="ue-atk" type="number" inputmode="numeric" min="0" value="${e.atk}"></label><small>Normal: ${u.hp} health, ${u.atk} damage</small></div>`);
      const box = row.previousElementSibling as HTMLElement, hp = $('.ue-hp', box) as HTMLInputElement, atk = $('.ue-atk', box) as HTMLInputElement;
      s.action(row, 'Save stats', 'go', () => {
        const h = Math.max(1, Math.round(Number(hp.value) || u.hp)), a = Math.max(0, Math.round(Number(atk.value) || 0));
        setEdit(u, { hp: h === u.hp ? undefined : h, atk: a === u.atk ? undefined : a }); ctx.toast(`${u.name}: ${h} health, ${a} damage`); render();
      });
      s.action(row, 'Normal', 'ghost', () => { setEdit(u, undefined); ctx.toast(`${u.name}: back to normal`); render(); });
    },
  });
  // your units, rarest first, with the same kind of unit side by side
  const RANK = { legendary: 0, rare: 1, uncommon: 2, common: 3 } as const;
  const sortedUnits = () => inv.units.map((o, i) => ({ o, u: defOf(o)!, i }))
    .sort((a, b) => RANK[a.u.rarity] - RANK[b.u.rarity] || UNITS.indexOf(UNIT_BY_ID.get(a.o.type)!) - UNITS.indexOf(UNIT_BY_ID.get(b.o.type)!) || Number(!!a.u.shiny) - Number(!!b.u.shiny) || a.i - b.i);
  /** One card per kind of unit, with how many of it are free (the ones `skip` leaves out don't count; a kind
   *  with none free has no card). Tapping the card uses the first free one. */
  const groupedUnits = (skip: (uid: string) => boolean) => {
    const groups: { u: UnitDef; uids: string[] }[] = [];
    for (const { o, u } of sortedUnits()) {
      if (skip(o.uid)) continue;
      const g = groups.find((x) => x.u === u); if (g) g.uids.push(o.uid); else groups.push({ u, uids: [o.uid] });
    }
    return groups;
  };
  const groupKey = (u: UnitDef) => 'type:' + u.id + (u.shiny ? ':shiny' : '');
  // ---- team: 6 slots on top, your whole collection below ----
  // tap a unit to see it and put it in the team; tap a team slot to take it out
  const toggle = (uid: string) => {
    const grid = $('.store-grid', s.body), top = grid.scrollTop;
    if (inv.inTeam(uid)) {
      inv.removeFromTeam(uid); ctx.audio.play('close');
    } else {
      if (inv.team.length >= TEAM_SIZE) { ctx.toast('Your team is full'); return; }
      if (inv.addToTeam(uid)) ctx.audio.play('pop');
    }
    const o = inv.units.find((x) => x.uid === uid); if (o) s.setSel(groupKey(defOf(o)!));
    team(); grid.scrollTop = top;
  };
  const team = () => {
    s.extra.innerHTML = `<div class="combiner team-bar"><div class="cb-slots"></div><div class="cb-side"><div class="cb-text"></div></div><button class="hb team-star" title="Saved teams">${ICONS.star}</button></div>`;
    $('.team-star', s.extra).onclick = () => { ctx.audio.play('open'); savedTeams(); };
    const slots = $('.cb-slots', s.extra);
    for (let i = 0; i < TEAM_SIZE; i++) {
      const o = inv.units.find((u) => u.uid === inv.team[i]); const d = o && defOf(o);
      const slot = el('button', 'cb-slot' + (d ? ' full' : '') + (d?.shiny ? ' shiny' : ''), d ? `<img alt="" src="${unitImg(d)}">` : '+');
      if (d) { slot.style.setProperty('--rar', RARITY_COLOR[d.rarity]); slot.title = d.name; slot.onclick = () => toggle(o!.uid); } // tap a team slot to take it out
      slots.append(slot);
    }
    $('.cb-text', s.extra).innerHTML = `Team ${inv.team.length}/${TEAM_SIZE}<br><small>Tap a unit to add it. Tap it in the team to take it out.</small>`;
    // one card per kind of unit: the number is how many of it aren't in the team yet
    s.fill(groupedUnits((uid) => inv.inTeam(uid)).map(({ u, uids }) =>
      unitCard(groupKey(u), u, { count: uids.length, tap: () => toggle(uids[0]) }),
    ), inv.units.length ? 'All your units are in your team.' : 'No team units.<br>Open crates in the Shop to get some!');
  };

  // ---- encyclopedia: enemies met (heads, kills, wins) and the 15 strongest single enemies met ----
  let encyTab = 'Enemies';
  const encyView: EncyView = {
    show3d: (u, size) => { s.showCrate(null); s.preview.showSkin(encodeSkin(u.make()), u.acc, size); s.preview.viewControls(true); },
    mystery: () => s.showMystery(),
    detail: (name, rarity, status, extra = '') => { s.detailHtml(name, rarity, status, extra); },
  };
  const ency = () => {
    const row = el('div', 'store-sub ency-tabs'); s.extra.append(row);
    // Beyond the Portal (the secret levels' strongest enemies): only once you've played a secret level
    let beyond = seeAll() || (inv.ency.beyond?.length ?? 0) > 0; try { beyond ||= localStorage.getItem(PLAYED_SECRET) === '1'; } catch { /* fine */ }
    if (!beyond && encyTab === 'Beyond the Portal') encyTab = 'Enemies';
    // All Purple levels (every enemy met in a purple or dark purple level): only once you've played one
    inv.splitPurple(isPurpleLv);
    let purple = seeAll() || (inv.ency.purple?.length ?? 0) > 0; try { purple ||= localStorage.getItem(PLAYED_PURPLE) === '1'; } catch { /* fine */ }
    if (!purple && encyTab === 'All Purple levels') encyTab = 'Enemies';
    // Dangerous levels: only once you've fought on at least 30 different levels
    const danger = seeAll() || foughtLevels(inv) >= DANGER_AT;
    if (!danger && encyTab === 'Dangerous levels') encyTab = 'Enemies';
    s.tabs(row, ['Enemies', 'Top 50', ...(purple ? ['All Purple levels'] : []), ...(beyond ? ['Beyond the Portal'] : []), ...(danger ? ['Dangerous levels'] : [])], encyTab, (t) => { encyTab = t; s.setSel(''); render(); });
    if (encyTab === 'Dangerous levels') { s.page(hardestPage(inv)); return; }
    if (encyTab === 'Enemies') {
      const n = enemiesFound(inv); // unlocked once you've found every enemy kind
      if (n >= ENEMY_KINDS.length || seeAll()) s.fill(enemyCards(inv, encyView), ''); else s.page(locked('Find every enemy unit in the game at least once to unlock Enemies.', n, ENEMY_KINDS.length));
      return;
    }
    if (encyTab === 'Beyond the Portal') { s.fill(topCards(inv, encyView, 'beyond'), ''); liveTop($('.store-grid', s.body), inv); return; }
    if (encyTab === 'All Purple levels') {
      if (!(inv.ency.purple?.length)) { s.page('<div class="stats-locked">Meet enemies in a purple level to see them here.</div>'); return; }
      s.fill(topCards(inv, encyView, 'purple'), ''); liveTop($('.store-grid', s.body), inv); return;
    }
    if ((inv.ency.seeded ?? 0) >= SEED_V) {
      if (inv.ency.top.length >= TOP_N) inv.ency.full = true;
      if (inv.ency.full || seeAll()) { s.fill(topCards(inv, encyView), ''); liveTop($('.store-grid', s.body), inv); } // unlocked once its 50 spots were full
      else s.page(locked(`Fill all ${TOP_N} spots by meeting enemies in levels to unlock Top 50.`, inv.ency.top.length, TOP_N));
      return;
    }
    s.page('<div class="stats-locked">Looking through the levels you beat…</div>');
    seedTop(inv).then(() => { if (tab === 'Essentials' && teamTab === 'Encyclopedia' && encyTab === 'Top 50' && s.body.isConnected) render(); });
  };

  // ---- saved teams: up to 10 team layouts to switch between ----
  const savedTeams = () => {
    const { body: b } = modal('SAVED TEAMS', undefined, 'small');
    const pics = (ids: string[]) => ids.map((id) => { const o = inv.units.find((u) => u.uid === id), d = o && defOf(o); return d ? `<img alt="" src="${unitImg(d)}" style="--rar:${RARITY_COLOR[d.rarity]}" title="${esc(d.name)}">` : '<i class="svt-gone" title="You no longer have this unit">?</i>'; }).join('');
    const draw = () => {
      b.innerHTML = `<p class="muted svt-help">Save your current team in a slot, then tap Use to switch back to it any time. Up to ${SAVED_TEAMS} teams.</p><div class="svt-list"></div>`;
      const list = $('.svt-list', b);
      for (let i = 0; i < SAVED_TEAMS; i++) {
        const t = inv.savedTeams[i];
        const row = el('div', 'svt-row' + (t ? '' : ' empty'));
        row.innerHTML = `<div class="svt-head"><b>${t ? esc(t.name) : `Slot ${i + 1}`}</b><span class="svt-pics">${t ? (t.team.length ? pics(t.team) : '<small>Empty team</small>') : '<small>Empty</small>'}</span></div><div class="svt-btns"></div>`;
        const btns = $('.svt-btns', row);
        const btn = (label: string, cls: string, fn: () => void, disabled = false) => { const x = el('button', 'hb sbtn ' + cls, label); x.disabled = disabled; x.onclick = () => { if (!x.disabled) fn(); }; btns.append(x); };
        if (t) {
          btn('Use', 'go', () => { const missing = inv.loadTeam(i); ctx.audio.play('pop'); ctx.toast(missing ? `${t.name} loaded (${missing} unit${missing > 1 ? 's' : ''} you no longer have left out)` : `${t.name} loaded`); draw(); team(); });
          btn('Save here', '', () => { inv.saveTeam(i); ctx.audio.play('coin'); ctx.toast(`Saved to ${t.name}`); draw(); }, !inv.team.length);
          btn('Rename', 'ghost', () => { const n = prompt('Team name', t.name); if (n && n.trim()) { inv.saveTeam(i, n.trim()); inv.savedTeams[i]!.team = t.team; inv.save(); draw(); } });
          btn('Delete', 'danger', () => { if (confirm(`Delete ${t.name}?`)) { inv.deleteTeam(i); ctx.audio.play('close'); draw(); } });
        } else btn('Save current team', 'go', () => { inv.saveTeam(i); ctx.audio.play('coin'); ctx.toast(`Saved as Team ${i + 1}`); draw(); }, !inv.team.length);
        list.append(row);
      }
    };
    draw();
  };

  // ---- combiner: 4 units of one rarity -> 1 random unit of the next rarity ----
  let picks: string[] = [];
  const combiner = () => {
    const pickedDefs = picks.map((uid) => UNIT_BY_ID.get(inv.units.find((u) => u.uid === uid)!.type)!);
    const rar = pickedDefs[0]?.rarity;
    const next = rar ? nextRarity(rar) : null;
    s.extra.innerHTML = `<div class="combiner"><div class="cb-slots"></div><div class="cb-side"><div class="cb-text"></div><button class="hb sbtn go cb-go">Craft</button></div></div>`;
    const slots = $('.cb-slots', s.extra);
    for (let i = 0; i < 4; i++) {
      const d = pickedDefs[i];
      const slot = el('button', 'cb-slot' + (d ? ' full' : ''), d ? `<img alt="" src="${unitImg(d)}">` : '+');
      if (d) { slot.style.setProperty('--rar', RARITY_COLOR[d.rarity]); slot.onclick = () => { picks.splice(i, 1); ctx.audio.play('click'); combiner(); }; }
      slots.append(slot);
    }
    const text = $('.cb-text', s.extra), go = $<HTMLButtonElement>('.cb-go', s.extra);
    text.innerHTML = !rar ? 'Pick 4 units of the same rarity to craft a unit one rarity higher.' : !next ? 'Legendary units can’t be crafted.'
      : picks.length < 4 ? `${picks.length}/4 ${RAR_LABEL[rar]} picked` : `Craft a random ${rarTag(next)} unit`;
    go.disabled = picks.length < 4 || !next;
    go.onclick = () => {
      if (go.disabled || !rar) return;
      const u = rollCombine(rar); if (!u) return;
      inv.removeUnits(picks); const got = inv.addUnit(u.id); picks = [];
      reveal(ctx, u, null, got ? 'Crafted! Find it in Bag → Essentials.' : full(u), () => combiner());
    };
    // one card per kind of unit: the number is how many of it you can still pick (units in your team and your
    // starting Peasant and Archer can't be used)
    s.fill(groupedUnits((uid) => picks.includes(uid) || inv.inTeam(uid) || inv.isStarter(uid)).map(({ u, uids }) => {
      const card = unitCard(groupKey(u), u, { count: uids.length });
      card.tap = () => {
        if (u.shiny) { ctx.toast('Reflective units can’t be used to craft'); return; }
        if (rar && u.rarity !== rar) { ctx.toast(`Pick ${RAR_LABEL[rar]} units only`); return; }
        if (picks.length >= 4) { ctx.toast('All 4 slots are full'); return; }
        picks.push(uids[0]); s.setSel(groupKey(u)); combiner();
      };
      return card;
    }), inv.units.length ? 'Every unit you have is in your team, picked, or one of your starting units.' : 'No team units yet.');
  };
  render();
}

// ======================= SHOP =======================
export function openShop(ctx: StoreCtx, startTab = 'Skins') {
  holdOk = null; // a new visit to the Shop: Very fast roll / Very quick open ask again
  const inv = ctx.inv;
  const s = shell('SHOP', ctx);
  let tab = startTab, skinTab = 'Presets';
  const render = () => {
    s.tabs(s.top, ['Skins', 'Accessories', 'Crates'], tab, (t) => { tab = t; s.setSel(''); render(); });
    s.sub.innerHTML = ''; s.extra.innerHTML = ''; s.showCrate(null);
    if (tab === 'Skins') { s.tabs(s.sub, ['Presets', 'Public'], skinTab, (t) => { skinTab = t; s.setSel(''); render(); }); skinTab === 'Presets' ? presets() : publicSkins(); }
    else if (tab === 'Accessories') accs(); else crates();
  };

  const presets = () => s.fill([...PRESET_SKINS, ...SPECIAL_SKINS].map((p) => {
    const data = encodeSkin(p.make()); const price = p.price ?? 0;
    return { key: p.id, img: () => thumbs.skin(data), name: p.name, badge: inv.ownsCatalog(p.id) ? 'Owned' : coin(price), select: () => {
      s.preview.showSkin(data);
      const owned = inv.ownsCatalog(p.id);
      const row = s.detailHtml(p.name, undefined, owned ? 'Owned' : coin(price), valueLine(price) + rarityLine(skinRarity({ from: p.id })));
      s.action(row, owned ? 'Owned' : `Buy ${coin(price)}`, 'go', () => {
        if (inv.spend(price)) { inv.addSkin(p.name, data, p.id); ctx.audio.play('coin'); ctx.toast(`${p.name} added to your Bag`); presets(); } else { ctx.audio.play('error'); ctx.toast('Not enough coins'); }
      }, owned || inv.coins < price, inv.coins < price ? 'Not enough coins' : '');
    } };
  }), '');

  const publicSkins = () => {
    const all: { seller: Seller; l: Listing; mine: boolean }[] = [];
    for (const seller of ctx.sellers()) for (const l of seller.items) all.push({ seller, l, mine: false });
    const meSeller: Seller = { id: '', pid: inv.playerId, name: 'You', items: inv.listings() };
    for (const l of meSeller.items) all.push({ seller: meSeller, l, mine: true });
    all.sort((a, b) => b.l.likes - a.l.likes || a.l.price - b.l.price);
    const top = all[0]?.l.likes ?? 0;
    s.fill(all.map(({ seller, l, mine }) => ({
      key: seller.pid + l.lid, img: () => thumbs.skin(l.skin), name: l.name, hot: top > 0 && l.likes === top,
      badge: `${coin(l.price)} <i class="likes">${ICONS.heart}${l.likes}</i>`,
      select: () => {
        s.preview.showSkin(l.skin);
        const row = s.detailHtml(l.name, undefined, `${mine ? 'Your listing' : 'Sold by ' + esc(seller.name)} · ${coin(l.price)} · ${ICONS.heart}<b>${l.likes}</b>`, valueLine(150 + 25 * l.likes));
        if (mine) { s.action(row, 'Manage in Bag', 'ghost', () => { s.close(); openBag(ctx); }); return; }
        s.action(row, `Buy ${coin(l.price)}`, 'go', () => ctx.buy(seller, l), inv.coins < l.price, inv.coins < l.price ? 'Not enough coins' : '');
        const on = ctx.liked(seller, l);
        s.action(row, `${ICONS.heart}${on ? ' Liked' : ' Like'}`, 'like' + (on ? ' on' : ''), () => { ctx.like(seller, l, !on); setTimeout(publicSkins, 400); });
      },
    })), ctx.online() ? 'Nobody in your server is selling skins right now.<br>Put one of yours on sale from your Bag!' : 'Public skins come from players in your server.<br>You’re offline right now. Open Settings to join a server.');
  };

  const accs = () => s.fill(ACCESSORIES.filter((a) => !a.unitOnly).sort((a, b) => a.price - b.price).map((a) => ({
    key: a.id, img: () => thumbs.accessory(a.id), name: a.name, badge: inv.acc.includes(a.id) ? 'Owned' : coin(a.price),
    select: () => {
      s.preview.showSkin(inv.current.data, [...inv.accIds().filter((x) => ACC_BY_ID.get(x)!.slot !== a.slot), a.id]);
      const owned = inv.acc.includes(a.id);
      const row = s.detailHtml(a.name, undefined, owned ? 'Owned' : `${coin(a.price)} · ${a.slot} slot`, valueLine(accValue(a.id)) + rarityLine(accRarity(a.id)));
      s.action(row, owned ? 'Owned' : `Buy ${coin(a.price)}`, 'go', () => {
        if (inv.buyAcc(a.id, a.price)) { ctx.audio.play('coin'); ctx.toast(`${a.name} added to your Bag`); accs(); } else { ctx.audio.play('error'); ctx.toast('Not enough coins'); }
      }, owned || inv.coins < a.price);
      // try your luck for its Jello or Reflective versions (separate items, up to 10 of each): Fast roll, or Spin roll
      // (a slider that runs through what you could get). Both cost the same: 250 coins plus a bit for pricier items.
      const cost = rollCost(a.price), V: AccVariant[] = ['jello', 'shiny'];
      const count = (v: AccVariant) => Array.from({ length: VARIANT_MAX }, (_, i) => variantId(a.id, v, i + 1)).filter((id) => inv.acc.includes(id)).length;
      const nextId = (v: AccVariant) => Array.from({ length: VARIANT_MAX }, (_, i) => variantId(a.id, v, i + 1)).find((id) => !inv.acc.includes(id));
      const left = () => V.filter((v) => count(v) < VARIANT_MAX);
      row.insertAdjacentHTML('beforebegin', `<p class="var-odds">Roll for a <b class="v-jello">Jello</b> (${VARIANT_CHANCE.jello * 100}%) or <b class="v-shiny">Reflective</b> (${VARIANT_CHANCE.shiny * 100}%) ${esc(a.name)} · you have <b class="v-jello">${count('jello')}/${VARIANT_MAX}</b> Jello, <b class="v-shiny">${count('shiny')}/${VARIANT_MAX}</b> Reflective</p>`);
      /** pay and roll: the version you got (already in your Bag), or null; undefined if you couldn't pay */
      const pay = (): { v: AccVariant; id: string } | null | undefined => {
        if (!left().length || !owned) return undefined;
        if (!inv.spend(cost)) { ctx.audio.play('error'); ctx.toast('Not enough coins'); return undefined; }
        tries++; spent += cost;
        const x = Math.random(); let got: AccVariant | null = null, acc = 0;
        for (const v of (['shiny', 'jello'] as AccVariant[])) { acc += VARIANT_CHANCE[v]; if (x < acc) { got = v; break; } }
        const id = got && nextId(got);
        if (got && id && inv.rollAcc(id, tries, spent)) { tries = 0; spent = 0; return { v: got, id }; }
        return null;
      };
      const won = (r: { v: AccVariant; id: string }) => {
        ctx.audio.play('coin'); specialText(`WOW! ${esc(ACC_BY_ID.get(r.id)!.name)}! Find it in Bag → Accessories.`, r.v);
        ctx.toast(`WOW! ${ACC_BY_ID.get(r.id)!.name}!`); s.setSel(a.id); accs();
      };
      const lost = () => { ctx.toast(`No luck (try ${tries}) · ${inv.coins.toLocaleString()} coins left`); fast.disabled = spin.disabled = inv.coins < cost; };
      let tries = 0, spent = 0;
      const can = !!left().length && owned && inv.coins >= cost, why = !left().length ? 'Got them all!' : owned ? '' : 'Buy it first to roll';
      // you can only roll for an item's Jello or Reflective versions once you own the item itself
      const fast = s.action(row, why || `Fast roll ${coin(cost)}`, 'roll', () => { const r = pay(); if (r) won(r); else if (r === null) lost(); }, !can) as unknown as HTMLButtonElement;
      const spin = s.action(row, why || `Spin roll ${coin(cost)}`, 'roll spin', () => {
        const r = pay(); if (r === undefined) return;
        spinRoll(ctx, a.id, r?.v ?? null, () => { if (r) won(r); else lost(); });
      }, !can) as unknown as HTMLButtonElement;
      // Very fast roll: hold it down, one roll every 0.1 seconds (the same cost as a Fast roll)
      const vfast = s.action(row, why || `Very fast roll ${coin(cost)}`, 'roll vfast', () => {}, !can) as unknown as HTMLButtonElement;
      let gotAny = false;
      holdRepeat(vfast, 'roll:' + a.id, 'roll', () => {
        if (!left().length || inv.coins < cost) return false;
        const r = pay(); if (r === undefined) return false;
        if (r) { gotAny = true; ctx.audio.play('coin'); specialText(`WOW! ${esc(ACC_BY_ID.get(r.id)!.name)}! Find it in Bag → Accessories.`, r.v); ctx.toast(`WOW! ${ACC_BY_ID.get(r.id)!.name}!`); }
        else { ctx.audio.play('click'); ctx.toast(`No luck (try ${tries}) · ${inv.coins.toLocaleString()} coins left`); }
        return true;
      }, () => { if (gotAny) { gotAny = false; s.setSel(a.id); accs(); } else fast.disabled = spin.disabled = vfast.disabled = inv.coins < cost; });
    },
  })), '');

  let warmed = false;
  const crates = () => s.fill(CRATES.map((c) => { const cost = c.gems ? gem(c.price) : coin(c.price), have = c.gems ? inv.gems : inv.coins; return {
    key: c.id, html: `<div class="crate-ico">${crateHtml(c)}</div>`, name: c.name, badge: cost, select: () => {
      s.showCrate(c);
      const sp = +(shinyChance() * 100).toFixed(3);
      const odds = (Object.keys(c.odds) as Rarity[]).map((r) => `<li style="--rar:${RARITY_COLOR[r]}"><b>${RAR_LABEL[r]}</b> ${c.odds[r]}% Chance</li>`).join('')
        + `<li class="odds-shiny"><b>Reflective card</b> (+${SHINY_ARMOR} armor) ${sp}% Chance, any unit</li>`;
      const row = s.detailHtml(c.name, undefined, `${cost} · one random team unit`, `<ul class="odds">${odds}</ul>`);
      const all = crateUnits(c), known = all.filter((u) => seenOf(inv).includes(u.id)).length;
      // get the crate reveal's picture maker ready while you look, so the first crate you open doesn't freeze
      if (!warmed) { warmed = true; setTimeout(() => { if (!document.querySelector('.crate-open')) thumbs.skinCanvas(encodeSkin(all[0].make()), all[0].acc, 640); }, 300); }
      s.extra.innerHTML = `<div class="roster"><div class="ro-head">Units in this crate <span>${known}/${all.length} found</span></div><div class="ro-row">${all.map((u) => seenOf(inv).includes(u.id)
        ? `<div class="ro-u" style="--rar:${RARITY_COLOR[u.rarity]}" title="${esc(u.name)}"><img alt="" src="${unitImg(u)}"><span>${esc(u.name)}</span></div>`
        : `<div class="ro-u locked" style="--rar:${RARITY_COLOR[u.rarity]}" title="???"><i>?</i><span>???</span></div>`).join('')}</div></div>`;
      const open = (quick: boolean) => {
        if (!(c.gems ? inv.spendGems(c.price) : inv.spend(c.price))) { ctx.audio.play('error'); return; }
        const after = () => { s.setSel(c.id); crates(); };
        const base = rollCrate(c), shiny = Math.random() < shinyChance(), got = inv.addUnit(base.id, shiny), u = shiny ? shinyOf(base) : base;
        if (quick) { // Quick open: just a line on screen saying what you got, like a fast roll
          ctx.audio.play(u.shiny || u.rarity === 'legendary' || u.rarity === 'rare' ? 'join' : 'coin');
          ctx.toast(got ? `You got ${u.name} (${RAR_LABEL[u.rarity]})!` : `${u.name}: you already have ${MAX_SAME}, not added`);
          if (u.shiny && got) specialText(`WOW! ✦ REFLECTIVE ${esc(base.name)}! ✦ Find it in Bag → Essentials.`, 'shiny'); // (only when it really was added)
          after(); return;
        }
        reveal(ctx, u, c, got ? 'New team unit! Find it in Bag → Essentials.' : full(u), after);
      };
      const no = have < c.price, why = no ? `Not enough ${c.gems ? 'gems' : 'coins'}` : '';
      s.action(row, `Open ${cost}`, 'go', () => open(false), no, why);
      s.action(row, `Quick open`, 'quick', () => open(true), no, why);
      // Very quick open: hold it down, one crate every 0.1 seconds (the same price each)
      const vq = s.action(row, `Very quick open`, 'quick vquick', () => {}, no, why);
      let opened = 0;
      holdRepeat(vq, 'open:' + c.id, 'open a crate', () => {
        if ((c.gems ? inv.gems : inv.coins) < c.price) { if (!opened) { ctx.audio.play('error'); ctx.toast(`Not enough ${c.gems ? 'gems' : 'coins'}`); } return false; }
        if (!(c.gems ? inv.spendGems(c.price) : inv.spend(c.price))) return false;
        opened++;
        const base = rollCrate(c), shiny = Math.random() < shinyChance(), got = inv.addUnit(base.id, shiny), u = shiny ? shinyOf(base) : base;
        ctx.audio.play(u.shiny || u.rarity === 'legendary' || u.rarity === 'rare' ? 'join' : 'coin');
        ctx.toast(got ? `You got ${u.name} (${RAR_LABEL[u.rarity]})!` : `${u.name}: you already have ${MAX_SAME}, not added`);
        if (u.shiny && got) specialText(`WOW! ✦ REFLECTIVE ${esc(base.name)}! ✦ Find it in Bag → Essentials.`, 'shiny');
        return true;
      }, () => { if (opened) { opened = 0; s.setSel(c.id); crates(); } });
    },
  }; }), '');

  render();
}

