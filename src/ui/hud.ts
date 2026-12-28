import { ICONS, IconName } from './icons';
import { starSvg } from './star';
/** Game version shown in the bottom-right corner. */
export const VERSION = '2.3.1';
/** the day work on SurviveJoy began */

export const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;

/** copy text to the clipboard (falls back to a hidden textarea for webviews that block the clipboard API) */
export async function copyText(t: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(t); return true; } catch { /* try the old way */ }
  const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
  document.body.append(ta); ta.select(); ta.setSelectionRange(0, t.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* not allowed */ }
  ta.remove(); return ok;
}
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = '') {
  const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e;
}

export interface HudHandlers {
  click(): void;
  menu(id: string): void;
  jump(): void;
}

export class Hud {
  root = $('#hud');
  private toastEl: HTMLElement;
  private coinsEl!: HTMLElement; private nameEl!: HTMLElement;
  private adminBtn!: HTMLElement;
  /** shows the admin panel button (owner and admins only) */
  showAdmin(on: boolean) { this.adminBtn.hidden = !on; }

  constructor(private h: HudHandlers, name: string) {
    const r = this.root;
    const btn = (id: string, icon: IconName, cls: string, label = '') => {
      const b = el('button', 'hb ' + cls, ICONS[icon] + (label ? `<span>${label}</span>` : ''));
      b.dataset.id = id;
      b.addEventListener('pointerdown', (e) => e.stopPropagation());
      b.addEventListener('click', () => { this.h.click(); if (id === 'jump') return; this.h.menu(id); });
      return b;
    };

    // top-left profile
    const prof = el('div', 'profile', `<div class="pf-ava">★</div><div class="pf-info"><div class="pf-name"></div><div class="pf-lvl"><b class="pf-lv">Lv 1</b><i><s class="pf-xp" style="width:0%"></s></i></div></div>`);
    // tap anywhere on your profile (name, level or star) to see your level and XP
    prof.addEventListener('pointerdown', (e) => e.stopPropagation());
    prof.addEventListener('click', () => { this.h.click(); this.h.menu('xp'); });
    this.nameEl = $('.pf-name', prof); this.setName(name);
    r.append(prof);


    // top-right currency
    const cur = el('div', 'currency');
    cur.innerHTML = `<div class="pill"><span class="coin"></span><b class="coins">1,200</b></div><div class="pill"><span class="gem"></span><b class="gems">15</b></div>`;
    const plus = btn('buy', 'plus', 'plus'); cur.append(plus);
    // the poop button: it does nothing
    const poop = el('button', 'hb poop-btn', '<svg viewBox="0 0 12 12" shape-rendering="crispEdges"><path fill="#7a4a1e" d="M5 1h2v1h1v2H4V2h1zM3 4h6v1h1v2H2V5h1zM1 7h10v1h1v3H0V8h1z"/><path fill="#5a3412" d="M4 3h4v1H4zM2 6h8v1H2zM1 10h10v1H1z"/><path fill="#fff" d="M3 8h1v1H3zM7 8h1v1H7z"/><path fill="#000" d="M4 8h1v1H4zM8 8h1v1H8z"/></svg>');
    poop.addEventListener('pointerdown', (e) => e.stopPropagation());
    r.append(poop);
    this.coinsEl = $('.coins', cur);
    // tap your coins or gems to see what one is worth in the other
    cur.querySelectorAll('.pill').forEach((p) => { p.addEventListener('pointerdown', (e) => e.stopPropagation()); p.addEventListener('click', () => { this.h.click(); this.h.menu('rate'); }); });
    r.append(cur);

    const right = el('div', 'col right');
    // Shop sits next to Settings and Bag next to Shop (a row, leftwards from Settings); Play sits under Emotes
    const top = el('div', 'col-row');
    top.append(btn('settings', 'gear', 'sq teal'), btn('shop', 'shop', 'sq green'), btn('bag', 'bag', 'sq orange'));
    right.append(top, btn('mail', 'mail', 'sq teal'), btn('daily', 'gift', 'sq pink'), btn('trade', 'trade', 'sq dgreen'));
    r.append(right);
    const left = el('div', 'col left');
    // the admin panel (a hammer on green code) sits under Play: only the owner and admins see it
    this.adminBtn = btn('admin', 'hammer', 'sq admin'); this.adminBtn.hidden = true;
    left.append(btn('chat', 'chat', 'sq violet'), btn('friends', 'friends', 'sq violet'), btn('emotes', 'smile', 'sq violet'), btn('play', 'play', 'sq play'), this.adminBtn);
    r.append(left);
    const jump = el('button', 'hb jump', ICONS.up);
    jump.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); this.h.jump(); jump.classList.add('down'); });
    const release = () => jump.classList.remove('down');
    jump.addEventListener('pointerup', release); jump.addEventListener('pointerleave', release);
    r.append(jump);
    r.append(el('div', 'ver', `v${VERSION}`));

    this.toastEl = el('div', 'toast'); r.append(this.toastEl);
  }

  setName(n: string) { this.nameEl.textContent = n; }
  /** Show your saved level, progress bar and gems. */
  setStats(level: number, progress: number, gems: number) {
    const lv = $('.pf-lv'), xp = $('.pf-xp'), g = $('.gems');
    if (lv) lv.textContent = 'Lv ' + level;
    const ava = $('.pf-ava');
    if (ava && ava.dataset.lv !== String(level)) { ava.dataset.lv = String(level); ava.innerHTML = starSvg(level); }
    if (xp) xp.style.width = `${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%`;
    if (g) g.textContent = gems.toLocaleString();
  }

  private bumpAt = 0;
  bumpCoins(v: number) {
    this.coinsEl.textContent = v.toLocaleString();
    // restarting the bump makes the whole page lay itself out again: not more than ~4 times a second (holding Very quick open)
    const now = performance.now(); if (now - this.bumpAt < 250) return; this.bumpAt = now;
    this.coinsEl.parentElement!.classList.remove('bump'); void this.coinsEl.offsetWidth;
    this.coinsEl.parentElement!.classList.add('bump');
  }

  private toastTimer = 0;
  toast(msg: string, ms = 2200) {
    document.getElementById('ui')!.append(this.toastEl); // above any open window
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('show'), ms);
  }

  setVisible(v: boolean) { this.root.classList.toggle('hidden', !v); }
}

/** Generic animated modal. Returns body element and close fn. */
export function modal(title: string, onClose?: () => void, cls = '') {
  const back = el('div', 'modal-back');
  const card = el('div', 'modal ' + cls);
  const head = el('div', 'modal-head', `<h2>${title}</h2>`);
  const x = el('button', 'hb close', ICONS.close);
  head.append(x);
  const body = el('div', 'modal-body');
  card.append(head, body); back.append(card);
  document.getElementById('ui')!.append(back);
  // while the RPG map/battle is open (it covers the screen), every popup goes over it, including popups opened from
  // other popups (like Saved Teams from the Bag)
  if (document.querySelector('.rpg')) back.style.zIndex = String(70 + document.querySelectorAll('.modal-back').length);
  // Only the red X closes it (tapping outside does nothing), and closing twice is harmless.
  let closed = false;
  const close = () => {
    if (closed) return; closed = true;
    back.classList.remove('open'); back.classList.add('closing');
    setTimeout(() => back.remove(), 220);
    onClose?.();
  };
  requestAnimationFrame(() => { if (!closed) back.classList.add('open'); }); // closed straight away: don't reopen
  x.addEventListener('click', close);
  return { body, close, card };
}
