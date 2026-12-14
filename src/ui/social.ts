import type { Social, Online } from '../social';
import type { Audio } from '../audio';
import { ICONS } from './icons';
import { el, modal, $, copyText } from './hud';

export interface SocialCtx { social: Social; online(): Online[]; audio: Audio; toast(m: string): void; }

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const match = (name: string, q: string) => !q || name.toLowerCase().includes(q.toLowerCase());
/** Re-renders whatever social window is open when friends/mail change. */
let refresh: (() => void) | null = null;
export function socialChanged() { refresh?.(); }

function iconBtn(cls: string, icon: string, title: string, fn: () => void, disabled = false) {
  const b = el('button', 'hb soc-ib ' + cls, icon); b.title = title; b.disabled = disabled;
  b.onclick = (e) => { e.stopPropagation(); if (!b.disabled) fn(); }; return b;
}
function addBtn(ctx: SocialCtx, pid: string, after: () => void) {
  const s = ctx.social;
  if (s.isFriend(pid)) return el('span', 'soc-tag', 'Friends');
  if (s.requested(pid)) return el('span', 'soc-tag', 'Requested');
  return iconBtn('add', ICONS.plus, s.hasIncoming(pid) ? 'Accept friend request' : 'Send friend request', () => {
    if (s.request(pid)) { ctx.audio.play('pop'); ctx.toast(s.isFriend(pid) ? 'You are now friends!' : 'Friend request sent!'); } else ctx.toast('They need to be in your server');
    after();
  });
}

// ======================= FRIENDS =======================
export function openFriends(ctx: SocialCtx) {
  const { body, close } = modal('FRIENDS', () => { refresh = null; }, 'social');
  body.innerHTML = `<input class="soc-search" type="search" placeholder="Search username…" autocomplete="off"><div class="soc-list"></div>`;
  const q = $<HTMLInputElement>('.soc-search', body), list = $('.soc-list', body);
  const render = () => {
    const s = ctx.social, online = ctx.online(), term = q.value.trim();
    list.innerHTML = '';
    const section = (title: string) => list.append(el('h4', 'soc-h', title));
    const row = (name: string, sub: string, ...btns: HTMLElement[]) => {
      const r = el('div', 'soc-row', `<div class="soc-name"><b>${esc(name)}</b><small>${sub}</small></div>`);
      r.append(...btns); list.append(r); return r;
    };
    const inc = s.d.incoming.filter((f) => match(f.name, term));
    if (inc.length) {
      section('Friend requests');
      for (const f of inc) row(f.name, 'wants to be friends',
        iconBtn('add', ICONS.plus, 'Accept', () => { s.accept(f.pid); ctx.audio.play('pop'); ctx.toast(`You and ${f.name} are now friends!`); }),
        iconBtn('no', ICONS.close, 'Decline', () => s.decline(f.pid)));
    }
    const fr = s.d.friends.filter((f) => match(f.name, term));
    section(`Friends (${s.d.friends.length})`);
    if (!fr.length) list.append(el('p', 'soc-empty', term ? 'No friends with that name.' : 'No friends yet. Tap a player or search below to add them!'));
    for (const f of fr) {
      const on = online.some((o) => o.pid === f.pid);
      row(f.name, on ? '<i class="dot on"></i>In your server' : '<i class="dot"></i>Not here', iconBtn('mail', ICONS.mail, 'Message', () => { close(); openMail(ctx, f.pid); }));
    }
    const here = online.filter((o) => !s.isFriend(o.pid) && match(o.name, term));
    section('Players in your server');
    if (!here.length) list.append(el('p', 'soc-empty', term ? `Nobody named “${esc(term)}” is in your server right now.` : online.length ? 'Everyone here is already your friend!' : 'Nobody else is in your server right now.'));
    for (const o of here) row(o.name, 'In your server', addBtn(ctx, o.pid, render), iconBtn('mail', ICONS.mail, 'Message', () => { close(); openMail(ctx, o.pid); }));
  };
  q.oninput = render; refresh = render; render();
}

// ======================= MAIL =======================
export function openMail(ctx: SocialCtx, startPid?: string) {
  const { body } = modal('MAIL', () => { refresh = null; }, 'social');
  let pid = startPid ?? '';
  const inbox = () => {
    body.innerHTML = `<input class="soc-search" type="search" placeholder="Search username to message…" autocomplete="off"><div class="soc-list"></div>`;
    const q = $<HTMLInputElement>('.soc-search', body), list = $('.soc-list', body);
    const render = () => {
      const s = ctx.social, term = q.value.trim(); list.innerHTML = '';
      const th = s.threads().filter((t) => match(t.name, term));
      const seen = new Set(th.map((t) => t.pid));
      for (const t of th) {
        const r = el('button', 'soc-row thread' + (t.unread ? ' unread' : ''), `<div class="soc-name"><b>${esc(t.name)}</b><small>${t.last.mine ? 'You: ' : ''}${esc(t.last.text)}</small></div>${t.unread ? `<span class="soc-count">${t.unread}</span>` : ''}`);
        r.onclick = () => { ctx.audio.play('click'); pid = t.pid; thread(); }; list.append(r);
      }
      // start a new conversation with a friend or someone in your server
      const people = [...ctx.online().map((o) => ({ pid: o.pid, name: o.name })), ...s.d.friends].filter((p, i, a) => a.findIndex((x) => x.pid === p.pid) === i && !seen.has(p.pid) && match(p.name, term));
      if (term || !th.length) {
        if (people.length) list.append(el('h4', 'soc-h', 'Start a conversation'));
        for (const p of people) {
          const r = el('button', 'soc-row thread', `<div class="soc-name"><b>${esc(p.name)}</b><small>${s.isFriend(p.pid) ? 'Friend' : 'In your server'}</small></div>`);
          r.append(el('span', 'soc-ib mail', ICONS.mail));
          r.onclick = () => { ctx.audio.play('click'); pid = p.pid; thread(); }; list.append(r);
        }
        if (!th.length && !people.length) list.append(el('p', 'soc-empty', term ? `Nobody named “${esc(term)}” is in your server or friends list.` : 'No messages yet. Tap a player or search a username to send one!'));
      }
    };
    q.oninput = render; refresh = render; render();
  };
  const thread = () => {
    const s = ctx.social;
    body.innerHTML = `<div class="mail-head"><button class="hb soc-ib back">‹</button><b>${esc(s.nameOf(pid))}</b><small></small></div><div class="mail-msgs"></div>
      <form class="mail-send"><input maxlength="300" placeholder="Write a message…" autocomplete="off"><button class="hb soc-ib add" type="submit">${ICONS.send}</button></form>`;
    $('.back', body).onclick = () => { ctx.audio.play('click'); pid = ''; inbox(); };
    const msgs = $('.mail-msgs', body), inp = $<HTMLInputElement>('.mail-send input', body);
    const render = () => {
      const here = !!s.netId(pid);
      $('.mail-head small', body).innerHTML = here ? '<i class="dot on"></i>In your server' : '<i class="dot"></i>Not here · messages send when you meet';
      msgs.innerHTML = '';
      for (const m of s.thread(pid)) msgs.append(el('div', 'mail-msg' + (m.mine ? ' mine' : ''), esc(m.text)));
      if (s.pending(pid)) msgs.append(el('div', 'mail-note', 'Waiting to deliver…'));
      if (!s.thread(pid).length) msgs.append(el('div', 'mail-note', `Say hi to ${esc(s.nameOf(pid))}!`));
      msgs.scrollTop = msgs.scrollHeight;
      s.markRead(pid);
    };
    $<HTMLFormElement>('.mail-send', body).onsubmit = (e) => { e.preventDefault(); if (!inp.value.trim()) return; s.send(pid, inp.value); inp.value = ''; ctx.audio.play('pop'); };
    refresh = render; render();
  };
  pid ? thread() : inbox();
}

// ======================= TAP A PLAYER =======================
let card: HTMLElement | null = null;
export function closePlayerCard() { card?.remove(); card = null; }
export function showPlayerCard(ctx: SocialCtx, p: Online, x: number, y: number) {
  closePlayerCard();
  const c = el('div', 'pcard', `<b>${esc(p.name)}</b>${p.vid ? `<span class="pc-id">Player ID: <input class="pc-vid" readonly value="${esc(p.vid)}" size="8" aria-label="Player ID">${p.role && p.role !== 'player' ? ` · <i>${p.role === 'owner' ? 'Owner' : 'Admin'}</i>` : ''} <button class="id-copy">Copy</button></span>` : ''}<div class="pc-btns"></div>`); card = c;
  const btns = $('.pc-btns', c);
  // the ID is real text: hold or double-tap it to highlight it, then copy it with your keyboard / the copy menu
  const vin = c.querySelector('.pc-vid') as HTMLInputElement | null;
  if (vin) { vin.onfocus = () => vin.select(); vin.onpointerup = () => vin.select(); }
  const cp = c.querySelector('.id-copy') as HTMLElement | null;
  if (cp && p.vid) cp.onclick = (e) => { e.stopPropagation(); const id = p.vid!; void copyText(id).then((ok) => ctx.toast(ok ? `Copied Player ID ${id}` : `Player ID: ${id} (hold on it to copy)`)); };
  const fill = () => {
    btns.innerHTML = '';
    btns.append(addBtn(ctx, p.pid, fill), iconBtn('mail', ICONS.mail, 'Send a message', () => { closePlayerCard(); openMail(ctx, p.pid); }));
  };
  fill();
  document.getElementById('ui')!.append(c);
  const w = c.offsetWidth, h = c.offsetHeight;
  c.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + 'px';
  c.style.top = Math.max(8, Math.min(innerHeight - h - 8, y - h - 24)) + 'px';
  const off = (e: PointerEvent) => { if (!c.contains(e.target as Node)) { closePlayerCard(); removeEventListener('pointerdown', off, true); } };
  setTimeout(() => addEventListener('pointerdown', off, true), 0);
}
